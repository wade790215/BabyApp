// 餵小熊：小熊大大地在左邊，右邊三個盤子各放一樣水果。點一下水果，或把它拖到小熊身上，
// 水果就飛進嘴裡——咔滋、小熊嚼一嚼、念出名稱、「好好吃！」，盤子再冒出新的。
// 只有一步，沒有切、煮（多步驟拖曳對兩歲太難）。拖偏了水果滑回盤子，不出聲、不算錯。
// 吃了幾口之後小熊說「我吃飽了！」坐下來拍拍肚子，然後又可以繼續餵：是收尾，不是關卡。
// 對應 Unity 的 FeedScreen ＋ FoodItem ＋ Builder 的 CreateFeedScreen。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, Prompts } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { createTurns } from '../feedturns.js';

const FOOD_DECK_IDS = ['fruits'];  // 哪幾組卡片可以拿來餵
const FULL_AFTER = 5;              // 吃幾口之後小熊說吃飽了
const FLY_SECONDS = 0.45;          // 點一下：水果飛進嘴裡要幾秒
const DROP_FLY_SECONDS = 0.18;     // 拖到小熊身上放手：已經在嘴邊了，很快吸進去
const REFILL_DELAY = 0.5;
const FULL_HOLD_SECONDS = 2.4;
const FOOD_SCALE = 0.85;           // 水果佔盤子的比例
const TAP_SLOP = 40;               // 拖不到這麼遠（版面單位）就放手，算點一下

const SLOT_ANCHORS = [
    [[0.62, 0.68], [0.84, 0.94]],
    [[0.56, 0.37], [0.78, 0.63]],
    [[0.62, 0.06], [0.84, 0.32]]
];

export function create(parent, app) {
    const screen = ui.screen('FeedScreen', parent);

    // 建立順序就是疊放順序：小熊 → 盤子 → Field（食物在這層，蓋在小熊上面）→ 回首頁鈕。
    // 這頁的小熊是餵食的目標，被拖走就沒地方餵了，所以不能拖
    const mascot = createMascot(screen, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
    ui.anchor(mascot, [0.06, 0.08], [0.50, 0.92]);
    // 點小熊：張嘴、跳一下，不出聲
    mascot.onTapped(() => mascot.react(Pose.Surprised, 0.8));

    const slots = SLOT_ANCHORS.map(([min, max], i) => {
        const slot = ui.child('Slot' + i, screen);
        ui.anchor(slot, min, max);
        const plate = ui.image('Plate', slot, assets.art('ui', 'plate'), { preserveAspect: true, maxSize: 512 });
        ui.stretch(plate);
        return slot;
    });

    // 食物都生在這層；它自己沒有圖，不會擋到點小熊
    const field = ui.child('Field', screen);
    ui.stretch(field);

    const { button: home } = ui.homeButton(screen);
    // 家＝回「小熊的家」（這一頁是從那裡進來的）；再長按一次才是首頁
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的

    const turns = createTurns(screen);      // 兩個人輪流餵（長按那顆鈕才開）
    screen.turns = turns;                   // 除錯用

    let pool = [];
    let live = [];
    let onPlate = [null, null, null];
    let lastEatenId = null;
    let bites = 0;
    let full = false;
    let lastChew = -10;

    function buildPool() {
        pool = [];
        for (const deck of DeckLibrary.all) {
            if (!FOOD_DECK_IDS.includes(deck.id)) continue;
            for (const card of deck.cards) {
                if (card && card.hasImage) pool.push(card);
            }
        }
        if (pool.length === 0) console.warn('[BabyApp] 餵小熊找不到有圖的食物卡。');
    }

    /** 嘴在 Field 座標裡的位置。小熊在呼吸、在跳，所以每次都重算。 */
    function mouthPoint() {
        const p = mascot.point('mouth');   // 嘴在哪是小熊自己知道的（位置表）
        return ui.convert(mascot, p.x, p.y, field);
    }

    // ---------- 盤子上的一樣食物（FoodItem）----------

    function createFood(card, slot, homePos, size) {
        const node = ui.image('Food', field, card.image, { preserveAspect: true, maxSize: 512 });
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [homePos.x, homePos.y], [size, size]);
        const item = { node, card, slot, isEating: false };
        let anim = null, dragging = false;
        let grab = { x: 0, y: 0 }, dragStart = { x: 0, y: 0 };

        const stopAnim = () => { if (anim) node.stop(anim); anim = null; };

        /** 從盤子上「啵」地冒出來。 */
        item.popIn = () => {
            stopAnim();
            node.setScale(0);
            anim = node.start(function* () {
                const seconds = 0.25, c1 = 1.70158, c3 = c1 + 1;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / seconds) - 1;
                    // ease-out-back：稍微衝過頭再彈回來
                    node.setScale(1 + c3 * p * p * p + c1 * p * p);
                    yield;
                }
                node.setScale(1);
                anim = null;
            });
        };

        /** 沒餵到：輕輕滑回盤子。途中可以再被抓起來。 */
        item.returnHome = () => {
            if (item.isEating) return;
            stopAnim();
            anim = node.start(function* () {
                const seconds = 0.25;
                const fromX = node.posX, fromY = node.posY, fromScale = node.scaleX;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const eased = 1 - Math.pow(1 - rt.clamp01(t / seconds), 3);
                    node.setPos(rt.lerpUnclamped(fromX, homePos.x, eased), rt.lerpUnclamped(fromY, homePos.y, eased));
                    node.setScale(rt.lerpUnclamped(fromScale, 1, eased));
                    yield;
                }
                node.setPos(homePos.x, homePos.y);
                node.setScale(1);
                anim = null;
            });
        };

        /** 要被吃掉或收走了，之後所有輸入都忽略。 */
        item.lock = () => {
            item.isEating = true;
            dragging = false;
            stopAnim();
            node.setInteractable(false);
        };

        ui.draggable(node, {
            onDown() {
                if (item.isEating) return;
                stopAnim();
                // 手指一碰就有反應，還沒放開就知道「我按到了」
                node.setScale(1.08);
            },
            onTap() {
                if (item.isEating) return;
                node.setScale(1);
                onFoodTapped(item);
            },
            onBegin(e) {
                if (item.isEating) return;
                stopAnim();
                dragging = true;
                dragStart = { x: node.posX, y: node.posY };
                node.toFront();
                const local = field.fromWorld(e.global);
                grab = { x: node.posX - local.x, y: node.posY - local.y };
                node.setScale(1.1);
                // 張嘴等：圓眼、o 型嘴那張
                if (!full) mascot.react(Pose.Surprised, 30, false);
            },
            onDrag(e) {
                if (!dragging || item.isEating) return;
                const local = field.fromWorld(e.global);
                node.setPos(local.x + grab.x, local.y + grab.y);
            },
            onEnd(e) {
                if (!dragging || item.isEating) return;
                dragging = false;
                // 手抖造成的小拖曳一律當成點一下，不然看起來就是「按了沒反應」
                if (Math.hypot(node.posX - dragStart.x, node.posY - dragStart.y) < TAP_SLOP) onFoodTapped(item);
                else onFoodDropped(item, e.global);
            }
        });
        return item;
    }

    // ---------- 盤子 ----------

    function spawnInto(slot) {
        if (pool.length === 0 || slot < 0 || slot >= slots.length || onPlate[slot]) return;
        const card = pickCard();
        const s = slots[slot];
        const side = Math.min(s.w, s.h) * FOOD_SCALE;
        const item = createFood(card, slot, ui.convert(s, 0, 0, field), side);
        item.popIn();
        VoiceService.preload(card.localizedVoice);
        onPlate[slot] = item;
        live.push(item);
    }

    /** 挑一樣跟其他盤子、跟剛吃掉那個都不一樣的；池子太小才允許重複。 */
    function pickCard() {
        const candidates = pool.filter(card =>
            card.id !== lastEatenId && !onPlate.some(plate => plate && plate.card === card));
        const from = candidates.length > 0 ? candidates : pool;
        return from[rt.randomInt(0, from.length)];
    }

    function* fillPlates() {
        for (let i = 0; i < slots.length; i++) {
            spawnInto(i);
            yield 0.12;
        }
    }

    function destroy(item) {
        const at = live.indexOf(item);
        if (at >= 0) live.splice(at, 1);
        item.node.remove();
    }

    // ---------- 餵 ----------

    function onFoodTapped(item) {
        if (item.isEating) return;
        screen.start(eat(item, FLY_SECONDS));
    }

    function onFoodDropped(item, global) {
        if (item.isEating) return;
        // 判定很寬：手指放在小熊整個框裡，或水果離嘴夠近，都算餵到
        const side = Math.min(mascot.w, mascot.h);
        const mouth = mouthPoint();
        const onBear = mascot.containsWorld(global);
        const nearMouth = Math.hypot(item.node.posX - mouth.x, item.node.posY - mouth.y) <= side * 0.35;
        if (onBear || nearMouth) {
            screen.start(eat(item, DROP_FLY_SECONDS));
        } else {
            item.returnHome();
            if (!full) mascot.react(Pose.Idle, 0, false);
        }
    }

    /** 水果縮小著飛進小熊嘴裡。 */
    function* eat(item, seconds) {
        const { slot, card, node } = item;
        item.lock();
        if (onPlate[slot] === item) onPlate[slot] = null;

        node.toFront();
        const fromX = node.posX, fromY = node.posY, fromScale = node.scaleX;
        // 點一下的才往上拋一道弧線；已經拖到嘴邊的直接吸進去
        const arc = seconds >= 0.3 ? 80 : 0;

        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const p = rt.clamp01(t / seconds);
            const eased = p * p;
            const mouth = mouthPoint();
            node.setPos(rt.lerp(fromX, mouth.x, eased), rt.lerp(fromY, mouth.y, eased) + Math.sin(p * Math.PI) * arc);
            node.setScale(fromScale * rt.lerp(1, 0.15, eased));
            yield;
        }
        destroy(item);

        // 連點時咔滋會疊在一起變刺耳，太近的就不播
        if (rt.time.now - lastChew >= 0.15) {
            lastChew = rt.time.now;
            VoiceService.playChew();
        }
        mascot.chew(0.6);
        lastEatenId = card.id;

        // 已經在「吃飽了」的收尾裡：這一口照樣吃掉，但不搶小熊的話、也不補盤子（收尾完會一起補）
        if (full) return;

        mascot.react(Pose.Happy, 1.0, false);
        bites++;
        const nextUp = turns.next();
        if (FULL_AFTER > 0 && bites >= FULL_AFTER) {
            screen.start(fullRoutine(card));
            return;
        }

        // 每一口整串重播，新的會取代舊的，所以連點不會排隊；名稱一定聽得到
        VoiceService.playSequence(...[card.localizedVoice, Prompts.yummy, nextUp].filter(Boolean));
        yield REFILL_DELAY;
        if (!full) spawnInto(slot);
    }

    /** 吃飽了：小熊坐下來、肚子慢慢動，盤子收走；講完再上新的三盤，可以繼續餵。 */
    function* fullRoutine(lastCard) {
        full = true;
        VoiceService.playCorrect();
        VoiceService.playSequence(lastCard.localizedVoice, Prompts.full);

        for (let i = 0; i < onPlate.length; i++) {
            if (!onPlate[i]) continue;
            screen.start(shrinkAway(onPlate[i]));
            onPlate[i] = null;
        }
        mascot.react(Pose.Sleep, FULL_HOLD_SECONDS, false);
        mascot.chew(1.2);

        yield FULL_HOLD_SECONDS;
        // 台詞長短不一，等小熊講完，不猜秒數
        yield* VoiceService.waitForSpeech(0.6);
        bites = 0;
        full = false;
        yield* fillPlates();
    }

    function* shrinkAway(item) {
        item.lock();
        const fromScale = item.node.scaleX;
        let t = 0;
        while (t < 0.25) {
            t += rt.time.dt;
            item.node.setScale(fromScale * (1 - rt.clamp01(t / 0.25)));
            yield;
        }
        destroy(item);
    }

    screen.onEnable(() => {
        onPlate = slots.map(() => null);
        bites = 0;
        full = false;
        lastEatenId = null;
        buildPool();
        turns.open();
        VoiceService.preload(Prompts.yummy, Prompts.full, Prompts.comeOn);
        screen.start(function* () {
            // 等版面算好大小，盤子的位置才是對的
            yield 0.3;
            yield* fillPlates();
            VoiceService.playSequence(Prompts.comeOn);
        });
    });
    screen.onDisable(() => {
        screen.stopAll();
        for (const item of live) item.node.remove();
        live = [];
        onPlate = slots.map(() => null);
        bites = 0;
        full = false;
        VoiceService.stopVoice();
    });

    return screen;
}
