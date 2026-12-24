// 照顧小熊的四個房間（看醫生、看牙醫、剪頭髮、洗澡）用的紙卡：牆、放工具的櫃子、小熊後面那件家具。
// 這四個場景的鏡頭拉得很近（一格世界單位在畫面上很大）：App 的那隻大小熊要站在裡面，家具是照牠的大小畫的
// （牠站起來大約 4.8 個單位高）。畫法的規矩跟 props.js 一樣（外形只描最外圈、每一塊要互相碰到、同色的併成一次 fill）。
import { D, many, piece } from './props.js';

const R = 110;                 // 外形描多細（每單位幾個像素）：這裡的東西在畫面上很大，描粗了邊緣會一段一段的
const CREAM = '#fbf0d6', WHITE = '#fffaf0', INK = '#3a2412', STEEL = '#aab7c2', STEEL_DARK = '#8798a6';

// 每個房間的顏色：wall 牆、band 下半截、trim 腰線、skirt 踢腳板、cab 櫃子、cabDark 櫃子的腳和頂、
// floor／floorB 地板的兩個顏色、line 地板的線、rug／rugRim 小熊腳下那塊墊子
export const ROOMS = {
  doctor: { wall: '#eef6e6', band: '#bfe3cf', trim: WHITE, skirt: '#8cc7ad', cab: '#7fcdb0', cabDark: '#58ab8f',
    floor: '#f6ecd8', floorB: '#efe2c8', line: '#e3d2b2', pattern: 'tile', rug: '#ffd9b0', rugRim: '#ffbf8a' },
  dentist: { wall: '#eaf4fb', band: '#bcdcf0', trim: WHITE, skirt: '#8fbfdd', cab: '#8cc6e8', cabDark: '#5fa5cf',
    floor: '#f4f1ea', floorB: '#e8eef0', line: '#d9e2e6', pattern: 'checker', rug: '#fff0b8', rugRim: '#ffd97a' },
  hair: { wall: '#f6ecf8', band: '#dcc6ee', trim: WHITE, skirt: '#b79ad6', cab: '#c3a6e6', cabDark: '#9d7fc9',
    floor: '#fbf3e4', floorB: '#ecdff3', line: '#e0d2ea', pattern: 'checker', rug: '#ffc9d3', rugRim: '#f7a3b3' },
  bath: { wall: '#fff6dc', band: '#bfe6f2', trim: WHITE, skirt: '#8fcbe0', cab: '#ffd27a', cabDark: '#f0b450',
    floor: '#e6f3f6', floorB: '#d6eaf0', line: '#c3dde6', pattern: 'tile', rug: '#fff3c9', rugRim: '#ffe08a' },
  // 水果店（不是照顧小熊的情境：modules/age2-4/screens/shop.js 的店裡，借同一套房間）。wall 要跟 props-town.js 的 SHOPS.fruit.wall、入口資料的 veil 同一個顏色
  fruit: { wall: '#fff3dc', band: '#d3ebb6', trim: WHITE, skirt: '#9ccb7a', cab: '#f6b45e', cabDark: '#e0913a',
    floor: '#f8eedb', floorB: '#f1e3c6', line: '#e6d5b3', pattern: 'tile', rug: '#ffe2b8', rugRim: '#ffc98a' },
};

// ---- 牆上的小東西（都畫在牆那張卡裡面） ----------------------------------------------------------------------------
const windowAt = (g, ink, x, y, w, h, { curtain = null, round = 0.25 } = {}) => {
  g.fillStyle = ink(WHITE); D.rect(g, x - 0.16, y - 0.16, w + 0.32, h + 0.32, round + 0.1);
  g.fillStyle = ink('#bfe6f0'); D.rect(g, x, y, w, h, round);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();                                                            // 窗外的風景只畫在玻璃裡面
  g.fillStyle = ink('#ffffff', 'print'); many(g, () => { D.ell(g, x + w * 0.3, y + h * 0.66, w * 0.17, h * 0.1); D.ell(g, x + w * 0.42, y + h * 0.72, w * 0.12, h * 0.1); D.ell(g, x + w * 0.74, y + h * 0.4, w * 0.15, h * 0.08); });
  g.fillStyle = ink('#ffd76a', 'print'); D.ell(g, x + w * 0.78, y + h * 0.76, h * 0.13, h * 0.13);
  g.fillStyle = ink('#a9d99a', 'print'); many(g, () => { D.ell(g, x + w * 0.28, y + 0.02, w * 0.3, h * 0.2); D.ell(g, x + w * 0.74, y, w * 0.34, h * 0.15); });
  g.restore();
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { D.rect(g, x + w / 2 - 0.06, y, 0.12, h); D.rect(g, x, y + h / 2 - 0.06, w, 0.12); });
  g.fillStyle = ink(WHITE); D.rect(g, x - 0.34, y - 0.34, w + 0.68, 0.24, 0.1);                                    // 窗台
  if (curtain) { g.fillStyle = ink(curtain); many(g, () => { const n = Math.round((w + 0.5) / 0.62); for (let i = 0; i < n; i++) D.ell(g, x - 0.25 + (w + 0.5) * (i + 0.5) / n, y + h + 0.12, (w + 0.5) / n * 0.62, 0.3); }); }
};
const poster = (g, ink, x, y, w, h, frame, draw) => {
  g.fillStyle = ink(frame); D.rect(g, x, y, w, h, 0.16);
  g.fillStyle = ink(WHITE); D.rect(g, x + 0.16, y + 0.16, w - 0.32, h - 0.32, 0.08);
  draw(x + w / 2, y + h / 2);
};
// 這幾個小圖案是「印上去的」（ink(c, 'print')）才用：一塊一塊分開填，不用 many 併——圓和多邊形的繞向不一樣，併在一起重疊的地方會被挖空
const heart = (g, cx, cy, s) => { D.ell(g, cx - 0.5 * s, cy + 0.28 * s, 0.56 * s, 0.56 * s); D.ell(g, cx + 0.5 * s, cy + 0.28 * s, 0.56 * s, 0.56 * s); D.poly(g, [[cx - 1.0 * s, cy + 0.05 * s], [cx + 1.0 * s, cy + 0.05 * s], [cx, cy - 1.05 * s]]); };
const cross = (g, cx, cy, s) => { D.rect(g, cx - s, cy - s * 0.32, 2 * s, s * 0.64, s * 0.14); D.rect(g, cx - s * 0.32, cy - s, s * 0.64, 2 * s, s * 0.14); };
const tooth = (g, cx, cy, s) => { D.rect(g, cx - s, cy - 0.1 * s, 2 * s, 1.1 * s, 0.5 * s); D.rect(g, cx - s, cy - 1.0 * s, 0.72 * s, 1.3 * s, 0.34 * s); D.rect(g, cx + 0.28 * s, cy - 1.0 * s, 0.72 * s, 1.3 * s, 0.34 * s); };
const star = (g, cx, cy, s) => D.poly(g, Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.45 * s : s; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }));
const drop = (g, cx, cy, s) => { D.ell(g, cx, cy - 0.25 * s, 0.62 * s, 0.62 * s); D.poly(g, [[cx - 0.54 * s, cy + 0.05 * s], [cx + 0.54 * s, cy + 0.05 * s], [cx, cy + 1.0 * s]]); };
const clock = (g, ink, cx, cy, r, col) => {
  g.fillStyle = ink(col); D.ell(g, cx, cy, r, r);
  g.fillStyle = ink(WHITE); D.ell(g, cx, cy, r * 0.74, r * 0.74);
  g.fillStyle = ink(INK, 'print'); many(g, () => { D.rect(g, cx - 0.045, cy, 0.09, r * 0.5); D.rect(g, cx, cy - 0.045, r * 0.38, 0.09); D.ell(g, cx, cy, 0.08, 0.08); });
};

// 每個房間牆上掛什麼。牆是 17 寬、5.4 高，中心在 x = 0；小熊的頭大約擋住 x -3.4～-0.5、y 2.3 以下，
// 櫃子擋住 x 0.7～4.2、y 2.5 以下，所以東西掛在這兩塊的上面和旁邊。
const DECOR = {
  doctor(g, ink, k) {
    windowAt(g, ink, -3.25, 2.95, 2.5, 1.75, { curtain: '#ffc9a8' });
    poster(g, ink, 0.6, 3.05, 1.4, 1.7, '#ff9d8a', (cx, cy) => { g.fillStyle = ink('#ff7d7d', 'print'); heart(g, cx, cy + 0.04, 0.34); });
    poster(g, ink, 2.2, 3.4, 1.0, 1.0, k.cabDark, (cx, cy) => { g.fillStyle = ink('#ff7d7d', 'print'); cross(g, cx, cy, 0.27); });
    g.fillStyle = ink(WHITE); D.rect(g, -4.6, 0.5, 0.62, 4.0, 0.12);                                                 // 量身高的尺
    g.fillStyle = ink(k.cabDark, 'print'); many(g, () => { for (let i = 0; i < 9; i++) D.rect(g, -4.6, 0.85 + i * 0.42, i % 2 ? 0.2 : 0.34, 0.07); });
    g.fillStyle = ink('#ffd76a', 'print'); star(g, -4.2, 4.2, 0.17);
  },
  dentist(g, ink, k) {
    windowAt(g, ink, -0.25, 2.95, 2.2, 1.75, { curtain: '#bfe3f7' });
    poster(g, ink, 2.0, 3.0, 1.45, 1.75, '#ffd76a', (cx, cy) => {
      g.fillStyle = ink('#9fd3ef', 'print'); D.rect(g, cx - 0.565, cy - 0.715, 1.13, 1.43, 0.08);
      g.fillStyle = ink('#ffffff', 'print'); tooth(g, cx, cy + 0.04, 0.34);
      g.fillStyle = ink(INK, 'print'); many(g, () => { D.ell(g, cx - 0.14, cy + 0.17, 0.05, 0.05); D.ell(g, cx + 0.14, cy + 0.17, 0.05, 0.05); });
      g.fillStyle = ink('#ff9aa8', 'print'); D.rect(g, cx - 0.1, cy - 0.05, 0.2, 0.07, 0.03);
    });
    g.fillStyle = ink('#ffd76a', 'print'); star(g, -0.75, 3.5, 0.2); star(g, -1.25, 4.35, 0.14); star(g, 4.3, 2.6, 0.16);
  },
  hair(g, ink, k) {
    // 大鏡子：小熊站在它前面，頭上面露出鏡子的上半圈
    g.fillStyle = ink('#f3a9c0'); D.rect(g, -3.8, 1.6, 3.8, 3.05, 1.5);
    g.fillStyle = ink('#d5eef5'); D.rect(g, -3.55, 1.85, 3.3, 2.55, 1.27);
    g.fillStyle = ink('#ffffff', 'print'); many(g, () => { D.poly(g, [[-3.0, 3.3], [-2.6, 3.3], [-2.0, 4.2], [-2.4, 4.2]]); D.poly(g, [[-2.3, 3.3], [-2.1, 3.3], [-1.5, 4.2], [-1.7, 4.2]]); });
    g.fillStyle = ink('#ffe08a'); many(g, () => { for (const deg of [22, 52, 128, 158]) { const a = deg * Math.PI / 180; D.ell(g, -1.9 + Math.cos(a) * 1.95, 3.12 + Math.sin(a) * 1.56, 0.17, 0.17); } });
    g.fillStyle = ink(k.cabDark); D.rect(g, -4.15, 1.5, 4.5, 0.26, 0.1);                                             // 鏡台
    // 理髮店的轉燈
    g.fillStyle = ink(WHITE); D.rect(g, 1.25, 3.0, 0.55, 1.6);
    g.save(); g.beginPath(); g.rect(1.25, 3.0, 0.55, 1.6); g.clip();
    g.fillStyle = ink('#f7828f', 'print'); many(g, () => { for (let i = -1; i < 4; i++) D.poly(g, [[1.25, 3.0 + i * 0.5], [1.8, 3.25 + i * 0.5], [1.8, 3.42 + i * 0.5], [1.25, 3.17 + i * 0.5]]); });
    g.fillStyle = ink('#7fb4e6', 'print'); many(g, () => { for (let i = -1; i < 4; i++) D.poly(g, [[1.25, 3.25 + i * 0.5], [1.8, 3.5 + i * 0.5], [1.8, 3.6 + i * 0.5], [1.25, 3.35 + i * 0.5]]); });
    g.restore();
    g.fillStyle = ink(STEEL); many(g, () => { D.rect(g, 1.15, 2.85, 0.75, 0.22, 0.08); D.rect(g, 1.15, 4.53, 0.75, 0.22, 0.08); });
    poster(g, ink, 2.25, 3.35, 0.95, 1.05, '#ffd76a', (cx, cy) => { g.fillStyle = ink('#c3a6e6', 'print'); star(g, cx, cy - 0.02, 0.26); });
  },
  bath(g, ink, k) {
    windowAt(g, ink, -2.5, 3.5, 1.7, 1.2, { round: 0.5 });
    // 蓮蓬頭的水管
    g.fillStyle = ink(STEEL); many(g, () => { D.rect(g, -4.45, 1.2, 0.2, 3.5, 0.1); D.rect(g, -4.45, 4.52, 1.15, 0.2, 0.1); });
    g.fillStyle = ink(STEEL_DARK); D.poly(g, [[-3.5, 4.75], [-3.15, 4.75], [-2.8, 4.25], [-3.85, 4.25]]);
    g.fillStyle = ink('#ffd27a'); D.ell(g, -4.35, 2.0, 0.24, 0.24);                                                  // 水龍頭的把手
    // 毛巾桿和毛巾
    g.fillStyle = ink(STEEL); D.rect(g, 0.8, 4.3, 2.75, 0.14, 0.07);                                                 // 毛巾桿（右邊不要超過 x 3.4：4:3 的平板上那裡是回家鈕）
    g.fillStyle = ink('#ffb7c5'); D.rect(g, 1.05, 3.05, 1.05, 1.4, 0.12);
    g.fillStyle = ink('#ffd6de', 'print'); D.rect(g, 1.05, 3.3, 1.05, 0.16);
    g.fillStyle = ink('#9fd9c4'); D.rect(g, 2.35, 3.3, 0.95, 1.15, 0.12);
    g.fillStyle = ink('#c9eede', 'print'); D.rect(g, 2.35, 3.52, 0.95, 0.14);
  },
  fruit(g, ink, k) {
    windowAt(g, ink, -3.25, 2.95, 2.5, 1.75, { curtain: '#ffb86b' });
    poster(g, ink, -6.3, 2.6, 1.7, 2.0, '#9ccb7a', (cx, cy) => {                                                      // 最左邊一張蘋果的海報（寬螢幕才看得到）
      g.fillStyle = ink('#f0605a', 'print'); D.ell(g, cx, cy - 0.06, 0.46, 0.44);
      g.fillStyle = ink('#6fb565', 'print'); D.ell(g, cx + 0.2, cy + 0.5, 0.2, 0.1);
    });
    g.fillStyle = ink(WHITE); D.rect(g, -0.2, 4.55, 5.2, 0.1, 0.05);                                                  // 架子上面那條掛旗子的繩子
    const flags = ['#f0605a', '#ffd166', '#6fb565', '#f6a24e', '#f0605a', '#ffd166', '#6fb565'];
    flags.forEach((c, i) => { g.fillStyle = ink(c, 'print'); D.poly(g, [[0.0 + i * 0.7, 4.56], [0.56 + i * 0.7, 4.56], [0.28 + i * 0.7, 3.96]]); });
  },
};

/** 一整面牆（17 寬 5.4 高）。洗澡的是磁磚牆，其他三間是下半截有顏色的牆。 */
export const wall = (kind) => piece((g, ink) => {
  const k = ROOMS[kind], bandH = kind === 'bath' ? 2.9 : 1.45;
  g.fillStyle = ink(k.wall); D.rect(g, -8.5, 0, 17, 5.4);
  g.fillStyle = ink(k.band); D.rect(g, -8.5, 0, 17, bandH);
  if (kind === 'bath') { g.fillStyle = ink('#e3f5fa', 'print'); many(g, () => { for (let px = -8.5; px < 8.5; px += 0.95) D.rect(g, px, 0.2, 0.06, bandH - 0.2); for (let py = 0.95; py < bandH; py += 0.95) D.rect(g, -8.5, py, 17, 0.06); }); }
  g.fillStyle = ink(k.trim); D.rect(g, -8.5, bandH - 0.08, 17, 0.18);
  g.fillStyle = ink(k.skirt); D.rect(g, -8.5, 0, 17, 0.22);
  DECOR[kind](g, ink, k);
}, 17.4, 5.6, '牆', R);

// ---- 放工具的櫃子 ------------------------------------------------------------------------------------------------
// 四格（左上、右上、左下、右下：跟 caredata.js 的工具順序一樣）。格子在櫃子圖裡的位置（世界單位，底在 y = 0）。
const SHELF_W = 3.3, SHELF_H = 5.35;
const CELLS = [[-1.47, 2.82, -0.08, 4.8], [0.08, 2.82, 1.47, 4.8], [-1.47, 0.6, -0.08, 2.58], [0.08, 0.6, 1.47, 2.58]];
/** 每一格佔櫃子那張圖的哪裡（[左, 下, 右, 上]，0～1）：shots.js 的 marks 要的。 */
export const shelfCells = CELLS.map(([x0, y0, x1, y1]) => [(x0 + SHELF_W / 2) / SHELF_W, y0 / SHELF_H, (x1 + SHELF_W / 2) / SHELF_W, y1 / SHELF_H]);
const SHELF_MARK = { doctor: cross, dentist: tooth, hair: star, bath: drop };

export const toolShelf = (kind) => piece((g, ink) => {
  const k = ROOMS[kind], hw = SHELF_W / 2;
  g.fillStyle = ink(k.cabDark); many(g, () => { D.rect(g, -hw + 0.2, 0, 0.42, 0.5, 0.12); D.rect(g, hw - 0.62, 0, 0.42, 0.5, 0.12); });   // 腳
  g.fillStyle = ink(k.cab); D.rect(g, -hw, 0.32, SHELF_W, SHELF_H - 0.32, 0.26);
  g.fillStyle = ink(CREAM); many(g, () => { for (const [x0, y0, x1, y1] of CELLS) D.rect(g, x0, y0, x1 - x0, y1 - y0, 0.2); });
  g.fillStyle = ink(WHITE, 'print'); SHELF_MARK[kind](g, 0, 5.07, 0.15);                                             // 櫃子頂上的小記號
}, SHELF_W + 0.3, SHELF_H + 0.2, '工具櫃', R);

// ---- 小熊後面的家具（中心在 x = 0，小熊站在它正前面） --------------------------------------------------------------
/** 診療床：小熊擋住中間，左右兩頭露出來（左邊是枕頭）。 */
export const examBed = () => piece((g, ink) => {
  g.fillStyle = ink(STEEL); many(g, () => { D.rect(g, -2.05, 0, 0.24, 1.0, 0.08); D.rect(g, 1.81, 0, 0.24, 1.0, 0.08); });
  g.fillStyle = ink('#6fc3a6'); D.rect(g, -2.35, 0.88, 4.7, 0.78, 0.3);
  g.fillStyle = ink(WHITE); D.rect(g, -2.35, 1.42, 4.7, 0.3, 0.14);
  g.fillStyle = ink('#fff3d2'); D.rect(g, -2.22, 1.6, 1.25, 0.5, 0.24);                                               // 枕頭
}, 5.0, 2.3, '診療床', R);

/** 牙醫的椅子＋上面那盞燈。 */
export const dentistChair = () => piece((g, ink) => {
  g.fillStyle = ink(STEEL); many(g, () => { D.rect(g, -1.0, 0, 2.0, 0.3, 0.14); D.rect(g, -0.24, 0.2, 0.48, 0.95); });
  g.fillStyle = ink(STEEL); many(g, () => { D.rect(g, -2.32, 1.6, 0.26, 3.75, 0.1); D.rect(g, -2.32, 5.15, 1.3, 0.2, 0.1); });   // 燈的桿子（貼著扶手往上：跟椅子之間不能圍出洞，洞會被填成白紙）
  g.fillStyle = ink('#6fb5dc'); D.rect(g, -1.5, 1.3, 3.0, 2.75, 0.8);                                                // 椅背
  g.fillStyle = ink('#9fd3ef'); D.rect(g, -0.8, 3.75, 1.6, 0.8, 0.38);                                               // 頭枕
  g.fillStyle = ink('#6fb5dc'); D.rect(g, -1.8, 0.95, 3.6, 0.8, 0.32);                                               // 坐墊
  g.fillStyle = ink('#4f9ac6'); many(g, () => { D.rect(g, -2.1, 1.45, 0.55, 1.0, 0.22); D.rect(g, 1.55, 1.45, 0.55, 1.0, 0.22); });   // 扶手
  g.fillStyle = ink('#ffd76a'); D.ell(g, -0.95, 5.05, 0.62, 0.36, -0.25);                                            // 燈
  g.fillStyle = ink('#fff6cf', 'print'); D.ell(g, -0.9, 4.98, 0.4, 0.2, -0.25);
}, 5.0, 5.7, '牙醫椅', R);

/** 理髮椅。 */
export const barberChair = () => piece((g, ink) => {
  g.fillStyle = ink(STEEL); many(g, () => { D.rect(g, -1.05, 0, 2.1, 0.3, 0.14); D.rect(g, -0.22, 0.2, 0.44, 0.9); });
  g.fillStyle = ink(STEEL_DARK); D.rect(g, -1.25, 0.5, 2.5, 0.16, 0.07);                                             // 踏板
  g.fillStyle = ink('#f7828f'); D.rect(g, -1.45, 1.25, 2.9, 2.2, 0.6);                                               // 椅背
  g.fillStyle = ink('#f7828f'); D.rect(g, -1.75, 0.95, 3.5, 0.8, 0.3);
  g.fillStyle = ink(STEEL); many(g, () => { D.rect(g, -2.05, 1.5, 0.5, 0.95, 0.2); D.rect(g, 1.55, 1.5, 0.5, 0.95, 0.2); });
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { D.ell(g, -1.8, 2.2, 0.1, 0.1); D.ell(g, 1.8, 2.2, 0.1, 0.1); });
}, 4.6, 3.7, '理髮椅', R);

/** 浴缸的後半（小熊後面）：缸緣和裡面的水。 */
export const tubBack = () => piece((g, ink) => {
  g.fillStyle = ink(WHITE); D.rect(g, -2.7, 0, 5.4, 1.5, 0.5);
  g.fillStyle = ink('#bfe6f2'); D.rect(g, -2.45, 0.2, 4.9, 1.1, 0.4);
  g.fillStyle = ink(STEEL); many(g, () => { D.rect(g, 2.0, 1.3, 0.2, 0.75, 0.08); D.rect(g, 1.45, 1.9, 0.75, 0.2, 0.08); D.rect(g, 1.45, 1.6, 0.2, 0.4, 0.08); });   // 水龍頭
}, 5.8, 2.3, '浴缸', R);

/** 浴缸的前半（蓋在 App 小熊的腳前面）：缸身、缸緣上的泡泡、一隻黃色小鴨。 */
export const tubFront = () => piece((g, ink) => {
  g.fillStyle = ink(STEEL_DARK); many(g, () => { D.rect(g, -2.3, 0, 0.5, 0.34, 0.14); D.rect(g, 1.8, 0, 0.5, 0.34, 0.14); });
  g.fillStyle = ink(WHITE); D.rect(g, -2.7, 0.14, 5.4, 1.0, 0.46);
  g.fillStyle = ink('#eaf6fa', 'print'); D.rect(g, -2.3, 0.34, 4.6, 0.16, 0.08);
  g.fillStyle = ink(WHITE); many(g, () => { for (const [x, r] of [[-2.25, 0.3], [-1.8, 0.4], [-1.3, 0.3], [-0.85, 0.24], [0.7, 0.26], [2.2, 0.32]]) D.ell(g, x, 1.1 + r * 0.35, r, r); });   // 泡泡
  g.fillStyle = ink('#ffd24a'); many(g, () => { D.ell(g, 1.35, 1.3, 0.46, 0.3); D.ell(g, 1.63, 1.66, 0.27, 0.27); });   // 小鴨（在右邊：中間是小熊）
  g.fillStyle = ink('#ff9d4a'); D.poly(g, [[1.85, 1.72], [2.11, 1.63], [1.85, 1.55]]);
  g.fillStyle = ink(INK, 'print'); D.ell(g, 1.69, 1.72, 0.045, 0.045);
}, 5.8, 2.2, '浴缸前面', R);
