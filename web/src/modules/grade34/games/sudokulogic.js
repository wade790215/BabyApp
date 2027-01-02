// 數獨塔（小數獨）的出題。純函式，不 import 任何東西，Node 可以直接測。
// 4×4（宮是 2×2）和 6×6（宮是寬 3 高 2）。每一排、每一列、每一宮的數字都不能重複。
// 題目是當場產生的：先填出一張完整的，再一格一格挖掉，挖了之後答案還是只有一種才挖。

export function boxOf(size) {
    return size === 4 ? { bw: 2, bh: 2 } : { bw: 3, bh: 2 };
}

function shuffled(random, list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/** 這一格（index）現在可以放哪些數。cells 是一維陣列，0＝空的。 */
export function candidates(cells, size, index) {
    const { bw, bh } = boxOf(size);
    const x = index % size, y = Math.floor(index / size);
    const used = new Set();
    for (let i = 0; i < size; i++) { used.add(cells[y * size + i]); used.add(cells[i * size + x]); }
    const bx = Math.floor(x / bw) * bw, by = Math.floor(y / bh) * bh;
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) used.add(cells[(by + j) * size + bx + i]);
    const out = [];
    for (let n = 1; n <= size; n++) if (!used.has(n)) out.push(n);
    return out;
}

/** 數有幾種填法（數到 limit 就停）。order 給了就照那個順序試數字（產生完整盤面用）。 */
function solveCount(cells, size, limit, random) {
    let best = -1, bestList = null;
    for (let i = 0; i < cells.length; i++) {
        if (cells[i]) continue;
        const list = candidates(cells, size, i);
        if (list.length === 0) return 0;
        if (!bestList || list.length < bestList.length) { best = i; bestList = list; }
    }
    if (best < 0) return 1;
    let count = 0;
    for (const n of (random ? shuffled(random, bestList) : bestList)) {
        cells[best] = n;
        count += solveCount(cells, size, limit - count, random);
        if (count >= limit) { if (!random) cells[best] = 0; return count; }
        cells[best] = 0;
    }
    return count;
}

export function countSolutions(puzzle, size, limit = 2) {
    return solveCount(puzzle.slice(), size, limit, null);
}

/** 出一題。回 { size, puzzle, solution }（一維陣列，0＝空格）。givens 是想留幾格（挖不下去會多留）。 */
export function generate(size, givens, random = Math.random) {
    const solution = new Array(size * size).fill(0);
    solveCount(solution, size, 1, random);   // 找到第一種就停，盤面留在 solution 裡
    const puzzle = solution.slice();
    let left = puzzle.length;
    for (const i of shuffled(random, puzzle.map((_, k) => k))) {
        if (left <= givens) break;
        const keep = puzzle[i];
        puzzle[i] = 0;
        if (countSolutions(puzzle, size, 2) === 1) left--;
        else puzzle[i] = keep;
    }
    return { size, puzzle, solution };
}

/** 放 n 進這一格會跟誰撞：'row'｜'col'｜'box'｜null。 */
export function clash(cells, size, index, n) {
    const { bw, bh } = boxOf(size);
    const x = index % size, y = Math.floor(index / size);
    for (let i = 0; i < size; i++) if (i !== x && cells[y * size + i] === n) return 'row';
    for (let i = 0; i < size; i++) if (i !== y && cells[i * size + x] === n) return 'col';
    const bx = Math.floor(x / bw) * bw, by = Math.floor(y / bh) * bh;
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
        const k = (by + j) * size + bx + i;
        if (k !== index && cells[k] === n) return 'box';
    }
    return null;
}

/** 提示用：找一個「只剩一個數能放」的空格；沒有就回候選最少的那一格。沒有空格回 -1。 */
export function easiestCell(cells, size) {
    let best = -1, bestCount = 99;
    for (let i = 0; i < cells.length; i++) {
        if (cells[i]) continue;
        const c = candidates(cells, size, i).length;
        if (c < bestCount) { best = i; bestCount = c; }
    }
    return best;
}

export const SUDOKU_LEVELS = [
    { title: '四格暖身', size: 4, givens: 12 },
    { title: '少兩格', size: 4, givens: 10 },
    { title: '一半一半', size: 4, givens: 8 },
    { title: '要想一下', size: 4, givens: 7 },
    { title: '線索很少', size: 4, givens: 6 },
    { title: '四格高手', size: 4, givens: 5 },
    { title: '六格暖身', size: 6, givens: 27 },
    { title: '六格入門', size: 6, givens: 24 },
    { title: '空一半', size: 6, givens: 21 },
    { title: '慢慢推', size: 6, givens: 18 },
    { title: '線索變少', size: 6, givens: 16 },
    { title: '六格高手', size: 6, givens: 14 }
];

/** 星星：放錯和按提示加起來 0 次 3 顆、2 次以內 2 顆、其他 1 顆。 */
export function sudokuStars(slips) {
    return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}
