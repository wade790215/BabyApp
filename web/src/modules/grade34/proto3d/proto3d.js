// 營地改成 3D 的原型（2026-12-25）。研究 docs/research/2026-12-25-動森式視角與運鏡.md 的選項 A。
// 只做「看起來的樣子」：彎下去的地面（滾筒）、斜上方跟著人的鏡頭、程式組的樹和隊員。沒有接存檔、擺設、任何功能。
// 地圖和走路的規則用的是正式營地那一份（campmap.js、campgrid.js），所以走不走得過去跟 2D 版一模一樣。
// 座標：一格＝1 單位；x 往右、z 往畫面這一邊（＝地圖的列往下）、y 往上。
import * as THREE from '../../../../vendor/three.module.min.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap, isBlocked, findPath, smoothPath, nearestWalk, slide } from '../campgrid.js';
import { bendPoint, lambert, basic } from '../camp3d/bend.js';
import { createGround } from '../camp3d/ground3d.js';
import { createProps, createPlaces, blobShadow } from '../camp3d/props3d.js';
import { CAMS, createCameraRig } from '../camp3d/camera3d.js';

const errors = [];
const fatal = document.getElementById('fatal');
const report = (e) => { const msg = String((e && (e.stack || e.message)) || e); errors.push(msg); fatal.style.display = 'block'; fatal.textContent = errors.join('\n'); };
window.addEventListener('error', (e) => report(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));

// ---------- 可以調的數字（右上「調整」可以當場拉） ----------
// 鏡頭三段和跟著人的做法在 camp3d/camera3d.js；這裡只留面板要用的參考
let camKey = 'mid';

const SKIN = 0xF7D3B5, HAIR = 0x7A4B2B, TOP = 0xF28B82, SKIRT = 0x6FA8DC, SHOE = 0xE35D5B;

// ---------- 開場 ----------
const map = parseMap(CAMP_MAP);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CAMS.mid.fov, 1, 0.5, 200);
const camRig = createCameraRig(camera);
const TUNE = camRig.tune, WANT = camRig.want, target = camRig.target;
scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d99a, 2.1));
const sun = new THREE.DirectionalLight(0xfff4dc, 1.5);
sun.position.set(-4, 10, 6);
scene.add(sun);


// ---------- 世界：地面、樹和石頭、固定的幾樣東西（都在 camp3d/） ----------
const ground = createGround(map, CAMP_MAP);
scene.add(ground.group);
const propsLayer = createProps(map, CAMP_MAP);
scene.add(propsLayer.group);
const places = createPlaces(map);
scene.add(places.group);

// ---------- 隊員：球、圓柱、膠囊組起來的小人 ----------
const mesh = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent || scene).add(m); return m; };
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
    const shadow = blobShadow(0.3, 0.2);
    scene.add(shadow);
    return { root, body, head, legL, legR, armL, armR, braidL, braidR, eyeL, eyeR, shadow };
}
const rig = buildHero();
scene.add(rig.root);
rig.root.traverse((o) => { o.frustumCulled = false; });      // 彎過之後的位置跟原本的不一樣，不能照原本的位置判斷看不看得到
rig.shadow.frustumCulled = false;

const hero = { x: map.home.c + 0.5, y: map.home.r + 0.5, face: 0, wantFace: 0, moving: 0, phase: 0, path: null, wave: 0, blink: 2, t: 0 };
camRig.snap(hero.x, hero.y);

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
function setCam(key) { camKey = key; camRig.setCam(key); btnCam.textContent = '鏡頭：' + CAMS[key].label; syncSliders(); }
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
    places.update(hero.t);

    // 鏡頭：慢慢跟上人，三段之間也是慢慢換
    camRig.follow(hero.x, hero.y, dt);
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