// 擺設測試模式（2026-12-30）：網址加 ?sandbox（可以跟別的參數一起用，例如 ?sandbox&draft）。
// 打開之後：每一關、每件衣服都開（跟 ?unlock 一樣）、所有擺設都算拿到了（finds.js 的 ownEverything），
// 這次做的任何事（過關、擺設、種花、換裝、小屋、音名…）都只記在記憶體裡，重新整理就不見；也不同步（boot.js 不開 Sync、不接檔案櫃）。
// 拿掉參數重新整理就回到原本的進度，什麼都沒動過。只看網址，不記在任何地方。
//
// 怎麼擋：這個模組所有存起來的東西（進度、營地、造型、生字、搭橋、音名設定…）都走 core 的 prefs（localStorage），
// 所以在最底層換掉 prefs 那一個物件的讀寫：寫的、刪的放進一張記憶體的表，讀的時候先看那張表、沒有才讀真的。
// 檔案櫃（雲端同步那一份 g34/progress.json）只有 save.js 的 pushFile 會寫，它要 Save.attach() 過才寫，sandbox 時不 attach。
// 這一支要在 boot.js 最先 import（在任何人寫 prefs 之前換好）。純函式的部分（wantSandbox、shadowPrefs）Node 可以直接測。
import { prefs } from '../../core/settings.js';
import { ownEverything } from './finds.js';

/** 網址的 search（'?a&b'）有沒有 sandbox。 */
export function wantSandbox(search) {
    try { return new URLSearchParams(String(search || '')).has('sandbox'); } catch (e) { return false; }
}

/**
 * 把 target（長得像 core 的 prefs：has、getInt、getFloat、getString、set、remove）換成「寫只進記憶體」的版本（就地改那個物件）。
 * log（可以不給）：每擋下一次寫入 log.count++、鍵名加進 log.keys（不重複）。回 { overlay, restore() }。
 */
export function shadowPrefs(target, log) {
    const overlay = new Map();          // 鍵 → 字串；null＝這次刪掉了
    const orig = { has: target.has, getInt: target.getInt, getFloat: target.getFloat, getString: target.getString, set: target.set, remove: target.remove };
    const note = key => {
        if (!log) return;
        log.count = (log.count | 0) + 1;
        if (!log.keys) log.keys = [];
        if (log.keys.indexOf(String(key)) < 0) log.keys.push(String(key));
    };
    const read = key => (overlay.has(key) ? overlay.get(key) : orig.getString.call(target, key, null));
    target.has = key => read(key) !== null;
    target.getString = (key, fallback = '') => { const v = read(key); return v === null ? fallback : v; };
    target.getInt = (key, fallback = 0) => { const v = read(key); const n = v === null ? NaN : parseInt(v, 10); return Number.isNaN(n) ? fallback : n; };
    target.getFloat = (key, fallback = 0) => { const v = read(key); const n = v === null ? NaN : parseFloat(v); return Number.isNaN(n) ? fallback : n; };
    target.set = (key, value) => { overlay.set(key, String(value)); note(key); };
    target.remove = key => { overlay.set(key, null); note(key); };
    return { overlay, restore() { Object.assign(target, orig); overlay.clear(); } };
}

const on = typeof location !== 'undefined' && wantSandbox(location.search);
const writes = { count: 0, keys: [] };
if (on) {
    shadowPrefs(prefs, writes);
    ownEverything(true);
}

export const Sandbox = {
    on,
    /** 擋下來的寫入：{ count, keys }。 */
    writes,
    /** 畫面角落那一張小標籤的字。 */
    label: '測試模式・不會存檔'
};
