// 營地 3D 的「手指點到哪」數學（純函式，不 import 任何東西；Node 可以直接測）。
// 座標：一格＝1 單位，x 往右、z 往鏡頭這邊（列往下）、y 往上。
// 地面是被「滾筒」彎過的（camp3d/bend.js）：平的 (x, 0, z) 彎過之後落在半徑 R 的圓柱面上，軸在 y=-R、z=logZ。

/** 跟 bend.js 的 bendPoint 同一條公式（平的世界座標 → 彎過之後），不依賴 three，給測試和別人用。 */
export function bendFlat(x, y, z, logZ, logR, logMax) {
    const lim = logMax === undefined ? Infinity : logMax;
    const a = Math.max(-lim, Math.min(lim, (z - logZ) / logR)), rad = y + logR;
    return { x, y: rad * Math.cos(a) - logR, z: logZ + rad * Math.sin(a) };
}

/** 一條射線打到彎過的地面，回平的世界座標 { x, z }；沒打到、或打到的地方超出 ±logMax 那一段回 null。
 *  origin、dir 都是 { x, y, z }（dir 不用先正規化）。 */
export function groundFromRay(origin, dir, logZ, logR, logMax) {
    // 圓柱面：(y+R)² + (z-logZ)² = R²；射線 o + t·d 代進去解一元二次（x 不影響）。
    const oy = origin.y + logR, oz = origin.z - logZ;
    const a = dir.y * dir.y + dir.z * dir.z;
    if (a < 1e-12) return null;                               // 射線跟軸平行，打不到
    const b = 2 * (oy * dir.y + oz * dir.z), c = oy * oy + oz * oz - logR * logR;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const s = Math.sqrt(disc), t1 = (-b - s) / (2 * a), t2 = (-b + s) / (2 * a);
    for (const t of t1 <= t2 ? [t1, t2] : [t2, t1]) {         // 先試近的那個正解
        if (!(t > 0)) continue;
        const ang = Math.atan2(oz + t * dir.z, oy + t * dir.y);
        if (Math.abs(ang) > logMax) continue;                 // 在彎的範圍外（後面那一面也會在這裡被擋掉）
        return { x: origin.x + t * dir.x, z: logZ + ang * logR };
    }
    return null;
}

/** 營地小屋與種花 S8：跟 groundFromRay 一樣，但打的是離地 h 高的那一層（花圃的土面）。彎過之後高 h 的點在半徑 R+h 的同一個角度上，
 *  所以把射線往下移 h、半徑加 h 解同一條式子，再把角度換回平的 z。h ≤ 0 就是 groundFromRay。 */
export function groundFromRayAt(origin, dir, h, logZ, logR, logMax) {
    if (!(h > 0)) return groundFromRay(origin, dir, logZ, logR, logMax);
    const hit = groundFromRay({ x: origin.x, y: origin.y - h, z: origin.z }, dir, logZ, logR + h, logMax);
    return hit ? { x: hit.x, z: logZ + (hit.z - logZ) * logR / (logR + h) } : null;
}

/** 螢幕上的點 (px, py) 落在哪些框裡，挑最前面的那個。boxes: [{ id, x0, y0, x1, y1, depth }]；
 *  depth 越大越前面（跟 2D 的「腳底 y 越大越前面」同一個意思）；一樣大取陣列裡比較後面的。沒有回 null。 */
export function pickBoxes(boxes, px, py) {
    let best = null;
    for (const b of boxes) {
        if (px < b.x0 || px > b.x1 || py < b.y0 || py > b.y1) continue;
        if (!best || (b.depth || 0) >= (best.depth || 0)) best = b;
    }
    return best ? best.id : null;
}

/** 把地上的目標點夾在地圖裡（離邊緣至少 margin 格；地圖比兩倍 margin 小就取中間）。map 要有 cols、rows。
 *  回傳的是連續座標，範圍是 [margin, cols - margin]、[margin, rows - margin]（上界是 cols／rows 不是 cols-1），不要直接當格子索引用。 */
export function clampTarget(x, z, map, margin = 0) {
    const fit = (v, size) => {
        const lo = margin, hi = size - margin;
        return lo > hi ? size / 2 : Math.max(lo, Math.min(hi, v));
    };
    return { x: fit(x, map.cols), z: fit(z, map.rows) };
}
