# 畫「照顧小熊」（看醫生、看牙醫、剪頭髮、洗澡）的道具圖：web/assets/care/care_{id}.png，
# 還有首頁「小熊的家」那一格的圖示 web/assets/ui/icon_bearhome.png。純 Python 標準庫，不裝套件。
#
#   python tools/draw-care.py                    全部重畫
#   python tools/draw-care.py syringe bandaid    只畫這幾樣
#
# 畫完要跑 python tools/web-manifest.py。形狀和畫布是借 tools/draw-outfits.py 的（不改那支）：
# 平塗色塊、沒有框線、沒有陰影，512×512，圖形置中、四周留一點邊。座標原點左上、y 往下。
#
# 顏色要注意的事（盤子是奶油色、背景是淡色、這個風格沒有框線）：
#   - 白色和很淡的顏色看不見，不要用（牙刷的刷毛是深藍的，不是白的）。
#   - care_tuft（小熊頭頂那撮毛）和 care_bit（剪下來的毛屑）要跟著小熊的毛色換，
#     所以只能用 FUR 和 FUR_LINE 這兩個顏色——core/fur.js 只認得這兩種黃。
#   - 尖的東西（針、剪刀、探針）都畫得粗粗圓圓的，像玩具。
import importlib.util, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("draw_outfits", os.path.join(HERE, "draw-outfits.py"))
shapes = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(shapes)

SIZE = shapes.SIZE
circle, ellipse, box, capsule, polygon = shapes.circle, shapes.ellipse, shapes.box, shapes.capsule, shapes.polygon
union, intersect, subtract = shapes.union, shapes.intersect, shapes.subtract

PROJECT = os.path.dirname(HERE)
CARE = os.path.join(PROJECT, "web", "assets", "care")
UI = os.path.join(PROJECT, "web", "assets", "ui")

# ---------- 顏色 ----------
PINK, DEEP_PINK, SOFT_PINK = 0xF06FA0, 0xD4487E, 0xF7A6B8
BLUE, DEEP_BLUE, SKY, PALE_BLUE = 0x3F8FD9, 0x2F6FB5, 0x6FB6E8, 0xA9D6F5
WATER = 0x5AB4E8
RED, DARK_RED = 0xF2684C, 0xD4482E
GREY, STEEL = 0x5B6B8C, 0x8A9BB5
MINT = 0x3FB58A
PURPLE, DEEP_PURPLE, PALE_PURPLE = 0x9B7BE0, 0x5B4A9A, 0xC3B0F0
ORANGE, DEEP_ORANGE = 0xF6A04D, 0xE07A2E
YELLOW = 0xF6C03E
FUR, FUR_LINE = 0xF8D144, 0xD8A830
WHITE = 0xFFFFFF


def turned(shape, degrees, cx=SIZE / 2, cy=SIZE / 2):
    """把一個形狀繞 (cx, cy) 轉 degrees 度（正的＝畫面上順時針）。"""
    a = math.radians(degrees)
    ca, sa = math.cos(a), math.sin(a)
    dist, (x0, y0, x1, y1) = shape

    def d(x, y):
        dx, dy = x - cx, y - cy
        return dist(cx + dx * ca + dy * sa, cy - dx * sa + dy * ca)

    xs, ys = [], []
    for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
        dx, dy = px - cx, py - cy
        xs.append(cx + dx * ca - dy * sa)
        ys.append(cy + dx * sa + dy * ca)
    return d, (min(xs), min(ys), max(xs), max(ys))


class Pen:
    """包一層畫布：之後畫的每個形狀都先轉 degrees 度（整樣東西斜著擺用的）。"""

    def __init__(self, canvas, degrees=0, mirror=False):
        self.canvas, self.degrees, self.mirror = canvas, degrees, mirror

    def fill(self, shape, color):
        if self.degrees:
            shape = turned(shape, self.degrees)
        if self.mirror:
            # 左右對調：工具的「頭」要朝左上（小熊在畫面左邊），把手朝右下
            dist, (x0, y0, x1, y1) = shape
            shape = (lambda x, y, dist=dist: dist(SIZE - x, y)), (SIZE - x1, y0, SIZE - x0, y1)
        self.canvas.fill(shape, color)

    def line(self, points, r, color):
        """一條粗粗的折線（兩端和轉角都是圓的）。一段一段畫，比先聯集再畫快很多。"""
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            self.fill(capsule(ax, ay, bx, by, r), color)


def ring(cx, cy, r, width):
    return subtract(circle(cx, cy, r + width / 2), circle(cx, cy, r - width / 2))


def curve(points, steps=10):
    """穿過這幾個點的平滑曲線（Catmull-Rom），回一串點給 Pen.line 用。"""
    p = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(p) - 2):
        for s in range(steps):
            t = s / steps
            out.append(tuple(
                0.5 * ((2 * p[i][k]) + (-p[i - 1][k] + p[i + 1][k]) * t
                       + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t
                       + (-p[i - 1][k] + 3 * p[i][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t * t * t)
                for k in (0, 1)))
    out.append(points[-1])
    return out


def heart(cx, cy, r):
    """一顆愛心：r 是上面那兩個圓的半徑。"""
    return union(circle(cx - r * 0.8, cy - r * 0.35, r), circle(cx + r * 0.8, cy - r * 0.35, r),
                 polygon([(cx - r * 1.5, cy + r * 0.32), (cx - r * 0.8, cy - r * 0.35), (cx + r * 0.8, cy - r * 0.35),
                          (cx + r * 1.5, cy + r * 0.32), (cx, cy + r * 1.9)], r * 0.1))


# ---------- 看醫生 ----------

def draw_stethoscope(c):
    """聽診器：兩個耳塞、Y 形的管子、圓圓的聽頭（在左下，朝小熊）。"""
    p = Pen(c, mirror=True)
    p.line(curve([(150, 76), (160, 190), (196, 250), (246, 286)]), 17, BLUE)
    p.line(curve([(342, 76), (332, 190), (296, 250), (246, 286)]), 17, BLUE)
    p.line(curve([(246, 286), (246, 356), (282, 410), (350, 418)]), 17, BLUE)
    for x in (150, 342):
        p.fill(circle(x, 70, 27), GREY)
    p.fill(circle(388, 404, 80), GREY)
    p.fill(circle(388, 404, 52), STEEL)


def draw_thermometer(c):
    """耳溫槍：圓圓的機身、短短的探頭（朝左上）、一塊小螢幕、一顆按鈕。"""
    p = Pen(c, mirror=True)
    p.fill(capsule(350, 110, 430, 46, 26), GREY)       # 探頭
    p.fill(capsule(150, 420, 300, 230, 62), PINK)      # 握把
    p.fill(circle(318, 196, 96), PINK)                 # 機身
    p.fill(circle(318, 196, 54), YELLOW)               # 螢幕
    p.fill(circle(196, 366, 24), DEEP_PINK)            # 按鈕


def draw_syringe(c):
    """玩具針筒：粗粗的筒身、短短的針頭；斜著擺，針頭朝左下（小熊在左邊）。"""
    p = Pen(c, 45)
    p.fill(capsule(256, 436, 256, 486, 8), STEEL)      # 針頭（很短、頭是圓的）
    p.fill(box(232, 396, 280, 444, 10), DEEP_BLUE)
    p.fill(box(240, 30, 272, 170), DEEP_BLUE)          # 推桿
    p.fill(box(188, 20, 324, 60, 16), DEEP_BLUE)
    p.fill(box(170, 150, 342, 188, 14), DEEP_BLUE)     # 筒身上面那一圈
    p.fill(box(196, 176, 316, 410, 24), SKY)           # 筒身
    p.fill(box(214, 270, 298, 392, 12), SOFT_PINK)     # 裡面的藥水
    for y in (214, 244):
        p.fill(box(262, y, 300, y + 10, 5), DEEP_BLUE)  # 刻度


def draw_bandaid(c):
    """OK 繃：粉紅的一條，中間一塊墊子，兩頭各四個小洞。"""
    p = Pen(c)
    p.fill(box(40, 176, 472, 336, 80), PINK)
    p.fill(box(190, 190, 322, 322, 20), 0xF7B98B)
    for sx in (-1, 1):
        for dx in (0, 44):
            for dy in (-26, 26):
                p.fill(circle(256 + sx * (116 + dx), 256 + dy, 9), DEEP_PINK)


# ---------- 看牙醫 ----------

def draw_mirror(c):
    """牙醫的小鏡子：一支柄、一面圓鏡（在左上）。"""
    p = Pen(c, mirror=True)
    p.fill(capsule(120, 456, 290, 256, 22), BLUE)
    p.fill(circle(344, 180, 112), GREY)
    p.fill(circle(344, 180, 86), 0x7CC3EA)
    p.fill(capsule(300, 150, 336, 120, 12), PALE_BLUE)


def draw_toothbrush(c):
    """牙刷：粉紅的柄、深藍的刷毛（白的會看不見）、上面一坨牙膏。"""
    p = Pen(c, -40, mirror=True)
    p.fill(box(20, 232, 380, 292, 30), PINK)
    p.fill(box(330, 222, 494, 292, 30), PINK)
    p.fill(box(352, 150, 478, 236, 14), DEEP_BLUE)
    p.fill(ellipse(414, 142, 56, 26), 0x7ED9D2)


def draw_probe(c):
    """牙醫的探針：畫成粗粗的彎鉤，頭是一顆圓球，不尖（鉤在左上）。"""
    p = Pen(c, mirror=True)
    p.fill(capsule(110, 452, 290, 226, 24), MINT)
    p.line([(290, 226), (352, 148), (414, 132), (432, 176)], 13, GREY)
    p.fill(circle(432, 180, 20), GREY)


def draw_cup(c):
    """漱口杯：紅色的杯子，裡面有水。"""
    p = Pen(c)
    p.fill(polygon([(132, 150), (380, 150), (350, 440), (162, 440)], 18), RED)
    p.fill(ellipse(256, 146, 142, 44), DARK_RED)
    p.fill(ellipse(256, 146, 116, 30), WATER)


# ---------- 剪頭髮 ----------

def draw_comb(c):
    """梳子：一條背、一排齒。"""
    p = Pen(c, -12)
    p.fill(box(50, 150, 462, 240, 34), RED)
    for x in range(78, 430, 46):
        p.fill(box(x, 216, x + 26, 376, 13), RED)


def draw_spray(c):
    """噴水瓶：藍瓶身、紅噴頭，嘴前面三顆水珠。"""
    p = Pen(c)
    p.fill(box(180, 236, 372, 478, 40), BLUE)
    p.fill(ellipse(276, 356, 60, 76), PALE_BLUE)
    p.fill(box(240, 170, 312, 250), DEEP_BLUE)
    p.fill(polygon([(268, 176), (316, 176), (352, 262), (324, 270)], 8), DARK_RED)   # 扳機
    p.fill(box(200, 90, 356, 184, 26), RED)
    p.fill(box(128, 106, 214, 152, 14), RED)
    for x, y, r in ((92, 84, 12), (64, 130, 15), (96, 176, 11)):
        p.fill(circle(x, y, r), WATER)


def draw_scissors(c):
    """剪刀：張開的兩片刀、紅色的握圈；刀尖是圓的。"""
    p = Pen(c)
    p.fill(capsule(292, 300, 156, 60, 24), STEEL)
    p.fill(capsule(220, 300, 356, 60, 24), STEEL)
    p.line([(256, 282), (186, 372)], 18, RED)
    p.line([(256, 282), (326, 372)], 18, RED)
    for x in (156, 356):
        p.fill(ring(x, 414, 56, 32), RED)
    p.fill(circle(256, 262, 15), GREY)


def draw_dryer(c):
    """吹風機：出風口朝左（小熊在左邊）。"""
    p = Pen(c)
    p.fill(polygon([(292, 250), (384, 250), (360, 460), (286, 460)], 20), PURPLE)   # 握把
    p.fill(box(40, 142, 150, 258, 16), DEEP_PURPLE)                                # 出風口
    p.fill(box(110, 110, 420, 290, 84), PURPLE)                                    # 機身
    p.fill(circle(338, 200, 50), PALE_PURPLE)
    p.fill(circle(330, 350, 17), YELLOW)


# ---------- 洗澡 ----------

def draw_shampoo(c):
    """洗髮精：紫色的瓶子、粉紅的壓頭。"""
    p = Pen(c)
    p.fill(box(150, 196, 362, 480, 54), PURPLE)
    p.fill(ellipse(256, 344, 72, 84), PALE_PURPLE)
    p.fill(circle(256, 344, 26), PINK)
    p.fill(box(232, 96, 280, 210), PINK)
    p.fill(box(206, 150, 306, 208, 16), PINK)
    p.fill(box(150, 40, 300, 100, 24), PINK)


def draw_soap(c):
    """肥皂：一塊粉紅的，上面冒三顆泡泡。"""
    p = Pen(c)
    p.fill(box(60, 230, 452, 440, 86), PINK)
    p.fill(box(120, 274, 392, 396, 52), SOFT_PINK)
    for x, y, r in ((170, 170, 58), (280, 120, 40), (120, 84, 28)):
        p.fill(circle(x, y, r), 0x8ACDF2)
        p.fill(circle(x - r * 0.3, y - r * 0.3, r * 0.26), 0xC6E7F9)


def draw_shower(c):
    """蓮蓬頭：一支把手、一個圓圓的頭，底下滴著水。"""
    p = Pen(c)
    p.line([(96, 470), (190, 300), (270, 220)], 26, GREY)
    p.fill(circle(316, 168, 132), BLUE)
    p.fill(circle(316, 168, 92), 0x7CC3EA)
    for dx, dy in ((0, 0), (-46, -22), (46, -22), (-46, 30), (46, 30), (0, -52), (0, 52)):
        p.fill(circle(316 + dx, 168 + dy, 10), DEEP_BLUE)
    for x, y in ((250, 350), (330, 380), (410, 340)):
        p.fill(capsule(x, y, x, y + 46, 12), WATER)


def draw_towel(c):
    """毛巾：折起來的一塊，橘色條紋，底下一排鬚鬚。"""
    p = Pen(c)
    body = box(84, 96, 428, 404, 44)
    for x in range(110, 410, 42):
        p.fill(capsule(x, 396, x, 440, 11), DEEP_ORANGE)
    p.fill(body, ORANGE)
    for y in (150, 232, 314):
        p.fill(intersect(body, box(0, y, SIZE, y + 40)), DEEP_ORANGE)


# ---------- 小熊身上的東西、飛出來的小東西 ----------

def draw_tuft(c):
    """小熊頭頂那撮毛：三根圓圓的，根部在下面正中間。只用毛的兩個顏色（會跟著毛色換）。"""
    p = Pen(c)
    for x, y, r in ((128, 196, 58), (384, 196, 58), (256, 104, 64)):
        p.fill(capsule(256, 432, x, y, r), FUR)
    for x, y in ((150, 226), (362, 226), (256, 150)):
        p.line(curve([(256, 420), ((256 + x) / 2, (420 + y) / 2 + 20), (x, y)]), 9, FUR_LINE)


def draw_bit(c):
    """剪下來的一小片毛：彎彎的月牙。"""
    Pen(c).fill(subtract(circle(256, 256, 170), circle(340, 186, 170)), FUR)


def draw_heart(c):
    Pen(c).fill(heart(256, 200, 112), RED)


def draw_drop(c):
    """一滴水。"""
    Pen(c).fill(union(circle(256, 320, 130), polygon([(256, 56), (146, 262), (366, 262)], 12)), WATER)


def draw_wind(c):
    """風：三道彎彎的線。"""
    p = Pen(c)
    for y, x0, x1 in ((150, 60, 420), (256, 110, 460), (362, 60, 380)):
        pts = [(x0 + (x1 - x0) * i / 4, y + (26 if i % 2 else -26)) for i in range(5)]
        p.line(curve(pts), 17, 0x6F8FB8)


def draw_leaf(c):
    """一片葉子（去公園：點樹會飄下來幾片）。兩頭尖、中間一條葉脈。"""
    p = Pen(c)
    n = 14      # 兩道弧線合起來的葉形（兩頭尖）
    top = [(66 + 380 * i / n, 256 - 108 * math.sin(math.pi * i / n) ** 0.85) for i in range(n + 1)]
    leaf = polygon(top + [(x, 512 - y) for x, y in reversed(top[1:-1])], 6)
    p.fill(turned(leaf, 32), 0x8CC76A)
    ca, sa = math.cos(math.radians(32)), math.sin(math.radians(32))
    vein = [(256 + (x - 256) * ca - (y - 256) * sa, 256 + (x - 256) * sa + (y - 256) * ca) for x, y in ((96, 256), (256, 246), (416, 256))]
    p.line(curve(vein), 12, 0x6FAE52)


# ---------- 首頁那一格的圖示（白色剪影，程式會染成深色）----------

def draw_bearhome(c):
    """小熊的家：一個屋頂，底下一顆有兩隻耳朵的熊頭（跟回家鈕的房子要分得出來，所以一定要有熊頭）。"""
    p = Pen(c)
    p.fill(polygon([(256, 36), (56, 196), (456, 196)], 16), WHITE)
    face = union(circle(256, 356, 132), circle(150, 262, 50), circle(362, 262, 50))
    face = subtract(subtract(subtract(face, circle(208, 340, 16)), circle(304, 340, 16)), ellipse(256, 392, 24, 18))
    p.fill(face, WHITE)


CARE_DRAWINGS = {
    "stethoscope": draw_stethoscope, "thermometer": draw_thermometer, "syringe": draw_syringe, "bandaid": draw_bandaid,
    "mirror": draw_mirror, "toothbrush": draw_toothbrush, "probe": draw_probe, "cup": draw_cup,
    "comb": draw_comb, "spray": draw_spray, "scissors": draw_scissors, "dryer": draw_dryer,
    "shampoo": draw_shampoo, "soap": draw_soap, "shower": draw_shower, "towel": draw_towel,
    "tuft": draw_tuft, "bit": draw_bit, "heart": draw_heart, "drop": draw_drop, "wind": draw_wind, "leaf": draw_leaf,
}
UI_DRAWINGS = {"bearhome": draw_bearhome}


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    everything = {**{k: (CARE, "care_%s.png", v) for k, v in CARE_DRAWINGS.items()},
                  **{k: (UI, "icon_%s.png", v) for k, v in UI_DRAWINGS.items()}}
    wanted = sys.argv[1:] or list(everything)
    unknown = [name for name in wanted if name not in everything]
    if unknown:
        sys.exit("沒有這幾樣：%s（有的是 %s）" % ("、".join(unknown), "、".join(everything)))
    os.makedirs(CARE, exist_ok=True)
    problems = 0
    for name in wanted:
        folder, pattern, draw = everything[name]
        canvas = shapes.Canvas()
        draw(canvas)
        canvas.save(os.path.join(folder, pattern % name))
        b = canvas.bounds()
        note = ""
        if not b:
            note, problems = "  ← 是空的！", problems + 1
        elif b[0] <= 0 or b[1] <= 0 or b[2] >= SIZE - 1 or b[3] >= SIZE - 1:
            note, problems = "  ← 碰到畫布的邊了，會被切掉", problems + 1
        print("%-26s 圖形範圍 x %d～%d、y %d～%d%s" % ((pattern % name,) + ((b[0], b[2], b[1], b[3]) if b else (0, 0, 0, 0)) + (note,)))
    if problems:
        print("有 %d 張有問題，看上面。" % problems)
        return 1
    print("畫好了。接著跑 python tools/web-manifest.py。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
