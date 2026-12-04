// 素材：清單（manifest.json）、圖（Texture）、聲音檔的位址。
//
// 圖一律「要用才載」：卡片圖是 1024 見方，瀏覽器不像 Unity 會壓縮貼圖，77 張全放進顯示卡要三百多 MB，
// 平板撐不住。所以每張圖載入時可以指定最長邊（格子裡的小圖 512 就夠），而且有上限：
// 超過就把「現在沒有任何開著的畫面在用」的舊圖丟掉，哪天又要用再載回來。
import { Texture, ImageSource, CanvasSource } from '../../vendor/pixi.min.mjs';
import { Store } from './store.js';

const BASE = 'assets/';

let manifest = null;

export async function loadManifest() {
    const res = await fetch(BASE + 'manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('讀不到 assets/manifest.json（先跑 python tools/web-manifest.py）');
    manifest = await res.json();
    return manifest;
}

export function getManifest() {
    return manifest;
}

/** 素材的網址（相對路徑 → 可以拿去 fetch 的位址）。 */
export function url(path) {
    return path ? BASE + path : null;
}

/** 卡片以外的圖：art('ui', 'icon_house') → 'ui/icon_house.png'；沒有就 null。 */
export function art(group, name) {
    const table = manifest && manifest.art && manifest.art[group];
    return (table && table[name.toLowerCase()]) || null;
}

/** 小熊台詞與歌名語音：prompt('prompt_where') → 路徑或 null。 */
export function prompt(name) {
    return (manifest && manifest.prompts && manifest.prompts[name.toLowerCase()]) || null;
}

export function sfx(name) {
    return (manifest && manifest.sfx && manifest.sfx[name.toLowerCase()]) || null;
}

/** 兒歌旋律：song('twinkle') → 'audio/songs/melody_twinkle.wav'。 */
export function song(id) {
    return (manifest && manifest.songs && manifest.songs['melody_' + id.toLowerCase()]) || null;
}

// ---------- 圖 ----------

// 上限：大約等於 24 張 1024 的圖（96 MB 的顯示記憶體）。常駐的圖（圖示、小熊）不算在內也不會被丟。
const PIXEL_BUDGET = 24 * 1024 * 1024;

const cache = new Map(); // key → Entry
let clock = 0;

class Entry {
    constructor(key) {
        this.key = key;
        this.texture = null;
        this.promise = null;
        this.pixels = 0;
        this.last = 0;
        this.persistent = false;
        this.users = new Set(); // 用到這張圖的 Node
    }
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('圖載不進來：' + src));
        img.src = src;
    });
}

/** 圖的來源：一般素材是網址；本機的檔（家人照片）先從檔案櫃拿出來，做成暫時的網址，載完就收掉。 */
async function loadPicture(path) {
    if (!Store.isLocal(path)) return loadImage(url(path));
    const blob = await Store.read(path);
    if (!blob) throw new Error('本機的圖不見了：' + path);
    const temporary = URL.createObjectURL(blob);
    try {
        return await loadImage(temporary);
    } finally {
        URL.revokeObjectURL(temporary);
    }
}

/**
 * 一段素材的原始內容（聲音用）。一般素材用抓的；local: 開頭的從這台裝置的檔案櫃拿。拿不到會丟例外。
 */
export async function bytes(path) {
    if (Store.isLocal(path)) {
        const blob = await Store.read(path);
        if (!blob) throw new Error('本機的檔不見了');
        return blob.arrayBuffer();
    }
    const res = await fetch(url(path));
    if (!res.ok) throw new Error(res.status);
    return res.arrayBuffer();
}

// ---------- 加工過的圖 ----------
//
// 同一張圖檔「過一道手」之後的版本（現在只有一種：小熊換毛色，core/fur.js）。寫成一個特別的路徑
// '~名字=參數~原本的路徑'，跟一般的圖走同一條路：一樣快取、一樣算在上限裡、一樣會被丟掉再載回來。
// 加工的函式拿到的是縮好尺寸之後的 ImageData，直接改它的像素。

const transforms = new Map(); // 名字 → (ImageData, 參數) => void
const TRANSFORMED = /^~(\w+)=([^~]*)~(.+)$/;

export function registerTransform(name, fn) {
    transforms.set(name, fn);
}

/** 「path 這張圖用 name 加工過（參數 arg）」的路徑。 */
export function transformed(name, arg, path) {
    return path ? '~' + name + '=' + arg + '~' + path : null;
}

async function build(asked, maxSize) {
    const parts = TRANSFORMED.exec(asked);
    const transform = parts ? transforms.get(parts[1]) : null;
    const path = parts ? parts[3] : asked;
    const img = await loadPicture(path);
    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    const shrink = maxSize > 0 && longest > maxSize;
    if (shrink || transform) {
        const k = shrink ? maxSize / longest : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
        const c2d = canvas.getContext('2d', transform ? { willReadFrequently: true } : undefined);
        c2d.imageSmoothingEnabled = true;
        c2d.imageSmoothingQuality = 'high';
        c2d.drawImage(img, 0, 0, canvas.width, canvas.height);
        if (transform) {
            const image = c2d.getImageData(0, 0, canvas.width, canvas.height);
            transform(image, parts[2]);
            c2d.putImageData(image, 0, 0);
        }
        return new Texture({ source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: true }) });
    }
    return new Texture({ source: new ImageSource({ resource: img, autoGenerateMipmaps: true }) });
}

/**
 * 載一張圖。maxSize 是最長邊（0 = 原尺寸）。回傳 Promise<Texture|null>，載不到是 null 不是丟例外。
 * user 是用這張圖的 Node（有給的話，圖被丟掉時會通知它）。
 */
export function texture(path, maxSize = 512, options = {}) {
    if (!path) return Promise.resolve(null);
    const key = path + '@' + maxSize;
    let entry = cache.get(key);
    if (!entry) {
        entry = new Entry(key);
        cache.set(key, entry);
        entry.promise = build(path, maxSize).then(tex => {
            entry.texture = tex;
            entry.pixels = tex.source.pixelWidth * tex.source.pixelHeight;
            return tex;
        }, err => {
            console.warn('[BabyApp] ' + err.message);
            cache.delete(key);
            return null;
        });
    }
    entry.last = ++clock;
    if (options.persistent) entry.persistent = true;
    if (options.user) entry.users.add(options.user);
    return entry.promise;
}

/** 已經載好的圖馬上拿得到；還沒載好回 null（不會觸發載入）。 */
export function textureNow(path, maxSize = 512) {
    const entry = path ? cache.get(path + '@' + maxSize) : null;
    if (entry && entry.texture) {
        entry.last = ++clock;
        return entry.texture;
    }
    return null;
}

/** Node 不再用某張圖了（換圖時叫）。 */
export function release(path, maxSize, user) {
    const entry = path ? cache.get(path + '@' + maxSize) : null;
    if (entry) entry.users.delete(user);
}

/** 開機時先載好、之後永遠留著的圖（圖示、小熊、配件…）。items 是 [路徑, 最長邊] 的陣列。 */
export function preload(items) {
    return Promise.all(items.filter(i => i && i[0]).map(([path, size]) => texture(path, size, { persistent: true })));
}

/** 不用再永遠留著了（小熊換了毛色，舊顏色那幾張）：之後超過上限就會跟別的圖一樣被丟掉。 */
export function unpin(path, maxSize) {
    const entry = path ? cache.get(path + '@' + maxSize) : null;
    if (entry) entry.persistent = false;
}

/** 換畫面時叫：超過上限就從最久沒用的開始丟，但只丟沒有任何開著的 Node 在用的。 */
export function trim() {
    let total = 0;
    const candidates = [];
    for (const entry of cache.values()) {
        if (!entry.texture || entry.persistent) continue;
        total += entry.pixels;
        candidates.push(entry);
    }
    if (total <= PIXEL_BUDGET) return;
    candidates.sort((a, b) => a.last - b.last);
    for (const entry of candidates) {
        if (total <= PIXEL_BUDGET) break;
        let inUse = false;
        for (const user of entry.users) {
            if (user.activeInHierarchy) { inUse = true; break; }
        }
        if (inUse) continue;
        for (const user of entry.users) {
            if (user._textureEvicted) user._textureEvicted(entry.key);
        }
        total -= entry.pixels;
        cache.delete(entry.key);
        entry.texture.destroy(true);
    }
}
