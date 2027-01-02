// 營地地面上的位置怎麼算。純函式，不 import 任何東西，Node 可以直接測。
// 地面是一塊框，裡面用 (u, v) 兩個 0～1 的數：u 左到右，v=0 是最前面（畫面下面）、1 是最後面。越後面的東西畫得越小、排在越後面。
export const DEPTH_SHRINK = 0.28;
export const GROUND_MAX = 40;     // 地上最多幾件，再多的進背包

const clamp = n => (n < 0 ? 0 : n > 1 ? 1 : n);
export const clampSpot = (u, v) => ({ u: clamp(Number(u) || 0), v: clamp(Number(v) || 0) });
/** 在深度 v 的東西要縮成幾倍。 */
export const scaleAt = v => 1 - DEPTH_SHRINK * clamp(v);

/**
 * 找一個空位放新東西：placed 是地上已經有的 [{ u, v }]，gap 是兩件之間至少隔多遠（照 u 的單位；v 方向因為地面比較扁，算兩倍）。
 * 從 around（預設帳篷前面）往外一圈一圈找；真的找不到就放在 around 旁邊，照件數固定錯開（不是亂數）。
 */
export function freeSpot(placed, gap = 0.11, around = { u: 0.42, v: 0.45 }) {
    const far = (u, v) => placed.every(p => Math.hypot(p.u - u, (p.v - v) * 0.5) >= gap);
    let best = null, bestD = 1e9;
    for (let iv = 0; iv <= 10; iv++) {
        for (let iu = 0; iu <= 24; iu++) {
            const u = 0.04 + iu * 0.92 / 24, v = 0.05 + iv * 0.9 / 10;
            if (!far(u, v)) continue;
            const d = Math.hypot(u - around.u, (v - around.v) * 0.5);
            if (d < bestD) { bestD = d; best = { u, v }; }
        }
    }
    if (best) return { u: Math.round(best.u * 1000) / 1000, v: Math.round(best.v * 1000) / 1000 };
    const n = placed.length;
    return clampSpot(around.u + ((n * 7) % 11 - 5) * 0.03, around.v + ((n * 5) % 7 - 3) * 0.05);
}

/** 照深度排：遠的（v 大）在前面＝先畫。v 一樣照 id，順序才固定。 */
export function depthOrder(list) {
    return list.slice().sort((a, b) => b.v - a.v || (String(a.id) < String(b.id) ? -1 : 1));
}

/** 隊員要走到東西的哪一側（離她現在比較近的那一側），偏 side 那麼遠。 */
export function nearSide(hero, item, side = 0.075) {
    const dir = hero.u <= item.u ? -1 : 1;
    return clampSpot(item.u + dir * side, item.v);
}
