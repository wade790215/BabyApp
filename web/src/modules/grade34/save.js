// 三、四年級模組的進度：每個遊戲每一關拿過幾顆星。存在這台裝置（跟設定同一個地方，core/settings.js 的 prefs）。
// 鑰匙 babyapp.g34.progress，內容 { 遊戲: { 關卡編號: { stars, plays } } }。讀不懂的內容當成空的、不改寫，等下一次過關才寫。
// core 整理好共用的存檔之後，換掉這一支裡面的讀寫就好，外面的用法不用變。
import { prefs } from '../../core/settings.js';

const KEY = 'babyapp.g34.progress';
const LOOK_KEY = 'babyapp.g34.avatar';   // 探險隊員的造型（JSON；認不認得由 avatar/wardrobe.js 的 cleanLook 管）
let data = null;

// 網址加 ?unlock：每一關都開著（給大人試玩、挑關卡用）
const unlockAll = typeof location !== 'undefined' && new URLSearchParams(location.search).has('unlock');

function load() {
    if (data) return data;
    try {
        data = JSON.parse(prefs.getString(KEY, '{}'));
    } catch (e) {
        data = null;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
    return data;
}

function entry(game, level) {
    const g = load()[game];
    const e = g && g[level];
    return e && typeof e === 'object' ? e : null;
}

export const Save = {
    stars(game, level) {
        const e = entry(game, level);
        const n = e ? e.stars | 0 : 0;
        return n < 0 ? 0 : n > 3 ? 3 : n;
    },

    /** 記一次過關。只留最好的星數。回傳 { best, improved }。 */
    record(game, level, stars) {
        const all = load();
        if (!all[game] || typeof all[game] !== 'object') all[game] = {};
        const before = this.stars(game, level);
        const old = entry(game, level);
        all[game][level] = { stars: Math.max(before, stars), plays: ((old && old.plays) | 0) + 1 };
        prefs.set(KEY, JSON.stringify(all));
        return { best: all[game][level].stars, improved: stars > before };
    },

    /** 這個遊戲一共拿了幾顆星（count＝有幾關）。 */
    total(game, count) {
        let sum = 0;
        for (let i = 0; i < count; i++) sum += this.stars(game, i);
        return sum;
    },

    /** 這一關開了沒：第一關一定開，之後是前一關過了就開（只看有沒有過，不看幾顆星）。 */
    unlocked(game, level) {
        return unlockAll || level === 0 || this.stars(game, level - 1) > 0;
    },

    /** 這個遊戲從第一關起連續過了幾關（換裝的主題裝備看這個解鎖）。?unlock 時當成全過。 */
    cleared(game, count = 99) {
        if (unlockAll) return 99;
        let n = 0;
        while (n < count && this.stars(game, n) > 0) n++;
        return n;
    },

    /** 探險隊員的造型：存的原樣（可能是 null 或舊的格式，用的人自己 cleanLook）。 */
    look() {
        try { return JSON.parse(prefs.getString(LOOK_KEY, 'null')); } catch (e) { return null; }
    },
    setLook(look) {
        prefs.set(LOOK_KEY, JSON.stringify(look));
    },

    /** 清掉全部進度。 */
    reset() {
        data = {};
        prefs.remove(KEY);
        prefs.remove(LOOK_KEY);
    }
};
