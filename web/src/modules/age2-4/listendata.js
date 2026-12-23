// 「聽小熊說」的題目。一筆題型一種玩法；畫面（modules/age2-4/screens/listen.js）只照這裡的資料做，裡面沒有任何一樣東西的名字。
// 難度有兩條軸（研究 docs/research/2026-12-10-聽指令做事.md 第 3.1 節）：幾步（steps）× 每一步幾個關鍵字（kind）。
// 兩條不要一起加難：大小、位置的題型都只有一步。
// 畫面上兩顆鈕（都要按住）：「幾個點」的那顆篩 steps，另一顆換 kind（給 → 大小 → 位置 → 給）。
// 一個詞算不算關鍵字，看桌上有沒有別的可選：所以一步的題目桌上還是三樣。
//
// kind 'size'（大小，2026-12-13）：「給我大的蘋果」。table.twin＝目標那張卡上桌兩次，一大一小，第三樣是別的卡；
//   table.other 決定第三樣多大：'same'＝跟題目要的一樣大（大蘋果、小蘋果、大香蕉——「蘋果」「大的」兩個詞都要聽才選得對），
//   'opposite'＝相反（只要聽「大的」就選得對，覺得太難改這個）。plan 那一步的 size 列出可以出的大小，一輪平均分。
// kind 'where'（位置，2026-12-13）：「幫我把蘋果放進箱子裡」。table.box＝桌子旁邊多一個箱子、盤子收起來；
//   plan 那一步的 where 列出可以出的位置（'in' 裡面、'on' 上面），一輪平均分。
// 規格 docs/specs/2026-12-13-聽小熊說位置大小與顏色分類.md。
//
// 之後要加的（這次只留格式，畫面還不會做；規格 docs/specs/2026-12-10-聽小熊說.md 第 4 節）：
//
// 第三階：三步順序（kind 'routine'）。同一個畫面換一組固定的場景物件，不是從卡片組挑；順序固定、位置隨機。
//   { id: 'wash3', steps: 3, kind: 'routine', scene: 'sink', round: 1,
//     things: [{ id: 'tap', art: [...], name: 'listen_thing_tap' }, …],
//     plan: [{ act: 'use', thing: 'tap' }, { act: 'use', thing: 'soap' }, { act: 'use', thing: 'towel' }] }
//
// 台詞的鍵（listen_give／listen_first／listen_then／listen_big／listen_small／listen_put／listen_in_box／listen_on_box）
// 在 tools/prompts.csv，聲音檔是 audio/prompts/ 同名的檔；改了這裡的鍵，那兩邊要一起改。
// 聲音檔還沒做的那一段會自己跳過（只念剩下的），家長在錄音室錄了就用錄的。
import { DeckLibrary } from '../../core/data.js';

/** 記「選了幾步」的鑰匙。這是偏好（大人或小孩按了那顆鈕），不是小孩做對做錯的紀錄。 */
export const LISTEN_STEPS_KEY = 'babyapp.listen.steps';
export const LISTEN_DEFAULT_STEPS = 1;

/** 記「選了哪一種題型」的鑰匙。一樣是偏好；不會自己變難。 */
export const LISTEN_KIND_KEY = 'babyapp.listen.kind';
export const LISTEN_DEFAULT_KIND = 'plain';

/**
 * 題型那顆鈕的順序，和鈕上畫什麼（沒有字）：
 * art＝[資料夾, 圖名]（assets.art 的那種）；pair＝一大一小兩顆圓。
 */
export const ListenKinds = [
    { id: 'plain', icon: { art: ['ui', 'plate'] } },
    { id: 'size', icon: { pair: true } },
    { id: 'where', icon: { art: ['ui', 'listen_box_front'] } }
];

/** 關鍵字換成哪一句台詞：'{size}'、'{where}' 會換成這裡的鍵。 */
export const ListenWords = {
    size: { big: 'listen_big', small: 'listen_small' },
    where: { in: 'listen_in_box', on: 'listen_on_box' }
};

/** 桌上的東西從哪一組卡來，一題做完、一輪做完怎麼收。 */
export const ListenSets = {
    fruits: {
        decks: ['fruits'],
        exclude: [],               // 不出的卡（小孩還不認得的可以先放這裡）
        apart: [],                 // 長得太像、不要同時上桌的兩張：[['fruit_orange', 'fruit_mango']]
        finish: 'eat',             // 'eat'：盤子上的東西飛進嘴裡咔滋；'putAway'：往上跳、淡掉（不是食物的組用）
        taskLine: 'prompt_yummy',  // 一題做完，接在最後一個卡名後面那一句
        roundLine: 'prompt_full'   // 一輪做完那一句
    }
};

/**
 * 每一種動作怎麼說。'{item}' 換成那樣東西的卡名（card.localizedVoice，家長錄過的會自動用上），
 * '{size}'／'{where}' 換成 ListenWords 裡那個詞的台詞鍵，其他的是台詞鍵。
 * say 的四種位置：only（整題只有一步）、first（第一步）、then（中間的）、last（最後一步）。
 * 兩步以上念整句時，畫面會在每一步中間插一小段停頓。中英文語序一樣（前綴＋詞＋卡名），所以只有一份。
 * sized：那一步有指定大小時用這一份（沒有的位置退回 say）。
 * done：一題做完那一句。null＝照舊念（大小＋）卡名＋那一組的 taskLine；有寫就照寫的念。
 * receiver：給誰（'bear'＝小熊和牠腳邊的盤子；'box'＝箱子的裡面或上面）。
 */
export const ListenActs = {
    give: {
        receiver: 'bear',
        say: {
            only: ['listen_give', '{item}'],     // 給我｜蘋果
            first: ['listen_first', '{item}'],   // 先給我｜蘋果
            then: ['listen_then', '{item}'],     // 再給我｜香蕉
            last: ['listen_then', '{item}'],     // 兩步的第二步：再給我｜香蕉
            lastOfMany: ['listen_last', '{item}'] // 三步以上的最後一步：最後給我｜葡萄（聲音檔還沒做就退回 last）
        },
        sized: { only: ['listen_give', '{size}', '{item}'] },   // 給我｜大的｜蘋果
        done: null
    },
    put: {
        receiver: 'box',
        say: { only: ['listen_put', '{item}', '{where}'] },      // 幫我把｜蘋果｜放進箱子裡
        done: ['{item}', '{where}']                               // 蘋果｜放進箱子裡（重複用題目那兩段）
    }
};

/**
 * 題型。steps＝幾步（鈕上的點數）；kind＝關鍵字那條軸（ListenKinds 的 id）；set＝ListenSets 的哪一組；round＝一輪幾題；
 * table.items＝桌上放幾樣（twin、other、box 見檔頭）；plan＝每一步做什麼（target 'pick'＝從桌上挑一樣當目標；
 * size／where＝這一步可以出的大小／位置）。
 * 題型上可以寫 finish、taskLine、roundLine 蓋過那一組（ListenSets）的值。
 */
export const ListenTasks = [
    { id: 'give1', steps: 1, kind: 'plain', set: 'fruits', round: 4, table: { items: 3 }, plan: [{ act: 'give', target: 'pick' }] },
    { id: 'give2', steps: 2, kind: 'plain', set: 'fruits', round: 4, table: { items: 3 },
        plan: [{ act: 'give', target: 'pick' }, { act: 'give', target: 'pick' }] },
    // 三步（2026-12-23，給 3～4 歲；步數鈕裡多一檔，不是預設）：桌上四樣，三樣要給、一樣不用
    { id: 'give3', steps: 3, kind: 'plain', set: 'fruits', round: 4, table: { items: 4 },
        plan: [{ act: 'give', target: 'pick' }, { act: 'give', target: 'pick' }, { act: 'give', target: 'pick' }] },
    { id: 'size1', steps: 1, kind: 'size', set: 'fruits', round: 4, table: { items: 3, twin: true, other: 'same' },
        plan: [{ act: 'give', target: 'pick', size: ['big', 'small'] }] },
    // 放進箱子的東西不吃（往上跳、淡掉）；一輪收尾借分類的「全部放好了！」
    { id: 'put1', steps: 1, kind: 'where', set: 'fruits', round: 4, table: { items: 3, box: true },
        finish: 'putAway', roundLine: 'sort_done',
        plan: [{ act: 'put', target: 'pick', where: ['in', 'on'] }] }
];

/** 畫面現在會做的題型：kind 在 ListenKinds 裡，而且每一步的動作都是 ListenActs 裡有的。 */
export function listenTasks() {
    return ListenTasks.filter(task => ListenKinds.some(kind => kind.id === task.kind) && task.plan.every(step => ListenActs[step.act]));
}

/** 題型那顆鈕可以選哪幾種：有題目可以做的那幾種，照 ListenKinds 的順序。 */
export function listenKinds() {
    const tasks = listenTasks();
    return ListenKinds.filter(kind => tasks.some(task => task.kind === kind.id)).map(kind => kind.id);
}

/** 這種題型那顆「幾個點」的鈕可以選幾步：出現過的 steps，由小到大。 */
export function listenLevels(kind) {
    return [...new Set(listenTasks().filter(task => task.kind === kind).map(task => task.steps))].sort((a, b) => a - b);
}

/** 這種題型、幾步的那一筆；沒有就回 null。 */
export function listenTaskFor(kind, steps) {
    return listenTasks().find(task => task.kind === kind && task.steps === steps) || null;
}

/** 某一組可以上桌的卡：有圖、不在 exclude 裡。這裡什麼都不存。 */
export function listenCards(setId) {
    const set = ListenSets[setId];
    if (!set) return [];
    const cards = [];
    for (const deckId of set.decks) {
        const deck = DeckLibrary.find(deckId);
        if (!deck) {
            console.warn('[BabyApp] 聽小熊說要的卡片組不在：' + deckId);
            continue;
        }
        for (const card of deck.cards) {
            if (card && card.hasImage && !set.exclude.includes(card.id)) cards.push(card);
        }
    }
    return cards;
}
