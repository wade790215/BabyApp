#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""剪紙風的場景圖：把 tools/paper-scenes/ 裡用程式畫的場景，輸出成 App 用的圖和位置表。

    python tools/paper-scenes.py kindergarten              # 這個情境的每個地點全部重畫
    python tools/paper-scenes.py kindergarten gate yard    # 只畫這幾個地點
    python tools/paper-scenes.py --serve                   # 只開伺服器不開瀏覽器（Claude 的內建瀏覽器用）
    python tools/paper-scenes.py kindergarten --show       # 用看得到的預設瀏覽器開（除錯用；會多一個分頁）
    python tools/paper-scenes.py home --forget street      # 不要了的地點：從位置表拿掉、圖刪掉（先從 shots.js 拿掉）
    python tools/paper-scenes.py kindergarten gate --dolls # 只補位置表的骨架欄位（角色站哪、多大），圖不重畫（見 tools/doll-rig.py）
    python tools/web-manifest.py                           # 畫完要跑這個

一個地點會寫出：
    web/assets/routines/routine_{情境}_{地點}_bg.webp              背景（地面＋不能點的東西和它們的影子），2048×1152
    web/assets/routines/routine_{情境}_{地點}_{東西}[_{樣子}].webp  每一樣可以點的東西，去背
    web/assets/routines/routine_{情境}_{地點}_{東西}_shadow.webp    它在地上的影子（一半大）
    web/src/modules/age2-4/routinerig.js                            每一樣東西在畫面上的位置（工具產生，不要手改）
    Builds/paper-check/{情境}_{地點}.png                            對照圖：照位置表擺回去的樣子＋點得到的範圍

圖是瀏覽器畫的（場景是 JavaScript 寫的）：這支只開一個只聽本機的伺服器、開那一頁、收它交回來的檔。
**在背景用看不到視窗的瀏覽器跑**（自己找 Chrome，沒有就 Edge；headless、用完就丟的設定檔、畫完把那個行程關掉——
tools/quiet_browser.py），不會在你平常用的瀏覽器跳分頁；`--show` 才會用預設瀏覽器開一個看得到的分頁
（那時預設瀏覽器要是 Chrome／Edge／Firefox，Safari 的 canvas 存不出 WebP）。每個地點都印「都過了」才算好；
有地點沒過的話那個地點的位置表不會更新，結束碼不是 0。地點有哪些、每樣東西放哪：tools/paper-scenes/shots.js。
"""
import functools
import http.server
import json
import os
import re
import sys
import threading
import time

from quiet_browser import open_page

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
ROOT = os.path.join(HERE, 'paper-scenes')
ART = os.path.join(PROJECT, 'web', 'assets', 'routines')
CHECK = os.path.join(PROJECT, 'Builds', 'paper-check')
RIG = os.path.join(PROJECT, 'web', 'src', 'modules', 'age2-4', 'routinerig.js')
RIG_HEAD = ('// 互動情境每一樣東西在畫面上的位置：工具產生的（python tools/paper-scenes.py），不要手改。\n'
            '// u、v＝那一片底邊的中點在 16:9 畫面裡的位置（0～1，v 從下往上）；w、h＝佔畫面寬、高的比例；order 越大越前面。\n'
            'export const RoutineRig = ')
PORT = 8139
LIMIT = 40 * 1024 * 1024

state = {'reports': [], 'done': threading.Event()}


def read_rig():
    if not os.path.exists(RIG):
        return {}
    text = open(RIG, encoding='utf-8').read()
    return json.loads(text[text.index('export const RoutineRig = ') + len('export const RoutineRig = '):].rstrip().rstrip(';'))


def write_rig(rig):
    text = RIG_HEAD + json.dumps(rig, ensure_ascii=False, indent=2) + ';\n'
    for left in range(100, -1, -1):               # Windows 偶爾會被防毒或編輯器擋一下（別的程式正在讀這個檔）：等它放開
        try:
            with open(RIG, 'w', encoding='utf-8', newline='\n') as f:
                f.write(text)
            return
        except OSError:
            if not left:
                raise
            time.sleep(0.1)


def put_dolls(routine, place, found):
    """把骨架欄位補進位置表（--dolls）：這一片、它的其他樣子（alts）、輪流站的人（cast）各自的 doll；沒有骨架的把舊的拿掉。"""
    rig = read_rig()
    entry = rig.get(routine, {}).get(place)
    if not entry:
        return False

    def put(target, doll):
        target.pop('doll', None)
        if doll:
            target['doll'] = doll
    entry.pop('tone', None)
    if found.get('tone'):
        entry['tone'] = found['tone']             # 這個地點自己的色調（零件圖是共用的，App 照它調）
    for piece in entry['pieces']:
        mine = found['things'].get(piece['id'])
        if not mine:
            continue
        put(piece, mine.get('doll'))
        for group in ('alts', 'cast'):
            for name, target in piece.get(group, {}).items():
                put(target, mine.get(group, {}).get(name))
    write_rig(rig)
    return True


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{
        '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp',
    })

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
        m = re.match(r'^/save/(routine_[a-z0-9_]{1,80}\.webp)$', self.path)
        if m:
            if data[:4] != b'RIFF' or data[8:12] != b'WEBP':
                return self.reply(400, 'not webp')
            os.makedirs(ART, exist_ok=True)
            with open(os.path.join(ART, m.group(1)), 'wb') as f:
                f.write(data)
            return self.reply(200, m.group(1))
        m = re.match(r'^/check/([a-z0-9_]{1,80}\.png)$', self.path)
        if m:
            if data[:8] != b'\x89PNG\r\n\x1a\n':
                return self.reply(400, 'not png')
            os.makedirs(CHECK, exist_ok=True)
            with open(os.path.join(CHECK, m.group(1)), 'wb') as f:
                f.write(data)
            return self.reply(200, m.group(1))
        m = re.match(r'^/rig/([a-z0-9]{1,40})/([a-z0-9]{1,40})$', self.path)
        if m:
            place = json.loads(data.decode('utf-8'))
            if not isinstance(place.get('pieces'), list) or not isinstance(place.get('bg'), str):
                return self.reply(400, 'rig')
            rig = read_rig()
            rig.setdefault(m.group(1), {})[m.group(2)] = place
            write_rig(rig)
            return self.reply(200, 'rig')
        m = re.match(r'^/dolls/([a-z0-9]{1,40})/([a-z0-9]{1,40})$', self.path)
        if m:
            return self.reply(200, 'ok') if put_dolls(m.group(1), m.group(2), json.loads(data.decode('utf-8'))) else self.reply(400, 'place')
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


def places_of(routine):
    """shots.js 裡這個情境有哪些地點（照寫的順序）。只認「四個空白＋名字: {」這種寫法。"""
    text = open(os.path.join(ROOT, 'shots.js'), encoding='utf-8').read()
    m = re.search(r'^  %s: \{\n(.*?)^  \},' % re.escape(routine), text, re.S | re.M)
    return re.findall(r'^    ([a-z0-9]+): \{', m.group(1), re.M) if m else []


def forget_places(routine, places):
    """--forget：把不要了的地點從位置表拿掉、圖刪掉（shots.js 裡已經沒有的地點，工具不會自己清）。"""
    if not places:
        print('要寫是哪幾個地點：python tools/paper-scenes.py %s --forget 地點…' % routine)
        return 1
    known = places_of(routine)
    if not known:                                 # 讀不懂 shots.js 的那一塊就不知道哪些還在用：不刪
        print('tools/paper-scenes/shots.js 裡找不到情境：%s（讀不到它有哪些地點，所以不刪）' % routine)
        return 1
    still = [p for p in places if p in known]
    if still:
        print('shots.js 的 %s 裡還有這幾個地點，先從那裡拿掉再來：%s' % (routine, '、'.join(still)))
        return 1
    rig = read_rig()
    for place in places:
        gone = bool(rig.get(routine, {}).pop(place, None))
        prefix = 'routine_%s_%s_' % (routine, place)
        files = [f for f in os.listdir(ART) if f.startswith(prefix)]
        for f in files:
            os.remove(os.path.join(ART, f))
        print('%s / %s：%s，刪了 %d 張圖' % (routine, place, '從位置表拿掉了' if gone else '位置表裡本來就沒有', len(files)))
    write_rig(rig)
    print('接著跑：python tools/web-manifest.py')
    return 0


def main():
    args = sys.argv[1:]
    serve_only = '--serve' in args
    show = '--show' in args
    dolls = '--dolls' in args
    forget = '--forget' in args
    args = [a for a in args if not a.startswith('--')]
    if forget and args:
        return forget_places(args[0], args[1:])  # 不用開伺服器
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Handler, directory=ROOT))
    if serve_only:
        print('剪紙風場景： http://localhost:%d/shoot.html?routine=…&places=…' % PORT, flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        return 0
    if not args:
        print(__doc__)
        return 1
    routine, places = args[0], args[1:] or places_of(args[0])
    if not places:
        print('tools/paper-scenes/shots.js 裡找不到情境：' + routine)
        return 1
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = 'http://localhost:%d/shoot.html?routine=%s&places=%s' % (PORT, routine, ','.join(places)) + ('&dolls' if dolls else '')
    print(('用瀏覽器畫：' if show else '在背景畫：') + url, flush=True)
    close = open_page(url, show=show)
    if getattr(close, 'pid', None):
        print('（背景瀏覽器的行程 PID %d，畫完會關掉）' % close.pid, flush=True)
    try:
        finished = state['done'].wait(600)
    finally:
        close()                                   # 不管畫完、逾時還是出錯，自己開的那個瀏覽器都要收掉
        server.shutdown()
    ok = [r for r in state['reports'] if r.get('ok')]
    if not finished:
        print('等了 10 分鐘沒畫完。加 --show 用看得到的瀏覽器開一次，看頁面上寫什麼。')
    print('%d 個地點裡 %d 個都過了。' % (len(places), len(ok)) + ('接著跑：python tools/web-manifest.py' if ok else ''))
    return 0 if finished and len(ok) == len(places) else 1


if __name__ == '__main__':
    sys.exit(main())
