// 公園的世界（2026-12-12）：一大片草地，西邊一個池塘、中間一塊野餐墊、東邊一個噴水池的小廣場，一條彎彎的步道從西走到東。
// 最東邊是遊戲場（2026-12-13 加的：瞭望塔、管狀溜滑梯、寬滑梯、沙坑；遊具在 props-park.js，這裡只印沙坑的地面）。
// 只有 flat 畫法（乾淨的平塗），所以地面只印幾塊顏色。
// 一個「地點」＝這個世界＋一個鏡頭（shots.js 的 at）＋哪幾樣東西可以點。座標：z 越大越靠近鏡頭；三個地點的鏡頭都對著 z = -9.2 左右。
// 之後滑步車的最後一站也用這個世界（鏡頭對著草地的另一邊）。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as props from './props.js';
import { FLAT, backdrop } from './outdoor.js';
import { WATER, WATER_EDGE } from './props-park.js';

export const harness = { ground: FLAT.lawn, shadow: C.shadow, kraft: C.kraft, grade: 'saturate(1.14) contrast(1.05)', light: [-0.7, 1.1, 0.4] };

export const POND = { x: -22, z: -7.9, rx: 8.2, rz: 3.0 };          // 池塘（橢圓）
export const BLANKET = { x: 4.3, z: -4.4, w: 5.6, d: 3.4 };         // 野餐墊
export const PLAZA = { x: 22, z: -8.6, r: 4.3 };                    // 噴水池下面的圓形石板地
export const PIT = { x: 62.3, z: -5.7, w: 10.6, d: 8.4 };            // 遊戲場（2026-12-13，最東邊）：溜滑梯出口前面的沙坑
const BACK_Z = -14.5;                                                // 最後面那片天空和小山立在這裡
const pathZ = (x) => 1.2 + Math.sin(x * 0.16) * 1.3;               // 步道：在鏡頭前面彎彎地橫過去
// 後面的一排樹：[x, z, 種子]（'tree' + 編號可以用 omit 拿掉）
const TREES = [[-32, -12.6, 0], [-16.2, -13.2, 2], [-8.5, -12.8, 3], [7.5, -13.2, 5], [13.5, -12.6, 6], [30.5, -13.0, 7], [37, -12.6, 8], [55.5, -13.4, 9], [63.5, -13.8, 10], [76.5, -13.4, 11], [82, -13.0, 12]];

/** build(H, shot, put)：put 由 shoot.js 給，它知道哪幾樣是可以點的。 */
export function build(H, shot, put) {
  const [ox, oz] = shot.at;
  const omit = new Set(shot.omit || []);             // 'path'＝不要步道和上面的踏石（小熊問時間：App 自己畫踏石，背景的會搞混）；'tree' + 編號＝不要那一棵樹
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    x.fillStyle = FLAT.lawn; x.fillRect(0, 0, t.W, t.H);
    const oval = (cx, cz, rx, rz, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(X(cx), Z(cz), rx * GQ, rz * GQ, 0, 0, 7); x.fill(); };
    const rr = (cx, cz, w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(cx - w / 2), Z(cz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
    // 步道（主線橫過去，東邊一條岔路走到噴水池）
    const main = []; for (let wx = -46; wx <= 86; wx += 0.5) main.push([wx - ox, pathZ(wx) - oz]);
    const branch = []; for (let k = 0; k <= 1.001; k += 0.05) branch.push([PLAZA.x + Math.sin(k * 3.1) * 0.9 - ox, pathZ(PLAZA.x) + (PLAZA.z + PLAZA.r - 0.5 - pathZ(PLAZA.x)) * k - oz]);
    if (!omit.has('path')) for (const [w, col] of [[4.0, P2.rgba('#fffaf0', 0.85)], [3.3, C.path]]) { t.line(main, w, col); t.line(branch, w, col); }
    if (!omit.has('path')) for (let wx = -45, i = 0; wx < 86; wx += 1.3, i++) oval(wx, pathZ(wx) + (i % 2 ? 0.5 : -0.5), 0.62, 0.45, i % 3 === 0 ? C.stoneB : C.stoneA);   // 踏石
    // 池塘：外面一圈淡色的岸、裡面水色、兩三道淡白的短弧
    oval(POND.x, POND.z, POND.rx + 0.55, POND.rz + 0.45, '#f3ecd2'); oval(POND.x, POND.z, POND.rx, POND.rz, WATER_EDGE); oval(POND.x, POND.z + 0.12, POND.rx - 0.5, POND.rz - 0.38, WATER);
    x.strokeStyle = P2.rgba('#ffffff', 0.8); x.lineWidth = 0.12 * GQ; x.lineCap = 'round';
    for (const [cx, cz, w] of [[-24, -9.6, 1.6], [-18.2, -7.2, 1.3], [-25.5, -6.0, 1.1]]) { x.beginPath(); x.moveTo(X(cx - w / 2), Z(cz)); x.quadraticCurveTo(X(cx), Z(cz - 0.22), X(cx + w / 2), Z(cz)); x.stroke(); }
    // 野餐墊：兩個淡色交錯的格子布
    rr(BLANKET.x, BLANKET.z, BLANKET.w, BLANKET.d, 0.3, '#f7c1c6');
    x.save(); x.beginPath(); x.roundRect(X(BLANKET.x - BLANKET.w / 2), Z(BLANKET.z - BLANKET.d / 2), BLANKET.w * GQ, BLANKET.d * GQ, 0.3 * GQ); x.clip();
    const cell = 0.7;
    for (let i = 0; i * cell < BLANKET.w; i++) for (let j = 0; j * cell < BLANKET.d; j++) if ((i + j) % 2) { x.fillStyle = '#fdf3e2'; x.fillRect(X(BLANKET.x - BLANKET.w / 2 + i * cell), Z(BLANKET.z - BLANKET.d / 2 + j * cell), cell * GQ + 1, cell * GQ + 1); }
    x.restore();
    // 遊戲場的沙坑：一大片淡色的沙，外面一圈短短的木樁，沙上幾個小點
    rr(PIT.x, PIT.z, PIT.w + 0.7, PIT.d + 0.7, 2.4, '#c9a27c'); rr(PIT.x, PIT.z, PIT.w, PIT.d, 2.1, '#f6ecd2');
    for (let k = 0; k < 46; k++) oval(PIT.x + (((k * 7919) % 97) / 97 - 0.5) * (PIT.w - 1.6), PIT.z + (((k * 104729) % 89) / 89 - 0.5) * (PIT.d - 1.6), 0.13, 0.09, k % 3 ? '#ecdcb6' : '#fffaf0');
    // 噴水池的小廣場：圓形的石板地
    oval(PLAZA.x, PLAZA.z, PLAZA.r + 0.4, (PLAZA.r + 0.4) * 0.8, '#fffaf0'); oval(PLAZA.x, PLAZA.z, PLAZA.r, PLAZA.r * 0.8, '#f1e6cf');
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; oval(PLAZA.x + Math.cos(a) * (PLAZA.r - 0.8), PLAZA.z + Math.sin(a) * (PLAZA.r - 0.8) * 0.8, 0.5, 0.36, k % 2 ? C.stoneA : C.stoneB); }
  });

  put('backdrop', () => backdrop({ near: true }), ox, BACK_Z, {});
  for (const [x, z, i] of TREES) { if (omit.has('tree' + i)) continue; put('tree', () => props.tree(13 + i * 7, i % 4 === 1), x, z, { sway: 0.7, slotted: false }); }
}
