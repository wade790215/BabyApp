# 畫顏色卡的圖：web/assets/cards/color_{id}.png，每張是一攤那個顏色的顏料加兩滴。純 Python 標準庫，不裝套件。
#
#   python tools/draw-colors.py            八張全部重畫
#   python tools/draw-colors.py red pink   只畫這幾張
#
# 畫完要跑 python tools/web-manifest.py。形狀和畫布是借 tools/draw-outfits.py 的（不改那支）。
#
# 為什麼是「一攤顏料」（2026-12-07，使用者從色球／顏料／蠟筆／氣球四種裡選的）：八張的形狀一模一樣、只有顏色不同，
# 小孩在找一找、配對裡能比的就只有顏色；而且沒有別的東西的名字來搶（畫成氣球他會先說「氣球」）。
# 卡片那一頁不用這張圖：那裡是整張卡填滿那個顏色（modules/age2-4/screens/deck.js，使用者說維持）。
#
# 顏色不寫在這裡：直接讀 web/src/core/data.js 的 ColorTable（卡片頁填滿用的也是那一張表），所以只有一份。
# 原本的八張是 Unity 版的工具畫的色球，球跑到畫布外面，每張只剩右上角一小段弧——這支是它的替代品。
import importlib.util, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("draw_outfits", os.path.join(HERE, "draw-outfits.py"))
shapes = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(shapes)

SIZE = shapes.SIZE
PROJECT = os.path.dirname(HERE)
CARDS = os.path.join(PROJECT, "web", "assets", "cards")
DATA_JS = os.path.join(PROJECT, "web", "src", "core", "data.js")

# 一攤顏料＝幾個圓黏在一起（圓心 x、y、半徑），接縫用 BLEND 抹順
# 中間一大團，周圍六個大小不一的凸出去的圓：看起來是「潑出來的一攤」，不是一顆球（第一版太圓，像番茄）
BLOBS = [(256, 264, 122), (156, 196, 62), (322, 158, 56), (396, 256, 52), (346, 372, 60), (222, 398, 54), (128, 316, 48)]
BLEND = 30
DROPS = [(440, 412, 24), (84, 110, 20), (424, 132, 13)]   # 旁邊濺出來的三滴
SHINE = (196, 232, 252, 204, 17)                  # 亮面：一條斜的膠囊（x0, y0, x1, y1, 半徑）
SHINE_MIX = 0.30                                  # 亮面是那個顏色加多少白


def color_table():
    """從 data.js 的 ColorTable 讀 { 'red': 0xFF3B30, … }，照那裡的順序。"""
    with open(DATA_JS, encoding="utf-8") as f:
        text = f.read()
    block = re.search(r"const ColorTable = \{(.*?)\};", text, re.S)
    if not block:
        sys.exit("在 web/src/core/data.js 裡找不到 ColorTable。")
    found = re.findall(r"color_(\w+):\s*0x([0-9A-Fa-f]{6})", block.group(1))
    if not found:
        sys.exit("ColorTable 裡沒有讀到任何顏色。")
    return {name: int(code, 16) for name, code in found}


def smooth_union(parts, k):
    """幾個形狀黏成一個，接縫是圓滑的（k 越大抹得越開）。"""
    dists = [d for d, _ in parts]
    def dist(x, y):
        out = dists[0](x, y)
        for d in dists[1:]:
            other = d(x, y)
            h = max(k - abs(out - other), 0.0) / k
            out = min(out, other) - h * h * k * 0.25
        return out
    x0 = min(b[0] for _, b in parts) - k
    y0 = min(b[1] for _, b in parts) - k
    x1 = max(b[2] for _, b in parts) + k
    y1 = max(b[3] for _, b in parts) + k
    return dist, (x0, y0, x1, y1)


def lighter(color, amount):
    r, g, b = shapes.rgb(color)
    mix = lambda v: int(round(v + (255 - v) * amount))
    return (mix(r) << 16) | (mix(g) << 8) | mix(b)


def draw(canvas, color):
    canvas.fill(smooth_union([shapes.circle(*c) for c in BLOBS], BLEND), color)
    for drop in DROPS:
        canvas.fill(shapes.circle(*drop), color)
    canvas.fill(shapes.capsule(*SHINE), lighter(color, SHINE_MIX))


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    table = color_table()
    wanted = sys.argv[1:] or list(table)
    unknown = [name for name in wanted if name not in table]
    if unknown:
        sys.exit("沒有這幾個顏色：%s（有的是 %s）" % ("、".join(unknown), "、".join(table)))
    problems = 0
    for name in wanted:
        canvas = shapes.Canvas()
        draw(canvas, table[name])
        canvas.save(os.path.join(CARDS, "color_%s.png" % name))
        b = canvas.bounds()
        note = ""
        if not b:
            note, problems = "  ← 是空的！", problems + 1
        elif b[0] <= 0 or b[1] <= 0 or b[2] >= SIZE - 1 or b[3] >= SIZE - 1:
            note, problems = "  ← 碰到畫布的邊了，會被切掉", problems + 1
        print("color_%-10s #%06X  圖形範圍 x %d～%d、y %d～%d%s"
              % ((name + ".png", table[name]) + ((b[0], b[2], b[1], b[3]) if b else (0, 0, 0, 0)) + (note,)))
    if problems:
        print("有 %d 張有問題，看上面。" % problems)
        return 1
    print("畫好了。接著跑 python tools/web-manifest.py。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
