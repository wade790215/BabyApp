// 分類：中間一張卡，下面兩個大籃子，每個籃子是一類（籃身上一顆圓章畫著那一類）。
// 點籃子，或把卡拖進籃子：放對了卡就收進去、露出上半截，小熊說「蘋果，是水果！」。
// 放到另一邊不是錯：卡滑回中間、對的籃子亮起來彈兩下，小熊說同一句（不閃紅、沒有錯誤音、不說「不對」）；
// 同一張第二次放到另一邊，小熊講完之後卡自己飛進對的籃子。
// 一輪六張，放完小熊說「全部放好了！」，籃子裡的卡跳出來、籃子換位置，接著下一輪——是收尾，不是關卡：
// 畫面上沒有任何數字，也什麼都不存。
// 分哪幾類是資料（modules/age2-4/sortsets.js）：一類可以是一組卡片（動物／水果），也可以是一個顏色（紅／黃）；
// 這支只把它當「類別」用，裡面沒有任何一張卡、任何一類的名字。
// 家的下面那顆圓鈕（要按住）換下一種組合：鈕上的小圓就是現在分的那幾類，沒有字；只記「選了哪一種」。
// 規格 docs/specs/2026-12-07-分類.md、docs/specs/2026-12-13-聽小熊說位置大小與顏色分類.md，
// 研究 docs/research/2026-12-07-分類專注與兩步驟指令.md。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { Prompts } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { SortSettings, SORT_ROUND_CARDS } from '../sortsets.js';

const ROUND_CARDS = SORT_ROUND_CARDS;   // 一輪幾張（每一類一樣多：兩類各三、三類各二）
const HELP_AFTER_MISSES = 2;      // 同一張放到另一邊幾次之後，小熊講完卡就自己飛進對的籃子
const HINT_DELAY = 3;             // 放到另一邊之後，小熊說完那一句再等這麼久還沒放對，對的籃子才亮（2026-12-13：以前是馬上亮）
const WAIT_FOR_TAP = true;        // 一輪放完小熊睡著，等人點一下才有下一輪（收尾要清楚；以前是自己一直接下去）
const SWAP_EVERY_CARD = false;    // 籃子多久換一次位置：false＝一輪換一次，true＝每張卡都換
const FLY_SECONDS = 0.4;          // 點籃子：卡飛過去要幾秒
const DROP_SECONDS = 0.16;        // 拖到籃子上放手：已經在旁邊了，很快收進去
const RETURN_SECONDS = 0.3;       // 滑回中間
const HELP_FLY_SECONDS = 0.55;    // 小熊幫忙放的那一趟，慢一點看得清楚
const RESULT_HOLD = 0.8;          // 講結果那句至少停這麼久才出下一張
const SWAP_SECONDS = 0.6;         // 籃子換位置
const TAP_SLOP = 40;              // 拖不到這麼遠（版面單位）就放手，算點一下卡片
const GLOW = 0xFFE8A3;

// 籃子的框（畫面的比例）。三類的那一組現在用不到，組合裡有三組卡時才會用
const SLOT_ANCHORS = {
    2: [[[0.10, 0.04], [0.44, 0.50]], [[0.56, 0.04], [0.90, 0.50]]],
    3: [[[0.05, 0.04], [0.33, 0.50]], [[0.36, 0.04], [0.64, 0.50]], [[0.67, 0.04], [0.95, 0.50]]]
};

// 籃子圖上的位置，都是那張正方形圖的比例（u 從左、v 從下）。照 tools/draw-sort.py 的常數換算的：
// 籃口中心在圖的 (256, 200) → v = 1 - 200/512；改了那支工具這裡要跟著改。
const BASKET = {
    mouth: [0.5, 0.61],                       // 卡片飛進籃子的那一點（籃口中心）
    held: [[0.29, 0.62], [0.50, 0.62], [0.71, 0.62]],   // 收進去的卡站在哪（最多三張，下半截被籃身蓋住）
    heldTilt: [7, 0, -7],
    heldSize: 0.40,
    badge: [[0.30, 0.08], [0.70, 0.48]],      // 圓章（籃身正前方；它是「這是哪一類」唯一的線索，要大）
    badgeWithLabel: [[0.38, 0.27], [0.62, 0.51]],   // 「顯示文字」開著時圓章往上讓出名稱
    label: [[0.2, 0.02], [0.8, 0.9]]          // 名稱那一條放在這個框裡（ui.tileLabel 會再取下面一段）
};

// 組合鈕（家的下面，跟拼圖的「幾片」鈕同一個位置）和鈕面上那幾顆小圓
const SET_BUTTON = { pos: [-100, -275], size: 124 };
const CHIPS = { area: [[0.17, 0.17], [0.83, 0.83]], size: { 2: 0.46, 3: 0.30 }, gap: { 2: 0.06, 3: 0.04 } };

/** 一類的封面：有專門的封面圖用它，沒有就用第一張可以出題的卡。 */
function coverOf(deck) {
    return deck.cover || (deck.cards.length > 0 ? deck.cards[0].image : null);
}

function shuffled(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = rt.randomInt(0, i + 1);
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

export function create(parent, app) {
    const screen = ui.screen('SortScreen', parent);

    // 建立順序就是疊放順序：籃子 → 卡台（只是位置）→ Field（卡片在這層，蓋在籃子上面）→ 小熊 → 回家鈕
    const basketLayer = ui.child('Baskets', screen);
    ui.stretch(basketLayer);

    const stage = ui.child('Stage', screen);
    stage.setAnchors(0.5, 0.53, 0.5, 0.90);
    stage.onUpdate(() => { if (Math.abs(stage.w - stage.h) > 0.5) stage.setSizeDelta(stage.h, 0); });

    const field = ui.child('Field', screen);
    ui.stretch(field);

    // 小熊不能拖：會擋住籃子，而且能拖的小熊會把位置記在裝置上
    const mascot = createMascot(screen, [0, 1], [130, -110], 190, { draggable: false });
    mascot.onTapped(() => {
        if (resting) { wake(); return; }
        if (busy || !current) return;
        mascot.react(Pose.Think, 1.2);
        ask();
    });

    // 一輪放完、小熊睡著的時候才開：整個畫面一片透明的鈕，點哪裡都是把小熊叫起來
    const restArea = ui.dismissArea(screen);
    restArea.setActive(false);
    restArea.onTap(() => wake());

    // 分哪幾類：長按換下一種組合。鈕面沒有字，畫的是現在這幾類（一組卡＝主題色的小圓加封面；一個顏色＝那個顏色的圓）
    const { button: setButton } = ui.holdButton('SetButton', screen, null, 0xFFFFFF, [1, 1], SET_BUTTON.pos, SET_BUTTON.size);
    const chips = ui.child('Chips', setButton);
    ui.anchor(chips, CHIPS.area[0], CHIPS.area[1]);
    setButton.onTriggered(() => cycleSet());

    const { button: home } = ui.homeButton(screen);
    // 家＝回「動動腦」那一頁；再長按一次才是首頁
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的

    let set = null;            // 現在的組合 { id, decks }
    let baskets = [];          // 每一類一個籃子（建立的順序）
    let order = [];            // 由左到右現在是哪幾個籃子
    let history = [];          // 前幾輪的排法，用來避免同一個排法連續三次
    let queue = [], index = 0; // 這一輪的卡 { card, deck } 和現在發到第幾張
    let lastRoundIds = [];
    let current = null;        // 中間那張卡
    let misses = 0;
    let hint = null;           // 正在亮的那個籃子
    let hintWait = null;       // 等著要亮的那個協程
    let resting = false;       // 一輪放完、小熊睡著等人點
    let phase = 'intro';
    let busy = false;
    let lastLine = [];
    let lastCorrectSfx = null;

    function say(...paths) {
        lastLine = paths.filter(Boolean);
        VoiceService.playSequence(...paths);
    }

    const lineFor = entry => [entry.card.localizedVoice, entry.deck.answerVoice];

    /** 出題那一句：卡名＋「放哪裡呢？」。點卡片、點小熊會再念一次。 */
    function ask() {
        if (current) say(current.card.localizedVoice, Prompts.named('sort_ask'));
    }

    // ---------- 籃子 ----------

    function createBasket(deck) {
        const root = ui.child('Basket_' + deck.id, basketLayer);
        root.setRaycast(true);                 // 整個框都接點擊：上半段雖然是空的，兩歲半的手指要大目標
        ui.addPulse(root);

        // 圖是正方形的，框不是：中間放一個正方形，每一層都照圖的比例貼在它上面，所以一定對得齊
        const art = ui.child('Art', root);
        ui.size(art, 100, 100);
        root.onUpdate(() => {
            const side = Math.min(root.w, root.h);
            if (Math.abs(art.w - side) > 0.5 || Math.abs(art.h - side) > 0.5) art.setSizeDelta(side, side);
        });

        const halo = ui.rounded('Halo', art, GLOW, 0.95);
        ui.anchor(halo, [-0.04, -0.02], [1.04, 1.0]);
        halo.setActive(false);

        const back = ui.image('Back', art, assets.art('ui', 'sort_basket_back'), { maxSize: 512 });
        ui.stretch(back);
        const inside = ui.child('Inside', art);
        ui.stretch(inside);
        const front = ui.image('Front', art, assets.art('ui', 'sort_basket_front'), { maxSize: 512 });
        ui.stretch(front);

        // 圓章：白邊、那一組的主題色、中間是那一組的封面
        const badge = ui.circle('Badge', art, 0xFFFFFF);
        ui.anchor(badge, BASKET.badge[0], BASKET.badge[1]);
        const face = ui.circle('Face', badge, deck.themeColor);
        ui.anchor(face, [0.07, 0.07], [0.93, 0.93]);
        const cover = ui.image('Cover', badge, coverOf(deck), { preserveAspect: true, maxSize: 256 });
        ui.anchor(cover, [0.13, 0.13], [0.87, 0.87]);

        // 名稱只給家長看，「顯示文字」開著才有
        const labelBox = ui.child('LabelBox', art);
        ui.anchor(labelBox, BASKET.label[0], BASKET.label[1]);
        const { label, group } = ui.tileLabel(labelBox, deck.localizedName, 30);
        ui.labelToggle(art, group, badge, BASKET.badgeWithLabel[0], BASKET.badgeWithLabel[1], BASKET.badge[0], BASKET.badge[1]);
        ui.bindSettings(label, () => label.setText(deck.localizedName));

        const basket = { deck, root, art, halo, inside, held: [], bounce: null };
        basket.pool = deck.cards;
        root.onTap(() => onBasketTapped(basket));
        return basket;
    }

    /** 籃子圖上的一點（圖的比例）在 Field 裡的位置。 */
    function basketPoint(basket, uv) {
        const side = basket.art.w;
        return ui.convert(basket.art, (uv[0] - 0.5) * side, (uv[1] - 0.5) * side, field);
    }

    /** 卡收進籃子：在卡片和籃身中間那一層加一張小圖，露出上半截。 */
    function addToBasket(basket, card) {
        const slot = Math.min(basket.held.length, BASKET.held.length - 1);
        const node = ui.image('Held', basket.inside, card.image, { preserveAspect: true, maxSize: 256 });
        const [u, v] = BASKET.held[slot], half = BASKET.heldSize / 2;
        ui.anchor(node, [u - half, v - half], [u + half, v + half]);
        node.setRot(BASKET.heldTilt[slot]);
        basket.held.push({ card, node });
    }

    function cancelHintWait() {
        if (hintWait) screen.stop(hintWait);
        hintWait = null;
    }

    /** 過 HINT_DELAY 秒還沒放對，對的籃子才亮。 */
    function hintLater(basket) {
        cancelHintWait();
        hintWait = screen.start(function* () {
            yield* VoiceService.waitForSpeech(0);   // 小熊把那一句講完才開始算
            yield HINT_DELAY;
            hintWait = null;
            if (phase !== 'waiting' || busy || !current) return;
            setHint(basket);
        });
    }

    /** 把睡著的小熊叫起來（一輪放完之後）。 */
    function wake() {
        if (!resting) return false;
        resting = false;
        return true;
    }

    function setHint(basket) {
        if (hint && hint !== basket) {
            hint.halo.setActive(false);
            if (hint.bounce) hint.art.stop(hint.bounce);
            hint.bounce = null;
            hint.art.setScale(1);
        }
        hint = basket;
        if (!basket) return;
        basket.halo.setActive(true);
        if (basket.bounce) basket.art.stop(basket.bounce);
        // 亮起來、輕輕彈兩下；亮著等到這張卡放進去為止
        basket.bounce = basket.art.start(function* () {
            const seconds = 0.9;
            let t = 0;
            while (t < seconds) {
                t += rt.time.dt;
                basket.art.setScale(1 + 0.06 * Math.abs(Math.sin(rt.clamp01(t / seconds) * Math.PI * 2)));
                yield;
            }
            basket.art.setScale(1);
            basket.bounce = null;
        });
    }

    const orderKey = list => list.map(basket => basket.deck.id).join(',');

    function applyOrder() {
        const anchors = SLOT_ANCHORS[order.length] || SLOT_ANCHORS[2];
        order.forEach((basket, i) => {
            const [min, max] = anchors[Math.min(i, anchors.length - 1)];
            ui.anchor(basket.root, min, max);
        });
    }

    /** 隨機排一個左右順序；前兩輪已經是同一個排法的話，這次一定換。 */
    function pickOrder() {
        const n = history.length;
        const stuck = n >= 2 && history[n - 1] === history[n - 2] ? history[n - 1] : null;
        for (let tries = 0; tries < 40; tries++) {
            const candidate = shuffled(baskets);
            if (stuck && orderKey(candidate) === stuck) continue;
            return candidate;
        }
        return order.slice().reverse();
    }

    /** 籃子換位置：每個籃子（連同圓章）滑到新的位置。排法沒變就什麼都不做。 */
    function* rearrange() {
        const next = pickOrder();
        history.push(orderKey(next));
        if (history.length > 4) history.shift();
        if (orderKey(next) === orderKey(order)) return;

        const before = baskets.map(basket => basketLayer.fromWorld(basket.root.toWorld(0, 0)));
        order = next;
        applyOrder();
        const offsets = baskets.map((basket, i) => {
            const after = basketLayer.fromWorld(basket.root.toWorld(0, 0));
            return { x: before[i].x - after.x, y: before[i].y - after.y };
        });
        let t = 0;
        while (t < SWAP_SECONDS) {
            t += rt.time.dt;
            const p = rt.clamp01(t / SWAP_SECONDS);
            const left = 1 - p * p * (3 - 2 * p);
            baskets.forEach((basket, i) => basket.art.setPos(offsets[i].x * left, offsets[i].y * left));
            yield;
        }
        baskets.forEach(basket => basket.art.setPos(0, 0));
    }

    // ---------- 中間那張卡 ----------

    const stageHome = () => ui.convert(stage, 0, 0, field);

    function createCard(entry) {
        const side = stage.h;
        const start = stageHome();
        const { root: node } = ui.tile('Card', field, side, side, 0xFFFFFF);
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [start.x, start.y], [side, side]);
        const thumb = ui.image('Thumb', node, entry.card.image, { preserveAspect: true, maxSize: 1024 });
        ui.inset(thumb, Math.round(side * 0.08));

        const item = { node, card: entry.card, deck: entry.deck, side, at: 'stage', locked: false };
        let anim = null, dragging = false;
        let grab = { x: 0, y: 0 }, dragStart = { x: 0, y: 0 };

        const stopAnim = () => { if (anim) node.stop(anim); anim = null; };
        item.stopAnim = stopAnim;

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

        /** 滑回卡台。途中可以再被抓起來。 */
        item.returnHome = (seconds = RETURN_SECONDS) => {
            stopAnim();
            item.at = 'stage';
            anim = node.start(function* () {
                yield* glide(item, stageHome, seconds, { scale: 1, turn: 0 });
                anim = null;
            });
        };

        /**
         * 點了卡片：左右晃一下（再念一次題目是外面做的），同時回到卡台正中間——
         * 卡可能正滑到一半被點到、或被拖了一小段，晃完一定要在原位，不然偏移會一次一次累積。
         */
        item.wiggle = () => {
            stopAnim();
            item.at = 'stage';
            anim = node.start(function* () {
                const seconds = 0.4;
                const fromX = node.posX, fromY = node.posY, fromScale = node.scaleX;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / seconds);
                    const back = 1 - Math.pow(1 - rt.clamp01(p * 2.5), 3);   // 前 0.16 秒就回到位
                    const to = stageHome();
                    node.setPos(rt.lerp(fromX, to.x, back), rt.lerp(fromY, to.y, back));
                    node.setScale(rt.lerp(fromScale, 1, back));
                    node.setRot(Math.sin(p * Math.PI * 3) * 5 * (1 - p));
                    yield;
                }
                const to = stageHome();
                node.setPos(to.x, to.y);
                node.setScale(1);
                node.setRot(0);
                anim = null;
            });
        };

        /** 正在飛、正在講結果：手指先不理。 */
        item.lock = () => {
            item.locked = true;
            dragging = false;
            stopAnim();
        };
        item.unlock = () => { item.locked = false; };

        ui.draggable(node, {
            onDown() {
                if (item.locked || busy) return;
                stopAnim();
                node.setRot(0);
                node.setScale(1.05);     // 手指一碰就有反應
            },
            onTap() {
                if (item.locked || busy) return;
                onCardTapped(item);
            },
            onCancel() {                      // 手指被系統收走（沒拖過）：放回去
                if (item.locked || busy) return;
                item.returnHome(0.15);
            },
            onBegin(e) {
                if (item.locked || busy) return;
                stopAnim();
                dragging = true;
                item.at = 'dragging';
                dragStart = { x: node.posX, y: node.posY };
                node.toFront();
                const local = field.fromWorld(e.global);
                grab = { x: node.posX - local.x, y: node.posY - local.y };
                node.setScale(1.08);
            },
            onDrag(e) {
                if (!dragging || item.locked) return;
                const local = field.fromWorld(e.global);
                node.setPos(local.x + grab.x, local.y + grab.y);
            },
            onEnd(e) {
                if (!dragging || item.locked) return;
                dragging = false;
                if (e && e.cancelled) {       // 畫面被關掉了：直接放回去
                    const at = stageHome();
                    node.setPos(at.x, at.y);
                    node.setScale(1);
                    item.at = 'stage';
                    return;
                }
                // 手抖造成的小拖曳一律當成點一下，不然看起來就是「按了沒反應」
                if (Math.hypot(node.posX - dragStart.x, node.posY - dragStart.y) < TAP_SLOP) {
                    onCardTapped(item);       // 晃一下的那段動畫會順便把卡帶回正中間
                } else {
                    onCardDropped(item, e.global);
                }
            }
        });
        return item;
    }

    /**
     * 把卡從現在的地方移到 target()（每一幀重問，籃子在彈也跟得上）。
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

    /** 卡縮小著飛進籃口，到了換成籃子裡那張小圖。 */
    function* flyInto(item, basket, seconds) {
        item.at = 'flying';
        item.node.toFront();
        const small = basket.art.w * BASKET.heldSize / item.side;
        yield* glide(item, () => basketPoint(basket, BASKET.mouth), seconds,
            { scale: small, arc: seconds >= 0.3 ? 90 : 0, ease: 'in' });
        item.node.remove();
        item.node = null;
        item.at = 'basket';
        addToBasket(basket, item.card);
    }

    // ---------- 放 ----------

    function onCardTapped(item) {
        if (busy || item !== current) {
            if (!item.locked && item.node) item.returnHome(0.15);
            return;
        }
        item.wiggle();
        mascot.react(Pose.Think, 1.2, false);
        ask();
    }

    function onBasketTapped(basket) {
        basket.root.pulse.play();
        if (resting) { wake(); return; }
        // 卡還沒出來、正在飛、小熊還在講結果：籃子只彈一下
        if (busy || !current || current.at !== 'stage') return;
        screen.start(place(current, basket, false));
    }

    function onCardDropped(item, global) {
        if (busy || item !== current) return;
        // 判定很寬：手指那一點，或卡片的中心，落在哪個籃子的框裡就算放進那個籃子
        const center = item.node.toWorld(0, 0);
        const basket = order.find(b => b.root.containsWorld(global)) || order.find(b => b.root.containsWorld(center));
        if (!basket) {
            item.returnHome();           // 拖偏了：滑回去，不出聲、不算放到另一邊
            return;
        }
        basket.root.pulse.play();
        screen.start(place(item, basket, true));
    }

    function* place(item, basket, dropped) {
        busy = true;
        cancelHintWait();
        item.lock();
        item.at = 'flying';
        if (basket.deck === item.deck) {
            yield* flyInto(item, basket, dropped ? DROP_SECONDS : FLY_SECONDS);
            yield* settled(item, basket, true);
            return;
        }

        // 放到另一邊：不是錯。卡滑回中間，對的籃子亮起來彈兩下，小熊說的跟放對時是同一句
        if (!dropped) {
            item.node.toFront();
            yield* glide(item, () => basketPoint(basket, [0.5, 0.86]), FLY_SECONDS, { scale: 0.6, arc: 90, ease: 'in' });
        }
        misses++;
        phase = 'result';
        const right = baskets.find(b => b.deck === item.deck);
        mascot.react(Pose.Surprised, 0.8, false);
        say(...lineFor(item));                  // 先只說那一句；籃子亮不亮等一下再說（hintLater）
        yield* glide(item, stageHome, RETURN_SECONDS, { scale: 1, turn: 0 });
        item.at = 'stage';
        yield Math.max(0, 0.8 - RETURN_SECONDS);
        mascot.react(Pose.Happy, 1.4, false);
        yield* VoiceService.waitForSpeech(0.3);

        if (misses >= HELP_AFTER_MISSES) {
            // 第二次：小熊幫他放進去。不響「答對了」的聲音，也不再念一次
            phase = 'helping';
            setHint(right);
            yield* flyInto(item, right, HELP_FLY_SECONDS);
            yield* settled(item, right, false);
            return;
        }
        phase = 'waiting';
        busy = false;
        item.unlock();
        hintLater(right);
    }

    /** 卡進了對的籃子。celebrate＝小孩自己放對的（小熊幫忙放的那一次不慶祝）。 */
    function* settled(item, basket, celebrate) {
        setHint(null);
        basket.root.pulse.play();
        if (celebrate && misses > 0) {
            // 自己放對的，但這一張先放到過另一邊（小熊已經講過是哪一類）：再說一次那一句，不響答對的聲音、不跳
            phase = 'result';
            mascot.react(Pose.Happy, 1.0, false);
            say(...lineFor(item));
            yield RESULT_HOLD;
            yield* VoiceService.waitForSpeech(0.4);
        } else if (celebrate) {
            phase = 'result';
            mascot.react(Pose.Happy, 1.4);
            VoiceService.playCorrect();
            lastCorrectSfx = item.card.id;
            say(...lineFor(item));
            yield RESULT_HOLD;
            yield* VoiceService.waitForSpeech(0.4);
        } else {
            yield 0.6;
        }
        yield* advance();
    }

    // ---------- 一輪 ----------

    /** 每一類同樣張數，盡量不跟上一輪重複；同一類不連續三張。 */
    function buildRound() {
        const per = Math.max(1, Math.floor(ROUND_CARDS / baskets.length));
        const picks = [];
        for (const basket of baskets) {
            const fresh = shuffled(basket.pool.filter(card => !lastRoundIds.includes(card.id)));
            const rest = shuffled(basket.pool.filter(card => lastRoundIds.includes(card.id)));
            for (const card of fresh.concat(rest).slice(0, per)) picks.push({ card, deck: basket.deck });
        }
        const threeInARow = list => list.some((e, i) => i >= 2 && e.deck === list[i - 1].deck && e.deck === list[i - 2].deck);
        let arranged = shuffled(picks);
        for (let tries = 0; tries < 60 && threeInARow(arranged); tries++) arranged = shuffled(picks);
        queue = arranged;
        index = 0;
    }

    function deal() {
        const entry = queue[index];
        misses = 0;
        cancelHintWait();
        setHint(null);
        current = createCard(entry);
        current.popIn();
        phase = 'waiting';
        busy = false;
        mascot.react(Pose.Think, 1.4, false);
        VoiceService.preload(...lineFor(entry));
        ask();
    }

    function* advance() {
        index++;
        if (index >= queue.length) {
            yield* roundEnd();
            return;
        }
        if (SWAP_EVERY_CARD) yield* rearrange();
        deal();
    }

    /** 一輪放完：小熊說「全部放好了！」，籃子裡的卡跳出來，籃子換位置，接著下一輪。是收尾，不是關卡。 */
    function* roundEnd() {
        phase = 'roundEnd';
        busy = true;
        current = null;
        mascot.react(Pose.Happy, 2.0);
        say(Prompts.named('sort_done'));
        yield 0.5;
        let nth = 0;
        for (const basket of order) {
            for (const held of basket.held) screen.start(popOut(held.node, 0.1 * nth++));
            basket.held = [];
        }
        yield 0.1 * nth + 0.45;
        yield* VoiceService.waitForSpeech(0.4);

        if (WAIT_FOR_TAP) {
            // 小熊睡著，等人點一下（小熊、籃子或畫面上任何地方）才有下一輪：玩到這裡是一個段落
            phase = 'rest';
            resting = true;
            mascot.react(Pose.Sleep, 3600, false);
            restArea.setActive(true);
            restArea.toFront();
            setButton.toFront();         // 睡著的時候大人還是可以換組合、回家
            home.toFront();
            while (resting) yield;
            restArea.setActive(false);
            mascot.react(Pose.Happy, 1.2);
            VoiceService.playTap();
            yield 0.5;
            phase = 'roundEnd';
        }

        lastRoundIds = queue.map(entry => entry.card.id);
        yield* rearrange();
        buildRound();
        phase = 'intro';
        yield 0.3;
        deal();
    }

    /** 籃子裡的一張小圖往上跳、淡掉。 */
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

    // ---------- 進來、離開 ----------

    function reset() {
        screen.stopAll();
        hintWait = null;
        if (resting) mascot.react(Pose.Idle, 0.1, false);
        resting = false;
        restArea.setActive(false);
        if (current && current.node) current.node.remove();
        for (const node of field.nodes.slice()) node.remove();
        for (const basket of baskets) basket.root.remove();
        baskets = []; order = []; history = [];
        queue = []; index = 0; lastRoundIds = [];
        current = null; misses = 0; hint = null;
        phase = 'intro'; busy = false;
    }

    /** 鈕面：現在這個組合的每一類一顆小圓（照資料的順序，不是籃子現在的左右）。 */
    function drawChips() {
        for (const node of chips.nodes.slice()) node.remove();
        if (!set) return;
        const n = set.decks.length;
        const size = CHIPS.size[n] || 1 / (n + 1), gap = CHIPS.gap[n] || 0.03;
        const left = 0.5 - (n * size + (n - 1) * gap) / 2;
        set.decks.forEach((deck, i) => {
            const x = left + i * (size + gap);
            const chip = ui.circle('Chip', chips, deck.swatch === null ? deck.themeColor : deck.swatch);
            ui.anchor(chip, [x, 0.5 - size / 2], [x + size, 0.5 + size / 2]);
            if (deck.swatch !== null) return;
            const cover = ui.image('Cover', chip, coverOf(deck), { preserveAspect: true, maxSize: 128 });
            ui.anchor(cover, [0.10, 0.10], [0.90, 0.90]);
        });
    }

    /** 照現在記著的組合開始：建籃子、排一輪、發第一張。 */
    function start() {
        set = SortSettings.current;
        setButton.setActive(!!set && SortSettings.ids.length > 1);
        drawChips();
        if (!set) return;
        baskets = set.decks.map(createBasket);
        order = shuffled(baskets);
        history = [orderKey(order)];
        applyOrder();
        buildRound();
        busy = true;
        VoiceService.preload(Prompts.named('sort_ask'), Prompts.named('sort_done'), ...set.decks.map(deck => deck.answerVoice));
        screen.start(function* () {
            yield 0.4;       // 等版面算好大小，卡台的位置才是對的
            deal();
        });
    }

    /** 換成下一種組合，記下來，馬上重排籃子、重新發牌。不會自己換，只有按住那顆鈕才換。 */
    function cycleSet() {
        VoiceService.playTap();       // 長按鈕自己有按下去的樣子，不用再彈
        if (SortSettings.ids.length < 2) return;
        SortSettings.next();
        VoiceService.stopVoice();
        reset();
        start();
    }

    screen.onEnable(() => {
        reset();
        start();
    });
    screen.onDisable(() => {
        reset();
        VoiceService.stopVoice();
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.sort.sort ----------

    screen.sort = {
        get setId() { return set ? set.id : null; },
        /** 可以選的組合（照順序）。 */
        get sets() { return SortSettings.ids; },
        /** 走跟「按住組合鈕」一樣的路。 */
        cycleSet() { cycleSet(); },
        setButtonCenter() { return toClient(setButton.toWorld(0, 0)); },
        get chips() { return chips.nodes.length; },
        /** 籃子由左到右各是哪一組。 */
        get categories() { return order.map(basket => basket.deck.id); },
        get card() { return current ? current.card.id : null; },
        get cardCategory() { return current ? current.deck.id : null; },
        get cardAt() { return current ? current.at : null; },
        get phase() { return phase; },
        get busy() { return busy; },
        get misses() { return misses; },
        get hintPending() { return !!hintWait; },
        get resting() { return resting; },
        wake: () => wake(),
        get hint() { return hint ? hint.deck.id : null; },
        get dealt() { return queue.map(entry => entry.card.id); },
        get inBaskets() {
            const out = {};
            for (const basket of baskets) out[basket.deck.id] = basket.held.map(held => held.card.id);
            return out;
        },
        get lastLine() { return lastLine.slice(); },
        get lastCorrectSfx() { return lastCorrectSfx; },
        /** 把現在這張卡放進某一類的籃子：走跟「點那個籃子」完全一樣的那條路。 */
        place(deckId) {
            const basket = baskets.find(b => b.deck.id === deckId);
            if (basket) onBasketTapped(basket);
            return !!basket;
        },
        /** 由左數第 i 個籃子、中間那張卡的中心，在瀏覽器視窗裡的座標（給測試發 PointerEvent 用）。 */
        basketCenter(i) { return order[i] ? toClient(order[i].root.toWorld(0, 0)) : null; },
        cardCenter() { return current && current.node ? toClient(current.node.toWorld(0, 0)) : toClient(stage.toWorld(0, 0)); },
        /** 版面檢查：每樣東西在螢幕上的框 [左, 上, 右, 下]（螢幕的比例），problems 正常是空的。 */
        layout() {
            const W = app.pixi.screen.width, H = app.pixi.screen.height;
            const box = node => {
                const a = node.toWorld(-node.w / 2, node.h / 2), b = node.toWorld(node.w / 2, -node.h / 2);
                return [a.x / W, a.y / H, b.x / W, b.y / H].map(n => +n.toFixed(3));
            };
            const out = { stage: box(stage), mascot: box(mascot), home: box(home), baskets: order.map(b => box(b.root)), problems: [] };
            const named = [['stage', out.stage], ['mascot', out.mascot], ['home', out.home]]
                .concat(out.baskets.map((b, i) => ['basket' + i, b]));
            if (setButton.active) {
                out.setButton = box(setButton);
                named.push(['setButton', out.setButton]);
            }
            for (const [name, b] of named) {
                if (b[0] < -0.001 || b[1] < -0.001 || b[2] > 1.001 || b[3] > 1.001) out.problems.push(name + ' 出界');
            }
            for (let i = 0; i < named.length; i++) {
                for (let j = i + 1; j < named.length; j++) {
                    const a = named[i][1], b = named[j][1];
                    if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) out.problems.push(named[i][0] + ' 壓到 ' + named[j][0]);
                }
            }
            order.forEach((b, i) => {
                if (Math.min(b.root.w, b.root.h) < 300) out.problems.push('basket' + i + ' 太小：' + Math.round(Math.min(b.root.w, b.root.h)));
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
