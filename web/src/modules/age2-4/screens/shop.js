// 水果店（2026-12-15）：小熊是客人，說「我要兩顆蘋果，還有一根香蕉」；小孩把架上的水果一顆一顆拖（或點）進籃子。
// app.show('shop', 'fruit')；入口是首頁戶外「商店街」那一頁的水果店，家的長按回那裡。
//
// 使用者定的：用拖的、數量要對小熊才收、架上多放幾種、一張單子不一定只買一種。一樣只出一個或兩個。
// - 放進籃子的每一顆，小熊都數出來（「一顆、兩顆」）。
// - 小孩覺得夠了：點籃子、把籃子拖給小熊，或停手幾秒（COMMIT_IDLE）——小熊看籃子：
//     剛好＝「嗶嗶」、籃子給小熊、「謝謝你！」；少了＝籃子留著、小熊把單子再說一次（第二次起缺的自己飛進去）；
//     多了＝「好多喔！」、多的一顆一顆跳回架子上，再收。少給、多給都不是錯：沒有錯誤音，只是那一題不響答對的聲音。
// - 拿了單子上沒有的水果：它往籃子飛一小段就滑回架上，小熊把單子再說一次；過 HINT_DELAY 秒還沒放對，
//   要的那幾格才亮、小熊頭上冒出單子的圖（幾顆就幾張，已經在籃子裡的是實心的）。
// - 停手的時候籃子裡還不夠：小熊不會自己來收（那樣等於替他算成少給），只把單子再說一次、晚一點亮提示，一次就好不一直催。
// - 一輪幾張單子，做完小熊說掰掰、睡著，等人點一下才有下一輪。是收尾不是關卡：沒有數字、什麼都不存。
// 東西、台詞都在 modules/age2-4/shopdata.js；這支裡沒有任何一種水果、一句話的名字。有題目的畫面：不列在這一組 index.js 的 freePlay.zones。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { AppSettings, prefs } from '../../../core/settings.js';
import { readLevel } from '../agelevels.js';
import { VoiceService } from '../../../core/audio.js';
import { Prompts } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { RoutineRig } from '../routinerig.js';
import { countVoice } from '../measures.js';
import { ShopStalls, ShopLevels, SHOP_KINDS_KEY, SHOP_DEFAULT_KINDS, shopCards } from '../shopdata.js';

// 等使用者和小孩看過再調的都在這裡
const ASK_FIRST = true;           // 小熊念完單子才收水果；念的時候點了只會晃一下
const COMMIT_IDLE = 3;            // 籃子裡有東西、小熊講完之後停手這麼久：夠了（或多了）＝「給好了」，小熊看籃子；還不夠＝小熊把單子再說一次（只說一次）
const HELP_AFTER_MISSES = 2;      // 同一張單子拿錯、少給幾次之後，缺的自己飛進去
const HINT_DELAY = 3;             // 小熊把單子再說一次之後，再等這麼久還沒放對才亮
const WAIT_FOR_TAP = true;        // 一輪做完小熊睡著，等人點一下才有下一輪
const FLY_SECONDS = 0.45;         // 點一下：飛進籃子要幾秒
const DROP_SECONDS = 0.16;        // 拖到籃子上放手：很快收下
const RETURN_SECONDS = 0.3;       // 滑回架上
const NUDGE = 0.5;                // 拿了單子上沒有的：先往籃子飛這麼遠（比例）再滑回來
const HELP_FLY_SECONDS = 0.6;     // 小熊幫忙的那一趟，慢一點看得清楚
const BACK_STAGGER = 0.35;        // 多的跳回架上，一顆接一顆隔多久
const RESULT_HOLD = 0.9;          // 一張單子做完那句至少停這麼久
const ROUND_END_HOLD = 2.2;
const POP_STAGGER = 0.05;
const TAP_SLOP = 40;              // 拖不到這麼遠（版面單位）就放手，算點一下
const BASKET_MAX = 6;             // 籃子最多裝幾顆（再放就滑回去）
const GLOW = 0xFFE8A3;
const BG_SIZE = 2048;
const VEIL_WAIT = 3;              // 從首頁拉近進來：背景圖最多等幾秒才掀幕
const MIN_HIT = 150;

// 一格裡的水果放哪（格子的比例，左下是 0,0）、多大（格子的寬、高各幾成，取小的）
const CRATE_SPOTS = [[0.27, 0.40], [0.73, 0.40], [0.5, 0.66]];
const FRUIT_SIZE = [0.46, 0.62];
// 籃子（跟分類那個同一張圖）：籃口、放進去的水果站哪（圖的比例；下半截被籃身蓋住）、多大
const BASKET = {
    side: 0.92,                               // 籃子的邊長是小木台寬的幾倍
    sink: 0.14,                               // 往下沉進小木台多少（籃子邊長的比例；圖的最下面是留白）
    mouth: [0.5, 0.64],
    held: [[0.29, 0.64], [0.50, 0.64], [0.71, 0.64], [0.39, 0.80], [0.61, 0.80], [0.50, 0.94]],
    heldSize: 0.34
};
// 小熊頭上那張單子（場景的比例）
const BUBBLE = [[0.375, 0.725], [0.555, 0.95]];
// 單子有三種的時候（2026-12-23）改成橫著三欄，泡泡往兩邊放寬一點
const BUBBLE_TALL = [[0.345, 0.70], [0.585, 0.97]];
const KINDS_BUTTON = { pos: [-100, -275], size: 124 };
// 位置表不見的時候（不該發生）：同樣的格式，淡色背景上幾塊圓角方塊
const FALLBACK = {
    bg: null, bear: [0.135, 0.06, 0.535, 0.771],
    slots: [[0.6355, 0.5074], [0.7708, 0.5074], [0.6355, 0.3362], [0.7708, 0.3362], [0.6355, 0.1649], [0.7708, 0.1649]]
        .map(([u, v]) => ({ u, v, w: 0.1213, h: 0.1546 })).concat([{ u: 0.4956, v: 0.0278, w: 0.1494, h: 0.0556 }])
};

const C = ui.Colors;

export function create(parent, app) {
    const screen = ui.screen('ShopScreen', parent);

    // 建立順序就是疊放順序：背景 → 每一格（光圈）→ 小熊 → 籃子 → 單子 → Field（水果）→ 鈕
    const stage = ui.stretch(ui.child('Stage', screen));
    const room = ui.child('Room', stage);
    const bg = ui.stretch(ui.image('Bg', room, null, { maxSize: BG_SIZE }));
    const bgSides = ui.mirroredSides(bg);     // 比 16:9 寬的螢幕（手機）兩邊接鏡像
    const crateLayer = ui.stretch(ui.child('Crates', room));
    // 小熊是收東西的人，不能拖
    const mascot = createMascot(room, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
    mascot.onTapped(() => { if (resting) wake(); else repeat(); });

    const basketSpot = ui.child('BasketSpot', room);            // 一條線：小木台的上緣；籃子站在它上面
    const basket = ui.child('Basket', basketSpot);
    ui.size(basket, 100, 100);
    ui.addPulse(basket);
    const basketBack = ui.stretch(ui.image('Back', basket, null, { maxSize: 512 }));
    const basketInside = ui.stretch(ui.child('Inside', basket));
    const basketFront = ui.stretch(ui.image('Front', basket, null, { maxSize: 512 }));

    const bubble = ui.rounded('Bubble', room, 0xFFFFFF);
    ui.anchor(bubble, BUBBLE[0], BUBBLE[1]);
    const bubbleTail = ui.circle('Tail', bubble, 0xFFFFFF);
    ui.anchor(bubbleTail, [-0.02, -0.16], [0.12, 0.0]);
    const bubbleRows = ui.child('Rows', bubble);
    ui.anchor(bubbleRows, [0.06, 0.08], [0.94, 0.92]);
    bubble.setActive(false);

    const field = ui.stretch(ui.child('Field', room));

    // 一輪做完、小熊睡著的時候才開：點哪裡都是把小熊叫起來（家和鈕在它前面，照常能按）
    const restArea = ui.dismissArea(screen);
    restArea.setActive(false);
    restArea.onTap(() => wake());

    // 一次最多買幾種：鈕上幾個點（沒有字），要按住才換
    const { button: kindsButton } = ui.holdButton('KindsButton', screen, null, 0xFFFFFF, [1, 1], KINDS_BUTTON.pos, KINDS_BUTTON.size);
    const dots = ui.child('Dots', kindsButton);
    ui.anchor(dots, [0.26, 0.26], [0.74, 0.74]);
    kindsButton.onTriggered(() => cycleKinds());

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());

    let stallId = null, stall = null;
    let rig = null;              // 這間店的位置表（沒有就是 FALLBACK）
    let roomLoading = null;
    let bgWanted = false;        // 背景那張圖現在有沒有掛著（離開畫面會放掉）
    let crates = [];             // 每一格：{ node, halo, pad, card, deckId, fruits: [] }
    let kinds = SHOP_DEFAULT_KINDS;
    let round = [];              // 這一輪的每一張單子：{ lines: [{ card, deckId, n }] }
    let shelf = [];              // 這一輪架上每一格放哪張卡：[{ card, deckId }]
    let taskIndex = 0;
    let want = null;             // 現在這一張單子
    let bag = [];                // 籃子裡的：{ card, crate, node }
    let lastWanted = [];
    let misses = 0, assisted = false;
    let hinted = false;          // 要的那幾格正亮著
    let nudged = false;          // 停手、籃子裡還不夠的時候小熊提醒過了（再放一顆進去才會再提醒）
    let hintWait = null, idle = null, asker = null;
    let resting = false;
    let phase = 'intro';
    let busy = false;
    let dragging = null;         // 手上拖著的那一顆
    let basketHeld = false;      // 籃子正被手指抓著
    let lastScript = [], lastLine = [], lastCorrectSfx = null;
    let pendingId = null;

    const over = (node, global, pad = 0) => {
        const p = node.fromWorld(global), r = node.rect;
        return p.x >= r.xMin - pad && p.x <= r.xMax + pad && p.y >= r.yMin - pad && p.y <= r.yMax + pad;
    };

    // ---------- 版面：照螢幕的高放滿（跟照顧小熊同一種鋪法） ----------

    let rehome = false;
    function fitRoom() {
        const k = stage._h / 900;
        room.anchorMin.x = room.anchorMin.y = room.anchorMax.x = room.anchorMax.y = 0.5;
        room.pivotUV.x = room.pivotUV.y = 0.5;
        room.anchoredPosition.x = room.anchoredPosition.y = 0;
        room.sizeDelta.x = 1600 * k;
        room.sizeDelta.y = 900 * k;
        bgSides.fit(1600 * k, stage._w);
    }
    stage.layoutFn = () => { fitRoom(); rehome = true; };

    const basketSide = () => basketSpot.w * BASKET.side;
    const basketHome = () => ({ x: 0, y: basketSide() * (0.5 - BASKET.sink) });
    screen.onUpdate(() => {
        const side = basketSide();
        if (Math.abs(basket.w - side) > 0.5) {
            basket.setSizeDelta(side, side);
            if (!basket.moving) { const at = basketHome(); basket.setPos(at.x, at.y); }
        }
        if (!rehome) return;
        rehome = false;
        // 畫面大小變了：還在架上的水果搬到新的位置
        for (const crate of crates) for (const fruit of crate.fruits) if (fruit.at === 'crate') fruit.settle();
    });

    const span = r => [[r.u - r.w / 2, r.v], [r.u + r.w / 2, r.v + r.h]];

    /** 背景那張大圖：離開畫面的時候放掉了，每次進來重新載、載好才淡進來。 */
    function loadBg() {
        bgWanted = true;
        bg.stopAll();
        bg.alpha = rig.bg ? 0 : 1;
        const loading = bgSides.set(rig.bg ? assets.art('routines', rig.bg) : null, BG_SIZE);
        roomLoading = rig.bg ? loading : null;
        if (!rig.bg) return;
        bg.start(function* () {
            yield loading;
            let t = 0;
            while (t < 0.2) { t += rt.time.dt; bg.alpha = rt.clamp01(t / 0.2); yield; }
            bg.alpha = 1;
        });
    }

    /** 鋪這間店：背景、小熊站哪、架子的每一格、籃子放哪。 */
    function setRoom(id) {
        stallId = ShopStalls[id] ? id : Object.keys(ShopStalls)[0];
        stall = ShopStalls[stallId];
        const table = (RoutineRig.shop || {})[stallId];
        rig = table && table.slots && table.slots.length > stall.crates ? table : FALLBACK;
        loadBg();
        bg.setRaycast(true);
        ui.anchor(mascot, [rig.bear[0], rig.bear[1]], [rig.bear[2], rig.bear[3]]);
        for (const node of crateLayer.nodes.slice()) node.remove();
        crates = [];
        for (let i = 0; i < stall.crates; i++) {
            const s = rig.slots[i], r = span(s);
            // 格子比 MIN_HIT 矮的話，上下各補一點（點得到的範圍）
            const pad = Math.max(0, (MIN_HIT / 900 - s.h) / 2);
            const node = ui.child('Crate' + i, crateLayer);
            ui.anchor(node, [r[0][0], r[0][1] - pad], [r[1][0], r[1][1] + pad]);
            if (!rig.bg) ui.stretch(ui.rounded('Tray', node, C.Sand));
            const halo = ui.rounded('Halo', node, GLOW, 0.9);
            ui.anchor(halo, [-0.03, 0], [1.03, 1]);
            halo.setActive(false);
            const crate = { index: i, node, halo, card: null, deckId: null, fruits: [] };
            hookCrate(crate);
            crates.push(crate);
        }
        const step = rig.slots[stall.crates], top = step.v + step.h * 0.7;
        ui.anchor(basketSpot, [step.u - step.w / 2, top], [step.u + step.w / 2, top]);
        basketBack.setImage(assets.art('ui', stall.basket[0]), 512);
        basketFront.setImage(assets.art('ui', stall.basket[1]), 512);
        fitRoom();
        room.setSizeDelta(room.sizeDelta.x, room.sizeDelta.y);   // 叫版面重排一次
    }

    // ---------- 念 ----------

    /** 念一串：每一段是 { key: 名字（給檢查看的）, path: 聲音檔 }；沒有檔的那一段自己跳過。 */
    function say(parts) {
        lastScript = parts.map(part => part.key);
        lastLine = parts.map(part => part.path).filter(Boolean);
        VoiceService.playSequence(lastLine);
    }
    const named = key => ({ key, path: Prompts.named(key) });
    const lineOf = keys => (keys || []).map(named);

    /** 一段台詞（資料的 token）換成 { key, path }。 */
    function part(token, line) {
        if (token === '{item}') return { key: line.card.id, path: line.card.localizedVoice };
        if (token === '{count}') return { key: 'count:' + line.n, path: countVoice(line.n, line.card, line.deckId) || Prompts.number(line.n) };
        if (token === '{number}') return { key: 'number:' + line.n, path: Prompts.number(line.n) };
        return named(token.split('{n}').join(line.n));
    }

    const askForms = () => (AppSettings.isEnglish ? stall.ask.en : stall.ask.zh);

    /** 整張單子怎麼說。 */
    function askLine() {
        if (!want) return [];
        const forms = askForms(), out = lineOf(forms.open);
        want.lines.forEach((line, i) => {
            if (i > 0) out.push(...lineOf(forms.join));
            let form = forms.item;
            // 最後一種有自己的說法（英文的「Two, please!」），那個檔還沒做就用一般的
            if (i === want.lines.length - 1 && forms.last) {
                const tried = forms.last.map(token => part(token, line));
                if (tried.every(p => p.path)) form = forms.last;
            }
            out.push(...form.map(token => part(token, line)));
        });
        return out;
    }

    /** 聽不到「要幾個」的時候（中文的量詞或「我要」還沒有聲音檔）：單子的圖一出題就亮著，不然沒有任何線索。 */
    function numbersUnheard() {
        if (!want || AppSettings.isEnglish) return false;
        return want.lines.some(line => !countVoice(line.n, line.card, line.deckId));
    }

    function* ask(line) {
        phase = 'asking';
        busy = false;
        say(line);
        yield* VoiceService.waitForSpeech(0);
        if (phase === 'asking') phase = 'waiting';
        asker = null;
        if (bag.length && !nudged) armIdle();
    }
    function startAsking(line) {
        if (asker) screen.stop(asker);
        asker = screen.start(ask(line));
    }

    /** 點小熊：單子再說一次。 */
    function repeat() {
        if (!want) return;
        if (phase !== 'asking' && (phase !== 'waiting' || busy)) return;
        cancelIdle();
        mascot.react(Pose.Think, 1.2);
        startAsking(askLine());
    }

    // ---------- 位置 ----------

    const fruitSide = crate => Math.min(crate.node.w * FRUIT_SIZE[0], (crate.node.h - 2 * padOf(crate)) * FRUIT_SIZE[1]);
    const padOf = crate => Math.max(0, (crate.node.h - rig.slots[crate.index].h * room.h) / 2);
    /** 那一格第 n 個位置在 Field 裡的哪裡。 */
    function crateSpot(crate, n) {
        const [u, v] = CRATE_SPOTS[n % CRATE_SPOTS.length], pad = padOf(crate), h = crate.node.h - 2 * pad;
        return ui.convert(crate.node, (u - 0.5) * crate.node.w, (v - 0.5) * h, field);
    }
    const basketMouth = () => ui.convert(basket, (BASKET.mouth[0] - 0.5) * basket.w, (BASKET.mouth[1] - 0.5) * basket.h, field);
    function bearPoint(name, to) {
        const p = mascot.point(name);
        return ui.convert(mascot, p.x, p.y, to);
    }

    // ---------- 一顆水果 ----------

    function createFruit(crate, n) {
        const side = fruitSide(crate), at = crateSpot(crate, n);
        const node = ui.image('Fruit', field, crate.card.image, { preserveAspect: true, maxSize: 256 });
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [at.x, at.y], [side, side]);
        const fruit = { node, card: crate.card, crate, spot: n, at: 'crate', side };
        let anim = null;
        const stop = () => { if (anim) node.stop(anim); anim = null; };
        fruit.stop = stop;
        /** 直接放回架上自己的位置（畫面大小變了也叫這個）。 */
        fruit.settle = () => {
            stop();
            const to = crateSpot(crate, n), s = fruitSide(crate);
            fruit.side = s;
            node.setSizeDelta(s, s);
            node.setPos(to.x, to.y);
            node.setScale(1);
            node.setRot(0);
        };
        fruit.popIn = delay => {
            stop();
            node.setScale(0);
            anim = node.start(function* () {
                if (delay > 0) yield delay;
                const seconds = 0.26, c1 = 1.70158, c3 = c1 + 1;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / seconds) - 1;
                    node.setScale(1 + c3 * p * p * p + c1 * p * p);
                    yield;
                }
                node.setScale(1);
                anim = null;
            });
        };
        fruit.returnHome = (seconds = RETURN_SECONDS) => {
            stop();
            fruit.at = 'crate';
            anim = node.start(function* () {
                yield* glide(node, () => crateSpot(crate, n), seconds, { scale: 1, turn: 0 });
                anim = null;
            });
        };
        fruit.wiggle = () => {
            stop();
            anim = node.start(function* () {
                const seconds = 0.4;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / seconds);
                    node.setRot(Math.sin(p * Math.PI * 3) * 7 * (1 - p));
                    yield;
                }
                fruit.settle();
            });
        };
        fruit.bounce = () => {
            stop();
            anim = node.start(function* () {
                const seconds = 0.9;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    node.setScale(1 + 0.1 * Math.abs(Math.sin(rt.clamp01(t / seconds) * Math.PI * 2)));
                    yield;
                }
                node.setScale(1);
                anim = null;
            });
        };
        return fruit;
    }

    /** 這一格還在架上、最上面的那一顆（沒有了回 null）。 */
    const topOf = crate => {
        for (let i = crate.fruits.length - 1; i >= 0; i--) if (crate.fruits[i].at === 'crate') return crate.fruits[i];
        return null;
    };

    /** 整格都是抓得到的範圍：手指按在格子上，拖起來的是那一格最上面那一顆。 */
    function hookCrate(crate) {
        let fruit = null, grab = { x: 0, y: 0 }, start = { x: 0, y: 0 };
        ui.draggable(crate.node, {
            onDown() {
                const top = topOf(crate);
                if (top && canTake()) { top.stop(); top.node.setScale(1.08); }     // 手指一碰就有反應
            },
            onTap() { onCrateTapped(crate); },
            onCancel() { const top = topOf(crate); if (top) top.settle(); },
            onBegin(e) {
                // 另一隻手已經拖著一顆了：這一隻手不再拖第二顆（兩隻手一起上的時候，免得先放手的那一顆沒人管）
                if (dragging) { fruit = null; const top = topOf(crate); if (top) top.wiggle(); return; }
                fruit = canTake() ? topOf(crate) : null;
                if (!fruit) { onCrateTapped(crate); return; }
                cancelIdle();
                fruit.stop();
                fruit.at = 'drag';
                dragging = fruit;
                fruit.node.toFront();
                const local = field.fromWorld(e.global);
                start = { x: local.x, y: local.y };
                // 手指可能按在格子的空白處：水果直接跳到手指下面（稍微往上，才不會被手指蓋住）
                grab = { x: 0, y: fruit.side * 0.25 };
                fruit.node.setPos(local.x + grab.x, local.y + grab.y);
                fruit.node.setScale(1.15);
            },
            onDrag(e) {
                if (!fruit || dragging !== fruit) return;
                const local = field.fromWorld(e.global);
                fruit.node.setPos(local.x + grab.x, local.y + grab.y);
            },
            onEnd(e) {
                const mine = fruit;
                fruit = null;
                if (!mine || dragging !== mine) return;
                dragging = null;
                if (e && e.cancelled) { mine.at = 'crate'; mine.settle(); return; }
                const local = field.fromWorld(e.global);
                const moved = Math.hypot(local.x - start.x, local.y - start.y);
                // 手抖造成的小拖曳一律當成點一下
                if (moved < TAP_SLOP) { mine.at = 'crate'; mine.settle(); onCrateTapped(crate); return; }
                if (canTake() && (over(basket, e.global, basket.w * 0.15) || over(mascot, e.global))) screen.start(give(mine, true));
                else { mine.returnHome(); if (bag.length && phase === 'waiting') armIdle(); }   // 放在空白處：滑回去，不算
            }
        });
    }

    /** 把一個 Node 從現在的地方移到 target()（每一幀重問）。options：scale、turn、arc（中途往上拋多高）。 */
    function* glide(node, target, seconds, options = {}) {
        const fromX = node.posX, fromY = node.posY, fromScale = node.scaleX, fromRot = node.rot || 0;
        const toScale = options.scale === undefined ? fromScale : options.scale;
        const toRot = options.turn === undefined ? fromRot : options.turn;
        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const p = rt.clamp01(t / seconds), eased = 1 - Math.pow(1 - p, 3), to = target();
            node.setPos(rt.lerp(fromX, to.x, eased), rt.lerp(fromY, to.y, eased) + Math.sin(p * Math.PI) * (options.arc || 0));
            node.setScale(rt.lerp(fromScale, toScale, eased));
            node.setRot(rt.lerp(fromRot, toRot, eased));
            yield;
        }
        const to = target();
        node.setPos(to.x, to.y);
        node.setScale(toScale);
        node.setRot(toRot);
    }

    // ---------- 籃子 ----------

    const countIn = card => bag.filter(entry => entry.card === card).length;

    /** 籃子裡第 n 個位置放一張小圖。 */
    function addToBasket(fruit) {
        const [u, v] = BASKET.held[Math.min(bag.length, BASKET.held.length - 1)], s = BASKET.heldSize / 2;
        const node = ui.image('Held', basketInside, fruit.card.image, { preserveAspect: true, maxSize: 256 });
        ui.anchor(node, [u - s, v - s], [u + s, v + s]);
        bag.push({ card: fruit.card, crate: fruit.crate, spot: fruit.spot, node });
    }

    function* flyToBasket(fruit, seconds) {
        fruit.stop();
        fruit.at = 'fly';
        fruit.node.toFront();
        yield* glide(fruit.node, basketMouth, seconds, { scale: basket.w * BASKET.heldSize / fruit.side, turn: 0, arc: seconds > 0.3 ? fruit.side * 0.6 : 0 });
        fruit.at = 'bag';
        fruit.node.setActive(false);
        addToBasket(fruit);
        basket.pulse.play();
        VoiceService.playEffect('bloop', 1.25);
        refreshBubble();
    }

    /** 籃子裡最後一顆 card 跳回架上原本的位置。 */
    function* hopBack(entry) {
        const i = bag.indexOf(entry);
        if (i < 0) return;
        bag.splice(i, 1);
        const fruit = entry.crate.fruits[entry.spot];
        const from = ui.convert(entry.node, 0, 0, field);
        entry.node.remove();
        fruit.node.setActive(true);
        fruit.node.toFront();
        fruit.node.setPos(from.x, from.y);
        fruit.node.setScale(basket.w * BASKET.heldSize / fruit.side);
        VoiceService.playEffect('bloop', 0.9);
        yield* glide(fruit.node, () => crateSpot(fruit.crate, fruit.spot), 0.42, { scale: 1, turn: 0, arc: fruit.side * 0.8 });
        fruit.at = 'crate';
        refreshBubble();
    }

    function resetBasket() {
        for (const node of basketInside.nodes.slice()) node.remove();
        bag = [];
        basket.stopAll();
        basket.moving = false;
        basket.alpha = 1;
        basket.setRot(0);
        const at = basketHome();
        basket.setPos(at.x, at.y);
        basket.setScale(1);
    }

    // 籃子：點一下、或拖到小熊身上放手＝給好了
    (function hookBasket() {
        let grab = { x: 0, y: 0 }, start = { x: 0, y: 0 };
        ui.draggable(basket, {
            onTap() { commit(); },
            onBegin(e) {
                basketHeld = canTake() && bag.length > 0 && !dragging;
                if (!basketHeld) { commit(); return; }
                cancelIdle();
                basket.stopAll();
                basket.moving = true;
                const local = basketSpot.fromWorld(e.global);
                start = { x: local.x, y: local.y };
                grab = { x: basket.posX - local.x, y: basket.posY - local.y };
                basket.setScale(1.06);
            },
            onDrag(e) {
                if (!basketHeld) return;
                const local = basketSpot.fromWorld(e.global);
                basket.setPos(local.x + grab.x, local.y + grab.y);
            },
            onEnd(e) {
                if (!basketHeld) return;
                basketHeld = false;
                const local = basketSpot.fromWorld(e.global);
                const moved = Math.hypot(local.x - start.x, local.y - start.y);
                const given = !(e && e.cancelled) && (moved < TAP_SLOP || over(mascot, e.global));
                if (given && canTake()) { screen.start(checkout()); return; }
                basket.start(function* () {
                    yield* glide(basket, basketHome, RETURN_SECONDS, { scale: 1, turn: 0 });
                    basket.moving = false;
                });
                if (bag.length && phase === 'waiting') armIdle();
            }
        });
    })();

    // ---------- 單子的圖（小熊頭上） ----------

    /** 每一種一排：要幾顆就幾張，已經在籃子裡的是實心的，還沒放的淡淡的。 */
    function refreshBubble() {
        for (const node of bubbleRows.nodes.slice()) node.remove();
        if (!want) return;
        const rows = want.lines.length;
        const area = rows >= 3 ? BUBBLE_TALL : BUBBLE;
        ui.anchor(bubble, area[0], area[1]);
        if (rows >= 3) {
            // 三種排三排太扁（每張只剩一點點大）：改成橫著三欄，每一欄由上往下放那一種要幾顆
            const most = Math.max(...want.lines.map(line => line.n));
            want.lines.forEach((line, c) => {
                const have = countIn(line.card), left = c / rows, right = (c + 1) / rows, cell = 1 / Math.max(2, most);
                const top0 = 0.5 + cell * line.n / 2;
                for (let i = 0; i < line.n; i++) {
                    const node = ui.image('Pic', bubbleRows, line.card.image, { preserveAspect: true, maxSize: 256 });
                    const top = top0 - cell * i, bottom = top - cell;
                    ui.anchor(node, [left + 0.03, bottom + cell * 0.06], [right - 0.03, top - cell * 0.06]);
                    node.alpha = i < have ? 1 : 0.4;
                }
            });
            return;
        }
        want.lines.forEach((line, r) => {
            const have = countIn(line.card), top = 1 - r / rows, bottom = 1 - (r + 1) / rows;
            const h = (top - bottom) * 0.86, w = Math.min(0.6, 0.92 / line.n), left = 0.5 - w * line.n / 2;
            for (let i = 0; i < line.n; i++) {
                const node = ui.image('Pic', bubbleRows, line.card.image, { preserveAspect: true, maxSize: 256 });
                ui.anchor(node, [left + w * i + w * 0.06, bottom + (top - bottom - h) / 2], [left + w * (i + 1) - w * 0.06, top - (top - bottom - h) / 2]);
                node.alpha = i < have ? 1 : 0.4;
            }
        });
    }
    function showBubble(on) {
        if (on) refreshBubble();
        bubble.setActive(!!on);
    }

    // ---------- 提示：晚一點才亮 ----------

    function cancelHintWait() {
        if (hintWait) screen.stop(hintWait);
        hintWait = null;
    }
    function cancelIdle() {
        if (idle) screen.stop(idle);
        idle = null;
    }
    /** 還缺的那幾種（籃子裡的不到單子要的）。 */
    const shortLines = () => (want ? want.lines.filter(line => countIn(line.card) < line.n) : []);
    const crateOf = card => crates.find(crate => crate.card === card) || null;

    function setHint(on) {
        hinted = !!on;
        const lit = on ? shortLines().map(line => crateOf(line.card)) : [];
        for (const crate of crates) {
            const now = lit.indexOf(crate) >= 0;
            crate.halo.setActive(now);
            const top = now ? topOf(crate) : null;
            if (top) top.bounce();
        }
    }
    /** 小熊把單子講完，再過 HINT_DELAY 秒還沒放對：要的那幾格亮起來、單子的圖冒出來。亮了這一題就算靠過提示。 */
    function hintLater() {
        cancelHintWait();
        hintWait = screen.start(function* () {
            yield* VoiceService.waitForSpeech(0);
            yield HINT_DELAY;
            hintWait = null;
            if (phase !== 'waiting' || busy || !shortLines().length) return;
            assisted = true;
            setHint(true);
            showBubble(true);
        });
    }
    /** 籃子裡有東西、小熊講完之後停手 COMMIT_IDLE 秒：夠了就是給好了；還不夠，小熊把單子再說一次（不算少給、只提醒一次）。 */
    function armIdle() {
        cancelIdle();
        idle = screen.start(function* () {
            yield* VoiceService.waitForSpeech(0);
            yield COMMIT_IDLE;
            idle = null;
            // 手上還拖著水果、或籃子正被抓著：先不看籃子（放手的時候會再開始等）
            if (phase !== 'waiting' || busy || dragging || basketHeld || !bag.length) return;
            if (!shortLines().length) { screen.start(checkout()); return; }
            if (nudged || hinted || hintWait) return;      // 提示已經在等著亮了：交給它，不要再提醒一次把它往後推
            nudged = true;
            mascot.react(Pose.Think, 1.2);
            startAsking(askLine());
            hintLater();
        });
    }

    // ---------- 給 ----------

    const canTake = () => !busy && (phase === 'waiting' || (!ASK_FIRST && phase === 'asking'));

    function onCrateTapped(crate) {
        const top = topOf(crate);
        if (!canTake()) {                 // 小熊還在念、或正在忙：有反應，但不收
            if (top) top.wiggle();
            return;
        }
        if (!top) { VoiceService.playTap(); return; }     // 這一格拿完了
        screen.start(give(top, false));
    }

    /** 一顆水果要進籃子（點的，或拖到籃子／小熊身上放手的）。 */
    function* give(fruit, dropped) {
        busy = true;
        cancelIdle();
        cancelHintWait();
        const line = want.lines.find(l => l.card === fruit.card);
        if (!line || bag.length >= BASKET_MAX) {
            // 單子上沒有這一種（或籃子滿了）：往籃子飛一小段就滑回去。不是錯：沒有錯誤音，小熊把單子再說一次
            fruit.stop();
            fruit.at = 'fly';
            fruit.node.toFront();
            if (!dropped) {
                const from = { x: fruit.node.posX, y: fruit.node.posY };
                yield* glide(fruit.node, () => { const to = basketMouth(); return { x: rt.lerp(from.x, to.x, NUDGE), y: rt.lerp(from.y, to.y, NUDGE) }; }, FLY_SECONDS * 0.7);
            }
            yield* glide(fruit.node, () => crateSpot(fruit.crate, fruit.spot), RETURN_SECONDS, { scale: 1, turn: 0 });
            fruit.at = 'crate';
            if (line) { busy = false; if (bag.length) armIdle(); return; }      // 籃子滿了：就這樣，等小熊看籃子
            misses++;
            mascot.react(Pose.Think, 1.2);
            startAsking(askLine());
            hintLater();
            return;
        }
        setHint(false);
        nudged = false;
        yield* flyToBasket(fruit, dropped ? DROP_SECONDS : FLY_SECONDS);
        // 小熊數出來：這一種的第幾顆
        const k = countIn(fruit.card);
        say([part(AppSettings.isEnglish ? '{number}' : '{count}', { card: fruit.card, deckId: fruit.crate.deckId, n: k })]);
        mascot.react(Pose.Happy, 0.7, false);
        busy = false;
        phase = 'waiting';
        armIdle();
    }

    /** 點籃子。 */
    function commit() {
        if (!canTake() || dragging) { basket.pulse.play(); return false; }     // 另一隻手還拖著水果：等它放下
        if (!bag.length) { basket.pulse.play(); VoiceService.playTap(); return false; }
        screen.start(checkout());
        return true;
    }

    const taskKey = () => taskIndex + ':' + (want ? want.lines.map(line => line.card.id + '×' + line.n).join('+') : '');

    /** 小熊看籃子：數量對了才收。 */
    function* checkout() {
        if (busy || phase !== 'waiting' || !bag.length || dragging) return;
        busy = true;
        phase = 'checkout';
        cancelIdle();
        cancelHintWait();
        setHint(false);
        if (!basket.moving) basket.pulse.play();

        let short = shortLines();
        if (short.length) {
            // 少了：籃子留著，小熊把單子再說一次；第二次起缺的自己飛進去
            misses++;
            if (misses < HELP_AFTER_MISSES) {
                if (basket.moving) { yield* glide(basket, basketHome, RETURN_SECONDS, { scale: 1, turn: 0 }); basket.moving = false; }
                mascot.react(Pose.Think, 1.2);
                startAsking(askLine());
                hintLater();
                return;
            }
            if (basket.moving) { yield* glide(basket, basketHome, RETURN_SECONDS, { scale: 1, turn: 0 }); basket.moving = false; }
            phase = 'helping';
            assisted = true;
            showBubble(true);
            for (const line of short) {
                while (countIn(line.card) < line.n) {
                    const crate = crateOf(line.card), top = crate ? topOf(crate) : null;
                    if (!top) break;
                    yield* flyToBasket(top, HELP_FLY_SECONDS);
                    say([part(AppSettings.isEnglish ? '{number}' : '{count}', { card: line.card, deckId: line.deckId, n: countIn(line.card) })]);
                    yield* VoiceService.waitForSpeech(0.15);
                }
            }
            misses = 0;
            phase = 'checkout';
        }

        // 多了：「好多喔！」，多的一顆一顆跳回架上
        const extras = [];
        for (const line of want.lines) {
            const mine = bag.filter(entry => entry.card === line.card);
            for (let i = mine.length - 1; i >= line.n; i--) extras.push(mine[i]);
        }
        if (extras.length) {
            assisted = true;
            if (basket.moving) { yield* glide(basket, basketHome, RETURN_SECONDS, { scale: 1, turn: 0 }); basket.moving = false; }
            mascot.react(Pose.Surprised, 1.4, false);
            say(lineOf(stall.many));
            showBubble(true);
            for (const entry of extras) {
                screen.start(hopBack(entry));
                yield BACK_STAGGER;
            }
            yield 0.3;
            yield* VoiceService.waitForSpeech(0.2);
        }

        // 嗶嗶：籃子交給小熊
        VoiceService.playEffect('tap', 2.4);
        screen.start(function* () { yield 0.14; VoiceService.playEffect('tap', 2.4); });
        basket.moving = true;
        basket.stopAll();
        yield* glide(basket, () => bearPoint('belly', basketSpot), 0.5, { scale: 0.62, turn: 0, arc: basket.w * 0.25 });
        if (!assisted) {
            VoiceService.playCorrect();
            lastCorrectSfx = taskKey();
            mascot.react(Pose.Happy, 1.6, true);
        } else {
            mascot.react(Pose.Happy, 1.2, false);
        }
        say(lineOf(stall.thanks));
        {
            let t = 0;
            while (t < 0.3) { t += rt.time.dt; basket.alpha = 1 - rt.clamp01(t / 0.3); basket.setScale(0.62 * (1 - 0.4 * rt.clamp01(t / 0.3))); yield; }
        }
        showBubble(false);
        phase = 'taskDone';
        yield RESULT_HOLD;
        yield* VoiceService.waitForSpeech(0.4);
        taskIndex++;
        if (taskIndex >= round.length) yield* roundEnd();
        else yield* deal();
    }

    // ---------- 出題 ----------

    /** 排一輪：架上放哪幾種（一輪不換）、每一張單子要哪幾種各幾個。 */
    function buildRound() {
        const cards = shopCards(stallId);
        const plan = stall.orders[kinds] || stall.orders[SHOP_DEFAULT_KINDS] || [];
        round = [];
        shelf = [];
        if (cards.length === 0 || plan.length === 0) return;
        // 上一輪要過的盡量先上架，這一輪的單子才有新的可以挑
        const fresh = rt.shuffle(cards.filter(c => lastWanted.indexOf(c.card.id) < 0));
        const old = rt.shuffle(cards.filter(c => lastWanted.indexOf(c.card.id) >= 0));
        shelf = rt.shuffle(fresh.concat(old).slice(0, stall.crates));
        let before = [];
        for (const counts of plan) {
            const ns = rt.shuffle(counts.slice(0, shelf.length));
            // 不跟上一張單子要同一種（架上的種類不夠才重複）
            const open = rt.shuffle(shelf.filter(c => before.indexOf(c.card.id) < 0));
            const pool = open.length >= ns.length ? open : rt.shuffle(shelf.slice());
            const lines = ns.map((n, i) => ({ card: pool[i].card, deckId: pool[i].deckId, n: Math.min(n, stall.stock) }));
            before = lines.map(line => line.card.id);
            round.push({ lines });
        }
        lastWanted = [];
        for (const task of round) for (const line of task.lines) if (lastWanted.indexOf(line.card.id) < 0) lastWanted.push(line.card.id);
    }

    /** 架上補滿（每一格 stock 顆）。all＝整個重放（新的一輪）。 */
    function stock(all) {
        let n = 0;
        crates.forEach((crate, i) => {
            const entry = shelf[i] || null;
            if (all || !entry || crate.card !== entry.card) {
                for (const fruit of crate.fruits) fruit.node.remove();
                crate.fruits = [];
                crate.card = entry ? entry.card : null;
                crate.deckId = entry ? entry.deckId : null;
            }
            if (!entry) return;
            for (let k = 0; k < stall.stock; k++) {
                let fruit = crate.fruits[k];
                if (fruit && fruit.at === 'crate') continue;
                if (fruit) fruit.node.remove();
                fruit = crate.fruits[k] = createFruit(crate, k);
                fruit.popIn(POP_STAGGER * n++);
            }
        });
    }

    /** 發一張單子。 */
    function* deal() {
        phase = 'intro';
        busy = true;
        want = round[taskIndex];
        misses = 0;
        assisted = false;
        nudged = false;
        setHint(false);
        resetBasket();
        stock(false);
        showBubble(numbersUnheard());
        const paths = askLine().map(p => p.path).filter(Boolean);
        for (const line of want.lines) for (let k = 1; k <= stall.stock; k++) paths.push(part(AppSettings.isEnglish ? '{number}' : '{count}', { card: line.card, deckId: line.deckId, n: k }).path);
        VoiceService.preload(paths.concat(lineOf(stall.thanks).concat(lineOf(stall.many)).map(p => p.path)).filter(Boolean));
        basket.setScale(0);
        basket.start(function* () {
            let t = 0;
            while (t < 0.25) { t += rt.time.dt; basket.setScale(rt.clamp01(t / 0.25)); yield; }
            basket.setScale(1);
        });
        yield 0.45;
        mascot.react(Pose.Think, 1.5);
        startAsking(askLine());
    }

    function* roundEnd() {
        phase = 'roundEnd';
        busy = true;
        mascot.react(Pose.Happy, 2.0);
        mascot.wave('r', 2);
        say(lineOf(stall.bye));
        yield ROUND_END_HOLD;
        yield* VoiceService.waitForSpeech(0.6);
        if (WAIT_FOR_TAP) {
            // 小熊睡著，等人點一下才有下一輪：玩到這裡是一個段落，要不要再玩由人決定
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
        buildRound();
        taskIndex = 0;
        if (round.length === 0) { busy = false; return; }
        stock(true);
        yield 0.3;
        yield* deal();
    }

    // ---------- 「最多幾種」的鈕 ----------

    function drawDots() {
        for (const node of dots.nodes.slice()) node.remove();
        const size = kinds <= 1 ? 0.40 : kinds === 2 ? 0.30 : 0.24, gap = 0.08;
        const left = 0.5 - (kinds * size + (kinds - 1) * gap) / 2;
        for (let i = 0; i < kinds; i++) {
            const dot = ui.circle('Dot', dots, C.Ink);
            const x = left + i * (size + gap);
            ui.anchor(dot, [x, 0.5 - size / 2], [x + size, 0.5 + size / 2]);
        }
    }
    /** 換成下一種（一種 → 兩種 → 一種），記下來，馬上重新發一輪。不會自己變難。 */
    function cycleKinds() {
        VoiceService.playTap();
        const levels = ShopLevels.filter(level => stall && stall.orders[level]);
        if (levels.length < 2) return;
        kinds = levels[(levels.indexOf(kinds) + 1) % levels.length];
        prefs.set(SHOP_KINDS_KEY, kinds);
        drawDots();
        restart();
    }

    // ---------- 開始、收掉 ----------

    function wake() {
        if (!resting) return false;
        resting = false;
        return true;
    }

    function clearAll() {
        screen.stopAll();
        asker = hintWait = idle = null;
        dragging = null;
        basketHeld = false;
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        resting = false;
        restArea.setActive(false);
        for (const crate of crates) {
            for (const fruit of crate.fruits) fruit.node.remove();
            crate.fruits = [];
            crate.card = null;
            crate.halo.setActive(false);
        }
        for (const node of field.nodes.slice()) node.remove();
        resetBasket();
        showBubble(false);
        want = null;
        round = [];
        taskIndex = 0;
        misses = 0;
        assisted = false;
        hinted = false;
        nudged = false;
        phase = 'intro';
        busy = false;
    }

    function begin(delay) {
        if (!stall) return;
        // 記的值認不得就用預設的（沒寫過照設定頁的年齡，agelevels.js），而且不寫回去
        kinds = readLevel(SHOP_KINDS_KEY, ShopLevels.filter(level => stall.orders[level]), SHOP_DEFAULT_KINDS, 'int');
        drawDots();
        buildRound();
        if (round.length === 0) return;
        busy = true;
        VoiceService.preload(lineOf(stall.bye).map(p => p.path).filter(Boolean));
        screen.start(function* () {
            if (delay > 0) yield delay;      // 剛進畫面要等版面算好大小，每一格的位置才是對的
            stock(true);
            yield* deal();
        });
    }

    function restart() {
        clearAll();
        VoiceService.stopVoice();
        begin(0);
    }

    /** app.show('shop', 'fruit')：main.js 在畫面打開之後叫這個。 */
    screen.open = id => {
        pendingId = id;
        if (id !== stallId || !rig) setRoom(id);
    };

    screen.onEnable(() => {
        clearAll();
        lastWanted = [];
        pendingId = stallId || Object.keys(ShopStalls)[0];
        screen.start(function* () {
            yield 0.2;                       // open(id) 是在 onEnable 之後才被叫的
            if (pendingId !== stallId || !rig) setRoom(pendingId);
            else if (!bgWanted) loadBg();
            if (app.veil && app.veil.alpha > 0) {
                // 從首頁的水果店拉近進來：幕蓋著店裡的牆色，等背景圖載好才掀
                yield Promise.race([Promise.resolve(roomLoading), new Promise(done => setTimeout(done, VEIL_WAIT * 1000))]);
                app.veil.release();
            }
            begin(0.2);
        });
    });
    screen.holdsVeil = true;     // main.js：切到這個畫面的時候幕先不要自己掀，等上面那一段
    screen.onDisable(() => {
        clearAll();
        VoiceService.stopVoice();
        bg.stopAll();
        bgWanted = false;
        bgSides.set(null, BG_SIZE);          // 背景那張大圖放掉
        bg.alpha = 0;
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.shop.shopping ----------

    const frameOf = node => {
        const r = node.rect, a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    };
    const centerOf = node => { const r = node.rect; return node.toWorld(r.centerX, r.centerY); };

    screen.shopping = {
        get stall() { return stallId; },
        get hasRoom() { return !!(rig && rig.bg); },
        get phase() { return phase; },
        get busy() { return busy; },
        get kinds() { return kinds; },
        get levels() { return ShopLevels.filter(level => stall && stall.orders[level]); },
        get round() { return round.map(task => task.lines.map(line => ({ card: line.card.id, n: line.n }))); },
        get taskIndex() { return taskIndex; },
        get want() { return want ? want.lines.map(line => ({ card: line.card.id, n: line.n })) : null; },
        get crates() { return crates.map(crate => ({ card: crate.card ? crate.card.id : null, left: crate.fruits.filter(f => f.at === 'crate').length })); },
        get bag() { return bag.map(entry => entry.card.id); },
        get misses() { return misses; },
        get assisted() { return assisted; },
        get hint() { return hinted ? crates.filter(crate => crate.halo.active).map(crate => crate.card.id) : null; },
        get hintPending() { return !!hintWait; },
        get idlePending() { return !!idle; },
        get dragging() { return dragging ? dragging.card.id : null; },
        get basketHeld() { return basketHeld; },
        get nudged() { return nudged; },
        get bubble() { return bubble.active; },
        get bubbleAlways() { return numbersUnheard(); },
        get resting() { return resting; },
        get lastScript() { return lastScript.slice(); },
        get lastLine() { return lastLine.slice(); },
        get lastCorrectSfx() { return lastCorrectSfx; },
        /** 點那一種水果的那一格（走跟手指點一下一樣的路）。 */
        give(cardId) { const crate = crates.find(c => c.card && c.card.id === cardId); if (crate) onCrateTapped(crate); return !!crate; },
        /** 點籃子（給好了）。 */
        commit() { return commit(); },
        repeat() { repeat(); },
        wake() { return wake(); },
        cycleKinds() { cycleKinds(); },
        crateCenter(cardId) { const crate = crates.find(c => c.card && c.card.id === cardId); return crate ? centerOf(crate.node) : null; },
        basketCenter() { return centerOf(basket); },
        bearCenter() { return centerOf(mascot); },
        /** 一定空著的一點（小熊左上方的牆；小熊的框、籃子、架子都不在這裡）。 */
        emptyCenter() { return room.toWorld(room.rect.xMin + room.rect.width * 0.2, room.rect.yMin + room.rect.height * 0.86); },
        /** 版面檢查：problems 是空的才對。 */
        layout() {
            const W = app.pixi.screen.width, H = app.pixi.screen.height, problems = [];
            const roomBox = frameOf(room), unit = (roomBox.y1 - roomBox.y0) / 900;
            const boxes = {};
            crates.forEach((crate, i) => { boxes['crate' + i] = frameOf(crate.node); });
            boxes.basket = frameOf(basket);
            const fixed = { home: frameOf(home), kinds: frameOf(kindsButton) };
            const hit = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
            const area = a => (a.x1 - a.x0) * (a.y1 - a.y0);
            const names = Object.keys(boxes);
            names.forEach((name, i) => {
                const box = boxes[name];
                if ((box.x1 - box.x0) / unit < MIN_HIT - 1 || (box.y1 - box.y0) / unit < MIN_HIT - 1) problems.push(name + ' 的點擊範圍太小');
                if (box.x0 < -1 || box.y0 < -1 || box.x1 > W + 1 || box.y1 > H + 1) problems.push(name + ' 超出螢幕');
                for (const key of Object.keys(fixed)) if (hit(box, fixed[key]) > 0) problems.push(name + ' 撞到 ' + key);
                for (let j = i + 1; j < names.length; j++) {
                    const other = boxes[names[j]];
                    if (hit(box, other) / Math.min(area(box), area(other)) > 0.25) problems.push(name + ' 和 ' + names[j] + ' 的點擊範圍重疊太多');
                }
            });
            const bubbleBox = frameOf(bubble);
            if (bubbleBox.x0 < -1 || bubbleBox.x1 > W + 1 || bubbleBox.y1 > H + 1 || bubbleBox.y0 < -1) problems.push('單子的圖超出螢幕');
            for (const key of Object.keys(fixed)) if (hit(bubbleBox, fixed[key]) > 0) problems.push('單子的圖撞到 ' + key);
            crates.forEach((crate, i) => { if (hit(bubbleBox, boxes['crate' + i]) > 0) problems.push('單子的圖蓋到 crate' + i); });
            if (!(RoutineRig.shop || {})[stallId]) problems.push('位置表裡沒有這間店（用的是保底版面）');
            // 這幾個數字分在兩支檔裡，改了一邊要記得另一邊
            if (stall.stock > CRATE_SPOTS.length) problems.push('每格 ' + stall.stock + ' 顆，但一格只排得下 ' + CRATE_SPOTS.length + ' 顆（CRATE_SPOTS）');
            if (BASKET_MAX > BASKET.held.length) problems.push('籃子最多 ' + BASKET_MAX + ' 顆，但籃子裡只有 ' + BASKET.held.length + ' 個位置（BASKET.held）');
            return { screen: { w: W, h: H }, boxes, fixed, bubble: bubbleBox, bear: frameOf(mascot), problems };
        }
    };

    return screen;
}
