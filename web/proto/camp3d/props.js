// 樹、石頭、帳篷…全部是球、圓筒、方塊拼的，沒有任何模型檔。位置讀現在營地的地圖。
import * as THREE from './vendor/three.module.min.js';
import { hash2 } from '../../src/modules/grade34/campgrid.js';
import { bendable } from './bend.js';
import { Shapes, ball, tube, box, custom } from './shapes.js';
import { kindAt } from './ground.js';

const lambert = options => bendable(new THREE.MeshLambertMaterial({ vertexColors: true }), options);

const LEAF = [['#8fd05a', '#3f8f3c'], ['#a2d95f', '#4b9a3f'], ['#7cc75c', '#35843f']];

function roundTree(s, leaf, fruit) {
    s.add(tube(0.15, 0.24, 9), ['#a5744a', '#7d5233'], [0, 0.55, 0], [1, 1.1, 1]);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; s.add(ball(6, 4), '#7d5233', [Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.17], [0.16, 0.1, 0.16]); }
    const blobs = [[0, 1.75, 0, 0.86, 0.78], [-0.52, 1.42, 0.12, 0.56, 0.5], [0.54, 1.46, 0.05, 0.56, 0.5], [0.05, 1.36, 0.48, 0.55, 0.47], [0, 1.42, -0.45, 0.56, 0.5], [0.08, 2.24, 0.02, 0.56, 0.5]];
    for (const b of blobs) s.add(b === blobs[0] ? ball(14, 10) : ball(11, 8), leaf, [b[0], b[1], b[2]], [b[3], b[4], b[3]]);
    if (fruit) for (const f of [[-0.6, 1.3, 0.6], [0.58, 1.42, 0.55], [0.06, 1.95, 0.8]]) {
        s.add(ball(10, 8), ['#ff7a5c', '#d8402f'], f, 0.14);
        s.add(ball(6, 4), '#3f7d35', [f[0] + 0.03, f[1] + 0.14, f[2]], [0.07, 0.025, 0.04]);
    }
}
function pine(s) {
    s.add(tube(0.13, 0.2), ['#8f6443', '#6d4730'], [0, 0.35, 0], [1, 0.7, 1]);
    [[0.95, 0.95, 0.95], [1.55, 0.76, 0.9], [2.12, 0.55, 0.85], [2.62, 0.32, 0.66]].forEach(l => {
        s.add(tube(0.12, 1, 12), ['#5db06a', '#2c7350'], [0, l[0], 0], [l[1], l[2], l[1]]);
        s.add(ball(12, 4), '#2c7350', [0, l[0] - l[2] / 2, 0], [l[1], 0.1, l[1]]);
    });
}
function bush(s) {
    [[0, 0.28, 0, 0.42], [-0.3, 0.2, 0.06, 0.3], [0.3, 0.21, 0.04, 0.31]].forEach(b => s.add(ball(12, 9), ['#86c95a', '#3c8a3e'], [b[0], b[1], b[2]], [b[3], b[3] * 0.85, b[3]]));
    [[-0.22, 0.42, 0.24], [0.12, 0.52, 0.3], [0.38, 0.34, 0.26], [-0.02, 0.26, 0.42]].forEach(f => { s.add(ball(8, 6), '#ff9fb8', f, 0.075); s.add(ball(6, 4), '#fff0a8', [f[0], f[1] + 0.02, f[2] + 0.055], 0.035); });
}
function rock(s) {
    s.add(ball(7, 5), ['#c9c7bd', '#85857f'], [0, 0.24, 0], [0.46, 0.4, 0.38], [0, 0.5, 0.1]);
    s.add(ball(6, 5), ['#bdbbb2', '#7d7d78'], [0.34, 0.12, 0.16], [0.2, 0.18, 0.2], [0, 1, 0]);
}
function flower(s, color) {
    s.add(tube(0.015, 0.02, 5), '#3f8f3c', [0, 0.13, 0], [1, 0.26, 1]);
    for (let i = 0; i < 5; i++) { const a = i * 1.257; s.add(ball(6, 5), color, [Math.cos(a) * 0.075, 0.28, Math.sin(a) * 0.075], [0.06, 0.03, 0.06]); }
    s.add(ball(6, 5), '#ffd75e', [0, 0.3, 0], 0.045);
}
function tuft(s) {
    for (let i = 0; i < 3; i++) s.add(tube(0.004, 0.035, 5), ['#93d160', '#4b9a3a'], [(i - 1) * 0.07, 0.09, 0], [1, 0.2, 1], [0, 0, (1 - i) * 0.45]);
}

const triangle = (key, pts) => custom(key, () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([].concat.apply([], pts), 3));
    g.computeVertexNormals();
    return { toNonIndexed: () => g };
});
function tent(s) {
    const W = 1.35, H = 2.05, D = 0.95;
    // 兩面斜的帆布，各切成一條一條輪流換色
    const strips = 5;
    for (const side of [-1, 1]) for (let i = 0; i < strips; i++) {
        const z0 = -D + (2 * D * i) / strips, z1 = -D + (2 * D * (i + 1)) / strips;
        const a = [side * W, 0, z0], b = [side * W, 0, z1], c = [0, H, z1], d = [0, H, z0];
        const quad = side > 0 ? [b, a, d, b, d, c] : [a, b, c, a, c, d];
        s.add(triangle('tent' + side + i, quad), i % 2 ? '#fff3dc' : '#f2935c', [0, 0, 0]);
    }
    s.add(triangle('tentback', [[W, 0, -D], [-W, 0, -D], [0, H, -D]]), '#e0814b', [0, 0, 0]);
    s.add(triangle('tentin', [[-W, 0, D - 0.3], [W, 0, D - 0.3], [0, H, D - 0.3]]), ['#8a5638', '#5b3a2a'], [0, 0, 0]);
    s.add(triangle('tentL', [[-W, 0, D], [-0.52, 0, D + 0.02], [0, H, D]]), '#f7a570', [0, 0, 0]);
    s.add(triangle('tentR', [[0.52, 0, D + 0.02], [W, 0, D], [0, H, D]]), '#f7a570', [0, 0, 0]);
    const lean = Math.atan2(W, H), len = Math.hypot(W, H) + 0.3;
    for (const side of [-1, 1]) for (const z of [D, -D]) s.add(tube(0.045, 0.045, 8), '#b98556', [side * W / 2 - side * 0.05, H / 2 + 0.1, z + 0.03 * Math.sign(z)], [1, len, 1], [0, 0, side * lean]);
    s.add(tube(0.045, 0.045, 8), '#b98556', [0, H + 0.02, 0], [1, D * 2 + 0.2, 1], [Math.PI / 2, 0, 0]);
    s.add(tube(0.02, 0.02, 6), '#b98556', [0, H + 0.4, D], [1, 0.7, 1]);
    s.add(triangle('flag', [[0, 0, 0], [0.5, -0.16, 0], [0, -0.32, 0], [0, 0, -0.01], [0, -0.32, -0.01], [0.5, -0.16, -0.01]]), '#5fb8c9', [0.02, H + 0.74, D]);
}
function sign(s) {
    for (const x of [-0.36, 0.36]) s.add(tube(0.05, 0.06, 8), '#94663f', [x, 0.5, 0], [1, 1, 1]);
    s.add(box(), ['#c98f58', '#b27a48'], [0, 0.78, 0.02], [0.96, 0.6, 0.08]);
    s.add(box(), '#fff6df', [-0.2, 0.82, 0.07], [0.32, 0.36, 0.015], [0, 0, 0.06]);
    s.add(box(), '#ffe08a', [0.2, 0.76, 0.07], [0.28, 0.3, 0.015], [0, 0, -0.07]);
    s.add(box(), ['#e2795a', '#c55f45'], [0, 1.14, 0.02], [1.12, 0.1, 0.26]);
}
function fire(s) {
    for (let i = 0; i < 9; i++) { const a = i * 0.698; s.add(ball(7, 5), ['#bdbbb2', '#7d7d78'], [Math.cos(a) * 0.4, 0.07, Math.sin(a) * 0.4], [0.13, 0.11, 0.13], [0, i, 0]); }
    for (let i = 0; i < 4; i++) s.add(tube(0.06, 0.07, 8), ['#94663f', '#5f3f2a'], [Math.cos(i * 1.57) * 0.12, 0.16, Math.sin(i * 1.57) * 0.12], [1, 0.52, 1], [Math.sin(i * 1.57) * -0.9, 0, Math.cos(i * 1.57) * 0.9]);
}
function pot(s) {
    s.add(tube(0.26, 0.19, 14), ['#dd7d56', '#b95d3d'], [0, 0.17, 0], [1, 0.34, 1]);
    s.add(tube(0.3, 0.3, 14), '#e58b63', [0, 0.35, 0], [1, 0.09, 1]);
    s.add(tube(0.02, 0.025, 6), '#4b9a3f', [0, 0.55, 0], [1, 0.4, 1]);
    for (const side of [-1, 1]) s.add(ball(10, 6), ['#9ddb63', '#58a845'], [side * 0.15, 0.74, 0], [0.17, 0.05, 0.1], [0, 0, side * 0.5]);
}
function ruins(s) {
    const stone = ['#cfcbbb', '#96938a'];
    for (const x of [-1.05, 1.05]) for (let i = 0; i < 3; i++) s.add(box(), stone, [x + (i % 2) * 0.05, 0.33 + i * 0.64, 0], [0.66, 0.6, 0.7], [0, i * 0.08, 0]);
    s.add(box(), stone, [0, 2.2, 0], [2.95, 0.48, 0.78], [0, 0, 0.015]);
    s.add(ball(10, 6), '#7cbb57', [-0.7, 2.44, 0.1], [0.55, 0.12, 0.36]);
    s.add(ball(10, 6), '#7cbb57', [1.1, 1.62, 0.3], [0.3, 0.1, 0.14]);
}

/** 整個營地的東西。trees 另外一份：會被風吹、擋到隊員會變網點。 */
export function buildProps(map, heightAt) {
    const CHUNK = 7, OUT = 7;      // 樹幾格一塊（看不到的整塊不畫）、地圖外面種幾格寬
    const chunks = {}, solid = new Shapes(), small = new Shapes();
    const plantTree = (c, r, x, z) => {
        const key = Math.floor(c / CHUNK) + ',' + Math.floor(r / CHUNK);
        const trees = (chunks[key] || (chunks[key] = { c: Math.floor(c / CHUNK), r: Math.floor(r / CHUNK), shapes: new Shapes() })).shapes;
        const v = hash2(c, r, 7), size = 0.92 + hash2(c, r, 3) * 0.28;
        trees.at(x, 0, z, hash2(c, r, 5) * 6.28, size);
        if (v < 0.27) pine(trees); else roundTree(trees, LEAF[Math.floor(v * 97) % 3], v > 0.78);
    };
    let treeCount = 0;
    for (const p of map.props) {
        const x = p.c + 0.5, z = p.r + 0.5;
        if (p.kind === 'tree') { plantTree(p.c, p.r, x, z); treeCount++; }
        else { solid.at(x, 0, z, hash2(p.c, p.r, 5) * 0.8 - 0.4); (p.kind === 'bush' ? bush : rock)(solid); }
    }
    // 地圖外面：草地種一圈樹林，不然走到邊邊會看到空地
    for (let r = -OUT; r < map.rows; r++) for (let c = -OUT; c < map.cols + OUT; c++) {
        const inside = c >= 0 && r >= 0 && c < map.cols && r < map.rows;
        const kind = kindAt(map, c, r), dice = hash2(c, r, 11);
        if (!inside) {
            if (kind === 'grass' && dice < (r < 0 ? 0.5 : 0.42)) { plantTree(c, r, c + 0.2 + hash2(c, r, 12) * 0.6, r + 0.2 + hash2(c, r, 13) * 0.6); treeCount++; }
            continue;
        }
        if (kind !== 'grass' || map.solid[c + ',' + r] || map.noPlace[c + ',' + r]) continue;
        const flowers = map.flowers[c + ',' + r];
        for (let i = 0; i < (flowers ? 4 : 2); i++) {
            const x = c + 0.12 + hash2(c, r, 20 + i) * 0.76, z = r + 0.12 + hash2(c, r, 30 + i) * 0.76;
            small.at(x, heightAt(x, z), z, hash2(c, r, 40 + i) * 0.8 - 0.4, 0.85 + hash2(c, r, 41) * 0.4);
            if (flowers) flower(small, ['#ff8f8f', '#fff6e8', '#ffc94d', '#c9a2f2'][Math.floor(hash2(c, r, 50 + i) * 4)]);
            else if (hash2(c, r, 60 + i) < 0.5) tuft(small);
        }
    }
    const makers = { tent, sign, fire, plant: pot, ruins };
    for (const id of Object.keys(map.places)) {
        const p = map.places[id];
        if (p.optional || !makers[id]) continue;
        solid.at(p.cells[0] + p.cells[2] / 2, 0, p.cells[1] + p.cells[3] / 2);
        makers[id](solid);
    }
    const group = new THREE.Group();
    const leafy = lambert({ sway: true, seeThrough: true });
    const woods = Object.keys(chunks).map(k => { const w = chunks[k]; w.mesh = w.shapes.mesh(leafy); w.shapes = null; group.add(w.mesh); return w; });
    group.add(solid.mesh(lambert({ seeThrough: true })), small.mesh(lambert(), false));

    // 營火的火：三個會跳的小火苗
    const flames = [];
    const glow = bendable(new THREE.MeshBasicMaterial({ vertexColors: true }));
    [['#ff9440', 0.2, 0.62], ['#ffd257', 0.13, 0.42], ['#fff3b0', 0.07, 0.24]].forEach((f, i) => {
        const s = new Shapes();
        s.add(custom('flame', () => new THREE.LatheGeometry([[0, 0], [0.8, 0.12], [1, 0.32], [0.7, 0.6], [0.25, 0.85], [0, 1]].map(q => new THREE.Vector2(q[0], q[1])), 10)), f[0], [0, 0, 0], [f[1], f[2], f[1]]);
        const m = s.mesh(glow, false), at = map.places.fire.cells;
        m.receiveShadow = false;
        m.position.set(at[0] + 0.5, 0.16, at[1] + 0.5 + i * 0.13);
        group.add(m);
        flames.push(m);
    });
    return {
        group, treeCount,
        /** (x, z) 是鏡頭看的地方，across／back／front 是左右、後面、前面看得到幾格。 */
        update(t, x, z, across, back, front) {
            for (const w of woods) {
                const x0 = w.c * CHUNK, z0 = w.r * CHUNK;
                w.mesh.visible = x0 < x + across && x0 + CHUNK > x - across && z0 + CHUNK > z - back && z0 < z + front;
            }
            flames.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 9 + i) * 0.08, 1 + Math.sin(t * 11 + i * 2) * 0.16, 1); m.rotation.y = t * (1 + i); }); }
    };
}
