// 聽小熊說：小熊站左邊，桌上三樣東西。小熊說「給我蘋果」（一步）或「先給我蘋果，（停一下）再給我香蕉」（兩步），
// 小孩點一下那樣東西，或把它拖到小熊身上——東西先收到小熊腳邊的盤子上，一題做完小熊才一起吃掉。
// 做反、拿了別的都不是錯：那樣東西滑回桌上、該給的那樣亮起來彈兩下，小熊再說一次這一步（不閃紅、沒有錯誤音）；
// 同一題第二次，該給的那樣就自己飛過去。小熊念題目的時候先不收東西（這裡練的就是聽完整句），點了只會晃一下。
// 家的下面那顆圓鈕切一步／兩步（鈕上幾個點就是幾步），只記「選了幾步」，其他什麼都不存、畫面上沒有任何數字。
// 再下面那顆圓鈕換題型（2026-12-13；都要按住，不會自己變難，只記「選了哪一種」）：
//   給（上面講的）→ 大小：「給我大的蘋果」，桌上是大蘋果、小蘋果和另一樣，卡一樣而且大小一樣才算給對
//   → 位置：「幫我把蘋果放進箱子裡／放在箱子上面」。桌子上面多一個橫放、開口朝前的木箱，盤子收起來。
//     一下點不出「裡面還是上面」，所以是先點東西（它浮起來＝拿著了）、再點箱子的裡面或上面；也可以直接拖過去放手。
//     東西和位置都對才算；東西錯了是那樣東西亮、位置錯了是箱子對的那一區亮（都是晚一點才亮），第二次小熊幫忙放。
//     放好的東西不吃：往上跳、淡掉。
// 題目的每一步是一份「規格」{ card, size, where }，桌上的每一樣是 { card, size }；比對一律走 matches()。
// 一輪四題，做完小熊說「我吃飽了」，接下一輪——是收尾，不是關卡。
// 這支裡沒有任何一樣東西、一句話的名字：題型、用哪組卡、每一步怎麼說都在 modules/age2-4/listendata.js。
// 規格 docs/specs/2026-12-10-聽小熊說.md、docs/specs/2026-12-13-聽小熊說位置大小與顏色分類.md，
// 研究 docs/research/2026-12-10-聽指令做事.md。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { Prompts } from '../../../core/data.js';
import { prefs } from '../../../core/settings.js';
import { readLevel } from '../agelevels.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import {
    ListenSets, ListenActs, ListenKinds, ListenWords, LISTEN_STEPS_KEY, LISTEN_DEFAULT_STEPS,
    LISTEN_KIND_KEY, LISTEN_DEFAULT_KIND, listenKinds, listenLevels, listenTaskFor, listenCards
} from '../listendata.js';

// 都是起始值，等使用者和小孩看過再調
const STEP_GAP = 0.4;             // 兩步的整句裡，「先給我蘋果」和「再給我香蕉」中間多停幾秒（串播每段之間本來就有 0.12 秒，所以實際大約 0.5 秒）
const LISTEN_FIRST = true;        // 小熊念完題目才收東西；念的時候點東西只會晃一下
const ECHO_NAME = true;           // 給對一步（還有下一步）時小熊念那樣東西的名字；不自動提醒下一步
const HELP_AFTER_MISSES = 2;      // 同一題拿錯幾次之後，該給的那樣自己飛過去（幫完歸零）
const HINT_DELAY = 3;             // 拿錯之後，小熊把這一步再說一次；說完再等這麼久還沒給對，該給的那樣才亮（2026-12-13：以前是一拿錯就亮，等於不用聽）
const WAIT_FOR_TAP = true;        // 一輪做完小熊睡著，等人點一下才有下一輪（收尾要清楚；以前是自己一直接下去）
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
const SMALL_SCALE = 0.55;         // 大小題：小的是大的幾倍（都貼著格子下緣站在桌上，所以小的只是比較矮）
const SIZE_SCALE = { big: 1, small: SMALL_SCALE };   // 題目寫的大小 → 畫多大；沒寫大小的東西照 1
const TAP_SLOP = 40;              // 拖不到這麼遠（版面單位）就放手，算點一下
const GLOW = 0xFFE8A3;

// 版面（畫面的比例，y 往上）。改了要在 1600×900 和 1024×768 各看一次 layout().problems
const BEAR = [[0.02, 0.10], [0.40, 0.92]];         // 小熊可以站的範圍；牠是正方形的，貼著這個框的下緣站
const TRAY = [[0.66, -0.08], [1.06, 0.32]];        // 盤子：小熊那個正方形的比例（在牠右腳邊，故意疊在腳前面）
const TABLE = [[0.44, 0.06], [0.985, 0.17]];
// 每一格的下緣比桌面的上緣低一點：東西貼著格子的下緣放，看起來就站在桌上
// 幾樣東西上桌就用哪一組（三步的題目桌上四樣，2026-12-23）；格子的節點照最多的那一組建好，用不到的藏起來
const SLOTS = {
    3: [[[0.45, 0.13], [0.62, 0.45]], [[0.625, 0.13], [0.795, 0.45]], [[0.80, 0.13], [0.97, 0.45]]],
    4: [[[0.45, 0.13], [0.576, 0.45]], [[0.581, 0.13], [0.707, 0.45]], [[0.712, 0.13], [0.838, 0.45]], [[0.843, 0.13], [0.97, 0.45]]]
};
const MAX_SLOTS = Math.max(...Object.keys(SLOTS).map(Number));
// 位置題才有的箱子：放在桌子上面那一塊空位（框裡放一個貼著下緣的正方形），底下一條架子，箱子才不是浮在半空
const BOX_AREA = [[0.47, 0.52], [0.72, 0.88]];
const SHELF = [[0.46, 0.49], [0.73, 0.525]];
// 一定是空的一小塊（小熊和箱子中間）：給測試「拖到空白處放手」用，也放進 layout() 一起檢查
const EMPTY_SPOT = [[0.415, 0.62], [0.455, 0.90]];
// 箱子圖上的位置，都是那張正方形圖的比例（u 從左、v 從下）。跟 tools/draw-listen.py 的 BOX_SPOTS／PLACED／OPENING 是同一組數字，要一起改。
//   zone＝點哪裡、拖到哪裡算這個位置（上下切開、很寬，兩歲半的手指才點得到）；spot＝放好的那張卡片圖底邊的中心；
//   glow＝提示時亮的那一塊（裡面＝箱子的開口，上面＝箱頂上那一塊空位）。鍵（in、on）就是題目資料裡 where 的值。
const BOX = {
    placedSize: 0.36,                 // 放好之後多大（箱子圖邊長的比例）
    zones: {
        in: { zone: [[0.08, 0.00], [0.92, 0.56]], spot: [0.50, 0.09], glow: [[0.137, 0.176], [0.863, 0.521]] },
        on: { zone: [[0.08, 0.56], [0.92, 1.00]], spot: [0.50, 0.57], glow: [[0.17, 0.59], [0.83, 0.97]] }
    }
};
// 位置題「拿起來」的樣子：浮起來多高（東西邊長的比例）、放大多少、上下晃多少、晃一次幾秒
const LIFT = { rise: 0.14, scale: 1.1, bob: 0.03, period: 1.1 };
// 兩顆圓鈕：幾步（跟拼圖的「幾片」鈕同一個位置）、題型（在它下面）
const STEPS_BUTTON = { pos: [-100, -275], size: 124 };
const KIND_BUTTON = { pos: [-100, -420], size: 124 };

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

    const slots = SLOTS[MAX_SLOTS].map(([min, max], i) => {
        const node = ui.child('Slot' + i, screen);
        ui.anchor(node, min, max);
        const halo = ui.circle('Halo', node, GLOW, 0.95);
        ui.size(halo, 100, 100);
        const slot = { node, halo, scale: 1 };   // scale＝這一格現在那樣東西畫多大（小的東西光圈也小）
        node.onUpdate(() => {      // 光圈跟著東西：貼著格子的下緣，比東西大一圈
            const side = Math.min(node.w, node.h) * ITEM_SCALE * slot.scale;
            if (Math.abs(halo.w - side * 1.14) > 0.5) halo.setSizeDelta(side * 1.14, side * 1.14);
            const y = (side - node.h) / 2;
            if (Math.abs(halo.posY - y) > 0.5) halo.setPos(0, y);
        });
        halo.setActive(false);
        return slot;
    });
    let slotCount = 3;
    /** 桌上放幾樣：照 SLOTS 那一組重新擺格子，多的藏起來。 */
    function useSlots(n) {
        const set = SLOTS[n] || SLOTS[3];
        slotCount = set.length;
        slots.forEach((slot, i) => {
            const on = i < set.length;
            slot.node.setActive(on);
            if (on) ui.anchor(slot.node, set[i][0], set[i][1]);
        });
    }
    useSlots(3);

    // 位置題才有的架子和箱子（平常藏著）。要在 Field 前面建，飛的東西才會在箱子上面
    const shelf = ui.rounded('Shelf', screen, C.Sand);
    ui.anchor(shelf, SHELF[0], SHELF[1]);
    const boxArea = ui.child('BoxArea', screen);
    ui.anchor(boxArea, BOX_AREA[0], BOX_AREA[1]);
    // 圖是正方形的，框不是：框裡放一個貼著下緣的正方形，每一層都照圖的比例貼在它上面（跟分類的籃子同一種做法）
    const boxArt = ui.child('Box', boxArea);
    ui.size(boxArt, 100, 100);
    ui.addPulse(boxArt);
    boxArea.onUpdate(() => {
        const side = Math.min(boxArea.w, boxArea.h);
        if (Math.abs(boxArt.w - side) > 0.5) boxArt.setSizeDelta(side, side);
        const y = (side - boxArea.h) / 2;
        if (Math.abs(boxArt.posY - y) > 0.5) boxArt.setPos(0, y);
    });
    // 疊的順序：箱頂和內側 → 提示的光 → 放進去的東西 → 前框和下緣那條矮邊 → 接點擊的兩塊（透明）
    ui.stretch(ui.image('Back', boxArt, assets.art('ui', 'listen_box_back'), { maxSize: 512 }));
    const zoneHalos = {}, zones = {};
    for (const where of Object.keys(BOX.zones)) {
        const halo = ui.rounded('Halo_' + where, boxArt, GLOW, 0.95, 24);
        ui.anchor(halo, BOX.zones[where].glow[0], BOX.zones[where].glow[1]);
        halo.setActive(false);
        zoneHalos[where] = halo;
    }
    const boxInside = ui.child('Inside', boxArt);
    ui.stretch(boxInside);
    ui.stretch(ui.image('Front', boxArt, assets.art('ui', 'listen_box_front'), { maxSize: 512 }));
    for (const where of Object.keys(BOX.zones)) {
        const zone = ui.child('Zone_' + where, boxArt);
        ui.anchor(zone, BOX.zones[where].zone[0], BOX.zones[where].zone[1]);
        zone.setRaycast(true);
        zone.onTap(() => onZoneTapped(where));
        zones[where] = zone;
    }
    shelf.setActive(false);
    boxArea.setActive(false);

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
    mascot.onTapped(() => { if (resting) wake(); else repeat(); });

    // 盤子：收到的東西先放這裡（在小熊前面）
    const tray = ui.child('Tray', bearSpot);
    ui.anchor(tray, TRAY[0], TRAY[1]);
    const plate = ui.image('Plate', tray, assets.art('ui', 'plate'), { preserveAspect: true, maxSize: 512 });
    ui.stretch(plate);
    const heldLayer = ui.child('Held', tray);
    ui.stretch(heldLayer);

    const field = ui.child('Field', screen);
    ui.stretch(field);

    // 一輪做完、小熊睡著的時候才開：整個畫面一片透明的鈕，點哪裡都是把小熊叫起來（家和幾步的鈕在它前面，照常能按）
    const restArea = ui.dismissArea(screen);
    restArea.setActive(false);
    restArea.onTap(() => wake());

    // 一定空著的一小塊：只給測試和版面檢查用
    const emptySpot = ui.child('EmptySpot', screen);
    ui.anchor(emptySpot, EMPTY_SPOT[0], EMPTY_SPOT[1]);

    // 幾步：鈕上畫幾個點（沒有字）。位置、大小跟拼圖的「幾片」鈕一樣
    // 2026-12-13 改成要按住（跟家一樣的長按鈕）：小孩亂點不會切到兩步；沒按夠久會晃一下
    const { button: stepsButton } = ui.holdButton('StepsButton', screen, null, 0xFFFFFF, [1, 1], STEPS_BUTTON.pos, STEPS_BUTTON.size);
    const dots = ui.child('Dots', stepsButton);
    ui.anchor(dots, [0.26, 0.26], [0.74, 0.74]);
    stepsButton.onTriggered(() => cycleSteps());

    // 題型：按住換下一種。鈕面沒有字，畫什麼寫在資料裡（ListenKinds 的 icon），畫的是「現在這一種」
    const { button: kindButton } = ui.holdButton('KindButton', screen, null, 0xFFFFFF, [1, 1], KIND_BUTTON.pos, KIND_BUTTON.size);
    const kindIcon = ui.child('Icon', kindButton);
    ui.anchor(kindIcon, [0.24, 0.24], [0.76, 0.76]);
    kindButton.onTriggered(() => cycleKind());

    const { button: home } = ui.homeButton(screen);
    // 家＝回「動動腦」那一頁；再長按一次才是首頁
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的

    let kinds = [];            // 題型鈕可以選哪幾種
    let kind = LISTEN_DEFAULT_KIND;
    let levels = [];           // 這種題型，幾步的鈕可以選幾步
    let steps = LISTEN_DEFAULT_STEPS;
    let task = null;           // 現在的題型（listendata.js 的一筆）
    let set = null;            // 那個題型用的那一組（ListenSets 的一筆）
    let round = [];            // 這一輪的每一題：{ targets: [{ card, size, where }…], table: [{ card, size }…（由左到右）] }
    let taskIndex = 0;
    let lastTargets = [];      // 上一輪當過目標的卡 id（下一輪盡量不重複）
    let lastFirstSlot = -1;    // 上一題第一個目標在第幾格（不連續兩題同一格，免得背位置）
    let targets = [];          // 這一題照順序要做的每一步：{ card, size, where }（沒有的是 null）
    let stepIndex = 0;
    let items = [];            // 桌上的東西（每格一個；給出去的還留在陣列裡，node 是 null）
    let held = [];             // 盤子上的：{ card, size, node }
    let inBox = {};            // 箱子裡、箱子上的：{ 位置: [{ card, size, node }] }
    for (const where of Object.keys(BOX.zones)) inBox[where] = [];
    let selected = null;       // 位置題：手上拿著的那一樣（點了一下、浮起來的）
    let zoneHint = null;       // 箱子正在亮的那一區
    let misses = 0;            // 只在記憶體；幫過一次、換題都歸零
    let hint = null;           // 正在亮的那一樣
    let hintWait = null;       // 等著要亮的那個協程（拿錯之後過 HINT_DELAY 秒才亮）
    let assisted = false;      // 這一題有沒有靠過提示或小熊幫忙：有的話做完不響答對的聲音
    let resting = false;       // 一輪做完、小熊睡著等人點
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

    /** 題型自己有寫就用題型的，沒有用那一組的（finish、taskLine、roundLine）。 */
    const rule = key => (task && task[key]) || (set && set[key]) || null;

    /** 桌上這一樣是不是這一步要的：卡一樣，而且（題目有指定大小的話）大小也一樣。 */
    const matches = (item, want) => !!want && item.card === want.card && (!want.size || item.size === want.size);

    /** 把一段寫法填起來：'{item}' 換成那張卡、'{size}'／'{where}' 換成那個詞的台詞鍵（這一步沒有的就略過）。 */
    function fill(parts, want) {
        return parts.map(part => (part === '{item}' ? want.card
            : part === '{size}' ? (want.size ? ListenWords.size[want.size] : null)
                : part === '{where}' ? (want.where ? ListenWords.where[want.where] : null) : part)).filter(Boolean);
    }

    /** 這一樣東西怎麼稱呼：（大的｜）蘋果。 */
    const nameOf = want => fill(['{size}', '{item}'], want);

    /** 第 i 步那一句：照資料的寫法填起來；那一步有指定大小、資料也有寫 sized 就用 sized 的那一份。 */
    function stepLine(i) {
        const act = ListenActs[task.plan[i].act], want = targets[i], at = positionOf(i);
        let parts = (want.size && act.sized && act.sized[at]) || act.say[at] || act.say.only;
        // 三步以上的最後一步說「最後給我」；那句的聲音檔還沒做就照舊「再給我」
        if (at === 'last' && targets.length >= 3 && act.say.lastOfMany && Prompts.named(act.say.lastOfMany[0])) parts = act.say.lastOfMany;
        return fill(parts, want);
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
        const p = mascot.point('mouth');
        return ui.convert(mascot, p.x, p.y, node);
    }

    /** 盤子上第 n 個位置在 Field 裡的哪裡。 */
    function heldPoint(n) {
        const [u, v] = HELD[Math.min(n, HELD.length - 1)], side = tray.w;
        return ui.convert(tray, (u - 0.5) * side, (v - 0.5) * side, field);
    }

    /** 箱子的某個位置放一樣東西（share＝它佔箱子圖邊長的比例），那樣東西的中心在 Field 裡的哪裡。 */
    function boxPoint(where, share) {
        const [u, v] = BOX.zones[where].spot, side = boxArt.w;
        return ui.convert(boxArt, (u - 0.5) * side, (v + share / 2 - 0.5) * side, field);
    }

    /** 這一步的東西要交給誰（'bear'／'box'）。 */
    function receiverNow() {
        const step = task ? task.plan[Math.min(stepIndex, task.plan.length - 1)] : null;
        return step ? ListenActs[step.act].receiver : null;
    }

    // ---------- 桌上的一樣東西 ----------

    function createItem(place, slotIndex) {
        const card = place.card;
        const slot = slots[slotIndex];
        const scale = SIZE_SCALE[place.size] || 1;
        slot.scale = scale;
        const side = Math.min(slot.node.w, slot.node.h) * ITEM_SCALE * scale;
        // 貼著格子的下緣放（不是正中間）：格子比東西高的時候東西才不會浮在桌子上面
        const homePoint = () => ui.convert(slot.node, 0, (side - slot.node.h) / 2, field);
        const start = homePoint();
        const node = ui.image('Item', field, card.image, { preserveAspect: true, maxSize: 512 });
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [start.x, start.y], [side, side]);

        const item = { node, card, size: place.size || null, scale, slot: slotIndex, side, at: 'table', locked: false, homePoint };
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

        /** 被拿起來了（位置題：先點東西、再點放哪裡）：浮起來一點、放大、輕輕上下晃，一直到被放下或放出去。 */
        item.lift = () => {
            stopAnim();
            item.at = 'table';
            anim = node.start(function* () {
                const fromX = node.posX, fromY = node.posY, fromScale = node.scaleX;
                let t = 0;
                while (true) {
                    t += rt.time.dt;
                    const eased = 1 - Math.pow(1 - rt.clamp01(t / 0.18), 3);
                    const base = homePoint();
                    const y = base.y + side * LIFT.rise + Math.sin(t / LIFT.period * Math.PI * 2) * side * LIFT.bob;
                    node.setPos(rt.lerp(fromX, base.x, eased), rt.lerp(fromY, y, eased));
                    node.setScale(rt.lerp(fromScale, LIFT.scale, eased));
                    node.setRot(0);
                    yield;
                }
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
                // 拖起來的這一樣就在手上了：原本點起來拿著的（這一樣或別樣）放回去
                if (selected && selected !== item) selected.returnHome(0.15);
                selected = null;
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
        const share = HELD_SIZE * item.scale;        // 小的那一樣到了盤子上也比較小
        const small = tray.w * share / item.side;
        yield* glide(item, () => heldPoint(n), seconds, { scale: small, turn: 0, arc: seconds >= 0.3 ? 90 : 0, ease: 'in' });
        item.node.remove();
        item.node = null;
        item.at = 'tray';
        const [u, v] = HELD[Math.min(n, HELD.length - 1)], half = share / 2;
        const node = ui.image('Given', heldLayer, item.card.image, { preserveAspect: true, maxSize: 256 });
        ui.anchor(node, [u - half, v - half], [u + half, v + half]);
        held.push({ card: item.card, size: item.size, node });
    }

    /** 東西縮小著飛到箱子的裡面／上面，到了換成箱子那一層裡的小圖（夾在箱子的前後兩層中間）。 */
    function* flyToBox(item, where, seconds) {
        item.at = 'flying';
        item.node.toFront();
        const share = BOX.placedSize * item.scale;
        const small = boxArt.w * share / item.side;
        yield* glide(item, () => boxPoint(where, share), seconds, { scale: small, turn: 0, arc: seconds >= 0.3 ? 90 : 0, ease: 'in' });
        item.node.remove();
        item.node = null;
        item.at = 'box';
        const [u, v] = BOX.zones[where].spot;
        const node = ui.image('Placed', boxInside, item.card.image, { preserveAspect: true, maxSize: 256 });
        ui.anchor(node, [u - share / 2, v], [u + share / 2, v + share]);
        inBox[where].push({ card: item.card, size: item.size, node });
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

    function cancelHintWait() {
        if (hintWait) screen.stop(hintWait);
        hintWait = null;
    }

    /**
     * 過 HINT_DELAY 秒還沒做對，才亮：item＝該拿的那一樣（東西拿錯了），zone＝箱子該放的那一區（位置放錯了）。
     * 亮了這一題就算靠過提示。
     */
    function hintLater(item, zone = null) {
        cancelHintWait();
        if (!item && !zone) return;
        hintWait = screen.start(function* () {
            yield* VoiceService.waitForSpeech(0);   // 小熊把那一步講完才開始算
            yield HINT_DELAY;
            hintWait = null;
            if (phase !== 'waiting' || busy) return;
            const lit = item && item.node && !item.locked;
            if (!lit && !zone) return;
            assisted = true;
            if (lit) setHint(item);
            if (zone) setZoneHint(zone);
        });
    }

    function setHint(item) {
        if (hint && hint !== item) slots[hint.slot].halo.setActive(false);
        hint = item;
        if (!item) return;
        slots[item.slot].halo.setActive(true);
        if (item.node && !item.locked && item !== selected) item.bounce();   // 正拿在手上的那一樣不彈（會把它彈回桌上）
    }

    /** 箱子的某一區亮起來（null＝都不亮）。 */
    function setZoneHint(where) {
        for (const key of Object.keys(zoneHalos)) zoneHalos[key].setActive(key === where);
        zoneHint = where || null;
        if (where) boxArt.pulse.play();
    }

    // ---------- 給 ----------

    /** 現在收不收東西：小熊念完題目、沒有別的東西在飛。 */
    const canTake = () => !busy && phase === 'waiting' || (!LISTEN_FIRST && !busy && phase === 'asking');

    function onItemTapped(item) {
        if (!item.node || item.locked) return;
        if (phase === 'asking' && LISTEN_FIRST) {   // 還在念：晃一下，不收、不算；小熊舉一下手（我還在講）
            if (item === selected) item.lift();     // 已經拿在手上的（拿著的時候點小熊再聽一次）：繼續拿著
            else item.wiggle();
            mascot.wave('l', 1);
            return;
        }
        if (!canTake()) {                           // 正在忙：只彈回原位
            if (item === selected) selected = null;
            item.returnHome(0.15);
            return;
        }
        if (receiverNow() === 'box') {              // 位置題：點東西是「拿起來」，放哪裡要再點箱子
            pick(item);
            return;
        }
        screen.start(give(item, false));
    }

    /** 位置題點了一樣東西：拿起來；手上有別樣就換手；再點同一樣＝放回桌上。不判定、不算。 */
    function pick(item) {
        VoiceService.playTap();
        if (selected === item) {
            selected = null;
            item.returnHome(0.15);
            return;
        }
        if (selected && selected.node) selected.returnHome(0.15);
        selected = item;
        item.lift();
    }

    /** 點了箱子的裡面／上面。手上有東西就放過去；什麼都沒拿、小熊還在念：箱子只彈一下，不判定。 */
    function onZoneTapped(where) {
        boxArt.pulse.play();
        if (!selected || !selected.node || selected.locked || !canTake()) return;
        const item = selected;
        selected = null;
        screen.start(put(item, where, false));
    }

    /** 這一點落在箱子的哪一區（都不在回 null）。 */
    function zoneAt(global) {
        return Object.keys(zones).find(where => zones[where].containsWorld(global)) || null;
    }

    function onItemDropped(item, global) {
        if (!item.node || item.locked) return;
        if (!canTake()) {
            item.returnHome();
            return;
        }
        const center = item.node.toWorld(0, 0);
        if (receiverNow() === 'box') {
            // 位置題：放手時手指那一點（或東西的中心）落在箱子的哪一區，就算放到哪裡；兩區都不在（包括拖到小熊身上）就滑回去
            const where = zoneAt(global) || zoneAt(center);
            if (where) screen.start(put(item, where, true));
            else item.returnHome();
            return;
        }
        // 判定很寬：手指那一點，或東西的中心，落在小熊或盤子的框裡就算給小熊
        const on = node => node.containsWorld(global) || node.containsWorld(center);
        if (on(mascot) || on(tray)) screen.start(give(item, true));
        else item.returnHome();                     // 拖偏了：滑回去，不出聲、不算
    }

    function* give(item, dropped) {
        busy = true;
        cancelHintWait();
        if (asker) { screen.stop(asker); asker = null; }
        item.lock();
        const want = targets[stepIndex];
        if (matches(item, want)) {
            yield* accept(item, dropped ? DROP_SECONDS : FLY_SECONDS, true);
            return;
        }

        // 不是現在要的那一樣（做反了、題目以外的，或是同一張卡但大小不對）：不是錯。滑回去，該給的那樣亮起來，小熊再說一次這一步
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
        const wanted = items.find(other => other.node && matches(other, want));
        say(stepLine(stepIndex));               // 先只再說一次；亮不亮等一下再說（hintLater）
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
            assisted = true;
            setHint(wanted);
            wanted.lock();
            yield* accept(wanted, HELP_FLY_SECONDS, false);
            return;
        }
        phase = 'waiting';
        busy = false;
        hintLater(wanted || null);
    }

    /**
     * 位置題：把一樣東西放到箱子的某個位置（點了東西再點那一區，或直接拖過去放手）。東西和位置都對才算。
     * 放錯不是錯：滑回桌上，小熊再說一次；東西拿錯了＝該拿的那一樣晚一點亮，位置放錯了＝箱子該放的那一區晚一點亮。
     * 同一題第二次，該拿的那一樣自己飛進該放的位置。
     */
    function* put(item, where, dropped) {
        busy = true;
        cancelHintWait();
        if (asker) { screen.stop(asker); asker = null; }
        item.lock();
        const want = targets[stepIndex];
        const rightItem = matches(item, want), rightPlace = where === want.where;
        if (rightItem && rightPlace) {
            yield* accept(item, dropped ? DROP_SECONDS : FLY_SECONDS, true, where);
            return;
        }

        item.at = 'flying';
        if (!dropped) {
            item.node.toFront();
            const from = { x: item.node.posX, y: item.node.posY }, share = BOX.placedSize * item.scale;
            yield* glide(item, () => {
                const to = boxPoint(where, share);
                return { x: rt.lerp(from.x, to.x, NUDGE), y: rt.lerp(from.y, to.y, NUDGE) };
            }, FLY_SECONDS * 0.8, { scale: 0.8, arc: 60 });
        }
        misses++;
        phase = 'result';
        mascot.react(Pose.Surprised, 0.8, false);
        const wanted = items.find(other => other.node && matches(other, want));
        say(stepLine(stepIndex));               // 先只再說一次；亮不亮等一下再說（hintLater）
        yield* glide(item, item.homePoint, RETURN_SECONDS, { scale: 1, turn: 0 });
        item.at = 'table';
        item.unlock();
        yield Math.max(0, 0.8 - RETURN_SECONDS);
        mascot.react(Pose.Happy, 1.4, false);
        yield* VoiceService.waitForSpeech(0.3);

        if (wanted && misses >= HELP_AFTER_MISSES) {
            // 第二次：該拿的那一樣自己飛進該放的位置。不響「答對了」的聲音
            phase = 'helping';
            misses = 0;
            assisted = true;
            setHint(wanted);
            setZoneHint(want.where);
            wanted.lock();
            yield* accept(wanted, HELP_FLY_SECONDS, false, want.where);
            return;
        }
        phase = 'waiting';
        busy = false;
        hintLater(rightItem ? null : (wanted || null), rightPlace ? null : want.where);
    }

    /**
     * 這一步的東西到了該去的地方（盤子上；where 有給就是箱子的那個位置）。
     * celebrate＝小孩自己做對的（小熊幫忙的那一次不慶祝）。
     */
    function* accept(item, seconds, celebrate, where = null) {
        const want = targets[stepIndex], act = ListenActs[task.plan[stepIndex].act];
        // 一題做完那一句：資料有寫 done 就照寫的；沒有就是（大的｜）蘋果｜好好吃
        const doneLine = act.done ? fill(act.done, want) : nameOf(want).concat(rule('taskLine') || []);
        if (where) yield* flyToBox(item, where, seconds);
        else yield* flyToTray(item, seconds);
        setHint(null);
        setZoneHint(null);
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
        if (celebrate && assisted) {
            // 自己給對的，但這一題靠過提示（亮了才給）或小熊幫過一步：念名字和那一句，不響答對的聲音、不跳
            mascot.react(Pose.Happy, 1.0, false);
            say(doneLine);
            yield RESULT_HOLD;
        } else if (celebrate) {
            mascot.react(Pose.Happy, 1.4);
            VoiceService.playCorrect();          // 一題只響這一次
            lastCorrectSfx = taskKey();
            say(doneLine);
            yield RESULT_HOLD;
        } else {
            mascot.react(Pose.Happy, 1.0, false);
            say(act.done ? doneLine : [rule('taskLine')].filter(Boolean));
            yield 0.6;
        }
        yield* finishTask();
    }

    /** 這一題的記號（第幾題＋每一步要什麼），給「答對的聲音是哪一題響的」用。 */
    const taskKey = () => taskIndex + ':' + targets.map(want =>
        want.card.id + (want.size ? '~' + want.size : '') + (want.where ? '@' + want.where : '')).join('+');

    /** 一題做完：盤子上、箱子裡的東西收掉（吃掉，或往上跳、淡掉），接下一題或收尾。 */
    function* finishTask() {
        let gone = held;
        held = [];
        for (const where of Object.keys(inBox)) {
            gone = gone.concat(inBox[where]);
            inBox[where] = [];
        }
        if (rule('finish') === 'eat') {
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

    /** 把幾個選項平均分給 count 題、洗牌；同一個不連續三題。 */
    function spread(options, count) {
        const pick = shuffled(options), list = [];
        for (let i = 0; i < count; i++) list.push(pick[i % pick.length]);
        const stuck = l => l.some((v, i) => i >= 2 && v === l[i - 1] && v === l[i - 2]);
        let out = shuffled(list);
        for (let tries = 0; tries < 40 && stuck(out); tries++) out = shuffled(list);
        return out;
    }

    /**
     * 排一輪的題目。同一輪裡一張卡最多當一次目標，先挑上一輪沒當過目標的；
     * 干擾的那幾樣盡量不是上一題的目標；位置隨機，但第一個目標不連續兩題在同一格。
     * 有大小／位置的那一步：這一輪每個詞出現一樣多次、洗牌、同一個詞不連續三題。
     * twin（大小題）：目標那張卡上桌兩次（題目要的大小＋另一個大小），剩下的格子放別的卡，大小照 table.other。
     */
    function buildRound() {
        const pool = listenCards(task.set);
        const need = task.plan.length, count = task.round, size = task.table.items;
        const twin = !!task.table.twin && task.plan.every(step => step.size && step.size.length >= 2);
        const spare = size - need * (twin ? 2 : 1);      // 桌上留給「別的卡」的格子
        round = [];
        taskIndex = 0;
        if (pool.length < need + Math.max(0, spare) || spare < 0) {
            console.warn('[BabyApp] 聽小熊說的卡不夠擺一桌：' + task.set);
            return;
        }
        const words = task.plan.map(step => ({
            size: step.size ? spread(step.size, count) : null,
            where: step.where ? spread(step.where, count) : null
        }));
        const otherOf = (step, value) => step.size.find(option => option !== value) || value;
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
                if (extra.length >= spare) break;
                if (wanted.concat(extra).some(other => clash(card, other))) continue;
                extra.push(card);
            }
            for (const card of ranked) {            // 排除「太像的」之後不夠擺，就不管像不像
                if (extra.length >= spare) break;
                if (!extra.includes(card)) extra.push(card);
            }
            const specs = wanted.map((card, k) => ({
                card, size: words[k].size ? words[k].size[t] : null, where: words[k].where ? words[k].where[t] : null
            }));
            const places = [];
            specs.forEach((spec, k) => {
                places.push({ card: spec.card, size: spec.size });
                if (twin) places.push({ card: spec.card, size: otherOf(task.plan[k], spec.size) });   // 同一張卡的另一個大小
            });
            // 別的卡多大：'same'＝跟題目要的一樣（卡名和大小兩個詞都要聽），'opposite'＝相反（只聽大小就夠）
            const fillerSize = !twin ? null
                : task.table.other === 'opposite' ? otherOf(task.plan[0], specs[0].size) : specs[0].size;
            for (const card of extra) places.push({ card, size: fillerSize });
            const firstSlot = list => list.findIndex(place => place.card === specs[0].card && (place.size || null) === (specs[0].size || null));
            let laid = shuffled(places);
            for (let tries = 0; tries < 20 && firstSlot(laid) === lastFirstSlot; tries++) laid = shuffled(places);
            lastFirstSlot = firstSlot(laid);
            previous = wanted;
            round.push({ targets: specs, table: laid });
        }
    }

    /** 出一題：桌上剩的收掉，新的幾樣一個一個冒出來，小熊念題目。 */
    function* deal() {
        phase = 'intro';
        busy = true;
        setHint(null);
        setZoneHint(null);
        selected = null;
        const left = items.filter(item => item.node);
        for (const item of left) screen.start(shrinkAway(item));
        if (left.length > 0) yield 0.28;
        items = [];

        const entry = round[taskIndex];
        targets = entry.targets;
        stepIndex = 0;
        misses = 0;
        assisted = false;
        cancelHintWait();
        VoiceService.preload(entry.table.map(place => place.card.localizedVoice));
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
        setZoneHint(null);
        selected = null;
        for (const item of items.filter(other => other.node)) screen.start(shrinkAway(item));
        items = [];
        if (rule('finish') === 'eat') {
            mascot.react(Pose.Sleep, ROUND_END_HOLD, false);
            mascot.chew(1.2);
        } else {
            mascot.react(Pose.Happy, 2.0);
        }
        say([rule('roundLine')].filter(Boolean));
        yield ROUND_END_HOLD;
        yield* VoiceService.waitForSpeech(0.6);

        if (WAIT_FOR_TAP) {
            // 小熊睡著，等人點一下（點小熊或畫面上任何地方）才有下一輪：玩到這裡是一個段落，要不要再玩由人決定
            phase = 'rest';
            resting = true;
            mascot.react(Pose.Sleep, 3600, false);
            restArea.setActive(true);
            while (resting) yield;
            restArea.setActive(false);
            mascot.react(Pose.Happy, 1.2);
            VoiceService.playTap();
            yield 0.5;
            phase = 'roundEnd';
        }

        lastTargets = round.flatMap(entry => entry.targets.map(want => want.card.id));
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
        VoiceService.playTap();       // 長按鈕自己有按下去的樣子，不用再彈
        if (levels.length < 2) return;
        steps = levels[(levels.indexOf(steps) + 1) % levels.length];
        prefs.set(LISTEN_STEPS_KEY, steps);
        drawDots();
        restart();
    }

    // ---------- 題型的鈕 ----------

    /** 鈕面：現在這種題型的圖示（資料寫的：一張圖，或一大一小兩顆圓）。 */
    function drawKindIcon() {
        for (const node of kindIcon.nodes.slice()) node.remove();
        const entry = ListenKinds.find(other => other.id === kind);
        const icon = entry ? entry.icon : null;
        if (!icon) return;
        if (icon.art) {
            const image = ui.image('Art', kindIcon, assets.art(icon.art[0], icon.art[1]), { preserveAspect: true, maxSize: 256 });
            ui.stretch(image);
        } else if (icon.pair) {
            // 兩顆圓站在同一條線上，一大一小
            const big = ui.circle('Big', kindIcon, C.Ink);
            ui.anchor(big, [0.00, 0.19], [0.62, 0.81]);
            const small = ui.circle('Small', kindIcon, C.Ink);
            ui.anchor(small, [0.68, 0.19], [1.00, 0.51]);
        }
    }

    /**
     * 照現在的題型把兩顆鈕整理好：幾步的鈕可以選幾步（只有一種就藏起來）、現在是幾步、鈕面畫什麼。
     * 記著的步數不動：大小、位置只有一步，切回「給」又是原本選的那個步數。
     */
    function applyKind() {
        levels = listenLevels(kind);
        // 記的步數現在沒有這種題型（或被亂改過）：用預設的，而且不寫回去
        // （沒寫過的話照設定頁的年齡給預設，agelevels.js）
        steps = readLevel(LISTEN_STEPS_KEY, levels, levels.includes(LISTEN_DEFAULT_STEPS) ? LISTEN_DEFAULT_STEPS : levels[0], 'int');
        stepsButton.setActive(levels.length > 1);
        kindButton.setActive(kinds.length > 1);
        drawDots();
        drawKindIcon();
    }

    /** 換成下一種題型，記下來，馬上重新出題。不會自己換，只有按住那顆鈕才換。 */
    function cycleKind() {
        VoiceService.playTap();       // 長按鈕自己有按下去的樣子，不用再彈
        if (kinds.length < 2) return;
        kind = kinds[(kinds.indexOf(kind) + 1) % kinds.length];
        prefs.set(LISTEN_KIND_KEY, kind);
        applyKind();
        restart();
    }

    /** 把睡著的小熊叫起來（一輪做完之後）。 */
    function wake() {
        if (!resting) return false;
        resting = false;
        return true;
    }

    function clearAll() {
        screen.stopAll();
        asker = null;
        hintWait = null;
        assisted = false;
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        resting = false;
        restArea.setActive(false);
        for (const node of field.nodes.slice()) node.remove();
        for (const node of heldLayer.nodes.slice()) node.remove();
        for (const node of boxInside.nodes.slice()) node.remove();
        for (const slot of slots) slot.halo.setActive(false);
        for (const where of Object.keys(inBox)) inBox[where] = [];
        for (const key of Object.keys(zoneHalos)) zoneHalos[key].setActive(false);
        selected = null; zoneHint = null;
        items = []; held = []; targets = []; round = [];
        taskIndex = 0; stepIndex = 0; misses = 0; hint = null;
        phase = 'intro'; busy = false;
    }

    /** 照現在的題型和步數排一輪、開始出題。delay＝先等幾秒（剛進畫面要等版面算好大小，每一格的位置才是對的）。 */
    function begin(delay) {
        task = listenTaskFor(kind, steps);
        set = task ? ListenSets[task.set] : null;
        useSlots(task ? task.table.items : 3);
        // 有箱子的題型：架子和箱子出現，盤子收起來（免得小孩拖去給小熊）
        const boxed = !!(task && set && task.table.box);
        shelf.setActive(boxed);
        boxArea.setActive(boxed);
        tray.setActive(!boxed);
        if (!task || !set) return;
        buildRound();
        if (round.length === 0) return;
        busy = true;
        // 這種題型用得到的台詞先載好
        const keys = new Set([rule('taskLine'), rule('roundLine')]);
        for (const step of task.plan) {
            const act = ListenActs[step.act];
            for (const forms of [act.say, act.sized, act.done ? { done: act.done } : null]) {
                if (!forms) continue;
                for (const parts of Object.values(forms)) parts.forEach(part => { if (!part.startsWith('{')) keys.add(part); });
            }
            for (const axis of ['size', 'where']) (step[axis] || []).forEach(word => keys.add(ListenWords[axis][word]));
        }
        VoiceService.preload([...keys].filter(Boolean).map(key => Prompts.named(key)).filter(Boolean));
        screen.start(function* () {
            if (delay > 0) yield delay;
            yield* deal();
        });
    }

    function restart() {
        clearAll();
        VoiceService.stopVoice();
        begin(0);
    }

    // ---------- 進來、離開 ----------

    screen.onEnable(() => {
        clearAll();
        lastTargets = [];
        lastFirstSlot = -1;
        kinds = listenKinds();
        // 記的題型認不得（或現在沒有那一種）：用預設的，而且不寫回去
        const saved = prefs.getString(LISTEN_KIND_KEY, LISTEN_DEFAULT_KIND);
        kind = kinds.includes(saved) ? saved : (kinds.includes(LISTEN_DEFAULT_KIND) ? LISTEN_DEFAULT_KIND : kinds[0]);
        applyKind();
        begin(0.4);
    });
    screen.onDisable(() => {
        clearAll();
        VoiceService.stopVoice();
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.listen.game ----------
    // （不叫 screen.listen：那是 Node 自己接事件用的函式，蓋掉就壞了）

    /** 桌上那張卡（大小題同一張卡有兩樣，可以多給 size 指定哪一樣）。 */
    const itemOf = (cardId, size) => items.find(item => item.node && item.card.id === cardId && (!size || item.size === size)) || null;
    const specOf = want => ({ card: want.card.id, size: want.size || null, where: want.where || null });

    screen.game = {
        get steps() { return steps; },
        get levels() { return levels.slice(); },
        /** 現在的題型、可以選的題型（照鈕的順序）。 */
        get kind() { return kind; },
        get kinds() { return kinds.slice(); },
        get taskId() { return task ? task.id : null; },
        /** 這一題照順序要給的卡。 */
        get targets() { return targets.map(want => want.card.id); },
        /** 這一題每一步的規格：{ card, size, where }（沒有的是 null）。 */
        get targetSpecs() { return targets.map(specOf); },
        /** 桌上由左到右；已經給出去的那一格是 null。 */
        get table() { return slots.slice(0, slotCount).map((slot, i) => { const item = items[i]; return item && item.node ? item.card.id : null; }); },
        /** 桌上由左到右每一樣的 { card, size }；已經給出去的那一格是 null。 */
        get tableSpecs() {
            return slots.slice(0, slotCount).map((slot, i) => { const item = items[i]; return item && item.node ? { card: item.card.id, size: item.size } : null; });
        },
        get stepIndex() { return stepIndex; },
        get expected() { return targets[stepIndex] ? targets[stepIndex].card.id : null; },
        get phase() { return phase; },
        get busy() { return busy; },
        get misses() { return misses; },
        get hintPending() { return !!hintWait; },
        get assisted() { return assisted; },
        get resting() { return resting; },
        wake: () => wake(),
        get hint() { return hint ? hint.card.id : null; },
        /** 正在亮的那一樣的 { card, size }。 */
        get hintSpec() { return hint ? { card: hint.card.id, size: hint.size } : null; },
        /** 位置題：手上拿著的那一樣、箱子每個位置放了什麼、箱子正在亮的那一區。 */
        get selected() { return selected && selected.node ? selected.card.id : null; },
        get inBox() {
            const out = {};
            for (const where of Object.keys(inBox)) out[where] = inBox[where].map(entry => entry.card.id);
            return out;
        },
        get zoneHint() { return zoneHint; },
        get boxShown() { return boxArea.active; },
        get plateShown() { return tray.active; },
        get onPlate() { return held.map(entry => entry.card.id); },
        get onPlateSpecs() { return held.map(entry => ({ card: entry.card.id, size: entry.size })); },
        get taskIndex() { return taskIndex; },
        /** 這一輪每一題的目標（只在記憶體）。 */
        get round() { return round.map(entry => entry.targets.map(want => want.card.id)); },
        /** 這一輪每一題每一步的規格。 */
        get roundSpecs() { return round.map(entry => entry.targets.map(specOf)); },
        /** 這一輪每一題桌上由左到右擺了什麼。 */
        get tables() { return round.map(entry => entry.table.map(place => place.card.id)); },
        get lastLine() { return lastLine.slice(); },
        get lastScript() { return lastScript.slice(); },
        get lastCorrectSfx() { return lastCorrectSfx; },
        get dots() { return dots.nodes.length; },
        /** 把桌上那張卡給小熊：走跟「點那樣東西」完全一樣的路。大小題可以多給 size（'big'／'small'）。回傳那樣東西在不在桌上。 */
        give(cardId, size) {
            const item = itemOf(cardId, size);
            if (item) onItemTapped(item);
            return !!item;
        },
        /** 位置題：走跟「點箱子的那一區」一樣的路（'in'／'on'）。 */
        tapZone(where) {
            if (!zones[where]) return false;
            onZoneTapped(where);
            return true;
        },
        /** 位置題：先拿起那一樣（已經拿著就不再點）、再點那一區。回傳那樣東西在不在桌上。 */
        put(cardId, where) {
            const item = itemOf(cardId);
            if (!item || !zones[where]) return false;
            if (selected !== item) onItemTapped(item);
            onZoneTapped(where);
            return true;
        },
        /** 走跟「點小熊」一樣的路。 */
        repeat() { repeat(); },
        /** 走跟「按住幾步那顆鈕」一樣的路。 */
        cycleSteps() { cycleSteps(); },
        /** 走跟「按住題型那顆鈕」一樣的路。 */
        cycleKind() { cycleKind(); },
        /** 下面幾個是瀏覽器視窗裡的座標，給測試發 PointerEvent 用。 */
        itemCenter(cardId, size) { const item = itemOf(cardId, size); return item ? toClient(item.node.toWorld(0, 0)) : null; },
        bearCenter() { return toClient(mascot.toWorld(0, 0)); },
        plateCenter() { return toClient(tray.toWorld(0, 0)); },
        stepsButtonCenter() { return toClient(stepsButton.toWorld(0, 0)); },
        kindButtonCenter() { return toClient(kindButton.toWorld(0, 0)); },
        zoneCenter(where) { return zones[where] ? toClient(zones[where].toWorld(0, 0)) : null; },
        emptyCenter() { return toClient(emptySpot.toWorld(0, 0)); },
        /** 版面檢查：每樣東西在螢幕上的框 [左, 上, 右, 下]（螢幕的比例），problems 正常是空的。 */
        layout() {
            const W = app.pixi.screen.width, H = app.pixi.screen.height;
            const box = node => {
                const a = node.toWorld(-node.w / 2, node.h / 2), b = node.toWorld(node.w / 2, -node.h / 2);
                return [a.x / W, a.y / H, b.x / W, b.y / H].map(n => +n.toFixed(3));
            };
            const out = {
                bear: box(bearSpot), table: box(table), slots: slots.slice(0, slotCount).map(slot => box(slot.node)),
                home: box(home), empty: box(emptySpot),
                problems: []
            };
            const named = [['bear', out.bear], ['table', out.table], ['home', out.home], ['empty', out.empty]]
                .concat(out.slots.map((b, i) => ['slot' + i, b]));
            // 現在藏著的就不列：盤子（位置題）、箱子和架子（其他題型）、兩顆鈕（只有一種步數／只有一種題型）
            for (const [name, node] of [['plate', tray], ['box', boxArt], ['shelf', shelf], ['stepsButton', stepsButton], ['kindButton', kindButton]]) {
                if (!node.activeInHierarchy) continue;
                out[name] = box(node);
                named.push([name, out[name]]);
            }
            // 本來就疊在一起的：盤子在小熊腳邊、東西站在桌面上、箱子站在架子上
            const pair = (a, b, x, y) => (a === x && b === y) || (a === y && b === x);
            const fine = (a, b) => pair(a, b, 'bear', 'plate') || pair(a, b, 'plate', 'table') || pair(a, b, 'box', 'shelf')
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
            slots.slice(0, slotCount).forEach((slot, i) => {
                const short = Math.min(slot.node.w, slot.node.h);
                // 三格的下限 200；四格（三步）在 4:3 上只有約 175（iPad 上約 2.5 公分），下限放寬到 170（2026-12-23）
                const least = slotCount >= 4 ? 170 : 200;
                if (short < least) out.problems.push('slot' + i + ' 太小：' + Math.round(short));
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
