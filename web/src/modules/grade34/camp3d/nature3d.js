// 營地 3D：可以點的動植物（規格 docs/specs/2026-12-30-營地天空森林與動植物.md 2.4，N3：固定的八種）。
// 只管畫、動、點擊用的方塊；字在 naturedata.js、誰在哪一格在 naturerules.js、點了之後走過去和冒泡泡在 screens/campscreen3d.js。
//
// 畫法：植物合成 1 個頂點色 mesh、動物合成另 1 個、影子 1 個 InstancedMesh ＝ 一共 3 個 draw call，不管幾種。
//   每一種是一棵「零件樹」（Object3D，沒加進場景；零件的 geo＋hex），要動的時候轉零件、再把那一種的頂點算一次寫回合好的 mesh（bake）。
//   沒在動的那幾種不算。植物平常也是靜止的，輪到它擺葉子、或被點到才算。
// 這支檔載入時不碰 DOM、不碰 WebGL，Node 可以直接建（logic-test 數三角形、量位置用）。
//
// createNature3d(kit, { list }) → nature        kit＝{ THREE, lambert, basic }；list 預設 naturerules 的 FIXED_NATURE（不認得怎麼畫的 id 丟錯）
//   nature.group                                放進 scene 的 Group
//   nature.ids                                  有哪幾種
//   nature.update(dt, move)                     每幀叫；move === false（家長設定「會動的背景」關掉）＝平常的小動作停住，被點的那一下照樣動
//   nature.act(id) → bool                       做一次被點的小動作（正在做就從頭來）
//   nature.boxes(id) → [{ x, y, z, w, h, d }]   點得到的方塊（世界座標、還沒彎；中心和長寬高）
//   nature.picks(id) → Group                    同一批方塊的 mesh，沒加進場景、只給點擊的射線用
//   nature.talls → [{ id, x, z, cy, r, rv, tw, k }]   跟樹一樣高、會擋住隊員的那幾種（筆筒樹、台灣欒樹）大約的樣子：樹冠當成橢圓（中心高 cy、橫的半徑 r、直的半徑 rv）、
//                                               樹幹半寬 tw。world3d 拿去量擋住隊員多少，跟 props3d 的高樹同一套
//   nature.fade(id, a)                          那一種變半透明（a < 1：從合好的那一批裡拿出來、換成單獨一個半透明的 mesh，多 1 個 draw call；頂點共用，照樣會擺）；a >= 1 放回去
//   nature.vertices(id) → { array, start, count }   那一種現在的頂點（檢查用，不要改）
//   nature.info → { calls, triangles, vertices, animalVertices, per: { id: { triangles, vertices } }, baked（累計算過幾次）, acting: [id…], clock }
//   nature.dispose()
import { FIXED_NATURE } from '../naturerules.js';

const TAU = Math.PI * 2;
const ACT_TIME = { 'nat-snail': 1.7, 'nat-spider': 1.5, 'nat-dragonfly': 1.3 }, PLANT_ACT = 1.0;
const SWAY_EVERY = 11, SWAY_TIME = 3.2;        // 植物輪流擺葉子：每一種每 11 秒擺一次、一次 3.2 秒
const BUSH_TOP = 0.6;                          // props3d 的灌木（那兩顆球）大約多高：小動物停在上面

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = v => { v = clamp01(v); return v * v * (3 - 2 * v); };
/** 0 → 1 → 0，中間停著（a＝上去要多久的比例）。 */
const plateau = (p, a) => smooth(p / a) * smooth((1 - p) / a);

/** 畫零件要用的幾種形狀。 */
function shapes(T) {
    const part = (parent, geo, hex, x, y, z) => { const o = new T.Object3D(); o.geo = geo; o.hex = hex; o.position.set(x || 0, y || 0, z || 0); parent.add(o); return o; };
    const node = (parent, x, y, z) => { const o = new T.Object3D(); o.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(o); return o; };
    /** 一堆三角形（每個角自己的頂點，平的面）：[[x,y,z] × 3…]。 */
    function flat(tris) {
        const g = new T.BufferGeometry(), pos = [];
        for (const t of tris) for (const p of t) pos.push(p[0], p[1], p[2]);
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        return g;
    }
    const UP = new T.Vector3(0, 1, 0), DIR = new T.Vector3();
    /** 從 a 到 b 的一根桿子（沒有蓋子）。 */
    function rod(parent, a, b, r0, r1, hex, sides) {
        DIR.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const o = part(parent, new T.CylinderGeometry(r1, r0, DIR.length(), sides || 5, 1, true), hex, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        o.quaternion.setFromUnitVectors(UP, DIR.normalize());
        return o;
    }
    const ball = (parent, rx, ry, rz, hex, x, y, z, u, v) => { const o = part(parent, new T.SphereGeometry(1, u || 8, v || 5), hex, x, y, z); o.scale.set(rx, ry, rz); return o; };
    /** 一片羽狀的葉子（蕨、筆筒樹）：沿 +x 長出去、先往上再垂下來，兩邊一對一對的小葉。e0、e1＝頭尾的仰角。 */
    function frond(len, pairs, wide, e0, e1) {
        const pts = [[0, 0]], tris = [], ds = len / pairs, w = 0.02 * len + 0.006;
        for (let i = 1; i <= pairs; i++) { const e = e0 + (e1 - e0) * (i - 0.5) / pairs, p = pts[i - 1]; pts.push([p[0] + Math.cos(e) * ds, p[1] + Math.sin(e) * ds]); }
        for (let i = 0; i < pairs; i++) {
            const a = pts[i], b = pts[i + 1], s = (i + 0.6) / pairs, half = wide * Math.sin(Math.PI * Math.pow(s, 0.62)) + 0.03 * len;
            const t = [a[0] + (b[0] - a[0]) * 1.5, a[1] + (b[1] - a[1]) * 1.5 - half * 0.3];
            for (const k of [1, -1]) tris.push([[a[0], a[1], 0], [a[0] + (b[0] - a[0]) * 0.86, a[1] + (b[1] - a[1]) * 0.86, 0], [t[0], t[1], half * k]]);
            if (i < pairs - 1) tris.push([[a[0], a[1] + 0.012, w], [a[0], a[1] + 0.012, -w], [b[0], b[1] + 0.012, 0]]);       // 中間的梗
        }
        return flat(tris);
    }
    /** 捲起來的嫩芽（像問號）。 */
    const curl = (parent, h, r, hex) => {
        const g = node(parent);
        rod(g, [0, 0, 0], [0, h, 0], 0.03, 0.024, hex, 4);
        part(g, new T.TorusGeometry(r, 0.024, 3, 7, Math.PI * 1.55), hex, r, h, 0).rotation.z = Math.PI * 1.45;
        return g;
    };
    return { part, node, flat, rod, ball, frond, curl };
}

// ---------------- 八種各自怎麼畫 ----------------
// 每一支：build(S, T, root) → { move(p, act)?, idle(t)?, boxes, home? }。root 的原點是那一格的正中間、地面。
//   sway：[{ o, amp, axis }]＝擺葉子時輕輕轉的零件（植物）。veil：樹冠大約的樣子（只有高的那兩種，見 nature.talls）；改了形狀要一起改（logic-test 會對頂點）。
const DRAW = {
    'nat-aroid'(S, T, root) {
        const out = [[0.0, 0.17], [-0.17, 0.3], [0.06, 0.41], [0.34, 0.33], [0.62, 0.17]];        // 心形葉子一半的外緣（從缺口旁邊繞到前面）
        const tris = [];
        const edge = k => out.map(p => [p[0] - 0.12, 0.05, p[1] * k]);
        for (const k of [1, -1]) {
            const e = edge(k), m0 = [0, 0, 0], m1 = [0.34, 0.015, 0], m2 = [0.62, -0.03, 0], tip = [0.92, -0.16, 0];
            tris.push([m0, e[0], e[1]], [m0, e[1], e[2]], [m0, e[2], m1], [m1, e[2], e[3]], [m1, e[3], m2], [m2, e[3], [e[4][0], 0, e[4][2]]], [m2, [e[4][0], 0, e[4][2]], tip]);
        }
        // 只畫中間一條葉脈：旁邊的細脈貼在折起來的葉面上會一閃一閃
        const blade = S.flat(tris), sway = [], vein = S.flat([[[0, 0.03, 0.026], [0, 0.03, -0.026], [0.36, 0.04, 0.022]], [[0, 0.03, -0.026], [0.36, 0.04, -0.022], [0.36, 0.04, 0.022]],
            [[0.36, 0.04, 0.022], [0.36, 0.04, -0.022], [0.64, 0, 0.012]], [[0.36, 0.04, -0.022], [0.64, 0, -0.012], [0.64, 0, 0.012]], [[0.64, 0, 0.012], [0.64, 0, -0.012], [0.9, -0.125, 0]]]);
        // [朝哪（0＝右、往前是負的 z 方向取反）, 梗伸多遠, 多高, 葉子多大, 往下垂幾度, 顏色]
        [[-0.55, 0.2, 0.62, 0.66, 0.5, 0x3f9e58], [-2.5, 0.22, 0.7, 0.68, 0.45, 0x48a95f], [-1.5, 0.2, 0.44, 0.6, 0.62, 0x57b86a], [0.5, 0.2, 0.88, 0.62, 0.3, 0x378f50], [2.5, 0.18, 0.95, 0.6, 0.25, 0x3f9e58]].forEach(([a, far, h, size, dip, hex]) => {
            const x = Math.cos(a) * far, z = -Math.sin(a) * far, leaf = S.node(root, x, h, z), tilt = S.node(leaf);
            S.rod(root, [x * 0.2, 0, z * 0.2], [x, h, z], 0.045, 0.026, 0x7cc47a, 5);
            leaf.rotation.y = a; tilt.rotation.z = -dip;
            S.part(tilt, blade, hex).scale.setScalar(size); S.part(tilt, vein, 0xa9dc9a).scale.setScalar(size);
            sway.push({ o: leaf, amp: 0.13, axis: 'z' });
        });
        return { sway, boxes: [[0, 0.52, 0.05, 1.15, 1.04, 0.95]], shade: [0.6, 0.4] };
    },
    'nat-fungi'(S, T, root) {
        const bark = 0x8a6242, log = S.node(root, 0.02, 0.23, 0.02);
        log.rotation.y = 0.16;
        S.part(log, new T.CylinderGeometry(0.22, 0.25, 1.04, 10, 1, true), bark).rotation.z = Math.PI / 2;
        for (const k of [1, -1]) {
            const r = k > 0 ? 0.25 : 0.22, end = S.part(log, new T.CircleGeometry(r, 10), 0xe0bd8b, 0.52 * -k, 0, 0); end.rotation.y = -k * Math.PI / 2;
            const ring = S.part(log, new T.RingGeometry(r * 0.42, r * 0.56, 8, 1), 0xb98a5a, 0.525 * -k, 0, 0); ring.rotation.y = -k * Math.PI / 2;
        }
        S.rod(log, [0.28, 0.12, -0.05], [0.42, 0.42, -0.12], 0.06, 0.045, bark, 5);
        S.ball(log, 0.2, 0.05, 0.15, 0x6cbf63, -0.36, 0.2, 0.0, 7, 3);
        const cap = new T.SphereGeometry(1, 8, 3, 0, TAU, 0, Math.PI / 2), sway = [];
        const shroom = (x, y, z, r, lean, hex) => {
            const m = S.node(log, x, y, z); m.rotation.z = lean;
            S.rod(m, [0, -0.03, 0], [0, r * 1.05, 0], r * 0.42, r * 0.36, 0xfbf1dc, 5);
            S.part(m, cap, hex, 0, r * 0.85, 0).scale.set(r, r * 0.78, r);
            sway.push({ o: m, amp: 0.2, axis: 'z' });
        };
        shroom(-0.14, 0.2, 0.06, 0.17, 0.08, 0xb5713f); shroom(0.13, 0.2, 0.05, 0.14, -0.14, 0xc88350); shroom(-0.36, 0.17, 0.13, 0.1, 0.3, 0xc88350);
        shroom(0.33, 0.14, 0.16, 0.11, -0.25, 0xb5713f); shroom(0.0, 0.1, 0.22, 0.095, 0.05, 0xd59462);
        return { sway, boxes: [[0, 0.33, 0.05, 1.12, 0.66, 0.62]], shade: [0.62, 0.32] };
    },
    'nat-fern'(S, T, root) {
        const sway = [], big = S.frond(0.8, 7, 0.17, 1.15, -0.75), small = S.frond(0.6, 7, 0.14, 1.35, -0.2);
        for (let i = 0; i < 8; i++) {
            const f = S.node(root, 0, 0.03, 0); f.rotation.y = i * TAU / 8 + 0.2;
            S.part(f, big, [0x3da064, 0x55b46c, 0x48ab68][i % 3]);
            sway.push({ o: f, amp: 0.1, axis: 'z' });
        }
        for (let i = 0; i < 3; i++) { const f = S.node(root, 0, 0.05, 0); f.rotation.y = i * TAU / 3 + 0.5; S.part(f, small, 0x7acb7c); sway.push({ o: f, amp: 0.13, axis: 'z' }); }
        const c = S.curl(root, 0.52, 0.075, 0x9ad67f); c.position.set(0.05, 0, 0.12); c.rotation.z = -0.1;
        return { sway, boxes: [[0, 0.36, 0, 1.2, 0.72, 1.0]], shade: [0.62, 0.42] };
    },
    'nat-treefern'(S, T, root) {
        const H = 1.95, x0 = -0.1, sway = [];
        S.rod(root, [x0 - 0.03, 0, 0], [x0, H, 0], 0.15, 0.085, 0x7a5a42, 7);
        // 樹幹上一圈一圈的橢圓葉痕（這種樹認得出來的地方）
        const scar = new T.CircleGeometry(1, 5);
        for (let i = 0; i < 8; i++) { const h = 0.24 + i * 0.2, a = i % 2 ? 0.55 : -0.45, r = 0.148 - 0.03 * h; const o = S.part(root, scar, 0xd9b98e, x0 - 0.03 + 0.03 * h / H + Math.sin(a) * r, h, Math.cos(a) * r); o.rotation.y = a; o.scale.set(0.042, 0.064, 1); }
        const big = S.frond(1.0, 8, 0.2, 0.75, -0.85);
        for (let i = 0; i < 8; i++) {
            const f = S.node(root, x0, H - 0.03, 0); f.rotation.y = i * TAU / 8 + 0.39;
            S.part(f, big, i % 2 ? 0x3f9f5c : 0x59b569);
            sway.push({ o: f, amp: 0.09, axis: 'z' });
        }
        const c = S.curl(root, 0.26, 0.07, 0xb9884f); c.position.set(x0, H - 0.04, 0.04); c.rotation.z = -0.12;
        return { sway, boxes: [[x0, 0.95, 0, 0.42, 1.9, 0.42], [x0, 1.98, 0, 1.5, 0.62, 1.3]], shade: [0.6, 0.4], veil: { x: x0, cy: 1.95, r: 0.9, rv: 0.2, tw: 0.14 } };
    },
    'nat-goldenrain'(S, T, root) {
        const x0 = 0.1, sway = [];
        S.rod(root, [x0, 0, 0], [x0, 1.15, 0], 0.15, 0.09, 0x9a6b43, 6);
        const top = S.node(root, x0, 1.05, 0);
        S.ball(top, 0.62, 0.52, 0.56, 0x58b25c, 0, 0.42, 0, 8, 5);
        S.ball(top, 0.4, 0.33, 0.4, 0x6cc06a, -0.36, 0.16, 0.14, 7, 4);
        sway.push({ o: top, amp: 0.06, axis: 'z' });
        // 樹冠上面一叢一叢的黃花（尖的）和淡紅的果實（圓的）
        const spike = new T.ConeGeometry(0.1, 0.3, 4, 1, true), fruit = new T.OctahedronGeometry(0.1, 0);
        [[0, 0.98, 0.08], [-0.26, 0.86, 0.12], [0.26, 0.88, 0.1], [-0.5, 0.52, 0.3], [0.48, 0.66, 0.22], [0.08, 0.8, 0.34], [-0.2, 0.62, 0.46], [0.34, 0.5, 0.46], [-0.12, 0.9, -0.2]].forEach(([x, y, z], i) => { const o = S.part(top, spike, i % 2 ? 0xffd34d : 0xffc02e, x, y, z); o.rotation.set(z * 0.8, i, -x * 0.9); });
        [[-0.38, 0.72, 0.26], [0.14, 0.96, 0.16], [0.42, 0.4, 0.4], [-0.02, 0.6, 0.52], [0.58, 0.46, 0.12], [-0.64, 0.28, 0.32], [-0.34, 0.36, 0.5]].forEach(([x, y, z], i) => { S.part(top, fruit, i % 2 ? 0xf0938c : 0xe67c80, x, y, z).rotation.y = i; });
        return { sway, boxes: [[x0, 0.6, 0, 0.42, 1.2, 0.42], [x0 - 0.06, 1.6, 0.05, 1.36, 1.14, 1.0]], shade: [0.62, 0.42], veil: { x: x0 - 0.06, cy: 1.55, r: 0.72, rv: 0.6, tw: 0.14 } };
    },
    'nat-snail'(S, T, root) {
        const g = S.node(root, -0.1, BUSH_TOP - 0.02, 0.06);
        g.rotation.y = -0.35;                                              // 頭朝右、稍微轉向鏡頭
        const skin = 0xf0d3a2, body = S.node(g);
        S.ball(body, 0.34, 0.065, 0.12, skin, 0.02, 0.05, 0, 8, 5);         // 腹足
        const head = S.node(body, 0.27, 0.06, 0);
        S.ball(head, 0.095, 0.13, 0.085, skin, 0.03, 0.08, 0, 7, 5);
        const eyes = [];
        for (const k of [1, -1]) {
            const st = S.node(head, 0.05, 0.17, 0.045 * k); st.rotation.set(0.28 * k, 0, -0.28);
            S.rod(st, [0, 0, 0], [0, 0.17, 0], 0.018, 0.014, skin, 4); S.part(st, new T.OctahedronGeometry(0.034, 1), 0x3a2c28, 0, 0.18, 0);
            const lo = S.node(head, 0.11, 0.06, 0.035 * k); lo.rotation.set(0.35 * k, 0, -1.15); S.rod(lo, [0, 0, 0], [0, 0.07, 0], 0.013, 0.01, skin, 3);
            eyes.push(st, lo);
        }
        // 殼：扁的球，朝鏡頭那一面一條往裡捲的帶子
        const shell = S.node(body, -0.07, 0.24, 0);
        S.ball(shell, 0.215, 0.215, 0.13, 0xc9825a, 0, 0, 0, 10, 6);
        const band = [], N = 20, spot = t => { const a = -0.5 + t * TAU * 1.9, r = 0.185 * (1 - t * 0.86); return [Math.cos(a) * r, Math.sin(a) * r, r]; };
        const at = (t, k) => { const p = spot(t), s = 1 + k * 0.024 / Math.max(0.05, p[2]), x = p[0] * s, y = p[1] * s; return [x, y, 0.13 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / 0.0462)) + 0.014]; };
        for (let i = 0; i < N; i++) { const a = at(i / N, 1), b = at((i + 1) / N, 1), c = at(i / N, -1), d = at((i + 1) / N, -1); band.push([a, b, c], [b, d, c]); }
        S.part(shell, S.flat(band), 0xf7dfb4);
        return {
            boxes: [[-0.08, BUSH_TOP + 0.2, 0.06, 0.82, 0.56, 0.5]],
            /** t＝平常的時間（null＝靜止）；p＝被點的進度 0～1（-1＝沒有）。 */
            pose(t, p) {
                let pull = 0;
                if (p >= 0) pull = plateau(p, 0.22);                                       // 被點：頭和觸角整個縮進去、再慢慢伸出來
                else if (t !== null) { const w = t % 6.5; if (w < 1.5) pull = plateau(w / 1.5, 0.35) * 0.55; }
                const s = 1 - 0.9 * pull;
                for (const e of eyes) e.scale.set(1, s, 1);
                head.position.x = 0.27 - (p >= 0 ? 0.13 * pull : 0);
                head.scale.setScalar(1 - (p >= 0 ? 0.22 * pull : 0));
                const br = t === null ? 0 : Math.sin(t * 1.7) * 0.012;
                shell.scale.set(1 + br, 1 + br, 1 + br);
                g.position.x = -0.1 + (t === null ? 0 : Math.sin(t * 0.35) * 0.03);
            }
        };
    },
    'nat-spider'(S, T, root) {
        const lift = 0.17, g = S.node(root, 0.0, BUSH_TOP + 0.02, 0.1), body = S.node(g, 0, lift, 0), legs = [];
        S.ball(body, 0.17, 0.155, 0.19, 0x9c6b4e, 0, 0.05, -0.13, 9, 5);
        for (const [x, y, z, r] of [[0, 0.2, -0.13, 0.05], [0.085, 0.17, -0.07, 0.032], [-0.085, 0.17, -0.07, 0.032]]) S.ball(body, r, 0.018, r, 0xffd98a, x, y, z, 6, 3);
        S.ball(body, 0.125, 0.11, 0.115, 0xb98561, 0, 0.015, 0.09, 8, 5);
        for (const k of [1, -1]) {
            S.ball(body, 0.042, 0.046, 0.03, 0xffffff, 0.05 * k, 0.06, 0.185, 6, 4); S.part(body, new T.OctahedronGeometry(0.023, 0), 0x2f2622, 0.05 * k, 0.062, 0.212);
        }
        for (const k of [1, -1]) for (let i = 0; i < 4; i++) {
            const leg = S.node(body, 0.09 * k, 0, 0.1 - i * 0.05), a = 0.85 - i * 0.55;       // 前面的往前、後面的往後
            leg.rotation.y = k > 0 ? -a : Math.PI + a;
            S.rod(leg, [0, 0, 0], [0.2, 0.12, 0], 0.024, 0.02, 0x8a5a40, 3); S.rod(leg, [0.2, 0.12, 0], [0.33, -0.2, 0], 0.02, 0.01, 0x8a5a40, 3);
            legs.push({ o: leg, base: leg.rotation.y, k, i });
        }
        return {
            boxes: [[0, BUSH_TOP + 0.18, 0.1, 0.84, 0.5, 0.74]],
            pose(t, p) {
                let x = 0, bob = 0, walk = 0, wave = 0;
                if (p >= 0) { x = 0.13 * Math.sin(smooth(p) * TAU); walk = plateau(p, 0.12); bob = Math.abs(Math.sin(p * Math.PI * 6)) * 0.03; }        // 被點：往旁邊爬兩步再爬回來
                else if (t !== null) { bob = Math.sin(t * 2.1) * 0.012; const w = (t + 2) % 7; if (w < 1.4) wave = plateau(w / 1.4, 0.3); }               // 平常：一上一下，偶爾舉一隻前腳
                g.position.x = x; body.position.y = lift + bob;
                for (const l of legs) {
                    const s = Math.sin((p < 0 ? 0 : p) * TAU * 4 + l.i * 2.2 + (l.k > 0 ? 0 : Math.PI)) * walk;
                    l.o.rotation.y = l.base + s * 0.22;
                    l.o.rotation.z = Math.max(0, s) * 0.25 + (l.i === 0 && l.k > 0 ? wave * (0.5 + 0.18 * Math.sin((t || 0) * 9)) : 0);
                }
            }
        };
    },
    'nat-dragonfly'(S, T, root) {
        const HOME = [0, BUSH_TOP + 0.95, 0], g = S.node(root, HOME[0], HOME[1], HOME[2]), wings = [];
        S.ball(g, 0.085, 0.085, 0.115, 0xf0a53a, 0, 0, 0.02, 6, 4);
        S.rod(g, [0, 0, -0.06], [0, 0.03, -0.5], 0.042, 0.022, 0xf6bf55, 5); S.rod(g, [0, 0.03, -0.49], [0, 0.03, -0.56], 0.026, 0.012, 0xc76a35, 4);
        for (const k of [1, -1]) S.ball(g, 0.062, 0.066, 0.06, 0xb4503c, 0.045 * k, 0.015, 0.155, 6, 4);
        const wing = S.flat([[[0, 0, 0.03], [0.2, 0, 0.085], [0, 0, -0.03]], [[0, 0, -0.03], [0.2, 0, 0.085], [0.22, 0, -0.07]], [[0.2, 0, 0.085], [0.44, 0, 0.05], [0.22, 0, -0.07]], [[0.22, 0, -0.07], [0.44, 0, 0.05], [0.42, 0, -0.05]]]);
        for (const k of [1, -1]) for (const f of [1, 0]) {
            const w = S.node(g, 0.03 * k, 0.07, f ? 0.05 : -0.05); w.rotation.y = k > 0 ? (f ? -0.22 : 0.3) : Math.PI - (f ? -0.22 : 0.3);
            const flap = S.node(w); S.part(flap, wing, f ? 0xe4f6ff : 0xcfeaf8);
            wings.push({ o: flap, k, f });
        }
        const FACE = 0.7, DART = [0.5, 0.05, -0.1];
        g.rotation.y = FACE;
        const at = { x: 0, y: 0, z: 0 };
        return {
            at, shade: [0.3, 0.2],
            boxes: [[0, HOME[1], 0, 0.95, 0.5, 0.9], [0, HOME[1], 0, 0.95, 0.5, 0.9]],          // 第一個跟著牠走、第二個留在原本的地方（剛飛開時點原來那裡也算）
            pose(t, p) {
                const T0 = t === null ? 0 : t;
                let x = 0, y = Math.sin(T0 * 1.9) * 0.035, z = 0, yaw = 0, bank = 0;
                const w = T0 % 9;
                if (t !== null && w < 2) { const k = smooth(w / 0.22) * smooth((2 - w) / 0.35); x = DART[0] * k; y += DART[1] * k; z = DART[2] * k; }     // 偶爾快速移開半格再回來
                if (p >= 0) { const a = smooth(p) * TAU; x += Math.sin(a) * 0.28; z += (Math.cos(a) - 1) * 0.24; yaw = a; bank = -0.35 * Math.sin(p * Math.PI); }   // 被點：轉一小圈
                at.x = x; at.y = y; at.z = z;
                g.position.set(HOME[0] + x, HOME[1] + y, HOME[2] + z);
                g.rotation.set(0, FACE + yaw, bank);
                const beat = t === null && p < 0 ? 0 : 1;
                for (const s of wings) s.o.rotation.z = 0.12 + beat * Math.sin((T0 + Math.max(0, p)) * 38 + (s.f ? 0 : 1.7)) * 0.34;
            }
        };
    }
};

export function createNature3d(kit, opts) {
    const T = kit.THREE, S = shapes(T), list = (opts && opts.list) || FIXED_NATURE;
    const group = new T.Group(), own = [], entries = [], byId = {};
    group.name = 'nature';
    const hitMat = new T.MeshBasicMaterial(), hitGeo = new T.BoxGeometry(1, 1, 1);        // 只給射線用，永遠不會畫
    hitGeo.name = 'natureHits';
    own.push(hitMat, hitGeo);

    list.forEach((f, n) => {
        if (!Object.prototype.hasOwnProperty.call(DRAW, f.id)) throw new Error('動植物不知道怎麼畫：' + f.id);
        const root = new T.Object3D();
        root.position.set(f.cell[0] + 0.5, 0, f.cell[1] + 0.5);
        const d = DRAW[f.id](S, T, root), nodes = [];
        root.traverse(o => { if (o.geo) nodes.push(o); });
        if (d.sway) for (const s of d.sway) s.base = s.o.rotation[s.axis];
        const picks = new T.Group();
        for (const b of d.boxes) { const m = new T.Mesh(hitGeo, hitMat); m.scale.set(b[3], b[4], b[5]); picks.add(m); }
        const e = { id: f.id, n, kind: f.kind, root, nodes, d, picks, act: -1, moving: true, start: 0, count: 0, tris: 0, batch: null, at0: 0, order: null, ghost: null, faded: false };
        placeBoxes(e);
        entries.push(e); byId[f.id] = e;
    });

    function placeBoxes(e) {
        e.d.boxes.forEach((b, i) => {
            const at = i === 0 && e.d.at ? e.d.at : null;
            e.picks.children[i].position.set(e.root.position.x + b[0] + (at ? at.x : 0), b[1] + (at ? at.y : 0), e.root.position.z + b[2] + (at ? at.z : 0));
        });
    }

    // 一批（植物一批、動物一批）：頂點排成一長串，每一種佔連續的一段
    const NM = new T.Matrix3(), col = new T.Color();
    function makeBatch(kind) {
        const mine = entries.filter(e => e.kind === kind);
        if (!mine.length) return null;
        let nv = 0, ni = 0;
        for (const e of mine) {
            e.start = nv;
            for (const o of e.nodes) { const g = o.geo, c = g.attributes.position.count, k = g.index ? g.index.count : c; nv += c; ni += k; e.count += c; e.tris += k / 3; }
        }
        const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), color = new Float32Array(nv * 3), index = new Uint16Array(ni);
        let at = 0, ii = 0;
        for (const e of mine) {
            e.at0 = ii;
            for (const o of e.nodes) {
                const g = o.geo, c = g.attributes.position.count;
                for (let i = 0, k = g.index ? g.index.count : c; i < k; i++) index[ii++] = (g.index ? g.index.getX(i) : i) + at;
                col.set(o.hex);
                for (let i = 0; i < c; i++) col.toArray(color, (at + i) * 3);
                at += c;
            }
            if (e.d.veil) e.order = index.slice(e.at0, ii);        // 會變淡的：它那一段三角形另外記一份
        }
        const geo = new T.BufferGeometry(), mat = kit.lambert(0xffffff, { vertexColors: true, side: T.DoubleSide });
        geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
        geo.setAttribute('normal', new T.BufferAttribute(nor, 3).setUsage(T.DynamicDrawUsage));
        geo.setAttribute('color', new T.BufferAttribute(color, 3));
        geo.setIndex(new T.BufferAttribute(index, 1));
        const mesh = new T.Mesh(geo, mat), b = { mesh, geo, pos, nor, nv, tris: ni / 3 };
        mesh.name = geo.name = kind === 'plant' ? 'naturePlants' : 'natureAnimals';
        mesh.frustumCulled = false;
        own.push(geo, mat);
        group.add(mesh);
        for (const e of mine) { e.batch = b; pose(e, null, -1); bake(e); }
        return b;
    }
    let baked = 0;
    /** 把這一種現在的姿勢寫進合好的 mesh（位置和法線）。 */
    function bake(e) {
        const pos = e.batch.pos, nor = e.batch.nor;
        let at = e.start * 3;
        e.root.updateMatrixWorld(true);
        for (const o of e.nodes) {
            const m = o.matrixWorld.elements, gp = o.geo.attributes.position.array, gn = o.geo.attributes.normal.array, k = NM.getNormalMatrix(o.matrixWorld).elements;
            for (let i = 0; i < gp.length; i += 3, at += 3) {
                const x = gp[i], y = gp[i + 1], z = gp[i + 2], a = gn[i], b = gn[i + 1], c = gn[i + 2];
                pos[at] = m[0] * x + m[4] * y + m[8] * z + m[12]; pos[at + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; pos[at + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
                const nx = k[0] * a + k[3] * b + k[6] * c, ny = k[1] * a + k[4] * b + k[7] * c, nz = k[2] * a + k[5] * b + k[8] * c, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
                nor[at] = nx / l; nor[at + 1] = ny / l; nor[at + 2] = nz / l;
            }
        }
        e.batch.geo.attributes.position.needsUpdate = true;
        e.batch.geo.attributes.normal.needsUpdate = true;
        baked++;
    }
    /** 擺出這一刻的姿勢；t＝平常的時間（null＝不做平常的小動作）、p＝被點的進度（-1＝沒有）。 */
    function pose(e, t, p) {
        if (e.d.pose) { e.d.pose(t, p); if (e.d.at) placeBoxes(e); return; }
        let k = 0, w = 0;
        if (p >= 0) { k = 2 * (1 - p) * smooth(p / 0.08); w = p * TAU * 3; }
        else if (t !== null) { k = plateau(t / SWAY_TIME, 0.3); w = t * 3.4; }
        e.d.sway.forEach((s, i) => { s.o.rotation[s.axis] = s.base + s.amp * k * Math.sin(w + i * 0.7); });
    }

    /** 變半透明用的那一個 mesh（第一次要用才建，留著重用）：頂點就是合好的那一批，只有「畫哪幾個三角形」是自己的，所以擺葉子不用另外算。 */
    function ghostOf(e) {
        if (e.ghost) return e.ghost;
        const src = e.batch.geo, geo = new T.BufferGeometry(), mat = kit.lambert(0xffffff, { vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 1 });
        for (const k of ['position', 'normal', 'color']) geo.setAttribute(k, src.attributes[k]);
        geo.setIndex(new T.BufferAttribute(e.order, 1));
        mat.forceSinglePass = true;                    // 兩面都畫的半透明材質 three 會分兩次畫，多一個 draw call
        const m = e.ghost = new T.Mesh(geo, mat);
        m.name = geo.name = 'natureFade-' + e.id;
        m.frustumCulled = false;
        own.push(geo, mat);
        group.add(m);
        return m;
    }
    function fade(id, a) {
        const e = byId[id];
        if (!e || !e.order) return false;
        const on = a < 1;
        if (on !== e.faded) {
            const ix = e.batch.geo.index;              // 合好的那一批裡，它那一段縮成同一個頂點（畫不出東西）／放回去
            if (on) ix.array.fill(e.start, e.at0, e.at0 + e.order.length); else ix.array.set(e.order, e.at0);
            ix.needsUpdate = true;
            e.faded = on;
            ghostOf(e).visible = on;
        }
        if (on) e.ghost.material.opacity = a;
        return true;
    }

    const plants = makeBatch('plant'), animals = makeBatch('animal');
    const shaded = entries.filter(e => e.d.shade);
    let shadow = null, moveShade = null;      // moveShade：蜻蜓移開時影子跟著
    if (shaded.length) {
        const geo = new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2), mat = kit.basic(0x1f3a1a, { transparent: true, opacity: 0.2, depthWrite: false }), m = new T.Matrix4();
        shadow = new T.InstancedMesh(geo, mat, shaded.length);
        shadow.name = geo.name = 'natureShadows';
        shadow.frustumCulled = false;
        shaded.forEach((e, i) => { e.shadeAt = i; placeShade(e); });
        function placeShade(e) {
            const at = e.d.at;
            m.makeScale(e.d.shade[0], 1, e.d.shade[1]);
            m.setPosition(e.root.position.x + (at ? at.x : 0), 0.02, e.root.position.z + 0.05 + (at ? at.z : 0));
            shadow.setMatrixAt(e.shadeAt, m);
            shadow.instanceMatrix.needsUpdate = true;
        }
        moveShade = placeShade;
        own.push(geo, mat);
        group.add(shadow);
    }

    let clock = 0;
    return {
        group,
        get ids() { return entries.map(e => e.id); },
        update(dt, move) {
            if (move !== false) clock += dt;
            for (const e of entries) {
                if (e.act >= 0) { e.act += dt / (ACT_TIME[e.id] || PLANT_ACT); if (e.act >= 1) e.act = -1; }
                let t = null;
                if (move !== false) {
                    if (e.d.pose) t = clock + e.n * 1.7;                                                    // 動物：一直有一點點動
                    else { const w = (clock + e.n * SWAY_EVERY / 5) % SWAY_EVERY; if (w < SWAY_TIME) t = w; }       // 植物：輪流擺
                }
                const on = t !== null || e.act >= 0;
                if (!on && !e.moving) continue;                    // 沒在動、上一幀也已經放回原樣：不用算
                e.moving = on;
                pose(e, t, e.act);
                bake(e);
                if (e.d.at && moveShade) moveShade(e);
            }
        },
        act(id) { const e = byId[id]; if (!e) return false; e.act = 0; return true; },
        boxes(id) {
            const e = byId[id];
            return e ? e.d.boxes.map((b, i) => { const p = e.picks.children[i].position; return { x: p.x, y: p.y, z: p.z, w: b[3], h: b[4], d: b[5] }; }) : [];
        },
        talls: entries.filter(e => e.d.veil).map(e => ({ id: e.id, x: e.root.position.x + e.d.veil.x, z: e.root.position.z, cy: e.d.veil.cy, r: e.d.veil.r, rv: e.d.veil.rv, tw: e.d.veil.tw, k: 1 })),
        fade,
        picks(id) { return byId[id] ? byId[id].picks : null; },
        vertices(id) { const e = byId[id]; return e ? { array: e.batch.pos, start: e.start, count: e.count } : null; },
        get info() {
            const per = {};
            let tris = 0;
            for (const e of entries) { per[e.id] = { triangles: e.tris, vertices: e.count }; tris += e.tris; }
            if (shadow) tris += shadow.geometry.index.count / 3 * shadow.count;
            return { calls: group.children.filter(o => o.visible).length, triangles: tris, vertices: (plants ? plants.nv : 0) + (animals ? animals.nv : 0), animalVertices: animals ? animals.nv : 0, per, baked,
                acting: entries.filter(e => e.act >= 0).map(e => e.id), clock };
        },
        dispose() { if (shadow) shadow.dispose(); for (const x of own) x.dispose(); own.length = 0; if (group.parent) group.parent.remove(group); }
    };
}
