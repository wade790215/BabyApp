// camp3d/furniture3d.js 的試看頁（營地小屋家具 F1）：12 件排成兩排，左邊站一個隊員當比例尺。還沒接進遊戲。
// 燈光、材質、滾筒彎曲、隊員都是營地 3D 正式的那幾支；地板預設是小屋裡的木地板。
// 網址加 ?toon=all 家具也是卡通明暗（跟營地一樣由 bend.js 看網址；不加的話跟營地一樣只有隊員是）。
// 除錯 __furniture（errors、view('all'|'back'|'front')、turn＝家具轉幾度（弧度）、light(on)、info、frames）。
import * as THREE from '../../../../vendor/three.module.min.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap } from '../campgrid.js';
import { LOG, bend, bendPoint, lambert, basic, toon, TOON, toonPatch, untoon, onToonProblem } from '../camp3d/bend.js';
import { createGround } from '../camp3d/ground3d.js';
import { createHero } from '../camp3d/hero3d.js';
import { HERO_DEFAULT } from '../camp3d/herolooks.js';
import { drawSwatch, FLOORS } from '../camp3d/hut3d.js';
import { LIGHT_DIM } from '../camp3d/items3d.js';
import { FURNITURE_KINDS, FURNITURE_SPECS, furnitureGeometries, furnitureTriangles } from '../camp3d/furniture3d.js';

const errors = [];
const fatal = document.getElementById('fatal');
const report = (e) => { errors.push(String((e && (e.stack || e.message)) || e)); fatal.style.display = 'block'; fatal.textContent = errors.join('\n'); };
window.addEventListener('error', (e) => report(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));
onToonProblem(report);

// 名字照規格 2.1；高的排後面、矮的排前面，才不會互相擋住
const NAMES = { bed: '小床', nightstand: '床頭櫃', sofa: '小沙發', armchair: '單人沙發', shelf: '書櫃', desk: '書桌', chair: '木椅', table: '小矮桌', lamp: '立燈', cactus: '仙人掌', coat: '衣帽架', tv: '老電視' };
const ROWS = [['lamp', 'coat', 'shelf', 'desk', 'chair', 'cactus'], ['bed', 'nightstand', 'sofa', 'armchair', 'table', 'tv']];
const CX = 13.5, CZ = 9.5, GAP = 1.12, ROW_Z = [CZ - 0.85, CZ + 0.85], FLOOR_Y = 0.03;
const LAMP_GLOW = 0x5a2c0a;             // 跟 models3d.js 的燈籠一樣

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
renderer.debug.onShaderError = (gl, prog, vs, fs) => report('shader 編不過：' + String(gl.getProgramInfoLog(prog) || '').slice(0, 300) + '｜' + String(gl.getShaderInfoLog(vs) || '').slice(0, 300) + '｜' + String(gl.getShaderInfoLog(fs) || '').slice(0, 300));
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 200);
// 跟 camp3d/stage3d.js 的燈一樣
scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d99a, 2.1));
const sun = new THREE.DirectionalLight(0xfff4dc, 1.5); sun.position.set(-4, 10, 6); scene.add(sun);
scene.add(createGround(parseMap(CAMP_MAP), CAMP_MAP).group);

const kit = { THREE, lambert, basic, bend, bendPoint, LOG, toon, TOON, toonPatch, untoon, onToonProblem };
const add = (geometry, material, x, y, z, parent) => {
    const m = new THREE.Mesh(geometry, material);
    m.frustumCulled = false;
    m.position.set(x, y, z);
    (parent || scene).add(m);
    return m;
};

// ---------- 地板：小屋的五款，一格一塊 ----------
const FW = 9, FD = 4;
const canvas = document.createElement('canvas');
canvas.width = canvas.height = 256;
const floorTex = new THREE.CanvasTexture(canvas);
floorTex.colorSpace = THREE.SRGBColorSpace;
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
floorTex.repeat.set(FW, FD);
const floor = add(new THREE.PlaneGeometry(FW, FD, 1, FD * 4).rotateX(-Math.PI / 2), lambert(0xffffff, { map: floorTex }), CX - 0.5, FLOOR_Y, CZ);
let floorAt = 0;
function setFloor(i) {
    floorAt = i;
    floor.visible = i < FLOORS.length;          // 最後一個是沒有地板（草地）
    if (!floor.visible) return;
    drawSwatch(canvas.getContext('2d'), 'floor', FLOORS[i]);
    floorTex.needsUpdate = true;
}

// ---------- 家具、影子、名字 ----------
const body = lambert(0xffffff, { vertexColors: true }), lampMat = lambert(0xffffff, { vertexColors: true });
const shadowGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), shadowMat = basic(0x3a2a1a, { transparent: true, opacity: 0.18, depthWrite: false });
const shadow = (x, z, w, d) => { const m = add(shadowGeo, shadowMat, x, FLOOR_Y + 0.006, z); m.scale.set(w, 1, d); return m; };
const labels = [];
function label(x, z, title, note, row) {
    const el = document.createElement('div');
    el.textContent = title;
    const small = document.createElement('small');
    small.textContent = note;
    el.appendChild(document.createElement('br'));
    el.appendChild(small);
    document.getElementById('labels').appendChild(el);
    labels.push({ el, x, z, row });
}
const pieces = [];
let total = 0;
ROWS.forEach((row, r) => row.forEach((kind, i) => {
    const x = CX + (i - (row.length - 1) / 2) * GAP, z = ROW_Z[r], s = FURNITURE_SPECS[kind], geos = furnitureGeometries(THREE, kind);
    const group = new THREE.Group();
    group.name = 'furniture_' + kind;
    group.position.set(x, FLOOR_Y, z);
    scene.add(group);
    for (const part of s.parts) add(geos[part], part === s.lamp ? lampMat : body, 0, 0, 0, group);
    const sh = shadow(x, z, s.w * 0.62, s.d * 0.62);
    label(x, z + 0.46, NAMES[kind], furnitureTriangles(kind) + ' 個三角形', r);
    total += furnitureTriangles(kind);
    pieces.push({ kind, group, sh, row: r });
}));
if (pieces.length !== FURNITURE_KINDS.length) report(new Error('排出來 ' + pieces.length + ' 件，資料有 ' + FURNITURE_KINDS.length + ' 件'));

const hero = createHero(kit, Object.assign({}, HERO_DEFAULT));
const HX = CX - 3.5 * GAP - 0.1;
hero.root.position.set(HX, FLOOR_Y, CZ);
scene.add(hero.root);
label(HX, CZ + 0.4, '隊員', '比例尺', -1);

// ---------- 鏡頭：小屋裡的角度（camera3d.js 的 ROOM_CAM：往下看 46 度、視野 30、滾筒半徑 30） ----------
// 只看一排的時候另一排（和隊員）收起來
const VIEWS = {
    all: { x: CX - 0.5, z: CZ + 0.15, w: 8.9, h: 4.1 },
    back: { x: CX, z: ROW_Z[0] + 0.1, w: 5.9, h: 2.3, row: 0 },
    front: { x: CX, z: ROW_Z[1] + 0.15, w: 5.9, h: 2.1, row: 1 }
};
const PITCH = 46 * Math.PI / 180;
let view = 'all';
function place() {
    const v = VIEWS[view], half = Math.tan(camera.fov * Math.PI / 360);
    const dist = Math.max(v.h / 2 / half, v.w / 2 / half / camera.aspect) + 0.6;
    LOG.z.value = v.z; LOG.r.value = 30;
    camera.position.set(v.x, 0.35 + Math.sin(PITCH) * dist, v.z + Math.cos(PITCH) * dist);
    camera.lookAt(v.x, 0.35, v.z);
    camera.updateMatrixWorld();
    const shown = row => v.row === undefined || v.row === row;
    for (const p of pieces) p.group.visible = p.sh.visible = shown(p.row);
    for (const l of labels) l.el.style.display = shown(l.row) ? '' : 'none';
    hero.root.visible = shown(-1);
}
const V = new THREE.Vector3();
function placeLabels() {
    for (const l of labels) {
        bendPoint(l.x, FLOOR_Y, l.z, V).project(camera);
        l.el.style.left = (V.x + 1) / 2 * innerWidth + 'px';
        l.el.style.top = (1 - V.y) / 2 * innerHeight + 'px';
    }
}

let turn = 0, spin = false, lit = null;
/** 立燈：true 亮、false 暗、null 原本的顏色（跟 models3d.js 的燈籠同一套）。 */
function light(on) {
    lit = on;
    const dim = on === false;
    lampMat.color.setRGB(dim ? LIGHT_DIM[0] : 1, dim ? LIGHT_DIM[1] : 1, dim ? LIGHT_DIM[2] : 1);
    lampMat.emissive.setHex(on === true ? LAMP_GLOW : 0x000000);
}
light(true);
setFloor(0);

const acts = {
    '全部': () => { view = 'all'; },
    '後排': () => { view = 'back'; },
    '前排': () => { view = 'front'; },
    '轉／停': () => { spin = !spin; },
    '正面': () => { spin = false; turn = 0; },
    '換地板': () => setFloor((floorAt + 1) % (FLOORS.length + 1)),
    '立燈亮暗': () => light(!lit)
};
const bar = document.getElementById('bar');
for (const k of Object.keys(acts)) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { try { acts[k](); } catch (e) { report(e); } }; bar.appendChild(b); }

function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let last = 0, frames = 0;
function frame(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    try {
        if (spin) turn += dt * 0.7;
        for (const p of pieces) p.group.rotation.y = turn;
        hero.update(dt, { moving: 0, phase: 0, turn: 0 });
        place(); placeLabels();
        renderer.render(scene, camera);
        frames++;
        document.getElementById('stat').textContent = pieces.length + ' 件家具一共 ' + total + ' 個三角形';
    } catch (e) { report(e); return; }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__furniture = {
    errors, pieces, scene, camera, renderer, light,
    view(name) { if (VIEWS[name]) view = name; },
    setFloor,
    get frames() { return frames; },
    get turn() { return turn; }, set turn(v) { spin = false; turn = v; },
    get info() { return { pieces: pieces.length, triangles: total, calls: renderer.info.render.calls }; }
};
