// 教室裡面的世界：木地板、中間一塊地墊、後面一大面牆（一張很寬的紙卡，立在 z = WALL_Z）。
// 一個「地點」＝這個世界＋ shots.js 擺的東西（教室、吃點心、午睡都是它，換擺的東西就好）。
// 座標：z 越大越靠近鏡頭，牆在 z = -2；牆上的東西（掛勾、齒輪）擺在牆前面一點點（z = -1.6 左右）。
// 光從左邊橫著來（light 的 z 很小）：影子往右倒、不往後倒，才不會倒到牆「後面」去。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as props from './props.js';

export const harness = { ground: '#ecd0a0', shadow: '#6a4a26', kraft: C.kraft, grade: 'saturate(1.12) contrast(1.04)', light: [-0.7, 1.1, 0.06] };
export const view = { maxBlur: 4 };

const WALL_Z = -2;
// 固定在這個世界裡的東西（名字 → 怎麼做、放哪）。地點可以用 omit 拿掉，或把同名的變成可以點的。
const FIXED = {
  wall: { make: () => props.wall(), x: 0, z: WALL_Z },
  shelf: { make: () => props.shelf(), x: 8.9, z: -1.2 },
  plant: { make: () => props.plant(), x: -9.4, z: -1.3, sway: 0.2 },
  table: { make: () => props.smallTable(), x: -9.2, z: 2.2, yaw: 0.12 },
};

export function build(H, shot, put) {
  const [ox, oz] = shot.at, clean = !!H.look.clean;               // clean＝flat 畫法：地板一個顏色加很淡的接縫，沒有每條木板的深淺
  H.printGround((t) => {
    const { x, GQ, rnd, washes } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    if (clean) {
      x.fillStyle = '#f3dfb8'; x.fillRect(0, 0, t.W, t.H);
      x.fillStyle = P2.rgba('#d9b27c', 0.2); for (let px = Math.floor(t.GX0 / 1.5) * 1.5; px < t.GX1; px += 1.5) x.fillRect(t.X(px), 0, 0.06 * GQ, t.H);
    } else washes(['#f1d9ac', '#e6c692', '#f4dfb6']);
    for (let px = Math.floor(t.GX0 / 1.5) * 1.5; px < t.GX1 && !clean; px += 1.5) {                 // 一條一條的木板（往鏡頭這邊排）
      x.fillStyle = P2.rgba(rnd() < 0.5 ? '#d9b27c' : '#f6e4bc', 0.16 + rnd() * 0.14); x.fillRect(t.X(px), 0, 1.5 * GQ, t.H);
      x.fillStyle = P2.rgba('#b98a5a', 0.5); x.fillRect(t.X(px), 0, 0.06 * GQ, t.H);
      for (let pz = t.GZ0 + rnd() * 6; pz < t.GZ1; pz += 5 + rnd() * 4) x.fillRect(t.X(px), t.Z(pz), 1.5 * GQ, 0.06 * GQ);   // 木板的接頭
    }
    const rr = (wx, wz, w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(wx - w / 2), Z(wz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
    if (!clean) rr(0.5, 2.75, 15.4, 7.0, 1.6, P2.rgba('#8a5a3a', 0.28));                             // 地墊（底下一點影子）
    rr(0.3, 2.6, 15.4, 7.0, 1.6, '#8fc7c2'); rr(0.3, 2.6, 14.2, 5.8, 1.2, '#fbf0d6');
    for (let i = 0; i < 9; i++) { x.fillStyle = [C.pink, C.sun, C.sky][i % 3]; x.beginPath(); x.arc(X(-5.9 + i * 1.55), Z(0.25), 0.26 * GQ, 0, 7); x.arc(X(-5.9 + i * 1.55), Z(4.95), 0.26 * GQ, 0, 7); x.fill(); }
    x.fillStyle = P2.rgba('#6a4a26', clean ? 0.07 : 0.22); x.fillRect(0, Z(WALL_Z), t.W, 0.7 * GQ);       // 牆腳的影子
  });
  const omit = new Set(shot.omit || []);
  for (const [name, f] of Object.entries(FIXED)) if (!omit.has(name)) put(name, f.make, f.x, f.z, { yaw: f.yaw || 0, sway: f.sway || 0 });
  // 最下面壓著畫面兩個角、糊糊的大東西（跟外面的世界一樣，讓它看起來像小模型）。平塗的畫法沒有模糊，不擺。
  if (H.look.plain) return;
  put('edge', () => props.ball(1, 3.2), H.frame.cx - H.frame.half(H.zBot + 2.4) * 0.98 + ox, H.zBot + 2.4 + oz, {});
  put('edge', () => props.cushion(C.pink, 2.4), H.frame.cx + H.frame.half(H.zBot + 2.8) * 0.98 + ox, H.zBot + 2.8 + oz, {});
}
