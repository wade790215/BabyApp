// 去公園的東西（2026-12-12）：池塘（鴨子、飼料杯、烏龜、青蛙、荷葉、魚）、大草地（風箏、泡泡水、小狗）、小徑（噴水池、小鳥）。
// 規矩照 props.js 開頭那三條（外形只描最外圈、每一塊要互相碰到、同色不重疊的用 many 併成一次）。
// 動物是「真的動物」（四隻腳或側面），不是穿衣服的朋友；但眼睛是小熊那種深色圓點、有腮紅，看起來才是同一個世界的。
// 每一樣都畫得偏大：鏡頭壓低之後立著的卡會矮一點，最短邊要 110 個畫布單位以上才點得到。
import { C, D, many, piece } from './props.js';
import { BEAR_COLORS } from './bear.js';

const INK = BEAR_COLORS.ink;
export const WATER = '#bfe6f2', WATER_EDGE = '#e3f3f7', WATER_DEEP = '#a5d9ea';
const eye = (g, ink, x, y, s = 1) => { g.fillStyle = ink(INK, 'print'); D.ell(g, x, y, 0.085 * s, 0.105 * s); };
const blush = (g, ink, x, y, s = 1) => { g.fillStyle = ink('#f4a0a8', 'print'); D.ell(g, x, y, 0.15 * s, 0.1 * s); };

// ---- 池塘 ------------------------------------------------------------------------------------------------------------
/** 鴨媽媽和一隻小鴨，浮在一小片水上（float）。 */
export const ducks = () => piece((g, ink) => {
  g.fillStyle = ink(WATER_DEEP); D.ell(g, 0.1, 0.3, 2.3, 0.3);                                                       // 腳下的一片水
  g.fillStyle = ink('#fffaf0'); D.poly(g, [[-1.2, 1.2], [-1.95, 1.9], [-1.5, 0.9]]);                               // 尾巴
  g.fillStyle = ink('#fffaf0'); many(g, () => { D.ell(g, -0.55, 0.95, 1.05, 0.68); D.ell(g, 0.2, 1.85, 0.56, 0.54); });   // 身體、頭
  g.fillStyle = ink('#efe3cb', 'print'); D.ell(g, -0.7, 1.0, 0.58, 0.36, 0.2);                                       // 翅膀
  g.fillStyle = ink('#f39a3a'); D.poly(g, [[0.66, 1.98], [1.22, 1.8], [0.66, 1.62]]);                               // 嘴
  eye(g, ink, 0.36, 1.98); blush(g, ink, 0.16, 1.7);
  g.fillStyle = ink('#f8d95a'); many(g, () => { D.ell(g, 1.5, 0.66, 0.5, 0.38); D.ell(g, 1.82, 1.12, 0.34, 0.33); });   // 小鴨
  g.fillStyle = ink('#f39a3a'); D.poly(g, [[2.08, 1.2], [2.44, 1.08], [2.08, 0.98]]);
  eye(g, ink, 1.92, 1.2, 0.8);
  g.fillStyle = ink('#ffffff', 'print'); many(g, () => { D.ell(g, -0.9, 0.3, 0.5, 0.06); D.ell(g, 1.3, 0.24, 0.4, 0.05); });   // 水面的兩道白線
}, 5.2, 2.7, '鴨子');

/** 一小杯飼料（不是麵包）。 */
export const feedCup = () => piece((g, ink) => {
  g.fillStyle = ink('#e9cf8f'); D.ell(g, 0, 1.72, 0.86, 0.42);                                                       // 冒出杯口的飼料
  g.fillStyle = ink('#f6a65a'); D.poly(g, [[-0.66, 0], [0.66, 0], [0.92, 1.7], [-0.92, 1.7]]);                      // 紙杯
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.84, 0.7, 1.68, 0.42);
  g.fillStyle = ink('#f8d95a', 'print'); D.ell(g, 0, 0.91, 0.16, 0.13);                                             // 杯子上的小鴨記號
  g.fillStyle = ink('#c9a45c', 'print'); many(g, () => { for (const [x, y] of [[-0.4, 1.8], [0, 1.92], [0.42, 1.8], [-0.18, 1.7], [0.22, 1.72]]) D.ell(g, x, y, 0.09, 0.07); });
}, 2.2, 2.3, '飼料杯');

/** 石頭上的烏龜。hide＝頭和腳縮進殼裡。 */
export const turtle = ({ hide = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink('#d5cdbb'); many(g, () => { D.ell(g, 0, 0.42, 1.75, 0.46); D.rect(g, -1.5, 0, 3.0, 0.45, 0.2); });   // 石頭
  if (!hide) {
    g.fillStyle = ink('#b5d68a'); many(g, () => { D.ell(g, -0.75, 0.9, 0.34, 0.26); D.ell(g, 0.55, 0.9, 0.34, 0.26); D.ell(g, -1.22, 1.2, 0.26, 0.14, 0.4); });   // 腳、尾巴
    g.fillStyle = ink('#b5d68a'); D.ell(g, 1.22, 1.5, 0.5, 0.46);                                                    // 頭
    eye(g, ink, 1.36, 1.6); blush(g, ink, 1.18, 1.34, 0.85);
  }
  g.fillStyle = ink('#6fae6a'); many(g, () => { D.ell(g, -0.05, 1.42, 1.12, 0.86); D.rect(g, -1.15, 0.86, 2.2, 0.5, 0.22); });   // 殼
  g.fillStyle = ink('#8fc98a', 'print'); many(g, () => { for (const [x, y, r] of [[-0.05, 1.72, 0.3], [-0.62, 1.4, 0.24], [0.52, 1.4, 0.24], [-0.05, 1.22, 0.2]]) D.ell(g, x, y, r, r * 0.8); });
}, 3.8, 2.5, hide ? '縮起來的烏龜' : '烏龜');

/** 荷葉上的青蛙（float）。 */
export const frog = () => piece((g, ink) => {
  g.fillStyle = ink('#7fc48a'); D.ell(g, 0, 0.34, 1.7, 0.36);                                                        // 荷葉
  g.fillStyle = ink('#8fce5c'); many(g, () => { D.ell(g, -0.62, 0.5, 0.34, 0.18); D.ell(g, 0.62, 0.5, 0.34, 0.18); });   // 前腳
  g.fillStyle = ink('#9ed96a'); many(g, () => { D.ell(g, 0, 1.12, 0.95, 0.78); D.ell(g, -0.48, 1.86, 0.34, 0.34); D.ell(g, 0.48, 1.86, 0.34, 0.34); });   // 身體、兩顆凸眼
  g.fillStyle = ink('#e3f5c0', 'print'); D.ell(g, 0, 0.9, 0.56, 0.44);                                              // 肚子
  g.fillStyle = ink('#ffffff', 'print'); many(g, () => { D.ell(g, -0.48, 1.9, 0.22, 0.22); D.ell(g, 0.48, 1.9, 0.22, 0.22); });
  eye(g, ink, -0.48, 1.9, 1.15); eye(g, ink, 0.48, 1.9, 1.15);
  g.fillStyle = ink(INK, 'print'); D.ell(g, 0, 1.36, 0.3, 0.04);                                                    // 嘴
  blush(g, ink, -0.62, 1.3, 0.9); blush(g, ink, 0.62, 1.3, 0.9);
}, 3.7, 2.5, '青蛙');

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
export const fish = () => piece((g, ink) => {
  g.fillStyle = ink(WATER_DEEP); D.ell(g, 0, 0.32, 1.55, 0.32);                                                      // 水面的一圈
  g.fillStyle = ink('#f39a4a'); D.poly(g, [[-0.72, 2.3], [-1.3, 2.05], [-0.95, 1.5]]);                              // 背鰭
  g.fillStyle = ink('#f39a4a'); D.ell(g, 0, 1.5, 0.82, 1.3, -0.25);                                                 // 身體（頭朝右上）
  g.fillStyle = ink('#fbd0a0', 'print'); D.ell(g, 0.18, 1.2, 0.42, 0.8, -0.25);                                     // 肚子
  eye(g, ink, 0.42, 2.25, 1.1); blush(g, ink, 0.5, 1.92, 0.9);
  g.fillStyle = ink('#ffffff'); many(g, () => { D.ell(g, -0.95, 0.5, 0.42, 0.3); D.ell(g, 0.95, 0.5, 0.42, 0.3); D.ell(g, 0, 0.42, 0.6, 0.26); });   // 水花
  g.fillStyle = ink('#ffffff'); many(g, () => { D.ell(g, -1.35, 0.95, 0.16, 0.2); D.ell(g, 1.35, 0.95, 0.16, 0.2); });
}, 3.6, 3.1, '魚');

// ---- 大草地 ----------------------------------------------------------------------------------------------------------
/** 風箏：畫在半空（float）。菱形四塊顏色，一條彎彎的尾巴上三個蝴蝶結。 */
export const kite = () => piece((g, ink) => {
  const tail = (t) => [0.15 + Math.sin(t * 5.2) * 0.42 + t * 0.5, 1.55 - t * 1.45];                                 // 尾巴：從菱形底下彎下去
  g.fillStyle = ink(C.cream); many(g, () => { for (let t = 0; t <= 1.001; t += 0.035) { const [x, y] = tail(t); D.ell(g, x, y, 0.085, 0.085); } });
  for (const [t, col] of [[0.3, C.sky], [0.62, C.sun], [0.94, C.pink]]) { const [x, y] = tail(t); g.fillStyle = ink(col); many(g, () => { D.poly(g, [[x, y], [x - 0.34, y + 0.22], [x - 0.34, y - 0.22]]); D.poly(g, [[x, y], [x + 0.34, y + 0.22], [x + 0.34, y - 0.22]]); }); }
  g.fillStyle = ink(C.roof); D.poly(g, [[0, 4.5], [1.3, 3.1], [0, 1.45], [-1.3, 3.1]]);                             // 菱形
  g.fillStyle = ink(C.sun, 'print'); D.poly(g, [[0, 4.5], [1.3, 3.1], [0, 3.1]]);
  g.fillStyle = ink(C.sky, 'print'); D.poly(g, [[0, 3.1], [0, 1.45], [-1.3, 3.1]]);
  g.fillStyle = ink('#8fc7c2', 'print'); D.poly(g, [[0, 3.1], [1.3, 3.1], [0, 1.45]]);
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.rect(g, -0.04, 1.5, 0.08, 2.95); D.rect(g, -1.25, 3.06, 2.5, 0.08); });   // 骨架
}, 3.2, 4.7, '風箏');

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

/** 小狗（側面，頭朝右）。 */
export const dog = () => piece((g, ink) => {
  const fur = '#d9a066', dark = '#b97a44';
  g.fillStyle = ink(fur); D.ell(g, -1.3, 1.5, 0.16, 0.46, 0.6);                                                     // 尾巴
  g.fillStyle = ink(dark); many(g, () => { D.rect(g, -0.95, 0, 0.36, 0.8, 0.14); D.rect(g, 0.28, 0, 0.36, 0.8, 0.14); });   // 後面的兩隻腳
  g.fillStyle = ink(fur); D.ell(g, -0.2, 1.0, 1.1, 0.62);                                                           // 身體
  g.fillStyle = ink(fur); many(g, () => { D.rect(g, -0.6, 0, 0.36, 0.8, 0.14); D.rect(g, 0.62, 0, 0.36, 0.8, 0.14); });
  g.fillStyle = ink(C.roof, 'print'); D.rect(g, 0.42, 1.24, 0.16, 0.5);                                             // 項圈
  g.fillStyle = ink(fur); D.ell(g, 0.95, 1.85, 0.76, 0.68);                                                         // 頭
  g.fillStyle = ink(dark); D.ell(g, 0.36, 1.86, 0.26, 0.52, 0.15);                                                  // 垂下來的耳朵
  g.fillStyle = ink('#fbe9cc', 'print'); D.ell(g, 1.36, 1.66, 0.36, 0.28);                                          // 嘴邊
  g.fillStyle = ink(INK, 'print'); D.ell(g, 1.62, 1.76, 0.1, 0.08);                                                 // 鼻子
  eye(g, ink, 1.05, 2.0); blush(g, ink, 0.86, 1.62);
}, 3.6, 2.8, '小狗');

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

/** 兩隻小鳥（麻雀），站在一小塊地上、面對面。 */
export const birds = () => piece((g, ink) => {
  const one = (flip) => {
    g.save(); g.scale(flip, 1);
    g.fillStyle = ink('#b98556'); D.poly(g, [[-1.3, 1.0], [-2.05, 1.42], [-1.45, 0.7]]);                            // 尾巴
    g.fillStyle = ink(C.sun); many(g, () => { D.rect(g, -1.05, 0.1, 0.1, 0.5); D.rect(g, -0.75, 0.1, 0.1, 0.5); });   // 腳
    g.fillStyle = ink('#cf9d6c'); many(g, () => { D.ell(g, -0.95, 0.98, 0.6, 0.5); D.ell(g, -0.52, 1.52, 0.42, 0.4); });   // 身體、頭
    g.fillStyle = ink('#fbe9cc', 'print'); D.ell(g, -0.82, 0.84, 0.36, 0.3);
    g.fillStyle = ink('#a8713f', 'print'); many(g, () => { D.ell(g, -1.12, 1.08, 0.36, 0.22, 0.3); D.ell(g, -0.56, 1.8, 0.3, 0.12); });   // 翅膀、頭頂
    g.fillStyle = ink(C.sun); D.poly(g, [[-0.16, 1.6], [0.14, 1.5], [-0.16, 1.4]]);                                 // 嘴
    eye(g, ink, -0.4, 1.6, 0.9); blush(g, ink, -0.56, 1.4, 0.7);
    g.restore();
  };
  g.fillStyle = ink('#f1e2bd'); D.ell(g, 0, 0.2, 2.3, 0.22);                                                         // 腳下的一小塊地
  one(1); one(-1);
}, 4.8, 2.3, '小鳥');
