// 去博物館（恐龍館）的東西（2026-12-13）：入口（售票亭、紀念品攤和小恐龍玩具、海報、腳印地墊）、
// 恐龍廳（大骨架、吊著的翼龍、展示櫃、恐龍蛋、絨繩）、發現室（挖化石的沙盤、拼骨頭的板子、探險帽架、放大鏡、小隧道），
// 還有三個房間各自的那面牆。
// 規矩照 props.js 開頭那三條（外形只描最外圈、每一塊要互相碰到、同色不重疊的用 many 併成一次）。
// 另外記得：一張卡裡「被圍起來的洞」會被填成白紙——骨架沒有底座就是為了這個（腳直接踩到卡的底邊，肚子下面那一塊才是開的）；
// 吊著的翼龍只用一條線吊（兩條線加上面那根桿子會圍出一個洞）。
// 恐龍都是「展品」或玩具：骨架是奶油色的骨頭、圓圓的眼窩，不畫尖牙和爪子；活的只有蛋裡探頭的那一隻小的。
import { C, D, many, piece } from './props.js';
import { BEAR_COLORS } from './bear.js';

const INK = BEAR_COLORS.ink;
const BONE = '#fbf0d6', BONE_DARK = '#e2cfa6', BONE_LINE = '#d3bd8e';
const WOOD = '#c98f58', WOOD_LIGHT = '#e6c08a', GOLD = '#e9b949', GOLD_DARK = '#d19c2c';
const SAND = '#ecc97e', SAND_DARK = '#d9ad5c', SAND_LIGHT = '#f6e0a6';
const STONE = '#e3e6ea', STONE_DARK = '#cdd3da';
const DINO = '#8fce8a', DINO_DARK = '#6fb27a', DINO_BELLY = '#e3f5c0', SPIKE = '#f6a65a';
const GLASS = '#d7effa', GLASS_LIT = '#fff2b8';
const eye = (g, ink, x, y, s = 1) => { g.fillStyle = ink(INK, 'print'); D.ell(g, x, y, 0.085 * s, 0.105 * s); };
const blush = (g, ink, x, y, s = 1) => { g.fillStyle = ink('#f4a0a8', 'print'); D.ell(g, x, y, 0.15 * s, 0.1 * s); };
/** 一筆圓頭的粗線（可以有好幾段：draw 裡自己 moveTo／lineTo／quadraticCurveTo）。一筆＝一層紙，所以同色的盡量畫在同一筆裡。 */
const stroke = (g, col, w, draw) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); draw(); g.stroke(); g.restore(); };

// ---- 恐龍骨架（長脖子的那一種，頭朝右）：大的在恐龍廳，小的印在拼骨頭的板子上 ----------------------------------------
// 分成幾個部位，每個部位是一筆粗線：far 後面那一側的兩隻腳、tail 尾巴、back 背脊和肋骨、neck 脖子和頭、legs 前面這一側的兩隻腳。
// 座標：腳底在 y = 0，屁股在 x = -1.7、肩膀在 x = 1.5，頭頂大約在 (4.4, 6.3)。
const SKELETON = {
  far: (g) => { g.moveTo(-1.2, 3.3); g.lineTo(-0.55, 1.75); g.lineTo(-0.6, 0.2); g.moveTo(1.95, 3.3); g.lineTo(2.6, 1.7); g.lineTo(2.55, 0.2); },   // 腳掌離前面那兩隻遠一點：碰在一起的話，兩隻腳中間會圍出一個洞（被填成白紙）
  tail: (g) => { g.moveTo(-1.7, 3.5); g.quadraticCurveTo(-3.3, 3.3, -4.6, 1.2); },
  back: (g) => {
    g.moveTo(-1.7, 3.5); g.quadraticCurveTo(0, 4.15, 1.5, 3.6);
    for (let i = 0; i < 6; i++) { const x = -1.15 + i * 0.48, top = 3.72 + 0.26 * Math.sin((i + 0.6) / 6.2 * Math.PI); g.moveTo(x, top); g.quadraticCurveTo(x + 0.5, 2.9, x + 0.12, 2.05 + Math.abs(i - 2.5) * 0.12); }
  },
  neck: (g) => { g.moveTo(1.5, 3.6); g.quadraticCurveTo(2.75, 3.95, 3.55, 5.75); },
  legs: (g) => { g.moveTo(-1.75, 3.3); g.lineTo(-2.05, 1.7); g.lineTo(-1.85, 0.2); g.moveTo(1.45, 3.3); g.lineTo(1.2, 1.65); g.lineTo(1.4, 0.2); },
};
const SKELETON_W = { far: 0.3, tail: 0.24, back: 0.2, neck: 0.3, legs: 0.36 };
const skull = (g) => { D.ell(g, 3.95, 5.95, 0.72, 0.5, 0.12); D.ell(g, 4.42, 5.72, 0.5, 0.34, 0.05); };
const joints = (g) => { D.ell(g, -1.7, 3.4, 0.52, 0.46); D.ell(g, 1.5, 3.4, 0.46, 0.44); for (const [x, y] of [[-2.05, 1.7], [1.2, 1.65]]) D.ell(g, x, y, 0.25, 0.25); for (const [x, y] of [[-1.82, 0.16], [1.42, 0.16]]) D.ell(g, x + 0.1, y, 0.4, 0.17); };
const farFeet = (g) => { for (const [x, y] of [[-0.6, 0.16], [2.55, 0.16]]) D.ell(g, x + 0.1, y, 0.32, 0.15); };

/** 恐龍廳正中間的大骨架。 */
export const skeleton = () => piece((g, ink) => {
  g.scale(0.92, 0.92);
  stroke(g, ink(BONE_DARK), SKELETON_W.far, () => SKELETON.far(g));
  g.fillStyle = ink(BONE_DARK); many(g, () => farFeet(g));
  stroke(g, ink(BONE), SKELETON_W.tail, () => SKELETON.tail(g));
  stroke(g, ink(BONE), SKELETON_W.back, () => SKELETON.back(g));
  stroke(g, ink(BONE), 0.34, () => { g.moveTo(-1.7, 3.5); g.quadraticCurveTo(0, 4.15, 1.5, 3.6); });               // 背脊再粗一點
  stroke(g, ink(BONE), SKELETON_W.neck, () => SKELETON.neck(g));
  stroke(g, ink(BONE), SKELETON_W.legs, () => SKELETON.legs(g));
  g.fillStyle = ink(BONE); many(g, () => joints(g));
  g.fillStyle = ink(BONE); skull(g);
  g.fillStyle = ink(BONE_LINE, 'print'); many(g, () => {                                                            // 一節一節的脊椎
    for (let i = 0; i <= 7; i++) { const t = i / 7, x = -1.7 + 3.2 * t, y = 3.5 + 2.6 * t * (1 - t) * 0.92 + 0.1 * t; D.ell(g, x, y + 0.02, 0.06, 0.12); }
    for (let i = 1; i <= 5; i++) { const t = i / 6, x = 1.5 + (2.5 * t * (1 - t) * 2 * 0.5 + 2.05 * t * t) + 1.25 * 2 * t * (1 - t) * 0.5, y = 3.6 + 0.7 * t * (1 - t) + 2.15 * t * t; D.ell(g, x, y, 0.11, 0.05, 1.1); }
    for (let i = 1; i <= 5; i++) { const t = i / 6, x = -1.7 - 3.2 * t * (1 - t) - 2.9 * t * t, y = 3.5 - 0.4 * t * (1 - t) - 2.3 * t * t; D.ell(g, x, y, 0.05, 0.1, -0.5); }
  });
  g.fillStyle = ink(INK, 'print'); D.ell(g, 3.92, 6.05, 0.15, 0.17);                                                // 圓圓的眼窩
  g.fillStyle = ink(BONE_LINE, 'print'); D.ell(g, 4.66, 5.84, 0.05, 0.05);                                          // 鼻孔
  stroke(g, ink(BONE_LINE, 'print'), 0.07, () => { g.moveTo(3.85, 5.58); g.quadraticCurveTo(4.35, 5.42, 4.84, 5.62); });   // 嘴：一條微微往上的線
}, 10.2, 6.4, '恐龍骨架', 46);

/** 小的骨架：印在別的卡上（拼骨頭的板子）。parts＝要畫哪幾個部位，col(部位) 回那個部位的顏色（已經過 ink 的）。 */
function miniSkeleton(g, x, y, s, parts, col) {
  g.save(); g.translate(x, y); g.scale(s, s);
  for (const name of parts) {
    stroke(g, col(name), SKELETON_W[name] * 1.25, () => SKELETON[name](g));
    if (name === 'far') { g.fillStyle = col(name); many(g, () => farFeet(g)); }
    if (name === 'legs') { g.fillStyle = col(name); many(g, () => joints(g)); }
    if (name === 'neck') { g.fillStyle = col(name); skull(g); }
  }
  g.restore();
}

// ---- 入口 ------------------------------------------------------------------------------------------------------------
/** 售票亭：藍色的小亭子、紅白條紋的遮陽棚，窗台上兩張票。 */
export const booth = () => piece((g, ink) => {
  g.fillStyle = ink(C.sky); D.rect(g, -1.5, 0, 3.0, 3.6, 0.18);
  g.fillStyle = ink('#4a93bf', 'print'); D.rect(g, -1.5, 0, 3.0, 0.32);
  g.fillStyle = ink(C.cream); D.rect(g, -1.1, 1.55, 2.2, 1.7, 0.3);                                                  // 窗口
  g.fillStyle = ink('#cfe9f2', 'print'); D.rect(g, -0.92, 1.73, 1.84, 1.34, 0.2);
  g.fillStyle = ink(C.sun, 'print'); D.rect(g, -0.62, 1.95, 1.0, 0.56, 0.08);                                        // 窗口裡的票
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.ell(g, -0.62, 2.23, 0.1, 0.1); D.ell(g, 0.38, 2.23, 0.1, 0.1); });
  g.fillStyle = ink(C.roof, 'print'); D.ell(g, -0.12, 2.23, 0.15, 0.15);
  g.fillStyle = ink(C.pink, 'print'); D.rect(g, 0.1, 2.3, 0.7, 0.4, 0.06);
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -1.32, 1.36, 2.64, 0.3, 0.1);                                             // 窗台
  g.fillStyle = ink(C.cream, 'print'); D.ell(g, 0, 0.85, 0.34, 0.34);                                                // 亭子上的恐龍腳印
  g.fillStyle = ink(C.sky, 'print'); many(g, () => { D.ell(g, 0, 0.76, 0.16, 0.14); for (const k of [-1, 0, 1]) D.ell(g, k * 0.15, 0.98 - Math.abs(k) * 0.04, 0.06, 0.08); });
  g.fillStyle = ink(C.roof); D.poly(g, [[-1.95, 3.45], [1.95, 3.45], [1.5, 4.4], [-1.5, 4.4]]);                      // 遮陽棚
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { for (const k of [-1, 1]) D.poly(g, [[k * 0.78 - 0.26, 3.45], [k * 0.78 + 0.26, 3.45], [k * 0.6 + 0.2, 4.4], [k * 0.6 - 0.2, 4.4]]); });
  g.fillStyle = ink(C.roof); many(g, () => { for (let i = 0; i < 6; i++) D.ell(g, -1.62 + i * 0.65, 3.45, 0.325, 0.22); });   // 棚子下緣的波浪
  g.fillStyle = ink(GOLD); D.ell(g, 0, 4.62, 0.4, 0.4);                                                              // 頂上一顆球
}, 4.2, 5.1, '售票亭');

/** 紀念品攤（背景，不能點）：一張鋪了桌巾的小桌子，上面的小恐龍玩具是另一張卡。 */
export const STAND_TOP = 1.35;
export const shopStand = () => piece((g, ink) => {
  g.fillStyle = ink(WOOD); many(g, () => { D.rect(g, -1.5, 0, 0.3, 1.2, 0.08); D.rect(g, 1.2, 0, 0.3, 1.2, 0.08); });
  g.fillStyle = ink(C.pink); D.rect(g, -1.8, 0.55, 3.6, 0.8, 0.14);
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { for (let i = 0; i < 6; i++) D.ell(g, -1.5 + i * 0.6, 0.6, 0.3, 0.16); });
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -1.9, 1.18, 3.8, 0.2, 0.08);
  g.fillStyle = ink(C.sun); D.rect(g, 0.75, 1.3, 0.8, 0.62, 0.1);                                                    // 桌上的一個小禮物盒
  g.fillStyle = ink(C.roof, 'print'); many(g, () => { D.rect(g, 1.09, 1.3, 0.12, 0.62); D.rect(g, 0.75, 1.55, 0.8, 0.12); });
}, 4.0, 2.1, '紀念品攤');

/** 小恐龍玩具的畫法（y0＝腳底的高度）。綠色、背上一排橘色的刺、圓點眼睛和腮紅，頭朝右。 */
function drawToyDino(g, ink, y0 = 0) {
  g.fillStyle = ink(SPIKE); many(g, () => { for (const [x, y] of [[-0.75, 1.05], [-0.3, 1.32], [0.18, 1.4]]) D.poly(g, [[x - 0.22, y0 + y - 0.1], [x + 0.22, y0 + y - 0.1], [x, y0 + y + 0.3]]); });   // 背上的刺
  g.fillStyle = ink(DINO); D.poly(g, [[-0.7, y0 + 0.95], [-1.65, y0 + 0.42], [-0.7, y0 + 0.45]]);                    // 尾巴
  g.fillStyle = ink(DINO_DARK); many(g, () => { D.rect(g, -0.62, y0, 0.36, 0.6, 0.14); D.rect(g, 0.18, y0, 0.36, 0.6, 0.14); });
  g.fillStyle = ink(DINO); many(g, () => { D.ell(g, -0.15, y0 + 0.82, 0.85, 0.62); });                               // 身體
  g.fillStyle = ink(DINO); D.rect(g, 0.28, y0 + 0.9, 0.52, 0.95, 0.24);                                              // 脖子
  g.fillStyle = ink(DINO); D.ell(g, 0.72, y0 + 1.82, 0.58, 0.46);                                                    // 頭
  g.fillStyle = ink(DINO_BELLY, 'print'); D.ell(g, -0.05, y0 + 0.62, 0.55, 0.34);
  eye(g, ink, 0.86, y0 + 1.92); blush(g, ink, 0.62, y0 + 1.66, 0.9);
  g.fillStyle = ink(INK, 'print'); D.ell(g, 1.18, y0 + 1.86, 0.035, 0.035);
  stroke(g, ink(INK, 'print'), 0.045, () => { g.moveTo(0.92, y0 + 1.6); g.quadraticCurveTo(1.08, y0 + 1.54, 1.2, y0 + 1.64); });
}
/** 紀念品攤上的小恐龍玩具（float：畫在桌面的高度）。 */
export const toyDino = ({ y = STAND_TOP } = {}) => piece((g, ink) => drawToyDino(g, ink, y), 3.7, y + 2.5, '小恐龍玩具');

/** 牆上的海報（float：畫在牆的高度）：粉紅色的框、一隻綠色的長脖子恐龍、太陽。 */
export const poster = () => piece((g, ink) => {
  const y = 2.9;
  g.fillStyle = ink(C.pink); D.rect(g, -1.4, y, 2.8, 3.3, 0.2);
  g.fillStyle = ink('#fffaf0'); D.rect(g, -1.18, y + 0.22, 2.36, 2.86, 0.1);
  g.fillStyle = ink(C.sun, 'print'); D.ell(g, 0.72, y + 2.56, 0.3, 0.3);
  g.fillStyle = ink('#cfe6c0', 'print'); D.ell(g, 0, y + 0.42, 1.1, 0.34);
  g.fillStyle = ink(DINO, 'print'); many(g, () => { D.ell(g, -0.2, y + 1.0, 0.62, 0.42); D.rect(g, -0.6, y + 0.4, 0.22, 0.55, 0.08); D.rect(g, 0.05, y + 0.4, 0.22, 0.55, 0.08); });
  stroke(g, ink(DINO, 'print'), 0.22, () => { g.moveTo(0.25, y + 1.2); g.quadraticCurveTo(0.6, y + 1.5, 0.52, y + 2.1); g.moveTo(-0.7, y + 1.05); g.quadraticCurveTo(-1.0, y + 0.9, -1.02, y + 0.6); });
  g.fillStyle = ink(DINO, 'print'); D.ell(g, 0.62, y + 2.16, 0.24, 0.17);
  g.fillStyle = ink(INK, 'print'); D.ell(g, 0.68, y + 2.2, 0.04, 0.05);
  g.fillStyle = ink(GOLD); D.ell(g, 0, y + 3.3, 0.16, 0.16);                                                          // 釘子
}, 3.1, 6.6, '恐龍海報');

/** 地上的腳印地墊（float：畫成扁的，看起來像鋪在地上）：一條長墊子上印著三個恐龍腳印，往門口走。 */
export const prints = () => piece((g, ink) => {
  g.fillStyle = ink('#9fd4cf'); D.rect(g, -2.5, 0.1, 5.0, 2.1, 0.8);
  g.fillStyle = ink('#bfe6e0', 'print'); D.rect(g, -2.28, 0.28, 4.56, 1.74, 0.64);
  const foot = (x, y) => { D.ell(g, x, y, 0.38, 0.22); for (const k of [-1, 0, 1]) D.ell(g, x + 0.32 + (1 - Math.abs(k)) * 0.1, y + k * 0.22, 0.2, 0.09, k * 0.5); };
  g.fillStyle = ink('#5fa8a2', 'print'); many(g, () => { foot(-1.5, 0.82); foot(-0.1, 1.45); foot(1.25, 0.82); });
}, 5.3, 2.4, '腳印地墊');

// ---- 恐龍廳 ----------------------------------------------------------------------------------------------------------
/** 從天花板吊下來的翼龍模型（float：畫在半空，一條線吊著）。 */
export const ptero = () => piece((g, ink) => {
  const y = 5.6;
  g.translate(0, y * 0.12); g.scale(0.88, 0.88);                                                                     // 整隻小一點，高度差不多不變
  g.fillStyle = ink(C.cream); D.rect(g, -0.04, y + 0.3, 0.08, 1.75);                                                 // 吊線
  g.fillStyle = ink(WOOD); D.rect(g, -0.5, y + 1.95, 1.0, 0.2, 0.08);                                                // 天花板上的小木條
  g.fillStyle = ink('#f6c08a'); many(g, () => { D.poly(g, [[-0.2, y + 0.35], [-2.5, y + 0.95], [-1.7, y - 0.1], [-0.9, y - 0.42], [-0.2, y - 0.3]]); });   // 左邊的翅膀
  g.fillStyle = ink('#f6c08a'); many(g, () => { D.poly(g, [[0.2, y + 0.35], [2.5, y + 0.95], [1.7, y - 0.1], [0.9, y - 0.42], [0.2, y - 0.3]]); });
  g.fillStyle = ink('#f2a36a'); D.ell(g, 0, y, 0.52, 0.62);                                                          // 身體
  g.fillStyle = ink('#f2a36a'); D.poly(g, [[-0.16, y - 0.5], [0.16, y - 0.5], [0, y - 1.15]]);                       // 尾巴
  g.fillStyle = ink(GOLD); D.poly(g, [[0.3, y + 0.78], [1.5, y + 0.52], [0.3, y + 0.42]]);                           // 長長的嘴
  g.fillStyle = ink('#f2a36a'); D.poly(g, [[-0.1, y + 0.9], [-0.95, y + 1.28], [-0.2, y + 0.6]]);                    // 頭上的冠
  g.fillStyle = ink('#f2a36a'); D.ell(g, 0.1, y + 0.68, 0.44, 0.38);                                                 // 頭
  eye(g, ink, 0.24, y + 0.76); blush(g, ink, 0.04, y + 0.52, 0.8);
  g.fillStyle = ink('#eda05e', 'print'); many(g, () => { for (const k of [-1, 1]) { D.poly(g, [[k * 0.6, y + 0.18], [k * 1.3, y - 0.2], [k * 0.75, y - 0.3]]); D.poly(g, [[k * 1.45, y + 0.42], [k * 2.1, y + 0.66], [k * 1.75, y + 0.12]]); } });
}, 5.4, 7.9, '翼龍', 50);

/** 展示櫃：石頭的底座、玻璃罩裡一顆大牙齒化石、頂上一盞小燈。on＝燈亮了。 */
export const displayCase = ({ on = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink(STONE_DARK); D.rect(g, -1.0, 0, 2.0, 1.5, 0.12);
  g.fillStyle = ink(STONE); D.rect(g, -1.15, 1.35, 2.3, 0.3, 0.1);
  g.fillStyle = ink(GOLD, 'print'); D.rect(g, -0.45, 0.6, 0.9, 0.4, 0.08);                                           // 底座上的小牌子
  g.fillStyle = ink(on ? GLASS_LIT : GLASS); D.rect(g, -0.95, 1.6, 1.9, 1.75, 0.22);                                 // 玻璃罩
  g.fillStyle = ink(on ? '#fff9dc' : '#eaf7fb', 'print'); D.rect(g, -0.72, 1.78, 0.3, 1.3, 0.12);                    // 玻璃的反光
  g.fillStyle = ink(WOOD, 'print'); D.rect(g, -0.4, 1.66, 0.8, 0.16, 0.05);                                          // 化石的小架子
  g.fillStyle = ink(BONE_DARK, 'print'); D.poly(g, [[-0.34, 1.8], [0.38, 1.8], [0.3, 2.45], [0.02, 3.0], [-0.26, 2.4]]);   // 一顆大牙齒
  g.fillStyle = ink(BONE, 'print'); D.poly(g, [[-0.2, 1.9], [0.12, 1.9], [0.1, 2.4], [-0.04, 2.72], [-0.16, 2.38]]);
  g.fillStyle = ink(on ? GOLD : STONE_DARK); D.rect(g, -0.42, 3.3, 0.84, 0.3, 0.1);                                   // 燈
  if (on) { g.fillStyle = ink('#fff2b8', 'print'); many(g, () => { for (const k of [-1, 0, 1]) D.poly(g, [[k * 0.28 - 0.04, 3.3], [k * 0.28 + 0.04, 3.3], [k * 0.5 + 0.07, 3.0], [k * 0.5 - 0.07, 3.0]]); }); }
}, 2.6, 3.8, on ? '展示櫃（燈亮）' : '展示櫃');

/** 恐龍蛋：矮石台上的一個草窩。state：'' 一顆蛋、'crack' 裂開一條縫、'baby' 一隻小恐龍探出頭（蛋殼的上半截戴在頭上）。 */
export const egg = ({ state = '' } = {}) => piece((g, ink) => {
  g.fillStyle = ink(STONE_DARK); D.rect(g, -1.35, 0, 2.7, 0.62, 0.16);                                               // 矮石台
  g.fillStyle = ink(SAND_DARK); many(g, () => { D.ell(g, 0, 0.92, 1.3, 0.42); D.rect(g, -1.15, 0.55, 2.3, 0.4, 0.14); });   // 草窩
  g.fillStyle = ink(SAND, 'print'); many(g, () => { for (let i = 0; i < 7; i++) D.ell(g, -0.95 + i * 0.32, 0.82 + (i % 2) * 0.12, 0.2, 0.05, (i % 2 ? 0.5 : -0.5)); });
  const shell = '#fdf3dc', spot = '#f2c9a0';
  if (state === 'baby') {
    g.fillStyle = ink(DINO); D.rect(g, -0.3, 1.2, 0.6, 0.9, 0.24);                                                   // 脖子
    g.fillStyle = ink(DINO); D.ell(g, 0, 2.2, 0.66, 0.56);                                                           // 頭
    eye(g, ink, -0.24, 2.26); eye(g, ink, 0.24, 2.26); blush(g, ink, -0.42, 2.02, 0.9); blush(g, ink, 0.42, 2.02, 0.9);
    stroke(g, ink(INK, 'print'), 0.05, () => { g.moveTo(-0.12, 2.0); g.quadraticCurveTo(0, 1.9, 0.12, 2.0); });
    g.fillStyle = ink(shell); D.poly(g, [[-0.6, 2.62], [-0.3, 2.84], [0, 2.62], [0.3, 2.84], [0.6, 2.62], [0.42, 3.05], [0, 3.22], [-0.42, 3.05]]);   // 頭上的蛋殼
    g.fillStyle = ink(spot, 'print'); D.ell(g, 0.12, 2.96, 0.12, 0.09);
    g.fillStyle = ink(shell); D.poly(g, [[-0.8, 1.0], [-0.8, 1.5], [-0.5, 1.3], [-0.25, 1.52], [0, 1.3], [0.25, 1.52], [0.5, 1.3], [0.8, 1.5], [0.8, 1.0], [0.5, 0.78], [-0.5, 0.78]]);   // 下半截蛋殼
    g.fillStyle = ink(spot, 'print'); many(g, () => { D.ell(g, -0.4, 1.05, 0.13, 0.1); D.ell(g, 0.36, 1.12, 0.1, 0.08); });
    return;
  }
  g.fillStyle = ink(shell); D.ell(g, 0, 1.72, 0.8, 1.0);
  g.fillStyle = ink(spot, 'print'); many(g, () => { for (const [x, y, r] of [[-0.38, 2.1, 0.14], [0.36, 1.5, 0.16], [-0.2, 1.24, 0.1], [0.24, 2.3, 0.09]]) D.ell(g, x, y, r, r * 0.8); });
  if (state === 'crack') stroke(g, ink(BONE_LINE, 'print'), 0.07, () => { g.moveTo(-0.72, 1.95); for (const [x, y] of [[-0.46, 1.72], [-0.2, 2.0], [0.06, 1.74], [0.32, 2.0], [0.56, 1.8]]) g.lineTo(x, y); });
}, 3.0, 3.5, state === 'baby' ? '小恐龍出來了' : state === 'crack' ? '裂開的恐龍蛋' : '恐龍蛋');

/** 絨繩：兩根金色的柱子、中間一條垂下來的紅繩子，繩子上掛一個小牌子（一隻眼睛：用看的）。 */
export const rope = () => piece((g, ink) => {
  for (const k of [-1, 1]) {
    g.fillStyle = ink(GOLD_DARK); D.ell(g, k * 1.6, 0.14, 0.44, 0.16);
    g.fillStyle = ink(GOLD); D.rect(g, k * 1.6 - 0.11, 0.1, 0.22, 1.85, 0.08);
    g.fillStyle = ink(GOLD); D.ell(g, k * 1.6, 2.05, 0.22, 0.22);
  }
  stroke(g, ink(C.roof), 0.24, () => { g.moveTo(-1.6, 1.82); g.quadraticCurveTo(0, 0.95, 1.6, 1.82); });
  g.fillStyle = ink(C.cream); D.rect(g, -0.74, 0.42, 1.48, 0.92, 0.26);                                              // 小牌子：兩隻眼睛
  g.fillStyle = ink('#ffffff', 'print'); many(g, () => { D.ell(g, -0.33, 0.88, 0.27, 0.19); D.ell(g, 0.33, 0.88, 0.27, 0.19); });
  g.fillStyle = ink(INK, 'print'); many(g, () => { D.ell(g, -0.33, 0.88, 0.12, 0.14); D.ell(g, 0.33, 0.88, 0.12, 0.14); });
}, 4.2, 2.4, '絨繩');

// ---- 發現室 ----------------------------------------------------------------------------------------------------------
/** 挖化石的沙盤：一個裝滿沙的木盒子，旁邊插一支小刷子。state：'' 只有沙、'bone' 露出一截骨頭、'fossil' 整顆頭骨化石挖出來了。 */
export const digBox = ({ state = '' } = {}) => piece((g, ink) => {
  g.fillStyle = ink(WOOD); many(g, () => { D.rect(g, -1.7, 0, 0.3, 0.5, 0.08); D.rect(g, 1.4, 0, 0.3, 0.5, 0.08); });
  if (state === 'fossil') {                                                                                         // 頭骨：立在沙上
    g.fillStyle = ink(BONE); many(g, () => { D.ell(g, -0.1, 2.25, 0.92, 0.66); });
    g.fillStyle = ink(BONE); D.rect(g, 0.2, 1.72, 1.05, 0.56, 0.24);
    g.fillStyle = ink(INK, 'print'); D.ell(g, -0.2, 2.38, 0.2, 0.22);
    g.fillStyle = ink(BONE_LINE, 'print'); D.ell(g, 1.0, 2.1, 0.06, 0.06);
    stroke(g, ink(BONE_LINE, 'print'), 0.07, () => { g.moveTo(0.3, 1.9); g.lineTo(1.18, 1.9); });
    g.fillStyle = ink(GOLD, 'print'); many(g, () => { for (const [x, y] of [[-1.15, 2.9], [1.2, 2.75]]) { D.rect(g, x - 0.04, y - 0.2, 0.08, 0.4); D.rect(g, x - 0.2, y - 0.04, 0.4, 0.08); } });   // 閃一下
  } else if (state === 'bone') {                                                                                    // 一截骨頭斜斜地露出來
    stroke(g, ink(BONE), 0.3, () => { g.moveTo(-0.15, 1.5); g.lineTo(0.45, 2.3); });
    g.fillStyle = ink(BONE); many(g, () => { D.ell(g, 0.34, 2.42, 0.2, 0.2); D.ell(g, 0.64, 2.24, 0.2, 0.2); });
  }
  g.fillStyle = ink(SAND); many(g, () => { D.ell(g, 0, 1.3, 1.75, 0.48); });                                         // 沙（鼓起來一點）
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -1.95, 0.4, 3.9, 0.95, 0.14);                                             // 木盒子
  g.fillStyle = ink(WOOD, 'print'); many(g, () => { D.rect(g, -1.95, 0.84, 3.9, 0.06); });
  g.fillStyle = ink(SAND_LIGHT, 'print'); D.ell(g, -0.5, 1.5, 0.7, 0.14);
  g.fillStyle = ink(SAND_DARK, 'print'); many(g, () => { for (const [x, y] of [[0.9, 1.48], [-1.1, 1.42], [0.3, 1.38], [1.3, 1.4]]) D.ell(g, x, y, 0.07, 0.05); });
  g.fillStyle = ink(C.roof); D.rect(g, -1.5, 1.35, 0.2, 0.95, 0.08);                                                 // 小刷子（插在沙裡）
  g.fillStyle = ink(C.cream); D.rect(g, -1.62, 2.2, 0.44, 0.42, 0.1);
}, 4.2, 3.3, state === 'fossil' ? '挖到的化石' : state === 'bone' ? '露出來的骨頭' : '挖化石的沙盤');

/** 拼骨頭：一張矮桌上斜放一塊板子，板子上印著小恐龍骨架的影子。n＝已經放上去幾組骨頭（0～3），3＝拼好了。 */
export const bonePuzzle = (n = 0) => piece((g, ink) => {
  g.fillStyle = ink(WOOD); many(g, () => { D.rect(g, -1.85, 0, 0.3, 0.8, 0.08); D.rect(g, 1.55, 0, 0.3, 0.8, 0.08); });
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -2.15, 0.7, 4.3, 0.32, 0.12);
  g.fillStyle = ink('#7fb5b0'); D.rect(g, -2.0, 0.98, 4.0, 2.75, 0.24);                                              // 板子
  g.fillStyle = ink('#8fc7c2', 'print'); D.rect(g, -1.84, 1.14, 3.68, 2.43, 0.16);
  const ALL = ['far', 'tail', 'back', 'neck', 'legs'], SETS = [['back'], ['far', 'legs', 'tail'], ['neck']];
  const placed = new Set(SETS.slice(0, n).flat());
  miniSkeleton(g, 0.05, 1.32, 0.36, ALL, () => ink('#7ab3ae', 'print'));                                             // 影子：整隻
  miniSkeleton(g, 0.05, 1.32, 0.36, ALL.filter((p) => placed.has(p)), () => ink(BONE, 'print'));                    // 放上去的
  if (placed.has('neck')) { g.fillStyle = ink(INK, 'print'); D.ell(g, 0.05 + 3.92 * 0.36, 1.32 + 6.05 * 0.36, 0.06, 0.07); }
  if (n >= 3) { g.fillStyle = ink(GOLD, 'print'); many(g, () => { for (const [x, y] of [[-1.5, 3.2], [-0.6, 3.35], [0.4, 3.3]]) { D.rect(g, x - 0.04, y - 0.17, 0.08, 0.34); D.rect(g, x - 0.17, y - 0.04, 0.34, 0.08); } }); }   // 拼好了：三顆小星星
}, 4.6, 3.9, n >= 3 ? '拼好的骨頭' : '拼骨頭');

/** 探險帽的樣子（帽子的中心在 x、帽簷的底在 y）。跟小熊戴的那一頂（bear.js 的 drawHelmet）同一個顏色。 */
const HELMET = '#d2ab72';
function helmet(g, ink, x, y) {
  g.fillStyle = ink(HELMET); D.poly(g, [[x - 0.78, y + 0.2], [x - 0.74, y + 0.62], [x - 0.5, y + 0.98], [x, y + 1.12], [x + 0.5, y + 0.98], [x + 0.74, y + 0.62], [x + 0.78, y + 0.2]]);   // 圓頂
  g.fillStyle = ink(HELMET); D.rect(g, x - 1.15, y, 2.3, 0.28, 0.14);                                                // 帽簷
  g.fillStyle = ink(C.teal, 'print'); D.rect(g, x - 0.77, y + 0.3, 1.54, 0.2, 0.05);                                 // 帽帶
  g.fillStyle = ink(GOLD, 'print'); D.ell(g, x, y + 0.4, 0.15, 0.15);
}
/** 探險帽架：一根木頭的架子，頂上掛著探險帽。empty＝帽子被拿走了（戴在小熊頭上）。 */
export const hatRack = ({ empty = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink(WOOD); many(g, () => { D.ell(g, 0, 0.18, 0.95, 0.22); });
  g.fillStyle = ink(WOOD); D.rect(g, -0.13, 0.1, 0.26, 2.75, 0.08);
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -0.75, 2.05, 1.5, 0.2, 0.08);                                             // 橫桿
  g.fillStyle = ink(WOOD_LIGHT); D.ell(g, 0, 2.9, 0.3, 0.3);                                                         // 頂上的圓球
  g.fillStyle = ink(C.sky); D.rect(g, -0.74, 1.3, 0.34, 0.8, 0.12);                                                  // 橫桿上掛的小水壺
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.74, 1.62, 0.34, 0.12);
  if (!empty) helmet(g, ink, 0, 2.7);
}, 2.8, 4.1, empty ? '空的帽架' : '探險帽架');

/** 放大鏡和菊石化石：一張小圓桌。on＝放大鏡舉起來對著化石，鏡子裡的化石變得好大。 */
export const lens = ({ on = false } = {}) => piece((g, ink) => {
  const shellCol = '#e9a58c', shellDark = '#cf8468';
  const ammonite = (x, y, r, print) => {
    g.fillStyle = ink(shellCol, print); D.ell(g, x, y, r, r);
    g.fillStyle = ink(shellDark, 'print'); D.ell(g, x + r * 0.08, y - r * 0.05, r * 0.66, r * 0.66);
    g.fillStyle = ink(shellCol, 'print'); D.ell(g, x + r * 0.16, y - r * 0.08, r * 0.44, r * 0.44);
    g.fillStyle = ink(shellDark, 'print'); D.ell(g, x + r * 0.22, y - r * 0.1, r * 0.2, r * 0.2);
  };
  g.fillStyle = ink(WOOD); D.rect(g, -0.2, 0, 0.4, 1.1, 0.1);                                                        // 桌腳
  g.fillStyle = ink(WOOD); many(g, () => { D.ell(g, 0, 0.14, 0.8, 0.18); });
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -1.5, 1.0, 3.0, 0.3, 0.14);                                               // 桌面
  if (on) {
    g.fillStyle = ink(C.roof); D.poly(g, [[0.62, 1.5], [0.9, 1.34], [1.42, 2.0], [1.16, 2.18]].map(([x, y]) => [x - 0.2, y - 0.1]));   // 握把
    g.fillStyle = ink(C.teal); D.ell(g, -0.1, 2.5, 1.12, 1.12);                                                      // 鏡框
    g.fillStyle = ink('#eaf7fb', 'print'); D.ell(g, -0.1, 2.5, 0.92, 0.92);
    ammonite(-0.1, 2.46, 0.66, 'print');
  } else {
    ammonite(-0.6, 1.72, 0.44);
    g.fillStyle = ink(C.roof); D.rect(g, 0.18, 1.28, 0.95, 0.22, 0.1);                                               // 握把（放大鏡躺在桌上，斜靠著）
    g.fillStyle = ink(C.teal); D.ell(g, 1.05, 1.78, 0.56, 0.56);
    g.fillStyle = ink('#eaf7fb', 'print'); D.ell(g, 1.05, 1.78, 0.4, 0.4);
  }
}, 3.4, 3.8, on ? '放大鏡（舉起來）' : '放大鏡');

/** 小隧道：一圈一圈彩色的布隧道，正面是一個可以鑽進去的洞。 */
export const tunnel = () => piece((g, ink) => {
  g.fillStyle = ink('#4a93bf'); D.poly(g, [[0.2, 0], [2.2, 0], [2.2, 1.6], [1.8, 2.05], [0.2, 2.5]]);                 // 後面那一段（往右後方延伸）
  g.fillStyle = ink(C.sun, 'print'); many(g, () => { D.rect(g, 1.3, 0, 0.26, 2.2); D.rect(g, 1.82, 0, 0.22, 2.02); });
  const arch = (r, col, print) => { g.fillStyle = ink(col, print); many(g, () => { D.rect(g, -0.6 - r, 0, 2 * r, 1.05); }); g.fillStyle = ink(col, print); D.ell(g, -0.6, 1.05, r, r * 1.02); };
  arch(1.55, C.roof); arch(1.28, C.sun, 'print'); arch(1.02, C.sky, 'print'); arch(0.76, '#56688a', 'print');
  g.fillStyle = ink('#6a7da0', 'print'); D.ell(g, -0.6, 0.12, 0.6, 0.12);                                            // 洞裡地上的一點亮
}, 4.7, 2.9, '小隧道');

// ---- 三個房間的牆 ----------------------------------------------------------------------------------------------------
// 一張很寬的紙卡，立在地板後面（world-museum.js 擺）。牆上的東西都是印的或貼的；兩邊 x 超過 ±7.4 的在 4:3 的平板上會被裁掉。
const frame = (g, ink, x, y, w, h, col, inner = '#fffaf0') => { g.fillStyle = ink(col); D.rect(g, x, y, w, h, 0.14); g.fillStyle = ink(inner, 'print'); D.rect(g, x + 0.18, y + 0.18, w - 0.36, h - 0.36, 0.06); };
const bunting = (g, ink, y, cols) => {                                                                               // 天花板下面一排三角旗
  cols.forEach((col, c) => { g.fillStyle = ink(col); many(g, () => { for (let i = c; i < 40; i += cols.length) { const x = -15.6 + i * 0.8; D.poly(g, [[x - 0.34, y], [x + 0.34, y], [x, y - 0.62]]); } }); });
};
const WALLS = {
  // 入口：往恐龍廳的大拱門（裡面看得到一點恐龍的影子）、兩扇窗
  lobby: { wall: '#f6e7cd', band: '#c9dfe2', line: '#b3d0d4', draw(g, ink) {
    bunting(g, ink, 7.6, [C.pink, C.sun, C.sky]);
    const ax = 2.3;
    g.fillStyle = ink(STONE_DARK); many(g, () => { D.rect(g, ax - 2.5, 0, 5.0, 4.0); }); g.fillStyle = ink(STONE_DARK); D.ell(g, ax, 4.0, 2.5, 2.4);   // 拱門的石框
    g.fillStyle = ink('#4c8f93'); many(g, () => { D.rect(g, ax - 1.95, 0, 3.9, 4.0); }); g.fillStyle = ink('#4c8f93'); D.ell(g, ax, 4.0, 1.95, 1.85);   // 門裡面（恐龍廳）
    miniSkeleton(g, ax - 0.1, 0.5, 0.42, ['far', 'tail', 'back', 'neck', 'legs'], () => ink('#6fb0b0', 'print'));
    g.fillStyle = ink(GOLD); D.ell(g, ax, 6.35, 0.5, 0.5);                                                           // 拱門頂上的圓牌
    g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.ell(g, ax, 6.26, 0.2, 0.17); for (const k of [-1, 0, 1]) D.ell(g, ax + k * 0.19, 6.54 - Math.abs(k) * 0.05, 0.075, 0.1); });
    for (const wx of [-9.6, 8.6]) {                                                                                  // 窗戶
      g.fillStyle = ink(C.cream); D.rect(g, wx - 1.35, 3.0, 2.7, 3.2, 0.3);
      g.fillStyle = ink(C.pane); D.rect(g, wx - 1.1, 3.25, 2.2, 2.7, 0.2);
      g.fillStyle = ink('#fffaf0', 'print'); many(g, () => { D.ell(g, wx - 0.3, 5.1, 0.5, 0.22); D.ell(g, wx + 0.15, 5.26, 0.36, 0.22); });
      g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.rect(g, wx - 0.06, 3.25, 0.12, 2.7); D.rect(g, wx - 1.1, 4.54, 2.2, 0.12); });
    }
    frame(g, ink, -13.0, 3.4, 2.4, 2.6, C.sun); frame(g, ink, 11.2, 3.4, 2.4, 2.6, C.pink);
  } },
  // 恐龍廳：中間一大片壁畫（遠山、火山、太陽——大骨架站在它前面，奶油色的骨頭才看得清楚），兩邊各一根柱子
  hall: { wall: '#e6eef0', band: '#bcd3d6', line: '#a8c4c8', draw(g, ink) {
    g.fillStyle = ink('#8fc7c2'); D.rect(g, -6.9, 1.75, 13.8, 5.4, 0.5);                                             // 壁畫
    g.save(); g.beginPath(); g.roundRect(-6.9, 1.75, 13.8, 5.4, 0.5); g.clip();                                      // 壁畫裡印的東西不要畫出框
    g.fillStyle = ink('#a9d6d0', 'print'); D.ell(g, -3.6, 1.75, 3.6, 2.2); D.ell(g, 3.4, 1.75, 3.9, 1.8);             // 遠山
    g.fillStyle = ink('#f3b9a0', 'print'); D.poly(g, [[-5.9, 1.75], [-4.5, 5.0], [-3.7, 5.0], [-2.3, 1.75]]);         // 火山
    g.fillStyle = ink('#fbe3c6', 'print'); many(g, () => { D.ell(g, -4.1, 5.5, 0.5, 0.36); D.ell(g, -3.6, 5.95, 0.4, 0.3); D.ell(g, -4.3, 6.2, 0.3, 0.22); });   // 火山冒的煙
    g.fillStyle = ink('#f6dc8e', 'print'); D.ell(g, 5.2, 6.0, 0.6, 0.6);                                              // 太陽
    g.fillStyle = ink('#79b8b0', 'print'); for (const fx of [-6.2, -1.2, 0.2, 5.9]) for (const k of [-1, 0, 1]) D.ell(g, fx + k * 0.3, 2.3, 0.14, 0.62, -k * 0.5);   // 蕨葉
    g.restore();
    for (const cx of [-8.4, 8.4]) {                                                                                  // 石柱
      g.fillStyle = ink(STONE); D.rect(g, cx - 0.55, 0, 1.1, 7.2);
      g.fillStyle = ink(STONE_DARK); many(g, () => { D.rect(g, cx - 0.8, 0, 1.6, 0.5, 0.1); }); g.fillStyle = ink(STONE_DARK); D.rect(g, cx - 0.8, 6.9, 1.6, 0.5, 0.1);
      g.fillStyle = ink(STONE_DARK, 'print'); many(g, () => { for (const k of [-0.22, 0.22]) D.rect(g, cx + k - 0.04, 0.6, 0.08, 6.2); });
    }
    frame(g, ink, -13.2, 3.2, 2.8, 2.8, C.sun); frame(g, ink, 10.6, 3.2, 2.8, 2.8, C.pink);
  } },
  // 發現室：溫暖的顏色，一扇窗、一個放罐子和貝殼的架子、一個「手」的圓牌（這裡可以摸）
  lab: { wall: '#f8e6c8', band: '#f5cfa8', line: '#eab98c', draw(g, ink) {
    bunting(g, ink, 7.6, [C.teal, C.sun, C.roof]);
    g.fillStyle = ink(C.cream); D.rect(g, -3.3, 3.1, 3.6, 3.0, 0.3);                                                  // 窗戶
    g.fillStyle = ink(C.pane); D.rect(g, -3.04, 3.36, 3.08, 2.48, 0.2);
    g.fillStyle = ink('#fffaf0', 'print'); many(g, () => { D.ell(g, -2.2, 5.0, 0.5, 0.24); D.ell(g, -1.8, 5.16, 0.36, 0.24); });
    g.fillStyle = ink('#7fae62', 'print'); D.ell(g, -1.2, 3.4, 1.4, 0.5);
    g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.rect(g, -1.56, 3.36, 0.12, 2.48); D.rect(g, -3.04, 4.54, 3.08, 0.12); });
    g.fillStyle = ink(WOOD); D.rect(g, -3.5, 2.92, 4.0, 0.24, 0.1);
    const hx = 1.7, sx = -1.0;                                                                                        // 圓牌的中心、架子往左挪多少（右上角是回家鈕，不要放東西）
    g.fillStyle = ink(DINO_DARK); D.ell(g, hx, 4.9, 0.95, 0.95);                                                      // 「可以摸」的圓牌：一隻手
    g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.ell(g, hx, 4.62, 0.4, 0.36); for (let i = 0; i < 4; i++) D.rect(g, hx - 0.36 + i * 0.19, 4.8, 0.15, 0.6 - Math.abs(i - 1.3) * 0.1, 0.07); });
    g.fillStyle = ink(C.cream, 'print'); D.ell(g, hx - 0.48, 4.62, 0.11, 0.24, 0.7);
    g.fillStyle = ink(WOOD); many(g, () => { D.rect(g, sx + 4.3, 3.25, 4.4, 0.22, 0.08); D.rect(g, sx + 4.3, 4.95, 4.4, 0.22, 0.08); });   // 兩層架子
    g.fillStyle = ink(GLASS); many(g, () => { D.rect(g, sx + 4.6, 3.47, 0.7, 1.0, 0.16); D.rect(g, sx + 7.6, 5.17, 0.7, 0.9, 0.16); });   // 罐子
    g.fillStyle = ink(SAND, 'print'); many(g, () => { D.rect(g, sx + 4.66, 3.5, 0.58, 0.5, 0.1); D.rect(g, sx + 7.66, 5.2, 0.58, 0.4, 0.1); });
    g.fillStyle = ink('#e9a58c'); many(g, () => { D.ell(g, sx + 6.2, 3.85, 0.42, 0.4); D.ell(g, sx + 5.0, 5.52, 0.36, 0.36); });   // 貝殼
    g.fillStyle = ink('#cf8468', 'print'); many(g, () => { D.ell(g, sx + 6.24, 3.83, 0.22, 0.21); D.ell(g, sx + 5.03, 5.5, 0.18, 0.18); });
    g.fillStyle = ink(STONE_DARK); many(g, () => { D.ell(g, sx + 7.7, 3.72, 0.5, 0.28); D.ell(g, sx + 6.3, 5.42, 0.44, 0.26); });   // 石頭
    frame(g, ink, -7.6, 3.6, 2.2, 2.2, C.sky);                                                                        // 小朋友畫的恐龍
    g.fillStyle = ink(DINO, 'print'); many(g, () => { D.ell(g, -6.6, 4.5, 0.5, 0.34); D.ell(g, -6.1, 5.0, 0.22, 0.18); D.rect(g, -6.9, 4.05, 0.16, 0.3); D.rect(g, -6.4, 4.05, 0.16, 0.3); });
    frame(g, ink, -13.0, 3.4, 2.4, 2.6, C.pink); frame(g, ink, 11.0, 3.2, 2.6, 2.8, C.teal);
  } },
};
export const ROOMS = Object.keys(WALLS);
export const wall = (kind) => piece((g, ink) => {
  const K = WALLS[kind];
  g.fillStyle = ink(K.wall); D.rect(g, -16, 0, 32, 7.6);
  g.fillStyle = ink(K.band); D.rect(g, -16, 0, 32, 1.3);                                                             // 下半截的腰板
  g.fillStyle = ink(C.cream); D.rect(g, -16, 1.24, 32, 0.2);
  g.fillStyle = ink(K.line, 'print'); many(g, () => { for (let px = -15.2; px < 16; px += 1.6) D.rect(g, px, 0.28, 0.07, 0.94); });
  g.fillStyle = ink(WOOD); D.rect(g, -16, 0, 32, 0.26);                                                              // 踢腳板
  K.draw(g, ink);
}, 32.4, 7.7, '博物館的牆', 30);
