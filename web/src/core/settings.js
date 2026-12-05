// 家長可以調的設定，存在這台裝置的瀏覽器裡（localStorage）。對應 Unity 的 AppSettings ＋ PlayerPrefs。
// 改了會通知所有訂閱的人，背景、文字與播音那邊自己去更新。

/** PlayerPrefs 的替身。瀏覽器不給存（無痕模式之類）時退回只存在記憶體裡。 */
export const prefs = (() => {
    const memory = new Map();
    let storage = null;
    try {
        storage = window.localStorage;
        storage.setItem('babyapp.__probe', '1');
        storage.removeItem('babyapp.__probe');
    } catch (e) {
        storage = null;
    }
    const read = key => (storage ? storage.getItem(key) : (memory.has(key) ? memory.get(key) : null));
    return {
        has: key => read(key) !== null,
        getInt(key, fallback = 0) {
            const v = read(key);
            const n = v === null ? NaN : parseInt(v, 10);
            return Number.isNaN(n) ? fallback : n;
        },
        getFloat(key, fallback = 0) {
            const v = read(key);
            const n = v === null ? NaN : parseFloat(v);
            return Number.isNaN(n) ? fallback : n;
        },
        getString(key, fallback = '') {
            const v = read(key);
            return v === null ? fallback : v;
        },
        set(key, value) {
            const text = String(value);
            if (storage) { try { storage.setItem(key, text); return; } catch (e) { /* 存滿了就只留在記憶體 */ } }
            memory.set(key, text);
        },
        remove(key) {
            if (storage) storage.removeItem(key);
            memory.delete(key);
        }
    };
})();

/** 可選的背景色，都是淡粉彩，白邊方塊放上去才會浮出來。第一個是預設。 */
export const Backgrounds = [
    { name: '淡藍', color: 0xBEE7FF },
    { name: '薄荷', color: 0xC9F2D9 },
    { name: '奶油', color: 0xFFF3B0 },
    { name: '櫻花', color: 0xFFD6E7 },
    { name: '薰衣草', color: 0xE3D7FF },
    { name: '夜間', color: 0x2B3A52 } // 睡前用，暗房間裡不刺眼
];

const SfxKey = 'babyapp.sfx';
const VoiceKey = 'babyapp.voice';
const BackgroundKey = 'babyapp.background';
const LanguageKey = 'babyapp.language';
const LabelsKey = 'babyapp.labels';
const AmbientKey = 'babyapp.ambient';
const HelpSeenKey = 'babyapp.help.seen';

const listeners = new Set();

function set(key, value) {
    if (prefs.getInt(key, -2147483648) === value) return;
    prefs.set(key, value);
    for (const fn of [...listeners]) {
        try { fn(); } catch (e) { console.error('[BabyApp] 設定變更的回呼丟出例外', e); }
    }
}

const flag = (key, fallback) => ({
    get: () => prefs.getInt(key, fallback) === 1,
    set: v => set(key, v ? 1 : 0)
});

export const AppSettings = {
    Backgrounds,

    /** 訂閱設定變更；回傳取消訂閱的函式。 */
    onChanged(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    },
    offChanged(fn) { listeners.delete(fn); },

    get sfxEnabled() { return flag(SfxKey, 1).get(); },
    set sfxEnabled(v) { flag(SfxKey, 1).set(v); },

    get voiceEnabled() { return flag(VoiceKey, 1).get(); },
    set voiceEnabled(v) { flag(VoiceKey, 1).set(v); },

    get backgroundIndex() {
        return Math.min(Math.max(prefs.getInt(BackgroundKey, 0), 0), Backgrounds.length - 1);
    },
    set backgroundIndex(v) {
        set(BackgroundKey, Math.min(Math.max(v | 0, 0), Backgrounds.length - 1));
    },
    get backgroundColor() { return Backgrounds[this.backgroundIndex].color; },

    /** false = 中文（預設），true = English。 */
    get isEnglish() { return flag(LanguageKey, 0).get(); },
    set isEnglish(v) { flag(LanguageKey, 0).set(v); },

    /** 格子上要不要顯示文字。預設關：小孩不認字，空間留給圖；家長想對照名稱再打開。 */
    get showLabels() { return flag(LabelsKey, 0).get(); },
    set showLabels(v) { flag(LabelsKey, 0).set(v); },

    /** 會動的背景（飄的色塊、可以點的雲／泡泡／星星、點空白處的漣漪）。預設開。 */
    get ambientEnabled() { return flag(AmbientKey, 1).get(); },
    set ambientEnabled(v) { flag(AmbientKey, 1).set(v); },

    /** 給大人的說明看過了沒（第一次長按齒輪進設定時會先開它一次）。不走 set()：這不是設定，不用通知別人。 */
    get helpSeen() { return prefs.has(HelpSeenKey); },
    markHelpSeen() { prefs.set(HelpSeenKey, 1); }
};
