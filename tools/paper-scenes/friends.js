// 場景裡的朋友（兔子、貓、大象老師）：跟蜂蜜小熊同一套畫法（2026-12-12）。
// 頭形、身體、手腳、圓點眼睛、腮紅的位置、姿勢表、深色（#424c61）全部用 bear.js 的；每一隻只換一組顏色、自己的耳朵和鼻口、身上的衣服。
// 沒有外框線——跟小熊一樣，只有「深一階」的色塊和幾條短線。
// 座標是 bear.js 的設計座標（1024×1024、y 往下）。**這支不改 bear.js 的任何畫法**（App 的小熊不該跟著朋友變）。
import { BEAR_COLORS, PAPER_POSES, BEAR_JOINTS, MID, EYE, BLUSH, MUZZLE, headPath, torsoPath, oval, taper, stroke, both,
    drawEye, drawMouth, drawTorso, drawFold, drawArm, drawLeg, drawSole } from './bear.js';

// 每一隻的顏色：fur 毛、deep 深一階、cream 肚子和鼻口、blush 腮紅；s＝比小熊大幾倍；w／h＝整隻佔多大（世界單位，小熊是 2.6 × 3.7）
export const FRIENDS = {
    rabbit:   { s: 1,    w: 2.6, h: 4.3, fur: '#f7eedd', deep: '#e3d2b6', cream: '#fffaf2', blush: '#f4a0a8' },
    cat:      { s: 0.86, w: 2.6, h: 3.2, fur: '#f0a04e', deep: '#d9853a', cream: '#fbe6c4', blush: '#f48a7a' },
    elephant: { s: 1.2,  w: 3.9, h: 4.4, fur: '#a9bdd3', deep: '#8fa6c0', cream: '#c6d4e3', blush: '#f4a0a8' }
};

const rad = deg => deg * Math.PI / 180;
const NECK = BEAR_JOINTS.neck;

/** 坐著時身體的外形（跟 bear.js drawTorso 的 sit 那一段同一組數字；衣服要裁在裡面）。 */
function sitPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(512, 540);
    ctx.bezierCurveTo(430, 540, 372, 560, 356, 620);
    ctx.bezierCurveTo(330, 700, 326, 800, 356, 850);
    ctx.bezierCurveTo(390, 900, 634, 900, 668, 850);
    ctx.bezierCurveTo(698, 800, 694, 700, 668, 620);
    ctx.bezierCurveTo(652, 560, 594, 540, 512, 540);
    ctx.closePath();
}

/** 把衣服裁在身體裡面畫。 */
function onBody(ctx, sit, draw) {
    ctx.save();
    if (sit) sitPath(ctx); else torsoPath(ctx);
    ctx.clip();
    draw();
    ctx.restore();
}

function roundTriangle(ctx, color, pts, round) {
    ctx.fillStyle = color;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = round; ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
}

// 每一隻自己的東西。A 是身上的顏色（呼叫的人給：場景那邊每個顏色要過一手紙卡的 ink()）。
//   behind 最後面（尾巴）、clothes 衣服、ears 耳朵（flop＝往外倒幾度，睡覺時用）、face 鼻口腮紅鼻子、top 眼睛之後才畫的（象鼻、蝴蝶結、斑紋）、mouth 有沒有嘴
const KINDS = {
    rabbit: {
        mouth: true,
        ears(ctx, C, A, flop = 0) {
            both(ctx, () => {
                ctx.save();
                ctx.translate(432, 170); ctx.rotate(rad(-flop)); ctx.translate(-432, -170);
                ctx.fillStyle = C.fur; taper(ctx, 432, 170, 52, 402, -66, 42); ctx.fill();
                ctx.fillStyle = A.pink; taper(ctx, 428, 130, 24, 406, -52, 19); ctx.fill();
                ctx.restore();
            });
        },
        face(ctx, C, A) {
            ctx.fillStyle = C.cream; oval(ctx, MUZZLE.x, MUZZLE.y + 2, 72, 58); ctx.fill();
            ctx.fillStyle = C.blush; both(ctx, () => { oval(ctx, BLUSH.x, BLUSH.y, BLUSH.rx, BLUSH.ry); ctx.fill(); });
            ctx.fillStyle = A.pink; oval(ctx, 512, 419, 23, 16); ctx.fill();
        },
        clothes(ctx, C, A, sit) {                               // 藍色吊帶裙、三顆圓點
            onBody(ctx, sit, () => {
                ctx.fillStyle = A.dress; ctx.fillRect(320, 606, 384, 320);
                both(ctx, () => stroke(ctx, A.dress, 30, () => { ctx.moveTo(462, 548); ctx.lineTo(438, 620); }));
                ctx.fillStyle = A.dot;
                for (const [x, y] of [[462, 690], [562, 690], [512, 768]]) { oval(ctx, x, y, 15, 15); ctx.fill(); }
            });
        }
    },
    cat: {
        mouth: true,
        behind(ctx, C) {                                        // 尾巴：從屁股往右上彎
            stroke(ctx, C.fur, 46, () => { ctx.moveTo(630, 824); ctx.bezierCurveTo(752, 836, 806, 752, 774, 650); });
            ctx.fillStyle = C.deep; oval(ctx, 774, 650, 23, 23); ctx.fill();
        },
        ears(ctx, C) {
            both(ctx, () => {
                roundTriangle(ctx, C.fur, [[286, 262], [262, 84], [436, 136]], 30);
                roundTriangle(ctx, C.deep, [[310, 220], [296, 128], [388, 156]], 14);
            });
        },
        face(ctx, C, A) {
            ctx.fillStyle = C.cream; oval(ctx, MUZZLE.x, MUZZLE.y + 2, 82, 64); ctx.fill();
            ctx.fillStyle = C.blush; both(ctx, () => { oval(ctx, BLUSH.x, BLUSH.y, BLUSH.rx, BLUSH.ry); ctx.fill(); });
            roundTriangle(ctx, A.pink, [[497, 410], [527, 410], [512, 428]], 10);
        },
        top(ctx, C) {                                           // 額頭三道短紋
            for (const [x, y0, y1] of [[474, 126, 164], [512, 116, 176], [550, 126, 164]]) stroke(ctx, C.deep, 13, () => { ctx.moveTo(x, y0); ctx.lineTo(x, y1); });
        },
        clothes(ctx, C, A, sit) {                               // 藍綠色上衣、一個小口袋
            onBody(ctx, sit, () => { ctx.fillStyle = A.shirt; ctx.fillRect(320, 530, 384, 300); });
            ctx.fillStyle = A.pocket; ctx.beginPath(); ctx.roundRect(480, 690, 64, 54, 12); ctx.fill();
        }
    },
    elephant: {
        mouth: false,
        ears(ctx, C, A) {
            both(ctx, () => {
                ctx.fillStyle = A.ear; oval(ctx, 262, 366, 130, 172); ctx.fill();
                ctx.fillStyle = A.pink; oval(ctx, 258, 370, 80, 118); ctx.fill();
            });
        },
        face(ctx, C) {
            ctx.fillStyle = C.blush; both(ctx, () => { oval(ctx, BLUSH.x, BLUSH.y + 4, BLUSH.rx, BLUSH.ry); ctx.fill(); });
        },
        trunk(ctx, C) {                                         // 象鼻：垂到胸口（骨架會讓它自己擺，所以跟蝴蝶結分開）
            ctx.fillStyle = C.deep; taper(ctx, 512, 440, 46, 512, 618, 33); ctx.fill();
            for (const y of [520, 566]) stroke(ctx, C.fur, 9, () => { ctx.moveTo(486, y); ctx.quadraticCurveTo(512, y + 9, 538, y); });
        },
        bow(ctx, C, A) {                                        // 頭頂的蝴蝶結
            ctx.fillStyle = A.bow;
            both(ctx, () => { ctx.beginPath(); ctx.moveTo(512, 100); ctx.lineTo(424, 52); ctx.lineTo(424, 142); ctx.closePath(); ctx.fill(); });
            oval(ctx, 512, 99, 24, 24); ctx.fill();
        },
        top(ctx, C, A) { KINDS.elephant.trunk(ctx, C, A); KINDS.elephant.bow(ctx, C, A); },
        clothes(ctx, C, A, sit) {                               // 粉紅洋裝、奶油色圍裙、一顆紅點
            onBody(ctx, sit, () => { ctx.fillStyle = A.dress; ctx.fillRect(320, 530, 384, 400); });
            ctx.fillStyle = A.apron; ctx.beginPath(); ctx.roundRect(442, 650, 140, 150, 30); ctx.fill();
            ctx.fillStyle = A.dot; oval(ctx, 512, 722, 24, 24); ctx.fill();
        }
    }
};

/** 只畫頭（耳朵、臉、眼睛、嘴）。eyes／mouth 是 bear.js 的名字、look／big 是圓點眼睛偏多少和放大幾倍（不給＝照平常）；flop＝耳朵往外倒幾度。 */
export function drawFriendHead(ctx, kind, C, A, { eyes = 'dot', mouth = 'idle', flop = 0, fold = false, look, big } = {}) {
    const K = KINDS[kind];
    if (fold) drawFold(ctx, C);
    K.ears(ctx, C, A, flop);
    ctx.fillStyle = C.fur; headPath(ctx); ctx.fill();
    K.face(ctx, C, A);
    if (K.eyes) K.eyes(ctx, C, A, eyes); else { drawEye(ctx, C, 'l', eyes, look, big); drawEye(ctx, C, 'r', eyes, look, big); }   // eyes／mouth 是函式＝這一隻自己畫（同學：青蛙的眼睛在頭頂、小豬的嘴在鼻子下面）
    if (typeof K.mouth === 'function') K.mouth(ctx, C, A, mouth); else if (K.mouth) drawMouth(ctx, C, mouth);
    if (K.top) K.top(ctx, C, A);
}

/**
 * 整隻。opts：pose（PAPER_POSES 的名字或一個姿勢物件）、colors（fur／deep／cream／ink／blush）、acc（身上的顏色）。
 * 疊的順序跟 bear.js 的 drawBear 一樣：最後面的 → 後面的手 → 腿 → 身體 → 衣服 → 中間的手 → 頭 → 前面的手。
 */
export function drawFriend(ctx, kind, opts = {}) {
    const K = KINDS[kind], C = opts.colors, A = opts.acc || {};
    const P = typeof opts.pose === 'object' ? opts.pose : PAPER_POSES[opts.pose || 'stand'];
    ctx.save();
    if (P.sit) ctx.translate(0, 46);
    const arms = layer => ['l', 'r'].forEach((which, i) => {
        if (P.layer[i] === layer) drawArm(ctx, C, which, P.arm[i], layer === 'front' ? 'all' : layer === 'mid' ? 'line' : 'none');
    });
    if (K.behind) K.behind(ctx, C, A, !!P.sit);
    arms('back');
    if (!P.sit) { drawLeg(ctx, C, 'l'); drawLeg(ctx, C, 'r'); }
    drawTorso(ctx, C, !!P.sit);
    K.clothes(ctx, C, A, !!P.sit);
    if (P.sit) { drawSole(ctx, C, 'l'); drawSole(ctx, C, 'r'); if (K.soles) K.soles(ctx, C, A); }
    arms('mid');
    ctx.save();
    if (P.tilt) { ctx.translate(NECK[0], NECK[1]); ctx.rotate(rad(P.tilt)); ctx.translate(-NECK[0], -NECK[1]); }
    drawFriendHead(ctx, kind, C, A, { eyes: P.eyes, mouth: P.mouth, fold: true });
    ctx.restore();
    arms('front');
    ctx.restore();
}

// ===============================================================================================================
// 幼稚園的同學（2026-12-13）：照一張表產生。
// 兔子、貓、大象老師是上面手寫的三筆，不動；新的同學每一隻是 CLASSMATES 的一列——顏色，加上「用哪幾個零件」：
//   behind 最後面（尾巴）、ears 頭後面（耳朵、角、鬃毛）、face 臉上（鼻口、斑紋、腮紅）、top 眼睛之後（垂下來的耳朵）、clothes 衣服，
//   soles 坐著時蓋在腳掌上的，每一格是 [零件名字, 參數] 的清單，零件都在 PARTS；eyes／mouth 不寫就是小熊那一種；
//   sleepFlop＝睡覺時耳朵往外倒幾度（drawSleepHead 用）。零件的第五個參數：耳朵那一格收到的是 flop，衣服、尾巴收到的是 sit。
// 這一段最後把每一列登記進 FRIENDS 和 KINDS，所以 drawFriend(ctx, id, …)、drawFriendHead(…) 對同學一樣能用
// （姿勢也是 PAPER_POSES 那幾個：stand／wave／seat…；坐著時衣服零件會收到 sit＝true）。
// 顏色：零件裡的色碼不直接用，一律過 X.paper(色)（一層紙：會改變剪出來的外形）或 X.print(色)（印上去的：只能畫在紙的範圍裡）。
// 場景那邊把紙卡的 ink() 交進來：drawClassmate(g, id, { ink })，或 classmateInks(id, ink) 拿 { colors, acc } 自己叫 drawFriend。
// 要加一隻：CLASSMATES 多一列；零件不夠用才在 PARTS 加一個。看圖：friends-sheet.html。
// ===============================================================================================================
const tint = A => ({ paper: c => (A && A.ink ? A.ink(c) : c), print: c => (A && A.ink ? A.ink(c, 'print') : c) });
const bez = (p, t) => { const m = 1 - t; return [0, 1].map(i => m * m * m * p[0][i] + 3 * m * m * t * p[1][i] + 3 * m * t * t * p[2][i] + t * t * t * p[3][i]); };
const curve = (ctx, p) => { ctx.moveTo(p[0][0], p[0][1]); ctx.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]); };

/** 小熊那種鼻子（圓角的倒三角）：k 放大幾倍、dy 往下移。 */
function noseShape(ctx, color, k = 1, dy = 0) {
    ctx.save();
    ctx.translate(512, 417 + dy); ctx.scale(k, k); ctx.translate(-512, -417);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(484, 403);
    ctx.quadraticCurveTo(512, 393, 540, 403);
    ctx.quadraticCurveTo(552, 409, 544, 421);
    ctx.quadraticCurveTo(528, 438, 512, 438);
    ctx.quadraticCurveTo(496, 438, 480, 421);
    ctx.quadraticCurveTo(472, 409, 484, 403);
    ctx.fill();
    ctx.restore();
}
/** 耳朵繞著耳根往外倒 flop 度（睡覺時用；畫的是左邊那一隻，both() 會鏡射出右邊的）。 */
function hinge(ctx, x, y, flop, draw) {
    if (!flop) return draw();
    ctx.save(); ctx.translate(x, y); ctx.rotate(rad(-flop)); ctx.translate(-x, -y); draw(); ctx.restore();
}
/** 只畫在頭的範圍裡（印上去的斑紋、臉頰）。 */
function inHead(ctx, draw) { ctx.save(); headPath(ctx); ctx.clip(); draw(); ctx.restore(); }
function starShape(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; ctx.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); }
    ctx.closePath();
}
function heartShape(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r);
    ctx.bezierCurveTo(x - r * 1.5, y + r * 0.1, x - r * 0.9, y - r * 1.05, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.9, y - r * 1.05, x + r * 1.5, y + r * 0.1, x, y + r);
    ctx.closePath();
}

const PARTS = {
    // ---------- 耳朵、角、鬃毛（頭的後面） ----------
    /** 圓耳朵。inner＝裡面那一圈佔多大；innerColor 不給就用深一階的毛色。 */
    roundEars(ctx, C, X, { x = 301, y = 178, r = 88, inner = 0.5, innerColor = null }) {
        both(ctx, () => {
            ctx.fillStyle = C.fur; oval(ctx, x, y, r, r); ctx.fill();
            ctx.fillStyle = innerColor ? X.print(innerColor) : C.deep; oval(ctx, x - 1, y + 4, r * inner, r * inner); ctx.fill();
        });
    },
    /** 毛茸茸的大圓耳朵（無尾熊）：一個大圓，外圈再疊一圈小圓。 */
    fluffEars(ctx, C, X, { x = 262, y = 196, r = 112, innerColor }) {
        both(ctx, () => {
            ctx.fillStyle = C.fur; oval(ctx, x, y, r, r); ctx.fill();
            for (let i = 0; i < 7; i++) { const a = rad(100 + i * 34); oval(ctx, x + r * 0.9 * Math.cos(a), y + r * 0.9 * Math.sin(a), 34, 34); ctx.fill(); }
            ctx.fillStyle = X.print(innerColor); oval(ctx, x + 6, y + 6, r * 0.6, r * 0.62); ctx.fill();
        });
    },
    /** 尖耳朵（圓角三角形）。pts／inner 是左邊那一隻的三個點。 */
    pointEars(ctx, C, X, { pts, round = 30, inner, innerRound = 14, innerColor = null }, flop = 0) {
        both(ctx, () => hinge(ctx, (pts[0][0] + pts[2][0]) / 2, (pts[0][1] + pts[2][1]) / 2, flop, () => {
            roundTriangle(ctx, C.fur, pts, round);
            if (inner) roundTriangle(ctx, innerColor ? X.print(innerColor) : C.deep, inner, innerRound);
        }));
    },
    /** 往旁邊伸的葉子形耳朵（牛、鹿）。from／to：[x, y, 半徑]。 */
    leafEars(ctx, C, X, { from, to, innerColor, color = null }, flop = 0) {
        both(ctx, () => hinge(ctx, from[0], from[1], flop, () => {
            ctx.fillStyle = color ? X.paper(color) : C.fur; taper(ctx, from[0], from[1], from[2], to[0], to[1], to[2]); ctx.fill();
            ctx.fillStyle = X.print(innerColor);
            taper(ctx, from[0] - 14, from[1] + 2, from[2] * 0.5, (from[0] + 2 * to[0]) / 3, (from[1] + 2 * to[1]) / 3 + 2, to[2] * 0.45); ctx.fill();
        }));
    },
    /** 小角（牛）：圓圓的一小段，不是尖的。 */
    horns(ctx, C, X, { color, from = [408, 136, 27], to = [374, 50, 13] }) {
        both(ctx, () => { ctx.fillStyle = X.paper(color); taper(ctx, from[0], from[1], from[2], to[0], to[1], to[2]); ctx.fill(); });
    },
    /** 鹿角：一根主幹、一根小分岔，頭都是圓的。 */
    antlers(ctx, C, X, { color }) {
        both(ctx, () => stroke(ctx, X.paper(color), 25, () => { ctx.moveTo(432, 156); ctx.lineTo(398, 34); ctx.moveTo(412, 92); ctx.lineTo(346, 56); }));
    },
    /** 鬃毛（獅子）：繞著頭的上面和兩邊一圈圓，下面不畫（不蓋住身體）。 */
    mane(ctx, C, X, { color, dark }) {
        ctx.fillStyle = X.paper(color);
        ctx.beginPath(); ctx.ellipse(512, 372, 286, 286, 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 13; i++) { const a = rad(152 + i * 19.7); oval(ctx, 512 + 286 * Math.cos(a), 372 + 276 * Math.sin(a), 62, 62); ctx.fill(); }
        ctx.fillStyle = X.print(dark);                                                  // 幾道深一階的毛（印的）
        for (let i = 0; i < 6; i++) { const a = rad(171.7 + i * 39.4); oval(ctx, 512 + 292 * Math.cos(a), 372 + 282 * Math.sin(a), 15, 15); ctx.fill(); }
    },
    /** 頭頂兩顆凸出來的眼睛座（青蛙）；眼睛本身用 eyes: ['at', …] 搬上來。 */
    eyeBumps(ctx, C, X, { x = 396, y = 144, r = 88 }) {
        both(ctx, () => { ctx.fillStyle = C.fur; oval(ctx, x, y, r, r); ctx.fill(); });
    },

    // ---------- 眼睛之後才畫的（蓋在頭上） ----------
    /** 垂下來的耳朵（小狗）：從頭頂兩邊垂到臉頰旁邊。 */
    flopEars(ctx, C, X, { color, from = [318, 172, 64], to = [236, 412, 52] }) {
        both(ctx, () => { ctx.fillStyle = X.paper(color); taper(ctx, from[0], from[1], from[2], to[0], to[1], to[2]); ctx.fill(); });
    },

    // ---------- 臉 ----------
    /** 奶油色的鼻口（小熊那種橢圓）。 */
    muzzle(ctx, C, X, { rx = 87, ry = 72, dy = 0, color = null }) {
        ctx.fillStyle = color ? X.print(color) : C.cream; oval(ctx, MUZZLE.x, MUZZLE.y + dy, rx, ry); ctx.fill();
    },
    blush(ctx, C, X, { dx = 0, dy = 0, k = 1 }) {
        ctx.fillStyle = C.blush; both(ctx, () => { oval(ctx, BLUSH.x + dx, BLUSH.y + dy, BLUSH.rx * k, BLUSH.ry * k); ctx.fill(); });
    },
    /** 小熊那種鼻子。color 不給就是深色。 */
    nose(ctx, C, X, { k = 1, dy = 0, color = null }) { noseShape(ctx, color ? X.print(color) : C.ink, k, dy); },
    /** 橢圓的鼻子（無尾熊的大鼻子、鹿的鼻子、粉紅小鼻子）。 */
    ovalNose(ctx, C, X, { y = 419, rx = 23, ry = 16, color = null }) { ctx.fillStyle = color ? X.print(color) : C.ink; oval(ctx, 512, y, rx, ry); ctx.fill(); },
    /** 豬鼻子：一個橢圓、兩個鼻孔。 */
    snout(ctx, C, X, { color, hole, y = 448, rx = 84, ry = 60 }) {
        ctx.fillStyle = X.print(color); oval(ctx, 512, y, rx, ry); ctx.fill();
        ctx.fillStyle = X.print(hole); both(ctx, () => { oval(ctx, 484, y, 11, 17); ctx.fill(); });
    },
    /** 很寬的鼻口（河馬、牛）：上面兩個鼻孔。 */
    wideMuzzle(ctx, C, X, { color, hole, y = 468, rx = 196, ry = 110, holeY = 424, holeX = 462 }) {
        inHead(ctx, () => { ctx.fillStyle = X.print(color); oval(ctx, 512, y, rx, ry); ctx.fill(); });
        ctx.fillStyle = X.print(hole); both(ctx, () => { oval(ctx, holeX, holeY, 11, 15); ctx.fill(); });
    },
    /** 淺色的臉（猴子：眼睛周圍兩個圓加下半張臉；企鵝的白臉也是這個）。 */
    faceMask(ctx, C, X, { color = null, eye = [428, 376, 122, 126], low = [512, 462, 158, 102] }) {
        inHead(ctx, () => {
            ctx.fillStyle = color ? X.print(color) : C.cream;
            both(ctx, () => { oval(ctx, eye[0], eye[1], eye[2], eye[3]); ctx.fill(); });
            oval(ctx, low[0], low[1], low[2], low[3]); ctx.fill();
        });
    },
    /** 白臉頰（狐狸）：兩邊臉頰到下巴是淺色的，中間留一道毛色到鼻子。 */
    cheeks(ctx, C, X, { color = null }) {
        inHead(ctx, () => {
            ctx.fillStyle = color ? X.print(color) : C.cream;
            both(ctx, () => { ctx.beginPath(); ctx.moveTo(512, 600); ctx.lineTo(512, 452); ctx.quadraticCurveTo(440, 400, 372, 452); ctx.quadraticCurveTo(300, 470, 230, 430); ctx.lineTo(230, 600); ctx.closePath(); ctx.fill(); });
        });
    },
    /** 眼罩（浣熊）：兩塊深色，眼睛底下再墊一圈淺色，圓點眼睛才看得見。 */
    eyeMask(ctx, C, X, { color, ring, grow = 6 }) {
        inHead(ctx, () => {
            ctx.fillStyle = X.print(color);
            both(ctx, () => { ctx.save(); ctx.translate(384, 388); ctx.rotate(rad(-14)); oval(ctx, 0, 0, 112, 66); ctx.fill(); ctx.restore(); });
        });
        if (ring) { ctx.fillStyle = X.print(ring); both(ctx, () => { oval(ctx, EYE.x, EYE.y, EYE.rx + grow, EYE.ry + grow); ctx.fill(); }); }
    },
    /** 一塊斑（印的，只畫在頭裡面）：小狗眼睛旁邊的、牛頭上的。 */
    patch(ctx, C, X, { color, x, y, rx, ry, turn = 0 }) {
        inHead(ctx, () => { ctx.fillStyle = X.print(color); ctx.save(); ctx.translate(x, y); ctx.rotate(rad(turn)); oval(ctx, 0, 0, rx, ry); ctx.fill(); ctx.restore(); });
    },
    /** 幾個小圓點（小鹿額頭的斑點、青蛙的鼻孔）。dots：[[x, y, r], …]。 */
    dots(ctx, C, X, { color = null, dots }) {
        ctx.fillStyle = color ? X.print(color) : C.ink;
        for (const [x, y, r] of dots) { oval(ctx, x, y, r, r); ctx.fill(); }
    },
    /** 嘴喙（企鵝）：圓角的小三角。 */
    beak(ctx, C, X, { color }) { roundTriangle(ctx, X.print(color), [[484, 420], [540, 420], [512, 446]], 16); },

    // ---------- 尾巴（最後面） ----------
    /** 一條彎上來的尾巴。p＝四個控制點；tip：'dot' 尾端一顆深色、'tuft' 一撮毛、'white' 白尾尖、'rings' 一圈一圈。 */
    tail(ctx, C, X, { p = [[630, 824], [752, 836], [806, 752], [774, 650]], width = 46, tip = null, tipColor = null, color = null }) {
        stroke(ctx, color ? X.paper(color) : C.fur, width, () => curve(ctx, p));
        const end = p[3];
        if (tip === 'dot') { ctx.fillStyle = C.deep; oval(ctx, end[0], end[1], width / 2, width / 2); ctx.fill(); }
        if (tip === 'tuft') { ctx.fillStyle = X.paper(tipColor); oval(ctx, end[0] + 6, end[1] - 8, width * 1.3, width * 1.5); ctx.fill(); }
        if (tip === 'white') { ctx.fillStyle = X.print(tipColor); oval(ctx, end[0], end[1], width * 0.42, width * 0.42); ctx.fill(); }
        if (tip === 'rings') {
            ctx.fillStyle = X.print(tipColor);
            for (const t of [0.42, 0.68, 0.95]) { const [x, y] = bez(p, t); oval(ctx, x, y, width * 0.5, width * 0.2 + 6); ctx.fill(); }
        }
    },
    /** 捲捲的小尾巴（小豬）。 */
    curlTail(ctx, C) {
        stroke(ctx, C.fur, 22, () => { ctx.moveTo(650, 862); ctx.bezierCurveTo(722, 878, 784, 850, 762, 812); ctx.quadraticCurveTo(742, 790, 726, 820); });
    },
    /** 很大一蓬的尾巴（松鼠）：貼著身體往上，到肩膀旁邊往外捲。 */
    bushyTail(ctx, C, X, { light }) {
        const line = () => { ctx.moveTo(640, 806); ctx.bezierCurveTo(836, 812, 800, 566, 832, 404); };
        stroke(ctx, C.fur, 152, line);                                                  // 粗粗的一條：從屁股沿著背往上
        ctx.fillStyle = C.fur;
        oval(ctx, 850, 348, 94, 98); ctx.fill();                                        // 最上面往外捲的那一球（在頭的旁邊）
        ctx.fillRect(640, 430, 190, 320);                                               // 頭、肩膀、尾巴中間那一小塊補滿（不然會圍出一個洞，被填成白紙）
        stroke(ctx, X.print(light), 66, () => { ctx.moveTo(716, 800); ctx.bezierCurveTo(856, 780, 806, 566, 842, 404); });
        ctx.fillStyle = X.print(light); oval(ctx, 856, 350, 52, 56); ctx.fill();          // 捲起來的那一球中間淺一點
    },
    /** 領結（小熊問時間的狼，2026-12-16）：脖子下面兩片圓角三角＋中間一個結。印上去的，不改外形。 */
    bowtie(ctx, C, X, { color, knot }) {
        ctx.fillStyle = X.print(color);
        both(ctx, () => { ctx.beginPath(); ctx.moveTo(508, 590); ctx.quadraticCurveTo(470, 556, 444, 566); ctx.quadraticCurveTo(432, 594, 444, 622); ctx.quadraticCurveTo(470, 632, 508, 598); ctx.closePath(); ctx.fill(); });
        ctx.fillStyle = X.print(knot); ctx.beginPath(); ctx.roundRect(494, 578, 36, 32, 10); ctx.fill();
    },
    /** 兩顆小門牙（松鼠）：圓圓方方的，畫在嘴的下面。 */
    teeth(ctx, C, X, { color = '#fffdf6' }) {
        ctx.fillStyle = X.print(color); ctx.beginPath(); ctx.roundRect(497, 476, 30, 24, 7); ctx.fill();
        stroke(ctx, C.ink, 4, () => { ctx.moveTo(512, 478); ctx.lineTo(512, 498); });
    },


    // ---------- 衣服（sit＝坐著） ----------
    /** 上衣。detail：pocket 口袋、stripes 橫條、star 星星、heart 愛心、dots 圓點（c2 是那個小東西的顏色）。 */
    shirt(ctx, C, X, { color, detail = null, c2 = null }, sit) {
        onBody(ctx, sit, () => {
            ctx.fillStyle = X.paper(color); ctx.fillRect(320, 530, 384, 300);
            if (detail === 'stripes') { ctx.fillStyle = X.print(c2); for (const y of [618, 684, 750]) ctx.fillRect(320, y, 384, 28); }
            if (detail === 'dots') { ctx.fillStyle = X.print(c2); for (const [x, y] of [[452, 640], [572, 640], [512, 706], [452, 772], [572, 772]]) { oval(ctx, x, y, 15, 15); ctx.fill(); } }
        });
        if (detail === 'pocket') { ctx.fillStyle = X.print(c2); ctx.beginPath(); ctx.roundRect(480, 690, 64, 54, 12); ctx.fill(); }
        if (detail === 'star') { ctx.fillStyle = X.print(c2); starShape(ctx, 512, 712, 44); ctx.fill(); }
        if (detail === 'heart') { ctx.fillStyle = X.print(c2); heartShape(ctx, 512, 708, 38); ctx.fill(); }
    },
    /** 吊帶褲：下半身一件、胸前一塊、兩條吊帶、兩顆扣子。 */
    overalls(ctx, C, X, { color, c2 }, sit) {
        onBody(ctx, sit, () => {
            ctx.fillStyle = X.paper(color); ctx.fillRect(320, 660, 384, 300);
            ctx.beginPath(); ctx.roundRect(432, 592, 160, 100, 20); ctx.fill();
            both(ctx, () => stroke(ctx, X.paper(color), 26, () => { ctx.moveTo(452, 600); ctx.lineTo(430, 546); }));
        });
        ctx.fillStyle = X.print(c2); both(ctx, () => { oval(ctx, 456, 618, 12, 12); ctx.fill(); });
    },
    /** 胸前一顆鈴鐺（乳牛）：印在衣服上，不改外形。 */
    bell(ctx, C, X, { color = '#f7cf4a', dark = '#c9952a', y = 652 }) {
        ctx.fillStyle = X.print(color); oval(ctx, 512, y, 27, 27); ctx.fill();
        ctx.fillStyle = X.print(dark); ctx.fillRect(487, y - 3, 50, 7); oval(ctx, 512, y + 13, 6, 6); ctx.fill();
    },
    /** 洋裝：蓋住整個身體，站著的時候下面一圈往外張的裙襬。 */
    dress(ctx, C, X, { color, c2 }, sit) {
        onBody(ctx, sit, () => { ctx.fillStyle = X.paper(color); ctx.fillRect(320, 530, 384, 400); });
        if (!sit) {
            ctx.fillStyle = X.paper(color);
            ctx.beginPath(); ctx.moveTo(384, 700); ctx.lineTo(640, 700); ctx.quadraticCurveTo(700, 790, 718, 852); ctx.quadraticCurveTo(512, 896, 306, 852); ctx.quadraticCurveTo(324, 790, 384, 700); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = X.print(c2);
        for (const [x, y] of [[462, 650], [562, 650], [512, 720], [430, 790], [594, 790]]) { oval(ctx, x, y, 14, 14); ctx.fill(); }
    },
    /** 圍巾：繞脖子一圈、右邊垂一截。 */
    scarf(ctx, C, X, { color, c2 }) {
        stroke(ctx, X.paper(color), 50, () => { ctx.moveTo(388, 598); ctx.quadraticCurveTo(512, 648, 636, 598); });
        ctx.fillStyle = X.paper(color); ctx.beginPath(); ctx.roundRect(556, 610, 60, 128, 22); ctx.fill();
        ctx.fillStyle = X.print(c2); for (const y of [664, 698]) ctx.fillRect(556, y, 60, 15);
    },
    /** 橘色的腳掌（企鵝）：蓋在腳上，坐著的時候不畫。 */
    feet(ctx, C, X, { color }, sit) {
        if (sit) return;
        ctx.fillStyle = X.paper(color); both(ctx, () => { oval(ctx, 421, 922, 68, 26); ctx.fill(); });
    },
    /** 坐著時朝前的腳掌換一個顏色（企鵝；寫在 soles 那一格，蓋在 bear.js 畫的腳掌上面）。 */
    soleColor(ctx, C, X, { color, dark }) {
        both(ctx, () => {
            ctx.fillStyle = X.paper(color); oval(ctx, 404, 868, 66, 60); ctx.fill();
            for (const x of [382, 404, 426]) stroke(ctx, X.print(dark), 8, () => { ctx.moveTo(x, 826); ctx.lineTo(x, 846); });
        });
    }
};

// 眼睛、嘴跟小熊不一樣的（不寫就是小熊那一種）
const EYES = {
    /** 整組眼睛搬到別的地方（青蛙：頭頂的眼睛座上）；white＝底下墊一個白圓的半徑。 */
    at(ctx, C, X, { dx = 0, dy = 0, white = 0, whiteColor = '#fffdf4' }, kind) {
        if (white) { ctx.fillStyle = X.print(whiteColor); both(ctx, () => { oval(ctx, EYE.x + dx, EYE.y + dy, white, white); ctx.fill(); }); }
        ctx.save(); ctx.translate(dx, dy); drawEye(ctx, C, 'l', kind); ctx.restore();
        ctx.save(); ctx.translate(-dx, dy); drawEye(ctx, C, 'r', kind); ctx.restore();
    }
};
const MOUTHS = {
    /** 小熊的嘴往下移（鼻子大的：小豬、無尾熊、河馬）。 */
    shift(ctx, C, X, { dy = 0 }, kind) { ctx.save(); ctx.translate(0, dy); drawMouth(ctx, C, kind); ctx.restore(); },
    /** 很寬的嘴（青蛙）。 */
    wide(ctx, C, X, o, kind) {
        if (kind === 'happy' || kind === 'talk2') {
            ctx.fillStyle = C.ink;
            ctx.beginPath(); ctx.moveTo(408, 448); ctx.quadraticCurveTo(512, 474, 616, 448); ctx.bezierCurveTo(606, 524, 560, 546, 512, 546); ctx.bezierCurveTo(464, 546, 418, 524, 408, 448); ctx.fill();
            ctx.save(); ctx.clip(); ctx.fillStyle = C.blush; oval(ctx, 512, 548, 50, 26); ctx.fill(); ctx.restore();
        } else {
            const d = kind === 'idle' ? 1 : 0.6;
            stroke(ctx, C.ink, 9, () => { ctx.moveTo(512 - 112 * d, 452); ctx.quadraticCurveTo(512, 452 + 76 * d, 512 + 112 * d, 452); });
        }
    },
    /** 嘴喙下面一道小弧（企鵝）。 */
    under(ctx, C, X, { y = 468 }, kind) {
        const w = kind === 'happy' || kind === 'talk2' ? 30 : 22;
        stroke(ctx, C.ink, 8, () => { ctx.moveTo(512 - w, y); ctx.quadraticCurveTo(512, y + w * 0.7, 512 + w, y); });
    }
};

// 十三個新同學（加上兔子、貓共十五個）。s＝比小熊大幾倍；w／h＝整隻佔多大（世界單位，量出來的，見 friends-sheet.html）。
// 主色兩兩不一樣，也避開小熊的黃、爸爸媽媽的毛色、大象老師的灰藍、貓的橘；每隻一件不同的衣服。名字不在這裡（台詞那邊決定）。
export const CLASSMATES = [
    { id: 'pig', animal: '小豬', sleepFlop: 26, s: 0.94, w: 2.6, h: 3.4, fur: '#f5a6b6', deep: '#e7889d', cream: '#fbd6dc', blush: '#f07f95',
        behind: [['curlTail']],
        ears: [['pointEars', { pts: [[300, 240], [252, 100], [416, 142]], round: 40, inner: [[316, 204], [290, 136], [368, 156]], innerRound: 18 }]],
        face: [['blush', { dy: 6 }], ['snout', { color: '#ee90a5', hole: '#c8607a' }]],
        mouth: ['shift', { dy: 64 }],
        clothes: [['overalls', { color: '#5b8fd6', c2: '#f7cf4a' }]] },
    { id: 'monkey', animal: '猴子', s: 0.94, w: 3.0, h: 3.4, fur: '#9b6a45', deep: '#7e5235', cream: '#f4d6ab', blush: '#f08f7a',
        behind: [['tail', { p: [[636, 826], [800, 852], [856, 736], [824, 650]], width: 28 }]],
        ears: [['roundEars', { x: 250, y: 388, r: 84, inner: 0.62, innerColor: '#f4d6ab' }]],
        face: [['faceMask', {}], ['blush', {}], ['ovalNose', { y: 428, rx: 15, ry: 10 }]],
        clothes: [['shirt', { color: '#9ccc4f', detail: 'stripes', c2: '#fbf7e4' }]] },
    { id: 'dog', animal: '小狗', s: 0.94, w: 2.8, h: 3.4, fur: '#e6c8a0', deep: '#cfa97c', cream: '#fcf3e3', blush: '#f39a8a',
        behind: [['tail', { p: [[640, 838], [702, 848], [764, 838], [802, 794]], width: 34 }]],
        face: [['patch', { color: '#c58f60', x: 632, y: 372, rx: 70, ry: 78 }], ['muzzle', { rx: 92, ry: 74 }], ['blush', {}], ['nose', { k: 1.08 }]],
        top: [['flopEars', { color: '#8a5d3b' }]],
        clothes: [['shirt', { color: '#4fa86f', detail: 'star', c2: '#f7cf4a' }]] },
    { id: 'koala', animal: '無尾熊', s: 0.94, w: 3.2, h: 3.4, fur: '#c2b8ac', deep: '#a69b8e', cream: '#f4eee5', blush: '#f4a0a8',
        ears: [['fluffEars', { innerColor: '#f4eee5' }]],
        face: [['blush', {}], ['ovalNose', { y: 428, rx: 40, ry: 52 }]],
        mouth: ['shift', { dy: 44 }],
        clothes: [['overalls', { color: '#e2a63a', c2: '#fbf7e4' }]] },
    { id: 'frog', animal: '青蛙', s: 0.9, w: 2.6, h: 3.3, fur: '#79c267', deep: '#5ea552', cream: '#e0f1ba', blush: '#f4a08a',
        ears: [['eyeBumps', {}]],
        face: [['blush', { dy: -8 }], ['dots', { dots: [[494, 402, 6], [530, 402, 6]] }]],
        eyes: ['at', { dx: 4, dy: -240, white: 58 }],
        mouth: ['wide', {}],
        clothes: [['shirt', { color: '#f6923a', detail: 'dots', c2: '#fbf7e4' }]] },
    { id: 'penguin', animal: '企鵝', s: 0.9, w: 2.6, h: 3.1, fur: '#3f5a86', deep: '#324a70', cream: '#fdf9ef', blush: '#f4a08a',
        face: [['faceMask', { eye: [424, 392, 128, 150], low: [512, 470, 172, 96] }], ['blush', {}], ['beak', { color: '#f6a13a' }]],
        mouth: ['under', {}],
        clothes: [['feet', { color: '#f6a13a' }], ['scarf', { color: '#e8564a', c2: '#fbf7e4' }]],
        soles: [['soleColor', { color: '#f6a13a', dark: '#dd8420' }]] },
    { id: 'lion', animal: '獅子', s: 0.98, w: 3.2, h: 3.7, fur: '#efc98e', deep: '#dba865', cream: '#fbeed3', blush: '#f4a08a',
        behind: [['tail', { p: [[640, 842], [722, 858], [792, 840], [820, 792]], width: 20, tip: 'tuft', tipColor: '#b9622c' }]],
        ears: [['mane', { color: '#b9622c', dark: '#a15221' }], ['roundEars', { x: 318, y: 146, r: 64 }]],
        face: [['muzzle', { rx: 90, ry: 72 }], ['blush', {}], ['nose', { color: '#8a4a2c' }]],
        clothes: [['shirt', { color: '#8f6fd0', detail: 'pocket', c2: '#f7cf4a' }]] },
    { id: 'hippo', animal: '河馬', s: 0.98, w: 2.6, h: 3.5, fur: '#b6a3d9', deep: '#9c87c6', cream: '#dcd0ef', blush: '#f49ab0',
        ears: [['roundEars', { x: 336, y: 130, r: 52, inner: 0.52, innerColor: '#f3b4c6' }]],
        face: [['blush', { dx: -18, dy: -34 }], ['wideMuzzle', { color: '#cfc1ea', hole: '#8f79bb' }]],
        mouth: ['shift', { dy: 46 }],
        clothes: [['shirt', { color: '#5cc7ac', detail: 'heart', c2: '#fbf7e4' }]] },
    { id: 'raccoon', animal: '浣熊', s: 0.92, w: 3.0, h: 3.4, fur: '#8f8ba3', deep: '#76728b', cream: '#f6efe2', blush: '#f4a08a',
        behind: [['tail', { p: [[636, 830], [790, 856], [858, 760], [832, 632]], width: 56, tip: 'rings', tipColor: '#55506a' }]],
        ears: [['pointEars', { pts: [[300, 252], [278, 100], [430, 142]], round: 40, inner: [[322, 214], [308, 142], [384, 164]], innerRound: 16, innerColor: '#55506a' }]],
        face: [['eyeMask', { color: '#55506a', ring: '#fdf8ec', grow: 10 }], ['muzzle', { rx: 86, ry: 66, dy: 6 }], ['blush', { dx: -6, dy: 40, k: 0.86 }], ['nose', {}]],
        clothes: [['shirt', { color: '#e2493f', detail: 'stripes', c2: '#fbf7e4' }]] },
    { id: 'deer', animal: '小鹿', sleepFlop: 30, s: 0.94, w: 3.2, h: 3.8, fur: '#cf9460', deep: '#b47a48', cream: '#fbeed8', blush: '#f49a8a',
        ears: [['antlers', { color: '#8a5f3c' }], ['leafEars', { from: [300, 232, 46], to: [166, 176, 20], innerColor: '#f6c9b0' }]],
        face: [['dots', { color: '#fbeed8', dots: [[440, 214, 15], [512, 180, 17], [584, 214, 15], [476, 268, 11], [548, 268, 11]] }], ['muzzle', { rx: 80, ry: 64, dy: 6 }], ['blush', {}], ['ovalNose', { y: 420, rx: 27, ry: 20 }]],
        clothes: [['dress', { color: '#f48fb1', c2: '#fbf7e4' }]] },
    { id: 'fox', animal: '狐狸', sleepFlop: 30, s: 0.94, w: 3.2, h: 3.7, fur: '#e85f2f', deep: '#cc4c22', cream: '#fff4e2', blush: '#f48a7a',
        behind: [['tail', { p: [[630, 826], [806, 858], [888, 740], [842, 608]], width: 74, tip: 'white', tipColor: '#fff4e2' }]],
        ears: [['pointEars', { pts: [[286, 268], [240, 40], [452, 128]], round: 30, inner: [[308, 214], [276, 100], [392, 144]], innerRound: 14, innerColor: '#5b3a2e' }]],
        face: [['cheeks', {}], ['blush', {}], ['nose', { k: 0.86 }]],
        clothes: [['shirt', { color: '#3d5a8c', detail: 'stripes', c2: '#fbf7e4' }], ['scarf', { color: '#58b368', c2: '#fbf7e4' }]] },
    { id: 'cow', animal: '乳牛', sleepFlop: 30, s: 0.98, w: 3.2, h: 3.6, fur: '#f6eedd', deep: '#ddd2bd', cream: '#fffdf6', blush: '#f4a0a8',
        ears: [['horns', { color: '#d9a548' }], ['leafEars', { from: [296, 240, 44], to: [166, 226, 24], innerColor: '#f5b5bd', color: '#5a5560' }]],
        face: [['patch', { color: '#5a5560', x: 330, y: 206, rx: 112, ry: 92, turn: -20 }], ['patch', { color: '#5a5560', x: 734, y: 486, rx: 70, ry: 96, turn: 12 }], ['patch', { color: '#5a5560', x: 622, y: 196, rx: 60, ry: 44, turn: 14 }],
            ['blush', { dx: -14, dy: -26 }], ['wideMuzzle', { color: '#f5b5bd', hole: '#d9808f', y: 474, rx: 128, ry: 84, holeY: 452, holeX: 474 }]],
        mouth: ['shift', { dy: 46 }],
        clothes: [['overalls', { color: '#ef6f5e', c2: '#fbf7e4' }], ['bell', {}]] },
    { id: 'squirrel', animal: '松鼠', s: 0.9, w: 3.4, h: 3.3, fur: '#a8623a', deep: '#8c4e2b', cream: '#fbe9cf', blush: '#f4937f',
        behind: [['bushyTail', { light: '#e9bd8a' }]],
        ears: [['pointEars', { pts: [[322, 214], [300, 70], [428, 128]], round: 26, inner: [[340, 180], [326, 112], [390, 138]], innerRound: 12 }]],
        face: [['muzzle', { rx: 104, ry: 70, dy: 8 }], ['blush', {}], ['nose', { k: 0.72 }]],
        top: [['teeth', {}]],
        clothes: [['shirt', { color: '#f7cf4a', detail: 'pocket', c2: '#a8623a' }]] }
];

// 不是同學的客人（2026-12-16）：不進 CLASSMATE_IDS（不會被挑進幼稚園的同學池、也不會出現在錄音室的同學分頁），
// 其他跟同學一模一樣（同一套零件、drawFriend／classmateInks 都能用）。
//   wolf：小熊問時間（What's the time, Mr. Wolf?）的狼。圓臉、笑笑的、不畫牙、沒有眉毛；冷灰色的毛、藍上衣、紅領結（Mr. Wolf）。
export const GUESTS = [
    { id: 'wolf', animal: '狼', s: 1.04, w: 3.4, h: 3.9, fur: '#8796a6', deep: '#6f7e8f', cream: '#f7f2ea', blush: '#f4a0a8',
        behind: [['tail', { p: [[630, 826], [806, 862], [892, 744], [852, 600]], width: 84, tip: 'white', tipColor: '#f7f2ea' }]],
        ears: [['pointEars', { pts: [[284, 270], [250, 30], [452, 124]], round: 30, inner: [[310, 218], [284, 92], [398, 142]], innerRound: 14, innerColor: '#f7f2ea' }]],
        face: [['cheeks', {}], ['patch', { color: '#f7f2ea', x: 512, y: 236, rx: 30, ry: 70 }], ['blush', {}], ['nose', { k: 1.12, color: '#3f4754' }]],
        clothes: [['shirt', { color: '#4a8fd8' }], ['bowtie', { color: '#e2493f', knot: '#c63a32' }]] }
];

function makeKind(row) {
    const run = (list, ctx, C, A, sit) => { const X = tint(A); for (const [name, o = {}] of list || []) PARTS[name](ctx, C, X, o, sit); };
    const K = {
        mouth: row.mouth ? (ctx, C, A, kind) => MOUTHS[row.mouth[0]](ctx, C, tint(A), row.mouth[1] || {}, kind) : row.mouth !== false,
        ears: (ctx, C, A, flop = 0) => run(row.ears, ctx, C, A, flop),
        face: (ctx, C, A) => run(row.face, ctx, C, A),
        clothes: (ctx, C, A, sit) => run(row.clothes, ctx, C, A, sit)
    };
    if (row.behind) K.behind = (ctx, C, A, sit) => run(row.behind, ctx, C, A, sit);
    if (row.soles) K.soles = (ctx, C, A) => run(row.soles, ctx, C, A);
    if (row.top) K.top = (ctx, C, A) => run(row.top, ctx, C, A);
    if (row.eyes) K.eyes = (ctx, C, A, kind) => EYES[row.eyes[0]](ctx, C, tint(A), row.eyes[1] || {}, kind);
    return K;
}
const SLEEP_FLOP = { rabbit: 42 };                       // 睡覺時耳朵往外倒幾度（兔子的 42 跟 props-day.js 現在用的一樣）
for (const row of CLASSMATES.concat(GUESTS)) {
    FRIENDS[row.id] = { s: row.s, w: row.w, h: row.h, fur: row.fur, deep: row.deep, cream: row.cream, blush: row.blush };
    KINDS[row.id] = makeKind(row);
    if (row.sleepFlop) SLEEP_FLOP[row.id] = row.sleepFlop;
}
/** 睡覺時露出來的那顆頭（午睡那一站）：閉眼、耳朵照各自的角度往外倒。兔子畫出來跟 props-day.js 現在的一樣（flop 42）。C／A 跟 drawFriendHead 一樣。 */
export function drawSleepHead(ctx, kind, C, A) {
    drawFriendHead(ctx, kind, C, A, { eyes: 'sleep', mouth: 'sleep', flop: SLEEP_FLOP[kind] || 0 });
}
/** 十五個同學的 id（兔子、貓在最前面）。 */
export const CLASSMATE_IDS = ['rabbit', 'cat', ...CLASSMATES.map(row => row.id)];

/**
 * 同學的顏色過一手紙卡的 ink()（不給 ink 就是原色）：回 { colors, acc }，直接交給 drawFriend／drawFriendHead。
 * 毛、深一階是一層紙；肚子、五官、腮紅是印的；零件自己的顏色看零件（X.paper／X.print）。只給表裡的十三隻用——兔子、貓的 acc 在 props.js。
 */
export function classmateInks(id, ink = c => c) {
    const F = FRIENDS[id];
    if (!CLASSMATES.concat(GUESTS).some(row => row.id === id)) throw new Error(`classmateInks：${id} 不是表裡的同學（兔子、貓、大象老師的衣服顏色在 props.js 的 FRIEND_ACC，用那邊的 friendInkSet）`);
    return {
        colors: {
            get fur() { return ink(F.fur); }, get deep() { return ink(F.deep); },
            get cream() { return ink(F.cream, 'print'); }, get ink() { return ink(BEAR_COLORS.ink, 'print'); }, get blush() { return ink(F.blush, 'print'); }
        },
        acc: { ink }
    };
}
/** 畫一個同學（表裡的十三隻）。opts：pose（PAPER_POSES 的名字，預設 stand；'seat' 是坐著）、ink（紙卡的 ink，不給就是原色）。 */
export function drawClassmate(ctx, id, { pose = 'stand', ink } = {}) {
    drawFriend(ctx, id, { pose, ...classmateInks(id, ink) });
}

// ===============================================================================================================
// 骨架（2026-12-24）：把一隻拆成「會自己動的那幾層」，給 dolls.js／doll-rig.js 畫成零件圖。
// 只是把上面現有的畫法分開叫，沒有另外的畫法——改樣子還是改上面，骨架重跑 python tools/doll-rig.py 就會跟著變。
//   tail { draw, at }      尾巴和它的關節（沒有就 null）
//   leg(ctx, C, A)         畫在腿上的東西（企鵝橘色的腳掌；沒有就 null）
//   body(ctx, C, A, sit)   衣服（身體本身用 bear.js 的 drawTorso）
//   crown(ctx, C, A)       頭後面、不會自己動的（角、鬃毛、青蛙的眼睛座）
//   ear { draw, at, over } 耳朵和耳根（畫的是左右兩隻；over＝垂在臉前面的）
//   head(ctx, C, A)        頭、臉上印的東西
//   eyes / mouth(ctx, C, A, kind)；top 蓋在嘴上面的（松鼠的門牙）；trunk { draw, at } 象鼻
// ===============================================================================================================
const MOVING_EARS = ['roundEars', 'fluffEars', 'pointEars', 'leafEars', 'flopEars'];
const towardHead = (x, y, d) => { const n = Math.hypot(512 - x, 378 - y); return [x + (512 - x) / n * d, y + (378 - y) / n * d]; };
/** 耳根在哪（左邊那一隻）：圓的往頭裡面一點、尖的是底邊中間、葉子形和垂的是長出來的那一點。 */
function earRoot([name, o = {}]) {
    if (name === 'roundEars') return towardHead(o.x ?? 301, o.y ?? 178, (o.r ?? 88) * 0.7);
    if (name === 'fluffEars') return towardHead(o.x ?? 262, o.y ?? 196, (o.r ?? 112) * 0.7);
    if (name === 'pointEars') return [(o.pts[0][0] + o.pts[2][0]) / 2, (o.pts[0][1] + o.pts[2][1]) / 2];
    const from = o.from || [318, 172];
    return [from[0], from[1]];
}
export function friendLayers(kind) {
    const K = KINDS[kind], row = CLASSMATES.concat(GUESTS).find(r => r.id === kind);
    if (!K) throw new Error('friendLayers：沒有這個朋友 ' + kind);
    const run = list => (list && list.length ? (ctx, C, A, sit) => { const X = tint(A); for (const [name, o = {}] of list) PARTS[name](ctx, C, X, o, sit); } : null);
    const eyes = K.eyes ? (ctx, C, A, k) => K.eyes(ctx, C, A, k) : (ctx, C, A, k) => { drawEye(ctx, C, 'l', k); drawEye(ctx, C, 'r', k); };
    const mouth = typeof K.mouth === 'function' ? (ctx, C, A, k) => K.mouth(ctx, C, A, k) : K.mouth ? (ctx, C, A, k) => drawMouth(ctx, C, k) : null;
    const skull = (ctx, C, A) => { ctx.fillStyle = C.fur; headPath(ctx); ctx.fill(); K.face(ctx, C, A); };
    if (!row) {                                                  // 兔子、貓、大象老師是手寫的
        const at = { rabbit: [432, 170], cat: [361, 199], elephant: [352, 366] }[kind];
        return {
            tail: K.behind ? { draw: K.behind, at: [630, 824] } : null, leg: null, body: K.clothes, crown: null,
            ear: { draw: K.ears, at, over: false },
            head: (ctx, C, A) => { skull(ctx, C, A); if (K.bow) K.bow(ctx, C, A); else if (K.top) K.top(ctx, C, A); },   // 貓額頭的短紋、老師的蝴蝶結跟頭一起動
            eyes, mouth, top: null, trunk: K.trunk ? { draw: K.trunk, at: [512, 440] } : null
        };
    }
    const ears = row.ears || [], over = (row.top || []).filter(p => MOVING_EARS.includes(p[0])), under = ears.filter(p => MOVING_EARS.includes(p[0]));
    const ear = over[0] || under[0], tail = row.behind && row.behind[0];
    return {
        tail: tail ? { draw: run(row.behind), at: tail[0] === 'curlTail' ? [650, 862] : tail[0] === 'bushyTail' ? [640, 806] : tail[1].p[0] } : null,
        leg: run((row.clothes || []).filter(p => p[0] === 'feet')),
        body: run((row.clothes || []).filter(p => p[0] !== 'feet')),
        crown: run(ears.filter(p => !MOVING_EARS.includes(p[0]))),
        ear: ear ? { draw: run([ear]), at: earRoot(ear), over: !!over[0] } : null,
        soles: K.soles || null,
        head: skull, eyes, mouth, top: run((row.top || []).filter(p => !MOVING_EARS.includes(p[0]))), trunk: null
    };
}
