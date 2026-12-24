# 畫「分類」那個畫面要的圖：web/assets/ui/sort_basket_back.png、sort_basket_front.png（一個籃子切成前後兩層，
# 收進去的卡片夾在中間、露出上半截）和入口那一格的圖 web/assets/ui/tile_sort.png。純 Python 標準庫，不裝套件。
#
#   python tools/draw-sort.py                 全部重畫
#   python tools/draw-sort.py basket_front    只畫這幾樣（basket_back、basket_front、tile）
#
# 畫完要跑 python tools/web-manifest.py。形狀和畫布是借 tools/draw-outfits.py 的（不改那支），做法照 tools/draw-care.py：
# 平塗色塊、沒有框線、沒有陰影，512×512。座標原點左上、y 往下。
#
# 兩層是同一個畫布、同一組座標，疊起來剛好對齊——**籃口、籃身的位置（下面那幾個常數）畫面那支也在用**
# （web/src/modules/age2-4/screens/sort.js 最上面的 BASKET：卡片插在哪、圓章貼在哪），改了這裡那邊要跟著改。
# 對照圖（兩層疊起來、中間夾一張假的卡）存在 Builds/sort-check/，那個資料夾不進版控。
import importlib.util, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("draw_outfits", os.path.join(HERE, "draw-outfits.py"))
shapes = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(shapes)

SIZE = shapes.SIZE
circle, ellipse, box, capsule, polygon = shapes.circle, shapes.ellipse, shapes.box, shapes.capsule, shapes.polygon
union, intersect, subtract = shapes.union, shapes.intersect, shapes.subtract

PROJECT = os.path.dirname(HERE)
UI = os.path.join(PROJECT, "web", "assets", "ui")
CHECK = os.path.join(PROJECT, "Builds", "sort-check")

# ---------- 顏色（暖褐和橘；白色、很淡的顏色不用：背景是淡色、這個風格沒有框線）----------
ORANGE, DEEP_ORANGE, WEAVE = 0xF6A04D, 0xE07A2E, 0xE98C3B
INSIDE = 0xB5652B
HANDLE = 0xD9772F
RED, DARK_RED, LEAF = 0xF2684C, 0xD4482E, 0x5FA85A
DOG, DOG_EAR, DOG_INK = 0xB57B4A, 0x7A4B2A, 0x3A2412

# ---------- 籃子的位置（sort.js 的 BASKET 也是這幾個數字換算的）----------
CX = 256
MOUTH_Y, MOUTH_RX, MOUTH_RY = 200, 214, 44       # 籃口（橢圓）
RIM = 10                                          # 籃緣比籃口寬多少
BODY_BOTTOM, BODY_HALF = 482, 150                 # 籃底的 y、籃底的一半寬
HANDLE_R, HANDLE_W = 172, 24                      # 提把（一個半圓，圓心在籃口中間）


def ring(cx, cy, r, width):
    return subtract(circle(cx, cy, r + width / 2), circle(cx, cy, r - width / 2))


def mouth(grow=0):
    return ellipse(CX, MOUTH_Y, MOUTH_RX + grow, MOUTH_RY + grow)


def trapezoid(top_y, top_half, bottom_y, bottom_half, r=34):
    """上寬下窄的梯形，下面兩個角磨圓；上緣在 top_y 切平。polygon 的 radius 會讓形狀往外長，所以點先往裡縮。"""
    tan = (top_half - bottom_half) / (bottom_y - top_y)
    side = r * math.hypot(1, tan)                       # 斜邊往外長 r，換成水平方向是多少
    half = lambda y: top_half - (y - top_y) * tan
    up = top_y - 60                                      # 上面多畫一截再切掉，上緣才不會也被磨圓
    shape = polygon([(CX - half(up) + side, up), (CX + half(up) - side, up),
                     (CX + half(bottom_y - r) - side, bottom_y - r), (CX - half(bottom_y - r) + side, bottom_y - r)], r)
    return subtract(shape, box(0, 0, SIZE, top_y))


def body():
    """籃身：上寬下窄，上緣是籃口的前半圈（所以要挖掉籃口那個橢圓）。"""
    return union(trapezoid(MOUTH_Y, MOUTH_RX + RIM, BODY_BOTTOM, BODY_HALF),
                 intersect(mouth(RIM), box(0, MOUTH_Y, SIZE, SIZE)))


def draw_basket_back(c):
    """後面那一層：提把、籃緣的後半圈、籃子裡面深色的開口。畫在收進去的卡片後面。"""
    c.fill(intersect(ring(CX, MOUTH_Y, HANDLE_R, HANDLE_W), box(0, 0, SIZE, MOUTH_Y)), HANDLE)
    c.fill(mouth(RIM), DEEP_ORANGE)
    c.fill(mouth(-2), INSIDE)


def draw_basket_front(c):
    """前面那一層：籃身、編織的橫紋、籃緣的前半圈。畫在收進去的卡片前面，所以卡片只露出上半截。"""
    whole = subtract(body(), mouth(-2))
    c.fill(whole, ORANGE)
    for y in (292, 356, 420):
        c.fill(intersect(whole, box(0, y, SIZE, y + 20, 0)), WEAVE)
    c.fill(subtract(intersect(mouth(RIM), box(0, MOUTH_Y, SIZE, SIZE)), mouth(-2)), DEEP_ORANGE)


def draw_tile(c):
    """入口那一格：籃子裡露出一顆蘋果和一隻小狗（兩種不一樣的東西放在一起＝分類）。"""
    c.fill(intersect(ring(CX, MOUTH_Y + 60, HANDLE_R, HANDLE_W), box(0, 0, SIZE, MOUTH_Y + 60)), HANDLE)
    k = 60                                               # 整個籃子往下移一點，讓出上面給蘋果和小狗
    c.fill(ellipse(CX, MOUTH_Y + k, MOUTH_RX + RIM, MOUTH_RY + RIM), DEEP_ORANGE)
    c.fill(ellipse(CX, MOUTH_Y + k, MOUTH_RX - 2, MOUTH_RY - 2), INSIDE)
    # 蘋果
    c.fill(capsule(172, 118, 186, 92, 7), DOG_EAR)
    c.fill(ellipse(206, 100, 26, 13), LEAF)
    c.fill(union(circle(150, 188, 66), circle(196, 188, 66)), RED)
    c.fill(ellipse(132, 164, 14, 20), 0xF78F78)
    # 小狗
    c.fill(union(ellipse(292, 170, 26, 52), ellipse(420, 170, 26, 52)), DOG_EAR)
    c.fill(circle(356, 178, 68), DOG)
    c.fill(ellipse(356, 204, 34, 26), 0xE0B080)
    c.fill(union(circle(332, 164, 9), circle(380, 164, 9)), DOG_INK)
    c.fill(ellipse(356, 194, 12, 9), DOG_INK)
    # 籃身（蓋住蘋果和小狗的下半截）
    front = union(trapezoid(MOUTH_Y + k, MOUTH_RX + RIM, 494, BODY_HALF + 10),
                  intersect(ellipse(CX, MOUTH_Y + k, MOUTH_RX + RIM, MOUTH_RY + RIM), box(0, MOUTH_Y + k, SIZE, SIZE)))
    front = subtract(front, ellipse(CX, MOUTH_Y + k, MOUTH_RX - 2, MOUTH_RY - 2))
    c.fill(front, ORANGE)
    for y in (340, 396, 448):
        c.fill(intersect(front, box(0, y, SIZE, y + 20)), WEAVE)
    c.fill(subtract(intersect(ellipse(CX, MOUTH_Y + k, MOUTH_RX + RIM, MOUTH_RY + RIM), box(0, MOUTH_Y + k, SIZE, SIZE)),
                    ellipse(CX, MOUTH_Y + k, MOUTH_RX - 2, MOUTH_RY - 2)), DEEP_ORANGE)


DRAWINGS = {
    "basket_back": ("sort_basket_back.png", draw_basket_back),
    "basket_front": ("sort_basket_front.png", draw_basket_front),
    "tile": ("tile_sort.png", draw_tile),
}


def save_check():
    """兩層疊起來、中間夾一張假的卡，存一張對照圖：看籃口有沒有對齊、卡片的下半截有沒有被籃身蓋住。"""
    c = shapes.Canvas()
    draw_basket_back(c)
    c.fill(box(176, 60, 336, 250, 18), 0x6FB6E8)
    draw_basket_front(c)
    os.makedirs(CHECK, exist_ok=True)
    c.save(os.path.join(CHECK, "basket_stacked.png"))


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    wanted = sys.argv[1:] or list(DRAWINGS)
    unknown = [name for name in wanted if name not in DRAWINGS]
    if unknown:
        sys.exit("沒有這幾樣：%s（有的是 %s）" % ("、".join(unknown), "、".join(DRAWINGS)))
    os.makedirs(UI, exist_ok=True)
    problems = 0
    for name in wanted:
        filename, draw = DRAWINGS[name]
        canvas = shapes.Canvas()
        draw(canvas)
        canvas.save(os.path.join(UI, filename))
        b = canvas.bounds()
        note = ""
        if not b:
            note, problems = "  ← 是空的！", problems + 1
        elif b[0] <= 0 or b[1] <= 0 or b[2] >= SIZE - 1 or b[3] >= SIZE - 1:
            note, problems = "  ← 碰到畫布的邊了，會被切掉", problems + 1
        print("%-24s 圖形範圍 x %d～%d、y %d～%d%s" % ((filename,) + ((b[0], b[2], b[1], b[3]) if b else (0, 0, 0, 0)) + (note,)))
    save_check()
    if problems:
        print("有 %d 張有問題，看上面。" % problems)
        return 1
    print("畫好了（對照圖在 Builds/sort-check/basket_stacked.png）。接著跑 python tools/web-manifest.py。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
