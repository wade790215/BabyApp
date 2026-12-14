// 離線用的 Service Worker：把整個網站的檔存在這台裝置上，之後沒有網路也打得開、也有圖有聲音。
//
// 這個檔在 web/ 裡是「樣板」：FILES 是空的，什麼都不做（本機開發用的 localhost 也不會註冊它）。
// tools/web-pack.py 打包時把下面那一行換成真的清單——每個檔的路徑與內容的指紋——寫到 Builds/web-site/sw.js。
// 所以網站只要有任何一個檔變了，這個檔的內容就跟著變，瀏覽器下次開的時候就知道要更新。
//
// 做法：
//   - 快取裡每一筆的名字是「路徑?h=指紋」。檔案換了＝指紋換了＝另一筆，舊的在啟用時清掉；
//     沒變的檔不會重抓，改版只會下載有變的那幾個。
//   - 安裝時只抓「核心」（網頁、程式、素材清單，幾 MB），所以裝得很快、不容易失敗。
//   - 其他的圖與聲音：用到的時候先找快取，沒有才上網抓、順便存起來。
//     網頁那邊（src/core/offline.js）開機後會在背景把還沒存的一個一個要過來，全部存完就能整個離線玩。
//   - 不在清單裡的網址（別的網站、清單外的檔）一律不管，照平常走網路。
//   - 改版：新的 sw.js 裝好之後先等著，不會在小孩玩到一半時把檔案換掉（新舊程式混在一起會壞）。
//     下一次打開網頁時，網頁在開機的最前面發現有新的在等，叫它接手（'activate'）然後自己重新整理一次。
//     所以改版之後要「開兩次」才會看到新的：第一次在背景下載，第二次才換。
const FILES = /*__FILES__*/{}/*__END__*/;

const CACHE = 'babyapp-files';
// 安裝時一定要抓到的：素材（assets/ 底下）以外的全部，加上素材清單
const isCore = path => !path.startsWith('assets/') || path === 'assets/manifest.json';
// Cloudflare 會把 /index.html 轉址到 /，轉址來的回應不能拿來回答「開網頁」的請求，所以首頁直接抓 ./
const addressOf = path => new URL(path === 'index.html' ? './' : path, self.registration.scope).href;
const keyOf = path => new URL(path + '?h=' + FILES[path], self.registration.scope).href;

/** 請求的網址 → 清單裡的路徑；不是這個網站的、不在清單裡的回 null。 */
function pathOf(address) {
    const url = new URL(address);
    const scope = new URL(self.registration.scope);
    if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return null;
    let path = decodeURIComponent(url.pathname.slice(scope.pathname.length));
    if (path === '') path = 'index.html';
    return Object.prototype.hasOwnProperty.call(FILES, path) ? path : null;
}

/** 內容的指紋：SHA-1 的前 12 個十六進位字（跟 tools/web-pack.py 算的一樣）。 */
async function fingerprint(buffer) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', buffer));
    return Array.from(digest.slice(0, 6), byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * 上網抓一個檔。內容的指紋跟清單對得上才存進快取（對不上＝伺服器上是別的版本，存了會一直用到錯的）。
 * 回傳 { response, stored }；抓不到（沒網路、404）回 null。
 * 用 cache: 'reload' 跳過瀏覽器自己的 HTTP 快取：會走到這裡就是快取裡沒有這個版本，一定要拿伺服器上現在的。
 */
async function download(cache, path) {
    try {
        const response = await fetch(addressOf(path), { cache: 'reload' });
        if (!response.ok || response.redirected) return null;
        const stored = (await fingerprint(await response.clone().arrayBuffer())) === FILES[path];
        if (stored) await cache.put(keyOf(path), response.clone());
        return { response, stored };
    } catch (e) {
        return null;
    }
}

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        const core = Object.keys(FILES).filter(isCore);
        // 一次抓幾個，不要幾十個請求同時擠出去
        for (let i = 0; i < core.length; i += 6) {
            const results = await Promise.all(core.slice(i, i + 6).map(async path => {
                if (await cache.match(keyOf(path))) return true;
                const got = await download(cache, path);
                return !!(got && got.stored);
            }));
            if (results.includes(false)) throw new Error('核心的檔沒抓齊，下次再裝');
        }
        // 這裡不叫 skipWaiting：有舊版在跑的話先等著，由網頁在下次開機時叫它接手（見最上面的說明）。
        // 第一次裝的時候沒有舊版，瀏覽器會直接啟用它。
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        const wanted = new Set(Object.keys(FILES).map(keyOf));
        for (const request of await cache.keys()) {
            if (!wanted.has(request.url)) await cache.delete(request);
        }
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;
    // 雲端同步的 API 一律不管、不存：它本來就不在清單裡，這一行只是保險
    if (new URL(event.request.url).pathname.includes('/api/')) return;
    const path = pathOf(event.request.url);
    if (!path) return;
    event.respondWith((async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(keyOf(path));
        if (cached) return cached;
        const got = await download(cache, path);
        return got ? got.response : Response.error();
    })());
});

self.addEventListener('message', event => {
    if (!event.data) return;
    // 網頁說「換你了」：等著的新版接手
    if (event.data.type === 'activate') {
        event.waitUntil(self.skipWaiting());
        return;
    }
    // 網頁問「離線的檔存了多少」：回 { total, cached, missing }（missing 是還沒存的路徑）
    if (event.data.type !== 'status' || !event.ports[0]) return;
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        const have = new Set((await cache.keys()).map(request => request.url));
        const paths = Object.keys(FILES);
        const missing = paths.filter(path => !have.has(keyOf(path)));
        event.ports[0].postMessage({ total: paths.length, cached: paths.length - missing.length, missing });
    })());
});
