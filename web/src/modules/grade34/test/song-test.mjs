// 音樂遊戲的測試（純 Node，不連網、不寫檔；規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 7.1）：
//   node web/src/modules/grade34/test/song-test.mjs
// 最後一行要是「全部通過」。前面測規則用的旋律全部是亂編的（音階、重複的音），不是任何曲子；最後一段才查 songdata.js 裡真的曲子。
import fs from 'node:fs';
import { SONGS, SONG_CHECKED, songVisible } from '../music/songdata.js';
import * as S from '../music/songs.js';
import { createFollow, CLUMP_MS, PALM_KEYS, STUCK_MS } from '../music/follow.js';
import { createPlayer, TEMPO_STEPS, DEFAULT_TEMPO, GAP_MS, normalizeTempo, stepTempo, beatMs, tuneMs } from '../music/player.js';
import { parseNote, writtenToSounding } from '../music/notes.js';
import { pianoKeys, WHITES } from '../music/layouts.js';
import { fingeringsFor, fingeringOf } from '../music/clarinetdata.js';
import { createSettle } from '../music/settle.js';
import { cleanBundle } from '../savemerge.js';
import { trialList, measureStarts, measureAt, noteTimes, clarinetNote, createSongTrial, TRIAL_TEMPO } from '../music/songtrial.js';

let failed = 0, checks = 0;
function check(ok, message) {
    checks++;
    if (!ok) { failed++; console.log('  ✗ ' + message); }
}
const same = (a, b, message) => check(JSON.stringify(a) === JSON.stringify(b), message + '（得到 ' + JSON.stringify(a) + '，要 ' + JSON.stringify(b) + '）');
const M = parseNote;

const src = (what, url) => ({ what, publisher: '假出版社', year: 1900, url, bars: '1-4' });
/** 假曲子：C 大調音階上去再下來。 */
const fake = more => Object.assign({
    id: 'song-fake', title: '假的', composer: '沒有人', order: 1, meter: [4, 4], pickup: 0, key: 'C', bpm: 60, start: 48,
    notes: 'C4 D4 E4 F4 | G4 A4 B4 C5 | C5 B4 A4 G4 | F4 E4 D4 C4', parts: [1, 3],
    clarinet: { shift: 0, formal: false }, source: [src('假曲集甲', 'https://a.example/1'), src('假曲集乙', 'https://b.example/2')]
}, more);
const errorsOf = more => S.validateSong(fake(more)).errors;
/** 只有這一種錯、而且那一句對得上每一個 pattern。 */
function onlyError(more, patterns, label) {
    const e = errorsOf(more);
    check(e.length === 1 && patterns.every(p => p.test(e[0])) && /^song-fake：/.test(e[0]), label + '（得到：' + (e.join('；') || '沒有錯') + '）');
}
const clean = (more, label) => { const e = errorsOf(more); check(e.length === 0, label + ' 會過（得到：' + e.join('；') + '）'); };

{
    console.log('分數和讀音符（songs.js）');
    let sum = [0, 1];
    for (let i = 0; i < 6; i++) sum = S.addFrac(sum, S.parseBeats('1:3'));
    same(sum, [2, 1], '六個三分之一拍剛好 2 拍');
    sum = [0, 1];
    for (let i = 0; i < 49; i++) sum = S.addFrac(sum, S.parseBeats('1:49'));
    same(sum, [1, 1], '49 個 1/49 拍剛好 1 拍（用小數加不會剛好）');
    same(S.parseBeats('2:4'), [1, 2], '2:4 約成 1:2');
    for (const bad of ['', '0', '1:0', '.5', '0.5', '1.5', '1/2', '-1', '1:', ':2', '1:2:3', '999', 'x']) check(S.parseBeats(bad) === null, '拍數「' + bad + '」不收');
    const p = S.parseNotes('C4 F#4/2 | Bb3/3:2 B♭3/1:2 F♯4 R\n| C4/4 |');
    same(p.errors, [], '升降兩種寫法、換行、最後的小節線都讀得懂');
    same(p.events.map(e => e.midi), [60, 66, 58, 58, 66, null, 60], '音高');
    same(p.events.map(e => [e.measure, e.index]), [[1, 1], [1, 2], [2, 1], [2, 2], [2, 3], [2, 4], [3, 1]], '第幾小節第幾個（休止也算一個）');
    same(p.events.map(e => S.beatText(e.at)), ['0', '1', '3', '9/2', '5', '6', '7'], '從頭算第幾拍');
    same(S.parseNotes('C4|D4').events.length, 2, '小節線旁邊沒空白也可以');
    const bad = (text, m, i, label) => {
        const e = S.parseNotes(text).errors;
        check(e.length === 1 && e[0].measure === m && e[0].index === i && e[0].text.indexOf(i ? '第 ' + m + ' 小節第 ' + i + ' 個音' : '第 ' + m + ' 小節') === 0, label + '（得到 ' + JSON.stringify(e) + '）');
    };
    bad('C4 D4 | E4 H4', 2, 2, '看不懂的音名');
    for (const t of ['c4', 'C', 'C##4', 'C44', 'r', 'C4x', '4C', '~', '~~C4']) bad('C4 | C4 ' + t, 2, 2, '「' + t + '」看不懂');
    bad('C4 | D4/0.5', 2, 1, '小數拍');
    bad('C4/', 1, 1, '/ 後面沒東西');
    bad('C4 | | D4', 2, 0, '空的小節');
    bad('~C4 D4', 1, 1, '一開頭就 ~');
    bad('C4 R ~C4', 1, 3, '休止後面 ~');
    bad('C4 ~R', 1, 2, '~R');
    bad('C4 | ~D4', 2, 1, '~ 接不同的音');
    check(S.parseNotes('').errors.length === 1 && S.parseNotes(undefined).errors.length === 1, '沒有音符');
    same(S.transpose(p.events, 2).map(e => e.midi), [62, 68, 60, 60, 68, null, 62], '移調：休止不動');
    check(p.events[0].midi === 60, '移調不改原本那份');
}

{
    console.log('檢查曲譜（songs.js 的 validateSong）');
    clean({}, '假音階');
    // 7.1 的四種毛病
    onlyError({ notes: 'C4 D4 E4 F4 | G4 A4 B4 | C5 B4 A4 G4 | F4 E4 D4 C4' }, [/第 2 小節是 3 拍，應該是 4 拍/], '少一拍');
    onlyError({ notes: 'C4 D4 E4 F4 | G4 A4 B4 C5 | D5 B4 A4 G4 | F4 E4 D4 C4' }, [/第 3 小節第 1 個音 D5 不在鋼琴露出的琴鍵裡（C3～C5）/], '超出鍵盤視窗');
    onlyError({ notes: 'C4 D4 E4 F4 | G4 A4 X4 C5 | C5 B4 A4 G4 | F4 E4 D4 C4' }, [/第 2 小節第 3 個音「X4」：看不懂的音名/], '看不懂的音名');
    onlyError({ parts: [1, 3, 2] }, [/parts 的順序不對：第 3 段從第 2 小節開始/], 'parts 亂序');
    // 三連音、弱起、~
    clean({ notes: 'C4/1:3 D4/1:3 E4/1:3 F4 G4/2 | C5/2:3 B4/2:3 A4/2:3 G4/2', parts: [1] }, '三連音');
    clean({ notes: 'C4 | D4 E4 F4 G4 | A4 B4 C5', pickup: 1, parts: [1, 2] }, '弱起一拍');
    clean({ notes: 'C4/1:2 | D4 E4 F4 G4 | A4/7:2', pickup: '1:2', parts: [1] }, '弱起半拍');
    clean({ notes: 'C4 D4 E4 F4 | ~F4/2 G4 R', parts: [1] }, '~ 跨小節');
    clean({ meter: [6, 8], notes: 'C4 D4 E4 F4/3 | G4/3 ~G4/2 R', parts: [1] }, '6/8 拍一小節六個八分音符');
    onlyError({ notes: 'C4 | D4 E4 F4 G4 | A4 B4 C5 C5', pickup: 1, parts: [1] }, [/第 3 小節是 4 拍，應該是 3 拍（最後一小節加上弱起/], '弱起和最後一小節加起來太多');
    onlyError({ notes: 'C4 D4 | D4 E4 F4 G4 | A4 B4 C5', pickup: 1, parts: [1] }, [/第 1 小節是 2 拍，應該是 1 拍（弱起）/], '弱起那一小節不對');
    onlyError({ notes: 'C4 | D4 E4 F4 G4', parts: [1] }, [/第 1 小節是 1 拍，應該是 4 拍/], '沒寫弱起就要滿');
    onlyError({ notes: 'C4/1:3 D4/1:3 E4 F4 G4 | C4/4', parts: [1] }, [/第 1 小節是 11\/3 拍/], '三連音少一個');
    onlyError({ pickup: 4 }, [/pickup/], '弱起跟一小節一樣長');
    onlyError({ pickup: 0.5 }, [/pickup/], '弱起不收小數');
    onlyError({ meter: [4, 3] }, [/meter/], '拍號不對');
    onlyError({ parts: [2] }, [/第 1 段要從第 1 小節開始/], 'parts 第一個不是 1');
    onlyError({ parts: [1, 5] }, [/第 5 小節開始，可是只有 4 小節/], 'parts 超出小節數');
    onlyError({ parts: [1, 1] }, [/順序不對/], 'parts 重複');
    onlyError({ parts: [] }, [/parts/], 'parts 空的');
    onlyError({ notes: 'C4 D4 E4 F4 | R/4 | C4/4', parts: [1, 2, 3] }, [/第 2 段（第 2～2 小節）沒有音可以彈/], '整段都是休止');
    // 鍵盤視窗跟 layouts.js 畫出來的一樣：每一個起點、每一個鍵都對一次
    let wrong = 0;
    for (const start of WHITES.slice(0, WHITES.length - 14)) {
        const drawn = pianoKeys(start).map(k => k.midi);
        for (let midi = 21; midi <= 108; midi++) {
            const pc = ((midi % 12) + 12) % 12, name = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'][pc] + (Math.floor(midi / 12) - 1);
            const inside = !errorsOf({ start, meter: [1, 4], notes: name, parts: [1], clarinet: null }).length;
            if (inside !== (drawn.indexOf(midi) >= 0)) wrong++;
        }
    }
    check(wrong === 0, '鋼琴視窗跟 pianoKeys 畫出來的鍵完全一樣（不一樣的有 ' + wrong + ' 個）');
    onlyError({ start: 49 }, [/start 要是.*白鍵/], 'start 是黑鍵');
    onlyError({ start: 96 }, [/start 要是.*白鍵/], 'start 太右邊');
    onlyError({ start: undefined }, [/start 要是.*白鍵/], '沒寫 start');
    // 單簧管
    const one = (note, clarinet) => S.validateSong(fake({ start: 48, meter: [1, 4], notes: note, parts: [1], clarinet }));
    check(one('C4', { shift: -8, formal: true }).errors.length === 0, '正式檔 E3 可以');
    check(/單簧管正式檔：第 1 小節第 1 個音 E♭3 超出 E3～B♭4/.test(one('C4', { shift: -9, formal: true }).errors[0]), '正式檔低於 E3 不行');
    check(one('C4', { shift: 10, formal: true }).errors.length === 0 && /B♭4 比 G4 高/.test(one('C4', { shift: 10, formal: true }).warnings[0]), '正式檔 B♭4 可以，給提醒');
    check(one('C4', { shift: 7, formal: true }).warnings.length === 0 && one('C4', { shift: 8, formal: true }).warnings.length === 1, '提醒從 G4 的上一個音開始');
    check(/超出 E3～B♭4/.test(one('C4', { shift: 11, formal: true }).errors[0]), '正式檔 B4 不行');
    check(one('C4', { shift: 24, formal: false }).errors.length === 0 && one('C4', { shift: 24, formal: false }).warnings.length === 0, '簡單檔 C6 可以');
    check(/單簧管簡單檔：.*超出 E3～C6/.test(one('C4', { shift: 25, formal: false }).errors[0]), '簡單檔 C♯6 不行');
    check(one('C4', null).errors.length === 0, 'clarinet: null 可以');
    for (let m = S.CLARINET_RANGE.low; m <= S.CLARINET_RANGE.simple; m++) check(fingeringsFor(m).length > 0, '簡單檔音域裡的 ' + m + ' 有指法');
    onlyError({ clarinet: { shift: 1.5, formal: false } }, [/clarinet 要是/], 'shift 要整數');
    onlyError({ clarinet: { shift: 0, formal: 'yes' } }, [/clarinet 要是/], 'formal 要是 true／false');
    { const x = fake(); delete x.clarinet; same(S.validateSong(x).errors.length, 1, '沒寫 clarinet 不能安靜地過'); }
    // 出處
    const a = src('假曲集甲', 'https://a.example/1');
    onlyError({ source: [a] }, [/沒有兩份不同的出處/], '只有一份出處');
    onlyError({ source: [a, a] }, [/沒有兩份不同的出處/], '兩份一模一樣');
    onlyError({ source: [a, src('假曲集乙', 'https://a.example/1')] }, [/沒有兩份不同的出處/], '同一個網址');
    onlyError({ source: [a, src('假曲集甲', 'https://c.example/9')] }, [/沒有兩份不同的出處/], '同一個版本放在兩個網站');
    onlyError({ source: [] }, [/沒有寫出處/], '沒有出處');
    onlyError({ source: [a, { what: '乙', publisher: '丙', year: 1900, url: 'https://b.example' }] }, [/第 2 份出處少了 bars/], '出處少欄位');
    { const r = S.validateSong(fake({ source: [a], onlySource: '第二份找不到' })); check(r.errors.length === 0 && /只有一份出處：第二份找不到/.test(r.warnings.join()), '只有一份而且寫了原因：過，但是有提醒'); }
    onlyError({ source: [a], onlySource: ' ' }, [/onlySource 要寫/], 'onlySource 空白');
    onlyError({ onlySource: '忘了拿掉' }, [/onlySource 要拿掉/], '有兩份了還寫 onlySource');
    // 歌詞、id
    for (const k of ['lyrics', 'words', '歌詞']) onlyError({ [k]: '啦啦啦' }, [new RegExp('不認得的欄位「' + k + '」')], k + ' 欄位');
    for (const id of ['song-a', 'song-' + 'x'.repeat(27), 'song-' + 'x'.repeat(28), 'song-A', 'song_a', 'song-曲']) {
        const kept = cleanBundle({ v: 2, progress: {}, look: null, lookAt: 0, world: { seen: [id] } }).world.seen.indexOf(id) >= 0;
        check((S.validateSong(fake({ id })).errors.length === 0) === kept, 'id「' + id + '」的規則跟存檔（savemerge）一樣：' + kept);
    }
    check(S.validateSong(fake({ id: 'joy' })).errors.length === 1, 'id 要 song- 開頭');
    check(S.validateSong(null).errors.length === 1 && S.validateSong({}).errors.length > 5, '空的東西不會讓檢查當掉');
    // 整份
    const two = [fake({}), fake({ id: 'song-other', order: 2 })];
    same(S.validateSongs(two, { 'song-fake': '2027-01-05' }).errors, [], '兩首都對');
    check(/這個 id 有兩首/.test(S.validateSongs([fake({}), fake({ order: 2 })], {}).errors.join()), 'id 重複');
    check(/order 1 跟 song-fake 一樣/.test(S.validateSongs([fake({}), fake({ id: 'song-other' })], {}).errors.join()), 'order 重複');
    check(/「song-none」沒有這一首/.test(S.validateSongs(two, { 'song-none': '2027-01-05' }).errors.join()), 'SONG_CHECKED 的 key 不存在');
    for (const d of ['2027-1-5', '2027-02-30', '', true, '2027/01/05']) check(/日期要像/.test(S.validateSongs(two, { 'song-fake': d }).errors.join()), '日期「' + d + '」不對');
    check(!songVisible('song-fake', false, {}) && songVisible('song-fake', true, {}) && songVisible('song-fake', false, { 'song-fake': '2027-01-05' }) && !songVisible('song-fake', false, { 'song-fake': '' }) && !songVisible('toString', false), 'songVisible：聽過或草稿模式才看得到');
}

{
    console.log('換氣記號（,）');
    const p = S.parseNotes('C4 , D4/2 | , E4 R F4 ,');
    same(p.errors, [], '寫在音後面、小節線後面、最後面都可以');
    same(p.events.map(e => [e.midi, e.measure, e.index, S.beatText(e.at), e.breath]), [[60, 1, 1, '0', true], [62, 1, 2, '1', true], [64, 2, 1, '3', false], [null, 2, 2, '4', false], [65, 2, 3, '5', true]], '不佔拍子、不算第幾個音');
    const err = text => S.parseNotes(text).errors.map(e => e.text).join('；');
    const bad = (text, want) => check(err(text) === want, '「' + text + '」（得到：' + err(text) + '）');
    bad(', C4', '第 1 小節最前面的換氣「,」：前面沒有音');
    bad('C4 | D4 , , E4', '第 2 小節第 1 個音後面的換氣「,」：連續寫了兩個');
    bad('C4 , | , D4', '第 2 小節最前面的換氣「,」：連續寫了兩個');
    bad('C4 | D4 R , E4', '第 2 小節第 2 個音後面的換氣「,」：前面是休止，本來就可以換氣');
    bad('C4 | D4, E4', '第 2 小節第 1 個音「D4,」：換氣的 , 要用空白跟音分開');
    bad('C4 , ~C4', '第 1 小節第 2 個音「~C4」：前面有換氣的 ,，不能再用 ~ 連');
    bad('C4 | , | D4', '第 2 小節是空的（整小節休息要寫 R）');
    // 打成全形
    bad('C4 | D4 ， E4', '第 2 小節第 1 個音後面的「，」：換氣要用半形的 ,，不是全形的 ，');
    bad('C4 | D4， E4', '第 2 小節第 1 個音「D4，」：換氣要用半形的 ,，不是全形的 ，');
    bad('C4 D4 ｜ E4', '第 1 小節第 2 個音後面的「｜」：小節線要用半形的 |，不是全形的 ｜');
    bad('C4 D4｜E4', '第 1 小節第 2 個音「D4｜E4」：小節線要用半形的 |，不是全形的 ｜');
    bad('C4／2', '第 1 小節第 1 個音「C4／2」：拍數要用半形的 /，不是全形的 ／');
    bad('C4/1：2', '第 1 小節第 1 個音「C4/1：2」：分數拍要用半形的 :，不是全形的 ：');
    bad('C4 ～C4', '第 1 小節第 2 個音「～C4」：連起來要用半形的 ~，不是全形的 ～');
    bad('C4 〜C4', '第 1 小節第 2 個音「〜C4」：連起來要用半形的 ~，不是全形的 〜');
    bad('F＃4', '第 1 小節第 1 個音「F＃4」：升記號要用半形的 #，不是全形的 ＃');
    onlyError({ notes: 'C4 D4 E4 F4 | G4 , , A4 B4 C5 | C5 B4 A4 G4 | F4 E4 D4 C4' }, [/第 2 小節第 1 個音後面的換氣「,」：連續寫了兩個/], '檢查曲譜也抓得到，而且不會多報拍數');
    clean({ notes: 'C4 D4 E4 F4 , | G4 A4 , B4 C5 | C5 B4 A4 G4 | F4 E4 D4 C4 ,' }, '有換氣的曲子');
    const strip = t => JSON.stringify(t, (k, v) => (k === 'breath' ? undefined : v));
    const plain = S.buildTune(fake({ notes: 'C4/2 ~C4 D4 | E4 F4 G4/2', parts: [1] })), marked = S.buildTune(fake({ notes: 'C4/2 ~C4 , D4 | E4 F4 , G4/2', parts: [1] }));
    same(marked.notes.map(n => n.breath), [true, false, false, true, false], 'buildTune：後面要換氣的音帶 breath: true（~ 併起來的也是）');
    check(plain.notes.every(n => n.breath === false) && strip(plain) === strip(marked), '除了 breath，做出來的一模一樣（follow、player 吃到的沒有差別）');
    check(S.compareNotes('C4 , D4', 'C4 D4 ,').same, '兩份比對不看換氣');
}

{
    console.log('做成可以彈的一份（songs.js 的 buildTune）');
    const song = fake({ meter: [4, 4], notes: 'R C4 ~C4/2 | ~C4 R C4 C4 | D4/2 E4/2 | ~E4/4', parts: [1, 3], clarinet: { shift: 2, formal: true } });
    const t = S.buildTune(song);
    same(t.notes.map(n => [n.midi, S.beatText(n.at), S.beatText(n.beats)]), [[60, '1', '4'], [60, '6', '1'], [60, '7', '1'], [62, '8', '2'], [64, '10', '6']], '休止拿掉、~ 併成長音');
    check(t.whole && t.part === 0 && S.beatText(t.beats) === '16' && t.instrument === 'piano' && t.notes.every(n => n.sound === n.midi), '整首、鋼琴：發的音就是寫的音');
    const c = S.buildTune(song, { instrument: 'clarinet' });
    check(c.notes.every((n, i) => n.midi === t.notes[i].midi + 2 && n.sound === writtenToSounding(n.midi) && n.sound === n.midi - 2), '單簧管：midi 是移過的譜上的音，sound 低兩個半音');
    same(S.partsOf(song), [{ part: 1, from: 1, to: 2 }, { part: 2, from: 3, to: 4 }], '分段的範圍');
    const p1 = S.buildTune(song, { part: 1 }), p2 = S.buildTune(song, { part: 2 });
    check(!p1.whole && !p2.whole && p1.notes.length === 3 && p2.notes.length === 2, '分段不是整首');
    same([S.beatText(p2.notes[0].at), S.beatText(p2.beats), p2.notes[0].measure, p2.notes[0].i], ['0', '8', 3, 0], '第 2 段從 0 拍算起、小節還是原本的號碼');
    const cut = S.buildTune(fake({ notes: 'C4/4 | ~C4/4', parts: [1, 2] }), { part: 2 });
    same(cut.notes.map(n => n.midi), [60], '段的開頭是 ~：當成要彈的音');
    check(S.buildTune(fake({ parts: [1] }), { part: 1 }).whole, '只有一段的曲子，第 1 段就是整首');
    const throws = fn => { try { fn(); return false; } catch (e) { return true; } };
    check(throws(() => S.buildTune(song, { part: 3 })) && throws(() => S.buildTune(fake({ clarinet: null }), { instrument: 'clarinet' })) && throws(() => S.buildTune(fake({ notes: 'X' }))) && throws(() => S.buildTune(song, { instrument: 'violin' })), '沒有這一段、沒有單簧管版、曲譜有錯、沒有這種樂器都丟錯');
    same(['piano', 'simple', 'formal', 'x'].map(m => [S.hasMode(song, m), S.hasMode(fake(), m), S.hasMode(fake({ clarinet: null }), m)]), [[true, true, true], [true, true, false], [true, false, false], [false, false, false]], 'hasMode');
}

const tuneOf = (notes, more, opts) => S.buildTune(fake(Object.assign({ notes, parts: [1] }, more)), opts);
{
    console.log('鋼琴：等你彈對（follow.js）');
    const C = 60, D = 62, E = 64, F = 65, G = 67;
    const tap = (f, midi, t) => { const r = f.down(midi, 'down', t); f.up(midi); return r; };
    let f = createFollow(tuneOf('C4 D4 R E4'), 'piano', 0);
    let r = tap(f, C, 1000);
    check(r && r.type === 'next' && r.note.midi === C && r.target.midi === D && !r.completed && f.state.index === 1, '彈對往前');
    r = tap(f, D, 2000);
    check(r.target.midi === E, '休止自己走過去');
    r = tap(f, E, 3000);
    check(r.type === 'done' && r.completed && r.target === null && f.state.done && f.state.completed, '整首彈完');
    check(tap(f, C, 4000) === null && f.state.index === 3 && f.stuckFor(9999) === 0 && f.poll(99999) === null, '彈完之後不再動');

    f = createFollow(tuneOf('C4 D4 E4 F4'), 'piano', 0);
    check(f.down(C, 'slide', 1000) === null && f.state.index === 0, '滑進來不前進');
    check(f.poll(1000 + CLUMP_MS * 2) === null, '滑過去不算彈錯：不提示');
    check(f.down(C, 'down', 2000) === null && f.state.index === 0, '那個鍵本來就有手指按著（滑進來的）：再加一根不算');
    f.up(C);
    check(f.down(C, 'down', 3000) === null, '還有一根壓著：不算新按下去');
    f.up(C); f.up(C);
    check(f.down(C, 'down', 4000).type === 'next', '全部放開再按才算');

    f = createFollow(tuneOf('C4 C4 C4/2'), 'piano', 0);
    f.down(C, 'down', 1000);
    for (let t = 1000; t < 9000; t += 16) f.poll(t);
    check(f.state.index === 1, '按住同一鍵不前進');
    check(f.down(C, 'down', 9000) === null && f.state.index === 1, '同音第二次：沒放開，別根手指再按也不算');
    f.up(C); f.up(C);
    check(f.down(C, 'down', 9500).type === 'next' && f.state.index === 2, '同音第二次：放開再按就算');

    f = createFollow(tuneOf('D4 E4 F4 G4'), 'piano', 0);
    check(f.down(D, 'down', 1000).type === 'next' && f.down(E, 'down', 1010) === null && f.state.index === 1, '對的加旁邊一鍵：往前一個音（旁邊那個剛好是下一個音也不多走）');
    same([1010 + CLUMP_MS - 1, 1010 + CLUMP_MS, 1200].map(t => { const h = f.poll(t); return h && [h.type, h.target.midi]; }), [null, ['hint', E], null], '按對了但同一把已經往前過：過 80 毫秒提示一次（不然像沒反應）');
    f = createFollow(tuneOf('D4 E4 F4 G4'), 'piano', 0);
    check(f.down(D, 'down', 1000).type === 'next' && f.down(C, 'down', 1010) === null && f.poll(1200) === null, '旁邊那個不是下一個音：不提示');
    // 剛好 80 毫秒：兩條規則都還算同一把
    const fourth = t => { const g = createFollow(tuneOf('F4/4'), 'piano', 0); [C, D, E].forEach(m => g.down(m, 'down', 1000)); g.down(F, 'down', t); return g.state.index; };
    same([fourth(1000 + CLUMP_MS), fourth(1000 + CLUMP_MS + 1)], [0, 1], '第 4 鍵：剛好 80 毫秒還不算，81 毫秒才算');
    const second = t => { const g = createFollow(tuneOf('G4 A4/3'), 'piano', 0); g.down(G, 'down', 1000); const got = g.down(69, 'down', t); return [g.state.index, got === null, g.poll(t + CLUMP_MS - 1), JSON.stringify(g.poll(t + CLUMP_MS)) === JSON.stringify({ type: 'hint', target: g.state.target })]; };
    same([second(1000 + CLUMP_MS), second(1000 + CLUMP_MS + 1)], [[1, true, null, true], [2, false, null, false]], '下一個對的音：剛好 80 毫秒不往前但有提示，81 毫秒往前');
    f = createFollow(tuneOf('D4 E4 F4 G4'), 'piano', 0);
    check(f.down(C, 'down', 1000) === null && f.poll(1016) === null && f.down(D, 'down', 1030).type === 'next' && f.poll(1200) === null, '旁邊的先到、對的跟著到：往前，也不提示');

    // 手掌：C D E F 四個在 80 毫秒裡，要的是第幾個
    const palm = (want, gap) => { const g = createFollow(tuneOf(want + '/4'), 'piano', 0); [C, D, E, F, G].forEach((m, i) => g.down(m, 'down', 1000 + i * gap)); return g.state.index; };
    same([palm('C4', 10), palm('D4', 10), palm('E4', 10), palm('F4', 10), palm('G4', 10)], [1, 1, 1, 0, 0], '80 毫秒內：前三個算、第 4 個以後不算');
    same([palm('F4', 26), palm('F4', 27), palm('G4', 30)], [0, 1, 1], '超過 80 毫秒就不是同一把（78 毫秒不算、81 毫秒算）');
    f = createFollow(tuneOf('C4 D4 E4 F4'), 'piano', 0);
    [C, D, E, F].forEach((m, i) => f.down(m, 'down', 1000 + i * 5));
    check(f.state.index === 1, '整個手掌剛好蓋住接下來四個音：只往前一個');

    // 彈錯一百次
    f = createFollow(tuneOf('C4 D4 E4 F4'), 'piano', 0);
    tap(f, C, 500);
    const before = JSON.stringify(f.state), shape = JSON.stringify(Object.keys(f)), seen = new Set();
    for (let i = 0; i < 100; i++) {
        const t = 1000 + i * 200;
        seen.add(JSON.stringify(tap(f, G, t)));
        seen.add(JSON.stringify(f.poll(t + CLUMP_MS)));
    }
    check(JSON.stringify(f.state) === before && JSON.stringify(Object.keys(f)) === shape, '連續彈錯 100 次，狀態不變');
    check(seen.size === 2, '每一次彈錯回的東西都一模一樣（沒有越來越大的數字；不同的有 ' + seen.size + ' 種）');
    same(Object.keys(f.state), ['index', 'target', 'done', 'completed'], '狀態只有這幾樣');
    same(Object.keys(f), ['mode', 'down', 'up', 'blow', 'tone', 'allUp', 'poll', 'stuckFor', 'restart', 'state'], '對外只有這幾樣，沒有次數、分數');
    check(tap(f, D, 99999).type === 'next', '彈錯 100 次之後照樣彈得對');

    // 提示一次、卡多久
    f = createFollow(tuneOf('C4 D4 E4 F4'), 'piano', 0);
    tap(f, G, 1000);
    check(f.poll(1000 + CLUMP_MS - 1) === null && f.poll(1000 + CLUMP_MS).target.midi === C && f.poll(1500) === null, '彈錯過 80 毫秒提示一次，不重複');
    check(f.stuckFor(STUCK_MS - 1) < STUCK_MS && f.stuckFor(STUCK_MS) === STUCK_MS, '卡多久從這個音開始等算起，彈錯不重算');
    tap(f, C, 7000);
    check(f.stuckFor(7100) === 100, '往前之後重新算');
    f = createFollow(tuneOf('C4/4'), 'piano');
    check(f.stuckFor(5000) === 0 && f.poll(5000) === null && f.stuckFor(5300) === 300, '沒給開始時間就從第一次 poll 算');

    // 只彈一段、重來、全部放開
    const song = fake({});
    f = createFollow(S.buildTune(song, { part: 2 }), 'piano', 0);
    let end = null;
    S.buildTune(song, { part: 2 }).notes.forEach((n, i) => { end = tap(f, n.midi, 1000 + i * 300); });
    check(end.type === 'done' && end.completed === false && f.state.done && !f.state.completed, '只彈一段：這一段完了，但不算整首彈完');
    f = createFollow(S.buildTune(song), 'piano', 0);
    S.buildTune(song).notes.forEach((n, i) => { end = tap(f, n.midi, 1000 + i * 300); });
    check(end.type === 'done' && end.completed, '整首從頭彈到尾才算彈完');
    f.down(C, 'down', 20000);
    f.restart(20010);
    check(f.state.index === 0 && !f.state.done && f.down(C, 'down', 20200) === null, '重來：手上還按著的鍵不算新按下去');
    f.up(C);
    check(f.state.index === 0, '重來：放開重來之前按著的鍵也不往前');
    f.allUp();
    tap(f, G, 20500);
    f.restart(20510);
    check(f.poll(20510 + CLUMP_MS * 2) === null, '彈錯之後馬上重來：舊的提示不會跑出來');
    check(f.down(C, 'down', 21000).type === 'next', 'allUp 之後再按就算');
    check(f.blow(true, 1) === null && f.blow(false, 2) === null && f.tone('start', D, 3) === null && f.state.index === 1, '鋼琴不理單簧管的輸入');
    f = createFollow(tuneOf('C4/2 ~C4/2 | ~C4/2 D4/2'), 'piano', 0);
    check(tap(f, C, 1000).target.midi === D, '~ 連起來的不用再彈');
}

{
    console.log('單簧管兩檔（follow.js）');
    const cl = notes => tuneOf(notes, { clarinet: { shift: 0, formal: true } }, { instrument: 'clarinet' });
    let f = createFollow(cl('C4 C4 D4/2'), 'simple', 0);
    check(f.blow(true, 1000) === null && f.state.target.midi === 60, '簡單檔：按著的時候還是這個音');
    for (let t = 1000; t < 9000; t += 16) { f.poll(t); f.blow(true, t); }
    check(f.state.index === 0, '簡單檔：按住不會連續往前');
    check(f.blow(false, 9000).type === 'next' && f.state.index === 1 && f.blow(false, 9001) === null, '簡單檔：放開往前一個，只有一個');
    f.blow(true, 9100); f.blow(false, 9110);
    check(f.state.index === 2, '簡單檔：同音連兩次就是按兩次');
    check(f.down(62, 'down', 9200) === null && f.tone('start', 62, 9300) === null && f.state.index === 2, '簡單檔：按孔沒有作用');
    f.blow(true, 9400); f.allUp();
    check(f.state.index === 2 && f.blow(false, 9500) === null, '簡單檔：吹到一半被取消（失焦）不往前');
    f.blow(true, 9600);
    check(f.blow(false, 9700).completed, '簡單檔：吹完整首');
    f = createFollow(cl('C4 C4 D4/2'), 'simple', 0);
    f.blow(true, 0); f.blow(false, 1); f.blow(true, 2); f.restart(3);
    check(f.blow(false, 4) === null && f.state.index === 0, '簡單檔：重來之前就按著的那一口，放開不往前');
    f.blow(true, 5);
    check(f.blow(false, 6).type === 'next', '簡單檔：重來之後重新吹就算');

    f = createFollow(cl('C4 D4 D4 E4'), 'formal', 0);
    check(f.tone('start', 60, 1000).type === 'next', '正式檔：start 音對就往前');
    check(f.tone('change', 64, 1100) === null && f.tone('change', null, 1200) === null && f.state.index === 1, '正式檔：音不對、認不得的指法不往前');
    check(f.poll(1300).type === 'hint', '正式檔：吹錯提示一次');
    check(f.tone('change', 62, 1400).type === 'next', '正式檔：不同的音可以一口氣連著吹');
    check(f.tone('change', 62, 1500) === null && f.tone('change', 60, 1600) === null && f.tone('change', 62, 1700) === null && f.state.index === 2, '正式檔：同音第二次用 change 不算（換指法、繞去別的音再回來都不算）');
    check(f.tone('stop', null, 1800) === null && f.tone('start', 62, 1900).type === 'next', '正式檔：同音第二次要重新吹');
    check(f.tone('start', 64, 2000).completed, '正式檔：吹完');
    check(f.down(64, 'down', 1) === null && f.blow(false, 1) === null, '正式檔不理別的輸入');

    f = createFollow(cl('C4 D4/3'), 'formal', 0);
    f.tone('start', 60, 0); f.restart(10);
    check(f.tone('change', 64, 20) === null && f.tone('change', 60, 30) === null && f.state.index === 0, '正式檔：重來之前就在吹的那一口氣，繞回第一個音不算');
    check(f.poll(20 + CLUMP_MS).type === 'hint', '正式檔：這時候會提示');
    f.tone('stop', null, 200);
    check(f.tone('start', 60, 300).type === 'next' && f.tone('change', 62, 400).completed, '正式檔：重新吹就算，之後照樣可以連著吹');

    for (const [label, end] of [['stop', g => g.tone('stop', null, 100)], ['allUp', g => g.allUp()]]) {
        const g = createFollow(cl('C4 D4/3'), 'formal', 0);
        g.tone('start', 60, 0); end(g);
        check(g.tone('change', 62, 200) === null && g.state.index === 1, '正式檔：' + label + ' 之後這口氣就結束了，沒有新的 start，change 到對的音不算');
        check(g.tone('start', 62, 300).completed, '正式檔：' + label + ' 之後重新吹就算');
    }

    // 接真的 settle 和指法表走一次：C4 → D4 連著吹，D4 再吹一次；替代指法也算
    const settle = createSettle();
    f = createFollow(cl('C4 D4 D4 Eb4'), 'formal', 0);
    const feed = (ev, t) => { if (!ev) return null; const g = ev.type === 'stop' ? null : fingeringOf(ev.set); return f.tone(ev.type, g ? g.midi : null, t); };
    const maskOf = midi => fingeringsFor(midi)[0].mask;
    feed(settle.push(maskOf(60), 0), 0);
    check(feed(settle.blow(true, 500), 500).type === 'next', '接 settle：起音 C4');
    settle.push(maskOf(62), 1000);
    check(feed(settle.poll(1050), 1050).type === 'next', '接 settle：滑到 D4');
    feed(settle.blow(false, 1500), 1500);
    check(f.state.index === 2 && feed(settle.blow(true, 1600), 1600).type === 'next', '接 settle：D4 再吹一次');
    settle.push(fingeringsFor(63)[1].mask, 2000);
    check(!fingeringsFor(63)[1].base && feed(settle.poll(2050), 2050).completed, '接 settle：替代指法的 E♭4 也算');
    let threw = false;
    try { createFollow(cl('C4/4'), 'drum'); } catch (e) { threw = true; }
    check(threw, '沒有這種彈法就丟錯');
}

{
    console.log('播放器（player.js）');
    /** 假時鐘：每 step 毫秒 tick 一次，跑到播完（或 until）。at(t, p) 每一格先叫。 */
    function run(tune, percent, o) {
        const opt = Object.assign({ step: 10, until: 600000, at: null, t0: 5000 }, o), log = [];
        let now = opt.t0, ended = null;
        const p = createPlayer({
            noteOn: n => log.push(['on', n.sound, now - opt.t0]), noteOff: n => log.push(['off', n.sound, now - opt.t0]),
            onEnd: () => { ended = now - opt.t0; }
        });
        p.play(tune, now, percent);
        while (p.playing && now - opt.t0 < opt.until) { now += opt.step; if (opt.at) opt.at(now - opt.t0, p); p.tick(now); }
        return { log, ended, p };
    }
    const tune = tuneOf('C4 D4 R E4 | ~E4 F4 F4 R', { bpm: 60 });
    const full = run(tune, 100);
    same(full.log, [['on', 60, 0], ['off', 60, 1000], ['on', 62, 1000], ['off', 62, 2000], ['on', 64, 3000], ['off', 64, 5000], ['on', 65, 5000], ['off', 65, 6000], ['on', 65, 6000], ['off', 65, 7000]], '100%：先收再起、休止不出聲、~ 是一個長音');
    check(full.ended === 8000, '最後的休止也走完才通知（' + full.ended + '）');
    const half = run(tune, 50);
    check(half.ended === full.ended * 2 && half.ended === 16000, '50% 的總長是 100% 的兩倍（' + half.ended + '、' + full.ended + '）');
    same(TEMPO_STEPS.map(x => tuneMs(tune, x)), TEMPO_STEPS.map(x => 8000 * 100 / x), 'tuneMs 跟著五檔');
    for (const x of TEMPO_STEPS) { const g = run(tune, x); check(Math.abs(g.ended - tuneMs(tune, x)) <= 10, x + '% 實際播的長度跟 tuneMs 差不到一幀'); }

    // 停在每一個時間點，起過的音都要收
    let leak = 0;
    for (let stopAt = 0; stopAt <= 8200; stopAt += 130) {
        let atStop = null;
        const g = run(tune, 100, { until: stopAt, at: (t, p) => { if (t >= stopAt && p.playing) { atStop = t; p.stop(); } } });
        g.p.stop();
        if (g.log.filter(x => x[0] === 'on').length !== g.log.filter(x => x[0] === 'off').length) leak++;
        if (atStop !== null && g.ended !== null) leak++;
        const n = g.log.length;
        g.p.tick(1e6);
        if (g.log.length !== n || g.p.playing || g.p.note) leak++;
    }
    check(leak === 0, '不管停在哪，起過的音都收了、停了不通知「播完」、之後不再出聲（不對的有 ' + leak + ' 次）');
    check(createPlayer().stop() === false, '沒在播的時候停沒事');

    // 換速度：500 毫秒（第一個音中間）換成 50%
    const slow = run(tuneOf('C4 D4 R E4', { bpm: 60 }), 100, { at: (t, p) => { if (t === 500) p.setTempo(50); } });
    same(slow.log.map(x => x[2]), [0, 1000, 1000, 3000, 5000, 7000], '換速度從下一個音開始：現在這個音不變長，下一個音才變慢');
    const rest = run(tuneOf('C4 R D4/2', { bpm: 60 }), 100, { at: (t, p) => { if (t === 1500) p.setTempo(50); } });
    same(rest.log.map(x => x[2]), [0, 1000, 2000, 6000], '在休止的時候換：休止照舊，下一個音才變');
    check(run(tuneOf('R C4 R/2', { bpm: 60 }), 100).log[0][2] === 1000, '開頭是休止');
    const part = run(S.buildTune(fake({}), { part: 2 }), 100);
    check(part.log.length === 16 && part.log[0][1] === 72 && part.log[0][2] === 0 && part.ended === 8000, '只播第 2 段');
    const cl = run(tuneOf('C4/4', { clarinet: { shift: 5, formal: true } }, { instrument: 'clarinet' }), 100);
    check(cl.log[0][1] === 60 + 5 - 2, '單簧管送出去的是低一個全音的音');

    // 一幀一幀不整齊也不會越差越多；三連音
    let now = 0, seedling = 7;
    const ons = [], p3 = createPlayer({ noteOn: () => ons.push(now) });
    p3.play(tuneOf(Array(40).fill('C4/1:3 D4/1:3 E4/1:3').join(' '), { meter: [40, 4], bpm: 90 }), 0, 100);
    while (p3.playing) { seedling = (seedling * 1103515245 + 12345) % 2147483648; now += 10 + seedling % 30; p3.tick(now); }
    check(ons.length === 120 && ons.every((t, i) => t - i * beatMs(90, 100) / 3 >= -1e-6 && t - i * beatMs(90, 100) / 3 < 40), '120 個三連音，每一個都在該響的那一幀');

    // 切到背景 30 秒再回來
    now = 0;
    const jump = [], p4 = createPlayer({ noteOn: n => jump.push([n.i, now]) });
    p4.play(tuneOf('C4 D4 E4 F4', { bpm: 60 }), 0, 100);
    for (now = 10; now <= 500; now += 10) p4.tick(now);
    now = 30500; p4.tick(now);
    check(jump.length === 1, '隔了 30 秒才 tick：不會一口氣倒出來');
    while (p4.playing) { now += 10; p4.tick(now); }
    check(jump.length === 4 && Math.abs(jump[1][1] - 31000) <= 10, '從停的地方接著播');
    check(GAP_MS >= 500, '一般卡一下（半秒以內）不算暫停');

    // 回呼裡停、播完馬上再播、播到一半換一首
    const log = [];
    const p5 = createPlayer({ noteOn: n => { log.push('on' + n.i); if (n.i === 1) p5.stop(); }, noteOff: n => log.push('off' + n.i), onEnd: () => log.push('end') });
    p5.play(tune, 0, 100);
    for (let t = 0; t < 9000; t += 10) p5.tick(t);
    same(log, ['on0', 'off0', 'on1', 'off1'], '在 noteOn 裡叫 stop：照樣收乾淨');
    let rounds = 0;
    const p6 = createPlayer({ onEnd: () => { rounds++; if (rounds < 3) p6.play(tuneOf('C4/4'), 4000 * rounds, 100); } });
    p6.play(tuneOf('C4/4'), 0, 100);
    for (let t = 0; t < 20000; t += 10) p6.tick(t);
    check(rounds === 3 && !p6.playing, '在 onEnd 裡再播一次可以');
    const swap = [], p7 = createPlayer({ noteOn: n => swap.push('on' + n.midi), noteOff: n => swap.push('off' + n.midi) });
    p7.play(tuneOf('C4/4'), 0, 100); p7.play(tuneOf('D4/4'), 100, 100);
    same(swap, ['on60', 'off60', 'on62'], '換一首：舊的先收');
    check(Math.abs(p7.beatAt(1100) - 1) < 1e-9 && p7.beatAt(0) === 0 && p7.beatAt(1e6) === 4, 'beatAt 播到第幾拍');

    same([50, 60, 75, 90, 100, '60', 80, 0, null, undefined, NaN, '', 'abc', '75.0', [50], {}, true].map(normalizeTempo), [50, 60, 75, 90, 100, 60, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75], '速度：認不得的當 75');
    same(TEMPO_STEPS, [50, 60, 75, 90, 100], '五檔');
    check(DEFAULT_TEMPO === 75 && createPlayer().setTempo('x') === 75, '預設 75');
    same([stepTempo(75, 1), stepTempo(100, 1), stepTempo(50, -1), stepTempo('90', -1), stepTempo('x', 1)], [90, 100, 50, 75, 90], '－／＋ 到底就停住');
}

{
    console.log('兩份譜比對（songs.js 的 compareNotes、checkSongs）');
    const first = 'C4 F#4 E4 F4 | G4/3:2 A4/1:2 B4 C5';
    check(S.compareNotes(first, first).same && S.compareNotes(first, first.replace('F#4', 'Gb4') + ' |').same, '一樣（升降換個寫法也是同一個音）');
    const diff = second => S.compareNotes(first, second).differences.map(d => d.text);
    let d = diff('C4 F#4 E4 F4 | G4/3:2 A4/1:2 Bb4 C5');
    check(d.length === 1 && /第 2 小節第 3 個音：音高不一樣，第一份是 B4 1 拍，第二份是 B♭4 1 拍/.test(d[0]), '改錯一個音高（' + d.join('；') + '）');
    d = diff('C4 F#4 E4/2 F4 | G4/3:2 A4/1:2 B4 C5');
    check(d.length === 1 && /第 1 小節第 3 個音：時值不一樣，第一份是 E4 1 拍，第二份是 E4 2 拍/.test(d[0]), '改錯一個時值（' + d.join('；') + '）');
    d = diff('C4 C4 F#4 E4 F4 | G4/3:2 A4/1:2 B4 D5');
    check(d.length === 2 && /第 1 小節第 2 個音/.test(d[0]) && /第 2 小節第 4 個音/.test(d[1]), '多打一個音，下一小節還是對得準（' + d.join('；') + '）');
    check(/小節數不一樣/.test(diff(first + ' | C4').join()), '小節數不一樣');
    const cmp = (a, b) => { const r = S.compareNotes(a, b); return r.errors.concat(r.differences.map(x => x.text)).join('；'); };
    const alike = (a, b, label) => { const t = cmp(a, b) + cmp(b, a); check(t === '', label + '：算一樣（得到：' + t + '）'); };
    alike('C4/2 D4', 'C4 ~C4 D4', '只是記法不同（一個長音、兩個連起來）');
    alike('C4/2 D4', 'C4 ~C4/1:2 ~C4/1:2 D4', '同一小節連兩次');
    alike('C4 ~C4/1:2 ~C4/1:2', 'C4/3:2 ~C4/1:2', '兩份都有 ~、切的地方不同');
    alike('C4 R D4', 'C4 R/1:2 R/1:2 D4', '相鄰的休止');
    alike('C4/2 | ~C4/2 D4', 'C4 ~C4 | ~C4 ~C4 D4', '跨小節的 ~ 都有，小節裡面切法不同');
    const unlike = (a, b, pattern, label) => { const t = cmp(a, b); check(pattern.test(t), label + '（得到：' + (t || '一樣') + '）'); };
    unlike('C4 C4', 'C4 ~C4', /^第 1 小節第 1 個音：時值不一樣，第一份是 C4 1 拍，第二份是 C4 2 拍$/, '重新發音的兩個音跟連起來的不一樣');
    unlike('C4 ~C4', 'C4 C4', /^第 1 小節第 1 個音：時值不一樣/, '反過來也是');
    unlike('G4 G4 | A4', 'G4 A4/1:2 ~A4/1:2 | A4', /^第 1 小節第 2 個音：音高不一樣，第一份是 G4 1 拍，第二份是 A4 1 拍$/, '有連結線的那一拍打錯音抓得到');
    unlike('G4 G4 | A4', 'G4 G4/1:2 ~G4/1:4 | A4', /^第 1 小節第 2 個音：時值不一樣，第一份是 G4 1 拍，第二份是 G4 3\/4 拍$/, '有連結線的那一拍打錯時值抓得到');
    unlike('C4 R', 'C4 R/1:2 R/1:4', /^第 1 小節第 2 個音：時值不一樣/, '休止加起來不一樣長抓得到');
    unlike('C4/2 E4 F4', 'C4 ~C4 E4 G4', /^第 1 小節第 3 個音：音高不一樣/, '第幾個音：連起來的算一個');
    unlike('C4/2 | ~C4/2', 'C4/2 | C4/2', /^第 2 小節第 1 個音：連起來不一樣/, '跨小節的 ~ 只有一份有：不一樣');
    unlike('C4/2 | R D4', 'C4/2 R | D4', /第 1 小節第 2 個音：個數/, '休止不會跨小節併');
    same(S.parseNotes('C4 ~C4 R R').events.map(e => e.index), [1, 2, 3, 4], 'parseNotes 照舊一個一個數');
    check(/個數不一樣/.test(S.compareNotes('C4', 'C4 R').differences[0].text), '少一個休止');
    check(/第二份第 1 小節第 2 個音「Z4」/.test(S.compareNotes('C4 D4', 'C4 Z4').errors.join()), '第二份看不懂');

    const song = fake({}), sheet = '\uFEFF# 出處：假曲集乙，第 1-4 小節\r\nC4 D4 E4 F4 | G4 A4 B4 C5 |\r\n# 下一行\r\nC5 B4 A4 G4 | F4 E4 D4 C4\r\n';
    let r = S.checkSongs([song], {}, () => sheet);
    check(r.ok && r.lines.join() === 'song-fake：一樣', '第二份有註解、換行、BOM 也讀得懂（' + r.lines.join('；') + '）');
    r = S.checkSongs([song], {}, () => sheet.replace('A4 G4', 'A4 E4'));
    check(!r.ok && /✗ song-fake：第 3 小節第 4 個音：音高不一樣/.test(r.lines.join()), '不一樣：說得出哪一首第幾小節');
    r = S.checkSongs([song], {}, () => null);
    check(!r.ok && /沒有第二份/.test(r.lines.join()), '沒有第二份不能過');
    r = S.checkSongs([fake({ parts: [1, 9] })], {}, () => sheet);
    check(!r.ok && /一樣/.test(r.lines.join()), '比對一樣、但檢查沒過：整體還是不行');
    r = S.checkSongs([], {}, () => null);
    check(r.ok && /沒有曲子/.test(r.lines.join()) && r.summary === '沒有問題（0 首）', 'SONGS 是空的：說沒有曲子，不算錯');

    console.log('已知的差異（differences）');
    // 第一份：C4 D4 E4 F4 | G4 A4 B4 C5 | C5 B4 A4 G4 | F4 E4 D4 C4
    const go = (differences, second) => S.checkSongs([fake(differences ? { differences } : {})], {}, () => second);
    const wrong3 = 'C4 D4 E4 F4 | G4 A4 B4 C5 | C5 Bb4 A4 G4 | F4 E4 D4 C4';
    r = go([{ measure: 3, index: 2, why: '出處二印的是降' }], wrong3);
    check(r.ok && r.lines[0] === 'song-fake：已知的差異：第 3 小節第 2 個音——出處二印的是降' && /第二份是 B♭4/.test(r.lines[1]) && r.summary === '沒有問題（1 首，其中 1 首有已知的差異）', '列了的不一樣：不算錯，最後看得出來（' + r.lines.join('；') + '；' + r.summary + '）');
    check(go([{ measure: 3, why: '整小節' }], wrong3).ok, '不寫 index＝整個小節');
    r = go([{ measure: 3, index: 1, why: '記錯位置' }], wrong3);
    check(!r.ok && r.lines.some(t => /✗ .*第 3 小節第 1 個音，兩份其實一樣/.test(t)) && r.lines.some(t => /✗ .*第 3 小節第 2 個音：音高不一樣/.test(t)), '列錯位置：過期的註記和沒列的差異都算錯');
    r = go([{ measure: 3, index: 2, why: '有' }], wrong3.replace('F4 E4 D4 C4', 'F4 E4 D4 D4'));
    check(!r.ok && r.lines.filter(t => /^✗/.test(t)).length === 1 && /第 4 小節第 4 個音/.test(r.lines.join()), '沒列的照舊算錯');
    r = go([{ measure: 3, why: '過期' }], fake().notes);
    check(!r.ok && /第 3 小節，兩份其實一樣，這一筆要拿掉/.test(r.lines.join()) && r.summary === '有問題，看上面打 ✗ 的', '兩份已經一樣：註記要拿掉');
    const tied = 'C4 D4 E4 F4 | G4 A4 B4 C5/1:2 ~C5/1:2 | C5 B4 A4 G4 | F4 E4 D4 C4';
    check(go(null, tied).ok, '只是記法不同：不用記就一樣');
    r = go([{ measure: 2, why: '記法不同' }], tied);
    check(!r.ok && /第 2 小節，兩份其實一樣，這一筆要拿掉/.test(r.lines.join()), '只是記法不同還記了：過期');
    const twice = tied.replace('~C5', 'C5');
    check(go([{ measure: 2, why: '出處二彈兩次' }], twice).ok, '個數不一樣：記整個小節');
    r = go([{ measure: 2, index: 4, why: '出處二彈兩次' }], twice);
    check(!r.ok && /要記整個小節/.test(r.lines.join()), '個數不一樣時寫 index 不行，會講怎麼改');
    check(!go([{ measure: 4, why: '少一小節' }], 'C4 D4 E4 F4 | G4 A4 B4 C5 | C5 B4 A4 G4').ok, '整份的小節數不一樣不能用已知差異蓋過去');
    // 小節數不同：沒比到的那幾小節列的不算過期，比到的照舊
    const short = 'C4 D4 E4 F4 | G4 A4 B4 C5 | C5 B4 A4 G4';
    r = go([{ measure: 4, why: '有' }], short);
    same(r.lines, ['✗ song-fake：小節數不一樣：第一份 4 小節，第二份 3 小節'], '第二份少一小節、那一小節又列在 differences：只講小節數');
    check(!r.ok, '小節數不一樣還是不能過');
    r = go([{ measure: 4, why: '有' }], short.replace(/ \| C5 B4 A4 G4$/, ''));
    check(r.lines.length === 1 && /第二份 2 小節/.test(r.lines[0]), '少兩小節也一樣');
    r = go([{ measure: 3, why: '有' }], short);
    check(r.lines.length === 2 && /第 3 小節，兩份其實一樣/.test(r.lines[0]) && /小節數不一樣/.test(r.lines[1]), '比得到的那幾小節，過期的照樣要講');
    r = go([{ measure: 4, why: '有' }], fake().notes + ' | C4/4');
    check(r.lines.length === 2 && /第 4 小節，兩份其實一樣/.test(r.lines[0]), '第二份多一小節：第一份每一小節都比得到，過期的照樣要講');
    // 曲譜本身有錯：只印一次；第二份的錯照印
    r = S.checkSongs([fake({ notes: fake().notes.replace('A4 B4', 'X4 B4') })], {}, () => fake().notes.replace('D4 C4', 'Y4 C4'));
    check(!r.ok && r.lines.filter(t => /X4/.test(t)).length === 1 && r.lines.filter(t => /第二份.*Y4/.test(t)).length === 1 && r.lines.length === 2, '曲譜本身的錯只印一次（' + r.lines.join('；') + '）');
    check(go([{ measure: 3, index: 2, why: '甲' }, { measure: 4, index: 4, why: '乙' }], wrong3.replace(/C4$/, 'D4')).ok, '可以列好幾個');
    const list = (d, pattern, label) => onlyError({ differences: d }, [pattern], label);
    list([{ measure: 3, why: ' ' }], /第 1 筆：沒有寫原因/, 'why 是空的');
    list([{ measure: 3 }], /第 1 筆：沒有寫原因/, '沒有 why');
    list([{ measure: 5, why: '有' }], /measure 是 5，可是只有 4 小節/, 'measure 太大');
    list([{ measure: 0, why: '有' }], /measure 是 0/, 'measure 是 0');
    list([{ measure: 1, index: 5, why: '有' }], /index 是 5，可是第 1 小節只有 4 個音/, 'index 太大');
    onlyError({ notes: fake().notes.replace('C4 D4 E4 F4', 'C4 ~C4 E4 F4'), differences: [{ measure: 1, index: 4, why: '有' }] }, [/index 是 4，可是第 1 小節只有 3 個音/], 'index 照併完之後的個數');
    list([{ measure: 1, bar: 2, why: '有' }], /不認得的欄位「bar」/, '打錯欄位');
    list([{ measure: 1, why: '有' }, { measure: 1, index: 2, why: '有' }], /第 2 筆：第 1 小節的同一個地方列了兩次/, '同一個地方列兩次');
    list([], /沒有就整個不要寫/, '空的');
    list([null], /第 1 筆：要是/, '不是物件');
    check(!go([{ measure: 3, index: 2, why: '' }], wrong3).ok, '原因是空的，比對也不會放過');

    console.log('但書（caveat）');
    clean({ caveat: '時值只有一份' }, '寫了 caveat');
    onlyError({ caveat: ' ' }, [/caveat 要是字/], 'caveat 是空的');
    onlyError({ caveat: 3 }, [/caveat 要是字/], 'caveat 不是字');
    r = S.checkSongs([fake({ caveat: '時值只有一份' })], {}, () => fake().notes);
    same([r.ok, r.lines, r.summary], [true, ['提醒：song-fake：時值只有一份', 'song-fake：一樣'], '沒有問題（1 首）'], 'song-check 多印一行提醒，不算錯');

    console.log('第二份的移調指示（shift:）');
    same(S.readSheet('# 註解\nshift: -2\nD4 E4\n| F#4'), { notes: 'D4 E4\n| F#4', shift: -2, errors: [] }, '讀得出來，不會當成註解也不會當成音符');
    same(['shift: 12', 'shift: -12', 'shift: +12'].map(t => S.readSheet(t + '\nC4')).map(x => [x.shift, x.errors.length]), [[12, 0], [-12, 0], [12, 0]], '兩位數（移一個八度）也可以');
    check(S.compareNotes('C4', 'C5', -12).same, '移一個八度再比');
    check(S.readSheet('C4').shift === 0 && S.readSheet('shift: +3\r\nC4').shift === 3, '沒寫是 0；+3 也可以');
    const upTwo = 'D4 E4 F#4 G4 | A4 B4 C#5 D5 | D5 C#5 B4 A4 | G4 F#4 E4 D4';
    r = go(null, 'shift: -2\n' + upTwo);
    check(r.ok && r.lines[0] === 'song-fake：一樣（第二份移了 -2 個半音）', '照原來的調打，移過再比就一樣（' + r.lines.join('；') + '）');
    check(!go(null, upTwo).ok && !go(null, 'shift: 2\n' + upTwo).ok, '沒寫、方向寫反都對不上');
    r = go(null, 'shift: -2\n' + upTwo.replace('B4 A4', 'Bb4 A4'));
    check(!r.ok && r.lines.length === 1 && /第 3 小節第 3 個音：音高不一樣，第一份是 A4 1 拍，第二份（移 -2 個半音之後）是 G♯4 1 拍/.test(r.lines[0]), '移過之後還是比實際音高（' + r.lines.join('；') + '）');
    check(S.compareNotes('C4 R', 'D4 R', -2).same, '休止不受移調影響');
    for (const line of ['shift: 1.5', 'shift: 兩個', 'shift:', 'shift -2', 'shift：-2', 'Shift: -2', '# shift: -2', '# shift -2', '## shift: -2', '#shift 2', '# # shift=2', '# Shift：-2', '# shift - 2', 'shift: -2 # 註解']) {
        r = go(null, line + '\n' + upTwo);
        check(!r.ok && r.lines.length === 1 && /第二份的「/.test(r.lines[0]), '「' + line + '」要報錯（' + r.lines.join('；') + '）');
    }
    for (const line of ['# 第二份，照 1894 年版', '# shifted by hand', '# shift 是什麼：看 README', '# 這一份要 shift: -2', '# shift by ear', '#']) {
        const s = S.readSheet(line + '\nC4');
        check(!s.errors.length && s.shift === 0 && s.notes === 'C4', '「' + line + '」是一般的註解');
    }
    r = go(null, 'shift: -2\nshift: -2\n' + upTwo);
    check(!r.ok && /shift 寫了 2 次/.test(r.lines.join()), '出現兩次要報錯');
}

{
    console.log('曲子試聽（songtrial.js）');
    const songs = [fake({ id: 'song-b', order: 2, clarinet: null, caveat: '只有一份' }), fake({ id: 'song-a', order: 1 })];
    same(trialList(songs, false, {}), [], '沒有草稿模式、都沒審過：一首都不列');
    same(trialList(songs, true, {}).map(x => [x.id, x.unheard, x.measures, x.parts.length, x.caveat, x.clarinet]), [['song-a', true, 4, 2, '', true], ['song-b', true, 4, 2, '只有一份', false]], '草稿模式：照 order 列，標沒審過');
    same(trialList(songs, false, { 'song-b': '2027-01-05' }).map(x => [x.id, x.unheard]), [['song-b', false]], '審過的平常就看得到，不標草稿');
    same(trialList(songs, true, { 'song-b': '2027-01-05' }).map(x => x.unheard), [true, false], '草稿模式下審過的不標草稿');
    same(trialList(SONGS, true).length, SONGS.length, '真的資料：草稿模式全部列出來');
    same(trialList(SONGS, false).length, SONGS.filter(s => SONG_CHECKED[s.id]).length, '真的資料：平常只列審過的');

    const weak = fake({ notes: 'C4/1:2 | D4 E4 F4 G4 | A4 ~A4 B4 C5 | C5/7:2', pickup: '1:2', parts: [1, 3] });
    same(measureStarts(weak, 0), [{ measure: 1, at: 0 }, { measure: 2, at: 0.5 }, { measure: 3, at: 4.5 }, { measure: 4, at: 8.5 }], '弱起：第 2 小節從半拍開始');
    same(measureStarts(weak, 2), [{ measure: 3, at: 0 }, { measure: 4, at: 4 }], '分段：從 0 拍算、小節還是原本的號碼');
    const starts = measureStarts(weak, 0);
    same([0, 0.49, 0.5, 0.5 - 1e-9, 4.4, 4.5, 99].map(b => measureAt(starts, b)), [1, 1, 2, 2, 2, 3, 4], '第幾拍在第幾小節');

    /** 試聽器接假時鐘、假聲音。 */
    function rig(list) {
        const r = { t: 1000, calls: [], changes: 0 };
        r.trial = createSongTrial(trialList(list || songs, true, {}), { now: () => r.t, noteOn: (m, k) => r.calls.push(['on', k, m]), noteOff: k => r.calls.push(['off', k]), onChange: () => { r.changes++; } });
        r.count = kind => r.calls.filter(c => c[0] === kind).length;
        r.silent = () => r.calls.length === 0 || r.calls[r.calls.length - 1][0] === 'off';
        return r;
    }
    let r = rig();
    check(!r.trial.playing && r.trial.measure === 0 && r.trial.tempo === TRIAL_TEMPO && TEMPO_STEPS.indexOf(TRIAL_TEMPO) >= 0 && r.trial.instrument === 'piano' && r.trial.part === 0, '一開始：沒在播、原速、鋼琴、整首');
    r.trial.playSong('song-a');
    check(r.trial.playing && r.count('on') === 1 && r.trial.measure === 1, '按播放：第一個音馬上出來');
    const seen = [];
    while (r.trial.playing) { const m = r.trial.measure; if (seen[seen.length - 1] !== m) seen.push(m); r.trial.advance(16); }
    same(seen, [1, 2, 3, 4], '小節一小節一小節走');
    check(r.trial.log.length === 16 && r.trial.total === 16 && r.count('on') === 16 && r.count('off') === 16 && r.trial.finished && r.trial.measure === 0, '播完：起 16 個、收 16 個');

    r.trial.playSong('song-a'); r.trial.advance(1500);
    check(r.trial.playSong('song-a') && !r.trial.playing && r.silent() && !r.trial.finished, '再按同一首＝停，音收掉，不算播完');
    const quiet = r.calls.length;
    r.t += 60000; r.trial.tick(); r.trial.advance(5000);
    check(r.calls.length === quiet && r.trial.stop() === false, '停了之後不再出聲');
    r.trial.playSong('song-a'); r.trial.playPart(2); r.trial.advance(100);
    check(r.trial.part === 2 && r.trial.measure === 3 && r.trial.total === 8 && r.count('on') - r.count('off') === 1, '選一段：馬上從那一段播，前面那個音收了');
    r.trial.playSong('song-b');
    check(r.trial.item.id === 'song-b' && r.trial.part === 0 && r.count('on') - r.count('off') === 1, '換一首：只有一首在響、回到整首');
    check(!r.trial.playSong('song-none') && !r.trial.playPart(3) && !r.trial.setInstrument('clarinet') && !r.trial.setInstrument('violin') && r.trial.playing, '沒有的曲子、段、樂器：不理');
    r.trial.stop();

    // 換速度：每個音的時間照比例
    const timesAt = p => { const x = rig(); x.trial.setTempo(p); x.trial.playSong('song-a'); x.trial.advance(1e6); return x.trial; };
    const base = timesAt(100);
    TEMPO_STEPS.forEach(p => {
        const x = timesAt(p);
        check(x.log.length === 16 && x.log.every((n, i) => n.ms >= x.plan[i] - 1e-6 && n.ms - x.plan[i] <= 16) && x.plan.every((ms, i) => Math.abs(ms - base.plan[i] * 100 / p) < 1e-6), p + '%：每個音都在該響的那一格，時間是原速的 100/' + p);
    });
    r = rig(); r.trial.playSong('song-a'); r.trial.advance(500); r.trial.setTempo(50); r.trial.advance(4000);
    same(r.trial.log.slice(0, 3).map(n => Math.floor(n.ms / 100) * 100), [0, 1000, 3000], '播到一半換速度：從下一個音開始生效，不重播');
    same(noteTimes(S.buildTune(fake({})), 50).slice(0, 3), [0, 2000, 4000], 'noteTimes');

    // 單簧管：連著的音不先收（讓合成自己斷），休止和最後才收
    const cl = fake({ id: 'song-c', notes: 'C4 C4 R D4 | E4/4', parts: [1], clarinet: { shift: 5, formal: true } });
    r = rig([cl]); r.trial.setInstrument('clarinet'); r.trial.playSong('song-c'); r.trial.advance(1e6);
    same(r.calls.map(c => c[0] + (c[2] || '')), ['on63', 'on63', 'off', 'on65', 'on67', 'off'], '單簧管：發的是低一個全音的音，連著的音直接重新起');
    r.trial.playSong('song-c'); r.trial.advance(300); r.trial.setInstrument('piano');
    same(r.calls.slice(-2), [['off', 'clarinet'], ['on', 'piano', 60]], '播到一半換樂器：舊的收掉、從頭用新的播');
    r.trial.setInstrument('clarinet'); r.trial.stop();
    same(r.calls[r.calls.length - 1], ['off', 'clarinet'], '單簧管停得乾淨');
    r = rig([cl, songs[0]]); r.trial.setInstrument('clarinet'); r.trial.playSong('song-b');
    check(r.trial.instrument === 'piano' && r.calls[0][1] === 'piano', '選了單簧管，換到沒有單簧管版的曲子：用鋼琴');

    r.trial.setInstrument('piano'); r = rig();
    r.trial.setTempo(50); r.trial.playSong('song-a'); r.trial.setInstrument('clarinet'); r.trial.playPart(2); r.trial.reset();
    check(!r.trial.playing && r.silent() && r.trial.tempo === TRIAL_TEMPO && r.trial.instrument === 'piano' && r.trial.part === 0 && r.trial.item.id === 'song-a', 'reset：停、原速、鋼琴、整首，選到的曲子不動');
    r.trial.setTempo(60); r.trial.setInstrument('clarinet'); r.trial.playSong('song-b'); r.trial.playSong('song-a');
    check(r.trial.tempo === 60 && r.trial.instrument === 'clarinet', '開著的時候換一首：速度和樂器照舊');
    const noteFor = clarinet => clarinetNote(trialList([fake({ clarinet })], true, {})[0]);
    same([noteFor({ shift: 0, formal: true }), noteFor({ shift: 5, formal: false }), noteFor({ shift: 2, formal: true }), noteFor(null)], ['單簧管版聽起來比鋼琴版低 2 個半音，是移了調，旋律一樣', '單簧管版聽起來比鋼琴版高 3 個半音，是移了調，旋律一樣', '單簧管版聽起來跟鋼琴版一樣高', ''], '單簧管那一句：幾個半音從資料算');
    same([trialList([fake({ moved: '原調 D' })], true, {})[0].moved, trialList([fake({})], true, {})[0].moved], ['原調 D', ''], 'moved 給畫面看');

    // 真的曲子：每一首、每一段、每種樂器都播得完，起的音跟 buildTune 一樣
    trialList(SONGS, true).forEach(x => (x.clarinet ? ['piano', 'clarinet'] : ['piano']).forEach(kind => {
        let wrong = 0;
        for (let part = 0; part <= x.parts.length; part++) {
            const g = rig(SONGS), want = S.buildTune(x.song, { instrument: kind, part }).notes;
            g.trial.playSong(x.id); g.trial.stop(); g.calls.length = 0;
            g.trial.setInstrument(kind); g.trial.playPart(part); g.trial.advance(1e6);
            if (g.trial.playing || !g.silent() || JSON.stringify(g.calls.filter(c => c[0] === 'on').map(c => c[2])) !== JSON.stringify(want.map(n => n.sound))) wrong++;
            if (g.trial.log.some((n, i) => n.measure !== want[i].measure)) wrong++;
        }
        check(wrong === 0, x.id + ' ' + kind + '：整首和每一段都播得完，起的音跟 buildTune 一樣');
    }));

    const ui = fs.readFileSync(new URL('../screens/songtrialui.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    check(!/\?\.(?!\d)|\?\?|\.at\(|structuredClone|replaceAll|hasOwn\(|randomUUID|\bawait\b|(^|[\s.{;])#[a-zA-Z_]\w*\s*[=(;]/m.test(ui), 'songtrialui.js 沒有舊 iPad 不能用的寫法');
    check(!/localStorage|prefs|Save\b|setTimeout|setInterval|createOscillator/.test(ui), 'songtrialui.js 不存東西、不留計時器、不自己合成');
}

{
    console.log('曲子模式（songplay.js）');
    const P = await import('../music/songplay.js');
    const store = init => { const m = Object.assign({}, init), sets = []; return { m, sets, getString: (k, d) => (k in m ? String(m[k]) : d), set: (k, v) => { sets.push(k); m[k] = String(v); } }; };
    let st = store();
    same([P.loadTempo(st), P.loadHint(st)], [75, 'keys'], '沒存過：75%、亮鍵');
    P.saveTempo(st, 90); P.saveHint(st, 'notes');
    same([st.m[P.SONG_TEMPO_KEY], st.m[P.SONG_HINT_KEY], P.loadTempo(st), P.loadHint(st)], ['90', 'notes', 90, 'notes'], '存了讀得回來');
    st = store({ [P.SONG_TEMPO_KEY]: '77', [P.SONG_HINT_KEY]: 'xyz' });
    same([P.loadTempo(st), P.loadHint(st), st.sets.length, st.m[P.SONG_TEMPO_KEY]], [75, 'keys', 0, '77'], '認不得的值當預設、不寫回');

    const a = fake({ id: 'song-a', order: 2 }), b = fake({ id: 'song-b', order: 1 });
    same(P.songList([a, b], false, () => false, {}), [], '沒審過：一般模式一首都不列');
    same(P.songList([a, b], true, id => id === 'song-a', { 'song-b': '2026-12-31' }).map(x => [x.id, x.draft, x.done]), [['song-b', false, false], ['song-a', true, true]], '草稿模式全部列、照 order、標草稿和彈完過');
    same(P.songList([a, b], false, () => false, { 'song-a': '2026-12-31' }).map(x => x.id), ['song-a'], '一般模式只列審過的');

    // C4 C4 | D4/2 | E4 F4：一拍 1000 毫秒（bpm 60、100%）
    const song = fake({ id: 'song-a', bpm: 60, notes: 'C4 C4 | D4/2 | E4 F4', parts: [1, 3], clarinet: null });
    const make = () => {
        const calls = [], dones = [];
        const p = P.createSongPlay('piano', { noteOn: n => calls.push(['on', n.sound]), noteOff: () => calls.push(['off']), onDone: d => dones.push(d) });
        p.setTempo(100); p.load(song, 0, 0);
        const r = { p, calls, dones, t: 0, go(ms) { for (const end = r.t + ms; r.t < end;) { r.t += 10; p.tick(r.t); } }, hit(m) { p.down(m, 'down', r.t); p.up(m); r.go(100); } };
        return r;
    };
    let r = make();
    r.go(5000);
    same([r.p.index, r.p.falling(4).map(n => [n.midi, n.from, n.to])], [0, [[60, 0, 1], [60, 1, 2], [62, 2, 4]]], '第一個音滑到線上停住等');
    same(r.p.lit(r.t, 'notes'), null, '看音符：平常不亮');
    same(r.p.lit(r.t, 'keys'), { midi: 60, kind: 'target' }, '亮鍵：亮要彈的');
    r.go(1100);
    same(r.p.lit(r.t, 'notes'), { midi: 60, kind: 'target' }, '看音符：6 秒沒彈對就一直亮');
    r.p.down(61, 'down', r.t); r.p.up(61); r.go(100);
    same(r.p.lit(r.t, 'notes'), { midi: 60, kind: 'flash' }, '彈錯：該彈的亮一下');
    r.hit(60);
    same([r.p.index, r.p.lit(r.t, 'notes')], [1, null], '彈對：往下一個、不亮了');
    r.go(3000);
    same(r.p.falling(4)[0].from, 0, '下一個滑到線上等');
    r.p.down(60, 'slide', r.t); r.p.up(60);
    same(r.p.index, 1, '滑過去不算');
    r.hit(60); r.hit(62); r.hit(64); r.hit(65);
    same(r.dones, [{ id: 'song-a', part: 0, parts: 2, completed: true }], '整首彈完：completed');
    r.p.load(song, 2, r.t); r.hit(64); r.hit(65);
    same(r.dones[1], { id: 'song-a', part: 2, parts: 2, completed: false }, '只彈一段：不是 completed');

    r = make();
    r.p.listen(r.t); r.go(P.LEAD_MS + 6500);
    same([r.calls.filter(c => c[0] === 'on').map(c => c[1]), r.calls.length, r.p.listening, r.p.index, r.dones.length], [[60, 60, 62, 64, 65], 10, false, 0, 0], '先聽一次：每個音起了又收、播完換你彈、不算彈完');
    r.p.listen(r.t); r.go(P.LEAD_MS + 100);
    r.p.down(60, 'slide', r.t); r.p.up(60);
    check(r.p.listening, '示範中滑過去不停');
    r.p.down(60, 'down', r.t);
    same([r.p.listening, r.calls[r.calls.length - 1][0], r.p.index], [false, 'off', 1], '示範中按一個鍵：停下來、收掉、那一下算');
    r = make();
    r.p.listen(0); r.go(20000);
    r.p.listen(r.t); r.go(5000); r.p.stopListening(r.t); r.go(1000);
    same(r.p.lit(r.t, 'notes'), null, '聽示範的時間不算在卡住的 6 秒裡');

    const strip = f => fs.readFileSync(new URL('../screens/' + f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    for (const f of ['songui.js', 'piano.js', 'instrumentui.js']) check(!/\?\.(?!\d)|\?\?|\.at\(|structuredClone|replaceAll|hasOwn\(|randomUUID|\bawait\b|(^|[\s.{;])#[a-zA-Z_]\w*\s*[=(;]/m.test(strip(f)), f + ' 沒有舊 iPad 不能用的寫法');
    check(!/PIANO|piano|keyCenter|noteName/.test(strip('songui.js').replace("'piano'", '')), 'songui.js 沒有寫死鋼琴的東西');
    same((strip('songui.js').match(/markSeen/g) || []).length, 1, '記「彈完」只有一個地方');
}

{
    console.log('真的資料（songdata.js）和程式的寫法');
    const v = S.validateSongs(SONGS, SONG_CHECKED);
    v.errors.forEach(t => console.log('    ' + t));
    v.warnings.forEach(t => console.log('    提醒：' + t));
    check(v.errors.length === 0, 'SONGS 每一首都過（' + SONGS.length + ' 首）');
    const IDS = ['song-joy', 'song-chime', 'song-twinkle', 'song-surprise', 'song-minuet'];
    IDS.forEach(id => check(SONGS.some(s => s.id === id), id + ' 在 SONGS 裡（id 不能改、不能刪）'));
    const sheetOf = id => {
        const file = new URL('../../../../../tools/songs/' + id + '.txt', import.meta.url);
        return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    };
    const pc = midi => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][midi % 12] + (Math.floor(midi / 12) - 1);
    ['song-chime', 'song-minuet'].forEach(id => check(SONGS.some(s => s.id === id && s.caveat), id + ' 的出處有但書，寫在 caveat'));
    for (const song of SONGS) {
        const raw = sheetOf(song.id);
        check(raw !== null, song.id + ' 有第二份 tools/songs/' + song.id + '.txt');
        const own = SONG_CHECKED[song.id] ? { [song.id]: SONG_CHECKED[song.id] } : {};       // 只給自己的日期：別首的日期在這裡會變成「沒有這一首」（整份的日期上面 validateSongs 看過了）
        const r = S.checkSongs([song], own, sheetOf);
        check(r.ok, song.id + ' 跟第二份逐音比是一樣的（得到：' + r.lines.join('；') + '）');
        same(songVisible(song.id, false), !!SONG_CHECKED[song.id], song.id + ' 沒聽過（SONG_CHECKED 沒日期）就看不到');
        check(songVisible(song.id, true), song.id + ' 草稿模式看得到');
        const built = (instrument, part) => { try { return S.buildTune(song, { instrument, part }); } catch (e) { return String(e); } };
        const modes = ['piano', 'simple', 'formal'].filter(m => S.hasMode(song, m));
        for (const instrument of modes.length > 1 ? ['piano', 'clarinet'] : ['piano'])
            for (let part = 0; part <= S.partsOf(song).length; part++) {
                const tune = built(instrument, part);
                check(tune.notes && tune.notes.length > 0, song.id + ' ' + instrument + (part ? ' 第 ' + part + ' 段' : ' 整首') + '建得起來（得到：' + (tune.notes ? tune.notes.length + ' 個音' : tune) + '）');
            }
        const pitches = built('piano', 0).notes.map(n => n.midi);
        same(song.range, pc(Math.min(...pitches)) + '–' + pc(Math.max(...pitches)), song.id + ' 寫的音域跟音對得上');
    }
    // 使用者審過的小事實，一字不差（2027-01-01）。日期還在、字卻變了就是有人改了沒重審。日期清掉的那一首不比。
    const FACTS = {
        'song-joy': '貝多芬寫這首曲子的時候，耳朵已經幾乎聽不見了。',
        'song-chime': '這段鐘聲最早是英國劍橋一座教堂的鐘在敲的，後來倫敦的大鐘也跟著用。',
        'song-twinkle': '這個曲調兩百多年前就有了，沒有人知道是誰寫的。莫札特用它寫過 12 段變奏。',
        'song-surprise': '安安靜靜的音樂忽然很大聲「砰」一下，所以叫「驚愕」。',
        'song-minuet': '很多人以為這首是巴哈寫的，其實是佩措爾德寫的。它被抄在巴哈太太的音樂筆記本裡。'
    };
    for (const id of Object.keys(SONG_CHECKED)) {
        const date = SONG_CHECKED[id], song = SONGS.filter(s => s.id === id)[0], day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
        check(day && !isNaN(day) && day.toISOString().slice(0, 10) === date, id + ' 的審稿日期是真的日期（得到「' + date + '」）');
        check(!!song, 'SONG_CHECKED 的 ' + id + ' 在 SONGS 裡');
        if (!song) continue;
        check(song.fact === FACTS[id], id + ' 的小事實跟使用者審過的不一樣。要改字就先把那一首在 SONG_CHECKED 的日期清掉、重新請使用者審，審過再改這裡的原文（現在是「' + song.fact + '」，審過的是「' + FACTS[id] + '」）');
    }
    const strip = name => fs.readFileSync(new URL('../music/' + name, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    /** 這段程式引用了哪些檔：import … from、export … from、只有 import '…'、動態 import(…)（不管引號裡是什麼都記成 import()）。 */
    const specifiers = code => {
        const list = [];
        code.replace(/\b(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*['"]([^'"]+)['"]|\bimport\s*(\()/g, (all, a, b, c) => { list.push(c ? 'import()' : a || b); return all; });
        return list;
    };
    same(specifiers("import { a } from './a.js';\nexport { b } from '../../../core/b.js';\nexport * from './c.js';\nimport {\n  d\n} from './d.js';\nimport './e.js';\nconst f = () => import('../../../core/f.js');\nexport const g = 1;"),
        ['./a.js', '../../../core/b.js', './c.js', './d.js', './e.js', 'import()'], '掃引用的那一段自己抓得到每一種寫法');
    const imports = { 'songdata.js': [], 'songs.js': ['./notes.js', './layouts.js', './clarinetdata.js'], 'follow.js': [], 'player.js': ['./songs.js'], 'songtrial.js': ['./songs.js', './player.js', './songdata.js'],
        'songplay.js': ['./songs.js', './follow.js', './player.js', './songdata.js'] };
    for (const name of Object.keys(imports)) {
        const code = strip(name);
        check(!/\?\.(?!\d)|\?\?|\.at\(|structuredClone|replaceAll|hasOwn\(|randomUUID|\bawait\b|(^|[\s.{;])#[a-zA-Z_]\w*\s*[=(;]/m.test(code), name + ' 沒有舊 iPad 不能用的寫法');
        same(specifiers(code), imports[name], name + ' 只 import 同一個資料夾的');
        check(!/\b(window|document|AudioContext|localStorage|performance|setTimeout|requestAnimationFrame)\b/.test(code), name + ' 不碰瀏覽器的東西');
    }
}

console.log(failed === 0 ? '全部通過（' + checks + ' 項）' : failed + ' 項沒過（共 ' + checks + ' 項）');
process.exit(failed === 0 ? 0 : 1);
