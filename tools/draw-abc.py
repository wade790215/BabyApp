# 畫「ABC 字母」那一組的卡片圖（web/assets/cards/abc_{字母}.png）：左上一個大寫字母、右下那個字的圖。
# 純 Python 標準庫，不裝套件。2026-12-15：小孩的英文課上到 N～R（N for nose、O for ox、P for pig、Q for queen、R for rabbit）。
#
#   python tools/draw-abc.py          全部重畫（五張卡＋封面 web/assets/covers/cover_abc.png）
#   python tools/draw-abc.py n q      只畫這幾張（cover＝只畫封面）
#
# 圖從哪裡來寫在下面的 CARDS：現有卡片的圖（web/assets/cards/ 底下）直接拿來縮小；
# 沒有現成的（ox、queen）是 tools/gen-images.py 照 tools/abc-art/gen-list.csv 用 Gemini 產的，放在 tools/abc-art/。
# 字母是程式用粗線畫的（不用字型檔），每個字母一個函式；顏色每個字母不一樣，外面一圈白邊，疊在圖上面也看得清楚。
# 加一個字母：LETTERS 加一個畫法、CARDS 加一列，tools/CardManifest.csv 加一張卡（deckId abc），再跑 python tools/web-manifest.py。
import importlib.util, math, os, sys

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARDS_DIR = os.path.join(PROJECT, "web", "assets", "cards")
ART_DIR = os.path.join(PROJECT, "tools", "abc-art")
SIZE = 1024

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), os.path.join(PROJECT, "tools", name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


shapes = load("draw-outfits")            # 形狀（到邊緣的距離函式）
png = load("knockout-white")             # 讀寫 PNG

# 每一張：字母、圖、字母的顏色（跟圖的主色錯開）
CARDS = [
    ("n", "N", os.path.join(CARDS_DIR, "body_nose.png"), 0xF2685A),
    ("o", "O", os.path.join(ART_DIR, "ox.png"), 0x3F8FD9),
    ("p", "P", os.path.join(CARDS_DIR, "animal_pig.png"), 0x2FB38A),
    ("q", "Q", os.path.join(ART_DIR, "queen.png"), 0xF29A2E),
    ("r", "R", os.path.join(CARDS_DIR, "animal_rabbit.png"), 0xA46FE0),
]

# 版面（1024 的畫布）：字母的框在左上，圖縮進右下的正方形
LEFT, TOP, CAP = 64, 52, 400          # 字母框的左上角、字高
STROKE = 40                            # 筆畫的半寬
RIM = 18                               # 白邊多寬
PIC_BOX = (24, 24, 1004, 1004)         # 圖最大可以到這個框（保持比例、靠右下）
GAP = 24                               # 圖的實心部分離字母的框至少這麼遠（O 的洞裡不能露出圖）


# ---------- 字母：回傳 (距離函式, 外框) ----------

def ring(shape, r):
    d, (x0, y0, x1, y1) = shape
    return (lambda x, y: abs(d(x, y)) - r), (x0 - r, y0 - r, x1 + r, y1 + r)


def right_of(xc):
    return (lambda x, y: xc - x), (xc, -1e9, 1e9, 1e9)


def letter_n():
    r, x0, x1 = STROKE, LEFT + STROKE, LEFT + 300 - STROKE
    y0, y1 = TOP + r, TOP + CAP - r
    return shapes.union(shapes.capsule(x0, y0, x0, y1, r), shapes.capsule(x0, y0, x1, y1, r), shapes.capsule(x1, y0, x1, y1, r))


def letter_o():
    r, cx, cy = STROKE, LEFT + 175, TOP + CAP / 2
    return ring(shapes.ellipse(cx, cy, 175 - r, CAP / 2 - r), r)


def bowl():
    """P 和 R 上半的那個圓肚子：直線＋上下兩條橫線＋右邊半個橢圓。"""
    r = STROKE
    x0, y0, y1 = LEFT + r, TOP + r, TOP + CAP - r
    ym, xc = TOP + CAP * 0.56, LEFT + r + 110
    half = shapes.intersect(ring(shapes.ellipse(xc, (y0 + ym) / 2, 112, (ym - y0) / 2), r), right_of(xc))
    return (shapes.union(shapes.capsule(x0, y0, x0, y1, r), shapes.capsule(x0, y0, xc, y0, r),
                         shapes.capsule(x0, ym, xc, ym, r), half), xc, ym, y1)


def letter_p():
    return bowl()[0]


def letter_r():
    shape, xc, ym, y1 = bowl()
    return shapes.union(shape, shapes.capsule(xc, ym, LEFT + STROKE + 230, y1, STROKE))


def letter_q():
    # 尾巴從圈的線上（右下 45 度）往外斜下去，起點不能在圈裡面，不然洞裡會凸出一顆
    cx, cy = LEFT + 175, TOP + CAP / 2
    sx, sy = cx + (175 - STROKE) * 0.72, cy + (CAP / 2 - STROKE) * 0.72
    return shapes.union(letter_o(), shapes.capsule(sx, sy, cx + 178, TOP + CAP - STROKE + 8, STROKE))


LETTERS = {"N": letter_n, "O": letter_o, "P": letter_p, "Q": letter_q, "R": letter_r}


# ---------- 封面：A B C 三個字母排一排（書櫃上那本書，不然第一張卡是小熊摸鼻子，跟「身體」那本太像）----------

def cover_letters():
    r, h = 30, 300                      # 筆畫半寬、字高（比卡片上的小，三個才排得下）
    top = (SIZE - h) / 2
    y0, y1 = top + r, top + h - r
    a0 = 70                             # A：兩條斜線＋一條橫線
    A = shapes.union(shapes.capsule(a0 + r, y1, a0 + 125, y0, r), shapes.capsule(a0 + 125, y0, a0 + 250 - r, y1, r),
                     shapes.capsule(a0 + 70, top + h * 0.66, a0 + 180, top + h * 0.66, r))
    b0 = a0 + 300                       # B：一條直線＋上下兩個半圓肚子（下面的大一點）
    x0, ym, xc = b0 + r, top + h * 0.47, b0 + r + 90
    upper = shapes.intersect(ring(shapes.ellipse(xc, (y0 + ym) / 2, 85, (ym - y0) / 2), r), right_of(xc))
    lower = shapes.intersect(ring(shapes.ellipse(xc + 8, (ym + y1) / 2, 100, (y1 - ym) / 2), r), right_of(xc + 8))
    B = shapes.union(shapes.capsule(x0, y0, x0, y1, r), shapes.capsule(x0, y0, xc, y0, r), shapes.capsule(x0, ym, xc + 8, ym, r),
                     shapes.capsule(x0, y1, xc + 8, y1, r), upper, lower)
    c0 = b0 + 290                       # C：一個圈，右邊開一個口
    cx, cy = c0 + 125, top + h / 2
    C = shapes.intersect(ring(shapes.ellipse(cx, cy, 125 - r, h / 2 - r), r),
                         ((lambda x, y: 1.0 if (x > cx and abs(y - cy) < (x - cx) * 0.9) else -1.0), (c0 - 10, top - 10, c0 + 270, top + h + 10)))
    return [(A, 0xF2685A), (B, 0x3F8FD9), (C, 0x2FB38A)]


def draw_cover():
    out = bytearray(SIZE * SIZE * 4)
    for shape, color in cover_letters():
        fill(out, shape, color)
    path = os.path.join(PROJECT, "web", "assets", "covers", "cover_abc.png")
    png.write_png(path, SIZE, SIZE, out)
    print("畫好了：" + os.path.relpath(path, PROJECT))


# ---------- 合成 ----------

def trim(w, h, px):
    xs, ys = [], []
    for y in range(h):
        row = y * w * 4
        for x in range(w):
            if px[row + x * 4 + 3] > 8:
                xs.append(x)
                ys.append(y)
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1


def fit(w, h, px, box, keep_out):
    """靠右下、等比例，找最大的縮放，讓圖的實心像素都不進到 keep_out（字母的框）裡。回傳 (k, ox, oy)。"""
    x0, y0, x1, y1 = box
    solid = [(x - x0, y - y0) for y in range(y0, y1, 4) for x in range(x0, x1, 4) if px[(y * w + x) * 4 + 3] > 40]
    kx0, ky0, kx1, ky1 = keep_out

    def place(k):
        return k, PIC_BOX[2] - int((x1 - x0) * k), PIC_BOX[3] - int((y1 - y0) * k)

    def clear(k):
        _, ox, oy = place(k)
        return not any(kx0 <= ox + sx * k <= kx1 and ky0 <= oy + sy * k <= ky1 for sx, sy in solid)

    lo, hi = 0.05, min((PIC_BOX[2] - PIC_BOX[0]) / (x1 - x0), (PIC_BOX[3] - PIC_BOX[1]) / (y1 - y0))
    if clear(hi):
        return place(hi)
    for _ in range(18):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if clear(mid) else (lo, mid)
    return place(lo)


def place_picture(out, path, keep_out):
    """圖去掉四周的空白、等比例縮小、靠右下、不碰到字母；雙線性取樣（先乘透明度再內插，邊緣才不會出黑邊）。"""
    w, h, px = png.read_png(path)
    x0, y0, x1, y1 = trim(w, h, px)
    k, ox, oy = fit(w, h, px, (x0, y0, x1, y1), keep_out)
    ow, oh = int((x1 - x0) * k), int((y1 - y0) * k)

    def sample(sx, sy):
        sx, sy = min(max(sx, x0), x1 - 1.001), min(max(sy, y0), y1 - 1.001)
        ix, iy = int(sx), int(sy)
        fx, fy = sx - ix, sy - iy
        acc = [0.0, 0.0, 0.0, 0.0]
        for dx, dy, wt in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
            i = ((iy + dy) * w + ix + dx) * 4
            a = px[i + 3] / 255 * wt
            acc[0] += px[i] * a
            acc[1] += px[i + 1] * a
            acc[2] += px[i + 2] * a
            acc[3] += a
        return acc

    for y in range(oh):
        for x in range(ow):
            r, g, b, a = sample(x0 + (x + 0.5) / k - 0.5, y0 + (y + 0.5) / k - 0.5)
            if a <= 0.002:
                continue
            blend(out, ox + x, oy + y, r / a, g / a, b / a, a)


def blend(out, x, y, r, g, b, a):
    i = (y * SIZE + x) * 4
    da = out[i + 3] / 255
    na = a + da * (1 - a)
    if na <= 0:
        return
    k = da * (1 - a)
    out[i] = int((r * a + out[i] * k) / na + 0.5)
    out[i + 1] = int((g * a + out[i + 1] * k) / na + 0.5)
    out[i + 2] = int((b * a + out[i + 2] * k) / na + 0.5)
    out[i + 3] = int(na * 255 + 0.5)


def fill(out, shape, color, grow=0):
    d, (x0, y0, x1, y1) = shape
    r, g, b = (color >> 16) & 255, (color >> 8) & 255, color & 255
    for y in range(max(0, int(y0 - grow) - 1), min(SIZE, int(y1 + grow) + 2)):
        for x in range(max(0, int(x0 - grow) - 1), min(SIZE, int(x1 + grow) + 2)):
            cover = 0.5 - (d(x + 0.5, y + 0.5) - grow)
            if cover > 0:
                blend(out, x, y, r, g, b, min(1.0, cover))


def draw(card_id, letter, picture, color):
    out = bytearray(SIZE * SIZE * 4)
    shape = LETTERS[letter]()
    bx0, by0, bx1, by1 = shape[1]
    place_picture(out, picture, (bx0 - RIM - GAP, by0 - RIM - GAP, bx1 + RIM + GAP, by1 + RIM + GAP))
    fill(out, shape, 0xFFFFFF, grow=RIM)      # 白邊（疊在圖上也分得出來）
    fill(out, shape, color)
    path = os.path.join(CARDS_DIR, "abc_" + card_id + ".png")
    png.write_png(path, SIZE, SIZE, out)
    print("畫好了：" + os.path.relpath(path, PROJECT))


def main():
    only = {a.lower() for a in sys.argv[1:]}
    for card_id, letter, picture, color in CARDS:
        if only and card_id not in only:
            continue
        if not os.path.exists(picture):
            print("沒有圖：" + os.path.relpath(picture, PROJECT) + "（先跑 tools/gen-images.py tools/abc-art/gen-list.csv）")
            continue
        draw(card_id, letter, picture, color)
    if not only or "cover" in only:
        draw_cover()


if __name__ == "__main__":
    main()
