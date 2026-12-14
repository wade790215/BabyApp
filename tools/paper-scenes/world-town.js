// 首頁的戶外（2026-12-14）：六頁排成一條路，shots.js 的 block 決定是哪一頁（使用者看了兩景的版本說每個地方要各自一頁）。
//   'front'   家門口      'school'  幼稚園      'shops'   商店街
//   'park'    公園        'museum'  博物館      'site'    工地（路的盡頭）
// 每一頁從後往前都是同一個排法，換頁的時候才像沿著同一條路走過去：
//   天空和小山 → 幾棵樹 → 這一頁的主角（房子、學校、小店…；是 shots.js 的 things，不在這裡）
//   → 人行道（小熊站在這裡）→ 路緣 → 一條橫的馬路（鏡頭拉近之後只在最下面露出一條邊）。
// 不一樣的只有：家門口有斑馬線；公園、博物館的人行道往後接一小段路到門口；工地整片是泥土地（路到這裡就沒了）。
// 顏色跟玩滑步車的街道（world-street.js）、戶外共用的那一組（outdoor.js）是同一份，走進去的時候顏色才不會跳。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as props from './props.js';
import { FLAT, backdrop } from './outdoor.js';
import { PAVE, SEAM, CURB, ROAD, MARK } from './world-street.js';
import { DIRT, DIRT_DEEP, DIRT_EDGE } from './props-site.js';

export const harness = { ground: FLAT.lawn, shadow: C.shadow, kraft: C.kraft, grade: 'saturate(1.14) contrast(1.05)', light: [-0.7, 1.1, 0.4] };

export const ROW = -1;                                   // 主角站的那一條線
export const PLAZA = { far: -0.5, near: 6.6 };           // 人行道
export const ROADWAY = { far: 7.0, near: 11.6 };         // 馬路
export const ZEBRA = { x: -1.2, w: 4.4 };                // 斑馬線（只有家門口有）
const BACK = 6.2;
const DIRT_FAR = -6.4;                                    // 工地的泥土地從這裡開始（再後面是草地）

// 每一頁不一樣的地方。trees：[x, z, 第幾種]；walk：人行道往後接到門口的那一小段 [x, 寬]；dirt：後面和前面都是工地的泥土地
const BLOCKS = {
  front: { zebra: true, trees: [[-12.5, -3.4, 0], [9.5, -3.6, 3], [16.5, -3.0, 1], [-19, -2.6, 2]] },
  school: { trees: [[-12.8, -3.4, 2], [12.6, -3.5, 0], [-19, -2.8, 1], [19, -2.6, 3]] },
  shops: { trees: [[-11.6, -3.4, 1], [0.2, -4.4, 2], [11.9, -3.4, 0], [-18.5, -2.6, 3], [18.5, -2.8, 2]] },
  park: { walk: [0, 2.2], trees: [[-10.8, -3.6, 0], [10.6, -3.4, 2], [-17, -2.6, 1], [17, -2.8, 3]] },
  museum: { walk: [0, 3.0], trees: [[-11.4, -3.4, 3], [11.6, -3.6, 1], [-18, -2.6, 0], [18, -2.8, 2]] },
  site: { dirt: true, trees: [[-13.5, -4.6, 2], [14, -4.8, 0]] },
};
export const BLOCK_IDS = Object.keys(BLOCKS);

export function build(H, shot, put) {
  const block = BLOCKS[shot.block];
  if (!block) throw new Error('world-town.js 沒有這一頁：' + shot.block + '（有 ' + BLOCK_IDS.join('、') + '）');
  const [ox, oz] = shot.at;
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    const band = (z0, z1, col) => { x.fillStyle = col; x.fillRect(0, Z(z0), t.W, (z1 - z0) * GQ + 1); };
    const rr = (cx, cz, w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(cx - w / 2), Z(cz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
    const blob = (cx, cz, w, d, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(X(cx), Z(cz), w / 2 * GQ, d / 2 * GQ, 0, 0, 7); x.fill(); };
    x.fillStyle = FLAT.lawn; x.fillRect(0, 0, t.W, t.H);
    if (block.dirt) {                                                                                                  // 工地：路到這裡就沒了，整片都是泥土地（後面留一條草地）
      band(DIRT_FAR, DIRT_FAR + 40, DIRT);
      band(DIRT_FAR, DIRT_FAR + 0.22, DIRT_EDGE);
      for (const [px, pz, w, d] of [[-8.5, -2.6, 8, 1.8], [7.5, -3.2, 9, 2.0], [0.5, 1.6, 7, 1.4], [-9.5, 5.4, 8, 2.0], [8.5, 7.4, 9, 2.2]]) blob(px, pz, w, d, DIRT_DEEP);
      x.fillStyle = P2.rgba(DIRT_EDGE, 0.55);
      for (const pz of [2.6, 3.2]) for (let px = -15; px < 15; px += 1.1) x.fillRect(X(px), Z(pz), 0.7 * GQ, 0.14 * GQ);   // 輪胎印
      for (const [px, pz] of [[-12.2, 0.9], [-5.1, 5.6], [4.4, 1.0], [11.8, 3.9], [1.5, 6.9], [-8.8, 3.6]]) blob(px, pz, 0.5, 0.26, DIRT_EDGE);
      return;
    }
    for (const [px, pz, w, d] of [[-9, -3.0, 7, 1.8], [8.5, -2.4, 6, 1.6]]) blob(px, pz, w, d, FLAT.patch);            // 後面草地上深一階的幾塊
    if (block.walk) rr(block.walk[0], PLAZA.far - 1.2, block.walk[1], 3.2, 0.3, PAVE);                                 // 通到門口的那一小段
    band(PLAZA.far, PLAZA.near, PAVE);
    x.fillStyle = P2.rgba(SEAM, 0.9);                                                                                  // 人行道的磚縫：很淡的直線
    for (let px = Math.floor((t.GX0 + ox) / 3.2) * 3.2; px < t.GX1 + ox; px += 3.2) x.fillRect(X(px), Z(PLAZA.far), 0.08 * GQ, (PLAZA.near - PLAZA.far) * GQ);
    band(PLAZA.near, ROADWAY.far, CURB);
    band(ROADWAY.far, ROADWAY.near, ROAD); band(ROADWAY.near, ROADWAY.near + 0.4, CURB);
    const mid = (ROADWAY.far + ROADWAY.near) / 2, zl = ZEBRA.x - ZEBRA.w / 2, zr = ZEBRA.x + ZEBRA.w / 2;
    for (let px = Math.floor((t.GX0 + ox) / 3.4) * 3.4; px < t.GX1 + ox; px += 3.4) {                                  // 馬路中間的虛線（斑馬線那一段不畫）
      if (block.zebra && px + 1.7 > zl - 1.2 && px < zr + 1.2) continue;
      rr(px + 0.85, mid, 1.7, 0.24, 0.12, MARK);
    }
    if (block.zebra) for (let pz = ROADWAY.far + 0.7; pz < ROADWAY.near - 0.3; pz += 1.05) rr(ZEBRA.x, pz, ZEBRA.w, 0.56, 0.12, MARK);
  });
  put('backdrop', () => backdrop({ near: true }), ox, ROW - BACK, {});
  block.trees.forEach(([x, z, i]) => put('tree', () => props.tree(13 + i * 7, i % 4 === 1), x, z, { sway: 0.7, slotted: false }));
}
