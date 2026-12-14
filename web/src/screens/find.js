// 找一找：小熊問「狗狗在哪裡？」（或先播汪汪再問「這是誰的聲音？」），兩張大圖選一張。
// 永遠只有兩個選項、選錯沒有懲罰也不說「再試試看」：錯的那張淡掉、對的那張發光，
// 小熊說「在這裡！狗狗！」等於幫他找到，然後換下一題。沒有分數、沒有關卡。點小熊可以再聽一次題目。
// 干擾項一開始都從同一組挑（狗 vs 貓）；找對幾次之後才偶爾混進別組的（狗 vs 蘋果）。
// 對應 Unity 的 FindScreen ＋ Builder 的 CreateFindScreen。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, Prompts, UsageStats, sameSound } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';

const NEXT_ROUND_DELAY = 1.8;    // 答對後等幾秒換下一題
const HELPED_ROUND_DELAY = 2.6;  // 選錯被「幫忙找到」後等幾秒換下一題
const CROSS_DECK_AFTER = 8;      // 這次玩找對幾次之後，才開始偶爾出跨主題的干擾項
const GLOW = 0xFFE8A3;

export function create(parent, app) {
    const screen = ui.screen('FindScreen', parent);

    const tiles = [], images = [], fills = [];
    for (let i = 0; i < 2; i++) {
        const { root, fill } = ui.tile('Choice' + i, screen, 0, 0, 0xFFFFFF);
        ui.anchor(root, [i === 0 ? 0.07 : 0.53, 0.24], [i === 0 ? 0.47 : 0.93, 0.9]);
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

    let pool = [];           // { card, deck }
    let target = null, other = null;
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

    function newRound() {
        if (pool.length < 2) {
            console.warn('[BabyApp] 找一找至少要兩張有圖的卡片。');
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
        const allowCross = streak >= CROSS_DECK_AFTER && otherDeck.length > 0 && Math.random() < 0.3;
        let candidates = allowCross || sameDeck.length === 0 ? otherDeck : sameDeck;
        if (candidates.length === 0) candidates = sameDeck.length > 0 ? sameDeck : otherDeck;
        other = candidates[rt.randomInt(0, candidates.length)];

        targetSlot = rt.randomInt(0, 2);
        setTile(targetSlot, target.card);
        setTile(1 - targetSlot, other.card);

        // 有叫聲的卡一半機率出「這是誰的聲音」。但兩張圖的聲音一樣就不能這樣問：水果整組共用一個聲音、
        // 水泥攪拌車與壓路機共用引擎聲，那種題目只能用猜的。聲音分不出來的就照常念名稱
        const targetSound = soundOf(target);
        soundMode = !!targetSound && !sameSound(targetSound, soundOf(other)) && Math.random() < 0.5;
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
        buildPool();
        busy = false;
        streak = 0;
        screen.start(startAfter(0.4));
    });
    screen.onDisable(() => {
        screen.stopAll();
        VoiceService.stopVoice();
    });

    return screen;
}
