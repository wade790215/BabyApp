"""
用 Gemini 圖像 API 批次生卡片圖，再去白底，直接存進專案。
金鑰讀 tools/gemini.key，沒有的話讀環境變數 GEMINI_API_KEY（已 gitignore；不要印出來、不要寫進專案）。
每一批產圖都要先問過使用者（會花 Gemini 的額度）。

用法：
  python tools/gen-images.py tools/gen-list.csv            # 全部缺的都生
  python tools/gen-images.py tools/gen-list.csv daily_cup  # 只生指定的幾個 id
  python tools/gen-images.py tools/gen-list.csv --force    # 已存在也重生

gen-list.csv 欄位：file,folder,subject,kind,ref
  kind = card（單一主體、白底）或 tile（首頁功能格，可有小熊）
  ref  = 選填：幾張現有的卡片圖（web/assets/cards/ 底下的檔名，用 | 隔開），一起送去當「照這個風格」的參考
已存在的檔會跳過，所以可以重跑。

2026-12-15 更新：模型換成 gemini-3.1-flash-image（對著 API 的模型清單確認過的名字；環境變數 GEMINI_IMAGE_MODEL 可以換），
風格段落換成現在的平塗剪紙風（docs/AI圖片生成指南.md 第 2 節那一段），金鑰改放在標頭、不放在網址。
"""
import base64
import csv
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-3.1-flash-image")
KEY_FILE = os.path.join(ROOT, "tools", "gemini.key")
CARDS = os.path.join(ROOT, "web", "assets", "cards")

# 跟現有卡片一致的風格（docs/AI圖片生成指南.md 第 2 節，固定不要改）：平塗剪紙、沒有框線、純白底
STYLE_CARD = (
    "Flat hand-cut paper style illustration of {subject}, like a Montessori toddler app "
    "(Pok Pok Playroom style). Single subject, centered, whole body visible, filling most "
    "of the frame. Solid flat color fills, NO outlines at all, no gradients, no shading, "
    "no shadow, no texture. Slightly irregular hand-drawn silhouette, organic not "
    "geometric. Simple limited palette of a few flat saturated colors, dark slate #424c61 "
    "for eyes, nose and tiny details. Plain pure white background, no text, square 1:1, "
    "1024x1024."
)
REF_NOTE = ("The attached images are cards from the same flashcard set: match their style exactly "
            "(same paper-cut look, same kind of colors, same simple eyes). Draw only the new subject. ")

BEAR = (
    "The mascot is a round honey-colored teddy bear with a cream belly and muzzle, small round ears, "
    "big friendly black eyes, a little dark nose, cute and simple, "
)

STYLE_TILE = (
    "Cute kawaii cartoon sticker illustration: {subject}. " + BEAR +
    "drawn in the same style as a children's flashcard: chunky rounded forms, thick dark brown outline, "
    "soft flat colors, very simple shading. Plain pure white background, nothing else. "
    "No text, no letters, no drop shadow, no photorealism. Square 1:1 composition."
)


def generate(prompt: str, key: str, refs=()) -> bytes:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
    parts = []
    for name in refs:
        with open(os.path.join(CARDS, name), "rb") as f:
            parts.append({"inlineData": {"mimeType": "image/png", "data": base64.b64encode(f.read()).decode()}})
    parts.append({"text": (REF_NOTE if refs else "") + prompt})
    body = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "1:1"}},
    }
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "x-goog-api-key": key,
                                          "User-Agent": "generic-client"})
    with urllib.request.urlopen(req, timeout=180) as resp:
        data = json.load(resp)
    for cand in data.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data"):
                mime = inline.get("mimeType") or inline.get("mime_type") or "image/png"
                return mime, base64.b64decode(inline["data"])
    raise RuntimeError("回應裡沒有圖片：" + json.dumps(data)[:400])


def to_png(data: bytes, out: str):
    """去背工具只讀 PNG。模型常回 JPEG：用 Windows 內建的 System.Drawing 轉（不另外裝套件、不跳視窗）。"""
    out = os.path.abspath(out)
    tmp = out + ".download.jpg"
    with open(tmp, "wb") as f:
        f.write(data)
    quote = lambda path: "'" + path.replace("'", "''") + "'"   # PowerShell 的單引號字串
    script = ("Add-Type -AssemblyName System.Drawing; $i = [System.Drawing.Image]::FromFile(" + quote(tmp) + "); "
              "$i.Save(" + quote(out) + ", [System.Drawing.Imaging.ImageFormat]::Png); $i.Dispose()")
    subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
                   check=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    os.remove(tmp)


def retry_delay(text: str) -> float:
    """429 的回應裡伺服器會說要等多久（retryDelay: "37s"）；沒說就等 30 秒。"""
    try:
        for det in json.loads(text)["error"].get("details", []):
            if "retryDelay" in det:
                return min(120.0, float(det["retryDelay"].rstrip("s")) + 3)
    except Exception:  # noqa: BLE001
        pass
    return 30.0


def main():
    # 先用 tools/gemini.key（付費層、語音工具也用這把）；這台電腦的環境變數 GEMINI_API_KEY 是另一把、額度早就用完了
    key = None
    if os.path.exists(KEY_FILE):
        with open(KEY_FILE, encoding="utf-8") as f:
            key = f.read().strip()
    key = key or os.environ.get("GEMINI_API_KEY")
    if not key:
        sys.exit("沒有金鑰：設 GEMINI_API_KEY 環境變數，或放 tools/gemini.key。")

    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    if not args:
        sys.exit(__doc__)
    list_path, only = args[0], set(args[1:])

    with open(list_path, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    made = skipped = failed = 0
    for row in rows:
        file_id = row["file"].strip()
        if only and file_id not in only:
            continue
        folder = os.path.join(ROOT, row["folder"].strip())
        os.makedirs(folder, exist_ok=True)
        out = os.path.join(folder, file_id + ".png")
        if os.path.exists(out) and not force:
            skipped += 1
            continue

        template = STYLE_TILE if row.get("kind", "card").strip() == "tile" else STYLE_CARD
        prompt = template.format(subject=row["subject"].strip())
        refs = [r.strip() for r in (row.get("ref") or "").split("|") if r.strip()]

        for attempt in range(1, 4):
            try:
                print(f"[{file_id}] 生成中（{MODEL}，第 {attempt} 次）…", flush=True)
                mime, data = generate(prompt, key, refs)
                if mime == "image/png":
                    with open(out, "wb") as f:
                        f.write(data)
                else:
                    to_png(data, out)
                # 去白底：從四邊淹白、邊緣半透明
                subprocess.run([sys.executable, os.path.join(ROOT, "tools", "knockout-white.py"), out], check=False)
                print(f"[{file_id}] OK → {os.path.relpath(out, ROOT)}", flush=True)
                made += 1
                break
            except urllib.error.HTTPError as e:
                text = e.read().decode(errors="replace")
                print(f"[{file_id}] HTTP {e.code}: {text[:160]}", flush=True)
                if e.code == 429:
                    wait = retry_delay(text)
                    print(f"[{file_id}] 太快了，等 {wait:.0f} 秒", flush=True)
                    time.sleep(wait)
            except Exception as e:  # noqa: BLE001
                print(f"[{file_id}] 失敗：{e}", flush=True)
                time.sleep(3)
        else:  # 三次都沒成功
            failed += 1

        time.sleep(15)  # 產圖每分鐘能送的次數很少（2026-12-15 連送兩張就 429）

    print(f"\n完成：生了 {made} 張、跳過 {skipped} 張（已存在）、失敗 {failed} 張")


if __name__ == "__main__":
    main()
