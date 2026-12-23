// 資料：卡片組（DeckLibrary / CardDeck / CardEntry）、顏色卡的顏色、畫畫的色盤、小熊台詞（PromptLibrary）、
// 紙娃娃（Outfit）、給家長看的小統計（UsageStats）。內容都跟 Unity 那邊同名的類別對得起來。
import { AppSettings, prefs } from './settings.js';
import * as assets from './assets.js';
import { CustomSounds } from './custom.js';

// ---------- 卡片 ----------

export class Card {
    constructor(raw) {
        this.id = raw.id;
        this.name = raw.name;
        this.nameEn = raw.nameEn;
        /** 圖的路徑（沒有是 null）。 */
        this.image = raw.image || null;
        this.voice = raw.voice || null;
        this.voiceEn = raw.voiceEn || null;
        /** 這個東西自己的聲音（狗的汪汪），沒有是 null。 */
        this.sound = raw.sound || null;
    }

    get hasImage() { return !!this.image; }
    get isValid() { return !!this.name; }

    /** 依目前語言的名稱；英文缺的話退回中文。 */
    get localizedName() {
        return AppSettings.isEnglish && this.nameEn ? this.nameEn : this.name;
    }

    /** 內建的名稱語音（依目前語言）；英文沒有就不播（不會退回中文，免得小孩混淆）。 */
    get builtinVoice() {
        return AppSettings.isEnglish ? this.voiceEn : this.voice;
    }

    /** 這張卡的名字要播哪一段：自己錄過的優先（卡片頁的錄音鈕、錄音室），沒錄用內建的。每個畫面都用這個。 */
    get localizedVoice() {
        return CustomSounds.cardVoice(this.id, AppSettings.isEnglish) || this.builtinVoice;
    }
}

function parseColor(hex) {
    const m = /^#?([0-9a-fA-F]{6})$/.exec(hex || '');
    return m ? parseInt(m[1], 16) : 0xFFD166;
}

export class Deck {
    constructor(raw) {
        this.id = raw.id;
        this.name = raw.name;
        this.nameEn = raw.nameEn;
        this.cover = raw.cover || null;
        /** 這組卡片共用的叫聲（卡片自己沒有叫聲時用）。 */
        this.fallbackSound = raw.fallbackSound || null;
        this.themeColor = parseColor(raw.color);
        this.sortOrder = raw.sortOrder || 0;
        this.cards = (raw.cards || []).map(c => new Card(c));
    }

    get localizedName() {
        return AppSettings.isEnglish && this.nameEn ? this.nameEn : this.name;
    }

    /** 有圖的卡片優先：這組有任何一張圖就只給有圖的卡；整組都沒圖時退回純文字卡。 */
    playableCards() {
        const named = this.cards.filter(c => c && c.isValid);
        const withImage = named.filter(c => c.hasImage);
        return withImage.length > 0 ? withImage : named;
    }

    /** 這組是不是還在「沒有任何圖」的預覽狀態。 */
    isArtPending() {
        return !this.cards.some(c => c && c.hasImage);
    }

    /**
     * 這張卡該播的叫聲：自己的，沒有就用整組共用的。
     * 本來沒有叫聲的卡（兔子、每一種水果）家長在錄音室錄了之後，就有自己的了。
     * 回傳的是素材路徑；有沒有被自己錄的蓋掉是播放那一層的事。
     */
    soundFor(card) {
        if (card.sound) return card.sound;
        const key = CustomSounds.cardSoundKey(card.id);
        return CustomSounds.has(key) ? key : this.fallbackSound;
    }
}

let deckCache = null;

export const DeckLibrary = {
    /** 所有可以玩的卡片組，依 sortOrder 排序。 */
    get all() {
        if (deckCache) return deckCache;
        const manifest = assets.getManifest();
        let list = ((manifest && manifest.decks) || []).map(d => new Deck(d)).filter(d => d.playableCards().length > 0);
        // 只要有任何一組已經有圖，就把「整組還沒圖」的組藏起來
        if (list.some(d => !d.isArtPending())) list = list.filter(d => !d.isArtPending());
        list.sort((a, b) => a.sortOrder - b.sortOrder);
        deckCache = list;
        return list;
    },
    find(id) {
        return this.all.find(d => d.id === id) || null;
    },
    invalidate() { deckCache = null; }
};

// ---------- 顏色卡 ----------

const ColorTable = {
    color_red: 0xFF3B30,
    color_orange: 0xFF9500,
    color_yellow: 0xFFD60A,
    color_green: 0x34C759,
    color_blue: 0x0A84FF,
    color_purple: 0xBF5AF2,
    color_pink: 0xFF6FB5,
    color_black: 0x2B2B2B
};

/** 顏色卡的實際顏色：一張顏色卡整張會被這個顏色填滿，不是只放一顆色球。 */
/**
 * 兩個叫聲聽起來是不是同一個。同一個檔當然是；另外卡車跟工程車組用的是內容一模一樣的兩個檔，
 * 同步工具比過內容，寫在清單的 sameSound 裡。
 */
export function sameSound(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    // 其中一個被家長重錄過：內建的那張「內容一樣」的表就不準了，直接比實際會播的是不是同一個檔
    const ra = CustomSounds.resolve(a), rb = CustomSounds.resolve(b);
    if (ra !== a || rb !== b) return ra === rb;
    const table = assets.getManifest().sameSound || {};
    return !!table[a] && table[a] === table[b];
}

export const ColorPalette = {
    /** 是顏色卡就回那個顏色（數字），不是就回 null。 */
    tryGet(cardId) {
        return cardId && Object.prototype.hasOwnProperty.call(ColorTable, cardId) ? ColorTable[cardId] : null;
    },
    /** 深色底上用白字，淺色底上用深字。 */
    isDark(color) {
        const r = ((color >> 16) & 255) / 255, g = ((color >> 8) & 255) / 255, b = (color & 255) / 255;
        return r * 0.299 + g * 0.587 + b * 0.114 < 0.5;
    }
};

/** 畫畫的 24 色（PaintScreen.DefaultPalette）。首頁「畫畫」格上的三顆點也用它。 */
export const PaintPalette = [
    0xFF3B30, 0xC0392B, 0xFF7F50, 0xFF9500, 0xFFC300, 0xFFD60A, 0xC6FF00, 0xA6E22E,
    0x34C759, 0x1E8449, 0x2EC4B6, 0x5AC8FA, 0x0A84FF, 0x3F51B5, 0xBF5AF2, 0x7B1FA2,
    0xE91E63, 0xFF6FB5, 0xFFC1E3, 0xF5DEB3, 0x8D5524, 0x9E9E9E, 0x2B2B2B, 0xFFFFFF
];

// ---------- 小熊台詞 ----------

/** 一句台詞的聲音檔該在的路徑（清單裡還沒有那個檔的時候，錄音室拿它當自己錄的那一份的鑰匙）。 */
export const promptPath = name => 'audio/prompts/' + name.toLowerCase() + '.wav';

// 清單裡沒有這一句的聲音檔、但家長在錄音室自己錄了（同學的名字可以先錄，內建的語音晚點才做）→ 回它該在的路徑，
// 播放那一層（audio.js 的 load）會換成錄的那一份。沒有內建的、也沒錄＝null，照舊被跳過
const lookup = name => {
    const path = assets.prompt(name);
    if (path) return path;
    const guess = promptPath(name);
    return CustomSounds.has(guess) ? guess : null;
};
const said = base => lookup(base + (AppSettings.isEnglish ? '_en' : ''));

/** 吉祥物說的那些話。每一個都是聲音檔的路徑（缺的是 null，會被跳過）。 */
export const Prompts = {
    get whoseSound() { return said('prompt_whose_sound'); }, // 「這是誰的聲音？」
    get correct() { return said('prompt_correct'); },         // 「答對了！」
    get tryAgain() { return said('prompt_try_again'); },      // 「再試試看」
    get allCounted() { return said('prompt_all_counted'); },  // 「全部數完了！」
    get here() { return said('prompt_here'); },               // 「在這裡！」
    get yummy() { return said('prompt_yummy'); },             // 「好吃！」
    get same() { return said('prompt_same'); },               // 「一樣的在哪裡？」
    get comeOn() { return said('prompt_come_on'); },          // 「來玩吧！」
    get done() { return said('prompt_done'); },               // 「拼好了！」
    get full() { return said('prompt_full'); },               // 「我吃飽了！」
    get pretty() { return said('prompt_pretty'); },           // 「好好看！」

    /** 「狗狗在哪裡？」：中文是 名稱→在哪裡，英文是 Where is the→名稱，語序不同。回傳陣列。 */
    whereIs(name) {
        return AppSettings.isEnglish ? [assets.prompt('prompt_where_en'), name] : [name, assets.prompt('prompt_where')];
    },

    /** 1～10 的數字語音（6～10 是 2026-12-23 為了數數到 10 放寬的；聲音檔還沒做的回 null）；超出範圍回 null。 */
    number(n) {
        return n >= 1 && n <= 10 ? said('num_' + n) : null;
    },

    /** 其他照語言分兩個檔的語音：named('outfit_hat')、named('song_twinkle')。 */
    named(base) {
        return said(base);
    },

    /**
     * 不管 App 是哪個語言都用英文那一份（英文課的句子，2026-12-16）：english('listen_feel_thirsty') → listen_feel_thirsty_en。
     * 家長在錄音室錄的 _en 那一份也會用上。台詞清單裡這種句子只有 _en 那一列，所以一句只花一個語音請求。
     */
    english(base) {
        return lookup(base + '_en');
    }
};

// ---------- 紙娃娃 ----------

const outfitListeners = new Set();
// page：換裝頁上放在哪一頁（沒寫就照部位：頭頂的在第一頁、臉和鼻子的在第二頁）。節日的帽子部位也是頭頂，但自己一頁。
const item = (id, slot, centerX, centerY, size, tilt = 0, page = null) =>
    ({ id, slot, center: { x: centerX, y: centerY }, size, tilt, page, labelKey: 'outfit_' + id });

/**
 * 小熊現在戴著什麼。三個部位（'head' 頭頂、'face' 眼睛那一帶、'nose' 鼻子）各戴一樣，存在裝置上，
 * 改了會通知每個畫面的小熊自己去換，所以在換裝頁戴上帽子，回首頁牠還戴著。
 * 沒有「脖子」：think 那張圖的手托在下巴，領結會畫在手的前面。
 */
export const Outfit = {
    // 也是疊的順序的相反：畫的時候先鼻子、再臉、最後頭頂（眼鏡蓋在紅鼻子上面、帽子在最上面）
    SLOTS: ['head', 'face', 'nose'],

    // 位置是照小熊量的（2026-12-11 換成大頭的新小熊，整張表重填過；頭頂、眼睛、鼻子在哪看 mascotrig.js 的 spots）：center 是配件圖的中心在小熊圖（正方形）裡的位置（0～1，原點左下），
    // size 是配件圖的邊長佔小熊圖邊長的比例，tilt 是歪幾度（逆時針為正）。跟 Unity 的 Outfit.All 同一張表。
    all: [
        item('hat', 'head', 0.505, 0.845, 0.25, -8),
        item('crown', 'head', 0.500, 0.845, 0.26),
        item('bow', 'head', 0.620, 0.813, 0.24, -16),
        item('flower', 'head', 0.330, 0.798, 0.20),
        item('glasses', 'face', 0.500, 0.586, 0.43),
        item('sunglasses', 'face', 0.500, 0.584, 0.41),
        // 2026-12-05 加的五樣（圖是 tools/draw-outfits.py 畫的）。新的一律接在後面，前面六樣的順序不動
        item('ears', 'head', 0.500, 0.843, 0.30),
        item('cowboy', 'head', 0.500, 0.813, 0.33),
        item('heartglasses', 'face', 0.500, 0.582, 0.39),
        item('nose', 'nose', 0.500, 0.556, 0.080),
        item('mustache', 'nose', 0.500, 0.526, 0.15),
        // 2026-12-11 節日的六樣（使用者要的；圖也是 tools/draw-outfits.py 畫的）：聖誕節兩樣、萬聖節兩樣、中秋節、過年
        item('santa', 'head', 0.510, 0.835, 0.30, 0, 'holiday'),
        item('antlers', 'head', 0.500, 0.825, 0.34, 0, 'holiday'),
        item('witch', 'head', 0.500, 0.832, 0.31, 0, 'holiday'),
        item('pumpkin', 'head', 0.500, 0.845, 0.27, 0, 'holiday'),
        item('pomelo', 'head', 0.500, 0.820, 0.33, 0, 'holiday'),
        item('newyear', 'head', 0.500, 0.832, 0.33, 0, 'holiday')
    ],

    onChanged(fn) { outfitListeners.add(fn); },
    offChanged(fn) { outfitListeners.delete(fn); },

    _key(slot) { return 'babyapp.outfit.' + slot; },

    indexOf(id) {
        return id ? this.all.findIndex(i => i.id === id) : -1;
    },

    /** 這個部位現在戴的是 all 裡的第幾個；沒戴回 -1。 */
    worn(slot) {
        const index = this.indexOf(prefs.getString(this._key(slot), ''));
        return index >= 0 && this.all[index].slot === slot ? index : -1;
    },

    isWorn(index) {
        return index >= 0 && index < this.all.length && this.worn(this.all[index].slot) === index;
    },

    /** 戴上 all[index]；同一個部位原本戴的會被換掉。 */
    wear(index) {
        if (index < 0 || index >= this.all.length || this.isWorn(index)) return;
        prefs.set(this._key(this.all[index].slot), this.all[index].id);
        for (const fn of [...outfitListeners]) fn();
    },

    takeOff(slot) {
        if (this.worn(slot) < 0) return;
        prefs.remove(this._key(slot));
        for (const fn of [...outfitListeners]) fn();
    },

    /** 配件圖的路徑。 */
    art(index) {
        return assets.art('outfits', 'outfit_' + this.all[index].id);
    }
};

// ---------- 給家長看的小統計 ----------

const DateKey = 'stats.date';
const TodayViewsKey = 'stats.today.views';
const TotalViewsKey = 'stats.total.views';
const RecordingsKey = 'stats.recordings';
const FindCorrectKey = 'stats.find.correct';
const CountRoundsKey = 'stats.count.rounds';
const CardsKey = 'stats.cards'; // id=次數;id=次數

function today() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function rollDay() {
    if (prefs.getString(DateKey, '') === today()) return;
    prefs.set(DateKey, today());
    prefs.set(TodayViewsKey, 0);
}

const bump = key => prefs.set(key, prefs.getInt(key, 0) + 1);

function loadCards() {
    const result = new Map();
    for (const entry of prefs.getString(CardsKey, '').split(';')) {
        const eq = entry.indexOf('=');
        if (eq <= 0) continue;
        const n = parseInt(entry.substring(eq + 1), 10);
        if (!Number.isNaN(n)) result.set(entry.substring(0, eq), n);
    }
    return result;
}

export const UsageStats = {
    get todayViews() { rollDay(); return prefs.getInt(TodayViewsKey, 0); },
    get totalViews() { return prefs.getInt(TotalViewsKey, 0); },
    get recordings() { return prefs.getInt(RecordingsKey, 0); },
    get findCorrect() { return prefs.getInt(FindCorrectKey, 0); },
    get countRounds() { return prefs.getInt(CountRoundsKey, 0); },

    cardViewed(cardId) {
        rollDay();
        bump(TodayViewsKey);
        bump(TotalViewsKey);
        if (!cardId) return;
        const counts = loadCards();
        counts.set(cardId, (counts.get(cardId) || 0) + 1);
        prefs.set(CardsKey, [...counts].map(([k, v]) => k + '=' + v).join(';'));
    },
    recordingMade() { bump(RecordingsKey); },
    findAnsweredCorrectly() { bump(FindCorrectKey); },
    countRoundFinished() { bump(CountRoundsKey); },

    /** 點最多次的卡片代號；還沒有就是 null。 */
    topCardId() {
        let best = null, bestCount = 0;
        for (const [id, n] of loadCards()) {
            if (n > bestCount) { best = id; bestCount = n; }
        }
        return best;
    }
};
