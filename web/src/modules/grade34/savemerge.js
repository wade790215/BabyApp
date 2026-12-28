// 兩份進度怎麼合在一起（兩台平板各玩各的之後同步、匯入別台匯出的進度）。純函式，不 import 任何東西，Node 可以直接測。
// 一份的樣子：{ v: 2, progress: { 遊戲: { 關卡: { stars, plays, at } } }, look: 造型或 null, lookAt: 造型什麼時候改的（毫秒）, world: 營地那一邊（見下面） }
// 規則：每一關星星取多的、玩的次數取多的（不是相加：同一份來回同步幾次不會越加越多）；造型用比較晚改的那一個。
// 合併不會讓任何一關的星星變少，所以哪一台先同步、同步幾次，結果都一樣。

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v, max) => { const n = Number(v) | 0; return n < 0 ? 0 : n > max ? max : n; };
const bigCount = (v, max) => { const n = Number(v); if (!isFinite(n)) return 0; const f = Math.floor(n); return f > 0 ? (f > max ? max : f) : 0; };      // count 用 |0（32 位元），超過 21 億會繞成亂數；花的計數用這支：不是有限數當 0、太大夾到 max

// ----- 第二版（2026-12-24）多的東西 -----
// progress 每一關多 at＝第一次過關的毫秒（0＝不知道，舊檔）；world 是營地那一邊的：
//   camp  { 發現的 id: { u, v, at } 擺在地上的哪裡 | { bag: 1, at } 收在背包 | { bag: 1, in: 'hut', u, v, at } 擺在小屋裡 }
//         （小屋那一種是 2026-12-27 加的，u、v 是 hutplan.js 的 HUT_YARD 裡的比例。故意帶 bag: 1：還沒有小屋的舊版程式 cleanSpot 會把它洗成
//          { bag: 1, at }，當成收在背包——不會丟、也不會擺到奇怪的地方；存檔版本照舊是 2，見下面 cleanBundle 的註解）
//   seen  [在圖鑑打開過的發現 id]（排好序）
//   days  { 'YYYY-MM-DD': { 哪一件事: 參數 } }  每天的事做過哪幾件；只留最新那天往回 31 天
//   queue { 名字: 排到第幾個 }  瓶中信讀到第幾封、盆栽長到第幾階
//   garden { seeds, plots, ext }  營地種的花和種子（2026-12-27，garden.js 管規則、這裡管清理和合併）；沒種過、沒拿過種子時整個欄位不存在
//   hut   { wall, floor, at }     小屋的壁紙和地板款式（2026-12-27）；沒換過時整個欄位不存在
//   （這兩個欄位「沒有就不寫」：舊存檔 clean 之後跟以前一模一樣，不會多出空殼）
// 每個欄位的合併都是：交換、結合、合幾次都一樣（規格 docs/specs/2026-12-24-探險隊營地與學習動機.md 2.9）。
const ID = /^[a-z0-9-]{1,32}$/, DAY = /^\d{4}-\d{2}-\d{2}$/, GDAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, KIND = /^[a-z0-9_]{1,24}$/;
const CAMP_MAX = 400, SEEN_MAX = 600, DAYS_KEEP = 31;
const stamp = v => { const n = Math.floor(Number(v) || 0); return n > 0 && n < 1e14 ? n : 0; };
const unit = v => { const n = Number(v); return !(n > 0) ? 0 : n > 1 ? 1 : Math.round(n * 1000) / 1000; };
const dayNumber = key => Math.round(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 86400000);
const emptyWorld = () => ({ camp: {}, seen: [], days: {}, queue: {} });

function cleanSpot(e) {
    if (!isObject(e)) return null;
    if (e.bag && e.in === 'hut') return { bag: 1, in: 'hut', u: unit(e.u), v: unit(e.v), at: stamp(e.at) };      // 小屋裡（認不得的 in 照舊當背包）
    return e.bag ? { bag: 1, at: stamp(e.at) } : { u: unit(e.u), v: unit(e.v), at: stamp(e.at) };
}
/** 一個存檔位置在哪：'ground' 地上、'bag' 背包、'hut' 小屋裡、null 還沒放過。只有 'bag' 算在背包裡（背包面板、拿出來都看這個）。 */
export function spotWhere(e) {
    if (!isObject(e)) return null;
    if (e.bag) return e.in === 'hut' ? 'hut' : 'bag';
    return 'ground';
}
function pruneDays(days) {
    const keys = Object.keys(days).sort();
    if (!keys.length) return days;
    const newest = dayNumber(keys[keys.length - 1]), out = {};
    for (const k of keys) if (newest - dayNumber(k) <= DAYS_KEEP) out[k] = days[k];
    return out;
}
// ----- 花和小屋款式（2026-12-27） -----
// 花：world.garden = { seeds: { 裝置id: { got, n, day, today, prev } }, plots: { A3: { k, at, g, c? } | { at, x: 1 } }, ext: {} }（意思看 garden.js 開頭）。
// 合併規則（每一條都是交換、結合、合幾次都一樣）：
//   seeds  每台裝置各一份，只有那台自己寫自己那一份。got（收到幾顆）只增不減，取大的；n 是那台寫自己這一份的序號，
//          (n, day, today, prev) 是一組：n 大的整組贏（不看日期，所以曾經帶過未來日期的舊紀錄蓋不回去）；n 一樣（正常是同一份）就依 day、today、prev 的 JSON 字串比，結果跟順序無關。
//          舊的開發存檔帶 used／back：忽略（不轉換）。
//   plots  每一格比 (at, 墓碑, g, k, c)，大的整筆贏：at 晚的贏（拔掉的墓碑比種下去的晚就贏，所以拔掉的不會復活）；at 一樣是同一株，g 取大的；
//          墓碑跟種下去的 at 剛好一樣時墓碑贏；再一樣才比種類、顏色，結果跟順序無關。
//   ext    整包原樣留著，ext.at 晚的贏，一樣時比 JSON 字串。
// 已知的取捨：兩台裝置離線時各過一關，合起來只長一階（g 取大的）；兩台各在同一格種一朵，只留晚的那一朵，另一朵的種子自動回到袋子
// （袋子＝Σ got － 活著的花，不記「用掉」）。
// 大小的上限：裝置最多 DEVICES 台（超過的照 day 晚、計數多、id 小的順序留著；超過上限之後「合併的結合律」不保證，平常不會到）、
// plots 只認 A0..C9、ext 的 JSON ≤ 4KB（超過就整包丟掉）、字串、數字都有上限。
const SLOT = /^[A-C][0-9]$/, DEVID = /^[a-z0-9]{4,16}$/, STYLE = /^[a-z0-9_-]{1,24}$/, COLOR = /^[#a-zA-Z0-9_-]{1,16}$/;
export const GARDEN_LIMITS = { devices: 32, ext: 4096, gMax: 2, seedMax: 99999, nMax: 1000000000, todayMax: 99, prev: 6, slot: SLOT };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** 花的日期：樣子對（GDAY）而且是真的日曆日（2/30、4/31、平年 2/29、西元 100 年以前都不收）。garden.js 的 dayNo 另寫一份，測試對過。
 *  合併不看「今天」：離今天很遠的日期照樣留著，只在 garden.js 判斷每日上限時不採計（合併的結果才不會因為哪天合而不一樣）。 */
const realDay = s => {
    if (typeof s !== 'string' || !GDAY.test(s)) return false;
    const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10), t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};
export const gardenDayOk = realDay;      // 給測試對 garden.js 用
function canon(v, depth) {            // ext 用：只留 JSON 看得懂的東西，key 排好序，深度、個數、字串長度都有上限（結果就是 JSON 的樣子，再洗一次不會變）
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v === 'string') return v.slice(0, 256);
    if (depth >= 6) return null;
    if (Array.isArray(v)) return v.slice(0, 64).map(x => canon(x, depth + 1));
    if (isObject(v)) {
        const out = {};
        for (const k of Object.keys(v).sort().slice(0, 64)) if (k !== '__proto__') out[k] = canon(v[k], depth + 1);
        return out;
    }
    return null;
}
function cleanExt(raw) {
    if (!isObject(raw)) return {};
    const out = canon(raw, 0);
    return JSON.stringify(out).length > GARDEN_LIMITS.ext ? {} : out;
}
const extAt = e => (typeof e.at === 'number' ? stamp(e.at) : 0);
const laterExt = (a, b) => {
    const x = extAt(a), y = extAt(b);
    if (x !== y) return x > y ? a : b;
    return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
};
function cleanPrev(raw, day) {          // [['YYYY-MM-DD', 包數], …]：日期要是存在的日期、包數 >0、不跟目前這天重複、同一天只留包數大的、照日期排（最舊在前面）、最多留最後 prev 筆（結果跟輸入順序無關）
    if (!Array.isArray(raw)) return [];
    const best = {};
    for (const p of raw) {
        if (!Array.isArray(p) || !realDay(p[0]) || p[0] === day) continue;
        const c = bigCount(p[1], GARDEN_LIMITS.todayMax);
        if (c > 0 && (!has(best, p[0]) || best[p[0]] < c)) best[p[0]] = c;
    }
    const out = Object.keys(best).sort().map(d => [d, best[d]]);
    return out.length > GARDEN_LIMITS.prev ? out.slice(out.length - GARDEN_LIMITS.prev) : out;
}
function cleanSeeds(raw) {
    const out = {};
    if (!isObject(raw)) return out;
    let list = [];
    for (const dev of Object.keys(raw)) {
        const e = raw[dev];
        if (!DEVID.test(dev) || !isObject(e)) continue;
        const day = realDay(e.day) ? e.day : '';
        const one = { got: bigCount(e.got, GARDEN_LIMITS.seedMax), n: bigCount(e.n, GARDEN_LIMITS.nMax), day, today: day ? bigCount(e.today, GARDEN_LIMITS.todayMax) : 0, prev: cleanPrev(e.prev, day) };
        if (one.got || one.n || one.today || one.prev.length) list.push({ dev, one });
    }
    if (list.length > GARDEN_LIMITS.devices) {        // 留 day 晚的、got 多的、id 小的（跟輸入的順序無關）
        list.sort((p, q) => (p.one.day !== q.one.day ? (p.one.day > q.one.day ? -1 : 1) : p.one.got !== q.one.got ? q.one.got - p.one.got : p.dev < q.dev ? -1 : p.dev > q.dev ? 1 : 0));
        list = list.slice(0, GARDEN_LIMITS.devices);
    }
    list.sort((p, q) => (p.dev < q.dev ? -1 : p.dev > q.dev ? 1 : 0));
    for (const x of list) out[x.dev] = x.one;
    return out;
}
function cleanPlots(raw) {
    const out = {};
    if (!isObject(raw)) return out;
    for (const slot of Object.keys(raw).sort()) {
        const e = raw[slot], at = isObject(e) ? stamp(e.at) : 0;
        if (!SLOT.test(slot) || !at) continue;
        if (e.x) { out[slot] = { at, x: 1 }; continue; }
        if (typeof e.k !== 'string' || !KIND.test(e.k)) continue;
        const one = { k: e.k, at, g: bigCount(e.g, GARDEN_LIMITS.gMax) };
        if (typeof e.c === 'string' && COLOR.test(e.c)) one.c = e.c;
        out[slot] = one;
    }
    return out;
}
/** 洗成乾淨的一份花；什麼都沒有回 null（這一欄就不存在）。 */
export function cleanGarden(raw) {
    if (!isObject(raw)) return null;
    const seeds = cleanSeeds(raw.seeds), plots = cleanPlots(raw.plots), ext = cleanExt(raw.ext);
    if (!Object.keys(seeds).length && !Object.keys(plots).length && !Object.keys(ext).length) return null;
    return { seeds, plots, ext };
}
const plotRank = e => [e.at, e.x ? 1 : 0, e.g || 0, e.k || '', e.c || ''];
function laterPlot(a, b) {
    const x = plotRank(a), y = plotRank(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i] ? a : b;
    return a;
}
const seedKey = e => [e.n, e.day, e.today, JSON.stringify(e.prev)];      // 同一台的兩份誰比較新：先比 n；n 一樣（正常是同一份）才比後面的，只是讓結果跟順序無關
function mergeSeed(a, b) {
    const x = seedKey(a), y = seedKey(b);
    let win = a;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { win = x[i] > y[i] ? a : b; break; }
    return { got: Math.max(a.got, b.got), n: win.n, day: win.day, today: win.today, prev: win.prev };
}
/** 兩份花合成一份（規則看上面）。兩份都空回 null。 */
export function mergeGarden(a, b) {
    const x = cleanGarden(a), y = cleanGarden(b);
    if (!x || !y) return x || y;
    const seeds = {}, plots = {};
    for (const side of [x, y]) {
        for (const dev of Object.keys(side.seeds)) seeds[dev] = has(seeds, dev) ? mergeSeed(seeds[dev], side.seeds[dev]) : side.seeds[dev];
        for (const slot of Object.keys(side.plots)) plots[slot] = has(plots, slot) ? laterPlot(plots[slot], side.plots[slot]) : side.plots[slot];
    }
    return cleanGarden({ seeds, plots, ext: laterExt(x.ext, y.ext) });
}
// 小屋款式：款式 id 認不認得是 hutplan 的事，這裡只管樣子對不對（小寫英數、減號、底線、24 字內），不合的當沒選（''＝預設）；at 晚的整筆贏，一樣時比 JSON 字串。
// 兩邊款式都空、時間也是 0 才算沒有（時間大於 0 的空款式是「換回預設」，要能蓋掉別台的舊款式）。
/** 洗成乾淨的 { wall, floor, at }；什麼都沒有回 null。 */
export function cleanHut(raw) {
    if (!isObject(raw)) return null;
    const wall = typeof raw.wall === 'string' && STYLE.test(raw.wall) ? raw.wall : '', floor = typeof raw.floor === 'string' && STYLE.test(raw.floor) ? raw.floor : '', at = stamp(raw.at);
    return wall || floor || at ? { wall, floor, at } : null;
}
function laterHut(a, b) {
    if (a.at !== b.at) return a.at > b.at ? a : b;
    return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}
export function mergeHut(a, b) {
    const x = cleanHut(a), y = cleanHut(b);
    return !x || !y ? x || y : laterHut(x, y);
}

function cleanWorld(raw) {
    const out = emptyWorld();
    if (!isObject(raw)) return out;
    if (isObject(raw.camp)) {
        for (const id of Object.keys(raw.camp).sort().slice(0, CAMP_MAX)) {
            const spot = ID.test(id) ? cleanSpot(raw.camp[id]) : null;
            if (spot) out.camp[id] = spot;
        }
    }
    if (Array.isArray(raw.seen)) out.seen = Array.from(new Set(raw.seen.filter(id => typeof id === 'string' && ID.test(id)))).sort().slice(0, SEEN_MAX);
    if (isObject(raw.days)) {
        const days = {};
        for (const day of Object.keys(raw.days)) {
            if (!DAY.test(day) || !isObject(raw.days[day])) continue;
            const done = {};
            for (const kind of Object.keys(raw.days[day]).sort()) if (KIND.test(kind)) done[kind] = String(raw.days[day][kind]).slice(0, 40);
            if (Object.keys(done).length) days[day] = done;
        }
        out.days = pruneDays(days);
    }
    if (isObject(raw.queue)) {
        for (const k of Object.keys(raw.queue).sort()) { const n = count(raw.queue[k], 9999); if (KIND.test(k) && n > 0) out.queue[k] = n; }
    }
    const garden = cleanGarden(raw.garden), hut = cleanHut(raw.hut);
    if (garden) out.garden = garden;
    if (hut) out.hut = hut;
    return out;
}

/** 把讀進來的東西洗成乾淨的一份（看不懂的丟掉）。第一版、第二版都收，一律吐第二版。
 *  （2026-12-27 查過：這裡不看 raw.v——v 是多少都照同一套洗、吐 v: 2；importText 也只看 progress 是不是物件。看不懂的欄位
 *   （world 底下 camp／seen／days／queue 以外的、位置裡認不得的欄位）一律丟掉。所以就算有一天寫成 v: 3，舊版也收得下、只是新欄位被洗掉；
 *   現在照規格維持 v: 2，新欄位一律做成「被舊版洗掉也不會壞」的樣子，例如小屋的擺設帶 bag: 1。） */
export function cleanBundle(raw) {
    const out = { v: 2, progress: {}, look: null, lookAt: 0, world: emptyWorld() };
    if (!isObject(raw)) return out;
    if (isObject(raw.progress)) {
        for (const game of Object.keys(raw.progress)) {
            if (!/^[a-z0-9_-]{1,24}$/.test(game) || !isObject(raw.progress[game])) continue;
            for (const level of Object.keys(raw.progress[game])) {
                const e = raw.progress[game][level];
                if (!/^\d{1,3}$/.test(level) || !isObject(e)) continue;
                const stars = count(e.stars, 3), plays = count(e.plays, 99999);
                if (stars === 0 && plays === 0) continue;
                if (!out.progress[game]) out.progress[game] = {};
                out.progress[game][level] = { stars, plays, at: stamp(e.at) };
            }
        }
    }
    if (isObject(raw.look)) { out.look = raw.look; out.lookAt = Math.max(0, Number(raw.lookAt) || 0); }
    out.world = cleanWorld(raw.world);
    return out;
}

/** 一個擺設位置這次要記的時間：照一般是「現在」（而且比舊的至少多 1，同一台連動幾次也排得出先後）。
 *  auto＝程式自動送的（基本擺設第一次補上）而且原本沒有位置：記 0，合併時永遠輸給任何一台上「人真的動過」（搬過、收過都算）的安排。 */
export const spotStamp = (old, now, auto) => (auto && !old ? 0 : Math.max(now, old ? old.at + 1 : 0));

const earliest = (a, b) => (a && b ? Math.min(a, b) : a || b);
// 同一件擺設兩邊的位置選哪一個：at 大的贏；at 一樣時，帶 in（在小屋裡）的贏；兩邊都帶或都不帶，才比 JSON 字串（大的贏）。
// 為什麼 at 一樣要先看 in（2026-12-27）：舊版程式把 { bag, in, u, v, at } 洗成 { bag, at } 之後時間不變。這一對只比 JSON 的話
// 剛好是小屋那份贏（'"in"' 的 i 比 '"at"' 的 a 大），可是「小屋裡」對「地上 { u, v, at }」時 JSON 是地上那份贏（'"u"' 比 '"bag"' 大），
// 結果要看欄位名字的字母順序，不可靠。所以明寫：at 一樣，帶 in 的贏。三層都是全序，所以跟合併順序、合幾次都無關。
const laterSpot = (a, b) => {
    if (a.at !== b.at) return a.at > b.at ? a : b;
    const ai = a.in ? 1 : 0, bi = b.in ? 1 : 0;
    if (ai !== bi) return ai > bi ? a : b;
    return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
};

export function mergeBundles(a, b) {
    const x = cleanBundle(a), y = cleanBundle(b);
    const out = { v: 2, progress: {}, look: null, lookAt: 0, world: emptyWorld() };
    for (const side of [x, y]) {
        for (const game of Object.keys(side.progress)) {
            if (!out.progress[game]) out.progress[game] = {};
            for (const level of Object.keys(side.progress[game])) {
                const e = side.progress[game][level], old = out.progress[game][level];
                out.progress[game][level] = old
                    ? { stars: Math.max(old.stars, e.stars), plays: Math.max(old.plays, e.plays), at: earliest(old.at, e.at) }
                    : { stars: e.stars, plays: e.plays, at: e.at };
            }
        }
        const w = side.world;
        for (const id of Object.keys(w.camp)) out.world.camp[id] = out.world.camp[id] ? laterSpot(out.world.camp[id], w.camp[id]) : w.camp[id];
        out.world.seen = out.world.seen.concat(w.seen);
        for (const day of Object.keys(w.days)) {
            const done = out.world.days[day] || (out.world.days[day] = {});
            for (const kind of Object.keys(w.days[day])) {
                const p = w.days[day][kind];
                done[kind] = kind in done && done[kind] <= p ? done[kind] : p;
            }
        }
        for (const k of Object.keys(w.queue)) out.world.queue[k] = Math.max(out.world.queue[k] || 0, w.queue[k]);
        if (w.garden) out.world.garden = out.world.garden ? mergeGarden(out.world.garden, w.garden) : w.garden;
        if (w.hut) out.world.hut = out.world.hut ? laterHut(out.world.hut, w.hut) : w.hut;
    }
    // 造型：比較晚改的那一個；時間一樣就比內容（跟順序無關）
    const pick = !x.look ? y : !y.look ? x : x.lookAt !== y.lookAt ? (x.lookAt > y.lookAt ? x : y) : (JSON.stringify(x.look) >= JSON.stringify(y.look) ? x : y);
    out.look = pick.look;
    out.lookAt = pick.look ? pick.lookAt : 0;
    out.world = cleanWorld(out.world);
    return out;
}

/** 兩份是不是一樣（鍵的順序不管）。 */
export function sameBundle(a, b) {
    const sorted = v => Array.isArray(v) ? v.map(sorted) : isObject(v) ? Object.keys(v).sort().reduce((o, k) => { o[k] = sorted(v[k]); return o; }, {}) : v;
    return JSON.stringify(sorted(cleanBundle(a))) === JSON.stringify(sorted(cleanBundle(b)));
}

export function totalStars(bundle) {
    let sum = 0;
    const p = cleanBundle(bundle).progress;
    for (const game of Object.keys(p)) for (const level of Object.keys(p[game])) sum += p[game][level].stars;
    return sum;
}

// ----- 匯出成一段文字（換裝置時貼過去）：G34: 開頭，後面是 JSON 轉的 base64（中文先轉成 UTF-8） -----
const PREFIX = 'G34:';
export function exportText(bundle, encode) {
    return PREFIX + encode(JSON.stringify(cleanBundle(bundle)));
}
/** 回乾淨的一份；看不懂回 null。 */
export function importText(text, decode) {
    const body = String(text || '').replace(/\s+/g, '');
    if (!body.startsWith(PREFIX)) return null;
    try {
        const raw = JSON.parse(decode(body.slice(PREFIX.length)));
        return isObject(raw) && isObject(raw.progress) ? cleanBundle(raw) : null;
    } catch (e) {
        return null;
    }
}
