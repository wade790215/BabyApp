// 博物館（恐龍館）裡面的世界（2026-12-13）：一片地板、後面一大面牆（一張很寬的紙卡，立在 z = WALL_Z）。
// 三個房間共用這一支，差別在 shot.room：lobby 入口、hall 恐龍廳、lab 發現室——牆上有什麼在 props-museum.js 的 wall(room)，
// 地板的顏色和地毯在下面的 FLOORS。每個房間可以點的東西都在 shots.js 擺。
// 座標跟教室一樣：z 越大越靠近鏡頭，牆在 z = -2；牆上的東西擺在牆前面一點點（z = -1.6 左右）。
// 光從左邊橫著來：影子往右倒、不往後倒，才不會倒到牆「後面」去。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as museum from './props-museum.js';

export const harness = { ground: '#f1e9da', shadow: '#6a4a26', kraft: C.kraft, grade: 'saturate(1.12) contrast(1.04)', light: [-0.7, 1.1, 0.06] };
export const view = { maxBlur: 4 };

const WALL_Z = -2;
// floor／line：地板和大塊石板之間那條很淡的線；rug：[中心 x, 中心 z, 寬, 深, 外圈的顏色, 裡面的顏色]
const FLOORS = {
  // 入口：兩種顏色一格一格的石地板（checker），一條紅地毯從門口鋪到拱門
  lobby: { floor: '#f5eddd', line: '#e6dac3', checker: '#ebe0ca', wallZ: -2.5, rug: [1.8, 2.5, 7.4, 9.6, '#e58f7c', '#f4b5a2'] },
  hallOld: { floor: '#eef0ee', line: '#dcdfdd', rug: [0.6, 0.2, 13.4, 3.4, '#c9dedb', '#dfecea'] },
  // 恐龍廳：木地板（只有直的接縫）、牆在更後面；骨架站在一塊沙地上（island: [中心 x, 中心 z, 半徑 x, 半徑 z]），外圈一道深色的木頭邊；prints＝地上的腳印 [x, z]
  hall: { floor: '#ecd2ab', line: '#dfbf93', planks: true, wallZ: -4, island: [0.2, -1.6, 7.7, 1.8], prints: [[-6.6, 3.9], [-5.3, 2.9], [-6.9, 1.9], [-5.6, 0.9]] },
  lab: { floor: '#f3dfb8', line: '#e3c89a', rug: [0.3, 2.6, 15.4, 7.0, '#8fc7c2', '#dcefe9'] },      // 裡面不用奶油色：挖出來的骨頭是奶油色的，會看不見
};

export function build(H, shot, put) {
  const [ox, oz] = shot.at, k = FLOORS[shot.room];
  if (!k) throw new Error('world-museum.js 的 FLOORS 裡沒有這個房間：' + shot.room);
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    x.fillStyle = k.floor; x.fillRect(0, 0, t.W, t.H);
    const step = 3, x0 = Math.floor(t.GX0 / step) * step, z0 = Math.floor(t.GZ0 / step) * step;
    if (k.checker) { x.fillStyle = k.checker; for (let px = x0; px < t.GX1; px += step) for (let pz = z0; pz < t.GZ1; pz += step) if ((Math.round(px / step) + Math.round(pz / step)) & 1) x.fillRect(t.X(px), t.Z(pz), step * GQ, step * GQ); }
    x.fillStyle = P2.rgba(k.line, 0.9);                                                   // 大塊的地板：只有很淡的接縫
    for (let px = x0; px < t.GX1; px += step) x.fillRect(t.X(px), 0, 0.06 * GQ, t.H);
    if (shot.room !== 'lab' && !k.planks) for (let pz = z0; pz < t.GZ1; pz += step) x.fillRect(0, t.Z(pz), t.W, 0.06 * GQ);   // 發現室、恐龍廳是木地板：只有直的
    if (k.planks) for (let px = x0 + step / 2; px < t.GX1; px += step) x.fillRect(t.X(px), 0, 0.06 * GQ, t.H);
    if (k.rug) {
      const [rx, rz, rw, rd, rim, inner] = k.rug;
      const rr = (w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(rx - w / 2), Z(rz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
      rr(rw, rd, 1.6, rim); rr(rw - 1.2, rd - 1.2, 1.2, inner);
    }
    const oval = (cx, cz, rx, rz, col, rot = 0) => { x.fillStyle = col; x.beginPath(); x.ellipse(X(cx), Z(cz), rx * GQ, rz * GQ, rot, 0, 7); x.fill(); };
    if (k.island) {
      const [cx, cz, rx, rz] = k.island;
      oval(cx, cz, rx + 0.46, rz + 0.4, '#9a6f4a'); oval(cx, cz, rx, rz, '#fbeecb');                  // 木頭邊、沙
      for (let i = 0; i < 26; i++) oval(cx + (((i * 7919) % 97) / 97 - 0.5) * rx * 1.5, cz + (((i * 104729) % 89) / 89 - 0.5) * rz * 1.2, 0.16, 0.1, i % 3 ? '#ecd9a8' : '#fffaf0');
    }
    for (const [px, pz] of k.prints || []) { oval(px, pz, 0.34, 0.4, '#f8e8cc'); for (const d of [-0.34, 0, 0.34]) oval(px + d, pz - 0.5 + Math.abs(d) * 0.3, 0.13, 0.2, '#f8e8cc'); }   // 三趾的腳印
    x.fillStyle = P2.rgba('#6a4a26', 0.07); x.fillRect(0, Z(k.wallZ ?? WALL_Z), t.W, 0.7 * GQ);      // 牆腳的影子
  });
  put('wall', () => museum.wall(shot.room), 0, k.wallZ ?? WALL_Z, {});
}
