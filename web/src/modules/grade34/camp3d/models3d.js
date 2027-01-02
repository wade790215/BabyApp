// 營地 3D 的立體擺設（2026-12-27，營地 3D 第二輪 S3b）：幾件擺設不用表情符號看板，改成程式建的低面數小模型（2026-12-30 營地樂器 S5 加了鋼琴、單簧管，現在七件）。
// 不載外部模型檔、不加程式庫、不 import three：THREE 和材質都從 kit 拿（kit.lambert 才會跟著滾筒彎、?toon=all 時是卡通明暗）。
// 載入這支不碰 DOM（建模型才用到 kit）。哪一件用哪個模型在 itemacts.js 的 ITEM_MODELS。
//
// 做法：每個模型是幾個「部分」（body 不動的、swing 會晃的、string 會伸長的繩子），每個部分把好幾個基本形狀合併成一個 mesh、
// 顏色寫在頂點上（一個部分＝一個 draw call）；同一種模型的形狀大家共用。尺寸照擺設看板的 0.9 格建，原點在底部中心、面朝 +z（鏡頭那邊）。
// 姿勢不在這裡算：items3d 照常算落下、彈、晃、搖、idle、act、浮起來（看板那一份縮成 0 不畫），poseOf(id) 交出來，pose() 照著擺。
//
// createModels3d(kit) → {
//   group,                       加進 scene 的那一個
//   add(id, kind) → bool         kind 不認得回 false；建形狀丟錯會原樣往外丟（world 接住、退回看板、報一次錯）
//   remove(id) / has(id) / ids
//   setHidden(id, on)            營地小屋 S3：收在合上的小屋裡（不畫、boxPoints 回 null）
//   groupOf(id)                  那一件的根（點擊打形狀用）
//   pose(id, p, over)            p＝items3d.poseOf(id)；over＝{ x, y, z, s } 頂在頭上時換掉位置、多縮一點（null＝照 p）；
//                                p.top＝浮著（拖著、頂在頭上）：畫在最上面（畫之前把深度清掉，帳篷、樹、隊員都擋不住它，跟看板拖著的那一份一樣）
//   boxPoints(id) → [[x,y,z]…]   沒頂在頭上時（手指那一格）的外框 8 個角（平的世界座標），給 world 算點擊框
//   sizeOf(id) → { w, h, d }     世界裡的大小（照 size 縮放）
//   info → { count, calls, triangles }
//   dispose()
// }
// 另外 export：MODEL_KINDS、MODEL_SPECS（每一種的大小、部分）、modelTriangles(kit, kind)（每一種的三角形數，測試用）、
// modelBounds(kit, kind)（靜止時真的畫出來的範圍 { min, max }；boxPoints 用它，不用 MODEL_SPECS 的 w／h／d）。

import { LIGHT_DIM } from './items3d.js';

export const MODEL_BASE = 0.9;          // 模型照這個大小建（＝world 的 ITEM_SIZE）；size 不一樣就等比例縮
const TOP_ORDER = 990;                  // 浮著的時候：畫在其他半透明的東西後面（拖著的看板 1000+ 還在更後面）
const LAMP_GLOW = 0x5a2c0a;             // 燈籠亮著時紙燈自己發的光（emissive）

// 顏色（照規格 2.C C2；跟營地的帳篷、樹同一種平塗淡色）
const C = {
    rattan: 0xC98F4E, rattanDark: 0xB27A3F, rim: 0xA8733A, clothRed: 0xE25B4E, clothWhite: 0xFFF6EA,
    stem: 0xF3E6CC, cap: 0xE5533D, gill: 0xEBD9B8, spot: 0xFFF8EE,
    box: 0xD4A26A, boxFlap: 0xDDB07A, boxInside: 0xA87545, tape: 0xE8C48E,
    wood: 0x9A6B43, woodDark: 0x7E5534, lamp: 0xE8453C, lampRib: 0xC9342E, gold: 0xE8B84A, tassel: 0xF2C84B, cord: 0x6B4A2E,
    balloon: 0xFF6B8A, shine: 0xFFC4D2, knot: 0xE8577A, string: 0xF4EEE4, stake: 0xB98552,
    pianoWood: 0xA8683C, pianoDark: 0x86502C, pianoTop: 0xBC7A4A, keyWhite: 0xFFFBF2, keyBlack: 0x2B2A33, paper: 0xFFF6EA, ink: 0x8A8794, pedal: 0xE8B84A,
    clar: 0x34323E, clarDark: 0x24222C, silver: 0xDCE3EA, iron: 0x6E7480
};

/**
 * 每一種模型：w／h／d 外框（格，照 0.9 的大小）、parts 的名字、哪一部分會晃（swing 的支點 pivot）、
 * 繩子（string：從 from 那一點往上接到 swing 部分的 to 那一點，跟著 swing 往上飄就伸長）、燈（lamp：哪一部分是會亮的紙燈）。
 */
export const MODEL_SPECS = {
    basket: { w: 0.76, h: 0.6, d: 0.76, parts: ['body'] },
    mushroom: { w: 0.74, h: 0.58, d: 0.74, parts: ['body'] },
    box: { w: 0.76, h: 0.66, d: 0.52, parts: ['body'] },
    lantern: { w: 0.68, h: 0.9, d: 0.44, parts: ['body', 'swing'], pivot: [0.08, 0.82, 0], lamp: 'swing' },
    balloon: { w: 0.56, h: 1.09, d: 0.56, parts: ['body', 'string', 'swing'], string: { from: [0, 0.16, 0], to: [0, 0.48, 0] }, bob: 'swing' },
    piano: { w: 0.8, h: 0.76, d: 0.46, parts: ['body'] },
    clarinet: { w: 0.8, h: 1.04, d: 0.5, parts: ['body'] }
};
export const MODEL_KINDS = Object.keys(MODEL_SPECS);

// ---------- 形狀 ----------
/** 每一種模型每一部分的「基本形狀＋矩陣＋顏色」清單。THREE 從外面給（這支不 import three）。 */
function piecesOf(THREE, kind) {
    const M = () => new THREE.Matrix4();
    const at = (x, y, z) => M().makeTranslation(x, y, z);
    const trs = (x, y, z, rx, ry, rz, sx, sy, sz) => M().compose(new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || 1, sz || 1));
    /** 往裡面看的面（籃子內壁）：三角形反過來、法線反過來。 */
    const inward = g => {
        const idx = g.index.array;
        for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
        const n = g.attributes.normal.array;
        for (let i = 0; i < n.length; i++) n[i] = -n[i];
        return g;
    };
    switch (kind) {
        case 'basket': {
            const H = 0.34, RT = 0.34, RB = 0.26;
            // 籃身往下收：一圈一圈的藤（四段，深淺交錯）
            const band = (x, y) => (Math.floor(y / H * 4 + 0.001) % 2 ? C.rattanDark : C.rattan);
            return { body: [
                { g: new THREE.CylinderGeometry(RT, RB, H, 12, 4, true), m: at(0, H / 2, 0), face: (x, y) => band(x, y) },
                { g: inward(new THREE.CylinderGeometry(RT - 0.025, RB - 0.025, H - 0.01, 12, 1, true)), m: at(0, H / 2 + 0.005, 0), c: C.rattanDark },
                { g: new THREE.CircleGeometry(RB - 0.02, 12), m: trs(0, 0.02, 0, -Math.PI / 2), c: C.rim },
                // 上緣一圈
                { g: new THREE.TorusGeometry(RT, 0.035, 6, 16), m: trs(0, H, 0, Math.PI / 2), c: C.rim },
                // 提把（半個圈，從左跨到右，往前倒一點：營地的鏡頭從上面往下看，直立的提把頂端會剛好疊在後面那一圈上緣、看不出來）
                { g: new THREE.TorusGeometry(RT - 0.04, 0.032, 5, 12, Math.PI), m: trs(0, H - 0.01, 0, 0.75, 0.3, 0), c: C.rim },
                // 裡面鼓起來的紅白格子布
                { g: new THREE.SphereGeometry(RT - 0.05, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), m: trs(0, H - 0.07, 0, 0, 0, 0, 1, 0.42, 1),
                    face: (x, y, z) => ((Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI * 2) * 10) + Math.floor(y * 40)) % 2 ? C.clothRed : C.clothWhite) }
            ] };
        }
        case 'mushroom': {
            const SH = 0.34, R = 0.37, K = 0.68, Y0 = SH - 0.04;     // 莖高、傘的半徑、傘壓扁成幾成、傘從多高開始
            const spots = [];
            // 傘上五個壓扁的白點：貼著傘面、朝著傘面的法線
            const dirs = [[0.0, 0.25], [1.15, 0.55], [2.5, 0.62], [3.9, 0.5], [5.2, 0.62]];      // [繞一圈的角度, 從頂往下的角度（弧度）]
            const up = new THREE.Vector3(0, 1, 0);
            for (const [th, ph] of dirs) {
                const x = R * Math.sin(ph) * Math.cos(th + 1.2), y = Y0 + K * R * Math.cos(ph), z = R * Math.sin(ph) * Math.sin(th + 1.2);
                const n = new THREE.Vector3(x / (R * R), (y - Y0) / (K * R * K * R), z / (R * R)).normalize();
                const q = new THREE.Quaternion().setFromUnitVectors(up, n);
                const m = M().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 0.32, 1));
                spots.push({ g: new THREE.SphereGeometry(0.065, 7, 4), m, c: C.spot });
            }
            return { body: [
                { g: new THREE.CylinderGeometry(0.13, 0.16, SH, 10, 1), m: at(0, SH / 2, 0), c: C.stem },
                { g: new THREE.CircleGeometry(R * 0.97, 16), m: trs(0, Y0 + 0.004, 0, Math.PI / 2), c: C.gill },          // 菌褶（朝下）
                { g: new THREE.SphereGeometry(R, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), m: trs(0, Y0, 0, 0, 0, 0, 1, K, 1), c: C.cap }
            ].concat(spots) };
        }
        case 'box': {
            const W = 0.6, H = 0.45, D = 0.5, FL = 0.22, OPEN = 0.35;
            const flap = sx => ({ g: new THREE.BoxGeometry(0.014, FL, D - 0.01).translate(0, FL / 2, 0), m: trs(sx * (W / 2 - 0.007), H, 0, 0, 0, -sx * OPEN), c: C.boxFlap });
            return { body: [
                // 箱子：上面那一面是打開看進去的暗色
                { g: new THREE.BoxGeometry(W, H, D), m: at(0, H / 2, 0), face: (x, y) => (y > H - 0.001 ? C.boxInside : C.box) },
                flap(1), flap(-1),
                // 膠帶：前面一條直的、上緣前後兩小段
                { g: new THREE.BoxGeometry(0.12, H + 0.004, 0.008), m: at(0, H / 2, D / 2 + 0.004), c: C.tape },
                { g: new THREE.BoxGeometry(0.12, 0.008, 0.06), m: at(0, H + 0.004, D / 2 - 0.03), c: C.tape },
                { g: new THREE.BoxGeometry(0.12, 0.008, 0.06), m: at(0, H + 0.004, -D / 2 + 0.03), c: C.tape }
            ] };
        }
        case 'lantern': {
            const PX = -0.24, PH = 0.86, BX = 0.08, BY = 0.82;          // 木架的柱子在哪、多高；橫桿尖（吊點）
            const CY = 0.47, RX = 0.21, RY = 0.25;                     // 燈籠的中心、半徑
            const ribs = (x, y, z) => (Math.floor((Math.atan2(z, x - BX) + Math.PI) / (Math.PI * 2) * 12 + 0.5) % 2 ? C.lampRib : C.lamp);
            return {
                body: [
                    { g: new THREE.BoxGeometry(0.2, 0.05, 0.2), m: at(PX, 0.025, 0), c: C.woodDark },
                    { g: new THREE.CylinderGeometry(0.028, 0.034, PH, 6), m: at(PX, PH / 2, 0), c: C.wood },
                    { g: new THREE.CylinderGeometry(0.022, 0.022, BX - PX + 0.04, 6), m: trs((PX + BX) / 2, BY + 0.02, 0, 0, 0, Math.PI / 2), c: C.wood },
                    { g: new THREE.SphereGeometry(0.03, 6, 4), m: at(PX, PH, 0), c: C.woodDark }
                ],
                swing: [
                    { g: new THREE.CylinderGeometry(0.007, 0.007, BY - (CY + RY + 0.04), 4), m: at(BX, (BY + CY + RY + 0.04) / 2, 0), c: C.cord },
                    { g: new THREE.CylinderGeometry(0.075, 0.095, 0.045, 10), m: at(BX, CY + RY + 0.012, 0), c: C.gold },
                    { g: new THREE.SphereGeometry(1, 12, 8), m: trs(BX, CY, 0, 0, 0, 0, RX, RY, RX), face: ribs },
                    { g: new THREE.CylinderGeometry(0.095, 0.075, 0.045, 10), m: at(BX, CY - RY - 0.012, 0), c: C.gold },
                    { g: new THREE.ConeGeometry(0.05, 0.13, 8), m: trs(BX, CY - RY - 0.1, 0, Math.PI), c: C.tassel }
                ]
            };
        }
        case 'balloon': {
            const CY = 0.8, RX = 0.27, RY = 0.29;
            return {
                body: [
                    { g: new THREE.CylinderGeometry(0.034, 0.028, 0.17, 6), m: at(0, 0.085, 0), c: C.stake },
                    { g: new THREE.SphereGeometry(0.03, 6, 4), m: at(0, 0.17, 0), c: C.knot }
                ],
                // 繩子：底在 0、高 1，pose 的時候照氣球飄多高伸長
                string: [{ g: new THREE.CylinderGeometry(0.006, 0.006, 1, 4, 1, true).translate(0, 0.5, 0), c: C.string }],
                swing: [
                    { g: new THREE.SphereGeometry(1, 14, 10), m: trs(0, CY, 0, 0, 0, 0, RX, RY, RX), c: C.balloon },
                    { g: new THREE.ConeGeometry(0.035, 0.05, 6), m: at(0, CY - RY - 0.012, 0), c: C.knot },
                    { g: new THREE.SphereGeometry(0.05, 7, 4), m: trs(-0.1, CY + 0.12, 0.215, 0.5, 0.4, 0, 1, 1.4, 0.45), c: C.shine }
                ]
            };
        }
        case 'piano': {
            // 直立鋼琴：後面一個高箱子、前面伸出來的鍵盤（白鍵一顆一顆、黑鍵二三相間）、上蓋、譜架和譜、兩隻前腳、踏板
            const box = (w, h, d, x, y, z, c) => ({ g: new THREE.BoxGeometry(w, h, d), m: at(x, y, z), c });
            const KY = 0.37, N = 10, KW = 0.62 / N, out = [
                box(0.74, 0.7, 0.2, 0, 0.35, -0.12, C.pianoWood),                 // 箱子
                box(0.8, 0.04, 0.24, 0, 0.72, -0.11, C.pianoTop),                 // 上蓋
                box(0.6, 0.24, 0.012, 0, 0.17, -0.018, C.pianoDark),              // 下面那一塊面板
                box(0.74, 0.07, 0.24, 0, KY - 0.045, 0.1, C.pianoWood),           // 鍵盤底下那一塊
                box(0.055, 0.1, 0.24, -0.3425, KY + 0.02, 0.1, C.pianoDark),      // 鍵盤兩邊
                box(0.055, 0.1, 0.24, 0.3425, KY + 0.02, 0.1, C.pianoDark),
                box(0.055, 0.29, 0.055, -0.33, 0.145, 0.18, C.pianoDark),         // 兩隻前腳
                box(0.055, 0.29, 0.055, 0.33, 0.145, 0.18, C.pianoDark),
                box(0.05, 0.015, 0.08, -0.05, 0.05, 0.02, C.pedal),               // 踏板
                box(0.05, 0.015, 0.08, 0.05, 0.05, 0.02, C.pedal),
                { g: new THREE.BoxGeometry(0.34, 0.2, 0.012), m: trs(0, 0.56, 0.015, -0.16), c: C.paper },        // 譜
                { g: new THREE.BoxGeometry(0.4, 0.02, 0.05), m: at(0, 0.455, 0.02), c: C.pianoDark }              // 放譜的那一條
            ];
            for (let i = 0; i < 3; i++) out.push({ g: new THREE.BoxGeometry(0.28, 0.012, 0.014), m: trs(0, 0.505 + i * 0.05, 0.026 - i * 0.008, -0.16), c: C.ink });      // 譜上的線
            for (let i = 0; i < N; i++) {
                const x = -0.31 + KW * (i + 0.5);
                out.push(box(KW - 0.01, 0.035, 0.18, x, KY + 0.0075, 0.118, C.keyWhite));
                if (i < N - 1 && [0, 1, 3, 4, 5].indexOf(i % 7) >= 0) out.push(box(0.034, 0.03, 0.1, x + KW / 2, KY + 0.037, 0.078, C.keyBlack));
            }
            return { body: out };
        }
        case 'clarinet': {
            // 單簧管立在三腳架上（喇叭口在下、吹嘴在上）、右邊一個矮矮的小譜架。管子畫得比真的粗，營地的鏡頭下才看得出來
            const X = -0.17, S = 0.24, SY = 0.43, out = [];
            const tube = (r1, r0, y0, y1, c, x, seg) => ({ g: new THREE.CylinderGeometry(r1, r0, y1 - y0, seg || 8), m: at(x === undefined ? X : x, (y0 + y1) / 2, 0), c });
            /** 三隻腳：從柱子 y 高的地方斜到地上，散開 r。 */
            const legs = (x, y, r, c) => {
                for (let i = 0; i < 3; i++) {
                    const a = Math.PI / 2 + i * Math.PI * 2 / 3, len = Math.hypot(r, y - 0.012);
                    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.cos(a) * r, y - 0.012, -Math.sin(a) * r).normalize());
                    out.push({ g: new THREE.CylinderGeometry(0.014, 0.014, len, 5), m: M().compose(new THREE.Vector3(x + Math.cos(a) * r / 2, y / 2 + 0.006, Math.sin(a) * r / 2), q, new THREE.Vector3(1, 1, 1)), c });
                }
            };
            legs(X, 0.17, 0.2, C.iron);
            out.push(
                tube(0.022, 0.022, 0.1, 0.24, C.iron),                    // 架子插進喇叭口的那一根
                tube(0.06, 0.125, 0.16, 0.31, C.clar, X, 14),            // 喇叭口
                tube(0.128, 0.128, 0.152, 0.172, C.silver, X, 14),        // 喇叭口的銀邊
                tube(0.058, 0.058, 0.31, 0.86, C.clar),                     // 管身（下節、上節、小節）
                tube(0.068, 0.068, 0.305, 0.33, C.silver), tube(0.068, 0.068, 0.55, 0.575, C.silver), tube(0.068, 0.068, 0.79, 0.81, C.silver),
                tube(0.056, 0.064, 0.86, 0.885, C.silver),
                tube(0.02, 0.048, 0.885, 1.03, C.clarDark)               // 吹嘴
            );
            for (const y of [0.38, 0.44, 0.5, 0.62, 0.68, 0.74]) out.push({ g: new THREE.CylinderGeometry(0.028, 0.028, 0.02, 8), m: trs(X, y, 0.06, Math.PI / 2), c: C.silver });       // 六個孔的銀環
            out.push({ g: new THREE.BoxGeometry(0.014, 0.2, 0.014), m: trs(X + 0.064, 0.45, 0.02), c: C.silver }, { g: new THREE.BoxGeometry(0.014, 0.14, 0.014), m: trs(X - 0.064, 0.68, 0.02), c: C.silver });      // 旁邊的長鍵
            // 譜架
            legs(S, 0.17, 0.15, C.iron);
            out.push(tube(0.016, 0.016, 0.14, SY - 0.06, C.iron, S, 6));
            const T = -0.45, desk = (w, h, d, y, z, c) => out.push({ g: new THREE.BoxGeometry(w, h, d).translate(0, y, z), m: trs(S, SY, 0, T), c });
            desk(0.31, 0.27, 0.016, 0, 0, C.iron);
            desk(0.31, 0.022, 0.05, -0.135, 0.025, C.iron);               // 擋譜的那一條
            desk(0.26, 0.21, 0.01, 0.008, 0.013, C.paper);
            for (let i = 0; i < 3; i++) desk(0.2, 0.012, 0.006, 0.065 - i * 0.055, 0.02, C.ink);
            return { body: out };
        }
    }
    return null;
}

/** 幾個形狀合併成一個有 position／normal／color 的 BufferGeometry（跟 hero3d 的 merge 同一種寫法，精簡版）。 */
function merge(THREE, pieces) {
    const COL = new THREE.Color(), V = new THREE.Vector3(), N = new THREE.Vector3(), M3 = new THREE.Matrix3(), IDENT = new THREE.Matrix4();
    let total = 0, indexTotal = 0;
    const list = pieces.map(p => {
        let g = p.g;
        if (p.face) { const flat = g.toNonIndexed(); g.dispose(); g = flat; }
        const count = g.attributes.position.count, idx = g.index ? g.index.array : null;
        total += count;
        indexTotal += idx ? idx.length : count;
        return { p, g, count, idx };
    });
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    const index = total > 65535 ? new Uint32Array(indexTotal) : new Uint16Array(indexTotal);
    let vo = 0, io = 0;
    const put = (i, hex) => { COL.setHex(hex); col[i * 3] = COL.r; col[i * 3 + 1] = COL.g; col[i * 3 + 2] = COL.b; };
    for (const { p, g, count, idx } of list) {
        const m = p.m || IDENT;
        M3.getNormalMatrix(m);
        const pa = g.attributes.position, na = g.attributes.normal;
        for (let i = 0; i < count; i++) {
            V.fromBufferAttribute(pa, i).applyMatrix4(m);
            N.fromBufferAttribute(na, i).applyMatrix3(M3).normalize();
            const j = (vo + i) * 3;
            pos[j] = V.x; pos[j + 1] = V.y; pos[j + 2] = V.z;
            nor[j] = N.x; nor[j + 1] = N.y; nor[j + 2] = N.z;
        }
        if (p.face) {
            for (let f = 0; f < count / 3; f++) {
                const a = (vo + f * 3) * 3;
                const hex = p.face((pos[a] + pos[a + 3] + pos[a + 6]) / 3, (pos[a + 1] + pos[a + 4] + pos[a + 7]) / 3, (pos[a + 2] + pos[a + 5] + pos[a + 8]) / 3);
                for (let k = 0; k < 3; k++) put(vo + f * 3 + k, hex);
            }
        } else {
            for (let i = 0; i < count; i++) put(vo + i, p.c);
        }
        if (idx) for (let k = 0; k < idx.length; k++) index[io + k] = vo + idx[k];
        else for (let k = 0; k < count; k++) index[io + k] = vo + k;
        io += idx ? idx.length : count;
        vo += count;
        g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setIndex(new THREE.BufferAttribute(index, 1));
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
}

/** 那一種模型每一部分合併好的形狀：{ 部分名: BufferGeometry }。 */
function buildGeometries(THREE, kind) {
    const pieces = piecesOf(THREE, kind);
    if (!pieces) return null;
    const out = {};
    for (const name of MODEL_SPECS[kind].parts) out[name] = merge(THREE, pieces[name]);
    return out;
}
const triOf = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** 那一種模型靜止時真的畫出來的範圍 { min:[x,y,z], max:[x,y,z] }（各部分的外框聯集；繩子照靜止的長度、燈籠和氣球在休息位置）。
 *  點擊的框（boxPoints）用它，不是手寫的 w／h／d——手寫的會漏掉伸出去的東西（紙箱打開的蓋子、燈籠的木架底座）。 */
export function modelBounds(kit, kind) {
    const geos = buildGeometries(kit.THREE, kind);
    if (!geos) return null;
    const out = boundsOf(geos, kind);
    for (const k of Object.keys(geos)) geos[k].dispose();
    return out;
}
function boundsOf(geos, kind) {
    const spec = MODEL_SPECS[kind], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const name of Object.keys(geos)) {
        const b = geos[name].boundingBox, str = name === 'string' ? spec.string : null;
        const y0 = str ? str.from[1] + b.min.y * (str.to[1] - str.from[1]) : b.min.y;
        const y1 = str ? str.from[1] + b.max.y * (str.to[1] - str.from[1]) : b.max.y;
        lo[0] = Math.min(lo[0], b.min.x); hi[0] = Math.max(hi[0], b.max.x);
        lo[1] = Math.min(lo[1], y0); hi[1] = Math.max(hi[1], y1);
        lo[2] = Math.min(lo[2], b.min.z); hi[2] = Math.max(hi[2], b.max.z);
    }
    return { min: lo, max: hi };
}

/** 那一種模型一共幾個三角形（建一次、數完丟掉；測試和量測用）。 */
export function modelTriangles(kit, kind) {
    const geos = buildGeometries(kit.THREE, kind);
    if (!geos) return null;
    let n = 0;
    for (const k of Object.keys(geos)) { n += triOf(geos[k]); geos[k].dispose(); }
    return n;
}

export function createModels3d(kit) {
    const { THREE } = kit;
    const group = new THREE.Group();
    group.name = 'models3d';
    const geoCache = {};                // kind → { 部分名: geometry }（同一種大家共用）
    const boundsCache = {};             // kind → { min, max }：靜止時真的畫出來的範圍（點擊的框用）
    // 一般的部分共用一個材質（頂點色）。transparent＋opacity 1：平常照距離排、照樣比深度（看起來跟不透明一樣），
    // 浮著的時候才能排在其他半透明的東西後面、清掉深度畫在最上面（見 onTop）
    const shared = kit.lambert(0xffffff, { vertexColors: true, transparent: true, opacity: 1 });
    const byId = new Map();
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
    const HM = new THREE.Matrix4(), V = new THREE.Vector3();
    let cleared = -1;                   // 這一次 render（renderer.info.render.frame）清過深度了沒

    /** 浮著的那一件：每一次 render 第一個畫到的那一片先把深度清掉（只清一次），所以前面畫過的帳篷、樹、隊員都擋不住它。
     *  three r162 的 clearDepth() 不會先打開深度寫入，而這之前最後畫的東西（透明的小東西、光暈）都是 depthWrite:false，
     *  呼叫那一刻 DEPTH_WRITEMASK 是 false，清除會被 GL 吃掉、等於沒做——所以先用 state 打開（state 會記著，之後每個材質自己照 depthWrite 設回去）。
     *  浮著的幾件共用清完之後的深度：模型自己內部、浮著的兩件之間的前後關係照常比深度。 */
    function onTop(renderer) {
        const f = renderer.info.render.frame;
        if (f === cleared) return;
        cleared = f;
        renderer.state.buffers.depth.setMask(true);
        renderer.clearDepth();
    }
    /** p 那個姿勢（不頂在頭上）的根矩陣寫進 out：位置、繞底邊轉 rz、縮放；會上下飄的（氣球）位置扣掉往上飄的那一段（只給氣球）。 */
    function homeOf(inst, p, out) {
        const k = p.size / MODEL_BASE, sx = k * p.sx, sy = k * p.sy;
        E.set(0, 0, p.rz);
        return out.compose(P.set(p.x, p.y - (inst.spec.bob ? p.oy : 0), p.z), Q.setFromEuler(E), S.set(sx, sy, sx));
    }
    function geosOf(kind) {
        if (!geoCache[kind]) { geoCache[kind] = buildGeometries(THREE, kind); boundsCache[kind] = boundsOf(geoCache[kind], kind); }
        return geoCache[kind];
    }

    const models = {
        group,
        add(id, kind) {
            if (!MODEL_SPECS[kind]) return false;
            if (byId.has(id)) models.remove(id);
            const spec = MODEL_SPECS[kind], geos = geosOf(kind);
            const root = new THREE.Group(), pivot = new THREE.Group(), holder = new THREE.Group();
            root.name = 'model_' + kind;
            root.add(pivot); pivot.add(holder);
            const inst = { id, kind, spec, bounds: boundsCache[kind], root, pivot, holder, meshes: [], parts: {}, lampMat: null, top: false, light: null, home: new THREE.Matrix4() };
            for (const name of spec.parts) {
                let mat = shared;
                if (spec.lamp === name) { mat = kit.lambert(0xffffff, { vertexColors: true, transparent: true, opacity: 1 }); inst.lampMat = mat; }
                const mesh = new THREE.Mesh(geos[name], mat);
                mesh.frustumCulled = false;
                mesh.name = 'model_' + kind + '_' + name;
                mesh.onBeforeRender = (renderer) => { if (inst.top) onTop(renderer); };
                inst.meshes.push(mesh);
                let parent = holder;
                if (name === 'swing' && spec.pivot) {         // 會晃的：繞吊點轉（支點那一層放在吊點、mesh 往回移）
                    const sw = new THREE.Group();
                    sw.position.set(spec.pivot[0], spec.pivot[1], spec.pivot[2]);
                    mesh.position.set(-spec.pivot[0], -spec.pivot[1], -spec.pivot[2]);
                    holder.add(sw); parent = sw;
                    inst.parts.swingNode = sw;
                } else if (name === 'swing') {
                    const sw = new THREE.Group();
                    holder.add(sw); parent = sw;
                    inst.parts.swingNode = sw;
                }
                parent.add(mesh);
                inst.parts[name] = mesh;
            }
            if (inst.parts.string) inst.parts.string.position.set(spec.string.from[0], spec.string.from[1], spec.string.from[2]);
            root.visible = false;
            group.add(root);
            byId.set(id, inst);
            return true;
        },
        remove(id) {
            const inst = byId.get(id);
            if (!inst) return;
            byId.delete(id);
            inst.root.removeFromParent();
            if (inst.lampMat) inst.lampMat.dispose();
        },
        has(id) { return byId.has(id); },
        /** 營地小屋 S3：收起來（true）／放出來（false）一件（小屋合上時室內的擺設）。收著的不畫、boxPoints 回 null；下一次 pose 照常擺。 */
        setHidden(id, on) {
            const inst = byId.get(id);
            if (!inst) return;
            inst.hidden = !!on;
            if (inst.hidden) inst.root.visible = false;
        },
        get ids() { return Array.from(byId.keys()); },
        kindOf(id) { const inst = byId.get(id); return inst ? inst.kind : null; },
        groupOf(id) { const inst = byId.get(id); return inst ? inst.root : null; },
        /** 擺姿勢：p 是 items3d.poseOf 交出來的（位置、繞底邊轉的 rz、繞 pf 高度轉的 rc、縮放、idle 往上飄的 oy、燈、浮著）。 */
        pose(id, p, over) {
            const inst = byId.get(id);
            if (!inst || !p) return;
            const spec = inst.spec, k = p.size / MODEL_BASE;
            const sx = k * p.sx, sy = k * p.sy;
            inst.root.visible = p.visible && !inst.hidden && sx > 1e-6 && sy > 1e-6;       // hidden＝營地小屋 S3 收在合上的小屋裡
            if (!inst.root.visible) return;
            // 會上下飄的（氣球）：往上飄的那一段只給氣球（繩子伸長），木樁留在地上
            const oy = spec.bob ? p.oy : 0;
            const y = p.y - oy;
            homeOf(inst, p, inst.home);
            if (over) {
                inst.root.position.set(over.x, over.y - oy * over.s, over.z);
                inst.root.scale.set(sx * over.s, sy * over.s, sx * over.s);
            } else {
                inst.root.position.set(p.x, y, p.z);
                inst.root.scale.set(sx, sy, sx);
            }
            inst.root.rotation.set(0, 0, p.rz);
            // rc（繞某一高度轉）：有吊點的轉吊點那一層（燈籠整個繞橫桿尖晃），沒有的照看板的算法繞 pf 那一高度轉
            const sw = inst.parts.swingNode;
            if (sw && spec.pivot) {
                sw.rotation.z = p.rc;
                inst.pivot.position.y = 0; inst.pivot.rotation.z = 0; inst.holder.position.y = 0;
            } else {
                const h = p.pf * MODEL_BASE;
                inst.pivot.position.y = h; inst.pivot.rotation.z = p.rc; inst.holder.position.y = -h;
            }
            if (sw && spec.bob) sw.position.y = sy > 1e-6 ? oy / sy : 0;
            if (inst.parts.string) {
                const st = spec.string, top = st.to[1] + (sw && spec.bob ? sw.position.y : 0);
                inst.parts.string.scale.y = Math.max(0.01, top - st.from[1]);
            }
            // 燈：亮著（true）紙燈自己發一點暖光；暗著（false）跟看板一樣乘 LIGHT_DIM；沒當過燈（null）原本的顏色
            if (inst.lampMat && inst.light !== p.light) {
                inst.light = p.light;
                const dim = p.light === false;
                inst.lampMat.color.setRGB(dim ? LIGHT_DIM[0] : 1, dim ? LIGHT_DIM[1] : 1, dim ? LIGHT_DIM[2] : 1);
                inst.lampMat.emissive.setHex(p.light === true ? LAMP_GLOW : 0x000000);
            }
            const top = !!p.top;
            if (inst.top !== top) {
                inst.top = top;
                for (const m of inst.meshes) m.renderOrder = top ? TOP_ORDER : 0;
            }
        },
        /** 沒頂在頭上時（手指那一格）的外框 8 個角（平的世界座標；不含 rc 的晃）。外框是靜止時真的畫出來的範圍（modelBounds），不是 MODEL_SPECS 的 w／h／d。p＝items3d.poseOf(id)（給了就照它算，不用等下一幀的 pose）。
         *  沒有這一件、還在等著落下的回 null。 */
        boxPoints(id, p) {
            const inst = byId.get(id);
            if (!inst || inst.hidden) return null;
            if (p) { if (!p.visible || !(p.sx > 1e-6) || !(p.sy > 1e-6)) return null; homeOf(inst, p, HM); }
            else if (!inst.root.visible) return null;
            const m = p ? HM : inst.home, bd = inst.bounds, pts = [];
            for (const x of [bd.min[0], bd.max[0]]) for (const y of [bd.min[1], bd.max[1]]) for (const z of [bd.min[2], bd.max[2]]) {
                V.set(x, y, z).applyMatrix4(m);
                pts.push([V.x, V.y, V.z]);
            }
            return pts;
        },
        /** 世界裡的大小（格）：照 0.9 建的外框乘上縮放。 */
        sizeOf(id, size) {
            const inst = byId.get(id);
            if (!inst) return null;
            const k = (size || MODEL_BASE) / MODEL_BASE, sp = inst.spec;
            return { w: sp.w * k, h: sp.h * k, d: sp.d * k };
        },
        get info() {
            let calls = 0, triangles = 0;
            byId.forEach(inst => {
                if (!inst.root.visible) return;
                for (const m of inst.meshes) { calls++; triangles += triOf(m.geometry); }
            });
            const per = {};
            byId.forEach(inst => { let n = 0; for (const m of inst.meshes) n += triOf(m.geometry); per[inst.id] = { kind: inst.kind, meshes: inst.meshes.length, triangles: n, top: inst.top, light: inst.light }; });
            return { count: byId.size, calls, triangles, per };
        },
        dispose() {
            byId.forEach(inst => { if (inst.lampMat) inst.lampMat.dispose(); });
            byId.clear();
            group.removeFromParent();
            for (const kind of Object.keys(geoCache)) { const g = geoCache[kind]; if (g) for (const k of Object.keys(g)) g[k].dispose(); }
            shared.dispose();
        }
    };
    return models;
}
