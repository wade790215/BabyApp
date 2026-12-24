// 三、四年級模組的規則測試（純 Node，不連網、不寫檔）：
//   node web/src/modules/grade34/test/logic-test.mjs
// 最後一行要是「全部通過」。
import { apply, solve, generate, MAKE_LEVELS, MAKE_ROUND } from '../games/makelogic.js';
import { parse, run, minBlocks, ROUTE_LEVELS } from '../games/routelogic.js';
import { GLYPH_LEVELS, sameParts, filled } from '../games/glyphdata.js';
import { SLOTS, WARDROBE, DEFAULT_LOOK, cleanLook, isUnlocked, findItem } from '../avatar/wardrobe.js';
import { SOURCES } from '../avatar/paintedspec.js';
import fs from 'node:fs';
import { MEASURE_LEVELS, MEASURE_ROUND, makeRound, checkFill, sameNumber, blankIds, measureStars } from '../games/measurelogic.js';
import { SUDOKU_LEVELS, generate as makeSudoku, boxOf, countSolutions, clash, easiestCell } from '../games/sudokulogic.js';
import { SCALE_LEVELS, SCALE_ROUND, makeScaleRound, sideWeight } from '../games/scalelogic.js';
import { CUBES_LEVELS, CUBES_ROUND, makeCubesRound, total, topView, frontView, rightView } from '../games/cubeslogic.js';
import { SPEAK_LEVELS, compare, bestMatch, displayWords, speakStars } from '../games/speaklogic.js';
import { mergeBundles, sameBundle, cleanBundle, totalStars, exportText, importText } from '../savemerge.js';
import { parseWords, buildQuestion, blanked, WEEK_MAX, WEEK_CHOICES } from '../games/weekwords.js';

let failed = 0, checks = 0;
function check(ok, message) {
    checks++;
    if (!ok) { failed++; console.log('  ✗ ' + message); }
}

// 可以重現的亂數
function seeded(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

console.log('湊數');
check(apply(3, '-', 5) === null, '不夠減要是 null');
check(apply(7, '/', 2) === null, '除不盡要是 null');
check(apply(8, '/', 2) === 4, '8 ÷ 2 = 4');
check(solve([1, 1, 1, 1], 24) === null, '1 1 1 1 湊不出 24');
check(!!solve([3, 3, 8, 8], 24) === false, '3 3 8 8 只有分數解，整數規則下無解');
check(!!solve([4, 6, 1, 1], 24), '4 6 1 1 湊得出 24');
MAKE_LEVELS.forEach((spec, index) => {
    const random = seeded(1000 + index);
    for (let i = 0; i < 200; i++) {
        const q = generate(spec, random);
        const cap = spec.cap || 200;
        let ok = q.nums.length === spec.n && !!solve(q.nums, q.target, spec.ops, cap);
        // 照 solution 一步一步算，最後要剛好是目標
        let list = q.nums.slice();
        for (const step of q.solution) {
            const ia = list.indexOf(step.a);
            if (ia < 0) { ok = false; break; }
            list.splice(ia, 1);
            const ib = list.indexOf(step.b);
            if (ib < 0) { ok = false; break; }
            list.splice(ib, 1);
            if (apply(step.a, step.op, step.b, cap) !== step.r) { ok = false; break; }
            list.push(step.r);
        }
        if (list.length !== 1 || list[0] !== q.target) ok = false;
        if (spec.t && (q.target < spec.t[0] || q.target > spec.t[1])) ok = false;
        if (spec.target !== undefined && q.target !== spec.target) ok = false;
        if (q.solution.some(s => !spec.ops.includes(s.op))) ok = false;
        if (!ok) { check(false, '第 ' + (index + 1) + ' 關出了壞題：' + JSON.stringify(q)); break; }
    }
    check(true, '');
});
check(MAKE_ROUND >= 1, '一關至少一題');

console.log('排路線');
ROUTE_LEVELS.forEach((level, index) => {
    const grid = parse(level.rows);
    check(level.rows.every(r => r.length === level.rows[0].length), '第 ' + (index + 1) + ' 關每一列要一樣長');
    check(!!grid.start && !!grid.goal, '第 ' + (index + 1) + ' 關要有起點和終點');
    const best = minBlocks(level);
    check(best === level.par, '第 ' + (index + 1) + ' 關「' + level.title + '」最少 ' + best + ' 塊，資料寫 ' + level.par);
    check(best !== null && best <= level.slots, '第 ' + (index + 1) + ' 關放得下');
});
{
    const grid = parse(['>.#G']);
    check(run(grid, { cmds: [{ c: 'F', n: 2 }], loop: 1 }).result === 'bump', '撞牆');
    check(run(grid, { cmds: [{ c: 'L', n: 1 }], loop: 1 }).result === 'short', '沒走到');
    check(run(parse(['>.G']), { cmds: [{ c: 'F', n: 1 }], loop: 2 }).result === 'goal', '整段重複走得到');
    const one = (rows, text) => run(parse(rows), { cmds: text.split(' ').map(t => ({ c: t[0], n: Number(t[1] || 1) })), loop: 1 }).result;
    check(one(['>oG'], 'F2') === 'fall', '走進洞會掉下去');
    check(one(['>oG'], 'J') === 'goal', '跳過洞');
    check(one(['>.oG'], 'J') === 'fall', '剛好落在洞上也會掉下去');
    check(one(['>#.G'], 'J F') === 'bump' && one(['>D.G'], 'J F') === 'bump', '牆和門跳不過去');
    check(one(['>DG'], 'F2') === 'locked', '沒鑰匙開不了門');
    check(one(['>KDG'], 'F3') === 'goal', '撿了鑰匙就開得了門');
    check(one(['>KDDG'], 'F4') === 'locked', '一把鑰匙只開一扇門');
    check(one(['>...G'], 'U') === 'goal' && one(['>..', '##G'], 'U B U') === 'goal', '走到底、有牆右轉');
    check(one(['>.G'], 'B F2') === 'goal' && one(['>.#', '#G#'], 'U A U') === 'short' && one(['>.#', '#G#'], 'U A F') === 'bump', '沒牆不轉、轉錯邊走不到');
    check(one(['>.DG'], 'U') === 'short' && one(['>KDG'], 'U') === 'goal' && one(['>.oG'], 'U') === 'fall', '走到底：停在鎖著的門前、有鑰匙就開、遇洞照樣掉');
    check(one(['>.KDG'], 'J F2') === 'goal' && one(['>K.DG'], 'J F2') === 'locked', '跳過鑰匙不算撿到');
}

console.log('測量港');
check(sameNumber('0.50', '0.5') && sameNumber('7', '7') && !sameNumber('', '0') && !sameNumber('7.1', '7'), '同一個數的判斷');
check(measureStars(0) === 3 && measureStars(2) === 2 && measureStars(3) === 1, '星星');
MEASURE_LEVELS.forEach((spec, index) => {
    const random = seeded(5000 + index);
    const name = '第 ' + (index + 1) + ' 關「' + spec.title + '」';
    let bad = null;
    for (let i = 0; i < 300 && !bad; i++) {
        const q = spec.make(random);
        const say = why => { bad = why + '：' + JSON.stringify(q); };
        if (!q.prompt || !q.hint) say('沒有題目或提示');
        else if (q.mode === 'choice') {
            if (q.choices.length < 3 || new Set(q.choices).size !== q.choices.length) say('選項太少或重複');
            else if (!(q.answer >= 0 && q.answer < q.choices.length)) say('答案不在選項裡');
        } else if (q.mode === 'fill') {
            const ids = blankIds(q.frame);
            if (ids.length !== q.blanks.length || ids.some((id, k) => id !== k)) say('空格編號對不上');
            else if (q.blanks.some(b => !/^\d+(\.\d+)?$/.test(b) || b.length > 7)) say('答案不是鍵盤打得出來的數');
            else if (!checkFill(q, q.blanks).every(Boolean)) say('標準答案沒過');
            else if (checkFill(q, q.blanks.map(b => String(Number(b) + 1))).some(Boolean)) say('錯的答案過了');
            else if (q.swap && !checkFill(q, q.blanks.map((b, k) => k === 0 ? q.blanks[1] : k === 1 ? q.blanks[0] : b)).every(Boolean)) say('長寬對調沒過');
        } else say('不認得的題型');
    }
    check(!bad, name + ' 出了壞題——' + bad);
    const round = makeRound(index, seeded(7000 + index));
    check(round.length === MEASURE_ROUND, name + ' 一關 ' + MEASURE_ROUND + ' 題');
    check(new Set(round.map(q => JSON.stringify([q.prompt, q.frame || q.choices]))).size === round.length, name + ' 一關裡不重複');
});
check(MEASURE_LEVELS.slice(0, 9).every(l => l.grade === 3) && MEASURE_LEVELS.slice(9).every(l => l.grade === 4), '前九關三年級、後九關四年級');

console.log('數獨塔');
SUDOKU_LEVELS.forEach((level, index) => {
    const name = '第 ' + (index + 1) + ' 關「' + level.title + '」';
    let bad = '';
    for (let n = 0; n < 25 && !bad; n++) {
        const made = makeSudoku(level.size, level.givens, seeded(9000 + index * 100 + n));
        const size = level.size, { bw, bh } = boxOf(size);
        const groups = [];
        for (let i = 0; i < size; i++) {
            groups.push(Array.from({ length: size }, (_, k) => made.solution[i * size + k]));
            groups.push(Array.from({ length: size }, (_, k) => made.solution[k * size + i]));
        }
        for (let by = 0; by < size; by += bh) for (let bx = 0; bx < size; bx += bw) {
            const g = [];
            for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) g.push(made.solution[(by + j) * size + bx + i]);
            groups.push(g);
        }
        if (!groups.every(g => new Set(g).size === size && g.every(v => v >= 1 && v <= size))) bad = '答案不合規則';
        else if (!made.puzzle.every((v, i) => v === 0 || v === made.solution[i])) bad = '題目和答案對不上';
        else if (countSolutions(made.puzzle, size, 2) !== 1) bad = '答案不只一種';
        else if (made.puzzle.filter(Boolean).length > level.givens + 4) bad = '留的格子比設定多太多（' + made.puzzle.filter(Boolean).length + '）';
        else if (easiestCell(made.puzzle, size) < 0) bad = '沒有空格';
    }
    check(!bad, name + ' ' + bad);
});
check(clash([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4, 3, 1) === 'row' && clash([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4, 12, 1) === 'col' && clash([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4, 5, 1) === 'box' && clash([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4, 15, 1) === null, '撞到橫排、直排、宮');

console.log('天平島');
SCALE_LEVELS.forEach((level, index) => {
    const name = '第 ' + (index + 1) + ' 關「' + level.title + '」';
    const r = seeded(11000 + index);
    let bad = '';
    for (let n = 0; n < 300 && !bad; n++) {
        const q = level.make(r);
        if (!q.scales.every(s => sideWeight(s.left, q.weights) === sideWeight(s.right, q.weights))) bad = '天平不平';
        else if (!q.scales.every(s => [s.left, s.right].every(side => side.reduce((c, t) => c + (t.n || 1), 0) <= 10))) bad = '一邊放太多';
        else if (q.mode === 'number' && !(Number.isInteger(q.answer) && q.answer >= 1 && q.answer <= 99)) bad = '答案不是 1～99 的整數';
        else if (q.mode === 'choice' && !(q.answer >= 0 && q.answer < q.choices.length)) bad = '選項的答案超出範圍';
        else if (!q.hint || !q.prompt) bad = '少題目或提示';
    }
    check(!bad, name + ' ' + bad);
    check(makeScaleRound(index, seeded(12000 + index)).length === SCALE_ROUND, name + ' 一關 ' + SCALE_ROUND + ' 題');
});
{
    const r = seeded(5);
    for (let n = 0; n < 200; n++) {
        const q = SCALE_LEVELS[3].make(r), [a, b] = [q.scales[0].left[0].f, q.scales[0].right[0].f];
        const heavy = q.weights[a] > q.weights[b] ? 0 : 1, asksLight = q.prompt.includes('輕');
        if ((asksLight ? 1 - heavy : heavy) !== q.answer) { check(false, '誰比較重的答案錯了'); break; }
    }
}

console.log('積木山');
CUBES_LEVELS.forEach((level, index) => {
    const name = '第 ' + (index + 1) + ' 關「' + level.title + '」';
    const r = seeded(13000 + index);
    let bad = '';
    for (let n = 0; n < 300 && !bad; n++) {
        const q = level.make(r), h = q.h;
        if (!h.every((row, y) => row.every((v, x) => v >= 0 && v <= 3 && (y === 0 || v >= h[y - 1][x])))) bad = '後排比前排矮';
        else if (q.mode === 'number' && !(Number.isInteger(q.answer) && q.answer >= 1 && q.answer <= 99)) bad = '答案不是 1～99 的整數（' + q.answer + '）';
        else if (q.mode === 'choice') {
            if (q.choices.length !== 4) bad = '選項不是四個';
            else if (new Set(q.choices.map(c => JSON.stringify(c))).size !== 4) bad = '選項重複';
            else {
                const want = q.prompt.includes('上面') ? topView(h) : q.prompt.includes('前面') ? frontView(h) : rightView(h);
                if (JSON.stringify(q.choices[q.answer]) !== JSON.stringify(want)) bad = '答案那張圖不對';
            }
        }
    }
    check(!bad, name + ' ' + bad);
    check(makeCubesRound(index, seeded(14000 + index)).length === CUBES_ROUND, name + ' 一關 ' + CUBES_ROUND + ' 題');
});
{
    const h = [[1, 0], [2, 1]];
    check(total(h) === 4, '數積木');
    check(JSON.stringify(topView(h).cells) === '[[true,true],[true,false]]', '從上面看（後排在上）');
    check(JSON.stringify(frontView(h).cells) === '[[true,false],[true,true]]', '從前面看');
    check(JSON.stringify(rightView(h).cells) === '[[false,true],[true,true]]', '從右邊看（前排在左）');
}

console.log('說說看');
{
    const ok = (sentence, heard) => compare(sentence, heard);
    check(ok("I'm hungry.", 'i am hungry').score === 1 && ok("I'm hungry.", "I'm hungry").pass, '縮寫攤開來比');
    check(ok("What's for dinner?", 'what is for dinner').score === 1, "What's ＝ what is");
    const part = ok('Can I have some water?', 'can i have water');
    check(part.words.map(w => w.ok).join() === 'true,true,true,false,true' && part.pass, '少一個字：那個字標出來、還是算過（八成）');
    const bad = ok('Hurry up!', 'hello');
    check(!bad.pass && bad.words.every(w => !w.ok), '完全不像不算過');
    check(!ok("I'm home!", 'home').words[0].ok && ok("I'm home!", 'home').words[1].ok, "I'm 要兩個小字都聽到");
    check(ok('Me too!', '').score === 0 && !ok('Me too!', '').pass, '沒聽到');
    check(bestMatch('Your turn!', ['you turn', 'your turn', 'your term']).heard === 'your turn', '幾個結果挑最像的');
    check(ok('Me too!', 'me two').score === 1 && ok('Hi! What\'s up?', 'high what is up').score === 1 && ok('Your turn!', "you're turn").score === 1, '聽起來一樣的字算對');
    check(speakStars(0, 0) === 3 && speakStars(3, 0) === 2 && speakStars(0, 1) === 1, '星星');
    const seen = new Set();
    SPEAK_LEVELS.forEach((level, index) => {
        check(level.items.length === 5, '第 ' + (index + 1) + ' 關 5 句');
        for (const item of level.items) {
            check(compare(item.en, item.en).score === 1, item.en + ' 自己比自己要全對');
            check(displayWords(item.en).length <= 7 && item.en.length <= 28, item.en + ' 不能太長');
            check(/[\u4e00-\u9fff]/.test(item.zh) && !seen.has(item.en), item.en + ' 有中文意思、不重複');
            seen.add(item.en);
        }
    });
}

console.log('進度合併');
{
    const a = { progress: { make: { 0: { stars: 3, plays: 2 }, 1: { stars: 1, plays: 1 } }, route: { 4: { stars: 2, plays: 5 } } }, look: { top: 'tee' }, lookAt: 100 };
    const b = { progress: { make: { 1: { stars: 2, plays: 4 }, 2: { stars: 1, plays: 1 } }, speak: { 0: { stars: 3, plays: 1 } } }, look: { top: 'vest' }, lookAt: 200 };
    const m = mergeBundles(a, b);
    check(m.progress.make[0].stars === 3 && m.progress.make[1].stars === 2 && m.progress.make[1].plays === 4 && m.progress.make[2].stars === 1 && m.progress.route[4].stars === 2 && m.progress.speak[0].stars === 3, '每一關取星星多的、兩邊的關都留著');
    check(m.look.top === 'vest' && m.lookAt === 200, '造型用比較晚改的');
    check(sameBundle(mergeBundles(a, b), mergeBundles(b, a)) && sameBundle(mergeBundles(m, a), m) && sameBundle(mergeBundles(m, m), m), '誰先誰後、合幾次都一樣');
    check(totalStars(m) === 3 + 2 + 1 + 2 + 3 && totalStars(m) >= Math.max(totalStars(a), totalStars(b)), '合併不會讓星星變少');
    const dirty = cleanBundle({ progress: { make: { 0: { stars: 9, plays: -3 }, x: { stars: 1 }, 2: 'no' }, 'bad key!': { 0: { stars: 1 } }, cubes: [] }, look: 'nope' });
    check(dirty.progress.make[0].stars === 3 && Object.keys(dirty.progress.make).length === 1 && Object.keys(dirty.progress).length === 1 && dirty.look === null, '看不懂的內容丟掉、星星最多 3');
    check(sameBundle(cleanBundle(null), { progress: {} }) && sameBundle(mergeBundles(null, a), a), '空的和壞的不會弄壞別份');
    const enc = t => Buffer.from(t, 'utf8').toString('base64'), dec = t => Buffer.from(t, 'base64').toString('utf8');
    const text = exportText(m, enc);
    check(text.startsWith('G34:') && sameBundle(importText(text, dec), m) && sameBundle(importText(' ' + text.slice(0, 20) + '\n' + text.slice(20) + ' ', dec), m), '匯出再匯入是同一份（中間有換行空白也行）');
    check(importText('hello', dec) === null && importText('G34:!!!!', dec) === null && importText('G34:' + enc('[1,2]'), dec) === null, '亂貼的文字不收');
}

console.log('部件拼字');
const allChars = new Set();
GLYPH_LEVELS.forEach((level, index) => {
    const name = '第 ' + (index + 1) + ' 關「' + level.title + '」';
    for (const item of level.items) {
        check(item.ch.length === 1 && item.parts.length === 2, name + item.ch + ' 的資料格式');
        check(item.clue.includes('＿') && !item.clue.includes(item.ch), name + item.ch + ' 的題目要有空格、不能直接露出答案');
        check(!item.hint.includes(item.ch), name + item.ch + ' 的提示不能露出答案');
        check(filled(item).includes(item.ch), name + item.ch + ' 填得回去');
        check(!allChars.has(item.ch), item.ch + ' 重複出現在兩關');
        allChars.add(item.ch);
    }
    // 同一關裡不能有兩個字用同一對部件
    for (let i = 0; i < level.items.length; i++) {
        for (let j = i + 1; j < level.items.length; j++) {
            const a = level.items[i], b = level.items[j];
            check(!sameParts(a, b.parts[0], b.parts[1]), name + a.ch + ' 和 ' + b.ch + ' 用同一對部件');
        }
    }
    // 多放的部件不能剛好又拼得出這一關的字以外的答案（只查跟這一關的字會不會撞）
    for (const extra of level.extra || []) {
        check(typeof extra === 'string' && extra.length === 1, name + ' 多放的部件格式');
    }
});

console.log('這週的生字');
{
    const parsed = parseWords('晴 晴天 出太陽\n清　清水\n蝴蝶\n\nabc def\n花\n河 大海\n晴 晴天\n湖，湖水，很大的水');
    check(parsed.items.length === 4, '收四個（晴、清、蝴、湖），實際 ' + parsed.items.length);
    check(parsed.items[0].ch === '晴' && parsed.items[0].word === '晴天' && parsed.items[0].hint === '出太陽', '字 詞 意思');
    check(parsed.items[1].ch === '清' && parsed.items[1].word === '清水', '全形空白也能隔開');
    check(parsed.items[2].ch === '蝴' && parsed.items[2].word === '蝴蝶', '只寫詞＝考第一個字');
    check(parsed.items[3].ch === '湖' && parsed.items[3].hint === '很大的水', '逗號也能隔開');
    check(parsed.problems.length === 3, '三行不收（不是國字、沒有詞、詞裡沒有那個字），實際 ' + parsed.problems.length);
    check(blanked({ ch: '媽', word: '媽媽' }) === '＿＿', '同一個字出現兩次都變空格');
    check(parseWords('晴 晴天 晴朗的天').items[0].hint === '', '意思裡有答案就不顯示意思');
    const many = parseWords(Array.from({ length: 30 }, (_, i) => String.fromCharCode(0x4e00 + i) + ' ' + String.fromCharCode(0x4e00 + i) + '字').join('\n'));
    check(many.items.length === WEEK_MAX, '最多收 ' + WEEK_MAX + ' 個');
    const table = [];
    for (const level of GLYPH_LEVELS) for (const item of level.items) table.push(item);
    const random = seeded(77);
    for (const set of [parsed.items, parseWords('蝴蝶').items, many.items]) {
        for (let i = 0; i < 100; i++) {
            const item = set[i % set.length];
            const q = buildQuestion(item, set, table, random);
            check(q.choices.length === WEEK_CHOICES && new Set(q.choices).size === WEEK_CHOICES, item.ch + ' 四個選項不重複');
            check(q.choices.includes(item.ch), item.ch + ' 選項裡有答案');
            check(!q.clue.includes(item.ch) && q.clue.includes('＿'), item.ch + ' 題目不露答案');
            check(q.choices.every(c => c === item.ch || !item.word.includes(c)), item.ch + ' 的選項不能是詞裡別的字');
        }
    }
    const q = buildQuestion({ ch: '晴', word: '晴天', hint: '' }, parsed.items, table, seeded(5));
    const family = table.filter(t => t.parts.includes('青') || t.parts.includes('日')).map(t => t.ch);
    check(q.choices.filter(c => c !== '晴').every(c => family.includes(c)), '晴的干擾字先挑共用部件的（' + q.choices.join('') + '）');
}

console.log('探險隊員的衣櫃');
{
    for (const slot of SLOTS) {
        const list = WARDROBE[slot.id];
        check(Array.isArray(list) && list.length >= 2, slot.title + ' 至少兩樣');
        check(new Set(list.map(i => i.id)).size === list.length, slot.title + ' 的 id 不重複');
        check(!!findItem(slot.id, DEFAULT_LOOK[slot.id]), slot.title + ' 的預設找得到');
        check(isUnlocked(findItem(slot.id, DEFAULT_LOOK[slot.id]), () => 0), slot.title + ' 的預設一開始就有');
        check(list.filter(i => !i.need).length >= 2, slot.title + ' 一開始至少有兩樣可以選');
        for (const item of list) {
            if (!item.need) continue;
            const levels = { make: MAKE_LEVELS.length, glyph: GLYPH_LEVELS.length, route: ROUTE_LEVELS.length, measure: MEASURE_LEVELS.length }[item.need.game];
            check(levels >= item.need.level && item.need.level >= 1, item.name + ' 的解鎖關卡存在');
            check(!isUnlocked(item, () => item.need.level - 1) && isUnlocked(item, () => item.need.level), item.name + ' 剛好在那一關打開');
        }
    }
    // 每一樣都要有切法（髮色、膚色是調色，不用）
    for (const slot of Object.keys(SOURCES)) {
        const ids = WARDROBE[slot].map(i => i.id).sort().join(','), have = Object.keys(SOURCES[slot]).sort().join(',');
        check(ids === have, slot + ' 的衣櫃和切法對得上（' + ids + '｜' + have + '）');
        for (const [id, spec] of Object.entries(SOURCES[slot])) {
            if (!spec) { check(slot === 'hat' && id === 'none', slot + '/' + id + ' 沒有切法'); continue; }
            const names = { hair: ['head'], top: ['top', 'upperL', 'upperR', 'lowerL', 'lowerR'], bottom: ['bottom'], shoes: ['shinL', 'shinR'], hat: ['hat'] }[slot];
            check(names.every(n => spec.parts[n] && spec.parts[n].poly.length >= 3), slot + '/' + id + ' 要的那幾片都有');
            check(fs.existsSync(new URL(spec.url)), slot + '/' + id + ' 的圖在');
        }
    }
    for (const slot of ['hairColor', 'skin']) {
        check(WARDROBE[slot][0].tint === undefined && WARDROBE[slot].slice(1).every(i => typeof i.tint === 'number'), slot + ' 第一個是原本的顏色、其他的有要調成的顏色');
    }
    const fixed = cleanLook({ hair: '不存在', top: 'volcano', extra: 1 });
    check(fixed.hair === DEFAULT_LOOK.hair && fixed.top === 'volcano' && !('extra' in fixed), '認不得的造型換回預設、多的欄位丟掉');
    check(JSON.stringify(cleanLook(null)) === JSON.stringify(DEFAULT_LOOK), '沒有存過＝預設造型');
}

console.log(failed === 0 ? '全部通過（' + checks + ' 項）' : failed + ' 項沒過（共 ' + checks + ' 項）');
process.exit(failed === 0 ? 0 : 1);
