// 拼圖：一張圖切成幾片，底盤上淡淡地印著完整的圖當提示，碎片散在下面的托盤，
// 拖到大概的位置就會吸進去「咔」一聲。全部拼好小熊說「拼好了！」再播那張卡。
// 吸附範圍很寬（半片），2 歲半只要「放得差不多」就會成功；沒有錯、沒有計時。
// 拼好的瞬間碎片淡掉、底下的完整圖浮上來，看到的是一張完整的圖，不是幾塊有縫的。點小熊再聽一次這是什麼。
//
// 2026-12-03（使用者要的：可以自己選數量跟主題、片數多一點）：
//   - 右上角家的下面兩顆圓鈕：「幾片」（鈕上畫著現在切成幾格）與「主題」（鈕上是那個主題的封面）。
//     點了各開一面板子，選一個就關掉、馬上換一題。選了什麼會記在這台裝置上，下次進來還是那樣。
//   - 片數：2、4、6、9、16（原本是前兩回合 2 片、之後 4 片，自己會變；現在是選幾片就一直幾片，預設 4）。
//   - 主題：「全部」（每題隨機一組，顏色卡除外）、每個卡片組各一格、家長放了家人照片的話再多一格「家人」。
//   - 拼圖的圖不再是去背的卡片圖直接切：卡片圖四周是透明的，切成 9 片、16 片時角落那幾片是空白的，
//     根本看不出要放哪。所以先把卡片畫在一張簡單的風景上（天空、太陽、雲、小山、草地上的花，顏色跟著主題色走），
//     每一片上都有東西可以對。家人的照片本來就是滿版的，置中裁成正方形直接用。
import { Texture, Rectangle, CanvasSource } from '../../vendor/pixi.min.mjs';
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import * as assets from '../core/assets.js';
import { prefs, Backgrounds } from '../core/settings.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, Prompts, UsageStats } from '../core/data.js';
import { FamilyLibrary } from '../core/family.js';
import { createMascot, Pose } from '../core/mascot.js';

const C = ui.Colors;

/** 可以選的片數與切法（底盤是正方形，2 片是左右兩半、6 片是三欄兩排）。 */
const LAYOUTS = [
    { count: 2, cols: 2, rows: 1 },
    { count: 4, cols: 2, rows: 2 },
    { count: 6, cols: 3, rows: 2 },
    { count: 9, cols: 3, rows: 3 },
    { count: 16, cols: 4, rows: 4 }
];
const DEFAULT_COUNT = 4;
const ALL = 'all';            // 主題「全部」
const PiecesKey = 'babyapp.puzzle.pieces';
const ThemeKey = 'babyapp.puzzle.theme';

const NEXT_ROUND_DELAY = 2.4;
const GHOST_ALPHA = 0.28;
const PIECE_INSET = 6;        // 每片四邊露出的白邊
const PIECE_RADIUS = 20;      // 白邊的圓角；要小到圖的直角不會從圓角外面露出來（白邊 ≥ 圓角的 0.29 倍）
const TRAY_TWO_ROWS_FROM = 10; // 超過這麼多片，托盤排成兩排

// ---------- 拼圖的圖：卡片畫在一張簡單的風景上 ----------

const PICTURE = 1024;         // 合成出來的圖的邊長（像素）
const SUBJECT = 0.80;         // 卡片的主體佔整張圖多大
const css = color => '#' + color.toString(16).padStart(6, '0');

function mix(a, b, t) {
    const ch = shift => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * 風景：全部是平塗的色塊，沒有線、沒有陰影。東西故意散在四個角落與四邊，
 * 切成 4×4 時每一格都有不一樣的東西（太陽、哪一朵雲、氣球、樹、矮樹叢、哪幾朵花）。座標是 1024 見方、y 往下。
 */
function drawScene(ctx, theme) {
    const S = PICTURE;
    const sky = mix(theme, 0xFFFFFF, 0.74);
    const hill = mix(theme, 0xFFFFFF, 0.54);
    const ground = mix(theme, 0xFFFFFF, 0.34);
    const deep = mix(mix(theme, 0xFFFFFF, 0.12), C.Ink, 0.16);
    const pebble = mix(theme, 0xFFFFFF, 0.82);

    const disc = (x, y, r, color) => {
        ctx.fillStyle = css(color);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    };
    const cloud = (x, y, w) => {
        const r = w * 0.2;
        disc(x - w * 0.26, y + r * 0.35, r * 0.85, 0xFFFFFF);
        disc(x, y - r * 0.15, r * 1.2, 0xFFFFFF);
        disc(x + w * 0.28, y + r * 0.3, r * 0.95, 0xFFFFFF);
        ctx.fillRect(x - w * 0.26, y + r * 0.2, w * 0.54, r);
    };
    const flower = (x, y, r) => {
        for (let i = 0; i < 5; i++) {
            const a = i * Math.PI * 2 / 5 - Math.PI / 2;
            disc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, 0xFFFFFF);
        }
        disc(x, y, r * 0.62, 0xFFD166);
    };

    ctx.fillStyle = css(sky);
    ctx.fillRect(0, 0, S, S);

    // 天上：左上太陽、中間偏右一朵大雲、右上氣球、左右各一朵小雲
    disc(150, 150, 92, 0xFFE08A);
    cloud(500, 140, 270); // 橫跨中間兩欄：切 4×4 時最上面一排每一格都有東西
    cloud(915, 345, 170);
    cloud(120, 430, 180);
    disc(905, 120, 46, deep);
    ctx.fillStyle = css(deep);
    ctx.beginPath();
    ctx.moveTo(905, 160); ctx.lineTo(893, 182); ctx.lineTo(917, 182);
    ctx.fill();

    // 遠山：左高右低
    ctx.fillStyle = css(hill);
    ctx.beginPath();
    ctx.moveTo(0, 640);
    ctx.bezierCurveTo(250, 540, 560, 740, S, 650);
    ctx.lineTo(S, S); ctx.lineTo(0, S);
    ctx.fill();

    // 右邊一棵樹、左邊一叢矮樹
    ctx.fillStyle = css(deep);
    ctx.fillRect(934, 650, 24, 150);
    disc(946, 620, 72, deep);
    disc(60, 735, 62, deep);
    disc(150, 760, 50, deep);

    // 草地
    ctx.fillStyle = css(ground);
    ctx.beginPath();
    ctx.moveTo(0, 800);
    ctx.bezierCurveTo(300, 740, 700, 870, S, 780);
    ctx.lineTo(S, S); ctx.lineTo(0, S);
    ctx.fill();

    // 草地上：每一欄不一樣的小東西
    flower(120, 905, 26);
    disc(330, 965, 22, pebble); disc(388, 938, 14, pebble); disc(425, 978, 16, pebble);
    flower(660, 968, 20); disc(735, 985, 13, pebble);
    flower(850, 900, 22); flower(955, 965, 26);
}

/**
 * 做出這一題的圖（1024 見方的貼圖）。載不到圖回 null。
 * 用完要自己 destroy(true)——它不在 assets 的快取裡。
 */
async function composePicture(card, deck) {
    const source = await assets.texture(card.image, PICTURE);
    const img = source && source.source ? source.source.resource : null;
    if (!img) return null;
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PICTURE;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (deck.id === FamilyLibrary.DECK_ID) {
        // 照片：置中裁成正方形、鋪滿
        const side = Math.min(w, h);
        ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, PICTURE, PICTURE);
    } else {
        drawScene(ctx, deck.themeColor);
        const k = SUBJECT * PICTURE / Math.max(w, h);
        ctx.drawImage(img, PICTURE / 2 - w * k / 2, PICTURE * 0.535 - h * k / 2, w * k, h * k);
    }
    return new Texture({ source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: true }) });
}

// ---------- 小積木 ----------

/** 一個「切成幾格」的小圖：cols×rows 個圓角小方塊。鋪滿 parent 給的框。 */
function gridDiagram(parent, layout, color) {
    const box = ui.child('Diagram', parent);
    const GAP = 0.035;
    for (let row = 0; row < layout.rows; row++) {
        for (let col = 0; col < layout.cols; col++) {
            const cell = ui.rounded('Cell', box, color, 1, 9);
            ui.anchor(cell,
                [col / layout.cols + GAP, 1 - (row + 1) / layout.rows + GAP],
                [(col + 1) / layout.cols - GAP, 1 - row / layout.rows - GAP]);
        }
    }
    return box;
}

/** 一組卡的封面：有專門的封面圖用它，沒有就用第一張可玩的卡。 */
function coverOf(deck) {
    if (deck.cover) return deck.cover;
    const playable = deck.playableCards().filter(card => card.hasImage);
    return playable.length > 0 ? playable[0].image : null;
}

/** 暗掉的底＋點旁邊就關的透明鈕＋白色面板。回傳 { dim, panel }。 */
function popup(name, screen, min, max, onDismiss) {
    const dim = ui.solid(name, screen, 0x33334D, 0.5);
    ui.stretch(dim);
    ui.dismissArea(dim).onTap(onDismiss);
    const { root: panel } = ui.tile('Panel', dim, 0, 0, 0xFFFFFF);
    ui.anchor(panel, min, max);
    panel.setRaycast(true); // 點面板裡的空白不會穿過去把面板關掉
    dim.setActive(false);
    return { dim, panel };
}

// ---------- 畫面 ----------

export function create(parent, app) {
    const screen = ui.screen('PuzzleScreen', parent);
    const center = [0.5, 0.5];

    // 底盤：正方形、高度跟著螢幕走；裡面淡淡一張完整的圖當提示
    const { root: board } = ui.tile('Board', screen, 0, 0, 0xFFFFFF);
    board.setAnchors(0.5, 0.3, 0.5, 0.97);
    board.setSizeDelta(600, 0);
    board.setPos(0, 0);
    // 底盤要是正方形：寬跟著高走
    board.onUpdate(() => {
        if (Math.abs(board.w - board.h) > 0.5) board.setSizeDelta(board.h, 0);
    });

    const inner = ui.child('Inner', board);
    ui.inset(inner, ui.BORDER + 6);
    const ghost = ui.image('Ghost', inner, null, { alpha: GHOST_ALPHA, maxSize: 1024 });
    ui.stretch(ghost);

    // 托盤：底下一條，散放拼圖片（片多的時候排兩排）
    const tray = ui.child('Tray', screen);
    ui.anchor(tray, [0.08, 0.03], [0.92, 0.27]);

    // 拼圖片的父層：鋪滿整個畫面，片才能從托盤拖到底盤
    const layer = ui.child('Pieces', screen);
    ui.stretch(layer);

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());
    const mascot = createMascot(screen, [0, 1], [130, -100], 190);

    // 家的下面：幾片、主題
    const { button: countButton } = ui.roundButtonBase('CountButton', screen, 0xFFFFFF, [1, 1], [-100, -275], 124);
    const countIcon = ui.child('Icon', countButton);
    ui.anchor(countIcon, [0.27, 0.27], [0.73, 0.73]);
    const { button: themeButton, face: themeFace } =
        ui.roundButtonBase('ThemeButton', screen, C.Mint, [1, 1], [-100, -420], 124);
    const themeIcon = ui.image('Icon', themeButton, null, { preserveAspect: true, maxSize: 256 });
    ui.anchor(themeIcon, [0.2, 0.2], [0.8, 0.8]);

    // ----- 狀態 -----

    let layout = LAYOUTS.find(l => l.count === prefs.getInt(PiecesKey, DEFAULT_COUNT))
        || LAYOUTS.find(l => l.count === DEFAULT_COUNT);
    let theme = prefs.getString(ThemeKey, ALL);

    let pool = [];
    let pieces = [];
    let slices = [];      // 這一題切出來的小貼圖，換題時要丟掉
    let picture = null;   // 這一題合成出來的整張圖
    let current = null;
    let placed = 0;
    let busy = false;
    let roundToken = 0;
    let celebration = null;

    /** 現在可以選的主題：[{ id, deck }]，第一個是「全部」（deck 是 null）。 */
    function themes() {
        const list = [{ id: ALL, deck: null }];
        for (const deck of DeckLibrary.all) {
            if (deck.id === 'colors') continue; // 一顆色球切幾片沒意思
            if (deck.cards.some(card => card && card.hasImage)) list.push({ id: deck.id, deck });
        }
        const family = FamilyLibrary.deck;
        if (family) list.push({ id: family.id, deck: family });
        return list;
    }

    function buildPool() {
        const list = themes();
        // 記著的主題不見了（家人照片被刪光、卡片組拿掉了）就退回「全部」
        if (!list.some(t => t.id === theme)) theme = ALL;
        const decks = theme === ALL
            ? list.filter(t => t.deck && t.id !== FamilyLibrary.DECK_ID).map(t => t.deck)
            : [list.find(t => t.id === theme).deck];
        pool = [];
        for (const deck of decks) {
            for (const card of deck.cards) {
                if (card && card.isValid && card.hasImage) pool.push({ card, deck });
            }
        }
    }

    function refreshButtons() {
        for (const old of [...countIcon.nodes]) old.remove();
        ui.stretch(gridDiagram(countIcon, layout, C.Ink));

        const chosen = themes().find(t => t.id === theme);
        if (chosen && chosen.deck) {
            themeFace.setColor(chosen.deck.themeColor);
            themeIcon.setColor(0xFFFFFF);
            themeIcon.setImage(coverOf(chosen.deck), 256);
        } else {
            themeFace.setColor(C.Mint);
            themeIcon.setColor(C.Ink);
            themeIcon.setImage(ui.icon('cards'), 256);
        }
    }

    function setPicture(texture) {
        const old = picture;
        picture = texture;
        ghost.setTexture(texture);
        if (old) old.destroy(true);
    }

    function clearPieces() {
        for (const piece of pieces) piece.node.remove();
        pieces = [];
        for (const slice of slices) slice.destroy(false);
        slices = [];
    }

    // ---------- 一片拼圖 ----------

    /** 跟著手指走，放手時夠靠近自己的位置就吸進去、鎖住；不夠近就滑回原處。 */
    function createPiece(texture, fullW, fullH, col, row, target, rest, snapDistance, restScale, onPlaced) {
        const pw = fullW / layout.cols, ph = fullH / layout.rows;
        const node = ui.rounded('Piece', layer, C.Frame, 1, PIECE_RADIUS);
        ui.place(node, center, center, [rest.x, rest.y], [pw, ph]);
        ui.addShadow(node);
        node.setScale(restScale);

        // 只露出自己那一格（row 0 在最上面），四邊各縮一點露出白邊
        const pic = ui.image('Pic', node, null);
        ui.inset(pic, PIECE_INSET);
        const kx = texture.width / fullW, ky = texture.height / fullH;
        const frame = texture.frame;
        const slice = new Texture({
            source: texture.source,
            frame: new Rectangle(
                frame.x + (col * pw + PIECE_INSET) * kx,
                frame.y + (row * ph + PIECE_INSET) * ky,
                (pw - PIECE_INSET * 2) * kx,
                (ph - PIECE_INSET * 2) * ky)
        });
        slices.push(slice);
        pic.setTexture(slice);

        const piece = { node, isPlaced: false };
        let dragging = false, move = null;
        let grab = { x: 0, y: 0 };

        function moveTo(to, seconds, then) {
            if (move) node.stop(move);
            move = node.start(function* () {
                const fromX = node.posX, fromY = node.posY;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / seconds);
                    const eased = 1 - Math.pow(1 - p, 3);
                    node.setPos(rt.lerpUnclamped(fromX, to.x, eased), rt.lerpUnclamped(fromY, to.y, eased));
                    yield;
                }
                node.setPos(to.x, to.y);
                move = null;
                if (then) then();
            });
        }

        ui.draggable(node, {
            onBegin(e) {
                if (piece.isPlaced) return;
                if (move) { node.stop(move); move = null; }
                dragging = true;
                node.toFront();
                const local = layer.fromWorld(e.global);
                grab = { x: node.posX - local.x, y: node.posY - local.y };
                node.setScale(1.06);
            },
            onDrag(e) {
                if (!dragging) return;
                const local = layer.fromWorld(e.global);
                node.setPos(local.x + grab.x, local.y + grab.y);
            },
            onEnd() {
                if (!dragging) return;
                dragging = false;
                if (Math.hypot(node.posX - target.x, node.posY - target.y) <= snapDistance) {
                    piece.isPlaced = true;
                    node.setScale(1);
                    moveTo(target, 0.12, () => {
                        node.toBack(); // 放好的壓到最下面，不要擋住還在拖的
                        onPlaced();
                    });
                } else {
                    node.setScale(restScale);
                    moveTo(rest, 0.25, null);
                }
            }
        });
        return piece;
    }

    // ---------- 出題 ----------

    function newRound() {
        buildPool();
        if (pool.length === 0) return;
        clearPieces();
        let next = pool[rt.randomInt(0, pool.length)];
        // 不要連續兩題同一張
        for (let i = 0; i < 8 && pool.length > 1 && current && next.card === current.card; i++) {
            next = pool[rt.randomInt(0, pool.length)];
        }
        current = next;
        placed = 0;
        busy = false;
        const token = ++roundToken;

        // 上一題的圖先收掉，不要拿它當新題目的提示
        setPicture(null);
        ghost.setGAlpha(GHOST_ALPHA);
        VoiceService.preload(nameOf(current), current.deck.soundFor(current.card), Prompts.done);
        mascot.react(Pose.Think, 1.2, false);
        sayName();

        // 要等圖做好才知道怎麼切
        composePicture(current.card, current.deck).then(texture => {
            if (token !== roundToken || !screen.activeInHierarchy) {
                if (texture) texture.destroy(true);
                return;
            }
            if (!texture) {
                // 這張圖載不到（多半是沒網路又還沒存到這台裝置上）：等一下換一張
                screen.start(function* () {
                    yield 1.5;
                    if (token === roundToken) newRound();
                });
                return;
            }
            setPicture(texture);
            dealPieces(texture);
        });
    }

    function dealPieces(texture) {
        // 底盤內緣是正方形，整張圖就鋪滿它
        const fullW = inner.w, fullH = inner.h;
        const { cols, rows, count } = layout;
        const pw = fullW / cols, ph = fullH / rows;

        // 每片的正確位置（在 Pieces 那層的座標裡），要把底盤的位置換算過來
        const boardCenter = ui.convert(inner, 0, 0, layer);
        const trayCenter = ui.convert(tray, 0, 0, layer);

        const order = [];
        for (let i = 0; i < count; i++) order.push(i);
        rt.shuffle(order);

        // 托盤：片少排一排，片多排兩排；太寬或太高都整片等比縮小
        const trayRows = count >= TRAY_TWO_ROWS_FROM ? 2 : 1;
        const perRow = Math.ceil(count / trayRows);
        const STEP_X = 1.1, STEP_Y = 1.07;
        const trayScale = Math.min(1,
            (tray.w - 40) / (perRow * pw * STEP_X),
            tray.h / (trayRows * ph * STEP_Y));
        const stepX = pw * STEP_X * trayScale, stepY = ph * STEP_Y * trayScale;

        for (let k = 0; k < count; k++) {
            const index = order[k];
            const col = index % cols, row = Math.floor(index / cols);
            const target = {
                x: boardCenter.x - (cols - 1) * 0.5 * pw + col * pw,
                y: boardCenter.y + (rows - 1) * 0.5 * ph - row * ph
            };
            const trayCol = k % perRow, trayRow = Math.floor(k / perRow);
            const rest = {
                x: trayCenter.x + (trayCol - (perRow - 1) * 0.5) * stepX,
                y: trayCenter.y + ((trayRows - 1) * 0.5 - trayRow) * stepY
            };
            pieces.push(createPiece(texture, fullW, fullH, col, row, target, rest,
                Math.min(pw, ph) * 0.5, trayScale, onPiecePlaced));
        }
    }

    /** 這張卡的名字要念哪一段：家人卡有家長錄的稱呼時，稱呼放在「叫聲」的位置。 */
    function nameOf(entry) {
        return entry.card.localizedVoice
            || (entry.deck.id === FamilyLibrary.DECK_ID ? entry.card.sound : null);
    }

    function sayName() {
        if (!current) return;
        VoiceService.playSequence(nameOf(current));
    }
    mascot.onTapped(sayName);

    // ---------- 拼 ----------

    function onPiecePlaced() {
        if (busy) return;
        placed++;
        VoiceService.playTap();
        if (placed < pieces.length) return;

        busy = true;
        UsageStats.countRoundFinished();
        VoiceService.playCorrect();
        VoiceService.playSequence(Prompts.done, VoiceService.sound(current.deck.soundFor(current.card)),
            current.card.localizedVoice);
        mascot.react(Pose.Happy, NEXT_ROUND_DELAY);
        celebration = screen.start(celebrate());
    }

    function* celebrate() {
        // 先把碎片的白邊與縫隙淡掉、底下的完整圖浮上來：拼好的那一刻是一張完整的圖，不是幾塊拼起來的
        const MERGE = 0.4;
        let t = 0;
        while (t < MERGE) {
            t += rt.time.dt;
            const p = rt.clamp01(t / MERGE);
            for (const piece of pieces) piece.node.alpha = 1 - p;
            ghost.setGAlpha(rt.lerp(GHOST_ALPHA, 1, p));
            yield;
        }
        for (const piece of pieces) piece.node.setActive(false);

        // 整塊底盤彈一下
        const DURATION = 0.8;
        t = 0;
        while (t < DURATION) {
            t += rt.time.dt;
            const p = rt.clamp01(t / DURATION);
            board.setScale(1 + 0.04 * Math.sin(p * Math.PI));
            yield;
        }
        board.setScale(1);
        yield Math.max(0, NEXT_ROUND_DELAY - DURATION - MERGE);
        yield* VoiceService.waitForSpeech(0.5);
        celebration = null;
        newRound();
    }

    /** 選了別的片數或主題：手上這一題不玩了，馬上出新的一題。 */
    function restart() {
        if (celebration) { screen.stop(celebration); celebration = null; }
        board.setScale(1);
        VoiceService.stopVoice();
        refreshButtons();
        newRound();
    }

    // ---------- 選幾片 ----------

    const countPopup = popup('CountPicker', screen, [0.1, 0.32], [0.9, 0.76], closePopups);
    const countStrip = ui.child('Strip', countPopup.panel);
    ui.inset(countStrip, ui.BORDER + 16);
    ui.evenStrip(countStrip, true, 14, 60);
    const countTiles = LAYOUTS.map(choice => {
        const { root, fill } = ui.tile('Count' + choice.count, countStrip, 230, 230, Backgrounds[0].color);
        root.setRaycast(true);
        ui.addPulse(root);
        const diagram = gridDiagram(root, choice, C.Ink);
        ui.anchor(diagram, [0.2, 0.2], [0.8, 0.8]);
        // 數字只給家長看
        const { group } = ui.tileLabel(root, String(choice.count), 40);
        ui.labelToggle(root, group, diagram, [0.25, 0.33], [0.75, 0.83], [0.2, 0.2], [0.8, 0.8]);
        root.onTap(() => {
            root.pulse.play();
            VoiceService.playTap();
            closePopups();
            if (choice === layout) return;
            layout = choice;
            prefs.set(PiecesKey, choice.count);
            restart();
        });
        return { choice, fill };
    });

    // ---------- 選主題 ----------

    const themePopup = popup('ThemePicker', screen, [0.07, 0.08], [0.93, 0.92], closePopups);
    const themeGrid = ui.child('Grid', themePopup.panel);
    ui.inset(themeGrid, ui.BORDER + 20);
    ui.responsiveGrid(themeGrid, 28, 300);
    let themeTiles = [];

    function themeTile(entry) {
        const deck = entry.deck;
        const { root } = ui.tile('Theme_' + entry.id, themeGrid, 300, 300, deck ? deck.themeColor : C.Mint);
        root.setRaycast(true);
        ui.addPulse(root);
        // 現在選的那一格是深色的邊
        if (entry.id === theme) root.setColor(C.Ink);

        const cover = deck
            ? ui.image('Cover', root, coverOf(deck), { preserveAspect: true, maxSize: 512 })
            : ui.image('Cover', root, ui.icon('cards'), { tint: C.Ink, preserveAspect: true, maxSize: 256 });
        const big = deck ? 0.1 : 0.22;
        const { group } = ui.tileLabel(root, deck ? deck.localizedName : Strings.get('puzzle_all'), 44);
        ui.labelToggle(root, group, cover, [0.14, 0.3], [0.86, 0.92], [big, big], [1 - big, 1 - big]);

        root.onTap(() => {
            root.pulse.play();
            VoiceService.playTap();
            closePopups();
            if (entry.id === theme) return;
            theme = entry.id;
            prefs.set(ThemeKey, theme);
            restart();
        });
        return root;
    }

    function closePopups() {
        countPopup.dim.setActive(false);
        themePopup.dim.setActive(false);
    }

    countButton.onTap(() => {
        countButton.pulse.play();
        VoiceService.playTap();
        for (const tile of countTiles) {
            tile.fill.setColor(tile.choice === layout ? C.Sun : Backgrounds[0].color);
        }
        countPopup.dim.setActive(true);
        countPopup.dim.toFront();
    });

    themeButton.onTap(() => {
        themeButton.pulse.play();
        VoiceService.playTap();
        // 每次打開重做一遍：語言、家人照片、現在選的是哪一個都可能變了
        for (const tile of themeTiles) tile.remove();
        themeTiles = themes().map(themeTile);
        themePopup.dim.setActive(true);
        themePopup.dim.toFront();
    });

    // ---------- 開關 ----------

    screen.onEnable(() => {
        buildPool();
        refreshButtons();
        closePopups();
        busy = false;
        screen.start(function* () {
            yield 0.3;
            newRound();
        });
    });
    screen.onDisable(() => {
        screen.stopAll();
        celebration = null;
        roundToken++;
        clearPieces();
        setPicture(null);
        closePopups();
        board.setScale(1);
        VoiceService.stopVoice();
    });

    /** 檢查用。 */
    screen.puzzle = {
        get layout() { return layout; },
        get theme() { return theme; },
        get pieces() { return pieces; },
        get current() { return current; },
        get picture() { return picture; }
    };
    return screen;
}
