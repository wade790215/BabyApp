// 營地 3D 的東西：樹、灌木、石頭（InstancedMesh）和固定的幾樣（帳篷、告示板、營火、盆栽、石頭迷宮）。
// 每個樹格畫高樹、矮灌木還是蕨叢照 treeplan.js（2026-12-30 N1）；矮灌木用樹葉球、蕨叢用針葉錐的同一個 InstancedMesh，不多 draw call。
// createProps 另外回 trees／treeParts(i)／hideTree(i, on)／hiddenTrees：給 world3d 把擋住隊員的那一兩棵樹換成單獨的半透明 mesh（不叫就跟原本一樣）。
import * as THREE from '../../../../vendor/three.module.min.js';
import { hash2 } from '../campgrid.js';
import { lambert, basic } from './bend.js';
import { disposeGroup } from './ground3d.js';
import { treePlan } from './treeplan.js';

const mesh = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };

const shadeMat = () => basic(0x1f3a1a, { transparent: true, opacity: 0.2, depthWrite: false });

/** 腳下一片淡淡的圓影子。回一個 Mesh，由呼叫的人加進場景、放位置（y 先放在 0.02）。 */
export function blobShadow(rx, rz) {
    const m = mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), shadeMat(), 0, 0.02, 0);
    m.scale.set(rx, 1, rz);
    return m;
}

/** 樹、灌木、石頭和它們的影子。opts.skip＝{ 'c,r': true }：那幾格不畫（換成可以點的動植物自己的模型，nature3d.js；2026-12-31 N3）。 */
export function createProps(map, CAMP_MAP, opts) {
    const group = new THREE.Group(), skip = (opts && opts.skip) || {};
    const props = treePlan(CAMP_MAP).filter((p) => !(p.inMap && skip[p.c + ',' + p.r]));
    for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
        const ch = CAMP_MAP.rows[r][c];
        if (ch === 'B') props.push({ kind: 'bush', c, r });
        else if (ch === 'R') props.push({ kind: 'rock', c, r });
    }
    const trees = props.filter((p) => p.kind === 'tall'), lows = props.filter((p) => p.kind === 'low'), ferns = props.filter((p) => p.kind === 'fern'), bushes = props.filter((p) => p.kind === 'bush'), rocks = props.filter((p) => p.kind === 'rock');
    const round = trees.filter((p) => hash2(p.c, p.r, 7) >= 0.34), pine = trees.filter((p) => hash2(p.c, p.r, 7) < 0.34);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    const put = (mesh, i, x, y, z, sx, sy, sz, color, ry) => {
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ry || 0);
        mesh.setMatrixAt(i, m4.compose(v.set(x, y, z), q, s.set(sx, sy, sz)));
        if (color !== undefined) mesh.setColorAt(i, col.set(color));
    };
    const FERN_LEAVES = 7;
    const GREENS = [0x4FAE5B, 0x5DBB63, 0x44A257, 0x6BC46D];
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.17, 1, 8), lambert(0x9A6B43), trees.length);
    const leaf = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), lambert(0xffffff), round.length * 3 + bushes.length * 2 + lows.length * 3);
    const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 9), lambert(0xffffff), pine.length * 3 + ferns.length * FERN_LEAVES);
    const rock = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), lambert(0xffffff, { flatShading: true }), rocks.length * 2);
    const shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), basic(0x1f3a1a, { transparent: true, opacity: 0.2, depthWrite: false }), props.length);
    let li = 0, ci = 0, si = 0;
    const treeInfo = [];             // 每一棵：位置、大小、在三個 InstancedMesh 裡是第幾個（給 hideTree／treeParts）
    trees.forEach((p, i) => {
        const x = p.c + 0.5 + (hash2(p.c, p.r, 1) - 0.5) * 0.3, z = p.r + 0.5 + (hash2(p.c, p.r, 2) - 0.5) * 0.3, k = 0.9 + hash2(p.c, p.r, 3) * 0.35;
        const green = GREENS[Math.floor(hash2(p.c, p.r, 4) * GREENS.length)];
        const info = { x, z, k, pine: false, top: 0, r: 0, parts: [[trunk, i]] };
        if (hash2(p.c, p.r, 7) >= 0.34) {
            put(trunk, i, x, 0.5 * k, z, k, k, k);
            info.parts.push([leaf, li], [leaf, li + 1], [leaf, li + 2]);
            put(leaf, li++, x, 1.45 * k, z, 0.7 * k, 0.66 * k, 0.7 * k, green);
            put(leaf, li++, x - 0.36 * k, 1.12 * k, z + 0.14 * k, 0.46 * k, 0.42 * k, 0.46 * k, green);
            put(leaf, li++, x + 0.38 * k, 1.16 * k, z + 0.1 * k, 0.48 * k, 0.44 * k, 0.48 * k, green);
            info.top = 2.11 * k; info.r = 0.86 * k;
        } else {
            put(trunk, i, x, 0.3 * k, z, k * 0.9, k * 0.6, k * 0.9);
            info.parts.push([cone, ci], [cone, ci + 1], [cone, ci + 2]);
            put(cone, ci++, x, 0.95 * k, z, 0.66 * k, 0.95 * k, 0.66 * k, 0x2F8F5B);
            put(cone, ci++, x, 1.45 * k, z, 0.52 * k, 0.85 * k, 0.52 * k, 0x38A067);
            put(cone, ci++, x, 1.9 * k, z, 0.36 * k, 0.7 * k, 0.36 * k, 0x45B274);
            info.pine = true; info.top = 2.25 * k; info.r = 0.66 * k;
        }
        treeInfo.push(info);
        put(shadow, si++, x, 0.02, z + 0.05, 0.62 * k, 1, 0.42 * k);
    });
    bushes.forEach((p) => {
        const x = p.c + 0.5, z = p.r + 0.5;
        put(leaf, li++, x - 0.14, 0.28, z, 0.4, 0.34, 0.38, 0x5DBB63);
        put(leaf, li++, x + 0.18, 0.24, z + 0.06, 0.32, 0.28, 0.32, 0x6BC46D);
        put(shadow, si++, x, 0.02, z + 0.05, 0.52, 1, 0.3);
    });
    // 樹格裡的矮灌木叢：三顆球，比院子裡的灌木高一點、寬滿一格（那一格走不過去）
    lows.forEach((p) => {
        const x = p.c + 0.5 + (hash2(p.c, p.r, 1) - 0.5) * 0.12, z = p.r + 0.5 + (hash2(p.c, p.r, 2) - 0.5) * 0.12, k = 0.95 + hash2(p.c, p.r, 3) * 0.3, side = hash2(p.c, p.r, 5) < 0.5 ? -1 : 1;
        const g = Math.floor(hash2(p.c, p.r, 4) * GREENS.length);
        put(leaf, li++, x + 0.04 * side, 0.4 * k, z - 0.08, 0.4 * k, 0.38 * k, 0.36 * k, GREENS[g]);
        put(leaf, li++, x - 0.26 * side, 0.25 * k, z + 0.06, 0.33 * k, 0.28 * k, 0.31 * k, GREENS[(g + 1) % 4]);
        put(leaf, li++, x + 0.29 * side, 0.22 * k, z + 0.09, 0.29 * k, 0.25 * k, 0.28 * k, GREENS[(g + 3) % 4]);
        put(shadow, si++, x, 0.02, z + 0.05, 0.6 * k, 1, 0.38 * k);
    });
    // 蕨叢：壓扁的長錐從中間往外斜出去一圈，中間再一根直的
    const FERNS = [0x2F8F5B, 0x38A067, 0x45B274], up = new THREE.Vector3(0, 1, 0), lean = new THREE.Vector3(), q2 = new THREE.Quaternion();
    ferns.forEach((p) => {
        const x = p.c + 0.5, z = p.r + 0.5, k = 0.95 + hash2(p.c, p.r, 3) * 0.25, a0 = hash2(p.c, p.r, 5) * 6;
        for (let j = 0; j < FERN_LEAVES; j++) {
            const mid = j === FERN_LEAVES - 1, a = a0 + j * Math.PI * 2 / (FERN_LEAVES - 1), tilt = mid ? 0.08 : 0.72 + 0.16 * (j % 2), h = (mid ? 0.72 : 0.86) * k;
            q.setFromAxisAngle(up, a).multiply(q2.setFromAxisAngle(lean.set(1, 0, 0), tilt));
            v.set(0, h / 2, 0).applyQuaternion(q);
            cone.setMatrixAt(ci, m4.compose(v.set(v.x + x, v.y + 0.02, v.z + z), q, s.set(0.17 * k, h, 0.07 * k)));
            cone.setColorAt(ci++, col.set(FERNS[j % 3]));
        }
        put(shadow, si++, x, 0.02, z + 0.05, 0.6 * k, 1, 0.38 * k);
    });
    rocks.forEach((p, i) => {
        const x = p.c + 0.5, z = p.r + 0.5;
        put(rock, i * 2, x - 0.08, 0.22, z, 0.42, 0.34, 0.38, 0xAEB4C2, hash2(p.c, p.r, 5) * 6);
        put(rock, i * 2 + 1, x + 0.26, 0.12, z + 0.16, 0.2, 0.16, 0.2, 0xC3C8D4, hash2(p.c, p.r, 6) * 6);
        put(shadow, si++, x, 0.02, z + 0.05, 0.5, 1, 0.3);
    });
    for (const m of [trunk, leaf, cone, rock, shadow]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; group.add(m); }
    group.traverse((o) => { o.frustumCulled = false; });

    // ---- 給 world3d 做「擋住隊員的樹變半透明」用（2026-12-25 加的；不叫這幾個的話跟原本一模一樣） ----
    // 每一棵樹原本的矩陣先記下來；hideTree(i, true) 把它在整批裡的那幾個縮成 0，false 放回去。影子不動。
    const saved = treeInfo.map((t) => t.parts.map(([m, idx]) => { const mm = new THREE.Matrix4(); m.getMatrixAt(idx, mm); return mm; }));
    const hidden = new Set();
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    return {
        group,
        /** 每一棵樹：{ x, z, k, pine, top, r }（x、z＝樹幹的位置；top＝樹梢多高、r＝樹冠的半徑，格子單位）。不要改裡面的值。 */
        trees: treeInfo.map((t) => ({ x: t.x, z: t.z, k: t.k, pine: t.pine, top: t.top, r: t.r })),
        /** 第 i 棵樹的每一片：[{ geometry, matrix（Matrix4 複本）, color（Color 複本） }]。geometry 是整批共用的，不要 dispose。 */
        treeParts(i) {
            const t = treeInfo[i];
            if (!t) return [];
            return t.parts.map(([m, idx], j) => {
                const color = new THREE.Color();
                if (m.instanceColor) m.getColorAt(idx, color); else color.copy(m.material.color);
                return { geometry: m.geometry, matrix: saved[i][j].clone(), color };
            });
        },
        /** 把第 i 棵樹從整批裡藏起來（true）／放回去（false）。 */
        hideTree(i, on) {
            const t = treeInfo[i];
            if (!t || hidden.has(i) === !!on) return;
            if (on) hidden.add(i); else hidden.delete(i);
            t.parts.forEach(([m, idx], j) => { m.setMatrixAt(idx, on ? ZERO : saved[i][j]); m.instanceMatrix.needsUpdate = true; });
        },
        get hiddenTrees() { return Array.from(hidden); },
        dispose() { disposeGroup(group); }
    };
}

/**
 * 把幾片（[{ geometry, matrix, color }]）合成一個 geometry（位置已經擺好、顏色寫在頂點上）：很多零件只要一個 mesh、一個 draw call。
 * 用在擋住隊員的樹（treeParts(i) 那幾片）和不會動的固定物（下面的 fuse）。沒有 index 的（IcosahedronGeometry）照頂點順序接。
 * 回新的 BufferGeometry，叫的人自己 dispose；原本共用的 geometry 不動。
 */
export function mergeParts(parts) {
    let nv = 0, ni = 0;
    for (const p of parts) { const n = p.geometry.attributes.position.count; nv += n; ni += p.geometry.index ? p.geometry.index.count : n; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), color = new Float32Array(nv * 3), index = new Uint16Array(ni);
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    let at = 0, ii = 0;
    for (const p of parts) {
        const gp = p.geometry.attributes.position, gn = p.geometry.attributes.normal, gi = p.geometry.index;
        nm.getNormalMatrix(p.matrix);
        for (let i = 0, n = gi ? gi.count : gp.count; i < n; i++) index[ii++] = (gi ? gi.getX(i) : i) + at;
        for (let i = 0; i < gp.count; i++, at++) {
            v.fromBufferAttribute(gp, i).applyMatrix4(p.matrix).toArray(pos, at * 3);
            v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize().toArray(nor, at * 3);
            p.color.toArray(color, at * 3);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return g;
}

export const mergeTreeParts = mergeParts;

/**
 * 把 parent 底下這幾個不會動的 mesh 換成合好的一個（2026-12-30 N2）。mat 是合好的那一個自己的材質：
 * 每一樣東西各自一份，因為 world3d 的淡出是照材質改透明度的。
 * 標了 userData.thin 的不能丟進來（它們單獨變淡），丟進來會直接丟例外。
 * 三角形照 meshes 的順序畫：淡出（半透明）時沒有人再替零件排先後，所以要由遠到近給，看起來才跟分開畫的時候一樣。
 */
function fuse(parent, meshes, mat) {
    if (meshes.some((m) => m.userData.thin)) throw new Error('fuse：標了 thin 的零件不能合進來');
    const parts = meshes.map((m) => { m.updateMatrix(); return { geometry: m.geometry, matrix: m.matrix, color: m.material.color }; });
    mesh(mergeParts(parts), mat, 0, 0, 0, parent);
    for (const m of meshes) { parent.remove(m); m.geometry.dispose(); m.material.dispose(); }
}
/** 合起來之後的材質：顏色在頂點上。 */
const fused = (extra) => lambert(0xffffff, Object.assign({ vertexColors: true }, extra));

/** 固定的東西：帳篷、告示板、營火、盆栽、石頭迷宮。各自一個 Group（位置在地圖上，影子在自己裡面）。
 *  告示板、營火、石頭迷宮不會動的零件合成一兩個 mesh（2026-12-30 N2；33 個 → 9 個）；帳篷、盆栽、火焰沒有合。
 *  很細的零件（帳篷的旗桿、旗子）的 mesh 標了 userData.thin = true，world3d 的遮擋拿它們另外算。 */
export function createPlaces(map) {
    const group = new THREE.Group();
    const centerOf = (id) => { const c = map.places[id].cells; return { x: c[0] + c[2] / 2, z: c[1] + c[3] / 2 }; };
    const shade = (parent, x, z, rx, rz) => { const b = blobShadow(rx, rz); b.position.set(x, 0.02, z); parent.add(b); return b; };

    const t = centerOf('tent'), tent = new THREE.Group();
    tent.position.set(t.x, 0, t.z + 0.1);
    group.add(tent);
    const R = 1.55, H = 2.1, ap = R * Math.SQRT1_2;
    mesh(new THREE.ConeGeometry(R, H, 4).rotateY(Math.PI / 4), lambert(0xF6E7C8, { flatShading: true }), 0, H / 2, 0, tent);
    const door = new THREE.Shape(); door.moveTo(-0.42, 0); door.lineTo(0.42, 0); door.lineTo(0, 1.15); door.closePath();
    const d = mesh(new THREE.ShapeGeometry(door), lambert(0x6B4A3A, { side: THREE.DoubleSide }), 0, 0.02, ap + 0.015, tent);
    d.rotation.x = -Math.atan(ap / H);
    // 旗桿和旗子標 userData.thin：很細，整樣東西蓋住隊員的比例量不出來，world3d 另外看它們有沒有擋到隊員的頭、單獨變淡
    const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), lambert(0x9A6B43), 0, H + 0.3, 0, tent);
    pole.userData.thin = true;
    const flag = new THREE.Shape(); flag.moveTo(0, 0); flag.lineTo(0.42, 0.13); flag.lineTo(0, 0.26); flag.closePath();
    mesh(new THREE.ShapeGeometry(flag), lambert(0xF2674A, { side: THREE.DoubleSide }), 0.03, H + 0.36, 0, tent).userData.thin = true;
    shade(tent, 0, 0.15, 1.5, 1.15);

    const s = centerOf('sign'), sign = new THREE.Group();
    sign.position.set(s.x, 0, s.z);
    group.add(sign);
    fuse(sign, [        // 由後往前：兩根柱子、板子、兩張紙
        mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), lambert(0x9A6B43), -0.3, 0.55, 0, sign),
        mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), lambert(0x9A6B43), 0.3, 0.55, 0, sign),
        mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08), lambert(0xC99862), 0, 0.92, 0.02, sign),
        mesh(new THREE.BoxGeometry(0.3, 0.38, 0.02), lambert(0xFFFDF5), -0.2, 0.93, 0.07, sign),
        mesh(new THREE.BoxGeometry(0.3, 0.38, 0.02), lambert(0xFFF1B8), 0.2, 0.93, 0.07, sign)
    ], fused());
    shade(sign, 0, 0.05, 0.55, 0.22);

    const f = centerOf('fire'), fire = new THREE.Group();
    fire.position.set(f.x, 0, f.z);
    group.add(fire);
    // 石頭是平的面（flatShading）、木柴是圓的，明暗算法不一樣，所以各合一個
    const pebbles = [], logs = [];
    for (let i = 0; i < 7; i++) pebbles.push(mesh(new THREE.IcosahedronGeometry(0.1, 0), lambert(0xAEB4C2, { flatShading: true }), Math.cos(i * 0.9) * 0.38, 0.06, Math.sin(i * 0.9) * 0.38, fire));
    for (let i = 0; i < 3; i++) { const log = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 7), lambert(0x7C5334), 0, 0.1, 0, fire); log.rotation.set(Math.PI / 2, 0, 0); log.rotation.z = i * 1.05; logs.push(log); }
    fuse(fire, pebbles, fused({ flatShading: true }));
    fuse(fire, logs, fused());
    const flame = new THREE.Group();
    fire.add(flame);
    mesh(new THREE.ConeGeometry(0.2, 0.55, 8), basic(0xFF8A3D), 0, 0.42, 0, flame);
    mesh(new THREE.ConeGeometry(0.11, 0.34, 8), basic(0xFFD75E), 0, 0.34, 0.02, flame);
    shade(fire, 0, 0, 0.5, 0.36);

    const p = centerOf('plant'), plant = new THREE.Group();
    plant.position.set(p.x, 0, p.z);
    group.add(plant);
    mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.26, 10), lambert(0xD9825B), 0, 0.13, 0, plant);
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), lambert(0x4FAE5B), 0, 0.4, 0, plant);
    const l1 = mesh(new THREE.SphereGeometry(0.14, 10, 8), lambert(0x6BC46D), -0.1, 0.5, 0, plant); l1.scale.set(1, 0.45, 0.7); l1.rotation.z = 0.5;
    const l2 = mesh(new THREE.SphereGeometry(0.14, 10, 8), lambert(0x6BC46D), 0.1, 0.56, 0, plant); l2.scale.set(1, 0.45, 0.7); l2.rotation.z = -0.5;
    shade(plant, 0, 0.03, 0.26, 0.17);

    const u = map.places.ruins.cells, stone = 0xB6AECB, ruins = new THREE.Group();
    ruins.position.set(u[0], 0, u[1]);
    group.add(ruins);
    const blocks = [], shadows = [];
    [[0.3, 0.3, 0.5, 0.9], [0.95, 0.35, 0.5, 0.5], [1.6, 0.3, 0.5, 1.2], [2.3, 0.4, 0.55, 0.7], [0.4, 1.3, 0.55, 0.6], [2.4, 1.35, 0.5, 1.0], [1.5, 0.25, 0.9, 0.25]].forEach((b, i) => {
        const m = mesh(new THREE.BoxGeometry(b[2], b[3], 0.5), lambert(stone), b[0], (i === 6 ? 1.33 : b[3] / 2), b[1], ruins);
        m.rotation.y = (hash2(i, 3, 9) - 0.5) * 0.3;
        blocks.push(m);
        shadows.push(shade(ruins, b[0], b[1] + 0.08, b[2] * 0.7, 0.3));
    });
    // 由遠到近（三段鏡頭往下看 30～56 度，畫面上會互相蓋到的那幾塊先後都是這樣）
    fuse(ruins, [1, 0, 3, 2, 6, 4, 5].map((i) => blocks[i]), fused({ flatShading: true }));
    fuse(ruins, shadows, shadeMat());

    group.traverse((o) => { o.frustumCulled = false; });
    return {
        group,
        things: { tent, sign, fire, plant, ruins },
        /** 營火的火焰晃動；t 是秒（一直往上加的時間）。 */
        update(t) { flame.scale.set(1 + Math.sin(t * 13) * 0.08, 1 + Math.sin(t * 9) * 0.14, 1); flame.rotation.y = t * 2; },
        dispose() { disposeGroup(group); }
    };
}
