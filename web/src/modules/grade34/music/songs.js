// 音樂遊戲：讀曲譜、移調、檢查、兩份譜比對（2026-12-31 M1，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 4.1～4.3）。
// 純函式，只 import 同一個資料夾的 notes／layouts／clarinetdata，Node 直接測得到。曲譜的寫法在 songdata.js 開頭。
//
//   parseNotes(文字)                      → { events, measures, errors }
//   buildTune(song, { instrument, part }) → 畫面、follow.js、player.js 都吃這一份（下面叫 tune）
//   validateSong(song)、validateSongs(songs, checked) → { errors, warnings }（白話的一句一句）
//   readSheet(第二份的檔案內容)           → { notes, shift, errors }
//   compareNotes(甲, 乙, 乙先移幾個半音)  → { same, errors, differences }
//   checkSongs(songs, checked, sheetOf)   → { ok, lines, summary }（tools/song-check.mjs 印的就是這個）
//
// 時值一律是 [分子, 分母]（約分過、都是正整數），相加、比較都不變成小數；只有 player 換算成毫秒的那一刻才用 toNumber。
// 單簧管低一個全音「只在 buildTune 這一層轉」：note.midi 是譜上（畫面上）的音、note.sound 是要送去合成的音。
//   follow 比的是 midi，player 的 noteOn 要發的是 sound；畫面拿到 note.sound 之後不要再叫一次 writtenToSounding。
import { parseNote, noteName, writtenToSounding } from './notes.js';
import { clampStart, windowOf } from './layouts.js';
import { fingeringsFor } from './clarinetdata.js';

// ───── 分數 ─────
function gcd(a, b) { while (b) { const t = a % b; a = b; b = t; } return a; }
/** [分子, 分母] 約分（分子可以是 0）。 */
export function frac(n, d) {
    const g = gcd(Math.abs(n), d) || 1;
    return [n / g, d / g];
}
export function addFrac(a, b) { return frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]); }
export function subFrac(a, b) { return frac(a[0] * b[1] - b[0] * a[1], a[1] * b[1]); }
export function sameFrac(a, b) { return a[0] * b[1] === b[0] * a[1]; }
export function toNumber(f) { return f[0] / f[1]; }
/** 給人看的：'2'、'3/2'。 */
export function beatText(f) { return f[1] === 1 ? String(f[0]) : f[0] + '/' + f[1]; }

const MAX_BEAT = 64;
/** '2'、'1:3' → [分子, 分母]；看不懂、0、太大都回 null。 */
export function parseBeats(text) {
    const m = /^(\d{1,2})(?::(\d{1,2}))?$/.exec(text);
    if (!m) return null;
    const n = parseInt(m[1], 10), d = m[2] === undefined ? 1 : parseInt(m[2], 10);
    if (n < 1 || d < 1 || n > MAX_BEAT || d > MAX_BEAT) return null;
    return frac(n, d);
}

// ───── 讀音符 ─────
const PITCH = /^[A-G](#|b|♯|♭)?\d$/;
const nameOf = midi => noteName(midi, 'abc', true);
/** 打成全形的符號 → 該用的半形和它是做什麼的。 */
const FULL_WIDTH = { '，': ['換氣', ','], '｜': ['小節線', '|'], '／': ['拍數', '/'], '：': ['分數拍', ':'], '～': ['連起來', '~'], '〜': ['連起來', '~'], '＃': ['升記號', '#'] };
function fullWidthHint(token) {
    for (const c in FULL_WIDTH) if (token.indexOf(c) >= 0) return FULL_WIDTH[c][0] + '要用半形的 ' + FULL_WIDTH[c][1] + '，不是全形的 ' + c;
    return '';
}
const whereText = (measure, index) => '第 ' + measure + ' 小節第 ' + index + ' 個音';

/**
 * 音符字串 → { events, measures, errors }。
 *   events：   { measure, index（都從 1 數；休止和 ~ 也各算一個，換氣的 , 不算）, midi（休止是 null）, tie, beats, at（從頭算第幾拍）, breath, token }
 *   measures： { number, beats, bad（這一小節有看不懂的東西，拍數不可信） }
 *   errors：   { measure, index, text }，text 自己就說得出第幾小節第幾個音
 */
export function parseNotes(text) {
    const events = [], measures = [], errors = [];
    if (typeof text !== 'string' || !text.trim()) {
        errors.push({ measure: 0, index: 0, text: '沒有音符' });
        return { events, measures, errors };
    }
    const bars = text.replace(/\|/g, ' | ').trim().split('|');
    if (bars.length > 1 && !bars[bars.length - 1].trim()) bars.pop();       // 最後一條小節線可寫可不寫
    let at = [0, 1], prev = null;           // prev：上一個讀懂的東西（看 ~ 要接誰）；看不懂的東西之後是 undefined＝不追究
    bars.forEach((bar, b) => {
        const number = b + 1, tokens = bar.trim().split(/\s+/).filter(Boolean);
        const measure = { number, beats: [0, 1], bad: false };
        measures.push(measure);
        if (!tokens.some(x => x !== ',')) {
            measure.bad = true;
            errors.push({ measure: number, index: 0, text: '第 ' + number + ' 小節是空的（整小節休息要寫 R）' });
        }
        let count = 0;                      // 這一小節到現在幾個音
        tokens.forEach(token => {
            const place = count ? whereText(number, count) + '後面' : '第 ' + number + ' 小節最前面', wide = fullWidthHint(token);
            if (token === '，' || token === '｜') {         // 自己一個的符號：不算一個音
                if (token === '｜') { measure.bad = true; prev = undefined; }      // 兩小節黏在一起了，拍數不可信
                errors.push({ measure: number, index: count, text: place + '的「' + token + '」：' + wide });
                return;
            }
            if (token === ',') {
                const why = prev === null ? '前面沒有音' : prev && prev.midi === null ? '前面是休止，本來就可以換氣' : prev && prev.breath ? '連續寫了兩個' : '';
                if (why) errors.push({ measure: number, index: count, text: place + '的換氣「,」：' + why });
                else if (prev) prev.breath = true;
                return;
            }
            const index = ++count;
            const fail = why => {
                measure.bad = true;
                prev = undefined;
                errors.push({ measure: number, index, text: whereText(number, index) + '「' + token + '」：' + why });
            };
            if (wide) { fail(wide); return; }
            if (token.indexOf(',') >= 0) { fail('換氣的 , 要用空白跟音分開'); return; }
            const tie = token.charAt(0) === '~', body = tie ? token.slice(1) : token;
            const slash = body.indexOf('/'), pitch = slash < 0 ? body : body.slice(0, slash);
            const beats = slash < 0 ? [1, 1] : parseBeats(body.slice(slash + 1));
            let midi = null;
            if (pitch !== 'R') {
                midi = PITCH.test(pitch) ? parseNote(pitch) : null;
                if (midi === null) { fail('看不懂的音名（要像 C4、F#4、Bb3，休止是 R）'); return; }
            }
            if (!beats) { fail('看不懂的拍數（要像 /2、/1:2、/1:3，不收小數）'); return; }
            if (tie) {
                if (midi === null) { fail('休止不能用 ~ 連'); return; }
                if (prev === null || (prev && prev.midi === null)) { fail('~ 前面沒有音可以連'); return; }
                if (prev && prev.midi !== midi) { fail('~ 只能連同一個音，前一個是 ' + nameOf(prev.midi)); return; }
                if (prev && prev.breath) { fail('前面有換氣的 ,，不能再用 ~ 連'); return; }
            }
            const e = { measure: number, index, midi, tie, beats, at, breath: false, token };
            events.push(e);
            prev = e;
            at = addFrac(at, beats);
            measure.beats = addFrac(measure.beats, beats);
        });
    });
    return { events, measures, errors };
}

/** 整串移幾個半音（休止不動），回新的一份。 */
export function transpose(events, semitones) {
    return events.map(e => Object.assign({}, e, { midi: e.midi === null ? null : e.midi + semitones }));
}

/** events → 要彈的音：休止拿掉、~ 併進前一個。from 是這一串從第幾拍開始（at 改成從它算起）。 */
function notesOf(events, from) {
    const notes = [];
    let last = null;
    for (let k = 0; k < events.length; k++) {
        const e = events[k];
        if (e.midi === null) { last = null; continue; }
        if (e.tie && last) { last.beats = addFrac(last.beats, e.beats); last.breath = e.breath; continue; }
        last = { i: notes.length, midi: e.midi, sound: e.midi, at: subFrac(e.at, from), beats: e.beats, measure: e.measure, index: e.index, breath: e.breath };
        notes.push(last);
    }
    return notes;
}

/** 每一段：[{ part, from, to }]（part 從 1 數；from～to 是小節，都含）。 */
export function partsOf(song) {
    const count = parseNotes(song.notes).measures.length;
    return song.parts.map((from, k) => ({ part: k + 1, from, to: k + 1 < song.parts.length ? song.parts[k + 1] - 1 : count }));
}

/** 這一首有沒有這一檔：mode 是 'piano'、'simple'（單簧管簡單檔）、'formal'（單簧管正式檔）。 */
export function hasMode(song, mode) {
    if (mode === 'piano') return true;
    if (mode === 'simple') return !!song.clarinet;
    return mode === 'formal' && !!song.clarinet && song.clarinet.formal === true;
}

/**
 * 做成可以彈、可以播的一份。opts：{ instrument: 'piano'（預設）|'clarinet', part: 第幾段（不給＝整首） }。
 * 回 { id, instrument, part（整首是 0）, whole, bpm, meter, start, beats（總長）, notes }。
 *   whole＝從第一小節到最後一小節都在裡面（只切一段的曲子選第 1 段也算整首）；
 *   notes 每個：{ i, midi（譜上）, sound（實際要發的）, at、beats（[分子, 分母]，at 從這一份的開頭算）, measure, index, breath（後面要不要換氣，只給畫面看） }；
 *   休止不在 notes 裡，看得出來的是 at 中間空著；~ 已經併成一個長音。
 *   一段的開頭剛好是 ~：前面那個音不在這一段裡，就當成一個要彈的音。
 * 曲譜有錯、沒有這一段、沒有單簧管版都會丟錯。
 */
export function buildTune(song, opts) {
    const o = opts || {}, instrument = o.instrument || 'piano', part = o.part || 0;
    if (instrument !== 'piano' && instrument !== 'clarinet') throw new Error('沒有這種樂器：' + instrument);
    if (instrument === 'clarinet' && !song.clarinet) throw new Error(song.id + ' 沒有單簧管版');
    const parsed = parseNotes(song.notes);
    if (parsed.errors.length) throw new Error(song.id + '：' + parsed.errors[0].text);
    const count = parsed.measures.length, parts = partsOf(song);
    if (part && !parts[part - 1]) throw new Error(song.id + ' 沒有第 ' + part + ' 段');
    const range = part ? parts[part - 1] : { from: 1, to: count };
    let events = parsed.events.filter(e => e.measure >= range.from && e.measure <= range.to);
    if (instrument === 'clarinet') events = transpose(events, song.clarinet.shift);
    const notes = notesOf(events, events[0].at);
    if (instrument === 'clarinet') notes.forEach(n => { n.sound = writtenToSounding(n.midi); });
    return {
        id: song.id, instrument, part, whole: range.from === 1 && range.to === count,
        bpm: song.bpm, meter: song.meter, start: song.start,
        beats: events.reduce((sum, e) => addFrac(sum, e.beats), [0, 1]), notes
    };
}

// ───── 檢查 ─────
/** 跟 savemerge.js 的 ID 同一條（那邊沒有 export；song-test 拿 cleanBundle 對過兩邊一不一樣）。 */
const ID = /^[a-z0-9-]{1,32}$/;
const PREFIX = 'song-';
const FIELDS = ['id', 'title', 'composer', 'order', 'meter', 'pickup', 'key', 'bpm', 'start', 'notes', 'parts', 'clarinet', 'range', 'moved', 'source', 'onlySource', 'differences', 'caveat', 'fact'];
const SOURCE_FIELDS = ['what', 'publisher', 'year', 'url', 'bars'];
/** 單簧管譜上的音域：簡單檔 E3～C6、正式檔 E3～B♭4，正式檔超過 G4 提醒。 */
export const CLARINET_RANGE = { low: parseNote('E3'), simple: parseNote('C6'), formal: parseNote('Bb4'), warn: parseNote('G4') };

const isText = v => typeof v === 'string' && v.trim() !== '';
const isInt = v => typeof v === 'number' && isFinite(v) && Math.floor(v) === v;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
function unknownFields(o, allowed) { return Object.keys(o).filter(k => allowed.indexOf(k) < 0); }
function isDate(v) {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
/** 弱起：0 或 '1:2'、1 這種 → 分數；看不懂回 null。 */
function pickupOf(v) { return v === 0 ? [0, 1] : parseBeats(String(v)); }

function checkMeasures(song, measures, err) {
    const m = song.meter;
    if (!Array.isArray(m) || m.length !== 2 || !isInt(m[0]) || m[0] < 1 || [1, 2, 4, 8, 16].indexOf(m[1]) < 0) { err('meter（拍號）要像 [3, 4]'); return; }
    const full = [m[0], 1], pickup = pickupOf(song.pickup);
    if (!pickup || toNumber(pickup) >= m[0]) { err('pickup（弱起）要是 0，或比一小節短的拍數（分數寫 \'1:2\'）'); return; }
    const weak = pickup[0] > 0, last = measures.length;
    if (weak && last < 2) { err('有弱起，但是只有一個小節'); return; }
    measures.forEach(x => {
        if (x.bad) return;          // 看不懂的地方已經講過了
        let want = full, why = '';
        if (weak && x.number === 1) { want = pickup; why = '（弱起）'; }
        else if (weak && x.number === last) { want = subFrac(full, pickup); why = '（最後一小節加上弱起要剛好一小節）'; }
        if (!sameFrac(x.beats, want)) err('第 ' + x.number + ' 小節是 ' + beatText(x.beats) + ' 拍，應該是 ' + beatText(want) + ' 拍' + why);
    });
}

function checkParts(song, parsed, err) {
    const p = song.parts, count = parsed.measures.length;
    if (!Array.isArray(p) || !p.length) { err('parts（分段）至少要有 [1]'); return; }
    let ok = true;
    const bad = text => { ok = false; err(text); };
    if (p[0] !== 1) bad('parts 的第 1 段要從第 1 小節開始，現在是第 ' + p[0] + ' 小節');
    p.forEach((from, k) => {
        if (!isInt(from) || from < 1 || from > count) bad('parts 的第 ' + (k + 1) + ' 段從第 ' + from + ' 小節開始，可是只有 ' + count + ' 小節');
        else if (k > 0 && !(from > p[k - 1])) bad('parts 的順序不對：第 ' + (k + 1) + ' 段從第 ' + from + ' 小節開始，沒有在第 ' + k + ' 段（第 ' + p[k - 1] + ' 小節）後面');
    });
    if (!ok) return;
    partsOf(song).forEach(r => {
        if (!parsed.events.some(e => e.midi !== null && e.measure >= r.from && e.measure <= r.to)) err('第 ' + r.part + ' 段（第 ' + r.from + '～' + r.to + ' 小節）沒有音可以彈');
    });
}

/** 琴鍵視窗直接問 layouts.js 的 windowOf（15 個白鍵，加上夾在它們中間的黑鍵；最左白鍵左邊、最右白鍵右邊的黑鍵不算）。 */
function checkPiano(song, events, err) {
    if (!isInt(song.start) || clampStart(song.start) !== song.start) { err('start 要是 A0～C6 之間的一個白鍵（MIDI 21～84），現在是 ' + song.start); return; }
    const win = windowOf(song.start);
    events.forEach(e => {
        if (e.midi !== null && win.keys.indexOf(e.midi) < 0) err(whereText(e.measure, e.index) + ' ' + nameOf(e.midi) + ' 不在鋼琴露出的琴鍵裡（' + nameOf(win.start) + '～' + nameOf(win.end) + '）');
    });
}

function checkClarinet(song, events, err, warn) {
    const c = song.clarinet;
    if (c === null) return;
    if (!isObject(c) || !isInt(c.shift) || typeof c.formal !== 'boolean') { err('clarinet 要是 { shift: 幾個半音, formal: true 或 false }，不給單簧管彈就寫 null'); return; }
    unknownFields(c, ['shift', 'formal']).forEach(k => err('clarinet 有不認得的欄位「' + k + '」'));
    const R = CLARINET_RANGE, high = c.formal ? R.formal : R.simple, label = c.formal ? '正式檔' : '簡單檔';
    transpose(events, c.shift).forEach(e => {
        if (e.midi === null) return;
        const at = '單簧管' + label + '：' + whereText(e.measure, e.index) + ' ' + nameOf(e.midi);
        if (e.midi < R.low || e.midi > high) err(at + ' 超出 ' + nameOf(R.low) + '～' + nameOf(high));
        else if (!fingeringsFor(e.midi).length) err(at + ' 沒有指法');
        else if (c.formal && e.midi > R.warn) warn(at + ' 比 ' + nameOf(R.warn) + ' 高，不好按');
    });
}

function checkSources(song, err, warn) {
    const s = song.source;
    if (!Array.isArray(s) || !s.length) { err('沒有寫出處（source）'); return; }
    s.forEach((x, k) => {
        const at = '第 ' + (k + 1) + ' 份出處';
        if (!isObject(x)) { err(at + '要是 { ' + SOURCE_FIELDS.join(', ') + ' }'); return; }
        const missing = SOURCE_FIELDS.filter(f => !isText(x[f]) && !(f === 'year' && isInt(x[f])));
        if (missing.length) err(at + '少了 ' + missing.join('、'));
        unknownFields(x, SOURCE_FIELDS).forEach(f => err(at + '有不認得的欄位「' + f + '」'));
    });
    if (!s.every(isObject)) return;
    // 同一個網址，或同一個版本（曲集、出版社、年份都一樣）掃在兩個網站，都只算一份
    const norm = v => String(v).trim().toLowerCase();
    const edition = x => [x.what, x.publisher, x.year].map(norm).join('\n');
    let different = false;
    s.forEach((a, i) => s.forEach((b, j) => { if (i < j && norm(a.url) !== norm(b.url) && edition(a) !== edition(b)) different = true; }));
    if (different) {
        if (has(song, 'onlySource')) err('已經有兩份不同的出處，onlySource 要拿掉');
    } else if (!has(song, 'onlySource')) err('沒有兩份不同的出處；真的只有一份就要在 onlySource 寫原因');
    else if (!isText(song.onlySource)) err('onlySource 要寫為什麼只有一份');
    else warn('只有一份出處：' + song.onlySource);
}

/** 一筆已知的差異寫得對不對：對回 ''，不對回為什麼。 */
function differenceProblem(d, parsed) {
    if (!isObject(d)) return '要是 { measure, index（可省略）, why }';
    const extra = unknownFields(d, ['measure', 'index', 'why']);
    if (extra.length) return '有不認得的欄位「' + extra.join('、') + '」';
    if (!isInt(d.measure) || d.measure < 1 || d.measure > parsed.measures.length) return 'measure 是 ' + d.measure + '，可是只有 ' + parsed.measures.length + ' 小節';
    if (has(d, 'index')) {
        const count = joined(parsed.events).filter(e => e.measure === d.measure).length;
        if (!isInt(d.index) || d.index < 1 || d.index > count) return 'index 是 ' + d.index + '，可是第 ' + d.measure + ' 小節只有 ' + count + ' 個音（~ 連起來的算一個；整個小節就不要寫 index）';
    }
    return isText(d.why) ? '' : '沒有寫原因（why）';
}
const overlaps = (a, b) => a.measure === b.measure && (!has(a, 'index') || !has(b, 'index') || a.index === b.index);
function checkDifferences(song, parsed, err) {
    if (!has(song, 'differences')) return;
    const list = song.differences;
    if (!Array.isArray(list) || !list.length) { err('differences 要是 [{ measure, index, why }]，沒有就整個不要寫'); return; }
    list.forEach((d, k) => {
        const why = differenceProblem(d, parsed);
        if (why) err('differences 第 ' + (k + 1) + ' 筆：' + why);
        else if (list.slice(0, k).some(x => isObject(x) && overlaps(x, d))) err('differences 第 ' + (k + 1) + ' 筆：第 ' + d.measure + ' 小節的同一個地方列了兩次');
    });
}

/** 檢查一首（規格 4.2）。回 { errors, warnings }，每一句開頭都是「哪一首：」。 */
export function validateSong(song) {
    const errors = [], warnings = [];
    if (!isObject(song)) return { errors: ['有一首不是 { … }'], warnings };
    const name = isText(song.id) ? song.id : '（沒有 id 的那一首）';
    const err = t => { errors.push(name + '：' + t); }, warn = t => { warnings.push(name + '：' + t); };
    if (typeof song.id !== 'string' || !ID.test(song.id) || song.id.indexOf(PREFIX) !== 0 || song.id === PREFIX) err('id 要是 ' + PREFIX + ' 開頭，只有小寫英文、數字、-，最長 32 個字');
    unknownFields(song, FIELDS).forEach(k => err('有不認得的欄位「' + k + '」（不放歌詞；打錯字也會到這裡）'));
    ['title', 'composer', 'key'].forEach(k => { if (!isText(song[k])) err('少了 ' + k); });
    ['range', 'moved', 'caveat', 'fact'].forEach(k => { if (has(song, k) && !isText(song[k])) err(k + ' 要是字，沒有就整個不要寫'); });
    if (!isInt(song.order) || song.order < 1) err('order 要是 1 以上的整數');
    if (typeof song.bpm !== 'number' || !(song.bpm >= 20 && song.bpm <= 400)) err('bpm 要在 20～400 之間');
    if (!has(song, 'clarinet')) err('少了 clarinet（不給單簧管彈就寫 null）');
    const parsed = parseNotes(song.notes);
    parsed.errors.forEach(e => err(e.text));
    if (parsed.measures.length) {
        checkMeasures(song, parsed.measures, err);
        checkParts(song, parsed, err);
        checkPiano(song, parsed.events, err);
        if (has(song, 'clarinet')) checkClarinet(song, parsed.events, err, warn);
    }
    checkDifferences(song, parsed, err);
    checkSources(song, err, warn);
    if (isText(song.caveat)) warn(song.caveat);
    return { errors, warnings };
}

/** 檢查整份：每一首，加上 id、order 不重複、checked（SONG_CHECKED）的 key 都存在而且日期對。 */
export function validateSongs(songs, checked) {
    const errors = [], warnings = [], ids = {}, orders = {};
    songs.forEach(s => {
        const r = validateSong(s);
        errors.push.apply(errors, r.errors);
        warnings.push.apply(warnings, r.warnings);
        if (!isObject(s)) return;
        if (has(ids, s.id)) errors.push(s.id + '：這個 id 有兩首在用');
        ids[s.id] = true;
        if (has(orders, s.order)) errors.push(s.id + '：order ' + s.order + ' 跟 ' + orders[s.order] + ' 一樣');
        else orders[s.order] = s.id;
    });
    Object.keys(checked || {}).forEach(id => {
        if (!has(ids, id)) errors.push('SONG_CHECKED 的「' + id + '」沒有這一首');
        if (!isDate(checked[id])) errors.push('SONG_CHECKED 的「' + id + '」日期要像 2027-01-05，現在是「' + checked[id] + '」');
    });
    return { errors, warnings };
}

// ───── 兩份譜比對 ─────
/** 想寫 shift 卻寫成註解：# 後面第一個字就是 shift，接著是冒號、等號或數字。「# shifted by hand」「# shift 是什麼」這種句子不算。 */
const SHIFT_COMMENT = /^\s*#[#\s]*shift\s*(?:[:：=＝]|[+\-−－]?\s*\d)/i;
/**
 * 第二份的檔案內容 → { notes: 音符字串, shift, errors }。# 開頭的整行是註解。
 * 自己一行的「shift: -3」＝這一份是照出處原來的調打的，比對前整份移幾個半音（正的往高）；沒寫是 0。
 */
export function readSheet(raw) {
    const notes = [], errors = [];
    let shift = 0, seen = 0;
    String(raw).replace(/^\uFEFF/, '').split(/\r?\n/).forEach(line => {
        if (SHIFT_COMMENT.test(line)) { errors.push('「' + line.trim() + '」：shift 那一行前面不要加 #（會變成註解）'); return; }
        if (/^\s*#/.test(line)) return;
        if (!/^\s*shift/i.test(line)) { notes.push(line); return; }
        const m = /^\s*shift:\s*([+-]?\d{1,2})\s*$/.exec(line);
        if (!m) errors.push('「' + line.trim() + '」：要像 shift: -3（整數，半音）');
        else shift = parseInt(m[1], 10);
        seen++;
    });
    if (seen > 1) errors.push('shift 寫了 ' + seen + ' 次，只能一次');
    return { notes: notes.join('\n').trim(), shift, errors };
}
/**
 * 比對用：把「聽起來的樣子」一樣的記法變成同一種——同一小節裡用 ~ 連起來的併成一個音、相鄰的休止併成一個（時值相加），index 重新數。
 * 跨小節的 ~ 不併（留在小節第一個音的 tie 上）。只給比對和 differences 用；parseNotes、buildTune 的 index 還是照寫的一個一個數。
 */
function joined(events) {
    const list = [];
    let last = null;
    events.forEach(e => {
        const here = last && last.measure === e.measure;
        if (here && (e.tie || (e.midi === null && last.midi === null))) { last.beats = addFrac(last.beats, e.beats); return; }
        last = Object.assign({}, e, { index: here ? last.index + 1 : 1 });
        list.push(last);
    });
    return list;
}
const eventText = e => (e.midi === null ? '休止' : (e.tie ? '~' : '') + nameOf(e.midi)) + ' ' + beatText(e.beats) + ' 拍';

/**
 * 逐音比（音高、時值、跨小節的 ~）。比的是聽起來的樣子：D#4 和 Eb4、C4/2 和「C4 ~C4」、R 和「R/1:2 R/1:2」都算一樣（見上面的 joined）；
 * 「C4 C4」是彈兩次，跟「C4 ~C4」不一樣。第幾個音＝併完之後的第幾個（連起來的算一個，休止也算）。
 * 一小節一小節對，所以某一小節多打一個音不會害後面全部錯位；同一小節裡音的個數不同時，只講第一個不一樣的地方。
 * shift：第二份先整份移幾個半音再比（不給＝0）。換氣的 , 不比。
 * 回 { same, errors（看不懂的）, differences: [{ measure, index, text, kind }] }。
 *   kind：'note' 那一個音；'bar' 這一小節音的個數不同；'length' 整份的小節數不同。
 */
export function compareNotes(first, second, shift) {
    const a = parseNotes(first), b = parseNotes(second), differences = [];
    const errors = a.errors.map(e => '第一份' + e.text).concat(b.errors.map(e => '第二份' + e.text));
    if (errors.length) return { same: false, errors, differences };
    const moved = shift || 0, secondName = moved ? '第二份（移 ' + moved + ' 個半音之後）' : '第二份';
    a.events = joined(a.events);
    b.events = joined(transpose(b.events, moved));
    const inBar = (p, n) => p.events.filter(e => e.measure === n);
    const bars = Math.min(a.measures.length, b.measures.length);
    for (let n = 1; n <= bars; n++) {
        const x = inBar(a, n), y = inBar(b, n), len = Math.max(x.length, y.length);
        for (let i = 0; i < len; i++) {
            const p = x[i], q = y[i];
            const what = [];
            if (!p || !q) what.push('個數');
            else {
                if (p.midi !== q.midi) what.push('音高');
                if (!sameFrac(p.beats, q.beats)) what.push('時值');
                if (p.tie !== q.tie) what.push('連起來');
            }
            if (!what.length) continue;
            differences.push({ measure: n, index: i + 1, kind: x.length === y.length ? 'note' : 'bar', text: whereText(n, i + 1) + '：' + what.join('、') + '不一樣，第一份是 ' + (p ? eventText(p) : '沒有') + '，' + secondName + '是 ' + (q ? eventText(q) : '沒有') });
            if (x.length !== y.length) break;
        }
    }
    if (a.measures.length !== b.measures.length) differences.push({ measure: bars + 1, index: 1, kind: 'length', text: '小節數不一樣：第一份 ' + a.measures.length + ' 小節，第二份 ' + b.measures.length + ' 小節' });
    return { same: differences.length === 0, errors, differences };
}

/**
 * 真的不一樣的地方，跟曲子上列的已知差異（song.differences）對一遍。回 { known: [{ d, found }], stale: [d], unknown: [difference] }。
 * 有 index 的只管那一個音，而且那一小節兩份的個數要一樣；沒 index 的管整個小節。整份的小節數不同不能列成已知（後面整段都沒比到）；
 * 沒比到的那幾小節列的也不算過期（stale）。
 */
export function matchDifferences(differences, listed) {
    const covers = (d, x) => x.kind !== 'length' && d.measure === x.measure && (!has(d, 'index') || (x.kind === 'note' && d.index === x.index));
    const cut = differences.filter(x => x.kind === 'length')[0], compared = d => !cut || d.measure < cut.measure;
    const all = listed.map(d => ({ d, found: differences.filter(x => covers(d, x)) }));
    return {
        known: all.filter(k => k.found.length), stale: all.filter(k => !k.found.length && compared(k.d)).map(k => k.d),
        unknown: differences.filter(x => !listed.some(d => covers(d, x)))
    };
}
const placeText = d => '第 ' + d.measure + ' 小節' + (has(d, 'index') ? '第 ' + d.index + ' 個音' : '');

/** song-check 的全部：檢查加比對。sheetOf(id) 回第二份的檔案內容，沒有就回 null。回 { ok, lines, summary（最後一行） }。 */
export function checkSongs(songs, checked, sheetOf) {
    const v = validateSongs(songs, checked), lines = [];
    let ok = v.errors.length === 0, withKnown = 0;
    v.errors.forEach(t => lines.push('✗ ' + t));
    v.warnings.forEach(t => lines.push('提醒：' + t));
    songs.forEach(s => {
        if (!isObject(s) || typeof s.id !== 'string' || !ID.test(s.id)) return;        // 上面已經講過；id 不對就不拿它去找檔案
        const raw = sheetOf(s.id);
        if (raw === null || raw === undefined) { ok = false; lines.push('✗ ' + s.id + '：沒有第二份（tools/songs/' + s.id + '.txt）'); return; }
        const bad = t => { ok = false; lines.push('✗ ' + s.id + '：' + t); };
        const sheet = readSheet(raw);
        sheet.errors.forEach(t => bad('第二份的' + t));
        if (sheet.errors.length) return;
        const r = compareNotes(s.notes, sheet.notes, sheet.shift);
        r.errors.filter(t => t.indexOf('第一份') !== 0).forEach(bad);       // 第一份的錯，上面檢查的時候已經印過了
        if (r.errors.length) return;
        const parsed = parseNotes(s.notes);
        const m = matchDifferences(r.differences, (Array.isArray(s.differences) ? s.differences : []).filter(d => !differenceProblem(d, parsed)));
        m.known.forEach(k => {
            lines.push(s.id + '：已知的差異：' + placeText(k.d) + '——' + k.d.why);
            k.found.forEach(x => lines.push('    ' + x.text));
        });
        m.stale.forEach(d => {
            const uneven = r.differences.some(x => x.kind === 'bar' && x.measure === d.measure);
            bad('differences 列的' + placeText(d) + (uneven ? '，那一小節兩份音的個數不一樣，要記整個小節（不要寫 index）' : '，兩份其實一樣，這一筆要拿掉'));
        });
        m.unknown.forEach(x => bad(x.text));
        if (m.known.length) withKnown++;
        if (!m.stale.length && !m.unknown.length) lines.push(s.id + (m.known.length ? '：其他都一樣' : '：一樣') + (sheet.shift ? '（第二份移了 ' + sheet.shift + ' 個半音）' : ''));
    });
    if (!songs.length) lines.push('沒有曲子（songdata.js 的 SONGS 是空的）');
    const summary = ok ? '沒有問題（' + songs.length + ' 首' + (withKnown ? '，其中 ' + withKnown + ' 首有已知的差異' : '') + '）' : '有問題，看上面打 ✗ 的';
    return { ok, lines, summary };
}
