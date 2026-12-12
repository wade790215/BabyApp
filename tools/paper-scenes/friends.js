// 場景裡的朋友（兔子、貓、大象老師）：跟蜂蜜小熊同一套畫法（2026-12-12）。
// 頭形、身體、手腳、圓點眼睛、腮紅的位置、姿勢表、深色（#424c61）全部用 bear.js 的；每一隻只換一組顏色、自己的耳朵和鼻口、身上的衣服。
// 沒有外框線——跟小熊一樣，只有「深一階」的色塊和幾條短線。
// 座標是 bear.js 的設計座標（1024×1024、y 往下）。**這支不改 bear.js 的任何畫法**（App 的小熊不該跟著朋友變）。
import { PAPER_POSES, BEAR_JOINTS, MID, EYE, BLUSH, MUZZLE, headPath, torsoPath, oval, taper, stroke, both,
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
        top(ctx, C, A) {
            ctx.fillStyle = C.deep; taper(ctx, 512, 440, 46, 512, 618, 33); ctx.fill();          // 象鼻：垂到胸口
            for (const y of [520, 566]) stroke(ctx, C.fur, 9, () => { ctx.moveTo(486, y); ctx.quadraticCurveTo(512, y + 9, 538, y); });
            ctx.fillStyle = A.bow;                                                              // 頭頂的蝴蝶結
            both(ctx, () => { ctx.beginPath(); ctx.moveTo(512, 100); ctx.lineTo(424, 52); ctx.lineTo(424, 142); ctx.closePath(); ctx.fill(); });
            oval(ctx, 512, 99, 24, 24); ctx.fill();
        },
        clothes(ctx, C, A, sit) {                               // 粉紅洋裝、奶油色圍裙、一顆紅點
            onBody(ctx, sit, () => { ctx.fillStyle = A.dress; ctx.fillRect(320, 530, 384, 400); });
            ctx.fillStyle = A.apron; ctx.beginPath(); ctx.roundRect(442, 650, 140, 150, 30); ctx.fill();
            ctx.fillStyle = A.dot; oval(ctx, 512, 722, 24, 24); ctx.fill();
        }
    }
};

/** 只畫頭（耳朵、臉、眼睛、嘴）。eyes／mouth 是 bear.js 的名字；flop＝耳朵往外倒幾度。 */
export function drawFriendHead(ctx, kind, C, A, { eyes = 'dot', mouth = 'idle', flop = 0, fold = false } = {}) {
    const K = KINDS[kind];
    if (fold) drawFold(ctx, C);
    K.ears(ctx, C, A, flop);
    ctx.fillStyle = C.fur; headPath(ctx); ctx.fill();
    K.face(ctx, C, A);
    drawEye(ctx, C, 'l', eyes); drawEye(ctx, C, 'r', eyes);
    if (K.mouth) drawMouth(ctx, C, mouth);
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
    if (K.behind) K.behind(ctx, C, A);
    arms('back');
    if (!P.sit) { drawLeg(ctx, C, 'l'); drawLeg(ctx, C, 'r'); }
    drawTorso(ctx, C, !!P.sit);
    K.clothes(ctx, C, A, !!P.sit);
    if (P.sit) { drawSole(ctx, C, 'l'); drawSole(ctx, C, 'r'); }
    arms('mid');
    ctx.save();
    if (P.tilt) { ctx.translate(NECK[0], NECK[1]); ctx.rotate(rad(P.tilt)); ctx.translate(-NECK[0], -NECK[1]); }
    drawFriendHead(ctx, kind, C, A, { eyes: P.eyes, mouth: P.mouth, fold: true });
    ctx.restore();
    arms('front');
    ctx.restore();
}
