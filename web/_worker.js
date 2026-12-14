// 雲端同步的後端（Cloudflare Pages 的進階模式：輸出資料夾裡的 _worker.js）。
//
// 手寫、零依賴的一個 ES module，沒有建置步驟。旁邊的 _routes.json 讓**只有 /api/* 會進來**，
// 圖、聲音、程式那些靜態檔照舊不經過這裡（不吃 Functions 的額度、_headers 照常生效）。
// 萬一有別的請求進來，一律原樣交回給靜態檔（env.ASSETS）。
//
// 這裡看不到任何照片、錄音、檔名：平板上傳之前已經加密，放進來的只有
// 十六進位／base64url 的位置代號和密文（格式在 web/src/core/synccrypto.js）。
//
// 要一個 R2 的綁定，變數名稱是 SYNC_BUCKET（在 Cloudflare 後台設；儲存桶叫什麼這裡不需要知道）。
// 上限可以在後台用環境變數改，不用改程式：
//   SYNC_FAMILY_MB（一個家庭最多幾 MB，預設 500）、SYNC_FILE_MB（單一個檔，預設 4）、
//   SYNC_MAX_FAMILIES（最多幾個家庭，預設 10）、SYNC_CREATES_PER_DAY（一天最多建幾個，預設 5）。
//
// API 寫在 docs/specs/2026-12-13-家庭代碼雲端同步.md 的 1.7。
// **tools/web-serve.py 裡有一份行為一樣的假後端（本機測試用），這裡改了那邊要一起改**；
// 兩邊跑的是同一套測試：node tools/sync-test.mjs --worker／--api <網址>。
//
// R2 裡的 key：
//   fam/{fid}/head              家庭的登記（明文 JSON：{"v":1,"authHash":…,"created":…}），只在建立時寫一次
//   fam/{fid}/manifest          加密的清單
//   fam/{fid}/o/{tag}/{vid}     一個檔的某一個版本（加密）
//   sys/created/{YYYY-MM-DD}    那一天建了幾個家庭（{"n":3}）

const API = '/api/sync/v1/';
const MB = 1024 * 1024;
const MANIFEST_MAX = 1 * MB;
const REMOVE_MAX = 100;
const PAGE = 1000;

const FID = /^[0-9a-f]{32}$/;
const TAG = /^[A-Za-z0-9_-]{22}$/;
const VID = /^[0-9a-f]{16}$/;
const OBJECT_KEY = /^[A-Za-z0-9_-]{22}\/[0-9a-f]{16}$/;
const AUTH = /^[A-Za-z0-9_-]{43}$/;

const BASE_HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Sync': '1' };

function reply(status, body, extra) {
    const headers = Object.assign({}, BASE_HEADERS, extra || {});
    if (body === null || body === undefined) return new Response(null, { status, headers });
    if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
        headers['Content-Type'] = 'application/octet-stream';
        return new Response(body, { status, headers });
    }
    headers['Content-Type'] = 'application/json';
    return new Response(JSON.stringify(body), { status, headers });
}

const fail = (status, code) => reply(status, { error: code });

function limitsOf(env) {
    const number = (value, fallback) => {
        const parsed = parseFloat(value);
        return isFinite(parsed) && parsed > 0 ? parsed : fallback;
    };
    return {
        family: Math.floor(number(env.SYNC_FAMILY_MB, 500) * MB),
        file: Math.floor(number(env.SYNC_FILE_MB, 4) * MB),
        families: Math.floor(number(env.SYNC_MAX_FAMILIES, 10)),
        perDay: Math.floor(number(env.SYNC_CREATES_PER_DAY, 5))
    };
}

/** ETag 拿來比的時候不看引號和弱驗證的記號（中間的代理可能會加 W/）。 */
function bareEtag(value) {
    return String(value || '').trim().replace(/^W\//, '').replace(/^"|"$/g, '');
}

function hexOf(buffer) {
    const bytes = new Uint8Array(buffer);
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return out;
}

/** 請求帶的憑證 → 它的 SHA-256（十六進位）。沒帶、格式不對回 null。 */
async function authHashOf(request) {
    const header = request.headers.get('Authorization') || '';
    const match = /^Bearer\s+(\S+)$/.exec(header);
    if (!match || !AUTH.test(match[1])) return null;
    const text = match[1].replace(/-/g, '+').replace(/_/g, '/');
    let binary;
    try { binary = atob(text + '='); } catch (e) { return null; }
    if (binary.length !== 32) return null;
    const bytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) bytes[i] = binary.charCodeAt(i);
    return hexOf(await crypto.subtle.digest('SHA-256', bytes));
}

/** 固定時間的比對：不因為「前幾個字就不一樣」而提早回來。 */
function sameText(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

async function readHead(bucket, fid) {
    const object = await bucket.get('fam/' + fid + '/head');
    if (!object) return null;
    try { return JSON.parse(await object.text()); } catch (e) { return {}; }
}

/** 這個家庭現在用了多少（head、清單也算），順便回 key 那個物件現在多大（沒有是 0）。 */
async function usageOf(bucket, fid, key) {
    const prefix = 'fam/' + fid + '/';
    let used = 0;
    let existing = 0;
    let cursor;
    for (;;) {
        const page = await bucket.list({ prefix, cursor, limit: PAGE });
        for (const object of page.objects) {
            used += object.size;
            if (key && object.key === key) existing = object.size;
        }
        if (!page.truncated) break;
        cursor = page.cursor;
    }
    return { used, existing };
}

async function countFamilies(bucket) {
    let count = 0;
    let cursor;
    for (;;) {
        const page = await bucket.list({ prefix: 'fam/', delimiter: '/', cursor, limit: PAGE });
        count += (page.delimitedPrefixes || []).length;
        if (!page.truncated) break;
        cursor = page.cursor;
    }
    return count;
}

// ---------- 每一條路 ----------

async function createFamily(request, bucket, limits, fid, authHash) {
    const head = await readHead(bucket, fid);
    if (head) return sameText(head.authHash, authHash) && !head.deleting ? reply(200, { created: false }) : fail(409, 'exists');

    // 先看今天建了幾個、再數家庭：數家庭要「列出」儲存桶，那是 R2 比較貴的那一類操作。
    // 有人拿亂數的家庭編號一直敲這條路的話，當天的次數用完之後每次只花兩次「讀」。
    const dayKey = 'sys/created/' + new Date().toISOString().slice(0, 10);
    let today = 0;
    const counter = await bucket.get(dayKey);
    if (counter) {
        try { today = Number(JSON.parse(await counter.text()).n) || 0; } catch (e) { today = 0; }
    }
    if (today >= limits.perDay) return fail(429, 'too-many');

    if (await countFamilies(bucket) >= limits.families) return fail(507, 'no-room');

    await bucket.put(dayKey, JSON.stringify({ n: today + 1 }));
    await bucket.put('fam/' + fid + '/head', JSON.stringify({ v: 1, authHash, created: Date.now() }));
    return reply(201, { created: true });
}

async function deleteFamily(request, bucket, fid, head) {
    if (request.headers.get('X-Confirm') !== 'delete-family') return fail(400, 'need-confirm');
    const prefix = 'fam/' + fid + '/';
    const headKey = prefix + 'head';
    // 先在 head 上記「刪除中」：從這一刻起這個家庭對別的請求就是不在了（handleApi 會擋），
    // 不然別台剛好在傳的檔會在我們列完之後才寫進來，變成沒有 head、誰也刪不掉的孤兒
    if (!head.deleting) await bucket.put(headKey, JSON.stringify(Object.assign({}, head, { deleting: true })));
    const page = await bucket.list({ prefix, limit: PAGE });
    const keys = page.objects.map(object => object.key).filter(key => key !== headKey);
    if (keys.length) await bucket.delete(keys);
    // head 最後才刪：沒刪完的時候用戶端會再叫一次，那時候憑證還要有效
    if (page.truncated) return reply(200, { done: false, removed: keys.length });
    await bucket.delete(headKey);
    // 再掃一次：記「刪除中」之前就通過檢查、這時候才寫進來的
    const late = await bucket.list({ prefix, limit: PAGE });
    const lateKeys = late.objects.map(object => object.key);
    if (lateKeys.length) await bucket.delete(lateKeys);
    return reply(200, { done: true, removed: keys.length + 1 + lateKeys.length });
}

async function getManifest(request, bucket, fid) {
    const object = await bucket.get('fam/' + fid + '/manifest');
    if (!object) return fail(404, 'no-manifest');
    const etag = object.httpEtag;
    const asked = request.headers.get('If-None-Match');
    if (asked && bareEtag(asked) === bareEtag(etag)) return reply(304, null, { ETag: etag, 'X-Sync-Etag': etag });
    return reply(200, await object.arrayBuffer(), { ETag: etag, 'X-Sync-Etag': etag });
}

async function putManifest(request, bucket, fid) {
    const ifMatch = request.headers.get('If-Match');
    const ifNoneMatch = request.headers.get('If-None-Match');
    const mustBeNew = ifNoneMatch !== null && ifNoneMatch.trim() === '*';
    if (ifMatch === null && !mustBeNew) return fail(428, 'need-precondition');

    const declared = Number(request.headers.get('Content-Length'));
    if (declared > MANIFEST_MAX) return fail(413, 'too-big');
    const body = await request.arrayBuffer();
    if (body.byteLength > MANIFEST_MAX) return fail(413, 'too-big');

    // 第 1 層：自己先看一次現在是哪一版。不靠 R2 的條件式寫入，一定有用。
    const key = 'fam/' + fid + '/manifest';
    const current = await bucket.head(key);
    if (mustBeNew ? current !== null : (current === null || bareEtag(current.httpEtag) !== bareEtag(ifMatch))) {
        return fail(412, 'changed');
    }

    // 第 2 層：寫的時候再請 R2 比一次，補上「看完到寫進去」中間那幾毫秒。
    // （第一次寫沒有舊版可以比，只靠第 1 層和用戶端寫完再讀一次。）
    let stored;
    try {
        stored = await bucket.put(key, body, current ? { onlyIf: { etagMatches: current.etag } } : undefined);
    } catch (error) {
        // R2 同一個 key 寫太快會擋
        if (/rate|too many|10058|429/i.test(String(error && error.message))) return fail(429, 'slow-down');
        throw error;
    }
    if (stored === null) return fail(412, 'changed');
    return reply(200, { etag: stored.httpEtag }, { ETag: stored.httpEtag, 'X-Sync-Etag': stored.httpEtag });
}

/** 把請求的內容讀進來，超過 max 就停（回 null）。沒有 Content-Length 的請求用：不能相信它有多大。 */
async function readCapped(request, max) {
    if (!request.body) return new ArrayBuffer(0);
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
        const step = await reader.read();
        if (step.done) break;
        total += step.value.byteLength;
        if (total > max) {
            try { await reader.cancel(); } catch (e) { /* 反正不要了 */ }
            return null;
        }
        chunks.push(step.value);
    }
    const out = new Uint8Array(total);
    let at = 0;
    for (const chunk of chunks) { out.set(chunk, at); at += chunk.byteLength; }
    return out.buffer;
}

async function putObject(request, bucket, limits, fid, tag, vid) {
    const length = request.headers.get('Content-Length');
    if (length !== null && !/^\d+$/.test(length)) return fail(411, 'need-length');
    // 有的瀏覽器走 HTTP/2 時不帶 Content-Length：那就邊讀邊數，超過單檔上限就不收
    let body = null;
    let size;
    if (length === null) {
        body = await readCapped(request, limits.file);
        if (body === null) return fail(413, 'too-big');
        size = body.byteLength;
    } else {
        size = Number(length);
        if (size > limits.file) return fail(413, 'too-big');
    }

    const key = 'fam/' + fid + '/o/' + tag + '/' + vid;
    const usage = await usageOf(bucket, fid, key);
    const after = usage.used - usage.existing + size;
    if (after > limits.family) return fail(507, 'family-full');

    if (body === null) body = await request.arrayBuffer();
    if (body.byteLength !== size) return fail(400, 'bad-request');
    await bucket.put(key, body);
    return reply(200, { used: after, limit: limits.family });
}

async function getObject(bucket, fid, tag, vid) {
    const object = await bucket.get('fam/' + fid + '/o/' + tag + '/' + vid);
    if (!object) return fail(404, 'not-found');
    return reply(200, await object.arrayBuffer());
}

async function removeObjects(request, bucket, fid) {
    let body;
    try { body = JSON.parse(await request.text()); } catch (e) { return fail(400, 'bad-request'); }
    const keys = body && body.keys;
    if (!Array.isArray(keys) || keys.length > REMOVE_MAX) return fail(400, 'bad-request');
    for (const key of keys) {
        if (typeof key !== 'string' || !OBJECT_KEY.test(key)) return fail(400, 'bad-request');
    }
    if (keys.length) await bucket.delete(keys.map(key => 'fam/' + fid + '/o/' + key));
    return reply(200, { removed: keys.length });
}

async function listObjects(url, bucket, limits, fid) {
    const prefix = 'fam/' + fid + '/o/';
    const cursor = url.searchParams.get('cursor') || undefined;
    const page = await bucket.list({ prefix, cursor, limit: PAGE });
    const usage = await usageOf(bucket, fid, null);
    return reply(200, {
        objects: page.objects.map(object => ({
            key: object.key.slice(prefix.length),
            size: object.size,
            uploaded: new Date(object.uploaded).getTime()
        })),
        cursor: page.truncated ? page.cursor : null,
        truncated: !!page.truncated,
        used: usage.used,
        limit: limits.family,
        now: Date.now()   // 用戶端清孤兒時拿這個跟 uploaded 比，不用自己的時鐘
    });
}

// ---------- 入口 ----------

async function handleApi(request, env, url) {
    const bucket = env.SYNC_BUCKET;
    if (!bucket) return fail(503, 'no-bucket');
    if (!url.pathname.startsWith(API)) return fail(404, 'not-found');

    const limits = limitsOf(env);
    const parts = url.pathname.slice(API.length).split('/');
    const method = request.method;

    if (parts.length === 1 && parts[0] === 'ping') {
        if (method !== 'GET') return fail(405, 'bad-method');
        return reply(200, { ok: true, v: 1, limits: { file: limits.file, family: limits.family } });
    }

    if (parts[0] !== 'f' || parts.length < 2) return fail(404, 'not-found');
    const fid = parts[1];
    if (!FID.test(fid)) return fail(400, 'bad-request');
    const rest = parts.slice(2);

    // 這條路存不存在、格式對不對，先看完再去碰 R2
    let route = null;
    if (rest.length === 0) route = method === 'POST' ? 'create' : method === 'DELETE' ? 'delete' : 'bad-method';
    else if (rest.length === 1 && rest[0] === 'manifest') route = method === 'GET' ? 'manifest-get' : method === 'PUT' ? 'manifest-put' : 'bad-method';
    else if (rest.length === 1 && rest[0] === 'remove') route = method === 'POST' ? 'remove' : 'bad-method';
    else if (rest.length === 1 && rest[0] === 'list') route = method === 'GET' ? 'list' : 'bad-method';
    else if (rest.length === 3 && rest[0] === 'o') {
        if (!TAG.test(rest[1]) || !VID.test(rest[2])) return fail(400, 'bad-request');
        route = method === 'GET' ? 'object-get' : method === 'PUT' ? 'object-put' : 'bad-method';
    }
    if (route === null) return fail(404, 'not-found');
    if (route === 'bad-method') return fail(405, 'bad-method');

    const authHash = await authHashOf(request);
    if (!authHash) return fail(401, 'no-auth');

    if (route === 'create') return createFamily(request, bucket, limits, fid, authHash);

    const head = await readHead(bucket, fid);
    if (!head) return fail(404, 'no-family');
    if (!sameText(head.authHash, authHash)) return fail(403, 'bad-auth');
    // 刪到一半的家庭：除了「繼續刪」以外，一律當成不在了
    if (head.deleting && route !== 'delete') return fail(404, 'no-family');

    switch (route) {
        case 'delete': return deleteFamily(request, bucket, fid, head);
        case 'manifest-get': return getManifest(request, bucket, fid);
        case 'manifest-put': return putManifest(request, bucket, fid);
        case 'remove': return removeObjects(request, bucket, fid);
        case 'list': return listObjects(url, bucket, limits, fid);
        case 'object-get': return getObject(bucket, fid, rest[1], rest[2]);
        case 'object-put': return putObject(request, bucket, limits, fid, rest[1], rest[2]);
    }
    return fail(404, 'not-found');
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
        try {
            return await handleApi(request, env, url);
        } catch (error) {
            console.error('sync api', error && error.message);
            return fail(500, 'server');
        }
    }
};
