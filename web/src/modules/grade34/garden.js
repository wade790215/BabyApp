// 營地種花的規則：種子怎麼送、花怎麼長、怎麼種、怎麼拔。純函式，不 import 任何東西，Node 可以直接測。
// 規格 docs/specs/2026-12-27-營地小屋與種花.md 2.7、S6。存檔的清理和合併在 savemerge.js（那支也不 import 任何東西，所以格子編號、
// 數量上限在那邊各寫一份，logic-test 的「花：合併」會對：兩邊不一樣就紅）。
//
// 存檔的樣子（world.garden；沒種過也沒拿過種子時整個欄位不存在）：
//   {
//     seeds: { 裝置id: { got: 這台總共收到幾顆（只增不減）, n: 這台寫自己這一份的序號（每送一包 +1）,
//                        day: 'YYYY-MM-DD'（這台最後一次送種子的那天）, today: 那天這台送了幾包,
//                        prev: [['YYYY-MM-DD', 包數], …]（這台更早幾天送過的，最多 6 筆，最舊的在前面） } },
//     plots: { A3: { k: 'tulip', at: 毫秒, g: 0|1|2 }, B0: { at: 毫秒, x: 1 } },   // x: 1＝拔掉的墓碑
//     ext:   {}      // 留給以後的圖鑑、配色：原樣保留，大小 ≤ 4KB，ext.at 晚的贏
//   }
//   seeds 是「每台裝置各記一份」：只有那台自己會寫自己那一份。got 只增不減，合併時取大的；(n, day, today, prev) 是一組，n 大的整組贏
//   （不看日期：用過網址 ?day=未來日期、或時鐘往前跳過，那份舊紀錄也蓋不回去）。
//   袋子裡有幾顆＝Σ got － 現在地上活著的花（seedCount，最少 0）。種、拔只寫 plots，不動任何計數：拔掉一朵，花少一朵、袋子自然多一顆；
//   兩台各拔同一朵，墓碑還是同一個，只還一顆（以前記「還回幾顆」的做法會多還，來回刷出無限種子）。
//   今天送了幾包＝所有裝置裡那一天的包數加起來（givenToday：day 是今天的 today，加上 prev 裡記著的那一天）。
//   裝置 id 存在這台的 prefs（babyapp.g34.device，不同步，save.js 管），garden.js 只收進來用。
//   舊的開發存檔帶 used／back 欄位：清理時直接忽略（這個功能還沒上線）。
//
// 所有函式都不改傳進來的東西：回新的一份（沒動到的部分跟舊的共用同一個物件，所以拿到的東西當唯讀看）。
//
// 兩個已知的取捨（都是刻意的，不是漏洞）：
//   1. 兩台裝置離線時各過一關，合起來花只長一階（長大是 g 取大的，不是相加）。
//   2. 兩台裝置離線時各自送滿當天的包數，合起來當天可以超過上限；合併之後 givenToday 已經 ≥ 上限，所以之後不再送，但已經送出去的不收回。
//      同樣的，袋子上限 BAG_MAX 只擋「送」：兩台各自在 9 顆時送了一顆，合起來 11 顆，留著不砍，只是 ≥ BAG_MAX 就不再送；
//      拔花讓袋子變多（例如袋子 10 顆又拔了 3 朵）也不擋，之後不送，直到低於 10。
//   3. 兩台用同一顆種子各種一格：合併後花比種子多，袋子算出來是負的，顯示 0（欠一顆）。下一次送種子時，除了這一包再補欠的，
//      但每次最多補 DEBT_PER_GIFT（1）顆。上限的原因：欠的數字是合併出來的，兩台離線各種很多朵就欠很多；要是一次補全部，
//      兩台各自離線過一關就各補一遍，Σ got 暴增（15 朵就會從 15 變 47），換新的裝置 id 配舊副本還能一路刷上去。
//      有了上限，每次成功送種子 Σ got 最多 +（SEED_PER_PACK + DEBT_PER_GIFT）＝ +2，欠很多時小孩會看到「拿到一包種子」袋子卻還是 0，
//      要送好幾次才補平——這是接受的（只在兩台離線同時種很多朵才會發生）。
//   4. 每日上限的時間：每台記自己最後一次送的那天（day）和更早 6 天（prev，照日期排）。換日時舊的那一天收進 prev，今天從 prev 找回已經送的包數，
//      所以時鐘往前跳又調回來，不會從 0 重算。prev 只留 6 天，在 8 個以上的日子之間輪流（網址 ?day= 做得到）會擠掉最舊的，
//      擠掉的那天回來時不能從 0 算。所以：今天比這台的 day 早、不在 prev 裡、而且 prev 已經滿了、今天又比 prev 裡最舊的還早
//      （＝可能是被擠掉的日子），這台當那一天已經送滿（givenToday 算 PACKS_PER_DAY 包，不送種子）。
//      為什麼不是「不在 prev 就算送滿」：被擠掉的日子一定比 prev 裡所有的日子都舊，所以 prev 沒滿、或今天比最舊的晚而且不在 prev，
//      就一定是這台沒送過的日子，照舊從 0 算（會送，所以寫得回存檔）。另一種做法（沒送也寫回紀錄）行不通：daily.js 只在「有送或有長」時才存；
//      而只讀不寫的「不在 prev 就算滿」會讓一台紀錄帶著未來日期（用過 ?day=2099）的裝置，之後每一天都當成送滿，永遠收不到種子。
//      已知的限制：被擠掉的日子（8 個以上日子輪流、一台離線時）回來那天不送。（「prev 全是未來的日期時要等真的日期追上」那一條，第 6 點改掉了。）
//   5. 數字都有上限、不繞回（今天的包數 99、got 99999、花的階段最多 2）；超大的數夾到上限，不是有限數的當 0。
//      日期字串只收真的日曆日（2026-12-28 起查日曆：2/30、4/31、平年 2/29、西元 100 年以前都不收；savemerge.js 的 realDay 另寫一份，測試對過）。
//   6. 太遠的日期不採計（2026-12-28，規格檔尾「S6 修正 3」）：一台的紀錄帶著好幾個未來的日期（時鐘快很多又玩了 7 天以上、或用過 ?day=）同步給全家，
//      以前全家要等那些日期過去才拿得到種子（日期在好幾年後就等於永遠）。現在第 4 點的「可能被擠掉」多一個條件：這台的 day 跟今天差 DAY_RANGE（28）天以內，
//      或 prev 六筆都跟今天差 28 天以內，才擋。更遠的日期當成不存在；每一天自己記著的包數（day 或 prev 剛好是今天）照算。
//      最壞：壞紀錄最多讓全家連續 30 天拿不到（23 天「可能被擠掉」＋紀錄自己記著的 7 天），之後一定恢復；日期都在 29 天以後的，當下就沒有影響。
//      代價（量過的）：只有時鐘往回調到「比這台最後一次送種子那天早 29 天以上」時，同一個日曆日才可能再拿一次，每跳一次最多 3 包——
//      跟以前把時鐘調到任何一個沒用過的日子拿 3 包一樣多；時鐘都在 28 天以內來回時，每個日曆日這台還是最多 3 包。
//      合併不看今天（太遠的日期照樣留在存檔裡，只是判斷時不算），所以合併的三個性質不受影響。

export const SEED_PER_PACK = 1;     // 一包幾顆
export const PACKS_PER_DAY = 3;     // 每天最多送幾包（所有裝置加起來）
export const BAG_MAX = 10;          // 袋子最多幾顆（只擋「送」）
export const STAGES = 3;            // 0 芽、1 花苞、2 開花
export const DEBT_PER_GIFT = 1;    // 每次送種子最多順便補幾顆「欠的」（上面第 3 點）
export const PREV_MAX = 6;          // 每台記幾筆「更早幾天送過的包數」（savemerge.js 的 GARDEN_LIMITS.prev 另寫一份，測試對過）

// 花圃格子編號：三塊各 5×2＝10 格，A0..A9、B0..B9、C0..C9。這裡只認編號的樣子；格子在地圖上的位置不寫在這裡，
// 由呼叫的人把 map.places 傳給 bedLayout（地圖改了編號會跟著變，logic-test 對過兩邊一樣）。
export const BED_LETTERS = ['A', 'B', 'C'];
export const BED_SIZE = 10;
export const ALL_SLOTS = (() => { const out = []; for (const l of BED_LETTERS) for (let i = 0; i < BED_SIZE; i++) out.push(l + i); return out; })();
export const isSlot = s => typeof s === 'string' && ALL_SLOTS.indexOf(s) >= 0;
/** 這一格屬於哪一塊花圃（places 的 id）：'A3' → 'bedA'；不是格子編號回 null。 */
export const bedOf = slot => (isSlot(slot) ? 'bed' + slot.charAt(0) : null);

/**
 * 照 map.places 排出每個花圃格子的位置：place 的 id 要是 bedA、bedB…、有 bed: true、cells [c, r, 寬, 高]；編號＝字母＋((r−r0)×寬＋(c−c0))。
 * 回 { slots, cellOfSlot(slot) → [c, r] 或 null, slotOf(c, r) → 編號或 null, bedOf(slot) }。slots 照 id、格子的順序排（跟 ALL_SLOTS 一樣）。
 */
export function bedLayout(places) {
    const slots = [], cell = {}, at = {};
    const ids = Object.keys(places || {}).sort();
    for (const id of ids) {
        const p = places[id], m = /^bed([A-Z])$/.exec(id);
        if (!p || !p.bed || !m || !Array.isArray(p.cells)) continue;
        const c0 = p.cells[0], r0 = p.cells[1], w = p.cells[2], h = p.cells[3];
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
            const slot = m[1] + (r * w + c);
            slots.push(slot);
            cell[slot] = [c0 + c, r0 + r];
            at[(c0 + c) + ',' + (r0 + r)] = slot;
        }
    }
    return {
        slots,
        cellOfSlot: slot => (Object.prototype.hasOwnProperty.call(cell, slot) ? cell[slot].slice() : null),
        slotOf: (c, r) => (Object.prototype.hasOwnProperty.call(at, c + ',' + r) ? at[c + ',' + r] : null),
        bedOf
    };
}

// ----- 五種花（大人看過的小知識才顯示；沒看過的只有網址加 ?draft 或 ?debug 看得到） -----
// colors 和存檔裡的 c 是留給以後的配色用的。shape：'flat' 平開（花瓣平平攤開）、'cup' 杯形（花瓣圍成一杯）。
// 小知識的字數上限跟 finddata 一樣（fact 40），logic-test 會對。（原本還有一句給大人問的 ask，沒有畫面用到，2026-12-28 修正 3 拿掉了。）
export const FLOWERS = [
    { id: 'sunflower', name: '向日葵', icon: '🌻', shape: 'flat', colors: ['#F2B632'], center: '#7A4A24',
      fact: '還是花苞的向日葵會跟著太陽轉，開花之後大多朝著東邊。' },
    { id: 'tulip', name: '鬱金香', icon: '🌷', shape: 'cup', colors: ['#F26D8A'], center: '#F7D36B',
      fact: '鬱金香的花晚上會合起來，白天再打開。' },
    { id: 'cosmos', name: '波斯菊', icon: '🌸', shape: 'flat', colors: ['#F59BC0'], center: '#F2C230',
      fact: '外圈一片一片像花瓣的，其實每一片都是一朵小花。' },
    { id: 'hibiscus', name: '扶桑花', icon: '🌺', shape: 'flat', colors: ['#E8443A'], center: '#F7D36B',
      fact: '一朵扶桑花通常只開一天左右。' },
    { id: 'rose', name: '玫瑰', icon: '🌹', shape: 'cup', colors: ['#D8315B'], center: '#F0A0B4',
      fact: '玫瑰莖上的刺是表皮長出來的。' }
];
/** 大人看過哪一種的小知識：空字串＝還沒看過（不顯示），填日期就顯示。跟 finddata.js 的 CHECKED 一樣的寫法；要填就改這裡。 */
export const FLOWER_CHECKED = { sunflower: '', tulip: '', cosmos: '', hibiscus: '', rose: '' };
export const flowerById = id => { for (const f of FLOWERS) if (f.id === id) return f; return null; };
/** 這種花的小知識可不可以顯示：大人看過了（FLOWER_CHECKED 有填），或 draft（?draft／?debug）。收花的 id 或整筆都行。跟 finds.js 的 factVisible 同一個意思。 */
export const flowerVisible = (flower, draft) => {
    const id = flower && typeof flower === 'object' ? flower.id : flower;
    return !!(typeof id === 'string' && flowerById(id) && (FLOWER_CHECKED[id] || draft));
};

// ----- 存檔裡的東西怎麼讀 -----
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const DEV = /^[a-z0-9]{4,16}$/, DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;      // 只是樣子；真的日期還要過 dayNo（查日曆）
/** 'YYYY-MM-DD' → 從 1970-01-01 算第幾天；不是真的日曆日（2/30、4/31、平年 2/29、西元 100 年以前）回 NaN。savemerge.js 的 realDay 另寫一份，測試對過。 */
const dayNo = s => {
    if (typeof s !== 'string' || !DAY.test(s)) return NaN;
    const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10), t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? Math.round(t.getTime() / 86400000) : NaN;
};
const isDay = s => isFinite(dayNo(s));
/** 紀錄裡的日期跟今天差幾天以內才採計（第 6 點）：差 DAY_RANGE 天以內算，再遠的當成不存在。
 *  為什麼是 28 不是 30：壞紀錄自己記著的那幾天（最多 7 天）會接在被擋的那一段後面，28 天時最壞剛好連續 30 天、總共 30 天；29、30 天會變 31、32 天。 */
export const DAY_RANGE = 28;
const near = (a, today) => Math.abs(dayNo(a) - dayNo(today)) <= DAY_RANGE;
export const validSeedDay = isDay;      // 給測試對 savemerge.js 的 realDay 用
const GOT_MAX = 99999, N_MAX = 1000000000, TODAY_MAX = 99;
export const COUNT_LIMITS = { got: GOT_MAX, n: N_MAX, today: TODAY_MAX };      // savemerge.js 的 GARDEN_LIMITS 另寫一份，測試對過
const isDev = d => typeof d === 'string' && DEV.test(d);
const num = (v, max) => { const n = Number(v); if (!isFinite(n)) return 0; const f = Math.floor(n); return f > 0 ? (f > max ? max : f) : 0; };      // 不是有限數當 0、超過 max 夾到 max（不用 |0，超大數會繞回）
const byDay = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

export const emptyGarden = () => ({ seeds: {}, plots: {}, ext: {} });
const parts = g => ({
    seeds: g && g.seeds && typeof g.seeds === 'object' ? g.seeds : {},
    plots: g && g.plots && typeof g.plots === 'object' ? g.plots : {},
    ext: g && g.ext && typeof g.ext === 'object' ? g.ext : {}
});
const clone = g => { const p = parts(g); return { seeds: Object.assign({}, p.seeds), plots: Object.assign({}, p.plots), ext: p.ext }; };

/** Σ got － 活著的花，沒有夾（兩台離線用同一顆種子各種一格時會是負的）。 */
const seedSum = garden => {
    const s = parts(garden).seeds;
    let n = 0;
    for (const dev of Object.keys(s)) { const e = s[dev]; if (e) n += num(e.got, GOT_MAX); }
    return n - plantsOf(garden).length;
};
/** 袋子裡現在有幾顆（最少 0）。兩台離線各種了同一顆時 Σ 會變成負的，這裡當 0；下一次送種子（giftOnRecord）每次順便補欠的一顆（DEBT_PER_GIFT），欠很多時要送好幾次才看得到袋子變多。 */
export const seedCount = garden => Math.max(0, seedSum(garden));
/** day 這一天這台可能送過、但被擠出 prev 了（第 4、6 點）。舊的條件照舊：e.day 比 day 晚、prev 滿了（有效的 PREV_MAX 筆）、day 比 prev 每一筆都早
 *  （擠掉的一定比留下的舊）；第 6 點多一條：e.day 跟 day 差 DAY_RANGE 天以內，或 prev 的 PREV_MAX 筆都跟 day 差 DAY_RANGE 天以內。
 *  太遠的日期不算數，所以帶著很遠的未來日期的紀錄擋不住今天；這一條最多連續擋 DAY_RANGE－PREV_MAX＋1＝23 天（prev 六天挨著、都在 28 天內），之後擋的只剩紀錄裡真的記著的那幾天（最多 7 天）。
 *  只丟最舊的那條留法不變（先丟離今天遠的會讓「被擠掉的都比 prev 早」不成立，量過會刷）。 */
const mayBeForgotten = (e, day) => {
    if (!isDay(e.day) || !(e.day > day)) return false;
    let count = 0, oldest = '', close = 0;
    if (Array.isArray(e.prev)) for (const p of e.prev) if (Array.isArray(p) && isDay(p[0]) && num(p[1], TODAY_MAX) > 0) { count++; if (!oldest || p[0] < oldest) oldest = p[0]; if (near(p[0], day)) close++; }
    return count >= PREV_MAX && day < oldest && (near(e.day, day) || close >= PREV_MAX);
};
/** 那一天（'YYYY-MM-DD'）所有裝置加起來送了幾包：每台 day 是那一天的 today，或 prev 裡記著那一天的包數；時鐘倒退到可能被擠出 prev 的日子時那台算 PACKS_PER_DAY（不送）。 */
export function givenToday(garden, day) {
    const s = parts(garden).seeds;
    let n = 0;
    for (const dev of Object.keys(s)) {
        const e = s[dev];
        if (!e) continue;
        if (e.day === day) { n += num(e.today, TODAY_MAX); continue; }
        let found = false;
        if (Array.isArray(e.prev)) for (const p of e.prev) if (Array.isArray(p) && p[0] === day) { n += num(p[1], TODAY_MAX); found = true; }
        // 時鐘倒退到「可能被擠掉」的日子（第 4 點）：這台當那一天已經送滿
        if (!found && mayBeForgotten(e, day)) n += PACKS_PER_DAY;
    }
    return n;
}
const devEntry = (g, dev) => {
    const e = own(g.seeds, dev) ? g.seeds[dev] : null, prev = [];
    if (e && Array.isArray(e.prev)) for (const p of e.prev) if (Array.isArray(p) && isDay(p[0]) && num(p[1], TODAY_MAX) > 0) prev.push([p[0], num(p[1], TODAY_MAX)]);
    prev.sort(byDay);
    const day = e && isDay(e.day) ? e.day : '';
    return { got: num(e && e.got, GOT_MAX), n: num(e && e.n, N_MAX), day, today: day ? num(e && e.today, TODAY_MAX) : 0, prev };
};

/** 一個長大的階段：g 超過最後一階就當最後一階。 */
export const stageOf = plot => { const n = Number(plot && plot.g); return isFinite(n) ? Math.max(0, Math.min(STAGES - 1, Math.floor(n))) : 0; };
/** 時間戳（毫秒，大約 1.8e12）→ 整數；不是有限的數字回 0。（2026-12-28：以前用 `| 0`，超過 32 位元會變成亂數） */
const atOf = v => { const n = Number(v); return isFinite(n) ? Math.floor(n) : 0; };
/** 活著的花（沒被拔掉的）：[{ slot, k, g, at }]，照格子編號排。k 認不得的也列（以後會有別種花）。 */
export function plantsOf(garden) {
    const p = parts(garden).plots, out = [];
    for (const slot of Object.keys(p).sort()) {
        const e = p[slot];
        if (e && !e.x && typeof e.k === 'string') out.push({ slot, k: e.k, g: stageOf(e), at: atOf(e.at) });
    }
    return out;
}
export const plantAtSlot = (garden, slot) => { const p = parts(garden).plots; return isSlot(slot) && own(p, slot) && p[slot] && !p[slot].x && typeof p[slot].k === 'string' ? p[slot] : null; };

// ----- 過關 -----
/**
 * 過一關送種子：袋子已經 ≥ BAG_MAX 就不送（full: true）；今天（所有裝置加起來）已經送滿 PACKS_PER_DAY 包就不送。
 * 回 { garden, seed: 這次送了幾顆（0＝沒送）, full: 是不是因為袋子滿了沒送 }。dev 或 day 不合法時什麼都不送。
 */
export function giftOnRecord(garden, dev, day) {
    const g = garden || emptyGarden();
    if (!isDev(dev) || !isDay(day)) return { garden: g, seed: 0, full: false };
    const have = seedCount(g);
    if (have >= BAG_MAX) return { garden: g, seed: 0, full: true };
    if (givenToday(g, day) >= PACKS_PER_DAY) return { garden: g, seed: 0, full: false };
    const n = Math.min(SEED_PER_PACK, BAG_MAX - have), debt = Math.min(DEBT_PER_GIFT, Math.max(0, -seedSum(g))), out = clone(g), e = devEntry(out, dev);
    // 這台最後一次送的那天不是今天：舊的那一天收進 prev，今天從 prev 找回已經送過的（沒有就 0）。
    // 這樣時鐘往前再往回，不會讓同一個日曆日重新從 0 算。（可能被擠掉的日子，上面 givenToday 已經當送滿、走不到這裡。）
    if (e.day !== day) {

        const prev = e.prev.filter(p => p[0] !== e.day);
        if (e.day && e.today > 0) prev.push([e.day, e.today]);
        let back = 0;
        for (let i = prev.length - 1; i >= 0; i--) if (prev[i][0] === day) { back = prev[i][1]; prev.splice(i, 1); }
        prev.sort(byDay);
        // 超過 PREV_MAX 筆一律丟最舊的（不能先丟離今天遠的：那樣被擠掉的日子就不一定都比留下的舊，第 6 點的判斷會漏，量過會刷）
        e.prev = prev.length > PREV_MAX ? prev.slice(prev.length - PREV_MAX) : prev;
        e.today = back;
        e.day = day;
    }
    e.today += 1;
    e.n += 1;               // 這台寫自己這一份的序號：合併時 n 大的整組 (n, day, today, prev) 贏，不看日期
    e.got += n + debt;      // debt＝兩台離線種了同一顆留下的欠（Σ 是負的），每次最多補 DEBT_PER_GIFT 顆（多了會被兩台離線各補一遍刷上去）
    out.seeds[dev] = e;
    return { garden: out, seed: n, full: false };
}
/**
 * 每一朵還沒開的花長一階（g < STAGES－1 的 g＋1；開花了的、墓碑不動）。每過一關（記一次 Save.record）叫一次，跟每天的種子上限沒有關係。
 * 回 { garden, grew: 長了幾朵 }。沒有花要長時 garden 就是傳進來的那一份。
 */
export function growAll(garden) {
    const g = garden || emptyGarden(), p = parts(g).plots;
    let out = null, grew = 0;
    for (const slot of Object.keys(p)) {
        const e = p[slot];
        if (!e || e.x || typeof e.k !== 'string' || stageOf(e) >= STAGES - 1) continue;
        if (!out) out = clone(g);
        out.plots[slot] = Object.assign({}, e, { g: stageOf(e) + 1 });
        grew++;
    }
    return { garden: out || g, grew };
}

// ----- 種、拔 -----
// 時間戳：照一般是 now，而且一定比這一格上一筆（花或墓碑）大，同一台連種、連拔也排得出先後；
// 這樣就算這台的時鐘比同步來的資料慢，新的操作也還是贏過舊的（不會被拔掉的花復活、也不會被舊的花蓋掉新種的）。
const stampAfter = (now, old) => Math.max(1, Math.floor(Number(now)) || 0, old && old.at > 0 ? old.at + 1 : 0);

/**
 * 在 slot 種下一顆 kind。回 { garden, ok, why }；失敗時 garden 是傳進來的那一份。只寫 plots（袋子自然少一顆）；不動任何計數。
 * why：dev（裝置 id 不合法）、slot（不是格子編號）、kind（不是五種花）、taken（那一格有花）、noseed（袋子是空的）。
 */
export function plantAt(garden, dev, slot, kind, now) {
    const g = garden || emptyGarden(), fail = why => ({ garden: g, ok: false, why });
    if (!isDev(dev)) return fail('dev');
    if (!isSlot(slot)) return fail('slot');
    if (!flowerById(kind)) return fail('kind');
    if (plantAtSlot(g, slot)) return fail('taken');
    if (seedCount(g) < 1) return fail('noseed');
    const out = clone(g), old = own(g.plots || {}, slot) ? g.plots[slot] : null;
    out.plots[slot] = { k: kind, at: stampAfter(now, old), g: 0 };
    return { garden: out, ok: true, why: '' };
}
/**
 * 把 slot 那朵拔掉：留一個墓碑 { at, x: 1 }（合併時比種下去的那筆晚，所以不會復活）。種子自動還一顆（袋子＝Σ got － 活著的花）；不動任何計數。
 * 回 { garden, ok, why }；why：dev、slot、empty（那一格沒花）。
 */
export function pullAt(garden, dev, slot, now) {
    const g = garden || emptyGarden(), fail = why => ({ garden: g, ok: false, why });
    if (!isDev(dev)) return fail('dev');
    if (!isSlot(slot)) return fail('slot');
    const plant = plantAtSlot(g, slot);
    if (!plant) return fail('empty');
    const out = clone(g);
    out.plots[slot] = { at: stampAfter(now, plant), x: 1 };
    return { garden: out, ok: true, why: '' };
}

/** 過關的結果要寫幾行字（Daily.resultNotes 用）：gift＝{ seed, full, grew }，沒事回 ''。最多一行：「拿到一包種子，營地的花長大了」。
 *  （2026-12-28 從「花種」改成「種子」，跟營地裡隊員說的、面板上的「種子：N」一樣） */
export function giftNote(gift) {
    if (!gift || typeof gift !== 'object') return '';
    const bits = [];
    if (gift.seed > 0) bits.push('拿到一包種子');
    if (gift.full) bits.push('種子袋滿了');
    if (gift.grew > 0) bits.push('營地的花長大了');
    return bits.join('，');
}
