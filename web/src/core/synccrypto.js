// 雲端同步用的加密和家庭代碼（2026-12-14）。
//
// 純模組：不 import 任何東西、不碰 DOM、不碰 App，只用 globalThis.crypto，
// 所以 Node 也測得到它（node tools/sync-test.mjs crypto）。
//
// 家庭代碼＝16 個隨機 bytes，寫成 26 個字（字母表 32 個字，沒有 0、1、I、O；最後 2 位元是小檢查碼）。
// 代碼是唯一的鑰匙：從它導出「家庭在雲端的位置」「寫入憑證」「加密內容的金鑰」「遮蔽檔名的金鑰」四樣，
// 四樣互相推不回去，伺服器只會看到前兩樣。
//
// 平板是 iPadOS 14 以後：這裡不用 15 以後才有的寫法（#私有欄位、頂層 await、Array.at、
// structuredClone、crypto.randomUUID），HKDF 也不靠內建的，自己用 HMAC 做（RFC 5869）。
//
// 格式寫在 docs/specs/2026-12-13-家庭代碼雲端同步.md 的 1.1～1.4。改了任何一個常數，
// 已經放在雲端的東西就全部打不開，所以這些字串都帶 v1，要換就換成 v2 另外走一條路。

export const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 26;
/** 顯示時怎麼分組：26 不能被 5 整除，最後一組六個字。 */
export const CODE_GROUPS = [5, 5, 5, 5, 6];
const CODE_PREFIX = 'BABYAPP1:';   // 預留給之後的 QR；現在不會產生這種字串

const SALT = 'babyapp-sync-salt-v1';
const INFO = {
    fid: 'babyapp/v1/family-id',
    auth: 'babyapp/v1/auth',
    content: 'babyapp/v1/content',
    name: 'babyapp/v1/name'
};
const FORMAT = 1;
const IV_BYTES = 12;

function subtle() {
    const c = globalThis.crypto;
    if (!c || !c.subtle) throw new Error('這裡沒有 crypto.subtle（要 https 或 localhost）');
    return c.subtle;
}

// ---------- 小工具 ----------

export function utf8(text) { return new TextEncoder().encode(text); }
export function fromUtf8(bytes) { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }

export function concat(...parts) {
    let total = 0;
    for (const part of parts) total += part.length;
    const out = new Uint8Array(total);
    let at = 0;
    for (const part of parts) { out.set(part, at); at += part.length; }
    return out;
}

export function hex(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return out;
}

export function b64url(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomBytes(count) {
    return globalThis.crypto.getRandomValues(new Uint8Array(count));
}

/** 一個新的版本代號：8 個隨機 bytes 的十六進位。每次上傳都換一個。 */
export function newVid() { return hex(randomBytes(8)); }

export async function sha256(bytes) {
    return new Uint8Array(await subtle().digest('SHA-256', bytes));
}

export async function sha256Hex(bytes) { return hex(await sha256(bytes)); }

// ---------- 家庭代碼 ----------

/** 產生一組新的代碼（16 個隨機 bytes）。 */
export function generateCode() { return randomBytes(16); }

async function checkBits(bytes) { return (await sha256(bytes))[0] >> 6; }

/** 16 bytes → 26 個字（沒有分組）。 */
export async function formatCode(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length !== 16) throw new Error('代碼要是 16 bytes');
    const check = await checkBits(bytes);
    const bit = i => i < 128 ? (bytes[i >> 3] >> (7 - (i & 7))) & 1 : (check >> (129 - i)) & 1;
    let out = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
        let value = 0;
        for (let k = 0; k < 5; k++) value = (value << 1) | bit(i * 5 + k);
        out += ALPHABET[value];
    }
    return out;
}

/** 26 個字切成五組。畫面上用不換行空白隔開，拷貝出去的用 '-'。字還沒打滿也可以叫。 */
export function groupCode(chars, separator = ' ') {
    const groups = [];
    let at = 0;
    for (const size of CODE_GROUPS) {
        if (at >= chars.length) break;
        groups.push(chars.slice(at, at + size));
        at += size;
    }
    return groups.join(separator);
}

/** 把人打的、貼上的字整理成只剩代碼的字：轉大寫，拿掉空白、'-' 和預留的前綴。 */
export function cleanCode(text) {
    let s = String(text == null ? '' : text).toUpperCase().replace(/\s+/g, '');
    if (s.startsWith(CODE_PREFIX)) s = s.slice(CODE_PREFIX.length);
    return s.replace(/-/g, '');
}

/**
 * 認一組代碼。回 { ok: true, bytes, chars } 或 { ok: false, error }：
 * 'length' 長度不對、'badchar' 有字母表外的字、'typo' 檢查碼不對（多半是打錯一個字）。
 * 檢查碼只有 2 位元，抓得到大約四分之三的打錯；真正的把關是伺服器（位置不存在就是不存在）。
 */
export async function parseCode(text) {
    const chars = cleanCode(text);
    if (chars.length !== CODE_LENGTH) return { ok: false, error: 'length' };
    const values = [];
    for (let i = 0; i < chars.length; i++) {
        const value = ALPHABET.indexOf(chars[i]);
        if (value < 0) return { ok: false, error: 'badchar' };
        values.push(value);
    }
    const bit = i => (values[Math.floor(i / 5)] >> (4 - (i % 5))) & 1;
    const bytes = new Uint8Array(16);
    for (let i = 0; i < 128; i++) bytes[i >> 3] |= bit(i) << (7 - (i & 7));
    const check = (bit(128) << 1) | bit(129);
    if (check !== await checkBits(bytes)) return { ok: false, error: 'typo' };
    return { ok: true, bytes, chars };
}

// ---------- 金鑰 ----------

async function hmac(keyBytes, data) {
    const key = await subtle().importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await subtle().sign('HMAC', key, data));
}

/** HKDF-SHA-256（RFC 5869），只用 HMAC。ikm、salt、info 都是 Uint8Array；salt 是空的就照 RFC 用 32 個 0。 */
export async function hkdf(ikm, salt, info, length) {
    const prk = await hmac(salt && salt.length ? salt : new Uint8Array(32), ikm);
    const out = new Uint8Array(length);
    let block = new Uint8Array(0);
    for (let at = 0, counter = 1; at < length; at += 32, counter++) {
        block = await hmac(prk, concat(block, info, new Uint8Array([counter])));
        out.set(block.subarray(0, Math.min(32, length - at)), at);
    }
    return out;
}

/** 只給測試看的：HKDF 的第一步（PRK）。 */
export async function hkdfExtract(ikm, salt) {
    return hmac(salt && salt.length ? salt : new Uint8Array(32), ikm);
}

/** 從代碼導出的四樣原始 bytes。**只給測試用**：App 裡用 deriveKeys，金鑰不可匯出。 */
export async function deriveRaw(codeBytes) {
    const salt = utf8(SALT);
    const [fid, auth, content, name] = await Promise.all([
        hkdf(codeBytes, salt, utf8(INFO.fid), 16),
        hkdf(codeBytes, salt, utf8(INFO.auth), 32),
        hkdf(codeBytes, salt, utf8(INFO.content), 32),
        hkdf(codeBytes, salt, utf8(INFO.name), 32)
    ]);
    return { fid, auth, content, name };
}

/**
 * 從代碼導出同步要用的東西：
 * fid 家庭在雲端的位置（十六進位 32 字）、auth 寫入憑證（base64url 43 字，放在 Authorization: Bearer）、
 * contentKey 加密內容的金鑰（AES-256-GCM）、nameKey 遮蔽檔名的金鑰（HMAC）。兩把金鑰都不可匯出。
 */
export async function deriveKeys(codeBytes) {
    const raw = await deriveRaw(codeBytes);
    const contentKey = await subtle().importKey('raw', raw.content, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const nameKey = await subtle().importKey('raw', raw.name, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    raw.content.fill(0);
    raw.name.fill(0);
    return { fid: hex(raw.fid), auth: b64url(raw.auth), contentKey, nameKey };
}

/** 一個檔在雲端的位置代號：看不出原本的檔名，同一個家庭、同一個檔名每次算都一樣。 */
export async function tagFor(nameKey, name) {
    const mac = new Uint8Array(await subtle().sign('HMAC', nameKey, utf8('v1:' + name)));
    return b64url(mac).slice(0, 22);
}

// ---------- 加密、解密 ----------

async function seal(contentKey, aad, plain) {
    const iv = randomBytes(IV_BYTES);
    const cipher = new Uint8Array(await subtle().encrypt(
        { name: 'AES-GCM', iv, additionalData: utf8(aad), tagLength: 128 }, contentKey, plain));
    return concat(new Uint8Array([FORMAT]), iv, cipher);
}

async function open(contentKey, aad, sealed) {
    if (!(sealed instanceof Uint8Array)) sealed = new Uint8Array(sealed);
    if (sealed.length < 1 + IV_BYTES + 16) throw new Error('太短，不是我們的格式');
    if (sealed[0] !== FORMAT) throw new Error('看不懂的格式版本 ' + sealed[0]);
    const iv = sealed.subarray(1, 1 + IV_BYTES);
    return new Uint8Array(await subtle().decrypt(
        { name: 'AES-GCM', iv, additionalData: utf8(aad), tagLength: 128 }, contentKey, sealed.subarray(1 + IV_BYTES)));
}

const objectAad = (fid, tag, vid) => 'babyapp/v1/obj|' + fid + '|' + tag + '|' + vid;
const manifestAad = fid => 'babyapp/v1/manifest|' + fid;

/**
 * 把一個檔包成要上傳的樣子。file = { name, type, bytes, mtime, device }。
 * 回 { sealed, hash }：sealed 是要上傳的 bytes，hash 是原始內容的 sha256（清單要記）。
 * 真檔名、類型、雜湊都在密文裡面，伺服器看不到。
 */
export async function sealObject(keys, tag, vid, file) {
    const hash = await sha256Hex(file.bytes);
    const header = utf8(JSON.stringify({
        n: file.name, t: file.type || '', h: hash, s: file.bytes.length, m: file.mtime || 0, d: file.device || ''
    }));
    const length = new Uint8Array(4);
    new DataView(length.buffer).setUint32(0, header.length, false);
    const sealed = await seal(keys.contentKey, objectAad(keys.fid, tag, vid), concat(length, header, file.bytes));
    return { sealed, hash };
}

/**
 * 解開一個下載回來的物件。解不開、被搬過位置、內容對不上都會丟錯。
 * 回 { name, type, hash, size, mtime, device, bytes }。
 */
export async function openObject(keys, tag, vid, sealed) {
    const plain = await open(keys.contentKey, objectAad(keys.fid, tag, vid), sealed);
    if (plain.length < 4) throw new Error('內容太短');
    const headerLength = new DataView(plain.buffer, plain.byteOffset, 4).getUint32(0, false);
    if (headerLength > plain.length - 4) throw new Error('表頭長度不對');
    const header = JSON.parse(fromUtf8(plain.subarray(4, 4 + headerLength)));
    const bytes = plain.slice(4 + headerLength);
    if (typeof header.n !== 'string' || await tagFor(keys.nameKey, header.n) !== tag) throw new Error('檔名跟位置對不上');
    if (await sha256Hex(bytes) !== header.h) throw new Error('內容跟雜湊對不上');
    return { name: header.n, type: header.t || '', hash: header.h, size: bytes.length, mtime: header.m || 0, device: header.d || '', bytes };
}

export async function sealManifest(keys, manifest) {
    return seal(keys.contentKey, manifestAad(keys.fid), utf8(JSON.stringify(manifest)));
}

export async function openManifest(keys, sealed) {
    const manifest = JSON.parse(fromUtf8(await open(keys.contentKey, manifestAad(keys.fid), sealed)));
    if (!manifest || manifest.v !== 1 || typeof manifest.files !== 'object' || !manifest.files) throw new Error('清單的格式不對');
    return manifest;
}
