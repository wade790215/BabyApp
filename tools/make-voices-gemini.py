# 用 Gemini API 的文字轉語音產生名稱語音與小熊台詞。純 Python 標準庫，不裝套件。
#
# **中文用這支，英文還是 make-voices-azure.py**（2026-12-08：使用者聽了試聽 tools/gemini-trial/zh/，
# 中文選了 B＝Zephyr；英文還沒聽、還沒決定，所以 --lang 預設只做中文，英文要自己給 --en-voice 才會做）。
# 2026-12-09 整批 182 個中文檔（77 張卡＋105 句台詞）換好了。
#
# 加了新台詞（tools/prompts.csv 中英各一列）要跑兩支：
#   python tools/make-voices-gemini.py --prompts --only 前綴            中文，先到暫存區
#   python tools/make-voices-gemini.py --prompts --only 前綴 --apply    搬進 App
#   python tools/make-voices-azure.py --prompts --only 前綴             英文
#   python tools/web-manifest.py
# 額度：付費層（Tier 1）這個模型一天 100 個請求，太平洋時間午夜重置（台灣下午四點左右）；整批 182 個要分兩天。
#
# 金鑰放 tools/gemini.key（已在 .gitignore，不會進版控）：只有一行，就是 AI Studio 給的那串 API key。
# 沒有這個檔才退回環境變數 GEMINI_API_KEY。金鑰只放在請求的 header 裡，不會印出來、不會出現在網址上。
#
#   python tools/make-voices-gemini.py --list-voices              聲音庫有哪些語言、中文的有哪幾個
#   python tools/make-voices-gemini.py --trial                    每種候選各念幾句到 tools/gemini-trial/{zh,en}/
#   python tools/make-voices-gemini.py --cards --prompts          整批做到暫存區 tools/gemini-out/（不動 App 的檔）
#   python tools/make-voices-gemini.py --cards --prompts --apply  暫存區的檔調成一樣大聲、搬進 web/assets/audio/（會蓋掉同名檔）
#   python tools/make-voices-gemini.py --prompts --only sort_     只做檔名以 sort_ 開頭的
#   python tools/make-voices-gemini.py --prompts --only num_ --redo   暫存區裡已經有的也重做（念怪了重抽一次）
#
# 為什麼分兩步（先暫存、再 --apply）：中間可能被額度擋下來（免費層一天只有 10 個，所以後來開了付費）；暫存區記得哪些做過了（done.json：字、聲音、語氣都一樣才算做過），重跑會接著做。
# 全部到齊才搬進 App，免得同一組裡一半舊聲音一半新聲音。搬完記得跑 python tools/web-manifest.py。
#
# 這種生成式的語音跟 Azure 不一樣的三件事：
#   - 語氣是用一句話描述的（STYLE_ZH）。同一批一定要用一模一樣的一句，換了描述聲音就會飄。
#   - 每次念的不完全一樣，而且每個檔忽大忽小（差到 6～7 dB），所以 --apply 會量響度（BS.1770）
#     調到 TARGET_LUFS——那是原本 Azure 那一批中文檔的中位數，所以跟英文、跟叫聲還是差不多大聲。
#   - 聲音庫（2150 個）裡沒有台灣的聲音，中文只有兩個 zh-CN。現在是通用聲音念繁體字、語氣描述裡寫
#     Taiwanese Mandarin；使用者聽過試聽才選的。
# --apply 最後會列出「念得特別久」的幾個檔，那幾個最可能多念了字或念怪，要用耳朵聽。
#
# 試聽資料夾裡 0_now_*.wav 是試聽當時 App 用的那一份（從 web/assets/audio/ 複製過來的）。
# 產出是 24kHz 16-bit mono WAV，頭尾靜音剪掉（留 60ms），跟 Azure 那支一樣。
# 但 Gemini 交回來的聲音常常一開始就是字、前面根本沒有 60ms 可以留，所以 --apply 搬進 App 的時候會再補一次：
# 開頭、結尾不夠 60 毫秒空白的補到 60（pad_edges），頭尾各一小段淡入淡出。暫存區裡的檔不動。
# 送出去的只有卡片名稱和台詞清單上的句子，沒有任何個人資料。免費額度送出去的內容 Google 會拿去改進產品，付費的不會。
import argparse, base64, csv, io, json, math, os, re, shutil, struct, sys, time, urllib.error, urllib.parse, urllib.request, wave

for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(PROJECT, "tools", "CardManifest.csv")
PROMPTS = os.path.join(PROJECT, "tools", "prompts.csv")
CARD_AUDIO = os.path.join(PROJECT, "web", "assets", "audio", "cards")
PROMPT_AUDIO = os.path.join(PROJECT, "web", "assets", "audio", "prompts")
TRIAL_DIR = os.path.join(PROJECT, "tools", "gemini-trial")
OUT_DIR = os.path.join(PROJECT, "tools", "gemini-out")   # 整批的暫存區
DONE_FILE = os.path.join(OUT_DIR, "done.json")
KEY_FILE = os.path.join(PROJECT, "tools", "gemini.key")
API = "https://generativelanguage.googleapis.com/v1beta"
MODEL = "gemini-3.8-flash-tts"
PAUSE = 2    # 一個做完等幾秒。付費層（2026-12-08 開的）用 2 秒；免費層一分鐘只放行 3 個、Flash TTS 一天 10 個，要用就 --pause 21

# 語氣是用一句話描述的。同一批檔一定要用**一模一樣**的一句（官方的建議：換了描述聲音就會飄）。
STYLE_ZH = "warm, cheerful and gentle, like a kind kindergarten teacher talking to a two-year-old; clear and a little slow; Taiwanese Mandarin"
STYLE_EN = "warm, cheerful and gentle, like a kind kindergarten teacher talking to a two-year-old; clear and a little slow"

ZH_VOICE = "Zephyr"    # App 現在的中文聲音（試聽的 B，官方形容 Bright）
EN_VOICE = "Zephyr"    # 英文也用同一個（2026-12-10 使用者聽了 tools/gemini-trial/en/ 選的 B；切語言時小熊還是同一個聲音）
# 不是小熊講的台詞用別的聲音：暫存區裡的名字開頭 → 聲音（只換聲音，語氣描述、模型照舊）。
# 2026-12-18：小熊問時間的狼（wolf_says_*，小熊問的那句 wolf_ask 還是小熊）用 Umbriel——
# 試聽 tools/gemini-trial/wolf/ 裡音高最低的一個（中位數 174～207 Hz，小熊的 Zephyr 270～300 Hz），小孩才分得出誰在說話。
# 沒列在這裡的檔設定一字不差，暫存區認得出來、不會被當成要重做。
VOICE_BY_PREFIX = {"prompts/wolf_says_": "Umbriel"}
TARGET_LUFS = -20.0   # --apply 調到這麼大聲。2026-12-08 用這支的 loudness() 量的中位數：原本 Azure 的中文 -20.3、英文 -19.1、叫聲 -19.0
PEAK_CEILING = 0.89    # 調大聲之後最大的一點不超過 -1 dBFS
EDGE_MS = 60           # --apply：每個檔開頭、結尾至少留這麼久的空白（原本 Azure 那一批每個檔都是 60 毫秒左右）

# 候選：(檔名前綴, 聲音, 要不要帶語氣描述)。聲音名字後面是官方給的形容詞。
VARIANTS = [
    ("A_leda",      "Leda",      True),    # Youthful
    ("B_zephyr",    "Zephyr",    True),    # Bright
    ("C_laomedeia", "Laomedeia", True),    # Upbeat
    ("D_sulafat",   "Sulafat",   True),    # Warm
    ("E_leda_plain", "Leda",     False),   # 同 A，不帶語氣描述（看描述有沒有差）
]

# 試聽的句子：(標籤, 'card' 或 'prompt', 名字)。字從 CardManifest.csv／prompts.csv 讀，不在這裡再寫一次。
# 挑的理由：兩個字的短詞（最容易念怪）、問句、歡呼、帶情緒的兩句、有破折號的。
TRIAL_LINES = [
    ("dog",     "card",   "animal_dog"),
    ("apple",   "card",   "fruit_apple"),
    ("where",   "prompt", "prompt_where"),
    ("correct", "prompt", "prompt_correct"),
    ("shot",    "prompt", "care_doctor_shot_before"),
    ("hug",     "prompt", "routine_kindergarten_gate_hug"),
    ("sorted",  "prompt", "sort_done"),
]


def load_key():
    if os.path.exists(KEY_FILE):
        with open(KEY_FILE, encoding="utf-8-sig") as f:
            lines = [ln.strip() for ln in f if ln.strip() and not ln.lstrip().startswith("#")]
        if not lines:
            sys.exit("%s 是空的。把 AI Studio 的 API key 整串貼成第一行。" % KEY_FILE)
        key = lines[0]
    else:
        key = os.environ.get("GEMINI_API_KEY", "").strip()
        if not key:
            sys.exit("找不到金鑰。到 Google AI Studio 建一把 API key，存成 %s（只有一行），"
                     "或設環境變數 GEMINI_API_KEY。" % KEY_FILE)
    if not key.isascii() or " " in key or len(key) < 20:
        sys.exit("金鑰看起來不對（有中文、空白，或太短）。檔裡只要一行，就是那一長串英數字。")
    return key


def call(key, method, url, body=None, tries=4):
    """回 (狀態碼, 解好的 JSON)。429／5xx 會等一下再試；錯誤訊息裡不會有金鑰（金鑰只在 header）。"""
    data = json.dumps(body).encode("utf-8") if body is not None else None
    for attempt in range(tries):
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header("x-goog-api-key", key)
        if data is not None:
            req.add_header("Content-Type", "application/json")
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.status, json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            text = e.read().decode("utf-8", "replace")
            try:
                payload = json.loads(text)
            except ValueError:
                payload = {"error": {"message": text[:300]}}
            if e.code in (429, 500, 502, 503) and attempt < tries - 1:
                wait = 30 * (attempt + 1)
                print("    （%d，等 %d 秒再試）" % (e.code, wait))
                time.sleep(wait)
                continue
            return e.code, payload
        except urllib.error.URLError as e:
            if attempt < tries - 1:
                time.sleep(5)
                continue
            sys.exit("連不上 Gemini API：%s" % e.reason)


def error_text(payload):
    err = payload.get("error", {}) if isinstance(payload, dict) else {}
    return "%s %s" % (err.get("status", ""), (err.get("message", "") or "")[:300])


def list_voices(key, filters):
    """聲音庫（兩千多個）。沒給條件就整個翻一遍，印每種語言有幾個，再把中文、粵語、台灣的列出來。
    語言代碼的條件是「完全一樣」才算：庫裡的中文是 zh-CN，給 zh 或 zh-TW 會是 0 個。"""
    voices, token = [], ""
    while True:
        params = dict(filters, page_size=1000)
        if token:
            params["page_token"] = token
        status, payload = call(key, "GET", API + "/voices?" + urllib.parse.urlencode(params))
        if status != 200:
            print("查不到：%d %s" % (status, error_text(payload)))
            return []
        voices += payload.get("voices", [])
        token = payload.get("next_page_token") or ""
        if not token:
            break
    langs = {}
    for v in voices:
        langs[v.get("language_code", "-")] = langs.get(v.get("language_code", "-"), 0) + 1
    print("找到 %d 個聲音、%d 種語言：%s" % (len(voices), len(langs),
          "、".join("%s×%d" % kv for kv in sorted(langs.items()))))
    show = voices if filters else [v for v in voices if v.get("region_code") in ("TW", "CN", "HK")
                                   or v.get("language_code", "").lower().startswith(("zh", "cmn", "yue", "nan"))]
    if not filters:
        print("其中中文／粵語／台灣的 %d 個（台灣 region_code=TW 的 %d 個）：" % (
            len(show), sum(1 for v in show if v.get("region_code") == "TW")))
    for v in show[:200]:
        print("  %-24s %-7s %-18s %-7s %-7s %s" % (
            v.get("id"), v.get("language_code"), v.get("accent"), v.get("gender"), v.get("pitch"),
            (v.get("description") or v.get("display_name") or "")[:90]))
    return show


def synthesize(key, voice, text, style):
    part = {"text": text}
    if style:
        part["speech_metadata"] = {"style": style}
    body = {
        "contents": [{"role": "user", "parts": [part]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"voice": voice}},
        },
    }
    status, payload = call(key, "POST", "%s/models/%s:generateContent" % (API, MODEL), body)
    if status != 200:
        raise RuntimeError("%d %s" % (status, error_text(payload)))
    try:
        inline = payload["candidates"][0]["content"]["parts"][0]
        inline = inline.get("inlineData") or inline.get("inline_data")
        raw = base64.b64decode(inline["data"])
    except (KeyError, IndexError, TypeError):
        reason = (payload.get("candidates") or [{}])[0].get("finishReason", "?")
        raise RuntimeError("回應裡沒有聲音（finishReason=%s）" % reason)
    if raw[:4] == b"RIFF":
        return raw
    # 有的模型回的是沒有檔頭的 PCM，取樣率寫在 mimeType 裡
    m = re.search(r"rate=(\d+)", inline.get("mimeType", "") or inline.get("mime_type", ""))
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(int(m.group(1)) if m else 24000)
        w.writeframes(raw)
    return out.getvalue()


def trim_silence(wav_bytes, threshold=300, pad_ms=60):
    """剪掉 16-bit mono WAV 頭尾的靜音（跟 make-voices-azure.py 同一個做法）。"""
    with wave.open(io.BytesIO(wav_bytes)) as w:
        params = w.getparams()
        frames = w.readframes(w.getnframes())
    if params.sampwidth != 2 or params.nchannels != 1:
        return wav_bytes
    n = len(frames) // 2
    samples = struct.unpack("<%dh" % n, frames[:n * 2])
    first = next((i for i, s in enumerate(samples) if abs(s) > threshold), None)
    if first is None:
        return wav_bytes
    last = next(i for i in range(n - 1, -1, -1) if abs(samples[i]) > threshold)
    pad = int(params.framerate * pad_ms / 1000)
    a, b = max(0, first - pad), min(n, last + 1 + pad)
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(params.framerate)
        w.writeframes(struct.pack("<%dh" % (b - a), *samples[a:b]))
    return out.getvalue()


def write_wav(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
    with wave.open(path) as w:
        return w.getnframes() / w.getframerate()


def trial_texts():
    """回 [(標籤, {'zh': (字, 現在的檔), 'en': (字, 現在的檔)})]。"""
    cards, prompts = {}, {}
    with open(MANIFEST, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            cards[row["cardId"]] = (row["cardName"], row["cardNameEn"])
    with open(PROMPTS, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            prompts[row["file"]] = row["text"]
    lines = []
    for tag, kind, name in TRIAL_LINES:
        if kind == "card":
            if name not in cards:
                print("  （卡片清單裡沒有 %s，跳過）" % name)
                continue
            zh, en = cards[name]
            lines.append((tag, {"zh": (zh, os.path.join(CARD_AUDIO, name + ".wav")),
                                "en": (en, os.path.join(CARD_AUDIO, name + "_en.wav"))}))
        else:
            if name not in prompts or name + "_en" not in prompts:
                print("  （台詞清單裡沒有 %s 或它的英文，跳過）" % name)
                continue
            lines.append((tag, {"zh": (prompts[name], os.path.join(PROMPT_AUDIO, name + ".wav")),
                                "en": (prompts[name + "_en"], os.path.join(PROMPT_AUDIO, name + "_en.wav"))}))
    return lines


def run_trial(key, langs, extra_voices, force):
    lines = trial_texts()
    variants = list(VARIANTS) + [("X_" + re.sub(r"[^A-Za-z0-9]+", "_", v)[-24:], v, True) for v in extra_voices]
    made = skipped = failed = 0
    for lang in langs:
        folder = os.path.join(TRIAL_DIR, lang)
        os.makedirs(folder, exist_ok=True)
        print("%s 的試聽檔寫到 %s" % ("中文" if lang == "zh" else "英文", folder))
        for tag, by_lang in lines:
            text, current = by_lang[lang]
            if os.path.exists(current):
                shutil.copyfile(current, os.path.join(folder, "0_now_%s.wav" % tag))
            else:
                print("  （現在的檔不在：%s）" % os.path.relpath(current, PROJECT))
        for prefix, voice, styled in variants:
            style = (STYLE_ZH if lang == "zh" else STYLE_EN) if styled else None
            print("%s：%s%s" % (prefix, voice, "" if styled else "（不帶語氣描述）"))
            for tag, by_lang in lines:
                text = by_lang[lang][0]
                path = os.path.join(folder, "%s_%s.wav" % (prefix, tag))
                if os.path.exists(path) and not force:
                    skipped += 1
                    continue
                try:
                    data = trim_silence(synthesize(key, voice, text, style))
                except RuntimeError as e:
                    failed += 1
                    print("  做不出來：%-10s %s" % (tag, e))
                    if str(e).startswith(("429", "401", "403")):
                        print("額度用完或金鑰不能用，先停。做好的 %d 個、原本就有 %d 個、失敗 %d 個。" % (made, skipped, failed))
                        return False
                    continue
                made += 1
                print("  %5.2fs  %-26s %s" % (write_wav(path, data), os.path.basename(path), text))
                time.sleep(PAUSE)
    print("做好 %d 個、原本就有 %d 個、失敗 %d 個。" % (made, skipped, failed))
    return failed == 0


def read_pcm(path_or_bytes):
    src = io.BytesIO(path_or_bytes) if isinstance(path_or_bytes, (bytes, bytearray)) else path_or_bytes
    with wave.open(src) as w:
        if w.getsampwidth() != 2 or w.getnchannels() != 1:
            raise ValueError("不是 16-bit 單聲道")
        n, rate = w.getnframes(), w.getframerate()
        return [x / 32768.0 for x in struct.unpack("<%dh" % n, w.readframes(n))], rate


def biquad(x, b0, b1, b2, a1, a2):
    y, x1, x2, y1, y2 = [], 0.0, 0.0, 0.0, 0.0
    for v in x:
        o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, v, y1, o
        y.append(o)
    return y


def loudness(samples, rate):
    """BS.1770 的響度（LUFS）：K 加權（高頻墊高 4 dB＋38 Hz 高通）、0.4 秒一塊、-70 的絕對閘門、-10 的相對閘門。
    不是 RMS——同樣的 RMS，低沉的聲音聽起來比尖的小聲。比 0.4 秒還短的檔整個當一塊。"""
    A, w0 = 10 ** (4.0 / 40), 2 * math.pi * 1500.0 / rate
    al, c = math.sin(w0) / (2 * 0.7071067811865476), math.cos(w0)
    a0 = (A + 1) - (A - 1) * c + 2 * math.sqrt(A) * al
    x = biquad(samples, A * ((A + 1) + (A - 1) * c + 2 * math.sqrt(A) * al) / a0, -2 * A * ((A - 1) + (A + 1) * c) / a0,
               A * ((A + 1) + (A - 1) * c - 2 * math.sqrt(A) * al) / a0,
               2 * ((A - 1) - (A + 1) * c) / a0, ((A + 1) - (A - 1) * c - 2 * math.sqrt(A) * al) / a0)
    w0 = 2 * math.pi * 38.0 / rate
    al, c = math.sin(w0) / (2 * 0.5), math.cos(w0)
    a0 = 1 + al
    x = biquad(x, (1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, -2 * c / a0, (1 - al) / a0)
    block, step = int(0.4 * rate), int(0.1 * rate)
    if len(x) <= block:
        powers = [sum(v * v for v in x) / max(1, len(x))]
    else:
        sums = [0.0]
        for v in x:
            sums.append(sums[-1] + v * v)
        powers = [(sums[i + block] - sums[i]) / block for i in range(0, len(x) - block + 1, step)]
    lufs = lambda p: -0.691 + 10 * math.log10(p) if p > 0 else -120.0
    kept = [p for p in powers if lufs(p) > -70.0]
    if not kept:
        return -120.0
    gate = lufs(sum(kept) / len(kept)) - 10.0
    kept = [p for p in kept if lufs(p) > gate] or kept
    return lufs(sum(kept) / len(kept))


def pad_edges(ints, rate, ms=EDGE_MS):
    """開頭、結尾至少留 ms 毫秒的空白；原本的第一點、最後一點各做一小段淡入（2 毫秒）淡出（10 毫秒）。
    Gemini 交回來的聲音常常第 0 毫秒就是字（2026-12-12 量的：開頭空白的中位數不到 10 毫秒，五六十個檔是 0），
    有的結尾還在大聲就斷了（listen_give_en）。平板剛開始出聲的那一瞬間可能吃掉第一個音，接起來念也會「喀」一下。
    「有聲音」＝超過最大那一點的 1.5%。回新的整數列。"""
    n = len(ints)
    quiet = max(1, int(max(abs(v) for v in ints) * 0.015))
    first = next((i for i, v in enumerate(ints) if abs(v) > quiet), 0)
    last = next((i for i in range(n - 1, -1, -1) if abs(ints[i]) > quiet), n - 1)
    out = list(ints)
    fade_in, fade_out = min(n, int(rate * 0.002)), min(n, int(rate * 0.010))
    for i in range(fade_in):
        out[i] = int(out[i] * i / fade_in)
    for i in range(fade_out):
        out[n - 1 - i] = int(out[n - 1 - i] * i / fade_out)
    want = int(rate * ms / 1000)
    return [0] * max(0, want - first) + out + [0] * max(0, want - (n - 1 - last))


# 這幾組卡不管 App 是哪個語言都念英文（2026-12-15：ABC 字母卡＝小孩英文課的「N for nose」）。
# 中文那個檔（{cardId}.wav）直接用英文那一份的暫存檔，所以一張卡只花一個請求。
ENGLISH_DECKS = {"abc"}


def batch_items(do_cards, do_prompts, langs, only):
    """回 [(暫存區裡的名字, 語言, 要念的字, App 裡的檔)]，順序照兩份清單。"""
    items = []
    if do_cards:
        with open(MANIFEST, encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                cid = row["cardId"].lower()
                if not cid.startswith(only):
                    continue
                english = row["deckId"].lower() in ENGLISH_DECKS
                for lang, suffix, text in (("zh", "", row["cardName"]), ("en", "_en", row["cardNameEn"])):
                    if lang in langs:
                        if english:   # 中文的檔也念英文、跟英文共用同一個暫存檔
                            items.append(("cards/" + cid + "_en", "en", row["cardNameEn"], os.path.join(CARD_AUDIO, cid + suffix + ".wav")))
                        else:
                            items.append(("cards/" + cid + suffix, lang, text, os.path.join(CARD_AUDIO, cid + suffix + ".wav")))
    if do_prompts:
        with open(PROMPTS, encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                name = row["file"].lower()
                if name.startswith(only) and row["lang"] in langs:
                    items.append(("prompts/" + name, row["lang"], row["text"], os.path.join(PROMPT_AUDIO, name + ".wav")))
    return items


def recipe(name, lang, text, voices):
    voice = next((v for pre, v in VOICE_BY_PREFIX.items() if name.startswith(pre)), voices[lang])
    return {"text": text, "voice": voice, "style": STYLE_ZH if lang == "zh" else STYLE_EN, "model": MODEL}


def load_done():
    if os.path.exists(DONE_FILE):
        with open(DONE_FILE, encoding="utf-8") as f:
            return json.load(f)
    return {}


def staged(name, want, done):
    return done.get(name) == want and os.path.exists(os.path.join(OUT_DIR, name + ".wav"))


def run_batch(key, items, voices, redo):
    os.makedirs(OUT_DIR, exist_ok=True)
    done = load_done()
    todo, seen = [], set()
    for it in items:   # 同一個暫存檔可能給兩個 App 的檔用（ENGLISH_DECKS），只做一次
        if it[0] not in seen and (redo or not staged(it[0], recipe(it[0], it[1], it[2], voices), done)):
            todo.append(it)
        seen.add(it[0])
    print("要做 %d 個（清單上 %d 個，暫存區已經有 %d 個），大概 %d 分鐘。" % (
        len(todo), len(items), len(items) - len(todo), math.ceil(len(todo) * (PAUSE + 4) / 60)))
    made = 0
    for name, lang, text, _ in todo:
        want = recipe(name, lang, text, voices)
        try:
            data = trim_silence(synthesize(key, want["voice"], text, want["style"]))
        except RuntimeError as e:
            print("  做不出來：%s  %s" % (name, e))
            if str(e).startswith(("429", "401", "403")):
                print("額度用完或金鑰不能用，先停。這次做了 %d 個，還差 %d 個；晚一點同一行指令再跑一次會接著做。" % (
                    made, len(todo) - made))
                return False
            continue
        secs = write_wav(os.path.join(OUT_DIR, name + ".wav"), data)
        done[name] = want
        with open(DONE_FILE, "w", encoding="utf-8") as f:
            json.dump(done, f, ensure_ascii=False, indent=0, sort_keys=True)
        made += 1
        print("  %5.2fs  %-44s %s" % (secs, name + ".wav", text))
        time.sleep(PAUSE)
    left = [it[0] for it in items if not staged(it[0], recipe(it[0], it[1], it[2], voices), load_done())]
    print("這次做了 %d 個。%s" % (made, "暫存區到齊了，可以加 --apply 搬進 App。" if not left else "還差 %d 個：%s" % (len(left), "、".join(left[:8]))))
    return not left


def run_apply(items, voices):
    done = load_done()
    missing = [it[0] for it in items if not staged(it[0], recipe(it[0], it[1], it[2], voices), done)]
    if missing:
        print("暫存區還差 %d 個（%s…），沒有搬。先把整批做完；一半舊聲音一半新聲音比不換還糟。" % (len(missing), "、".join(missing[:6])))
        return False
    gains, rows = [], []
    for name, lang, text, dest in items:
        samples, rate = read_pcm(os.path.join(OUT_DIR, name + ".wav"))
        before = loudness(samples, rate)
        gain = 10 ** ((TARGET_LUFS - before) / 20)
        peak = max(abs(v) for v in samples) or 1.0
        capped = gain * peak > PEAK_CEILING
        if capped:
            gain = PEAK_CEILING / peak
        out = io.BytesIO()
        with wave.open(out, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            ints = pad_edges([max(-32768, min(32767, int(round(v * gain * 32768)))) for v in samples], rate)
            w.writeframes(struct.pack("<%dh" % len(ints), *ints))
        secs = write_wav(dest, out.getvalue())
        gains.append(20 * math.log10(gain))
        rows.append((name, lang, text, secs, before, capped))
    print("搬了 %d 個檔進 web/assets/audio/。原本的響度 %.1f～%.1f LUFS，全部調到 %.1f（調了 %+.1f～%+.1f dB）。" % (
        len(rows), min(r[4] for r in rows), max(r[4] for r in rows), TARGET_LUFS, min(gains), max(gains)))
    held = [r for r in rows if r[5]]
    if held:
        print("有 %d 個因為最大聲的那一點會破，調不到那麼大聲：%s" % (len(held), "、".join(r[0] for r in held[:10])))
    for lang in sorted(set(r[1] for r in rows)):
        # 念得特別久的：每個字（英文每個字母）花的時間比這一批的中位數多很多，最可能多念了字、拖音、念怪
        pace = sorted((r[3] / max(1, len(re.sub(r"[\s，。！？、…—～,.!?'\-]", "", r[2]))), r) for r in rows if r[1] == lang)
        mid = pace[len(pace) // 2][0]
        slow = [(p, r) for p, r in pace if p > mid * 1.8 and r[3] > 1.2][-12:]
        print("%s：每個字的中位數 %.2f 秒；念得特別久、要用耳朵聽的 %d 個：" % (lang, mid, len(slow)))
        for p, r in reversed(slow):
            print("  %5.2fs  %-44s %s" % (r[3], r[0], r[2]))
    print("接著跑 python tools/web-manifest.py。")
    return True


def main():
    ap = argparse.ArgumentParser(description="用 Gemini API 的 TTS 做 BabyApp 的語音試聽檔")
    ap.add_argument("--list-voices", action="store_true", help="聲音庫有哪些語言、中文的有哪幾個")
    ap.add_argument("--search", default="", help="--list-voices 用的關鍵字")
    ap.add_argument("--language", default="", help="--list-voices 用的語言代碼（BCP-47）")
    ap.add_argument("--region", default="", help="--list-voices 用的地區代碼（例如 TW）")
    ap.add_argument("--trial", action="store_true", help="每種候選各念幾句到 tools/gemini-trial/")
    ap.add_argument("--lang", default="", choices=["", "all", "zh", "en"], help="語言；不給就是兩種都做")
    ap.add_argument("--voice", action="append", default=[], help="試聽時多加一個候選聲音（可以重複給）")
    ap.add_argument("--force", action="store_true", help="已經有的試聽檔也重做")
    ap.add_argument("--cards", action="store_true", help="整批：卡片名稱（先做到暫存區 tools/gemini-out/）")
    ap.add_argument("--prompts", action="store_true", help="整批：小熊台詞（先做到暫存區）")
    ap.add_argument("--only", default="", help="整批只做檔名以這個開頭的（例如 shape_、sort_）")
    ap.add_argument("--redo", action="store_true", help="暫存區裡已經有的也重做")
    ap.add_argument("--apply", action="store_true", help="暫存區的檔調成一樣大聲、搬進 web/assets/audio/（會蓋掉同名檔）")
    ap.add_argument("--zh-voice", default=ZH_VOICE, help="中文聲音，預設 %s；平常不要帶" % ZH_VOICE)
    ap.add_argument("--en-voice", default=EN_VOICE, help="英文聲音，預設 %s；平常不要帶" % EN_VOICE)
    ap.add_argument("--pause", type=float, default=PAUSE, help="一個做完等幾秒，預設 %s" % PAUSE)
    a = ap.parse_args()
    globals()["PAUSE"] = a.pause
    if not (a.list_voices or a.trial or a.cards or a.prompts):
        ap.print_help()
        return
    key = load_key()
    if a.list_voices:
        filters = {}
        if a.search:
            filters["search"] = a.search
        if a.language:
            filters["language_code"] = a.language
        if a.region:
            filters["region_code"] = a.region
        list_voices(key, filters)
    if a.trial:
        if not run_trial(key, ["zh", "en"] if a.lang in ("", "all") else [a.lang], a.voice, a.force):
            sys.exit(1)
    if a.cards or a.prompts:
        langs = ["zh", "en"] if a.lang in ("", "all") else [a.lang]
        voices = {"zh": a.zh_voice, "en": a.en_voice}
        items = batch_items(a.cards, a.prompts, langs, a.only.lower())
        if not items:
            sys.exit("清單上沒有符合的。")
        ok = run_batch(key, items, voices, a.redo)
        if a.apply:
            ok = ok and run_apply(items, voices)
        sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
