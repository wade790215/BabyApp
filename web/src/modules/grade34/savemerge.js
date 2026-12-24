// 兩份進度怎麼合在一起（兩台平板各玩各的之後同步、匯入別台匯出的進度）。純函式，不 import 任何東西，Node 可以直接測。
// 一份的樣子：{ v: 1, progress: { 遊戲: { 關卡: { stars, plays } } }, look: 造型或 null, lookAt: 造型什麼時候改的（毫秒） }
// 規則：每一關星星取多的、玩的次數取多的（不是相加：同一份來回同步幾次不會越加越多）；造型用比較晚改的那一個。
// 合併不會讓任何一關的星星變少，所以哪一台先同步、同步幾次，結果都一樣。

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v, max) => { const n = Number(v) | 0; return n < 0 ? 0 : n > max ? max : n; };

/** 把讀進來的東西洗成乾淨的一份（看不懂的丟掉）。 */
export function cleanBundle(raw) {
    const out = { v: 1, progress: {}, look: null, lookAt: 0 };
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
                out.progress[game][level] = { stars, plays };
            }
        }
    }
    if (isObject(raw.look)) { out.look = raw.look; out.lookAt = Math.max(0, Number(raw.lookAt) || 0); }
    return out;
}

export function mergeBundles(a, b) {
    const x = cleanBundle(a), y = cleanBundle(b);
    const out = { v: 1, progress: {}, look: null, lookAt: 0 };
    for (const side of [x, y]) {
        for (const game of Object.keys(side.progress)) {
            if (!out.progress[game]) out.progress[game] = {};
            for (const level of Object.keys(side.progress[game])) {
                const e = side.progress[game][level], old = out.progress[game][level];
                out.progress[game][level] = old ? { stars: Math.max(old.stars, e.stars), plays: Math.max(old.plays, e.plays) } : { stars: e.stars, plays: e.plays };
            }
        }
    }
    const newer = y.look && (!x.look || y.lookAt > x.lookAt) ? y : x;
    out.look = newer.look;
    out.lookAt = newer.look ? newer.lookAt : 0;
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
