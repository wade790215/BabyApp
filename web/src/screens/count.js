// 數數：畫面上排 1～5 個一樣的東西，點一個念一個數（一、二、三…），那個東西就飛進小熊嘴裡，
// 咔滋一聲；點完全部小熊說「全部數完了！」。
// 「點一下念一個數」是 2～3 歲最自然的數數方式；點過的飛走了，看得出「這個算過了」。點小熊可以再聽一次這是什麼。
// 對應 Unity 的 CountScreen ＋ Builder 的 CreateCountScreen。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, Prompts, UsageStats } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';

const MAX_COUNT = 5;
const NEXT_ROUND_DELAY = 2.2;
const FLY_SECONDS = 0.45; // 東西飛進小熊嘴裡要幾秒

export function create(parent, app) {
    const screen = ui.screen('CountScreen', parent);

    const numberLabel = ui.text('NumberLabel', screen, '', 170, ui.Colors.Ink, { outline: true });
    ui.anchor(numberLabel, [0.3, 0.8], [0.7, 0.98]);

    const field = ui.child('Field', screen);
    ui.anchor(field, [0.06, 0.26], [0.94, 0.8]);

    const { button: home } = ui.homeButton(screen);
    // 家＝回「動動腦」那一頁；再長按一次才是首頁
    home.onTriggered(() => app.show(app.has('brain') ? 'brain' : 'home'));
    const mascot = createMascot(screen, [0.5, 0], [0, 100], 190);

    let pool = [];
    let items = [];
    let counted = [];
    let card = null;
    let total = 0, done = 0;
    let busy = false;

    function buildPool() {
        pool = [];
        for (const deck of DeckLibrary.all) {
            // 顏色那組不適合拿來數，跳過
            if (deck.id === 'colors') continue;
            for (const c of deck.cards) {
                if (c && c.hasImage) pool.push(c);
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
        card = pool[rt.randomInt(0, pool.length)];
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
        for (let n = 1; n <= total; n++) numbers.push(Prompts.number(n));
        VoiceService.preload(card.localizedVoice, Prompts.yummy, Prompts.allCounted, ...numbers);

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

        // 飛進小熊嘴裡：餵牠，不是只是「算過了」
        screen.start(feedBear(items[index]));
        numberLabel.setText(String(done));

        const number = Prompts.number(done);
        if (done >= total) {
            busy = true;
            VoiceService.playCorrect();
            VoiceService.playSequence(number, Prompts.yummy, Prompts.allCounted);
            mascot.react(Pose.Happy, NEXT_ROUND_DELAY);
            UsageStats.countRoundFinished();
            screen.start(startAfter(NEXT_ROUND_DELAY));
        } else {
            VoiceService.playSequence(number);
        }
    }

    /** 東西縮小著飛到小熊那裡，到了就咔滋一聲、小熊開心一下，東西消失。 */
    function* feedBear(item) {
        item.toFront();
        item.setInteractable(false);
        const fromX = item.posX, fromY = item.posY;
        // 小熊可能被拖到別處，每次都重新算牠在欄位裡的位置
        const to = ui.convert(mascot, 0, 0, field);

        let t = 0;
        while (t < FLY_SECONDS) {
            t += rt.time.dt;
            const p = rt.clamp01(t / FLY_SECONDS);
            const eased = p * p;
            // 弧線：先往上拋一點再落到嘴邊
            item.setPos(rt.lerp(fromX, to.x, eased), rt.lerp(fromY, to.y, eased) + Math.sin(p * Math.PI) * 80);
            item.setScale(rt.lerp(1, 0.15, eased));
            yield;
        }
        item.setActive(false);
        VoiceService.playChew();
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

    return screen;
}
