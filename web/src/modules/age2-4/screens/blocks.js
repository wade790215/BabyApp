// 疊積木（2026-12-15）：app.show('blocks')。使用者要的「可以拖的互動道具，像是疊箱子」；看了研究選的做法＝獨立的一頁。
// 整個畫面是遊戲間的一角：左半邊一塊矮木台，上面五塊積木；App 的小熊站在右邊看。
//   按著拖：一疊最上面那一塊跟著手指走；**放手之後一定落在最近的那一疊上**（在空中放手就往下掉、放在塔旁邊就跳上去），
//           不會「滑回原位當成沒做」——兩三歲拖到一半手指離開螢幕是常態，不能算他失敗。
//   點一下：有一塊積木自己飛到最高的那一座上（還不會拖的小孩也玩得起來）。點空白的地方：最近那一塊晃一下。
//   疊到第 TOPPLE_AT 塊：整疊搖兩下、輕輕倒下來，散回一條道一塊——跟吊車的箱子、教室的智高同一招，不是做錯。
// 沒有真的物理（不加程式庫）：只有「往下掉、落在那一條道最上面」這一條規則。沒有分數、沒有做完、沒有新的台詞和聲音；
// 做了什麼只在記憶體，離開就歸零（不要叫 UsageStats）。
//
// 背景是 python tools/paper-scenes.py home nook 畫的（modules/age2-4/routinerig.js 的 home.nook：bg 背景、slots[0] 矮木台——
// 積木站在它的上緣 v + h、bear 小熊站的框）；積木本身是程式當場畫的圓角方塊（顏色、大小好調），圖案是 canvas 畫的小貼圖。
// 入口在遊戲間（modules/age2-4/homerooms.js 的 playroom.blocks：前排中間那一小堆積木），長按家＝回那裡。
// 被場景蓋住的自由玩畫面：不列在這一組 index.js 的 freePlay.zones，列在 freePlay.covered（小熊沒事照樣東張西望）。
// 規格 docs/specs/2026-12-15-疊積木.md，研究 docs/research/2026-12-15-拖動類互動道具.md。
import { Texture, CanvasSource } from '../../../../vendor/pixi.min.mjs';
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { RoutineRig } from '../routinerig.js';

// ---- 都是起始值，等使用者和小孩看過再調 ----
const N = 5;                  // 幾條道（一開始一條道一塊積木）
const B = 130;                // 積木的邊長（場景的單位：場景高 900）。4:3 的 iPad 上大約 2 公分
const GAP = 22;               // 兩條道中間最多空多少
const TOPPLE_AT = 5;          // 一疊疊到第幾塊就倒（最高看得到 TOPPLE_AT − 1 塊站著）
const CENTER_LANE = 2;        // 點一下的時候，一樣高就蓋在比較中間的那一條
const BLOCKS = [              // 顏色、圖案跟 tools/paper-scenes/props-home.js 的 blockPile（遊戲間的入口）同一套
    { color: '#f47c6b', mark: 'circle' },
    { color: '#f5c445', mark: 'star' },
    { color: '#5fb3e6', mark: 'triangle' },
    { color: '#a98be8', mark: 'heart' },
    { color: '#f6a24e', mark: 'square' }
];
const MARK_COLOR = '#fbf0d6';
const CORNER = 26;            // 積木的圓角
const LIFT = 0.35;            // 拖的時候積木的中心在手指上面幾塊（不要被手指蓋住）
const TAP_SLOP = 40;          // 拖不到這麼遠（場景單位）就放手：當成點一下
const EDGE_DEAD = 0.04;       // 畫面最下面這一條不接手指（扶著平板的手掌）
const FALL_G = 3600;          // 往下掉的加速度
const SNAP = 14;              // 掉的時候橫向對齊那一條道的速度
const HOP_SECONDS = 0.28;     // 放在比塔頂低的地方：跳上去要幾秒
const FLY_SECONDS = 0.45;     // 點一下：飛到塔頂上方要幾秒
const FLY_ARC = 0.6;          // 飛的時候中途拋多高（幾塊）
const TOPPLE_DELAY = 0.35;    // 最後一塊落下之後停多久才開始搖
const WOBBLE = 0.45;          // 搖多久
const LAND_PITCH = [0.9, 0.12];   // 落地那一聲：第一層的音高、每多一層加多少
const CHEER_GAP = 1.2;        // 小熊開心最多多久一次
const WALL = '#e3f3ea';       // 遊戲間的牆（幕的顏色；跟 homerooms.js 那個入口的 veil 一樣）
const BG_SIZE = 2048;
const VEIL_WAIT = 3;          // 幕最多等背景幾秒
// 位置表不見的時候（不該發生）用的保底版面
const FALLBACK = { bg: null, bear: [0.66, 0.08, 0.85, 0.418], slots: [{ u: 0.39, v: 0.15, w: 0.5, h: 0.04 }] };

// ---- 積木上的圖案（每一種一張小貼圖，整個 App 共用，不用丟） ----
const markCache = {};
function markTexture(mark) {
    if (markCache[mark]) return markCache[mark];
    const S = 128, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d'), m = S / 2;
    g.fillStyle = MARK_COLOR;
    g.beginPath();
    if (mark === 'circle') g.arc(m, m, 50, 0, Math.PI * 2);
    else if (mark === 'square') {
        const r = 14, a = 16, b = S - 16;
        g.moveTo(a + r, a); g.arcTo(b, a, b, b, r); g.arcTo(b, b, a, b, r); g.arcTo(a, b, a, a, r); g.arcTo(a, a, b, a, r);
    } else if (mark === 'triangle') { g.moveTo(m, 14); g.lineTo(S - 10, S - 18); g.lineTo(10, S - 18); }
    else if (mark === 'star') {
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 26 : 58;
            if (i) g.lineTo(m + Math.cos(a) * r, m + 4 + Math.sin(a) * r); else g.moveTo(m + Math.cos(a) * r, m + 4 + Math.sin(a) * r);
        }
    } else {   // heart
        g.moveTo(m, S - 16);
        g.bezierCurveTo(-14, 70, 22, 4, m, 40);
        g.bezierCurveTo(S - 22, 4, S + 14, 70, m, S - 16);
    }
    g.closePath();
    g.fill();
    markCache[mark] = new Texture({ source: new CanvasSource({ resource: c, autoGenerateMipmaps: true }) });
    return markCache[mark];
}

export function create(parent, app) {
    const screen = ui.screen('BlocksScreen', parent);

    // 疊放順序：Room（背景）→ Pad（整個畫面接手指）→ Front（小熊：點牠是牠自己接；Field＝積木，不接點擊，所以點在積木上是 Pad 收到）→ 回家鈕
    const stage = ui.stretch(ui.child('Stage', screen));
    const room = ui.child('Room', stage);
    const bg = ui.stretch(ui.image('Bg', room, null, { maxSize: BG_SIZE }));
    const bgSides = ui.mirroredSides(bg);    // 比 16:9 寬的螢幕（手機）兩邊接鏡像
    bg.setRaycast(true);                     // 場景蓋住整個螢幕：點擊不要漏到後面那層會動的背景
    const pad = ui.stretch(ui.child('Pad', stage));
    const front = ui.child('Front', stage);  // 跟 Room 一樣大、一樣的位置，疊在 Pad 上面
    const mascot = createMascot(front, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 512 });
    mascot.onTapped(() => mascot.react(Pose.Happy, 0.8));
    const field = ui.child('Field', front);  // 原點＝木台上緣的正中間；裡面的單位是場景的單位，x 往右、y 往上

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());    // 回遊戲間那一小堆積木旁邊

    const rig = (RoutineRig.home || {}).nook || null;
    const plan = rig || FALLBACK;
    const slot = plan.slots[0];
    const ground = slot.v + slot.h;                                   // 木台上緣在場景的多高
    const spacing = Math.min(slot.w * 1600 / N, B + GAP);             // 兩條道的中心差多遠
    const laneX = [];
    for (let i = 0; i < N; i++) laneX.push((i - (N - 1) / 2) * spacing);

    ui.place(field, [slot.u, ground], [slot.u, ground], [0, 0], [0, 0]);
    ui.anchor(mascot, [plan.bear[0], plan.bear[1]], [plan.bear[2], plan.bear[3]]);

    function fitRoom() {
        const k = stage._h / 900;
        for (const node of [room, front]) {
            node.anchorMin.x = node.anchorMin.y = node.anchorMax.x = node.anchorMax.y = 0.5;
            node.pivotUV.x = node.pivotUV.y = 0.5;
            node.anchoredPosition.x = node.anchoredPosition.y = 0;
            node.sizeDelta.x = 1600 * k;
            node.sizeDelta.y = 900 * k;
        }
        bgSides.fit(1600 * k, stage._w);
        field.setScale(Math.max(0.0001, k));
    }
    stage.layoutFn = fitRoom;

    // ---------- 積木 ----------

    const blocks = BLOCKS.map((spec, i) => {
        const node = ui.size(ui.child('Block' + i, field), B, B);
        const body = ui.stretch(ui.rounded('Body', node, spec.color, 1, CORNER));
        ui.addShadow(body, 6);
        const mark = ui.anchor(ui.image('Mark', node, null), [0.25, 0.25], [0.75, 0.75]);
        mark.setTexture(markTexture(spec.mark));
        // x、y＝積木底邊中點在 Field 裡的位置；state：rest 站好了／held 在手指上／arc 正在飛（飛完接著往下掉）／fall 正在掉
        return { id: i, mark: spec.mark, node, lane: i, x: 0, y: 0, vy: 0, state: 'rest', arc: null, rot: 0, pressed: false, squash: 0, wiggle: 0, shakeX: 0, shakeRot: 0 };
    });
    const lanes = [];                        // 每一條道上的積木（包括正要落到這一條的）
    let held = null, pressed = null, toppling = null, loading = true, bgLoading = null;
    let lastCheer = -99, lastSound = null;
    const counts = { taps: 0, drags: 0, ignored: 0, stacks: 0, topples: 0 };

    function sfx(name, rate, gain) {
        lastSound = name;
        VoiceService.playEffect(name, rate, gain === undefined ? 1 : gain);
    }

    /** 那一條道上站好的積木，從下到上。 */
    const resting = i => lanes[i].filter(b => b.state === 'rest').sort((a, b) => a.y - b.y);
    /** 那一條道現在的頂（站好的裡面最高的；skip 那一塊不算）。 */
    function surface(i, skip) {
        let top = 0;
        for (const b of lanes[i]) if (b !== skip && b.state === 'rest') top = Math.max(top, b.y + B);
        return top;
    }
    const topOf = i => { const list = resting(i); return list.length ? list[list.length - 1] : null; };
    const moving = () => blocks.some(b => b.state === 'arc' || b.state === 'fall');
    const flying = () => blocks.some(b => b.state === 'arc');

    function leave(b) {
        const list = lanes[b.lane], at = list.indexOf(b);
        if (at >= 0) list.splice(at, 1);
    }
    function join(b, i) {
        b.lane = i;
        lanes[i].push(b);
    }

    /** 一開始、每次進來：一條道一塊，顏色的順序洗過。 */
    function reset() {
        held = null; pressed = null; toppling = null;
        for (const key of Object.keys(counts)) counts[key] = 0;
        lanes.length = 0;
        for (let i = 0; i < N; i++) lanes.push([]);
        const order = blocks.slice();
        rt.shuffle(order);
        order.forEach((b, i) => {
            b.x = laneX[i]; b.y = 0; b.vy = 0; b.state = 'rest'; b.arc = null; b.rot = 0;
            b.pressed = false; b.squash = 0; b.wiggle = 0; b.shakeX = 0; b.shakeRot = 0;
            join(b, i);
        });
        draw();
    }

    /** 飛一段弧線到 (x, y)，到了接著往下掉。 */
    function arcTo(b, x, y, seconds, height, options) {
        const o = options || {};
        b.state = 'arc';
        b.vy = 0;
        b.arc = { x0: b.x, y0: b.y, x1: x, y1: y, t: -(o.delay || 0), seconds, height, spin: o.spin || 0 };
        b.node.toFront();
    }

    /** 放手：落在離得最近的那一條道上。 */
    function dropAt(b) {
        let best = -1;
        for (let i = 0; i < N; i++) {
            if (toppling && toppling.lane === i) continue;              // 正在倒的那一疊先不收
            if (best < 0 || Math.abs(laneX[i] - b.x) < Math.abs(laneX[best] - b.x)) best = i;
        }
        join(b, best);
        const top = surface(best, b);
        if (b.y > top + 2) { b.state = 'fall'; b.vy = 0; }
        else arcTo(b, laneX[best], top + B * 0.25, HOP_SECONDS, B * 0.5);   // 比塔頂還低：跳上去
    }

    /** 點一下那一條道：有一塊積木加到最高的那一座上。 */
    function tapLane(i) {
        const top = topOf(i);
        if (toppling || flying() || !top) {                             // 正在倒、有東西正在飛：這一下不算，但要讓他知道點到了
            counts.ignored++;
            if (top) top.wiggle = 0.4;
            sfx('tap', 1.15, 0.45);
            return false;
        }
        let main = -1;
        for (let k = 0; k < N; k++) {
            if (main < 0) { main = k; continue; }
            const a = lanes[k].length, m = lanes[main].length;
            if (a > m || (a === m && Math.abs(k - CENTER_LANE) < Math.abs(main - CENTER_LANE))) main = k;
        }
        let from = i;
        if (i === main) {                                               // 點的就是最高那一座：從旁邊找一塊飛上來（近的優先、一樣近挑矮的）
            from = -1;
            for (let k = 0; k < N; k++) {
                if (k === main || !topOf(k)) continue;
                if (from < 0) { from = k; continue; }
                const dk = Math.abs(k - main), df = Math.abs(from - main);
                if (dk < df || (dk === df && lanes[k].length < lanes[from].length)) from = k;
            }
            if (from < 0) { top.wiggle = 0.4; sfx('tap', 1.15, 0.45); return false; }
        }
        const b = topOf(from);
        leave(b);
        const height = lanes[main].length * B;                          // 已經在那一條（包括正要落下的）上面
        join(b, main);
        arcTo(b, laneX[main], height + B * 0.4, FLY_SECONDS, B * FLY_ARC);
        counts.taps++;
        sfx('page', 1.25, 0.5);
        return true;
    }

    /** 點在空白的地方：最近那一疊最上面那一塊晃一下，什麼都不移動。 */
    function tapBlank(p) {
        let best = null;
        for (let i = 0; i < N; i++) {
            const top = topOf(i);
            if (top && (!best || Math.abs(laneX[i] - p.x) < Math.abs(best.x - p.x))) best = top;
        }
        if (best) best.wiggle = 0.4;
        sfx('tap', 1.3, 0.4);
    }

    function cheer(pose, seconds) {
        if (rt.time.now - lastCheer < CHEER_GAP) return;
        lastCheer = rt.time.now;
        mascot.react(pose, seconds, false);
    }

    function landed(b) {
        const n = resting(b.lane).length;
        b.squash = 0.14;
        sfx('tap', LAND_PITCH[0] + LAND_PITCH[1] * (n - 1));
        if (toppling) return;
        if (n >= TOPPLE_AT) { toppling = { lane: b.lane, t: 0, stage: 0 }; counts.stacks++; counts.topples++; return; }
        if (n >= 2) {
            counts.stacks++;
            if (n === TOPPLE_AT - 1) { lastCheer = rt.time.now; mascot.react(Pose.Surprised, 0.8, false); }   // 哇，好高
            else cheer(Pose.Happy, 0.6);
        }
    }

    /** 整疊倒下來：停一下 → 搖 → 散到別的道上 → 都站好了才算完。 */
    function toppleTick(dt) {
        const T = toppling, list = lanes[T.lane];
        T.t += dt;
        if (T.stage === 0) {
            if (T.t >= TOPPLE_DELAY) { T.stage = 1; T.t = 0; }
        } else if (T.stage === 1) {
            const p = rt.clamp01(T.t / WOBBLE), swing = Math.sin(p * Math.PI * 4) * (0.4 + 0.6 * p);
            resting(T.lane).forEach((b, k) => { b.shakeX = swing * (k + 1) * 5; b.shakeRot = -swing * (k + 1) * 1.1; });
            if (T.t >= WOBBLE) {
                T.stage = 2; T.t = 0; T.bloops = 0;
                mascot.react(Pose.Surprised, 1.2, false);
                lastCheer = rt.time.now;
                const all = list.slice().sort((a, b) => a.y - b.y);
                all.forEach(b => { b.shakeX = 0; b.shakeRot = 0; });
                if (all.length) all[0].squash = 0.2;                    // 最下面那一塊留在原地，只跳一小下
                for (let k = all.length - 1; k >= 1; k--) {             // 其他的從上到下，各自飛到積木最少的道上
                    const b = all[k];
                    let to = -1, ties = 0;
                    for (let i = 0; i < N; i++) {
                        if (i === T.lane) continue;
                        if (to < 0 || lanes[i].length < lanes[to].length) { to = i; ties = 1; }
                        else if (lanes[i].length === lanes[to].length && Math.random() < 1 / ++ties) to = i;
                    }
                    const order = all.length - 1 - k, height = lanes[to].length * B;
                    leave(b);
                    join(b, to);
                    arcTo(b, laneX[to], height + B * 0.3, 0.55 + order * 0.08, B * 1.3, { delay: order * 0.07, spin: laneX[to] < b.x ? 1 : -1 });
                }
            }
        } else {
            // 三聲往上滑的「噗」
            while (T.bloops < 3 && T.t >= T.bloops * 0.11) { sfx('bloop', 0.6 + T.bloops * 0.1, 0.8); T.bloops++; }
            if ((T.t > 0.4 && !moving()) || T.t > 3.5) {
                toppling = null;
                sfx('tap', 0.7, 0.8);
                mascot.react(Pose.Happy, 0.9, false);
                lastCheer = rt.time.now;
            }
        }
    }

    function draw() {
        for (const b of blocks) {
            const base = b === held ? 1.12 : b.pressed ? 1.08 : 1;
            const s = b.squash > 0 ? Math.sin(rt.clamp01(b.squash / 0.14) * Math.PI) : 0;
            const w = b.wiggle > 0 ? Math.sin(b.wiggle * Math.PI * 5) * 7 * rt.clamp01(b.wiggle / 0.4) : 0;
            b.node.setPos(b.x + b.shakeX, b.y + B / 2 - s * B * 0.05);
            b.node.setRot(b.rot + w + b.shakeRot);
            b.node.setScale(base * (1 + s * 0.07), base * (1 - s * 0.1));
        }
    }

    screen.onUpdate(dt => {
        if (loading) return;
        for (const b of blocks) {
            if (b.squash > 0) b.squash = Math.max(0, b.squash - dt);
            if (b.wiggle > 0) b.wiggle = Math.max(0, b.wiggle - dt);
            if (b.state === 'arc') {
                const a = b.arc;
                a.t += dt;
                if (a.t > 0) {
                    const p = rt.clamp01(a.t / a.seconds), e = 1 - Math.pow(1 - p, 3);
                    b.x = rt.lerp(a.x0, a.x1, e);
                    b.y = rt.lerp(a.y0, a.y1, e) + Math.sin(p * Math.PI) * a.height;
                    b.rot = a.spin * 360 * p;
                    if (p >= 1) { b.rot = 0; b.arc = null; b.state = 'fall'; b.vy = 0; }
                }
            } else if (b.state === 'fall') {
                b.vy -= FALL_G * dt;
                b.y += b.vy * dt;
                b.x += (laneX[b.lane] - b.x) * Math.min(1, dt * SNAP);
                const top = surface(b.lane, b);
                if (b.y <= top) { b.y = top; b.x = laneX[b.lane]; b.vy = 0; b.state = 'rest'; landed(b); }
            }
        }
        if (toppling) toppleTick(dt);
        draw();
    });

    // ---------- 手指 ----------

    /** 手指（Field 的座標）落在哪一條道的那一疊上；沒有就是 -1。 */
    function laneAt(p) {
        const i = rt.clamp(Math.round(p.x / spacing + (N - 1) / 2), 0, N - 1);
        if (Math.abs(p.x - laneX[i]) > spacing / 2) return -1;
        if (!topOf(i)) return -1;
        return p.y >= -B * 0.5 && p.y <= surface(i) + B * 0.6 ? i : -1;
    }
    /** 拖的時候積木不會出畫面。 */
    function clampHeld(b) {
        const k = Math.max(0.0001, stage._h / 900), half = stage._w / k / 2, off = (slot.u - 0.5) * 1600;
        b.x = rt.clamp(b.x, -half - off + B / 2, half - off - B / 2);
        b.y = rt.clamp(b.y, -ground * 900, (1 - ground) * 900 - B);
    }
    function release() {
        if (pressed && pressed.block) pressed.block.pressed = false;
        pressed = null;
    }

    function down(global) {
        const at = pad.fromWorld(global), area = pad.rect;
        // 落在最下面那一條：這根手指整個不認（要放掉，不然它會佔著「第一根手指」的位置）
        if (at.y < area.yMin + area.height * EDGE_DEAD) { touch.cancel(); return; }
        const p = field.fromWorld(global), i = laneAt(p);
        pressed = { lane: i, start: p, block: null, far: 0 };
        if (i >= 0 && !toppling) {
            pressed.block = topOf(i);
            pressed.block.pressed = true;
            sfx('tap', 1.3, 0.4);
        }
    }
    function begin() {
        if (!pressed || !pressed.block || toppling) return;
        const b = pressed.block;
        if (b.state !== 'rest' || topOf(b.lane) !== b) return;         // 按下去之後它被別的事動到了
        pressed.from = b.lane;
        leave(b);
        b.state = 'held';
        held = b;
        b.node.toFront();
    }
    function drag(global) {
        if (!held || !pressed) return;
        const p = field.fromWorld(global);
        pressed.far = Math.max(pressed.far, Math.hypot(p.x - pressed.start.x, p.y - pressed.start.y));
        held.x = p.x;
        held.y = p.y + B * LIFT - B / 2;
        clampHeld(held);
    }
    function end() {
        const b = held, was = pressed;
        held = null;
        release();
        if (!b) return;
        if (was && was.far < TAP_SLOP) {                                // 手抖造成的小拖曳：當成點一下
            b.x = laneX[was.from];
            b.y = surface(was.from);
            b.state = 'rest';
            join(b, was.from);
            tapLane(was.from);
            return;
        }
        counts.drags++;
        dropAt(b);
    }
    function tap(global) {
        const was = pressed;
        release();
        if (was && was.lane >= 0) tapLane(was.lane);
        else tapBlank(field.fromWorld(global));
    }
    const touch = ui.draggable(pad, {
        onDown: e => down(e.global),
        onBegin: () => begin(),
        onDrag: e => drag(e.global),
        onEnd: () => end(),
        onTap: e => tap(e.global),
        onCancel: () => release()
    }, 10);

    // 手指不見了（切到別的 App、視窗失焦）：手上的積木就地放開（一樣落到最近的那一疊，不退回去）
    const lost = () => {
        if (!held && !pressed) return;
        touch.cancel();
        const b = held;
        held = null;
        release();
        if (b) { counts.drags++; dropAt(b); }
    };
    const hidden = () => { if (document.hidden) lost(); };

    // ---------- 給 ?debug 看的：__babyapp.app.screens.blocks.tower ----------

    const screenPoint = (x, y) => { const g = field.toWorld(x, y); return { x: g.x, y: g.y }; };
    const boxOf = node => {
        const r = node.rect, a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    };
    const hits = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    screen.tower = {
        B, toppleAt: TOPPLE_AT, lanesCount: N,
        get phase() { return loading ? 'loading' : toppling ? 'toppling' : held ? 'holding' : moving() ? 'moving' : 'idle'; },
        get toppling() { return !!toppling; },
        /** 每一條道上的積木 id，從下到上（包括正要落到這一條的）。 */
        get lanes() { return lanes.map(list => list.slice().sort((a, b) => a.y - b.y).map(b => b.id)); },
        /** 每一條道站好了幾塊。 */
        get heights() { return lanes.map((list, i) => resting(i).length); },
        get held() { return held ? held.id : null; },
        get blocks() { return blocks.map(b => ({ id: b.id, mark: b.mark, lane: b.lane, state: b.state, x: Math.round(b.x), y: Math.round(b.y) })); },
        get groundV() { return ground; },
        get room() { return rig ? rig.bg : null; },
        get taps() { return counts.taps; },
        get drags() { return counts.drags; },
        get ignored() { return counts.ignored; },
        get stacks() { return counts.stacks; },
        get topples() { return counts.topples; },
        get lastSound() { return lastSound; },
        /** 跟手指點一下那一條道一樣。 */
        tap(i) { return tapLane(i); },
        tapBlank() { tapBlank({ x: 9999, y: 0 }); },
        // 看不見的手指（座標是 Field 的單位：x 往右、y 往上，原點是木台上緣的正中間）
        press(i) { const top = topOf(i); if (top) { down(screenPoint(laneX[i], top.y + B / 2)); begin(); } },
        drag(x, y) { drag(screenPoint(x, y)); },
        release() { end(); },
        /** 那一條道最上面那一塊（空的就是木台上那一格）在螢幕的哪裡。 */
        laneCenter(i) { return screenPoint(laneX[i], Math.max(0, surface(i) - B) + B / 2); },
        /** 那一條道上 h 塊高的地方在螢幕的哪裡（h 可以是小數）。 */
        dropPoint(i, h) { return screenPoint(laneX[i], h * B); },
        point(x, y) { return screenPoint(x, y); },
        blankCenter() { const g = room.toWorld(room.rect.xMin + room.rect.width * 0.75, room.rect.yMin + room.rect.height * 0.66); return { x: g.x, y: g.y }; },
        bearCenter() { const g = mascot.toWorld(0, 0); return { x: g.x, y: g.y }; },
        /** 版面檢查：problems 要是空的。 */
        layout() {
            const problems = [], W = app.pixi.screen.width, H = app.pixi.screen.height;
            if (!rig) problems.push('位置表裡沒有這個畫面的背景（python tools/paper-scenes.py home nook）');
            if (spacing < B + 12) problems.push('道太窄，積木會貼在一起：' + spacing.toFixed(0));
            if (ground * 900 + TOPPLE_AT * B > 0.97 * 900) problems.push('疊到第 ' + TOPPLE_AT + ' 塊會超出畫面');
            const uMin = slot.u + (laneX[0] - spacing / 2) / 1600, uMax = slot.u + (laneX[N - 1] + spacing / 2) / 1600;
            if (uMin < 0.15 || uMax > 0.85) problems.push('道超出安全區：' + uMin.toFixed(3) + '～' + uMax.toFixed(3));
            const bear = boxOf(mascot), homeBox = boxOf(home), laneBoxes = [];
            for (let i = 0; i < N; i++) {
                const a = screenPoint(laneX[i] - spacing / 2, -B * 0.5), b = screenPoint(laneX[i] + spacing / 2, (TOPPLE_AT - 1) * B + B * 0.6);
                const box = { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
                laneBoxes.push(box);
                if (hits(box, bear)) problems.push('第 ' + i + ' 條道碰到小熊');
                if (hits(box, homeBox)) problems.push('第 ' + i + ' 條道碰到回家鈕');
                if (box.x0 < 0 || box.x1 > W || box.y1 > H) problems.push('第 ' + i + ' 條道超出螢幕');
            }
            const top = screenPoint(0, TOPPLE_AT * B);
            if (top.y < 0) problems.push('疊到第 ' + TOPPLE_AT + ' 塊會超出螢幕');
            return { problems, laneBoxes, bear, home: homeBox, blockPx: +(screenPoint(B, 0).x - screenPoint(0, 0).x).toFixed(1), ground: +(screenPoint(0, 0).y / H).toFixed(3), screen: [W, H] };
        }
    };

    // ---------- 進出這個畫面 ----------

    screen.onEnable(() => {
        window.addEventListener('blur', lost);
        document.addEventListener('visibilitychange', hidden);
        reset();
        loading = true;
        screen.start(function* () {
            yield null;
            bgLoading = rig ? bgSides.set(assets.art('routines', rig.bg), BG_SIZE) : Promise.resolve(null);
            if (app.veil && app.veil.alpha > 0) {
                // 從遊戲間那堆積木拉近進來：幕蓋著牆的顏色，等背景載好才掀
                yield Promise.race([Promise.resolve(bgLoading), new Promise(done => setTimeout(done, VEIL_WAIT * 1000))]);
                app.veil.release();
            }
            loading = false;
            mascot.react(Pose.Happy, 1.0, false);
        });
    });
    screen.mascot = mascot;
    screen.holdsVeil = true;                 // main.js：切到這個畫面的時候幕先不要自己掀，等上面那一段
    screen.veilColor = () => WALL;
    screen.onDisable(() => {
        window.removeEventListener('blur', lost);
        document.removeEventListener('visibilitychange', hidden);
        screen.stopAll();
        held = null; pressed = null; toppling = null;
        bgSides.set(null, BG_SIZE);          // 背景那張大圖放掉
    });

    fitRoom();
    return screen;
}
