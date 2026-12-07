#!/usr/bin/env python3
"""把五張整張的小熊圖切成一片一片，小熊才能眨眼、講話動嘴、自己歪頭。

    python tools/mascot-parts.py

讀 web/assets/mascot/mascot_{idle,happy,surprised,think,sleep}.png（1024、去背），寫出：

  web/assets/mascot/
    rig_head.png            待機那張的頭（眼睛和嘴塗掉了，鼻子留著）；頭自己歪的時候轉的就是這片
    rig_body.png            待機那張的身體，上面多留一段藏在頭後面（頭歪的時候才不會露縫）
    rig_base_{happy,surprised,think,sleep}.png
                            其他四個表情的整張圖，只把眼睛和嘴塗掉（這四個表情的頭不會自己歪）
    rig_eye_{l,r}.png       眼白          rig_pupil_{l,r}.png   瞳孔（看旁邊＝移它、驚訝＝縮它）
    rig_lid_{happy,sleep}_{l,r}.png      閉著的眼睛那兩道弧線（sleep 那兩張也拿來當眨眼的那一格）
    rig_mouth_{idle,happy,surprised,think,sleep}.png       鼻子下面的嘴（surprised 的「o」也是講話張嘴的那一格）
  web/src/core/mascotrig.js 每一片在 1024 圖上的框、眼睛的位置、每個表情用哪幾片（mascot.js 只讀這個）

l、r 是畫面上的左、右。五官都把底下的毛色（或奶油色）去掉了、只留它自己的顏色和透明度，
所以換毛色時不用跟著換、也不會留一圈黃邊。純 Python，不用裝任何套件。

為什麼只有待機那張把頭切下來：五張圖的頭是同一顆（think 那張是同一顆逆時針歪了兩度多），
但 happy、surprised 舉起來的手貼在頭的兩側、think 的手托在下巴上，頭一轉就會跟手分開。
所以頭自己歪只在待機的時候做；其他表情用整張圖，眼睛、嘴、配件還是跟著同一個「頭」的位置擺
（think 的頭歪多少、移多少是這支工具從兩隻眼睛的位置算出來的）。

跑完會自己檢查，沒過就以非 0 結束：
  - 每個表情把切出來的片疊回去，跟原圖逐像素比（差很多的像素不能超過一個比例）
  - 待機的頭左右各歪 6 度，脖子那一帶不能露出洞
  - 塗掉五官之後的臉上不能還有深色；五官那幾片裡不能有黃色
疊回去的圖寫在 Builds/mascot-check/（不進版控），可以打開來看。

換了小熊圖要重跑。下面「人定的」那幾個數字是在 1024 的圖上量的像素（y 往下），要照新圖重量；
其餘的（眼睛、瞳孔、弧線在哪、think 的頭歪幾度）是工具自己從圖上找的。
"""
import json
import math
import os
import re
import struct
import sys
import zlib
from collections import deque

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'web/assets/mascot')
RIG_JS = os.path.join(ROOT, 'web/src/core/mascotrig.js')
CHECK = os.path.join(ROOT, 'Builds/mascot-check')
POSES = ['idle', 'happy', 'surprised', 'think', 'sleep']
SIZE = 1024
PAD = 2                      # 每一片四邊多留幾個透明的像素（縮圖時邊上才不會吃出線）

# ----- 人定的 -----
NECK = (512.0, 454.0)        # 脖子最窄那一列的正中間：頭繞著這一點歪，頭和身體也從這一列切開
NECK_OVERLAP = 30            # 身體那片往上多留幾列（藏在頭後面）；要小於「脖子到奶油色嘴部下緣」的距離
NOSE_CUT = 368               # 鼻子和嘴從這一列分開（這一列以下只剩接著鼻子的那條細線和嘴）
MOUTH_OVERLAP = 2            # 嘴那片往上多帶幾列蓋在鼻子上，轉過之後接的地方才不會露一條縫
FACE = (340, 250, 690, 440)  # 在這個範圍裡找眼睛、鼻子、嘴
MOUTH_BOX = (455, 580, 436)  # 嘴會出現的範圍：x 從、到，y 到（都在奶油色的嘴部裡面）
FOREHEAD = (430, 150, 600, 260)   # 一定全是毛的一塊
CREAM_BOX = (480, 398, 550, 410)  # 一定全是奶油色的一塊（嘴的下面）
NOSE_BOX = (504, 342, 530, 356)   # 一定全是鼻子的一塊
NOSE_POINT = (516, 348)
LID_DROP = 6                 # 眨眼那一格的弧線放在眼睛中心往下幾個像素

# 檢查的門檻
SAME = 28                    # 兩個像素任一色版差超過這個就算不一樣
MAX_DIFF = {'idle': 0.005, 'happy': 0.005, 'surprised': 0.005, 'think': 0.03, 'sleep': 0.005}
TILT_CHECK = 6.0


# ---------- PNG ----------

def read_png(path):
    data = open(path, 'rb').read()
    pos, width, height, idat = 8, 0, 0, b''
    while pos < len(data):
        length = struct.unpack('>I', data[pos:pos + 4])[0]
        kind = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        if kind == b'IHDR':
            width, height, depth, colour, _, _, interlace = struct.unpack('>IIBBBBB', body)
            if depth != 8 or interlace != 0 or colour != 6:
                sys.exit(path + '：只讀得了 8-bit RGBA、非交錯的 PNG')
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


def write_png(path, rows):
    height, width = len(rows), len(rows[0]) // 4

    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(row) for row in rows)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


# ---------- 小工具 ----------

def px(rows, x, y):
    i = x * 4
    r = rows[y]
    return r[i], r[i + 1], r[i + 2], r[i + 3]


def put(rows, x, y, c):
    rows[y][x * 4:x * 4 + 4] = bytes(c)


def canvas(width=SIZE, height=SIZE):
    return [bytearray(width * 4) for _ in range(height)]


def copy(rows):
    return [bytearray(r) for r in rows]


def luma(p):
    return p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114


def yellow(p):
    """有多黃：毛大約 139、奶油色 34、白和深色接近 0 或負的。"""
    return min(p[0], p[1]) - p[2]


def clamp01(v):
    return 0.0 if v < 0 else 1.0 if v > 1 else v


def cover(p, back, front):
    """像素 p 是「back 上面蓋了幾成 front」：0～1。"""
    num = den = 0.0
    for i in range(3):
        d = front[i] - back[i]
        num += (p[i] - back[i]) * d
        den += d * d
    return clamp01(num / den) if den > 0 else 0.0


def median_colour(rows, box, keep=None):
    chans = ([], [], [])
    for y in range(box[1], box[3]):
        for x in range(box[0], box[2]):
            p = px(rows, x, y)
            if p[3] < 255 or (keep and not keep(p)):
                continue
            for i in range(3):
                chans[i].append(p[i])
    if not chans[0]:
        sys.exit('量顏色的那一塊是空的：%r' % (box,))
    return tuple(sorted(c)[len(c) // 2] for c in chans)


def is_dark(p):
    return p[3] > 128 and p[0] < 120 and p[1] < 120 and p[2] < 140


def is_white(p):
    return p[3] > 128 and p[0] > 235 and p[1] > 235 and p[2] > 235


def components(rows, box, test, smallest=300):
    """box 裡符合 test 的像素連成的每一塊：{box: (x0, y0, x1, y1) 不含右下, n, mid}，從左到右排。"""
    seen, out = set(), []
    for y in range(box[1], box[3]):
        for x in range(box[0], box[2]):
            if (x, y) in seen or not test(px(rows, x, y)):
                continue
            queue = deque([(x, y)])
            seen.add((x, y))
            x0 = x1 = x
            y0 = y1 = y
            n = 0
            while queue:
                a, b = queue.popleft()
                n += 1
                x0, x1, y0, y1 = min(x0, a), max(x1, a), min(y0, b), max(y1, b)
                for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                    if box[0] <= c < box[2] and box[1] <= d < box[3] and (c, d) not in seen and test(px(rows, c, d)):
                        seen.add((c, d))
                        queue.append((c, d))
            if n >= smallest:
                out.append({'box': (x0, y0, x1 + 1, y1 + 1), 'n': n,
                            'mid': ((x0 + x1 + 1) / 2.0, (y0 + y1 + 1) / 2.0)})
    return sorted(out, key=lambda c: c['mid'][0])


def overlap(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def union(a, b):
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


def grow(box, by):
    return (max(0, box[0] - by), max(0, box[1] - by), min(SIZE, box[2] + by), min(SIZE, box[3] + by))


class Turn:
    """頭的位置：繞著脖子逆時針（畫面上看）轉 deg 度，再平移 shift。座標是 1024 圖上的像素、y 往下。"""

    def __init__(self, deg=0.0, shift=(0.0, 0.0)):
        self.deg, self.shift = deg, shift
        self.c, self.s = math.cos(math.radians(deg)), math.sin(math.radians(deg))

    def vec(self, x, y):
        return x * self.c + y * self.s, -x * self.s + y * self.c

    def unvec(self, x, y):
        return x * self.c - y * self.s, x * self.s + y * self.c

    def fwd(self, x, y):
        vx, vy = self.vec(x - NECK[0], y - NECK[1])
        return NECK[0] + self.shift[0] + vx, NECK[1] + self.shift[1] + vy

    def inv(self, x, y):
        vx, vy = self.unvec(x - NECK[0] - self.shift[0], y - NECK[1] - self.shift[1])
        return NECK[0] + vx, NECK[1] + vy


STILL = Turn()


def sample(rows, x, y):
    """rows 在連續座標 (x, y) 的顏色（像素 i 佔 [i, i+1)），雙線性，出界＝透明。回傳預乘過的 (r, g, b, a) 0～1。"""
    height, width = len(rows), len(rows[0]) // 4
    fx, fy = x - 0.5, y - 0.5
    x0, y0 = math.floor(fx), math.floor(fy)
    tx, ty = fx - x0, fy - y0
    out = [0.0, 0.0, 0.0, 0.0]
    for yy, wy in ((y0, 1 - ty), (y0 + 1, ty)):
        if wy <= 0 or yy < 0 or yy >= height:
            continue
        row = rows[yy]
        for xx, wx in ((x0, 1 - tx), (x0 + 1, tx)):
            if wx <= 0 or xx < 0 or xx >= width:
                continue
            i = xx * 4
            a = row[i + 3] / 255.0 * wx * wy
            if a <= 0:
                continue
            out[0] += row[i] * a
            out[1] += row[i + 1] * a
            out[2] += row[i + 2] * a
            out[3] += a
    return out


def over(rows, x, y, pre):
    """把預乘過的 (r, g, b, a) 疊到 rows 的 (x, y) 上。"""
    a = pre[3]
    if a <= 0.002:
        return
    i = x * 4
    row = rows[y]
    da = row[i + 3] / 255.0
    oa = a + da * (1 - a)
    for k in range(3):
        row[i + k] = int(round((pre[k] + row[i + k] * da * (1 - a)) / oa))
    row[i + 3] = int(round(oa * 255))


def crop(rows, name):
    """裁到不透明的外框（四邊多留 PAD）：{name, rows, box: (x, y, w, h)}。"""
    x0, y0, x1, y1 = SIZE, SIZE, -1, -1
    for y, row in enumerate(rows):
        alpha = bytes(row[3::4])
        left = len(alpha) - len(alpha.lstrip(b'\0'))
        if left == len(alpha):
            continue
        right = len(alpha.rstrip(b'\0'))
        x0, x1 = min(x0, left), max(x1, right)
        y0, y1 = min(y0, y), max(y1, y + 1)
    if x1 < 0:
        sys.exit(name + ' 切出來是空的')
    x0, y0 = max(0, x0 - PAD), max(0, y0 - PAD)
    x1, y1 = min(len(rows[0]) // 4, x1 + PAD), min(len(rows), y1 + PAD)
    return {'name': name, 'rows': [bytearray(rows[y][x0 * 4:x1 * 4]) for y in range(y0, y1)],
            'box': (x0, y0, x1 - x0, y1 - y0)}


def lift(p, back, front, a):
    """p 是 back 上面蓋了 a 成的某個顏色：把那個顏色還原出來（a 很小的時候算不準，直接當它是 front）。"""
    if a < 0.25:
        return front
    colour = tuple(int(round(min(255.0, max(0.0, (p[i] - (1 - a) * back[i]) / a)))) for i in range(3))
    # 原圖的深色線條邊上有一圈偏橄欖色的像素（深色跟毛的黃「乘」在一起，不是單純的半透明），
    # 還原出來還是帶黃：那種就當它是 front，不然換成粉紅毛之後線條邊上會留一圈黃褐色
    return front if yellow(colour) >= 20 else colour


def lifted(name, box, at):
    """box 裡每個像素問 at(x, y)：回 None＝沒有，或 (透明度, 顏色)。做成去掉底色的一片。"""
    rows = canvas()
    for y in range(box[1], box[3]):
        for x in range(box[0], box[2]):
            got = at(x, y)
            if got:
                put(rows, x, y, tuple(got[1]) + (int(round(got[0] * 255)),))
    return crop(rows, name)


def draw(rows, piece, turn=STILL, move=(0.0, 0.0), scale=(1.0, 1.0), about=(0.0, 0.0)):
    """把一片疊到 rows 上：先以 about 為中心放大縮小、再平移 move（都是頭沒歪時的座標），最後照 turn 轉。"""
    bx, by, bw, bh = piece['box']
    src = piece['rows']
    plain = turn.deg == 0 and turn.shift == (0.0, 0.0) and scale == (1.0, 1.0) \
        and move[0] == int(move[0]) and move[1] == int(move[1])
    if plain:
        ox, oy = bx + int(move[0]), by + int(move[1])
        for j in range(bh):
            y = oy + j
            if y < 0 or y >= len(rows):
                continue
            line = src[j]
            for i in range(bw):
                a = line[i * 4 + 3]
                if a == 0 or not 0 <= ox + i < len(rows[0]) // 4:
                    continue
                k = a / 255.0
                over(rows, ox + i, y, (line[i * 4] * k, line[i * 4 + 1] * k, line[i * 4 + 2] * k, k))
        return
    corners = []
    for cx, cy in ((bx, by), (bx + bw, by), (bx, by + bh), (bx + bw, by + bh)):
        sx = about[0] + (cx - about[0]) * scale[0] + move[0]
        sy = about[1] + (cy - about[1]) * scale[1] + move[1]
        corners.append(turn.fwd(sx, sy))
    x0 = max(0, int(math.floor(min(c[0] for c in corners))) - 1)
    x1 = min(len(rows[0]) // 4, int(math.ceil(max(c[0] for c in corners))) + 1)
    y0 = max(0, int(math.floor(min(c[1] for c in corners))) - 1)
    y1 = min(len(rows), int(math.ceil(max(c[1] for c in corners))) + 1)
    for y in range(y0, y1):
        for x in range(x0, x1):
            hx, hy = turn.inv(x + 0.5, y + 0.5)
            hx = about[0] + (hx - move[0] - about[0]) / scale[0]
            hy = about[1] + (hy - move[1] - about[1]) / scale[1]
            over(rows, x, y, sample(src, hx - bx, hy - by))


def differing(a, b):
    """兩張一樣大的圖有幾個像素差很多、其中一張不透明的像素有幾個。"""
    bad = solid = 0
    for ra, rb in zip(a, b):
        solid += sum(1 for v in rb[3::4] if v > 128)
        if ra == rb:
            continue
        for i in range(0, len(ra), 4):
            if ra[i + 3] < 16 and rb[i + 3] < 16:
                continue
            if max(abs(ra[i] - rb[i]), abs(ra[i + 1] - rb[i + 1]), abs(ra[i + 2] - rb[i + 2]),
                   abs(ra[i + 3] - rb[i + 3])) > SAME:
                bad += 1
    return bad, solid


# ---------- 從圖上找五官 ----------

def find_face(rows, name):
    """回傳 {eyes: [左, 右]（各有 white、pupil 兩個框）或 None, lids: [左, 右] 或 None}。"""
    darks = components(rows, FACE, is_dark)
    whites = components(rows, FACE, is_white)
    nose = [d for d in darks if d['box'][0] <= NOSE_POINT[0] < d['box'][2] and d['box'][1] <= NOSE_POINT[1] < d['box'][3]]
    if len(nose) != 1:
        sys.exit(name + '：找不到鼻子')
    rest = [d for d in darks if d is not nose[0]]
    if len(whites) == 2:
        eyes = []
        for w in whites:
            pupil = [d for d in rest if overlap(grow(w['box'], 2), d['box'])]
            if len(pupil) != 1:
                sys.exit(name + '：眼白裡找不到瞳孔')
            eyes.append({'white': union(w['box'], pupil[0]['box']), 'pupil': pupil[0]['box']})
        return {'eyes': eyes, 'lids': None}
    if not whites and len(rest) == 2:
        return {'eyes': None, 'lids': [d['box'] for d in rest]}
    sys.exit('%s：眼睛的樣子認不出來（白的 %d 塊、深色 %d 塊）' % (name, len(whites), len(rest)))


def mid(box):
    return ((box[0] + box[2]) / 2.0, (box[1] + box[3]) / 2.0)


def in_ellipse(x, y, box, shrink):
    cx, cy = mid(box)
    rx, ry = (box[2] - box[0]) / 2.0 - shrink, (box[3] - box[1]) / 2.0 - shrink
    return ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1.0


def one_line_arrays(text):
    """json.dumps 排出來的陣列一個數字一行，太長：收成一行。"""
    return re.sub(r'\[\s+([^\[\]]*?)\s+\]', lambda m: '[' + re.sub(r'\s+', ' ', m.group(1)) + ']', text)


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    img = {}
    for pose in POSES:
        width, height, rows = read_png(os.path.join(ART, 'mascot_%s.png' % pose))
        if (width, height) != (SIZE, SIZE):
            sys.exit('mascot_%s.png 不是 %d×%d' % (pose, SIZE, SIZE))
        img[pose] = rows
    fur = {p: median_colour(img[p], FOREHEAD) for p in POSES}
    cream = {p: median_colour(img[p], CREAM_BOX) for p in POSES}
    nose = {p: median_colour(img[p], NOSE_BOX) for p in POSES}
    face = {p: find_face(img[p], p) for p in POSES}
    for p in POSES:
        print('%-9s 毛 %s  奶油 %s  鼻子 %s' % (p, fur[p], cream[p], nose[p]))

    idle_eyes = face['idle']['eyes']
    if not idle_eyes:
        sys.exit('idle 那張的眼睛要是睜開的')
    sides = ('l', 'r')
    eye_mid = [mid(e['white']) for e in idle_eyes]
    pupil_mid = [mid(e['pupil']) for e in idle_eyes]

    # think 的頭歪了多少：從兩隻眼睛的位置算
    think_eyes = face['think']['eyes']
    tm = [mid(e['white']) for e in think_eyes]
    angle = lambda a, b: math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    deg = angle(eye_mid[0], eye_mid[1]) - angle(tm[0], tm[1])
    turn = Turn(deg)
    sx = sum(tm[i][0] - turn.fwd(*eye_mid[i])[0] for i in range(2)) / 2
    sy = sum(tm[i][1] - turn.fwd(*eye_mid[i])[1] for i in range(2)) / 2
    turn = Turn(deg, (sx, sy))
    turns = {p: (turn if p == 'think' else STILL) for p in POSES}
    miss = max(math.hypot(tm[i][0] - turn.fwd(*eye_mid[i])[0], tm[i][1] - turn.fwd(*eye_mid[i])[1]) for i in range(2))
    print('think 的頭：逆時針 %.2f 度、平移 (%.1f, %.1f)，兩隻眼睛對回去最多差 %.2f 像素' % (deg, sx, sy, miss))

    pieces = {}
    blank = {p: copy(img[p]) for p in POSES}

    # ----- 眼白與瞳孔（從 idle 切）-----
    white_colour = (255, 255, 255)
    pupil_colour = median_colour(img['idle'], grow(idle_eyes[0]['pupil'], -12))
    for i, side in enumerate(sides):
        e = idle_eyes[i]

        def white_at(x, y, e=e):
            p = px(img['idle'], x, y)
            if p[3] < 8:
                return None
            if in_ellipse(x, y, e['white'], 3):
                return 1, white_colour      # 裡面（包括被瞳孔蓋住的地方）整個是白的
            a = cover(p, fur['idle'], white_colour)
            return (a, lift(p, fur['idle'], white_colour, a)) if a >= 0.04 else None

        def pupil_at(x, y, e=e):
            p = px(img['idle'], x, y)
            if not in_ellipse(x, y, e['pupil'], -2) or yellow(p) > 45:
                return None
            a = cover(p, white_colour, pupil_colour)
            return (a, lift(p, white_colour, pupil_colour, a)) if a >= 0.04 else None
        pieces['rig_eye_' + side] = lifted('rig_eye_' + side, grow(e['white'], 4), white_at)
        pieces['rig_pupil_' + side] = lifted('rig_pupil_' + side, grow(e['pupil'], 3), pupil_at)

    # ----- 每個表情：瞳孔在哪／閉眼的弧線，然後把眼睛塗掉 -----
    looks, pupil_scale, lids = {}, {}, {}
    for pose in POSES:
        f, t = face[pose], turns[pose]
        if f['eyes']:
            looks[pose], pupil_scale[pose] = [], []
            for i in range(2):
                e = f['eyes'][i]
                wm, pm = mid(e['white']), mid(e['pupil'])
                ox, oy = t.unvec(pm[0] - wm[0], pm[1] - wm[1])    # 瞳孔離眼白中心多遠（頭沒歪時的方向）
                base = (pupil_mid[i][0] - eye_mid[i][0], pupil_mid[i][1] - eye_mid[i][1])
                looks[pose].append((ox - base[0], oy - base[1]))
                ip = idle_eyes[i]['pupil']
                pupil_scale[pose].append(((e['pupil'][2] - e['pupil'][0]) / (ip[2] - ip[0]),
                                          (e['pupil'][3] - e['pupil'][1]) / (ip[3] - ip[1])))
                box = grow(e['white'], 4)
                for y in range(box[1], box[3]):
                    for x in range(box[0], box[2]):
                        p = px(blank[pose], x, y)
                        if p[3] > 0 and sum(abs(p[k] - fur[pose][k]) for k in range(3)) > 10:
                            put(blank[pose], x, y, fur[pose] + (p[3],))
        else:
            lids[pose] = []
            for i, side in enumerate(sides):
                box = grow(f['lids'][i], 4)
                dark = median_colour(img[pose], f['lids'][i], lambda p: luma(p) < 90)

                def lid_at(x, y, pose=pose, dark=dark):
                    p = px(img[pose], x, y)
                    a = cover(p, fur[pose], dark) if p[3] > 8 else 0
                    return (a, lift(p, fur[pose], dark, a)) if a >= 0.04 else None
                name = 'rig_lid_%s_%s' % (pose, side)
                pieces[name] = lifted(name, box, lid_at)
                lids[pose].append(name)
                for y in range(box[1], box[3]):
                    for x in range(box[0], box[2]):
                        if lid_at(x, y):
                            put(blank[pose], x, y, fur[pose] + (px(blank[pose], x, y)[3],))

    # ----- 嘴：切下來（think 的先轉正），再從底圖上塗掉 -----
    mouth_top = NOSE_CUT - MOUTH_OVERLAP
    for pose in POSES:
        t = turns[pose]

        def mouth_cover(p, pose=pose):
            if p[3] < 250 or yellow(p) >= 40:
                return None
            a = cover(p, cream[pose], nose[pose])
            return (a, lift(p, cream[pose], nose[pose], a)) if a >= 0.04 else None

        def mouth_at(x, y, t=t, pose=pose):
            if t is STILL:
                return mouth_cover(px(img[pose], x, y))
            pre = sample(img[pose], *t.fwd(x + 0.5, y + 0.5))
            if pre[3] < 0.99:
                return None
            return mouth_cover((pre[0] / pre[3], pre[1] / pre[3], pre[2] / pre[3], 255))
        name = 'rig_mouth_' + pose
        pieces[name] = lifted(name, (MOUTH_BOX[0], mouth_top, MOUTH_BOX[1], MOUTH_BOX[2]), mouth_at)
        corners = [t.fwd(x, y) for x in (MOUTH_BOX[0], MOUTH_BOX[1]) for y in (NOSE_CUT, MOUTH_BOX[2])]
        x0, x1 = int(min(c[0] for c in corners)) - 2, int(max(c[0] for c in corners)) + 3
        y0, y1 = int(min(c[1] for c in corners)) - 2, int(max(c[1] for c in corners)) + 3
        for y in range(y0, y1):
            for x in range(x0, x1):
                hx, hy = t.inv(x + 0.5, y + 0.5)
                if hy < NOSE_CUT or hy > MOUTH_BOX[2] or not MOUTH_BOX[0] <= hx <= MOUTH_BOX[1]:
                    continue
                if mouth_cover(px(img[pose], x, y)):
                    put(blank[pose], x, y, cream[pose] + (255,))

    # ----- 頭、身體、其他表情的底圖 -----
    cut = int(NECK[1])
    head = canvas()
    for y in range(cut):
        head[y] = bytearray(blank['idle'][y])
    body = canvas()
    for y in range(cut - NECK_OVERLAP, SIZE):
        body[y] = bytearray(blank['idle'][y])
    # 藏在頭後面的那一段越往上越窄（兩邊往內收）：不收的話頭一歪，這一段的上角會從頭的旁邊冒出一個小尖角
    for y in range(cut - NECK_OVERLAP, cut):
        row = body[y]
        solid = [x for x in range(SIZE) if row[x * 4 + 3] > 128]
        if not solid:
            continue
        inset = 2 + (cut - y) * 0.5
        left, right = solid[0] + inset, solid[-1] + 1 - inset
        for x in range(SIZE):
            if row[x * 4 + 3]:
                keep = clamp01(min(x + 0.5 - left, right - x - 0.5) / 2.0)
                row[x * 4 + 3] = int(row[x * 4 + 3] * keep)
    pieces['rig_head'] = crop(head, 'rig_head')
    pieces['rig_body'] = crop(body, 'rig_body')
    for pose in POSES[1:]:
        pieces['rig_base_' + pose] = crop(blank[pose], 'rig_base_' + pose)

    # ----- 寫檔 -----
    for name in sorted(pieces):
        write_png(os.path.join(ART, name + '.png'), pieces[name]['rows'])
    total = sum(p['box'][2] * p['box'][3] for p in pieces.values())
    print('寫了 %d 片到 web/assets/mascot/，合計 %.2f 百萬像素（原本五張整張是 %.2f）' % (len(pieces), total / 1e6, 5 * SIZE * SIZE / 1e6))
    for name in sorted(pieces):
        print('  %-22s x %4d  y %4d  %4d × %-4d' % ((name,) + pieces[name]['box']))

    line = [x for x in range(MOUTH_BOX[0], MOUTH_BOX[1]) if is_dark(px(img['idle'], x, NOSE_CUT + 2))]
    rig = {
        'size': SIZE,
        'neck': list(NECK),
        'parts': {name: list(pieces[name]['box']) for name in sorted(pieces)},
        'eyes': {side: {'white': 'rig_eye_' + side, 'pupil': 'rig_pupil_' + side,
                        'center': [round(v, 1) for v in eye_mid[i]],
                        'pupilCenter': [round(v, 1) for v in pupil_mid[i]],
                        'room': round((idle_eyes[i]['white'][2] - idle_eyes[i]['white'][0]
                                       - (idle_eyes[i]['pupil'][2] - idle_eyes[i]['pupil'][0])) / 2.0, 1)}
                 for i, side in enumerate(sides)},
        'mouthTop': [round((line[0] + line[-1] + 1) / 2.0, 1), mouth_top],
        'blink': {'l': 'rig_lid_sleep_l', 'r': 'rig_lid_sleep_r', 'drop': LID_DROP},
        'poses': {}
    }
    for pose in POSES:
        t = turns[pose]
        entry = {'base': 'rig_body' if pose == 'idle' else 'rig_base_' + pose,
                 'head': 'rig_head' if pose == 'idle' else None,
                 'rot': round(t.deg, 2), 'shift': [round(t.shift[0], 1), round(t.shift[1], 1)],
                 'mouth': 'rig_mouth_' + pose}
        if pose in looks:
            entry['look'] = {side: [round(v, 1) for v in looks[pose][i]] for i, side in enumerate(sides)}
            entry['pupil'] = {side: [round(v, 2) for v in pupil_scale[pose][i]] for i, side in enumerate(sides)}
        else:
            entry['lids'] = {side: lids[pose][i] for i, side in enumerate(sides)}
        rig['poses'][pose] = entry
    with open(RIG_JS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// 由 tools/mascot-parts.py 產生，不要手改；換了小熊圖就重跑那支工具。\n'
                '// 座標都是 1024 那張圖上的像素、y 往下。parts 是每一片的框 [x, y, 寬, 高]；\n'
                '// eyes 的 room 是瞳孔在眼白裡往旁邊還有幾個像素可以移；mouthTop 是嘴接著鼻子的那一點（嘴張開時從這裡往下拉）；\n'
                '// poses 是每個表情用哪幾片：rot、shift 是頭繞著 neck 逆時針歪幾度、再移多少，\n'
                '// look 是瞳孔比待機時偏多少、pupil 是瞳孔的大小比例，lids 是閉著的眼睛那兩道弧線。\n'
                'export const RIG = ' + one_line_arrays(json.dumps(rig, ensure_ascii=False, indent=4)) + ';\n')
    print('寫了 web/src/core/mascotrig.js')

    # ----- 檢查 -----
    os.makedirs(CHECK, exist_ok=True)
    failed = []

    def compose(pose, tilt=0.0):
        rows = canvas()
        info = rig['poses'][pose]
        t = turns[pose] if not tilt else Turn(tilt)
        draw(rows, pieces[info['base']])
        if info['head']:
            draw(rows, pieces[info['head']], t)
        if 'look' in info:
            for i, side in enumerate(sides):
                draw(rows, pieces['rig_eye_' + side], t)
                draw(rows, pieces['rig_pupil_' + side], t, move=tuple(looks[pose][i]),
                     scale=tuple(pupil_scale[pose][i]), about=pupil_mid[i])
        else:
            for name in lids[pose]:
                draw(rows, pieces[name], t)
        draw(rows, pieces[info['mouth']], t)
        return rows

    for pose in POSES:
        rows = compose(pose)
        write_png(os.path.join(CHECK, 'compose_%s.png' % pose), rows)
        bad, solid = differing(rows, img[pose])
        ok = bad <= solid * MAX_DIFF[pose]
        print('疊回去 %-9s 差很多的像素 %5d / %d（%.3f%%，上限 %.1f%%）%s'
              % (pose, bad, solid, 100.0 * bad / solid, 100 * MAX_DIFF[pose], '' if ok else '  ← 沒過'))
        if not ok:
            failed.append('疊回去 ' + pose)

    for tilt in (TILT_CHECK, -TILT_CHECK):
        rows = compose('idle', tilt)
        write_png(os.path.join(CHECK, 'tilt_%s%d.png' % ('p' if tilt > 0 else 'm', abs(tilt))), rows)
        holes = 0
        for y in range(cut - 80, cut + 60):
            alpha = rows[y][3::4]
            solid = [x for x in range(SIZE) if alpha[x] > 128]
            if solid:
                holes += sum(1 for x in range(solid[0], solid[-1]) if alpha[x] <= 128)
        print('頭歪 %+d 度：脖子那一帶的洞 %d 個像素%s' % (tilt, holes, '' if holes == 0 else '  ← 沒過'))
        if holes:
            failed.append('頭歪 %+d 度露縫' % tilt)

    left = 0
    for pose in POSES:
        t = turns[pose]
        for y in range(FACE[1], FACE[3]):
            for x in range(FACE[0], FACE[2]):
                hx, hy = t.inv(x + 0.5, y + 0.5)
                eye_zone = any(e and abs(hx - eye_mid[i][0]) < 40 and abs(hy - eye_mid[i][1]) < 40 for i, e in enumerate(idle_eyes))
                mouth_zone = hy >= NOSE_CUT + 1 and MOUTH_BOX[0] <= hx <= MOUTH_BOX[1] and hy <= MOUTH_BOX[2]
                if (eye_zone or mouth_zone) and luma(px(blank[pose], x, y)) < 120 and px(blank[pose], x, y)[3] > 128 \
                        and yellow(px(blank[pose], x, y)) < 40:
                    left += 1
    print('塗掉五官之後臉上還剩的深色像素：%d%s' % (left, '' if left == 0 else '  ← 沒過'))
    if left:
        failed.append('五官沒塗乾淨')

    yellowish = 0
    for name, piece in pieces.items():
        if name in ('rig_head', 'rig_body') or name.startswith('rig_base_'):
            continue
        for row in piece['rows']:
            for i in range(0, len(row), 4):
                if row[i + 3] > 0 and min(row[i], row[i + 1]) - row[i + 2] >= 30:
                    yellowish += 1
    print('五官那幾片裡帶黃色的像素：%d%s' % (yellowish, '' if yellowish == 0 else '  ← 沒過'))
    if yellowish:
        failed.append('五官帶黃邊')

    if failed:
        sys.exit('沒過：' + '、'.join(failed) + '（對照圖在 Builds/mascot-check/）')
    print('都過了。對照圖在 Builds/mascot-check/。記得跑 python tools/web-manifest.py')


if __name__ == '__main__':
    main()
