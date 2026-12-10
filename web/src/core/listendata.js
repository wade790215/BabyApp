// 「聽小熊說」的題目。一筆題型一種玩法；畫面（screens/listen.js）只照這裡的資料做，裡面沒有任何一樣東西的名字。
// 難度有兩條軸（研究 docs/research/2026-12-10-聽指令做事.md 第 3.1 節）：幾步（steps）× 每一步幾個關鍵字（kind）。
// 兩條不要一起加難。畫面上那顆「幾個點」的鈕篩的是 steps；kind 現在只有 'plain'（之後的位置、大小是另一顆鈕的事）。
// 一個詞算不算關鍵字，看桌上有沒有別的可選：所以一步的題目桌上還是三樣。
//
// 之後要加的（這次只留格式，畫面還不會做；規格 docs/specs/2026-12-10-聽小熊說.md 第 4 節）：
//
// 第二階：位置（kind 'where'）。桌上多一個盒子；where 列出可以出的位置，每題隨機挑一個。
//   { id: 'put1', steps: 1, kind: 'where', set: 'fruits', round: 4, table: { items: 3, box: true },
//     plan: [{ act: 'put', target: 'pick', where: ['in', 'on'] }] }
//   ListenActs.put = { receiver: 'box', say: { only: ['listen_put', '{item}', '{where}'] },
//                      where: { in: 'listen_in_box', on: 'listen_on_box' } }
//
// 第二階：大小（kind 'size'）。twin＝目標那張卡上桌兩次，一大一小，第三樣是別的卡——「大的」才是關鍵字。
//   { id: 'big1', steps: 1, kind: 'size', set: 'fruits', round: 4, table: { items: 3, twin: true },
//     plan: [{ act: 'give', target: 'pick', size: ['big', 'small'] }] }
//
// 第三階：三步順序（kind 'routine'）。同一個畫面換一組固定的場景物件，不是從卡片組挑；順序固定、位置隨機。
//   { id: 'wash3', steps: 3, kind: 'routine', scene: 'sink', round: 1,
//     things: [{ id: 'tap', art: [...], name: 'listen_thing_tap' }, …],
//     plan: [{ act: 'use', thing: 'tap' }, { act: 'use', thing: 'soap' }, { act: 'use', thing: 'towel' }] }
//
// 台詞的鍵（listen_give／listen_first／listen_then）在 tools/prompts.csv，聲音檔是 audio/prompts/ 同名的檔；
// 改了這裡的鍵，那兩邊要一起改。
import { DeckLibrary } from './data.js';

/** 記「選了幾步」的鑰匙。這是偏好（大人或小孩按了那顆鈕），不是小孩做對做錯的紀錄。 */
export const LISTEN_STEPS_KEY = 'babyapp.listen.steps';
export const LISTEN_DEFAULT_STEPS = 1;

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
 * 每一種動作怎麼說。'{item}' 換成那樣東西的卡名（card.localizedVoice，家長錄過的會自動用上），其他的是台詞鍵。
 * 四種位置：only（整題只有一步）、first（第一步）、then（中間的）、last（最後一步）。
 * 兩步以上念整句時，畫面會在每一步中間插一小段停頓。中英文語序一樣（前綴＋卡名），所以只有一份。
 * receiver：給誰（'bear'＝小熊和牠腳邊的盤子）。
 */
export const ListenActs = {
    give: {
        receiver: 'bear',
        say: {
            only: ['listen_give', '{item}'],     // 給我｜蘋果
            first: ['listen_first', '{item}'],   // 先給我｜蘋果
            then: ['listen_then', '{item}'],     // 再給我｜香蕉
            last: ['listen_then', '{item}']      // 三步做好之後這裡會換成「最後給我」
        }
    }
};

/**
 * 題型。steps＝幾步（鈕上的點數）；kind＝關鍵字那條軸；set＝ListenSets 的哪一組；round＝一輪幾題；
 * table.items＝桌上放幾樣；plan＝每一步做什麼（target 'pick'＝從桌上挑一樣當目標）。
 */
export const ListenTasks = [
    { id: 'give1', steps: 1, kind: 'plain', set: 'fruits', round: 4, table: { items: 3 }, plan: [{ act: 'give', target: 'pick' }] },
    { id: 'give2', steps: 2, kind: 'plain', set: 'fruits', round: 4, table: { items: 3 },
        plan: [{ act: 'give', target: 'pick' }, { act: 'give', target: 'pick' }] }
];

/** 畫面現在會做的題型（kind 'plain'、動作是 ListenActs 裡有的）。 */
export function listenTasks() {
    return ListenTasks.filter(task => task.kind === 'plain' && task.plan.every(step => ListenActs[step.act]));
}

/** 那顆鈕可以選幾步：題型裡出現過的 steps，由小到大。 */
export function listenLevels() {
    return [...new Set(listenTasks().map(task => task.steps))].sort((a, b) => a - b);
}

/** 幾步的那一種題型；沒有就回 null。 */
export function listenTaskFor(steps) {
    return listenTasks().find(task => task.steps === steps) || null;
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
