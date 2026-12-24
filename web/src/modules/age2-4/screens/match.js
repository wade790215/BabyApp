// 配對：左邊一張大卡當「樣子」，右邊三張選一張一樣的。小熊問「一樣的在哪裡？」。
// 跟找一找一樣沒有錯：選到不一樣的，那張淡掉、對的亮起來、小熊說「在這裡！」然後換題。
// 干擾項從同一組挑，分辨「狗 vs 貓」才有意思。
// 2026-12-23：家的下面一顆長按的鈕換「一樣的」／「影子」（影子給 3～4 歲，設定頁的年齡開關也會設；預設一樣的、不會自己變難）。
//   影子：左邊那張變成黑影，小熊問「這是誰的影子呀？」（不念名字，念了就等於說答案），選完影子轉回原色。
//   顏色、ABC、身體的卡不出（影子都長一樣）；干擾項先從別組挑，SHADOW.apart 裡長得太像的不同時出。
// 對應 Unity 的 MatchScreen ＋ Builder 的 CreateMatchScreen。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, Prompts } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { readLevel, saveLevel, MATCH_MODE_KEY } from '../agelevels.js';
import { layoutCheck } from '../../../core/layoutcheck.js';

const NEXT_ROUND_DELAY = 1.8;
const HELPED_ROUND_DELAY = 2.6;
const GLOW = 0xFFE8A3;
const SLOTS = 3;
const C = ui.Colors;
const MODES = ['same', 'shadow'];
const DEFAULT_MODE = 'same';
const MODE_BUTTON = { pos: [-100, -275], size: 124 };
// 影子那一檔：哪幾組不出、哪幾張不同時出（輪廓都是圓的）、影子多黑、選完轉回原色要幾秒
const SHADOW = {
    skipDecks: ['colors', 'abc', 'body'],
    apart: [['fruit_apple', 'fruit_tomato', 'fruit_orange', 'fruit_peach']],
    tint: 0x000000, alpha: 0.8, reveal: 0.4
};

export function create(parent, app) {
    const screen = ui.screen('MatchScreen', parent);

    // 左邊一張大的「樣子」，右邊三張一排選一樣的
    const { root: sample } = ui.tile('Sample', screen, 0, 0, ui.Colors.CoverYellow);
    ui.anchor(sample, [0.04, 0.3], [0.35, 0.94]);
    const sampleImage = ui.image('Thumb', sample, null, { preserveAspect: true, maxSize: 1024 });
    ui.inset(sampleImage, 34);

    const tiles = [], images = [], fills = [];
    for (let i = 0; i < SLOTS; i++) {
        // 右邊留給家和它下面那顆鈕（2026-12-23 往左挪了一點）
        const x0 = 0.39 + 0.168 * i;
        const { root, fill } = ui.tile('Choice' + i, screen, 0, 0, 0xFFFFFF);
        ui.anchor(root, [x0, 0.42], [x0 + 0.155, 0.82]);
        root.setRaycast(true);
        ui.addPulse(root);
        const thumb = ui.image('Thumb', root, null, { preserveAspect: true, maxSize: 512 });
        ui.inset(thumb, 26);
        root.onTap(() => onChoice(i));
        tiles.push(root); images.push(thumb); fills.push(fill);
    }

    const { button: home } = ui.homeButton(screen);
    // 家＝回「動動腦」那一頁；再長按一次才是首頁
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的
    const mascot = createMascot(screen, [0.5, 0], [0, 100], 190);

    // 一樣的／影子：按住換。鈕面兩顆一樣的圓＝一樣的；一顆深色一顆淺色＝影子。沒有字
    const { button: modeButton } = ui.holdButton('ModeButton', screen, null, 0xFFFFFF, [1, 1], MODE_BUTTON.pos, MODE_BUTTON.size);
    const modeFace = ui.child('Face', modeButton);
    ui.anchor(modeFace, [0.20, 0.26], [0.80, 0.74]);
    modeButton.onTriggered(() => cycleMode());

    let mode = DEFAULT_MODE;
    let revealed = true;     // 影子那一檔：左邊那張轉回原色了沒
    let revealAnim = null;
    let cards = [];
    let pool = [];
    let target = null;
    let targetSlot = 0;
    let busy = false;
    let sampleBounce = null;

    function buildPool() {
        pool = [];
        for (const deck of DeckLibrary.all) {
            if (mode === 'shadow' && SHADOW.skipDecks.indexOf(deck.id) >= 0) continue;
            for (const card of deck.cards) {
                if (card && card.hasImage) pool.push({ card, deck });
            }
        }
    }

    function* startAfter(seconds) {
        yield seconds;
        yield* VoiceService.waitForSpeech(0.5);
        newRound();
    }

    // ---------- 出題 ----------

    function newRound() {
        if (pool.length < SLOTS) {
            console.warn('[BabyApp] 配對至少要三張有圖的卡片。');
            return;
        }
        target = pool[rt.randomInt(0, pool.length)];

        const sameDeck = [], others = [];
        for (const e of pool) {
            if (e.card === target.card) continue;
            (e.deck === target.deck ? sameDeck : others).push(e);
        }
        rt.shuffle(sameDeck);
        rt.shuffle(others);
        // 一樣的：干擾項先從同一組拿，不夠再從別組補。影子：反過來先從別組拿（同一組的影子太像），而且 apart 裡的不同時出
        const ordered = mode === 'shadow' ? others.concat(sameDeck) : sameDeck.concat(others);
        const distractors = [];
        for (const e of ordered) {
            if (distractors.length >= SLOTS - 1) break;
            if (mode === 'shadow' && [target].concat(distractors).some(other => tooAlike(other.card.id, e.card.id))) continue;
            distractors.push(e);
        }
        for (const e of ordered) {        // 排掉太像的之後不夠，就不管像不像
            if (distractors.length >= SLOTS - 1) break;
            if (distractors.indexOf(e) < 0) distractors.push(e);
        }

        targetSlot = rt.randomInt(0, SLOTS);
        let d = 0;
        cards = [];
        for (let i = 0; i < SLOTS; i++) {
            const card = i === targetSlot ? target.card : distractors[d++].card;
            setTile(i, card);
            cards.push(card.id);
        }

        sampleImage.setImage(target.card.image, 1024);
        sampleImage.setEnabled(!!target.card.image);
        sample.setScale(1);
        setShadow(mode === 'shadow');
        VoiceService.preload(target.card.localizedVoice, Prompts.same, Prompts.correct, Prompts.here,
            target.deck.soundFor(target.card));

        busy = false;
        mascot.react(Pose.Think, 1.6, false);
        playPrompt();
    }

    function setTile(slot, card) {
        images[slot].setImage(card.image, 512);
        images[slot].setEnabled(!!card.image);
        fills[slot].setColor(0xFFFFFF);
        tiles[slot].setScale(1);
        tiles[slot].alpha = 1;
    }

    function playPrompt() {
        if (!target) return;
        if (mode === 'shadow' && !revealed) {
            // 「這是誰的影子呀？」那一句還沒有聲音檔就退回「一樣的在哪裡？」——都不念名字
            VoiceService.playSequence(Prompts.named('match_shadow') || Prompts.same);
        } else {
            VoiceService.playSequence(target.card.localizedVoice, Prompts.same);
        }
        bounceSample();
    }

    /** 兩張卡是不是 SHADOW.apart 裡同一群的（影子分不出來）。 */
    function tooAlike(a, b) {
        return SHADOW.apart.some(group => group.indexOf(a) >= 0 && group.indexOf(b) >= 0);
    }

    /** 左邊那張變成影子（on）或直接是原色。 */
    function setShadow(on) {
        if (revealAnim) { sampleImage.stop(revealAnim); revealAnim = null; }
        revealed = !on;
        sampleImage.setColor(on ? SHADOW.tint : 0xFFFFFF);
        sampleImage.alpha = on ? SHADOW.alpha : 1;
    }

    /** 影子慢慢轉回原色（選完的時候，選對選錯都一樣）。 */
    function reveal() {
        if (revealed) return;
        revealed = true;
        if (revealAnim) sampleImage.stop(revealAnim);
        revealAnim = sampleImage.start(function* () {
            let t = 0;
            while (t < SHADOW.reveal) {
                t += rt.time.dt;
                const p = rt.clamp01(t / SHADOW.reveal);
                const c = Math.round(255 * p);
                sampleImage.setColor((c << 16) | (c << 8) | c);
                sampleImage.alpha = rt.lerp(SHADOW.alpha, 1, p);
                yield;
            }
            sampleImage.setColor(0xFFFFFF);
            sampleImage.alpha = 1;
            revealAnim = null;
        });
    }

    function drawModeFace() {
        for (const node of modeFace.nodes.slice()) node.remove();
        const left = ui.circle('Left', modeFace, mode === 'shadow' ? C.Ink : C.CoverYellow);
        ui.anchor(left, [0.00, 0.215], [0.46, 0.785]);
        const right = ui.circle('Right', modeFace, C.CoverYellow);
        ui.anchor(right, [0.54, 0.215], [1.00, 0.785]);
    }

    /** 換成另一檔（一樣的 ↔ 影子），記下來，馬上換題。不會自己換，只有按住那顆鈕才換。 */
    function cycleMode() {
        VoiceService.playTap();
        mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
        saveLevel(MATCH_MODE_KEY, mode);
        drawModeFace();
        buildPool();
        busy = true;
        screen.stopAll();
        VoiceService.stopVoice();
        screen.start(startAfter(0.3));
    }

    mascot.onTapped(() => {
        if (busy) return;
        mascot.react(Pose.Think, 1.2);
        playPrompt();
    });

    function bounceSample() {
        if (sampleBounce) sample.stop(sampleBounce);
        sampleBounce = sample.start(function* () {
            const duration = 0.6;
            let t = 0;
            while (t < duration) {
                t += rt.time.dt;
                const p = rt.clamp01(t / duration);
                sample.setScale(1 + 0.04 * Math.sin(p * Math.PI));
                yield;
            }
            sample.setScale(1);
            sampleBounce = null;
        });
    }

    // ---------- 作答 ----------

    function onChoice(slot) {
        if (busy || !target) return;
        busy = true;
        if (slot === targetSlot) {
            tiles[slot].pulse.play();
            reveal();
            bounceSample();
            VoiceService.playCorrect();
            VoiceService.playSequence(Prompts.correct, VoiceService.sound(target.deck.soundFor(target.card)),
                target.card.localizedVoice);
            mascot.react(Pose.Happy, NEXT_ROUND_DELAY);
            // 這裡以前會記一筆「找對」（UsageStats），結果設定頁的「找對幾次」混了配對的；2026-12-13 拿掉，那個數字只算找一找
            screen.start(startAfter(NEXT_ROUND_DELAY));
        } else {
            screen.start(helpFind(slot));
        }
    }

    function* helpFind(wrongSlot) {
        const wrong = tiles[wrongSlot], right = tiles[targetSlot];
        mascot.react(Pose.Surprised, 0.8, false);

        const FADE = 0.35;
        let t = 0;
        while (t < FADE) {
            t += rt.time.dt;
            wrong.alpha = rt.lerp(1, 0.25, rt.clamp01(t / FADE));
            yield;
        }

        fills[targetSlot].setColor(GLOW);
        reveal();
        VoiceService.playSequence(Prompts.here, target.card.localizedVoice);
        mascot.react(Pose.Happy, HELPED_ROUND_DELAY);

        if (sampleBounce) { sample.stop(sampleBounce); sampleBounce = null; }
        const BOUNCE = 0.9;
        t = 0;
        while (t < BOUNCE) {
            t += rt.time.dt;
            const p = rt.clamp01(t / BOUNCE);
            const s = 1 + 0.05 * Math.abs(Math.sin(p * Math.PI * 2));
            right.setScale(s);
            sample.setScale(s);
            yield;
        }
        right.setScale(1);
        sample.setScale(1);

        yield Math.max(0, HELPED_ROUND_DELAY - FADE - BOUNCE);
        yield* VoiceService.waitForSpeech(0.5);
        newRound();
    }

    screen.onEnable(() => {
        // 每次進來重新讀（設定頁切了年齡不用重開）；沒寫過照年齡給預設，不寫回去
        mode = readLevel(MATCH_MODE_KEY, MODES, DEFAULT_MODE, 'string');
        drawModeFace();
        buildPool();
        busy = false;
        screen.start(startAfter(0.4));
    });
    screen.onDisable(() => {
        screen.stopAll();
        VoiceService.stopVoice();
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.match.matching ----------
    screen.matching = {
        get mode() { return mode; },
        get target() { return target ? target.card.id : null; },
        get targetDeck() { return target ? target.deck.id : null; },
        get targetSlot() { return targetSlot; },
        get cards() { return cards.slice(); },
        get revealed() { return revealed; },
        get busy() { return busy; },
        tap(i) { onChoice(i); },
        cycleMode,
        next() { newRound(); },
        tileCenter(i) { return toClient(tiles[i].toWorld(0, 0)); },
        buttonCenter() { return toClient(modeButton.toWorld(0, 0)); },
        layout() {
            return layoutCheck(app, [['home', home], ['button', modeButton], ['bear', mascot], ['sample', sample]]
                .concat(tiles.map((t, i) => ['tile' + i, t])));
        }
    };
    function toClient(global) {
        const r = app.pixi.canvas.getBoundingClientRect();
        return { x: Math.round(global.x + r.left), y: Math.round(global.y + r.top) };
    }

    return screen;
}
