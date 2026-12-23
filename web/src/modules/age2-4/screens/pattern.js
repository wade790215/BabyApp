// 接接看（2026-12-23；從臥室牆上的串珠進，家的長按回臥室）：上面一條串珠露出五顆、第六格空著，下面兩三顆可以選，接下來是哪一顆？
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D2。三檔：紅黃紅黃（兩顆選一）→ 加 ABB、AABB、卡片 → ABC。預設第一檔、不會自己變難。
// 小熊先一顆一顆念（念到哪顆哪顆彈一下），再問「接下來是什麼呢？」——念完才收（先聽完再做；那時候點了只晃一下）。
// 點一顆或把它拖到空圈：對了扣上去、整串照順序彈一輪（木頭聲照 A／B／C 換音高）、念那顆的名字。
// 拿錯不是錯：那顆跳回去、沒有錯誤音；過 HINT_DELAY 還沒接對，對的那顆後面才亮；同一串第二次拿錯，對的那顆自己飛上去（那一串不響答對聲）。
// 一輪四串，做完小熊睡著，點一下才有下一輪。做了什麼只在記憶體，**什麼都不存**（不要叫 UsageStats），只記難度鈕。
// 畫面這支裡沒有任何一張卡、一個顏色、一句話的名字：全部照 modules/age2-4/patterndata.js；出題的純函式 planPattern 在 modules/age2-4/gameplan.js。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, Prompts, ColorPalette } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { readLevel, saveLevel, PATTERN_LEVEL_KEY } from '../agelevels.js';
import { layoutCheck } from '../../../core/layoutcheck.js';
import { planPattern } from '../gameplan.js';
import { PatternLevels, PATTERN_DEFAULT_LEVEL, PatternLevelDefs, PatternSets, PATTERN_ROUND, PATTERN_SHOWN, PatternLines } from '../patterndata.js';

const KNOB = { pos: [-100, -275], size: 124 };
const BEAR = { pos: [150, 175], size: 270 };
const ROW = { bottom: 0.54, top: 0.86, offLeft: 70, offRight: 200, spacing: 16 };      // 上面那一條串珠（右邊讓家和鈕）
const PICKS = { bottom: 0.07, top: 0.42, offLeft: 330, offRight: 200, spacing: 80, maxCell: 210 };   // 下面可以選的（左邊讓小熊）
const THREAD = 0xC9A77C;
const SLOT_RING = 0xE3CFA8;
const CARD_RING = 0xE8D8C0;
const GLOW = 0xFFE8A3;
const PITCH = { a: 1.0, b: 1.26, c: 1.5 };    // 整串彈一輪的時候，A／B／C 各是哪個音
const SAY_MIN = 0.45;                          // 一顆一顆念的時候，每一顆至少停多久（語音關掉也有節奏）
const HINT_DELAY = 3;                          // 拿錯之後過幾秒，對的那顆才亮
const HELP_AFTER_MISSES = 2;                   // 同一串第幾次拿錯，對的那顆自己飛上去
const FLY = 0.4;                               // 飛到空圈要幾秒
const NEXT_DELAY = 1.0;                        // 接好之後停多久才換下一串
const DROP_RADIUS = 1.4;                       // 拖到離空圈幾個「珠子半徑」以內放手就算放進去
const EDGE_DEAD = 0.04;                        // 最下面 4% 不接（扶著平板的手掌）
const WAIT_FOR_TAP = true;

export function create(parent, app) {
    const screen = ui.screen('PatternScreen', parent);

    const rowBox = ui.child('Row', screen);
    ui.anchor(rowBox, [0, ROW.bottom], [1, ROW.top], [ROW.offLeft, 0], [-ROW.offRight, 0]);
    const thread = ui.rounded('Thread', rowBox, THREAD, 1, 6);
    thread.isThread = true;
    stripLayout(rowBox, 400, ROW.spacing, true);

    const mascot = createMascot(screen, [0, 0], BEAR.pos, BEAR.size, { draggable: false });
    mascot.onTapped(() => { if (resting) wake(); else repeat(); });

    const pickBox = ui.child('Picks', screen);
    ui.anchor(pickBox, [0, PICKS.bottom], [1, PICKS.top], [PICKS.offLeft, 0], [-PICKS.offRight, 0]);
    stripLayout(pickBox, PICKS.maxCell, PICKS.spacing, false);

    const restArea = ui.dismissArea(screen);
    restArea.setActive(false);
    restArea.onTap(() => wake());

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());

    // 第幾檔：按住換。鈕面是那一檔的規律（四顆小圓點），沒有字
    const { button: knob } = ui.holdButton('LevelButton', screen, null, 0xFFFFFF, [1, 1], KNOB.pos, KNOB.size);
    const knobFace = ui.child('Face', knob);
    ui.anchor(knobFace, [0.14, 0.3], [0.86, 0.7]);
    knob.onTriggered(() => cycleLevel());

    let level = PATTERN_DEFAULT_LEVEL;
    let plan = null, lastPlan = null;
    let rowBeads = [], slot = null, slotBead = null, picks = [];
    let index = 0;               // 這一輪第幾串（0 起）
    let misses = 0, hint = null, assisted = false;
    let phase = 'loading';       // loading／intro／waiting／result／helping／roundEnd／rest
    let resting = false;
    let hintWait = null;
    let cooling = false;         // 剛拿錯、那顆還在跳回去
    let lastScript = [];

    // ---------- 排法：一條線上的正方形格子 ----------

    /** row＝true：最多七格平均排滿那一條（線穿過每一格的中心）；false：選項，格子大小有上限、間距固定、整排置中。 */
    function stripLayout(node, maxCell, spacing, row) {
        node.layoutFn = n => {
            const items = n.children.filter(c => c instanceof ui.Node && c._active && !c.isThread);
            const count = items.length;
            if (count === 0) return;
            const slots = row ? PATTERN_SHOWN + 1 : count;
            const cell = Math.max(1, Math.min(n._h, maxCell, (n._w - spacing * (slots - 1)) / slots));
            const total = slots * cell + (slots - 1) * spacing;
            const cx = (0.5 - n.pivotUV.x) * n._w, cy = (0.5 - n.pivotUV.y) * n._h;
            items.forEach((item, i) => {
                item.anchorMin.x = item.anchorMax.x = n.pivotUV.x;
                item.anchorMin.y = item.anchorMax.y = n.pivotUV.y;
                item.pivotUV.x = item.pivotUV.y = 0.5;
                item.sizeDelta.x = item.sizeDelta.y = cell;
                item.anchoredPosition.x = cx - total / 2 + cell / 2 + i * (cell + spacing);
                item.anchoredPosition.y = cy;
            });
            if (row) {
                thread.anchorMin.x = thread.anchorMax.x = n.pivotUV.x;
                thread.anchorMin.y = thread.anchorMax.y = n.pivotUV.y;
                thread.pivotUV.x = thread.pivotUV.y = 0.5;
                thread.sizeDelta.x = total; thread.sizeDelta.y = Math.max(6, cell * 0.07);
                thread.anchoredPosition.x = cx; thread.anchoredPosition.y = cy;
            }
        };
        node._childrenChanged();
    }

    // ---------- 一顆珠子 ----------

    /** 一顆珠子（或卡片圓牌）：root 是位置、body 是會動的那一層、halo 在後面（提示用）。 */
    function makeBead(parent, id, name) {
        const root = ui.child(name, parent);
        const halo = ui.circle('Halo', root, GLOW, 1);
        ui.inset(halo, -16);
        halo.setActive(false);
        const body = ui.child('Body', root);
        ui.stretch(body);
        const color = ColorPalette.tryGet(id);
        if (color !== null) {
            ui.stretch(ui.circle('Ball', body, color));
            const shine = ui.circle('Shine', body, 0xFFFFFF, 0.55);
            ui.anchor(shine, [0.22, 0.56], [0.42, 0.76]);
        } else {
            ui.stretch(ui.circle('Ring', body, CARD_RING));
            const face = ui.circle('Face', body, 0xFFFFFF);
            ui.inset(face, 6);
            const card = cardOf(id);
            const pic = ui.image('Pic', body, card ? card.image : null, { preserveAspect: true, maxSize: 256 });
            ui.anchor(pic, [0.17, 0.17], [0.83, 0.83]);
        }
        return { root, halo, body, id };
    }

    /** 第六格：一圈淡淡的空圈。root 是位置（排法管的），body 是會動的那一層。 */
    function makeSlot() {
        const root = ui.child('Slot', rowBox);
        const body = ui.child('Body', root);
        ui.stretch(body);
        ui.stretch(ui.circle('Ring', body, SLOT_RING, 0.9));
        const hole = ui.circle('Hole', body, 0xFFFFFF, 0.85);
        ui.inset(hole, 9);
        return { root, body };
    }

    function hop(node, height, seconds) {
        return node.start(function* () {
            let t = 0;
            while (t < seconds) { t += rt.time.dt; node.setPos(0, height * Math.sin(rt.clamp01(t / seconds) * Math.PI)); yield; }
            node.setPos(0, 0);
        });
    }

    function wiggle(node) {
        node.start(function* () {
            let t = 0;
            while (t < 0.3) { t += rt.time.dt; node.rotation = 0.12 * Math.sin(t / 0.3 * Math.PI * 3) * (1 - t / 0.3); yield; }
            node.rotation = 0;
        });
    }

    // ---------- 東西是什麼 ----------

    const cardIndex = {};
    function cardOf(id) {
        if (cardIndex[id]) return cardIndex[id];
        for (const deck of DeckLibrary.all) for (const card of deck.cards) if (card && card.id === id) { cardIndex[id] = card; return card; }
        return null;
    }

    function groups() {
        const out = [];
        const colorsDeck = DeckLibrary.find('colors');
        if (colorsDeck) {
            const have = colorsDeck.cards.map(card => card && card.id);
            out.push({ set: 'beads', id: 'beads', items: PatternSets.beads.colors.filter(id => have.indexOf(id) >= 0) });
        }
        for (const deckId of PatternSets.cards.decks) {
            const deck = DeckLibrary.find(deckId);
            if (deck) out.push({ set: 'cards', id: deckId, items: deck.cards.filter(card => card && card.hasImage).map(card => card.id), apart: PatternSets.cards.apart });
        }
        return out;
    }

    function letterOf(id) {
        for (const ch of Object.keys(plan.letters)) if (plan.letters[ch] === id) return ch;
        return 'a';
    }

    // ---------- 講話 ----------

    function say(parts) {
        lastScript = parts.slice();
        VoiceService.playSequence(parts.map(p => { const card = cardOf(p); return card ? card.localizedVoice : Prompts.named(p); }));
    }

    /** 點小熊：再念一次那一串。念的時候一樣不收（phase 暫時是 intro），念完才回到 waiting；念到一半再點不會疊兩串。 */
    function repeat() {
        if (phase !== 'waiting') return;
        mascot.react(Pose.Think, 1.2, false);
        screen.start(function* () {
            phase = 'intro';
            yield* nameRow(false);
            if (phase === 'intro') phase = 'waiting';
        }());
    }

    // ---------- 一串 ----------

    function clearRow() {
        for (const node of rowBox.nodes.slice()) if (!node.isThread) node.remove();
        for (const node of pickBox.nodes.slice()) node.remove();
        rowBeads = []; picks = []; slot = null; slotBead = null;
    }

    function newRow() {
        stopHint();
        misses = 0; hint = null; assisted = false; cooling = false;
        clearRow();
        plan = planPattern(PatternLevelDefs[level], groups(), Math.random, lastPlan, PATTERN_SHOWN);
        if (!plan) { console.warn('[BabyApp] 接接看找不到可以用的珠子或卡片。'); phase = 'loading'; return; }
        lastPlan = plan;
        plan.row.forEach((id, i) => rowBeads.push(makeBead(rowBox, id, 'Bead' + i)));
        slot = makeSlot();
        plan.choices.forEach((id, i) => {
            const bead = makeBead(pickBox, id, 'Pick' + i);
            bead.root.setRaycast(true);
            ui.draggable(bead.root, {
                onBegin: () => { if (phase !== 'waiting') return; bead.dragging = true; },
                onDrag: e => { if (!bead.dragging) return; const p = bead.root.fromWorld(e.global); bead.body.setPos(p.x, p.y); },
                onEnd: e => { if (!bead.dragging) return; bead.dragging = false; dropped(i, e.global); },
                onTap: e => { if (e.global.y > app.pixi.screen.height * (1 - EDGE_DEAD)) return; tapPick(i); }
            });
            picks.push(bead);
        });
        VoiceService.preload(Prompts.named(PatternLines.next), Prompts.named(PatternLines.done),
            ...plan.choices.map(id => cardOf(id) && cardOf(id).localizedVoice));
        screen.start(intro());
    }

    /** 一顆一顆念那一串（念到哪顆哪顆彈一下），最後問「接下來是什麼呢？」。 */
    function* nameRow(first) {
        phase = first ? 'intro' : phase;
        for (let i = 0; i < rowBeads.length; i++) {
            hop(rowBeads[i].body, rowBeads[i].root.h * 0.18, 0.32);
            say([rowBeads[i].id]);
            let t = 0;
            while (t < SAY_MIN) { t += rt.time.dt; yield; }
            yield* VoiceService.waitForSpeech(0.05);
        }
        hop(slot.body, slot.root.h * 0.12, 0.32);
        if (Prompts.named(PatternLines.next)) { say([PatternLines.next]); yield* VoiceService.waitForSpeech(0.1); }
        else lastScript = lastScript.concat([PatternLines.next]);
        mascot.react(Pose.Think, 1.6, false);
    }

    function* intro() {
        phase = 'intro';
        mascot.react(Pose.Think, 1.2, false);
        yield 0.4;
        yield* nameRow(true);
        phase = 'waiting';
    }

    function tapPick(i) {
        if (resting) { wake(); return; }
        const bead = picks[i];
        if (!bead) return;
        if (phase !== 'waiting' || cooling) { wiggle(bead.body); return; }      // 先聽完再做；拿錯那一顆還在跳回去的時候不算
        choose(i, null);
    }

    function dropped(i, global) {
        const bead = picks[i];
        const s = slot.root.toWorld(0, 0), edge = slot.root.toWorld(slot.root.w / 2, 0), r = Math.hypot(edge.x - s.x, edge.y - s.y);
        if (phase === 'waiting' && !cooling && Math.hypot(global.x - s.x, global.y - s.y) < r * DROP_RADIUS) { choose(i, null); return; }
        // 放在空圈外面：滑回去，不算
        const from = { x: bead.body.posX, y: bead.body.posY };
        bead.body.start(function* () {
            let t = 0;
            while (t < 0.25) { t += rt.time.dt; const p = rt.smoothStep(t / 0.25); bead.body.setPos(from.x * (1 - p), from.y * (1 - p)); yield; }
            bead.body.setPos(0, 0);
        });
    }

    /** 選了第 i 顆（點的、拖的、或幫忙的）。 */
    function choose(i, helped) {
        const bead = picks[i];
        if (bead.id === plan.answer) { screen.start(place(i, !!helped)); return; }
        // 拿錯：往空圈跳一小段就回去，沒有錯誤音；小熊再問一次；晚一點對的才亮
        misses++;
        cooling = true;                  // 跳回去的那一下（0.45 秒）再點不算第二次，免得連點兩下就直接被幫忙
        screen.start(function* () { yield 0.45; cooling = false; }());
        VoiceService.playEffect('tap', 0.8, 0.7);
        const from = { x: bead.body.posX, y: bead.body.posY };
        const toward = toLocal(bead.root, slot.root);
        bead.body.start(function* () {
            const D = 0.45;
            let t = 0;
            while (t < D) {
                t += rt.time.dt;
                const p = rt.clamp01(t / D), k = 0.22 * Math.sin(p * Math.PI);
                bead.body.setPos(rt.lerp(from.x, 0, p) + toward.x * k, rt.lerp(from.y, 0, p) + toward.y * k);
                yield;
            }
            bead.body.setPos(0, 0);
        });
        mascot.react(Pose.Think, 1.2, false);
        if (misses >= HELP_AFTER_MISSES) {
            phase = 'helping';
            stopHint();
            screen.start(function* () {
                yield 0.6;
                const k = picks.findIndex(other => other.id === plan.answer);
                screen.start(place(k, true));
            }());
            return;
        }
        if (Prompts.named(PatternLines.next)) say([PatternLines.next]);
        if (!hintWait && hint === null) {
            hintWait = screen.start(function* () {
                yield HINT_DELAY;
                hintWait = null;
                if (phase !== 'waiting') return;
                showHint();
            }());
        }
    }

    function showHint() {
        const bead = picks.find(other => other.id === plan.answer);
        if (!bead) return;
        hint = bead.id;
        assisted = true;
        bead.halo.setActive(true);
        bead.halo.alpha = 0;
        bead.root.start(function* () {
            let t = 0;
            while (hint === bead.id && bead.halo.active) { t += rt.time.dt; bead.halo.alpha = 0.35 + 0.35 * Math.sin(t * 4); yield; }
        });
    }

    function stopHint() {
        if (hintWait) { screen.stop(hintWait); hintWait = null; }
        for (const bead of picks) bead.halo.setActive(false);
    }

    /** 對的那顆飛到空圈扣上去，整串照順序彈一輪、念那顆的名字。helped＝幫忙飛上去的（不響答對聲）。 */
    function* place(i, helped) {
        phase = helped ? 'helping' : 'result';
        if (helped) assisted = true;
        stopHint();
        const bead = picks[i];
        const from = { x: bead.body.posX, y: bead.body.posY };
        const to = toLocal(bead.root, slot.root);
        const scale = slot.root.w / Math.max(1, bead.root.w);
        let t = 0;
        while (t < FLY) {
            t += rt.time.dt;
            const p = rt.smoothStep(t / FLY);
            bead.body.setPos(rt.lerp(from.x, to.x, p), rt.lerp(from.y, to.y, p) + Math.sin(p * Math.PI) * bead.root.h * 0.3);
            const s = rt.lerp(1, scale, p);
            bead.body.setScale(s, s);
            yield;
        }
        // 空圈換成一顆真的珠子；下面那顆回到原位（可以拿的永遠在那裡）
        slot.body.setActive(false);
        slotBead = makeBead(slot.root, plan.answer, 'Filled');
        ui.stretch(slotBead.root);
        bead.body.setPos(0, 0);
        bead.body.setScale(1, 1);
        VoiceService.playEffect('tap', PITCH[letterOf(plan.answer)] || 1);
        if (!assisted) VoiceService.playCorrect();
        say([plan.answer]);
        mascot.react(Pose.Happy, 1.4, false);
        yield 0.35;
        // 整串照順序彈一輪
        const all = rowBeads.map(b => ({ node: b.body, id: b.id })).concat([{ node: slotBead.body, id: plan.answer }]);
        for (const entry of all) {
            hop(entry.node, entry.node.h * 0.2, 0.3);
            VoiceService.playEffect('tap', PITCH[letterOf(entry.id)] || 1, 0.8);
            yield 0.16;
        }
        yield NEXT_DELAY;
        yield* VoiceService.waitForSpeech(0.3);
        index++;
        if (index >= PATTERN_ROUND) { yield* roundEnd(); return; }
        newRow();
    }

    function* roundEnd() {
        phase = 'roundEnd';
        say([PatternLines.done]);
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
        index = 0;
        newRow();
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
        const unit = PatternLevelDefs[level].units[0];
        const colors = { a: 0xFF6B5E, b: 0xFFD24A, c: 0x5FB3E6 };
        const n = 4, gap = 0.06, d = (1 - gap * (n - 1)) / n;
        for (let k = 0; k < n; k++) {
            const dot = ui.circle('Dot' + k, knobFace, colors[unit[k % unit.length]]);
            const x = k * (d + gap);
            const h = d * 1.8;                                     // 讓點是圓的（臉的寬是高的 1.8 倍）
            ui.anchor(dot, [x, 0.5 - h / 2], [x + d, 0.5 + h / 2]);
        }
    }

    function cycleLevel() {
        VoiceService.playTap();
        level = PatternLevels[(PatternLevels.indexOf(level) + 1) % PatternLevels.length];
        saveLevel(PATTERN_LEVEL_KEY, level);
        drawKnob();
        restart();
    }

    function restart() {
        screen.stopAll();
        VoiceService.stopVoice();
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        resting = false;
        restArea.setActive(false);
        index = 0;
        newRow();
    }

    screen.onEnable(() => {
        level = readLevel(PATTERN_LEVEL_KEY, PatternLevels, PATTERN_DEFAULT_LEVEL, 'int');
        lastPlan = null;
        drawKnob();
        restart();
    });
    screen.onDisable(() => {
        screen.stopAll();
        VoiceService.stopVoice();
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        resting = false;
        restArea.setActive(false);
        hintWait = null;
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.pattern.game ----------
    screen.game = {
        get level() { return level; },
        get unit() { return plan ? plan.unit : null; },
        get group() { return plan ? plan.group : null; },
        get row() { return plan ? plan.row.slice() : []; },
        get answer() { return plan ? plan.answer : null; },
        get choices() { return plan ? plan.choices.slice() : []; },
        get index() { return index; },
        get filled() { return !!slotBead; },
        get phase() { return phase; },
        get misses() { return misses; },
        get hint() { return hint; },
        get assisted() { return assisted; },
        get resting() { return resting; },
        get lastScript() { return lastScript.slice(); },
        /** 選那一顆（走跟點一下一樣的路） */
        pick(id) { const i = picks.findIndex(b => b.id === id); if (i >= 0) tapPick(i); return i >= 0; },
        wake,
        repeat,
        cycleLevel,
        choiceCenter(i) { return toClient(picks[i].root.toWorld(0, 0)); },
        slotCenter() { return toClient(slot.root.toWorld(0, 0)); },
        bearCenter() { return toClient(mascot.toWorld(0, 0)); },
        buttonCenter() { return toClient(knob.toWorld(0, 0)); },
        layout() {
            return layoutCheck(app, [['home', home], ['button', knob], ['bear', mascot]]
                .concat(rowBeads.map((b, i) => ['bead' + i, b.root]), slot ? [['slot', slot.root]] : [], picks.map((b, i) => ['pick' + i, b.root])));
        }
    };
    function toClient(global) {
        const r = app.pixi.canvas.getBoundingClientRect();
        return { x: Math.round(global.x + r.left), y: Math.round(global.y + r.top) };
    }

    return screen;
}
