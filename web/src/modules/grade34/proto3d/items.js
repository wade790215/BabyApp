// camp3d/items3d.js 的試看頁。地面、鏡頭、材質都用營地 3D 正式的那幾支；擺設從 finddata 的表情符號挑。
import * as THREE from '../../../../vendor/three.module.min.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap } from '../campgrid.js';
import { FIND_DATA } from '../finddata.js';
import { LOG, bend, bendPoint, lambert, basic } from '../camp3d/bend.js';
import { createGround } from '../camp3d/ground3d.js';
import { CAMS, createCameraRig } from '../camp3d/camera3d.js';
import { createItems3d } from '../camp3d/items3d.js';
import { ITEM_ACTS, TAP_KINDS } from '../itemacts.js';

const errors = [];
const fatal = document.getElementById('fatal');
const report = (e) => { errors.push(String((e && (e.stack || e.message)) || e)); fatal.style.display = 'block'; fatal.textContent = errors.join('\n'); };
window.addEventListener('error', (e) => report(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));

// 不重複的表情符號（衣服那幾關是物件，略過）
const ICONS = [];
for (const arr of Object.values(FIND_DATA)) for (const row of arr) if (typeof row[1] === 'string' && !ICONS.includes(row[1])) ICONS.push(row[1]);

const map = parseMap(CAMP_MAP);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CAMS.far.fov, 1, 0.5, 200);
const camRig = createCameraRig(camera);
camRig.want.dist = 13; camRig.want.pitch = 50;
scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d99a, 2.1));
const sun = new THREE.DirectionalLight(0xfff4dc, 1.5); sun.position.set(-4, 10, 6); scene.add(sun);
const ground = createGround(map, CAMP_MAP);
scene.add(ground.group);
camRig.snap(13.5, 9);
for (let i = 0; i < 200; i++) camRig.follow(13.5, 9, 0.05);

const items = createItems3d({ THREE, lambert, basic, bend, bendPoint, LOG });
scene.add(items.group);

// 沒擺設時的 draw call 數，之後拿來比
renderer.render(scene, camera);
const baseCalls = renderer.info.render.calls;

const COLS = 10, ROWS = 8, X0 = 8.7, Z0 = 5.2, DX = 1.05, DZ = 0.98;
const spot = (i) => ({ x: X0 + (i % COLS) * DX, z: Z0 + Math.floor(i / COLS) * DZ });
let nextIcon = 0;
const pool = () => ICONS[nextIcon++ % ICONS.length];
const live = [];                       // 現在在場上的 id
let serial = 0;
function addOne(i, opts) {
    const id = 'item' + (serial++), p = spot(i);
    const ok = items.add(id, pool(), p.x, p.z, opts);
    if (ok) live.push({ id, slotPos: i });
    return id;
}
function fill(opts, n = 80) { for (let i = 0; i < n; i++) addOne(i, opts && opts(i)); }
let landed = 0;
const randomId = () => live[Math.floor(Math.random() * live.length)].id;

function clearAll() { for (const l of live.splice(0)) items.remove(l.id); }
function removeHalf() { const keep = []; live.forEach((l, i) => { if (i % 2) items.remove(l.id); else keep.push(l); }); live.length = 0; live.push(...keep); }
function addBack() {
    const used = new Set(live.map((l) => l.slotPos));
    for (let i = 0; i < 80; i++) if (!used.has(i)) addOne(i, { drop: Math.random() * 0.4, onLand: () => landed++ });
}
const acts = {
    '全部落下': () => { clearAll(); fill((i) => ({ drop: (i % COLS) * 0.05 + Math.floor(i / COLS) * 0.12, onLand: () => landed++ })); },
    '彈一下': () => live.forEach((l, i) => setTimeout(() => items.bounce(l.id), i * 12)),
    '晃一下': () => live.forEach((l) => items.shake(l.id)),
    '佈置搖搖': () => { acts._wob = !acts._wob; items.wobble(acts._wob, acts._wob ? live[0].id : undefined); },
    '浮起來': () => { acts._lift = !acts._lift; items.lift(live[0].id, acts._lift ? 1.6 : 0); items.lift(live[1].id, acts._lift ? 0.8 : 0); },
    '拿掉一半': removeHalf,
    '加回來': addBack,
    '換圖示': () => items.setIcon(live[2].id, '🐙'),
    // ---- S3a：互動擺設（15 件各有自己的 idle、點了做的事、燈） ----
    '互動擺設': () => {
        clearAll();
        let i = 0;
        for (const [fid, a] of Object.entries(ITEM_ACTS)) {
            const p = spot(i++ + 12);
            if (!items.add(fid, a.icon, p.x, p.z)) continue;
            live.push({ id: fid, slotPos: i });
            if (a.idle) items.setIdle(fid, a.idle);
            if (a.light) items.setLight(fid, true);
        }
    },
    '全部做 tap': () => { for (const [fid, a] of Object.entries(ITEM_ACTS)) if (items.has(fid)) items.act(fid, a.tap); },
    'idle 開關': () => { items.idleOn = !items.idleOn; }
};
for (const kind of TAP_KINDS) acts['act ' + kind] = () => { for (const [fid, a] of Object.entries(ITEM_ACTS)) if (a.tap === kind && items.has(fid)) items.act(fid, kind); };
const bar = document.getElementById('bar');
for (const [k, fn] of Object.entries(acts)) { if (k[0] === '_') continue; const b = document.createElement('button'); b.textContent = k; b.onclick = () => { try { fn(); } catch (e) { report(e); } }; bar.appendChild(b); }

fill();                                         // 一開始 80 件站著

function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let last = 0, frames = 0, clock = 0;
function step(dt) { clock += dt; camRig.follow(13.5, 9, dt); items.update(dt, clock); }
function frame(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now; frames++;
    try { step(dt); renderer.render(scene, camera); document.getElementById('stat').textContent = '擺設 ' + items.info.count + '　圖集格 ' + items.info.slots + '　draw calls ' + renderer.info.render.calls; } catch (e) { report(e); return; }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__items = {
    errors, items, scene, camera, renderer, baseCalls, acts, live, ICONS,
    get frames() { return frames; },
    get landed() { return landed; },
    get calls() { return renderer.info.render.calls; },
    get stage() { return { webgl2: renderer.capabilities.isWebGL2, textures: renderer.info.memory.textures, size: [innerWidth, innerHeight] }; },
    advance(sec) { for (let t = 0; t < sec; t += 1 / 60) step(1 / 60); renderer.render(scene, camera); },
    clearAll, fill, addBack, removeHalf, ITEM_ACTS
};
