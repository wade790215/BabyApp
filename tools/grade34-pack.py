#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把三、四年級模組單獨整理成一包可以上傳的小網站（試玩用，跟幼兒版的站分開）。

    python tools/grade34-pack.py     # 輸出到 Builds/grade34-site/

core 還沒有「選年齡 → 載入那一組」之前，三、四年級先放在自己的一個 Cloudflare Pages 專案上，
免得從這個分支部署把線上的幼兒版蓋回舊的。core 接好之後這支和 tools/grade34-deploy.cmd 就不用了。

這一包只放模組真的用到的東西：
  index.html            模組的入口頁（base 改成站的根）
  src/core/             共用的程式（整個資料夾照抄，沒有改）
  src/modules/grade34/  這個模組（測試和說明檔不放）
  vendor/               Pixi
  assets/manifest.json、assets/mascot/、assets/audio/sfx/   小熊的圖和六個木頭聲
  _headers              請搜尋引擎不要收錄
卡片的圖、語音、叫聲、兒歌都不放——模組用不到，而且那些素材的授權還沒處理完，不要多放一份到網路上。
素材清單（manifest.json）照抄整份：裡面列的其他檔在這一包裡不存在，模組不會去拿。
沒有 Service Worker（不能離線）、沒有雲端同步的後端。

上傳不能寫在這支裡（這台的 python 是 Microsoft Store 版，wrangler 會說沒登入），用 tools/grade34-deploy.cmd。
"""
import os
import shutil
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, 'web')
OUT = os.path.join(ROOT, 'Builds', 'grade34-site')
VERSION_NOTE = os.path.join(ROOT, 'Builds', 'grade34-site-version.txt')
MODULE = os.path.join('src', 'modules', 'grade34')

# (來源，相對於 web/；目的，相對於輸出)
TREES = [
    (os.path.join('src', 'core'), os.path.join('src', 'core')),
    (MODULE, MODULE),
    ('vendor', 'vendor'),
    (os.path.join('assets', 'mascot'), os.path.join('assets', 'mascot')),
    (os.path.join('assets', 'audio', 'sfx'), os.path.join('assets', 'audio', 'sfx')),
]
FILES = [
    (os.path.join('assets', 'manifest.json'), os.path.join('assets', 'manifest.json')),
    ('_headers', '_headers'),
    # 雲端同步的後端（Pages 的進階模式；只處理 /api/*，要在後台綁 R2 儲存桶 SYNC_BUCKET 才會動）
    ('_worker.js', '_worker.js'),
    ('_routes.json', '_routes.json'),
]
# 模組資料夾裡不放進網站的
SKIP_DIRS = {'test', '__pycache__'}
SKIP_FILES = {'README.md', 'index.html'}


def git(*args):
    try:
        out = subprocess.run(['git'] + list(args), cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
        return out.stdout.strip() if out.returncode == 0 else ''
    except OSError:
        return ''


def main():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)

    for src, dst in TREES:
        source = os.path.join(WEB, src)
        if not os.path.isdir(source):
            print('找不到 web/%s，沒有打包。' % src.replace(os.sep, '/'))
            return 1
        in_module = src == MODULE

        def ignore(folder, names, in_module=in_module):
            skipped = [n for n in names if n in SKIP_DIRS]
            if in_module:
                skipped += [n for n in names if n in SKIP_FILES]
            return skipped
        shutil.copytree(source, os.path.join(OUT, dst), ignore=ignore)

    for src, dst in FILES:
        source = os.path.join(WEB, src)
        if not os.path.isfile(source):
            print('找不到 web/%s，沒有打包。' % src.replace(os.sep, '/'))
            return 1
        os.makedirs(os.path.dirname(os.path.join(OUT, dst)) or OUT, exist_ok=True)
        shutil.copyfile(source, os.path.join(OUT, dst))

    # 入口頁：模組裡那一份的 base 是指回 web/ 的（../../../），放到站的根之後改成 ./
    with open(os.path.join(WEB, MODULE, 'index.html'), encoding='utf-8') as f:
        page = f.read()
    old = '<base href="../../../">'
    if old not in page:
        print('模組的 index.html 裡找不到 %s，沒有打包。' % old)
        return 1
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(page.replace(old, '<base href="./">'))

    commit = git('rev-parse', '--short', 'HEAD') or 'unknown'
    dirty = bool(git('status', '--porcelain'))
    label = 'g34-' + commit + ('-dirty' if dirty else '')
    with open(VERSION_NOTE, 'w', encoding='utf-8', newline='\n') as f:
        f.write(label + '\n')

    count, size = 0, 0
    for folder, _, names in os.walk(OUT):
        for name in names:
            count += 1
            size += os.path.getsize(os.path.join(folder, name))
    print('打包好了：Builds/grade34-site/')
    print('  %d 個檔，%.1f MB' % (count, size / 1024 / 1024))
    print('  版本：%s（%s）' % (label, time.strftime('%Y-%m-%d %H:%M')))
    if dirty:
        print('  注意：有還沒 commit 的改動，這一包對不到任何一個 commit。')
    print('  本機試：python tools/web-serve.py 8143 Builds/grade34-site --no-sync，開 http://localhost:8143/')
    return 0


if __name__ == '__main__':
    sys.exit(main())
