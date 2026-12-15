// 數數：畫面上排 1～5 個一樣的東西，點一個念一個數，那個東西就飛到小熊那裡；點完全部小熊說「全部數完了！」。
// 念的數帶量詞（2026-12-11）：「一隻、兩隻、三隻」，最後一個接卡名——「三隻狗狗！」（最後念到的數＝總共幾個）。
// 哪張卡用哪個量詞在 core/measures.js；英文、或那個量詞的聲音檔還沒做，就照舊只念數字。
// **只有吃的（水果）才飛進嘴裡、咔滋、說「好好吃」**；其他的（動物、車子…）是飛到小熊懷裡「噗」一聲收起來——
// 以前不管數什麼都吃掉說好好吃，連推土機也是（2026-12-11 使用者發現的）。
// 「點一下念一個數」是 2～3 歲最自然的數數方式；點過的飛走了，看得出「這個算過了」。點小熊可以再聽一次這是什麼。
// 對應 Unity 的 CountScreen ＋ Builder 的 CreateCountScreen。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, Prompts, UsageStats } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';
import { countVoice } from '../core/measures.js';

const MAX_COUNT = 5;
const NEXT_ROUND_DELAY = 2.2;
const FLY_SECONDS = 0.45; // 東西飛到小熊那裡要幾秒
const FOOD_DECK_IDS = ['fruits'];   // 哪幾組是吃的（跟餵小熊同一份）：這些才飛進嘴裡、說好好吃

export function create(parent, app) {
    const screen = ui.screen('CountScreen', parent);

    const numberLabel = ui.text('NumberLabel', screen, '', 170, ui.Colors.Ink, { outline: true });
    ui.anchor(numberLabel, [0.3, 0.8], [0.7, 0.98]);

    const field = ui.child('Field', screen);
    ui.anchor(field, [0.06, 0.26], [0.94, 0.8]);

    const { button: home } = ui.homeButton(screen);
    // 家＝回「動動腦」那一頁；再長按一次才是首頁
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的
    const mascot = createMascot(screen, [0.5, 0], [0, 100], 190);

    let pool = [];
    let items = [];
    let counted = [];
    let card = null, deckId = '', food = false;
    let total = 0, done = 0;
    let busy = false;
    let lastScript = [];   // 上一次點完送去念的那一串（除錯用）

    function buildPool() {
        pool = [];
        for (const deck of DeckLibrary.all) {
            // 顏色那組不適合拿來數；ABC 字母那組數完會念「三，N for nose！」（2026-12-15），也跳過
            if (deck.id === 'colors' || deck.id === 'abc') continue;
            for (const c of deck.cards) {
                if (c && c.hasImage) pool.push({ card: c, deckId: deck.id });
            }
        }
    }

    function* startAfter(seconds) {
        yield seconds;
        yield* VoiceService.waitForSpeech(0.5);
        newRound();
    }

    function clearItems() {
        for (const item of items) item.remove();
        items = [];
        counted = [];
    }

    // ---------- 出題 ----------

    function newRound() {
        if (pool.length === 0) return;
        clearItems();
        const pick = pool[rt.randomInt(0, pool.length)];
        card = pick.card;
        deckId = pick.deckId;
        food = FOOD_DECK_IDS.includes(deckId);
        total = rt.randomInt(1, MAX_COUNT + 1);
        done = 0;
        busy = false;
        numberLabel.setText('');

        // 一排排開，數量多就小一點
        const size = Math.min(field.h * 0.8, field.w / (total + 0.6));
        const spacing = size * 1.12;
        const startX = -(total - 1) * spacing * 0.5;

        for (let i = 0; i < total; i++) {
            const { root: item } = ui.tile('Item', field, size, size, 0xFFFFFF);
            ui.place(item, [0.5, 0.5], [0.5, 0.5], [startX + spacing * i, 0], [size, size]);
            item.setRaycast(true);
            ui.addPulse(item);
            const thumb = ui.image('Thumb', item, card.image, { preserveAspect: true, maxSize: 512 });
            ui.inset(thumb, 18);
            item.onTap(() => onItemTapped(i));
            items.push(item);
            counted.push(false);
        }

        const numbers = [];
        for (let n = 1; n <= total; n++) numbers.push(numberVoice(n));
        VoiceService.preload(card.localizedVoice, food ? Prompts.yummy : null, Prompts.allCounted, ...numbers);

        mascot.react(Pose.Think, 1.2, false);
        sayName();
    }

    function sayName() {
        if (!card) return;
        VoiceService.playSequence(card.localizedVoice);
    }
    mascot.onTapped(sayName);

    // ---------- 數 ----------

    function onItemTapped(index) {
        if (busy || index < 0 || index >= counted.length || counted[index]) return;
        counted[index] = true;
        done++;

        // 飛到小熊那裡：點過的不見了，看得出「這個算過了」
        screen.start(giveBear(items[index]));
        numberLabel.setText(String(done));

        const number = numberVoice(done);
        if (done >= total) {
            busy = true;
            VoiceService.playCorrect();
            // 「三隻」→「狗狗！」（有量詞才接卡名；只念「三」的話接卡名很怪）→ 吃的才說好好吃 → 全部數完了
            lastScript = [number, countVoice(done, card, deckId) ? card.localizedVoice : null, food ? Prompts.yummy : null, Prompts.allCounted];
            VoiceService.playSequence(...lastScript);
            mascot.react(Pose.Happy, NEXT_ROUND_DELAY);
            UsageStats.countRoundFinished();
            screen.start(startAfter(NEXT_ROUND_DELAY));
        } else {
            lastScript = [number];
            VoiceService.playSequence(number);
        }
    }

    /** 「三隻」；沒有量詞的聲音（英文、還沒做）就只念「三」。 */
    function numberVoice(n) {
        return countVoice(n, card, deckId) || Prompts.number(n);
    }

    /** 東西縮小著飛到小熊那裡，東西消失、小熊開心一下。吃的飛進嘴裡咔滋一聲；其他的飛到懷裡「噗」一聲。 */
    function* giveBear(item) {
        item.toFront();
        item.setInteractable(false);
        const fromX = item.posX, fromY = item.posY;
        // 小熊可能被拖到別處，每次都重新算牠在欄位裡的位置
        const at = mascot.point(food ? 'mouth' : 'belly');
        const to = ui.convert(mascot, at.x, at.y, field);

        let t = 0;
        while (t < FLY_SECONDS) {
            t += rt.time.dt;
            const p = rt.clamp01(t / FLY_SECONDS);
            const eased = p * p;
            // 弧線：先往上拋一點再落下來
            item.setPos(rt.lerp(fromX, to.x, eased), rt.lerp(fromY, to.y, eased) + Math.sin(p * Math.PI) * 80);
            item.setScale(rt.lerp(1, 0.15, eased));
            yield;
        }
        item.setActive(false);
        if (food) VoiceService.playChew(); else VoiceService.playBloop();
        if (!busy) mascot.react(Pose.Happy, 0.7, false);
    }

    screen.onEnable(() => {
        buildPool();
        screen.start(startAfter(0.4));
    });
    screen.onDisable(() => {
        screen.stopAll();
        clearItems();
        VoiceService.stopVoice();
    });

    // 除錯用（?debug）：現在數的是什麼、念了哪一串
    screen.counting = {
        get card() { return card && card.id; },
        get deckId() { return deckId; },
        get food() { return food; },
        get total() { return total; },
        get done() { return done; },
        get busy() { return busy; },
        get lastScript() { return lastScript; },
        tap(i) { onItemTapped(i); }
    };

    return screen;
}
