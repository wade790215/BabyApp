// 「發現」：每一關第一次過關帶回來的一樣東西，是營地的擺設（或一件衣服）、圖鑑的一頁、也是給大人接話的那一句。
// 有沒有拿到直接從星星算（那一關星星大於 0 就有），存檔不另外記，所以重玩、刷星星都不會多拿。
// 純函式，只 import 純資料（finddata.js），Node 可以直接測。內容怎麼寫在 finddata.js 開頭。
import { FIND_DATA, CHECKED } from './finddata.js';

export const FIND_LIMITS = { name: 6, fact: 40, ask: 30 };
export const ISLANDS = Object.keys(FIND_DATA);

function build() {
    const list = [];
    for (const game of ISLANDS) {
        FIND_DATA[game].forEach((row, i) => {
            const wear = row[1] && typeof row[1] === 'object' ? row[1].wear : null;
            const quiz = row[4] ? { q: row[4][0], choices: row[4][1].slice(), a: row[4][2] } : null;
            list.push({
                id: game + '-' + (i + 1), game, level: i + 1,            // level 從 1 算（跟衣櫃的 need.level 一樣）；Save 裡是從 0 算
                kind: wear ? 'wear' : 'deco', name: row[0], icon: wear ? '' : row[1],
                wear: wear ? { slot: wear[0], id: wear[1] } : null,
                fact: row[2], ask: row[3], quiz, checked: CHECKED[game] || ''
            });
        });
    }
    return list;
}
export const FINDS = build();

// 新存檔送的基本擺設：不屬於任何一關、不在 FINDS 裡（所以圖鑑、日記、考考你、「一共幾件」都不算它們；每過一關還是一定帶回一件新的）。
// 第一次進營地就擺在地上，讓一開始按「佈置」就有東西可以拖。id 用 camp- 開頭（不跟 `島-關` 的 id 撞，也符合存檔認的格式）。
// 事實是常識，checked 寫了就直接顯示（不用等大人看）。可以搬、可以收進背包，但不會被刪掉。
// 陣列故意不凍結：除錯可以清空來看「什麼都沒有」那一種畫面（規格外的用法，只有測試這樣做）。
export const STARTERS = [
    { id: 'camp-basket', game: 'camp', level: 0, kind: 'deco', name: '野餐籃', icon: '🧺', wear: null, fact: '籃子常用藤、竹子或柳條編成，輕輕的，又很耐用。', ask: '可以問問：野餐的時候你會帶什麼？', quiz: null, checked: '基本款', starter: true },
    { id: 'camp-flower', game: 'camp', level: 0, kind: 'deco', name: '小野花', icon: '🌼', wear: null, fact: '野花的種子會靠風、小蟲、鳥和水旅行，落在適合的地方才長得起來。', ask: '可以問問：你在哪裡看過野花？', quiz: null, checked: '基本款', starter: true },
    { id: 'camp-boots', game: 'camp', level: 0, kind: 'deco', name: '登山靴', icon: '🥾', wear: null, fact: '登山靴的底有一道一道的紋路，能抓住地面，走山路比較不容易滑。', ask: '可以問問：走山路要穿什麼鞋？', quiz: null, checked: '基本款', starter: true },
    // 2026-12-30 營地樂器 S5：點了開演奏畫面（itemacts.js 的 ITEM_PLAYS），不冒事實那一句。舊存檔下一次開營地會自己補上這兩件
    { id: 'camp-piano', game: 'camp', level: 0, kind: 'deco', name: '直立鋼琴', icon: '🎼', wear: null, fact: '按下琴鍵，鋼琴裡的小槌子就會敲琴弦，琴弦震動發出聲音。', ask: '可以問問：你最想彈哪一首歌？', quiz: null, checked: '基本款', starter: true },
    { id: 'camp-clarinet', game: 'camp', level: 0, kind: 'deco', name: '單簧管', icon: '🎶', wear: null, fact: '單簧管的吹嘴上有一片薄薄的簧片，吹氣的時候它會震動，才有聲音。', ask: '可以問問：你還認識哪些用吹的樂器？', quiz: null, checked: '基本款', starter: true }
];
// 全新存檔第一次進營地，這五件想擺的格子 [c, r]（帳篷前面、不在走路的主線上；放不下才找最近的空格，再放不下進背包）
export const STARTER_CELLS = { 'camp-basket': [10, 9], 'camp-flower': [12, 10], 'camp-boots': [14, 9], 'camp-piano': [8, 10], 'camp-clarinet': [10, 11] };

const BY_ID = {};
for (const f of FINDS) BY_ID[f.id] = f;
for (const f of STARTERS) BY_ID[f.id] = f;

export const findById = id => BY_ID[id] || null;
/** 那一關的發現（level0 從 0 算）；沒有就 null。 */
export const findFor = (game, level0) => BY_ID[game + '-' + (level0 + 1)] || null;
// 擺設測試模式（sandbox.js）：true＝每一件都算拿到了（不看星星）。只有 sandbox.js 開機時叫；平常一直是 false。
let ownAll = false;
export function ownEverything(on) { ownAll = !!on; }
/** 拿到了哪些。stars(game, level0) 回那一關幾顆星。 */
export const ownedFinds = stars => (ownAll ? FINDS.slice() : FINDS.filter(f => stars(f.game, f.level - 1) > 0));
/** 營地上會出現的擺設：基本款（還在 STARTERS 裡的）＋過關帶回來的擺設。圖鑑要看的是 ownedFinds，不是這個。 */
export const ownedDeco = stars => STARTERS.concat(ownedFinds(stars).filter(f => f.kind === 'deco'));
export const islandFinds = game => FINDS.filter(f => f.game === game);
/** 這座島還沒拿到的下一個（照關卡順序）；都拿到了回 null。 */
export function nextFind(game, stars) {
    if (ownAll) return null;
    for (const f of FINDS) if (f.game === game && !(stars(f.game, f.level - 1) > 0)) return f;
    return null;
}
/** 這一句事實可不可以給小孩看：大人看過（checked 有日期）才可以；draft 是「草稿也顯示」（?draft、?debug）。 */
export const factVisible = (find, draft) => !!(find && (find.checked || draft));
/** 可以拿來考的：拿到了、有題目、事實可以看。 */
export const quizFinds = (stars, draft) => ownedFinds(stars).filter(f => f.quiz && factVisible(f, draft));

/** 過關面板那一行：只在第一次過、或比上次多星星時有字（退步不講）。rec 是 Save.record 回的。 */
export function progressLine(rec) {
    if (!rec) return '';
    if (rec.first) return '第一次過這關！';
    if (rec.before > 0 && rec.stars > rec.before) return '上次 ' + '★'.repeat(rec.before) + ' → 這次 ' + '★'.repeat(rec.stars);
    return '';
}

/** 探險日記：照第一次過關的時間排（新的在前）；不知道時間的（舊存檔）收在 old。at(game, level0) 回毫秒。 */
export function diary(stars, at) {
    const dated = [], old = [];
    for (const f of ownedFinds(stars)) {
        const t = at(f.game, f.level - 1);
        (t > 0 ? dated : old).push({ find: f, at: t });
    }
    dated.sort((a, b) => b.at - a.at || (a.find.id < b.find.id ? -1 : 1));
    return { dated, old };
}
