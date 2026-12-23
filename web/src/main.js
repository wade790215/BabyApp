// 整支 App 的入口，對應 Unity 的 AppRoot ＋ Builder 的 BuildScene。
// 只有一頁，各個畫面用開關顯示切換，所以不會有載入畫面，小孩按下去就立刻有反應。
import { Application } from '../vendor/pixi.min.mjs';
import * as ui from './core/ui.js';
import * as rt from './core/runtime.js';
import * as assets from './core/assets.js';
import { AppSettings } from './core/settings.js';
import { Store } from './core/store.js';
import { Offline } from './core/offline.js';
import { mascotArt } from './core/mascot.js';
import { createVeil, VEIL_AUTO, VEIL_CLOSE } from './core/veil.js';
import { AgePresets, ageBand, applyAge } from './core/agelevels.js';
const AgeLevels = { presets: AgePresets, band: ageBand, apply: applyAge };

// 畫面的名字＝ src/screens/ 底下的檔名。每個檔 export 一個 create(parent, app)，回傳那個畫面的 Node。
// 還沒寫的畫面就是檔案不在，首頁（小熊的家和街上）那樣東西點了只會彈一下。
// family（家長編輯家人相片卡）、studio（錄音室）、help（給大人看的說明）、sync（雲端同步）從設定頁進去，首頁沒有它們的入口。
// 畫面照這個順序建；設定頁建的時候用 app.has(…) 決定那幾個入口要不要出現，所以它們要排在 settings 前面。
// 2026-12-14 第二階段：沒有資料夾的選單頁了（brain、bearhome、outing、more 都拿掉了），每個玩法的入口都是首頁場景裡的一樣東西
// （core/homerooms.js），回家鈕都是 app.goHome()。
const SCREEN_NAMES = [
    'home', 'deckpick', 'deck', 'touch', 'find', 'count', 'match', 'puzzle', 'sort', 'listen',
    'paint', 'feed', 'dress', 'site', 'song', 'care', 'routine', 'shop', 'blocks', 'wolf', 'memory', 'pattern', 'family', 'studio', 'help', 'sync', 'settings'
];

const errors = [];
window.__babyapp = { errors };
// 除錯用：?debug 時可以直接從 Console 放檔進檔案櫃（驗雲端同步要用）
if (new URLSearchParams(location.search).has('debug')) {
    window.__babyapp.Store = Store;
    window.__babyapp.Offline = Offline;   // 設定頁那行離線的小字拿掉了（2026-12-14），存了幾個檔看 Offline.state
    window.__babyapp.AgeLevels = AgeLevels;   // 年齡開關：presets、band()、apply(band)（2026-12-23）
}

function report(message) {
    errors.push(message);
    console.error('[BabyApp] ' + message);
    if (new URLSearchParams(location.search).has('debug')) {
        const box = document.getElementById('fatal');
        box.style.display = 'block';
        box.textContent = errors.slice(-4).join('\n');
    }
}
window.addEventListener('error', e => report((e.message || '錯誤') + (e.filename ? ' @ ' + e.filename.split('/').pop() + ':' + e.lineno : '')));
window.addEventListener('unhandledrejection', e => report('Promise：' + (e.reason && e.reason.message ? e.reason.message : e.reason)));

/**
 * 畫面的檔 src/screens/{name}.js 在不在。只在那個畫面載不進來的時候才問。
 * 「在」＝伺服器回 200 而且說它是程式（Cloudflare Pages 對不存在的網址會回首頁那份 HTML、狀態也是 200，
 * 所以要連類型一起看）。問不到（沒有網路）也當成在：畫面載不進來又查不出原因，寧可講出來，不要安靜地少一格。
 */
async function screenFileExists(name) {
    try {
        const response = await fetch(new URL('./screens/' + name + '.js', import.meta.url), { cache: 'no-store' });
        if (!response.ok) return false;
        return /javascript|ecmascript/i.test(response.headers.get('content-type') || '');
    } catch (e) {
        return true;
    }
}

async function boot() {
    // 上次開的時候在背景裝好了新版的話，先換過去、重新整理一次（見 core/offline.js）
    if (await Offline.applyUpdate()) return;
    const pixi = new Application();
    await pixi.init({
        resizeTo: window,
        background: AppSettings.backgroundColor,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        preference: 'webgl'
    });
    document.body.appendChild(pixi.canvas);
    // 瀏覽器自己的手勢（雙指縮放、長按選單、雙擊放大）全部擋掉，小孩亂按才不會跑出別的東西
    for (const type of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
        document.addEventListener(type, e => e.preventDefault(), { passive: false });
    }

    // 這台裝置上存的照片與錄音有哪些，先讀進來（畫面一建起來就要知道）。打不開也照樣能玩，只是存不了
    await Promise.all([assets.loadManifest(), Store.init()]);
    const manifest = assets.getManifest();
    // 到處都會用到的圖先載好、永遠留著：圖示、小熊（大小兩種）、配件、背景的小東西
    const always = [];
    for (const path of Object.values(manifest.art.ui || {})) always.push([path, 256]);
    always.push(...mascotArt()); // 小熊的每一片（帶毛的是現在這個毛色的）
    for (const path of Object.values(manifest.art.outfits || {})) always.push([path, 512]);
    for (const path of Object.values(manifest.art.ambient || {})) always.push([path, 512]);
    await assets.preload(always);

    const { root, resize } = ui.createRoot(pixi);

    // 純色背景跟著設定走（鋪到螢幕邊，不受安全區影響）
    const applyBackground = () => {
        pixi.renderer.background.color = AppSettings.backgroundColor;
        document.body.style.background = '#' + AppSettings.backgroundColor.toString(16).padStart(6, '0');
    };
    AppSettings.onChanged(applyBackground);
    applyBackground();

    const app = {
        pixi,
        root,
        screens: {},
        current: null,
        currentArg: undefined,
        previous: null,         // 上一個畫面和它的參數：回首頁的時候，首頁靠這個知道是從哪個入口出去的（?show= 直接跳進來的也找得到）
        previousArg: undefined,
        veil: null,             // 蓋在所有畫面上面的那一層幕（core/veil.js）
        ambient: null,
        sync: null,
        _listeners: [],

        has(name) { return !!this.screens[name]; },

        /** 換畫面（對應 AppRoot.ShowOnly）。arg 有給的話，畫面打開之後叫它的 open(arg)。 */
        show(name, arg) {
            const wanted = this.screens[name];
            if (!wanted) {
                console.warn('[BabyApp] 還沒有「' + name + '」這個畫面');
                return false;
            }
            if (this.veil) this.veil.begin();
            for (const key of Object.keys(this.screens)) {
                if (this.screens[key] !== wanted) this.screens[key].setActive(false);
            }
            if (this.current !== name) {
                this.previous = this.current;
                this.previousArg = this.currentArg;
            }
            this.current = name;
            this.currentArg = arg;
            wanted.setActive(true);
            if (arg !== undefined && wanted.open) wanted.open(arg);
            // 幕還蓋著（從首頁拉近進來的、長按家回來的）：會自己掀的畫面交給它，其他的在這裡淡掉
            if (this.veil && this.veil.alpha > 0) {
                if (wanted.holdsVeil) this.veil.hold(name);
                else this.veil.fade(0, VEIL_AUTO);
            }
            for (const fn of this._listeners) fn(name, wanted);
            assets.trim();
            return true;
        },

        /**
         * 回上一層（長按家）：先把幕蓋上目的地的顏色、蓋滿了才換畫面，目的地再從那個顏色裡出來
         * （首頁是從出發的那件家具拉遠）。目的地有 veilColor() 就用它說的顏色，沒有就是背景色。
         */
        back(name, arg) {
            const wanted = this.screens[name];
            if (!wanted) return this.show(name, arg);
            if (this._backing) return true;
            if (!this.veil || this.current === null) return this.show(name, arg);
            const color = wanted.veilColor ? wanted.veilColor() : AppSettings.backgroundColor;
            this._backing = true;
            this.veil.block(true);
            this.veil.fade(1, VEIL_CLOSE, color).then(() => {
                this._backing = false;
                this.show(name, arg);
            });
            return true;
        },

        goHome() { return this.back('home'); },

        /** 打開一組卡片。 */
        openDeck(deck) { this.show('deck', deck); },

        /** 換畫面時通知（背景那一層要知道現在是哪個畫面）。 */
        onScreenChanged(fn) { this._listeners.push(fn); }
    };
    window.__babyapp.app = app;

    // 疊放順序：純色背景（畫布的底色）→ 會動的背景 → 所有畫面
    try {
        const ambientModule = await import('./core/ambient.js');
        app.ambient = ambientModule.createAmbient(root, app);
    } catch (e) {
        console.info('[BabyApp] 沒有會動的背景：' + e.message);
    }

    // 雲端同步（給大人用的；預設是關的）。跟背景一樣，載不進來也不能擋住開機——畫面用 app.sync 看有沒有。
    // 讀回上次的狀態之後過幾秒才跑第一次，之後自己看時機同步（見 core/sync.js）。
    try {
        const syncModule = await import('./core/sync.js');
        app.sync = syncModule.Sync;
        window.__babyapp.sync = app.sync;
        app.sync.start(app).catch(e => console.warn('[BabyApp] 雲端同步開不起來：' + (e && e.message ? e.message : e)));
    } catch (e) {
        app.sync = null;
        console.warn('[BabyApp] 沒有雲端同步：' + (e && e.message ? e.message : e));
    }

    const safe = ui.child('SafeArea', root);
    ui.fitSafeArea(safe);
    app.safe = safe;
    // 幕排在所有畫面的後面建＝疊在最上面；鋪滿整個螢幕，不受安全區影響
    app.veil = createVeil(root);

    const modules = await Promise.allSettled(SCREEN_NAMES.map(name => import('./screens/' + name + '.js')));
    for (let i = 0; i < SCREEN_NAMES.length; i++) {
        const name = SCREEN_NAMES[i];
        let module = modules[i].status === 'fulfilled' ? modules[i].value : null;
        if (!module) {
            let message = String(modules[i].reason && modules[i].reason.message);
            // 檔案不在＝還沒寫，不是錯；其他的（語法錯、裡面的 import 打錯、舊平板不認得的寫法）要講出來。
            // 不能只看錯誤訊息（2026-12-13）：瀏覽器對「檔不在」和「檔在但裡面 import 的東西載不到」給的是同一句
            // （Chrome：Failed to fetch dynamically imported module；Safari：Importing a module script failed），
            // 以前那樣判斷，畫面壞掉只會讓那一格安靜地從選單消失。所以真的去問一次那個檔在不在。
            if (!(await screenFileExists(name))) {
                console.info('[BabyApp] 還沒有畫面：' + name);
                continue;
            }
            // 檔在：可能只是那一下沒連上（一次要二十幾個檔，本機的伺服器忙的時候會漏接），再要一次；還是不行才是真的壞了
            try {
                module = await import('./screens/' + name + '.js');
                console.warn('[BabyApp] 畫面 ' + name + ' 第二次才載到（第一次：' + message + '）');
            } catch (e) {
                message = String(e && e.message);
                report('畫面 ' + name + ' 載不進來：' + message);
                continue;
            }
        }
        // 雲端同步那一頁要有 core/sync.js 才有意義；那一支沒載進來就不建（設定頁也就不會有入口）
        if (name === 'sync' && !app.sync) continue;
        try {
            app.screens[name] = module.create(safe, app);
            // 畫面的根記著自己叫什麼：小熊靠這個知道自己在哪個畫面（自由玩的才會東張西望）
            app.screens[name].screenName = name;
        } catch (e) {
            report('畫面 ' + name + ' 建不起來：' + (e && e.stack ? e.stack : e));
        }
    }

    resize();
    pixi.renderer.on('resize', resize);
    // 縮放瀏覽器、把視窗拖到另一個螢幕，像素密度會變；畫布的解析度要跟著換，不然會糊
    window.addEventListener('resize', () => {
        const wanted = Math.min(window.devicePixelRatio || 1, 2);
        if (Math.abs(wanted - pixi.renderer.resolution) > 0.01) {
            pixi.renderer.resize(window.innerWidth, window.innerHeight, wanted);
        }
    });
    window.addEventListener('orientationchange', () => setTimeout(resize, 50));

    ui.goLive();
    app.show('home');
    // 開機之後有沒有離開過首頁（離線功能問的：還沒離開過，背景裝好的新版才可以直接換，見 core/offline.js）
    let leftHome = false;
    app.onScreenChanged(name => { if (name !== 'home') leftHome = true; });
    // 網址加 ?show=畫面名稱：開機後直接跳到那個畫面。給還沒有入口的新畫面在平板上試玩用（例如 ?show=sort）
    const jump = new URLSearchParams(location.search).get('show');
    if (jump && app.has(jump)) app.show(jump);

    pixi.ticker.add(ticker => {
        rt.tick(ticker.deltaMS / 1000);
        ui.flushLayout();
    });

    const loading = document.getElementById('loading');
    loading.style.opacity = '0';
    // 離線：畫面出來之後才在背景註冊、慢慢把檔存到這台裝置上
    Offline.start(() => !leftHome && app.current === 'home');
    setTimeout(() => loading.remove(), 350);
}

boot().catch(e => {
    report('開不起來：' + (e && e.stack ? e.stack : e));
    const box = document.getElementById('fatal');
    box.style.display = 'block';
    box.textContent = '開不起來：' + (e && e.message ? e.message : e);
});
