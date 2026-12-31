// 營地 3D：每個樹格（campmap 的 'T'）和地圖外圍畫什麼。純資料＋純函式，不 import three，Node 可以直接測。
// 規格 docs/specs/2026-12-30-營地天空森林與動植物.md 2.2。目的：北邊和兩側的樹牆改疏，樹和樹中間看得到天空和遠山。
//
// treePlan(def) → [{ c, r, kind, inMap }]     def＝CAMP_MAP（只看 rows）。kind：'tall' 高樹（擋鏡頭時會淡出）、'low' 矮灌木叢、'fern' 蕨叢。
//   固定的表，不用亂數：同一張地圖每次都一樣。地圖裡的每一個 T 格一定剛好有一筆——那些格子走不過去，空著會像撞到隱形的牆。
//   表沒寫到的 T 格（之後改地圖多出來的）一律當矮灌木叢。外圍（inMap false）只畫東西兩側和北邊的兩個角，北邊中間不畫。

/** 地圖裡：第幾列 → 一欄一個字。t 高樹、l 矮灌木、f 蕨叢、. 不是樹格。 */
const INSIDE = {
    // 第 0 列：高樹 c = 0,1,3,6,7,12,15,16,20,22,23,26,27；第 1 列：c = 0,1,6,11,27（試畫時看過的那一張）
    0: 'ttltlfttlflltlfttlfltlttfltt',
    1: 'ttl..ltlflft...............t'
};
/** 最西（c=0）、最東（c=27）兩欄，從 r=2 開始往南：不連續超過兩棵高樹。r=8 東邊是路口。
 *  2026-12-31（N3）：可以點的蕨類 (0,6)、筆筒樹 (0,9)、台灣欒樹 (27,9) 前面（南邊）那一格改成矮灌木，不然從鏡頭看過去整棵被高樹擋住。
 *  這三格和 (0,4)、(2,1) 平常畫的是牠們自己的模型（naturerules.js），這裡寫的只有 ?nonature 才畫。 */
const WEST = 'lttftlttlf', EAST = 'tltftt.tlt';

const KIND = { t: 'tall', l: 'low', f: 'fern' };
/** 外圍畫到第幾圈（格）。 */
const RING = 2;

function insideKind(c, r, cols) {
    let ch = '';
    if (INSIDE[r]) ch = INSIDE[r].charAt(c);
    else if (c === 0) ch = WEST.charAt(r - 2);
    else if (c === cols - 1) ch = EAST.charAt(r - 2);
    return KIND[ch] || 'low';
}

export function treePlan(def) {
    const rows = def.rows, cols = rows[0].length, n = rows.length, out = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < cols; c++) {
        if (rows[r].charAt(c) === 'T') out.push({ c, r, kind: insideKind(c, r, cols), inMap: true });
    }
    // 東西外側：離地圖第一圈隔 2 列一棵、第二圈隔 3 列一棵；那一列最靠邊的那一格是樹才畫（路口、沙灘、海不畫）
    for (let ring = 1; ring <= RING; ring++) for (let r = -RING; r < n; r++) {
        if (r >= 0 && (r + RING) % (ring + 1) !== ring - 1) continue;        // 北邊的兩個角（r < 0）兩圈都畫滿
        const line = rows[Math.max(0, r)];
        if (line.charAt(0) === 'T') out.push({ c: -ring, r, kind: 'tall', inMap: false });
        if (line.charAt(cols - 1) === 'T') out.push({ c: cols - 1 + ring, r, kind: 'tall', inMap: false });
    }
    return out;
}
