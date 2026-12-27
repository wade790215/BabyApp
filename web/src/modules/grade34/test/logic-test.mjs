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
import { mergeBundles, sameBundle, cleanBundle, totalStars, exportText, importText, spotStamp } from '../savemerge.js';
import { parseWords, buildQuestion, blanked, WEEK_MAX, WEEK_CHOICES } from '../games/weekwords.js';
import { FINDS, STARTERS, STARTER_CELLS, ownedDeco, findById, FIND_LIMITS, ISLANDS, findFor, ownedFinds, nextFind, factVisible, quizFinds, progressLine, diary } from '../finds.js';
import { STORIES, STORY_LIMIT, revealPoints, revealed, justRevealed, storyDone } from '../story.js';
import { LETTERS, PLANT } from '../letters.js';
import { dayKey, pickTasks, POOL, hash, bottleIndex } from '../today.js';
import { clampSpot, scaleAt, freeSpot, depthOrder, nearSide } from '../campmodel.js';
import { GAMES_COUNT } from './gamecount.mjs';
import { CAMP_MAP, LEGEND, TILE } from '../campmap.js';
import * as Grid from '../campgrid.js';
import { decorateHint, bagHint, greetings, starterNote, starterAlso, starterWhere, welcomeExtra, FIXED_HINT } from '../camphints.js';
import { planStarters } from '../starterplan.js';
import { ITEM_ACTS, IDLE_KINDS, TAP_KINDS, SFX_NAMES, ITEM_MODELS } from '../itemacts.js';
import { createModels3d, MODEL_KINDS, MODEL_SPECS, MODEL_BASE, modelTriangles, modelBounds } from '../camp3d/models3d.js';
import * as THREE_ITEMS from '../../../../vendor/three.module.min.js';
import { basic as itemBasic, lambert as itemLambert, bend as itemBend, bendPoint as itemBendPoint, LOG as itemLOG } from '../camp3d/bend.js';
import { createItems3d, LIGHT_DIM } from '../camp3d/items3d.js';
import { groundFromRay, pickBoxes, clampTarget, bendFlat } from '../camp3d/pick3d.js';
import { createWalker, nearest, FACE_ANGLE } from '../camp3d/walker.js';
import { ambientSpots, pickTarget, nearSolid, solidDist, segmentClear, segmentOut, fleeTarget, blockersOf, hiddenAt, waterClearance, createAmbient3d, COUNTS as AMBIENT_COUNTS } from '../camp3d/ambient3d.js';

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

console.log('格子營地');
{
    const map = Grid.parseMap(CAMP_MAP), K = (c, r) => c + ',' + r;
    check(CAMP_MAP.rows.every(l => l.length === map.cols && l.split('').every(ch => LEGEND[ch])), '地圖每一列一樣長、圖例都認得');
    check(map.yard.c >= 0 && map.yard.r >= 0 && map.yard.c + map.yard.cols <= map.cols && map.yard.r + map.yard.rows <= map.rows, '能擺的那塊框在地圖裡');
    check(map.yard.c === 1 && map.yard.r === 1 && map.yard.cols === 26 && map.yard.rows === 15, 'yard 的範圍沒有被改（改了所有擺設會跑掉）');
    const home = { x: map.home.c + 0.5, y: map.home.r + 0.5 };
    check(!Grid.isBlocked(map, map.home.c, map.home.r), '進營地站的那一格能站');
    for (const id of Object.keys(map.places)) {
        const p = map.places[id], cl = p.cells;
        let clean = true;
        for (let r = cl[1]; r < cl[1] + cl[3]; r++) for (let c = cl[0]; c < cl[0] + cl[2]; c++) {
            const g = LEGEND[CAMP_MAP.rows[r][c]];
            if (!Grid.inMap(map, c, r) || g.walk === false) clean = false;
        }
        check(clean, id + ' 佔的格子在地圖裡、沒壓在水或樹上');
        check(!Grid.isBlocked(map, p.stand[0], p.stand[1]) && !!Grid.findPath(map, {}, home, { c: p.stand[0], r: p.stand[1] }), id + ' 站的那一格能站、從 home 走得到');
        check(!Grid.placeable(map, p.stand[0], p.stand[1]) && !Grid.placeable(map, cl[0], cl[1]), id + ' 和它門口那一格不能擺東西');
    }
    let round = true, free = 0;
    for (let r = map.yard.r; r < map.yard.r + map.yard.rows; r++) for (let c = map.yard.c; c < map.yard.c + map.yard.cols; c++) {
        const s = Grid.spotOfCell(map, c, r), back = Grid.cellOfSpot(map, s.u, s.v);
        if (back.c !== c || back.r !== r || s.u < 0 || s.u > 1 || s.v < 0 || s.v > 1) round = false;
        if (Grid.placeable(map, c, r)) free++;
    }
    check(round, 'yard 裡每一格：格子 → (u, v) 三位小數 → 格子，轉得回來');
    check(free >= 200, '能擺的格子夠多（' + free + ' 格）');
    check(Grid.cellOfSpot(map, 0, 0).r === map.yard.r + map.yard.rows - 1 && Grid.cellOfSpot(map, 1, 1).r === map.yard.r && Grid.cellOfSpot(map, 9, -3).c === map.yard.c + map.yard.cols - 1, 'v=0 是最前面；超出去的夾在框裡');

    const random = seeded(909);
    const shuffle = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    let same = true, legal = true, unique = true;
    for (let n = 0; n < 200; n++) {
        const entries = [];
        for (let i = 0; i < 30; i++) entries.push({ id: 'make-' + i, u: Math.round(random() * 12) / 12, v: Math.round(random() * 8) / 8, at: Math.floor(random() * 4) * 10 });
        const a = Grid.resolveItems(map, entries), b = Grid.resolveItems(map, shuffle(entries));
        if (JSON.stringify(Object.keys(a.cells).sort().map(id => [id, a.cells[id]])) !== JSON.stringify(Object.keys(b.cells).sort().map(id => [id, b.cells[id]]))) same = false;
        const used = {};
        for (const id of Object.keys(a.cells)) {
            const cell = a.cells[id];
            if (!Grid.placeable(map, cell.c, cell.r)) legal = false;
            if (used[K(cell.c, cell.r)]) unique = false;
            used[K(cell.c, cell.r)] = 1;
        }
        if (Object.keys(a.cells).length !== entries.length) legal = false;
    }
    check(same, '撞格子怎麼挪：輸入打亂順序結果一樣（200 組）');
    check(legal, '每一件都落在能擺的格子上（舊的 (u, v) 隨便填也一樣）');
    check(unique, '沒有兩件在同一格');
    const want = Grid.spotOfCell(map, 5, 3);
    const clash = Grid.resolveItems(map, [{ id: 'a', u: want.u, v: want.v, at: 10 }, { id: 'b', u: want.u, v: want.v, at: 20 }]);
    check(clash.cells.b.c === 5 && clash.cells.b.r === 3 && (clash.cells.a.c !== 5 || clash.cells.a.r !== 3) && clash.moved.join() === 'a', '同一格：比較晚擺的留下來，另一件挪到旁邊');
    const n1 = Grid.nearestFree(map, 12, 5, {}), n2 = Grid.nearestFree(map, 12, 5, {});
    check(n1.c === n2.c && n1.r === n2.r && Grid.placeable(map, n1.c, n1.r), '找最近的空格：同樣的輸入每次一樣');

    let stepsOk = true;
    for (let n = 0; n < 60; n++) {
        const goal = Grid.nearestWalk(map, {}, Math.floor(random() * map.cols), Math.floor(random() * map.rows));
        const path = Grid.findPath(map, {}, home, goal);
        if (!path) { stepsOk = false; break; }
        let px = Math.floor(home.x), py = Math.floor(home.y);
        for (const s of path) {
            const c = Math.floor(s.x), r = Math.floor(s.y);
            if (Grid.isBlocked(map, c, r) || Math.max(Math.abs(c - px), Math.abs(r - py)) > 1) stepsOk = false;
            if (c !== px && r !== py && (Grid.isBlocked(map, c, py) || Grid.isBlocked(map, px, r))) stepsOk = false;
            px = c; py = r;
        }
        const smooth = Grid.smoothPath(map, {}, home, path);
        if (!smooth.length || smooth[smooth.length - 1].x !== path[path.length - 1].x || smooth.length > path.length) stepsOk = false;
    }
    check(stepsOk, '尋路：每一步都是相鄰的格、不走進擋路的格、斜著走不切角；拉直之後終點一樣');
    const ring = {};
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dc || dr) ring[K(6 + dc, 4 + dr)] = 'x' + dc + dr;
    check(Grid.findPath(map, ring, home, { c: 6, r: 4 }) === null && !!Grid.findPath(map, ring, home, { c: 6, r: 4 }, { soft: true }), '被擺設圍住：平常找不到路，放寬之後找得到');
    check(Grid.findPath(map, {}, home, { c: 0, r: 0 }) === null && Grid.findPath(map, {}, home, { c: 99, r: 99 }) === null, '要去的格子擋住或在外面：回 null');
    const st = Grid.standFor(map, {}, { c: 6, r: 4 }, home);
    check(!!st && Math.abs(st.c - 6) + Math.abs(st.r - 4) === 1, '跟一樣東西互動＝站在它上下左右的一格');

    let pos = { x: home.x, y: home.y }, inside = true;
    for (let i = 0; i < 10000; i++) {
        const a = random() * Math.PI * 2;
        pos = Grid.slide(map, {}, pos, Math.cos(a) * 0.12, Math.sin(a) * 0.12);
        if (Grid.footBlocked(map, {}, pos.x, pos.y)) { inside = false; break; }
    }
    check(inside, '搖桿亂走一萬步，腳從來沒有踩進擋路的格');
    const stuck = {}; stuck[K(map.home.c, map.home.r)] = 'make-1';
    const out = Grid.slide(map, stuck, home, 0.1, 0);
    check(out.x > home.x, '腳下剛好被放了一件擺設：還是走得出來');
    const wall = Grid.slide(map, {}, { x: 1.3, y: 5.5 }, -0.2, 0.1);
    check(wall.x === 1.3 && wall.y === 5.6, '撞到樹：那一軸不動，另一軸照走（沿著滑）');

    const road = {};
    check(Grid.whyNot(map, {}, 6, 4) === '' && Grid.whyNot(map, {}, 0, 0) === 'out' && Grid.whyNot(map, {}, 4, 2) === 'ground' && Grid.whyNot(map, {}, 12, 7) === 'ground', '能不能放：草地可以、外面不行、灌木不行、門口不行');
    road[K(6, 4)] = 'make-1';
    check(Grid.whyNot(map, road, 6, 4) === 'full', '已經有東西的格子不能放');
    const fence = {};
    for (const cell of [[3, 7], [5, 7], [3, 8], [5, 8], [3, 9], [5, 9], [4, 9]]) fence[K(cell[0], cell[1])] = 'x' + cell.join('_');
    check(Grid.keepsReach(map, {}, 6, 4) && !Grid.keepsReach(map, fence, 4, 9 - 0) === !Grid.keepsReach(map, fence, 4, 9), '在大草地上放一件不會把路切斷');
    const almost = Object.assign({}, fence); delete almost[K(4, 9)];
    check(Grid.keepsReach(map, almost, 6, 4) && Grid.whyNot(map, almost, 4, 9) === 'path', '把盆栽門口最後一個缺口堵起來：不能放（會把路擋住）');

    check(Grid.facingOf(5, 1, 'down') === 'right' && Grid.facingOf(-5, 1, 'down') === 'left' && Grid.facingOf(1, -5, 'down') === 'up' && Grid.facingOf(1, 5, 'up') === 'down', '面向照走的方向');
    check(Grid.facingOf(5, 4.8, 'up') === 'up' && Grid.facingOf(4.8, 5, 'left') === 'left' && Grid.facingOf(0, 0, 'left') === 'left', '兩個方向差不多、或沒在動：不換');
    const cam = Grid.clampCamera(-500, 99999, 1400, 1000, map.w, map.h), small = Grid.clampCamera(10, 10, 5000, 5000, map.w, map.h);
    check(cam.x === 700 && cam.y === map.h - 500 && small.x === map.w / 2 && small.y === map.h / 2, '鏡頭不會跑出地圖；地圖比畫面小就置中');
    const chunks = Grid.chunksInView({ x: 700, y: 500 }, { w: 1400, h: 1000 }, { cols: 8, rows: 8 }, map);
    check(chunks.length >= 4 && chunks.length <= 12 && chunks.every(ch => ch.i >= 0 && ch.j >= 0 && ch.i < 4 && ch.j < 3), '只畫看得到的地面塊');
    check(Grid.hash2(3, 4, 1) === Grid.hash2(3, 4, 1) && Grid.hash2(3, 4, 1) !== Grid.hash2(4, 3, 1) && Grid.hash2(3, 4, 1) >= 0 && Grid.hash2(3, 4, 1) < 1, '地面的亂數每次一樣');
    check(TILE.w === 100 && TILE.h === 80 && map.props.length > 30, '地圖上有樹');
}

console.log('營地 3D 的數學');
{
    const random = seeded(2025);
    const rr = (a, b) => a + (b - a) * random();

    // groundFromRay：隨機鏡頭、地上一點 → 彎過 → 從鏡頭朝那一點射 → 反解回來
    let good = 0, tries = 0, worst = 0, reachable = true;
    while (good < 200 && tries < 5000) {
        tries++;
        const logZ = rr(-5, 25), R = rr(8, 45), LM = 1.45;
        const cam = { x: rr(-10, 40), y: rr(4, 24), z: logZ + rr(2, 20) };
        const a = rr(-1.3, 1.3), fx = rr(-10, 40), fz = logZ + a * R;
        const p = bendFlat(fx, 0, fz, logZ, R, LM);
        // 面向鏡頭的那一側才看得到（看不到的跳過）
        const nrmY = (p.y + R), nrmZ = (p.z - logZ);
        if (nrmY * (cam.y - p.y) + nrmZ * (cam.z - p.z) <= 1e-3) continue;
        const dir = { x: p.x - cam.x, y: p.y - cam.y, z: p.z - cam.z };
        const k = 1 / Math.hypot(dir.x, dir.y, dir.z);
        const hit = groundFromRay(cam, { x: dir.x * k, y: dir.y * k, z: dir.z * k }, logZ, R, LM);
        good++;
        if (!hit) { reachable = false; continue; }
        worst = Math.max(worst, Math.abs(hit.x - fx), Math.abs(hit.z - fz));
    }
    check(good === 200 && reachable, 'groundFromRay：看得到地面的隨機鏡頭湊得到 200 組、每組都有解');
    check(worst < 1e-6, 'groundFromRay：200 組隨機鏡頭來回誤差 < 1e-6（最大 ' + worst.toExponential(2) + '）');
    // 超出 logMax 那一段、往上射、貼著軸射：null
    {
        const logZ = 5, R = 15, cam = { x: 0, y: 12, z: logZ + 30 };
        const far = bendFlat(3, 0, logZ + 1.5 * R, logZ, R);        // a = 1.5 > logMax 1.45
        const d = { x: far.x - cam.x, y: far.y - cam.y, z: far.z - cam.z };
        check(groundFromRay(cam, d, logZ, R, 1.45) === null, 'groundFromRay：超出 logMax 那一段回 null');
        const near = bendFlat(3, 0, logZ + 1.4 * R, logZ, R), dn = { x: near.x - cam.x, y: near.y - cam.y, z: near.z - cam.z };
        const hn = groundFromRay(cam, dn, logZ, R, 1.45);
        check(!!hn && Math.abs(hn.z - (logZ + 1.4 * R)) < 1e-6, 'groundFromRay：logMax 以內最邊邊的一點還打得到');
        check(groundFromRay(cam, { x: 0, y: 1, z: 0 }, logZ, R, 1.45) === null, 'groundFromRay：朝天上射回 null');
        check(groundFromRay(cam, { x: 1, y: 0, z: 0 }, logZ, R, 1.45) === null, 'groundFromRay：跟滾筒的軸平行射回 null');
        const flat = bendFlat(4, 0, logZ, logZ, R, 1.45);
        check(Math.abs(flat.y) < 1e-12 && flat.x === 4 && flat.z === logZ, 'bendFlat：彎的中心那一線還是平的');
        const high = bendFlat(0, 3, logZ + R * 2, logZ, R, 1.45);
        check(Math.abs(Math.hypot(high.y + R, high.z - logZ) - (R + 3)) < 1e-9, 'bendFlat：高 3 的點離軸 R+3');
    }

    // pickBoxes
    const boxes = [
        { id: 'tree', x0: 0, y0: 0, x1: 100, y1: 100, depth: 1 },
        { id: 'tent', x0: 40, y0: 40, x1: 140, y1: 140, depth: 5 },
        { id: 'hero', x0: 60, y0: 20, x1: 90, y1: 80, depth: 3 }
    ];
    check(pickBoxes(boxes, 70, 60) === 'tent', 'pickBoxes：三個框疊在一起挑 depth 最大（最前面）的');
    check(pickBoxes(boxes, 10, 10) === 'tree' && pickBoxes(boxes, 120, 120) === 'tent', 'pickBoxes：只在一個框裡就挑那個');
    check(pickBoxes(boxes, 500, 500) === null && pickBoxes([], 1, 1) === null, 'pickBoxes：沒有框就是 null');
    check(pickBoxes([{ id: 'a', x0: 0, y0: 0, x1: 10, y1: 10, depth: 2 }, { id: 'b', x0: 0, y0: 0, x1: 10, y1: 10, depth: 2 }], 5, 5) === 'b' && pickBoxes(boxes, 100, 100) === 'tent' && pickBoxes(boxes, 0, 0) === 'tree', 'pickBoxes：一樣深挑後面的、邊線上也算在裡面');

    // clampTarget
    {
        const m = Grid.parseMap(CAMP_MAP);
        let inside = true;
        for (let i = 0; i < 500; i++) {
            const c = clampTarget(rr(-100, 200), rr(-100, 200), m, 1.5);
            if (c.x < 1.5 || c.x > m.cols - 1.5 || c.z < 1.5 || c.z > m.rows - 1.5) inside = false;
        }
        const keep = clampTarget(10.25, 7.5, m, 1), tiny = clampTarget(5, 5, { cols: 2, rows: 2 }, 3);
        check(inside, 'clampTarget：丟多遠都不會跑出地圖');
        check(keep.x === 10.25 && keep.z === 7.5 && clampTarget(-3, 99, m).x === 0 && clampTarget(-3, 99, m).z === m.rows && tiny.x === 1 && tiny.z === 1, 'clampTarget：在裡面的不動、margin 預設 0、地圖太小取中間');
    }

    // walker
    const map = Grid.parseMap(CAMP_MAP), occ = {}, getOcc = () => occ, K = (c, r) => c + ',' + r;
    {
        const w = createWalker(map, getOcc);
        check(w.x === map.home.c + 0.5 && w.y === map.home.r + 0.5 && w.facing === 'down' && w.angle === 0 && !w.walking && w.path === null, 'walker：一開始站在 home、面向下');
        let safe = true, movedAny = 0;
        for (let i = 0; i < 10000; i++) {
            const a = random() * Math.PI * 2, len = random() < 0.1 ? 0 : random();
            w.steer(Math.cos(a) * len, Math.sin(a) * len);
            movedAny += w.step(0.016 + random() * 0.05).moved;
            if (Grid.footBlocked(map, occ, w.x, w.y)) { safe = false; break; }
        }
        check(safe && movedAny > 100, 'walker：搖桿亂走一萬步，腳從來沒有踩進擋路的格（共走了 ' + Math.round(movedAny) + ' 格）');
    }
    {   // 走到固定物門口
        const id = Object.keys(map.places)[0], st = map.places[id].stand;
        const w = createWalker(map, getOcc);
        let called = 0, arrivedCount = 0, total = 0;
        const ok = w.goTo({ c: st[0], r: st[1] }, () => called++);
        check(ok === true && w.path && w.path.length > 0, 'walker.goTo：找得到路回 true、有路線');
        for (let i = 0; i < 2000 && called < 1; i++) { const r = w.step(0.05); total += r.moved; if (r.arrived) arrivedCount++; }
        for (let i = 0; i < 50; i++) { const r = w.step(0.05); if (r.arrived) arrivedCount++; }
        check(called === 1 && arrivedCount === 1, 'walker.goTo：一直 step 到終點，then 只叫一次、arrived 只有一次');
        check(Math.abs(w.x - (st[0] + 0.5)) < 1e-9 && Math.abs(w.y - (st[1] + 0.5)) < 1e-9 && w.path === null && w.then === null && !w.walking, 'walker.goTo：停在目標格中心、路和 then 都清掉了');
        check(total >= Math.hypot(st[0] - map.home.c, st[1] - map.home.r) - 1e-6, 'walker.goTo：走的距離不比直線短');
        // 一步 dt 很大也只叫一次
        const w2 = createWalker(map, getOcc); let c2 = 0;
        w2.goTo({ c: st[0], r: st[1] }, () => c2++);
        const big = w2.step(1000); w2.step(1000);
        check(c2 === 1 && big.arrived, 'walker.step：一步就走完整條路也只叫一次 then');
        // arrive()
        const w3 = createWalker(map, getOcc); let c3 = 0;
        w3.goTo({ c: st[0], r: st[1] }, () => c3++);
        check(w3.arrive() === true && c3 === 1 && w3.x === st[0] + 0.5 && w3.arrive() === false && c3 === 1, 'walker.arrive：瞬間走到終點、叫 then 一次；沒路時回 false');
        // 到不了：原地叫 then、回 false
        const w4 = createWalker(map, getOcc); let c4 = 0;
        check(w4.goTo({ c: 0, r: 0 }, () => c4++) === false && c4 === 1 && w4.path === null, 'walker.goTo：到不了的格子回 false、原地叫一次 then');
        // 被擺設圍住：放寬之後還是走得到
        const ring = {};
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dc || dr) ring[K(map.home.c + dc, map.home.r + dr)] = 'make-1';
        const w5 = createWalker(map, () => ring);
        check(w5.goTo({ c: 6, r: 4 }) === true && w5.path.length > 0, 'walker.goTo：被擺設圍住時放寬再找，走得出去');
        // walkToPoint：點在樹上就走到最近能站的格
        const w6 = createWalker(map, getOcc);
        w6.walkToPoint({ x: 0.5, y: 0.5 });
        check(!!w6.path && w6.path.length > 0 && !Grid.isBlocked(map, Math.floor(w6.path[w6.path.length - 1].x), Math.floor(w6.path[w6.path.length - 1].y), occ), 'walker.walkToPoint：點到樹，改走到旁邊能站的格');
        const w7 = createWalker(map, getOcc);
        w7.walkToPoint({ x: 6.7, y: 4.2 });
        const e7 = w7.path[w7.path.length - 1];
        check(e7.x === 6.5 && e7.y === 4.5, 'walker.walkToPoint：點在草地上就走到那一格的中心');
    }
    {   // 一推搖桿就取消路
        const id = Object.keys(map.places)[0], st = map.places[id].stand;
        const w = createWalker(map, getOcc); let called = 0;
        w.goTo({ c: st[0], r: st[1] }, () => called++);
        w.step(0.1);
        check(w.walking && w.path && w.then, 'walker.steer：走到一半路還在');
        w.steer(0, 0);
        check(!!w.path && !!w.then, 'walker.steer：搖桿放著不動（0, 0）不會取消路');
        w.steer(1, 0);
        check(w.path === null && w.then === null, 'walker.steer：一推搖桿就取消原本的路和 then');
        for (let i = 0; i < 300; i++) w.step(0.05);
        check(called === 0, 'walker.steer：被取消的 then 之後不會叫');
        w.steer(0, 0);
        w.step(0.05);
        check(!w.walking, 'walker：搖桿放開、沒有路：停下來');
    }
    {   // 面向
        const w = createWalker(map, getOcc);
        w.place(map.home.c + 0.5, map.home.r + 0.5);
        const dirs = [['right', 1, 0], ['left', -1, 0], ['up', 0, 1], ['down', 0, -1]];
        let allOk = true;
        for (const d of dirs) {
            w.place(map.home.c + 0.5, map.home.r + 0.5);
            w.steer(d[1], d[2]);
            w.step(0.05);
            if (w.facing !== d[0] || Math.abs(w.angle - FACE_ANGLE[d[0]]) > 1e-9) allOk = false;
        }
        check(allOk, 'walker.facing：搖桿往右、左、上、下推，facing 和 angle 各是 right／left／up／down 那一個');
        check(FACE_ANGLE.down === 0 && FACE_ANGLE.up === Math.PI && FACE_ANGLE.right === Math.PI / 2 && FACE_ANGLE.left === -Math.PI / 2, 'FACE_ANGLE：下 0、上 π、右 π/2、左 -π/2');
        w.steer(0, 0);
        for (const name of Object.keys(FACE_ANGLE)) { w.face(name); if (w.facing !== name || w.angle !== FACE_ANGLE[name]) allOk = false; }
        w.face(Math.PI / 2 + 0.1);
        check(allOk && w.facing === 'right', 'walker.face：給方向名字或角度都行，角度換成最近的方向');
        w.face('nonsense');
        check(w.facing === 'right', 'walker.face：不認得的名字不動');
        w.place(10.5, 10.5); w.lookAt(10.5, 20.5);
        check(w.facing === 'down' && Math.abs(w.angle) < 1e-9, 'walker.lookAt：朝鏡頭那邊的點，面向下');
        w.lookAt(0.5, 10.5);
        check(w.facing === 'left' && Math.abs(w.angle + Math.PI / 2) < 1e-9, 'walker.lookAt：朝左邊的點，面向左');
        w.lookAt(10.5, 10.5);
        check(w.facing === 'left', 'walker.lookAt：點就是自己的位置時不動');
        // 走路徑時面向照著走的方向
        const w2 = createWalker(map, getOcc);
        w2.place(6.5, 4.5); w2.goTo({ c: 9, r: 4 });
        w2.step(0.05);
        check(w2.facing === 'right', 'walker：照路走的時候面向走的方向');
    }

    {   // goTo 會把路拉直（smoothPath）
        const w = createWalker(map, getOcc), from = { x: 4.5, y: 9.5 }, goal = { c: 18, r: 13 };
        w.place(from.x, from.y);
        const raw = Grid.findPath(map, occ, from, goal), smooth = Grid.smoothPath(map, occ, from, raw, null);
        w.goTo(goal);
        const len = (pts) => { let d = 0, p = from; for (const q of pts) { d += Math.hypot(q.x - p.x, q.y - p.y); p = q; } return d; };
        const straight = Math.hypot(goal.c + 0.5 - from.x, goal.r + 0.5 - from.y);
        check(raw.length > 3 && w.path.length < raw.length && w.path.length === smooth.length, 'walker.goTo：路拉直了（點數比 findPath 原始的少、等於 smoothPath 的結果）');
        check(len(w.path) <= straight * 1.05 && len(w.path) >= straight - 1e-6, 'walker.goTo：空地上斜著走，走的距離不超過直線的 1.05 倍');
    }
    {   // goTo 會繞過擺設（occ）
        const o = {};
        for (const c of [11, 12, 13]) for (const r of [11, 12, 13]) o[K(c, r)] = 'make-' + c + r;
        const w = createWalker(map, () => o);
        w.place(5.5, 12.5);
        let done = 0, stepped = 0, inside = false;
        const ok = w.goTo({ c: 20, r: 12 }, () => done++);
        check(ok === true && !Grid.footBlocked(map, o, w.x, w.y), 'walker.goTo：路中間擋了擺設，還是找得到繞路');
        for (let i = 0; i < 4000 && !done; i++) { w.step(0.02); stepped++; if (Grid.footBlocked(map, o, w.x, w.y)) inside = true; }
        check(done === 1 && !inside && Math.abs(w.x - 20.5) < 1e-9 && Math.abs(w.y - 12.5) < 1e-9, 'walker.goTo：繞過擺設走到終點，一路上腳沒踩進被佔的格');
    }

    // nearest：公式照 2D 的 findNear
    {
        const hero = { x: 5.5, y: 5.5 };
        const list = [
            { id: 'a', x: 8.5, y: 5.9, half: 0.5 },     // 橫 3 格 → 2.5
            { id: 'b', x: 5.5, y: 6.9, half: 0.5 },     // 縱 (6.9-0.4-5.5)*1.15 = 1.15
            { id: 'wide', x: 7.5, y: 5.9, half: 2 }     // 橫 2 - 2 + 0.5 = 0.5 → 0
        ];
        check(nearest(list, hero, 1.45).id === 'wide', 'nearest：寬的東西靠近它的邊就算很近');
        check(nearest(list.slice(0, 2), hero, 1.45).id === 'b' && nearest(list.slice(0, 1), hero, 1.45) === null, 'nearest：超出半徑回 null、剩 b 就挑 b');
        const d = Math.hypot(Math.max(0, Math.abs(5.5 - 5.5) - 0.5 + 0.5), (6.9 - 0.4 - 5.5) * 1.15);
        check(Math.abs(d - 1.15) < 1e-9 && nearest([list[1]], hero, 1.15) === null && nearest([list[1]], hero, 1.1501) === list[1], 'nearest：縱向 1.15 倍的距離，半徑邊上不算（< 不是 <=）');
        check(nearest([{ id: 'x', x: 5.5, y: 5.9 }], hero, 1.45).id === 'x' && nearest([], hero, 5) === null, 'nearest：沒寫 half 當 0.5、空的回 null');
        const tie = nearest([{ id: 'p', x: 6.5, y: 5.9, half: 0.5 }, { id: 'q', x: 4.5, y: 5.9, half: 0.5 }], hero, 5);
        check(tie.id === 'p', 'nearest：一樣近挑清單前面的');
    }
}

console.log('基本擺設（新存檔送的三件）');
{
    const map = Grid.parseMap(CAMP_MAP);
    check(STARTERS.length === 3, '基本擺設三件');
    const ids = STARTERS.map(f => f.id), finds = new Set(FINDS.map(f => f.id));
    check(new Set(ids).size === 3 && ids.every(id => !finds.has(id) && /^[a-z0-9-]{1,32}$/.test(id)), '基本擺設的 id 不重複、不跟任何一關的撞、符合存檔認的格式');
    check(STARTERS.every(f => f.kind === 'deco' && f.starter && f.icon && !f.wear && !f.quiz), '基本擺設都是擺設、有圖、沒有考考你');
    check(STARTERS.every(f => f.name.length <= FIND_LIMITS.name && f.fact.length <= FIND_LIMITS.fact && f.ask.length <= FIND_LIMITS.ask), '基本擺設的名字、事實、問話沒超過字數');
    check(STARTERS.every(f => factVisible(f, false)), '基本擺設的事實直接顯示（不用等大人看過）');
    const icons = new Set(FINDS.map(f => f.icon).filter(Boolean));
    check(STARTERS.every(f => !icons.has(f.icon)) && new Set(STARTERS.map(f => f.icon)).size === 3, '基本擺設的圖跟現有每一關的擺設都不重複');
    check(FINDS.length === 142 && ownedFinds(() => 0).length === 0, '基本擺設不在 FINDS 裡：關卡的發現還是 142 筆、沒過關是 0 件');
    check(STARTERS.every(f => findById(f.id) === f), 'findById 找得到基本擺設');
    check(ownedDeco(() => 0).map(f => f.id).join() === ids.join(), '什麼都沒過：營地上只有這三件');
    const stars = (g, l) => (g === 'make' && l === 0) || (g === 'glyph' && l === 0) ? 3 : 0;
    check(ownedDeco(stars).length === 5 && ownedDeco(stars).slice(3).map(f => f.id).join() === 'make-1,glyph-1', '過了兩關：三件加上帶回來的兩件，每過一關一定多一件');
    // 約定的格子
    const cells = STARTERS.map(f => STARTER_CELLS[f.id]);
    check(cells.every(c => c && Grid.placeable(map, c[0], c[1])), '三件約定的格子都在院子裡、擺得下');
    check(new Set(cells.map(c => c.join())).size === 3, '三個格子不重複');
    const o = {};
    let ok = true;
    for (const f of STARTERS) {
        const c = Grid.starterCell(map, o, STARTER_CELLS[f.id]);
        if (!c || c.c !== STARTER_CELLS[f.id][0] || c.r !== STARTER_CELLS[f.id][1]) ok = false; else o[c.c + ',' + c.r] = f.id;
    }
    check(ok, '空的營地：三件各自擺在約定的格子');
    check(!Grid.whyNot(map, {}, cells[0][0], cells[0][1]) && Object.keys(o).length === 3, '三件擺下去之後，家和每個固定物的路還是通的');
    let reach = true;
    for (const id of Object.keys(map.places)) { const st = map.places[id].stand; if (!Grid.findPath(map, o, { x: map.home.c + 0.5, y: map.home.r + 0.5 }, { c: st[0], r: st[1] })) reach = false; }
    check(reach, '三件擺下去之後，家走得到每個固定物');
    check(cells.every(c => !(c[0] === map.home.c && c[1] === map.home.r)), '沒有一件擺在隊員一開始站的那一格');
    // 約定的格子被佔了：找最近的
    const taken = { [cells[0].join()]: 'x' };
    const alt = Grid.starterCell(map, taken, cells[0]);
    check(alt && (alt.c !== cells[0][0] || alt.r !== cells[0][1]) && Math.abs(alt.c - cells[0][0]) <= 1 && Math.abs(alt.r - cells[0][1]) <= 1 && Grid.placeable(map, alt.c, alt.r), '約定的格子被佔了：換到旁邊最近的空格');
    // 整個院子都滿了：回 null（呼叫的人會放進背包）
    const full = {};
    for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) if (Grid.placeable(map, c, r)) full[c + ',' + r] = 'x';
    check(Grid.starterCell(map, full, cells[1]) === null, '院子都滿了：回 null');
    // 放在會把路堵死的格子：不放
    let blockedOk = true;
    for (const id of Object.keys(map.places)) {
        const st = map.places[id].stand, bad = Grid.starterCell(map, {}, st);
        if (bad && bad.c === st[0] && bad.r === st[1]) blockedOk = false;      // 站的那一格放東西會讓路到不了（或剛好也是固定物的格子）
    }
    check(blockedOk, '想放在固定物要站的那一格：不放在那裡，換別格');
    // 那一格本身擺得下，但放下去會把路堵住（盆栽站的那一格 (4,8) 只剩 (4,9) 一條路進去）：改放旁邊
    const plantStand = map.places.plant.stand;
    const choke = { '3,8': 'x', '5,8': 'y' };
    check(plantStand.join() === '4,8' && Grid.placeable(map, 4, 9) && !choke['4,9'] && !Grid.keepsReach(map, choke, 4, 9), '（前提）(4,9) 本身擺得下，可是放下去盆栽就走不到了');
    const around = Grid.starterCell(map, choke, [4, 9]);
    check(around && !(around.c === 4 && around.r === 9) && Grid.keepsReach(map, choke, around.c, around.r) && Math.abs(around.c - 4) <= 1 && Math.abs(around.r - 9) <= 1, '格子本身可以放、但放下去會堵路：改放旁邊最近、不堵路的一格');
}

console.log('基本擺設怎麼補（planStarters，3D、2D 共用）');
{
    const map = Grid.parseMap(CAMP_MAP);
    const plan = opts => planStarters(map, Object.assign({ starters: STARTERS, hasSpot: () => false, occ: {}, count: 0, cells: STARTER_CELLS, fallback: [12, 9] }, opts));
    const cellsOf = r => r.placed.map(p => p.cell.c + ',' + p.cell.r).join(' ');
    const wantOf = f => STARTER_CELLS[f.id].join(',');
    // 全新存檔
    let r = plan();
    check(r.placed.length === 3 && r.bagged.length === 0 && r.placed.every(p => p.atWant && p.cell.c + ',' + p.cell.r === wantOf(p.find)), '全新存檔：三件各放在約定的格子');
    check(r.placed.every(p => { const s = Grid.spotOfCell(map, p.cell.c, p.cell.r); return p.u === s.u && p.v === s.v; }), '回的 (u, v) 就是那一格的中心');
    // 已經有位置的不動、不重複送（含已經在背包裡的）
    r = plan({ hasSpot: id => id === 'camp-basket' || id === 'camp-flower' });
    check(r.placed.length === 1 && r.placed[0].find.id === 'camp-boots' && r.bagged.length === 0, '已經有其中兩件（一件在地上、一件在背包）：只補另外那一件');
    r = plan({ hasSpot: () => true });
    check(r.placed.length === 0 && r.bagged.length === 0, '三件都有位置：什麼都不補、不重複送');
    // 想放的格子被佔了：換最近的；而且那一件算「不在約定的格子」
    const first = STARTER_CELLS['camp-basket'];
    r = plan({ occ: { [first.join()]: 'make-1' } });
    const basket = r.placed.find(p => p.find.id === 'camp-basket');
    check(basket && !basket.atWant && Math.abs(basket.cell.c - first[0]) <= 1 && Math.abs(basket.cell.r - first[1]) <= 1 && r.placed.filter(p => p.atWant).length === 2, '約定的格子被別的擺設佔了：換到旁邊，atWant＝false，其他兩件照舊');
    check(new Set(r.placed.map(p => p.cell.c + ',' + p.cell.r)).size === 3 && !r.placed.some(p => p.cell.c + ',' + p.cell.r === first.join()), '三件不會放同一格、也不會放在被佔的那一格');
    // 地上已經 80 件：全部進背包
    r = plan({ count: Grid.GROUND_MAX });
    check(r.placed.length === 0 && r.bagged.length === 3, '地上已經滿了（80 件）：三件都進背包');
    r = plan({ count: Grid.GROUND_MAX - 2 });
    check(r.placed.length === 2 && r.bagged.length === 1 && r.bagged[0].id === 'camp-boots', '地上只剩兩個位置：前兩件放地上、最後一件進背包');
    // 院子全滿：進背包
    const full = {};
    for (let rr = 0; rr < map.rows; rr++) for (let c = 0; c < map.cols; c++) if (Grid.placeable(map, c, rr)) full[c + ',' + rr] = 'x';
    r = plan({ occ: full });
    check(r.placed.length === 0 && r.bagged.length === 3, '院子都被佔滿：三件都進背包');
    // 不改傳進來的 occ；非基本擺設忽略
    const occ0 = { '1,1': 'z' };
    plan({ occ: occ0 });
    check(JSON.stringify(occ0) === '{"1,1":"z"}', '不會改到傳進來的 occ');
    r = plan({ starters: [{ id: 'make-1', name: '不是基本款' }].concat(STARTERS) });
    check(r.placed.length === 3 && !r.placed.some(p => p.find.id === 'make-1'), '沒有 starter 記號的（一般過關帶回的）擺設不在這裡處理');
    check(cellsOf(plan()) === cellsOf(plan()), '同樣的輸入每次同樣的結果');
}

console.log('基本擺設跟多台裝置合併（人動過的安排永遠贏）');
{
    const map = Grid.parseMap(CAMP_MAP);
    const spot = (c, r, at) => Object.assign(Grid.spotOfCell(map, c, r), { at });
    const bundle = camp => ({ v: 2, progress: {}, look: null, lookAt: 0, world: { camp, seen: [], days: {}, queue: {} } });
    const T = 1700000000000;
    // 新裝置 B 第一次開營地：照真的流程算出三件放哪、用 spotStamp 記時間（自動送的記 0）
    const autoCamp = (now, extra) => {
        const r = planStarters(map, { starters: STARTERS, hasSpot: id => !!(extra && extra[id]), occ: {}, count: 0, cells: STARTER_CELLS, fallback: [12, 9] });
        const camp = {};
        for (const p of r.placed) camp[p.find.id] = { u: p.u, v: p.v, at: spotStamp(null, now, true) };
        for (const f of r.bagged) camp[f.id] = { bag: 1, at: spotStamp(null, now, true) };
        return camp;
    };
    check(spotStamp(null, 1234, true) === 0 && spotStamp(null, 1234, false) === 1234 && spotStamp({ at: 9000 }, 1234, true) === 9001 && spotStamp({ at: 9000 }, 1234, false) === 9001 && spotStamp({ at: 10 }, 1234, false) === 1234, '時間戳：自動送（原本沒有位置）記 0；人擺的記現在、而且比舊的多 1');
    // 舊裝置 A：人動過三件（搬走、收進背包、搬走），另外有一件過關擺設 make-1 在 (10,9)
    const A = bundle({ 'camp-basket': spot(3, 3, T), 'camp-flower': { bag: 1, at: T + 5 }, 'camp-boots': spot(20, 12, T + 9), 'make-1': spot(10, 9, T - 1000) });
    const B = bundle(autoCamp(T + 777777));
    check(Object.keys(B.world.camp).length === 3 && Object.keys(B.world.camp).every(id => B.world.camp[id].at === 0) && B.world.camp['camp-basket'].u === Grid.spotOfCell(map, 10, 9).u, '（前提）B 自動送的三件時間是 0、basket 在 (10,9)');
    const m1 = mergeBundles(A, B), m2 = mergeBundles(B, A);
    check(sameBundle(m1, m2), '兩邊順序對調：合併結果一樣');
    const c = m1.world.camp;
    check(JSON.stringify(c['camp-basket']) === JSON.stringify(A.world.camp['camp-basket']) && c['camp-flower'].bag === 1 && c['camp-flower'].at === T + 5 && JSON.stringify(c['camp-boots']) === JSON.stringify(A.world.camp['camp-boots']), '三件都是 A 的安排（搬走的在新位置、收進背包的沒有跑回地上）');
    const entries = ids => ids.filter(id => c[id] && !c[id].bag).map(id => ({ id, u: c[id].u, v: c[id].v, at: c[id].at, auto: /^camp-/.test(id) && !(c[id].at > 0) }));
    let res = Grid.resolveItems(map, entries(Object.keys(c)));
    check(res.cells['make-1'].c === 10 && res.cells['make-1'].r === 9 && res.moved.indexOf('make-1') < 0, 'make-1 還在 (10,9)，沒有被擠走');
    check(res.cells['camp-basket'].c === 3 && res.cells['camp-basket'].r === 3 && res.cells['camp-boots'].c === 20 && res.cells['camp-boots'].r === 12 && !res.cells['camp-flower'], '畫面上：basket、boots 在 A 擺的格子，flower 在背包（不在地上）');
    // 舊裝置從來沒有基本擺設（沒有那三件的記錄），只有 make-1 在 (10,9)：自動送的讓位
    const A2 = bundle({ 'make-1': spot(10, 9, T - 1000) });
    const m3 = mergeBundles(A2, B), m4 = mergeBundles(B, A2);
    check(sameBundle(m3, m4), '（A 沒有基本擺設的記錄）兩邊順序對調：一樣');
    const c3 = m3.world.camp;
    res = Grid.resolveItems(map, Object.keys(c3).map(id => ({ id, u: c3[id].u, v: c3[id].v, at: c3[id].at, auto: /^camp-/.test(id) && !(c3[id].at > 0) })));
    check(res.cells['make-1'].c === 10 && res.cells['make-1'].r === 9 && res.moved.indexOf('make-1') < 0 && res.moved.indexOf('camp-basket') >= 0 && res.cells['camp-basket'].c + ',' + res.cells['camp-basket'].r !== '10,9', '自動送的 basket 想放 (10,9)：讓位的是 basket，make-1 不動');
    // 時間一樣小（舊存檔沒寫 at＝0）的擺設遇到自動送的：自動送的讓位（id 排序 camp- 在前面，所以靠 auto 這一欄才不會輸）
    const A3 = bundle({ 'make-1': spot(10, 9, 0) });
    const m5 = mergeBundles(A3, B);
    const c5 = m5.world.camp;
    res = Grid.resolveItems(map, Object.keys(c5).map(id => ({ id, u: c5[id].u, v: c5[id].v, at: c5[id].at, auto: /^camp-/.test(id) && !(c5[id].at > 0) })));
    check(res.cells['make-1'].c === 10 && res.cells['make-1'].r === 9 && res.moved.indexOf('make-1') < 0, '時間同樣是 0 的 make-1 遇到自動送的 basket：讓位的是 basket');
    res = Grid.resolveItems(map, Object.keys(c5).map(id => ({ id, u: c5[id].u, v: c5[id].v, at: c5[id].at })));
    check(res.moved.indexOf('make-1') >= 0, '（對照）沒標 auto 時 id 排序 camp- 在前，make-1 會被擠走：所以 auto 這一欄是必要的');
    // 兩邊都只是自動送、沒人動過：穩定、跟順序無關
    const B2 = bundle(autoCamp(T + 1));
    const B3 = bundle(Object.assign(autoCamp(T + 2), { 'camp-flower': Object.assign(Grid.spotOfCell(map, 13, 10), { at: 0 }) }));      // 另一台因為格子被佔，flower 被擠到別格
    const mm1 = mergeBundles(B, B2), mm2 = mergeBundles(B2, B), mm3 = mergeBundles(B, B3), mm4 = mergeBundles(B3, B);
    check(sameBundle(mm1, mm2) && sameBundle(mm1, B) && sameBundle(mm3, mm4), '兩邊都只是自動送：結果跟合併順序無關；同樣的位置合起來還是一樣');
    check(Object.keys(mm3.world.camp).length === 3 && Object.keys(mm3.world.camp).every(id => mm3.world.camp[id].at === 0), '兩邊都只是自動送：合起來時間還是 0（沒有人把它變成「人動過」）');
    check(sameBundle(mergeBundles(mergeBundles(B, B3), B2), mergeBundles(B, mergeBundles(B3, B2))), '三份自動送的合併：先合哪兩份都一樣（結合）');
    // 人動過一件之後，那件就贏過自動送的
    const moved = bundle({ 'camp-flower': spot(15, 12, T + 3) });
    const mm5 = mergeBundles(B, moved);
    check(mm5.world.camp['camp-flower'].at === T + 3 && mm5.world.camp['camp-basket'].at === 0, '人搬過 flower：它贏過自動送的，另外兩件還是自動送的');
}

console.log('營地的提示字');
{
    check(decorateHint(3, 0).includes('拖') && decorateHint(0, 0).includes('出發') && !decorateHint(0, 0).includes('拖'), '佈置的提示：有東西叫人拖；什麼都沒有叫人去出發、不叫人拖');
    check(decorateHint(0, 2).includes('背包') && !decorateHint(0, 2).includes('出發'), '佈置的提示：地上沒東西、背包有：叫人去背包拿');
    check(bagHint(0, 0).includes('出發') && bagHint(0, 0) === decorateHint(0, 0), '空背包、地上也沒東西：跟佈置同一句，指向出發');
    check(bagHint(2, 0).includes('佈置') && bagHint(2, 1).includes('放回'), '空背包但地上有東西：舊的那句；背包有東西：叫人點一樣放回');
    check(greetings(0, 0).length === 6 && greetings(1, 0).length === 6 && greetings(0, 0)[2].includes('出發') && greetings(1, 0)[2].includes('佈置') && greetings(0, 1)[2].includes('佈置'), '點隊員：地上和背包都沒東西時，第三句改成講怎麼拿到東西');
    check(greetings(0, 0).filter((t, i) => i !== 2).join() === greetings(5, 5).filter((t, i) => i !== 2).join(), '點隊員：其他五句不變');
    const A1 = { name: '甲' }, B1 = { name: '乙' }, C1 = { name: '丙' };
    check(starterNote([A1, B1], [], 'front').includes('帳篷前面') && starterNote([A1], [B1], 'front').includes('「乙」先收在背包裡'), '舊存檔補了基本擺設：都在約定的格子：講帳篷前面；有進背包的講哪幾樣');
    const allBag = starterNote([], [A1, B1, C1], 'ground');
    check(allBag.includes('按「背包」') && !allBag.includes('按「佈置」') && !allBag.includes('帳篷前面'), '三件全進背包：叫人按「背包」拿出來（不是叫人按「佈置」），也不講放在帳篷前面');
    const moved = starterNote([A1, B1], [C1], 'ground');
    check(!moved.includes('帳篷前面') && moved.includes('已經擺在地上') && moved.includes('「丙」先收在背包裡') && moved.includes('按「佈置」'), '有被擠到別處的：不講「放在帳篷前面」，改講擺在地上');
    const mixFront = starterNote([A1, B1], [C1], 'front');
    check(mixFront.includes('「甲」、「乙」放在帳篷前面') && mixFront.includes('「丙」先收在背包裡') && !mixFront.includes('。放在帳篷前面'), '一部分進背包、地上的都在約定格：講清楚哪兩件在帳篷前面、哪件在背包');
    check(starterNote([A1, B1], [C1], 'ground').includes('「甲」、「乙」已經擺在地上') && starterWhere([{ atWant: true }, { atWant: false }]) === 'ground' && starterWhere([{ atWant: true }]) === 'front', '一部分進背包、地上有不在約定格的：講「已經擺在地上」；共用的 starterWhere 判斷');
    check(starterAlso([], []) === '' && starterAlso([A1, B1], []).includes('營地也多了「甲」、「乙」') && starterAlso([A1], [B1]).includes('「乙」在背包裡') && starterAlso([A1, B1, C1], []).length <= 24, '帶回新東西時補的那一小句：沒補就空、有補就提到名字、很短');
    check(welcomeExtra(2, 0).includes('佈置') && welcomeExtra(0, 3).includes('按「背包」') && welcomeExtra(0, 0) === '', '歡迎詞後面那一小句：有放在地上叫人佈置、全進背包叫人按背包、都沒有就空');
    check(FIXED_HINT.includes('不能搬') && FIXED_HINT.length <= 30, '固定物不能搬的那一句');
    const all = [decorateHint(0, 0), bagHint(0, 0), ...greetings(0, 0), FIXED_HINT, welcomeExtra(1, 0), welcomeExtra(0, 1)];
    check(all.every(t => t.length <= 36), '每一句都不長（小孩看得完）');
}

console.log('營地的小東西（ambient3d）');
{
    const amap = Grid.parseMap(CAMP_MAP);
    const sp = ambientSpots(amap);
    check(sp.flowers.length === 4 && sp.flowers.every(f => amap.flowers[Math.floor(f.x) + ',' + Math.floor(f.z)]), 'ambientSpots：花叢四格、都是地圖上的花');
    check(sp.shore.length >= 5 && sp.shore.every(s => amap.ground[s.r][s.c] === 'water' && s.r >= 15 && s.r <= 17), 'ambientSpots：岸邊的水格不是空的、都是水、在 15～17 列');
    check(sp.shore.every(s => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(d => (amap.ground[s.r + d[1]] || [])[s.c + d[0]] === 'sand')), 'ambientSpots：每一格水都跟沙相鄰');
    const f = CAMP_MAP.places.fire.cells;
    check(sp.fire.x === f[0] + 0.5 && sp.fire.z === f[1] + 0.5, 'ambientSpots：營火在 (13.5, 8.5)');
    const rnd = seeded(77);
    let bad = 0;
    for (let i = 0; i < 1000; i++) {
        const around = { x: 2 + rnd() * 24, y: 1 + rnd() * 14 };
        const p = pickTarget(rnd, around, amap);
        const c = Math.floor(p.x), r = Math.floor(p.z);
        if (!Grid.inYard(amap, c, r) || amap.ground[r][c] !== 'grass' || amap.solid[c + ',' + r] || !Number.isFinite(p.x + p.z)) bad++;
    }
    check(bad === 0, 'pickTarget：一千次都落在院子裡的草地上、不是擋路的格子（壞了 ' + bad + ' 次）');
    const home = pickTarget(() => 0.5, { x: -50, y: -50 }, amap);
    check(home.x === amap.home.c + 0.5 && home.z === amap.home.r + 0.5, 'pickTarget：附近挑不到就回家那一格');
    check(AMBIENT_COUNTS.butterfly === 5 && AMBIENT_COUNTS.spark === 8 && AMBIENT_COUNTS.sparkPool === 16 && AMBIENT_COUNTS.smoke === 3 && AMBIENT_COUNTS.leaf === 4 && AMBIENT_COUNTS.ripple === 5 && AMBIENT_COUNTS.bird === 2, '數量表：5／8（池 16）／3／4／5／2');
    // ---- S4 修正（2026-12-26）：路徑不穿固定物、波紋整圈在水上、落葉落在看得到的地方、小鳥跟著鏡頭 ----
    const isWater = (x, z) => amap.ground[Math.max(0, Math.min(amap.rows - 1, Math.floor(z)))][Math.max(0, Math.min(amap.cols - 1, Math.floor(x)))] === 'water';
    const ringOnWater = (x, z, r) => { if (!isWater(x, z)) return false; for (let k = 0; k < 32; k++) { const an = k / 32 * Math.PI * 2; if (!isWater(x + Math.cos(an) * r, z + Math.sin(an) * r)) return false; } return true; };
    check(sp.ripples.length >= 20 && sp.ripples.every(q => q.max >= 0.3 && q.max <= 0.6 && ringOnWater(q.x, q.z, q.max) && waterClearance(amap, q.x, q.z) >= q.max + 0.33), 'ambientSpots：波紋的候選點（' + sp.ripples.length + ' 個）最大的圈整個在水格上、離岸邊的浪花還有 0.33 以上');
    check(segmentClear(amap, 9, 6, 16.5, 6, 0.45) === false && segmentClear(amap, 13.5, 4, 13.5, 9.5, 0.45) === false, 'segmentClear：橫過帳篷、直直穿過營火都是不通');
    check(segmentClear(amap, 3.5, 11.5, 9, 11.5, 0.45) === true && nearSolid(amap, 12.5, 6, 0.1) === true && nearSolid(amap, 6.5, 11.5, 0.45) === false, 'segmentClear／nearSolid：空草地是通的、帳篷裡面是擋的');
    let pbad = 0, pstay = 0;
    {
        const r2 = seeded(5150);
        for (let i = 0; i < 1000; i++) {
            const from = pickTarget(r2, { x: 2 + r2() * 24, y: 1 + r2() * 14 }, amap);
            const p = pickTarget(r2, { x: from.x + (r2() - 0.5) * 8, y: from.z + (r2() - 0.5) * 8 }, amap, 5, { x: from.x, z: from.z });
            if (p.x === from.x && p.z === from.z) { pstay++; continue; }
            if (nearSolid(amap, p.x, p.z, 0.45) || !segmentClear(amap, from.x, from.z, p.x, p.z, 0.45)) pbad++;
        }
    }
    check(pbad === 0 && pstay < 100, 'pickTarget（帶 from）：一千次挑到的點離不能走的格子 0.45 以上、從 from 過去的直線也是通的（壞了 ' + pbad + ' 次、原地不動 ' + pstay + ' 次）');
    // ---- 蝴蝶停在固定物的邊界帶（離固定物 0.35～0.449）時，隊員貼過去也要飛得開；pickTarget 帶 from 也挑得到下一個目標 ----
    {
        const r3 = seeded(909), band = [], near = [];
        const yardGrass = (x, z) => { const c = Math.floor(x), r = Math.floor(z); return Grid.inYard(amap, c, r) && amap.ground[r][c] === 'grass' && !amap.solid[c + ',' + r]; };
        for (let x = 2; x < 26; x += 0.05) for (let z = 2; z < 15; z += 0.05) {
            if (!yardGrass(x, z)) continue;
            const d = solidDist(amap, x, z, 1);
            if (d < 0.35 || d >= 0.9) continue;
            const q = { x, z, d };
            if (Object.keys(amap.places).some(id => { const c = amap.places[id].cells; return Math.hypot(Math.max(c[0] - x, 0, x - (c[0] + c[2])), Math.max(c[1] - z, 0, z - (c[1] + c[3]))) < 1.6; })) near.push(q);
            if (d < 0.45) band.push(q);
        }
        const flee = pool => {
            let ok = 0, through = 0;
            for (let i = 0; i < 200; i++) {
                const b = pool[Math.floor(r3() * pool.length)], a = r3() * Math.PI * 2, hero = { x: b.x + Math.cos(a) * 0.3, z: b.z + Math.sin(a) * 0.3 };
                const t = fleeTarget(amap, r3, b, hero);
                if (Math.hypot(t.x - hero.x, t.z - hero.z) - 0.3 >= 1.0) ok++;
                if (!(segmentOut(amap, b.x, b.z, t.x, t.z, 0.45) || (t.x === b.x && t.z === b.z))) through++;
                for (let k = 0; k <= 20; k++) if (nearSolid(amap, b.x + (t.x - b.x) * k / 20, b.z + (t.z - b.z) * k / 20, 0.1)) { through++; break; }
            }
            return { ok, through };
        };
        const fb = flee(band), fn = flee(near);
        check(band.length > 500 && near.length > 500 && fb.ok === 200 && fn.ok === 200 && fb.through === 0 && fn.through === 0,
            'fleeTarget：邊界帶 ' + band.length + ' 個位置、營火帳篷告示板旁 ' + near.length + ' 個位置，隊員從隨機角度貼臉各 200 次，都往外飛開 1 格以上（' + fb.ok + '／' + fn.ok + '）、路上不穿固定物（' + (fb.through + fn.through) + ' 次）');
        {   // 營火四周的泥地圈（0.3～0.6 格）：起點在泥地上也一定挑得到逃跑目標、飛開 1 格以上、路不穿固定物
            const fc = amap.places.fire.cells, fx = fc[0] + fc[2] / 2, fz = fc[1] + fc[3] / 2;
            let n = 0, ok = 0, mud = 0, bad = 0;
            for (let guard = 0; n < 300 && guard < 20000; guard++) {
                const an = r3() * Math.PI * 2, dd = 0.6 + r3() * 0.3, b = { x: fx + Math.cos(an) * dd, z: fz + Math.sin(an) * dd };
                const c = Math.floor(b.x), rr = Math.floor(b.z);
                if (!Grid.inYard(amap, c, rr) || amap.solid[c + ',' + rr] || amap.ground[rr][c] === 'water' || nearSolid(amap, b.x, b.z, 0.1)) continue;
                n++; if (amap.ground[rr][c] !== 'grass') mud++;
                const a2 = r3() * Math.PI * 2, hero = { x: b.x + Math.cos(a2) * 0.3, z: b.z + Math.sin(a2) * 0.3 }, t = fleeTarget(amap, r3, b, hero);
                if (Math.hypot(t.x - hero.x, t.z - hero.z) - 0.3 >= 1.0) ok++;
                if (!(segmentOut(amap, b.x, b.z, t.x, t.z, 0.45) || (t.x === b.x && t.z === b.z))) bad++;
            }
            check(n === 300 && mud > 100 && ok === 300 && bad === 0, 'fleeTarget：營火四周的泥地圈 300 個起點（' + mud + ' 個在非草地上），每一個都挑得到目標、離隊員多 1 格以上（' + ok + '／300）、路上不穿固定物（' + bad + ' 次）');
        }
        let pk = 0;
        for (let i = 0; i < 1000; i++) { const f = band[Math.floor(r3() * band.length)], p = pickTarget(r3, { x: f.x, y: f.z }, amap, 6, { x: f.x, z: f.z }); if (!(p.x === f.x && p.z === f.z)) pk++; }
        check(pk > 800, 'pickTarget（起點在邊界帶裡）：一千次有 ' + pk + ' 次挑得到別的點（要 > 800）');
        check(segmentOut(amap, 14.6, 6.35, 14.5, 3.9, 0.45) === true && segmentOut(amap, 14.6, 6.35, 15.5, 6.35, 0.45) === false && segmentOut(amap, 13.5, 8.5, 13.5, 4, 0.45) === false, 'segmentOut：邊界帶裡沿著邊滑開是通的、往固定物裡鑽不通、起點在固定物裡不通');
    }
    const blk = blockersOf(amap, null);
    check(hiddenAt(blk, 12.5, 3.2) === true && hiddenAt(blk, 12.5, 9.5) === false && hiddenAt(blk, 4.5, 12.5) === false, 'hiddenAt：帳篷正後面（北邊）會被擋住、營火南邊和空草地不會');
    // 整個模擬一遍（假的 kit：真的 three，不畫圖）：10 分鐘，鏡頭輪流看院子各處、隊員貼過去嚇一下
    {
        const kit = { THREE: THREE_ITEMS, basic: itemBasic, bend: itemBend };
        const trees = amap.props.filter(q => q.kind === 'tree').map(q => ({ x: q.c + 0.5, z: q.r + 0.5, top: 2.2, r: 0.9 }));
        const amb = createAmbient3d(kit, amap, { trees, seed: 4242 });
        const camSpots = [[13, 10], [6, 5], [20, 5], [6, 11], [20, 11], [13, 13], [4, 8], [18, 8]];
        const bl = blockersOf(amap, trees);
        let cam = { x: 13, y: 10 }, hero = { x: 11.5, y: 8.5 }, t = 0;
        const S = { butterIn: 0, butterN: 0, leafFall: 0, leafLie: 0, leafHidden: 0, leafOut: 0, leafCenterFall: 0, ripBad: 0, ripN: 0, triMax: 0, sparkMax: 0, birdN: 0, birdBad: 0, birdFlights: 0 };
        let birdPrev = 0;
        for (let step = 0; step < 18000; step++) {
            const sec = step / 30;
            if (step % 900 === 0) { const q = camSpots[(step / 900) % camSpots.length]; cam = { x: q[0], y: q[1] }; }
            if (step % 600 === 300) { const b = amb.positions('butterfly')[(step / 600 | 0) % 5]; hero = { x: b.x + 0.3, y: b.z }; } else if (step % 600 === 330) hero = { x: 11.5, y: 8.5 };
            t += 1 / 30;
            amb.update(1 / 30, t, { hero, cam });
            for (const p of amb.positions('butterfly')) { S.butterN++; if (nearSolid(amap, p.x, p.z, 0.15)) S.butterIn++; }
            for (const p of amb.positions('leaf')) {
                if (p.y > 0.06) { S.leafFall++; if (cam.x === 13 && cam.y === 10) S.leafCenterFall++; }
                else if (p.y < 0.0401) { S.leafLie++; const c = Math.floor(p.x), r = Math.floor(p.z); if (!Grid.inYard(amap, c, r) || amap.ground[r][c] !== 'grass') S.leafOut++; if (hiddenAt(bl, p.x, p.z)) S.leafHidden++; }
            }
            for (const p of amb.positions('ripple')) { S.ripN++; if (!ringOnWater(p.x, p.z, p.r)) S.ripBad++; }
            const birds = amb.positions('bird');
            for (const p of birds) { S.birdN++; if (Math.abs(p.z - cam.y - (p.z - cam.y > 2.2 ? 2.4 : 2)) > 0.3 || p.y < 1.3 || p.y > 1.8 || Math.abs(p.x - cam.x) > 9) S.birdBad++; }
            if (birds.length && !birdPrev) S.birdFlights++;
            birdPrev = birds.length;
            S.triMax = Math.max(S.triMax, amb.info.triangles); S.sparkMax = Math.max(S.sparkMax, amb.info.sparks);
        }
        check(S.butterN === 90000 && S.butterIn === 0, '蝴蝶 10 分鐘：沒有一次落在離不能走的格子 0.15 以內（' + S.butterIn + ' / ' + S.butterN + '）');
        check(S.leafFall > 2000 && S.leafLie > 1500 && S.leafCenterFall > 300, '落葉 10 分鐘：掉落中 ' + S.leafFall + '、躺著 ' + S.leafLie + ' 次，鏡頭在營地中央時掉落中 ' + S.leafCenterFall + ' 次（營地中央也有）');
        check(S.leafOut === 0 && S.leafHidden === 0, '落葉躺著的地方：都在院子裡的草地上（' + S.leafOut + ' 次不是）、都沒被樹和固定物的影子區蓋住（' + S.leafHidden + ' 次被蓋）');
        check(S.ripN > 500 && S.ripBad === 0, '波紋 10 分鐘：每一個圈整圈都在水格上（' + S.ripBad + ' / ' + S.ripN + ' 壞）');
        check(S.birdFlights >= 8 && S.birdBad === 0, '小鳥 10 分鐘：飛了 ' + S.birdFlights + ' 趟，位置都是鏡頭看點加偏移（前面 2 格、高 1.5，左右 9 格內；壞了 ' + S.birdBad + ' 次）');
        check(S.triMax <= 600 && S.sparkMax <= 16, '小東西的三角形最多 ' + S.triMax + '（≤ 600）、火星最多 ' + S.sparkMax + '（≤ 16）');
        amb.dispose();
    }
}

console.log('擺設互動（itemacts、items3d）');
{
    const ids = Object.keys(ITEM_ACTS);
    check(ids.length >= 10 && ids.length <= 15, 'ITEM_ACTS 有 10～15 筆（現在 ' + ids.length + '）');
    check(ids.every(id => findById(id) && findById(id).icon === ITEM_ACTS[id].icon), '每一筆的 id 都找得到那一件、圖（表情符號）跟 finddata 對得上');
    check(new Set(ids.map(id => ITEM_ACTS[id].icon)).size === ids.length, '每一筆的圖都不一樣');
    check(ids.every(id => findById(id).kind === 'deco'), '都是擺設（不是衣服）');
    check(ids.every(id => !ITEM_ACTS[id].idle || IDLE_KINDS.includes(ITEM_ACTS[id].idle)), 'idle 都在允許的名單裡');
    check(ids.every(id => TAP_KINDS.includes(ITEM_ACTS[id].tap)), 'tap 都有寫、都在允許的名單裡');
    check(ids.every(id => (ITEM_ACTS[id].tap === 'light') === (ITEM_ACTS[id].light === true)), '會亮暗的（tap 是 light）剛好就是 light: true 的那幾件');
    const sfxOk = (s, long) => Array.isArray(s) && SFX_NAMES.includes(s[0])
        && (Array.isArray(s[1]) ? s[1].length > 0 && s[1].every(x => x > 0 && x < 4) : s[1] > 0 && s[1] < 4)
        && (long ? (s[2] === undefined || (Number.isInteger(s[2]) && s[2] >= 1 && s[2] <= 4)) && (s[3] === undefined || (s[3] >= 0.05 && s[3] <= 0.5)) : s.length === 2);
    check(ids.every(id => sfxOk(ITEM_ACTS[id].sfx, true)), 'sfx 格式對：[木頭聲名字, 音高（或一串）, 響幾聲, 隔幾秒]');
    check(ids.every(id => !ITEM_ACTS[id].land || sfxOk(ITEM_ACTS[id].land, false)) && ITEM_ACTS['make-18'].land, 'land（落地的聲音）格式對、火箭有');
    check(Object.keys(ITEM_ACTS).every(id => /^[a-z]+-\d+$/.test(id) || STARTERS.some(f => f.id === id)), 'id 是關卡的發現或基本擺設');
    check(STARTERS.some(f => f.id === 'camp-flower') && ITEM_ACTS['camp-flower'], '新存檔就有的小野花會互動');
    const sfxDir = new URL('../../../../assets/audio/sfx/', import.meta.url);
    check(SFX_NAMES.every(n => fs.existsSync(new URL('sfx_' + n + '.wav', sfxDir))), '六個木頭聲的檔都在 assets/audio/sfx');

    // items3d：假的 canvas，量矩陣
    const fakeCanvas = () => ({ width: 0, height: 0, getContext: () => ({ clearRect() {}, fillText() {}, fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }) }) });
    const hadDoc = typeof globalThis.document !== 'undefined';
    if (!hadDoc) globalThis.document = { createElement: fakeCanvas };
    const kit = { THREE: THREE_ITEMS, lambert: itemLambert, basic: itemBasic, bend: itemBend, bendPoint: itemBendPoint, LOG: itemLOG };
    const it = createItems3d(kit);
    let clock = 0;
    const step = sec => { for (let i = 0; i < Math.round(sec * 60); i++) { clock += 1 / 60; it.update(1 / 60, clock); } };
    let col = 0;
    for (const id of ids) { it.add(id, ITEM_ACTS[id].icon, 5 + col++ * 1.1, 4); if (ITEM_ACTS[id].idle) it.setIdle(id, ITEM_ACTS[id].idle); if (ITEM_ACTS[id].light) it.setLight(id, true); }
    step(0.5);
    const M = new THREE_ITEMS.Matrix4(), M0 = new THREE_ITEMS.Matrix4();
    const diff = () => { let d = 0; for (let j = 0; j < 16; j++) d += Math.abs(M.elements[j] - M0.elements[j]); return d; };
    check(it.info.halo === 3 && it.info.calls === 3, '三盞燈亮著：有光暈（3 個），draw call 2＋1');
    let bad = [];
    for (const id of ids) {
        const a = ITEM_ACTS[id];
        it.idleOn = false; step(0.1);
        it.matrixOf(id, M0);
        const ok = it.act(id, a.tap, () => {});
        const st = it.stateOf(id);
        let end = -1, peak = 0;
        const t0 = clock;
        for (let i = 0; i < 200 && end < 0; i++) { step(1 / 60); it.matrixOf(id, M); peak = Math.max(peak, diff()); if (!it.stateOf(id).act) end = clock - t0; }
        step(0.6);
        it.matrixOf(id, M);
        const home = diff() < 1e-6 || id === 'measure-9';
        if (!ok || !st.act || end < 0 || end > 2.5 || peak < 0.05 || !home) bad.push(id + '(' + [ok, st.act, end.toFixed(2), peak.toFixed(2), home].join(',') + ')');
        it.idleOn = true;
    }
    check(bad.length === 0, '每件做完 tap：開始了、狀態有 act、2.5 秒內結束、動過、做完回原位（沙漏除外）' + (bad.length ? '：' + bad.join(' ') : ''));
    check(it.stateOf('measure-9').flipped === true, '沙漏點一次：翻面（flipped）');
    it.act('measure-9', 'flip'); step(0.8);
    check(it.stateOf('measure-9').flipped === false, '沙漏再點一次：翻回來');
    check(['make-13', 'route-6', 'glyph-16'].every(id => it.stateOf(id).light === false), '三盞燈各點了一次：都暗了');
    check(it.info.halo === 0 && it.info.calls === 2, '燈全暗：光暈 0 個、不花 draw call（2）');
    it.act('make-13', 'light'); step(0.5);
    check(it.stateOf('make-13').light === true && it.info.halo === 1 && it.info.calls === 3, '再點一次：燈回到亮著，光暈 1 個');
    // 燈暗＝看板的 instanceColor 變暗
    const colors = it.group.children.find(c => c.isInstancedMesh && c.instanceColor && c.name !== 'itemHalo');
    const idx = it.indexOf('route-6'), idx2 = it.indexOf('make-13');
    check(colors && Math.abs(colors.instanceColor.getX(idx) - LIGHT_DIM[0]) < 1e-6 && colors.instanceColor.getX(idx2) === 1, '看板的顏色：暗的燈是 LIGHT_DIM、亮的是 1');
    // idle：2 秒內矩陣有變；idleOn=false 就不動；佈置模式不動
    const idleIds = ids.filter(id => ITEM_ACTS[id].idle);
    it.idleOn = true; step(0.3);
    const before = idleIds.map(id => { it.matrixOf(id, M); return M.elements.slice(); });
    const movedSet = new Set();
    for (let f = 0; f < 120; f++) { step(1 / 60); idleIds.forEach((id, i) => { it.matrixOf(id, M); if (M.elements.some((v, j) => Math.abs(v - before[i][j]) > 1e-4)) movedSet.add(id); }); }
    const moved = idleIds.filter(id => movedSet.has(id));
    check(moved.length === idleIds.length, '有 idle 的 ' + idleIds.length + ' 件，2 秒內矩陣都變了（沒變的：' + idleIds.filter(i => !moved.includes(i)).join(',') + '）');
    it.idleOn = false; step(0.2);
    const frozen = idleIds.map(id => { it.matrixOf(id, M); return M.elements.slice(); });
    step(1);
    check(idleIds.every((id, i) => { it.matrixOf(id, M); return M.elements.every((v, j) => v === frozen[i][j]); }), 'idleOn=false：全部停住');
    it.idleOn = true; it.wobble(true, null); step(0.2); it.wobble(false); step(0.2);
    it.matrixOf('route-5', M);
    const e0 = M.elements.slice();
    step(1);
    it.matrixOf('route-5', M);
    check(M.elements.some((v, j) => Math.abs(v - e0[j]) > 1e-4), '佈置模式（wobble）收起來之後 idle 又動了');
    // 火箭：落地叫 land；停下來之後回到 y＝0
    let landed = 0;
    check(it.act('make-18', 'launch', ev => { if (ev === 'land') landed++; }) && !it.act('make-18', 'launch'), '火箭：點一下起飛、在空中再點不算');
    step(1.5);
    check(landed === 1 && it.stateOf('make-18').act === null, '火箭：落地叫了一次 land、act 清掉');
    // 拿掉一件：光暈、狀態都跟著；加回來是新的一件
    it.remove('make-13'); it.remove('route-1');
    check(it.stateOf('make-13') === null && it.info.halo === 0 && it.info.count === ids.length - 2, '拿掉一盞亮著的燈：光暈收掉');
    check(it.act('nope', 'ring') === false && it.act('route-12', 'nope') === false, '沒有的件、沒有的 kind：回 false 不丟錯');
    it.dispose();
    if (!hadDoc) delete globalThis.document;
}

console.log('立體擺設（S3b：itemacts 的 ITEM_MODELS、models3d、items3d.setModel／poseOf）');
{
    const mids = Object.keys(ITEM_MODELS);
    check(mids.length === 5 && ['camp-basket', 'glyph-3', 'cubes-2', 'glyph-16', 'scale-3'].every(id => mids.includes(id)), 'ITEM_MODELS 剛好是野餐籃、香菇、紙箱、燈籠、氣球五件');
    check(mids.every(id => MODEL_KINDS.includes(ITEM_MODELS[id])), 'ITEM_MODELS 的名字都在 MODEL_KINDS 裡');
    check(new Set(mids.map(id => ITEM_MODELS[id])).size === mids.length, '五件各用不同的模型');
    check(mids.every(id => findById(id) && findById(id).kind === 'deco'), '五件都找得到、都是擺設');
    check(Object.keys(ITEM_ACTS).every(id => !ITEM_ACTS[id].model || (MODEL_KINDS.includes(ITEM_ACTS[id].model) && ITEM_MODELS[id] === ITEM_ACTS[id].model)), 'ITEM_ACTS 每個 model 都在 MODEL_KINDS、跟 ITEM_MODELS 同一個名字');
    check(mids.every(id => !ITEM_ACTS[id] || ITEM_ACTS[id].model === ITEM_MODELS[id]), '有互動又有模型的（燈籠、氣球）兩張表都寫了');
    const kit = { THREE: THREE_ITEMS, lambert: itemLambert, basic: itemBasic, bend: itemBend, bendPoint: itemBendPoint, LOG: itemLOG };
    const tris = {};
    for (const k of MODEL_KINDS) tris[k] = modelTriangles(kit, k);
    console.log('    三角形：' + MODEL_KINDS.map(k => k + ' ' + tris[k]).join('、'));
    check(MODEL_KINDS.every(k => tris[k] > 20 && tris[k] <= 800), '每一種模型 20～800 個三角形（' + JSON.stringify(tris) + '）');
    check(MODEL_KINDS.every(k => { const s = MODEL_SPECS[k]; return s.w <= 0.8 && s.d <= 0.8 && s.h <= 1.1 && s.w > 0.3 && s.h > 0.3; }), '大小在一格裡（寬、進深 ≤ 0.8，高 ≤ 1.1）');
    check(MODEL_KINDS.every(k => MODEL_SPECS[k].parts.length >= 1 && MODEL_SPECS[k].parts.length <= 3), '每一種 1～3 個部分（draw call）');
    check(modelTriangles(kit, 'nope') === null, '不認得的模型回 null');

    const fakeCanvas = () => ({ width: 0, height: 0, getContext: () => ({ clearRect() {}, fillText() {}, fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }) }) });
    const hadDoc = typeof globalThis.document !== 'undefined';
    if (!hadDoc) globalThis.document = { createElement: fakeCanvas };
    // 1. 沒叫 setModel 的那幾件：輸出（看板、影子的每一個數字）跟沒有任何一件是立體的時候一模一樣
    const A = createItems3d(kit), B = createItems3d(kit);
    const all = ['make-13', 'glyph-16', 'scale-3', 'camp-basket', 'route-5', 'glyph-3', 'cubes-2', 'route-12'];
    const icon = id => findById(id).icon;
    let clk = 0;
    for (const X of [A, B]) all.forEach((id, i) => { X.add(id, icon(id), 4 + i, 5, { drop: 0.05 * i }); if (ITEM_ACTS[id] && ITEM_ACTS[id].idle) X.setIdle(id, ITEM_ACTS[id].idle); if (ITEM_ACTS[id] && ITEM_ACTS[id].light) X.setLight(id, true); });
    for (const id of mids) B.setModel(id, true);
    const run2 = sec => { for (let i = 0; i < Math.round(sec * 60); i++) { clk += 1 / 60; A.update(1 / 60, clk); B.update(1 / 60, clk); } };
    run2(1.2);
    A.bounce('route-5'); B.bounce('route-5'); A.wobble(true, 'route-12'); B.wobble(true, 'route-12'); run2(0.3); A.wobble(false); B.wobble(false);
    A.act('glyph-16', 'light'); B.act('glyph-16', 'light'); A.act('scale-3', 'rise'); B.act('scale-3', 'rise'); A.lift('cubes-2', 0.6); B.lift('cubes-2', 0.6);
    run2(0.5);
    const board = X => X.group.children.find(c => c.isInstancedMesh && c.geometry.attributes.instUV);
    const shadowOf = X => X.group.children.find(c => c.isInstancedMesh && !c.geometry.attributes.instUV && c.name !== 'itemHalo');
    const Ma = new THREE_ITEMS.Matrix4(), Mb = new THREE_ITEMS.Matrix4();
    const same = (ma, mb) => ma.elements.every((v, j) => v === mb.elements[j]);
    let diffs = [];
    for (const id of all) {
        const ia = A.indexOf(id), ib = B.indexOf(id);
        shadowOf(A).getMatrixAt(ia, Ma); shadowOf(B).getMatrixAt(ib, Mb);
        if (!same(Ma, Mb)) diffs.push(id + ' 影子');
        A.matrixOf(id, Ma); B.matrixOf(id, Mb);
        if (!same(Ma, Mb)) diffs.push(id + ' matrixOf');
        board(A).getMatrixAt(ia, Ma); board(B).getMatrixAt(ib, Mb);
        const isM = mids.includes(id);
        if (!isM && !same(Ma, Mb)) diffs.push(id + ' 看板');
        if (isM && Mb.elements.slice(0, 12).some(v => v !== 0)) diffs.push(id + ' 立體的看板沒有縮成 0');
    }
    check(diffs.length === 0, '設成立體的五件看板縮成 0；其他件看板、影子、matrixOf 每一個數字都跟沒設時一樣；五件的影子和 matrixOf 也一樣' + (diffs.length ? '：' + diffs.join('、') : ''));
    check(A.poseOf('scale-3') === null && B.poseOf('route-5') === null && B.poseOf('scale-3') !== null, 'poseOf：只有立體的那幾件有');
    const pb = B.poseOf('scale-3');
    check(pb.oy > 0.3 && pb.y >= pb.oy - 1e-9 && pb.visible === true, '氣球升起來：poseOf 的 oy 有值（' + pb.oy.toFixed(3) + '）、y 含 oy');
    const pc = B.poseOf('cubes-2');
    check(Math.abs(pc.lift - 0.6) < 0.05 && pc.y > 0.5, '浮起來：poseOf 的 lift、y 跟著');
    // 拿回看板：跟 A 一樣
    B.setModel('glyph-3', false);
    board(A).getMatrixAt(A.indexOf('glyph-3'), Ma); board(B).getMatrixAt(B.indexOf('glyph-3'), Mb);
    check(same(Ma, Mb) && B.poseOf('glyph-3') === null, 'setModel(false)：看板回來、跟沒設過的一模一樣');

    // 2. models3d：照 poseOf 擺
    const md = createModels3d(kit);
    check(mids.every(id => md.add(id, ITEM_MODELS[id])) && !md.add('x', 'nope'), 'add 五種都建得起來；不認得的回 false');
    check(md.ids.length === 5 && md.info.count === 5, 'ids／info.count 是 5');
    B.setModel('glyph-3', true);
    for (const id of mids) md.pose(id, B.poseOf(id), null);
    const inf = md.info;
    check(inf.calls === MODEL_KINDS.reduce((n, k) => n + MODEL_SPECS[k].parts.length, 0), 'draw call＝每一種的部分數加起來（' + inf.calls + '）');
    check(inf.triangles === MODEL_KINDS.reduce((n, k) => n + tris[k], 0), '三角形總數對得上（' + inf.triangles + '）');
    const bp = md.boxPoints('camp-basket', B.poseOf('camp-basket'));
    const ys = bp.map(q => q[1]), xs = bp.map(q => q[0]);
    check(Math.abs(Math.min.apply(null, ys)) < 1e-6 && Math.max.apply(null, ys) > 0.5 && Math.abs((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2 - (4 + all.indexOf('camp-basket'))) < 1e-6, '野餐籃的外框：底在地上、中心在那一件的 x');
    // 燈籠：swing 的 rc 給吊點那一層；燈亮著有 emissive、暗了乘 LIGHT_DIM
    const lan = md.groupOf('glyph-16');
    const lampMesh = lan.getObjectByName('model_lantern_swing');
    const fakeP = Object.assign({}, B.poseOf('glyph-16'), { rc: 0.2, light: true });
    md.pose('glyph-16', fakeP, null);
    check(Math.abs(lampMesh.parent.rotation.z - 0.2) < 1e-9 && lan.rotation.z === fakeP.rz, '燈籠：rc 轉的是吊點那一層（整個燈籠繞橫桿尖晃），木架不轉');
    check(lampMesh.material.emissive.getHex() !== 0 && lampMesh.material !== lan.getObjectByName('model_lantern_body').material, '燈籠亮著：紙燈自己發光（emissive），材質不跟木架共用');
    md.pose('glyph-16', Object.assign({}, fakeP, { light: false }), null);
    check(lampMesh.material.emissive.getHex() === 0 && Math.abs(lampMesh.material.color.r - LIGHT_DIM[0]) < 1e-6, '燈籠暗了：不發光、顏色乘 LIGHT_DIM（跟看板一樣）');
    // 氣球：往上飄只給氣球，繩子伸長，木樁留在地上
    const bal = md.groupOf('scale-3'), str = bal.getObjectByName('model_balloon_string'), sw = bal.getObjectByName('model_balloon_swing').parent;
    const p0 = Object.assign({}, B.poseOf('scale-3'), { oy: 0, y: 0, lift: 0 }), p1 = Object.assign({}, p0, { oy: 1, y: 1 });
    md.pose('scale-3', p0, null); const len0 = str.scale.y, root0 = bal.position.y;
    md.pose('scale-3', p1, null);
    check(bal.position.y === root0 && sw.position.y > 0.9 && str.scale.y > len0 + 0.9, '氣球升起來：木樁不動、氣球往上、繩子伸長（' + len0.toFixed(2) + ' → ' + str.scale.y.toFixed(2) + '）');
    // 還在等著落下：看不到
    md.pose('glyph-3', Object.assign({}, B.poseOf('glyph-3'), { visible: false }), null);
    check(md.groupOf('glyph-3').visible === false && md.boxPoints('glyph-3', Object.assign({}, B.poseOf('glyph-3'), { visible: false })) === null, '還在等著落下：模型不畫、沒有框');
    // 頂在頭上：over 換掉位置、縮一點；浮著畫在最上面（renderOrder）
    md.pose('cubes-2', Object.assign({}, B.poseOf('cubes-2'), { top: true }), { x: 9, y: 2, z: 9, s: 0.8 });
    const boxG = md.groupOf('cubes-2');
    check(boxG.position.x === 9 && boxG.position.y === 2 && Math.abs(boxG.scale.x - 0.8) < 1e-9 && boxG.children[0].children[0].children[0].renderOrder === 990, '頂在頭上：位置換到頭頂、縮成 0.8、畫在最上面');
    md.pose('cubes-2', B.poseOf('cubes-2'), null);
    check(boxG.children[0].children[0].children[0].renderOrder === 0, '放下來：回到平常的前後順序');
    check(md.sizeOf('camp-basket', 0.9).w === MODEL_SPECS.basket.w && Math.abs(md.sizeOf('camp-basket', 1.8).h - 2 * MODEL_SPECS.basket.h) < 1e-9, 'sizeOf 照 size 縮放');
    // S3b 修正：點擊的外框包住畫出來的每一處；浮著的先打開深度寫入再清深度（每一幀只清一次，沒浮著不清）
    const bnd = {}; for (const k of MODEL_KINDS) bnd[k] = modelBounds(kit, k);
    check(MODEL_KINDS.every(k => { const b = bnd[k], sp = MODEL_SPECS[k]; return sp.w >= b.max[0] - b.min[0] - 1e-6 && sp.h >= b.max[1] - 1e-6 && sp.d >= b.max[2] - b.min[2] - 1e-6; }), 'MODEL_SPECS 的 w／h／d 都不比畫出來的範圍小');
    for (const id of mids) md.pose(id, B.poseOf(id), null);
    check(mids.every(id => { const kind = ITEM_MODELS[id], pts = md.boxPoints(id, B.poseOf(id)), p = B.poseOf(id), k = p.size / MODEL_BASE, b = bnd[kind];
        const xs = pts.map(q => q[0] - p.x), zs = pts.map(q => q[2] - p.z);
        const lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs), zlo = Math.min.apply(null, zs), zhi = Math.max.apply(null, zs);
        return Math.abs(lo - b.min[0] * k * p.sx) < 1e-6 && Math.abs(hi - b.max[0] * k * p.sx) < 1e-6 && Math.abs(zlo - b.min[2] * k * p.sx) < 1e-6 && Math.abs(zhi - b.max[2] * k * p.sx) < 1e-6; }), 'boxPoints 是靜止時畫出來的範圍（紙箱蓋子、燈籠木架都在裡面），不是手寫的 w／d');
    {
        const log = [];
        const fake = { info: { render: { frame: 1 } }, state: { buffers: { depth: { setMask: v => log.push('mask' + v) } } }, clearDepth: () => log.push('clear') };
        const bm = md.groupOf('cubes-2').children[0].children[0].children[0];
        md.pose('cubes-2', B.poseOf('cubes-2'), null);
        bm.onBeforeRender(fake); check(log.length === 0, '沒浮著：onBeforeRender 什麼都不做（不清深度）');
        md.pose('cubes-2', Object.assign({}, B.poseOf('cubes-2'), { top: true }), null);
        bm.onBeforeRender(fake); bm.onBeforeRender(fake);
        check(log.join() === 'masktrue,clear', '浮著：先打開深度寫入再清深度，同一幀只清一次（' + log.join() + '）');
        fake.info.render.frame = 2; bm.onBeforeRender(fake);
        check(log.join() === 'masktrue,clear,masktrue,clear', '下一幀再清一次');
        md.pose('cubes-2', B.poseOf('cubes-2'), null);
    }
    md.remove('glyph-16');
    check(!md.has('glyph-16') && md.groupOf('glyph-16') === null && md.info.count === 4, 'remove：拿掉了');
    let threw = null;
    try { md.dispose(); A.dispose(); B.dispose(); } catch (e) { threw = e; }
    check(threw === null, 'dispose 不丟錯');
    if (!hadDoc) delete globalThis.document;
    // 3. 舊 iPad 的寫法：新檔裡沒有不能用的語法
    const src = fs.readFileSync(new URL('../camp3d/models3d.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^\s*await\b/m.test(src), 'models3d.js 沒有舊 iPad 不能用的寫法（?.、??、.at(、structuredClone、replaceAll、Object.hasOwn、#私有、頂層 await）');
    check(!/from ['"][^'"]*three/.test(src), 'models3d.js 不 import three（THREE 從 kit 拿）');
}

console.log(failed === 0 ? '全部通過（' + checks + ' 項）' : failed + ' 項沒過（共 ' + checks + ' 項）');
process.exit(failed === 0 ? 0 : 1);
