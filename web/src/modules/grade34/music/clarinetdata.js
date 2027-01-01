// 營地樂器：單簧管（貝姆式）的指法資料與查表（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.3、S2）。
// 純資料＋純函式，不 import 任何東西（Node 測得到）。音名一律是「譜上的音」（實際聲音低大二度，見 notes.js）。
// 資料來源：研究 docs/research/2026-12-29-單簧管指法與觸控樂器.md 第 3、4 節（大多是 WFG 單一來源）。
// **還沒有會吹單簧管的人核對過**（CHECKED = null）。
//
// 「按了哪些」內部用 24 位元的整數表示（第 i 位＝KEYS[i]）。1<<23 還是正數，一般的位元運算就夠。
// 左右小指都能按的 E、F、F#：查表前一律換成左邊那一位（叫 P_E、P_F、P_FS），兩邊都按也一樣。

/** 24 個控制：7 孔＋17 鍵。type：'hole' 孔／'close' 平常開、按了關／'open' 平常關、按了開一個孔。finger 是 null＝誰按沒核對（兩個 sliver）。 */
export const KEYS = [
    { id: 'T', hand: 'L', finger: 'thumb', type: 'hole', name: '拇指孔' },
    { id: 'L1', hand: 'L', finger: 'index', type: 'hole', name: '左手第一孔' },
    { id: 'L2', hand: 'L', finger: 'middle', type: 'hole', name: '左手第二孔' },
    { id: 'L3', hand: 'L', finger: 'ring', type: 'hole', name: '左手第三孔' },
    { id: 'R1', hand: 'R', finger: 'index', type: 'hole', name: '右手第一孔' },
    { id: 'R2', hand: 'R', finger: 'middle', type: 'hole', name: '右手第二孔' },
    { id: 'R3', hand: 'R', finger: 'ring', type: 'hole', name: '右手第三孔' },
    { id: 'REG', hand: 'L', finger: 'thumb', type: 'open', name: '高音鍵' },
    { id: 'A', hand: 'L', finger: 'index', type: 'open', name: 'A 鍵' },
    { id: 'GS', hand: 'L', finger: 'index', type: 'open', name: 'G♯ 側鍵' },
    { id: 'LP_E', hand: 'L', finger: 'pinky', type: 'close', name: '左小指 E/B' },
    { id: 'LP_F', hand: 'L', finger: 'pinky', type: 'close', name: '左小指 F/C' },
    { id: 'LP_FS', hand: 'L', finger: 'pinky', type: 'close', name: '左小指 F♯/C♯' },
    { id: 'LP_CS', hand: 'L', finger: 'pinky', type: 'open', name: '左小指 C♯/G♯' },
    { id: 'L_EBS', hand: 'L', finger: null, type: 'open', name: '左手 E♭/B♭ 小鍵' },
    { id: 'SK1', hand: 'R', finger: 'index', type: 'open', name: '右側鍵 1' },
    { id: 'SK2', hand: 'R', finger: 'index', type: 'open', name: '右側鍵 2' },
    { id: 'SK3', hand: 'R', finger: 'index', type: 'open', name: '右側鍵 3' },
    { id: 'SK4', hand: 'R', finger: 'index', type: 'open', name: '右側鍵 4' },
    { id: 'RP_E', hand: 'R', finger: 'pinky', type: 'close', name: '右小指 E/B' },
    { id: 'RP_F', hand: 'R', finger: 'pinky', type: 'close', name: '右小指 F/C' },
    { id: 'RP_FS', hand: 'R', finger: 'pinky', type: 'close', name: '右小指 F♯/C♯' },
    { id: 'RP_GS', hand: 'R', finger: 'pinky', type: 'open', name: '右小指 G♯/D♯' },
    { id: 'R_BFS', hand: 'R', finger: null, type: 'open', name: '右手 B/F♯ 小鍵' }
];

/** 左右小指都能按的三組：P_E＝LP_E 或 RP_E…（C#/G# 只有左邊、G#/D# 只有右邊，不在這裡）。 */
export const PINKY_EITHER = { P_E: ['LP_E', 'RP_E'], P_F: ['LP_F', 'RP_F'], P_FS: ['LP_FS', 'RP_FS'] };
/** 合併之後的名字（nearest 的「多按了／少按了」會用到 P_E 這種）。 */
export const PINKY_NAMES = { P_E: '小指 E/B（左右都可以）', P_F: '小指 F/C（左右都可以）', P_FS: '小指 F♯/C♯（左右都可以）' };

// 低音區（研究 3.3 的表，譜上的音）
export const LOW = [
    ['E3', 'T L1 L2 L3 R1 R2 R3 P_E'], ['F3', 'T L1 L2 L3 R1 R2 R3 P_F'], ['F#3', 'T L1 L2 L3 R1 R2 R3 P_FS'],
    ['G3', 'T L1 L2 L3 R1 R2 R3'], ['G#3', 'T L1 L2 L3 R1 R2 R3 RP_GS'], ['A3', 'T L1 L2 L3 R1 R2'],
    ['Bb3', 'T L1 L2 L3 R1'], ['B3', 'T L1 L2 L3 R2'], ['C4', 'T L1 L2 L3'], ['C#4', 'T L1 L2 L3 LP_CS'],
    ['D4', 'T L1 L2'], ['Eb4', 'T L1 L2 SK4'], ['E4', 'T L1'], ['F4', 'T']
];
/** 中音區＝低音區每一列加 REG、音高加十二度（19 個半音）：B4…C6（研究 3.3，A1 與 A2 兩頁吻合）。 */
export const CLARION = { shift: 19, add: 'REG' };
/** 喉音區（拇指孔開著）。G4＝什麼都不按（研究註明 WFG 的符號轉換後不確定）。 */
export const THROAT = [['F#4', 'L1'], ['G4', ''], ['G#4', 'GS'], ['A4', 'A'], ['Bb4', 'REG A']];
/** 替代指法，全部單一來源（研究 3.4），verified:false。clarion:true＝也加 REG 展開出中音區那一個。 */
export const ALTS = [
    { note: 'Eb4', keys: 'T L1 L2 L_EBS', clarion: true },        // 也生出 Bb5
    { note: 'Eb4', keys: 'T L1 R1', clarion: true },              // 叉指法
    { note: 'Eb4', keys: 'T L1 R2', clarion: true },              // 叉指法
    { note: 'Bb4', keys: 'REG A L3 R1 R3 P_F' },
    { note: 'B3', keys: 'T L1 L2 L3 R1 R_BFS', clarion: true }    // 也生出 F#5
    // TODO：F#4 的半音階指法（「T＋右側鍵」）研究寫不確定是哪幾個側鍵 → 先不收，等會吹的人說。
    // TODO：研究 3.4 的 A4「A 鍵＋右手 R2 R3＋右小指 F」沒收成替代指法：它照容錯 T1 本來就認得成 A4。
    // TODO：喉音 B♭4 研究說 WFG 列了六七種，研究只抄出一種（上面那一筆），其他的沒收。
];
/** 高音域 C#6～G6（研究 3.3，單一來源、符號有損失）：verified:false，第一版不保證。L1 開著當氣孔。 */
export const ALTISSIMO = [
    ['C#6', 'REG T L2 L3 R1 R2'], ['D6', 'REG T L2 L3 R1 RP_GS'], ['Eb6', 'REG T L2 L3 R1 R_BFS RP_GS'],
    ['E6', 'REG T L2 L3 RP_GS'], ['F6', 'REG T L2 L3 LP_CS RP_GS'], ['F#6', 'REG T L2 RP_GS'], ['G6', 'REG T L2 R1 R2 RP_GS']
];

/** 會吹單簧管的人看過之後填日期（跟 finddata 的 CHECKED 同一種意思）。 */
export const CHECKED = null;

// ── 位元 ──
const BIT = {};
KEYS.forEach((k, i) => { BIT[k.id] = 1 << i; });
BIT.P_E = BIT.LP_E; BIT.P_F = BIT.LP_F; BIT.P_FS = BIT.LP_FS;
const RPE = BIT.RP_E, RPF = BIT.RP_F, RPFS = BIT.RP_FS, LPE = BIT.LP_E, LPF = BIT.LP_F, LPFS = BIT.LP_FS;
const RIGHT_PINKY_EFS = RPE | RPF | RPFS;
/** 全部 24 個都按著的值（2^24 − 1）。 */
export const ALL = (1 << KEYS.length) - 1;

/** 一個名字的那一位；P_E／P_F／P_FS 是左小指那一位。認不得丟錯。 */
export function bitOf(id) {
    if (!Object.prototype.hasOwnProperty.call(BIT, id)) throw new Error('單簧管沒有這個鍵：' + id);
    return BIT[id];
}

/** 'T L1 L2'、['T','L1']、Set、或已經是整數 → 整數。 */
export function toMask(pressed) {
    if (typeof pressed === 'number') return pressed & ALL;
    if (pressed == null) return 0;
    let list;
    if (typeof pressed === 'string') list = pressed.split(/\s+/).filter(Boolean);
    else if (Array.isArray(pressed)) list = pressed;
    else if (typeof pressed.forEach === 'function') { list = []; pressed.forEach(v => list.push(v)); }
    else throw new Error('看不懂的按鍵集合');
    let m = 0;
    for (let i = 0; i < list.length; i++) m |= bitOf(list[i]);
    return m;
}

/** 整數 → 名字（照 KEYS 的順序；不合併小指）。 */
export function idsOf(mask) {
    const out = [];
    for (let i = 0; i < KEYS.length; i++) if (mask & (1 << i)) out.push(KEYS[i].id);
    return out;
}

/** 右小指的 E、F、F# 換成左邊那一位（兩邊都按也一樣）。 */
export function canonical(mask) {
    let m = mask & ALL;
    if (!(m & RIGHT_PINKY_EFS)) return m;
    if (m & RPE) m = (m & ~RPE) | LPE;
    if (m & RPF) m = (m & ~RPF) | LPF;
    if (m & RPFS) m = (m & ~RPFS) | LPFS;
    return m;
}

/** 合併過的整數 → 名字（LP_E／LP_F／LP_FS 寫成 P_E／P_F／P_FS）。 */
export function canonicalIds(mask) {
    return idsOf(canonical(mask)).map(id => id === 'LP_E' ? 'P_E' : id === 'LP_F' ? 'P_F' : id === 'LP_FS' ? 'P_FS' : id);
}

/** 名字 → 給人看的字（P_E 這種也認得）。 */
export function keyName(id) {
    if (PINKY_NAMES[id]) return PINKY_NAMES[id];
    for (let i = 0; i < KEYS.length; i++) if (KEYS[i].id === id) return KEYS[i].name;
    return id;
}

// 音名 → MIDI（只給這張表用；跟 notes.js 的 parseNote 同一種寫法，這裡自己帶一份免得 import）
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function noteMidi(text) {
    const m = /^([A-G])(#|b)?(\d)$/.exec(text);
    if (!m) throw new Error('看不懂的音名：' + text);
    return (parseInt(m[3], 10) + 1) * 12 + LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
/** MIDI → 'Bb4' 這種 ASCII 寫法（表裡用的那一種）。 */
export function midiText(midi) {
    return NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

/** 音域：譜上 E3～G6。 */
export const LOWEST = noteMidi('E3');
export const HIGHEST = noteMidi('G6');

// ── 容錯（每條都 verified:false；T1 是一般知識，研究裡沒有來源）──
const ALTISSIMO_SHAPE = BIT.REG | BIT.T | BIT.L2;
/** 高音域的形狀：高音鍵、拇指孔、L2 都按著、L1 開著（L1 當氣孔；高音域七個音都按 L2，中音區的 C6＝只按 T＋REG 沒有，所以不會被誤傷）。容錯規則不套在這種形狀上，理由見規格檔尾的 S2 實作紀錄。 */
export function altissimoShape(m) {
    return (m & ALTISSIMO_SHAPE) === ALTISSIMO_SHAPE && !(m & BIT.L1);
}
/** when(合併過的整數) 成立時（openIds 都開著、不是高音域的形狀），dropIds 這幾個鍵不影響音高。 */
export const TOLERANCE = [
    { id: 'T1', text: '喉音放著右手：拇指孔、L2、L3 都開著時，右手三孔和小指鍵不管', verified: false,
        openIds: ['T', 'L2', 'L3'], dropIds: ['R1', 'R2', 'R3', 'P_E', 'P_F', 'P_FS', 'RP_GS'] },
    { id: 'T2', text: 'R3 開著時，小指的 E、F、F♯、G♯/D♯ 不管（管的孔在第一個開孔下面）', verified: false,
        openIds: ['R3'], dropIds: ['P_E', 'P_F', 'P_FS', 'RP_GS'] },
    { id: 'T3', text: 'L3 開著時，左小指 C♯/G♯ 不管', verified: false,
        openIds: ['L3'], dropIds: ['LP_CS'] }
];
TOLERANCE.forEach(r => {
    r.open = toMask(r.openIds);
    r.drop = toMask(r.dropIds);
    const open = r.open;
    r.when = m => (m & open) === 0 && !altissimoShape(m);
});
const TOL_N = TOLERANCE.length;
const TOL_OPEN = TOLERANCE.map(r => r.open), TOL_DROP = TOLERANCE.map(r => r.drop);
const L1_BIT = BIT.L1;

// ── 展開成完整的表 ──
/** 每一筆 { midi, note, label: basic|clarion|throat|alt|altissimo, base: 是不是那 33 個基本指法之一, verified, mask, ids } */
export const ENTRIES = [];
const TABLE = new Map();     // 合併過的整數 → ENTRIES 的那一筆

function addEntry(midi, label, keys, verified) {
    const mask = canonical(toMask(keys));
    const e = { midi, note: midiText(midi), label, base: label === 'basic' || label === 'clarion' || label === 'throat', verified, mask, ids: canonicalIds(mask) };
    if (TABLE.has(mask)) {
        const o = TABLE.get(mask);
        throw new Error('同一組按法對到兩個音：' + e.ids.join(' ') + ' → ' + o.note + '（' + o.label + '）和 ' + e.note + '（' + label + '）');
    }
    TABLE.set(mask, e);
    ENTRIES.push(e);
    return e;
}
LOW.forEach(([n, k]) => addEntry(noteMidi(n), 'basic', k, true));
LOW.forEach(([n, k]) => addEntry(noteMidi(n) + CLARION.shift, 'clarion', k + ' ' + CLARION.add, true));
THROAT.forEach(([n, k]) => addEntry(noteMidi(n), 'throat', k, true));
ALTS.forEach(a => {
    addEntry(noteMidi(a.note), 'alt', a.keys, false);
    if (a.clarion) addEntry(noteMidi(a.note) + CLARION.shift, 'alt', a.keys + ' ' + CLARION.add, false);
});
ALTISSIMO.forEach(([n, k]) => addEntry(noteMidi(n), 'altissimo', k, false));

/** 33 個基本指法（低音區、喉音、中音區），照音高排。 */
export const BASIC = ENTRIES.filter(e => e.base).sort((a, b) => a.midi - b.midi);

// 查表用的小雜湊（開放定址，256 格；表只有幾十筆）。Map 也查得到，但這台電腦上一次 get 要兩百多奈秒，窮舉 2^24 組會跑好幾分鐘。
const SLOTS = 256;
const SLOT_KEY = new Int32Array(SLOTS).fill(-1);
const SLOT_VAL = new Array(SLOTS);
function slotOf(m) { return Math.imul(m, 0x9E3779B1) >>> 24; }
ENTRIES.forEach(e => {
    let i = slotOf(e.mask);
    while (SLOT_KEY[i] !== -1) i = (i + 1) & (SLOTS - 1);
    SLOT_KEY[i] = e.mask; SLOT_VAL[i] = e;
});
function get(m) {
    let i = slotOf(m);
    for (;;) {
        const k = SLOT_KEY[i];
        if (k === m) return SLOT_VAL[i];
        if (k === -1) return null;
        i = (i + 1) & (SLOTS - 1);
    }
}

// 查表的核心（一條路，不配置物件：窮舉測試 2^24 組要快）。找到回那一筆，順便把「拿掉了哪些、用了哪幾條」放在 found。
const found = { dropped: 0, rules: 0 };
function find(m) {
    found.dropped = 0; found.rules = 0;
    const hit = get(m);
    if (hit) return hit;
    // 高音域的形狀不套容錯（條件跟 TOLERANCE[i].when 一樣，這裡展開寫是為了快）
    if ((m & ALTISSIMO_SHAPE) === ALTISSIMO_SHAPE && !(m & L1_BIT)) return null;
    // 每條單獨試一次
    for (let i = 0; i < TOL_N; i++) {
        if ((m & TOL_OPEN[i]) !== 0 || !(m & TOL_DROP[i])) continue;
        const e = get(m & ~TOL_DROP[i]);
        if (e) { found.dropped = m & TOL_DROP[i]; found.rules = 1 << i; return e; }
    }
    // 全部一起試：一直套到不能再套（拿掉鍵不會改變高音域的形狀：REG、T、L1 都不在任何一條的 drop 裡）
    let x = m, rules = 0, changed = true;
    while (changed) {
        changed = false;
        for (let i = 0; i < TOL_N; i++) {
            if ((x & TOL_OPEN[i]) === 0 && (x & TOL_DROP[i])) { x &= ~TOL_DROP[i]; rules |= 1 << i; changed = true; }
        }
    }
    if (x !== m) {
        const e = get(x);
        if (e) { found.dropped = m & ~x; found.rules = rules; return e; }
    }
    return null;
}

/**
 * 按下的集合 → { midi（譜上）, note, label, verified（那一筆指法本身）, dropped: 被容錯拿掉的鍵, rules: 用到的容錯 } 或 null。
 * 先完全比對（替代指法、高音域在這一步就認得，不會被容錯蓋掉），再每條容錯單獨試一次、最後全部一起試（一直套到不能再套為止）。
 * 容錯規則本身都沒核對（TOLERANCE[i].verified 是 false）；rules 不是空的就代表用到了。
 */
export function fingeringOf(pressed) {
    const e = find(canonical(toMask(pressed)));
    if (!e) return null;
    const rules = [];
    for (let i = 0; i < TOLERANCE.length; i++) if (found.rules & (1 << i)) rules.push(TOLERANCE[i].id);
    return { midi: e.midi, note: e.note, label: e.label, verified: e.verified, dropped: canonicalIds(found.dropped), rules };
}

/** 跟 fingeringOf 同一條路，只回譜上的 MIDI，認不得回 −1（不配置物件，給窮舉測試和每次手指一動就要查的地方）。 */
export function midiOf(pressed) {
    const e = find(canonical(typeof pressed === 'number' ? pressed & ALL : toMask(pressed)));
    return e ? e.midi : -1;
}

/** 全部容錯一起套，一直套到不能再套（條件都是「某個孔開著」，拿掉鍵只會讓更多條件成立，所以結果跟順序無關）。 */
export function reduce(mask) {
    let m = canonical(mask);
    const rules = [];
    let changed = true;
    while (changed) {
        changed = false;
        for (let i = 0; i < TOLERANCE.length; i++) {
            const r = TOLERANCE[i];
            if (r.when(m) && (m & r.drop)) { m &= ~r.drop; if (rules.indexOf(r.id) < 0) rules.push(r.id); changed = true; }
        }
    }
    return { mask: m, rules };
}

function popcount(x) {
    let n = 0;
    while (x) { x &= x - 1; n++; }
    return n;
}

/**
 * 最接近的基本指法（33 個裡面，漢明距離 ≤ maxDistance（預設 2），最多 limit（預設 2）個）。
 * 每個 { midi, note, label, distance, extra: 多按了的鍵, missing: 少按了的鍵 }；P_E 這種合併過的名字。
 * 同距離時照音高排（低的先）。
 */
export function nearest(pressed, maxDistance, limit) {
    const max = maxDistance == null ? 2 : maxDistance, lim = limit == null ? 2 : limit;
    const m = canonical(toMask(pressed));
    const list = [];
    for (let i = 0; i < BASIC.length; i++) {
        const e = BASIC[i], diff = m ^ e.mask, d = popcount(diff);
        if (d <= max) list.push({ midi: e.midi, note: e.note, label: e.label, distance: d, extra: canonicalIds(m & ~e.mask), missing: canonicalIds(e.mask & ~m) });
    }
    list.sort((a, b) => a.distance - b.distance || a.midi - b.midi);
    return list.slice(0, lim);
}

/** 「多按了 R2、少按了 拇指孔」這種一句話（給畫面的淡提示用）。 */
export function diffText(item) {
    const parts = [];
    if (item.extra.length) parts.push('多按了 ' + item.extra.map(keyName).join('、'));
    if (item.missing.length) parts.push('少按了 ' + item.missing.map(keyName).join('、'));
    return parts.join('，');
}

/** 一個音（譜上 MIDI）的所有指法（基本的先），給畫面和測試用。 */
export function fingeringsFor(midi) {
    return ENTRIES.filter(e => e.midi === midi).sort((a, b) => (b.base ? 1 : 0) - (a.base ? 1 : 0));
}
