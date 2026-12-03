#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把網頁版整理成一包可以直接上傳到靜態主機（Cloudflare Pages）的資料夾。

    python tools/web-pack.py            # 先同步素材，再輸出到 Builds/web-site/
    python tools/web-pack.py --no-sync  # 不重新同步素材，直接打包 web/ 現在的樣子

輸出的 Builds/web-site/ 就是整個網站：index.html、app.webmanifest、_headers、sw.js、src/、vendor/、assets/。
說明檔（web/README.md）不放進去。Builds/ 不進版控。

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

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, 'web')
OUT = os.path.join(ROOT, 'Builds', 'web-site')

# web/ 底下要放進網站的東西；沒列的（README.md…）不放
INCLUDE = ['index.html', 'app.webmanifest', '_headers', 'sw.js', 'src', 'vendor', 'assets']
# 有就放、沒有也不算錯的
OPTIONAL = {'sw.js'}

# 不放進離線清單的：_headers 是給 Cloudflare 看的設定（不會被當成檔案送出來），sw.js 是它自己
NOT_CACHED = {'_headers', 'sw.js'}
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
            if rel in NOT_CACHED:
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


def main():
    if '--no-sync' not in sys.argv:
        result = subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'web-sync-assets.py')])
        if result.returncode != 0:
            print('同步素材失敗，沒有打包。')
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
            shutil.copytree(src, dst)
        else:
            shutil.copy2(src, dst)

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
    if offline > 0:
        print('  離線清單：%d 個檔（寫在 sw.js 裡）' % offline)
    if too_big:
        print('  這些檔超過 25 MiB，Cloudflare Pages 不收：' + '、'.join(too_big))
        return 1
    if count > DRAG_DROP_MAX_FILES:
        print('  超過 %d 個檔，後台的拖曳上傳放不下，要用 wrangler 指令。' % DRAG_DROP_MAX_FILES)

    return 0


if __name__ == '__main__':
    sys.exit(main())
