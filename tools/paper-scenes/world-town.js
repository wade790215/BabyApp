// 首頁的「街上」（2026-12-14 場景式首頁第二階段）：出了家門，站在一條街上，每一棟建築是一個去處。
// 從後往前：天空和小山 → 幾棵樹 → 一排建築（房子、幼稚園、博物館、三間小店；是 shots.js 的 things，不在這裡）
// → 一大片廣場一樣的人行道（小熊站在這裡）→ 路緣 → 一條橫的馬路 → 路緣 → 前面的草地（公園的入口、工地）。
// 顏色跟玩滑步車的街道（world-street.js）、戶外共用的那一組（outdoor.js）是同一份，走進去的時候顏色才不會跳。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as props from './props.js';
import { FLAT, backdrop } from './outdoor.js';
import { PAVE, SEAM, CURB, ROAD, MARK } from './world-street.js';

export const harness = { ground: FLAT.lawn, shadow: C.shadow, kraft: C.kraft, grade: 'saturate(1.14) contrast(1.05)', light: [-0.7, 1.1, 0.4] };

export const ROW = -1;                                   // 建築站的那一條線
export const PLAZA = { far: -0.5, near: 6.6 };           // 人行道
export const ROADWAY = { far: 7.0, near: 11.6 };         // 馬路
export const ZEBRA = { x: -1.2, w: 4.4 };                // 斑馬線（通到前面的草地）
const BACK = 6.2;

export function build(H, shot, put) {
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
    rr(ZEBRA.x, ROADWAY.near + 4.4, ZEBRA.w - 1.2, 8.2, 0.3, PAVE);                                                    // 過了馬路往前的一小段路
    for (const [px, pz, w, d] of [[-13.5, ROADWAY.near + 2.2, 7, 2.4], [12.5, ROADWAY.near + 1.8, 6, 2.0], [4.2, ROADWAY.near + 5.6, 5, 1.8]]) {   // 草地上深一階的幾塊
      x.fillStyle = FLAT.patch; x.beginPath(); x.ellipse(X(px), Z(pz), w / 2 * GQ, d / 2 * GQ, 0, 0, 7); x.fill();
    }
  });
  put('backdrop', () => backdrop({ near: true }), ox, ROW - BACK, {});
  [[-17.5, -3.2, 0], [-7.6, -3.6, 3], [3.9, -3.4, 2], [16.8, -3.3, 1], [-23, -2.6, 2], [23, -2.8, 0]].forEach(([x, z, i]) => put('tree', () => props.tree(13 + i * 7, i % 4 === 1), x, z, { sway: 0.7, slotted: false }));
}
