// 營地 3D 的擺設：表情符號畫成一張圖集，每一件是一片立在地上的小看板，全部用同一個 InstancedMesh（一次 draw call），
// 腳下的影子再用一個（第二次 draw call）。只管畫面，不出聲音；落地的聲音由 onLand 交給外面。
// 不 import three 也不 import bend.js：kit 是 { THREE, lambert, basic, bend, bendPoint, LOG }，由 world3d 傳進來。
// 座標：x 往右、z 往畫面這一邊、y 往上；看板底邊在 y=0、面朝 +z、往後仰一點。
// 圖集用的格子是回收的：拿掉的格子下一個新的表情符號會接著用；同一個表情符號兩件共用一格（用計數）。
// 2026-12-25 只加不改（給 world3d）：indexOf(id)、matrixOf(id, out)、setVisible(id, on)、hidden(id)——不叫的話跟原本一模一樣。
// 2026-12-26（營地 3D 第二輪 S3a）只加不改：setIdle(id, kind)、act(id, kind, onEvent)、setLight(id, on)、stateOf(id)、idleOn——都不叫的話跟原本一模一樣
//   （沒有 instanceColor、沒有光暈、write() 疊上去的偏移全是 0）。偏移疊進 write() 算出來的矩陣，一樣寫回 it.m，所以 matrixOf、點擊、框、拖著的那一份自動跟著動。
//   idle（平常自己動）：sway swing tick turn whirl bob flutter hover；佈置模式（wobble）和 idleOn=false 時不動。
//   act（點了做的事，做完自己清掉）：light ring hop spin settle flip rise loop waggle launch nod。
//   燈（setLight）：看板的 instanceColor 變暗／恢復，亮著的燈背後多一圈暖光（另一個 InstancedMesh，沒有燈亮時 visible=false、不花 draw call）。
// 2026-12-27（S2 舉在頭上搬）只加不改：haloAt(id, m)——world 把拖著的那一件畫在隊員頭上時，光暈那一幀跟過去。不叫的話跟原本一模一樣。
// 2026-12-27（S3b 立體擺設）只加不改：setModel(id, on)、poseOf(id)——那一件改由 models3d 畫：看板縮成 0 不畫（影子、光暈、it.m 照常），
//   write() 順便把算好的姿勢（位置、繞底邊轉、繞 pf 高度轉、縮放、idle 往上飄多少、燈）記下來給 poseOf。沒叫 setModel 的跟原本一模一樣。
// 2026-12-27（營地小屋 S3）只加不改：setStash(id, on)、stashed(id)——小屋合上時室內的擺設：看板、影子縮成 0、不算光暈（rebuildHalo 跳過）、不做 idle；
//   add 的 opts.floor（站在多高的地板上，看板和影子一起墊高；室內是 hut3d 的 HUT_FLOOR）。不叫、不給的話跟原本一模一樣。

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';   // 跟 avatar/itemart.js 同一串
const TILT = 0.3;            // 往後仰幾弧度（抵銷鏡頭俯角造成的壓扁）
const DROP_FROM = 7;         // 落下從多高開始
const GRAVITY = 24;          // 落下的加速度
const HOP_TIME = 0.45;       // 彈一下多久
const SHAKE_TIME = 0.42;     // 左右晃一下多久
const WOBBLE_TURN = 0.09;    // 佈置時輕輕搖的角度
const LIFT_FOLLOW = 14;      // 浮起來／放下去追目標的快慢
const SHADOW_COLOR = [0x1f / 255, 0x3a / 255, 0x1a / 255];     // 影子的顏色（跟 props3d 的 blobShadow 一樣）
const GRASS_COLOR = [0x8e / 255, 0xd3 / 255, 0x6b / 255];      // 浮起來時影子往草地的顏色靠＝變淡
export const LIGHT_DIM = [0.5, 0.5, 0.55];                     // 燈暗下來的時候看板的顏色（world3d 拖著的那一份也用）
const HALO_MAX = 8;          // 同時最多幾盞亮著的燈有光暈
const TWO_PI = Math.PI * 2;
// 每一種 act 做多久（秒）；launch 是安全上限（落地就結束）
const ACT_DUR = { light: 0.4, ring: 0.8, hop: HOP_TIME, spin: 1.5, settle: 1.2, flip: 0.55, rise: 2.0, loop: 1.6, waggle: 2.0, nod: 1.2, launch: 2.5 };
const ease = p => p * p * (3 - 2 * p);

export function createItems3d(kit, { capacity = 96, cell = 96, atlas = 1024 } = {}) {
    const { THREE } = kit;
    const group = new THREE.Group();
    group.name = 'items3d';

    // ---------- 圖集 ----------
    const cols = Math.max(1, Math.floor(atlas / cell)), slotCount = cols * cols;
    if (capacity > slotCount) {                      // 最壞每件都是不同的表情符號，格子比件數少就放不下
        console.warn('items3d：capacity ' + capacity + ' 超過圖集的格數 ' + slotCount + '，夾到 ' + slotCount);
        capacity = slotCount;
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = atlas;
    const g = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = false;                 // 格子跟格子貼在一起，用 mipmap 會把鄰居的顏色混進來
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    const free = [];                                 // 空著的格子（後面的先用）
    for (let i = slotCount - 1; i >= 0; i--) free.push(i);
    const byIcon = new Map();                        // 表情符號 → { slot, refs }

    function paint(icon, slot) {
        const x = (slot % cols) * cell, y = Math.floor(slot / cols) * cell;
        g.clearRect(x, y, cell, cell);
        g.font = Math.round(cell * 0.74) + 'px ' + EMOJI_FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#000';
        g.fillText(icon, x + cell / 2, y + cell * 0.54);
        texture.needsUpdate = true;                  // 只有畫了新的才重傳
    }
    function acquire(icon) {
        const key = icon || '❔';
        let e = byIcon.get(key);
        if (e) { e.refs++; return e; }
        const slot = free.pop();
        if (slot === undefined) { console.warn('items3d：圖集的格子用完了'); return null; }     // 不借用別人的格子
        paint(key, slot);
        e = { key, slot, refs: 1 };
        byIcon.set(key, e);
        return e;
    }
    function release(e) {
        if (--e.refs > 0) return;
        byIcon.delete(e.key);
        free.push(e.slot);
        g.clearRect((e.slot % cols) * cell, Math.floor(e.slot / cols) * cell, cell, cell);     // 沒人用了就先清掉
        texture.needsUpdate = true;
    }

    // ---------- 看板 ----------
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const instUV = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    instUV.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('instUV', instUV);
    const mat = kit.basic(0xffffff, { map: texture, alphaTest: 0.5, side: THREE.DoubleSide });
    const bendHook = mat.onBeforeCompile;             // bend 設的那一個，包起來不能蓋掉
    mat.onBeforeCompile = (shader, renderer) => {
        if (bendHook) bendHook(shader, renderer);
        shader.vertexShader = 'attribute vec4 instUV;\n' + shader.vertexShader.replace('#include <uv_vertex>',
            '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = uv * instUV.zw + instUV.xy;\n#endif');
    };
    const mesh = new THREE.InstancedMesh(geo, mat, capacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);

    // ---------- 影子 ----------
    const shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
        kit.basic(0xffffff, { transparent: true, opacity: 0.2, depthWrite: false }), capacity);
    shadow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    shadow.instanceColor.setUsage(THREE.DynamicDrawUsage);
    shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    shadow.count = 0;
    shadow.frustumCulled = false;
    shadow.renderOrder = -1;
    group.add(shadow);

    // ---------- 每一件 ----------
    const list = [];                 // 密排，item.idx＝在 InstancedMesh 裡的第幾個
    const byId = new Map();
    const active = new Set();        // 這一幀要重算矩陣的
    let wobbling = false, wobbleExcept = null;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(0, 0, 0, 'XYZ');
    const pv = new THREE.Vector3(), sv = new THREE.Vector3();
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);       // setVisible(id, false) 的那一件畫成這個（影子照畫）
    const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };

    function writeUV(it) {
        const p = 1.5, s = atlas;
        const x0 = (it.entry.slot % cols) * cell, y0 = Math.floor(it.entry.slot / cols) * cell;
        instUV.setXYZW(it.idx, (x0 + p) / s, 1 - (y0 + cell - p) / s, (cell - 2 * p) / s, (cell - 2 * p) / s);   // canvas 的上方是 v=1
        instUV.needsUpdate = true;
    }
    // ---- S3a：idle 和 act 疊上去的偏移（共用一個物件，不在每一幀配置東西） ----
    // oy／ox／oz 平移（格）；rz 繞底邊轉（跟 shake 同一種）；rc 繞看板上 pf 那一高度（0 底邊、0.5 中心、1 頂）轉；sx／sy 乘上去
    const fx = { oy: 0, ox: 0, oz: 0, rz: 0, rc: 0, pf: 0.5, sx: 1, sy: 1 };
    let clockT = 0, idleOn = true, halo = null;
    const lit = [];                  // 有光暈的那幾件（hidx＝在光暈 InstancedMesh 裡的第幾個）
    const hm4 = new THREE.Matrix4();
    const HALO_LOCAL = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.5, -0.02), new THREE.Quaternion(), new THREE.Vector3(1.8, 1.8, 1));
    function idleFx(it) {
        const T = clockT, ph = it.phase * TWO_PI;
        switch (it.idle) {
            case 'sway': fx.rz += 0.07 * Math.sin(T * 1.8 + ph); break;
            case 'swing': fx.rc += 0.12 * Math.sin(T * 1.5 + ph); fx.pf = 0.92; break;
            case 'tick': {
                const k = Math.floor(T), f = T - k, dir = (k & 1) ? 1 : -1, e = ease(Math.min(1, f * 10));
                fx.rc += 0.07 * (-dir + 2 * dir * e); fx.pf = 0.1; break;
            }
            case 'turn': fx.rc += (T * 0.6 + ph) % TWO_PI; break;
            case 'whirl': fx.rc -= (T * 1.2 + ph) % TWO_PI; break;
            case 'bob': fx.oy += 0.08 * (1 + Math.sin(T * TWO_PI / 2.4 + ph)); break;
            case 'flutter': {
                fx.oy += 0.03 * (1 + Math.sin(T * 2.6 + ph));                       // 停著也輕輕飄；每隔幾秒拍三下翅膀
                const per = 3 + 2 * it.phase, tl = (T + ph) % per;
                if (tl < 0.5) { const s = Math.sin(Math.PI * 3 * tl / 0.5); fx.sx *= 1 - 0.3 * s * s; }
                break;
            }
            case 'hover': fx.oy += 0.05 * (1 + Math.sin(T * 14 + ph)); fx.ox += 0.012 * Math.sin(T * 9 + ph); break;
        }
    }
    function actFx(it) {
        const a = it.act;
        if (!a) return;
        const t = a.t, p = Math.min(1, t / a.dur);
        switch (a.kind) {
            case 'light': { const s = 1 + 0.12 * Math.sin(Math.PI * p); fx.sx *= s; fx.sy *= s; break; }
            case 'ring': fx.rc += 0.4 * (1 - p) * Math.sin(t * 44); fx.pf = 0.85; break;
            case 'spin': fx.rc += a.sign * TWO_PI * (p * (2 - p)); break;
            case 'settle': fx.rc += 6 * Math.PI * (1 - Math.pow(1 - p, 3)) + 0.15 * (1 - p) * (1 - p) * Math.sin(p * 18); break;
            case 'flip': { const ang = a.from + (a.to - a.from) * ease(p); it.flipNow = ang; fx.rc += ang; fx.oy += 0.15 * Math.sin(Math.PI * p); break; }
            case 'rise': fx.oy += t < 0.8 ? 1.2 * Math.sin(Math.PI / 2 * t / 0.8) : 1.2 * Math.cos(Math.PI / 2 * Math.min(1, (t - 0.8) / 1.2)); break;
            case 'loop': {
                const th = TWO_PI * p;
                fx.ox += 0.4 * Math.sin(th); fx.oz -= 0.4 * (1 - Math.cos(th)); fx.oy += 0.5 * Math.sin(Math.PI * p);
                fx.sx *= 0.85 + 0.15 * Math.cos(t * 30);
                break;
            }
            case 'waggle': {
                const ph = 2 * TWO_PI * p;
                fx.ox += 0.3 * Math.sin(ph); fx.oz -= 0.18 * Math.sin(2 * ph); fx.oy += 0.12 * Math.sin(Math.PI * p) + 0.04 * Math.sin(ph * 4);
                fx.rc += 0.2 * Math.sin(ph * 2);
                break;
            }
            case 'nod': fx.rz += 0.25 * (1 - p) * Math.sin(t * 18); break;
        }
    }
    function isBusy(it) {
        return it.delay > 0 || it.falling || it.hop >= 0 || it.shake >= 0 || Math.abs(it.liftNow - it.lift) > 1e-3 || !!it.act || (!!it.idle && idleOn && !it.stash);
    }
    function write(it, t) {
        let y = it.y, rz = 0, ox = 0, sx = 1, sy = 1, lifted = it.liftNow;
        fx.oy = fx.ox = fx.oz = fx.rz = fx.rc = 0; fx.pf = 0.5; fx.sx = fx.sy = 1;
        if (it.idle && idleOn && !wobbling && !it.stash) idleFx(it);
        if (it.act) actFx(it);
        if (it.flipped && !(it.act && it.act.kind === 'flip')) fx.rc += Math.PI;
        if (it.delay > 0) { sx = sy = 0; }
        if (it.hop >= 0) {
            const p = it.hop / HOP_TIME;
            y += it.size * 0.5 * Math.sin(Math.PI * p) * (1 - 0.25 * p);
            const sq = Math.max(0, 1 - p * 5) * 0.16 + Math.max(0, p - 0.82) * 0.5 * 0.3;
            sy -= sq; sx += sq * 0.6;
        }
        if (it.shake >= 0) {
            const p = it.shake / SHAKE_TIME, fall = 1 - p;
            rz += Math.sin(p * 26) * 0.28 * fall;
            ox += Math.sin(p * 26 + 1) * 0.07 * fall;
        }
        if (wobbling && it.id !== wobbleExcept) rz += Math.sin(t * 9 + it.phase * 6.283) * WOBBLE_TURN;
        // S3a：idle／act 的偏移（全是 0 的時候跟原本一模一樣）
        y += fx.oy; rz += fx.rz; sx *= fx.sx; sy *= fx.sy;
        let px = it.x + ox + fx.ox, pz = it.z + fx.oz, h = y + lifted + it.floor;      // floor：站在比地面高的地板上（營地小屋 S3 的室內）
        if (it.model) {                              // S3b：立體的那一件要的是還沒換算成看板之前的姿勢
            const ps = it.pose;
            ps.x = px; ps.y = h; ps.z = pz; ps.rz = rz; ps.rc = fx.rc; ps.pf = fx.pf; ps.sx = sx; ps.sy = sy; ps.oy = fx.oy;
            ps.size = it.size; ps.visible = !(it.delay > 0); ps.light = it.light; ps.lift = lifted;
        }
        if (fx.rc !== 0) {                           // 繞看板上某一高度轉：換算成「繞底邊轉」加一小段平移（先在看板的平面裡算，再跟著往後仰）
            const P = fx.pf * it.size * sy, a = fx.rc;
            const tx = P * Math.sin(a), ty = P * (1 - Math.cos(a)), cr = Math.cos(rz), sr = Math.sin(rz);
            const lx = tx * cr - ty * sr, ly = tx * sr + ty * cr;
            px += lx; h += ly * Math.cos(TILT); pz -= ly * Math.sin(TILT);
            rz += a;
        }
        q.setFromEuler(e3.set(-TILT, 0, rz));
        m4.compose(pv.set(px, h, pz), q, sv.set(it.size * sx, it.size * sy, 1));
        it.m.copy(m4);                               // 沒藏之前的矩陣（matrixOf 回這個）
        mesh.setMatrixAt(it.idx, it.hidden || it.model || it.stash ? ZERO : m4);
        if (it.hidx >= 0) { hm4.copy(it.m).multiply(HALO_LOCAL); halo.mesh.setMatrixAt(it.hidx, hm4); halo.mesh.instanceMatrix.needsUpdate = true; }
        // 影子：留在地上，越高越小越淡；還在等落下的不畫
        const fade = Math.max(0, 1 - (h - it.floor) / (it.size * 4 + 2));
        const k = it.delay > 0 ? 0 : (0.45 + 0.55 * fade);
        if (it.stash) shadow.setMatrixAt(it.idx, ZERO);          // 營地小屋 S3：收在合上的小屋裡，影子也不畫
        else shadow.setMatrixAt(it.idx, m4.compose(pv.set(it.x + fx.ox, 0.03 + it.floor, it.z + 0.04 + fx.oz), q.identity(), sv.set(it.size * 0.36 * k, 1, it.size * 0.15 * k)));
        const lf = Math.min(1, lifted * 0.7 + (y > 0 ? Math.min(1, y * 0.3) : 0)) * 0.6;
        shadow.instanceColor.setXYZ(it.idx,
            SHADOW_COLOR[0] + (GRASS_COLOR[0] - SHADOW_COLOR[0]) * lf, SHADOW_COLOR[1] + (GRASS_COLOR[1] - SHADOW_COLOR[1]) * lf, SHADOW_COLOR[2] + (GRASS_COLOR[2] - SHADOW_COLOR[2]) * lf);
        mesh.instanceMatrix.needsUpdate = true;
        shadow.instanceMatrix.needsUpdate = true;
        shadow.instanceColor.needsUpdate = true;
    }
    function sync() { mesh.count = shadow.count = list.length; }

    // ---- S3a：燈（明暗＋光暈） ----
    let colorAttr = null;            // 看板的 instanceColor：第一次有燈的時候才建（沒人叫 setLight 就跟原本一樣）
    function ensureColor() {
        if (colorAttr) return;
        colorAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
        colorAttr.setUsage(THREE.DynamicDrawUsage);
        mesh.instanceColor = colorAttr;
    }
    function writeColor(it) {
        if (!colorAttr) return;
        const dim = it.light === false;
        colorAttr.setXYZ(it.idx, dim ? LIGHT_DIM[0] : 1, dim ? LIGHT_DIM[1] : 1, dim ? LIGHT_DIM[2] : 1);
        colorAttr.needsUpdate = true;
    }
    function ensureHalo() {
        if (halo) return;
        const cv = document.createElement('canvas');
        cv.width = cv.height = 64;
        const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 2, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255,228,140,0.95)'); gr.addColorStop(0.5, 'rgba(255,200,90,0.5)'); gr.addColorStop(1, 'rgba(255,190,80,0)');
        c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        const hmat = kit.basic(0xffffff, { map: tex, transparent: true, depthWrite: false, fog: false });
        const hgeo = new THREE.PlaneGeometry(1, 1);
        const hmesh = new THREE.InstancedMesh(hgeo, hmat, HALO_MAX);
        hmesh.count = 0; hmesh.visible = false; hmesh.frustumCulled = false; hmesh.renderOrder = 0.5; hmesh.name = 'itemHalo';
        hmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.add(hmesh);
        halo = { mesh: hmesh, mat: hmat, geo: hgeo, tex };
    }
    /** 亮著的燈各分一個光暈的位置（最多 HALO_MAX 盞）；沒有燈亮 visible=false（不花 draw call）。 */
    function rebuildHalo() {
        if (!halo) { if (!list.some(i => i.light === true)) return; ensureHalo(); }
        let n = 0;
        lit.length = 0;
        for (const it of list) {
            if (it.light === true && !it.stash && n < HALO_MAX) { it.hidx = n++; lit.push(it); } else it.hidx = -1;      // 收在小屋裡的（S3）不算
        }
        halo.mesh.count = n;
        halo.mesh.visible = n > 0;
        for (const it of lit) { hm4.copy(it.m).multiply(HALO_LOCAL); halo.mesh.setMatrixAt(it.hidx, hm4); }
        halo.mesh.instanceMatrix.needsUpdate = true;
    }
    function startAct(it, kind, onEvent) {
        if (kind === 'launch') {
            if (it.falling) return false;
            it.falling = true; it.vy = -10;                          // 往上衝（最高約 2.1 格），落地用原本的落下程式，彈一下
            it.onLand = () => { it.act = null; if (onEvent) { try { onEvent('land'); } catch (e) { console.error(e); } } };
        } else if (kind === 'hop') {
            it.hop = 0;
        } else if (kind === 'light') {
            it.light = it.light === null ? false : !it.light;        // 沒登記過的算亮著，點一下就暗
            ensureColor(); writeColor(it); rebuildHalo();
            if (it.pose) it.pose.light = it.light;                   // S3b：立體的燈籠下一次 pose 就換亮暗
        }
        const a = { kind, t: 0, dur: ACT_DUR[kind], sign: it.idle === 'whirl' ? -1 : 1, from: 0, to: 0 };
        if (kind === 'flip') {
            a.from = it.act && it.act.kind === 'flip' ? it.flipNow : (it.flipped ? Math.PI : 0);
            it.flipped = !it.flipped;
            a.to = it.flipped ? Math.PI : 0;
        }
        it.act = a;
        active.add(it);
        return true;
    }
    function finishAct(it) {
        if (it.act && it.act.kind === 'flip') it.flipNow = it.flipped ? Math.PI : 0;
        it.act = null;
    }

    const items = {
        group,
        /** 加一件。drop ≥ 0＝延遲幾秒之後從上面落下（落地彈一下、叫一次 onLand）；< 0＝直接站在那裡。 */
        add(id, icon, x, z, opts) {
            const { size = 0.9, drop = -1, onLand, floor = 0 } = opts || {};
            if (byId.has(id)) items.remove(id);
            if (list.length >= capacity) { console.warn('items3d：擺設滿了（' + capacity + '）'); return false; }
            const entry = acquire(icon);
            if (!entry) return false;                           // 圖集的格子用完了
            const it = { id, x, z, size, y: 0, vy: 0, lift: 0, liftNow: 0, delay: 0, falling: false, hop: -1, shake: -1, onLand: onLand || null, phase: hash(String(id)), idx: list.length, entry, hidden: false, stash: false, floor: +floor || 0, m: new THREE.Matrix4(), idle: null, act: null, light: null, flipped: false, flipNow: 0, hidx: -1 };
            if (drop >= 0) { it.delay = Math.max(1e-4, drop); it.y = DROP_FROM; }
            list.push(it); byId.set(id, it);
            writeUV(it); sync(); writeColor(it);
            write(it, 0);
            if (isBusy(it)) active.add(it);
            return true;
        },
        remove(id) {
            const it = byId.get(id);
            if (!it) return;
            byId.delete(id); active.delete(it);
            release(it.entry);
            const last = list.pop();
            if (last !== it) {                                  // 最後一個搬到空出來的位置
                last.idx = it.idx; list[it.idx] = last;
                writeUV(last); writeColor(last); write(last, 0);
            }
            sync();
            if (halo || it.hidx >= 0) rebuildHalo();
            mesh.instanceMatrix.needsUpdate = true; shadow.instanceMatrix.needsUpdate = true; shadow.instanceColor.needsUpdate = true;
        },
        has(id) { return byId.has(id); },
        move(id, x, z) { const it = byId.get(id); if (!it) return; it.x = x; it.z = z; write(it, 0); },
        /** 浮起來 h 單位（拖的時候）；影子留在地上變小變淡。0＝放下。 */
        lift(id, h) { const it = byId.get(id); if (!it) return; it.lift = h; active.add(it); },
        setIcon(id, icon) {
            const it = byId.get(id);
            if (!it) return;
            const next = acquire(icon);
            if (!next) return;                                  // 沒有空格就維持原來的圖
            release(it.entry);
            it.entry = next;
            writeUV(it);
        },
        bounce(id) { const it = byId.get(id); if (!it || it.delay > 0) return; it.hop = 0; active.add(it); },
        shake(id) { const it = byId.get(id); if (!it || it.delay > 0) return; it.shake = 0; active.add(it); },
        /** 佈置模式：全部輕輕搖；exceptId 那一件不搖（拿在手上的）。 */
        wobble(on, exceptId) {
            const was = wobbling;
            wobbling = !!on; wobbleExcept = exceptId === undefined ? null : exceptId;
            if (was && !wobbling) for (const it of list) { write(it, 0); }        // 收回正的
        },
        // ---- 2026-12-25 加的（只加不改：不叫的話跟原本一模一樣） ----
        /** 那一件現在在 InstancedMesh 裡是第幾個（拿掉別件時最後一件會搬過來，所以每次要用再問）；沒有回 -1。 */
        indexOf(id) { const it = byId.get(id); return it ? it.idx : -1; },
        /** 那一件現在的矩陣（含落下、浮起、彈、晃、搖；藏起來的照樣回沒藏的樣子）寫進 out 回 out；沒有回 null。
         *  還在等著落下的那一件是縮成 0 的矩陣（跟畫出來的一樣）。 */
        matrixOf(id, out) { const it = byId.get(id); return it ? out.copy(it.m) : null; },
        /** 藏起來（false）／顯示（true）一件：看板縮成 0、影子照畫；落下、彈、晃、搖、浮起都照常在算，顯示回來就是那時候該在的樣子。 */
        setVisible(id, on) {
            const it = byId.get(id);
            if (!it || it.hidden === !on) return;
            it.hidden = !on;
            mesh.setMatrixAt(it.idx, it.hidden || it.model || it.stash ? ZERO : it.m);
            mesh.instanceMatrix.needsUpdate = true;
        },
        // ---- 2026-12-27 加的（營地小屋 S3，只加不改：不叫的話跟原本一模一樣） ----
        /** 收起來（true）／放出來（false）一件：小屋合上時室內的擺設用。看板、影子都縮成 0，不算光暈、不做 idle；
         *  落下、彈、晃、act 照常在算（it.m 照常寫，放出來就是那時候該在的樣子）。跟 setVisible 是分開的兩個開關。 */
        setStash(id, on) {
            const it = byId.get(id);
            if (!it || !!it.stash === !!on) return;
            it.stash = !!on;
            write(it, clockT);
            if (it.light === true) rebuildHalo();
            if (isBusy(it)) active.add(it);
        },
        /** 那一件現在是不是收著（setStash）；沒有回 false。 */
        stashed(id) { const it = byId.get(id); return !!(it && it.stash); },
        /** 那一件現在是不是藏著（setVisible(id, false)）；沒有回 false。 */
        hidden(id) { const it = byId.get(id); return !!(it && it.hidden); },
        /** 平的世界座標和看板的寬高，給 world 投影成螢幕框。 */
        box(id) { const it = byId.get(id); return it ? { x: it.x, z: it.z, w: it.size, h: it.size, lift: it.liftNow } : null; },
        // ---- 2026-12-26 加的（S3a，只加不改） ----
        /** 平常自己動（kind 見檔頭；null＝不動）。佈置模式和 idleOn=false 時不動。 */
        setIdle(id, kind) {
            const it = byId.get(id);
            if (!it) return;
            it.idle = kind || null;
            if (it.idle) active.add(it); else write(it, clockT);
        },
        /** 做一件事（kind 見檔頭），做完自己清掉；回有沒有開始（沒這一件、還在等落下、火箭還在空中回 false）。
         *  onEvent('land')：火箭落地時叫一次。 */
        act(id, kind, onEvent) {
            const it = byId.get(id);
            if (!it || it.delay > 0 || !ACT_DUR[kind]) return false;
            return startAct(it, kind, onEvent);
        },
        /** 燈亮（true）／暗（false）：看板變暗或恢復，亮著的有一圈暖光。 */
        setLight(id, on) {
            const it = byId.get(id);
            if (!it) return;
            it.light = !!on;
            ensureColor(); writeColor(it); rebuildHalo();
            if (it.pose) it.pose.light = it.light;
        },
        /** { idle, act, light, flipped }：idle／act 是名字或 null；light 是 true／false，沒當過燈的 null。沒有這一件回 null。 */
        stateOf(id) {
            const it = byId.get(id);
            return it ? { idle: it.idle, act: it.act ? it.act.kind : null, light: it.light, flipped: it.flipped } : null;
        },
        /** 所有 idle 的總開關（自動檢查要「站著不動」的時候關掉）。 */
        get idleOn() { return idleOn; },
        set idleOn(v) { idleOn = !!v; for (const it of list) if (it.idle) active.add(it); },
        // ---- 2026-12-27 加的（S2 舉在頭上搬，只加不改） ----
        /** 這一件的光暈這一幀改畫在 m（看板的矩陣，跟 matrixOf 同一種）那裡：world 把擺設畫在隊員頭上時，光暈跟過去。
         *  只改這一幀已經寫好的光暈位置（之後 write() 會照它自己的位置重寫）；沒有光暈（沒亮）的什麼都不做。回有沒有改。 */
        haloAt(id, m) {
            const it = byId.get(id);
            if (!it || it.hidx < 0 || !halo) return false;
            hm4.copy(m).multiply(HALO_LOCAL); halo.mesh.setMatrixAt(it.hidx, hm4); halo.mesh.instanceMatrix.needsUpdate = true;
            return true;
        },
        // ---- 2026-12-27 加的（S3b 立體擺設，只加不改） ----
        /** 這一件改由立體模型畫（true）／回到看板（false）：看板縮成 0 不畫，影子、光暈、落下、彈、晃、搖、idle、act、浮起來照常在算。 */
        setModel(id, on) {
            const it = byId.get(id);
            if (!it || it.model === !!on) return;
            it.model = !!on;
            if (it.model && !it.pose) it.pose = { x: 0, y: 0, z: 0, rz: 0, rc: 0, pf: 0.5, sx: 1, sy: 1, oy: 0, size: it.size, visible: false, light: null, lift: 0 };
            write(it, clockT);
        },
        /** 立體的那一件這一刻的姿勢（write() 算的，跟看板同一份數字、只是沒換算成往後仰的看板）：
         *  { x, y, z 底部中心（y 含落下、彈、浮起來、idle 往上飄）, rz 繞底邊轉, rc 繞 pf 那一高度（0 底～1 頂）轉, pf, sx, sy 縮放, oy idle／act 往上飄多少,
         *    size, visible（false＝還在等著落下）, light, lift }。不是立體的、沒有這一件回 null。回的物件會被下一幀蓋掉，要留就自己抄。 */
        poseOf(id) { const it = byId.get(id); return it && it.model ? it.pose : null; },
        update(dt, t) {
            clockT = t;
            if (wobbling) for (const it of list) active.add(it);
            for (const it of active) {
                if (it.act) { it.act.t += dt; if (it.act.t >= it.act.dur) finishAct(it); }
                if (it.delay > 0) { it.delay -= dt; if (it.delay <= 0) { it.delay = 0; it.falling = true; it.vy = 0; } }
                if (it.falling) {
                    it.vy += GRAVITY * dt; it.y -= it.vy * dt;
                    if (it.y <= 0) {
                        it.y = 0; it.vy = 0; it.falling = false; it.hop = 0;
                        const cb = it.onLand; it.onLand = null;
                        if (cb) { try { cb(it.id); } catch (e) { console.error(e); } }
                    }
                }
                if (it.hop >= 0) { it.hop += dt; if (it.hop >= HOP_TIME) it.hop = -1; }
                if (it.shake >= 0) { it.shake += dt; if (it.shake >= SHAKE_TIME) it.shake = -1; }
                if (it.liftNow !== it.lift) {
                    it.liftNow += (it.lift - it.liftNow) * Math.min(1, dt * LIFT_FOLLOW);
                    if (Math.abs(it.liftNow - it.lift) <= 1e-3) it.liftNow = it.lift;
                }
                write(it, t);
                if (!isBusy(it) && !wobbling) active.delete(it);
            }
            if (halo && halo.mesh.visible) halo.mat.opacity = 0.8 + 0.2 * Math.sin(t * TWO_PI * 2);     // 光暈微微脹縮（2 Hz）
        },
        get info() { return { count: list.length, slots: byIcon.size, calls: 2 + (halo && halo.mesh.visible ? 1 : 0), halo: halo ? halo.mesh.count : 0 }; },
        dispose() {
            group.removeFromParent();
            geo.dispose(); mat.dispose(); texture.dispose();
            shadow.geometry.dispose(); shadow.material.dispose();
            mesh.dispose(); shadow.dispose();
            if (halo) { halo.mesh.removeFromParent(); halo.geo.dispose(); halo.mat.dispose(); halo.tex.dispose(); halo.mesh.dispose(); halo = null; }
            list.length = 0; byId.clear(); active.clear(); byIcon.clear();
        },
        canvas       // 除錯：看圖集長怎樣
    };
    return items;
}
