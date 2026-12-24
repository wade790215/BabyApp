// 小熊問時間（What's the time, Mr. Wolf?，2026-12-16）：app.show('wolf')。小孩英文課的故事，使用者要做成一個玩法。
// 一大片草地，左邊 App 的小熊、右邊一隻笑笑的狼，中間一排踏石（App 自己畫的）。一輪：
//   小熊問 "What's the time, Mr. Wolf?" → 狼說 "It's N o'clock!"，前面 N 顆踏石一顆一顆亮起來 →
//   小孩點一下（畫面任何地方；或按著拖也算，按下去那一刻就算）→ 小熊走 N 步、每一步念一個英文數字（one、two…）→
//   一輪的問答加起來剛好走到狼面前，狼說 "It's dinner time!" → 盤子上冒出兩顆水果，一顆給小熊、一顆給狼，一起吃 →
//   揮揮手，小熊走回起點，下一輪。
// 沒有追人、沒有輸、沒有分數、沒有做完；做了什麼只在記憶體、離開就歸零（不要叫 UsageStats）。
// 不管 App 是哪個語言都念英文（Prompts.english）；狼講話的時候小熊的嘴不動（silentMouth），狼自己換張嘴的圖。
// 先聽完再做：小熊和狼在講話的時候點了不會走（只有一個小反應），要等狼說完、踏石亮好。
//
// 一輪怎麼拆、念哪幾句在 modules/age2-4/wolfdata.js（WolfGame、planRound）；背景和狼的五張圖是 python tools/paper-scenes.py wolf 畫的
// （modules/age2-4/routinerig.js 的 wolf.meadow：bg、pieces 裡的 wolf（alts：talk／wave／yum／chew）、slots[0] 盤子、bear 小熊站的框＝起點）。
// 入口是客廳的咕咕鐘（modules/age2-4/homerooms.js 的 living.clock），長按家＝回那裡。
// 輪流、先聽完的畫面：不列在這一組 index.js 的 freePlay.zones，也不列 covered（小熊不東張西望）。
// 規格 docs/specs/2026-12-16-小熊問時間.md，研究 docs/research/2026-12-16-英文課的故事與句子.md。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { DeckLibrary, Prompts } from '../../../core/data.js';
import { RoutineRig } from '../routinerig.js';
import { DollRig } from '../dollrig.js';
import { canDoll, createDoll, dollImage } from '../../../core/doll.js';
import { WolfGame, planRound, lineKey } from '../wolfdata.js';

// ---- 都是起始值，等使用者和小孩看過再調 ----
const END_GAP = 0.012;        // 走到最後一顆踏石時，小熊的身體離狼的左邊多遠（場景寬的比例）
const STONE_W = 72, STONE_H = 30;   // 踏石多大（場景的單位：場景高 900）
const STONE = '#e6dcc4', STONE_RIM = '#cbbd9d';   // 平常的踏石
const LIT = '#ffd257', LIT_RIM = '#e9b43a';       // 狼說幾點之後亮起來的那幾顆
const DONE = '#f6b58d', DONE_RIM = '#e2946a';     // 踩過的
const LIGHT_EACH = 0.12;      // 踏石一顆接一顆亮，隔幾秒
const STEP_MIN = 0.6;         // 一步至少幾秒（數字念得比較快也等這麼久）
const STEP_HOP = 0.07;        // 每一步抬多高（小熊的邊長為單位）
const STEP_GAP = 0.08;        // 一步走完、數字念完，再停多久走下一步
const ASK_GAP = 0.25;         // 小熊問完，停多久狼才回答
const ARRIVE_PAUSE = 0.4;     // 走到狼面前，停多久狼才說 dinner time
const LINE_MIN = 0.9;         // 一句話最少算幾秒（語音關掉、聲音檔還沒做的時候照這個節奏走）
const COUNT_MIN = 0.35;       // 一個數字最少算幾秒
const TALK_FLAP = 0.14;       // 狼講話時嘴巴一張一閉，多久換一次
const WOLF_MOUTH = [0.42, 0.53];   // 狼的嘴在牠那張圖的哪裡（左下 0,0；量的）
const FOOD_SIZE = 96;         // 水果多大（場景的單位）
const POP_SECONDS = 0.25;     // 水果從盤子上冒出來
const FLY_SECONDS = 0.55;     // 飛到嘴邊
const FLY_ARC = 70;           // 飛的時候中途拋多高（場景的單位）
const CHEW = 1.2;             // 嚼多久
const WAVE_SECONDS = 1.4;     // 吃完揮手多久
const BACK_SPEED = 0.42;      // 走回起點：每秒走場景寬的幾分之幾（跟首頁一樣）
const BACK_STEP = 0.19;       // 走回去時一步幾秒（上下晃一次）
const BACK_BOB = 0.035;
const ROUND_GAP = 1.2;        // 回到起點之後停多久，下一輪
const INTRO = 0.6;            // 進來之後停多久才開始問
const HINT_DELAY = 4;         // 等小孩點：過幾秒沒人點，亮著的踏石輪流彈一下
const HINT_EVERY = 6, HINT_MAX = 3;
const BREATH = 0.012;         // 狼呼吸，上下縮放多少
const EDGE_DEAD = 0.04;       // 畫面最下面這一條不接手指（扶著平板的手掌）
const BEAR_BODY = [0.46, 0.8];   // 小熊的身體佔那個正方形中間多寬、多高
const LAWN = '#d5ecc0';       // 草地的顏色（幕；跟 homerooms.js 那個入口的 veil 一樣）
const BG_SIZE = 2048, ART_SIZE = 1024, SHADOW_SIZE = 512;
const VEIL_WAIT = 3;          // 幕最多等背景幾秒
const POSES = ['talk', 'wave', 'yum', 'chew'];
// 位置表不見的時候（不該發生）用的保底版面
const FALLBACK = { bg: null, bear: [0.0943, 0.2993, 0.3357, 0.7283], slots: [{ u: 0.438, v: 0.513, w: 0.128, h: 0.149 }],
    pieces: [{ id: 'wolf', art: null, u: 0.754, v: 0.338, w: 0.171, h: 0.368 }] };

const ease = rt.smoothStep;

/** 花 seconds 秒，每一幀叫 fn(0～1)。 */
function* over(seconds, fn) {
    let e = 0;
    while (e < seconds) {
        e += rt.time.dt;
        fn(Math.min(1, e / seconds));
        yield;
    }
    fn(1);
}

export function create(parent, app) {
    const screen = ui.screen('WolfScreen', parent);

    // 疊放順序：Room（背景、影子、踏石）→ Pad（整個畫面接手指）→ Front（狼、小熊、水果）→ 回家鈕
    const stage = ui.stretch(ui.child('Stage', screen));
    const room = ui.child('Room', stage);
    const bg = ui.stretch(ui.image('Bg', room, null, { maxSize: BG_SIZE }));
    const bgSides = ui.mirroredSides(bg);    // 比 16:9 寬的螢幕（手機）兩邊接鏡像
    bg.setRaycast(true);                     // 場景蓋住整個螢幕：點擊不要漏到後面那層會動的背景
    const shadows = ui.stretch(ui.child('Shadows', room));
    const path = ui.child('Path', room);     // 踏石；裡面的單位是場景的單位，原點在場景左下，x 往右、y 往上
    const pad = ui.stretch(ui.child('Pad', stage));
    const front = ui.child('Front', stage);  // 跟 Room 一樣大、一樣的位置，疊在 Pad 上面
    const wolfNode = ui.child('Wolf', front);
    const mascot = createMascot(front, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 512 });
    const food = ui.child('Food', front);    // 水果；單位跟 Path 一樣

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());    // 回客廳的咕咕鐘

    const rig = (RoutineRig.wolf || {}).meadow || null;
    const plan = rig || FALLBACK;
    const plate = plan.slots[0];
    const wolfPiece = plan.pieces.find(p => p.id === 'wolf') || FALLBACK.pieces[0];
    const span = r => [r.u - r.w / 2, r.v, r.u + r.w / 2, r.v + r.h];   // 位置表的一筆 → [左, 下, 右, 上]（場景的比例）
    const B = plan.bear;
    const bearW = B[2] - B[0], bearH = B[3] - B[1];
    const startU = (B[0] + B[2]) / 2;
    const feetV = B[1] + bearH * (1 - 926 / 1024);                     // 小熊的腳底（mascot.js：腳底在正方形的 926/1024）
    const endU = wolfPiece.u - wolfPiece.w / 2 - bearW * BEAR_BODY[0] / 2 - END_GAP;
    const stoneU = i => startU + (endU - startU) * i / WolfGame.stones;   // 第 i 顆（1～stones）；0＝起點

    ui.anchor(mascot, [B[0], B[1]], [B[2], B[3]]);
    for (const node of [path, food]) ui.place(node, [0, 0], [0, 0], [0, 0], [0, 0]);

    // ---------- 狼：有骨架的話是會動的那一隻（core/doll.js），沒有就是五張圖各一個節點、同時只開一個 ----------

    const wolfSpan = span(wolfPiece);
    ui.anchor(wolfNode, [wolfSpan[0], wolfSpan[1]], [wolfSpan[2], wolfSpan[3]]);
    const wolfBody = ui.stretch(ui.child('Body', wolfNode));
    wolfBody.setPivot(0.5, 0);
    const artPath = name => (name ? assets.art('routines', name) : null);
    const wolfArts = {};
    const addPose = (key, entry) => {
        const s = span(entry), W = wolfSpan[2] - wolfSpan[0], H = wolfSpan[3] - wolfSpan[1];
        const img = ui.image('Pose_' + key, wolfBody, null, { maxSize: ART_SIZE });
        ui.anchor(img, [(s[0] - wolfSpan[0]) / W, (s[1] - wolfSpan[1]) / H], [(s[2] - wolfSpan[0]) / W, (s[3] - wolfSpan[1]) / H]);
        img.visible = key === 'base';
        wolfArts[key] = { img, art: entry.art };
    };
    const wolfDoll = canDoll(DollRig, wolfPiece.doll) ? createDoll(wolfBody, DollRig, { tilt: plan.tilt }) : null;
    if (!wolfDoll) {
        addPose('base', wolfPiece);
        for (const key of POSES) if (wolfPiece.alts && wolfPiece.alts[key]) addPose(key, wolfPiece.alts[key]);
    }
    // 每個樣子的眼睛和嘴；wave 是真的抬手揮
    const WOLF_MOOD = { base: [], talk: ['dot', 'happy'], wave: ['happy', 'happy'], yum: ['happy', 'happy'], chew: ['happy', 'talk1'] };
    let wolfShadow = null;
    if (wolfPiece.shadow) {
        wolfShadow = ui.image('WolfShadow', shadows, null, { maxSize: SHADOW_SIZE });
        const s = span(wolfPiece.shadow);
        ui.anchor(wolfShadow, [s[0], s[1]], [s[2], s[3]]);
    }
    if (!rig) {                              // 保底：一顆灰色的圓當狼
        const dot = ui.anchor(ui.circle('WolfDot', wolfBody, '#8796a6'), [0.1, 0.1], [0.9, 0.7]);
        dot.setRaycast(false);
    }
    let wolfPose = 'base';
    function showWolf(key) {
        const want = wolfDoll ? key : wolfArts[key] ? key : 'base';
        if (want === wolfPose) return;
        if (wolfDoll) {
            wolfDoll.mood(...WOLF_MOOD[want]);
            if (want === 'wave') wolfDoll.play('wave', WAVE_SECONDS);
            if (want === 'yum' && wolfPose === 'base') wolfDoll.play('eat', CHEW);
        }
        for (const k of Object.keys(wolfArts)) wolfArts[k].img.visible = k === want;
        wolfPose = want;
    }

    // ---------- 踏石 ----------

    const stones = [];
    for (let i = 1; i <= WolfGame.stones; i++) {
        const node = ui.size(ui.child('Stone' + i, path), STONE_W, STONE_H);
        const rim = ui.stretch(ui.circle('Rim', node, STONE_RIM));
        const top = ui.anchor(ui.circle('Top', node, STONE), [0.04, 0.16], [0.96, 1]);
        node.setPos(stoneU(i) * 1600, feetV * 900 - STONE_H * 0.15);
        stones.push({ i, node, rim, top, state: 'off', bounce: 0 });
    }
    function paintStone(s, state) {
        s.state = state;
        const [c, r] = state === 'lit' ? [LIT, LIT_RIM] : state === 'done' ? [DONE, DONE_RIM] : [STONE, STONE_RIM];
        s.top.setColor(c);
        s.rim.setColor(r);
    }

    // ---------- 版面 ----------

    let sceneW = 0, sceneH = 0;
    function fitRoom() {
        const k = stage._h / 900;
        sceneW = 1600 * k; sceneH = 900 * k;
        for (const node of [room, front]) {
            node.anchorMin.x = node.anchorMin.y = node.anchorMax.x = node.anchorMax.y = 0.5;
            node.pivotUV.x = node.pivotUV.y = 0.5;
            node.anchoredPosition.x = node.anchoredPosition.y = 0;
            node.sizeDelta.x = sceneW;
            node.sizeDelta.y = sceneH;
        }
        bgSides.fit(sceneW, stage._w);
        for (const node of [path, food]) node.setScale(Math.max(0.0001, k));
        if (wolfDoll) { const d = wolfPiece.doll; wolfDoll.place((d.u - wolfSpan[0]) * sceneW, (d.v - wolfSpan[1]) * sceneH, d.k * sceneW); }
        placeBear();
    }
    stage.layoutFn = fitRoom;

    // ---------- 狀態（只在記憶體） ----------

    let phase = 'loading', loading = true, go = false, busyEat = false;
    let roundPlan = [], prevPlan = null, round = 0, askIndex = 0, hour = 0, stone = 0, lit = 0;
    let waitStart = 0, hints = 0, lastHint = 0, talking = 0, flapAt = 0;
    let lastScript = null, lastLine = null, script = [];
    const counts = { goes: 0, ignoredTaps: 0, dinners: 0 };
    let foodNow = [];
    // 水果的節點只建一次（每次吃換圖就好；拿掉節點的話圖的引用不會放掉）
    const fruitNodes = [];
    for (let i = 0; i < WolfGame.food.count; i++) {
        const node = ui.image('Fruit' + i, food, null, { preserveAspect: true, maxSize: 512 });
        ui.place(node, [0, 0], [0, 0], [0, 0], [FOOD_SIZE, FOOD_SIZE]);
        node.visible = false;
        fruitNodes.push(node);
    }
    const bear = { u: startU, lift: 0 };
    let wolfHop = 0;

    function placeBear() {
        if (!sceneW) return;
        mascot.setPos((bear.u - startU) * sceneW, bear.lift * bearH * sceneH);
    }

    // ---------- 說話 ----------

    /** 播一句英文台詞（不帶 _en 的鍵）。who＝'wolf' 時小熊的嘴不動、狼的嘴會換。回傳實際送去播的檔（沒有檔是 null）。 */
    function speak(key, who) {
        lastScript = key;
        script.push(key);
        const file = Prompts.english(key);
        lastLine = file;
        if (who === 'wolf') {
            VoiceService.playSequence(file ? { path: file, silentMouth: true } : null);
            talking = rt.time.now + LINE_MIN;
        } else {
            VoiceService.playSequence(file);
        }
        return file;
    }
    /** 說一句，等它念完（至少 least 秒）。 */
    function* say(key, who, least) {
        const t0 = rt.time.now;
        speak(key, who);
        yield null;
        yield* VoiceService.waitForSpeech(0, 6);
        const left = (least === undefined ? LINE_MIN : least) - (rt.time.now - t0);
        if (left > 0) yield left;
        if (who === 'wolf') talking = 0;
    }
    const wolfTalking = () => talking > 0 && (rt.time.now < talking || VoiceService.isSpeaking);

    // ---------- 一輪 ----------

    function resetRound() {
        for (const s of stones) { paintStone(s, 'off'); s.bounce = 0; }
        stone = 0; lit = 0; hour = 0; askIndex = 0;
        bear.u = startU; bear.lift = 0;
        placeBear();
    }

    function* lightUp(from, n) {
        for (let k = 1; k <= n; k++) {
            const s = stones[from + k - 1];
            if (!s) break;
            paintStone(s, 'lit');
            s.bounce = 0.25;
            lit = from + k;
            VoiceService.playEffect('tap', 1.5 + k * 0.08, 0.35);
            yield LIGHT_EACH;
        }
    }

    function* step() {
        const next = stone + 1, s = stones[next - 1];
        const u0 = bear.u, u1 = stoneU(next);
        const t0 = rt.time.now;
        speak(lineKey(WolfGame.lines.count, next - askStart), 'bear');
        yield* over(STEP_MIN, p => {
            bear.u = u0 + (u1 - u0) * ease(p);
            bear.lift = STEP_HOP * Math.sin(p * Math.PI);
            if (p < 1) mascot.step(next - 1 + p);               // 一顆踏石一步，左右腳輪流
            placeBear();
        });
        bear.lift = 0; placeBear();
        stone = next;
        if (s) { paintStone(s, 'done'); s.bounce = 0.3; }
        VoiceService.playEffect('tap', 1.1, 0.5);
        yield* VoiceService.waitForSpeech(0, 4);
        const left = COUNT_MIN - (rt.time.now - t0);
        if (left > 0) yield left;
        yield STEP_GAP;
    }
    let askStart = 0;                        // 這一次問答開始的時候站在第幾顆（每次問答都從 one 數起）

    function* walkBack() {
        const u0 = bear.u, u1 = startU, dist = Math.abs(u1 - u0);
        if (dist < 0.004) return;
        const seconds = rt.clamp(dist / BACK_SPEED, 0.4, 1.6), steps = Math.max(2, Math.round(seconds / BACK_STEP));
        mascot.react(Pose.Happy, seconds + 0.3, false);
        yield* over(seconds, p => {
            bear.u = u0 + (u1 - u0) * ease(p);
            bear.lift = BACK_BOB * Math.abs(Math.sin(p * steps * Math.PI));
            if (p < 1) mascot.step(p * steps);
            placeBear();
        });
        bear.lift = 0; placeBear();
    }

    // ---------- 吃東西 ----------

    function fruitCards() {
        const out = [];
        for (const id of WolfGame.food.decks) {
            const deck = DeckLibrary.find(id);
            if (deck) for (const c of deck.cards) if (c && c.image) out.push(c);
        }
        return out;
    }
    const mouthOfBear = () => { const p = mascot.point('mouth'); return ui.convert(mascot, p.x, p.y, food); };
    function mouthOfWolf() {
        const r = wolfBody.rect;
        return ui.convert(wolfBody, r.xMin + r.width * WOLF_MOUTH[0], r.yMin + r.height * WOLF_MOUTH[1], food);
    }
    function clearFood() {
        for (const node of fruitNodes) node.visible = false;
        foodNow = [];
    }

    function* fly(f, target, delay) {
        if (delay) yield delay;
        const x0 = f.x, y0 = f.y;
        yield* over(FLY_SECONDS, p => {
            const to = target(), e = ease(p);
            f.node.setPos(x0 + (to.x - x0) * e, y0 + (to.y - y0) * e + Math.sin(p * Math.PI) * FLY_ARC);
            f.node.setScale(1 - 0.45 * p);
        });
        f.node.visible = false;
    }

    function* dinner() {
        phase = 'dinner';
        busyEat = true;
        counts.dinners++;
        yield ARRIVE_PAUSE;
        yield* say(WolfGame.lines.dinner, 'wolf');
        const cards = fruitCards();
        rt.shuffle(cards);
        const pick = cards.slice(0, WolfGame.food.count);
        const px = plate.u * 1600, py = (plate.v + plate.h * 0.7) * 900;
        clearFood();
        pick.forEach((card, i) => {
            const node = fruitNodes[i];
            if (!node) return;
            node.setImage(card.image, 512);
            node.visible = true;
            const x = px + (i - (pick.length - 1) / 2) * FOOD_SIZE * 0.8, y = py;
            node.setPos(x, y);
            node.setScale(0.001);
            foodNow.push({ node, card: card.id, x, y });
        });
        VoiceService.playEffect('bloop', 1.2, 0.8);
        yield* over(POP_SECONDS, p => { for (const f of foodNow) { f.node.setScale(Math.max(0.001, Math.sin(p * Math.PI * 0.75) / Math.sin(Math.PI * 0.75))); f.node.setPos(f.x, f.y + 30 * Math.sin(p * Math.PI)); } });
        for (const f of foodNow) f.node.setScale(1);
        yield 0.2;
        const flights = [];
        if (foodNow[0]) flights.push(screen.start(fly(foodNow[0], mouthOfBear, 0)));
        if (foodNow[1]) flights.push(screen.start(fly(foodNow[1], mouthOfWolf, 0.15)));
        yield FLY_SECONDS + 0.18;
        VoiceService.playEffect('chew', 1, 1);
        mascot.chew(CHEW);
        showWolf('yum');
        const chewing = screen.start(function* () {
            let on = false;
            const end = rt.time.now + CHEW;
            while (rt.time.now < end) { on = !on; showWolf(on ? 'chew' : 'yum'); yield 0.16; }
            showWolf('yum');
        });
        yield CHEW;
        if (chewing) screen.stop(chewing);
        clearFood();
        mascot.react(Pose.Happy, 1.6, false);
        yield* say(WolfGame.lines.bearYum, 'bear');
        showWolf('yum');
        yield* say(WolfGame.lines.wolfYum, 'wolf');
        showWolf('wave');
        mascot.wave('r', 2);
        yield WAVE_SECONDS;
        showWolf('base');
        busyEat = false;
    }

    function* loop() {
        phase = 'intro';
        yield INTRO;
        for (;;) {
            roundPlan = planRound(prevPlan);
            prevPlan = roundPlan;
            round++;
            script = [];
            resetRound();
            for (askIndex = 0; askIndex < roundPlan.length; askIndex++) {
                hour = roundPlan[askIndex];
                phase = 'asking';
                mascot.react(Pose.Happy, 1.2, false);
                yield* say(WolfGame.lines.ask, 'bear');
                yield ASK_GAP;
                phase = 'answering';
                const lighting = screen.start(lightUp(stone, hour));
                yield* say(lineKey(WolfGame.lines.hour, hour), 'wolf');
                while (rt.isRunning(lighting)) yield null;
                phase = 'waiting';
                go = false; hints = 0; waitStart = rt.time.now; lastHint = 0;
                while (!go) yield null;
                phase = 'walking';
                counts.goes++;
                askStart = stone;
                mascot.react(Pose.Happy, hour * (STEP_MIN + 0.4), false);
                for (let k = 0; k < hour; k++) yield* step();
            }
            yield* dinner();
            phase = 'returning';
            yield* walkBack();
            resetRound();
            yield ROUND_GAP;
        }
    }

    // ---------- 每一幀：狼呼吸、講話換嘴、踏石彈一下、等太久的提示 ----------

    screen.onUpdate(dt => {
        if (loading) return;
        const t = rt.time.now;
        // 狼：講話時（不是在吃、不是在揮手）原本／talk 輪流
        if (wolfTalking() && (wolfPose === 'base' || wolfPose === 'talk')) {
            if (t >= flapAt) { showWolf(wolfPose === 'talk' ? 'base' : 'talk'); flapAt = t + TALK_FLAP; }
        } else if (wolfPose === 'talk') showWolf('base');
        if (wolfHop > 0) wolfHop = Math.max(0, wolfHop - dt);
        const hop = wolfHop > 0 ? Math.sin((wolfHop / 0.3) * Math.PI) * 0.06 : 0;
        wolfBody.setScale(1 - hop * 0.3, 1 + (wolfDoll ? 0 : Math.sin(t * 2.2) * BREATH) + hop);      // 有骨架的自己會呼吸
        for (const s of stones) {
            if (s.bounce > 0) s.bounce = Math.max(0, s.bounce - dt);
            const b = s.bounce > 0 ? Math.sin((s.bounce / 0.3) * Math.PI) * 0.18 : 0;
            s.node.setScale(1 + b, 1 + b);
        }
        // 等小孩點：過 HINT_DELAY 秒，亮著還沒踩的踏石一顆一顆彈一下（不出聲、不念）
        if (phase === 'waiting' && hints < HINT_MAX) {
            const due = hints === 0 ? waitStart + HINT_DELAY : lastHint + HINT_EVERY;
            if (t >= due) {
                hints++; lastHint = t;
                screen.start(function* () {
                    for (let i = stone; i < lit; i++) { stones[i].bounce = 0.3; yield 0.12; }
                });
            }
        }
    });

    // ---------- 手指 ----------

    function begin(source) {
        if (phase !== 'waiting' || go) return false;
        go = true;
        VoiceService.playEffect('tap', 1.2, 0.6);
        return true;
    }
    function tapBlank() {
        if (begin('blank')) return;
        counts.ignoredTaps++;
        VoiceService.playEffect('tap', 1.5, 0.3);
    }
    function tapBear() {
        if (begin('bear')) return;
        counts.ignoredTaps++;
        if (!busyEat) mascot.react(Pose.Happy, 0.8, false);
    }
    function tapWolf() {
        if (begin('wolf')) return;
        counts.ignoredTaps++;
        if (busyEat) return;                 // 在吃東西、在揮手：不彈
        wolfHop = 0.3;
        if (wolfDoll) wolfDoll.play('bounce', 0.6);
        VoiceService.playEffect('tap', 0.7, 0.6);
    }
    const lowEdge = global => {
        const at = pad.fromWorld(global), area = pad.rect;
        return at.y < area.yMin + area.height * EDGE_DEAD;
    };
    pad.onDown(e => { if (!lowEdge(e.global)) tapBlank(); });
    wolfNode.setRaycast(true);
    wolfNode.onDown(e => { if (!lowEdge(e.global)) tapWolf(); });
    mascot.onDown(e => { if (!lowEdge(e.global)) tapBear(); });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.wolf.game ----------

    const scenePoint = (u, v) => { const g = room.toWorld(room.rect.xMin + room.rect.width * u, room.rect.yMin + room.rect.height * v); return { x: g.x, y: g.y }; };
    const boxOf = node => {
        const r = node.rect, a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    };
    const hits = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    screen.game = {
        get phase() { return phase; },
        get busy() { return phase !== 'waiting'; },
        get round() { return round; },
        get plan() { return roundPlan.slice(); },
        get askIndex() { return askIndex; },
        get hour() { return hour; },
        get stone() { return stone; },
        get lit() { return lit; },
        get stones() { return stones.map(s => s.state); },
        get wolfPose() { return wolfPose; },
        get wolfDoll() { return wolfDoll ? wolfDoll.info : null; },
        get wolfTalking() { return wolfTalking(); },
        get food() { return foodNow.map(f => f.card); },
        get goes() { return counts.goes; },
        get ignoredTaps() { return counts.ignoredTaps; },
        get hints() { return hints; },
        get dinners() { return counts.dinners; },
        get lastScript() { return lastScript; },
        get script() { return script.slice(); },
        get lastLine() { return lastLine; },
        get bearU() { return +bear.u.toFixed(4); },
        startU: +startU.toFixed(4), endU: +endU.toFixed(4),
        get room() { return rig ? rig.bg : null; },
        /** 跟手指點一下空白的地方一樣（等小孩點的時候＝開始走）。 */
        tap() { tapBlank(); },
        tapWolf() { tapWolf(); },
        tapBear() { tapBear(); },
        planRound() { return planRound(prevPlan); },
        wolfCenter() { const g = wolfNode.toWorld(0, 0); const r = boxOf(wolfNode); return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, origin: g }; },
        bearCenter() { const g = mascot.toWorld(0, 0); return { x: g.x, y: g.y }; },
        blankCenter() { return scenePoint(0.45, 0.8); },
        stoneCenter(i) { const s = stones[i - 1]; if (!s) return null; const g = s.node.toWorld(0, 0); return { x: g.x, y: g.y }; },
        plateCenter() { return scenePoint(plate.u, plate.v + plate.h / 2); },
        edgePoint() { const H = app.pixi.screen.height; return { x: app.pixi.screen.width * 0.45, y: H * 0.99 }; },
        /** 版面檢查：problems 要是空的。 */
        layout() {
            const problems = [], W = app.pixi.screen.width, H = app.pixi.screen.height;
            if (!rig) problems.push('位置表裡沒有這個畫面的背景（python tools/paper-scenes.py wolf）');
            for (const [name, u] of [['起點', startU], ['終點', endU], ['第一顆踏石', stoneU(1)]]) if (u < 0.15 || u > 0.85) problems.push(name + '超出安全區：' + u.toFixed(3));
            if (wolfSpan[0] < 0.15 || wolfSpan[2] > 0.85) problems.push('狼超出安全區');
            const gap = (endU - startU) / WolfGame.stones * 1600;
            if (gap < STONE_W * 0.9) problems.push('踏石擠在一起：間距 ' + gap.toFixed(0));
            const wolfBox = boxOf(wolfNode), homeBox = boxOf(home), bearBox = boxOf(mascot);
            if (hits(wolfBox, homeBox)) problems.push('狼碰到回家鈕');
            if (wolfBox.y0 < 0) problems.push('狼的頭超出螢幕');
            // 小熊的身體（正方形中間那一塊；頭上留給帽子的空位、兩邊的空白不算）不能出螢幕
            const bw = (bearBox.x1 - bearBox.x0) * BEAR_BODY[0], bh = (bearBox.y1 - bearBox.y0) * BEAR_BODY[1], bcx = (bearBox.x0 + bearBox.x1) / 2;
            if (bcx - bw / 2 < 0 || bearBox.y1 - bh < 0) problems.push('小熊的身體超出螢幕');
            // 走到最後一顆時，小熊的身體不能蓋到狼的中間
            const endBodyX = scenePoint(endU + bearW * BEAR_BODY[0] / 2, feetV).x;
            const wolfMid = (wolfBox.x0 + wolfBox.x1) / 2;
            if (endBodyX > wolfMid) problems.push('走到最後小熊會蓋到狼的中間');
            const pl = boxOf(room), pc = scenePoint(plate.u, plate.v + plate.h);
            if (pc.y < 0 || pc.x < 0 || pc.x > W) problems.push('盤子超出螢幕');
            if (pl.x1 - pl.x0 <= 0) problems.push('場景沒有大小');
            const test = planRound(null);
            if (test.reduce((a, b) => a + b, 0) !== WolfGame.stones) problems.push('資料拆不開：' + test.join('+'));
            if (!fruitCards().length) problems.push('沒有水果卡可以吃');
            return { problems, wolf: wolfBox, bear: bearBox, home: homeBox, stoneGap: +gap.toFixed(1), screen: [W, H] };
        }
    };

    // ---------- 進出這個畫面 ----------

    let main = null;
    screen.onEnable(() => {
        loading = true; phase = 'loading';
        prevPlan = null; round = 0; script = []; lastScript = null; lastLine = null;
        counts.goes = counts.ignoredTaps = counts.dinners = 0;
        busyEat = false; go = false; talking = 0; wolfHop = 0;
        clearFood();
        showWolf('base');
        resetRound();
        screen.start(function* () {
            yield null;
            const loads = [];
            loads.push(rig ? bgSides.set(assets.art('routines', rig.bg), BG_SIZE) : Promise.resolve(null));
            if (wolfDoll) loads.push(assets.texture(...dollImage(DollRig, wolfPiece.doll)), wolfDoll.show(wolfPiece.doll));
            for (const k of Object.keys(wolfArts)) if (wolfArts[k].art) loads.push(wolfArts[k].img.setImage(artPath(wolfArts[k].art), ART_SIZE));
            if (wolfShadow && wolfPiece.shadow) loads.push(wolfShadow.setImage(artPath(wolfPiece.shadow.art), SHADOW_SIZE));
            if (app.veil && app.veil.alpha > 0) {
                // 從客廳的咕咕鐘拉近進來：幕蓋著草地的顏色，等圖載好才掀
                yield Promise.race([Promise.all(loads), new Promise(done => setTimeout(done, VEIL_WAIT * 1000))]);
                app.veil.release();
            }
            loading = false;
            main = screen.start(loop());
        });
    });
    screen.mascot = mascot;
    screen.holdsVeil = true;                 // main.js：切到這個畫面的時候幕先不要自己掀，等上面那一段
    screen.veilColor = () => LAWN;
    screen.onDisable(() => {
        screen.stopAll();
        main = null;
        VoiceService.stopVoice();
        clearFood();
        loading = true; phase = 'loading'; go = false; talking = 0;
        bgSides.set(null, BG_SIZE);          // 背景那張大圖放掉
        for (const k of Object.keys(wolfArts)) wolfArts[k].img.setImage(null);
        for (const node of fruitNodes) node.setImage(null);
        if (wolfShadow) wolfShadow.setImage(null);
    });

    fitRoom();
    return screen;
}
