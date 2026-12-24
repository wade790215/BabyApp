// 上幼稚園第二批的紙卡：體能課、操場、看小動物、午睡、吃點心。
// 畫的規矩跟 props.js 開頭那三條一樣（只描最外面一圈、每一塊要互相碰到、同色不重疊的才用 many）。
// 另外兩件事（照顧小熊的房間踩過的）：一張卡裡被圍起來的洞會被填成白紙；many() 裡圓和多邊形重疊的地方會被挖空。
// 每一樣可以點的東西最短邊要 110 個版面單位以上（鏡頭 across 21 時大約是 1.5 寬、1.9 高），所以矮的東西都畫得比實際大。
import * as P2 from './lib/paperkit-2d.js';
import { C, D, J, many, piece, bearInks, eyeDot, friendInkSet, withDoll } from './props.js';
import { BEAR_COLORS, drawEar, drawHead, drawEye, drawMouth } from './bear.js';
import { FRIENDS, CLASSMATES, drawSleepHead } from './friends.js';
const INK = BEAR_COLORS.ink;   // 眼睛的顏色跟小熊同一個

const SAND = '#ecc97e', SAND_DARK = '#d9ad5c', SAND_LIGHT = '#f6e0a6';
const WOOD = '#c98f58', WOOD_LIGHT = '#e6c08a';
const ORANGE = '#f08a3c';

// ---- 體能課 ----------------------------------------------------------------------------------------------------------
// 地上的三個呼拉圈：其實是一張立著的卡，畫成扁的橢圓看起來就像平放在地上（擺的時候要 float: true，沒有影子）。
// 圈圈中間印成院子的顏色（洞會被填成白紙，所以用印的）。
export const hoops = (ground = C.yard) => piece((g, ink) => {
  const ring = (x, y, col) => {
    g.fillStyle = ink(col); D.ell(g, x, y, 1.2, 0.52);
    g.fillStyle = ink(ground, 'print'); D.ell(g, x, y, 0.9, 0.34);
  };
  ring(0, 1.42, C.sun); ring(-1.15, 0.56, C.roof); ring(1.15, 0.56, C.sky);
}, 5.0, 2.2, '圈圈');

// 平衡木：兩個墩子上架一根木頭，兩頭各插一支小旗子
export const beam = () => piece((g, ink) => {
  g.fillStyle = ink(C.teal); many(g, () => { D.rect(g, -2.5, 0, 0.6, 0.8, 0.12); D.rect(g, 1.9, 0, 0.6, 0.8, 0.12); });
  g.fillStyle = ink(C.trunk); many(g, () => { D.rect(g, -2.72, 1.1, 0.14, 1.15, 0.05); D.rect(g, 2.58, 1.1, 0.14, 1.15, 0.05); });
  g.fillStyle = ink(C.roof); D.poly(g, [[-2.58, 2.25], [-1.75, 1.95], [-2.58, 1.65]]);
  g.fillStyle = ink(C.sun); D.poly(g, [[2.58, 2.25], [1.75, 1.95], [2.58, 1.65]]);
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -2.95, 0.72, 5.9, 0.46, 0.16);
  g.fillStyle = ink(WOOD, 'print'); many(g, () => { for (let i = 0; i < 5; i++) D.rect(g, -2.3 + i * 1.1, 0.9, 0.5, 0.07, 0.03); });
}, 6.2, 2.4, '平衡木');

// 三個角錐
export const cones = () => piece((g, ink) => {
  const one = (x, col, s = 1) => {
    g.fillStyle = ink(col); D.rect(g, x - 0.58 * s, 0, 1.16 * s, 0.24, 0.08);
    g.fillStyle = ink(col); D.poly(g, [[x - 0.44 * s, 0.2], [x + 0.44 * s, 0.2], [x + 0.13 * s, 1.9 * s], [x - 0.13 * s, 1.9 * s]]);
    g.fillStyle = ink(C.cream, 'print'); D.poly(g, [[x - 0.34 * s, 0.75 * s], [x + 0.34 * s, 0.75 * s], [x + 0.27 * s, 1.1 * s], [x - 0.27 * s, 1.1 * s]]);
  };
  one(0, C.sun, 1.1); one(-1.05, ORANGE); one(1.05, ORANGE);
}, 3.6, 2.3, '角錐');

// ---- 操場 ------------------------------------------------------------------------------------------------------------
// 沙坑裡的那一堆沙：原本是一堆、變成沙堡、被拍扁（三張輪流換）
export const sandHeap = () => piece((g, ink) => {
  g.fillStyle = ink(SAND); D.ell(g, 0, 0.1, 1.65, 1.85);
  g.fillStyle = ink(SAND_LIGHT); D.ell(g, -0.3, 1.1, 0.8, 0.5);
  g.fillStyle = ink(SAND_DARK, 'print'); many(g, () => { for (const [x, y] of [[0.7, 0.5], [-0.9, 0.4], [0.2, 0.3], [1.0, 0.95], [-0.2, 0.75], [0.55, 1.3]]) D.ell(g, x, y, 0.08, 0.07); });
}, 3.6, 2.1, '沙堆');

export const sandCastle = () => piece((g, ink) => {
  const tower = (x, w, y0, h) => {                                                                                  // 一座塔：上面三個城垛
    g.fillStyle = ink(SAND); D.rect(g, x - w / 2, y0, w, h, 0.06);
    g.fillStyle = ink(SAND); many(g, () => { for (const k of [-1, 0, 1]) D.rect(g, x + k * w * 0.36 - w * 0.13, y0 + h - 0.05, w * 0.26, 0.3, 0.04); });
  };
  g.fillStyle = ink(SAND); D.ell(g, 0, 0.05, 1.85, 0.5);
  g.fillStyle = ink(SAND); D.rect(g, -1.5, 0, 3.0, 1.25, 0.1);
  tower(-1.15, 0.9, 1.1, 0.95); tower(1.15, 0.9, 1.1, 0.95); tower(0, 1.15, 1.1, 1.6);
  g.fillStyle = ink(SAND_LIGHT, 'print'); D.rect(g, -1.35, 0.95, 2.7, 0.12, 0.05);
  g.fillStyle = ink(SAND_DARK, 'print'); many(g, () => { D.rect(g, -0.32, 0, 0.64, 0.6); D.ell(g, 0, 0.6, 0.32, 0.26); });   // 門
  g.fillStyle = ink(SAND_DARK, 'print'); many(g, () => { D.rect(g, -1.25, 1.5, 0.2, 0.3, 0.06); D.rect(g, 1.05, 1.5, 0.2, 0.3, 0.06); D.rect(g, -0.1, 2.0, 0.2, 0.34, 0.06); });
  g.fillStyle = ink(C.trunk); D.rect(g, -0.05, 2.9, 0.1, 0.75, 0.03);                                               // 小旗子
  g.fillStyle = ink(C.roof); D.poly(g, [[0.05, 3.65], [0.75, 3.4], [0.05, 3.15]]);
}, 3.9, 3.8, '沙堡');

export const sandFlat = () => piece((g, ink) => {
  g.fillStyle = ink(SAND); D.ell(g, 0, 0.05, 1.95, 0.62);
  g.fillStyle = ink(SAND_LIGHT); D.ell(g, -0.2, 0.34, 1.0, 0.2);
  g.fillStyle = ink(SAND_DARK, 'print'); many(g, () => { for (const [x, y] of [[0.9, 0.25], [-1.1, 0.2], [0.3, 0.15]]) D.ell(g, x, y, 0.08, 0.06); });
}, 4.2, 0.8, '拍扁的沙');

// 大水桶（裡面裝滿沙）
export const pail = () => piece((g, ink) => {
  g.fillStyle = ink(SAND); D.ell(g, 0, 1.75, 0.85, 0.42);
  g.fillStyle = ink(C.sky); D.poly(g, [[-0.72, 0], [0.72, 0], [1.0, 1.7], [-1.0, 1.7]]);
  g.fillStyle = ink(C.cream); D.rect(g, -1.1, 1.52, 2.2, 0.3, 0.12);
  g.fillStyle = ink(C.sun, 'print'); D.ell(g, 0, 0.8, 0.34, 0.34);
  g.fillStyle = ink(C.cream, 'print'); D.ell(g, 0, 0.8, 0.15, 0.15);
}, 2.5, 2.3, '水桶');

// 插在一小堆沙裡的鏟子
export const shovel = () => piece((g, ink) => {
  g.fillStyle = ink(C.sun); D.rect(g, -0.5, 0.3, 1.0, 0.95, 0.3);                                                   // 鏟面（下半埋在沙裡）
  g.fillStyle = ink(C.roof); D.rect(g, -0.12, 1.1, 0.24, 1.0, 0.08);
  g.fillStyle = ink(C.roof); D.rect(g, -0.45, 2.0, 0.9, 0.3, 0.14);
  g.fillStyle = ink(SAND); D.ell(g, 0, 0.05, 1.05, 0.62);
  g.fillStyle = ink(SAND_DARK, 'print'); many(g, () => { D.ell(g, -0.5, 0.25, 0.07, 0.06); D.ell(g, 0.55, 0.3, 0.07, 0.06); });
}, 2.3, 2.5, '鏟子');

// ---- 看小動物 --------------------------------------------------------------------------------------------------------
// 學校養的兔子（四隻腳趴著的，跟穿衣服的兔子朋友不一樣）
export const drawBunny = (g, ink) => {
  const fur = '#d9b08a', dark = '#c29670';
  J('tail', () => { g.fillStyle = ink('#fffaf0'); D.ell(g, -1.05, 0.95, 0.3, 0.3); });
  for (const [name, x, y, rot] of [['earBack', 0.66, 2.5, 0.12], ['earFront', 1.12, 2.44, -0.2]]) J(name, () => {
    g.fillStyle = ink(dark); D.ell(g, x, y, 0.19, 0.62, rot);
    g.fillStyle = ink(C.pink, 'print'); D.ell(g, x, y, 0.08, 0.4, rot);
  });
  J('body', () => {
    g.fillStyle = ink(fur); D.ell(g, -0.2, 0.85, 1.0, 0.72);
    g.fillStyle = ink(dark); many(g, () => { D.ell(g, -0.65, 0.16, 0.45, 0.17); D.ell(g, 0.5, 0.16, 0.38, 0.17); });   // 腳
  });
  J('head', () => {
    g.fillStyle = ink(fur); D.ell(g, 0.85, 1.5, 0.76, 0.68);                                                         // 頭（大頭，跟小熊同一種比例）
    g.fillStyle = ink('#fffaf0', 'print'); D.ell(g, 1.2, 1.32, 0.3, 0.22);
    g.fillStyle = ink(C.pink, 'print'); D.ell(g, 1.47, 1.38, 0.075, 0.06); D.ell(g, 0.7, 1.3, 0.15, 0.1);
  });
  J('eye', () => eyeDot(g, ink, 0.98, 1.64));
};
export const bunnyPet = () => withDoll(piece(drawBunny, 3.0, 3.3, '小兔子'), { id: 'bunnypet', s: 1 });

export const drawSheep = (g, ink) => {
  const wool = '#fffaf0', face = '#6b5a52';
  J('body', () => {
    g.fillStyle = ink(face); many(g, () => { D.rect(g, -0.85, 0, 0.3, 0.8, 0.1); D.rect(g, -0.35, 0, 0.3, 0.8, 0.1); D.rect(g, 0.35, 0, 0.3, 0.8, 0.1); D.rect(g, 0.8, 0, 0.3, 0.8, 0.1); });
    g.fillStyle = ink(wool); D.ell(g, 0, 1.3, 1.3, 0.85);                                                            // 一團一團的毛
    g.fillStyle = ink(wool); many(g, () => { D.ell(g, -1.05, 1.05, 0.5, 0.5); D.ell(g, -1.0, 1.7, 0.5, 0.45); D.ell(g, -0.3, 2.05, 0.55, 0.42); D.ell(g, 0.5, 2.0, 0.55, 0.42); });
    g.fillStyle = ink('#f1e7d2', 'print'); many(g, () => { D.ell(g, -0.5, 1.2, 0.3, 0.16); D.ell(g, 0.35, 1.5, 0.3, 0.16); D.ell(g, -0.1, 0.85, 0.3, 0.14); });
  });
  J('ear', () => { g.fillStyle = ink(face); D.ell(g, 0.94, 2.1, 0.32, 0.15, 0.5); });
  J('head', () => {
    g.fillStyle = ink(face); D.ell(g, 1.42, 1.6, 0.6, 0.68);                                                         // 臉
    g.fillStyle = ink(wool); D.ell(g, 1.32, 2.22, 0.48, 0.28);                                                       // 頭上的一撮毛
    g.fillStyle = ink('#fffaf0', 'print'); D.ell(g, 1.52, 1.74, 0.15, 0.17);                                         // 眼白（臉很深，閉眼的那道線也要有它襯著）
    g.fillStyle = ink(C.pink, 'print'); D.ell(g, 1.74, 1.36, 0.14, 0.09);
  });
  J('eye', () => eyeDot(g, ink, 1.55, 1.72));
};
export const sheep = () => withDoll(piece(drawSheep, 4.0, 2.6, '小羊'), { id: 'sheep', s: 1 });

export const drawChicken = (g, ink) => {
  const body = '#e89a5a', dark = '#cf7d3e';
  J('legs', () => { g.fillStyle = ink(C.sun); many(g, () => { D.rect(g, -0.28, 0, 0.14, 0.5, 0.04); D.rect(g, 0.16, 0, 0.14, 0.5, 0.04); D.rect(g, -0.4, 0, 0.42, 0.12, 0.05); D.rect(g, 0.04, 0, 0.42, 0.12, 0.05); }); });
  J('tail', () => { g.fillStyle = ink(dark); D.poly(g, [[-0.5, 1.25], [-1.3, 2.05], [-1.05, 0.95]]); });
  J('body', () => { g.fillStyle = ink(body); D.ell(g, -0.05, 1.05, 0.95, 0.75); });
  J('head', () => {
    g.fillStyle = ink(C.roof); many(g, () => { D.ell(g, 0.48, 2.5, 0.17, 0.22); D.ell(g, 0.78, 2.48, 0.17, 0.22); });   // 雞冠
    g.fillStyle = ink(body); D.ell(g, 0.62, 1.92, 0.57, 0.56);
    g.fillStyle = ink(C.sun); D.poly(g, [[1.1, 2.04], [1.58, 1.88], [1.1, 1.74]]);                                   // 嘴
    g.fillStyle = ink(C.roof); D.ell(g, 1.04, 1.5, 0.13, 0.2);
    g.fillStyle = ink(C.pink, 'print'); D.ell(g, 0.56, 1.76, 0.14, 0.09);
  });
  J('eye', () => eyeDot(g, ink, 0.76, 2.02));
  J('wing', () => { g.fillStyle = ink('#f6d9b0', 'print'); D.ell(g, -0.2, 1.05, 0.52, 0.36, 0.2); });
};
export const chicken = () => withDoll(piece(drawChicken, 3.2, 3.0, '小雞'), { id: 'chicken', s: 1 });

// 三樣吃的（都畫得很大，一點就飛去給那隻動物吃）
export const carrot = () => piece((g, ink) => {
  g.fillStyle = ink('#6f9a5a'); many(g, () => { D.ell(g, -0.42, 2.2, 0.2, 0.55, 0.35); D.ell(g, 0.42, 2.2, 0.2, 0.55, -0.35); });
  g.fillStyle = ink('#7fae62'); D.ell(g, 0, 2.3, 0.22, 0.62);
  g.fillStyle = ink(ORANGE); D.poly(g, [[-0.74, 1.62], [-0.7, 1.15], [-0.5, 0.55], [-0.14, 0], [0.14, 0], [0.5, 0.55], [0.7, 1.15], [0.74, 1.62]]);
  g.fillStyle = ink(ORANGE); D.ell(g, 0, 1.62, 0.74, 0.3);
  g.fillStyle = ink('#d9722a', 'print'); many(g, () => { D.rect(g, -0.5, 1.25, 0.42, 0.07, 0.03); D.rect(g, 0.05, 0.9, 0.36, 0.07, 0.03); D.rect(g, -0.28, 0.55, 0.3, 0.07, 0.03); });
}, 2.0, 3.1, '紅蘿蔔');

export const grassBundle = () => piece((g, ink) => {
  g.fillStyle = ink('#5f9a6a'); many(g, () => { D.ell(g, -0.62, 1.55, 0.22, 0.85, 0.42); D.ell(g, 0.62, 1.55, 0.22, 0.85, -0.42); });
  g.fillStyle = ink('#7fae62'); many(g, () => { D.ell(g, -0.3, 1.7, 0.22, 0.9, 0.2); D.ell(g, 0.3, 1.7, 0.22, 0.9, -0.2); });
  g.fillStyle = ink('#a3b85a'); D.ell(g, 0, 1.8, 0.22, 0.95);
  g.fillStyle = ink('#7fae62'); D.poly(g, [[-0.8, 0], [0.8, 0], [0.36, 1.0], [-0.36, 1.0]]);
  g.fillStyle = ink('#5f9a6a', 'print'); many(g, () => { D.rect(g, -0.33, 0.05, 0.08, 0.8, 0.03); D.rect(g, 0.0, 0.05, 0.08, 0.8, 0.03); D.rect(g, 0.3, 0.05, 0.08, 0.8, 0.03); });
  g.fillStyle = ink(C.roof); D.rect(g, -0.5, 0.82, 1.0, 0.28, 0.12);
}, 2.3, 2.9, '一把草');

export const corn = () => piece((g, ink) => {
  g.fillStyle = ink(C.sun); D.ell(g, 0, 1.4, 0.58, 1.15);
  g.fillStyle = ink('#e3ac2e', 'print'); many(g, () => { for (let r = 0; r < 5; r++) for (let c = -1; c <= 1; c++) D.ell(g, c * 0.3 + (r % 2 ? 0.15 : 0), 1.35 + r * 0.24, 0.09, 0.08); });
  g.fillStyle = ink('#7fae62'); many(g, () => { D.ell(g, -0.5, 0.8, 0.36, 0.9, 0.38); D.ell(g, 0.5, 0.8, 0.36, 0.9, -0.38); });
  g.fillStyle = ink('#5f9a6a'); D.rect(g, -0.3, 0, 0.6, 0.5, 0.16);
}, 2.2, 2.7, '玉米');

// 動物住的小木屋（背景）
export const hutch = () => piece((g, ink) => {
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -2.2, 0, 4.4, 2.7, 0.15);
  g.fillStyle = ink(WOOD, 'print'); many(g, () => { for (let i = 0; i < 3; i++) D.rect(g, -2.2, 0.6 + i * 0.7, 4.4, 0.07); });
  g.fillStyle = ink('#8a5a3a', 'print'); many(g, () => { D.rect(g, -0.7, 0, 1.4, 1.3); D.ell(g, 0, 1.3, 0.7, 0.55); });         // 門洞
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, 1.05, 1.3, 0.75, 0.75, 0.15);
  g.fillStyle = ink(C.pane, 'print'); D.rect(g, 1.17, 1.42, 0.51, 0.51, 0.08);
  g.fillStyle = ink(C.roof); D.poly(g, [[-2.7, 2.55], [2.7, 2.55], [1.9, 4.1], [-1.9, 4.1]]);
  g.fillStyle = ink(C.roofDark, 'print'); many(g, () => { for (let r = 0; r < 2; r++) for (let i = -3; i <= 3; i++) { const y = 3.0 + r * 0.6, px = i * 0.7 + (r ? 0.35 : 0); if (Math.abs(px) < 2.3 - r * 0.4) D.ell(g, px, y, 0.28, 0.16); } });
}, 5.6, 4.3, '小木屋', 50);

// 圍欄（背景）：一條橫桿、五根木樁
export const penFence = () => piece((g, ink) => {
  g.fillStyle = ink(WOOD); D.rect(g, -2.3, 0.8, 4.6, 0.3, 0.1);
  g.fillStyle = ink(WOOD_LIGHT); many(g, () => { for (let i = 0; i < 5; i++) { const px = -1.84 + i * 0.92; D.rect(g, px - 0.2, 0, 0.4, 1.4, 0.12); D.ell(g, px, 1.4, 0.2, 0.2); } });
}, 4.8, 1.8, '圍欄');

// ---- 午睡 ------------------------------------------------------------------------------------------------------------
// 睡在小床上的（從旁邊看）：床墊、被子、枕頭上露出一顆頭，眼睛閉著。who = 'bear' 小熊，或任何一個同學的 id（'rabbit'、'koala'…，friends.js 的 CLASSMATE_IDS；
// 午睡那一站「每次進來換人睡」的位置就是叫這個：make: (k) => day.sleeper(k)）
const SLEEPER_NAMES = { rabbit: '兔子', cat: '貓', ...Object.fromEntries(CLASSMATES.map((row) => [row.id, row.animal])) };
// 三層分開寫，骨架的零件圖（dolls.js）也是叫這三個：被子會一起一伏、頭會輕輕動。
export const sleeperBed = (g, ink, who) => {                                                                       // 床墊、枕頭
  g.fillStyle = ink(who === 'bear' ? '#8fbfe0' : '#8fc7c2'); D.rect(g, -2.15, 0, 4.3, 0.62, 0.22);
  g.fillStyle = ink('#fffaf0'); D.ell(g, -1.4, 0.82, 0.78, 0.36);
};
export const sleeperHead = (g, ink, who) => {
  const k = 0.0028;
  g.save(); g.translate(-1.3, 1.34); g.rotate(0.14); g.scale(k, -k); g.translate(-512, -378);
  if (who === 'bear') {                                                                                            // 小熊的頭跟 App 的是同一份畫法（bear.js），縮小、歪一點躺在枕頭上
    const B = bearInks(ink);
    drawEar(g, B, 'l'); drawEar(g, B, 'r'); drawHead(g, B);
    drawEye(g, B, 'l', 'sleep'); drawEye(g, B, 'r', 'sleep'); drawMouth(g, B, 'sleep');
  } else {                                                                                                         // 同學的頭跟場景裡站著的那隻是同一份畫法（friends.js），耳朵照各自的角度往兩邊倒（兔子 42 度）
    const F = friendInkSet(who, ink);
    drawSleepHead(g, who, F.colors, F.acc);
  }
  g.restore();
};
export const sleeperQuilt = (g, ink, who) => {                                                                      // 被子
  g.fillStyle = ink(who === 'bear' ? C.pink : C.sun); many(g, () => { D.ell(g, 0.35, 0.95, 1.5, 0.75); D.rect(g, -0.75, 0.4, 2.8, 0.6, 0.25); });
  g.fillStyle = ink(who === 'bear' ? C.cream : '#fffaf0', 'print'); many(g, () => { for (const [x, y] of [[-0.3, 1.05], [0.4, 1.35], [1.1, 1.0], [0.3, 0.7], [1.45, 0.62], [-0.45, 0.62]]) D.ell(g, x, y, 0.1, 0.1); });
};
export const sleeper = (who) => {
  if (who !== 'bear' && !FRIENDS[who]) throw new Error('day.sleeper：沒有這個同學 ' + who);
  return withDoll(piece((g, ink) => { sleeperBed(g, ink, who); sleeperHead(g, ink, who); sleeperQuilt(g, ink, who); },
    4.5, who === 'bear' ? 2.7 : 3.2, who === 'bear' ? '睡覺的小熊' : '睡覺的' + (SLEEPER_NAMES[who] || who)), { id: who + 'sleep', s: 1 });
};
export const sleepingBear = () => sleeper('bear');
export const sleepingRabbit = () => sleeper('rabbit');

// 一疊枕頭
export const pillows = () => piece((g, ink) => {
  g.fillStyle = ink(C.sky); D.rect(g, -1.15, 0, 2.3, 0.78, 0.36);
  g.fillStyle = ink(C.pink); D.rect(g, -1.0, 0.66, 2.1, 0.78, 0.36);
  g.fillStyle = ink(C.sun); D.rect(g, -1.1, 1.32, 2.0, 0.78, 0.36);
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.ell(g, -0.5, 0.4, 0.1, 0.1); D.ell(g, 0.5, 0.4, 0.1, 0.1); D.ell(g, 0.05, 1.05, 0.1, 0.1); D.ell(g, -0.6, 1.72, 0.1, 0.1); D.ell(g, 0.35, 1.72, 0.1, 0.1); });
}, 2.6, 2.3, '枕頭');

// 立燈（點了關燈／開燈）
export const floorLamp = () => piece((g, ink) => {
  g.fillStyle = ink(C.trunk); D.rect(g, -0.08, 0.1, 0.16, 3.0, 0.05);
  g.fillStyle = ink(C.trunk); D.rect(g, -0.62, 0, 1.24, 0.26, 0.12);
  g.fillStyle = ink(C.sun); D.poly(g, [[-0.9, 2.9], [0.9, 2.9], [0.55, 4.15], [-0.55, 4.15]]);
  g.fillStyle = ink('#ffe9a0', 'print'); D.poly(g, [[-0.82, 3.05], [0.82, 3.05], [0.76, 3.28], [-0.76, 3.28]]);
}, 2.0, 4.3, '立燈');

// 小夜燈：一顆星星站在小底座上
export const nightLight = () => piece((g, ink) => {
  g.fillStyle = ink(C.teal); many(g, () => { D.rect(g, -0.62, 0, 1.24, 0.4, 0.14); D.rect(g, -0.14, 0.3, 0.28, 0.6, 0.06); });   // 底座和一小根柱子（星星的尖角碰不到底座，沒有柱子底座會被丟掉）
  const pts = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.5 : 1.02; pts.push([Math.cos(a) * r, 1.28 + Math.sin(a) * r]); }
  g.fillStyle = ink('#ffe07a'); D.poly(g, pts);
  g.fillStyle = ink('#fff3c0', 'print'); D.ell(g, 0, 1.25, 0.42, 0.4);
  g.fillStyle = ink(C.ink, 'print'); many(g, () => { D.ell(g, -0.17, 1.3, 0.09, 0.03); D.ell(g, 0.17, 1.3, 0.09, 0.03); });
  g.fillStyle = ink(C.pink, 'print'); many(g, () => { D.ell(g, -0.28, 1.14, 0.08, 0.05); D.ell(g, 0.28, 1.14, 0.08, 0.05); });
}, 2.2, 2.4, '小夜燈');

// 窗簾（掛在牆上那扇窗前面，float）：closed = false 是拉開的（兩邊各一束），true 是拉上的
export const curtains = ({ closed = false } = {}) => piece((g, ink) => {
  const col = '#9aa7dc', fold = '#8492cc';
  if (closed) {
    g.fillStyle = ink(col); D.rect(g, -2.45, 3.05, 4.9, 3.4, 0.12);
    g.fillStyle = ink(fold, 'print'); many(g, () => { for (let i = 0; i < 6; i++) D.rect(g, -2.05 + i * 0.8, 3.2, 0.1, 3.0, 0.05); });
    g.fillStyle = ink('#fff3c0', 'print'); many(g, () => { for (const [x, y] of [[-1.6, 5.4], [-0.4, 4.3], [0.8, 5.6], [1.7, 4.0], [-1.3, 3.7]]) D.ell(g, x, y, 0.12, 0.12); });
  } else {
    g.fillStyle = ink(col); D.poly(g, [[-2.45, 6.4], [-1.15, 6.4], [-1.75, 3.05], [-2.45, 3.05]]);
    g.fillStyle = ink(col); D.poly(g, [[2.45, 6.4], [1.15, 6.4], [1.75, 3.05], [2.45, 3.05]]);
    g.fillStyle = ink(fold, 'print'); many(g, () => { D.rect(g, -2.1, 3.2, 0.1, 3.0, 0.05); D.rect(g, 2.0, 3.2, 0.1, 3.0, 0.05); });
    g.fillStyle = ink(C.sun); many(g, () => { D.rect(g, -2.5, 4.25, 0.95, 0.24, 0.1); D.rect(g, 1.55, 4.25, 0.95, 0.24, 0.1); });   // 綁帶
  }
  g.fillStyle = ink(WOOD); D.rect(g, -2.7, 6.3, 5.4, 0.24, 0.12);                                                    // 窗簾桿
  g.fillStyle = ink(WOOD); many(g, () => { D.ell(g, -2.7, 6.42, 0.2, 0.2); D.ell(g, 2.7, 6.42, 0.2, 0.2); });
}, 6.0, 6.8, closed ? '窗簾（拉上）' : '窗簾');

// ---- 吃點心 ----------------------------------------------------------------------------------------------------------
export const TABLE_TOP = 1.5;       // 桌面的高度：桌上的東西都畫在這個高度以上（擺的時候 float: true，放在桌子前面一點點）

export const snackTable = () => piece((g, ink) => {
  g.fillStyle = ink(WOOD); many(g, () => { D.rect(g, -2.75, 0, 0.34, 1.3, 0.1); D.rect(g, 2.41, 0, 0.34, 1.3, 0.1); });
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -3.1, 1.18, 6.2, 0.36, 0.14);
  g.fillStyle = ink(C.pink, 'print'); D.rect(g, -2.4, 1.3, 4.8, 0.12, 0.05);
}, 6.5, 1.7, '點心桌');

// 水果盤：empty = true 是吃光的空盤
// y：盤子底在多高（預設在桌面上；野餐是放在地上的墊子上，給 0）；s：放大幾倍
export const fruitPlate = ({ empty = false, y = TABLE_TOP, s = 1 } = {}) => piece((g, ink) => {
  g.scale(s, s);
  if (!empty) {
    g.fillStyle = ink(C.sun); D.ell(g, 0.05, y + 1.45, 0.78, 0.26, 0.25);                                          // 香蕉
    g.fillStyle = ink(C.roof); D.ell(g, -0.48, y + 0.78, 0.52, 0.52);                                               // 蘋果
    g.fillStyle = ink(ORANGE); D.ell(g, 0.5, y + 0.74, 0.48, 0.48);                                                 // 橘子
    g.fillStyle = ink('#7fae62', 'print'); D.ell(g, -0.38, y + 1.3, 0.16, 0.08, 0.5);
    g.fillStyle = ink('#fffaf0', 'print'); many(g, () => { D.ell(g, -0.66, y + 0.95, 0.1, 0.13); D.ell(g, 0.34, y + 0.9, 0.09, 0.12); });
  }
  g.fillStyle = ink(C.sky); D.rect(g, -1.15, y + 0.02, 2.3, 0.34, 0.17);
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.85, y + 0.14, 1.7, 0.08, 0.04);
  if (empty) { g.fillStyle = ink(C.roof, 'print'); D.ell(g, -0.3, y + 0.42, 0.07, 0.05); g.fillStyle = ink(ORANGE, 'print'); D.ell(g, 0.35, y + 0.42, 0.07, 0.05); }
}, 2.6 * s, (y + 1.9) * s, empty ? '空盤' : '水果盤');

// 牛奶杯（插著吸管）
export const milk = () => piece((g, ink) => {
  const y = TABLE_TOP;
  g.fillStyle = ink(C.roof); D.poly(g, [[0.12, y + 1.2], [0.3, y + 1.2], [0.62, y + 2.1], [0.44, y + 2.1]]);          // 吸管
  g.fillStyle = ink(C.sky); D.poly(g, [[-0.52, y], [0.52, y], [0.66, y + 1.4], [-0.66, y + 1.4]]);
  g.fillStyle = ink('#fffaf0'); D.ell(g, 0, y + 1.4, 0.66, 0.14);
  g.fillStyle = ink('#fffaf0', 'print'); D.rect(g, -0.4, y + 0.4, 0.8, 0.5, 0.12);
  g.fillStyle = ink(C.sky, 'print'); D.ell(g, 0, y + 0.65, 0.14, 0.14);
}, 1.7, TABLE_TOP + 2.3, '牛奶');

// 餐車（老師旁邊，背景）：上面一層放三樣吃的，下面一層放一疊碗。車上的東西畫在 CART_TOP 以上（float，放在餐車前面一點點）
export const CART_TOP = 1.5;      // 不能再高：再高車上的東西會疊到牆上那扇窗（青菜跟窗外的小山糊在一起）
export const foodCart = () => piece((g, ink) => {
  g.fillStyle = ink('#f3dcb4'); D.rect(g, -2.6, 0.5, 5.2, 0.9);                                                      // 兩層中間先鋪一塊淡色：不鋪的話這個被圍起來的洞會是一塊白紙
  g.fillStyle = ink(C.trunk); many(g, () => { D.ell(g, -2.35, 0.24, 0.24, 0.24); D.ell(g, 2.35, 0.24, 0.24, 0.24); });                 // 輪子
  g.fillStyle = ink(WOOD); many(g, () => { D.rect(g, -2.72, 0.28, 0.3, 1.1, 0.1); D.rect(g, 2.42, 0.28, 0.3, 1.1, 0.1); });           // 兩邊的柱子
  g.fillStyle = ink(WOOD_LIGHT); D.rect(g, -2.85, 0.42, 5.7, 0.26, 0.12);                                            // 下層
  g.fillStyle = ink(C.sky); many(g, () => { D.rect(g, -1.5, 0.66, 1.3, 0.17, 0.07); D.rect(g, -1.42, 0.8, 1.14, 0.17, 0.07); D.rect(g, -1.34, 0.94, 0.98, 0.17, 0.07); });   // 一疊碗
  g.fillStyle = ink(C.pink); D.rect(g, 0.35, 0.66, 1.2, 0.46, 0.14);                                                 // 一個小鍋
  g.fillStyle = ink(C.roof, 'print'); D.rect(g, 0.8, 1.08, 0.3, 0.08, 0.04);
  g.fillStyle = ink(C.teal); D.rect(g, -3.0, 1.24, 6.0, 0.28, 0.13);                                                 // 上層
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -2.6, 1.35, 5.2, 0.07, 0.03);
}, 6.3, 1.7, '餐車');

// 一碗飯
export const riceBowl = () => piece((g, ink) => {
  const y = CART_TOP;
  g.fillStyle = ink('#ffffff'); D.ell(g, 0, y + 0.85, 0.82, 0.78);                                                   // 尖尖的一碗白飯
  g.fillStyle = ink('#e3d9c2', 'print'); many(g, () => { for (const [x, yy, r] of [[-0.35, 1.2, 0.5], [0.1, 1.38, -0.3], [0.4, 1.12, 0.6], [-0.1, 1.05, 0], [-0.5, 0.98, -0.5]]) D.ell(g, x, y + yy, 0.1, 0.035, r); });
  g.fillStyle = ink(C.sky); many(g, () => { D.poly(g, [[-0.95, y + 0.85], [0.95, y + 0.85], [0.6, y + 0.12], [-0.6, y + 0.12]]); D.rect(g, -0.42, y, 0.84, 0.2, 0.08); });   // 碗
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.7, y + 0.6, 1.4, 0.09, 0.04);
}, 2.1, CART_TOP + 1.8, '白飯');

// 一碗麵（插著筷子）
export const noodleBowl = () => piece((g, ink) => {
  const y = CART_TOP;
  g.fillStyle = ink(WOOD); many(g, () => { D.poly(g, [[0.2, y + 0.9], [0.36, y + 0.9], [0.86, y + 1.78], [0.72, y + 1.84]]); D.poly(g, [[0.44, y + 0.9], [0.6, y + 0.9], [1.0, y + 1.6], [0.88, y + 1.68]]); });   // 筷子
  g.fillStyle = ink('#f6d36b'); D.ell(g, 0, y + 0.88, 0.84, 0.56);                                                   // 麵
  g.fillStyle = ink('#e5b647', 'print'); many(g, () => { D.ell(g, -0.3, y + 1.18, 0.34, 0.05, 0.25); D.ell(g, 0.1, y + 1.28, 0.34, 0.05, -0.2); D.ell(g, -0.05, y + 1.06, 0.4, 0.05, 0.1); });
  g.fillStyle = ink('#7fae62', 'print'); many(g, () => { D.ell(g, -0.4, y + 1.0, 0.09, 0.06); D.ell(g, 0.3, y + 1.12, 0.09, 0.06); D.ell(g, -0.05, y + 1.33, 0.09, 0.06); });   // 蔥花
  g.fillStyle = ink(C.roof); many(g, () => { D.poly(g, [[-0.98, y + 0.88], [0.98, y + 0.88], [0.6, y + 0.12], [-0.6, y + 0.12]]); D.rect(g, -0.42, y, 0.84, 0.2, 0.08); });  // 碗
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.72, y + 0.62, 1.44, 0.09, 0.04);
}, 2.3, CART_TOP + 2.0, '麵');

// 一盤青菜（三朵花椰菜，旁邊兩片紅蘿蔔）
export const vegPlate = () => piece((g, ink) => {
  const y = CART_TOP;
  g.fillStyle = ink('#8fbb6e'); D.rect(g, -0.5, y + 0.2, 1.0, 0.6);                                                  // 三根梗中間先鋪滿，不然縫會是白的
  g.fillStyle = ink('#a3c77a'); many(g, () => { D.rect(g, -0.62, y + 0.2, 0.26, 0.7, 0.08); D.rect(g, -0.13, y + 0.2, 0.26, 0.9, 0.08); D.rect(g, 0.36, y + 0.2, 0.26, 0.7, 0.08); });   // 梗
  g.fillStyle = ink('#5f9a6a'); many(g, () => { D.ell(g, -0.52, y + 1.05, 0.44, 0.4); D.ell(g, 0, y + 1.3, 0.48, 0.44); D.ell(g, 0.52, y + 1.05, 0.44, 0.4); });                       // 花
  g.fillStyle = ink('#7fae62', 'print'); many(g, () => { D.ell(g, -0.6, y + 1.15, 0.14, 0.12); D.ell(g, -0.05, y + 1.45, 0.15, 0.13); D.ell(g, 0.5, y + 1.18, 0.14, 0.12); D.ell(g, 0.2, y + 1.2, 0.1, 0.09); });
  g.fillStyle = ink(ORANGE); many(g, () => { D.ell(g, -0.92, y + 0.42, 0.22, 0.2); D.ell(g, 0.92, y + 0.42, 0.22, 0.2); });                                                              // 紅蘿蔔片
  g.fillStyle = ink(C.pink); D.rect(g, -1.15, y + 0.02, 2.3, 0.32, 0.16);                                             // 盤子
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.85, y + 0.13, 1.7, 0.08, 0.04);
}, 2.5, CART_TOP + 1.95, '青菜');

// 摺成三角形的餐巾
export const napkin = () => piece((g, ink) => {
  const y = TABLE_TOP;
  g.fillStyle = ink(C.pink); D.poly(g, [[-0.85, y], [0.85, y], [0, y + 1.75]]);
  g.fillStyle = ink('#fffaf0'); D.poly(g, [[-0.55, y + 0.14], [0.55, y + 0.14], [0, y + 1.3]]);
  g.fillStyle = ink(C.pink, 'print'); D.ell(g, 0, y + 0.5, 0.13, 0.13);
}, 2.0, TABLE_TOP + 1.9, '餐巾');
