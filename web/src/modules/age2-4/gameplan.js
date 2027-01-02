// 新玩法共用的出題純函式（2026-12-23，3～4 歲的四個新玩法；規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節）。
// 這支不 import 任何東西：Node 可以直接 import 進來跑一千次驗（node -e "import('./web/src/modules/age2-4/gameplan.js')…"）。
// random 都是可以換掉的（測試給固定的亂數），預設 Math.random。舊 iPad 的寫法限制照舊（不用 ?.、??、Array.at…）。

/** 從 list 裡隨機挑一個。 */
function pickOne(list, random) {
    return list[Math.floor(random() * list.length)];
}

/** 洗牌（不改原本的陣列）。 */
export function shuffled(list, random) {
    random = random || Math.random;
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
}

/** a、b 是不是 apart 裡同一群的（長得太像，不同時出）。 */
export function tooAlike(apart, a, b) {
    return (apart || []).some(group => group.indexOf(a) >= 0 && group.indexOf(b) >= 0);
}

/** 從 pool 裡挑 n 個不重複、彼此不在同一群 apart 裡的；avoid 裡的盡量不挑。挑不夠就不管 apart／avoid。 */
export function pickDistinct(pool, n, random, apart, avoid) {
    random = random || Math.random;
    const order = shuffled(pool, random);
    const fresh = order.filter(id => !avoid || avoid.indexOf(id) < 0);
    const stale = order.filter(id => avoid && avoid.indexOf(id) >= 0);
    const out = [];
    for (const id of fresh.concat(stale)) {
        if (out.length >= n) break;
        if (out.some(other => tooAlike(apart, other, id))) continue;
        out.push(id);
    }
    for (const id of order) {              // 排掉太像的之後不夠，就不管像不像
        if (out.length >= n) break;
        if (out.indexOf(id) < 0) out.push(id);
    }
    return out;
}

// ---------- 翻翻牌 ----------

/**
 * 發一盤翻翻牌：從 pool（卡的 id）挑 pairs 張，每張兩份，洗過。last＝上一盤用過的 id（盡量不重複）。
 * 回傳 { picked: [id…], layout: [id…]（長度 2×pairs，格子由左上往右排） }。
 */
export function dealMemory(pool, pairs, random, apart, last) {
    random = random || Math.random;
    const picked = pickDistinct(pool, Math.min(pairs, pool.length), random, apart, last);
    return { picked, layout: shuffled(picked.concat(picked), random) };
}

// ---------- 接接看 ----------

/**
 * 出一串接接看。
 *   def    那一檔的規則：{ units: ['ab', …], choices: 2|3, sets: ['beads', 'cards'] }
 *   groups 可以用的東西：[{ set: 'beads'|'cards', id: 群的名字, items: [id…], apart }]（卡片一組一群）
 *   last   上一串的結果（盡量不一樣）；沒有就 null
 *   shown  串上露出幾顆（第 shown + 1 顆是要接的）
 * 回傳 { unit, group, letters: { a: id, b: id, c?: id }, row: [id…]（shown 顆）, answer: id, choices: [id…] }。
 * 規則：row 和 answer 照 unit 一直重複排下去；choices 一定有 unit 裡每一個字母的那一顆，數量不夠再從同一群補別的；選項不重複、洗過。
 */
export function planPattern(def, groups, random, last, shown) {
    random = random || Math.random;
    shown = shown || 5;
    const usable = groups.filter(g => def.sets.indexOf(g.set) >= 0 && g.items.length >= 3);
    if (usable.length === 0) return null;
    let units = def.units.slice();
    if (last && units.length > 1) units = units.filter(u => u !== last.unit);
    const unit = pickOne(units, random);
    let pool = usable;
    if (last && usable.length > 1) pool = usable.filter(g => g.id !== last.group);
    const group = pickOne(pool, random);
    const kinds = [];
    for (const ch of unit) if (kinds.indexOf(ch) < 0) kinds.push(ch);
    const avoid = last ? last.choices : null;
    const need = Math.max(kinds.length, def.choices);
    const items = pickDistinct(group.items, Math.min(need, group.items.length), random, group.apart, avoid);
    const letters = {};
    kinds.forEach((ch, i) => { letters[ch] = items[i]; });
    const row = [];
    for (let i = 0; i < shown; i++) row.push(letters[unit[i % unit.length]]);
    const answer = letters[unit[shown % unit.length]];
    const choices = shuffled(items.slice(0, Math.max(kinds.length, Math.min(def.choices, items.length))), random);
    return { unit, group: group.id, letters, row, answer, choices };
}

// ---------- 排一排 ----------

/** 這一輪講哪幾個故事：不重複，last（上一個剛講完的）盡量不挑。 */
export function planStories(ids, count, random, last) {
    return pickDistinct(ids, Math.min(count, ids.length), random, null, last ? [last] : null);
}

/** 把一個故事的圖卡洗過，一定跟對的順序不一樣（所以只有兩張的時候永遠是反的）。 */
export function dealSequence(order, random) {
    random = random || Math.random;
    for (let k = 0; k < 20; k++) {
        const hand = shuffled(order, random);
        if (hand.some((id, i) => id !== order[i])) return hand;
    }
    return order.slice(1).concat(order.slice(0, 1));     // 亂數一直洗出原樣（測試給固定的亂數）：整排往前挪一格
}

// ---------- 心情 ----------

/** 一輪問哪幾種心情：每一種都輪到了才重複、同一種不連著出；last（上一輪最後一題）不會接著又是第一題。 */
export function planFeelings(ids, count, random, last) {
    random = random || Math.random;
    const out = [];
    let bag = [], before = last;
    while (ids.length && out.length < count) {
        if (bag.length === 0) bag = shuffled(ids, random);
        let i = bag.findIndex(id => id !== before);
        if (i < 0) {                                    // 袋子裡只剩剛問過的那一種：整袋重裝（只有一種心情的時候才真的會連著出）
            bag = shuffled(ids, random);
            i = Math.max(0, bag.findIndex(id => id !== before));
        }
        before = bag.splice(i, 1)[0];
        out.push(before);
    }
    return out;
}

/** 一題的幾張臉：target 一定在，其他是別種心情、不重複；who 人數夠就每張不同的人，只有一個就都是他。回傳洗過的 [{ feeling, who }…]。 */
export function dealFaces(target, ids, who, count, random) {
    random = random || Math.random;
    const others = shuffled(ids.filter(id => id !== target), random).slice(0, count - 1);
    const people = shuffled(who, random);
    return shuffled([target].concat(others), random).map((feeling, i) => ({ feeling, who: people[i % people.length] }));
}
