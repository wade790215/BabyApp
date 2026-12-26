// 兩份進度怎麼合在一起（兩台平板各玩各的之後同步、匯入別台匯出的進度）。純函式，不 import 任何東西，Node 可以直接測。
// 一份的樣子：{ v: 2, progress: { 遊戲: { 關卡: { stars, plays, at } } }, look: 造型或 null, lookAt: 造型什麼時候改的（毫秒）, world: 營地那一邊（見下面） }
// 規則：每一關星星取多的、玩的次數取多的（不是相加：同一份來回同步幾次不會越加越多）；造型用比較晚改的那一個。
// 合併不會讓任何一關的星星變少，所以哪一台先同步、同步幾次，結果都一樣。

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v, max) => { const n = Number(v) | 0; return n < 0 ? 0 : n > max ? max : n; };

// ----- 第二版（2026-12-24）多的東西 -----
// progress 每一關多 at＝第一次過關的毫秒（0＝不知道，舊檔）；world 是營地那一邊的：
//   camp  { 發現的 id: { u, v, at } 擺在地上的哪裡 | { bag: 1, at } 收在背包 }
//   seen  [在圖鑑打開過的發現 id]（排好序）
//   days  { 'YYYY-MM-DD': { 哪一件事: 參數 } }  每天的事做過哪幾件；只留最新那天往回 31 天
//   queue { 名字: 排到第幾個 }  瓶中信讀到第幾封、盆栽長到第幾階
// 每個欄位的合併都是：交換、結合、合幾次都一樣（規格 docs/specs/2026-12-24-探險隊營地與學習動機.md 2.9）。
const ID = /^[a-z0-9-]{1,32}$/, DAY = /^\d{4}-\d{2}-\d{2}$/, KIND = /^[a-z0-9_]{1,24}$/;
const CAMP_MAX = 400, SEEN_MAX = 600, DAYS_KEEP = 31;
const stamp = v => { const n = Math.floor(Number(v) || 0); return n > 0 && n < 1e14 ? n : 0; };
const unit = v => { const n = Number(v); return !(n > 0) ? 0 : n > 1 ? 1 : Math.round(n * 1000) / 1000; };
const dayNumber = key => Math.round(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 86400000);
const emptyWorld = () => ({ camp: {}, seen: [], days: {}, queue: {} });

function cleanSpot(e) {
    if (!isObject(e)) return null;
    return e.bag ? { bag: 1, at: stamp(e.at) } : { u: unit(e.u), v: unit(e.v), at: stamp(e.at) };
}
function pruneDays(days) {
    const keys = Object.keys(days).sort();
    if (!keys.length) return days;
    const newest = dayNumber(keys[keys.length - 1]), out = {};
    for (const k of keys) if (newest - dayNumber(k) <= DAYS_KEEP) out[k] = days[k];
    return out;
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
    return out;
}

/** 把讀進來的東西洗成乾淨的一份（看不懂的丟掉）。第一版、第二版都收，一律吐第二版。 */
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
const laterSpot = (a, b) => {
    if (a.at !== b.at) return a.at > b.at ? a : b;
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
