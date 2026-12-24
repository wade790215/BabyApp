# 畫場景裡每一隻角色的骨架零件圖（小熊、爸爸、媽媽、大象老師、十五個同學）。2026-12-24。
# 純 Python 標準庫＋瀏覽器的 canvas，跟 tools/machine-rig.py 同一種做法：開一個本機頁面（tools/paper-scenes/doll-rig.html）
# 照 tools/paper-scenes/dolls.js 把每一隻拆成頭、身體、手、腳、耳朵、尾巴、眼睛、嘴，畫成一張零件圖傳回來存檔。
#
#   python tools/doll-rig.py                 # 在背景用看不到視窗的瀏覽器畫一次、寫檔、印結果
#   python tools/doll-rig.py bear dad        # 只做這幾隻
#   python tools/doll-rig.py --look          # 只畫對照圖，不動 App 的檔
#   python tools/doll-rig.py --show          # 用看得到的預設瀏覽器開（除錯用；會多一個分頁）
#
# 寫出來的東西：
#   web/assets/dolls/doll_{角色}.webp      零件圖（一隻一張）
#   web/src/modules/age2-4/dollrig.js      骨架表：每一片在圖上的哪裡、關節在哪、能轉多少（工具產生，不要手改）
#   Builds/doll-check/{角色}.png           對照圖：整隻、疊回去、每個動作的中間幾格
# 頁面自己會檢查（照休息姿勢疊回去跟整隻直接畫的一樣、每個動作和每個關節轉到底都不露洞），印「寫好了」才算好；
# **某一隻沒過，那一隻的檔不會動**。之後跑 python tools/web-manifest.py。
# 角色站在哪、多大是場景的事：python tools/paper-scenes.py 情境 地點 --dolls（只補位置表的骨架欄位，不重畫圖）。
# 改角色的樣子：改 bear.js／friends.js 再重跑這支；改拆法、關節的範圍：dolls.js；改動作：web/src/core/dollmoves.js。
import functools, http.server, json, os, re, sys, threading, time, urllib.parse

from quiet_browser import open_page

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
ROOT = os.path.join(HERE, 'paper-scenes')
CHECK = os.path.join(PROJECT, 'Builds', 'doll-check')
ART = os.path.join(PROJECT, 'web', 'assets', 'dolls')
RIG = os.path.join(PROJECT, 'web', 'src', 'modules', 'age2-4', 'dollrig.js')
RIG_HEAD = """// 由 tools/doll-rig.py 產生，不要手改；要改拆法、關節的範圍改 tools/paper-scenes/dolls.js 再重跑那支工具。App 用 core/doll.js 組起來。
// 座標是畫法的設計座標（1024 見方、y 往下）：base 是腳底、parts 的 box 是那一片在設計座標的 [x, y, 寬, 高]、frame 是它在零件圖上的像素。
// tree 從後面疊到前面：joint 繞 at 轉、kids 掛在它底下跟著動、mirror＝左邊那一片翻過來當右邊、slot＝一次只顯示一種（眼睛、嘴）、
// wear＝有穿才顯示、face＝那張臉才顯示。limits 是每個關節能轉的範圍（度）。
"""
NAME = 'export const DollRig = '
PORT = 8143
LIMIT = 20 * 1024 * 1024

state = {'sheets': {}, 'rig': {}, 'reports': [], 'done': threading.Event()}


def read_rig():
    if not os.path.exists(RIG):
        return {}
    text = open(RIG, encoding='utf-8').read()
    return json.loads(text[text.index(NAME) + len(NAME):].rstrip().rstrip(';'))


def write_rig(rig):
    # 一隻一行：骨架表是工具寫的，沒有人會一行一行看，檔案小比較重要
    rows = ['"%s": %s' % (k, json.dumps(rig[k], ensure_ascii=False, separators=(',', ':'))) for k in sorted(rig)]
    text = RIG_HEAD + NAME + '{\n' + ',\n'.join(rows) + '\n};\n'
    for left in range(100, -1, -1):               # Windows 偶爾會被防毒或編輯器擋一下：等它放開
        try:
            with open(RIG, 'w', encoding='utf-8', newline='\n') as f:
                f.write(text)
            return
        except OSError:
            if not left:
                raise
            time.sleep(0.1)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{'.js': 'text/javascript'})

    def translate_path(self, path):
        clean = urllib.parse.urlsplit(path).path
        if re.match(r'^/src/core/[a-z]+\.js$', clean):          # 動作庫跟 App 用同一份
            return os.path.join(PROJECT, 'web', 'src', 'core', clean.rsplit('/', 1)[1])
        return super().translate_path(path)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def reply(self, code, text=''):
        body = text.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        size = int(self.headers.get('Content-Length') or 0)
        if not 0 < size <= LIMIT:
            return self.reply(400, 'size')
        data = self.rfile.read(size)
        m = re.match(r'^/check/([a-z0-9_]{1,40}\.png)$', self.path)
        if m and data[:8] == b'\x89PNG\r\n\x1a\n':
            os.makedirs(CHECK, exist_ok=True)
            with open(os.path.join(CHECK, m.group(1)), 'wb') as f:
                f.write(data)
            return self.reply(200, 'ok')
        m = re.match(r'^/sheet/(doll_[a-z0-9]{1,40}\.webp)$', self.path)
        if m and data[:4] == b'RIFF' and data[8:12] == b'WEBP':
            state['sheets'][m.group(1)] = data          # 跟骨架表一起寫（見 main）：中途被打斷的話，新圖配舊的骨架表會切錯位置
            return self.reply(200, 'ok')
        m = re.match(r'^/rig/([a-z0-9]{1,40})$', self.path)
        if m:
            entry = json.loads(data.decode('utf-8'))
            if not entry.get('parts') or not entry.get('tree'):
                return self.reply(400, 'rig')
            state['rig'][m.group(1)] = entry          # 全部畫完才寫一次（見 main）：一隻寫一次的話 Windows 常常會撞到別的程式正在讀
            return self.reply(200, 'ok')
        if self.path == '/report':
            report = json.loads(data.decode('utf-8'))
            state['reports'].append(report)
            print(report.get('text', ''), flush=True)
            return self.reply(200, 'ok')
        if self.path == '/done':
            state['done'].set()
            return self.reply(200, 'ok')
        return self.reply(404, 'no')

    def log_message(self, fmt, *args):
        if len(args) >= 2 and str(args[1]).startswith(('4', '5')):
            super().log_message(fmt, *args)


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    args = sys.argv[1:]
    only = [a for a in args if not a.startswith('--')]
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Handler, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    query = ([] if '--look' in args else ['write']) + (['only=' + ','.join(only)] if only else [])
    url = 'http://localhost:%d/doll-rig.html' % PORT + ('?' + '&'.join(query) if query else '')
    close = open_page(url, show='--show' in args)
    try:
        finished = state['done'].wait(400)
    finally:
        close()
        server.shutdown()
    if state['rig']:
        write_rig({**read_rig(), **state['rig']})        # 骨架表先寫（它比較會被別的程式擋住）：寫不進去就整批都不動
        os.makedirs(ART, exist_ok=True)
        for key in state['rig']:
            name = state['rig'][key]['sheet'] + '.webp'
            with open(os.path.join(ART, name), 'wb') as f:
                f.write(state['sheets'][name])
    if not finished:
        print('等太久瀏覽器沒有回來。加 --show 用看得到的瀏覽器開一次看看。')
        return 1
    bad = [r for r in state['reports'] if r.get('problems')]
    print('%d 隻裡 %d 隻都過了。' % (len(state['reports']), len(state['reports']) - len(bad)) + '對照圖在 Builds/doll-check/')
    return 1 if bad or not state['reports'] else 0


if __name__ == '__main__':
    sys.exit(main())
