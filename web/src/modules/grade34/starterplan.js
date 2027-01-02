// 基本擺設（新存檔送的五件；舊存檔缺哪幾件就補哪幾件）怎麼補：存檔裡還沒有它的位置，就算出放哪一格或進背包。純函式，不碰畫面和存檔，Node 可以直接測；
// 3D、2D 兩個營地畫面共用（兩邊不要各寫一份）。寫存檔、落在畫面上是呼叫的人做的（Save.placeItem／bagItem 要帶 { auto: true }，見 save.js）。
import { starterCell, spotOfCell, GROUND_MAX } from './campgrid.js';

const key = (c, r) => c + ',' + r;

/**
 * opts：
 *   starters  [find…]        營地上現在擁有的擺設（有 starter 記號的才會處理，其他的忽略）
 *   hasSpot   id → boolean    存檔裡已經有位置（地上或背包）了；有就不動、不重複送
 *   occ       { 'c,r': id }   現在佔著的格子（地上的擺設、出現了的固定物）
 *   count     number          地上現在有幾件擺設
 *   cells     { id: [c, r] }  每一件想放的格子（STARTER_CELLS）
 *   fallback  [c, r]          沒寫在 cells 裡的從哪一格找起
 * 回 { placed: [{ find, cell, u, v, atWant }], bagged: [find] }：atWant＝真的放在它想放的那一格（沒被擠到別處）。
 * 一件一件照傳進來的順序處理，前面放下的會算進後面的佔格（所以不會兩件放同一格）。
 */
export function planStarters(map, opts) {
    const occ = Object.assign({}, opts.occ);
    let count = opts.count | 0;
    const placed = [], bagged = [];
    for (const find of opts.starters) {
        if (!find.starter || opts.hasSpot(find.id)) continue;
        const want = (opts.cells && opts.cells[find.id]) || opts.fallback;
        const cell = count < GROUND_MAX ? starterCell(map, occ, want) : null;
        if (!cell) { bagged.push(find); continue; }
        occ[key(cell.c, cell.r)] = find.id;
        const spot = spotOfCell(map, cell.c, cell.r);
        count++;
        placed.push({ find, cell, u: spot.u, v: spot.v, atWant: cell.c === want[0] && cell.r === want[1] });
    }
    return { placed, bagged };
}
