// 配對：左邊一張大卡當「樣子」，右邊三張選一張一樣的。小熊問「一樣的在哪裡？」。
// 跟找一找一樣沒有錯：選到不一樣的，那張淡掉、對的亮起來、小熊說「在這裡！」然後換題。
// 干擾項從同一組挑，分辨「狗 vs 貓」才有意思。
// 對應 Unity 的 MatchScreen ＋ Builder 的 CreateMatchScreen。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, Prompts } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';

const NEXT_ROUND_DELAY = 1.8;
const HELPED_ROUND_DELAY = 2.6;
const GLOW = 0xFFE8A3;
const SLOTS = 3;

export function create(parent, app) {
    const screen = ui.screen('MatchScreen', parent);

    // 左邊一張大的「樣子」，右邊三張一排選一樣的
    const { root: sample } = ui.tile('Sample', screen, 0, 0, ui.Colors.CoverYellow);
    ui.anchor(sample, [0.05, 0.3], [0.37, 0.94]);
    const sampleImage = ui.image('Thumb', sample, null, { preserveAspect: true, maxSize: 1024 });
    ui.inset(sampleImage, 34);

    const tiles = [], images = [], fills = [];
    for (let i = 0; i < SLOTS; i++) {
        const x0 = 0.42 + 0.18 * i;
        const { root, fill } = ui.tile('Choice' + i, screen, 0, 0, 0xFFFFFF);
        ui.anchor(root, [x0, 0.42], [x0 + 0.165, 0.82]);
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

    let pool = [];
    let target = null;
    let targetSlot = 0;
    let busy = false;
    let sampleBounce = null;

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
        // 干擾項先從同一組拿，不夠再從別組補
        const distractors = sameDeck.concat(others).slice(0, SLOTS - 1);

        targetSlot = rt.randomInt(0, SLOTS);
        let d = 0;
        for (let i = 0; i < SLOTS; i++) setTile(i, i === targetSlot ? target.card : distractors[d++].card);

        sampleImage.setImage(target.card.image, 1024);
        sampleImage.setEnabled(!!target.card.image);
        sample.setScale(1);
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
        VoiceService.playSequence(target.card.localizedVoice, Prompts.same);
        bounceSample();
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
        buildPool();
        busy = false;
        screen.start(startAfter(0.4));
    });
    screen.onDisable(() => {
        screen.stopAll();
        VoiceService.stopVoice();
    });

    return screen;
}
