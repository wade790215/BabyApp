// 「分類」那個畫面用的資料：有哪幾種組合、每一種組合有哪幾類、每一類出哪些卡、哪幾張不出。
// 畫面（modules/age2-4/screens/sort.js）只叫 SortSettings，裡面沒有任何一張卡、任何一類的名字。
//
// 一類可以是「一組卡片」，也可以是「一個顏色」；交給畫面的形狀一樣（下面的 deckCategory／colorCategory）：
//   { id, localizedName, themeColor, cover, swatch, cards, answerVoice }
//   cover＝籃子圓章上那張圖；swatch＝這一類是一個顏色的話就是那個顏色（數字，組合鈕上畫一顆圓），不是就 null；
//   cards＝可以出題的卡（有圖、不在 exclude）；answerVoice＝接在卡名後面那一句（「是水果！」「是紅色的！」）。
//
// 用卡片組當類別的要「放哪一邊只有一個答案」：
//   動物、水果、交通工具可以；工程車不跟交通工具配（卡車和砂石車幾乎一樣）；
//   生活用品、身體、形狀不拿來當類別（理由在 docs/specs/2026-12-07-分類.md 第 2 節）。
// 用顏色分的（2026-12-13）：一類裡故意混不同種的東西（蘋果、消防車），小孩看的才是「顏色」不是種類。
//   只收「整件就是那個顏色」的卡——三色的球、橘色的推土機、芒果、桃子、鳳梨、獅子都不收（兩邊都說得通）。
//   現有的卡湊不出藍和綠，所以是紅／黃。規格 docs/specs/2026-12-13-聽小熊說位置大小與顏色分類.md。
//
// 現在是哪一種組合記在這台裝置（SORT_SET_KEY）：那是「大人按了那顆鈕」的偏好，不是小孩放對放錯的紀錄。
// 不會自己換、也不要每輪輪流換：同一批卡換規則分，是三歲小孩出了名做不到的事。
import { DeckLibrary, Prompts, ColorPalette } from '../../core/data.js';
import { prefs } from '../../core/settings.js';
import { ageDefault } from './agelevels.js';

/** 一輪幾張（每一類一樣多：兩類各三、三類各二）。畫面也用這個數。 */
export const SORT_ROUND_CARDS = 6;

/**
 * 可以選的組合，第一個是預設。畫面兩類、三類都排得下。
 *   decks：每一類是一組卡片；exclude＝這個組合不出的卡（番茄常被當成蔬菜，放哪邊都說得通）。
 *   colors：每一類是一個顏色；colorCard＝圓章用哪張顏色卡的圖、名稱和（聲音檔做好之前的）那一句也用它的；
 *           line＝接在卡名後面那一句的台詞鍵；cards＝這個顏色出哪幾張。
 */
export const SORT_SETS = [
    { id: 'animals_fruits', decks: ['animals', 'fruits'], exclude: ['fruit_tomato'] },
    // 三類（2026-12-23，設定頁的 3～4 歲預設）：一輪六張每類兩張
    { id: 'animals_fruits_vehicles', decks: ['animals', 'fruits', 'vehicles'], exclude: ['fruit_tomato'] },
    { id: 'red_yellow', colors: [
        { id: 'red', colorCard: 'color_red', line: 'sort_is_red',
            cards: ['fruit_apple', 'fruit_strawberry', 'fruit_tomato', 'vehicle_car', 'vehicle_firetruck'] },
        { id: 'yellow', colorCard: 'color_yellow', line: 'sort_is_yellow',
            cards: ['fruit_banana', 'fruit_lemon', 'animal_duck', 'vehicle_bus',
                'construction_excavator', 'construction_roller', 'construction_crane'] }
    ] }
];

/** 記「選了哪一種組合」的鑰匙。 */
export const SORT_SET_KEY = 'babyapp.sort.set';

function findCard(id) {
    for (const deck of DeckLibrary.all) {
        const card = deck.cards.find(c => c && c.id === id);
        if (card) return card;
    }
    return null;
}

/** 一組卡片當一類。 */
function deckCategory(deckId, exclude) {
    const deck = DeckLibrary.find(deckId);
    if (!deck) return null;
    return {
        id: deck.id,
        get localizedName() { return deck.localizedName; },
        themeColor: deck.themeColor,
        cover: deck.cover,
        swatch: null,
        cards: deck.cards.filter(card => card && card.hasImage && !exclude.includes(card.id)),
        get answerVoice() { return Prompts.named('sort_is_' + deck.id); }
    };
}

/** 一個顏色當一類。圓章是那張顏色卡的圖放在白底上（拿那個顏色當底，紅顏料放在紅底上會糊成一片）。 */
function colorCategory(raw, exclude) {
    const chip = findCard(raw.colorCard);
    if (!chip || !chip.hasImage) return null;
    const cards = [];
    for (const id of raw.cards) {
        const card = findCard(id);
        if (!card || !card.hasImage) {
            console.warn('[BabyApp] 分類（' + raw.id + '）要的卡不在：' + id);
            continue;
        }
        if (!exclude.includes(id) && !cards.includes(card)) cards.push(card);
    }
    return {
        id: raw.id,
        get localizedName() { return chip.localizedName; },
        themeColor: 0xFFFFFF,
        cover: chip.image,
        swatch: ColorPalette.tryGet(raw.colorCard),
        cards,
        // 那一句的聲音檔還沒做（或家長沒錄）就退回念顏色卡的名字：「蘋果｜紅色」
        get answerVoice() { return Prompts.named(raw.line) || chip.localizedVoice; }
    };
}

/** 把一筆組合做成 { id, decks: [類別…] }；湊不出來（少了哪一組卡、哪一類的卡不夠一輪）回 null。 */
function build(set) {
    const exclude = set.exclude || [];
    const categories = set.decks
        ? set.decks.map(id => deckCategory(id, exclude))
        : (set.colors || []).map(raw => colorCategory(raw, exclude));
    if (categories.length < 2 || categories.some(category => !category)) return null;

    // 同一張卡不能在兩類裡：放哪邊都對就不是分類了。兩邊都拿掉
    const seen = new Map();
    for (const category of categories) {
        for (const card of category.cards) seen.set(card.id, (seen.get(card.id) || 0) + 1);
    }
    for (const category of categories) {
        const twice = category.cards.filter(card => seen.get(card.id) > 1);
        if (twice.length === 0) continue;
        console.warn('[BabyApp] 分類（' + set.id + '）這幾張卡同時在兩類裡，先不出：' + twice.map(card => card.id).join('、'));
        category.cards = category.cards.filter(card => seen.get(card.id) === 1);
    }

    const needed = Math.max(1, Math.floor(SORT_ROUND_CARDS / categories.length));
    if (categories.some(category => category.cards.length < needed)) return null;
    return { id: set.id, decks: categories };
}

const available = () => SORT_SETS.map(build).filter(Boolean);

export const SortSettings = {
    /** 現在湊得出來的組合的 id（照 SORT_SETS 的順序）。 */
    get ids() { return available().map(set => set.id); },

    /**
     * 現在的組合：{ id, decks: [類別…] }；一種都湊不出來回 null，畫面會是空的。
     * 鑰匙裡是認不得的值（或那一種現在湊不出來）就用第一種，而且不寫回去。
     * 這裡不記小孩放了幾張、對了幾次。
     */
    get current() {
        const sets = available();
        if (sets.length === 0) {
            console.warn('[BabyApp] 分類要的卡片組不在');
            return null;
        }
        const saved = prefs.getString(SORT_SET_KEY, '');
        // 沒寫過（或認不得）就照設定頁的年齡給預設（agelevels.js），還是找不到用第一種
        const preset = ageDefault(SORT_SET_KEY, '');
        return sets.find(set => set.id === saved) || sets.find(set => set.id === preset) || sets[0];
    },

    /** 換成某一種組合，記下來。認不得的 id 不動，回 false。 */
    select(id) {
        if (!this.ids.includes(id)) return false;
        prefs.set(SORT_SET_KEY, id);
        return true;
    },

    /** 換成下一種組合（最後一種的下一種是第一種），回新的 id；只有一種就不動。只有分類畫面那顆鈕會叫。 */
    next() {
        const ids = this.ids, now = this.current;
        if (!now || ids.length < 2) return now ? now.id : null;
        const id = ids[(ids.indexOf(now.id) + 1) % ids.length];
        prefs.set(SORT_SET_KEY, id);
        return id;
    }
};
