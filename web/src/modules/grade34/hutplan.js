// 營地小屋（2026-12-27，規格 docs/specs/2026-12-27-營地小屋與種花.md 第 2.2、2.4 節）：室內的格子、舊擺設被新地圖擋住時搬去哪。
// 純函式，只 import campgrid.js（不碰畫面、不碰存檔；Node 可以直接測）。寫存檔、說話是畫面做的。
// 小屋在戶外地圖上是 campmap.js 的 places.hut（cells [16,2,6,6]、stand [18,8]）：那 36 格在戶外地圖上一律是 solid、不能擺，
// 所以室內、戶外兩份格子不會打架；室內的擺設存在 world.camp 的 { bag: 1, in: 'hut', u, v, at }（u、v 是 HUT_YARD 裡的比例）。
import { placeable, cellOfSpot, spotOfCell, nearestFree, isBlocked, inMap, GROUND_MAX } from './campgrid.js';

const key = (c, r) => c + ',' + r;

/** 小屋：佔的格子（跟 campmap.js 的 places.hut 一樣，測試會對）、室內的門格、門外站的那一格。 */
export const HUT = { id: 'hut', cells: [16, 2, 6, 6], door: [18, 7], out: [18, 8] };
/** 室內那一塊（u、v 的比例照這塊算，跟戶外的 yard 一樣的意思）。定了就不要改，改了室內的擺設會跑掉。 */
export const HUT_YARD = { c: 16, r: 2, cols: 6, rows: 6 };
/** 室內最多擺幾件（留路給隊員走；規格第 5 節，使用者 2026-12-27 同意照預設）。S1 只有這個數字，S4 佈置時才用到。 */
export const INDOOR_MAX = 24;

/** 室內的牆和地板（S5，規格 2.6）：id 存進 world.hut（定了就不要改），name 是面板上給大人看的字。第一個是預設。花色怎麼畫在 hut3d.js 的 drawStyle。
 *  第五款地板 rug（地毯）規格寫「要使用者決定」，先照預設放。 */
export const HUT_WALLS = [
    { id: 'plain', name: '素色' }, { id: 'stripe', name: '直條' }, { id: 'dot', name: '圓點' }, { id: 'check', name: '格子' }, { id: 'leaf', name: '葉子' }
];
export const HUT_FLOORS = [
    { id: 'wood', name: '木頭' }, { id: 'tile', name: '方磚' }, { id: 'mat', name: '草蓆' }, { id: 'stone', name: '石板' }, { id: 'rug', name: '地毯' }
];
/** 存檔的 { wall, floor }（Save.hutStyle()）→ 一定認得的 id：空字串、不認得的換成預設（只是畫成預設，不寫回存檔）。 */
export function hutStyleOf(s) {
    const pick = (list, id) => (list.some(x => x.id === id) ? id : list[0].id);
    return { wall: pick(HUT_WALLS, s && s.wall), floor: pick(HUT_FLOORS, s && s.floor) };
}

/**
 * 室內佈置（S4）：(c, r) 能不能放一件，回 '' 或原因（跟 campgrid.whyNot 同一組字：'out'、'ground'、'full'、'path'）。
 *   hm   makeHutMap 給的室內地圖；occ { 'c,r': id } 室內現在佔著的格子（不含要搬的那一件自己）
 * 'path'＝放下去之後，從門格（只走上下左右）走不到某一格空的室內格子（規格 S4：不能擋住門到每一格的路）。
 *   擺設被別的擺設圍住（旁邊沒有空格）不算擋路：空格都走得到，隊員就不會被關在哪裡；點它時走不到旁邊就原地做（tellItem 本來就這樣）。
 *   室內最多 INDOOR_MAX 件（留路給隊員走）是另外算的。
 * 戶外的 keepsReach 在室內地圖上只看得到門格（室內沒有站位），所以室內的路另外在這裡算。
 */
export function indoorWhy(hm, occ, c, r) {
    const y = hm.yard;
    if (!inMap(hm, c, r) || c < y.c || r < y.r || c >= y.c + y.cols || r >= y.r + y.rows) return 'out';
    if (!placeable(hm, c, r)) return 'ground';
    if (occ && occ[key(c, r)]) return 'full';
    const taken = Object.assign({}, occ || {});
    taken[key(c, r)] = '?';
    const seen = reachFrom(hm, taken);
    for (let rr = y.r; rr < y.r + y.rows; rr++) for (let cc = y.c; cc < y.c + y.cols; cc++) {
        if (!hm.solid[key(cc, rr)] && !taken[key(cc, rr)] && !seen[key(cc, rr)]) return 'path';
    }
    return '';
}
/** 室內從 (c, r) 往外找最近一格 indoorWhy 是 '' 的格子（背包拿出來、從屋外拖進來用）；沒有回 null。 */
export function indoorFree(hm, occ, c, r) {
    return nearestFree(hm, c, r, null, (cc, rr) => indoorWhy(hm, occ, cc, rr) === '');
}

/**
 * 室內用的地圖：跟戶外同尺寸，只有室內 36 格和門外那一格能走；yard 是 HUT_YARD、home 是門格（reserved，不能擺），沒有 places。
 * 能擺的格子＝室內 36 格扣掉門格＝35 格（門外那一格在 HUT_YARD 外面，本來就不能擺）。
 */
export function makeHutMap(map) {
    const solid = {}, y = HUT_YARD;
    const open = {};
    for (let r = y.r; r < y.r + y.rows; r++) for (let c = y.c; c < y.c + y.cols; c++) open[key(c, r)] = 1;
    open[key(HUT.out[0], HUT.out[1])] = 1;
    for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) if (!open[key(c, r)]) solid[key(c, r)] = 1;
    const reserved = {};
    reserved[key(HUT.door[0], HUT.door[1])] = 1;
    return {
        cols: map.cols, rows: map.rows, tile: map.tile, w: map.w, h: map.h, ground: map.ground,
        flowers: {}, props: [], places: {}, beds: {}, yard: { c: y.c, r: y.r, cols: y.cols, rows: y.rows },
        home: { c: HUT.door[0], r: HUT.door[1] }, solid, noPlace: {}, reserved, placeAt: {}, optional: {}, hut: true
    };
}

/**
 * 開營地時，存檔裡地上的擺設哪幾件要搬、搬去哪。回 [{ id, to: { u, v } | 'bag' }]，照 id 排好；沒有要搬的回 []。
 *   spots  { 發現的 id: 存檔的位置 }（Save.world().camp 那樣：{ u, v, at }、{ bag: 1, at }、{ bag: 1, in: 'hut', u, v, at }）
 *   occ    { 'c,r': id }  別的佔著格子的東西（出現了的瓶子、訪客，'@' 開頭）；地上留在原位的擺設這支自己算
 * 純函式：同樣的輸入一定給同樣的結果，跟 spots、occ 的鍵順序無關（每一步都是照排好的順序或照格子走）。
 *
 * 要搬的有三種：
 *   (1) 存的格子現在不能擺（小屋、花圃、後牆那一排、站位、本來就不能擺的舊位置）。
 *   (2) 跟別的擺設存在同一格（多台合併後會有）、或那一格被 occ 佔了：同一格留時間 at 最晚的那件（一樣就留 id 小的），其他的搬。
 *       （resolveItems 顯示時也是晚的留著；這裡寫回存檔，畫面上就不會有「顯示時挪開、沒檢查路」的那一件。）
 *   (3) 擺得好好的、可是把某個站位（或家）圍死了（S1 修正 2：舊地圖上合法的擺法，碰到新的站位會這樣）。
 *       作法：先把 (1)(2) 拿走，剩下留在原位的擺設算佔格。只要還有站位走不到，就照 places 的 id 順序挑第一個走不到的站位，
 *       從家出發做一次 0-1 BFS（空格成本 0、擺設成本 1、地形和 occ 不能過），找出「經過最少件擺設」的那條路，
 *       把路上那幾件拿起來——對這一個站位來說這是最少件數（任何讓它走得到的搬法都至少要搬開一條路上的擺設）。
 *       拿起來之後那個站位一定走得到，搬開只會讓別的格子更通，所以每個站位最多處理一次；places 有幾個就最多幾輪，不會無窮迴圈。
 *       幾個站位一起被圍時是一個一個貪心挑的，不保證全體最少；但放回去的時候 (3) 的那幾件先試原本那一格，
 *       後來發現不擋路了就留在原位、不算搬（所以多拿的通常會自己放回去；少數情況放不回去，會多搬一件）。最壞情況搬的件數＝每個走不到的站位各自的最少件數加起來，
 *       不會超過地上的件數。連地形加 occ 本身都走不到的站位（地圖壞了才會有）跳過、不為它搬東西，放的時候也不看它。
 * 放回去：(3) 的照 id 先放（先試原本那一格），再放 (1)(2) 的；每件照 starterCell 的規則找離原位最近、能擺、沒有人佔、
 * 放了不會把任何站位（或家）圍死的格子，前面放好的算進後面的佔格，所以搬完整體一定走得到、不疊格。找不到才收進背包。
 * 80 件的上限（GROUND_MAX）：搬家不會讓地上加小屋變多，所以只有存檔本來就超過 80 件（多台合併後）時，
 * 要搬的才照順序收進背包、收到 80 件為止；剛好 80 件照常搬到旁邊。
 * 搬完再跑一次一定回 []（每件都在能擺、不重複的格子上，路也都通）。
 */
export function planEvictions(map, spots, occ) {
    const ids = Object.keys(spots || {}).sort();
    const fixed = {};
    for (const k of Object.keys(occ || {}).sort()) fixed[k] = occ[k];
    const ground = [];
    let total = 0;
    for (const id of ids) {
        const s = spots[id];
        if (!s || typeof s !== 'object') continue;
        if (s.in === 'hut') { total++; continue; }
        if (s.bag) continue;
        total++;
        ground.push({ id, at: Number(s.at) || 0, cell: cellOfSpot(map, s.u, s.v) });
    }
    // 誰先拿格子：時間晚的先，一樣就 id 小的先（跟輸入的鍵順序無關）
    ground.sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const taken = Object.assign({}, fixed), cellOf = {}, misplaced = [];
    for (const g of ground) {
        const k = key(g.cell.c, g.cell.r);
        if (placeable(map, g.cell.c, g.cell.r) && !taken[k]) { taken[k] = g.id; cellOf[g.id] = g.cell; }
        else misplaced.push(g);
    }
    // (3) 被圍死的站位
    const targets = Object.keys(map.places || {}).sort().map(id => map.places[id].stand).concat([[map.home.c, map.home.r]]);
    const skip = {}, blockers = [];
    for (let guard = 0; guard <= targets.length; guard++) {
        const seen = reachFrom(map, taken);
        const lost = targets.find(s => !seen[key(s[0], s[1])] && !skip[key(s[0], s[1])]);
        if (!lost) break;
        const path = cheapestPath(map, taken, lost);
        if (!path) { skip[key(lost[0], lost[1])] = 1; continue; }
        for (const k of path) {
            const who = taken[k];
            if (!who || who.charAt(0) === '@') continue;
            delete taken[k];
            blockers.push(ground.find(g => g.id === who));
        }
    }
    const fits = (c, r) => placeable(map, c, r) && !taken[key(c, r)] && reachOk(map, taken, c, r, targets, skip);
    const byId = (a, b) => (a.id < b.id ? -1 : 1);
    const order = blockers.slice().sort(byId).concat(misplaced.slice().sort(byId));
    const out = [];
    for (const g of order) {
        let cell = null;
        if (total <= GROUND_MAX) cell = fits(g.cell.c, g.cell.r) ? g.cell : nearestFree(map, g.cell.c, g.cell.r, null, fits);
        if (!cell) { total--; out.push({ id: g.id, to: 'bag' }); continue; }
        taken[key(cell.c, cell.r)] = g.id;
        if (cell.c === g.cell.c && cell.r === g.cell.r) continue;     // (3) 的那一件放回原位：不算搬
        out.push({ id: g.id, to: spotOfCell(map, cell.c, cell.r) });
    }
    out.sort(byId);
    return out;
}

/**
 * 開營地、同步 refresh 時，存檔裡小屋裡的擺設哪幾件要搬、搬去哪（2026-12-28，跟 planEvictions 同一套想法，規則照 indoorWhy）。
 * 回 [{ id, to: { u, v } | 'bag' }]，照 id 排好；沒有要搬的回 []。u、v 是 HUT_YARD 裡的比例（寫回去用 Save.placeIndoor）。
 *   hm     makeHutMap 給的室內地圖
 *   spots  { 發現的 id: 存檔的位置 }（只看 { in: 'hut' } 的那幾件，其他的不管）
 * 純函式：跟 spots 的鍵順序無關（照時間、id 排好再做）。
 *
 * 要搬的：
 *   (1) 存的位置不對：在門格、u／v 不是 0～1 的數字（牆外）。
 *   (2) 跟別的擺設存在同一格：留時間 at 最晚的那件（一樣就留 id 小的），其他的搬。
 *   (3) 超過 INDOOR_MAX 件：照上面那個順序，排在 24 件以後的收進背包。
 *   (4) 擺得好好的、可是有空格從門格走不到（只走上下左右；像 (17,7)、(19,7)、(18,6) 三件把門圍住）：
 *       照格子順序（先 r 再 c）挑第一個走不到的空格，從門格做一次 0-1 BFS 找「經過最少件擺設」的路，把路上那幾件拿起來；
 *       那一格之後一定走得到，搬開只會更通，所以最多跑室內格數那麼多輪。（跟 planEvictions 一樣是一格一格貪心的，不保證全體最少。）
 * 放回去：(4) 的照 id 先放（先試原本那一格：後來不擋路了就留在原位、不算搬），再放 (1)(2) 的；每件找離原位最近、indoorWhy 是 '' 的格子
 * （能擺、沒人佔、放了之後每一格空的都還走得到），前面放好的算進後面的佔格。室內放滿 INDOOR_MAX 件、或找不到格子才收進背包。
 * 搬完再跑一次一定回 []：每件都在能擺、不重複的格子上，件數 ≤ INDOOR_MAX，每一格空的都從門格走得到。
 */
export function planIndoorEvictions(hm, spots) {
    const ids = Object.keys(spots || {}).sort();
    const ok01 = n => typeof n === 'number' && n >= 0 && n <= 1;
    const inside = [];
    for (const id of ids) {
        const s = spots[id];
        if (!s || typeof s !== 'object' || s.in !== 'hut') continue;
        inside.push({ id, at: Number(s.at) || 0, cell: cellOfSpot(hm, s.u, s.v), bad: !ok01(s.u) || !ok01(s.v) });
    }
    inside.sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const taken = {}, misplaced = [], out = [];
    let kept = 0;
    for (const g of inside) {
        const k = key(g.cell.c, g.cell.r);
        if (kept >= INDOOR_MAX) { out.push({ id: g.id, to: 'bag' }); continue; }       // (3)
        if (!g.bad && placeable(hm, g.cell.c, g.cell.r) && !taken[k]) { taken[k] = g.id; kept++; }
        else misplaced.push(g);
    }
    // (4) 走不到的空格
    const y = hm.yard, blockers = [];
    const lostCell = () => {
        const seen = reachFrom(hm, taken);
        for (let r = y.r; r < y.r + y.rows; r++) for (let c = y.c; c < y.c + y.cols; c++) {
            const k = key(c, r);
            if (!hm.solid[k] && !taken[k] && !seen[k]) return [c, r];
        }
        return null;
    };
    for (let guard = 0; guard <= y.cols * y.rows; guard++) {
        const lost = lostCell();
        if (!lost) break;
        const path = cheapestPath(hm, taken, lost);
        if (!path) break;       // 門格本身不能走（地圖壞了才會有）
        for (const k of path) {
            const who = taken[k];
            if (!who) continue;
            delete taken[k]; kept--;
            blockers.push(inside.find(g => g.id === who));
        }
    }
    const byId = (a, b) => (a.id < b.id ? -1 : 1);
    const order = blockers.slice().sort(byId).concat(misplaced.slice().sort(byId));
    const fits = (c, r) => indoorWhy(hm, taken, c, r) === '';
    for (const g of order) {
        let cell = null;
        if (kept < INDOOR_MAX) cell = fits(g.cell.c, g.cell.r) && !g.bad ? g.cell : nearestFree(hm, g.cell.c, g.cell.r, null, fits);
        if (!cell) { out.push({ id: g.id, to: 'bag' }); continue; }
        taken[key(cell.c, cell.r)] = g.id; kept++;
        if (!g.bad && cell.c === g.cell.c && cell.r === g.cell.r) continue;     // (4) 的那一件放回原位：不算搬
        out.push({ id: g.id, to: spotOfCell(hm, cell.c, cell.r) });
    }
    out.sort(byId);
    return out;
}

const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];       // 跟 campgrid.js 的 keepsReach 一樣只走上下左右
/** 從家走得到的格子 { 'c,r': 1 }（擺設、occ、地形都擋）。 */
function reachFrom(map, taken) {
    const seen = {}, h = map.home;
    if (isBlocked(map, h.c, h.r, taken)) return seen;
    const queue = [[h.c, h.r]];
    seen[key(h.c, h.r)] = 1;
    while (queue.length) {
        const cur = queue.pop();
        for (const d of DIR4) {
            const c = cur[0] + d[0], r = cur[1] + d[1];
            if (seen[key(c, r)] || isBlocked(map, c, r, taken)) continue;
            seen[key(c, r)] = 1;
            queue.push([c, r]);
        }
    }
    return seen;
}
/** 在 (c, r) 放一件之後，家和每個站位（skip 的不算）還是都連得在一起。 */
function reachOk(map, taken, c, r, targets, skip) {
    const k = key(c, r), had = taken[k];
    taken[k] = '?';
    const seen = reachFrom(map, taken);
    if (had === undefined) delete taken[k]; else taken[k] = had;
    return targets.every(s => seen[key(s[0], s[1])] || skip[key(s[0], s[1])]);
}
/** 從家到 goal 經過最少件擺設的路（0-1 BFS；擺設成本 1、空格 0；地形和 '@' 不能過）。回路上每一格的 'c,r'，走不到回 null。
 *  鄰格照 DIR4 的順序、成本一樣先到先贏，所以同樣的佔格一定回同一條路。 */
function cheapestPath(map, taken, goal) {
    const hard = (c, r) => { if (!inMap(map, c, r) || map.solid[key(c, r)]) return true; const w = taken[key(c, r)]; return !!w && w.charAt(0) === '@'; };
    const h = map.home, start = key(h.c, h.r);
    if (hard(h.c, h.r)) return null;
    const dist = {}, came = {}, deque = [[h.c, h.r]];
    dist[start] = taken[start] ? 1 : 0;
    let head = 0;
    const front = [];      // 成本 0 的邊放前面：用兩個陣列模擬雙端佇列
    while (front.length || head < deque.length) {
        const cur = front.length ? front.pop() : deque[head++];
        const ck = key(cur[0], cur[1]), cd = dist[ck];
        if (cur[2] !== undefined && cur[2] > cd) continue;
        for (const d of DIR4) {
            const c = cur[0] + d[0], r = cur[1] + d[1], k = key(c, r);
            if (hard(c, r)) continue;
            const w = taken[k] ? 1 : 0, nd = cd + w;
            if (dist[k] !== undefined && dist[k] <= nd) continue;
            dist[k] = nd; came[k] = ck;
            if (w) deque.push([c, r, nd]); else front.push([c, r, nd]);
        }
    }
    const gk = key(goal[0], goal[1]);
    if (dist[gk] === undefined) return null;
    const path = [];
    for (let k = gk; k !== undefined; k = came[k]) path.push(k);
    return path;
}
