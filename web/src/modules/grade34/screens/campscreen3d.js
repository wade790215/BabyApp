// 【3D 營地】首頁的正式 3D 版（2026-12-25）。網址加 ?camp2d、或建不起 WebGL 時，camp.js 改建舊的 2D 版（camp2d.js）。
// 規則（擺設怎麼排、能不能放、每天的事、固定物各自做什麼、存檔）照 camp2d.js 抄，只有三塊換掉：
//   畫出來、點到哪、鏡頭、遮擋 → camp3d/world3d.js（這支唯一碰得到的 3D 入口）
//   走路、尋路、搖桿、靠近誰 → camp3d/walker.js（純函式）
//   泡泡、HUD、四張面板、字牌、搖桿圈 → screens/camppanels.js（檔頭 14 條「畫面自己要做的事」照做，標在下面 #1～#14）
// 這個畫面沒有不透明的 Pixi 背景：Pixi 在營地時是透明的，下面墊的是 3D 的畫布（world.attach／detach 跟著 onEnable／onDisable）。
// 規格 docs/specs/2026-12-25-營地3D.md（第 2.2、2.3、4 節）；舊的 2D 規格 docs/specs/2026-12-24-格子營地.md。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T } from '../theme.js';
import { Save } from '../save.js';
import { Daily } from '../daily.js';
import { findById, ownedFinds, ownedDeco, STARTERS, STARTER_CELLS, factVisible } from '../finds.js';
import { greetings, starterNote, starterAlso, starterWhere, welcomeExtra, FIXED_HINT } from '../camphints.js';
import { planStarters } from '../starterplan.js';
import { ITEM_ACTS, ITEM_MODELS } from '../itemacts.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap, GROUND_MAX, placeable, spotOfCell, nearestFree, nearestWalk, resolveItems, whyNot, findPath, standFor, footBlocked, keepsReach, clampCamera } from '../campgrid.js';
import { myLook } from '../avatar/mylook.js';
import { createWorld3d } from '../camp3d/world3d.js';
import { createWalker, nearest } from '../camp3d/walker.js';
import { createCampPanels } from './camppanels.js';

const ITEM_FOOT = 0.72;      // 擺設的「腳底」算在格子裡多下面（靠近誰、轉向它用；跟 2D 一樣）。畫的位置是 world3d 自己決定的（0.55）
const FRESH_MAX = 6;         // 一次最多幾樣新的落在地上，再多的先進背包
const FRESH_FROM = [12, 9];  // 新帶回來的從哪一格往外找空位（帳篷前面）
const STICK_DEAD = 0.18;     // 搖桿推不到這麼多不算
const NEAR = 1.45;           // 離多近（格）東西會亮起來
const DRAG_LIFT = 0.6;       // 拖的時候擺設浮起來多高（格；2D 是 60 像素）
const EDGE_SCROLL = 0.12;    // 佈置時拖到離畫面邊多近，鏡頭自己捲
const CARRY_SPEED = 5.4;     // S2：佈置時拖擺設，隊員跑過去舉起來的速度（格／秒；平常走路是 walker 自己的 3.6）
const CARRY_REGOAL = 0.2;    // S2：手指換了格，至少隔幾秒（遊戲時間）才重算一次隊員要站哪
const MIN_ITEM_BOX = 80;     // 擺設在螢幕上點得到的框，寬高各至少幾個設計單位（交給 world.setMinItemBox 補大；layout 也照這個量）
const MIN_ITEM_DRAWN = 60;   // layout 檢查：擺設「畫出來」的框最短邊至少幾個設計單位（點擊框可以補，畫出來的不行）
const ITEM_CHECK_R = 3;      // layout 檢查：只量隊員身邊幾格以內的擺設
const CAM_UP_2D = 70;        // 2D 的鏡頭看隊員頭上多高（camp2d.js followHero 的 -70，設計像素）；佈置時「背包拿出來放哪」要照 2D 的起點算
const LOST_WAIT = 3;         // 3D 的 context 被收走超過幾秒沒還回來，畫面中間出「重新整理」的鈕
const BUBBLE_COVER = 0.3;    // 泡泡蓋到某個固定物框的幾成以上，就改放隊員的左上或右上
const BUBBLE_HYST = 0.1;     // 換位置的遲滯：新位置要好過現在的這麼多才換（蓋住的比例）
const BUBBLE_DWELL = 0.8;    // 換過位置之後至少停幾秒才能再換（走路經過一排東西時不會左右閃）
const MAX_CALLS = 120;      // layout 檢查：draw call 上限
const BUBBLE_W = 0.6, BUBBLE_H = 0.22;      // 泡泡的大小（畫面的比例，跟 2D 一樣）
const BUBBLE_TOP = 0.855, BUBBLE_LOW = 0.12; // 泡泡上緣最高到哪（右上的鈕下面）、下緣最低到哪（字牌上面）
const FIXED_IDS = ['tent', 'sign', 'fire', 'plant', 'bottle', 'visitor', 'ruins'];
// #11 留在畫面的字串（照 camp2d.js 搬）
const WHY = { full: '那一格已經有東西了。', ground: '那裡不能放東西。', path: '放在那裡會把路擋住。', out: '那裡太遠了，放不到。' };
const GREETINGS_N = 6;       // 點隊員輪流念的話有幾句（句子在 camphints.js 的 greetings，看地上和背包有沒有東西）

const K = (c, r) => c + ',' + r;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function create(parent, nav) {
    const map = parseMap(CAMP_MAP);
    const report = msg => { if (window.__g34 && window.__g34.report) window.__g34.report(msg); else console.error(msg); };
    if (!nav || !nav.pixi) throw new Error('nav.pixi 沒有（boot.js 要先給）');
    // 先建 3D（建不起來直接丟錯，這時候還沒建任何 Pixi 節點、沒掛任何監聽，camp.js 接住改建 2D）
    const world = createWorld3d({ map, pixi: nav.pixi, report, look: myLook() });
    // 建到一半丟錯：先把建了一半的畫面節點從 parent 拿掉（ui 的 node.remove()：停協程、放圖、從 parent 拿掉、destroy），
    // 再放掉 3D，然後把錯往外丟給 camp.js 改建 2D。所以 camp.js 那邊不用收，場景樹裡不會留一個關著的 3D 畫面。
    // （screen 要記在外面這一層：build 裡一建好就寫進來，丟錯時才拿得到。）
    let screen = null;
    try {
        build();
        return screen;
    } catch (e) {
        if (screen) try { screen.remove(); } catch (e3) { /* 已經壞了 */ }
        screen = null;
        try { world.dispose(); } catch (e2) { /* 已經壞了 */ }
        throw e;
    }

    function build() {
        screen = ui.screen('G34Camp', parent);       // 不加 background()：3D 在下面
        let mode = 'walk';          // 'walk' | 'decorate'
        let selected = null;        // 佈置時點起來的那一件（擺設的 t）
        let drag = null;            // 佈置時正在拖的 { t, from, cell, why, overBag, edge, at }
        let pan = false;            // 佈置時拖空地移鏡頭
        let fixedTaps = 0;          // 佈置時點到固定物（給了回饋）的次數，除錯用
        let near = null;            // 現在亮著的那一樣 { id, kind, x, y, half, t? }
        let greeting = -1;
        let panels = null;          // HUD 和面板（下面建；先宣告，前面的函式才拿得到）
        let nearKey = '', decorKey = '';      // 亮圈、佈置標記上一次給了什麼（沒變就不重給）
        let decorFrom = null;       // 佈置時背包拿出來的起點：{ base: 2D 的鏡頭中心（格子單位）, t0: 進佈置時 3D 鏡頭看的點 }

        // ----- 地上的擺設：{ id, kind: 'item', find, c, r } -----
        const things = [];
        const items = () => things;
        const itemOf = id => things.find(t => t.id === id) || null;
        const fixedOn = { bottle: false, visitor: false };       // 有 optional 的那兩樣現在出現了沒（其他的一直在）
        const isOn = id => (map.places[id].optional ? !!fixedOn[id] : true);

        /** 現在佔著格子的：擺設，和出現了的瓶子、訪客。without＝不算這一件（正在拖的）。 */
        function occ(without) {
            const o = {};
            for (const t of things) if (t !== without) o[K(t.c, t.r)] = t.id;
            for (const id of FIXED_IDS) {
                const p = map.places[id];
                if (p && p.optional && fixedOn[id]) o[K(p.cells[0], p.cells[1])] = '@' + id;
            }
            return o;
        }
        const walker = createWalker(map, () => occ(drag ? drag.t : null));
        const WALK_SPEED = walker.speed;
        let clock = 0;              // 這個畫面的遊戲時間（onUpdate 的 dt 累加；S2 隔多久重算站位用，不看牆上時鐘）
        let carryGoals = 0;         // S2：拖的時候算過幾次「隊員要站哪」（除錯）
        let noReach = false;        // S2 除錯：假裝隊員走不到（standFor 回 null 那條路），自動檢查「走不到也不卡住」用

        // ----- S2 舉在頭上搬：佈置時拖擺設，隊員跑到手指那一格旁邊，把它頂在頭上 -----
        /** 隊員往拖著的那一件現在那一格的旁邊跑（standFor：四個鄰格裡路最短的；都走不到就不動，擺設照樣跟著手指）。 */
        function carryGoal() {
            if (!drag) return;
            drag.goalAt = clock; drag.goalCell = { c: drag.cell.c, r: drag.cell.r }; drag.goalStale = false;
            carryGoals++;
            const s = noReach ? null : standFor(map, occ(drag.t), drag.cell, walker);
            if (s) walker.goTo({ c: s.c, r: s.r }, () => walker.face('down'), s.path);
            else walker.stop();
            drag.goal = s ? { c: s.c, r: s.r } : null;
        }
        /** 放手、取消之後：隊員腳下如果壓到擺設（拖的時候她可以走過那一件原本的格子），走到 cell 旁邊；沒有那種格子就走到最近能站的地方。 */
        function stepAside(cell) {
            const o = occ();
            if (!footBlocked(map, o, walker.x, walker.y)) return;
            const s = cell ? standFor(map, o, cell, walker) : null;
            if (s) walker.goTo({ c: s.c, r: s.r }, null, s.path);
            else walker.walkToPoint({ x: walker.x, y: walker.y });
        }
        /** 拖的那一件收尾：放手（world 的頭上那一份拋回去）、速度換回平常。snap＝馬上收好（離開畫面）。 */
        function carryEnd(snap) {
            world.carry(null, snap ? { snap: true } : undefined);
            walker.speed = WALK_SPEED;
        }

        function dropThing(t) {
            const i = things.indexOf(t);
            if (i >= 0) things.splice(i, 1);
            if (near && near.t === t) near = null;
            if (selected === t) selected = null;
            world.removeItem(t.id);
        }

        // ----- 隊員 -----
        function greet() {
            greeting = (greeting + 1) % GREETINGS_N;
            walker.face('down');
            world.hero.play('cheer');
            VoiceService.playBloop(1.3);
            panels.say({ text: greetings(items().length, panels.bagged().length)[greeting], seconds: 5 });
        }
        function stopWalk() { walker.stop(); }
        const lookAt = t => walker.lookAt(t.c + 0.5, t.r + ITEM_FOOT - 0.3);

        // ----- 搖桿和鍵盤 -----
        const steer = { keys: {}, stick: null };
        const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };
        const keyDir = () => {
            let x = 0, y = 0;
            for (const k in steer.keys) if (steer.keys[k]) { x += KEYS[k][0]; y += KEYS[k][1]; }
            const d = Math.hypot(x, y);
            walker.steer(d ? x / d : 0, d ? y / d : 0);
        };
        function stickEnd() {
            steer.stick = null;
            if (panels) panels.stick.hide();
            if (!Object.keys(steer.keys).some(k => steer.keys[k])) walker.steer(0, 0);
        }
        const steering = () => { const s = walker.steering; return !!(s.x || s.y); };

        // ----- 手指：一層蓋滿畫面的節點接所有的點和拖（#14：要在 createCampPanels 之前建，字牌和搖桿圈才蓋在它上面） -----
        const touch = ui.stretch(ui.child('Touch', screen));
        const tapThing = id => {
            if (id === 'hero') { greet(); return; }
            VoiceService.playTap();
            const t = itemOf(id);
            if (t) tellItem(t);
            else if (map.places[id]) goPlace(id);
        };
        /** 手指下面的地面（格子單位小數）→ 那一格，夾在地圖裡（跟 2D 一樣）；手指在天空（打不到地面）回 null。 */
        function clampedCell(global) {
            const pt = world.pointAt(global);
            if (!pt) return null;
            return { c: clamp(Math.floor(pt.x), 0, map.cols - 1), r: clamp(Math.floor(pt.y), 0, map.rows - 1) };
        }
        function dragTo(global) {
            const t = drag.t;
            drag.at = { x: global.x, y: global.y };
            const cell = clampedCell(global);
            if (cell) {
                drag.cell = cell;
                drag.why = whyNot(map, occ(t), cell.c, cell.r);
            } else drag.why = 'out';       // 拖到天上：留在上一格、算放不下
            world.placeItem(t.id, drag.cell.c, drag.cell.r);
            // S2：手指換了格就重算隊員要站哪（太密的話先記著，onUpdate 等滿 CARRY_REGOAL 秒再算）
            if (!drag.goalCell || drag.goalCell.c !== drag.cell.c || drag.goalCell.r !== drag.cell.r) {
                if (clock - drag.goalAt >= CARRY_REGOAL) carryGoal(); else drag.goalStale = true;
            } else drag.goalStale = false;
            const bag = panels.buttons.bag, over = bag.containsWorld(global);
            drag.overBag = over;
            bag.setFace(over ? T.yellow : T.panel, over ? T.dark : T.ink);       // #8
            const edge = world.edgeOf(global, EDGE_SCROLL);
            // #8：手指在背包上不往「背包那一邊」捲。背包在畫面頂端，edgeOf 的慣例是頂端＝+1（edgeScroll 的 ey > 0＝往畫面上方），
            // 所以壓掉的是 y > 0（2D 是 camp2d.js 的 v > 1 - EDGE_SCROLL && !over，同一邊）
            drag.edge = { x: edge.x, y: edge.y > 0 && over ? 0 : edge.y };
        }
        function dragEnd() {
            const d = drag, t = d.t;
            drag = null;
            carryEnd();             // S2：頭上那一份拋回去（收進背包時 world.removeItem 會直接收掉）
            world.liftItem(t.id, 0);
            world.wobble(mode === 'decorate');
            panels.buttons.bag.setFace(T.panel, T.ink);       // #8
            if (d.overBag) { stow(t); return; }
            if (d.why) {
                world.placeItem(t.id, d.from.c, d.from.r);
                world.shake(t.id);
                VoiceService.playBloop(0.7);
                panels.say({ text: WHY[d.why] || WHY.out, seconds: 4 });
                // S2：放不下＝擺設飛回原本那一格，她停下來想一下（不用 sad，免得像在罰她）
                walker.stop();
                stepAside(d.from);
                world.hero.play('think');
                return;
            }
            settle(t, d.cell);
            // S2：放下的動作；她如果還在路上（或剛好踩在那一格），改走到那一件旁邊
            world.hero.play('putdown');
            if (walker.path || footBlocked(map, occ(), walker.x, walker.y)) {
                const s = standFor(map, occ(), d.cell, walker);
                if (s) walker.goTo({ c: s.c, r: s.r }, () => walker.face('down'), s.path);
                else stepAside(null);
            }
        }
        /** 搖桿：手指移動的量換成 3D 畫布上的方向（直拿時 Pixi 轉了 90 度，用 world.stage.viewOf 才是眼睛看到的上下左右）。 */
        function viewDelta(global) {
            const a = world.stage.viewOf({ x: steer.stick.x, y: steer.stick.y }), b = world.stage.viewOf(global);
            return { dx: b.x - a.x, dy: b.y - a.y };
        }
        const touchDrag = ui.draggable(touch, {
            onTap: e => {
                if (mode === 'decorate') {
                    const id = world.pick(e.global, ['item']), t = id ? itemOf(id) : null;
                    if (t) { selected = selected === t ? null : t; VoiceService.playTap(); return; }
                    if (selected) {
                        // 點在帳篷、告示板這些固定物看得到的形狀上：射線會穿過去打到後面的地面，不能把東西搬去那裡。那件晃一下、維持選取
                        if (world.pick(e.global, ['fix'])) { world.shake(selected.id); VoiceService.playBloop(0.7); panels.say({ text: WHY.ground, seconds: 4 }); return; }
                        const pt = world.pointAt(e.global);
                        moveItem(selected, pt ? Math.floor(pt.x) : -1, pt ? Math.floor(pt.y) : -1);
                        return;
                    }
                    // 點（不是拖）帳篷、告示板這些固定物：它晃一下、說不能搬。拖它還是移鏡頭（onBegin 的 panStart）
                    const fid = world.pick(e.global, ['fix']);
                    if (fid) { world.bounce(fid); VoiceService.playBloop(0.7); panels.say({ text: FIXED_HINT, seconds: 4 }); fixedTaps++; }
                    return;
                }
                const id = world.pick(e.global);
                panels.hush();       // #3
                if (id) tapThing(id);
                // 這裡刻意跟 2D 不一樣（就算 2D 會照原路走完也不跟）：正在走去某個固定物（goPlace）的途中點地面，walkToPoint 會換成走到新點、
                // 原本那件事不做了。小孩點了別的地方就是改主意了，跟著手指走比較合理，走到一半突然開出一張面板反而嚇人。
                // （2026-12-25 獨立檢查回報 2D 會照樣走到固定物並做事；同一天用真的滑鼠在 camp2d 重試，2D 也是換成走到新點，沒有重現。）
                else { const pt = world.pointAt(e.global); if (pt) walker.walkToPoint(pt); }
            },
            onBegin: e => {
                if (mode === 'decorate') {
                    const id = world.pick(e.global, ['item']), t = id ? itemOf(id) : null;
                    if (t) {
                        drag = { t, from: { c: t.c, r: t.r }, cell: { c: t.c, r: t.r }, why: '', overBag: false, edge: { x: 0, y: 0 }, at: { x: e.global.x, y: e.global.y },
                            goal: null, goalCell: null, goalAt: -1e9, goalStale: false };
                        selected = null;
                        world.liftItem(t.id, DRAG_LIFT);
                        // S2：隊員兩手舉起、跑過去（離得近就頂到頭上，遠了擺設照樣跟著手指）
                        world.carry(t.id);
                        walker.speed = CARRY_SPEED;
                        carryGoal();
                        world.wobble(true, t.id);
                        panels.hush();       // #3
                        VoiceService.playTap();
                    } else pan = world.panStart(e.global);
                    return;
                }
                steer.stick = panels.stick.show(e.global);
            },
            onDrag: e => {
                if (drag) { dragTo(e.global); return; }
                if (pan) { world.panMove(e.global); return; }
                if (!steer.stick) return;
                const v = viewDelta(e.global), d = Math.hypot(v.dx, v.dy);
                const reach = Math.min(d, steer.stick.r), k = d > 0 ? reach / d : 0;
                panels.stick.knob(v.dx * k, v.dy * k);
                if (d < steer.stick.r * STICK_DEAD) walker.steer(0, 0);
                else walker.steer(v.dx / d * reach / steer.stick.r, -v.dy / d * reach / steer.stick.r);
            },
            onEnd: () => { if (drag) dragEnd(); pan = false; world.panEnd(); stickEnd(); },
            onCancel: () => { if (drag) { drag.why = drag.why || 'out'; drag.overBag = false; dragEnd(); } pan = false; world.panEnd(); stickEnd(); }
        });

        // ----- HUD 和面板 -----
        // #13：host 一律包一層（函式是後面才宣告的）
        panels = createCampPanels(screen, nav, {
            takeOut: f => takeOut(f),
            tendPlant: () => tendPlant(),
            refreshFixed: () => refreshFixed(),
            mode: () => mode,
            groundCount: () => items().length,
            setMode: next => setMode(next)
        });

        /** #5：畫面這一半——停下走路、放掉搖桿（連圈圈）、鍵盤歸零、清掉選到的和拖到一半的、鏡頭；最後交給 panels。 */
        function setMode(next) {
            const back = drag ? drag.from : null;
            if (drag) { world.liftItem(drag.t.id, 0); world.placeItem(drag.t.id, drag.from.c, drag.from.r); panels.buttons.bag.setFace(T.panel, T.ink); }
            carryEnd();             // S2：拖到一半按「完成」：頭上那一件飛回原本那一格、手放下、速度換回來
            mode = next;
            const on = mode === 'decorate';
            selected = null; drag = null; pan = false; world.panEnd();
            stopWalk(); steer.keys = {}; stickEnd(); walker.steer(0, 0);
            if (back) stepAside(back);      // 她剛好站在那一件原本的格子上：讓開
            // 進佈置時記下「2D 這時候鏡頭看哪一格」和 3D 鏡頭看的點：之後背包拿出來的起點＝2D 的那一點＋3D 鏡頭後來移了多少（見 takeOut）
            decorFrom = on ? { base: cam2dCells(), t0: world.cameraTarget } : null;
            world.setCameraMode(on ? 'decorate' : 'walk');
            world.wobble(on);
            world.marks.decor({}); decorKey = '';
            world.marks.near(null); nearKey = '';
            panels.setMode(next);
        }

        const onKey = down => ev => {
            const k = ev.key && ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
            if (!screen.activeInHierarchy || panels.anyOpen()) return;       // #4
            if (down && (k === ' ' || k === 'Enter') && near && mode === 'walk') { ev.preventDefault(); tapThing(near.id); return; }
            if (!KEYS[k] || mode !== 'walk') return;
            if (down) ev.preventDefault();
            steer.keys[k] = down;
            keyDir();
        };

        // ----- 擺設 -----
        function tellItem(t) {
            const find = t.find, shown = factVisible(find, Daily.draft);
            const at = standFor(map, occ(), { c: t.c, r: t.r }, walker);
            const arrived = () => {
                lookAt(t);
                if (!actItem(t)) { world.bounce(t.id); VoiceService.playBloop(1.1); }       // 有互動的（itemacts.js）做它自己的事，沒有的照舊彈一下
                if (find.starter) { panels.say({ title: find.name, text: find.fact, seconds: 10 }); return; }       // 基本擺設不在圖鑑裡：沒有「看過」、沒有圖鑑的鈕
                Save.markSeen(find.id);       // #9
                panels.refreshDot();
                panels.say({ title: find.name, text: shown ? find.fact : '（這一樣的小知識，等大人看過就會出現。）', action: { caption: '看圖鑑 ›', fn: () => nav.show('book', { find: find.id }) }, seconds: 12 });
            };
            if (at) walker.goTo(at, arrived, at.path); else arrived();
        }
        // 擺設的互動（S3a）：itemacts.js 的 tap 做動作、sfx 出聲（world 不出聲）。沒登記的、做不起來的回 false，由呼叫的人彈一下
        const pianoAt = {};
        function actSound(id, s) {
            if (!s) return;
            let rate = s[1];
            if (Array.isArray(rate)) { const n = pianoAt[id] | 0; rate = rate[n % rate.length]; pianoAt[id] = n + 1; }
            const times = s[2] || 1, gap = s[3] || 0.12;
            for (let i = 0; i < times; i++) {
                if (i === 0) VoiceService.playEffect(s[0], rate);
                else setTimeout(() => VoiceService.playEffect(s[0], rate), i * gap * 1000);
            }
        }
        function actItem(t) {
            const a = ITEM_ACTS[t.id];
            if (!a || !a.tap) return false;
            const ok = world.itemAct(t.id, a.tap, ev => { if (ev === 'land' && a.land) VoiceService.playEffect(a.land[0], a.land[1]); });
            if (!ok) return false;
            actSound(t.id, a.sfx);
            return true;
        }
        function addItem(find, cell, fresh) {
            const t = { id: find.id, kind: 'item', find, c: cell.c, r: cell.r };
            // 新帶回來的從上面落下來（2D 是 0.25 秒起、一件晚 0.18 秒）；落地的木頭聲照 2D
            const o = fresh ? { drop: 0.25 + (fresh - 1) * 0.18, onLand: () => VoiceService.playBloop(0.9) } : {};
            if (ITEM_MODELS[find.id]) o.model = ITEM_MODELS[find.id];          // S3b：這幾件畫成立體模型（?nomodel 時 world 不理）
            const ok = world.addItem(find.id, find.icon, cell.c, cell.r, o);
            // 3D 放不上去也照樣記進 things：存檔裡它就在這一格（規則照算它佔著，跟 2D 一樣），
            // layout() 的「在清單上、3D 裡沒有」才抓得到（以前不記，存檔有、地上沒有，layout 看不出來）
            if (!ok) console.warn('[G34] 3D 營地放不下擺設 ' + find.id);
            const act = ITEM_ACTS[find.id];
            if (ok && act) { if (act.idle) world.itemIdle(find.id, act.idle); if (act.light) world.itemLight(find.id, true); }
            things.push(t);
            return t;
        }
        function settle(t, cell) {
            t.c = cell.c; t.r = cell.r;
            world.placeItem(t.id, cell.c, cell.r);
            world.bounce(t.id);
            VoiceService.playBloop(0.8);
            const spot = spotOfCell(map, cell.c, cell.r);
            Save.placeItem(t.id, spot.u, spot.v);
        }
        /** 把一件搬到某一格（佈置模式點兩下、除錯都走這裡）。回 { ok, why }。 */
        function moveItem(t, c, r) {
            const why = c === t.c && r === t.r ? '' : whyNot(map, occ(t), c, r);
            if (why) { world.shake(t.id); VoiceService.playBloop(0.7); panels.say({ text: WHY[why], seconds: 4 }); return { ok: false, why }; }
            settle(t, { c, r });
            return { ok: true, why: '' };
        }
        function stow(t) {
            Save.bagItem(t.id);
            dropThing(t);
            VoiceService.playPage();
            panels.refreshBag();       // #9
            panels.say({ text: '「' + t.find.name + '」收進背包了。想拿出來就按「背包」。', seconds: 5 });
        }
        /** 照存檔把地上的擺設排好（照 camp2d.js 的 syncItems）。回這次新放的。 */
        function syncItems() {
            const owned = ownedDeco((g, l) => Save.stars(g, l));
            const ownedIds = {};
            for (const f of owned) ownedIds[f.id] = true;
            const once = {};
            for (const t of items().slice()) {
                if (!ownedIds[t.id] || !Save.spot(t.id) || Save.spot(t.id).bag || once[t.id]) dropThing(t);
                once[t.id] = true;
            }
            const entries = [];
            for (const f of owned) { const s = Save.spot(f.id); if (s && !s.bag) entries.push({ id: f.id, u: s.u, v: s.v, at: s.at, auto: !!f.starter && !(s.at > 0) }); }
            const solved = resolveItems(map, entries), taken = solved.taken;
            const fresh = [], starters = [], starterBagged = [];
            let stowed = 0, count = entries.length;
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
                const cell = count < GROUND_MAX && fresh.length < FRESH_MAX ? nearestFree(map, FRESH_FROM[0], FRESH_FROM[1], taken) : null;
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
                else if (!drag || drag.t !== had) { had.c = cell.c; had.r = cell.r; world.placeItem(had.id, cell.c, cell.r); }
            }
            fresh.stowed = stowed;
            fresh.starters = starters; fresh.starterBagged = starterBagged;
            fresh.starterWhere = starterWhere(plan.placed);
            return fresh;
        }

        // ----- 背包（#1 的面板在 camppanels；拿出來的規則在這裡） -----
        /** 2D 的鏡頭這時候看的那一點（格子單位）：camp2d.js 的 followHero（隊員頭上 CAM_UP_2D、停著不往前看）＋ clampCamera，
         *  畫面大小用這個畫面自己的設計座標（2D 的 Stage 貼滿畫面，一樣大）。 */
        function cam2dCells() {
            const r = screen.rect, TW = map.tile.w, TH = map.tile.h;
            const vw = r && r.width > 0 ? r.width : 1600, vh = r && r.height > 0 ? r.height : 900;
            const c = clampCamera(walker.x * TW, walker.y * TH - CAM_UP_2D, vw, vh, map.w, map.h);
            return { x: c.x / TW, y: c.y / TH };
        }
        /** 背包拿出來從哪一格往外找空位，[c, r]。
         *  平常：隊員下面那一格（跟 2D 一樣）。佈置時：2D 是「鏡頭中心那一格」，而 2D 的鏡頭看的是隊員頭上，所以起點落在隊員上面一列；
         *  3D 的鏡頭看的是隊員本人，直接拿 cameraTarget 會從隊員站的那一格開始找。所以照 2D 算進佈置那一刻的起點，
         *  之後 3D 鏡頭拖了、捲了多少就跟著挪多少（兩邊的拖法本來就不一樣大，拖過之後不會一格不差）。 */
        function takeOutFrom() {
            if (mode !== 'decorate') return [Math.floor(walker.x), Math.floor(walker.y) + 1];
            const ct = world.cameraTarget, d = decorFrom || { base: ct, t0: ct };
            const moved = v => (Math.abs(v) < 1e-3 ? 0 : v);       // 鏡頭的小數雜訊不算移動（2D 的起點常常剛好落在整數格線上，差一點點就 floor 到隔壁）
            return [Math.floor(d.base.x + moved(ct.x - d.t0.x)), Math.floor(d.base.y + moved(ct.y - d.t0.y))];
        }
        /** 哪些格子可以放：2D 的（院子裡、本來能擺、沒東西）再加兩條，2D 運氣不好時會犯、3D 不犯：
         *  不放在隊員腳底踩著的格（放了 layout 會報「隊員站在擋路的格子裡」）、不放在會把路堵住的格（跟拖過去放的 whyNot 'path' 同一條）。 */
        function takeOutFits(o) {
            const under = footBlocked(map, o, walker.x, walker.y);
            return (c, r) => {
                if (!placeable(map, c, r) || o[K(c, r)]) return false;
                const k = K(c, r);
                o[k] = '?';
                const stepsOn = !under && footBlocked(map, o, walker.x, walker.y);
                delete o[k];
                return !stepsOn && keepsReach(map, o, c, r);
            };
        }
        function takeOut(find) {
            if (items().length >= GROUND_MAX) { panels.bagNote('地上放滿了，先收幾樣進背包。'); return false; }
            const cell = nearestFree(map, ...takeOutFrom(), null, takeOutFits(occ()));
            if (!cell) { panels.bagNote('地上沒有空位了。'); return false; }
            const spot = spotOfCell(map, cell.c, cell.r);
            Save.placeItem(find.id, spot.u, spot.v);
            const t = addItem(find, cell, 1);
            panels.refreshBag();
            if (mode === 'decorate' && t) selected = t;
            return true;
        }

        // ----- 固定在地圖上的：帳篷、告示板、營火、盆栽、瓶子、訪客、石頭迷宮 -----
        const acts = {};
        /** 走到那樣東西前面、轉過去、做它的事。 */
        function goPlace(id) {
            const p = map.places[id];
            panels.hush();       // #3
            walker.goTo({ c: p.stand[0], r: p.stand[1] }, () => { walker.face(p.face); if (acts[id]) acts[id](); });
        }
        // #10：告示板、營火、瓶子先 playPage 再開面板
        acts.tent = () => { VoiceService.playPage(); nav.show('dressup'); };
        acts.sign = () => { VoiceService.playPage(); panels.openToday(); };
        acts.ruins = () => { VoiceService.playPage(); nav.show('build'); };
        acts.fire = () => { VoiceService.playPage(); if (world && world.ambient) world.ambient.burst('fire'); panels.openFire(); };
        acts.plant = () => {
            const before = Daily.plant();
            const now = before.watered || before.grown ? before : Daily.water();
            world.setFixedIcon('plant', now.info.icon);
            world.bounce('plant');
            VoiceService.playBloop(1.2);
            const grew = now.stage > before.stage;
            panels.say({
                title: '小盆栽：' + now.info.name,
                text: (grew ? '澆水了！' : now.grown ? '它長大了，不用再澆水。' : '今天澆過水了，明天再來看看。') + (now.showFact ? now.info.fact : ''),
                seconds: 10
            });
        };
        const tendPlant = () => goPlace('plant');
        acts.bottle = () => { VoiceService.playPage(); panels.openBottle(); };
        acts.visitor = () => {
            const v = Daily.visitor();
            if (!v) return;
            VoiceService.playBloop(1.2);
            panels.say({ title: v.who.name, text: v.who.hello, action: { caption: '好啊 ›', fn: () => panels.startTask(v.task) }, seconds: 12 });      // #10
        };
        function refreshFixed() {
            const tasks = Daily.tasks();
            const b = Daily.bottle();
            fixedOn.bottle = tasks.some(t => t.kind === 'bottle') && !!b;
            world.setFixedActive('bottle', fixedOn.bottle);
            const v = Daily.visitor();
            fixedOn.visitor = !!v;
            world.setFixedActive('visitor', fixedOn.visitor);
            if (v) world.setFixedIcon('visitor', v.who.icon);
            world.setFixedIcon('plant', Daily.plant().info.icon);
        }

        // ----- 靠近誰、字牌、亮圈 -----
        const fixedPos = world.fixed;        // 位置不會變，記一份（每幀拿會一直生物件）
        function nearList() {
            const list = [];
            for (const id of FIXED_IDS) {
                const p = map.places[id];
                if (!p || !isOn(id)) continue;
                const cl = p.cells;
                list.push({ id, kind: 'fix', x: cl[0] + cl[2] / 2, y: cl[1] + cl[3] - 0.12, half: cl[2] / 2 });
            }
            for (const t of things) list.push({ id: t.id, kind: 'item', t, x: t.c + 0.5, y: t.r + ITEM_FOOT, half: 0.5 });
            return list;
        }
        function nearName(n) {      // #1
            if (n.kind === 'item') return n.t.find.name;
            if (n.id === 'visitor' && Daily.visitor()) return Daily.visitor().who.name;
            return map.places[n.id].label;
        }
        function showNearMark() {
            let key = '';
            let args = null;
            if (mode === 'walk' && near) {
                if (near.kind === 'item') args = [near.t.c + 0.5, near.t.r + 0.55, 0.62, 0.32];
                else {
                    const f = fixedPos[near.id] || { x: near.x };
                    args = [f.x, near.y - 0.3, Math.min(1.5, near.half + 0.2), 0.35];
                }
                key = args.join(',');
            }
            if (key === nearKey) return;
            nearKey = key;
            if (args) world.marks.near(args[0], args[1], args[2], args[3]); else world.marks.near(null);
        }
        function showDecor() {
            let o = {};
            if (mode === 'decorate') {
                const focus = drag ? drag.cell : selected ? { c: selected.c, r: selected.r } : null;
                o = {
                    focus,
                    cell: drag ? { c: drag.cell.c, r: drag.cell.r, ok: !drag.why } : null,
                    selected: selected && !drag ? { c: selected.c, r: selected.r } : null
                };
            }
            const key = JSON.stringify(o);
            if (key === decorKey) return;
            decorKey = key;
            world.marks.decor(o);
        }

        // ----- 泡泡跟著隊員（camppanels 的泡泡是固定在上面中間的；平常每幀照隊員頭頂挪錨點，佈置時放回上面中間） -----
        // 三個候選：頭上（優先）、左上、右上。頭上那個蓋到某個固定物（帳篷是換造型的入口）的螢幕框超過 BUBBLE_COVER，
        // 就挑三個裡蓋得最少的；換位置有遲滯（BUBBLE_HYST），走路時不會每幀左右跳。都夾在畫面裡、HUD 的鈕下面、字牌上面。
        const BUBBLE_SPOTS = ['head', 'left', 'right'];
        const bubblePos = { u: 0.2, v: 0.635, spot: 'head', switches: 0, was: false, cover: 0, since: 0 };
        /** 一個 Pixi global 的框（{x0,y0,x1,y1}）換成這個畫面錨點的比例（y 往上）。 */
        function fracBox(g) {
            const r = screen.rect;
            const pts = [[g.x0, g.y0], [g.x1, g.y0], [g.x0, g.y1], [g.x1, g.y1]].map(q => screen.fromWorld({ x: q[0], y: q[1] }));
            const us = pts.map(p => (p.x - r.xMin) / r.width), vs = pts.map(p => (p.y - r.yMin) / r.height);
            return { u0: Math.min.apply(null, us), u1: Math.max.apply(null, us), v0: Math.min.apply(null, vs), v1: Math.max.apply(null, vs) };
        }
        /** 泡泡候選位置蓋到固定物的比例：每個固定物（出現著的）被蓋住的面積 ÷ 它自己的面積，取最大的。 */
        function bubbleCover(u0, v0, boxes) {
            let worst = 0;
            for (const b of boxes) {
                const a = (b.u1 - b.u0) * (b.v1 - b.v0);
                if (a <= 1e-9) continue;
                const w = Math.min(b.u1, u0 + BUBBLE_W) - Math.max(b.u0, u0), h = Math.min(b.v1, v0 + BUBBLE_H) - Math.max(b.v0, v0);
                if (w > 0 && h > 0) worst = Math.max(worst, w * h / a);
            }
            return worst;
        }
        function placeBubble(dt) {
            const b = panels.bubble;
            bubblePos.since += dt || 0;
            if (!b.active) { bubblePos.was = false; return; }
            const fresh = !bubblePos.was;       // 剛冒出來（新的一句）：不看遲滯，直接挑最好的
            bubblePos.was = true;
            let u0 = 0.2, v0 = 0.635, spot = 'head', cover = 0;
            // 佈置時鏡頭不跟著她、泡泡講的是「放不下」這種提示：回到 2D 的位置（上面中間）
            const head = mode === 'walk' ? world.screenOfPoint(walker.x, walker.y, (world.hero.height || 1.25) + 0.12) : null;
            const r = screen.rect;
            if (head && r && r.width > 0 && r.height > 0) {
                const p = screen.fromWorld(head);
                const u = (p.x - r.xMin) / r.width, v = (p.y - r.yMin) / r.height;      // fromWorld 的 y 往上，正好是錨點的方向
                const vv = clamp(v + 0.02, BUBBLE_LOW, BUBBLE_TOP - BUBBLE_H);
                const at = {
                    head: clamp(u - BUBBLE_W / 2, 0.02, 0.98 - BUBBLE_W),
                    left: clamp(u + 0.08 - BUBBLE_W, 0.02, 0.98 - BUBBLE_W),       // 泡泡大半在她左邊，右端還在她頭上一點
                    right: clamp(u - 0.08, 0.02, 0.98 - BUBBLE_W)
                };
                const boxes = [];
                for (const id of FIXED_IDS) {
                    if (!map.places[id] || !isOn(id)) continue;
                    const g = globalBox(world.boxOf(id));
                    if (g) boxes.push(fracBox(g));
                }
                const score = {};
                for (const s of BUBBLE_SPOTS) score[s] = bubbleCover(at[s], vv, boxes);
                // 成本：頭上沒蓋超過三成就當作 0（優先）；其他照蓋住的比例
                const cost = s => (s === 'head' && score.head <= BUBBLE_COVER ? 0 : score[s]);
                let best = 'head';
                for (const s of BUBBLE_SPOTS) if (cost(s) < cost(best) - 1e-6) best = s;
                spot = bubblePos.spot;
                if (fresh || (best !== spot && bubblePos.since >= BUBBLE_DWELL && cost(best) < cost(spot) - BUBBLE_HYST)) spot = best;
                u0 = at[spot]; v0 = vv; cover = score[spot];
            } else spot = 'top';
            if (spot !== bubblePos.spot) { if (!fresh) bubblePos.switches++; bubblePos.spot = spot; bubblePos.since = 0; }
            if (fresh) bubblePos.switches = 0;
            bubblePos.cover = cover;
            if (Math.abs(u0 - bubblePos.u) < 0.004 && Math.abs(v0 - bubblePos.v) < 0.004) return;
            bubblePos.u = u0; bubblePos.v = v0;
            ui.anchor(b, [u0, v0], [u0 + BUBBLE_W, v0 + BUBBLE_H]);
        }

        // ----- 螢幕上的框 -----
        // world.boxOf 回 3D 畫布座標（沒轉的邏輯像素）的 { x0, y0, x1, y1 }；有 setMinItemBox 之後 x0～y1 是補過的框，
        // 另外多 x、y、w、h（同一個框）和 drawn（照畫出來大小的框，一樣有 x0～y1）。直拿時畫布座標跟 Pixi global 差 90 度，所以一律走 globalOf。
        /** world.boxOf 回的框換成 Pixi global 的 { x0, y0, x1, y1 }（四個角各自轉，取外框）。沒有 x0 只有 x/y/w/h 的就當成已經是 global。 */
        function globalBox(b) {
            if (!b) return null;
            if (b.x0 !== undefined) {
                const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(q => world.stage.globalOf(q[0], q[1]));
                const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
                return { x0: Math.min.apply(null, xs), y0: Math.min.apply(null, ys), x1: Math.max.apply(null, xs), y1: Math.max.apply(null, ys) };
            }
            if (b.w !== undefined) return { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
            return null;
        }
        /** 螢幕 1 像素（Pixi global）＝這個畫面的設計座標幾個單位。量長度不量 x 分量：直拿時 Pixi 轉了 90 度，只看 x 會變成 0。 */
        function unitsPerPx() {
            const cx = (window.innerWidth || 1600) / 2, cy = (window.innerHeight || 900) / 2;
            const p = screen.fromWorld({ x: cx, y: cy }), a = screen.fromWorld({ x: cx + 100, y: cy });
            return Math.hypot(a.x - p.x, a.y - p.y) / 100 || 1;
        }
        /** #3 擺設的點擊框至少 MIN_ITEM_BOX 個設計單位：換成 Pixi global 的像素交給 world（那邊還沒有這個成員時不叫）。畫面大小變了重給。 */
        let minItemPx = 0;
        function syncMinItemBox() {
            if (typeof world.setMinItemBox !== 'function') return;
            const px = MIN_ITEM_BOX / unitsPerPx();
            if (Math.abs(px - minItemPx) < 0.5) return;
            minItemPx = px;
            world.setMinItemBox(px);
        }

        // ----- 3D 的 context 被收走（舊 iPad 切 App 回來常見）一直沒還回來：畫面中間出一顆大圓鈕，按了重新整理 -----
        // 不自動重新整理（小孩玩到一半會嚇到）；context 回來就收掉。
        const lostState = { for: 0, shown: 0 };
        const reload = ui.roundButtonBase('Reload', screen, T.yellow, [0.5, 0.5], [0, 0], 240).button;
        const reloadText = ui.text('Glyph', reload, '↻', 150, T.dark, { bestFit: [40, 150] });
        ui.inset(reloadText, 30);
        reload.onTap(() => { VoiceService.playPage(); lostState.reloads = (lostState.reloads | 0) + 1; screen.game.reloadNow(); });
        reload.setActive(false);
        function watchLost(dt) {
            const lost = !!(world.stage && world.stage.lost);
            lostState.for = lost ? lostState.for + dt : 0;
            const show = lost && lostState.for > LOST_WAIT;
            if (show !== reload.active) { reload.setActive(show); if (show) lostState.shown++; }
        }

        // ----- 每一幀：走路 → 交給 world → 靠近誰 → 字牌、亮圈 → 畫 -----
        // 每一幀做的事抽成 tick：除錯的 game.simulate 用同一段、用固定的 dt 推（量測不靠牆上時鐘）
        function tick(dt, render) {
            clock += dt;
            if (mode === 'walk') {
                if (steering()) panels.hush();       // #3：推搖桿的每一幀
                const r = walker.step(dt);
                world.hero.set(walker.x, walker.y, walker.angle, r.moved);
                near = nearest(nearList(), walker, NEAR);
            } else {
                near = null;
                if (drag && drag.edge && (drag.edge.x || drag.edge.y)) { world.edgeScroll(drag.edge.x, drag.edge.y, dt); dragTo(drag.at); }
                if (drag && drag.goalStale && clock - drag.goalAt >= CARRY_REGOAL) carryGoal();
                // S2：佈置時隊員也會走（跑去舉拖著的那一件、放完讓開）；沒有路要走時什麼都不動
                const r = walker.step(dt);
                world.hero.set(walker.x, walker.y, walker.angle, r.moved);
            }
            // #2：字牌藏不藏每幀決定
            panels.chip(near && mode === 'walk' && !panels.anyOpen() ? '點一下：' + nearName(near) : null);
            showNearMark();
            showDecor();
            syncMinItemBox();       // 畫面大小變了（轉向、改視窗）就重給；沒變不叫
            world.frame(dt, render === false ? { render: false } : undefined);
            placeBubble(dt);
            watchLost(dt);
        }
        screen.onUpdate(dt => tick(dt));
        // 3D 的畫布跟著這個畫面開關（nav.show 會先關掉別的畫面再開要去的那個，所以切走的每一條路都會走 onDisable）
        screen.onEnable(() => { world.attach(); minItemPx = 0; syncMinItemBox(); });

        /** #7：存檔因為同步變了：只把地上的東西和幾個鈕對一次，不動隊員、不關面板。 */
        screen.refresh = () => {
            const fresh = syncItems();
            refreshFixed(); panels.refreshBag(); panels.refreshDot();
            if (fresh.length) announce(fresh);
        };
        function announce(fresh) {
            panels.say({ title: '帶回來了！', text: fresh.map(f => '「' + f.name + '」').join('、') + '放在帳篷前面了。想搬去別的地方就按「佈置」。' + (fresh.stowed ? '其他 ' + fresh.stowed + ' 樣先放在背包裡。' : '') + starterAlso(fresh.starters, fresh.starterBagged), seconds: 12 });
        }
        /** #6：先自己的 setMode('walk')，再 hideAll、refreshBag、refreshDot，最後歡迎詞／announce／hush。 */
        screen.open = () => {
            world.attach();       // onEnable 已經叫過；直接 open（沒經過 setActive）時保險
            syncMinItemBox();
            world.hero.setLook(myLook());
            setMode('walk');
            walker.place(map.home.c + 0.5, map.home.r + 0.5);
            walker.face('down');
            world.hero.place(walker.x, walker.y, walker.angle);
            world.hero.play('wave');
            panels.hideAll();
            const fresh = syncItems();
            refreshFixed();
            panels.refreshBag();
            panels.refreshDot();
            world.follow(null, null, { snap: true });
            const owned = ownedFinds((g, l) => Save.stars(g, l)).length;
            if (fresh.length) announce(fresh);
            else if (!owned) panels.say({ title: '這裡是你的營地', text: '按著畫面拖就可以走。按「出發」去島上闖關，每過一關新的，就會帶一樣東西回來擺。' + welcomeExtra(fresh.starters.length, fresh.starterBagged.length), seconds: 12 });
            else if (fresh.starters.length || fresh.starterBagged.length) panels.say({ title: '營地多了新東西', text: starterNote(fresh.starters, fresh.starterBagged, fresh.starterWhere), seconds: 12 });
            else panels.hush();
        };
        screen.onDisable(() => {
            stopWalk(); steer.keys = {}; stickEnd(); walker.steer(0, 0);
            if (drag) {      // 拖到一半離開：放回原本那一格（觸控層自己的 onDisable 通常已經先收掉了）
                world.liftItem(drag.t.id, 0);
                world.placeItem(drag.t.id, drag.from.c, drag.from.r);
                panels.buttons.bag.setFace(T.panel, T.ink);      // #8
            }
            drag = null; pan = false; world.panEnd();
            // S2：馬上收好（畫面關著不會再推時間）：頭上那一件回去、手放下、速度換回來；她踩在擺設上（拖的時候可以走過擺設原本的格子）就直接站到最近能站的格子
            carryEnd(true);
            if (footBlocked(map, occ(), walker.x, walker.y)) {
                const c = nearestWalk(map, occ(), Math.floor(walker.x), Math.floor(walker.y));
                if (c) { walker.place(c.c + 0.5, c.r + 0.5); world.hero.place(walker.x, walker.y, walker.angle); }
            }
            world.detach();
        });
        // 鍵盤、失焦（2D 和 3D 只會建一個，所以不會兩邊都掛；最後才掛，前面丟錯就不會留下監聽）
        window.addEventListener('keydown', onKey(true));
        window.addEventListener('keyup', onKey(false));
        // 失焦、切到別的分頁（visibilitychange 變 hidden）：同一套收尾
        function windowLost() {
            steer.keys = {}; stickEnd(); walker.steer(0, 0);
            // S2：拖到一半視窗失焦／頁面被藏起來（切到別的 App、別的分頁、系統跳出東西），放手的事件可能永遠不會來：安靜地放回原本那一格
            // （不出聲、不跳字），觸控層也放掉這根手指，免得擺設一直浮著、隊員一直舉著手
            if (drag) {
                touchDrag.cancel();
                const d = drag;
                drag = null;
                carryEnd();
                world.liftItem(d.t.id, 0);
                world.placeItem(d.t.id, d.from.c, d.from.r);
                world.wobble(mode === 'decorate');
                panels.buttons.bag.setFace(T.panel, T.ink);
                stepAside(d.from);
            }
        }
        window.addEventListener('blur', windowLost);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') windowLost(); });

        // ----- 除錯（名字跟 2D 一樣；多 renderer、view3d、pick、cellAt；ground 回 null） -----
        // #12（比 2D 多：renderer、fallback、world、view3d、pick、cellAt、minItemBox、bubbleAt、lost、reloadNow）
        screen.game = {
            map,
            renderer: '3d',
            fallback: null,
            world,
            get view3d() { return world.info; },
            get items() { return items().map(t => ({ id: t.id, c: t.c, r: t.r })); },
            /** 擺設現在的互動狀態：{ idle, act, light, flipped }（S3a）；沒有這一件回 null */
            itemState(id) { return world.itemState(id); },
            /** 不走路，直接做那一件的互動（itemacts.js 的 tap＋聲音）；回有沒有開始 */
            tryAct(id) { const t = itemOf(id); return !!t && actItem(t); },
            get hero() { return { x: walker.x, y: walker.y, angle: walker.angle, facing: walker.facing, walking: walker.walking, path: walker.path ? walker.path.length : 0,
                to: walker.path && walker.path.length ? { x: walker.path[walker.path.length - 1].x, y: walker.path[walker.path.length - 1].y } : null, avatar: world.hero.inner }; },
            /** 除錯：隊員直接站到 (x, y)（格子單位小數），不走路、不檢查能不能站 */
            placeHero(x, y) { walker.stop(); walker.place(x, y); world.hero.place(x, y, walker.angle); },
            /** 「背包」鈕的中心（Pixi global，測試拖擺設進背包用） */
            get bagCenter() { const b = panels.buttons.bag, r = b.rect, p = b.toWorld(r.centerX, r.centerY); return { x: p.x, y: p.y }; },
            get camera() { const ct = world.cameraTarget, i = world.stage.info; return { x: ct.x, y: ct.y, mode: world.cameraMode, view: { w: i.w, h: i.h } }; },
            get near() { return near ? near.id : null; },
            get mode() { return mode; },
            get selected() { return selected ? selected.id : null; },
            get ground() { return null; },
            get bubble() { return panels.bubble.active ? panels.lastSay : null; },
            get bag() { return panels.bagged().map(f => f.id); },
            get sheets() { const s = panels.sheets; return { bag: s.bag.open, ask: s.ask.open, today: s.today.open, fire: s.fire.open }; },
            get today() { return panels.todayCards; },
            get fireCards() { return panels.fireCards; },
            get asking() { return panels.asking; },
            get fixed() { return { bottle: fixedOn.bottle, visitor: fixedOn.visitor, plant: Daily.plant() }; },
            get chip() { return panels.chipActive; },
            get drag() { return drag ? { id: drag.t.id, cell: { c: drag.cell.c, r: drag.cell.r }, why: drag.why, overBag: drag.overBag, edge: drag.edge, goal: drag.goal ? { c: drag.goal.c, r: drag.goal.r } : null } : null; },
            /** S2 舉在頭上搬：world.carryInfo（{ id, k, want, held }）加上隊員現在的速度、算過幾次站位 */
            get carry() { const c = world.carryInfo; c.speed = walker.speed; c.goals = carryGoals; return c; },
            /** S2 除錯：頭上那一份最低點的 y 和隊員（含帽子）最高點的 y（沒頂著回 null） */
            get carryHeight() { return world.carryHeight; },
            /** S2 除錯：true＝假裝隊員走不到拖著那一件的旁邊（走 standFor 回 null 的那條路：她不動，擺設照樣跟著手指、放得下） */
            get noReach() { return noReach; },
            set noReach(v) { noReach = !!v; },
            /** 用固定的 dt 推這個畫面 sec 秒（跟每一幀同一段：走路、交給 world、亮圈；不畫圖）。自動檢查量「幾秒內」用，不看牆上時鐘。
             *  each(秒) 每一步之後叫一次，回 true 就提早停；回推了幾秒。 */
            simulate(sec, each, dt) {
                dt = dt || 1 / 60;
                let t = 0;
                for (let i = 0, n = Math.round(sec / dt); i < n; i++) { tick(dt, false); t += dt; if (each && each(t)) break; }
                return t;
            },
            get panning() { return pan; },
            /** 最近一次交給 world.setMinItemBox 的像素（0＝還沒給過，或 world 沒有這個成員） */
            get minItemBox() { return minItemPx; },
            /** 泡泡現在放哪：spot（head／left／right／top＝佈置時的上面中間）、蓋到固定物的比例、這一句裡換過幾次位置 */
            get bubbleAt() { return { spot: bubblePos.spot, u: bubblePos.u, v: bubblePos.v, cover: bubblePos.cover, switches: bubblePos.switches }; },
            /** 3D context 被收走：lost、連續幾秒、重新整理的鈕有沒有出來、出來過幾次 */
            get lost() { return { lost: !!(world.stage && world.stage.lost), seconds: lostState.for, button: reload.active, shown: lostState.shown, center: reload.active ? (() => { const r = reload.rect, p = reload.toWorld(r.centerX, r.centerY); return { x: p.x, y: p.y }; })() : null }; },
            /** 重新整理的鈕按下去叫的（測試可以換掉） */
            reloadNow() { location.reload(); },
            get fixedTaps() { return fixedTaps; },
            decorate(on) { setMode(on ? 'decorate' : 'walk'); },
            tapCell(c, r) { panels.hush(); walker.walkToPoint({ x: c + 0.5, y: r + 0.5 }); },
            tapThing(id) { const ok = id === 'hero' || !!itemOf(id) || !!map.places[id]; if (ok) tapThing(id); return ok; },
            steer(x, y) { walker.steer(x, y); },
            get steering() { const s = walker.steering; return { x: s.x, y: s.y, stick: !!steer.stick }; },
            cellOf(id) { const t = itemOf(id); return t ? { c: t.c, r: t.r } : null; },
            moveItem(id, c, r) { const t = itemOf(id); return t ? moveItem(t, c, r) : { ok: false, why: 'none' }; },
            stow(id) { const t = itemOf(id); if (t) stow(t); return !!t; },
            takeOut(id) { const f = findById(id), s = Save.spot(id); return !!f && !!s && !!s.bag && !itemOf(id) && takeOut(f); },
            arrive() { return walker.arrive(); },
            openToday: () => panels.openToday(),
            openFire: () => panels.openFire(),
            openBag: () => panels.openBag(),
            tendPlant: () => tendPlant(),
            openBottle: () => panels.openBottle(),
            openQuiz: id => panels.openQuiz(id),
            startTask(kind) { const t = Daily.tasks().find(x => x.kind === kind); if (t) panels.startTask(t); return !!t; },
            answer(right) { return panels.answer(right); },
            /** 那樣東西在螢幕上的中心（Pixi global，測試拿來發手指事件）；不見的、在鏡頭後面的回 null。 */
            center(id) { return world.screenOf(id); },
            pick(x, y) { return world.pick({ x, y }); },
            cellAt(x, y) { return world.cellAt({ x, y }); },
            layout() {
                const problems = [], seen = {}, o = occ();
                for (const t of items()) {
                    if (!placeable(map, t.c, t.r)) problems.push(t.id + ' 在不能擺的格子 ' + t.c + ',' + t.r);
                    if (seen[K(t.c, t.r)]) problems.push(t.id + ' 和 ' + seen[K(t.c, t.r)] + ' 在同一格');
                    seen[K(t.c, t.r)] = t.id;
                    if (!world.hasItem(t.id)) problems.push(t.id + ' 在清單上、3D 裡沒有');
                }
                for (const id of Object.keys(map.places)) {
                    const s = map.places[id].stand;
                    if (!findPath(map, o, { x: map.home.c + 0.5, y: map.home.r + 0.5 }, { c: s[0], r: s[1] })) problems.push('走不到 ' + id);
                }
                if (footBlocked(map, o, walker.x, walker.y)) problems.push('隊員站在擋路的格子裡');
                // 3D 多的三件
                // 透視：離鏡頭遠的本來就比較小，只量隊員身邊 ITEM_CHECK_R 格以內、小孩正要點的那幾件
                // 量點擊框（world.setMinItemBox 補過的那個，boxOf 的 w/h）；畫出來的大小（boxOf 的 drawn）另外量、門檻低一點。
                // world 還沒有 setMinItemBox 時 boxOf 是舊的樣子（沒補過），兩個量的是同一個框。
                if (world.cameraMode === 'walk') {
                    const k = unitsPerPx();
                    for (const t of items()) {
                        if (Math.hypot(t.c + 0.5 - walker.x, t.r + 0.5 - walker.y) > ITEM_CHECK_R) continue;
                        const b = world.boxOf(t.id), g = globalBox(b);
                        if (!g) continue;
                        const hitW = (g.x1 - g.x0) * k, hitH = (g.y1 - g.y0) * k;
                        if (Math.min(hitW, hitH) < MIN_ITEM_BOX - 0.5) problems.push(t.id + ' 在螢幕上點得到的框只有 ' + Math.round(hitW) + '×' + Math.round(hitH) + '（寬高要各至少 ' + MIN_ITEM_BOX + '）');
                        const d = b.drawn ? globalBox(b.drawn) : g;
                        const side = d ? Math.min(d.x1 - d.x0, d.y1 - d.y0) * k : MIN_ITEM_DRAWN;
                        if (side < MIN_ITEM_DRAWN - 0.5) problems.push(t.id + ' 畫出來太小：最短邊 ' + Math.round(side) + '（少於 ' + MIN_ITEM_DRAWN + '）');
                    }
                }
                const info = world.info;
                if (info.calls > MAX_CALLS) problems.push('draw call ' + info.calls + ' 超過 ' + MAX_CALLS);
                if (info.lost) problems.push('3D 的 context 被收走了');
                return { problems, count: items().length, cells: map.cols + '×' + map.rows };
            }
        };
        return screen;
    }
}
