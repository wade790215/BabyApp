// 會彎的圖（2026-12-24）：把一張圖切成格子網格、直著放一條骨鏈，底固定、越上面彎越多。給 PixiJS 用的那一層；
// 數學全在 core/skel2d.js（正本在另一個專案，這邊只抄不改，見 web/README.md「寫在兩個地方、要一起改的東西」）。
//
// 用法跟 ui.image 一樣：
//   const node = skelImage('Bend', parent, 路徑, { maxSize, joints: [0.5, 0.75], band: 0.14 });
//   ui.stretch(node);                      // 版面照常用錨點；圖拉滿這個 Node 的框（跟 ui.image 不給 preserveAspect 一樣）
//   node.skel.setBend(0, 2);               // 第 0 道關節彎 2 度（逆時針為正，跟 setRot 同一個方向）；每一格要動就每一格叫
//   node.skel.setImage(另一張, maxSize, { joints, band })   // 換圖（第三個不給就沿用原本的關節）
//   node.skel.ready                        // 網格建好、圖也有了＝畫得出來；onReadyChange(fn) 在它變的時候叫 fn(ready)
// joints＝關節離圖的底邊多高（圖高的幾成，由下往上排）；band＝每道關節前後平滑過渡的那一段多長（圖高的幾成）。
// 第 0 節（最底下那一段）不會動：底固定。
//
// 跟 ui.image 一樣的地方：圖要用才載、算在 assets 的上限裡；沒有開著的畫面在用時會被丟掉，再打開時自己載回來（同一張圖、同一個最長邊
// 跟 ui.image 共用同一份，不多佔記憶體）。Node.remove() 只認 ui.image 的圖，所以這個 Node 被拿掉時
// 自己把自己從那張圖的使用者名單裡刪掉、停掉每一幀的更新（下面 destroyed 那一段）。
//
// 座標：核心是 y 往上、骨頭方向要跟「圖的直向往下」差不到 45°（鏈要從圖的上面往下排）。這裡要的是底固定、往上長的鏈，所以交給核心的是
// 「上下顛倒的那張圖」（由下往上量的 y）：核心那邊鏈從（顛倒圖的）頂上往下排＝真的圖從底往上；畫的時候直接放進 Pixi（y 往下），
// 核心的「往下」在畫面上就是往上，圖又是顛倒的，兩次一抵就是正的。貼圖座標 u 照舊、v 換成 1 − v。左右沒有翻。
// 單位：核心那邊圖寬一律 IMG_W，高照這個 Node 的寬高比；Pixi 那邊整片等比縮到 Node 的寬（不會被拉歪）。框的比例變了才重切網格。
//
// 每一格：關節角沒變就什麼都不做；變了才重算頂點（寫進自己另外配的陣列，不是核心的 rest）、叫那一個頂點緩衝上傳一次。不配置新陣列。
// 網格的頂點數不超過 Pixi 自動合批的門檻（vendor 的 Mesh.batched：頂點數 ≤ 100）。
//
// 2026-12-24 換成核心 v3.2（最終版）之後要知道的（細節以 core/skel2d.js 檔頭為準）：
// - 平滑式預設就是「保證不翻面」：autoWeights 替每道關節算一個安全彎角，骨頭的 maxBend 會被夾到它以內，setBend 給超過的角度時核心安靜地停在上限
//   （不翻面、不丟錯，只是彎不到）。片子越寬、帶子越短，安全彎角越小。skel.limits 查每道關節實際的上限（度）。
// - 帶寬（band）要給在 gridForPart 的 opts.band（整張網格一個數，px）。之前換核心後建不起來，是舊寫法把 band 寫在每道關節上
//   （joints: [{ y, band }]）、opts.band 沒給：網格記下的 mesh.band 落回預設的 0.9×圖寬，autoWeights 拿它算，相鄰兩道關節的帶子疊在一起就丟錯。
//   autoWeights 自己沒給 band 時用的就是 mesh.band，所以下面傳 core.band 只是明寫，拿掉結果一樣。
//   要小心的是 gridForPart 的 opts.band：拿掉不會丟錯，只會安靜換成預設帶寬的另一種形狀（量過：盆栽上限變 24.8°、花 10.5°），沒有檢查抓得到。
// - 選項名稱打錯會丟錯；autoWeights 之後、skin 之前一定要先 sk.update()；姿勢不是有限數字或超出保證範圍時 skin 在寫任何頂點之前丟錯。
// - 錯誤怎麼處理：建網格時丟錯＝退回整張圖（ready 一直是 false，skel.failed 是原因，console 印一次）；每一格 skin 丟錯＝這一格沿用上一格的頂點
//   （核心保證丟錯時 out 沒被動過）、不上傳、skel.errors 加一，console 只印第一次（skel.lastError 是最後一次的訊息）。
// - 換關節（setImage 給了不一樣的 joints／band）不馬上重切：等版面算完（框的大小常常跟著換圖一起變）才切一次，免得用舊的框切一次、新的框再切一次。
import { MeshSimple, Texture } from '../../vendor/pixi.min.mjs';
import * as ui from './ui.js';
import * as assets from './assets.js';
import * as rt from './runtime.js';
import { makeSkeleton, gridForPart, autoWeights, skin } from './skel2d.js';

const IMG_W = 1000;                   // 核心那邊圖寬幾單位
const MAX_BEND = 30 * Math.PI / 180;  // 每一道關節最多彎多少（軟的東西固定用這個；實際搖的角度遠小於它）
const COLS = 3;                       // 橫的切幾格（平滑式 inner:'fold' 每一列整列一起轉，列是直的，格子只是為了貼圖少一點斜）
const DEFAULT_BAND = 0.14;
const RAMP = 'smooth';                // 帶子裡權重怎麼從 0 到 1（核心的 ramp）。'linear' 的安全彎角大約多三分之一；現在用到的角度都在 'smooth' 的上限以內，見 web/README.md
const BATCH_LIMIT = 100;              // Pixi 8 自動合批的頂點上限（vendor 裡 Mesh 的 batched：positions.length / 2 <= 100）
const DEG = Math.PI / 180;

/**
 * 一張會彎的圖。path、options 跟 ui.image 一樣（maxSize），另外 joints、band 見檔頭。
 * 建不起來（關節寫錯之類）不會丟出來：ready 一直是 false、skel.failed 是原因，呼叫的人照原本的畫法畫。
 */
export function skelImage(name, parent, path, options = {}) {
    const node = ui.child(name, parent);
    // 先放一片空的網格佔住位置（一個 Node 最多一張圖，_g.obj 就是它）；真的網格等知道框多大才切
    const mesh = new MeshSimple({ texture: Texture.EMPTY, vertices: new Float32Array(8), uvs: new Float32Array(8), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
    mesh.autoUpdate = false;          // 預設每一次畫都重傳頂點；改成有變才傳
    mesh.visible = false;
    node._g = { kind: 'skel', obj: mesh, color: 0xFFFFFF, alpha: 1, enabled: true };
    node._attachGraphic(mesh);

    const s = {
        path: null, maxSize: options.maxSize || 512, texture: null, evicted: false,
        joints: (options.joints || []).slice(), band: options.band == null ? DEFAULT_BAND : options.band,
        core: null, sk: null, bones: null, out: null, buffer: null, aspect: 0,
        angles: new Float64Array(Math.max(0, (options.joints || []).length)), dirty: false,
        failed: null, ready: false, readyFn: null, pendingShape: false, limits: [],
        errors: 0, lastError: null, warned: false,
        skins: 0, uploads: 0, builds: 0, costMs: 0, maxMs: 0
    };

    function setReady() {
        const now = !!(s.core && s.texture && !s.failed);
        mesh.visible = now;
        if (now === s.ready) return;
        s.ready = now;
        if (s.readyFn) s.readyFn(now);
    }

    function setTexture(tex) {
        s.texture = tex || null;
        mesh.texture = tex || Texture.EMPTY;
        setReady();
    }

    /** 照框的寬高比切網格、建骨架（比例變了才做；會配置記憶體，平常每一格不會走到這裡）。 */
    function build(w, h) {
        const IH = IMG_W * h / w, n = s.joints.length;
        // 核心那邊：顛倒的圖，第 0 根骨頭（底）在 (0, 0)，往「下」（−y）一節一節接上去
        const bones = [{ name: 'b0', parent: null, x: 0, y: 0, maxBend: MAX_BEND }];
        let last = 0;
        for (let i = 0; i < n; i++) {
            const f = s.joints[i];
            bones.push({ name: 'b' + (i + 1), parent: 'b' + i, x: 0, y: -(f - last) * IH, maxBend: MAX_BEND });
            last = f;
        }
        const sk = makeSkeleton({ bones });
        // 帶寬：給在 gridForPart 的 opts.band（會夾到相鄰兩道關節的距離以內），這個不可以拿掉（見檔頭）；autoWeights 的 band 傳同一個（core.band），只是明寫
        const core = gridForPart({ r: [0, 0, IMG_W, IH], p: [IMG_W / 2, 0], k: 1 },
            { img: [IMG_W, IH], at: [0, 0], cols: COLS, style: 'smooth', band: s.band * IH, joints: s.joints.map(f => f * IH) });
        autoWeights(core, bones.map(b => b.name), { sk, style: 'smooth', inner: 'fold', ramp: RAMP, maxBend: MAX_BEND, band: core.band });
        sk.update();                                                  // autoWeights 調過鏈上骨頭的 maxBend：skin 之前一定要先 update
        const out = Float32Array.from(core.rest);                     // 交給 Pixi 的頂點：另外一份，不能把 core.rest 交出去
        const uvs = Float32Array.from(core.uv);
        for (let i = 1; i < uvs.length; i += 2) uvs[i] = 1 - uvs[i];  // 顛倒的圖 → 真的圖
        const g = mesh.geometry;
        g.positions = out;
        g.uvs = uvs;
        g.indices = core.index;
        s.core = core;
        s.sk = sk;
        s.bones = bones.map(b => sk.bone(b.name));
        s.out = out;
        s.buffer = g.getBuffer('aPosition');
        s.aspect = w / h;
        s.limits = bones.slice(1).map(b => sk.bendLimit(b.name) / DEG);   // 每道關節實際能彎到幾度（安全彎角和 MAX_BEND 取小的）
        s.builds++;
        s.dirty = true;
    }

    function warnOnce(e) {
        s.errors++;
        s.lastError = (e && e.message) || String(e);
        if (s.warned) return;
        s.warned = true;
        console.warn('[BabyApp] 會彎的圖這一格算不出來，沿用上一格（之後同樣的錯不再印，次數看 skel.errors）：' + s.lastError);
    }

    // 框的大小變了（版面系統算完會叫這一支；一個 Node 只有一張圖，所以可以借用這個位置）
    node._updateGraphic = function () {
        const w = node._w, h = node._h;
        if (!(w > 0 && h > 0)) return;
        if (!s.failed && Math.abs(w / h - s.aspect) > 1e-4) {
            s.pendingShape = false;
            try { build(w, h); } catch (e) {
                s.failed = (e && e.message) || String(e);
                s.core = null;
                console.warn('[BabyApp] 會彎的圖建不起來，退回整張圖（skel.failed 查得到原因）：' + (s.path || '') + '：' + s.failed);
            }
        }
        // 核心的 (0, 0) 是底邊中間；核心的 −y 在畫面上往上，所以直接放、不翻（見檔頭）
        mesh.position.set(node.rectLeft + w / 2, node.rectTop + h);
        mesh.scale.set(w / IMG_W);
        setReady();
    };

    function update() {
        // 換過關節還沒重切：先讓版面算完（讀 node.w 會把還沒算的版面算完；框變了的話那時就切了），框沒變才在這裡切
        if (s.pendingShape) {
            if (node.w > 0 && s.pendingShape) node._updateGraphic();
            if (s.pendingShape) return;          // 框還沒有大小：舊的網格跟新的關節數可能對不上，先不算
        }
        if (!s.dirty || !s.core) return;
        const t0 = performance.now();
        s.dirty = false;
        for (let i = 0; i < s.angles.length; i++) s.bones[i + 1].rot = -s.angles[i] * DEG;   // 畫面上逆時針＝核心那邊順時針（y 反了）
        try {
            s.sk.update();                       // 順序一定是 改骨頭 → update → skin
            skin(s.core, s.sk, s.out, 2);
        } catch (e) {
            warnOnce(e);                         // 核心保證丟錯時 out 沒被動過：不上傳＝畫面停在上一格
            return;
        }
        s.buffer.update();
        s.skins++;
        s.uploads++;
        const ms = performance.now() - t0;
        s.costMs += ms;
        if (ms > s.maxMs) s.maxMs = ms;
    }
    const stopUpdates = rt.addUpdater(node, update);

    // 跟 ui.image 一樣：圖被丟掉了先清掉，畫面再打開時載回來
    node._textureEvicted = function () {
        if (node.destroyed) return;
        s.evicted = true;
        setTexture(null);
    };
    node.onEnable(() => { if (s.evicted && s.path) api.setImage(s.path, s.maxSize); });

    // 整個被拿掉（一天的流程換地點）：圖不再算在用、每一幀的更新也停。不做的話，之後那張圖被回收時會通知到已經不在的節點
    node.on('destroyed', () => { stopUpdates(); if (s.path) assets.release(s.path, s.maxSize, node); });

    const api = {
        /** 換圖（跟 node.setImage 一樣回 Promise）。shape＝{ joints, band }（見檔頭），有給而且跟現在的不一樣就重切網格。 */
        setImage(p, maxSize = s.maxSize, shape) {
            if (s.path && (s.path !== p || s.maxSize !== maxSize)) assets.release(s.path, s.maxSize, node);
            if (shape && shape.joints && (shape.joints.join() !== s.joints.join() || (shape.band != null && shape.band !== s.band))) {
                s.joints = shape.joints.slice();
                if (shape.band != null) s.band = shape.band;
                s.aspect = 0;
                s.failed = null;
                s.pendingShape = true;           // 不馬上切：換圖的人通常接著改框的大小（首頁的 fit），等版面算完再切一次（見 update）
                if (s.angles.length !== s.joints.length) s.angles = new Float64Array(s.joints.length);
            }
            s.path = p || null;
            s.maxSize = maxSize;
            s.evicted = false;
            if (!p) { setTexture(null); return Promise.resolve(null); }
            const promise = assets.texture(p, maxSize, { user: node });
            const now = assets.textureNow(p, maxSize);
            if (now) { setTexture(now); return promise; }
            setTexture(null);
            return promise.then(tex => {
                if (node.destroyed || s.path !== p || s.maxSize !== maxSize) return tex;
                if (tex) setTexture(tex);
                return tex;
            });
        },
        /** 第 i 道關節彎幾度（相對於下面那一節；逆時針為正）。跟上一次一樣就不算。 */
        setBend(i, degrees) {
            if (i < 0 || i >= s.angles.length || s.angles[i] === degrees) return;
            s.angles[i] = degrees;
            s.dirty = true;
        },
        get ready() { return s.ready; },
        /** 有幾道關節（setBend 的 i 從 0 到這個數減 1）。 */
        get count() { return s.angles.length; },
        set onReadyChange(fn) { s.readyFn = fn; },
        // 除錯用
        get failed() { return s.failed; },
        /** 每一格 skin 丟錯的次數（那幾格沿用上一格的頂點）；lastError 是最後一次的訊息。正常是 0／null。 */
        get errors() { return s.errors; },
        get lastError() { return s.lastError; },
        /** 每道關節實際能彎到幾度（核心的安全彎角和 MAX_BEND 取小的；setBend 超過的會停在這裡）。 */
        get limits() { return s.limits.slice(); },
        get ramp() { return RAMP; },
        get joints() { return s.joints.slice(); },
        get angles() { return Array.from(s.angles); },
        get vertices() { return s.core ? s.core.n : 0; },
        get batched() { return mesh.batched; },
        get batchLimit() { return BATCH_LIMIT; },
        get stats() { return { builds: s.builds, skins: s.skins, uploads: s.uploads, avgMs: s.skins ? s.costMs / s.skins : 0, maxMs: s.maxMs }; },
        get path() { return s.path; },
        mesh
    };
    node.skel = api;
    if (path) api.setImage(path, s.maxSize);
    return node;
}
