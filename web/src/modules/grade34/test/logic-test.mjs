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
import { FINDS, FIND_LIMITS, ISLANDS, findFor, ownedFinds, nextFind, factVisible, quizFinds, progressLine, diary } from '../finds.js';
import { STORIES, STORY_LIMIT, revealPoints, revealed, justRevealed, storyDone } from '../story.js';
import { LETTERS, PLANT } from '../letters.js';
import { dayKey, pickTasks, POOL, hash, bottleIndex } from '../today.js';
import { clampSpot, scaleAt, freeSpot, depthOrder, nearSide } from '../campmodel.js';
import { GAMES_COUNT } from './gamecount.mjs';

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

console.log('發現（每一關帶回來的東西）');
{
    const len = t => Array.from(t).length;
    const ids = new Set();
    for (const f of FINDS) {
        check(!ids.has(f.id), f.id + ' 重複了');
        ids.add(f.id);
        check(len(f.name) >= 1 && len(f.name) <= FIND_LIMITS.name, f.id + ' 名字太長：' + f.name);
        check(len(f.fact) >= 8 && len(f.fact) <= FIND_LIMITS.fact, f.id + ' 事實太長（' + len(f.fact) + '）：' + f.fact);
        check(len(f.ask) >= 4 && len(f.ask) <= FIND_LIMITS.ask, f.id + ' 給大人問的話太長（' + len(f.ask) + '）');
        check(f.kind === 'wear' ? !!f.wear && !f.icon : !!f.icon && !f.wear, f.id + ' 擺設要有圖、衣服要寫是哪一件');
        if (f.quiz) check(f.quiz.choices.length === 3 && new Set(f.quiz.choices).size === 3 && f.quiz.a >= 0 && f.quiz.a < 3 && len(f.quiz.q) <= 24, f.id + ' 的考考你有三個不重複的選項');
    }
    for (const game of ISLANDS) check(FINDS.filter(f => f.game === game).length === GAMES_COUNT[game], game + ' 每一關剛好一筆發現（' + GAMES_COUNT[game] + ' 關）');
    check(ISLANDS.length === Object.keys(GAMES_COUNT).length, '每座島都有發現');
    // 衣服那幾筆跟衣櫃的解鎖條件對得上
    let wears = 0;
    for (const slot of SLOTS) for (const item of WARDROBE[slot.id]) {
        if (!item.need) continue;
        wears++;
        const f = findFor(item.need.game, item.need.level - 1);
        check(!!f && f.kind === 'wear' && f.wear.slot === slot.id && f.wear.id === item.id && f.name === item.name, '衣櫃的 ' + item.name + ' 在發現裡是同一關、同一件');
    }
    check(FINDS.filter(f => f.kind === 'wear').length === wears, '發現裡的衣服都是衣櫃裡要解鎖的那幾件');
    const got = { 'make:0': 2, 'make:1': 1, 'glyph:0': 3 }, stars = (g, l) => got[g + ':' + l] || 0;
    check(ownedFinds(stars).map(f => f.id).join() === 'make-1,make-2,glyph-1', '拿到哪些直接從星星算');
    check(nextFind('make', stars).id === 'make-3' && nextFind('glyph', stars).id === 'glyph-2' && nextFind('cubes', stars).id === 'cubes-1', '下一個是還沒過的第一關');
    check(nextFind('make', () => 3) === null, '都拿到了就沒有下一個');
    check(!factVisible(FINDS[0], false) === !FINDS[0].checked && factVisible(FINDS[0], true), '沒看過的事實只有草稿模式看得到');
    check(quizFinds(stars, true).every(f => f.quiz && stars(f.game, f.level - 1) > 0), '考考你只考拿到的');
    check(progressLine({ first: true, before: 0, stars: 2 }) === '第一次過這關！', '第一次過');
    check(progressLine({ first: false, before: 2, stars: 3 }) === '上次 ★★ → 這次 ★★★', '比上次多星星才講');
    check(progressLine({ first: false, before: 3, stars: 1 }) === '' && progressLine({ first: false, before: 2, stars: 2 }) === '' && progressLine(null) === '', '退步、一樣都不講');
    const d = diary(stars, (g, l) => ({ 'make:0': 500, 'make:1': 0, 'glyph:0': 900 })[g + ':' + l] || 0);
    check(d.dated.map(e => e.find.id).join() === 'glyph-1,make-1' && d.old.map(e => e.find.id).join() === 'make-2', '日記照時間排，不知道時間的收在最後');
}

console.log('島的故事');
for (const game of ISLANDS) {
    const story = STORIES[game], n = GAMES_COUNT[game];
    check(!!story && story.lines.length === 4 && story.lines.every(l => Array.from(l).length <= STORY_LIMIT), game + ' 的故事四段、每段 ' + STORY_LIMIT + ' 字內');
    check(!!story.who && !!story.who.name && !!story.who.icon && !!story.who.hello, game + ' 有揭曉的島民');
    const pts = revealPoints(n);
    check(pts.length === 4 && pts.every((p, i) => p >= 1 && p <= n && (i === 0 || p > pts[i - 1])) && pts[3] === n, game + ' 的揭露點遞增、最後一段是全部過關：' + pts.join());
    check(revealed(n, 0) === 0 && revealed(n, n) === 4 && storyDone(n, n) && !storyDone(n, n - 1), game + ' 沒過不揭、全過揭完');
    check(justRevealed(n, pts[0] - 1, pts[0]) && !justRevealed(n, pts[0], pts[0]), game + ' 剛好跨過揭露點才算');
}

console.log('每天的事');
{
    const full = { next: { game: 'make', level0: 3, title: '乘法登場', gameTitle: '數字火山' }, again: { game: 'route', level0: 1, title: '轉個彎', stars: 2 }, visitor: { game: 'scale', name: '松鼠老闆' }, speak: { level0: 0, en: 'Hi!' }, quizId: 'make-1', hasWords: true, plant: true, bottle: true };
    check(dayKey(new Date(2026, 11, 4)) === '2026-12-04', '日期的鑰匙是當地的 YYYY-MM-DD');
    const seen = {};
    for (let i = 0; i < 60; i++) {
        const day = dayKey(new Date(2026, 11, 1 + i));
        const tasks = pickTasks(day, full);
        check(tasks.length === 3 && new Set(tasks.map(t => t.kind)).size === 3, day + ' 挑三件不重複');
        check(JSON.stringify(tasks) === JSON.stringify(pickTasks(day, full)), day + ' 同一天挑出來的一樣');
        check(tasks.map(t => t.group).sort().join() === 'camp,go,think', day + ' 三類各一件');
        for (const t of tasks) seen[t.kind] = 1;
    }
    check(POOL.every(t => seen[t.kind]), '連續 60 天每一種都出現過：' + Object.keys(seen).join());
    const thin = { next: full.next, bottle: true };
    const few = pickTasks('2026-12-24', thin);
    check(few.length === 2 && few.every(t => t.kind === 'next' || t.kind === 'bottle'), '只挑現在能做的');
    check(pickTasks('2026-12-24', { hasWords: true, plant: true, bottle: true }).length === 3, '某一類沒有就從別類補');
    check(pickTasks('2026-12-24', {}).length === 0, '什麼都不能做就沒有');
    check(bottleIndex(3, undefined) === 3 && bottleIndex(4, '3') === 3, '瓶中信同一天再打開是同一封');
    check(hash('a') === hash('a') && hash('a') !== hash('b'), '雜湊是固定的');
    check(LETTERS.length >= 10 && LETTERS.every(l => l.choices.length === 3 && new Set(l.choices).size === 3 && Array.from(l.text).length <= 45 && Array.from(l.fact).length <= 40) && new Set(LETTERS.map(l => l.id)).size === LETTERS.length, '瓶中信：三個選項、字數夠短、id 不重複');
    check(PLANT.length === 6 && PLANT.every(p => p.icon && p.name && Array.from(p.fact).length <= 40), '盆栽六階，每階一句');
    // 這支檔不可以去讀「昨天有沒有來」
    const src = fs.readFileSync(new URL('../today.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    check(!/streak|yesterday|連續/.test(src), 'today.js 裡沒有連續天數這種東西');
}

console.log('營地的位置');
{
    const random = seeded(77);
    for (let i = 0; i < 200; i++) {
        const s = clampSpot(random() * 4 - 2, random() * 4 - 2);
        if (!(s.u >= 0 && s.u <= 1 && s.v >= 0 && s.v <= 1)) { check(false, 'clampSpot 跑出框'); break; }
    }
    check(clampSpot(NaN, undefined).u === 0, '壞掉的數字當成 0');
    check(scaleAt(0) === 1 && scaleAt(1) < scaleAt(0.5) && scaleAt(1) > 0.6, '越後面越小，但不會小到點不到');
    const placed = [];
    let ok = true;
    for (let i = 0; i < 12; i++) {
        const s = freeSpot(placed);
        if (placed.some(p => Math.hypot(p.u - s.u, (p.v - s.v) * 0.5) < 0.1)) ok = false;
        if (!(s.u >= 0 && s.u <= 1 && s.v >= 0 && s.v <= 1)) ok = false;
        placed.push(s);
    }
    check(ok, '地上有十幾件時，新的空位不會疊在別件身上');
    const crowded = [];
    for (let i = 0; i < 400; i++) crowded.push({ u: (i % 25) / 24, v: Math.floor(i / 25) / 15 });
    const squeezed = freeSpot(crowded);
    check(squeezed.u >= 0 && squeezed.u <= 1 && squeezed.v >= 0 && squeezed.v <= 1, '真的沒位子也給得出一個框裡的位置');
    const order = depthOrder([{ id: 'a', v: 0.1 }, { id: 'c', v: 0.9 }, { id: 'b', v: 0.9 }, { id: 'd', v: 0.5 }]);
    check(order.map(o => o.id).join() === 'b,c,d,a', '遠的先畫，一樣遠照 id');
    check(nearSide({ u: 0.1 }, { u: 0.5, v: 0.3 }).u < 0.5 && nearSide({ u: 0.9 }, { u: 0.5, v: 0.3 }).u > 0.5, '走到離她比較近的那一側');
}

console.log('存檔第二版（營地、圖鑑、每天的事）');
{
    const v1 = { v: 1, progress: { make: { 0: { stars: 3, plays: 2 } } }, look: null, lookAt: 0 };
    const up = cleanBundle(v1);
    check(up.v === 2 && up.progress.make[0].at === 0 && Object.keys(up.world.camp).length === 0 && up.world.seen.length === 0 && Object.keys(up.world.days).length === 0, '第一版的檔洗成第二版：world 是空的、at 是 0');
    const random = seeded(4242);
    const pick = list => list[Math.floor(random() * list.length)];
    const games = ['make', 'glyph', 'route'], ids = ['make-1', 'make-3', 'glyph-1', 'route-1', 'route-5'], days = ['2026-12-01', '2026-12-20', '2026-12-24', '2027-01-15', '2027-02-20'], kinds = ['next', 'bottle', 'quizme', 'care'];
    const make = () => {
        const b = { v: 2, progress: {}, look: random() < 0.5 ? { top: pick(['tee', 'vest']) } : null, lookAt: Math.floor(random() * 4) * 100, world: { camp: {}, seen: [], days: {}, queue: {} } };
        for (let i = 0; i < 5; i++) { const g = pick(games); (b.progress[g] = b.progress[g] || {})[Math.floor(random() * 4)] = { stars: 1 + Math.floor(random() * 3), plays: 1 + Math.floor(random() * 5), at: pick([0, 1000, 2000, 3000]) }; }
        for (let i = 0; i < 3; i++) b.world.camp[pick(ids)] = random() < 0.25 ? { bag: 1, at: pick([10, 20, 30]) } : { u: Math.round(random() * 10) / 10, v: Math.round(random() * 10) / 10, at: pick([10, 20, 30]) };
        for (let i = 0; i < 3; i++) b.world.seen.push(pick(ids));
        for (let i = 0; i < 3; i++) { const d = pick(days); (b.world.days[d] = b.world.days[d] || {})[pick(kinds)] = pick(['', '1', '2', 'make:3']); }
        if (random() < 0.7) b.world.queue.bottle = Math.floor(random() * 9);
        if (random() < 0.4) b.world.queue.care_plant = Math.floor(random() * 5);
        return b;
    };
    let commute = true, assoc = true, idem = true, stable = true, earliest = true;
    for (let i = 0; i < 200; i++) {
        const a = make(), b = make(), c = make();
        const ab = mergeBundles(a, b);
        if (!sameBundle(ab, mergeBundles(b, a))) commute = false;
        if (!sameBundle(mergeBundles(ab, c), mergeBundles(a, mergeBundles(b, c)))) assoc = false;
        if (!sameBundle(mergeBundles(ab, ab), ab) || !sameBundle(mergeBundles(ab, a), ab)) idem = false;
        if (JSON.stringify(cleanBundle(ab)) !== JSON.stringify(cleanBundle(JSON.parse(JSON.stringify(ab))))) stable = false;
        for (const g of Object.keys(a.progress)) for (const l of Object.keys(a.progress[g])) {
            const x = a.progress[g][l].at, y = b.progress[g] && b.progress[g][l] ? b.progress[g][l].at : 0, m = ab.progress[g][l].at;
            if (m !== (x && y ? Math.min(x, y) : x || y)) earliest = false;
        }
    }
    check(commute, '兩份誰先誰後結果一樣（200 組）');
    check(assoc, '三份怎麼分組結果一樣（200 組）');
    check(idem, '合幾次都一樣（200 組）');
    check(stable, '洗過的再洗一次不變');
    check(earliest, '第一次過關的時間取最早的、0 當成不知道');
    const tie = mergeBundles({ world: { camp: { 'make-1': { u: 0.2, v: 0.2, at: 50 } } } }, { world: { camp: { 'make-1': { u: 0.8, v: 0.1, at: 50 } } } });
    const tie2 = mergeBundles({ world: { camp: { 'make-1': { u: 0.8, v: 0.1, at: 50 } } } }, { world: { camp: { 'make-1': { u: 0.2, v: 0.2, at: 50 } } } });
    check(JSON.stringify(tie.world.camp) === JSON.stringify(tie2.world.camp), '同一件、時間一樣、位置不一樣：結果跟順序無關');
    const later = mergeBundles({ world: { camp: { 'make-1': { u: 0.2, v: 0.2, at: 50 } } } }, { world: { camp: { 'make-1': { bag: 1, at: 60 } } } });
    check(later.world.camp['make-1'].bag === 1, '同一件用比較晚搬的那一次');
    const old = mergeBundles({ world: { days: { '2026-11-01': { bottle: '0' }, '2026-12-20': { next: 'a' } } } }, { world: { days: { '2026-12-24': { next: 'b' }, '2026-12-20': { next: 'b', care: '1' } } } });
    check(!('2026-11-01' in old.world.days) && old.world.days['2026-12-20'].next === 'a' && old.world.days['2026-12-20'].care === '1' && old.world.days['2026-12-24'].next === 'b', '每天的事取聯集、同一件留字典序小的、太舊的丟掉');
    check(mergeBundles({ world: { queue: { bottle: 3 } } }, { world: { queue: { bottle: 5 } } }).world.queue.bottle === 5, '排隊的進度取大的');
    const dirty = cleanBundle({ world: { camp: { 'BAD ID': { u: 1, v: 1 }, 'make-1': { u: 9, v: -3, at: 'x' }, 'make-2': 'no' }, seen: ['make-1', 'make-1', 7, 'bad id'], days: { nope: { a: 1 }, '2026-12-24': { 'bad kind!': 1, next: 5 } }, queue: { bottle: -4, care_plant: 99999, 'bad!': 3 } } });
    check(Object.keys(dirty.world.camp).join() === 'make-1' && dirty.world.camp['make-1'].u === 1 && dirty.world.camp['make-1'].v === 0 && dirty.world.camp['make-1'].at === 0, '營地：認不得的丟掉、位置夾在 0～1');
    check(dirty.world.seen.join() === 'make-1' && Object.keys(dirty.world.days).join() === '2026-12-24' && dirty.world.days['2026-12-24'].next === '5' && Object.keys(dirty.world.days['2026-12-24']).length === 1, '看過的不重複、每天的事只留看得懂的');
    check(!('bottle' in dirty.world.queue) && dirty.world.queue.care_plant === 9999 && Object.keys(dirty.world.queue).length === 1, '排隊的進度夾在範圍裡');
}

console.log(failed === 0 ? '全部通過（' + checks + ' 項）' : failed + ' 項沒過（共 ' + checks + ' 項）');
process.exit(failed === 0 ? 0 : 1);
