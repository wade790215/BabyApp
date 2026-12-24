// 小熊問時間（What's the time, Mr. Wolf?，2026-12-16）的資料：一輪怎麼拆、念哪幾句。畫面是 modules/age2-4/screens/wolf.js。
// 小孩英文課的故事（研究 docs/research/2026-12-16-英文課的故事與句子.md，規格 docs/specs/2026-12-16-小熊問時間.md）：
//   小熊問 "What's the time, Mr. Wolf?" → 狼說 "It's N o'clock!" → 小孩點一下 → 小熊走 N 步、每步念一個英文數字 →
//   踏石走完剛好站到狼面前，狼說 "It's dinner time!" → 一起吃水果 → 小熊走回起點，下一輪。
// 沒有追人、沒有輸、什麼都不存。不管 App 是哪個語言都念英文（台詞只有 _en 那一份，畫面用 Prompts.english）。
// 這支不 import 任何東西（Node 也跑得起來，planRound 可以直接測）。

export const WolfGame = {
    // 2026-12-20 縮短（使用者聽了覺得一輪念太多句）：8 顆、問 2～3 次 → 6 顆、固定問 2 次，一輪大約 17 句 → 13 句
    stones: 6,            // 起點到狼面前幾顆踏石（每一輪的問答加起來剛好這麼多步）
    asks: [2, 2],         // 一輪問幾次（最少、最多）
    hours: [1, 5],        // 狼說幾點（最少、最多）＝那一次走幾步；one～five 是現成的 num_N_en
    lines: {              // 台詞鍵（不帶 _en；{n} 換成數字）
        ask: 'wolf_ask',
        hour: 'wolf_says_{n}',
        dinner: 'wolf_says_dinner',
        wolfYum: 'wolf_says_yum',
        bearYum: 'prompt_yummy',
        count: 'num_{n}'
    },
    wolfLines: ['hour', 'dinner', 'wolfYum'],   // 狼講的（播的時候小熊的嘴不動、狼的嘴會換）
    food: { decks: ['fruits'], count: 2 }       // 吃什麼：哪幾組卡的圖、一次幾顆（不念名字）
};

/** 台詞鍵的 {n} 換成數字。 */
export function lineKey(template, n) {
    return String(template).replace('{n}', String(n));
}

/** 把 total 拆成 parts 份、每份在 lo～hi 之間的所有拆法（順序不同算不同）。 */
function splits(total, parts, lo, hi) {
    if (parts === 1) return total >= lo && total <= hi ? [[total]] : [];
    const out = [];
    for (let first = lo; first <= hi; first++) {
        for (const rest of splits(total - first, parts - 1, lo, hi)) out.push([first].concat(rest));
    }
    return out;
}

const same = (a, b) => !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]);
const repeats = list => list.some((v, i) => i > 0 && v === list[i - 1]);

/**
 * 這一輪的問答：每一次狼說幾點（＝走幾步），加起來剛好 WolfGame.stones。
 * 盡量不跟上一輪 prev 一模一樣、相鄰兩次盡量不一樣（只是盡量：拆不出來就放寬）。random 給測試用（預設 Math.random）。
 */
export function planRound(prev, random) {
    const rnd = random || Math.random;
    const G = WolfGame, all = [];
    for (let n = G.asks[0]; n <= G.asks[1]; n++) for (const s of splits(G.stones, n, G.hours[0], G.hours[1])) all.push(s);
    if (!all.length) return [G.stones];            // 資料寫錯（不該發生）：一次走完
    let pool = all.filter(s => !repeats(s) && !same(s, prev));
    if (!pool.length) pool = all.filter(s => !same(s, prev));
    if (!pool.length) pool = all;
    // 先挑問幾次（每一種次數機會一樣，不然拆法多的三次會壓過兩次），再從那幾種裡挑一個
    const counts = [];
    for (const s of pool) if (counts.indexOf(s.length) < 0) counts.push(s.length);
    const n = counts[Math.floor(rnd() * counts.length) % counts.length];
    const pick = pool.filter(s => s.length === n);
    return pick[Math.floor(rnd() * pick.length) % pick.length].slice();
}
