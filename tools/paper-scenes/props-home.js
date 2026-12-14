// 小熊的家（首頁的場景，2026-12-14 草圖）：客廳的牆和家具。每一樣可以點的家具是一個玩法的入口：
// 書櫃＝卡片、畫架＝畫畫、衣櫃＝換裝、玩具箱＝摸一摸、鐵琴＝兒歌、門＝出去（其他玩法）。
// 畫的規則跟 props.js 開頭寫的一樣：外形只描最外面一圈（被圍住的洞會被填成白紙）、每一塊要碰到、同色不重疊的用 many()。
import { C, D, many, piece } from './props.js';

const R = 90;
const CREAM = '#fbf0d6', WHITE = '#fffaf0', INK = '#3a2412';

export const HOME = {
  wall: '#fdeed8', band: '#f8dcc0', trim: WHITE, skirt: '#e9b98f',
  floor: '#f6e6c8', line: '#ead3a8', rug: '#cdeedd', rugRim: '#a6dcc2',
};
export const WALL_H = 8.6;

const star = (g, cx, cy, r) => D.poly(g, Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; }));
const heart = (g, cx, cy, r) => many(g, () => { D.ell(g, cx - r * 0.5, cy + r * 0.25, r * 0.55, r * 0.55); D.ell(g, cx + r * 0.5, cy + r * 0.25, r * 0.55, r * 0.55); D.poly(g, [[cx - r * 1.02, cy + 0.05 * r], [cx + r * 1.02, cy + 0.05 * r], [cx, cy - r]]); });

/** 客廳的牆：只有腰板和踢腳板。窗、時鐘、畫框都是另外一片（可以點的），不畫在牆上。 */
export const wall = () => piece((g, ink) => {
  const k = HOME, W = 26, bandH = 1.5;
  g.fillStyle = ink(k.wall); D.rect(g, -W / 2, 0, W, WALL_H);
  g.fillStyle = ink(k.band); D.rect(g, -W / 2, 0, W, bandH);
  g.fillStyle = ink(k.trim); D.rect(g, -W / 2, bandH - 0.08, W, 0.18);
  g.fillStyle = ink(k.skirt); D.rect(g, -W / 2, 0, W, 0.22);
}, 26.4, WALL_H + 0.2, '客廳的牆', 60);

/** 窗（點了：白天 ↔ 晚上）。掛在牆上，中心在 x = 0；兩邊有窗簾。 */
export const windowPane = ({ night = false } = {}) => piece((g, ink) => {
  const wx = 0, wy = 3.1, ww = 3.4, wh = 2.5;
  g.fillStyle = ink('#ffc9a8'); many(g, () => { D.rect(g, wx - ww / 2 - 0.72, wy - 0.3, 0.7, wh + 0.75, 0.22); D.rect(g, wx + ww / 2 + 0.02, wy - 0.3, 0.7, wh + 0.75, 0.22); });   // 窗簾
  g.fillStyle = ink('#f7a98a'); D.rect(g, wx - ww / 2 - 0.9, wy + wh + 0.36, ww + 1.8, 0.16, 0.08);                    // 窗簾桿
  g.fillStyle = ink(WHITE); D.rect(g, wx - ww / 2 - 0.22, wy - 0.22, ww + 0.44, wh + 0.44, 0.3);
  g.fillStyle = ink(WHITE); D.rect(g, wx - ww / 2 - 0.4, wy - 0.4, ww + 0.8, 0.26, 0.1);                               // 窗台
  g.fillStyle = ink(night ? '#4a5a9a' : '#bfe6f5', 'print'); D.rect(g, wx - ww / 2, wy, ww, wh, 0.18);
  if (night) {
    g.fillStyle = ink('#fff3b8', 'print'); D.ell(g, wx + 1.0, wy + 1.8, 0.4, 0.4);                                     // 月亮
    g.fillStyle = ink('#4a5a9a', 'print'); D.ell(g, wx + 1.2, wy + 1.92, 0.33, 0.33);
    g.fillStyle = ink('#ffe08a', 'print'); many(g, () => { star(g, wx - 1.05, wy + 1.9, 0.17); star(g, wx - 0.4, wy + 1.45, 0.12); star(g, wx + 0.45, wy + 2.1, 0.11); });
  } else {
    g.fillStyle = ink('#ffe08a', 'print'); D.ell(g, wx + 1.0, wy + 1.8, 0.4, 0.4);                                     // 太陽
    g.fillStyle = ink(WHITE, 'print'); many(g, () => { D.ell(g, wx - 0.9, wy + 1.75, 0.48, 0.23); D.ell(g, wx - 0.52, wy + 1.9, 0.36, 0.23); });
  }
  g.fillStyle = ink(night ? '#6f9a78' : '#b9dca0', 'print'); many(g, () => { D.rect(g, wx - ww / 2, wy, ww, 0.5); D.ell(g, wx - 0.75, wy + 0.45, 0.95, 0.5); D.ell(g, wx + 0.9, wy + 0.4, 0.8, 0.42); });
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { D.rect(g, wx - 0.06, wy, 0.12, wh); D.rect(g, wx - ww / 2, wy + wh / 2 - 0.06, ww, 0.12); });
}, 5.6, 6.3, '窗', R);

/** 咕咕鐘（點了：小鳥跑出來叫）。掛在牆上，底在 y = y0。 */
export const cuckoo = ({ out = false, y0 = 5.4 } = {}) => piece((g, ink) => {
  g.fillStyle = ink('#e0634a'); D.poly(g, [[-1.0, y0 + 1.25], [1.0, y0 + 1.25], [0, y0 + 2.1]]);                        // 屋頂
  g.fillStyle = ink('#e9b077'); D.rect(g, -0.78, y0, 1.56, 1.4, 0.16);
  g.fillStyle = ink(WHITE, 'print'); D.ell(g, 0, y0 + 0.62, 0.5, 0.5);
  g.fillStyle = ink(INK, 'print'); many(g, () => { D.rect(g, -0.035, y0 + 0.62, 0.07, 0.32); D.rect(g, 0, y0 + 0.585, 0.26, 0.07); });
  g.fillStyle = ink('#c98d52', 'print'); D.rect(g, -0.2, y0 + 1.3, 0.4, 0.36, 0.08);                                    // 小門
  if (out) {
    g.fillStyle = ink('#ffd76a'); many(g, () => { D.ell(g, 0.62, y0 + 1.62, 0.36, 0.3); D.rect(g, 0.05, y0 + 1.42, 0.5, 0.14); });   // 小鳥伸出來
    g.fillStyle = ink('#ff9a4a'); D.poly(g, [[0.9, y0 + 1.72], [1.25, y0 + 1.6], [0.9, y0 + 1.5]]);
    g.fillStyle = ink(INK, 'print'); D.ell(g, 0.7, y0 + 1.7, 0.05, 0.05);
  }
}, 2.8, 5.5 + 2.4, '咕咕鐘', R);

/** 畫框（點了：換一張畫）。掛在牆上，底在 y = y0。 */
export const frame = ({ pic = 'heart', y0 = 5.45 } = {}) => piece((g, ink) => {
  const w = 2.1, h = 2.0, cx = 0, cy = y0 + h / 2;
  g.fillStyle = ink('#e9b077'); D.rect(g, -w / 2, y0, w, h, 0.16);
  g.fillStyle = ink(pic === 'heart' ? '#fff0d6' : pic === 'star' ? '#dff3ea' : '#e3f0fb', 'print'); D.rect(g, -w / 2 + 0.16, y0 + 0.16, w - 0.32, h - 0.32, 0.08);
  if (pic === 'heart') { g.fillStyle = ink('#ff8d8d', 'print'); heart(g, cx, cy, 0.36); }
  else if (pic === 'star') { g.fillStyle = ink('#ffd76a', 'print'); star(g, cx, cy, 0.5); }
  else { g.fillStyle = ink('#ff9d5c', 'print'); many(g, () => { D.ell(g, cx - 0.08, cy, 0.46, 0.28); D.poly(g, [[cx + 0.3, cy], [cx + 0.68, cy + 0.3], [cx + 0.68, cy - 0.3]]); }); }   // 魚
}, 2.4, 5.45 + 2.2, '畫框', R);

/** 盆栽（點了：花苞 ↔ 開花）。 */
export const flowerpot = ({ bloom = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink('#e9a37a'); D.poly(g, [[-0.5, 0], [0.5, 0], [0.7, 0.95], [-0.7, 0.95]]);
  g.fillStyle = ink('#f4c2a0'); D.rect(g, -0.78, 0.85, 1.56, 0.24, 0.08);
  g.fillStyle = ink('#6fae62'); many(g, () => { D.rect(g, -0.06, 1.0, 0.12, 1.05); D.ell(g, -0.4, 1.4, 0.4, 0.17, 0.5); D.ell(g, 0.4, 1.55, 0.4, 0.17, -0.5); });
  if (bloom) {
    g.fillStyle = ink('#ff9dbb'); many(g, () => { for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * Math.PI * 2 / 5; D.ell(g, Math.cos(a) * 0.36, 2.3 + Math.sin(a) * 0.36, 0.3, 0.3); } });
    g.fillStyle = ink('#ffe08a', 'print'); D.ell(g, 0, 2.3, 0.2, 0.2);
  } else { g.fillStyle = ink('#ff9dbb'); D.ell(g, 0, 2.2, 0.22, 0.3); }
}, 1.9, 3.0, '盆栽', R);

/** 球（點了：滾去給小熊）。 */
export const ball = () => piece((g, ink) => {
  g.fillStyle = ink('#7fb8ee'); D.ell(g, 0, 0.92, 0.92, 0.92);
  g.fillStyle = ink(WHITE, 'print'); D.rect(g, -0.88, 0.78, 1.76, 0.26, 0.08);
  g.fillStyle = ink('#ffd76a', 'print'); star(g, 0, 1.38, 0.24);
}, 2.1, 2.1, '球', R);

/** 單人沙發（佈景，放在最右邊：只有寬螢幕看得到）。 */
export const armchair = () => piece((g, ink) => {
  g.fillStyle = ink('#d9a066'); many(g, () => { D.rect(g, -1.0, 0, 0.26, 0.36, 0.08); D.rect(g, 0.74, 0, 0.26, 0.36, 0.08); });
  g.fillStyle = ink('#ffcf8a'); D.rect(g, -1.05, 0.8, 2.1, 1.9, 0.55);
  g.fillStyle = ink('#ffdca6'); D.rect(g, -1.2, 0.28, 2.4, 1.05, 0.36);
  g.fillStyle = ink('#ffc47a'); many(g, () => { D.rect(g, -1.4, 0.28, 0.62, 1.6, 0.3); D.rect(g, 0.78, 0.28, 0.62, 1.6, 0.3); });
  g.fillStyle = ink('#8fd0b4'); D.rect(g, -0.42, 1.15, 0.84, 0.76, 0.26);
}, 3.1, 2.9, '單人沙發', R);

/** 書櫃（卡片）：三層，書背五顏六色，最上面放一張立著的卡片。 */
export const bookshelf = () => piece((g, ink) => {
  const w = 2.7, h = 3.5, step = 1.05;
  g.fillStyle = ink('#d99a5b'); D.rect(g, -w / 2, 0, w, h, 0.2);
  g.fillStyle = ink(CREAM); many(g, () => { for (let r = 0; r < 3; r++) D.rect(g, -w / 2 + 0.2, 0.25 + r * step, w - 0.4, 0.88, 0.1); });
  const cols = ['#ff9d8a', '#ffd76a', '#8fd0b4', '#8cc6e8', '#c3a6e6', '#ffb86b'];
  for (let r = 0; r < 3; r++) {
    let px = -w / 2 + 0.3, i = r * 2;
    while (px < w / 2 - 0.55) {
      const bw = 0.24 + ((i * 7) % 3) * 0.06, bh = 0.58 + ((i * 5) % 4) * 0.06;
      g.fillStyle = ink(cols[i % cols.length], 'print'); D.rect(g, px, 0.25 + r * step, bw, bh, 0.05);
      px += bw + 0.05; i++;
    }
  }
  // 櫃子頂上一張卡片（有一顆蘋果）＝這裡是看卡片的地方
  g.fillStyle = ink(WHITE); D.rect(g, -0.6, h - 0.04, 1.2, 1.2, 0.16);
  g.fillStyle = ink('#ff7d6e', 'print'); D.ell(g, 0, h + 0.52, 0.34, 0.32);
  g.fillStyle = ink('#6fae62', 'print'); D.ell(g, 0.14, h + 0.9, 0.16, 0.08, 0.6);
}, 3.1, 5.0, '書櫃', R);

/** 衣櫃（換裝）：兩扇門，一扇開著看得到掛的衣服，頂上一頂帽子。 */
export const wardrobe = () => piece((g, ink) => {
  const w = 2.5, h = 4.7;
  g.fillStyle = ink('#5fa9a4'); many(g, () => { D.rect(g, -w / 2 + 0.15, 0, 0.4, 0.4, 0.1); D.rect(g, w / 2 - 0.55, 0, 0.4, 0.4, 0.1); });
  g.fillStyle = ink('#7cc4c0'); D.rect(g, -w / 2, 0.25, w, h - 0.25, 0.26);
  g.fillStyle = ink('#3f7f7b', 'print'); D.rect(g, -w / 2 + 0.22, 0.6, w / 2 - 0.3, h - 1.05, 0.12);                   // 開著的那一半：裡面是暗的
  g.fillStyle = ink('#ffd76a', 'print'); D.rect(g, -w / 2 + 0.36, 1.5, 0.3, 2.2, 0.1);                                 // 掛著的衣服
  g.fillStyle = ink('#ff9d8a', 'print'); D.rect(g, -w / 2 + 0.72, 1.8, 0.3, 1.9, 0.1);
  g.fillStyle = ink('#9be0dc'); D.rect(g, 0.08, 0.6, w / 2 - 0.3, h - 1.05, 0.12);                                     // 關著的那一扇
  g.fillStyle = ink(WHITE, 'print'); D.ell(g, 0.3, 2.6, 0.1, 0.1);
  g.fillStyle = ink('#e0634a'); many(g, () => { D.ell(g, 0.1, h + 0.02, 0.95, 0.16); D.rect(g, -0.48, h - 0.02, 1.16, 0.62, 0.3); });  // 頂上的帽子
  g.fillStyle = ink('#ffd76a', 'print'); D.rect(g, -0.48, h + 0.1, 1.16, 0.14);
}, 3.0, 5.6, '衣櫃', R);

/** 沙發（佈景）：小熊站在它前面。 */
export const sofa = () => piece((g, ink) => {
  g.fillStyle = ink('#d9a066'); many(g, () => { D.rect(g, -1.75, 0, 0.3, 0.4, 0.08); D.rect(g, 1.45, 0, 0.3, 0.4, 0.08); });
  g.fillStyle = ink('#ffcf8a'); D.rect(g, -1.9, 0.9, 3.8, 1.9, 0.6);                                                   // 椅背
  g.fillStyle = ink('#ffdca6'); D.rect(g, -2.1, 0.3, 4.2, 1.15, 0.4);                                                  // 坐墊
  g.fillStyle = ink('#ffc47a'); many(g, () => { D.rect(g, -2.3, 0.3, 0.75, 1.75, 0.36); D.rect(g, 1.55, 0.3, 0.75, 1.75, 0.36); });  // 扶手
  g.fillStyle = ink('#ff9d8a'); D.rect(g, -1.35, 1.25, 0.95, 0.85, 0.3);                                               // 抱枕
  g.fillStyle = ink('#8fd0b4'); D.rect(g, 0.55, 1.25, 0.95, 0.85, 0.3);
}, 4.9, 3.0, '沙發', R);

/** 立燈（佈景；之後可以做成點了開關）。 */
export const lamp = () => piece((g, ink) => {
  g.fillStyle = ink('#c9a77c'); many(g, () => { D.rect(g, -0.5, 0, 1.0, 0.18, 0.08); D.rect(g, -0.07, 0.1, 0.14, 3.5); });
  g.fillStyle = ink('#ffe9a8'); D.poly(g, [[-0.7, 3.5], [0.7, 3.5], [0.42, 4.6], [-0.42, 4.6]]);
}, 1.6, 4.8, '立燈', R);

/** 門（出去／其他玩法）：開著的，門板往裡面推開一半，右邊看得到外面的天空、太陽和草地。 */
export const door = () => piece((g, ink) => {
  const w = 2.5, h = 4.9, L = -w / 2, Rr = w / 2, open = 0.95;
  g.fillStyle = ink(WHITE); D.rect(g, L - 0.2, 0, w + 0.4, h + 0.2, 0.3);
  g.fillStyle = ink('#bfe6f5', 'print'); D.rect(g, L, 0, w, h, 0.16);                                                   // 外面：天空
  g.fillStyle = ink('#ffe08a', 'print'); D.ell(g, Rr - 0.45, 3.9, 0.26, 0.26);
  g.fillStyle = ink('#b9dca0', 'print'); many(g, () => { D.rect(g, L, 0, w, 1.3); D.ell(g, Rr - 0.5, 1.3, 0.9, 0.5); });  // 草地
  g.fillStyle = ink('#f6e6c8', 'print'); D.poly(g, [[Rr - 0.95, 0], [Rr - 0.1, 0], [Rr - 0.35, 1.25], [Rr - 0.62, 1.25]]); // 小路
  g.fillStyle = ink('#8ccf9a', 'print'); D.poly(g, [[L, 0], [Rr - open, 0.14], [Rr - open, h - 0.14], [L, h]]);          // 門板
  g.fillStyle = ink('#6fb37e', 'print'); many(g, () => { D.poly(g, [[L + 0.2, 0.4], [Rr - open - 0.2, 0.5], [Rr - open - 0.2, 1.9], [L + 0.2, 1.9]]); D.poly(g, [[L + 0.2, 2.3], [Rr - open - 0.2, 2.3], [Rr - open - 0.2, h - 0.5], [L + 0.2, h - 0.4]]); });
  g.fillStyle = ink('#ffd76a', 'print'); D.ell(g, Rr - open - 0.3, 2.1, 0.15, 0.15);                                    // 門把
}, 3.1, 5.3, '門', R);

/** 畫架（畫畫）：一塊板子兩隻腳，紙上幾筆顏色，下面一排顏料。腳往外張、底下不圍起來，才不會出現白洞。 */
export const easel = (sc = 1) => piece((g, ink) => {
  g.scale(sc, sc);
  g.fillStyle = ink('#d99a5b'); many(g, () => { D.poly(g, [[-1.05, 0], [-0.78, 0], [-0.42, 1.5], [-0.7, 1.5]]); D.poly(g, [[1.05, 0], [0.78, 0], [0.42, 1.5], [0.7, 1.5]]); });
  g.fillStyle = ink('#d99a5b'); D.rect(g, -1.25, 1.25, 2.5, 0.3, 0.1);                                                  // 放顏料的橫板
  g.fillStyle = ink('#e9b077'); D.rect(g, -1.1, 1.45, 2.2, 2.75, 0.14);
  g.fillStyle = ink(WHITE); D.rect(g, -0.92, 1.68, 1.84, 2.34, 0.08);
  g.fillStyle = ink('#ffd76a', 'print'); D.ell(g, 0.38, 3.35, 0.36, 0.36);                                              // 紙上的太陽
  g.fillStyle = ink('#8fd0b4', 'print'); D.ell(g, -0.1, 2.05, 0.78, 0.34);
  g.fillStyle = ink('#ff9d8a', 'print'); many(g, () => { D.ell(g, -0.5, 2.85, 0.2, 0.2); D.ell(g, -0.24, 3.0, 0.2, 0.2); D.ell(g, -0.5, 3.15, 0.2, 0.2); D.ell(g, -0.76, 3.0, 0.2, 0.2); });
  ['#ff7d6e', '#ffd76a', '#6fc3a6', '#6fb5dc'].forEach((col, i) => { g.fillStyle = ink(col, 'print'); D.ell(g, -0.84 + i * 0.56, 1.42, 0.17, 0.11); });
}, 2.8 * sc, 4.4 * sc, '畫架', R);

/** 玩具箱（摸一摸）：打開的箱子，鴨子、球、積木探出來。 */
export const toybox = () => piece((g, ink) => {
  g.fillStyle = ink('#f08f95'); D.rect(g, -1.5, 1.55, 3.0, 0.95, 0.3);                                                  // 掀開的蓋子（在後面）
  g.fillStyle = ink('#ffd76a'); many(g, () => { D.ell(g, -0.7, 1.95, 0.5, 0.46); D.ell(g, -0.42, 2.42, 0.34, 0.32); }); // 鴨子
  g.fillStyle = ink('#ff9a4a', 'print'); D.ell(g, -0.08, 2.38, 0.17, 0.09);
  g.fillStyle = ink(INK, 'print'); D.ell(g, -0.36, 2.5, 0.05, 0.05);
  g.fillStyle = ink('#8cc6e8'); D.ell(g, 0.62, 1.95, 0.52, 0.52);                                                       // 球
  g.fillStyle = ink(WHITE, 'print'); D.rect(g, 0.12, 1.88, 1.0, 0.14);
  g.fillStyle = ink('#8fd0b4'); D.rect(g, -0.2, 1.5, 0.6, 0.62, 0.08);                                                  // 積木
  g.fillStyle = ink('#f2a3a8'); D.rect(g, -1.5, 0, 3.0, 1.7, 0.26);                                                     // 箱子
  g.fillStyle = ink('#f7bcc0', 'print'); D.rect(g, -1.5, 1.28, 3.0, 0.16);
  g.fillStyle = ink(WHITE, 'print'); star(g, 0, 0.72, 0.38);
}, 3.3, 2.8, '玩具箱', R);

/** 鐵琴（兒歌）：梯形的底座、七根彩色的琴鍵、兩支琴槌。 */
export const xylophone = () => piece((g, ink) => {
  g.fillStyle = ink('#d99a5b'); D.poly(g, [[-1.75, 0], [1.75, 0], [1.45, 0.62], [-1.45, 0.62]]);
  g.fillStyle = ink('#e9b077'); D.poly(g, [[-1.7, 0.5], [1.7, 0.5], [1.5, 1.62], [-1.7, 2.02]]);                         // 斜的面板
  const cols = ['#ff7d6e', '#ffab5c', '#ffd76a', '#8fd0b4', '#6fc3d8', '#7fa6e6', '#b79ad6'];
  cols.forEach((col, i) => { const px = -1.48 + i * 0.44, top = 1.86 - i * 0.055; g.fillStyle = ink(col, 'print'); D.rect(g, px, 0.66, 0.34, top - 0.66, 0.08); });
  g.fillStyle = ink('#c98d52'); many(g, () => { D.poly(g, [[0.5, 1.6], [0.6, 1.52], [1.42, 2.5], [1.32, 2.58]]); });      // 琴槌的柄
  g.fillStyle = ink('#ff9d8a'); D.ell(g, 1.42, 2.6, 0.2, 0.2);
}, 3.8, 3.0, '鐵琴', R);
