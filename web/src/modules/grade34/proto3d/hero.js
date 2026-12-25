// 3D 探險隊員的試看頁（hero.html）。材質用不彎的（這一頁沒有滾筒地面）。
// 除錯／自動檢查：window.__hero（errors、hero、setLook、play、sheet(on)、view(度)、walk(on)、spin(on)、pause(on)、advance(秒)、info()）
import * as THREE from '../../../../vendor/three.module.min.js';
import { createHero, HERO_ACTIONS } from '../camp3d/hero3d.js';
import { HERO_LOOKS, HERO_DEFAULT } from '../camp3d/herolooks.js';
import { SLOTS, WARDROBE } from '../avatar/wardrobe.js';

const errors = [];
const fatal = document.getElementById('fatal');
const report = (e) => { const msg = String((e && (e.stack || e.message)) || e); errors.push(msg); fatal.style.display = 'block'; fatal.textContent = errors.join('\n'); };
window.addEventListener('error', (e) => report(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));

const kit = {
    THREE,
    lambert: (c, e) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, e)),
    basic: (c, e) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, e))
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
document.body.insertBefore(renderer.domElement, document.body.firstChild);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d99a, 2.1));
const sun = new THREE.DirectionalLight(0xfff4dc, 1.5);
sun.position.set(-4, 10, 6);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9ADB78 }));
floor.position.y = -0.002;
scene.add(floor);

// ---------- 中間那一隻 ----------
let look = Object.assign({}, HERO_DEFAULT);
const hero = createHero(kit, look);
scene.add(hero.root);
const sim = { t: 0, walk: false, spin: false, angle: 0, paused: false, phase: 0, moving: 0, sheet: false };

// ---------- 全部排出來：每一類一排，每一樣穿在一隻隊員上 ----------
const sheetGroup = new THREE.Group();
scene.add(sheetGroup);
const sheetHeroes = [];
const labels = document.getElementById('labels');
const GAP_X = 0.95, GAP_Y = 1.75;
function buildSheet() {
    if (sheetHeroes.length) return;
    SLOTS.forEach((slot, row) => {
        WARDROBE[slot.id].forEach((item, col) => {
            const h = createHero(kit, Object.assign({}, HERO_DEFAULT, { [slot.id]: item.id }));
            h.root.position.set(col * GAP_X, -row * GAP_Y, 0);
            sheetGroup.add(h.root);
            const el = document.createElement('div');
            el.textContent = item.name || item.id;
            labels.appendChild(el);
            sheetHeroes.push({ hero: h, el, slot: slot.id, id: item.id, row, col });
        });
        const el = document.createElement('div');
        el.className = 'slot';
        el.textContent = slot.title;
        labels.appendChild(el);
        sheetHeroes.push({ el, row, col: -1, slotTitle: true });
    });
}
function sheet(on) {
    sim.sheet = !!on;
    if (on) buildSheet();
    sheetGroup.visible = sim.sheet;
    hero.root.visible = floor.visible = !sim.sheet;
    labels.style.display = sim.sheet ? 'block' : 'none';
    side.style.display = sim.sheet ? 'none' : 'block';
    syncButtons();
    resize();
    return sheetHeroes.filter(s => s.hero).length;
}

// ---------- 旁邊的鈕 ----------
const side = document.getElementById('side'), bar = document.getElementById('bar');
const itemButtons = [];
const hex = n => '#' + n.toString(16).padStart(6, '0');
for (const slot of SLOTS) {
    const h = document.createElement('h3');
    h.textContent = slot.title;
    side.appendChild(h);
    const row = document.createElement('div');
    row.className = 'row';
    side.appendChild(row);
    for (const item of WARDROBE[slot.id]) {
        const b = document.createElement('button');
        const spec = HERO_LOOKS[slot.id][item.id];
        if (spec && spec.color !== undefined && (slot.id === 'skin' || slot.id === 'hairColor')) {
            const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = hex(spec.color); b.appendChild(sw);
        }
        b.appendChild(document.createTextNode(item.name || item.id));
        b.addEventListener('click', () => setLook({ [slot.id]: item.id }, { spin: true }));
        row.appendChild(b);
        itemButtons.push({ b, slot: slot.id, id: item.id });
    }
}
const barButtons = {};
const addBar = (key, text, fn) => { const b = document.createElement('button'); b.textContent = text; b.addEventListener('click', fn); bar.appendChild(b); barButtons[key] = b; return b; };
const ACTION_NAMES = { cheer: '歡呼', wave: '揮手', nod: '點頭', think: '想一想', sad: '難過', surprised: '嚇一跳', dance: '跳舞', spin: '換裝轉圈' };
for (const name of HERO_ACTIONS) addBar(name, ACTION_NAMES[name] || name, () => play(name));
addBar('walk', '走路', () => walk(!sim.walk));
addBar('turn', '慢慢轉', () => { sim.spin = !sim.spin; syncButtons(); });
addBar('front', '正面', () => view(0));
addBar('side', '側面', () => view(90));
addBar('back', '背面', () => view(180));
addBar('sheet', '全部排出來', () => sheet(!sim.sheet));
function syncButtons() {
    for (const { b, slot, id } of itemButtons) b.classList.toggle('on', look[slot] === id);
    barButtons.walk.classList.toggle('on', sim.walk);
    barButtons.turn.classList.toggle('on', sim.spin);
    barButtons.sheet.classList.toggle('on', sim.sheet);
}

function setLook(next, opts) { const changed = hero.setLook(next, opts); look = hero.look; syncButtons(); return changed; }
function play(name) { return hero.play(name); }
function walk(on) { sim.walk = !!on; syncButtons(); }
function view(deg) { sim.spin = false; sim.angle = deg * Math.PI / 180; syncButtons(); }

// ---------- 每一幀 ----------
function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // 排出來：整張表放進畫面（右邊留給選單）
    const cols = 8, rows = SLOTS.length, usableW = sim.sheet ? w : Math.max(200, w - 320);
    // 下面留 80px 給動作列，最後一排的名字才不會被蓋住
    const usableH = Math.max(200, h - 80);
    const x0 = -1.35, x1 = (cols - 1) * GAP_X + 0.45, y1 = 1.5, y0 = -(rows - 1) * GAP_Y - 0.45;
    const scale = Math.min(usableW / (x1 - x0), usableH / (y1 - y0));
    ortho.left = (x0 + x1) / 2 - usableW / 2 / scale;
    ortho.right = ortho.left + w / scale;
    ortho.top = (y0 + y1) / 2 + usableH / 2 / scale;
    ortho.bottom = ortho.top - h / scale;
    ortho.position.set(0, 0, 10);
    ortho.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const tmp = new THREE.Vector3();
function step(dt) {
    sim.t += dt;
    if (sim.spin) sim.angle += dt * 0.6;
    sim.moving += ((sim.walk ? 1 : 0) - sim.moving) * Math.min(1, dt * 8);
    if (sim.walk) sim.phase += dt * 3.4 * 5.2 * 0.5;
    hero.root.rotation.y = sim.angle;
    hero.update(dt, { moving: sim.moving, phase: sim.phase, t: sim.t });
    if (sim.sheet) {
        for (const s of sheetHeroes) {
            if (s.hero) { s.hero.root.rotation.y = sim.angle; s.hero.update(dt, { moving: sim.moving, phase: sim.phase, t: sim.t }); }
        }
    }
    // 鏡頭：看著隊員的胸口，稍微從上面
    const target = hero.height * 0.5;
    camera.position.set(0, target + 0.55, 3.6);
    camera.lookAt(0, target, 0);
}
function render() {
    renderer.render(scene, sim.sheet ? ortho : camera);
    if (sim.sheet) placeLabels();
    info();
}
function placeLabels() {
    const w = innerWidth, h = innerHeight;
    for (const s of sheetHeroes) {
        if (s.slotTitle) tmp.set(-0.8, -s.row * GAP_Y + 1.2, 0);
        else tmp.set(s.col * GAP_X, -s.row * GAP_Y - 0.16, 0);
        tmp.project(ortho);
        s.el.style.left = ((tmp.x + 1) / 2 * w) + 'px';
        s.el.style.top = ((1 - tmp.y) / 2 * h) + 'px';
    }
}
const infoEl = document.getElementById('info');
function info() {
    const r = renderer.info.render;
    const out = { calls: r.calls, triangles: r.triangles, geometries: renderer.info.memory.geometries };
    infoEl.textContent = 'draw call ' + out.calls + '　三角形 ' + out.triangles + '　geometry ' + out.geometries + (hero.busy ? '　動作：' + hero.action : '');
    return out;
}
let last = 0, frames = 0;
function frame(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    frames++;
    if (!sim.paused) { try { step(dt); render(); } catch (e) { report(e); return; } }
    requestAnimationFrame(frame);
}
syncButtons();
requestAnimationFrame(frame);

window.__hero = {
    errors, hero, renderer, scene, camera, THREE, sim,
    setLook, play, walk, view, sheet,
    get look() { return Object.assign({}, look); },
    get frames() { return frames; },
    get sheetHeroes() { return sheetHeroes; },
    spin(on) { sim.spin = !!on; syncButtons(); },
    pause(on) { sim.paused = !!on; },
    /** 自己推時間（自動檢查用；會畫一次） */
    advance(seconds, fps) {
        const dt = 1 / (fps || 60);
        try { for (let t = 0; t < seconds - 1e-9; t += dt) step(dt); render(); } catch (e) { report(e); }
        return { action: hero.action, busy: hero.busy };
    },
    info, render
};
