// 3D 探險隊員的試看頁（hero.html）。材質用不彎的（這一頁沒有滾筒地面）。
// 除錯／自動檢查：window.__hero（errors、hero、setLook、play、sheet(on)、view(度)、walk(on)、spin(on)、pause(on)、advance(秒)、info()、
//   toon(on)＝卡通明暗切換（TOON.mix）、TOON、turn(度)＝急轉一下、carry(on)＝舉起來／放下（S2；box 是頭上那個小箱子））
// 卡通明暗（S1a）：隊員的材質是 Lambert 打補丁（bend.js 的 toonPatch，這一頁沒彎）；網址 ?toon=0 不打補丁。
import * as THREE from '../../../../vendor/three.module.min.js';
import { TOON, TOON_MODE, toonPatch, untoon, onToonProblem } from '../camp3d/bend.js';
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
    toon: (c, e) => { const m = new THREE.MeshLambertMaterial(Object.assign({ color: c }, e)); if (TOON_MODE !== '0') toonPatch(m); return m; },
    toonPatch, untoon,
    basic: (c, e) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, e))
};
onToonProblem(msg => report(msg));

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
// shader 編不過：報出來；是卡通明暗的話所有隊員退回原本的 Lambert（跟營地一樣）
renderer.debug.onShaderError = (gl, prog, vs, fs) => {
    const src = String(gl.getShaderSource(fs) || '');
    report('shader 編不過：' + String(gl.getProgramInfoLog(prog) || '').slice(0, 300) + '｜' + String(gl.getShaderInfoLog(fs) || '').slice(0, 300));
    if (src.indexOf('uToonMix') >= 0) for (const h of [hero].concat(sheetHeroes.filter(x => x.hero).map(x => x.hero))) h.setToon(false);
};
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
const sim = { t: 0, walk: false, spin: false, angle: 0, paused: false, phase: 0, moving: 0, sheet: false, turn: null, carry: false };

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
// putdown（放下）跟「舉起來」成對，另外放在下面那兩顆
for (const name of HERO_ACTIONS) if (name !== 'putdown') addBar(name, ACTION_NAMES[name] || name, () => play(name));
// S2 舉在頭上搬：舉起來＝兩手舉高、頭上頂一個小箱子（營地裡頂的是拖著的那件擺設）；放下＝手放下、播 putdown、箱子拋一下回地上
addBar('carry', '舉起來', () => carry(true));
addBar('putdown', '放下', () => carry(false));
addBar('walk', '走路', () => walk(!sim.walk));
addBar('turn', '慢慢轉', () => { sim.spin = !sim.spin; syncButtons(); });
addBar('front', '正面', () => view(0));
addBar('side', '側面', () => view(90));
addBar('back', '背面', () => view(180));
addBar('sheet', '全部排出來', () => sheet(!sim.sheet));
addBar('quick', '急轉', () => turn(90));
// 卡通明暗：切換、調亮暗交界、調暗面多亮（數字在鈕上）
addBar('toon', '', () => toon(TOON.mix.value < 0.5));
addBar('edgeDown', '交界 −', () => tune('edge', -0.04));
addBar('edgeUp', '交界 +', () => tune('edge', 0.04));
addBar('amtDown', '暗面 −', () => tune('amt', -0.04));
addBar('amtUp', '暗面 +', () => tune('amt', 0.04));
const toonInfo = document.createElement('span');
toonInfo.className = 'num';
bar.appendChild(toonInfo);
function toon(on) { TOON.mix.value = on ? 1 : 0; syncButtons(); return hero.debug.toon && TOON.mix.value === 1; }
function tune(key, d) { TOON[key].value = Math.round(Math.min(1, Math.max(-0.5, TOON[key].value + d)) * 100) / 100; syncButtons(); return TOON[key].value; }
function syncButtons() {
    for (const { b, slot, id } of itemButtons) b.classList.toggle('on', look[slot] === id);
    barButtons.walk.classList.toggle('on', sim.walk);
    barButtons.turn.classList.toggle('on', sim.spin);
    barButtons.sheet.classList.toggle('on', sim.sheet);
    barButtons.carry.classList.toggle('on', !!sim.carry);
    barButtons.toon.textContent = '明暗：' + (TOON.mix.value >= 0.5 ? '卡通' : '原本') + (hero.debug.toon ? '' : '（沒打上）');
    barButtons.toon.classList.toggle('on', TOON.mix.value >= 0.5);
    toonInfo.textContent = '交界 ' + TOON.edge.value.toFixed(2) + '　暗面 ' + TOON.amt.value.toFixed(2);
}

// 舉起來時頭上頂的小箱子（只有這一頁有；營地裡是 world3d 把拖著的擺設畫在頭上）
const box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.26), new THREE.MeshLambertMaterial({ color: 0xE8A85A }));
box.visible = false;
scene.add(box);
const boxK = { k: 0, want: 0, seen: false };      // seen：舉過一次之後，放下的箱子留在地上
function carry(on) {
    sim.carry = !!on;
    hero.setCarry(sim.carry);
    boxK.want = sim.carry ? 1 : 0;
    if (sim.carry) boxK.seen = true;
    if (!sim.carry) play('putdown');
    syncButtons();
    return sim.carry;
}
function placeBox(dt) {
    // k 跟營地一樣：舉起 8/s、放下 10/s；放下時多拋 0.3 高
    const rate = boxK.want ? 8 : 10, d = boxK.want - boxK.k;
    boxK.k = Math.abs(d) <= rate * dt ? boxK.want : boxK.k + Math.sign(d) * rate * dt;
    box.visible = (boxK.k > 0.01 || boxK.seen) && !sim.sheet;
    if (!box.visible) return;
    const k = boxK.k, ground = { x: 0.5, y: 0.1, z: -0.15 };
    const head = { x: hero.root.position.x, y: hero.headTop() + hero.debug.st.bodyY + 0.08 + 0.1, z: hero.root.position.z };
    box.position.set(ground.x + (head.x - ground.x) * k, ground.y + (head.y - ground.y) * k + (boxK.want ? 0 : 0.3 * Math.sin(Math.PI * (1 - k))), ground.z + (head.z - ground.z) * k);
    box.scale.setScalar(1 + (0.8 - 1) * k);
    box.rotation.y = hero.root.rotation.y;
}
function setLook(next, opts) { const changed = hero.setLook(next, opts); look = hero.look; syncButtons(); return changed; }
function play(name) { return hero.play(name); }
function walk(on) { sim.walk = !!on; syncButtons(); }
function view(deg) { sim.spin = false; sim.angle = deg * Math.PI / 180; syncButtons(); }
/** 急轉：0.25 秒內轉 deg 度，轉的速度交給隊員（身體往內側傾、頭稍慢）。 */
function turn(deg) { sim.spin = false; sim.turn = { left: deg * Math.PI / 180, rate: deg * Math.PI / 180 / 0.25 }; syncButtons(); }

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
    let turnRate = 0;
    if (sim.turn) {
        const d = Math.min(sim.turn.left, sim.turn.rate * dt);
        sim.angle += d; sim.turn.left -= d; turnRate = dt > 0 ? d / dt : 0;
        if (sim.turn.left <= 1e-6) sim.turn = null;
    }
    sim.moving += ((sim.walk ? 1 : 0) - sim.moving) * Math.min(1, dt * 8);
    if (sim.walk) sim.phase += dt * 3.4 * 5.2 * 0.5;
    hero.root.rotation.y = sim.angle;
    hero.update(dt, { moving: sim.moving, phase: sim.phase, t: sim.t, turn: turnRate });
    placeBox(dt);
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
    setLook, play, walk, view, sheet, toon, tune, turn, TOON, carry, box,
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
