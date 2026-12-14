// 備份與還原：把這台裝置上存的東西（家人照片、所有錄音）包成一個 .zip 檔交給家長自己收著，
// 換平板、或瀏覽器把資料清掉之後，再把那個檔選回來就全部回來了。不經過任何伺服器、不用帳號。
//
// 檔案是一般的 zip（不壓縮，照片和 WAV 本來就壓不太下去），裡面的路徑就是檔案櫃裡的名字
// （family/…、recordings/…、custom/…），另外一個 babyapp.json 記每個檔的類型。
// 家長用電腦打開看得到每一段錄音；自己重新壓過（有壓縮）的檔，瀏覽器支援解壓的話也讀得回來。
//
// 還原是「合併」：同名的蓋掉，備份裡沒有的不動。
//
// 兩個都得在「手指剛點下去」的那個處理函式裡做的事：
//   - 把檔交出去（下載／分享）。包起來要時間（要把每個檔從檔案櫃讀出來），所以：
//       畫面一打開就先 prepare() 偷偷包好，家長按下去時 run() 當場交出去＝按一下就好；
//       還沒包好就按了，run() 包完之後看瀏覽器還認不認剛剛那一下點擊，認就直接交，
//       不認才回 'again' 請家長再按一次（那一次一定是當場交）。
//   - 打開選檔視窗：pick() 要直接在點擊裡叫。
//
// 「多久沒備份」：記兩個時間（localStorage）——上次把備份檔交出去、上次有照片或錄音存進來。
// 後面那個比較晚＝有新的還沒備份（status.needed），設定頁拿來提醒家長。刪東西不算（舊的備份檔裡還有）。
import { Store } from './store.js';
import { prefs } from './settings.js';

const AT_KEY = 'babyapp.backup.at';
const CHANGED_KEY = 'babyapp.backup.changed';

const INFO_NAME = 'babyapp.json';
/** 只收這幾個資料夾的檔，別的東西不會被寫進檔案櫃。 */
const FOLDERS = ['family/', 'recordings/', 'custom/'];
const MAX_FILES = 3000;
const MAX_FILE_BYTES = 30 * 1024 * 1024;

const TYPE_BY_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', wav: 'audio/wav' };
const guessType = name => TYPE_BY_EXT[name.split('.').pop().toLowerCase()] || 'application/octet-stream';

// ---------- zip ----------

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}

/** entries：[{ name, bytes(Uint8Array) }] → zip 的 Blob（全部不壓縮）。 */
function zip(entries) {
    const encoder = new TextEncoder();
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const parts = [];
    const central = [];
    let offset = 0;

    for (const entry of entries) {
        const name = encoder.encode(entry.name);
        const crc = crc32(entry.bytes);
        const size = entry.bytes.length;

        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034B50, true);
        local.setUint16(4, 20, true);       // 解開需要的版本
        local.setUint16(6, 0x0800, true);   // 檔名是 UTF-8
        local.setUint16(8, 0, true);        // 不壓縮
        local.setUint16(10, dosTime, true);
        local.setUint16(12, dosDate, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, size, true);
        local.setUint32(22, size, true);
        local.setUint16(26, name.length, true);
        local.setUint16(28, 0, true);
        parts.push(new Uint8Array(local.buffer), name, entry.bytes);

        const dir = new DataView(new ArrayBuffer(46));
        dir.setUint32(0, 0x02014B50, true);
        dir.setUint16(4, 20, true);
        dir.setUint16(6, 20, true);
        dir.setUint16(8, 0x0800, true);
        dir.setUint16(10, 0, true);
        dir.setUint16(12, dosTime, true);
        dir.setUint16(14, dosDate, true);
        dir.setUint32(16, crc, true);
        dir.setUint32(20, size, true);
        dir.setUint32(24, size, true);
        dir.setUint16(28, name.length, true);
        dir.setUint32(42, offset, true);    // 這個檔在 zip 裡從哪裡開始
        central.push(new Uint8Array(dir.buffer), name);

        offset += 30 + name.length + size;
    }

    let centralSize = 0;
    for (const part of central) centralSize += part.length;
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054B50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

async function inflate(bytes) {
    if (typeof DecompressionStream !== 'function') throw new Error('這個瀏覽器解不開壓縮過的 zip');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** zip 的 ArrayBuffer → [{ name, bytes }]。不是 zip 就丟例外。 */
async function unzip(buffer) {
    const view = new DataView(buffer);
    const total = buffer.byteLength;
    // 檔尾那一段（End of central directory）從後面往前找
    let end = -1;
    for (let i = total - 22; i >= Math.max(0, total - 22 - 65535); i--) {
        if (view.getUint32(i, true) === 0x06054B50) { end = i; break; }
    }
    if (end < 0) throw new Error('這不是備份檔（不是 zip）');
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    if (count > MAX_FILES) throw new Error('備份檔裡的檔太多');

    const decoder = new TextDecoder();
    const entries = [];
    for (let i = 0; i < count; i++) {
        if (at + 46 > total || view.getUint32(at, true) !== 0x02014B50) throw new Error('備份檔壞了');
        const method = view.getUint16(at + 10, true);
        const packed = view.getUint32(at + 20, true);
        const size = view.getUint32(at + 24, true);
        const nameLength = view.getUint16(at + 28, true);
        const extraLength = view.getUint16(at + 30, true);
        const commentLength = view.getUint16(at + 32, true);
        const localAt = view.getUint32(at + 42, true);
        const name = decoder.decode(new Uint8Array(buffer, at + 46, nameLength));
        at += 46 + nameLength + extraLength + commentLength;

        if (name.endsWith('/') || size > MAX_FILE_BYTES) continue;
        if (localAt + 30 > total || view.getUint32(localAt, true) !== 0x04034B50) throw new Error('備份檔壞了');
        const dataAt = localAt + 30 + view.getUint16(localAt + 26, true) + view.getUint16(localAt + 28, true);
        if (dataAt + packed > total) throw new Error('備份檔壞了');
        const raw = new Uint8Array(buffer, dataAt, packed);
        let bytes;
        if (method === 0) bytes = raw;
        else if (method === 8) {
            bytes = await inflate(raw);
            // 目錄上寫的大小可以亂寫：解開之後真的太大的也不收
            if (bytes.length > MAX_FILE_BYTES) continue;
        } else continue; // 別種壓縮法：跳過
        entries.push({ name, bytes });
    }
    return entries;
}

// ---------- 備份 ----------

let picking = null; // 正在等的那一次選檔：{ finish }
let prepared = null; // 先包好等著的那一份：{ promise, built }
let version = 0;     // 要備份的東西每變一次加一
let restoring = false;

Store.onChanged((name, what, from) => {
    if (!FOLDERS.some(folder => name.startsWith(folder))) return;
    version++;
    prepared = null; // 包好的那一份舊了
    // 還原進來的檔本來就是從備份檔來的，不算「新的還沒備份」；雲端同步拉下來的也不算（別台存的，雲端有一份）
    if (what === 'write' && !restoring && from !== 'sync') prefs.set(CHANGED_KEY, Date.now());
});

export const Backup = {
    /** 這台裝置上現在有沒有東西可以備份。 */
    get hasAnything() {
        return FOLDERS.some(folder => Store.names(folder).length > 0);
    },

    /**
     * 給設定頁那一條、首頁齒輪上的小黃點用：{ files 幾個檔, at 上次把備份檔交出去的時間（毫秒，沒交過是 0）,
     * needed 有沒有新的還沒備份 }。at 只是「交出去」的時間，檔有沒有真的存好我們不知道（見 run 的說明）。
     */
    get status() {
        let files = 0;
        for (const folder of FOLDERS) files += Store.names(folder).length;
        const at = prefs.getFloat(AT_KEY, 0);
        const changed = prefs.getFloat(CHANGED_KEY, 0);
        return { files, at, needed: files > 0 && (at <= 0 || changed > at) };
    },

    /** 先把備份檔包好等著（重複叫只會包一次；東西變了會自己作廢）。回傳 Promise<built 或 null>。 */
    prepare() {
        if (prepared) return prepared.promise;
        const mine = { built: null, promise: null };
        mine.promise = this.build().then(built => {
            mine.built = built;
            return built;
        }, e => {
            if (prepared === mine) prepared = null;
            throw e;
        });
        prepared = mine;
        return mine.promise;
    },

    /** 已經包好、可以當場交出去的那一份；還沒有就是 null。 */
    get ready() { return prepared ? prepared.built : null; },

    /** 離開畫面時叫：包好的那一份不用留著佔記憶體。 */
    release() { prepared = null; },

    /**
     * 備份（要在點擊裡叫）。回傳 Promise<{ state, how, built }>：
     *   'saved'      交出去了（叫瀏覽器下載了／分享選單回報做完了）。**只代表「交出去」，不代表檔真的落地**：
     *                下載可能被家長按掉、分享選單裡選「拷貝」也算做完，我們沒辦法知道 zip 最後存到哪。
     *                所以畫面上的字一律說「交出備份」、並請大人到「檔案」確認看得到那個 zip（2026-12-13）
     *   'cancelled'  分享選單按了取消
     *   'again'      包好了，但瀏覽器不讓我們隔了這麼久才交：請家長再按一次（那一次會當場交）
     *   'empty'      沒有東西可以備份
     * 包不起來會丟例外。onHandOff(how, built) 在檔交出去的那一刻叫（分享選單這時候才剛跳出來）。
     */
    async run(onHandOff) {
        if (!this.hasAnything) return { state: 'empty' };
        let built = this.ready;
        if (!built) {
            let seen;
            do {
                seen = version;
                built = await this.prepare();
            } while (seen !== version); // 包到一半東西又變了：重包
            if (!built) return { state: 'empty' };
            const activation = navigator.userActivation;
            if (activation && !activation.isActive) return { state: 'again', built };
        }
        const { how, finished } = this.save(built);
        if (onHandOff) onHandOff(how, built);
        const outcome = await finished;
        if (outcome === 'saved') {
            prefs.set(AT_KEY, Date.now());
            return { state: 'saved', how, built };
        }
        if (outcome === 'cancelled') return { state: 'cancelled', how, built };
        return { state: 'again', built };
    },

    /** 把檔案櫃裡的東西包成一個 zip。回傳 { blob, name, files, bytes }；一個檔都沒有回 null。 */
    async build() {
        const entries = [];
        const types = {};
        for (const folder of FOLDERS) {
            for (const name of Store.names(folder)) {
                const blob = await Store.read(name);
                if (!blob) continue;
                entries.push({ name, bytes: new Uint8Array(await blob.arrayBuffer()) });
                types[name] = blob.type || guessType(name);
            }
        }
        if (entries.length === 0) return null;
        const info = { app: 'babyapp', version: 1, saved: new Date().toISOString(), types };
        entries.push({ name: INFO_NAME, bytes: new TextEncoder().encode(JSON.stringify(info, null, 1)) });

        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        const stamp = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
        const blob = zip(entries);
        return { blob, name: 'babyapp-backup-' + stamp + '.zip', files: entries.length - 1, bytes: blob.size };
    },

    /**
     * 把包好的檔交給家長（要在點擊裡叫）。加到主畫面的 App 沒有「下載」這回事，走系統的分享選單
     * （「儲存到檔案」）；一般的瀏覽器分頁就是下載。
     * 回傳 { how: 'share' 或 'download', finished: Promise<'saved'｜'cancelled'｜'blocked'> }。
     * 'saved' 是「交出去了」：下載這條路一叫瀏覽器下載就算（落地沒有我們看不到），分享選單是它回報做完就算。
     * 'blocked'＝分享選單跳不出來（多半是離點擊太久）；同一份再交一次就改用下載，不會卡在那裡。
     */
    save(built) {
        const standalone = navigator.standalone === true ||
            (typeof matchMedia === 'function' &&
                (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
        if (standalone && !built.shareBlocked && typeof File === 'function' && navigator.canShare) {
            const file = new File([built.blob], built.name, { type: 'application/zip' });
            if (navigator.canShare({ files: [file] })) {
                const finished = navigator.share({ files: [file] }).then(() => 'saved', e => {
                    if (e && e.name === 'AbortError') return 'cancelled';
                    built.shareBlocked = true;
                    return 'blocked';
                });
                return { how: 'share', finished };
            }
        }
        const address = URL.createObjectURL(built.blob);
        const link = document.createElement('a');
        link.href = address;
        link.download = built.name;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(address), 60000);
        return { how: 'download', finished: Promise.resolve('saved') };
    },

    /** 打開選檔視窗挑備份檔（要在點擊裡叫）。回傳 Promise<File|null>，按取消是 null。 */
    pick() {
        if (picking) picking.finish(null);
        return new Promise(resolve => {
            const input = document.createElement('input');
            input.type = 'file';
            // 不限定類型：iPad 的「檔案」對 zip 的類型認定不一致，限定了有時候會選不到
            input.style.cssText = 'position:fixed;left:-1000px;top:0;width:1px;height:1px;opacity:0';
            const mine = {
                finish(result) {
                    if (picking !== mine) return;
                    picking = null;
                    input.remove();
                    resolve(result);
                }
            };
            picking = mine;
            input.addEventListener('change', () => mine.finish(input.files && input.files[0] ? input.files[0] : null));
            input.addEventListener('cancel', () => mine.finish(null));
            document.body.appendChild(input);
            input.click();
        });
    },

    /**
     * 把備份檔裡的東西放回檔案櫃（同名的蓋掉）。回傳放回了幾個檔；不是備份檔會丟例外。
     * 放完之後各處的快取都是舊的，呼叫的人要重新整理頁面。
     */
    async restore(file) {
        const entries = await unzip(await file.arrayBuffer());
        let types = {};
        const infoEntry = entries.find(e => e.name === INFO_NAME);
        if (infoEntry) {
            try {
                const info = JSON.parse(new TextDecoder().decode(infoEntry.bytes));
                if (info && info.types && typeof info.types === 'object') types = info.types;
            } catch (e) {
                // 沒有或壞了就照副檔名猜
            }
        }
        // 還原之前這台上的東西都備份過了（或根本是空的）＝還原完也都在某個備份檔裡，不用再提醒
        const covered = !this.status.needed;
        let restored = 0;
        restoring = true;
        try {
            for (const entry of entries) {
                if (!FOLDERS.some(folder => entry.name.startsWith(folder))) continue;
                if (entry.name.includes('..') || entry.name.includes('\\')) continue;
                const type = typeof types[entry.name] === 'string' ? types[entry.name] : guessType(entry.name);
                await Store.write(entry.name, new Blob([entry.bytes], { type }));
                restored++;
            }
        } finally {
            restoring = false;
        }
        if (restored === 0) throw new Error('這個檔裡沒有可以還原的東西');
        if (covered) prefs.set(AT_KEY, Date.now());
        return restored;
    }
};
