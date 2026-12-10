# 畫「聽小熊說」入口那一格的圖：web/assets/ui/tile_listen.png。純 Python 標準庫，不裝套件。
#
#   python tools/draw-listen.py
#
# 畫完要跑 python tools/web-manifest.py。形狀和畫布是借 tools/draw-outfits.py 的（不改那支），做法照 tools/draw-sort.py：
# 平塗色塊、沒有框線、沒有陰影，512×512。座標原點左上、y 往下。
# 圖的意思：一個對話泡泡，裡面一顆蘋果、一根香蕉＝「小熊說：蘋果、香蕉」。
# 泡泡用天空藍：格子是粉紅的、這個風格沒有框線，白色或很淡的顏色會看不見。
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


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    os.makedirs(UI, exist_ok=True)
    canvas = shapes.Canvas()
    draw_tile(canvas)
    canvas.save(os.path.join(UI, "tile_listen.png"))
    b = canvas.bounds()
    if not b:
        print("tile_listen.png  ← 是空的！")
        return 1
    note = "  ← 碰到畫布的邊了，會被切掉" if (b[0] <= 0 or b[1] <= 0 or b[2] >= SIZE - 1 or b[3] >= SIZE - 1) else ""
    print("tile_listen.png  圖形範圍 x %d～%d、y %d～%d%s" % (b[0], b[2], b[1], b[3], note))
    if note:
        return 1
    print("畫好了。接著跑 python tools/web-manifest.py。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
