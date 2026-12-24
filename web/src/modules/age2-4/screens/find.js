// 找一找：小熊問「狗狗在哪裡？」（或先播汪汪再問「這是誰的聲音？」），兩張大圖選一張。
// 2026-12-23：家的下面一顆長按的鈕換兩選一／三選一（三選一給 3～4 歲，設定頁的年齡開關也會設；預設兩張、不會自己變難）。
// 選錯沒有懲罰也不說「再試試看」：錯的那張淡掉、對的那張發光，
// 小熊說「在這裡！狗狗！」等於幫他找到，然後換下一題。沒有分數、沒有關卡。點小熊可以再聽一次題目。
// 干擾項一開始都從同一組挑（狗 vs 貓）；找對幾次之後才偶爾混進別組的（狗 vs 蘋果）。
// 對應 Unity 的 FindScreen ＋ Builder 的 CreateFindScreen。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, Prompts, UsageStats, sameSound } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { readLevel, saveLevel, FIND_CHOICES_KEY } from '../agelevels.js';
import { layoutCheck } from '../../../core/layoutcheck.js';

const NEXT_ROUND_DELAY = 1.8;    // 答對後等幾秒換下一題
const HELPED_ROUND_DELAY = 2.6;  // 選錯被「幫忙找到」後等幾秒換下一題
const CROSS_DECK_AFTER = 8;      // 這次玩找對幾次之後，才開始偶爾出跨主題的干擾項
const GLOW = 0xFFE8A3;
const C = ui.Colors;

// 幾選一 → 每一格的錨點（左下、右上）。右邊留給家和它下面那顆鈕
const LEVELS = [2, 3];
const DEFAULT_CHOICES = 2;
const LAYOUTS = {
    2: [[[0.06, 0.24], [0.44, 0.9]], [[0.48, 0.24], [0.86, 0.9]]],
    3: [[[0.04, 0.30], [0.30, 0.86]], [[0.32, 0.30], [0.58, 0.86]], [[0.60, 0.30], [0.86, 0.86]]]
};
const CHOICE_BUTTON = { pos: [-100, -275], size: 124 };

export function create(parent, app) {
    const screen = ui.screen('FindScreen', parent);

    const tiles = [], images = [], fills = [];
    for (let i = 0; i < 3; i++) {
        const { root, fill } = ui.tile('Choice' + i, screen, 0, 0, 0xFFFFFF);
        root.setRaycast(true);
        ui.addPulse(root);
        const thumb = ui.image('Thumb', root, null, { preserveAspect: true, maxSize: 1024 });
        ui.inset(thumb, 34);
        root.onTap(() => onChoice(i));
        tiles.push(root); images.push(thumb); fills.push(fill);
    }

    const { button: home } = ui.homeButton(screen);
    // 家＝回「動動腦」那一頁；再長按一次才是首頁
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的
    const mascot = createMascot(screen, [0.5, 0], [0, 100], 190);

    // 幾選一：按住換（兩張 ↔ 三張）。鈕面畫幾個小方塊，沒有字
    const { button: choiceButton } = ui.holdButton('ChoiceButton', screen, null, 0xFFFFFF, [1, 1], CHOICE_BUTTON.pos, CHOICE_BUTTON.size);
    const squares = ui.child('Squares', choiceButton);
    ui.anchor(squares, [0.22, 0.30], [0.78, 0.70]);
    choiceButton.onTriggered(() => cycleChoices());

    let choices = DEFAULT_CHOICES;
    let pool = [];           // { card, deck }
    let target = null, others = [];
    let cards = [];          // 每一格現在是哪一張（給 ?debug 看）
    let targetSlot = 0;
    let soundMode = false;
    let busy = false;
    let streak = 0;

    function buildPool() {
        pool = [];
        for (const deck of DeckLibrary.all) {
            for (const card of deck.cards) {
                if (card && card.hasImage) pool.push({ card, deck });
            }
        }
    }

    function* startAfter(seconds) {
        yield seconds;
        // 小熊還沒講完就等它講完再換題，台詞長短不一，不猜秒數
        yield* VoiceService.waitForSpeech(0.5);
        newRound();
    }

    /** 這張卡會發出的聲音：自己的叫聲優先，沒有就用整組共用的；都沒有回 null。 */
    const soundOf = entry => (entry && entry.card ? entry.deck.soundFor(entry.card) : null);

    // ---------- 出題 ----------

    /** 照幾選一擺格子，多的那一格藏起來。 */
    function applyLayout() {
        const set = LAYOUTS[choices];
        tiles.forEach((tile, i) => {
            const on = i < set.length;
            tile.setActive(on);
            if (on) ui.anchor(tile, set[i][0], set[i][1]);
        });
        for (const node of squares.nodes.slice()) node.remove();
        const size = choices === 2 ? 0.40 : 0.28, gap = 0.08;
        const left = 0.5 - (choices * size + (choices - 1) * gap) / 2;
        for (let i = 0; i < choices; i++) {
            const square = ui.rounded('Square', squares, C.Ink, 1, 6);
            const x = left + i * (size + gap);
            ui.anchor(square, [x, 0.5 - size * 0.9], [x + size, 0.5 + size * 0.9]);
        }
    }

    /** 換成下一種（兩張 → 三張 → 兩張），記下來，馬上換題。不會自己換，只有按住那顆鈕才換。 */
    function cycleChoices() {
        VoiceService.playTap();
        choices = LEVELS[(LEVELS.indexOf(choices) + 1) % LEVELS.length];
        saveLevel(FIND_CHOICES_KEY, choices);
        applyLayout();
        busy = true;
        screen.stopAll();
        VoiceService.stopVoice();
        screen.start(startAfter(0.3));
    }

    /** 從 list 裡隨機挑 n 個不重複的。 */
    function pickSome(list, n) {
        const out = [], rest = list.slice();
        while (out.length < n && rest.length > 0) out.push(rest.splice(rt.randomInt(0, rest.length), 1)[0]);
        return out;
    }

    function newRound() {
        if (pool.length < choices) {
            console.warn('[BabyApp] 找一找的卡片不夠：要 ' + choices + ' 張有圖的。');
            return;
        }
        target = pool[rt.randomInt(0, pool.length)];

        // 干擾項盡量從同一組挑，分辨「狗」和「貓」比分辨「狗」和「蘋果」更有學習價值；
        // 找對夠多次之後才偶爾混進別組的，當作一點點變化
        const sameDeck = [], otherDeck = [];
        for (const e of pool) {
            if (e.card === target.card) continue;
            (e.deck === target.deck ? sameDeck : otherDeck).push(e);
        }
        const need = choices - 1;
        const allowCross = streak >= CROSS_DECK_AFTER && otherDeck.length > 0 && Math.random() < 0.3;
        let candidates = allowCross || sameDeck.length === 0 ? otherDeck : sameDeck;
        if (candidates.length === 0) candidates = sameDeck.length > 0 ? sameDeck : otherDeck;
        others = pickSome(candidates, need);
        // 同一組不夠挑（或跨組那一邊不夠）：從另一邊補
        if (others.length < need) {
            const rest = sameDeck.concat(otherDeck).filter(e => others.indexOf(e) < 0);
            others = others.concat(pickSome(rest, need - others.length));
        }

        targetSlot = rt.randomInt(0, choices);
        cards = [];
        let k = 0;
        for (let slot = 0; slot < choices; slot++) {
            const entry = slot === targetSlot ? target : others[k++];
            setTile(slot, entry.card);
            cards.push(entry.card.id);
        }

        // 有叫聲的卡一半機率出「這是誰的聲音」。但圖之中有兩張的聲音一樣就不能這樣問：水果整組共用一個聲音、
        // 水泥攪拌車與壓路機共用引擎聲，那種題目只能用猜的。聲音分不出來的就照常念名稱（三選一要跟兩張都不一樣）
        const targetSound = soundOf(target);
        soundMode = !!targetSound && others.every(e => !sameSound(targetSound, soundOf(e))) && Math.random() < 0.5;
        VoiceService.preload(targetSound, target.card.localizedVoice, Prompts.correct, Prompts.here);

        busy = false;
        mascot.react(Pose.Think, 1.6, false);
        playPrompt();
    }

    function setTile(slot, card) {
        images[slot].setImage(card.image, 1024);
        images[slot].setEnabled(!!card.image);
        fills[slot].setColor(0xFFFFFF);
        tiles[slot].stopAll();
        tiles[slot].setRot(0);
        tiles[slot].setScale(1);
        tiles[slot].alpha = 1;
    }

    function playPrompt() {
        if (!target) return;
        if (soundMode) {
            // 先聽叫聲再問「這是誰的聲音呀？」，問完才有東西可以想
            VoiceService.playSequence(VoiceService.sound(soundOf(target)), Prompts.whoseSound);
        } else {
            VoiceService.playSequence(Prompts.whereIs(target.card.localizedVoice));
        }
    }

    /** 點小熊：再聽一次題目。 */
    mascot.onTapped(() => {
        if (busy) return;
        mascot.react(Pose.Think, 1.2);
        playPrompt();
    });

    // ---------- 作答 ----------

    function onChoice(slot) {
        if (busy || !target) return;
        busy = true;
        if (slot === targetSlot) {
            streak++;
            tiles[slot].pulse.play();
            VoiceService.playCorrect();
            VoiceService.playSequence(Prompts.correct, VoiceService.sound(soundOf(target)), target.card.localizedVoice);
            mascot.react(Pose.Happy, NEXT_ROUND_DELAY);
            UsageStats.findAnsweredCorrectly();
            screen.start(startAfter(NEXT_ROUND_DELAY));
        } else {
            // 選錯不是錯：錯的那張悄悄淡掉，對的那張亮起來，小熊幫他指出來「在這裡！狗狗！」
            screen.start(helpFind(slot));
        }
    }

    function* helpFind(wrongSlot) {
        const wrong = tiles[wrongSlot], right = tiles[targetSlot];
        mascot.react(Pose.Surprised, 0.8, false);

        // 錯的淡掉
        const FADE = 0.35;
        let t = 0;
        while (t < FADE) {
            t += rt.time.dt;
            wrong.alpha = rt.lerp(1, 0.25, rt.clamp01(t / FADE));
            yield;
        }

        // 對的發光、輕輕跳兩下，同時說「在這裡！」+ 名稱
        fills[targetSlot].setColor(GLOW);
        VoiceService.playSequence(Prompts.here, VoiceService.sound(soundOf(target)), target.card.localizedVoice);
        mascot.react(Pose.Happy, HELPED_ROUND_DELAY);

        const BOUNCE = 0.9;
        t = 0;
        while (t < BOUNCE) {
            t += rt.time.dt;
            const p = rt.clamp01(t / BOUNCE);
            right.setScale(1 + 0.05 * Math.abs(Math.sin(p * Math.PI * 2)));
            yield;
        }
        right.setScale(1);

        yield Math.max(0, HELPED_ROUND_DELAY - FADE - BOUNCE);
        yield* VoiceService.waitForSpeech(0.5);
        newRound();
    }

    screen.onEnable(() => {
        // 幾選一每次進來重新讀（設定頁切了年齡不用重開）；沒寫過照年齡給預設，不寫回去
        choices = readLevel(FIND_CHOICES_KEY, LEVELS, DEFAULT_CHOICES, 'int');
        applyLayout();
        buildPool();
        busy = false;
        streak = 0;
        screen.start(startAfter(0.4));
    });
    screen.onDisable(() => {
        screen.stopAll();
        VoiceService.stopVoice();
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.find.finding ----------
    screen.finding = {
        get choices() { return choices; },
        get targetSlot() { return targetSlot; },
        get soundMode() { return soundMode; },
        get cards() { return cards.slice(); },
        get target() { return target ? target.card.id : null; },
        get others() { return others.map(e => e.card.id); },
        get busy() { return busy; },
        /** 叫聲題的時候，目標跟每一個干擾項的聲音是不是一樣（正常都是 false）。 */
        get sameSounds() { return others.map(e => !!soundOf(target) && sameSound(soundOf(target), soundOf(e))); },
        tap(i) { onChoice(i); },
        cycleChoices,
        next() { newRound(); },
        tileCenter(i) { return toClient(tiles[i].toWorld(0, 0)); },
        buttonCenter() { return toClient(choiceButton.toWorld(0, 0)); },
        layout() { return layoutCheck(app, [['home', home], ['button', choiceButton], ['bear', mascot]].concat(tiles.slice(0, choices).map((t, i) => ['tile' + i, t]))); }
    };
    function toClient(global) {
        const r = app.pixi.canvas.getBoundingClientRect();
        return { x: Math.round(global.x + r.left), y: Math.round(global.y + r.top) };
    }

    return screen;
}

