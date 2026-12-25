// 營地 3D 的擺設：表情符號畫成一張圖集，每一件是一片立在地上的小看板，全部用同一個 InstancedMesh（一次 draw call），
// 腳下的影子再用一個（第二次 draw call）。只管畫面，不出聲音；落地的聲音由 onLand 交給外面。
// 不 import three 也不 import bend.js：kit 是 { THREE, lambert, basic, bend, bendPoint, LOG }，由 world3d 傳進來。
// 座標：x 往右、z 往畫面這一邊、y 往上；看板底邊在 y=0、面朝 +z、往後仰一點。
// 圖集用的格子是回收的：拿掉的格子下一個新的表情符號會接著用；同一個表情符號兩件共用一格（用計數）。
// 2026-12-25 只加不改（給 world3d）：indexOf(id)、matrixOf(id, out)、setVisible(id, on)、hidden(id)——不叫的話跟原本一模一樣。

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
    function isBusy(it) {
        return it.delay > 0 || it.falling || it.hop >= 0 || it.shake >= 0 || Math.abs(it.liftNow - it.lift) > 1e-3;
    }
    function write(it, t) {
        let y = it.y, rz = 0, ox = 0, sx = 1, sy = 1, lifted = it.liftNow;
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
        const h = y + lifted;
        q.setFromEuler(e3.set(-TILT, 0, rz));
        m4.compose(pv.set(it.x + ox, h, it.z), q, sv.set(it.size * sx, it.size * sy, 1));
        it.m.copy(m4);                               // 沒藏之前的矩陣（matrixOf 回這個）
        mesh.setMatrixAt(it.idx, it.hidden ? ZERO : m4);
        // 影子：留在地上，越高越小越淡；還在等落下的不畫
        const fade = Math.max(0, 1 - h / (it.size * 4 + 2));
        const k = it.delay > 0 ? 0 : (0.45 + 0.55 * fade);
        shadow.setMatrixAt(it.idx, m4.compose(pv.set(it.x, 0.03, it.z + 0.04), q.identity(), sv.set(it.size * 0.36 * k, 1, it.size * 0.15 * k)));
        const lf = Math.min(1, lifted * 0.7 + (y > 0 ? Math.min(1, y * 0.3) : 0)) * 0.6;
        shadow.instanceColor.setXYZ(it.idx,
            SHADOW_COLOR[0] + (GRASS_COLOR[0] - SHADOW_COLOR[0]) * lf, SHADOW_COLOR[1] + (GRASS_COLOR[1] - SHADOW_COLOR[1]) * lf, SHADOW_COLOR[2] + (GRASS_COLOR[2] - SHADOW_COLOR[2]) * lf);
        mesh.instanceMatrix.needsUpdate = true;
        shadow.instanceMatrix.needsUpdate = true;
        shadow.instanceColor.needsUpdate = true;
    }
    function sync() { mesh.count = shadow.count = list.length; }

    const items = {
        group,
        /** 加一件。drop ≥ 0＝延遲幾秒之後從上面落下（落地彈一下、叫一次 onLand）；< 0＝直接站在那裡。 */
        add(id, icon, x, z, opts) {
            const { size = 0.9, drop = -1, onLand } = opts || {};
            if (byId.has(id)) items.remove(id);
            if (list.length >= capacity) { console.warn('items3d：擺設滿了（' + capacity + '）'); return false; }
            const entry = acquire(icon);
            if (!entry) return false;                           // 圖集的格子用完了
            const it = { id, x, z, size, y: 0, vy: 0, lift: 0, liftNow: 0, delay: 0, falling: false, hop: -1, shake: -1, onLand: onLand || null, phase: hash(String(id)), idx: list.length, entry, hidden: false, m: new THREE.Matrix4() };
            if (drop >= 0) { it.delay = Math.max(1e-4, drop); it.y = DROP_FROM; }
            list.push(it); byId.set(id, it);
            writeUV(it); sync();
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
                writeUV(last); write(last, 0);
            }
            sync();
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
            mesh.setMatrixAt(it.idx, it.hidden ? ZERO : it.m);
            mesh.instanceMatrix.needsUpdate = true;
        },
        /** 那一件現在是不是藏著（setVisible(id, false)）；沒有回 false。 */
        hidden(id) { const it = byId.get(id); return !!(it && it.hidden); },
        /** 平的世界座標和看板的寬高，給 world 投影成螢幕框。 */
        box(id) { const it = byId.get(id); return it ? { x: it.x, z: it.z, w: it.size, h: it.size, lift: it.liftNow } : null; },
        update(dt, t) {
            if (wobbling) for (const it of list) active.add(it);
            for (const it of active) {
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
        },
        get info() { return { count: list.length, slots: byIcon.size, calls: 2 }; },
        dispose() {
            group.removeFromParent();
            geo.dispose(); mat.dispose(); texture.dispose();
            shadow.geometry.dispose(); shadow.material.dispose();
            mesh.dispose(); shadow.dispose();
            list.length = 0; byId.clear(); active.clear(); byIcon.clear();
        },
        canvas       // 除錯：看圖集長怎樣
    };
    return items;
}
