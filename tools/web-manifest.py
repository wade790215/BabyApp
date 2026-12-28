#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""照 web/assets/ 裡現在有的圖和聲音，重寫素材清單 web/assets/manifest.json。

網頁版只認這份清單：哪張卡用哪張圖、哪個語音、哪個叫聲，全部是照檔名接的。

    python tools/web-manifest.py

改了 tools/CardManifest.csv、丟了新的圖或聲音、刪了檔之後跑一次（tools/web-pack.py 打包前也會自己跑）。
它只寫 manifest.json 這一個檔，不會複製、改名或刪掉任何素材。

檔名規則（副檔名以外一律小寫）：
    web/assets/cards/{cardId}.png            卡片的圖
    web/assets/covers/cover_{deckId}.png     主題的封面
    web/assets/audio/cards/{cardId}.wav      中文名稱        {cardId}_en.wav  英文名稱
    web/assets/audio/cards/{cardId}_sound.*  叫聲            {deckId}_sound.*  整組共用的叫聲
    web/assets/audio/prompts/{名字}.wav      小熊台詞、歌名、配件名稱（清單在 tools/prompts.csv）
    web/assets/audio/sfx/、audio/songs/      介面音效、兒歌旋律
    web/assets/{mascot,ui,songs,site,outfits,ambient,care}/   其他的圖，程式用檔名去拿
    web/assets/routines/routine_{情境}_{地點}_*.webp          互動情境的場景圖（python tools/paper-scenes.py 產生的，
                                                               位置表在 web/src/modules/{年齡組}/routinerig.js）

跑完會順便講哪裡沒接上（不會報錯、但東西其實沒出現的那種）：清單上的卡缺圖或缺名稱語音、
檔名對不上任何一張卡的檔（多半是打錯字）、同一個名字有兩個檔、台詞清單上有但沒有聲音檔的、
互動情境的位置表（routinerig.js）寫了但沒有圖檔的、
程式引用到不該引用的（年齡組只能用 core/，不能引用別的組或 shell/；core/ 和 shell/ 不能引用任何一組）。
沒有叫聲、沒有封面不算問題（兔子本來就沒叫聲，顏色、生活用品、身體本來就沒封面）。

結束碼：都接上了是 0；有東西沒接上是 2（清單照樣寫好，只是告訴叫它的人「這一份不該上線」——
tools/web-pack.py 看到 2 會停，所以 tools\\web-deploy.cmd 也會停）；出錯、清單沒寫出來是其他的碼。
"""
import csv
import hashlib
import io
import json
import os
import re
import sys

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, 'reconfigure'):
        stream.reconfigure(encoding='utf-8')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'web', 'assets')
# 結束碼：0＝清單寫好了、沒有發現沒接上的；2＝清單寫好了，但有東西沒接上（上面印了哪些）；其他＝出錯了、清單沒寫
NOT_WIRED = 2
CARDS_CSV = os.path.join(ROOT, 'tools', 'CardManifest.csv')
PROMPTS_CSV = os.path.join(ROOT, 'tools', 'prompts.csv')
SRC = os.path.join(ROOT, 'web', 'src')
MODULES = os.path.join(SRC, 'modules')   # 每個年齡組一個資料夾；位置表（routinerig.js、machinerig.js）在各自的資料夾裡，沒有也沒關係
IMPORT = re.compile(r'''(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew URL\(\s*)['"](\.[^'"]+)['"]''')

IMAGE_EXT = ('.png', '.jpg', '.jpeg', '.webp')
# 同名有兩個檔時的優先順序
AUDIO_EXT = ('.wav', '.mp3', '.ogg')

ART_DIRS = ['cards', 'covers', 'mascot', 'ui', 'songs', 'site', 'outfits', 'ambient', 'care', 'play', 'routines', 'dolls']
AUDIO_DIRS = ['audio/cards', 'audio/prompts', 'audio/sfx', 'audio/songs']


def rigs(name):
    """每個年齡組資料夾裡叫這個名字的位置表：[(給人看的路徑, 完整路徑)]。"""
    if not os.path.isdir(MODULES):
        return []
    found = [(group, os.path.join(MODULES, group, name)) for group in sorted(os.listdir(MODULES))]
    return [('web/src/modules/%s/%s' % (group, name), path) for group, path in found if os.path.exists(path)]


def check_imports(problems):
    """誰可以引用誰（規則寫在 web/src/modules/index.js）：core 只用 core，shell 用 core 和 shell，年齡組用 core 和自己。
    main.js 和 modules/index.js 是把它們接起來的地方，不管。順便抓引用到不存在的檔。"""
    def home_of(path):
        parts = os.path.relpath(path, SRC).replace(os.sep, '/').split('/')
        return '/'.join(parts[:2]) if parts[0] == 'modules' and len(parts) > 2 else parts[0]

    for folder, _, names in os.walk(SRC):
        for name in sorted(names):
            path = os.path.join(folder, name)
            here = home_of(path)
            if not name.endswith('.js') or here == 'main.js' or path == os.path.join(MODULES, 'index.js'):
                continue
            label = os.path.relpath(path, SRC).replace(os.sep, '/')
            for line in io.open(path, encoding='utf-8'):
                if line.lstrip().startswith(('//', '*', '/*')):
                    continue
                for found in IMPORT.findall(line):
                    target = os.path.normpath(os.path.join(folder, found))
                    if not os.path.exists(target):
                        problems.append('src/%s 引用的 %s 不在' % (label, found))
                    elif target.startswith(SRC + os.sep) and home_of(target) not in ({'core'} if here == 'core' else {'core', here}):
                        problems.append('src/%s 不能引用 %s（年齡組只能用 core/ 和自己；core/、shell/ 不能引用年齡組，要用就從 app.group 拿）' % (label, found))


def scan(folder, exts, problems):
    """回傳 {檔名（不含副檔名，小寫）: 相對於 web/assets 的路徑}；同名時照 exts 的順序挑。"""
    table = {}
    base = os.path.join(ASSETS, *folder.split('/'))
    if not os.path.isdir(base):
        return table
    for name in sorted(os.listdir(base)):
        stem, ext = os.path.splitext(name)
        if ext.lower() not in exts or not os.path.isfile(os.path.join(base, name)):
            continue
        key = stem.lower()
        if key in table:
            old = table[key]
            keep_old = exts.index(ext.lower()) >= exts.index(os.path.splitext(old)[1].lower())
            used, unused = (old, folder + '/' + name) if keep_old else (folder + '/' + name, old)
            problems.append('同一個名字有兩個檔：用的是 %s，%s 沒有用到（刪掉一個）' % (used, unused))
            if keep_old:
                continue
        table[key] = folder + '/' + name
    return table


def read_cards(problems):
    decks, order = {}, []
    with io.open(CARDS_CSV, encoding='utf-8-sig', newline='') as f:
        for i, parts in enumerate(csv.reader(f)):
            if not parts or not ''.join(parts).strip():
                continue
            if parts[0].strip().startswith('#'):
                continue
            if i == 0 and parts[0].strip() == 'deckId':
                continue
            if len(parts) < 8:
                problems.append('CardManifest.csv 第 %d 行欄位不足，跳過了：%s' % (i + 1, ','.join(parts)))
                continue
            if len(parts) > 8:
                problems.append('CardManifest.csv 第 %d 行多了一欄（名稱裡有逗號？），後面的欄位會錯位：%s'
                                % (i + 1, ','.join(parts)))
            p = [x.strip() for x in parts]
            deck_id = p[0]
            if not deck_id or not p[5]:
                problems.append('CardManifest.csv 第 %d 行的代號是空的，跳過了' % (i + 1))
                continue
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


def nearest(key, candidates):
    """打錯字的檔名最像哪一個代號（差兩個字以內才猜）。"""
    def distance(a, b):
        row = list(range(len(b) + 1))
        for i, ca in enumerate(a, 1):
            prev, row[0] = row[0], i
            for j, cb in enumerate(b, 1):
                prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (ca != cb))
        return row[-1]
    best = min(candidates, key=lambda c: distance(key, c), default=None)
    return best if best is not None and distance(key, best) <= 2 else None


def main():
    if not os.path.isdir(ASSETS):
        print('找不到 web/assets/。')
        return 1
    if not os.path.exists(CARDS_CSV):
        print('找不到 tools/CardManifest.csv。')
        return 1

    problems = []
    art = {name: scan(name, IMAGE_EXT, problems) for name in ART_DIRS}
    audio = {name: scan(name, AUDIO_EXT, problems) for name in AUDIO_DIRS}
    cards, covers, card_audio = art['cards'], art['covers'], audio['audio/cards']

    decks = read_cards(problems)
    total = with_image = with_voice = 0
    used_images, used_covers, used_audio, seen = set(), set(), set(), set()
    for deck in decks:
        deck_key = deck['id'].lower()
        deck['cover'] = covers.get('cover_' + deck_key)
        deck['fallbackSound'] = card_audio.get(deck_key + '_sound')
        used_covers.add('cover_' + deck_key)
        used_audio.add(deck_key + '_sound')
        missing_image = []
        for card in deck['cards']:
            key = card['id'].lower()
            if key in seen:
                problems.append('卡片代號 %s 在 CardManifest.csv 出現兩次' % card['id'])
            seen.add(key)
            card['image'] = cards.get(key)
            card['voice'] = card_audio.get(key)
            card['voiceEn'] = card_audio.get(key + '_en')
            card['sound'] = card_audio.get(key + '_sound')
            used_images.add(key)
            used_audio.update((key, key + '_en', key + '_sound'))
            total += 1
            with_image += 1 if card['image'] else 0
            with_voice += 1 if card['voice'] else 0
            if not card['image']:
                missing_image.append(card['id'])
            if not card['voice']:
                problems.append('%s 沒有中文名稱語音（audio/cards/%s.wav）' % (card['id'], key))
            if not card['voiceEn']:
                problems.append('%s 沒有英文名稱語音（audio/cards/%s_en.wav）' % (card['id'], key))
        if missing_image and len(missing_image) < len(deck['cards']):
            problems.append('%s 這組只有幾張缺圖，那幾張會直接從 App 消失：%s' % (deck['id'], '、'.join(missing_image)))
        elif missing_image:
            problems.append('%s 整組都沒有圖，會變成純文字卡' % deck['id'])

    # 檔名對不上任何一張卡的檔：多半是打錯字
    for label, table, used in (('cards', cards, used_images), ('covers', covers, used_covers),
                               ('audio/cards', card_audio, used_audio)):
        for key in sorted(set(table) - used):
            guess = nearest(key, used)
            problems.append('%s 對不上任何一張卡%s' % (table[key], '，是不是要叫 %s？' % guess if guess else ''))

    # 台詞清單上有、但沒有聲音檔的。順便把每一句的文字帶進清單：錄音室要把「這一段是哪一句話」顯示給家長看
    prompt_text = {}
    if os.path.exists(PROMPTS_CSV):
        with io.open(PROMPTS_CSV, encoding='utf-8-sig', newline='') as f:
            for row in csv.DictReader(f):
                name = (row.get('file') or '').strip()
                if name and name.lower() not in audio['audio/prompts']:
                    problems.append('tools/prompts.csv 的 %s 沒有聲音檔（audio/prompts/%s.wav）' % (name, name))
                elif name:
                    prompt_text[name.lower()] = (row.get('text') or '').strip()

    # 互動情境的位置表（工具產生的 routinerig.js）寫到的每一張圖都要在 web/assets/routines/ 裡
    for label, path in rigs('routinerig.js'):
        text = io.open(path, encoding='utf-8').read()
        try:
            rig = json.loads(text[text.index('{', text.index('RoutineRig')):text.rindex('}') + 1])
        except ValueError:
            rig = None
            problems.append('%s 讀不懂（它是工具產生的，重跑 python tools/paper-scenes.py）' % label)
        for routine, places in sorted((rig or {}).items()):
            for place, entry in sorted(places.items()):
                names = [entry.get('bg')]
                for piece in entry.get('pieces', []):
                    names.append(piece.get('art'))
                    names.append((piece.get('shadow') or {}).get('art'))
                    names.extend(alt.get('art') for alt in (piece.get('alts') or {}).values())
                    names.extend(who.get('art') for who in (piece.get('cast') or {}).values())   # 這個位置每次站不同的人：每個人一張圖
                for name in names:
                    if name and name.lower() not in art['routines']:
                        problems.append('位置表的 %s / %s 要用 routines/%s.webp，但沒有這張圖（重跑 python tools/paper-scenes.py %s %s）'
                                        % (routine, place, name, routine, place))

    # 角色的骨架表（工具產生的 dollrig.js）：每一隻的零件圖都要在 web/assets/dolls/，位置表用到的每一隻都要有骨架
    for label, path in rigs('dollrig.js'):
        text = io.open(path, encoding='utf-8').read()
        try:
            dolls = json.loads(text[text.index('{', text.index('DollRig')):text.rindex('}') + 1])
        except ValueError:
            problems.append('%s 讀不懂（它是工具產生的，重跑 python tools/doll-rig.py）' % label)
            continue
        for name, doll in dolls.items():
            if doll.get('sheet') not in art['dolls']:
                problems.append('%s 的 %s 缺零件圖 %s（重跑 python tools/doll-rig.py %s）' % (label, name, doll.get('sheet'), name))
        beside = os.path.join(os.path.dirname(path), 'routinerig.js')
        used = set(re.findall(r'"doll":\s*\{\s*"id":\s*"([a-z0-9]+)"', io.open(beside, encoding='utf-8').read())) if os.path.exists(beside) else set()
        for name in sorted(used - set(dolls)):
            problems.append('位置表用到 %s 的骨架，但 %s 裡沒有這一隻（python tools/doll-rig.py %s）' % (name, label, name))

    # 工地機械的位置表（工具產生的 machinerig.js）寫到的每一張圖都要在 web/assets/site/ 裡
    for label, path in rigs('machinerig.js'):
        text = io.open(path, encoding='utf-8').read()
        try:
            machines = json.loads(text[text.index('{', text.index('MachineRig')):text.rindex('}') + 1])
        except ValueError:
            machines = {}
            problems.append('%s 讀不懂（它是工具產生的，重跑 python tools/machine-rig.py）' % label)
        for key, entry in sorted(machines.items()):
            if not isinstance(entry, dict):
                continue
            names = [p.get('art') for p in entry.values()] if key == 'props' else [p.get('art') for p in entry.get('parts', [])]
            for name in sorted(set(n for n in names if n)):
                if name.lower() not in art['site']:
                    problems.append('工地機械的位置表（%s）要用 site/%s.png，但沒有這張圖（重跑 python tools/machine-rig.py）' % (key, name))

    check_imports(problems)

    # 內容一模一樣的叫聲（卡車與工程車共用聲是同一段錄音的兩個檔）：找一找要知道它們是同一個聲音，
    # 才不會出「這是誰的聲音」這種只能用猜的題目。路徑 → 同一組的代號
    by_hash = {}
    for path in card_audio.values():
        if '_sound' not in os.path.basename(path):
            continue
        with open(os.path.join(ASSETS, path.replace('/', os.sep)), 'rb') as f:
            by_hash.setdefault(hashlib.md5(f.read()).hexdigest()[:8], []).append(path)
    same_sound = {path: key for key, paths in by_hash.items() if len(paths) > 1 for path in paths}

    manifest = {
        'decks': decks,
        'sameSound': same_sound,
        'art': {name: table for name, table in art.items() if name not in ('cards', 'covers')},
        'prompts': audio['audio/prompts'],
        'promptText': prompt_text,
        'sfx': audio['audio/sfx'],
        'songs': audio['audio/songs'],
    }
    out = os.path.join(ASSETS, 'manifest.json')
    text = json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True)
    old = io.open(out, encoding='utf-8').read() if os.path.exists(out) else None
    if old != text:
        io.open(out, 'w', encoding='utf-8', newline='\n').write(text)

    size = sum(os.path.getsize(os.path.join(f, n)) for f, _, ns in os.walk(ASSETS) for n in ns)
    print('素材清單%s：%d 組 %d 張卡（有圖 %d、有中文語音 %d）；web/assets 共 %.1f MB。'
          % ('更新了' if old != text else '沒有變', len(decks), total, with_image, with_voice, size / 1048576.0))
    if problems:
        print('有 %d 個地方沒接上：' % len(problems))
        for line in problems:
            print('  - ' + line)
        # 清單照樣寫好了，但結束碼不是 0（2026-12-13）：以前不管有沒有沒接上的都回 0，打包和上線照樣過，
        # 缺圖、缺聲音的版本就這樣上去了。tools/web-pack.py 看到這個碼會停下來（要硬過加 --allow-missing）。
        return NOT_WIRED
    print('沒有發現沒接上的東西。')
    return 0


if __name__ == '__main__':
    sys.exit(main())
