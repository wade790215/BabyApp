// 營地小屋的樣子（2026-12-27，營地小屋與種花 S2；規格 docs/specs/2026-12-27-營地小屋與種花.md 2.6、2.11、2.12）。
// 不 import three、不載模型檔：THREE 和材質都從外面給（材質一律走 kit.lambert，才會跟著滾筒彎、?toon=all 時是卡通明暗）。
// 一棟圓潤平塗的小木屋：原木牆、山牆是淺色木板、紅瓦屋頂（屋脊沿 x、前後兩片斜面）、後面一根石頭煙囪、前牆一扇門兩扇窗。
//
// createHut(THREE, kit, map, opts) → {
//   group                 加進 scene 的那一個；原點在小屋地面的中心（map.places.hut 的 cells，預設 [16,2,6,6] → (19, 0, 5)）
//   shell                 外牆三面（原木、山牆）、牆頂的蓋、四根角柱、地基、門口的台階、煙囪（頂點色，一直畫）
//   lid                   屋頂＋前牆（帶門、門框、兩扇窗、花台）（頂點色）；合上時畫，打開時藏（S3；門框 S4 從 shell 搬過來）
//   interior              牆的內面＋地板（canvas 貼圖：左半牆、右半地板，每一格各一個四邊形、UV 對到那一半）；合上時不畫
//   setOpen(k)            0＝合上（lid 畫、interior 不畫）、1＝打開（lid 不畫、interior 畫）；中間值：interior 畫、lid 的透明度 1−k（關深度寫入）
//   setFade(a)            遮擋淡掉（world 的 fades 叫；跟帳篷同一套量法）：shell 和 lid 的透明度；lid 實際用 min(a, 1−open)。淡掉時照樣寫深度（射線還要打得到它）
//   setStyle(wall, floor) 重畫那張 canvas（texture.needsUpdate，不重編 shader、不換貼圖）；五款牆 WALLS、五款地板 FLOORS（S5），
//                         認不得的款式（含空字串）畫成預設（plain／wood）；跟現在一樣就不重畫（redraws 是真的重畫了幾次）
//   update(dt)            現在什麼都不做（留給以後的煙）
//   open / fade / style   現在的值
//   bent                  三個 mesh 的材質是不是都走了 kit（onBeforeCompile 是 kit 的 lambert／basic 那一支）
//   info                  { triangles: { shell, lid, interior, total }, visible: { shell, lid, interior }, calls（現在會畫幾個 mesh）, open, fade }
//   dispose()
// }
// 尺寸（格）：牆高 1.65（含 0.1 的地基）、屋脊 2.55、屋簷前後各伸出 0.35、左右 0.12（S3 從 0.22 縮的）；三角形約 1.1k（規格的預算 ≤2.5k）。
// 會跟著滾筒彎：所有的面沿 z 每 ≤0.5 切一段（quad() 自己切），不用另外記。

export const HUT_DEFAULT = { wall: 'plain', floor: 'wood' };

// 尺寸（小屋自己的座標：原點在地面中心，x 往右、z 往前（鏡頭那邊）、y 往上；一格＝1）
const HW = 3, HD = 3;                   // 半寬、半深（6×6 格）
const BASE = 0.1;                       // 地基多高
const FLOOR_Y = 0.13;                   // 室內地板（比地基高一點，不跟地基的頂面打架）
export const HUT_FLOOR = FLOOR_Y;       // S3：室內的擺設站在這個高度（world3d 交給 items3d 的 floor）
const WALL_TOP = 1.65;                  // 牆頂
const RIDGE = 2.55;                     // 屋脊（屋頂底面）
const T = 0.14;                         // 牆厚
const EAVE_Z = 0.35, EAVE_X = 0.12;     // 屋簷前後、左右伸出去多少（左右 S3 從 0.22 縮成剛好蓋住角柱：左邊 (15,6) 的告示板才不會被左屋簷擋住一角）
const ROOF_T = 0.1;                     // 屋頂厚度
const SEG = 0.5;                        // 沿 z 最長多少切一段（滾筒彎）
const LOGS = 6;                         // 原木牆幾條
const DOOR = { x0: -0.86, x1: -0.14, top: 1.42 };        // 門（世界 x 18～19 那一格裡）
const WIN = [{ x0: -2.5, x1: -1.6 }, { x0: 1.0, x1: 1.9 }];
const WIN_Y = [0.78, 1.34];
const TEX_W = 512, TEX_H = 256, UV_PAD = 2 / TEX_W;      // 左半牆、右半地板；每一格的 UV 往內縮一點，不吃到另一半

const C = {
    log: 0xC99862, logDark: 0xB98550, gable: 0xF3E3C3, post: 0x9A6B43, cap: 0xB07E4C,
    stone: 0xB9B2A8, stoneTop: 0xC8C1B6, step: 0xA9A196,
    chimney: 0xC4B7A6, chimneyCap: 0x8E857A,
    frame: 0x7E5534, door: 0x8A5A3B, doorPanel: 0x7A4D31, knob: 0xF2C84B,
    winFrame: 0xFFF6EA, glass: 0xBFE6F2, bar: 0xFFF6EA, flowerBox: 0x5DBB63, flowerDot: 0xF26D8A,
    roofA: 0xE07A5F, roofB: 0xD66D52, roofUnder: 0xA8603F, roofEdge: 0xB85A43, ridge: 0xB0513C
};

/** 屋頂底面在 z 那裡多高（山牆的頂、屋頂的底）；|z| 超過 HD 照斜率往下延伸（屋簷）。 */
const roofY = z => WALL_TOP + (RIDGE - WALL_TOP) * (1 - Math.abs(z) / HD);

// ---------- 組形狀 ----------
/** 一份形狀的頂點表：quad() 加四邊形（沿 z 自己切細）、box() 加盒子的幾個面；build() 交出 BufferGeometry。 */
function makeBuilder(THREE, withUV) {
    const pos = [], nor = [], col = [], uv = [], idx = [];
    const CL = new THREE.Color();
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return {
        /** A→B→C→D 從正面看是逆時針（A 左下、B 右下、C 右上、D 左上）；hex 顏色；uvs＝四個角的 [u, v]（interior 才用）。
         *  z 跨很長的邊自動切成 ≤SEG 的段（雙線性內插），每一小格各自 4 個頂點。 */
        quad(A, B, C, D, hex, uvs) {
            const e1 = sub(C, A), e2 = sub(D, B);           // 法線用兩條對角線（一邊縮成很短的四邊形也不會算反）
            const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
            const L = Math.hypot(n[0], n[1], n[2]) || 1;
            n[0] /= L; n[1] /= L; n[2] /= L;
            const nu = Math.max(1, Math.ceil(Math.max(Math.abs(B[2] - A[2]), Math.abs(C[2] - D[2])) / SEG - 1e-6));
            const nv = Math.max(1, Math.ceil(Math.max(Math.abs(D[2] - A[2]), Math.abs(C[2] - B[2])) / SEG - 1e-6));
            CL.setHex(hex === undefined ? 0xffffff : hex);
            const P = (s, t) => lerp3(lerp3(A, B, s), lerp3(D, C, s), t);
            const U = (s, t) => lerp2(lerp2(uvs[0], uvs[1], s), lerp2(uvs[3], uvs[2], s), t);
            for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
                const s0 = i / nu, s1 = (i + 1) / nu, t0 = j / nv, t1 = (j + 1) / nv;
                const base = pos.length / 3;
                for (const st of [[s0, t0], [s1, t0], [s1, t1], [s0, t1]]) {
                    const p = P(st[0], st[1]);
                    pos.push(p[0], p[1], p[2]);
                    nor.push(n[0], n[1], n[2]);
                    col.push(CL.r, CL.g, CL.b);
                    if (withUV) { const q = U(st[0], st[1]); uv.push(q[0], q[1]); }
                }
                idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
        },
        /** 盒子：faces 是 '+x -x +y -y +z -z' 裡要的那幾個（空白隔開）。 */
        box(x0, x1, y0, y1, z0, z1, hex, faces) {
            const f = ' ' + faces + ' ';
            const q = this.quad.bind(this);
            if (f.indexOf(' +z ') >= 0) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex);
            if (f.indexOf(' -z ') >= 0) q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], hex);
            if (f.indexOf(' +x ') >= 0) q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], hex);
            if (f.indexOf(' -x ') >= 0) q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], hex);
            if (f.indexOf(' +y ') >= 0) q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], hex);
            if (f.indexOf(' -y ') >= 0) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], hex);
        },
        build() {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
            g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
            g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
            if (withUV) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
            const n = pos.length / 3;
            g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
            g.computeBoundingBox();
            g.computeBoundingSphere();
            return g;
        }
    };
}

/** 原木牆的第 i 條（0 在最下面）：[y0, y1, 顏色]。 */
function logBand(i) {
    const h = (WALL_TOP - BASE) / LOGS;
    return [BASE + h * i, BASE + h * (i + 1), i % 2 ? C.logDark : C.log];
}
/** z 從 a 到 b 每 SEG 一個切點（含兩端；中間落在 SEG 的倍數上，屋脊 z=0 一定是切點）。 */
function zCuts(a, b) {
    const out = [a];
    for (let z = Math.floor(a / SEG + 1e-6) * SEG + SEG; z < b - 1e-6; z += SEG) if (z > a + 1e-6) out.push(z);
    out.push(b);
    return out;
}

/** 外牆三面、角柱、地基、台階、門框、煙囪。 */
function buildShell(THREE) {
    const b = makeBuilder(THREE, false);
    // 地基（整塊，頂面在室內地板下面）＋門口的台階
    b.box(-HW - 0.1, HW + 0.1, 0, BASE, -HD - 0.1, HD + 0.1, C.stone, '+z -z +x -x');
    b.box(-HW - 0.1, HW + 0.1, 0, BASE, -HD - 0.1, HD + 0.1, C.stoneTop, '+y');
    b.box(DOOR.x0 - 0.2, DOOR.x1 + 0.2, 0, 0.14, HD + 0.1, HD + 0.36, C.step, '+z +x -x +y');
    // 後牆外面（原木）＋牆頂的蓋
    for (let i = 0; i < LOGS; i++) { const L = logBand(i); b.quad([HW, L[0], -HD], [-HW, L[0], -HD], [-HW, L[1], -HD], [HW, L[1], -HD], L[2]); }
    b.box(-HW, HW, WALL_TOP - 0.004, WALL_TOP - 0.004, -HD, -HD + T, C.cap, '+y');
    // 左右兩面：原木到牆頂，上面是山牆（淺色木板，到屋頂底面）；牆頂沿著斜面蓋一條；前端的切面
    for (const side of [-1, 1]) {
        const x = side * HW, xi = side * (HW - T);
        for (let i = 0; i < LOGS; i++) {
            const L = logBand(i);
            if (side < 0) b.quad([x, L[0], -HD], [x, L[0], HD], [x, L[1], HD], [x, L[1], -HD], L[2]);
            else b.quad([x, L[0], HD], [x, L[0], -HD], [x, L[1], -HD], [x, L[1], HD], L[2]);
        }
        const cuts = zCuts(-HD, HD);
        for (let k = 0; k + 1 < cuts.length; k++) {
            const za = cuts[k], zb = cuts[k + 1], ya = roofY(za), yb = roofY(zb);
            if (side < 0) b.quad([x, WALL_TOP, za], [x, WALL_TOP, zb], [x, yb, zb], [x, ya, za], C.gable);
            else b.quad([x, WALL_TOP, zb], [x, WALL_TOP, za], [x, ya, za], [x, yb, zb], C.gable);
            const x0 = Math.min(x, xi), x1 = Math.max(x, xi);
            b.quad([x0, yb - 0.004, zb], [x1, yb - 0.004, zb], [x1, ya - 0.004, za], [x0, ya - 0.004, za], C.cap);       // 屋頂的底面下面一點點
        }
        b.box(Math.min(x, xi), Math.max(x, xi), BASE, WALL_TOP, HD - T, HD, C.cap, '+z');
    }
    // 四根角柱（深一點的木頭，比牆頂高一點點）
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = sx * HW, cz = sz * HD, r = 0.12;
        b.box(cx - r, cx + r, 0, WALL_TOP + 0.04, cz - r, cz + r, C.post, '+z -z +x -x +y');
    }
    // 門框 2026-12-27 搬到 lid（buildLid）：屋子打開、前牆藏起來時，門框不再單獨站在門口
    // 煙囪：靠在後牆外面（r1 那一排不能擺東西），比屋脊高
    b.box(1.4, 1.95, 0, 3.0, -HD - 0.3, -HD, C.chimney, '-z +x -x');
    b.box(1.33, 2.02, 2.92, 3.08, -HD - 0.37, -HD + 0.07, C.chimneyCap, '+z -z +x -x +y');
    return b.build();
}

/** 屋頂兩片＋屋脊、前牆（原木）＋門、兩扇窗、花台。 */
function buildLid(THREE) {
    const b = makeBuilder(THREE, false);
    // 前牆外面
    for (let i = 0; i < LOGS; i++) { const L = logBand(i); b.quad([-HW, L[0], HD], [HW, L[0], HD], [HW, L[1], HD], [-HW, L[1], HD], L[2]); }
    // 門：門板、兩塊深一點的面板、門把（一層一層往前一點點）
    const z1 = HD + 0.012, z2 = HD + 0.02, z3 = HD + 0.026;
    b.quad([DOOR.x0, BASE, z1], [DOOR.x1, BASE, z1], [DOOR.x1, DOOR.top, z1], [DOOR.x0, DOOR.top, z1], C.door);
    const px0 = DOOR.x0 + 0.1, px1 = DOOR.x1 - 0.1;
    b.quad([px0, 0.22, z2], [px1, 0.22, z2], [px1, 0.68, z2], [px0, 0.68, z2], C.doorPanel);
    b.quad([px0, 0.82, z2], [px1, 0.82, z2], [px1, DOOR.top - 0.12, z2], [px0, DOOR.top - 0.12, z2], C.doorPanel);
    b.quad([DOOR.x1 - 0.18, 0.72, z3], [DOOR.x1 - 0.09, 0.72, z3], [DOOR.x1 - 0.09, 0.81, z3], [DOOR.x1 - 0.18, 0.81, z3], C.knob);
    // 門框（兩根柱子＋橫樑）：跟前牆同一個 mesh，打開時跟著一起淡掉、藏起來（原本在 shell，打開時會單獨立在門口）
    const fz0 = HD - 0.07, fz1 = HD + 0.07;
    b.box(DOOR.x0 - 0.12, DOOR.x0, BASE, DOOR.top + 0.12, fz0, fz1, C.frame, '+z -z +x -x');
    b.box(DOOR.x1, DOOR.x1 + 0.12, BASE, DOOR.top + 0.12, fz0, fz1, C.frame, '+z -z +x -x');
    b.box(DOOR.x0 - 0.16, DOOR.x1 + 0.16, DOOR.top, DOOR.top + 0.13, fz0, fz1, C.frame, '+z -z +x -x +y');
    // 窗：白框、玻璃、十字窗格；下面一個花台（綠盒子上面三點花）
    for (const w of WIN) {
        const y0 = WIN_Y[0], y1 = WIN_Y[1], f = 0.07, mx = (w.x0 + w.x1) / 2, my = (y0 + y1) / 2;
        b.quad([w.x0 - f, y0 - f, z1], [w.x1 + f, y0 - f, z1], [w.x1 + f, y1 + f, z1], [w.x0 - f, y1 + f, z1], C.winFrame);
        b.quad([w.x0, y0, z2], [w.x1, y0, z2], [w.x1, y1, z2], [w.x0, y1, z2], C.glass);
        b.quad([mx - 0.03, y0, z3], [mx + 0.03, y0, z3], [mx + 0.03, y1, z3], [mx - 0.03, y1, z3], C.bar);
        b.quad([w.x0, my - 0.03, z3], [w.x1, my - 0.03, z3], [w.x1, my + 0.03, z3], [w.x0, my + 0.03, z3], C.bar);
        b.box(w.x0 - 0.08, w.x1 + 0.08, y0 - 0.2, y0 - 0.08, HD, HD + 0.14, C.flowerBox, '+z +x -x +y');
        for (let k = 0; k < 3; k++) {
            const fx = w.x0 + (w.x1 - w.x0) * (k + 0.5) / 3;
            b.box(fx - 0.06, fx + 0.06, y0 - 0.08, y0 - 0.0, HD + 0.03, HD + 0.11, C.flowerDot, '+z +x -x +y');
        }
    }
    // 屋頂：前後兩片（每 SEG 一條瓦，兩種紅交錯）；頂面、底面、屋簷的邊、左右的切面
    const X0 = -HW - EAVE_X, X1 = HW + EAVE_X, ZE = HD + EAVE_Z;
    const cuts = zCuts(0, ZE);
    const put = (A, B, Cc, D, hex, mirror) => {
        if (!mirror) { b.quad(A, B, Cc, D, hex); return; }
        const m = p => [p[0], p[1], -p[2]];
        b.quad(m(A), m(D), m(Cc), m(B), hex);           // 前後鏡射：順序反過來，面才朝外
    };
    for (const mirror of [false, true]) {
        for (let k = 0; k + 1 < cuts.length; k++) {
            const za = cuts[k], zb = cuts[k + 1], ya = roofY(za), yb = roofY(zb);
            const hex = k % 2 ? C.roofB : C.roofA;
            put([X0, yb + ROOF_T, zb], [X1, yb + ROOF_T, zb], [X1, ya + ROOF_T, za], [X0, ya + ROOF_T, za], hex, mirror);        // 頂面
            put([X0, ya, za], [X1, ya, za], [X1, yb, zb], [X0, yb, zb], C.roofUnder, mirror);                                    // 底面
            put([X1, yb, zb], [X1, ya, za], [X1, ya + ROOF_T, za], [X1, yb + ROOF_T, zb], C.roofEdge, mirror);                  // 右邊的切面
            put([X0, ya, za], [X0, yb, zb], [X0, yb + ROOF_T, zb], [X0, ya + ROOF_T, za], C.roofEdge, mirror);                  // 左邊的切面
        }
        const ye = roofY(ZE);
        put([X0, ye, ZE], [X1, ye, ZE], [X1, ye + ROOF_T, ZE], [X0, ye + ROOF_T, ZE], C.roofEdge, mirror);                     // 屋簷的邊
    }
    // 屋脊（一條深一點的圓木）
    b.box(X0 - 0.06, X1 + 0.06, RIDGE + ROOF_T - 0.05, RIDGE + ROOF_T + 0.1, -0.17, 0.17, C.ridge, '+z -z +x -x +y');
    return b.build();
}

/** 牆的內面＋地板：每一格（地板每格前後切兩半，滾筒彎）一個四邊形，UV 對到貼圖的左半（牆）或右半（地板）。 */
function buildInterior(THREE) {
    const b = makeBuilder(THREE, true);
    const WALL_U = [UV_PAD, 0.5 - UV_PAD], FLOOR_U = [0.5 + UV_PAD, 1 - UV_PAD];
    const lo = -HW + T, hi = HW - T, H = RIDGE - FLOOR_Y;
    const fu = (k, a, b2) => k[0] + (k[1] - k[0]) * (a - b2);         // 那一格裡的位置（0～1）→ u
    const vOf = y => (y - FLOOR_Y) / H;
    // 地板：x、z 每一格，夾在牆的內面裡；前面到前牆的內面
    for (let c = -HW; c < HW; c++) for (let r = -HD; r < HD; r++) {
        const x0 = Math.max(c, lo), x1 = Math.min(c + 1, hi);
        for (const half of [0, 0.5]) {
            const z0 = Math.max(r + half, lo), z1 = Math.min(r + half + 0.5, hi);
            if (x1 <= x0 || z1 <= z0) continue;
            const u0 = fu(FLOOR_U, x0, c), u1 = fu(FLOOR_U, x1, c);
            const v0 = 1 - (z1 - r), v1 = 1 - (z0 - r);                  // 貼圖往上＝往後（-z）
            b.quad([x0, FLOOR_Y, z1], [x1, FLOOR_Y, z1], [x1, FLOOR_Y, z0], [x0, FLOOR_Y, z0], 0xffffff, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
        }
    }
    // 後牆的內面：一格一塊
    for (let c = -HW; c < HW; c++) {
        const x0 = Math.max(c, lo), x1 = Math.min(c + 1, hi), y1 = WALL_TOP;
        if (x1 <= x0) continue;
        const u0 = fu(WALL_U, x0, c), u1 = fu(WALL_U, x1, c);
        b.quad([x0, FLOOR_Y, lo], [x1, FLOOR_Y, lo], [x1, y1, lo], [x0, y1, lo], 0xffffff, [[u0, 0], [u1, 0], [u1, vOf(y1)], [u0, vOf(y1)]]);
    }
    // 左右的內面：每 SEG 一條（上緣跟著山牆的斜），從後牆的內面到前端
    for (const side of [-1, 1]) {
        const x = side * (HW - T), cuts = zCuts(lo, HD);
        for (let k = 0; k + 1 < cuts.length; k++) {
            const za = cuts[k], zb = cuts[k + 1], ya = roofY(za) - 0.004, yb = roofY(zb) - 0.004;
            const cell = Math.floor((za + zb) / 2);
            const ua = fu(WALL_U, za, cell), ub = fu(WALL_U, zb, cell);
            // 從屋裡看：左牆（x<0）面朝 +x，往右是 -z…這裡只要面朝內、UV 不要鏡射得太怪
            if (side < 0) b.quad([x, FLOOR_Y, zb], [x, FLOOR_Y, za], [x, ya, za], [x, yb, zb], 0xffffff, [[ub, 0], [ua, 0], [ua, vOf(ya)], [ub, vOf(yb)]]);
            else b.quad([x, FLOOR_Y, za], [x, FLOOR_Y, zb], [x, yb, zb], [x, ya, za], 0xffffff, [[ua, 0], [ub, 0], [ub, vOf(yb)], [ua, vOf(ya)]]);
        }
    }
    return b.build();
}

// ---------- 花色（canvas 貼圖） ----------
/** 畫一款花色：kind 'wall'（左半 0～256）或 'floor'（右半 256～512）；id 認不得就畫預設。
 *  牆那一塊代表 1 格寬 × 地板到屋脊（2.42 格）高；地板那一塊代表 1×1 格。canvas 上面＝v 大（牆的上面、地板的後面）。 */
export function drawStyle(ctx, kind, id) {
    const S = TEX_H;
    ctx.save();
    ctx.translate(kind === 'floor' ? S : 0, 0);
    ctx.beginPath(); ctx.rect(0, 0, S, S); ctx.clip();
    if (kind === 'floor') drawFloor(ctx, S, FLOORS.indexOf(id) >= 0 ? id : HUT_DEFAULT.floor);
    else drawWall(ctx, S, WALLS.indexOf(id) >= 0 ? id : HUT_DEFAULT.wall);
    ctx.restore();
}
/** S5：面板上的小樣（canvas 256×256）：牆畫上面那一段、不壓扁（貼圖裡的牆是照屋高壓過的）；地板畫一格。 */
export function drawSwatch(ctx, kind, id) {
    ctx.save();
    if (kind === 'floor') ctx.translate(-TEX_H, 0);
    else ctx.scale(1, RIDGE - FLOOR_Y);
    drawStyle(ctx, kind, id);
    ctx.restore();
}
// S5：五款牆、五款地板（id 跟 hutplan.js 的 HUT_WALLS／HUT_FLOORS 一樣；logic-test 會對）。淡色、平塗、圓角，營地的風格。
// 每一款左右要接得起來（牆一格一塊、地板一格一塊，相鄰兩格是同一張圖），地板上下也要接得起來。
export const WALLS = ['plain', 'stripe', 'dot', 'check', 'leaf'];
export const FLOORS = ['wood', 'tile', 'mat', 'stone', 'rug'];
const rrect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
};
/** 牆：先在「格」的座標畫（寬 1、高 H＝地板到屋脊，上面＝高的地方），畫出來在牆上是正的圓、不會被拉扁；最後一條踢腳板。 */
function drawWall(ctx, S, id) {
    const H = RIDGE - FLOOR_Y;
    const base = { plain: '#F7E6D3', stripe: '#F8EAD9', dot: '#E6F2E6', check: '#F9F3E6', leaf: '#F8F1DA' }[id];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);
    ctx.save();
    ctx.scale(S, S / H);            // 之後的單位是格：x 0～1、y 0～H（0＝牆頂那一端）
    if (id === 'stripe') {
        ctx.fillStyle = '#F2CDBE';
        for (const x of [0.125, 0.625]) { rrect(ctx, x - 0.07, -0.1, 0.14, H + 0.2, 0.06); ctx.fill(); }
        ctx.fillStyle = '#FBF4EA';
        for (const x of [0.375, 0.875]) ctx.fillRect(x - 0.015, 0, 0.03, H);
    } else if (id === 'dot') {
        for (let row = 0; row * 0.42 < H; row++) {
            const y = 0.2 + row * 0.42, off = row % 2 ? 0.25 : 0;
            ctx.fillStyle = row % 2 ? '#BFE0C4' : '#FFFFFF';
            for (const x of [off, off + 0.5, off + 1]) { ctx.beginPath(); ctx.arc(x, y, 0.075, 0, Math.PI * 2); ctx.fill(); }
        }
    } else if (id === 'check') {
        ctx.fillStyle = 'rgba(150, 190, 225, 0.32)';
        for (const x of [0, 0.5, 1]) ctx.fillRect(x - 0.125, 0, 0.25, H);
        for (let y = 0.12; y < H; y += 0.5) ctx.fillRect(0, y, 1, 0.25);
    } else if (id === 'leaf') {
        for (let row = 0; row * 0.5 < H; row++) {
            const y = 0.28 + row * 0.5, off = row % 2 ? 0.25 : 0;
            for (const x of [off, off + 0.5, off + 1]) {
                ctx.save();
                ctx.translate(x, y); ctx.rotate(row % 2 ? 0.6 : -0.6);
                ctx.fillStyle = row % 2 ? '#A9D18E' : '#C3DE9E';
                ctx.beginPath(); ctx.ellipse(0, 0, 0.07, 0.13, 0, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#8DBA73';
                ctx.fillRect(-0.008, -0.02, 0.016, 0.18);
                ctx.restore();
            }
        }
    }
    ctx.restore();
    const px = u => Math.round(S * u / H);
    ctx.fillStyle = '#D9B48C';
    ctx.fillRect(0, S - px(0.16), S, px(0.16));
    ctx.fillStyle = '#C99F76';
    ctx.fillRect(0, S - px(0.16) - 3, S, 3);
}
/** 地板：一格＝S×S（canvas 上面＝往後）。 */
function drawFloor(ctx, S, id) {
    if (id === 'wood') {
        // 四條橫的木板，深淺交錯，接縫錯開
        const rows = 4, h = S / rows;
        for (let i = 0; i < rows; i++) {
            ctx.fillStyle = i % 2 ? '#CC985C' : '#D8A56A';
            ctx.fillRect(0, i * h, S, h);
            ctx.fillStyle = '#A87545';
            ctx.fillRect(0, i * h, S, 3);
            const seam = (i * 97 + 40) % S;
            ctx.fillRect(seam, i * h, 3, h);
        }
    } else if (id === 'tile') {
        // 一格四塊圓角方磚，兩種奶油色交錯，淺灰的縫
        ctx.fillStyle = '#E2D6C6';
        ctx.fillRect(0, 0, S, S);
        const h = S / 2, g = 5;
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
            ctx.fillStyle = (i + j) % 2 ? '#F1E4D0' : '#F7EFE2';
            rrect(ctx, j * h + g / 2, i * h + g / 2, h - g, h - g, 14); ctx.fill();
        }
    } else if (id === 'mat') {
        // 草蓆：麥色、一條一條細的編紋，上下各半條綠邊（兩格接起來是一條）
        ctx.fillStyle = '#E8DCAA';
        ctx.fillRect(0, 0, S, S);
        ctx.fillStyle = '#DCCD92';
        for (let y = 8; y < S; y += 16) ctx.fillRect(0, y, S, 4);
        ctx.fillStyle = '#A9BC7E';
        ctx.fillRect(0, 0, S, 7); ctx.fillRect(0, S - 7, S, 7);
    } else if (id === 'stone') {
        // 石板：灰的縫上，兩排圓角的大石塊，第二排錯開半塊
        ctx.fillStyle = '#CBC4B9';
        ctx.fillRect(0, 0, S, S);
        const h = S / 2, g = 8, cols = ['#E4DED4', '#DAD3C8', '#E9E4DB'];
        for (let i = 0; i < 2; i++) for (let j = -1; j < 2; j++) {
            const x = j * h + (i % 2 ? h / 2 : 0);
            ctx.fillStyle = cols[(i * 2 + j + 3) % 3];
            rrect(ctx, x + g / 2, i * h + g / 2, h - g, h - g, 26); ctx.fill();
        }
    } else {
        // rug（地毯）：淡玫瑰色，奶油色的菱形一格一個（四個角各四分之一，接起來是同一排菱形），中間一顆小點
        ctx.fillStyle = '#EFC9C3';
        ctx.fillRect(0, 0, S, S);
        const d = S * 0.3;
        ctx.fillStyle = '#FBEDE3';
        for (const [x, y] of [[S / 2, S / 2], [0, 0], [S, 0], [0, S], [S, S]]) {
            ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#E3A9A2';
        for (const [x, y] of [[S / 2, S / 2], [0, 0], [S, 0], [0, S], [S, S]]) { ctx.beginPath(); ctx.arc(x, y, S * 0.05, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#F6DCD5';
        for (const [x, y] of [[S / 2, 0], [S / 2, S], [0, S / 2], [S, S / 2]]) { ctx.beginPath(); ctx.arc(x, y, S * 0.035, 0, Math.PI * 2); ctx.fill(); }
    }
}

export function createHut(THREE, kit, map, opts) {
    opts = opts || {};
    const cells = (map && map.places && map.places.hut && map.places.hut.cells) || [16, 2, 6, 6];
    const group = new THREE.Group();
    group.name = 'hut';
    group.position.set(cells[0] + cells[2] / 2, 0, cells[1] + cells[3] / 2);

    const canvas = document.createElement('canvas');
    canvas.width = TEX_W; canvas.height = TEX_H;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;                // 一張圖兩半：mipmap 會把牆和地板的顏色在格子邊上混在一起
    texture.minFilter = THREE.LinearFilter;

    // 材質一律走 kit（滾筒彎、?toon=all）。shell、lid 各自一份（各自淡掉）
    const shellMat = kit.lambert(0xffffff, { vertexColors: true });
    const lidMat = kit.lambert(0xffffff, { vertexColors: true });
    const roomMat = kit.lambert(0xffffff, { map: texture });
    const shell = new THREE.Mesh(buildShell(THREE), shellMat);
    const lid = new THREE.Mesh(buildLid(THREE), lidMat);
    const interior = new THREE.Mesh(buildInterior(THREE), roomMat);
    shell.name = 'hutShell'; lid.name = 'hutLid'; interior.name = 'hutInterior';
    for (const m of [shell, lid, interior]) { m.frustumCulled = false; group.add(m); }
    group.frustumCulled = false;

    // kit 的材質的 onBeforeCompile（bend 那一支；?toon=all 時 lambert 是卡通＋彎那一支）：bent 拿它們比
    const probes = [kit.lambert(0xffffff), kit.basic(0xffffff)];
    const kitCompile = probes.map(m => m.onBeforeCompile);
    probes.forEach(m => m.dispose());

    const state = { open: 0, fade: 1, wall: HUT_DEFAULT.wall, floor: HUT_DEFAULT.floor, drawn: false, redraws: 0 };
    /** 透明度 a 套到材質上：a=1 不透明；noDepth＝不寫深度（屋頂掀開時，才看得到裡面）。 */
    function alphaOf(mat, a, noDepth) {
        const see = a < 0.999;
        mat.opacity = see ? a : 1;
        if (mat.transparent !== see) { mat.transparent = see; mat.needsUpdate = true; }
        mat.depthWrite = !(see && noDepth);
    }
    function apply() {
        const lidA = Math.min(state.fade, 1 - state.open);
        alphaOf(shellMat, state.fade, false);
        alphaOf(lidMat, lidA, state.open > 0);
        lid.visible = lidA > 0.001;
        interior.visible = state.open > 0;
    }
    function setStyle(wall, floor) {
        const w = WALLS.indexOf(wall) >= 0 ? wall : HUT_DEFAULT.wall;     // 認不得的（含空字串＝沒選過）畫成預設
        const f = FLOORS.indexOf(floor) >= 0 ? floor : HUT_DEFAULT.floor;
        if (state.drawn && w === state.wall && f === state.floor) return;  // 一樣就不重畫（同步 refresh 每次都會叫）
        state.wall = w; state.floor = f; state.drawn = true; state.redraws++;
        ctx.clearRect(0, 0, TEX_W, TEX_H);
        drawStyle(ctx, 'wall', state.wall);
        drawStyle(ctx, 'floor', state.floor);
        texture.needsUpdate = true;
    }
    setStyle(opts.wall, opts.floor);
    apply();

    const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
    return {
        group, shell, lid, interior,
        setOpen(k) { state.open = Math.max(0, Math.min(1, +k || 0)); apply(); },
        setFade(a) { state.fade = Math.max(0, Math.min(1, +a)); apply(); },
        setStyle,
        update() { /* 留給以後（煙囪的煙） */ },
        get open() { return state.open; },
        get fade() { return state.fade; },
        get style() { return { wall: state.wall, floor: state.floor }; },
        get redraws() { return state.redraws; },          // S5：canvas 真的重畫了幾次（測試用）
        get bent() { return [shell, lid, interior].every(m => m.material && kitCompile.indexOf(m.material.onBeforeCompile) >= 0); },
        get info() {
            const t = { shell: tri(shell.geometry), lid: tri(lid.geometry), interior: tri(interior.geometry) };
            t.total = t.shell + t.lid + t.interior;
            const visible = { shell: shell.visible, lid: lid.visible, interior: interior.visible };
            return { triangles: t, visible, calls: (visible.shell ? 1 : 0) + (visible.lid ? 1 : 0) + (visible.interior ? 1 : 0), open: state.open, fade: state.fade };
        },
        dispose() {
            group.removeFromParent();
            for (const m of [shell, lid, interior]) m.geometry.dispose();
            shellMat.dispose(); lidMat.dispose(); roomMat.dispose(); texture.dispose();
        }
    };
}
