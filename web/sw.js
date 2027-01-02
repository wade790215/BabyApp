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
// （年齡組自己資料夾裡的 art/ 也是圖，跟素材一樣在背景慢慢存，不要讓每一台安裝時都先抓它）
const isCore = path => (!path.startsWith('assets/') && path.indexOf('/art/') < 0) || path === 'assets/manifest.json';
const listed = path => Object.prototype.hasOwnProperty.call(FILES, path);
const INDEX = 'index.html';
const isIndex = path => path === INDEX || path.slice(-(INDEX.length + 1)) === '/' + INDEX;

// Cloudflare Pages 的網址規則（2026-12-26 查官方文件、線上看過）：
//   任何一層的 xxx/index.html → 308 轉到 xxx/；xxx/yyy.html → 308 轉到 xxx/yyy（不帶副檔名才是它送檔的網址）。
// 所以 index.html 一律直接抓資料夾的網址（兩邊的伺服器都是直接給、不轉址）；
// 其他 .html 照原本的路徑抓，允許「轉到不帶 .html 的同一個網址」這一種轉址（見 download）。
const folderOf = path => path.slice(0, path.length - INDEX.length) || './';
const addressOf = path => new URL(isIndex(path) ? folderOf(path) : path, self.registration.scope).href;
const keyOf = path => new URL(path + '?h=' + FILES[path], self.registration.scope).href;

/** 抓這個檔時「預期中」的轉址會轉到哪裡（Cloudflare 的那種）；不該轉址的回 null。 */
function expectedRedirect(path) {
    if (isIndex(path)) return addressOf(path);
    if (path.slice(-5) === '.html') return new URL(path.slice(0, -5), self.registration.scope).href;
    return null;
}

/** 轉址之後最後拿到的網址是不是預期中那一個：同一個網站、同一條路徑（查詢字串不管）。 */
function redirectOk(path, finalAddress) {
    const expected = expectedRedirect(path);
    if (!expected || !finalAddress) return false;
    const want = new URL(expected), got = new URL(finalAddress);
    return got.origin === want.origin && got.pathname === want.pathname;
}

/**
 * 請求的網址 → 清單裡的路徑；不是這個網站的、不在清單裡的回 null。
 * 資料夾的網址（xxx/）算 xxx/index.html；不帶副檔名的 xxx/yyy 清單裡沒有、但有 xxx/yyy.html 的，算那一個
 * （Cloudflare 上這兩種才是網址列真的會出現的樣子，離線時也要接得住）。
 */
function pathOf(address) {
    const url = new URL(address);
    const scope = new URL(self.registration.scope);
    if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return null;
    let path = decodeURIComponent(url.pathname.slice(scope.pathname.length));
    if (path === '' || path.slice(-1) === '/') path += INDEX;
    else if (!listed(path) && listed(path + '.html')) path += '.html';
    return listed(path) ? path : null;
}

/** 內容的指紋：SHA-1 的前 12 個十六進位字（跟 tools/web-pack.py 算的一樣）。 */
async function fingerprint(buffer) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', buffer));
    return Array.from(digest.slice(0, 6), byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * 上網抓一個檔。內容的指紋跟清單對得上才存進快取（對不上＝伺服器上是別的版本，存了會一直用到錯的）。
 * 回傳 { response, stored }；抓不到（沒網路、404、不該有的轉址）回 null。
 * 用 cache: 'reload' 跳過瀏覽器自己的 HTTP 快取：會走到這裡就是快取裡沒有這個版本，一定要拿伺服器上現在的。
 *
 * 轉址（2026-12-26 改）：以前一律不收，有兩個理由，現在都還在：
 *   1. 瀏覽器規定「轉址過的回應」（response.redirected）不能拿來回答開網頁的請求（導覽），會直接變成網路錯誤；
 *      存進快取的回應也帶著這個記號，離線時一樣開不起來。
 *   2. 轉到哪裡是伺服器決定的，可能是別的檔、登入頁、錯誤頁，存起來就會一直用錯的。
 * 但 Cloudflare 把 xxx/yyy.html 一律 308 轉到 xxx/yyy，一律不收的話這種檔永遠抓不到、核心抓不齊、新版永遠裝不起來。
 * 所以現在：只收「同一個網站、轉到預期中那個網址」的轉址（redirectOk），內容照樣要跟清單的指紋一樣（擋住理由 2），
 * 而且不管有沒有轉址，存進快取、交出去的都是照內容重新做的一個乾淨的回應（沒有轉址的記號，擋住理由 1）。
 */
async function download(cache, path) {
    try {
        const response = await fetch(addressOf(path), { cache: 'reload' });
        if (!response.ok) return null;
        if (response.redirected && !redirectOk(path, response.url)) return null;
        const buffer = await response.arrayBuffer();
        const stored = (await fingerprint(buffer)) === FILES[path];
        const clean = new Response(buffer, { status: response.status, statusText: response.statusText, headers: response.headers });
        if (stored) await cache.put(keyOf(path), clean.clone());
        return { response: clean, stored };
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
