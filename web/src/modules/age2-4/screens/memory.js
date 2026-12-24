// 翻翻牌（2026-12-23；從臥室小桌上那幾張蓋著的卡進，家的長按回臥室）：一盤 4 對或 6 對卡蓋著，翻兩張一樣的就留著翻開。
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D1。給 3～4 歲的記憶玩法，但 2～3 歲那一檔（4 對、先全部翻開看 2.5 秒）也玩得起來。
// 沒有分數、沒有計時、沒有錯：翻到不一樣的停一下就蓋回去、一聲輕的翻紙聲；連續幾次翻不到，一對兩張都翻開過的淡淡亮一下（之後那一盤不響答對聲）。
// 一盤配完：卡飛進小熊懷裡、小熊睡著，點一下才有下一盤（是收尾不是關卡）。做了什麼只在記憶體，**什麼都不存**（不要叫 UsageStats），只記難度鈕。
// 畫面這支裡沒有任何一張卡、一句話的名字：全部照 modules/age2-4/memorydata.js。發牌的純函式 dealMemory 在 modules/age2-4/gameplan.js。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, Prompts } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { readLevel, saveLevel, MEMORY_PAIRS_KEY } from '../agelevels.js';
import { layoutCheck } from '../../../core/layoutcheck.js';
import { dealMemory } from '../gameplan.js';
import { MemoryLevels, MEMORY_DEFAULT_PAIRS, MemoryBoard, MemoryLines } from '../memorydata.js';

const C = ui.Colors;
const MAX_CARDS = 12;
const KNOB = { pos: [-100, -275], size: 124 };           // 難度鈕：跟其他玩法一樣在家的下面
const BEAR = { pos: [150, 175], size: 270 };              // 左下角比較小的小熊（左下角往右上的中心點）
const GRID = { offLeft: 310, offRight: 185, bottom: 0.05, top: 0.95, spacing: 20 };   // 格子：左邊讓小熊、右邊讓家和鈕；最下面 5% 不放（扶著平板的手）
const BACK_COLOR = 0xF5C93F;                              // 卡背：蜂蜜色加一個奶油色的肉球
const PAW_COLOR = 0xFBF0D6;
const GLOW = 0xFFE8A3;
const FLIP = 0.24;                                        // 翻一張要幾秒（縮成一條線再翻開）
const MATCHED_GLOW = 0.8;                                 // 配好的那一對後面一直亮著多亮
const FINISH_DELAY = 0.7;                                 // 最後一對配好之後停多久才收
const WAIT_FOR_TAP = true;                                // 一盤做完小熊睡著，點一下才有下一盤

export function create(parent, app) {
    const screen = ui.screen('MemoryScreen', parent);

    const grid = ui.child('Grid', screen);
    ui.anchor(grid, [0, GRID.bottom], [1, GRID.top], [GRID.offLeft, 0], [-GRID.offRight, 0]);
    ui.responsiveGrid(grid, GRID.spacing, 400);

    const cards = [];
    for (let i = 0; i < MAX_CARDS; i++) cards.push(makeCard(i));

    // 小熊在左下角，點牠＝再說一次「一樣的在哪裡？」；睡著的時候點牠＝叫醒
    const mascot = createMascot(screen, [0, 0], BEAR.pos, BEAR.size, { draggable: false });
    mascot.onTapped(() => { if (resting) wake(); else repeat(); });

    // 一盤做完、小熊睡著的時候才開：整個畫面一片透明的鈕，點哪裡都是把小熊叫起來（家和鈕在它前面，照常能按）
    const restArea = ui.dismissArea(screen);
    restArea.setActive(false);
    restArea.onTap(() => wake());

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());

    // 幾對：按住換。鈕面是一盤的小格子（4×2 或 4×3），沒有字
    const { button: knob } = ui.holdButton('PairsButton', screen, null, 0xFFFFFF, [1, 1], KNOB.pos, KNOB.size);
    const knobFace = ui.child('Face', knob);
    ui.anchor(knobFace, [0.22, 0.24], [0.78, 0.76]);
    knob.onTriggered(() => cycleLevel());

    let pairs = MEMORY_DEFAULT_PAIRS;
    let deckId = null, lastDeck = null, lastPicked = null;
    let count = 0;                 // 這一盤幾張
    let open = [];                 // 現在翻開、還沒配好的那一兩張（格子的編號）
    let misses = 0;                // 連續幾次翻不到一對（配到一對就歸零、亮過提示也歸零）
    let hint = null;               // 提示的那一對（卡的 id）
    let assisted = false;          // 這一盤亮過提示：配完不響答對聲
    let phase = 'loading';         // loading／preview／asking／playing／done／rest
    let resting = false;
    let closer = null;             // 翻到不一樣：等一下就蓋回去的那一段
    let lastScript = [];

    // ---------- 一張卡 ----------

    function makeCard(i) {
        const root = ui.child('Card' + i, grid);
        root.setRaycast(true);
        const halo = ui.rounded('Halo', root, GLOW, 1);
        ui.inset(halo, -12);
        halo.setActive(false);
        const inner = ui.child('Inner', root);
        ui.stretch(inner);
        const { root: back, fill: backFill } = ui.tile('Back', inner, 0, 0, BACK_COLOR);
        ui.stretch(back);
        const pad = ui.circle('Pad', backFill, PAW_COLOR);
        ui.anchor(pad, [0.3, 0.2], [0.7, 0.54]);
        [[0.2, 0.55, 0.36, 0.71], [0.42, 0.62, 0.58, 0.78], [0.64, 0.55, 0.8, 0.71]].forEach((r, k) => {
            const toe = ui.circle('Toe' + k, backFill, PAW_COLOR);
            ui.anchor(toe, [r[0], r[1]], [r[2], r[3]]);
        });
        const { root: front } = ui.tile('Front', inner, 0, 0, 0xFFFFFF);
        ui.stretch(front);
        const thumb = ui.image('Thumb', front, null, { preserveAspect: true, maxSize: 512 });
        ui.inset(thumb, 16);
        front.setActive(false);
        root.onTap(() => tap(i));
        return { root, halo, inner, back, front, thumb, id: null, card: null, up: false, matched: false, seen: false, anim: null, glow: null };
    }

    function setFace(c, up) {
        c.up = up;
        c.back.setActive(!up);
        c.front.setActive(up);
    }

    /** 翻過來（up）或蓋回去：先縮成一條線、換面、再打開。 */
    function flip(c, up) {
        if (c.anim) c.root.stop(c.anim);
        c.inner.rotation = 0;            // 晃到一半被翻：先擺正
        c.anim = c.root.start(function* () {
            const half = FLIP / 2;
            let t = 0;
            while (t < half) { t += rt.time.dt; c.inner.setScale(1 - rt.clamp01(t / half), 1); yield; }
            setFace(c, up);
            t = 0;
            while (t < half) { t += rt.time.dt; c.inner.setScale(rt.clamp01(t / half), 1); yield; }
            c.inner.setScale(1, 1);
            c.anim = null;
        });
    }

    /** 點了不算（小熊還在講、已經配好的、已經翻開的）：卡左右晃一下，不出聲。 */
    function wiggle(c) {
        if (c.anim) return;
        c.anim = c.root.start(function* () {
            let t = 0;
            while (t < 0.3) { t += rt.time.dt; c.inner.rotation = 0.06 * Math.sin(t / 0.3 * Math.PI * 3) * (1 - t / 0.3); yield; }
            c.inner.rotation = 0;
            c.anim = null;
        });
    }

    function bounce(c) {
        c.root.start(function* () {
            let t = 0;
            while (t < 0.45) { t += rt.time.dt; const s = 1 + 0.08 * Math.sin(rt.clamp01(t / 0.45) * Math.PI); c.inner.setScale(s, s); yield; }
            c.inner.setScale(1, 1);
        });
    }

    /** 提示：那一張後面淡淡亮三下。 */
    function glow(c) {
        if (c.glow) c.root.stop(c.glow);
        c.halo.setActive(true);
        c.glow = c.root.start(function* () {
            const D = 2.4;
            let t = 0;
            while (t < D) { t += rt.time.dt; c.halo.alpha = 0.7 * Math.abs(Math.sin(rt.clamp01(t / D) * Math.PI * 3)); yield; }
            c.halo.alpha = c.matched ? MATCHED_GLOW : 0;
            c.halo.setActive(c.matched);
            c.glow = null;
        });
    }

    // ---------- 講話 ----------

    /** 小熊說一串：每一段是台詞鍵或 { card }（念那張卡的名字）。沒有聲音檔的段落自己跳過；lastScript 記想念什麼。 */
    function say(parts) {
        lastScript = parts.map(p => (typeof p === 'string' ? p : p.card.id));
        VoiceService.playSequence(parts.map(p => (typeof p === 'string' ? Prompts.named(p) : p.card.localizedVoice)));
    }

    function repeat() {
        if (phase !== 'playing') return;
        mascot.react(Pose.Think, 1.2, false);
        say([MemoryLines.ask]);
    }

    // ---------- 一盤 ----------

    function decksForBoard() {
        return MemoryBoard.decks.map(id => DeckLibrary.find(id))
            .filter(deck => deck && deck.cards.filter(card => card && card.hasImage).length >= pairs);
    }

    function newBoard() {
        screen.stopAll();
        for (const c of cards) {
            c.root.stopAll();            // 每張卡自己的動畫（翻、晃、彈、亮、飛進小熊懷裡）全部停掉，不然舊的會把新一盤的卡改掉
            c.anim = null; c.glow = null;
        }
        closer = null;
        open = []; misses = 0; hint = null; assisted = false; resting = false;
        restArea.setActive(false);
        let decks = decksForBoard();
        if (decks.length === 0) { console.warn('[BabyApp] 翻翻牌找不到夠多有圖的卡。'); phase = 'loading'; return; }
        if (decks.length > 1) decks = decks.filter(deck => deck.id !== lastDeck);
        const deck = decks[rt.randomInt(0, decks.length)];
        deckId = deck.id; lastDeck = deck.id;
        const byId = {};
        for (const card of deck.cards) if (card && card.hasImage) byId[card.id] = card;
        const deal = dealMemory(Object.keys(byId), pairs, Math.random, MemoryBoard.apart, lastPicked);
        lastPicked = deal.picked;
        count = deal.layout.length;
        const preview = MemoryBoard.preview[pairs] || 0;
        cards.forEach((c, i) => {
            const on = i < count;
            c.root.setActive(on);
            c.inner.setScale(1, 1); c.inner.setPos(0, 0); c.inner.rotation = 0; c.inner.alpha = 1;
            c.halo.setActive(false); c.halo.alpha = 0;
            c.matched = false; c.seen = false;
            if (!on) { c.id = null; c.card = null; return; }
            c.id = deal.layout[i]; c.card = byId[c.id];
            c.thumb.setImage(c.card.image, 512);
            setFace(c, preview > 0);
        });
        VoiceService.preload(Prompts.named(MemoryLines.ask), Prompts.named(MemoryLines.match), Prompts.named(MemoryLines.done),
            ...deal.picked.map(id => byId[id].localizedVoice));
        screen.start(intro(preview));
    }

    function* intro(preview) {
        phase = preview > 0 ? 'preview' : 'asking';
        mascot.react(Pose.Think, 1.4, false);
        yield 0.3;
        if (preview > 0) {
            // 2～3 歲那一檔：先全部翻開讓小孩看一下，再一起蓋回去
            yield preview;
            for (let i = 0; i < count; i++) flip(cards[i], false);
            VoiceService.playEffect('page', 1);
            yield FLIP + 0.2;
            phase = 'asking';
        }
        say([MemoryLines.ask]);
        yield* VoiceService.waitForSpeech(0.1);
        phase = 'playing';
    }

    function tap(i) {
        const c = cards[i];
        if (!c || !c.root.active) return;
        if (resting) { wake(); return; }
        if (phase !== 'playing' || c.matched || open.indexOf(i) >= 0) { wiggle(c); return; }   // 先聽完再做；已經翻開的不算
        if (open.length >= 2) closeOpen();       // 上一對不一樣、還沒蓋回去：點第三張＝那兩張馬上蓋回去
        openCard(i);
    }

    function openCard(i) {
        const c = cards[i];
        c.seen = true;
        open.push(i);
        flip(c, true);
        VoiceService.playEffect('page', 1.3);
        if (open.length === 1) { say([{ card: c.card }]); return; }

        const a = cards[open[0]];
        if (a.id === c.id) {
            // 一樣：兩張彈一下、後面亮一圈、留著翻開
            a.matched = c.matched = true;
            open = [];
            misses = 0;
            if (hint === c.id) hint = null;
            for (const m of [a, c]) {
                if (m.glow) { m.root.stop(m.glow); m.glow = null; }
                m.halo.setActive(true); m.halo.alpha = MATCHED_GLOW;
            }
            screen.start(function* () { yield FLIP; bounce(a); bounce(c); }());
            say([{ card: c.card }, MemoryLines.match]);
            mascot.react(Pose.Happy, 1.0, false);
            if (cards.slice(0, count).every(other => other.matched)) screen.start(finish());
            return;
        }

        // 不一樣：念第二張的名字，停一下就蓋回去
        misses++;
        say([{ card: c.card }]);
        mascot.react(Pose.Think, 1.2, false);
        closer = screen.start(function* () { yield MemoryBoard.flipBack; closer = null; closeOpen(); }());
        if (misses >= MemoryBoard.helpAfter) showHint();
    }

    function closeOpen() {
        if (closer) { screen.stop(closer); closer = null; }
        if (open.length === 0) return;
        for (const i of open) flip(cards[i], false);
        open = [];
        VoiceService.playEffect('page', 0.8, 0.6);     // 一聲輕的翻紙聲（不是錯誤音）
    }

    /** 連續幾次翻不到：挑一對兩張都翻開過的（沒有就隨便一對還沒配的），兩張後面淡淡亮一下。 */
    function showHint() {
        const live = cards.slice(0, count).filter(c => !c.matched);
        if (live.length === 0) return;
        const ids = [];
        for (const c of live) if (ids.indexOf(c.id) < 0) ids.push(c.id);
        const seenBoth = ids.filter(id => live.filter(c => c.id === id).every(c => c.seen));
        const pool = seenBoth.length ? seenBoth : ids;
        hint = pool[rt.randomInt(0, pool.length)];
        assisted = true;
        misses = 0;
        for (const c of live) if (c.id === hint) glow(c);
    }

    /** 全部配完：響一次答對聲（沒亮過提示才響）、小熊說全部找到了、卡飛進小熊懷裡、睡著，點一下才有下一盤。 */
    function* finish() {
        phase = 'done';
        yield FINISH_DELAY;
        yield* VoiceService.waitForSpeech(0.2);
        if (!assisted) VoiceService.playCorrect();
        say([MemoryLines.done]);
        mascot.react(Pose.Happy, 2.0);
        yield 0.4;
        const belly = mascot.point('belly');
        cards.slice(0, count).forEach((c, k) => {
            const to = ui.convert(mascot, belly.x, belly.y, c.root);
            c.root.start(function* () {
                yield k * 0.06;
                c.halo.setActive(false);
                const D = 0.55;
                let t = 0;
                while (t < D) {
                    t += rt.time.dt;
                    const p = rt.smoothStep(t / D);
                    c.inner.setPos(to.x * p, to.y * p);
                    c.inner.setScale(1 - 0.85 * p, 1 - 0.85 * p);
                    c.inner.alpha = 1 - 0.7 * p;
                    yield;
                }
                c.inner.alpha = 0;
            }());
        });
        yield 0.6 + count * 0.06;
        mascot.chew(0.6);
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
        newBoard();
    }

    function wake() {
        if (!resting) return false;
        resting = false;
        return true;
    }

    // ---------- 難度鈕 ----------

    function drawKnob() {
        for (const node of knobFace.nodes.slice()) node.remove();
        const rows = Math.ceil(pairs * 2 / MemoryBoard.columns), cols = MemoryBoard.columns;
        const gap = 0.06, w = (1 - gap * (cols - 1)) / cols, h = (1 - gap * (rows - 1)) / rows;
        const side = Math.min(w, h);
        const x0 = (1 - (cols * side + (cols - 1) * gap)) / 2, y0 = (1 - (rows * side + (rows - 1) * gap)) / 2;
        for (let r = 0; r < rows; r++) {
            for (let k = 0; k < cols; k++) {
                const cell = ui.rounded('Cell', knobFace, BACK_COLOR, 1, 4);
                const x = x0 + k * (side + gap), y = y0 + r * (side + gap);
                ui.anchor(cell, [x, y], [x + side, y + side]);
            }
        }
    }

    /** 換成另一檔（4 對 ↔ 6 對），記下來，馬上換一盤。不會自己換，只有按住那顆鈕才換。 */
    function cycleLevel() {
        VoiceService.playTap();
        pairs = MemoryLevels[(MemoryLevels.indexOf(pairs) + 1) % MemoryLevels.length];
        saveLevel(MEMORY_PAIRS_KEY, pairs);
        drawKnob();
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        VoiceService.stopVoice();
        newBoard();
    }

    screen.onEnable(() => {
        // 每次進來重新讀（設定頁切了年齡不用重開）；沒寫過照年齡給預設，不寫回去
        pairs = readLevel(MEMORY_PAIRS_KEY, MemoryLevels, MEMORY_DEFAULT_PAIRS, 'int');
        drawKnob();
        lastDeck = null; lastPicked = null;
        newBoard();
    });
    screen.onDisable(() => {
        screen.stopAll();
        VoiceService.stopVoice();
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        resting = false;
        restArea.setActive(false);
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.memory.game ----------
    screen.game = {
        get pairs() { return pairs; },
        get deck() { return deckId; },
        get cards() { return cards.slice(0, count).map(c => c.id); },
        get open() { return open.slice(); },
        get matched() { return cards.slice(0, count).map((c, i) => (c.matched ? i : -1)).filter(i => i >= 0); },
        get faceUp() { return cards.slice(0, count).map((c, i) => (c.up ? i : -1)).filter(i => i >= 0); },
        get misses() { return misses; },
        get hint() { return hint; },
        get assisted() { return assisted; },
        get phase() { return phase; },
        get resting() { return resting; },
        get lastScript() { return lastScript.slice(); },
        tap,
        wake,
        cycleLevel,
        repeat,
        /** 同一張卡在哪兩格（測試用） */
        pairOf(i) { const id = cards[i] && cards[i].id; return cards.slice(0, count).map((c, k) => (c.id === id && k !== i ? k : -1)).filter(k => k >= 0)[0]; },
        cardCenter(i) { return toClient(cards[i].root.toWorld(0, 0)); },
        bearCenter() { return toClient(mascot.toWorld(0, 0)); },
        buttonCenter() { return toClient(knob.toWorld(0, 0)); },
        layout() {
            return layoutCheck(app, [['home', home], ['button', knob], ['bear', mascot]]
                .concat(cards.slice(0, count).map((c, i) => ['card' + i, c.root])));
        }
    };
    function toClient(global) {
        const r = app.pixi.canvas.getBoundingClientRect();
        return { x: Math.round(global.x + r.left), y: Math.round(global.y + r.top) };
    }

    return screen;
}
