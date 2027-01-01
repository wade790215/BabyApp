# 畫蜂蜜小熊（2026-12-11 重畫的造型）。純 Python 標準庫＋瀏覽器的 canvas，跟 tools/paper-scenes.py 同一種做法：
# 開一個本機頁面（tools/paper-scenes/bear-rig.html）把 tools/paper-scenes/bear.js 的小熊畫出來，一張一張傳回來存檔。
#
#   python tools/bear-rig.py            # 用預設瀏覽器開一個分頁畫一次，印結果
#   python tools/bear-rig.py --quiet    # 在背景用看不到視窗的瀏覽器畫（tools/quiet_browser.py）。**先不要用來寫正式的檔**：
#                                       # 2026-12-13 試過，背景畫出來的小熊跟版控裡的不一樣（位置差 1 像素、PNG 大小差很多），原因還沒查；
#                                       # 用了的話跑完先看 git diff --stat，不對就 git checkout 還原
#   python tools/bear-rig.py --tiles    # 只畫「出去玩」的入口圖（web/assets/ui/tile_*.png）；小熊的拆片、身體卡、位置表都不動
#   python tools/bear-rig.py --play     # 只畫「排一排」的圖卡和「心情」的臉（web/assets/play/{seq,feel}_*.png，
#                                       # 畫法在 tools/paper-scenes/play-cards.js、feel-faces.js）；其他都不動。
#                                       # 這一種可以加 --quiet（整組一起換，不用跟版控裡的比）
#   python tools/bear-rig.py --serve    # 只開伺服器（Claude 的內建瀏覽器用），自己去開 http://localhost:8141/bear-rig.html
#
# 寫出來的東西：
#   web/assets/mascot/rig_*.png          App 的小熊每一片（頭、身體、四個表情的底、眼睛、閉眼的弧、嘴）
#   web/assets/mascot/mascot_{表情}.png   整張的圖（換裝頁的毛色格、網站圖示、拆片不在時的退路）
#   web/src/core/mascotrig.js            每一片在哪、每個表情用哪幾片、小熊身上常用的點
#   Builds/mascot-check/                 對照圖：pose_*.png、sheet.png、fur_preview.png、wear.png（十一樣配件照
#                                        web/src/core/data.js 的 Outfit.all 戴起來，改了位置重新整理頁面就重畫）、
#                                        compare_a.png（跟試畫 A 比；tools/gemini-trial/img/bear_a.png 在才有，沒有也能跑）
# 頁面自己會檢查（每個表情疊回去跟整隻直接畫的差多少、頭歪幾度脖子不露洞、每一片沒碰到邊），
# 印「寫好了」才算好；之後跑 python tools/web-manifest.py。
# 規格 docs/specs/2026-12-11-吉祥物重畫.md。
import functools, http.server, json, os, re, sys, threading

from quiet_browser import open_page

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
ROOT = os.path.join(HERE, 'paper-scenes')
CHECK = os.path.join(PROJECT, 'Builds', 'mascot-check')
REF = os.path.join(HERE, 'gemini-trial', 'img', 'bear_a.png')
ART = os.path.join(PROJECT, 'web', 'assets', 'mascot')
UI = os.path.join(PROJECT, 'web', 'assets', 'ui')
PLAY = os.path.join(PROJECT, 'web', 'assets', 'play')
CARDS = os.path.join(PROJECT, 'web', 'assets', 'cards')
RIG = os.path.join(PROJECT, 'web', 'src', 'core', 'mascotrig.js')
RIG_HEAD = '''// 由 tools/bear-rig.py 產生，不要手改；要改小熊的樣子改 tools/paper-scenes/bear.js 再重跑那支工具。
// 座標都是小熊那個 1024 正方形裡的像素、y 往下。parts 是每一片的框 [x, y, 寬, 高]；
// eyes：眼睛是實心圓點（沒有眼白），box 是眼睛那一格的框、room 是圓點看旁邊最多移幾個像素；
// mouthTop 是嘴接著鼻子的那一點（嘴張開時從這裡往下拉）；blink 是眨眼閉上那一格用的弧線；
// 第 2 版（手、腳、耳朵各自一片）：head／ears／body（站、坐）／legs／arms 是哪一片；furry 是帶毛、要跟著毛色換的片；
// arms 每隻手三張（back 身體後面不描邊、mid 身體前面頭後面、front 頭前面整圈深色的邊），繞 joints 的 shoulderL／R 轉；
// joints 還有耳根 earL／R、垂著時的掌心 pawL／R；
// poses 是每個表情怎麼擺：arm 每隻手轉幾度（逆時針為正）、layer 那隻手在哪一層、rot、shift 是頭繞著 neck
// 逆時針歪幾度、再移多少、drop 是整隻往下移多少、sit 坐著（換坐著的身體、不畫腿），
// look 是圓點比待機時偏多少、pupil 是圓點的大小比例，lids 是閉著的眼睛那兩道弧線；
// spots 是小熊身上常用的點（u、v：0～1，原點左下；layer 是 head 跟著頭歪、body 不跟）；
// maxTilt 是待機的頭歪幾度以內脖子不露洞（工具量的）。
'''
PORT = 8141
LIMIT = 40 * 1024 * 1024

state = {'reports': [], 'done': threading.Event()}


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{'.js': 'text/javascript'})

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def reply(self, code, text='', kind='text/plain; charset=utf-8'):
        body = text if isinstance(text, bytes) else text.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split('?')[0] == '/ref/bear_a.png':
            if not os.path.exists(REF):
                return self.reply(404, 'no')
            with open(REF, 'rb') as f:
                return self.reply(200, f.read(), 'image/png')
        # 配件戴起來的對照圖要讀 App 的配件圖和位置表（只開這兩種檔）
        m = re.match(r'^/app/(assets/outfits/outfit_[a-z0-9_]+\.png|src/core/data\.js)$', self.path.split('?')[0])
        if m:
            path = os.path.join(PROJECT, 'web', *m.group(1).split('/'))
            if not os.path.exists(path):
                return self.reply(404, 'no')
            with open(path, 'rb') as f:
                return self.reply(200, f.read(), 'image/png' if path.endswith('.png') else 'text/javascript; charset=utf-8')
        return super().do_GET()

    def do_POST(self):
        size = int(self.headers.get('Content-Length') or 0)
        if not 0 < size <= LIMIT:
            return self.reply(400, 'size')
        data = self.rfile.read(size)
        m = re.match(r'^/check/([a-z0-9_]{1,80}\.png)$', self.path)
        if m:
            if data[:8] != b'\x89PNG\r\n\x1a\n':
                return self.reply(400, 'not png')
            os.makedirs(CHECK, exist_ok=True)
            with open(os.path.join(CHECK, m.group(1)), 'wb') as f:
                f.write(data)
            return self.reply(200, m.group(1))
        m = re.match(r'^/part/((?:rig|mascot)_[a-z0-9_]{1,60}\.png)$', self.path)
        if m:
            if data[:8] != b'\x89PNG\r\n\x1a\n':
                return self.reply(400, 'not png')
            with open(os.path.join(ART, m.group(1)), 'wb') as f:
                f.write(data)
            return self.reply(200, m.group(1))
        m = re.match(r'^/ui/(tile_[a-z0-9_]{1,60}\.png)$', self.path)          # 入口格的圖（出去玩裡上幼稚園那一格）
        if m:
            if data[:8] != b'\x89PNG\r\n\x1a\n':
                return self.reply(400, 'not png')
            with open(os.path.join(UI, m.group(1)), 'wb') as f:
                f.write(data)
            return self.reply(200, m.group(1))
        m = re.match(r'^/play/((?:seq|feel)_[a-z0-9_]{1,60}\.png)$', self.path)   # 排一排的圖卡、心情的臉
        if m:
            if data[:8] != b'\x89PNG\r\n\x1a\n':
                return self.reply(400, 'not png')
            os.makedirs(PLAY, exist_ok=True)
            with open(os.path.join(PLAY, m.group(1)), 'wb') as f:
                f.write(data)
            return self.reply(200, m.group(1))
        m = re.match(r'^/card/(body_[a-z]{1,20}\.png)$', self.path)            # 身體卡八張（只收 body_ 開頭的，別的卡不是這支工具畫的）
        if m:
            if data[:8] != b'\x89PNG\r\n\x1a\n':
                return self.reply(400, 'not png')
            if not os.path.exists(os.path.join(CARDS, m.group(1))):                # 只換已經有的那幾張，不會多出新的卡
                return self.reply(400, 'no such card')
            with open(os.path.join(CARDS, m.group(1)), 'wb') as f:
                f.write(data)
            return self.reply(200, m.group(1))
        if self.path == '/rig':
            rig = json.loads(data.decode('utf-8'))
            # parts 太少一定是哪裡壞了：不寫，也不要走到下面去刪檔（空的 parts 會把每一片都刪光）
            if not isinstance(rig.get('parts'), dict) or not isinstance(rig.get('poses'), dict) or len(rig['parts']) < 10:
                return self.reply(400, 'rig')
            with open(RIG, 'w', encoding='utf-8', newline='\n') as f:
                f.write(RIG_HEAD + 'export const RIG = ' + json.dumps(rig, ensure_ascii=False, indent=4) + ';\n')
            # 位置表裡沒有的舊片（以前的眼白之類）拿掉，免得清單裡留著沒人用的檔
            for name in os.listdir(ART):
                if name.startswith('rig_') and name.endswith('.png') and name[:-4] not in rig['parts']:
                    os.remove(os.path.join(ART, name))
            return self.reply(200, 'rig')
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
        if len(args) >= 2 and str(args[1]).startswith(('4', '5')) and '/ref/' not in str(args[0]):
            super().log_message(fmt, *args)


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Handler, directory=ROOT))
    url = 'http://localhost:%d/bear-rig.html' % PORT
    if '--serve' in sys.argv[1:]:
        print('蜂蜜小熊： ' + url + '（加 ?write 才會寫 App 的圖）', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        return 0
    threading.Thread(target=server.serve_forever, daemon=True).start()
    close = open_page(url + '?write' + ('&play' if '--play' in sys.argv[1:] else '&tiles' if '--tiles' in sys.argv[1:] else ''), show='--quiet' not in sys.argv[1:])       # --tiles：只畫「出去玩」的入口圖，小熊的拆片和身體卡不動
    if getattr(close, 'pid', None):
        print('（背景瀏覽器的行程 PID %d，畫完會關掉）' % close.pid, flush=True)
    try:
        finished = state['done'].wait(120)
    finally:
        close()                                   # 不管畫完、逾時還是出錯，自己開的那個瀏覽器都要收掉
        server.shutdown()
    if not finished:
        print('等了兩分鐘瀏覽器沒有回來。加 --show 用看得到的瀏覽器開一次，或自己開 %s 看看。' % url)
        return 1
    return 1 if any(r.get('problems') for r in state['reports']) else 0


if __name__ == '__main__':
    sys.exit(main())
