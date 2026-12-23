# 畫工地的三台機械（挖土機、推土機、吊車）和道具（砂石車、土、箱子、吊鉤）。2026-12-14。
# 純 Python 標準庫＋瀏覽器的 canvas，跟 tools/bear-rig.py 同一種做法：開一個本機頁面（tools/paper-scenes/machine-rig.html）
# 把 tools/paper-scenes/machines.js 的機械一片一片畫出來，傳回來存檔。
#
#   python tools/machine-rig.py                  # 在背景用看不到視窗的瀏覽器畫一次、寫檔、印結果
#   python tools/machine-rig.py digger props     # 只做這幾樣（digger／dozer／crane／truck／props）
#   python tools/machine-rig.py --look           # 只畫對照圖，不動 App 的檔
#   python tools/machine-rig.py --show           # 用看得到的預設瀏覽器開（除錯用；會多一個分頁）
#   python tools/machine-rig.py --serve          # 只開伺服器（Claude 的內建瀏覽器用），自己去開 http://localhost:8142/machine-rig.html
#
# 寫出來的東西：
#   web/assets/site/mach_{機械}_{片}.png   每一片（去背、裁到有顏色的範圍）；mach_dirt_*、mach_crate_*、mach_hook 是道具
#   web/src/modules/age2-4/machinerig.js   每一片在哪、關節在哪能動多少、油壓缸、特別的點（工具產生，不要手改）
#   Builds/machine-check/                  對照圖：{機械}_poses.png（休息、每個關節到最小、到最大）、{機械}_rest.png、props.png
# 頁面自己會檢查（每一片沒碰到畫布邊、照位置表疊回去跟整台直接畫的一樣、關節不露洞、吊臂伸到最長不斷開、油壓缸夠長），
# 印「寫好了」才算好；**某一台沒過，那一台的圖和位置表都不會動**。之後跑 python tools/web-manifest.py。
# 要改機械的樣子、關節、範圍：改 tools/paper-scenes/machines.js 再重跑。規格 docs/specs/2026-12-14-工地操作與戶外兩景.md。
import functools, http.server, json, os, re, sys, threading

from quiet_browser import open_page

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
ROOT = os.path.join(HERE, 'paper-scenes')
CHECK = os.path.join(PROJECT, 'Builds', 'machine-check')
ART = os.path.join(PROJECT, 'web', 'assets', 'site')
RIG = os.path.join(PROJECT, 'web', 'src', 'modules', 'age2-4', 'machinerig.js')
RIG_HEAD = """// 由 tools/machine-rig.py 產生，不要手改；要改機械的樣子、關節、範圍改 tools/paper-scenes/machines.js 再重跑那支工具。
// 每台機械的座標都是它自己的設計座標（像素、原點左上、y 往下）：size 是整個框、ground 是輪子和履帶底的 y、
// origin 是「這台站在哪」的那一點、unit 是幾個像素＝工地畫面的 1 S、bounds 是休息姿勢有顏色的範圍 [x0, y0, x1, y1]。
// joints：關節。hinge 繞 at 轉（逆時針為正、度，0＝畫出來的休息姿勢，min／max 是範圍；spin＝輪子，沒有範圍）；
//         slide 沿 axis（單位向量）滑（min／max 是像素）；parent＝掛在哪個關節底下。
// parts：照疊放順序（後 → 前）。art 是圖（web/assets/site/），box 是它在設計框裡的 [x, y, 寬, 高]，chain 是從車子本身到這一片
//        要經過哪幾個關節（外 → 內）。strut＝一支油壓缸：缸筒釘在 from、活塞桿的頭釘在 to（to 跟著 strut.joint 轉），
//        cyl／rod 是兩段各多長，App 用兩個色塊畫。slot＝ App 自己放東西的空位（鏟斗、車斗裡的土）。
// points：特別的點（休息姿勢時在 at，跟著 chain 動）。props：道具，一樣一張圖，size 是那張圖的大小（同一個 unit），
//         ring／top 是圖上的點（箱子的吊環頂、鉤子接繩子的地方和勾住吊環的地方）。
"""
NAME = 'export const MachineRig = '
PORT = 8142
LIMIT = 40 * 1024 * 1024
KEYS = ('digger', 'dozer', 'crane', 'truck', 'props')

state = {'reports': [], 'done': threading.Event(), 'wrote': set()}


def read_rig():
    if not os.path.exists(RIG):
        return {}
    text = open(RIG, encoding='utf-8').read()
    return json.loads(text[text.index(NAME) + len(NAME):].rstrip().rstrip(';'))


def write_rig(rig):
    ordered = {'version': 1}
    for key in KEYS:
        if key in rig:
            ordered[key] = rig[key]
    with open(RIG, 'w', encoding='utf-8', newline='\n') as f:
        f.write(RIG_HEAD + NAME + json.dumps(ordered, ensure_ascii=False, indent=1) + ';\n')


def arts_of(rig):
    names = set()
    for key, value in rig.items():
        if key == 'props':
            names.update(p['art'] for p in value.values())
        elif isinstance(value, dict):
            names.update(p['art'] for p in value.get('parts', []) if p.get('art'))
    return names


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{'.js': 'text/javascript'})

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
        m = re.match(r'^/(check|part)/([a-z0-9_]{1,80}\.png)$', self.path)
        if m:
            if data[:8] != b'\x89PNG\r\n\x1a\n':
                return self.reply(400, 'not png')
            if m.group(1) == 'part' and not m.group(2).startswith('mach_'):
                return self.reply(400, 'name')
            folder = CHECK if m.group(1) == 'check' else ART
            os.makedirs(folder, exist_ok=True)
            with open(os.path.join(folder, m.group(2)), 'wb') as f:
                f.write(data)
            return self.reply(200, m.group(2))
        m = re.match(r'^/rig/(%s)$' % '|'.join(KEYS), self.path)
        if m:
            entry = json.loads(data.decode('utf-8'))
            if not isinstance(entry, dict) or not entry:
                return self.reply(400, 'rig')
            if m.group(1) != 'props' and not (isinstance(entry.get('parts'), list) and len(entry['parts']) >= 3):
                return self.reply(400, 'rig')
            rig = read_rig()
            rig[m.group(1)] = entry
            write_rig(rig)
            state['wrote'].add(m.group(1))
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
        if len(args) >= 2 and str(args[1]).startswith(('4', '5')):
            super().log_message(fmt, *args)


def sweep():
    """位置表裡沒有的舊圖（改過片名之後留下來的 mach_*.png）拿掉。五樣都寫過才掃，只做一部分的時候不動。"""
    rig = read_rig()
    if not all(key in rig for key in KEYS):
        return
    keep = arts_of(rig)
    for name in sorted(os.listdir(ART)):
        if name.startswith('mach_') and name.endswith('.png') and name[:-4] not in keep:
            os.remove(os.path.join(ART, name))
            print('拿掉沒有在用的舊圖 ' + name, flush=True)


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    args = sys.argv[1:]
    only = [a for a in args if not a.startswith('--')]
    bad = [a for a in only if a not in KEYS]
    if bad:
        print('不認得：' + '、'.join(bad) + '（可以寫的：' + '、'.join(KEYS) + '）')
        return 2
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Handler, directory=ROOT))
    url = 'http://localhost:%d/machine-rig.html' % PORT
    if '--serve' in args:
        print('工地的機械： ' + url + '（加 ?write 才會寫 App 的圖）', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        return 0
    threading.Thread(target=server.serve_forever, daemon=True).start()
    query = [] if '--look' in args else ['write']
    if only:
        query.append('only=' + ','.join(only))
    close = open_page(url + ('?' + '&'.join(query) if query else ''), show='--show' in args)
    if getattr(close, 'pid', None):
        print('（背景瀏覽器的行程 PID %d，畫完會關掉）' % close.pid, flush=True)
    try:
        finished = state['done'].wait(180)
    finally:
        close()                                   # 不管畫完、逾時還是出錯，自己開的那個瀏覽器都要收掉
        server.shutdown()
    if not finished:
        print('等了三分鐘瀏覽器沒有回來。加 --show 用看得到的瀏覽器開一次，或自己開 %s 看看。' % url)
        return 1
    failed = any(r.get('problems') for r in state['reports'])
    if '--look' not in args and not failed and not only:
        sweep()
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
