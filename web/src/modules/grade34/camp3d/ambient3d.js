// 營地 3D 會動的小東西（規格 docs/specs/2026-12-26-營地3D第二輪.md 第 2.D 節）：
// 蝴蝶、營火的火星和煙、落葉、水面波紋、偶爾飛過的小鳥。純裝飾：不能點、不進點擊、不進遮擋、什麼都不存。
// 每一種一個 InstancedMesh（各 1 個 draw call，共 6 個；透明的那兩種（煙、波紋）一定要 FrontSide——three 會把「透明＋雙面」拆成兩次畫）、材質走 kit.basic（跟著滾筒一起彎）、frustumCulled = false。
// 這支檔載入時不碰 DOM、不碰 WebGL，也不 import three（用 kit.THREE）：?camp2d 時也會被 import，Node 也能直接 import 純函式。
//
// createAmbient3d(kit, map, opts) → ambient
//   map＝parseMap 的結果；opts.trees＝props3d 的 trees（{ x, z, top, r }，落葉挑落點時要避開它們的影子區）、opts.seed＝亂數種子
//   ambient.group                     放進 scene 的 Group
//   ambient.update(dt, t, { hero: { x, y }, cam: { x, y } })   每幀叫；hero＝隊員的位置（格子單位）、cam＝鏡頭看的點
//   ambient.burst(kind)               'fire'＝營火多噴 8 顆火星（池子最多 16）；'birds'＝馬上放一對小鳥飛過（除錯用）
//   ambient.info                      { calls, counts, sparks, smoke, leaves, ripples, birds, triangles, butterflies: [{ x, y, z }] }
//   ambient.positions(kind)           這一幀畫出來的每一個的世界座標 [{ x, y, z }]（波紋多一個 r＝現在的半徑）；kind：butterfly／spark／smoke／leaf／ripple／bird
//   ambient.dispose()
// 純函式（Node 測）：ambientSpots(map)、pickTarget(rng, around, map, radius, from)、nearSolid、solidDist、segmentClear、segmentOut、fleeTarget、blockersOf、hiddenAt、waterClearance
//
// 「看得到」的幾個做法（2026-12-26 S4 修正）：
//   落葉：不從樹冠掉（樹冠擋住），落點挑在鏡頭看的點附近、沒被樹和固定物的影子區蓋住的草地，從上面飄進來。
//   小鳥：位置跟著鏡頭走（x、z 都是鏡頭的看點加偏移），在畫面下半部（隊員腳下面、字牌上面）慢慢飛過，所以不會被上方的按鈕列和提示面板蓋住，在畫面裡的時間也跟鏡頭怎麼動無關。
//   蝴蝶：挑目標時連同直線路徑一起查，離不能走的格子（樹、石頭、帳篷、營火、水…）至少 PAD。
//   波紋：圈的最大半徑看它離岸多遠（岸邊還有一圈浪花，也不能壓到）。
import { inYard } from '../campgrid.js';

export const COUNTS = { butterfly: 5, spark: 8, sparkPool: 16, smoke: 3, leaf: 4, ripple: 5, bird: 2 };
const KINDS = ['butterfly', 'spark', 'smoke', 'leaf', 'ripple', 'bird'];
const TRIS = { butterfly: 12, spark: 8, smoke: 20, leaf: 8, ripple: 48, bird: 8 };

const FLEE_DIST = 2.5;
const PAD = 0.45;               // 蝴蝶離不能走的格子至少多遠（樹冠比樹那一格大、蝴蝶自己還會小小飄）
const FOAM = 0.36;              // 岸邊浪花從陸地邊緣往水裡多出來的寬度（ground3d 畫的是 0.31，多留一點）
const RIPPLE_MAX = 0.6, RIPPLE_MIN = 0.3;

/** 院子裡、站得住的草地（不是樹、石頭、固定物、水）。 */
function okSpot(map, x, z) {
    const c = Math.floor(x), r = Math.floor(z);
    return inYard(map, c, r) && map.ground[r] && map.ground[r][c] === 'grass' && !map.solid[c + ',' + r];
}

/** 被嚇時逃跑用：院子裡任何不是水、不是固定物的地面（草地、泥地都行）；閒飛挑目標仍用 okSpot（偏好草地）。 */
function okFlee(map, x, z) {
    const c = Math.floor(x), r = Math.floor(z);
    return inYard(map, c, r) && map.ground[r] && map.ground[r][c] !== 'water' && !map.solid[c + ',' + r];
}

/** (x, z) 離最近的「不能走的格子」（樹、石頭、灌木、固定物、水；出現著的瓶子和訪客也算）有沒有近過 pad。 */
export function nearSolid(map, x, z, pad) {
    const c0 = Math.floor(x - pad), c1 = Math.floor(x + pad), r0 = Math.floor(z - pad), r1 = Math.floor(z + pad);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
        const k = c + ',' + r;
        if (!(map.solid[k] || (map.optional && map.optional[k]))) continue;
        const dx = Math.max(c - x, 0, x - (c + 1)), dz = Math.max(r - z, 0, z - (r + 1));
        if (dx * dx + dz * dz < pad * pad) return true;
    }
    return false;
}
/** (x, z) 離最近的「不能走的格子」多遠（超過 cap 就回 cap；格子裡面回 0）。 */
export function solidDist(map, x, z, cap) {
    const c0 = Math.floor(x - cap), c1 = Math.floor(x + cap), r0 = Math.floor(z - cap), r1 = Math.floor(z + cap);
    let best = cap;
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
        const k = c + ',' + r;
        if (!(map.solid[k] || (map.optional && map.optional[k]))) continue;
        const dx = Math.max(c - x, 0, x - (c + 1)), dz = Math.max(r - z, 0, z - (r + 1));
        best = Math.min(best, Math.hypot(dx, dz));
    }
    return best;
}
/** 從 (ax, az) 直線飛到 (bx, bz)：沿路都離不能走的格子至少 pad。
 *  起點本來就落在 pad 的邊界帶裡（0.1 ≤ 離固定物 < pad）時，沿路不可以比起點更貼近固定物——可以貼著邊滑開，不能往裡鑽；
 *  這樣蝴蝶停在邊界帶上也飛得開（不然第一步就判失敗）。起點離固定物不到 0.1 一律不行。 */
export function segmentOut(map, ax, az, bx, bz, pad) {
    const d0 = solidDist(map, ax, az, pad);
    if (d0 >= pad) return segmentClear(map, ax, az, bx, bz, pad);
    if (d0 < 0.1) return false;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05));
    for (let i = 1; i <= n; i++) if (solidDist(map, ax + (bx - ax) * i / n, az + (bz - az) * i / n, pad) < d0 - 1e-9) return false;
    return true;
}
/** 從 (ax, az) 直線飛到 (bx, bz)，沿路都離不能走的格子至少 pad。 */
export function segmentClear(map, ax, az, bx, bz, pad) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
    for (let i = 0; i <= n; i++) if (nearSolid(map, ax + (bx - ax) * i / n, az + (bz - az) * i / n, pad)) return false;
    return true;
}
/** (x, z) 離最近的「不是水的地方」多遠（地圖外面照 ground3d 的做法，邊緣那一格往外延伸）。 */
export function waterClearance(map, x, z) {
    const at = (c, r) => map.ground[Math.max(0, Math.min(map.rows - 1, r))][Math.max(0, Math.min(map.cols - 1, c))];
    const c = Math.floor(x), r = Math.floor(z);
    if (at(c, r) !== 'water') return 0;
    let best = 99;
    for (let cc = c - 3; cc <= c + 3; cc++) for (let rr = r - 3; rr <= r + 3; rr++) {
        if (at(cc, rr) === 'water') continue;
        const dx = Math.max(cc - x, 0, x - (cc + 1)), dz = Math.max(rr - z, 0, z - (rr + 1));
        best = Math.min(best, Math.hypot(dx, dz));
    }
    return best;
}

/** 花叢、岸邊的水格、營火、可以放波紋的水面點：{ flowers, shore: [{ x, z, c, r }], fire: { x, z }, ripples: [{ x, z, max }] }（x、z 是格子中心；max＝那裡的圈最大能到多大）。 */
export function ambientSpots(map) {
    const flowers = Object.keys(map.flowers || {}).map(k => { const p = k.split(','); return { x: +p[0] + 0.5, z: +p[1] + 0.5 }; });
    const shore = [];
    const at = (c, r) => (map.ground[r] ? map.ground[r][c] : undefined);
    for (let r = 15; r <= 17 && r < map.rows; r++) {
        for (let c = 0; c < map.cols; c++) {
            if (at(c, r) !== 'water') continue;
            if (at(c - 1, r) === 'sand' || at(c + 1, r) === 'sand' || at(c, r - 1) === 'sand' || at(c, r + 1) === 'sand') shore.push({ x: c + 0.5, z: r + 0.5, c, r });
        }
    }
    // 波紋：水面上每 0.5 格一個候選點，離岸邊（加一圈浪花）夠遠、圈放得下，而且在岸邊 2.8 格以內（再遠的看不到）
    const ripples = [];
    for (let r = 15; r < Math.min(map.rows, 19); r++) for (let c = 0; c < map.cols; c++) {
        for (const ox of [0.25, 0.75]) for (const oz of [0.25, 0.75]) {
            const x = c + ox, z = r + oz;
            const cl = waterClearance(map, x, z) - FOAM - 0.03, max = Math.min(RIPPLE_MAX, cl);
            if (max >= RIPPLE_MIN && waterClearance(map, x, z) <= 2.8) ripples.push({ x, z, max });
        }
    }
    const f = map.places && map.places.fire ? map.places.fire.cells : [map.home.c, map.home.r, 1, 1];
    return { flowers, shore, fire: { x: f[0] + f[2] / 2, z: f[1] + f[3] / 2 }, ripples };
}

/** 在 around（{ x, y }，格子單位）附近挑一個院子裡草地上的點 { x, z }；離不能走的格子至少 PAD。
 *  給了 from（{ x, z }）就連 from 到那個點的直線也要沒碰到東西；挑不到：有 from 回 from 自己（原地不動），沒有就回家的那一格。 */
export function pickTarget(rng, around, map, radius, from) {
    const R = radius || 6;
    for (let i = 0; i < 24; i++) {
        const x = around.x + (rng() * 2 - 1) * R, z = around.y + (rng() * 2 - 1) * R;
        if (!okSpot(map, x, z) || nearSolid(map, x, z, PAD)) continue;
        if (from && !segmentOut(map, from.x, from.z, x, z, PAD)) continue;
        return { x, z };
    }
    if (from) return { x: from.x, z: from.z };
    return { x: map.home.c + 0.5, z: map.home.r + 0.5 };
}

/** 蝴蝶 b（{ x, z }）被隊員 hero（{ x, z }）嚇到時往哪飛：先試遠離隊員的方向（2.5、1.8、1.3 格，每個距離試一排角度；落點是院子裡任何非水非固定物的地面，泥地也行），
 *  都不行才隨便挑一個附近的點。路徑一律不穿固定物（起點在邊界帶裡時用 segmentOut）。回 { x, z }；真的沒路時回 b 自己。 */
export function fleeTarget(map, rng, b, hero) {
    const hx = b.x - hero.x, hz = b.z - hero.z, hd = Math.hypot(hx, hz);
    const base = hd > 0.01 ? Math.atan2(hz, hx) : rng() * 6.28;
    // 兩輪：先要「離隊員至少多 1 格」，每個距離從正對面開始、每 5 度往兩邊轉到 180 度（岸邊窄路也找得到）；再不行才放寬成只要飛得開
    for (const need of [1.0, -99]) {
        for (const dist of [FLEE_DIST, 2.0, 1.6, 1.3, 1.1]) {
            for (let k = 0; k <= 36; k++) {
                for (const sg of (k ? [1, -1] : [1])) {
                    const a = base + sg * k * 0.0873, x = b.x + Math.cos(a) * dist, z = b.z + Math.sin(a) * dist;
                    if (Math.hypot(x - hero.x, z - hero.z) - hd < need) continue;
                    if (okFlee(map, x, z) && !nearSolid(map, x, z, PAD) && segmentOut(map, b.x, b.z, x, z, PAD)) return { x, z };
                }
            }
        }
    }
    return pickTarget(rng, { x: b.x, y: b.z }, map, 3, b);
}

/** 會擋住鏡頭視線的東西：[{ x0, z0, x1, z1, h }]（格子單位的地面範圍和高度）。樹用 opts.trees 的位置和樹冠半徑，沒給就用地圖上的樹格。 */
export function blockersOf(map, trees) {
    const list = [];
    const H = { tent: 2.8, sign: 1.2, fire: 0.8, plant: 0.6, ruins: 1.5, bottle: 0.5, visitor: 1.0 };
    for (const id of Object.keys(map.places || {})) { const c = map.places[id].cells; list.push({ x0: c[0], z0: c[1], x1: c[0] + c[2], z1: c[1] + c[3], h: H[id] || 1 }); }
    for (const p of map.props) {
        if (p.kind === 'tree') { if (!trees || !trees.length) list.push({ x0: p.c - 0.5, z0: p.r, x1: p.c + 1.5, z1: p.r + 1, h: 2.3 }); }
        else list.push({ x0: p.c, z0: p.r, x1: p.c + 1, z1: p.r + 1, h: p.kind === 'bush' ? 0.55 : 0.45 });
    }
    for (const t of trees || []) list.push({ x0: t.x - t.r, z0: t.z - 0.4, x1: t.x + t.r, z1: t.z + 0.4, h: t.top });
    return list;
}
/** 地面上的 (x, z) 從南邊（鏡頭在那一邊、斜 38 度往下看）會不會被 blockers 擋住。 */
export function hiddenAt(blockers, x, z) {
    for (const b of blockers) if (x >= b.x0 - 0.35 && x <= b.x1 + 0.35 && z >= b.z0 - 1.3 * b.h - 0.25 && z <= b.z1 + 0.3) return true;
    return false;
}

export function createAmbient3d(kit, map, opts) {
    opts = opts || {};
    const T = kit.THREE;
    const spots = ambientSpots(map);
    const trees = opts.trees || [];
    let seed = (opts.seed || 20261226) >>> 0;
    const rng = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rnd = (a, b) => a + (b - a) * rng();
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const group = new T.Group();
    const owned = [];
    let disposed = false;

    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), C = new T.Color();
    const UP = new T.Vector3(0, 1, 0);
    const WHITE = new T.Color(0xffffff), WATER = new T.Color(0x58C4DD);

    function make(kind, geo, matOpts, cap, colored, order) {
        const mat = kit.basic(0xffffff, Object.assign({ side: T.DoubleSide }, matOpts));
        const mesh = new T.InstancedMesh(geo, mat, cap);
        mesh.frustumCulled = false;
        mesh.count = 0;
        mesh.renderOrder = order || 0;
        if (colored) mesh.setColorAt(0, WHITE);                  // 先配好 instanceColor，第一次畫就會帶著
        mesh.userData.kind = kind;
        group.add(mesh);
        owned.push(geo, mat);
        return mesh;
    }
    const poss = {};                    // 每一種這一幀畫出來的世界座標（Float32Array，3 個一組）和數量
    for (const k of KINDS) poss[k] = { a: new Float32Array(3 * (k === 'spark' ? COUNTS.sparkPool : COUNTS[k])), n: 0 };
    poss.ripple.r = new Float32Array(COUNTS.ripple);
    function put(mesh, kind, i, x, y, z, sx, sy, sz) {            // Q 先擺好
        mesh.setMatrixAt(i, M.compose(V.set(x, y, z), Q, S.set(sx, sy, sz)));
        const p = poss[kind].a;
        p[3 * i] = x; p[3 * i + 1] = y; p[3 * i + 2] = z;
    }
    const yaw = a => Q.setFromAxisAngle(UP, a);
    const done = (mesh, kind, n, colors) => {
        mesh.count = n; poss[kind].n = n;
        mesh.instanceMatrix.needsUpdate = true;
        if (colors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    // ---------- 幾何 ----------
    const tri = (verts) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(verts, 3)); g.computeVertexNormals(); return g; };
    // 蝴蝶：上下兩對翅膀（上面一對大、下面一對小，外緣微微翹起）加中間一小段身體，12 個三角形；拍翅膀就是把 x 縮小
    const wings = [];
    for (const sx of [-1, 1]) {
        const P = (x, y, z) => [sx * x, y, z];
        const upper = [P(0, 0, 0.02), P(0.04, 0.008, 0.08), P(0.1, 0.026, 0.065), P(0.112, 0.03, 0.008), P(0.055, 0.012, -0.012)];
        const lower = [P(0, 0, -0.004), P(0.062, 0.012, -0.018), P(0.075, 0.02, -0.078), P(0.03, 0.006, -0.1)];
        for (const poly of [upper, lower]) for (let i = 1; i + 1 < poly.length; i++) wings.push(...poly[0], ...poly[i], ...poly[i + 1]);
    }
    wings.push(-0.011, 0.004, -0.08, 0.011, 0.004, -0.08, 0.011, 0.004, 0.075, -0.011, 0.004, -0.08, 0.011, 0.004, 0.075, -0.011, 0.004, 0.075);
    const butterflyGeo = tri(wings);
    const sparkGeo = new T.OctahedronGeometry(1, 0);
    const smokeGeo = new T.IcosahedronGeometry(1, 0);
    // 落葉：兩頭尖的橢圓（8 個三角形，躺平的，長邊朝 z）
    const leafGeo = (() => {
        const ring = [[0, -1], [0.55, -0.55], [0.78, 0.05], [0.5, 0.65], [0, 1], [-0.5, 0.65], [-0.78, 0.05], [-0.55, -0.55]], v = [];
        for (let i = 0; i < 8; i++) { const a = ring[i], b = ring[(i + 1) % 8]; v.push(0, 0, 0, a[0], 0, a[1], b[0], 0, b[1]); }
        return tri(v).scale(0.085, 1, 0.13);
    })();
    const rippleGeo = new T.RingGeometry(0.86, 1, 24).rotateX(-Math.PI / 2);   // 48 個三角形
    // 小鳥（朝 +x 飛，8 個三角形）：身體一個菱形、尾巴一小塊、兩邊各一片往後掃的翅膀（翅膀尖翹起來，拍翅膀就是把 y 縮小）
    const birdV = [0.17, 0.01, 0, 0, 0.01, 0.065, 0, 0.01, -0.065, -0.17, 0.01, 0, 0, 0.01, 0.065, 0, 0.01, -0.065,
        -0.12, 0.005, 0.04, -0.27, 0.005, 0.035, -0.27, 0.005, -0.035, -0.12, 0.005, 0.04, -0.27, 0.005, -0.035, -0.12, 0.005, -0.04];
    for (const sd of [1, -1]) birdV.push(0.08, 0, sd * 0.04, 0, 0.1, sd * 0.27, -0.1, 0, sd * 0.04, -0.1, 0, sd * 0.04, 0, 0.1, sd * 0.27, -0.16, 0.16, sd * 0.46);
    const birdGeo = tri(birdV);

    const butterflyMesh = make('butterfly', butterflyGeo, {}, COUNTS.butterfly, true);
    const sparkMesh = make('spark', sparkGeo, {}, COUNTS.sparkPool, true);
    const smokeMesh = make('smoke', smokeGeo, { transparent: true, opacity: 0.5, depthWrite: false, side: T.FrontSide }, COUNTS.smoke, false, 0.6);
    smokeMesh.material.color.set(0xd5d8de);
    const leafMesh = make('leaf', leafGeo, {}, COUNTS.leaf, true);
    const rippleMesh = make('ripple', rippleGeo, { transparent: true, opacity: 0.45, depthWrite: false, side: T.FrontSide }, COUNTS.ripple, true, 0.6);
    const birdMesh = make('bird', birdGeo, {}, COUNTS.bird, false);
    birdMesh.material.color.set(0xFFFFFF);          // 白的：跟樹林的深綠、草地的淺綠、沙灘的米色都分得開
    const meshes = [butterflyMesh, sparkMesh, smokeMesh, leafMesh, rippleMesh, birdMesh];
    for (const m of meshes) m.visible = true;                   // 一直開著：draw call 固定是 6（數量 0 時什麼都不畫）

    // ---------- 蝴蝶 ----------
    const BUTTER_COLORS = [0xFFC83A, 0xFFFFFF, 0x8EC9FF, 0xFF9E5E, 0xF5A3C7];
    const SPEED = 0.8, FLEE_SPEED = 2.5, SCARE = 0.9, FLEE_TIME = 1.5;
    const butter = [];
    const clearSpot = (x, z) => okSpot(map, x, z) && !nearSolid(map, x, z, PAD);
    /** 某一朵花旁邊一個點；有 from 就連 from 到那裡的路也要沒碰到東西。 */
    function flowerTarget(from) {
        for (let k = 0; k < 4; k++) {
            const f = spots.flowers.length ? spots.flowers[Math.floor(rng() * spots.flowers.length)] : { x: map.home.c + 0.5, z: map.home.r + 0.5 };
            for (let i = 0; i < 6; i++) {
                const x = f.x + rnd(-0.9, 0.9), z = f.z + rnd(-0.9, 0.9);
                if (clearSpot(x, z) && (!from || segmentOut(map, from.x, from.z, x, z, PAD))) return { x, z };
            }
        }
        return from ? { x: from.x, z: from.z } : pickTarget(rng, { x: map.home.c + 0.5, y: map.home.r + 0.5 }, map, 3);
    }
    for (let i = 0; i < COUNTS.butterfly; i++) {
        const near = i < 2;
        const p = near ? flowerTarget() : pickTarget(rng, { x: map.home.c + 0.5, y: map.home.r + 0.5 }, map, 5);
        butter.push({ x: p.x, z: p.z, tx: p.x, tz: p.z, timer: rnd(0, 2), flee: 0, fx: 0, fz: 0, ph: rnd(0, 6.28), near, ang: rnd(0, 6.28), dir: 0 });
        butterflyMesh.setColorAt(i, C.set(BUTTER_COLORS[i]));
    }
    function updateButterflies(dt, t, hero, cam) {
        for (let i = 0; i < butter.length; i++) {
            const b = butter[i];
            let sp = SPEED;
            const hx = b.x - hero.x, hz = b.z - hero.y, hd = Math.hypot(hx, hz);
            if (b.flee <= 0 && hd < SCARE) {                       // 隊員走近了：往反方向飛開（路上沒東西的那一個方向）
                b.flee = FLEE_TIME;
                const p = fleeTarget(map, rng, { x: b.x, z: b.z }, { x: hero.x, z: hero.y });
                b.fx = p.x; b.fz = p.z;
            }
            let tx, tz;
            if (b.flee > 0) {
                b.flee -= dt; sp = FLEE_SPEED; tx = b.fx; tz = b.fz;
                if (b.flee <= 0) b.timer = 0;                       // 恢復：馬上挑新的目標
            } else {
                b.timer -= dt;
                const far = !b.near && Math.hypot(b.x - cam.x, b.z - cam.y) > 7.5;
                if (b.timer <= 0 || far && b.timer > 1) {
                    const p = b.near ? flowerTarget(b) : pickTarget(rng, cam, map, 6, b);
                    b.tx = p.x; b.tz = p.z; b.timer = b.near ? rnd(1.5, 3.5) : rnd(3, 6);
                }
                tx = b.tx; tz = b.tz;
                if (!b.near && Math.hypot(b.x - cam.x, b.z - cam.y) > 7.5) sp = 3.2;     // 鏡頭走遠了：趕上來
            }
            const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
            let vx = 0, vz = 0;
            if (d > 0.02) { const s = Math.min(sp * dt, d); vx = dx / d * s; vz = dz / d * s; b.x += vx; b.z += vz; }
            b.ang += dt * 1.9;                                       // 邊飛邊小小飄一下，停在目標上也不會是呆的
            const wob = Math.sin(t * 2.3 + b.ph) * 0.05;
            const x = b.x + wob + Math.sin(b.ang + b.ph) * 0.06, z = b.z + Math.cos(b.ang * 0.8 + b.ph) * 0.06;
            if (d > 0.02) b.dir = Math.atan2(vx, vz);
            const y = 0.62 + 0.27 * Math.sin(t * 1.4 + b.ph * 1.7);
            const flap = 0.65 + 0.35 * Math.sin(t * 6 * 6.2832 + b.ph);   // 1↔0.3、6 Hz
            yaw(b.dir);
            put(butterflyMesh, 'butterfly', i, x, y, z, flap, 1, 1);
        }
        done(butterflyMesh, 'butterfly', butter.length, true);
    }

    // ---------- 火星和煙 ----------
    const fire = spots.fire;
    const FIRE_TOP = 0.62;
    const sparks = [];                      // 活著的：{ x, y, z, vx, vz, vy, age, life, c }
    let emit = 0;
    const SPARK_COLORS = [0xFF8A3D, 0xFFD75E];
    function spawnSpark() {
        if (sparks.length >= COUNTS.sparkPool) return false;
        sparks.push({ x: fire.x + rnd(-0.08, 0.08), y: FIRE_TOP + rnd(-0.05, 0.1), z: fire.z + rnd(-0.08, 0.08), vx: rnd(-0.28, 0.28), vz: rnd(-0.28, 0.28), vy: 0.9 * rnd(0.8, 1.2), age: 0, life: rnd(0.9, 1.4), c: rng() < 0.55 ? 0 : 1 });
        return true;
    }
    function updateSparks(dt) {
        emit += dt * 7.5;
        while (emit >= 1) { emit -= 1; if (sparks.length < COUNTS.spark) spawnSpark(); }
        if (emit > 4) emit = 0;
        let n = 0;
        for (let i = 0; i < sparks.length; i++) {
            const s = sparks[i];
            s.age += dt;
            if (s.age >= s.life) { sparks.splice(i, 1); i--; continue; }
            const k = s.age / s.life;
            s.x += (s.vx + Math.sin(s.age * 9 + i) * 0.12) * dt; s.z += s.vz * dt; s.y += s.vy * dt;
            const sc = 0.062 * (1 - 0.65 * k);          // 半徑（格子單位）；一顆大約 8～12 像素寬，到快滅時縮到三分之一
            Q.identity();
            put(sparkMesh, 'spark', n, s.x, s.y, s.z, sc, sc, sc);
            sparkMesh.setColorAt(n, C.set(SPARK_COLORS[s.c]));
            n++;
        }
        done(sparkMesh, 'spark', n, true);
    }
    const smoke = [];
    for (let i = 0; i < COUNTS.smoke; i++) smoke.push({ age: i * 1.2, dur: 3.6 });
    function updateSmoke(dt) {
        for (let i = 0; i < smoke.length; i++) {
            const s = smoke[i];
            s.age += dt; if (s.age >= s.dur) s.age -= s.dur;
            const e = s.age / s.dur;
            const sc = e < 0.6 ? 0.12 + (0.35 - 0.12) * (e / 0.6) : 0.35 * (1 - (e - 0.6) / 0.4);
            Q.identity();
            put(smokeMesh, 'smoke', i, fire.x + Math.sin(s.age * 1.3 + i * 2) * 0.14 + e * 0.35, FIRE_TOP + 0.15 + 1.8 * e, fire.z + Math.cos(s.age + i) * 0.06, sc, sc, sc);
        }
        done(smokeMesh, 'smoke', smoke.length, false);
    }

    // ---------- 落葉 ----------
    // 秋天的黃、橘、淺褐（綠草地上看得到）。落點挑在鏡頭看的點附近、沒被樹和固定物擋住的草地；葉子從上面斜斜飄進來。
    const LEAF_COLORS = [0xF2B33D, 0xE9822B, 0xD9A55F, 0xF6CD5E];
    const blockers = blockersOf(map, trees);
    const leaves = [];
    for (let i = 0; i < COUNTS.leaf; i++) { leaves.push({ phase: 0, timer: rnd(0.3, 2.5), age: 0, x: 0, y: 0, z: 0, lx: 0, lz: 0, ph: rnd(0, 6.28), s: 1, rest: 0 }); leafMesh.setColorAt(i, C.set(LEAF_COLORS[i])); }
    const FALL = 3.6, LIE = 2.6, SHRINK = 0.4, LEAF_TOP = 2.2, LEAF_Y = 0.04, GROW = 0.35;
    /** 鏡頭看的點附近挑一個落點：院子裡的草地、沒被擋住；挑不到回 null。 */
    function leafSpot(cam) {
        for (let i = 0; i < 30; i++) {
            const x = cam.x + rnd(-3, 3), z = cam.y + rnd(-1, 2.4);
            if (okSpot(map, x, z) && !hiddenAt(blockers, x, z)) return { x, z };
        }
        return null;
    }
    function updateLeaves(dt, cam) {
        let n = 0;
        for (let i = 0; i < leaves.length; i++) {
            const l = leaves[i];
            if (l.phase === 0) {
                l.timer -= dt;
                if (l.timer > 0) continue;
                const p = leafSpot(cam);
                if (!p) { l.timer = 0.5; continue; }
                l.lx = p.x; l.lz = p.z; l.phase = 1; l.age = 0; l.s = 0;
            }
            l.age += dt;
            let rx = 0, ry, rz = 0;
            if (l.phase === 1) {
                const k = Math.min(l.age / FALL, 1), j = 1 - k;
                l.x = l.lx - 1.1 * j + Math.sin(k * 7 + l.ph) * 0.22 * j;       // 左右飄的幅度到落地時收成 0：躺著的位置就是挑好的落點
                l.z = l.lz - 0.45 * j + Math.cos(k * 5 + l.ph) * 0.1 * j;
                l.y = LEAF_Y + (LEAF_TOP - LEAF_Y) * j;
                ry = l.age * 3 + l.ph; rx = Math.sin(l.age * 4.5 + l.ph) * 0.7 * j; rz = Math.cos(l.age * 3.3 + l.ph) * 0.5 * j;
                l.s = Math.min(1, l.age / GROW);                 // 在半空中冒出來，從小長到大（不是「啪」一下出現）
                if (k >= 1) { l.x = l.lx; l.z = l.lz; l.phase = 2; l.age = 0; l.rest = ry; l.s = 1; }
            } else if (l.phase === 2) {
                ry = l.rest; l.y = LEAF_Y;
                if (l.age >= LIE) { l.phase = 3; l.age = 0; }
            } else {
                ry = l.rest; l.y = LEAF_Y;
                l.s = Math.max(0, 1 - l.age / SHRINK);
                if (l.age >= SHRINK) { l.phase = 0; l.timer = rnd(0.6, 2.4); continue; }
            }
            Q.setFromEuler(E.set(rx, ry, rz));
            put(leafMesh, 'leaf', n, l.x, l.y, l.z, l.s, l.s, l.s);
            leafMesh.setColorAt(n, C.set(LEAF_COLORS[i]));
            n++;
        }
        done(leafMesh, 'leaf', n, true);
    }

    // ---------- 水面波紋 ----------
    // 圈的最大半徑看它離岸多遠（r.max）：整個圈留在水面上，不壓到岸邊的浪花。
    const RIP = 1.8;
    const ripples = [];
    for (let i = 0; i < COUNTS.ripple; i++) ripples.push({ age: -i * (RIP / COUNTS.ripple) - 0.05, x: 0, z: 0, max: RIPPLE_MIN, has: false });
    function updateRipples(dt, cam) {
        let n = 0;
        const near = [];
        for (const s of spots.ripples) if (Math.abs(s.x - cam.x) <= 8 && Math.abs(s.z - cam.y) <= 8) near.push(s);
        for (let i = 0; i < ripples.length; i++) {
            const r = ripples[i];
            r.age += dt;
            if (r.age < 0) continue;
            if (!r.has || r.age >= RIP) {
                if (!near.length) { r.has = false; r.age = RIP; continue; }
                const s = near[Math.floor(rng() * near.length)];
                r.x = s.x; r.z = s.z; r.max = s.max; r.age = r.has ? r.age - RIP : 0; r.has = true;
            }
            const k = clamp(r.age / RIP, 0, 1);
            const rad = 0.1 + (r.max - 0.1) * k;
            Q.identity();
            put(rippleMesh, 'ripple', n, r.x, 0.015, r.z, rad, 1, rad);
            poss.ripple.r[n] = rad;
            rippleMesh.setColorAt(n, C.copy(WHITE).lerp(WATER, k * k));
            n++;
        }
        done(rippleMesh, 'ripple', n, true);
    }

    // ---------- 小鳥 ----------
    // 位置跟著鏡頭的看點走：在畫面下半部（隊員腳下面、字牌上面）、離鏡頭近的地方慢慢飛過，
    // 不會被上方的按鈕列和提示面板蓋住，在畫面裡的時間也跟鏡頭怎麼動無關。白色，跟樹林、草地分得開。
    const BIRD_DZ = 2, BIRD_Y = 1.5, BIRD_SPEED = 1.6, BIRD_SPAN = 15;
    const flock = { on: false, t: 0, next: 9 };
    function startBirds() { flock.on = true; flock.t = 0; }
    function updateBirds(dt, t, cam) {
        if (!flock.on) {
            flock.next -= dt;
            if (flock.next <= 0) startBirds();
        }
        let n = 0;
        if (flock.on) {
            flock.t += dt;
            const off = -BIRD_SPAN / 2 + flock.t * BIRD_SPEED;
            for (let i = 0; i < COUNTS.bird; i++) {
                const flap = 0.65 + 0.35 * Math.sin(t * 7 * 6.2832 + i * 1.7);        // 1↔0.3
                Q.identity();
                put(birdMesh, 'bird', n, cam.x + off - i * 0.8, BIRD_Y + (i ? 0.1 : 0) + Math.sin(flock.t * 1.5 + i) * 0.06, cam.y + BIRD_DZ + (i ? 0.4 : 0), 0.55, flap * 0.55, 0.55);
                n++;
            }
            if (off - 0.8 >= BIRD_SPAN / 2) { flock.on = false; flock.next = rnd(20, 40); }
        }
        done(birdMesh, 'bird', n, false);
    }

    function update(dt, t, o) {
        if (disposed) return;
        dt = clamp(+dt || 0, 0, 0.1);
        t = +t || 0;
        const hero = (o && o.hero) || { x: map.home.c + 0.5, y: map.home.r + 0.5 };
        const cam = (o && o.cam) || hero;
        updateButterflies(dt, t, hero, cam);
        updateSparks(dt);
        updateSmoke(dt);
        updateLeaves(dt, cam);
        updateRipples(dt, cam);
        updateBirds(dt, t, cam);
    }

    return {
        group,
        update,
        /** 'fire'＝營火多噴 8 顆火星；'birds'＝馬上放一對小鳥（除錯用）。 */
        burst(kind) {
            if (disposed) return;
            if (kind === 'fire') { for (let i = 0; i < 8; i++) if (!spawnSpark()) break; }
            else if (kind === 'birds') startBirds();
        },
        /** 除錯／檢查用：把第 i 隻蝴蝶直接放到 (x, z)（不檢查那裡能不能停）、取消正在飛開的狀態。 */
        debugPlace(i, x, z) {
            const b = butter[i];
            if (!b || disposed) return false;
            b.x = b.tx = x; b.z = b.tz = z; b.flee = 0; b.timer = 5;
            return true;
        },
        positions(kind) {
            const p = poss[kind];
            if (!p) return [];
            const out = [];
            for (let i = 0; i < p.n; i++) out.push(p.r ? { x: p.a[3 * i], y: p.a[3 * i + 1], z: p.a[3 * i + 2], r: p.r[i] } : { x: p.a[3 * i], y: p.a[3 * i + 1], z: p.a[3 * i + 2] });
            return out;
        },
        get info() {
            const n = {}; let tris = 0;
            for (const k of KINDS) { n[k] = poss[k].n; tris += poss[k].n * TRIS[k]; }
            return { calls: meshes.length, counts: COUNTS, sparks: n.spark, smoke: n.smoke, leaves: n.leaf, ripples: n.ripple, birds: n.bird, triangles: tris, butterflies: this.positions('butterfly') };
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            for (const m of meshes) m.dispose();
            for (const x of owned) x.dispose();
            if (group.parent) group.parent.remove(group);
        }
    };
}
