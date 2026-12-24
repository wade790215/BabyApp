// 探險隊的營地（新的首頁，2026-12-24）：隊員站在帳篷前面，過關帶回來的「發現」擺在草地上。
// 點草地＝隊員走過去；點一樣東西＝她走到旁邊、冒出那樣東西的一句事實；按著拖＝搬去別的地方（放手就存）；拖到「背包」上＝收起來。
// 帳篷進更衣室、路牌是告示板（今天島上的事）、營火是給大人接話的、右上「出發」去挑島、「圖鑑」看帶回來的每一樣。
// 沒有錢、沒有商店：拿到什麼只看第一次過了哪一關（finds.js），每天的事不給東西（daily.js）。
// 位置怎麼算在 campmodel.js（純函式），存在 Save 的 world.camp。規格 docs/specs/2026-12-24-探險隊營地與學習動機.md。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { Graphics } from '../../../../vendor/pixi.min.mjs';
import { VoiceService } from '../../../core/audio.js';
import { T, background, backdrop, button, sheet, shake } from '../theme.js';
import { Save } from '../save.js';
import { Daily } from '../daily.js';
import { findById, ownedFinds, factVisible, diary } from '../finds.js';
import { clampSpot, scaleAt, freeSpot, depthOrder, nearSide, GROUND_MAX } from '../campmodel.js';
import { paintedNode } from '../avatar/painted.js';
import { myLook } from '../avatar/mylook.js';
import { iconNode } from '../avatar/itemart.js';

// 場景是一張 1600×900 的畫（art/camp.jpg），貼著畫面底邊、放滿（比 16:9 寬的手機裁掉天空、4:3 的平板裁掉左右）
const SCENE = [1600, 900];
// 地面：場景裡的一塊框（左右留在 4:3 也看得到的範圍裡）。裡面用 (u, v)，見 campmodel.js
const GROUND = { min: [0.14, 0.035], max: [0.86, 0.27] };
const GW = SCENE[0] * (GROUND.max[0] - GROUND.min[0]), GH = SCENE[1] * (GROUND.max[1] - GROUND.min[1]);
const ITEM_BOX = 156;        // 擺設的框（點得到的範圍）；圖佔框的 ITEM_FILL
const ITEM_FILL = 0.68;
const FRESH_MAX = 6;         // 一次最多幾樣新的落在地上，再多的先進背包（舊存檔第一次開營地會一次拿到很多）
const HERO_SIZE = [215, 300];
const HERO_HOME = { u: 0.32, v: 0.4 };
const STICK_RADIUS = 95;     // 搖桿的半徑（畫面座標）
const STICK_DEAD = 0.18;      // 推不到這麼多不算
const STEER_DEPTH = 0.6;      // 往前往後走比左右慢一點（地面是斜著看的）
const WALK_SPEED = 380;      // 場景單位／秒
const DRAG_LIFT = 60;        // 拖的時候圖浮在手指上方多高
const BAG_PAGE = 8;
const FIXED = {              // 固定在地上的東西站哪
    fire: { u: 0.7, v: 0.62 }, plant: { u: 0.565, v: 0.86 }, bottle: { u: 0.95, v: 0.06 }, visitor: { u: 0.85, v: 0.5 }
};
const GREETINGS = ['今天想去哪一座島？', '點帳篷可以換造型。', '東西按著就可以搬去別的地方。', '路牌上寫著今天島上的事。', '卡住了就按提示，沒關係的！', '探險隊，出發！'];

const shuffled = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

export function create(parent, nav) {
    const screen = ui.screen('G34Camp', parent);
    background(screen, 0xBFD9E6);
    const stage = ui.stretch(ui.child('Stage', screen));
    const scene = ui.child('Scene', stage);
    scene.setAnchors(0.5, 0, 0.5, 0);
    scene.setPivot(0.5, 0);
    scene.setSizeDelta(SCENE[0], SCENE[1]);
    stage.layoutFn = n => scene.setScale(Math.max(n._w / SCENE[0], n._h / SCENE[1]));
    backdrop(scene, 'camp.jpg');

    // 後到前：接「點草地」的那一片 → 帳篷、路牌的熱區 → 擺設和隊員（照深度排）
    const ground = ui.child('Ground', scene);
    ui.anchor(ground, GROUND.min, GROUND.max);
    const tent = ui.child('Tent', scene);
    ui.anchor(tent, [0.185, 0.17], [0.42, 0.48]);
    const sign = ui.child('Sign', scene);
    ui.anchor(sign, [0.425, 0.2], [0.505, 0.4]);
    const chip = (name, min, max, caption) => {
        const c = ui.rounded(name, scene, T.bg, 0.86, 20);
        ui.anchor(c, min, max);
        const t = ui.text('Text', c, caption, 26, T.yellow, { bestFit: [12, 26] });
        ui.inset(t, 4);
        return c;
    };
    chip('TentChip', [0.25, 0.49], [0.35, 0.535], '換造型');
    chip('SignChip', [0.41, 0.405], [0.52, 0.45], '今天的事');
    // 右邊遠遠的那座石頭迷宮：自己出一關機關迷宮給大人玩
    const ruins = ui.child('Ruins', scene);
    ui.anchor(ruins, [0.74, 0.3], [0.88, 0.46]);
    ruins.onTap(() => { VoiceService.playPage(); nav.show('build'); });
    chip('RuinsChip', [0.745, 0.465], [0.868, 0.51], '自己出一關');
    const field = ui.child('Field', scene);
    ui.anchor(field, GROUND.min, GROUND.max);

    // ----- 地上的東西（擺設、隊員、固定的）共用的擺法 -----
    const things = [];          // { id, kind: 'item'|'hero'|'fix', u, v, node, size, lift }
    function put(t) {
        t.node.setPos(t.u * GW, t.v * GH);
        t.node.setScale(scaleAt(t.v) * (t.held ? 1.08 : 1));
    }
    function resort() {
        depthOrder(things).forEach((t, i) => t.node.setSiblingIndex(i));
    }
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
        t.node.remove();
    }
    const spotOf = global => {
        const p = field.fromWorld(global), r = field.rect;
        return clampSpot((p.x - r.xMin) / r.width, (p.y - r.yMin) / r.height);
    };
    const bounce = node => node.start(function* () {
        let t = 0;
        const base = node.scaleX;
        while (t < 0.3) { t += rt.time.dt; const p = t / 0.3; node.setScale(base * (1 + Math.sin(p * Math.PI) * 0.14)); yield; }
        node.setScale(base);
    });

    // ----- 隊員 -----
    const hero = addThing({ id: 'hero', kind: 'hero', u: HERO_HOME.u, v: HERO_HOME.v, size: HERO_SIZE, node: paintedNode(ui, 'Hero', field, myLook()) });
    hero.target = null;
    hero.then = null;
    hero.node.setRaycast(true);
    let greeting = -1;
    hero.node.onTap(() => {
        greeting = (greeting + 1) % GREETINGS.length;
        hero.node.avatar.play('cheer');
        VoiceService.playBloop(1.3);
        say({ text: GREETINGS[greeting], seconds: 5 });
    });
    function walkTo(u, v, then) {
        const spot = clampSpot(u, v);
        hero.target = spot;
        hero.then = then || null;
        if (!hero.walking) { hero.walking = true; hero.node.avatar.play('walk'); }
    }
    const anySheetOpen = () => bagSheet.open || askSheet.open || todaySheet.open || fireSheet.open;
    // 直接控制：按著草地往哪邊拖，她就一直往哪邊走（像搖桿，圓圈出現在按下去的地方）；鍵盤的方向鍵／WASD 也可以。
    // 點一下草地還是「走到那裡」。兩種同時有的話，搖桿優先（一推搖桿就取消原本要去的地方）。
    const steer = { x: 0, y: 0, keys: {}, stick: null };
    const pad = ui.circle('Stick', screen, 0xFFFFFF, 0.22);
    pad.setAnchors(0, 0, 0, 0); pad.setPivot(0.5, 0.5); pad.setSizeDelta(STICK_RADIUS * 2, STICK_RADIUS * 2);
    const knob = ui.circle('Knob', pad, 0xFFFFFF, 0.7);
    knob.setAnchors(0.5, 0.5, 0.5, 0.5); knob.setPivot(0.5, 0.5); knob.setSizeDelta(STICK_RADIUS * 0.8, STICK_RADIUS * 0.8);
    pad.setActive(false);
    function steerBy(x, y) {      // x 往右為正、y 往遠處（畫面上方）為正，長度 0～1
        steer.x = x; steer.y = y;
        if ((x || y) && hero.target) { hero.target = null; hero.then = null; }
    }
    function stickMove(e) {
        if (!steer.stick) return;
        const dx = e.global.x - steer.stick.x, dy = e.global.y - steer.stick.y, d = Math.hypot(dx, dy);
        const reach = Math.min(d, steer.stick.r), k = d > 0 ? reach / d : 0;
        knob.setPos(dx * k / steer.stick.scale, -dy * k / steer.stick.scale);
        if (d < steer.stick.r * STICK_DEAD) steerBy(0, 0);
        else steerBy(dx / d * reach / steer.stick.r, -dy / d * reach / steer.stick.r);
    }
    function stickEnd() { steer.stick = null; pad.setActive(false); steerBy(0, 0); }
    const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };
    const keyDir = () => {
        let x = 0, y = 0;
        for (const k in steer.keys) if (steer.keys[k]) { x += KEYS[k][0]; y += KEYS[k][1]; }
        const d = Math.hypot(x, y);
        steerBy(d ? x / d : 0, d ? y / d : 0);
    };
    const onKey = down => ev => {
        const k = ev.key && ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
        if (!KEYS[k] || !screen.activeInHierarchy || anySheetOpen()) return;
        if (down) ev.preventDefault();
        steer.keys[k] = down;
        keyDir();
    };
    window.addEventListener('keydown', onKey(true));
    window.addEventListener('keyup', onKey(false));
    window.addEventListener('blur', () => { steer.keys = {}; stickEnd(); });
    hero.node.onUpdate(dt => {
        if (steer.x || steer.y) {
            hush();
            const next = clampSpot(hero.u + steer.x * WALK_SPEED * dt / GW, hero.v + steer.y * WALK_SPEED * STEER_DEPTH * dt / GH);
            const moved = next.u !== hero.u || next.v !== hero.v;
            hero.u = next.u; hero.v = next.v;
            if (!hero.walking) { hero.walking = true; hero.node.avatar.play('walk'); }
            if (moved) { put(hero); resort(); }
            return;
        }
        if (hero.walking && !hero.target) { hero.walking = false; hero.node.avatar.play('idle'); }
        if (!hero.target) return;
        const dx = (hero.target.u - hero.u) * GW, dy = (hero.target.v - hero.v) * GH, d = Math.hypot(dx, dy), step = WALK_SPEED * dt;
        if (d <= step || d < 1) {
            hero.u = hero.target.u; hero.v = hero.target.v;
            hero.target = null;
            hero.walking = false;
            hero.node.avatar.play('idle');
            const then = hero.then;
            hero.then = null;
            put(hero); resort();
            if (then) then();
            return;
        }
        hero.u += dx / d * step / GW;
        hero.v += dy / d * step / GH;
        put(hero); resort();
    });
    ui.draggable(ground, {
        onTap: e => { const spot = spotOf(e.global); hush(); walkTo(spot.u, spot.v); },
        onBegin: e => {
            const p = screen.fromWorld(e.global), r = screen.rect, a = screen.fromWorld({ x: e.global.x + 100, y: e.global.y });
            const scale = Math.abs(a.x - p.x) / 100 || 1;      // 螢幕 1 像素＝畫面座標幾個單位
            steer.stick = { x: e.global.x, y: e.global.y, r: STICK_RADIUS / scale, scale: 1 / scale };
            pad.setPos(p.x - r.xMin, p.y - r.yMin);
            knob.setPos(0, 0);
            pad.setActive(true);
        },
        onDrag: stickMove,
        onEnd: stickEnd,
        onCancel: stickEnd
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

    // ----- 擺設 -----
    const itemOf = id => things.find(t => t.kind === 'item' && t.id === id) || null;
    const items = () => things.filter(t => t.kind === 'item');
    function tellItem(t) {
        const find = t.find, shown = factVisible(find, Daily.draft);
        const side = nearSide(hero, t);
        walkTo(side.u, side.v, () => {
            bounce(t.node);
            VoiceService.playBloop(1.1);
            Save.markSeen(find.id);
            refreshDot();
            say({ title: find.name, text: shown ? find.fact : '（這一樣的小知識，等大人看過就會出現。）', action: { caption: '看圖鑑 ›', fn: () => nav.show('book', { find: find.id }) }, seconds: 12 });
        });
    }
    function addItem(find, spot, fresh) {
        const node = iconNode(ui, 'Item_' + find.id, field, find.icon, { fill: ITEM_FILL });
        const t = addThing({ id: find.id, kind: 'item', find, u: spot.u, v: spot.v, size: [ITEM_BOX, ITEM_BOX], node });
        ui.draggable(node, {
            onTap: () => tellItem(t),
            onBegin: () => { t.held = true; node.setLift(DRAG_LIFT); hush(); VoiceService.playTap(); put(t); },
            onDrag: e => { const s = spotOf(e.global); t.u = s.u; t.v = s.v; put(t); resort(); bagButton.setFace(bagButton.containsWorld(e.global) ? T.yellow : T.panel, bagButton.containsWorld(e.global) ? T.dark : T.ink); },
            onEnd: e => {
                t.held = false;
                node.setLift(0);
                bagButton.setFace(T.panel, T.ink);
                if (!e.cancelled && bagButton.containsWorld(e.global)) { stow(t); return; }
                settle(t);
            }
        }, 10);
        if (fresh) {
            // 新帶回來的：從上面落下來一次
            node.start(function* () {
                let y = 620, speed = 0;
                node.setLift(y);
                yield 0.25 + (fresh - 1) * 0.18;
                while (y > 0) { speed += 2600 * rt.time.dt; y = Math.max(0, y - speed * rt.time.dt); node.setLift(y); yield; }
                VoiceService.playBloop(0.9);
                bounce(node);
            });
        }
        return t;
    }
    function settle(t) {
        const s = clampSpot(t.u, t.v);
        t.u = s.u; t.v = s.v;
        put(t); resort();
        bounce(t.node);
        VoiceService.playBloop(0.8);
        Save.placeItem(t.id, t.u, t.v);
    }
    function stow(t) {
        Save.bagItem(t.id);
        dropThing(t);
        VoiceService.playPage();
        refreshBag();
        say({ text: '「' + t.find.name + '」收進背包了。想拿出來就按「背包」。', seconds: 5 });
    }
    /** 照存檔把地上的擺設排好：新拿到的自動放在帳篷前面的空位（地上滿了就進背包）。回這次新放的。 */
    function syncItems() {
        const owned = ownedFinds((g, l) => Save.stars(g, l)).filter(f => f.kind === 'deco');
        const ownedIds = {};
        for (const f of owned) ownedIds[f.id] = true;
        for (const t of items()) if (!ownedIds[t.id] || !Save.spot(t.id) || Save.spot(t.id).bag) dropThing(t);
        const fresh = [];
        let stowed = 0;
        const placed = () => items().map(t => ({ u: t.u, v: t.v })).concat([FIXED.fire, FIXED.plant]);
        for (const find of owned) {
            let spot = Save.spot(find.id);
            const had = itemOf(find.id);
            if (spot && spot.bag) continue;
            if (!spot) {
                if (items().length >= GROUND_MAX || fresh.length >= FRESH_MAX) { Save.bagItem(find.id); stowed++; continue; }
                const free = freeSpot(placed());
                Save.placeItem(find.id, free.u, free.v);
                spot = Save.spot(find.id);
                fresh.push(find);
                addItem(find, spot, fresh.length);
                continue;
            }
            if (had) { had.u = spot.u; had.v = spot.v; put(had); }
            else addItem(find, spot, 0);
        }
        resort();
        fresh.stowed = stowed;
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
    const bagged = () => ownedFinds((g, l) => Save.stars(g, l)).filter(f => f.kind === 'deco' && Save.spot(f.id) && Save.spot(f.id).bag);
    function refreshBag() {
        const n = bagged().length;
        bagButton.setCaption(n ? '背包 ' + n : '背包');
    }
    function takeOut(find) {
        if (items().length >= GROUND_MAX) { bagNote.setText('地上放滿了，先把一樣拖進背包。'); return false; }
        const free = freeSpot(items().map(t => ({ u: t.u, v: t.v })).concat([FIXED.fire, FIXED.plant]));
        Save.placeItem(find.id, free.u, free.v);
        addItem(find, Save.spot(find.id), 1);
        resort();
        refreshBag();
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
        bagNote.setText(list.length ? '點一樣，就放回營地。' : '背包是空的。把東西拖到「背包」上就能收起來。');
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
    sign.onTap(() => { VoiceService.playPage(); openToday(); });
    tent.onTap(() => { VoiceService.playPage(); walkTo(0.27, 0.62, () => nav.show('dressup')); });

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

    // ----- 固定在地上的：營火、盆栽、瓶子、訪客 -----
    const fire = addThing({ id: 'fire', kind: 'fix', u: FIXED.fire.u, v: FIXED.fire.v, size: [150, 150], node: iconNode(ui, 'Fire', field, '🔥', { fill: 0.8 }) });
    fire.node.setRaycast(true);
    fire.node.onTap(() => { VoiceService.playPage(); const s = nearSide(hero, fire, 0.09); walkTo(s.u, s.v, openFire); });
    fire.node.onUpdate(() => { fire.node.glyph.rotation = Math.sin(rt.time.now * 5) * 0.05; });
    const fireChip = ui.rounded('Chip', fire.node, T.bg, 0.86, 18);
    ui.place(fireChip, [0.5, 1], [0.5, 1], [0, 6], [150, 40]);
    const fireChipText = ui.text('Text', fireChip, '大人聊聊', 24, T.yellow, { bestFit: [12, 24] });
    ui.inset(fireChipText, 3);

    const plant = addThing({ id: 'plant', kind: 'fix', u: FIXED.plant.u, v: FIXED.plant.v, size: [140, 140], node: iconNode(ui, 'Plant', field, '🌰', { fill: 0.72 }) });
    plant.node.setRaycast(true);
    function tendPlant() {
        const s = nearSide(hero, plant, 0.08);
        walkTo(s.u, s.v, () => {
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
        });
    }
    plant.node.onTap(tendPlant);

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
    const bottle = addThing({ id: 'bottle', kind: 'fix', u: FIXED.bottle.u, v: FIXED.bottle.v, size: [130, 130], node: bottleNode });
    bottleNode.setRaycast(true);
    bottleNode.onUpdate(() => { bottleArt.rotation = Math.sin(rt.time.now * 1.6) * 0.12; });
    bottleNode.onTap(() => { VoiceService.playPage(); const s = nearSide(hero, bottle, 0.08); walkTo(s.u, s.v, openBottle); });

    const visitorNode = iconNode(ui, 'Visitor', field, '🐢', { fill: 0.85 });
    const visitor = addThing({ id: 'visitor', kind: 'fix', u: FIXED.visitor.u, v: FIXED.visitor.v, size: [200, 200], node: visitorNode });
    visitorNode.setRaycast(true);
    visitorNode.onUpdate(() => { visitorNode.glyph.rotation = Math.sin(rt.time.now * 2.2) * 0.06; });
    visitorNode.onTap(() => {
        const v = Daily.visitor();
        if (!v) return;
        VoiceService.playBloop(1.2);
        const s = nearSide(hero, visitor, 0.1);
        walkTo(s.u, s.v, () => say({ title: v.who.name, text: v.who.hello, action: { caption: '好啊 ›', fn: () => startTask(v.task) }, seconds: 12 }));
    });

    function refreshFixed() {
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
        const fresh = syncItems();
        refreshFixed(); refreshBag(); refreshDot();
        if (fresh.length) announce(fresh);
    };
    function announce(fresh) {
        say({ title: '帶回來了！', text: fresh.map(f => '「' + f.name + '」').join('、') + '放在帳篷前面了。按著它，可以搬去你喜歡的地方。' + (fresh.stowed ? '其他 ' + fresh.stowed + ' 樣先放在背包裡。' : ''), seconds: 12 });
    }
    screen.open = () => {
        hero.node.avatar.setLook(myLook());
        hero.u = HERO_HOME.u; hero.v = HERO_HOME.v;
        hero.target = null; hero.then = null; hero.walking = false;
        put(hero);
        hero.node.avatar.play('wave');
        for (const s of [bagSheet, askSheet, todaySheet, fireSheet]) s.hide();
        const fresh = syncItems();
        refreshFixed();
        refreshBag();
        refreshDot();
        resort();
        const owned = ownedFinds((g, l) => Save.stars(g, l)).length;
        if (fresh.length) announce(fresh);
        else if (!owned) say({ title: '這裡是你的營地', text: '按「出發」去島上闖關，每過一關新的，就會帶一樣東西回來擺。', seconds: 12 });
        else hush();
    };
    screen.onDisable(() => { hero.target = null; hero.walking = false; steer.keys = {}; stickEnd(); });

    // 除錯：items（地上的擺設）、hero、tapGround(u, v)、tapItem(id)、moveItem(id, u, v)（走跟拖一樣的路）、stow(id)／takeOut(id)（背包）、
    // openToday()／openFire()／openBag()／startTask(kind)、ask（現在那一題）、answer(對不對)、bubble（最後講的話）、fixed、center(id)（螢幕座標）、layout().problems
    screen.game = {
        get items() { return items().map(t => ({ id: t.id, u: t.u, v: t.v, node: t.node })); },
        get hero() { return { u: hero.u, v: hero.v, walking: !!hero.target, avatar: hero.node.avatar }; },
        get bubble() { return bubble.active ? lastSay : null; },
        get bag() { return bagged().map(f => f.id); },
        get sheets() { return { bag: bagSheet.open, ask: askSheet.open, today: todaySheet.open, fire: fireSheet.open }; },
        get today() { return todayNodes.map(n => n.task); },
        get fireCards() { return fireNodes.map(n => n.findId); },
        get asking() { return asking ? { title: asking.options.title, text: asking.options.text, solved: asking.solved, wrong: asking.wrong, fact: asking.options.fact } : null; },
        get fixed() { return { bottle: bottleNode.active, visitor: visitorNode.active, plant: Daily.plant() }; },
        tapGround(u, v) { hush(); walkTo(u, v); },
        steer(x, y) { steerBy(x, y); },
        get steering() { return { x: steer.x, y: steer.y, stick: !!steer.stick }; },
        tapItem(id) { const t = itemOf(id); if (t) tellItem(t); return !!t; },
        moveItem(id, u, v) { const t = itemOf(id); if (!t) return false; t.u = u; t.v = v; settle(t); return true; },
        stow(id) { const t = itemOf(id); if (t) stow(t); return !!t; },
        takeOut(id) { const f = findById(id); return !!f && takeOut(f); },
        arrive() { if (hero.target) { hero.u = hero.target.u; hero.v = hero.target.v; } },
        openToday, openFire, openBag, tendPlant, openBottle, openQuiz,
        startTask(kind) { const t = Daily.tasks().find(x => x.kind === kind); if (t) startTask(t); return !!t; },
        answer(right) { const n = askNodes.find(b => !!b.right === !!right && b.alpha > 0.5); if (n) n.emit('pointertap', { stopPropagation() {} }); return !!n; },
        center(id) { const t = things.find(x => x.id === id); if (!t) return null; const p = t.node.toWorld(0, t.size[1] * 0.4); return { x: p.x, y: p.y }; },
        layout() {
            const problems = [];
            for (const t of items()) {
                const box = ITEM_BOX * scaleAt(t.v);
                if (box < 110) problems.push(t.id + ' 的點擊框只有 ' + Math.round(box));
                if (t.u < 0 || t.u > 1 || t.v < 0 || t.v > 1) problems.push(t.id + ' 跑出地面');
                const top = t.node.toWorld(0, ITEM_BOX * ITEM_FILL);
                for (const b of [go, bookButton, bagButton]) if (b.containsWorld(top)) problems.push(t.id + ' 壓到右上的鈕');
            }
            return { problems, ground: { w: GW, h: GH }, count: items().length };
        }
    };
    return screen;
}
