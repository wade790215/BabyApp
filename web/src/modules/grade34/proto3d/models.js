// camp3d/models3d.js 的試看頁（S3b）：後排立體擺設（七件）、前排同樣幾件的看板，鏡頭繞著轉。
// 地面、材質、items3d、models3d 都是營地 3D 正式的那幾支；立體那幾件走跟營地一樣的路：items3d.setModel → poseOf → models3d.pose。
// 網址加 ?toon=all 是卡通明暗（跟營地一樣由 bend.js 看網址）；?still 鏡頭不轉。除錯 __models.yaw／pitch 換角度。
import * as THREE from '../../../../vendor/three.module.min.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap } from '../campgrid.js';
import { LOG, bend, bendPoint, lambert, basic } from '../camp3d/bend.js';
import { createGround } from '../camp3d/ground3d.js';
import { createItems3d } from '../camp3d/items3d.js';
import { createModels3d, MODEL_SPECS } from '../camp3d/models3d.js';
import { ITEM_ACTS, ITEM_MODELS } from '../itemacts.js';

const errors = [];
const fatal = document.getElementById('fatal');
const report = (e) => { errors.push(String((e && (e.stack || e.message)) || e)); fatal.style.display = 'block'; fatal.textContent = errors.join('\n'); };
window.addEventListener('error', (e) => report(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));

const ICON = { 'camp-basket': '🧺', 'glyph-3': '🍄', 'cubes-2': '📦', 'glyph-16': '🏮', 'scale-3': '🎈', 'camp-piano': '🎼', 'camp-clarinet': '🎶' };
const IDS = Object.keys(ITEM_MODELS);

const map = parseMap(CAMP_MAP);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.3, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d99a, 2.1));
const sun = new THREE.DirectionalLight(0xfff4dc, 1.5); sun.position.set(-4, 10, 6); scene.add(sun);
const ground = createGround(map, CAMP_MAP);
scene.add(ground.group);

const kit = { THREE, lambert, basic, bend, bendPoint, LOG };
const items = createItems3d(kit);
scene.add(items.group);
const models = createModels3d(kit);
scene.add(models.group);

const CX = 13.5, CZ = 9.5;                     // 兩排的中間（營地中間一帶的草地）
LOG.z.value = CZ; LOG.r.value = 40;            // 滾筒的中心放在兩排中間、半徑大一點（只有這一頁；營地是鏡頭那支在設）
IDS.forEach((id, i) => {
    const x = CX + (i - (IDS.length - 1) / 2) * 1.1;
    items.add(id, ICON[id], x, CZ - 0.55);                          // 後排：立體
    items.setModel(id, true);
    models.add(id, ITEM_MODELS[id]);
    items.add('bb-' + id, ICON[id], x, CZ + 0.75);                  // 前排：看板
    const a = ITEM_ACTS[id];
    for (const k of [id, 'bb-' + id]) { if (a && a.idle) items.setIdle(k, a.idle); if (a && a.light) items.setLight(k, true); }
});

let pitch = 0.42, yaw = 0, spin = !/[?&]still/.test(location.search), wob = false, lifted = false;
const both = id => [id, 'bb-' + id];
const acts = {
    '轉／停': () => { spin = !spin; },
    '正面': () => { yaw = 0; },
    '燈籠亮暗': () => both('glyph-16').forEach(k => items.act(k, 'light')),
    '氣球升起': () => both('scale-3').forEach(k => items.act(k, 'rise')),
    '全部彈一下': () => IDS.forEach(id => both(id).forEach(k => items.bounce(k))),
    'idle 開關': () => { items.idleOn = !items.idleOn; },
    '佈置搖搖': () => { wob = !wob; items.wobble(wob); },
    '浮起來': () => { lifted = !lifted; IDS.forEach(id => both(id).forEach(k => items.lift(k, lifted ? 0.7 : 0))); }
};
const bar = document.getElementById('bar');
for (const [k, fn] of Object.entries(acts)) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { try { fn(); } catch (e) { report(e); } }; bar.appendChild(b); }

function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function place() {
    const R = 6.2;
    camera.position.set(CX + R * Math.sin(yaw) * Math.cos(pitch), 0.45 + R * Math.sin(pitch), CZ + 0.1 + R * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(CX, 0.45, CZ + 0.1);
}
let last = 0, frames = 0, clock = 0;
function step(dt) {
    clock += dt;
    if (spin) yaw += dt * 0.35;
    items.update(dt, clock);
    for (const id of IDS) { const p = items.poseOf(id); if (p) { p.top = false; models.pose(id, p, null); } }
    place();
}
function frame(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now; frames++;
    try {
        step(dt); renderer.render(scene, camera);
        const per = IDS.map(id => ITEM_MODELS[id] + ' ' + models.info.per[id].triangles + '△/' + models.info.per[id].meshes).join('　');
        document.getElementById('stat').textContent = '後排立體、前排看板　draw calls ' + renderer.info.render.calls + '　立體 ' + models.info.calls + ' 個 draw call、' + models.info.triangles + ' 個三角形\n' + per;
    } catch (e) { report(e); return; }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__models = {
    errors, items, models, scene, camera, renderer, acts, MODEL_SPECS,
    get frames() { return frames; },
    get calls() { return renderer.info.render.calls; },
    set yaw(v) { yaw = v; }, get yaw() { return yaw; },
    set pitch(v) { pitch = v; }, get pitch() { return pitch; },       // 仰角（弧度）；營地的近鏡頭大約 0.9
    set spin(v) { spin = !!v; },
    advance(sec) { for (let t = 0; t < sec; t += 1 / 60) step(1 / 60); renderer.render(scene, camera); }
};
