// 玩滑步車的街道（2026-12-13）。只有 flat 畫法（乾淨的平塗），地面只印幾塊顏色。
// 三種街區共用這一支，差別在 shot.block：
//   home  家門口：後面一棟房子和矮籬笆，中間一大片人行道，最下面露出一點馬路
//   walk  人行道：後面一排矮籬笆和樹，人行道和最下面那一點馬路跟 home 一樣
//   cross 路口：前面是這一邊的人行道，中間一條橫的馬路（斑馬線、停止線、中間的虛線），後面是對面的人行道
// 每個街區是自己的一小塊世界（座標各自從 0 附近開始，z 越大越靠近鏡頭），不是連在一起的一條街。
// 第四個地點（公園）用的是 world-park.js。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as props from './props.js';
import { FLAT, backdrop } from './outdoor.js';
import * as street from './props-street.js';

export const PAVE = '#f8eedb', SEAM = '#eadfc6', CURB = '#eadbbd', ROAD = '#d5dce2', MARK = '#fcf9ef';   // 首頁的街上（world-town.js）也用這一組
export const harness = { ground: PAVE, shadow: C.shadow, kraft: C.kraft, grade: 'saturate(1.14) contrast(1.05)', light: [-0.7, 1.1, 0.4] };

export const WALK = { far: -3.4, near: 3.5 };                       // home／walk：人行道從哪裡到哪裡（再往前是路緣和馬路）
export const ROADWAY = { far: -6.7, near: 0 };                      // cross：馬路從哪裡到哪裡
export const FAR_WALK = -9.6;                                       // cross：對面的人行道到這裡為止（再後面是草地）
export const ZEBRA = { x: 1.7, w: 6.6 };                            // cross：斑馬線的中心和寬
export const HOUSE = { x: 0.4, z: -5.0 };                           // home：房子立在哪裡
const BACK = 6.2;                                                   // 最後面那片天空和小山立在鏡頭對著的那一點後面多遠

export function build(H, shot, put) {
  const [ox, oz] = shot.at, block = shot.block;
  if (!['home', 'walk', 'cross'].includes(block)) throw new Error('world-street.js 沒有這種街區：' + block);
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    const band = (z0, z1, col) => { x.fillStyle = col; x.fillRect(0, Z(z0), t.W, (z1 - z0) * GQ + 1); };              // z0 遠、z1 近
    const rr = (cx, cz, w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(cx - w / 2), Z(cz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
    const seams = (z0, z1) => {                                                                                       // 人行道的磚：只有很淡的直線
      x.fillStyle = P2.rgba(SEAM, 0.9);
      for (let px = Math.floor((t.GX0 + ox) / 2.6) * 2.6; px < t.GX1 + ox; px += 2.6) x.fillRect(X(px), Z(z0), 0.07 * GQ, (z1 - z0) * GQ);
    };
    x.fillStyle = FLAT.lawn; x.fillRect(0, 0, t.W, t.H);
    if (block !== 'cross') {
      band(WALK.far, WALK.near, PAVE); seams(WALK.far, WALK.near);
      band(WALK.near, WALK.near + 0.4, CURB); band(WALK.near + 0.4, WALK.near + 40, ROAD);
      if (block === 'home') rr(HOUSE.x + street.DOORWAY.x, (HOUSE.z + WALK.far) / 2, street.DOORWAY.w + 0.6, WALK.far - HOUSE.z + 0.6, 0.2, PAVE);   // 門口到人行道的一小段
      return;
    }
    band(FAR_WALK, ROADWAY.far - 0.3, PAVE); seams(FAR_WALK, ROADWAY.far - 0.3);
    band(ROADWAY.far - 0.3, ROADWAY.far, CURB); band(ROADWAY.far, ROADWAY.near, ROAD); band(ROADWAY.near, ROADWAY.near + 0.3, CURB);
    band(ROADWAY.near + 0.3, ROADWAY.near + 40, PAVE); seams(ROADWAY.near + 0.3, ROADWAY.near + 40);
    const mid = (ROADWAY.far + ROADWAY.near) / 2, zl = ZEBRA.x - ZEBRA.w / 2, zr = ZEBRA.x + ZEBRA.w / 2;
    for (let px = Math.floor((t.GX0 + ox) / 2.8) * 2.8; px < t.GX1 + ox; px += 2.8) {                                 // 中間的虛線（斑馬線那一段不畫）
      if (px + 1.4 > zl - 1.6 && px < zr + 1.6) continue;
      rr(px + 0.7, mid, 1.4, 0.2, 0.1, MARK);
    }
    for (let pz = ROADWAY.far + 0.75; pz < ROADWAY.near - 0.3; pz += 1.02) rr(ZEBRA.x, pz, ZEBRA.w, 0.54, 0.12, MARK);  // 斑馬線：一格一格往對面排過去
    rr(zl - 0.8, (mid + ROADWAY.near) / 2, 0.3, ROADWAY.near - mid - 0.5, 0.1, MARK);                                 // 停止線：這一邊的車道在左邊、對面的車道在右邊
    rr(zr + 0.8, (mid + ROADWAY.far) / 2, 0.3, mid - ROADWAY.far - 0.5, 0.1, MARK);
  });

  put('backdrop', () => backdrop({ near: true }), ox, oz - BACK, {});
  const tree = (x, z, i) => put('tree', () => props.tree(13 + i * 7, i % 4 === 1), x, z, { sway: 0.7, slotted: false });
  const fences = (xs, z) => xs.forEach((x, i) => put('fence', () => props.fence(i), x, z, { yaw: i % 2 ? 0.08 : -0.08, seed: 340 + i }));
  if (block === 'home') {
    put('house', () => street.house(), HOUSE.x, HOUSE.z, {});
    fences([-7.7, -12.3, -16.9, 8.5, 13.1, 17.7], WALK.far - 0.3);
    tree(-9.6, -5.6, 0); tree(10.6, -5.9, 3);
  } else if (block === 'walk') {
    fences([-16.1, -11.5, -6.9, -2.3, 2.3, 6.9, 11.5, 16.1], WALK.far - 0.3);
    tree(-10.4, -5.9, 2); tree(2.4, -5.7, 0); tree(9.6, -5.9, 3);
  } else {
    tree(-7.4, FAR_WALK - 0.6, 3); tree(12.4, FAR_WALK - 1.1, 0);
    put('house', () => street.house(), 5.2, FAR_WALK - 1.0, {});
  }
}
