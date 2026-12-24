// 去公園的東西（2026-12-12）：池塘（鴨子、飼料杯、烏龜、青蛙、荷葉、魚）、大草地（風箏、泡泡水、小狗）、小徑（噴水池、小鳥）。
// 規矩照 props.js 開頭那三條（外形只描最外圈、每一塊要互相碰到、同色不重疊的用 many 併成一次）。
// 動物是「真的動物」（四隻腳或側面），不是穿衣服的朋友；但眼睛是小熊那種深色圓點、有腮紅，看起來才是同一個世界的。
// 每一樣都畫得偏大：鏡頭壓低之後立著的卡會矮一點，最短邊要 110 個畫布單位以上才點得到。
import { C, D, J, many, piece, eyeDot, eyesShut, withDoll } from './props.js';
import { BEAR_COLORS } from './bear.js';

const INK = BEAR_COLORS.ink;
export const WATER = '#bfe6f2', WATER_EDGE = '#e3f3f7', WATER_DEEP = '#a5d9ea';
const eye = eyeDot;
const blush = (g, ink, x, y, s = 1) => { g.fillStyle = ink('#f4a0a8', 'print'); D.ell(g, x, y, 0.15 * s, 0.1 * s); };

// ---- 池塘 ------------------------------------------------------------------------------------------------------------
/** 鴨媽媽和一隻小鴨，浮在一小片水上（float）。 */
export const drawDucks = (g, ink) => {
  J('water', () => { g.fillStyle = ink(WATER_DEEP); D.ell(g, 0.1, 0.3, 2.3, 0.3); });                                // 腳下的一片水
  J('tail', () => { g.fillStyle = ink('#fffaf0'); D.poly(g, [[-1.2, 1.2], [-1.95, 1.9], [-1.5, 0.9]]); });
  J('body', () => { g.fillStyle = ink('#fffaf0'); D.ell(g, -0.55, 0.95, 1.05, 0.68); });
  J('wing', () => { g.fillStyle = ink('#efe3cb', 'print'); D.ell(g, -0.7, 1.0, 0.58, 0.36, 0.2); });
  J('head', () => {
    g.fillStyle = ink('#fffaf0'); D.ell(g, 0.2, 1.85, 0.56, 0.54);
    g.fillStyle = ink('#f39a3a'); D.poly(g, [[0.66, 1.98], [1.22, 1.8], [0.66, 1.62]]);                             // 嘴
    blush(g, ink, 0.16, 1.7);
  });
  J('eye', () => eye(g, ink, 0.36, 1.98));
  J('babyBody', () => { g.fillStyle = ink('#f8d95a'); D.ell(g, 1.5, 0.66, 0.5, 0.38); });                            // 小鴨
  J('babyHead', () => {
    g.fillStyle = ink('#f8d95a'); D.ell(g, 1.82, 1.12, 0.34, 0.33);
    g.fillStyle = ink('#f39a3a'); D.poly(g, [[2.08, 1.2], [2.44, 1.08], [2.08, 0.98]]);
  });
  J('babyEye', () => eye(g, ink, 1.92, 1.2, 0.8));
  J('ripples', () => { g.fillStyle = ink('#ffffff', 'print'); many(g, () => { D.ell(g, -0.9, 0.3, 0.5, 0.06); D.ell(g, 1.3, 0.24, 0.4, 0.05); }); });   // 水面的兩道白線
};
export const ducks = () => withDoll(piece(drawDucks, 5.2, 2.7, '鴨子'), { id: 'ducks', s: 1 });

/** 一小杯飼料（不是麵包）。 */
export const feedCup = () => piece((g, ink) => {
  g.fillStyle = ink('#e9cf8f'); D.ell(g, 0, 1.72, 0.86, 0.42);                                                       // 冒出杯口的飼料
  g.fillStyle = ink('#f6a65a'); D.poly(g, [[-0.66, 0], [0.66, 0], [0.92, 1.7], [-0.92, 1.7]]);                      // 紙杯
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.84, 0.7, 1.68, 0.42);
  g.fillStyle = ink('#f8d95a', 'print'); D.ell(g, 0, 0.91, 0.16, 0.13);                                             // 杯子上的小鴨記號
  g.fillStyle = ink('#c9a45c', 'print'); many(g, () => { for (const [x, y] of [[-0.4, 1.8], [0, 1.92], [0.42, 1.8], [-0.18, 1.7], [0.22, 1.72]]) D.ell(g, x, y, 0.09, 0.07); });
}, 2.2, 2.3, '飼料杯');

/** 石頭上的烏龜。hide＝頭和腳縮進殼裡。 */
export const drawTurtle = (g, ink, hide = false) => {
  J('stone', () => { g.fillStyle = ink('#d5cdbb'); many(g, () => { D.ell(g, 0, 0.42, 1.75, 0.46); D.rect(g, -1.5, 0, 3.0, 0.45, 0.2); }); });
  if (!hide) {
    J('feet', () => { g.fillStyle = ink('#b5d68a'); many(g, () => { D.ell(g, -0.75, 0.9, 0.34, 0.26); D.ell(g, 0.55, 0.9, 0.34, 0.26); }); });
    J('tail', () => { g.fillStyle = ink('#b5d68a'); D.ell(g, -1.22, 1.2, 0.26, 0.14, 0.4); });
    J('head', () => { g.fillStyle = ink('#b5d68a'); D.ell(g, 1.22, 1.5, 0.5, 0.46); blush(g, ink, 1.18, 1.34, 0.85); });
    J('eye', () => eye(g, ink, 1.36, 1.6));
  }
  J('shell', () => {
    g.fillStyle = ink('#6fae6a'); many(g, () => { D.ell(g, -0.05, 1.42, 1.12, 0.86); D.rect(g, -1.15, 0.86, 2.2, 0.5, 0.22); });   // 殼
    g.fillStyle = ink('#8fc98a', 'print'); many(g, () => { for (const [x, y, r] of [[-0.05, 1.72, 0.3], [-0.62, 1.4, 0.24], [0.52, 1.4, 0.24], [-0.05, 1.22, 0.2]]) D.ell(g, x, y, r, r * 0.8); });
  });
};
export const turtle = ({ hide = false } = {}) => withDoll(piece((g, ink) => drawTurtle(g, ink, hide), 3.8, 2.5, hide ? '縮起來的烏龜' : '烏龜'), { id: 'turtle', s: 1, pose: hide ? 'hide' : '' });

/** 荷葉上的青蛙（float）。 */
export const drawFrog = (g, ink) => {
  J('pad', () => { g.fillStyle = ink('#7fc48a'); D.ell(g, 0, 0.34, 1.7, 0.36); });                                   // 荷葉
  J('feet', () => { g.fillStyle = ink('#8fce5c'); many(g, () => { D.ell(g, -0.62, 0.5, 0.34, 0.18); D.ell(g, 0.62, 0.5, 0.34, 0.18); }); });   // 前腳
  J('body', () => {
    g.fillStyle = ink('#9ed96a'); many(g, () => { D.ell(g, 0, 1.12, 0.95, 0.78); D.ell(g, -0.48, 1.86, 0.34, 0.34); D.ell(g, 0.48, 1.86, 0.34, 0.34); });   // 身體、兩顆凸眼
    g.fillStyle = ink('#e3f5c0', 'print'); D.ell(g, 0, 0.9, 0.56, 0.44);                                             // 肚子
    g.fillStyle = ink(INK, 'print'); D.ell(g, 0, 1.36, 0.3, 0.04);                                                   // 嘴
    blush(g, ink, -0.62, 1.3, 0.9); blush(g, ink, 0.62, 1.3, 0.9);
  });
  J('eye', () => {
    if (!eyesShut()) { g.fillStyle = ink('#ffffff', 'print'); many(g, () => { D.ell(g, -0.48, 1.9, 0.22, 0.22); D.ell(g, 0.48, 1.9, 0.22, 0.22); }); }
    eye(g, ink, -0.48, 1.9, 1.15); eye(g, ink, 0.48, 1.9, 1.15);
  });
};
export const frog = () => withDoll(piece(drawFrog, 3.7, 2.5, '青蛙'), { id: 'pondfrog', s: 1 });

/** 兩片荷葉和一朵荷花（float）。 */
export const lilypad = () => piece((g, ink) => {
  g.fillStyle = ink('#7fc48a'); many(g, () => { D.ell(g, -0.55, 0.34, 1.45, 0.34); });
  g.fillStyle = ink('#93d19a'); D.ell(g, 1.15, 0.26, 1.0, 0.25);
  g.fillStyle = ink('#f7b9c4'); many(g, () => { D.ell(g, -1.28, 0.86, 0.3, 0.6, 1.0); D.ell(g, 0.18, 0.86, 0.3, 0.6, -1.0); });   // 荷花：外面兩片
  g.fillStyle = ink('#f4a0b0'); many(g, () => { D.ell(g, -0.95, 1.12, 0.32, 0.68, 0.45); D.ell(g, -0.15, 1.12, 0.32, 0.68, -0.45); });
  g.fillStyle = ink('#f7b9c4'); D.ell(g, -0.55, 1.25, 0.36, 0.78);
  g.fillStyle = ink(C.sun, 'print'); D.ell(g, -0.55, 0.78, 0.26, 0.14);
}, 4.6, 2.3, '荷葉');

/** 從水裡跳出一半的魚（float）。 */
export const drawFish = (g, ink) => {
  J('water', () => { g.fillStyle = ink(WATER_DEEP); D.ell(g, 0, 0.32, 1.55, 0.32); });                               // 水面的一圈
  J('body', () => {
    g.fillStyle = ink('#f39a4a'); D.ell(g, 0, 1.5, 0.82, 1.3, -0.25);                                                // 身體（頭朝右上）
    g.fillStyle = ink('#fbd0a0', 'print'); D.ell(g, 0.18, 1.2, 0.42, 0.8, -0.25);                                    // 肚子
    blush(g, ink, 0.5, 1.92, 0.9);
  });
  J('eye', () => eye(g, ink, 0.42, 2.25, 1.1));
  J('foam', () => {
    g.fillStyle = ink('#ffffff'); many(g, () => { D.ell(g, -0.95, 0.5, 0.42, 0.3); D.ell(g, 0.95, 0.5, 0.42, 0.3); D.ell(g, 0, 0.42, 0.6, 0.26); });   // 水花
  });
};
export const fish = () => withDoll(piece(drawFish, 3.6, 3.1, '魚'), { id: 'fish', s: 1 });

// ---- 大草地 ----------------------------------------------------------------------------------------------------------
/** 風箏：畫在半空（float）。菱形四塊顏色，一條彎彎的尾巴上三個蝴蝶結。 */
export const KITE_S = 0.74;                                                                                          // 骨架那一份縮成幾倍畫（原尺寸太高，放不進一張零件圖）
export const kiteTail = (t) => [0.15 + Math.sin(t * 5.2) * 0.42 + t * 0.5, 1.55 - t * 1.45];                         // 尾巴：從菱形底下彎下去（t：0 是頂端、1 是尾端）
export const KITE_TAIL = [['tailA', 0, 0.3, []], ['tailB', 0.3, 0.62, [[0.3, C.sky]]], ['tailC', 0.62, 1.001, [[0.62, C.sun], [0.94, C.pink]]]];   // 尾巴分三節：[名字, 從哪裡, 到哪裡, 蝴蝶結 [在哪, 顏色]]；蝴蝶結綁在每一節的開頭，才不會被下一節蓋到
export const drawKite = (g, ink) => {
  for (const [name, from, to, bows] of KITE_TAIL) J(name, () => {
    g.fillStyle = ink(C.cream); many(g, () => { for (let i = 0; i * 0.035 <= Math.min(1.001, to + 0.036); i++) if (i * 0.035 >= from - 0.036) { const [x, y] = kiteTail(i * 0.035); D.ell(g, x, y, 0.085, 0.085); } });
    for (const [bow, col] of bows) { const [x, y] = kiteTail(bow); g.fillStyle = ink(col); many(g, () => { D.poly(g, [[x, y], [x - 0.34, y + 0.22], [x - 0.34, y - 0.22]]); D.poly(g, [[x, y], [x + 0.34, y + 0.22], [x + 0.34, y - 0.22]]); }); }
  });
  J('sail', () => {
    g.fillStyle = ink(C.roof); D.poly(g, [[0, 4.5], [1.3, 3.1], [0, 1.45], [-1.3, 3.1]]);                             // 菱形
    g.fillStyle = ink(C.sun, 'print'); D.poly(g, [[0, 4.5], [1.3, 3.1], [0, 3.1]]);
    g.fillStyle = ink(C.sky, 'print'); D.poly(g, [[0, 3.1], [0, 1.45], [-1.3, 3.1]]);
    g.fillStyle = ink('#8fc7c2', 'print'); D.poly(g, [[0, 3.1], [1.3, 3.1], [0, 1.45]]);
    g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.rect(g, -0.04, 1.5, 0.08, 2.95); D.rect(g, -1.25, 3.06, 2.5, 0.08); });   // 骨架
  });
};
export const kite = () => withDoll(piece(drawKite, 3.2, 4.7, '風箏'), { id: 'kite', s: 1 / KITE_S });

/** 一瓶泡泡水和一根泡泡棒。 */
export const bubbleJar = () => piece((g, ink) => {
  g.fillStyle = ink('#d7effa'); many(g, () => { D.ell(g, 1.5, 2.55, 0.4, 0.4); D.ell(g, 1.05, 3.05, 0.28, 0.28); });   // 剛吹出來的兩顆泡泡（碰著棒子）
  g.fillStyle = ink(C.sun); D.poly(g, [[0.2, 1.3], [0.42, 1.18], [1.0, 1.95], [0.8, 2.08]]);                        // 棒子的柄
  g.fillStyle = ink(C.sun); D.ell(g, 1.12, 2.3, 0.5, 0.5);                                                          // 棒子的圈
  g.fillStyle = ink('#eaf7fb', 'print'); D.ell(g, 1.12, 2.3, 0.33, 0.33);
  g.fillStyle = ink('#f2a3a8'); D.rect(g, -0.75, 0, 1.5, 1.5, 0.36);                                                // 瓶子
  g.fillStyle = ink(C.sky); D.rect(g, -0.56, 1.42, 1.12, 0.34, 0.1);                                                // 蓋子
  g.fillStyle = ink(C.cream, 'print'); D.ell(g, 0, 0.72, 0.5, 0.46);                                                // 標籤
  g.fillStyle = ink('#bfe6f2', 'print'); many(g, () => { D.ell(g, -0.12, 0.64, 0.2, 0.2); D.ell(g, 0.2, 0.9, 0.12, 0.12); });
}, 4.0, 3.5, '泡泡水');

/** 小狗（側面，頭朝右）。s：縮放。 */
export const drawDog = (g, ink) => {
  const fur = '#d9a066', dark = '#b97a44';
  const leg = (x, col) => { g.fillStyle = ink(col); D.rect(g, x, 0, 0.36, 0.8, 0.14); };
  J('tail', () => { g.fillStyle = ink(fur); D.ell(g, -1.3, 1.5, 0.16, 0.46, 0.6); });
  J('hindFar', () => leg(-0.95, dark)); J('foreFar', () => leg(0.28, dark));                                         // 後面那一側的兩隻腳
  J('body', () => { g.fillStyle = ink(fur); D.ell(g, -0.2, 1.0, 1.1, 0.62); });
  J('hindNear', () => leg(-0.6, fur)); J('foreNear', () => leg(0.62, fur));
  J('collar', () => { g.fillStyle = ink(C.roof, 'print'); D.rect(g, 0.42, 1.24, 0.16, 0.5); });                      // 項圈
  J('head', () => { g.fillStyle = ink(fur); D.ell(g, 0.95, 1.85, 0.76, 0.68); });
  J('ear', () => { g.fillStyle = ink(dark); D.ell(g, 0.36, 1.86, 0.26, 0.52, 0.15); });                              // 垂下來的耳朵
  J('face', () => {
    g.fillStyle = ink('#fbe9cc', 'print'); D.ell(g, 1.36, 1.66, 0.36, 0.28);                                         // 嘴邊
    g.fillStyle = ink(INK, 'print'); D.ell(g, 1.62, 1.76, 0.1, 0.08);                                                // 鼻子
    blush(g, ink, 0.86, 1.62);
  });
  J('eye', () => eye(g, ink, 1.05, 2.0));
};
export const dog = (s = 1) => withDoll(piece((g, ink) => { g.scale(s, s); drawDog(g, ink); }, 3.6 * s, 2.8 * s, '小狗'), { id: 'dogpet', s });

// ---- 小徑與噴水池 ----------------------------------------------------------------------------------------------------
/** 圓形的噴水池：下面一個大水盆、中間一根柱子、上面一個小水盆、頂上一團水花。 */
export const fountain = () => piece((g, ink) => {
  const stone = '#d9dfe8', stoneDark = '#c2cad6';
  g.fillStyle = ink(stoneDark); D.rect(g, -2.4, 0, 4.8, 1.0, 0.45);                                                 // 大水盆
  g.fillStyle = ink(stone); D.ell(g, 0, 1.0, 2.4, 0.34);
  g.fillStyle = ink(WATER, 'print'); D.ell(g, 0, 1.02, 2.05, 0.22);
  g.fillStyle = ink(stoneDark); D.rect(g, -0.32, 1.0, 0.64, 1.35, 0.1);                                             // 柱子
  g.fillStyle = ink(stone); many(g, () => { D.ell(g, 0, 2.4, 1.2, 0.26); D.poly(g, [[-1.2, 2.4], [1.2, 2.4], [0.5, 2.05], [-0.5, 2.05]]); });   // 小水盆
  g.fillStyle = ink(WATER); many(g, () => { D.ell(g, 0, 3.05, 0.34, 0.72); D.ell(g, -0.6, 2.72, 0.24, 0.42, 0.5); D.ell(g, 0.6, 2.72, 0.24, 0.42, -0.5); });   // 往上噴的水
  g.fillStyle = ink('#ffffff', 'print'); many(g, () => { D.ell(g, 0, 3.35, 0.14, 0.3); D.ell(g, -0.9, 1.04, 0.36, 0.05); D.ell(g, 0.8, 0.98, 0.3, 0.05); });
}, 5.2, 4.0, '噴水池');

/** 兩隻小鳥（麻雀），站在一小塊地上、面對面。s：縮放。 */
export const drawBird = (g, ink) => {                                                                                // 左邊那一隻（頭朝右）；右邊的是它翻過來
  J('tail', () => { g.fillStyle = ink('#b98556'); D.poly(g, [[-1.3, 1.0], [-2.05, 1.42], [-1.45, 0.7]]); });
  J('body', () => {
    g.fillStyle = ink(C.sun); many(g, () => { D.rect(g, -1.05, 0.1, 0.1, 0.5); D.rect(g, -0.75, 0.1, 0.1, 0.5); });  // 腳
    g.fillStyle = ink('#cf9d6c'); D.ell(g, -0.95, 0.98, 0.6, 0.5);
    g.fillStyle = ink('#fbe9cc', 'print'); D.ell(g, -0.82, 0.84, 0.36, 0.3);
  });
  J('head', () => {
    g.fillStyle = ink('#cf9d6c'); D.ell(g, -0.52, 1.52, 0.42, 0.4);
    g.fillStyle = ink('#a8713f', 'print'); D.ell(g, -0.56, 1.8, 0.3, 0.12);                                          // 頭頂
    g.fillStyle = ink(C.sun); D.poly(g, [[-0.16, 1.6], [0.14, 1.5], [-0.16, 1.4]]);                                  // 嘴
    blush(g, ink, -0.56, 1.4, 0.7);
  });
  J('eye', () => eye(g, ink, -0.4, 1.6, 0.9));
  J('wing', () => { g.fillStyle = ink('#a8713f', 'print'); D.ell(g, -1.12, 1.08, 0.36, 0.22, 0.3); });
};
export const drawBirds = (g, ink) => {
  J('ground', () => { g.fillStyle = ink('#f1e2bd'); D.ell(g, 0, 0.2, 2.3, 0.22); });                                 // 腳下的一小塊地
  for (const flip of [1, -1]) { g.save(); g.scale(flip, 1); drawBird(g, ink); g.restore(); }
};
export const birds = (s = 1) => withDoll(piece((g, ink) => { g.scale(s, s); drawBirds(g, ink); }, 4.8 * s, 2.3 * s, '小鳥'), { id: 'birdpair', s });

// ---- 遊戲場（2026-12-13）：小山丘上的瞭望塔、綠色的管狀溜滑梯、寬的磨石子滑梯 --------------------------------------
// 參考的是台灣的特色公園（使用者給的照片）。三張卡疊起來才是一整座：後面是塔（只畫山丘以上的那一截，所以是 float 的卡）、
// 前面是山丘和寬滑梯、管子從塔的左邊斜下來（不能點的那一長段）接到最前面的出口（可以點的那一圈）。
// 塔、管子接在哪的數字 shots.js 擺的時候要對得上：山丘頂 MOUND.top、塔的平台 TOWER.deck、管子從 TUBE.top 下到 TUBE.end。
const stroke = (g, col, w, draw) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); draw(); g.stroke(); g.restore(); };
const TURF = '#9fd58a', TURF_DARK = '#86c476', CONCRETE = '#d6dadd', CONCRETE_DARK = '#bcc2c8', CONCRETE_LIGHT = '#e8ebed';
const STEEL = '#dfe3e8', STEEL_DARK = '#c4cad2', PLANK = '#b98263', PLANK_DARK = '#9d6a50', PLANK_HOLE = '#6f4c3d';
const TUBE_GREEN = '#7fd36c', TUBE_DARK = '#5fb957', TUBE_IN = '#3f8f49', TUBE_CLEAR = '#d3f3d0';
const PK = 1.3;                                                        // 整座放大幾倍（山丘、塔、出口那一圈都是照 1 倍畫的；小熊才不會跟塔一樣高）
export const MOUND = { w: 5.8 * PK, top: 3.3 * PK };
export const TOWER = { w: 2.7 * PK, deck: 3.3 * PK, top: 8.7 * PK };
export const TUBE = { run: 8.85, top: 6.6, end: 1.3, mouth: 1.3, r: 0.62 * PK };   // 那一長段：橫跨幾個單位、從多高下到多高（管子中心；end 要等於 mouth＝出口那一圈中心的高度，shots.js 把那一圈擺在長段的左端）、管子的半徑

/** 山丘和寬的磨石子滑梯（可以點：小熊從上面溜下來）。山丘是人工草皮，滑梯兩道、中間一條隆起來的分隔，下面一片緩緩的平台。 */
export const mound = () => piece((g, ink) => {
  g.scale(PK, PK);
  const W = MOUND.w / PK / 2, T = MOUND.top / PK;
  g.fillStyle = ink(TURF); D.poly(g, [[-W, 0], [-W + 0.4, 1.5], [-1.9, T - 0.25], [-1.5, T], [1.5, T], [1.9, T - 0.25], [W - 0.4, 1.5], [W, 0]]);
  g.fillStyle = ink(TURF_DARK, 'print'); many(g, () => { for (const [x, y] of [[-2.35, 1.1], [-2.05, 2.1], [2.3, 1.3], [2.0, 2.3], [-2.6, 0.4], [2.6, 0.5]]) D.ell(g, x, y, 0.2, 0.07); });
  g.fillStyle = ink(CONCRETE); D.poly(g, [[-1.25, T], [1.25, T], [1.85, 0.55], [2.3, 0], [-2.3, 0], [-1.85, 0.55]]);                       // 滑梯：上窄下寬
  g.fillStyle = ink(CONCRETE_LIGHT, 'print'); many(g, () => { D.poly(g, [[-1.0, T - 0.1], [-0.18, T - 0.1], [-0.3, 0.5], [-1.55, 0.5]]); D.poly(g, [[0.18, T - 0.1], [1.0, T - 0.1], [1.55, 0.5], [0.3, 0.5]]); });   // 兩道
  g.fillStyle = ink(CONCRETE_DARK, 'print'); many(g, () => { D.poly(g, [[-0.09, T - 0.1], [0.09, T - 0.1], [0.16, 0.5], [-0.16, 0.5]]); D.rect(g, -2.1, 0, 4.2, 0.14, 0.05); });   // 中間的分隔、最下面的邊
  g.fillStyle = ink(STEEL); many(g, () => { for (const k of [-1, 1]) D.rect(g, k * 1.42 - 0.07, T - 0.05, 0.14, 0.75, 0.05); });          // 上面平台兩邊的矮欄杆
  g.fillStyle = ink(STEEL); D.rect(g, -1.49, T + 0.6, 2.98, 0.13, 0.05);
}, MOUND.w + 0.2, MOUND.top + 0.9, '山丘和寬滑梯', 50);

/** 瞭望塔（可以點：小熊爬上去）。只畫山丘以上的那一截：四根鐵柱撐著的平台、咖啡色木板的塔身、兩扇有網子的窗、城垛。 */
export const tower = () => piece((g, ink) => {
  g.scale(PK, PK);
  const W = TOWER.w / PK / 2, y0 = TOWER.deck / PK, body = y0 + 1.75, top = TOWER.top / PK;
  g.fillStyle = ink(STEEL); many(g, () => { for (const k of [-1, 1]) D.rect(g, k * (W - 0.12) - 0.1, y0, 0.2, top - y0 - 0.5, 0.05); });       // 兩邊的鐵柱（從平台到塔頂）
  g.fillStyle = ink(STEEL_DARK); D.rect(g, -W - 0.12, y0, 2 * W + 0.24, 0.22, 0.08);                                                        // 平台
  g.fillStyle = ink(STEEL_DARK, 'print'); many(g, () => { for (let i = -3; i <= 3; i++) D.rect(g, i * 0.34 - 0.025, y0 + 0.22, 0.05, 0.95); D.rect(g, -W + 0.1, y0 + 1.1, 2 * W - 0.2, 0.08); });   // 平台的欄杆
  g.fillStyle = ink(PLANK); D.rect(g, -W + 0.12, body, 2 * W - 0.24, top - body - 0.55, 0.08);                                              // 塔身
  g.fillStyle = ink(PLANK); many(g, () => { for (let i = 0; i < 4; i++) D.rect(g, -W + 0.12 + i * 0.66, top - 0.62, 0.42, 0.62, 0.05); });  // 城垛
  g.fillStyle = ink(PLANK_DARK, 'print'); many(g, () => { for (let i = 1; i < 6; i++) D.rect(g, -W + 0.12 + i * 0.41 - 0.02, body + 0.06, 0.04, top - body - 0.7); D.rect(g, -W + 0.12, body + 1.72, 2 * W - 0.24, 0.07); });
  g.fillStyle = ink(PLANK_HOLE, 'print'); many(g, () => { D.rect(g, -0.62, body + 0.5, 1.24, 0.95, 0.12); D.rect(g, -0.5, body + 2.1, 1.0, 0.8, 0.12); });   // 兩扇窗
  g.fillStyle = ink('#8a6657', 'print'); many(g, () => { for (const [wx, wy, ww, wh] of [[-0.62, body + 0.5, 1.24, 0.95], [-0.5, body + 2.1, 1.0, 0.8]]) for (let i = 1; i < 4; i++) { D.rect(g, wx + ww * i / 4 - 0.015, wy + 0.06, 0.03, wh - 0.12); D.rect(g, wx + 0.06, wy + wh * i / 4 - 0.015, ww - 0.12, 0.03); } });   // 窗上的網子
}, TOWER.w + 0.5, TOWER.top + 0.1, '瞭望塔', 50);

// 管子的那條線：從右上（接塔）斜到左下
const tubeLine = (g, x0, y0, x1, y1) => { g.moveTo(x0, y0); g.bezierCurveTo(x0 - (x0 - x1) * 0.35, y0 + 0.05, x1 + (x0 - x1) * 0.35, y1 + 0.35, x1, y1); };
const tubeAt = (x0, y0, x1, y1, t) => { const c = [[x0, y0], [x0 - (x0 - x1) * 0.35, y0 + 0.05], [x1 + (x0 - x1) * 0.35, y1 + 0.35], [x1, y1]], m = 1 - t; return [0, 1].map((i) => m * m * m * c[0][i] + 3 * m * m * t * c[1][i] + 3 * m * t * t * c[2][i] + t * t * t * c[3][i]); };

/** 管狀溜滑梯的那一長段（不能點）：綠色的管子從右上斜到左下，一節一節的接環、兩段透明的窗、兩根鐵柱撐著。 */
export const tubeRun = () => piece((g, ink) => {
  const x0 = TUBE.run / 2, x1 = -TUBE.run / 2, y0 = TUBE.top, y1 = TUBE.end, R = TUBE.r;
  g.fillStyle = ink(STEEL); many(g, () => { for (const t of [0.34, 0.72]) { const [px, py] = tubeAt(x0, y0, x1, y1, t); D.rect(g, px - 0.09, 0, 0.18, py); } });   // 鐵柱（踩到卡的底邊，中間才不會圍出洞）
  stroke(g, ink(TUBE_GREEN), R * 2, () => tubeLine(g, x0, y0, x1, y1));
  g.fillStyle = ink(TUBE_CLEAR, 'print'); for (const t of [0.24, 0.6]) { const [px, py] = tubeAt(x0, y0, x1, y1, t), [qx, qy] = tubeAt(x0, y0, x1, y1, t + 0.02); D.ell(g, px, py + 0.08, 0.6, R * 0.42, Math.atan2(qy - py, qx - px)); }   // 透明的窗
  g.fillStyle = ink(TUBE_DARK, 'print'); for (let i = 1; i < 9; i++) { const t = i / 9, [px, py] = tubeAt(x0, y0, x1, y1, t), [qx, qy] = tubeAt(x0, y0, x1, y1, t + 0.02); D.ell(g, px, py, 0.09, R * 1.04, Math.atan2(qy - py, qx - px)); }   // 接環
}, TUBE.run + 1.6, TUBE.top + 1.0, '管狀溜滑梯', 50);

/** 管狀溜滑梯的出口（可以點：小熊從塔上鑽進管子、從這裡溜出來）：最後一小段彎下來，一個大大的圓口朝著前面。 */
export const tubeMouth = () => piece((g, ink) => {
  // 只有出口那一圈（2026-12-13 改的）：原本這張卡還帶一小截管子去接那一長段，兩張圖的角度、粗細對不準，接縫看得出來。
  // 現在長段自己一路畫到這一圈的中心（TUBE.mouth），這一圈蓋在它的尾巴上，就沒有要對的接縫了。
  const [cx, cy] = [0, TUBE.mouth];
  g.fillStyle = ink(TUBE_GREEN); D.ell(g, cx, cy, 1.0 * PK, 0.86 * PK, 0.5);                                           // 出口那一圈
  g.fillStyle = ink(TUBE_DARK, 'print'); D.ell(g, cx - 0.05 * PK, cy - 0.03 * PK, 0.8 * PK, 0.68 * PK, 0.5);
  g.fillStyle = ink(TUBE_IN, 'print'); D.ell(g, cx - 0.01 * PK, cy + 0.01 * PK, 0.66 * PK, 0.54 * PK, 0.5);            // 裡面暗暗的
}, 2.3 * PK, TUBE.mouth + 1.05 * PK, '溜滑梯的出口', 50);
