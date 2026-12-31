// 地上的標記（營地 3D）：靠近時腳下會呼吸的黃圈、佈置時的 5×5 淡格線、綠格／紅格、選起來的黃圈。
// 顏色、透明度照舊的 2D 營地（screens/camp.js 的 drawMarks）。一格＝1 單位，格子 (c, r) 的中心是 (c+0.5, r+0.5)。
// 材質用 kit.basic（會跟著地面彎），所以每一塊都切得細一點，不然大平面彎不下去。
// kit＝{ THREE, lambert, basic, bend, bendPoint, LOG }，這支檔不自己 import 任何東西。

const Y = 0.03;                 // 貼在地上的高度
const SEG = 6;                  // 一格沿 z 切幾段
const RING_SEG = 48;
const PULSE_SPEED = 4;          // 黃圈呼吸的快慢（舊的：time.now * 4）

export function createMarks3d(kit) {
    const { THREE, basic } = kit;
    const group = new THREE.Group();
    const own = [];             // 自己建的 geometry、material，dispose 用
    const keep = (x) => { own.push(x); return x; };
    const show = (m, on) => { m.visible = !!on; };
    const ready = (m, order) => { m.frustumCulled = false; m.renderOrder = order; group.add(m); return m; };
    const flat = (color, opacity) => keep(basic(color, { transparent: true, depthWrite: false, opacity, side: THREE.FrontSide, fog: false }));       // 提示用的記號不吃霧（N1）

    // ---- 5×5 格線：12 條細帶（橫 6、直 6）合成一個 geometry，每條帶沿長邊切成 20 段 ----
    const W = 0.035, STEPS = 20, LINES = 6;
    const gridPos = new Float32Array(2 * LINES * (STEPS + 1) * 2 * 3);
    const gridIdx = [];
    for (let s = 0; s < 2 * LINES; s++) {
        const base = s * (STEPS + 1) * 2;
        for (let i = 0; i < STEPS; i++) {
            const a = base + i * 2;
            if (s < LINES) gridIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);     // 橫線：照這個順序面朝 +y
            else gridIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);               // 直線的頂點是反著排的，順序也反過來才朝 +y
        }
    }
    const gridGeo = keep(new THREE.BufferGeometry());
    gridGeo.setAttribute('position', new THREE.BufferAttribute(gridPos, 3));
    gridGeo.setIndex(gridIdx);
    const grid = ready(new THREE.Mesh(gridGeo, flat(0xffffff, 0.3)), 1);
    function fillGrid(c0, r0) {                     // c0, r0＝左上角那一條線的格線座標（focus-2）
        let v = 0;
        const put = (x, z) => { gridPos[v++] = x; gridPos[v++] = Y; gridPos[v++] = z; };
        for (let k = 0; k < LINES; k++) {           // 橫線（z 固定）：x 走 5 格
            const z = r0 + k;
            for (let i = 0; i <= STEPS; i++) { const x = c0 + i / STEPS * 5; put(x, z - W / 2); put(x, z + W / 2); }
        }
        for (let k = 0; k < LINES; k++) {           // 直線（x 固定）：z 走 5 格
            const x = c0 + k;
            for (let i = 0; i <= STEPS; i++) { const z = r0 + i / STEPS * 5; put(x - W / 2, z); put(x + W / 2, z); }
        }
        gridGeo.attributes.position.needsUpdate = true;
    }

    // ---- 綠格／紅格：一塊 0.9×0.9，沿 z 切 6 段（照舊的 roundRect 往內縮 5/100） ----
    const cellGeo = keep(new THREE.PlaneGeometry(0.9, 0.9, 4, SEG).rotateX(-Math.PI / 2));
    const okMat = flat(0x58d8a5, 0.6), badMat = flat(0xff6b5e, 0.6);
    const cell = ready(new THREE.Mesh(cellGeo, okMat), 2);

    // ---- 黃圈：同一個細的圓環，兩個地方用（選起來的、靠近的）；scale 決定橢圓多大 ----
    const ringGeo = keep(new THREE.RingGeometry(0.8, 1, RING_SEG, 1).rotateX(-Math.PI / 2));   // 外徑 1、帶寬 0.2（再用 scale 調）
    const selMat = flat(0xffd166, 0.95), nearMat = flat(0xffd166, 0.7);
    const ringOf = (mat, order) => ready(new THREE.Mesh(ringGeo, mat), order);
    const selected = ringOf(selMat, 3), nearRing = ringOf(nearMat, 3);
    for (const m of [grid, cell, selected, nearRing]) show(m, false);

    const marks = {
        group,
        /** 靠近的東西腳下的圈（x, z＝中心，rx, rz＝半徑）；傳 null 就藏起來。 */
        near(x, z, rx, rz) {
            if (x == null) { show(nearRing, false); marks._near = null; return; }
            marks._near = { x, z, rx, rz };
            nearRing.position.set(x, Y, z);
            nearRing.scale.set(rx, 1, rz);
            show(nearRing, true);
        },
        /** 佈置的標記；欄位是 null 的就不畫，全部 null＝什麼都沒有。 */
        decor({ focus = null, cell: cellInfo = null, selected: sel = null } = {}) {
            show(grid, !!focus);
            if (focus) { fillGrid(focus.c - 2, focus.r - 2); }
            show(cell, !!cellInfo);
            if (cellInfo) { cell.material = cellInfo.ok ? okMat : badMat; cell.position.set(cellInfo.c + 0.5, Y, cellInfo.r + 0.5); }
            show(selected, !!sel);
            if (sel) { selected.position.set(sel.c + 0.5, Y, sel.r + 0.5); selected.scale.set(0.46, 1, 0.3); }
        },
        /** t＝秒；黃圈（靠近的）的透明度照 0.55 ± 0.25 呼吸。 */
        update(t) {
            if (nearRing.visible) nearMat.opacity = 0.55 + Math.sin(t * PULSE_SPEED) * 0.25;
        },
        dispose() {
            for (const o of own) o.dispose();
            own.length = 0;
            if (group.parent) group.parent.remove(group);
        },
        /** 除錯用：現在開了幾個 mesh（＝多幾個 draw call）。 */
        get calls() { return group.children.filter((m) => m.visible).length; },
        _near: null,
        nodes: { grid, cell, selected, nearRing }
    };
    return marks;
}
