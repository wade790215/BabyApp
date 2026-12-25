// 「排一排」的圖卡（2026-12-25）：四個故事、每個四張，App 那邊是 web/assets/play/seq_{故事}_{第幾步}.png（512、去背）。
// 由 bear-rig.html?play 畫（python tools/bear-rig.py --play）；小熊用 bear.js 同一份畫法，所以一定是同一隻。
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 7 節。只有平塗色塊、沒有框線。
//
// 座標是 1024×1024、原點左上。同一個故事四張的鏡頭、大小都一樣，只有「這一步多了什麼」不同——小孩才比得出順序。
// 卡片的底是白的：白色、很淡的東西（泡泡、水、毛巾）要用看得到的顏色。
import { BEAR_COLORS as C, drawBear, drawCap, drawPackBack, drawPackStraps, handAt, oval, stroke } from './bear.js';

const PACK = { pack: '#6fb6e0', buckle: '#f6c84a' }, CAP = { cap: '#3fa39d', capDark: '#2f8a85', button: '#f6c84a' };   // 跟場景裡上幼稚園那一套同色
const MUD = '#9a6b43', FOAM = '#a9dcf2', FOAM_LIGHT = '#dff3fb', WATER = '#5fb3e6', STEEL = '#8fa3b3';
const POT = '#d9825b', POT_RIM = '#c46d48', SOIL = '#7a5236', LEAF = '#6fb565', LEAF_DARK = '#559a4d';
const BED = { wood: '#c98f58', pillow: '#dfe8f2', sheet: '#7fb4e6', fold: '#cfe3f5', dot: '#a5cbee' };

const fill = (g, color, draw) => { g.fillStyle = color; g.beginPath(); draw(); g.fill(); };
const dot = (g, color, x, y, rx, ry = rx) => { g.fillStyle = color; oval(g, x, y, rx, ry); g.fill(); };
const box = (g, color, x, y, w, h, r) => fill(g, color, () => g.roundRect(x, y, w, h, r));
/** 縮成 k 倍、腳底中間放在 (x, y) 畫小熊（在裡面畫的東西用小熊自己的座標）。 */
const bearAt = (g, x, y, k, draw) => { g.save(); g.translate(x - 512 * k, y - 941 * k); g.scale(k, k); draw(); g.restore(); };
const pose = (o = {}) => ({ arm: [0, 0], layer: ['mid', 'mid'], tilt: 0, eyes: 'dot', mouth: 'idle', ...o });
/** 水滴：尖的朝上，(x, y) 是圓的那一頭的中心。 */
const drop = (g, x, y, s) => fill(g, WATER, () => {
    g.moveTo(x, y - s * 1.9);
    g.bezierCurveTo(x + s * 0.3, y - s * 1.1, x + s, y - s * 0.6, x + s, y);
    g.arc(x, y, s, 0, Math.PI);
    g.bezierCurveTo(x - s, y - s * 0.6, x - s * 0.3, y - s * 1.1, x, y - s * 1.9);
});
const bubble = (g, x, y, r) => { dot(g, FOAM, x, y, r); dot(g, FOAM_LIGHT, x - r * 0.28, y - r * 0.28, r * 0.42); };
const star = (g, color, cx, cy, s) => fill(g, color, () => {
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.48 : s; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
});

// ---- 出門：什麼都沒戴 → 戴帽子 → 背書包 → 揮手 ----
function out(g, { cap = false, pack = false, wave = false }) {
    bearAt(g, 490, 985, 0.98, () => drawBear(g, {
        pose: wave ? pose({ arm: [0, 78], tilt: 4, eyes: 'happy', mouth: 'happy' }) : pose(),
        extra: {
            behind: c => { if (pack) drawPackBack(c, PACK); },
            arms: c => { if (pack) drawPackStraps(c, PACK); },
            head: c => { if (cap) drawCap(c, CAP); }
        }
    }));
    if (wave) {                                              // 手旁邊兩道弧：在揮
        const [hx, hy] = handAt('r', 78), x = 490 + (hx - 512) * 0.98, y = 985 + (hy - 941) * 0.98;
        for (const r of [78, 112]) stroke(g, C.blush, 15, () => g.arc(x, y, r, -0.95, 0.25));
    }
}

// ---- 洗澡：泥巴 → 滿身泡泡 → 沖水 → 包毛巾 ----
const bathBear = (g, opts) => bearAt(g, 512, 985, 0.84, () => drawBear(g, opts));
const BATH = {
    1: g => {
        dot(g, MUD, 512, 962, 330, 40);
        bathBear(g, { pose: pose() });
        for (const [x, y, rx, ry] of [[372, 330, 56, 42], [420, 372, 26, 20], [640, 300, 40, 32], [668, 560, 40, 30], [474, 760, 62, 46], [545, 812, 32, 24], [352, 790, 34, 28], [640, 700, 34, 40], [590, 930, 44, 24], [436, 936, 40, 20]]) dot(g, MUD, x, y, rx, ry);
        for (const [x, y, r] of [[212, 900, 20], [810, 880, 24], [170, 830, 13]]) dot(g, MUD, x, y, r);
    },
    2: g => {
        bathBear(g, { pose: pose({ eyes: 'happy', mouth: 'happy' }) });
        for (const [x, y, r] of [[380, 262, 62], [650, 262, 62], [452, 214, 74], [582, 208, 78], [516, 150, 66],              // 頭上一大堆
            [330, 640, 54], [310, 730, 62], [388, 700, 48], [694, 640, 54], [716, 734, 62], [636, 706, 48], [452, 770, 58], [560, 780, 62], [506, 700, 44],
            [380, 850, 58], [470, 880, 54], [566, 884, 56], [656, 850, 58], [300, 860, 46], [734, 862, 46],
            [176, 520, 34], [850, 470, 40], [862, 610, 24], [160, 640, 22], [800, 330, 26], [214, 370, 28]]) bubble(g, x, y, r);
    },
    3: g => {
        box(g, STEEL, 860, 40, 34, 930, 17); box(g, STEEL, 500, 40, 394, 34, 17);                                             // 水管
        fill(g, STEEL, () => { g.moveTo(462, 60); g.lineTo(562, 60); g.lineTo(640, 138); g.lineTo(384, 138); });              // 蓮蓬頭
        g.save(); g.translate(512, 985); g.scale(0.86, 0.86); g.translate(-512, -985);
        bathBear(g, { pose: pose({ eyes: 'sleep', mouth: 'happy' }) });
        g.restore();
        for (const [x, y, s] of [[404, 216, 19], [512, 200, 19], [620, 216, 19], [330, 300, 21], [694, 300, 21], [262, 430, 21], [768, 430, 21], [236, 600, 21], [792, 600, 21], [262, 770, 21], [768, 770, 21], [452, 420, 15], [580, 440, 15], [470, 800, 17], [556, 850, 17]]) drop(g, x, y, s);
        dot(g, FOAM, 512, 976, 300, 26);
    },
    4: g => {
        const T = '#f59db0', T2 = '#fbc9d3';
        bathBear(g, { pose: pose({ eyes: 'happy', mouth: 'happy' }) });
        g.save(); g.translate(512, 985); g.scale(0.84, 0.84); g.translate(-512, -941);
        fill(g, T, () => { g.moveTo(330, 566); g.quadraticCurveTo(512, 640, 694, 566); g.bezierCurveTo(800, 640, 812, 780, 776, 880); g.quadraticCurveTo(512, 920, 248, 880); g.bezierCurveTo(212, 780, 224, 640, 330, 566); });   // 大毛巾
        stroke(g, T2, 26, () => { g.moveTo(268, 826); g.quadraticCurveTo(512, 868, 756, 826); });
        stroke(g, T2, 18, () => { g.moveTo(566, 604); g.quadraticCurveTo(520, 720, 548, 846); });
        fill(g, T, () => { g.moveTo(296, 236); g.bezierCurveTo(330, 84, 440, 50, 512, 50); g.bezierCurveTo(584, 50, 694, 84, 728, 236); g.quadraticCurveTo(512, 152, 296, 236); });   // 頭上的毛巾
        stroke(g, T2, 20, () => { g.moveTo(318, 196); g.quadraticCurveTo(512, 116, 706, 196); });
        g.restore();
        star(g, '#f6c84a', 170, 420, 44); star(g, '#f6c84a', 866, 380, 52); star(g, '#f6c84a', 846, 560, 28);
    }
};

// ---- 睡覺：刷牙 → 在床上看書 → 躺好蓋被 → 晚上睡著 ----
/** 床（從正面看）＋裡面的小熊：up＝小熊坐高一點，blanket＝被子的上緣在哪。 */
function bed(g, { up = 0, blanket, eyes = 'dot', mouth = 'idle', look }) {
    box(g, BED.wood, 128, 268, 768, 640, 90);
    box(g, BED.wood, 150, 880, 70, 100, 24); box(g, BED.wood, 804, 880, 70, 100, 24);
    box(g, BED.pillow, 214, 350 - up * 0.3, 596, 300, 110);
    g.save(); g.beginPath(); g.rect(0, 0, 1024, 880); g.clip();                                                              // 腳在被子裡，不要從床底下露出來
    bearAt(g, 512, 1090 - up, 0.8, () => drawBear(g, { pose: pose({ eyes, mouth, look }) }));
    g.restore();
    fill(g, BED.sheet, () => { g.roundRect(108, blanket, 808, 930 - blanket, 60); });
    box(g, BED.fold, 108, blanket, 808, 74, 37);
    for (const [x, y] of [[220, 0.42], [390, 0.7], [560, 0.42], [730, 0.7], [840, 0.38]]) dot(g, BED.dot, x, blanket + (930 - blanket) * y, 22);
}
const BEDTIME = {
    1: g => {
        const [hx, hy] = handAt('r', 124);
        bearAt(g, 512, 985, 0.98, () => drawBear(g, {
            pose: pose({ arm: [0, 124], layer: ['mid', 'front'], mouth: 'happy' }),
            extra: { head: c => {
                stroke(c, '#ef7a63', 30, () => { c.moveTo(hx + 50, hy + 6); c.lineTo(500, 492); });                             // 牙刷：柄穿過手，刷毛在嘴邊
                box(c, '#7fb4e6', 478, 446, 62, 36, 10);
                for (const [x, y, r] of [[462, 506, 20], [500, 524, 25], [540, 518, 20], [444, 478, 14]]) bubble(c, x, y, r);
            } }
        }));
        star(g, '#f6c84a', 160, 300, 40); star(g, '#f6c84a', 120, 460, 24);
    },
    2: g => {
        bed(g, { up: 130, blanket: 770, look: [0, 9] });
        fill(g, '#ef7a63', () => { g.moveTo(512, 648); g.quadraticCurveTo(400, 590, 262, 624); g.lineTo(262, 846); g.quadraticCurveTo(400, 812, 512, 868); g.quadraticCurveTo(624, 812, 762, 846); g.lineTo(762, 624); g.quadraticCurveTo(624, 590, 512, 648); });   // 封面
        fill(g, '#fff6dc', () => { g.moveTo(502, 662); g.quadraticCurveTo(400, 610, 286, 638); g.lineTo(286, 818); g.quadraticCurveTo(400, 790, 502, 838); });
        fill(g, '#fff6dc', () => { g.moveTo(522, 662); g.quadraticCurveTo(624, 610, 738, 638); g.lineTo(738, 818); g.quadraticCurveTo(624, 790, 522, 838); });
        dot(g, '#f6c84a', 392, 706, 38); dot(g, LEAF, 392, 768, 62, 18);                                                      // 書裡的圖：太陽和草地、一顆紅球
        dot(g, '#7fb4e6', 632, 712, 46); dot(g, '#ef7a63', 632, 712, 20);
        for (const x of [262, 762]) { dot(g, C.deep, x, 752, 48); dot(g, C.fur, x, 752, 42); }                               // 兩隻手抓著書
    },
    3: g => bed(g, { up: 130, blanket: 690 }),
    4: g => {
        box(g, '#3f4f86', 40, 24, 944, 976, 120);                                                                             // 天黑了
        dot(g, '#ffe08a', 800, 150, 80); dot(g, '#3f4f86', 764, 126, 70);
        star(g, '#ffe08a', 190, 150, 38); star(g, '#ffe08a', 400, 100, 24); star(g, '#ffe08a', 590, 168, 30);
        bed(g, { up: 130, blanket: 690, eyes: 'sleep', mouth: 'sleep' });
    }
};

// ---- 種花：種子 → 澆水 → 小芽 → 開花 ----
function pot(g) {
    fill(g, SOIL, () => g.ellipse(512, 640, 232, 48, 0, 0, Math.PI * 2));
    fill(g, POT, () => { g.moveTo(290, 700); g.lineTo(734, 700); g.lineTo(676, 950); g.quadraticCurveTo(672, 976, 640, 976); g.lineTo(384, 976); g.quadraticCurveTo(352, 976, 348, 950); });
    box(g, POT_RIM, 256, 640, 512, 90, 34);
}
const leaf = (g, color, x, y, len, angle) => { g.save(); g.translate(x, y); g.rotate(angle); fill(g, color, () => { g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -len * 0.5, len, 0); g.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0); }); g.restore(); };
const FLOWER = {
    1: g => {
        pot(g);
        fill(g, '#a8672e', () => { g.moveTo(512, 250); g.bezierCurveTo(600, 330, 606, 452, 512, 470); g.bezierCurveTo(418, 452, 424, 330, 512, 250); });   // 一顆大種子
        stroke(g, '#c98f58', 18, () => { g.moveTo(486, 340); g.quadraticCurveTo(468, 382, 482, 420); });
        for (const x of [430, 512, 594]) stroke(g, C.blush, 16, () => { g.moveTo(x, x === 512 ? 512 : 498); g.lineTo(x, x === 512 ? 566 : 546); });     // 往下掉
    },
    2: g => {
        pot(g);
        g.save(); g.translate(690, 250); g.rotate(-0.42);                                                                     // 澆水壺：往左邊倒
        stroke(g, '#3fa39d', 34, () => g.ellipse(120, 10, 104, 110, 0, -Math.PI * 0.6, Math.PI * 0.6));
        fill(g, '#5bbdb5', () => { g.moveTo(-104, -96); g.lineTo(104, -96); g.lineTo(134, 118); g.lineTo(-134, 118); });
        fill(g, '#5bbdb5', () => { g.moveTo(-110, 96); g.lineTo(-96, 20); g.lineTo(-274, -92); g.lineTo(-310, -40); });
        fill(g, '#3fa39d', () => { g.moveTo(-246, -110); g.lineTo(-312, -8); g.lineTo(-334, -36); g.lineTo(-282, -120); });
        g.restore();
        for (const [x, y, s] of [[352, 430, 21], [424, 452, 21], [330, 530, 21], [404, 556, 21], [474, 540, 21]]) drop(g, x, y, s);
    },
    3: g => {
        pot(g);
        stroke(g, LEAF_DARK, 28, () => { g.moveTo(512, 634); g.quadraticCurveTo(506, 560, 512, 500); });
        leaf(g, LEAF, 512, 508, 150, -0.55);
        g.save(); g.translate(1024, 0); g.scale(-1, 1); leaf(g, LEAF, 512, 508, 150, -0.55); g.restore();
    },
    4: g => {
        pot(g);
        stroke(g, LEAF_DARK, 30, () => { g.moveTo(512, 634); g.lineTo(512, 330); });
        leaf(g, LEAF, 516, 560, 170, -0.5);
        g.save(); g.translate(1024, 0); g.scale(-1, 1); leaf(g, LEAF, 516, 520, 170, -0.5); g.restore();
        for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; dot(g, '#f2879b', 512 + Math.cos(a) * 118, 230 + Math.sin(a) * 118, 82); }
        dot(g, '#f6c84a', 512, 230, 78);
    }
};

/** 每個故事的四張：STORIES[故事][第幾步](ctx)。 */
export const STORIES = {
    out: { 1: g => out(g, {}), 2: g => out(g, { cap: true }), 3: g => out(g, { cap: true, pack: true }), 4: g => out(g, { cap: true, pack: true, wave: true }) },
    bath: BATH,
    bed: BEDTIME,
    flower: FLOWER
};
