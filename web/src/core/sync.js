// 雲端同步（2026-12-14）：家長在設定裡開了之後，這台的家人照片和錄音（檔案櫃的 family/、recordings/、custom/）
// 會加密放到雲端，別台平板輸入同一組家庭代碼就拿得到同一份。不用帳號。
//
// 幾件要記得的事：
//   - 只在 App 開著的時候同步：開機後幾秒、切回前景、存或刪之後幾秒、開著時每十分鐘、重新連上網路。
//   - 上傳之前在這台裝置上加密（synccrypto.js），伺服器只有看不懂的密文，連檔名都看不到。
//   - 同步自己的狀態另外放一個 IndexedDB（babyapp-sync）：代碼、上次看到的清單、每個檔上次跟雲端講好的版本。
//     檔案櫃的版本號只在記憶體裡、每次開機重編，不能拿來用。
//   - 小孩的畫面上不會有任何跟同步有關的東西：不出聲、不叫小熊、不彈東西。出錯只 console.warn，
//     不丟例外、不留沒接住的 Promise（window.__babyapp.errors 不會因為同步多東西）。
//   - 別台傳來的改動只在給大人的畫面上套用（SAFE_SCREENS）：小孩在卡片頁玩到一半，照片被別台刪掉會出錯。
//     上傳隨時都可以。
//   - 「本機的檔不見了」不等於「刪掉了」：只有收到檔案櫃的刪除通知才會把刪除傳出去。
//     所以儲存空間被系統清掉、或整個打不開的時候，不會把雲端清空。
//   - 絕對不自動重建家庭：雲端說這個家庭不在了（別台按了刪除），這台就停在 'gone'。
//
// 一次同步怎麼跑、每種情況做什麼，寫在 docs/specs/2026-12-13-家庭代碼雲端同步.md 的 2.4。
// 後端的 API 在 web/_worker.js（線上）和 tools/web-serve.py（本機的假後端），兩邊要一樣。
import { Store } from './store.js';
import { VoiceService } from './audio.js';
import * as C from './synccrypto.js';

// g34/ 是三、四年級模組的進度（modules/grade34/save.js 寫的一個 JSON 檔）
const FOLDERS = ['family/', 'recordings/', 'custom/', 'g34/'];
const inFolders = name => typeof name === 'string' && FOLDERS.some(folder => name.startsWith(folder))
    && !name.includes('..') && !name.includes('\\');

/**
 * 現在的畫面是這幾個才把別台傳來的改動寫進來。小孩在玩的畫面不動；家人卡和錄音室也不列——
 * 大人正在那裡換照片、錄音，那兩頁也不會自己重畫，等他回到設定或首頁再換。
 */
const SAFE_SCREENS = ['home', 'settings', 'sync', 'help'];

const BOOT_DELAY = 3000;            // 開機後多久跑第一次
const CHANGE_DELAY = 5000;          // 存或刪之後等多久（這段時間又有改動就重新計時）
const FOREGROUND_GAP = 30000;       // 切回前景：跟上一次至少隔這麼久
const INTERVAL = 10 * 60 * 1000;    // 開著的時候多久看一次雲端
const BACKOFF = [30, 60, 120, 300, 900]; // 連不上時隔幾秒再試（最後一個一直用）
const DAY = 24 * 60 * 60 * 1000;
const TOMBSTONE_DAYS = 90;          // 「刪掉了」的紀錄留多久
const QUIET_DAYS = 7;               // 同步成功在這幾天內，首頁才不用提醒交備份
const BATCH_FILES = 20;             // 每傳這麼多個就寫一次清單
const BATCH_MS = 15000;             // 或過了這麼久
const UPLOADS_AT_ONCE = 2;
const MAX_ROUNDS = 3;               // 清單被別台搶先改了，最多重來幾次
const STAGED_MS = 12 * 60 * 60 * 1000; // 傳上去了、清單還沒寫到的檔，這段時間內不用重傳（要比清孤兒的一天短）

const TYPE_BY_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', wav: 'audio/wav', json: 'application/json' };
const guessType = name => TYPE_BY_EXT[name.split('.').pop().toLowerCase()] || 'application/octet-stream';

/** 讓一次同步停下來的原因：'offline' 連不上、'gone' 家庭不在了、'badauth' 憑證不對。 */
class Stop extends Error {
    constructor(kind, detail) {
        super('同步停了：' + kind + (detail ? '（' + detail + '）' : ''));
        this.kind = kind;
    }
}

// ---------- 同步自己的資料（另一個 IndexedDB） ----------

const DB_NAME = 'babyapp-sync';
let dbPromise = null;
/** kv 倉庫的內容：code、deviceId、etag、manifest（上次看到的清單，解開的）、state、lastOk、usage、gcAt。 */
let kv = {};
/**
 * files 倉庫的內容：檔名 → { base: {r,h,vid} 或 {r,del:true}, dirty: 'put'｜'del'｜null, dirtyAt, skip,
 * staged: {h,vid,at} 傳上去了但清單還沒寫到的那一版（中途斷線，下次不用重傳） }。
 */
const files = new Map();

function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
            if (!db.objectStoreNames.contains('files')) db.createObjectStore('files');
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('同步的資料庫打不開'));
        request.onblocked = () => reject(new Error('同步的資料庫被別的分頁佔住'));
    });
    return dbPromise;
}

function tx(storeNames, mode, work) {
    return openDb().then(db => new Promise((resolve, reject) => {
        const t = db.transaction(storeNames, mode);
        let result;
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('同步的資料庫交易被取消'));
        result = work(t);
    }));
}

async function loadState() {
    const out = { kvKeys: null, kvValues: null, fileKeys: null, fileValues: null };
    await tx(['kv', 'files'], 'readonly', t => {
        t.objectStore('kv').getAllKeys().onsuccess = e => { out.kvKeys = e.target.result; };
        t.objectStore('kv').getAll().onsuccess = e => { out.kvValues = e.target.result; };
        t.objectStore('files').getAllKeys().onsuccess = e => { out.fileKeys = e.target.result; };
        t.objectStore('files').getAll().onsuccess = e => { out.fileValues = e.target.result; };
    });
    kv = {};
    files.clear();
    (out.kvKeys || []).forEach((key, i) => { kv[String(key)] = out.kvValues[i]; });
    (out.fileKeys || []).forEach((key, i) => { files.set(String(key), out.fileValues[i]); });
}

function kvSet(values) {
    Object.assign(kv, values);
    return tx('kv', 'readwrite', t => {
        const store = t.objectStore('kv');
        for (const key of Object.keys(values)) {
            if (values[key] === undefined) store.delete(key);
            else store.put(values[key], key);
        }
    });
}

/** 記下（或拿掉）一個檔的同步狀態。 */
function setRec(name, rec) {
    if (rec) files.set(name, rec);
    else files.delete(name);
    return tx('files', 'readwrite', t => {
        if (rec) t.objectStore('files').put(rec, name);
        else t.objectStore('files').delete(name);
    });
}

function wipeState() {
    kv = {};
    files.clear();
    return tx(['kv', 'files'], 'readwrite', t => {
        t.objectStore('kv').clear();
        t.objectStore('files').clear();
    });
}

// ---------- 狀態 ----------

let app = null;
let supported = false;
let started = false;
let keys = null;          // { fid, auth, contentKey, nameKey }；沒開同步是 null
let phase = 'ok';         // 這次開機以來最後一次同步的結果：'ok'、'offline'、'full'
let backend = null;       // 同步的伺服器在不在：null 還沒問過、true、false
let busy = false;
let pending = 0;
let deferred = 0;
let failures = 0;
let lastRunAt = 0;
let timer = null;
let timerAt = 0;
let running = null;
let rerun = false;
let halting = 0;          // 正在換家庭／關掉／刪雲端：這段時間不發一般的請求、不開新的一輪
let aborter = typeof AbortController !== 'undefined' ? new AbortController() : null;
const tags = new Map();   // 檔名 → 雲端的位置代號（算一次就記著）
const watchers = new Set();

/** 只有網址帶 ?debug 才有：記每個請求、假裝斷網。 */
const debugOn = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
const debug = debugOn ? { requests: [], left: null } : null;

function emit() {
    for (const fn of [...watchers]) {
        try { fn(); } catch (e) { console.warn('[BabyApp] 同步的通知出錯', e); }
    }
}

const enabled = () => !!keys && kv.state === 'on';

function publicState() {
    if (!supported) return 'unsupported';
    if (!kv.code) return backend === false ? 'nobackend' : 'off';
    if (kv.state === 'gone') return 'gone';
    if (kv.state === 'badauth' || !keys) return 'badauth';   // 記著的代碼壞了也算（只能關掉重來）
    return phase;
}

function localNames() {
    const names = [];
    for (const folder of FOLDERS) names.push(...Store.names(folder));
    return names;
}

/** 還有幾個檔等著傳（或等著把刪除傳出去）。 */
function countPending() {
    if (!enabled()) return 0;
    let count = 0;
    const seen = new Set();
    for (const [name, rec] of files) {
        if (rec.dirty && !rec.skip) { count++; seen.add(name); }
    }
    for (const name of localNames()) {
        if (seen.has(name)) continue;
        const rec = files.get(name);
        if (rec && rec.skip) continue;
        if (!rec || !rec.base || rec.base.del) count++;
    }
    return count;
}

/** 有沒有傳不上去、先放著的檔（太大）。有的話不能跟大人說「都同步好了，不用備份」。 */
function hasSkipped() {
    for (const rec of files.values()) if (rec.skip) return true;
    return false;
}

function refresh() {
    pending = countPending();
    emit();
}

const safeNow = () => !app || SAFE_SCREENS.includes(app.current);

// ---------- 跟伺服器講話 ----------

const apiBase = () => new URL('api/sync/v1/', document.baseURI);

/**
 * 打一個請求。path 是家庭底下的路徑（'manifest'、'o/…'、''＝家庭本身），或 '/ping' 這種不屬於家庭的。
 * 連不上、伺服器壞了丟 Stop('offline')；憑證不對丟 Stop('badauth')；家庭不在丟 Stop('gone')。
 * 其他狀態碼（200、304、404 沒清單、412、413、507…）交給呼叫的人看。
 * options.force：正在換家庭／關掉／刪雲端（halting）時照樣發——只有那幾個動作自己的請求用。
 */
async function api(method, path, options = {}) {
    if (halting && !options.force) throw new Stop('offline', '同步先停一下');
    const who = options.keys || keys;
    // 「/」開頭的路（ping）不用家庭的金鑰：同步還沒開的時候也要問得到伺服器在不在
    if (!who && !path.startsWith('/')) throw new Stop('offline', '同步沒開');
    const url = path.startsWith('/')
        ? new URL(path.slice(1), apiBase())
        : new URL('f/' + who.fid + (path ? '/' + path : ''), apiBase());
    const headers = Object.assign({}, options.headers || {});
    if (!path.startsWith('/')) headers.Authorization = 'Bearer ' + who.auth;
    let body = options.body;
    if (body && !(body instanceof Uint8Array) && typeof body !== 'string') {
        body = JSON.stringify(body);
        headers['Content-Type'] = 'application/json';
    } else if (body instanceof Uint8Array) {
        headers['Content-Type'] = 'application/octet-stream';
    }
    if (debug) {
        if (debug.left !== null) {
            if (debug.left <= 0) throw new Stop('offline', '測試：假裝斷網');
            debug.left--;
        }
    }
    const logged = debug ? {
        method, url: url.href, headers: Object.assign({}, headers),
        body: body instanceof Uint8Array ? body.slice() : (body || null), status: 0
    } : null;
    if (logged) debug.requests.push(logged);
    let response;
    try {
        const init = { method, headers, body, cache: 'no-store', credentials: 'omit' };
        if (aborter && !options.force) init.signal = aborter.signal;
        response = await fetch(url, init);
    } catch (e) {
        throw new Stop('offline', e && e.message);
    }
    if (logged) logged.status = response.status;
    // 我們的後端每個回應都帶 X-Sync: 1。沒有＝那裡沒有後端（靜態主機對不存在的網址會回首頁那份 HTML、
    // 狀態還是 200），不能把它當成功，也不能把它的 403／404 當成「憑證不對」「家庭不在了」
    if (response.headers.get('X-Sync') !== '1') throw new Stop('offline', '那裡沒有同步的後端');
    if (response.status === 401 || response.status === 403) throw new Stop('badauth');
    if (response.status === 404 && await errorCode(response) === 'no-family') throw new Stop('gone');
    if (response.status >= 500 && response.status !== 507) throw new Stop('offline', '伺服器回 ' + response.status);
    return response;
}

async function errorCode(response) {
    try {
        const data = await response.clone().json();
        return data && typeof data.error === 'string' ? data.error : '';
    } catch (e) {
        return '';
    }
}

const emptyManifest = () => ({ v: 1, gen: 0, at: 0, moved: null, files: {} });
const cloneManifest = manifest => JSON.parse(JSON.stringify(manifest));

/** 拿清單。沒變就用上次記下來的那一份（一個請求、回 304）。回 { manifest, etag }；還沒有清單時 etag 是 null。 */
async function fetchManifest(who = keys, useCache = true) {
    const headers = {};
    const cached = useCache && who === keys && kv.etag && kv.manifest;
    if (cached) headers['If-None-Match'] = kv.etag;
    const response = await api('GET', 'manifest', { headers, keys: who });
    if (response.status === 304 && cached) return { manifest: cloneManifest(kv.manifest), etag: kv.etag };
    if (response.status === 404) {
        // 只有後端明講「這個家庭還沒有清單」才當成空的；別種 404 當成連不上（當成空的會把還沒傳出去的刪除弄丟）
        if (await errorCode(response) !== 'no-manifest') throw new Stop('offline', '清單回 404');
        return { manifest: emptyManifest(), etag: null };
    }
    if (response.status !== 200) throw new Stop('offline', '清單回 ' + response.status);
    // X-Sync-Etag 跟 ETag 是同一個值：中間的代理有時候會動 ETag（改成弱的、拿掉），所以後端多給一份
    const etag = response.headers.get('X-Sync-Etag') || response.headers.get('ETag');
    if (!etag) throw new Stop('offline', '清單沒有帶版本');
    const manifest = await C.openManifest(who, new Uint8Array(await response.arrayBuffer()));
    return { manifest, etag };
}

async function tagOf(name) {
    let tag = tags.get(name);
    if (!tag) {
        tag = await C.tagFor(keys.nameKey, name);
        tags.set(name, tag);
    }
    return tag;
}

async function readBytes(name) {
    const blob = await Store.read(name);
    return blob ? { bytes: new Uint8Array(await blob.arrayBuffer()), type: blob.type || guessType(name) } : null;
}

function forgetSound(name) {
    const path = Store.local(name);
    if (path) VoiceService.forget(path);
}

async function removeObjects(objectKeys) {
    for (let at = 0; at < objectKeys.length; at += 100) {
        const response = await api('POST', 'remove', { body: { keys: objectKeys.slice(at, at + 100) } });
        if (!response.ok) console.warn('[BabyApp] 同步：清舊檔回 ' + response.status);
    }
}

// ---------- 一次同步 ----------

/**
 * 對每一個檔決定要做什麼。回 { pulls: [{ name, entry, stamp }], pushes: [{ name, kind }] }。
 * stamp 是決定的當下這個檔的 dirtyAt：真的要套用時它變了＝這段時間這台又改過，那一筆就不套（見 applyPull）。
 * 只要改本機紀錄、不用上網的（雲端本來就沒有、已經是墓碑）當場做掉。
 * L 本機有沒有、B 上次講好的版本、D 待傳的標記、E 清單那一筆。
 */
async function reconcile(manifest) {
    const names = new Set(localNames());
    for (const name of Object.keys(manifest.files)) if (inFolders(name)) names.add(name);
    for (const name of files.keys()) names.add(name);
    const pulls = [];
    const pushes = [];

    for (const name of names) {
        const L = Store.has(name);
        const rec = files.get(name) || null;
        const B = rec && rec.base ? rec.base : null;
        const E = manifest.files[name] || null;
        const Er = E ? E.r : 0;
        const Br = B ? B.r : 0;
        // 傳不上去的（太大）：等它再變才試著傳；但別台有更新的版本還是要收
        const skipped = !!(rec && rec.skip);
        if (skipped && !(E && Er > Br)) continue;
        const pull = () => pulls.push({ name, entry: E, stamp: rec ? rec.dirtyAt || 0 : 0 });
        let D = rec && rec.dirty ? rec.dirty : null;
        if (D === 'put' && !L) D = null;          // 標了要傳、檔卻不在：當成沒標，照下面「本機不見了」的規則
        else if (D === 'del' && L) D = 'put';

        if (D) {
            if (E && Er > Br) {
                // 兩邊都改了：後寫的贏，一樣就比裝置代號
                const mine = rec.dirtyAt || 0;
                const theirs = E.m || 0;
                const localWins = mine > theirs || (mine === theirs && String(kv.deviceId) > String(E.d || ''));
                if (!localWins) { pull(); continue; }
            }
            if (skipped) continue;
            if (D === 'del') {
                if (!E) await setRec(name, null);                                       // 雲端本來就沒有
                else if (E.del) await setRec(name, { base: { r: Er, del: true } });     // 別台也刪了
                else pushes.push({ name, kind: 'del' });
                continue;
            }
            pushes.push({ name, kind: 'put' });
            continue;
        }

        if (!E) {
            // 清單上沒有：沒同步過的新檔，或那一筆被競爭弄丟了 → 補上；本機也沒有就把紀錄清掉
            if (L) pushes.push({ name, kind: 'put' });
            else if (rec) await setRec(name, null);
            continue;
        }
        if (E.del) {
            if (!B || B.del) {
                // 墓碑刪不掉這台從來沒同步過的檔（加入時才不會誤刪）
                if (L) pushes.push({ name, kind: 'put' });
                else if (B && Br !== Er) await setRec(name, { base: { r: Er, del: true } });
                continue;
            }
            if (Er > Br) { pull(); continue; }                                          // 別台刪了
            if (L) pushes.push({ name, kind: 'put' });                                  // 我們比較新的那一筆被弄丟了
            else await setRec(name, { base: { r: Er, del: true } });
            continue;
        }
        // 清單上是活的
        if (!B) { pull(); continue; }                                                   // 內容一樣的話只會記下版本，不下載
        if (B.del) {
            if (Er > Br) pull();                                                        // 別台又放回來了
            else if (L) pushes.push({ name, kind: 'put' });
            else pushes.push({ name, kind: 'del' });                                    // 我們的墓碑被弄丟了：再寫一次
            continue;
        }
        if (Er > Br) pull();
        else if (Er < Br) { if (L) pushes.push({ name, kind: 'put' }); else pull(); }
        else if (!L) pull();                                                            // 本機不見了：重新下載，不當成刪掉
    }
    return { pulls, pushes };
}

/**
 * 把清單上的一筆套到本機。現在不是給大人的畫面就先排著（deferred），等回到首頁再做。
 * 拉很多檔要一陣子，這段時間這台可能又存了同一個檔（大人剛好重錄）：每次要動手之前看 moved()，
 * 變了就整筆不套、也不記版本——待傳的標記留著，下一輪照「兩邊都改了」重新比，剛錄的那一份比較新就會贏。
 */
async function applyPull(item) {
    const name = item.name;
    const entry = item.entry;
    const moved = () => ((files.get(name) || {}).dirtyAt || 0) !== (item.stamp || 0);
    const settle = base => {
        if (moved()) return Promise.resolve();
        const rec = Object.assign({}, files.get(name) || {});
        rec.base = base;
        rec.dirty = null;
        rec.dirtyAt = 0;
        delete rec.skip;
        delete rec.staged;
        return setRec(name, rec);
    };

    if (entry.del) {
        if (Store.has(name)) {
            if (!safeNow()) { deferred++; return; }
            if (moved()) return;
            forgetSound(name);
            await Store.remove(name, { from: 'sync' });
        }
        await settle({ r: entry.r, del: true });
        return;
    }

    if (Store.has(name)) {
        const local = await readBytes(name);
        if (local && await C.sha256Hex(local.bytes) === entry.h) {
            await settle({ r: entry.r, h: entry.h, vid: entry.vid });   // 內容本來就一樣
            return;
        }
    }
    if (!safeNow()) { deferred++; return; }

    const tag = await tagOf(name);
    const response = await api('GET', 'o/' + tag + '/' + entry.vid);
    if (response.status !== 200) {
        console.warn('[BabyApp] 同步：清單上有、雲端卻拿不到的檔（回 ' + response.status + '），下次再試');
        return;
    }
    let opened;
    try {
        opened = await C.openObject(keys, tag, entry.vid, new Uint8Array(await response.arrayBuffer()));
    } catch (e) {
        console.warn('[BabyApp] 同步：有一個檔解不開，跳過', e && e.message);
        return;
    }
    if (opened.name !== name || opened.hash !== entry.h) {
        console.warn('[BabyApp] 同步：有一個檔跟清單對不上，跳過');
        return;
    }
    if (!safeNow()) { deferred++; return; }
    if (moved()) return;
    forgetSound(name);
    await Store.write(name, new Blob([opened.bytes], { type: opened.type || entry.t || guessType(name) }), { from: 'sync' });
    await settle({ r: entry.r, h: entry.h, vid: entry.vid });
}

/**
 * 準備把一個檔的改動寫進清單：要上傳的先上傳。回要寫進清單的那一筆，不用寫（或這次傳不了）回 null。
 * session.uploaded 記著這一輪已經傳過的（清單被搶先改、整輪重來時不用再傳一次）。
 */
async function preparePush(push, manifest, session) {
    const name = push.name;
    const rec = files.get(name) || {};
    const E = manifest.files[name] || null;
    const r = Math.max(E ? E.r : 0, rec.base ? rec.base.r : 0) + 1;
    const stamp = rec.dirtyAt || 0;
    const m = stamp || Date.now();
    const oldVid = E && !E.del ? E.vid : null;

    if (push.kind === 'del') return { name, stamp, oldVid, entry: { r, del: true, m, d: kv.deviceId } };

    const local = await readBytes(name);
    if (!local) return null;
    const hash = await C.sha256Hex(local.bytes);
    if (E && !E.del && E.h === hash) {
        // 雲端已經是同樣的內容：只記下版本（算雜湊的這段時間檔又變了的話，留著下次再看）
        const now = files.get(name) || {};
        if ((now.dirtyAt || 0) === stamp) await setRec(name, { base: { r: E.r, h: E.h, vid: E.vid } });
        return null;
    }
    let done = session.uploaded.get(name);
    if ((!done || done.hash !== hash) && rec.staged && rec.staged.h === hash && Date.now() - rec.staged.at < STAGED_MS) {
        // 上次傳到一半斷線：這一版已經在雲端了，不用再傳
        done = { hash, vid: rec.staged.vid, size: local.bytes.length, type: local.type };
        session.uploaded.set(name, done);
    }
    if (!done || done.hash !== hash) {
        if (session.full) return null;
        const tag = await tagOf(name);
        const vid = C.newVid();
        const { sealed } = await C.sealObject(keys, tag, vid, {
            name, type: local.type, bytes: local.bytes, mtime: m, device: kv.deviceId
        });
        const response = await api('PUT', 'o/' + tag + '/' + vid, { body: sealed });
        if (response.status === 507) { session.full = true; return null; }
        if (response.status === 413) {
            // 傳的這段時間檔又變了就不標（那是另一個內容，下一輪再試）
            const latest = files.get(name) || {};
            if ((latest.dirtyAt || 0) === stamp) await setRec(name, Object.assign({}, latest, { skip: 'too-big' }));
            console.warn('[BabyApp] 同步：有一個檔太大，傳不上去');
            return null;
        }
        if (!response.ok) throw new Stop('offline', '上傳回 ' + response.status);
        try {
            const info = await response.json();
            if (info && typeof info.used === 'number') session.usage = { used: info.used, limit: info.limit, at: Date.now() };
        } catch (e) { /* 用量只是顯示用的 */ }
        done = { hash, vid, size: local.bytes.length, type: local.type };
        session.uploaded.set(name, done);
        await setRec(name, Object.assign({}, files.get(name) || {}, { staged: { h: hash, vid, at: Date.now() } }));
    }
    return {
        name, stamp, oldVid,
        entry: { r, vid: done.vid, h: hash, s: done.size, t: done.type, m, d: kv.deviceId }
    };
}

/** 清單寫好之後：記下每個檔講好的版本、清掉待傳的標記（傳的時候又變了的留著）。 */
async function commit(batch) {
    for (const item of batch) {
        const rec = Object.assign({}, files.get(item.name) || {});
        rec.base = item.entry.del ? { r: item.entry.r, del: true } : { r: item.entry.r, h: item.entry.h, vid: item.entry.vid };
        delete rec.staged;
        if ((rec.dirtyAt || 0) === item.stamp) {
            rec.dirty = null;
            rec.dirtyAt = 0;
        }
        await setRec(item.name, rec);
    }
}

async function collectGarbage(manifest, force) {
    if (!force && Date.now() - (kv.gcAt || 0) < DAY) return;
    const live = new Set();
    for (const name of Object.keys(manifest.files)) {
        const entry = manifest.files[name];
        if (!entry.del && inFolders(name)) live.add(await tagOf(name) + '/' + entry.vid);
    }
    const orphans = [];
    let freed = 0;
    let usage = null;
    let cursor = '';
    for (let page = 0; page < 100; page++) {
        const response = await api('GET', 'list' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''));
        if (!response.ok) return;
        const data = await response.json();
        // 用伺服器的時鐘比（平板的日期被調快的話，會把別台剛傳上去的當成很舊的）
        const now = typeof data.now === 'number' ? data.now : Date.now();
        for (const object of data.objects || []) {
            // 放超過一天、清單又沒用到的才清：剛傳上去、清單還沒寫的不能動
            if (!live.has(object.key) && now - object.uploaded > DAY) {
                orphans.push(object.key);
                freed += object.size || 0;
            }
        }
        if (typeof data.used === 'number') usage = { used: data.used, limit: data.limit, at: Date.now() };
        if (!data.truncated || !data.cursor) break;
        cursor = data.cursor;
    }
    if (orphans.length) await removeObjects(orphans);
    if (usage) usage.used = Math.max(0, usage.used - freed);
    await kvSet(usage ? { gcAt: Date.now(), usage } : { gcAt: Date.now() });
}

/** 跑一輪。回 'done'，或 'retry'（清單被別台搶先改了，整輪重來）。 */
async function round(session) {
    let { manifest, etag } = await fetchManifest();
    await kvSet({ etag, manifest });
    const plan = await reconcile(manifest);

    // 先拉後推
    deferred = 0;
    for (const item of plan.pulls) await applyPull(item);

    const pushes = plan.pushes;
    for (let at = 0; at < pushes.length;) {
        const batchStart = Date.now();
        const batch = [];
        while (at < pushes.length && batch.length < BATCH_FILES && Date.now() - batchStart < BATCH_MS) {
            const group = pushes.slice(at, at + UPLOADS_AT_ONCE);
            at += group.length;
            // 同時傳的幾個都等到有結果才往下：其中一個斷線就馬上丟出去的話，另一個還在路上，
            // 這一輪收掉之後它才傳完，下一輪不知道就會再傳一次
            const settled = await Promise.all(group.map(push =>
                preparePush(push, manifest, session).then(item => ({ item }), error => ({ error }))));
            const failed = settled.find(result => result.error);
            if (failed) throw failed.error;
            for (const result of settled) if (result.item) batch.push(result.item);
        }
        if (session.usage) await kvSet({ usage: session.usage });
        if (batch.length === 0) continue;

        const next = cloneManifest(manifest);
        for (const item of batch) next.files[item.name] = item.entry;
        const cutoff = Date.now() - TOMBSTONE_DAYS * DAY;
        for (const name of Object.keys(next.files)) {
            if (next.files[name].del && (next.files[name].m || 0) < cutoff) delete next.files[name];
        }
        next.v = 1;
        next.gen = (manifest.gen || 0) + 1;
        next.at = Date.now();
        const response = await api('PUT', 'manifest', {
            headers: etag ? { 'If-Match': etag } : { 'If-None-Match': '*' },
            body: await C.sealManifest(keys, next)
        });
        if (response.status === 412) return 'retry';
        if (!response.ok) throw new Stop('offline', '寫清單回 ' + response.status);
        etag = (await response.json()).etag || response.headers.get('X-Sync-Etag') || response.headers.get('ETag');
        if (!etag) throw new Stop('offline', '寫完清單沒有拿到版本');
        manifest = next;
        await kvSet({ etag, manifest });
        await commit(batch);
        refresh();

        // 被換下來的舊版本、刪掉的檔，清單寫好了才刪（中途斷線只會多出沒人用的，不會有清單指到不存在的）
        const stale = [];
        for (const item of batch) {
            if (item.oldVid && item.oldVid !== item.entry.vid) stale.push(await tagOf(item.name) + '/' + item.oldVid);
        }
        if (stale.length) await removeObjects(stale);

        // 寫完再看一次：不是 304 就是剛好被別台蓋掉了，重來（合併是照版本比大小，重做幾次結果都一樣）
        const confirm = await api('GET', 'manifest', { headers: { 'If-None-Match': etag } });
        if (confirm.status !== 304) return 'retry';
    }

    await collectGarbage(manifest, false);
    return 'done';
}

async function runOnce() {
    if (!enabled()) return publicState();
    busy = true;
    lastRunAt = Date.now();
    emit();
    const session = { uploaded: new Map(), full: false, usage: null };
    try {
        let outcome = 'retry';
        for (let i = 0; i < MAX_ROUNDS && outcome === 'retry'; i++) outcome = await round(session);
        if (outcome === 'retry') throw new Stop('offline', '清單一直被搶先改');
        phase = session.full ? 'full' : 'ok';
        failures = 0;
        await kvSet({ lastOk: Date.now() });
    } catch (e) {
        if (e instanceof Stop && (e.kind === 'gone' || e.kind === 'badauth')) {
            // 家庭不在了（別台按了刪除）或憑證不對：停，不自己重試，更不會重建
            try { await kvSet({ state: e.kind }); } catch (inner) { kv.state = e.kind; }
        } else {
            if (!(e instanceof Stop)) console.warn('[BabyApp] 同步出錯', e);
            phase = 'offline';
            failures++;
            schedule(BACKOFF[Math.min(failures, BACKOFF.length) - 1] * 1000);
        }
    } finally {
        busy = false;
        refresh();
    }
    return publicState();
}

function run() {
    if (halting) return Promise.resolve(publicState());
    if (running) {
        rerun = true;   // 跑到一半又有人叫：跑完再跑一次，才看得到剛剛的改動
        return running;
    }
    running = (async () => {
        let result;
        do {
            rerun = false;
            result = await runOnce();
        } while (rerun && !halting && (result === 'ok' || result === 'full'));
        return result;
    })().then(result => { running = null; return result; }, e => {
        running = null;
        console.warn('[BabyApp] 同步出錯', e);
        return publicState();
    });
    return running;
}

/** 過 ms 毫秒之後跑一次。已經排了更早的就不動；restart 是 true 的話重新計時（存檔之後用）。 */
function schedule(ms, restart = false) {
    if (!enabled()) return;
    const at = Date.now() + ms;
    if (timer && !restart && timerAt <= at) return;
    if (timer) clearTimeout(timer);
    timerAt = at;
    timer = setTimeout(() => {
        timer = null;
        run();
    }, ms);
}

function stopTimers() {
    if (timer) clearTimeout(timer);
    timer = null;
}

// ---------- 開、關 ----------

/**
 * 換家庭、關掉、刪雲端之前先叫：停計時器、把正在路上的請求斷掉、等正在跑的那一輪收掉。
 * 不這樣的話，舊的那一輪會拿著新的金鑰繼續跑，把舊家庭的紀錄寫進剛清空的狀態裡。
 * 一定要配一個 resume()（放 finally）。
 */
async function halt() {
    halting++;
    stopTimers();
    if (aborter) aborter.abort();
    if (running) {
        try { await running; } catch (e) { /* 那一輪自己會記 */ }
    }
    stopTimers();
}

function resume() {
    halting = Math.max(0, halting - 1);
    if (!halting && typeof AbortController !== 'undefined') aborter = new AbortController();
}

/** 忘掉代碼和同步自己記的東西（照片和錄音不動）。要在 halt() 裡面叫。 */
async function forget() {
    keys = null;
    tags.clear();
    phase = 'ok';
    deferred = 0;
    failures = 0;
    await wipeState();
}

async function adopt(chars, newKeys) {
    await halt();
    try {
        const deviceId = C.hex(C.randomBytes(8));
        await wipeState();
        keys = newKeys;
        tags.clear();
        await kvSet({ code: chars, deviceId, state: 'on' });
        phase = 'ok';
        failures = 0;
        deferred = 0;
        backend = true;
    } finally {
        resume();
    }
    refresh();
}

async function turnOff() {
    await halt();
    try {
        await forget();
    } finally {
        resume();
    }
    refresh();
}

/** 把「做不到」變成 { ok: false, error }，不往外丟（畫面只要看 error 是哪一種）。 */
async function attempt(work) {
    try {
        return await work();
    } catch (e) {
        if (e instanceof Stop) return { ok: false, error: e.kind === 'gone' ? 'no-family' : e.kind };
        console.warn('[BabyApp] 同步出錯', e);
        return { ok: false, error: 'failed' };
    }
}

export const Sync = {
    /**
     * 開機時叫一次（main.js）。讀回上次的狀態；開著的話過幾秒跑第一次。
     * 之後檔案櫃有存有刪、切回前景、重新連上網路、每十分鐘，都會自己同步。
     */
    async start(theApp) {
        if (started) return;
        started = true;
        app = theApp || null;
        supported = typeof window !== 'undefined' && window.isSecureContext === true
            && !!(globalThis.crypto && globalThis.crypto.subtle)
            && typeof indexedDB !== 'undefined' && Store.available;
        if (!supported) { emit(); return; }
        try {
            await loadState();
            if (kv.code) {
                const parsed = await C.parseCode(kv.code);
                if (parsed.ok) keys = await C.deriveKeys(parsed.bytes);
            }
        } catch (e) {
            console.warn('[BabyApp] 同步的狀態讀不回來，這次不同步：', e && e.message ? e.message : e);
            supported = false;
            emit();
            return;
        }

        Store.onChanged((name, what, from) => {
            if (from === 'sync' || !enabled() || !inFolders(name)) return;
            const rec = Object.assign({}, files.get(name) || {});
            rec.dirty = what === 'write' ? 'put' : 'del';
            rec.dirtyAt = Date.now();
            delete rec.skip;
            setRec(name, rec).catch(e => console.warn('[BabyApp] 同步：待傳的標記存不進去', e));
            refresh();
            schedule(CHANGE_DELAY, true);
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && enabled() && Date.now() - lastRunAt > FOREGROUND_GAP) run();
        });
        window.addEventListener('online', () => { if (enabled()) run(); });
        setInterval(() => {
            if (enabled() && !busy && document.visibilityState === 'visible') run();
        }, INTERVAL);
        if (app && app.onScreenChanged) {
            app.onScreenChanged(() => { if (deferred > 0 && safeNow()) schedule(800); });
        }

        refresh();
        schedule(BOOT_DELAY);
    },

    /** 現在的狀態：'off'、'ok'、'offline'、'full'、'gone'、'badauth'、'unsupported'、'nobackend'。 */
    get state() { return publicState(); },
    /** 同步開著沒有（'gone'、'badauth' 也算開著：這台還記著代碼，只是停了）。 */
    get on() { return !!kv.code; },
    get pending() { return pending; },
    /** 別台傳來、排著還沒寫進來的有幾個（小孩在玩的時候先不動）。 */
    get deferred() { return deferred; },
    get busy() { return busy; },
    get lastOk() { return kv.lastOk || 0; },
    /** 雲端用了多少：{ used, limit, at }（位元組），還不知道是 null。 */
    get usage() { return kv.usage || null; },
    get etag() { return kv.etag || null; },
    /** 這台記著的家庭代碼（26 個字，沒分組）；沒開是 null。「看代碼」用。 */
    get code() { return kv.code || null; },
    /** 首頁用：同步好好的（開著、沒有待傳、最近成功過），就不用提醒大人交 zip 備份。 */
    get quiet() {
        return enabled() && phase === 'ok' && pending === 0 && !hasSkipped()
            && Date.now() - (kv.lastOk || 0) < QUIET_DAYS * DAY;
    },

    /** 狀態、待傳數量一變就叫 fn()。 */
    onChanged(fn) { watchers.add(fn); },
    offChanged(fn) { watchers.delete(fn); },

    /** 把顯示用的工具交給畫面，畫面就不用自己 import 加密那一支。 */
    groupCode: C.groupCode,
    cleanCode: C.cleanCode,
    parseCode: C.parseCode,
    ALPHABET: C.ALPHABET,
    CODE_LENGTH: C.CODE_LENGTH,
    CODE_GROUPS: C.CODE_GROUPS,

    /** 現在同步一次。回最後的狀態。不會丟例外。 */
    run,

    /** 問一下同步的伺服器在不在（同步頁打開時叫）。回 true／false。 */
    async probe() {
        if (!supported) return false;
        try {
            const response = await api('GET', '/ping', { force: true });
            const data = response.ok ? await response.json() : null;
            backend = !!(data && data.ok === true);
        } catch (e) {
            backend = false;
        }
        emit();
        return backend;
    },

    /** 產生一組新的代碼給大人抄（還沒建家庭、什麼都還沒存）。回 26 個字。 */
    async draft() {
        return C.formatCode(C.generateCode());
    },

    /**
     * 開啟同步（第一台）。chars 是 draft() 給的那一組；沒給就當場產生。
     * 回 { ok: true, code } 或 { ok: false, error }：'unsupported'、'offline'、'too-many'（今天開太多）、
     * 'no-room'（名額滿了）、'exists'。成功之後在背景開始上傳這台的檔。
     */
    enable(chars) {
        return attempt(async () => {
            if (!supported) return { ok: false, error: 'unsupported' };
            if (kv.code) return { ok: false, error: 'already-on' };
            const code = chars ? C.cleanCode(chars) : await C.formatCode(C.generateCode());
            const parsed = await C.parseCode(code);
            if (!parsed.ok) return { ok: false, error: parsed.error };
            const newKeys = await C.deriveKeys(parsed.bytes);
            let response;
            try {
                response = await api('POST', '', { keys: newKeys });
            } catch (e) {
                // 家庭還不在的時候，伺服器對「建立」以外的請求才會說 no-family；這裡出現就是後端不對勁
                if (e instanceof Stop && e.kind === 'badauth') return { ok: false, error: 'exists' };
                throw e;
            }
            if (response.status === 409) return { ok: false, error: 'exists' };
            if (response.status === 429) return { ok: false, error: 'too-many' };
            if (response.status === 507) return { ok: false, error: 'no-room' };
            if (!response.ok) return { ok: false, error: 'offline' };
            await adopt(parsed.chars, newKeys);
            run();
            return { ok: true, code: parsed.chars };
        });
    },

    /**
     * 加入之前先看一下會發生什麼（不會改任何東西，也絕對不會建家庭）。
     * 回 { ok: true, cloud 雲端幾個檔, local 這台幾個, differ 兩邊都有但內容不一樣的, upload 只有這台有的 }，
     * 或 { ok: false, error }：'length'／'badchar'／'typo'（代碼打錯）、'no-family'（沒有這組代碼）、'offline'。
     */
    preview(code) {
        return attempt(async () => {
            if (!supported) return { ok: false, error: 'unsupported' };
            const parsed = await C.parseCode(code);
            if (!parsed.ok) return { ok: false, error: parsed.error };
            const theirKeys = await C.deriveKeys(parsed.bytes);
            let fetched;
            try {
                fetched = await fetchManifest(theirKeys, false);
            } catch (e) {
                if (e instanceof Stop && e.kind === 'badauth') return { ok: false, error: 'no-family' };
                throw e;
            }
            const cloud = Object.keys(fetched.manifest.files).filter(name => inFolders(name) && !fetched.manifest.files[name].del);
            const local = localNames();
            let differ = 0;
            let upload = 0;
            for (const name of local) {
                const entry = fetched.manifest.files[name];
                if (!entry || entry.del) { upload++; continue; }
                const mine = await readBytes(name);
                if (mine && await C.sha256Hex(mine.bytes) !== entry.h) differ++;
            }
            return { ok: true, cloud: cloud.length, local: local.length, differ, upload };
        });
    },

    /**
     * 用別台的代碼加入。兩邊同名、內容不一樣的用雲端那一份；只有這台有的傳上去。
     * 回 { ok: true, state } 或 { ok: false, error }（同 preview）。等第一次同步跑完才回來。
     */
    join(code) {
        return attempt(async () => {
            if (!supported) return { ok: false, error: 'unsupported' };
            if (kv.code) return { ok: false, error: 'already-on' };
            const parsed = await C.parseCode(code);
            if (!parsed.ok) return { ok: false, error: parsed.error };
            const theirKeys = await C.deriveKeys(parsed.bytes);
            try {
                await fetchManifest(theirKeys, false);   // 家庭不在會丟 'gone'：這條路不建家庭
            } catch (e) {
                if (e instanceof Stop && e.kind === 'badauth') return { ok: false, error: 'no-family' };
                throw e;
            }
            await adopt(parsed.chars, theirKeys);
            return { ok: true, state: await run() };
        });
    },

    /** 關掉這台的同步：只忘掉代碼和同步的狀態，照片和錄音留著，雲端也不動。 */
    disable() {
        return attempt(async () => {
            await turnOff();
            return { ok: true };
        });
    },

    /** 把雲端上這個家庭的東西全部刪掉，然後關掉這台的同步。每台平板上的照片和錄音都留著。 */
    deleteCloud() {
        return attempt(async () => {
            if (!keys) return { ok: false, error: 'off' };
            // 先把這台正在跑的同步停掉：邊刪邊傳的話，會有檔在「刪完之後」才寫進去
            await halt();
            let removed = 0;
            let finished = false;
            try {
                for (let i = 0; i < 200 && !finished; i++) {
                    let response;
                    try {
                        response = await api('DELETE', '', { headers: { 'X-Confirm': 'delete-family' }, force: true });
                    } catch (e) {
                        if (e instanceof Stop && e.kind === 'gone') { finished = true; break; }   // 已經不在了
                        throw e;
                    }
                    if (!response.ok) return { ok: false, error: 'offline' };
                    const data = await response.json();
                    removed += data.removed || 0;
                    if (data.done) finished = true;
                }
                if (!finished) return { ok: false, error: 'offline' };
                await forget();
                return { ok: true, removed };
            } finally {
                resume();
                refresh();
                if (enabled()) schedule(BOOT_DELAY);   // 沒刪成：同步照舊
            }
        });
    },

    /**
     * 檢查雲端那一份是不是完整：清單上每一筆活的都拿得到、解得開、內容對。
     * 回 { ok, problems: [...], files 幾筆, orphans 清單沒用到的物件幾個 }。會把每個檔下載一次，只給除錯和驗收用。
     */
    audit() {
        return attempt(async () => {
            if (!enabled()) return { ok: false, error: 'off', problems: ['同步沒開'] };
            const problems = [];
            const { manifest } = await fetchManifest(keys, false);
            const present = new Map();
            let cursor = '';
            for (let page = 0; page < 100; page++) {
                const response = await api('GET', 'list' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''));
                if (!response.ok) { problems.push('列不出雲端的檔（回 ' + response.status + '）'); break; }
                const data = await response.json();
                for (const object of data.objects || []) present.set(object.key, object);
                if (!data.truncated || !data.cursor) break;
                cursor = data.cursor;
            }
            const live = new Set();
            let count = 0;
            for (const name of Object.keys(manifest.files)) {
                const entry = manifest.files[name];
                if (entry.del) continue;
                count++;
                const tag = await tagOf(name);
                const key = tag + '/' + entry.vid;
                live.add(key);
                if (!present.has(key)) { problems.push(name + '：清單上有、雲端沒有'); continue; }
                const response = await api('GET', 'o/' + key);
                if (response.status !== 200) { problems.push(name + '：拿不到（回 ' + response.status + '）'); continue; }
                try {
                    const opened = await C.openObject(keys, tag, entry.vid, new Uint8Array(await response.arrayBuffer()));
                    if (opened.name !== name) problems.push(name + '：裡面的檔名不對');
                    else if (opened.hash !== entry.h) problems.push(name + '：內容跟清單記的不一樣');
                } catch (e) {
                    problems.push(name + '：解不開');
                }
            }
            let orphans = 0;
            for (const key of present.keys()) if (!live.has(key)) orphans++;
            return { ok: problems.length === 0, problems, files: count, orphans };
        });
    }
};

if (debug) {
    Sync.debug = {
        /** 每個請求：{ method, url, headers, body }。 */
        requests: debug.requests,
        /** 再過 n 個請求之後假裝斷網；breakAfter(null) 恢復。 */
        breakAfter(n) { debug.left = n === null || n === undefined ? null : n; },
        /** { code, fid }。原始金鑰不放這裡。 */
        keys() { return { code: kv.code || null, fid: keys ? keys.fid : null }; },
        /** 看同步自己記的東西（複本）。 */
        state() { return { kv: JSON.parse(JSON.stringify(kv)), files: [...files.entries()].map(([name, rec]) => [name, Object.assign({}, rec)]) }; },
        /** 改同步自己記的一個值（測試「很久沒清孤兒」「很久沒同步成功」用）。 */
        set(values) { return kvSet(values).then(() => { refresh(); }); },
        /** 馬上清一次孤兒（不看隔了多久）。 */
        async gc() {
            const { manifest } = await fetchManifest(keys, false);
            await collectGarbage(manifest, true);
        }
    };
}
