#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把網頁版整理成一包可以直接上傳到靜態主機（Cloudflare Pages）的資料夾。

    python tools/web-pack.py    # 先重寫素材清單（tools/web-manifest.py），再輸出到 Builds/web-site/
    python tools/web-pack.py --allow-missing   # 素材清單說有東西沒接上也照樣打包（平常不要用）

輸出的 Builds/web-site/ 就是整個網站：index.html、app.webmanifest、_headers、sw.js、src/、vendor/、assets/，
再加一個這裡寫的 version.json。說明檔（web/README.md）不放進去。Builds/ 不進版控。

**雲端同步的後端也在這一包裡**（2026-12-14）：_worker.js（Cloudflare Pages 的進階模式，只處理 /api/*）
和 _routes.json（告訴 Cloudflare 只有 /api/* 要經過它）。這兩個跟 _headers 一樣是給 Cloudflare 看的，
**不能進離線清單**：線上拿不到這兩個檔，Service Worker 安裝時抓不到就整個裝不起來。

**素材清單說有東西沒接上（缺圖、缺聲音、位置表對不上圖）就不打包**（2026-12-13；以前照樣打包、照樣上線）。
要先把它們接上；真的要照這樣出去才加 --allow-missing。

**version.json**（2026-12-13）：{"commit": git 的短 hash, "dirty": 打包當下有沒有還沒 commit 的改動, "built": 打包時間}。
設定頁角落很小的一行顯示它（「版本 b46ab65 · 2026-12-13 19:05」，dirty 的話 hash 後面多一個 +），
這樣平板上是哪一版看得出來。同樣的標籤也寫到 Builds/web-site-version.txt（不上傳），上傳時當訊息用。

sw.js（離線用的 Service Worker）在 web/ 裡只是樣板，清單是空的；這裡把整個網站每個檔的路徑與內容指紋填進去
再寫到輸出資料夾。所以任何一個檔變了，sw.js 就跟著變，平板下次開的時候會自己更新、而且只重抓有變的檔。
要在本機測離線：python tools/web-serve.py 8138 Builds/web-site，然後開 http://localhost:8138/?sw

上傳用 tools/web-deploy.cmd（它會先跑這支，再叫 Cloudflare 的 wrangler 上傳）。上傳那一步不能寫在這支 Python 裡：
這台電腦的 python 是 Microsoft Store 版，它和它叫起來的程式看到的 %APPDATA% 是另一份隔離的，
wrangler 在那裡找不到登入資料，會說「You are not authenticated」（2026-12-03 踩過）。

不用指令的話：Cloudflare 後台 → Workers & Pages → 那個專案 → Create a new deployment，把 Builds/web-site 整個資料夾拖進去
（手動上限 1000 個檔、每個檔 25 MiB；指令是 20000 個檔）。

放上去＝公開：知道網址的人都看得到、抓得到裡面的圖和聲音。docs/素材授權.md 的「發佈前要處理」還沒處理完之前，
網址不要給家人以外的人。
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time

ROOT =os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, 'web')
OUT = os.path.join(ROOT, 'Builds', 'web-site')
VERSION_NOTE = os.path.join(ROOT, 'Builds', 'web-site-version.txt')
ALLOW_MISSING = '--allow-missing'
MANIFEST_NOT_WIRED = 2   # tools/web-manifest.py 的結束碼：清單寫好了，但有東西沒接上

# web/ 底下要放進網站的東西；沒列的（README.md…）不放
INCLUDE = ['index.html', 'app.webmanifest', '_headers', '_worker.js', '_routes.json', 'sw.js', 'src', 'vendor', 'assets']
# 資料夾裡不放進網站的：年齡組自己的測試和說明檔（網頁不會用到，放了每台平板都要多存）
SKIP_IN_TREES = ('test', '__pycache__', 'README.md')
# 有就放、沒有也不算錯的
OPTIONAL = {'sw.js', '_worker.js', '_routes.json'}

# 不放進離線清單的：_headers、_worker.js、_routes.json 是給 Cloudflare 看的設定（不會被當成檔案送出來），sw.js 是它自己
NOT_CACHED = {'_headers', '_worker.js', '_routes.json', 'sw.js'}
# 也不放進離線清單的資料夾（2026-12-26）：三四年級模組的 proto3d/ 是開發時看 3D 零件的試看頁，
# 小孩那邊沒有任何一頁用到它（照樣上傳、線上打得開，只是不存到平板上、安裝時也不用抓）。
# 少幾個 .html 在核心裡，就少幾個要靠 Cloudflare 轉址才抓得到的檔。
NOT_CACHED_FOLDERS = ('src/modules/grade34/proto3d/',)
SW_MARK_BEGIN, SW_MARK_END = '/*__FILES__*/', '/*__END__*/'

DRAG_DROP_MAX_FILES = 1000
MAX_FILE_BYTES = 25 * 1024 * 1024


def write_service_worker():
    """把輸出資料夾裡每個檔的路徑與指紋填進 sw.js。回傳清單裡有幾個檔；沒有 sw.js 回 0；樣板壞了回 -1。"""
    target = os.path.join(OUT, 'sw.js')
    if not os.path.exists(target):
        return 0
    files = {}
    for folder, _, names in os.walk(OUT):
        for name in names:
            full = os.path.join(folder, name)
            rel = os.path.relpath(full, OUT).replace(os.sep, '/')
            if rel in NOT_CACHED or rel.startswith(NOT_CACHED_FOLDERS):
                continue
            with open(full, 'rb') as f:
                files[rel] = hashlib.sha1(f.read()).hexdigest()[:12]
    with open(target, encoding='utf-8') as f:
        text = f.read()
    begin, end = text.find(SW_MARK_BEGIN), text.find(SW_MARK_END)
    if begin < 0 or end < begin:
        print('web/sw.js 裡找不到放清單的記號（%s … %s），沒有打包。' % (SW_MARK_BEGIN, SW_MARK_END))
        return -1
    listing = json.dumps(dict(sorted(files.items())), ensure_ascii=False, separators=(',', ':'))
    text = text[:begin] + listing + text[end + len(SW_MARK_END):]
    with open(target, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    return len(files)


def git(*args):
    """跑一個唯讀的 git 指令，回傳輸出的字；git 不在、不是 repo、出錯都回 None。"""
    try:
        result = subprocess.run(['git', '-C', ROOT] + list(args), capture_output=True, text=True,
                                encoding='utf-8', errors='replace', timeout=120)
    except (OSError, subprocess.SubprocessError):
        return None
    # 只去尾巴：git status 每一行開頭的空白是格式的一部分（" M 路徑"）
    return result.stdout.rstrip() if result.returncode == 0 else None


def write_version():
    """這一包是哪個版本：寫 Builds/web-site/version.json（設定頁角落那一行讀它；跟其他檔一樣進離線清單）
    與 Builds/web-site-version.txt（在輸出資料夾外面、不會上傳；tools\\web-deploy.cmd 拿它當上傳的訊息）。
    回傳 (標籤, 有沒有還沒 commit 的改動, 那幾行 git status)。只看已經在版控裡的檔——沒追蹤的檔不算
    （.claude/ 底下的設定一直都在）。git 叫不到的話 commit 寫 unknown、當成沒有改動。"""
    commit = git('rev-parse', '--short', 'HEAD') or 'unknown'
    # core.quotepath=false：中文檔名照原樣印，不要變成 "docs/\347\264\240…" 那種跳脫字
    changed = git('-c', 'core.quotepath=false', 'status', '--porcelain', '--untracked-files=no')
    dirty = bool(changed)
    built = time.strftime('%Y-%m-%d %H:%M')
    with open(os.path.join(OUT, 'version.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'commit': commit, 'dirty': dirty, 'built': built}, f, ensure_ascii=False)
        f.write('\n')
    label = commit + ('-dirty' if dirty else '')
    with open(VERSION_NOTE, 'w', encoding='ascii', newline='\n') as f:
        f.write(label + '\n')
    return label, dirty, (changed or '').splitlines()


def main():
    allow_missing = ALLOW_MISSING in sys.argv[1:]
    unknown = [arg for arg in sys.argv[1:] if arg != ALLOW_MISSING]
    if unknown:
        print('不認得的參數：%s（只有 %s）' % (' '.join(unknown), ALLOW_MISSING))
        return 1

    # 素材清單照 web/assets/ 現在的樣子重寫一次，免得丟了新素材卻忘了跑
    result = subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'web-manifest.py')])
    if result.returncode == MANIFEST_NOT_WIRED:
        # 清單寫好了，但有東西沒接上（上面 web-manifest.py 印了哪些）：這一份上線會缺圖或缺聲音
        if not allow_missing:
            print('有東西沒接上（看上面那幾行），沒有打包。先把它們接上；真的要照這樣打包就加 %s。' % ALLOW_MISSING)
            return 1
        print('有東西沒接上，但是帶了 %s：照樣打包。' % ALLOW_MISSING)
    elif result.returncode != 0:
        print('素材清單寫不出來，沒有打包。')
        return 1

    missing = [name for name in INCLUDE if name not in OPTIONAL and not os.path.exists(os.path.join(WEB, name))]
    if missing:
        print('web/ 底下少了：' + '、'.join(missing))
        return 1

    # 只清自己的輸出資料夾，Builds/ 底下別的東西（APK…）不碰
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)

    for name in INCLUDE:
        src = os.path.join(WEB, name)
        if not os.path.exists(src):
            continue
        dst = os.path.join(OUT, name)
        if os.path.isdir(src):
            shutil.copytree(src, dst, ignore=shutil.ignore_patterns(*SKIP_IN_TREES))
        else:
            shutil.copy2(src, dst)

    # 版本要在算離線清單之前寫：version.json 跟其他檔一樣要有指紋
    label, dirty, changed = write_version()

    offline = write_service_worker()
    if offline < 0:
        return 1

    count, total, too_big = 0, 0, []
    for folder, _, files in os.walk(OUT):
        for file in files:
            size = os.path.getsize(os.path.join(folder, file))
            count += 1
            total += size
            if size > MAX_FILE_BYTES:
                too_big.append(os.path.relpath(os.path.join(folder, file), OUT))

    print('打包好了：%s' % OUT)
    print('  %d 個檔，共 %.1f MB' % (count, total / 1024 / 1024))
    print('  版本：%s（設定頁角落會顯示）' % label)
    if dirty:
        print('  注意：有 %d 個在版控裡的檔還沒 commit（%s%s），這一包跟任何一個 commit 都不一樣，設定頁的版本後面會多一個 + 。'
              % (len(changed), '、'.join(line[3:].strip() for line in changed[:3]), ' 等' if len(changed) > 3 else ''))
    if offline > 0:
        print('  離線清單：%d 個檔（寫在 sw.js 裡）' % offline)
    has_worker = os.path.exists(os.path.join(OUT, '_worker.js'))
    has_routes = os.path.exists(os.path.join(OUT, '_routes.json'))
    if has_worker and has_routes:
        print('  後端：有 _worker.js（雲端同步，只處理 /api/*；不在離線清單裡）')
    elif has_worker:
        print('  後端：有 _worker.js 但是沒有 _routes.json——這樣每一個請求都會經過它，沒有打包。')
        return 1
    else:
        print('  後端：沒有 _worker.js（這一包沒有雲端同步）')
    if too_big:
        print('  這些檔超過 25 MiB，Cloudflare Pages 不收：' + '、'.join(too_big))
        return 1
    if count > DRAG_DROP_MAX_FILES:
        print('  超過 %d 個檔，後台的拖曳上傳放不下，要用 wrangler 指令。' % DRAG_DROP_MAX_FILES)

    return 0


if __name__ == '__main__':
    sys.exit(main())
