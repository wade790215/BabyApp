// 離線：註冊 Service Worker（web/sw.js），再在背景把還沒存到這台裝置上的圖與聲音一個一個要過來。
// 全部存完之後，沒有網路也能整個玩（加到主畫面的話就像一個裝好的 App）。
//
// Service Worker 只有在 HTTPS 的網址上才有，所以：
//   - 放在 Cloudflare 的那一份會自動開。
//   - 本機開發（http://localhost）不開，免得改了程式卻一直看到快取裡的舊版；以前開過的也會順手拆掉。
//     要在本機測離線：用打包好的那一份（python tools/web-serve.py 8138 Builds/web-site），網址加 ?sw。
//   - 區網的 http://192.168.x.x 瀏覽器根本不給用，那裡就是沒有離線。
//
// 存檔的事都是 sw.js 在做：這裡只是「把還沒存的檔抓一次」，請求經過 sw.js 時它就順手存起來了。
//
// 改版：新的 sw.js 在背景裝好之後會等著。applyUpdate() 在開機的最前面看有沒有在等的，有就叫它接手、
// 重新整理一次——所以新舊程式不會混在一起，也不會在玩到一半時換版。

const state = {
    /** 這個瀏覽器、這個網址有沒有離線功能。 */
    supported: false,
    /** 總共幾個檔、已經存了幾個。total 是 0 表示還不知道（或 sw.js 是沒有清單的樣板）。 */
    total: 0,
    cached: 0
};

const listeners = new Set();
const changed = () => { for (const fn of [...listeners]) fn(state); };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function ask(worker, message) {
    return new Promise(resolve => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => resolve(null), 5000);
        channel.port1.onmessage = e => { clearTimeout(timer); resolve(e.data); };
        worker.postMessage(message, [channel.port2]);
    });
}

async function fill() {
    const registration = await navigator.serviceWorker.ready;
    // 第一次來：等 sw.js 接手這一頁（它裝好就會接手），不然請求不會經過它
    for (let i = 0; i < 50 && !navigator.serviceWorker.controller; i++) await sleep(200);
    if (!registration.active || !navigator.serviceWorker.controller) return;

    const status = await ask(registration.active, { type: 'status' });
    if (!status) return;
    state.total = status.total;
    state.cached = status.cached;
    changed();

    // 一次兩個、慢慢來：小孩正在玩，不要跟他要用的圖和聲音搶網路
    const queue = status.missing.slice();
    let failures = 0;
    const worker = async () => {
        while (queue.length > 0 && failures < 8) {
            const path = queue.shift();
            try {
                const response = await fetch(path === 'index.html' ? './' : path);
                await response.arrayBuffer();
                if (response.ok) {
                    state.cached++;
                    changed();
                } else failures++;
            } catch (e) {
                failures++; // 多半是沒網路了：這次先不抓，下次開再接著抓
            }
        }
    };
    await Promise.all([worker(), worker()]);

    // 最後跟 sw.js 對一次帳（有些檔可能是玩的時候順便存到的）
    const final = await ask(registration.active, { type: 'status' });
    if (final) {
        state.total = final.total;
        state.cached = final.cached;
        changed();
    }
}

const wanted = () => location.protocol === 'https:' || new URLSearchParams(location.search).has('sw');

/**
 * 叫等著的新版接手，它接手之後整頁重新整理。回傳 Promise<boolean>：true＝正要重新整理了。
 * 等不到（3 秒）就算了，照舊版繼續（下次開機再換）。
 */
function swap(registration) {
    return new Promise(resolve => {
        if (!registration.waiting) { resolve(false); return; }
        const timer = setTimeout(() => resolve(false), 3000);
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            clearTimeout(timer);
            resolve(true);
            location.reload();
        }, { once: true });
        registration.waiting.postMessage({ type: 'activate' });
    });
}

// 「現在可以直接換成新版嗎」：main.js 給的（開機之後還沒離開過首頁才可以）。沒給就一律不換。
let canSwapNow = null;

/**
 * 這次開著的時候新版在背景裝好了：如果人還在首頁、還沒開始玩，就直接換過去（2026-12-14）。
 * 不這樣的話，這一次從頭到尾都是舊程式——而沒存在這台上的圖是當場上網抓的，抓到的是新圖，
 * 舊程式配新圖會壞（小熊重畫之後很久沒開的裝置：頭和身體被拉寬、耳朵手腳不見）。
 * 已經進了別的畫面就不換，照原本的規則等下次開機。
 */
function watchForUpdate(registration) {
    // 這台上本來沒有舊版（第一次裝）：新的會自己接手，沒有東西要換
    if (!navigator.serviceWorker.controller) return;
    const track = worker => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
            if (worker.state !== 'installed' || !registration.waiting) return;
            state.updateReady = true;
            if (canSwapNow && canSwapNow()) swap(registration).then(done => { if (done) state.swapped = true; });
        });
    };
    track(registration.installing);
    registration.addEventListener('updatefound', () => track(registration.installing));
}

export const Offline = {
    get state() { return state; },

    /**
     * 開機的最前面叫：上次開的時候如果在背景裝好了新版，現在換過去並重新整理。
     * 回傳 Promise<boolean>：true ＝正要重新整理了，開機不用再往下做。
     */
    async applyUpdate() {
        if (!('serviceWorker' in navigator) || !wanted() || !navigator.serviceWorker.controller) return false;
        try {
            const registration = await navigator.serviceWorker.getRegistration();
            if (!registration || !registration.waiting) return false;
            return await swap(registration);
        } catch (e) {
            return false;
        }
    },

    onChanged(fn) { listeners.add(fn); },
    offChanged(fn) { listeners.delete(fn); },

    /**
     * 開機時叫一次。不會擋住開機：註冊與下載都在背景做。
     * canSwap（可以不給）：回傳「現在可以直接換成新版嗎」的函式，見 watchForUpdate。
     */
    start(canSwap) {
        canSwapNow = canSwap || null;
        if (!('serviceWorker' in navigator)) return;
        if (!wanted()) {
            // 本機開發：以前開過的拆掉，免得一直看到舊版
            navigator.serviceWorker.getRegistrations()
                .then(list => { for (const registration of list) registration.unregister(); })
                .catch(() => {});
            return;
        }
        state.supported = true;
        navigator.serviceWorker.register('sw.js')
            .then(registration => watchForUpdate(registration))
            // 等畫面都建好、小孩開始玩了再開始抓
            .then(() => sleep(3000))
            .then(fill)
            .catch(e => console.warn('[BabyApp] 離線功能開不起來：', e && e.message ? e.message : e));
    }
};
