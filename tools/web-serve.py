#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""網頁版的本機伺服器：把 web/ 當網站根目錄送出去。

    python tools/web-serve.py          # http://localhost:8137
    python tools/web-serve.py 9000     # 換一個埠
    python tools/web-serve.py 8138 Builds/web-site   # 改送打包好的那一份（測離線用，網址加 ?sw）

同一個 Wi-Fi 底下的平板也連得到：網址是 http://<這台電腦的區網 IP>:8137
（啟動時會把找得到的 IP 印出來；Windows 防火牆第一次會問要不要放行）。

跟 `python -m http.server` 的差別有兩個：

1. 每個回應都帶 no-cache，改了程式或素材之後重新整理就是新的，不會被瀏覽器的快取卡住。

2. **雲端同步的假後端**（2026-12-14）：/api/sync/v1/… 的行為跟線上那支 web/_worker.js 一模一樣
   （API 寫在 docs/specs/2026-12-13-家庭代碼雲端同步.md 的 1.7；**那邊改了這裡要一起改**，
   兩邊跑同一套測試：node tools/sync-test.mjs --worker／--api http://localhost:8137）。
   線上的資料放在 R2，這裡放在一個資料夾裡，檔案的路徑就是 R2 的 key：
       Builds/sync-fake/fam/{fid}/head、manifest、o/{tag}/{vid}　　Builds/sync-fake/sys/created/{日期}
   **有人打同步的 API 才會寫檔**；平常開著不會多出任何東西。Builds/ 不進版控。
   放進來的都是平板加密過的東西，這裡看不到照片、錄音、檔名。

       --sync-dir 資料夾           假後端的資料放哪（預設 Builds/sync-fake）
       --sync-family-mb 數字       一個家庭最多幾 MB（預設 500；可以是小數）
       --sync-file-mb 數字         單一個檔最多幾 MB（預設 4）
       --sync-max-families 數字    最多幾個家庭（預設 10）
       --sync-creates-per-day 數字 一天最多建幾個家庭（預設 5）
       --no-sync                   不開假後端（/api/ 一律 404，App 會說連不上同步的伺服器）

   線上只有 /api/* 會經過 _worker.js，所以 /_worker.js、/_routes.json 這裡也回 404（線上拿不到原始碼）。
"""
import argparse
import base64
import functools
import hashlib
import hmac
import http.server
import json
import os
import re
import shutil
import socket
import sys
import threading
import time
import urllib.parse

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.join(REPO, 'web')
SYNC_DIR = os.path.join(REPO, 'Builds', 'sync-fake')

# 線上不會被當成檔案送出來的（給 Cloudflare 看的設定）
HIDDEN = {'/_worker.js', '/_routes.json'}

API = '/api/sync/v1/'
MB = 1024 * 1024
MANIFEST_MAX = 1 * MB
REMOVE_MAX = 100
PAGE = 1000
DRAIN_MAX = 64 * MB   # 請求的內容超過這麼大就不讀了，直接回錯誤、關連線

FID = re.compile(r'^[0-9a-f]{32}$')
TAG = re.compile(r'^[A-Za-z0-9_-]{22}$')
VID = re.compile(r'^[0-9a-f]{16}$')
OBJECT_KEY = re.compile(r'^[A-Za-z0-9_-]{22}/[0-9a-f]{16}$')
AUTH = re.compile(r'^Bearer\s+([A-Za-z0-9_-]{43})$')

API_HEADERS = {'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Sync': '1'}


def bare_etag(value):
    """ETag 拿來比的時候不看引號和弱驗證的記號。"""
    value = (value or '').strip()
    if value.startswith('W/'):
        value = value[2:]
    if value.startswith('"'):
        value = value[1:]
    if value.endswith('"'):
        value = value[:-1]
    return value


class SyncBackend:
    """雲端同步的假後端。跟 web/_worker.js 同一套規則，只是 R2 換成一個資料夾。
    所有請求排隊一個一個做（一把鎖），所以沒有「兩個人同時寫」的空窗。"""

    def __init__(self, folder, family_mb=500.0, file_mb=4.0, max_families=10, creates_per_day=5):
        self.folder = os.path.abspath(folder)
        self.family_limit = int(family_mb * MB)
        self.file_limit = int(file_mb * MB)
        self.max_families = int(max_families)
        self.creates_per_day = int(creates_per_day)
        self.lock = threading.Lock()

    # ----- 當成 R2 用的那幾樣 -----

    def path(self, key):
        return os.path.join(self.folder, *key.split('/'))

    def read(self, key):
        try:
            with open(self.path(key), 'rb') as f:
                return f.read()
        except OSError:
            return None

    def write(self, key, data):
        target = self.path(key)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, 'wb') as f:
            f.write(data)

    def delete(self, key):
        target = self.path(key)
        try:
            os.remove(target)
        except OSError:
            return
        # 空掉的資料夾順手收掉（R2 沒有資料夾這種東西）
        folder = os.path.dirname(target)
        while folder != self.folder and os.path.isdir(folder) and not os.listdir(folder):
            os.rmdir(folder)
            folder = os.path.dirname(folder)

    def keys(self, prefix):
        """prefix 底下所有的 key（照字典順序），每個帶大小和上傳時間（毫秒）。"""
        base = self.path(prefix.rstrip('/'))
        found = []
        for folder, _, names in os.walk(base):
            for name in names:
                full = os.path.join(folder, name)
                key = os.path.relpath(full, self.folder).replace(os.sep, '/')
                try:
                    info = os.stat(full)
                except OSError:
                    continue
                found.append((key, info.st_size, int(info.st_mtime * 1000)))
        found.sort()
        return found

    @staticmethod
    def etag_of(data):
        return '"' + hashlib.sha1(data).hexdigest() + '"'

    # ----- 回應 -----

    @staticmethod
    def reply(status, body=None, extra=None):
        headers = dict(API_HEADERS)
        headers.update(extra or {})
        if body is None:
            return status, headers, b''
        if isinstance(body, (bytes, bytearray)):
            headers['Content-Type'] = 'application/octet-stream'
            return status, headers, bytes(body)
        headers['Content-Type'] = 'application/json'
        return status, headers, json.dumps(body, separators=(',', ':')).encode('utf-8')

    def fail(self, status, code):
        return self.reply(status, {'error': code})

    # ----- 憑證 -----

    @staticmethod
    def auth_hash(headers):
        match = AUTH.match(headers.get('Authorization') or '')
        if not match:
            return None
        try:
            raw = base64.urlsafe_b64decode(match.group(1) + '=')
        except (ValueError, TypeError):
            return None
        if len(raw) != 32:
            return None
        return hashlib.sha256(raw).hexdigest()

    def head_of(self, fid):
        data = self.read('fam/%s/head' % fid)
        if data is None:
            return None
        try:
            return json.loads(data.decode('utf-8'))
        except ValueError:
            return {}

    def usage(self, fid, key=None):
        used, existing = 0, 0
        for name, size, _ in self.keys('fam/%s/' % fid):
            used += size
            if key and name == key:
                existing = size
        return used, existing

    def count_families(self):
        base = self.path('fam')
        if not os.path.isdir(base):
            return 0
        return sum(1 for name in os.listdir(base) if os.path.isdir(os.path.join(base, name)))

    # ----- 每一條路（跟 _worker.js 的函式一個對一個） -----

    def create_family(self, fid, auth_hash):
        head = self.head_of(fid)
        if head is not None:
            same = hmac.compare_digest(str(head.get('authHash', '')), auth_hash)
            return self.reply(200, {'created': False}) if same else self.fail(409, 'exists')
        # 順序跟 _worker.js 一樣：先看今天建了幾個（429），再數家庭（507）
        day_key = 'sys/created/' + time.strftime('%Y-%m-%d', time.gmtime())
        today = 0
        counter = self.read(day_key)
        if counter is not None:
            try:
                today = int(json.loads(counter.decode('utf-8')).get('n', 0))
            except (ValueError, AttributeError):
                today = 0
        if today >= self.creates_per_day:
            return self.fail(429, 'too-many')
        if self.count_families() >= self.max_families:
            return self.fail(507, 'no-room')
        self.write(day_key, json.dumps({'n': today + 1}, separators=(',', ':')).encode('utf-8'))
        head = {'v': 1, 'authHash': auth_hash, 'created': int(time.time() * 1000)}
        self.write('fam/%s/head' % fid, json.dumps(head, separators=(',', ':')).encode('utf-8'))
        return self.reply(201, {'created': True})

    def delete_family(self, fid, headers):
        if headers.get('X-Confirm') != 'delete-family':
            return self.fail(400, 'need-confirm')
        head_key = 'fam/%s/head' % fid
        every = [name for name, _, _ in self.keys('fam/%s/' % fid)]
        page = every[:PAGE]
        keys = [name for name in page if name != head_key]
        for name in keys:
            self.delete(name)
        if len(every) > PAGE:
            return self.reply(200, {'done': False, 'removed': len(keys)})
        self.delete(head_key)
        shutil.rmtree(self.path('fam/%s' % fid), ignore_errors=True)
        return self.reply(200, {'done': True, 'removed': len(keys) + 1})

    def get_manifest(self, fid, headers):
        data = self.read('fam/%s/manifest' % fid)
        if data is None:
            return self.fail(404, 'no-manifest')
        etag = self.etag_of(data)
        asked = headers.get('If-None-Match')
        if asked and bare_etag(asked) == bare_etag(etag):
            return self.reply(304, None, {'ETag': etag, 'X-Sync-Etag': etag})
        return self.reply(200, data, {'ETag': etag, 'X-Sync-Etag': etag})

    def put_manifest(self, fid, headers, body):
        if_match = headers.get('If-Match')
        if_none_match = headers.get('If-None-Match')
        must_be_new = if_none_match is not None and if_none_match.strip() == '*'
        if if_match is None and not must_be_new:
            return self.fail(428, 'need-precondition')
        if len(body) > MANIFEST_MAX:
            return self.fail(413, 'too-big')
        current = self.read('fam/%s/manifest' % fid)
        if must_be_new:
            if current is not None:
                return self.fail(412, 'changed')
        elif current is None or bare_etag(self.etag_of(current)) != bare_etag(if_match):
            return self.fail(412, 'changed')
        self.write('fam/%s/manifest' % fid, body)
        etag = self.etag_of(body)
        return self.reply(200, {'etag': etag}, {'ETag': etag, 'X-Sync-Etag': etag})

    def put_object(self, fid, tag, vid, headers, body, has_length):
        if not has_length:
            return self.fail(411, 'need-length')
        size = len(body)
        if size > self.file_limit:
            return self.fail(413, 'too-big')
        key = 'fam/%s/o/%s/%s' % (fid, tag, vid)
        used, existing = self.usage(fid, key)
        after = used - existing + size
        if after > self.family_limit:
            return self.fail(507, 'family-full')
        self.write(key, body)
        return self.reply(200, {'used': after, 'limit': self.family_limit})

    def get_object(self, fid, tag, vid):
        data = self.read('fam/%s/o/%s/%s' % (fid, tag, vid))
        if data is None:
            return self.fail(404, 'not-found')
        return self.reply(200, data)

    def remove_objects(self, fid, body):
        try:
            keys = json.loads(body.decode('utf-8')).get('keys')
        except (ValueError, AttributeError):
            return self.fail(400, 'bad-request')
        if not isinstance(keys, list) or len(keys) > REMOVE_MAX:
            return self.fail(400, 'bad-request')
        for key in keys:
            if not isinstance(key, str) or not OBJECT_KEY.match(key):
                return self.fail(400, 'bad-request')
        for key in keys:
            self.delete('fam/%s/o/%s' % (fid, key))
        return self.reply(200, {'removed': len(keys)})

    def list_objects(self, fid, query):
        prefix = 'fam/%s/o/' % fid
        cursor = (urllib.parse.parse_qs(query).get('cursor') or [''])[0]
        every = [(name[len(prefix):], size, uploaded) for name, size, uploaded in self.keys(prefix)]
        if cursor:
            every = [item for item in every if item[0] > cursor]
        page = every[:PAGE]
        truncated = len(every) > PAGE
        used, _ = self.usage(fid)
        return self.reply(200, {
            'objects': [{'key': name, 'size': size, 'uploaded': uploaded} for name, size, uploaded in page],
            'cursor': page[-1][0] if truncated else None,
            'truncated': truncated,
            'used': used,
            'limit': self.family_limit,
            'now': int(time.time() * 1000),   # 用戶端清孤兒時拿這個跟 uploaded 比，不用自己的時鐘
        })

    # ----- 入口 -----

    def handle(self, method, path, query, headers, body, has_length, oversize):
        """回 (狀態碼, 標頭, 內容)。oversize＝請求的內容大到沒有讀進來（body 是空的）。"""
        if not path.startswith(API):
            return self.fail(404, 'not-found')
        parts = path[len(API):].split('/')

        if parts == ['ping']:
            if method != 'GET':
                return self.fail(405, 'bad-method')
            return self.reply(200, {'ok': True, 'v': 1,
                                    'limits': {'file': self.file_limit, 'family': self.family_limit}})

        if parts[0] != 'f' or len(parts) < 2:
            return self.fail(404, 'not-found')
        fid = parts[1]
        if not FID.match(fid):
            return self.fail(400, 'bad-request')
        rest = parts[2:]

        def pick(**routes):
            return routes.get(method.lower(), 'bad-method')

        route = None
        if not rest:
            route = pick(post='create', delete='delete')
        elif rest == ['manifest']:
            route = pick(get='manifest-get', put='manifest-put')
        elif rest == ['remove']:
            route = pick(post='remove')
        elif rest == ['list']:
            route = pick(get='list')
        elif len(rest) == 3 and rest[0] == 'o':
            if not TAG.match(rest[1]) or not VID.match(rest[2]):
                return self.fail(400, 'bad-request')
            route = pick(get='object-get', put='object-put')
        if route is None:
            return self.fail(404, 'not-found')
        if route == 'bad-method':
            return self.fail(405, 'bad-method')

        auth_hash = self.auth_hash(headers)
        if not auth_hash:
            return self.fail(401, 'no-auth')

        if route == 'create':
            return self.create_family(fid, auth_hash)

        head = self.head_of(fid)
        if head is None:
            return self.fail(404, 'no-family')
        if not hmac.compare_digest(str(head.get('authHash', '')), auth_hash):
            return self.fail(403, 'bad-auth')

        if route == 'delete':
            return self.delete_family(fid, headers)
        if route == 'manifest-get':
            return self.get_manifest(fid, headers)
        if route == 'list':
            return self.list_objects(fid, query)
        if route == 'object-get':
            return self.get_object(fid, rest[1], rest[2])
        if oversize:
            return self.fail(413, 'too-big')
        if route == 'manifest-put':
            return self.put_manifest(fid, headers, body)
        if route == 'remove':
            return self.remove_objects(fid, body)
        if route == 'object-put':
            return self.put_object(fid, rest[1], rest[2], headers, body, has_length)
        return self.fail(404, 'not-found')


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{
        '.mjs': 'text/javascript',
        '.js': 'text/javascript',
        '.json': 'application/json',
        '.webmanifest': 'application/manifest+json',
        '.wav': 'audio/wav',
        '.webp': 'image/webp',
    })

    sync = None          # SyncBackend；--no-sync 的時候是 None
    api_request = False  # 這個請求是不是同步的 API（它自己帶 Cache-Control，也不印 4xx）

    def end_headers(self):
        if not self.api_request:
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, fmt, *args):
        # 只印出錯的請求，正常的不洗版。同步 API 的 4xx 是正常的回答（沒有清單、版本不對…），也不印。
        if self.api_request:
            return
        if len(args) >= 2 and str(args[1]).startswith(('4', '5')):
            super().log_message(fmt, *args)

    def split_path(self):
        parts = urllib.parse.urlsplit(self.path)
        return urllib.parse.unquote(parts.path), parts.query

    def serve_api(self):
        """是 /api/ 底下的請求就在這裡回完，回 True；不是回 False。"""
        path, query = self.split_path()
        if path != '/api' and not path.startswith('/api/'):
            return False
        self.api_request = True
        if self.sync is None:
            self.send_error(404)
            return True

        length = self.headers.get('Content-Length')
        has_length = length is not None and length.strip().isdigit()
        body, oversize = b'', False
        if has_length:
            size = int(length)
            if size > DRAIN_MAX:
                oversize = True
                self.close_connection = True
            elif size:
                body = self.rfile.read(size)
        elif self.headers.get('Transfer-Encoding'):
            self.close_connection = True

        with self.sync.lock:
            try:
                status, headers, payload = self.sync.handle(
                    self.command, path, query, self.headers, body, has_length, oversize)
            except Exception as error:   # 假後端自己壞了：照線上的樣子回 500，把原因印在這邊
                print('同步的假後端出錯：%r' % (error,), flush=True)
                status, headers, payload = self.sync.fail(500, 'server')

        self.send_response(status)
        for name, value in headers.items():
            self.send_header(name, value)
        if status != 304:
            self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        if status != 304 and self.command != 'HEAD':
            self.wfile.write(payload)
        return True

    def hidden(self):
        path, _ = self.split_path()
        if path in HIDDEN:
            self.send_error(404)
            return True
        return False

    def do_GET(self):
        if self.serve_api() or self.hidden():
            return
        super().do_GET()

    def do_HEAD(self):
        if self.serve_api() or self.hidden():
            return
        super().do_HEAD()

    def other_method(self):
        if not self.serve_api():
            self.send_error(501, 'Unsupported method (%r)' % self.command)

    do_POST = other_method
    do_PUT = other_method
    do_DELETE = other_method


def lan_addresses():
    found = []
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith('127.') and ip not in found:
                found.append(ip)
    except OSError:
        pass
    return found


def main():
    parser = argparse.ArgumentParser(description='BabyApp 網頁版的本機伺服器（含雲端同步的假後端）')
    parser.add_argument('port', nargs='?', type=int, default=8137, help='埠（預設 8137）')
    parser.add_argument('root', nargs='?', default=ROOT, help='要送出去的資料夾（預設 web/）')
    parser.add_argument('--sync-dir', default=SYNC_DIR, help='假後端的資料放哪（預設 Builds/sync-fake）')
    parser.add_argument('--sync-family-mb', type=float, default=500.0, help='一個家庭最多幾 MB（預設 500）')
    parser.add_argument('--sync-file-mb', type=float, default=4.0, help='單一個檔最多幾 MB（預設 4）')
    parser.add_argument('--sync-max-families', type=int, default=10, help='最多幾個家庭（預設 10）')
    parser.add_argument('--sync-creates-per-day', type=int, default=5, help='一天最多建幾個家庭（預設 5）')
    parser.add_argument('--no-sync', action='store_true', help='不開同步的假後端')
    args = parser.parse_args()

    port = args.port
    root = os.path.abspath(args.root)
    if not os.path.isdir(root):
        print('沒有這個資料夾：' + root)
        return 1
    if not os.path.exists(os.path.join(root, 'assets', 'manifest.json')):
        print('還沒有 assets/manifest.json，先跑：python tools/web-manifest.py')

    if not args.no_sync:
        Handler.sync = SyncBackend(args.sync_dir, args.sync_family_mb, args.sync_file_mb,
                                   args.sync_max_families, args.sync_creates_per_day)
    handler = functools.partial(Handler, directory=root)
    # 等候接線的佇列預設只有 5 個：開機一次來二十幾個請求，排不進去的會直接被拒絕，那張圖、那段聲音就不見了
    http.server.ThreadingHTTPServer.request_queue_size = 128
    server = http.server.ThreadingHTTPServer(('0.0.0.0', port), handler)
    print('BabyApp 網頁版： http://localhost:%d' % port, flush=True)
    for ip in lan_addresses():
        print('  平板用這個： http://%s:%d' % (ip, port), flush=True)
    if Handler.sync:
        print('  雲端同步的假後端：%s（有人打同步的 API 才會寫檔；家庭 %g MB、單檔 %g MB、最多 %d 個家庭、一天建 %d 個）'
              % (Handler.sync.folder, args.sync_family_mb, args.sync_file_mb,
                 args.sync_max_families, args.sync_creates_per_day), flush=True)
    else:
        print('  雲端同步的假後端：沒開（--no-sync）', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == '__main__':
    sys.exit(main())
