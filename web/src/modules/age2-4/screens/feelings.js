// 心情（2027-01-01；從臥室立著的鏡子進，家的長按回臥室）：小熊問「哪一個是難過的臉？」，從兩三張臉裡點一張。
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D4。兩檔：兩張都是小熊的臉；三張不同動物的臉、多一種「害怕」。不會自己變難。
// **題目是用聽的，畫面上看不出在問哪一個**，所以問句的語音還沒做好、或設定把語音關掉的時候鏡子不開（canOpen；檔案到了自己會開）。
// 先聽完再點（念題目的時候點了只晃一下）。點對了那張彈一下、別張淡掉，小熊說牠這種心情的時候會怎麼做，做一個動作。
// 點錯不是錯：那張縮一下就回來、沒有錯誤音、小熊再問一次；過 HINT_DELAY 對的後面才亮；同一題第二次點錯，小熊說「在這裡！」告訴他
// （那一題不響答對聲）。一輪四題，做完小熊睡著，點一下才有下一輪。
// 做了什麼只在記憶體，**什麼都不存**（不要叫 UsageStats），只記難度鈕。
// 畫面這支裡沒有任何一種心情、一個人、一句話的名字：全部照 modules/age2-4/feelingsdata.js；出題的純函式在 modules/age2-4/gameplan.js。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { Prompts } from '../../../core/data.js';
import { AppSettings } from '../../../core/settings.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { readLevel, saveLevel, FEELINGS_LEVEL_KEY } from '../agelevels.js';
import { layoutCheck } from '../../../core/layoutcheck.js';
import { planFeelings, dealFaces } from '../gameplan.js';
import { Feelings, FeelingsLevelDefs, FeelingsLevels, FEELINGS_DEFAULT_LEVEL, FEELINGS_ROUND, FeelingsLines, faceArt } from '../feelingsdata.js';

const KNOB = { pos: [-100, -275], size: 124 };
const BEAR = { pos: [172, 400], size: 320 };   // 左邊，跟臉同一個高度
const FACES = { bottom: 0.1, top: 0.86, offLeft: 340, offRight: 186, spacing: 30, maxCell: 430 };      // 右邊讓家和鈕
const FACE_PAD = 0.13;                         // 臉離圓牌的邊留多少（圓牌直徑的比例）
const GLOW = 0xF6B93B;
const DOT = 0xF6B93B;                          // 鈕面上的點：幾張臉
const FADED = 0.35;                            // 答對之後別張淡到多少
const HINT_DELAY = 3;                          // 點錯之後過幾秒，對的那張才亮
const HELP_AFTER_MISSES = 2;                   // 同一題第幾次點錯，小熊直接告訴他
const MISS_BACK = 0.45;                        // 點錯那張縮一下要幾秒（這時候再點不算第二次）
const RESULT_MIN = 2.2;                        // 小熊做動作至少幾秒（沒有聲音也有節奏）
const BREATH = { grow: 0.09, seconds: 2.2 };   // 深呼吸：放大多少、一吸一呼幾秒
const NEXT_DELAY = 0.5;
const EDGE_DEAD = 0.04;                        // 最下面 4% 不接（扶著平板的手掌）
const WAIT_FOR_TAP = true;

export function create(parent, app) {
    const screen = ui.screen('FeelingsScreen', parent);

    const faceBox = ui.child('Faces', screen);
    ui.anchor(faceBox, [0, FACES.bottom], [1, FACES.top], [FACES.offLeft, 0], [-FACES.offRight, 0]);
    ui.responsiveGrid(faceBox, FACES.spacing, FACES.maxCell);

    // 小熊外面多包一層：深呼吸縮放的是這一層，不跟小熊自己的呼吸、跳搶
    const breather = ui.child('Breather', screen);
    ui.place(breather, [0, 0], [0, 0], BEAR.pos, [BEAR.size, BEAR.size]);
    const mascot = createMascot(breather, [0.5, 0.5], [0, 0], BEAR.size, { draggable: false });
    mascot.onTapped(() => { if (resting) wake(); else repeat(); });

    const restArea = ui.dismissArea(screen);
    restArea.setActive(false);
    restArea.onTap(() => wake());

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());

    // 幾張臉：按住換。鈕面是幾個點，沒有字
    const { button: knob } = ui.holdButton('LevelButton', screen, null, 0xFFFFFF, [1, 1], KNOB.pos, KNOB.size);
    const knobFace = ui.child('Face', knob);
    ui.anchor(knobFace, [0.16, 0.16], [0.84, 0.84]);
    knob.onTriggered(() => cycleLevel());

    let level = FEELINGS_DEFAULT_LEVEL;
    let plan = [];               // 這一輪問哪幾種
    let index = 0;               // 這一輪第幾題（0 起）
    let target = null;           // 現在問的那一種（Feelings 的一筆）
    let lastAsked = null;
    let faces = [];
    let misses = 0;
    let hint = null, assisted = false;
    let phase = 'loading';       // loading／intro／waiting／result／helping／roundEnd／rest
    let resting = false;
    let hintWait = null;
    let cooling = false;         // 剛點錯、那張還在縮
    let lastScript = [];

    const def = () => FeelingsLevelDefs[level];

    // ---------- 一張臉 ----------

    /** root 是位置（排法管的）、body 是會動的那一層、halo 在後面（提示用）。 */
    function makeFace(face, i) {
        const root = ui.child('Face' + i, faceBox);
        root.setRaycast(true);
        const halo = ui.circle('Halo', root, GLOW);
        ui.inset(halo, -16);
        halo.setActive(false);
        const body = ui.child('Body', root);
        ui.stretch(body);
        ui.stretch(ui.addShadow(ui.circle('Plate', body, 0xFFFFFF), 5));
        const pic = ui.image('Pic', body, assets.art('play', faceArt(face.who, face.feeling)), { preserveAspect: true, maxSize: 512 });
        ui.anchor(pic, [FACE_PAD, FACE_PAD], [1 - FACE_PAD, 1 - FACE_PAD]);
        const item = { root, halo, body, feeling: face.feeling, who: face.who };
        root.onTap(e => {
            if (e.global.y > app.pixi.screen.height * (1 - EDGE_DEAD)) return;
            tap(item);
        });
        return item;
    }

    /** 放大（amount 正）或縮小（負）一下再回來。 */
    function pulse(item, amount, seconds) {
        item.body.stopAll();
        item.body.rotation = 0;
        item.body.start(function* () {
            let t = 0;
            while (t < seconds) {
                t += rt.time.dt;
                const s = 1 + amount * Math.sin(rt.clamp01(t / seconds) * Math.PI);
                item.body.setScale(s, s);
                yield;
            }
            item.body.setScale(1, 1);
        });
    }

    function wiggle(item) {
        item.body.stopAll();
        item.body.setScale(1, 1);
        item.body.start(function* () {
            let t = 0;
            while (t < 0.3) { t += rt.time.dt; item.body.rotation = 0.08 * Math.sin(t / 0.3 * Math.PI * 3) * (1 - t / 0.3); yield; }
            item.body.rotation = 0;
        });
    }

    // ---------- 講話、小熊的動作 ----------

    /** 照順序念幾句（台詞鍵）；沒有聲音檔的那一句自己跳過。 */
    function say(keys) {
        lastScript = keys.slice();
        VoiceService.playSequence(keys.map(key => Prompts.named(key)));
    }

    function act(what) {
        mascot.react(what.pose, what.seconds, !!what.jump);
        if (!what.breathe) return;
        breather.stopAll();
        breather.start(function* () {
            let t = 0;
            while (t < BREATH.seconds) {
                t += rt.time.dt;
                breathe(BREATH.grow * Math.sin(rt.clamp01(t / BREATH.seconds) * Math.PI));
                yield;
            }
            breathe(0);
        });
    }

    /** 整隻放大 k 成，腳底留在原地。 */
    function breathe(k) {
        breather.setScale(1 + k, 1 + k);
        breather.setPos(BEAR.pos[0], BEAR.pos[1] + BEAR.size * k / 2);
    }

    /** 點小熊：再問一次。問的時候一樣不收，問完才回到 waiting。 */
    function repeat() {
        if (phase !== 'waiting' || cooling) return;
        screen.start(ask());
    }

    function* ask() {
        phase = 'intro';
        mascot.react(Pose.Think, 1.6, false);
        say([target.ask]);
        yield 0.35;
        yield* VoiceService.waitForSpeech(0.1);
        phase = 'waiting';
    }

    // ---------- 一題 ----------

    /** 這一檔出哪幾種心情：每個人的那張臉都在的才出。 */
    function usable() {
        return def().feelings.filter(id => def().who.every(who => assets.art('play', faceArt(who, id))));
    }

    function newRound() {
        index = 0;
        plan = planFeelings(usable(), FEELINGS_ROUND, Math.random, lastAsked);
        newTask();
    }

    function newTask() {
        stopHint();
        misses = 0; assisted = false; cooling = false;
        for (const node of faceBox.nodes.slice()) node.remove();
        faces = [];
        target = Feelings.find(f => f.id === plan[index]) || null;
        if (!target) { console.warn('[BabyApp] 心情找不到可以用的臉。'); phase = 'loading'; return; }
        lastAsked = target.id;
        faces = dealFaces(target.id, usable(), def().who, def().faces, Math.random).map(makeFace);
        faceBox._childrenChanged();
        VoiceService.preload(...[target.ask, target.name, target.cope, FeelingsLines.here, FeelingsLines.done].map(key => Prompts.named(key)));
        screen.start(function* () { phase = 'intro'; yield 0.4; yield* ask(); }());
    }

    const rightFace = () => faces.find(item => item.feeling === target.id);

    function tap(item) {
        if (resting) { wake(); return; }
        if (faces.indexOf(item) < 0) return;
        if (phase === 'intro' || (phase === 'waiting' && cooling)) { if (!cooling) wiggle(item); return; }      // 先聽完再點
        if (phase !== 'waiting') return;
        if (item.feeling === target.id) { screen.start(result(false)); return; }
        // 點錯：縮一下就回來，沒有錯誤音；小熊再問一次；晚一點對的才亮
        misses++;
        cooling = true;
        VoiceService.playEffect('tap', 0.8, 0.7);
        pulse(item, -0.14, MISS_BACK);
        mascot.react(Pose.Think, 1.2, false);
        if (misses >= HELP_AFTER_MISSES) {
            phase = 'helping';
            stopHint();
            screen.start(function* () { yield 0.6; yield* result(true); }());
            return;
        }
        screen.start(function* () { yield MISS_BACK; cooling = false; }());
        screen.start(ask());        // 再問一次：一樣先聽完再點
        if (!hintWait && !hint) {
            hintWait = screen.start(function* () {
                yield HINT_DELAY;
                hintWait = null;
                if (phase === 'waiting' || phase === 'intro') { hint = target.id; assisted = true; glow(rightFace()); }
            }());
        }
    }

    function glow(item) {
        item.halo.setActive(true);
        item.halo.alpha = 0;
        item.root.start(function* () {
            let t = 0;
            while (item.halo.active) { t += rt.time.dt; item.halo.alpha = 0.55 + 0.35 * Math.sin(t * 4); yield; }
        });
    }

    function stopHint() {
        if (hintWait) { screen.stop(hintWait); hintWait = null; }
        hint = null;
        for (const item of faces) item.halo.setActive(false);
    }

    /** 對的那張彈一下、別張淡掉，小熊說牠會怎麼做。helped＝小熊告訴他的。 */
    function* result(helped) {
        phase = helped ? 'helping' : 'result';
        stopHint();
        const right = rightFace();
        for (const item of faces) if (item !== right) fade(item);
        pulse(right, 0.14, 0.5);
        if (helped) {
            assisted = true;
            glow(right);
            say([FeelingsLines.here, target.name]);
            yield 0.9;
            yield* VoiceService.waitForSpeech(0.2);
        } else {
            VoiceService.playTap();
            if (!assisted) VoiceService.playCorrect();
            yield 0.6;
        }
        act(target.act);
        say([target.cope]);
        yield RESULT_MIN;
        yield* VoiceService.waitForSpeech(NEXT_DELAY);
        index++;
        if (index >= plan.length) { yield* roundEnd(); return; }
        newTask();
    }

    function fade(item) {
        item.root.start(function* () {
            let t = 0;
            while (t < 0.3) { t += rt.time.dt; item.body.alpha = rt.lerp(1, FADED, rt.clamp01(t / 0.3)); yield; }
        });
    }

    function* roundEnd() {
        phase = 'roundEnd';
        say([FeelingsLines.done]);
        mascot.react(Pose.Happy, 2.0);
        yield 1.2;
        yield* VoiceService.waitForSpeech(0.5);
        if (WAIT_FOR_TAP) {
            phase = 'rest';
            resting = true;
            mascot.react(Pose.Sleep, 3600, false);
            restArea.setActive(true);
            while (resting) yield;
            restArea.setActive(false);
            mascot.react(Pose.Happy, 1.2);
            VoiceService.playTap();
            yield 0.5;
        }
        newRound();
    }

    function wake() {
        if (!resting) return false;
        resting = false;
        return true;
    }

    // ---------- 難度鈕 ----------

    function drawKnob() {
        for (const node of knobFace.nodes.slice()) node.remove();
        const n = def().faces, d = 0.28, gap = 0.06, left = (1 - n * d - (n - 1) * gap) / 2;
        for (let k = 0; k < n; k++) {
            const x = left + k * (d + gap);
            ui.anchor(ui.circle('Dot' + k, knobFace, DOT), [x, 0.5 - d / 2], [x + d, 0.5 + d / 2]);
        }
    }

    function cycleLevel() {
        VoiceService.playTap();
        level = FeelingsLevels[(FeelingsLevels.indexOf(level) + 1) % FeelingsLevels.length];
        saveLevel(FEELINGS_LEVEL_KEY, level);
        drawKnob();
        calm();
        newRound();
    }

    function calm() {
        screen.stopAll();
        breather.stopAll();
        breathe(0);
        VoiceService.stopVoice();
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        resting = false;
        restArea.setActive(false);
        hintWait = null;
    }

    screen.onEnable(() => {
        level = readLevel(FEELINGS_LEVEL_KEY, FeelingsLevels, FEELINGS_DEFAULT_LEVEL, 'int');
        drawKnob();
        calm();
        newRound();
    });
    screen.onDisable(calm);

    /** 首頁的鏡子現在開不開：每一種心情的問句，現在這個語言都有聲音才開（中英文各看各的）；設定把語音關掉也不開（聽不到就不知道在問哪個）。 */
    screen.canOpen = () => AppSettings.voiceEnabled && Feelings.every(f => !!Prompts.named(f.ask));

    // ---------- 給 ?debug 看的：__babyapp.app.screens.feelings.game ----------
    screen.game = {
        get level() { return level; },
        get plan() { return plan.slice(); },
        get index() { return index; },
        get target() { return target ? target.id : null; },
        get faces() { return faces.map(item => ({ feeling: item.feeling, who: item.who })); },
        get phase() { return phase; },
        get misses() { return misses; },
        get hint() { return hint; },
        get assisted() { return assisted; },
        get resting() { return resting; },
        get canOpen() { return screen.canOpen(); },
        get lastScript() { return lastScript.slice(); },
        /** 點第 i 張臉（走跟手指一樣的路） */
        choose(i) { if (faces[i]) tap(faces[i]); return !!faces[i]; },
        wake,
        repeat,
        cycleLevel,
        faceCenter(i) { return faces[i] ? toClient(faces[i].root.toWorld(0, 0)) : null; },
        bearCenter() { return toClient(mascot.toWorld(0, 0)); },
        buttonCenter() { return toClient(knob.toWorld(0, 0)); },
        layout() {
            return layoutCheck(app, [['home', home], ['button', knob], ['bear', mascot]].concat(faces.map((item, i) => ['face' + i, item.root])));
        }
    };
    function toClient(global) {
        const r = app.pixi.canvas.getBoundingClientRect();
        return { x: Math.round(global.x + r.left), y: Math.round(global.y + r.top) };
    }

    return screen;
}
