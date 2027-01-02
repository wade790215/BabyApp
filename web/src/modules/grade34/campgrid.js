// 格子營地的規則（純函式，不碰畫面；Node 可以直接測）。規格 docs/specs/2026-12-24-格子營地.md 第 2 節。
// 座標：格子 (c, r)，c 往右、r 往下；隊員的位置是「格子單位」的小數 { x, y }（格子 (c, r) 的中心是 c+0.5, r+0.5）。
// occ＝現在地上佔著格子的東西：{ 'c,r': id }。id 開頭是 '@' 的是出現了的固定物（瓶子、訪客），其他是擺設。
import { TILE, LEGEND } from './campmap.js';

export const GROUND_MAX = 80;          // 地上最多幾件擺設
export const FOOT = { x: 0.26, y: 0.16 };   // 隊員腳底的半寬、半高（格子單位）
const key = (c, r) => c + ',' + r;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** 0～1 的決定性亂數（地面的雜點、樹的樣子都用它；同一格每次一樣）。 */
export function hash2(c, r, salt = 0) {
    let h = (c * 374761393 + r * 668265263 + salt * 2147483647) | 0;
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
}

export function parseMap(def) {
    const rows = def.rows.length, cols = def.rows[0].length;
    const map = { cols, rows, tile: TILE, w: cols * TILE.w, h: rows * TILE.h, ground: [], flowers: {}, props: [], places: def.places, yard: def.yard, home: { c: def.home[0], r: def.home[1] }, solid: {}, noPlace: {}, reserved: {}, placeAt: {}, optional: {}, beds: {} };
    for (let r = 0; r < rows; r++) {
        const line = def.rows[r], out = [];
        if (line.length !== cols) throw new Error('地圖第 ' + r + ' 列長度不對');
        for (let c = 0; c < cols; c++) {
            const g = LEGEND[line[c]];
            if (!g) throw new Error('地圖第 ' + r + ' 列有不認得的字「' + line[c] + '」');
            out.push(g.ground);
            if (g.flowers) map.flowers[key(c, r)] = 1;
            if (g.walk === false) map.solid[key(c, r)] = 1;
            if (g.place === false) map.noPlace[key(c, r)] = 1;
            if (g.prop) map.props.push({ kind: g.prop, c, r, variant: Math.floor(hash2(c, r, 7) * 3) });
        }
        map.ground.push(out);
    }
    for (const id of Object.keys(def.places)) {
        const p = def.places[id], cl = p.cells;
        for (let r = cl[1]; r < cl[1] + cl[3]; r++) for (let c = cl[0]; c < cl[0] + cl[2]; c++) {
            map.noPlace[key(c, r)] = 1;
            map.placeAt[key(c, r)] = id;
            if (p.optional) map.optional[key(c, r)] = id; else map.solid[key(c, r)] = 1;
            if (p.bed) map.beds[key(c, r)] = id;
        }
        map.reserved[key(p.stand[0], p.stand[1])] = 1;
    }
    // 可以走、但不能擺的格子（2026-12-27：小屋後牆那一排）：[左上 c, 左上 r, 寬, 高]
    for (const cl of def.noPlace || []) for (let r = cl[1]; r < cl[1] + cl[3]; r++) for (let c = cl[0]; c < cl[0] + cl[2]; c++) map.noPlace[key(c, r)] = 1;
    map.reserved[key(map.home.c, map.home.r)] = 1;
    return map;
}

/** 給會動的小東西（蝴蝶、落葉）用的地圖：花圃（places 裡 bed: true 的）從 solid 拿掉，蝴蝶才飛得過去、停得到花上；
 *  花圃的格子照樣列在 beds（{ 'c,r': 哪一塊 }），落葉看它避開。不改原本的地圖，回一份淺拷貝（solid 是新的物件）。2026-12-27 */
export function softBeds(map) {
    const solid = Object.assign({}, map.solid);
    for (const k of Object.keys(map.beds || {})) delete solid[k];
    return Object.assign({}, map, { solid, beds: Object.assign({}, map.beds) });
}

export const inMap = (map, c, r) => c >= 0 && r >= 0 && c < map.cols && r < map.rows;
export const inYard = (map, c, r) => c >= map.yard.c && r >= map.yard.r && c < map.yard.c + map.yard.cols && r < map.yard.r + map.yard.rows;
/** 這一格擋不擋路。opts.soft＝擺設不算（只算地形和固定物）。 */
export function isBlocked(map, c, r, occ, opts) {
    if (!inMap(map, c, r) || map.solid[key(c, r)]) return true;
    const who = occ && occ[key(c, r)];
    if (!who) return false;
    return who[0] === '@' || !(opts && opts.soft);
}
/** 這一格本來能不能擺（不看現在有沒有東西）。 */
export const placeable = (map, c, r) => inYard(map, c, r) && !map.noPlace[key(c, r)] && !map.solid[key(c, r)] && !map.reserved[key(c, r)];
export const canPlace = (map, c, r, occ) => placeable(map, c, r) && !(occ && occ[key(c, r)]);

/** 存檔的 (u, v)（yard 裡的比例；v=0 是最前面＝畫面下面）↔ 格子。新版只寫格子中心。 */
export function cellOfSpot(map, u, v) {
    const y = map.yard;
    return { c: y.c + clamp(Math.floor((Number(u) || 0) * y.cols), 0, y.cols - 1), r: y.r + clamp(Math.floor((1 - (Number(v) || 0)) * y.rows), 0, y.rows - 1) };
}
export function spotOfCell(map, c, r) {
    const y = map.yard, round = n => Math.round(n * 1000) / 1000;
    return { u: round((c - y.c + 0.5) / y.cols), v: round(1 - (r - y.r + 0.5) / y.rows) };
}

/** 從 (c, r) 往外一圈一圈找「能擺、沒被拿走」的格：先比第幾圈，同一圈比距離、再比 r、再比 c。一定是同一個答案；真的沒有回 null。 */
export function nearestFree(map, c, r, taken, ok) {
    const fits = ok || ((cc, rr) => placeable(map, cc, rr) && !(taken && taken[key(cc, rr)]));
    const max = Math.max(map.cols, map.rows);
    for (let k = 0; k <= max; k++) {
        let best = null;
        for (let dr = -k; dr <= k; dr++) for (let dc = -k; dc <= k; dc++) {
            if (Math.max(Math.abs(dc), Math.abs(dr)) !== k) continue;
            const cc = c + dc, rr = r + dr;
            if (!inMap(map, cc, rr) || !fits(cc, rr)) continue;
            const d = dc * dc + dr * dr;
            if (!best || d < best.d || (d === best.d && (rr < best.r || (rr === best.r && cc < best.c)))) best = { c: cc, r: rr, d };
        }
        if (best) return { c: best.c, r: best.r };
    }
    return null;
}

/** 地上每件擺設實際站哪一格。entries: [{ id, u, v, at }]。比較晚擺的先拿它要的格；那一格不能擺或被拿走了就挪到最近的空格。
 *  時間一樣時，entry.auto（程式自動送的基本擺設、人沒動過）排在後面：讓位的是自動送的那一件，不會把人擺好的東西擠走。
 *  只看輸入、跟順序無關，所以兩台合併完各自算出來一樣。結果只拿來顯示，不寫回存檔。 */
export function resolveItems(map, entries) {
    const list = entries.slice().sort((a, b) => (b.at || 0) - (a.at || 0) || (a.auto ? 1 : 0) - (b.auto ? 1 : 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const taken = {}, cells = {}, moved = [];
    for (const e of list) {
        const want = cellOfSpot(map, e.u, e.v);
        let cell = placeable(map, want.c, want.r) && !taken[key(want.c, want.r)] ? want : null;
        if (!cell) { cell = nearestFree(map, want.c, want.r, taken); moved.push(e.id); }
        if (!cell) continue;
        taken[key(cell.c, cell.r)] = e.id;
        cells[e.id] = cell;
    }
    return { cells, moved, taken };
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** 在 (c, r) 放一件之後，home 和每個固定物站的那一格還連不連得在一起。 */
export function keepsReach(map, occ, c, r) {
    const blocked = (cc, rr) => (cc === c && rr === r) || isBlocked(map, cc, rr, occ);
    const seen = {}, queue = [[map.home.c, map.home.r]];
    if (blocked(map.home.c, map.home.r)) return false;
    seen[key(map.home.c, map.home.r)] = 1;
    while (queue.length) {
        const cur = queue.pop();
        for (let i = 0; i < 4; i++) {
            const cc = cur[0] + DIRS[i][0], rr = cur[1] + DIRS[i][1];
            if (seen[key(cc, rr)] || blocked(cc, rr)) continue;
            seen[key(cc, rr)] = 1;
            queue.push([cc, rr]);
        }
    }
    for (const id of Object.keys(map.places)) { const s = map.places[id].stand; if (!seen[key(s[0], s[1])]) return false; }
    return true;
}
/** 為什麼這一格不能放（能放回 ''）：'full' 有東西、'ground' 水或樹或固定的地方、'path' 會把路擋住、'out' 在外面。 */
export function whyNot(map, occ, c, r) {
    if (!inMap(map, c, r) || !inYard(map, c, r)) return 'out';
    if (!placeable(map, c, r)) return 'ground';
    if (occ && occ[key(c, r)]) return 'full';
    if (!keepsReach(map, occ, c, r)) return 'path';
    return '';
}

/** 基本擺設（新存檔送的）放哪一格：先試想放的那一格（want＝[c, r]），被佔了、放了會把路堵住就找離它最近的、放得下的一格；整張地圖都沒有回 null。
 *  occ＝現在佔著的格子（{ 'c,r': id }，含這次已經放的）。 */
export function starterCell(map, occ, want) {
    const fits = (c, r) => placeable(map, c, r) && !occ[key(c, r)] && keepsReach(map, occ, c, r);
    return fits(want[0], want[1]) ? { c: want[0], r: want[1] } : nearestFree(map, want[0], want[1], null, fits);
}

/** A*：八個方向、不切角。from 是小數位置、goal 是格子。回一串格子中心 [{ x, y }]（不含起點）；到不了回 null。
 *  opts.soft＝擺設那幾格可以走、只是很貴（被擺設圍住的時候用）。 */
export function findPath(map, occ, from, goal, opts) {
    const soft = !!(opts && opts.soft);
    const sc = clamp(Math.floor(from.x), 0, map.cols - 1), sr = clamp(Math.floor(from.y), 0, map.rows - 1);
    const hard = (c, r) => isBlocked(map, c, r, occ, { soft: true });
    const cost = (c, r) => (occ && occ[key(c, r)] ? 8 : 1);
    const pass = (c, r) => (c === sc && r === sr) || (soft ? !hard(c, r) : !isBlocked(map, c, r, occ));
    if (!inMap(map, goal.c, goal.r) || !pass(goal.c, goal.r)) return null;
    if (sc === goal.c && sr === goal.r) return [{ x: goal.c + 0.5, y: goal.r + 0.5 }];
    const h = (c, r) => { const dx = Math.abs(c - goal.c), dy = Math.abs(r - goal.r); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const open = [{ c: sc, r: sr, g: 0, f: h(sc, sr) }], best = {}, came = {};
    best[key(sc, sr)] = 0;
    while (open.length) {
        let bi = 0;
        for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
        const cur = open.splice(bi, 1)[0];
        if (cur.c === goal.c && cur.r === goal.r) {
            const path = [];
            let k = key(cur.c, cur.r);
            while (k !== key(sc, sr)) { const p = k.split(','); path.unshift({ x: +p[0] + 0.5, y: +p[1] + 0.5 }); k = came[k]; }
            return path;
        }
        if (cur.g > best[key(cur.c, cur.r)]) continue;
        for (let i = 0; i < 8; i++) {
            const c = cur.c + DIRS[i][0], r = cur.r + DIRS[i][1];
            if (!inMap(map, c, r) || !pass(c, r)) continue;
            if (i >= 4 && (!pass(cur.c + DIRS[i][0], cur.r) || !pass(cur.c, cur.r + DIRS[i][1]))) continue;
            const g = cur.g + (i >= 4 ? 1.414 : 1) * (soft ? cost(c, r) : 1);
            if (best[key(c, r)] !== undefined && best[key(c, r)] <= g) continue;
            best[key(c, r)] = g;
            came[key(c, r)] = key(cur.c, cur.r);
            open.push({ c, r, g, f: g + h(c, r) });
        }
    }
    return null;
}
/** 腳底的小框有沒有碰到擋路的格。 */
export function footBlocked(map, occ, x, y, opts) {
    const c0 = Math.floor(x - FOOT.x), c1 = Math.floor(x + FOOT.x), r0 = Math.floor(y - FOOT.y), r1 = Math.floor(y + FOOT.y);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (isBlocked(map, c, r, occ, opts)) return true;
    return false;
}
/** 把路拉直：從現在的點跳到最遠一個「直直走過去不會撞到」的點。 */
export function smoothPath(map, occ, from, path, opts) {
    const clear = (a, b) => {
        const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.2);
        for (let i = 1; i <= n; i++) { const t = i / n; if (footBlocked(map, occ, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, opts)) return false; }
        return true;
    };
    const out = [];
    let cur = from, i = 0;
    while (i < path.length) {
        let j = path.length - 1;
        while (j > i && !clear(cur, path[j])) j--;
        out.push(path[j]);
        cur = path[j];
        i = j + 1;
    }
    return out;
}
/** 離 (c, r) 最近、能站的一格（點到水或樹的時候走到旁邊）。 */
export const nearestWalk = (map, occ, c, r) => nearestFree(map, c, r, null, (cc, rr) => !isBlocked(map, cc, rr, occ));
/** 要跟某一格的東西互動，站哪：上下左右四格裡能站、路最短的（一樣長先下面、再左右、再上面）。回 { c, r, path } 或 null。 */
export function standFor(map, occ, cell, from) {
    let best = null;
    for (const d of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        const c = cell.c + d[0], r = cell.r + d[1];
        if (isBlocked(map, c, r, occ)) continue;
        const path = findPath(map, occ, from, { c, r }) || findPath(map, occ, from, { c, r }, { soft: true });
        if (path && (!best || path.length < best.path.length)) best = { c, r, path };
    }
    return best;
}
/** 搖桿：先試 x、再試 y，碰到擋路的那一軸不動（會沿著牆滑）。腳下本來就壓著擺設的話先不算擺設，走出來再算。 */
export function slide(map, occ, pos, dx, dy) {
    const opts = footBlocked(map, occ, pos.x, pos.y) ? { soft: true } : null;
    let x = pos.x, y = pos.y;
    if (dx && !footBlocked(map, occ, x + dx, y, opts)) x += dx;
    if (dy && !footBlocked(map, occ, x, y + dy, opts)) y += dy;
    return { x, y };
}
/** 面向哪：橫的比直的大 1.2 倍才算左右，反過來才算上下，差不多就照舊（免得一直抖）。vx、vy 是畫面上的速度（y 往下）。 */
export function facingOf(vx, vy, prev) {
    const ax = Math.abs(vx), ay = Math.abs(vy);
    if (ax < 1e-6 && ay < 1e-6) return prev || 'down';
    if (ax > ay * 1.2) return vx < 0 ? 'left' : 'right';
    if (ay > ax * 1.2) return vy < 0 ? 'up' : 'down';
    return prev || (ax >= ay ? (vx < 0 ? 'left' : 'right') : (vy < 0 ? 'up' : 'down'));
}
/** 鏡頭中心夾在地圖裡；地圖比畫面小的那一軸就置中。 */
export function clampCamera(cx, cy, viewW, viewH, mapW, mapH) {
    return {
        x: mapW <= viewW ? mapW / 2 : clamp(cx, viewW / 2, mapW - viewW / 2),
        y: mapH <= viewH ? mapH / 2 : clamp(cy, viewH / 2, mapH - viewH / 2)
    };
}
/** 看得到的地面塊（多留 margin 單位）。chunk＝一塊幾格 { cols, rows }。 */
export function chunksInView(cam, view, chunk, map, margin = 120) {
    const cw = chunk.cols * map.tile.w, ch = chunk.rows * map.tile.h, out = [];
    const i0 = Math.max(0, Math.floor((cam.x - view.w / 2 - margin) / cw)), i1 = Math.min(Math.ceil(map.cols / chunk.cols) - 1, Math.floor((cam.x + view.w / 2 + margin) / cw));
    const j0 = Math.max(0, Math.floor((cam.y - view.h / 2 - margin) / ch)), j1 = Math.min(Math.ceil(map.rows / chunk.rows) - 1, Math.floor((cam.y + view.h / 2 + margin) / ch));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push({ i, j });
    return out;
}
/** 腳底在畫面上的 y（單位，越大越前面）。 */
export const cellFootY = (map, r, at = 0.72) => (r + at) * map.tile.h;
