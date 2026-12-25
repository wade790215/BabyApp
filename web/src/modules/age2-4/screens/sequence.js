// 排一排（2026-12-25；從臥室攤開的圖畫書進，家的長按回臥室）：上面幾個空格、下面幾張洗過的圖卡，先做什麼、再做什麼？
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D3。三檔：一個故事 2、3、4 張。預設 2 張、不會自己變難。
// 小熊問「先做什麼呢？」，下一個要放的空格跳一下、框是蜂蜜色——所以沒有聲音也看得出來要放哪裡。念完才收（那時候點了只晃一下）。
// 點一張、或拖到上面那一排的任何地方＝放進下一個空格：對了扣進去、念那一步的話，再問「然後呢？」。
// 拿錯不是錯：那張跳回去、沒有錯誤音；過 HINT_DELAY 還沒放對，對的那張後面才亮；同一格第二次拿錯，對的自己飛上去（那個故事不響答對聲）。
// 排完從頭念一遍（念到哪張哪張跳一下）。一輪三個故事，做完小熊睡著，點一下才有下一輪。
// 做了什麼只在記憶體，**什麼都不存**（不要叫 UsageStats），只記難度鈕。
// 畫面這支裡沒有任何一個故事、一張圖、一句話的名字：全部照 modules/age2-4/sequencedata.js；洗牌的純函式在 modules/age2-4/gameplan.js。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { Prompts } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { readLevel, saveLevel, SEQUENCE_STEPS_KEY } from '../agelevels.js';
import { layoutCheck } from '../../../core/layoutcheck.js';
import { planStories, dealSequence } from '../gameplan.js';
import { SequenceLevels, SEQUENCE_DEFAULT_STEPS, SEQUENCE_ROUND, SequenceStories, SequenceLines, storySteps } from '../sequencedata.js';

const KNOB = { pos: [-100, -275], size: 124 };
const BEAR = { pos: [150, 175], size: 270 };
const ROW = { bottom: 0.52, top: 0.95, offLeft: 70, offRight: 200, spacing: 64, maxCell: 330 };     // 上面的空格（右邊讓家和鈕）
const HAND = { bottom: 0.06, top: 0.46, offLeft: 330, offRight: 200, spacing: 34, maxCell: 300 };   // 下面的圖卡（左邊讓小熊）
const ARROW = 40;                              // 空格中間的小箭頭多大
const CARD_RADIUS = 34;
const CARD_PAD = 0.07;                         // 圖離卡片的邊留多少（卡片邊長的比例）
const SLOT_RING = 0xE3CFA8;
const SLOT_NEXT = 0xF6B93B;                    // 下一個要放的空格
const ARROW_TINT = 0xC9A77C;
const GLOW = 0xFFE8A3;
const SAY_MIN = 0.8;                           // 從頭念一遍的時候每一張至少停多久（沒有聲音也有節奏）
const HINT_DELAY = 3;                          // 拿錯之後過幾秒，對的那張才亮
const HELP_AFTER_MISSES = 2;                   // 同一格第幾次拿錯，對的那張自己飛上去
const MISS_BACK = 0.45;                        // 拿錯那張跳回去要幾秒（這時候再點不算第二次）
const FLY = 0.4;
const NEXT_DELAY = 0.9;                        // 念完一遍之後停多久才換下一個故事
const DROP_MARGIN = 40;                        // 拖到上面那一排外面多遠以內也算
const TAP_SLOP = 60;                           // 點的時候手指滑了一下（設計單位）：沒滑多遠就放手，還是算點
const EDGE_DEAD = 0.04;                        // 最下面 4% 不接（扶著平板的手掌）
const WAIT_FOR_TAP = true;

export function create(parent, app) {
    const screen = ui.screen('SequenceScreen', parent);

    const rowBox = ui.child('Row', screen);
    ui.anchor(rowBox, [0, ROW.bottom], [1, ROW.top], [ROW.offLeft, 0], [-ROW.offRight, 0]);
    stripLayout(rowBox, ROW, () => slots, () => arrows);

    const mascot = createMascot(screen, [0, 0], BEAR.pos, BEAR.size, { draggable: false });
    mascot.onTapped(() => { if (resting) wake(); else repeat(); });

    const handBox = ui.child('Hand', screen);
    ui.anchor(handBox, [0, HAND.bottom], [1, HAND.top], [HAND.offLeft, 0], [-HAND.offRight, 0]);
    stripLayout(handBox, HAND, () => hand, () => []);

    const restArea = ui.dismissArea(screen);
    restArea.setActive(false);
    restArea.onTap(() => wake());

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());

    // 一個故事幾張：按住換。鈕面是幾張小卡片，沒有字
    const { button: knob } = ui.holdButton('StepsButton', screen, null, 0xFFFFFF, [1, 1], KNOB.pos, KNOB.size);
    const knobFace = ui.child('Face', knob);
    ui.anchor(knobFace, [0.16, 0.16], [0.84, 0.84]);
    knob.onTriggered(() => cycleLevel());

    let steps = SEQUENCE_DEFAULT_STEPS;
    let stories = [];            // 這一輪的故事
    let index = 0;               // 這一輪第幾個故事（0 起）
    let story = null, lastStory = null;
    let order = [];              // 對的順序：[{ art, line }…]
    let slots = [], arrows = [], hand = [];
    let placed = 0;              // 已經放好幾張
    let misses = 0;              // 現在這一格拿錯幾次
    let hint = null, assisted = false;
    let phase = 'loading';       // loading／intro／waiting／result／helping／telling／roundEnd／rest
    let resting = false;
    let hintWait = null;
    let cooling = false;         // 剛拿錯、那張還在跳回去
    let lastScript = [];

    // ---------- 排法：一條線上的正方形格子，整排置中 ----------

    function stripLayout(node, box, getItems, getBetween) {
        const put = (item, n, x, size) => {
            item.anchorMin.x = item.anchorMax.x = n.pivotUV.x;
            item.anchorMin.y = item.anchorMax.y = n.pivotUV.y;
            item.pivotUV.x = item.pivotUV.y = 0.5;
            item.sizeDelta.x = item.sizeDelta.y = size;
            item.anchoredPosition.x = (0.5 - n.pivotUV.x) * n._w + x;
            item.anchoredPosition.y = (0.5 - n.pivotUV.y) * n._h;
        };
        node.layoutFn = n => {
            const items = getItems(), count = items.length;
            if (count === 0) return;
            const cell = Math.max(1, Math.min(n._h, box.maxCell, (n._w - box.spacing * (count - 1)) / count));
            const step = cell + box.spacing, left = -(count - 1) * step / 2;
            items.forEach((item, i) => put(item.root, n, left + i * step, cell));
            getBetween().forEach((item, i) => put(item, n, left + (i + 0.5) * step, ARROW));
        };
    }

    // ---------- 一張圖卡、一個空格 ----------

    /** root 是位置（排法管的）、body 是會動的那一層、halo 在後面（提示用）。 */
    function makeCard(parentNode, step, name) {
        const root = ui.child(name, parentNode);
        const halo = ui.rounded('Halo', root, GLOW, 1, CARD_RADIUS + 16);
        ui.inset(halo, -16);
        halo.setActive(false);
        const body = ui.child('Body', root);
        ui.stretch(body);
        ui.stretch(ui.addShadow(ui.rounded('Paper', body, 0xFFFFFF, 1, CARD_RADIUS), 5));
        const pic = ui.image('Pic', body, assets.art('play', step.art), { preserveAspect: true, maxSize: 512 });
        ui.anchor(pic, [CARD_PAD, CARD_PAD], [1 - CARD_PAD, 1 - CARD_PAD]);
        return { root, halo, body, art: step.art, line: step.line, dragging: false, used: false };
    }

    function makeSlot(i) {
        const root = ui.child('Slot' + i, rowBox);
        const body = ui.child('Body', root);
        ui.stretch(body);
        ui.stretch(ui.rounded('Ring', body, SLOT_RING, 0.9, CARD_RADIUS));
        const next = ui.rounded('Next', body, SLOT_NEXT, 1, CARD_RADIUS);
        ui.stretch(next);
        next.setActive(false);
        ui.inset(ui.rounded('Hole', body, 0xFFFBF2, 1, CARD_RADIUS - 8), 8);
        return { root, body, next, card: null };
    }

    function hop(node, height, seconds) {
        node.start(function* () {
            let t = 0;
            while (t < seconds) { t += rt.time.dt; node.setPos(0, height * Math.sin(rt.clamp01(t / seconds) * Math.PI)); yield; }
            node.setPos(0, 0);
        });
    }

    function wiggle(node) {
        node.start(function* () {
            let t = 0;
            while (t < 0.3) { t += rt.time.dt; node.rotation = 0.08 * Math.sin(t / 0.3 * Math.PI * 3) * (1 - t / 0.3); yield; }
            node.rotation = 0;
        });
    }

    // ---------- 講話 ----------

    /** 照順序念幾句（台詞鍵）；沒有聲音檔的那一句自己跳過。 */
    function say(keys) {
        lastScript = keys.slice();
        VoiceService.playSequence(keys.map(key => Prompts.named(key)));
    }

    function question() {
        return placed === 0 ? SequenceLines.first : SequenceLines.then;
    }

    /** 指給他看下一格：框變蜂蜜色、跳一下。 */
    function pointAtSlot() {
        slots.forEach((slot, i) => slot.next.setActive(i === placed));
        if (slots[placed]) hop(slots[placed].body, slots[placed].root.h * 0.08, 0.35);
    }

    /** 點小熊：再問一次。問的時候一樣不收，問完才回到 waiting。 */
    function repeat() {
        if (phase !== 'waiting') return;
        screen.start(ask(true));
    }

    function* ask(speak) {
        phase = 'intro';
        pointAtSlot();
        mascot.react(Pose.Think, 1.6, false);
        if (speak) say([question()]);
        yield 0.35;
        yield* VoiceService.waitForSpeech(0.1);
        phase = 'waiting';
    }

    // ---------- 一個故事 ----------

    /** 圖都在的故事才拿來用（少一張就整個故事不出）。 */
    function usableStories() {
        return SequenceStories.filter(s => storySteps(s, steps).every(step => assets.art('play', step.art)));
    }

    function clearTable() {
        for (const node of rowBox.nodes.slice()) node.remove();
        for (const node of handBox.nodes.slice()) node.remove();
        slots = []; arrows = []; hand = [];
    }

    function newRound() {
        index = 0;
        stories = planStories(usableStories().map(s => s.id), SEQUENCE_ROUND, Math.random, lastStory);
        newStory();
    }

    function newStory() {
        stopHint();
        placed = 0; misses = 0; assisted = false; cooling = false;
        clearTable();
        story = SequenceStories.find(s => s.id === stories[index]) || null;
        if (!story) { console.warn('[BabyApp] 排一排找不到可以用的故事圖。'); order = []; phase = 'loading'; return; }
        lastStory = story.id;
        order = storySteps(story, steps);
        slots = order.map((step, i) => makeSlot(i));
        arrows = order.slice(1).map((step, i) => {
            const arrow = ui.image('Arrow' + i, rowBox, ui.icon('play'), { tint: ARROW_TINT, preserveAspect: true, maxSize: 128 });
            return arrow;
        });
        const arts = dealSequence(order.map(step => step.art), Math.random);
        hand = arts.map((art, i) => makeCard(handBox, order.find(step => step.art === art), 'Card' + i));
        hand.forEach(listenCard);
        rowBox._childrenChanged();
        handBox._childrenChanged();
        VoiceService.preload(...order.map(step => step.line).concat([SequenceLines.first, SequenceLines.then, SequenceLines.done])
            .map(key => Prompts.named(key)));
        screen.start(function* () { phase = 'intro'; yield 0.4; yield* ask(true); }());
    }

    // 換了故事、放進去了的那張，手指可能還按著：每一步都看這張還在不在下面
    function live(card) {
        return hand.indexOf(card) >= 0 && !card.used;
    }

    function listenCard(card) {
        ui.draggable(card.root, {
            onBegin: e => {
                card.grab = card.root.fromWorld(e.global);
                if (phase !== 'waiting' || cooling || !live(card)) return;
                card.dragging = true;
                card.body.stopAll();
                card.body.rotation = 0;
                card.root.parent.addChild(card.root);      // 拖著的那張疊在別張上面（排法照 hand 的順序，不受影響）
            },
            onDrag: e => {
                if (!card.dragging) return;
                const p = card.root.fromWorld(e.global);
                card.body.setPos(p.x, p.y);
            },
            onEnd: e => {
                if (e.cancelled) { card.dragging = false; card.body.setPos(0, 0); return; }      // 離開畫面、換檔
                if (!card.dragging) { if (live(card)) wiggle(card.body); return; }              // 還在念題目的時候拖：晃一下
                card.dragging = false;
                const p = card.root.fromWorld(e.global);
                if (phase === 'waiting' && !cooling && Math.hypot(p.x - card.grab.x, p.y - card.grab.y) < TAP_SLOP) { tapCard(card); return; }
                dropped(card, e.global);
            },
            onTap: e => {
                if (e.global.y > app.pixi.screen.height * (1 - EDGE_DEAD)) return;
                tapCard(card);
            }
        });
    }

    function tapCard(card) {
        if (resting) { wake(); return; }
        if (!live(card)) return;
        if (phase !== 'waiting' || cooling) { if (!card.dragging) wiggle(card.body); return; }     // 先聽完再做；拿錯那張還在跳回去的時候不算
        choose(card);
    }

    function dropped(card, global) {
        if (!live(card)) return;
        const p = rowBox.fromWorld(global);
        const inRow = Math.abs(p.x) < rowBox.w / 2 + DROP_MARGIN && Math.abs(p.y) < rowBox.h / 2 + DROP_MARGIN;
        if (inRow && phase === 'waiting' && !cooling) { choose(card); return; }
        // 放在別的地方：滑回去，不算
        slideBack(card, 0.25, null);
    }

    /** 從現在的位置回到原位；toward 有給就先往那邊跳一小段。 */
    function slideBack(card, seconds, toward) {
        const from = { x: card.body.posX, y: card.body.posY };
        card.body.start(function* () {
            let t = 0;
            while (t < seconds) {
                t += rt.time.dt;
                const p = rt.clamp01(t / seconds), left = 1 - rt.smoothStep(p), k = toward ? 0.22 * Math.sin(p * Math.PI) : 0;
                card.body.setPos(from.x * left + (toward ? toward.x * k : 0), from.y * left + (toward ? toward.y * k : 0));
                yield;
            }
            card.body.setPos(0, 0);
        });
    }

    function rightCard() {
        return hand.find(card => !card.used && card.art === order[placed].art);
    }

    /** 選了這張（點的、拖的）。 */
    function choose(card) {
        if (card.art === order[placed].art) { screen.start(place(card, false)); return; }
        // 拿錯：往空格跳一小段就回去，沒有錯誤音；小熊再問一次；晚一點對的才亮
        misses++;
        cooling = true;
        screen.start(function* () { yield MISS_BACK; cooling = false; }());
        VoiceService.playEffect('tap', 0.8, 0.7);
        slideBack(card, MISS_BACK, toLocal(card.root, slots[placed].root));
        mascot.react(Pose.Think, 1.2, false);
        if (misses >= HELP_AFTER_MISSES) {
            phase = 'helping';
            stopHint();
            screen.start(function* () { yield 0.6; yield* place(rightCard(), true); }());
            return;
        }
        if (Prompts.named(question())) say([question()]);
        hintWait = screen.start(function* () {
            yield HINT_DELAY;
            hintWait = null;
            if (phase === 'waiting' || phase === 'intro') showHint();
        }());
    }

    function showHint() {
        const card = rightCard();
        if (!card) return;
        hint = card.art;
        assisted = true;
        card.halo.setActive(true);
        card.halo.alpha = 0;
        card.root.start(function* () {
            let t = 0;
            while (hint === card.art && card.halo.active) { t += rt.time.dt; card.halo.alpha = 0.55 + 0.35 * Math.sin(t * 4); yield; }
        });
    }

    function stopHint() {
        if (hintWait) { screen.stop(hintWait); hintWait = null; }
        hint = null;
        for (const card of hand) card.halo.setActive(false);
    }

    /** 對的那張飛到下一個空格扣進去、念那一步的話。helped＝幫忙飛上去的。 */
    function* place(card, helped) {
        phase = helped ? 'helping' : 'result';
        if (helped) assisted = true;
        stopHint();
        card.used = true;
        card.dragging = false;
        card.body.stopAll();
        card.body.rotation = 0;
        card.root.parent.addChild(card.root);
        const slot = slots[placed];
        const from = { x: card.body.posX, y: card.body.posY };
        const to = toLocal(card.root, slot.root);
        const scale = slot.root.w / Math.max(1, card.root.w);
        let t = 0;
        while (t < FLY) {
            t += rt.time.dt;
            const p = rt.smoothStep(t / FLY);
            card.body.setPos(rt.lerp(from.x, to.x, p), rt.lerp(from.y, to.y, p) + Math.sin(p * Math.PI) * card.root.h * 0.12);
            const s = rt.lerp(1, scale, p);
            card.body.setScale(s, s);
            yield;
        }
        // 空格換成真的一張；下面那個位置空著（別張不會跳來跳去）
        slot.next.setActive(false);
        slot.card = makeCard(slot.root, order[placed], 'Filled');
        ui.stretch(slot.card.root);
        card.root.setActive(false);
        placed++;
        misses = 0;
        const last = placed >= order.length;
        VoiceService.playEffect('tap', 1 + 0.12 * (placed - 1));
        mascot.react(Pose.Happy, 1.2, false);
        say(last ? [order[placed - 1].line] : [order[placed - 1].line, SequenceLines.then]);
        hop(slot.card.body, slot.root.h * 0.06, 0.3);
        yield 0.45;
        if (!last) { yield* ask(false); return; }
        yield* VoiceService.waitForSpeech(0.3);
        yield* tell();
        index++;
        if (index >= stories.length) { yield* roundEnd(); return; }
        newStory();
    }

    /** 排完了：從頭念一遍，念到哪張哪張跳一下。 */
    function* tell() {
        phase = 'telling';
        if (!assisted) VoiceService.playCorrect();
        mascot.react(Pose.Happy, 1.6, false);
        yield 0.7;
        for (let i = 0; i < slots.length; i++) {
            hop(slots[i].card.body, slots[i].root.h * 0.1, 0.4);
            say([order[i].line]);
            yield SAY_MIN;
            yield* VoiceService.waitForSpeech(0.1);
        }
        yield NEXT_DELAY;
    }

    function* roundEnd() {
        phase = 'roundEnd';
        say([SequenceLines.done]);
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

    /** to 那個 Node 的中心，在 from 自己座標裡是哪裡。 */
    function toLocal(from, to) {
        return from.fromWorld(to.toWorld(0, 0));
    }

    // ---------- 難度鈕 ----------

    function drawKnob() {
        for (const node of knobFace.nodes.slice()) node.remove();
        const gap = 0.07, d = Math.min(0.32, (1 - gap * (steps - 1)) / steps), left = (1 - steps * d - (steps - 1) * gap) / 2;
        for (let k = 0; k < steps; k++) {
            const x = left + k * (d + gap);
            ui.anchor(ui.rounded('Card' + k, knobFace, SLOT_NEXT, 1, 6), [x, 0.5 - d * 0.65], [x + d, 0.5 + d * 0.65]);
        }
    }

    function cycleLevel() {
        VoiceService.playTap();
        steps = SequenceLevels[(SequenceLevels.indexOf(steps) + 1) % SequenceLevels.length];
        saveLevel(SEQUENCE_STEPS_KEY, steps);
        drawKnob();
        restart();
    }

    function calm() {
        screen.stopAll();
        VoiceService.stopVoice();
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        resting = false;
        restArea.setActive(false);
        hintWait = null;
    }

    function restart() {
        calm();
        newRound();
    }

    screen.onEnable(() => {
        steps = readLevel(SEQUENCE_STEPS_KEY, SequenceLevels, SEQUENCE_DEFAULT_STEPS, 'int');
        drawKnob();
        restart();
    });
    screen.onDisable(calm);

    // ---------- 給 ?debug 看的：__babyapp.app.screens.sequence.game ----------
    screen.game = {
        get steps() { return steps; },
        get stories() { return stories.slice(); },
        get story() { return story ? story.id : null; },
        get index() { return index; },
        get order() { return order.map(step => step.art); },
        get placed() { return order.slice(0, placed).map(step => step.art); },
        get hand() { return hand.filter(card => !card.used).map(card => card.art); },
        get phase() { return phase; },
        get misses() { return misses; },
        get hint() { return hint; },
        get assisted() { return assisted; },
        get resting() { return resting; },
        get lastScript() { return lastScript.slice(); },
        /** 選那一張（走跟點一下一樣的路） */
        place(art) { const card = hand.find(c => c.art === art && !c.used); if (card) tapCard(card); return !!card; },
        wake,
        repeat,
        cycleLevel,
        cardCenter(art) { const card = hand.find(c => c.art === art); return card ? toClient(card.root.toWorld(0, 0)) : null; },
        slotCenter(i) { return toClient(slots[i].root.toWorld(0, 0)); },
        bearCenter() { return toClient(mascot.toWorld(0, 0)); },
        buttonCenter() { return toClient(knob.toWorld(0, 0)); },
        layout() {
            return layoutCheck(app, [['home', home], ['button', knob], ['bear', mascot]]
                .concat(slots.map((slot, i) => ['slot' + i, slot.root]), hand.filter(card => !card.used).map((card, i) => ['card' + i, card.root])));
        }
    };
    function toClient(global) {
        const r = app.pixi.canvas.getBoundingClientRect();
        return { x: Math.round(global.x + r.left), y: Math.round(global.y + r.top) };
    }

    return screen;
}
