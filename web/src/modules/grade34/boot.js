// 三、四年級模組自己的入口（試玩用）：core 還沒有「選年齡 → 載入那一組」之前，先用這一支把模組單獨開起來。
// 網址：/src/modules/grade34/　加 ?debug 看錯誤、?unlock 每一關都開、?show=make&level=3 直接跳到某一關。
// 做的事跟 src/main.js 開機那一段一樣（建畫布、讀素材清單、建根節點、每幀迴圈），只是畫面換成這個模組的。
// core 接好之後這一支和 index.html 就不用了。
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

async function boot() {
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
    Sync.start({ current: 'home' }).then(() => Save.attach()).catch(e => console.warn('[G34] 同步沒開起來', e));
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

    pixi.ticker.add(ticker => {
        rt.tick(ticker.deltaMS / 1000);
        ui.flushLayout();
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
