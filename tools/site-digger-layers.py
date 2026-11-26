#!/usr/bin/env python3
"""把挖土機的卡片圖切成一層一層給「工地」用，手臂才能自己動。

    python tools/site-digger-layers.py

讀 Assets/BabyApp/Art/Cards/Construction/construction_excavator.png，寫到 Assets/BabyApp/Art/Site/：

    site_digger_under.png    履帶與轉盤（留在地上不動）
    site_digger_body.png     車身（駕駛艙、引擎、底座）
    site_digger_boom.png     大臂（接在車身上的那一截）
    site_digger_stick.png    小臂（接在大臂前端、往下垂的那一截）
    site_digger_bucket.png   鏟斗（連同它上面那片黃色的連桿）
    site_digger_cyl.png      黃色的油壓缸筒（底端帶一顆插銷）
    site_digger_cyl_dark.png 深色的油壓缸筒（大臂底下那一支）
    site_digger_rod.png      深色的活塞桿

前五張都跟卡片圖一樣大（1024），照「履帶 → 大臂 → 車身 → 小臂 → 鏟斗」疊起來就是卡片圖，
只差三支油壓缸：卡片圖上畫死的那三支被拿掉了，改用後面三張小圖在執行時兩頭對準插銷去擺
（手臂一動，缸筒與活塞桿就一伸一縮）。純 Python，不用裝任何套件。

怎麼切：
- 履帶：從履帶上的一個點（SEED）沿著深色長出去。
- 其餘的照下面那些從圖上量出來的線與點分給各層。車身、大臂、小臂是同一個黃色，交界在圖上看不出來，
  所以分界是人定的：定在哪裡不要緊，要緊的是每一層在關節附近都多留一塊（藏在前面那層的後面），
  轉起來才不會露出縫。
- 被別層蓋住的地方要補：車身前面那一塊被鏟斗的齒蓋住的角、大臂伸進小臂底下的那一頭、
  大臂藏在車身後面的腳、小臂末端的圓頭。

換了挖土機的圖要重跑，下面那些數字（都是 1024 圖上的像素，y 往下）全部要照新圖重量，
SiteScreen 裡同一組關節與插銷的位置也要跟著改。
"""
import math
import os
import struct
import sys
import zlib
from collections import deque

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'Assets/BabyApp/Art/Cards/Construction/construction_excavator.png')
OUT = os.path.join(ROOT, 'Assets/BabyApp/Art/Site')

SEED = (435, 780)        # 履帶中間那塊深色上的一點
BODY_BOTTOM = 669        # 車身底緣在第幾列
YELLOW = (247, 204, 7)   # 車身與手臂的黃
DARK = (70, 83, 108)     # 鏟斗、油壓缸的深藍灰
PIN = (72, 84, 107)      # 插銷

# 關節（轉軸）——圖上沒有畫，是照形狀定的；SiteScreen 裡要用同一組
P1 = (481.0, 471.0)      # 大臂接車身
J2 = (803.0, 256.0)      # 小臂接大臂
J3 = (888.5, 528.0)      # 鏟斗接小臂（圖上有畫插銷）
# 三支油壓缸兩頭的插銷：A 是缸筒那一頭，B 是活塞桿那一頭
A1, B1 = (511.75, 641.75), (552.0, 404.0)   # 車身 → 大臂
A2, B2 = (566.75, 288.5), (780.6, 170.0)    # 大臂 → 小臂頂端
A3, B3 = (868.5, 301.0), (941.5, 549.5)     # 小臂 → 鏟斗的連桿

# 大臂真正的上緣（上面那支黃色缸筒不算）：x → y
BOOM_TOP = [(530, 320), (545, 308), (560, 299.5), (590, 288), (624, 277), (660, 264),
            (708, 246.5), (756, 234), (780, 228)]


def cut_x(y):
    """車身與大臂的分界：駕駛艙右上角的缺口往右下一直切到車身前緣。"""
    return 464.0 if y < 409 else 463.0 + (y - 409) * (36.0 / 121.0)


def stick_right(y):
    """小臂真正的右緣（旁邊那支黃色缸筒不算）。"""
    return 869.5 + 0.204 * (y - 350) if y <= 458 else 891.5 + 0.25 * (y - 458)


def stick_left(y):
    """小臂的左緣；中間那一段是它跟大臂的交界。"""
    if y < 232:
        return 758.0
    if y <= 287:
        return 764.0 + (y - 232) * 0.2
    return 770.0


def boom_top(x):
    if x < BOOM_TOP[0][0]:
        return -1.0
    for (x0, y0), (x1, y1) in zip(BOOM_TOP, BOOM_TOP[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return BOOM_TOP[-1][1]


def dist(x, y, p):
    return math.hypot(x - p[0], y - p[1])


def read_png(path):
    data = open(path, 'rb').read()
    pos, width, height, colour, idat = 8, 0, 0, 0, b''
    while pos < len(data):
        length = struct.unpack('>I', data[pos:pos + 4])[0]
        kind = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        if kind == b'IHDR':
            width, height, depth, colour, _, _, interlace = struct.unpack('>IIBBBBB', body)
            if depth != 8 or interlace != 0 or colour != 6:
                sys.exit('只讀得了 8-bit RGBA、非交錯的 PNG')
        elif kind == b'IDAT':
            idat += body
        pos += 12 + length
    raw = zlib.decompress(idat)
    stride = width * 4 + 1
    rows, prev = [], bytearray(width * 4)
    for y in range(height):
        f = raw[y * stride]
        line = bytearray(raw[y * stride + 1:(y + 1) * stride])
        if f == 1:
            for i in range(4, len(line)):
                line[i] = (line[i] + line[i - 4]) & 255
        elif f == 2:
            for i in range(len(line)):
                line[i] = (line[i] + prev[i]) & 255
        elif f == 3:
            for i in range(len(line)):
                a = line[i - 4] if i >= 4 else 0
                line[i] = (line[i] + ((a + prev[i]) >> 1)) & 255
        elif f == 4:
            for i in range(len(line)):
                a = line[i - 4] if i >= 4 else 0
                b = prev[i]
                c = prev[i - 4] if i >= 4 else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))) & 255
        prev = line
        rows.append(line)
    return width, height, rows


def write_png(path, width, height, rows):
    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(row) for row in rows)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def split_tracks(width, height, rows):
    """履帶一層、其餘一層（車身底緣被履帶佔掉的那幾列補成黃色）。"""
    def kind(x, y):
        i = x * 4
        r, g, b, a = rows[y][i], rows[y][i + 1], rows[y][i + 2], rows[y][i + 3]
        if a < 24:
            return 0
        if r > 200 and g > 170 and b < 120 and a > 200:
            return 1      # 車身的黃
        if b > 180 and r < 190:
            return 2      # 窗戶的藍
        if r < 130 and g < 130 and b < 150:
            return 3      # 深色
        return 4          # 邊緣的混色

    if kind(*SEED) != 3:
        sys.exit('SEED %s 不在深色上：圖換過了嗎？照新圖把 SEED 改到履帶上。' % (SEED,))

    under = [bytearray(width) for _ in range(height)]
    under[SEED[1]][SEED[0]] = 1
    queue, edge = deque([SEED]), deque()
    while queue:
        cx, cy = queue.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if not (0 <= nx < width and 0 <= ny < height) or under[ny][nx]:
                continue
            k = kind(nx, ny)
            if k == 3:
                under[ny][nx] = 1
                queue.append((nx, ny))
            elif k == 4:
                edge.append((nx, ny, 1))
    while edge:
        cx, cy, depth = edge.popleft()
        if under[cy][cx]:
            continue
        under[cy][cx] = 1
        if depth >= 3:
            continue
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < width and 0 <= ny < height and not under[ny][nx] and kind(nx, ny) == 4:
                edge.append((nx, ny, depth + 1))

    lower = [bytearray(width * 4) for _ in range(height)]
    upper = [bytearray(row) for row in rows]
    count = 0
    for y in range(height):
        for x in range(width):
            if not under[y][x]:
                continue
            i = x * 4
            lower[y][i:i + 4] = rows[y][i:i + 4]
            count += 1
            if y <= BODY_BOTTOM:
                upper[y][i:i + 4] = bytes((YELLOW[0], YELLOW[1], YELLOW[2], 255))
            elif y == BODY_BOTTOM + 1:
                upper[y][i:i + 4] = bytes((YELLOW[0], YELLOW[1], YELLOW[2], 120))
            else:
                upper[y][i:i + 4] = bytes(4)
    return lower, upper, count


BODY, BOOM, STICK, BUCKET, GONE = 1, 2, 3, 4, 5
NAMES = {BODY: 'body', BOOM: 'boom', STICK: 'stick', BUCKET: 'bucket'}
# 小臂的方向（從接大臂的關節指向接鏟斗的關節）
STICK_AXIS = ((J3[0] - J2[0]) / math.hypot(J3[0] - J2[0], J3[1] - J2[1]),
              (J3[1] - J2[1]) / math.hypot(J3[0] - J2[0], J3[1] - J2[1]))


def past_stick_end(x, y):
    """在小臂的方向上，超過鏟斗插銷多遠（負的＝還沒到）。"""
    return (x - J3[0]) * STICK_AXIS[0] + (y - J3[1]) * STICK_AXIS[1]


def classify(x, y, darkish):
    """這個像素歸哪一層。回傳 (層, 是不是小臂與鏟斗都要有)。GONE＝圖上畫死的油壓缸，丟掉。"""
    # 手臂的末端：鏟斗、連桿、小臂的尾巴
    if x >= 750 and y >= 500:
        d3 = dist(x, y, J3)
        if d3 <= 18:
            return STICK, True              # 插銷周圍那一圈：鏟斗帶著它轉，小臂底下也留一份
        if darkish:
            if dist(x, y, B3) <= 8.5:
                return BUCKET, False
            if y < 541 and x >= 905:
                return GONE, False          # 鏟斗那支的活塞桿
            return (BUCKET if y >= 536 else GONE), False
        if x < 795:
            return BODY, False              # 車身前面那一塊
        if x > stick_right(y):
            return (BUCKET if 516 <= y <= 572 and x <= 962 else GONE), False   # 連桿
        # 小臂在插銷以下的那一小截算鏟斗的（鏟斗頂上的耳朵）：鏟斗轉開時，小臂的末端是圓的，不是一個斜切口
        if past_stick_end(x, y) > 0 and d3 > 22:
            return BUCKET, False
        return STICK, False

    # 大臂底下那支深色的油壓缸
    if darkish and 500 <= x <= 562 and 420 <= y <= 630 and dist(x, y, B1) > 9.5 and dist(x, y, A1) > 12:
        return GONE, False

    # 手臂
    if y < 530 and x > cut_x(y):
        if darkish:
            if dist(x, y, B1) <= 9.5 or dist(x, y, A2) <= 9.5:
                return BOOM, False
            if dist(x, y, B2) <= 9.5 or dist(x, y, A3) <= 9.5:
                return STICK, False
            return GONE, False              # 其餘深色的都是活塞桿
        if x >= stick_left(y):
            if x <= stick_right(y) or y <= 300 or dist(x, y, A3) <= 19:
                return STICK, False
            return GONE, False              # 小臂旁邊那支黃色缸筒
        if x < 530 or y >= boom_top(x) or dist(x, y, A2) <= 17:
            return BOOM, False
        return GONE, False                  # 大臂上面那支黃色缸筒

    return BODY, False


def split_arm(width, height, upper):
    """把「履帶以外」那一層再分成車身、大臂、小臂、鏟斗；圖上畫死的三支油壓缸丟掉。"""
    def is_yellow(px):
        return px[3] >= 250 and px[0] > 200 and px[1] > 170 and px[2] < 120

    def is_dark(px):
        return px[3] >= 250 and px[0] < 130 and px[1] < 130 and px[2] < 150

    def is_solid(px):
        return is_yellow(px) or is_dark(px) or (px[3] >= 250 and px[2] > 180 and px[0] < 190)

    owner = [bytearray(width) for _ in range(height)]
    shared = set()
    soft = []
    for y in range(height):
        row = upper[y]
        for x in range(width):
            i = x * 4
            if row[i + 3] == 0:
                continue
            label, both = classify(x, y, row[i] < 150)
            owner[y][x] = label
            if both:
                shared.add((x, y))
            if not is_solid(row[i:i + 4]):
                soft.append((x, y))

    # 邊緣那一圈半透明的、混色的像素跟著它旁邊的實心像素走：
    # 用線去分的時候，鏟斗或活塞桿外面那圈淡淡的邊常常被分到隔壁那一層，那一層一轉，原地就留下一圈殘影
    moves = []
    for x, y in soft:
        own = owner[y][x]
        counts = [0] * 6
        for ny in range(max(0, y - 2), min(height, y + 3)):
            for nx in range(max(0, x - 2), min(width, x + 3)):
                label = owner[ny][nx]
                if label and is_solid(upper[ny][nx * 4:nx * 4 + 4]):
                    counts[label] += 1
                    if (nx, ny) in shared:
                        counts[BUCKET] += 1
        if counts[own] == 0 and max(counts) > 0:
            moves.append((x, y, counts.index(max(counts))))
    for x, y, label in moves:
        owner[y][x] = label
        shared.discard((x, y))

    layers = {name: [bytearray(width * 4) for _ in range(height)] for name in NAMES.values()}
    for y in range(height):
        for x in range(width):
            label = owner[y][x]
            if label in NAMES:
                layers[NAMES[label]][y][x * 4:x * 4 + 4] = upper[y][x * 4:x * 4 + 4]
    for x, y in shared:
        layers['bucket'][y][x * 4:x * 4 + 4] = upper[y][x * 4:x * 4 + 4]

    def solid(name, x, y, colour, alpha=255):
        layers[name][y][x * 4:x * 4 + 4] = bytes((colour[0], colour[1], colour[2], alpha))

    # --- 車身 ---
    body = layers['body']
    # 前面那一塊被鏟斗的齒蓋住的角：補成黃色，右緣照上面沒被蓋住的那一列
    for y in range(634, 662):
        for x in range(750, 785):
            if not is_yellow(body[y][x * 4:x * 4 + 4]):
                solid('body', x, y, YELLOW)
        for x in range(785, 789):
            body[y][x * 4:x * 4 + 4] = body[630][x * 4:x * 4 + 4]
    # 原本貼著那支深色油壓缸的邊：混到深色的塗回黃色，半透明的深色渣丟掉
    for y in range(485, 630):
        for x in range(498, 546):
            i = x * 4
            px = body[y][i:i + 4]
            if px[3] == 0 or is_yellow(px):
                continue
            if px[3] >= 250:
                solid('body', x, y, YELLOW)
            elif px[0] < 150:
                body[y][i:i + 4] = bytes(4)

    # --- 大臂、小臂：除了插銷，不透明的地方一律是同一個黃 ---
    for name, pins in (('boom', (B1, A2)), ('stick', (B2, A3, J3))):
        for y in range(height):
            row = layers[name][y]
            for x in range(width):
                i = x * 4
                if row[i + 3] < 250 or is_yellow(row[i:i + 4]):
                    continue
                if any(dist(x, y, p) <= 9.5 for p in pins):
                    continue
                solid(name, x, y, YELLOW)

    # --- 鏟斗：貼著別層黃色的那一圈混色塗回深色（貼著自己耳朵、連桿的不動，那是它自己的邊）---
    bucket = layers['bucket']
    repaint = []
    for y in range(500, height - 1):
        for x in range(750, width - 1):
            px = bucket[y][x * 4:x * 4 + 4]
            if px[3] < 250 or is_yellow(px) or is_dark(px):
                continue
            if dist(x, y, J3) <= 9.5 or dist(x, y, B3) <= 9.5:
                continue
            near_own_yellow = any(is_yellow(bucket[ny][nx * 4:nx * 4 + 4])
                                  for ny in (y - 1, y, y + 1) for nx in (x - 1, x, x + 1))
            if not near_own_yellow:
                repaint.append((x, y))
    for x, y in repaint:
        solid('bucket', x, y, DARK)

    def disc(name, centre, radius, keep=None):
        """補一塊實心的圓；本來就有東西的像素不動。"""
        for y in range(int(centre[1] - radius - 1), int(centre[1] + radius + 2)):
            for x in range(int(centre[0] - radius - 1), int(centre[0] + radius + 2)):
                cover = radius - dist(x, y, centre) + 0.5
                if cover <= 0 or (keep is not None and not keep(x, y)):
                    continue
                i = x * 4
                alpha = 255 if cover >= 1 else int(cover * 255)
                if layers[name][y][i + 3] < alpha:
                    solid(name, x, y, YELLOW, alpha)

    # 小臂末端的圓頭（只補插銷以下那一半，上面那一半本來就是小臂）
    disc('stick', J3, 23, keep=lambda x, y: past_stick_end(x, y) >= 0)
    # 大臂伸進小臂底下的那一頭：順著大臂延伸到關節，尾端是圓的；平常整塊藏在小臂後面
    for y in range(226, 290):
        for x in range(760, int(J2[0]) + 1):
            if x >= stick_left(y) - 2 and 228 + (x - 764) * -0.05 <= y <= 288 - (x - 775) * 0.12:
                if layers['boom'][y][x * 4 + 3] < 255:
                    solid('boom', x, y, YELLOW)
    disc('boom', J2, 28)
    # 大臂藏在車身後面的腳：只補關節以下那一半（大臂抬起來時，這一塊從車身後面轉出來補上縫；
    # 關節以上不補，大臂放下去時駕駛艙旁邊那個缺口才會自然地變大）
    disc('boom', P1, 60, keep=lambda x, y: y >= P1[1] and x <= cut_x(y) + 1)

    # 掉在外面的小碎屑（連不到本體的幾個像素）清掉
    for name in NAMES.values():
        drop_specks(layers[name], width, height)
    return layers


def drop_specks(rows, width, height, smallest=150):
    seen = [bytearray(width) for _ in range(height)]
    for y0 in range(height):
        for x0 in range(width):
            if seen[y0][x0] or rows[y0][x0 * 4 + 3] == 0:
                continue
            seen[y0][x0] = 1
            blob, queue = [(x0, y0)], deque([(x0, y0)])
            while queue:
                cx, cy = queue.popleft()
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < width and 0 <= ny < height and not seen[ny][nx] and rows[ny][nx * 4 + 3]:
                        seen[ny][nx] = 1
                        blob.append((nx, ny))
                        queue.append((nx, ny))
            if len(blob) < smallest:
                for x, y in blob:
                    rows[y][x * 4:x * 4 + 4] = bytes(4)


def bar(length, width, colour, cap=0.0, pin=0.0, corner=4.0, pad=3, ss=3):
    """一支直立的桿子（底端在下）。cap＝底端圓頭的半徑（圓心就是轉軸）、pin＝轉軸上那顆插銷的半徑。
    回傳 (寬, 高, 像素列, 轉軸在圖上的位置 0～1)。"""
    w = int(math.ceil(width)) + pad * 2
    h = int(math.ceil(length + cap)) + pad * 2
    cx = w / 2.0
    base = h - pad - cap       # 轉軸在第幾列（y 往下）
    top = base - length
    rows = []
    for y in range(h):
        line = bytearray(w * 4)
        for x in range(w):
            body_hits = pin_hits = 0
            for sy in range(ss):
                for sx in range(ss):
                    px = x + (sx + 0.5) / ss
                    py = y + (sy + 0.5) / ss
                    dx = abs(px - cx)
                    inside = False
                    if dx <= width / 2.0 and top <= py <= base:
                        inside = True
                        # 頂端兩個角修圓
                        if py < top + corner and dx > width / 2.0 - corner:
                            inside = math.hypot(dx - (width / 2.0 - corner), py - (top + corner)) <= corner
                        # 沒有圓頭的話底端的角也修圓
                        if cap <= 0 and py > base - corner and dx > width / 2.0 - corner:
                            inside = math.hypot(dx - (width / 2.0 - corner), py - (base - corner)) <= corner
                    if cap > 0 and py > base and math.hypot(px - cx, py - base) <= cap:
                        inside = True
                    if inside:
                        body_hits += 1
                        if pin > 0 and math.hypot(px - cx, py - base) <= pin:
                            pin_hits += 1
            if body_hits == 0:
                continue
            n = float(ss * ss)
            t = pin_hits / float(body_hits)
            rgb = [int(round(colour[c] * (1 - t) + PIN[c] * t)) for c in range(3)]
            line[x * 4:x * 4 + 4] = bytes((rgb[0], rgb[1], rgb[2], int(round(255 * body_hits / n))))
        rows.append(line)
    return w, h, rows, 1.0 - base / float(h)


def main():
    width, height, rows = read_png(SRC)
    if (width, height) != (1024, 1024):
        sys.exit('卡片圖不是 1024×1024：下面的數字都是照 1024 量的。')

    lower, upper, count = split_tracks(width, height, rows)
    layers = split_arm(width, height, upper)

    os.makedirs(OUT, exist_ok=True)
    write_png(os.path.join(OUT, 'site_digger_under.png'), width, height, lower)
    print('under: %d pixels' % count)
    for name in ('body', 'boom', 'stick', 'bucket'):
        write_png(os.path.join(OUT, 'site_digger_%s.png' % name), width, height, layers[name])
        print('%s: %d pixels' % (name, sum(1 for row in layers[name] for i in range(3, len(row), 4) if row[i])))

    # 油壓缸的小圖。長寬是照卡片圖上那三支量的；SiteScreen 擺的時候用「圖的像素 ÷ 1024」當大小
    for name, args in (('cyl', dict(length=152, width=26, colour=YELLOW, cap=13.0, pin=6.5)),
                       ('cyl_dark', dict(length=147, width=32, colour=DARK)),
                       ('rod', dict(length=150, width=15, colour=DARK))):
        w, h, bar_rows, pivot = bar(**args)
        write_png(os.path.join(OUT, 'site_digger_%s.png' % name), w, h, bar_rows)
        print('%s: %dx%d, pivot y %.4f' % (name, w, h, pivot))


if __name__ == '__main__':
    main()
