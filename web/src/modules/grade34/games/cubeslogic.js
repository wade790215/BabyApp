// 積木山（積木視圖）的出題。純函式，不 import 任何東西，Node 可以直接測。
// 積木堆：h[y][x] 是那一格疊了幾個；x 往右、y 往後（y＝0 是最前面那一排）。
// 規定後面那一排不比前面矮（h[y+1][x] >= h[y][x]）：這樣每一疊的頂都看得到，被擋住的積木數得出來、答案只有一種。
// 一題：{ h, prompt, mode: 'number'|'choice', answer, lead, unit, choices（一張一張的視圖）, hint }
//   視圖是 { cols, rows, cells }：cells[列][欄]，第 0 列在最上面，true＝有方塊。

export const CUBES_ROUND = 5;
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));

export function makePile(r, cols, rows, maxH, minTotal = 3, maxTotal = 14) {
    for (let tries = 0; tries < 400; tries++) {
        const h = [];
        for (let y = 0; y < rows; y++) {
            h.push([]);
            for (let x = 0; x < cols; x++) {
                const below = y > 0 ? h[y - 1][x] : 0;
                // 前排常常是空的或矮的，後排高
                h[y].push(Math.min(maxH, below + (r() < 0.55 ? int(r, 0, 1) : int(r, 0, 2))));
            }
        }
        const t = total(h);
        const peak = Math.max(...h[rows - 1]);
        const used = h[rows - 1].filter(v => v > 0).length;
        if (t >= minTotal && t <= maxTotal && peak >= 2 && used === cols && h.some((row, y) => y < rows - 1 && row.some(v => v > 0) || rows === 1)) return h;
    }
    // 保底：樓梯
    return Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => Math.min(maxH, y + (x === 0 ? 1 : 0) + 1)));
}

export function total(h) { return h.reduce((s, row) => s + row.reduce((a, b) => a + b, 0), 0); }
export function peak(h) { return Math.max(...h.map(row => Math.max(...row))); }

/** 從上面看：後面那一排畫在上面。 */
export function topView(h) {
    const rows = h.length, cols = h[0].length;
    return { cols, rows, cells: Array.from({ length: rows }, (_, i) => h[rows - 1 - i].map(v => v > 0)) };
}
function columnsView(heights, rows) {
    return { cols: heights.length, rows, cells: Array.from({ length: rows }, (_, i) => heights.map(v => v >= rows - i)) };
}
/** 從前面看：每一欄最高的那一疊。 */
export function frontView(h) {
    return columnsView(h[0].map((_, x) => Math.max(...h.map(row => row[x]))), peak(h));
}
/** 從右邊看：前面那一排在左邊。 */
export function rightView(h) {
    return columnsView(h.map(row => Math.max(...row)), peak(h));
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const mirror = v => ({ cols: v.cols, rows: v.rows, cells: v.cells.map(row => row.slice().reverse()) });
function tweak(r, v, columns) {
    const cells = v.cells.map(row => row.slice());
    if (columns) {
        // 一欄一欄的圖：把某一欄變高或變矮一格（還是從地上疊起來的樣子）
        const x = int(r, 0, v.cols - 1);
        const height = cells.filter(row => row[x]).length;
        const next = height <= 1 ? height + 1 : height >= v.rows ? height - 1 : height + (r() < 0.5 ? 1 : -1);
        for (let i = 0; i < v.rows; i++) cells[i][x] = v.rows - i <= next;
    } else {
        const y = int(r, 0, v.rows - 1), x = int(r, 0, v.cols - 1);
        cells[y][x] = !cells[y][x];
    }
    return { cols: v.cols, rows: v.rows, cells };
}

function viewQuestion(r, h, which) {
    const views = { top: topView(h), front: frontView(h), right: rightView(h) };
    const right = views[which], columns = which !== 'top';
    const options = [right];
    const add = v => { if (options.length < 4 && v.cells.some(row => row.some(Boolean)) && !options.some(o => same(o, v))) options.push(v); };
    add(mirror(right));
    if (columns) add(views[which === 'front' ? 'right' : 'front']);
    for (let tries = 0; options.length < 4 && tries < 80; tries++) add(tweak(r, tries % 3 === 2 ? mirror(right) : right, columns));
    // 洗牌
    const order = options.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const word = { top: '上面', front: '前面', right: '右邊' }[which];
    return {
        h, prompt: '從' + word + '看這堆積木，會看到哪一個樣子？', mode: 'choice', choices: order.map(i => options[i]), answer: order.indexOf(0),
        hint: which === 'top' ? '從上面看只看得到「哪幾格有積木」，看不出有多高。後面那一排在圖的上面。'
            : which === 'front' ? '從前面看，每一直排只看得到最高的那一疊。' : '從右邊看，前面那一排會在左邊；每一排只看得到最高的那一疊。'
    };
}
function countQuestion(h) {
    return { h, prompt: '這堆積木一共有幾個？被擋住的也要算。', mode: 'number', lead: '一共', answer: total(h), unit: '個', hint: '一疊一疊數：每一疊從最上面往下，下面一定有積木撐著。' };
}
/** 有缺口的積木堆（已經是實心大方塊的不要）。 */
function gappy(make) {
    for (let i = 0; i < 50; i++) { const h = make(); if (h[0].length * h.length * peak(h) > total(h)) return h; }
    return [[0, 1], [1, 2]];
}
function fillQuestion(h) {
    const rows = h.length, cols = h[0].length, top = peak(h);
    return {
        h, prompt: '再放幾個積木，就能疊成沒有缺口的大方塊？\n（寬 ' + cols + '、深 ' + rows + '、高 ' + top + '）', mode: 'number', lead: '再放', answer: cols * rows * top - total(h), unit: '個',
        hint: '大方塊一共要 ' + cols + ' × ' + rows + ' × ' + top + ' 個。先數現在有幾個，再算還差幾個。'
    };
}

const kinds = ['top', 'front', 'right'];
export const CUBES_LEVELS = [
    { title: '數數看', make: r => countQuestion(makePile(r, 2, 2, 2, 3, 6)) },
    { title: '擋住的也算', make: r => countQuestion(makePile(r, 3, 2, 3, 6, 11)) },
    { title: '從上面看', make: r => viewQuestion(r, makePile(r, 3, 2, 3, 4, 10), 'top') },
    { title: '從前面看', make: r => viewQuestion(r, makePile(r, 3, 2, 3, 5, 11), 'front') },
    { title: '從右邊看', make: r => viewQuestion(r, makePile(r, 2, 3, 3, 5, 11), 'right') },
    { title: '大積木堆', make: r => countQuestion(makePile(r, 3, 3, 3, 10, 18)) },
    { title: '三個方向', make: r => viewQuestion(r, makePile(r, 3, 3, 3, 7, 16), kinds[int(r, 0, 2)]) },
    { title: '補成大方塊', make: r => fillQuestion(gappy(() => makePile(r, 2, 2, 2, 3, 6))) },
    { title: '補更大的', make: r => fillQuestion(gappy(() => makePile(r, 3, 3, 3, 9, 18))) },
    { title: '積木大師', make: r => { const h = gappy(() => makePile(r, 3, 3, 3, 9, 18)), k = int(r, 0, 4); return k === 0 ? countQuestion(h) : k === 1 ? fillQuestion(h) : viewQuestion(r, h, kinds[k - 2]); } }
];

export function makeCubesRound(level, random = Math.random, count = CUBES_ROUND) {
    const make = CUBES_LEVELS[level].make, out = [], seen = new Set();
    for (let tries = 0; out.length < count && tries < 200; tries++) {
        const q = make(random), key = JSON.stringify([q.h, q.prompt]);
        if (seen.has(key) && tries < 150) continue;
        seen.add(key);
        out.push(q);
    }
    return out;
}
