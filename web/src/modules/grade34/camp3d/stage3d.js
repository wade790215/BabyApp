// 營地 3D 的舞台：Three 的畫布墊在 Pixi 的畫布下面，Pixi 在營地時變透明蓋在上面。
// 手指全部由 Pixi 接（這張畫布 pointer-events: none），這裡只負責畫、對齊大小、直拿時跟著轉 90 度。
// 這一支只管「畫布和生命週期」；鏡頭、世界、擺設都是別支檔的事。
// 一次只會有一個舞台：detach() 會把 Pixi 背景調回不透明，兩個同時存在的話一個收起來會蓋住另一個。
// 約定：一格＝1 單位，x 往右、z 往畫面這一邊、y 往上（跟原型一樣）。
import * as THREE from '../../../../vendor/three.module.min.js';
import { LOG, bend, bendPoint, lambert, basic, toon, TOON, toonPatch, untoon, onToonProblem } from './bend.js';
import { env } from '../../../core/ui.js';

/** 建不起 WebGL 時會丟錯，給選擇器接住、退回 2D。網址加 ?nogl 就假裝建不起來。 */
const query = new URLSearchParams(location.search);

/**
 * Pixi 的 global（等於 CSS 像素，畫布固定在 0,0）→ 3D 畫布上的座標。
 * 直拿時 Pixi 的根轉了 +90 度，3D 的畫布用 CSS 寬＝裝置高、高＝裝置寬再轉 90 度對齊，
 * 所以 vx = gy、vy = iw - gx。純函式，Node 也能測。
 */
export function globalToView(gx, gy, iw, ih, turned) {
    return turned ? { x: gy, y: iw - gx, w: ih, h: iw } : { x: gx, y: gy, w: iw, h: ih };
}
/** 上面那個的反過來。 */
export function viewToGlobal(vx, vy, iw, ih, turned) {
    return turned ? { x: iw - vy, y: vx } : { x: vx, y: vy };
}

export function createStage3d({ pixi, report }) {
    if (query.has('nogl')) throw new Error('網址帶了 ?nogl，假裝建不起 WebGL');
    const dprCap = parseFloat(query.get('dpr')) > 0 ? parseFloat(query.get('dpr')) : 1.5;
    const pixelRatio = () => (query.has('dpr') ? dprCap : Math.min(window.devicePixelRatio || 1, dprCap));
    const fail = (e) => { const key = String((e && e.message) || e); if (reported.has(key)) return; reported.add(key); const msg = '3D 畫圖壞了：' + String((e && (e.stack || e.message)) || e); if (report) report(msg); else console.error(msg); };

    let renderer = null;
    let canvas = null;
    let active = false;
    let lost = false;
    let released = false;
    let disposed = false;
    let last = { w: 0, h: 0, turned: false, ratio: 0 };
    let renderMs = 0;           // 最近一次 renderer.render 花的毫秒
    let drawn = null;           // 最近一次 render 的 renderer.info，給 info 用
    let savedBg = null;         // attach 前 Pixi 的背景色（數字），null＝沒動過
    const reported = new Set(); // render 報過的訊息，同一個錯只報一次

    // 燈光照原型那一組
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d99a, 2.1));
    const sun = new THREE.DirectionalLight(0xfff4dc, 1.5);
    sun.position.set(-4, 10, 6);
    scene.add(sun);

    // shader 編不過：three 預設只 console.error（headless 看不到）。掛了 onShaderError 之後 three 不再自己印，所以這裡一定要報。
    const shaderHooks = [];
    function onShaderError(gl, program, vs, fs) {
        const cut = t => String(t || '').trim().slice(0, 300);
        let info = null;
        try {
            info = {
                program: cut(gl.getProgramInfoLog(program)), vertex: cut(gl.getShaderInfoLog(vs)), fragment: cut(gl.getShaderInfoLog(fs)),
                fragmentSource: String(gl.getShaderSource(fs) || ''), vertexSource: String(gl.getShaderSource(vs) || '')
            };
        } catch (e) { info = { program: '（讀不到 log：' + String((e && e.message) || e) + '）', vertex: '', fragment: '', fragmentSource: '', vertexSource: '' }; }
        fail(new Error('shader 編不過｜program：' + info.program + '｜vertex：' + info.vertex + '｜fragment：' + info.fragment));
        for (const fn of shaderHooks.slice()) { try { fn(info); } catch (e) { fail(e); } }
    }

    const onLost = () => { lost = true; };
    const onRestored = () => { lost = false; };

    function build() {
        if (query.has('webgl1')) {
            // 強制 WebGL 1（檢查舊 iPad 的寫法用）：自己建 context 交給 three；建不起來就丟錯，一樣退回 2D
            const c = document.createElement('canvas');
            const gl = c.getContext('webgl', { antialias: true, alpha: true });
            if (!gl) throw new Error('網址帶了 ?webgl1，但建不起 WebGL 1 的 context');
            renderer = new THREE.WebGLRenderer({ canvas: c, context: gl, antialias: true, alpha: true });
        } else {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });       // 建不起來時 three 自己會丟錯
        }
        renderer.debug.onShaderError = onShaderError;
        renderer.setPixelRatio(pixelRatio());
        renderer.setClearColor(0x000000, 0);
        canvas = renderer.domElement;
        canvas.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;display:none;outline:none;touch-action:none;';
        // 插在 Pixi 的畫布前面：DOM 順序在前＝畫在下面
        const host = pixi.canvas.parentNode || document.body;
        host.insertBefore(canvas, pixi.canvas);
        canvas.addEventListener('webglcontextlost', onLost, false);
        canvas.addEventListener('webglcontextrestored', onRestored, false);
        lost = false;
        last = { w: 0, h: 0, turned: false, ratio: 0 };
    }
    build();

    function sync() {
        const iw = window.innerWidth, ih = window.innerHeight;
        const turned = !!env.turned;
        const w = turned ? ih : iw, h = turned ? iw : ih;
        const ratio = pixelRatio();
        const changed = w !== last.w || h !== last.h || turned !== last.turned || Math.abs(ratio - last.ratio) > 0.001;
        if (changed) {
            if (Math.abs(renderer.getPixelRatio() - ratio) > 0.001) renderer.setPixelRatio(ratio);
            renderer.setSize(w, h, true);                       // 連 CSS 寬高一起設
            const s = canvas.style;
            if (turned) {
                s.left = ((iw - w) / 2) + 'px'; s.top = ((ih - h) / 2) + 'px';
                s.transform = 'rotate(90deg)'; s.transformOrigin = '50% 50%';
            } else {
                s.left = '0'; s.top = '0'; s.transform = 'none';
            }
            last = { w, h, turned, ratio };
        }
        return { w, h, turned, changed };
    }

    function attach() {
        if (disposed) return;
        if (released || !renderer) { released = false; build(); }
        active = true;
        canvas.style.display = 'block';
        reported.clear();
        // Pixi 清畫面用的是沒預乘的 (顏色, alpha 0)，瀏覽器合成時會把顏色加在底下的 3D 上，所以先把顏色改黑。
        // background.color 的 setter 會把 alpha 重設成 1，所以先設顏色再設 alpha；color 的 getter 回的是共用物件，要記數字。
        const bg = pixi.renderer.background;
        if (savedBg === null) savedBg = bg.color.toNumber();
        bg.color = 0x000000;
        bg.alpha = 0;
        sync();
    }
    function detach() {
        active = false;
        if (canvas) canvas.style.display = 'none';
        const bg = pixi.renderer.background;
        if (savedBg !== null) { bg.color = savedBg; savedBg = null; }
        bg.alpha = 1;
    }

    function render(camera) {
        if (!active || lost || !renderer) return false;
        try {
            if (camera && camera.isPerspectiveCamera && last.h > 0) {
                const aspect = last.w / last.h;
                if (Math.abs(camera.aspect - aspect) > 1e-6) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
            }
            const t0 = performance.now();
            renderer.render(scene, camera);
            renderMs = performance.now() - t0;
            drawn = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
            return true;
        } catch (e) {
            fail(e);
            return false;
        }
    }

    function release() {
        if (!renderer) return;
        detach();
        canvas.removeEventListener('webglcontextlost', onLost, false);
        canvas.removeEventListener('webglcontextrestored', onRestored, false);
        renderer.dispose();
        try { renderer.forceContextLoss(); } catch (e) { /* 已經沒有 context */ }
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        renderer = null; canvas = null; released = true; lost = false; drawn = null;
    }

    function dispose() {
        if (disposed) return;
        release();
        disposed = true;
        scene.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
        });
    }

    const stage = {
        THREE,
        scene,
        kit: { THREE, lambert, basic, bend, bendPoint, LOG, toon, TOON, toonPatch, untoon, onToonProblem },      // toon…＝卡通明暗（S1a，見 bend.js）
        attach, detach, sync, render, release, dispose,
        /** shader 編不過時叫 fn(info)（info：program／vertex／fragment 的 log、fragmentSource、vertexSource）；回傳取消用的函式。 */
        onShaderError(fn) { shaderHooks.push(fn); return () => { const i = shaderHooks.indexOf(fn); if (i >= 0) shaderHooks.splice(i, 1); }; },
        /** 最近一次畫圖花的毫秒（只量 renderer.render 自己，給 world.frameInfo）。 */
        get renderMs() { return renderMs; },
        viewOf(global) { return globalToView(global.x, global.y, window.innerWidth, window.innerHeight, !!env.turned); },
        globalOf(x, y) { return viewToGlobal(x, y, window.innerWidth, window.innerHeight, !!env.turned); },
        get renderer() { return renderer; },
        get canvas() { return canvas; },
        get active() { return active; },
        get lost() { return lost; },
        get info() {
            const gl = renderer ? renderer.getContext() : null;
            return {
                webgl2: !!(gl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext),
                calls: drawn ? drawn.calls : 0,
                triangles: drawn ? drawn.triangles : 0,
                textures: renderer ? renderer.info.memory.textures : 0,
                dpr: renderer ? renderer.getPixelRatio() : 0,
                w: last.w, h: last.h, lost
            };
        }
    };
    return stage;
}
