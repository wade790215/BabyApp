// 探險隊員的切法：每一張「整隻站好」的插畫怎麼切成片、關節在哪。座標是原圖的像素（896×1200，人站在正中間 x=448）。
// 每一張圖都是拿第一張（girl_a.jpg，角色定稿）當參考產的，姿勢幾乎一樣，所以關節共用一份；每張圖自己的只有衣服邊緣那幾條線。
// 每張圖只切它要給的那幾片：換髮型的圖穿素色 T 恤、換上衣的圖下身是珊瑚色的裙子、換下身的圖上衣是很短的 T 恤——要擦掉的東西都是固定的顏色。
// 這裡的 id 要跟 wardrobe.js 對得上（測試會對）。

const CX = 448;
const mirror = poly => poly.map(([x, y, r]) => (r === undefined ? [CX * 2 - x, y] : [CX * 2 - x, y, r])).reverse();

// 關節（左＝畫面的左邊）。右邊是鏡射的。
/** 手肘那一頭的圓角半徑（原圖像素）：骨架要照它在彎起來的手肘外側補一段描邊。 */
export const elbowRadius = spec => (spec && spec.parts.lowerL ? spec.parts.lowerL.circles[0][2] : 26);

export const JOINTS = {
    ground: 1140, center: CX,
    waist: [CX, 700],
    neck: [CX, 322],
    // 手臂繞著腋下轉（原圖上袖子和身體那條線的最上面）：手怎麼舉，手臂下緣都從腋下出去、上緣從肩角出去。
    // 手肘在手臂的正中間（八張圖量過，y=548 那一列手臂的中點都在 x=310～312）
    shoulder: [363, 418], elbow: [311, 548],
    hip: [403, 700], knee: [398, 890],
    armRest: 0.30,          // 圖上手臂本來就往外張這麼多（弧度）
    eyes: [[406, 236], [492, 236]], mouth: [449, 290]
};

const E = JOINTS.elbow, K = JOINTS.knee;
const url = name => new URL('../art/' + name, import.meta.url).href;

// 兩張圖都一樣的片：頭、腿
const head = {
    poly: [[250, 40], [646, 40], [646, 410], [522, 410], [522, 352], [510, 345], [504, 322], [480, 331], [448, 339], [416, 331], [392, 322], [386, 345], [374, 352], [374, 410], [250, 410]],
    drop: [{ colors: ['top'], below: 336, tol: 46 }, { colors: ['hair'], below: 346, tol: 40, keepNear: 6 }]
};
const thighL = { poly: [[352, 802], [446, 802], [446, 893], [352, 893]], circles: [[K[0], K[1], 29]], stretchUp: [804, 690] };
const shinL = { poly: [[318, 884], [447, 884], [447, 1152], [318, 1152]], circles: [[K[0], K[1], 29]] };

function legs() {
    return {
        thighL, thighR: { poly: mirror(thighL.poly), circles: mirror(thighL.circles), stretchUp: thighL.stretchUp },
        shinL, shinR: { poly: mirror(shinL.poly), circles: mirror(shinL.circles) }
    };
}

// 手臂和身體中間那條線（原圖座標，從腋下往下）。y <= shared 的那一段是「袖子和身體共用的一條描邊」，兩片都留著那條線
// （身體的邊往左多留 3、手臂的邊往右多留 2.5）；再往下手臂和身體中間是空的，線走在空隙的正中間。八張圖各自量的。
const SEAMS = {
    bare: { shared: 486, line: [[363, 418], [362, 450], [361, 486], [357, 500], [353, 520], [349, 540], [344, 560], [338, 580], [332, 600], [326, 620], [316, 640]] },
    stripe: { shared: 486, line: [[362, 418], [363, 486], [361, 500], [358, 520], [354, 540], [350, 560], [343, 580], [338, 600], [331, 620], [318, 640]] },
    vest: { shared: 515, line: [[356, 418], [358, 440], [356, 460], [353, 480], [352, 500], [352, 515], [346, 530], [344, 540], [339.5, 560], [333, 580], [329, 600], [325, 620], [316, 640]] },
    strap: { shared: 486, line: [[355.5, 418], [355.5, 446], [360, 462], [360, 486], [357, 500], [353, 520], [349, 540], [344, 560], [338, 580], [332, 600], [326, 620], [316, 640]] },      // 背包的扣環貼著腋下，手臂那一片不能切到它
    wide: { shared: 486, line: [[363, 418], [362, 450], [363, 486], [362, 500], [359, 520], [357, 540], [352, 560], [343.5, 580], [335.5, 600], [328, 620], [319, 640]] },
    sweat: { shared: 574, line: [[363, 418], [360, 440], [359, 480], [358, 500], [356, 520], [352, 540], [346, 560], [344, 572], [341.5, 580], [341, 590], [340.5, 600], [336, 620], [323, 640]] }
};
const CUT = 0.345;      // 手肘那一刀垂直於手臂（手臂往外斜大約 19 度）

function arms(upper, lower) {
    return {
        upperL: upper, upperR: { poly: mirror(upper.poly), circles: mirror(upper.circles), drop: upper.drop },
        lowerL: lower, lowerR: { poly: mirror(lower.poly), circles: mirror(lower.circles), drop: lower.drop }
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
    palette: { top: TEE }, colors: { hair: HAIR_REF },
    parts: Object.assign({ head }, legs())
};
export const THIGHS = BASE;

function hairLook(file, poly) {
    return { url: url(file), palette: { top: TEE }, colors: { hair: HAIR_REF }, parts: { head: { poly: poly || head.poly, drop: [{ colors: ['top'], below: 336, tol: 48 }, { colors: ['hair'], below: 346, tol: 40, keepNear: 6 }] } } };
}
// 長頭髮垂到胸前：頭那一片要往下多切兩條（中間脖子和胸口那一塊不要）。只切到 476：再往下是原圖上從手臂和身體中間露出來的「背後的頭髮」，
// 頭那一片在最前面，留著的話會變成兩撮浮在袖子上的毛
const LONG_POLY = [[250, 40], [646, 40], [646, 345], [580, 345], [580, 470], [556, 470], [556, 476], [494, 476], [494, 345], [480, 331], [448, 339], [416, 331], [402, 345], [402, 476], [340, 476], [340, 470], [316, 470], [316, 345], [250, 345]];

// 上衣：身體一片、兩隻手各兩片（上臂含袖子、前臂含手）。底下那件珊瑚色的裙子、領口的皮膚擦掉（脖子骨架那邊會用現在的膚色補）。
// 切法：手臂在身體後面、繞著腋下轉。身體的邊沿著腋下那條線切（線留在身體上），肩角以上直直切上去；
// 手臂那一片腋下以上多留一塊（永遠藏在身體後面），腋下以下沿著同一條線切（線也留在手臂上，舉起來就是手臂下緣的描邊）。
// hem＝下襬切到哪；coralTol＝擦裙子的顏色放多寬（橘色的衣服跟珊瑚色很近，要收窄）；wide＝領口和下襬比較寬的（運動衫、長袖襯衫）；flare＝下襬比腰寬多少（長版的）
// coral＝裙子的顏色在這張圖的哪幾點取樣（長版的上衣蓋住了預設的那幾點）；seam＝用哪一條線（SEAMS）；armR＝手肘那一頭的圓角半徑（＝那件衣服手臂的一半寬，彎起來外緣才是圓的）；corner＝身體左上的肩角
function topLook(file, hem, options = {}) {
    const wide = !!options.wide, flare = options.flare || 0;
    const seam = SEAMS[options.seam || (wide ? 'wide' : 'bare')], r = options.armR || (wide ? 31 : 26);
    const corner = options.corner || [[360, 356]];
    const bodyEdge = seam.line.map(([x, y]) => [y <= seam.shared ? x - 3 : x, y]);
    const armEdge = seam.line.map(([x, y]) => [y <= seam.shared ? x + 2.5 : x, y]);
    // 手肘那一刀跟手臂內側那條線交在哪
    const side = ([x, y]) => (y - E[1]) - CUT * (x - E[0]);
    const k = armEdge.findIndex(p => side(p) > 0);
    const a = armEdge[k - 1], b = armEdge[k], t = side(a) / (side(a) - side(b));
    const inner = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], outer = [236, E[1] + CUT * (236 - E[0])];
    const upper = { poly: [[236, 330], [372, 350], ...armEdge.slice(0, k), inner, outer], circles: [[E[0], E[1], r]] };
    const lower = { poly: [inner, ...armEdge.slice(k), [305, 768], [196, 768], [186, 640], outer], circles: [[E[0], E[1], r]] };
    const left = wide
        ? [...corner, ...bodyEdge.filter(p => p[1] < hem - 50), [336 - flare, hem - 46], [340 - flare, hem]]
        : [...corner, ...bodyEdge.filter(p => p[1] < hem - 6), [340 - flare, hem]];
    const top = wide ? [[398, 322], [416, 331], [448, 339], [480, 331], [498, 322]] : [[412, 336], [420, 316], [476, 316], [484, 336]];
    const body = [...top, ...mirror(left).reverse(), [448, hem + (wide ? 6 : 12)], ...left.slice().reverse()];
    return {
        url: url(file), palette: { bottom: options.coral || CORAL, skin: SKIN },
        parts: Object.assign({ top: { poly: body, drop: [{ colors: ['bottom'], below: 585, tol: options.coralTol || 42 }, { colors: ['skin'], above: 372, tol: 22 }] } }, arms(upper, lower))
    };
}

// 下身：上面是很短的 T 恤，整個褲頭都露出來；肚子、大腿、手的皮膚擦掉。withShoes＝這張圖的鞋也要（小腿兩片）
// hem＝兩條腿那一段的下襬最低到哪（原圖 y，描邊算在內）：腿那一段只切到這裡——再往下是大腿的描邊，皮膚擦掉之後線還留著，
// 腿一張開、一抬起來就變成褲管底下幾根黑線。量法：原圖 x=385～511 每一欄，下襬描邊最下面那一點，再加 3
function bottomLook(file, hem, withShoes) {
    const parts = { bottom: { poly: [[336, 574], [560, 574], [604, 760], [604, 802], [548, 802], [548, hem], [348, hem], [348, 802], [292, 802], [292, 760]], drop: [{ colors: ['skin'], tol: 44 }, { colors: ['top'], above: 600 }] } };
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

const navy = bottomLook('bottom_navy.jpg', 775, true), green = bottomLook('bottom_green.jpg', 774, true);
const volcano = hatLook(topLook('gear_volcano.jpg', 606, { coralTol: 24, seam: 'strap' }), brim(316, 56, 580, 246, [92, 186, 12]));
const forest = hatLook(topLook('gear_forest.jpg', 676, { wide: true, flare: 14, coral: [[448, 720], [540, 730], [380, 740]] }), brim(266, 30, 640, 276, [90, 182, 34]));
const maze = hatLook(topLook('gear_maze.jpg', 634, { wide: true, armR: 34 }), brim(250, 40, 646, 292, [84, 196, 10]));
const cap = hatLook(topLook('gear_cap.jpg', 616), brim(320, 50, 576, 226, [96, 186, 18]));

/** 每一類的每一樣從哪一份切法來（id 跟 wardrobe.js 的一樣）。髮色、膚色不在這裡（那是調色）。 */
export const SOURCES = {
    hair: { braids: BASE, bob: hairLook('hair_bob.jpg'), long: hairLook('hair_long.jpg', LONG_POLY) },
    top: {
        tee: topLook('top_tee.jpg', 612), stripe: topLook('top_stripe.jpg', 628, { seam: 'stripe', armR: 31, corner: [[352, 360], [352, 372], [355, 402]] }),
        hoodie: topLook('top_sweat.jpg', 646, { wide: true, seam: 'sweat', armR: 36 }),
        vest: topLook('top_vest.jpg', 640, { seam: 'vest', corner: [[349, 356], [349, 380], [351, 400]] }), star: cap, volcano, forest, maze
    },
    bottom: { skirt: bottomLook('bottom_pleat.jpg', 779), denim: bottomLook('bottom_denim.jpg', 797), shorts: navy, green },
    shoes: { sneaker: BASE, boots: navy, rain: green },
    hat: { none: null, cap, volcano, forest, maze }
};
