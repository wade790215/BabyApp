# 畫換裝頁的配件圖（web/assets/outfits/outfit_{id}.png）。純 Python 標準庫，不裝套件。
#
# 原本六樣（帽子、皇冠、蝴蝶結、小花、眼鏡、太陽眼鏡）是 Unity 版的程式畫的，那支工具跟著 Unity 一起拿掉了；
# 這支只畫 2026-12-04 之後新加的，**不會去動原本那六張**。風格照舊：平塗色塊、沒有框線、沒有陰影，
# 圖形置中、盡量填滿 512×512 的畫布（四周留一點邊）。
#
#   python tools/draw-outfits.py              全部重畫
#   python tools/draw-outfits.py ears nose    只畫這幾樣
#
# 畫完要跑 python tools/web-manifest.py。加一樣新的：在下面 DRAWINGS 加一個函式，
# 再照 CLAUDE.md「加一樣配件要動」那幾個地方接線。
#
# 做法：每個形狀是一個「到邊緣的距離」函式（裡面是負的），邊緣一個像素寬的範圍照距離算透明度，
# 所以不用超取樣邊也是平滑的。形狀一層一層往上疊。座標是 512 的畫布、原點左上、y 往下。
import math, os, struct, sys, zlib

SIZE = 512
PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(PROJECT, "web", "assets", "outfits")

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")


def rgb(code):
    return ((code >> 16) & 255, (code >> 8) & 255, code & 255)


# ---------- 形狀：回傳 (距離函式, 外框 (x0, y0, x1, y1)) ----------

def circle(cx, cy, r):
    return (lambda x, y: math.hypot(x - cx, y - cy) - r), (cx - r, cy - r, cx + r, cy + r)


def ellipse(cx, cy, rx, ry):
    # 橢圓到邊緣的距離沒有簡單的式子，用「縮成圓再放回來」的近似，邊緣一個像素內夠準
    def d(x, y):
        px, py = (x - cx) / rx, (y - cy) / ry
        k = math.hypot(px, py)
        if k < 1e-6:
            return -min(rx, ry)
        grad = math.hypot(px / rx, py / ry) / k
        return (k - 1) / grad
    return d, (cx - rx, cy - ry, cx + rx, cy + ry)


def box(x0, y0, x1, y1, radius=0):
    cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - radius, (y1 - y0) / 2 - radius
    def d(x, y):
        qx, qy = abs(x - cx) - hx, abs(y - cy) - hy
        return math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - radius
    return d, (x0, y0, x1, y1)


def capsule(ax, ay, bx, by, r):
    """兩端是圓的一條粗線。"""
    dx, dy = bx - ax, by - ay
    length2 = dx * dx + dy * dy or 1
    def d(x, y):
        t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / length2))
        return math.hypot(x - ax - dx * t, y - ay - dy * t) - r
    return d, (min(ax, bx) - r, min(ay, by) - r, max(ax, bx) + r, max(ay, by) + r)


def polygon(points, radius=0):
    """任意多邊形；radius 把角磨圓（整個形狀會往外長 radius）。"""
    n = len(points)
    def d(x, y):
        best = 1e18
        inside = False
        for i in range(n):
            ax, ay = points[i]
            bx, by = points[(i + 1) % n]
            ex, ey = bx - ax, by - ay
            t = max(0, min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey or 1)))
            px, py = x - ax - ex * t, y - ay - ey * t
            best = min(best, px * px + py * py)
            if (ay > y) != (by > y) and x < ax + (y - ay) * ex / (ey or 1e-9):
                inside = not inside
        dist = math.sqrt(best)
        return (-dist if inside else dist) - radius
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    return d, (min(xs) - radius, min(ys) - radius, max(xs) + radius, max(ys) + radius)


def star(cx, cy, outer, inner, points=5, rotation=-90, radius=0):
    pts = []
    for i in range(points * 2):
        r = outer if i % 2 == 0 else inner
        a = math.radians(rotation + i * 180 / points)
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return polygon(pts, radius)


def union(*shapes):
    return (lambda x, y: min(s[0](x, y) for s in shapes)), (
        min(s[1][0] for s in shapes), min(s[1][1] for s in shapes),
        max(s[1][2] for s in shapes), max(s[1][3] for s in shapes))


def intersect(a, b):
    return (lambda x, y: max(a[0](x, y), b[0](x, y))), (
        max(a[1][0], b[1][0]), max(a[1][1], b[1][1]), min(a[1][2], b[1][2]), min(a[1][3], b[1][3]))


def subtract(a, b):
    return (lambda x, y: max(a[0](x, y), -b[0](x, y))), a[1]


# ---------- 畫布 ----------

class Canvas:
    def __init__(self):
        # 每個像素 [r, g, b, a]，顏色是「還沒乘上透明度」的
        self.px = [[0.0, 0.0, 0.0, 0.0] for _ in range(SIZE * SIZE)]

    def fill(self, shape, color):
        dist, (x0, y0, x1, y1) = shape
        r, g, b = rgb(color)
        for y in range(max(0, int(y0) - 1), min(SIZE, int(y1) + 2)):
            row = y * SIZE
            for x in range(max(0, int(x0) - 1), min(SIZE, int(x1) + 2)):
                cover = 0.5 - dist(x + 0.5, y + 0.5)
                if cover <= 0:
                    continue
                if cover > 1:
                    cover = 1.0
                p = self.px[row + x]
                a = cover + p[3] * (1 - cover)
                k = p[3] * (1 - cover)
                p[0] = (r * cover + p[0] * k) / a
                p[1] = (g * cover + p[1] * k) / a
                p[2] = (b * cover + p[2] * k) / a
                p[3] = a

    def bounds(self):
        xs = [i % SIZE for i, p in enumerate(self.px) if p[3] > 0.02]
        ys = [i // SIZE for i, p in enumerate(self.px) if p[3] > 0.02]
        return (min(xs), min(ys), max(xs), max(ys)) if xs else None

    def save(self, path):
        raw = bytearray()
        for y in range(SIZE):
            raw.append(0)
            for p in self.px[y * SIZE:(y + 1) * SIZE]:
                raw += bytes((int(p[0] + 0.5), int(p[1] + 0.5), int(p[2] + 0.5), int(p[3] * 255 + 0.5)))
        def chunk(tag, data):
            body = tag + data
            return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
        png = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0))
               + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b""))
        with open(path, "wb") as f:
            f.write(png)


# ---------- 顏色（跟原本六樣同一盤）----------

PINK = 0xF06FA0
YELLOW = 0xF6C03E
BLUE = 0x3F8FD9
CREAM = 0xF2EDDF
RED = 0xF2684C
DARK_RED = 0xD4482E
BROWN = 0x8A5A3B
WHITE = 0xFFFFFF


# ---------- 每一樣怎麼畫 ----------

def draw_cowboy(c):
    """牛仔帽：寬寬的帽簷、中間凹一塊的帽身、一條紅帽帶。
    （本來想畫廚師帽，但白色的帽子在奶油色的格子和淡色的背景上都看不見，這個風格沒有框線可以救。）"""
    c.fill(ellipse(256, 372, 236, 62), 0xB9793F)                                   # 帽簷
    crown = subtract(box(132, 120, 380, 400, 70), ellipse(256, 108, 70, 38))        # 帽身，頂上凹下去
    c.fill(intersect(crown, box(0, 0, SIZE, 372)), BROWN)
    c.fill(intersect(crown, box(0, 300, SIZE, 346)), RED)                          # 帽帶


def draw_ears(c):
    """兔耳朵髮箍：兩隻長耳朵站在一條髮箍上。"""
    c.fill(box(60, 410, 452, 462, 26), BLUE)
    for cx, lean in ((168, -10), (344, 10)):
        top = (cx + lean * 2.4, 96)
        c.fill(capsule(cx, 400, top[0], top[1] + 8, 66), 0xF9C3D2)
        c.fill(capsule(cx, 372, top[0], top[1] + 30, 30), PINK)


def draw_nose(c):
    """紅鼻子：一顆紅球，左上一點反光。"""
    c.fill(circle(256, 256, 200), RED)
    c.fill(circle(190, 186, 46), 0xF8947E)


def draw_mustache(c):
    """翹鬍子：左右兩撇，尾巴往上翹。"""
    for side in (-1, 1):
        cx = 256 + side * 100
        c.fill(ellipse(cx, 284, 118, 64), BROWN)
        c.fill(capsule(256 + side * 172, 276, 256 + side * 204, 204, 28), BROWN)
    c.fill(circle(256, 268, 48), BROWN)


def draw_heartglasses(c):
    """愛心眼鏡：兩顆愛心鏡片，中間一段鼻樑。"""
    c.fill(box(196, 232, 316, 264, 16), DARK_RED)
    for cx in (136, 376):
        heart = union(circle(cx - 50, 222, 62), circle(cx + 50, 222, 62),
                      polygon([(cx - 100, 258), (cx + 100, 258), (cx, 372)], 10))
        c.fill(heart, DARK_RED)
        inner = union(circle(cx - 44, 226, 40), circle(cx + 44, 226, 40), box(cx - 44, 214, cx + 44, 256),
                      polygon([(cx - 72, 252), (cx + 72, 252), (cx, 332)], 6))
        c.fill(inner, 0xF7A6B8)


# ---------- 節日的（2026-12-11）----------

GREEN = 0x5FB66B
ORANGE = 0xF08A2C
PURPLE = 0x7A5BC9
GOLD = 0xF6C03E
TRIM = 0xEBD3A9          # 聖誕帽的毛邊：不能用白的也不能用淡奶油色（格子是奶油色 #FFFBF2，會融進去），用看得出輪廓的淺米色


def draw_santa(c):
    """聖誕帽：紅色的帽身往右邊垂下去，尾巴一顆毛球，底下一圈毛邊。"""
    c.fill(polygon([(86, 372), (414, 372), (318, 150), (232, 96)], 34), RED)             # 帽身
    c.fill(capsule(262, 118, 392, 176, 46), RED)                                          # 垂下去的那一段
    c.fill(capsule(392, 176, 426, 262, 30), RED)
    c.fill(circle(430, 286, 50), TRIM)                                                    # 毛球
    c.fill(box(48, 340, 452, 444, 52), TRIM)                                              # 毛邊
    c.fill(polygon([(150, 330), (250, 150), (290, 170), (200, 332)], 10), 0xF8947E)       # 一道亮面


def draw_antlers(c):
    """麋鹿角髮箍：兩支分叉的角、兩隻小耳朵，站在一條髮箍上。"""
    horn = 0x9A6A44
    for side in (-1, 1):
        x = 256 + side * 96
        c.fill(capsule(x, 404, x + side * 34, 150, 26), horn)                             # 主幹
        c.fill(capsule(x + side * 16, 292, x + side * 108, 226, 22), horn)                # 外面那一叉
        c.fill(capsule(x + side * 26, 216, x - side * 38, 150, 20), horn)                 # 裡面那一叉
        c.fill(capsule(x + side * 34, 150, x + side * 86, 96, 20), horn)                  # 頂上再分一叉
        ear = ellipse(256 + side * 196, 372, 44, 30)
        c.fill(ear, 0xB9793F)
        c.fill(ellipse(256 + side * 196, 376, 24, 15), 0xF9C3D2)
    c.fill(box(60, 410, 452, 462, 26), RED)
    c.fill(circle(256, 436, 34), GOLD)                                                    # 髮箍中間一顆鈴鐺


def draw_witch(c):
    """巫師帽：尖尖的紫色帽子歪一點，一圈寬帽簷，橘色帽帶上一顆金色的扣子。"""
    c.fill(ellipse(256, 398, 238, 58), 0x5B3FA8)                                          # 帽簷
    cone = polygon([(130, 392), (382, 392), (316, 96), (270, 70)], 22)
    c.fill(cone, PURPLE)
    c.fill(intersect(cone, box(0, 318, SIZE, 372)), ORANGE)                               # 帽帶
    c.fill(box(226, 310, 286, 380, 12), GOLD)                                             # 扣子
    c.fill(box(242, 328, 270, 362, 6), ORANGE)
    c.fill(star(196, 222, 30, 13), GOLD)                                                  # 帽身上一顆星星


def draw_pumpkin(c):
    """南瓜帽：一顆橘色的南瓜，三瓣深淺，頂上一截綠色的蒂和一片葉子。"""
    c.fill(box(232, 74, 284, 190, 22), 0x4F9A52)                                          # 蒂
    c.fill(ellipse(332, 132, 62, 30), GREEN)                                              # 葉子
    c.fill(ellipse(140, 302, 104, 138), 0xE47A1E)                                         # 左右兩瓣（深一點）
    c.fill(ellipse(372, 302, 104, 138), 0xE47A1E)
    c.fill(ellipse(256, 302, 142, 150), ORANGE)                                           # 中間那一瓣
    c.fill(ellipse(256, 302, 58, 146), 0xF7A54A)                                          # 正中間一道亮面


def draw_pomelo(c):
    """柚子帽（中秋節）：一頂柚子皮剝成的帽子——綠色的圓頂、底下一圈尖尖的花邊、頂上一截蒂和葉子。"""
    peel = 0xA9CF52
    c.fill(box(236, 78, 276, 170, 18), 0x6E8F3A)                                          # 蒂
    c.fill(ellipse(326, 122, 58, 28), GREEN)                                              # 葉子
    points = []
    for i in range(7):                                                                    # 底下一圈尖角
        x = 64 + i * 64
        points += [(x, 372), (x + 32, 452)]
    points = [(64, 300)] + points[:-1] + [(448, 372), (448, 300)]
    c.fill(polygon(points, 8), peel)
    c.fill(intersect(ellipse(256, 330, 200, 196), box(0, 0, SIZE, 380)), peel)            # 圓頂
    c.fill(intersect(ellipse(256, 330, 150, 150), box(0, 0, SIZE, 250)), 0xC2E06E)        # 頂上亮一塊
    for x in (150, 256, 362):
        c.fill(circle(x, 330, 9), 0x8FB53E)                                               # 柚子皮上的點


def draw_newyear(c):
    """新年帽：紅色的圓帽、一圈金邊、頂上一顆金球，兩邊各伸出一片小翅膀（財神帽的樣子）。"""
    for side in (-1, 1):
        c.fill(ellipse(256 + side * 190, 356, 62, 34), GOLD)                              # 兩邊的翅膀
        c.fill(ellipse(256 + side * 196, 356, 30, 16), RED)
    c.fill(intersect(ellipse(256, 384, 170, 240), box(0, 0, SIZE, 388)), RED)             # 帽身
    c.fill(box(76, 356, 436, 440, 40), GOLD)                                              # 金邊
    c.fill(circle(256, 136, 46), GOLD)                                                    # 頂上的金球
    c.fill(polygon([(256, 230), (300, 274), (256, 318), (212, 274)], 8), GOLD)            # 帽身上一塊菱形
    c.fill(circle(256, 274, 16), RED)


DRAWINGS = {
    "cowboy": draw_cowboy,
    "ears": draw_ears,
    "nose": draw_nose,
    "mustache": draw_mustache,
    "heartglasses": draw_heartglasses,
    "santa": draw_santa,
    "antlers": draw_antlers,
    "witch": draw_witch,
    "pumpkin": draw_pumpkin,
    "pomelo": draw_pomelo,
    "newyear": draw_newyear,
}


def main():
    wanted = sys.argv[1:] or list(DRAWINGS)
    unknown = [name for name in wanted if name not in DRAWINGS]
    if unknown:
        sys.exit("沒有這幾樣：%s（有的是 %s）" % ("、".join(unknown), "、".join(DRAWINGS)))
    os.makedirs(OUT, exist_ok=True)
    for name in wanted:
        canvas = Canvas()
        DRAWINGS[name](canvas)
        path = os.path.join(OUT, "outfit_%s.png" % name)
        canvas.save(path)
        b = canvas.bounds()
        print("outfit_%s.png  圖形範圍 x %d～%d、y %d～%d" % ((name,) + (b[0], b[2], b[1], b[3]) if b else (name, 0, 0, 0, 0)))
    print("畫好了。接著跑 python tools/web-manifest.py。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
