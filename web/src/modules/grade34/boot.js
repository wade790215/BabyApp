// 三、四年級模組自己的開機（它有自己的首頁和畫面切換，不用 shell/）。兩條路進來：
//   1. 整個 App 選到三、四年級（modules/index.js 的 STANDALONE）：main.js import 這一支，再用 attachHost 交給它「換到別組」的方法。
//   2. 單獨開（試玩、tools/grade34-pack.py 打包的那一份）：旁邊的 index.html 直接載這一支，沒有別組可以換。
// 單獨開的網址：/src/modules/grade34/　加 ?debug 看錯誤、?unlock 每一關都開、?show=make&level=3 直接跳到某一關。
// 做的事跟 src/main.js 開機那一段一樣（建畫布、讀素材清單、建根節點、每幀迴圈），只是畫面換成這個模組的。
// ?sandbox＝擺設測試模式（sandbox.js）：那一支要最先 import，在任何人寫 prefs 之前把寫入換成只進記憶體。
import { Sandbox } from './sandbox.js';
import { Application } from '../../../vendor/pixi.min.mjs';
import * as ui from '../../core/ui.js';
import * as rt from '../../core/runtime.js';
import * as assets from '../../core/assets.js';
import { Store } from '../../core/store.js';
import { Sync } from '../../core/sync.js';
import { T, bindNav } from './theme.js';
import { Daily } from './daily.js';
import * as Finds from './finds.js';
import { MODULE } from './index.js';
import { Save } from './save.js';

const query = new URLSearchParams(location.search);
const errors = [];
window.__g34 = { errors, Save, Daily, Finds };
// 除錯：擺設測試模式開了沒、擋下了幾次寫入（哪些鍵）、營地上算拿到的擺設幾件
window.__g34.sandbox = {
    get on() { return Sandbox.on; },
    get writes() { return { count: Sandbox.writes.count, keys: Sandbox.writes.keys.slice() }; },
    get owned() { return Finds.ownedDeco((g, l) => Save.stars(g, l)).length; },
    /** 標籤真的看得到：從它自己一路到最上層每一層都開著、看得見、不透明度大於 0，有字，框有大小而且整個在畫面裡。 */
    get label() { return tagShown(); },
    /** 標籤的節點（檢查用）；沒有標籤是 null。 */
    get node() { return sandboxTag; },
    /** 標籤上的字現在多大（像素）；沒有標籤是 0。 */
    get font() { return sandboxTagText && sandboxTagText._g.obj ? sandboxTagText._g.obj.style.fontSize : 0; },
    /** 標籤在螢幕上的框（Pixi global＝CSS 像素）；沒有標籤回 null。 */
    get rect() {
        if (!sandboxTag) return null;
        const b = sandboxTag.getBounds();
        return { x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height };
    }
};
let sandboxTag = null;
let sandboxTagText = null;
function tagShown() {
    if (!sandboxTag || !sandboxTag.activeInHierarchy) return false;
    for (let n = sandboxTag; n; n = n.parent) {
        if (n.visible === false || n.renderable === false || n._active === false || !(n.alpha > 0)) return false;
    }
    if (!sandboxTagText || !sandboxTagText._g.text) return false;
    const b = sandboxTag.getBounds();
    return b.width > 1 && b.height > 1 && b.x >= -0.5 && b.y >= -0.5 && b.x + b.width <= window.innerWidth + 0.5 && b.y + b.height <= window.innerHeight + 0.5;
}

function report(message) {
    errors.push(message);
    console.error('[G34] ' + message);
    if (query.has('debug')) {
        const box = document.getElementById('fatal');
        box.style.display = 'block';
        box.textContent = errors.slice(-4).join('\n');
    }
}
window.addEventListener('error', e => report((e.message || '錯誤') + (e.filename ? ' @ ' + e.filename.split('/').pop() + ':' + e.lineno : '')));
window.addEventListener('unhandledrejection', e => report('Promise：' + (e.reason && e.reason.message ? e.reason.message : e.reason)));

let host = null;
/** main.js 交過來的 { groups, current, choose(id) }（寫在 modules/index.js）。單獨開的時候沒有。 */
export function attachHost(value) { host = value; }

async function boot() {
    document.body.style.background = '#' + T.bg.toString(16).padStart(6, '0');     // 從整個 App 進來時，網頁的底色本來是幼兒版的
    const pixi = new Application();
    await pixi.init({
        resizeTo: window,
        background: T.bg,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        preference: 'webgl',
        backgroundAlpha: 0      // 先建成「可以透明」的 context（Pixi 只在建的時候看這個）；營地 3D 才會用到
    });
    pixi.renderer.background.alpha = 1;       // 馬上調回不透明，別的畫面跟以前一樣；3D 舞台 attach 時才改 0
    document.body.appendChild(pixi.canvas);
    for (const type of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
        document.addEventListener(type, e => e.preventDefault(), { passive: false });
    }

    await Promise.all([assets.loadManifest(), Store.init()]);
    await assets.preload([[assets.art('mascot', 'mascot_happy'), 512]]);

    const { root, resize } = ui.createRoot(pixi);
    const safe = ui.child('SafeArea', root);
    ui.fitSafeArea(safe);

    const screens = {};
    const nav = {
        current: null,
        show(name, arg) {
            const wanted = screens[name];
            if (!wanted) return false;
            for (const key of Object.keys(screens)) if (screens[key] !== wanted) screens[key].setActive(false);
            nav.current = name;
            wanted.setActive(true);
            if (wanted.open) wanted.open(arg);
            return true;
        }
    };
    Object.defineProperty(nav, 'host', { get: () => host });       // 給大人的那一頁（screens/sync.js）用
    nav.pixi = pixi;        // 營地 3D 的舞台要用
    window.__g34.report = report;       // 每幀的錯進不了 errors（runtime 吞掉），3D 要自己叫這個
    bindNav(nav);
    for (const name of Object.keys(MODULE.screens)) {
        try {
            screens[name] = MODULE.screens[name](safe, nav);
        } catch (e) {
            report('畫面 ' + name + ' 建不起來：' + (e && e.stack ? e.stack : e));
        }
    }
    Object.assign(window.__g34, { pixi, nav, screens, root, Sync, Store });
    // 雲端同步：進度的檔進來只是合併（每關取星星多的），什麼畫面都可以收，所以一律說自己在「首頁」
    // 先開同步再接進度：同步要先聽著檔案櫃，進度那個檔一寫它才知道要傳
    // 擺設測試模式：不開同步、不接檔案櫃（這次做的事只在記憶體裡）
    if (!Sandbox.on) Sync.start({ current: 'home' }).then(() => Save.attach()).catch(e => console.warn('[G34] 同步沒開起來', e));
    let placeTag = () => {};
    if (Sandbox.on) {
        // 每一個畫面都看得到的小標籤：不接點擊、不進最下面 4%。每次檢查都先試左下角（營地左下沒有鈕）；
        // 那一頁的左下有點得到的東西或字（大廳的隊員、關卡的復原鈕、標題、鋼琴的音名…）就依序試右下、上面正中間那一條窄的、下面正中間、
        // 再沿著上面那一排和下面那一排橫著找空的；全部都被擋就挑壓到最少的那一個。
        sandboxTag = ui.rounded('SandboxTag', safe, T.coral, 0.92, 22);
        const tagText = ui.text('Text', sandboxTag, Sandbox.label, 26, T.dark, { bestFit: [11, 26] });
        sandboxTagText = tagText;
        ui.anchor(tagText, [0.05, 0.06], [0.95, 0.94]);
        sandboxTag.setInteractable(false);
        // 位置（錨點，y 從下面算）：左下、右下、上面正中間、下面正中間；都被擋才往下試：上面那一排和下面那一排各從左到右每 1% 一格，
        // 還是都被擋（例如上面是標題和兩顆鈕、下面是一整行提示）就在下面往上數一條一條矮一點的橫帶（每 1.5% 一條），每條從左到右每 2% 一格
        const SPOTS = [[[0.008, 0.045], [0.228, 0.1]], [[0.772, 0.045], [0.992, 0.1]], [[0.39, 0.96], [0.61, 0.996]], [[0.39, 0.045], [0.61, 0.1]]];
        for (let x = 0.2; x <= 0.561; x += 0.01) SPOTS.push([[x, 0.96], [x + 0.22, 0.996]]);
        for (let x = 0.2; x <= 0.561; x += 0.01) SPOTS.push([[x, 0.045], [x + 0.22, 0.1]]);
        for (let y = 0.115; y <= 0.3; y += 0.015) for (let x = 0.008; x <= 0.772; x += 0.02) SPOTS.push([[x, y], [x + 0.22, y + 0.045]]);
        // 上面兩排都滿、下面整塊都不能擋的畫面（鋼琴有曲子可以選的時候）才會試到這裡：第二排右邊、第二排中間偏右、中間偏左。新的一律接在最後面，別的畫面才不會跟著換位置
        SPOTS.push([[0.73, 0.848], [0.95, 0.898]], [[0.62, 0.864], [0.84, 0.904]], [[0.28, 0.864], [0.5, 0.904]]);
        const BLOCK_WEIGHT = 10;
        let spot = -1;
        const W = () => window.innerWidth, H = () => window.innerHeight;
        /**
         * 這一頁現在擋路的東西：點得到的（整個畫面那麼大的不算：那是接空白處的）和看得見的字，每一個是 [x0, y0, x1, y1, 算幾樣（沒寫是 1）]。
         * 這裡看不出來的由畫面自己說：畫面的根節點可以有 tagHints()，回 { blocks, skip }——
         *   blocks＝不是 Pixi 的鈕、但也不能壓到的幾塊（螢幕上的框 { x0, y0, x1, y1 }，例如琴鍵）；真的沒地方放時寧可壓別的，所以一塊算 BLOCK_WEIGHT 樣
         *   skip＝現在整個被不透明的面板蓋住的節點（看不到也點不到，不用讓）
         */
        const obstacles = () => {
            const w = W(), h = H(), now = screens[nav.current], hints = (now && now.tagHints && now.tagHints()) || {}, skip = hints.skip || [];
            const out = (hints.blocks || []).map(b => [b.x0, b.y0, b.x1, b.y1, BLOCK_WEIGHT]);
            const walk = (n, clickable) => {
                if (!n || n === sandboxTag || skip.indexOf(n) >= 0 || n.visible === false || n._active === false || n.alpha === 0) return;
                if (clickable && n.eventMode === 'static' && n.label !== 'hit') {
                    const b = n.getBounds();
                    if (b.width > 0 && b.height > 0 && b.width < w * 0.9 && b.height < h * 0.9) out.push([b.x, b.y, b.x + b.width, b.y + b.height]);
                }
                if (n.style && typeof n.text === 'string' && n.text !== '') {      // Pixi 的文字（ui.text 裡面那一個、畫面自己畫的音名也是）：框是整行（含上下的空），算字的墨的範圍
                    const b = n.getBounds(), dy = b.height * 0.15;
                    if (b.width > 12) out.push([b.x + 6, b.y + dy, b.x + b.width - 6, b.y + b.height - dy]);
                }
                const kids = clickable && n.interactiveChildren !== false;
                for (const c of n.children || []) walk(c, kids);
            };
            walk(now, true);
            return out;
        };
        /** 標籤（照 SPOTS[i] 擺的話，外面留 6 像素的縫）疊到幾樣擋路的東西。 */
        const hitsAt = (i, list) => {
            ui.anchor(sandboxTag, SPOTS[i][0], SPOTS[i][1]);        // 先擺上去量（下面 placeTag 會擺回選好的那一個）
            ui.flushLayout();
            const tb = sandboxTag.getBounds(), x0 = tb.x - 6, x1 = tb.x + tb.width + 6, y0 = tb.y - 6, y1 = tb.y + tb.height + 6;
            let hits = 0;
            for (const r of list) if (r[0] < x1 && r[2] > x0 && r[1] < y1 && r[3] > y0) hits += r[4] || 1;
            return hits;
        };
        placeTag = () => {
            const list = obstacles();
            let best = 0, fewest = Infinity;
            for (let i = 0; i < SPOTS.length && fewest > 0; i++) {
                const hits = hitsAt(i, list);
                if (hits < fewest) { best = i; fewest = hits; }
            }
            spot = best;
            ui.anchor(sandboxTag, SPOTS[spot][0], SPOTS[spot][1]);      // 字是 bestFit，窄的那一條會自己縮小
        };
        window.__g34.sandboxSpot = () => spot;
    }
    Save.onChanged(() => { const now = screens[nav.current]; if (!now) return; if (now.refresh) now.refresh(); else if ((nav.current === 'hub' || nav.current === 'sync' || nav.current === 'book') && now.open) now.open(); });

    resize();
    pixi.renderer.on('resize', resize);
    window.addEventListener('resize', () => {
        const wanted = Math.min(window.devicePixelRatio || 1, 2);
        if (Math.abs(wanted - pixi.renderer.resolution) > 0.01) pixi.renderer.resize(window.innerWidth, window.innerHeight, wanted);
    });
    window.addEventListener('orientationchange', () => setTimeout(resize, 50));

    ui.goLive();
    const jump = query.get('show');
    const plain = ['camp', 'hub', 'book', 'build', 'dressup', 'sync', 'words', 'soundlab', 'piano', 'clarinet'];      // 這幾頁不吃「第幾關」
    if (jump && screens[jump]) nav.show(jump, plain.indexOf(jump) >= 0 ? undefined : jump === 'map' ? query.get('game') || 'make' : Math.max(0, (parseInt(query.get('level'), 10) || 1) - 1));
    else nav.show(MODULE.start);

    let tagWait = 0;
    pixi.ticker.add(ticker => {
        rt.tick(ticker.deltaMS / 1000);
        ui.flushLayout();
        if (sandboxTag && (tagWait -= ticker.deltaMS) <= 0) { tagWait = 400; placeTag(); ui.flushLayout(); }      // 擺設測試模式的標籤：每 0.4 秒看一次有沒有擋到這一頁的鈕
    });
    const loading = document.getElementById('loading');
    loading.style.opacity = '0';
    setTimeout(() => loading.remove(), 350);
}

boot().catch(e => {
    report('開不起來：' + (e && e.stack ? e.stack : e));
    const box = document.getElementById('fatal');
    box.style.display = 'block';
    box.textContent = '開不起來：' + (e && e.message ? e.message : e);
});
