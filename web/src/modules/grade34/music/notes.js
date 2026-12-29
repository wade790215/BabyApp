// 營地樂器的音高小工具（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.1、2.7）：MIDI 和頻率互換、音名、單簧管的移調。
// 純函式，不 import 任何東西（Node 測得到）。頻率一律 A4＝440、十二平均律。
// MIDI：中央 C（C4）＝60、A4＝69。

export const A4_MIDI = 69;
export const A4_HZ = 440;

/** 音名的兩種寫法：'abc'（預設）＝C D E、'solfege'＝固定唱名 Do Re Mi（C 一定是 Do）。 */
export const NAME_MODES = ['abc', 'solfege'];
export const DEFAULT_MODE = 'abc';

// 拼法固定（不管調號）：升記號只用在 C♯、F♯、G♯，降記號只用在 E♭、B♭
const ABC = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
const SOLFEGE = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'Si♭', 'Si'];

/** 單簧管（降 B 調）：譜上的音比實際聽到的高大二度，所以實際＝譜上 − 2。 */
export const CLARINET_SHIFT = -2;

export function midiToFreq(midi) {
    return A4_HZ * Math.pow(2, (midi - A4_MIDI) / 12);
}

/** 頻率 → MIDI（有小數，四捨五入自己做）。 */
export function freqToMidi(freq) {
    return A4_MIDI + 12 * Math.log(freq / A4_HZ) / Math.LN2;
}

/** 0～11：C＝0、C♯＝1 … B＝11。負數也對。 */
export function pitchClass(midi) {
    return ((Math.round(midi) % 12) + 12) % 12;
}

/** 科學音高記號的八度：C4＝60 → 4、B3＝59 → 3。 */
export function octaveOf(midi) {
    return Math.floor(Math.round(midi) / 12) - 1;
}

/** 認不得的值當預設（不寫回）。 */
export function normalizeMode(mode) {
    return mode === 'solfege' ? 'solfege' : DEFAULT_MODE;
}

/** 音名設定存在這台裝置（core 的 prefs、不同步）的鑰匙（規格 2.7）。 */
export const NAME_MODE_KEY = 'babyapp.g34.noteNames';

/** 從 store（有 getString(key, fallback) 的東西，例如 core 的 prefs）讀音名設定；認不得的值當預設、不寫回。 */
export function loadNameMode(store) {
    const raw = store && store.getString ? store.getString(NAME_MODE_KEY, DEFAULT_MODE) : DEFAULT_MODE;
    return normalizeMode(raw);
}

/** 寫音名設定（只寫兩種認得的值），回寫進去的值。 */
export function saveNameMode(store, mode) {
    const m = normalizeMode(mode);
    if (store && store.set) store.set(NAME_MODE_KEY, m);
    return m;
}

/** 另一種寫法（切換鈕用）。 */
export function otherMode(mode) {
    return normalizeMode(mode) === 'solfege' ? 'abc' : 'solfege';
}

/** 音名。withOctave 的話後面接八度數字：'C4'、'Do4'、'B♭3'。 */
export function noteName(midi, mode, withOctave) {
    const list = normalizeMode(mode) === 'solfege' ? SOLFEGE : ABC;
    const name = list[pitchClass(midi)];
    return withOctave ? name + octaveOf(midi) : name;
}

/** 十二個音名（給測試和畫面列表用）。 */
export function namesOf(mode) {
    return (normalizeMode(mode) === 'solfege' ? SOLFEGE : ABC).slice();
}

/** 單簧管譜上的音 → 實際的音（−2 半音）。 */
export function writtenToSounding(midi) {
    return midi + CLARINET_SHIFT;
}

/** 實際的音 → 單簧管譜上的音（+2 半音）。 */
export function soundingToWritten(midi) {
    return midi - CLARINET_SHIFT;
}

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/**
 * 'C4'、'F#3'、'Bb4'、'B♭4'、'C♯6' → MIDI；寫錯回 null。
 * 給資料表和測試用（指法表寫的是 'Bb4' 這種 ASCII）。
 */
export function parseNote(text) {
    const m = /^([A-Ga-g])(#|b|♯|♭)?(-?\d)$/.exec(String(text).trim());
    if (!m) return null;
    const accidental = m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0;
    return (parseInt(m[3], 10) + 1) * 12 + LETTER[m[1].toUpperCase()] + accidental;
}
