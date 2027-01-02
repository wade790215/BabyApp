// 探險隊員（人形角色）可以換的東西。純資料，不 import 任何東西，Node 可以直接測。
// 隊員是手繪插畫切片接骨架的（avatar/painted.js）；每一樣從哪一張圖、怎麼切在 avatar/paintedspec.js（id 對得上才穿得到）。
// 這裡只管有哪些、叫什麼、髮色膚色調成什麼顏色、怎麼解鎖。
//
// 解鎖（先照預設做，等使用者決定）：一般的東西一開始就有；每座島有兩件主題裝備（帽子、上衣），
// 那座島過了第 2、4 關各開一件——只看有沒有過關，不看幾顆星（免得為了衣服回頭刷星星）。
// 沒有抽獎、沒有錢。

export const SLOTS = [
    { id: 'hair', title: '髮型' },
    { id: 'hairColor', title: '髮色' },
    { id: 'skin', title: '膚色' },
    { id: 'top', title: '上衣' },
    { id: 'bottom', title: '下身' },
    { id: 'shoes', title: '鞋子' },
    { id: 'hat', title: '帽子' }
];

const need = (game, level) => ({ game, level });   // level 是第幾關（從 1 算）

export const WARDROBE = {
    hair: [
        { id: 'braids', name: '辮子' },
        { id: 'bob', name: '妹妹頭' },
        { id: 'long', name: '長直髮' }
    ],
    // 髮色、膚色：插畫上本來的顏色是第一個（tint 沒寫＝不調）；其他的是程式照這個顏色調的
    hairColor: [
        { id: 'chestnut', name: '栗子' },
        { id: 'black', name: '黑', tint: 0x3A3238 },
        { id: 'brown', name: '深咖啡', tint: 0x60402E },
        { id: 'gold', name: '金', tint: 0xE2B25C },
        { id: 'red', name: '紅', tint: 0xC4543C },
        { id: 'pink', name: '粉紅', tint: 0xEE96AA },
        { id: 'blue', name: '藍', tint: 0x6496CD },
        { id: 'purple', name: '紫', tint: 0x9673BE }
    ],
    // 膚色故意不照淺到深排
    skin: [
        { id: 'peach', name: '' },
        { id: 'brown', name: '', tint: 0xBE845E },
        { id: 'light', name: '', tint: 0xFBE2CE },
        { id: 'deep', name: '', tint: 0x8C5C40 },
        { id: 'tan', name: '', tint: 0xE8B890 }
    ],
    top: [
        { id: 'tee', name: 'T 恤' },
        { id: 'stripe', name: '條紋衫' },
        { id: 'hoodie', name: '綠色運動衫' },
        { id: 'vest', name: '探險背心' },
        { id: 'star', name: '星星衣' },
        { id: 'volcano', name: '火山探險衣', need: need('make', 4) },
        { id: 'forest', name: '森林精靈衣', need: need('glyph', 4) },
        { id: 'maze', name: '機關工作服', need: need('route', 4) }
    ],
    bottom: [
        { id: 'skirt', name: '百褶裙' },
        { id: 'denim', name: '牛仔裙' },
        { id: 'shorts', name: '短褲' },
        { id: 'green', name: '綠短褲' }
    ],
    shoes: [
        { id: 'sneaker', name: '白布鞋' },
        { id: 'boots', name: '靴子' },
        { id: 'rain', name: '雨靴' }
    ],
    hat: [
        { id: 'none', name: '不戴' },
        { id: 'cap', name: '棒球帽' },
        { id: 'volcano', name: '登山頭盔', need: need('make', 2) },
        { id: 'forest', name: '羽毛帽', need: need('glyph', 2) },
        { id: 'maze', name: '探險帽', need: need('route', 2) }
    ]
};

export const DEFAULT_LOOK = { hair: 'braids', hairColor: 'chestnut', skin: 'peach', top: 'tee', bottom: 'skirt', shoes: 'sneaker', hat: 'none' };

export function findItem(slot, id) {
    const list = WARDROBE[slot] || [];
    return list.find(i => i.id === id) || null;
}

/** 把存起來的造型補齊、認不得的換回預設（不丟錯）。 */
export function cleanLook(look) {
    const out = {};
    for (const slot of SLOTS) {
        const id = look && typeof look === 'object' ? look[slot.id] : null;
        out[slot.id] = findItem(slot.id, id) ? id : DEFAULT_LOOK[slot.id];
    }
    return out;
}

/** 這一樣開了沒。cleared(game) 回那個遊戲從第一關起連續過了幾關。 */
export function isUnlocked(item, cleared) {
    return !item.need || cleared(item.need.game) >= item.need.level;
}

/** 還鎖著的話，一句話講怎麼開。 */
export function unlockHint(item, gameTitle) {
    return item.need ? '過了「' + gameTitle(item.need.game) + '」第 ' + item.need.level + ' 關就會打開' : '';
}
