// 選主題＝書房的大書櫃（2026-12-14 場景式首頁第二階段）。從客廳的書櫃拉近進來：一整面書櫃，每一組卡是一本封面朝外的書，
// 點一本，書飛到中間放大、進卡片頁；從卡片頁回來，那本書再飛回架子上。右邊站著小熊（點牠開心一下，不能拖），右上角長按回客廳。
//
// 背景（空的書櫃）是工具畫的：python tools/paper-scenes.py home library，位置在 modules/age2-4/routinerig.js 的 home.library——
// bg 背景、bear 小熊站的框、slots 三層架子空著的那一塊（上、中、下）。書是這裡照 DeckLibrary 排上去的，所以加一組卡不用重畫：
// 每層幾本＝max(3, ceil(本數 / 3))，每層平均分開；排不下就整層一起縮（縮到最短邊小於 MIN_BOOK 會在 layout().problems 講）。
// 家人卡不在 DeckLibrary 裡，有可以玩的格子時是最後一本。
//
// 房間的鋪法跟照顧小熊、首頁一樣：照螢幕的高放滿，4:3 的平板左右裁掉一點，比 16:9 寬的手機兩邊接鏡像。
// 位置表不見的時候（不該發生）退回原本的格子排法——這一頁是卡片唯一的入口，不能因為少一張圖就進不去。
//
// 除錯：app.screens.deckpick.shelf（books、family、rows、opened、busy、center(deckId)、tap(deckId)、layout().problems）。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { AppSettings } from '../../../core/settings.js';
import { DeckLibrary } from '../../../core/data.js';
import { FamilyLibrary } from '../../../core/family.js';
import { RoutineRig } from '../routinerig.js';
import { createMascot, Pose } from '../../../core/mascot.js';

const C = ui.Colors;
const BG_SIZE = 2048;
export const WALL = 0xFBEFE0;      // 書房的牆（tools/paper-scenes/props-home.js 的 PALETTES.library.wall）：進出這一頁的時候幕用這個顏色

// 都是起始值，等使用者和小孩看過再調
const BOOK_H = 0.88;               // 書的高＝那一層的高的幾成
const BOOK_ASPECT = 1.0;           // 書的寬 ÷ 高（封面朝外的方形硬頁書；越寬越好點）
const ROW_FILL = 0.96;             // 一層最多用掉幾成的寬
const MAX_GAP = 0.6;               // 書跟書中間最多空幾本書寬
const MIN_BOOK = 150;              // 書的最短邊小於這個（版面單位）就該換四層的書櫃了
const FLY = 0.35;                  // 書飛到中間／飛回架子幾秒
const OPEN_SCALE = 2.3;            // 飛到中間時放大幾倍
const ARRIVE_ZOOM = 1.08;          // 從客廳進來：整個房間從這個倍率縮回 1
const ARRIVE = 0.3;                // 幕掀開幾秒
const BG_WAIT = 3;                 // 背景圖最多等幾秒（等不到就先掀幕）

const darker = (color, by) => {
    const k = 1 - by;
    return (Math.round(((color >> 16) & 255) * k) << 16) | (Math.round(((color >> 8) & 255) * k) << 8) | Math.round((color & 255) * k);
};

/** 封面圖：沒有專門的封面就用這一組第一張可以玩的卡。 */
function coverOf(deck) {
    if (deck.cover) return deck.cover;
    const playable = deck.playableCards();
    return playable.length > 0 ? playable[0].image : null;
}

/** 一本書：書皮是主題色、左邊一條深一階的書背、裡面一塊白色的面放封面圖；「顯示文字」開著時下面多一條名稱。 */
function makeBook(parent, deck) {
    const root = ui.child('Book_' + deck.id, parent);
    root.setRaycast(true);
    const shadow = ui.rounded('Shadow', root, 0x6A4A26, 0.16, 14);
    ui.anchor(shadow, [0.03, -0.035], [0.97, 0.06]);
    const cover = ui.stretch(ui.rounded('Cover', root, deck.themeColor, 1, 18));
    const spine = ui.rounded('Spine', cover, darker(deck.themeColor, 0.14), 1, 18);
    ui.anchor(spine, [0, 0], [0.1, 1]);
    const face = ui.rounded('Face', cover, C.Frame, 1, 14);
    ui.anchor(face, [0.14, 0.06], [0.95, 0.94]);
    const art = ui.image('Art', face, coverOf(deck), { preserveAspect: true, maxSize: 512 });
    const { label, group } = ui.tileLabel(root, deck.localizedName, 30);
    ui.bindSettings(label, () => label.setText(deck.localizedName));
    ui.labelToggle(root, group, art, [0.06, 0.26], [0.94, 0.96], [0.06, 0.06], [0.94, 0.94]);
    return root;
}

/** 位置表不見時的保底：原本的格子（每組一格封面）。 */
function deckTile(parent, deck, onChosen) {
    const { root } = ui.tile('DeckButton_' + deck.id, parent, 400, 400, deck.themeColor);
    root.setRaycast(true);
    ui.addPulse(root);
    const cover = ui.image('Cover', root, coverOf(deck), { preserveAspect: true, maxSize: 512 });
    ui.anchor(cover, [0.14, 0.3], [0.86, 0.92]);
    const { label, group } = ui.tileLabel(root, deck.localizedName);
    ui.bindSettings(label, () => label.setText(deck.localizedName));
    ui.labelToggle(root, group, cover, [0.14, 0.3], [0.86, 0.92], [0.1, 0.1], [0.9, 0.9]);
    root.onTap(() => { root.pulse.play(); VoiceService.playTap(); onChosen(deck); });
    return root;
}

export function create(parent, app) {
    const screen = ui.screen('DeckPickScreen', parent);
    const rig = (RoutineRig.home || {}).library || null;
    const ready = !!(rig && rig.bg && rig.slots && rig.slots.length >= 3 && rig.bear);

    if (!ready) {
        console.warn('deckpick：位置表裡沒有書房（RoutineRig.home.library），先用格子排');
        const grid = ui.child('DeckGrid', screen);
        ui.anchor(grid, [0.06, 0.05], [0.94, 0.9]);
        ui.responsiveGrid(grid);
        const { button: home } = ui.homeButton(screen);
        home.onTriggered(() => app.goHome());
        const mascot = createMascot(screen, [0, 1], [130, -100], 190);
        const chosen = d => { mascot.react(Pose.Happy, 0.8); app.openDeck(d); };
        let version = -2;
        const tiles = [];
        screen.onEnable(() => {
            if (version === FamilyLibrary.version) return;
            version = FamilyLibrary.version;
            for (const t of tiles.splice(0)) t.remove();
            for (const deck of DeckLibrary.all) tiles.push(deckTile(grid, deck, chosen));
            if (FamilyLibrary.deck) tiles.push(deckTile(grid, FamilyLibrary.deck, chosen));
        });
        screen.shelf = { fallback: true, get books() { return tiles.map(t => t.name.replace('DeckButton_', '')); }, layout() { return { problems: ['位置表裡沒有書房'] }; } };
        return screen;
    }

    // 建立順序就是疊放順序：背景 → 架上的書 → 小熊 → 飛起來的那一本 → 回家鈕
    const stage = ui.stretch(ui.child('Stage', screen));
    const room = ui.child('Room', stage);
    const bg = ui.stretch(ui.image('Bg', room, null, { maxSize: BG_SIZE }));
    const bgSides = ui.mirroredSides(bg);
    bg.setRaycast(true);          // 房間蓋住整個螢幕：點擊不要漏到後面那層會動的背景
    const shelfLayer = ui.stretch(ui.child('Books', room));
    const mascot = createMascot(room, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 512 });
    ui.anchor(mascot, [rig.bear[0], rig.bear[1]], [rig.bear[2], rig.bear[3]]);
    mascot.onTapped(() => { if (!busy) mascot.react(Pose.Happy, 0.8); });
    const flyLayer = ui.stretch(ui.child('Flying', room));
    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());

    const bgPath = assets.art('routines', rig.bg);
    let bgLoading = null;
    let books = [];               // { deck, node, box: [u0, v0, u1, v1] }
    let rows = [];
    let version = -2;
    let busy = false;
    let opened = null;            // 上一次點開的那一本（deck.id）：從卡片頁回來的時候從中間飛回架子
    let zoom = 1;

    function fitRoom() {
        const k = stage._h / 900;
        room.anchorMin.x = room.anchorMin.y = room.anchorMax.x = room.anchorMax.y = 0.5;
        room.pivotUV.x = room.pivotUV.y = 0.5;
        room.anchoredPosition.x = room.anchoredPosition.y = 0;
        room.sizeDelta.x = 1600 * k;
        room.sizeDelta.y = 900 * k;
        bgSides.fit(1600 * k, stage._w);
    }
    stage.layoutFn = fitRoom;

    const setZoom = s => { zoom = s; room.setScale(s, s); };

    /** 把書排上架：每層平均分開、貼著那一層的底。 */
    function arrange(decks) {
        for (const b of books) b.node.remove();
        books = [];
        rows = [];
        const n = decks.length;
        const perRow = Math.max(3, Math.ceil(n / rig.slots.length));
        for (let r = 0, i = 0; r < rig.slots.length && i < n; r++) {
            const slot = rig.slots[r], line = decks.slice(i, i + perRow), m = line.length;
            i += m;
            rows.push(m);
            let h = slot.h * BOOK_H, w = h * 900 / 1600 * BOOK_ASPECT;         // 都是場景的比例（u 是寬的幾成、v 是高的幾成）
            const fit = slot.w * ROW_FILL / (m * w);
            if (fit < 1) { h *= fit; w *= fit; }
            const gap = Math.min(w * MAX_GAP, (slot.w - m * w) / (m + 1));
            const u0 = slot.u - (m * w + (m - 1) * gap) / 2, v0 = slot.v + slot.h * 0.02;
            line.forEach((deck, c) => {
                const box = [u0 + c * (w + gap), v0, u0 + c * (w + gap) + w, v0 + h];
                const node = makeBook(shelfLayer, deck);
                ui.addPulse(node);
                ui.anchor(node, [box[0], box[1]], [box[2], box[3]]);
                const book = { deck, node, box };
                node.onTap(() => choose(book));
                books.push(book);
            });
        }
    }

    /** 書現在離自己的格子多遠、多大（k = 0 在架上、1 在畫面正中間放大）。 */
    function float(book, k) {
        const cu = (book.box[0] + book.box[2]) / 2, cv = (book.box[1] + book.box[3]) / 2;
        book.node.setPos((0.5 - cu) * room._w * k, (0.52 - cv) * room._h * k);
        const s = 1 + (OPEN_SCALE - 1) * k;
        book.node.setScale(s, s);
    }
    function settle(book) {
        float(book, 0);
        if (book.node.parent !== shelfLayer) book.node.setParent(shelfLayer);
    }
    const ease = p => p * p * (3 - 2 * p);

    function choose(book) {
        if (busy || !screen.activeInHierarchy) return;
        VoiceService.playTap();
        if (!app.has('deck')) { book.node.pulse.play(); return; }               // 卡片頁載不進來（不該發生）：彈一下就好，不要把幕蓋上去掀不開
        busy = true;
        app.veil.block(true);                                                   // 從這裡開始什麼都點不到（換畫面的時候自己解除）
        VoiceService.playEffect('page', 1);
        mascot.react(Pose.Happy, 0.8);
        book.node.setParent(flyLayer);                                          // 飛的時候疊在別的書和小熊前面
        screen.start(function* () {
            let t = 0, veiled = false;
            while (t < FLY) {
                t += rt.time.dt;
                float(book, ease(rt.clamp01(t / FLY)));
                if (!veiled && t >= FLY * 0.5) {                                // 後半段蓋上卡片頁的底色
                    veiled = true;
                    app.veil.fade(1, FLY * 0.5, AppSettings.backgroundColor);
                }
                yield;
            }
            float(book, 1);
            opened = book.deck.id;
            app.openDeck(book.deck);
        });
    }

    screen.holdsVeil = true;
    screen.veilColor = () => WALL;

    screen.onEnable(() => {
        busy = false;
        setZoom(1);
        bgLoading = bgSides.set(bgPath, BG_SIZE);
        fitRoom();
        if (version !== FamilyLibrary.version) {                                // 第一次進來，或家長改過家人卡：重排
            version = FamilyLibrary.version;
            const decks = [...DeckLibrary.all];
            if (FamilyLibrary.deck) decks.push(FamilyLibrary.deck);
            arrange(decks);
        }
        for (const b of books) settle(b);
        // 飛回架子的是剛剛在看的那一組（卡片頁滑到底會自己接下一組，不一定是點開的那一本）
        const seen = app.previous === 'deck' && app.screens.deck && app.screens.deck.deckId;
        const back = opened ? books.find(b => b.deck.id === (seen || opened)) || books.find(b => b.deck.id === opened) : null;
        opened = null;
        if (app.veil.alpha <= 0) return;                                        // 不是從幕後面進來的（?show=）：直接就是擺好的樣子
        if (back) { back.node.setParent(flyLayer); float(back, 1); } else setZoom(ARRIVE_ZOOM);
        busy = true;
        screen.start(function* () {
            yield Promise.race([Promise.resolve(bgLoading), new Promise(done => setTimeout(done, BG_WAIT * 1000))]);
            app.veil.release(ARRIVE);
            let t = 0;
            while (t < FLY) {
                t += rt.time.dt;
                const p = ease(rt.clamp01(t / FLY));
                if (back) float(back, 1 - p); else setZoom(ARRIVE_ZOOM + (1 - ARRIVE_ZOOM) * p);
                yield;
            }
            if (back) settle(back);
            setZoom(1);
            busy = false;
        });
    });
    screen.onDisable(() => {
        busy = false;
        setZoom(1);
        for (const b of books) settle(b);
    });

    const boxOf = node => {
        const r = node.rect, a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    };
    screen.shelf = {
        get books() { return books.map(b => b.deck.id); },
        get family() { return !!FamilyLibrary.deck && books.some(b => b.deck === FamilyLibrary.deck); },
        get rows() { return rows.slice(); },
        get opened() { return opened; },
        get busy() { return busy; },
        get zoom() { return zoom; },
        center(deckId) {
            const b = books.find(x => x.deck.id === deckId);
            if (!b) return null;
            const r = b.node.rect;
            return b.node.toWorld(r.centerX, r.centerY);
        },
        tap(deckId) {
            const b = books.find(x => x.deck.id === deckId);
            if (b) choose(b);
            return !!b;
        },
        layout() {
            ui.flushLayout();
            const problems = [];
            const boxes = books.map(b => ({ id: b.deck.id, ...boxOf(b.node), units: Math.round(Math.min(b.node._w, b.node._h) * 900 / Math.max(1, room._h)) }));
            const bear = boxOf(mascot), homeBox = boxOf(home), view = boxOf(stage);
            const hit = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
            boxes.forEach((a, i) => {
                if (a.units < MIN_BOOK) problems.push(a.id + ' 太小（最短邊 ' + a.units + '，要 ' + MIN_BOOK + ' 以上）：書太多了，該換四層的書櫃');
                if (a.x0 < view.x0 - 1 || a.x1 > view.x1 + 1 || a.y0 < view.y0 - 1 || a.y1 > view.y1 + 1) problems.push(a.id + ' 超出螢幕');
                if (hit(a, homeBox)) problems.push(a.id + ' 撞到回家鈕');
                const cx = (a.x0 + a.x1) / 2, cy = (a.y0 + a.y1) / 2;
                if (cx > bear.x0 && cx < bear.x1 && cy > bear.y0 && cy < bear.y1) problems.push(a.id + ' 的正中間被小熊擋住');
                for (let j = i + 1; j < boxes.length; j++) if (hit(a, boxes[j])) problems.push(a.id + ' 和 ' + boxes[j].id + ' 疊在一起');
            });
            if (bear.x0 < view.x0 - 1 || bear.x1 > view.x1 + 1) problems.push('小熊超出螢幕');
            return { books: boxes, bear, home: homeBox, problems };
        }
    };
    return screen;
}
