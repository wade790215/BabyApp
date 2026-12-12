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
  lobby: { floor: '#f3ead9', line: '#e3d6bf', rug: [0.3, 2.6, 15.6, 6.6, '#f2b8a6', '#fbe6d2'] },
  hall: { floor: '#eef0ee', line: '#dcdfdd', rug: [0.6, 0.2, 13.4, 3.4, '#c9dedb', '#dfecea'] },
  lab: { floor: '#f3dfb8', line: '#e3c89a', rug: [0.3, 2.6, 15.4, 7.0, '#8fc7c2', '#dcefe9'] },      // 裡面不用奶油色：挖出來的骨頭是奶油色的，會看不見
};

export function build(H, shot, put) {
  const [ox, oz] = shot.at, k = FLOORS[shot.room];
  if (!k) throw new Error('world-museum.js 的 FLOORS 裡沒有這個房間：' + shot.room);
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    x.fillStyle = k.floor; x.fillRect(0, 0, t.W, t.H);
    x.fillStyle = P2.rgba(k.line, 0.9);                                                   // 大塊的地板：只有很淡的接縫
    const step = 3, x0 = Math.floor(t.GX0 / step) * step, z0 = Math.floor(t.GZ0 / step) * step;
    for (let px = x0; px < t.GX1; px += step) x.fillRect(t.X(px), 0, 0.06 * GQ, t.H);
    if (shot.room !== 'lab') for (let pz = z0; pz < t.GZ1; pz += step) x.fillRect(0, t.Z(pz), t.W, 0.06 * GQ);   // 發現室是木地板：只有直的
    const [rx, rz, rw, rd, rim, inner] = k.rug;
    const rr = (w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(rx - w / 2), Z(rz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
    rr(rw, rd, 1.6, rim); rr(rw - 1.2, rd - 1.2, 1.2, inner);
    x.fillStyle = P2.rgba('#6a4a26', 0.07); x.fillRect(0, Z(WALL_Z), t.W, 0.7 * GQ);      // 牆腳的影子
  });
  put('wall', () => museum.wall(shot.room), 0, WALL_Z, {});
}
