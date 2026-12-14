// 工地的世界（2026-12-14）：工地三個畫面（挖土機、推土機、吊車各一個）的背景。
// 從後往前：天空和小山 → 幾棵樹 → 一條草地 → 一大片整平的土地。機械站在 z = 0 那條線上（shots.js 用 marks 的 groundRow 量它在畫面的哪裡），
// **z = 0 前後留空**：App 的機械、土堆、箱子是程式疊上去的，背景在那一帶只能有地面。佈景（貨櫃屋、圍欄、三角錐…）都擺在後面，
// 是每個地點自己的 extra。只有 flat 畫法。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as props from './props.js';
import { FLAT, backdrop } from './outdoor.js';
import { DIRT, DIRT_DEEP, DIRT_EDGE } from './props-site.js';

export const harness = { ground: DIRT, shadow: C.shadow, kraft: C.kraft, grade: 'saturate(1.14) contrast(1.05)', light: [-0.7, 1.1, 0.4] };

export const YARD_FAR = -4.3;                 // 土地從這裡開始（再後面是草地）
const BACK_Z = -6.9;
const TREES = [[-18.5, -5.4, 0], [-10.2, -5.9, 3], [20.5, -5.8, 4]];        // 只在左邊和最右邊：中間和右上要留天空給手臂、吊臂

export function build(H, shot, put) {
  const [ox, oz] = shot.at;
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    const oval = (cx, cz, rx, rz, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(X(cx), Z(cz), rx * GQ, rz * GQ, 0, 0, 7); x.fill(); };
    x.fillStyle = DIRT; x.fillRect(0, 0, t.W, t.H);
    x.fillStyle = FLAT.lawn; x.fillRect(0, 0, t.W, Z(YARD_FAR));                                   // 後面的草地
    x.fillStyle = DIRT_EDGE; x.fillRect(0, Z(YARD_FAR), t.W, 0.22 * GQ);                           // 草地和土地中間的一條邊
    for (const [cx, cz, rx, rz] of shot.patches || [[-9, -2.4, 3.6, 0.8], [8, -2.9, 4.2, 0.9], [-1, 3.9, 5.2, 1.0], [11, 2.9, 3.4, 0.8]]) oval(cx, cz, rx, rz, DIRT_DEEP);   // 深一階的幾塊土
    x.fillStyle = P2.rgba(DIRT_EDGE, 0.7);                                                         // 機械前面的兩道輪胎印
    for (const z of [1.5, 2.3]) for (let px = -22; px < 22; px += 0.9) x.fillRect(X(px), Z(z), 0.5 * GQ, 0.14 * GQ);
    for (let k = 0; k < 40; k++) oval((((k * 7919) % 97) / 97 - 0.5) * 40, -3.8 + (((k * 104729) % 89) / 89) * 9.6, 0.14, 0.1, k % 3 ? DIRT_DEEP : '#f6e6c6');   // 小石頭
  });
  put('backdrop', () => backdrop({ near: true }), ox, BACK_Z, {});
  for (const [x, z, i] of TREES) put('tree', () => props.tree(13 + i * 7, i % 4 === 1), x, z, { sway: 0.7, slotted: false });
}
