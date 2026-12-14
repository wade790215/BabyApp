// 這台裝置上的檔案櫃：家人照片、家長錄的稱呼、小孩在卡片上錄的聲音都放這裡（瀏覽器的 IndexedDB）。
// 相當於 Unity 的 persistentDataPath：只存在這台裝置的這個瀏覽器裡，不會上傳到任何地方；
// 換平板、清掉瀏覽器資料、把主畫面的圖示刪掉，就沒了。
//
// 每一筆是「一個名字 → 一個檔」，名字長得像路徑：'family/family_dad.jpg'、'recordings/animal_dog_zh.wav'。
// 程式其他地方用 'local:family/family_dad.jpg#3' 這種字串指它（local() 給的）：assets.js 載圖、audio.js 載聲音時
// 看到 local: 開頭就來這裡拿，所以本機的照片與錄音跟一般素材走同一條路。# 後面是版本，重拍、重錄之後會換，
// 各處的快取才不會拿到舊的。
//
// 存的是 ArrayBuffer 加上類型，不直接存 Blob：有些 Safari（無痕模式、舊版）存 Blob 會失敗。

const DB_NAME = 'babyapp';
const STORE = 'files';
const PREFIX = 'local:';

let dbPromise = null;
/** 現在有哪些檔（名字 → 版本）。init() 讀一次，之後跟著存、刪更新，所以「有沒有」可以馬上回答。 */
const known = new Map();
let revision = 0;
let ready = false;
const watchers = new Set();

/** from 是「誰改的」：平常是 undefined；雲端同步寫進來、刪掉的是 'sync'（它自己和備份提醒靠這個分辨）。 */
function changed(name, what, from) {
    for (const fn of [...watchers]) {
        try { fn(name, what, from); } catch (e) { console.warn('[BabyApp] 檔案櫃的通知出錯', e); }
    }
}

function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('這個瀏覽器沒有 IndexedDB'));
            return;
        }
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('IndexedDB 打不開'));
        request.onblocked = () => reject(new Error('IndexedDB 被別的分頁佔住'));
    });
    return dbPromise;
}

function run(mode, work) {
    return openDb().then(db => new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        let result;
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('IndexedDB 交易被取消'));
        const request = work(tx.objectStore(STORE));
        if (request) request.onsuccess = () => { result = request.result; };
    }));
}

export const Store = {
    /** 開機時叫一次：把現在有哪些檔讀進來。打不開（無痕模式之類）就當成空的，App 照樣能玩，只是存不了。 */
    async init() {
        try {
            // 測試用：網址同時有 ?debug 和 nostore 就假裝儲存空間打不開（驗「檔案櫃打不開不會把雲端清空」）
            const query = new URLSearchParams(location.search);
            if (query.has('debug') && query.has('nostore')) throw new Error('測試：假裝打不開');
            const keys = await run('readonly', store => store.getAllKeys());
            for (const key of keys || []) known.set(String(key), ++revision);
            ready = true;
        } catch (e) {
            console.warn('[BabyApp] 這台裝置上的儲存空間打不開，照片和錄音存不了：', e && e.message ? e.message : e);
            ready = false;
        }
        return ready;
    },

    /** 儲存空間能不能用。 */
    get available() { return ready; },

    has(name) { return known.has(name); },

    /** 給 assets / audio 用的路徑：'local:名字#版本'；沒有這個檔回 null。 */
    local(name) {
        return known.has(name) ? PREFIX + name + '#' + known.get(name) : null;
    },

    /** 這個路徑是不是指本機的檔。 */
    isLocal(path) {
        return typeof path === 'string' && path.startsWith(PREFIX);
    },

    /** 讀一個檔，回傳 Blob；沒有回 null。name 可以是名字，也可以是 local: 開頭的路徑。 */
    async read(nameOrPath) {
        let name = nameOrPath;
        if (this.isLocal(name)) name = name.slice(PREFIX.length).split('#')[0];
        const record = await run('readonly', store => store.get(name));
        if (!record || !record.data) return null;
        return new Blob([record.data], { type: record.type || 'application/octet-stream' });
    },

    /** 存一個檔（同名的蓋掉）。options.from 會原樣傳給 onChanged 的回呼。 */
    async write(name, blob, options = {}) {
        const data = await blob.arrayBuffer();
        await run('readwrite', store => store.put({ type: blob.type, data, saved: Date.now() }, name));
        known.set(name, ++revision);
        // 第一次真的存了東西：請瀏覽器不要在空間緊的時候自己把它清掉（不保證會答應）
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        changed(name, 'write', options.from);
    },

    async remove(name, options = {}) {
        if (!known.has(name)) return;
        await run('readwrite', store => store.delete(name));
        known.delete(name);
        changed(name, 'remove', options.from);
    },

    /**
     * 有檔存進來或被刪掉時叫 fn(名字, 'write' 或 'remove', 誰改的)。
     * 備份用它知道「包好的檔舊了」「有新的還沒備份」，雲端同步用它知道哪些要傳。
     */
    onChanged(fn) { watchers.add(fn); },

    /** 名字以 prefix 開頭的檔有哪些。 */
    names(prefix) {
        return [...known.keys()].filter(name => name.startsWith(prefix));
    },

    /** 把名字以 prefix 開頭的檔全部刪掉，回傳刪了幾個。 */
    async removeAll(prefix, options = {}) {
        const names = this.names(prefix);
        if (names.length === 0) return 0;
        await run('readwrite', store => { for (const name of names) store.delete(name); });
        for (const name of names) known.delete(name);
        for (const name of names) changed(name, 'remove', options.from);
        return names.length;
    }
};
