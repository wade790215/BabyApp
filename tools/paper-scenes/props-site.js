// 工地的紙卡（2026-12-14）：停在首頁戶外工地那一頁的三台機械，和工地三個畫面背景裡的佈景（貨櫃屋、圍欄、三角錐、土堆、水泥管）。
// **機械的畫法是 machines.js 那一份**（App 裡手指操作的那三台也是它畫的），所以場景裡停著的跟點進去操作的是同一台；
// 這裡只管縮到場景的大小、把每個顏色過一手紙卡的 ink()。油壓缸不畫（缸和手臂中間圍出來的洞會被填成白紙）。
import { C, D, many, piece } from './props.js';
import { MACHINES, MACHINE_COLORS, PRINT_ROLES, drawMachine } from './machines.js';

export const DIRT = '#ecd3a8', DIRT_DEEP = '#e0bf8c', DIRT_EDGE = '#d6b27c';
const M = MACHINE_COLORS;
const UNITS = 4.2 / 1000;                                   // 機械的設計座標 1000（＝ App 裡的 1 S）在場景裡是幾個世界單位（小熊 3.25 高）
// 每台停著的時候擺什麼姿勢、這張卡在設計座標裡左右佔到哪（[x0, x1]）、多高
const PARKED = {
  digger: { pose: { boom: 0, stick: -30, bucket: -20 }, span: [120, 1700], top: 1290, name: '挖土機' },   // 小臂往裡收：整台比較窄
  dozer: { pose: { lift: 4 }, span: [140, 1330], top: 810, name: '推土機' },
  crane: { pose: { luff: -12 }, span: [140, 1510], top: 1200, name: '吊車' },
};

/** 一台停著的機械。s：再縮放幾倍。 */
function machine(id, s = 1) {
  const m = MACHINES[id], park = PARKED[id], k = UNITS * s, mid = (park.span[0] + park.span[1]) / 2;
  const wrap = (ink) => (role, color) => ink(color, PRINT_ROLES.includes(role) ? 'print' : undefined);
  return piece((g, ink) => {
    g.save(); g.scale(k, -k); g.translate(-mid, -m.ground);
    if (id === 'crane') { g.fillStyle = ink(M.navy); g.beginPath(); g.rect(m.origin[0] - 600, m.ground - 160, 1180, 110); g.fill(); }   // 底盤下面墊一塊：輪子、撐腳、底盤中間不留洞
    drawMachine(g, id, park.pose, { wrap: wrap(ink), struts: false });
    g.restore();
  }, (park.span[1] - park.span[0]) * k + 0.2, park.top * k + 0.1, park.name, 46 / Math.min(1, s));   // piece 的寬是整張的寬（畫布左右各一半）
}
export const excavator = (s = 1) => machine('digger', s);
export const bulldozer = (s = 1) => machine('dozer', s);
export const crane = (s = 1) => machine('crane', s);

/** 機械站的那條線（工地三個畫面的背景裡）：一條很矮的土埂。它在畫面上的位置會寫進位置表（slots[0]），App 的機械就站在它的底。 */
export const groundRow = (len = 18) => piece((g, ink) => {
  g.fillStyle = ink(DIRT_DEEP); D.rect(g, -len / 2, 0, len, 0.16, 0.08);
}, len + 0.2, 0.3, '地面線', 40);

/** 工地的貨櫃屋。 */
export const cabin = (col = '#8fc7c2') => piece((g, ink) => {
  g.fillStyle = ink('#6f7f8f'); many(g, () => { D.rect(g, -2.7, 0, 0.5, 0.5); D.rect(g, 2.2, 0, 0.5, 0.5); });
  g.fillStyle = ink(col); D.rect(g, -3.1, 0.4, 6.2, 3.3, 0.25);
  g.fillStyle = ink('#fff8e6', 'print'); D.rect(g, -3.1, 3.2, 6.2, 0.5, 0.25);
  g.fillStyle = ink('#9fd4f0', 'print'); many(g, () => { D.rect(g, -2.5, 1.7, 1.5, 1.1, 0.15); D.rect(g, -0.7, 1.7, 1.5, 1.1, 0.15); });
  g.fillStyle = ink('#f6c544', 'print'); D.rect(g, 1.45, 0.4, 1.15, 2.5, 0.12);
  g.fillStyle = ink(M.navy, 'print'); D.ell(g, 2.3, 1.6, 0.1, 0.1);
}, 6.6, 3.9, '貨櫃屋', 40);

/** 一排紅白相間的圍欄。n：幾節。 */
export const barrier = (n = 3) => piece((g, ink) => {
  const w = 2.2, x0 = -n * w / 2;
  g.fillStyle = ink('#6f7f8f'); many(g, () => { for (let i = 0; i <= n; i++) D.rect(g, x0 + i * w - 0.09, 0, 0.18, 1.5, 0.06); });
  g.fillStyle = ink('#fff8e6'); many(g, () => { D.rect(g, x0, 0.9, n * w, 0.42, 0.1); D.rect(g, x0, 0.3, n * w, 0.3, 0.1); });
  g.fillStyle = ink('#ef7a63', 'print'); many(g, () => { for (let i = 0; i < n * 4; i += 2) D.rect(g, x0 + i * w / 4 + 0.06, 0.9, w / 4, 0.42); });
}, n * 2.2 + 0.4, 1.6, '圍欄', 40);

/** 幾個三角錐。 */
export const cones = (n = 2, s = 1) => piece((g, ink) => {
  g.scale(s, s);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 1.25;
    g.fillStyle = ink('#f58423'); many(g, () => { D.rect(g, x - 0.5, 0, 1.0, 0.2, 0.08); D.poly(g, [[x - 0.36, 0.15], [x + 0.36, 0.15], [x + 0.1, 1.3], [x - 0.1, 1.3]]); });
    g.fillStyle = ink('#fff8e6', 'print'); D.poly(g, [[x - 0.27, 0.55], [x + 0.27, 0.55], [x + 0.2, 0.85], [x - 0.2, 0.85]]);
  }
}, (n * 1.25 + 0.3) * s, 1.4 * s, '三角錐', 46);

/** 一堆土（背景裡的，不能挖）。 */
export const dirtPile = (s = 1) => piece((g, ink) => {
  g.scale(s, s);
  g.fillStyle = ink('#c99a6b'); g.beginPath(); g.moveTo(-3.2, 0); g.bezierCurveTo(-2.6, 1.7, -1.2, 2.5, 0, 2.5); g.bezierCurveTo(1.3, 2.5, 2.7, 1.6, 3.2, 0); g.closePath(); g.fill();
  g.fillStyle = ink('#ddb588', 'print'); D.ell(g, -0.7, 1.6, 1.0, 0.42, 0.35);
  g.fillStyle = ink('#b5845a', 'print'); many(g, () => { D.ell(g, 1.0, 1.0, 0.16, 0.16); D.ell(g, -1.4, 0.6, 0.18, 0.18); D.ell(g, 0.3, 0.45, 0.13, 0.13); });
}, 6.6 * s, 2.6 * s, '土堆', 40);

/** 疊起來的三根水泥管。 */
export const pipes = () => piece((g, ink) => {
  g.fillStyle = ink('#c9ced6'); many(g, () => { D.ell(g, -0.95, 0.9, 0.9, 0.9); D.ell(g, 0.95, 0.9, 0.9, 0.9); D.ell(g, 0, 2.45, 0.9, 0.9); D.rect(g, -0.6, 0.6, 1.2, 1.4); });
  g.fillStyle = ink('#8d98ad', 'print'); many(g, () => { D.ell(g, -0.95, 0.9, 0.56, 0.56); D.ell(g, 0.95, 0.9, 0.56, 0.56); D.ell(g, 0, 2.45, 0.56, 0.56); });
}, 4.0, 3.5, '水泥管', 40);
