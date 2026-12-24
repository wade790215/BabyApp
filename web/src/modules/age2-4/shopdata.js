// 水果店（modules/age2-4/screens/shop.js）的資料：哪一組卡上架、一輪出哪些單子、台詞怎麼接。畫面那支裡沒有任何一樣東西、一句話的名字。
//
// 玩法（2026-12-15，使用者定的）：小熊是客人，說「我要兩顆蘋果，還有一根香蕉」；小孩把水果一顆一顆拖（或點）進籃子。
// 數量要對小熊才收：少了，牠把單子再說一次（兩次之後缺的自己飛進去）；多了，牠說「好多喔」、多的跳回架子上再收。
// 沒有錢、沒有分數、沒有對錯的聲音；一樣只出一個或兩個。什麼都不存（只記「一次買幾種」那顆鈕選了什麼）。
//
// 位置表（modules/age2-4/routinerig.js 的 shop[店的 id]，工具 python tools/paper-scenes.py shop 畫的）slots 的順序是固定的：
//   slots[0 .. crates-1] 架子的每一格、slots[crates] 放籃子的小木台（籃子站在它的上緣）。
import { DeckLibrary } from '../../core/data.js';
import * as assets from '../../core/assets.js';
import { measureOf } from './measures.js';

export const SHOP_KINDS_KEY = 'babyapp.shop.kinds';   // 偏好：一張單子最多買幾種（1＝每次只買一種）
export const SHOP_DEFAULT_KINDS = 2;
export const ShopLevels = [1, 2, 3];                  // 家下面那顆長按的鈕輪流（鈕上幾個點＝最多幾種）；三種是 2026-12-23 給 3～4 歲加的，不是預設

export const ShopStalls = {
    fruit: {
        decks: ['fruits'], exclude: [],
        crates: 6,                 // 架上幾格（一格一種）
        stock: 3,                  // 每一格放幾顆：要比單子上最多的數量多，小孩才有得「多給」
        // 一輪的每一張單子：每一行是一種水果要幾個（哪一種是畫面隨機挑的；同一張單子不重複）。鍵＝「最多幾種」那顆鈕的值
        orders: {
            1: [[1], [2], [1], [2]],
            2: [[1], [2], [1, 1], [2, 1]],
            3: [[1, 1], [2, 1], [1, 1, 1], [2, 1, 1]]
        },
        basket: ['sort_basket_back', 'sort_basket_front'],   // ui/ 底下的兩層圖（跟分類的籃子同一個）
        // 台詞：open 開頭、item 每一種（'{count}'＝「兩顆」這種數量＋量詞，沒有檔就只念數字；'{number}'＝數字；'{item}'＝卡名，
        // 家長錄過的會自動用上；'xxx_{n}'＝把 {n} 換成數字的台詞鍵）、join 兩種中間、last 最後一種（沒寫或那個檔還沒做就用 item）
        ask: {
            zh: { open: ['shop_want'], item: ['{count}', '{item}'], join: ['shop_and'] },
            en: { open: [], item: ['{item}', '{number}'], join: ['shop_and'], last: ['{item}', 'shop_please_{n}'] }
        },
        thanks: ['shop_thanks'], many: ['shop_many'], bye: ['shop_bye']
    }
};

/**
 * 這間店上架的卡：[{ card, deckId }]（有圖、不在 exclude 裡的）。
 * 量詞的聲音檔還沒做的卡不上架：小熊說不出「兩片」，只念得出「二、西瓜」，聽起來是錯的。聲音檔做好就自己回到架上。
 */
export function shopCards(id) {
    const stall = ShopStalls[id];
    if (!stall) return [];
    const out = [];
    for (const deckId of stall.decks) {
        const deck = DeckLibrary.find(deckId);
        if (!deck) {
            console.warn('[BabyApp] 水果店要的卡片組不在：' + deckId);
            continue;
        }
        for (const card of deck.cards) {
            if (!card || !card.hasImage || stall.exclude.indexOf(card.id) >= 0) continue;
            const measure = measureOf(card, deckId);
            if (!measure || !assets.prompt('num_1_' + measure)) continue;
            out.push({ card, deckId });
        }
    }
    return out;
}
