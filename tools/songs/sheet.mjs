// 看一份照原譜打的旋律：寫法對不對、每小節幾拍、每個音讀成什麼。只讀檔、不寫任何東西、不連網。
//   node tools/songs/sheet.mjs <檔.txt> [每小節幾拍，例如 4；不給就只列出拍數]
// 寫法有錯時結束碼是 1；小節拍數不對只標箭頭（弱起、沒印拍號的譜本來就會不對），自己看。
// 跟遊戲那一份比對是另一支：node tools/song-check.mjs。
import fs from 'node:fs';
import { readSheet, parseNotes, beatText, toNumber } from '../../web/src/modules/grade34/music/songs.js';

const file = process.argv[2], want = process.argv[3] ? Number(process.argv[3]) : null;
if (!file || !fs.existsSync(file) || Number.isNaN(want)) {
    console.log((file && !fs.existsSync(file) ? '沒有這個檔：' + file + '\n' : '') + '用法：node tools/songs/sheet.mjs <檔.txt> [每小節幾拍]');
    process.exit(1);
}
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nameOf = midi => midi === null ? 'R' : NAMES[midi % 12] + (Math.floor(midi / 12) - 1);

const sheet = readSheet(fs.readFileSync(file, 'utf8')), parsed = parseNotes(sheet.notes);
sheet.errors.forEach(text => console.log('讀檔：' + text));
parsed.errors.forEach(e => console.log('寫法：' + e.text));
for (const m of parsed.measures) {
    const inside = parsed.events.filter(e => e.measure === m.number);
    console.log('第 ' + String(m.number).padStart(2) + ' 小節  ' + beatText(m.beats) + ' 拍' + (want !== null && toNumber(m.beats) !== want ? '  ←不是 ' + want + ' 拍' : '') +
        '  ' + inside.map(e => (e.tie ? '~' : '') + nameOf(e.midi) + '/' + beatText(e.beats)).join(' '));
}
const pitches = parsed.events.filter(e => e.midi !== null).map(e => e.midi), bad = sheet.errors.length + parsed.errors.length;
console.log('共 ' + parsed.measures.length + ' 小節、' + pitches.length + ' 個音（連結線後面的也算）' +
    (pitches.length ? '，最低 ' + nameOf(Math.min(...pitches)) + '、最高 ' + nameOf(Math.max(...pitches)) : '') + '；shift: ' + sheet.shift);
console.log(bad ? '有 ' + bad + ' 個寫法的問題' : '寫法沒有問題');
process.exit(bad ? 1 : 0);
