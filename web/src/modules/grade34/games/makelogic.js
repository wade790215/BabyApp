// 數字火山（湊數）的規則、解題、出題。純函式，不 import 任何東西，Node 可以直接測（test/logic-test.mjs）。
//
// 玩法：幾個數字，每次挑兩個數和一個運算合併成一個新數，全部用完、最後剩下的那個數等於目標就過關。
// 合併的順序就是括號，所以畫面上不用出現括號（括號和「先乘除後加減」是四年級才教的）。
// 中間的結果一律是不小於 0 的整數：不夠減不能減、除不盡不能除（三、四年級還沒有負數和小數的混合計算）。

export const OP_SIGN = { '+': '＋', '-': '－', '*': '×', '/': '÷' };

/** a op b；不能算（不夠減、除不盡、除以 0、超過上限）回 null。 */
export function apply(a, op, b, cap = 9999) {
    let r = null;
    if (op === '+') r = a + b;
    else if (op === '-') r = a >= b ? a - b : null;
    else if (op === '*') r = a * b;
    else if (op === '/') r = b !== 0 && a % b === 0 ? a / b : null;
    return r === null || r > cap ? null : r;
}

/** 為什麼不能算（給畫面講的話）。能算回 null。 */
export function whyNot(a, op, b) {
    if (op === '-' && a < b) return '不夠減：' + a + ' 比 ' + b + ' 小';
    if (op === '/' && b === 0) return '不能除以 0';
    if (op === '/' && a % b !== 0) return '除不盡：' + a + ' ÷ ' + b + ' 不是整數';
    return null;
}

/**
 * 用完所有的數湊出 target 的一種做法：[{ a, op, b, r }, …]；湊不出來回 null。
 * ops 是可以用的運算（字串，例如 '+-*'）。數字最多五個，直接全部試。
 */
export function solve(nums, target, ops = '+-*/', cap = 9999) {
    if (nums.length === 1) return nums[0] === target ? [] : null;
    for (let i = 0; i < nums.length; i++) {
        for (let j = 0; j < nums.length; j++) {
            if (i === j) continue;
            const a = nums[i], b = nums[j];
            for (const op of ops) {
                // 加和乘交換一樣，只試一個方向
                if ((op === '+' || op === '*') && i > j) continue;
                const r = apply(a, op, b, cap);
                if (r === null) continue;
                const rest = nums.filter((_, k) => k !== i && k !== j);
                rest.push(r);
                const tail = solve(rest, target, ops, cap);
                if (tail) return [{ a, op, b, r }, ...tail];
            }
        }
    }
    return null;
}

const pick = (random, lo, hi) => lo + Math.floor(random() * (hi - lo + 1));

/** 照 ops 隨便合併到剩一個數（保證算得出來的目標）。走不下去回 null。 */
function randomPlay(nums, ops, cap, random) {
    let list = nums.slice();
    const steps = [];
    while (list.length > 1) {
        const moves = [];
        for (let i = 0; i < list.length; i++) {
            for (let j = 0; j < list.length; j++) {
                if (i === j) continue;
                for (const op of ops) {
                    const r = apply(list[i], op, list[j], cap);
                    // 乘 1、除 1、加 0、減 0 這種沒意思的步驟不拿來出題
                    if (r === null || r === list[i] || r === list[j] || r === 0) continue;
                    moves.push({ i, j, op, r });
                }
            }
        }
        if (moves.length === 0) return null;
        const m = moves[Math.floor(random() * moves.length)];
        steps.push({ a: list[m.i], op: m.op, b: list[m.j], r: m.r });
        list = list.filter((_, k) => k !== m.i && k !== m.j);
        list.push(m.r);
    }
    return { target: list[0], steps };
}

/**
 * 出一題。spec：{ n 幾個數, ops, max 數字最大多少, big 其中一個數的範圍, t: [目標最小, 最大] 或 target 固定目標,
 *                 need 一定要用到的運算（不用它就湊不出來）, cap 中間結果的上限 }
 * 回 { nums, target, solution }；solution 一定存在。
 */
export function generate(spec, random = Math.random) {
    const cap = spec.cap || 200;
    for (let attempt = 0; attempt < 4000; attempt++) {
        const nums = [];
        for (let i = 0; i < spec.n; i++) nums.push(pick(random, spec.min || 1, spec.max));
        if (spec.big) nums[Math.floor(random() * spec.n)] = pick(random, spec.big[0], spec.big[1]);
        let target;
        if (spec.target !== undefined) {
            target = spec.target;
        } else {
            const play = randomPlay(nums, spec.ops, cap, random);
            if (!play) continue;
            target = play.target;
            if (target < spec.t[0] || target > spec.t[1]) continue;
        }
        if (nums.includes(target)) continue;
        // 一定要用到某個運算：拿掉它就湊不出來
        if (spec.need) {
            const without = spec.ops.split('').filter(o => o !== spec.need).join('');
            if (without && solve(nums, target, without, cap)) continue;
        }
        const solution = solve(nums, target, spec.ops, cap);
        if (!solution) continue;
        return { nums, target, solution };
    }
    // 幾乎不會走到這裡；真的抽不到就給一題一定有解的保底題
    const nums = [];
    for (let i = 0; i < spec.n; i++) nums.push(i + 1);
    const play = randomPlay(nums, '+', 9999, random);
    return { nums, target: play.target, solution: play.steps };
}

/** 一關出幾題。 */
export const MAKE_ROUND = 3;

/**
 * 關卡。前九關是三年級的範圍（加減、九九乘法、連乘、二位數乘一位數、整除的除法、乘除互逆），後九關是四年級（連除、乘除混合、四個數以上的四則混合）。
 * big＝其中一個數改從這個範圍抽（二位數乘一位數、連除要一個大的數）。
 * grade／topic 是對著課綱寫給大人看的，題目是程式出的。
 */
export const MAKE_LEVELS = [
    { title: '加起來', grade: 3, topic: '加法', n: 3, ops: '+', max: 9, t: [8, 24] },
    { title: '加加減減', grade: 3, topic: '加減', n: 3, ops: '+-', max: 9, t: [1, 15], need: '-' },
    { title: '大一點的數', grade: 3, topic: '二位數加減', n: 3, ops: '+-', max: 30, min: 5, t: [5, 60], need: '-' },
    { title: '乘法登場', grade: 3, topic: '九九乘法', n: 3, ops: '+*', max: 6, min: 2, t: [12, 60], need: '*' },
    { title: '乘加乘減', grade: 3, topic: '乘法與加減兩步驟', n: 3, ops: '+-*', max: 9, min: 2, t: [10, 80], need: '*' },
    { title: '連續乘', grade: 3, topic: '連乘兩步驟', n: 3, ops: '*', max: 5, min: 2, t: [12, 125] },
    { title: '大數乘小數', grade: 3, topic: '二位數乘以一位數', n: 3, ops: '+*', max: 6, min: 2, big: [11, 30], t: [40, 200], need: '*', cap: 300 },
    { title: '除法登場', grade: 3, topic: '整除的除法', n: 3, ops: '+-*/', max: 12, min: 2, t: [1, 30], need: '/' },
    { title: '乘除是一家', grade: 3, topic: '乘除互逆', n: 3, ops: '*/', max: 9, min: 2, t: [2, 40], need: '/' },
    { title: '四個數', grade: 4, topic: '加減混合', n: 4, ops: '+-', max: 20, min: 2, t: [10, 50], need: '-' },
    { title: '先算哪兩個', grade: 4, topic: '四則混合（乘）', n: 4, ops: '+-*', max: 9, min: 2, t: [20, 100], need: '*' },
    { title: '連續除', grade: 4, topic: '連除兩步驟', n: 3, ops: '/', max: 6, min: 2, big: [24, 96], t: [2, 12] },
    { title: '乘乘除除', grade: 4, topic: '乘除混合', n: 4, ops: '*/', max: 9, min: 2, t: [2, 60], need: '/', cap: 400 },
    { title: '湊出 24', grade: 4, topic: '四則混合', n: 4, ops: '+-*/', max: 9, target: 24 },
    { title: '四則大混合', grade: 4, topic: '四則混合', n: 4, ops: '+-*/', max: 12, min: 2, t: [30, 100], need: '*' },
    { title: '大數目', grade: 4, topic: '較大的數的四則混合', n: 4, ops: '+-*', max: 12, min: 2, big: [20, 50], t: [100, 500], need: '*', cap: 600 },
    { title: '五個數', grade: 4, topic: '四則混合', n: 5, ops: '+-*', max: 9, min: 2, t: [50, 150], need: '*' },
    { title: '湊出 100', grade: 4, topic: '四則混合', n: 5, ops: '+-*/', max: 10, target: 100, cap: 300 }
];

/** 一關的星星：沒用提示 3 顆、用一次 2 顆、其他 1 顆。復原和重來不扣（研究：可以放心試才敢動手）。 */
export function makeStars(hints) {
    return hints === 0 ? 3 : hints === 1 ? 2 : 1;
}
