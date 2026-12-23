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
//
// 2026-12-04（使用者要的：不要正方形，要真的拼圖的形狀）：
//   - 每一片是有凸有凹的拼圖形狀，凹凸每一題隨機產生（哪邊凸、凸的位置與胖瘦都不一樣），最外圈是平的。
//     每片各畫成一張小圖（canvas：照形狀剪出那一塊、描白邊、帶一點影子），不是從大圖切一個長方形。
//     抓得到的範圍還是那一格的方框（凸出去的小耳朵抓不到、凹進來的地方抓得到），放不放得進去也是看那一格的中心。
//   - 凸出去的耳朵讓每一片要佔的地方變成 1.6 倍，原本底下那一條托盤放不下大的片。
//     現在碎片散在板子的左邊、右邊、下面三塊空位（避開小熊與右上的三顆鈕），
//     自動找「放得下所有片」的最大尺寸，位置每題隨機。
import { Texture, CanvasSource } from '../../../../vendor/pixi.min.mjs';
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { prefs, Backgrounds } from '../../../core/settings.js';
import { readLevel, PUZZLE_PIECES_KEY } from '../agelevels.js';
import { Strings } from '../../../core/strings.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, Prompts } from '../../../core/data.js';
import { FamilyLibrary } from '../../../core/family.js';
import { createMascot, Pose } from '../../../core/mascot.js';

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
const PiecesKey = PUZZLE_PIECES_KEY;   // 年齡開關也會寫這個鍵（agelevels.js）
const ThemeKey = 'babyapp.puzzle.theme';

const NEXT_ROUND_DELAY = 2.4;
const GHOST_ALPHA = 0.28;

// 拼圖片的形狀。單位 u ＝一格比較短的那一邊。
const TAB_MIN = 0.08, TAB_MAX = 0.09; // 耳朵的大小（耳朵凸出去大約是它的 3 倍）
const TAB_JITTER = 0.03;              // 每個耳朵隨機歪一點、胖瘦不一樣
const TAB_REACH = 0.30;               // 耳朵最多凸出去多遠（＝ 3 × TAB_MAX ＋ TAB_JITTER），排位置時要留的空間
const OUTLINE = 12;                   // 白邊的粗細（合成圖的像素；一半在形狀外面）
const SHADOW_BLUR = 14, SHADOW_DROP = 6;
// 碎片放的地方要避開的東西（畫布單位，從螢幕上緣往下算）
const MASCOT_BOTTOM = 215;            // 左上角的小熊
const BUTTONS_BOTTOM = 500;           // 右上角的家、幾片、主題三顆鈕
const MIN_REST_SCALE = 0.25;
const BOARD_INSET = ui.BORDER + 6;    // 圖離板子的外緣多遠（白邊多寬）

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

/** 一個圓角的正方形（邊長 side、圓角 r），畫進 ctx 現在的路徑。不用 ctx.roundRect：舊一點的 iPad 沒有。 */
function roundedSquare(ctx, side, r) {
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.arcTo(side, 0, side, side, r);
    ctx.arcTo(side, side, 0, side, r);
    ctx.arcTo(0, side, 0, 0, r);
    ctx.arcTo(0, 0, side, 0, r);
    ctx.closePath();
}

/**
 * 做出這一題的圖（1024 見方的貼圖）。載不到圖回 null。
 * corner＝四個角要修成多圓（這張圖上的像素）：板子是圓角的，圖的角是尖的話會戳出去。
 * 用完要自己 destroy(true)——它不在 assets 的快取裡。
 */
async function composePicture(card, deck, corner) {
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
    if (corner > 0) {
        // 只留圓角正方形裡面的：四個角變透明
        ctx.globalCompositeOperation = 'destination-in';
        roundedSquare(ctx, PICTURE, corner);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
    }
    return new Texture({ source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: true }) });
}

// ---------- 拼圖片的形狀 ----------

/**
 * 一條兩片之間的邊：從 (ax, ay) 到 (bx, by)，中間一個耳朵，往哪一邊凸是隨機的。
 * 回傳 12 個點：起點、耳朵開始、三段貝茲曲線各三個點、終點。整串倒過來念就是反方向走同一條邊，
 * 所以相鄰兩片用的是同一條線，一片凸出去的地方剛好是另一片凹進來的地方。
 * 耳朵的大小用 u（一格的短邊）算，不跟著邊長拉長：長方形的格子（2 片、6 片）耳朵才不會變成扁的。
 */
function makeEdge(ax, ay, bx, by, u) {
    const length = Math.hypot(bx - ax, by - ay);
    const dx = (bx - ax) / length, dy = (by - ay) / length;
    const side = Math.random() < 0.5 ? 1 : -1;
    const t = rt.lerp(TAB_MIN, TAB_MAX, Math.random());
    const jitter = () => (Math.random() * 2 - 1) * TAB_JITTER;
    const a = jitter(), b = jitter(), c = jitter(), d = jitter(), e = jitter();
    // 邊比 u 長的時候，耳朵可以不在正中間
    const shift = (Math.random() * 2 - 1) * (length - u) * 0.3;
    const mx = (ax + bx) / 2 + dx * shift, my = (ay + by) / 2 + dy * shift;
    // along：沿著邊走（0～1 是耳朵那一段），out：往旁邊凸出去多少
    const at = (along, out) => [
        mx + dx * (along - 0.5) * u - dy * out * u * side,
        my + dy * (along - 0.5) * u + dx * out * u * side
    ];
    return [
        [ax, ay], at(0, 0),
        at(0.2, a), at(0.5 + b + d, -t + c), at(0.5 - t + b, t + c),
        at(0.5 - 2 * t + b - d, 3 * t + c), at(0.5 + 2 * t + b - d, 3 * t + c), at(0.5 + t + b, t + c),
        at(0.5 + b + d, -t + c), at(0.8, e), at(1, 0),
        [bx, by]
    ];
}

/** 這一題所有的邊：across[r][c] 是第 r 排與第 r+1 排之間、第 c 欄的那條橫的；down[r][c] 是第 c 欄與第 c+1 欄之間的直的。 */
function makeEdges(cols, rows, pw, ph) {
    const u = Math.min(pw, ph);
    const across = [], down = [];
    for (let r = 0; r < rows; r++) {
        across.push([]);
        down.push([]);
        for (let c = 0; c < cols; c++) {
            if (r < rows - 1) across[r].push(makeEdge(c * pw, (r + 1) * ph, (c + 1) * pw, (r + 1) * ph, u));
            if (c < cols - 1) down[r].push(makeEdge((c + 1) * pw, r * ph, (c + 1) * pw, (r + 1) * ph, u));
        }
    }
    return { across, down };
}

/**
 * 沿著一條邊走（backwards＝反方向），把線接到 path 上；順便把曲線真的走到哪裡記進 box
 * （控制點比曲線本身凸得遠，拿控制點算會高估，所以沿著曲線取幾個點）。
 */
function traceEdge(path, box, edge, backwards) {
    const q = backwards ? [...edge].reverse() : edge;
    path.lineTo(q[1][0], q[1][1]);
    for (let i = 2; i < 11; i += 3) {
        path.bezierCurveTo(q[i][0], q[i][1], q[i + 1][0], q[i + 1][1], q[i + 2][0], q[i + 2][1]);
        const p0 = q[i - 1], p1 = q[i], p2 = q[i + 1], p3 = q[i + 2];
        for (let step = 1; step <= 8; step++) {
            const t = step / 8, m = 1 - t;
            const k0 = m * m * m, k1 = 3 * m * m * t, k2 = 3 * m * t * t, k3 = t * t * t;
            const x = k0 * p0[0] + k1 * p1[0] + k2 * p2[0] + k3 * p3[0];
            const y = k0 * p0[1] + k1 * p1[1] + k2 * p2[1] + k3 * p3[1];
            box.minX = Math.min(box.minX, x); box.maxX = Math.max(box.maxX, x);
            box.minY = Math.min(box.minY, y); box.maxY = Math.max(box.maxY, y);
        }
    }
    path.lineTo(q[11][0], q[11][1]);
}

/**
 * 第 col 欄第 row 排那一片的外形（整張圖的像素座標，y 往下）：上、右、下、左順時針繞一圈。
 * 回傳 { path, out }：out 是這一片比自己那一格多凸出去多少（left／right／top／bottom，像素；凹進去的那幾邊是 0）。
 * corner＝整張圖四個角的圓角：剛好在角落的那幾片，那個角跟著是圓的（兩邊都是平的才會是整張圖的角）。
 */
function pieceOutline(edges, col, row, cols, rows, pw, ph, corner = 0) {
    const x0 = col * pw, y0 = row * ph, x1 = x0 + pw, y1 = y0 + ph;
    const box = { minX: x0, maxX: x1, minY: y0, maxY: y1 };
    const r = Math.min(corner, pw / 2, ph / 2);
    const top = row === 0, bottom = row === rows - 1, left = col === 0, right = col === cols - 1;
    const path = new Path2D();
    path.moveTo(top && left ? x0 + r : x0, y0);
    if (!top) traceEdge(path, box, edges.across[row - 1][col], false);
    else if (right) path.arcTo(x1, y0, x1, y1, r);
    else path.lineTo(x1, y0);
    if (!right) traceEdge(path, box, edges.down[row][col], false);
    else if (bottom) path.arcTo(x1, y1, x0, y1, r);
    else path.lineTo(x1, y1);
    if (!bottom) traceEdge(path, box, edges.across[row][col], true);
    else if (left) path.arcTo(x0, y1, x0, y0, r);
    else path.lineTo(x0, y1);
    if (!left) traceEdge(path, box, edges.down[row][col - 1], true);
    else if (top) path.arcTo(x0, y0, x1, y0, r);
    else path.lineTo(x0, y0);
    path.closePath();
    return { path, out: { left: x0 - box.minX, right: box.maxX - x1, top: y0 - box.minY, bottom: box.maxY - y1 } };
}

/**
 * 把一片畫成自己的一張小圖：那一格四邊各多留 margin（耳朵、白邊、影子都在這一圈裡）。
 * picture 是整張合成圖的 canvas。回傳貼圖（用完要 destroy(true)）。
 */
function pieceTexture(picture, outline, col, row, pw, ph, margin) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(pw + margin * 2);
    canvas.height = Math.ceil(ph + margin * 2);
    const ctx = canvas.getContext('2d');
    ctx.translate(margin - col * pw, margin - row * ph);

    // 先鋪一片白的帶影子，形狀才有立體感
    ctx.save();
    ctx.shadowColor = 'rgba(40, 40, 70, 0.30)';
    ctx.shadowBlur = SHADOW_BLUR;
    ctx.shadowOffsetY = SHADOW_DROP;
    ctx.fillStyle = '#ffffff';
    ctx.fill(outline);
    ctx.restore();

    ctx.save();
    ctx.clip(outline);
    ctx.drawImage(picture, 0, 0);
    ctx.restore();

    ctx.lineWidth = OUTLINE;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.stroke(outline);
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
    ui.inset(inner, BOARD_INSET);
    // 圖的四個角要多圓：跟板子的圓角同一個圓心，白邊才會一樣寬。回傳的是合成圖上的像素
    const pictureCorner = () => (inner.w > 0 ? Math.max(0, ui.ROUND_RADIUS - BOARD_INSET) * PICTURE / inner.w : 0);
    const ghost = ui.image('Ghost', inner, null, { alpha: GHOST_ALPHA, maxSize: 1024 });
    ui.stretch(ghost);

    // 拼圖片的父層：鋪滿整個畫面。還沒拼的片散在板子的左邊、右邊、下面（位置在 restSpots 算）
    const layer = ui.child('Pieces', screen);
    ui.stretch(layer);

    const { button: home } = ui.homeButton(screen);
    // 家＝回「動動腦」那一頁；再長按一次才是首頁
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的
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

    // 幾片每次進來重新讀（設定頁切了年齡，不用重開 App 就換）；沒寫過照年齡給預設，認不得用 DEFAULT_COUNT，不寫回去
    const readLayout = () => LAYOUTS.find(l => l.count === readLevel(PiecesKey, LAYOUTS.map(o => o.count), DEFAULT_COUNT, 'int'))
        || LAYOUTS.find(l => l.count === DEFAULT_COUNT);
    let layout = readLayout();
    let theme = prefs.getString(ThemeKey, ALL);

    let pool = [];
    let pieces = [];
    let slices = [];      // 這一題每一片自己的小圖，換題時要丟掉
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
        for (const slice of slices) slice.destroy(true);
        slices = [];
    }

    // ---------- 一片拼圖 ----------

    /**
     * 跟著手指走，放手時夠靠近自己的位置就吸進去、鎖住；不夠近就滑回原處。
     * texture 是這一片自己的小圖（比那一格四邊各大 margin），node 的大小還是那一格。
     */
    function createPiece(texture, pw, ph, margin, target, rest, snapDistance, restScale, onPlaced) {
        const node = ui.child('Piece', layer);
        ui.place(node, center, center, [rest.x, rest.y], [pw, ph]);
        node.setScale(restScale);

        const pic = ui.image('Pic', node, null);
        ui.anchor(pic, [0, 0], [1, 1], [-margin, -margin], [margin, margin]);
        slices.push(texture);
        pic.setTexture(texture);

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
        composePicture(current.card, current.deck, pictureCorner()).then(texture => {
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

    /**
     * 還沒拼的片可以放在哪：板子左邊一整條（小熊下面）、右邊一整條（三顆鈕下面）、板子正下方。
     * 每一片要佔 slotW × slotH（那一格加上四邊可能凸出去的耳朵），找放得下 count 片的最大縮放。
     * 回傳 { scale, spots }：spots 是每個位置的中心（Pieces 那層的座標，原點在中間、y 往上）。
     */
    function restSpots(count, slotW, slotH) {
        const W = layer.w, H = layer.h;
        const boardCenter = ui.convert(board, 0, 0, layer);
        const half = board.w / 2, GAP = 14;
        const floor = -H / 2 + H * 0.03;
        const left = boardCenter.x - half - GAP, right = boardCenter.x + half + GAP;
        const regions = [
            { x0: -W / 2 + W * 0.02, x1: left, y0: floor, y1: H / 2 - MASCOT_BOTTOM },
            { x0: right, x1: W / 2 - W * 0.02, y0: floor, y1: H / 2 - BUTTONS_BOTTOM },
            { x0: left + GAP, x1: right - GAP, y0: floor, y1: boardCenter.y - half - GAP }
        ];
        const spotsAt = scale => {
            const w = slotW * scale, h = slotH * scale;
            const spots = [];
            for (const r of regions) {
                const across = Math.floor((r.x1 - r.x0) / w), up = Math.floor((r.y1 - r.y0) / h);
                if (across < 1 || up < 1) continue;
                // 這一塊裡平均攤開
                const stepX = (r.x1 - r.x0) / across, stepY = (r.y1 - r.y0) / up;
                for (let j = 0; j < up; j++) {
                    for (let i = 0; i < across; i++) spots.push({ x: r.x0 + (i + 0.5) * stepX, y: r.y0 + (j + 0.5) * stepY });
                }
            }
            return spots;
        };
        // 縮放越小放得下越多：二分找剛好放得下的最大值
        let low = MIN_REST_SCALE, high = 1;
        if (spotsAt(high).length < count) {
            for (let i = 0; i < 18; i++) {
                const mid = (low + high) / 2;
                if (spotsAt(mid).length >= count) low = mid; else high = mid;
            }
            high = low;
        }
        const spots = spotsAt(high);
        rt.shuffle(spots);
        return { scale: high, spots };
    }

    function dealPieces(texture) {
        // 底盤內緣是正方形，整張圖就鋪滿它
        const fullW = inner.w, fullH = inner.h;
        const { cols, rows, count } = layout;
        const pw = fullW / cols, ph = fullH / rows;

        // 每一片先畫成自己的小圖（在合成圖的像素裡算，k ＝一個畫布單位是幾個像素）
        const picture = texture.source.resource;
        const k = picture.width / fullW;
        const ppw = picture.width / cols, pph = picture.height / rows;
        const edges = makeEdges(cols, rows, ppw, pph);
        const corner = pictureCorner() * picture.width / PICTURE;
        const pixelMargin = Math.ceil(TAB_REACH * Math.min(ppw, pph) + OUTLINE + SHADOW_BLUR + SHADOW_DROP);
        const margin = pixelMargin / k;

        // 每一片的外形，與它實際佔多大（那一格加上凸出去的耳朵）。位置要留的大小用最大的那一片算：
        // 2×2 每片最多只有兩邊會凸，比「四邊都凸」省很多空間，片就可以放大一點
        const shapes = [];
        let slotW = 0, slotH = 0;
        for (let index = 0; index < count; index++) {
            const shape = pieceOutline(edges, index % cols, Math.floor(index / cols), cols, rows, ppw, pph, corner);
            shapes.push(shape);
            slotW = Math.max(slotW, pw + (shape.out.left + shape.out.right) / k);
            slotH = Math.max(slotH, ph + (shape.out.top + shape.out.bottom) / k);
        }
        const PAD = OUTLINE / k + 10;
        const { scale: restScale, spots } = restSpots(count, slotW + PAD, slotH + PAD);

        // 每片的正確位置（在 Pieces 那層的座標裡），要把底盤的位置換算過來
        const boardCenter = ui.convert(inner, 0, 0, layer);
        for (let index = 0; index < count; index++) {
            const col = index % cols, row = Math.floor(index / cols);
            const target = {
                x: boardCenter.x - (cols - 1) * 0.5 * pw + col * pw,
                y: boardCenter.y + (rows - 1) * 0.5 * ph - row * ph
            };
            // 位置不夠（螢幕太怪）就重複用，疊在一起也比跑到畫面外好
            const spot = spots.length > 0 ? spots[index % spots.length] : { x: boardCenter.x, y: boardCenter.y };
            // 讓「整片含耳朵」的中心落在那個位置上：右邊凸得多就往左挪一點（圖的 y 往下、畫面的 y 往上）
            const { path, out } = shapes[index];
            const rest = {
                x: spot.x - (out.right - out.left) / k * 0.5 * restScale,
                y: spot.y - (out.top - out.bottom) / k * 0.5 * restScale
            };
            const pieceArt = pieceTexture(picture, path, col, row, ppw, pph, pixelMargin);
            pieces.push(createPiece(pieceArt, pw, ph, margin, target, rest,
                Math.min(pw, ph) * 0.5, restScale, onPiecePlaced));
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
        // 這裡以前會記一筆「數了一回」（UsageStats），結果設定頁的「數了幾回」混了拼圖的；2026-12-13 拿掉，那個數字只算數數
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
        layout = readLayout();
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
