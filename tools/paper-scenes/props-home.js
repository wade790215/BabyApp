// 小熊的家（首頁的場景，2026-12-14 草圖）：客廳的牆和家具。每一樣可以點的家具是一個玩法的入口：
// 書櫃＝卡片、畫架＝畫畫、衣櫃＝換裝、玩具箱＝摸一摸、鐵琴＝兒歌、門＝出去（其他玩法）。
// 畫的規則跟 props.js 開頭寫的一樣：外形只描最外面一圈（被圍住的洞會被填成白紙）、每一塊要碰到、同色不重疊的用 many()。
import { C, D, J, many, piece, withDoll } from './props.js';

const R = 90;
const CREAM = '#fbf0d6', WHITE = '#fffaf0', INK = '#3a2412';

export const HOME = {
  wall: '#fdeed8', band: '#f8dcc0', trim: WHITE, skirt: '#e9b98f',
  floor: '#f6e6c8', line: '#ead3a8', rug: '#cdeedd', rugRim: '#a6dcc2',
};
// 家裡每一間的顏色（shots.js 那個地點的 palette；沒寫就是客廳）。地板都是同一種木地板，換的是牆和地毯——
// 一眼看得出換了一間，又還是同一個家。牆的顏色要跟 web/src/modules/age2-4/homerooms.js 那一間的 tint 一樣（換房間時幕蓋的顏色）。
export const PALETTES = {
  living: HOME,
  playroom: { ...HOME, wall: '#e3f3ea', band: '#c9e8d6', skirt: '#8fc7ad', rug: '#fff0b8', rugRim: '#ffd97a' },   // 遊戲間：淡薄荷的牆、淡黃的圓地毯
  library: { ...HOME, wall: '#fbefe0', band: '#f3dcc4', skirt: '#dba878', rug: '#cfe6f6', rugRim: '#a9d2ee' },    // 書房（大書櫃）：淡藍的地毯
  bedroom: { ...HOME, wall: '#efe7f7', band: '#e0d3f0', skirt: '#b9a3d9', rug: '#ffe3ec', rugRim: '#ffc4d6' },    // 臥室（2026-12-23）：淡薰衣草的牆、淡粉紅的圓地毯
};
export const WALL_H = 8.6;

const star = (g, cx, cy, r) => D.poly(g, Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; }));
const heart = (g, cx, cy, r) => many(g, () => { D.ell(g, cx - r * 0.5, cy + r * 0.25, r * 0.55, r * 0.55); D.ell(g, cx + r * 0.5, cy + r * 0.25, r * 0.55, r * 0.55); D.poly(g, [[cx - r * 1.02, cy + 0.05 * r], [cx + r * 1.02, cy + 0.05 * r], [cx, cy - r]]); });

/** 客廳的牆：只有腰板和踢腳板。窗、時鐘、畫框都是另外一片（可以點的），不畫在牆上。 */
export const wall = (palette = 'living') => piece((g, ink) => {
  const k = PALETTES[palette] || HOME, W = 26, bandH = 1.5;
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
export const CUCKOO_IN = 0.62;                                                                                       // 小鳥從小門伸出來多遠
/** 底在 y = y0。out：畫出小鳥，bird 是牠伸出來幾成（0＝還在門口，1＝整個出來）。 */
export const drawCuckoo = (g, ink, { out = false, bird = 1, y0 = 0.05 } = {}) => {
  J('house', () => {
    g.fillStyle = ink('#e0634a'); D.poly(g, [[-1.0, y0 + 1.25], [1.0, y0 + 1.25], [0, y0 + 2.1]]);                      // 屋頂
    g.fillStyle = ink('#e9b077'); D.rect(g, -0.78, y0, 1.56, 1.4, 0.16);
    g.fillStyle = ink(WHITE, 'print'); D.ell(g, 0, y0 + 0.62, 0.5, 0.5);
    g.fillStyle = ink(INK, 'print'); many(g, () => { D.rect(g, -0.035, y0 + 0.62, 0.07, 0.32); D.rect(g, 0, y0 + 0.585, 0.26, 0.07); });
    g.fillStyle = ink('#c98d52', 'print'); D.rect(g, -0.2, y0 + 1.3, 0.4, 0.36, 0.08);                                  // 小門
  });
  if (!out) return;
  const dx = (bird - 1) * CUCKOO_IN;
  J('arm', () => { g.fillStyle = ink('#ffd76a'); D.rect(g, 0.05 + dx, y0 + 1.42, 0.5, 0.14); });                        // 小鳥伸出來
  J('bird', () => {
    g.fillStyle = ink('#ffd76a'); D.ell(g, 0.62 + dx, y0 + 1.62, 0.36, 0.3);
    g.fillStyle = ink('#ff9a4a'); D.poly(g, [[0.9 + dx, y0 + 1.72], [1.25 + dx, y0 + 1.6], [0.9 + dx, y0 + 1.5]]);
    g.fillStyle = ink(INK, 'print'); D.ell(g, 0.7 + dx, y0 + 1.7, 0.05, 0.05);
  });
};
export const cuckoo = ({ out = false, y0 = 5.4 } = {}) => withDoll(piece((g, ink) => drawCuckoo(g, ink, { out, y0 }), 2.8, 5.5 + 2.4, '咕咕鐘', R),
  { id: 'cuckoo', s: 1, up: y0 - 0.05, ...(out ? { pose: 'out' } : {}) });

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

/** 門（出門，通到街上）：開著的，門板往裡面推開一半，右邊看得到外面的天空、太陽、草地和人行道——顏色跟街上那張是同一組（outdoor.js 的 FLAT、world-street.js 的 PAVE）。 */
export const door = () => piece((g, ink) => {
  const w = 2.5, h = 4.9, L = -w / 2, Rr = w / 2, open = 0.95;
  g.fillStyle = ink(WHITE); D.rect(g, L - 0.2, 0, w + 0.4, h + 0.2, 0.3);
  g.fillStyle = ink('#cdeafa', 'print'); D.rect(g, L, 0, w, h, 0.16);                                                   // 外面：天空
  g.fillStyle = ink('#ffe08a', 'print'); D.ell(g, Rr - 0.45, 3.9, 0.26, 0.26);
  g.fillStyle = ink('#bfe3b0', 'print'); D.ell(g, Rr - 0.5, 1.3, 1.3, 0.75);                                           // 遠遠的小山
  g.fillStyle = ink('#d5ecc0', 'print'); D.rect(g, L, 0, w, 1.3);                                                       // 草地
  g.fillStyle = ink('#f8eedb', 'print'); D.poly(g, [[Rr - 0.95, 0], [Rr - 0.1, 0], [Rr - 0.35, 1.25], [Rr - 0.62, 1.25]]); // 小路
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

// ---- 遊戲間（2026-12-14 第二階段）：八樣東西各是一個玩法的入口 --------------------------------------------------------
// 每一樣都盡量畫成「那個玩法裡看得到的東西」：放大鏡＝找一找、算盤＝數數、兩張一樣的卡＝配對、拼圖板＝拼圖、
// 兩個籃子＝分類、盤子和對話泡泡＝聽小熊說、餐櫃上的水果＝餵小熊、看得到浴缸的門口＝洗澡。

const BATH = { wall: '#fff6dc', band: '#bfe6f2', floor: '#e6f3f6', water: '#bfe6f2', duck: '#ffd24a' };   // 跟 props-care.js 的 ROOMS.bath 同一組

/** 浴室的門口（洗澡）：白色的門框，門往裡推開，看得到浴缸、泡泡和一隻小鴨。掛在牆上（float）。 */
export const bathDoor = () => piece((g, ink) => {
  const w = 2.6, h = 4.9, L = -w / 2, Rr = w / 2;
  g.fillStyle = ink(WHITE); D.rect(g, L - 0.2, 0, w + 0.4, h + 0.2, 0.3);
  g.fillStyle = ink(BATH.wall, 'print'); D.rect(g, L, 0, w, h, 0.16);                                                   // 裡面：浴室的牆
  g.fillStyle = ink(BATH.band, 'print'); D.rect(g, L, 0, w, 2.3);                                                        // 下半截的磁磚
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { for (let i = 1; i < 4; i++) D.rect(g, L + i * w / 4 - 0.03, 0.7, 0.06, 1.6); D.rect(g, L, 1.45, w, 0.06); });
  g.fillStyle = ink(BATH.floor, 'print'); D.rect(g, L, 0, w, 0.7);
  g.fillStyle = ink('#9fd4e6', 'print'); D.rect(g, -0.06, 3.2, 0.12, 0.9);                                               // 蓮蓬頭
  g.fillStyle = ink('#9fd4e6', 'print'); D.ell(g, 0, 3.2, 0.36, 0.16);
  g.fillStyle = ink(WHITE, 'print'); D.rect(g, L + 0.3, 0.3, w - 0.2, 1.15, 0.5);                                        // 浴缸
  g.fillStyle = ink('#cfe9f2', 'print'); D.rect(g, L + 0.55, 0.5, w - 0.7, 0.16, 0.08);
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { for (const [bx, r] of [[-0.75, 0.3], [-0.3, 0.4], [0.2, 0.3], [0.62, 0.36]]) D.ell(g, bx, 1.45 + r * 0.4, r, r); });   // 泡泡
  g.fillStyle = ink(BATH.duck, 'print'); many(g, () => { D.ell(g, 0.78, 1.72, 0.3, 0.2); D.ell(g, 0.95, 1.97, 0.18, 0.18); });   // 小鴨
  g.fillStyle = ink('#ff9d4a', 'print'); D.poly(g, [[1.1, 2.02], [1.28, 1.95], [1.1, 1.88]]);
  g.fillStyle = ink('#8fcbe0', 'print'); D.poly(g, [[L, 0], [L + 0.62, 0.16], [L + 0.62, h - 0.16], [L, h]]);            // 推開的門板（只看得到窄窄一條）
  g.fillStyle = ink(WHITE, 'print'); D.ell(g, L + 0.42, 2.3, 0.1, 0.1);
}, 3.2, 5.3, '浴室的門口', R);

/** 牆上的一串三角旗（佈景，掛在牆上）：從 x = -w/2 垂到 w/2，中間低一點。 */
export const bunting = (w = 7, y0 = 6.6) => piece((g, ink) => {
  const cols = ['#ff9d8a', '#ffd76a', '#8fd0b4', '#8cc6e8', '#c3a6e6', '#ffb86b'], n = 9;
  const at = (t) => [(-0.5 + t) * w, y0 + 0.9 * (2 * t - 1) ** 2];
  g.fillStyle = ink('#e9b98f'); D.poly(g, [...Array.from({ length: 25 }, (_, i) => at(i / 24)), ...Array.from({ length: 25 }, (_, i) => { const [px, py] = at(1 - i / 24); return [px, py + 0.09]; })]);
  for (let i = 0; i < n; i++) {
    const [px, py] = at((i + 0.5) / n);
    g.fillStyle = ink(cols[i % cols.length]); D.poly(g, [[px - 0.3, py + 0.06], [px + 0.3, py + 0.06], [px, py - 0.62]]);
  }
}, w + 0.4, y0 + 1.2, '三角旗', R);

/** 大算盤（數數）：立在地上的木框，四根桿子，每根幾顆彩色的珠子。中間有一塊奶油色的底板（不然框裡會變成白洞）。 */
export const abacus = () => piece((g, ink) => {
  const w = 2.5, h = 3.3;
  g.fillStyle = ink('#c98d52'); many(g, () => { D.rect(g, -w / 2 - 0.25, 0, 0.75, 0.3, 0.12); D.rect(g, w / 2 - 0.5, 0, 0.75, 0.3, 0.12); });   // 兩隻腳
  g.fillStyle = ink('#d99a5b'); D.rect(g, -w / 2, 0.15, w, h - 0.15, 0.24);
  g.fillStyle = ink(CREAM, 'print'); D.rect(g, -w / 2 + 0.26, 0.5, w - 0.52, h - 0.98, 0.12);
  const rows = [['#ff7d6e', 4, 0], ['#ffd76a', 3, 1], ['#8fd0b4', 5, 0], ['#8cc6e8', 2, 1]];
  rows.forEach(([col, n, right], r) => {
    const y = 0.86 + r * 0.6, x0 = -w / 2 + 0.26, x1 = w / 2 - 0.26;
    g.fillStyle = ink('#c9a77c', 'print'); D.rect(g, x0, y - 0.04, x1 - x0, 0.08);
    g.fillStyle = ink(col, 'print'); many(g, () => { for (let i = 0; i < n; i++) D.ell(g, right ? x1 - 0.26 - i * 0.37 : x0 + 0.26 + i * 0.37, y, 0.2, 0.24); });
  });
}, 3.3, 3.5, '算盤', R);

/** 牆上的配對板（配對）：一塊軟木板，上面兩張一模一樣的卡（一顆蘋果），旁邊一張不一樣的（一顆星星）。掛在牆上，底在 y0。 */
export const matchBoard = ({ y0 = 2.5 } = {}) => piece((g, ink) => {
  const w = 3.3, h = 2.3;
  g.fillStyle = ink('#d99a5b'); D.rect(g, -w / 2, y0, w, h, 0.2);
  g.fillStyle = ink('#f3d6a4', 'print'); D.rect(g, -w / 2 + 0.16, y0 + 0.16, w - 0.32, h - 0.32, 0.1);
  const card = (cx, pic) => {
    g.fillStyle = ink(WHITE, 'print'); D.rect(g, cx - 0.44, y0 + 0.42, 0.88, 1.36, 0.12);
    g.fillStyle = ink('#ff8d8d', 'print'); D.ell(g, cx, y0 + 1.88, 0.09, 0.09);                                           // 圖釘
    if (pic === 'apple') {
      g.fillStyle = ink('#ff7d6e', 'print'); D.ell(g, cx, y0 + 1.02, 0.29, 0.27);
      g.fillStyle = ink('#6fae62', 'print'); D.ell(g, cx + 0.1, y0 + 1.36, 0.13, 0.06, 0.6);
    } else { g.fillStyle = ink('#ffd76a', 'print'); star(g, cx, y0 + 1.08, 0.32); }
  };
  card(-1.0, 'apple'); card(0, 'apple'); card(1.0, 'star');
}, 3.6, y0 + 2.5, '配對板', R);

/** 餐櫃（餵小熊）：一個矮櫃，上面一大碗水果（蘋果、橘子、香蕉、葡萄），旁邊一罐蜂蜜。 */
export const sideboard = () => piece((g, ink) => {
  const w = 3.0, h = 2.2;
  g.fillStyle = ink('#e39a6a'); many(g, () => { D.rect(g, -w / 2 + 0.15, 0, 0.36, 0.36, 0.1); D.rect(g, w / 2 - 0.51, 0, 0.36, 0.36, 0.1); });
  g.fillStyle = ink('#f7b98f'); D.rect(g, -w / 2, 0.22, w, h - 0.22, 0.22);
  g.fillStyle = ink('#ffd2b0', 'print'); many(g, () => { D.rect(g, -w / 2 + 0.2, 0.46, w / 2 - 0.28, h - 0.92, 0.1); D.rect(g, 0.08, 0.46, w / 2 - 0.28, h - 0.92, 0.1); });   // 兩扇櫃門
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { D.ell(g, -0.2, 1.2, 0.09, 0.09); D.ell(g, 0.2, 1.2, 0.09, 0.09); });
  g.fillStyle = ink('#e39a6a'); D.rect(g, -w / 2 - 0.12, h - 0.06, w + 0.24, 0.24, 0.1);                                  // 檯面
  g.fillStyle = ink('#ffd76a'); D.ell(g, -0.2, h + 1.42, 0.82, 0.26, 0.3);                                                // 香蕉
  g.fillStyle = ink('#ff7d6e'); D.ell(g, -0.78, h + 0.86, 0.5, 0.48);                                                     // 蘋果
  g.fillStyle = ink('#ffab5c'); D.ell(g, 0.1, h + 0.84, 0.46, 0.46);                                                      // 橘子
  g.fillStyle = ink('#6fae62', 'print'); D.ell(g, -0.68, h + 1.36, 0.15, 0.07, 0.6);
  g.fillStyle = ink('#8cc6e8'); many(g, () => { D.rect(g, -1.35, h + 0.16, 2.3, 0.56, 0.28); D.rect(g, -0.7, h + 0.12, 1.0, 0.2, 0.08); });   // 碗
  g.fillStyle = ink(WHITE, 'print'); D.rect(g, -1.05, h + 0.4, 1.7, 0.09, 0.04);
  g.fillStyle = ink('#f2bf3d'); D.rect(g, 0.92, h + 0.14, 0.52, 0.66, 0.16);                                              // 蜂蜜罐
  g.fillStyle = ink(WHITE, 'print'); D.rect(g, 0.98, h + 0.32, 0.4, 0.24, 0.06);
  g.fillStyle = ink('#d99a5b'); D.rect(g, 0.88, h + 0.74, 0.6, 0.16, 0.06);
}, 3.5, 4.2, '餐櫃', R);

/** 大放大鏡（找一找）：立在一個小木座上，鏡子裡一隻放大的小鴨（找到了！）。 */
export const magnifier = () => piece((g, ink) => {
  g.fillStyle = ink('#d99a5b'); D.rect(g, -1.0, 0, 2.0, 0.42, 0.16);                                                      // 木座
  g.fillStyle = ink('#ff9d8a'); D.poly(g, [[0.12, 0.3], [0.44, 0.3], [0.08, 1.3], [-0.24, 1.3]]);                         // 握把
  g.fillStyle = ink('#5fa9a4'); D.ell(g, -0.3, 2.05, 1.05, 1.05);                                                         // 鏡框
  g.fillStyle = ink('#eaf7fb', 'print'); D.ell(g, -0.3, 2.05, 0.84, 0.84);
  g.fillStyle = ink('#ffd76a', 'print'); many(g, () => { D.ell(g, -0.42, 1.82, 0.42, 0.3); D.ell(g, -0.12, 2.24, 0.27, 0.27); });   // 小鴨
  g.fillStyle = ink('#ff9a4a', 'print'); D.poly(g, [[0.1, 2.3], [0.36, 2.21], [0.1, 2.13]]);
  g.fillStyle = ink(INK, 'print'); D.ell(g, -0.06, 2.3, 0.045, 0.045);
}, 2.8, 3.3, '放大鏡', R);

/** 拼圖（拼圖）：一塊立著的拼圖板，四片不同顏色，右上那一片還沒放上去、靠在旁邊。 */
export const jigsaw = () => piece((g, ink) => {
  const s = 1.05, x0 = -1.45, y0 = 0.3;
  g.fillStyle = ink('#d99a5b'); D.rect(g, x0 - 0.18, 0, 2 * s + 0.36, 2 * s + 0.48, 0.2);                                 // 底板
  g.fillStyle = ink(CREAM, 'print'); D.rect(g, x0, y0, 2 * s, 2 * s, 0.08);
  g.fillStyle = ink('#8cc6e8', 'print'); many(g, () => { D.rect(g, x0, y0 + s, s, s, 0.06); D.ell(g, x0 + s, y0 + s * 1.5, 0.2, 0.2); });                 // 左上（右邊一個凸）
  g.fillStyle = ink('#8fd0b4', 'print'); many(g, () => { D.rect(g, x0, y0, s, s, 0.06); D.ell(g, x0 + s * 0.5, y0 + s, 0.2, 0.2); });                    // 左下（上面一個凸）
  g.fillStyle = ink('#ffd76a', 'print'); many(g, () => { D.rect(g, x0 + s, y0, s, s, 0.06); D.ell(g, x0 + s, y0 + s * 0.5, 0.2, 0.2); });                 // 右下（左邊一個凸）
  g.fillStyle = ink('#ffe9c4', 'print'); D.ell(g, x0 + s * 1.5, y0 + s, 0.2, 0.2);                                         // 右下那片上緣的凹（露出底板）
  g.fillStyle = ink('#ff9d8a'); many(g, () => { D.rect(g, 0.72, 0, s, s, 0.08); D.ell(g, 0.72 + s * 0.5, s, 0.22, 0.22); });   // 還沒放的那一片，靠在板子旁邊（要碰到板子，不然會被當成另一片丟掉）
  g.fillStyle = ink(WHITE, 'print'); star(g, 0.72 + s * 0.5, s * 0.48, 0.24);
}, 3.7, 2.8, '拼圖', R);

/** 兩個籃子（分類）：一個裝蘋果、一個裝小鴨——紅的一邊、黃的一邊。 */
export const baskets = () => piece((g, ink) => {
  const one = (cx, body, rim) => {
    g.fillStyle = ink(body); D.poly(g, [[cx - 0.72, 0], [cx + 0.72, 0], [cx + 0.92, 1.15], [cx - 0.92, 1.15]]);
    g.fillStyle = ink(rim); D.rect(g, cx - 1.0, 1.05, 2.0, 0.26, 0.12);
    g.fillStyle = ink(rim, 'print'); many(g, () => { D.rect(g, cx - 0.8, 0.36, 1.6, 0.08); D.rect(g, cx - 0.86, 0.7, 1.72, 0.08); });
  };
  g.fillStyle = ink('#ff7d6e'); many(g, () => { D.ell(g, -1.28, 1.62, 0.42, 0.4); D.ell(g, -0.58, 1.56, 0.4, 0.38); });  // 蘋果（在籃子後面，只露上半）
  g.fillStyle = ink('#6fae62', 'print'); many(g, () => { D.ell(g, -1.18, 2.06, 0.13, 0.06, 0.6); D.ell(g, -0.48, 1.98, 0.13, 0.06, 0.6); });
  g.fillStyle = ink('#ffd76a'); many(g, () => { D.ell(g, 0.7, 1.5, 0.46, 0.36); D.ell(g, 1.16, 1.92, 0.3, 0.3); });      // 小鴨
  g.fillStyle = ink('#ff9a4a'); D.poly(g, [[1.4, 1.99], [1.7, 1.89], [1.4, 1.8]]);
  g.fillStyle = ink(INK, 'print'); D.ell(g, 1.22, 1.99, 0.05, 0.05);
  one(-0.94, '#e9b077', '#d99a5b');                                                                                      // 兩個籃子的邊要碰到（一張卡只能是連在一起的一片）
  one(0.94, '#f3c48f', '#d99a5b');
  g.fillStyle = ink('#ff7d6e', 'print'); D.ell(g, -0.94, 0.56, 0.2, 0.2);                                                  // 籃子上的圓章：紅、黃
  g.fillStyle = ink('#ffd76a', 'print'); D.ell(g, 0.94, 0.56, 0.2, 0.2);
}, 4.1, 2.5, '兩個籃子', R);

/** 小矮桌（聽小熊說）：桌上一個盤子，上面插著一個對話泡泡的牌子，泡泡裡是一顆蘋果和一根香蕉——小熊說要什麼。 */
export const listenTable = () => piece((g, ink) => {
  g.fillStyle = ink('#c98d52'); many(g, () => { D.rect(g, -1.05, 0, 0.26, 0.8, 0.08); D.rect(g, 0.79, 0, 0.26, 0.8, 0.08); });
  g.fillStyle = ink('#e6c08a'); D.rect(g, -1.3, 0.7, 2.6, 0.28, 0.12);
  g.fillStyle = ink('#8cc6e8'); D.rect(g, -1.0, 0.94, 1.5, 0.22, 0.1);                                                    // 盤子
  g.fillStyle = ink(WHITE, 'print'); D.rect(g, -0.8, 1.02, 1.1, 0.06, 0.03);
  g.fillStyle = ink('#c9a77c'); D.rect(g, 0.72, 0.9, 0.12, 0.95);                                                         // 牌子的桿
  g.fillStyle = ink('#7fb8ee'); many(g, () => { D.rect(g, -0.75, 1.7, 2.0, 1.4, 0.42); D.poly(g, [[0.5, 1.78], [0.98, 1.78], [0.9, 1.4]]); });   // 泡泡（藍邊）
  g.fillStyle = ink(WHITE, 'print'); D.rect(g, -0.6, 1.85, 1.7, 1.1, 0.3);
  g.fillStyle = ink('#ff7d6e', 'print'); D.ell(g, -0.16, 2.36, 0.3, 0.28);                                                 // 蘋果
  g.fillStyle = ink('#6fae62', 'print'); D.ell(g, -0.06, 2.7, 0.12, 0.06, 0.6);
  g.fillStyle = ink('#ffd76a', 'print'); D.ell(g, 0.62, 2.4, 0.36, 0.14, 0.5);                                             // 香蕉
}, 2.9, 3.3, '小矮桌', R);

// ---- 疊積木（2026-12-15）：遊戲間的入口是一小堆積木；進去之後的那一角有一塊矮矮的木台，積木是 App 疊上去的 ------------
// 顏色和上面印的圖案跟 web/src/modules/age2-4/screens/blocks.js 的 BLOCKS 同一套，兩邊才認得出是同一種積木。
export const BLOCK_COLORS = { coral: '#f47c6b', sun: '#f5c445', sky: '#5fb3e6', grape: '#a98be8', orange: '#f6a24e' };
/** 一小堆積木（疊積木的入口）：下面兩塊、上面一塊。三塊要真的疊到（各重疊一點），不然只會留下最大的那一塊。 */
export const blockPile = (s = 1) => piece((g, ink) => {
  g.scale(s, s);
  const b = 1.12, k = BLOCK_COLORS;
  g.fillStyle = ink(k.sky); D.rect(g, -b + 0.04, 0, b, b, 0.2);
  g.fillStyle = ink(k.coral); D.rect(g, -0.04, 0, b, b, 0.2);
  g.fillStyle = ink(k.sun); D.rect(g, -b / 2, b - 0.06, b, b, 0.2);
  g.fillStyle = ink(CREAM, 'print'); D.poly(g, [[-b / 2 + 0.04 - 0.3, b * 0.3], [-b / 2 + 0.04 + 0.3, b * 0.3], [-b / 2 + 0.04, b * 0.76]]);   // 三角形
  g.fillStyle = ink(CREAM, 'print'); D.ell(g, b / 2 - 0.04, b * 0.5, 0.27, 0.27);
  g.fillStyle = ink(CREAM, 'print'); star(g, 0, b * 1.48, 0.33);
}, 2.6 * s, 2.5 * s, '積木堆', R);

/** 疊積木那一角的矮木台（畫進背景的，shots.js 的 marks）：積木站在它的上緣。寬 w。 */
const BOARD_H = 0.36;
export const playBoardCells = [[0, 0, 1, 1]];
export const playBoard = (w = 6.7) => piece((g, ink) => {
  g.fillStyle = ink('#c98d52'); many(g, () => { for (const fx of [-1, -0.34, 0.34, 1]) D.rect(g, fx * (w / 2 - 0.36) - 0.2, 0, 0.4, 0.24, 0.07); });   // 幾隻矮腳
  g.fillStyle = ink('#e6c08a'); D.rect(g, -w / 2, 0.14, w, BOARD_H - 0.14, 0.1);
}, w + 0.2, BOARD_H + 0.2, '積木台', R);

// ---- 書房（2026-12-14 第二階段）：選主題的那一頁是一整面大書櫃 --------------------------------------------------------
// 書櫃是畫進背景的（shots.js 的 marks），三層架子裡面空著：書是 App 照卡片組排上去的（modules/age2-4/screens/deckpick.js），
// 每一層空著的那一塊（bigShelfCells）工具會算成位置表的 slots。木頭和裡面的奶油色跟客廳那個書櫃一樣。
const BIG = { w: 8.0, h: 8.3, side: 0.32, base: 0.55, top: 0.38, div: 0.3 };
const bigRows = () => {                                                                                                  // 上、中、下三層：[左, 下, 右, 上]
  const inner = (BIG.h - BIG.base - BIG.top - 2 * BIG.div) / 3;
  return [2, 1, 0].map((i) => { const y0 = BIG.base + i * (inner + BIG.div); return [-BIG.w / 2 + BIG.side, y0, BIG.w / 2 - BIG.side, y0 + inner]; });
};
export const bigShelfCells = bigRows().map(([x0, y0, x1, y1]) => [(x0 + BIG.w / 2) / BIG.w, y0 / BIG.h, (x1 + BIG.w / 2) / BIG.w, y1 / BIG.h]);
export const bigShelf = () => piece((g, ink) => {
  const hw = BIG.w / 2;
  g.fillStyle = ink('#c98d52'); many(g, () => { D.rect(g, -hw + 0.3, 0, 0.6, 0.4, 0.12); D.rect(g, hw - 0.9, 0, 0.6, 0.4, 0.12); });   // 腳
  g.fillStyle = ink('#d99a5b'); D.rect(g, -hw, 0.2, BIG.w, BIG.h - 0.2, 0.3);
  g.fillStyle = ink(CREAM); many(g, () => { for (const [x0, y0, x1, y1] of bigRows()) D.rect(g, x0, y0, x1 - x0, y1 - y0, 0.16); });
  g.fillStyle = ink('#f1dfb9', 'print'); many(g, () => { for (const [x0, , x1, y1] of bigRows()) D.rect(g, x0, y1 - 0.2, x1 - x0, 0.2, 0.08); });   // 每一層上緣一條淡淡的影子
}, BIG.w, BIG.h, '大書櫃', R);

// ---- 臥室（2026-12-23，3～4 歲的四個新玩法）：從客廳左下的箭頭走過來 ---------------------------------------------------
// 四樣入口：立著的鏡子＝心情、小書架上攤開的圖畫書＝排一排、小桌上蓋著的卡＝翻翻牌、牆上的串珠（紅黃紅黃、最後一顆空著）＝接接看。
// 另外兩樣點了只是好玩：夜燈（開／關）、小兔娃娃。床是佈景。

/** 床（佈景）：從床尾看過去，靠牆的床頭板、枕頭、蓋著星星被子的床墊、矮矮的床尾板。 */
export const bed = () => piece((g, ink) => {
  g.fillStyle = ink('#c9a0d9'); D.rect(g, -1.9, 0.2, 3.8, 2.9, 0.7);                                                     // 床頭板（在後面）
  g.fillStyle = ink(WHITE); D.rect(g, -1.2, 1.7, 2.4, 0.75, 0.36);                                                       // 枕頭
  g.fillStyle = ink('#a97fbf'); many(g, () => { D.rect(g, -1.75, 0, 0.32, 0.5, 0.1); D.rect(g, 1.43, 0, 0.32, 0.5, 0.1); });   // 床腳
  g.fillStyle = ink('#8fc6ee'); D.rect(g, -1.8, 0.35, 3.6, 1.55, 0.36);                                                  // 被子
  g.fillStyle = ink('#ffe08a', 'print'); many(g, () => { star(g, -0.9, 1.25, 0.2); star(g, 0.15, 0.85, 0.17); star(g, 1.0, 1.35, 0.19); });
  g.fillStyle = ink(WHITE, 'print'); D.rect(g, -1.8, 1.62, 3.6, 0.2, 0.08);                                              // 被子翻過來的邊
  g.fillStyle = ink('#c9a0d9'); D.rect(g, -1.95, 0.25, 3.9, 0.42, 0.18);                                                 // 床尾板
}, 4.1, 3.2, '床', R);

/** 牆上的月亮圓牌（佈景，float）：一塊深藍的圓牌，上面印一彎月亮和兩顆星星。 */
export const moonPlaque = (y0 = 5.2) => piece((g, ink) => {
  g.fillStyle = ink('#6f7fc0'); D.ell(g, 0, y0 + 0.85, 0.85, 0.85);
  g.fillStyle = ink('#fff3b8', 'print'); D.ell(g, -0.12, y0 + 0.9, 0.46, 0.46);
  g.fillStyle = ink('#6f7fc0', 'print'); D.ell(g, 0.08, y0 + 1.02, 0.4, 0.4);
  g.fillStyle = ink('#ffe08a', 'print'); many(g, () => { star(g, 0.42, y0 + 0.5, 0.15); star(g, 0.5, y0 + 1.25, 0.1); });
}, 1.9, y0 + 1.8, '月亮圓牌', R);

/** 立著的鏡子（心情）：圓角的木框、淡藍的鏡面上一道亮光，鏡子裡一張笑臉——看鏡子裡的臉。 */
export const mirror = () => piece((g, ink) => {
  g.fillStyle = ink('#d99a5b'); many(g, () => { D.poly(g, [[-0.95, 0], [-0.62, 0], [-0.35, 0.9], [-0.6, 0.9]]); D.poly(g, [[0.95, 0], [0.62, 0], [0.35, 0.9], [0.6, 0.9]]); });   // 兩隻腳
  g.fillStyle = ink('#f2a3c0'); D.ell(g, 0, 2.65, 1.15, 1.85);                                                           // 粉紅的框
  g.fillStyle = ink('#e3f3fb', 'print'); D.ell(g, 0, 2.65, 0.92, 1.6);                                                    // 鏡面
  g.fillStyle = ink(WHITE, 'print'); D.poly(g, [[-0.62, 3.0], [-0.42, 3.0], [-0.05, 3.95], [-0.25, 3.95]]);             // 亮光
  g.fillStyle = ink('#ffd76a', 'print'); D.ell(g, 0.1, 2.35, 0.55, 0.55);                                                 // 鏡子裡的笑臉
  g.fillStyle = ink(INK, 'print'); many(g, () => { D.ell(g, -0.08, 2.48, 0.06, 0.06); D.ell(g, 0.28, 2.48, 0.06, 0.06); });
  g.fillStyle = ink(INK, 'print'); D.poly(g, [[-0.14, 2.24], [0.34, 2.24], [0.26, 2.12], [0.1, 2.07], [-0.06, 2.12]]);
  g.fillStyle = ink('#ff9dbb', 'print'); many(g, () => { D.ell(g, -0.22, 2.3, 0.08, 0.05); D.ell(g, 0.42, 2.3, 0.08, 0.05); });
  g.fillStyle = ink('#ffd2e2'); D.ell(g, 0, 4.55, 0.24, 0.2);                                                             // 框頂上一顆小愛心那樣的圓
}, 2.6, 4.9, '鏡子', R);

/** 小書架上攤開的圖畫書（排一排）：矮矮的書架，上面立著一本攤開的書，兩頁上印著一、二、三格小圖（小芽 → 開花）。 */
export const storyStand = () => piece((g, ink) => {
  g.fillStyle = ink('#c98d52'); many(g, () => { D.rect(g, -1.25, 0, 0.32, 0.3, 0.08); D.rect(g, 0.93, 0, 0.32, 0.3, 0.08); });
  g.fillStyle = ink('#e6b07c'); D.rect(g, -1.35, 0.18, 2.7, 1.25, 0.18);                                                 // 書架
  g.fillStyle = ink('#fbe6c8', 'print'); D.rect(g, -1.15, 0.36, 2.3, 0.86, 0.08);
  const cols = ['#8cc6e8', '#ff9d8a', '#8fd0b4', '#ffd76a', '#c3a6e6'];
  cols.forEach((col, i) => { g.fillStyle = ink(col, 'print'); D.rect(g, -1.05 + i * 0.36, 0.36, 0.28, 0.62 + (i % 2) * 0.12, 0.05); });   // 書背
  g.fillStyle = ink('#ff9d8a'); D.poly(g, [[-1.35, 1.38], [0, 1.52], [1.35, 1.38], [1.35, 2.85], [0, 2.95], [-1.35, 2.85]]);   // 攤開的書（封面）
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { D.poly(g, [[-1.2, 1.5], [-0.04, 1.62], [-0.04, 2.84], [-1.2, 2.74]]); D.poly(g, [[0.04, 1.62], [1.2, 1.5], [1.2, 2.74], [0.04, 2.84]]); });
  const box = (cx, cy) => { g.fillStyle = ink('#eaf3e0', 'print'); D.rect(g, cx - 0.24, cy - 0.24, 0.48, 0.48, 0.06); };
  box(-0.78, 2.2); box(-0.3, 2.2); box(0.52, 2.2);
  g.fillStyle = ink('#9a6a3a', 'print'); D.ell(g, -0.78, 2.08, 0.1, 0.07);                                                // 種子
  g.fillStyle = ink('#6fae62', 'print'); many(g, () => { D.rect(g, -0.32, 2.0, 0.05, 0.3); D.ell(g, -0.22, 2.3, 0.1, 0.05, 0.4); D.rect(g, 0.5, 2.0, 0.05, 0.3); });   // 小芽、花莖
  g.fillStyle = ink('#ff9dbb', 'print'); D.ell(g, 0.52, 2.34, 0.13, 0.13);                                                // 花
  g.fillStyle = ink('#ffd76a', 'print'); D.poly(g, [[0.92, 2.12], [1.08, 2.2], [0.92, 2.28]]);                            // 小箭頭
  g.fillStyle = ink('#ffd76a', 'print'); D.poly(g, [[0.0, 2.12], [0.16, 2.2], [0.0, 2.28]]);
}, 3.0, 3.1, '圖畫書', R);

/** 小桌上四張蓋著的卡（翻翻牌）：矮桌上排兩排卡，三張蓋著（蜂蜜色的背、一個肉球），一張翻開是一顆蘋果。 */
export const memoryTable = () => piece((g, ink) => {
  g.fillStyle = ink('#c98d52'); many(g, () => { D.rect(g, -1.35, 0, 0.26, 0.85, 0.08); D.rect(g, 1.09, 0, 0.26, 0.85, 0.08); });
  g.fillStyle = ink('#e6c08a'); D.rect(g, -1.65, 0.75, 3.3, 0.3, 0.12);                                                  // 桌面
  const card = (cx, y, up) => {
    g.fillStyle = ink(WHITE); D.rect(g, cx - 0.5, y, 1.0, 0.72, 0.12);
    g.fillStyle = ink(up ? '#fff6e6' : '#f5c93f', 'print'); D.rect(g, cx - 0.4, y + 0.09, 0.8, 0.54, 0.08);
    if (up) {
      g.fillStyle = ink('#ff7d6e', 'print'); D.ell(g, cx, y + 0.34, 0.19, 0.18);
      g.fillStyle = ink('#6fae62', 'print'); D.ell(g, cx + 0.08, y + 0.55, 0.09, 0.04, 0.6);
    } else {
      g.fillStyle = ink(CREAM, 'print'); many(g, () => { D.ell(g, cx, y + 0.3, 0.13, 0.11); D.ell(g, cx - 0.15, y + 0.47, 0.05, 0.05); D.ell(g, cx, y + 0.52, 0.05, 0.05); D.ell(g, cx + 0.15, y + 0.47, 0.05, 0.05); });
    }
  };
  card(-0.56, 1.0, false); card(0.56, 1.0, true); card(-0.56, 1.66, false); card(0.56, 1.66, false);   // 卡要互相碰到（一張卡只能是連在一起的一片）
}, 3.5, 2.5, '翻翻牌的小桌', R);

/** 牆上的串珠（接接看，float）：一塊木板上一條繩子穿著紅黃紅黃紅五顆珠子，最後一格是空著的白圈——接下來是什麼？
 *  木板是為了讓這一片夠高（點得到），珠子才不會只是細細的一條。 */
export const beadString = (y0 = 4.0) => piece((g, ink) => {
  const xs = [-1.9, -1.1, -0.3, 0.5, 1.3], yy = y0 + 1.0, last = 2.1, r = 0.38;
  g.fillStyle = ink('#d99a5b'); D.rect(g, -2.65, y0, 5.3, 2.0, 0.4);                                                      // 木板
  g.fillStyle = ink('#fbe6c8', 'print'); D.rect(g, -2.45, y0 + 0.2, 4.9, 1.6, 0.3);
  g.fillStyle = ink('#c9a77c', 'print'); D.rect(g, -2.3, yy - 0.05, 4.4, 0.1);                                            // 繩子
  g.fillStyle = ink('#c9a77c', 'print'); D.ell(g, last, yy, r + 0.06, r + 0.06);                                          // 空著的那一格：一圈淡淡的繩色
  g.fillStyle = ink(WHITE, 'print'); D.ell(g, last, yy, r - 0.06, r - 0.06);
  g.fillStyle = ink('#ff7d6e', 'print'); many(g, () => { for (const i of [0, 2, 4]) D.ell(g, xs[i], yy, r, r); });
  g.fillStyle = ink('#ffd24a', 'print'); many(g, () => { for (const i of [1, 3]) D.ell(g, xs[i], yy, r, r); });
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { for (const x of xs) D.ell(g, x - 0.12, yy + 0.14, 0.09, 0.07); });   // 珠子的亮點
}, 5.6, y0 + 2.2, '串珠', R);

/** 夜燈（點了：開 ↔ 關）：一朵香菇形的小燈。開著的時候燈罩變亮黃、外面一圈淡淡的光。 */
export const nightlight = ({ on = false } = {}) => piece((g, ink) => {
  if (on) { g.fillStyle = ink('#fff2bf'); D.ell(g, 0, 1.45, 0.95, 0.9); }                                               // 光
  g.fillStyle = ink('#e6c08a'); many(g, () => { D.rect(g, -0.42, 0, 0.84, 0.2, 0.08); D.rect(g, -0.16, 0.1, 0.32, 0.95, 0.1); });
  g.fillStyle = ink(on ? '#ffd24a' : '#f3c3d6'); D.ell(g, 0, 1.3, 0.7, 0.52);                                             // 燈罩
  g.fillStyle = ink(on ? '#fff6d0' : '#ffe2ec', 'print'); many(g, () => { D.ell(g, -0.28, 1.45, 0.12, 0.1); D.ell(g, 0.12, 1.6, 0.1, 0.08); D.ell(g, 0.32, 1.32, 0.11, 0.09); });   // 燈罩上的圓點
}, 2.0, 2.4, '夜燈', R);

/** 小兔娃娃（點了：扭一下）：坐在地上的布兔子，長耳朵、粉紅的耳朵裡、小小的笑臉。 */
export const drawPlush = (g, ink) => {
  J('body', () => {
    g.fillStyle = ink('#f4eef8'); many(g, () => { D.ell(g, 0, 0.5, 0.62, 0.52); D.ell(g, -0.48, 0.14, 0.24, 0.16); D.ell(g, 0.48, 0.14, 0.24, 0.16); });   // 身體、腳
    g.fillStyle = ink('#ffc4d6', 'print'); D.ell(g, 0, 0.5, 0.3, 0.26);                                              // 肚子
  });
  for (const k of [-1, 1]) J(k < 0 ? 'earL' : 'earR', () => {
    g.fillStyle = ink('#f4eef8'); D.ell(g, 0.28 * k, 2.25, 0.18, 0.55, -0.12 * k);
    g.fillStyle = ink('#ffc4d6', 'print'); D.ell(g, 0.28 * k, 2.25, 0.08, 0.38, -0.12 * k);
  });
  J('head', () => {
    g.fillStyle = ink('#f4eef8'); D.ell(g, 0, 1.35, 0.55, 0.48);
    g.fillStyle = ink(INK, 'print'); many(g, () => { D.ell(g, -0.18, 1.4, 0.05, 0.05); D.ell(g, 0.18, 1.4, 0.05, 0.05); });
    g.fillStyle = ink('#ff9dbb', 'print'); D.ell(g, 0, 1.25, 0.07, 0.05);
  });
  J('scarf', () => { g.fillStyle = ink('#8fc6ee'); D.rect(g, -0.4, 0.88, 0.8, 0.16, 0.08); });                       // 領巾
};
export const plushBunny = () => withDoll(piece(drawPlush, 1.7, 2.9, '小兔娃娃', R), { id: 'plush', s: 1 });
