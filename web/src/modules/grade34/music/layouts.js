// 營地樂器：鋼琴鍵與單簧管每個觸控區的幾何（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.2、S2）。
// 純函式＋純資料，不 import 任何東西、不畫任何東西（Node 測得到）。
// 單位是「板子公分」：9.7 吋 iPad、1024×768 時板子的 1 單位≈1 公分≈70 設計單位。畫面用 fitBoard 把板子等比放進可用的區域。
// x 往右、y 往下；座標都是起始值，等實機試過再調。
// 單簧管 2026-12-30 改成直式（板子 14.4×18、吹嘴在下、喇叭口在上；規格「直式版面」一節），管身、字、手指字、五線譜的位置也都在這裡，
// screens/clarinet.js 沒有自己的座標。鋼琴還是橫的。

/** 吸附：手指落在區外這麼近，往最近的區吸。 */
export const SNAP = 0.25;
/** 遲滯：按著的手指移出原本那一區的邊緣超過這麼多（或滑進另一區）才換區。 */
export const HYST = 0.35;
/** 最下面這一段不放觸控區（板子高的比例；扶平板的手掌、系統的下緣手勢）。 */
export const BOTTOM_DEAD = 0.04;

/** 把板子等比放進區域 area = { x, y, w, h }（設計單位），置中。回 { scale, x, y, w, h }：板子座標 (bx, by) → (x + bx*scale, y + by*scale)。 */
export function fitBoard(board, area) {
    const scale = Math.min(area.w / board.w, area.h / board.h);
    const w = board.w * scale, h = board.h * scale;
    return { scale, x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}

// ───────────────────────── 單簧管 ─────────────────────────
// 直式（2026-12-30，使用者決定；取代 S2 的橫式攤平）：平板直立、平放在桌上，樂器直直畫在中間，
// 吹嘴在下（靠自己）、喇叭口在上＝演奏者低頭看自己樂器的樣子。左手在下半、從左邊伸進來；右手在上半、從右邊伸進來
// （手心朝下時食指最靠自己，所以 L1 最靠吹嘴、R3 最靠喇叭口）。左拇指的三段長條在左邊、右拇指的「出聲」在右邊。
// 管子的中心線 x＝7.2；誰在管子左邊＝左手、右邊＝右手。指法、鍵盤對照都沒變，只換位置。

/** 直的板子 14.4 × 18.0 公分（直拿的 4:3 iPad：寬 14.4 剛好、上方列以下的高約 18）。 */
export const CLARINET_BOARD = { w: 14.4, h: 18.0 };
/** 管子的中心線（板子公分）。 */
export const CLARINET_AXIS = 7.2;
/** 音名顯示的那一格（不是觸控區）：左上角、管子左邊。 */
export const CLARINET_LABEL = { x: 0.3, y: 0.3, w: 2.85, h: 6.1 };
/**
 * 五線譜那一格（不是觸控區）：音名那一格的右邊。clefX、noteX 是譜號和音符的中心在這一格寬的幾成（橫向位置）。
 */
export const CLARINET_STAFF = { x: 3.3, y: 0.3, w: 2.6, h: 6.1, clefX: 0.27, noteX: 0.72 };
/**
 * 管身（只是畫，不是觸控區）：喇叭口（梯形四個點，上寬下窄）→ 下節 → 接環 → 上節 → 小節 → 吹嘴（往下收窄）。
 * 「上節／下節」照真樂器的叫法：上節是左手那一節（靠吹嘴，在畫面下半），下節是右手那一節（靠喇叭口，在畫面上半）。
 */
export const CLARINET_BODY = {
    bell: [6.4, 1.3, 5.95, 0.25, 8.45, 0.25, 8.0, 1.3],
    lower: { x: 6.4, w: 1.6, y0: 1.3, y1: 8.1 },
    ring: { y0: 8.1, y1: 8.3 },
    upper: { x: 6.4, w: 1.6, y0: 8.3, y1: 15.3 },
    barrel: { x: 6.6, w: 1.2, y0: 15.4, y1: 16.25 },
    mouthpiece: { y0: 16.25, y1: 17.15, w0: 1.1, w1: 0.5 }
};
const HOLE_DRAW_R = 0.55, HOLE_TOUCH_R = 0.82;
const PK = 1.05;                 // 小指鍵邊長
const SIDE_W = 0.95, SIDE_H = 0.78;
const SLIVER_W = 0.75, SLIVER_H = 1.0;   // 細長鍵：窄邊橫著、長邊順著管子
/** 左拇指長條：angle 160＝螢幕上順時針轉 160°：長條自己座標的上端（第 2 段 REG）轉到右下，「長條座標的下端」（第 0 段 T）在左上、靠 L1。所以直式畫面上由上往下是 T、T+REG、REG。 */
const BAR = { cx: 2.3, cy: 14.7, w: 1.4, h: 3.3, angle: 160, seg: 1.1 };

function hole(id, cx, cy) { return { id, shape: 'circle', cx, cy, r: HOLE_TOUCH_R, drawR: HOLE_DRAW_R, keys: [id], kind: 'hole' }; }
function rect(id, cx, cy, w, h, kind) { return { id, shape: 'rect', cx, cy, w, h, angle: 0, keys: [id], kind }; }

/**
 * 單簧管的觸控區（板子公分）。keys 是按著這一區等於按了哪些鍵（clarinetdata 的名字）。
 * THUMB 是左拇指的斜長條，keys 看 segments（長條自己座標的由下往上 T、T＋REG、REG；轉了 160° 之後在畫面上是由上往下）；
 * BLOW 是出聲（sticky：從它開始的手指滑出去也照算）。
 */
export const CLARINET_ZONES = [
    // 六個孔都在管子中心線上：右手 R3 R2 R1 在上半（R3 最靠喇叭口），左手 L3 L2 L1 在下半（L1 最靠吹嘴）
    hole('R3', 7.2, 3.2), hole('R2', 7.2, 5.1), hole('R1', 7.2, 7.0),
    hole('L3', 7.2, 9.4), hole('L2', 7.2, 11.3), hole('L1', 7.2, 13.2),
    // 右小指 2×2（管子右邊、喇叭口旁）：靠管那一欄 G♯、F♯，外欄 E、F
    rect('RP_GS', 9.65, 1.55, PK, PK, 'pinky'), rect('RP_E', 10.82, 1.55, PK, PK, 'pinky'),
    rect('RP_FS', 9.65, 2.72, PK, PK, 'pinky'), rect('RP_F', 10.82, 2.72, PK, PK, 'pinky'),
    // 左小指 2×2（管子左邊、兩節接環的旁邊：從左手那一節靠喇叭口的那頭跨到下節一點）：靠管那一欄 C♯、F♯，外欄 E、F
    rect('LP_CS', 5.385, 7.115, PK, PK, 'pinky'), rect('LP_E', 4.215, 7.115, PK, PK, 'pinky'),
    rect('LP_FS', 5.385, 8.285, PK, PK, 'pinky'), rect('LP_F', 4.215, 8.285, PK, PK, 'pinky'),
    // 兩個細長鍵（哪根手指按沒核對；這裡只是鍵）：左的在 L3、L2 之間的左邊，右的在 R2、R1 之間的右邊
    rect('L_EBS', 5.85, 10.35, SLIVER_W, SLIVER_H, 'sliver'), rect('R_BFS', 8.55, 6.05, SLIVER_W, SLIVER_H, 'sliver'),
    // 左食指的兩個鍵（喉音）：比 L1 更靠吹嘴
    rect('GS', 5.95, 14.35, 1.0, 1.0, 'key'), rect('A', 7.2, 14.85, 1.05, 1.0, 'key'),
    // 右側鍵：管子右邊、R1 和 L2 之間由上往下 SK4 SK3 SK2 SK1（SK4 最靠近 R1）
    rect('SK4', 9.0, 8.75, SIDE_W, SIDE_H, 'side'), rect('SK3', 9.0, 9.6, SIDE_W, SIDE_H, 'side'),
    rect('SK2', 9.0, 10.45, SIDE_W, SIDE_H, 'side'), rect('SK1', 9.0, 11.3, SIDE_W, SIDE_H, 'side'),
    { id: 'THUMB', shape: 'rect', cx: BAR.cx, cy: BAR.cy, w: BAR.w, h: BAR.h, angle: BAR.angle, kind: 'thumb', keys: null,
        segments: [{ name: 'T', keys: ['T'] }, { name: 'T+REG', keys: ['T', 'REG'] }, { name: 'REG', keys: ['REG'] }] },
    { id: 'BLOW', shape: 'circle', cx: 12.4, cy: 10.4, r: 1.1, keys: [], kind: 'blow', sticky: true }
];

/**
 * 固定的字（不是觸控區）：x、y 是字的中心（板子公分），size 是字高，hand 是顏色跟哪隻手（'L'／'R'／null＝深色）。
 * 「出聲」「右拇指」寫在出聲那個圓裡面。
 */
export const CLARINET_CAPTIONS = [
    { id: 'leftHand', text: '左手', x: 2.3, y: 11.6, size: 0.42, hand: 'L' },
    { id: 'leftPinky', text: '左小指', x: 2.8, y: 7.7, size: 0.3, hand: 'L' },
    { id: 'leftThumb', text: '左拇指', x: 1.95, y: 12.45, size: 0.3, hand: 'L' },
    { id: 'rightHand', text: '右手', x: 12.4, y: 3.0, size: 0.42, hand: 'R' },
    { id: 'rightPinky', text: '右小指', x: 10.235, y: 0.6, size: 0.3, hand: 'R' },
    { id: 'blow', text: '出聲', x: 12.4, y: 10.28, size: 0.55, hand: null },
    { id: 'rightThumb', text: '右拇指', x: 12.4, y: 10.85, size: 0.26, hand: null }
];

/**
 * 六個孔用哪根手指（不是觸控區）：畫在孔的外側＝手伸進來的那一邊（左手在孔的左邊、右手在右邊），y 跟孔一樣。
 * x、y 是字的中心（板子公分）：孔的中心往外「觸控半徑＋FINGER_GAP＋每個字 FINGER_CHAR」。字在這裡改。
 */
export const FINGER_SIZE = 0.3;
const FINGER_GAP = 0.27, FINGER_CHAR = 0.155;
export const CLARINET_FINGERS = [
    ['L1', '食'], ['L2', '中'], ['L3', '無名'], ['R1', '食'], ['R2', '中'], ['R3', '無名']
].map(([id, text]) => {
    const z = CLARINET_ZONES.filter(h => h.id === id)[0], side = id.charAt(0) === 'L' ? -1 : 1;
    return { id, text, x: z.cx + side * (z.r + FINGER_GAP + FINGER_CHAR * text.length), y: z.cy };
});

/** 點在這一區的區域座標：lx 沿寬、ly 沿長（往下是正）。angle 正＝上端往右傾（螢幕上順時針）。 */
function local(z, x, y) {
    const dx = x - z.cx, dy = y - z.cy;
    if (!z.angle) return { lx: dx, ly: dy };
    const a = z.angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return { lx: dx * c + dy * s, ly: -dx * s + dy * c };
}

/** 點到這一區邊緣的距離（在裡面是 0）。 */
export function zoneDistance(z, x, y) {
    if (z.shape === 'circle') return Math.max(0, Math.hypot(x - z.cx, y - z.cy) - z.r);
    const p = local(z, x, y);
    const ex = Math.max(0, Math.abs(p.lx) - z.w / 2), ey = Math.max(0, Math.abs(p.ly) - z.h / 2);
    return Math.hypot(ex, ey);
}

/** 點在不在這一區裡（含邊）。 */
export function zoneContains(z, x, y) {
    return zoneDistance(z, x, y) === 0;
}

/** 這一區的外框（軸對齊）：{ x0, y0, x1, y1 }。 */
export function zoneBounds(z) {
    if (z.shape === 'circle') return { x0: z.cx - z.r, y0: z.cy - z.r, x1: z.cx + z.r, y1: z.cy + z.r };
    const a = (z.angle || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    const hx = z.w / 2 * c + z.h / 2 * s, hy = z.w / 2 * s + z.h / 2 * c;
    return { x0: z.cx - hx, y0: z.cy - hy, x1: z.cx + hx, y1: z.cy + hy };
}

/** 長條的第幾段（0＝長條自己座標最下面那一段＝T；轉了 160° 之後它在畫面上是最上面那一段）。點在長條外面也照沿長的位置算（夾在兩端），所以吸附、遲滯的範圍裡一樣換段、不加遲滯。 */
export function segmentAt(z, x, y) {
    const n = z.segments.length;
    const fromBottom = z.h / 2 - local(z, x, y).ly;           // 0＝下端、h＝上端
    return Math.max(0, Math.min(n - 1, Math.floor(fromBottom / (z.h / n))));
}

/** 長條第 i 段的中心（板子公分）。 */
export function segmentCenter(z, i) {
    const n = z.segments.length, segLen = z.h / n;
    const ly = z.h / 2 - segLen * (i + 0.5);                  // 區域座標（往下是正）
    const a = (z.angle || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return { x: z.cx - ly * s, y: z.cy + ly * c };
}

function hit(z, x, y) {
    if (!z.segments) return { id: z.id, zone: z, keys: z.keys, segment: -1 };
    const i = segmentAt(z, x, y);
    return { id: z.id, zone: z, keys: z.segments[i].keys, segment: i };
}

/**
 * 手指在 (x, y)（板子公分）落在哪一區。prev 是這根手指上一次的區名（剛按下去給 null）。
 * 回 { id, zone, keys, segment } 或 null（區外的手指不做任何事）。
 * - 在某一區裡面 → 那一區；
 * - 按著的手指：上一區是 sticky（出聲）→ 一直是它；不在別區裡面、離上一區邊緣 ≤ HYST → 還是上一區；
 * - 都不是：離最近的區 ≤ SNAP → 吸過去。
 */
export function zoneAt(zones, x, y, prev) {
    let inside = null, near = null, nearD = Infinity, prevZone = null;
    for (let i = 0; i < zones.length; i++) {
        const z = zones[i], d = zoneDistance(z, x, y);
        if (z.id === prev) prevZone = z;
        if (d === 0 && !inside) inside = z;
        if (d < nearD) { nearD = d; near = z; }
    }
    if (prevZone && prevZone.sticky) return hit(prevZone, x, y);
    if (inside) return hit(inside, x, y);
    if (prevZone && zoneDistance(prevZone, x, y) <= HYST) return hit(prevZone, x, y);
    if (near && nearD <= SNAP) return hit(near, x, y);
    return null;
}

/** 一區的中心（長條是中間那一段的中心）。 */
export function zoneCenter(zones, id) {
    for (let i = 0; i < zones.length; i++) if (zones[i].id === id) return { x: zones[i].cx, y: zones[i].cy };
    return null;
}

// ───────────────────────── 鋼琴 ─────────────────────────

/** 鋼琴的板子：琴鍵 19.2 × 9.9 公分，下面 0.6 公分木框（不接手指）。上面「正在按」和八度那一列是按鈕，不在板子裡。 */
export const PIANO_BOARD = { w: 19.2, h: 10.5, keysH: 9.9 };
/** 曲子模式的板子（音樂遊戲規格 2.2）：琴鍵矮一半，上面讓給落下的音符；寬度撐滿，所以白鍵比自由彈的寬。 */
export const PIANO_SONG_BOARD = { w: 19.2, h: 5.6, keysH: 5.2 };
/** 音域 A0～C8、一次露出 15 個白鍵、預設從 C3 開始（C3～C5）。 */
export const PIANO = { low: 21, high: 108, whites: 15, defaultStart: 48, blackDraw: 0.58, blackTouch: 0.66, blackLen: 0.62 };

const BLACK_PC = [false, true, false, true, false, false, true, false, true, false, true, false];
export function isBlack(midi) { return BLACK_PC[((midi % 12) + 12) % 12]; }

/** 88 鍵裡的 52 個白鍵（A0…C8）。 */
export const WHITES = [];
for (let m = PIANO.low; m <= PIANO.high; m++) if (!isBlack(m)) WHITES.push(m);
const MAX_START_INDEX = WHITES.length - PIANO.whites;      // 37＝C6（C6～C8 剛好 15 個白鍵）

export function whiteIndex(midi) { return WHITES.indexOf(midi); }
function isC(midi) { return ((midi % 12) + 12) % 12 === 0; }

/** 起點夾在音域裡（不是白鍵就往下找白鍵）。 */
export function clampStart(start) {
    let m = Math.round(start);
    if (isBlack(m)) m--;
    let i = whiteIndex(m);
    if (i < 0) i = m < PIANO.low ? 0 : MAX_START_INDEX;
    return WHITES[Math.max(0, Math.min(MAX_START_INDEX, i))];
}

/** 這個起點露出哪些鍵：{ start, end, whites: [15 個白鍵], keys: [從 start 到 end 每一個 MIDI] }。 */
export function windowOf(start) {
    const s = clampStart(start), i = whiteIndex(s);
    const whites = WHITES.slice(i, i + PIANO.whites), end = whites[whites.length - 1];
    const keys = [];
    for (let m = s; m <= end; m++) keys.push(m);
    return { start: s, end, whites, keys };
}

/** 八度鈕：dir＝+1 往上到下一個 C、−1 往下到上一個 C（C1 再往下是 A0；夾在 A0～C6 起點）。 */
export function shiftWindow(start, dir) {
    const s = clampStart(start), i = whiteIndex(s);
    if (dir > 0) {
        for (let j = i + 1; j <= MAX_START_INDEX; j++) if (isC(WHITES[j])) return WHITES[j];
        return s;
    }
    if (dir < 0) {
        for (let j = i - 1; j >= 0; j--) if (isC(WHITES[j])) return WHITES[j];
        return WHITES[0];
    }
    return s;
}

/** 點縮圖：跳到離這個音最近的 C（一樣近取低的；夾在 C1～C6）。 */
export function jumpWindow(midi) {
    const lowC = Math.floor(midi / 12) * 12, highC = lowC + 12;
    let c = midi - lowC <= highC - midi ? lowC : highC;
    c = Math.max(24, Math.min(WHITES[MAX_START_INDEX], c));
    return c;
}

/** 88 鍵縮圖上的位置（0～1，白鍵等寬）→ 那個白鍵的 MIDI。 */
export function stripMidiAt(frac) {
    const i = Math.max(0, Math.min(WHITES.length - 1, Math.floor(frac * WHITES.length)));
    return WHITES[i];
}

/** 縮圖上「現在的範圍」：{ from, to }（0～1）。 */
export function stripRange(start) {
    const i = whiteIndex(clampStart(start));
    return { from: i / WHITES.length, to: (i + PIANO.whites) / WHITES.length };
}

/**
 * 這個起點的每一個鍵（板子公分）：{ midi, black, x, w（畫的）, tx, tw（觸控的）, y: 0, h }。
 * 白鍵平均分板子寬；黑鍵的中心在兩個白鍵的交界，畫的寬是白鍵的 58%、觸控寬 66%、長是白鍵的 62%。
 */
export function pianoKeys(start, board) {
    const b = board || PIANO_BOARD, win = windowOf(start);
    const ww = b.w / win.whites.length, keys = [];
    win.whites.forEach((m, i) => {
        keys.push({ midi: m, black: false, x: i * ww, w: ww, tx: i * ww, tw: ww, y: 0, h: b.keysH });
        if (i < win.whites.length - 1 && isBlack(m + 1)) {
            const cx = (i + 1) * ww, dw = ww * PIANO.blackDraw, tw = ww * PIANO.blackTouch;
            keys.push({ midi: m + 1, black: true, x: cx - dw / 2, w: dw, tx: cx - tw / 2, tw, y: 0, h: b.keysH * PIANO.blackLen });
        }
    });
    keys.sort((a, c) => a.midi - c.midi);
    return keys;
}

/** (x, y)（板子公分）按到哪個鍵：先看黑鍵、再看白鍵；都不是回 null。 */
export function keyAt(keys, x, y) {
    let white = null;
    for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (y < k.y || y > k.y + k.h || x < k.tx || x > k.tx + k.tw) continue;
        if (k.black) return k;
        if (!white) white = k;
    }
    return white;
}

/** 一個鍵的中心（黑鍵是它自己那一塊的中心；白鍵取黑鍵下面露出來那一段的中心，免得點到黑鍵）。 */
export function keyCenter(keys, midi) {
    for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (k.midi !== midi) continue;
        if (k.black) return { x: k.tx + k.tw / 2, y: k.h / 2 };
        const top = k.h * PIANO.blackLen;
        return { x: k.tx + k.tw / 2, y: top + (k.h - top) / 2 };
    }
    return null;
}
