// 雲端同步的測試（Node 跑，不寫任何檔）。
//
//     node tools/sync-test.mjs crypto              加密和家庭代碼（web/src/core/synccrypto.js）
//     node tools/sync-test.mjs --worker            後端那支 web/_worker.js，配一個記憶體裡的假 R2
//     node tools/sync-test.mjs --api http://localhost:8137     對一個真的 HTTP 端點跑同一套 API 測試
//     node tools/sync-test.mjs                     crypto 和 --worker 都跑
//
// 最後一行是「全部通過」才算好；有一項沒過，結束碼是 1。
// --api 會在那個端點上建一個測試用的家庭（用掉當天建立次數裡的一次），跑完自己刪掉。
// 線上的網址只在終端機裡打，不要寫進任何檔。
//
// --worker 和 --api 跑的是同一套 API 測試（runApiTests），所以 web/_worker.js 和 tools/web-serve.py 的假後端
// 行為要一樣；改了 API，兩邊和這裡要一起改。
//
// 有三樣要後端用小的上限開才測得到，--api 那邊沒有就印「跳過」：
//   家庭塞滿 → 507：後端的家庭上限 ≤ 8 MB 時自己會測（上限從 ping 讀）
//   第 N+1 個家庭 → 507、當天建太多 → 429：要對一個**剛開、資料夾是空的**假後端，而且告訴這支它是用什麼上限開的：
//     python tools/web-serve.py 8139 --sync-dir <空的資料夾> --sync-family-mb 1 --sync-max-families 3 --sync-creates-per-day 5
//     node tools/sync-test.mjs --api http://localhost:8139 --limits family-mb=1,max-families=3,creates-per-day=5
//   （creates-per-day 要比 max-families 大。）

import { webcrypto, createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const fromRoot = relative => pathToFileURL(path.join(ROOT, relative)).href;

let passed = 0;
let failed = 0;

export function check(label, ok, detail = '') {
    if (ok) { passed++; console.log('  過　' + label + (detail ? '　' + detail : '')); }
    else { failed++; console.log('  沒過 ' + label + (detail ? '　' + detail : '')); }
    return ok;
}

export async function throws(work) {
    try { await work(); } catch (e) { return true; }
    return false;
}

const sameBytes = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);
const unhex = text => new Uint8Array(text.match(/../g).map(pair => parseInt(pair, 16)));

// ---------- crypto ----------

async function testCrypto() {
    console.log('加密和家庭代碼');
    const C = await import(fromRoot('web/src/core/synccrypto.js'));
    const subtle = webcrypto.subtle;

    // HKDF：RFC 5869 Test Case 1，再跟 Node 內建的 HKDF 對 200 組隨機輸入
    let matched = 0;
    {
        const ikm = new Uint8Array(22).fill(0x0b);
        const salt = unhex('000102030405060708090a0b0c');
        const info = unhex('f0f1f2f3f4f5f6f7f8f9');
        const prk = C.hex(await C.hkdfExtract(ikm, salt));
        const okm = C.hex(await C.hkdf(ikm, salt, info, 42));
        const prkOk = prk === '077709362c2e32df0ddc3f0dc47bba6390b6c73bb50f9c3122ec844ad7c2b3e5';
        const okmOk = okm === '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865';
        check('HKDF：RFC 5869 Test Case 1 的 PRK', prkOk, prkOk ? '' : prk);
        check('HKDF：RFC 5869 Test Case 1 的 OKM（42 bytes）', okmOk, okmOk ? '' : okm);
        if (prkOk && okmOk) matched++;
    }
    for (let i = 0; i < 200; i++) {
        const ikm = C.randomBytes(1 + (i % 40));
        const salt = C.randomBytes(i % 7 === 0 ? 0 : 1 + (i % 33));
        const info = C.randomBytes(i % 5 === 0 ? 0 : (i % 50));
        const length = 1 + (i % 64);
        const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
        const builtin = new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
        if (sameBytes(builtin, await C.hkdf(ikm, salt, info, length))) matched++;
    }
    check('HKDF 對上 ' + matched + '／201', matched === 201);

    // 代碼
    check('字母表 32 個字、沒有 0 1 I O、沒有重複',
        C.ALPHABET.length === 32 && new Set(C.ALPHABET).size === 32 && !/[01IO]/.test(C.ALPHABET));
    let roundTrips = 0;
    let shapes = 0;
    for (let i = 0; i < 1000; i++) {
        const bytes = C.generateCode();
        const chars = await C.formatCode(bytes);
        if (chars.length === 26 && [...chars].every(c => C.ALPHABET.includes(c))) shapes++;
        const back = await C.parseCode(chars);
        if (back.ok && sameBytes(back.bytes, bytes)) roundTrips++;
    }
    check('代碼來回 1000 組：' + roundTrips + ' 組拿回同樣的 16 bytes', roundTrips === 1000);
    check('代碼都是 26 個字母表裡的字', shapes === 1000);

    const sample = C.generateCode();
    const chars = await C.formatCode(sample);
    const grouped = C.groupCode(chars);
    check('分組是 5-5-5-5-6、用不換行空白隔開',
        grouped.split(' ').map(g => g.length).join('-') === '5-5-5-5-6', C.groupCode(chars, ' '));
    const variants = [
        C.groupCode(chars, '-'), C.groupCode(chars, ' '), grouped, chars.toLowerCase(),
        '  ' + C.groupCode(chars.toLowerCase(), ' - ') + '\n', 'BABYAPP1:' + chars, 'babyapp1:' + C.groupCode(chars, '-')
    ];
    let recognised = 0;
    for (const text of variants) {
        const result = await C.parseCode(text);
        if (result.ok && sameBytes(result.bytes, sample)) recognised++;
    }
    check('有沒有 -、空白、小寫、預留的前綴都認得：' + recognised + '／' + variants.length, recognised === variants.length);

    let typos = 0;
    let typoTotal = 0;
    for (let round = 0; round < 20; round++) {
        const code = await C.formatCode(C.generateCode());
        for (let at = 0; at < 26; at++) {
            for (const other of C.ALPHABET) {
                if (other === code[at]) continue;
                typoTotal++;
                const result = await C.parseCode(code.slice(0, at) + other + code.slice(at + 1));
                if (!result.ok && result.error === 'typo') typos++;
                else if (!result.ok) throw new Error('打錯一個字不該回 ' + result.error);
            }
        }
    }
    const typoRate = typos / typoTotal;
    check('打錯一個字抓得到 ' + (typoRate * 100).toFixed(1) + '%（' + typos + '／' + typoTotal + '；要 ≥ 70%）', typoRate >= 0.7);

    let badchars = 0;
    for (const bad of ['0', '1', 'O', 'I', 'o', 'i']) {
        const result = await C.parseCode(bad + chars.slice(1));
        if (!result.ok && result.error === 'badchar') badchars++;
    }
    check('帶 0、1、O、I 回 badchar：' + badchars + '／6', badchars === 6);
    const lengths = [await C.parseCode(''), await C.parseCode(chars.slice(1)), await C.parseCode(chars + '2'), await C.parseCode(null)];
    check('長度不對回 length', lengths.every(result => !result.ok && result.error === 'length'));

    // 金鑰
    const keys = await C.deriveKeys(sample);
    const raw = await C.deriveRaw(sample);
    check('fid 是 32 個十六進位字、auth 是 43 個 base64url 字',
        /^[0-9a-f]{32}$/.test(keys.fid) && /^[A-Za-z0-9_-]{43}$/.test(keys.auth), keys.fid.length + '／' + keys.auth.length);
    check('contentKey、nameKey 都不可匯出', keys.contentKey.extractable === false && keys.nameKey.extractable === false);
    check('contentKey 匯出會被擋', await throws(() => subtle.exportKey('raw', keys.contentKey)));
    const four = [C.hex(raw.fid), C.hex(raw.auth), C.hex(raw.content), C.hex(raw.name)];
    check('四樣導出來的東西互不相同、也不含代碼', new Set(four).size === 4 && four.every(h => !h.includes(C.hex(sample))));
    const again = await C.deriveKeys(sample);
    check('同一組代碼每次導出同樣的 fid 和 auth', again.fid === keys.fid && again.auth === keys.auth);
    const other = await C.deriveKeys(C.generateCode());
    check('換一組代碼，fid 和 auth 都不一樣', other.fid !== keys.fid && other.auth !== keys.auth);

    // 已知答案：固定的 16 bytes（0～15）→ 寫死的代碼、fid、auth、tag、內容金鑰的指紋。
    // 這幾個值是用 Node 內建的 hkdfSync／createHmac 和字面上的 salt、info（不經過 synccrypto.js）另外算的。
    // 有人動到 salt、info、「v1:」、字母表、檢查碼，這裡就會紅——那種改動會讓已經在雲端的資料全部打不開。
    const fixed = new Uint8Array(16).map((_, i) => i);
    const fixedKeys = await C.deriveKeys(fixed);
    const fixedRaw = await C.deriveRaw(fixed);
    check('已知答案：代碼的字', await C.formatCode(fixed) === '222J62S62N52G42B3A7JS5AG3Y', await C.formatCode(fixed));
    check('已知答案：fid', fixedKeys.fid === 'e03d493cf964e1bd76090cbe42b300a0', fixedKeys.fid);
    check('已知答案：auth', fixedKeys.auth === 'skbN0esvBbuqLVlW-x7dASgk4Q-9uW0vG2J1XahJMEI');
    check('已知答案：檔名的 tag', await C.tagFor(fixedKeys.nameKey, 'family/family_dad.jpg') === 'SftuyTAUgRevU9ezd9fIw6');
    check('已知答案：內容金鑰', (await C.sha256Hex(fixedRaw.content)).slice(0, 16) === '03bd964288eff20e');

    const tag = await C.tagFor(keys.nameKey, 'family/family_dad.jpg');
    check('tag 是 22 個 base64url 字、同名每次一樣、不同名不一樣、換代碼也不一樣',
        /^[A-Za-z0-9_-]{22}$/.test(tag)
        && tag === await C.tagFor(again.nameKey, 'family/family_dad.jpg')
        && tag !== await C.tagFor(keys.nameKey, 'family/family_mom.jpg')
        && tag !== await C.tagFor(other.nameKey, 'family/family_dad.jpg'), tag);

    // 檔案物件
    const file = {
        name: 'family/family_dad.jpg', type: 'image/jpeg', bytes: C.randomBytes(5000), mtime: 1765600000000, device: 'aabbccdd00112233'
    };
    const vid = C.newVid();
    const { sealed, hash } = await C.sealObject(keys, tag, vid, file);
    const opened = await C.openObject(keys, tag, vid, sealed);
    check('檔案加密再解密拿回一樣的 bytes 和表頭',
        sameBytes(opened.bytes, file.bytes) && opened.name === file.name && opened.type === file.type
        && opened.hash === hash && opened.mtime === file.mtime && opened.device === file.device && opened.size === 5000);
    check('格式：第 0 個 byte 是 0x01，長度＝1＋12＋4＋表頭＋內容＋16', sealed[0] === 1 && sealed.length > 1 + 12 + 4 + 5000 + 16);
    const second = await C.sealObject(keys, tag, vid, file);
    check('同一個檔加密兩次：IV 不一樣、密文不一樣',
        !sameBytes(sealed.subarray(1, 13), second.sealed.subarray(1, 13)) && !sameBytes(sealed.subarray(13), second.sealed.subarray(13)));

    const text = Buffer.from(sealed).toString('latin1');
    check('密文裡找不到檔名、類型', !text.includes('family') && !text.includes('.jpg') && !text.includes('image/jpeg'));

    let tamperCaught = 0;
    for (const at of [0, 1, 12, 13, 20, 500, sealed.length - 17, sealed.length - 1]) {
        const broken = sealed.slice();
        broken[at] ^= 0x01;
        if (await throws(() => C.openObject(keys, tag, vid, broken))) tamperCaught++;
    }
    check('改一個 byte 就解不開：' + tamperCaught + '／8', tamperCaught === 8);
    check('換掉 vid 解不開', await throws(() => C.openObject(keys, tag, C.newVid(), sealed)));
    const otherTag = await C.tagFor(keys.nameKey, 'family/family_mom.jpg');
    check('搬到別的 tag 解不開', await throws(() => C.openObject(keys, otherTag, vid, sealed)));
    check('換一組代碼解不開', await throws(() => C.openObject(other, tag, vid, sealed)));
    check('換一個家庭位置（fid）解不開', await throws(() => C.openObject(Object.assign({}, keys, { fid: other.fid }), tag, vid, sealed)));
    // 用對的金鑰、對的位置，但表頭裡的檔名是別的（伺服器做不到，防的是我們自己寫錯）
    const liar = await C.sealObject(keys, tag, vid, Object.assign({}, file, { name: 'family/family_mom.jpg' }));
    check('表頭的檔名跟位置對不上會被擋', await throws(() => C.openObject(keys, tag, vid, liar.sealed)));
    check('太短的東西解不開', await throws(() => C.openObject(keys, tag, vid, new Uint8Array(10))));

    const empty = await C.sealObject(keys, tag, vid, Object.assign({}, file, { bytes: new Uint8Array(0) }));
    check('空的檔也包得起來、解得開', (await C.openObject(keys, tag, vid, empty.sealed)).bytes.length === 0);

    // 清單
    const manifest = {
        v: 1, gen: 3, at: 1765600000000, moved: null,
        files: {
            'family/family_dad.jpg': { r: 2, vid, h: hash, s: 5000, t: 'image/jpeg', m: 1765600000000, d: file.device },
            'recordings/animal_dog_zh.wav': { r: 1, del: true, m: 1765600000001, d: file.device }
        }
    };
    const sealedManifest = await C.sealManifest(keys, manifest);
    check('清單加密再解密一樣', JSON.stringify(await C.openManifest(keys, sealedManifest)) === JSON.stringify(manifest));
    check('清單換一組代碼解不開', await throws(() => C.openManifest(other, sealedManifest)));
    check('清單拿去別的家庭位置解不開', await throws(() => C.openManifest(Object.assign({}, keys, { fid: other.fid }), sealedManifest)));
    check('檔案物件不能冒充清單', await throws(() => C.openManifest(keys, sealed)));
    const manifestText = Buffer.from(sealedManifest).toString('latin1');
    check('清單的密文裡找不到檔名', !manifestText.includes('family') && !manifestText.includes('recordings'));
}

// ---------- 後端（_worker.js 和假後端跑同一套） ----------

const API = '/api/sync/v1/';
const MB = 1024 * 1024;

/** 不用亂數也夠用的一大塊 bytes（getRandomValues 一次最多 65536）。 */
function filler(size, seed = 1) {
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i += 251) bytes[i] = (i * 31 + seed * 17) & 0xff;
    if (size) bytes[0] = seed & 0xff;
    return bytes;
}

/** 記憶體裡的假 R2：介面照 Cloudflare 文件的 Workers API（head／get／put 的 onlyIf／delete／list）。
 *  pageCap 讓 list 一次只回幾筆（文件說它可以回得比 limit 少），這樣翻頁的程式才測得到。 */
class MemoryBucket {
    constructor(pageCap = 1000) { this.map = new Map(); this.pageCap = pageCap; this.puts = 0; this.honorOnlyIf = true; }

    meta(key, entry) {
        return { key, size: entry.bytes.length, etag: entry.etag, httpEtag: '"' + entry.etag + '"', uploaded: new Date(entry.uploaded) };
    }

    async head(key) {
        await null;
        const entry = this.map.get(key);
        return entry ? this.meta(key, entry) : null;
    }

    async get(key) {
        await null;
        const entry = this.map.get(key);
        if (!entry) return null;
        const copy = entry.bytes.slice();
        return Object.assign(this.meta(key, entry), {
            body: true,
            arrayBuffer: async () => copy.buffer,
            text: async () => Buffer.from(copy).toString('utf8')
        });
    }

    async put(key, value, options) {
        await null;
        let bytes;
        if (typeof value === 'string') bytes = new Uint8Array(Buffer.from(value, 'utf8'));
        else if (value instanceof ArrayBuffer) bytes = new Uint8Array(value.slice(0));
        else bytes = new Uint8Array(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
        const current = this.map.get(key);
        const condition = options && options.onlyIf;
        if (condition && this.honorOnlyIf) {
            if (condition.etagMatches !== undefined && (!current || current.etag !== condition.etagMatches)) return null;
            if (condition.etagDoesNotMatch !== undefined && current && current.etag === condition.etagDoesNotMatch) return null;
        }
        const etag = createHash('md5').update(bytes).update(String(++this.puts)).digest('hex');
        const entry = { bytes, etag, uploaded: Date.now() };
        this.map.set(key, entry);
        return this.meta(key, entry);
    }

    async delete(keys) {
        await null;
        for (const key of [].concat(keys)) this.map.delete(key);
    }

    async list(options = {}) {
        await null;
        const prefix = options.prefix || '';
        const items = [];
        const seen = new Set();
        for (const key of [...this.map.keys()].sort()) {
            if (!key.startsWith(prefix)) continue;
            const rest = key.slice(prefix.length);
            const cut = options.delimiter ? rest.indexOf(options.delimiter) : -1;
            if (cut >= 0) {
                const group = prefix + rest.slice(0, cut + 1);
                if (!seen.has(group)) { seen.add(group); items.push({ group }); }
            } else {
                items.push({ key });
            }
        }
        const start = options.cursor ? Number(String(options.cursor).slice(1)) : 0;
        const size = Math.min(options.limit || 1000, this.pageCap);
        const page = items.slice(start, start + size);
        const truncated = start + size < items.length;
        const result = {
            objects: page.filter(item => item.key).map(item => this.meta(item.key, this.map.get(item.key))),
            delimitedPrefixes: page.filter(item => item.group).map(item => item.group),
            truncated
        };
        if (truncated) result.cursor = 'c' + (start + size);
        return result;
    }
}

/** 把 _worker.js 當成一個「可以打的端點」：請求是一個長得像 Request 的東西（帶 Content-Length，跟真的 HTTP 一樣）。 */
function workerClient(worker, env) {
    return {
        label: '_worker.js',
        async fetch(path, init = {}) {
            const headers = new Headers(init.headers || {});
            const body = init.body == null ? null : (typeof init.body === 'string' ? new Uint8Array(Buffer.from(init.body, 'utf8')) : new Uint8Array(init.body));
            if (body && !init.noLength) headers.set('Content-Length', String(body.byteLength));
            const request = {
                url: 'https://sync.test' + path,
                method: init.method || 'GET',
                headers,
                // 內容也給一條串流（真的 Request 有）：沒有 Content-Length 時 Worker 是邊讀邊數的
                body: body ? new ReadableStream({
                    start(controller) {
                        for (let at = 0; at < body.byteLength; at += 65536) controller.enqueue(body.subarray(at, at + 65536));
                        controller.close();
                    }
                }) : null,
                arrayBuffer: async () => (body ? body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) : new ArrayBuffer(0)),
                text: async () => (body ? Buffer.from(body).toString('utf8') : '')
            };
            return worker.fetch(request, env);
        }
    };
}

function httpClient(base) {
    const root = String(base).replace(/\/+$/, '');
    return {
        label: 'HTTP 端點',
        fetch: (path, init = {}) => fetch(root + path, {
            method: init.method || 'GET', headers: init.headers || {}, body: init.body == null ? undefined : init.body, cache: 'no-store'
        })
    };
}

/**
 * 同一套 API 測試。options：
 *   strictRace      兩個人同時寫清單一定要一個 200、一個 412（假 R2 和假後端做得到；線上只記錄結果）
 *   canOmitLength   測得到「沒有 Content-Length」（只有 worker 那邊做得到）
 *   maxFamilies、createsPerDay   後端是用這兩個上限開的、而且是剛開的空的——有給才測「家庭滿了」「今天建太多」
 */
async function runApiTests(client, options = {}) {
    const C = await import(fromRoot('web/src/core/synccrypto.js'));
    const families = [];          // 這一輪建過、還沒刪的：最後一定要刪乾淨
    let responses = 0;
    let badHeaders = 0;
    let created = 0;              // 這一輪成功建了幾個家庭

    async function call(method, path, init = {}) {
        const headers = Object.assign({}, init.headers || {});
        if (init.auth) headers.Authorization = 'Bearer ' + init.auth;
        let body = init.body;
        if (init.json !== undefined) { body = JSON.stringify(init.json); headers['Content-Type'] = 'application/json'; }
        const response = await client.fetch(path, { method, headers, body, noLength: init.noLength });
        responses++;
        if (response.headers.get('X-Sync') !== '1' || response.headers.get('Cache-Control') !== 'no-store'
            || response.headers.get('X-Robots-Tag') !== 'noindex') badHeaders++;
        const bytes = new Uint8Array(await response.arrayBuffer());
        let json = null;
        if ((response.headers.get('Content-Type') || '').includes('json')) {
            try { json = JSON.parse(Buffer.from(bytes).toString('utf8')); } catch (e) { json = null; }
        }
        return { status: response.status, headers: response.headers, bytes, json, error: json && json.error };
    }

    const is = (result, status, error) => result.status === status && (error === undefined || result.error === error);
    const seen = result => result.status + (result.error ? ' ' + result.error : '');

    async function newFamily() {
        const keys = await C.deriveKeys(C.generateCode());
        return { fid: keys.fid, auth: keys.auth, keys, base: API + 'f/' + keys.fid };
    }

    async function destroy(family) {
        for (let i = 0; i < 50; i++) {
            const result = await call('DELETE', family.base, { auth: family.auth, headers: { 'X-Confirm': 'delete-family' } });
            if (result.status === 404) return true;
            if (result.status !== 200) return false;
            if (result.json && result.json.done) return true;
        }
        return false;
    }

    async function listAll(family) {
        const objects = [];
        let cursor = '';
        let last = null;
        for (let i = 0; i < 200; i++) {
            const result = await call('GET', family.base + '/list' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''), { auth: family.auth });
            if (result.status !== 200) return { status: result.status, objects, last: result.json };
            last = result.json;
            objects.push(...result.json.objects);
            if (!result.json.truncated) break;
            cursor = result.json.cursor;
        }
        return { status: 200, objects, used: last.used, limit: last.limit };
    }

    try {
        // ----- ping -----
        const ping = await call('GET', API + 'ping');
        check('ping：200 {"ok":true,"v":1}', is(ping, 200) && ping.json && ping.json.ok === true && ping.json.v === 1, seen(ping));
        const limits = (ping.json && ping.json.limits) || {};
        check('ping 帶上限（單檔、家庭）', limits.file > 0 && limits.family > 0, JSON.stringify(limits));
        check('ping 不能用 POST → 405', is(await call('POST', API + 'ping'), 405, 'bad-method'));
        check('不認得的路 → 404 not-found', is(await call('GET', API + 'nothing'), 404, 'not-found'));

        // ----- 建家庭 -----
        const A = await newFamily();
        const stranger = await newFamily();   // 另一組代碼：只拿它的憑證來當「別人」，不會建它的家庭

        const beforeCreate = await call('GET', A.base + '/manifest', { auth: A.auth });
        check('還沒建的家庭讀清單 → 404 no-family', is(beforeCreate, 404, 'no-family'), seen(beforeCreate));
        const putBeforeCreate = await call('PUT', A.base + '/o/' + 'A'.repeat(22) + '/' + '0'.repeat(16), { auth: A.auth, body: filler(10) });
        check('還沒建的家庭放物件 → 404 no-family（不會自己建出來）', is(putBeforeCreate, 404, 'no-family'), seen(putBeforeCreate));

        check('建家庭沒帶憑證 → 401 no-auth', is(await call('POST', A.base), 401, 'no-auth'));
        const first = await call('POST', A.base, { auth: A.auth });
        if (is(first, 201)) { created++; families.push(A); }
        check('建家庭 → 201 {"created":true}', is(first, 201) && first.json.created === true, seen(first));
        const again = await call('POST', A.base, { auth: A.auth });
        check('同一組憑證重送 → 200', is(again, 200), seen(again));
        const hijack = await call('POST', A.base, { auth: stranger.auth });
        check('別的憑證建同一個家庭 → 409 exists', is(hijack, 409, 'exists'), seen(hijack));

        // ----- 格式、憑證 -----
        const tag1 = await C.tagFor(A.keys.nameKey, 'family/family_dad.jpg');
        const tag2 = await C.tagFor(A.keys.nameKey, 'recordings/animal_dog_zh.wav');
        const vid1 = C.newVid();
        const vid2 = C.newVid();
        const badPaths = [
            API + 'f/' + A.fid.toUpperCase().replace(/[0-9]/g, 'A') + '/manifest',
            API + 'f/' + A.fid.slice(1) + '/manifest',
            API + 'f/' + A.fid.slice(0, 31) + 'g/list',
            A.base + '/o/' + tag1.slice(1) + '/' + vid1,
            A.base + '/o/' + tag1.slice(0, 21) + '.' + '/' + vid1,
            A.base + '/o/' + tag1 + '/' + vid1.toUpperCase().replace(/[0-9]/g, 'A'),
            A.base + '/o/' + tag1 + '/' + vid1.slice(1)
        ];
        let badRequests = 0;
        for (const path of badPaths) if (is(await call('GET', path, { auth: A.auth }), 400, 'bad-request')) badRequests++;
        check('fid／tag／vid 格式不對 → 400：' + badRequests + '／' + badPaths.length, badRequests === badPaths.length);
        check('路對但方法不對 → 405', is(await call('POST', A.base + '/manifest', { auth: A.auth }), 405, 'bad-method'));

        const noAuth = [
            await call('GET', A.base + '/manifest'),
            await call('GET', A.base + '/list'),
            await call('PUT', A.base + '/o/' + tag1 + '/' + vid1, { body: filler(10) }),
            await call('POST', A.base + '/remove', { json: { keys: [] } }),
            await call('DELETE', A.base, { headers: { 'X-Confirm': 'delete-family' } }),
            await call('GET', A.base + '/manifest', { headers: { Authorization: 'Bearer short' } }),
            await call('GET', A.base + '/manifest', { headers: { Authorization: A.auth } })
        ];
        check('沒帶憑證（或不成樣子的憑證）→ 401：' + noAuth.filter(r => is(r, 401, 'no-auth')).length + '／' + noAuth.length,
            noAuth.every(r => is(r, 401, 'no-auth')));

        // ----- 清單 -----
        const none = await call('GET', A.base + '/manifest', { auth: A.auth });
        check('家庭在、清單還沒寫 → 404 no-manifest', is(none, 404, 'no-manifest'), seen(none));
        const m1 = filler(300, 1);
        const m2 = filler(420, 2);
        const m3 = filler(512, 3);
        check('寫清單沒帶 If-Match → 428 need-precondition',
            is(await call('PUT', A.base + '/manifest', { auth: A.auth, body: m1 }), 428, 'need-precondition'));
        check('清單還沒有，卻帶 If-Match → 412',
            is(await call('PUT', A.base + '/manifest', { auth: A.auth, body: m1, headers: { 'If-Match': '"nope"' } }), 412, 'changed'));
        const put1 = await call('PUT', A.base + '/manifest', { auth: A.auth, body: m1, headers: { 'If-None-Match': '*' } });
        const etag1 = put1.json && put1.json.etag;
        check('第一次寫清單（If-None-Match: *）→ 200 帶 etag', is(put1, 200) && typeof etag1 === 'string' && etag1.length > 2, seen(put1));
        check('已經有清單了再用 If-None-Match: * → 412 changed',
            is(await call('PUT', A.base + '/manifest', { auth: A.auth, body: m2, headers: { 'If-None-Match': '*' } }), 412, 'changed'));
        const got1 = await call('GET', A.base + '/manifest', { auth: A.auth });
        check('讀清單 → 200，內容一樣，ETag 標頭跟寫的時候拿到的一樣',
            is(got1, 200) && sameBytes(got1.bytes, m1) && got1.headers.get('ETag') === etag1 && got1.headers.get('X-Sync-Etag') === etag1,
            'ETag ' + got1.headers.get('ETag'));
        const notModified = await call('GET', A.base + '/manifest', { auth: A.auth, headers: { 'If-None-Match': etag1 } });
        check('If-None-Match 一樣 → 304、沒有內容', is(notModified, 304) && notModified.bytes.length === 0, seen(notModified));
        const put2 = await call('PUT', A.base + '/manifest', { auth: A.auth, body: m2, headers: { 'If-Match': etag1 } });
        const etag2 = put2.json && put2.json.etag;
        check('帶對的 If-Match 寫 → 200、ETag 換了', is(put2, 200) && !!etag2 && etag2 !== etag1, seen(put2));
        const stale = await call('PUT', A.base + '/manifest', { auth: A.auth, body: m3, headers: { 'If-Match': etag1 } });
        check('帶舊的 ETag 寫 → 412 changed', is(stale, 412, 'changed'), seen(stale));
        const got2 = await call('GET', A.base + '/manifest', { auth: A.auth, headers: { 'If-None-Match': etag1 } });
        check('帶舊的 If-None-Match 讀 → 200，是第二次寫的那一份（被擋掉的那次沒寫進去）', is(got2, 200) && sameBytes(got2.bytes, m2), seen(got2));
        const hugeManifest = await call('PUT', A.base + '/manifest', { auth: A.auth, body: filler(MB + 1), headers: { 'If-Match': etag2 } });
        check('清單超過 1 MB → 413 too-big', is(hugeManifest, 413, 'too-big'), seen(hugeManifest));

        // 兩個人同時用同一個 If-Match 寫
        const race = await Promise.all([
            call('PUT', A.base + '/manifest', { auth: A.auth, body: filler(200, 7), headers: { 'If-Match': etag2 } }),
            call('PUT', A.base + '/manifest', { auth: A.auth, body: filler(200, 8), headers: { 'If-Match': etag2 } })
        ]);
        const raceCodes = race.map(r => r.status).sort().join('、');
        if (options.strictRace) check('兩個同時帶同一個 If-Match 寫：一個 200、一個 412', raceCodes === '200、412', raceCodes);
        else if (raceCodes === '200、412') check('兩個同時帶同一個 If-Match 寫：一個 200、一個 412（伺服器端的條件式寫入有效）', true);
        else {
            check('兩個同時帶同一個 If-Match 寫：至少一個成功', race.some(r => r.status === 200), raceCodes);
            console.log('  注意 兩個同時寫的結果是 ' + raceCodes + '：伺服器端的條件式寫入沒有擋住，要靠用戶端寫完再讀一次');
        }
        const afterRace = await call('GET', A.base + '/manifest', { auth: A.auth });
        const etag3 = afterRace.headers.get('ETag');
        const manifestNow = afterRace.bytes;

        // ----- 物件 -----
        const o1 = filler(5000, 11);
        const o2 = filler(7000, 12);
        const putO1 = await call('PUT', A.base + '/o/' + tag1 + '/' + vid1, { auth: A.auth, body: o1 });
        check('放一個物件 → 200 {"used","limit"}', is(putO1, 200) && putO1.json.used > 0 && putO1.json.limit === limits.family, JSON.stringify(putO1.json));
        const putO2 = await call('PUT', A.base + '/o/' + tag2 + '/' + vid2, { auth: A.auth, body: o2 });
        check('再放一個：used 剛好多了這個檔的大小', is(putO2, 200) && putO2.json.used === putO1.json.used + 7000, JSON.stringify(putO2.json));
        const getO1 = await call('GET', A.base + '/o/' + tag1 + '/' + vid1, { auth: A.auth });
        check('拿回來的 bytes 一樣', is(getO1, 200) && sameBytes(getO1.bytes, o1));
        check('沒有的物件 → 404 not-found', is(await call('GET', A.base + '/o/' + tag1 + '/' + C.newVid(), { auth: A.auth }), 404, 'not-found'));
        const o2now = filler(9000, 13);
        const overwrite = await call('PUT', A.base + '/o/' + tag2 + '/' + vid2, { auth: A.auth, body: o2now });
        check('同一個位置再放一次：used 只算差額', is(overwrite, 200) && overwrite.json.used === putO2.json.used + 2000, JSON.stringify(overwrite.json));

        const tooBigVid = C.newVid();
        const tooBig = await call('PUT', A.base + '/o/' + tag1 + '/' + tooBigVid, { auth: A.auth, body: filler(limits.file + 1) });
        check('超過單檔上限（' + (limits.file / MB) + ' MB）→ 413 too-big', is(tooBig, 413, 'too-big'), seen(tooBig));
        check('被擋掉的那個沒有寫進去', is(await call('GET', A.base + '/o/' + tag1 + '/' + tooBigVid, { auth: A.auth }), 404, 'not-found'));
        const thirdSize = Math.min(limits.file, 300000);
        const third = await call('PUT', A.base + '/o/' + tag1 + '/' + tooBigVid, { auth: A.auth, body: filler(thirdSize) });
        check('在上限以內的放得進去', is(third, 200), seen(third));
        if (options.canOmitLength) {
            // 有的瀏覽器走 HTTP/2 不帶 Content-Length：Worker 邊讀邊數，照樣收，超過單檔上限就不收
            const noLength = await call('PUT', A.base + '/o/' + tag1 + '/' + tooBigVid, { auth: A.auth, body: filler(thirdSize, 9), noLength: true });
            check('沒有 Content-Length 也收得進去（used 不變：同一個位置、一樣大）',
                is(noLength, 200) && noLength.json.used === third.json.used, seen(noLength));
            const readBack = await call('GET', A.base + '/o/' + tag1 + '/' + tooBigVid, { auth: A.auth });
            check('沒有 Content-Length 放進去的內容是對的', is(readBack, 200) && sameBytes(readBack.bytes, filler(thirdSize, 9)));
            const hugeVid = C.newVid();
            const huge = await call('PUT', A.base + '/o/' + tag1 + '/' + hugeVid, { auth: A.auth, body: filler(limits.file + 1), noLength: true });
            check('沒有 Content-Length 又超過單檔上限 → 413 too-big，沒有寫進去',
                is(huge, 413, 'too-big') && is(await call('GET', A.base + '/o/' + tag1 + '/' + hugeVid, { auth: A.auth }), 404, 'not-found'), seen(huge));
            const badLength = await call('PUT', A.base + '/o/' + tag1 + '/' + C.newVid(), { auth: A.auth, body: filler(10), noLength: true, headers: { 'Content-Length': 'abc' } });
            check('Content-Length 不是數字 → 411 need-length', is(badLength, 411, 'need-length'), seen(badLength));
        } else {
            console.log('  跳過 沒有 Content-Length 的上傳（用 HTTP 送不出沒有長度的請求；--worker 那邊有測）');
        }

        // ----- list -----
        const listed = await listAll(A);
        const sizes = Object.fromEntries(listed.objects.map(object => [object.key, object.size]));
        check('list：三個物件，key 是 tag/vid、大小對',
            listed.status === 200 && listed.objects.length === 3 && sizes[tag1 + '/' + vid1] === 5000 && sizes[tag2 + '/' + vid2] === 9000,
            listed.objects.map(object => object.size).join('、'));
        const objectBytes = listed.objects.reduce((sum, object) => sum + object.size, 0);
        const overhead = listed.used - objectBytes - manifestNow.length;   // 剩下的是 head 那一小筆
        check('list 的 used＝物件＋清單＋head 的大小總和（head ' + overhead + ' bytes），跟放物件時回的一樣',
            overhead > 0 && overhead < 300 && listed.used === third.json.used && listed.limit === limits.family, 'used ' + listed.used);
        check('list 的 uploaded 是最近的時間（毫秒）', listed.objects.every(object => Math.abs(Date.now() - object.uploaded) < 10 * 60 * 1000));

        // ----- 錯的憑證：什麼都做不了，而且事後什麼都沒變 -----
        const wrong = [
            await call('GET', A.base + '/manifest', { auth: stranger.auth }),
            await call('PUT', A.base + '/manifest', { auth: stranger.auth, body: m3, headers: { 'If-Match': etag3 } }),
            await call('PUT', A.base + '/o/' + tag1 + '/' + C.newVid(), { auth: stranger.auth, body: filler(100) }),
            await call('PUT', A.base + '/o/' + tag1 + '/' + vid1, { auth: stranger.auth, body: filler(100) }),
            await call('GET', A.base + '/o/' + tag1 + '/' + vid1, { auth: stranger.auth }),
            await call('POST', A.base + '/remove', { auth: stranger.auth, json: { keys: [tag1 + '/' + vid1] } }),
            await call('GET', A.base + '/list', { auth: stranger.auth }),
            await call('DELETE', A.base, { auth: stranger.auth, headers: { 'X-Confirm': 'delete-family' } })
        ];
        check('錯的憑證：讀清單、寫清單、放物件、蓋物件、拿物件、刪物件、列表、刪家庭都是 403：'
            + wrong.filter(r => is(r, 403, 'bad-auth')).length + '／' + wrong.length, wrong.every(r => is(r, 403, 'bad-auth')), wrong.map(seen).join('、'));
        check('錯的憑證拿不到任何內容', wrong.every(r => r.json && Object.keys(r.json).join() === 'error'));
        const listedAfter = await listAll(A);
        const manifestAfter = await call('GET', A.base + '/manifest', { auth: A.auth });
        const o1After = await call('GET', A.base + '/o/' + tag1 + '/' + vid1, { auth: A.auth });
        const o2After = await call('GET', A.base + '/o/' + tag2 + '/' + vid2, { auth: A.auth });
        check('事後物件數量、大小、內容、清單、ETag 都沒變',
            JSON.stringify(listedAfter.objects.map(o => [o.key, o.size])) === JSON.stringify(listed.objects.map(o => [o.key, o.size]))
            && listedAfter.used === listed.used && sameBytes(manifestAfter.bytes, manifestNow) && manifestAfter.headers.get('ETag') === etag3
            && sameBytes(o1After.bytes, o1) && sameBytes(o2After.bytes, o2now));

        // ----- remove -----
        check('remove 的內容不對（key 的格式、不是陣列、不是 JSON）→ 400',
            is(await call('POST', A.base + '/remove', { auth: A.auth, json: { keys: ['../head'] } }), 400, 'bad-request')
            && is(await call('POST', A.base + '/remove', { auth: A.auth, json: { keys: 'x' } }), 400, 'bad-request')
            && is(await call('POST', A.base + '/remove', { auth: A.auth, body: 'not json' }), 400, 'bad-request'));
        const many = Array.from({ length: 101 }, () => tag1 + '/' + C.newVid());
        check('remove 一次超過 100 個 → 400', is(await call('POST', A.base + '/remove', { auth: A.auth, json: { keys: many } }), 400, 'bad-request'));
        const removed = await call('POST', A.base + '/remove', { auth: A.auth, json: { keys: [tag1 + '/' + vid1, tag1 + '/' + tooBigVid] } });
        check('remove 兩個 → 200 {"removed":2}', is(removed, 200) && removed.json.removed === 2, JSON.stringify(removed.json));
        const listedLess = await listAll(A);
        check('刪掉的拿不到了，list 剩一個，used 剛好少了那兩個的大小',
            is(await call('GET', A.base + '/o/' + tag1 + '/' + vid1, { auth: A.auth }), 404, 'not-found')
            && listedLess.objects.length === 1 && listedLess.used === listed.used - 5000 - thirdSize, 'used ' + listedLess.used);
        check('清單還在（remove 碰不到它）', is(await call('GET', A.base + '/manifest', { auth: A.auth }), 200));

        // ----- 家庭的容量 -----
        if (limits.family <= 8 * MB) {
            const chunk = Math.min(limits.file, 300000);
            let used = listedLess.used;
            let stored = 0;
            let full = null;
            let fullVid = null;
            for (let i = 0; i < limits.family / chunk + 5; i++) {
                const vid = C.newVid();
                const result = await call('PUT', A.base + '/o/' + tag2 + '/' + vid, { auth: A.auth, body: filler(chunk, i) });
                if (result.status !== 200) { full = result; fullVid = vid; break; }
                used = result.json.used;
                stored++;
            }
            check('把家庭塞滿（放了 ' + stored + ' 個）→ 507 family-full，而且是「再放就超過」的時候才擋',
                !!full && is(full, 507, 'family-full') && used <= limits.family && used + chunk > limits.family, full ? seen(full) : '一直沒被擋');
            const afterFull = await listAll(A);
            check('被擋掉的那個沒有寫進去、used 沒變',
                !!fullVid && is(await call('GET', A.base + '/o/' + tag2 + '/' + fullVid, { auth: A.auth }), 404, 'not-found') && afterFull.used === used);
            const room = limits.family - used;
            if (room > 0 && room <= limits.file) {
                const fit = await call('PUT', A.base + '/o/' + tag2 + '/' + C.newVid(), { auth: A.auth, body: filler(room) });
                check('剛好填滿的放得進去（used＝上限）', is(fit, 200) && fit.json.used === limits.family, JSON.stringify(fit.json));
                check('滿了之後連 1 byte 都放不進去',
                    is(await call('PUT', A.base + '/o/' + tag2 + '/' + C.newVid(), { auth: A.auth, body: filler(1) }), 507, 'family-full'));
            }
            check('滿了還是讀得到清單', is(await call('GET', A.base + '/manifest', { auth: A.auth }), 200));
        } else {
            console.log('  跳過 家庭塞滿 → 507（這個後端的家庭上限是 ' + (limits.family / MB) + ' MB；要測就用 --sync-family-mb 1 開假後端）');
        }

        // ----- 刪掉整個家庭 -----
        const unconfirmed = await call('DELETE', A.base, { auth: A.auth });
        check('刪家庭沒帶 X-Confirm → 400 need-confirm', is(unconfirmed, 400, 'need-confirm'), seen(unconfirmed));
        check('沒確認就不會刪：清單還在', is(await call('GET', A.base + '/manifest', { auth: A.auth }), 200));
        const expected = (await listAll(A)).objects.length + 2;   // 物件＋清單＋head
        let rounds = 0;
        let removedTotal = 0;
        let done = false;
        for (; rounds < 50 && !done; rounds++) {
            const result = await call('DELETE', A.base, { auth: A.auth, headers: { 'X-Confirm': 'delete-family' } });
            if (result.status !== 200) break;
            removedTotal += result.json.removed;
            done = result.json.done === true;
        }
        check('刪家庭叫到 done:true（叫了 ' + rounds + ' 次，共刪 ' + removedTotal + ' 個）', done && removedTotal === expected, '應該刪 ' + expected + ' 個');
        if (done) families.splice(families.indexOf(A), 1);
        check('刪完之後那個家庭什麼都不剩：讀清單、列表、拿物件都是 404 no-family',
            is(await call('GET', A.base + '/manifest', { auth: A.auth }), 404, 'no-family')
            && is(await call('GET', A.base + '/list', { auth: A.auth }), 404, 'no-family')
            && is(await call('GET', A.base + '/o/' + tag2 + '/' + vid2, { auth: A.auth }), 404, 'no-family'));

        // ----- 家庭數、每天建立次數 -----
        if (options.maxFamilies && options.createsPerDay) {
            const max = options.maxFamilies;
            const perDay = options.createsPerDay;
            if (perDay <= max) throw new Error('要測這兩個上限，creates-per-day 要比 max-families 大');
            const live = [];
            const make = async () => {
                const family = await newFamily();
                const result = await call('POST', family.base, { auth: family.auth });
                if (result.status === 201) { created++; live.push(family); families.push(family); }
                return result;
            };
            const drop = async () => {
                const family = live.pop();
                const ok = await destroy(family);
                if (ok) families.splice(families.indexOf(family), 1);
                return ok;
            };
            let filled = true;
            while (live.length < max) if (!is(await make(), 201)) { filled = false; break; }
            check('建到家庭數上限（' + max + ' 個）都成功', filled);
            const noRoom = await make();
            check('第 ' + (max + 1) + ' 個家庭 → 507 no-room', is(noRoom, 507, 'no-room'), seen(noRoom));
            let reached = true;
            while (created < perDay) {
                if (!(await drop()) || !is(await make(), 201)) { reached = false; break; }
            }
            check('刪掉一個就能再建，一路建到當天第 ' + perDay + ' 次都成功（被擋的那次不算次數）', reached, '建了 ' + created + ' 次');
            await drop();
            const tooMany = await make();
            check('當天第 ' + (perDay + 1) + ' 次建立 → 429 too-many', is(tooMany, 429, 'too-many'), seen(tooMany));
            while (live.length) await drop();
        } else {
            console.log('  跳過 第 N+1 個家庭 → 507、當天建太多 → 429（要對一個剛開、資料夾是空的假後端，加 --limits max-families=3,creates-per-day=5）');
        }

        check('每個回應都帶 Cache-Control: no-store、X-Robots-Tag: noindex、X-Sync: 1（共 ' + responses + ' 個回應）',
            badHeaders === 0, badHeaders ? badHeaders + ' 個沒帶齊' : '');
    } finally {
        // 不管中間哪裡壞了，建過的家庭都要刪掉
        let left = 0;
        for (const family of [...families]) if (!(await destroy(family))) left++;
        check('測試建的家庭都刪乾淨了', left === 0, left ? '還有 ' + left + ' 個沒刪掉' : '');
    }
}

async function testWorker() {
    console.log('後端 _worker.js（記憶體裡的假 R2）');
    const worker = (await import(fromRoot('web/_worker.js'))).default;
    const bare = path => ({ url: 'https://sync.test' + path, method: 'GET', headers: new Headers() });

    // 沒設任何環境變數：預設的上限
    const plain = new MemoryBucket();
    const defaults = await (await worker.fetch(bare('/api/sync/v1/ping'), { SYNC_BUCKET: plain })).json();
    check('預設上限：單檔 4 MB、家庭 500 MB', !!defaults.limits && defaults.limits.file === 4 * MB && defaults.limits.family === 500 * MB, JSON.stringify(defaults.limits));

    // 沒有綁定儲存桶：照實回 503，不要假裝沒事
    const unbound = await worker.fetch(bare('/api/sync/v1/ping'), {});
    check('沒有綁定 SYNC_BUCKET → 503 no-bucket', unbound.status === 503 && (await unbound.json()).error === 'no-bucket' && unbound.headers.get('X-Sync') === '1');

    // 不是 /api/ 的請求原樣交給靜態檔
    const passedOn = [];
    const assets = { fetch: async request => { passedOn.push(request.url); return new Response('static', { status: 200 }); } };
    for (const path of ['/', '/index.html', '/assets/manifest.json', '/apiary.html', '/src/core/sync.js']) {
        await worker.fetch(bare(path), { SYNC_BUCKET: plain, ASSETS: assets });
    }
    check('不是 /api/ 的請求都交給 env.ASSETS、沒有碰儲存桶', passedOn.length === 5 && plain.map.size === 0);

    // 同一套 API 測試：list 一次只回 4 筆（逼它翻頁），上限都給小的
    const bucket = new MemoryBucket(4);
    const env = { SYNC_BUCKET: bucket, SYNC_FAMILY_MB: '1', SYNC_FILE_MB: '0.5', SYNC_MAX_FAMILIES: '3', SYNC_CREATES_PER_DAY: '5' };
    await runApiTests(workerClient(worker, env), { strictRace: true, canOmitLength: true, maxFamilies: 3, createsPerDay: 5 });
    const leftover = [...bucket.map.keys()];
    check('跑完之後假 R2 裡只剩每天的計數（sys/created/…）', leftover.every(key => /^sys\/created\/\d{4}-\d{2}-\d{2}$/.test(key)), leftover.join('、'));

    // R2 的條件式寫入要是沒效：第 1 層（自己先比 ETag）照樣擋得住一前一後的
    const loose = new MemoryBucket();
    loose.honorOnlyIf = false;
    const looseClient = workerClient(worker, { SYNC_BUCKET: loose });
    const C = await import(fromRoot('web/src/core/synccrypto.js'));
    const keys = await C.deriveKeys(C.generateCode());
    const base = API + 'f/' + keys.fid;
    const auth = { Authorization: 'Bearer ' + keys.auth };
    await looseClient.fetch(base, { method: 'POST', headers: auth });
    const one = await (await looseClient.fetch(base + '/manifest', { method: 'PUT', headers: Object.assign({ 'If-None-Match': '*' }, auth), body: filler(50, 1) })).json();
    await looseClient.fetch(base + '/manifest', { method: 'PUT', headers: Object.assign({ 'If-Match': one.etag }, auth), body: filler(50, 2) });
    const late = await looseClient.fetch(base + '/manifest', { method: 'PUT', headers: Object.assign({ 'If-Match': one.etag }, auth), body: filler(50, 3) });
    check('就算 R2 的 onlyIf 沒效，一前一後帶舊 ETag 的照樣 412', late.status === 412);

    // 刪家庭的時候別台剛好在傳：刪到一半的家庭對別的請求就是不在了，刪完不留沒有 head 的孤兒
    const racing = new MemoryBucket(2);   // 一頁兩筆：刪家庭要叫好幾次
    const raceClient = workerClient(worker, { SYNC_BUCKET: racing });
    const k2 = await C.deriveKeys(C.generateCode());
    const base2 = API + 'f/' + k2.fid;
    const auth2 = { Authorization: 'Bearer ' + k2.auth };
    const confirm2 = Object.assign({ 'X-Confirm': 'delete-family' }, auth2);
    const objectPath = () => base2 + '/o/' + 'A'.repeat(22) + '/' + C.newVid();
    await raceClient.fetch(base2, { method: 'POST', headers: auth2 });
    for (let i = 0; i < 5; i++) await raceClient.fetch(objectPath(), { method: 'PUT', headers: auth2, body: filler(100, i) });
    const firstDelete = await (await raceClient.fetch(base2, { method: 'DELETE', headers: confirm2 })).json();
    const during = [
        await raceClient.fetch(objectPath(), { method: 'PUT', headers: auth2, body: filler(100, 7) }),
        await raceClient.fetch(base2 + '/manifest', { method: 'GET', headers: auth2 }),
        await raceClient.fetch(base2 + '/manifest', { method: 'PUT', headers: Object.assign({ 'If-None-Match': '*' }, auth2), body: filler(50, 1) }),
        await raceClient.fetch(base2 + '/list', { method: 'GET', headers: auth2 })
    ];
    const duringCodes = await Promise.all(during.map(async response => response.status + ' ' + (await response.json()).error));
    check('刪到一半（還沒刪完）：別的請求都是 404 no-family', firstDelete.done === false && duringCodes.every(code => code === '404 no-family'), duringCodes.join('、'));
    const recreate = await raceClient.fetch(base2, { method: 'POST', headers: auth2 });
    check('刪到一半的家庭不能用「建立」救回來 → 409', recreate.status === 409);
    // 最後一步刪 head 的那一刻，塞一個「之前就通過檢查、現在才寫進來」的檔
    const realDelete = racing.delete.bind(racing);
    let injected = false;
    racing.delete = async keys => {
        await realDelete(keys);
        if (!injected && (Array.isArray(keys) ? keys : [keys]).includes('fam/' + k2.fid + '/head')) {
            injected = true;
            await racing.put('fam/' + k2.fid + '/o/' + 'B'.repeat(22) + '/' + C.newVid(), filler(100, 8).buffer);
        }
    };
    let finished = null;
    for (let i = 0; i < 10 && !(finished && finished.done); i++) {
        const response = await raceClient.fetch(base2, { method: 'DELETE', headers: confirm2 });
        if (response.status !== 200) break;
        finished = await response.json();
    }
    racing.delete = realDelete;
    const leftBehind = [...racing.map.keys()].filter(key => key.startsWith('fam/'));
    check('刪完之後連晚到的那個檔也不在（沒有留下沒 head 的孤兒）', !!finished && finished.done === true && injected && leftBehind.length === 0, leftBehind.join('、'));
}

async function testApi(base, limitsText) {
    if (!base || !/^https?:\/\//.test(base)) {
        console.log('--api 後面要接網址（例如 http://localhost:8137）');
        failed++;
        return;
    }
    console.log('後端 API（真的 HTTP 端點）');
    const options = {};
    for (const part of String(limitsText || '').split(',').filter(Boolean)) {
        const [name, value] = part.split('=');
        if (name === 'max-families') options.maxFamilies = Number(value);
        else if (name === 'creates-per-day') options.createsPerDay = Number(value);
        else if (name === 'family-mb') options.familyMb = Number(value);
        else { console.log('--limits 看不懂：' + part); failed++; return; }
    }
    const client = httpClient(base);
    let ping;
    try {
        ping = await (await client.fetch(API + 'ping')).json();
    } catch (error) {
        check('連得上後端', false, String(error && error.message));
        return;
    }
    if (options.familyMb) {
        check('後端的家庭上限是 --limits 說的 ' + options.familyMb + ' MB',
            !!ping.limits && ping.limits.family === Math.floor(options.familyMb * MB), JSON.stringify(ping.limits));
    }
    // 本機的假後端一把鎖排隊做，同時寫一定是一個 200、一個 412；線上的只記錄結果
    options.strictRace = /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(base);
    await runApiTests(client, options);
}

// ---------- 入口 ----------

async function main() {
    const args = process.argv.slice(2);
    const groups = [];
    for (let i = 0; i < args.length; i++) {
        if (args[i] === 'crypto' || args[i] === '--crypto') groups.push(['crypto']);
        else if (args[i] === 'worker' || args[i] === '--worker') groups.push(['worker']);
        else if (args[i] === '--api') groups.push(['api', args[++i]]);
        else if (args[i] === '--limits') {
            // 接在 --api 後面：那個後端是用什麼上限開的（見檔頭）
            const last = groups[groups.length - 1];
            if (!last || last[0] !== 'api') { console.log('--limits 要接在 --api <網址> 後面'); process.exit(2); }
            last[2] = args[++i];
        }
        else { console.log('看不懂的參數：' + args[i]); process.exit(2); }
    }
    if (groups.length === 0) groups.push(['crypto'], ['worker']);

    for (const [group, argument, extra] of groups) {
        if (group === 'crypto') await testCrypto();
        else if (group === 'worker') await testWorker();
        else if (group === 'api') await testApi(argument, extra);
    }
    console.log('');
    console.log(failed === 0 ? '全部通過（' + passed + ' 項）' : '有 ' + failed + ' 項沒過（過了 ' + passed + ' 項）');
    process.exit(failed === 0 ? 0 : 1);
}

main().catch(error => { console.error(error); process.exit(1); });
