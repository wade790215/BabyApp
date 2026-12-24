// 玩滑步車的東西（2026-12-13）：家門口（房子、門、放安全帽的小凳子、停著的滑步車）、人行道（蝴蝶）、
// 路口（行人的紅綠燈、等紅燈的小汽車）、公園（放安全帽的長椅、水壺）。
// 小熊騎在車上、戴安全帽的樣子在 bear.js（drawBikeFront／drawBikeHelmet），這裡用同一組顏色（props.js 的 BIKE）。
// 規矩照 props.js 開頭那三條（外形只描最外圈、每一塊要互相碰到、同色不重疊的用 many 併成一次）；
// 被圍起來的洞會被填成白紙，所以停著的滑步車下面沒有畫停車架的橫桿（兩個輪子中間要通到底邊）。
import { C, D, J, many, piece, withDoll, BIKE } from './props.js';

const WOOD = '#c98f58', WOOD_DARK = '#a8683a';
const WALL = '#fde7cf', WALL_FOOT = '#f1cfa8', ROOF = '#8fc7c2', ROOF_DARK = '#6fb0aa';
const DOOR = '#f08a6e', DOOR_DARK = '#d8704f', INSIDE = '#f9dca4';
const POLE = '#b9c2cb', BOX = '#56606b', LAMP_OFF = '#79838d', RED = '#f0705c', GREEN = '#5fc48a';
const CAR = '#f7b74f', CAR_DARK = '#e39a2c', GLASS = '#e3f5fb';
/** 一筆圓頭的粗線（draw 裡自己 moveTo／lineTo）。一筆＝一層紙。 */
const stroke = (g, col, w, draw) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); draw(); g.stroke(); g.restore(); };

// ---- 家門口 ----------------------------------------------------------------------------------------------------

export const DOORWAY = { x: 2.3, w: 2.3, h: 3.7 };     // 門洞在房子這張卡的哪裡（門是另一張卡，擺在同一個 x、往前一點點）

/** 房子的正面（不能點）：牆、屋頂、一扇窗和窗台的花、門洞（裡面是暖色的光）、門牌。 */
export const house = (s = 1) => piece((g, ink) => {                                                               // s：縮放（首頁的街上用小一點的）
  g.scale(s, s);
  g.fillStyle = ink(WALL); D.rect(g, -4.8, 0, 9.6, 5.3, 0.2);
  g.fillStyle = ink(WALL_FOOT, 'print'); D.rect(g, -4.8, 0, 9.6, 0.6);
  g.fillStyle = ink(ROOF); D.poly(g, [[-5.4, 5.0], [5.4, 5.0], [3.9, 7.6], [-3.9, 7.6]]);
  g.fillStyle = ink(ROOF_DARK, 'print');
  many(g, () => { for (let r = 0; r < 3; r++) for (let i = -7; i <= 7; i++) { const y = 5.5 + r * 0.72, half = 5.4 - (y - 5.0) * 0.58, px = i * 0.8 + (r % 2 ? 0.4 : 0); if (Math.abs(px) < half - 0.4) D.ell(g, px, y, 0.32, 0.18); } });
  g.fillStyle = ink('#f3d9b4'); D.rect(g, -3.3, 7.3, 0.9, 1.3, 0.1);                                                 // 煙囪
  g.fillStyle = ink(C.cream); D.rect(g, -3.5, 1.7, 3.0, 2.5, 0.3);                                                   // 窗
  g.fillStyle = ink(C.pane); D.rect(g, -3.25, 1.95, 2.5, 2.0, 0.2);
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.rect(g, -2.06, 1.95, 0.12, 2.0); D.rect(g, -3.25, 2.9, 2.5, 0.12); });
  g.fillStyle = ink(WOOD); D.rect(g, -3.6, 1.3, 3.2, 0.5, 0.12);                                                     // 窗台的花箱
  g.fillStyle = ink('#6f9a5a', 'print'); many(g, () => { for (const fx of [-3.1, -2.4, -1.7, -1.0]) D.ell(g, fx, 1.8, 0.2, 0.14); });
  g.fillStyle = ink(C.pink, 'print'); many(g, () => { for (const fx of [-3.1, -1.7]) D.ell(g, fx, 1.98, 0.17, 0.17); });
  g.fillStyle = ink(C.sun, 'print'); many(g, () => { for (const fx of [-2.4, -1.0]) D.ell(g, fx, 1.98, 0.17, 0.17); });
  g.fillStyle = ink(C.cream); D.rect(g, DOORWAY.x - DOORWAY.w / 2 - 0.25, 0, DOORWAY.w + 0.5, DOORWAY.h + 0.25, 0.3);   // 門框
  g.fillStyle = ink(INSIDE, 'print'); D.rect(g, DOORWAY.x - DOORWAY.w / 2, 0, DOORWAY.w, DOORWAY.h, 0.15);           // 門洞裡面
  g.fillStyle = ink(ROOF); D.rect(g, DOORWAY.x - 1.75, DOORWAY.h + 0.25, 3.5, 0.42, 0.14);                           // 門上的小雨遮
  g.fillStyle = ink(C.sun); D.ell(g, 4.1, 3.3, 0.34, 0.34);                                                          // 門燈
}, 11 * s, 8.8 * s, '房子', 40 / Math.min(1, s));

/** 門：關著（一片門、小窗、門把）；open＝開著（門板轉到旁邊只剩窄窄一條，看得到裡面的鞋櫃和一雙小鞋）。門前一塊踏墊。 */
// s：縮放；inside：開著的時候門裡面的 [牆色, 地上那一塊的顏色]（首頁的街上：門裡面是客廳的顏色），沒給就是鞋櫃和小鞋
export const door = ({ open = false, s = 1, inside = null } = {}) => piece((g, ink) => {
  const w = DOORWAY.w, h = DOORWAY.h;
  g.scale(s, s);
  g.fillStyle = ink('#9fd0c9'); D.rect(g, -w / 2 - 0.15, 0, w + 0.3, 0.16, 0.06);                                    // 踏墊
  if (open && inside) {
    g.fillStyle = ink(inside[0]); D.rect(g, -w / 2, 0.1, w, h - 0.1, 0.15);
    g.fillStyle = ink(inside[1], 'print'); D.ell(g, 0.35, 0.16, 0.9, 0.32);                                         // 地毯的一角
    g.fillStyle = ink(DOOR); D.rect(g, -w / 2, 0.1, 0.46, h - 0.1, 0.12);
    g.fillStyle = ink(DOOR_DARK, 'print'); D.rect(g, -w / 2 + 0.34, 0.1, 0.12, h - 0.1);
    return;
  }
  if (open) {
    g.fillStyle = ink(INSIDE); D.rect(g, -w / 2, 0.1, w, h - 0.1, 0.15);
    g.fillStyle = ink(WOOD, 'print'); D.rect(g, -0.2, 0.16, 1.25, 1.1, 0.1);                                         // 鞋櫃
    g.fillStyle = ink(WOOD_DARK, 'print'); D.rect(g, -0.2, 0.68, 1.25, 0.08);
    g.fillStyle = ink(C.sky, 'print'); many(g, () => { D.ell(g, 0.12, 0.86, 0.2, 0.13); D.ell(g, 0.62, 0.86, 0.2, 0.13); });   // 一雙小鞋
    g.fillStyle = ink(DOOR); D.rect(g, -w / 2, 0.1, 0.46, h - 0.1, 0.12);                                            // 轉開的門板
    g.fillStyle = ink(DOOR_DARK, 'print'); D.rect(g, -w / 2 + 0.34, 0.1, 0.12, h - 0.1);
    return;
  }
  g.fillStyle = ink(DOOR); D.rect(g, -w / 2, 0.1, w, h - 0.1, 0.15);
  g.fillStyle = ink(DOOR_DARK, 'print'); D.rect(g, -w / 2 + 0.28, 0.45, w - 0.56, 1.35, 0.14);
  g.fillStyle = ink('#ffe9a8'); D.ell(g, 0, 2.75, 0.52, 0.52);                                                       // 門上的圓窗
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.rect(g, -0.05, 2.23, 0.1, 1.04); D.rect(g, -0.52, 2.7, 1.04, 0.1); });
  g.fillStyle = ink(C.sun); D.ell(g, w / 2 - 0.42, 1.75, 0.16, 0.16);                                                // 門把
}, (DOORWAY.w + 0.5) * s, (DOORWAY.h + 0.2) * s, '門', 60 / Math.min(1, s));

/** 安全帽（從側面看）：圓殼、前面一小片帽舌、三道通風孔。畫在 (x, y)，y 是帽子的下緣。 */
function helmetShape(g, ink, x, y, s = 1) {
  g.fillStyle = ink(BIKE.shell);
  g.beginPath(); g.ellipse(x, y, 0.82 * s, 0.74 * s, 0, 0, Math.PI); g.closePath(); g.fill();
  D.rect(g, x - 0.9 * s, y - 0.02, 1.8 * s, 0.2 * s, 0.1 * s);
  g.fillStyle = ink(BIKE.vent, 'print');
  many(g, () => { for (const [dx, rot] of [[0, Math.PI / 2], [-0.38, Math.PI / 2 + 0.32], [0.38, Math.PI / 2 - 0.32]]) D.ell(g, x + dx * s, y + (0.4 - Math.abs(dx) * 0.12) * s, 0.2 * s, 0.075 * s, rot); });
}

/** 門口的小凳子，上面放著安全帽；empty＝帽子拿走了（戴在小熊頭上）。 */
export const stool = ({ empty = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink(WOOD_DARK); many(g, () => { D.rect(g, -0.95, 0, 0.26, 1.0, 0.06); D.rect(g, 0.69, 0, 0.26, 1.0, 0.06); });
  g.fillStyle = ink(WOOD); D.rect(g, -1.2, 0.9, 2.4, 0.36, 0.14);
  g.fillStyle = ink(WOOD_DARK, 'print'); D.rect(g, -0.95, 0.42, 1.9, 0.1);
  g.fillStyle = ink(WOOD); D.rect(g, -1.1, 1.2, 0.24, 1.15, 0.08);                                                   // 椅背的一根柱子（帽子拿走了這張卡也夠高）
  g.fillStyle = ink(C.sun); D.ell(g, -0.98, 2.4, 0.26, 0.26);
  if (!empty) helmetShape(g, ink, 0.15, 1.24, 1);
}, 2.7, 2.8, '放安全帽的凳子');

/** 停著的滑步車（從側面看）：兩個輪子、一根車架、座墊、把手。沒有踏板。 */
export const balanceBike = ({ s = 1 } = {}) => piece((g, ink) => {
  g.scale(s, s);
  const R = 0.56, ax = 1.0;
  g.fillStyle = ink(BIKE.tire); many(g, () => { D.ell(g, -ax, R, R, R); D.ell(g, ax, R, R, R); });
  g.fillStyle = ink(BIKE.plate, 'print'); many(g, () => { D.ell(g, -ax, R, R * 0.6, R * 0.6); D.ell(g, ax, R, R * 0.6, R * 0.6); });
  g.fillStyle = ink(BIKE.frame, 'print'); many(g, () => { D.ell(g, -ax, R, 0.13, 0.13); D.ell(g, ax, R, 0.13, 0.13); });
  stroke(g, ink(BIKE.frame), 0.2, () => { g.moveTo(-ax, R); g.lineTo(-0.42, 1.28); g.lineTo(0.72, 1.42); g.lineTo(ax, R); g.moveTo(-0.42, 1.28); g.lineTo(-0.5, 1.6); g.moveTo(0.72, 1.42); g.lineTo(0.62, 2.0); });
  g.fillStyle = ink(BIKE.grip); many(g, () => { D.rect(g, -0.92, 1.55, 0.8, 0.22, 0.1); D.rect(g, 0.32, 1.92, 0.62, 0.22, 0.1); });   // 座墊、把手
  g.fillStyle = ink(BIKE.plate); D.rect(g, 0.74, 1.38, 0.5, 0.44, 0.1);                                              // 把手前面的小牌子
  g.fillStyle = ink(BIKE.star, 'print'); D.ell(g, 0.99, 1.6, 0.12, 0.12);
}, 3.4 * s, 2.3 * s, '滑步車');

// ---- 人行道 ----------------------------------------------------------------------------------------------------

/** 蝴蝶（畫在半空，擺的時候 float: true）。 */
/** y＝身體中間的高度。左右翅膀各是一片（開合是把那一片壓扁）。 */
export const drawButterfly = (g, ink, y) => {
  for (const k of [-1, 1]) J(k < 0 ? 'wingL' : 'wingR', () => {
    g.fillStyle = ink('#f7a8c4'); D.ell(g, 0.62 * k, y + 0.36, 0.66, 0.56, 0.5 * k);
    g.fillStyle = ink('#ffd77a'); D.ell(g, 0.48 * k, y - 0.38, 0.46, 0.4, -0.5 * k);
    g.fillStyle = ink('#fff3dc', 'print'); D.ell(g, 0.68 * k, y + 0.42, 0.22, 0.2);
  });
  J('body', () => {
    g.fillStyle = ink('#7a5a4a'); D.rect(g, -0.13, y - 0.6, 0.26, 1.3, 0.13);
    stroke(g, ink('#7a5a4a'), 0.07, () => { g.moveTo(-0.05, y + 0.66); g.lineTo(-0.3, y + 1.05); g.moveTo(0.05, y + 0.66); g.lineTo(0.3, y + 1.05); });
  });
};
export const BUTTERFLY_Y = 0.85;                                                                                    // 骨架那一份畫在這個高度（翅膀最下面剛好貼著底），場景裡飛多高寫在 up
export const butterfly = ({ y = 2.7, s = 1 } = {}) => withDoll(piece((g, ink) => {
  g.translate(0, y * (1 - s)); g.scale(s, s);                                                                        // 放大是繞著蝴蝶自己（高度 y 不變）
  drawButterfly(g, ink, y);
}, 2.9 * s, y + 1.3 * s, '蝴蝶'), { id: 'butterfly', s, up: y - s * BUTTERFLY_Y });

// ---- 路口 ------------------------------------------------------------------------------------------------------

/** 行人的紅綠燈：上面一格站著的小紅人、下面一格走路的小綠人。green＝綠燈（小綠人亮），不然是紅燈。 */
export const signal = ({ green = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink(POLE); many(g, () => { D.rect(g, -0.16, 0, 0.32, 1.9, 0.08); D.rect(g, -0.6, 0, 1.2, 0.26, 0.1); });
  g.fillStyle = ink(BOX); D.rect(g, -1.0, 1.7, 2.0, 3.6, 0.36);
  g.fillStyle = ink(green ? LAMP_OFF : RED); D.ell(g, 0, 4.35, 0.76, 0.76);
  g.fillStyle = ink(green ? GREEN : LAMP_OFF); D.ell(g, 0, 2.65, 0.76, 0.76);
  const man = (cy, col, walking) => {
    g.fillStyle = ink(col, 'print');
    many(g, () => {
      D.ell(g, 0, cy + 0.42, 0.15, 0.15);
      D.rect(g, -0.14, cy - 0.08, 0.28, 0.36, 0.08);
      if (walking) { D.poly(g, [[-0.14, cy - 0.04], [0.0, cy - 0.04], [-0.26, cy - 0.5], [-0.4, cy - 0.5]]); D.poly(g, [[0.0, cy - 0.04], [0.14, cy - 0.04], [0.38, cy - 0.5], [0.24, cy - 0.5]]); }
      else { D.rect(g, -0.14, cy - 0.5, 0.11, 0.46); D.rect(g, 0.03, cy - 0.5, 0.11, 0.46); }
    });
  };
  man(4.35, green ? '#939ca6' : '#fff3dc', false);
  man(2.65, green ? '#fff3dc' : '#939ca6', true);
}, 2.4, 5.5, '紅綠燈');

/** 小汽車（從側面看，車頭朝右）：停在停止線後面等。 */
export const car = (s = 1) => piece((g, ink) => {
  g.scale(s, s);
  g.fillStyle = ink(BIKE.tire); many(g, () => { D.ell(g, -1.3, 0.48, 0.48, 0.48); D.ell(g, 1.3, 0.48, 0.48, 0.48); });
  g.fillStyle = ink(CAR); D.rect(g, -1.45, 1.3, 2.7, 1.15, 0.5);                                                     // 車頂
  g.fillStyle = ink(CAR); D.rect(g, -2.3, 0.42, 4.6, 1.2, 0.46);                                                     // 車身
  g.fillStyle = ink(GLASS, 'print'); many(g, () => { D.rect(g, -1.15, 1.56, 1.05, 0.66, 0.2); D.rect(g, 0.08, 1.56, 0.95, 0.66, 0.2); });
  g.fillStyle = ink(CAR_DARK, 'print'); many(g, () => { D.rect(g, -2.3, 0.62, 4.6, 0.14); D.rect(g, -0.04, 0.8, 0.08, 0.7); });
  g.fillStyle = ink('#fff3dc', 'print'); D.ell(g, 2.08, 1.16, 0.16, 0.2);                                            // 車燈
  g.fillStyle = ink('#fff3dc', 'print'); many(g, () => { D.ell(g, -1.3, 0.48, 0.2, 0.2); D.ell(g, 1.3, 0.48, 0.2, 0.2); });
}, 4.9 * s, 2.7 * s, '小汽車');

// ---- 公園 ------------------------------------------------------------------------------------------------------

/** 公園的長椅；helmet＝上面放著拿下來的安全帽。 */
export const bench = ({ helmet = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink(WOOD_DARK); many(g, () => { D.rect(g, -1.7, 0, 0.3, 1.0, 0.08); D.rect(g, 1.4, 0, 0.3, 1.0, 0.08); });
  g.fillStyle = ink(WOOD); many(g, () => { D.rect(g, -1.95, 0.8, 3.9, 0.36, 0.12); D.rect(g, -1.85, 1.1, 3.7, 1.0, 0.2); });
  g.fillStyle = ink(WOOD_DARK, 'print'); D.rect(g, -1.85, 1.55, 3.7, 0.08);
  if (helmet) helmetShape(g, ink, 0.5, 1.16, 1);
}, 4.1, 2.4, '長椅');

/** 水壺：胖胖的、兩邊有把手、上面一根吸管。點了飛到小熊嘴邊再回來。 */
export const bottle = () => piece((g, ink) => {
  g.fillStyle = ink('#8fc7c2'); many(g, () => { D.ell(g, -0.72, 1.0, 0.3, 0.42); D.ell(g, 0.72, 1.0, 0.3, 0.42); });   // 兩邊的把手（實心的，不留洞）
  g.fillStyle = ink('#bfe6f2'); D.rect(g, -0.62, 0, 1.24, 1.7, 0.36);
  g.fillStyle = ink('#ffffff', 'print'); D.rect(g, -0.4, 0.5, 0.2, 0.8, 0.1);
  g.fillStyle = ink(C.sun, 'print'); D.ell(g, 0.2, 0.75, 0.24, 0.24);                                                // 一顆星星貼紙
  g.fillStyle = ink('#8fc7c2'); D.rect(g, -0.68, 1.6, 1.36, 0.42, 0.16);                                             // 蓋子
  g.fillStyle = ink(C.pink); D.rect(g, 0.02, 1.95, 0.2, 0.6, 0.08);                                                  // 吸管
}, 2.3, 2.7, '水壺');
