// 首頁的兩個戶外場景（2026-12-14）。shots.js 的 block 決定是哪一個：
//   沒寫   家門口的街：出了家門，站在一條街上，每一棟建築是一個去處。
//   'far'  遠一點的地方（從街上右下的箭頭過來）：後面是博物館和公園，一條步道，前面一大塊工地的泥土地，上面停著三台機械。
// 下面先講街：
// 從後往前：天空和小山 → 幾棵樹 → 一排建築（房子、幼稚園、博物館、三間小店；是 shots.js 的 things，不在這裡）
// → 一大片廣場一樣的人行道（小熊站在這裡）→ 路緣 → 一條橫的馬路 → 路緣 → 前面的草地。
// 顏色跟玩滑步車的街道（world-street.js）、戶外共用的那一組（outdoor.js）是同一份，走進去的時候顏色才不會跳。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as props from './props.js';
import { FLAT, backdrop } from './outdoor.js';
import { PAVE, SEAM, CURB, ROAD, MARK } from './world-street.js';
import { DIRT, DIRT_DEEP, DIRT_EDGE } from './props-site.js';

export const harness = { ground: FLAT.lawn, shadow: C.shadow, kraft: C.kraft, grade: 'saturate(1.14) contrast(1.05)', light: [-0.7, 1.1, 0.4] };

export const ROW = -1;                                   // 建築站的那一條線
export const PLAZA = { far: -0.5, near: 6.6 };           // 人行道
export const ROADWAY = { far: 7.0, near: 11.6 };         // 馬路
export const ZEBRA = { x: -1.2, w: 4.4 };                // 斑馬線（通到前面的草地）
const BACK = 6.2;

export const YARD = { far: 6.9, x: 15.5 };              // 「遠一點的地方」前面那一大塊工地的泥土地：從這條線往前、左右到這裡

export function build(H, shot, put) {
  if (shot.block === 'far') return buildFar(H, shot, put);
  const [ox, oz] = shot.at;
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    const band = (z0, z1, col) => { x.fillStyle = col; x.fillRect(0, Z(z0), t.W, (z1 - z0) * GQ + 1); };
    const rr = (cx, cz, w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(cx - w / 2), Z(cz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
    x.fillStyle = FLAT.lawn; x.fillRect(0, 0, t.W, t.H);
    band(PLAZA.far, PLAZA.near, PAVE);
    x.fillStyle = P2.rgba(SEAM, 0.9);                                                                                  // 人行道的磚縫：很淡的直線
    for (let px = Math.floor((t.GX0 + ox) / 3.2) * 3.2; px < t.GX1 + ox; px += 3.2) x.fillRect(X(px), Z(PLAZA.far), 0.08 * GQ, (PLAZA.near - PLAZA.far) * GQ);
    band(PLAZA.near, ROADWAY.far, CURB); band(ROADWAY.far, ROADWAY.near, ROAD); band(ROADWAY.near, ROADWAY.near + 0.4, CURB);
    const mid = (ROADWAY.far + ROADWAY.near) / 2, zl = ZEBRA.x - ZEBRA.w / 2, zr = ZEBRA.x + ZEBRA.w / 2;
    for (let px = Math.floor((t.GX0 + ox) / 3.4) * 3.4; px < t.GX1 + ox; px += 3.4) {                                  // 馬路中間的虛線（斑馬線那一段不畫）
      if (px + 1.7 > zl - 1.2 && px < zr + 1.2) continue;
      rr(px + 0.85, mid, 1.7, 0.24, 0.12, MARK);
    }
    for (let pz = ROADWAY.far + 0.7; pz < ROADWAY.near - 0.3; pz += 1.05) rr(ZEBRA.x, pz, ZEBRA.w, 0.56, 0.12, MARK);   // 斑馬線
    for (const [px, pz, w, d] of [[-13.5, ROADWAY.near + 2.2, 7, 2.4], [12.5, ROADWAY.near + 1.8, 6, 2.0], [4.2, ROADWAY.near + 5.6, 5, 1.8]]) {   // 草地上深一階的幾塊
      x.fillStyle = FLAT.patch; x.beginPath(); x.ellipse(X(px), Z(pz), w / 2 * GQ, d / 2 * GQ, 0, 0, 7); x.fill();
    }
  });
  put('backdrop', () => backdrop({ near: true }), ox, ROW - BACK, {});
  [[-17.5, -3.2, 0], [-7.6, -3.6, 3], [3.9, -3.4, 2], [16.8, -3.3, 1], [-23, -2.6, 2], [23, -2.8, 0]].forEach(([x, z, i]) => put('tree', () => props.tree(13 + i * 7, i % 4 === 1), x, z, { sway: 0.7, slotted: false }));
}

/** 遠一點的地方：草地 → 樹 → 博物館和公園（shots.js 的 things）→ 一條步道（小熊站在這裡）→ 工地的泥土地（三台機械停在上面）。 */
function buildFar(H, shot, put) {
  const [ox, oz] = shot.at;
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    const band = (z0, z1, col) => { x.fillStyle = col; x.fillRect(0, Z(z0), t.W, (z1 - z0) * GQ + 1); };
    const rr = (cx, cz, w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(cx - w / 2), Z(cz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
    const blob = (cx, cz, w, d, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(X(cx), Z(cz), w / 2 * GQ, d / 2 * GQ, 0, 0, 7); x.fill(); };
    x.fillStyle = FLAT.lawn; x.fillRect(0, 0, t.W, t.H);
    for (const [px, pz, w, d] of [[-16, 2.6, 7, 2.2], [15.5, 1.4, 6, 2.0], [0.2, -2.2, 5, 1.6]]) blob(px, pz, w, d, FLAT.patch);     // 草地上深一階的幾塊
    band(PLAZA.far + 3.0, PLAZA.near - 0.6, PAVE);                                                                     // 步道
    x.fillStyle = P2.rgba(SEAM, 0.9);
    for (let px = Math.floor((t.GX0 + ox) / 3.2) * 3.2; px < t.GX1 + ox; px += 3.2) x.fillRect(X(px), Z(PLAZA.far + 3.0), 0.08 * GQ, (PLAZA.near - 0.6 - PLAZA.far - 3.0) * GQ);
    rr(-7.3, 0.9, 2.4, 4.0, 0.3, PAVE); rr(6.2, 0.9, 2.2, 4.0, 0.3, PAVE);                                             // 通到博物館門口、公園拱門的兩小段
    // 工地的泥土地：一大塊圓角的土色，邊緣深一階；上面幾塊深色的、幾道輪胎印、小石頭
    rr(0, YARD.far + 10.3, YARD.x * 2 + 0.5, 20.6, 1.6, DIRT_EDGE);
    rr(0, YARD.far + 10.5, YARD.x * 2, 20.6, 1.5, DIRT);
    for (const [px, pz, w, d] of [[-9.5, YARD.far + 6.6, 8, 2.2], [8.5, YARD.far + 7.4, 9, 2.4], [0.5, YARD.far + 9.6, 7, 1.8], [-3.5, YARD.far + 1.4, 6, 1.2]]) blob(px, pz, w, d, DIRT_DEEP);
    x.fillStyle = P2.rgba(DIRT_EDGE, 0.55);
    for (const pz of [YARD.far + 5.3, YARD.far + 5.9]) for (let px = -13.5; px < 13.5; px += 1.1) x.fillRect(X(px), Z(pz), 0.7 * GQ, 0.14 * GQ);   // 輪胎印
    for (const [px, pz] of [[-12.2, YARD.far + 2.2], [-5.1, YARD.far + 8.6], [4.4, YARD.far + 1.2], [11.8, YARD.far + 4.9], [1.5, YARD.far + 6.9], [-8.8, YARD.far + 4.6]]) blob(px, pz, 0.5, 0.26, DIRT_EDGE);
  });
  put('backdrop', () => backdrop({ near: true }), ox, ROW - BACK, {});
  [[-15.6, -3.2, 0], [-0.9, -3.3, 3], [13.6, -3.3, 1], [-22.5, -2.6, 2], [22.5, -2.8, 0]].forEach(([x, z, i]) => put('tree', () => props.tree(13 + i * 7, i % 4 === 1), x, z, { sway: 0.7, slotted: false }));
}
