// 3D 探險隊員：球、膠囊、圓柱、圓錐組起來的小女孩（營地 3D 版用）。大頭、短手短腳、圓滾滾。
// 這支檔不 import three（THREE 從 kit 拿），所以 Node 也載得進來；造型表在 herolooks.js（純資料，它自己什麼都不 import）。
//
// 座標：y 往上、臉朝 +z、腳底在 y=0，整個人大約 1.25 高（頭佔快一半）。
// 骨架（Group 的樹）：
//   root（呼叫的人擺位置、轉方向）→ shadow（地上的影子）、body（跳、轉圈）
//   body → hips（腿的關節那個高度）→ legL／legR、skirtPivot（裙子，會飄）、shortsPivot（短褲的褲身和皮帶）、torso（身體，會彎腰）
//   （skirtPivot、shortsPivot 跟著 torso 一起彎、歪、扭，上衣下襬和裙子、褲頭的相對位置才不會變——見 update 的「擺上去」）
//   torso → armUpL／armUpR（肩膀）→ foreL／foreR（手肘）、head（脖子）→ headShape（頭的形狀：橫的比高的寬一點）
//   headShape → 臉、頭髮、帽子、braidL／braidR（辮子，會晃）、hairBack（長髮的後面那一片，會晃）
// L／R 是「面對鏡頭時畫面的左右」（L 在 -x），跟 avatar/painted.js 一樣。
//
// 省 draw call：每一節（會一起動的那一塊）所有顏色的形狀合併成一個 geometry、用頂點顏色上色，所以一節只有一個 mesh
// （開口的殼——帽子、裙子、頭髮——要兩面都畫，另外一個 mesh）。表情是幾個小 mesh 輪流開關（同時只開一雙眼睛、一張嘴）。
// 每一個材質都經過 kit.lambert／kit.basic（呼叫的人給的是有「地面彎曲」shader 的版本），不自己 new 材質。
import { HERO_LOOKS, resolveLook, lookSpec } from './herolooks.js';

// ---------- 尺寸（單位跟原型一樣：一格＝1） ----------
const HIP = 0.30;                 // 腿的關節離地多高（hips 群組）
const WAIST = 0.10;               // torso 在 hips 裡的高度（世界 0.40）
const SHOULDER_X = 0.15, SHOULDER_Y = 0.175;
const NECK = 0.23;                // 頭的關節（脖子）在 torso 裡的高度（世界 0.63）
const HEAD_C = 0.30;              // 頭的中心在脖子上面多高（世界 0.93）
const R = 0.31;                   // 頭的半徑（headShape 裡面都照這個圓球擺，外面再壓成橢圓）
const HEAD_SCALE = [1.05, 0.95, 0.97];
const ELBOW = 0.12;               // 肩膀到手肘
const LEG_X = 0.07;
const SKIRT_TOP = 0.13;           // 裙子掛在 hips 裡多高（世界 0.43）
// 皮帶、褲頭在 hips 裡多高（世界 0.325，0.31～0.34）。短上衣的下襬站著在世界 0.37～0.38，從上面 38° 看，下襬比褲頭寬的那一截
// 會再往下蓋 0.01，所以褲頭整條看得到；長版上衣下襬在 0.30，整條藏在裡面。
// 原本在 0.352，又掛在不會彎的 hips：走路往前彎 0.1、跳舞往旁邊歪 0.1 的時候，那一邊的下襬往下掉 0.02，插進皮帶，
// 只剩皮帶扣浮在外面、交界一排鋸齒。現在褲頭也跟著身體彎（shortsPivot／skirtPivot），兩邊只剩一點點相對移動
const BAND_Y = 0.025;
const ARM_REST = 0.28;            // 手放下來時往外張多少（弧度），手才不會插進裙子
const BLINK_MIN = 2.2, BLINK_MAX = 5, BLINK_TIME = 0.12;
const TAU = Math.PI * 2;

const DARK = 0x352629, MOUTH = 0x7A3B33, MOUTH_IN = 0xA8483C, TONGUE = 0xEE8F80, WHITE = 0xFFFFFF;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
/** 兩個顏色混一混（t＝0 是 a，1 是 b）。 */
function mix(a, b, t) {
    const ch = s => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t));
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
const shade = (c, k) => mix(c, k < 1 ? 0x000000 : 0xFFFFFF, k < 1 ? 1 - k : k - 1);

// ---------- 動作表：t＝開始後幾秒，回這一刻要擺的樣子（只寫有要改的那幾節） ----------
// arm：{ up 往外舉, fwd 往前, bend 手肘往上彎, bendF 手肘往前彎 }；leg：{ fwd 往前踢, z 往外張 }；head：{ x 低頭, y 轉頭, z 歪頭 }
// lean：{ x 往前彎, z 往旁邊歪, y 扭身體 }；y＝整個人往上（跳）；spin＝整個人繞 y 轉；eyes／mouth＝表情
const ACTIONS = {
    cheer: { time: 1.8, pose(t) {
        const hop = Math.abs(Math.sin(t * 7)), w = Math.sin(t * 14) * 0.18;
        return { armL: { up: 2.55 + w, fwd: 0.15, bend: 0.25 }, armR: { up: 2.55 - w, fwd: 0.15, bend: 0.25 }, y: hop * 0.1, squash: (1 - hop) * 0.04,
            legL: { fwd: 0.1 * hop, z: 0.12 * hop }, legR: { fwd: -0.1 * hop, z: 0.12 * hop }, head: { x: -0.1 }, eyes: 'happy', mouth: 'open' };
    } },
    // 揮手：右上臂往旁邊抬到比肩膀高一點，前臂在頭的旁邊左右擺
    wave: { time: 1.7, pose(t) {
        const s = Math.sin(t * 9.5);
        return { armR: { up: 2.0, fwd: 0.2, bend: 0.75 + s * 0.45 }, armL: { up: 0.2 }, head: { z: -0.08, y: 0.08 }, lean: { z: -0.03 }, eyes: 'happy', mouth: 'open' };
    } },
    nod: { time: 0.8, pose(t) {
        return { head: { x: Math.max(0, Math.sin(t * 15.7)) * 0.28 }, armL: { up: 0.2 }, armR: { up: 0.2 }, eyes: t > 0.1 && t < 0.7 ? 'happy' : null };
    } },
    // 想一想：右手托下巴、頭歪一邊、往上看
    think: { time: 2.6, pose(t) {
        return { armR: { up: -0.35, fwd: 1.75, bend: 0, bendF: 0.6 }, armL: { up: 0.22, fwd: 0.05 }, head: { x: -0.12, z: -0.14 + Math.sin(t * 1.6) * 0.03, y: 0.1 },
            lean: { z: 0.02 }, mouth: 'flat', brows: 'focus' };
    } },
    sad: { time: 1.6, pose() {
        return { armL: { up: 0.1, fwd: 0.12 }, armR: { up: 0.1, fwd: 0.12 }, head: { x: 0.26 }, lean: { x: 0.08 }, y: -0.01, squash: 0.03, eyes: 'sad', mouth: 'sad' };
    } },
    surprised: { time: 1.1, pose(t) {
        return { armL: { up: 0.95, bend: 0.6, fwd: 0.2 }, armR: { up: 0.95, bend: 0.6, fwd: 0.2 }, y: t < 0.24 ? Math.sin(t / 0.24 * Math.PI) * 0.06 : 0,
            head: { x: -0.1 }, lean: { x: -0.05 }, eyes: 'wide', mouth: 'o' };
    } },
    dance: { time: 2.8, pose(t) {
        const s = Math.sin(t * 9), k = Math.sin(t * 4.5);
        return { armL: { up: 1.5 + s * 0.8, bend: 0.6 }, armR: { up: 1.5 - s * 0.8, bend: 0.6 }, lean: { z: k * 0.1, y: k * 0.25 }, head: { z: -k * 0.12 },
            legL: { fwd: Math.max(0, k) * 0.35, z: Math.max(0, k) * 0.15 }, legR: { fwd: Math.max(0, -k) * 0.35, z: Math.max(0, -k) * 0.15 },
            y: Math.abs(s) * 0.05, eyes: 'happy', mouth: 'open' };
    } },
    // 換裝轉圈：跳起來轉一整圈
    spin: { time: 0.7, pose(t) {
        const p = clamp(t / 0.6, 0, 1);
        return { armL: { up: 1.0, bend: 0.2 }, armR: { up: 1.0, bend: 0.2 }, y: Math.sin(p * Math.PI) * 0.13, spin: ease(p) * TAU, eyes: 'happy', mouth: 'open' };
    } },
    // 放下（S2，佈置時頂在頭上的擺設放好）：兩手從舉高往前放下來、身體往前彎一下
    putdown: { time: 0.45, pose(t) {
        const p = clamp(t / 0.45, 0, 1), s = Math.sin(Math.PI * p);
        const arm = { up: lerp(CARRY_POSE.armL.up, 0.6, p), fwd: lerp(CARRY_POSE.armL.fwd, 0.9, p), bend: lerp(CARRY_POSE.armL.bend, 0.2, p), bendF: 0 };
        return { armL: arm, armR: Object.assign({}, arm), lean: { x: 0.18 * s }, squash: 0.05 * s, mouth: 'open' };
    } }
};
// 頂在頭上（S2，setCarry）：兩手往上舉到頭的兩側、往前一點、手肘微彎、抬一點頭。腿照走路的擺；手不再前後擺。
// 2 頭身的手舉到最高只到頭的兩側，碰不到頭上的東西（東西是頂在頭頂上方，像頂著一個籃子）
const CARRY_POSE = { armL: { up: 2.65, fwd: 0.25, bend: 0.55, bendF: 0 }, armR: { up: 2.65, fwd: 0.25, bend: 0.55, bendF: 0 }, head: { x: -0.06 } };
const CARRY_RATE = 10;      // st.carry 每秒追 carryTarget 多少（0→1 約 0.1 秒）
const ALIASES = { surprise: 'surprised' };

const REST_POSE = () => ({
    armL: { up: ARM_REST, fwd: 0, bend: 0.08, bendF: 0 }, armR: { up: ARM_REST, fwd: 0, bend: 0.08, bendF: 0 },
    legL: { fwd: 0, z: 0 }, legR: { fwd: 0, z: 0 }, head: { x: 0, y: 0, z: 0 }, lean: { x: 0, y: 0, z: 0 }, squash: 0
});

/**
 * 做一隻隊員。kit＝{ THREE, lambert(color, extra), basic(color, extra) }；look＝造型（avatar/mylook.js 那種物件，缺的、認不得的用預設）。
 */
export function createHero(kit, initialLook) {
    const THREE = kit.THREE;
    let look = resolveLook(initialLook);

    // ---------- 材質（只有這四個，全部從 kit 拿） ----------
    // solid、double 是卡通明暗（kit.toon，見 bend.js；kit 沒有就是原本的 Lambert）；face（不受光）、shadow 不動。
    // 換裝只換 geometry 不換材質，所以衣櫃每一樣都自動是卡通的
    const solidMat = kit.toon || kit.lambert;
    const mats = {
        solid: solidMat(0xffffff, { vertexColors: true }),
        double: solidMat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }),
        face: kit.basic(0xffffff, { vertexColors: true }),
        shadow: kit.basic(0x1f3a1a, { transparent: true, opacity: 0.2, depthWrite: false })
    };

    // ---------- 形狀和合併 ----------
    const P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
    const V = new THREE.Vector3(), N = new THREE.Vector3(), M3 = new THREE.Matrix3(), COL = new THREE.Color(), IDENT = new THREE.Matrix4();
    /** 位置、轉（先 y 再 x 再 z）、縮放 → 矩陣。 */
    function T(x, y, z, rx, ry, rz, sx, sy, sz) {
        if (sx === undefined) sx = 1;
        if (sy === undefined) sy = sx;
        if (sz === undefined) sz = sx;
        E.set(rx || 0, ry || 0, rz || 0, 'YXZ');
        return new THREE.Matrix4().compose(P.set(x || 0, y || 0, z || 0), Q.setFromEuler(E), S.set(sx, sy, sz));
    }
    const mul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);
    const sphere = (r, w, h, ps, pl, ts, tl) => new THREE.SphereGeometry(r, w || 12, h || 9, ps || 0, pl === undefined ? TAU : pl, ts || 0, tl === undefined ? Math.PI : tl);
    const capsule = (r, len, cap, rad) => new THREE.CapsuleGeometry(r, len, cap || 3, rad || 10);
    const cyl = (rt, rb, h, rad, hs, open, ts, tl) => new THREE.CylinderGeometry(rt, rb, h, rad || 12, hs || 1, !!open, ts || 0, tl === undefined ? TAU : tl);
    const torus = (r, tube, rs, ts, arc) => new THREE.TorusGeometry(r, tube, rs || 5, ts || 14, arc === undefined ? TAU : arc);
    // 寬的盒子要切幾段，貼到身體上（warp 彎過去）才不會中間陷進去
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 0.025)), Math.max(1, Math.round(h / 0.05)));
    /** 頭（半徑 r 的圓球）表面上 (x, y) 那一點：local z 朝外。lift＝沿著外面那個方向再推出去多少。 */
    function onHead(x, y, lift, rz, sx, sy, sz, r) {
        r = r || R;
        const z = Math.sqrt(Math.max(0, r * r - x * x - y * y)), h = Math.hypot(x, z), k = 1 + (lift || 0) / r;
        return T(x * k, y * k, z * k, -Math.atan2(y, h), Math.atan2(x, z), rz || 0, sx, sy, sz);
    }

    /**
     * 合併：pieces＝[{ g 形狀, m 矩陣, c 顏色（數字，或 (x,y,z)→顏色）, face (中心x,y,z, 第幾面)→顏色（每一面一個顏色，條紋、百褶用）, warp(v, n) 改位置 }]
     * 回一個有 position／normal／color 的 BufferGeometry。原本的形狀用完就丟。
     */
    function merge(pieces) {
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
                if (p.warp) p.warp(V, N);
                const j = (vo + i) * 3;
                pos[j] = V.x; pos[j + 1] = V.y; pos[j + 2] = V.z;
                nor[j] = N.x; nor[j + 1] = N.y; nor[j + 2] = N.z;
            }
            if (p.face) {
                for (let f = 0; f < count / 3; f++) {
                    const a = (vo + f * 3) * 3, cx = (pos[a] + pos[a + 3] + pos[a + 6]) / 3, cy = (pos[a + 1] + pos[a + 4] + pos[a + 7]) / 3, cz = (pos[a + 2] + pos[a + 5] + pos[a + 8]) / 3;
                    const hex = p.face(cx, cy, cz, f);
                    for (let k = 0; k < 3; k++) put(vo + f * 3 + k, hex);
                }
            } else if (typeof p.c === 'function') {
                for (let i = 0; i < count; i++) { const j = (vo + i) * 3; put(vo + i, p.c(pos[j], pos[j + 1], pos[j + 2])); }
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

    // ---------- 骨架 ----------
    const root = new THREE.Group();
    root.name = 'Hero3D';
    const G = {};
    const group = (name, parent, x, y, z) => { const g = new THREE.Group(); g.name = name; g.position.set(x || 0, y || 0, z || 0); parent.add(g); G[name] = g; return g; };
    group('body', root);
    group('hips', G.body, 0, HIP, 0);
    group('legL', G.hips, -LEG_X, 0, 0);
    group('legR', G.hips, LEG_X, 0, 0);
    group('skirtPivot', G.hips, 0, SKIRT_TOP, 0);
    group('shortsPivot', G.hips);
    group('torso', G.hips, 0, WAIST, 0);
    group('armUpL', G.torso, -SHOULDER_X, SHOULDER_Y, 0);
    group('armUpR', G.torso, SHOULDER_X, SHOULDER_Y, 0);
    group('foreL', G.armUpL, 0, -ELBOW, 0);
    group('foreR', G.armUpR, 0, -ELBOW, 0);
    group('head', G.torso, 0, NECK, 0);
    group('headShape', G.head, 0, HEAD_C, 0);
    G.headShape.scale.set(HEAD_SCALE[0], HEAD_SCALE[1], HEAD_SCALE[2]);
    group('braidL', G.headShape);
    group('braidR', G.headShape);
    group('hairBack', G.headShape);
    group('eyeRig', G.headShape);       // 所有眼睛的 mesh 掛在這裡：看旁邊＝整組繞頭的中心轉一點點（眉毛不跟著動）

    // ---------- 每一部分怎麼做：回 { 節點名字: { solid: [形狀], double: [形狀] } } ----------
    const spec = slot => lookSpec(slot, look[slot]);
    function bag() {
        const b = {};
        const add = (anchor, piece, kind) => {
            kind = kind || 'solid';
            if (!b[anchor]) b[anchor] = {};
            if (!b[anchor][kind]) b[anchor][kind] = [];
            b[anchor][kind].push(piece);
        };
        return { b, add };
    }
    const skinColor = () => spec('skin').color;

    // 頭：臉、耳朵、鼻子、腮紅
    function buildHead() {
        const { b, add } = bag(), skin = skinColor();
        add('headShape', { g: sphere(R, 22, 16), c: skin });
        for (const s of [-1, 1]) {
            add('headShape', { g: sphere(0.065, 10, 8), m: T(s * (R - 0.012), -0.035, -0.01, 0, 0, 0, 0.45, 0.8, 0.65), c: skin });
            add('headShape', { g: sphere(0.05, 10, 6), m: onHead(s * 0.178, -0.075, -0.008, 0, 1.2, 0.6, 0.26), c: mix(skin, 0xF4807A, 0.6) });      // 腮紅（S1b：濃一點、寬一點）
        }
        add('headShape', { g: sphere(0.022, 8, 6), m: onHead(0, -0.058, -0.008, 0, 1.25, 0.9, 0.8), c: mix(skin, 0xC98468, 0.18) });
        return b;
    }

    // 羽毛帽戴得低、帽身是往上收的尖錐：帽簷中線以上的頭髮一律收進帽子裡面（不然瀏海、殼、髮夾都會穿出綠色的帽面）。
    // 數字跟 buildHat 的 feather 那一段一樣（帽簷 y 0.1、往前傾 0.06；帽身從 0.12 起、高 0.4、半徑 0.345 → 0.05、往後彎）。
    function featherFit(v) {
        if (v.y <= 0.1 - 0.06 * v.z) return;
        const k = clamp((v.y - 0.12) / 0.4, 0, 1);
        const r = (0.345 - 0.295 * k) * 0.975 - 0.012;      // 16 邊形的帽身，內切圓小一點，再留一點空
        const cx = 0.05 * k * k, cz = -0.02 - 0.17 * k * k * k;
        const dx = v.x - cx, dz = v.z - cz, d = Math.hypot(dx, dz);
        if (d > r) { v.x = cx + dx * r / d; v.z = cz + dz * r / d; }
    }
    // 登山頭盔：圓頂（半徑 R*1.2、往後仰 0.4）蓋到耳朵下面一點，後面的下緣很低。妹妹頭、長直髮那一整片殼是上下拉長的橢圓，
    // 後腦勺下半部比頭盔的圓頂凸出去，頭盔下緣上面就會冒出一排頭髮的三角形。所以頭髮的每一個點換到頭盔自己的座標裡：
    // 在下緣以上（和下緣下面一點點）的，離圓心不能超過圓頂的內切半徑；越往下緣下面放得越寬，頭髮在帽緣底下順順地接出來。
    // 數字跟 buildHat 的 helmet 那一段一樣（圓心 (0, 0.01, -0.01)、仰 -0.4、半徑 R*1.2、下緣在圓頂的 0.56π）。
    const HELMET = { cy: 0.01, cz: -0.01, tilt: -0.4, r: R * 1.2, th: Math.PI * 0.56 };
    function helmetFit(v) {
        const c = Math.cos(-HELMET.tilt), s = Math.sin(-HELMET.tilt);
        const y0 = v.y - HELMET.cy, z0 = v.z - HELMET.cz;
        const y = y0 * c - z0 * s, z = y0 * s + z0 * c;      // 頭盔自己的座標（把仰角轉回來）
        const rim = HELMET.r * Math.cos(HELMET.th);
        // 18×10 邊的圓頂，內切的地方大約是半徑的 0.975，再留一點空；下緣以下每往下 1 放寬 1.2
        const allow = HELMET.r * 0.975 - 0.008 + Math.max(0, rim + 0.01 - y) * 1.2;
        const d = Math.hypot(v.x, y, z);
        if (d <= allow) return;
        const k = allow / d, ny = y * k, nz = z * k;
        v.x *= k;
        v.y = HELMET.cy + ny * c + nz * s;
        v.z = HELMET.cz - ny * s + nz * c;
    }
    // 長直髮那一整片殼（妹妹頭也是）：從頭的中心往 (x, y, z) 這個方向走，多遠碰到殼的外面（髮夾貼在上面用）
    const SHELL = { c: [0, -0.03, -0.01], a: [R * 1.11, R * 1.11 * 1.12, R * 1.11] };
    function shellDist(x, y, z) {
        const L = Math.hypot(x, y, z), d = [x / L, y / L, z / L];
        let qa = 0, qb = 0, qc = -1;
        for (let i = 0; i < 3; i++) { const u = d[i] / SHELL.a[i], w = -SHELL.c[i] / SHELL.a[i]; qa += u * u; qb += 2 * u * w; qc += w * w; }
        return (-qb + Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa);
    }

    // 頭髮：每一種都有後腦勺那一大團和頭頂那一片；戴帽子的時候頭頂那片不做（帽子蓋住），瀏海壓扁一點
    function buildHair() {
        const { b, add } = bag(), style = spec('hair'), c = spec('hairColor').color, hat = spec('hat').kind;
        const hatted = !!hat;
        // 後腦勺那一團：往上往後移，下巴那一圈才不會露出頭髮的邊；戴帽子時小一點，才不會從帽子後面穿出來
        // （妹妹頭、長直髮用一整片殼包住，不要這一團：兩個球交錯會在後腦勺切出一排鋸齒）
        if (style.kind === 'braids') {
            // 這兩團交錯的地方是後腦勺一條橫的接縫：兩顆球各自的法線在那裡差很多，亮暗一跳一跳的，看起來像鋸齒。
            // 兩團的法線都改成從同一個點往外（形狀不變），交錯的地方兩邊亮暗一樣，接縫就看不出來
            const blob = (v, n) => { n.set(v.x, v.y + 0.02, v.z + 0.07).normalize(); };
            if (hatted) add('headShape', { g: sphere(R, 18, 12), m: T(0, 0.01, -0.045), c, warp: blob });
            else add('headShape', { g: sphere(R * 1.04, 18, 12), m: T(0, 0.03, -0.06), c, warp: blob });
            // 後頸那一小團：後腦勺那團的下緣比頭的下緣高，從背後看頭髮和衣領中間會露出一圈頭的皮膚
            add('headShape', { g: sphere(0.25, 12, 8), m: T(0, -0.06, -0.1, 0, 0, 0, 1.2, 1, 1), c, warp: blob });
        }
        if (!hatted && style.kind === 'braids') add('headShape', { g: sphere(R * 1.075, 20, 9, 0, TAU, 0, Math.PI * 0.56), m: T(0, 0, -0.005, -0.45), c }, 'double');
        G.braidL.visible = G.braidR.visible = style.kind === 'braids';
        G.hairBack.visible = style.kind === 'long';
        if (style.kind === 'braids') {
            // 中分的瀏海：兩片往兩邊撥的
            for (const s of [-1, 1]) {
                add('headShape', { g: sphere(0.17, 14, 9), m: onHead(s * 0.1, 0.18, -0.03, -s * 0.5, 1.05, hatted ? 0.34 : 0.42, hatted ? 0.3 : 0.42), c });
                add('headShape', { g: sphere(0.075, 10, 8), m: onHead(s * 0.262, 0.0, -0.035, s * 0.15, 0.5, 1.15, 0.55), c });      // 耳朵前面垂下來的一小撮
                const anchor = s < 0 ? 'braidL' : 'braidR';
                G[anchor].position.set(s * 0.25, -0.1, -0.09);
                add(anchor, { g: sphere(0.074, 10, 8), m: T(0, 0, 0), c });
                add(anchor, { g: sphere(0.068, 10, 8), m: T(0, -0.085, 0.006), c });
                // 髮圈：上下兩團頭髮原本在髮圈的側面上交錯，紅色的上下緣變成一排鋸齒。
                // 上下兩團各往外挪一點、髮圈粗一點，讓兩團在髮圈的上下平面就已經比髮圈細（上面 0.040、下面 0.035，髮圈 0.044）：
                // 頭髮從平面中間穿出來，髮圈的側面整圈是乾淨的紅色
                add(anchor, { g: sphere(0.06, 10, 8), m: T(0, -0.152, 0.01), c });
                add(anchor, { g: cyl(0.044, 0.044, 0.03, 12), m: T(0, -0.212, 0.012), c: style.tie });
                add(anchor, { g: sphere(0.048, 10, 8), m: T(0, -0.27, 0.014, 0, 0, 0, 1, 1.3, 1), c });
            }
        } else {
            // 齊瀏海（妹妹頭、長直髮）：額頭前面一片圓弧
            const br = hatted ? R * 1.065 : R * 1.09;
            add('headShape', { g: sphere(br, 18, 6, Math.PI / 2 - 1.05, 2.1, hatted ? Math.PI * 0.08 : 0, Math.PI * (hatted ? 0.25 : 0.41)), c }, 'double');
            // 兩邊、後面和頭頂：一整片殼，前面空出臉（頭頂那一片也是它，不另外做，免得兩片殼交錯出鋸齒）
            const long = style.kind === 'long', from = hatted ? Math.PI * 0.25 : 0;
            add('headShape', { g: sphere(R * 1.11, 20, 12, Math.PI / 2 + 0.92, TAU - 1.84, from, Math.PI * (long ? 0.82 : 0.8) - from), m: T(0, -0.03, -0.01, 0, 0, 0, 1, 1.12, 1), c }, 'double');
            // 頭頂：殼前面空出臉的那個缺口一路尖到頭頂，跟瀏海的接縫在頭頂會露出一道「^」的頭皮。
            // 墊一片整圈的頭頂（瀏海那顆球再小一點：前面藏在瀏海下面、其他地方藏在殼下面）
            if (!hatted) add('headShape', { g: sphere(br - 0.006, 20, 5, 0, TAU, 0, Math.PI * 0.3), c });
            if (long) {
                G.hairBack.position.set(0, -0.12, -0.16);
                add('hairBack', { g: capsule(0.2, 0.14, 4, 12), m: T(0, -0.24, -0.06, 0, 0, 0, 1, 1, 0.36), c });
                for (const s of [-1, 1]) add('headShape', { g: capsule(0.046, 0.2, 3, 8), m: T(s * 0.235, -0.31, 0.1, 0.1, 0, s * 0.05, 1.15, 1, 0.8), c });      // 垂在胸前的兩撮
                // 髮夾：壓扁、貼著殼的外面（只露出一點點），從背後、四分之三看才不會凸出頭髮的輪廓
                const cx = 0.19, cy = 0.16, cz = Math.sqrt(R * R - cx * cx - cy * cy);
                // 那個位置在瀏海（br 的球）上、旁邊是殼的邊：貼著兩個裡面比較外面的那一層。壓扁之後半個厚度 0.008，露出 0.003
                const clipLift = hatted ? 0.02 : Math.max(br, shellDist(cx, cy, cz)) - R - 0.005;
                add('headShape', { g: capsule(0.016, 0.05, 3, 8), m: onHead(cx, cy, clipLift, 0.6, 1, 1, 0.5), c: style.clip });
            }
        }
        const fit = hat === 'feather' ? featherFit : hat === 'helmet' ? helmetFit : null;
        if (fit && b.headShape) {
            for (const kind of Object.keys(b.headShape)) for (const p of b.headShape[kind]) {
                const own = p.warp;
                p.warp = own ? (v, n) => { own(v, n); fit(v, n); } : fit;
            }
        }
        return b;
    }

    // 帽子
    function buildHat() {
        const { b, add } = bag(), h = spec('hat');
        if (!h.kind) return b;
        if (h.kind === 'cap') {
            const rr = R * 1.18;
            add('headShape', { g: sphere(rr, 18, 9, 0, TAU, 0, Math.PI / 2), m: T(0, 0.03, -0.015, -0.3), c: h.color }, 'double');
            // 帽舌：帽頂前緣（往後仰之後翹到 y≈0.14）跟帽舌中間原本空了一條，從正面看得到額頭；帽舌往上提到貼著帽頂的邊
            add('headShape', { g: cyl(0.21, 0.21, 0.02, 16, 1, false, -Math.PI / 2, Math.PI), m: T(0, 0.15, 0.2, 0.14, 0, 0, 1, 1, 0.95), c: shade(h.color, 0.9) });
            add('headShape', { g: sphere(0.028, 8, 6), m: T(0, 0.03 + rr * Math.cos(0.3), -0.015 - rr * Math.sin(0.3)), c: h.color });
        } else if (h.kind === 'helmet') {
            const rr = R * 1.2, th = Math.PI * 0.56, tilt = -0.4, base = T(0, 0.01, -0.01, tilt);
            add('headShape', { g: sphere(rr, 18, 10, 0, TAU, 0, th), m: base, c: h.color }, 'double');
            add('headShape', { g: torus(rr * Math.sin(th), 0.022, 6, 24), m: mul(base, T(0, rr * Math.cos(th), 0, Math.PI / 2)), c: shade(h.color, 0.85) });
            // 護目鏡：一條帶子繞一圈，前面兩個鏡片
            const band = 1.2;
            add('headShape', { g: torus(rr * Math.sin(band) + 0.006, 0.02, 5, 24), m: mul(base, T(0, rr * Math.cos(band), 0, Math.PI / 2)), c: h.band });
            for (const s of [-1, 1]) {
                const ang = s * 0.32, d = rr + 0.012;
                const at = mul(base, T(d * Math.sin(band) * Math.sin(ang), d * Math.cos(band), d * Math.sin(band) * Math.cos(ang), band, ang, 0));      // local y 朝外
                add('headShape', { g: cyl(0.068, 0.068, 0.04, 14), m: mul(at, T(0, 0.012, 0, 0)), c: h.lens });
                add('headShape', { g: torus(0.068, 0.014, 5, 16), m: mul(at, T(0, 0.032, 0, Math.PI / 2)), c: h.rim });
            }
        } else if (h.kind === 'feather') {
            add('headShape', { g: cyl(0.345, 0.48, 0.05, 22), m: T(0, 0.1, -0.01, 0.06), c: h.color });
            const base = 0.12, height = 0.4;
            add('headShape', { g: cyl(0.05, 0.345, height, 16, 6), m: T(0, base + height / 2, -0.02), c: h.color,
                warp(v) { const k = clamp((v.y - base) / height, 0, 1); v.z -= 0.17 * k * k * k; v.x += 0.05 * k * k; } });
            // 帽帶跟帽簷一樣往前傾 0.06：帽簷前面比較低，帽帶沒跟著傾的話中間空出一條，看得到後面額頭的膚色
            add('headShape', { g: cyl(0.333, 0.348, 0.06, 18), m: T(0, base + 0.032, -0.02, 0.06), c: h.band });
            add('headShape', { g: sphere(0.062, 10, 8), m: T(0.27, 0.33, 0.0, 0.2, 0, -0.55, 0.42, 2.3, 0.18), c: h.feather });
            add('headShape', { g: capsule(0.006, 0.22, 2, 5), m: T(0.268, 0.32, 0.012, 0.2, 0, -0.55), c: h.quill });
        } else if (h.kind === 'safari') {
            add('headShape', { g: sphere(R * 1.19, 18, 9, 0, TAU, 0, Math.PI / 2), m: T(0, 0.08, -0.01, 0, 0, 0, 1, 0.88, 1), c: h.color }, 'double');
            add('headShape', { g: cyl(0.36, 0.52, 0.05, 24), m: T(0, 0.075, -0.01), c: shade(h.color, 0.95) });
            add('headShape', { g: cyl(0.371, 0.371, 0.07, 22), m: T(0, 0.12, -0.01), c: h.band });
        }
        return b;
    }

    // 身體（上衣的身體那一段＋脖子）
    function torsoShape(t) {
        const kind = t.kind;
        // 下襬要比那個高度的裙子、褲頭寬，不然兩個多邊形交錯的地方會露出一排鋸齒
        if (kind === 'tunic') return { rt: 0.114, rb: 0.2, y0: -0.1, y1: 0.19 };
        if (kind === 'hoodie') return { rt: 0.12, rb: 0.158, y0: -0.03, y1: 0.19 };
        if (kind === 'shirt' || kind === 'stripe') return { rt: 0.114, rb: 0.152, y0: -0.03, y1: 0.19 };
        return { rt: 0.112, rb: 0.145, y0: -0.02, y1: 0.19 };
    }
    function buildTorso() {
        const { b, add } = bag(), t = spec('top'), skin = skinColor(), sh = torsoShape(t);
        const { rt, rb, y0, y1 } = sh, height = y1 - y0;
        const rf = y => rb + (rt - rb) * clamp((y - y0) / height, 0, 1);
        // 貼在身體表面的東西：x 當成繞著身體走的弧長，z＝離表面多高
        const wrapN = (v, n) => { const r = rf(v.y), a = v.x / r, rad = r + v.z, nx = n.x, nz = n.z; v.x = rad * Math.sin(a); v.z = rad * Math.cos(a); n.x = nx * Math.cos(a) + nz * Math.sin(a); n.z = -nx * Math.sin(a) + nz * Math.cos(a); };
        const decal = (g, x, y, lift, c, rz) => add('torso', { g, m: T(x, y, lift, 0, 0, rz || 0), c, warp: wrapN });
        add('torso', { g: cyl(0.05, 0.056, 0.1, 10), m: T(0, 0.22, 0), c: skin });
        const bodyColor = t.body;
        if (t.kind === 'stripe') {
            const bands = t.bands, step = height / bands;
            const band = y => (Math.floor((y - y0) / step) % 2 === 0 ? t.body : t.stripe);
            add('torso', { g: cyl(rt, rb, height, 16, bands), m: T(0, (y0 + y1) / 2, 0), face: (x, y) => band(clamp(y, y0, y1 - 0.001)) });
            add('torso', { g: sphere(rt, 16, 6, 0, TAU, 0, Math.PI / 2), m: T(0, y1, 0, 0, 0, 0, 1, 0.5, 1), c: band(y1 - 0.001) });
        } else {
            add('torso', { g: cyl(rt, rb, height, 16, 1), m: T(0, (y0 + y1) / 2, 0), c: bodyColor });
            add('torso', { g: sphere(rt, 16, 6, 0, TAU, 0, Math.PI / 2), m: T(0, y1, 0, 0, 0, 0, 1, 0.5, 1), c: bodyColor });
        }
        // 領口那一圈（貼著肩膀上面、頭的下緣）
        const neckRing = (c, tube) => add('torso', { g: torus(0.07, tube || 0.012, 5, 16), m: T(0, 0.232, 0.004, Math.PI / 2), c });
        // （星星衣的領口在這裡做；胸前的星星在下面那一串的 star 分支——以前跟這一行接在同一串 else if 裡，星星永遠做不到）
        if (t.kind === 'tee' || t.kind === 'star') neckRing(shade(bodyColor, 0.9));
        if (t.kind === 'tee') { /* 素色 */ }
        else if (t.kind === 'stripe') neckRing(t.body);
        else if (t.kind === 'hoodie') {
            neckRing(t.body, 0.03);
            add('torso', { g: sphere(0.1, 12, 8), m: T(0, 0.215, -0.085, 0, 0, 0, 1.15, 0.6, 0.7), c: t.trim });      // 背後的帽子
            add('torso', { g: cyl(rb + 0.004, rb + 0.004, 0.035, 16), m: T(0, y0 + 0.017, 0), c: t.trim });
            decal(box(0.15, 0.075, 0.02), 0, 0.03, 0.006, t.trim);                                                   // 前面的大口袋
            for (const s of [-1, 1]) {
                decal(capsule(0.006, 0.065, 2, 5), s * 0.028, 0.155, 0.004, t.string);
                decal(sphere(0.011, 6, 5), s * 0.028, 0.115, 0.008, t.string);
            }
        } else if (t.kind === 'vest') {
            neckRing(t.under);
            decal(box(0.05, 0.2, 0.01), 0, 0.09, 0.002, t.under);                                                   // 前面打開的地方露出 T 恤
            decal(box(0.008, 0.2, 0.01), 0, 0.09, 0.006, shade(t.body, 0.8));                                       // 拉鍊
            for (const s of [-1, 1]) {
                decal(box(0.058, 0.046, 0.014), s * 0.062, 0.118, 0.004, t.pocket);
                decal(box(0.062, 0.018, 0.016), s * 0.062, 0.146, 0.006, shade(t.pocket, 0.88));
                decal(box(0.062, 0.05, 0.014), s * 0.068, 0.025, 0.004, t.pocket);
            }
            decal(torus(0.014, 0.004, 4, 10), 0.075, 0.185, 0.006, t.ring);
        } else if (t.kind === 'star') {
            const shape = new THREE.Shape();
            for (let i = 0; i < 10; i++) {
                const r = i % 2 ? 0.024 : 0.056, a = Math.PI / 2 + i * Math.PI / 5;
                if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            decal(new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false }), 0, 0.095, 0.001, t.star);
        } else if (t.kind === 'polo') {
            neckRing(t.collar, 0.014);
            for (const s of [-1, 1]) {
                add('torso', { g: box(0.055, 0.04, 0.012), m: T(s * 0.034, 0.214, 0.088, -0.75, 0, s * 0.45), c: t.collar });
                decal(box(0.03, 0.235, 0.012), s * 0.075, 0.075, 0.004, t.strap);                                   // 背包的背帶
                decal(box(0.036, 0.026, 0.016), s * 0.075, 0.12, 0.008, t.buckle);
                add('torso', { g: box(0.03, 0.2, 0.012), m: T(s * 0.075, 0.09, -rf(0.09) - 0.004), c: t.strap });
            }
            add('torso', { g: box(0.18, 0.18, 0.075), m: T(0, 0.08, -rf(0.08) - 0.04), c: t.strap });              // 背包
            add('torso', { g: box(0.185, 0.07, 0.08), m: T(0, 0.15, -rf(0.08) - 0.042), c: shade(t.strap, 1.15) });
        } else if (t.kind === 'tunic') {
            for (let i = 0; i < 5; i++) {
                const a = (i - 2) * 0.55;
                add('torso', { g: sphere(0.034, 8, 6), m: T(Math.sin(a) * 0.075, 0.226 - Math.abs(i - 2) * 0.004, Math.cos(a) * 0.075 + 0.006, -0.5, a, 0, 1, 0.75, 0.45), c: t.collar });
            }
            add('torso', { g: cyl(rf(0) + 0.006, rf(0) + 0.006, 0.032, 16), m: T(0, 0, 0), c: t.belt });
            decal(box(0.05, 0.04, 0.012), 0, 0, 0.007, t.buckle);
            decal(box(0.028, 0.02, 0.012), 0, 0, 0.011, t.belt);
        } else if (t.kind === 'shirt') {
            neckRing(t.body, 0.012);
            for (const s of [-1, 1]) add('torso', { g: box(0.05, 0.036, 0.012), m: T(s * 0.03, 0.214, 0.09, -0.75, 0, s * 0.5), c: shade(t.body, 1.08) });
            decal(box(0.006, 0.22, 0.008), 0, 0.075, 0.003, t.cuff);
            for (let i = 0; i < 4; i++) decal(sphere(0.011, 8, 6), 0.012, 0.165 - i * 0.05, 0.004, t.button);
            // 胸口的齒輪
            add('torso', { g: cyl(0.022, 0.022, 0.008, 12), m: T(0.06, 0.125, 0.006, Math.PI / 2), c: t.button, warp: wrapN });
            for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4;
                decal(box(0.012, 0.012, 0.008), 0.06 + Math.cos(a) * 0.026, 0.125 + Math.sin(a) * 0.026, 0.006, t.button, a);
            }
            decal(cyl(0.008, 0.008, 0.01, 8), 0.06, 0.125, 0.011, shade(t.body, 0.8));
        }
        return b;
    }

    // 手：上臂（肩膀＋袖子）、前臂（手肘以下＋手）
    function buildArms() {
        const { b, add } = bag(), t = spec('top'), skin = skinColor(), long = t.sleeve === 'long';
        const cuff = t.cuff || shade(t.body, 0.88);
        // 條紋：袖子用切成好幾段的圓柱，每一段一個顏色（膠囊中間只有一段，切不出橫條）
        const ROW = 0.03;
        // 肩膀那顆球的頂（肩膀關節以上）一律是衣服的底色，跟身體最上面那一圈接起來：原本負數取餘數（-2 % 2 是 -0，=== 0 成立）
        // 讓球頂那一小撮變成淺色，三角形一個一個照中心點上色，看起來像一顆放射狀的星芒
        const stripe = t.kind === 'stripe' ? (x, y) => { const i = Math.floor((-y + ROW * 0.5) / ROW); return i >= 0 && i % 2 === 0 ? t.stripe : t.body; } : null;
        // 探險背心沒有袖子：看到的袖子是裡面那件 T 恤的（under）
        const cloth = (piece) => (stripe ? Object.assign(piece, { face: stripe }) : Object.assign(piece, { c: t.under || t.body }));
        for (const s of ['L', 'R']) {
            const up = 'armUp' + s, fore = 'fore' + s;
            add(up, cloth({ g: sphere(0.054, 12, 9), m: T(0, 0, 0) }));
            if (long && stripe) {
                add(up, cloth({ g: cyl(0.049, 0.047, ROW * 4, 12, 4, true), m: T(0, -ROW * 2 + ROW * 0.5, 0) }));
                add(up, cloth({ g: sphere(0.047, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), m: T(0, -ROW * 3.5, 0) }));
                const foreStripe = (x, y) => (Math.floor(-y / ROW) % 2 === 0 ? t.body : t.stripe);
                add(fore, { g: sphere(0.045, 12, 6, 0, TAU, 0, Math.PI / 2), m: T(0, 0, 0), c: t.stripe });
                add(fore, { g: cyl(0.045, 0.044, ROW * 3, 12, 3, true), m: T(0, -ROW * 1.5, 0), face: foreStripe });
                add(fore, { g: cyl(0.047, 0.049, 0.028, 12), m: T(0, -0.085, 0), c: cuff });
            } else if (long) {
                add(up, cloth({ g: capsule(0.047, 0.08, 3, 10), m: T(0, -0.065, 0) }));
                add(fore, cloth({ g: capsule(0.044, 0.05, 3, 10), m: T(0, -0.035, 0) }));
                add(fore, { g: cyl(0.047, 0.049, 0.028, 12), m: T(0, -0.085, 0), c: cuff });
            } else {
                add(up, cloth({ g: cyl(0.056, 0.06, 0.085, 12), m: T(0, -0.035, 0) }));
                if (t.cuff) add(up, { g: cyl(0.061, 0.061, 0.018, 12), m: T(0, -0.075, 0), c: t.cuff });
                add(up, { g: capsule(0.039, 0.07, 3, 10), m: T(0, -0.085, 0), c: skin });
                add(fore, { g: capsule(0.037, 0.06, 3, 10), m: T(0, -0.04, 0), c: skin });
            }
            add(fore, { g: sphere(0.05, 12, 9), m: T(0, -0.122, 0.004, 0, 0, 0, 0.92, 1, 0.82), c: skin });
        }
        return b;
    }

    // 裙子從哪裡開始飄（skirtPivot 裡的高度，往下是負的）：牛仔裙＝褲頭下緣再下面一點；百褶裙＝短上衣下襬再下面一點（世界 0.346）
    const skirtFrom = bt => (bt.waist ? BAND_Y - SKIRT_TOP - 0.018 : 0.346 - HIP - SKIRT_TOP);
    // 下身：裙子掛在 skirtPivot（會飄），短褲的褲身和褲頭在 shortsPivot；短褲的褲管在腿上（buildLegs）
    function buildBottom() {
        const { b, add } = bag(), bt = spec('bottom');
        if (bt.kind === 'skirt') {
            const top = 0.11, h = SKIRT_TOP - bt.hem, n = 20, step = TAU / n;
            const angle = (x, z) => { let a = Math.atan2(x, z); if (a < 0) a += TAU; return a; };
            const r = y => top + (bt.flare - top) * clamp(-y / h, 0, 1);
            // 裙子布分兩段：腰那一段（不會飄）、下面那一段（會飄，切兩段），交界剛好在 skirtFrom（flareSkirt 從那裡開始動）
            const from = skirtFrom(bt);
            for (const [y0, y1, rows] of [[0, from, 1], [from, -h, 2]]) {
                const piece = { g: cyl(r(y0), r(y1), y0 - y1, n, rows, true), m: T(0, (y0 + y1) / 2, 0) };
                if (bt.pleats) {
                    piece.warp = v => {
                        const i = Math.round(angle(v.x, v.z) / step) % n, k = clamp(-v.y / h, 0, 1);
                        if (i % 2) { v.x *= 1 + 0.08 * k; v.z *= 1 + 0.08 * k; }
                    };
                    piece.face = (x, y, z) => (Math.floor(angle(x, z) / step) % 2 ? shade(bt.color, 0.9) : bt.color);
                } else piece.c = bt.color;
                add('skirtPivot', piece, 'double');
            }
            if (bt.waist) {
                // 有褲頭的（牛仔裙）：褲頭和釦子放在上衣下襬的下面（BAND_Y），整條看得到；原本在裙子最上面，被上衣蓋住只剩釦子
                const wy = BAND_Y - SKIRT_TOP, bh = 0.028;
                add('skirtPivot', { g: cyl(r(wy + bh / 2) + 0.004, r(wy - bh / 2) + 0.004, bh, n), m: T(0, wy, 0), c: bt.waist });
                // 釦子壓扁、貼著褲頭（凸出去 0.008），跟褲頭一起露出來、一起被蓋住
                if (bt.button) add('skirtPivot', { g: sphere(0.012, 8, 6), m: T(0, wy, r(wy) + 0.0055, 0, 0, 0, 1, 1, 0.55), c: bt.button });
            } else add('skirtPivot', { g: cyl(top + 0.004, top + 0.004, 0.028, n), m: T(0, -0.012, 0), c: shade(bt.color, 0.92) });
            if (bt.button) add('skirtPivot', { g: box(0.006, 0.075, 0.006), m: T(0.012, -0.07, top + 0.022, -0.27), c: shade(bt.color, 0.82) });
        } else {
            add('shortsPivot', { g: cyl(0.127, 0.148, 0.16, 16), m: T(0, 0.055, 0), c: bt.color });
            // 皮帶／褲頭放在上衣下襬的下面（BAND_Y），整條連釦子都看得到；原本在短褲最上面，被上衣蓋住，只剩釦子浮在衣服外面
            const r = y => 0.148 + (0.127 - 0.148) * (y + 0.025) / 0.16, wy = BAND_Y;
            if (bt.belt) {
                const rb = r(wy) + 0.004;
                add('shortsPivot', { g: cyl(r(wy + 0.015) + 0.004, r(wy - 0.015) + 0.004, 0.03, 16), m: T(0, wy, 0), c: bt.belt });
                add('shortsPivot', { g: box(0.045, 0.034, 0.012), m: T(0, wy, rb + 0.003), c: bt.buckle });
                add('shortsPivot', { g: box(0.024, 0.016, 0.012), m: T(0, wy, rb + 0.007), c: bt.belt });
            } else {
                add('shortsPivot', { g: cyl(r(wy + 0.013) + 0.004, r(wy - 0.013) + 0.004, 0.026, 16), m: T(0, wy, 0), c: shade(bt.color, 1.12) });
                add('shortsPivot', { g: sphere(0.012, 8, 6), m: T(0, wy, r(wy) + 0.0055, 0, 0, 0, 1, 1, 0.55), c: 0xC9A45C });
            }
        }
        return b;
    }

    // 腿：皮膚、短褲的褲管、襪子和鞋
    function buildLegs() {
        const { b, add } = bag(), skin = skinColor(), bt = spec('bottom'), sh = spec('shoes');
        for (const s of ['L', 'R']) {
            const a = 'leg' + s;
            add(a, { g: capsule(0.05, 0.19, 3, 10), m: T(0, -0.135, 0), c: skin });
            if (bt.kind === 'shorts') {
                add(a, { g: cyl(0.071, 0.076, 0.115, 12), m: T(0, -0.045, 0), c: bt.color });
                if (bt.cuff) add(a, { g: cyl(0.081, 0.081, 0.032, 12), m: T(0, -0.094, 0), c: bt.cuff });
            }
            const foot = { g: sphere(0.073, 14, 10), m: T(0, -0.256, 0.03, 0, 0, 0, 1, 0.6, 1.4), c: sh.color };
            const sole = { g: cyl(0.075, 0.075, 0.022, 14), m: T(0, -0.289, 0.032, 0, 0, 0, 1, 1, 1.42), c: sh.sole };
            if (sh.kind === 'sneaker') {
                add(a, { g: cyl(0.055, 0.054, 0.075, 12), m: T(0, -0.205, 0), c: sh.sock });
                add(a, foot);
                add(a, sole);
                for (let i = 0; i < 2; i++) add(a, { g: capsule(0.007, 0.03, 2, 5), m: T(0, -0.222 - i * 0.004, 0.05 + i * 0.022, 0, 0, Math.PI / 2), c: sh.sole });
            } else if (sh.kind === 'boots') {
                add(a, { g: cyl(0.062, 0.065, 0.1, 12), m: T(0, -0.215, 0.004), c: sh.color });
                add(a, { g: torus(0.058, 0.014, 5, 14), m: T(0, -0.163, 0.004, Math.PI / 2), c: sh.sock });
                add(a, foot);
                add(a, sole);
                for (let i = 0; i < 3; i++) add(a, { g: box(0.04, 0.008, 0.01), m: T(0, -0.185 - i * 0.025, 0.066), c: sh.lace });
            } else {
                add(a, { g: cyl(0.064, 0.069, 0.15, 12), m: T(0, -0.2, 0.004), c: sh.color });
                add(a, { g: torus(0.06, 0.013, 5, 14), m: T(0, -0.124, 0.004, Math.PI / 2), c: sh.sock });
                add(a, foot);
                add(a, sole);
            }
        }
        return b;
    }

    // 表情：每一種眼睛、每一種嘴各一個小 mesh（不跟著造型變，做一次）
    // 2026-12-26 S1b 臉加料：常駐的眉毛四種（同時只開一組，多 1 個 draw call）、open／wide 外上角兩根睫毛（合進眼睛的 mesh）、
    // 大亮點加大、眼珠下半一片稍亮的月牙、笑的嘴線粗一點；眼睛全部掛在 eyeRig（看旁邊用）
    const faceMeshes = { eyes: {}, mouth: {}, brows: {} };
    function buildFace() {
        const faceMesh = (kind, name, pieces, parent) => {
            const mesh = new THREE.Mesh(merge(pieces), mats.face);
            mesh.name = kind + '_' + name;
            mesh.frustumCulled = false;
            mesh.visible = false;
            (parent || G.headShape).add(mesh);
            faceMeshes[kind][name] = mesh;
        };
        const EX = 0.105, EY = -0.012, BROW_Y = 0.064;
        // 亮點：壓扁、貼著黑眼珠的表面（只高出一點點）。原本是整顆小球浮在眼睛前面 0.01 多，側面看會跑到臉的輪廓外面
        const EYE_LIFT = -0.006, GLINT_Z = 0.3, GLINT_OUT = 0.0012;
        // c＝顏色（沒給是白）、out＝高出眼珠表面多少（月牙比亮點低，亮點才蓋在上面）、sx／sy＝扁的比例
        const glint = (s, r, sy, dx, dy, gr, ws, hs, c, out, gsx, gsy) => {
            const ax = r * 0.82, ay = r * sy, az = r * 0.32;
            const onEye = az * Math.sqrt(Math.max(0, 1 - (dx / ax) * (dx / ax) - (dy / ay) * (dy / ay)));      // 眼珠在那一點高出眼珠中心多少
            const sag = (dx * dx + dy * dy) / (2 * R);                                                         // 頭是圓的：離開眼珠中心那一點，頭的表面低一點
            return { g: sphere(gr, ws, hs), m: onHead(s * EX + dx, EY + dy, EYE_LIFT + onEye + sag + (out === undefined ? GLINT_OUT : out) - gr * GLINT_Z, 0, gsx || 1, gsy || 1, GLINT_Z), c: c === undefined ? WHITE : c };
        };
        const eyes = (r, sy, lashes) => {
            const out = [];
            for (const s of [-1, 1]) {
                out.push({ g: sphere(r, 12, 10), m: onHead(s * EX, EY, EYE_LIFT, 0, 0.82, sy, 0.32), c: DARK });
                out.push(glint(s, r, sy, 0, -r * sy * 0.5, r * 0.5, 8, 4, 0x5A3A46, 0.0004, 1.25, 0.5));      // 下半的月牙
                out.push(glint(s, r, sy, 0.013, r * 0.55, r * 0.38, 8, 6));
                out.push(glint(s, r, sy, -0.012, -r * 0.5, r * 0.15, 6, 5));
                if (lashes) {
                    // 外上角兩根：從眼睛的邊往外上撇（s＝1 是畫面右邊那一隻，外面是 +x）
                    const ax = r * 0.82, ay = r * sy;
                    for (const a of [0.5, 0.95]) {
                        const ex = s * ax * Math.cos(a) * 0.96, ey = ay * Math.sin(a) * 0.96, L = 0.025;
                        const dx = s * Math.cos(a + 0.15), dy = Math.sin(a + 0.15);
                        out.push({ g: capsule(0.005, L, 1, 4), m: onHead(s * EX + ex + dx * L * 0.55, EY + ey + dy * L * 0.55, 0.001, Math.atan2(-dx, dy)), c: DARK });
                    }
                }
            }
            return out;
        };
        faceMesh('eyes', 'open', eyes(0.046, 1.28, true), G.eyeRig);
        faceMesh('eyes', 'wide', eyes(0.052, 1.32, true), G.eyeRig);
        const arcs = (rz, dy) => [-1, 1].map(s => ({ g: torus(0.033, 0.0095, 4, 10, Math.PI), m: onHead(s * EX, EY + dy, 0.002, rz), c: DARK }));
        faceMesh('eyes', 'happy', arcs(0, -0.02), G.eyeRig);      // ∩：笑瞇眼
        faceMesh('eyes', 'closed', arcs(Math.PI, 0.012), G.eyeRig);      // ∪：閉眼（眨眼）
        // 難過：眼睛小一點（眉毛搬到 brows 的 sad）
        faceMesh('eyes', 'sad', eyes(0.04, 1.15, false), G.eyeRig);
        // 眉毛：兩條深色小膠囊；rz＝π/2 − s·δ 是外端往下（δ 負的是外端往上）
        const brow = (x, y, tiltL, tiltR, yR) => [-1, 1].map(s => ({ g: capsule(0.0075, 0.042, 2, 5), m: onHead(s * x, s > 0 && yR !== undefined ? yR : y, 0.004, Math.PI / 2 - s * (s < 0 ? tiltL : tiltR)), c: DARK }));
        // 高度比方案的（0.075／0.09）低一點：辮子的瀏海蓋到眼睛上緣（0.047）再上面一點，0.075 整條藏在頭髮底下
        faceMesh('brows', 'soft', brow(0.105, BROW_Y, 0.12, 0.12));
        faceMesh('brows', 'up', brow(0.105, BROW_Y + 0.01, 0.05, 0.05));
        faceMesh('brows', 'sad', brow(0.1, BROW_Y - 0.004, 0.38, 0.38));
        faceMesh('brows', 'focus', brow(0.105, BROW_Y, 0, -0.2, BROW_Y + 0.01));      // 想一想：左平、右邊往上挑
        const MY = -0.112;
        const arc = (L, center, r, y, tube) => ({ g: torus(r, tube || 0.008, 4, 10, L), m: onHead(0, y, 0.002, center - L / 2), c: MOUTH });
        faceMesh('mouth', 'smile', [arc(Math.PI * 0.7, -Math.PI / 2, 0.034, MY + 0.03, 0.0095)]);
        faceMesh('mouth', 'sad', [arc(Math.PI * 0.6, Math.PI / 2, 0.028, MY - 0.03)]);
        faceMesh('mouth', 'flat', [{ g: capsule(0.007, 0.036, 2, 5), m: onHead(0, MY, 0.003, Math.PI / 2), c: MOUTH }]);
        faceMesh('mouth', 'o', [{ g: new THREE.CircleGeometry(0.022, 14), m: onHead(0, MY - 0.004, 0.004, 0, 1, 1.25, 1), c: MOUTH_IN }]);
        faceMesh('mouth', 'open', [
            { g: new THREE.CircleGeometry(0.044, 14, Math.PI, Math.PI), m: onHead(0, MY + 0.012, 0.004), c: MOUTH_IN },
            { g: new THREE.CircleGeometry(0.02, 10, Math.PI, Math.PI), m: onHead(0, MY - 0.014, 0.0055, 0, 1.15, 0.9, 1), c: TONGUE }
        ]);
    }
    // 眼睛 → 眉毛（setFace 沒給第三個參數時照這張表挑）
    const BROWS_OF = { open: 'soft', closed: 'soft', happy: 'soft', wide: 'up', sad: 'sad' };

    // ---------- 哪一部分看哪幾類（只有那幾類變了才重做） ----------
    const PARTS = {
        head: { deps: ['skin'], build: buildHead },
        hair: { deps: ['hair', 'hairColor', 'hat'], build: buildHair },
        hat: { deps: ['hat'], build: buildHat },
        torso: { deps: ['top', 'skin'], build: buildTorso },
        arms: { deps: ['top', 'skin'], build: buildArms },
        bottom: { deps: ['bottom'], build: buildBottom },
        legs: { deps: ['skin', 'bottom', 'shoes'], build: buildLegs }
    };
    const built = {};      // 部分 → { key, meshes }
    const counts = { builds: 0 };
    function clearPart(name) {
        const p = built[name];
        if (!p) return;
        for (const m of p.meshes) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); }
        delete built[name];
    }
    function buildPart(name) {
        const def = PARTS[name], key = def.deps.map(d => look[d]).join('|');
        if (built[name] && built[name].key === key) return false;
        clearPart(name);
        const result = def.build(), meshes = [];
        for (const anchor of Object.keys(result)) {
            for (const kind of Object.keys(result[anchor])) {
                const mesh = new THREE.Mesh(merge(result[anchor][kind]), mats[kind]);
                mesh.name = name + ':' + anchor + (kind === 'double' ? ':2' : '');
                mesh.frustumCulled = false;      // 地面彎曲之後位置跟原本的不一樣，不能照原本的位置判斷看不看得到
                G[anchor].add(mesh);
                meshes.push(mesh);
            }
        }
        built[name] = { key, meshes };
        counts.builds++;
        return true;
    }
    let topY = 1.25;
    function measureTop() {
        let max = R;
        for (const name of ['head', 'hair', 'hat']) {
            if (!built[name]) continue;
            for (const m of built[name].meshes) if (m.parent === G.headShape && m.geometry.boundingBox) max = Math.max(max, m.geometry.boundingBox.max.y);
        }
        topY = HIP + WAIST + NECK + HEAD_C + max * HEAD_SCALE[1];
    }
    // 裙子飄起來：原本是整個 skirtPivot 放大（腰也跟著變寬），走路時（飄 0.11～0.16）、跳、轉圈（到 0.25）裙子的上緣
    // 從上衣下襬裡面撐出來，下襬跟裙子交錯成一排鋸齒，牛仔裙的褲頭也被撐出長版上衣外面。
    // 改成只動裙子布那一片的頂點：腰（上衣下襬會碰到的高度以上、牛仔裙是褲頭以上）不動，越往下飄越多，到裙襬跟原本一樣
    let skirtCloth = null;      // { attr, rest, w, flare }
    // 換了裙子或上衣都要重算（長版上衣下襬在世界 0.30，裙子要從那裡再下面才開始飄）
    function setupSkirt() {
        const bt = spec('bottom');
        const mesh = bt.kind === 'skirt' && built.bottom ? built.bottom.meshes.filter(m => m.parent === G.skirtPivot && m.material === mats.double)[0] : null;
        if (!mesh) { skirtCloth = null; return; }
        const attr = mesh.geometry.attributes.position;
        const rest = skirtCloth && skirtCloth.attr === attr ? skirtCloth.rest : attr.array.slice();      // 同一片布：用原本沒飄的位置
        // 上衣的下襬往前彎、往旁邊歪的時候最低到哪（skirtPivot 裡的高度），再留一點
        const hem = HIP + WAIST + torsoShape(spec('top')).y0 - 0.024 - HIP - SKIRT_TOP;
        const h = SKIRT_TOP - bt.hem, from = Math.min(skirtFrom(bt), hem), w = new Float32Array(attr.count);
        for (let i = 0; i < attr.count; i++) w[i] = clamp((from - rest[i * 3 + 1]) / (from + h), 0, 1);
        skirtCloth = { attr, rest, w, flare: NaN, sway: 0 };      // NaN：下一次 update 一定重擺
    }
    // f＝飄多少（裙襬放大的比例）、sway＝走路時裙襬前後擺的角度（原本是整個 skirtPivot 轉，腰也跟著動；改成越下面擺越多）
    function flareSkirt(f, sway) {
        const c = skirtCloth;
        if (!c || (Math.abs(f - c.flare) < 1e-5 && Math.abs(sway - c.sway) < 1e-5)) return;
        c.flare = f; c.sway = sway;
        const a = c.attr.array, rest = c.rest, w = c.w, sn = Math.sin(sway), cs = Math.cos(sway);
        for (let i = 0; i < w.length; i++) {
            const k = f * w[i], j = i * 3;
            const x = rest[j] * (1 + k), y = rest[j + 1] * (1 - k * 0.3), z = rest[j + 2] * (1 + k);
            // 繞腰（skirtPivot 的原點）轉 sway×w：跟原本整片轉同一個方向，到裙襬剛好是原本的角度
            const s1 = sn * w[i], c1 = 1 + (cs - 1) * w[i];
            a[j] = x; a[j + 1] = y * c1 - z * s1; a[j + 2] = y * s1 + z * c1;
        }
        c.attr.needsUpdate = true;
    }
    // 短褲的褲身跟著身體彎：shortsPivot 繞腿的關節（hips 的原點）轉，torso 繞腰（hips 裡高 WAIST）轉，轉的角度一樣、軸心差 WAIST。
    // 兩個轉法差一個平移 (I−R)·(0, −WAIST, 0)：往前彎 0.1 的時候，褲身整片比上衣往前多跑 0.01，
    // 短上衣（T 恤這類，下襬半徑 0.145）在褲身頂（世界 0.435）那一圈只比褲身寬 0.009，褲身的上緣就從上衣前面穿出來一條。
    // 所以褲身的每一個點照高度混兩個軸心：上緣（上衣蓋得到的高度）跟 torso 完全同一個轉法，下緣還是繞腿的關節（褲管的頂才不會露出來）。
    const SHORTS_LOW = -0.025, SHORTS_HIGH = 0.07;      // 褲身下緣（hips 裡的高度）→ 0；最低的短上衣下襬（襯衫、運動衫 0.07）以上 → 1
    let shortsCloth = null;      // { attr, rest, w, dx, dy, dz }
    function setupShorts() {
        const mesh = spec('bottom').kind === 'shorts' && built.bottom ? built.bottom.meshes.filter(m => m.parent === G.shortsPivot)[0] : null;
        if (!mesh) { shortsCloth = null; return; }
        const attr = mesh.geometry.attributes.position, rest = attr.array.slice(), w = new Float32Array(attr.count);
        for (let i = 0; i < attr.count; i++) w[i] = clamp((rest[i * 3 + 1] - SHORTS_LOW) / (SHORTS_HIGH - SHORTS_LOW), 0, 1);
        shortsCloth = { attr, rest, w, dx: NaN, dy: NaN, dz: NaN };
    }
    const SQ = new THREE.Quaternion(), SV = new THREE.Vector3();
    // shortsPivot 的 rotation 擺好之後叫：權重 w 的點要擺在 R(p − w·c) + w·c（c＝腰），換回 shortsPivot 自己的座標是 p + w·(R⁻¹c − c)
    function bendShorts() {
        const c = shortsCloth;
        if (!c) return;
        SQ.setFromEuler(G.shortsPivot.rotation).invert();
        SV.set(0, WAIST, 0).applyQuaternion(SQ);
        const dx = SV.x, dy = SV.y - WAIST, dz = SV.z;
        if (Math.abs(dx - c.dx) < 1e-7 && Math.abs(dy - c.dy) < 1e-7 && Math.abs(dz - c.dz) < 1e-7) return;
        c.dx = dx; c.dy = dy; c.dz = dz;
        const a = c.attr.array, rest = c.rest, w = c.w;
        for (let i = 0; i < w.length; i++) {
            const j = i * 3, k = w[i];
            a[j] = rest[j] + k * dx; a[j + 1] = rest[j + 1] + k * dy; a[j + 2] = rest[j + 2] + k * dz;
        }
        c.attr.needsUpdate = true;
    }
    function rebuild() {
        let changed = [];
        for (const name of Object.keys(PARTS)) if (buildPart(name)) changed.push(name);
        if (changed.indexOf('bottom') >= 0) setupShorts();
        if (changed.indexOf('bottom') >= 0 || changed.indexOf('torso') >= 0) setupSkirt();
        measureTop();
        return changed;
    }

    // 影子
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20).rotateX(-Math.PI / 2), mats.shadow);
    shadow.position.y = 0.004;
    shadow.scale.z = 0.72;
    shadow.frustumCulled = false;
    shadow.renderOrder = -1;
    root.add(shadow);

    buildFace();
    rebuild();

    // ---------- 動起來 ----------
    let disposed = false;      // dispose() 叫過了沒
    const pose = REST_POSE();
    const st = {
        t: 0, action: null, actionTime: 0, loop: false, eyes: 'open', mouth: 'smile',
        blink: 0, nextBlink: 1.5 + Math.random() * 2,
        fidget: null, nextFidget: 4 + Math.random() * 4,
        y: 0, vy: 0, spin: 0, lastSpin: 0, spinSpeed: 0,
        phase: 0, moveY: 0, bodyY: 0, bodySpin: 0, recover: null,
        dangle: { x: 0, vx: 0, z: 0, vz: 0 }, flare: { v: 0, s: 0 }, counts: { blinks: 0, plays: 0, fidgets: 0, lands: 0 },
        // S1c：sq＝壓扁的底（順順跟上的那一份，pose.squash＝它＋落地的那一下）；land＝落地壓扁還剩幾秒；air＝動作把人帶離地面了沒；
        // spring＝手前後擺、頭歪的彈簧（停下來會多擺一點）；look＝眼睛往旁邊看多少（-1～1）；turn＝這一幀轉身多快（弧度／秒）
        sq: 0, land: 0, air: false, jump: 0, look: 0, lookTarget: 0, turn: 0, brows: 'soft',
        // S2：carry＝頂在頭上的份量（0～1，每秒 CARRY_RATE 追 carryTarget）
        carry: 0, carryTarget: 0,
        spring: { armL: { x: 0, v: 0 }, armR: { x: 0, v: 0 }, head: { x: 0, v: 0 } }
    };
    const LAND_TIME = 0.12, LAND_SQUASH = 0.06, SQUASH_MIN = -0.02, SQUASH_MAX = 0.07;
    const SPRING_K = 60, SPRING_D = 7;          // 手擺、頭歪的彈簧：剛性、阻尼（停下來多擺一點再停）
    const LOOK_ANGLE = 0.04;                    // 眼睛看旁邊：eyeRig 繞頭的中心轉多少（約等於橫移 0.012）
    const POSE_KEYS = ['armL', 'armR', 'legL', 'legR', 'head', 'lean'];
    const RECOVER_TIME = 0.15;      // stop() 或換動作的時候，從原本的樣子補間回去要幾秒

    // m＝0～1 走多快、ph＝走路的相位；身體上下彈的那一下用 st.moveY（m 順順跟上的版本），m 一下子掉到 0 才不會啪一下落地
    function locomotion(m, ph) {
        const sw = Math.sin(ph) * m, br = Math.sin(st.t * 2.2);
        const p = REST_POSE();
        p.armL.up = ARM_REST + br * 0.015 - 0.08 * m;
        p.armR.up = ARM_REST + br * 0.015 - 0.08 * m;
        p.armL.fwd = -sw * 0.65; p.armR.fwd = sw * 0.65;
        p.armL.bendF = p.armR.bendF = 0.3 * m;
        p.legL.fwd = sw * 0.7; p.legR.fwd = -sw * 0.7;
        p.lean.x = 0.1 * m;
        p.head.x = -0.06 * m;
        p.head.z = Math.sin(ph) * 0.035 * m;
        // 走路的彈性（S1c）：腳著地（cos≈0，身體最低）壓扁 0.025、最高點拉長 0.015；站著時照舊呼吸。
        // 彈性放在 p.bounce、不放進 p.squash：squash 會經過 st.sq 的低通（k≈16/秒），走路一伸一縮的頻率高，
        // 放進去會被壓到剩三分之一；bounce 在 update 裡直接加（它本身乘了 st.moveY，停下來會順順地收掉）
        p.squash = (1 - m) * br * 0.008;
        p.bounce = lerp(0.025, -0.015, Math.abs(Math.cos(ph))) * st.moveY;
        p.y = Math.abs(Math.cos(ph)) * 0.032 * st.moveY;
        st.lookTarget = 0;
        // 待機的小動作：東張西望、歪頭、身體晃一下（沒在走、沒在做動作時才會開始）
        const f = st.fidget;
        if (f) {
            const k = Math.sin(clamp(f.t / f.dur, 0, 1) * Math.PI) * (1 - m);
            if (f.kind === 'look') { p.head.y += f.side * 0.4 * k; p.head.x -= 0.05 * k; st.lookTarget = f.side * k; }
            else if (f.kind === 'tilt') { p.head.z += f.side * 0.16 * k; }
            else if (f.kind === 'sway') { p.lean.z += f.side * 0.05 * k; p.armL.up += 0.08 * k; p.armR.up += 0.08 * k; }
            else if (f.kind === 'bounce') { p.y += Math.abs(Math.sin(f.t * 9)) * 0.025 * k; }
        }
        return p;
    }

    function blendPose(base, over, w) {
        for (const key of ['armL', 'armR', 'legL', 'legR', 'head', 'lean']) {
            if (!over[key]) continue;
            for (const k of Object.keys(over[key])) base[key][k] = lerp(base[key][k], over[key][k], w);
        }
        if (over.squash !== undefined) base.squash = lerp(base.squash, over.squash, w);
    }

    // 壞的輸入（NaN、Infinity、不是數字）擋在門口：換成上一次的好值（或 0），不讓它跑進姿勢裡
    const finite = v => typeof v === 'number' && isFinite(v);
    function update(dt, state) {
        if (disposed) return;
        state = state || {};
        dt = finite(dt) ? clamp(dt, 0, 0.05) : 0;
        st.t = finite(state.t) ? state.t : st.t + dt;
        if (state.phase === undefined) st.phase = 0;
        else if (finite(state.phase)) st.phase = state.phase;
        const moving = finite(state.moving) ? clamp(state.moving, 0, 1) : 0, phase = st.phase;
        st.turn = finite(state.turn) ? state.turn : 0;
        const k = 1 - Math.exp(-dt * 16);
        st.moveY = lerp(st.moveY, moving, k);

        // 小動作的計時。
        // 正在做動作、在走路的時候不開始小動作，而且把「下一個小動作」至少往後推到 2 秒以後（下面那個 else）：
        // 所以動作播完、停下來之後，至少過 2 秒才會東張西望。這是故意的——小孩點了一個動作，播完馬上又轉頭歪頭，
        // 看起來像抽一下，也會讓人以為又點到了什麼；走路停下來也一樣。代價是播過動作之後的小動作時間表跟沒播過的不一樣
        // （只差在小動作什麼時候開始；姿勢本身播完 1 秒後就跟沒播過的一樣）。
        // S2：頂在頭上的份量，線性追（每秒 CARRY_RATE）
        { const dc = st.carryTarget - st.carry, mx = CARRY_RATE * dt; st.carry = Math.abs(dc) <= mx ? st.carryTarget : st.carry + (dc > 0 ? mx : -mx); }
        if (!finite(st.carry)) st.carry = st.carryTarget;
        const carrying = st.carry > 0.05;
        if (st.fidget) { st.fidget.t += dt; if (st.fidget.t >= st.fidget.dur) st.fidget = null; }
        else if (!st.action && moving < 0.05 && !carrying) {
            st.nextFidget -= dt;
            if (st.nextFidget <= 0) {
                const kinds = ['look', 'tilt', 'sway', 'bounce'];
                st.fidget = { kind: kinds[Math.floor(Math.random() * kinds.length)], side: Math.random() < 0.5 ? -1 : 1, t: 0, dur: 1.2 + Math.random() * 0.6 };
                st.nextFidget = 5 + Math.random() * 5;
                st.counts.fidgets++;
            }
        } else st.nextFidget = Math.max(st.nextFidget, 2);
        if (st.action || moving > 0.3 || carrying) st.fidget = null;

        const target = locomotion(moving, phase);
        // 轉身（S1c）：身體往內側傾、頭稍慢（往反方向留一點）
        target.lean.z += clamp(-st.turn * 0.03, -0.08, 0.08);
        target.head.y += clamp(-st.turn * 0.04, -0.12, 0.12);
        // 頂在頭上（S2）：在走路之後、動作之前混進去（放下、想一想這些動作會蓋過它）
        if (st.carry > 0) blendPose(target, CARRY_POSE, st.carry);
        const locoY = target.y;
        let y = target.y, spin = 0, eyes = null, mouth = null, brows = null;
        let bounceW = 1;            // 走路彈性的份量：動作蓋過去多少就少多少、補間中跟著補間
        if (st.action) {
            const a = ACTIONS[st.action];
            st.actionTime += dt;
            let at = st.actionTime;
            if (st.loop) at = at % a.time;
            else if (at >= a.time) { st.action = null; }
            if (st.action) {
                const over = a.pose(at), w = st.loop ? Math.min(1, st.actionTime / 0.12) : Math.min(1, at / 0.12, (a.time - at) / 0.2);
                blendPose(target, over, clamp(w, 0, 1));
                bounceW = 1 - clamp(w, 0, 1);
                y += (over.y || 0) * (st.action === 'spin' ? 1 : clamp(w * 1.5, 0, 1));
                spin = over.spin || 0;
                if (w > 0.3) { eyes = over.eyes || null; mouth = over.mouth || null; brows = over.brows || null; }
            }
        }

        // 順順地跟上（跳和轉圈直接用，不然會軟掉）。
        // 動作半途被 stop() 或另一個動作打斷：RECOVER_TIME 秒內從被打斷那一刻的樣子補間過去（轉圈走最短的那一邊），不要啪一下
        const r = st.recover;
        if (r) {
            r.t += dt;
            const e = ease(clamp(r.t / r.dur, 0, 1));
            for (const key of POSE_KEYS) for (const f of Object.keys(pose[key])) pose[key][f] = lerp(r.from[key][f], target[key][f], e);
            st.sq = lerp(r.from.squash, target.squash, e);
            bounceW *= e;
            if (e < 1) {
                let dS = (spin - r.spin) % TAU;
                if (dS > Math.PI) dS -= TAU; else if (dS < -Math.PI) dS += TAU;
                y = lerp(r.y, y, e);
                spin = r.spin + dS * e;
            } else st.recover = null;
        } else {
            for (const key of POSE_KEYS) for (const f of Object.keys(pose[key])) pose[key][f] = lerp(pose[key][f], target[key][f], k);
            st.sq = lerp(st.sq, target.squash, k);
        }
        // 手前後擺、頭歪（S1c）：彈簧（剛性 SPRING_K、阻尼 SPRING_D）。走路走得夠快時照原本的擺法（彈簧追週期性的擺動會慢半拍，
        // 手跟腳就對不上），彈簧只是跟著記位置和速度；慢下來（moving < 0.65）就交給彈簧：它帶著停下來那一刻擺的速度追目標，
        // 會多擺過頭一點再停。站著時歪頭也走彈簧（多晃一下）。動作、補間的時候彈簧跟著現在的樣子走、速度歸零
        // 頂著東西（S2）的時候手不走彈簧（不會被甩開）：彈簧跟著現在的樣子、速度歸零
        const sp = st.spring, free = !st.action && !st.recover && dt > 0 && !carrying;
        const walkW = clamp((moving - 0.35) / 0.3, 0, 1);
        const springTo = (o, want, walkVal) => {
            if (walkW >= 1) { o.v = (walkVal - o.x) / dt; o.x = walkVal; }
            else { o.v += ((want - o.x) * SPRING_K - o.v * SPRING_D) * dt; o.x += o.v * dt; }
            if (!(finite(o.x) && finite(o.v))) { o.x = want; o.v = 0; }
            return lerp(o.x, walkVal, walkW);
        };
        if (free) {
            pose.armL.fwd = springTo(sp.armL, target.armL.fwd, pose.armL.fwd);
            pose.armR.fwd = springTo(sp.armR, target.armR.fwd, pose.armR.fwd);
            pose.head.z = springTo(sp.head, target.head.z, pose.head.z);
        } else {
            sp.armL.x = pose.armL.fwd; sp.armR.x = pose.armR.fwd; sp.head.x = pose.head.z;
            sp.armL.v = sp.armR.v = sp.head.v = 0;
        }
        // 落地壓扁（S1c）：動作把人帶起來（> 0.02）之後落回地面而且往下夠快（> 0.5），壓一下 LAND_TIME 秒。
        // 「回到地面」用 ≤ 0.012（方案寫 0.005）：一幀只取樣一次，跳的動作落地那一幀常常還在 0.005～0.012，會整個錯過
        const jump = y - locoY, jumpV = dt > 0 ? (jump - st.jump) / dt : 0;
        if (jump > 0.02) st.air = true;
        else if (st.air && jump <= 0.012 && dt > 0) {
            st.air = false;
            if (jumpV < -0.5) { st.land = LAND_TIME; st.counts.lands++; }
        }
        st.jump = jump;
        let landSq = 0;
        if (st.land > 0) { landSq = Math.sin(clamp(1 - st.land / LAND_TIME, 0, 1) * Math.PI) * LAND_SQUASH; st.land -= dt; }
        const bounce = finite(target.bounce) ? target.bounce * bounceW : 0;
        pose.squash = clamp(st.sq + bounce + landSq, SQUASH_MIN, SQUASH_MAX);
        // 保險：萬一還是算出 NaN，那一節直接用目標（再不行就站姿），不讓它永遠壞掉
        let rest = null;
        for (const key of POSE_KEYS) for (const f of Object.keys(pose[key])) if (!finite(pose[key][f])) pose[key][f] = finite(target[key][f]) ? target[key][f] : (rest || (rest = REST_POSE()))[key][f];
        if (!finite(pose.squash)) pose.squash = 0;
        if (!finite(st.sq)) st.sq = 0;
        if (!finite(y)) y = 0;
        if (!finite(spin)) spin = 0;
        st.bodyY = y;
        st.bodySpin = spin;

        // 擺上去
        const A = pose;
        G.armUpL.rotation.set(-A.armL.fwd, 0, -A.armL.up);
        G.armUpR.rotation.set(-A.armR.fwd, 0, A.armR.up);
        G.foreL.rotation.set(-A.armL.bendF, 0, -A.armL.bend);
        G.foreR.rotation.set(-A.armR.bendF, 0, A.armR.bend);
        G.legL.rotation.set(-A.legL.fwd, 0, -A.legL.z);
        G.legR.rotation.set(-A.legR.fwd, 0, A.legR.z);
        G.head.rotation.set(A.head.x, A.head.y, A.head.z);
        G.torso.rotation.set(A.lean.x, A.lean.y, A.lean.z);
        G.body.position.y = y;
        G.body.rotation.y = spin;
        G.body.scale.set(1 + A.squash * 0.6, 1 - A.squash, 1 + A.squash * 0.6);
        const air = clamp(y / 0.15, 0, 1);
        shadow.scale.set(1 - air * 0.3, 1, 0.72 * (1 - air * 0.3));

        // 會晃的東西（辮子、長髮、裙子）：一個小彈簧追著目標
        st.vy = dt > 0 ? (y - st.y) / dt : 0;
        st.y = y;
        let dSpin = spin - st.lastSpin;
        if (dSpin < -Math.PI) dSpin += TAU;
        st.spinSpeed = dt > 0 && st.action === 'spin' ? dSpin / dt : 0;
        st.lastSpin = spin;
        const sw = Math.sin(phase) * moving, d = st.dangle;
        const tx = 0.25 * moving + sw * 0.08 + A.lean.x * 0.8 - A.head.x * 0.5, tz = clamp(Math.abs(st.spinSpeed) * 0.05 + Math.max(0, -st.vy) * 1.2 + Math.abs(st.vy) * 0.3, 0, 0.7);
        if (dt > 0) {
            d.vx += ((tx - d.x) * 80 - d.vx * 9) * dt; d.x += d.vx * dt;
            d.vz += ((tz - d.z) * 80 - d.vz * 9) * dt; d.z += d.vz * dt;
            const fl = st.flare, ft = clamp(Math.abs(st.vy) * 0.6 + Math.abs(st.spinSpeed) * 0.02 + moving * 0.03, 0, 0.22);
            fl.v += ((ft - fl.s) * 90 - fl.v * 10) * dt; fl.s += fl.v * dt;
            if (!(finite(d.x) && finite(d.vx) && finite(d.z) && finite(d.vz) && finite(fl.s) && finite(fl.v))) { d.x = d.vx = d.z = d.vz = 0; fl.s = fl.v = 0; }
        }
        G.braidL.rotation.set(d.x, 0, -d.z - A.head.z * 0.6);
        G.braidR.rotation.set(d.x, 0, d.z - A.head.z * 0.6);
        G.hairBack.rotation.set(clamp(d.x * 0.7, -0.1, 0.5), 0, -A.head.z * 0.5);
        const flare = clamp(st.flare.s, -0.05, 0.25);
        flareSkirt(flare, -sw * 0.05);
        // 裙子跟著身體一起彎、一起歪、一起扭（走路時裙襬的前後小擺動在 flareSkirt 裡）：上衣掛在 torso、裙子掛在 hips，身體往前彎的時候
        // 上衣下襬的前面往下往裡收，會插進裙子裡交錯成鋸齒；裙子跟著轉，下襬和裙子的相對位置就不變
        G.skirtPivot.rotation.set(A.lean.x, A.lean.y, A.lean.z);
        // 短褲也一樣，但繞腿的關節那個高度轉（褲管在腿上，褲身的下緣幾乎不動，才不會露出褲管的頂）；
        // 褲身上半截再照高度挪回跟 torso 同一個軸心（bendShorts），上緣才不會從上衣前面穿出來
        G.shortsPivot.rotation.set(A.lean.x, A.lean.y, A.lean.z);
        bendShorts();

        // 表情、眨眼
        st.nextBlink -= dt;
        if (st.nextBlink <= 0) { st.blink = BLINK_TIME; st.nextBlink = BLINK_MIN + Math.random() * (BLINK_MAX - BLINK_MIN); st.counts.blinks++; }
        if (st.blink > 0) st.blink -= dt;
        setFace(eyes || (st.blink > 0 ? 'closed' : 'open'), mouth || 'smile', brows);
        // 眼睛看旁邊（S1b）：待機小動作 look 時，眼睛整組繞頭的中心往那一邊轉一點點（貼著頭，不會浮起來或陷進去）
        st.look = lerp(st.look, st.lookTarget, k);
        if (!finite(st.look)) st.look = 0;
        G.eyeRig.rotation.y = st.look * LOOK_ANGLE;
    }

    /** 換表情：眼睛、嘴、眉毛（沒給照 BROWS_OF 挑；笑瞇眼時眉毛往上 0.01）。 */
    function setFace(eyes, mouth, brows) {
        if (!faceMeshes.eyes[eyes]) eyes = 'open';
        if (!faceMeshes.mouth[mouth]) mouth = 'smile';
        if (!brows || !faceMeshes.brows[brows]) brows = BROWS_OF[eyes] || 'soft';
        if (eyes === st.eyes && mouth === st.mouth && brows === st.brows && faceMeshes.eyes[eyes].visible && faceMeshes.brows[brows].visible) return;
        st.eyes = eyes; st.mouth = mouth; st.brows = brows;
        for (const n of Object.keys(faceMeshes.eyes)) faceMeshes.eyes[n].visible = n === eyes;
        for (const n of Object.keys(faceMeshes.mouth)) faceMeshes.mouth[n].visible = n === mouth;
        for (const n of Object.keys(faceMeshes.brows)) faceMeshes.brows[n].visible = n === brows;
        faceMeshes.brows.soft.position.y = eyes === 'happy' ? 0.01 : 0;
    }

    /** 卡通明暗開關（shader 編不過時 world 叫 setToon(false) 退回原本的 Lambert）；回現在有沒有用卡通。 */
    function setToon(on) {
        if (disposed) return false;
        if (on && kit.toonPatch) {
            if (!(kit.toonPatch(mats.solid) && kit.toonPatch(mats.double)) && kit.untoon) { kit.untoon(mats.solid); kit.untoon(mats.double); }
        } else if (!on && kit.untoon) { kit.untoon(mats.solid); kit.untoon(mats.double); }
        return toonActive();
    }
    const toonActive = () => !!(mats.solid.userData.toon && mats.double.userData.toon);

    /** 播一次性的動作；回大約幾秒（認不得的、idle／walk 回 0）。opts.loop＝一直重複到 stop()。 */
    function play(name, opts) {
        if (disposed) return 0;
        name = ALIASES[name] || name;
        if (!ACTIONS[name]) { if (name === 'idle' || name === 'walk') stop(); return 0; }
        if (st.action || st.recover) beginRecover();      // 打斷另一個動作：從現在的樣子補間過去
        st.action = name;
        st.actionTime = 0;
        st.loop = !!(opts && opts.loop);
        st.fidget = null;
        st.counts.plays++;
        return ACTIONS[name].time;
    }
    /** 記下現在擺出來的樣子，接下來 RECOVER_TIME 秒從這裡補間到新的目標。 */
    function beginRecover() {
        const from = { squash: pose.squash };
        for (const key of POSE_KEYS) from[key] = Object.assign({}, pose[key]);
        st.recover = { t: 0, dur: RECOVER_TIME, from, y: st.bodyY, spin: st.bodySpin };
    }
    function stop() {
        if (disposed) return;
        if (st.action) beginRecover();
        st.action = null; st.loop = false;
    }
    /** S2：頂著東西（兩手舉到頭的兩側）開／關；每秒 CARRY_RATE 慢慢換過去。snap＝馬上換好（離開營地、拆掉之前收尾用）。 */
    function setCarry(on, snap) {
        if (disposed) return;
        // 開始舉的時候，正在做的動作（剛進營地的揮手、上一次的放下…）收掉：動作會蓋過舉著的姿勢，手會在東西頂在頭上時放下來
        if (on && st.action) stop();
        st.carryTarget = on ? 1 : 0;
        if (snap) st.carry = st.carryTarget;
    }

    /** 換造型（可以只給要換的那幾類）；只重做有變的部分。opts.spin＝換完轉一圈。回這次重做了哪幾部分。 */
    function setLook(next, opts) {
        if (disposed) return [];      // 拆掉之後：什麼都不做（不在拆掉的 root 上重新做 mesh、不用已經釋放的材質）
        look = resolveLook(Object.assign({}, look, next || {}));
        const changed = rebuild();
        if (opts && opts.spin) play('spin');
        return changed;
    }

    // 可以重複叫：第二次以後什麼都不做。拆掉之後 setLook／play／update／stop 都是安靜的空動作（disposed 在上面宣告）
    function dispose() {
        if (disposed) return;
        disposed = true;
        for (const name of Object.keys(built)) clearPart(name);
        for (const kind of Object.keys(faceMeshes)) for (const n of Object.keys(faceMeshes[kind])) { const m = faceMeshes[kind][n]; if (m.parent) m.parent.remove(m); m.geometry.dispose(); }
        shadow.geometry.dispose();
        root.remove(shadow);
        for (const k of Object.keys(mats)) mats[k].dispose();
        if (root.parent) root.parent.remove(root);
    }

    update(0, {});
    return {
        root, setLook, update, play, stop, dispose, setToon, setFace, setCarry,
        get busy() { return !!st.action; },
        /** S2：現在頂著東西的份量（0～1）。 */
        get carry() { return st.carry; },
        get action() { return st.action; },
        get look() { return Object.assign({}, look); },
        // 頭（含頭髮、帽子）的頂離腳底多高。是「站好、沒在動」那個姿勢的固定值（換造型時重算）：
        // 不跟著呼吸（待機時頭頂其實會上下 ±0.01）、走路的彈跳、跳、彎腰、轉頭這些變。要放名牌、對話框的高度用它就好
        get height() { return topY; },
        /** 同 height：站姿的頭頂高度，不跟著呼吸和動作變。 */
        headTop() { return topY; },
        get shadow() { return shadow; },
        debug: { st, pose, nodes: G, built, faceMeshes, counts, ACTIONS, mats, get toon() { return toonActive(); } }
    };
}

/** 一次性動作的名字（試看頁、測試用）。 */
export const HERO_ACTIONS = Object.keys(ACTIONS);
export { HERO_LOOKS };
