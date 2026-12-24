// 「每次進來換人站」的位置（位置表那一片有 cast：{ 誰: { art, u, v, w, h } }）共用的三支純函式。
// 上幼稚園（modules/age2-4/screens/routine.js）和首頁的幼稚園那一頁（shell/home.js）都用；挑了誰只放在記憶體，什麼都不存。
import * as rt from './runtime.js';

/** 這個位置換成 who 站的時候那一片長怎樣（圖、位置、大小）；who 不在池子裡就是原本那一片。 */
export function castPiece(slot, who) {
    return who && slot.cast && slot.cast[who] ? { ...slot, ...slot.cast[who] } : slot;
}

/**
 * 這幾個位置這次各站誰：{ 位置: 誰 }。同一次不重複（人不夠分才重複），盡量不跟這個位置上一次（last）一樣；
 * forced（{ 位置: 誰 }）裡指定的優先。n 有給＝只有 n 個位置站人（哪幾個是隨機的，forced 指定的一定算在裡面），沒站人的位置不在回傳裡。
 */
export function planCast(slots, last, forced, n) {
    last = last || {};
    forced = forced || {};
    const plan = {}, used = new Set();
    slots = slots.filter(p => p.cast && Object.keys(p.cast).length > 0);
    for (const slot of slots) {
        if (!slot.cast[forced[slot.id]]) continue;
        plan[slot.id] = forced[slot.id];
        used.add(forced[slot.id]);
    }
    let open = slots.filter(slot => !plan[slot.id]);
    if (n != null) {
        open = open.slice();
        for (let i = open.length - 1; i > 0; i--) {
            const j = rt.randomInt(0, i + 1), keep = open[i];
            open[i] = open[j];
            open[j] = keep;
        }
        open = open.slice(0, Math.max(0, n - Object.keys(plan).length));
        open = slots.filter(slot => open.indexOf(slot) >= 0);      // 挑人的順序照原本的（跟沒給 n 的時候一樣）
    }
    for (const slot of open) {
        const pool = Object.keys(slot.cast), free = pool.filter(who => !used.has(who));
        const choice = free.length ? free : pool, fresh = choice.filter(who => who !== last[slot.id]);
        const from = fresh.length ? fresh : choice;
        plan[slot.id] = from[rt.randomInt(0, from.length)];
        used.add(plan[slot.id]);
    }
    return plan;
}

/** 資料的 lead（念在前面的台詞，一個或幾個完整的名字）；{who} 換成那個位置這次站的人。寫了 {who} 但沒有 who＝整串不念。 */
export function leadKeys(o, who) {
    const list = o && o.lead ? [].concat(o.lead) : [];
    if (!who && list.some(key => key.indexOf('{who}') >= 0)) return [];
    return list.map(key => key.split('{who}').join(who));
}
