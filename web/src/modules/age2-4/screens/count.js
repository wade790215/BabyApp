// 數數：畫面上排 1～5 個一樣的東西，點一個念一個數，那個東西就飛到小熊那裡；點完全部小熊說「全部數完了！」。
// 念的數帶量詞（2026-12-11）：「一隻、兩隻、三隻」，最後一個接卡名——「三隻狗狗！」（最後念到的數＝總共幾個）。
// 哪張卡用哪個量詞在 modules/age2-4/measures.js；英文、或那個量詞的聲音檔還沒做，就照舊只念數字。
// **只有吃的（水果）才飛進嘴裡、咔滋、說「好好吃」**；其他的（動物、車子…）是飛到小熊懷裡「噗」一聲收起來——
// 以前不管數什麼都吃掉說好好吃，連推土機也是（2026-12-11 使用者發現的）。
// 「點一下念一個數」是 2～3 歲最自然的數數方式；點過的飛走了，看得出「這個算過了」。點小熊可以再聽一次這是什麼。
// 2026-12-23：家的下面一顆長按的鈕換「數到 5」／「數到 10」（10 那一檔出 4～10 個、超過 5 個排兩排，給 3～4 歲；
//   設定頁的年齡開關也會設；預設到 5、不會自己變難）。**10 那一檔要等「六」到「十」的聲音檔做好才出現**，沒有就沒有鈕。
//   量詞不半途換：一輪開始時看最後那個數有沒有帶量詞的聲音，有就整輪帶、沒有就整輪只念數字。
// 對應 Unity 的 CountScreen ＋ Builder 的 CreateCountScreen。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, Prompts, UsageStats } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { countVoice } from '../measures.js';
import { readLevel, saveLevel, COUNT_MAX_KEY } from '../agelevels.js';
import { layoutCheck } from '../../../core/layoutcheck.js';

// 數到幾 → 一輪出幾個（min～max）。一排最多 PER_ROW 個，多的排第二排
const LEVELS = { 5: { max: 5, min: 1 }, 10: { max: 10, min: 4 } };
const DEFAULT_MAX = 5;
const PER_ROW = 5;
const LEVEL_BUTTON = { pos: [-100, -275], size: 124 };
const FIELD = [[0.06, 0.26], [0.94, 0.8]];
const FIELD_WITH_BUTTON = [[0.05, 0.26], [0.87, 0.8]];   // 有鈕的時候右邊讓出來
const C = ui.Colors;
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

    // 數到幾：按住換。鈕面一排五個點＝5、上下兩排＝10。沒有字
    const { button: levelButton } = ui.holdButton('LevelButton', screen, null, 0xFFFFFF, [1, 1], LEVEL_BUTTON.pos, LEVEL_BUTTON.size);
    const levelDots = ui.child('Dots', levelButton);
    ui.anchor(levelDots, [0.16, 0.30], [0.84, 0.70]);
    levelButton.onTriggered(() => cycleLevel());

    let maxCount = DEFAULT_MAX;
    let levels = [5];
    let pretendTen = false;   // 只給 ?debug 用：聲音檔還沒做也假裝 10 那一檔可以選（看版面）
    let withMeasure = false;  // 這一輪念的數帶不帶量詞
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
        const level = LEVELS[maxCount] || LEVELS[DEFAULT_MAX];
        total = rt.randomInt(level.min, level.max + 1);
        done = 0;
        busy = false;
        numberLabel.setText('');
        withMeasure = !!countVoice(total, card, deckId);

        // 一排排開，數量多就小一點；超過 PER_ROW 個排兩排（像十格框：上排滿了才排下排）
        const rows = Math.ceil(total / PER_ROW), perRow = Math.min(total, PER_ROW);
        const size = Math.min(field.h * (rows > 1 ? 0.44 : 0.8), field.w / (perRow + 0.6));
        const spacing = size * 1.12;

        for (let i = 0; i < total; i++) {
            const row = Math.floor(i / PER_ROW);
            const col = i - row * PER_ROW;
            // 下排靠左對齊上排（十格框的樣子）：每排都用上排的起點
            const startX = -(perRow - 1) * spacing * 0.5;
            const y = rows > 1 ? (row === 0 ? spacing * 0.55 : -spacing * 0.55) : 0;
            const { root: item } = ui.tile('Item', field, size, size, 0xFFFFFF);
            ui.place(item, [0.5, 0.5], [0.5, 0.5], [startX + spacing * col, y], [size, size]);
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

    /** 「三隻」；這一輪不帶量詞（英文、最後那個數的量詞還沒做）就只念「三」。 */
    function numberVoice(n) {
        return (withMeasure && countVoice(n, card, deckId)) || Prompts.number(n);
    }

    // ---------- 數到幾的鈕 ----------

    /** 現在可以選哪幾檔：10 那一檔要「十」的聲音檔在（六到九沒有的話念到那裡會安靜，所以看最後一個就好）。 */
    function availableLevels() {
        return (pretendTen || Prompts.number(10)) ? [5, 10] : [5];
    }

    function applyLevel() {
        levels = availableLevels();
        maxCount = readLevel(COUNT_MAX_KEY, levels, DEFAULT_MAX, 'int');
        const shown = levels.length > 1;
        levelButton.setActive(shown);
        const area = shown ? FIELD_WITH_BUTTON : FIELD;
        ui.anchor(field, area[0], area[1]);
        for (const node of levelDots.nodes.slice()) node.remove();
        const rows = maxCount > 5 ? 2 : 1, size = 0.15, gap = 0.0625;
        for (let r = 0; r < rows; r++) {
            for (let i = 0; i < 5; i++) {
                const dot = ui.circle('Dot', levelDots, C.Ink);
                const x = i * (size + gap), y = rows === 1 ? 0.5 - size * 0.9 : (r === 0 ? 0.56 : 0.08);
                ui.anchor(dot, [x, y], [x + size, y + size * 1.8]);
            }
        }
    }

    /** 換成另一檔（5 ↔ 10），記下來，馬上換題。不會自己換，只有按住那顆鈕才換。 */
    function cycleLevel() {
        VoiceService.playTap();
        if (levels.length < 2) return;
        maxCount = levels[(levels.indexOf(maxCount) + 1) % levels.length];
        saveLevel(COUNT_MAX_KEY, maxCount);
        applyLevel();
        busy = true;
        screen.stopAll();
        VoiceService.stopVoice();
        screen.start(startAfter(0.3));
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
        applyLevel();     // 每次進來重新讀（設定頁切了年齡不用重開）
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
        get max() { return maxCount; },
        get levels() { return levels.slice(); },
        get withMeasure() { return withMeasure; },
        get pretendTen() { return pretendTen; },
        set pretendTen(on) { pretendTen = !!on; applyLevel(); },
        tap(i) { onItemTapped(i); },
        next() { newRound(); },
        cycleLevel,
        itemCenter(i) { return items[i] ? toClient(items[i].toWorld(0, 0)) : null; },
        buttonCenter() { return toClient(levelButton.toWorld(0, 0)); },
        layout() {
            const named = [['home', home], ['bear', mascot], ['number', numberLabel]];
            if (levelButton.activeInHierarchy) named.push(['button', levelButton]);
            items.forEach((item, i) => { if (item.active) named.push(['item' + i, item]); });
            return layoutCheck(app, named, [['number', 'home']]);
        }
    };
    function toClient(global) {
        const r = app.pixi.canvas.getBoundingClientRect();
        return { x: Math.round(global.x + r.left), y: Math.round(global.y + r.top) };
    }

    return screen;
}
