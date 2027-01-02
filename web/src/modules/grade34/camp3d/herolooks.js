// 3D 探險隊員（camp3d/hero3d.js）的造型表：衣櫃（avatar/wardrobe.js）裡每一樣東西，在 3D 裡用什麼形狀、什麼顏色做。
// 純資料＋純函式，不 import 任何東西，Node 可以直接載。
// kind＝hero3d.js 裡哪一種做法；其他欄位都是顏色（0xRRGGBB）或形狀的數字。
// 衣櫃多了一樣東西，這裡沒對上的話 missingLooks() 會講。
//
// 顏色是照原圖（web/src/modules/grade34/art/*.jpg）挑的；髮色、膚色跟 wardrobe.js 的 tint 一樣，第一個（插畫本來的顏色）照 paintedspec.js 的 HAIR_REF／SKIN_REF。

export const HERO_LOOKS = {
    hair: {
        braids: { kind: 'braids', tie: 0xE8705F },        // 兩條辮子、中分的瀏海（girl_a.jpg，定稿的樣子）
        bob: { kind: 'bob' },                             // 妹妹頭：齊瀏海、兩邊到下巴（hair_bob.jpg）
        long: { kind: 'long', clip: 0xF2C14E }            // 長直髮：齊瀏海、垂到背後和胸前、右邊一個黃色髮夾（hair_long.jpg）
    },
    hairColor: {
        chestnut: { color: 0x92583F },
        black: { color: 0x3A3238 },
        brown: { color: 0x60402E },
        gold: { color: 0xE2B25C },
        red: { color: 0xC4543C },
        pink: { color: 0xEE96AA },
        blue: { color: 0x6496CD },
        purple: { color: 0x9673BE }
    },
    skin: {
        peach: { color: 0xFCD6B7 },
        brown: { color: 0xBE845E },
        light: { color: 0xFBE2CE },
        deep: { color: 0x8C5C40 },
        tan: { color: 0xE8B890 }
    },
    // sleeve：short 短袖、long 長袖（袖口 cuff）；body 衣服的顏色
    top: {
        tee: { kind: 'tee', sleeve: 'short', body: 0xA9D5EE },                                                 // 淺藍素色 T 恤
        stripe: { kind: 'stripe', sleeve: 'long', body: 0xD9564F, stripe: 0xF6EBCB, bands: 7 },                // 紅白橫條紋長袖
        hoodie: { kind: 'hoodie', sleeve: 'long', body: 0x7BA05B, trim: 0x6A8E4D, string: 0xF3EBD6 },          // 綠色運動衫：口袋、帽子、兩條繩子
        vest: { kind: 'vest', sleeve: 'short', body: 0xBBA27A, under: 0xF4EACB, pocket: 0xA88E66, ring: 0x8C7556 }, // 卡其探險背心（四個口袋）套在米白 T 恤外面
        star: { kind: 'star', sleeve: 'short', body: 0x2F3E66, star: 0xF2C94C },                               // 深藍 T 恤＋黃星星
        volcano: { kind: 'polo', sleeve: 'short', body: 0xE89C4C, cuff: 0xD8873A, collar: 0x5A3B28, strap: 0x7A5134, buckle: 0xC9A45C }, // 橘色 POLO 衫、咖啡色領子、背包背帶
        forest: { kind: 'tunic', sleeve: 'long', body: 0x76A35A, cuff: 0x699352, collar: 0xF4E48A, belt: 0x7A4E2E, buckle: 0xC9A45C },   // 綠色長版上衣、黃色花瓣領、皮帶
        maze: { kind: 'shirt', sleeve: 'long', body: 0x5E7FA3, cuff: 0x4E6C8E, button: 0xC9A45C }              // 藍灰色襯衫：金釦子、胸口一個齒輪
    },
    bottom: {
        skirt: { kind: 'skirt', color: 0xF07F72, pleats: true, flare: 0.215, hem: -0.05 },                    // 珊瑚色百褶裙
        denim: { kind: 'skirt', color: 0x4F7FB0, pleats: false, flare: 0.205, hem: -0.045, waist: 0x44709F, button: 0xC9A45C }, // 牛仔裙：褲頭、金釦子
        shorts: { kind: 'shorts', color: 0x2F3F66, cuff: 0x40527F },                                           // 深藍短褲、褲管反摺
        green: { kind: 'shorts', color: 0x3F7A4C, belt: 0x8A5A34, buckle: 0xC9A45C }                           // 綠短褲＋咖啡色皮帶
    },
    shoes: {
        sneaker: { kind: 'sneaker', color: 0xF7F4EC, sole: 0xCFC7BC, sock: 0xFFFFFF },                        // 白襪白布鞋
        boots: { kind: 'boots', color: 0x8C5A3A, sole: 0x5A3A26, lace: 0xD9B98C, sock: 0xFFFFFF },            // 咖啡色綁帶短靴
        rain: { kind: 'rain', color: 0xD9483B, sole: 0xB33A30, sock: 0xFFFFFF }                                // 紅色雨靴
    },
    hat: {
        none: { kind: null },
        cap: { kind: 'cap', color: 0xE46A5A },                                                                  // 紅色棒球帽
        volcano: { kind: 'helmet', color: 0xE08A3E, band: 0x6B4A2E, lens: 0x3B4A55, rim: 0xC9A45C },          // 橘色登山頭盔＋護目鏡
        forest: { kind: 'feather', color: 0x6F9E55, band: 0x557E43, feather: 0xEFEFEA, quill: 0xB9B9B2 },      // 綠色尖頂帽＋白羽毛
        maze: { kind: 'safari', color: 0xD6BE88, band: 0x46638C }                                              // 米色寬邊探險帽＋藍帶子
    }
};

/** 每一類認不得的時候用哪一個（跟 wardrobe.js 的 DEFAULT_LOOK 一樣）。 */
export const HERO_DEFAULT = { hair: 'braids', hairColor: 'chestnut', skin: 'peach', top: 'tee', bottom: 'skirt', shoes: 'sneaker', hat: 'none' };
export const HERO_SLOTS = Object.keys(HERO_DEFAULT);

/** 補齊造型：認不得的 id 換回預設（不丟錯）。 */
export function resolveLook(look) {
    const out = {};
    for (const slot of HERO_SLOTS) {
        const id = look && typeof look === 'object' ? look[slot] : undefined;
        out[slot] = Object.prototype.hasOwnProperty.call(HERO_LOOKS[slot], id) ? id : HERO_DEFAULT[slot];
    }
    return out;
}

/** 那一樣的 3D 做法。 */
export function lookSpec(slot, id) {
    const table = HERO_LOOKS[slot] || {};
    return Object.prototype.hasOwnProperty.call(table, id) ? table[id] : table[HERO_DEFAULT[slot]];
}

/**
 * 衣櫃裡有、這裡沒對到的東西（'類別:id' 的陣列，要是空的）。
 * wardrobe 可以給 wardrobe.js 整個模組（會拿它的 WARDROBE），或直接給 WARDROBE 那個物件。
 */
export function missingLooks(wardrobe) {
    const table = wardrobe && wardrobe.WARDROBE ? wardrobe.WARDROBE : wardrobe || {};
    const out = [];
    for (const slot of Object.keys(table)) {
        for (const item of table[slot] || []) {
            if (!HERO_LOOKS[slot] || !Object.prototype.hasOwnProperty.call(HERO_LOOKS[slot], item.id)) out.push(slot + ':' + item.id);
        }
    }
    return out;
}
