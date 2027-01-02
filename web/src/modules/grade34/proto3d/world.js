// camp3d/world3d.js 的試看頁（world.html）。不靠正式的營地畫面：自己建一張最小的 Pixi 畫布蓋在上面接手指，
// 走路規則用 camp3d/walker.js、能不能放用 campgrid.js 的 whyNot——跟正式畫面會用的是同一套。
// 除錯／自動檢查：window.__w（errors、world、walker、map、live（地上的擺設）、state、acts（上面每顆鈕）、occ()、setMode(模式)、addMany(n)、pixi、step(dt)、advance(秒)）
import { Application, Graphics } from '../../../../vendor/pixi.min.mjs';
import { CAMP_MAP } from '../campmap.js';
import { parseMap, nearestFree, whyNot, standFor, placeable } from '../campgrid.js';
import { FIND_DATA } from '../finddata.js';
import { PLANT } from '../letters.js';
import { createWorld3d } from '../camp3d/world3d.js';
import { createWalker, nearest } from '../camp3d/walker.js';
import { HERO_LOOKS, HERO_ACTIONS } from '../camp3d/hero3d.js';
import { ITEM_ACTS, ITEM_MODELS } from '../itemacts.js';

const errors = [];
const fatal = document.getElementById('fatal');
const report = (e) => { const msg = String((e && (e.stack || e.message)) || e); errors.push(msg); fatal.style.display = 'block'; fatal.textContent = errors.slice(-4).join('\n'); };
window.addEventListener('error', (e) => report(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));

const ICONS = [];
for (const arr of Object.values(FIND_DATA)) for (const row of arr) if (typeof row[1] === 'string' && ICONS.indexOf(row[1]) < 0) ICONS.push(row[1]);
const VISITORS = ['🐢', '🦉', '🤖', '🦜', '🐈', '🐿️'];
const STICK = 95, SLOP = 12, NEAR = 1.45;
const K = (c, r) => c + ',' + r;

async function start() {
    const pixi = new Application();
    await pixi.init({ resizeTo: window, background: 0xFFF8EC, antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio || 1, 2), preference: 'webgl', backgroundAlpha: 0 });
    pixi.renderer.background.alpha = 1;
    document.body.appendChild(pixi.canvas);

    const map = parseMap(CAMP_MAP);
    const world = createWorld3d({ map, pixi, report });
    world.attach();

    // ---------- 地上的擺設和固定物 ----------
    const live = new Map();                 // id → { id, icon, c, r }
    const state = { mode: 'walk', bottle: false, visitor: false, plantStage: 0, visitorIdx: 0, selected: null, drag: null, pan: false, near: null, lastTap: null, landed: 0, greenSeen: false, redSeen: false };
    function occ(without) {
        const o = {};
        live.forEach(t => { if (t.id !== without) o[K(t.c, t.r)] = t.id; });
        for (const id of ['bottle', 'visitor']) if (state[id]) { const cl = map.places[id].cells; o[K(cl[0], cl[1])] = '@' + id; }
        return o;
    }
    const walker = createWalker(map, () => occ(state.drag ? state.drag.id : null));
    let serial = 0, iconAt = 0;
    function addMany(n) {
        const taken = occ();
        let added = 0;
        for (let i = 0; i < n; i++) {
            const cell = nearestFree(map, 12, 9, taken, (c, r) => placeable(map, c, r) && !taken[K(c, r)] && !whyNot(map, taken, c, r));
            if (!cell) break;
            const id = 'find' + (serial++), icon = ICONS[iconAt++ % ICONS.length];
            if (!world.addItem(id, icon, cell.c, cell.r, { drop: 0.1 + i * 0.05, onLand: () => { state.landed++; } })) break;
            taken[K(cell.c, cell.r)] = id;
            live.set(id, { id, icon, c: cell.c, r: cell.r });
            added++;
        }
        return added;
    }

    // ---------- 鈕 ----------
    const bar = document.getElementById('bar');
    const buttons = {};
    // 互動擺設（S3a）：把 itemacts.js 的 15 件全擺出來，各自 idle、燈亮著；點它（走過去之後）做它的事
    function addActs() {
        const taken = occ();
        let added = 0;
        for (const fid of Object.keys(ITEM_ACTS)) {
            if (live.has(fid)) continue;
            const a = ITEM_ACTS[fid];
            const cell = nearestFree(map, 12, 9, taken, (c, r) => placeable(map, c, r) && !taken[K(c, r)] && !whyNot(map, taken, c, r));
            if (!cell) break;
            if (!world.addItem(fid, a.icon, cell.c, cell.r, { drop: 0.1 + added * 0.05 })) break;
            taken[K(cell.c, cell.r)] = fid;
            live.set(fid, { id: fid, icon: a.icon, c: cell.c, r: cell.r });
            if (a.idle) world.itemIdle(fid, a.idle);
            if (a.light) world.itemLight(fid, true);
            added++;
        }
        return added;
    }
    // 立體擺設（S3b）：itemacts.js 的 ITEM_MODELS 那幾件用立體的擺出來（已經是看板的那幾件拿掉重放）；燈籠、氣球照 ITEM_ACTS 晃、亮
    const MODEL_ICONS = { 'camp-basket': '🧺', 'glyph-3': '🍄', 'cubes-2': '📦', 'camp-piano': '🎼', 'camp-clarinet': '🎶' };
    function addModels() {
        let added = 0;
        for (const fid of Object.keys(ITEM_MODELS)) {
            if (live.has(fid)) { world.removeItem(fid); live.delete(fid); }
            const taken = occ(), a = ITEM_ACTS[fid], icon = a ? a.icon : MODEL_ICONS[fid];
            const cell = nearestFree(map, 12, 9, taken, (c, r) => placeable(map, c, r) && !taken[K(c, r)] && !whyNot(map, taken, c, r));
            if (!cell) break;
            if (!world.addItem(fid, icon, cell.c, cell.r, { drop: 0.1 + added * 0.05, model: ITEM_MODELS[fid] })) break;
            live.set(fid, { id: fid, icon, c: cell.c, r: cell.r });
            if (a && a.idle) world.itemIdle(fid, a.idle);
            if (a && a.light) world.itemLight(fid, true);
            added++;
        }
        return added + ' 件；world.models：' + (world.models ? world.models.ids.join(',') : 'null（?nomodel）');
    }
    const doAct = id => { const a = ITEM_ACTS[id]; if (a && a.tap && world.itemAct(id, a.tap)) return true; world.bounce(id); return false; };
    const acts = {
        '加 20 件擺設': () => addMany(20),
        '互動擺設': () => addActs(),
        '立體擺設': () => addModels(),
        '全部做 tap': () => { for (const id of Object.keys(ITEM_ACTS)) if (live.has(id)) doAct(id); },
        'idle 開關': () => { world.idleOn = !world.idleOn; },
        '佈置模式': () => setMode(state.mode === 'walk' ? 'decorate' : 'walk'),
        '訪客': () => { state.visitor = !state.visitor; world.setFixedActive('visitor', state.visitor); if (state.visitor) world.setFixedIcon('visitor', VISITORS[state.visitorIdx++ % VISITORS.length]); },
        '瓶子': () => { state.bottle = !state.bottle; world.setFixedActive('bottle', state.bottle); },
        '盆栽下一階': () => { state.plantStage = (state.plantStage + 1) % PLANT.length; world.setFixedIcon('plant', PLANT[state.plantStage].icon); world.bounce('plant'); },
        '隨機造型': () => {
            const look = {};
            for (const slot of Object.keys(HERO_LOOKS)) { const keys = Object.keys(HERO_LOOKS[slot]); look[slot] = keys[Math.floor(Math.random() * keys.length)]; }
            world.hero.setLook(look, { spin: true });
            return look;
        },
        '營火火星': () => { if (world.ambient) world.ambient.burst('fire'); else return '（?noambient）'; },
        '放小鳥': () => { if (world.ambient) world.ambient.burst('birds'); },
        '播動作': () => { const name = HERO_ACTIONS[(acts._a = ((acts._a || 0) + 1)) % HERO_ACTIONS.length]; world.hero.play(name); return name; }
    };
    for (const k of Object.keys(acts)) {
        const b = document.createElement('button');
        b.textContent = k;
        b.addEventListener('click', () => { try { acts[k](); } catch (e) { report(e); } refreshButtons(); });
        bar.appendChild(b);
        buttons[k] = b;
    }
    function refreshButtons() {
        buttons['佈置模式'].className = state.mode === 'decorate' ? 'on' : '';
        buttons['訪客'].className = state.visitor ? 'on' : '';
        buttons['瓶子'].className = state.bottle ? 'on' : '';
    }
    function setMode(mode) {
        // 正拖到一半就切模式：放回原本那一格，浮著的放下、標記收掉（world.cancelDrag）
        if (state.drag) {
            const t = live.get(state.drag.id);
            state.drag = null;
            if (t) world.placeItem(t.id, t.c, t.r);
        }
        state.pan = false; world.panEnd();
        world.cancelDrag();
        state.mode = mode;
        state.selected = null;
        walker.stop(); walker.steer(0, 0);
        world.setCameraMode(mode);
        world.wobble(mode === 'decorate');
        if (mode === 'walk') world.marks.decor({});
        refreshButtons();
    }

    // ---------- 手指（全部由 Pixi 接） ----------
    const touch = pixi.stage;
    touch.eventMode = 'static';
    touch.hitArea = pixi.screen;
    const pad = new Graphics().circle(0, 0, STICK).fill({ color: 0xffffff, alpha: 0.25 }).stroke({ color: 0xffffff, width: 3, alpha: 0.7 });
    const knob = new Graphics().circle(0, 0, STICK * 0.4).fill({ color: 0xffffff, alpha: 0.8 });
    pad.visible = knob.visible = false;
    touch.addChild(pad, knob);
    const finger = { id: null, sx: 0, sy: 0, x: 0, y: 0, moved: false };
    const pt = e => ({ x: e.global.x, y: e.global.y });

    function tapWalk(g) {
        const id = world.pick(g, ['item', 'fix', 'hero']);
        state.lastTap = id || 'ground';
        if (id === 'hero') { walker.stop(); world.hero.play('wave'); return; }
        if (id && live.has(id)) {
            const t = live.get(id);
            const at = standFor(map, occ(), { c: t.c, r: t.r }, walker);
            const done = () => { walker.lookAt(t.c + 0.5, t.r + 0.5); doAct(id); world.hero.play('cheer'); };
            if (at) walker.goTo(at, done, at.path); else done();
            return;
        }
        if (id) {
            const p = map.places[id];
            walker.goTo({ c: p.stand[0], r: p.stand[1] }, () => { walker.face(p.face); world.bounce(id); world.hero.play('nod'); });
            return;
        }
        const p = world.pointAt(g);
        if (p) walker.walkToPoint(p);
    }
    function tapDecorate(g) {
        const id = world.pick(g, ['item']);
        if (id) { state.selected = state.selected === id ? null : id; showSelected(); return; }
        if (!state.selected) return;
        const cell = world.cellAt(g), t = live.get(state.selected);
        if (!cell || !t) return;
        const why = whyNot(map, occ(t.id), cell.c, cell.r);
        if (why) { world.shake(t.id); return; }
        t.c = cell.c; t.r = cell.r;
        world.placeItem(t.id, t.c, t.r); world.bounce(t.id);
        state.selected = null; showSelected();
    }
    function showSelected() {
        const t = state.selected && live.get(state.selected);
        world.marks.decor(t ? { focus: { c: t.c, r: t.r }, selected: { c: t.c, r: t.r } } : {});
    }
    function dragTo(g) {
        const d = state.drag, cell = world.cellAt(g);
        if (cell) {
            d.cell = cell;
            d.why = whyNot(map, occ(d.id), cell.c, cell.r);
            world.placeItem(d.id, cell.c, cell.r);
        } else { d.why = 'out'; }
        if (d.why) state.redSeen = true; else state.greenSeen = true;
        world.marks.decor({ focus: d.cell, cell: { c: d.cell.c, r: d.cell.r, ok: !d.why } });
        d.edge = world.edgeOf(g);
    }
    function dragEnd() {
        const d = state.drag, t = live.get(d.id);
        state.drag = null;
        world.liftItem(d.id, 0);
        world.marks.decor({});
        if (d.why) { world.placeItem(t.id, t.c, t.r); world.shake(t.id); return; }
        t.c = d.cell.c; t.r = d.cell.r;
        world.placeItem(t.id, t.c, t.r); world.bounce(t.id);
    }

    touch.on('pointerdown', e => {
        if (finger.id !== null) return;
        const g = pt(e);
        finger.id = e.pointerId; finger.sx = finger.x = g.x; finger.sy = finger.y = g.y; finger.moved = false;
        if (state.mode === 'decorate') {
            const id = world.pick(g, ['item']);
            if (id) {
                const t = live.get(id);
                state.drag = { id, from: { c: t.c, r: t.r }, cell: { c: t.c, r: t.r }, why: '', edge: { x: 0, y: 0 }, at: g };
                state.selected = null;
                world.liftItem(id, 0.6);
            } else { state.pan = world.panStart(g); }
        }
    });
    touch.on('globalpointermove', e => {
        if (e.pointerId !== finger.id) return;
        const g = pt(e);
        finger.x = g.x; finger.y = g.y;
        const dx = g.x - finger.sx, dy = g.y - finger.sy, len = Math.hypot(dx, dy);
        if (!finger.moved && len > SLOP) finger.moved = true;
        if (!finger.moved) return;
        if (state.drag) { state.drag.at = g; dragTo(g); return; }
        if (state.pan) { world.panMove(g); return; }
        if (state.mode !== 'walk') return;
        pad.visible = knob.visible = true;
        pad.position.set(finger.sx, finger.sy);
        const k = Math.min(1, len / STICK);
        knob.position.set(finger.sx + (len ? dx / len * k * STICK : 0), finger.sy + (len ? dy / len * k * STICK : 0));
        if (k < 0.18) walker.steer(0, 0); else walker.steer(dx / len * k, -dy / len * k);
    });
    const lift = e => {
        if (e.pointerId !== finger.id) return;
        const g = pt(e), tapped = !finger.moved;
        finger.id = null;
        pad.visible = knob.visible = false;
        if (state.drag && !live.has(state.drag.id)) state.drag = null;
        if (state.drag) { if (tapped) { world.liftItem(state.drag.id, 0); state.drag = null; state.selected = null; tapDecorate(g); } else dragEnd(); }
        else if (tapped) { if (state.mode === 'decorate') tapDecorate(g); else tapWalk(g); }
        state.pan = false; world.panEnd();
        walker.steer(0, 0);
    };
    touch.on('pointerup', lift);
    touch.on('pointerupoutside', lift);

    // 方向鍵
    const keys = {};
    const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const onKey = down => ev => {
        if (!KEYS[ev.key] || state.mode !== 'walk') return;
        ev.preventDefault();
        keys[ev.key] = down;
        let x = 0, y = 0;
        for (const k of Object.keys(keys)) if (keys[k]) { x += KEYS[k][0]; y += KEYS[k][1]; }
        const d = Math.hypot(x, y);
        walker.steer(d ? x / d : 0, d ? y / d : 0);
    };
    window.addEventListener('keydown', onKey(true));
    window.addEventListener('keyup', onKey(false));

    // ---------- 每一幀 ----------
    const stat = document.getElementById('stat');
    let frames = 0;
    function step(dt, render) {
        if (state.mode === 'walk') {
            const r = walker.step(dt);
            world.hero.set(walker.x, walker.y, walker.angle, r.moved);
            const list = [];
            live.forEach(t => list.push({ id: t.id, x: t.c + 0.5, y: t.r + 0.72, half: 0.5 }));
            for (const id of ['tent', 'sign', 'fire', 'plant', 'ruins', 'bottle', 'visitor']) {
                if ((id === 'bottle' || id === 'visitor') && !state[id]) continue;
                const cl = map.places[id].cells;
                list.push({ id, x: cl[0] + cl[2] / 2, y: cl[1] + cl[3] - 0.12, half: cl[2] / 2 });
            }
            const n = nearest(list, walker, NEAR);
            state.near = n ? n.id : null;
            if (n) world.marks.near(n.x, n.y - 0.3, Math.min(1.5, n.half + 0.2), 0.35); else world.marks.near(null);
        } else {
            world.marks.near(null);
            if (state.drag && (state.drag.edge.x || state.drag.edge.y)) { world.edgeScroll(state.drag.edge.x, state.drag.edge.y, dt); dragTo(state.drag.at); }
        }
        world.frame(dt, { render });
        frames++;
    }
    pixi.ticker.add(t => {
        try { step(Math.min(0.05, t.deltaMS / 1000), true); } catch (e) { report(e); }
        if (frames % 15 === 0) { const i = world.info; stat.textContent = '模式 ' + state.mode + '　擺設 ' + live.size + '　draw calls ' + i.calls + '　三角形 ' + i.triangles + '　webgl2 ' + i.webgl2 + (state.near ? '　靠近 ' + state.near : ''); }
    });

    window.__w = {
        errors, world, walker, map, live, state, acts, occ, setMode, addMany, pixi,
        get frames() { return frames; },
        step,
        /** 自己推時間（無頭瀏覽器裡 rAF 不一定跑）：每 1/60 秒走一步，最後畫一次（3D 和 Pixi 都畫）。 */
        advance(sec) {
            const n = Math.max(1, Math.round(sec * 60));
            for (let i = 0; i < n; i++) step(1 / 60, i === n - 1);
            pixi.renderer.render(pixi.stage);
            return { x: walker.x, y: walker.y, angle: walker.angle };
        }
    };
}
start().catch(report);
