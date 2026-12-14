// 首頁「街上」的建築和招牌（2026-12-14 場景式首頁第二階段）：出了家門之後選要去哪裡。
// 每一棟的主色用「進去之後第一眼看到的顏色」：博物館是入口大廳的米白石牆、三間小店是照顧小熊那三個房間的櫃子色、
// 公園是管狀溜滑梯的綠、工地是挖土機卡片的黃。房子、幼稚園、滑步車、小汽車、貓是別的檔已經有的，這裡不重畫。
// 畫法的規則跟 props.js 開頭寫的一樣：只描最外面一圈、每一塊都要碰到、同色不重疊的用 many()。
import { C, D, many, piece } from './props.js';

const R = 60;
const WHITE = '#fffdf6', INK = '#3a2412';
const stroke = (g, col, w, draw) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); draw(); g.stroke(); g.restore(); };

// ---- 博物館 ------------------------------------------------------------------------------------------------------
const STONE = '#f5eddd', STONE_DARK = '#e6d8bd', CORNICE = '#ead9b8', ARCH = '#e9d7b4', FOSSIL = '#b8946a', CARPET = '#e58f7c';

/** 博物館的正面：米白的石牆、四根壁柱、三角山牆上一塊圓牌，正中間一道高拱門，裡面看得到一隻長脖子恐龍的骨架影子。 */
export const museum = () => piece((g, ink) => {
  const W = 5.6;
  g.fillStyle = ink(STONE_DARK); D.rect(g, -W / 2 - 0.3, 0, W + 0.6, 0.42, 0.1);                                     // 石階
  g.fillStyle = ink(STONE); D.rect(g, -W / 2, 0.3, W, 4.3, 0.1);                                                      // 牆
  g.fillStyle = ink(CORNICE); D.rect(g, -W / 2 - 0.25, 4.45, W + 0.5, 0.5, 0.12);                                     // 簷口
  g.fillStyle = ink(STONE); D.poly(g, [[-W / 2 - 0.05, 4.9], [W / 2 + 0.05, 4.9], [0, 6.25]]);                        // 三角山牆
  g.fillStyle = ink(CORNICE, 'print'); D.ell(g, 0, 5.38, 0.36, 0.36);
  g.fillStyle = ink(FOSSIL, 'print'); D.ell(g, 0, 5.38, 0.2, 0.2);
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { for (const x of [-2.5, -1.75, 1.35, 2.1]) D.rect(g, x, 0.42, 0.4, 4.0, 0.08); });   // 壁柱
  g.fillStyle = ink(CORNICE, 'print'); many(g, () => { for (const x of [-2.5, -1.75, 1.35, 2.1]) { D.rect(g, x - 0.06, 0.42, 0.52, 0.16); D.rect(g, x - 0.06, 4.2, 0.52, 0.16); } });
  g.fillStyle = ink(ARCH, 'print'); many(g, () => { D.rect(g, -1.05, 0.42, 2.1, 2.3); D.ell(g, 0, 2.72, 1.05, 1.0); });   // 拱門裡面
  g.fillStyle = ink(FOSSIL, 'print');                                                                                  // 恐龍的影子：身體、四隻腳、尾巴、長脖子、頭
  many(g, () => { D.ell(g, -0.12, 1.5, 0.58, 0.36); D.rect(g, -0.5, 0.55, 0.2, 0.85, 0.08); D.rect(g, 0.08, 0.55, 0.2, 0.85, 0.08); });
  D.poly(g, [[-0.55, 1.68], [-0.98, 0.95], [-0.5, 1.3]]);
  D.poly(g, [[0.2, 1.6], [0.48, 1.62], [0.66, 2.9], [0.44, 2.94]]);
  D.ell(g, 0.68, 3.0, 0.27, 0.17, 0.2);
  g.fillStyle = ink(CARPET, 'print'); D.rect(g, -0.62, 0, 1.24, 0.42);                                                // 紅地毯
}, 6.4, 6.4, '博物館', R);

// ---- 三間小店（看醫生、看牙醫、剪頭髮）------------------------------------------------------------------------------
// 顏色跟 props-care.js 的 ROOMS 同一組（牆、櫃子色、櫃子的深色、下半截），進去之後的房間就是這個顏色
const SHOPS = {
  doctor: { name: '診所', wall: '#eef6e6', main: '#7fcdb0', dark: '#58ab8f', band: '#bfe3cf' },
  dentist: { name: '牙醫', wall: '#eaf4fb', main: '#8cc6e8', dark: '#5fa5cf', band: '#bcdcf0' },
  hair: { name: '理髮店', wall: '#f6ecf8', main: '#c3a6e6', dark: '#9d7fc9', band: '#dcc6ee' },
};
const GLASS = '#e3f5fb';
const SIGNS = {
  doctor(g, ink, x, y) {                                                                                               // 一顆紅心，外面繞著聽診器（不用紅十字）
    stroke(g, ink('#58ab8f', 'print'), 0.09, () => { g.moveTo(x - 0.36, y + 0.3); g.quadraticCurveTo(x - 0.5, y - 0.42, x, y - 0.42); g.quadraticCurveTo(x + 0.5, y - 0.42, x + 0.36, y + 0.3); });
    g.fillStyle = ink('#58ab8f', 'print'); D.ell(g, x, y - 0.42, 0.11, 0.11);
    g.fillStyle = ink('#ff7d6e', 'print'); many(g, () => { D.ell(g, x - 0.12, y + 0.1, 0.15, 0.14); D.ell(g, x + 0.12, y + 0.1, 0.15, 0.14); });
    D.poly(g, [[x - 0.26, y + 0.04], [x + 0.26, y + 0.04], [x, y - 0.26]]);
  },
  dentist(g, ink, x, y) {                                                                                              // 一顆大牙齒
    g.fillStyle = ink('#bcdcf0', 'print'); D.ell(g, x, y, 0.52, 0.52);
    g.fillStyle = ink(WHITE, 'print'); many(g, () => { D.ell(g, x, y + 0.1, 0.34, 0.26); });
    many(g, () => { D.ell(g, x - 0.17, y - 0.16, 0.13, 0.24, 0.15); D.ell(g, x + 0.17, y - 0.16, 0.13, 0.24, -0.15); });
  },
  hair(g, ink, x, y) {                                                                                                 // 一把剪刀
    g.fillStyle = ink('#9aa7b4', 'print'); D.poly(g, [[x - 0.2, y - 0.14], [x - 0.08, y - 0.2], [x + 0.36, y + 0.4], [x + 0.28, y + 0.44]]); D.poly(g, [[x + 0.2, y - 0.14], [x + 0.08, y - 0.2], [x - 0.36, y + 0.4], [x - 0.28, y + 0.44]]);
    g.fillStyle = ink('#9d7fc9', 'print'); many(g, () => { D.ell(g, x - 0.2, y - 0.28, 0.17, 0.17); D.ell(g, x + 0.2, y - 0.28, 0.17, 0.17); });
    g.fillStyle = ink(WHITE, 'print'); many(g, () => { D.ell(g, x - 0.2, y - 0.28, 0.08, 0.08); D.ell(g, x + 0.2, y - 0.28, 0.08, 0.08); });
  },
};

/** 一間小店：牆、遮雨棚、正中間一扇門、兩邊各一扇小窗，屋頂上立著一塊圓招牌。kind: 'doctor'｜'dentist'｜'hair'。 */
export const shop = (kind) => {
  const k = SHOPS[kind];
  if (!k) throw new Error('props-town.js 沒有這種店：' + kind);
  return piece((g, ink) => {
    const W = 3.0;
    g.fillStyle = ink(k.wall); D.rect(g, -W / 2, 0, W, 3.4, 0.14);
    g.fillStyle = ink(k.band, 'print'); D.rect(g, -W / 2, 0, W, 0.42);
    g.fillStyle = ink(k.main); D.rect(g, -W / 2 - 0.14, 3.2, W + 0.28, 0.5, 0.16);                                    // 屋頂的邊
    g.fillStyle = ink(k.dark); D.ell(g, 0, 4.2, 0.8, 0.8);                                                             // 圓招牌
    g.fillStyle = ink(WHITE, 'print'); D.ell(g, 0, 4.2, 0.64, 0.64);
    SIGNS[kind](g, ink, 0, 4.2);
    g.fillStyle = ink(k.main, 'print'); D.poly(g, [[-W / 2 + 0.3, 3.0], [W / 2 - 0.3, 3.0], [W / 2 - 0.08, 2.5], [-W / 2 + 0.08, 2.5]]);   // 遮雨棚
    many(g, () => { for (let i = 0; i < 5; i++) D.ell(g, -W / 2 + 0.36 + i * 0.57, 2.5, 0.28, 0.17); });
    g.fillStyle = ink(WHITE, 'print'); many(g, () => { for (let i = 0; i < 2; i++) D.poly(g, [[-0.7 + i * 1.02, 3.0], [-0.32 + i * 1.02, 3.0], [-0.36 + i * 1.12, 2.5], [-0.78 + i * 1.12, 2.5]]); });
    g.fillStyle = ink(k.dark, 'print'); D.rect(g, -0.52, 0, 1.04, 1.95, 0.14);                                         // 門
    g.fillStyle = ink(GLASS, 'print'); D.rect(g, -0.34, 0.95, 0.68, 0.78, 0.1);
    g.fillStyle = ink(WHITE, 'print'); D.ell(g, 0.33, 0.75, 0.07, 0.07);
    g.fillStyle = ink(GLASS, 'print'); D.rect(g, 0.72, 0.85, 0.56, 1.2, 0.1);                                          // 右邊的窗
    if (kind === 'hair') {                                                                                             // 理髮店左邊是一根紅白藍的理髮柱
      g.fillStyle = ink(WHITE, 'print'); D.rect(g, -1.24, 0.6, 0.44, 1.6, 0.2);
      g.save(); g.beginPath(); g.roundRect(-1.24, 0.6, 0.44, 1.6, 0.2); g.clip();
      g.fillStyle = ink('#ff7d6e', 'print'); many(g, () => { for (const y of [0.75, 1.45, 2.15]) D.poly(g, [[-1.28, y], [-0.76, y + 0.3], [-0.76, y + 0.5], [-1.28, y + 0.2]]); });
      g.fillStyle = ink('#7fb8ee', 'print'); many(g, () => { for (const y of [0.4, 1.1, 1.8]) D.poly(g, [[-1.28, y], [-0.76, y + 0.3], [-0.76, y + 0.5], [-1.28, y + 0.2]]); });
      g.restore();
      g.fillStyle = ink(k.dark, 'print'); many(g, () => { D.rect(g, -1.3, 0.5, 0.56, 0.16, 0.06); D.rect(g, -1.3, 2.16, 0.56, 0.16, 0.06); });
    } else {
      g.fillStyle = ink(GLASS, 'print'); D.rect(g, -1.28, 0.85, 0.56, 1.2, 0.1);
    }
  }, 3.4, 5.1, k.name, R);
};

// ---- 公園的入口 ----------------------------------------------------------------------------------------------------
const HEDGE = '#a9d79c', HEDGE_DARK = '#8fc986', TUBE_GREEN = '#7fd36c', TUBE_DARK = '#5fb957', TUBE_IN = '#3f8f49';   // 管子的顏色跟 props-park.js 的同一組
const PARK_WOOD = '#c98f58';

/** 公園：一排矮樹籬、一道木頭拱門（招牌上一棵小樹），左邊一棵開花的樹，右邊是那座綠色管狀溜滑梯的出口。 */
export const park = () => piece((g, ink) => {
  g.fillStyle = ink('#d5ecc0'); D.rect(g, -2.7, 0, 5.2, 3.0, 0.3);                                                     // 後面墊一塊草地色的紙：不然樹、柱子、管子中間圍出來的洞會變成白的
  g.fillStyle = ink(C.trunk); D.rect(g, -2.55, 0.6, 0.34, 1.9, 0.1);                                                   // 開花的樹
  g.fillStyle = ink('#f7b9c4'); many(g, () => { D.ell(g, -2.4, 3.1, 1.15, 1.05); });
  g.fillStyle = ink('#f2a3a8', 'print'); many(g, () => { for (const [x, y] of [[-2.9, 3.3], [-2.2, 3.6], [-1.9, 2.8], [-2.7, 2.6]]) D.ell(g, x, y, 0.16, 0.14); });
  g.fillStyle = ink(TUBE_GREEN); D.poly(g, [[2.5, 4.3], [3.3, 4.3], [2.5, 1.1], [1.55, 1.3]]);                         // 溜滑梯的管子（從右上斜下來）
  g.fillStyle = ink(TUBE_DARK, 'print'); many(g, () => { for (const t of [0.25, 0.5, 0.75]) D.ell(g, 2.9 - t * 0.85, 4.3 - t * 3.1, 0.46, 0.07, -0.25); });
  g.fillStyle = ink(PARK_WOOD); many(g, () => { D.rect(g, -1.15, 0, 0.32, 3.0, 0.08); D.rect(g, 0.83, 0, 0.32, 3.0, 0.08); });   // 拱門的兩根柱子
  g.fillStyle = ink('#d5ecc0', 'print'); D.rect(g, -0.83, 0, 1.66, 2.8);                                               // 門裡面：草地
  g.fillStyle = ink('#f8eedb', 'print'); D.poly(g, [[-0.5, 0], [0.5, 0], [0.22, 1.5], [-0.22, 1.5]]);                  // 一條小路
  g.fillStyle = ink('#6fb86a'); D.rect(g, -1.5, 2.7, 3.0, 0.9, 0.42);                                                  // 拱門上的招牌
  g.fillStyle = ink(WHITE, 'print'); D.ell(g, 0, 3.22, 0.3, 0.26); D.rect(g, -0.05, 2.84, 0.1, 0.3);                   // 招牌上的小樹
  g.fillStyle = ink(HEDGE); many(g, () => { D.rect(g, -3.3, 0, 2.3, 1.15, 0.5); D.rect(g, 1.0, 0, 2.5, 1.15, 0.5); });  // 兩邊的樹籬
  g.fillStyle = ink(HEDGE_DARK, 'print'); many(g, () => { for (const [x, y] of [[-2.8, 0.6], [-2.0, 0.8], [-1.4, 0.45], [2.9, 0.5]]) D.ell(g, x, y, 0.2, 0.14); });
  g.fillStyle = ink(TUBE_GREEN); D.ell(g, 1.95, 1.05, 0.86, 0.76, 0.3);                                                // 管子的出口那一圈
  g.fillStyle = ink(TUBE_DARK, 'print'); D.ell(g, 1.92, 1.03, 0.68, 0.58, 0.3);
  g.fillStyle = ink(TUBE_IN, 'print'); D.ell(g, 1.94, 1.04, 0.54, 0.45, 0.3);
}, 7.0, 4.5, '公園', R);

// ---- 工地 ----------------------------------------------------------------------------------------------------------
const DIG = { body: '#ffd24a', dark: '#f2bf3d', arm: '#7a6a60', track: '#6b5a52', wheel: '#a8978c', dirt: '#c99a6b', dirtLight: '#ddb588', dirtDark: '#b5845a' };

/** 工地：一堆土、一台黃色的挖土機（手臂舉高、鏟斗裡有土）、一段橘白相間的圍欄。 */
export const site = () => piece((g, ink) => {
  g.fillStyle = ink(DIG.dirt); D.ell(g, -2.3, 0.05, 1.7, 1.5);                                                         // 土堆
  g.fillStyle = ink(DIG.dirtLight, 'print'); D.ell(g, -2.6, 0.85, 0.7, 0.38);
  g.fillStyle = ink(DIG.dirtDark, 'print'); many(g, () => { for (const [x, y] of [[-1.6, 0.4], [-3.1, 0.35], [-2.2, 0.3], [-1.9, 0.9]]) D.ell(g, x, y, 0.09, 0.07); });
  stroke(g, ink(DIG.arm), 0.42, () => { g.moveTo(-0.3, 1.9); g.lineTo(-1.5, 4.15); g.lineTo(-2.75, 3.1); });           // 大臂、小臂
  g.fillStyle = ink(DIG.body); D.poly(g, [[-3.25, 3.25], [-2.4, 3.3], [-2.35, 2.5], [-3.0, 2.3]]);                     // 鏟斗
  g.fillStyle = ink(DIG.dirt); D.ell(g, -2.85, 3.32, 0.42, 0.24);                                                      // 鏟斗裡的土
  g.fillStyle = ink(DIG.dark, 'print'); many(g, () => { D.ell(g, -0.3, 1.9, 0.2, 0.2); D.ell(g, -1.5, 4.15, 0.2, 0.2); D.ell(g, -2.75, 3.1, 0.16, 0.16); });   // 關節
  g.fillStyle = ink(DIG.track); D.rect(g, -1.2, 0, 3.0, 0.8, 0.4);                                                     // 履帶
  g.fillStyle = ink(DIG.wheel, 'print'); many(g, () => { for (const x of [-0.75, 0.3, 1.35]) D.ell(g, x, 0.4, 0.22, 0.22); });
  g.fillStyle = ink(DIG.body); D.rect(g, -0.9, 0.72, 2.5, 1.2, 0.24);                                                  // 車身
  g.fillStyle = ink(DIG.dark, 'print'); D.rect(g, -0.9, 0.72, 2.5, 0.2);
  g.fillStyle = ink(DIG.body); D.rect(g, 0.2, 1.8, 1.25, 1.3, 0.22);                                                   // 駕駛室
  g.fillStyle = ink(GLASS, 'print'); D.rect(g, 0.38, 2.1, 0.9, 0.78, 0.14);
  g.fillStyle = ink(WHITE); many(g, () => { D.rect(g, 1.7, 0, 0.2, 1.25, 0.06); D.rect(g, 3.4, 0, 0.2, 1.25, 0.06); D.rect(g, 1.6, 0.6, 2.1, 0.5, 0.1); });   // 圍欄
  g.save(); g.beginPath(); g.roundRect(1.6, 0.6, 2.1, 0.5, 0.1); g.clip();
  g.fillStyle = ink('#ff9a4a', 'print'); many(g, () => { for (let i = 0; i < 5; i++) D.poly(g, [[1.5 + i * 0.56, 0.6], [1.78 + i * 0.56, 0.6], [2.06 + i * 0.56, 1.1], [1.78 + i * 0.56, 1.1]]); });
  g.restore();
  g.fillStyle = ink('#ff9a4a'); D.poly(g, [[2.25, 1.05], [3.05, 1.05], [2.65, 1.75]]);                                 // 圍欄上的三角警示牌
  g.fillStyle = ink(WHITE, 'print'); D.poly(g, [[2.45, 1.15], [2.85, 1.15], [2.65, 1.5]]);
}, 8.0, 4.6, '工地', R);
