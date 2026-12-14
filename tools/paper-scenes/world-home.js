// 小熊的家（首頁的場景，2026-12-14 草圖）：一片木地板、後面一面牆、中間一塊圓地毯。
// 鏡頭比照顧小熊的房間遠（across 18 左右）：一頁要放得下六個入口和小熊。光從左邊橫著來，影子不會倒到牆後面。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as home from './props-home.js';

export const harness = { ground: home.HOME.floor, shadow: '#6a4a26', kraft: C.kraft, grade: 'saturate(1.12) contrast(1.04)', light: [-0.7, 1.1, 0.06] };
export const view = { maxBlur: 4 };

const WALL_Z = 0.5;

export function build(H, shot, put) {
  const [ox, oz] = shot.at, k = home.PALETTES[shot.palette] || home.HOME;      // 哪一間的顏色（shots.js 的 palette）
  H.printGround((t) => {
    const { x, GQ } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz);
    x.fillStyle = k.floor; x.fillRect(0, 0, t.W, t.H);
    const step = 1.5, x0 = Math.floor(t.GX0 / step) * step;
    x.fillStyle = P2.rgba(k.line, 0.55);                                                   // 木地板：往鏡頭這邊的幾條很淡的接縫
    for (let px = x0; px < t.GX1; px += step) x.fillRect(t.X(px), 0, 0.05 * GQ, t.H);
    const [rx, rz, rw, rd] = shot.rug || [0.6, 3.9, 7.4, 3.0];                             // 圓地毯
    const oval = (w, d, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(X(rx), Z(rz), w / 2 * GQ, d / 2 * GQ, 0, 0, 7); x.fill(); };
    oval(rw, rd, k.rugRim); oval(rw - 0.5, rd - 0.5, k.rug);
    x.fillStyle = P2.rgba('#6a4a26', 0.07); x.fillRect(0, Z(WALL_Z), t.W, 0.45 * GQ);      // 牆腳的影子
  });
  put('wall', () => home.wall(shot.palette), 0, WALL_Z, {});
}
