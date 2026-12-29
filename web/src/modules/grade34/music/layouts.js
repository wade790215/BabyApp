// 營地樂器：鋼琴鍵與單簧管每個觸控區的幾何（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.2、S2）。
// 純函式＋純資料，不 import 任何東西、不畫任何東西（Node 測得到）。
// 單位是「板子公分」：9.7 吋 iPad、1024×768 時板子的 1 單位≈1 公分≈70 設計單位。畫面用 fitBoard 把板子等比放進可用的區域。
// x 往右、y 往下；座標都是起始值，等實機試過再調。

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

/** 4:3 的板子 19.2 × 12.6 公分（規格 2.2 的草圖）。 */
export const CLARINET_BOARD = { w: 19.2, h: 12.6 };
/** 音名顯示的那一格（不是觸控區）。 */
export const CLARINET_LABEL = { x: 0.3, y: 0.2, w: 6.5, h: 3.2 };
/** 五線譜那一格（S4 加的，不是觸控區）：草圖把它畫在音名那一格裡，但 E3～G6 加上下加線放不下，挪到右上角的空地（右側鍵 SK1 的右邊、R2 的上面）。 */
export const CLARINET_STAFF = { x: 11.9, y: 0.3, w: 6.9, h: 4.9 };
const HOLE_DRAW_R = 0.55, HOLE_TOUCH_R = 0.82;
const PK = 1.05;                 // 小指鍵邊長
const SIDE_W = 0.95, SIDE_H = 0.78;
const SLIVER_W = 0.75, SLIVER_H = 1.0, SLIVER_Y = 8.2;   // 規格寫 8.15：會跟 L3／R1 的觸控圓重疊 0.015 公分，往下挪 0.05
const BAR = { cx: 8.85, cy: 9.9, w: 1.4, h: 3.3, angle: 30, seg: 1.1 };

function hole(id, cx, cy) { return { id, shape: 'circle', cx, cy, r: HOLE_TOUCH_R, drawR: HOLE_DRAW_R, keys: [id], kind: 'hole' }; }
function rect(id, cx, cy, w, h, kind) { return { id, shape: 'rect', cx, cy, w, h, angle: 0, keys: [id], kind }; }

/**
 * 單簧管的觸控區（板子公分）。keys 是按著這一區等於按了哪些鍵（clarinetdata 的名字）。
 * THUMB 是左拇指的斜長條，keys 看 segments（由下往上 T、T＋REG、REG）；BLOW 是出聲（sticky：從它開始的手指滑出去也照算）。
 */
export const CLARINET_ZONES = [
    hole('L3', 4.1, 7.0), hole('L2', 5.8, 6.5), hole('L1', 7.5, 7.0),
    hole('R1', 11.7, 7.0), hole('R2', 13.4, 6.5), hole('R3', 15.1, 7.0),
    // 左小指 2×2：外＝左邊那一欄
    rect('LP_CS', 1.10, 8.30, PK, PK, 'pinky'), rect('LP_E', 1.10, 9.47, PK, PK, 'pinky'),
    rect('LP_FS', 2.27, 8.30, PK, PK, 'pinky'), rect('LP_F', 2.27, 9.47, PK, PK, 'pinky'),
    // 右小指 2×2：外＝右邊那一欄（跟左邊鏡像）
    rect('RP_GS', 18.10, 8.30, PK, PK, 'pinky'), rect('RP_E', 18.10, 9.47, PK, PK, 'pinky'),
    rect('RP_FS', 16.93, 8.30, PK, PK, 'pinky'), rect('RP_F', 16.93, 9.47, PK, PK, 'pinky'),
    // 兩個 sliver（哪根手指按沒核對；這裡只是鍵）
    rect('L_EBS', 4.95, SLIVER_Y, SLIVER_W, SLIVER_H, 'sliver'), rect('R_BFS', 12.55, SLIVER_Y, SLIVER_W, SLIVER_H, 'sliver'),
    // 左食指的兩個鍵
    rect('GS', 7.25, 5.5, 1.0, 1.0, 'key'), rect('A', 8.45, 5.15, 1.05, 1.0, 'key'),
    // 右側鍵：從 R1 往左上排，SK4 最靠近 R1
    rect('SK4', 10.85, 5.5, SIDE_W, SIDE_H, 'side'), rect('SK3', 10.55, 4.65, SIDE_W, SIDE_H, 'side'),
    rect('SK2', 10.25, 3.8, SIDE_W, SIDE_H, 'side'), rect('SK1', 9.95, 2.95, SIDE_W, SIDE_H, 'side'),
    { id: 'THUMB', shape: 'rect', cx: BAR.cx, cy: BAR.cy, w: BAR.w, h: BAR.h, angle: BAR.angle, kind: 'thumb', keys: null,
        segments: [{ name: 'T', keys: ['T'] }, { name: 'T+REG', keys: ['T', 'REG'] }, { name: 'REG', keys: ['REG'] }] },
    { id: 'BLOW', shape: 'circle', cx: 10.9, cy: 10.4, r: 1.1, keys: [], kind: 'blow', sticky: true }
];

/**
 * 六個孔用哪根手指（2026-12-29，畫在孔的正下方、觸控圓外面；不是觸控區）。x、y 是字的中心（板子公分），
 * 位置照那個孔算：孔的中心往下「觸控半徑＋FINGER_GAP」。字在這裡改。
 */
const FINGER_GAP = 0.27;
export const CLARINET_FINGERS = [
    ['L1', '食'], ['L2', '中'], ['L3', '無名'], ['R1', '食'], ['R2', '中'], ['R3', '無名']
].map(([id, text]) => {
    const z = CLARINET_ZONES.filter(h => h.id === id)[0];
    return { id, text, x: z.cx, y: z.cy + z.r + FINGER_GAP };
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

/** 長條的第幾段（0＝最下面）。點在長條外面也照沿長的位置算（夾在兩端），所以吸附、遲滯的範圍裡一樣換段、不加遲滯。 */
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
