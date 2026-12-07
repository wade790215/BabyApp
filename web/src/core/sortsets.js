// 「分類」那個畫面用的資料：哪幾組卡片拿來當類別、哪幾張卡不出。
// 畫面（screens/sort.js）只叫 SortSettings.current，所以之後要讓家長在設定頁選組合，只動這一支和設定頁。
//
// 當類別的組要「放哪一邊只有一個答案」：
//   動物、水果、交通工具可以；工程車不跟交通工具配（卡車和砂石車幾乎一樣）；
//   生活用品、身體、顏色、形狀不拿來當類別（理由在 docs/specs/2026-12-07-分類.md 第 2 節）。
import { DeckLibrary } from './data.js';

/** 可以選的組合。現在只有一種；畫面兩類、三類都排得下（三類每輪每類兩張）。 */
export const SORT_SETS = [
    { id: 'animals_fruits', decks: ['animals', 'fruits'] }
];

/** 不出的卡：會有「兩邊都說得通」的（番茄常被當成蔬菜）。 */
export const SORT_EXCLUDED = ['fruit_tomato'];

export const SortSettings = {
    /**
     * 現在的組合：{ id, decks: [Deck…] }。有哪一組卡不在（或沒有圖）就回 null，畫面會是空的。
     * 這裡什麼都不存：不記小孩放了幾張、對了幾次。
     */
    get current() {
        const set = SORT_SETS[0];
        const decks = set.decks.map(id => DeckLibrary.find(id));
        if (decks.some(deck => !deck || sortableCards(deck).length === 0)) {
            console.warn('[BabyApp] 分類要的卡片組不在：' + set.decks.join('、'));
            return null;
        }
        return { id: set.id, decks };
    }
};

/** 這一組裡可以拿來出題的卡：有圖、不在排除名單上。 */
export function sortableCards(deck) {
    return deck.cards.filter(card => card && card.hasImage && !SORT_EXCLUDED.includes(card.id));
}
