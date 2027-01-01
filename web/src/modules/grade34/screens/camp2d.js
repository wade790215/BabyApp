// 【舊的 2D 營地】網址加 ?camp2d、或 3D 建不起來（沒有 WebGL）時用；新的 3D 營地在 campscreen3d.js，面板和 HUD 的共用版在 camppanels.js（這支還沒改成用它，保持原樣當退路）。
// 探險隊的營地（首頁）：一張比畫面大的格子地圖，隊員上下左右都能走、鏡頭跟著她；過關帶回來的「發現」擺在地上，一件佔一格。
// 平常：按著拖＝搖桿、點空地＝走過去、點一樣東西＝她走到旁邊再互動（擺設冒一句事實；帳篷進更衣室、告示板是今天的事、營火給大人、
// 盆栽、瓶子、訪客、石頭迷宮＝自己出一關；小屋、花圃只看——小屋不進去、花不能種，點了說一句，營地小屋與種花 S10）。按「佈置」：拖擺設＝搬（吸格子，紅的不能放），拖到「背包」上＝收起來，拖空地＝移鏡頭。
// 沒有錢、沒有商店：拿到什麼只看第一次過了哪一關（finds.js），每天的事不給東西（daily.js）。
// 地圖在 campmap.js、規則在 campgrid.js（純函式）、地面和佈景怎麼畫在 campground.js。位置存在 Save 的 world.camp（yard 裡的比例，見 campgrid 的 spotOfCell）。
// 規格 docs/specs/2026-12-24-格子營地.md（舊的一張圖的營地：docs/specs/2026-12-24-探險隊營地與學習動機.md）。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { Graphics } from '../../../../vendor/pixi.min.mjs';
import { VoiceService } from '../../../core/audio.js';
import { campSfx } from '../campsfx.js';       // 放下擺設的音效（2026-12-29）
import { T, background, button, sheet, shake } from '../theme.js';
import { Save } from '../save.js';
import { Daily } from '../daily.js';
import { findById, ownedFinds, ownedDeco, STARTER_CELLS, factVisible, diary } from '../finds.js';
import { decorateHint, bagHint, greetings, starterNote, starterAlso, starterWhere, welcomeExtra, evictNote, FIXED_HINT, HUT_ALL_FULL, HUT_2D, GARDEN_2D, hutKeepsNote } from '../camphints.js';
import { ITEM_PLAYS } from '../itemacts.js';
import { planStarters } from '../starterplan.js';
import { planEvictions } from '../hutplan.js';
import { bedLayout, plantsOf, FLOWERS, flowerById } from '../garden.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap, GROUND_MAX, isBlocked, placeable, spotOfCell, nearestFree, nearestWalk, resolveItems, whyNot, findPath, smoothPath, standFor, slide, footBlocked, facingOf, clampCamera } from '../campgrid.js';
import { createGround, propNode } from './campground.js';
import { paintedNode } from '../avatar/painted.js';
import { myLook } from '../avatar/mylook.js';
import { iconNode } from '../avatar/itemart.js';

const ITEM_BOX = 120;        // 擺設的框（點得到的範圍）；圖佔框的 ITEM_FILL
const ITEM_FILL = 0.74;
const ITEM_FOOT = 0.72;      // 擺設站在格子裡多下面（0＝上緣、1＝下緣）
const FRESH_MAX = 6;         // 一次最多幾樣新的落在地上，再多的先進背包
const FRESH_FROM = [12, 9];  // 新帶回來的從哪一格往外找空位（帳篷前面）
const HERO_SIZE = [150, 210];
const STICK_RADIUS = 95;     // 搖桿的半徑（畫面座標）
const STICK_DEAD = 0.18;     // 推不到這麼多不算
const STEER_DEPTH = 0.8;     // 往前往後走比左右慢一點（地面是斜著看的）
const WALK_SPEED = 380;      // 單位／秒
const NEAR = 1.45;           // 離多近（格）東西會亮起來
const CAM_LEAD = 40;         // 鏡頭往她走的方向多看一點
const CAM_EASE = 6;
const DRAG_LIFT = 60;        // 拖的時候圖浮在手指上方多高
const EDGE_SCROLL = 0.12;    // 佈置時拖到離畫面邊多近，鏡頭自己捲
const BAG_PAGE = 8;
const WHY = { full: '那一格已經有東西了。', ground: '那裡不能放東西。', path: '放在那裡會把路擋住。', out: '那裡太遠了，放不到。' };
const GREETINGS_N = 6;       // 點隊員輪流念的話有幾句（句子在 camphints.js 的 greetings，看地上和背包有沒有東西）

const shuffled = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
const K = (c, r) => c + ',' + r;
const canPlay = id => !!ITEM_PLAYS[id];       // 可以彈的樂器（camphints.js 的 plays）

export function create(parent, nav) {
    const screen = ui.screen('G34Camp', parent);
    background(screen, 0x9ED37F);
    const map = parseMap(CAMP_MAP), TW = map.tile.w, TH = map.tile.h;
    const stage = ui.stretch(ui.child('Stage', screen));
    // World：左上角是地圖的 (0, 0)，往右往下；鏡頭＝把它整個移開
    const world = ui.child('World', stage);
    world.setAnchors(0, 0, 0, 0); world.setPivot(0, 1); world.setSizeDelta(map.w, map.h);
    const ground = createGround(ui, world, map);
    const marksNode = ui.child('Marks', world);
    marksNode.setAnchors(0, 0, 0, 0); marksNode.setPivot(0, 1); marksNode.setSizeDelta(map.w, map.h); marksNode.setPos(0, map.h);
    const marks = new Graphics();
    marksNode.addChild(marks);
    const field = ui.child('Things', world);      // 照腳底排前後的那一層
    field.setAnchors(0, 0, 0, 0); field.setPivot(0, 0); field.setSizeDelta(map.w, map.h); field.setPos(0, 0);

    let mode = 'walk';          // 'walk' | 'decorate'
    let selected = null;        // 佈置時點起來的那一件
    let drag = null;            // 佈置時正在拖的 { t, from, cell, why }
    let pan = null;             // 佈置時拖空地移鏡頭
    let near = null;            // 現在亮著的那一樣
    const cam = { x: 0, y: 0 };
    const view = () => ({ w: stage._w || 1600, h: stage._h || 900 });

    // ----- 地圖上的每一樣東西：{ id, kind: 'prop'|'fix'|'item'|'hero', x, y（格子單位，腳底）, node, size } -----
    const things = [];
    function put(t) { t.node.setPos(t.x * TW, map.h - t.y * TH); }
    function addThing(t) {
        t.node.setAnchors(0, 0, 0, 0);
        t.node.setPivot(0.5, 0);
        t.node.setSizeDelta(t.size[0], t.size[1]);
        things.push(t);
        put(t);
        return t;
    }
    function dropThing(t) {
        const i = things.indexOf(t);
        if (i >= 0) things.splice(i, 1);
        if (near === t) near = null;
        if (selected === t) selected = null;
        t.node.remove();
    }
    const byDepth = (a, b) => a.y - b.y || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    let heroSlot = -1;
    function resortAll() {
        things.slice().sort(byDepth).forEach((t, i) => { t.node.setSiblingIndex(i); if (t === hero) heroSlot = i; });
    }
    const bounce = node => node.start(function* () {
        let t = 0;
        while (t < 0.3) { t += rt.time.dt; const p = t / 0.3; node.setScale(1 + Math.sin(p * Math.PI) * 0.14); yield; }
        node.setScale(1);
    });
    /** 現在佔著格子的：擺設，和出現了的瓶子、訪客。without＝不算這一件（正在拖的）。 */
    function occ(without) {
        const o = {};
        for (const t of things) {
            if (t.kind === 'item' && t !== without) o[K(t.c, t.r)] = t.id;
            else if (t.kind === 'fix' && t.place.optional && t.node.active) { const cl = t.place.cells; o[K(cl[0], cl[1])] = '@' + t.id; }
        }
        return o;
    }
    const pointAt = global => {
        const p = world.fromWorld(global), r = world.rect;
        return { x: (p.x - r.xMin) / TW, y: (map.h - (p.y - r.yMin)) / TH };
    };
    /** 手指下面最前面的那一樣（樹和石頭不算）。 */
    function pickAt(global, kind) {
        const list = things.filter(t => t.kind !== 'prop' && t.node.active && (!kind || t.kind === kind)).sort(byDepth);
        for (let i = list.length - 1; i >= 0; i--) if (list[i].node.containsWorld(global)) return list[i];
        return null;
    }

    for (const p of map.props) {
        const node = propNode(ui, 'Prop_' + p.c + '_' + p.r, field, p.kind, p.variant);
        addThing({ id: 'prop_' + p.c + '_' + p.r, kind: 'prop', x: p.c + 0.5, y: p.r + 0.9, c: p.c, r: p.r, size: node.hitSize, node });
    }

    // ----- 隊員 -----
    const hero = addThing({ id: 'hero', kind: 'hero', x: map.home.c + 0.5, y: map.home.r + 0.5, size: HERO_SIZE, node: paintedNode(ui, 'Hero', field, myLook()) });
    Object.assign(hero, { path: null, then: null, walking: false, facing: 'down' });
    const avatar = hero.node.avatar;
    let greeting = -1;
    let fixedTaps = 0;      // 佈置時點到固定物（給了回饋）的次數，除錯用
    function greet() {
        greeting = (greeting + 1) % GREETINGS_N;
        face('down');
        avatar.play('cheer');
        VoiceService.playBloop(1.3);
        say({ text: greetings(items().length, bagged().length)[greeting], seconds: 5 });
    }
    function face(dir) {
        if (hero.facing === dir) return;
        hero.facing = dir;
        if (avatar.setFacing) avatar.setFacing(dir);
    }
    function setWalking(on) {
        if (hero.walking === on) return;
        hero.walking = on;
        avatar.play(on ? 'walk' : 'idle');
    }
    function stopWalk() { hero.path = null; hero.then = null; setWalking(false); }
    /** 走到某一格（繞過擋路的）；到了叫 then。走不到就原地叫 then。ready＝已經算好的路。 */
    function goTo(cell, then, ready) {
        const o = occ();
        let soft = null, path = ready || findPath(map, o, hero, cell);
        if (!path) { soft = { soft: true }; path = findPath(map, o, hero, cell, soft); }
        if (!path) { stopWalk(); if (then) then(); return false; }
        hero.path = smoothPath(map, o, hero, path, soft || (footBlocked(map, o, hero.x, hero.y) ? { soft: true } : null));
        hero.then = then || null;
        return true;
    }
    function walkToPoint(pt) {
        let cell = { c: Math.max(0, Math.min(map.cols - 1, Math.floor(pt.x))), r: Math.max(0, Math.min(map.rows - 1, Math.floor(pt.y))) };
        if (isBlocked(map, cell.c, cell.r, occ())) cell = nearestWalk(map, occ(), cell.c, cell.r);
        if (cell) goTo(cell);
    }
    const lookAt = t => face(facingOf((t.x - hero.x) * TW, (t.y - 0.3 - hero.y) * TH, hero.facing));

    // 搖桿和鍵盤
    const steer = { x: 0, y: 0, keys: {}, stick: null };
    const anySheetOpen = () => bagSheet.open || askSheet.open || todaySheet.open || fireSheet.open;
    function steerBy(x, y) {      // x 往右為正、y 往畫面上方為正，長度 0～1
        steer.x = x; steer.y = y;
        if ((x || y) && hero.path) { hero.path = null; hero.then = null; }
    }
    const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };
    const keyDir = () => {
        let x = 0, y = 0;
        for (const k in steer.keys) if (steer.keys[k]) { x += KEYS[k][0]; y += KEYS[k][1]; }
        const d = Math.hypot(x, y);
        steerBy(d ? x / d : 0, d ? y / d : 0);
    };
    const onKey = down => ev => {
        const k = ev.key && ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
        if (!screen.activeInHierarchy || anySheetOpen()) return;
        if (down && (k === ' ' || k === 'Enter') && near && mode === 'walk') { ev.preventDefault(); tapThing(near); return; }
        if (!KEYS[k] || mode !== 'walk') return;
        if (down) ev.preventDefault();
        steer.keys[k] = down;
        keyDir();
    };
    window.addEventListener('keydown', onKey(true));
    window.addEventListener('keyup', onKey(false));

    function applyCamera() {
        const v = view(), c = clampCamera(cam.x, cam.y, v.w, v.h, map.w, map.h);
        cam.x = c.x; cam.y = c.y;
        world.setPos(v.w / 2 - cam.x, v.h / 2 + cam.y);
    }
    let camHold = false;        // 除錯 game.lookAt：鏡頭停在給的那一點、不跟著隊員（setMode／open 會放掉）
    function followHero(dt, snap) {
        if (camHold) return;
        const lead = hero.walking ? CAM_LEAD : 0;
        const tx = hero.x * TW + (hero.facing === 'left' ? -lead : hero.facing === 'right' ? lead : 0);
        const ty = hero.y * TH - 70 + (hero.facing === 'up' ? -lead : hero.facing === 'down' ? lead : 0);
        const k = snap ? 1 : 1 - Math.exp(-dt * CAM_EASE);
        cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    }
    function drawMarks() {
        marks.clear();
        if (mode === 'decorate') {
            const focus = drag ? drag.cell : selected ? { c: selected.c, r: selected.r } : null;
            if (focus) {
                for (let r = focus.r - 2; r <= focus.r + 3; r++) marks.moveTo((focus.c - 2) * TW, r * TH).lineTo((focus.c + 3) * TW, r * TH);
                for (let c = focus.c - 2; c <= focus.c + 3; c++) marks.moveTo(c * TW, (focus.r - 2) * TH).lineTo(c * TW, (focus.r + 3) * TH);
                marks.stroke({ color: 0xffffff, width: 2, alpha: 0.3 });
            }
            if (drag) marks.roundRect(drag.cell.c * TW + 5, drag.cell.r * TH + 5, TW - 10, TH - 10, 16).fill({ color: drag.why ? 0xff6b5e : 0x58d8a5, alpha: 0.6 });
            if (selected && !drag) marks.ellipse((selected.c + 0.5) * TW, (selected.r + ITEM_FOOT) * TH, 58, 24).stroke({ color: 0xffd166, width: 6, alpha: 0.95 });
        } else if (near) {
            const pulse = 0.55 + Math.sin(rt.time.now * 4) * 0.25;
            marks.ellipse(near.x * TW, near.y * TH - 4, Math.min(150, near.size[0] * 0.5), Math.min(50, near.size[0] * 0.2)).stroke({ color: 0xffd166, width: 6, alpha: pulse });
        }
    }
    function findNear() {
        let best = null, bd = NEAR;
        for (const t of things) {
            if ((t.kind !== 'item' && t.kind !== 'fix') || !t.node.active) continue;
            const half = t.kind === 'fix' ? t.place.cells[2] / 2 : 0.5;
            const d = Math.hypot(Math.max(0, Math.abs(t.x - hero.x) - half + 0.5), (t.y - 0.4 - hero.y) * 1.15);
            if (d < bd) { bd = d; best = t; }
        }
        return best;
    }
    function showNear(t) {
        near = t;
        chip.setActive(!!t && mode === 'walk');
        if (!t) return;
        chipText.setText('點一下：' + (t.kind === 'item' ? t.find.name : t.id === 'visitor' && Daily.visitor() ? Daily.visitor().who.name : t.place.label));
    }

    hero.node.onUpdate(dt => {
        let moved = false;
        if (mode === 'walk') {
            if (steer.x || steer.y) {
                hush();
                const vx = steer.x * WALK_SPEED, vy = -steer.y * WALK_SPEED * STEER_DEPTH;
                const next = slide(map, occ(), hero, vx * dt / TW, vy * dt / TH);
                moved = next.x !== hero.x || next.y !== hero.y;
                hero.x = next.x; hero.y = next.y;
                face(facingOf(vx, vy, hero.facing));
                setWalking(true);
            } else if (hero.path && hero.path.length) {
                if (hero.then && anySheetOpen()) hero.then = null;       // 走到一半開了面板：照樣走完，但到了不做那件事（跟 3D 一樣）
                const to = hero.path[0], dx = (to.x - hero.x) * TW, dy = (to.y - hero.y) * TH, d = Math.hypot(dx, dy), step = WALK_SPEED * dt;
                setWalking(true);
                if (d <= step || d < 1) {
                    hero.x = to.x; hero.y = to.y;
                    hero.path.shift();
                    if (!hero.path.length) { const then = hero.then; stopWalk(); if (then) then(); }
                } else {
                    hero.x += dx / d * step / TW; hero.y += dy / d * step / TH;
                    face(facingOf(dx, dy, hero.facing));
                }
                moved = true;
            } else if (hero.walking) stopWalk();
            followHero(dt);
        } else if (drag && drag.edge) {
            cam.x += drag.edge.x * 700 * dt; cam.y += drag.edge.y * 700 * dt;
        }
        if (moved) {
            put(hero);
            let slot = 0;
            for (const t of things) if (t !== hero && byDepth(t, hero) < 0) slot++;
            if (slot !== heroSlot) resortAll();
        }
        applyCamera();
        ground.update(cam, view(), 1);
        // 擋住她的樹、帳篷變透明
        const bodyY = hero.y * TH - 90;
        for (const t of things) {
            if (!t.node.fade) continue;
            const hides = t.y > hero.y && Math.abs(t.x - hero.x) * TW < t.size[0] * 0.5 + 20 && bodyY > t.y * TH - t.size[1] && bodyY < t.y * TH;
            t.node.fade(hides ? 0.45 : 1);
        }
        const n = mode === 'walk' ? findNear() : null;
        if (n !== near) showNear(n);
        chip.setActive(!!near && mode === 'walk' && !anySheetOpen());
        drawMarks();
    });

    // ----- 手指：一層蓋滿畫面的節點接所有的點和拖（地圖上的東西不各自接） -----
    // 靠近一樣東西時，畫面下面中間寫它的名字（放在地圖上會蓋到隊員）
    const chip = ui.rounded('NearChip', screen, T.bg, 0.86, 24);
    ui.anchor(chip, [0.36, 0.025], [0.64, 0.095]);
    const chipText = ui.text('Text', chip, '', 30, T.yellow, { bestFit: [14, 30] });
    ui.inset(chipText, 6);
    chip.setActive(false);
    const touch = ui.stretch(ui.child('Touch', screen));      // 排在字牌前面，字牌才不會擋到手指
    const pad = ui.circle('Stick', screen, 0xFFFFFF, 0.22);
    pad.setAnchors(0, 0, 0, 0); pad.setPivot(0.5, 0.5); pad.setSizeDelta(STICK_RADIUS * 2, STICK_RADIUS * 2);
    const knob = ui.circle('Knob', pad, 0xFFFFFF, 0.7);
    knob.setAnchors(0.5, 0.5, 0.5, 0.5); knob.setPivot(0.5, 0.5); knob.setSizeDelta(STICK_RADIUS * 0.8, STICK_RADIUS * 0.8);
    pad.setActive(false);
    const pxScale = global => {      // 螢幕 1 像素＝畫面座標幾個單位
        const p = screen.fromWorld(global), a = screen.fromWorld({ x: global.x + 100, y: global.y });
        return Math.abs(a.x - p.x) / 100 || 1;
    };
    function stickEnd() { steer.stick = null; pad.setActive(false); if (!Object.keys(steer.keys).some(k => steer.keys[k])) steerBy(0, 0); }
    window.addEventListener('blur', () => { steer.keys = {}; stickEnd(); steerBy(0, 0); });
    function tapThing(t) {
        if (t.kind === 'hero') { greet(); return; }
        VoiceService.playTap();
        if (t.kind === 'item') tellItem(t);
        else goPlace(t.id);
    }
    function dragTo(e) {
        const pt = pointAt(e.global), t = drag.t;
        const cell = { c: Math.max(0, Math.min(map.cols - 1, Math.floor(pt.x))), r: Math.max(0, Math.min(map.rows - 1, Math.floor(pt.y))) };
        drag.cell = cell;
        drag.why = whyNot(map, occ(t), cell.c, cell.r);
        t.x = cell.c + 0.5; t.y = cell.r + ITEM_FOOT;
        put(t);
        const over = bagButton.containsWorld(e.global);
        drag.overBag = over;
        bagButton.setFace(over ? T.yellow : T.panel, over ? T.dark : T.ink);
        const p = screen.fromWorld(e.global), r = screen.rect, u = (p.x - r.xMin) / r.width, v = (p.y - r.yMin) / r.height;
        drag.edge = { x: u < EDGE_SCROLL ? -1 : u > 1 - EDGE_SCROLL ? 1 : 0, y: v < EDGE_SCROLL ? 1 : v > 1 - EDGE_SCROLL && !over ? -1 : 0 };
    }
    function dragEnd() {
        const d = drag, t = d.t;
        drag = null;
        t.node.setLift(0);
        bagButton.setFace(T.panel, T.ink);
        if (d.overBag) { stow(t); return; }
        if (d.why) {
            t.c = d.from.c; t.r = d.from.r; t.x = t.c + 0.5; t.y = t.r + ITEM_FOOT;
            put(t); resortAll(); shake(t.node);
            VoiceService.playBloop(0.7);
            say({ text: WHY[d.why], seconds: 4 });
            return;
        }
        settle(t, d.cell);
    }
    ui.draggable(touch, {
        onTap: e => {
            const pt = pointAt(e.global);
            if (mode === 'decorate') {
                const t = pickAt(e.global, 'item');
                if (t) { selected = selected === t ? null : t; VoiceService.playTap(); return; }
                if (selected) {
                    // 點在帳篷、告示板這些固定物上：不搬（點到的格子會是它後面的地面）。那件晃一下、維持選取
                    if (pickAt(e.global, 'fix')) { shake(selected.node); VoiceService.playBloop(0.7); say({ text: WHY.ground, seconds: 4 }); return; }
                    moveItem(selected, Math.floor(pt.x), Math.floor(pt.y));
                    return;
                }
                // 點（不是拖）帳篷、告示板這些固定物：它晃一下、說不能搬。拖它還是移鏡頭（onBegin 的 pan）
                const f = pickAt(e.global, 'fix');
                if (f) { bounce(f.node); VoiceService.playBloop(0.7); say({ text: FIXED_HINT, seconds: 4 }); fixedTaps++; }
                return;
            }
            const t = pickAt(e.global);
            hush();
            if (t) tapThing(t); else walkToPoint(pt);
        },
        onBegin: e => {
            if (mode === 'decorate') {
                const t = pickAt(e.global, 'item');
                if (t) { drag = { t, from: { c: t.c, r: t.r }, cell: { c: t.c, r: t.r }, why: '' }; selected = null; t.node.setLift(DRAG_LIFT); hush(); VoiceService.playTap(); t.node.setSiblingIndex(things.length); }
                else pan = { x: e.global.x, y: e.global.y, cx: cam.x, cy: cam.y, k: pxScale(e.global) };
                return;
            }
            const p = screen.fromWorld(e.global), r = screen.rect, scale = pxScale(e.global);
            steer.stick = { x: e.global.x, y: e.global.y, r: STICK_RADIUS / scale, scale: 1 / scale };
            pad.setPos(p.x - r.xMin, p.y - r.yMin);
            knob.setPos(0, 0);
            pad.setActive(true);
        },
        onDrag: e => {
            if (drag) { dragTo(e); return; }
            if (pan) { cam.x = pan.cx - (e.global.x - pan.x) * pan.k; cam.y = pan.cy - (e.global.y - pan.y) * pan.k; return; }
            if (!steer.stick) return;
            const dx = e.global.x - steer.stick.x, dy = e.global.y - steer.stick.y, d = Math.hypot(dx, dy);
            const reach = Math.min(d, steer.stick.r), k = d > 0 ? reach / d : 0;
            knob.setPos(dx * k / steer.stick.scale, -dy * k / steer.stick.scale);
            if (d < steer.stick.r * STICK_DEAD) steerBy(0, 0);
            else steerBy(dx / d * reach / steer.stick.r, -dy / d * reach / steer.stick.r);
        },
        onEnd: () => { if (drag) dragEnd(); pan = null; stickEnd(); },
        onCancel: () => { if (drag) { drag.why = drag.why || 'out'; drag.overBag = false; dragEnd(); } pan = null; stickEnd(); }
    });

    // ----- 講話的泡泡（畫面上面中間） -----
    const bubble = ui.rounded('Bubble', screen, T.bg, 0.93, 34);
    ui.anchor(bubble, [0.2, 0.635], [0.8, 0.855]);
    ui.addShadow(bubble, 6);
    bubble.setRaycast(true);
    const bubbleTitle = ui.text('Title', bubble, '', 38, T.yellow, { bestFit: [16, 38], align: 'left' });
    ui.anchor(bubbleTitle, [0.04, 0.68], [0.7, 0.96]);
    const bubbleText = ui.text('Text', bubble, '', 34, T.ink, { bestFit: [15, 34], wrap: true, align: 'left' });
    ui.anchor(bubbleText, [0.04, 0.06], [0.96, 0.7]);
    const bubbleAction = button('Action', bubble, '', T.yellow, { fontSize: 28, radius: 18 });
    ui.anchor(bubbleAction, [0.72, 0.7], [0.97, 0.95]);
    let bubbleTimer = null, bubbleFn = null, lastSay = null;
    bubbleAction.onPress(() => { const fn = bubbleFn; hush(); if (fn) fn(); });
    bubble.onTap(() => hush());
    function say(options) {
        lastSay = options;
        bubbleTitle.setText(options.title || '');
        bubbleText.setText(options.text || '');
        ui.anchor(bubbleText, [0.04, 0.06], [0.96, options.title || options.action ? 0.7 : 0.94]);
        bubbleAction.setActive(!!options.action);
        if (options.action) bubbleAction.setCaption(options.action.caption);
        bubbleFn = options.action ? options.action.fn : null;
        // 佈置時泡泡不擋手指（它蓋在帳篷上，點下去要照樣給固定物回饋、拖擺設拖畫面也不能被泡泡吃掉）；有按鈕的泡泡和平常照舊
        bubble.setInteractable(!(mode === 'decorate' && !options.action));
        bubble.setActive(true);
        if (bubbleTimer) screen.stop(bubbleTimer);
        bubbleTimer = screen.start(function* () { yield options.seconds || 9; bubble.setActive(false); });
    }
    function hush() {
        if (bubbleTimer) screen.stop(bubbleTimer);
        bubbleTimer = null;
        bubble.setActive(false);
    }
    bubble.setActive(false);

    // ----- 右上的鈕 -----
    const titleBar = ui.rounded('TitleBar', screen, T.bg, 0.86, 30);
    ui.anchor(titleBar, [0.02, 0.875], [0.27, 0.975]);
    const titleText = ui.text('Title', titleBar, '探險隊營地', 44, T.ink, { bestFit: [18, 44] });
    ui.inset(titleText, 8);
    const go = button('Go', screen, '出發 ›', T.yellow, { fontSize: 42 });
    ui.anchor(go, [0.8, 0.87], [0.975, 0.975]);
    go.onPress(() => { VoiceService.playPage(); nav.show('hub'); });
    const bookButton = button('Book', screen, '圖鑑', T.panel, { fontSize: 38, textColor: T.ink });
    ui.anchor(bookButton, [0.64, 0.87], [0.785, 0.975]);
    bookButton.onPress(() => { VoiceService.playPage(); nav.show('book'); });
    const bookDot = ui.circle('Dot', bookButton, T.yellow);
    ui.place(bookDot, [1, 1], [1, 1], [-10, -10], [26, 26]);
    const bagButton = button('Bag', screen, '背包', T.panel, { fontSize: 38, textColor: T.ink });
    ui.anchor(bagButton, [0.48, 0.87], [0.625, 0.975]);
    bagButton.onPress(() => openBag());
    const decoButton = button('Decorate', screen, '佈置', T.panel, { fontSize: 38, textColor: T.ink });
    ui.anchor(decoButton, [0.32, 0.87], [0.465, 0.975]);
    decoButton.onPress(() => { VoiceService.playPage(); setMode(mode === 'decorate' ? 'walk' : 'decorate'); });


    function setMode(next) {
        mode = next;
        const on = mode === 'decorate';
        selected = null; drag = null; pan = null; camHold = false;
        stopWalk(); stickEnd(); steer.keys = {}; steerBy(0, 0);
        hush();
        decoButton.setCaption(on ? '完成 ✓' : '佈置');
        decoButton.setFace(on ? T.yellow : T.panel, on ? T.dark : T.ink);
        go.setActive(!on); bookButton.setActive(!on);
        titleText.setText(on ? '佈置中' : '探險隊營地');
        chip.setActive(false);
        if (on) say({ text: decorateHint(items().length, bagged().length), seconds: 8 });
    }

    // ----- 擺設 -----
    const itemOf = id => things.find(t => t.kind === 'item' && t.id === id) || null;
    const items = () => things.filter(t => t.kind === 'item');
    // 彈完樂器回來要站回原地：開演奏畫面之前記下那一件在哪、隊員站哪（只在記憶體）；「‹ 返回」帶 { from: id } 回來，對得上才用（跟 campscreen3d.js 一樣）
    let playedAt = null;
    /** 回營地時（syncItems 之後）站回樂器旁邊；那一件不在原處、站的地方被擋住就回 false（照舊在家門口）。 */
    function backToInstrument(from) {
        const p = playedAt, t = p && from === p.id ? itemOf(p.id) : null;
        playedAt = null;
        if (!t || t.c !== p.c || t.r !== p.r || footBlocked(map, occ(), p.x, p.y)) return false;
        hero.x = p.x; hero.y = p.y;
        face(p.facing);
        put(hero);
        return true;
    }
    function tellItem(t) {
        const find = t.find, shown = factVisible(find, Daily.draft);
        const at = standFor(map, occ(), { c: t.c, r: t.r }, hero);
        const arrived = () => {
            lookAt(t);
            const play = ITEM_PLAYS[t.id];
            if (play) {         // 營地樂器 S5：可以彈的，直接開演奏畫面（不冒常識那一句）
                bounce(t.node);
                VoiceService.playPage();
                if (!find.starter) { Save.markSeen(find.id); refreshDot(); }       // 過關帶回來的那一件照樣算「看過」，圖鑑的紅點才會消
                playedAt = { id: t.id, c: t.c, r: t.r, x: hero.x, y: hero.y, facing: hero.facing };
                nav.show(play, { from: t.id });
                return;
            }
            bounce(t.node);
            VoiceService.playBloop(1.1);
            if (find.starter) { say({ title: find.name, text: find.fact, seconds: 10 }); return; }       // 基本擺設不在圖鑑裡：沒有「看過」、沒有圖鑑的鈕
            Save.markSeen(find.id);
            refreshDot();
            say({ title: find.name, text: shown ? find.fact : '（這一樣的小知識，等大人看過就會出現。）', action: { caption: '看圖鑑 ›', fn: () => nav.show('book', { find: find.id }) }, seconds: 12 });
        };
        if (at) goTo(at, arrived, at.path); else arrived();
    }
    function addItem(find, cell, fresh, fromBag) {
        const node = iconNode(ui, 'Item_' + find.id, field, find.icon, { fill: ITEM_FILL, resolution: 1 });
        const t = addThing({ id: find.id, kind: 'item', find, c: cell.c, r: cell.r, x: cell.c + 0.5, y: cell.r + ITEM_FOOT, size: [ITEM_BOX, ITEM_BOX], node });
        const phase = cell.c * 1.7 + cell.r;
        node.onUpdate(() => { node.glyph.rotation = mode === 'decorate' && (!drag || drag.t !== t) ? Math.sin(rt.time.now * 5 + phase) * 0.05 : 0; });
        if (fresh) {
            // 新帶回來的：從上面落下來一次
            node.start(function* () {
                let y = 620, speed = 0;
                node.setLift(y);
                yield 0.25 + (fresh - 1) * 0.18;
                while (y > 0) { speed += 2600 * rt.time.dt; y = Math.max(0, y - speed * rt.time.dt); node.setLift(y); yield; }
                if (fromBag) campSfx('place', 0.9); else VoiceService.playBloop(0.9);
                bounce(node);
            });
        }
        return t;
    }
    function settle(t, cell) {
        t.c = cell.c; t.r = cell.r; t.x = cell.c + 0.5; t.y = cell.r + ITEM_FOOT;
        put(t); resortAll();
        bounce(t.node);
        campSfx('place', 0.8);
        const spot = spotOfCell(map, cell.c, cell.r);
        Save.placeItem(t.id, spot.u, spot.v);
    }
    /** 把一件搬到某一格（佈置模式點兩下、除錯都走這裡）。回 { ok, why }。 */
    function moveItem(t, c, r) {
        const why = c === t.c && r === t.r ? '' : whyNot(map, occ(t), c, r);
        if (why) { shake(t.node); VoiceService.playBloop(0.7); say({ text: WHY[why], seconds: 4 }); return { ok: false, why }; }
        settle(t, { c, r });
        return { ok: true, why: '' };
    }
    function stow(t) {
        Save.bagItem(t.id);
        dropThing(t);
        VoiceService.playPage();
        refreshBag();
        say({ text: '「' + t.find.name + '」收進背包了。想拿出來就按「背包」。', seconds: 5 });
    }
    /** 地上加小屋裡一共擺了幾件（營地小屋與種花 S1：GROUND_MAX 80 件的上限算的是這個，照存檔數、只數擁有的擺設）。owned 不給就自己算。 */
    function placedNow(owned) {
        return Save.placedCount((owned || ownedDeco((g, l) => Save.stars(g, l))).map(f => f.id));
    }
    /** 只有出現了的瓶子、訪客（'@' 開頭）的佔格：算「放了會不會把路堵住」時，加上地上的擺設一起看。 */
    function fixedOcc() {
        const o = occ(), out = {};
        for (const k of Object.keys(o)) if (String(o[k]).charAt(0) === '@') out[k] = o[k];
        return out;
    }
    /** 最近一次開營地搬了哪些（除錯 game.evicted）：[{ id, to: { u, v } | 'bag' }]。跟 3D 的 campscreen3d.js 同一套。 */
    let evicted = [];
    function runEvictions(owned) {
        const spots = {};
        for (const f of owned) { const s = Save.spot(f.id); if (s) spots[f.id] = s; }
        const moves = planEvictions(map, spots, fixedOcc());      // 只算出現了的瓶子、訪客；地上的擺設照存檔算
        for (const m of moves) { if (m.to === 'bag') Save.bagItem(m.id); else Save.placeItem(m.id, m.to.u, m.to.v); }
        return moves;
    }
    /** 照存檔把地上的擺設排好：每件站哪一格用 resolveItems 算（撞到的會挪開）；新拿到的放在帳篷前面的空格（地上滿了就進背包）。回這次新放的。 */
    function syncItems() {
        const owned = ownedDeco((g, l) => Save.stars(g, l));
        const ownedIds = {};
        for (const f of owned) ownedIds[f.id] = true;
        evicted = runEvictions(owned);      // 營地小屋與種花 S1：被小屋、花圃佔掉格子的先搬走（每次開營地都跑）
        const once = {};
        for (const t of items()) {
            if (!ownedIds[t.id] || Save.where(t.id) !== 'ground' || once[t.id]) dropThing(t);
            once[t.id] = true;
        }
        const entries = [];
        for (const f of owned) { const s = Save.spot(f.id); if (Save.where(f.id) === 'ground') entries.push({ id: f.id, u: s.u, v: s.v, at: s.at, auto: !!f.starter && !(s.at > 0) }); }
        const solved = resolveItems(map, entries), taken = solved.taken;
        const fresh = [], starters = [], starterBagged = [];
        let stowed = 0, count = placedNow(owned);      // 80 件的上限算地上＋小屋裡（存檔裡的件數；planEvictions 已經寫回去了）
        fresh.evicted = evicted;
        // 基本擺設（新存檔送的，舊存檔第一次進來也補）：還沒有位置的，擺到帳篷前面約定的格子；放不下進背包。不算「帶回來的」，不落下、不 announce。
        // 怎麼挑格子在 starterplan.js（純函式，2D 共用）；寫進存檔時帶 auto（時間記 0，輸給任何一台上人動過的安排）。
        const plan = planStarters(map, { starters: owned, hasSpot: id => !!Save.spot(id), occ: Object.assign({}, occ(), taken), count, cells: STARTER_CELLS, fallback: FRESH_FROM });
        for (const p of plan.placed) {
            taken[K(p.cell.c, p.cell.r)] = p.find.id;
            Save.placeItem(p.find.id, p.u, p.v, { auto: true });
            count++;
            starters.push(p.find);
            entries.push({ id: p.find.id, u: p.u, v: p.v, at: 0, auto: true });
            solved.cells[p.find.id] = p.cell;
        }
        for (const find of plan.bagged) { Save.bagItem(find.id, { auto: true }); starterBagged.push(find); }
        for (const find of owned) {
            if (find.starter || Save.spot(find.id)) continue;
            const reach = Object.assign(fixedOcc(), taken);      // S1 修正 2：新帶回來的也不放在會把站位圍死的格子（以前只看空不空）
            const cell = count < GROUND_MAX && fresh.length < FRESH_MAX ? nearestFree(map, FRESH_FROM[0], FRESH_FROM[1], null, (c, r) => !whyNot(map, reach, c, r)) : null;
            if (!cell) { Save.bagItem(find.id); stowed++; continue; }
            taken[K(cell.c, cell.r)] = find.id;
            const spot = spotOfCell(map, cell.c, cell.r);
            Save.placeItem(find.id, spot.u, spot.v);
            count++;
            fresh.push(find);
            addItem(find, cell, fresh.length);
        }
        for (const e of entries) {
            const cell = solved.cells[e.id], had = itemOf(e.id);
            if (!cell) { if (had) dropThing(had); continue; }
            if (!had) addItem(findById(e.id), cell, 0);
            else if (!drag || drag.t !== had) { had.c = cell.c; had.r = cell.r; had.x = cell.c + 0.5; had.y = cell.r + ITEM_FOOT; put(had); }
        }
        resortAll();
        fresh.stowed = stowed;
        fresh.starters = starters; fresh.starterBagged = starterBagged;
        fresh.starterWhere = starterWhere(plan.placed);
        return fresh;
    }
    const refreshDot = () => bookDot.setActive(ownedFinds((g, l) => Save.stars(g, l)).some(f => !Save.seen(f.id)));

    // ----- 背包 -----
    const bagSheet = sheet(screen, 'BagSheet', [0.16, 0.2], [0.84, 0.82]);
    const bagTitle = ui.text('Title', bagSheet.panel, '背包', 44, T.ink, { bestFit: [18, 44], align: 'left' });
    ui.anchor(bagTitle, [0.05, 0.82], [0.8, 0.96]);
    const bagGrid = ui.child('Grid', bagSheet.panel);
    ui.anchor(bagGrid, [0.05, 0.2], [0.95, 0.8]);
    ui.centeredRows(bagGrid, 2, 14, 30, 190);
    const bagNote = ui.text('Note', bagSheet.panel, '', 28, T.dim, { bestFit: [13, 28] });
    ui.anchor(bagNote, [0.2, 0.04], [0.8, 0.17]);
    const bagPrev = button('Prev', bagSheet.panel, '‹', T.panelLight, { textColor: T.ink, fontSize: 44 });
    ui.anchor(bagPrev, [0.05, 0.04], [0.17, 0.17]);
    const bagNext = button('Next', bagSheet.panel, '›', T.panelLight, { textColor: T.ink, fontSize: 44 });
    ui.anchor(bagNext, [0.83, 0.04], [0.95, 0.17]);
    let bagPage = 0, bagTiles = [];
    const bagged = () => ownedDeco((g, l) => Save.stars(g, l)).filter(f => Save.where(f.id) === 'bag');      // 小屋裡的也帶 bag: 1，一律問 where
    /** 營地小屋與種花 S10：放在小屋裡的件數。2D 看不到小屋裡面，所以不畫、背包也不列（跟 3D 的背包一樣），只在背包底下那一行說「另外有 N 件放在小屋裡」，東西才不會像不見了。 */
    const inHut = () => ownedDeco((g, l) => Save.stars(g, l)).filter(f => Save.where(f.id) === 'hut').length;
    function refreshBag() {
        const n = bagged().length;
        bagButton.setCaption(n ? '背包 ' + n : '背包');
    }
    function takeOut(find) {
        if (placedNow() >= GROUND_MAX) { bagNote.setText(inHut() ? HUT_ALL_FULL : '地上放滿了，先收幾樣進背包。'); return false; }      // 80 件算地上＋小屋裡；小屋裡有東西時不說「地上放滿了」
        const from = mode === 'decorate' ? { c: Math.floor(cam.x / TW), r: Math.floor(cam.y / TH) } : { c: Math.floor(hero.x), r: Math.floor(hero.y) + 1 };
        const o = occ(), cell = nearestFree(map, from.c, from.r, null, (c, r) => !whyNot(map, o, c, r));      // S1 修正 2：跟 3D 一樣不放在會把路堵住的格子（以前 2D 只看空不空，會把站位圍死）
        if (!cell) { bagNote.setText('地上沒有空位了。'); return false; }
        const spot = spotOfCell(map, cell.c, cell.r);
        Save.placeItem(find.id, spot.u, spot.v);
        const t = addItem(find, cell, 1, true);
        resortAll();
        refreshBag();
        if (mode === 'decorate') selected = t;
        return true;
    }
    function renderBag() {
        for (const t of bagTiles) t.remove();
        const list = bagged(), pages = Math.max(1, Math.ceil(list.length / BAG_PAGE));
        bagPage = Math.max(0, Math.min(pages - 1, bagPage));
        bagTiles = list.slice(bagPage * BAG_PAGE, bagPage * BAG_PAGE + BAG_PAGE).map(find => {
            const tile = ui.rounded('Bag_' + find.id, bagGrid, T.panelLight, 1, 26);
            ui.size(tile, 180, 180);
            ui.addPulse(tile, 1.05, 0.2);
            const icon = iconNode(ui, 'Icon', tile, find.icon, { shadow: false });
            ui.anchor(icon, [0.15, 0.24], [0.85, 0.96]);
            const name = ui.text('Name', tile, find.name, 24, T.ink, { bestFit: [11, 24] });
            ui.anchor(name, [0.04, 0.03], [0.96, 0.24]);
            tile.onTap(() => { tile.pulse.play(); VoiceService.playPage(); if (takeOut(find)) renderBag(); });
            tile.findId = find.id;
            return tile;
        });
        bagPrev.setActive(pages > 1);
        bagNext.setActive(pages > 1);
        bagNote.setText(bagHint(items().length, list.length) + hutKeepsNote(inHut()));
    }
    bagPrev.onPress(() => { bagPage--; renderBag(); });
    bagNext.onPress(() => { bagPage++; renderBag(); });
    function openBag() { hush(); bagPage = 0; renderBag(); bagSheet.show(); }

    // ----- 一題三選一的面板（瓶中信、考考你共用） -----
    const askSheet = sheet(screen, 'AskSheet', [0.17, 0.12], [0.83, 0.88]);
    const askTitle = ui.text('Title', askSheet.panel, '', 40, T.yellow, { bestFit: [16, 40], align: 'left' });
    ui.anchor(askTitle, [0.05, 0.85], [0.82, 0.97]);
    const askText = ui.text('Text', askSheet.panel, '', 42, T.ink, { bestFit: [18, 42], wrap: true });
    ui.anchor(askText, [0.06, 0.5], [0.94, 0.84]);
    const askChoices = ui.child('Choices', askSheet.panel);
    ui.anchor(askChoices, [0.05, 0.25], [0.95, 0.48]);
    ui.evenStrip(askChoices, true, 14, 30);
    const askFact = ui.text('Fact', askSheet.panel, '', 34, T.mint, { bestFit: [15, 34], wrap: true });
    ui.anchor(askFact, [0.06, 0.04], [0.94, 0.24]);
    let askNodes = [], asking = null;
    function ask(options) {
        asking = { options, solved: false, wrong: 0 };
        hush();
        askTitle.setText(options.title);
        askText.setText(options.text);
        askFact.setText('');
        for (const n of askNodes) n.remove();
        askNodes = shuffled(options.choices.map((c, i) => ({ c, right: i === options.answer }))).map((choice, i) => {
            const b = button('Choice' + i, askChoices, choice.c, T.panelLight, { textColor: T.ink, fontSize: 36 });
            ui.size(b, 300, 130);
            b.right = choice.right;
            b.onPress(() => {
                if (asking.solved) return;
                if (!choice.right) { asking.wrong++; shake(b); b.setDisabled(true); VoiceService.playBloop(0.7); askFact.setColor(T.dim); askFact.setText('再想想看，換一個。'); return; }
                asking.solved = true;
                b.setFace(T.mint, T.dark);
                VoiceService.playCorrect();
                askFact.setColor(T.mint);
                askFact.setText(options.fact || '答對了！');
                if (options.onRight) options.onRight();
            });
            return b;
        });
        askSheet.show();
    }

    // ----- 告示板：今天島上的事 -----
    const todaySheet = sheet(screen, 'TodaySheet', [0.08, 0.14], [0.92, 0.86]);
    const todayTitle = ui.text('Title', todaySheet.panel, '今天島上的事', 46, T.ink, { bestFit: [18, 46], align: 'left' });
    ui.anchor(todayTitle, [0.04, 0.84], [0.8, 0.97]);
    const todayCards = ui.child('Cards', todaySheet.panel);
    ui.anchor(todayCards, [0.03, 0.14], [0.97, 0.83]);
    const todayNote = ui.text('Note', todaySheet.panel, '想做哪一件都可以，不做也沒關係；沒做的不會不見。', 26, T.dim, { bestFit: [12, 26] });
    ui.anchor(todayNote, [0.04, 0.02], [0.96, 0.13]);
    let todayNodes = [];
    function startTask(task) {
        todaySheet.hide();
        const r = Daily.begin(task);
        if (r.show) { VoiceService.playPage(); nav.show(r.show[0], r.show[1]); return; }
        if (r.panel === 'bottle') openBottle();
        else if (r.panel === 'quizme') openQuiz(r.param);
        else if (r.panel === 'care') tendPlant();
    }
    function openToday() {
        hush();
        for (const n of todayNodes) n.remove();
        const tasks = Daily.tasks();
        todayNodes = tasks.map((task, i) => {
            const w = 1 / Math.max(3, tasks.length);
            const card = ui.rounded('Task_' + task.kind, todayCards, T.panelLight, 1, 32);
            ui.anchor(card, [i * w + 0.012, 0], [(i + 1) * w - 0.012, 1]);
            const title = ui.text('Title', card, task.title, 38, T.yellow, { bestFit: [16, 38], wrap: true });
            ui.anchor(title, [0.06, 0.72], [0.94, 0.96]);
            const text = ui.text('Say', card, task.say, 30, T.ink, { bestFit: [14, 30], wrap: true });
            ui.anchor(text, [0.07, 0.3], [0.93, 0.72]);
            const b = button('Do', card, task.done ? '✓ 做過了，再一次' : '去看看 ›', task.done ? T.panel : T.yellow, { fontSize: 30, textColor: task.done ? T.ink : T.dark });
            ui.anchor(b, [0.1, 0.06], [0.9, 0.25]);
            b.onPress(() => startTask(task));
            card.task = task;
            return card;
        });
        todayNote.setText(tasks.length ? '想做哪一件都可以，不做也沒關係；沒做的不會不見。' : '今天島上很安靜。去挑一座島闖關吧！');
        todaySheet.show();
    }
    function openBottle() {
        const b = Daily.bottle();
        if (!b) { say({ text: '瓶子裡的信都讀完了。', seconds: 4 }); return; }
        ask({
            title: '瓶中信　第 ' + (b.index + 1) + ' 封', text: b.letter.text, choices: b.letter.choices, answer: 0,
            fact: b.showFact ? b.letter.fact : '答對了！',
            onRight: () => { Daily.readBottle(); refreshFixed(); }
        });
    }
    function openQuiz(id) {
        const find = findById(id);
        if (!find || !find.quiz) return;
        ask({
            title: '考考你：' + find.name, text: find.quiz.q, choices: find.quiz.choices, answer: find.quiz.a,
            fact: factVisible(find, Daily.draft) ? find.fact : '答對了！',
            onRight: () => Daily.note('quizme', id)
        });
    }

    // ----- 營火：給大人接話 -----
    const fireSheet = sheet(screen, 'FireSheet', [0.1, 0.14], [0.9, 0.86]);
    const fireTitle = ui.text('Title', fireSheet.panel, '營火邊聊聊（給大人）', 44, T.ink, { bestFit: [18, 44], align: 'left' });
    ui.anchor(fireTitle, [0.04, 0.84], [0.8, 0.97]);
    const fireCards = ui.child('Cards', fireSheet.panel);
    ui.anchor(fireCards, [0.03, 0.2], [0.97, 0.83]);
    const fireNote = ui.text('Note', fireSheet.panel, '', 26, T.dim, { bestFit: [12, 26], align: 'left' });
    ui.anchor(fireNote, [0.04, 0.03], [0.7, 0.17]);
    const fireMore = button('More', fireSheet.panel, '換一批', T.panelLight, { textColor: T.ink, fontSize: 32 });
    ui.anchor(fireMore, [0.74, 0.04], [0.96, 0.17]);
    let fireNodes = [], fireOffset = 0;
    function fireList() {
        const d = diary((g, l) => Save.stars(g, l), (g, l) => Save.at(g, l));
        return d.dated.concat(d.old).map(e => e.find);
    }
    function renderFire() {
        for (const n of fireNodes) n.remove();
        const all = fireList();
        if (fireOffset >= all.length) fireOffset = 0;
        const list = all.slice(fireOffset, fireOffset + 3);
        fireNodes = list.map((find, i) => {
            const card = ui.rounded('Talk_' + find.id, fireCards, T.panelLight, 1, 32);
            ui.anchor(card, [i / 3 + 0.012, 0], [(i + 1) / 3 - 0.012, 1]);
            const icon = find.kind === 'wear' ? paintedNode(ui, 'Icon', card, Object.assign({}, myLook(), { [find.wear.slot]: find.wear.id }), { still: true }) : iconNode(ui, 'Icon', card, find.icon, { shadow: false });
            ui.anchor(icon, [0.3, 0.62], [0.7, 0.97]);
            const got = ui.text('Got', card, '她帶回了「' + find.name + '」', 30, T.yellow, { bestFit: [13, 30], wrap: true });
            ui.anchor(got, [0.06, 0.44], [0.94, 0.62]);
            const q = ui.text('Ask', card, find.ask, 32, T.ink, { bestFit: [14, 32], wrap: true });
            ui.anchor(q, [0.07, 0.05], [0.93, 0.44]);
            card.findId = find.id;
            return card;
        });
        fireMore.setActive(all.length > 3);
        fireNote.setText(all.length ? '問她怎麼想的、哪裡最難，不用問對不對。' : '她還沒帶東西回來。等她闖過一關，這裡會有可以聊的話。');
    }
    fireMore.onPress(() => { fireOffset += 3; renderFire(); });
    function openFire() { hush(); fireOffset = 0; renderFire(); fireSheet.show(); }


    // ----- 固定在地圖上的：帳篷、告示板、營火、盆栽、瓶子、訪客、石頭迷宮（位置在 campmap.js 的 places） -----
    function addFixed(id, node, size) {
        const p = map.places[id], cl = p.cells;
        return addThing({ id, kind: 'fix', place: p, x: cl[0] + cl[2] / 2, y: cl[1] + cl[3] - 0.12, size: size || node.hitSize, node });
    }
    const acts = {};
    /** 走到那樣東西前面、轉過去、做它的事。 */
    function goPlace(id) {
        const p = map.places[id];
        hush();
        goTo({ c: p.stand[0], r: p.stand[1] }, () => { face(p.face); if (acts[id]) acts[id](); });
    }
    addFixed('tent', propNode(ui, 'Tent', field, 'tent'));
    acts.tent = () => { VoiceService.playPage(); nav.show('dressup'); };
    addFixed('sign', propNode(ui, 'Sign', field, 'sign'));
    acts.sign = () => { VoiceService.playPage(); openToday(); };
    addFixed('ruins', propNode(ui, 'Ruins', field, 'ruins'));
    acts.ruins = () => { VoiceService.playPage(); nav.show('build'); };

    const fire = addFixed('fire', iconNode(ui, 'Fire', field, '🔥', { fill: 0.8 }), [120, 130]);
    fire.node.onUpdate(() => { fire.node.glyph.rotation = Math.sin(rt.time.now * 5) * 0.05; });
    acts.fire = () => { VoiceService.playPage(); openFire(); };

    const plant = addFixed('plant', iconNode(ui, 'Plant', field, '🌰', { fill: 0.74 }), [120, 120]);
    acts.plant = () => {
        const before = Daily.plant();
        const now = before.watered || before.grown ? before : Daily.water();
        plant.node.setIcon(now.info.icon);
        bounce(plant.node);
        VoiceService.playBloop(1.2);
        const grew = now.stage > before.stage;
        say({
            title: '小盆栽：' + now.info.name,
            text: (grew ? '澆水了！' : now.grown ? '它長大了，不用再澆水。' : '今天澆過水了，明天再來看看。') + (now.showFact ? now.info.fact : ''),
            seconds: 10
        });
    };
    const tendPlant = () => goPlace('plant');

    const bottleNode = ui.child('Bottle', field);
    const bottleArt = new Graphics();
    bottleNode.addChild(bottleArt);
    bottleNode.layoutFn = n => {
        const s = n._h / 100, y = n.pivotUV.y * n._h;
        bottleArt.clear()
            .ellipse(0, y - 4 * s, 34 * s, 7 * s).fill({ color: 0x1b2540, alpha: 0.2 })
            .roundRect(-22 * s, y - 62 * s, 44 * s, 58 * s, 14 * s).fill({ color: 0x9fe3d2, alpha: 0.92 })
            .roundRect(-9 * s, y - 84 * s, 18 * s, 26 * s, 5 * s).fill({ color: 0x9fe3d2, alpha: 0.92 })
            .roundRect(-10 * s, y - 94 * s, 20 * s, 13 * s, 4 * s).fill(0xb98552)
            .roundRect(-12 * s, y - 50 * s, 24 * s, 34 * s, 4 * s).fill(0xfff3d6);
    };
    addFixed('bottle', bottleNode, [110, 110]);
    bottleNode.onUpdate(() => { bottleArt.rotation = Math.sin(rt.time.now * 1.6) * 0.12; });
    acts.bottle = () => { VoiceService.playPage(); openBottle(); };

    const visitorNode = iconNode(ui, 'Visitor', field, '🐢', { fill: 0.85 });
    addFixed('visitor', visitorNode, [150, 160]);
    visitorNode.onUpdate(() => { visitorNode.glyph.rotation = Math.sin(rt.time.now * 2.2) * 0.06; });
    acts.visitor = () => {
        const v = Daily.visitor();
        if (!v) return;
        VoiceService.playBloop(1.2);
        say({ title: v.who.name, text: v.who.hello, action: { caption: '好啊 ›', fn: () => startTask(v.task) }, seconds: 12 });
    };

    // ----- 營地小屋與種花 S10：小屋、三塊花圃和花（2D 只看：小屋不進去、花不能種不能拔；規格 2.13） -----
    // 位置全部照 map.places（hut、bed: true 的那幾塊）和 garden.js 的 bedLayout，不寫死格子。點了跟別的固定物一樣：走到站位、轉過去、說一句。
    // 佈置模式點它們照固定物的規矩（彈一下、說不能搬），擺設拖到它們上面是「那裡不能放東西」（campgrid 的 whyNot：solid）。
    let hutTaps = 0, bedTaps = 0;
    const hutThing = map.places.hut ? addFixed('hut', propNode(ui, 'Hut', field, 'hut')) : null;
    acts.hut = () => { VoiceService.playBloop(0.9); hutTaps++; say({ title: map.places.hut.label, text: HUT_2D, seconds: 6 }); };
    const layoutBeds = bedLayout(map.places);
    const FLOWER_STEM = 0x5E9E4A, FLOWER_LEAF = 0x7CC46C;
    const hexColor = s => parseInt(String(s).slice(1), 16) || 0;
    const mixColor = (a, b, k) => {      // a→b 混 k
        const ch = (x, s) => (x >> s) & 255, m = s => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * k);
        return (m(16) << 16) | (m(8) << 8) | m(0);
    };
    /** 一朵花畫在一格裡：(x, y) 是那一格的中心。g＝0 小芽、1 花苞、2 開花；種類認不得的畫成 FLOWERS 第一種（跟 3D 的 flowers3d 一樣）。顏色只讀 FLOWERS。 */
    function drawFlower(gr, x, y, k, g) {
        const f = flowerById(k) || FLOWERS[0], petal = hexColor(f.colors[0]), heart = hexColor(f.center), foot = y + 18;
        gr.clear();
        if (g <= 0) {
            gr.rect(x - 2, foot - 14, 4, 14).fill(FLOWER_STEM)
                .ellipse(x - 8, foot - 15, 9, 5).fill(FLOWER_LEAF)
                .ellipse(x + 8, foot - 17, 9, 5).fill(FLOWER_LEAF);
            return;
        }
        const tall = g === 1 ? 30 : 36;
        gr.rect(x - 2.5, foot - tall, 5, tall).fill(FLOWER_STEM)
            .ellipse(x - 10, foot - 12, 11, 5).fill(FLOWER_LEAF)
            .ellipse(x + 10, foot - 18, 11, 5).fill(FLOWER_LEAF);
        const hx = x, hy = foot - tall - 8;
        if (g === 1) { gr.ellipse(hx, hy + 2, 8, 13).fill(mixColor(FLOWER_LEAF, petal, 0.65)); return; }       // 花苞：細長一顆，綠混那種花的顏色
        if (f.shape === 'cup') {
            gr.ellipse(hx, hy + 2, 17, 15).fill(petal)
                .poly([hx - 17, hy, hx - 11, hy - 18, hx - 4, hy - 4, hx, hy - 20, hx + 4, hy - 4, hx + 11, hy - 18, hx + 17, hy]).fill(petal)
                .ellipse(hx, hy - 4, 7, 4).fill(heart);
        } else {
            for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; gr.circle(hx + Math.cos(a) * 13, hy + Math.sin(a) * 11, 10).fill(petal); }
            gr.circle(hx, hy, 8).fill(heart);
        }
    }
    const bedThings = [], flowerArt = {};
    let gardenShown = {};       // { 格子: { slot, k, g } }：現在畫著的（只在記憶體，跟存檔對）
    function drawBed(t) {
        const n = t.node, p = t.place, w = p.cells[2] * TW, h = p.cells[3] * TH;
        const x0 = (0.5 - n.pivotUV.x) * n._w - w / 2, y1 = n.pivotUV.y * n._h + 0.12 * TH, y0 = y1 - h;      // 腳底在花圃前緣往上 0.12 格（addFixed）
        t.soil.clear()
            .roundRect(x0 - 8, y0 - 8, w + 16, h + 14, 16).fill(0xB98552)
            .roundRect(x0 + 6, y0 + 4, w - 12, h - 14, 12).fill(0x8A5A3C)
            .rect(x0 - 8, y1 - 2, w + 16, 8).fill(0x9A6B43);
        for (const slot of t.slots) {
            const cell = layoutBeds.cellOfSlot(slot), cx = x0 + (cell[0] - p.cells[0] + 0.5) * TW, cy = y0 + (cell[1] - p.cells[1] + 0.5) * TH;
            t.soil.ellipse(cx, cy + 12, 34, 11).fill(0x9B6A47);
            const plant = gardenShown[slot];
            if (plant) drawFlower(flowerArt[slot], cx, cy, plant.k, plant.g); else flowerArt[slot].clear();
        }
    }
    for (const id of Object.keys(map.places).sort()) {
        const p = map.places[id];
        if (!p.bed) continue;
        const node = ui.child('Bed_' + id, field);
        const soil = new Graphics();
        node.addChild(soil);
        const slots = layoutBeds.slots.filter(s => layoutBeds.bedOf(s) === id);      // A0..A9：後排先、前排後（前排的花蓋在後排前面）
        for (const s of slots) { const gr = new Graphics(); gr.label = 'Flower_' + s; node.addChild(gr); flowerArt[s] = gr; }
        const t = addFixed(id, node, [p.cells[2] * TW, p.cells[3] * TH + 20]);
        t.soil = soil; t.slots = slots;
        node.layoutFn = () => drawBed(t);
        bedThings.push(t);
        acts[id] = () => { VoiceService.playBloop(1.1); bedTaps++; say({ title: p.label, text: GARDEN_2D, seconds: 6 }); };
    }
    /** 照存檔畫花（開營地、同步 refresh 都走 refreshFixed）。 */
    function refreshGarden() {
        const want = {};
        for (const pl of plantsOf(Save.garden())) if (flowerArt[pl.slot]) want[pl.slot] = pl;
        gardenShown = want;
        for (const t of bedThings) drawBed(t);
    }

    function refreshFixed() {
        refreshGarden();
        const tasks = Daily.tasks();
        const b = Daily.bottle();
        bottleNode.setActive(tasks.some(t => t.kind === 'bottle') && !!b);
        const v = Daily.visitor();
        visitorNode.setActive(!!v);
        if (v) visitorNode.setIcon(v.who.icon);
        plant.node.setIcon(Daily.plant().info.icon);
    }

    /** 存檔因為同步變了：只把地上的東西和幾個鈕對一次，不動隊員、不關面板。 */
    screen.refresh = () => {
        refreshFixed();             // 營地小屋 S3：先決定今天瓶子、訪客出不出現，syncItems 裡的搬家（planEvictions）才看得到它們佔的格子
        const fresh = syncItems();
        refreshBag(); refreshDot();
        if (fresh.length) announce(fresh);
        else if (fresh.evicted.length) say({ text: evictNote(fresh.evicted), seconds: 8 });
    };
    function announce(fresh) {
        say({ title: '帶回來了！', text: fresh.map(f => '「' + f.name + '」').join('、') + '放在帳篷前面了。想搬去別的地方就按「佈置」。' + (fresh.stowed ? '其他 ' + fresh.stowed + ' 樣先放在背包裡。' : '') + starterAlso(fresh.starters, fresh.starterBagged, canPlay) + evictNote(fresh.evicted), seconds: 12 });
    }
    screen.open = arg => {
        avatar.setLook(myLook());
        setMode('walk');
        hero.x = map.home.c + 0.5; hero.y = map.home.r + 0.5;
        hero.facing = '';
        face('down');
        put(hero);
        for (const s of [bagSheet, askSheet, todaySheet, fireSheet]) s.hide();
        refreshFixed();             // 營地小屋 S3：先決定瓶子、訪客出不出現，再搬家（syncItems 裡的 planEvictions 要看到它們佔的格子）
        const fresh = syncItems();
        const back = backToInstrument(arg && arg.from);         // 彈完樂器回來：站回那一件旁邊
        if (!back) avatar.play('wave');
        refreshBag();
        refreshDot();
        resortAll();
        followHero(0, true);
        applyCamera();
        ground.update(cam, view(), 12);
        const owned = ownedFinds((g, l) => Save.stars(g, l)).length;
        if (fresh.length) announce(fresh);
        else if (!owned && !back) say({ title: '這裡是你的營地', text: '按著畫面拖就可以走。按「出發」去島上闖關，每過一關新的，就會帶一樣東西回來擺。' + welcomeExtra(fresh.starters, fresh.starterBagged, canPlay), seconds: 12 });
        else if (fresh.starters.length || fresh.starterBagged.length) say({ title: '營地多了新東西', text: starterNote(fresh.starters, fresh.starterBagged, fresh.starterWhere, canPlay) + evictNote(fresh.evicted), seconds: 12 });
        else if (fresh.evicted.length) say({ text: evictNote(fresh.evicted), seconds: 8 });
        else hush();
    };
    screen.onDisable(() => {
        stopWalk(); steer.keys = {}; stickEnd(); steerBy(0, 0);
        if (drag) {      // 拖到一半離開：放回原本那一格
            const t = drag.t;
            t.c = drag.from.c; t.r = drag.from.r; t.x = t.c + 0.5; t.y = t.r + ITEM_FOOT;
            t.node.setLift(0); put(t);
            bagButton.setFace(T.panel, T.ink);
        }
        drag = null; pan = null;
    });

    // 除錯：items（地上的擺設和它的格子）、hero、camera、near、mode、decorate(on)、tapCell(c, r)、tapThing(id)（走跟手指一樣的路）、
    // moveItem(id, c, r) → { ok, why }、stow(id)／takeOut(id)、arrive()（直接走到終點）、steer(x, y)、cellOf(id)、center(id)（螢幕座標）、
    // openToday()／openFire()／openBag()／startTask(kind)、asking／answer(對不對)、bubble、fixed、ground（畫好幾塊）、layout().problems
    screen.game = {
        map,
        get items() { return items().map(t => ({ id: t.id, c: t.c, r: t.r, node: t.node })); },
        get hero() { return { x: hero.x, y: hero.y, facing: hero.facing, walking: hero.walking, path: hero.path ? hero.path.length : 0, avatar }; },
        get camera() { return { x: cam.x, y: cam.y, view: view() }; },
        get near() { return near ? near.id : null; },
        get mode() { return mode; },
        get selected() { return selected ? selected.id : null; },
        get ground() { return ground.progress; },
        get bubble() { return bubble.active ? lastSay : null; },
        get bag() { return bagged().map(f => f.id); },
        /** 營地小屋與種花 S1：最近一次開營地搬了哪些。 */
        get evicted() { return evicted.map(m => ({ id: m.id, to: m.to === 'bag' ? 'bag' : { u: m.to.u, v: m.to.v } })); },
        get sheets() { return { bag: bagSheet.open, ask: askSheet.open, today: todaySheet.open, fire: fireSheet.open }; },
        get today() { return todayNodes.map(n => n.task); },
        get fireCards() { return fireNodes.map(n => n.findId); },
        get asking() { return asking ? { title: asking.options.title, text: asking.options.text, solved: asking.solved, wrong: asking.wrong, fact: asking.options.fact } : null; },
        get fixed() { return { bottle: bottleNode.active, visitor: visitorNode.active, plant: Daily.plant() }; },
        get fixedTaps() { return fixedTaps; },
        /** 營地小屋與種花 S10：小屋、花圃有沒有畫（有節點、開著）、現在畫著哪幾朵花、點了幾次、小屋裡幾件、背包底下那一行。 */
        get garden2d() {
            return {
                hut: !!(hutThing && hutThing.node.active), beds: bedThings.filter(t => t.node.active).map(t => t.id),
                plants: Object.keys(gardenShown).sort().map(s => ({ slot: s, k: gardenShown[s].k, g: gardenShown[s].g })),
                hutTaps, bedTaps, inHut: inHut(), bagNote: bagNote.text, bagTiles: bagTiles.map(t => t.findId)
            };
        },
        /** 那一格（地面）在螢幕上的框（Pixi global）。 */
        cellBox(c, r) { const a = marks.toGlobal({ x: c * TW, y: r * TH }), b = marks.toGlobal({ x: (c + 1) * TW, y: (r + 1) * TH }); return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }; },
        /** 鏡頭停在 (x, y)（格子單位）不跟隊員；給 null 放掉。 */
        lookAt(x, y) { if (x === null || x === undefined) { camHold = false; return; } camHold = true; cam.x = x * TW; cam.y = y * TH; applyCamera(); ground.update(cam, view(), 12); },
        /** 固定物的節點（'hut'、'bedA'…）或一朵花的圖（格子編號 'A3'）：測試藏起來比像素用。 */
        nodeOf(id) { if (flowerArt[id]) return flowerArt[id]; const t = things.find(x => x.kind === 'fix' && x.id === id); return t ? t.node : null; },
        decorate(on) { setMode(on ? 'decorate' : 'walk'); },
        tapCell(c, r) { hush(); walkToPoint({ x: c + 0.5, y: r + 0.5 }); },
        tapThing(id) { const t = things.find(x => x.id === id && x.kind !== 'prop'); if (t) tapThing(t); return !!t; },
        steer(x, y) { steerBy(x, y); },
        get steering() { return { x: steer.x, y: steer.y, stick: !!steer.stick }; },
        cellOf(id) { const t = itemOf(id); return t ? { c: t.c, r: t.r } : null; },
        moveItem(id, c, r) { const t = itemOf(id); return t ? moveItem(t, c, r) : { ok: false, why: 'none' }; },
        stow(id) { const t = itemOf(id); if (t) stow(t); return !!t; },
        takeOut(id) { const f = findById(id); return !!f && Save.where(id) === 'bag' && !itemOf(id) && takeOut(f); },
        arrive() {
            if (!hero.path || !hero.path.length) return false;
            const last = hero.path[hero.path.length - 1], then = hero.then;
            hero.x = last.x; hero.y = last.y;
            stopWalk(); put(hero); resortAll();
            if (then) then();
            return true;
        },
        openToday, openFire, openBag, tendPlant, openBottle, openQuiz,
        startTask(kind) { const t = Daily.tasks().find(x => x.kind === kind); if (t) startTask(t); return !!t; },
        answer(right) { const n = askNodes.find(b => !!b.right === !!right && b.alpha > 0.5); if (n) n.emit('pointertap', { stopPropagation() {} }); return !!n; },
        center(id) { const t = things.find(x => x.id === id); if (!t) return null; const p = t.node.toGlobal({ x: 0, y: -t.size[1] * 0.4 }); return { x: p.x, y: p.y }; },
        layout() {
            const problems = [], seen = {}, o = occ();
            for (const t of items()) {
                if (!placeable(map, t.c, t.r)) problems.push(t.id + ' 在不能擺的格子 ' + t.c + ',' + t.r);
                if (seen[K(t.c, t.r)]) problems.push(t.id + ' 和 ' + seen[K(t.c, t.r)] + ' 在同一格');
                seen[K(t.c, t.r)] = t.id;
            }
            if (ITEM_BOX < 110) problems.push('擺設的點擊框只有 ' + ITEM_BOX);
            for (const id of Object.keys(map.places)) {
                const s = map.places[id].stand;
                if (!findPath(map, o, { x: map.home.c + 0.5, y: map.home.r + 0.5 }, { c: s[0], r: s[1] })) problems.push('走不到 ' + id);
            }
            if (footBlocked(map, o, hero.x, hero.y)) problems.push('隊員站在擋路的格子裡');
            // 營地小屋與種花 S10：地圖上有的小屋、花圃都要畫出來（不然是看不見的牆）
            for (const id of Object.keys(map.places)) {
                const p = map.places[id];
                if ((p.hut || p.bed) && !things.some(t => t.kind === 'fix' && t.id === id && t.node.active)) problems.push(id + ' 擋著格子卻沒有畫出來');
            }
            return { problems, count: items().length, cells: map.cols + '×' + map.rows };
        }
    };
    return screen;
}
