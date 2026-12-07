#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""網頁版的本機伺服器：把 web/ 當網站根目錄送出去。

    python tools/web-serve.py          # http://localhost:8137
    python tools/web-serve.py 9000     # 換一個埠
    python tools/web-serve.py 8138 Builds/web-site   # 改送打包好的那一份（測離線用，網址加 ?sw）

同一個 Wi-Fi 底下的平板也連得到：網址是 http://<這台電腦的區網 IP>:8137
（啟動時會把找得到的 IP 印出來；Windows 防火牆第一次會問要不要放行）。

跟 `python -m http.server` 的差別只有一個：每個回應都帶 no-cache，
改了程式或素材之後重新整理就是新的，不會被瀏覽器的快取卡住。
"""
import functools
import http.server
import os
import socket
import sys

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web')


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{
        '.mjs': 'text/javascript',
        '.js': 'text/javascript',
        '.json': 'application/json',
        '.webmanifest': 'application/manifest+json',
        '.wav': 'audio/wav',
        '.webp': 'image/webp',
    })

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, fmt, *args):
        # 只印出錯的請求，正常的不洗版
        if len(args) >= 2 and str(args[1]).startswith(('4', '5')):
            super().log_message(fmt, *args)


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
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8137
    root = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else ROOT
    if not os.path.isdir(root):
        print('沒有這個資料夾：' + root)
        return 1
    if not os.path.exists(os.path.join(root, 'assets', 'manifest.json')):
        print('還沒有 assets/manifest.json，先跑：python tools/web-manifest.py')
    handler = functools.partial(Handler, directory=root)
    server = http.server.ThreadingHTTPServer(('0.0.0.0', port), handler)
    print('BabyApp 網頁版： http://localhost:%d' % port, flush=True)
    for ip in lan_addresses():
        print('  平板用這個： http://%s:%d' % (ip, port), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == '__main__':
    sys.exit(main())
