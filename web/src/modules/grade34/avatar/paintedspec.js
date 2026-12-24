// 探險隊員的切法：每一張「整隻站好」的插畫怎麼切成片、關節在哪。座標是原圖的像素（896×1200，人站在正中間 x=448）。
// 每一張圖都是拿第一張（girl_a.jpg，角色定稿）當參考產的，姿勢幾乎一樣，所以關節共用一份；每張圖自己的只有衣服邊緣那幾條線。
// 每張圖只切它要給的那幾片：換髮型的圖穿素色 T 恤、換上衣的圖下身是珊瑚色的裙子、換下身的圖上衣是很短的 T 恤——要擦掉的東西都是固定的顏色。
// 這裡的 id 要跟 wardrobe.js 對得上（測試會對）。

const CX = 448;
const mirror = poly => poly.map(([x, y, r]) => (r === undefined ? [CX * 2 - x, y] : [CX * 2 - x, y, r])).reverse();

// 關節（左＝畫面的左邊）。右邊是鏡射的。
export const JOINTS = {
    ground: 1140, center: CX,
    waist: [CX, 700],
    neck: [CX, 322],
    shoulder: [336, 396], elbow: [303, 548],      // 肩膀＝手臂中心線的最上面（藏在上衣的肩角後面一點）。放在袖子和身體的接縫上的話，手一舉整隻手會甩到外面去
    hip: [403, 700], knee: [398, 890],
    armRest: 0.30,          // 圖上手臂本來就往外張這麼多（弧度）
    eyes: [[406, 236], [492, 236]], mouth: [449, 290]
};

const E = JOINTS.elbow, K = JOINTS.knee, S = JOINTS.shoulder;
const SHOULDER_R = 32;      // 上臂在肩膀多留這麼大一圈原圖，墊在身體後面；手怎麼轉，袖子和身體中間都不會露出縫
                            // （身體那一片不留：留了的話手一舉，那一圈會從肩角旁邊凸出來）
const url = name => new URL('../art/' + name, import.meta.url).href;

// 兩張圖都一樣的片：頭、腿
const head = {
    poly: [[250, 40], [646, 40], [646, 410], [522, 410], [522, 352], [510, 345], [504, 322], [480, 331], [448, 339], [416, 331], [392, 322], [386, 345], [374, 352], [374, 410], [250, 410]],
    drop: [{ colors: ['top'], below: 336, tol: 46 }]
};
const thighL = { poly: [[352, 802], [446, 802], [446, 893], [352, 893]], circles: [[K[0], K[1], 29]], stretchUp: [804, 690] };
const shinL = { poly: [[318, 884], [447, 884], [447, 1152], [318, 1152]], circles: [[K[0], K[1], 29]] };

function legs() {
    return {
        thighL, thighR: { poly: mirror(thighL.poly), circles: mirror(thighL.circles), stretchUp: thighL.stretchUp },
        shinL, shinR: { poly: mirror(shinL.poly), circles: mirror(shinL.circles) }
    };
}

const flip = fill => fill && fill.map(f => ({ poly: mirror(f.poly), at: [CX * 2 - f.at[0], f.at[1]] }));

function arms(upper, lower) {
    return {
        upperL: upper, upperR: { poly: mirror(upper.poly), circles: mirror(upper.circles), drop: upper.drop, fill: flip(upper.fill) },
        lowerL: lower, lowerR: { poly: mirror(lower.poly), circles: mirror(lower.circles), drop: lower.drop, fill: flip(lower.fill) }
    };
}

// 固定的顏色（[r,g,b]）：頭髮、皮膚本來的顏色（亮面、暗面）——調色、擦掉露出來的頭髮都用它
export const HAIR_REF = [[146, 88, 63], [120, 74, 54]];
export const SKIN_REF = [[252, 214, 183], [240, 190, 158]];

const TEE = [[448, 450], [330, 440], [345, 470], [530, 520]];       // 素色 T 恤（要擦掉的）取樣點
const CORAL = [[448, 700], [540, 720], [380, 650]];                 // 珊瑚色的裙子（要擦掉的）
const SKIN = [[448, 270], [400, 850], [400, 800], [448, 300]];

// 角色定稿：辮子、大腿、白襪白鞋從這一張來
const BASE = {
    url: url('girl_a.jpg'),
    seeds: [[400, 335], [496, 335]],
    palette: { top: TEE },
    parts: Object.assign({ head }, legs())
};
export const THIGHS = BASE;

function hairLook(file, poly) {
    return { url: url(file), palette: { top: TEE }, parts: { head: { poly: poly || head.poly, drop: [{ colors: ['top'], below: 336, tol: 48 }] } } };
}
// 長頭髮垂到胸前：頭那一片要往下多切兩條（中間脖子和胸口那一塊不要）
const LONG_POLY = [[250, 40], [646, 40], [646, 345], [580, 345], [580, 470], [556, 470], [556, 566], [494, 566], [494, 345], [480, 331], [448, 339], [416, 331], [402, 345], [402, 566], [340, 566], [340, 470], [316, 470], [316, 345], [250, 345]];

// 上衣：身體一片、兩隻手各兩片。底下那件珊瑚色的裙子、領口的皮膚擦掉（脖子骨架那邊會用現在的膚色補）。
// hem＝下襬切到哪；coralTol＝擦裙子的顏色放多寬（橘色的衣服跟珊瑚色很近，要收窄）；wide＝寬袖子（運動衫、長袖襯衫）；flare＝下襬比腰寬多少（長版的）
function topLook(file, hem, options = {}) {
    const wide = !!options.wide, flare = options.flare || 0;
    const body = wide
        ? [[398, 322], [416, 331], [448, 339], [480, 331], [498, 322], [548, 350], [552, 440], [566 + flare, hem - 46], [556 + flare, hem], [448, hem + 6], [340 - flare, hem], [330 - flare, hem - 46], [344, 440], [348, 350]]
        : [[412, 336], [420, 316], [476, 316], [484, 336], [534, 360], [533, 430], [546, 492], [556 + flare, hem], [448, hem + 12], [340 - flare, hem], [350, 492], [363, 430], [362, 360]];
    const upper = wide
        ? { poly: [[236, 330], [346, 350], [342, 440], [334, 540], [331, 562], [240, 534]], circles: [[E[0] - 4, E[1], 30], [S[0], S[1], SHOULDER_R]] }
        : options.short
            // 短袖：手臂只留中間那一條（袖口比手臂寬的那一圈布另外一片 sleeve，手舉起來時往手臂收，才不會變成一片翅膀）
            ? { poly: [[304, 352], [366, 358], [367, 430], [352, 492], [337, 558], [246, 530], [292, 478], [296, 420]], circles: [[E[0], E[1], 22], [S[0], S[1], 26]] }
            : { poly: [[240, 330], [366, 358], [367, 430], [352, 492], [337, 558], [246, 530]], circles: [[E[0], E[1], 22], [S[0], S[1], SHOULDER_R]] };
    const cloth = options.short ? { poly: [[240, 330], [366, 358], [367, 430], [352, 500], [240, 500]], drop: [{ colors: ['skin'], tol: 30 }] } : null;
    const lower = wide
        ? { poly: [[331, 562], [240, 534], [190, 640], [200, 770], [300, 770], [322, 640], [328, 600]], circles: [[E[0] - 4, E[1], 30]] }
        : { poly: [[337, 558], [246, 530], [190, 640], [200, 765], [305, 765], [318, 640]], circles: [[E[0], E[1], 22]] };
    // 寬袖子和身體中間有一條縫（原圖上是空的），手一動看起來像衣服破洞：身體那一側、袖子那一側各用衣服的顏色墊起來
    const at = [405, 470];
    const gap = [[335, 452], [358, 440], [354, hem - 40], [330, hem - 46]];
    if (wide) {
        upper.fill = [{ poly: [[328, 440], [345, 440], [336, 562], [320, 556]], at }];
        lower.fill = [{ poly: [[318, 556], [334, 562], [327, 640], [308, 640]], at }];
    }
    const fill = wide ? [{ poly: gap, at }, { poly: mirror(gap), at }] : undefined;
    return {
        url: url(file), palette: { bottom: CORAL, skin: SKIN },
        parts: Object.assign({ top: { poly: body, fill, drop: [{ colors: ['bottom'], below: 585, tol: options.coralTol || 42 }, { colors: ['skin'], above: 372, tol: 22 }] } }, arms(upper, lower),
            cloth ? { sleeveL: cloth, sleeveR: { poly: mirror(cloth.poly), drop: cloth.drop } } : {})
    };
}

// 下身：上面是很短的 T 恤，整個褲頭都露出來；肚子、大腿、手的皮膚擦掉。withShoes＝這張圖的鞋也要（小腿兩片）
function bottomLook(file, withShoes) {
    const parts = { bottom: { poly: [[336, 574], [560, 574], [604, 760], [604, 802], [292, 802], [292, 760]], drop: [{ colors: ['skin'], tol: 44 }, { colors: ['top'], above: 600 }] } };
    if (withShoes) Object.assign(parts, { shinL: legs().shinL, shinR: legs().shinR });
    return { url: url(file), palette: { skin: SKIN, top: TEE }, parts };
}

// 帽子：疊在頭上的一片。多邊形框住帽子、避開臉；框裡的皮膚和露出來的頭髮照顏色擦掉
function hatLook(source, poly) {
    return Object.assign({}, source, {
        palette: Object.assign({ skin: SKIN }, source.palette), colors: { hair: HAIR_REF },
        parts: Object.assign({ hat: { poly, drop: [{ colors: ['skin'], tol: 40 }, { colors: ['hair'], tol: 34 }] } }, source.parts)
    });
}
const brim = (left, top, right, bottom, edge) => [[left, top], [right, top], [right, bottom], [CX + edge[0], bottom], [CX + edge[0] - 4, edge[1] + edge[2]], [CX, edge[1]], [CX - edge[0] + 4, edge[1] + edge[2]], [CX - edge[0], bottom], [left, bottom]];

const navy = bottomLook('bottom_navy.jpg', true), green = bottomLook('bottom_green.jpg', true);
const volcano = hatLook(topLook('gear_volcano.jpg', 606, { coralTol: 24 }), brim(316, 56, 580, 246, [92, 186, 12]));
const forest = hatLook(topLook('gear_forest.jpg', 676, { wide: true, flare: 14 }), brim(266, 30, 640, 276, [90, 182, 34]));
const maze = hatLook(topLook('gear_maze.jpg', 634, { wide: true }), brim(250, 40, 646, 292, [84, 196, 10]));
const cap = hatLook(topLook('gear_cap.jpg', 616), brim(320, 50, 576, 226, [96, 186, 18]));

/** 每一類的每一樣從哪一份切法來（id 跟 wardrobe.js 的一樣）。髮色、膚色不在這裡（那是調色）。 */
export const SOURCES = {
    hair: { braids: BASE, bob: hairLook('hair_bob.jpg'), long: hairLook('hair_long.jpg', LONG_POLY) },
    top: {
        tee: topLook('top_tee.jpg', 612, { short: true }), stripe: topLook('top_stripe.jpg', 628), hoodie: topLook('top_sweat.jpg', 646, { wide: true }),
        vest: topLook('top_vest.jpg', 640, { short: true }), star: cap, volcano, forest, maze
    },
    bottom: { skirt: bottomLook('bottom_pleat.jpg'), denim: bottomLook('bottom_denim.jpg'), shorts: navy, green },
    shoes: { sneaker: BASE, boots: navy, rain: green },
    hat: { none: null, cap, volcano, forest, maze }
};
