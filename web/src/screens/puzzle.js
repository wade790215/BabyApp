// 拼圖：一張卡片圖切成 2×2 四片，底盤上淡淡地印著完整的圖當提示，
// 四片散在下面的托盤，拖到大概的位置就會吸進去「咔」一聲。全部拼好小熊說「拼好了！」再播那張卡。
// 吸附範圍很寬（半片），2 歲半只要「放得差不多」就會成功；沒有錯、沒有計時。
// 拼好的瞬間碎片淡掉、底下的完整圖浮上來，看到的是一張完整的圖，不是四塊有縫的。
// 前兩回合只切 2 片（左右），之後 4 片。點小熊再聽一次這是什麼。
// 對應 Unity 的 PuzzleScreen ＋ PuzzlePiece ＋ Builder 的 CreatePuzzleScreen。
// Unity 那邊每片是「整張圖＋遮罩」；這裡直接從同一張貼圖切一塊出來用，結果一樣、比較省。
import { Texture, Rectangle } from '../../vendor/pixi.min.mjs';
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, Prompts, UsageStats } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';

const EASY_ROUNDS = 2;        // 拼好幾回合之後從 2 片變 4 片
const NEXT_ROUND_DELAY = 2.4;
const GHOST_ALPHA = 0.28;
const PIECE_INSET = ui.BORDER * 0.6;

export function create(parent, app) {
    const screen = ui.screen('PuzzleScreen', parent);

    // 底盤：正方形、高度跟著螢幕走；裡面淡淡一張完整的圖當提示
    const { root: board } = ui.tile('Board', screen, 0, 0, 0xFFFFFF);
    board.setAnchors(0.5, 0.3, 0.5, 0.97);
    board.setSizeDelta(600, 0);
    board.setPos(0, 0);
    // 底盤要是正方形：寬跟著高走（Unity 那邊寬固定 600，在矮螢幕上會變成橫的長方形、圖被拉寬）
    board.onUpdate(() => {
        if (Math.abs(board.w - board.h) > 0.5) board.setSizeDelta(board.h, 0);
    });

    const inner = ui.child('Inner', board);
    ui.inset(inner, ui.BORDER + 6);
    const ghost = ui.image('Ghost', inner, null, { alpha: GHOST_ALPHA, maxSize: 1024 });
    ui.stretch(ghost);

    // 托盤：底下一條，散放拼圖片
    const tray = ui.child('Tray', screen);
    ui.anchor(tray, [0.08, 0.03], [0.92, 0.27]);

    // 拼圖片的父層：鋪滿整個畫面，片才能從托盤拖到底盤
    const layer = ui.child('Pieces', screen);
    ui.stretch(layer);

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());
    const mascot = createMascot(screen, [0, 1], [130, -100], 190);

    let pool = [];
    let pieces = [];
    let slices = [];      // 這一題切出來的小貼圖，換題時要丟掉
    let current = null;
    let placed = 0;
    let roundsDone = 0;
    let busy = false;
    let roundToken = 0;

    function buildPool() {
        pool = [];
        for (const deck of DeckLibrary.all) {
            if (deck.id === 'colors') continue; // 一顆色球切四片沒意思
            for (const card of deck.cards) {
                if (card && card.hasImage) pool.push({ card, deck });
            }
        }
    }

    function clearPieces() {
        for (const piece of pieces) piece.node.remove();
        pieces = [];
        for (const slice of slices) slice.destroy(false);
        slices = [];
    }

    // ---------- 一片拼圖 ----------

    /** 跟著手指走，放手時夠靠近自己的位置就吸進去、鎖住；不夠近就滑回原處。 */
    function createPiece(texture, fullW, fullH, col, row, cols, rows, target, rest, snapDistance, restScale, onPlaced) {
        const pw = fullW / cols, ph = fullH / rows;
        const node = ui.rounded('Piece', layer, ui.Colors.Frame);
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [rest.x, rest.y], [pw, ph]);
        ui.addShadow(node);
        node.setScale(restScale);

        // 只露出自己那一格（row 0 在最上面），四邊各縮一點露出白邊
        const pic = ui.image('Pic', node, null);
        ui.inset(pic, PIECE_INSET);
        if (texture) {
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
        }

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
        if (pool.length === 0) return;
        clearPieces();
        current = pool[rt.randomInt(0, pool.length)];
        placed = 0;
        busy = false;
        const token = ++roundToken;

        ghost.setGAlpha(GHOST_ALPHA);
        VoiceService.preload(current.card.localizedVoice, current.deck.soundFor(current.card), Prompts.done);
        mascot.react(Pose.Think, 1.2, false);
        sayName();

        // 要等圖載好才知道怎麼切
        ghost.setImage(current.card.image, 1024).then(texture => {
            if (token !== roundToken || !screen.activeInHierarchy) return;
            dealPieces(texture);
        });
    }

    function dealPieces(texture) {
        // 底盤內緣是正方形，整張圖就鋪滿它
        const fullW = inner.w, fullH = inner.h;
        // 前幾回合只切左右兩片，之後 2×2
        const cols = 2;
        const rows = roundsDone < EASY_ROUNDS ? 1 : 2;
        const pw = fullW / cols, ph = fullH / rows;

        // 每片的正確位置（在 Pieces 那層的座標裡），要把底盤的位置換算過來
        const boardCenter = ui.convert(inner, 0, 0, layer);
        const trayCenter = ui.convert(tray, 0, 0, layer);

        const count = cols * rows;
        const order = [];
        for (let i = 0; i < count; i++) order.push(i);
        rt.shuffle(order);

        const trayScale = Math.min(1, (tray.w - 40) / (count * pw * 1.1), tray.h / ph);
        const trayStep = pw * 1.1 * trayScale;
        const trayStart = -(count - 1) * trayStep * 0.5;

        for (let k = 0; k < count; k++) {
            const index = order[k];
            const col = index % cols, row = Math.floor(index / cols);
            const target = {
                x: boardCenter.x - (cols - 1) * 0.5 * pw + col * pw,
                y: boardCenter.y + (rows - 1) * 0.5 * ph - row * ph
            };
            const rest = { x: trayCenter.x + trayStart + k * trayStep, y: trayCenter.y };
            pieces.push(createPiece(texture, fullW, fullH, col, row, cols, rows, target, rest,
                pw * 0.5, trayScale, onPiecePlaced));
        }
    }

    function sayName() {
        if (!current) return;
        VoiceService.playSequence(current.card.localizedVoice);
    }
    mascot.onTapped(sayName);

    // ---------- 拼 ----------

    function onPiecePlaced() {
        if (busy) return;
        placed++;
        VoiceService.playTap();
        if (placed < pieces.length) return;

        busy = true;
        roundsDone++;
        UsageStats.countRoundFinished();
        VoiceService.playCorrect();
        VoiceService.playSequence(Prompts.done, VoiceService.sound(current.deck.soundFor(current.card)),
            current.card.localizedVoice);
        mascot.react(Pose.Happy, NEXT_ROUND_DELAY);
        screen.start(celebrate());
    }

    function* celebrate() {
        // 先把碎片的白邊與縫隙淡掉、底下的完整圖浮上來：拼好的那一刻是一張完整的圖，不是四塊拼起來的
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
        newRound();
    }

    screen.onEnable(() => {
        buildPool();
        busy = false;
        screen.start(function* () {
            yield 0.3;
            newRound();
        });
    });
    screen.onDisable(() => {
        screen.stopAll();
        roundToken++;
        clearPieces();
        board.setScale(1);
        VoiceService.stopVoice();
    });

    return screen;
}
