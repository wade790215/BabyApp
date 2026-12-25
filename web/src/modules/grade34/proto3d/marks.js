// 試看頁：camp3d/marks3d.js 的各種標記（亮圈、格線、綠格紅格、黃圈），可以切鏡頭。
// 給自動檢查用的東西都掛在 window.__marks。
import * as THREE from '../../../../vendor/three.module.min.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap } from '../campgrid.js';
import { LOG, bend, bendPoint, lambert, basic } from '../camp3d/bend.js';
import { createGround } from '../camp3d/ground3d.js';
import { CAMS, createCameraRig } from '../camp3d/camera3d.js';
import { createMarks3d } from '../camp3d/marks3d.js';

const errors = [];
const fatal = document.getElementById('fatal');
const report = (e) => { errors.push(String((e && (e.stack || e.message)) || e)); fatal.style.display = 'block'; fatal.textContent = errors.join('\n'); };
window.addEventListener('error', (e) => report(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));

const map = parseMap(CAMP_MAP);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfeefb);
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
const camRig = createCameraRig(camera);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d99a, 2.1));
const sun = new THREE.DirectionalLight(0xfff4dc, 1.5);
sun.position.set(-4, 10, 6);
scene.add(sun);
const ground = createGround(map, CAMP_MAP);
scene.add(ground.group);
const marks = createMarks3d({ THREE, lambert, basic, bend, bendPoint, LOG });
scene.add(marks.group);

const center = { c: map.home.c, r: map.home.r };       // 鏡頭看的那一格
const state = { cam: 'mid', mode: 'none' };

function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);

function render(t) {
    try {
        marks.update(t === undefined ? performance.now() / 1000 : t);
        renderer.render(scene, camera);
    } catch (e) { report(e); }
}

/** 平的世界座標 → 螢幕像素（先把鏡頭擺好、矩陣更新過）。 */
const tmp = new THREE.Vector3();
function project(x, y, z) {
    camera.updateMatrixWorld(true);
    bendPoint(x, y, z, tmp).project(camera);
    return { x: (tmp.x + 1) / 2 * innerWidth, y: (1 - tmp.y) / 2 * innerHeight };
}
function setCam(key) {
    state.cam = key;
    Object.assign(camRig.tune, { dist: CAMS[key].dist, pitch: CAMS[key].pitch, fov: CAMS[key].fov, up: CAMS[key].up });
    Object.assign(camRig.want, CAMS[key]);
    camRig.snap(center.c + 0.5, center.r + 0.5);
    refreshButtons();
}
function lookAt(c, r) { center.c = c; center.r = r; camRig.snap(c + 0.5, r + 0.5); }

/** mode：none／near／grid／ok／bad／selected／all；cell 是畫在哪一格（預設鏡頭看的那一格往右下偏一點）。 */
function show(mode, cell) {
    state.mode = mode;
    const at = cell || { c: center.c + 1, r: center.r + 1 };
    marks.near(null);
    marks.decor({});
    if (mode === 'near') marks.near(center.c + 0.5, center.r + 0.5, 0.9, 0.4);
    if (mode === 'grid') marks.decor({ focus: at });
    if (mode === 'cell') marks.decor({ cell: { c: at.c, r: at.r, ok: true } });
    if (mode === 'ok') marks.decor({ focus: at, cell: { c: at.c, r: at.r, ok: true } });
    if (mode === 'bad') marks.decor({ focus: at, cell: { c: at.c, r: at.r, ok: false } });
    if (mode === 'selected') marks.decor({ selected: at });
    if (mode === 'all') marks.decor({ focus: at, cell: { c: at.c, r: at.r, ok: true }, selected: { c: at.c - 2, r: at.r } });
    refreshButtons();
}

const bar = document.getElementById('bar');
const buttons = {};
function addButton(id, text, fn) {
    const b = document.createElement('button');
    b.textContent = text; b.onclick = fn; bar.appendChild(b); buttons[id] = b;
}
[['none', '全藏起來'], ['near', '靠近的亮圈'], ['grid', '佈置格線'], ['ok', '綠格'], ['bad', '紅格'], ['selected', '選起來的黃圈'], ['all', '全部一起']]
    .forEach(([id, text]) => addButton('m_' + id, text, () => show(id)));
[['near', '鏡頭：近'], ['mid', '鏡頭：中'], ['far', '鏡頭：遠']].forEach(([id, text]) => addButton('c_' + id, text, () => setCam(id)));
function refreshButtons() {
    for (const k of Object.keys(buttons)) buttons[k].classList.toggle('on', k === 'm_' + state.mode || k === 'c_' + state.cam);
}

setCam('mid');
show('near');
(function loop() { render(); requestAnimationFrame(loop); })();

window.__marks = { errors, marks, camera, camRig, scene, renderer, state, THREE, bendPoint, project, render, show, setCam, lookAt, center, map, LOG };
