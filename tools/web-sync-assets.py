#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 Unity 專案裡的圖和聲音同步給網頁版（web/）。

網頁版不讀 Unity 的資產，只吃 web/assets/ 底下的檔案與一份清單 manifest.json。
這支做的事跟 Unity 的「2. 匯入卡片素材」一樣：讀 CardManifest.csv，照檔名把圖、名稱語音、叫聲接起來，
只是結果寫成 JSON 而不是 Deck 資產。

    python tools/web-sync-assets.py

改了 CSV、丟了新素材、重建場景（旋律、程式畫的圖會變）之後跑一次。只複製有變的檔，來源刪掉的也會跟著刪。
web/assets/ 是產生出來的，不進版控。
"""
import csv
import hashlib
import io
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'Assets', 'BabyApp')
DST = os.path.join(ROOT, 'web', 'assets')

IMAGE_EXT = ('.png', '.jpg', '.jpeg')
# 同名有兩個檔時的優先順序（跟 Builder 的 Prompt() 一樣先吃 wav）
AUDIO_EXT = ('.wav', '.mp3', '.ogg')

# 來源資料夾 → web/assets 底下的資料夾。卡片的子資料夾（Animals、Fruits…）攤平，代號本來就不會重複。
ART_DIRS = {
    'Art/Cards': 'cards',
    'Art/Covers': 'covers',
    'Art/Mascot': 'mascot',
    'Art/UI': 'ui',
    'Art/Songs': 'songs',
    'Art/Site': 'site',
    'Art/Outfits': 'outfits',
    'Art/Ambient': 'ambient',
}
AUDIO_DIRS = {
    'Audio/Cards': 'audio/cards',
    'Audio/Prompts': 'audio/prompts',
    'Audio/SFX': 'audio/sfx',
    'Audio/Songs': 'audio/songs',
}


def scan(source_dir, exts):
    """回傳 {檔名（不含副檔名，小寫）: 完整路徑}；同名時照 exts 的順序挑。"""
    found = {}
    base = os.path.join(SRC, *source_dir.split('/'))
    if not os.path.isdir(base):
        return found
    for folder, _, files in os.walk(base):
        for name in sorted(files):
            stem, ext = os.path.splitext(name)
            ext = ext.lower()
            if ext not in exts:
                continue
            key = stem.lower()
            path = os.path.join(folder, name)
            if key in found:
                old_ext = os.path.splitext(found[key])[1].lower()
                if exts.index(ext) >= exts.index(old_ext):
                    continue
            found[key] = path
    return found


def copy_all(mapping, exts, wanted):
    """把每個來源資料夾複製過去；回傳 {目的資料夾: {檔名: 相對路徑}}，並把用到的目的檔記進 wanted。"""
    result = {}
    copied = 0
    for source_dir, target_dir in mapping.items():
        table = {}
        for key, path in sorted(scan(source_dir, exts).items()):
            ext = os.path.splitext(path)[1].lower()
            rel = target_dir + '/' + key + ext
            out = os.path.join(DST, *rel.split('/'))
            os.makedirs(os.path.dirname(out), exist_ok=True)
            stat = os.stat(path)
            if (not os.path.exists(out) or os.path.getsize(out) != stat.st_size
                    or os.path.getmtime(out) < stat.st_mtime):
                shutil.copy2(path, out)
                copied += 1
            wanted.add(os.path.normcase(out))
            table[key] = rel
        result[target_dir] = table
    return result, copied


def read_manifest():
    path = os.path.join(SRC, 'CardManifest.csv')
    decks = {}
    order = []
    with io.open(path, encoding='utf-8-sig', newline='') as f:
        for i, parts in enumerate(csv.reader(f)):
            if not parts or not ''.join(parts).strip():
                continue
            if parts[0].strip().startswith('#'):
                continue
            if i == 0 and parts[0].strip() == 'deckId':
                continue
            if len(parts) < 8:
                print('  第 %d 行欄位不足，跳過：%s' % (i + 1, ','.join(parts)))
                continue
            p = [x.strip() for x in parts]
            deck_id = p[0]
            if deck_id not in decks:
                try:
                    sort_order = int(p[3])
                except ValueError:
                    sort_order = 0
                decks[deck_id] = {
                    'id': deck_id, 'name': p[1], 'nameEn': p[2],
                    'sortOrder': sort_order, 'color': p[4], 'cards': [],
                }
                order.append(deck_id)
            decks[deck_id]['cards'].append({'id': p[5], 'name': p[6], 'nameEn': p[7]})
    return [decks[d] for d in order]


def main():
    os.makedirs(DST, exist_ok=True)
    wanted = set()
    art, copied_art = copy_all(ART_DIRS, IMAGE_EXT, wanted)
    audio, copied_audio = copy_all(AUDIO_DIRS, AUDIO_EXT, wanted)

    cards = art['cards']
    covers = art['covers']
    card_audio = audio['audio/cards']

    decks = read_manifest()
    total = with_image = with_voice = 0
    for deck in decks:
        deck['cover'] = covers.get('cover_' + deck['id'].lower())
        deck['fallbackSound'] = card_audio.get(deck['id'].lower() + '_sound')
        for card in deck['cards']:
            key = card['id'].lower()
            card['image'] = cards.get(key)
            card['voice'] = card_audio.get(key)
            card['voiceEn'] = card_audio.get(key + '_en')
            card['sound'] = card_audio.get(key + '_sound')
            total += 1
            with_image += 1 if card['image'] else 0
            with_voice += 1 if card['voice'] else 0

    # 內容一模一樣的叫聲（卡車與工程車共用聲是同一段錄音的兩個檔）：找一找要知道它們是同一個聲音，
    # 才不會出「這是誰的聲音」這種只能用猜的題目。路徑 → 同一組的代號
    by_hash = {}
    for path in card_audio.values():
        if '_sound' not in os.path.basename(path):
            continue
        with open(os.path.join(DST, path.replace('/', os.sep)), 'rb') as f:
            by_hash.setdefault(hashlib.md5(f.read()).hexdigest()[:8], []).append(path)
    same_sound = {path: key for key, paths in by_hash.items() if len(paths) > 1 for path in paths}

    manifest = {
        'decks': decks,
        'sameSound': same_sound,
        'art': {name: table for name, table in art.items() if name not in ('cards', 'covers')},
        'prompts': audio['audio/prompts'],
        'sfx': audio['audio/sfx'],
        'songs': audio['audio/songs'],
    }
    out = os.path.join(DST, 'manifest.json')
    text = json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True)
    old = io.open(out, encoding='utf-8').read() if os.path.exists(out) else None
    if old != text:
        io.open(out, 'w', encoding='utf-8', newline='\n').write(text)
    wanted.add(os.path.normcase(out))

    # 來源已經不在的檔案跟著刪掉（改名、刪卡之後不會留著舊檔）
    removed = 0
    for folder, _, files in os.walk(DST):
        for name in files:
            path = os.path.join(folder, name)
            if os.path.normcase(path) not in wanted:
                os.remove(path)
                removed += 1

    size = sum(os.path.getsize(os.path.join(f, n)) for f, _, ns in os.walk(DST) for n in ns)
    print('網頁素材同步好了：%d 組 %d 張卡（有圖 %d、有中文語音 %d）。' % (len(decks), total, with_image, with_voice))
    print('  複製 %d 張圖、%d 個聲音，刪掉 %d 個舊檔；web/assets 共 %.1f MB。'
          % (copied_art, copied_audio, removed, size / 1048576.0))
    return 0


if __name__ == '__main__':
    sys.exit(main())
