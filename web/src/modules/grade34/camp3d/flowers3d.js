// 營地的花圃和花（2026-12-27，營地小屋與種花 S7；規格 docs/specs/2026-12-27-營地小屋與種花.md 2.8、2.11、2.12）。
// 不 import three：THREE 和材質都從外面給（材質一律走 kit.lambert，才會跟著滾筒彎、?toon=all 時是卡通明暗）。
// 花的種類、顏色、平開／杯形從 garden.js 的 FLOWERS 讀（這裡不另寫顏色）；這裡只有「長什麼樣子」的數字（LOOK：莖多高、花多大、幾層、花心多大）。
//
// createBeds(THREE, kit, layout) → {                 三塊花圃的土和木框（合成一個 mesh，一直畫：+1 draw call）
//   group, mesh                  加進 scene 的那一個；頂點色、世界座標（不用再擺位置）
//   picks: { bedA: Group, … }    點擊用的形狀（一塊一個方塊，0.3 高，Group 原點在那一塊的地面中心）：**沒有加進 scene**，所以不畫、不花 draw call、截圖也看不到；
//                                world3d 拿它當固定物的 group，pick 的射線照樣打得到（rayMeshes 不管在不在 scene）
//   rects: { bedA: { c, r, w, h } }   每一塊佔的格子（照 layout 算）
//   triangles, bent, dispose()
// }
// createFlowers(THREE, kit, layout, opts) → {         花（opts.beds＝createBeds 給的那一份，info 會一起算；沒給就自己建一份、dispose 時一起放掉）
//   group                        加進 scene 的那一個（四個 InstancedMesh，數量是 0 的那幾個 visible = false、不花 draw call）
//   set(plants)                  現在有哪些花：[{ slot, k, g }]（garden.js 的 plantsOf）。整份換掉（拔掉的就不畫），不配置新的 geometry；
//                                同一格同一種花、還在的那一朵彈一下的進度留著
//   bounce(slot)                 那一朵彈一下（S8 長大時用）；記進 bounced
//   perches(live) → [{ slot, x, y, z, cx, cy, cz, petal, center, bouncing }]   開了的花（g = 2）蝴蝶停的那一點（平的世界座標，跟 ambient 的位置同一套）；live＝現在搖到、彈到的位置（S9 蝴蝶停在上面用）
//                                x, y, z＝花瓣外緣、螢幕上偏上的那一點（2026-12-28：停正中間會跟花心糊在一起）；cx, cy, cz＝花心頂；petal、center＝顏色 0xRRGGBB
//   update(dt)                   每幀：輕輕搖、彈一下（30 朵 × 每朵最多 4 個矩陣）
//   setVisible(on)               花整個藏起來／放回來（花圃不受影響）
//   info → { count: { stem, flat, cup, center }, visible: { bed, stem, flat, cup, center }, triangles: { bed, flowers, total }, calls, plants }
//   plants                       最後一次 set 進來、畫得出來的那幾朵：[{ slot, k, g }]
//   bounced                      最近彈過的格子（最多 30 個，舊的先丟）
//   bent                         所有 mesh 的材質是不是都走了 kit（onBeforeCompile 是 kit 的 lambert／basic 那一支）
//   meshes: { bed, stem, flat, cup, center }    除錯、自動檢查用
//   indexOf(slot) → { stem, flat: [..], cup: [..], center } | null    那一朵在每個 InstancedMesh 裡是第幾個（自動檢查用）
//   dispose()
// }
// 五個 draw call（種滿時）：(1) 花圃 (2) 莖＋葉（小芽也是它，縮短） (3) 平開的花瓣（向日葵三層、波斯菊兩層、扶桑花一層，instanceColor）
// (4) 杯形的花瓣（鬱金香一層、玫瑰兩層；花苞也是它，縮小、合起來，顏色是綠色混六成五那種花的顏色） (5) 花心（扶桑花是一根長長的花蕊）。
// 三角形：莖 14、平開一層 20、杯形一層 40、花心 21；一朵最多 115（玫瑰）、30 朵最多約 3.5k；花圃三塊約 350。
// 會跟著滾筒彎：花圃的面沿 z 每 ≤0.5 切一段；花很小（一格以內），每一朵自己不用切。InstancedMesh 的彎曲：bend.js 的 shader
// 先乘 instanceMatrix 再乘 modelMatrix，所以彎曲照的是「那一朵的世界位置」（camp-check 的 garden 段用一般 Mesh 同一個矩陣畫一次比過）。

export const SOIL_Y = 0.13;           // 土的頂面（花站在這裡）
export const FRAME_TOP = 0.19;          // 木框的頂
export const PICK_H = 0.3;              // 點擊的方塊多高（不要太高：花圃後面那一格的地面要點得到）
const FRAME_T = 0.12;                   // 木框多厚
const INSET = 0.04;                     // 整塊往格子裡縮一點（不碰到旁邊的站位）
const SEG = 0.5;                        // 沿 z 最長多少切一段（滾筒彎）
const MOUND = { r: 0.2, h: 0.045 };     // 每一格中間一小堆土（花種在上面）

const C = {
    soil: 0x8B5E3C, mound: 0x6E4A2E, plank: 0xB07E4C, plankTop: 0xC99862, plankEnd: 0x9A6B43,
    stem: 0x4FAE5B, leafA: 0x5DBB63, leafB: 0x6BC46D
};
const BUD_GREEN = '#6CC66A';
const BUD_MIX = 0.65;                   // 花苞：綠色混幾成那種花的顏色（五成時截圖看起來偏土色）

// 每一種花長什麼樣子（不含顏色；顏色在 garden.js 的 FLOWERS）。單位：格。
//   stem 開花時莖多高、size 平開的花瓣多長（花的半徑）、layers 平開或杯形疊幾層、core 花心半徑（0＝沒有）、coreH 花心多高（半徑的幾倍）、
//   stamen 扶桑花那根花蕊多長（有它就不畫圓的花心）、cup [杯子半徑, 杯子高]、tilt 花朝鏡頭那邊歪幾度（弧度）
const LOOK = {
    sunflower: { stem: 0.62, size: 0.25, layers: 3, core: 0.13, coreH: 0.3, tilt: 0.55 },
    cosmos: { stem: 0.5, size: 0.21, layers: 2, core: 0.05, coreH: 0.6, tilt: 0.5 },
    hibiscus: { stem: 0.44, size: 0.27, layers: 1, core: 0, stamen: 0.2, tilt: 0.5 },
    tulip: { stem: 0.46, cup: [0.13, 0.22], layers: 1, core: 0, tilt: 0.12 },
    rose: { stem: 0.4, cup: [0.17, 0.15], layers: 2, core: 0.06, coreH: 0.5, tilt: 0.25 }
};
// 認不得的花（以後加的種類、或存檔裡的 k 對不上）照形狀用這兩組；顏色用 FLOWERS 第一種
const LOOK_BY_SHAPE = {
    flat: { stem: 0.48, size: 0.22, layers: 2, core: 0.06, coreH: 0.5, tilt: 0.5 },
    cup: { stem: 0.44, cup: [0.14, 0.2], layers: 1, core: 0, tilt: 0.15 }
};
const SPROUT = { sy: 0.28, sxz: 1.3 };  // 小芽：莖縮成幾倍高、葉子放大幾倍
const BUD = { stem: 0.5, r: 0.07, h: 0.17 };      // 花苞：莖多高、苞多粗多高
const LAYER_LIFT = 0.006;               // 每一層花瓣往上一點點（不跟下一層打架）
const SEAT_R = 0.8;                     // 蝴蝶停在平開花瓣的哪裡（花瓣長的幾成；1＝尖端）
const CUP_TIP = 1;                      // 杯形的停在花瓣尖再往外一點（buildCup 的尖端在 rad(1) ≈ 0.854；蝴蝶的尾巴搭在杯緣上，鬱金香離花心才不會太近）
const SWAY = { a: 0.05, w: 1.3 };       // 輕輕搖：幾弧度、多快
const BOUNCE_TIME = 0.5;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** 字串的雜湊 0～1（每一格固定的轉向和搖的相位）。 */
function hash01(s, k) {
    let h = 2166136261 ^ (k | 0);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
}

// ---------- 組形狀 ----------
/** 頂點表：tri() 加一個三角形（面法線）、quad() 加四邊形（沿 z 自己切細）、box() 加盒子的幾個面；build() 交出 BufferGeometry。 */
function makeBuilder(THREE) {
    const pos = [], nor = [], col = [], idx = [];
    const CL = new THREE.Color();
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = n => { const L = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / L, n[1] / L, n[2] / L]; };
    const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const vert = (p, n, hex, shade) => {
        CL.setHex(hex);
        const k = shade === undefined ? 1 : shade;
        pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); col.push(CL.r * k, CL.g * k, CL.b * k);
        return pos.length / 3 - 1;
    };
    const b = {
        /** 三角形 A→B→C（從正面看逆時針）；shades＝三個頂點各自乘多少（花瓣從根到尖慢慢變亮）。 */
        tri(A, B, Cc, hex, shades) {
            const n = unit(cross(sub(B, A), sub(Cc, A)));
            const s = shades || [1, 1, 1];
            idx.push(vert(A, n, hex, s[0]), vert(B, n, hex, s[1]), vert(Cc, n, hex, s[2]));
        },
        /** 四邊形 A 左下、B 右下、C 右上、D 左上（從正面看逆時針）；z 跨很長的邊自動切成 ≤SEG 的段。 */
        quad(A, B, Cc, D, hex) {
            const n = unit(cross(sub(Cc, A), sub(D, B)));
            const nu = Math.max(1, Math.ceil(Math.max(Math.abs(B[2] - A[2]), Math.abs(Cc[2] - D[2])) / SEG - 1e-6));
            const nv = Math.max(1, Math.ceil(Math.max(Math.abs(D[2] - A[2]), Math.abs(Cc[2] - B[2])) / SEG - 1e-6));
            const P = (s, t) => lerp3(lerp3(A, B, s), lerp3(D, Cc, s), t);
            for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
                const s0 = i / nu, s1 = (i + 1) / nu, t0 = j / nv, t1 = (j + 1) / nv;
                const a = vert(P(s0, t0), n, hex), bb = vert(P(s1, t0), n, hex), c = vert(P(s1, t1), n, hex), d = vert(P(s0, t1), n, hex);
                idx.push(a, bb, c, a, c, d);
            }
        },
        /** 盒子：faces 是 '+x -x +y +z -z' 裡要的那幾個；hexTop＝頂面另一個顏色（省略＝一樣）。 */
        box(x0, x1, y0, y1, z0, z1, hex, faces, hexTop) {
            const f = ' ' + faces + ' ';
            if (f.indexOf(' +z ') >= 0) b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex);
            if (f.indexOf(' -z ') >= 0) b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], hex);
            if (f.indexOf(' +x ') >= 0) b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], hex);
            if (f.indexOf(' -x ') >= 0) b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], hex);
            if (f.indexOf(' +y ') >= 0) b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], hexTop === undefined ? hex : hexTop);
        },
        /** 平滑的面（花心的圓頂）：直接給頂點、法線、索引。 */
        raw(points, normals, tris, hex) {
            const base = pos.length / 3;
            for (let i = 0; i < points.length; i++) vert(points[i], normals[i], hex);
            for (const t of tris) idx.push(base + t[0], base + t[1], base + t[2]);
        },
        build() {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
            g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
            g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
            g.setIndex(new THREE.BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
            g.computeBoundingBox();
            g.computeBoundingSphere();
            return g;
        }
    };
    return b;
}
const triCount = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** 每一塊花圃佔的格子：照 layout 的格子編號（A0..A9 → bedA）算出最小、最大的格子。 */
function rectsOf(layout) {
    const out = {};
    for (const slot of layout.slots) {
        const cell = layout.cellOfSlot(slot);
        if (!cell) continue;
        const id = 'bed' + slot.charAt(0);
        const r = out[id] || (out[id] = { c0: cell[0], r0: cell[1], c1: cell[0], r1: cell[1] });
        r.c0 = Math.min(r.c0, cell[0]); r.r0 = Math.min(r.r0, cell[1]); r.c1 = Math.max(r.c1, cell[0]); r.r1 = Math.max(r.r1, cell[1]);
    }
    const rects = {};
    for (const id of Object.keys(out).sort()) { const r = out[id]; rects[id] = { c: r.c0, r: r.r0, w: r.c1 - r.c0 + 1, h: r.r1 - r.r0 + 1 }; }
    return rects;
}

/** 三塊花圃：木框四條板子、土、每一格一小堆土。 */
function buildBeds(THREE, rects, layout) {
    const b = makeBuilder(THREE);
    const t = FRAME_T, top = FRAME_TOP;
    for (const id of Object.keys(rects)) {
        const R = rects[id];
        const X0 = R.c + INSET, X1 = R.c + R.w - INSET, Z0 = R.r + INSET, Z1 = R.r + R.h - INSET;
        // 土
        b.quad([X0 + t, SOIL_Y, Z1 - t], [X1 - t, SOIL_Y, Z1 - t], [X1 - t, SOIL_Y, Z0 + t], [X0 + t, SOIL_Y, Z0 + t], C.soil);
        // 前後兩條（整個寬）：外面、頂、兩端；朝土那一面只畫土上面那一截
        b.box(X0, X1, 0, top, Z1 - t, Z1, C.plank, '+z +x -x +y', C.plankTop);
        b.box(X0, X1, SOIL_Y - 0.01, top, Z1 - t, Z1, C.plankEnd, '-z');
        b.box(X0, X1, 0, top, Z0, Z0 + t, C.plank, '-z +x -x +y', C.plankTop);
        b.box(X0, X1, SOIL_Y - 0.01, top, Z0, Z0 + t, C.plankEnd, '+z');
        // 左右兩條（夾在前後兩條中間）
        b.box(X0, X0 + t, 0, top, Z0 + t, Z1 - t, C.plank, '-x +y', C.plankTop);
        b.box(X0, X0 + t, SOIL_Y - 0.01, top, Z0 + t, Z1 - t, C.plankEnd, '+x');
        b.box(X1 - t, X1, 0, top, Z0 + t, Z1 - t, C.plank, '+x +y', C.plankTop);
        b.box(X1 - t, X1, SOIL_Y - 0.01, top, Z0 + t, Z1 - t, C.plankEnd, '-x');
    }
    // 每一格中間一小堆土（四面的小金字塔）
    for (const slot of layout.slots) {
        const cell = layout.cellOfSlot(slot);
        if (!cell) continue;
        const x = cell[0] + 0.5, z = cell[1] + 0.5, r = MOUND.r, y = SOIL_Y, h = SOIL_Y + MOUND.h;
        const T = [x, h, z], N = [x, y, z - r], E = [x + r, y, z], S = [x, y, z + r], W = [x - r, y, z];
        b.tri(S, E, T, C.mound); b.tri(E, N, T, C.mound); b.tri(N, W, T, C.mound); b.tri(W, S, T, C.mound);
    }
    return b.build();
}

/** 莖（五邊的細柱，y 0～1）＋底下兩片葉子（往左右斜上伸，沿中肋折一點）。 */
function buildStem(THREE) {
    const b = makeBuilder(THREE), R = 0.022, N = 5;
    for (let i = 0; i < N; i++) {
        const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
        const p0 = [Math.sin(a0) * R, 0, Math.cos(a0) * R], p1 = [Math.sin(a1) * R, 0, Math.cos(a1) * R];
        b.quad(p0, p1, [p1[0], 1, p1[2]], [p0[0], 1, p0[2]], C.stem);
    }
    for (const sx of [-1, 1]) {
        const B = [sx * 0.015, 0.03, 0], T = [sx * 0.17, 0.27, 0.01];
        const L = [sx * 0.1, 0.17, 0.055], Rr = [sx * 0.1, 0.13, -0.05];
        const hex = sx < 0 ? C.leafA : C.leafB;
        if (sx > 0) { b.tri(B, Rr, T, hex); b.tri(B, T, L, hex); }
        else { b.tri(B, T, Rr, hex); b.tri(B, L, T, hex); }
    }
    return b.build();
}

/** 平開的花瓣：五片，半徑 1、躺在 xz 平面朝上，尖端微微翹起；從根到尖變亮一點（頂點色乘上 instanceColor）。 */
function buildFlat(THREE) {
    const b = makeBuilder(THREE);
    const pts = [[0.08, 0], [0.45, -0.26], [0.85, -0.18], [1, 0], [0.85, 0.18], [0.45, 0.26]];      // [往外, 往旁邊]
    const lift = u => 0.12 * u * u, shade = u => 0.8 + 0.2 * u;
    for (let k = 0; k < 5; k++) {
        const a = k / 5 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const P = q => [q[0] * ca - q[1] * sa, lift(q[0]), q[0] * sa + q[1] * ca];
        const V = pts.map(P), S = pts.map(q => shade(q[0]));
        for (let i = 1; i + 1 < V.length; i++) b.tri(V[0], V[i + 1], V[i], 0xffffff, [S[0], S[i + 1], S[i]]);
    }
    return b.build();
}

/** 杯形的花瓣：五片圍成一杯（半徑 1、高 1），每片 3×3 個點、尖端在中間；相鄰兩片一前一後一點點（不打架）。 */
function buildCup(THREE) {
    const b = makeBuilder(THREE);
    const rad = y => 0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, y * 0.95 + 0.05) * 0.75);     // 底窄、中間鼓、上面收一點
    for (let k = 0; k < 5; k++) {
        const mid = k / 5 * Math.PI * 2, half = 0.72, off = k % 2 ? 0.03 : 0;
        const at = (da, y) => { const a = mid + da, r = (rad(y) + off) * (1 - Math.abs(da) * 0.08); return [Math.sin(a) * r, y, Math.cos(a) * r]; };
        const rows = [[at(-half, 0), at(0, 0), at(half, 0)], [at(-half, 0.5), at(0, 0.5), at(half, 0.5)], [at(-half, 0.86), at(0, 1), at(half, 0.86)]];
        const shades = [0.78, 0.92, 1];
        for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
            const A = rows[j][i], B = rows[j][i + 1], Cc = rows[j + 1][i + 1], D = rows[j + 1][i];
            const sa = shades[j], sb = shades[j + 1];
            b.tri(A, B, Cc, 0xffffff, [sa, sa, sb]);
            b.tri(A, Cc, D, 0xffffff, [sa, sb, sb]);
        }
    }
    return b.build();
}

/** 花心：圓頂（半徑 1、高 1），7 等分、兩圈，平滑的法線。 */
function buildCenter(THREE) {
    const b = makeBuilder(THREE), N = 7, pts = [], nrm = [], tris = [];
    pts.push([0, 1, 0]); nrm.push([0, 1, 0]);
    for (const ring of [0.55, 1]) {
        const y = ring < 1 ? 0.75 : 0.05, r = ring;
        for (let i = 0; i < N; i++) {
            const a = i / N * Math.PI * 2, n = [Math.sin(a) * r, y * 1.2 + 0.2, Math.cos(a) * r], L = Math.hypot(n[0], n[1], n[2]);
            pts.push([Math.sin(a) * r, y, Math.cos(a) * r]); nrm.push([n[0] / L, n[1] / L, n[2] / L]);
        }
    }
    for (let i = 0; i < N; i++) tris.push([0, 1 + i, 1 + (i + 1) % N]);
    for (let i = 0; i < N; i++) {
        const a = 1 + i, bb = 1 + (i + 1) % N, c = 1 + N + i, d = 1 + N + (i + 1) % N;
        tris.push([a, c, d], [a, d, bb]);
    }
    b.raw(pts, nrm, tris, 0xffffff);
    return b.build();
}

/** kit 的材質的 onBeforeCompile（bend 那一支；?toon=all 時 lambert 是卡通＋彎那一支）：拿來判斷「材質有沒有走 kit」。 */
function kitCompiles(kit) {
    const probes = [kit.lambert(0xffffff), kit.basic(0xffffff)];
    const out = probes.map(m => m.onBeforeCompile);
    probes.forEach(m => m.dispose());
    return out;
}

export function createBeds(THREE, kit, layout) {
    const rects = rectsOf(layout);
    const group = new THREE.Group();
    group.name = 'flowerBeds';
    const mat = kit.lambert(0xffffff, { vertexColors: true });
    const geo = buildBeds(THREE, rects, layout);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'flowerBedSoil';
    mesh.frustumCulled = false;
    group.add(mesh);
    group.frustumCulled = false;
    // 點擊用的方塊：每一塊一個，不加進 scene（不畫）
    const pickMat = new THREE.MeshBasicMaterial();
    const picks = {}, pickGeos = [];
    for (const id of Object.keys(rects)) {
        const R = rects[id], w = R.w - 2 * INSET, d = R.h - 2 * INSET;
        const g = new THREE.BoxGeometry(w, PICK_H, d, 1, 1, Math.max(1, Math.ceil(d / SEG)));
        g.translate(0, PICK_H / 2, 0);
        pickGeos.push(g);
        const grp = new THREE.Group();
        grp.name = 'pick_' + id;
        grp.position.set(R.c + R.w / 2, 0, R.r + R.h / 2);     // 原點在中心：world3d 彈一下（縮放）是以中心為支點
        const m = new THREE.Mesh(g, pickMat);
        m.frustumCulled = false;
        grp.add(m);
        picks[id] = grp;
    }
    const compiles = kitCompiles(kit);
    return {
        group, mesh, picks, rects,
        triangles: triCount(geo),
        get bent() { return compiles.indexOf(mat.onBeforeCompile) >= 0; },
        dispose() {
            group.removeFromParent();
            geo.dispose(); mat.dispose();
            for (const g of pickGeos) g.dispose();
            pickMat.dispose();
        }
    };
}

export function createFlowers(THREE, kit, layout, opts) {
    opts = opts || {};
    const flowerList = opts.flowers || [];
    const ownBeds = !opts.beds;
    const beds = opts.beds || createBeds(THREE, kit, layout);
    const group = new THREE.Group();
    group.name = 'flowers';
    group.frustumCulled = false;

    const CAP = { stem: 30, flat: 90, cup: 60, center: 30 };
    const geos = { stem: buildStem(THREE), flat: buildFlat(THREE), cup: buildCup(THREE), center: buildCenter(THREE) };
    const DS = THREE.DoubleSide;
    const mats = {
        stem: kit.lambert(0xffffff, { vertexColors: true, side: DS }),
        flat: kit.lambert(0xffffff, { vertexColors: true, side: DS }),
        cup: kit.lambert(0xffffff, { vertexColors: true, side: DS }),
        center: kit.lambert(0xffffff, { vertexColors: true })
    };
    const meshes = {};
    const WHITE = new THREE.Color(0xffffff);
    for (const k of ['stem', 'flat', 'cup', 'center']) {
        const m = new THREE.InstancedMesh(geos[k], mats[k], CAP[k]);
        m.name = 'flower_' + k;
        m.frustumCulled = false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (k !== 'stem') m.setColorAt(0, WHITE);           // 先配好 instanceColor，第一次畫就帶著
        m.count = 0;
        m.visible = false;
        group.add(m);
        meshes[k] = m;
    }
    const compiles = kitCompiles(kit);
    const TRI = { stem: triCount(geos.stem), flat: triCount(geos.flat), cup: triCount(geos.cup), center: triCount(geos.center) };

    // 沒有原型的表：存檔裡的 k 是 'constructor'、'toString'、'__proto__' 這種名字時查不到東西（2026-12-28 獨立檢查：以前會查到 Object.prototype 上的函式、畫成白色的花）
    const byId = Object.create(null);
    for (const f of flowerList) if (f && typeof f.id === 'string') byId[f.id] = f;
    // 認不得的 k 一律畫成固定的預設樣子：平開兩層（LOOK_BY_SHAPE.flat）、顏色是 FLOWERS 第一種（向日葵的黃、咖啡色花心）
    const fallback = flowerList[0] || { id: '?', shape: 'flat', colors: ['#F7C948'], center: '#8A5A2B' };
    /** 一種花的樣子：形狀、顏色從 FLOWERS 讀，數字從 LOOK。 */
    function lookOf(k) {
        const f = typeof k === 'string' && byId[k] ? byId[k] : null, shape = f ? f.shape : 'flat';
        const base = (f && LOOK[f.id]) || LOOK_BY_SHAPE[shape === 'cup' ? 'cup' : 'flat'];
        const src = f || fallback;
        return Object.assign({}, base, { shape: shape === 'cup' ? 'cup' : 'flat', color: new THREE.Color(src.colors && src.colors[0] || '#FFFFFF'), center: new THREE.Color(src.center || '#F7D36B') });
    }

    // 現在畫的花：{ slot, k, g, x, z, look, yaw, ph, bounce, idx: { stem, flat: [], cup: [], center } }
    let list = [];
    let shown = true, time = 0;
    const bounced = [];
    const M = new THREE.Matrix4(), BASE = new THREE.Matrix4(), HEAD = new THREE.Matrix4(), TMP = new THREE.Matrix4();
    const Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3();
    const COL = new THREE.Color(), GREEN = new THREE.Color(BUD_GREEN);
    /** out = 平移 (x,y,z) · 轉 (rx, ry, rz)（XYZ 順序）· 縮放 (sx, sy, sz)。 */
    const trs = (out, x, y, z, rx, ry, rz, sx, sy, sz) => out.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));

    /** 那一朵現在的「根」矩陣（位置、搖、彈）和莖多高。 */
    function baseOf(f) {
        const sway = SWAY.a * (f.g === 0 ? 0.4 : 1);
        const ax = Math.sin(time * SWAY.w + f.ph) * sway, az = Math.cos(time * SWAY.w * 0.8 + f.ph * 1.7) * sway;
        let sy = 1, sxz = 1;
        if (f.bounce >= 0) { const s = Math.sin(clamp(f.bounce / BOUNCE_TIME, 0, 1) * Math.PI); sy = 1 + 0.28 * s; sxz = 1 - 0.08 * s; }
        trs(BASE, f.x, SOIL_Y, f.z, ax, 0, az, sxz, sy, sxz);
        return BASE;
    }
    const stemH = f => (f.g === 0 ? SPROUT.sy : f.g === 1 ? BUD.stem : f.look.stem);
    /** 每一朵的每一片寫進 InstancedMesh。 */
    function writeMatrices() {
        for (const f of list) {
            const base = baseOf(f), H = stemH(f);
            // 莖＋葉
            const sxz = f.g === 0 ? SPROUT.sxz : 1;
            meshes.stem.setMatrixAt(f.idx.stem, M.multiplyMatrices(base, trs(TMP, 0, 0, 0, 0, f.yaw, 0, sxz, H, sxz)));
            if (f.g === 0) continue;
            // 頭：莖頂、朝鏡頭歪一點
            const tilt = f.g === 1 ? 0.1 : f.look.tilt;
            HEAD.multiplyMatrices(base, trs(TMP, 0, H, 0, tilt, f.yaw, 0, 1, 1, 1));
            if (f.g === 1) {
                meshes.cup.setMatrixAt(f.idx.cup[0], M.multiplyMatrices(HEAD, trs(TMP, 0, -0.01, 0, 0, 0, 0, BUD.r, BUD.h, BUD.r)));
                continue;
            }
            const L = f.look;
            if (L.shape === 'flat') {
                for (let j = 0; j < f.idx.flat.length; j++) {
                    const s = L.size * (1 - 0.06 * j);
                    meshes.flat.setMatrixAt(f.idx.flat[j], M.multiplyMatrices(HEAD, trs(TMP, 0, j * LAYER_LIFT, 0, 0, j * Math.PI * 2 / 5 / f.idx.flat.length, 0, s, s, s)));
                }
            } else {
                for (let j = 0; j < f.idx.cup.length; j++) {
                    const r = L.cup[0] * (1 - 0.38 * j), h = L.cup[1] * (1 - 0.05 * j);
                    meshes.cup.setMatrixAt(f.idx.cup[j], M.multiplyMatrices(HEAD, trs(TMP, 0, j * 0.012, 0, 0, j * Math.PI / 5, 0, r, h, r)));
                }
            }
            if (f.idx.center >= 0) {
                let m;
                if (L.stamen) m = trs(TMP, 0, 0, 0, 0, 0, 0, 0.03, L.stamen, 0.03);
                else if (L.shape === 'cup') m = trs(TMP, 0, L.cup[1] * 0.35, 0, 0, 0, 0, L.core, L.core * L.coreH, L.core);
                else m = trs(TMP, 0, f.idx.flat.length * LAYER_LIFT, 0, 0, 0, 0, L.core, L.core * L.coreH, L.core);
                meshes.center.setMatrixAt(f.idx.center, M.multiplyMatrices(HEAD, m));
            }
        }
        for (const k of Object.keys(meshes)) if (meshes[k].count) meshes[k].instanceMatrix.needsUpdate = true;
    }
    function applyVisible() {
        for (const k of Object.keys(meshes)) meshes[k].visible = shown && meshes[k].count > 0;
    }

    function set(plants) {
        const old = {};
        for (const f of list) old[f.slot] = f;
        const next = [];
        const n = { stem: 0, flat: 0, cup: 0, center: 0 };
        const src = Array.isArray(plants) ? plants : [];
        const seen = {};
        for (const p of src) {
            if (!p || typeof p.slot !== 'string' || seen[p.slot]) continue;
            const cell = layout.cellOfSlot(p.slot);
            if (!cell || n.stem >= CAP.stem) continue;
            seen[p.slot] = true;
            const g = clamp(Math.floor(Number(p.g)) || 0, 0, 2), look = lookOf(p.k);
            const was = old[p.slot];
            const f = {
                slot: p.slot, k: p.k, g, look, x: cell[0] + 0.5, z: cell[1] + 0.5,
                yaw: (hash01(p.slot, 1) - 0.5) * 1.2, ph: hash01(p.slot, 2) * Math.PI * 2,
                bounce: was && was.k === p.k ? was.bounce : -1,
                idx: { stem: n.stem++, flat: [], cup: [], center: -1 }
            };
            if (g === 1) {
                f.idx.cup.push(n.cup);
                meshes.cup.setColorAt(n.cup++, COL.copy(GREEN).lerp(look.color, BUD_MIX));
            } else if (g === 2) {
                const want = Math.max(1, look.layers | 0), part = look.shape === 'flat' ? 'flat' : 'cup';
                for (let j = 0; j < want && n[part] < CAP[part]; j++) { f.idx[part].push(n[part]); meshes[part].setColorAt(n[part]++, look.color); }
                if ((look.core > 0 || look.stamen) && n.center < CAP.center) { f.idx.center = n.center; meshes.center.setColorAt(n.center++, look.center); }
            }
            next.push(f);
        }
        list = next;
        for (const k of Object.keys(meshes)) {
            meshes[k].count = n[k];
            if (meshes[k].instanceColor) meshes[k].instanceColor.needsUpdate = true;
        }
        writeMatrices();
        applyVisible();
    }

    function bounce(slot) {
        for (const f of list) if (f.slot === slot) {
            f.bounce = 0;
            bounced.push(slot);
            if (bounced.length > 30) bounced.shift();
            return true;
        }
        return false;
    }
    /** 那一朵花頭的矩陣寫進 HEAD：live＝現在搖到、彈到的；不給＝沒有搖的時候。 */
    function headOf(f, live) {
        const L = f.look;
        if (live) TMP.copy(baseOf(f));
        else trs(TMP, f.x, SOIL_Y, f.z, 0, 0, 0, 1, 1, 1);
        return HEAD.multiplyMatrices(TMP, trs(M, 0, L.stem, 0, L.tilt, f.yaw, 0, 1, 1, 1));
    }
    /** 蝴蝶停的那一點（花頭自己的座標）：花瓣外緣、離鏡頭最遠那一片（螢幕上是花的上緣）——平開的停在一片花瓣的 SEAT_R 處、杯形的停在一片的尖端再往外一點（CUP_TIP）。
     *  照沒有搖的位置挑那一片、一朵只挑一次（搖的時候不會換片跳過去）。 */
    function seatOf(f) {
        if (f.seat) return f.seat;
        const L = f.look, n = Math.max(1, f.idx.flat.length);
        headOf(f, false);
        let best = null, bz = 1e9;
        for (let k = 0; k < 5; k++) {
            const a = k / 5 * Math.PI * 2;
            let q;
            if (L.shape === 'cup') { const r = L.cup[0] * CUP_TIP; q = [Math.sin(a) * r, L.cup[1] + 0.006, Math.cos(a) * r]; }
            else { const s = L.size; q = [Math.cos(a) * SEAT_R * s, 0.12 * SEAT_R * SEAT_R * s + n * LAYER_LIFT + 0.004, Math.sin(a) * SEAT_R * s]; }
            P.set(q[0], q[1], q[2]).applyMatrix4(HEAD);
            if (P.z < bz - 1e-9) { bz = P.z; best = q; }
        }
        f.seat = best;
        return best;
    }
    /** live＝true：現在搖到哪、彈到哪（S9 蝴蝶停在上面跟著動）；不給＝沒有搖的時候的位置。bouncing＝這一朵正在彈。
     *  x, y, z＝蝴蝶停的那一點（seatOf：花瓣外緣偏上，不是正中間）；cx, cy, cz＝花心頂的中心；petal、center＝花瓣、花心的顏色（0xRRGGBB，蝴蝶挑對比夠大的才停）。 */
    function perches(live) {
        const out = [];
        for (const f of list) {
            if (f.g !== 2) continue;
            const L = f.look, top = L.shape === 'cup' ? L.cup[1] : (L.core ? L.core * L.coreH : 0.02) + 0.01;
            const seat = seatOf(f);
            headOf(f, live);
            P.set(0, top, 0).applyMatrix4(HEAD);
            const cx = P.x, cy = P.y, cz = P.z;
            P.set(seat[0], seat[1], seat[2]).applyMatrix4(HEAD);
            out.push({ slot: f.slot, x: P.x, y: P.y, z: P.z, cx, cy, cz, petal: L.color.getHex(), center: L.center.getHex(), bouncing: f.bounce >= 0 });
        }
        return out;
    }
    function update(dt) {
        if (!list.length || !shown) return;
        time += clamp(+dt || 0, 0, 0.1);
        for (const f of list) if (f.bounce >= 0) { f.bounce += dt; if (f.bounce >= BOUNCE_TIME) f.bounce = -1; }
        writeMatrices();
    }
    function info() {
        const count = {}, visible = { bed: !!(beds.group.visible && beds.mesh.visible) };
        let tri = 0, calls = visible.bed ? 1 : 0;
        for (const k of Object.keys(meshes)) {
            count[k] = meshes[k].count; visible[k] = meshes[k].visible;
            if (visible[k]) { tri += meshes[k].count * TRI[k]; calls++; }
        }
        return { count, visible, triangles: { bed: beds.triangles, flowers: tri, total: beds.triangles + tri, per: TRI }, calls, plants: list.length };
    }
    function indexOf(slot) {
        for (const f of list) if (f.slot === slot) return { stem: f.idx.stem, flat: f.idx.flat.slice(), cup: f.idx.cup.slice(), center: f.idx.center, g: f.g };
        return null;
    }

    return {
        group, meshes: { bed: beds.mesh, stem: meshes.stem, flat: meshes.flat, cup: meshes.cup, center: meshes.center },
        beds,
        set, bounce, perches, update, indexOf,
        setVisible(on) { shown = !!on; applyVisible(); },
        get info() { return info(); },
        get plants() { return list.map(f => ({ slot: f.slot, k: f.k, g: f.g })); },
        get bounced() { return bounced.slice(); },
        get bent() { return beds.bent && Object.keys(mats).every(k => compiles.indexOf(mats[k].onBeforeCompile) >= 0); },
        dispose() {
            group.removeFromParent();
            for (const k of Object.keys(meshes)) { meshes[k].dispose(); geos[k].dispose(); mats[k].dispose(); }
            if (ownBeds) beds.dispose();
        }
    };
}
