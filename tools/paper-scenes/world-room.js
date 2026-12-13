// 照顧小熊的房間（診間、牙醫、理髮店、浴室）：一片地板、後面一面牆。四間共用，差別在 shot.room（顏色和牆上掛什麼在 props-care.js）。
// 鏡頭拉得很近（across 12 左右）：App 的那隻大小熊要站在裡面，所以這個世界裡的東西都很大。
// 座標：z 越大越靠近鏡頭，牆在 z = WALL_Z；小熊站在 z ≈ 3.7、x ≈ -1.9（畫面左半的中間），櫃子在右半。
// 光從左邊橫著來（跟教室一樣）：影子往右倒，不會倒到牆後面去。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as care from './props-care.js';

export const harness = { ground: '#f1e9da', shadow: '#6a4a26', kraft: C.kraft, grade: 'saturate(1.12) contrast(1.04)', light: [-0.7, 1.1, 0.06] };
export const view = { maxBlur: 4 };

const WALL_Z = 0.5;

export function build(H, shot, put) {
  const [ox, oz] = shot.at, k = care.ROOMS[shot.room], clean = !!H.look.clean;     // clean＝flat 畫法（跟出去玩同一種）：地板一個顏色加很淡的接縫
  if (!k) throw new Error('props-care.js 的 ROOMS 裡沒有這個房間：' + shot.room);
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    x.fillStyle = k.floor; x.fillRect(0, 0, t.W, t.H);
    const step = 1.3, x0 = Math.floor(t.GX0 / step) * step, z0 = Math.floor(t.GZ0 / step) * step;
    if (clean) {                                                                          // 乾淨的平塗：不分方磚、不畫格線，只有往鏡頭這邊的幾條很淡的接縫
      x.fillStyle = P2.rgba(k.line, 0.5);
      for (let px = x0; px < t.GX1; px += step) x.fillRect(t.X(px), 0, 0.05 * GQ, t.H);
    } else if (k.pattern === 'checker') {                                                 // 兩個顏色交錯的方磚（soft 畫法）
      x.fillStyle = k.floorB;
      for (let i = 0, px = x0; px < t.GX1; px += step, i++) for (let j = 0, pz = z0; pz < t.GZ1; pz += step, j++) if ((i + j) % 2) x.fillRect(t.X(px), t.Z(pz), step * GQ + 1, step * GQ + 1);
    } else {                                                                              // 一格一格的磁磚（只有線）
      x.fillStyle = k.line;
      for (let px = x0; px < t.GX1; px += step) x.fillRect(t.X(px), 0, 0.07 * GQ, t.H);
      for (let pz = z0; pz < t.GZ1; pz += step) x.fillRect(0, t.Z(pz), t.W, 0.07 * GQ);
    }
    // 小熊腳下的墊子
    const [rx, rz, rw, rd] = shot.rug || [-1.9, 3.55, 5.4, 2.5];
    const oval = (w, d, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(X(rx), Z(rz), w / 2 * GQ, d / 2 * GQ, 0, 0, 7); x.fill(); };
    oval(rw, rd, k.rugRim); oval(rw - 0.5, rd - 0.5, k.rug);
    x.fillStyle = P2.rgba('#6a4a26', clean ? 0.07 : 0.14); x.fillRect(0, Z(WALL_Z), t.W, 0.45 * GQ);     // 牆腳的影子
  });
  put('wall', () => care.wall(shot.room), 0, WALL_Z, {});
}
