// 三、四年級模組的進度：每個遊戲每一關拿過幾顆星。存在這台裝置（跟設定同一個地方，core/settings.js 的 prefs）。
// 鑰匙 babyapp.g34.progress，內容 { 遊戲: { 關卡編號: { stars, plays, at } } }（at＝第一次過關的時間）；營地那一邊在 babyapp.g34.world。讀不懂的內容當成空的、不改寫，等下一次過關才寫。
// core 整理好共用的存檔之後，換掉這一支裡面的讀寫就好，外面的用法不用變。
import { prefs } from '../../core/settings.js';
import { Store } from '../../core/store.js';
import { mergeBundles, sameBundle, cleanBundle, spotStamp, spotWhere, cleanGarden, cleanHut } from './savemerge.js';
import { emptyGarden, seedCount, plantAt, pullAt } from './garden.js';
import { Sandbox } from './sandbox.js';

// 雲端同步：進度另外抄一份到檔案櫃的 g34/progress.json，core/sync.js 會把它跟家人照片一起同步。
// 這台的進度還是以 localStorage 為準，那個檔只是拿來搬的：別台的檔進來就合併（每關取星星多的，savemerge.js），
// 合併完跟檔不一樣再寫回去，所以兩台各玩各的也不會互相蓋掉。
const FILE = 'g34/progress.json';
const LOOK_AT_KEY = 'babyapp.g34.avatar.at';
let attached = false, writing = null, queued = false;
const listeners = new Set();

const KEY = 'babyapp.g34.progress';
const LOOK_KEY = 'babyapp.g34.avatar';   // 探險隊員的造型（JSON；認不認得由 avatar/wardrobe.js 的 cleanLook 管）
const WORLD_KEY = 'babyapp.g34.world';   // 營地那一邊（擺在哪、圖鑑看過哪些、每天的事、排隊的進度、花、小屋款式），格式見 savemerge.js
const DEVICE_KEY = 'babyapp.g34.device'; // 這台裝置的 id（種子的計數是每台各一份）。只存在這台，不同步、不進備份；清掉瀏覽器資料就會換一個新的，舊的那一份計數留在存檔裡不會重複算
let data = null, world = null;
const recordHooks = [];

// 網址加 ?unlock：每一關都開著（給大人試玩、挑關卡用）；?sandbox（擺設測試模式，sandbox.js）也一樣
const unlockAll = (typeof location !== 'undefined' && new URLSearchParams(location.search).has('unlock')) || Sandbox.on;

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

function loadWorld() {
    if (world) return world;
    let raw = null;
    try { raw = JSON.parse(prefs.getString(WORLD_KEY, 'null')); } catch (e) { raw = null; }
    world = cleanBundle({ world: raw }).world;
    return world;
}
function saveWorld() {
    prefs.set(WORLD_KEY, JSON.stringify(world));
    pushFile();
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

    /**
     * 記一次過關。只留最好的星數。回傳 { best, improved, before, first }：before＝這次之前最好幾顆，first＝第一次過這一關。
     * 同一份也放在 Save.lastRecord（過關面板拿去寫「第一次過」「帶回了什麼」，拿了就清掉）。
     */
    record(game, level, stars) {
        const all = load();
        if (!all[game] || typeof all[game] !== 'object') all[game] = {};
        const before = this.stars(game, level);
        const old = entry(game, level);
        const first = before === 0 && stars > 0;
        all[game][level] = { stars: Math.max(before, stars), plays: ((old && old.plays) | 0) + 1, at: (old && old.at) || (stars > 0 ? Date.now() : 0) };
        prefs.set(KEY, JSON.stringify(all));
        pushFile();
        const rec = { game, level, stars, best: all[game][level].stars, improved: stars > before, before, first };
        this.lastRecord = rec;
        for (const fn of recordHooks.slice()) {          // 過關後要多做的事（送種子、長花…）；出錯不能讓過關壞掉
            try { fn(rec); } catch (e) { console.warn('[G34] 過關後的事出錯', e); }
        }
        return rec;
    },
    /** record 存完之後叫 fn(rec)（rec 就是 record 回的那一份，可以在上面加欄位給過關面板看）。例外會被吃掉（只 console.warn）。回一個取消用的函式。 */
    onRecord(fn) {
        recordHooks.push(fn);
        return () => { const i = recordHooks.indexOf(fn); if (i >= 0) recordHooks.splice(i, 1); };
    },
    lastRecord: null,
    takeRecord() { const r = this.lastRecord; this.lastRecord = null; return r; },

    /** 第一次過這一關是什麼時候（毫秒；0＝不知道或還沒過）。 */
    at(game, level) {
        const e = entry(game, level);
        return e && e.at > 0 ? Number(e.at) : 0;
    },

    // ----- 營地那一邊 -----
    /** 整份（唯讀，別改它）。 */
    world() { return loadWorld(); },
    /** 這件發現在營地的哪裡：{ u, v, at }、{ bag: 1, at }、{ bag: 1, in: 'hut', u, v, at }（小屋裡）或 null（還沒放過）。
     *  要問「在不在背包、在不在地上」一律用 where，不要看 .bag（小屋裡的也帶 bag: 1，那是給舊版程式看的）。 */
    spot(id) { return loadWorld().camp[id] || null; },
    /** 這件在哪：'ground' 地上、'bag' 背包、'hut' 小屋裡、null 還沒放過。只有 'bag' 算在背包裡。 */
    where(id) { return spotWhere(loadWorld().camp[id]); },
    /** 地上加小屋裡一共擺了幾件（背包不算）：GROUND_MAX（80）的上限算的是這個。ids＝只數這幾件（例如營地上擁有的擺設），不給就數整份存檔。 */
    placedCount(ids) {
        const camp = loadWorld().camp;
        let n = 0;
        for (const id of ids || Object.keys(camp)) { const w = spotWhere(camp[id]); if (w === 'ground' || w === 'hut') n++; }
        return n;
    },
    /** opts.auto＝程式自動送的（基本擺設第一次補上）：時間記成 0，合併時永遠輸給任何一台上「人真的動過」的安排（搬過、收過都算）。 */
    placeItem(id, u, v, opts) {
        const w = loadWorld(), old = w.camp[id];
        const at = spotStamp(old, Date.now(), !!(opts && opts.auto));
        w.camp[id] = { u: Math.round(Math.max(0, Math.min(1, u)) * 1000) / 1000, v: Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000, at };
        saveWorld();
    },
    /** 擺進小屋：u、v 是 hutplan.js 的 HUT_YARD 裡的比例。存成 { bag: 1, in: 'hut', u, v, at }（舊版程式讀到會當成在背包）。時間戳規則跟 placeItem 一樣。 */
    placeIndoor(id, u, v, opts) {
        const w = loadWorld(), old = w.camp[id];
        const at = spotStamp(old, Date.now(), !!(opts && opts.auto));
        w.camp[id] = { bag: 1, in: 'hut', u: Math.round(Math.max(0, Math.min(1, u)) * 1000) / 1000, v: Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000, at };
        saveWorld();
    },
    bagItem(id, opts) {
        const w = loadWorld(), old = w.camp[id];
        const at = spotStamp(old, Date.now(), !!(opts && opts.auto));
        w.camp[id] = { bag: 1, at };
        saveWorld();
    },
    // ----- 花（2026-12-27；規則在 garden.js、清理合併在 savemerge.js） -----
    /** 這台裝置的 id（8 個小寫英數字，第一次要用時產生、存在 prefs，不同步）。 */
    deviceId() {
        let id = prefs.getString(DEVICE_KEY, '');
        if (!/^[a-z0-9]{4,16}$/.test(id)) {
            id = '';
            while (id.length < 8) id += Math.floor(Math.random() * 36).toString(36);
            prefs.set(DEVICE_KEY, id);
        }
        return id;
    },
    /** 現在的花（唯讀，別改它）；沒有時是空的一份 { seeds: {}, plots: {}, ext: {} }。 */
    garden() { return loadWorld().garden || emptyGarden(); },
    /** 換成這一份花（會先洗乾淨；洗完什麼都沒有就把這一欄拿掉）。garden.js 的函式回來的新一份用這個存。 */
    setGarden(g) {
        const w = loadWorld(), clean = cleanGarden(g);
        if (clean) w.garden = clean; else delete w.garden;
        saveWorld();
    },
    /** 袋子裡現在有幾顆種子。 */
    seeds() { return seedCount(this.garden()); },
    /** 種一顆：回 { ok, why }（why 看 garden.js 的 plantAt）。成功就存。 */
    plantFlower(slot, kind) {
        const r = plantAt(this.garden(), this.deviceId(), slot, kind, Date.now());
        if (r.ok) this.setGarden(r.garden);
        return { ok: r.ok, why: r.why };
    },
    /** 拔一朵（種子還回袋子）：回 { ok, why }。成功就存。 */
    pullFlower(slot) {
        const r = pullAt(this.garden(), this.deviceId(), slot, Date.now());
        if (r.ok) this.setGarden(r.garden);
        return { ok: r.ok, why: r.why };
    },

    // ----- 小屋的壁紙和地板 -----
    /** { wall, floor }：''＝沒選過（用預設）。認不認得出那個款式是 hutplan 的事。 */
    hutStyle() { const h = loadWorld().hut; return { wall: h ? h.wall : '', floor: h ? h.floor : '' }; },
    /** 換款式（要兩個都給，不要換的就把現在的再給一次）。時間一定比上一筆大，所以這台換的一定贏過同步來的舊款式。 */
    setHutStyle(wall, floor) {
        const w = loadWorld(), old = w.hut;
        const next = cleanHut({ wall, floor, at: Math.max(Date.now(), old ? old.at + 1 : 0) });
        if (next) w.hut = next; else delete w.hut;
        saveWorld();
    },

    seen(id) { return loadWorld().seen.indexOf(id) >= 0; },
    markSeen(id) {
        const w = loadWorld();
        if (w.seen.indexOf(id) >= 0) return;
        w.seen.push(id);
        w.seen.sort();
        saveWorld();
    },
    /** 那一天做過的事 { 哪一件: 參數 }。 */
    day(key) { return loadWorld().days[key] || {}; },
    noteDay(key, kind, param) {
        const w = loadWorld();
        if (!w.days[key]) w.days[key] = {};
        if (kind in w.days[key]) return;
        w.days[key][kind] = String(param === undefined ? '' : param);
        world = cleanBundle({ world: w }).world;
        saveWorld();
    },
    queue(name) { return loadWorld().queue[name] | 0; },
    /** 排隊的進度只會往前：設成 n（比現在小就不動）。 */
    setQueue(name, n) {
        const w = loadWorld();
        if ((w.queue[name] | 0) >= n) return;
        w.queue[name] = n;
        saveWorld();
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
        prefs.set(LOOK_AT_KEY, String(Date.now()));
        pushFile();
    },

    /** 清掉全部進度。 */
    reset() {
        data = {};
        world = null;
        prefs.remove(WORLD_KEY);
        prefs.remove(KEY);
        prefs.remove(LOOK_KEY);
        prefs.remove(LOOK_AT_KEY);
    },

    /** 這台現在的整份進度（同步、匯出用）。 */
    bundle() {
        return cleanBundle({ v: 2, progress: load(), look: this.look(), lookAt: Number(prefs.getString(LOOK_AT_KEY, '0')) || 0, world: loadWorld() });
    },

    /** 把另一份進度合進來（別台同步來的、匯入的）。回 { changed: 這台有沒有變 }。 */
    absorb(other) {
        const mine = this.bundle(), merged = mergeBundles(mine, other);
        const changed = !sameBundle(mine, merged);
        if (changed) {
            data = merged.progress;
            prefs.set(KEY, JSON.stringify(data));
            world = merged.world;
            prefs.set(WORLD_KEY, JSON.stringify(world));
            if (merged.look) { prefs.set(LOOK_KEY, JSON.stringify(merged.look)); prefs.set(LOOK_AT_KEY, String(merged.lookAt)); }
            for (const fn of listeners) { try { fn(); } catch (e) { /* 畫面自己的事 */ } }
        }
        pushFile();
        return { changed };
    },

    /** 進度因為同步或匯入變了就叫 fn()。 */
    onChanged(fn) { listeners.add(fn); },

    /** 開機時叫一次（檔案櫃開好之後）：把檔案櫃裡那一份合進來，之後別台傳來的也會合。 */
    async attach() {
        if (attached || !Store.available || Sandbox.on) return;        // 擺設測試模式：不接檔案櫃（pushFile 就一直不寫），也就不會同步
        attached = true;
        Store.onChanged((name, what, from) => {
            if (name === FILE && what === 'write' && from === 'sync') pullFile();
        });
        await pullFile();
    }
};

async function readFile() {
    try {
        const blob = await Store.read(FILE);
        return blob ? JSON.parse(await blob.text()) : null;
    } catch (e) {
        return null;
    }
}
async function pullFile() {
    const other = await readFile();
    if (other) Save.absorb(other);
    else pushFile();
}
/** 把這台的進度寫進檔案櫃（跟檔裡的一樣就不寫，免得一直觸發上傳）。一次只寫一個，中間又變了就再寫一次。 */
function pushFile() {
    if (!attached || !Store.available) return;
    if (writing) { queued = true; return; }
    writing = (async () => {
        try {
            const mine = Save.bundle(), there = await readFile();
            if (!there && Object.keys(mine.progress).length === 0 && !mine.look && Object.keys(mine.world.camp).length === 0 && Object.keys(mine.world.days).length === 0 && !mine.world.garden && !mine.world.hut) return;
            if (there && sameBundle(mine, there)) return;
            await Store.write(FILE, new Blob([JSON.stringify(mine)], { type: 'application/json' }));
        } catch (e) {
            console.warn('[G34] 進度寫不進檔案櫃', e);
        }
    })().then(() => {
        writing = null;
        if (queued) { queued = false; pushFile(); }
    });
}
