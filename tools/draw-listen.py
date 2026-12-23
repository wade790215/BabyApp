# 畫「聽小熊說」的圖：入口那一格 web/assets/ui/tile_listen.png，和位置題的箱子（兩層）
# web/assets/ui/listen_box_back.png、listen_box_front.png。純 Python 標準庫，不裝套件。
#
#   python tools/draw-listen.py                      # 全部重畫
#   python tools/draw-listen.py box_back box_front   # 只畫這幾張（tile、box_back、box_front）
#
# 畫完要跑 python tools/web-manifest.py。形狀和畫布是借 tools/draw-outfits.py 的（不改那支），做法照 tools/draw-sort.py：
# 平塗色塊、沒有框線、沒有陰影，512×512。座標原點左上、y 往下。
# 入口圖的意思：一個對話泡泡，裡面一顆蘋果、一根香蕉＝「小熊說：蘋果、香蕉」。
# 泡泡用天空藍：格子是粉紅的、這個風格沒有框線，白色或很淡的顏色會看不見。
#
# 箱子是「橫放、開口朝前」的木箱，像一格小櫃子：「裡面」＝站在箱子內側的地板上、四周被箱壁框住，
# 前面下緣一條矮邊蓋住東西的底部；「上面」＝站在箱頂那一塊平面上，整個露出來。
# 兩層：back（箱頂、內側的深色和地板）→ 放進去的東西 → front（前框和下緣那條矮邊）。
# 東西站在哪、多大（BOX_SPOTS、PLACED）在這裡和 web/src/modules/age2-4/screens/listen.js 的 BOX 各有一份，要一起改。
# 對照圖（兩層疊起來，裡面和上面各站一顆假的水果）存在 Builds/listen-check/box_stacked.png，那個資料夾不進版控。
import importlib.util, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("draw_outfits", os.path.join(HERE, "draw-outfits.py"))
shapes = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(shapes)

SIZE = shapes.SIZE
circle, ellipse, box, capsule, polygon = shapes.circle, shapes.ellipse, shapes.box, shapes.capsule, shapes.polygon
union, intersect, subtract = shapes.union, shapes.intersect, shapes.subtract

PROJECT = os.path.dirname(HERE)
UI = os.path.join(PROJECT, "web", "assets", "ui")
CHECK = os.path.join(PROJECT, "Builds", "listen-check")

BUBBLE = 0x5BB8F0
RED, RED_LIGHT, LEAF, STEM = 0xF2684C, 0xF78F78, 0x5FA85A, 0x7A4B2A
YELLOW, YELLOW_DEEP, TIP = 0xFFD54A, 0xF2B92E, 0x7A4B2A


def draw_tile(c):
    # 泡泡：圓角方塊＋左下一個小尖角（指向左下＝小熊站的那一邊）
    c.fill(union(box(34, 44, 478, 372, 84), polygon([(112, 330), (226, 340), (92, 474)], 10)), BUBBLE)
    # 蘋果（照 draw-sort.py 入口圖那一顆，縮小一點）
    c.fill(capsule(170, 142, 182, 118, 7), STEM)
    c.fill(ellipse(202, 126, 24, 12), LEAF)
    c.fill(union(circle(146, 214, 60), circle(188, 214, 60)), RED)
    c.fill(ellipse(130, 192, 13, 18), RED_LIGHT)
    # 香蕉：兩個圓相減出來的月牙，兩端一點深褐
    moon = subtract(circle(366, 172, 96), circle(352, 126, 96))
    c.fill(moon, YELLOW)
    c.fill(intersect(moon, subtract(circle(366, 172, 96), circle(360, 154, 96))), YELLOW_DEEP)
    c.fill(intersect(moon, circle(273, 178, 15)), TIP)      # 兩端：兩個圓相交的那兩點
    c.fill(intersect(moon, circle(452, 124, 15)), TIP)


# ---------- 位置題的箱子 ----------

WOOD, WOOD_DEEP, WOOD_TOP = 0xD9A066, 0xC98C52, 0xE8B77A     # 箱身、箱身上深一階的木紋、箱頂
INSIDE, FLOOR = 0x8A5A3B, 0xA87147                             # 內側的深色、內側的地板

# 箱身（前框的外緣）、開口、箱頂的前後緣。都是 512 畫布上的像素
BODY = (40, 214, 472, 500)          # 左、上、右、下
OPENING = (70, 245, 442, 422)       # 前框中間那個洞；洞的下緣以下就是蓋住東西底部的那條矮邊
TOP_BACK_Y, TOP_INSET = 170, 24     # 箱頂後緣的高度、後緣比前緣每邊縮進去多少（一點點由上往下看的樣子）

# 東西站在哪（那張圖的比例：u 從左、v 從下；是「那張卡片圖底邊的中心」）、放進去之後多大（圖邊長的比例）。
# 跟 web/src/modules/age2-4/screens/listen.js 的 BOX（zones 的 spot、placedSize）是同一組數字，要一起改。
# 卡片圖四周有留白（水果那組底下平均留 9%，4%～16%），所以圖的底邊要比「看起來站的地方」低一點：
# 裡面的那一樣，看得到的底部大約被矮邊蓋住 15%；上面的那一樣，看得到的底部落在箱頂那一塊的中間。
BOX_SPOTS = {"in": (0.50, 0.09), "on": (0.50, 0.57)}
PLACED = 0.36
CARD_MARGIN = 0.09                  # 對照圖的假水果用：卡片圖底下留白的比例


def draw_box_back(c):
    left, top, right, bottom = BODY
    # 箱頂：前緣跟箱身一樣寬、後緣窄一點的梯形（「上面」的東西站在這一塊上）
    c.fill(polygon([(left + TOP_INSET, TOP_BACK_Y), (right - TOP_INSET, TOP_BACK_Y), (right - 6, top + 10), (left + 6, top + 10)], 6), WOOD_TOP)
    # 內側：比前框小一圈的深色，下面一段是地板（「裡面」的東西站在地板上）
    c.fill(box(left + 14, top + 14, right - 14, bottom - 12, 14), INSIDE)
    c.fill(intersect(box(left + 14, top + 14, right - 14, bottom - 12, 14), box(0, 388, SIZE, SIZE)), FLOOR)


def draw_box_front(c):
    left, top, right, bottom = BODY
    frame = subtract(box(left, top, right, bottom, 22), box(*OPENING, 12))
    c.fill(frame, WOOD)
    # 下緣那條矮邊上兩道深一階的木紋，看得出是木板
    lip = intersect(frame, box(0, OPENING[3], SIZE, SIZE))
    for y in (446, 474):
        c.fill(intersect(lip, box(left + 26, y, right - 26, y + 8, 4)), WOOD_DEEP)


def draw_fake_fruit(c, where, color):
    """對照圖用：一顆站在那個位置的假水果（圓的，直徑＝放進去之後的大小）。"""
    u, v = BOX_SPOTS[where]
    side = PLACED * SIZE
    r = side * (0.5 - CARD_MARGIN)
    c.fill(circle(u * SIZE, (1 - v) * SIZE - side / 2, r), color)


def save_check():
    """兩層疊起來，裡面和上面各站一顆假的水果，存一張對照圖：看站的位置對不對、裡面那顆的底部有沒有被矮邊蓋住。"""
    c = shapes.Canvas()
    draw_box_back(c)
    draw_fake_fruit(c, "in", RED)
    draw_fake_fruit(c, "on", YELLOW)
    draw_box_front(c)
    os.makedirs(CHECK, exist_ok=True)
    c.save(os.path.join(CHECK, "box_stacked.png"))


DRAWINGS = {
    "tile": ("tile_listen.png", draw_tile),
    "box_back": ("listen_box_back.png", draw_box_back),
    "box_front": ("listen_box_front.png", draw_box_front),
}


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
        print("%-22s 圖形範圍 x %d～%d、y %d～%d%s" % ((filename,) + ((b[0], b[2], b[1], b[3]) if b else (0, 0, 0, 0)) + (note,)))
    check = any(name.startswith("box") for name in wanted)
    if check:
        save_check()
    if problems:
        print("有 %d 張有問題，看上面。" % problems)
        return 1
    print("畫好了%s。接著跑 python tools/web-manifest.py。" % ("（對照圖在 Builds/listen-check/box_stacked.png）" if check else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
