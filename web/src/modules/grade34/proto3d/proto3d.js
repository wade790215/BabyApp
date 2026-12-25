// 營地改成 3D 的原型（2026-12-25）。研究 docs/research/2026-12-25-動森式視角與運鏡.md 的選項 A。
// 只做「看起來的樣子」：彎下去的地面（滾筒）、斜上方跟著人的鏡頭、程式組的樹和隊員。沒有接存檔、擺設、任何功能。
// 地圖和走路的規則用的是正式營地那一份（campmap.js、campgrid.js），所以走不走得過去跟 2D 版一模一樣。
// 座標：一格＝1 單位；x 往右、z 往畫面這一邊（＝地圖的列往下）、y 往上。
import * as THREE from '../../../../vendor/three.module.min.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap, isBlocked, findPath, smoothPath, nearestWalk, slide, hash2 } from '../campgrid.js';

const errors = [];
const fatal = document.getElementById('fatal');
const report = (e) => { const msg = String((e && (e.stack || e.message)) || e); errors.push(msg); fatal.style.display = 'block'; fatal.textContent = errors.join('\n'); };
window.addEventListener('error', (e) => report(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));

// ---------- 可以調的數字（右上「調整」可以當場拉） ----------
const CAMS = {                       // dist 鏡頭離人多遠、pitch 往下看幾度、fov 視野、up 看人頭上多高
    near: { label: '近', dist: 9.5, pitch: 30, fov: 30, up: 0.9 },
    mid:  { label: '中', dist: 14, pitch: 38, fov: 28, up: 0.7 },
    far:  { label: '遠', dist: 19, pitch: 56, fov: 28, up: 0.4 }
};
const TUNE = { dist: 14, pitch: 38, fov: 28, up: 0.7, radius: 15, ahead: 0, speed: 3.4 };   // radius＝滾筒的半徑（越小越彎）
const WANT = Object.assign({}, CAMS.mid);
let camKey = 'mid';

const SKIN = 0xF7D3B5, HAIR = 0x7A4B2B, TOP = 0xF28B82, SKIRT = 0x6FA8DC, SHOE = 0xE35D5B;
const COLORS = { grass: '#8ED36B', grass2: '#7FC95E', grass3: '#9ADB78', dirt: '#E2C28A', sand: '#F5E3A8', stone: '#C9C3D6', water: '#58C4DD', foam: '#DFF6FB' };

// ---------- 滾筒：每個材質的頂點都繞著一根橫的軸彎下去 ----------
const LOG = { z: { value: 0 }, r: { value: TUNE.radius } };
const LOG_MAX = 1.45;
function bend(mat) {
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uLogZ = LOG.z;
        shader.uniforms.uLogR = LOG.r;
        shader.vertexShader = 'uniform float uLogZ;\nuniform float uLogR;\n' + shader.vertexShader.replace('#include <project_vertex>', [
            'vec4 mvPosition = vec4( transformed, 1.0 );',
            '#ifdef USE_INSTANCING',
            '  mvPosition = instanceMatrix * mvPosition;',
            '#endif',
            'vec4 logW = modelMatrix * mvPosition;',
            'float logA = clamp( ( logW.z - uLogZ ) / uLogR, -' + LOG_MAX + ', ' + LOG_MAX + ' );',
            'float logRad = logW.y + uLogR;',
            'logW.y = logRad * cos( logA ) - uLogR;',
            'logW.z = uLogZ + logRad * sin( logA );',
            'mvPosition = viewMatrix * logW;',
            'gl_Position = projectionMatrix * mvPosition;'
        ].join('\n'));
    };
    return mat;
}
/** 跟 shader 同一條公式：平的世界座標 → 彎過之後的位置（點地面要用）。 */
function bendPoint(x, y, z, out) {
    const a = Math.max(-LOG_MAX, Math.min(LOG_MAX, (z - LOG.z.value) / LOG.r.value)), rad = y + LOG.r.value;
    return out.set(x, rad * Math.cos(a) - LOG.r.value, LOG.z.value + rad * Math.sin(a));
}
const lambert = (color, extra) => bend(new THREE.MeshLambertMaterial(Object.assign({ color }, extra)));
const basic = (color, extra) => bend(new THREE.MeshBasicMaterial(Object.assign({ color }, extra)));

// ---------- 開場 ----------
const map = parseMap(CAMP_MAP);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(TUNE.fov, 1, 0.5, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d99a, 2.1));
const sun = new THREE.DirectionalLight(0xfff4dc, 1.5);
sun.position.set(-4, 10, 6);
scene.add(sun);

// ---------- 地面：整張地圖畫成一張圖，貼在一片切得很細的平面上 ----------
const MARGIN = 4;                                  // 地圖外面多畫幾格（邊緣那一格的地形往外延伸）
const charAt = (c, r) => CAMP_MAP.rows[Math.max(0, Math.min(map.rows - 1, r))][Math.max(0, Math.min(map.cols - 1, c))];
const groundAt = (c, r) => map.ground[Math.max(0, Math.min(map.rows - 1, r))][Math.max(0, Math.min(map.cols - 1, c))];
function groundTexture() {
    const S = 56, W = map.cols + MARGIN * 2, H = map.rows + MARGIN * 2;
    const cv = document.createElement('canvas');
    cv.width = W * S; cv.height = H * S;
    const g = cv.getContext('2d');
    g.fillStyle = COLORS.water;
    g.fillRect(0, 0, cv.width, cv.height);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // 一種地形畫成一團：每格一個圓，跟右邊、下面同一種的用粗的圓頭線連起來，邊緣就是圓的
    const blob = (is, color, width) => {
        g.strokeStyle = color; g.lineWidth = width * S;
        g.beginPath();
        for (let r = -MARGIN; r < map.rows + MARGIN; r++) for (let c = -MARGIN; c < map.cols + MARGIN; c++) {
            if (!is(groundAt(c, r))) continue;
            const x = (c + MARGIN + 0.5) * S, y = (r + MARGIN + 0.5) * S;
            g.moveTo(x, y); g.lineTo(x + 0.01, y);
            if (c + 1 < map.cols + MARGIN && is(groundAt(c + 1, r))) { g.moveTo(x, y); g.lineTo(x + S, y); }
            if (r + 1 < map.rows + MARGIN && is(groundAt(c, r + 1))) { g.moveTo(x, y); g.lineTo(x, y + S); }
        }
        g.stroke();
        g.fillStyle = color;
        const k = S * 0.3;
        for (let r = -MARGIN; r < map.rows + MARGIN - 1; r++) for (let c = -MARGIN; c < map.cols + MARGIN - 1; c++) {
            if (is(groundAt(c, r)) && is(groundAt(c + 1, r)) && is(groundAt(c, r + 1)) && is(groundAt(c + 1, r + 1))) g.fillRect((c + MARGIN + 1) * S - k / 2, (r + MARGIN + 1) * S - k / 2, k, k);
        }
    };
    const land = (t) => t !== 'water';
    blob(land, COLORS.foam, 1.62);
    blob(land, COLORS.sand, 1.42);
    blob((t) => t !== 'water' && t !== 'sand', COLORS.grass, 1.3);
    // 草地上深淺不一的小三角（一格兩三個，位置照格子算，每次都一樣）
    for (let r = -MARGIN; r < map.rows + MARGIN; r++) for (let c = -MARGIN; c < map.cols + MARGIN; c++) {
        if (groundAt(c, r) !== 'grass') continue;
        for (let i = 0; i < 3; i++) {
            const x = (c + MARGIN + hash2(c, r, 11 + i)) * S, y = (r + MARGIN + hash2(c, r, 21 + i)) * S, k = S * (0.07 + 0.05 * hash2(c, r, 31 + i));
            g.fillStyle = hash2(c, r, 41 + i) < 0.5 ? COLORS.grass2 : COLORS.grass3;
            g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k, y + k * 0.7); g.lineTo(x - k, y + k * 0.7); g.closePath(); g.fill();
        }
    }
    blob((t) => t === 'dirt', '#D3B078', 1.02);
    blob((t) => t === 'dirt', COLORS.dirt, 0.9);
    blob((t) => t === 'stone', '#B4ADC4', 1.0);
    blob((t) => t === 'stone', COLORS.stone, 0.88);
    // 小花
    for (const k of Object.keys(map.flowers)) {
        const p = k.split(','), c = +p[0], r = +p[1];
        for (let i = 0; i < 4; i++) {
            const x = (c + MARGIN + 0.15 + 0.7 * hash2(c, r, 51 + i)) * S, y = (r + MARGIN + 0.15 + 0.7 * hash2(c, r, 61 + i)) * S;
            g.fillStyle = ['#ffffff', '#FFE066', '#FF9EBB', '#ffffff'][i];
            for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + Math.cos(j * 1.257) * S * 0.07, y + Math.sin(j * 1.257) * S * 0.07, S * 0.05, 0, 6.3); g.fill(); }
            g.fillStyle = '#F2B134'; g.beginPath(); g.arc(x, y, S * 0.04, 0, 6.3); g.fill();
        }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;                   // 不是 2 的次方的圖，舊 iPad（WebGL 1）不能做 mipmap
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
}
{
    const W = map.cols + MARGIN * 2, H = map.rows + MARGIN * 2;
    const geo = new THREE.PlaneGeometry(W, H, 1, H * 2).rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(geo, bend(new THREE.MeshLambertMaterial({ map: groundTexture() })));
    ground.position.set(map.cols / 2, 0, map.rows / 2);
    scene.add(ground);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 120, 1, 120).rotateX(-Math.PI / 2), lambert(COLORS.water));
    sea.position.set(map.cols / 2, -0.03, map.rows / 2);
    scene.add(sea);
}

// ---------- 樹、灌木、石頭：同一種形狀一次畫完（InstancedMesh） ----------
const props = [];
for (let r = -MARGIN; r < map.rows + MARGIN; r++) for (let c = -MARGIN; c < map.cols + MARGIN; c++) {
    const ch = charAt(c, r), inside = c >= 0 && r >= 0 && c < map.cols && r < map.rows;
    if (ch === 'T' && c >= -2 && r >= -2 && c < map.cols + 2) props.push({ kind: 'tree', c, r });
    else if (inside && ch === 'B') props.push({ kind: 'bush', c, r });
    else if (inside && ch === 'R') props.push({ kind: 'rock', c, r });
}
{
    const trees = props.filter((p) => p.kind === 'tree'), bushes = props.filter((p) => p.kind === 'bush'), rocks = props.filter((p) => p.kind === 'rock');
    const round = trees.filter((p) => hash2(p.c, p.r, 7) >= 0.34), pine = trees.filter((p) => hash2(p.c, p.r, 7) < 0.34);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    const put = (mesh, i, x, y, z, sx, sy, sz, color, ry) => {
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ry || 0);
        mesh.setMatrixAt(i, m4.compose(v.set(x, y, z), q, s.set(sx, sy, sz)));
        if (color !== undefined) mesh.setColorAt(i, col.set(color));
    };
    const GREENS = [0x4FAE5B, 0x5DBB63, 0x44A257, 0x6BC46D];
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.17, 1, 8), lambert(0x9A6B43), trees.length);
    const leaf = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), lambert(0xffffff), round.length * 3 + bushes.length * 2);
    const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 9), lambert(0xffffff), pine.length * 3);
    const rock = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), lambert(0xffffff, { flatShading: true }), rocks.length * 2);
    const shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), basic(0x1f3a1a, { transparent: true, opacity: 0.2, depthWrite: false }), props.length);
    let li = 0, ci = 0, si = 0;
    trees.forEach((p, i) => {
        const x = p.c + 0.5 + (hash2(p.c, p.r, 1) - 0.5) * 0.3, z = p.r + 0.5 + (hash2(p.c, p.r, 2) - 0.5) * 0.3, k = 0.9 + hash2(p.c, p.r, 3) * 0.35;
        const green = GREENS[Math.floor(hash2(p.c, p.r, 4) * GREENS.length)];
        if (hash2(p.c, p.r, 7) >= 0.34) {
            put(trunk, i, x, 0.5 * k, z, k, k, k);
            put(leaf, li++, x, 1.45 * k, z, 0.7 * k, 0.66 * k, 0.7 * k, green);
            put(leaf, li++, x - 0.36 * k, 1.12 * k, z + 0.14 * k, 0.46 * k, 0.42 * k, 0.46 * k, green);
            put(leaf, li++, x + 0.38 * k, 1.16 * k, z + 0.1 * k, 0.48 * k, 0.44 * k, 0.48 * k, green);
        } else {
            put(trunk, i, x, 0.3 * k, z, k * 0.9, k * 0.6, k * 0.9);
            put(cone, ci++, x, 0.95 * k, z, 0.66 * k, 0.95 * k, 0.66 * k, 0x2F8F5B);
            put(cone, ci++, x, 1.45 * k, z, 0.52 * k, 0.85 * k, 0.52 * k, 0x38A067);
            put(cone, ci++, x, 1.9 * k, z, 0.36 * k, 0.7 * k, 0.36 * k, 0x45B274);
        }
        put(shadow, si++, x, 0.02, z + 0.05, 0.62 * k, 1, 0.42 * k);
    });
    bushes.forEach((p) => {
        const x = p.c + 0.5, z = p.r + 0.5;
        put(leaf, li++, x - 0.14, 0.28, z, 0.4, 0.34, 0.38, 0x5DBB63);
        put(leaf, li++, x + 0.18, 0.24, z + 0.06, 0.32, 0.28, 0.32, 0x6BC46D);
        put(shadow, si++, x, 0.02, z + 0.05, 0.52, 1, 0.3);
    });
    rocks.forEach((p, i) => {
        const x = p.c + 0.5, z = p.r + 0.5;
        put(rock, i * 2, x - 0.08, 0.22, z, 0.42, 0.34, 0.38, 0xAEB4C2, hash2(p.c, p.r, 5) * 6);
        put(rock, i * 2 + 1, x + 0.26, 0.12, z + 0.16, 0.2, 0.16, 0.2, 0xC3C8D4, hash2(p.c, p.r, 6) * 6);
        put(shadow, si++, x, 0.02, z + 0.05, 0.5, 1, 0.3);
    });
    for (const mesh of [trunk, leaf, cone, rock, shadow]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; scene.add(mesh); }
}

// ---------- 固定的東西：帳篷、告示板、營火、盆栽、石頭迷宮 ----------
const mesh = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent || scene).add(m); return m; };
const centerOf = (id) => { const c = map.places[id].cells; return { x: c[0] + c[2] / 2, z: c[1] + c[3] / 2 }; };
const blob = (x, z, rx, rz) => { const m = mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), basic(0x1f3a1a, { transparent: true, opacity: 0.2, depthWrite: false }), x, 0.02, z); m.scale.set(rx, 1, rz); return m; };
let flame;
{
    const t = centerOf('tent'), tent = new THREE.Group();
    tent.position.set(t.x, 0, t.z + 0.1);
    scene.add(tent);
    const R = 1.55, H = 2.1, ap = R * Math.SQRT1_2;
    mesh(new THREE.ConeGeometry(R, H, 4).rotateY(Math.PI / 4), lambert(0xF6E7C8, { flatShading: true }), 0, H / 2, 0, tent);
    const door = new THREE.Shape(); door.moveTo(-0.42, 0); door.lineTo(0.42, 0); door.lineTo(0, 1.15); door.closePath();
    const d = mesh(new THREE.ShapeGeometry(door), lambert(0x6B4A3A, { side: THREE.DoubleSide }), 0, 0.02, ap + 0.015, tent);
    d.rotation.x = -Math.atan(ap / H);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), lambert(0x9A6B43), 0, H + 0.3, 0, tent);
    const flag = new THREE.Shape(); flag.moveTo(0, 0); flag.lineTo(0.42, 0.13); flag.lineTo(0, 0.26); flag.closePath();
    mesh(new THREE.ShapeGeometry(flag), lambert(0xF2674A, { side: THREE.DoubleSide }), 0.03, H + 0.36, 0, tent);
    blob(t.x, t.z + 0.25, 1.5, 1.15);

    const s = centerOf('sign'), sign = new THREE.Group();
    sign.position.set(s.x, 0, s.z);
    scene.add(sign);
    mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), lambert(0x9A6B43), -0.3, 0.55, 0, sign);
    mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), lambert(0x9A6B43), 0.3, 0.55, 0, sign);
    mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08), lambert(0xC99862), 0, 0.92, 0.02, sign);
    mesh(new THREE.BoxGeometry(0.3, 0.38, 0.02), lambert(0xFFFDF5), -0.2, 0.93, 0.07, sign);
    mesh(new THREE.BoxGeometry(0.3, 0.38, 0.02), lambert(0xFFF1B8), 0.2, 0.93, 0.07, sign);
    blob(s.x, s.z + 0.05, 0.55, 0.22);

    const f = centerOf('fire'), fire = new THREE.Group();
    fire.position.set(f.x, 0, f.z);
    scene.add(fire);
    for (let i = 0; i < 7; i++) mesh(new THREE.IcosahedronGeometry(0.1, 0), lambert(0xAEB4C2, { flatShading: true }), Math.cos(i * 0.9) * 0.38, 0.06, Math.sin(i * 0.9) * 0.38, fire);
    for (let i = 0; i < 3; i++) { const log = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 7), lambert(0x7C5334), 0, 0.1, 0, fire); log.rotation.set(Math.PI / 2, 0, 0); log.rotation.z = i * 1.05; }
    flame = new THREE.Group();
    fire.add(flame);
    mesh(new THREE.ConeGeometry(0.2, 0.55, 8), basic(0xFF8A3D), 0, 0.42, 0, flame);
    mesh(new THREE.ConeGeometry(0.11, 0.34, 8), basic(0xFFD75E), 0, 0.34, 0.02, flame);
    blob(f.x, f.z, 0.5, 0.36);

    const p = centerOf('plant'), plant = new THREE.Group();
    plant.position.set(p.x, 0, p.z);
    scene.add(plant);
    mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.26, 10), lambert(0xD9825B), 0, 0.13, 0, plant);
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), lambert(0x4FAE5B), 0, 0.4, 0, plant);
    const l1 = mesh(new THREE.SphereGeometry(0.14, 10, 8), lambert(0x6BC46D), -0.1, 0.5, 0, plant); l1.scale.set(1, 0.45, 0.7); l1.rotation.z = 0.5;
    const l2 = mesh(new THREE.SphereGeometry(0.14, 10, 8), lambert(0x6BC46D), 0.1, 0.56, 0, plant); l2.scale.set(1, 0.45, 0.7); l2.rotation.z = -0.5;
    blob(p.x, p.z + 0.03, 0.26, 0.17);

    const u = map.places.ruins.cells, stone = lambert(0xB6AECB, { flatShading: true });
    [[0.3, 0.3, 0.5, 0.9], [0.95, 0.35, 0.5, 0.5], [1.6, 0.3, 0.5, 1.2], [2.3, 0.4, 0.55, 0.7], [0.4, 1.3, 0.55, 0.6], [2.4, 1.35, 0.5, 1.0], [1.5, 0.25, 0.9, 0.25]].forEach((b, i) => {
        const m = mesh(new THREE.BoxGeometry(b[2], b[3], 0.5), stone, u[0] + b[0], (i === 6 ? 1.33 : b[3] / 2), u[1] + b[1]);
        m.rotation.y = (hash2(i, 3, 9) - 0.5) * 0.3;
        blob(u[0] + b[0], u[1] + b[1] + 0.08, b[2] * 0.7, 0.3);
    });
}

// ---------- 隊員：球、圓柱、膠囊組起來的小人 ----------
function buildHero() {
    const root = new THREE.Group(), body = new THREE.Group();
    root.add(body);
    const skin = lambert(SKIN), hair = lambert(HAIR), top = lambert(TOP), skirt = lambert(SKIRT), shoe = lambert(SHOE);
    const leg = (x) => {
        const g = new THREE.Group(); g.position.set(x, 0.3, 0); body.add(g);
        mesh(new THREE.CapsuleGeometry(0.058, 0.14, 4, 8), skin, 0, -0.13, 0, g);
        const s = mesh(new THREE.SphereGeometry(0.085, 10, 8), shoe, 0, -0.26, 0.03, g); s.scale.set(1, 0.62, 1.4);
        return g;
    };
    const arm = (x) => {
        const g = new THREE.Group(); g.position.set(x, 0.66, 0); body.add(g);
        mesh(new THREE.CapsuleGeometry(0.05, 0.07, 4, 8), top, 0, -0.06, 0, g);
        mesh(new THREE.CapsuleGeometry(0.04, 0.1, 4, 8), skin, 0, -0.18, 0, g);
        mesh(new THREE.SphereGeometry(0.052, 8, 6), skin, 0, -0.28, 0, g);
        return g;
    };
    const legL = leg(-0.085), legR = leg(0.085);
    mesh(new THREE.CylinderGeometry(0.125, 0.27, 0.24, 14), skirt, 0, 0.36, 0, body);
    mesh(new THREE.CylinderGeometry(0.115, 0.155, 0.24, 14), top, 0, 0.57, 0, body);
    mesh(new THREE.SphereGeometry(0.118, 12, 8), top, 0, 0.68, 0, body).scale.set(1.12, 0.5, 1);
    const armL = arm(-0.17), armR = arm(0.17);
    armL.rotation.z = -0.16; armR.rotation.z = 0.16;
    const head = new THREE.Group(); head.position.set(0, 0.98, 0); body.add(head);
    mesh(new THREE.SphereGeometry(0.29, 22, 16), skin, 0, 0, 0, head).scale.set(1.04, 0.95, 0.98);
    const cap = mesh(new THREE.SphereGeometry(0.31, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 0.005, -0.012, head);
    cap.rotation.x = -0.5; cap.scale.set(1.04, 0.97, 1.02);
    const bang = (x, rz) => { const b = mesh(new THREE.SphereGeometry(0.13, 10, 8), hair, x, 0.2, 0.19, head); b.scale.set(1.15, 0.5, 0.6); b.rotation.z = rz; };
    bang(-0.11, 0.35); bang(0.11, -0.35);
    const braid = (x) => {
        const g = new THREE.Group(); g.position.set(x, -0.1, -0.06); head.add(g);
        mesh(new THREE.SphereGeometry(0.075, 8, 6), hair, 0, 0, 0, g);
        mesh(new THREE.SphereGeometry(0.07, 8, 6), hair, 0, -0.1, 0, g);
        mesh(new THREE.SphereGeometry(0.062, 8, 6), hair, 0, -0.19, 0, g);
        mesh(new THREE.SphereGeometry(0.035, 8, 6), lambert(0xFFD166), 0, -0.255, 0, g);
        mesh(new THREE.SphereGeometry(0.05, 8, 6), hair, 0, -0.31, 0, g);
        return g;
    };
    const braidL = braid(-0.29), braidR = braid(0.29);
    const dark = basic(0x2B2230);
    const eye = (x) => { const e = mesh(new THREE.SphereGeometry(0.036, 10, 8), dark, x, -0.01, 0.262, head); e.scale.set(1, 1.35, 0.5); return e; };
    const eyeL = eye(-0.105), eyeR = eye(0.105);
    const cheek = (x) => { const c = mesh(new THREE.SphereGeometry(0.05, 10, 8), basic(0xF7A8A0), x, -0.09, 0.238, head); c.scale.set(0.9, 0.55, 0.3); };
    cheek(-0.165); cheek(0.165);
    mesh(new THREE.SphereGeometry(0.026, 8, 6), basic(0xC2584F), 0, -0.105, 0.273, head).scale.set(1.5, 0.75, 0.4);
    const shadow = blob(0, 0, 0.3, 0.2);
    return { root, body, head, legL, legR, armL, armR, braidL, braidR, eyeL, eyeR, shadow };
}
const rig = buildHero();
scene.add(rig.root);
scene.traverse((o) => { o.frustumCulled = false; });      // 彎過之後的位置跟原本的不一樣，不能照原本的位置判斷看不看得到

const hero = { x: map.home.c + 0.5, y: map.home.r + 0.5, face: 0, wantFace: 0, moving: 0, phase: 0, path: null, wave: 0, blink: 2, t: 0 };
const target = new THREE.Vector3(hero.x, 0, hero.y);

// ---------- 手指、鍵盤 ----------
const stick = document.getElementById('stick'), knob = document.getElementById('knob');
const input = { id: null, sx: 0, sy: 0, x: 0, y: 0, drag: false, vx: 0, vy: 0, keys: {} };
const STICK = 60, SLOP = 12;
const tmp = new THREE.Vector3();
function screenOf(x, y, z) { bendPoint(x, y, z, tmp).project(camera); return { x: (tmp.x + 1) / 2 * innerWidth, y: (1 - tmp.y) / 2 * innerHeight, front: tmp.z < 1 }; }
function cellAt(px, py) {
    let best = null, bd = 1e9;
    for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
        const s = screenOf(c + 0.5, 0, r + 0.5);
        if (!s.front) continue;
        const d = (s.x - px) * (s.x - px) + (s.y - py) * (s.y - py);
        if (d < bd) { bd = d; best = { c, r }; }
    }
    return best;
}
function walkTo(c, r) {
    const goal = isBlocked(map, c, r, null) ? nearestWalk(map, null, c, r) : { c, r };
    if (!goal) return false;
    const path = findPath(map, null, hero, goal);
    hero.path = path ? smoothPath(map, null, hero, path) : null;
    return !!hero.path;
}
function wave() { hero.wave = 1.4; hero.path = null; hero.wantFace = 0; }
renderer.domElement.addEventListener('pointerdown', (e) => {
    if (input.id !== null) return;
    input.id = e.pointerId; input.sx = input.x = e.clientX; input.sy = input.y = e.clientY; input.drag = false;
    renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerId !== input.id) return;
    input.x = e.clientX; input.y = e.clientY;
    const dx = input.x - input.sx, dy = input.y - input.sy, len = Math.hypot(dx, dy);
    if (!input.drag && len > SLOP) { input.drag = true; hero.path = null; stick.style.display = knob.style.display = 'block'; stick.style.left = input.sx + 'px'; stick.style.top = input.sy + 'px'; }
    if (input.drag) {
        const k = Math.min(1, len / STICK);
        input.vx = len ? dx / len * k : 0; input.vy = len ? dy / len * k : 0;
        knob.style.left = (input.sx + input.vx * STICK) + 'px'; knob.style.top = (input.sy + input.vy * STICK) + 'px';
    }
});
const lift = (e) => {
    if (e.pointerId !== input.id) return;
    if (!input.drag && e.type === 'pointerup') {
        const h = screenOf(hero.x, 0.6, hero.y);
        if (Math.hypot(h.x - e.clientX, h.y - e.clientY) < Math.max(44, innerHeight * 0.07)) wave();
        else { const cell = cellAt(e.clientX, e.clientY); if (cell) walkTo(cell.c, cell.r); }
    }
    input.id = null; input.drag = false; input.vx = input.vy = 0;
    stick.style.display = knob.style.display = 'none';
};
renderer.domElement.addEventListener('pointerup', lift);
renderer.domElement.addEventListener('pointercancel', lift);
window.addEventListener('blur', () => { input.keys = {}; });
window.addEventListener('keydown', (e) => { input.keys[e.code] = true; });
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });

// ---------- 右上的鈕：鏡頭三段、調整 ----------
const btnCam = document.getElementById('btnCam'), tune = document.getElementById('tune');
function setCam(key) { camKey = key; Object.assign(WANT, CAMS[key]); btnCam.textContent = '鏡頭：' + CAMS[key].label; syncSliders(); }
btnCam.addEventListener('click', () => setCam(camKey === 'near' ? 'mid' : camKey === 'mid' ? 'far' : 'near'));
document.getElementById('btnTune').addEventListener('click', () => { tune.style.display = tune.style.display === 'block' ? 'none' : 'block'; });
const SLIDERS = [['dist', '鏡頭距離', 6, 26, 0.5], ['pitch', '往下看幾度', 15, 80, 1], ['fov', '視野', 16, 50, 1], ['up', '看人上面多高', 0, 2, 0.1], ['radius', '地面多彎（小＝彎）', 6, 60, 1], ['ahead', '彎的中心往前', -4, 6, 0.5], ['speed', '走路速度', 1.5, 6, 0.1]];
const CAM_KEYS = { dist: 1, pitch: 1, fov: 1, up: 1 };
const sliders = {};
for (const [key, label, min, max, step] of SLIDERS) {
    const row = document.createElement('label'), val = document.createElement('span'), inp = document.createElement('input');
    val.className = 'v'; inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step;
    row.append(label, val, inp); tune.append(row);
    sliders[key] = { inp, val };
    inp.addEventListener('input', () => { const v = +inp.value; if (CAM_KEYS[key]) WANT[key] = v; else TUNE[key] = v; val.textContent = v; });
}
function syncSliders() { for (const key of Object.keys(sliders)) { const v = CAM_KEYS[key] ? WANT[key] : TUNE[key]; sliders[key].inp.value = v; sliders[key].val.textContent = v; } }
syncSliders();

// ---------- 每一幀 ----------
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize);
resize();
const turn = (from, to, k) => { let d = to - from; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return from + d * k; };
function step(dt) {
    hero.t += dt;
    // 往哪走：搖桿、鍵盤、或照著路走
    let vx = input.vx, vy = input.vy;
    const K = input.keys, kx = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), ky = (K.ArrowDown || K.KeyS ? 1 : 0) - (K.ArrowUp || K.KeyW ? 1 : 0);
    if (kx || ky) { const l = Math.hypot(kx, ky); vx = kx / l; vy = ky / l; hero.path = null; }
    let moved = 0;
    if (vx || vy) {
        const p = slide(map, null, hero, vx * TUNE.speed * dt, vy * TUNE.speed * dt);
        moved = Math.hypot(p.x - hero.x, p.y - hero.y);
        hero.x = p.x; hero.y = p.y;
        hero.wantFace = Math.atan2(vx, vy);
    } else if (hero.path && hero.path.length) {
        let left = TUNE.speed * dt;
        while (left > 0 && hero.path.length) {
            const n = hero.path[0], dx = n.x - hero.x, dy = n.y - hero.y, d = Math.hypot(dx, dy);
            if (d > 1e-4) hero.wantFace = Math.atan2(dx, dy);
            if (d <= left) { hero.x = n.x; hero.y = n.y; left -= d; moved += d; hero.path.shift(); }
            else { hero.x += dx / d * left; hero.y += dy / d * left; moved += left; left = 0; }
        }
        if (!hero.path.length) hero.path = null;
    }
    const walking = moved > 1e-5;
    hero.moving += ((walking ? 1 : 0) - hero.moving) * Math.min(1, dt * 12);
    if (walking) hero.phase += moved * 5.2;
    if (!walking && hero.wave <= 0 && hero.moving < 0.05) hero.phase += (Math.round(hero.phase / Math.PI) * Math.PI - hero.phase) * Math.min(1, dt * 10);
    hero.face = turn(hero.face, hero.wantFace, Math.min(1, dt * 12));

    // 擺姿勢
    const sw = Math.sin(hero.phase) * hero.moving, breathe = Math.sin(hero.t * 2.2);
    rig.root.position.set(hero.x, 0, hero.y);
    rig.root.rotation.y = hero.face;
    rig.body.position.y = Math.abs(Math.cos(hero.phase)) * 0.035 * hero.moving + (1 - hero.moving) * breathe * 0.006;
    rig.body.rotation.x = 0.09 * hero.moving;
    rig.legL.rotation.x = sw * 0.75; rig.legR.rotation.x = -sw * 0.75;
    rig.armL.rotation.x = -sw * 0.7; rig.armR.rotation.x = sw * 0.7;
    rig.armL.rotation.z = -0.16 - breathe * 0.02; rig.armR.rotation.z = 0.16 + breathe * 0.02;
    rig.head.rotation.z = Math.sin(hero.phase) * 0.03 * hero.moving;
    rig.braidL.rotation.x = rig.braidR.rotation.x = -0.22 * hero.moving + sw * 0.12;
    if (hero.wave > 0) {
        hero.wave -= dt;
        const k = Math.min(1, (1.4 - hero.wave) * 6, hero.wave * 6);
        rig.armR.rotation.z = 0.16 + k * (2.35 + Math.sin(hero.t * 16) * 0.28);
        rig.body.position.y += Math.max(0, Math.sin((1.4 - hero.wave) * 9)) * 0.05 * k;
        rig.head.rotation.z = 0.1 * k;
    }
    hero.blink -= dt;
    if (hero.blink < -0.12) hero.blink = 2.4 + Math.random() * 2.6;
    rig.eyeL.scale.y = rig.eyeR.scale.y = hero.blink < 0 ? 0.15 : 1.35;
    rig.shadow.position.set(hero.x, 0.025, hero.y + 0.02);
    if (flame) { flame.scale.set(1 + Math.sin(hero.t * 13) * 0.08, 1 + Math.sin(hero.t * 9) * 0.14, 1); flame.rotation.y = hero.t * 2; }

    // 鏡頭：慢慢跟上人，三段之間也是慢慢換
    const k = 1 - Math.exp(-dt * 5), kc = 1 - Math.exp(-dt * 4);
    target.x += (hero.x - target.x) * k; target.z += (hero.y - target.z) * k;
    for (const key of Object.keys(CAM_KEYS)) TUNE[key] += (WANT[key] - TUNE[key]) * kc;
    LOG.z.value = target.z - TUNE.ahead;
    LOG.r.value = TUNE.radius;
    const pitch = TUNE.pitch * Math.PI / 180;
    camera.position.set(target.x, Math.sin(pitch) * TUNE.dist + TUNE.up, target.z + Math.cos(pitch) * TUNE.dist);
    camera.lookAt(target.x, TUNE.up, target.z);
    if (Math.abs(camera.fov - TUNE.fov) > 0.01) { camera.fov = TUNE.fov; camera.updateProjectionMatrix(); }
}
let last = 0, frames = 0;
function frame(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now; frames++;
    try { step(dt); renderer.render(scene, camera); } catch (e) { report(e); return; }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 除錯：__p3d.walkTo(c, r)、steer(x, y)（-1～1）、wave()、setCam('near'|'mid'|'far')、advance(秒)（面板沒在最前面時自己推時間）
window.__p3d = {
    errors, hero, map, camera, renderer, scene, TUNE, WANT,
    get frames() { return frames; },
    get webgl2() { return renderer.capabilities.isWebGL2; },
    get info() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures }; },
    walkTo, wave, setCam,
    steer(x, y) { input.vx = x; input.vy = y; },
    screenOf, cellAt,
    advance(seconds) { for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60); renderer.render(scene, camera); return { x: hero.x, y: hero.y, path: hero.path && hero.path.length }; }
};
