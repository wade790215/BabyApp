// 剪紙風的紙卡：每一樣東西（房子、樹、遊樂器材、角色）怎麼畫都在這裡。世界檔（world-*.js）只管擺在哪。
// 都用 P2.drawnPiece：畫一次＝剪的外形＋印的顏色；每一個 fill 是一層紙（自動有一點亮邊和短影子），ink(c, 'print') 是印上去的平面細節。
// 要記得的三件事：
//   1. 外形只描「最外面那一圈」，中間被包住的洞會被填成紙（所以籬笆只有一條橫桿、鞦韆一個座位一條繩）。
//   2. 每一塊要互相碰到（一張卡只能是連在一起的一片），不然斷開的那塊會被丟掉。
//   3. kit 每 fill 一次就整張卡跑一輪紙層的效果，所以同一個顏色、彼此不重疊的東西用 many() 併成一次 fill。
// 單位是「世界單位」，y 往上，底在 y = 0；小熊大約 3.3 高。
import * as P2 from './lib/paperkit-2d.js';
import { BEAR_COLORS, PAPER_POSES, drawBear, drawPackBack, drawPackStraps, drawCap, drawVest, drawDress, drawBow, drawHelmet, drawBikeHelmet, drawBikeFront } from './bear.js';
import { FRIENDS, CLASSMATES, GUESTS, classmateInks, drawFriend } from './friends.js';

export const C = {
  ground: '#dfe0b8', lawn: '#c5d39c', lawn2: '#d3dba4', warm: '#ead9a8', yard: '#f1e2bd', yardEdge: '#fbf3da',
  path: '#f8efd8', stoneA: '#eccba2', stoneB: '#eab9a4',
  wall: '#f7e6c2', plinth: '#e6c998', roof: '#e0634a', roofDark: '#c24d38', teal: '#2f8f8a', tealDark: '#256f6c',
  sun: '#f2bf3d', sky: '#5aa9d6', pane: '#9ed3d6', pink: '#f2a3a8', cream: '#fbf0d6', wood: '#a8683a', trunk: '#8a5a3a',
  greens: ['#7fae62', '#5f9a6a', '#a3b85a'], ink: '#3a2412',
  honey: '#f5c93f', honeyDark: '#e3ac2e',
  shadow: '#6a4a26', kraft: '#c9a77c',
};

let batching = false;
export const D = {
  ell(g, x, y, rx, ry, rot = 0) { if (!batching) g.beginPath(); g.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); if (!batching) g.fill(); },
  rect(g, x, y, w, h, rr = 0) { if (!batching) g.beginPath(); if (rr > 0) g.roundRect(x, y, w, h, rr); else g.rect(x, y, w, h); if (!batching) g.fill(); },
  poly(g, pts) { if (!batching) g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (!batching) g.fill(); },
};
export const many = (g, fn) => { g.beginPath(); batching = true; fn(); batching = false; g.fill(); };

// 會動的動物和東西（骨架第三批，2026-12-24）：畫法裡每一塊用 J(名字, 畫) 標它是哪一片。平常照樣全部畫；doll-rig 拆片的時候只畫指定的那一片，
// 所以畫法只有一份。J 不能包 J；一片可以分好幾段標（同一個名字），但是中間不能夾會跟它疊到的別的片。
let only = null, shut = false;
const seen = new Set();
export const J = (name, draw) => { seen.add(name); if (only === null || only === name) draw(); };
/** 只畫 name 那一片（closed＝眼睛閉起來）。回這次遇到的每一個名字。 */
export const onlyPart = (name, draw, closed = false) => { only = name; shut = closed; seen.clear(); try { draw(); } finally { only = null; shut = false; } return [...seen]; };
export const eyesShut = () => shut;
/** 動物的眼睛：小熊那種深色圓點；閉起來是一道往下彎的線（只有拆片的時候會畫到，給眨眼用）。 */
export const eyeDot = (g, ink, x, y, s = 1) => {
  const col = ink(BEAR_COLORS.ink, 'print');
  if (!shut) { g.fillStyle = col; D.ell(g, x, y, 0.085 * s, 0.105 * s); return; }
  g.save(); g.strokeStyle = col; g.lineWidth = 0.05 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 0.1 * s, y + 0.01 * s); g.quadraticCurveTo(x, y - 0.09 * s, x + 0.1 * s, y + 0.01 * s); g.stroke(); g.restore();
};

// 每一片的「紙層」效果有多重：finish＝整片的小斑點和內側的暗邊；layer＝每一塊顏色的亮邊、短影子、暗面（P.layer 的選項）。
// shoot.js 依畫法（STYLES）在畫之前設好。
export const STYLE = { finish: true, layer: {} };
export const setStyle = (s) => Object.assign(STYLE, { finish: true, layer: {} }, s || {});

export const piece = (draw, w, h, name, res = 60) => P2.drawnPiece((g, ink) => {
  g.save(); g.beginPath(); g.rect(-w, 0, 2 * w, h + 1); g.clip();   // 底線是摺線：畫到底線下面的部分剪掉，底才是平的
  draw(g, ink); g.restore();
}, { w, h, res, name, finish: STYLE.finish, layer: STYLE.layer });

export const school = (s = 1) => piece((g, ink) => {                                                           // s：縮放（首頁的街上用小一點的）
  g.scale(s, s);
  g.fillStyle = ink(C.wall); D.rect(g, -6.5, 0, 13, 5.5, 0.25);
  g.fillStyle = ink(C.plinth); D.rect(g, -6.5, 0, 13, 0.75, 0.2);
  g.fillStyle = ink(C.roof); D.poly(g, [[-7.1, 5.2], [7.1, 5.2], [5.6, 8.1], [-5.6, 8.1]]);
  g.fillStyle = ink(C.roofDark, 'print');
  many(g, () => { for (let r = 0; r < 3; r++) for (let i = -8; i <= 8; i++) { const y = 5.75 + r * 0.8, half = 7.1 - (y - 5.2) * 0.52, px = i * 0.82 + (r % 2 ? 0.41 : 0); if (Math.abs(px) < half - 0.4) D.ell(g, px, y, 0.34, 0.2); } });
  g.fillStyle = ink(C.cream); D.poly(g, [[-2.9, 5.2], [2.9, 5.2], [0, 9.0]]);                                   // 門上面的三角山牆
  g.fillStyle = ink(C.teal); D.ell(g, 0, 6.55, 0.95, 0.95);                                                      // 時鐘
  g.fillStyle = ink(C.cream); D.ell(g, 0, 6.55, 0.7, 0.7);
  g.fillStyle = ink(C.ink, 'print'); many(g, () => { D.rect(g, -0.05, 6.55, 0.1, 0.5); D.rect(g, 0.05, 6.5, 0.33, 0.1); });
  const WIN = [-5.0, -3.0, 3.0, 5.0];                                                                            // 四扇窗＋窗台的花
  g.fillStyle = ink(C.cream); many(g, () => { for (const wx of WIN) D.rect(g, wx - 0.85, 1.75, 1.7, 2.3, 0.3); });
  g.fillStyle = ink(C.pane); many(g, () => { for (const wx of WIN) D.rect(g, wx - 0.62, 2.0, 1.24, 1.8, 0.2); });
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { for (const wx of WIN) { D.rect(g, wx - 0.05, 2.0, 0.1, 0.85); D.rect(g, wx - 0.05, 2.95, 0.1, 0.85); D.rect(g, wx - 0.62, 2.85, 1.24, 0.1); } });
  g.fillStyle = ink(C.wood); many(g, () => { for (const wx of WIN) D.rect(g, wx - 0.9, 1.35, 1.8, 0.45, 0.12); });
  g.fillStyle = ink(C.pink, 'print'); many(g, () => { for (const wx of WIN) for (const fx of [-0.55, 0.55]) D.ell(g, wx + fx, 1.86, 0.17, 0.17); });
  g.fillStyle = ink(C.sun, 'print'); many(g, () => { for (const wx of WIN) D.ell(g, wx, 1.9, 0.17, 0.17); });
  g.fillStyle = ink('#6f9a5a', 'print'); many(g, () => { for (const wx of WIN) for (const fx of [-0.28, 0.28]) D.ell(g, wx + fx, 1.8, 0.12, 0.1); });
  g.fillStyle = ink(C.teal); many(g, () => { D.rect(g, -1.35, 0, 2.7, 3.2); D.ell(g, 0, 3.2, 1.35, 1.0); });              // 圓拱門
  g.fillStyle = ink(C.tealDark, 'print'); D.rect(g, -0.04, 0, 0.08, 3.3);
  g.fillStyle = ink('#ffd77a'); many(g, () => { D.ell(g, -0.62, 2.7, 0.36, 0.42); D.ell(g, 0.62, 2.7, 0.36, 0.42); });   // 門上的小窗
  g.fillStyle = ink(C.sun, 'print'); many(g, () => { D.ell(g, -0.28, 1.5, 0.11, 0.11); D.ell(g, 0.28, 1.5, 0.11, 0.11); }); // 門把
  g.fillStyle = ink(C.trunk); D.rect(g, 4.25, 7.9, 0.16, 1.5);                                                    // 旗桿和旗子
  g.fillStyle = ink(C.sun); D.poly(g, [[4.41, 9.4], [5.7, 9.0], [4.41, 8.6]]);
}, 14.6 * s, 9.6 * s, '幼稚園', 40 / Math.min(1, s));

export const gate = () => piece((g, ink) => {
  const arc = (r, ry, n = 22) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [Math.cos(a) * r, 4.2 + Math.sin(a) * ry]; });
  g.fillStyle = ink(C.teal); D.poly(g, [...arc(4.0, 2.3), ...arc(2.75, 1.25).reverse()]);                          // 拱形的招牌
  const flags = [C.sun, C.pink, C.cream, C.sky, C.sun, C.pink];                                                    // 垂下來的三角旗
  flags.forEach((col, i) => { const a = Math.PI * (i + 1) / 7, fx = Math.cos(a) * 2.75, fy = 4.2 + Math.sin(a) * 1.25; g.fillStyle = ink(col); D.poly(g, [[fx - 0.36, fy + 0.12], [fx + 0.36, fy + 0.12], [fx, fy - 0.62]]); });
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12; if (i !== 6) D.ell(g, Math.cos(a) * 3.38, 4.2 + Math.sin(a) * 1.78, 0.16, 0.16); } });
  const both = (fn) => many(g, () => { fn(-1); fn(1); });                                                           // 兩根門柱
  g.fillStyle = ink(C.roof); both((s) => D.rect(g, s * 3.4 - 0.65, 0, 1.3, 4.6, 0.2));
  g.fillStyle = ink(C.roofDark, 'print'); both((s) => { D.rect(g, s * 3.4 - 0.65, 1.1, 1.3, 0.14); D.rect(g, s * 3.4 - 0.65, 3.2, 1.3, 0.14); });
  g.fillStyle = ink(C.cream); both((s) => D.rect(g, s * 3.4 - 0.85, 4.4, 1.7, 0.4, 0.12));
  g.fillStyle = ink(C.sun); both((s) => D.ell(g, s * 3.4, 5.1, 0.5, 0.5));
  g.fillStyle = ink(C.sun); D.ell(g, 0, 6.5, 0.9, 0.9);                                                            // 招牌正中間的太陽
  g.fillStyle = ink(C.ink, 'print'); D.ell(g, -0.3, 6.6, 0.08, 0.1); D.ell(g, 0.3, 6.6, 0.08, 0.1); D.rect(g, -0.2, 6.2, 0.4, 0.08, 0.04);
  g.fillStyle = ink(C.pink, 'print'); D.ell(g, -0.52, 6.36, 0.13, 0.09); D.ell(g, 0.52, 6.36, 0.13, 0.09);
}, 8.6, 7.6, '大門', 50);

export const fence = (shift) => piece((g, ink) => {
  const cols = [C.roof, C.sun, C.teal, C.sky, C.pink];
  g.fillStyle = ink(C.cream); D.rect(g, -2.2, 0.95, 4.4, 0.32, 0.1);
  for (let i = 0; i < 5; i++) { const px = -1.76 + i * 0.88; g.fillStyle = ink(cols[(i + shift) % 5]); many(g, () => { D.rect(g, px - 0.3, 0, 0.6, 1.9); D.ell(g, px, 1.9, 0.3, 0.3); }); }
}, 4.6, 2.4, '籬笆');

export const tree = (seed, blossom) => piece((g, ink) => {
  const r = P2.rng(seed), col = blossom ? C.pink : C.greens[seed % 3];
  g.fillStyle = ink(C.trunk); D.poly(g, [[-0.5, 0], [0.5, 0], [0.32, 3.6], [-0.32, 3.6]]);
  g.fillStyle = ink(P2.shade(col, -0.16)); D.ell(g, 0, 5.2, 2.9, 2.5);
  g.fillStyle = ink(col); many(g, () => { D.ell(g, -0.95, 5.65, 1.9, 1.7); D.ell(g, 1.05, 5.0, 1.85, 1.6); });
  g.fillStyle = ink(P2.mix(col, '#fff3c8', 0.3)); D.ell(g, 0.1, 6.3, 1.7, 1.35);
  const accent = blossom ? '#fff1e4' : (seed % 2 ? C.sun : '#d6e08a');
  const leaves = Array.from({ length: 16 }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * 2.2; return [Math.cos(a) * d, 5.3 + Math.sin(a) * d * 0.82, a]; });
  g.fillStyle = ink(P2.shade(col, -0.28)); many(g, () => { leaves.forEach(([lx, ly, a], i) => { if (i % 3 === 0) D.ell(g, lx, ly, 0.3, 0.2, a); }); });
  g.fillStyle = ink(accent); many(g, () => { leaves.forEach(([lx, ly, a], i) => { if (i % 3) D.ell(g, lx, ly, 0.3, 0.2, a); }); });
}, 6.2, 8.0, '樹', 44);

export const bush = (seed) => piece((g, ink) => {
  const r = P2.rng(seed), col = C.greens[seed % 3];
  g.fillStyle = ink(P2.shade(col, -0.14)); many(g, () => { D.ell(g, 0, 0.75, 1.7, 1.0); D.rect(g, -1.5, 0, 3.0, 0.8); });
  g.fillStyle = ink(col); many(g, () => { D.ell(g, -0.75, 0.95, 0.95, 0.75); D.ell(g, 0.8, 0.85, 0.9, 0.7); });
  g.fillStyle = ink(P2.mix(col, '#fff3c8', 0.28)); D.ell(g, 0.05, 1.25, 0.85, 0.6);
  g.fillStyle = ink(seed % 2 ? C.roof : C.sun); many(g, () => { for (let i = 0; i < 7; i++) D.ell(g, (r() - 0.5) * 2.5, 0.45 + r() * 1.0, 0.15, 0.15); });
}, 3.7, 2.1, '灌木');

/** 一叢五朵花：每朵在哪（x、多高）。FLOWER_SEEDS＝有骨架的那幾種排法。 */
export const flowerStems = (seed) => { const r = P2.rng(seed); return Array.from({ length: 5 }, (_, i) => [-0.95 + i * 0.47 + (r() - 0.5) * 0.12, 0.85 + r() * 0.55]); };
export const FLOWER_SEEDS = [3, 5];
export const drawFlowers = (g, ink, seed) => {
  const st = flowerStems(seed), heads = [C.pink, C.sun, '#fff1e4', C.roof];
  st.forEach(([px, top], i) => J('stem' + i, () => { g.fillStyle = ink('#6f9a5a'); D.rect(g, px - 0.07, 0.2, 0.14, top - 0.2); }));
  J('grass', () => { g.fillStyle = ink('#7fae62'); many(g, () => { D.ell(g, 0, 0.3, 1.25, 0.42); D.rect(g, -1.15, 0, 2.3, 0.35); }); });
  for (let c = 0; c < 4; c++) st.forEach(([px, top], i) => { if ((i + seed) % 4 === c) J('head' + i, () => {
    g.fillStyle = ink(heads[c]); D.ell(g, px, top, 0.27, 0.27);
    g.fillStyle = ink('#e59a2e', 'print'); D.ell(g, px, top, 0.1, 0.1);
  }); });
};
export const flowers = (seed, s = 1) => withDoll(piece((g, ink) => { g.scale(s, s); drawFlowers(g, ink, seed); }, 2.7 * s, 1.9 * s, '花'), FLOWER_SEEDS.includes(seed) ? { id: 'flowers' + seed, s } : null);

export const tuft = (seed) => piece((g, ink) => {
  g.fillStyle = ink(seed % 2 ? '#9cb86c' : '#86a862');
  many(g, () => { for (let i = 0; i < 5; i++) { const px = -0.7 + i * 0.35; D.ell(g, px, 0.36 + (i % 2) * 0.22, 0.24, 0.45 + (i % 2) * 0.2, (i - 2) * 0.16); } D.rect(g, -0.85, 0, 1.7, 0.3); });
}, 2.0, 1.2, '草');

export const pebble = (seed) => piece((g, ink) => {
  g.fillStyle = ink('#cdbb9c'); D.ell(g, -0.2, 0.42, 0.75, 0.48); D.rect(g, -0.9, 0, 1.4, 0.4, 0.15);
  g.fillStyle = ink('#e2d4b8'); D.ell(g, 0.5, 0.3, 0.5, 0.33); D.rect(g, 0.08, 0, 0.84, 0.25, 0.1);
  g.fillStyle = ink(seed % 2 ? '#a8946f' : '#b9a887', 'print'); D.ell(g, -0.35, 0.55, 0.16, 0.08); D.ell(g, 0.55, 0.36, 0.1, 0.06);
}, 2.0, 1.0, '石頭');

export const slide = () => piece((g, ink) => {
  g.fillStyle = ink('#fbe9bd'); D.rect(g, -2.55, 3.4, 1.6, 1.15);                                                    // 小屋裡面（不畫的話，被柱子、平台、屋頂圍起來的洞會變成一塊白紙）
  g.fillStyle = ink(C.sky); D.rect(g, -2.5, 0, 1.5, 3.3, 0.12);                                                    // 樓梯那一面（紙板，上面印梯子）
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { for (let i = 0; i < 5; i++) D.rect(g, -2.3, 0.4 + i * 0.58, 1.1, 0.16, 0.06); });
  g.fillStyle = ink(C.sun); D.poly(g, [[-1.2, 3.1], [-0.9, 3.45], [2.9, 0.5], [2.9, 0], [2.3, 0]]);                // 滑道
  g.fillStyle = ink('#d9a22c', 'print'); D.poly(g, [[-1.05, 3.05], [-0.95, 3.15], [2.75, 0.3], [2.6, 0.22]]);
  g.fillStyle = ink(C.roof); D.rect(g, -2.75, 3.2, 2.0, 0.34, 0.1);                                                // 平台
  g.fillStyle = ink(C.roof); D.poly(g, [[-2.95, 4.4], [-0.55, 4.4], [-1.75, 5.5]]);                                // 小屋頂
  g.fillStyle = ink(C.sky); D.rect(g, -2.62, 3.4, 0.22, 1.1); D.rect(g, -1.1, 3.4, 0.22, 1.1);
  g.fillStyle = ink(C.cream, 'print'); D.ell(g, -1.75, 4.75, 0.22, 0.22);
}, 6.2, 5.7, '溜滑梯', 50);

export const SWING_S = 0.8;                                                                                         // 骨架那一份縮成幾倍畫（原尺寸太寬，放不進一張零件圖）
export const drawSwing = (g, ink) => {
  J('frame', () => {
    g.fillStyle = ink(C.roof); D.poly(g, [[-3.0, 0], [-2.55, 0], [-1.95, 4.3], [-2.35, 4.3]]); D.poly(g, [[3.0, 0], [2.55, 0], [1.95, 4.3], [2.35, 4.3]]);
    g.fillStyle = ink(C.roof); D.rect(g, -2.6, 4.1, 5.2, 0.4, 0.15);
  });
  for (const [name, sx, col] of [['seatA', -0.95, C.teal], ['seatB', 0.95, C.sun]]) J(name, () => {
    g.fillStyle = ink(C.trunk); D.rect(g, sx - 0.07, 1.25, 0.14, 2.9);
    g.fillStyle = ink(col); D.ell(g, sx, 1.2, 0.62, 0.2);
  });
};
export const swing = () => withDoll(piece(drawSwing, 6.3, 4.7, '鞦韆', 50), { id: 'swing', s: 1 / SWING_S });

export const bus = (s = 1) => piece((g, ink) => {
  g.scale(s, s);
  g.fillStyle = ink('#3a2a22'); D.ell(g, -2.15, 0.72, 0.72, 0.72); D.ell(g, 2.15, 0.72, 0.72, 0.72);
  g.fillStyle = ink(C.sun); D.rect(g, -3.6, 0.6, 7.2, 3.0, 0.7);
  g.fillStyle = ink('#d9a22c'); D.rect(g, -3.6, 0.6, 7.2, 0.5, 0.25);
  g.fillStyle = ink(C.pane); many(g, () => { for (const wx of [-2.7, -1.25, 0.2]) D.rect(g, wx, 2.0, 1.15, 1.15, 0.22); D.rect(g, 1.75, 1.6, 1.4, 1.55, 0.3); });
  g.fillStyle = ink(C.roof, 'print'); D.rect(g, -3.6, 1.45, 5.2, 0.18);
  g.fillStyle = ink('#3a2a22'); D.ell(g, -2.15, 0.72, 0.72, 0.72); D.ell(g, 2.15, 0.72, 0.72, 0.72);
  g.fillStyle = ink(C.cream); D.ell(g, -2.15, 0.72, 0.3, 0.3); D.ell(g, 2.15, 0.72, 0.3, 0.3);
  g.fillStyle = ink(C.cream, 'print'); D.ell(g, 3.3, 1.25, 0.16, 0.2);
  g.fillStyle = ink(C.ink, 'print'); D.ell(g, 2.3, 2.5, 0.07, 0.09); D.ell(g, 2.75, 2.5, 0.07, 0.09); D.rect(g, 2.36, 2.2, 0.34, 0.07, 0.03);   // 司機的臉（印的）
}, 7.6 * s, 3.8 * s, '娃娃車', 50);

export const bench = () => piece((g, ink) => {
  g.fillStyle = ink(C.wood); D.rect(g, -1.7, 0, 0.3, 1.0, 0.08); D.rect(g, 1.4, 0, 0.3, 1.0, 0.08);
  g.fillStyle = ink('#c98f58'); D.rect(g, -1.95, 0.8, 3.9, 0.36, 0.12); D.rect(g, -1.85, 1.1, 3.7, 1.0, 0.2);
  g.fillStyle = ink(C.wood, 'print'); D.rect(g, -1.85, 1.55, 3.7, 0.08);
}, 4.1, 2.2, '長椅');

export const mailbox = ({ letter = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink(C.trunk); D.rect(g, -0.14, 0, 0.28, 1.6, 0.06);
  if (letter) {                                                                                                     // 一封信從上面露出半截（首頁家門口：點了換成這張）
    g.fillStyle = ink('#fffdf6'); D.rect(g, -0.52, 2.2, 0.9, 0.78, 0.06);
    g.fillStyle = ink(C.pink, 'print'); many(g, () => { D.ell(g, -0.16, 2.68, 0.1, 0.1); D.ell(g, 0.02, 2.68, 0.1, 0.1); D.poly(g, [[-0.26, 2.66], [0.12, 2.66], [-0.07, 2.46]]); });
  }
  g.fillStyle = ink(C.roof); D.rect(g, -0.75, 1.45, 1.5, 0.95, 0.35);
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.45, 1.95, 0.9, 0.12, 0.05);
  g.fillStyle = ink(C.sun); D.rect(g, 0.6, 1.9, 0.14, 0.8); D.rect(g, 0.6, 2.4, 0.5, 0.32, 0.05);
}, 2.4, letter ? 3.1 : 2.8, letter ? '信箱（有信）' : '信箱');

export const ball = (seed, s = 1) => piece((g, ink) => {
  g.scale(s, s);
  g.fillStyle = ink(seed % 2 ? C.roof : C.sky); D.ell(g, 0, 0.6, 0.6, 0.6);
  g.fillStyle = ink(C.cream); D.ell(g, 0, 0.6, 0.6, 0.2);
  g.fillStyle = ink(C.sun, 'print'); D.ell(g, 0, 0.6, 0.14, 0.14);
}, 1.4 * s, 1.3 * s, '球');

export const bucket = () => piece((g, ink) => {
  g.fillStyle = ink(C.sky); D.poly(g, [[-0.42, 0], [0.42, 0], [0.6, 0.95], [-0.6, 0.95]]);
  g.fillStyle = ink(C.cream); D.rect(g, -0.66, 0.85, 1.32, 0.2, 0.08);
  g.fillStyle = ink(C.roof); D.rect(g, 0.55, 0, 0.16, 1.5, 0.06); D.ell(g, 0.63, 1.55, 0.26, 0.3);                  // 插在旁邊的小鏟子
  g.fillStyle = ink(C.sun, 'print'); D.ell(g, 0, 0.45, 0.2, 0.2);
}, 1.9, 2.0, '水桶');

export const blocks = () => piece((g, ink) => {
  g.fillStyle = ink(C.teal); D.rect(g, -1.0, 0, 0.95, 0.95, 0.1);
  g.fillStyle = ink(C.roof); D.rect(g, 0.02, 0, 0.95, 0.95, 0.1);
  g.fillStyle = ink(C.sun); D.rect(g, -0.5, 0.9, 0.95, 0.95, 0.1);
  g.fillStyle = ink(C.cream, 'print'); D.ell(g, -0.52, 0.48, 0.2, 0.2); D.rect(g, 0.3, 0.28, 0.4, 0.4, 0.04); D.poly(g, [[-0.28, 1.15], [0.22, 1.15], [-0.03, 1.6]]);
}, 2.3, 2.0, '積木');

// 朋友與老師（都是站著的紙卡，會跟著風輕輕晃）
// seat：坐在小椅子上（給椅背的顏色，或 true 用預設的）。椅子畫在同一張卡裡，整隻往上墊高 SEAT_UP，腳掌朝前伸出椅面
export const SEAT_UP = 0.5, CHAIR_WOOD = '#c98f58', CHAIR_SEAT = '#e6c08a';
export const chair = (g, ink, col) => {
  g.fillStyle = ink(col); D.rect(g, -1.05, 0.55, 2.1, 2.05, 0.34);                                                  // 椅背（在身體後面，兩邊和肩膀上面露出來）
  g.fillStyle = ink(CHAIR_WOOD); many(g, () => { D.rect(g, -0.98, 0, 0.26, 0.7, 0.1); D.rect(g, 0.72, 0, 0.26, 0.7, 0.1); });   // 椅腳
  g.fillStyle = ink(CHAIR_SEAT); D.rect(g, -1.1, 0.62, 2.2, 0.3, 0.13);                                              // 椅面
};
// 兔子、貓、大象老師跟小熊是同一套畫法（friends.js，2026-12-12 重畫）：同一個頭形、身體、手腳、圓點眼睛、腮紅，只換顏色、耳朵、鼻口、衣服。
// 這裡只管縮到場景的大小、把每個顏色過一手紙卡的 ink()：毛和衣服是一層紙，肚子、五官、腮紅、衣服上的小東西是印的。
const friendInks = (ink, F) => ({
  get fur() { return ink(F.fur); }, get deep() { return ink(F.deep); },
  get cream() { return ink(F.cream, 'print'); }, get ink() { return ink(BEAR_COLORS.ink, 'print'); }, get blush() { return ink(F.blush, 'print'); },
});
const FRIEND_ACC = {
  rabbit: (ink) => ({ get pink() { return ink('#f4a9b4', 'print'); }, get dress() { return ink(C.sky); }, get dot() { return ink(C.cream, 'print'); } }),
  cat: (ink) => ({ get pink() { return ink('#f48a7a', 'print'); }, get shirt() { return ink(C.teal); }, get pocket() { return ink(C.sun, 'print'); } }),
  elephant: (ink) => ({
    get ear() { return ink('#b9cadc'); }, get pink() { return ink('#f6b7c0', 'print'); }, get bow() { return ink(C.sun); },
    get dress() { return ink(C.pink); }, get apron() { return ink(C.cream, 'print'); }, get dot() { return ink(C.roof, 'print'); },
  }),
};
/**
 * 朋友的顏色過一手紙卡的 ink()：回 { colors, acc }，交給 friends.js 的 drawFriend／drawFriendHead／drawSleepHead。
 * 兔子、貓、大象老師的衣服顏色在上面的 FRIEND_ACC；幼稚園其他的同學（friends.js 的 CLASSMATES 那張表，2026-12-13）顏色都在表裡，走 classmateInks。
 */
export const friendInkSet = (kind, ink) => (FRIEND_ACC[kind] ? { colors: friendInks(ink, FRIENDS[kind]), acc: FRIEND_ACC[kind](ink) } : classmateInks(kind, ink));
const FRIEND_NAMES = { rabbit: '兔子', cat: '貓', elephant: '大象老師', ...Object.fromEntries(CLASSMATES.concat(GUESTS).map((row) => [row.id, row.animal])) };
/**
 * 記下這張卡是哪一隻角色（骨架用，2026-12-24）：App 有這一隻的零件圖的話，就照這個大小把會動的那一隻擺在同一個位置，不用這張整張的圖。
 * doll：{ id 哪一隻（dolls.js；坐著、騎車、睡覺的身體不一樣，是另一隻：bearseat、bearride、bearsleep）, s 放大幾倍, wear 穿戴, face 臉, pose 姿勢 }；
 * 動物和東西（animals.js）多一個 up：整隻離地多高（桌上的恐龍玩具、飛著的蝴蝶）。
 * null＝這個樣子沒有骨架，照舊用整張圖。
 */
export const withDoll = (card, doll) => { if (doll) card.doll = doll; return card; };
/** 一個設計單位（bear.js 的座標）是幾個世界單位；腳底在設計座標的哪裡。shoot.js 算骨架位置用。 */
export const DOLL_UNIT = { k: 3.25 / 851, base: [512, 941] };
/**
 * 一個朋友一張卡。kind：rabbit／cat／elephant，或 friends.js 的 CLASSMATE_IDS 裡任何一個同學（十五個都能畫）；
 * pose：stand／wave／seat（PAPER_POSES 的名字）；seat：坐在小椅子上（給椅背的顏色，或 true 用預設的；椅子畫在同一張卡裡）。
 * 幼稚園「每次進來換人站」的位置（shots.js 的 cast）就是叫這個：make: (k) => props.friend(k)。
 */
export const friend = (kind, { seat = null, pose = null, chairColor = C.pink, k = 1 } = {}) => {   // k：再放大幾倍（首頁街上的貓）
  const F = FRIENDS[kind], name = FRIEND_NAMES[kind] || kind;
  if (!F) throw new Error('props.friend：沒有這個朋友 ' + kind);
  return withDoll(piece((g, ink) => {
    g.scale(F.s * k, F.s * k);
    if (seat) { chair(g, ink, seat === true ? chairColor : seat); g.translate(0, SEAT_UP + 0.16); }
    inBearSpace(g, () => drawFriend(g, kind, { pose: seat ? 'seat' : pose || 'stand', ...friendInkSet(kind, ink) }));
  }, F.w * k, (seat ? F.h + 0.6 : F.h) * k, seat ? '坐著的' + name : name), pose && pose !== 'stand' ? null : { id: seat ? kind + 'seat' : kind, s: F.s * k });
};
export const rabbit = (o = {}) => friend('rabbit', o);
export const cat = (o = {}) => friend('cat', o);
export const elephant = (o = {}) => friend('elephant', o);

// ---- 小熊一家 ------------------------------------------------------------------------------------------------------
// 一隻熊一張卡（腳、書包、帽子都畫在同一張上，進 App 之後整隻一起動）。
// **畫法跟 App 的小熊是同一份**（bear.js，2026-12-11 重畫；改樣子改那支檔，App 和場景會一起變），這裡只管
// 縮到場景的大小、把每個顏色過一手紙卡的 ink()、加上場景才有的東西（書包、小帽、背心、小椅子）。
//   s 放大倍數（爸爸 1.32、媽媽 1.28）、fur／dark 毛色、pack 背書包、hat 戴小帽、vest 背心的顏色、
//   dress 洋裝的顏色、bow 蝴蝶結的顏色（媽媽；戴別的帽子時不畫）、
//   face 'smile' | 'sad'（有一點點難過：眉毛往下、嘴角往下；不哭）、seat 坐在小椅子上、
//   pose PAPER_POSES 的名字（'behind' 手背在後面）、helmet 戴探險帽（蓋過 hat）、
//   bikeHelmet 戴滑步車的安全帽（蓋過 hat）、ride 騎在滑步車上（從正面看；姿勢固定用 'ride'）
const BEAR_TALL = 3.25, BEAR_K = BEAR_TALL / 851;                     // bear.js 的設計座標：頭頂 y≈90、腳底 y=941
/** 在紙卡的座標（y 往上、底在 0、左右置中）裡用 bear.js 的設計座標（1024、y 往下）畫。 */
const inBearSpace = (g, fn) => { g.save(); g.scale(BEAR_K, -BEAR_K); g.translate(-512, -941); fn(); g.restore(); };
/** bear.js 每次要用顏色才來拿，所以拿的那一刻順便告訴紙卡「這一筆是一層紙還是印上去的」：毛是一層紙，肚子、五官、腮紅是印的。 */
export const bearInks = (ink, fur = BEAR_COLORS.fur, deep = BEAR_COLORS.deep) => ({
  get fur() { return ink(fur); }, get deep() { return ink(deep); },
  get cream() { return ink(BEAR_COLORS.cream, 'print'); }, get ink() { return ink(BEAR_COLORS.ink, 'print'); }, get blush() { return ink(BEAR_COLORS.blush, 'print'); },
});
export const BIKE = { shell: '#ef7a63', vent: '#fff3dc', tire: '#5a626c', frame: '#5aa9d6', grip: '#3d4650', plate: '#fff3dc', star: '#f2bf3d' };   // 安全帽和滑步車的顏色（props-street.js 停著的那一台也用）
/** 小熊一家身上的東西的顏色（書包、帽子、背心、洋裝、車…）。骨架的零件圖（dolls.js）也用這一份。 */
export const bearAcc = (ink, { vest = null, dress = null, bow = null } = {}) => ({
    get pack() { return ink(C.sky); }, get buckle() { return ink(C.sun, 'print'); },
    get cap() { return ink(C.teal); }, get capDark() { return ink(C.tealDark); },
    get vest() { return ink(vest); }, get button() { return ink(vest ? C.cream : C.sun, 'print'); },
    get dress() { return ink(dress); }, get hem() { return ink(MOM.hem, 'print'); }, get bow() { return ink(bow); }, get knot() { return ink(MOM.knot, 'print'); },
    get helmet() { return ink('#d2ab72'); }, get band() { return ink(C.teal, 'print'); },
    get shell() { return ink(BIKE.shell); }, get vent() { return ink(BIKE.vent, 'print'); },
    get tire() { return ink(BIKE.tire); }, get frame() { return ink(BIKE.frame); }, get grip() { return ink(BIKE.grip); },
    get plate() { return ink(BIKE.plate); }, get star() { return ink(BIKE.star, 'print'); },
  });
export const bear = ({ s = 1, fur = BEAR_COLORS.fur, dark = BEAR_COLORS.deep, pack = false, hat = false, helmet = false, bikeHelmet = false, ride = false, vest = null, dress = null, bow = null, face = 'smile', pose = null, seat = null, name = '小熊', doll = 'bear' } = {}) => withDoll(piece((g, ink) => {
  g.scale(s, s);
  if (seat) { chair(g, ink, seat === true ? '#8fc7c2' : seat); g.translate(0, SEAT_UP + 0.16); }                    // 坐著的腳掌比站著的腳底低一點，往上墊回來
  const A = bearAcc(ink, { vest, dress, bow });
  inBearSpace(g, () => drawBear(g, {
    pose: PAPER_POSES[seat ? 'seat' : ride ? 'ride' : face === 'sad' ? 'sad' : pose || 'stand'], colors: bearInks(ink, fur, dark),
    extra: {
      behind: pack ? (c) => drawPackBack(c, A) : null,
      body: dress ? (c) => drawDress(c, A) : vest ? (c) => drawVest(c, A) : ride ? (c) => drawBikeFront(c, A) : null,
      arms: pack ? (c) => drawPackStraps(c, A) : null,
      head: bikeHelmet ? (c) => drawBikeHelmet(c, A) : helmet ? (c) => drawHelmet(c, A) : hat ? (c) => drawCap(c, A) : bow ? (c) => drawBow(c, A) : null,
    },
  }));
}, 2.6 * s, (seat ? 4.25 : 3.7) * s, name), pose && pose !== 'behind' ? null
  : { id: seat ? doll + 'seat' : ride ? doll + 'ride' : doll, s, wear: [pack ? 'pack' : '', bikeHelmet ? 'shell' : helmet ? 'helmet' : hat ? 'cap' : ''].filter(Boolean), face: face === 'sad' ? 'sad' : '', pose: pose || '' });

export const DAD = { fur: '#eeb93c', dark: '#d79a2a', vest: C.teal };
export const dad = (o = {}) => bear({ s: 1.32, fur: DAD.fur, dark: DAD.dark, vest: DAD.vest, name: '爸爸熊', doll: 'dad', ...o });
/**
 * 媽媽（2026-12-13，使用者要的；去公園、去博物館的大人是她，上幼稚園、玩滑步車還是爸爸）：跟爸爸同一套畫法，小一點點、
 * 毛色淺一階（淡麥色，不是小熊的亮黃）、一件紫色的洋裝、耳朵旁邊一個珊瑚色的蝴蝶結。顏色在 MOM。
 */
// 2026-12-13 加深過一次：原本淡麥色 #f2c877／洋裝 #a58fd3，在淡色背景上比爸爸弱很多。現在是焦糖色（比爸爸的金黃偏橘、比小熊的亮黃深）、洋裝飽和一點。
export const MOM = { fur: '#e9a95a', dark: '#cf8a3c', dress: '#8e68d8', hem: '#bda6ee', bow: '#f0604c', knot: '#cf4636' };
export const mom = (o = {}) => bear({ s: 1.28, fur: MOM.fur, dark: MOM.dark, dress: MOM.dress, bow: MOM.bow, name: '媽媽熊', doll: 'mom', ...o });

// ---- 教室裡面 ------------------------------------------------------------------------------------------------------
// 後面那一大面牆是一張很寬的紙卡（窗戶、時鐘、掛畫都印／貼在上面），立在地板後面。
export const wall = () => piece((g, ink) => {
  g.fillStyle = ink('#f7e3c4'); D.rect(g, -16, 0, 32, 7.6);
  g.fillStyle = ink('#bfd9c4'); D.rect(g, -16, 0, 32, 1.5);                                                         // 下半截的腰板
  g.fillStyle = ink(C.cream); D.rect(g, -16, 1.42, 32, 0.22);
  g.fillStyle = ink('#c98f58'); D.rect(g, -16, 0, 32, 0.28);                                                        // 踢腳板
  g.fillStyle = ink('#a9c9b0', 'print'); many(g, () => { for (let px = -15.2; px < 16; px += 1.6) D.rect(g, px, 0.3, 0.07, 1.1); });
  // 窗戶
  g.fillStyle = ink(C.cream); D.rect(g, -3.7, 3.2, 4.1, 3.1, 0.3);
  g.fillStyle = ink(C.pane); D.rect(g, -3.42, 3.48, 3.54, 2.54, 0.2);
  g.fillStyle = ink('#fffaf0', 'print'); many(g, () => { D.ell(g, -2.5, 5.1, 0.55, 0.26); D.ell(g, -2.05, 5.28, 0.4, 0.26); D.ell(g, -0.8, 4.2, 0.5, 0.22); });
  g.fillStyle = ink(C.sun, 'print'); D.ell(g, -0.55, 5.35, 0.34, 0.34);
  g.fillStyle = ink('#7fae62', 'print'); D.ell(g, -2.7, 3.5, 1.1, 0.5); D.ell(g, -0.9, 3.45, 1.3, 0.38);
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.rect(g, -1.72, 3.48, 0.14, 2.54); D.rect(g, -3.42, 4.68, 3.54, 0.14); });
  g.fillStyle = ink(C.pink); many(g, () => { for (let i = 0; i < 6; i++) D.ell(g, -3.4 + i * 0.7, 6.25, 0.4, 0.3); });           // 窗簾的小波浪
  g.fillStyle = ink('#c98f58'); D.rect(g, -3.9, 3.0, 4.5, 0.26, 0.1);                                               // 窗台
  // 時鐘
  g.fillStyle = ink(C.roof); D.ell(g, 1.9, 5.35, 0.82, 0.82);
  g.fillStyle = ink(C.cream); D.ell(g, 1.9, 5.35, 0.6, 0.6);
  g.fillStyle = ink(C.ink, 'print'); many(g, () => { D.rect(g, 1.86, 5.35, 0.08, 0.42); D.rect(g, 1.9, 5.31, 0.32, 0.08); D.ell(g, 1.9, 5.35, 0.07, 0.07); });
  // 小朋友的畫
  const frame = (x, y, w, h, col) => { g.fillStyle = ink(col); D.rect(g, x, y, w, h, 0.12); g.fillStyle = ink('#fffaf0'); D.rect(g, x + 0.16, y + 0.16, w - 0.32, h - 0.32, 0.06); };
  frame(-8.6, 3.9, 1.9, 1.5, C.teal);
  g.fillStyle = ink(C.roof, 'print'); D.poly(g, [[-8.1, 4.75], [-7.65, 5.15], [-7.2, 4.75]]);
  g.fillStyle = ink(C.sun, 'print'); D.rect(g, -8.0, 4.2, 0.7, 0.55);
  g.fillStyle = ink(C.sky, 'print'); D.rect(g, -7.76, 4.2, 0.22, 0.34);
  frame(-6.3, 4.6, 1.5, 1.5, C.sun);
  g.fillStyle = ink('#7fae62', 'print'); D.rect(g, -5.59, 4.85, 0.08, 0.6);
  g.fillStyle = ink(C.pink, 'print'); many(g, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; D.ell(g, -5.55 + Math.cos(a) * 0.2, 5.55 + Math.sin(a) * 0.2, 0.14, 0.14); } });
  g.fillStyle = ink(C.sun, 'print'); D.ell(g, -5.55, 5.55, 0.11, 0.11);
  frame(6.6, 3.5, 3.0, 2.0, C.pink);                                                                                // 形狀的海報
  g.fillStyle = ink(C.roof, 'print'); D.ell(g, 7.3, 4.5, 0.38, 0.38);
  g.fillStyle = ink(C.teal, 'print'); D.rect(g, 7.85, 4.14, 0.7, 0.7, 0.06);
  g.fillStyle = ink(C.sun, 'print'); D.poly(g, [[8.7, 4.14], [9.35, 4.14], [9.02, 4.86]]);
  g.fillStyle = ink(C.sky); D.rect(g, -12.6, 3.6, 2.6, 2.2, 0.2);                                                    // 兩邊（平板上會裁掉）再各一張
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) D.ell(g, -12.0 + i * 0.7, 4.3 + j * 0.8, 0.2, 0.2); });
  g.fillStyle = ink(C.teal); D.rect(g, 11.0, 3.4, 2.4, 2.6, 0.2);
  g.fillStyle = ink(C.cream, 'print'); D.ell(g, 12.2, 4.7, 0.7, 0.7);
}, 32.4, 7.7, '教室的牆', 30);

export const shelf = () => piece((g, ink) => {                                                                     // 玩具櫃
  g.fillStyle = ink('#c98f58'); D.rect(g, -2.2, 0, 4.4, 2.7, 0.18);
  g.fillStyle = ink(C.cream); many(g, () => { for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) D.rect(g, -2.0 + c * 1.38, 0.2 + r * 1.22, 1.24, 1.08, 0.1); });
  g.fillStyle = ink(C.roof); D.rect(g, -1.85, 0.2, 0.26, 0.86); g.fillStyle = ink(C.teal); D.rect(g, -1.55, 0.2, 0.26, 0.74); g.fillStyle = ink(C.sun); D.rect(g, -1.25, 0.2, 0.26, 0.92);
  g.fillStyle = ink(C.sky); D.ell(g, 0, 0.62, 0.42, 0.42);
  g.fillStyle = ink(C.pink); D.rect(g, 0.92, 0.2, 0.8, 0.5, 0.08); g.fillStyle = ink(C.sun); D.rect(g, 1.1, 0.68, 0.5, 0.4, 0.08);
  g.fillStyle = ink(C.sun); D.rect(g, -1.85, 1.42, 0.9, 0.5, 0.2); g.fillStyle = ink(C.roof, 'print'); D.ell(g, -1.4, 1.67, 0.14, 0.14);
  g.fillStyle = ink('#7fae62'); D.poly(g, [[-0.4, 1.42], [0.4, 1.42], [0, 2.2]]);
  g.fillStyle = ink(C.teal); D.rect(g, 0.95, 1.42, 0.3, 0.9); g.fillStyle = ink(C.roof); D.rect(g, 1.3, 1.42, 0.3, 0.76);
}, 4.7, 2.9, '玩具櫃');

export const plant = () => piece((g, ink) => {
  g.fillStyle = ink(C.roof); D.poly(g, [[-0.55, 0], [0.55, 0], [0.75, 1.0], [-0.75, 1.0]]);
  g.fillStyle = ink(C.cream); D.rect(g, -0.82, 0.9, 1.64, 0.22, 0.08);
  g.fillStyle = ink('#5f9a6a'); many(g, () => { D.ell(g, -0.6, 2.0, 0.34, 0.9, 0.45); D.ell(g, 0.6, 2.1, 0.34, 0.95, -0.45); });
  g.fillStyle = ink('#7fae62'); D.ell(g, 0, 2.3, 0.36, 1.25);
}, 2.6, 3.7, '盆栽');

export const smallTable = () => piece((g, ink) => {                                                                // 小桌子和兩張小椅子
  g.fillStyle = ink(C.sky); D.rect(g, -2.3, 0, 0.26, 1.5, 0.08); D.rect(g, -2.5, 0.75, 1.0, 0.22, 0.08); D.rect(g, -1.7, 0, 0.22, 0.85, 0.08);
  g.fillStyle = ink(C.pink); D.rect(g, 2.04, 0, 0.26, 1.5, 0.08); D.rect(g, 1.5, 0.75, 1.0, 0.22, 0.08); D.rect(g, 1.48, 0, 0.22, 0.85, 0.08);
  g.fillStyle = ink('#c98f58'); D.rect(g, -1.25, 0, 0.26, 1.15, 0.08); D.rect(g, 0.99, 0, 0.26, 1.15, 0.08);
  g.fillStyle = ink('#e6c08a'); D.rect(g, -1.6, 1.05, 3.2, 0.3, 0.12);
  g.fillStyle = ink(C.sun); D.rect(g, -0.9, 1.3, 0.7, 0.12, 0.04); g.fillStyle = ink(C.roof); D.rect(g, 0.2, 1.3, 0.2, 0.5, 0.06); g.fillStyle = ink(C.teal); D.rect(g, 0.45, 1.3, 0.2, 0.62, 0.06);
}, 5.2, 2.1, '小桌子');

export const cushion = (col = C.pink, s = 1) => piece((g, ink) => {
  g.scale(s, s);
  g.fillStyle = ink(col); many(g, () => { D.ell(g, 0, 0.55, 1.5, 0.75); D.rect(g, -1.3, 0, 2.6, 0.6, 0.2); });
  g.fillStyle = ink(P2.mix(col, '#fff3c8', 0.4)); D.ell(g, 0.1, 0.8, 0.9, 0.38);
  g.fillStyle = ink(C.cream, 'print'); D.ell(g, 0.1, 0.8, 0.14, 0.14);
}, 3.2 * s, 1.5 * s, '抱枕');

// 書包櫃：一塊立著的木板，上面一排掛勾。on = false 書包放在地上；on = true 書包掛在右邊的掛勾上。
export const hookboard = ({ on = false } = {}) => piece((g, ink) => {
  g.fillStyle = ink('#e6c08a'); D.rect(g, -1.4, 0, 2.8, 3.1, 0.25);
  g.fillStyle = ink('#c98f58'); D.rect(g, -1.55, 2.95, 3.1, 0.34, 0.12);
  g.fillStyle = ink('#c98f58', 'print'); D.rect(g, -1.4, 0, 2.8, 0.14);
  g.fillStyle = ink(C.cream); D.rect(g, -1.2, 2.25, 2.4, 0.3, 0.12);
  g.fillStyle = ink(C.pink); many(g, () => { D.ell(g, -0.68, 1.9, 0.46, 0.4); D.rect(g, -1.22, 1.6, 1.08, 0.2, 0.09); });       // 左邊掛著一頂小帽子
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -1.1, 1.82, 0.84, 0.08);
  const by = on ? 1.02 : 0;                                                                                        // 書包
  if (on) { g.fillStyle = ink(C.cream); D.rect(g, 0.52, 2.0, 0.14, 0.44, 0.05); }
  g.fillStyle = ink(C.sky); D.rect(g, 0.08, by, 1.02, 1.16, 0.28);
  g.fillStyle = ink(C.sun); D.rect(g, 0.26, by + 0.14, 0.66, 0.44, 0.12);
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, 0.2, by + 0.78, 0.78, 0.07, 0.03);
  g.fillStyle = ink(C.sun); many(g, () => { D.ell(g, -0.68, 2.4, 0.15, 0.15); D.ell(g, 0.59, 2.4, 0.15, 0.15); });               // 掛勾
}, 3.3, 3.5, on ? '書包櫃（掛著）' : '書包櫃');

export const sink = () => piece((g, ink) => {
  g.fillStyle = ink(C.pane); D.rect(g, -1.15, 1.9, 2.3, 1.35, 0.22);                                               // 後面的磁磚
  g.fillStyle = ink('#fffaf0', 'print'); many(g, () => { D.rect(g, -1.15, 2.5, 2.3, 0.06); D.rect(g, -0.42, 1.95, 0.06, 1.3); D.rect(g, 0.36, 1.95, 0.06, 1.3); });
  g.fillStyle = ink(C.teal); D.rect(g, -1.2, 0, 2.4, 1.75, 0.16);
  g.fillStyle = ink(C.tealDark, 'print'); D.rect(g, -0.03, 0.15, 0.06, 1.35);
  g.fillStyle = ink(C.cream, 'print'); many(g, () => { D.ell(g, -0.26, 0.95, 0.09, 0.09); D.ell(g, 0.26, 0.95, 0.09, 0.09); });
  g.fillStyle = ink(C.cream); D.rect(g, -1.36, 1.62, 2.72, 0.46, 0.16);                                             // 洗手台的檯面
  g.fillStyle = ink('#d6e9ea', 'print'); D.ell(g, -0.1, 1.9, 0.72, 0.13);
  g.fillStyle = ink('#8ea6bf'); many(g, () => { D.rect(g, -0.22, 2.0, 0.26, 0.86, 0.1); D.rect(g, -0.22, 2.62, 0.78, 0.26, 0.12); });   // 水龍頭
  g.fillStyle = ink(C.pink); D.ell(g, 0.88, 2.16, 0.26, 0.15);                                                       // 肥皂
}, 2.9, 3.4, '洗手台');

// 積木（一般的彩色建構積木）：底下一小堆，上面可以一塊一塊疊上去
const BRICK = [1.3, 0.68];
const drawBrick = (g, ink, x, y, col) => {
  g.fillStyle = ink(col); D.rect(g, x - BRICK[0] / 2 + 0.03, y, BRICK[0] - 0.06, BRICK[1], 0.1);
  g.fillStyle = ink(P2.mix(col, '#fff3c8', 0.55), 'print'); many(g, () => { D.ell(g, x - 0.3, y + 0.34, 0.14, 0.14); D.ell(g, x + 0.3, y + 0.34, 0.14, 0.14); });
};
export const brickPile = () => piece((g, ink) => {
  drawBrick(g, ink, -1.3, 0, C.teal); drawBrick(g, ink, 0, 0, C.roof); drawBrick(g, ink, 1.3, 0, C.sun);
  drawBrick(g, ink, -0.65, 0.66, C.sky); drawBrick(g, ink, 0.65, 0.66, C.pink);
  drawBrick(g, ink, 0, 1.32, '#7fae62');
}, 4.2, 2.2, '積木堆');
export const brick = (col) => piece((g, ink) => drawBrick(g, ink, 0, 0, col), 1.5, 0.8, '積木');

// 齒輪：畫在離地 cy 的高度（紙卡的底還是在地上，中間是空的）；進 App 之後繞自己的中心轉
export const gear = ({ r = 1.25, teeth = 10, col = C.roof, hub = C.cream, cy = 2.0, name = '齒輪' } = {}) => piece((g, ink) => {
  const step = Math.PI * 2 / teeth, ri = r * 0.8, pts = [];
  for (let i = 0; i < teeth; i++) for (const [rr, f] of [[ri, -0.27], [r, -0.15], [r, 0.15], [ri, 0.27]]) { const a = i * step + f * step; pts.push([Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  g.fillStyle = ink(col); D.poly(g, pts);
  g.fillStyle = ink(hub); D.ell(g, 0, cy, r * 0.4, r * 0.4);
  g.fillStyle = ink(P2.shade(col, -0.22), 'print'); many(g, () => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; D.ell(g, Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.1, r * 0.1); } });
  g.fillStyle = ink(col, 'print'); D.ell(g, 0, cy, r * 0.13, r * 0.13);
}, r * 2 + 0.3, cy + r + 0.2, name);

export const gearBoard = () => piece((g, ink) => {                                                                 // 齒輪後面那塊板子（背景）
  g.fillStyle = ink('#c98f58'); many(g, () => { D.rect(g, -2.3, 0, 0.36, 0.6, 0.08); D.rect(g, 1.94, 0, 0.36, 0.6, 0.08); });
  g.fillStyle = ink('#c98f58'); D.rect(g, -2.75, 0.3, 5.5, 4.05, 0.3);
  g.fillStyle = ink('#fbf0d6'); D.rect(g, -2.5, 0.55, 5.0, 3.55, 0.2);
  g.fillStyle = ink('#e6d3ac', 'print'); many(g, () => { for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) D.ell(g, -2.1 + i * 0.6, 0.95 + j * 0.68, 0.07, 0.07); });
}, 5.7, 4.5, '齒輪板');

export const xylophone = () => piece((g, ink) => {
  const cols = [C.roof, '#f08a3c', C.sun, '#7fae62', C.sky, '#9b7fc4'];
  g.fillStyle = ink('#c98f58'); many(g, () => { D.rect(g, -1.85, 0, 0.3, 0.7, 0.08); D.rect(g, 1.55, 0, 0.3, 0.8, 0.08); });
  g.fillStyle = ink('#e6c08a'); D.poly(g, [[-2.1, 0.45], [2.1, 0.6], [2.1, 1.5], [-2.1, 1.9]]);
  cols.forEach((col, i) => { g.fillStyle = ink(col); D.rect(g, -2.03 + i * 0.7, 0.28 + i * 0.05, 0.56, 2.0 - i * 0.2, 0.14); });
  g.fillStyle = ink('#fffaf0', 'print'); many(g, () => { cols.forEach((_, i) => { const x = -1.75 + i * 0.7, y0 = 0.28 + i * 0.05, h = 2.0 - i * 0.2; D.ell(g, x, y0 + 0.22, 0.08, 0.08); D.ell(g, x, y0 + h - 0.22, 0.08, 0.08); }); });
}, 4.5, 2.5, '木琴');
