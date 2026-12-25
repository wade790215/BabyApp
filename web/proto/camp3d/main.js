// 動森式 3D 營地原型：滾筒地面＋會走的 3D 隊員＋固定角度的跟隨鏡頭。獨立一頁，不接任何現有功能。
// 網址：?debug 顯示每秒幾張、?view=low|normal|high|close 鏡頭、?radius=30 換彎的程度、?gl1 假裝沒有 WebGL 2、?still 不自己跑（測試用）
// 只用舊 iPad（iPadOS 14）也看得懂的寫法：不用頂層 await、私有欄位、??=。
import * as THREE from './vendor/three.module.min.js';
import { CAMP_MAP } from '../../src/modules/grade34/campmap.js';
import { parseMap, slide, findPath, smoothPath, nearestWalk, isBlocked } from '../../src/modules/grade34/campgrid.js';
import { bendUniforms, bendPoint, pickGround, bendable } from './bend.js';
import { buildGround } from './ground.js';
import { buildProps } from './props.js';
import { buildPerson } from './person.js';

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const errors = [];
const debug = window.__camp3d = { errors };
function fail(what) {
    errors.push(String(what));
    $('fatal').style.display = 'block';
    $('fatal').textContent = errors.slice(-4).join('\n');
}
window.addEventListener('error', e => fail(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
window.addEventListener('unhandledrejection', e => fail(e.reason && e.reason.message ? e.reason.message : e.reason));
const tell = console.error;      // Three 的著色器錯誤只會寫在 console，一起收進來
console.error = function () { tell.apply(console, arguments); fail(Array.prototype.join.call(arguments, ' ').slice(0, 400)); };

// ── 可以調的數字 ──────────────────────────────────────────
// 鏡頭：往下看幾度、離多遠（格）、視角幾度。角度固定、不會轉；三種可以換，平常用第一種。
const VIEWS = {
    normal: { name: '平常', pitch: 31, dist: 13, fov: 30, radius: 27 },
    low: { name: '低一點', pitch: 19, dist: 11.5, fov: 34, radius: 27 },
    high: { name: '從上面', pitch: 58, dist: 17, fov: 30, radius: 45 },
    close: { name: '靠近看', pitch: 14, dist: 6.2, fov: 30, radius: 27, across: 3.2 }      // 看人物的細節用
};
const ORDER = ['normal', 'low', 'high', 'close'];
const WALK = 2.5, RUN = 4.4;            // 每秒幾格
const FOLLOW = 5.5;                     // 鏡頭追人的快慢（越大越黏）
const LEAD = 0.35;                      // 往走的方向多看幾格 × 速度
const MIN_ACROSS = 9;                   // 螢幕再窄也至少看得到幾格寬
const STICK = 56, TAP_SLOP = 12, TAP_MS = 350;
const SKY = ['#7cc8ee', '#d9f1f2'];

function start() {
    const canvas = $('c'), map = parseMap(CAMP_MAP), occ = {};
    const options = { canvas, antialias: true, powerPreference: 'high-performance' };
    if (query.has('gl1')) options.context = canvas.getContext('webgl', { antialias: true });
    let renderer;
    try { renderer = new THREE.WebGLRenderer(options); } catch (e) { fail('這台的瀏覽器開不了 3D（WebGL）：' + e.message); return; }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 120);
    const sky = document.createElement('canvas');
    sky.width = 2; sky.height = 256;
    const ink = sky.getContext('2d'), fade = ink.createLinearGradient(0, 0, 0, 90);
    fade.addColorStop(0, SKY[0]); fade.addColorStop(1, SKY[1]);
    ink.fillStyle = fade; ink.fillRect(0, 0, 2, 256);
    scene.background = new THREE.CanvasTexture(sky);
    scene.background.colorSpace = THREE.SRGBColorSpace;
    scene.fog = new THREE.Fog(SKY[1], 22, 44);

    scene.add(new THREE.HemisphereLight('#fffaf0', '#a9c48a', 2.0));
    const sun = new THREE.DirectionalLight('#fff0d6', 2.3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    scene.add(sun, sun.target);

    const land = buildGround(map), props = buildProps(map, land.heightAt), girl = buildPerson();
    scene.add(land.ground, land.sea, props.group, girl.root);

    // 點一下要走去哪：地上一個圈
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, 28).rotateX(-Math.PI / 2), bendable(new THREE.MeshBasicMaterial({ color: '#fff7dc', transparent: true, depthWrite: false })));
    mark.frustumCulled = false; mark.visible = false;
    scene.add(mark);
    // 跑步揚起的小煙
    const puffs = [], puffShape = new THREE.SphereGeometry(1, 8, 6);
    for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(puffShape, bendable(new THREE.MeshBasicMaterial({ color: '#fbf3dc', transparent: true, depthWrite: false })));
        m.frustumCulled = false; m.visible = false; scene.add(m); puffs.push({ m, age: 1 });
    }

    // ── 走路 ──
    const pos = { x: map.home.c + 0.5, y: map.home.r + 0.5 };       // 跟 campgrid.js 一樣：x 往右、y 往下（3D 裡是 z）
    const keys = {}, steer = { x: 0, y: 0 };
    let path = [], speed = 0, feet = 0, clock = 0, view = VIEWS[query.get('view')] ? query.get('view') : 'normal';
    const look = { x: pos.x, z: pos.y, pitch: VIEWS[view].pitch, dist: VIEWS[view].dist, fov: VIEWS[view].fov, radius: VIEWS[view].radius };
    const fixedRadius = Math.max(0, Number(query.get('radius')) || 0);

    function goTo(x, z) {
        let c = Math.floor(x), r = Math.floor(z);
        const place = map.placeAt[c + ',' + r];
        if (place && !map.places[place].optional) { c = map.places[place].stand[0]; r = map.places[place].stand[1]; }
        c = Math.max(0, Math.min(map.cols - 1, c)); r = Math.max(0, Math.min(map.rows - 1, r));
        if (isBlocked(map, c, r, occ)) { const near = nearestWalk(map, occ, c, r); if (!near) return false; c = near.c; r = near.r; }
        const found = findPath(map, occ, pos, { c, r });
        if (!found) return false;
        path = smoothPath(map, occ, pos, found);
        mark.position.set(c + 0.5, 0.03, r + 0.5);
        mark.visible = true;
        return true;
    }

    function walk(dt) {
        let dx = steer.x + (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = steer.y + (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        let push = Math.min(1, Math.hypot(dx, dy)), goal = 0;
        if (push > 0.12) {
            path = [];
            const n = Math.hypot(dx, dy); dx /= n; dy /= n;
            goal = push > 0.8 ? RUN : WALK * (0.45 + push * 0.7);
        } else if (path.length) {
            const next = path[0];
            dx = next.x - pos.x; dy = next.y - pos.y;
            const n = Math.hypot(dx, dy);
            let left = n;
            for (let i = 1; i < path.length; i++) left += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
            if (n < 0.09) { path.shift(); if (!path.length) { speed *= 0.5; } }
            if (n > 1e-4) { dx /= n; dy /= n; }
            goal = left > 3.5 ? RUN : WALK;
        } else { dx = dy = 0; }
        if (!path.length) mark.visible = false;
        speed += (goal - speed) * (1 - Math.exp(-(goal > speed ? 9 : 14) * dt));
        if (!goal) { if (speed < 0.05) speed = 0; return { moved: 0, want: null }; }
        const want = Math.atan2(dx, dy), step = Math.min(speed * dt, path.length ? Math.hypot(path[0].x - pos.x, path[0].y - pos.y) : 1);
        const to = slide(map, occ, pos, dx * step, dy * step), moved = Math.hypot(to.x - pos.x, to.y - pos.y) / dt;
        if (path.length && moved < 0.05 && step > 0.01) path = [];
        pos.x = to.x; pos.y = to.y;
        return { moved, want };
    }

    // ── 鏡頭：只平移、不轉；鬆鬆地追著人，走到地圖邊就停 ──
    const spot = new THREE.Vector3(), seen = new THREE.Vector3();
    function aim(dt, vx, vz) {
        const v = VIEWS[view], ease = k => 1 - Math.exp(-k * dt);
        ['pitch', 'dist', 'fov'].forEach(k => { look[k] += (v[k] - look[k]) * ease(4); });
        look.radius += ((fixedRadius || v.radius) - look.radius) * ease(4);
        const tx = Math.max(4, Math.min(map.cols - 4, pos.x + vx * LEAD)), tz = Math.max(3, Math.min(map.rows - 5.5, pos.y + vz * LEAD));
        look.x += (tx - look.x) * ease(FOLLOW); look.z += (tz - look.z) * ease(FOLLOW);
        const pitch = look.pitch * Math.PI / 180, across = 2 * Math.tan(look.fov * Math.PI / 360) * camera.aspect;
        const dist = Math.max(look.dist, (v.across || MIN_ACROSS) / across);
        camera.fov = look.fov;
        camera.position.set(look.x, 0.7 + Math.sin(pitch) * dist, look.z + Math.cos(pitch) * dist);
        camera.lookAt(look.x, 0.7, look.z);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        scene.fog.near = dist + 7; scene.fog.far = dist + 30;
        bendUniforms.uCenterZ.value = look.z;
        bendUniforms.uRadius.value = look.radius;
        // 影子的燈跟著走，一次走一整點，影子邊邊才不會抖
        const snap = 26 / 1536 * 8, sx = Math.round(look.x / snap) * snap, sz = Math.round((look.z - 2) / snap) * snap;
        sun.target.position.set(sx, 0, sz);
        sun.position.set(sx - 9, 20, sz + 7);
    }

    function step(dt) {
        clock += dt;
        const w = walk(dt), y = land.heightAt(pos.x, pos.y);
        girl.root.position.set(pos.x, y, pos.y);
        girl.update(dt, w.moved, w.want, clock);
        if (girl.footfall !== feet) {
            feet = girl.footfall;
            if (w.moved > 3.4) { const p = puffs[feet % puffs.length]; p.age = 0; p.m.position.set(pos.x - Math.sin(girl.facing) * 0.2, y + 0.06, pos.y - Math.cos(girl.facing) * 0.2); }
        }
        for (const p of puffs) { p.age += dt * 2.2; p.m.visible = p.age < 1; if (p.m.visible) { p.m.scale.setScalar(0.07 + p.age * 0.13); p.m.position.y += dt * 0.25; p.m.material.opacity = 0.8 * (1 - p.age); } }
        aim(dt, w.moved ? Math.sin(girl.facing) * Math.min(w.moved, RUN) : 0, w.moved ? Math.cos(girl.facing) * Math.min(w.moved, RUN) : 0);
        mark.scale.setScalar(1 + Math.sin(clock * 6) * 0.08);
        bendUniforms.uTime.value = clock;
        bendPoint(spot.set(pos.x, y + 0.75, pos.y), seen).applyMatrix4(camera.matrixWorldInverse);
        bendUniforms.uHero.value.copy(seen);
        props.update(clock, look.x, look.z, 9 + 7 * camera.aspect, 24, 14);
    }
    const draw = () => renderer.render(scene, camera);

    // ── 大小、跑不動就自己降畫質 ──
    const full = Math.min(window.devicePixelRatio || 1, 2);
    let quality = 0;
    const LEVELS = [{ ratio: full, shadow: true }, { ratio: Math.min(full, 1.5), shadow: true }, { ratio: 1, shadow: true }, { ratio: 1, shadow: false }];
    function resize() {
        renderer.setPixelRatio(LEVELS[quality].ratio);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    }
    function setQuality(n) { quality = Math.max(0, Math.min(LEVELS.length - 1, n)); sun.castShadow = LEVELS[quality].shadow; resize(); }
    window.addEventListener('resize', resize);
    resize();

    // ── 手指、鍵盤 ──
    let finger = null;
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
    const pick = (x, y) => { ray.setFromCamera(ndc.set(x / window.innerWidth * 2 - 1, 1 - y / window.innerHeight * 2), camera); return pickGround(ray.ray, hit); };
    function release() { finger = null; steer.x = steer.y = 0; $('stick').style.display = 'none'; }
    canvas.addEventListener('pointerdown', e => {
        if (finger) return;
        finger = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), drag: false };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 測試發的假事件沒有這根手指，不要緊 */ }
        $('hint').style.opacity = 0;
    });
    canvas.addEventListener('pointermove', e => {
        if (!finger || e.pointerId !== finger.id) return;
        let dx = e.clientX - finger.x, dy = e.clientY - finger.y;
        const n = Math.hypot(dx, dy);
        if (!finger.drag && n < TAP_SLOP) return;
        finger.drag = true;
        const k = Math.min(1, n / STICK) / (n || 1);
        steer.x = dx * k; steer.y = dy * k;
        $('stick').style.cssText = 'display:block;left:' + finger.x + 'px;top:' + finger.y + 'px';
        $('knob').style.transform = 'translate(' + steer.x * 46 + 'px,' + steer.y * 46 + 'px)';
    });
    canvas.addEventListener('pointerup', e => {
        if (!finger || e.pointerId !== finger.id) return;
        const tap = !finger.drag && performance.now() - finger.at < TAP_MS;
        release();
        if (tap) { const p = pick(e.clientX, e.clientY); if (p) goTo(p.x, p.z); }
    });
    canvas.addEventListener('pointercancel', e => { if (finger && e.pointerId === finger.id) release(); });
    window.addEventListener('blur', () => { release(); Object.keys(keys).forEach(k => { keys[k] = false; }); });
    const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
    window.addEventListener('keydown', e => { if (KEYS[e.code]) { keys[KEYS[e.code]] = true; $('hint').style.opacity = 0; e.preventDefault(); } else if (e.code === 'KeyV' && !e.repeat) nextView(); });
    window.addEventListener('keyup', e => { if (KEYS[e.code]) keys[KEYS[e.code]] = false; });
    function setView(id) { view = id; $('view').textContent = '鏡頭：' + VIEWS[id].name; }
    function nextView() { setView(ORDER[(ORDER.indexOf(view) + 1) % ORDER.length]); }
    $('view').addEventListener('click', () => { nextView(); $('view').blur(); });
    setView(view);

    // ── 每一幀 ──
    let last = 0, frames = 0, since = 0, fps = 0, slow = 0;
    function frame(now) {
        requestAnimationFrame(frame);
        const gap = last ? now - last : 16;
        last = now;
        step(Math.min(0.05, Math.max(0.001, gap / 1000)));
        draw();
        if (gap > 500) { frames = 0; since = now; return; }       // 切到別的分頁回來，那一段不算
        frames++;
        if (now - since > 1000) {
            fps = Math.round(frames * 1000 / (now - since)); frames = 0; since = now;
            slow = fps < 40 ? slow + 1 : 0;
            if (slow >= 3 && quality < LEVELS.length - 1) { slow = 0; setQuality(quality + 1); }
            if (query.has('debug')) { $('info').style.display = 'block'; $('info').textContent = fps + ' fps  畫質 ' + quality + '  WebGL ' + (renderer.capabilities.isWebGL2 ? 2 : 1) + '\n三角形 ' + renderer.info.render.triangles + '  ' + pos.x.toFixed(1) + ',' + pos.y.toFixed(1); }
        }
    }

    Object.assign(debug, {
        three: THREE.REVISION, webgl2: renderer.capabilities.isWebGL2, trees: props.treeCount, map, step, draw, goTo, pick, setView, setQuality, steer, look,
        readState() { return { x: pos.x, y: pos.y, speed, facing: girl.facing, path: path.length, view, quality, fps, camX: camera.position.x, camZ: camera.position.z, camRot: camera.rotation.x, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
        /** 地圖上一點現在畫在螢幕的哪裡（測試用）。 */
        toScreen(x, z, y) { bendPoint(spot.set(x, y || 0, z), seen).project(camera); return { x: (seen.x + 1) / 2 * window.innerWidth, y: (1 - seen.y) / 2 * window.innerHeight }; }
    });
    Object.defineProperty(debug, 'state', { get: debug.readState });
    step(0.016);
    draw();
    debug.ready = true;
    if (!query.has('still')) requestAnimationFrame(frame);
}
start();
