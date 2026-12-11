# 用 Azure AI Speech 的 neural 聲音產生名稱語音與小熊台詞，取代 Windows SAPI。
# 純 Python 標準庫，不裝套件。
#
# **2026-12-11 起 App 的中文、英文都是 Gemini 的聲音（tools/make-voices-gemini.py），這支平常不用了。**
# 整批（--cards／--prompts）會把 App 的聲音蓋回 Azure 的，所以要多帶 --back-to-azure 才會做；試聽、列聲音照舊。
# 下面是它原本的說明，留著給「真的要換回 Azure」的時候看。
#
# **2026-12-09 起這支只管英文**：中文改用 Gemini 的聲音（tools/make-voices-gemini.py，使用者聽了試聽選的），
# 所以 --lang 的預設從「兩種都做」改成只做英文——不然照舊的指令跑一次，中文檔就被曉雨蓋回去、
# 同一句話裡兩種聲音。真的要回到曉雨才帶 --lang zh（那就要整批中文一起重做，不要只做幾個）。
#
# 金鑰放 tools/azure.key（已在 .gitignore，不會進版控）：第一行 KEY 1、第二行區域，例如
#   a1b2c3...（一長串英數字）
#   eastasia
# 沒有這個檔才退回環境變數 AZURE_SPEECH_KEY / AZURE_SPEECH_REGION。
#
#   python tools/make-voices-azure.py --list-voices          列出 zh-TW 有哪些聲音
#   python tools/make-voices-azure.py --trial                 兩個女聲各念幾句到 tools/azure-trial/，先聽
#   python tools/make-voices-azure.py --cards --prompts       整批英文產出到 web/assets/audio/ 底下（會蓋掉同名 .wav）
#   python tools/make-voices-azure.py --prompts --only outfit_   只做檔名以 outfit_ 開頭的（英文）
#
# 產出是 24kHz 16-bit mono WAV，頭尾靜音會剪掉（留 60ms），不會再有 SAPI 那種墊 1.3 秒的事。
# 聲音的預設值：
#   中文 zh-TW-HsiaoYuNeural（曉雨，真正的台灣聲音）、語速 -5%、音高 +12%、沒有情緒風格。**App 現在不用這個了**（見最上面）。
#     2026-11-17 使用者先選了會講台灣腔的大陸聲音（曉曉 cheerful，試聽的 D），聽了之後說想要台灣腔，才換回曉雨。
#   英文 en-US-AnaNeural（Ana，美國小女孩的聲音）、語速 -5%、音高 +0%、沒有情緒風格。App 現在的英文就是這個。
#     2026-12-04 以前是曉曉（zh-CN 的多語聲音包 en-US）＋cheerful 1.5，使用者說拼圖、餵小熊、換裝、兒歌那些感嘆句
#     「發音或語氣怪」，聽了五種試聽（tools/azure-trial/english/）之後選了 Ana。
#   --lang：en（預設）／zh／all。
# 所以平常不用帶 --voice／--rate／--pitch／--style，帶了反而會做出跟其他檔不一樣的聲音。
# zh-TW 的聲音（曉雨、曉臻、雲哲）都沒有情緒風格，硬套 Azure 會回錯；風格只會套在 STYLED_VOICES 列的聲音上。
# 不要風格就 --style none。
#   python tools/make-voices-azure.py --trial-lively        五種「活潑版」各念幾句到 tools/azure-trial/lively/
import argparse, csv, io, json, os, struct, sys, time, urllib.request, urllib.error, wave

# Windows 的 console 預設 cp950，印繁中會變亂碼；sys.exit 的訊息走 stderr，兩個都要設
for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(PROJECT, "tools", "CardManifest.csv")
PROMPTS = os.path.join(PROJECT, "tools", "prompts.csv")
CARD_AUDIO = os.path.join(PROJECT, "web", "assets", "audio", "cards")
PROMPT_AUDIO = os.path.join(PROJECT, "web", "assets", "audio", "prompts")
TRIAL_DIR = os.path.join(PROJECT, "tools", "azure-trial")
KEY_FILE = os.path.join(PROJECT, "tools", "azure.key")
ONLY = ""   # --only 的前綴；空字串＝全部

ZH_VOICES = ["zh-TW-HsiaoChenNeural", "zh-TW-HsiaoYuNeural"]   # --trial 試聽用的兩個台灣聲音
DEFAULT_VOICE = "zh-TW-HsiaoYuNeural"   # App 現在用的中文聲音（曉雨）
# 有情緒風格可以套的聲音；其他聲音帶 style 會被 Azure 拒絕
STYLED_VOICES = {"zh-CN-XiaoxiaoMultilingualNeural", "zh-CN-XiaoyouMultilingualNeural"}
TRIAL_VOICES = ZH_VOICES + ["zh-TW-HsiaoChen:DragonLatestNeural"]   # 曉臻新一代模型，試聽時一起比
EN_VOICE = "en-US-AnaNeural"   # 英文用 Ana（美國小女孩）；更早是曉曉 multilingual＋cheerful、再更早是 en-US-AvaMultilingualNeural
LANG = "en"   # --lang：en／zh／all。中文現在是 make-voices-gemini.py 做的，所以預設只做英文
OUTPUT_FORMAT = "riff-24khz-16bit-mono-pcm"

# 試聽用的句子：三個會露出「墊靜音」問題的短詞、兩句縮短後的台詞
TRIAL_LINES = [
    ("dog", "狗狗"),
    ("apple", "蘋果"),
    ("three", "三"),
    ("where", "在哪裡呀？"),
    ("correct", "答對了！好棒！"),
]


# 「再活潑一點」的候選：(檔名前綴, 聲音, 語速, 音高, 風格, 風格強度)
LIVELY_VARIANTS = [
    ("A_now",              "zh-TW-HsiaoYuNeural",               "-10%", "+0%",  None,       None),
    ("B_yu_high",          "zh-TW-HsiaoYuNeural",               "-5%",  "+12%", None,       None),
    ("C_yu_higher",        "zh-TW-HsiaoYuNeural",               "+0%",  "+20%", None,       None),
    ("D_xiaoxiao_cheerful", "zh-CN-XiaoxiaoMultilingualNeural", "-5%",  "+5%",  "cheerful", "1.5"),
    ("E_xiaoyou_child",    "zh-CN-XiaoyouMultilingualNeural",   "-5%",  "+0%",  "cheerful", "1.5"),
]
LIVELY_LINES = [
    ("dog", "狗狗"),
    ("apple", "蘋果"),
    ("where", "在哪裡呀？"),
    ("correct", "答對了！好棒！"),
    ("yummy", "嗯～好好吃！"),
    ("come_on", "來玩吧！"),
]


def check_value(label, v):
    # 金鑰與區域都是純 ASCII、沒有空白；有中文多半是把提示文字原樣貼進來了
    if not v.isascii() or " " in v:
        sys.exit("%s 的值「%s」看起來不是真的金鑰／區域（有中文或空白）。\n"
                 "到 portal.azure.com 的 Speech 資源 →「金鑰與端點」，把 KEY 1 整串（一長串英數字）貼進來；"
                 "Region 是 eastasia、japaneast 這種小寫英文。" % (label, v[:20]))
    return v


def load_credentials():
    """先讀 tools/azure.key（第一行 KEY、第二行 region），沒有才看環境變數。"""
    if os.path.exists(KEY_FILE):
        with open(KEY_FILE, encoding="utf-8-sig") as f:
            lines = [ln.strip() for ln in f if ln.strip() and not ln.lstrip().startswith("#")]
        if len(lines) < 2:
            sys.exit("%s 要有兩行：第一行 KEY 1、第二行區域（例如 eastasia）。" % KEY_FILE)
        return check_value("azure.key 第一行", lines[0]), check_value("azure.key 第二行", lines[1].lower())
    key = os.environ.get("AZURE_SPEECH_KEY", "").strip()
    region = os.environ.get("AZURE_SPEECH_REGION", "").strip()
    if not key or not region:
        sys.exit("找不到金鑰。建好 Azure 的 Speech 資源後，到「金鑰與端點」頁抄 KEY 1 與區域，\n"
                 "存成 %s（第一行 KEY、第二行區域），或設環境變數 AZURE_SPEECH_KEY / AZURE_SPEECH_REGION。" % KEY_FILE)
    return check_value("AZURE_SPEECH_KEY", key), check_value("AZURE_SPEECH_REGION", region.lower())


def list_voices(key, region):
    # 聲音清單 API 走 <region>.tts.speech.microsoft.com，跟合成同一台主機
    url = "https://%s.tts.speech.microsoft.com/cognitiveservices/voices/list" % region
    req = urllib.request.Request(url, headers={"Ocp-Apim-Subscription-Key": key})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            voices = json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        hint = "金鑰或區域不對（401）。檢查 KEY 1 有沒有抄完整、區域是不是資源所在的那個。" if e.code in (401, 403) else ""
        sys.exit("Azure 回 HTTP %d。%s" % (e.code, hint))
    rows = [v for v in voices if v.get("Locale") == "zh-TW"]
    print("zh-TW 的聲音（%d）：" % len(rows))
    for v in rows:
        print("  %-32s %-7s %s" % (v["ShortName"], v.get("Gender", ""), v.get("LocalName", "")))


def synthesize(key, region, voice, text, rate, pitch, lang, style=None, degree=None):
    body = '<prosody rate="%s" pitch="%s">%s</prosody>' % (rate, pitch, xml_escape(text))
    # 別的語系的 multilingual 聲音要包一層 <lang> 才會用這個語系的口音念（zh-CN 的聲音念 zh-TW）
    if not voice.startswith(lang):
        body = '<lang xml:lang="%s">%s</lang>' % (lang, body)
    if style:
        body = '<mstts:express-as style="%s"%s>%s</mstts:express-as>' % (
            style, ' styledegree="%s"' % degree if degree else "", body)
    ssml = ('<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" '
            'xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="%s">'
            '<voice name="%s">%s</voice></speak>') % (lang, voice, body)
    url = "https://%s.tts.speech.microsoft.com/cognitiveservices/v1" % region
    req = urllib.request.Request(url, data=ssml.encode("utf-8"), method="POST", headers={
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": OUTPUT_FORMAT,
        "User-Agent": "tts-client",
    })
    # 免費層一分鐘只收二十幾個請求，整批做的時候會被 429 擋一下：等久一點再試，不要整批放棄
    for attempt in range(7):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300]
            if e.code == 429 and attempt < 6:
                time.sleep(5 + attempt * 5)
                continue
            sys.exit("Azure 回 HTTP %d：%s" % (e.code, body))


def xml_escape(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def trim_silence(wav_bytes, threshold=300, pad_ms=60):
    """剪掉 16-bit mono WAV 頭尾的靜音。threshold 是 int16 絕對值（300 ≈ 滿刻度 1%）。"""
    with wave.open(io.BytesIO(wav_bytes)) as w:
        params = w.getparams()
        frames = w.readframes(w.getnframes())
    if params.sampwidth != 2 or params.nchannels != 1:
        return wav_bytes  # 不是預期格式就原樣存，不要亂剪
    n = len(frames) // 2
    samples = struct.unpack("<%dh" % n, frames)
    first = next((i for i, s in enumerate(samples) if abs(s) > threshold), None)
    if first is None:
        return wav_bytes
    last = next(i for i in range(n - 1, -1, -1) if abs(samples[i]) > threshold)
    pad = int(params.framerate * pad_ms / 1000)
    a, b = max(0, first - pad), min(n, last + 1 + pad)
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setparams(params)
        w.writeframes(struct.pack("<%dh" % (b - a), *samples[a:b]))
    return out.getvalue()


def write_wav(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
    with wave.open(path) as w:
        return w.getnframes() / w.getframerate()


def run_trial(key, region, rate, pitch):
    print("試聽檔寫到 %s" % TRIAL_DIR)
    for voice in TRIAL_VOICES:
        short = voice.split("-")[2].replace("Neural", "").replace(":", "_")
        for tag, text in TRIAL_LINES:
            try:
                data = trim_silence(synthesize(key, region, voice, text, rate, pitch, "zh-TW"))
            except SystemExit as e:
                print("  %s 做不出來，跳過：%s" % (voice, e))
                break
            path = os.path.join(TRIAL_DIR, "%s_%s.wav" % (short, tag))
            print("  %5.2fs  %-28s %s" % (write_wav(path, data), os.path.basename(path), text))


def run_trial_lively(key, region):
    folder = os.path.join(TRIAL_DIR, "lively")
    print("活潑版試聽檔寫到 %s" % folder)
    for prefix, voice, rate, pitch, style, degree in LIVELY_VARIANTS:
        print("%s：%s rate=%s pitch=%s style=%s" % (prefix, voice, rate, pitch, style or "-"))
        for tag, text in LIVELY_LINES:
            try:
                data = trim_silence(synthesize(key, region, voice, text, rate, pitch, "zh-TW", style, degree))
            except SystemExit as e:
                print("  做不出來，跳過：%s" % e)
                break
            path = os.path.join(folder, "%s_%s.wav" % (prefix, tag))
            print("  %5.2fs  %-34s %s" % (write_wav(path, data), os.path.basename(path), text))


def run_cards(key, region, voice, rate, pitch, en_voice, en_pitch, style=None, degree=None):
    with open(MANIFEST, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    made = 0
    for row in rows:
        if not row["cardId"].startswith(ONLY):
            continue
        base = os.path.join(CARD_AUDIO, row["cardId"].lower())   # 檔名一律小寫，所有卡放同一個資料夾
        for suffix, text, v, lang in (("", row["cardName"], voice, "zh-TW"), ("_en", row["cardNameEn"], en_voice, "en-US")):
            en = lang != "zh-TW"
            if LANG != "all" and (LANG == "en") != en:
                continue
            st = style if v in STYLED_VOICES else None
            data = trim_silence(synthesize(key, region, v, text, rate, en_pitch if en else pitch, lang,
                                           st, degree if st else None))
            secs = write_wav(base + suffix + ".wav", data)
            made += 1
            print("  %5.2fs  %s%s.wav  %s" % (secs, row["cardId"], suffix, text))
    print("卡片名稱：%d 個檔" % made)


def run_prompts(key, region, voice, rate, pitch, en_voice, en_pitch, style=None, degree=None):
    with open(PROMPTS, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    made = 0
    for row in rows:
        if not row["file"].startswith(ONLY):
            continue
        en = row["lang"] == "en"
        if LANG != "all" and (LANG == "en") != en:
            continue
        v = en_voice if en else voice
        st = style if v in STYLED_VOICES else None
        data = trim_silence(synthesize(key, region, v, row["text"], rate,
                                       en_pitch if en else pitch,
                                       "en-US" if en else "zh-TW", st, degree if st else None))
        secs = write_wav(os.path.join(PROMPT_AUDIO, row["file"].lower() + ".wav"), data)
        made += 1
        print("  %5.2fs  %s.wav  %s" % (secs, row["file"], row["text"]))
    print("台詞：%d 個檔" % made)


def main():
    ap = argparse.ArgumentParser(description="用 Azure neural TTS 產生 BabyApp 的語音")
    ap.add_argument("--list-voices", action="store_true")
    ap.add_argument("--trial", action="store_true", help="兩個女聲各念幾句到 tools/azure-trial/")
    ap.add_argument("--cards", action="store_true", help="整批產出卡片名稱（中英）")
    ap.add_argument("--prompts", action="store_true", help="整批產出小熊台詞（中英）")
    ap.add_argument("--voice", default=DEFAULT_VOICE, help="中文聲音，預設 %s" % DEFAULT_VOICE)
    ap.add_argument("--en-voice", default=EN_VOICE, help="英文聲音，預設 %s" % EN_VOICE)
    ap.add_argument("--lang", default="en", choices=["all", "zh", "en"], help="做哪種語言，預設只做英文（中文現在用 make-voices-gemini.py）")
    ap.add_argument("--trial-lively", action="store_true", help="五種「活潑版」各念幾句到 tools/azure-trial/lively/")
    ap.add_argument("--only", default="", help="只做 cardId／檔名以這個開頭的（例如 shape_、prompt_feed），其他不動")
    ap.add_argument("--rate", default="-5%", help='語速，例如 -10%%、slow；預設 -5%%')
    ap.add_argument("--pitch", default="+12%", help='中文的音高，例如 +5%%；預設 +12%%')
    ap.add_argument("--en-pitch", default="+0%", help='英文的音高；預設 +0%%')
    ap.add_argument("--style", default="cheerful", help="情緒風格（cheerful、excited…，none＝不要）；只會套在有風格的聲音上（STYLED_VOICES）")
    ap.add_argument("--style-degree", default="1.5", help="風格強度 0.01～2，預設 1.5")
    ap.add_argument("--back-to-azure", action="store_true", help="App 的聲音現在都是 Gemini 做的；真的要用 Azure 整批蓋回去才帶這個")
    a = ap.parse_args()
    if (a.cards or a.prompts) and not a.back_to_azure:
        sys.exit("App 的中文、英文現在都是 Gemini 的聲音（tools/make-voices-gemini.py）。這支整批做會蓋掉它們；真的要換回 Azure 才加 --back-to-azure，而且要整批一起做。")
    global ONLY, LANG
    ONLY = a.only
    LANG = a.lang
    if not (a.list_voices or a.trial or a.trial_lively or a.cards or a.prompts):
        ap.print_help()
        return 1

    # zh-TW 的聲音沒有情緒風格，硬套 Azure 會回錯；只有 Multilingual 的聲音才套
    style = a.style if a.style and a.style.lower() != "none" else None
    degree = a.style_degree if style else None

    key, region = load_credentials()
    if a.list_voices:
        list_voices(key, region)
    if a.trial:
        run_trial(key, region, a.rate, a.pitch)
    if a.trial_lively:
        run_trial_lively(key, region)
    if a.cards:
        run_cards(key, region, a.voice, a.rate, a.pitch, a.en_voice, a.en_pitch, style, degree)
    if a.prompts:
        run_prompts(key, region, a.voice, a.rate, a.pitch, a.en_voice, a.en_pitch, style, degree)
    if a.cards or a.prompts:
        print("\n接著：把同名的舊 .mp3 刪掉（不然同一個名字會有兩個檔），再跑 python tools/web-manifest.py。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
