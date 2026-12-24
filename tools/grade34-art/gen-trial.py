"""
三、四年級模組：探險隊員和背景的手繪插畫產圖（Gemini 圖像 API）。檔名叫 trial 是因為從試作開始的。
每一批產圖都要先問過使用者（會花額度）。金鑰檔的路徑用第一個參數給（金鑰不進版控、不要印出來）。

用法：python tools/grade34-art/gen-trial.py <金鑰檔> [id ...]     # 已經有的檔會跳過
圖存在 tools/grade34-art/trial/（原圖）；要用的再複製到 web/src/modules/grade34/art/，切法寫在 avatar/paintedspec.js。
"""
import base64, json, os, sys, time, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "trial")
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-3.1-flash-image")

STYLE = (
    "Hand-painted cel animation feature film style, like a classic hand-drawn Japanese family animated movie: "
    "clean warm dark-brown pencil line art with slightly varying line weight, soft flat cel colours with one tone of gentle shading, "
    "natural muted gouache and watercolour palette, simple honest face with small round eyes with one highlight, tiny nose, small mouth, "
    "natural child proportions (about four and a half heads tall), nothing glossy, no 3D, no gradients, no text. "
)
GIRL = (
    "an original character: a cheerful nine-year-old girl explorer with shoulder-length chestnut brown hair in two low pigtails, "
    "light blue short-sleeved t-shirt, coral pink pleated skirt, white socks and white sneakers, "
)
POSE = (
    "full body, front view facing the viewer, standing straight and symmetrical, arms held straight and slightly away from the body "
    "(A-pose) with hands open, legs slightly apart, feet on the same line, gentle smile. Plain pure white background, no shadow on the ground, character centred and filling the frame height. "
)

JOBS = [
    # id, 比例, 參考圖, 提示
    ("sheet", "3:4", [], STYLE + "Character design sheet of " + GIRL + POSE),
    ("outfit2", "3:4", ["sheet"], STYLE + "The attached image is the character. Draw the SAME girl in exactly the same pose, same size, same position, same face and hair, "
        "but wearing a different outfit: a moss green long-sleeved hooded sweatshirt with a front pocket, dark navy shorts, brown ankle boots. " + POSE),
    ("parts", "1:1", ["sheet"], STYLE + "The attached image is the character. Draw a cut-out paper doll PARTS SHEET of the same girl in the same style, "
        "every part separated with clear white gaps between them, nothing overlapping, all front view: "
        "(1) the head with face and ears but completely bald, (2) the hair alone as a wig: front fringe piece, (3) the two pigtails as separate pieces, "
        "(4) the torso alone wearing the light blue t-shirt with no arms and no head, (5) one sleeve piece, (6) one bare upper arm, (7) one forearm with open hand, "
        "(8) the coral pleated skirt alone, (9) one bare thigh, (10) one lower leg with white sock and sneaker. Plain pure white background."),
    ("room", "16:9", [], STYLE + "Background painting only, no characters: the inside of a cosy young explorer's attic room in soft afternoon light, "
        "hand-painted watercolour and gouache background, wooden floor, a round window with sky and clouds, a rack with a few clothes and hats, a map on the wall, "
        "a trunk, potted plants. The left third of the picture is an open empty floor area where a character can stand. Soft, airy, warm colours."),
]

# ----- 第二批（2026-12-23）：照第一批學到的重產，讓每一樣切下來是乾淨的 -----
# 頭髮會蓋到肩膀、上衣會蓋到下身，所以：換髮型的圖穿素色 T 恤（好擦掉）；換上衣的圖把頭髮盤起來、下身穿同一件珊瑚色的裙子；
# 換下身的圖頭髮盤起來、上衣是很短的 T 恤（整個褲頭露出來）。
SAME = ("The attached image is the character. Draw the SAME girl with exactly the same face, same body, same size, same position on the canvas and "
        "exactly the same pose (front view, standing straight, arms straight and slightly away from the body, legs slightly apart). ")
BUN = "Her hair is tied up in a small neat bun on top of her head, no hair hanging below the ears, shoulders completely clear of hair. "
JOBS += [
    ("hair_bob", "3:4", ["sheet"], STYLE + SAME + "Only her hairstyle is different: a short chin-length bob with a straight fringe, the hair ends above the shoulders. "
        "She wears the same plain light blue t-shirt, coral pleated skirt, white socks and white sneakers. " + POSE),
    ("hair_long", "3:4", ["sheet"], STYLE + SAME + "Only her hairstyle is different: long straight loose hair falling in front of both shoulders down to the chest, with a fringe, and a small yellow hair clip. "
        "She wears the same plain light blue t-shirt, coral pleated skirt, white socks and white sneakers. " + POSE),
    ("top_stripe", "3:4", ["sheet"], STYLE + SAME + BUN + "She wears a fitted long-sleeved t-shirt with red and cream horizontal stripes, "
        "the same plain coral pleated skirt, white socks and white sneakers. " + POSE),
    ("top_vest", "3:4", ["sheet"], STYLE + SAME + BUN + "She wears a khaki explorer vest with two chest pockets, open over a cream short-sleeved t-shirt, "
        "the same plain coral pleated skirt, white socks and white sneakers. " + POSE),
    ("bottom_denim", "3:4", ["sheet"], STYLE + SAME + BUN + "She wears a very short cropped plain light blue t-shirt that ends well above her waist, so the whole waistband of the bottoms is visible, "
        "and a denim blue A-line skirt with two front pockets and a button, white socks and white sneakers. " + POSE),
    ("bottom_green", "3:4", ["sheet"], STYLE + SAME + BUN + "She wears a very short cropped plain light blue t-shirt that ends well above her waist, so the whole waistband of the bottoms is visible, "
        "and dark forest green shorts with a brown belt, white socks and red rubber rain boots. " + POSE),
    ("camp", "16:9", [], STYLE + "Background painting only, no characters: a grassy hilltop explorers' camp on a bright summer morning, hand-painted watercolour and gouache background, "
        "a small canvas tent and a signpost in the foreground, three winding paths leading away to a gentle smoking volcano on the left, a deep green forest in the middle and old stone maze ruins on the right, "
        "big sky with tall white clouds. Soft, airy, warm colours, lots of open sky in the upper half."),
]

# ----- 第三批（2026-12-23）：第一批那四件照新寫法重產；三座島的主題裝備（一張圖同時給帽子和上衣） -----
CROP = "She wears a very short cropped plain light blue t-shirt that ends well above her waist, so the whole waistband of the bottoms is visible, "
TUCK = "All of her hair is tucked completely inside the hat, no hair visible, shoulders completely clear. "
REST = "the same plain coral pleated skirt, white socks and white sneakers. "
JOBS += [
    ("top_tee", "3:4", ["sheet"], STYLE + SAME + BUN + "She wears a plain light blue short-sleeved t-shirt, " + REST + POSE),
    ("top_sweat", "3:4", ["sheet"], STYLE + SAME + BUN + "She wears a fitted moss green long-sleeved sweatshirt with a front pouch pocket and two short drawstrings, no hood visible, " + REST + POSE),
    ("bottom_pleat", "3:4", ["sheet"], STYLE + SAME + BUN + CROP + "and a coral pink pleated skirt, white socks and white sneakers. " + POSE),
    ("bottom_navy", "3:4", ["sheet"], STYLE + SAME + BUN + CROP + "and dark navy blue shorts with rolled cuffs, white socks and brown lace-up ankle boots. " + POSE),
    ("gear_volcano", "3:4", ["sheet"], STYLE + SAME + TUCK + "She wears a round orange mountaineer helmet with brass goggles resting on its front, "
        "and a fitted short-sleeved warm orange explorer shirt with dark brown collar and two brown shoulder straps, " + REST + POSE),
    ("gear_forest", "3:4", ["sheet"], STYLE + SAME + TUCK + "She wears a soft pointed leaf-green woodland hat with one white feather, "
        "and a fitted long-sleeved leaf-green tunic with a pale yellow scalloped collar and a brown belt, " + REST + POSE),
    ("gear_maze", "3:4", ["sheet"], STYLE + SAME + TUCK + "She wears a sand-coloured wide-brimmed adventurer hat with a dark blue band, "
        "and a fitted long-sleeved dusty blue workshop shirt with brass buttons and a small golden gear badge on the chest, " + REST + POSE),
    ("gear_cap", "3:4", ["sheet"], STYLE + SAME + TUCK + "She wears a coral red baseball cap with the brim facing forward, "
        "and a fitted short-sleeved dark navy blue t-shirt with one big yellow star on the chest, " + REST + POSE),
]


def generate(prompt, key, refs, ratio):
    parts = []
    for name in refs:
        path = os.path.join(OUT, name + ".png")
        mime = "image/png"
        if not os.path.exists(path):
            path, mime = os.path.join(OUT, name + ".jpg"), "image/jpeg"
        with open(path, "rb") as f:
            parts.append({"inlineData": {"mimeType": mime, "data": base64.b64encode(f.read()).decode()}})
    parts.append({"text": prompt})
    body = {"contents": [{"parts": parts}],
            "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": ratio}}}
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key, "User-Agent": "generic-client"})
    with urllib.request.urlopen(req, timeout=240) as resp:
        data = json.load(resp)
    for cand in data.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data"):
                return (inline.get("mimeType") or inline.get("mime_type") or "image/png"), base64.b64decode(inline["data"])
    raise RuntimeError("沒有拿到圖：" + json.dumps(data)[:400])


def main():
    key = open(sys.argv[1], encoding="utf-8").read().strip()
    only = set(sys.argv[2:])
    os.makedirs(OUT, exist_ok=True)
    for job, ratio, refs, prompt in JOBS:
        out = os.path.join(OUT, job + ".png")
        if (only and job not in only) or (not only and (os.path.exists(out) or os.path.exists(out[:-4] + ".jpg"))):
            continue
        for attempt in range(4):
            try:
                mime, data = generate(prompt, key, refs, ratio)
                break
            except urllib.error.HTTPError as e:
                text = e.read().decode("utf-8", "replace")[:300]
                print(job, "HTTP", e.code, text.replace(key, "***"))
                if e.code not in (429, 500, 503) or attempt == 3:
                    return 1
                time.sleep(40)
        raw = out if "png" in mime else out[:-4] + ".jpg"
        open(raw, "wb").write(data)
        print(job, mime, len(data), "bytes")
        time.sleep(15)
    return 0


if __name__ == "__main__":
    sys.exit(main())
