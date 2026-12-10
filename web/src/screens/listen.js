// 聽小熊說：小熊站左邊，桌上三樣東西。小熊說「給我蘋果」（一步）或「先給我蘋果，（停一下）再給我香蕉」（兩步），
// 小孩點一下那樣東西，或把它拖到小熊身上——東西先收到小熊腳邊的盤子上，一題做完小熊才一起吃掉。
// 做反、拿了別的都不是錯：那樣東西滑回桌上、該給的那樣亮起來彈兩下，小熊再說一次這一步（不閃紅、沒有錯誤音）；
// 同一題第二次，該給的那樣就自己飛過去。小熊念題目的時候先不收東西（這裡練的就是聽完整句），點了只會晃一下。
// 家的下面那顆圓鈕切一步／兩步（鈕上幾個點就是幾步），只記「選了幾步」，其他什麼都不存、畫面上沒有任何數字。
// 一輪四題，做完小熊說「我吃飽了」，接下一輪——是收尾，不是關卡。
// 這支裡沒有任何一樣東西、一句話的名字：題型、用哪組卡、每一步怎麼說都在 core/listendata.js。
// 規格 docs/specs/2026-12-10-聽小熊說.md，研究 docs/research/2026-12-10-聽指令做事.md。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import * as assets from '../core/assets.js';
import { VoiceService } from '../core/audio.js';
import { Prompts } from '../core/data.js';
import { prefs } from '../core/settings.js';
import { createMascot, Pose } from '../core/mascot.js';
import {
    ListenSets, ListenActs, LISTEN_STEPS_KEY, LISTEN_DEFAULT_STEPS, listenLevels, listenTaskFor, listenCards
} from '../core/listendata.js';

// 都是起始值，等使用者和小孩看過再調
const STEP_GAP = 0.4;             // 兩步的整句裡，「先給我蘋果」和「再給我香蕉」中間多停幾秒（串播每段之間本來就有 0.12 秒，所以實際大約 0.5 秒）
const LISTEN_FIRST = true;        // 小熊念完題目才收東西；念的時候點東西只會晃一下
const ECHO_NAME = true;           // 給對一步（還有下一步）時小熊念那樣東西的名字；不自動提醒下一步
const HELP_AFTER_MISSES = 2;      // 同一題拿錯幾次之後，該給的那樣自己飛過去（幫完歸零）
const FLY_SECONDS = 0.45;         // 點一下：飛到盤子要幾秒
const DROP_SECONDS = 0.18;        // 拖到小熊身上放手：已經在旁邊了，很快收下
const RETURN_SECONDS = 0.3;       // 滑回桌上
const NUDGE = 0.55;               // 點到不是現在要的那一樣：先往小熊那邊飛這麼遠（比例）再滑回來
const HELP_FLY_SECONDS = 0.55;    // 小熊幫忙的那一趟，慢一點看得清楚
const RESULT_HOLD = 0.8;          // 一題做完那句至少停這麼久
const EAT_SECONDS = 0.35;         // 盤子上的東西飛進嘴裡
const EAT_STAGGER = 0.15;
const ROUND_END_HOLD = 2.4;
const POP_STAGGER = 0.12;         // 新的幾樣一個一個冒出來
const ITEM_SCALE = 0.85;          // 東西佔那一格的比例
const TAP_SLOP = 40;              // 拖不到這麼遠（版面單位）就放手，算點一下
const MOUTH_OFFSET = { x: 0, y: 0.12 };   // 嘴在小熊框中心的哪裡，以框的短邊為單位（跟餵小熊同一個數字）
const GLOW = 0xFFE8A3;

// 版面（畫面的比例，y 往上）。改了要在 1600×900 和 1024×768 各看一次 layout().problems
const BEAR = [[0.02, 0.10], [0.40, 0.92]];         // 小熊可以站的範圍；牠是正方形的，貼著這個框的下緣站
const TRAY = [[0.66, -0.08], [1.06, 0.32]];        // 盤子：小熊那個正方形的比例（在牠右腳邊，故意疊在腳前面）
const TABLE = [[0.44, 0.06], [0.985, 0.17]];
// 每一格的下緣比桌面的上緣低一點：東西貼著格子的下緣放，看起來就站在桌上
const SLOTS = {
    3: [[[0.45, 0.13], [0.62, 0.45]], [[0.625, 0.13], [0.795, 0.45]], [[0.80, 0.13], [0.97, 0.45]]]
};
// 之後要用的地方，現在不畫，只放進 layout() 一起檢查：盒子（位置詞那一階）、第二顆鈕（位置／大小那條軸）
const BOX_RESERVED = [[0.47, 0.52], [0.72, 0.88]];
const BUTTON_RESERVED = { pos: [-100, -420], size: 124 };

// 盤子上的位置（盤子那張正方形圖的比例，u 從左、v 從下）；最多三樣（之後三步要用）
const HELD = [[0.32, 0.60], [0.50, 0.64], [0.68, 0.60]];
const HELD_SIZE = 0.42;

const C = ui.Colors;

function shuffled(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = rt.randomInt(0, i + 1);
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

export function create(parent, app) {
    const screen = ui.screen('ListenScreen', parent);

    // 建立順序就是疊放順序：桌面 → 每一格（後面的光圈）→ 小熊和牠腳邊的盤子 → Field（東西在這層）→ 鈕
    const table = ui.rounded('Table', screen, C.Sand);
    ui.anchor(table, TABLE[0], TABLE[1]);

    const slots = SLOTS[3].map(([min, max], i) => {
        const node = ui.child('Slot' + i, screen);
        ui.anchor(node, min, max);
        const halo = ui.circle('Halo', node, GLOW, 0.95);
        ui.size(halo, 100, 100);
        node.onUpdate(() => {      // 光圈跟著東西：貼著格子的下緣，比東西大一圈
            const side = Math.min(node.w, node.h) * ITEM_SCALE;
            if (Math.abs(halo.w - side * 1.14) > 0.5) halo.setSizeDelta(side * 1.14, side * 1.14);
            const y = (side - node.h) / 2;
            if (Math.abs(halo.posY - y) > 0.5) halo.setPos(0, y);
        });
        halo.setActive(false);
        return { node, halo };
    });

    // 小熊站的地方：框裡放一個貼著下緣的正方形，小熊和牠腳邊的盤子都在這個正方形裡，
    // 所以 4:3 的平板上（框比較高）小熊還是站在跟桌子差不多的高度，盤子也還是在腳邊
    const bearBox = ui.child('BearBox', screen);
    ui.anchor(bearBox, BEAR[0], BEAR[1]);
    const bearSpot = ui.child('BearSpot', bearBox);
    ui.size(bearSpot, 100, 100);
    bearBox.onUpdate(() => {
        const side = Math.min(bearBox.w, bearBox.h);
        if (Math.abs(bearSpot.w - side) > 0.5) bearSpot.setSizeDelta(side, side);
        const y = (side - bearBox.h) / 2;
        if (Math.abs(bearSpot.posY - y) > 0.5) bearSpot.setPos(0, y);
    });

    // 小熊是收東西的人，被拖走就沒地方給了，所以不能拖
    const mascot = createMascot(bearSpot, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
    ui.stretch(mascot);
    mascot.onTapped(() => repeat());

    // 盤子：收到的東西先放這裡（在小熊前面）
    const tray = ui.child('Tray', bearSpot);
    ui.anchor(tray, TRAY[0], TRAY[1]);
    const plate = ui.image('Plate', tray, assets.art('ui', 'plate'), { preserveAspect: true, maxSize: 512 });
    ui.stretch(plate);
    const heldLayer = ui.child('Held', tray);
    ui.stretch(heldLayer);

    const field = ui.child('Field', screen);
    ui.stretch(field);

    // 之後要放盒子、第二顆鈕的地方：空的，只給版面檢查用
    const reservedBox = ui.child('ReservedBox', screen);
    ui.anchor(reservedBox, BOX_RESERVED[0], BOX_RESERVED[1]);
    const reservedButton = ui.child('ReservedButton', screen);
    ui.place(reservedButton, [1, 1], [1, 1], BUTTON_RESERVED.pos, [BUTTON_RESERVED.size, BUTTON_RESERVED.size]);

    // 幾步：鈕上畫幾個點（沒有字）。位置、大小跟拼圖的「幾片」鈕一樣
    const { button: stepsButton } = ui.roundButtonBase('StepsButton', screen, 0xFFFFFF, [1, 1], [-100, -275], 124);
    const dots = ui.child('Dots', stepsButton);
    ui.anchor(dots, [0.2, 0.2], [0.8, 0.8]);
    stepsButton.onTap(() => cycleSteps());

    const { button: home } = ui.homeButton(screen);
    // 家＝回「動動腦」那一頁；再長按一次才是首頁
    home.onTriggered(() => app.show(app.has('brain') ? 'brain' : 'home'));

    let levels = [];           // 鈕可以選幾步
    let steps = LISTEN_DEFAULT_STEPS;
    let task = null;           // 現在的題型（listendata.js 的一筆）
    let set = null;            // 那個題型用的那一組（ListenSets 的一筆）
    let round = [];            // 這一輪的每一題：{ targets: [卡…], table: [卡…（由左到右）] }
    let taskIndex = 0;
    let lastTargets = [];      // 上一輪當過目標的卡 id（下一輪盡量不重複）
    let lastFirstSlot = -1;    // 上一題第一個目標在第幾格（不連續兩題同一格，免得背位置）
    let targets = [];          // 這一題照順序要給的卡
    let stepIndex = 0;
    let items = [];            // 桌上的東西（每格一個；給出去的還留在陣列裡，node 是 null）
    let held = [];             // 盤子上的：{ card, node }
    let misses = 0;            // 只在記憶體；幫過一次、換題都歸零
    let hint = null;           // 正在亮的那一樣
    let phase = 'intro';
    let busy = false;
    let asker = null;          // 正在念題目的那個協程
    let lastChew = -10;
    let lastLine = [];
    let lastScript = [];
    let lastCorrectSfx = null;

    /**
     * 念一串。每一段是：台詞鍵（字串）、一張卡（念它的名字，家長錄過的會自動用上）、或一個數字（停幾秒）。
     * 給檢查用的兩份紀錄：lastScript 是「想念什麼」（台詞鍵、卡的 id、'pause'），聲音檔還沒做也看得到；
     * lastLine 是實際送去播的聲音檔路徑。
     */
    function say(tokens) {
        lastScript = tokens.map(token => (typeof token === 'string' ? token : typeof token === 'number' ? 'pause' : token.id));
        const list = tokens.map(token => (typeof token === 'string' ? Prompts.named(token)
            : typeof token === 'number' ? VoiceService.pause(token) : token.localizedVoice)).filter(Boolean);
        lastLine = list.map(part => (part.pause ? 'pause' : part));
        VoiceService.playSequence(list);
    }

    // ---------- 一句話怎麼組 ----------

    /** 第 i 步在整題裡算哪一種位置。 */
    function positionOf(i) {
        if (targets.length === 1) return 'only';
        if (i === 0) return 'first';
        return i === targets.length - 1 ? 'last' : 'then';
    }

    /** 第 i 步那一句：照資料的寫法，'{item}' 換成那一步要的卡。 */
    function stepLine(i) {
        const act = ListenActs[task.plan[i].act];
        return act.say[positionOf(i)].map(part => (part === '{item}' ? targets[i] : part));
    }

    /** 從第 from 步念到最後，每一步中間停一下。 */
    function lineFrom(from) {
        const out = [];
        for (let i = from; i < targets.length; i++) {
            if (out.length > 0) out.push(STEP_GAP);
            out.push(...stepLine(i));
        }
        return out;
    }

    /** 小熊念題目。念的這段時間 phase 是 'asking'：東西先不收（LISTEN_FIRST）。 */
    function* ask(line) {
        phase = 'asking';
        busy = false;
        say(line);
        yield* VoiceService.waitForSpeech(0);
        if (phase === 'asking') phase = 'waiting';
        asker = null;
    }

    function startAsking(line) {
        if (asker) screen.stop(asker);
        asker = screen.start(ask(line));
    }

    /** 點小熊：再聽一次。做到一半只念剩下的（已經給的那樣在盤子上了，再說一次會以為要再給）。 */
    function repeat() {
        if (!task || targets.length === 0) return;
        if (phase !== 'asking' && (phase !== 'waiting' || busy)) return;
        mascot.react(Pose.Think, 1.2);
        startAsking(lineFrom(stepIndex));
    }

    // ---------- 位置 ----------

    /** 嘴在某個 Node 座標裡的位置。小熊在呼吸、在跳，所以每次都重算。 */
    function mouthIn(node) {
        const side = Math.min(mascot.w, mascot.h);
        return ui.convert(mascot, MOUTH_OFFSET.x * side, MOUTH_OFFSET.y * side, node);
    }

    /** 盤子上第 n 個位置在 Field 裡的哪裡。 */
    function heldPoint(n) {
        const [u, v] = HELD[Math.min(n, HELD.length - 1)], side = tray.w;
        return ui.convert(tray, (u - 0.5) * side, (v - 0.5) * side, field);
    }

    // ---------- 桌上的一樣東西 ----------

    function createItem(card, slotIndex) {
        const slot = slots[slotIndex];
        const side = Math.min(slot.node.w, slot.node.h) * ITEM_SCALE;
        // 貼著格子的下緣放（不是正中間）：格子比東西高的時候東西才不會浮在桌子上面
        const homePoint = () => ui.convert(slot.node, 0, (side - slot.node.h) / 2, field);
        const start = homePoint();
        const node = ui.image('Item', field, card.image, { preserveAspect: true, maxSize: 512 });
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [start.x, start.y], [side, side]);

        const item = { node, card, slot: slotIndex, side, at: 'table', locked: false, homePoint };
        let anim = null, dragging = false;
        let grab = { x: 0, y: 0 }, dragStart = { x: 0, y: 0 };

        const stopAnim = () => { if (anim) node.stop(anim); anim = null; };

        /** 「啵」地冒出來。 */
        item.popIn = () => {
            stopAnim();
            node.setScale(0);
            anim = node.start(function* () {
                const seconds = 0.28, c1 = 1.70158, c3 = c1 + 1;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / seconds) - 1;
                    node.setScale(1 + c3 * p * p * p + c1 * p * p);   // ease-out-back：衝過頭一點再彈回來
                    yield;
                }
                node.setScale(1);
                anim = null;
            });
        };

        /** 滑回桌上自己那一格。途中可以再被抓起來。 */
        item.returnHome = (seconds = RETURN_SECONDS) => {
            stopAnim();
            item.at = 'table';
            anim = node.start(function* () {
                yield* glide(item, homePoint, seconds, { scale: 1, turn: 0 });
                anim = null;
            });
        };

        /** 小熊還在念題目時被點到：左右晃一下、回到原位。有反應，但不收。 */
        item.wiggle = () => {
            stopAnim();
            item.at = 'table';
            anim = node.start(function* () {
                const seconds = 0.4;
                const fromX = node.posX, fromY = node.posY, fromScale = node.scaleX;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / seconds);
                    const back = 1 - Math.pow(1 - rt.clamp01(p * 2.5), 3);
                    const to = homePoint();
                    node.setPos(rt.lerp(fromX, to.x, back), rt.lerp(fromY, to.y, back));
                    node.setScale(rt.lerp(fromScale, 1, back));
                    node.setRot(Math.sin(p * Math.PI * 3) * 6 * (1 - p));
                    yield;
                }
                const to = homePoint();
                node.setPos(to.x, to.y);
                node.setScale(1);
                node.setRot(0);
                anim = null;
            });
        };

        /** 該給的是這一樣：彈兩下（後面的光圈是外面開的）。 */
        item.bounce = () => {
            stopAnim();
            anim = node.start(function* () {
                const seconds = 0.9;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    node.setScale(1 + 0.08 * Math.abs(Math.sin(rt.clamp01(t / seconds) * Math.PI * 2)));
                    yield;
                }
                node.setScale(1);
                anim = null;
            });
        };

        /** 正在飛：手指先不理。 */
        item.lock = () => {
            item.locked = true;
            dragging = false;
            stopAnim();
        };
        item.unlock = () => { item.locked = false; };

        ui.draggable(node, {
            onDown() {
                if (item.locked) return;
                stopAnim();
                node.setRot(0);
                node.setScale(1.06);     // 手指一碰就有反應
            },
            onTap() {
                if (item.locked) return;
                onItemTapped(item);
            },
            onCancel() {                 // 手指被系統收走（沒拖過）：放回去
                if (item.locked) return;
                item.returnHome(0.15);
            },
            onBegin(e) {
                if (item.locked) return;
                if (!canTake()) {        // 小熊還在念、或正在忙：不讓拖，照「點一下」處理
                    onItemTapped(item);
                    return;
                }
                stopAnim();
                dragging = true;
                item.at = 'dragging';
                dragStart = { x: node.posX, y: node.posY };
                node.toFront();
                const local = field.fromWorld(e.global);
                grab = { x: node.posX - local.x, y: node.posY - local.y };
                node.setScale(1.1);
            },
            onDrag(e) {
                if (!dragging || item.locked) return;
                const local = field.fromWorld(e.global);
                node.setPos(local.x + grab.x, local.y + grab.y);
            },
            onEnd(e) {
                if (!dragging || item.locked) return;
                dragging = false;
                if (e && e.cancelled) {  // 畫面被關掉了：直接放回去
                    const at = homePoint();
                    node.setPos(at.x, at.y);
                    node.setScale(1);
                    item.at = 'table';
                    return;
                }
                // 手抖造成的小拖曳一律當成點一下，不然看起來就是「按了沒反應」
                if (Math.hypot(node.posX - dragStart.x, node.posY - dragStart.y) < TAP_SLOP) onItemTapped(item);
                else onItemDropped(item, e.global);
            }
        });
        return item;
    }

    /**
     * 把一個 Node 從現在的地方移到 target()（每一幀重問）。
     * options：scale 到了變多大、turn 轉到幾度、arc 中途往上拋多高、ease 'in'（越來越快）或 'out'（越來越慢）。
     */
    function* glide(item, target, seconds, options = {}) {
        const node = item.node;
        const fromX = node.posX, fromY = node.posY, fromScale = node.scaleX, fromRot = node.rot || 0;
        const toScale = options.scale === undefined ? fromScale : options.scale;
        const toRot = options.turn === undefined ? fromRot : options.turn;
        const arc = options.arc || 0;
        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const p = rt.clamp01(t / seconds);
            const eased = options.ease === 'in' ? p * p : 1 - Math.pow(1 - p, 3);
            const to = target();
            node.setPos(rt.lerp(fromX, to.x, eased), rt.lerp(fromY, to.y, eased) + Math.sin(p * Math.PI) * arc);
            node.setScale(rt.lerp(fromScale, toScale, eased));
            node.setRot(rt.lerp(fromRot, toRot, eased));
            yield;
        }
        const to = target();
        node.setPos(to.x, to.y);
        node.setScale(toScale);
        node.setRot(toRot);
    }

    /** 東西縮小著飛到盤子上，到了換成盤子上那張小圖。 */
    function* flyToTray(item, seconds) {
        item.at = 'flying';
        item.node.toFront();
        const n = held.length;
        const small = tray.w * HELD_SIZE / item.side;
        yield* glide(item, () => heldPoint(n), seconds, { scale: small, turn: 0, arc: seconds >= 0.3 ? 90 : 0, ease: 'in' });
        item.node.remove();
        item.node = null;
        item.at = 'tray';
        const [u, v] = HELD[Math.min(n, HELD.length - 1)], half = HELD_SIZE / 2;
        const node = ui.image('Given', heldLayer, item.card.image, { preserveAspect: true, maxSize: 256 });
        ui.anchor(node, [u - half, v - half], [u + half, v + half]);
        held.push({ card: item.card, node });
    }

    function* shrinkAway(item) {
        item.lock();
        const node = item.node;
        item.node = null;
        const fromScale = node.scaleX;
        let t = 0;
        while (t < 0.22) {
            t += rt.time.dt;
            node.setScale(fromScale * (1 - rt.clamp01(t / 0.22)));
            yield;
        }
        node.remove();
    }

    function setHint(item) {
        if (hint && hint !== item) slots[hint.slot].halo.setActive(false);
        hint = item;
        if (!item) return;
        slots[item.slot].halo.setActive(true);
        if (item.node && !item.locked) item.bounce();
    }

    // ---------- 給 ----------

    /** 現在收不收東西：小熊念完題目、沒有別的東西在飛。 */
    const canTake = () => !busy && phase === 'waiting' || (!LISTEN_FIRST && !busy && phase === 'asking');

    function onItemTapped(item) {
        if (!item.node || item.locked) return;
        if (phase === 'asking' && LISTEN_FIRST) {   // 還在念：晃一下，不收、不算
            item.wiggle();
            return;
        }
        if (!canTake()) {                           // 正在忙：只彈回原位
            item.returnHome(0.15);
            return;
        }
        screen.start(give(item, false));
    }

    function onItemDropped(item, global) {
        if (!item.node || item.locked) return;
        if (!canTake()) {
            item.returnHome();
            return;
        }
        // 判定很寬：手指那一點，或東西的中心，落在小熊或盤子的框裡就算給小熊
        const center = item.node.toWorld(0, 0);
        const on = node => node.containsWorld(global) || node.containsWorld(center);
        if (on(mascot) || on(tray)) screen.start(give(item, true));
        else item.returnHome();                     // 拖偏了：滑回去，不出聲、不算
    }

    function* give(item, dropped) {
        busy = true;
        if (asker) { screen.stop(asker); asker = null; }
        item.lock();
        const want = targets[stepIndex];
        if (item.card === want) {
            yield* accept(item, dropped ? DROP_SECONDS : FLY_SECONDS, true);
            return;
        }

        // 不是現在要的那一樣（做反了，或是題目以外的）：不是錯。滑回去，該給的那樣亮起來，小熊再說一次這一步
        item.at = 'flying';
        if (!dropped) {
            item.node.toFront();
            const from = item.homePoint();
            yield* glide(item, () => {
                const to = heldPoint(held.length);
                return { x: rt.lerp(from.x, to.x, NUDGE), y: rt.lerp(from.y, to.y, NUDGE) };
            }, FLY_SECONDS * 0.8, { scale: 0.8, arc: 60 });
        }
        misses++;
        phase = 'result';
        mascot.react(Pose.Surprised, 0.8, false);
        const wanted = items.find(other => other.card === want && other.node);
        setHint(wanted || null);
        say(stepLine(stepIndex));
        yield* glide(item, item.homePoint, RETURN_SECONDS, { scale: 1, turn: 0 });
        item.at = 'table';
        item.unlock();
        yield Math.max(0, 0.8 - RETURN_SECONDS);
        mascot.react(Pose.Happy, 1.4, false);
        yield* VoiceService.waitForSpeech(0.3);

        if (wanted && misses >= HELP_AFTER_MISSES) {
            // 第二次：該給的那樣自己飛過去。不響「答對了」的聲音，也不再念一次
            phase = 'helping';
            misses = 0;
            wanted.lock();
            yield* accept(wanted, HELP_FLY_SECONDS, false);
            return;
        }
        phase = 'waiting';
        busy = false;
    }

    /** 這一步的東西到了盤子上。celebrate＝小孩自己給對的（小熊幫忙的那一次不慶祝）。 */
    function* accept(item, seconds, celebrate) {
        yield* flyToTray(item, seconds);
        setHint(null);
        stepIndex++;
        if (stepIndex < targets.length) {
            // 還有下一步：只念這樣東西的名字，不提醒下一步（要再聽點小熊）；東西一到盤子就可以接著給
            mascot.react(Pose.Happy, 1.0, false);
            if (celebrate && ECHO_NAME) say([item.card]);
            phase = 'waiting';
            busy = false;
            return;
        }
        phase = 'taskDone';
        if (celebrate) {
            mascot.react(Pose.Happy, 1.4);
            VoiceService.playCorrect();          // 一題只響這一次
            lastCorrectSfx = taskKey();
            say([item.card, set.taskLine]);
            yield RESULT_HOLD;
        } else {
            mascot.react(Pose.Happy, 1.0, false);
            say([set.taskLine]);
            yield 0.6;
        }
        yield* finishTask();
    }

    const taskKey = () => taskIndex + ':' + targets.map(card => card.id).join('+');

    /** 一題做完：盤子上的東西收掉（吃掉，或往上跳、淡掉），接下一題或收尾。 */
    function* finishTask() {
        const gone = held;
        held = [];
        if (set.finish === 'eat') {
            gone.forEach((entry, i) => screen.start(eatHeld(entry.node, EAT_STAGGER * i)));
            yield EAT_STAGGER * gone.length + EAT_SECONDS;
        } else {
            gone.forEach((entry, i) => screen.start(popOut(entry.node, 0.1 * i)));
            yield 0.1 * gone.length + 0.45;
        }
        yield* VoiceService.waitForSpeech(0.4);
        taskIndex++;
        if (taskIndex >= round.length) {
            yield* roundEnd();
            return;
        }
        yield* deal();
    }

    /** 盤子上的一樣縮小著飛進小熊嘴裡。 */
    function* eatHeld(node, delay) {
        if (delay > 0) yield delay;
        const fromX = node.posX, fromY = node.posY;
        const start = ui.convert(node, 0, 0, heldLayer);
        let t = 0;
        while (t < EAT_SECONDS) {
            t += rt.time.dt;
            const p = rt.clamp01(t / EAT_SECONDS), eased = p * p;
            const mouth = mouthIn(heldLayer);
            node.setPos(fromX + (mouth.x - start.x) * eased, fromY + (mouth.y - start.y) * eased + Math.sin(p * Math.PI) * 40);
            node.setScale(rt.lerp(1, 0.2, eased));
            yield;
        }
        node.remove();
        // 連著吃的咔滋會疊在一起變刺耳，太近的就不播
        if (rt.time.now - lastChew >= 0.12) {
            lastChew = rt.time.now;
            VoiceService.playChew();
        }
        mascot.chew(0.6);
    }

    /** 盤子上的一樣往上跳、淡掉（不是食物的那幾組用）。 */
    function* popOut(node, delay) {
        if (delay > 0) yield delay;
        const seconds = 0.4;
        const fromY = node.posY, rise = node.h * 0.9;
        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const p = rt.clamp01(t / seconds);
            node.setPos(node.posX, fromY + rise * (1 - Math.pow(1 - p, 2)));
            node.alpha = 1 - p * p;
            yield;
        }
        node.remove();
    }

    // ---------- 一輪 ----------

    /** 這兩張卡是不是「長得太像、不要同時上桌」。 */
    const clash = (a, b) => set.apart.some(pair => pair.includes(a.id) && pair.includes(b.id) && a !== b);

    /**
     * 排一輪的題目。同一輪裡一張卡最多當一次目標，先挑上一輪沒當過目標的；
     * 干擾的那幾樣盡量不是上一題的目標；位置隨機，但第一個目標不連續兩題在同一格。
     */
    function buildRound() {
        const pool = listenCards(task.set);
        const need = task.plan.length, count = task.round, size = task.table.items;
        round = [];
        taskIndex = 0;
        if (pool.length < size) {
            console.warn('[BabyApp] 聽小熊說的卡不夠擺一桌：' + task.set);
            return;
        }
        const order = shuffled(pool.filter(card => !lastTargets.includes(card.id)))
            .concat(shuffled(pool.filter(card => lastTargets.includes(card.id))));
        let previous = [];
        for (let t = 0; t < count; t++) {
            const wanted = [];
            for (let k = 0; k < need; k++) wanted.push(order[(t * need + k) % order.length]);
            const candidates = shuffled(pool.filter(card => !wanted.includes(card)));
            const ranked = candidates.filter(card => !previous.includes(card)).concat(candidates.filter(card => previous.includes(card)));
            const extra = [];
            for (const card of ranked) {
                if (extra.length >= size - need) break;
                if (wanted.concat(extra).some(other => clash(card, other))) continue;
                extra.push(card);
            }
            for (const card of ranked) {            // 排除「太像的」之後不夠擺，就不管像不像
                if (extra.length >= size - need) break;
                if (!extra.includes(card)) extra.push(card);
            }
            let laid = shuffled(wanted.concat(extra));
            for (let tries = 0; tries < 20 && laid.indexOf(wanted[0]) === lastFirstSlot; tries++) laid = shuffled(wanted.concat(extra));
            lastFirstSlot = laid.indexOf(wanted[0]);
            previous = wanted;
            round.push({ targets: wanted, table: laid });
        }
    }

    /** 出一題：桌上剩的收掉，新的幾樣一個一個冒出來，小熊念題目。 */
    function* deal() {
        phase = 'intro';
        busy = true;
        setHint(null);
        const left = items.filter(item => item.node);
        for (const item of left) screen.start(shrinkAway(item));
        if (left.length > 0) yield 0.28;
        items = [];

        const entry = round[taskIndex];
        targets = entry.targets;
        stepIndex = 0;
        misses = 0;
        VoiceService.preload(entry.table.map(card => card.localizedVoice));
        for (let i = 0; i < entry.table.length; i++) {
            const item = createItem(entry.table[i], i);
            items.push(item);
            item.popIn();
            yield POP_STAGGER;
        }
        yield 0.2;
        mascot.react(Pose.Think, 1.4, false);
        startAsking(lineFrom(0));
    }

    /** 一輪做完：小熊說一句（吃飽了），接著下一輪。是收尾，不是關卡。 */
    function* roundEnd() {
        phase = 'roundEnd';
        busy = true;
        setHint(null);
        for (const item of items.filter(other => other.node)) screen.start(shrinkAway(item));
        items = [];
        if (set.finish === 'eat') {
            mascot.react(Pose.Sleep, ROUND_END_HOLD, false);
            mascot.chew(1.2);
        } else {
            mascot.react(Pose.Happy, 2.0);
        }
        say([set.roundLine]);
        yield ROUND_END_HOLD;
        yield* VoiceService.waitForSpeech(0.6);

        lastTargets = round.flatMap(entry => entry.targets.map(card => card.id));
        buildRound();
        if (round.length === 0) { busy = false; return; }
        yield* deal();
    }

    // ---------- 幾步的鈕 ----------

    function drawDots() {
        for (const node of dots.nodes.slice()) node.remove();
        const size = steps <= 1 ? 0.40 : steps === 2 ? 0.30 : 0.24, gap = 0.08;
        const left = 0.5 - (steps * size + (steps - 1) * gap) / 2;
        for (let i = 0; i < steps; i++) {
            const dot = ui.circle('Dot', dots, C.Ink);
            const x = left + i * (size + gap);
            ui.anchor(dot, [x, 0.5 - size / 2], [x + size, 0.5 + size / 2]);
        }
    }

    /** 換成下一種步數（一步 → 兩步 → 一步），記下來，馬上重新出題。 */
    function cycleSteps() {
        stepsButton.pulse.play();
        VoiceService.playTap();
        if (levels.length < 2) return;
        steps = levels[(levels.indexOf(steps) + 1) % levels.length];
        prefs.set(LISTEN_STEPS_KEY, steps);
        drawDots();
        restart();
    }

    function clearAll() {
        screen.stopAll();
        asker = null;
        for (const node of field.nodes.slice()) node.remove();
        for (const node of heldLayer.nodes.slice()) node.remove();
        for (const slot of slots) slot.halo.setActive(false);
        items = []; held = []; targets = []; round = [];
        taskIndex = 0; stepIndex = 0; misses = 0; hint = null;
        phase = 'intro'; busy = false;
    }

    function restart() {
        clearAll();
        VoiceService.stopVoice();
        task = listenTaskFor(steps);
        set = task ? ListenSets[task.set] : null;
        if (!task || !set) return;
        buildRound();
        if (round.length === 0) return;
        busy = true;
        screen.start(deal());
    }

    // ---------- 進來、離開 ----------

    screen.onEnable(() => {
        clearAll();
        lastTargets = [];
        lastFirstSlot = -1;
        levels = listenLevels();
        // 記的步數現在沒有這種題型（或被亂改過）：用預設的，而且不寫回去
        const saved = prefs.getInt(LISTEN_STEPS_KEY, LISTEN_DEFAULT_STEPS);
        steps = levels.includes(saved) ? saved : (levels.includes(LISTEN_DEFAULT_STEPS) ? LISTEN_DEFAULT_STEPS : levels[0]);
        stepsButton.setActive(levels.length > 1);
        drawDots();
        task = listenTaskFor(steps);
        set = task ? ListenSets[task.set] : null;
        if (!task || !set) return;
        buildRound();
        if (round.length === 0) return;
        busy = true;
        const keys = new Set([set.taskLine, set.roundLine]);
        for (const step of task.plan) {
            for (const parts of Object.values(ListenActs[step.act].say)) parts.forEach(part => { if (part !== '{item}') keys.add(part); });
        }
        VoiceService.preload([...keys].map(key => Prompts.named(key)));
        screen.start(function* () {
            yield 0.4;       // 等版面算好大小，每一格的位置才是對的
            yield* deal();
        });
    });
    screen.onDisable(() => {
        clearAll();
        VoiceService.stopVoice();
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.listen.game ----------
    // （不叫 screen.listen：那是 Node 自己接事件用的函式，蓋掉就壞了）

    const itemOf = cardId => items.find(item => item.node && item.card.id === cardId) || null;

    screen.game = {
        get steps() { return steps; },
        get levels() { return levels.slice(); },
        get taskId() { return task ? task.id : null; },
        /** 這一題照順序要給的卡。 */
        get targets() { return targets.map(card => card.id); },
        /** 桌上由左到右；已經給出去的那一格是 null。 */
        get table() { return slots.map((slot, i) => { const item = items[i]; return item && item.node ? item.card.id : null; }); },
        get stepIndex() { return stepIndex; },
        get expected() { return targets[stepIndex] ? targets[stepIndex].id : null; },
        get phase() { return phase; },
        get busy() { return busy; },
        get misses() { return misses; },
        get hint() { return hint ? hint.card.id : null; },
        get onPlate() { return held.map(entry => entry.card.id); },
        get taskIndex() { return taskIndex; },
        /** 這一輪每一題的目標（只在記憶體）。 */
        get round() { return round.map(entry => entry.targets.map(card => card.id)); },
        /** 這一輪每一題桌上由左到右擺了什麼。 */
        get tables() { return round.map(entry => entry.table.map(card => card.id)); },
        get lastLine() { return lastLine.slice(); },
        get lastScript() { return lastScript.slice(); },
        get lastCorrectSfx() { return lastCorrectSfx; },
        get dots() { return dots.nodes.length; },
        /** 把桌上那張卡給小熊：走跟「點那樣東西」完全一樣的路。回傳那張卡在不在桌上。 */
        give(cardId) {
            const item = itemOf(cardId);
            if (item) onItemTapped(item);
            return !!item;
        },
        /** 走跟「點小熊」一樣的路。 */
        repeat() { repeat(); },
        /** 走跟「點幾步那顆鈕」一樣的路。 */
        cycleSteps() { cycleSteps(); },
        /** 下面幾個是瀏覽器視窗裡的座標，給測試發 PointerEvent 用。 */
        itemCenter(cardId) { const item = itemOf(cardId); return item ? toClient(item.node.toWorld(0, 0)) : null; },
        bearCenter() { return toClient(mascot.toWorld(0, 0)); },
        plateCenter() { return toClient(tray.toWorld(0, 0)); },
        stepsButtonCenter() { return toClient(stepsButton.toWorld(0, 0)); },
        emptyCenter() { return toClient(reservedBox.toWorld(0, 0)); },
        /** 版面檢查：每樣東西在螢幕上的框 [左, 上, 右, 下]（螢幕的比例），problems 正常是空的。 */
        layout() {
            const W = app.pixi.screen.width, H = app.pixi.screen.height;
            const box = node => {
                const a = node.toWorld(-node.w / 2, node.h / 2), b = node.toWorld(node.w / 2, -node.h / 2);
                return [a.x / W, a.y / H, b.x / W, b.y / H].map(n => +n.toFixed(3));
            };
            const out = {
                bear: box(bearSpot), plate: box(tray), table: box(table), slots: slots.map(slot => box(slot.node)),
                home: box(home), stepsButton: box(stepsButton), reservedButton: box(reservedButton), reservedBox: box(reservedBox),
                problems: []
            };
            const named = [['bear', out.bear], ['plate', out.plate], ['table', out.table], ['home', out.home],
                ['stepsButton', out.stepsButton], ['reservedButton', out.reservedButton], ['reservedBox', out.reservedBox]]
                .concat(out.slots.map((b, i) => ['slot' + i, b]));
            // 本來就疊在一起的：盤子在小熊腳邊、東西站在桌面上
            const fine = (a, b) => (a === 'bear' && b === 'plate') || (a === 'plate' && b === 'table')
                || (a === 'table' && b.startsWith('slot'));
            for (const [name, b] of named) {
                if (b[0] < -0.001 || b[1] < -0.001 || b[2] > 1.001 || b[3] > 1.001) out.problems.push(name + ' 出界');
            }
            for (let i = 0; i < named.length; i++) {
                for (let j = i + 1; j < named.length; j++) {
                    const a = named[i][1], b = named[j][1];
                    if (fine(named[i][0], named[j][0])) continue;
                    if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) out.problems.push(named[i][0] + ' 壓到 ' + named[j][0]);
                }
            }
            slots.forEach((slot, i) => {
                const short = Math.min(slot.node.w, slot.node.h);
                if (short < 200) out.problems.push('slot' + i + ' 太小：' + Math.round(short));
            });
            return out;
        }
    };

    function toClient(global) {
        const r = app.pixi.canvas.getBoundingClientRect();
        return { x: Math.round(global.x + r.left), y: Math.round(global.y + r.top) };
    }

    return screen;
}
