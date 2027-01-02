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
import { mergeBundles, sameBundle, cleanBundle, totalStars, exportText, importText, spotStamp, spotWhere } from '../savemerge.js';
import { parseWords, buildQuestion, blanked, WEEK_MAX, WEEK_CHOICES } from '../games/weekwords.js';
import { FINDS, STARTERS, STARTER_CELLS, ownedDeco, findById, FIND_LIMITS, ISLANDS, findFor, ownedFinds, nextFind, factVisible, quizFinds, progressLine, diary } from '../finds.js';
import { metKey, friendToday, whereWord, memories, pickMemory } from '../friends.js';
import { STORIES, STORY_LIMIT, revealPoints, revealed, justRevealed, storyDone } from '../story.js';
import { LETTERS, PLANT } from '../letters.js';
import { dayKey, pickTasks, POOL, hash, bottleIndex } from '../today.js';
import { clampSpot, scaleAt, freeSpot, depthOrder, nearSide } from '../campmodel.js';
import { GAMES_COUNT } from './gamecount.mjs';
import { CAMP_MAP, LEGEND, TILE } from '../campmap.js';
import * as Grid from '../campgrid.js';
import { decorateHint, bagHint, greetings, starterNote, starterAlso, starterWhere, welcomeExtra, FIXED_HINT } from '../camphints.js';
import { planStarters } from '../starterplan.js';
import { ITEM_PLAYS, ITEM_ACTS, IDLE_KINDS, TAP_KINDS, SFX_NAMES, ITEM_MODELS } from '../itemacts.js';
import { createModels3d, MODEL_KINDS, MODEL_SPECS, MODEL_BASE, modelTriangles, modelBounds } from '../camp3d/models3d.js';
import * as THREE_ITEMS from '../../../../vendor/three.module.min.js';
import { basic as itemBasic, lambert as itemLambert, bend as itemBend, bendPoint as itemBendPoint, LOG as itemLOG } from '../camp3d/bend.js';
import { createItems3d, LIGHT_DIM } from '../camp3d/items3d.js';
import { groundFromRay, groundFromRayAt, pickBoxes, clampTarget, bendFlat } from '../camp3d/pick3d.js';
import { createWalker, nearest, FACE_ANGLE } from '../camp3d/walker.js';
import { footBlocked } from '../campgrid.js';
import { HUT, HUT_YARD, INDOOR_MAX, makeHutMap, planEvictions, planIndoorEvictions, HUT_WALLS, HUT_FLOORS, hutStyleOf, indoorWhy, indoorFree } from '../hutplan.js';
import { WALLS as HUT3D_WALLS, FLOORS as HUT3D_FLOORS, HUT_DEFAULT } from '../camp3d/hut3d.js';
import { cleanGarden, mergeGarden, cleanHut, mergeHut, GARDEN_LIMITS } from '../savemerge.js';
import * as Garden from '../garden.js';
import { ambientSpots, pickTarget, nearSolid, solidDist, segmentClear, segmentOut, fleeTarget, blockersOf, hiddenAt, waterClearance, createAmbient3d, COUNTS as AMBIENT_COUNTS } from '../camp3d/ambient3d.js';
import { addTris, solidField, fieldTop, liftField, liftAt, leafAt, leafPathClear, birdLane, LEAF_FALL, BIRD_LANES } from '../camp3d/ambient3d.js';     // S9
import { colorDelta, colorGap, PERCH_GAP } from '../camp3d/ambient3d.js';     // S9 補：停著的蝴蝶看得出來
import * as Notes from '../music/notes.js';       // 營地樂器 S1
import { createVoice, VOICES, pianoDecay2, clarinetRegion } from '../music/synth.js';
import * as Clar from '../music/clarinetdata.js';    // 營地樂器 S2
import { createSettle, QUIET_MS, MAX_MS } from '../music/settle.js';
import * as Lay from '../music/layouts.js';
import { createHut } from '../camp3d/hut3d.js';                     // S9：小鳥、落葉不穿過小屋（Node 裡建真的小屋量）
import { createProps, createPlaces } from '../camp3d/props3d.js';   // S9
import { createFlowers } from '../camp3d/flowers3d.js';             // S9：蝴蝶停花（Node 裡建真的花）
import { treePlan } from '../camp3d/treeplan.js';                    // 營地天空與森林 N1
import { mergeTreeParts } from '../camp3d/props3d.js';
import { createSky3d, skyLine, eagleAt, EAGLE } from '../camp3d/sky3d.js';
import { CAMS as CAM_SETS } from '../camp3d/camera3d.js';
import { addMaze, mazeLevel, parseMazes, removeMaze, wonMaze } from '../mazes.js';
import { NATURE, NATURE_CHECKED, natureVisible } from '../naturedata.js';     // 可以點的動植物 N3
import { FIXED_NATURE, fixedNature, natureSkips } from '../naturerules.js';
import { createNature3d } from '../camp3d/nature3d.js';
import { natureLine, NATURE_WAIT } from '../camphints.js';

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

console.log('題目本（自己出的迷宮）');
{
    const A = ['>.....', '......', '......', '.....G'], B = ['>....G', '......', '......', '......'];
    let r = addMaze([], A, 4, 'mom');
    check(r.id === 1 && r.list.length === 1 && r.list[0].by === 'mom' && r.list[0].best === 0, '存一題');
    check(addMaze(r.list, A, 4, 'dad').why === 'same', '一模一樣的不重複存');
    r = addMaze(r.list, B, 1, 'dad');
    check(r.list[0].id === 2 && r.list[1].id === 1, '新的排前面');
    check(JSON.stringify(parseMazes(JSON.stringify(r.list))) === JSON.stringify(r.list), '存了讀回來一樣');
    check(parseMazes('壞的').length === 0 && parseMazes('{}').length === 0 && parseMazes(JSON.stringify([{ id: 1, rows: ['x'], par: 2 }, null, r.list[0]])).length === 1, '壞掉的題目丟掉');
    const won = wonMaze(wonMaze(r.list, 1, 6), 1, 5);
    check(won[1].best === 5 && won[0].best === 0 && wonMaze(won, 1, 7)[1].best === 5, '只記最少的');
    check(removeMaze(r.list, 2).length === 1 && mazeLevel(r.list[1]).par === 4 && mazeLevel(r.list[1]).title === '媽媽出的一關', '拿掉、變成一關');
    let full = [];
    for (let i = 0; i < 12; i++) full = addMaze(full, [A[0], A[1], '.'.repeat(i % 6) + '#' + '.'.repeat(5 - i % 6), (i < 6 ? '#....' : '.....') + 'G'], 4, 'me').list;
    check(full.length === 12 && addMaze(full, B, 1, 'me').why === 'full', '滿了不擠掉舊的');
}
console.log('島上的朋友');
{
    const map = Grid.parseMap(CAMP_MAP), met = {}, isMet = id => !!met[id];
    const isl = (make, glyph) => [{ game: 'make', cleared: make }, { game: 'glyph', cleared: glyph }];
    check(friendToday(isl(0, 0), isMet, {}, '2027-01-02') === null, '一關都沒過：沒有朋友');
    check(JSON.stringify(friendToday(isl(1, 0), isMet, {}, '2027-01-02')) === '{"game":"make","first":true}', '過了一關，那座島的朋友就來');
    met.make = true;
    check(friendToday(isl(1, 1), isMet, { met_make: '1' }, '2027-01-02').game === 'glyph', '又過了別座島：還沒認識的先來');
    met.glyph = true;
    for (let d = 1; d <= 9; d++) {
        const f = friendToday(isl(1, 1), isMet, { met_make: '1', met_glyph: '2' }, '2027-01-0' + d);
        check(f.game === 'glyph' && !f.first, '今天剛認識的留到今天結束');
    }
    const who = new Set();
    for (let d = 10; d < 30; d++) who.add(friendToday(isl(3, 3), isMet, {}, '2027-01-' + d).game);
    check(who.size === 2, '認識過的照日期輪流來');
    check(ISLANDS.every(g => /^[a-z0-9_]{1,24}$/.test(metKey(g))), '認識過的鑰匙存檔認得（不會被洗掉）');
    check(ISLANDS.every(g => STORIES[g].who.meet && Array.from(STORIES[g].who.meet).length <= 40 && STORIES[g].who.meet.indexOf(STORIES[g].who.name.slice(-2)) >= 0), '每位朋友第一次見面都有自我介紹');
    check(whereWord(map, 12, 9) === '營火旁邊' && whereWord(map, 10, 6) === '帳篷旁邊' && whereWord(map, 8, 14) === '水邊' && whereWord(map, 7, 11) === '營地裡', '擺設在什麼旁邊：' + [whereWord(map, 12, 9), whereWord(map, 10, 6), whereWord(map, 8, 14), whereWord(map, 7, 11)].join());
    check(memories({}).length === 0 && pickMemory([], 'a', 0) === '', '沒做過的事不會亂說');
    const all = memories({ deco: { name: '燈籠', where: '水邊' }, flower: '向日葵', level: '加加看', indoor: '披薩' });
    check(all.length === 4 && all[0] === '你的「燈籠」放在水邊，真好看！' && new Set([0, 1, 2, 3].map(i => pickMemory(all, 'k', i))).size === 4, '多點幾下會換一句');
    const src = fs.readFileSync(new URL('../friends.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    check(!/yesterday|streak|好久|好感/.test(src), 'friends.js 裡沒有催人回來的話');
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
    const want = Grid.spotOfCell(map, 12, 10);        // 2026-12-28 修正 5：原本用 (10,3)，那一格變成 bedA 的站位（不能擺），換一格空草地
    const clash = Grid.resolveItems(map, [{ id: 'a', u: want.u, v: want.v, at: 10 }, { id: 'b', u: want.u, v: want.v, at: 20 }]);
    check(clash.cells.b.c === 12 && clash.cells.b.r === 10 && (clash.cells.a.c !== 12 || clash.cells.a.r !== 10) && clash.moved.join() === 'a', '同一格：比較晚擺的留下來，另一件挪到旁邊');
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
    // 營地小屋與種花 S8：groundFromRayAt——高 h 的那一層（花圃的土面）：隨機鏡頭朝「彎過的 (x, h, z)」射，要反解回 (x, z)；h ≤ 0 跟 groundFromRay 一樣
    {
        let n = 0, bad = 0, worstH = 0, same = true;
        for (let t = 0; t < 3000 && n < 200; t++) {
            const logZ = rr(-5, 25), R = rr(8, 45), LM = 1.45, h = rr(0.05, 0.4);
            const cam = { x: rr(-10, 40), y: rr(4, 24), z: logZ + rr(2, 20) };
            const fx = rr(-10, 40), fz = logZ + rr(-1.2, 1.2) * R, p = bendFlat(fx, h, fz, logZ, R, LM);
            if ((p.y + R) * (cam.y - p.y) + (p.z - logZ) * (cam.z - p.z) <= 1e-3) continue;
            n++;
            const d = { x: p.x - cam.x, y: p.y - cam.y, z: p.z - cam.z };
            const hit = groundFromRayAt(cam, d, h, logZ, R, LM);
            if (!hit) { bad++; continue; }
            worstH = Math.max(worstH, Math.abs(hit.x - fx), Math.abs(hit.z - fz));
            const g0 = groundFromRay(cam, d, logZ, R, LM), g1 = groundFromRayAt(cam, d, 0, logZ, R, LM);
            if (JSON.stringify(g0) !== JSON.stringify(g1)) same = false;
        }
        check(n === 200 && bad === 0 && worstH < 1e-6, 'groundFromRayAt：200 組隨機鏡頭打高 h 的那一層，來回誤差 < 1e-6（最大 ' + worstH.toExponential(2) + '、沒解 ' + bad + '）');
        check(same, 'groundFromRayAt：h = 0 跟 groundFromRay 一模一樣');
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
        // 正對著營火推（2027-01-01 試玩：開機往右拖卡在營火前面）：自己從旁邊讓過去；正對整排樹照舊停住，也不會左右抖
        for (const [dir, from] of [[[1, 0], [11.5, 8.5]], [[1, 0.15], [11.5, 8.5]], [[1, 0], [11.5, 8.35]], [[-1, 0], [15.5, 8.5]], [[0, 1], [13.5, 10.5]]]) {
            const wa = createWalker(map, () => ({})); wa.place(from[0], from[1]); wa.steer(dir[0], dir[1]);
            let bad = false; for (let i = 0; i < 240; i++) { wa.step(1 / 60); if (footBlocked(map, {}, wa.x, wa.y)) bad = true; }
            const past = dir[1] === 1 ? wa.y < 8 : dir[0] > 0 ? wa.x > 14.5 : wa.x < 12.5;
            check(past && !bad, '正對營火推 ' + JSON.stringify([dir, from]) + '：繞過去、不穿過去（到 ' + wa.x.toFixed(2) + ',' + wa.y.toFixed(2) + '）');
        }
        {
            const wa = createWalker(map, () => ({})); wa.place(1.5, 9.5); wa.steer(-1, 0);
            for (let i = 0; i < 120; i++) wa.step(1 / 60);
            const y = wa.y; let shake = 0; for (let i = 0; i < 60; i++) { wa.step(1 / 60); shake = Math.max(shake, Math.abs(wa.y - y)); }
            check(wa.x > 1 && shake < 1e-6, '正對整排樹推：停住、不抖');
        }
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
    {   // 營地小屋 S3：setMap 換成室內的地圖——門外那一格走得進室內、室內的每一格空的都走得到、推搖桿出不了牆；換回戶外又走不進去
        const hm = makeHutMap(map), w = createWalker(map, getOcc);
        w.place(HUT.out[0] + 0.5, HUT.out[1] + 0.5);
        w.walkToPoint({ x: 19.5, y: 4.5 });
        let stepIn = false;
        const inHut = (x, y) => x >= HUT_YARD.c && x < HUT_YARD.c + HUT_YARD.cols && y >= HUT_YARD.r && y < HUT_YARD.r + HUT_YARD.rows;
        for (let i = 0; i < 400; i++) { w.step(0.05); if (inHut(w.x, w.y)) stepIn = true; }
        check(!stepIn && !inHut(w.x, w.y), 'walker.setMap：戶外的地圖點小屋中間，繞到旁邊、不會走進小屋（小屋是 solid；停在 ' + w.x.toFixed(1) + ',' + w.y.toFixed(1) + '）');
        w.stop(); w.place(HUT.out[0] + 0.5, HUT.out[1] + 0.5);
        w.setMap(hm);
        check(w.map === hm, 'walker.setMap：map 換過去了');
        let reached = 0, total = 0, outside = false;
        for (let r = HUT_YARD.r; r < HUT_YARD.r + HUT_YARD.rows; r++) for (let c = HUT_YARD.c; c < HUT_YARD.c + HUT_YARD.cols; c++) {
            total++;
            w.goTo({ c, r });
            for (let i = 0; i < 400 && (w.path || w.walking); i++) {
                w.step(0.05);
                const cc = Math.floor(w.x), rr = Math.floor(w.y);
                if (!((cc >= HUT_YARD.c && cc < HUT_YARD.c + HUT_YARD.cols && rr >= HUT_YARD.r && rr < HUT_YARD.r + HUT_YARD.rows) || (cc === HUT.out[0] && rr === HUT.out[1]))) outside = true;
            }
            if (Math.abs(w.x - c - 0.5) < 1e-6 && Math.abs(w.y - r - 0.5) < 1e-6) reached++;
        }
        check(reached === total && !outside, 'walker.setMap：室內 ' + total + ' 格都走得到（' + reached + '）、路上沒有出小屋');
        const pushes = [[16.5, 4.5, -1, 0], [21.5, 4.5, 1, 0], [19.5, 2.5, 0, 1], [16.5, 7.5, 0, -1]];
        let inWall = true;
        for (const p of pushes) {
            w.stop(); w.place(p[0], p[1]); w.steer(p[2], p[3]);
            for (let i = 0; i < 60; i++) w.step(0.05);
            w.steer(0, 0);
            if (!(w.x > 16 && w.x < 22 && w.y > 2 && w.y < 8)) inWall = false;
        }
        check(inWall, 'walker.setMap：在室內四面推搖桿都出不了牆');
        w.setMap(map); w.stop(); w.place(HUT.out[0] + 0.5, HUT.out[1] + 0.5); w.steer(0, 1);
        for (let i = 0; i < 40; i++) w.step(0.05);
        w.steer(0, 0);
        check(w.y > 8, 'walker.setMap：換回戶外的地圖，門外推搖桿往上走不進去（進去是畫面決定的）');
        check(w.setMap(null) === undefined && w.map === map, 'walker.setMap(null)：不換');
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

console.log('基本擺設（新存檔送的五件）');
{
    const map = Grid.parseMap(CAMP_MAP);
    check(STARTERS.length === 5 && STARTERS.map(f => f.id).join() === 'camp-basket,camp-flower,camp-boots,camp-piano,camp-clarinet', '基本擺設五件（原本三件，2026-12-30 加直立鋼琴、單簧管）');
    const ids = STARTERS.map(f => f.id), finds = new Set(FINDS.map(f => f.id));
    check(new Set(ids).size === 5 && ids.every(id => !finds.has(id) && /^[a-z0-9-]{1,32}$/.test(id)), '基本擺設的 id 不重複、不跟任何一關的撞、符合存檔認的格式');
    check(STARTERS.every(f => f.kind === 'deco' && f.starter && f.icon && !f.wear && !f.quiz), '基本擺設都是擺設、有圖、沒有考考你');
    check(STARTERS.every(f => f.name.length <= FIND_LIMITS.name && f.fact.length <= FIND_LIMITS.fact && f.ask.length <= FIND_LIMITS.ask), '基本擺設的名字、事實、問話沒超過字數');
    check(STARTERS.every(f => factVisible(f, false)), '基本擺設的事實直接顯示（不用等大人看過）');
    const icons = new Set(FINDS.map(f => f.icon).filter(Boolean));
    check(STARTERS.every(f => !icons.has(f.icon)) && new Set(STARTERS.map(f => f.icon)).size === 5, '基本擺設的圖跟現有每一關的擺設都不重複');
    check(FINDS.length === 142 && ownedFinds(() => 0).length === 0, '基本擺設不在 FINDS 裡：關卡的發現還是 142 筆、沒過關是 0 件');
    check(STARTERS.every(f => findById(f.id) === f), 'findById 找得到基本擺設');
    check(ownedDeco(() => 0).map(f => f.id).join() === ids.join(), '什麼都沒過：營地上只有這五件');
    const stars = (g, l) => (g === 'make' && l === 0) || (g === 'glyph' && l === 0) ? 3 : 0;
    check(ownedDeco(stars).length === 7 && ownedDeco(stars).slice(5).map(f => f.id).join() === 'make-1,glyph-1', '過了兩關：五件加上帶回來的兩件，每過一關一定多一件');
    // 約定的格子
    const cells = STARTERS.map(f => STARTER_CELLS[f.id]);
    check(cells.every(c => c && Grid.placeable(map, c[0], c[1])), '五件約定的格子都在院子裡、擺得下');
    check(new Set(cells.map(c => c.join())).size === 5, '五個格子不重複');
    const o = {};
    let ok = true;
    for (const f of STARTERS) {
        const c = Grid.starterCell(map, o, STARTER_CELLS[f.id]);
        if (!c || c.c !== STARTER_CELLS[f.id][0] || c.r !== STARTER_CELLS[f.id][1]) ok = false; else o[c.c + ',' + c.r] = f.id;
    }
    check(ok, '空的營地：五件各自擺在約定的格子');
    check(!Grid.whyNot(map, {}, cells[0][0], cells[0][1]) && Object.keys(o).length === 5, '五件擺下去之後，家和每個固定物的路還是通的');
    let reach = true;
    for (const id of Object.keys(map.places)) { const st = map.places[id].stand; if (!Grid.findPath(map, o, { x: map.home.c + 0.5, y: map.home.r + 0.5 }, { c: st[0], r: st[1] })) reach = false; }
    check(reach, '五件擺下去之後，家走得到每個固定物');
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
    check(r.placed.length === 5 && r.bagged.length === 0 && r.placed.every(p => p.atWant && p.cell.c + ',' + p.cell.r === wantOf(p.find)), '全新存檔：五件各放在約定的格子');
    check(r.placed.every(p => { const s = Grid.spotOfCell(map, p.cell.c, p.cell.r); return p.u === s.u && p.v === s.v; }), '回的 (u, v) 就是那一格的中心');
    // 已經有位置的不動、不重複送（含已經在背包裡的）
    r = plan({ hasSpot: id => id === 'camp-basket' || id === 'camp-flower' });
    check(r.placed.map(p => p.find.id).join() === 'camp-boots,camp-piano,camp-clarinet' && r.bagged.length === 0, '已經有其中兩件（一件在地上、一件在背包）：只補另外那三件');
    // 營地樂器 S5：舊存檔只有舊的三件（各在約定的格子）→ 只補樂器兩件，放在約定的格子，不擠到舊的
    const OLD3 = ['camp-basket', 'camp-flower', 'camp-boots'], occOld = {};
    for (const id of OLD3) occOld[STARTER_CELLS[id].join()] = id;
    r = plan({ hasSpot: id => OLD3.indexOf(id) >= 0, occ: occOld, count: 3 });
    check(r.placed.map(p => p.find.id).join() === 'camp-piano,camp-clarinet' && r.bagged.length === 0 && r.placed.every(p => p.atWant && !occOld[p.cell.c + ',' + p.cell.r]), '舊存檔只有舊的三件：只補直立鋼琴和單簧管，各在約定的格子，舊的三件不動');
    r = plan({ hasSpot: id => OLD3.indexOf(id) >= 0, occ: occOld, count: Grid.GROUND_MAX });
    check(r.placed.length === 0 && r.bagged.map(f => f.id).join() === 'camp-piano,camp-clarinet', '舊存檔地上滿了：樂器兩件進背包');
    r = plan({ hasSpot: () => true });
    check(r.placed.length === 0 && r.bagged.length === 0, '五件都有位置：什麼都不補、不重複送');
    // 想放的格子被佔了：換最近的；而且那一件算「不在約定的格子」
    const first = STARTER_CELLS['camp-basket'];
    r = plan({ occ: { [first.join()]: 'make-1' } });
    const basket = r.placed.find(p => p.find.id === 'camp-basket');
    check(basket && !basket.atWant && Math.abs(basket.cell.c - first[0]) <= 1 && Math.abs(basket.cell.r - first[1]) <= 1 && r.placed.filter(p => p.atWant).length === 4, '約定的格子被別的擺設佔了：換到旁邊，atWant＝false，其他四件照舊');
    check(new Set(r.placed.map(p => p.cell.c + ',' + p.cell.r)).size === 5 && !r.placed.some(p => p.cell.c + ',' + p.cell.r === first.join()), '五件不會放同一格、也不會放在被佔的那一格');
    // 地上已經 80 件：全部進背包
    r = plan({ count: Grid.GROUND_MAX });
    check(r.placed.length === 0 && r.bagged.length === 5, '地上已經滿了（80 件）：五件都進背包');
    r = plan({ count: Grid.GROUND_MAX - 2 });
    check(r.placed.length === 2 && r.bagged.map(f => f.id).join() === 'camp-boots,camp-piano,camp-clarinet', '地上只剩兩個位置：前兩件放地上、後面三件進背包');
    // 院子全滿：進背包
    const full = {};
    for (let rr = 0; rr < map.rows; rr++) for (let c = 0; c < map.cols; c++) if (Grid.placeable(map, c, rr)) full[c + ',' + rr] = 'x';
    r = plan({ occ: full });
    check(r.placed.length === 0 && r.bagged.length === 5, '院子都被佔滿：五件都進背包');
    // 不改傳進來的 occ；非基本擺設忽略
    const occ0 = { '1,1': 'z' };
    plan({ occ: occ0 });
    check(JSON.stringify(occ0) === '{"1,1":"z"}', '不會改到傳進來的 occ');
    r = plan({ starters: [{ id: 'make-1', name: '不是基本款' }].concat(STARTERS) });
    check(r.placed.length === 5 && !r.placed.some(p => p.find.id === 'make-1'), '沒有 starter 記號的（一般過關帶回的）擺設不在這裡處理');
    check(cellsOf(plan()) === cellsOf(plan()), '同樣的輸入每次同樣的結果');
}

console.log('基本擺設跟多台裝置合併（人動過的安排永遠贏）');
{
    const map = Grid.parseMap(CAMP_MAP);
    const spot = (c, r, at) => Object.assign(Grid.spotOfCell(map, c, r), { at });
    const bundle = camp => ({ v: 2, progress: {}, look: null, lookAt: 0, world: { camp, seen: [], days: {}, queue: {} } });
    const T = 1700000000000;
    // 新裝置 B 第一次開營地：照真的流程算出五件放哪、用 spotStamp 記時間（自動送的記 0）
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
    check(Object.keys(B.world.camp).length === 5 && Object.keys(B.world.camp).every(id => B.world.camp[id].at === 0) && B.world.camp['camp-basket'].u === Grid.spotOfCell(map, 10, 9).u, '（前提）B 自動送的五件時間是 0、basket 在 (10,9)');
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
    check(Object.keys(mm3.world.camp).length === 5 && Object.keys(mm3.world.camp).every(id => mm3.world.camp[id].at === 0), '兩邊都只是自動送：合起來時間還是 0（沒有人把它變成「人動過」）');
    check(sameBundle(mergeBundles(mergeBundles(B, B3), B2), mergeBundles(B, mergeBundles(B3, B2))), '三份自動送的合併：先合哪兩份都一樣（結合）');
    // 人動過一件之後，那件就贏過自動送的
    const moved = bundle({ 'camp-flower': spot(15, 12, T + 3) });
    const mm5 = mergeBundles(B, moved);
    check(mm5.world.camp['camp-flower'].at === T + 3 && mm5.world.camp['camp-basket'].at === 0, '人搬過 flower：它贏過自動送的，其他還是自動送的');
    // 營地樂器 S5：樂器兩件也一樣——人搬過鋼琴、把單簧管收進背包，贏過另一台自動送的（兩個方向）
    const inst = bundle({ 'camp-piano': spot(5, 11, T + 4), 'camp-clarinet': { bag: 1, at: T + 6 } });
    const mi = mergeBundles(B, inst), mj = mergeBundles(inst, B);
    check(sameBundle(mi, mj) && JSON.stringify(mi.world.camp['camp-piano']) === JSON.stringify(inst.world.camp['camp-piano']) && mi.world.camp['camp-clarinet'].bag === 1 && mi.world.camp['camp-clarinet'].at === T + 6 && mi.world.camp['camp-basket'].at === 0, '人搬過鋼琴、把單簧管收進背包：兩個方向合併都贏過自動送的');
}

console.log('營地的提示字');
{
    check(decorateHint(3, 0).includes('拖') && decorateHint(0, 0).includes('出發') && !decorateHint(0, 0).includes('拖'), '佈置的提示：有東西叫人拖；什麼都沒有叫人去出發、不叫人拖');
    check(decorateHint(0, 2).includes('背包') && !decorateHint(0, 2).includes('出發'), '佈置的提示：地上沒東西、背包有：叫人去背包拿');
    check(bagHint(0, 0).includes('出發') && bagHint(0, 0) === decorateHint(0, 0), '空背包、地上也沒東西：跟佈置同一句，指向出發');
    check(bagHint(2, 0).includes('佈置') && bagHint(2, 1).includes('放回'), '空背包但地上有東西：舊的那句；背包有東西：叫人點一樣放回');
    check(bagHint(2, 1, true).includes('小屋') && !bagHint(2, 1, true).includes('營地'), '在小屋裡開背包：說放進小屋');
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
    const P1 = { id: 'camp-piano', name: '琴' }, plays = id => id === 'camp-piano';
    check(starterNote([P1], [], 'front', plays).endsWith('點一下就能彈。') && starterNote([A1, P1], [B1], 'ground', plays).endsWith('點一下就能彈。') && !starterNote([A1], [B1], 'front', plays).includes('彈') && !starterNote([P1], [], 'front').includes('彈'), '補的東西裡有可以彈的樂器：多接「點一下就能彈。」；沒有就不接');
    check(starterNote([], [P1], 'ground', plays).endsWith('擺出來以後，點一下就能彈。') && starterNote([], [P1], 'ground', plays).includes('按「背包」'), '樂器進了背包：說擺出來以後才能彈');
    const real = STARTERS.filter(f => ITEM_PLAYS[f.id]);
    check(starterNote(real, [], 'front', id => !!ITEM_PLAYS[id]) === '營地多了「直立鋼琴」、「單簧管」。放在帳篷前面。想搬去別的地方就按「佈置」。點一下就能彈。', '舊存檔補樂器兩件時實際念的那一句');
    check(starterAlso([], []) === '' && starterAlso([A1, B1], []).includes('營地也多了「甲」、「乙」') && starterAlso([A1], [B1]).includes('「乙」在背包裡') && starterAlso([A1, B1, C1], []).length <= 24, '帶回新東西時補的那一小句：沒補就空、有補就提到名字、很短');
    check(welcomeExtra(2, 0).includes('佈置') && welcomeExtra(0, 3).includes('按「背包」') && welcomeExtra(0, 0) === '', '歡迎詞後面那一小句：有放在地上叫人佈置、全進背包叫人按背包、都沒有就空');
    // 2026-12-30 收尾：歡迎詞、「帶回來了」那兩條路也講得到可以彈
    check(welcomeExtra([A1, P1], [], plays) === '地上先放了幾樣小東西，按「佈置」就能搬著玩。樂器點一下就能彈。', '歡迎詞：地上先放的裡面有樂器，多接「樂器點一下就能彈。」');
    check(welcomeExtra([], [A1, P1], plays) === '背包裡先放了幾樣小東西，按「背包」就能拿出來。樂器擺出來以後，點一下就能彈。' && welcomeExtra([A1], [P1], plays) === '地上先放了幾樣小東西，按「佈置」就能搬著玩。樂器擺出來以後，點一下就能彈。', '歡迎詞：樂器只在背包裡，說擺出來以後才能彈');
    check(welcomeExtra([A1, B1], [C1], plays) === welcomeExtra(2, 1) && !welcomeExtra([A1], [], plays).includes('彈') && !welcomeExtra([P1], []).includes('彈') && welcomeExtra([], [], plays) === '', '歡迎詞：沒有樂器（或沒給 plays）不提彈；沒補就空');
    check(starterAlso([A1, P1], [], plays) === '營地也多了「甲」、「琴」。點一下就能彈。' && starterAlso([A1], [P1], plays) === '營地也多了「甲」、「琴」，其中「琴」在背包裡。擺出來以後，點一下就能彈。', '同時有帶回新東西：補的裡面有樂器也講得到可以彈；在背包裡就說擺出來以後');
    check(!starterAlso([A1, B1], [C1], plays).includes('彈') && !starterAlso([P1], []).includes('彈') && starterAlso([], [], plays) === '', '同時有帶回新東西：沒有樂器不提彈；沒補就空');
    check([welcomeExtra([P1], [], plays), welcomeExtra([], [P1], plays), welcomeExtra([A1], [P1], plays)].every(t => t.length <= 42), '歡迎詞多接了樂器那半句還是不長');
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
    let bad = 0, wentHome = 0;
    // 2026-12-28（營地小屋與種花 S9）：ambient 實際用的地圖是 softBeds（花圃不算擋路），這一項改拿它測
    const bmap = Grid.softBeds(amap);
    for (let i = 0; i < 1000; i++) {
        const around = { x: 2 + rnd() * 24, y: 1 + rnd() * 14 };
        const p = pickTarget(rnd, around, bmap);
        const c = Math.floor(p.x), r = Math.floor(p.z);
        // 2026-12-27（營地小屋與種花 S1）：右上角現在是小屋＋石頭迷宮＋石板地，附近 24 次都挑不到草地時照設計回家那一格（泥地），
        // 那不是挑錯，分開數；挑到的點照舊一個都不能錯。回家的一定要剛好是家那一格的中心（遊戲裡有帶 from，挑不到是原地不動）
        if (p.x === bmap.home.c + 0.5 && p.z === bmap.home.r + 0.5) { wentHome++; continue; }
        if (!Grid.inYard(bmap, c, r) || bmap.ground[r][c] !== 'grass' || bmap.solid[c + ',' + r] || !Number.isFinite(p.x + p.z)) bad++;
    }
    check(bad === 0, 'pickTarget：一千次挑到的點都落在院子裡的草地上、不是擋路的格子（壞了 ' + bad + ' 次）');
    // S1 放寬成 ≤ 20（花圃算擋路時量到 14）；S9 換成 softBeds 之後量到 11＝只有小屋那一角（S1 量過「只有小屋」也是 11），門檻收回到量到的值
    check(wentHome <= 11, 'pickTarget：附近挑不到、回家那一格的不超過 11 次（' + wentHome + ' 次；舊地圖是 0，多的都在小屋那一角）');
    const home = pickTarget(() => 0.5, { x: -50, y: -50 }, amap);
    check(home.x === amap.home.c + 0.5 && home.z === amap.home.r + 0.5, 'pickTarget：附近挑不到就回家那一格');
    check(AMBIENT_COUNTS.butterfly === 5 && AMBIENT_COUNTS.spark === 8 && AMBIENT_COUNTS.sparkPool === 16 && AMBIENT_COUNTS.smoke === 3 && AMBIENT_COUNTS.leaf === 4 && AMBIENT_COUNTS.ripple === 5 && AMBIENT_COUNTS.bird === 2, '數量表：5／8（池 16）／3／4／5／2');
    // ---- S4 修正（2026-12-26）：路徑不穿固定物、波紋整圈在水上、落葉落在看得到的地方、小鳥跟著鏡頭 ----
    const isWater = (x, z) => amap.ground[Math.max(0, Math.min(amap.rows - 1, Math.floor(z)))][Math.max(0, Math.min(amap.cols - 1, Math.floor(x)))] === 'water';
    const ringOnWater = (x, z, r) => { if (!isWater(x, z)) return false; for (let k = 0; k < 32; k++) { const an = k / 32 * Math.PI * 2; if (!isWater(x + Math.cos(an) * r, z + Math.sin(an) * r)) return false; } return true; };
    check(sp.ripples.length >= 20 && sp.ripples.every(q => q.max >= 0.3 && q.max <= 0.6 && ringOnWater(q.x, q.z, q.max) && waterClearance(amap, q.x, q.z) >= q.max + 0.33), 'ambientSpots：波紋的候選點（' + sp.ripples.length + ' 個）最大的圈整個在水格上、離岸邊的浪花還有 0.33 以上');
    check(segmentClear(amap, 9, 6, 16.5, 6, 0.45) === false && segmentClear(amap, 13.5, 4, 13.5, 9.5, 0.45) === false, 'segmentClear：橫過帳篷、直直穿過營火都是不通');
    check(segmentClear(amap, 3.5, 11.5, 9, 11.5, 0.45) === true && nearSolid(amap, 12.5, 6, 0.1) === true && nearSolid(amap, 6.5, 11.5, 0.45) === false, 'segmentClear／nearSolid：空草地是通的、帳篷裡面是擋的');
    // 2026-12-27（營地小屋與種花 S1）：花圃 bedB 在 c16-20 r10-11。穿過花圃的線在原本的地圖上不通、softBeds 的地圖上通（蝴蝶才飛得過去）
    const amapSoft = Grid.softBeds(amap);
    check(segmentClear(amap, 15.5, 10.5, 23, 10.5, 0.45) === false && nearSolid(amap, 19.5, 10.5, 0.45) === true && segmentClear(amapSoft, 15.5, 10.5, 23, 10.5, 0.45) === true && nearSolid(amapSoft, 19.5, 10.5, 0.45) === false && segmentClear(amap, 20.5, 12.5, 26, 12.5, 0.45) === true && nearSolid(amap, 24.5, 12.5, 0.45) === false, 'segmentClear／nearSolid：穿過花圃在原本的地圖上不通、softBeds 之後通；花圃旁別的空草地照樣通');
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
        // 2026-12-27（營地小屋與種花 S1）：邊界帶是照「離不能走的格子 0.35～0.45」算的，三塊花圃（當時還是 solid）加上小屋多了一圈邊，窄的地方變多：
        // 只有小屋時是 901、加上花圃是 748，門檻曾從 800 放寬到 700。2026-12-28（S9）：蝴蝶改用 softBeds 的地圖（規格 2.10），這一項的邊界帶和 pickTarget
        // 都改拿 softBeds 的地圖（花圃的邊不算），門檻收回原本的 800
        const bandSoft = [];
        for (let x = 2; x < 26; x += 0.05) for (let z = 2; z < 15; z += 0.05) {
            const c = Math.floor(x), r = Math.floor(z);
            if (!(Grid.inYard(bmap, c, r) && bmap.ground[r][c] === 'grass' && !bmap.solid[c + ',' + r])) continue;
            const d = solidDist(bmap, x, z, 1);
            if (d >= 0.35 && d < 0.45) bandSoft.push({ x, z, d });
        }
        for (let i = 0; i < 1000; i++) { const f = bandSoft[Math.floor(r3() * bandSoft.length)], p = pickTarget(r3, { x: f.x, y: f.z }, bmap, 6, { x: f.x, z: f.z }); if (!(p.x === f.x && p.z === f.z)) pk++; }
        check(bandSoft.length > 500 && pk > 800, 'pickTarget（起點在邊界帶裡，softBeds 的地圖）：一千次有 ' + pk + ' 次挑得到別的點（要 > 800；邊界帶 ' + bandSoft.length + ' 個位置）');
        // 2026-12-27：告示板從 (15,6) 左移到 (14,6)，邊界帶的起點從告示板左邊 (14.6) 換到右邊 (15.4)，方向跟著左右對調
        check(segmentOut(amap, 15.4, 6.35, 15.5, 3.9, 0.45) === true && segmentOut(amap, 15.4, 6.35, 14.5, 6.35, 0.45) === false && segmentOut(amap, 13.5, 8.5, 13.5, 4, 0.45) === false, 'segmentOut：邊界帶裡沿著邊滑開是通的、往固定物裡鑽不通、起點在固定物裡不通');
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
    // ---- S9（營地小屋與種花，2026-12-28）：蝴蝶停在開了的花上；小鳥、落葉不穿過小屋（還有帳篷、樹）。Node 裡建真的小屋、帳篷、樹、花來量 ----
    {
        const ctx9 = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => ({ addColorStop() {} }) : undefined)), set: (t, k, v) => { t[k] = v; return true; } });
        const hadDoc9 = typeof globalThis.document !== 'undefined';
        if (!hadDoc9) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx9 }) };
        const T3 = THREE_ITEMS, kit9 = { THREE: T3, basic: itemBasic, lambert: itemLambert, bend: itemBend };
        const hut = createHut(T3, kit9, amap);
        hut.group.updateMatrixWorld(true);
        const props = createProps(amap, CAMP_MAP), places = createPlaces(amap);
        places.group.updateMatrixWorld(true);
        // 高度表：跟 world3d 一樣的那幾樣（小屋的 shell＋lid、五個固定物、每一棵樹）
        const tris = [];
        addTris(tris, hut.shell.geometry, hut.shell.matrixWorld.elements); addTris(tris, hut.lid.geometry, hut.lid.matrixWorld.elements);
        const tall = [];         // 獨立量「這一點在不在模型裡」用：小屋以外的帳篷、石頭迷宮、告示板、每一棵樹的 mesh（各自的外框）
        const keepMesh = (geo, m4) => { const me = new T3.Mesh(geo, new T3.MeshBasicMaterial({ side: T3.DoubleSide })); me.matrixAutoUpdate = false; me.matrix.copy(m4); me.matrixWorld.copy(m4); if (!geo.boundingBox) geo.computeBoundingBox(); tall.push({ me, box: geo.boundingBox.clone().applyMatrix4(m4) }); };
        for (const id of ['tent', 'sign', 'fire', 'plant', 'ruins']) places.things[id].traverse(m => { if (m.isMesh && !m.isInstancedMesh) { addTris(tris, m.geometry, m.matrixWorld.elements); if (id === 'tent' || id === 'ruins' || id === 'sign') keepMesh(m.geometry, m.matrixWorld); } });
        for (let i = 0; i < props.trees.length; i++) for (const p of props.treeParts(i)) { addTris(tris, p.geometry, p.matrix.elements); keepMesh(p.geometry, p.matrix); }
        const field = solidField(tris);
        // 小屋實體的頂（獨立量：從上面往下打射線打 shell＋lid，第一個打到的點）
        const ray = new T3.Raycaster(), DOWN = new T3.Vector3(0, -1, 0), O = new T3.Vector3(), roofMemo = {};
        const roofAt = (x, z) => { const k = Math.round(x * 50) + ',' + Math.round(z * 50); if (k in roofMemo) return roofMemo[k]; ray.set(O.set(x, 20, z), DOWN); const h = ray.intersectObjects([hut.shell, hut.lid], false); return (roofMemo[k] = h.length ? h[0].point.y : 0); };
        const inHut = p => p.x >= 16 && p.x <= 22 && p.z >= 2 && p.z <= 8 && p.y < roofAt(p.x, p.z);
        const tallAt = (x, z) => { let top = 0; for (const t of tall) { if (x < t.box.min.x || x > t.box.max.x || z < t.box.min.z || z > t.box.max.z) continue; ray.set(O.set(x, 20, z), DOWN); const h = ray.intersectObject(t.me, false); if (h.length && h[0].point.y > top) top = h[0].point.y; } return top; };
        const inTall = p => p.y < tallAt(p.x, p.z);
        // 純函式
        const lowTri = addTris([], { attributes: { position: { array: new Float32Array([0, 0.02, 0, 1, 0.02, 0, 0, 0.03, 1]), itemSize: 3, count: 3 } } }, null);
        const hiTri = addTris([], { attributes: { position: { array: new Float32Array([0, 0.02, 0, 1, 0.02, 0, 0, 1.5, 1]), itemSize: 3, count: 3 } } }, null);
        check(lowTri.length === 0 && hiTri.length === 9, 'addTris：貼地的三角形（影子）不算、有高度的算');
        let under = 0, over = 0, maxOver = 0;
        for (let x = 16.05; x < 22; x += 0.1) for (let z = 2.05; z < 8; z += 0.1) { const rf = roofAt(x, z), ft = fieldTop(field, x, z, 0); if (ft < rf - 1e-4) under++; maxOver = Math.max(maxOver, ft - rf); if (ft > rf + 0.6) over++; }
        check(field && under === 0 && fieldTop(field, 10.5, 12.5, 0) === 0 && fieldTop(field, 19, 9.6, 0) === 0 && Math.abs(field.maxH - 3.08) < 0.05,
            '高度表：小屋範圍裡每 0.1 格都不低於真的屋頂（低了 ' + under + ' 點）、最多高 ' + maxOver.toFixed(2) + '；空草地、小屋前面 1.2 格是 0；最高 ' + (field ? field.maxH.toFixed(2) : '-') + '（煙囪頂 3.08，從模型量的）');
        const lf = liftField(field, 0.4, 0.6);
        let liftBad = 0, steep = 0, liftN = 0;
        for (let x = 0.1; x < 28; x += 0.2) for (let z = 0.1; z < 16; z += 0.2) {
            const la = liftAt(lf, x, z);
            if (Math.abs(liftAt(lf, x + 0.1, z) - la) > 0.6 * 0.1 * 1.6 + 1e-4 || Math.abs(liftAt(lf, x, z + 0.1) - la) > 0.6 * 0.1 * 1.6 + 1e-4) steep++;
            if (fieldTop(field, x, z, 0) <= 0) continue;
            const top = Math.max(x >= 15.5 && x <= 22.5 && z >= 1.5 && z <= 8.5 ? roofAt(x, z) : 0, tallAt(x, z));
            if (top > 0) { liftN++; if (la < top + 0.4 - 1e-4) liftBad++; }
        }
        check(liftN > 1000 && liftBad === 0 && steep === 0, '小鳥的爬升表：模型底下的 ' + liftN + ' 點都比真的模型頂（往下打射線量的）高 0.4 以上（' + liftBad + ' 點不夠）、坡度不超過設定的 0.6（' + steep + ' 點太陡）');
        const lp = leafAt(22.6, 5, 1.3, 1), lp0 = leafAt(22.6, 5, 1.3, 0);
        check(Math.abs(lp.x - 22.6) < 1e-9 && Math.abs(lp.z - 5) < 1e-9 && lp.y === LEAF_FALL.y && Math.abs(lp0.y - LEAF_FALL.top) < 1e-9 && inHut(leafAt(22.6, 5, 1.3, 0.2)),
            'leafAt：k=1 躺在落點上、k=0 在最高處；落點在小屋右邊 (22.6, 5) 時飄下來的路會穿過屋頂');
        check(leafPathClear(field, 22.6, 5, 1.3) === false && leafPathClear(field, 10.5, 12.5, 1.3) === true && leafPathClear(null, 22.6, 5, 1.3) === true,
            'leafPathClear：穿過屋頂的路不行、空草地上行、沒有高度表時照舊');
        check(birdLane(null, 14.5, 4.5, 1.5, 15) === 2 && BIRD_LANES.indexOf(birdLane(lf, 14.5, 4.5, 1.5, 15)) >= 0, 'birdLane：沒有高度表時是 2 格、有的時候是候選的其中一條');
        // 模擬：隊員站在小屋附近 9 個地方各 90 秒（鏡頭跟著她，跟遊戲裡一樣），每 20 秒放一趟小鳥；花圃三塊各有開了的花（蝴蝶的停花路徑也一起量）
        const smap = Grid.softBeds(amap), lay = Garden.bedLayout(amap.places);
        const fl = createFlowers(T3, kit9, lay, { flowers: Garden.FLOWERS });
        const sim = (withSolids, seed) => {
            const amb = createAmbient3d(kit9, smap, { trees: props.trees, seed });
            if (withSolids) amb.setSolids(field);
            fl.set([{ slot: 'B1', k: 'tulip', g: 2 }, { slot: 'B3', k: 'rose', g: 2 }, { slot: 'C2', k: 'sunflower', g: 2 }, { slot: 'A2', k: 'cosmos', g: 2 }, { slot: 'C4', k: 'hibiscus', g: 2 }]);
            const heroes = [[14, 4], [14, 2], [15, 5], [24, 4], [18, 9], [20, 9], [23, 6], [12, 4], [22, 10]];
            const S = { bird: 0, birdNear: 0, birdIn: 0, birdTall: 0, leaf: 0, leafNear: 0, leafIn: 0, leafTall: 0, butter: 0, butterIn: 0, butterSolid: 0, butterTall: 0, visits: 0 };
            let t = 0;
            for (const h of heroes) {
                const hero = { x: h[0] + 0.5, y: h[1] + 0.5 };
                for (let i = 0; i < 90 * 30; i++) {
                    if (i % 600 === 0) amb.burst('birds');
                    t += 1 / 30;
                    amb.setPerches(fl.perches(true));
                    amb.update(1 / 30, t, { hero, cam: hero });
                    fl.update(1 / 30);
                    if (i % 2) continue;
                    for (const p of amb.positions('bird')) { S.bird++; if (p.x > 15 && p.x < 23 && p.z > 1.5 && p.z < 9) S.birdNear++; if (inHut(p)) S.birdIn++; if (inTall(p)) S.birdTall++; }
                    for (const p of amb.positions('leaf')) { if (p.y <= 0.0401) continue; S.leaf++; if (p.x > 15 && p.x < 23 && p.z > 1.5 && p.z < 9) S.leafNear++; if (inHut(p)) S.leafIn++; if (inTall(p)) S.leafTall++; }
                    for (const p of amb.positions('butterfly')) { S.butter++; if (inHut(p)) S.butterIn++; if (nearSolid(smap, p.x, p.z, 0.15)) S.butterSolid++; if (inTall(p)) S.butterTall++; }
                }
            }
            S.visits = amb.perch.visits; S.lifted = amb.birdLane.lifted;
            amb.dispose();
            return S;
        };
        const S9 = sim(true, 9090), S0 = sim(false, 9090);
        check(S9.birdNear > 1500 && S9.leafNear > 1000 && S9.birdIn === 0 && S9.leafIn === 0 && S9.butterIn === 0,
            '小屋附近 9 個站位各 90 秒：小鳥 ' + S9.bird + ' 點（小屋上空 ' + S9.birdNear + '）、掉落中的葉子 ' + S9.leaf + ' 點（小屋附近 ' + S9.leafNear + '）、蝴蝶 ' + S9.butter + ' 點，進到小屋實體裡的：小鳥 ' + S9.birdIn + '、葉子 ' + S9.leafIn + '、蝴蝶 ' + S9.butterIn);
        check(S9.birdTall === 0 && S9.leafTall === 0 && S9.butterSolid === 0,
            '同一段：小鳥、葉子也沒有進到帳篷、石頭迷宮、告示板、樹的模型裡（' + S9.birdTall + '、' + S9.leafTall + '）；蝴蝶沒有貼進不能走的格子（softBeds 的地圖，' + S9.butterSolid + ' 次）；蝴蝶停花 ' + S9.visits + ' 次；小鳥爬升 ' + S9.lifted + ' 幀');
        check(S0.birdIn > 0 && S0.leafIn > 0, '對照：同一段不給高度表（舊的飛法）時小鳥 ' + S0.birdIn + '、葉子 ' + S0.leafIn + ' 個點在小屋裡（量法抓得到）；樹、帳篷裡小鳥 ' + S0.birdTall + '、葉子 ' + S0.leafTall + '；蝴蝶在樹冠的柱子裡 ' + S9.butterTall + ' 點（沒有處理，只回報）');
        // 停花：bedC 前排三朵開了；隊員在家門口（離花 4 格以上），120 秒
        {
            const amb = createAmbient3d(kit9, smap, { trees: props.trees, seed: 3131 });
            amb.setSolids(field);
            let t = 0, hero = { x: 11.5, y: 8.5 };
            const tick = n => { for (let i = 0; i < n; i++) { t += 1 / 30; amb.setPerches(fl.perches(true)); amb.update(1 / 30, t, { hero, cam: hero }); fl.update(1 / 30); } };
            const bfly = i => amb.positions('butterfly')[i];
            fl.set([{ slot: 'C0', k: 'tulip', g: 2 }, { slot: 'C2', k: 'sunflower', g: 2 }, { slot: 'C4', k: 'rose', g: 2 }, { slot: 'C6', k: 'cosmos', g: 1 }, { slot: 'C8', k: 'hibiscus', g: 0 }]);
            check(fl.perches().map(p => p.slot).join() === 'C0,C2,C4', 'flowers3d.perches()：只有開了的花（g=2），花苞、小芽不算');
            let sitFrames = 0, sitFar = 0, sitHigh = 0, maxD = 0;
            for (let f = 0; f < 120 * 30; f++) {
                tick(1);
                const live = fl.perches(true), still = fl.perches();
                for (const q of amb.perch.list) {
                    if (!q.sitting) continue;
                    sitFrames++;
                    const p = live.find(z => z.slot === q.slot), s = still.find(z => z.slot === q.slot), pos = bfly(q.i);
                    const d = s ? Math.hypot(pos.x - s.x, pos.z - s.z) : 99;
                    maxD = Math.max(maxD, d);
                    if (d >= 0.15) sitFar++;
                    if (!p || Math.abs(pos.y - p.y) > 0.05 || Math.hypot(pos.x - p.x, pos.z - p.z) > 0.01) sitHigh++;     // 花在搖：蝴蝶跟的是上一幀的花頂，差一點點
                }
            }
            const v1 = amb.perch.visits;
            check(v1 >= 1 && sitFrames > 30 && sitFar === 0 && sitHigh === 0, '三朵開了的花、120 秒：蝴蝶停了 ' + v1 + ' 次（' + sitFrames + ' 幀），停著時離花（沒有搖的位置）的平面距離最多 ' + maxD.toFixed(3) + '（要 < 0.15）、就在現在花頂上（' + sitHigh + ' 幀不是）');
            // 隊員走近：停著的那一隻飛開
            let sat = null;
            for (let f = 0; f < 120 * 30 && !sat; f++) { tick(1); sat = amb.perch.list.find(q => q.sitting) || null; }
            if (sat) {
                const b0 = bfly(sat.i), sc0 = amb.perch.leaves.scared;
                hero = { x: b0.x + 0.3, y: b0.z };
                tick(30);
                const b1 = bfly(sat.i), still = amb.perch.list.find(q => q.i === sat.i);
                check(amb.perch.leaves.scared === sc0 + 1 && !still && Math.hypot(b1.x - hero.x, b1.z - hero.y) - 0.3 >= 0.9, '隊員走到停著的蝴蝶旁邊：飛開了（離隊員多 ' + (Math.hypot(b1.x - hero.x, b1.z - hero.y) - 0.3).toFixed(2) + ' 格）');
                hero = { x: 11.5, y: 8.5 };
            } else check(false, '隊員走近：120 秒內沒有一隻停在花上');
            // 拔掉正停著的那一朵：馬上飛起來，之後沒有一隻停在那裡（空氣中）
            sat = null;
            for (let f = 0; f < 120 * 30 && !sat; f++) { tick(1); sat = amb.perch.list.find(q => q.sitting) || null; }
            if (sat) {
                const top = fl.perches(true).find(p => p.slot === sat.slot), g0 = amb.perch.leaves.gone;
                fl.set([{ slot: 'C0', k: 'tulip', g: 2 }, { slot: 'C2', k: 'sunflower', g: 2 }, { slot: 'C4', k: 'rose', g: 2 }].filter(p => p.slot !== sat.slot));
                tick(1);
                let stuck = 0, onIt = 0;
                for (let f = 0; f < 60; f++) { tick(1); for (const q of amb.perch.list) if (q.slot === sat.slot) onIt++; const b = bfly(sat.i); if (Math.hypot(b.x - top.x, b.y - top.y, b.z - top.z) < 0.05) stuck++; }
                check(amb.perch.leaves.gone === g0 + 1 && onIt === 0 && stuck === 0, '拔掉蝴蝶停著的那一朵：馬上飛起來（gone +' + (amb.perch.leaves.gone - g0) + '）、之後 2 秒沒有一隻還停在那一格（' + onIt + '）、沒有停在空氣中（' + stuck + ' 幀）');
            } else check(false, '拔掉：120 秒內沒有一隻停在花上');
            // 那一朵彈起來（長大）：先飛開
            fl.set([{ slot: 'C0', k: 'tulip', g: 2 }, { slot: 'C2', k: 'sunflower', g: 2 }, { slot: 'C4', k: 'rose', g: 2 }]);
            sat = null;
            for (let f = 0; f < 120 * 30 && !sat; f++) { tick(1); sat = amb.perch.list.find(q => q.sitting) || null; }
            if (sat) {
                const b0 = amb.perch.leaves.bounce;
                fl.bounce(sat.slot);
                tick(2);
                check(amb.perch.leaves.bounce === b0 + 1 && !amb.perch.list.some(q => q.slot === sat.slot), '停著的那一朵彈起來（長大）：蝴蝶先飛開（bounce +' + (amb.perch.leaves.bounce - b0) + '），正在彈的那一朵沒有蝴蝶');
            } else check(false, '彈一下：120 秒內沒有一隻停在花上');
            // 只有花苞和小芽：120 秒一次都不停
            fl.set([{ slot: 'C0', k: 'tulip', g: 1 }, { slot: 'C2', k: 'sunflower', g: 0 }, { slot: 'C4', k: 'rose', g: 1 }, { slot: 'B1', k: 'rose', g: 0 }]);
            const v2 = amb.perch.visits;
            let going = 0;
            for (let f = 0; f < 120 * 30; f++) { tick(1); going += amb.perch.list.length; }
            check(amb.perch.visits === v2 && going === 0 && amb.perch.perches === 0, '只有花苞和小芽，120 秒：停 ' + (amb.perch.visits - v2) + ' 次、往花飛 ' + going + ' 幀');
            amb.dispose();
        }
        // 沒有開的花時跟沒接 setPerches 一模一樣（不多吃亂數、不改飛法）
        {
            const a1 = createAmbient3d(kit9, smap, { trees: props.trees, seed: 5 }), a2 = createAmbient3d(kit9, smap, { trees: props.trees, seed: 5 });
            let diff = 0, t = 0;
            for (let i = 0; i < 1800; i++) { t += 1 / 30; a1.setPerches([]); a1.update(1 / 30, t, {}); a2.update(1 / 30, t, {}); const p = a1.positions('butterfly'), q = a2.positions('butterfly'); for (let k = 0; k < p.length; k++) if (p[k].x !== q[k].x || p[k].y !== q[k].y || p[k].z !== q[k].z) diff++; }
            check(diff === 0, '沒有開的花：蝴蝶 60 秒的位置跟沒接 setPerches 的一模一樣（' + diff + ' 個不一樣）');
            a1.dispose(); a2.dispose();
        }
        // 停著的蝴蝶看得出來（2026-12-28）：五種花各種五朵（bedC 前排）、隊員在家門口，每種最多 120 秒。停著的每一幀都要：
        // 離花心頂 ≥ 0.09 格（花瓣外緣，不是正中間）、z 比花心小 0.03 以上（螢幕上在花心上面）、放大 ≥ 1.4、蝴蝶跟花瓣和花心的色差 ≥ PERCH_GAP
        {
            check(colorDelta(0xFFFFFF, 0xFFFFFF) === 0 && colorDelta(0x000000, 0xFFFFFF) > 99 && colorDelta(0xFFC83A, 0xF2B632) < 15
                && colorGap(0xFFC83A, { petal: 0xF2B632, center: 0x7A4A24 }) < PERCH_GAP && colorGap(0x5C9BF5, { petal: 0xF2B632, center: 0x7A4A24 }) >= PERCH_GAP && colorGap(0xFFC83A, {}) === Infinity,
                'colorDelta／colorGap：黃蝴蝶跟向日葵差 ' + colorDelta(0xFFC83A, 0xF2B632).toFixed(1) + '（不停）、藍的 ' + colorGap(0x5C9BF5, { petal: 0xF2B632, center: 0x7A4A24 }).toFixed(1) + '（停）；花沒給顏色＝Infinity');
            const amb = createAmbient3d(kit9, smap, { trees: props.trees, seed: 4242 });
            amb.setSolids(field);
            let t = 0;
            const hero = { x: 11.5, y: 8.5 }, rows = [], bad = [];
            for (const f of Garden.FLOWERS) {
                fl.set([]); t += 1 / 30; amb.setPerches(fl.perches(true)); amb.update(1 / 30, t, { hero, cam: hero });     // 先全部拔掉一幀（同一格換一種花，正往那一格飛的會照舊停上去）
                fl.set(['C0', 'C2', 'C4', 'C6', 'C8'].map(slot => ({ slot, k: f.id, g: 2 })));
                let sitF = 0, minD = 9, minUp = 9, minS = 9, minGap = 999;
                for (let i = 0; i < 120 * 30 && sitF < 90; i++) {
                    t += 1 / 30; amb.setPerches(fl.perches(true)); amb.update(1 / 30, t, { hero, cam: hero }); fl.update(1 / 30);
                    const live = fl.perches(true), pos = amb.positions('butterfly');
                    for (const q of amb.perch.list) {
                        if (!q.sitting) continue;
                        const p = live.find(z => z.slot === q.slot), b = pos[q.i];
                        if (!p) continue;
                        sitF++;
                        minD = Math.min(minD, Math.hypot(b.x - p.cx, b.y - p.cy, b.z - p.cz));
                        minUp = Math.min(minUp, p.cz - b.z);
                        minS = Math.min(minS, q.scale);
                        minGap = Math.min(minGap, colorGap(q.color, p));
                    }
                }
                rows.push(f.id + ' 停 ' + sitF + ' 幀、離花心 ≥ ' + minD.toFixed(3) + '、往後 ≥ ' + minUp.toFixed(3) + '、放大 ≥ ' + minS.toFixed(2) + '、色差 ≥ ' + minGap.toFixed(0));
                if (!(sitF > 0 && minD >= 0.09 && minUp >= 0.03 && minS >= 1.4 && minGap >= PERCH_GAP)) bad.push(f.id);
            }
            check(!bad.length, '五種花各停：' + rows.join('｜') + (bad.length ? '｜不行的：' + bad.join('、') : ''));
            // 色差的篩子本身：花的顏色換成跟某一隻蝴蝶一樣，那一隻一次都不停（另一隻照停）
            for (const same of [0x5C9BF5, 0xFFFFFF]) {
                fl.set(['C0', 'C2', 'C4', 'C6', 'C8'].map(slot => ({ slot, k: 'sunflower', g: 2 })));
                t += 1 / 30; amb.setPerches([]); amb.update(1 / 30, t, { hero, cam: hero });        // 上一段停著、正往花飛的先放掉
                const on = {};
                for (let i = 0; i < 120 * 30; i++) {
                    t += 1 / 30;
                    amb.setPerches(fl.perches(true).map(p => Object.assign({}, p, { petal: same, center: same })));
                    amb.update(1 / 30, t, { hero, cam: hero }); fl.update(1 / 30);
                    for (const q of amb.perch.list) if (q.sitting) on[q.color] = (on[q.color] || 0) + 1;
                }
                const other = same === 0x5C9BF5 ? 0xFFFFFF : 0x5C9BF5;
                check(!on[same] && on[other] > 0, '花瓣、花心都換成 #' + same.toString(16) + '：那個顏色的蝴蝶停 ' + (on[same] || 0) + ' 幀（要 0）、另一隻 ' + (on[other] || 0) + ' 幀');
            }
            amb.dispose();
        }
        fl.dispose(); hut.dispose(); props.dispose(); places.dispose();
        if (!hadDoc9) delete globalThis.document;
    }
}

console.log('營地天空與森林 N1（treeplan、props3d、sky3d）');
{
    // 地圖三樣一個字都不能變：關卡、存檔、擺設的位置都靠它
    const FROZEN = {
        rows: [
            'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
            'TTT..TTTTTTTT........######T',
            'TT..B................######T',
            'T....................######T',
            'T...B..................=...T',
            'T......................=...T',
            'T..B...................=..BT',
            'T........=========.....=...T',
            'T...,,...===================',
            'T...,,...=========.........T',
            'T.B..........=.............T',
            'T............=........B....T',
            'R............=.............R',
            '::...........=..........::::',
            '::::::::::::::::::::::::::::',
            ':::::~~:::::::::::::::::~~::',
            '~~~:::~~~~~~~~~~~~~~~~::~~~~',
            '~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
            '~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
            '~~~~~~~~~~~~~~~~~~~~~~~~~~~~'
        ],
        yard: {c:1,r:1,cols:26,rows:15},
        places: {
            tent: {cells:[11,5,3,2],stand:[12,7],face:'up',label:'換造型'},
            sign: {cells:[14,6,1,1],stand:[14,7],face:'up',label:'今天的事'},
            fire: {cells:[13,8,1,1],stand:[12,8],face:'right',label:'大人聊聊'},
            plant: {cells:[4,7,1,1],stand:[4,8],face:'up',label:'小盆栽'},
            bottle: {cells:[19,14,1,1],stand:[19,13],face:'down',label:'瓶中信',optional:true},
            visitor: {cells:[22,9,1,1],stand:[21,9],face:'right',label:'訪客',optional:true},
            ruins: {cells:[23,2,3,2],stand:[24,4],face:'up',label:'自己出一關'},
            hut: {cells:[16,2,6,6],stand:[18,8],face:'up',label:'小屋',hut:true},
            bedA: {cells:[5,2,5,2],stand:[10,3],face:'left',label:'花圃',bed:true},
            bedB: {cells:[16,10,5,2],stand:[15,11],face:'right',label:'花圃',bed:true},
            bedC: {cells:[4,5,5,2],stand:[9,6],face:'left',label:'花圃',bed:true}
        }
    };
    for (const k of ['rows', 'yard', 'places']) check(JSON.stringify(CAMP_MAP[k]) === JSON.stringify(FROZEN[k]), 'CAMP_MAP.' + k + ' 跟寫死的那一份一模一樣');

    const plan = treePlan(CAMP_MAP), at = {}, wrong = [];
    for (const p of plan) { const k = p.c + ',' + p.r; at[k] = (at[k] || []).concat(p); }
    let cells = 0;
    CAMP_MAP.rows.forEach((line, r) => line.split('').forEach((ch, c) => {
        const got = at[c + ',' + r] || [];
        if (ch === 'T') { cells++; if (got.length !== 1 || !got[0].inMap || ['tall', 'low', 'fern'].indexOf(got[0].kind) < 0) wrong.push(c + ',' + r); }
        else if (got.length) wrong.push(c + ',' + r + '（不是 T 卻有東西）');
    }));
    const n = kind => plan.filter(p => p.kind === kind).length;
    check(!wrong.length && plan.filter(p => p.inMap).length === cells, 'treePlan：地圖裡 ' + cells + ' 個 T 格每一格剛好一筆' + (wrong.length ? '；不對的：' + wrong.join(' ') : ''));
    check(n('tall') >= 55 && n('tall') <= 70, '高樹 ' + n('tall') + ' 棵（要 55～70）、矮灌木 ' + n('low') + '、蕨叢 ' + n('fern'));
    check(plan.every(p => p.inMap || p.kind === 'tall') && !plan.some(p => p.r < 0 && p.c >= 0 && p.c < CAMP_MAP.rows[0].length), '地圖外：北邊中間不畫（看得到遠山），只畫東西兩側和角落');
    check(JSON.stringify(plan) === JSON.stringify(treePlan(CAMP_MAP)), 'treePlan 兩次算出來一樣（不用亂數）');
    for (const c of [0, 27]) {
        let run = 0, max = 0;
        for (let r = 2; r <= 11; r++) { const p = (at[c + ',' + r] || [])[0]; run = p && p.kind === 'tall' ? run + 1 : 0; max = Math.max(max, run); }
        check(max <= 2, '第 ' + c + ' 欄（r 2～11）連續的高樹最多 ' + max + ' 棵（不能三棵）');
    }

    // props3d 真的照表畫：trees 只有高樹；每個 T 格 0.5 格以內真的有一顆球、錐或樹幹
    const amap = Grid.parseMap(CAMP_MAP), props = createProps(amap, CAMP_MAP);
    check(props.trees.length === n('tall'), 'createProps().trees 只有高樹（' + props.trees.length + ' 棵）');
    {
        const T3 = THREE_ITEMS, m = new T3.Matrix4(), v = new T3.Vector3(), q = new T3.Quaternion(), s = new T3.Vector3(), pts = [];
        props.group.children.forEach(o => { if (!o.isInstancedMesh || o.material.transparent) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.decompose(v, q, s); pts.push([v.x, v.z, s.x]); } });
        const bare = plan.filter(p => p.inMap && !pts.some(k => k[2] > 0.01 && Math.hypot(k[0] - p.c - 0.5, k[1] - p.r - 0.5) < 0.5));
        check(!bare.length, '每一個 T 格上都真的畫著東西' + (bare.length ? '；空的：' + bare.map(p => p.c + ',' + p.r).join(' ') : ''));
        const parts = props.treeParts(0), g = mergeTreeParts(parts), box = new T3.Box3(), one = new T3.Box3();
        parts.forEach(p => { one.setFromBufferAttribute(p.geometry.attributes.position).applyMatrix4(p.matrix); box.union(one); });
        g.computeBoundingBox(); box.expandByScalar(1e-3);
        const tri = parts.reduce((a, p) => a + p.geometry.index.count, 0);
        check(g.index.count === tri && box.containsBox(g.boundingBox) && g.boundingBox.min.y < 0.1 && g.boundingBox.max.y > props.trees[0].top - 0.1, '淡出用的合成樹：三角形跟原本四片一樣多（' + tri / 3 + '）、位置在原本的地方');
        const c0 = new T3.Color().fromBufferAttribute(g.attributes.color, 0), cz = new T3.Color().fromBufferAttribute(g.attributes.color, g.attributes.color.count - 1), near = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 1e-5;
        check(near(c0, parts[0].color) && near(cz, parts[parts.length - 1].color), '合成樹的頂點顏色跟原本每一片的顏色一樣');
        g.dispose();
    }
    props.dispose();

    const kit = { THREE: THREE_ITEMS, basic: itemBasic, lambert: itemLambert, bend: itemBend };
    const sky = createSky3d(kit, { cols: amap.cols }), meshes = [];
    sky.group.traverse(o => { if (o.isMesh) meshes.push(o); });
    const tris = o => o.geometry.index.count / 3, total = meshes.reduce((a, m) => a + tris(m), 0);
    check(meshes.length <= 5 && total <= 1500 && sky.info.meshes === meshes.length && sky.info.triangles === total, '天空含大冠鷲 ' + meshes.length + ' 個 mesh（≤ 5）、' + total + ' 個三角形（≤ 1,500）');
    check(meshes.every(m => !m.material.depthWrite && !m.material.depthTest && m.material.fog === false && m.frustumCulled === false && m.renderOrder < 0), '天空的材質都不讀寫深度、不吃霧、不裁切、最先畫');
    check(tris(sky.eagle) <= 60, '大冠鷲 ' + tris(sky.eagle) + ' 個三角形（≤ 60）');
    let jump = 0, prev = eagleAt(0);
    for (let i = 1; i <= EAGLE.turn * 60; i++) { const e = eagleAt(i / 60); jump = Math.max(jump, Math.hypot(e.u - prev.u, e.dv - prev.dv)); prev = e; }
    const e0 = eagleAt(0);
    check(jump < 0.002 && Math.hypot(prev.u - e0.u, prev.dv - e0.dv) < 1e-9, '大冠鷲盤旋一圈（' + EAGLE.turn + ' 秒）：每 1/60 秒最多移動 ' + (jump * 900).toFixed(2) + ' 像素（900 高）、繞回原點');
    check([0, 3.3, 17, 240.5].every(t => JSON.stringify(eagleAt(t)) === JSON.stringify(eagleAt(t))) && eagleAt(5).u !== eagleAt(6).u, '同一個時間算出來的位置一樣');
    // 近、中鏡頭一整圈：中心在按鈕列（到 13%）下面、地平線上面；遠鏡頭收起來；show 關掉整組不畫；move 關掉就停住
    for (const name of ['near', 'mid']) {
        const tune = Object.assign({ radius: 15 }, CAM_SETS[name]), line = skyLine(tune);
        let lo = 9, hi = -9;
        for (let i = 0; i < 240; i++) { sky.update(0.1, { target: { x: 14, z: 8 }, tune, show: true, move: true }); const p = sky.eagleScreen(); lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); }
        check(lo > 0.13 && hi < line.v, name + ' 鏡頭：大冠鷲的中心在畫面高度 ' + (lo * 100).toFixed(1) + '～' + (hi * 100).toFixed(1) + '%（按鈕列到 13%、地平線 ' + (line.v * 100).toFixed(1) + '%）');
    }
    const tuneMid = Object.assign({ radius: 15 }, CAM_SETS.mid), step = (o, dt) => sky.update(dt, Object.assign({ target: { x: 14, z: 8 }, tune: tuneMid, show: true, move: true }, o));
    step({ tune: Object.assign({ radius: 15 }, CAM_SETS.far) }, 0.1);
    check(sky.info.visible && !sky.info.eagleOn, '遠鏡頭：天空照畫、大冠鷲收起來');
    step({ show: false }, 0.1);
    check(!sky.info.visible && sky.eagleScreen() === null, 'show 是 false：整組不畫');
    step({}, 0.1);
    const s1 = JSON.stringify([sky.eagleScreen(), sky.sky.position.x]);
    step({ move: false }, 5);
    const s2 = JSON.stringify([sky.eagleScreen(), sky.sky.position.x]);
    step({}, 5);
    check(s1 === s2 && sky.info.eagleOn && JSON.stringify([sky.eagleScreen(), sky.sky.position.x]) !== s2, '「會動的背景」關掉：雲和大冠鷲停在原地、沒有消失；再打開就繼續');
    sky.dispose();
}

console.log('營地可以點的動植物 N3（naturedata、naturerules、nature3d）');
{
    const ids = Object.keys(NATURE), others = {}, len = t => Array.from(t).length;
    for (const f of FINDS.concat(STARTERS)) others[f.id] = true;
    check(FIXED_NATURE.length === 8 && JSON.stringify(FIXED_NATURE.map(f => f.id).sort()) === JSON.stringify(ids.slice().sort()), '固定的八種（七種＋蜻蜓）跟資料的八種一一對得上');
    for (const id of ids) {
        const row = NATURE[id], x = row[5] || {}, why = [];
        if (!/^nat-[a-z0-9-]{1,28}$/.test(id)) why.push('id 不合存檔的規則');
        if (others[id]) why.push('id 跟擺設撞到');
        if (row.length !== 6 || !row[0] || len(row[0]) > FIND_LIMITS.name) why.push('名字要 1～6 字');
        if (typeof row[1] !== 'string') why.push('圖');
        if (!row[2] || len(row[2]) > FIND_LIMITS.fact) why.push('事實要 1～40 字（' + len(row[2] || '') + '）');
        if (!row[3] || len(row[3]) > FIND_LIMITS.ask) why.push('問的話要 1～30 字（' + len(row[3] || '') + '）');
        if (row[4] !== null) why.push('這一版考考你要是 null');
        for (const k of ['home', 'eats', 'when', 'care', 'group', 'clue', 'src']) if (typeof x[k] !== 'string') why.push('少了 ' + k);
        if (['forest', 'garden', 'sky'].indexOf(x.group) < 0) why.push('分類 ' + x.group);
        if (!x.src) why.push('沒有出處');
        if (!Object.prototype.hasOwnProperty.call(NATURE_CHECKED, id)) why.push('NATURE_CHECKED 沒有這一筆');
        const day = NATURE_CHECKED[id];
        if (day && !/^20\d\d-\d\d-\d\d$/.test(day)) why.push('審稿日期的寫法不對：' + day);
        if (day && /^未查證/.test(x.src || '')) why.push('出處寫未查證，不能填審稿日期');
        if (natureVisible(id, false) !== !!day || natureVisible(id, true) !== true) why.push('natureVisible 不對');
        // 兩個方向都守：不管真的日期填了沒，暫時換成「沒審過」「審過」各走一次營地用的那條路（跟 FLOWER_CHECKED 的檢查同一種做法，做完放回去）
        for (const date of ['', '2026-12-31']) {
            NATURE_CHECKED[id] = date;
            const plain = natureLine(row, natureVisible(id, false)), draft = natureLine(row, natureVisible(id, true));
            if (plain !== (date ? row[2] + x.care : NATURE_WAIT)) why.push((date ? '審過了，' : '沒審過，') + '一般網址說的是「' + plain + '」');
            if (draft !== row[2] + x.care) why.push('草稿模式說的是「' + draft + '」');
        }
        NATURE_CHECKED[id] = day;
        const words = [row[2], row[3], x.home, x.eats, x.when, x.care].filter(Boolean), shut = natureLine(row, false);
        if (shut !== NATURE_WAIT || words.some(w => shut.indexOf(w) >= 0)) why.push('沒審過的那一句漏出草稿');
        if (natureLine(row, true) !== row[2] + x.care) why.push('看過的那一句要是事實＋安全提醒');
        if (words.some(w => x.clue && x.clue.indexOf(w) >= 0)) why.push('線索夾帶了草稿的字');
        check(!why.length, id + ' ' + row[0] + '：欄位、字數、審稿、沒審過不漏字' + (why.length ? '；' + why.join('；') : ''));
    }
    check(Object.keys(NATURE_CHECKED).every(id => NATURE[id]) && natureVisible('nat-nobody', true) === false && fixedNature('nat-nobody') === null && fixedNature('constructor') === null, '不認得的 id：看不到、沒有站位');
    // 泡泡只用三個欄位：名字、事實、安全提醒。NATURE_CHECKED 的日期只管這幾個；圖鑑的欄位（問的話、住哪裡、吃什麼、什麼時候）使用者還沒審
    {
        const used = [], spy = (o, tag) => new Proxy(o, { get(t, k) { used.push(tag + String(k)); return t[k]; } });
        const fake = spy(['〔名〕', '〔圖〕', '〔事實〕', '〔問〕', null, spy({ home: '〔住〕', eats: '〔吃〕', when: '〔時〕', care: '〔提醒〕', group: '〔類〕', clue: '〔線索〕', src: '〔出處〕' }, '5.')], '');
        const line = natureLine(fake, true), read = Array.from(new Set(used)).sort().join(), shut = natureLine(fake, false);
        check(line === '〔事實〕〔提醒〕' && read === '2,5,5.care' && shut === NATURE_WAIT, '泡泡那一句只讀事實和安全提醒（讀了 ' + read + '：' + line + '）');
        const strip = u => fs.readFileSync(u, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''), root = new URL('../', import.meta.url), users = [];
        const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const u = new URL(encodeURIComponent(e.name) + (e.isDirectory() ? '/' : ''), dir); if (e.isDirectory()) { if (e.name !== 'test') walk(u); } else if (/\.js$/.test(e.name) && /naturedata/.test(strip(u))) users.push(u.href.slice(root.href.length)); } };
        walk(root);
        check(users.join() === 'screens/campscreen3d.js', '用到動植物資料的只有營地的泡泡（' + users.join('、') + '）；圖鑑（N4）要用之前先給沒審過的欄位設審稿閘，再改這一條');
        const cam = strip(new URL('../screens/campscreen3d.js', import.meta.url)), from = cam.indexOf('row = NATURE[id]'), body = cam.slice(from, cam.indexOf('return true;', from));
        const refs = (cam.match(/\bNATURE\b/g) || []).length, uses = body.replace('row = NATURE[id]', '').replace('!row', '').replace('natureLine(row,', '').match(/\brow\b(\[[^\]]*\]|\.\w+)?/g) || [];
        check(from > 0 && refs === 2 && uses.join('｜') === 'row[0]' && body.indexOf('natureLine(row, natureVisible(id, Daily.draft))') > 0, '營地的泡泡自己只拿名字，其他的字都從 natureLine 來、看 natureVisible 開不開（自己拿 ' + uses.join('｜') + '、NATURE 出現 ' + refs + ' 次）');
    }
    // 會有危險的四種一定帶安全提醒（卡片上跟事實一起出來）
    for (const [id, re] of [['nat-aroid', /不要摸.*不要折/], ['nat-fungi', /不要採.*不要吃/], ['nat-snail', /不要用手摸/], ['nat-spider', /不要抓/]]) check(re.test(natureLine(NATURE[id], true)), id + '：安全提醒跟著那一句一起說');

    // 站位
    const m = Grid.parseMap(CAMP_MAP), home = { x: m.home.c + 0.5, y: m.home.r + 0.5 }, used = {}, bad = [];
    for (const f of FIXED_NATURE) {
        const [c, r] = f.cell, ch = CAMP_MAP.rows[r].charAt(c), key = c + ',' + r;
        if (used[key]) bad.push(f.id + ' 跟 ' + used[key] + ' 同一格');
        used[key] = f.id;
        if (Grid.placeable(m, c, r) || !m.solid[key]) bad.push(f.id + ' 的格子可以擺東西');
        if (ch !== (f.instead ? 'T' : 'B')) bad.push(f.id + ' 站的是 ' + ch);
        if (!f.beside.length) bad.push(f.id + ' 沒寫站位');
        for (const s of f.beside) {
            if (Math.abs(s[0] - c) !== 1 || s[1] !== r) bad.push(f.id + ' 的站位 ' + s + ' 不在左右隔壁');
            if (!Grid.findPath(m, {}, home, { c: s[0], r: s[1] })) bad.push(f.id + ' 的站位 ' + s + ' 從營火旁走不到');
        }
        if (SFX_NAMES.indexOf(f.sfx[0]) < 0 || !(f.sfx[1] > 0.4 && f.sfx[1] < 2.5)) bad.push(f.id + ' 的聲音 ' + f.sfx);
    }
    check(!bad.length, '八種站的都是不能擺的格子、不同格、左右站位在空院子從營火旁走得到、聲音是現有的' + (bad.length ? '；' + bad.join('；') : ''));

    // 模型
    const kit = { THREE: THREE_ITEMS, basic: itemBasic, lambert: itemLambert, bend: itemBend }, nat = createNature3d(kit), info = nat.info, meshes = [];
    nat.group.traverse(o => { if (o.isMesh) meshes.push(o); });
    const sum = Object.values(info.per).reduce((a, p) => a + p.triangles, 0), over = Object.keys(info.per).filter(id => !(info.per[id].triangles > 40 && info.per[id].triangles <= 400));
    check(!over.length && sum <= 8000, '每種 ≤ 400 個三角形、合計 ' + sum + '（≤ 8,000）：' + Object.keys(info.per).map(id => id.slice(4) + ' ' + info.per[id].triangles).join('、'));
    check(info.animalVertices > 0 && info.animalVertices <= 3000, '動物合計 ' + info.animalVertices + ' 個頂點（≤ 3,000）');
    check(meshes.length === 3 && info.calls === 3 && meshes.every(o => o.frustumCulled === false && /uLogZ/.test(String(o.material.onBeforeCompile))), '一共 3 個 mesh、都不裁切、材質都跟著地面彎');
    const boxOf = id => { const v = nat.vertices(id), b = new THREE_ITEMS.Box3(), p = new THREE_ITEMS.Vector3(); let nan = 0; for (let i = v.start; i < v.start + v.count; i++) { p.fromArray(v.array, i * 3); if (!isFinite(p.x + p.y + p.z)) nan++; b.expandByPoint(p); } return { b, nan }; };
    const snap = id => { const v = nat.vertices(id); return Array.from(v.array.slice(v.start * 3, (v.start + v.count) * 3)); };
    const move = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i])); return d; };
    const off = [];
    for (const f of FIXED_NATURE) {
        const { b, nan } = boxOf(f.id), x = f.cell[0] + 0.5, z = f.cell[1] + 0.5, hit = new THREE_ITEMS.Box3();
        if (nan || Math.abs((b.min.x + b.max.x) / 2 - x) > 0.35 || Math.abs((b.min.z + b.max.z) / 2 - z) > 0.35 || b.max.x - b.min.x > 1.9 || b.min.y < -0.05) off.push(f.id + ' 的位置不對 ' + b.min.toArray().map(n => n.toFixed(2)) + '～' + b.max.toArray().map(n => n.toFixed(2)));
        if (f.instead ? b.min.y > 0.05 : b.min.y < 0.5) off.push(f.id + ' 的腳底在 ' + b.min.y.toFixed(2));
        for (const q of nat.boxes(f.id)) hit.union(new THREE_ITEMS.Box3(new THREE_ITEMS.Vector3(q.x - q.w / 2, q.y - q.h / 2, q.z - q.d / 2), new THREE_ITEMS.Vector3(q.x + q.w / 2, q.y + q.h / 2, q.z + q.d / 2)));
        const c = b.getCenter(new THREE_ITEMS.Vector3());
        if (!hit.containsPoint(c)) off.push(f.id + ' 的正中間不在點得到的方塊裡');
        if (nat.picks(f.id).parent) off.push(f.id + ' 的點擊方塊被加進場景了');
    }
    check(!off.length, '八種都畫在自己那一格（植物從地面長出來、動物在灌木上面）、點擊的方塊包得住牠們、沒有加進場景' + (off.length ? '；' + off.join('；') : ''));

    // 動：關掉「會動的背景」就停、被點照樣動、做完放回原樣；沒在動的不重算
    const rest = {}; for (const id of ids) rest[id] = snap(id);
    const n0 = nat.info.baked;
    for (let i = 0; i < 60; i++) nat.update(1 / 60, false);
    check(nat.info.baked - n0 <= ids.length && ids.every(id => move(rest[id], snap(id)) < 1e-6), '「會動的背景」關掉：一秒裡都沒有動、頂點不用一直算（算了 ' + (nat.info.baked - n0) + ' 次）');
    for (const id of ids) {
        nat.act(id);
        let far = 0; const n1 = nat.info.baked;
        for (let i = 0; i < 40; i++) { nat.update(1 / 60, false); far = Math.max(far, move(rest[id], snap(id))); }
        const quiet = ids.filter(o => o !== id).every(o => move(rest[o], snap(o)) < 1e-6), n2 = nat.info.baked - n1;
        for (let i = 0; i < 120; i++) nat.update(1 / 60, false);
        check(far > 0.02 && quiet && n2 <= 41 && move(rest[id], snap(id)) < 1e-5 && !nat.info.acting.length, id + '：點了會動（最多 ' + far.toFixed(2) + ' 格）、別的不動也不重算、做完放回原樣');
    }
    let wild = 0, dart = 0, follow = 0, size = 0;
    const seenMove = {}; for (const id of ids) seenMove[id] = 0;
    for (let i = 0; i < 60 * 24; i++) {
        nat.update(1 / 60, true);
        const { b, nan } = boxOf('nat-dragonfly'), q = nat.boxes('nat-dragonfly')[0], cx = (b.min.x + b.max.x) / 2;
        if (nan || b.min.y < 1.1 || b.max.y > 2.2) wild++;
        dart = Math.max(dart, cx - 3.5); follow = Math.max(follow, Math.abs(cx - q.x)); size = Math.max(size, b.max.x - b.min.x);
        if (i % 20 === 0) for (const id of ids) seenMove[id] = Math.max(seenMove[id], move(rest[id], snap(id)));
    }
    check(!wild && dart > 0.3 && dart < 0.8 && follow < 0.25 && size < 1.4 && nat.vertices('nat-dragonfly').count === info.per['nat-dragonfly'].vertices, '蜻蜓拍翅 24 秒：一直在灌木上面、偶爾移開 ' + dart.toFixed(2) + ' 格、點擊的方塊跟著走（差 ' + follow.toFixed(2) + '）、頂點數不變');
    check(ids.every(id => seenMove[id] > 0.01), '平常八種都有小動作：' + ids.map(id => id.slice(4) + ' ' + seenMove[id].toFixed(2)).join('、'));
    // 筆筒樹、台灣欒樹擋住隊員時變淡：從合好的那一批拿出來、換成單獨一個半透明的 mesh；放回去要跟原本一模一樣
    const tall = nat.talls, wrongVeil = [];
    for (const t of tall) {
        const v = nat.vertices(t.id), p = new THREE_ITEMS.Vector3(), b = new THREE_ITEMS.Box3();
        for (let i = v.start; i < v.start + v.count; i++) { p.fromArray(v.array, i * 3); if (p.y > t.cy - t.rv * 1.5 && Math.hypot(p.x - t.x, p.z - t.z) > t.tw * 1.6) b.expandByPoint(p); }
        const off = { x: (b.min.x + b.max.x) / 2 - t.x, y: (b.min.y + b.max.y) / 2 - t.cy, r: (b.max.x - b.min.x) / 2 - t.r, rv: (b.max.y - b.min.y) / 2 - t.rv };
        if (Object.values(off).some(n => !(Math.abs(n) < 0.15))) wrongVeil.push(t.id + ' ' + JSON.stringify(off));
    }
    check(tall.map(t => t.id).join() === 'nat-treefern,nat-goldenrain' && !wrongVeil.length, '會變淡的是筆筒樹和台灣欒樹，量遮擋用的樹冠跟畫出來的差不到 0.15 格' + (wrongVeil.length ? '；' + wrongVeil.join('；') : ''));
    const main = nat.group.getObjectByName('naturePlants').geometry, whole = Array.from(main.index.array), wrongFade = [], ghosts = [], ghostFreed = [];
    const drawn = arr => { let n = 0; for (let i = 0; i < arr.length; i += 3) if (arr[i] !== arr[i + 1] && arr[i + 1] !== arr[i + 2] && arr[i] !== arr[i + 2]) n++; return n; };
    for (const t of tall) {
        const n = info.per[t.id].triangles, full = drawn(whole);
        nat.fade(t.id, 0.45);
        const g = nat.group.getObjectByName('natureFade-' + t.id);
        if (!g || !g.visible || g.material.opacity !== 0.45 || !g.material.transparent || !g.material.forceSinglePass || g.frustumCulled !== false || !/uLogZ/.test(String(g.material.onBeforeCompile))) wrongFade.push(t.id + ' 半透明的那一個不對');
        else if (g.geometry.index.count !== n * 3 || g.geometry.attributes.position !== main.attributes.position) wrongFade.push(t.id + ' 半透明的那一個畫的不是牠');
        if (full - drawn(main.index.array) !== n || nat.info.calls !== 4) wrongFade.push(t.id + ' 合好的那一批少了 ' + (full - drawn(main.index.array)) + ' 個三角形（要 ' + n + '）、draw call ' + nat.info.calls);
        nat.fade(t.id, 1);
        if (g.visible || nat.info.calls !== 3 || whole.some((v, i) => v !== main.index.array[i])) wrongFade.push(t.id + ' 沒有放回原樣');
        ghosts.push(g);
    }
    check(!wrongFade.length && nat.fade('nat-aroid', 0.45) === false && nat.info.calls === 3, '變淡時換成單獨一個半透明的 mesh（多 1 個 draw call）、放回去跟原本一模一樣；矮的不會變淡' + (wrongFade.length ? '；' + wrongFade.join('；') : ''));
    for (const m of ghosts) { m.geometry.addEventListener('dispose', () => ghostFreed.push(m.name)); m.material.addEventListener('dispose', () => ghostFreed.push(m.name)); }
    const freed = []; for (const m of meshes) { m.geometry.addEventListener('dispose', () => freed.push(m.name)); m.material.addEventListener('dispose', () => freed.push(m.name + ' 材質')); }
    nat.dispose();
    check(meshes.length === 3 && freed.length === 6 && !nat.group.parent, '收掉時三個 mesh 的 geometry 和材質都有釋放（' + freed.join('、') + '）');
    check(ghosts.length === 2 && ghostFreed.length === 4, '收掉時變淡用的那兩個也有釋放');
    let threw = ''; try { createNature3d(kit, { list: [{ id: 'nat-nobody', cell: [1, 1], kind: 'plant' }] }); } catch (e) { threw = e.message; }
    check(/nat-nobody/.test(threw), '不知道怎麼畫的會丟錯、講是哪一種');

    // 原本的樹：帶 skip 時那五格不畫、少的剛好是那五格；不帶 skip（?nonature）跟以前一樣
    const spots = skip => { const p = createProps(m, CAMP_MAP, skip ? { skip } : undefined), out = [], M = new THREE_ITEMS.Matrix4(); p.group.children.forEach((o, n) => { if (!o.isInstancedMesh) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); out.push({ x: M.elements[12], z: M.elements[14], key: n + '|' + M.elements.map(v => v.toFixed(4)).join() }); } }); p.dispose(); return out; };
    const skips = natureSkips(), cells = Object.keys(skips), full = spots(null), cut = spots(skips), kept = {}, near = (o, k, d) => Math.hypot(o.x - +k.split(',')[0] - 0.5, o.z - +k.split(',')[1] - 0.5) < d;
    for (const o of cut) kept[o.key] = true;
    const gone = full.filter(o => !kept[o.key]);
    check(cells.length === 5 && cells.every(k => gone.some(o => near(o, k, 0.2)) && !cut.some(o => near(o, k, 0.2))) && gone.every(o => cells.some(k => near(o, k, 0.9))) && full.length - gone.length === cut.length, '換成動植物的五格：原本的樹連影子都不畫（少了 ' + gone.length + ' 片，都在那五格上），別格一片都沒動');
    // 實際畫出來的高樹：換成動植物的五格裡，(0,4)、(0,9)、(27,9)、(0,6) 哪幾格原本是高樹照 treePlan 算。這個數字比 N1 定的 55～70 少，
    // 2026-12-31 先不補、等使用者看畫面決定；改了樹的配置或換了格子，這裡會紅，要一起想
    const planned = treePlan(CAMP_MAP).filter(t => t.kind === 'tall'), lost = planned.filter(t => t.inMap && skips[t.c + ',' + t.r]).map(t => t.c + ',' + t.r);
    const shown = createProps(m, CAMP_MAP, { skip: skips }), tallShown = shown.trees.length; shown.dispose();
    check(planned.length === 55 && tallShown === 51 && planned.length - lost.length === tallShown, '有動植物時實際畫出來的高樹 ' + tallShown + ' 棵（表上 ' + planned.length + '；少了 ' + lost.join('、') + '），加上筆筒樹和台灣欒樹直立的有 ' + (tallShown + tall.length) + ' 棵');

    // 存檔：nat-… 記在 world.seen，洗過、合併過都在，誰先誰後都一樣
    const a = { progress: {}, world: { seen: ids.slice(0, 5).concat('make-1') } }, b = { progress: {}, world: { seen: ids.slice(3) } }, ab = mergeBundles(a, b);
    check(ids.every(id => ab.world.seen.indexOf(id) >= 0) && ab.world.seen.indexOf('make-1') >= 0 && ab.world.seen.length === ids.length + 1, '兩台合併：八種看過的都在、沒有重複');
    check(sameBundle(ab, mergeBundles(b, a)) && sameBundle(mergeBundles(ab, ab), ab) && sameBundle(cleanBundle(ab), ab), '合併順序對調、再合一次、洗一次結果都一樣');
}

console.log('營地固定物合併 N2（props3d 的 createPlaces）');
{
    // 合併前的樣子：2026-12-30 動 createPlaces 之前，在 Node 裡用當時的 props3d.js 建一次，逐個 mesh 數三角形、逐個頂點量世界座標的外框（取到小數 5 位）。
    // 樣子真的要改的時候（不是合併）才重量這張表。
    const BEFORE = {
        sign: { meshes: 6, tris: 84, min: [13.95, 0, 6.33], max: [15.05, 1.23, 6.77] },
        fire: { meshes: 13, tris: 296, min: [13, -0.02507, 8.04347], max: [14, 0.695, 8.95513] },
        ruins: { meshes: 14, tris: 252, min: [22.95, 0, 1.97366], max: [25.75, 1.455, 3.73] },
        tent: { meshes: 5, tris: 62, min: [11, 0, 5.00398], max: [14, 2.75, 7.4] },
        plant: { meshes: 5, tris: 368, min: [4.24, 0, 7.3], max: [4.76, 0.64656, 7.7] }
    };
    const T3 = THREE_ITEMS, places = createPlaces(Grid.parseMap(CAMP_MAP)), now = {};
    places.group.updateMatrixWorld(true);
    check(JSON.stringify(Object.keys(places.things).sort()) === JSON.stringify(['fire', 'plant', 'ruins', 'sign', 'tent']) && Object.values(places.things).every(g => g.isGroup), 'things 的五個 id 都還在、各自是 Group');
    for (const id of Object.keys(BEFORE)) {
        const list = [], box = new T3.Box3(), v = new T3.Vector3();
        places.things[id].traverse(o => { if (o.isMesh) list.push(o); });
        let tris = 0;
        for (const m of list) { const g = m.geometry, p = g.attributes.position; tris += (g.index ? g.index.count : p.count) / 3; for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }
        const b = BEFORE[id], off = Math.max(...box.min.toArray().map((x, i) => Math.abs(x - b.min[i])), ...box.max.toArray().map((x, i) => Math.abs(x - b.max[i])));
        now[id] = list;
        check(tris === b.tris && off < 0.001, id + '：三角形 ' + tris + '（合併前 ' + b.tris + '）、外框差 ' + off.toFixed(5) + '（< 0.001）');
    }
    const three = ['sign', 'fire', 'ruins'], count = three.reduce((a, id) => a + now[id].length, 0);
    check(count <= 13, '告示板＋營火＋遺跡 ' + three.map(id => now[id].length).join('＋') + '＝' + count + ' 個 mesh（≤ 13；合併前 33）');
    // 只查「合計 ≤ 13」的話，漏合一塊石頭（遺跡 2 → 3）不會紅，所以每一樣現在幾個也釘住；零件真的要增減時才改這三個數
    check(now.sign.length === 2 && now.fire.length === 5 && now.ruins.length === 2, '三樣各自的 mesh 數：告示板 ' + now.sign.length + '（2）、營火 ' + now.fire.length + '（5）、遺跡 ' + now.ruins.length + '（2）');
    check(now.tent.length === BEFORE.tent.meshes && now.plant.length === BEFORE.plant.meshes, '帳篷、盆栽沒有合（還是各 5 個 mesh）');
    const owner = new Map(), shared = [];
    for (const id of Object.keys(now)) for (const m of now[id]) { if (owner.has(m.material) && owner.get(m.material) !== id) shared.push(owner.get(m.material) + '、' + id); owner.set(m.material, id); }
    check(!shared.length, '每一樣有自己的材質（淡出照材質改透明度，共用會一起變淡）' + (shared.length ? '；共用的：' + shared.join('；') : ''));
    const thin = []; places.group.traverse(o => { if (o.isMesh && o.userData.thin) thin.push(o); });
    const triOf = m => (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    check(thin.length === 2 && thin.every(m => now.tent.includes(m)) && thin.map(triOf).sort((a, b) => a - b).join() === '1,24', '標了 thin 的還是帳篷的旗子（1 個三角形）和旗桿（24 個），沒有跟別的合在一起（' + thin.map(triOf).join('、') + '）');
    check([].concat(...Object.values(now)).every(m => m.frustumCulled === false && /uLogZ/.test(String(m.material.onBeforeCompile))), '每一個 mesh 都不裁切、材質都會跟著地面彎');
    // 營火的火焰沒有合進去：update 之後真的動
    const flame = places.things.fire.children.find(o => o.isGroup), look = () => [flame.scale.x, flame.scale.y, flame.rotation.y].join();
    places.update(1); const f1 = look(); places.update(1.1);
    check(flame && flame.children.length === 2 && look() !== f1, '營火的兩片火焰還是分開的一組、會動');
    // 頂點上的顏色剛好就是原本那幾種
    const hexes = id => { const set = new Set(), c = new T3.Color(); for (const m of now[id]) if (m.material.vertexColors) for (let i = 0, a = m.geometry.attributes.color; i < a.count; i++) set.add(c.fromBufferAttribute(a, i).getHexString()); return Array.from(set).sort().join(); };
    check(hexes('sign') === '9a6b43,c99862,fff1b8,fffdf5' && hexes('fire') === '7c5334,aeb4c2' && hexes('ruins') === 'b6aecb', '合併後頂點上的顏色跟原本的零件一樣（告示板 ' + hexes('sign') + '｜營火 ' + hexes('fire') + '｜遺跡 ' + hexes('ruins') + '）');
    places.dispose();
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

console.log('可以彈的擺設（營地樂器 S5：ITEM_PLAYS）');
{
    const pids = Object.keys(ITEM_PLAYS);
    check(pids.slice().sort().join() === 'camp-clarinet,camp-piano,sudoku-6' && pids.every(id => id === 'sudoku-6' || STARTERS.some(f => f.id === id)), 'ITEM_PLAYS 的 key 是基本擺設或 sudoku-6');
    const idx = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
    const screensOf = ((idx.match(/screens:\s*\{([^}]*)\}/) || [])[1] || '').split(',').map(x => x.trim());
    check(pids.every(id => screensOf.includes(ITEM_PLAYS[id])), 'ITEM_PLAYS 的畫面都登記在 index.js 的 MODULE.screens');
    check(findById('sudoku-6').name === '鋼琴' && findById('sudoku-6').icon === '🎹' && ITEM_PLAYS['sudoku-6'] === 'piano', 'sudoku-6 還是那一件「鋼琴」🎹，點了開鋼琴畫面');
    check(pids.every(id => !ITEM_ACTS[id]), '可以彈的不在 ITEM_ACTS（點了直接開畫面，寫了也執行不到）');
    for (const name of ['campscreen3d.js', 'camp2d.js']) {
        const src = fs.readFileSync(new URL('../screens/' + name, import.meta.url), 'utf8');
        check(/ITEM_PLAYS\[t\.id\]/.test(src) && /nav\.show\(play, \{ from: t\.id \}\)/.test(src), name + ' 點擺設時會看 ITEM_PLAYS');
        check(/welcomeExtra\([^)]*, canPlay\)/.test(src) && /starterAlso\([^)]*, canPlay\)/.test(src) && /starterNote\([^)]*, canPlay\)/.test(src), name + ' 歡迎詞、帶回來了、補送三句都有給 plays');
    }
}

console.log('立體擺設（S3b：itemacts 的 ITEM_MODELS、models3d、items3d.setModel／poseOf）');
{
    const mids = Object.keys(ITEM_MODELS);
    check(mids.length === 7 && ['camp-basket', 'glyph-3', 'cubes-2', 'glyph-16', 'scale-3', 'camp-piano', 'camp-clarinet'].every(id => mids.includes(id)), 'ITEM_MODELS 剛好是野餐籃、香菇、紙箱、燈籠、氣球、直立鋼琴、單簧管七件');
    check(mids.every(id => MODEL_KINDS.includes(ITEM_MODELS[id])), 'ITEM_MODELS 的名字都在 MODEL_KINDS 裡');
    check(new Set(mids.map(id => ITEM_MODELS[id])).size === mids.length, '七件各用不同的模型');
    check(mids.every(id => findById(id) && findById(id).kind === 'deco'), '七件都找得到、都是擺設');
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
    const all = ['make-13', 'glyph-16', 'scale-3', 'camp-basket', 'route-5', 'glyph-3', 'cubes-2', 'route-12', 'camp-piano', 'camp-clarinet'];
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
    check(diffs.length === 0, '設成立體的七件看板縮成 0；其他件看板、影子、matrixOf 每一個數字都跟沒設時一樣；七件的影子和 matrixOf 也一樣' + (diffs.length ? '：' + diffs.join('、') : ''));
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
    check(mids.every(id => md.add(id, ITEM_MODELS[id])) && !md.add('x', 'nope'), 'add 七種都建得起來；不認得的回 false');
    check(md.ids.length === 7 && md.info.count === 7, 'ids／info.count 是 7');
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
    check(['piano', 'clarinet'].every(k => MODEL_SPECS[k].parts.join() === 'body' && tris[k] <= 800 && bnd[k].min[1] > -1e-6 && bnd[k].min[1] < 0.02), '鋼琴、單簧管：各一個 mesh、≤ 800 個三角形、站在地上（底 ' + bnd.piano.min[1].toFixed(3) + '、' + bnd.clarinet.min[1].toFixed(3) + '）');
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
    check(!md.has('glyph-16') && md.groupOf('glyph-16') === null && md.info.count === 6, 'remove：拿掉了');
    let threw = null;
    try { md.dispose(); A.dispose(); B.dispose(); } catch (e) { threw = e; }
    check(threw === null, 'dispose 不丟錯');
    if (!hadDoc) delete globalThis.document;
    // 3. 舊 iPad 的寫法：新檔裡沒有不能用的語法
    const src = fs.readFileSync(new URL('../camp3d/models3d.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^\s*await\b/m.test(src), 'models3d.js 沒有舊 iPad 不能用的寫法（?.、??、.at(、structuredClone、replaceAll、Object.hasOwn、#私有、頂層 await）');
    check(!/from ['"][^'"]*three/.test(src), 'models3d.js 不 import three（THREE 從 kit 拿）');
}

console.log('小屋地圖與遷移（營地小屋與種花 S1：campmap、hutplan、softBeds）');
{
    const map = Grid.parseMap(CAMP_MAP);
    const P = map.places, K = (c, r) => c + ',' + r;
    const home = { x: map.home.c + 0.5, y: map.home.r + 0.5 };
    const rect = cl => { const out = []; for (let r = cl[1]; r < cl[1] + cl[3]; r++) for (let c = cl[0]; c < cl[0] + cl[2]; c++) out.push([c, r]); return out; };
    // 地圖本身
    check(!!P.hut && P.hut.hut === true && P.hut.cells.join() === HUT.cells.join() && P.hut.stand.join() === HUT.out.join(), 'campmap 的 places.hut 跟 hutplan 的 HUT 一樣（cells、門外站的格）');
    check(HUT.door[0] === HUT.out[0] && HUT.door[1] === HUT.out[1] - 1 && HUT_YARD.c === HUT.cells[0] && HUT_YARD.r === HUT.cells[1] && HUT_YARD.cols === HUT.cells[2] && HUT_YARD.rows === HUT.cells[3], '門格在門外那一格正上方、HUT_YARD 就是小屋佔的那一塊');
    const beds = ['bedA', 'bedB', 'bedC'];
    check(beds.every(id => P[id] && P[id].bed === true && P[id].cells[2] === 5 && P[id].cells[3] === 2), '三塊花圃都在，各 5×2、帶 bed 記號');
    const blockCells = rect(P.hut.cells).concat(...beds.map(id => rect(P[id].cells)));
    check(blockCells.every(([c, r]) => map.solid[K(c, r)] && !Grid.placeable(map, c, r)), '小屋和花圃的格子都是 solid、不能擺（' + blockCells.length + ' 格）');
    check(blockCells.every(([c, r]) => map.ground[r][c] !== 'water' && Grid.inYard(map, c, r)) && beds.every(id => rect(P[id].cells).every(([c, r]) => map.ground[r][c] === 'grass')), '都在院子裡的地上；花圃整塊是草地');
    check([16, 17, 18, 19, 20, 21].every(c => !Grid.placeable(map, c, 1) && !map.solid[K(c, 1)]), '後牆那一排 r1 c16-21 不能擺（可以走）');
    check([16, 17, 18].every(c => !map.props.some(p => p.c === c && p.r === 1)), 'r1 c16-18 的樹拿掉了（樹冠不穿進後牆）');
    check(!map.props.some(p => p.c === 19 && p.r === 2), '(19,2) 的石頭拿掉了');
    check(P.ruins.cells.join() === '23,2,3,2' && P.ruins.stand.join() === '24,4', '石頭迷宮右移到 [23,2,3,2]、站 (24,4)');
    check(rect(P.ruins.cells).every(([c, r]) => !rect(P.hut.cells).some(h => h[0] === c && h[1] === r)) && P.ruins.cells[0] >= P.hut.cells[0] + P.hut.cells[2] + 1, '石頭迷宮跟小屋東牆中間空一格');
    // 每個站的格子都走得到（含小屋門外、三塊花圃）
    check(Grid.keepsReach(map, {}, -9, -9), 'keepsReach：新地圖上 home 到每個 stand 都連得起來');
    const stands = Object.keys(P).map(id => [id, P[id].stand]);
    check(stands.every(([, s]) => !map.solid[K(s[0], s[1])] && map.reserved[K(s[0], s[1])]), '每個 stand 能站、而且是 reserved（不能擺）');
    const noPath = stands.filter(([, s]) => !Grid.findPath(map, {}, home, { c: s[0], r: s[1] })).map(([id]) => id);
    check(noPath.length === 0, '從 home 走得到每個 stand（含 hut 的 (18,8)、bedA／bedB／bedC）' + (noPath.length ? '：走不到 ' + noPath.join(',') : ''));
    check(Object.keys(P).every(id => { const s = P[id].stand; return !map.placeAt[K(s[0], s[1])]; }), '沒有一個 stand 落在別的固定物上');
    // 基本擺設
    const cells = STARTERS.map(f => STARTER_CELLS[f.id]);
    check(cells.every(c => Grid.placeable(map, c[0], c[1]) && Grid.keepsReach(map, {}, c[0], c[1])), 'STARTER_CELLS 都還能擺、擺了不擋路');
    const sp = planStarters(map, { starters: STARTERS, hasSpot: () => false, occ: {}, count: 0, cells: STARTER_CELLS, fallback: [12, 9] });
    check(sp.placed.length === 5 && sp.placed.every(p => !map.placeAt[K(p.cell.c, p.cell.r)] && Grid.placeable(map, p.cell.c, p.cell.r)), 'planStarters 不會挑到小屋和花圃');
    const crowd = {};
    for (const c of cells) crowd[K(c[0], c[1])] = 'x';      // 約定的格子都被佔了：退到旁邊時也不能挑到小屋和花圃
    const sp2 = planStarters(map, { starters: STARTERS, hasSpot: () => false, occ: crowd, count: 0, cells: STARTER_CELLS, fallback: [12, 9] });
    check(sp2.placed.length === 5 && sp2.placed.every(p => !map.placeAt[K(p.cell.c, p.cell.r)] && Grid.placeable(map, p.cell.c, p.cell.r)), '約定的格子都被佔：退到旁邊時也不挑小屋、花圃');
    // 室內的地圖
    const hm = makeHutMap(map);
    let walk = 0, place = 0;
    for (let r = 0; r < hm.rows; r++) for (let c = 0; c < hm.cols; c++) { if (!Grid.isBlocked(hm, c, r)) walk++; if (Grid.placeable(hm, c, r)) place++; }
    check(walk === 37 && place === 35, 'makeHutMap：能走的格子 36＋1（' + walk + '）、能擺的 35（' + place + '）');
    check(hm.reserved[K(HUT.door[0], HUT.door[1])] && !Grid.placeable(hm, HUT.door[0], HUT.door[1]) && !Grid.isBlocked(hm, HUT.out[0], HUT.out[1]) && !Grid.placeable(hm, HUT.out[0], HUT.out[1]), '門格 reserved、門外那一格能走不能擺');
    check(hm.home.c === HUT.door[0] && hm.home.r === HUT.door[1] && Object.keys(hm.places).length === 0 && hm.yard.c === HUT_YARD.c && hm.yard.cols === 6, 'home 是門格、沒有 places、yard 是 HUT_YARD');
    check(!!Grid.findPath(hm, {}, { x: HUT.out[0] + 0.5, y: HUT.out[1] + 0.5 }, { c: 16, r: 2 }) && Grid.findPath(hm, {}, { x: HUT.out[0] + 0.5, y: HUT.out[1] + 0.5 }, { c: 15, r: 8 }) === null, '從門外走得到室內最裡面的角、走不到屋外別的格子');
    const hc = Grid.cellOfSpot(hm, 0.42, 0.58), hs = Grid.spotOfCell(hm, hc.c, hc.r);
    check(hc.c >= 16 && hc.c <= 21 && hc.r >= 2 && hc.r <= 7 && Grid.cellOfSpot(hm, hs.u, hs.v).c === hc.c, '室內的 (u, v) 換成室內的格子、再換回來一樣');
    check(INDOOR_MAX === 24 && INDOOR_MAX <= place, 'INDOOR_MAX 是 24、不超過能擺的格子數');
    check(!map.solid[K(16, 2)] === false && hm !== map && map.yard.c === 1, 'makeHutMap 不改到戶外的地圖');
    // softBeds：花圃從 solid 拿掉、另外列在 beds；其他不動
    const soft = Grid.softBeds(map);
    const bedCells = [].concat(...beds.map(id => rect(P[id].cells)));
    check(bedCells.every(([c, r]) => !soft.solid[K(c, r)] && soft.beds[K(c, r)]) && Object.keys(soft.beds).length === 30, 'softBeds：花圃 30 格不是 solid、列在 beds');
    check(rect(P.hut.cells).every(([c, r]) => soft.solid[K(c, r)]) && map.solid[K(bedCells[0][0], bedCells[0][1])] && Object.keys(soft.solid).length === Object.keys(map.solid).length - 30, 'softBeds：小屋和別的照樣 solid；原本的地圖沒被改');
    check(Object.keys(map.beds || {}).length === 30 && beds.every(id => map.beds[K(P[id].cells[0], P[id].cells[1])] === id), 'parseMap 也把花圃列在 map.beds（格子 → 哪一塊）');
    // planEvictions
    const spotAt = (c, r, at) => Object.assign(Grid.spotOfCell(map, c, r), { at: at || 5 });
    const spots = {
        'make-1': spotAt(18, 4), 'make-2': spotAt(17, 3), 'make-3': spotAt(6, 2), 'make-4': spotAt(19, 1),       // 小屋裡、小屋裡、花圃、後牆那一排
        'make-5': spotAt(6, 4), 'make-6': { bag: 1, at: 3 }, 'make-7': { bag: 1, in: 'hut', u: 0.4, v: 0.6, at: 4 }, 'make-8': spotAt(18, 8)      // 好好的、背包、室內、門外站的格
    };
    const ev = planEvictions(map, spots, {});
    const evIds = ev.map(e => e.id).join();
    check(evIds === 'make-1,make-2,make-3,make-4,make-8', 'planEvictions：只搬存的格子現在不能擺的那幾件、照 id 排（' + evIds + '）');
    check(JSON.stringify(ev) === JSON.stringify(planEvictions(map, spots, {})) && JSON.stringify(planEvictions(map, JSON.parse(JSON.stringify(spots)), {})) === JSON.stringify(ev), '同樣的輸入跑兩次，結果一樣');
    const evCells = ev.map(e => Grid.cellOfSpot(map, e.to.u, e.to.v));
    check(ev.every(e => e.to !== 'bag') && evCells.every(c => Grid.placeable(map, c.c, c.r)), '搬過去的格子都能擺');
    const stayCell = Grid.cellOfSpot(map, spots['make-5'].u, spots['make-5'].v);
    check(new Set(evCells.map(c => K(c.c, c.r))).size === evCells.length && !evCells.some(c => c.c === stayCell.c && c.r === stayCell.r), '搬過去的格子彼此不重疊、也不壓到留在原位的那件');
    // 兩件存在同一格（舊裝置合併後真的會有）、而且離它最近的那一格已經有一件留著：搬過去的兩件不能疊在一起、也不能壓到留著的那件
    const nearX = Grid.starterCell(map, {}, [19, 5]);
    const twin = { 'make-a': spotAt(19, 5), 'make-b': spotAt(19, 5), 'make-c': spotAt(nearX.c, nearX.r) };
    const evTwin = planEvictions(map, twin, {});
    const twinCells = evTwin.map(e => e.to === 'bag' ? 'bag' : (c => K(c.c, c.r))(Grid.cellOfSpot(map, e.to.u, e.to.v)));
    check(evTwin.length === 2 && twinCells.indexOf('bag') < 0 && twinCells[0] !== twinCells[1] && twinCells.indexOf(K(nearX.c, nearX.r)) < 0, '兩件存在同一格、最近的空格已經有人：搬過去彼此不重疊、不壓到留著的（' + twinCells.join(' ') + '）');
    const occAll = {}; occAll[K(stayCell.c, stayCell.r)] = 'make-5';
    let reachAll = true;
    for (const c of evCells) { if (!Grid.keepsReach(map, occAll, c.c, c.r)) reachAll = false; occAll[K(c.c, c.r)] = 'x'; }
    check(reachAll, '一件一件搬下去，路都還是通的');
    const nearOk = ev.every((e, i) => { const from = Grid.cellOfSpot(map, spots[e.id].u, spots[e.id].v); return Math.max(Math.abs(evCells[i].c - from.c), Math.abs(evCells[i].r - from.r)) <= 4; });
    check(nearOk, '搬到離原位不遠的地方（4 格以內）');
    const fenceOcc = { '17,8': '@visitor' };
    check(planEvictions(map, { 'make-1': spotAt(18, 7) }, fenceOcc).every(e => { const c = Grid.cellOfSpot(map, e.to.u, e.to.v); return !(c.c === 17 && c.r === 8); }), '傳進來的 occ（瓶子、訪客）佔的格子不會被搬上去');
    check(planEvictions(map, { 'make-5': spotAt(6, 4), 'make-6': { bag: 1, at: 1 }, 'make-7': { bag: 1, in: 'hut', u: 0.1, v: 0.9, at: 1 } }, {}).length === 0 && planEvictions(map, {}, {}).length === 0, '沒有東西擋著：回空陣列');
    // 80 件的上限（S1 修正 2）：搬家不會讓地上加小屋變多，剛好 80 件照常搬到旁邊；存檔超過 80 件（多台合併後）才收進背包、收到 80 為止
    const many = {};
    let n = 0;
    const manyOcc = {};      // 一格一格放、每放一件都不能堵路（跟真的擺法一樣），放 77 件
    for (let r = 0; r < map.rows && n < 77; r++) for (let c = 0; c < map.cols && n < 77; c++) if (Grid.placeable(map, c, r) && Grid.keepsReach(map, manyOcc, c, r)) { manyOcc[K(c, r)] = 'f'; many['f-' + String(n).padStart(3, '0')] = spotAt(c, r); n++; }
    many['g-hut'] = { bag: 1, in: 'hut', u: 0.5, v: 0.5, at: 1 };
    many['h-a'] = spotAt(18, 4); many['h-b'] = spotAt(6, 5);
    const ev80 = planEvictions(map, many, {});
    check(n === 77 && ev80.length === 2 && ev80.every(e => e.to !== 'bag'), '地上 79 件＋小屋 1 件＝80：要搬的兩件照常搬到旁邊（搬家不增加件數）');
    many['g-hut2'] = { bag: 1, in: 'hut', u: 0.3, v: 0.3, at: 1 };
    const ev81 = planEvictions(map, many, {});
    check(ev81.length === 2 && ev81[0].id === 'h-a' && ev81[0].to === 'bag' && ev81[1].to !== 'bag', '81 件（合併後超過）：照順序收一件進背包、收到 80 為止，另一件照常搬（' + JSON.stringify(ev81.map(e => e.to === 'bag' ? 'bag' : 'ok')) + '）');
    many['g-hut3'] = { bag: 1, in: 'hut', u: 0.2, v: 0.2, at: 1 };
    check(planEvictions(map, many, {}).every(e => e.to === 'bag'), '82 件：要搬的兩件都收進背包');
    delete many['g-hut']; delete many['g-hut2']; delete many['g-hut3'];
    const ev79 = planEvictions(map, many, {});
    check(ev79.length === 2 && ev79.every(e => e.to !== 'bag'), '79 件：照常搬到旁邊');

    // ----- S1 修正 2：擺得好好的、可是把新的站位圍死了 -----
    // 套用 planEvictions 的結果，回 { occ, where: { id: 'c,r'|'bag'|'hut' } }；occ 含傳進去的固定物
    const applyMoves = (sp, moves, fixedOcc) => {
        const occ = Object.assign({}, fixedOcc), where = {}, to = {};
        for (const m of moves) to[m.id] = m.to;
        for (const id of Object.keys(sp).sort()) {
            const s = sp[id];
            if (s.in === 'hut') { where[id] = 'hut'; continue; }
            if (s.bag) { where[id] = 'bag'; continue; }
            const t = to[id] !== undefined ? to[id] : s;
            if (t === 'bag') { where[id] = 'bag'; continue; }
            const c = Grid.cellOfSpot(map, t.u, t.v);
            where[id] = K(c.c, c.r);
            occ[K(c.c, c.r)] = occ[K(c.c, c.r)] ? occ[K(c.c, c.r)] + '|' + id : id;
        }
        return { occ, where };
    };
    // 套用之後的條件：每件在能擺的格子、不疊格、沒有擺設不見、路都通、再跑一次回空
    const settled = (sp, fixedOcc) => {
        const moves = planEvictions(map, sp, fixedOcc), a = applyMoves(sp, moves, fixedOcc), why = [];
        const cells = Object.keys(a.where).map(id => a.where[id]).filter(w => w.indexOf(',') > 0);
        if (cells.some(w => { const p = w.split(','); return !Grid.placeable(map, +p[0], +p[1]); })) why.push('有擺設在不能擺的格子');
        if (Object.keys(a.occ).some(k => a.occ[k].indexOf('|') >= 0)) why.push('疊格');
        if (Object.keys(a.where).length !== Object.keys(sp).length) why.push('擺設不見了');
        if (!Grid.keepsReach(map, a.occ, -9, -9)) why.push('有站位走不到');
        const next = {};
        for (const id of Object.keys(sp)) {
            const w = a.where[id];
            next[id] = w === 'bag' ? { bag: 1, at: 9 } : w === 'hut' ? sp[id] : (p => Object.assign(Grid.spotOfCell(map, +p[0], +p[1]), { at: sp[id].at }))(w.split(','));
        }
        if (planEvictions(map, next, fixedOcc).length) why.push('再跑一次不是空的');
        return { moves, why, where: a.where, occ: a.occ };
    };
    const choke = (label, sp, expectIds, fixedOcc) => {
        const before = {};
        for (const id of Object.keys(sp)) if (!sp[id].bag) { const c = Grid.cellOfSpot(map, sp[id].u, sp[id].v); before[K(c.c, c.r)] = id; }
        const res = settled(sp, fixedOcc || {});
        const ids = res.moves.map(m => m.id).join();
        const okIds = typeof expectIds === 'number' ? res.moves.length === expectIds : ids === expectIds;      // 數字＝只看搬幾件（三件圍一格時搬哪一件都對）
        check(!Grid.keepsReach(map, Object.assign({}, fixedOcc, before), -9, -9), '（前提）' + label + '：照存檔擺，有站位走不到');
        check(res.why.length === 0 && okIds && res.moves.every(m => m.to !== 'bag'), label + '：只搬 ' + expectIds + (typeof expectIds === 'number' ? ' 件' : '') + '、都搬到能擺的空格、路都通、再跑一次回空（搬了 ' + ids + (res.why.length ? '；' + res.why.join('、') : '') + '）');
        return res;
    };
    // 2026-12-28 修正 5：花圃的站位移到側邊（bedA (10,3)、bedB (15,11)、bedC (9,6)），每一個都有三個出口，要三件才圍得死。
    // 原本 bedA 站 (7,4) 時 (8,4) 一件就圍死（那時的「一件」「兩件都擋著」幾項換成下面三件圍一格、兩件圍不死）
    check(P.bedA.stand.join() === '10,3' && P.bedB.stand.join() === '15,11' && P.bedC.stand.join() === '9,6', '（前提）bedA 站 (10,3)、bedB 站 (15,11)、bedC 站 (9,6)（修正 5 的側邊站位）');
    const ringOf = (s, tag) => { const o = {}; let i = 0; for (const d of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const c = s[0] + d[0], r = s[1] + d[1]; if (Grid.placeable(map, c, r)) o[tag + '-' + (++i)] = spotAt(c, r); } return o; };
    for (const id of ['bedA', 'bedB', 'bedC']) {
        const ring = ringOf(P[id].stand, id);
        check(Object.keys(ring).length === 3, id + ' 的站位 (' + P[id].stand + ') 四周剛好三格能擺（另一邊是花圃）：要三件才圍得死（' + Object.keys(ring).length + ' 格）');
        choke(id + ' 的站位 (' + P[id].stand + ') 被四周三件圍住：只搬一件', ring, 1);
        const two = {}; Object.keys(ring).slice(0, 2).forEach(k => { two[k] = ring[k]; });
        const tw = settled(two, {});
        check(tw.moves.length === 0 && tw.why.length === 0, id + ' 的站位四周只擺兩件：路照樣通，什麼都不搬');
    }
    const ringA = ringOf(P.bedA.stand, 'make'), ringAIds = Object.keys(ringA);
    const rA = choke('bedA 的站位被三件圍死＋(18,4) 一件在小屋裡＋(12,10) 一件沒擋路', Object.assign({}, ringA, { 'make-h': spotAt(18, 4), 'make-z': spotAt(12, 10) }), 2);
    check(rA.where['make-z'] === '12,10' && rA.where['make-h'] !== 'hut' && rA.moves.some(m => m.id === 'make-h') && rA.moves.filter(m => ringAIds.indexOf(m.id) >= 0).length === 1, '沒擋路的那件不動、小屋裡那件搬了、圍站位的三件只搬一件（' + rA.moves.map(m => m.id).join() + '）');
    const ring = choke('(17,8)、(19,8)、(18,9) 三件圍住小屋門口 (18,8)：只搬一件', { 'make-1': spotAt(17, 8), 'make-2': spotAt(19, 8), 'make-3': spotAt(18, 9) }, 1);
    check(['make-1', 'make-2', 'make-3'].filter(id => ring.where[id] === { 'make-1': '17,8', 'make-2': '19,8', 'make-3': '18,9' }[id]).length === 2, '圍住小屋門口的另外兩件留在原位');
    // 兩層圍牆：一件搬開還不夠，要搬到真的有一條路
    const thick = { 't-1': spotAt(17, 8), 't-2': spotAt(19, 8), 't-3': spotAt(18, 9), 't-4': spotAt(17, 9), 't-5': spotAt(19, 9), 't-6': spotAt(16, 8), 't-7': spotAt(20, 8) };
    const thickRes = settled(thick, {});
    check(thickRes.why.length === 0 && thickRes.moves.length >= 1 && thickRes.moves.length <= 2, '小屋門口被兩層圍住：搬最少的幾件（' + thickRes.moves.map(m => m.id).join() + '）、路都通' + (thickRes.why.length ? '：' + thickRes.why.join('、') : ''));
    // 同時有不能擺的、圍死的
    // 修正 5：站位那一格改成 bedA 的 (10,3)、圍死的改成 bedA 站位四周三件（原本是 (7,4) 和 (8,4) 一件）
    const mixedSp = { 'm-1': spotAt(18, 4), 'm-2': spotAt(6, 2), 'm-3': spotAt(19, 1), 'm-4': spotAt(P.bedA.stand[0], P.bedA.stand[1]), 'm-6': spotAt(17, 8), 'm-7': spotAt(19, 8), 'm-8': spotAt(18, 9), 'm-9': spotAt(12, 10) };
    const mixedRing = ringOf(P.bedA.stand, 'm-5');
    const mixed = choke('同時有不能擺的（小屋裡、花圃、後牆、bedA 的站位）和圍死的（bedA 站位四周三件、小屋門口三件）', Object.assign(mixedSp, mixedRing), 6);
    const mixedMoved = mixed.moves.map(m => m.id);
    check(['m-1', 'm-2', 'm-3', 'm-4'].every(id => mixedMoved.indexOf(id) >= 0) && Object.keys(mixedRing).filter(id => mixedMoved.indexOf(id) >= 0).length === 1 && ['m-6', 'm-7', 'm-8'].filter(id => mixedMoved.indexOf(id) >= 0).length === 1,
        '同時有兩種：不能擺的四件都搬、圍站位的三件搬一件、圍門口的三件搬一件（' + mixedMoved.join() + '）');
    check(mixed.where['m-9'] === '12,10' && ['m-6', 'm-7', 'm-8'].filter(id => mixedMoved.indexOf(id) < 0).every(id => mixed.where[id] === { 'm-6': '17,8', 'm-7': '19,8', 'm-8': '18,9' }[id]), '同時有兩種：沒擋路的、圍門口但沒被挑中的都不動');
    // 出現了的瓶子、訪客（optional）佔的格子也算擋路，也不會被搬上去
    const fixedBoth = { '19,14': '@bottle', '22,9': '@visitor' };
    check(Grid.keepsReach(map, fixedBoth, -9, -9), '（前提）瓶子、訪客都出現時，空的營地路都通');
    const rBoth = choke('瓶子、訪客都出現時，三件圍死 bedA 的站位＋(18,4) 一件在小屋裡', Object.assign(ringOf(P.bedA.stand, 'make'), { 'make-h': spotAt(18, 4) }), 2, fixedBoth);
    check(rBoth.moves.some(m => m.id === 'make-h'), '瓶子、訪客都出現時：小屋裡那件也搬了（' + rBoth.moves.map(m => m.id).join() + '）');
    // 訪客的站位 (21,9)：右邊是訪客、上下左三件圍住
    choke('訪客出現、訪客的站位 (21,9) 被 (20,9)、(21,8)、(21,10) 圍住', { 'v-1': spotAt(20, 9), 'v-2': spotAt(21, 8), 'v-3': spotAt(21, 10) }, 1, fixedBoth);
    const visitorGone = settled({ 'v-1': spotAt(20, 9), 'v-2': spotAt(21, 8), 'v-3': spotAt(21, 10) }, {});
    check(visitorGone.moves.length === 0 && visitorGone.why.length === 0, '同樣三件、訪客沒出現：(22,9) 那一格可以走，站位本來就走得到，什麼都不搬');
    // 同一格存了兩件（多台合併）：時間晚的留著，另一件搬到旁邊（寫回存檔，畫面上就不會有沒檢查路的挪位）
    const dup = settled({ 'd-1': spotAt(12, 10, 5), 'd-2': spotAt(12, 10, 9) }, {});
    check(dup.why.length === 0 && dup.moves.length === 1 && dup.moves[0].id === 'd-1' && dup.where['d-2'] === '12,10', '同一格兩件：時間晚的 d-2 留著、d-1 搬到旁邊');
    // 鍵順序：spots、occ 的鍵換個順序，結果一字不差（同一格兩件時間一樣、兩件搶同一個最近的空格，都要跟順序無關）
    const orderCase = { 'z-1': spotAt(18, 4, 5), 'a-2': spotAt(18, 4, 5), 'k-3': spotAt(8, 4, 7), 'k-4': spotAt(12, 10, 3), 'b-5': spotAt(12, 10, 3), 'q-6': spotAt(17, 8), 'q-7': spotAt(19, 8), 'q-8': spotAt(18, 9) };
    const reversed = {};
    for (const id of Object.keys(orderCase).reverse()) reversed[id] = orderCase[id];
    const shuffled = {};
    const rnd0 = seeded(77);
    for (const id of Object.keys(orderCase).sort(() => rnd0() - 0.5)) shuffled[id] = orderCase[id];
    const occRev = { '22,9': '@visitor', '19,14': '@bottle' };
    const o1 = JSON.stringify(planEvictions(map, orderCase, fixedBoth)), o2 = JSON.stringify(planEvictions(map, reversed, occRev)), o3 = JSON.stringify(planEvictions(map, shuffled, fixedBoth));
    check(o1 === o2 && o1 === o3, '鍵順序不同（spots 倒過來、打亂，occ 倒過來）：結果一字不差');
    check(settled(orderCase, fixedBoth).why.length === 0, '鍵順序那一組套用之後：能擺、不疊、路通、再跑一次回空');

    // ----- 隨機：舊地圖（S1 之前）上合法的擺法，到新地圖上跑 planEvictions -----
    // 舊地圖＝S1 之前的 campmap.js（git 的 HEAD 版），內容照抄在這裡，測試的時候不叫 git
    const OLD_MAP = {
        rows: [
            'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
            'TTT..TT..TTTT...TTT..######T',
            'TT..B..............R.######T',
            'T....................######T',
            'T...B..................=...T',
            'T......................=...T',
            'T..B...................=..BT',
            'T........=========.....=...T',
            'T...,,...===================',
            'T...,,...=========.........T',
            'T.B..........=.............T',
            'T............=........B....T',
            'R............=.............R',
            '::...........=..........::::',
            '::::::::::::::::::::::::::::',
            ':::::~~:::::::::::::::::~~::',
            '~~~:::~~~~~~~~~~~~~~~~::~~~~',
            '~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
            '~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
            '~~~~~~~~~~~~~~~~~~~~~~~~~~~~'
        ],
        yard: { c: 1, r: 1, cols: 26, rows: 15 },
        home: [11, 8],
        places: {
            tent: { cells: [11, 5, 3, 2], stand: [12, 7] }, sign: { cells: [15, 6, 1, 1], stand: [15, 7] }, fire: { cells: [13, 8, 1, 1], stand: [12, 8] },
            plant: { cells: [4, 7, 1, 1], stand: [4, 8] }, bottle: { cells: [19, 14, 1, 1], stand: [19, 13], optional: true },
            visitor: { cells: [22, 9, 1, 1], stand: [21, 9], optional: true }, ruins: { cells: [22, 2, 3, 2], stand: [23, 4] }
        }
    };
    const old = Grid.parseMap(OLD_MAP);
    check(old.yard.c === map.yard.c && old.yard.cols === map.yard.cols && old.yard.rows === map.yard.rows && Grid.keepsReach(old, {}, -9, -9), '（前提）舊地圖讀得進來、yard 跟新地圖一樣、路都通');
    // 「容易圍到新站位」的格子：新站位的上下左右，舊地圖上能擺的（隨機時一半從這裡挑，才常常碰到圍死）
    const hot = [];
    for (const id of Object.keys(P)) for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = P[id].stand[0] + d[0], r = P[id].stand[1] + d[1]; if (Grid.placeable(old, c, r) && hot.indexOf(K(c, r)) < 0) hot.push(K(c, r)); }
    const oldCells = [];
    for (let r = 0; r < old.rows; r++) for (let c = 0; c < old.cols; c++) if (Grid.placeable(old, c, r)) oldCells.push([c, r]);
    const rnd = seeded(20261227);
    const stat = { runs: 0, moved: 0, maxMoved: 0, bagged: 0, choked: 0, chokeMoves: 0, maxChoke: 0, extra: 0, bad: [], orderBad: 0 };
    for (let t = 0; t < 600; t++) {
        const fixedOcc = {};
        if (rnd() < 0.4) fixedOcc['19,14'] = '@bottle';
        if (rnd() < 0.4) fixedOcc['22,9'] = '@visitor';
        const want = Math.floor(rnd() * 81), occ = Object.assign({}, fixedOcc), sp = {};
        let placed = 0;
        for (let tries = 0; placed < want && tries < want * 6 + 40; tries++) {
            const cell = rnd() < 0.5 ? hot[Math.floor(rnd() * hot.length)].split(',').map(Number) : oldCells[Math.floor(rnd() * oldCells.length)];
            if (occ[K(cell[0], cell[1])] || !Grid.keepsReach(old, occ, cell[0], cell[1])) continue;
            const id = 'x-' + String(placed).padStart(2, '0');
            occ[K(cell[0], cell[1])] = id;
            sp[id] = Object.assign(Grid.spotOfCell(old, cell[0], cell[1]), { at: 1 + Math.floor(rnd() * 5) });
            placed++;
        }
        const hutN = placed < 80 && rnd() < 0.3 ? Math.min(80 - placed, 1 + Math.floor(rnd() * 4)) : 0;
        for (let i = 0; i < hutN; i++) sp['y-' + i] = { bag: 1, in: 'hut', u: 0.1 + i * 0.2, v: 0.5, at: 2 };
        if (rnd() < 0.3) sp['w-bag'] = { bag: 1, at: 3 };
        const res = settled(sp, fixedOcc);
        stat.runs++;
        if (res.why.length) stat.bad.push(t + '：' + res.why.join('、'));
        stat.moved += res.moves.length; stat.maxMoved = Math.max(stat.maxMoved, res.moves.length);
        stat.bagged += res.moves.filter(m => m.to === 'bag').length;
        // 只看「存的格子新地圖上能擺」的那幾件：本來路就通的話一件都不該搬（最少件數）；不通的話記下搬了幾件
        const keep = {}, keepIds = [];
        for (const id of Object.keys(sp)) { if (sp[id].bag) continue; const c = Grid.cellOfSpot(map, sp[id].u, sp[id].v); if (Grid.placeable(map, c.c, c.r)) { keep[K(c.c, c.r)] = id; keepIds.push(id); } }
        const keptMoved = res.moves.filter(m => keepIds.indexOf(m.id) >= 0).length;
        if (Grid.keepsReach(map, Object.assign({}, fixedOcc, keep), -9, -9)) { if (keptMoved) stat.extra++; }
        else { stat.choked++; stat.chokeMoves += keptMoved; stat.maxChoke = Math.max(stat.maxChoke, keptMoved); }
        if (t % 10 === 0) {
            const rev = {};
            for (const id of Object.keys(sp).reverse()) rev[id] = sp[id];
            if (JSON.stringify(planEvictions(map, rev, fixedOcc)) !== JSON.stringify(res.moves)) stat.orderBad++;
        }
    }
    console.log('    隨機 ' + stat.runs + ' 組：平均搬 ' + (stat.moved / stat.runs).toFixed(2) + ' 件、最多 ' + stat.maxMoved + ' 件、進背包 ' + stat.bagged + ' 次；有站位被圍死的 ' + stat.choked + ' 組，為了路搬的平均 ' + (stat.chokeMoves / Math.max(1, stat.choked)).toFixed(2) + ' 件、最多 ' + stat.maxChoke + ' 件');
    check(stat.bad.length === 0, '隨機 ' + stat.runs + ' 組舊存檔：套用之後每件都在能擺的格子、不疊、沒有不見、路都通、再跑一次回空' + (stat.bad.length ? '：' + stat.bad.slice(0, 3).join('｜') : ''));
    check(stat.extra === 0, '隨機：路本來就通的那幾組，擺得下的擺設一件都沒被搬（' + stat.extra + ' 組多搬了）');
    check(stat.choked >= 50, '隨機：真的有不少組碰到站位被圍死（' + stat.choked + ' 組，要 ≥ 50 組才算有測到）');
    check(stat.orderBad === 0, '隨機：鍵順序倒過來，結果一樣（' + stat.orderBad + ' 組不一樣）');
}

console.log('小屋存檔合併（營地小屋與種花 S1：cleanSpot 留 in、laterSpot、spotWhere、Save.where）');
{
    const W = camp => ({ v: 2, progress: {}, look: null, lookAt: 0, world: { camp, seen: [], days: {}, queue: {} } });
    const inHut = { bag: 1, in: 'hut', u: 0.42, v: 0.58, at: 5 }, washed = { bag: 1, at: 5 };
    const c1 = cleanBundle(W({ 'make-3': inHut })).world.camp['make-3'];
    check(c1 && c1.bag === 1 && c1.in === 'hut' && c1.u === 0.42 && c1.v === 0.58 && c1.at === 5, 'cleanSpot 留著 in、u、v（' + JSON.stringify(c1) + '）');
    const c2 = cleanBundle(W({ 'make-3': { bag: 1, in: 'tent', u: 0.4, v: 0.6, at: 5 }, 'make-4': { in: 'hut', u: 0.4, v: 0.6, at: 5 } })).world.camp;
    check(JSON.stringify(c2['make-3']) === '{"bag":1,"at":5}' && c2['make-4'].in === undefined && c2['make-4'].bag === undefined, '認不得的 in 洗成背包；沒有 bag 的不算在小屋（照舊是地上）');
    const ab = mergeBundles(W({ 'make-3': inHut }), W({ 'make-3': washed })).world.camp['make-3'];
    const ba = mergeBundles(W({ 'make-3': washed }), W({ 'make-3': inHut })).world.camp['make-3'];
    check(ab.in === 'hut' && ba.in === 'hut' && JSON.stringify(ab) === JSON.stringify(ba), 'laterSpot：{bag,in,u,v,at:5} 對 {bag,at:5}，兩種合併順序都是帶 in 的贏');
    const later = mergeBundles(W({ 'make-3': inHut }), W({ 'make-3': { bag: 1, at: 6 } })).world.camp['make-3'];
    const later2 = mergeBundles(W({ 'make-3': { bag: 1, at: 6 } }), W({ 'make-3': inHut })).world.camp['make-3'];
    check(later.in === undefined && later.at === 6 && later2.in === undefined, 'at 大的照樣贏（晚收進背包的蓋掉小屋裡的）');
    const ground = { u: 0.5, v: 0.5, at: 5 };
    const g1 = mergeBundles(W({ 'make-3': inHut }), W({ 'make-3': ground })).world.camp['make-3'], g2 = mergeBundles(W({ 'make-3': ground }), W({ 'make-3': inHut })).world.camp['make-3'];
    check(g1.in === 'hut' && g2.in === 'hut', 'at 一樣時，小屋裡的也贏地上的（兩種順序一樣）');
    const h2 = { bag: 1, in: 'hut', u: 0.1, v: 0.2, at: 5 };
    const hh = mergeBundles(W({ x: inHut }), W({ x: h2 })).world.camp.x;
    check(!!hh && hh.in === 'hut' && JSON.stringify(hh) === JSON.stringify(mergeBundles(W({ x: h2 }), W({ x: inHut })).world.camp.x), '兩邊都在小屋裡、時間一樣：照舊比內容，順序無關');
    check(sameBundle(mergeBundles(W({ x: inHut }), W({ x: inHut })), W({ x: inHut })) && !sameBundle(W({ x: inHut }), W({ x: washed })), 'sameBundle 看得出 in 的差別');
    check(cleanBundle({ v: 3, progress: {}, world: { camp: { 'make-3': inHut }, extra: 1 } }).v === 2, '（現況）cleanBundle 不看 v，一律吐第二版');
    check(spotWhere(null) === null && spotWhere(undefined) === null && spotWhere(ground) === 'ground' && spotWhere(washed) === 'bag' && spotWhere(inHut) === 'hut', 'spotWhere：null／ground／bag／hut 四種');
    // Save.where：拿 save.js 本身（Node 沒有 localStorage，prefs 自己退回記憶體）
    let saveMod = null;
    try { saveMod = await import('../save.js'); } catch (e) { saveMod = null; }
    check(!!saveMod, 'save.js 在 Node 載得進來（測 Save.where 用）');
    if (saveMod) {
        const S = saveMod.Save;
        S.reset();
        const w0 = S.where('make-1');
        S.placeItem('make-1', 0.5, 0.5);
        const w1 = S.where('make-1');
        S.bagItem('make-1');
        const w2 = S.where('make-1');
        S.placeIndoor('make-1', 0.42, 0.58);
        const w3 = S.where('make-1'), sp = S.spot('make-1');
        check(w0 === null && w1 === 'ground' && w2 === 'bag' && w3 === 'hut', 'Save.where：還沒放過 null、地上 ground、背包 bag、小屋 hut（' + [w0, w1, w2, w3].join('／') + '）');
        check(sp.bag === 1 && sp.in === 'hut' && sp.u === 0.42 && sp.v === 0.58 && sp.at > 0, 'placeIndoor 存成 { bag: 1, in: hut, u, v, at }（舊版讀到會當成在背包）');
        S.placeItem('make-2', 0.2, 0.2); S.placeItem('make-3', 0.3, 0.3); S.bagItem('make-4');
        check(S.placedCount() === 3 && S.placedCount(['make-1', 'make-4']) === 1, 'placedCount：地上＋小屋（背包不算），可以只數給的那幾件');
        S.placeItem('make-1', 0.5, 0.5);
        check(S.where('make-1') === 'ground' && S.spot('make-1').in === undefined, '從小屋拿回地上：in 不見了');
        S.reset();
    }
}

{
    // 營地小屋與種花 S1：新檔和這次改的純函式檔沒有舊 iPad 不能用的寫法；savemerge.js 照舊不 import 任何東西、hutplan.js 只 import campgrid.js
    const strip = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const name of ['hutplan.js', 'campgrid.js', 'campmap.js', 'save.js', 'savemerge.js', 'camphints.js']) {
        const src = strip(name);
        check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^await\b/m.test(src), name + ' 沒有舊 iPad 不能用的寫法');
    }
    check(!/^\s*import\b/m.test(strip('savemerge.js')) && !/^\s*import\b/m.test(strip('camphints.js')), 'savemerge.js、camphints.js 不 import 任何東西');
    const imps = strip('hutplan.js').match(/^\s*import\b.*$/gm) || [];
    check(imps.length === 1 && /from '\.\/campgrid\.js'/.test(imps[0]), 'hutplan.js 只 import campgrid.js');
}

console.log('告示板的位置、室內佈置、牆和地板（營地小屋與種花 S4、S5：campmap、hutplan 的 indoorWhy／indoorFree／HUT_WALLS／HUT_FLOORS）');
{
    const map = Grid.parseMap(CAMP_MAP), K = (c, r) => c + ',' + r;
    // 小事 A：告示板從 (15,6) 左移到 (14,6)，站 (14,7)（原本被小屋的左屋簷擋一角）
    const S = map.places.sign;
    check(S.cells.join() === '14,6,1,1' && S.stand.join() === '14,7', '告示板在 (14,6)、站 (14,7)（' + S.cells.join() + '／' + S.stand.join() + '）');
    check(map.solid[K(14, 6)] && !Grid.placeable(map, 14, 6) && map.reserved[K(14, 7)] && !map.solid[K(14, 7)], '(14,6) 擋著、不能擺；(14,7) 能站、不能擺');
    check(!map.solid[K(15, 6)] && Grid.placeable(map, 15, 6) && !map.reserved[K(15, 7)] && Grid.placeable(map, 15, 7), '舊位置 (15,6)、(15,7) 空出來了：能走、能擺');
    const tent = map.places.tent.cells;
    check(!(14 >= tent[0] && 14 < tent[0] + tent[2] && 6 >= tent[1] && 6 < tent[1] + tent[3]) && Object.keys(map.places).every(id => id === 'sign' || map.placeAt[K(14, 6)] !== id), '(14,6) 沒有撞到帳篷 c11-13 或別的固定物');
    check(map.ground[6][14] !== 'water' && !map.props.some(p => p.c === 14 && p.r === 6) && Object.values(STARTER_CELLS).every(c => !(c[0] === 14 && (c[1] === 6 || c[1] === 7))), '(14,6) 不是水、沒有樹石頭；不是基本擺設約定的格子');
    check(Grid.keepsReach(map, {}, -9, -9) && !!Grid.findPath(map, {}, { x: map.home.c + 0.5, y: map.home.r + 0.5 }, { c: 14, r: 7 }), '搬了之後 home 到每個站位（含 (14,7)）都走得到');
    // 舊存檔擺在 (14,6)、(14,7) 的擺設：開營地要搬走；(15,6) 的留在原位
    const sp = c => Grid.spotOfCell(map, c[0], c[1]);
    const mv = planEvictions(map, { a: Object.assign({ at: 5 }, sp([14, 6])), b: Object.assign({ at: 6 }, sp([14, 7])), c: Object.assign({ at: 7 }, sp([15, 6])) }, {});
    const ids = mv.map(m => m.id).join();
    const landed = mv.every(m => m.to !== 'bag' && (() => { const cc = Grid.cellOfSpot(map, m.to.u, m.to.v); return Grid.placeable(map, cc.c, cc.r); })());
    check(ids === 'a,b' && landed, '舊存檔在 (14,6)、(14,7) 的兩件搬到旁邊能擺的格子、(15,6) 的不動（搬了 ' + ids + '）');
    check(planEvictions(map, { c: Object.assign({ at: 7 }, sp([15, 6])) }, {}).length === 0, '擺在 (15,6) 的一件：新地圖上不用搬');

    // 牆和地板：五款、id 跟 hut3d 畫得出來的一樣、認不得畫成預設
    check(HUT_WALLS.map(s => s.id).join() === 'plain,stripe,dot,check,leaf' && HUT_FLOORS.map(s => s.id).join() === 'wood,tile,mat,stone,rug', '五款牆 plain／stripe／dot／check／leaf、五款地板 wood／tile／mat／stone／rug');
    check(HUT_WALLS.every(s => !!s.name && /^[a-z0-9_-]{1,24}$/.test(s.id)) && HUT_FLOORS.every(s => !!s.name && /^[a-z0-9_-]{1,24}$/.test(s.id)), '每一款都有名字、id 合存檔的規則（savemerge 的 STYLE）');
    check(HUT3D_WALLS.join() === HUT_WALLS.map(s => s.id).join() && HUT3D_FLOORS.join() === HUT_FLOORS.map(s => s.id).join(), 'hut3d.js 畫得出來的款式跟 hutplan.js 的清單一樣');
    check(HUT_DEFAULT.wall === HUT_WALLS[0].id && HUT_DEFAULT.floor === HUT_FLOORS[0].id, '預設是清單的第一款（plain／wood）');
    const J = x => JSON.stringify(x);
    check(J(hutStyleOf({ wall: 'dot', floor: 'rug' })) === '{"wall":"dot","floor":"rug"}' && J(hutStyleOf({ wall: '', floor: '' })) === '{"wall":"plain","floor":"wood"}' && J(hutStyleOf(null)) === '{"wall":"plain","floor":"wood"}', 'hutStyleOf：認得的照用、空字串和沒有存檔是預設');
    const odd = { wall: 'newstyle-9', floor: 'x_y' }, oddCopy = J(odd);
    check(J(hutStyleOf(odd)) === '{"wall":"plain","floor":"wood"}' && J(odd) === oddCopy, '認不得的款式畫成預設、不改傳進來的那一份（不寫回存檔）');

    // 室內佈置的規則（indoorWhy）
    const hm = makeHutMap(map), D = HUT.door;
    check(indoorWhy(hm, {}, 17, 3) === '' && indoorWhy(hm, {}, D[0], D[1]) === 'ground' && indoorWhy(hm, {}, HUT.out[0], HUT.out[1]) === 'out' && indoorWhy(hm, {}, 15, 4) === 'out', '室內空格可以放；門格 ground；門外那一格、屋外 out');
    check(indoorWhy(hm, { [K(17, 3)]: 'x' }, 17, 3) === 'full', '有東西的格子 full');
    // 門格左右上三格都放了＝門被圍死（第三格放下去時說 path）
    check(indoorWhy(hm, { [K(17, 7)]: 'a', [K(19, 7)]: 'b' }, 18, 6) === 'path', '門格旁邊三格放了兩格，第三格（門的正上方）放下去會把門圍死：path');
    // 一條從左牆到右牆的牆把後半間隔開：最後一格放下去說 path
    const wall = {};
    for (const c of [16, 17, 18, 19, 20]) wall[K(c, 4)] = 'w' + c;
    check(indoorWhy(hm, wall, 21, 4) === 'path' && indoorWhy(hm, wall, 17, 6) === '', '一整排把後面隔開的最後一格：path；放在別的地方可以');
    // 角落一件被兩件圍住：空格都還走得到，不算擋路（規格是「門到每一格的路」）；可是角落是空的、被兩件圍住就是 path
    check(indoorWhy(hm, { [K(16, 2)]: 'corner', [K(17, 2)]: 'n' }, 16, 3) === '' && indoorWhy(hm, { [K(17, 2)]: 'n' }, 16, 3) === 'path', '擺設被圍住不算擋路；空的角落被圍住才是 path');
    // 照規則一直放，最多放得下幾件、放完每一格空的都走得到；數字不小於 INDOOR_MAX（24 件放得下）
    const occ = {};
    let n = 0;
    for (;;) { const cell = indoorFree(hm, occ, D[0], D[1]); if (!cell) break; occ[K(cell.c, cell.r)] = 'i' + n++; }
    let ok = true;
    for (const k of Object.keys(occ)) { const [c, r] = k.split(',').map(Number); const o2 = Object.assign({}, occ); delete o2[k]; if (indoorWhy(hm, o2, c, r) !== '') ok = false; }
    check(n >= INDOOR_MAX && n <= 35 && ok, '從門口往裡一直放（indoorFree）：放得下 ' + n + ' 件（≥ INDOOR_MAX ' + INDOOR_MAX + '）、每一件拿起來再放回去都合規則');
    check(indoorFree(hm, occ, D[0], D[1]) === null, '放滿之後 indoorFree 回 null');
    // 隨機擺法：indoorWhy 說可以的，放下去之後從門走得到每一格空的
    const rnd = seeded(20261227 + 4);
    let bad = 0, tries = 0;
    for (let t = 0; t < 300; t++) {
        const o = {};
        for (let i = 0; i < 40; i++) { const c = 16 + Math.floor(rnd() * 6), r = 2 + Math.floor(rnd() * 6); if (indoorWhy(hm, o, c, r) === '') o[K(c, r)] = 'x' + i; }
        tries++;
        const seen = {}, q = [[D[0], D[1]]];
        seen[K(D[0], D[1])] = 1;
        while (q.length) { const cur = q.pop(); for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = cur[0] + d[0], r = cur[1] + d[1]; if (seen[K(c, r)] || Grid.isBlocked(hm, c, r, o)) continue; seen[K(c, r)] = 1; q.push([c, r]); } }
        for (let r = 2; r < 8; r++) for (let c = 16; c < 22; c++) if (!o[K(c, r)] && !seen[K(c, r)]) bad++;
    }
    check(bad === 0, '隨機 ' + tries + ' 種照規則的擺法：每一格空的都從門走得到（走不到 ' + bad + ' 格）');

    // 2026-12-28 planIndoorEvictions：開營地、refresh 時把小屋裡不合規則的擺設搬開（門格、同一格兩件、牆外、超過 24 件、把空格跟門隔開）
    {
        const sp = (c, r, at) => { const s = Grid.spotOfCell(hm, c, r); return { bag: 1, in: 'hut', u: s.u, v: s.v, at }; };
        const apply = (spots, moves, at) => { const o = Object.assign({}, spots); for (const m of moves) o[m.id] = m.to === 'bag' ? { bag: 1, at } : { bag: 1, in: 'hut', u: m.to.u, v: m.to.v, at }; return o; };
        // 檢查一份存檔的室內：門格空、不重複、≤ 24、每一格空的從門走得到；回不對的地方（'' ＝都對）
        const audit = spots => {
            const o = {};
            let n = 0;
            for (const id of Object.keys(spots)) {
                const s = spots[id];
                if (!s || s.in !== 'hut') continue;
                if (!(typeof s.u === 'number' && s.u >= 0 && s.u <= 1 && typeof s.v === 'number' && s.v >= 0 && s.v <= 1)) return id + ' 的 u／v 不對';
                const c = Grid.cellOfSpot(hm, s.u, s.v), k = K(c.c, c.r);
                if (c.c === D[0] && c.r === D[1]) return id + ' 在門格';
                if (o[k]) return k + ' 兩件';
                o[k] = id; n++;
            }
            if (n > INDOOR_MAX) return '室內 ' + n + ' 件';
            const seen = {}, q = [[D[0], D[1]]];
            seen[K(D[0], D[1])] = 1;
            while (q.length) { const cur = q.pop(); for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = cur[0] + d[0], r = cur[1] + d[1]; if (seen[K(c, r)] || Grid.isBlocked(hm, c, r, o)) continue; seen[K(c, r)] = 1; q.push([c, r]); } }
            for (let r = 2; r < 8; r++) for (let c = 16; c < 22; c++) if (!o[K(c, r)] && !seen[K(c, r)]) return '(' + c + ',' + r + ') 從門走不到';
            return '';
        };
        // 回報的那一個：(17,7)、(19,7)、(18,6) 三件把門圍住，其他 33 格走不到
        const fence = { a: sp(17, 7, 10), b: sp(19, 7, 20), c: sp(18, 6, 30) };
        const fm = planIndoorEvictions(hm, fence), fa = apply(fence, fm, 99);
        check(audit(fence) !== '' && fm.length === 1 && fm[0].to !== 'bag' && audit(fa) === '' && planIndoorEvictions(hm, fa).length === 0,
            'planIndoorEvictions：三件把門圍住＝只搬一件、搬完每一格空的都走得到、再跑一次回 []（' + J(fm) + '）');
        check(planIndoorEvictions(hm, {}).length === 0 && planIndoorEvictions(hm, { x: sp(17, 3, 1), y: { u: 0.5, v: 0.5, at: 2 }, z: { bag: 1, at: 3 } }).length === 0, 'planIndoorEvictions：空的、合規則的、地上和背包的都不動');
        const dup = { p: sp(17, 3, 5), q: sp(17, 3, 9), d: sp(D[0], D[1], 1), w: { bag: 1, in: 'hut', u: 1.4, v: -0.3, at: 2 } };
        const dm = planIndoorEvictions(hm, dup);
        check(dm.map(m => m.id).join() === 'd,p,w' && audit(apply(dup, dm, 99)) === '', 'planIndoorEvictions：同一格兩件留晚的（q）、門格的、牆外的都搬（' + J(dm) + '）');
        // 隨機：1200 份任意的室內存檔
        const rr = seeded(20261228);
        const pick = a => a[Math.floor(rr() * a.length)];
        let fails = [], moved = 0, bagged = 0, runs = 0;
        for (let t = 0; t < 1200; t++) {
            const spots = {}, n0 = Math.floor(rr() * 42);
            for (let i = 0; i < n0; i++) {
                const id = 'f' + Math.floor(rr() * 1e6).toString(36) + i, at = pick([0, 1, 2, 3, 1766880000000 + Math.floor(rr() * 1e6)]), kind = rr();
                if (kind < 0.65) spots[id] = sp(16 + Math.floor(rr() * 6), 2 + Math.floor(rr() * 6), at);             // 室內某一格（含門格、重複）
                else if (kind < 0.8) spots[id] = { bag: 1, in: 'hut', u: rr(), v: rr(), at };                         // 格子裡任意一點
                else if (kind < 0.88) spots[id] = { bag: 1, in: 'hut', u: pick([-0.5, 1.2, NaN, '0.3', null]), v: pick([rr(), 2, -1]), at };     // 牆外、不是數字
                else if (kind < 0.94) spots[id] = { u: rr(), v: rr(), at };                                         // 地上（不歸它管）
                else spots[id] = { bag: 1, at };                                                                    // 背包
            }
            const moves = planIndoorEvictions(hm, spots);
            runs++;
            const after = apply(spots, moves, 1766990000000);
            const why = audit(after);
            const hutIds = Object.keys(spots).filter(id => spots[id].in === 'hut').sort();
            const lost = Object.keys(spots).length !== Object.keys(after).length || hutIds.some(id => !(after[id].in === 'hut' || (after[id].bag && !after[id].in)));
            const others = moves.some(m => spots[m.id].in !== 'hut');
            const again = planIndoorEvictions(hm, after);
            // 鍵順序打亂：結果一樣
            const keys = Object.keys(spots), shuf = {};
            for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); const x = keys[i]; keys[i] = keys[j]; keys[j] = x; }
            for (const k of keys) shuf[k] = spots[k];
            const same = J(planIndoorEvictions(hm, shuf)) === J(moves);
            if (why || lost || others || again.length || !same) fails.push(t + '：' + (why || (lost ? '少了東西' : others ? '搬了不是屋裡的' : again.length ? '再跑一次還要搬 ' + J(again) : '鍵順序不同結果不同')));
            moved += moves.filter(m => m.to !== 'bag').length; bagged += moves.filter(m => m.to === 'bag').length;
        }
        check(fails.length === 0, 'planIndoorEvictions 隨機 ' + runs + ' 份室內存檔：門格空、每一格空的都從門走得到、不重複、≤ 24 件、沒有少東西、只動屋裡的、再跑一次回 []、跟鍵順序無關（搬 ' + moved + ' 件、收進背包 ' + bagged + ' 件）' + (fails.length ? '；' + fails.slice(0, 3).join('；') : ''));
    }
}

console.log('花：種子和生長（營地小屋與種花 S6：garden.js、Save.onRecord、Daily 的過關勾子）');
{
    const G = Garden, J = x => JSON.stringify(x);
    const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };
    const D1 = 'devaaaa1', D2 = 'devbbbb2', DAY1 = '2026-12-27', DAY2 = '2026-12-28';

    // 五種花、小知識
    check(G.FLOWERS.map(f => f.id).join() === 'sunflower,tulip,cosmos,hibiscus,rose', '五種花：向日葵、鬱金香、波斯菊、扶桑花、玫瑰');
    for (const f of G.FLOWERS) {
        check(/^[a-z]+$/.test(f.id) && !!f.name && !!f.icon && (f.shape === 'flat' || f.shape === 'cup') && f.colors.length >= 1 && f.colors.every(c => /^#[0-9A-Fa-f]{6}$/.test(c)) && /^#[0-9A-Fa-f]{6}$/.test(f.center), f.id + '：id、名字、icon、形狀、顏色都有');
        check(f.ask === undefined, f.id + '：沒有 ask（沒有畫面用到，2026-12-28 修正 3 拿掉）');
        check(Array.from(f.fact).length <= FIND_LIMITS.fact && f.fact.length > 5, f.id + '：小知識的字數在上限內（' + FIND_LIMITS.fact + '）');
        check(G.FLOWER_CHECKED[f.id] === '', f.id + '：大人還沒看過（FLOWER_CHECKED 是空的）');
        check(G.flowerById(f.id) === f, f.id + '：flowerById 找得到');
    }
    check(Object.keys(G.FLOWER_CHECKED).join() === G.FLOWERS.map(f => f.id).join() && G.FLOWERS.filter(f => f.shape === 'cup').length === 2, 'FLOWER_CHECKED 的鑰匙跟五種花一樣；杯形兩種（鬱金香、玫瑰）');
    check(!G.flowerVisible('tulip') && G.flowerVisible('tulip', true) && G.flowerVisible(G.FLOWERS[1], true) && !G.flowerVisible('nope', true) && !G.flowerVisible(null, true), 'flowerVisible：沒看過不顯示、?draft 顯示、不認得的不顯示');
    for (const checked of ['', '2026-12-28']) for (const draft of [false, true]) {
        G.FLOWER_CHECKED.tulip = checked;
        check(G.flowerVisible('tulip', draft) === factVisible({ checked }, draft), 'flowerVisible 跟 finds.js 的 factVisible 同一個意思（checked=' + (checked || '空') + '、draft=' + draft + '）');
    }
    G.FLOWER_CHECKED.tulip = '2026-12-28';
    check(G.flowerVisible('tulip') && !G.flowerVisible('rose'), '大人看過鬱金香（FLOWER_CHECKED 填了）之後只有鬱金香的小知識顯示');
    G.FLOWER_CHECKED.tulip = '';
    // 營地小屋與種花 S8：花圃面板和隊員說的字（camphints.js）
    {
        const H = await import('../camphints.js');
        check(['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf'].every(k => G.flowerById(k) === null && !G.flowerVisible(k, true)), 'S8 flowerById／flowerVisible：物件原型上的名字（constructor、__proto__…）都當成認不得');
        check(H.gardenSeedLine(3) === '種子：3' && H.gardenSeedLine(-2) === '種子：0' && H.gardenSeedLine(undefined) === '種子：0', 'S8 gardenSeedLine：「種子：N」，負的、沒給當 0');
        check(H.gardenFrameHint(0, 5) === H.GARDEN_NO_SEED && H.gardenFrameHint(2, 0) === '這一塊種滿了。' && H.gardenFrameHint(2, 3) === '點一格來種花。（種子：2）', 'S8 gardenFrameHint：沒種子說怎麼拿、種滿了、有種子有空格叫她點一格');
        check([0, 1, 2, 5].map(H.gardenStageName).join() === '小芽,花苞,開花了,開花了', 'S8 gardenStageName：0 小芽、1 花苞、2 以上開花了');
        check(H.gardenBloomNote(0, G.STAGES) === '再過 2 關就開花。' && H.gardenBloomNote(1, G.STAGES) === '再過 1 關就開花。' && H.gardenBloomNote(2, G.STAGES) === '已經長到最大了，會一直開著。', 'S8 gardenBloomNote：還要過幾關（照 STAGES 算）');
        check(H.gardenPlantedNote('玫瑰') === '種好玫瑰了！過一關，它就會長大。' && H.GARDEN_NO_SEED === '還沒有種子。過關會拿到種子，一天最多三包。', 'S8 種好、沒種子的那一句（2026-12-28：統一叫「種子」、不說「過一關就會」）');
        const all = [H.GARDEN_PICK_TITLE, H.GARDEN_PULL, H.GARDEN_PULL_AGAIN, H.GARDEN_KEEP, H.GARDEN_NO_SEED, H.GARDEN_PULLED, H.GARDEN_HIDDEN, H.GARDEN_CANT];
        check(all.every(s => typeof s === 'string' && s.length > 0 && Array.from(s).length <= 24), 'S8 花圃的字都有、都不長（≤ 24 字）');
        check(H.GARDEN_FACT_LATER === '', 'S8 還沒看過的花：卡上的事實那一行是空的（2026-12-28 拿掉「等大人看過就會出現」）');
        check([H.GARDEN_NO_SEED, H.GARDEN_PULLED, H.gardenFrameHint(0, 3), G.giftNote({ seed: 1, full: false, grew: 1 })].every(s => s.indexOf('花種') < 0), '小孩看得到的字都叫「種子」，不叫「花種」');
        check(H.HUT_2D === '這裡進不了小屋。' && H.GARDEN_2D === '這裡只能看花，不能種。', '2D 營地點小屋、花圃的那一句不提「3D 營地」，也不提「平板」（電腦上也會出現）');
        check([H.HUT_2D, H.GARDEN_2D].every(s => s.indexOf('平板') < 0 && s.indexOf('3D') < 0), '2D 那兩句不提裝置');
    }
    check(G.SEED_PER_PACK === 1 && G.PACKS_PER_DAY === 3 && G.BAG_MAX === 10 && G.STAGES === 3 && G.PULL_REFUND === undefined && G.PREV_MAX === GARDEN_LIMITS.prev && G.DEBT_PER_GIFT === 1 && G.COUNT_LIMITS.got === GARDEN_LIMITS.seedMax && G.COUNT_LIMITS.n === GARDEN_LIMITS.nMax && G.COUNT_LIMITS.today === GARDEN_LIMITS.todayMax, '常數照使用者 2026-12-27 定的：1 顆／3 包／10 顆／三階；拔花一定還種子（沒有 PULL_REFUND 了）；每次補債最多 1 顆；prev、got、n、today 的上限 garden.js 和 savemerge.js 各一份、一樣');

    // 花圃格子編號：只認編號的樣子；位置從 map.places 來，不在 garden.js 寫死
    const gmap = Grid.parseMap(CAMP_MAP), lay = G.bedLayout(CAMP_MAP.places), K = (c, r) => c + ',' + r;
    check(G.ALL_SLOTS.length === 30 && new Set(G.ALL_SLOTS).size === 30 && lay.slots.join() === G.ALL_SLOTS.join(), 'ALL_SLOTS 三十格，跟 campmap 的三塊花圃排出來的一樣（A0..A9、B0..B9、C0..C9）');
    const at0 = s => lay.cellOfSlot(s).join();
    check(at0('A0') === '5,2' && at0('A4') === '9,2' && at0('A5') === '5,3' && at0('A9') === '9,3' && at0('B0') === '16,10' && at0('B9') === '20,11' && at0('C0') === '4,5' && at0('C9') === '8,6', '格子編號＝(r−r0)×5＋(c−c0)：A0 在 (5,2)、A5 在 (5,3)、B9 在 (20,11)、C0 在 (4,5)');
    check(G.ALL_SLOTS.every(s => { const [c, r] = lay.cellOfSlot(s); return lay.slotOf(c, r) === s && gmap.beds[K(c, r)] === G.bedOf(s) && gmap.solid[K(c, r)]; }), '每一格：slotOf／cellOfSlot 來回對得上，在 map.beds 裡、是 solid');
    check(lay.slotOf(10, 2) === null && lay.slotOf(4, 2) === null && lay.cellOfSlot('D0') === null && lay.cellOfSlot('constructor') === null && lay.cellOfSlot('__proto__') === null && lay.slotOf('constructor', 1) === null, '花圃外面、不是編號的都回 null');
    check(G.bedOf('A3') === 'bedA' && G.bedOf('C9') === 'bedC' && G.bedOf('D0') === null && G.bedOf('A10') === null && G.bedOf('a3') === null && G.bedOf(5) === null, 'bedOf：編號 → 哪一塊花圃');
    check(G.isSlot('A0') && G.isSlot('C9') && !G.isSlot('A10') && !G.isSlot('D0') && !G.isSlot('') && !G.isSlot(null) && !G.isSlot('constructor'), 'isSlot 只認 A0..C9');
    let universe = 0, agree = true;
    for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')) for (let i = 0; i < 12; i++) { const s = L + i; universe++; if (GARDEN_LIMITS.slot.test(s) !== G.isSlot(s)) agree = false; }
    check(agree && universe === 312, 'savemerge 的格子編號規則跟 garden.js 的 isSlot 一樣（A0..Z11 全比對）');
    check(GARDEN_LIMITS.gMax === G.STAGES - 1, 'savemerge 的 g 上限＝STAGES－1（兩邊各寫一份，要一起改）');

    // 過關送種子：一天最多 3 包、換一天又送
    let g = G.emptyGarden();
    deepFreeze(g);
    const gifts = [];
    for (let i = 0; i < 5; i++) { const r = G.giftOnRecord(g, D1, DAY1); g = deepFreeze(r.garden); gifts.push(r.seed + (r.full ? 'F' : '')); }
    check(gifts.join() === '1,1,1,0,0' && G.seedCount(g) === 3 && G.givenToday(g, DAY1) === 3 && G.givenToday(g, DAY2) === 0, '一天過 5 關只送 3 包（' + gifts.join() + '），袋子 3 顆，今天送了 3 包');
    const r2 = G.giftOnRecord(g, D1, DAY2);
    check(r2.seed === 1 && !r2.full && G.seedCount(r2.garden) === 4 && G.givenToday(r2.garden, DAY2) === 1 && G.givenToday(r2.garden, DAY1) === 3 && r2.garden.seeds[D1].day === DAY2 && J(r2.garden.seeds[D1].prev) === J([[DAY1, 3]]), '換一天又送（4 顆，新的一天送了 1 包；前一天的 3 包收進 prev，還查得到）');
    check(J(g) === J(deepFreeze(JSON.parse(J(g)))), '送種子沒有改到傳進來的那一份（凍結過還是沒丟錯）');
    // 袋子滿了不送
    const full = deepFreeze({ seeds: { [D1]: { got: 10, n: 4, day: '', today: 0, prev: [] } }, plots: {}, ext: {} });
    const rf = G.giftOnRecord(full, D1, DAY1);
    check(rf.seed === 0 && rf.full === true && rf.garden === full, '袋子 10 顆時不送（full: true，原樣傳回）');
    const nine = deepFreeze({ seeds: { [D1]: { got: 9, n: 3, day: '', today: 0, prev: [] } }, plots: {}, ext: {} });
    const rn = G.giftOnRecord(nine, D1, DAY1), rn2 = G.giftOnRecord(rn.garden, D1, DAY1);
    check(rn.seed === 1 && G.seedCount(rn.garden) === 10 && rn2.seed === 0 && rn2.full === true, '9 顆時送最後一顆，再來就滿了');
    const emptyG = () => G.emptyGarden();
    check(G.giftOnRecord(emptyG(), 'x', DAY1).seed === 0 && G.giftOnRecord(emptyG(), D1, '今天').seed === 0 && G.giftOnRecord(emptyG(), D1, '2026-1-1').seed === 0 && G.giftOnRecord(null, D1, DAY1).seed === 1 && G.giftOnRecord(G.giftOnRecord(emptyG(), D1, DAY1).garden, D1, DAY1).seed === 1, '裝置 id、日期不合法時什麼都不送；沒有花（null）當空的');

    // 兩台裝置同一天各送 2 包：合起來今天是 4（超過上限 3），之後不再送
    const two = (dev, n) => { let x = G.emptyGarden(); for (let i = 0; i < n; i++) x = G.giftOnRecord(x, dev, DAY1).garden; return x; };
    const gA = two(D1, 2), gB = two(D2, 2);
    for (const merged of [mergeGarden(gA, gB), mergeGarden(gB, gA)]) {
        check(G.givenToday(merged, DAY1) === 4 && G.seedCount(merged) === 4, '兩台各送 2 包，合起來今天是 4 包、袋子 4 顆（已經超過上限 3，不收回）');
        check(G.giftOnRecord(merged, D1, DAY1).seed === 0 && G.giftOnRecord(merged, D2, DAY1).seed === 0 && G.giftOnRecord(merged, D1, DAY1).full === false, '合併之後兩台都不再送（不是因為袋子滿）');
        check(G.giftOnRecord(merged, D1, DAY2).seed === 1, '換一天又送');
    }
    // 離線的兩台各送滿 3 包：當天 6 包，接受，不砍
    const s3A = two(D1, 3), s3B = two(D2, 3), s6 = mergeGarden(s3A, s3B);
    check(G.givenToday(s6, DAY1) === 6 && G.seedCount(s6) === 6 && G.giftOnRecord(s6, D2, DAY1).seed === 0, '兩台離線各送滿 3 包：當天 6 包留著（不收回），之後不再送');
    // 袋子超過上限：合併後留著，只是不再送
    const bagA = { seeds: { [D1]: { got: 5, n: 1, day: '', today: 0, prev: [] } }, plots: {}, ext: {} }, bagB = { seeds: { [D2]: { got: 6, n: 1, day: '', today: 0, prev: [] } }, plots: {}, ext: {} };
    const over = mergeGarden(bagA, bagB);
    check(G.seedCount(over) === 11 && G.giftOnRecord(over, D1, DAY1).full === true && G.giftOnRecord(over, D1, DAY1).seed === 0, '兩台各自合法、合起來 11 顆：留著不砍（seedCount 11），不再送、說袋子滿了');

    // growAll：最多長到 g=2，墓碑和開花的不動
    const base = deepFreeze({ seeds: {}, plots: { A0: { k: 'tulip', at: 5, g: 0 }, A1: { k: 'rose', at: 5, g: 1 }, A2: { k: 'cosmos', at: 5, g: 2 }, A3: { at: 9, x: 1 }, A4: { k: 'zzz', at: 5, g: 0 } }, ext: {} });
    const gr1 = G.growAll(base), gr2 = G.growAll(gr1.garden), gr3 = G.growAll(gr2.garden);
    check(gr1.grew === 3 && gr1.garden.plots.A0.g === 1 && gr1.garden.plots.A1.g === 2 && gr1.garden.plots.A2.g === 2 && gr1.garden.plots.A4.g === 1 && J(gr1.garden.plots.A3) === '{"at":9,"x":1}', 'growAll：沒開的長一階（認不得的種類也長），開花的和墓碑不動');
    check(gr2.grew === 2 && gr3.grew === 0 && gr3.garden === gr2.garden && Object.keys(gr3.garden.plots).every(s => gr3.garden.plots[s].x || gr3.garden.plots[s].g === 2), 'growAll 最多長到 g=2（再叫沒有變，原樣傳回）');
    let many = base.plots.A0 ? G.growAll(base).garden : null;
    for (let i = 0; i < 20; i++) many = G.growAll(many).garden;
    check(Object.keys(many.plots).every(s => many.plots[s].x || many.plots[s].g === 2) && G.growAll(G.emptyGarden()).grew === 0, '叫二十次也不會超過 g=2；沒有花時什麼都沒長');
    check(G.stageOf({ g: 7 }) === 2 && G.stageOf({ g: -1 }) === 0 && G.stageOf({}) === 0 && G.stageOf(null) === 0, 'stageOf 夾在 0..2');
    check(J(G.plantsOf(base).map(p => p.slot + p.g)) === '["A00","A11","A22","A40"]', 'plantsOf 只列活著的花，照編號排');
    {
        const big = G.plantsOf({ plots: { A0: { k: 'rose', g: 1, at: 1766880000123 }, A1: { k: 'rose', g: 0, at: 'x' }, A2: { k: 'rose', g: 0 } } });
        check(big.length === 3 && big[0].at === 1766880000123 && big[1].at === 0 && big[2].at === 0 && Object.keys(big[0]).join() === 'slot,k,g,at', 'plantsOf 的 at：毫秒時間戳不溢位（2026-12-28 以前 `| 0` 會變亂數）、不是數字回 0、欄位照舊');
    }

    // 種和拔
    const bag1 = deepFreeze(G.giftOnRecord(G.emptyGarden(), D1, DAY1).garden);
    check(G.plantAt(bag1, 'x', 'A0', 'tulip', 100).why === 'dev' && G.plantAt(bag1, D1, 'D0', 'tulip', 100).why === 'slot' && G.plantAt(bag1, D1, 'A0', 'cactus', 100).why === 'kind' && G.plantAt(G.emptyGarden(), D1, 'A0', 'tulip', 100).why === 'noseed', 'plantAt 失敗的原因：dev、slot、kind、noseed');
    const pl = G.plantAt(bag1, D1, 'A0', 'tulip', 1000);
    check(pl.ok && pl.garden.plots.A0.k === 'tulip' && pl.garden.plots.A0.g === 0 && pl.garden.plots.A0.at === 1000 && G.seedCount(pl.garden) === 0 && J(pl.garden.seeds) === J(bag1.seeds), '種下去：那一格 g=0、袋子 0（Σ got 一個都沒動，只是多了一朵活著的花）');
    const again = G.plantAt(pl.garden, D1, 'A0', 'rose', 2000), nosd = G.plantAt(pl.garden, D1, 'A1', 'rose', 2000);
    check(!again.ok && again.why === 'taken' && !nosd.ok && nosd.why === 'noseed' && again.garden === pl.garden, '有花的那一格不能再種；沒有種子不能種（原樣傳回）');
    const pu = G.pullAt(deepFreeze(pl.garden), D1, 'A0', 500);          // 這台時鐘比種的時候還慢：墓碑還是要比種下去的晚
    check(pu.ok && J(pu.garden.plots.A0) === '{"at":1001,"x":1}' && G.seedCount(pu.garden) === 1 && J(pu.garden.seeds) === J(bag1.seeds), '拔掉：墓碑 {at, x:1}（時間比種的那筆大，就算時鐘慢），花少一朵、種子自然回到袋子（計數一個都沒動）');
    check(G.pullAt(pu.garden, D1, 'A0', 9999).why === 'empty' && G.pullAt(pl.garden, D1, 'B3', 1).why === 'empty' && G.pullAt(pl.garden, D1, 'D0', 1).why === 'slot' && G.pullAt(pl.garden, 'x', 'A0', 1).why === 'dev', 'pullAt：墓碑、空格是 empty，不是編號是 slot，id 不合法是 dev');
    const re = G.plantAt(pu.garden, D1, 'A0', 'rose', 10);
    check(re.ok && re.garden.plots.A0.k === 'rose' && re.garden.plots.A0.at === 1002 && re.garden.plots.A0.g === 0 && G.seedCount(re.garden) === 0, '拔掉之後在同一格重種：時間比墓碑大（就算時鐘慢），種子又用掉');
    const loop = (() => { let x = pl.garden; for (let i = 0; i < 6; i++) { x = G.pullAt(x, D1, 'A0', 5).garden; x = G.plantAt(x, D1, 'A0', 'tulip', 5).garden; } return x; })();
    check(G.seedCount(loop) === 0 && G.plantsOf(loop).length === 1, '種了拔、拔了種來回六次：袋子沒有多出種子');

    // 「今天」換日跟 today.js 一致
    check(dayKey(new Date(2026, 11, 27, 23, 59, 59)) === DAY1 && dayKey(new Date(2026, 11, 28, 0, 0, 0)) === DAY2, '（今天.js）23:59:59 還是 12-27、00:00:00 就是 12-28');
    const night = G.giftOnRecord(two(D1, 3), D1, dayKey(new Date(2026, 11, 27, 23, 59, 59))), morning = G.giftOnRecord(two(D1, 3), D1, dayKey(new Date(2026, 11, 28, 0, 0, 0)));
    check(night.seed === 0 && morning.seed === 1, '23:59 送滿了不送；過了午夜（00:00）又送');
    check(G.giftNote(null) === '' && G.giftNote({ seed: 0, full: false, grew: 0 }) === '' && G.giftNote({ seed: 1, full: false, grew: 0 }) === '拿到一包種子' && G.giftNote({ seed: 1, full: false, grew: 2 }) === '拿到一包種子，營地的花長大了' && G.giftNote({ seed: 0, full: true, grew: 1 }) === '種子袋滿了，營地的花長大了' && G.giftNote({ seed: 0, full: true, grew: 0 }) === '種子袋滿了', 'giftNote：沒事不寫；花種、花長大了、袋子滿了合成一行');
    check(Array.from(G.giftNote({ seed: 1, full: false, grew: 1 })).length <= 14 && Array.from(G.giftNote({ seed: 0, full: true, grew: 1 })).length <= 14, 'giftNote 實際會出現的組合（送了＋長大、滿了＋長大）最長 14 個字（過關面板那一行不擠）');

    // 配上 Save、Daily：真的走一遍「過關 → 送種子、長一階」
    let saveMod = null, dailyMod = null;
    try { saveMod = await import('../save.js'); dailyMod = await import('../daily.js'); } catch (e) { console.log('    ', e && e.message); }
    check(!!saveMod && !!dailyMod, 'save.js、daily.js 在 Node 載得進來');
    if (saveMod && dailyMod) {
        const S = saveMod.Save, Daily = dailyMod.Daily;
        S.reset();
        Daily.setup([], {});
        Daily.setup([], {});             // 叫兩次也只掛一個勾子
        Daily.pretend(DAY1);
        const id = S.deviceId();
        check(/^[a-z0-9]{8}$/.test(id) && S.deviceId() === id, 'Save.deviceId：8 個小寫英數字、每次問都一樣');
        const k1 = S.record('make', 0, 3);
        check(!!k1.gift && k1.gift.seed === 1 && !k1.gift.full && k1.gift.grew === 0 && S.seeds() === 1 && S.takeRecord() === k1, '過一關（新關）：rec.gift 送了 1 顆、沒有花長大、袋子 1 顆');
        check(S.plantFlower('A0', 'tulip').ok && S.seeds() === 0 && S.garden().plots.A0.g === 0 && !S.plantFlower('A0', 'rose').ok && S.plantFlower('A1', 'rose').why === 'noseed', 'Save.plantFlower：種得下去；有花、沒種子都種不了');
        const k2 = S.record('make', 0, 3), k3 = S.record('make', 0, 2), k4 = S.record('make', 0, 3);
        check(k2.gift.seed === 1 && k2.gift.grew === 1 && k3.gift.seed === 1 && k3.gift.grew === 1 && S.garden().plots.A0.g === 2, '重玩同一關也送、也長：兩次之後開花（g=2）');
        check(k4.gift.seed === 0 && !k4.gift.full && k4.gift.grew === 0 && S.garden().plots.A0.g === 2 && S.seeds() === 2 && G.givenToday(S.garden(), DAY1) === 3, '第 4 次：今天送滿 3 包不送，花已經開了不長（花長大不受每天上限管，是因為沒有東西可以長了）');
        S.plantFlower('A1', 'rose');
        const k5 = S.record('make', 1, 1);
        check(k5.gift.seed === 0 && k5.gift.grew === 1 && S.garden().plots.A1.g === 1, '今天送滿了，花還是照長（A1 剛種的長到 g=1）');
        const before = J(S.garden()), before0 = J(S.record('make', 2, 0).gift);
        check(before0 === undefined && J(S.garden()) === before && S.seeds() === 1, '沒過關（0 顆星）：不送種子、不長花、沒有 gift');
        check(S.record('make', 3, 0) && J(S.garden()) === before, '再來一次 0 顆星也一樣');
        Daily.pretend(DAY2);
        const k6 = S.record('make', 0, 3);
        check(k6.gift.seed === 1 && k6.gift.grew === 1 && S.garden().plots.A1.g === 2 && G.givenToday(S.garden(), DAY2) === 1, '換一天（?day=）又送');
        for (let i = 0; i < 12; i++) S.record('make', 0, 3);
        check(S.seeds() >= 0 && S.seeds() <= 10 && G.givenToday(S.garden(), DAY2) === 3, '連過很多關：今天最多送 3 包、袋子在 0..10');
        // 袋子滿了：不送，但花照長
        S.reset(); S.setGarden({ seeds: { [S.deviceId()]: { got: 11, n: 1, day: '', today: 0, prev: [] } }, plots: { B0: { k: 'cosmos', at: 7, g: 0 } }, ext: {} });
        const kf = S.record('make', 0, 3);
        check(kf.gift.seed === 0 && kf.gift.full === true && kf.gift.grew === 1 && S.seeds() === 10, '袋子滿了：rec.gift.full，不送，但花照長');
        const notes = Daily.resultNotes(kf);
        check(notes.lines.indexOf('種子袋滿了，營地的花長大了') >= 0, 'resultNotes 多一行「種子袋滿了，營地的花長大了」');
        S.reset();
        const k7 = S.record('make', 0, 3), n7 = Daily.resultNotes(k7);
        check(n7.lines.indexOf('拿到一包種子') >= 0 && n7.lines.filter(l => /種子|花/.test(l)).length === 1, 'resultNotes 有「拿到一包種子」這一行，而且種子、花的字只有一行');
        const n8 = Daily.resultNotes({ game: 'make', level: 0, stars: 3, best: 3, improved: false, before: 3, first: false, gift: { seed: 0, full: false, grew: 0 } });
        check(n8.lines.every(l => !/花/.test(l)) && Daily.resultNotes(null).lines.length === 0 && Daily.resultNotes({ game: 'make', level: 0, stars: 3, first: false }).lines.every(l => !/花/.test(l)), '沒事就沒有花的那一行（沒有 gift、gift 全是 0、沒有 rec）');
        // 勾子出錯不能讓過關壞掉
        const warn = console.warn; let warned = 0; console.warn = () => { warned++; };
        const off = S.onRecord(() => { throw new Error('壞掉的勾子'); });
        let k8 = null, thrown = false;
        try { k8 = S.record('make', 1, 2); } catch (e) { thrown = true; }
        off();
        console.warn = warn;
        check(!thrown && !!k8 && k8.stars === 2 && warned === 1 && S.stars('make', 1) === 2 && !!k8.gift, '勾子丟錯：過關照樣存好、rec 照樣回、其他勾子（花）照樣跑');
        let called = 0; const off2 = S.onRecord(() => { called++; }); S.record('make', 2, 1); off2(); S.record('make', 2, 1);
        check(called === 1, 'onRecord 回的函式可以取消');
        // 訪客的短任務不叫 Save.record：兩支畫面都是先處理 short 再記
        for (const name of ['games/measure.js', 'games/quiz.js']) {
            const src = fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
            check(src.indexOf('short: true') >= 0 && src.indexOf('short: true') < src.indexOf('Save.record('), name + '：訪客的短任務先 return，才輪到 Save.record（所以不送種子、不長花）');
        }
        const mk = await import('../games/makelogic.js'), rl = await import('../games/routelogic.js'), sd = await import('../games/sudokulogic.js');
        check([mk.makeStars(99), measureStars(99), rl.routeStars(99, 1), speakStars(99, 99), sd.sudokuStars(99)].every(n => n >= 1), '每個遊戲過關最少 1 顆星（沒有「0 顆星也過關」的路）');
        Daily.pretend('');
        check(Daily.key === dayKey(new Date()) || Daily.key === dayKey(new Date(Date.now() + 1000)), 'Daily.key（種子用的「今天」）跟 today.js 的 dayKey 一樣');
        S.reset();
    }
}

console.log('花：合併（營地小屋與種花 S6：cleanGarden、mergeGarden、world.garden）');
{
    const G = Garden, J = x => JSON.stringify(x);
    const D1 = 'devaaaa1', D2 = 'devbbbb2', DAY1 = '2026-12-27', DAY2 = '2026-12-28';
    const W = (extra) => Object.assign({ camp: {}, seen: [], days: {}, queue: {} }, extra || {});
    const B = world => ({ v: 2, progress: {}, look: null, lookAt: 0, world });

    // 舊存檔：沒有 garden／hut，clean 之後不會多出空殼
    const oldWorld = { camp: { 'make-1': { u: 0.5, v: 0.5, at: 5 } }, seen: ['make-1'], days: { [DAY1]: { bottle: '0' } }, queue: { bottle: 1 } };
    const oldBundle = { v: 2, progress: { make: { 0: { stars: 3, plays: 1, at: 9 } } }, look: null, lookAt: 0, world: oldWorld };
    const cw = cleanBundle(oldBundle).world;
    check(Object.keys(cw).sort().join() === 'camp,days,queue,seen' && !('garden' in cw) && !('hut' in cw), '舊存檔 clean 之後只有 camp、days、queue、seen，沒有多出 garden／hut');
    check(J(cleanBundle(oldBundle)) === J(cleanBundle(cleanBundle(oldBundle))) && sameBundle(oldBundle, mergeBundles(oldBundle, oldBundle)) && !('garden' in mergeBundles(oldBundle, oldBundle).world) && !('hut' in mergeBundles(oldBundle, B(W())).world), '舊存檔合併、合自己：照舊，沒有多出空殼');
    for (const junk of [null, undefined, {}, [], 5, 'x', { seeds: {}, plots: {}, ext: {} }, { seeds: [], plots: 'a', ext: 3 }, { seeds: { devaaaa1: { got: 0 } } }, { plots: { A0: { at: 0, k: 'tulip' } } }]) {
        check(cleanGarden(junk) === null && !('garden' in cleanBundle(B({ garden: junk })).world), '空的或看不懂的 garden 洗掉、欄位不出現（' + J(junk) + '）');
    }
    for (const junk of [null, {}, [], 5, 'x', { wall: '', floor: '', at: 0 }, { wall: 'BAD STYLE', floor: 'x'.repeat(40), at: 0 }]) {
        check(cleanHut(junk) === null && !('hut' in cleanBundle(B({ hut: junk })).world), '空的或看不懂的 hut 洗掉、欄位不出現（' + J(junk) + '）');
    }
    check(J(Object.keys(cleanBundle(B({ garden: { seeds: { [D1]: { got: 1 } } }, hut: { wall: 'dot', floor: 'wood', at: 5 } })).world).sort()) === '["camp","days","garden","hut","queue","seen"]', '有花、有款式的存檔：兩欄都在');
    check(mergeBundles(B(W({ garden: { seeds: { [D1]: { got: 2 } } }, hut: { wall: 'dot', floor: '', at: 3 } })), B(W())).world.garden.seeds[D1].got === 2 && mergeBundles(B(W()), B(W({ hut: { wall: 'dot', floor: '', at: 3 } }))).world.hut.wall === 'dot', '一邊有就留（花、款式都是；另一邊是舊存檔）');
    const rt = importText(exportText(B(W({ garden: { seeds: { [D1]: { got: 2, day: DAY1, today: 1 } }, plots: { A0: { k: 'rose', at: 5, g: 1 } } }, hut: { wall: 'leaf', floor: 'rug', at: 9 } })), s => Buffer.from(s, 'utf8').toString('base64')), s => Buffer.from(s, 'base64').toString('utf8'));
    check(!!rt && rt.world.garden.plots.A0.k === 'rose' && rt.world.garden.seeds[D1].got === 2 && rt.world.hut.floor === 'rug', '匯出再匯入（換裝置貼過去）：花和款式都帶得過去');

    // clean 的規則
    const dirty = cleanGarden({
        seeds: { [D1]: { got: 3.9, n: -2, used: 7, back: '2', day: '2026-12-27', today: 5 }, 'BAD': { got: 1 }, 'ab': { got: 1 }, 'constructor': { got: 4 }, __proto__x: { got: 1 }, [D2]: { got: 1e9, n: 1e12, day: '今天', today: 4, prev: [['2026-12-20', 2]] }, devcccc3: 'x' },
        plots: { A0: { k: 'tulip', at: 5, g: 99 }, A10: { k: 'tulip', at: 5 }, D0: { k: 'tulip', at: 5 }, a1: { k: 'tulip', at: 5 }, B1: { k: 'Tulip', at: 5 }, B2: { k: 'x'.repeat(30), at: 5 }, B3: { k: 'rose', at: 0 }, B4: { k: 'rose', at: -5 }, B5: { at: 7, x: 1, k: 'rose', g: 2 }, B6: { k: 'rose', at: 5, c: '#ff00aa' }, B7: { k: 'rose', at: 5, c: 'bad color!' }, B8: 'x', C0: { k: 'zz_9', at: 5, g: -1 }, '__proto__': { k: 'rose', at: 5 } },
        ext: {}
    });
    check(J(Object.keys(dirty.seeds)) === J(['constructor', D1, D2].sort()) && dirty.seeds[D1].got === 3 && dirty.seeds[D1].n === 0 && dirty.seeds[D1].today === 5 && J(Object.keys(dirty.seeds[D1])) === '["got","n","day","today","prev"]', 'seeds：id 不合法的、不是物件的丟掉；數字取整數、負的當 0；舊開發存檔的 used／back 直接忽略（不丟例外、不留在洗好的那份裡）');
    check(dirty.seeds[D2].got === GARDEN_LIMITS.seedMax && dirty.seeds[D2].n === GARDEN_LIMITS.nMax && dirty.seeds[D2].day === '' && dirty.seeds[D2].today === 0 && J(dirty.seeds[D2].prev) === '[["2026-12-20",2]]', 'seeds：數字有上限（got 99999、n 十億）；day 不合法就清成空、today 跟著 0（prev 照留）');
    check(J(Object.keys(dirty.plots)) === J(['A0', 'B5', 'B6', 'B7', 'C0']) && dirty.plots.A0.g === 2 && J(dirty.plots.B5) === '{"at":7,"x":1}' && dirty.plots.B6.c === '#ff00aa' && !('c' in dirty.plots.B7) && dirty.plots.C0.g === 0 && dirty.plots.A0.k === 'tulip', 'plots：只認 A0..C9；種類要小寫英數、at 要大於 0；g 夾在 0..2；墓碑只留 at、x；c 不合法就拿掉');
    check(Object.getPrototypeOf(dirty.plots) === Object.prototype && ({}).k === undefined && dirty.plots.k === undefined, '__proto__ 當鑰匙不會污染物件');
    const cc = cleanGarden(dirty);
    check(J(cc) === J(dirty), 'cleanGarden 洗兩次跟洗一次一樣');
    // ext
    const big = { at: 5, list: Array.from({ length: 64 }, () => 'x'.repeat(200)) };
    check(cleanGarden({ ext: big }) === null && J(cleanGarden({ seeds: { [D1]: { got: 1 } }, ext: big }).ext) === '{}', 'ext 超過 4KB：整包丟掉（沒有別的東西時整個 garden 也沒有）');
    const okExt = cleanGarden({ ext: { z: 1, a: { y: [1, 2, null], b: 'x' }, at: 7, bad: Infinity } });
    check(J(okExt.ext) === '{"a":{"b":"x","y":[1,2,null]},"at":7,"bad":null,"z":1}', 'ext 原樣留著（key 排好序、不是 JSON 的數字變 null）：' + J(okExt.ext));
    const evil = cleanGarden({ ext: JSON.parse('{"__proto__":{"polluted":1},"at":3,"deep":{"a":{"a":{"a":{"a":{"a":{"a":{"a":1}}}}}}}}') });
    check(({}).polluted === undefined && Object.getPrototypeOf(evil.ext) === Object.prototype && J(cleanGarden(evil)) === J(evil) && J(evil.ext).length < 200, 'ext 的 __proto__ 不污染、太深的截掉、洗兩次一樣');
    check(Array.from({ length: 80 }, (_, i) => i).length === 80 && cleanGarden({ ext: { l: Array.from({ length: 80 }, (_, i) => i) } }).ext.l.length === 64, 'ext 的陣列最多留 64 個');

    // 裝置數上限
    const crowd = (from, to, dayFor) => { const s = {}; for (let i = from; i < to; i++) s['dev' + String(10000 + i)] = { got: 1 + (i % 3), n: 1, day: dayFor ? dayFor(i) : '', today: 0 }; return { seeds: s }; };
    const c40 = cleanGarden(crowd(0, 40, i => (i === 39 ? DAY2 : '')));
    const rev = { seeds: {} }; for (const k of Object.keys(crowd(0, 40, i => (i === 39 ? DAY2 : '')).seeds).reverse()) rev.seeds[k] = crowd(0, 40, i => (i === 39 ? DAY2 : '')).seeds[k];
    check(Object.keys(c40.seeds).length === GARDEN_LIMITS.devices && 'dev10039' in c40.seeds && J(cleanGarden(rev)) === J(c40) && J(cleanGarden(c40)) === J(c40), '裝置超過 32 台：留 32 台（day 最晚的一定在）、跟輸入順序無關、洗兩次一樣');
    const cA = crowd(0, 25), cB = crowd(15, 40);
    check(J(mergeGarden(cA, cB)) === J(mergeGarden(cB, cA)) && J(mergeGarden(cA, cA)) === J(cleanGarden(cA)) && Object.keys(mergeGarden(cA, cB).seeds).length === 32, '超過 32 台時合併還是交換、合自己不變（結合律只保證在 32 台以內）');
    // 舊的裝置 id 被清掉（清瀏覽器資料）：舊那份計數留著，新 id 從 0 開始，不會重複算
    const wiped = mergeGarden({ seeds: { devoldold: { got: 5, n: 3, day: DAY1, today: 3 } }, plots: { A0: { k: 'tulip', at: 5, g: 0 }, A1: { k: 'rose', at: 5, g: 0 } } }, { seeds: { devnewnew: { got: 1, n: 1, day: DAY2, today: 1 } } });
    check(G.seedCount(wiped) === 4 && G.givenToday(wiped, DAY1) === 3 && G.givenToday(wiped, DAY2) === 1 && Object.keys(wiped.seeds).length === 2, '裝置 id 換了：舊 id 的計數留在存檔裡（袋子 5＋1－2 朵花＝4、當天的包數照算），沒有重複算也沒有掉');

    // 合併的規則（每一種情況寫出結果）
    const M = (a, b) => mergeGarden(a, b), SAME = (a, b) => J(M(a, b)) === J(M(b, a));
    const bagged = { seeds: { [D1]: { got: 1, n: 1, day: DAY1, today: 1 } } };
    const planted = G.plantAt(bagged, D1, 'A0', 'tulip', 100).garden;          // at 100、g 0，袋子 0
    // (1) 拔掉的花不會復活：一台拔掉、一台離線時把它長大
    const pulledA = G.pullAt(planted, D1, 'A0', 150).garden, grownB = G.growAll(planted).garden;
    for (const m of [M(pulledA, grownB), M(grownB, pulledA)]) check(J(m.plots.A0) === '{"at":150,"x":1}' && G.plantsOf(m).length === 0 && G.seedCount(m) === 1, '拔掉的不復活：另一台離線長大的那份輸給墓碑，種子還回去了（袋子 1）');
    // (2) 長大的不會倒退
    const grew1 = G.growAll(planted).garden;
    for (const m of [M(grew1, planted), M(planted, grew1)]) check(m.plots.A0.g === 1, '長大的不倒退：一台長到 g=1、一台還在 g=0，合起來 g=1');
    const grew2 = G.growAll(grew1).garden;
    for (const m of [M(grew2, grew1), M(grew1, grew2)]) check(m.plots.A0.g === 2, '一台 g=2、一台 g=1：g=2');
    for (const m of [M(grew1, G.growAll(planted).garden)]) check(m.plots.A0.g === 1, '已知的取捨：兩台離線各過一關，合起來只長一階（g=1，不是 2）');
    // (3) 拔掉重種（較晚的新一株）贏過舊的、不管舊的長多大
    const replanted = G.plantAt(G.pullAt(planted, D1, 'A0', 150).garden, D1, 'A0', 'rose', 200).garden;
    for (const m of [M(replanted, grew2), M(grew2, replanted)]) check(m.plots.A0.k === 'rose' && m.plots.A0.g === 0 && m.plots.A0.at === 200, '拔掉重種：新的一株（晚的 at）贏過舊的，就算舊的長到開花');
    // (4) 同一格兩台各種一朵：晚的那朵留下，另一顆種子算種掉了
    const seedBoth = { seeds: { [D1]: { got: 1, n: 1, day: '', today: 0 }, [D2]: { got: 1, n: 1, day: '', today: 0 } } };
    const pA = G.plantAt(seedBoth, D1, 'B4', 'tulip', 100).garden, pB = G.plantAt(seedBoth, D2, 'B4', 'rose', 105).garden;
    for (const m of [M(pA, pB), M(pB, pA)]) check(m.plots.B4.k === 'rose' && m.plots.B4.at === 105 && G.plantsOf(m).length === 1 && G.seedCount(m) === 1 && m.seeds[D1].got === 1 && m.seeds[D2].got === 1, '同一格兩台各種一朵：晚的（玫瑰）留下、早的那朵不見，它的種子自動回到袋子（Σ got 2－1 朵花＝1）');
    const tieA = G.plantAt(seedBoth, D1, 'B4', 'tulip', 100).garden, tieB = G.plantAt(seedBoth, D2, 'B4', 'rose', 100).garden;
    check(SAME(tieA, tieB) && M(tieA, tieB).plots.B4.k === 'tulip', '同一毫秒各種不同的花：不管哪個順序都是同一個結果（種類字母大的贏：tulip）');
    // (5) 墓碑跟種下去剛好同一毫秒：墓碑贏
    const stoneEq = { plots: { A1: { at: 50, x: 1 } } }, flowerEq = { plots: { A1: { k: 'rose', at: 50, g: 2 } } };
    check(SAME(stoneEq, flowerEq) && M(stoneEq, flowerEq).plots.A1.x === 1, '墓碑跟種下去的 at 一樣：墓碑贏（兩種順序一樣）');
    // 兩台各自拔同一朵：都還種子，合起來多一顆（已知的小取捨）
    const pullX = G.pullAt(planted, D1, 'A0', 150).garden, pullY = G.pullAt(planted, D2, 'A0', 160).garden;
    const bothPull = M(pullX, pullY);
    check(SAME(pullX, pullY) && bothPull.plots.A0.x === 1 && bothPull.plots.A0.at === 160 && G.seedCount(bothPull) === 1, '兩台離線各拔同一朵：留較晚的墓碑，只還一顆（袋子是從花圃算的，不會多還）');
    // 兩台各種同一顆（同步來的種子）：Σ 變負，袋子顯示 0；下一次送種子時先補平，使用者看到的是「+1」
    const oneSeed = { seeds: { [D1]: { got: 1, n: 1, day: '', today: 0 } } };
    const debt = M(G.plantAt(oneSeed, D1, 'A0', 'tulip', 10).garden, G.plantAt(oneSeed, D2, 'A1', 'rose', 10).garden);
    check(G.plantsOf(debt).length === 2 && G.seedCount(debt) === 0 && debt.seeds[D1].got === 1 && !(D2 in debt.seeds), '兩台各用同一顆種子：花兩朵、袋子顯示 0（內部 Σ got－花＝−1，seedCount 夾在 0）');
    const paid = G.giftOnRecord(debt, D1, DAY1);
    check(paid.seed === 1 && G.seedCount(paid.garden) === 1 && G.seedCount(M(paid.garden, debt)) === 1 && G.seedCount(M(debt, paid.garden)) === 1, '下一次送種子時先把欠的補平：這一包送進來之後袋子真的是 1，再合併也還是 1');
    // ext 合併
    const eA = { ext: { at: 5, note: 'a' } }, eB = { ext: { at: 6, note: 'b' } }, eT1 = { ext: { at: 6, note: 'a' } }, eT2 = { ext: { at: 6, note: 'c' } };
    check(M(eA, eB).ext.note === 'b' && M(eB, eA).ext.note === 'b' && SAME(eT1, eT2) && M(eT1, eT2).ext.note === 'c', 'ext：at 晚的整包贏；at 一樣時比內容、跟順序無關');
    check(J(M({ ext: { at: 1, k: 1 } }, bagged).ext) === '{"at":1,"k":1}' && J(M(bagged, { ext: { at: 1, k: 1 } }).ext) === '{"at":1,"k":1}', 'ext：一邊有、一邊沒有，留有的那份');
    // seeds 欄位取大的、day 晚的贏
    const sA = { seeds: { [D1]: { got: 4, n: 3, day: DAY1, today: 2 } } }, sB = { seeds: { [D1]: { got: 3, n: 3, day: DAY1, today: 3 } } }, sC = { seeds: { [D1]: { got: 1, n: 2, day: DAY2, today: 1 } } }, sD = { seeds: { [D1]: { got: 2, n: 5, day: '2026-12-01', today: 1, prev: [[DAY1, 2]] } } };
    check(J(M(sA, sB).seeds[D1]) === J({ got: 4, n: 3, day: DAY1, today: 3, prev: [] }) && SAME(sA, sB), 'seeds：got 取大的；n 一樣（正常是同一份）時比 day、today，結果跟順序無關');
    check(J(M(sA, sC).seeds[D1]) === J({ got: 4, n: 3, day: DAY1, today: 2, prev: [] }) && SAME(sA, sC), 'seeds：n 大的整組 (n, day, today, prev) 贏，就算它的 day 比較早（不看日期）；got 還是取大的');
    check(J(M(sA, sD).seeds[D1]) === J({ got: 4, n: 5, day: '2026-12-01', today: 1, prev: [[DAY1, 2]] }) && SAME(sA, sD), 'seeds：n 大的那一份帶著 prev 整組贏');
    check(G.seedCount(M(sA, sB)) === 4 && G.seedCount({ seeds: { [D1]: { got: 0, n: 2, day: '', today: 0 } }, plots: { A0: { k: 'rose', at: 5, g: 0 } } }) === 0 && G.seedCount({ seeds: { [D1]: { got: 3 } }, plots: { A0: { k: 'rose', at: 5, g: 0 }, A1: { at: 6, x: 1 } } }) === 2, '袋子＝Σ got － 活著的花（墓碑不算），最少 0');
    // 舊的開發存檔（帶 used／back）：忽略那兩欄，不丟例外
    const legacy = { seeds: { [D1]: { got: 5, used: 2, back: 1, day: DAY1, today: 2 } }, plots: {}, ext: {} };
    check(J(cleanGarden(legacy).seeds[D1]) === J({ got: 5, n: 0, day: DAY1, today: 2, prev: [] }) && G.seedCount(legacy) === 5 && J(M(legacy, legacy)) === J(cleanGarden(legacy)) && G.giftOnRecord(legacy, D1, DAY1).seed === 1 && G.giftOnRecord(legacy, D1, DAY1).garden.seeds[D1].n === 1, '舊格式（used／back）：清理時忽略那兩欄、不丟例外；照新規則算（袋子 5），之後送種子照常');

    // 數值不繞回、日期、prev 排序（S6 修正 2）
    {
        const DAY0 = '2026-12-26', W32 = 4294967297;      // 2^32＋1：用 |0 會繞回成 1
        const big = cleanGarden({ seeds: { [D1]: { got: W32, n: W32, day: DAY1, today: W32, prev: [[DAY0, W32], ['2026-12-25', Infinity], ['2026-12-24', NaN], ['2026-12-23', -3], ['2026-12-22', 1e30]] } }, plots: { A0: { k: 'rose', at: 5, g: W32 }, A1: { k: 'rose', at: 5, g: 1e30 }, A2: { k: 'rose', at: 5, g: Infinity }, A3: { k: 'rose', at: 5, g: NaN }, A4: { k: 'rose', at: 5, g: '2' } } });
        check(big.seeds[D1].got === GARDEN_LIMITS.seedMax && big.seeds[D1].n === GARDEN_LIMITS.nMax && big.seeds[D1].today === 99 && J(big.seeds[D1].prev) === J([['2026-12-22', 99], [DAY0, 99]]), '超大數夾到上限、不繞回（today 2^32＋1 → 99、prev 的包數同樣、1e30 也是）；Infinity、NaN、負的當 0（那一筆 prev 丟掉）');
        check(big.plots.A0.g === 2 && big.plots.A1.g === 2 && big.plots.A2.g === 0 && big.plots.A3.g === 0 && big.plots.A4.g === 2 && J(cleanGarden(big)) === J(big), '花的階段 g：超大數夾到最大階段 2（不是繞回成 1）、Infinity／NaN 當 0；洗兩次一樣');
        check(G.stageOf({ g: W32 }) === 2 && G.stageOf({ g: Infinity }) === 0 && G.stageOf({ g: NaN }) === 0 && G.stageOf({ g: -1 }) === 0 && G.stageOf({ g: 1.9 }) === 1 && G.stageOf(null) === 0, 'garden.js 的 stageOf 也一樣：超大夾到 2、不是有限數當 0');
        const rawBig = { seeds: { [D1]: { got: W32, n: 1, day: DAY1, today: W32, prev: [[DAY0, W32]] } }, plots: {} };
        check(G.seedCount(rawBig) === GARDEN_LIMITS.seedMax && G.givenToday(rawBig, DAY1) === 99 && G.givenToday(rawBig, DAY0) === 99 && G.giftOnRecord(rawBig, D1, DAY1).seed === 0, '沒洗過的存檔直接餵 garden.js：袋子夾在 99999、今天的包數夾在 99（所以不會因為繞回成 1 又多送）');
        // 日期要是存在的日期（月 1～12、日 1～31，不查閏年）
        const bads = ['2026-13-01', '2026-00-10', '2026-12-32', '2026-12-00', '2026-1-01', '2026-12-3', 'abcd-ef-gh', '2026-99-99'];
        // 2026-12-28 起查日曆：2/30、2/31、4/31、平年 2/29 也不收（以前只看月 1～12、日 1～31，2026-02-31 會收）
        const calBads = ['2026-02-31', '2026-02-30', '2026-02-29', '2026-04-31', '2026-06-31', '2026-09-31', '2026-11-31', '2100-02-29', '0050-01-01'];
        const dayClean = cleanGarden({ seeds: { [D1]: { got: 1, day: '2026-13-01', today: 3, prev: bads.concat(calBads).map(d => [d, 2]).concat([['2028-02-29', 1], ['2000-02-29', 1], [DAY1, 1]]) } } });
        check(dayClean.seeds[D1].day === '' && dayClean.seeds[D1].today === 0 && J(dayClean.seeds[D1].prev) === J([['2000-02-29', 1], [DAY1, 1], ['2028-02-29', 1]]), '不存在的日期（月 13、日 32、月 0、日 0、格式不對、2/30、2/31、4/31、平年 2/29…）：day 清成空、prev 的那幾筆丟掉；閏年 2/29 照收');
        check(calBads.every(d => cleanGarden({ seeds: { [D1]: { got: 1, day: d, today: 2 } } }).seeds[D1].day === ''), '查日曆：day 是 2/30、4/31、平年 2/29 這種時清成空、today 跟著 0');
        check(bads.concat(calBads).every(d => G.giftOnRecord(G.emptyGarden(), D1, d).seed === 0) && G.giftOnRecord(G.emptyGarden(), D1, '2028-02-29').seed === 1 && G.giftOnRecord(G.emptyGarden(), D1, '2026-12-31').seed === 1, 'giftOnRecord：不存在的日期（含 2/31、平年 2/29）什麼都不送；閏年 2/29、12/31 照送');
        // prev 一律照日期排（最舊在前），結果跟輸入順序無關；同一天重複只留包數大的；超過 6 筆留最新的 6 天
        const pv = [['2026-12-24', 1], ['2026-12-20', 2], ['2026-12-22', 3], ['2026-12-21', 1], ['2026-12-23', 2], ['2026-12-19', 1], ['2026-12-18', 3], ['2026-12-22', 1]];
        const ord1 = cleanGarden({ seeds: { [D1]: { got: 1, day: DAY1, today: 1, prev: pv } } }), ord2 = cleanGarden({ seeds: { [D1]: { got: 1, day: DAY1, today: 1, prev: pv.slice().reverse() } } });
        check(J(ord1.seeds[D1].prev) === J([['2026-12-19', 1], ['2026-12-20', 2], ['2026-12-21', 1], ['2026-12-22', 3], ['2026-12-23', 2], ['2026-12-24', 1]]) && J(ord2) === J(ord1), 'prev：照日期排（最舊在前）、同一天只留包數大的、超過 6 筆留最新的 6 天、輸入反過來結果一樣');
    }

    // 合併時 n 大的那份整組贏，連 prev 也是它的（不是兩份的聯集）
    {
        const DAY0 = '2026-12-26';
        const nBig = { seeds: { [D1]: { got: 3, n: 9, day: DAY2, today: 1, prev: [[DAY0, 2], [DAY1, 1]] } } };
        const nSmall = { seeds: { [D1]: { got: 2, n: 4, day: DAY1, today: 3, prev: [[DAY0, 1], ['2026-12-20', 2]] } } };
        const m1 = mergeGarden(nBig, nSmall), m2 = mergeGarden(nSmall, nBig);
        check(J(m1.seeds[D1].prev) === J([[DAY0, 2], [DAY1, 1]]) && J(m2.seeds[D1].prev) === J(m1.seeds[D1].prev) && m1.seeds[D1].day === DAY2 && m1.seeds[D1].today === 1 && m1.seeds[D1].n === 9 && m1.seeds[D1].got === 3, '合併：n 大的那份整組 (n, day, today, prev) 贏，prev 就是它那份的（不是兩份的聯集；小的那份多出來的 2026-12-20 不見）');
    }

    // 隨機測試：合併的三個性質（交換、合兩次一樣、結合）各 2500 組；產生器故意讓同一台裝置在兩邊都有、n 常常一樣、day 一樣或不一樣、
    // 有墓碑、同一格不同花、缺欄位、帶舊的 used／back、帶 prev
    const rg = seeded(20261227), ri = n => Math.floor(rg() * n), pick = a => a[ri(a.length)];
    const DEVS = ['dev00001', 'dev00002', 'dev00003', 'dev00004', 'constructor'], DAYS = ['2026-12-26', '2026-12-27', '2026-12-28', '2099-01-01', '2026-13-45', '2026-12-00'], POOL = ['A0', 'A1', 'B3', 'C9', 'C0'], HUGE = [4294967297, 1e30, Infinity, NaN, -1, '7', 4294967296];
    const randPrev = () => { const out = []; for (let i = ri(4); i > 0; i--) out.push([pick(DAYS), rg() < 0.1 ? pick(HUGE) : ri(5)]); if (rg() < 0.1) out.push('x'); return out; };
    const randEntry = () => {
        const e = {};
        if (rg() < 0.9) e.got = rg() < 0.05 ? pick(HUGE) : ri(7);
        if (rg() < 0.85) e.n = rg() < 0.05 ? pick(HUGE) : ri(4);
        if (rg() < 0.85) e.day = rg() < 0.15 ? '' : pick(DAYS);
        if (rg() < 0.8) e.today = rg() < 0.08 ? pick(HUGE) : ri(5);
        if (rg() < 0.35) e.prev = randPrev();
        if (rg() < 0.2) { e.used = ri(5); e.back = ri(5); }
        if (rg() < 0.04) e.n = 'x';
        return e;
    };
    const randGarden = () => {
        const seeds = {}, plots = {};
        for (const d of DEVS) if (rg() < 0.6) seeds[d] = randEntry();
        for (const s of POOL) if (rg() < 0.6) { const at = pick([100, 101, 102, 200]); plots[s] = rg() < 0.3 ? { at, x: 1 } : Object.assign({ k: pick(['tulip', 'rose', 'cosmos']), at, g: rg() < 0.08 ? pick(HUGE) : ri(3) }, rg() < 0.2 ? { c: '#fff' } : {}); }
        const ext = rg() < 0.5 ? {} : { at: pick([0, 5, 6]), note: pick(['a', 'b']), list: [ri(3)] };
        return { seeds, plots, ext };
    };
    const sumGot = g => { let t = 0; if (g) for (const d of Object.keys(g.seeds)) t += g.seeds[d].got; return t; };
    let nonEmpty = 0, comm = 0, idem = 0, twice = 0, assoc = 0, mono = 0, nonneg = 0, atMax = 0, grow = 0, sameN = 0, sameDev = 0;
    const N = 2500;
    for (let i = 0; i < N; i++) {
        const a = randGarden(), b = randGarden(), c = randGarden();
        const ab = M(a, b), ba = M(b, a);
        if (ab) nonEmpty++;
        if (J(ab) === J(ba)) comm++;
        if (J(M(a, a)) === J(cleanGarden(a))) idem++;
        if (J(M(ab, b)) === J(ab) && J(M(ab, a)) === J(ab)) twice++;
        if (J(M(M(a, b), c)) === J(M(a, M(b, c)))) assoc++;
        const ca = cleanGarden(a) || { seeds: {}, plots: {} }, cb = cleanGarden(b) || { seeds: {}, plots: {} };
        for (const d of Object.keys(ca.seeds)) if (cb.seeds[d]) { sameDev++; if (ca.seeds[d].n === cb.seeds[d].n) sameN++; }
        let up = true, flowers = true;
        if (ab) {
            for (const side of [ca, cb]) for (const d of Object.keys(side.seeds)) { const e = side.seeds[d], m = ab.seeds[d]; if (!m || m.got < e.got || m.n < e.n) up = false; }
            for (const side of [ca, cb]) for (const s of Object.keys(side.plots)) {
                const e = side.plots[s], m = ab.plots[s];
                if (!m || m.at < e.at) up = false;
                else if (m.at === e.at && !e.x && !m.x && m.k === e.k && m.g < e.g) flowers = false;      // 同一株的階段不倒退
            }
            if (sumGot(ab) < sumGot(ca) || sumGot(ab) < sumGot(cb)) up = false;       // 合併前後 Σ got 不減少
        }
        if (up) mono++;
        if (flowers) grow++;
        const sc = G.seedCount(ab), sc2 = G.seedCount(M(M(a, c), b));
        if (sc >= 0 && sc2 >= 0 && isFinite(sc) && Number.isInteger(sc) && Number.isInteger(sc2)) nonneg++;
        if (!ab || Object.keys(ab.plots).every(s => ab.plots[s].g === undefined || ab.plots[s].g <= 2)) atMax++;
    }
    check(nonEmpty > N * 0.9 && sameDev > N && sameN > N * 0.2, '隨機合併測試不是空轉（' + nonEmpty + '／' + N + ' 組合起來不是空的；同一台兩邊都有 ' + sameDev + ' 次，其中 n 一樣 ' + sameN + ' 次）');
    check(comm === N, '花的合併：A 併 B ＝ B 併 A（' + comm + '／' + N + ' 組）');
    check(idem === N, '花的合併：自己併自己＝洗乾淨的自己（' + idem + '／' + N + ' 組）');
    check(twice === N, '花的合併：併兩次等於併一次（' + twice + '／' + N + ' 組）');
    check(assoc === N, '花的合併：三份怎麼括號都一樣（' + assoc + '／' + N + ' 組）');
    check(mono === N, '花的合併不讓任何裝置的 got、n、任何一格的時間退步，Σ got 前後不減少（' + mono + '／' + N + ' 組）');
    check(grow === N, '花的合併：同一株的階段不倒退（' + grow + '／' + N + ' 組）');
    check(nonneg === N && atMax === N, '袋子數量在任何合併順序下都是 ≥0 的整數；g 不會超過 2（' + nonneg + '、' + atMax + '／' + N + '）');
    // 整份存檔也一樣（world 裡有 camp、花、款式）
    const randBundle = () => B(Object.assign(W({ camp: rg() < 0.5 ? { 'make-1': { u: rg(), v: rg(), at: ri(5) } } : {} }), rg() < 0.7 ? { garden: randGarden() } : {}, rg() < 0.7 ? { hut: { wall: pick(['', 'dot', 'leaf']), floor: pick(['', 'wood', 'rug']), at: pick([0, 5, 6, 7]) } } : {}));
    let bc = 0, ba2 = 0, bi = 0;
    for (let i = 0; i < 1000; i++) {
        const a = randBundle(), b = randBundle(), c = randBundle();
        if (J(mergeBundles(a, b)) === J(mergeBundles(b, a))) bc++;
        if (J(mergeBundles(mergeBundles(a, b), c)) === J(mergeBundles(a, mergeBundles(b, c)))) ba2++;
        if (J(mergeBundles(a, a)) === J(cleanBundle(a)) && sameBundle(mergeBundles(mergeBundles(a, b), b), mergeBundles(a, b))) bi++;
    }
    check(bc === 1000 && ba2 === 1000 && bi === 1000, '整份存檔（營地、花、款式）：交換、結合、合自己都一樣（' + bc + '、' + ba2 + '、' + bi + '／1000 組）');
}

console.log('花：種子從花圃算（S6 修正：刷種子、每日上限、不變量隨機模擬、過關勾子的順序）');
{
    const G = Garden, J = x => JSON.stringify(x);
    const D1 = 'devaaaa1', D2 = 'devbbbb2', D3 = 'devcccc3', DAY0 = '2026-12-26', DAY1 = '2026-12-27', DAY2 = '2026-12-28', FUTURE = '2099-01-01';
    const M = (a, b) => mergeGarden(a, b) || G.emptyGarden();
    const clean = g => cleanGarden(g) || G.emptyGarden();       // 模擬 Save.setGarden：每次存都洗一遍
    const sumGot = g => { let t = 0; for (const d of Object.keys(g.seeds)) t += g.seeds[d].got; return t; };
    const alive = g => G.plantsOf(g).length;
    const deepFreezeLocal = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreezeLocal(o[k]); } return o; };
    const rr = seeded(31), ri = n => Math.floor(rr() * n);

    // ① 刷種子：兩台交替離線拔同一朵、合併、再種回去，重複 50 輪，袋子＋地上的花不增加
    {
        let a = clean(G.giftOnRecord(G.emptyGarden(), D1, DAY1).garden);
        a = clean(G.plantAt(a, D1, 'A0', 'tulip', 100).garden);
        let b = a, tick = 1000, ok = true, total0 = G.seedCount(a) + alive(a), bagMax = 0, aliveMax = 0;
        for (let round = 0; round < 50; round++) {
            const dA = round % 2 === 0 ? D1 : D2, dB = round % 2 === 0 ? D2 : D1;
            a = clean(G.pullAt(a, dA, 'A0', tick++).garden);        // 兩台各自離線拔同一朵
            b = clean(G.pullAt(b, dB, 'A0', tick++).garden);
            const m = M(a, b);                                      // 同步
            a = M(a, m); b = M(b, m);
            if (G.seedCount(a) + alive(a) !== total0 || G.seedCount(b) + alive(b) !== total0) ok = false;
            const who = round % 3 === 0 ? 'a' : 'b';                // 其中一台再種回去（輪流）
            const r = G.plantAt(who === 'a' ? a : b, who === 'a' ? D1 : D2, 'A0', 'tulip', tick++);
            if (!r.ok) ok = false;
            if (who === 'a') a = clean(r.garden); else b = clean(r.garden);
            const m2 = M(a, b); a = M(a, m2); b = M(b, m2);
            if (G.seedCount(a) + alive(a) !== total0) ok = false;
            bagMax = Math.max(bagMax, G.seedCount(a)); aliveMax = Math.max(aliveMax, alive(a));
        }
        check(ok && bagMax <= 1 && aliveMax <= 1 && sumGot(a) === 1, '刷種子：兩台輪流離線拔同一朵、合併、種回去 50 輪，袋子＋花一直是 ' + total0 + '，Σ got 沒動（袋子最多 ' + bagMax + '、花最多 ' + aliveMax + '）');
        const pa = G.pullAt(clean(G.plantAt(clean(G.giftOnRecord(G.emptyGarden(), D1, DAY1).garden), D1, 'B2', 'rose', 5).garden), D1, 'B2', 6).garden;
        check(G.seedCount(pa) === 1 && G.seedCount(M(pa, pa)) === 1 && G.seedCount(M(M(pa, pa), pa)) === 1, '同一朵拔一次或拔十次，合幾次都只還一顆');
    }

    // ② 未來日期：一台的紀錄曾經帶著 2099（用過 ?day=），回到真的今天過 10 關，中間反覆跟舊副本合併，今天只送 3 包
    {
        const base = { seeds: { [D1]: { got: 1, n: 5, day: FUTURE, today: 3, prev: [] } }, plots: {}, ext: {} };
        let g = clean(base), sent = 0;
        const snaps = [clean(base)];
        for (let i = 0; i < 10; i++) {
            const r = G.giftOnRecord(g, D1, DAY1);
            sent += r.seed;
            g = clean(r.garden);
            snaps.push(g);
            g = M(g, snaps[ri(snaps.length)]);                       // 跟雲端的舊副本（每個時間點存的都有）併
            g = M(snaps[ri(snaps.length)], g);
        }
        check(sent === 3 && G.givenToday(g, DAY1) === 3 && G.givenToday(g, FUTURE) === 3, '未來日期（2099）的舊紀錄：真的今天過 10 關只送 3 包（送了 ' + sent + '），2099 那天的 3 包還記著');
        // 另一台（沒用過 ?day=）一直拿舊的整份來併：D2 的舊副本也帶著未來日期
        let h = clean({ seeds: { [D1]: { got: 1, n: 5, day: FUTURE, today: 3 }, [D2]: { got: 1, n: 9, day: FUTURE, today: 3 } } }), sent2 = 0;
        for (let i = 0; i < 10; i++) { const r = G.giftOnRecord(h, D1, DAY1); sent2 += r.seed; h = M(clean(r.garden), clean({ seeds: { [D2]: { got: 1, n: 9, day: FUTURE, today: 3 } } })); }
        check(sent2 === 3, '兩台都帶過未來日期、反覆跟彼此的舊副本合併：今天（這台）也只送 3 包（送了 ' + sent2 + '）');
        // prev 滿了（6 天）又帶過未來日期：比 prev 最舊的還早的日子可能是被擠掉的，不送；比最舊的晚的日子照常送（隔天恢復），之後那一天的 3 包記在 prev 裡
        const fullPrev = () => clean({ seeds: { [D1]: { got: 1, n: 20, day: FUTURE, today: 3, prev: ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'].map(d => [d, 3]) } } });
        let early = fullPrev(), earlySent = 0;
        for (let i = 0; i < 6; i++) { const r = G.giftOnRecord(early, D1, '2026-12-10'); earlySent += r.seed; early = clean(r.garden); }
        let back = fullPrev(), backSent = 0, nextSent = 0;
        for (let i = 0; i < 6; i++) { const r = G.giftOnRecord(back, D1, DAY1); backSent += r.seed; back = clean(r.garden); }
        for (let i = 0; i < 6; i++) { const r = G.giftOnRecord(back, D1, DAY2); nextSent += r.seed; back = clean(r.garden); }
        check(earlySent === 0 && J(early) === J(fullPrev()) && backSent === 3 && nextSent === 3 && G.givenToday(back, FUTURE) === 3 && G.givenToday(back, DAY1) === 3, '未來日期又 prev 滿了：比 prev 最舊的還早的日子不送（' + earlySent + ' 包、紀錄沒動），比較晚的日子照送 3 包（' + backSent + '），隔天也 3 包（' + nextSent + '），2099 那天的 3 包還記著');
    }

    // ③ 時鐘往前再往回：單台，同一個日曆日總共不超過 3 包
    {
        const plan = [DAY1, DAY1, DAY0, DAY0, DAY1, DAY1, DAY1, DAY2, DAY2, DAY0, DAY0, DAY0, DAY2, DAY2, FUTURE, FUTURE, DAY1, FUTURE, FUTURE, FUTURE, DAY1, DAY0, DAY2, DAY1];      // 每一天都是送一兩包、跳去別天、再回來接著送
        let g = G.emptyGarden(), used = 0, tick = 1; const per = {};
        for (const day of plan) {
            const r = G.giftOnRecord(g, D1, day); g = clean(r.garden); per[day] = (per[day] || 0) + r.seed;
            if (r.seed > 0) g = clean(G.plantAt(g, D1, G.ALL_SLOTS[used++], 'rose', tick++).garden);      // 種掉，袋子才不會滿
        }
        check(Object.keys(per).length === 4 && Object.keys(per).every(d => per[d] === 3), '時鐘往前、往回、跳到未來又回來：每個日曆日都剛好送 3 包（' + J(per) + '），回到原本那天時從 prev 找回已經送的包數接著算');
        check(sumGot(g) === 12 && g.seeds[D1].n === 12 && g.seeds[D1].prev.length <= G.PREV_MAX, '共送 12 包，n＝12，prev 不超過 ' + G.PREV_MAX + ' 筆');
        // 8、10、12 個日子輪流（超過 prev 的 6 天）各 10 圈：每個日曆日總共 ≤3 包（以前會從 0 重算，最舊那天每圈都又能送一輪）
        for (const nDays of [8, 10, 12]) {
            const days = []; for (let d = 1; d <= nDays; d++) days.push('2027-01-' + (d < 10 ? '0' : '') + d);
            let h = G.emptyGarden(); const got = {};
            for (let round = 0; round < 10; round++) for (const day of days) {
                for (let k = 0; k < 4; k++) { const r = G.giftOnRecord(h, D1, day); h = clean(r.garden); got[day] = (got[day] || 0) + r.seed; }
                h = clean({ seeds: { [D1]: Object.assign({}, h.seeds[D1], { got: 1 }) }, plots: {}, ext: {} });      // 袋子清回 1 顆（只為了不被袋子上限擋住，單台測試才這樣動 got）
            }
            const total = Object.keys(got).reduce((t, d) => t + got[d], 0);
            check(Object.keys(got).every(d => got[d] <= G.PACKS_PER_DAY) && got[days[0]] === 3 && total <= 3 * nDays, nDays + ' 個日子輪流 10 圈：每個日曆日總共 ≤3 包，最舊那天也一樣（共送 ' + total + ' 包，最多的一天 ' + Math.max.apply(null, Object.keys(got).map(d => got[d])) + '）');
        }
        // prev 不超過 6 筆、一直照日期排
        let sorted = true, hh = G.emptyGarden();
        for (const day of [DAY2, DAY0, DAY1, FUTURE, DAY2, DAY1, '2026-12-29', '2026-12-30', DAY0, '2026-12-31', DAY1, '2027-01-02', '2027-01-03']) {
            const r = G.giftOnRecord(hh, D1, day);
            hh = clean({ seeds: { [D1]: Object.assign({}, r.garden.seeds[D1] || {}, { got: 1 }) }, plots: {}, ext: {} });
            const pv = hh.seeds[D1].prev; if (pv.length > G.PREV_MAX || J(pv) !== J(pv.slice().sort((a, b) => (a[0] < b[0] ? -1 : 1)))) sorted = false;
        }
        check(sorted, 'prev 不超過 6 筆、一直照日期排（最舊在前）');
    }

    // ④ 規則：新模型的單點行為
    {
        let g = G.emptyGarden();
        const r1 = G.giftOnRecord(g, D1, DAY1);
        check(J(r1.garden.seeds[D1]) === J({ got: 1, n: 1, day: DAY1, today: 1, prev: [] }), '送一包：{ got: 1, n: 1, day, today: 1, prev: [] }');
        const r2 = G.giftOnRecord(r1.garden, D1, DAY2);
        check(J(r2.garden.seeds[D1]) === J({ got: 2, n: 2, day: DAY2, today: 1, prev: [[DAY1, 1]] }), '換日再送：前一天收進 prev，n＝2');
        const full = deepFreezeLocal({ seeds: { [D1]: { got: 10, n: 4, day: '', today: 0, prev: [] } }, plots: {}, ext: {} });
        const pulledMany = deepFreezeLocal(G.plantAt(G.plantAt(G.plantAt(clean(full), D1, 'A0', 'rose', 1).garden, D1, 'A1', 'rose', 2).garden, D1, 'A2', 'rose', 3).garden);
        const withBack = G.pullAt(G.pullAt(G.pullAt(pulledMany, D1, 'A0', 9).garden, D1, 'A1', 9).garden, D1, 'A2', 9).garden;
        check(G.seedCount(pulledMany) === 7 && G.seedCount(withBack) === 10 && G.giftOnRecord(withBack, D1, DAY1).full === true, '袋子 10 顆種 3 朵（剩 7）再拔 3 朵（回 10）：袋子滿了不送；種子只擋「送」');
        // 拔花讓袋子超過 10：不擋，之後不送，直到低於 10
        const over = M(clean({ seeds: { [D1]: { got: 9, n: 3 } }, plots: { A0: { k: 'rose', at: 5, g: 0 }, A1: { k: 'rose', at: 5, g: 0 }, A2: { k: 'rose', at: 5, g: 0 } } }), clean({ seeds: { [D2]: { got: 4, n: 1 } } }));
        check(G.seedCount(over) === 10 && G.giftOnRecord(over, D1, DAY1).full === true, '袋子（Σ got 13 － 3 朵花）剛好 10：不送');
        const over2 = G.pullAt(over, D1, 'A0', 99).garden;
        check(G.seedCount(over2) === 11 && G.giftOnRecord(over2, D1, DAY1).seed === 0 && G.giftOnRecord(over2, D1, DAY1).full === true, '拔花讓袋子變 11：留著不砍，不送');
        let withPlant = over2, bag = G.seedCount(withPlant);
        for (const s of ['B0', 'B1']) { withPlant = G.plantAt(withPlant, D1, s, 'rose', 100).garden; }
        check(G.seedCount(withPlant) === bag - 2 && G.giftOnRecord(withPlant, D1, DAY1).seed === 1, '種下兩朵之後袋子低於 10（' + G.seedCount(withPlant) + '）：又可以送');
        // 同一格兩台各種一朵：只留一朵，另一顆自動回到袋子
        const one = clean({ seeds: { [D1]: { got: 1, n: 1 }, [D2]: { got: 1, n: 1 } } });
        const same = M(clean(G.plantAt(one, D1, 'C5', 'tulip', 10).garden), clean(G.plantAt(one, D2, 'C5', 'rose', 11).garden));
        check(alive(same) === 1 && G.seedCount(same) === 1, '同一格兩台各種一朵：只留一朵、另一顆回到袋子（比以前算種掉好）');
        // 欠一顆：兩台用同一顆種子各種一格
        const two = M(clean(G.plantAt(clean({ seeds: { [D1]: { got: 1, n: 1 } } }), D1, 'A0', 'tulip', 5).garden), clean(G.plantAt(clean({ seeds: { [D1]: { got: 1, n: 1 } } }), D2, 'A1', 'rose', 5).garden));
        const paid = G.giftOnRecord(two, D3, DAY1);
        check(alive(two) === 2 && G.seedCount(two) === 0 && paid.seed === 1 && G.seedCount(paid.garden) === 1 && paid.garden.seeds[D3].got === 2, '兩台用同一顆種子各種一格：花 2 朵、袋子 0；下一次送種子先補欠（got＋2：欠 1＋這包 1），袋子是 1');
        check(G.seedCount(M(paid.garden, two)) === 1 && G.seedCount(M(two, paid.garden)) === 1, '補平之後再合併回來也還是 1');
    }

    // ④b 補債有上限：每次送種子最多補 DEBT_PER_GIFT 顆（以前一次補全部：兩台各補 15，Σ got 從 15 變 47，新裝置 id 配舊副本還能一路刷）
    {
        const EXTRA = ['devnew001', 'devnew002', 'devnew003', 'devnew004', 'devnew005', 'devnew006', 'devnew007', 'devnew008', 'devnew009', 'devnew010', 'devnew011', 'devnew012', 'devnew013', 'devnew014', 'devnew015', 'devnew016'];
        const base = clean({ seeds: { [D1]: { got: 15, n: 15 } } });
        let a = base, b = base;
        for (let i = 0; i < 15; i++) { a = clean(G.plantAt(a, D1, G.ALL_SLOTS[i], 'rose', 100 + i).garden); b = clean(G.plantAt(b, D2, G.ALL_SLOTS[15 + i], 'tulip', 100 + i).garden); }
        const m = M(a, b);
        check(alive(m) === 30 && sumGot(m) === 15 && G.seedCount(m) === 0, '15 顆種子兩台離線各種 15 朵、合併：花 30 朵、Σ got 15、袋子 0（欠 15）');
        const ga = G.giftOnRecord(m, D1, DAY1), gb = G.giftOnRecord(m, D2, DAY1);
        const both = M(clean(ga.garden), clean(gb.garden));
        check(ga.seed === 1 && gb.seed === 1 && sumGot(clean(ga.garden)) === 15 + 2 && sumGot(both) <= 15 + 2 * (G.SEED_PER_PACK + G.DEBT_PER_GIFT) && sumGot(both) === 19, '欠 15：兩台各自離線過一關再合併，Σ got ＝ ' + sumGot(both) + '（≤ 15＋2×2＝19；以前是 47），不是各補 15');
        check(G.seedCount(ga.garden) === 0 && G.seedCount(both) === 0, '欠很多時小孩看到「拿到一包種子」袋子還是 0（接受的取捨）');
        // 新的裝置 id 配舊副本：每一輪都是「新裝置從舊副本出發過一關、合進來」，16 輪
        let acc = m, sends = 0;
        for (const id of EXTRA) { const r = G.giftOnRecord(m, id, DAY1); if (r.seed > 0) sends++; acc = M(acc, clean(r.garden)); }
        check(sends === 16 && sumGot(acc) - 15 <= sends * (G.SEED_PER_PACK + G.DEBT_PER_GIFT) && sumGot(acc) - 15 === 32, '新裝置 id＋舊副本重複 16 輪：Σ got 增加 ' + (sumGot(acc) - 15) + '，≤ 送種子次數 ' + sends + ' × 2＝' + sends * 2 + '（以前補債一次補全部，會一路刷到 Σ got 512）');
        // 每次成功送種子，Σ got 的增加 ≤ SEED_PER_PACK + DEBT_PER_GIFT（欠 1、欠很多、不欠都一樣）
        let worst = 0;
        for (const debtN of [0, 1, 2, 5, 15]) {
            let x = clean({ seeds: { [D1]: { got: debtN, n: 1 } } });
            for (let i = 0; i < debtN; i++) x = clean(G.plantAt(x, D1, G.ALL_SLOTS[i], 'rose', 10 + i).garden);
            x = M(x, clean({ seeds: { [D2]: { got: 0, n: 1 } }, plots: Object.fromEntries(Array.from({ length: debtN }, (_, i) => [G.ALL_SLOTS[20 + i % 10], { k: 'tulip', at: 5 + i, g: 0 }])) }));
            const r = G.giftOnRecord(x, D3, DAY1);
            worst = Math.max(worst, sumGot(clean(r.garden)) - sumGot(x));
        }
        check(worst === G.SEED_PER_PACK + G.DEBT_PER_GIFT, '欠 0、1、2、5、15 時，每次送種子 Σ got 最多增加 ' + worst + '（＝ SEED_PER_PACK＋DEBT_PER_GIFT）');
    }

    // ⑤ 不變量的隨機模擬：2～3 台裝置隨機過關、種、拔、互相合併、換日、改時鐘，各 200 步、500 局
    {
        const rg = seeded(20261227), ri = n => Math.floor(rg() * n), pick = a => a[ri(a.length)];
        const SLOTS = G.ALL_SLOTS, KINDS = G.FLOWERS.map(f => f.id), DAYSET = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', DAY0, DAY1, DAY2, '2026-12-29', FUTURE];      // 完整 30 格、10 個日子（比 prev 的 6 天多，會擠掉最舊的）
        const IDS = [D1, D2, D3];
        let runs = 0, steps = 0, minLocal = 0, doublesTotal = 0, debtTotal = 0, maxDebtRatio = 0, maxPerDay = 0, bad = '', sendsTotal = 0, plantsTotal = 0, runsWithDouble = 0, worstRaw = 0, phantomTotal = 0, zeroAfterSend = 0, bagMax = 0, maxStep = 0;
        for (let run = 0; run < 500 && !bad; run++) {
            const D = 2 + (run % 2), devs = []; for (let i = 0; i < D; i++) devs.push({ id: IDS[i], g: G.emptyGarden(), day: DAY1, skew: i === 0 ? 40 : 0 });
            let tick = 1000, sends = 0, debtPaid = 0, doubles = 0, plants = 0, phantom = 0;
            const perDay = {};
            const ghost = () => { let x = G.emptyGarden(); for (const d of devs) x = M(x, d.g); return x; };
            const rawOf = g => sumGot(g) - alive(g);
            for (let step = 0; step < 200 && !bad; step++) {
                const d = pick(devs), roll = rg();
                tick += 10;
                if (roll < 0.30) {                       // 過關
                    const before = sumGot(d.g), localRaw = rawOf(d.g), ghostRaw = rawOf(ghost()), r = G.giftOnRecord(d.g, d.id, d.day), grown = G.growAll(r.garden);
                    d.g = clean(grown.garden);
                    if (r.seed > 0) {
                        sends++; perDay[d.day] = (perDay[d.day] || 0) + 1;
                        const paid = sumGot(d.g) - before - r.seed;
                        debtPaid += paid;
                        if (paid !== Math.min(G.DEBT_PER_GIFT, Math.max(0, -localRaw))) bad = '補的債 ' + paid + ' 不等於 min(' + G.DEBT_PER_GIFT + '，這台看到的欠 ' + (-localRaw) + ')';
                        if (sumGot(d.g) - before > G.SEED_PER_PACK + G.DEBT_PER_GIFT) bad = '這次送種子 Σ got 增加 ' + (sumGot(d.g) - before) + '，超過 ' + (G.SEED_PER_PACK + G.DEBT_PER_GIFT);
                        maxStep = Math.max(maxStep, sumGot(d.g) - before);
                        if (G.seedCount(d.g) === 0) zeroAfterSend++;
                        if (paid > 0 && ghostRaw >= 0) phantom += paid;       // 全部合起來其實不欠，只是這台還沒收到別台的拔花（幻影債）
                    }
                    else if (sumGot(d.g) !== before) bad = '沒送卻動了 got';
                } else if (roll < 0.55) {                // 種
                    const slot = pick(SLOTS), had = G.seedCount(d.g), raw = rawOf(ghost());
                    const r = G.plantAt(d.g, d.id, slot, pick(KINDS), tick - d.skew);
                    if (r.ok) { if (had < 1) bad = '袋子 0 卻種得下去'; if (raw < 1) doubles++; plants++; d.g = clean(r.garden); }
                    else if (had >= 1 && r.why !== 'taken') bad = '有種子卻種不下去：' + r.why;
                } else if (roll < 0.70) {                // 拔
                    const r = G.pullAt(d.g, d.id, pick(SLOTS), tick - d.skew);
                    if (r.ok) { const got0 = sumGot(d.g); d.g = clean(r.garden); if (sumGot(d.g) !== got0) bad = '拔花動了 got'; }
                } else if (roll < 0.90) {                // 合併（任意兩台、單向或雙向）
                    const e = pick(devs.filter(x => x !== d)), m = M(d.g, e.g);
                    d.g = m; if (rg() < 0.5) e.g = m;
                } else {                                  // 換日／時鐘亂跳
                    d.day = pick(DAYSET);
                }
                steps++;
                for (const x of devs) {
                    const c = G.seedCount(x.g);
                    if (!(c >= 0) || !Number.isInteger(c)) bad = '袋子不是 ≥0 的整數：' + c;
                    minLocal = Math.min(minLocal, rawOf(x.g)); bagMax = Math.max(bagMax, c);
                }
            }
            if (bad) { bad = '第 ' + run + ' 局：' + bad; break; }
            let fin = G.emptyGarden(); for (const d of devs) fin = M(fin, d.g);
            const raw = rawOf(fin), got = sumGot(fin);
            worstRaw = Math.min(worstRaw, raw);
            if (raw < -doubles) bad = '第 ' + run + ' 局：收斂後 Σgot－花 ＝ ' + raw + '，比 －（雙花次數 ' + doubles + '）還低';
            else if (got > sends * G.SEED_PER_PACK + debtPaid) bad = '第 ' + run + ' 局：總拿到 ' + got + ' 顆，超過送出 ' + sends + ' 包＋補債 ' + debtPaid;
            else if (got !== sends * G.SEED_PER_PACK + debtPaid) bad = '第 ' + run + ' 局：總拿到 ' + got + '，跟送出＋補債 ' + (sends + debtPaid) + ' 對不上';
            else if (debtPaid > sends * G.DEBT_PER_GIFT) bad = '第 ' + run + ' 局：補債 ' + debtPaid + ' 顆，超過 送出包數 × ' + G.DEBT_PER_GIFT + '＝' + sends * G.DEBT_PER_GIFT;
            else if (Object.keys(perDay).some(k => perDay[k] > G.PACKS_PER_DAY * D)) bad = '第 ' + run + ' 局：某一天送了 ' + J(perDay) + '，超過 3 包 × ' + D + ' 台';
            runs++; sendsTotal += sends; plantsTotal += plants; doublesTotal += doubles; debtTotal += debtPaid; phantomTotal += phantom;
            if (doubles > 0) runsWithDouble++;
            if (sends > 0) maxDebtRatio = Math.max(maxDebtRatio, debtPaid / (sends * G.DEBT_PER_GIFT));
            for (const k of Object.keys(perDay)) maxPerDay = Math.max(maxPerDay, perDay[k] / D);
        }
        check(!bad && runs === 500, '不變量的隨機模擬 500 局×200 步（2～3 台）：' + (bad || '袋子任何時刻 ≥0 整數；收斂後 Σgot－花 ≥ －雙花次數；總拿到＝送出×' + G.SEED_PER_PACK + '＋補債；每次送種子 Σ got 最多 +' + (G.SEED_PER_PACK + G.DEBT_PER_GIFT) + '；補債 ≤ 送出包數 × ' + G.DEBT_PER_GIFT + '；每天每台 ≤3 包'));
        check(sendsTotal > 5000 && plantsTotal > 5000 && runsWithDouble > 20, '模擬不是空轉：送了 ' + sendsTotal + ' 包、種了 ' + plantsTotal + ' 次、有雙花的局 ' + runsWithDouble + '（雙花共 ' + doublesTotal + ' 次、補債共 ' + debtTotal + ' 顆）');
        console.log('    模擬統計：' + steps + ' 步；送 ' + sendsTotal + ' 包、種 ' + plantsTotal + '；雙花 ' + doublesTotal + ' 次（' + runsWithDouble + ' 局）；補債 ' + debtTotal + ' 顆（其中幻影債 ' + phantomTotal + '；單局最高佔上界 ' + (maxDebtRatio * 100).toFixed(0) + '%）；送了但袋子還是 0 共 ' + zeroAfterSend + ' 次；袋子最多 ' + bagMax + '；單次送種子 Σ got 最多 +' + maxStep + '；任一台任一時刻最低的（Σgot－花）＝' + minLocal + '；收斂後最低 ' + worstRaw + '；每天每台平均最多送 ' + maxPerDay.toFixed(2) + ' 包');
    }

    // ⑦ 太遠的日期不採計、日期查日曆（2026-12-28，規格檔尾「S6 修正 3」）
    {
        const SM = await import('../savemerge.js');
        const R = G.DAY_RANGE, T0 = Date.UTC(2026, 11, 28) / 864e5;
        const key = n => new Date(n * 864e5).toISOString().slice(0, 10), num0 = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
        // 測試用：送完把這台的 got 歸零，袋子永遠不會滿（只看每日上限；giftOnRecord 回來的那台是新的一份，改它不影響別的）
        const give = (g, dev, T) => { const r = G.giftOnRecord(g, dev, T); if (r.seed) r.garden.seeds[dev].got = 0; return r; };
        const rec = (day, prev, today) => ({ got: 1, n: 50, day: key(day), today: today || 3, prev: prev.map(d => [key(d), 3]) });
        const run6 = from => [0, 1, 2, 3, 4, 5].map(i => from + i);
        // (1) 常數和邊界
        check(R === 28, 'DAY_RANGE＝28（壞紀錄最壞連續擋 30 天：23 天＋紀錄自己記著的 7 天；29 會變 31）');
        const T = key(T0), at = (r, day) => G.givenToday({ seeds: { devbad999: r } }, key(day));
        check(at(rec(T0 + 100, run6(T0 + 40)), T0) === 0 && at(rec(T0 + 4000, run6(T0 + 3000)), T0) === 0 && at(rec(T0 + 29, run6(T0 + 29 + 30)), T0) === 0, '日期都在 29 天以後的紀錄：今天不擋（幾個月、幾年後都一樣）');
        check(at(rec(T0 + 28, run6(T0 + 22)), T0) === 3 && at(rec(T0 + 29, run6(T0 + 23)), T0) === 3 && at(rec(T0 + 30, run6(T0 + 24)), T0) === 0 && at(rec(T0 + 29, run6(T0 + 24)), T0) === 0, '邊界：day 在 28 天內，或 prev 六筆都在 28 天內才擋；day 29 天以後而且 prev 有一筆在 29 天以後就不擋');
        check(at(rec(T0 + 4000, run6(T0 + 20)), T0) === 3 && at(rec(T0 + 4000, run6(T0 + 20)), T0 - 10) === 0, 'day 很遠但 prev 六筆都在 28 天內：照舊擋（保守）；再往前到 prev 最新那筆 28 天以外就不擋');
        check(at(rec(T0 - 40, run6(T0 - 50)), T0) === 0 && at(rec(T0 + 3, run6(T0 - 400)), T0) === 0, '比今天早的日期（再遠都一樣）不會讓今天被擋（「往前」太遠的只會讓 day 比 prev 早的條件不成立，不採計也一樣不擋）');
        check(at(rec(T0 + 100, run6(T0 + 40)), T0 + 40) === 3 && at(rec(T0 + 100, run6(T0 + 40)), T0 + 100) === 3, '紀錄自己記著的那一天（day 或 prev 剛好是今天）照算，不管多久以前同步進來的');
        // 壞紀錄（自己的或別台的）同步進來：今天馬上能拿
        for (const own of [false, true]) {
            const id = own ? D1 : 'devbad999';
            let g = clean({ seeds: { [id]: rec(T0 + 400, run6(T0 + 390)) } }), got = 0;
            for (let i = 0; i < 5; i++) { const r = give(g, i % 2 ? D2 : D1, T); got += r.seed; g = r.garden; }
            check(got === 3, (own ? '這台自己' : '別台') + '的紀錄帶著一年多後的 7 個日期：今天照樣送 3 包（送了 ' + got + '）');
        }
        // 剛好最壞的形狀：prev 六天挨著、day 接在後面
        {
            const O = T0 + 40, bad = clean({ seeds: { devbad999: rec(O + 6, run6(O)) } });
            let g = bad, runLen = 0, maxRun = 0, zero = 0;
            for (let t = T0; t <= O + 40; t++) { let got = 0; for (let k = 0; k < 3; k++) { const r = give(g, k % 2 ? D2 : D1, key(t)); got += r.seed; g = r.garden; } if (!got) { zero++; runLen++; maxRun = Math.max(maxRun, runLen); } else runLen = 0; }
            check(maxRun === 30 && zero === 30, '最壞的形狀（prev 六天挨著、day 接在後面、每天都 3 包）：全家連續 ' + maxRun + ' 天、總共 ' + zero + ' 天拿不到，之後恢復');
        }
        // (2) 正常使用 300 局 × 120 天：時鐘正確、每天玩、1～3 台；一半一直同步、一半隨機同步。「可能被擠掉」一次都不會算進去，一直同步的每天剛好 min(3, 過關數)
        {
            let misses = 0, phantom = 0, over = 0, days = 0, packs = 0;
            const claims = (g, day) => { let n = 0; for (const d of Object.keys(g.seeds)) { const e = g.seeds[d]; if (e.day === day) n += e.today; for (const p of e.prev) if (p[0] === day) n += p[1]; } return n; };
            for (let run = 0; run < 300; run++) {
                const D = 1 + (run % 3), synced = run % 2 === 0, ids = [D1, D2, D3].slice(0, D);
                let shared = G.emptyGarden(); const own = {}; for (const id of ids) own[id] = G.emptyGarden();
                for (let t = 0; t < 120; t++) {
                    const day = key(T0 + t); let clears = 0, given = 0;
                    const plays = []; for (const id of ids) for (let k = ri(5); k > 0; k--) plays.push(id);
                    for (let i = plays.length - 1; i > 0; i--) { const j = ri(i + 1); const x = plays[i]; plays[i] = plays[j]; plays[j] = x; }
                    for (const id of plays) {
                        const view = synced ? shared : own[id];
                        if (G.givenToday(view, day) !== claims(clean(view), day)) phantom++;
                        const r = give(view, id, day); clears++; given += r.seed;
                        if (synced) shared = r.garden; else { own[id] = r.garden; if (rr() < 0.3) { const o = ids[ri(D)]; const m = M(own[id], own[o]); own[id] = m; if (rr() < 0.5) own[o] = m; } }
                    }
                    days++; packs += given;
                    if (synced && given !== Math.min(3, clears)) misses++;
                    if (!synced && given > 3 * D) over++;
                }
            }
            check(misses === 0 && phantom === 0 && over === 0, '正常使用 300 局 × 120 天（1～3 台、時鐘正確）：一直同步的每天剛好 min(3, 過關數)（漏送 ' + misses + ' 天）；「可能被擠掉」一次都沒有算進去（' + phantom + ' 次）；隨機同步的每天 ≤ 3×台數（' + over + '）；共 ' + days + ' 天送 ' + packs + ' 包');
            console.log('    太遠不採計・正常使用：' + days + ' 天、送 ' + packs + ' 包、漏送 ' + misses + '、多算 ' + phantom);
        }
        // (3) 帶壞日期的紀錄 2000 組逐日推進：幾天、幾個月、幾年後；自己的或別台的；7 筆；包數 1～3
        {
            const rb = seeded(1228), rbi = n => Math.floor(rb() * n);
            let worstRun = 0, worstZero = 0, at0 = 0, far0 = 0, shapes = {};
            for (let c = 0; c < 2000; c++) {
                const scale = [3, 10, 40, 400, 4000][rbi(5)], base = rbi(scale), set = {};
                let size = 0; while (size < 7) { const o = base + (rbi(3) === 0 ? rbi(scale) : rbi(10)) - (rbi(4) === 0 ? rbi(20) : 0); if (!set[o]) { set[o] = 1; size++; } }
                const ds = Object.keys(set).map(Number).sort((a, b) => a - b).map(o => T0 + o);
                const own = rbi(2) === 0, all3 = rbi(2) === 0, id = own ? D1 : 'devbad999';
                const bad = { got: 7, n: own ? 1000 : 9, day: key(ds[6]), today: all3 ? 3 : 1 + rbi(3), prev: ds.slice(0, 6).map(d => [key(d), all3 ? 3 : 1 + rbi(3)]) };
                let g = clean({ seeds: { [id]: bad } });
                const want = {}; for (let t = 0; t <= 31; t++) want[T0 + t] = 1;
                for (const d of ds) for (let t = d - 31; t <= d; t++) if (t >= T0) want[t] = 1;     // 其他的日子附近沒有任何紀錄日期，一定拿得到（跳過，省時間）
                const list = Object.keys(want).map(Number).sort((a, b) => a - b);
                let runLen = 0, maxRun = 0, zero = 0, last = null;
                for (const t of list) {
                    if (last !== null && t !== last + 1) runLen = 0;
                    last = t;
                    let got = 0; for (let k = 0; k < 3; k++) { const r = give(g, k % 2 ? D2 : D1, key(t)); got += r.seed; g = r.garden; }
                    if (t === T0 && ds[0] > T0 + R) { far0++; if (got === 3) at0++; }
                    if (!got) { zero++; runLen++; if (runLen > maxRun) maxRun = runLen; } else runLen = 0;
                }
                worstRun = Math.max(worstRun, maxRun); worstZero = Math.max(worstZero, zero);
                shapes[own ? 'own' : 'other'] = 1;
            }
            check(worstRun <= 30 && worstZero <= 30 && at0 === far0 && far0 > 300 && shapes.own && shapes.other, '帶壞日期的紀錄 2000 組逐日推進：最長連續 ' + worstRun + ' 天、一組最多總共 ' + worstZero + ' 天拿不到（≤30）；日期都在 29 天以後的 ' + far0 + ' 組當天都拿到 3 包（' + at0 + '）');
            console.log('    太遠不採計・壞紀錄 2000 組：最長連續 ' + worstRun + ' 天、一組最多總共 ' + worstZero + ' 天拿不到；日期都在 29 天以後的 ' + far0 + ' 組當天拿到 3 包的 ' + at0 + ' 組');
        }
        // (4) 刷種子：時鐘都在 29 天的範圍裡來回時，每個日曆日這台最多 3 包；任何跳法每跳一次最多 3 包；
        //     同一個日曆日這台拿到第 4 包以上，只會發生在「這台曾經在比它最後送的那天早 29 天以上的日子拿到種子」之後（＝時鐘往回跳了 29 天以上）
        {
            const rc = seeded(31228), rci = n => Math.floor(rc() * n);
            let worstIn = 0, worstVisit = 0, reGets = 0, badRe = '', worstAny = 0, jumps = 0;
            for (let run = 0; run < 400 && !badRe; run++) {
                const inWin = run % 2 === 0, devs = run % 4 < 2 ? [D1] : [D1, D2];
                let g = G.emptyGarden(), day = T0 + 5000; const per = {}, jumped = {};
                for (let v = 0; v < 200 && !badRe; v++) {
                    const id = devs[rci(devs.length)];
                    day = inWin ? T0 + 5000 + rci(29) : day + (rci(3) === 0 ? rci(121) - 60 : rci(11) - 5);
                    const T = key(day); let got = 0;
                    for (let k = 0; k < 5; k++) {
                        const before = g.seeds[id], r = give(g, id, T);
                        if (!r.seed) break;
                        if (before && before.day && num0(before.day) - day >= R + 1 && !jumped[id]) { jumped[id] = 1; jumps++; }
                        const pk = id + T; per[pk] = (per[pk] || 0) + 1; got++;
                        if (per[pk] > 3) { reGets++; if (!jumped[id]) badRe = id + ' 在 ' + T + ' 拿到第 ' + per[pk] + ' 包，之前沒有往回跳 29 天以上'; }
                        g = r.garden;
                    }
                    worstVisit = Math.max(worstVisit, got);
                }
                const top = Math.max.apply(null, [0].concat(Object.keys(per).map(k => per[k])));
                if (inWin) worstIn = Math.max(worstIn, top); else worstAny = Math.max(worstAny, top);
            }
            check(!badRe && worstIn === 3 && worstVisit === 3, '時鐘在 29 天的範圍裡隨便來回（1～2 台）：每台每個日曆日最多 ' + worstIn + ' 包；任何跳法跳一次最多 ' + worstVisit + ' 包；同一天第 4 包以後（' + reGets + ' 次，跳很遠的那一半）都在那台往回跳過 29 天以上之後（' + jumps + ' 台次）' + (badRe ? '：' + badRe : '') + '（跳很遠的那一半同一天最多 ' + worstAny + ' 包）');
            console.log('    太遠不採計・調時鐘：29 天內來回同一天最多 ' + worstIn + ' 包；亂跳（每次 ±5 天、三分之一 ±60 天）同一天最多 ' + worstAny + ' 包、第 4 包以後 ' + reGets + ' 次、往回跳過 29 天以上 ' + jumps + ' 台次；跳一次最多 ' + worstVisit + ' 包');
        }
        // (5) 日期查日曆：garden.js 和 savemerge.js 兩份一樣（1899～2101 每一天＋一堆不合法的）
        {
            let diff = 0, n = 0, valid = 0;
            for (let y = 1899; y <= 2101; y += (y < 1905 || y > 2095 || y % 4 === 0 ? 1 : 3)) for (let m = 0; m <= 13; m++) for (let d = 0; d <= 32; d++) {
                const s = String(y).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
                const a = G.validSeedDay(s), b = SM.gardenDayOk(s), real = m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
                n++; if (a !== b || a !== real) diff++; if (a) valid++;
            }
            const odd = ['', null, 5, '2026-1-01', '2026-01-1', ' 2026-01-01', '2026-01-01 ', '0099-12-31', '0050-01-01', '2026/01/01', '２０２６-01-01'];
            check(diff === 0 && valid > 20000 && odd.every(s => !G.validSeedDay(s) && !SM.gardenDayOk(s)) && G.validSeedDay('2028-02-29') && !G.validSeedDay('2026-02-29') && G.validSeedDay('2000-02-29') && !G.validSeedDay('1900-02-29'), '日期查日曆：garden.js 和 savemerge.js 的判斷在 ' + n + ' 個字串上一樣、跟日曆一樣（' + valid + ' 個合法）；閏年 2/29 收、平年和 1900 不收；西元 100 年以前、格式不對的不收');
        }
        // (6) 合併的三個性質，日期包含很遠的、不存在的（2/30、4/31、平年 2/29）、閏年 2/29：各 3000 組
        {
            const rm = seeded(41228), rmi = n => Math.floor(rm() * n), pk = a => a[rmi(a.length)];
            const DAYZ = ['2026-12-27', '2026-12-28', '2027-01-20', '2027-03-01', '2031-06-30', '2099-01-01', '2026-02-30', '2026-04-31', '2027-02-29', '2028-02-29', '2026-11-31', '2000-02-29'];
            const re = () => { const e = { got: rmi(6), n: rmi(4), day: rm() < 0.1 ? '' : pk(DAYZ), today: rmi(4) }; if (rm() < 0.6) { e.prev = []; for (let i = rmi(8); i > 0; i--) e.prev.push([pk(DAYZ), rmi(4)]); } return e; };
            const rgd = () => { const s = {}; for (const d of [D1, D2, D3]) if (rm() < 0.7) s[d] = re(); return { seeds: s, plots: rm() < 0.5 ? { A0: { k: 'rose', at: pk([5, 6]), g: rmi(3) } } : {} }; };
            let c1 = 0, c2 = 0, c3 = 0, c4 = 0, noBad = 0;
            for (let i = 0; i < 3000; i++) {
                const a = rgd(), b = rgd(), c = rgd(), ab = M(a, b);
                if (J(ab) === J(M(b, a))) c1++;
                if (J(M(a, a)) === J(clean(a))) c2++;
                if (J(M(ab, b)) === J(ab) && J(M(ab, a)) === J(ab)) c3++;
                if (J(M(M(a, b), c)) === J(M(a, M(b, c)))) c4++;
                if (Object.keys(ab.seeds).every(d => (!ab.seeds[d].day || G.validSeedDay(ab.seeds[d].day)) && ab.seeds[d].prev.every(p => G.validSeedDay(p[0])))) noBad++;
            }
            check(c1 === 3000 && c2 === 3000 && c3 === 3000 && c4 === 3000 && noBad === 3000, '合併（日期有很遠的、不存在的、閏年的）：交換、合自己、併兩次、結合各 3000 組都一樣（' + [c1, c2, c3, c4].join('、') + '），合出來的存檔裡沒有不存在的日期（' + noBad + '）');
        }
    }

    // ⑥ 過關勾子在存檔寫完之後才呼叫
    {
        let saveMod = null, setMod = null;
        try { saveMod = await import('../save.js'); setMod = await import('../../../core/settings.js'); } catch (e) { console.log('    ', e && e.message); }
        check(!!saveMod && !!setMod, 'save.js、core/settings.js 在 Node 載得進來');
        if (saveMod && setMod) {
            const S = saveMod.Save, prefs = setMod.prefs;
            S.reset();
            let seen = null;
            const off = S.onRecord(rec => {
                let stored = null;
                try { stored = JSON.parse(prefs.getString('babyapp.g34.progress', '{}')); } catch (e) { stored = null; }
                seen = { inPrefs: stored && stored.hookgame && stored.hookgame[3] ? stored.hookgame[3].stars : -1, cache: S.stars('hookgame', 3), recBest: rec.best };
            });
            S.record('hookgame', 3, 2);
            off();
            check(!!seen && seen.inPrefs === 2 && seen.cache === 2 && seen.recBest === 2, '勾子被叫到的時候，這一關已經寫進 prefs 和記憶體了（寫完才呼叫）：' + J(seen));
            S.reset();
        }
    }
}

console.log('小屋花色：合併（營地小屋與種花 S6：world.hut）');
{
    const J = x => JSON.stringify(x), W = extra => Object.assign({ camp: {}, seen: [], days: {}, queue: {} }, extra || {}), B = world => ({ v: 2, progress: {}, look: null, lookAt: 0, world });
    check(J(cleanHut({ wall: 'dot', floor: 'wood', at: 5 })) === '{"wall":"dot","floor":"wood","at":5}', 'cleanHut：樣子 { wall, floor, at }（鍵的順序固定）');
    check(J(cleanHut({ wall: 'newstyle-9', floor: 'x_y', at: 5 })) === '{"wall":"newstyle-9","floor":"x_y","at":5}', '認不得的款式 id（沒有人定義過的）原樣留著，不是丟掉也不是換成預設');
    check(J(cleanHut({ wall: 'A'.repeat(5), floor: 'a'.repeat(25), at: 5 })) === '{"wall":"","floor":"","at":5}' && J(cleanHut({ wall: 'a b', floor: 5, at: 5 })) === '{"wall":"","floor":"","at":5}' && J(cleanHut({ wall: ['dot'], floor: null, at: 5 })) === '{"wall":"","floor":"","at":5}', '款式 id 只收小寫英數、減號、底線、24 字內；不合的當沒選（空字串＝預設）');
    check(J(cleanHut({ wall: '', floor: '', at: 5 })) === '{"wall":"","floor":"","at":5}' && J(cleanHut({ wall: 'dot', at: 'abc' })) === '{"wall":"dot","floor":"","at":0}' && cleanHut({ wall: 'dot', floor: 'wood', at: 1e15 }).at === 0, '「換回預設」（兩個都空、at 大於 0）要留著，才蓋得掉別台的舊款式；at 不合理當 0');
    const x = { wall: 'dot', floor: 'wood', at: 5 }, y = { wall: 'leaf', floor: 'rug', at: 6 };
    check(J(mergeHut(x, y)) === J(y) && J(mergeHut(y, x)) === J(y), 'world.hut：at 晚的贏（兩種順序一樣）');
    const back = { wall: '', floor: '', at: 9 };
    check(J(mergeHut(y, back)) === J(back) && J(mergeHut(back, y)) === J(back), '換回預設的那台（at 晚）贏過別台舊的款式');
    const t1 = { wall: 'dot', floor: 'wood', at: 5 }, t2 = { wall: 'dot', floor: 'rug', at: 5 }, t3 = { wall: 'leaf', floor: '', at: 5 };
    check(J(mergeHut(t1, t2)) === J(mergeHut(t2, t1)) && J(mergeHut(t1, t3)) === J(mergeHut(t3, t1)) && J(mergeHut(t2, t3)) === J(mergeHut(t3, t2)) && J(mergeHut(t1, t1)) === J(t1), 'at 一樣：用固定的決勝規則（比 JSON 字串），跟順序無關');
    check(J(mergeHut(null, x)) === J(x) && J(mergeHut(x, null)) === J(x) && mergeHut(null, null) === null && mergeHut({}, undefined) === null, '一邊沒有：留有的；兩邊都沒有：沒有');
    const rg = seeded(77), ri = n => Math.floor(rg() * n), pick = a => a[ri(a.length)];
    const rh = () => (rg() < 0.15 ? null : { wall: pick(['', 'plain', 'dot', 'weird-1']), floor: pick(['', 'wood', 'tile', 'odd_2']), at: pick([0, 5, 6, 7]) });
    let c1 = 0, c2 = 0, c3 = 0, c4 = 0;
    for (let i = 0; i < 1500; i++) {
        const a = rh(), b = rh(), c = rh();
        if (J(mergeHut(a, b)) === J(mergeHut(b, a))) c1++;
        if (J(mergeHut(a, a)) === J(cleanHut(a))) c2++;
        const ab = mergeHut(a, b);
        if (J(mergeHut(ab, b)) === J(ab) && J(mergeHut(ab, a)) === J(ab)) c3++;
        if (J(mergeHut(mergeHut(a, b), c)) === J(mergeHut(a, mergeHut(b, c)))) c4++;
    }
    check(c1 === 1500 && c2 === 1500 && c3 === 1500 && c4 === 1500, '小屋款式的合併：交換、合自己、併兩次、結合都一樣（各 1500 組：' + [c1, c2, c3, c4].join('、') + '）');
    const mb = mergeBundles(B(W({ hut: x })), B(W({ hut: y })));
    check(J(mb.world.hut) === J(y) && J(mergeBundles(B(W({ hut: y })), B(W({ hut: x }))).world.hut) === J(y), 'mergeBundles 也一樣：hut 晚的贏');
    // Save 的讀寫（Node 沒有 localStorage，prefs 退回記憶體）
    let saveMod = null;
    try { saveMod = await import('../save.js'); } catch (e) { saveMod = null; }
    check(!!saveMod, 'save.js 載得進來（測 hutStyle、garden、deviceId）');
    if (saveMod) {
        const S = saveMod.Save;
        S.reset();
        check(J(S.hutStyle()) === '{"wall":"","floor":""}' && !('hut' in S.world()) && !('garden' in S.world()) && J(S.garden()) === '{"seeds":{},"plots":{},"ext":{}}' && !('garden' in S.bundle().world) && !('hut' in S.bundle().world), '全新存檔：款式是空的（預設）、garden 是空的一份、整份存檔裡沒有 garden／hut 兩欄');
        S.setHutStyle('dot', 'wood');
        const at1 = S.world().hut.at;
        S.setHutStyle('leaf', 'weird-style');
        const h2 = S.hutStyle();
        check(h2.wall === 'leaf' && h2.floor === 'weird-style' && S.world().hut.at > at1 && S.bundle().world.hut.floor === 'weird-style', 'Save.setHutStyle／hutStyle：換得進去、時間每次都比上一筆大、認不得的款式原樣存、原樣讀（不改寫）');
        S.setHutStyle('plain', '');
        check(J(S.hutStyle()) === '{"wall":"plain","floor":""}', '只換牆：地板空字串＝預設');
        const other = B(W({ hut: { wall: 'check', floor: 'stone', at: Date.now() + 1e6 }, garden: { seeds: { devzzzz9: { got: 3, n: 3, day: '2026-12-27', today: 2 } }, plots: { C4: { k: 'rose', at: 5, g: 1 } } } }));
        const ab1 = S.absorb(other), ab2 = S.absorb(other);
        check(ab1.changed && !ab2.changed && S.hutStyle().wall === 'check' && S.garden().plots.C4.k === 'rose' && S.seeds() === 2, 'Save.absorb：別台傳來的款式（時間晚）和花合進來（袋子 3 顆種子－1 朵花＝2），再合一次沒有變');
        S.setGarden(null);
        check(!('garden' in S.world()) && S.seeds() === 0, 'Save.setGarden(null)／洗完是空的：這一欄拿掉');
        S.setGarden({ seeds: { [S.deviceId()]: { got: 2, n: 2, day: '', today: 0 } } });
        check(S.seeds() === 2 && !S.plantFlower('Z9', 'tulip').ok && S.plantFlower('A3', 'tulip').ok && S.pullFlower('A3').ok && S.seeds() === 2 && !S.pullFlower('A3').ok, 'Save.plantFlower／pullFlower：種、拔、袋子數對、重複拔失敗');
        // 裝置 id：存在 prefs、不同步
        const idBefore = S.deviceId(), ser = JSON.stringify(S.bundle());
        check(ser.indexOf(idBefore) >= 0 === (S.garden().seeds[idBefore] !== undefined) && JSON.stringify(Object.keys(S.bundle())) === '["v","progress","look","lookAt","world"]', '裝置 id 不是存檔的獨立欄位（只會以花的計數鑰匙出現）');
        S.reset();
        check(S.deviceId() === idBefore, 'Save.reset 之後裝置 id 還是同一個（reset 只清進度）');
        S.reset();
    }
}

{
    // S6：新檔和這次改的檔沒有舊 iPad 不能用的寫法；garden.js、savemerge.js 不 import 任何東西
    const strip = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const name of ['garden.js', 'savemerge.js', 'save.js', 'daily.js']) {
        const src = strip(name);
        check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^await\b/m.test(src), name + ' 沒有舊 iPad 不能用的寫法（S6）');
    }
    check(!/^\s*import\b/m.test(strip('garden.js')) && !/^\s*import\b/m.test(strip('savemerge.js')), 'garden.js、savemerge.js 不 import 任何東西（S6）');
}

{
    console.log('營地樂器 S1：音名、移調、合成的純函式（music/notes.js、music/synth.js）');
    const strip = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    check(!/^\s*import\b/m.test(strip('music/notes.js')) && !/^\s*import\b/m.test(strip('music/synth.js')), 'notes.js、synth.js 不 import 任何東西');
    for (const name of ['music/notes.js', 'music/synth.js', 'screens/instrumentui.js', 'screens/soundlab.js']) {
        const src = strip(name);
        check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|randomUUID|cancelAndHoldAtTime|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^await\b/m.test(src), name + ' 沒有舊 iPad 不能用的寫法、沒有 cancelAndHoldAtTime');
    }
    check(!/new\s+(Oscillator|Gain|BiquadFilter|AudioBufferSource|PeriodicWave|DynamicsCompressor)Node\b/.test(strip('music/synth.js') + strip('screens/instrumentui.js')), 'synth.js、instrumentui.js 只用工廠方法建節點（沒有 new XxxNode）');
    const ABC = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
    const SOL = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'Si♭', 'Si'];
    check(ABC.every((n, i) => Notes.noteName(60 + i, 'abc') === n && Notes.noteName(60 + i) === n), '12 個音的 C D E 寫法（拼法固定，預設是這一種）');
    check(SOL.every((n, i) => Notes.noteName(48 + i, 'solfege') === n), '12 個音的固定唱名（C＝Do，Do♯、Mi♭…）');
    check(JSON.stringify(Notes.namesOf('abc')) === JSON.stringify(ABC) && JSON.stringify(Notes.namesOf('solfege')) === JSON.stringify(SOL), 'namesOf 兩種模式');
    check(Notes.normalizeMode('solfege') === 'solfege' && Notes.normalizeMode('abc') === 'abc' && Notes.normalizeMode('xyz') === 'abc' && Notes.normalizeMode(null) === 'abc', '認不得的音名模式當預設 abc');
    check(Notes.noteName(60, 'abc', true) === 'C4' && Notes.noteName(59, 'abc', true) === 'B3' && Notes.noteName(70, 'solfege', true) === 'Si♭4' && Notes.noteName(21, 'abc', true) === 'A0' && Notes.noteName(108, 'abc', true) === 'C8', '帶八度：C4、B3、Si♭4、A0、C8');
    check(Notes.writtenToSounding(69) === 67 && Notes.writtenToSounding(71) === 69 && Notes.soundingToWritten(67) === 69 && Notes.CLARINET_SHIFT === -2, '單簧管 written→sounding 是 −2（譜上 A4 → G4、B4 → A4）');
    check(Math.abs(Notes.midiToFreq(69) - 440) < 1e-9 && Math.abs(Notes.midiToFreq(60) - 261.6256) < 1e-3 && Math.abs(Notes.midiToFreq(67) - 391.9954) < 1e-3 && Math.abs(Notes.freqToMidi(440) - 69) < 1e-9, 'MIDI↔頻率：A4＝440、C4≈261.63、G4≈392.00');
    check(Notes.parseNote('C4') === 60 && Notes.parseNote('Bb4') === 70 && Notes.parseNote('B♭4') === 70 && Notes.parseNote('F#3') === 54 && Notes.parseNote('C♯6') === 85 && Notes.parseNote('E3') === 52 && Notes.parseNote('H2') === null && Notes.parseNote('C') === null, 'parseNote：C4、Bb4、B♭4、F#3、C♯6、E3；寫錯回 null');
    check(Notes.pitchClass(-1) === 11 && Notes.octaveOf(0) === -1, 'pitchClass、octaveOf 負數也對');
    check(Object.keys(VOICES).join() === 'piano,clarinet', 'VOICES 有鋼琴和單簧管');
    let threw = false;
    try { createVoice('flute', {}, null); } catch (e) { threw = true; }
    check(threw, 'createVoice 給不認得的種類會丟錯');
    check(pianoDecay2(48) === 3 && pianoDecay2(21) === 4 && Math.abs(pianoDecay2(108) - 0.5303) < 1e-3 && pianoDecay2(130) === 0.4 && pianoDecay2(72) === 1.5, '鋼琴第二段衰減：C3 3 秒、C5 1.5、C8 約 0.53；夾在 0.4～4');
    check(clarinetRegion(Notes.writtenToSounding(Notes.parseNote('F#4'))) === 'low' && clarinetRegion(Notes.writtenToSounding(Notes.parseNote('G4'))) === 'throat' && clarinetRegion(Notes.writtenToSounding(Notes.parseNote('Bb4'))) === 'throat' && clarinetRegion(Notes.writtenToSounding(Notes.parseNote('B4'))) === 'clarion', '單簧管音區（譜上）：F♯4 低音區、G4～B♭4 喉音、B4 起中音區');
}

{
    console.log('營地樂器 S2：指法、容錯、等手指到齊、版面幾何（music/clarinetdata.js、settle.js、layouts.js）');
    const strip = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const NEW = ['music/clarinetdata.js', 'music/settle.js', 'music/layouts.js'];
    check(NEW.every(n => !/^\s*import\b/m.test(strip(n))), 'clarinetdata.js、settle.js、layouts.js 不 import 任何東西');
    for (const name of NEW) {
        const src = strip(name);
        check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|randomUUID|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^await\b/m.test(src), name + ' 沒有舊 iPad 不能用的寫法');
    }
    const P = Notes.parseNote, M = Clar.toMask, REG = Clar.bitOf('REG');
    const by = label => Clar.ENTRIES.filter(e => e.label === label);

    // ── 指法表 ──
    check(Clar.KEYS.length === 24 && Clar.KEYS.filter(k => k.type === 'hole').length === 7 && new Set(Clar.KEYS.map(k => k.id)).size === 24, '24 個控制：7 孔＋17 鍵、名字不重複');
    check(Clar.ENTRIES.every(e => P(e.note) === e.midi), 'clarinetdata 自己帶的音名換算跟 notes.js 的 parseNote 一樣');
    const basic = Clar.BASIC, semis = [];
    for (let m = P('E3'); m <= P('C6'); m++) semis.push(m);
    check(basic.length === 33 && semis.every(m => basic.filter(e => e.midi === m).length === 1) && basic.every(e => e.midi >= P('E3') && e.midi <= P('C6')), '基本指法剛好涵蓋 E3～C6 每個半音（33 個），每個只有一筆');
    const low = by('basic'), cla = by('clarion');
    check(low.length === 14 && cla.length === 14 && low.every((e, i) => cla[i].midi === e.midi + 19 && cla[i].mask === (e.mask | REG)) && cla[0].note === 'B4' && cla[13].note === 'C6', '中音區逐列＝低音區那一列加 REG、音高加 19（B4…C6）');
    check('B4=E3 C5=F3 C#5=F#3 D5=G3 Eb5=G#3 E5=A3 F5=Bb3 F#5=B3 G5=C4 G#5=C#4 A5=D4 Bb5=Eb4 B5=E4 C6=F4'.split(' ').every(p => {
        const hi = basic.filter(e => e.midi === P(p.split('=')[0]))[0], lo = basic.filter(e => e.midi === P(p.split('=')[1]))[0];
        return hi && lo && hi.mask === (lo.mask | REG);
    }), '跟研究 3.3 的對照（B4＝E3＋R … C6＝F4＋R）一樣');
    check(low.length === 14 && cla.length === 14 && by('throat').length === 5 && by('alt').length === 9 && by('altissimo').length === 7 && Clar.ENTRIES.length === 49, '展開後：低音區 14、中音區 14、喉音 5、替代 9（5 筆，其中 4 筆也展開中音區）、高音域 7，共 49');
    check(new Set(Clar.ENTRIES.map(e => e.mask)).size === Clar.ENTRIES.length, '同一組按法不會對到兩個音（載入時也會檢查，重複就丟錯）');
    check(Clar.ENTRIES.every(e => e.verified === e.base) && Clar.CHECKED === null && Clar.TOLERANCE.every(r => r.verified === false), '只有 33 個基本指法 verified；替代、高音域、容錯都 verified:false；CHECKED 還是 null');
    check(Clar.ENTRIES.every(e => { const r = Clar.fingeringOf(e.mask), s = Clar.fingeringOf(e.ids); return r && s && r.midi === e.midi && r.label === e.label && s.midi === e.midi && r.dropped.length === 0 && r.rules.length === 0; }), '每一筆基本、喉音、中音區、替代、高音域，用自己的按法查回來就是自己');
    check(Clar.fingeringOf('') && Clar.fingeringOf('').note === 'G4' && Clar.fingeringOf('T').note === 'F4' && Clar.fingeringOf('T REG').note === 'C6' && Clar.fingeringOf('REG A').note === 'Bb4', '什麼都不按＝G4、只按拇指孔＝F4、拇指孔＋高音鍵＝C6、A 鍵＋高音鍵＝B♭4（研究第 4 節）');

    // ── 字面值：獨立寫在這裡的 49 筆（照研究 3.3、3.4 逐筆打，不從 clarinetdata.js 生出來）──
    // 每筆 [音名, 種類, 按下的鍵]。E／F／F♯ 兩邊小指都行的寫 P_E／P_F／P_FS。多一個鍵、少一個鍵都會紅。
    const LITERAL = [
        // 低音區 14
        ['E3', 'basic', 'T L1 L2 L3 R1 R2 R3 P_E'], ['F3', 'basic', 'T L1 L2 L3 R1 R2 R3 P_F'], ['F#3', 'basic', 'T L1 L2 L3 R1 R2 R3 P_FS'],
        ['G3', 'basic', 'T L1 L2 L3 R1 R2 R3'], ['G#3', 'basic', 'T L1 L2 L3 R1 R2 R3 RP_GS'], ['A3', 'basic', 'T L1 L2 L3 R1 R2'],
        ['Bb3', 'basic', 'T L1 L2 L3 R1'], ['B3', 'basic', 'T L1 L2 L3 R2'], ['C4', 'basic', 'T L1 L2 L3'], ['C#4', 'basic', 'T L1 L2 L3 LP_CS'],
        ['D4', 'basic', 'T L1 L2'], ['Eb4', 'basic', 'T L1 L2 SK4'], ['E4', 'basic', 'T L1'], ['F4', 'basic', 'T'],
        // 喉音 5
        ['F#4', 'throat', 'L1'], ['G4', 'throat', ''], ['G#4', 'throat', 'GS'], ['A4', 'throat', 'A'], ['Bb4', 'throat', 'REG A'],
        // 中音區 14（低音區那一列加 REG）
        ['B4', 'clarion', 'REG T L1 L2 L3 R1 R2 R3 P_E'], ['C5', 'clarion', 'REG T L1 L2 L3 R1 R2 R3 P_F'], ['C#5', 'clarion', 'REG T L1 L2 L3 R1 R2 R3 P_FS'],
        ['D5', 'clarion', 'REG T L1 L2 L3 R1 R2 R3'], ['Eb5', 'clarion', 'REG T L1 L2 L3 R1 R2 R3 RP_GS'], ['E5', 'clarion', 'REG T L1 L2 L3 R1 R2'],
        ['F5', 'clarion', 'REG T L1 L2 L3 R1'], ['F#5', 'clarion', 'REG T L1 L2 L3 R2'], ['G5', 'clarion', 'REG T L1 L2 L3'], ['G#5', 'clarion', 'REG T L1 L2 L3 LP_CS'],
        ['A5', 'clarion', 'REG T L1 L2'], ['Bb5', 'clarion', 'REG T L1 L2 SK4'], ['B5', 'clarion', 'REG T L1'], ['C6', 'clarion', 'REG T'],
        // 替代 9
        ['Eb4', 'alt', 'T L1 L2 L_EBS'], ['Bb5', 'alt', 'REG T L1 L2 L_EBS'],
        ['Eb4', 'alt', 'T L1 R1'], ['Bb5', 'alt', 'REG T L1 R1'],
        ['Eb4', 'alt', 'T L1 R2'], ['Bb5', 'alt', 'REG T L1 R2'],
        ['Bb4', 'alt', 'REG A L3 R1 R3 P_F'],
        ['B3', 'alt', 'T L1 L2 L3 R1 R_BFS'], ['F#5', 'alt', 'REG T L1 L2 L3 R1 R_BFS'],
        // 高音域 7
        ['C#6', 'altissimo', 'REG T L2 L3 R1 R2'], ['D6', 'altissimo', 'REG T L2 L3 R1 RP_GS'], ['Eb6', 'altissimo', 'REG T L2 L3 R1 R_BFS RP_GS'],
        ['E6', 'altissimo', 'REG T L2 L3 RP_GS'], ['F6', 'altissimo', 'REG T L2 L3 LP_CS RP_GS'], ['F#6', 'altissimo', 'REG T L2 RP_GS'], ['G6', 'altissimo', 'REG T L2 R1 R2 RP_GS']
    ];
    const setText = text => text.split(/\s+/).filter(Boolean).sort().join(' ');
    check(LITERAL.length === 49 && LITERAL.filter(r => r[1] === 'basic').length === 14 && LITERAL.filter(r => r[1] === 'throat').length === 5 && LITERAL.filter(r => r[1] === 'clarion').length === 14 && LITERAL.filter(r => r[1] === 'alt').length === 9 && LITERAL.filter(r => r[1] === 'altissimo').length === 7, '字面值表：49 筆（低音區 14、喉音 5、中音區 14、替代 9、高音域 7）');
    check(Clar.ENTRIES.length === LITERAL.length, '字面值：ENTRIES 的筆數＝' + LITERAL.length + '（實際 ' + Clar.ENTRIES.length + '）');
    {
        const bad = [];
        LITERAL.forEach(([note, label, keys]) => {
            const r = Clar.fingeringOf(keys);
            if (!r || r.note !== note || r.label !== label || r.midi !== P(note) || r.rules.length || r.dropped.length) bad.push(note + '（' + keys + '）查到 ' + (r ? r.note + '/' + r.label : 'null'));
            const mine = Clar.ENTRIES.filter(e => e.note === note && e.label === label && setText(e.ids.join(' ')) === setText(keys));
            if (mine.length !== 1) bad.push(note + '（' + keys + '）ENTRIES 裡的按法集合對不上（' + mine.length + ' 筆）');
        });
        check(bad.length === 0, '字面值：49 筆逐筆用 fingeringOf 查回來音高和種類都對，ENTRIES 的按法集合完全等於這張表' + (bad.length ? '：' + bad.join('；') : ''));
        // 反過來：ENTRIES 裡每一筆都在字面值表裡
        check(Clar.ENTRIES.every(e => LITERAL.some(([note, label, keys]) => e.note === note && e.label === label && setText(e.ids.join(' ')) === setText(keys))), '字面值：ENTRIES 沒有表外的筆（多一個鍵、少一個鍵都會對不上）');
    }
    // C6（只按 T＋REG）多按小指鍵仍然是 C6：高音域的例外只管 REG＋T＋L2 的形狀
    check(['T REG RP_E', 'T REG LP_CS', 'T REG RP_GS'].every(k => { const r = Clar.fingeringOf(k); return r && r.note === 'C6'; }), 'C6＋小指鍵（RP_E、LP_CS、RP_GS）→ 仍然認得成 C6');

    // ── 小指 ──
    const ALL7 = 'T L1 L2 L3 R1 R2 R3 ';
    check([['E3', 'E'], ['F3', 'F'], ['F#3', 'FS']].every(([n, k]) => [ALL7 + 'LP_' + k, ALL7 + 'RP_' + k, ALL7 + 'LP_' + k + ' RP_' + k].every(s => Clar.midiOf(s) === P(n))), 'E3、F3、F♯3：左小指、右小指、兩邊都按都回同一個音');
    check(Clar.midiOf('T L1 L2 L3 LP_CS') === P('C#4') && Clar.midiOf('T L1 L2 L3 RP_GS') !== P('C#4') && Clar.midiOf(ALL7 + 'RP_GS') === P('G#3') && Clar.midiOf(ALL7 + 'LP_CS') !== P('G#3'), 'C♯4 只認 LP_CS、G♯3 只認 RP_GS（換到另一邊不是同一個音）');

    // ── 容錯 ──
    const tol = (s, n) => { const r = Clar.fingeringOf(s); return !!r && r.midi === P(n); };
    check(tol('R1 R2 R3', 'G4') && Clar.fingeringOf('R1 R2 R3').rules.join() === 'T1', 'G4＋右手三指 → G4（T1）');
    check(tol('REG A R1 R2 R3 RP_F', 'Bb4') && tol('REG A R1 R2 R3 LP_F', 'Bb4'), 'B♭4＋右手三指＋小指 F → B♭4');
    check(tol('T L1 L2 L3 RP_E', 'C4') && Clar.fingeringOf('T L1 L2 L3 RP_E').rules.join() === 'T2', 'C4＋RP_E → C4（T2）');
    check(tol('T L1 L2 LP_CS', 'D4') && Clar.fingeringOf('T L1 L2 LP_CS').rules.join() === 'T3', 'D4＋LP_CS → D4（T3）');
    const fork = Clar.fingeringOf('T L1 R1');
    check(fork && fork.note === 'Eb4' && fork.label === 'alt' && fork.rules.length === 0, 'T＋L1＋R1 → E♭4（叉指法，完全比對，贏過容錯）');
    check(Clar.fingeringOf('L1 R1 R2 R3 RP_E RP_GS').note === 'F#4' && Clar.fingeringOf('L1 R1 R2 R3 RP_E RP_GS').rules.join() === 'T1', '幾條一起：F♯4＋右手全部＋小指 → F♯4');
    check(tol('REG T L2 L3 R1 RP_GS', 'D6') && Clar.midiOf('REG T L2 L3 R1') === -1 && Clar.midiOf('REG T L2 L3 R1 RP_GS LP_E') === -1, '高音域 D6 完全比對認得；高音域的形狀（REG＋T、L1 開）不套容錯，拿掉／多按小指鍵就認不得');
    check(Clar.fingeringOf('T L2') === null && Clar.fingeringOf('T L1 L2 L3 R1 R2 R3 SK1') === null, '認不得的回 null（T＋L2、低 G 多按側鍵 1）');

    // ── 窮舉 2^24 組 ──
    // 規格說跑超過約 60 秒就改成隨機抽 50 萬組。整個 2^24 在這台電腦上大約十秒，所以平常就跑全部；
    // 加 `--sample`（或環境變數 G34_SAMPLE=1）改成抽 50 萬組（固定種子）＋每一筆指法和它差一個鍵的樣子，給慢的機器用。
    {
        const FULL = !(process.argv.indexOf('--sample') >= 0 || process.env.G34_SAMPLE === '1');
        const t0 = Date.now(), N = 1 << 24, T = Clar.TOLERANCE;
        const SW = [['LP_E', 'RP_E'], ['LP_F', 'RP_F'], ['LP_FS', 'RP_FS']].map(p => [Clar.bitOf(p[0]), Clar.bitOf(p[1])]);
        const swap = m => { for (let i = 0; i < SW.length; i++) { const l = m & SW[i][0], r = m & SW[i][1]; m = (m & ~(SW[i][0] | SW[i][1])) | (l ? SW[i][1] : 0) | (r ? SW[i][0] : 0); } return m; };
        let list = null;
        if (!FULL) {
            const rndAll = seeded(5150);
            list = [];
            Clar.ENTRIES.forEach(e => { list.push(e.mask); for (let i = 0; i < 24; i++) list.push(e.mask ^ (1 << i)); });
            for (let i = 0; i < 500000; i++) list.push(Math.floor(rndAll() * N));
        }
        const total = FULL ? N : list.length;
        let known = 0, range = 0, nondet = 0, swapBad = 0, tolBad = 0, tolChecked = 0, threw = null;
        try {
            for (let n = 0; n < total; n++) {
                const m = FULL ? n : list[n];
                const a = Clar.midiOf(m);
                if (a !== -1) { known++; if (a < Clar.LOWEST || a > Clar.HIGHEST) range++; }
                if (Clar.midiOf(m) !== a) nondet++;
                if (Clar.midiOf(swap(m)) !== a) swapBad++;
                const c = Clar.canonical(m);
                for (let i = 0; i < T.length; i++) {
                    if (!T[i].when(c)) continue;
                    tolChecked++;
                    if (Clar.midiOf(c & ~T[i].drop) !== a || Clar.midiOf(c | T[i].drop) !== a) tolBad++;
                }
            }
        } catch (e) { threw = e; }
        // fingeringOf 跟 midiOf 是同一條路：抽 20 萬組加上每一筆指法比一次（fingeringOf 會配置物件，整個跑太慢）
        const rnd = seeded(2412), sample = Clar.ENTRIES.map(e => e.mask);
        for (let i = 0; i < 200000; i++) sample.push(Math.floor(rnd() * N));
        const agree = sample.every(m => { const r = Clar.fingeringOf(m), a = Clar.midiOf(m); return r ? r.midi === a : a === -1; });
        const sec = ((Date.now() - t0) / 1000).toFixed(1);
        const what = FULL ? '窮舉 2^24＝' + N + ' 組' : '抽樣 ' + total + ' 組（--sample：50 萬組隨機＋每筆指法和差一個鍵的）';
        console.log('    ' + what + '：認得 ' + known + ' 組，查容錯不變 ' + tolChecked + ' 次，' + sec + ' 秒');
        if (FULL) check(known === 15392, '窮舉：認得的組數是 15392（2026-12-29 的表；改了表要跟著改這個數）');
        const tag = FULL ? '窮舉' : '抽樣';
        check(threw === null, tag + '：每一組都不丟錯' + (threw ? '（' + threw.message + '）' : ''));
        check(range === 0, tag + '：結果是 null 或 E3～G6 之間的音');
        check(nondet === 0, tag + '：同一組按法查兩次結果一樣');
        check(swapBad === 0, tag + '：E、F、F♯ 左右換邊結果不變');
        check(tolBad === 0 && tolChecked > 0, tag + '：每條容錯規則的條件成立時，加上或拿掉它列的鍵，結果不變（' + tolBad + ' 組不一樣）');
        check(agree, 'fingeringOf 跟 midiOf 的結果一樣（抽樣）');
    }

    // ── nearest ──
    {
        let tested = 0, missed = 0, tied = [];
        for (const e of Clar.BASIC) for (let i = 0; i < 24; i++) {
            const m = e.mask ^ (1 << i);
            if (Clar.fingeringOf(m)) continue;          // 變成別的合法指法（或被容錯認得）就不會出提示
            tested++;
            const n = Clar.nearest(m);
            if (n.some(x => x.midi === e.midi)) continue;
            // 同樣近的超過兩個時清單只放兩個：原本那個音要在「同樣近」的那一群裡
            const all = Clar.nearest(m, 2, 99), mine = all.filter(x => x.midi === e.midi)[0];
            if (mine && n.length === 2 && n.every(x => x.distance === mine.distance)) tied.push(e.note + '：' + Clar.canonicalIds(m).join(' '));
            else missed++;
        }
        if (tied.length) console.log('    nearest 同樣近的超過兩個（清單只列兩個）：' + tied.join('；'));
        check(tested > 400 && missed === 0, 'nearest：每個基本指法多按一個或少按一個鍵（而且查不到的 ' + tested + ' 組），清單裡有原本那個音（同樣近的超過兩個時在同樣近的那一群裡）');
        const n1 = Clar.nearest('L1 L2 L3 R1 R2 R3 LP_E REG');      // B4 少按了拇指孔
        check(n1.length >= 1 && n1[0].note === 'B4' && n1[0].missing.join() === 'T' && n1[0].extra.length === 0 && Clar.diffText(n1[0]) === '少按了 拇指孔', 'nearest：B4 少按了拇指孔 → 「少按了 拇指孔」');
        const n2 = Clar.nearest('T L1 L2 L3 R1 R2 R3 RP_E SK1');
        check(n2[0].note === 'E3' && n2[0].extra.join() === 'SK1' && /多按了 右側鍵 1/.test(Clar.diffText(n2[0])), 'nearest：E3 多按了側鍵 1（右小指 E 合併成 P_E，不算差別）');
        check(Clar.nearest('T L1 L2 L3 R1 R2 R3 REG SK1 SK2 SK3 L_EBS GS').length === 0 && Clar.nearest(M('T')).length <= 2, 'nearest：差超過兩個鍵就不列、最多兩個');
    }

    // ── 等手指到齊（模擬時間）──
    {
        const from = M('REG A'), to = M('REG T L1 L2 L3 R1 R2 R3 LP_E');
        const moves = ['A', 'T', 'L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'LP_E'];
        // 一次模擬：times[i] 時按下／放開 order[i]，每 1 毫秒 poll 一次；回事件清單
        function run(order, times, opts) {
            const st = createSettle(opts), ev = [];
            let cur = from;
            st.push(from, -1000);
            const e0 = st.blow(true, -500); if (e0) ev.push(e0);
            const steps = order.map((k, i) => ({ t: times[i], k }));
            let j = 0;
            for (let t = -1; t <= 400; t++) {
                while (j < steps.length && steps[j].t <= t) {
                    cur ^= M(steps[j].k);
                    const e = st.push(cur, steps[j].t); if (e) ev.push(e);
                    j++;
                }
                const e = st.poll(t); if (e) ev.push(e);
            }
            return { ev: ev.filter(e => e.type === 'change'), st };
        }
        const rnd = seeded(77);
        let ok60 = 0, tries = 0, intermediateIsNote = 0;
        for (let s = 0; s < 300; s++) {
            const order = moves.slice().sort(() => rnd() - 0.5);
            let times, guard = 0;
            do { times = [0, 60]; for (let i = 0; i < 7; i++) times.push(rnd() * 60); times.sort((a, b) => a - b); guard++; }
            while (guard < 1000 && times.some((t, i) => i > 0 && t - times[i - 1] >= QUIET_MS));    // 上限：QUIET_MS 被設成 0 時不會卡死，而是下面的檢查變紅
            tries++;
            const r = run(order, times);
            if (r.ev.length === 1 && r.ev[0].set === to && r.ev[0].from === from && r.ev[0].t === MAX_MS) ok60++;
            // 這個測試有意義：中間的樣子常常是合法的音（例如 T＋L1＝E4）
            let x = from;
            for (let i = 0; i < 8; i++) { x ^= M(order[i]); if (Clar.midiOf(x) !== -1 && x !== to) { intermediateIsNote++; break; } }
        }
        check(ok60 === tries && Clar.midiOf(to) === P('B4') && Clar.midiOf(from) === P('Bb4'), 'B♭4→B4：九個鍵在 60 毫秒內亂序落下，' + tries + ' 次都剛好換一次、換到 B4、中間沒有別的音（中間的樣子有 ' + intermediateIsNote + ' 次是合法的音）');
        const even150 = moves.map((k, i) => i * 150 / 8);
        const r150 = run(moves, even150);
        check(r150.ev.length >= 2 && r150.ev[0].t === MAX_MS && r150.ev[0].set !== to && r150.ev[r150.ev.length - 1].set === to, '同樣九個鍵拉長到 150 毫秒：會換出中間的音（' + r150.ev.length + ' 次；這是預期的：最多等 90 毫秒）');
        // 只動一根手指：40 毫秒後換
        const st1 = createSettle();
        st1.push(M('T L1 L2 L3'), -1000); st1.blow(true, -500);
        st1.push(M('T L1 L2 L3 R1'), 0);
        let e1 = null, at = -1;
        for (let t = 0; t <= 100 && !e1; t++) { e1 = st1.poll(t); if (e1) at = t; }
        check(e1 && e1.type === 'change' && at === QUIET_MS && e1.waited === QUIET_MS && QUIET_MS === 40 && MAX_MS === 90, '只動一根手指：40 毫秒後換');
        check(createSettle().wait(0) === -1 && (() => { const s = createSettle(); s.push(1, -100); s.blow(true, 0); s.push(3, 10); return s.wait(20) === 30; })(), 'wait：沒在等回 −1；等著時回還要幾毫秒');
        // 剛按出聲、手指沒在動：0 毫秒起音
        const st2 = createSettle();
        st2.push(M('T L1 L2'), -1000);
        const e2 = st2.blow(true, 0);
        check(e2 && e2.type === 'start' && e2.waited === 0 && e2.set === M('T L1 L2'), '剛按出聲時手指沒在動：0 毫秒就起音');
        // 剛按出聲、手指還在動：等到齊（最多 90 毫秒，從按下出聲算）
        const st3 = createSettle();
        st3.push(M('T'), 0);
        check(st3.blow(true, 10) === null, '剛按出聲時 40 毫秒內有手指在動：先不起音');
        st3.push(M('T L1'), 20);
        let e3 = null, at3 = -1;
        for (let t = 10; t <= 200 && !e3; t++) { e3 = st3.poll(t); if (e3) at3 = t; }
        check(e3 && e3.type === 'start' && at3 === 60 && e3.set === M('T L1'), '手指到齊（最後一次動之後 40 毫秒）才起音，起的是到齊的指法');
        const st4 = createSettle();
        st4.push(1, 0); st4.blow(true, 5);
        let e4 = null, at4 = -1;
        for (let t = 5; t <= 300 && !e4; t++) { if (t % 10 === 0) st4.push(t % 20 ? 1 : 3, t); e4 = st4.poll(t); if (e4) at4 = t; }
        check(e4 && e4.type === 'start' && at4 === 95, '手指一直在動：按下出聲後最多 90 毫秒一定起音');
        // 放開出聲不等；放開之後手指怎麼動都不出事件
        const st5 = createSettle();
        st5.push(1, -1000); st5.blow(true, 0); st5.push(3, 10);
        const e5 = st5.blow(false, 15);
        check(e5 && e5.type === 'stop' && e5.t === 15 && st5.poll(100) === null && st5.push(7, 120) === null, '放開出聲沒有等待；沒吹的時候換指法不出事件');
        // 手指回到原本的指法：不換
        const st6 = createSettle();
        st6.push(1, -1000); st6.blow(true, 0); st6.push(3, 10); st6.push(1, 20);
        let e6 = null;
        for (let t = 20; t <= 200; t++) e6 = e6 || st6.poll(t);
        check(e6 === null && st6.state.changes === 0, '手指動了又回到原本的指法：不換音');
        // 數字可以換
        const st7 = createSettle({ quiet: 25 });
        st7.push(1, -1000); st7.blow(true, 0); st7.push(3, 0);
        check(st7.quiet === 25 && st7.max === 90 && st7.poll(24) === null && st7.poll(25) && st7.poll(25) === null, 'createSettle({ quiet: 25 })：25 毫秒就換（給 ?settle=25 用）');
    }

    // ── 版面幾何：單簧管 ──
    {
        const Z = Lay.CLARINET_ZONES, B = Lay.CLARINET_BOARD;
        check(Z.every(z => { const h = Lay.zoneAt(Z, z.cx, z.cy, null); return h && h.id === z.id; }), '單簧管每一區的中心點回自己');
        const bar = Z.filter(z => z.id === 'THUMB')[0];
        const segs = [0, 1, 2].map(i => { const c = Lay.segmentCenter(bar, i); return { c, h: Lay.zoneAt(Z, c.x, c.y, null) }; });
        check(segs.every(s => s.h && s.h.id === 'THUMB') && segs.map(s => s.h.keys.join('+')).join(',') === 'T,T+REG,REG' && segs[0].c.y < segs[1].c.y && segs[1].c.y < segs[2].c.y && segs[2].c.x > segs[0].c.x, '左拇指長條（直式）畫面上由上往下是 T、T＋REG、REG（T 的 y 最小、靠 L1；往吹嘴滾＝加高音鍵）');
        const covered = new Set();
        Z.forEach(z => (z.segments ? z.segments.reduce((a, s) => a.concat(s.keys), []) : z.keys).forEach(k => covered.add(k)));
        check(Clar.KEYS.every(k => covered.has(k.id)) && covered.size === 24 && Z.some(z => z.id === 'BLOW' && z.sticky), '24 個鍵每一個都有觸控區（T、REG 在長條上），還有出聲（sticky）');
        let overlap = 0;
        for (let x = 0; x <= B.w; x += 0.02) for (let y = 0; y <= B.h; y += 0.02) {
            let n = 0;
            for (let i = 0; i < Z.length; i++) if (Lay.zoneContains(Z[i], x, y)) n++;
            if (n > 1) overlap++;
        }
        check(overlap === 0, '單簧管觸控區彼此不重疊（每 0.02 公分取一點，' + overlap + ' 點重疊；吸附範圍不算）');
        check(Z.every(z => { const b = Lay.zoneBounds(z); return b.x0 >= 0 && b.y0 >= 0 && b.x1 <= B.w && b.y1 <= B.h * (1 - Lay.BOTTOM_DEAD); }), '單簧管每一區都在板子裡、不碰最下面 4%');
        const minSide = z => z.shape === 'circle' ? z.r * 2 : Math.min(z.w, z.h);
        check(Z.filter(z => z.kind === 'hole').every(z => minSide(z) >= 1.6) && Z.filter(z => z.kind === 'pinky').every(z => minSide(z) >= 1.0) && Z.filter(z => z.kind === 'side' || z.kind === 'sliver').every(z => minSide(z) >= 0.75) && Z.every(z => minSide(z) >= 0.75) && bar.h / 3 >= 1.0 && bar.w >= 1.4, '最小尺寸：孔 ≥1.6、小指鍵 ≥1.0、側鍵和 sliver ≥0.75、長條每段 ≥1.1×1.4（板子公分）');
        const L3 = Z.filter(z => z.id === 'L3')[0];
        check(Lay.zoneAt(Z, L3.cx - L3.r - 0.2, L3.cy, null).id === 'L3' && Lay.zoneAt(Z, L3.cx - L3.r - 0.3, L3.cy, null) === null, '吸附：區外 0.25 公分以內往那一區吸，再遠就不算');
        check(Lay.zoneAt(Z, L3.cx - L3.r - 0.3, L3.cy, 'L3').id === 'L3' && Lay.zoneAt(Z, L3.cx - L3.r - 0.4, L3.cy, 'L3') === null && Lay.zoneAt(Z, Z.filter(z => z.id === 'L2')[0].cx, Z.filter(z => z.id === 'L2')[0].cy, 'L3').id === 'L2', '遲滯：按著的手指移出邊緣 0.35 以內還算原本那一區；滑進別區就換');
        check(Lay.zoneAt(Z, 0.4, 0.4, 'BLOW').id === 'BLOW' && Lay.zoneAt(Z, 0.4, 0.4, null) === null && Lay.zoneAt(Z, 0.4, 0.4, 'L1') === null, '出聲黏住：從出聲開始的手指滑到哪都還是出聲；區外的手指什麼都不是');
        // 長條換段不加遲滯：剛過分界就換；在長條外的吸附範圍裡一樣照沿長的位置換
        const a = (bar.angle * Math.PI) / 180, upX = Math.sin(a), upY = -Math.cos(a), sideX = Math.cos(a), sideY = Math.sin(a);
        const at = (along, side) => ({ x: bar.cx + upX * along + sideX * side, y: bar.cy + upY * along + sideY * side });
        const p1 = at(0.55 - 0.01, 0), p2 = at(0.55 + 0.01, 0), p3 = at(-0.55 - 0.01, bar.w / 2 + 0.1);
        check(Lay.zoneAt(Z, p1.x, p1.y, 'THUMB').segment === 1 && Lay.zoneAt(Z, p2.x, p2.y, 'THUMB').segment === 2 && Lay.zoneAt(Z, p3.x, p3.y, 'THUMB').segment === 0, '長條換段沒有遲滯（分界兩邊 0.01 公分就不同段；長條旁邊的吸附範圍也照沿長位置換）');
        // 直式（2026-12-30）：板子是直的；六個孔同一條中心線、由吹嘴往喇叭口 L1 L2 L3 R1 R2 R3；左手的在左邊、右手的在右邊
        const ZI = {}; Z.forEach(z => { ZI[z.id] = z; });
        const AX = Lay.CLARINET_AXIS;
        check(B.h > B.w && AX === B.w / 2, '單簧管的板子是直的（' + B.w + '×' + B.h + '），管子中心線在正中間 x ' + AX);
        const holes = ['L1', 'L2', 'L3', 'R1', 'R2', 'R3'].map(id => ZI[id]);
        check(holes.every(h => h.cx === AX) && holes.every((h, i) => i === 0 || holes[i - 1].cy > h.cy), '六個孔同一個 x（管子中心線），y 由大到小 L1 > L2 > L3 > R1 > R2 > R3（L1 最靠吹嘴）');
        const leftIds = ['LP_CS', 'LP_E', 'LP_FS', 'LP_F', 'L_EBS', 'GS', 'THUMB'], rightIds = ['RP_GS', 'RP_E', 'RP_FS', 'RP_F', 'R_BFS', 'SK1', 'SK2', 'SK3', 'SK4', 'BLOW'];
        const wrongL = leftIds.filter(id => !(ZI[id].cx < AX)), wrongR = rightIds.filter(id => !(ZI[id].cx > AX));
        check(wrongL.length === 0 && wrongR.length === 0, '左手的控制（左小指、L_EBS、G♯、拇指長條）在管子左邊，右手的（右小指、R_BFS、側鍵、出聲）在右邊（' + (wrongL.concat(wrongR).join('、') || '都對') + '）');
        check(ZI.GS.cy > ZI.L1.cy && ZI.A.cy > ZI.L1.cy, '喉音的 G♯、A 鍵比 L1 更靠吹嘴（y 更大）');
        check(['SK1', 'SK2', 'SK3', 'SK4'].every(id => ZI[id].cy > ZI.R1.cy && ZI[id].cy <= ZI.L2.cy) && ZI.SK4.cy < ZI.SK1.cy, '側鍵的 y 在 R1 和 L2 之間（SK1 跟 L2 同高），SK4 最靠 R1');
        // 固定的字（左手、左小指…、手指字、音名那一格、五線譜）照字數估外框：不碰任何觸控區、彼此不疊
        const tb = (x, y, text, size) => { const w = size * text.length * 1.05, h = size * 1.33; return { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2, t: text }; };
        const SL = Lay.CLARINET_STAFF, LL = Lay.CLARINET_LABEL;
        const inBlow = c => Math.hypot(c.x - ZI.BLOW.cx, c.y - ZI.BLOW.cy) < ZI.BLOW.r;       // 「出聲」「右拇指」本來就寫在出聲的圓裡
        const fixed = Lay.CLARINET_CAPTIONS.filter(c => !inBlow(c)).map(c => tb(c.x, c.y, c.text, c.size))
            .concat(Lay.CLARINET_FINGERS.map(f => tb(f.x, f.y, f.text, Lay.FINGER_SIZE)))
            .concat([{ x0: SL.x, y0: SL.y, x1: SL.x + SL.w, y1: SL.y + SL.h, t: '五線譜' }, { x0: LL.x, y0: LL.y, x1: LL.x + LL.w, y1: LL.y + LL.h, t: '音名' }]);
        const zHits = b => Z.filter(z => { for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) if (Lay.zoneContains(z, b.x0 + (b.x1 - b.x0) * i / 8, b.y0 + (b.y1 - b.y0) * j / 8)) return true; return false; }).map(z => z.id);
        const touchBad = fixed.filter(b => zHits(b).length).map(b => b.t + '→' + zHits(b).join('/'));
        const pairBad = [];
        for (let i = 0; i < fixed.length; i++) for (let j = i + 1; j < fixed.length; j++) { const a = fixed[i], b = fixed[j]; if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) pairBad.push(a.t + '／' + b.t); }
        check(touchBad.length === 0 && pairBad.length === 0 && Lay.CLARINET_CAPTIONS.filter(inBlow).length === 2, '固定的字照字數估外框：不碰任何觸控區、彼此不疊（' + (touchBad.concat(pairBad).join('、') || '都沒碰') + '）');
        check(Lay.CLARINET_FINGERS.every(f => (f.id.charAt(0) === 'L' ? f.x < AX : f.x > AX) && f.y === ZI[f.id].cy), '手指字在孔的外側（左手的在左、右手的在右，y 跟孔一樣）');
        const BD = Lay.CLARINET_BODY;
        check(BD.bell[1] > BD.bell[3] && BD.mouthpiece.y1 > BD.barrel.y0 && BD.barrel.y0 > BD.upper.y0 && BD.upper.y0 > BD.lower.y0 && BD.mouthpiece.y1 <= B.h * (1 - Lay.BOTTOM_DEAD) && Math.abs(BD.lower.x + BD.lower.w / 2 - AX) < 1e-9, '管身：喇叭口在上（梯形上寬下窄）、吹嘴在最下面（不進最下面 4%）、管子置中');
        const fit = Lay.fitBoard(B, { x: 0, y: 70, w: 1386, h: 969 });
        check(Math.abs(fit.w / fit.h - B.w / B.h) < 1e-9 && fit.w <= 1386 + 1e-9 && fit.h <= 969 + 1e-9 && (Math.abs(fit.w - 1386) < 1e-9 || Math.abs(fit.h - 969) < 1e-9), 'fitBoard：等比、放得進、貼滿一邊');
    }

    // ── 版面幾何：鋼琴 ──
    {
        const W = Lay.windowOf(Lay.PIANO.defaultStart);
        check(W.start === P('C3') && W.end === P('C5') && W.whites.length === 15 && W.keys.length === 25, '鋼琴預設 C3～C5：15 個白鍵、25 個鍵');
        check(Lay.WHITES.length === 52 && Lay.WHITES[0] === P('A0') && Lay.WHITES[51] === P('C8'), '整個音域 A0～C8，52 個白鍵');
        check(Lay.shiftWindow(P('C3'), 1) === P('C4') && Lay.shiftWindow(P('C3'), -1) === P('C2') && Lay.shiftWindow(P('C6'), 1) === P('C6') && Lay.shiftWindow(P('C1'), -1) === P('A0') && Lay.shiftWindow(P('A0'), -1) === P('A0') && Lay.shiftWindow(P('A0'), 1) === P('C1'), '八度鈕：上下一個 C；最高 C6～C8、C1 再往下是 A0');
        check(Lay.windowOf(P('C6')).end === P('C8') && Lay.windowOf(P('A0')).start === P('A0') && Lay.clampStart(200) === P('C6') && Lay.clampStart(0) === P('A0') && Lay.clampStart(P('C#4')) === P('C4'), '範圍夾在 A0～C8 裡');
        check(Lay.jumpWindow(P('C#4')) === P('C4') && Lay.jumpWindow(P('F#4')) === P('C4') && Lay.jumpWindow(P('G4')) === P('C5') && Lay.jumpWindow(P('A7')) === P('C6') && Lay.jumpWindow(P('A0')) === P('C1') && Lay.stripMidiAt(0) === P('A0') && Lay.stripMidiAt(0.99999) === P('C8') && Lay.jumpWindow(Lay.stripMidiAt(0.5)) % 12 === 0, '點縮圖跳到最近的 C（一樣近取低的；夾在 C1～C6）');
        const R = Lay.stripRange(P('C3'));
        check(Math.abs(R.from - 16 / 52) < 1e-9 && Math.abs(R.to - 31 / 52) < 1e-9, '縮圖上現在的範圍');
        let allOk = true, blackFirst = true, inBoard = true, whiteW = 0, blackTW = 0;
        for (const start of [P('A0'), P('C1'), P('C3'), P('C4'), P('C6')]) {
            const K = Lay.pianoKeys(start), win = Lay.windowOf(start);
            if (K.length !== win.keys.length || K.some((k, i) => k.midi !== win.keys[i] || k.black !== Lay.isBlack(k.midi))) allOk = false;
            for (const k of K) {
                const c = Lay.keyCenter(K, k.midi), g = Lay.keyAt(K, k.tx + k.tw / 2, k.h / 2);
                if (!Lay.keyAt(K, c.x, c.y) || Lay.keyAt(K, c.x, c.y).midi !== k.midi || !g || g.midi !== k.midi) allOk = false;
                if (k.black) {
                    blackTW = k.tw;
                    const edge = Lay.keyAt(K, k.tx + 0.02, 0.1), below = Lay.keyAt(K, k.tx + 0.02, k.h + 0.1);
                    if (!edge || edge.midi !== k.midi || !below || below.black) blackFirst = false;
                } else whiteW = k.w;
                if (k.tx < -1e-9 || k.tx + k.tw > Lay.PIANO_BOARD.w + 1e-9 || k.h > Lay.PIANO_BOARD.keysH + 1e-9) inBoard = false;
            }
        }
        check(allOk, '鋼琴每個鍵的中心點回自己（A0、C1、C3、C4、C6 起點）');
        check(blackFirst, '黑鍵比白鍵先判定（黑鍵觸控範圍跟白鍵重疊的地方算黑鍵，黑鍵下面算白鍵）');
        check(inBoard && Lay.PIANO_BOARD.keysH <= Lay.PIANO_BOARD.h * (1 - Lay.BOTTOM_DEAD) && Math.abs(whiteW - 1.28) < 1e-9 && Math.abs(blackTW - 1.28 * 0.66) < 1e-9, '琴鍵都在板子裡、不碰最下面的木框；白鍵 1.28 公分、黑鍵觸控寬 66%');
        check(Lay.keyAt(Lay.pianoKeys(48), 5, Lay.PIANO_BOARD.keysH + 0.2) === null && Lay.keyAt(Lay.pianoKeys(48), -0.1, 1) === null, '琴鍵外面回 null');
    }
}

{
    console.log('營地樂器 S3：鋼琴畫面、觸控層、音名設定（music/touchpad.js、screens/piano.js、screens/instrumentui.js）');
    const strip = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const name of ['music/touchpad.js', 'screens/piano.js', 'screens/instrumentui.js', 'music/notes.js']) {
        const src = strip(name);
        check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|randomUUID|cancelAndHoldAtTime|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^await\b/m.test(src), name + ' 沒有舊 iPad 不能用的寫法（S3）');
    }
    const importsOf = name => (strip(name).match(/^\s*import\b[^;]*?from\s+['"]([^'"]+)['"]/gm) || []).map(l => /from\s+['"]([^'"]+)['"]/.exec(l)[1]);
    const padImports = importsOf('music/touchpad.js');
    check(padImports.length === 1 && padImports[0] === '../../../core/ui.js', 'touchpad.js 只 import core 的 ui.js（' + padImports.join('、') + '）');
    check(!/\bclientX\b/.test(strip('music/touchpad.js').replace(/ui\.clientToGlobal\(e\)/g, '')) && /ui\.clientToGlobal\(/.test(strip('music/touchpad.js')), 'touchpad.js 的座標只用 ui.clientToGlobal 換');
    const okImport = spec => /^\.\.\/\.\.\/\.\.\/core\//.test(spec) || /^\.\.\/\.\.\/\.\.\/\.\.\/vendor\//.test(spec) || /^\.\.?\/(?!\.\.)/.test(spec) || /^\.\.\/(music|theme|avatar)/.test(spec);
    for (const name of ['screens/piano.js', 'screens/instrumentui.js']) {
        const bad = importsOf(name).filter(x => !okImport(x) || /age2-4|shell\//.test(x));
        check(bad.length === 0, name + ' 只 import core、vendor 和本模組（' + (bad.join('、') || '沒有別的') + '）');
    }
    const pianoSrc = strip('screens/piano.js');
    check(/createTouchpad\(/.test(pianoSrc) && !/keysLayer[^;]*\.on\(|keysG[^;]*\.on\(|board\.onTap|board\.onDown|board\.listen/.test(pianoSrc), 'piano.js 的琴鍵走 touchpad，琴鍵的節點不接 Pixi 的點擊');
    check(/'k' \+ midi/.test(pianoSrc) && /holders/.test(pianoSrc), 'piano.js 同一個鍵用同一個 tag（k＋midi），兩根手指壓同一個鍵只起音一次');
    // 音名設定的讀寫規則：假的 store（跟 core 的 prefs 一樣有 getString、set）
    const store = data => ({ data, getString(k, f) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : f; }, set(k, v) { data[k] = String(v); } });
    const empty = store({});
    check(Notes.NAME_MODE_KEY === 'babyapp.g34.noteNames' && Notes.loadNameMode(empty) === 'abc' && Object.keys(empty.data).length === 0, '音名設定：鑰匙 babyapp.g34.noteNames，沒寫過＝abc，讀的時候不寫回');
    const weird = store({ 'babyapp.g34.noteNames': 'xyz' });
    check(Notes.loadNameMode(weird) === 'abc' && weird.data['babyapp.g34.noteNames'] === 'xyz', '音名設定：認不得的值當預設（abc）、不寫回');
    const sol = store({});
    check(Notes.saveNameMode(sol, 'solfege') === 'solfege' && sol.data['babyapp.g34.noteNames'] === 'solfege' && Notes.loadNameMode(sol) === 'solfege', '音名設定：存 solfege 讀回 solfege');
    check(Notes.saveNameMode(sol, 'nonsense') === 'abc' && sol.data['babyapp.g34.noteNames'] === 'abc', '音名設定：存認不得的值只會存成 abc');
    check(Notes.otherMode('abc') === 'solfege' && Notes.otherMode('solfege') === 'abc' && Notes.otherMode('xyz') === 'solfege', '音名切換：abc ↔ solfege（認不得的當 abc）');
    check(Notes.loadNameMode(null) === 'abc', '音名設定：沒有 store 也回預設');
    const helpSrc = fs.readFileSync(new URL('../screens/instrumentui.js', import.meta.url), 'utf8');
    check(/export const HELP\s*=/.test(helpSrc) && /common:/.test(helpSrc) && /piano:/.test(helpSrc) && /clarinet:/.test(helpSrc), '說明面板的字集中在 instrumentui.js 的 HELP（common、piano、clarinet）');
}

{
    console.log('營地樂器 S4：單簧管畫面（screens/clarinet.js、music/layouts.js 的 CLARINET_STAFF）');
    const strip = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const name of ['screens/clarinet.js', 'music/layouts.js', 'screens/instrumentui.js']) {
        const src = strip(name);
        check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|randomUUID|cancelAndHoldAtTime|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^await\b/m.test(src), name + ' 沒有舊 iPad 不能用的寫法（S4）');
    }
    const importsOf = name => (strip(name).match(/^\s*import\b[^;]*?from\s+['"]([^'"]+)['"]/gm) || []).map(l => /from\s+['"]([^'"]+)['"]/.exec(l)[1]);
    const okImport = spec => /^\.\.\/\.\.\/\.\.\/core\//.test(spec) || /^\.\.\/\.\.\/\.\.\/\.\.\/vendor\//.test(spec) || /^\.\.?\/(?!\.\.)/.test(spec) || /^\.\.\/(music|theme|avatar)/.test(spec);
    const imps = importsOf('screens/clarinet.js');
    const bad = imps.filter(x => !okImport(x) || /age2-4|shell\//.test(x));
    check(bad.length === 0, 'clarinet.js 只 import core、vendor 和本模組（' + (bad.join('、') || '沒有別的') + '）');
    const src = strip('screens/clarinet.js');
    const layImport = (src.match(/import\s*\{([^}]*)\}\s*from\s*'\.\.\/music\/layouts\.js'/) || [])[1] || '';
    check(/\bCLARINET_ZONES\b/.test(layImport) && /\bCLARINET_LABEL\b/.test(layImport) && /\bCLARINET_STAFF\b/.test(layImport) && /\bCLARINET_BOARD\b/.test(layImport) && /\bzoneAt\b/.test(layImport) && /\bfitBoard\b/.test(layImport), 'clarinet.js 的板子、24 個控制、拇指長條、出聲、音名那一格、五線譜都從 layouts.js 拿');
    check(!/\b(cx|cy|drawR)\s*:\s*[\d.]/.test(src) && !/\bsegments\s*:/.test(src) && !/\{\s*id\s*:\s*'(L1|L2|L3|R1|R2|R3|A|GS|SK\d|LP_|RP_|L_EBS|R_BFS|THUMB|BLOW)/.test(src), 'clarinet.js 沒有自己寫一份控制的座標（沒有 cx／cy／drawR／segments／{ id: \'L1\' … }）');
    check(/createTouchpad\(/.test(src) && !/(art|ink|zonesG|baseG|board)[^;\n]*\.(onTap|onDown|listen)\(/.test(src) && !/\.on\(\s*'pointer/.test(src), 'clarinet.js 的控制走 touchpad，板子不接 Pixi 的點擊');
    check(/fingeringOf\(/.test(src) && /nearest\(/.test(src) && /diffText\(/.test(src) && /createSettle\(/.test(src) && /\.glide\(/.test(src) && /\.air\(/.test(src), 'clarinet.js 走 settle → fingeringOf，認得的 noteOn／glide、認不得的 air＋nearest／diffText');
    check(/writtenToSounding\(/.test(src) && !/(midi|Midi|written)\w*\s*-\s*2\b/.test(src),'實際音高用 notes.js 的 writtenToSounding，不自己減 2');
    const S = Lay.CLARINET_STAFF, L = Lay.CLARINET_LABEL, B = Lay.CLARINET_BOARD;
    const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    const sBox = { x0: S.x, y0: S.y, x1: S.x + S.w, y1: S.y + S.h }, lBox = { x0: L.x, y0: L.y, x1: L.x + L.w, y1: L.y + L.h };
    const touching = Lay.CLARINET_ZONES.filter(z => hit(Lay.zoneBounds(z), sBox)).map(z => z.id);
    check(touching.length === 0 && !hit(sBox, lBox) && sBox.x0 >= 0 && sBox.y0 >= 0 && sBox.x1 <= B.w && sBox.y1 <= B.h, '五線譜那一格在板子裡、不碰任何控制和音名那一格（' + (touching.join('、') || '都沒碰') + '）');
    const idx = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8'), boot = fs.readFileSync(new URL('../boot.js', import.meta.url), 'utf8');
    check(/import \{ create as clarinet \} from '\.\/screens\/clarinet\.js'/.test(idx) && /screens\s*[:=][^\n]*\bclarinet\b|[,{]\s*clarinet\s*[,}]/.test(idx), 'index.js 登記了 clarinet');
    check(/const plain = \[[^\]]*'clarinet'[^\]]*\]/.test(boot), 'boot.js 的 plain 有 clarinet');
    check(/'camp'/.test(src) && /nav\.show\('camp'\)/.test(src), '單簧管的返回回營地');
}

{
    console.log('營地樂器：電腦鍵盤的對照（music/keyboard.js）與單簧管孔旁邊的手指字');
    const Kb = await import('../music/keyboard.js');
    const CD = await import('../music/clarinetdata.js');
    const strip = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const src = strip('music/keyboard.js');
    check(!/^\s*import\b/m.test(src), 'keyboard.js 不 import 任何東西');
    check(!/\?\.|\?\?|\.at\(|structuredClone|replaceAll|Object\.hasOwn|randomUUID|#[a-zA-Z_]\w*\s*[=(;]/.test(src) && !/^await\b/m.test(src), 'keyboard.js 沒有舊 iPad 不能用的寫法');
    check(/e\.code\b/.test(src) && !/e\.key\b/.test(src), 'keyboard.js 用 event.code、不用 event.key');
    check(/e\.repeat/.test(src) && /ctrlKey/.test(src) && /altKey/.test(src) && /metaKey/.test(src), 'keyboard.js 看 repeat 和 Ctrl／Alt／Meta');
    for (const name of ['screens/piano.js', 'screens/clarinet.js']) {
        const s2 = strip(name);
        check(/from '\.\.\/music\/keyboard\.js'/.test(s2) && /createKeyboard\(/.test(s2) && /kb\.start\(\)/.test(s2) && /kb\.stop\(\)/.test(s2), name + ' 接了鍵盤層，畫面開著才聽、離開就停');
        check(!/addEventListener\(\s*'key/.test(s2), name + ' 沒有自己接 keydown／keyup（都走 keyboard.js）');
    }
    // 單簧管：每個控制恰好一個鍵、沒有一個鍵對到兩個控制
    const KM = Kb.CLARINET_KEYMAP, want = CD.KEYS.map(k => k.id).concat(['BLOW']);
    const per = {};
    for (const code in KM) per[KM[code]] = (per[KM[code]] || 0) + 1;
    const missing = want.filter(id => per[id] !== 1), extra = Object.keys(per).filter(id => want.indexOf(id) < 0);
    check(missing.length === 0 && extra.length === 0 && Object.keys(KM).length === want.length, '單簧管：24 個控制＋出聲每個恰好一個鍵（' + (missing.concat(extra).join('、') || '都對') + '）');
    const zoneIds = Lay.CLARINET_ZONES.map(z => z.id);
    check(Object.keys(KM).every(c => { const id = KM[c]; return id === 'T' || id === 'REG' || zoneIds.indexOf(id) >= 0; }), '單簧管：鍵盤對到的控制都在畫面上（T、REG 在拇指長條）');
    check(KM.Space === 'BLOW' && KM.KeyF === 'L1' && KM.KeyD === 'L2' && KM.KeyS === 'L3' && KM.KeyJ === 'R1' && KM.KeyK === 'R2' && KM.KeyL === 'R3' && KM.KeyC === 'T' && KM.KeyV === 'REG' && KM.KeyR === 'A' && KM.KeyE === 'GS', '單簧管：照手指對（F D S／J K L／C V／R E／空白鍵）');
    const Z = {}; Lay.CLARINET_ZONES.forEach(z => { Z[z.id] = z; });
    const kQ = KM.KeyQ, kW = KM.KeyW, kA = KM.KeyA, kZ = KM.KeyZ;
    const kP = KM.KeyP, kO = KM.KeyO, kSlash = KM.Slash, kSemi = KM.Semicolon;
    // 2026-12-30 改直式：鍵盤對照一個鍵都沒改（照手指，不照畫面位置），所以整份寫死比對；位置只查「靠管那一欄比外欄更靠近管子」
    const KM0 = { Space: 'BLOW', KeyF: 'L1', KeyD: 'L2', KeyS: 'L3', KeyJ: 'R1', KeyK: 'R2', KeyL: 'R3', KeyC: 'T', KeyV: 'REG', KeyR: 'A', KeyE: 'GS', KeyX: 'L_EBS', KeyM: 'R_BFS',
        KeyQ: 'LP_CS', KeyW: 'LP_FS', KeyA: 'LP_E', KeyZ: 'LP_F', KeyP: 'RP_GS', KeyO: 'RP_FS', Slash: 'RP_E', Semicolon: 'RP_F', Digit7: 'SK1', Digit8: 'SK2', Digit9: 'SK3', Digit0: 'SK4' };
    check(JSON.stringify(KM, Object.keys(KM).sort()) === JSON.stringify(KM0, Object.keys(KM0).sort()), '單簧管的鍵盤對照跟改直式之前一模一樣（' + Object.keys(KM).length + ' 個鍵）');
    const AXIS = Lay.CLARINET_AXIS, near = id => Math.abs(Z[id].cx - AXIS);
    check(near('LP_CS') < near('LP_E') && near('LP_FS') < near('LP_F') && near('RP_GS') < near('RP_E') && near('RP_FS') < near('RP_F')
        && near(kQ) < near(kA) && near(kW) < near(kZ) && near(kP) < near(kSlash) && near(kO) < near(kSemi)
        && Z[kQ].cy < Z[kW].cy && Z[kP].cy < Z[kO].cy, '單簧管小指 2×2（直式）：靠管那一欄（C♯、F♯／G♯、F♯）比外欄更接近 x ' + AXIS + '；所以 Q W、P O 是靠管那一欄（Q、P 在上），A Z、; / 是外欄');
    check(['Digit7', 'Digit8', 'Digit9', 'Digit0'].map(c => KM[c]).join() === 'SK1,SK2,SK3,SK4' && KM.KeyX === 'L_EBS' && KM.KeyM === 'R_BFS', '單簧管：7 8 9 0＝SK1～SK4、X／M＝左右細長鍵');
    // 單簧管：用鍵盤按法查得到音（C＋F＋D＋S＝C4、R＋V＝B♭4、什麼都不按＝G4）
    const ids = codes => codes.map(c => KM[c]);
    const note = codes => { const f = CD.fingeringOf(CD.toMask(ids(codes))); return f ? f.midi : null; };
    check(note(['KeyC', 'KeyF', 'KeyD', 'KeyS']) === 60 && note(['KeyC', 'KeyF', 'KeyD']) === 62 && note([]) === 67 && note(['KeyR', 'KeyV']) === 70, '單簧管：C F D S＝C4、C F D＝D4、不按＝G4、R V＝B♭4');
    // 鋼琴：C 起點與 A0 起點
    const c3 = Kb.pianoKeymap(Lay.windowOf(48).whites);
    const exp = { KeyZ: 48, KeyS: 49, KeyX: 50, KeyD: 51, KeyC: 52, KeyV: 53, KeyG: 54, KeyB: 55, KeyH: 56, KeyN: 57, KeyJ: 58, KeyM: 59, KeyQ: 60, Digit2: 61, KeyW: 62, Digit3: 63, KeyE: 64, KeyR: 65, Digit5: 66, KeyT: 67, Digit6: 68, KeyY: 69, Digit7: 70, KeyU: 71, KeyI: 72 };
    check(JSON.stringify(c3, Object.keys(c3).sort()) === JSON.stringify(exp, Object.keys(exp).sort()), '鋼琴 C3 起點：Z～M＋I、S D G H J、2 3 5 6 7 對得上，F K 4 8 不出聲（' + Object.keys(c3).length + ' 個鍵）');
    const a0 = Kb.pianoKeymap(Lay.windowOf(21).whites);
    const w0 = Lay.windowOf(21).whites;
    const whitesOk = Kb.PIANO_WHITE_CODES.every((c, i) => a0[c] === w0[i]);
    check(whitesOk && a0.KeyS === 22 && a0.KeyD === undefined && a0.KeyF === 25 && a0.KeyG === 27 && a0.KeyH === undefined && a0.KeyJ === 30 && a0.KeyK === 32, '鋼琴 A0 起點：白鍵照順序（A0 B0 C1…），黑鍵照實際位置（S＝A♯0、D 不出聲、F＝C♯1、K＝G♯1）');
    let allGood = true;
    for (const st of [21, 24, 36, 48, 60, 72, 84]) {
        const m = Kb.pianoKeymap(Lay.windowOf(st).whites), vals = Object.keys(m).map(k => m[k]);
        if (new Set(vals).size !== vals.length) allGood = false;                       // 一個音只有一個鍵
        const keysIn = Lay.windowOf(st).keys;
        if (vals.length !== keysIn.length || !keysIn.every(k => vals.indexOf(k) >= 0)) allGood = false;   // 露出的每一個鍵都有鍵盤
    }
    check(allGood, '鋼琴每個起點（A0、C1～C6）：露出的每個鍵恰好一個鍵盤鍵');
    check(Kb.PIANO_OCTAVE_CODES.ArrowLeft === -1 && Kb.PIANO_OCTAVE_CODES.ArrowRight === 1 && Object.keys(Kb.PIANO_OCTAVE_CODES).every(c => Kb.PIANO_WHITE_CODES.concat(Kb.PIANO_GAP_CODES).indexOf(c) < 0), '鋼琴：← → 換八度，不跟琴鍵的鍵重疊');
    check(Kb.keyLabel('KeyZ') === 'Z' && Kb.keyLabel('Digit2') === '2' && Kb.keyLabel('Semicolon') === ';' && Kb.keyLabel('Slash') === '/' && Kb.keyLabel('Space') === '空白鍵', 'keyLabel：Z、2、;、/、空白鍵');
    // 單簧管孔旁邊的手指字
    const F = Lay.CLARINET_FINGERS, txt = {};
    F.forEach(f => { txt[f.id] = f.text; });
    check(F.length === 6 && txt.L1 === '食' && txt.L2 === '中' && txt.L3 === '無名' && txt.R1 === '食' && txt.R2 === '中' && txt.R3 === '無名', '六個孔的手指字：食、中、無名（左右各一組）');
    const box = f => { const w = 0.3 * f.text.length * 1.05, h = 0.4; return { x0: f.x - w / 2, y0: f.y - h / 2, x1: f.x + w / 2, y1: f.y + h / 2 }; };
    const hitAny = b => Lay.CLARINET_ZONES.filter(z => { for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) if (Lay.zoneContains(z, b.x0 + (b.x1 - b.x0) * i / 8, b.y0 + (b.y1 - b.y0) * j / 8)) return true; return false; }).map(z => z.id);
    const bad = F.filter(f => hitAny(box(f)).length);
    check(bad.length === 0, '手指字（估 0.3 公分字高）不碰任何控制的觸控區（' + (bad.map(f => f.id + '→' + hitAny(box(f)).join('/')).join('、') || '都沒碰') + '）');
}

console.log('擺設測試模式（?sandbox）');
{
    const Sb = await import('../sandbox.js');
    const F = await import('../finds.js');
    check(Sb.wantSandbox('?sandbox') && Sb.wantSandbox('?debug&sandbox&draft') && Sb.wantSandbox('?sandbox=1') && !Sb.wantSandbox('') && !Sb.wantSandbox('?debug&unlock') && !Sb.wantSandbox('?sandboxx') && !Sb.wantSandbox(null), '網址參數：有 sandbox 才算（可以跟別的一起），sandboxx、沒有參數都不算');
    check(Sb.Sandbox.on === false, 'Node 裡（沒有網址）sandbox 是關的');
    // 沒開時照舊：一顆星都沒有 → 只有基本款
    const none = () => 0, some = (g, l) => (g === 'make' && l === 0 ? 2 : 0);
    check(F.ownedFinds(none).length === 0 && F.ownedDeco(none).length === F.STARTERS.length && F.ownedFinds(some).length === 1, '沒開：照星星算（沒星星 0 件、只有基本款；一關有星星 1 件）');
    check(F.nextFind('make', none) && F.nextFind('make', none).id === 'make-1', '沒開：nextFind 照舊回第一關的');
    F.ownEverything(true);
    const decoAll = F.FINDS.filter(f => f.kind === 'deco').length + F.STARTERS.length;
    check(F.ownedFinds(none).length === F.FINDS.length && F.ownedDeco(none).length === decoAll, 'sandbox：一顆星都沒有也全部拿到（發現 ' + F.ownedFinds(none).length + ' 件、營地擺設 ' + F.ownedDeco(none).length + ' 件＝' + decoAll + '）');
    check(F.ownedFinds(none) !== F.FINDS, 'sandbox：ownedFinds 回的是新陣列（別人改它不會改到 FINDS）');
    check(F.nextFind('make', none) === null, 'sandbox：每座島都沒有「下一個」');
    F.ownEverything(false);
    check(F.ownedFinds(none).length === 0, '關回去之後照舊');
    // 儲存包裝：用假的 store 驗「寫的不會碰到真的」
    const real = new Map([['a', '1'], ['b', 'x']]);
    const calls = [];
    const fake = {
        has: k => real.has(k),
        getInt: (k, fb = 0) => (real.has(k) ? parseInt(real.get(k), 10) : fb),
        getFloat: (k, fb = 0) => (real.has(k) ? parseFloat(real.get(k)) : fb),
        getString: (k, fb = '') => (real.has(k) ? real.get(k) : fb),
        set: (k, v) => { calls.push('set ' + k); real.set(k, String(v)); },
        remove: k => { calls.push('remove ' + k); real.delete(k); }
    };
    const log = { count: 0, keys: [] };
    const sh = Sb.shadowPrefs(fake, log);
    check(fake.getString('a') === '1' && fake.getInt('a') === 1 && fake.has('b') && !fake.has('c') && fake.getString('c', 'd') === 'd', '包起來之後讀的還是真的那一份');
    fake.set('a', 5); fake.set('c', 'new'); fake.remove('b'); fake.set('a', 6);
    check(calls.length === 0 && real.get('a') === '1' && real.get('b') === 'x' && !real.has('c'), '包起來之後 set／remove 一次都沒叫到真的（真的那一份沒變）');
    check(fake.getInt('a') === 6 && fake.getFloat('a') === 6 && fake.getString('c') === 'new' && !fake.has('b') && fake.getString('b', 'fb') === 'fb' && fake.getInt('b', 7) === 7, '讀的時候先看記憶體那一份（改過的、刪掉的）');
    check(log.count === 4 && log.keys.join() === 'a,c,b', '擋下了幾次、哪些鍵（' + log.count + '：' + log.keys.join('、') + '）');
    sh.restore();
    fake.set('z', 1);
    check(calls.join() === 'set z' && fake.getString('a') === '1' && fake.has('b'), 'restore 之後回到原本的讀寫');
}

console.log(failed === 0 ? '全部通過（' + checks + ' 項）' : failed + ' 項沒過（共 ' + checks + ' 項）');
process.exit(failed === 0 ? 0 : 1);
