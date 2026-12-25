// 程式捏的 3D 隊員，照營地的插畫隊員（art/girl_a.jpg）：中分瀏海、三股辮、淡藍上衣、珊瑚色百褶裙、白襪白球鞋，再背一個探險背包。
// 每一節一個關節（手肘、膝蓋、腳踝、辮尾也是），動作當場算，沒有模型檔也沒有動畫檔。面向 +z（面對鏡頭）。
import * as THREE from './vendor/three.module.min.js';
import { bendable } from './bend.js';
import { Shapes, ball } from './shapes.js';
import { sheet, loft, sweep, rounded } from './sculpt.js';
import { buildFaces, FACE } from './face.js';

const SKIN = '#ffd9b8', SKIN_LOW = '#fbc9a2';
const HAIR = ['#b5684a', '#93492f', '#6d3020'];          // 亮、平常、縫裡
const SHIRT = '#b4dff2', SHIRT_LOW = '#93cae4', SKIRT = '#ff8d82', SKIRT_LOW = '#e2655e';
const WHITE = '#fffdf6', GREY = '#d9dcda', CORAL = '#f2705f', BAG = '#f2bd55', BAG_LOW = '#cf8f34', LEATHER = '#8d5a35', ROLL = '#7fb08a', METAL = '#f7e6b0';
const HIP = 0.42, KNEE = 0.185, ANKLE = 0.165, SOLE = 0.07;     // 大腿、小腿、腳底到腳踝
const HEAD = [0.292, 0.29, 0.272];                       // 頭的半寬、半高、半深

const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const C = {}, hue = hex => C[hex] || (C[hex] = new THREE.Color(hex));
const blend = (out, a, b, k) => out.copy(hue(a)).lerp(hue(b), Math.max(0, Math.min(1, k)));
const DEG = Math.PI / 180;

/** 皮膚、布、頭髮共用：陰影面暖一點不要被草地染綠，邊緣一圈淡淡的亮光，跟草地分得開。 */
function soft(material, key) {
    return bendable(material, {
        key, patch: shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
                float bounce = dot(reflectedLight.indirectDiffuse, vec3(0.3, 0.5, 0.2)) / max(0.02, dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)));
                reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, diffuseColor.rgb * mix(bounce, 0.62, 0.5) * vec3(1.1, 0.99, 0.94), 0.9) * 1.1;
                float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0) * clamp(normal.y * 0.6 + 0.5, 0.0, 1.0);
                reflectedLight.indirectDiffuse += (diffuseColor.rgb * 0.5 + 0.12) * rim * 0.45;`);
        }
    });
}

/** 頭的表面：dir 是方向，回那個方向的點（下巴收一點、臉頰鼓一點、後腦圓）。 */
function skull(x, y, z, grow) {
    const low = Math.max(0, -y), n = 1 + (grow || 0), front = Math.max(0, z);
    const cheek = Math.exp(-Math.pow((y + 0.32) / 0.3, 2)) * 0.05;
    const wide = 1 + low * low * (1 - low) * 0.27 + cheek * Math.abs(x);
    return [x * HEAD[0] * wide * n, y * HEAD[1] * n * (1 - low * 0.03), (z * HEAD[2] * (1 - Math.pow(low, 2.5) * 0.22) + front * cheek * 0.25) * n];
}
/** 用角度指頭上的一點：az 往旁邊幾度（0＝正前方）、el 往上幾度。 */
const onHead = (az, el, grow) => { const a = az * DEG, e = el * DEG; return skull(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), grow); };
const outward = (x, y, z) => [x, y, z];

function buildHead(s) {
    s.add(ball(12, 9), SKIN, [0, -0.045, HEAD[2] + 0.004], [0.017, 0.013, 0.014]);
    for (const x of [-1, 1]) {
        // 耳朵：外圈、裡面凹下去深一點
        s.add(ball(14, 10), SKIN, [x * 0.292, -0.035, -0.005], [0.034, 0.056, 0.038], [0, x * 0.45, x * -0.12]);
        s.add(ball(10, 8), '#f0a884', [x * 0.31, -0.035, 0.014], [0.014, 0.034, 0.022], [0, x * 0.5, x * -0.12]);
    }
}

// 頭髮：從中分線往兩邊的辮子梳過去——每一束的紋路都收到辮子根的那一點
const ROOT = [0.86, -0.42, -0.3];
function strandOf(x, y, z) {
    const l = Math.hypot(ROOT[0], ROOT[1], ROOT[2]), r = [ROOT[0] / l, ROOT[1] / l, ROOT[2] / l], ax = Math.abs(x);
    const dot = ax * r[0] + y * r[1] + z * r[2], px = ax - r[0] * dot, py = y - r[1] * dot, pz = z - r[2] * dot;
    // 垂直辮子根的平面上轉了幾度
    const angle = Math.atan2(pz, py * r[0] - px * r[1]), near = smooth(0.97, 0.7, dot);
    const wave = Math.sin(angle * 17) * 0.6 + Math.sin(angle * 23 + 1.3) * 0.4;
    return { wave: wave * near, part: Math.exp(-Math.pow(x / 0.035, 2)) };
}
function hairInk(x, y, z, out) {
    const n = Math.hypot(x / HEAD[0], y / HEAD[1], z / HEAD[2]) || 1, dy = y / HEAD[1] / n, s = strandOf(x / HEAD[0] / n, dy, z / HEAD[2] / n);
    const ring = Math.exp(-Math.pow((dy - 0.62 - s.wave * 0.05) / 0.13, 2)) * 0.6;       // 頭頂那圈亮光
    blend(out, HAIR[1], HAIR[0], 0.18 + s.wave * 0.22 + ring);
    out.lerp(hue(HAIR[2]), Math.max(0, -s.wave) * 0.42 + s.part * 0.75 + smooth(0.1, -0.8, dy) * 0.3);
}
function buildHair(s) {
    const cap = sheet(120, 28, true, (u, v) => {
        const az = u * 360 - 180, side = Math.abs(az);
        // 髮際線：前面高、耳朵上面繞過去、後面到脖子
        const edge = 40 - 52 * smooth(50, 82, side) + 16 * Math.exp(-Math.pow((side - 92) / 13, 2)) - 40 * smooth(105, 135, side);
        const el = 90 - (90 - edge) * v, a = az * DEG, e = el * DEG, dir = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
        const k = strandOf(dir[0], dir[1], dir[2]), tuck = smooth(0.9, 1, v);
        return skull(dir[0], dir[1], dir[2], 0.105 + k.wave * 0.009 - k.part * 0.028 - tuck * 0.1 + smooth(0.2, 0.9, dir[1]) * 0.02);
    });
    s.add(cap, hairInk, [0, 0, 0]);
    // 瀏海：一束一束尖尖的，從中分線往旁邊撥。[起點, 中間…, 尖端] 都是 [往旁邊幾度, 往上幾度]，再來是半寬
    const LOCKS = [
        [[[3, 70], [7, 52], [13, 34], [23, 15]], 0.05, 0.12],
        [[[5, 74], [16, 54], [27, 36], [36, 13]], 0.058, 0.14],
        [[[9, 76], [30, 57], [44, 38], [51, 10]], 0.06, 0.15],
        [[[14, 78], [48, 58], [60, 34], [66, 0], [66, -22]], 0.06, 0.14],
        [[[4, 66], [6, 48], [9, 36], [11, 25]], 0.028, 0.115]
    ];
    for (const x of [-1, 1]) for (const [spots, wide, lift] of LOCKS) {
        const n = spots.length - 1, path = spots.map((p, i) => onHead(p[0] * x, p[1], lift - (i === n ? 0.075 : 0)));
        const shape = t => Math.min(1, 0.45 + t * 1.6) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.8);
        s.add(sweep(path, t => wide * shape(t), t => 0.017 * shape(t), outward, 8, 14), (px, py, pz, out) => {
            const d = py / HEAD[1];
            blend(out, HAIR[1], HAIR[0], 0.25 + Math.exp(-Math.pow((d - 0.72) / 0.16, 2)) * 0.6);
            out.lerp(hue(HAIR[2]), smooth(0.45, 0.05, d) * 0.28);
        }, [0, 0, 0]);
    }
    // 耳朵後面收成一把，接到辮子
    for (const x of [-1, 1]) s.add(ball(16, 12), HAIR[1], [x * 0.262, -0.125, -0.085], [0.07, 0.075, 0.075], [0, 0, x * 0.5]);
}

/** 三股辮：三條線互相繞，越下面越細。 */
function buildBraid(s, side) {
    const LONG = 0.215, turns = 2.1;
    for (let i = 0; i < 3; i++) {
        const path = [];
        for (let j = 0; j <= 16; j++) {
            const t = j / 16, a = t * turns * Math.PI * 2 + i * Math.PI * 2 / 3, size = 1 - t * 0.35;
            path.push([Math.sin(a) * 0.03 * size + side * t * 0.02, -t * LONG, Math.sin(a * 2) * 0.017 * size]);
        }
        const r = t => (0.032 - t * 0.011) * (t < 0.06 ? 0.7 : 1);
        s.add(sweep(path, r, t => r(t) * 0.86, () => [0, 0, 1], 8, 32), (x, y, z, out) => {
            blend(out, HAIR[1], HAIR[0], 0.2 + z * 14);
            out.lerp(hue(HAIR[2]), smooth(0.012, -0.016, z) * 0.5 + smooth(0.02, 0.0, Math.abs(z)) * 0.12);
        }, [0, 0, 0]);
    }
}
function buildTail(s, side) {
    s.add(new THREE.TorusGeometry(0.023, 0.0125, 10, 20), [CORAL, '#c94f45'], [0, 0, 0], 1, [Math.PI / 2, 0, 0]);
    s.add(ball(10, 8), [CORAL, '#c94f45'], [side * 0.012, 0, 0.034], [0.017, 0.015, 0.012]);
    const tips = [[0, 0.012, -0.125], [0.034, 0, -0.1], [-0.026, 0.004, -0.095], [0.006, -0.026, -0.1]];
    for (const [x, z, y] of tips) {
        const shape = t => 0.026 * Math.min(1, 0.45 + t * 2.2) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.75);
        s.add(sweep([[0, 0, 0], [x * 0.75, y * 0.4, z * 0.8], [x * 1.05 + side * 0.006, y * 0.75, z], [x * 0.8 + side * 0.02, y, z * 0.7]], shape, t => shape(t) * 0.8, () => [0, 0, 1], 8, 14), [HAIR[0], HAIR[2]], [0, 0, 0]);
    }
}

const PLEATS = 16;
function buildSkirt(s) {
    // 百褶：一褶一褶往同一邊壓，越往下越開；裡面再包一層深色的，跑起來看得到底下也不會穿幫
    const fold = a => { const p = a / (Math.PI * 2) * PLEATS + 1e-6, f = p - Math.floor(p); return f < 0.84 ? f / 0.84 : (1 - f) / 0.16; };
    const outer = loft([[0.075, 0.133, 0.106], [0.04, 0.15, 0.121], [-0.03, 0.186, 0.158], [-0.105, 0.226, 0.2], [-0.112, 0.224, 0.198]], PLEATS * 7, 9, (a, v) => 1 + (fold(a) - 0.5) * 0.085 * smooth(0.04, 0.8, v));
    s.add(outer, (x, y, z, out) => {
        const a = Math.atan2(x, z), f = fold(a < 0 ? a + Math.PI * 2 : a);
        blend(out, SKIRT, SKIRT_LOW, (1 - smooth(0, 0.45, f)) * 0.75 * smooth(0.07, 0.0, y) + smooth(0.0, -0.11, y) * 0.12);
        if (y > -0.093 && y < -0.086) out.lerp(hue(SKIRT_LOW), 0.35);
    }, [0, 0, 0]);
    s.add(loft([[-0.111, 0.222, 0.196], [-0.06, 0.18, 0.15], [0.03, 0.02, 0.02]].reverse(), 40, 8), '#b94c49', [0, 0, 0], [0.985, 1, 0.985]);
}

function buildShirt(s) {
    const wrinkle = (a, v) => 1 + (Math.sin(a * 5 + v * 9) * 0.5 + Math.sin(a * 3 - v * 6)) * 0.007 * smooth(0.35, 0.9, v);
    s.add(loft([[0.338, 0.05, 0.05], [0.335, 0.072, 0.06], [0.322, 0.1, 0.073], [0.295, 0.132, 0.09], [0.23, 0.142, 0.103], [0.14, 0.143, 0.112], [0.07, 0.151, 0.121], [0.052, 0.153, 0.123], [0.05, 0.14, 0.11]], 48, 26, wrinkle), (x, y, z, out) => {
        blend(out, SHIRT, SHIRT_LOW, smooth(0.2, 0.05, y) * 0.35 + smooth(0.115, 0.15, Math.abs(x)) * 0.25);
        if (y > 0.068 && y < 0.076) out.lerp(hue('#6fb0cf'), 0.45);       // 下襬的車線
    }, [0, 0, 0]);
    s.add(new THREE.TorusGeometry(0.069, 0.0105, 10, 36), ['#a3d3ea', '#7dbad6'], [0, 0.337, 0.004], [1, 0.86, 1], [Math.PI / 2 + 0.1, 0, 0]);
    s.add(loft([[0.39, 0.05, 0.048], [0.35, 0.05, 0.048], [0.32, 0.066, 0.055]], 20, 6), ['#f3b893', SKIN_LOW], [0, 0, 0]);
}

function buildBag(s) {
    const box = (w, h, d, soften) => sheet(24, 12, true, (u, v) => {
        const a = u * Math.PI * 2, e = (v - 0.5) * Math.PI, p = soften || 0.45, sg = (k) => Math.sign(k) * Math.pow(Math.abs(k), p);
        return [sg(Math.sin(a)) * sg(Math.cos(e)) * w, sg(Math.sin(e)) * h, sg(Math.cos(a)) * sg(Math.cos(e)) * d];
    });
    s.add(box(0.108, 0.125, 0.056), [BAG, BAG_LOW], [0, 0.195, -0.165]);
    s.add(box(0.113, 0.05, 0.06), ['#f9cd72', '#e0a344'], [0, 0.275, -0.166]);                  // 蓋子
    s.add(box(0.07, 0.048, 0.024), ['#f0b64c', '#c8862f'], [0, 0.135, -0.222]);                // 前面的口袋
    s.add(box(0.072, 0.012, 0.027), LEATHER, [0, 0.176, -0.223]);
    for (const x of [-1, 1]) {
        s.add(box(0.0085, 0.05, 0.006, 0.6), LEATHER, [x * 0.055, 0.238, -0.226]);
        s.add(box(0.014, 0.01, 0.007, 0.6), METAL, [x * 0.055, 0.212, -0.23]);
        s.add(box(0.02, 0.04, 0.03), ['#f0b64c', '#c8862f'], [x * 0.115, 0.14, -0.16]);
        // 背帶：從背包上面繞過肩膀，到胸前，再從腋下回去
        const strap = [[x * 0.07, 0.29, -0.11], [x * 0.084, 0.34, -0.05], [x * 0.09, 0.337, 0.02], [x * 0.093, 0.285, 0.088], [x * 0.098, 0.2, 0.106], [x * 0.122, 0.13, 0.082], [x * 0.153, 0.11, 0.02], [x * 0.13, 0.11, -0.1]];
        s.add(sweep(strap, () => 0.0165, () => 0.0075, (px, py, pz) => [px * 0.7, (py - 0.2) * 0.9, pz], 8, 44), [BAG, BAG_LOW], [0, 0, 0]);
        s.add(box(0.021, 0.0135, 0.008, 0.5), METAL, [x * 0.0975, 0.205, 0.113], 1, [0.05, x * 0.4, 0]);
    }
    // 上面捲著的毯子
    const swirl = (x, y, z, out) => { const r = Math.hypot(y, z); if (Math.abs(x) > 0.128) blend(out, '#a9cfae', '#5e8f6c', Math.sin(r * 330) * 0.5 + 0.5); else blend(out, '#97c4a0', ROLL, smooth(0.03, -0.03, y)); };
    s.add(sheet(28, 16, true, (u, v) => { const a = u * Math.PI * 2, t = v * 2 - 1, r = 0.041 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 14)), 0.5); return [t * 0.135, Math.sin(a) * r, Math.cos(a) * r]; }), swirl, [0, 0.352, -0.165]);
    for (const x of [-1, 1]) s.add(new THREE.TorusGeometry(0.0425, 0.0065, 8, 24), LEATHER, [x * 0.065, 0.352, -0.165], [1, 1, 1.6], [0, Math.PI / 2, 0]);
}

function buildSleeve(s, x) {
    s.add(loft([[0.024, 0.012, 0.012], [0.018, 0.036, 0.042], [-0.01, 0.052, 0.056], [-0.06, 0.06, 0.063], [-0.108, 0.068, 0.07], [-0.112, 0.066, 0.068], [-0.108, 0.058, 0.06], [-0.07, 0.03, 0.03]], 32, 28), (px, py, pz, out) => {
        blend(out, SHIRT, SHIRT_LOW, smooth(-0.03, -0.11, py) * 0.4);
        if (Math.hypot(px, pz) < 0.056 && py < -0.075) out.copy(hue('#6ba5c0'));
        else if (py < -0.09 && py > -0.098) out.lerp(hue('#6fb0cf'), 0.4);
    }, [x * 0.002, 0, 0]);
    s.add(loft([[-0.05, 0.034, 0.034], [-0.11, 0.0335, 0.0335], [-0.15, 0.031, 0.031], [-0.172, 0.018, 0.018], [-0.176, 0.002, 0.002]], 18, 12), SKIN, [0, 0, 0]);
}
function buildHand(s, x) {
    s.add(loft([[0.024, 0.002, 0.002], [0.02, 0.02, 0.02], [0, 0.031, 0.031], [-0.05, 0.031, 0.032], [-0.098, 0.0235, 0.025], [-0.118, 0.023, 0.028], [-0.142, 0.022, 0.036], [-0.165, 0.018, 0.034], [-0.178, 0.004, 0.012]], 20, 26), SKIN, [0, 0, 0]);
    for (let i = 0; i < 4; i++) {       // 四根手指微微彎著，前面是食指
        const z = 0.026 - i * 0.0175, long = [0.042, 0.049, 0.046, 0.036][i];
        s.add(sweep([[0, -0.155, z * 0.92], [0.001 * x, -0.155 - long * 0.55, z], [-x * 0.009, -0.155 - long, z]], rounded(0.0098, 0.3), rounded(0.0098, 0.3), () => [1, 0, 0], 8, 10), [SKIN, '#fdcfab'], [0, 0, 0]);
    }
    s.add(sweep([[0, -0.122, 0.022], [-x * 0.006, -0.138, 0.043], [-x * 0.01, -0.162, 0.05]], rounded(0.0115, 0.35), rounded(0.0115, 0.35), () => [1, 0, 0], 8, 10), SKIN, [0, 0, 0]);
}

function buildThigh(s) {
    s.add(loft([[0.03, 0.02, 0.02], [0.02, 0.055, 0.055], [-0.06, 0.057, 0.058], [-0.13, 0.05, 0.051], [-KNEE, 0.045, 0.046], [-KNEE - 0.03, 0.034, 0.036], [-KNEE - 0.045, 0.004, 0.004]], 22, 20), SKIN, [0, 0, 0]);
}
function buildShin(s) {
    s.add(loft([[0.043, 0.004, 0.004], [0.03, 0.034, 0.035], [0, 0.0445, 0.046], [-0.05, 0.0435, 0.047, -0.003], [-0.09, 0.039, 0.041, -0.002]], 22, 16), (x, y, z, out) => blend(out, SKIN, '#ffb79a', Math.exp(-(Math.pow(y - 0.004, 2) + x * x) / 0.0006) * (z > 0 ? 0.5 : 0)), [0, 0, 0]);
    // 襪子：上面一圈羅紋、腳踝鬆鬆的兩道
    s.add(loft([[-0.055, 0.04, 0.043], [-0.052, 0.046, 0.049], [-0.062, 0.049, 0.052], [-0.078, 0.047, 0.05], [-0.084, 0.044, 0.047], [-0.115, 0.042, 0.045], [-0.13, 0.044, 0.047], [-0.142, 0.041, 0.044], [-0.155, 0.043, 0.046], [-0.18, 0.04, 0.044]], 48, 20, (a, v) => 1 + Math.sin(a * 24) * 0.022 * smooth(0.42, 0.3, v)), (x, y, z, out) => {
        blend(out, WHITE, GREY, smooth(-0.07, -0.18, y) * 0.35);
        if (y < -0.063 && y > -0.069) out.copy(hue('#ff9c8f'));
    }, [0, 0, 0]);
}
function buildShoe(s) {
    const D = -SOLE, foot = (list) => list.map(([y, w, d, f]) => [D + y, w, d, f]);
    // 前面寬、腰身細一點
    const last = (a) => { const z = Math.cos(a); return 1 + (z > 0 ? 0.05 : -0.03) * (1 - Math.abs(z)) * 2; };
    s.add(loft(foot([[0.026, 0.058, 0.103, 0.032], [0.027, 0.062, 0.107, 0.032], [0.014, 0.0635, 0.109, 0.032], [0.002, 0.061, 0.106, 0.032], [0, 0.05, 0.09, 0.032], [0, 0.002, 0.004, 0.032]]), 32, 10, last), (x, y, z, out) => { const h = y - D; if (h > 0.0105 && h < 0.0175) out.copy(hue(CORAL)); else blend(out, '#fff8ea', '#c9b99c', smooth(0.008, 0, h)); }, [0, 0, 0]);
    s.add(loft(foot([[0.024, 0.057, 0.1, 0.032], [0.045, 0.057, 0.098, 0.03], [0.062, 0.053, 0.085, 0.02], [0.078, 0.048, 0.066, 0.004], [0.094, 0.046, 0.055, -0.004], [0.104, 0.046, 0.053, -0.006], [0.107, 0.042, 0.048, -0.006], [0.098, 0.036, 0.042, -0.006]]), 32, 21, last), (x, y, z, out) => {
        blend(out, WHITE, GREY, smooth(-0.01, -0.05, y) * 0.35);
        if (Math.abs(z - 0.083 + x * x * 7) < 0.0035) out.copy(hue('#c3c7c6'));            // 鞋頭那道線
    }, [0, 0, 0]);
    s.add(sweep([[0, D + 0.026, -0.0655], [0, D + 0.06, -0.066], [0, D + 0.1, -0.0595]], () => 0.013, () => 0.004, () => [0, 0, -1], 8, 8), CORAL, [0, 0, 0]);     // 後跟的小布
    // 鞋舌和三道鞋帶、一個蝴蝶結
    s.add(sweep([[0, D + 0.066, 0.09], [0, D + 0.088, 0.066], [0, D + 0.122, 0.052]], rounded(0.023, 0.25), rounded(0.006, 0.25), () => [0, 0.8, 0.6], 10, 12), ['#ffffff', '#e4e6e3'], [0, 0, 0]);
    [[0.074, 0.085], [0.0845, 0.0735], [0.096, 0.065]].forEach(([y, z]) => s.add(sweep([[-0.03, D + y - 0.007, z - 0.006], [0, D + y + 0.0035, z + 0.004], [0.03, D + y - 0.007, z - 0.006]], () => 0.0052, () => 0.0042, () => [0, 0.7, 0.7], 6, 8), '#ff9c8f', [0, 0, 0]));
    for (const x of [-1, 1]) s.add(sweep([[0, D + 0.101, 0.067], [x * 0.016, D + 0.109, 0.067], [x * 0.028, D + 0.1, 0.066], [x * 0.014, D + 0.092, 0.072], [0, D + 0.1, 0.069]], () => 0.0042, () => 0.0038, () => [0, 0.5, 0.8], 6, 16), '#ff9c8f', [0, 0, 0]);
}

export function buildPerson() {
    const cloth = soft(new THREE.MeshLambertMaterial({ vertexColors: true }), 'p');
    const put = (parent, draw, arg) => { const s = new Shapes(); draw(s, arg); const m = s.mesh(cloth); parent.add(m); return m; };
    const root = new THREE.Group(), turn = joint(root, 0, 0, 0), hips = joint(turn, 0, HIP, 0), chest = joint(hips, 0, 0, 0), skirt = joint(hips, 0, 0.005, 0);

    put(chest, buildShirt); put(chest, buildBag); put(skirt, buildSkirt);

    const neck = joint(chest, 0, 0.36, 0.004), head = joint(neck, 0, 0.265, 0);
    // 臉是貼圖：正面照著平平投上去，後面被頭髮蓋住
    const faces = buildFaces(SKIN), faceSkin = soft(new THREE.MeshLambertMaterial({ map: faces(1, false) }), 'f');
    const ballOf = sheet(44, 32, true, (u, v) => { const a = u * Math.PI * 2, e = (0.5 - v) * Math.PI; return skull(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); });
    const at = ballOf.attributes.position, uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i++) { uv[i * 2] = 0.5 + at.getX(i) / FACE / 2; uv[i * 2 + 1] = 0.5 + at.getY(i) / FACE / 2; }
    ballOf.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const face = new THREE.Mesh(ballOf, faceSkin);
    face.frustumCulled = false; face.castShadow = face.receiveShadow = true;
    head.add(face);
    put(head, buildHead); put(head, buildHair);

    const braids = [-1, 1].map(x => {
        const j = joint(head, x * 0.287, -0.165, -0.085), tail = joint(j, x * 0.02, -0.215, 0);
        put(j, buildBraid, x); put(tail, buildTail, x);
        return { j, tail, x, swing: 0, speed: 0 };
    });
    const arms = [-1, 1].map(x => { const j = joint(chest, x * 0.128, 0.278, 0), elbow = joint(j, 0, -0.15, 0); put(j, buildSleeve, x); put(elbow, buildHand, x); return { j, elbow, x }; });
    const legs = [-1, 1].map(x => {
        const j = joint(hips, x * 0.068, 0, 0), knee = joint(j, 0, -KNEE, 0), foot = joint(knee, 0, -ANKLE, 0);
        put(j, buildThigh); put(knee, buildShin); put(foot, buildShoe);
        return { j, knee, foot, x };
    });

    const me = { root, facing: 0, pace: 0, stride: 0, blinkIn: 2, footfall: 0, joy: 0 };
    /** speed 是現在每秒走幾格；want 是想面向的角度（null＝不轉）。踩下去的那一刻 footfall 加一。 */
    me.update = (dt, speed, want, t) => {
        let spin = 0;
        if (want !== null) {
            const gap = Math.atan2(Math.sin(want - me.facing), Math.cos(want - me.facing));
            spin = gap * (1 - Math.exp(-13 * dt));
            me.facing += spin;
        }
        turn.rotation.y = me.facing;
        me.pace = damp(me.pace, speed, 12, dt);
        const walk = Math.min(1, me.pace / 1.2), run = Math.max(0, Math.min(1, (me.pace - 2.6) / 1.8));
        const before = Math.floor(me.stride / Math.PI);
        me.stride += dt * me.pace * (4.7 - run * 1.1);
        if (Math.floor(me.stride / Math.PI) !== before && walk > 0.5) me.footfall++;
        const s = Math.sin(me.stride), idle = 1 - walk, breath = Math.sin(t * 2), swing = (0.5 + run * 0.35) * walk;

        // 腿：往前擺的那隻膝蓋彎起來；腰的高度照比較低的那隻腳算，所以踩著的腳一直貼在地上
        let reach = 0;
        for (const leg of legs) {
            const side = -leg.x, thigh = -side * s * swing - run * 0.12, lift = Math.max(0, side * Math.cos(me.stride));
            const knee = walk * (0.1 + run * 0.12) + lift * walk * (0.6 + run * 0.75), sum = thigh + knee;
            leg.j.rotation.set(thigh, 0, 0); leg.knee.rotation.x = knee;
            leg.foot.rotation.x = -sum * 0.8 + lift * walk * 0.35;
            reach = Math.max(reach, KNEE * Math.cos(thigh) + ANKLE * Math.cos(sum) + SOLE);
        }
        hips.position.y = reach + run * walk * Math.abs(Math.cos(me.stride)) * 0.05;
        hips.rotation.set(0, -s * 0.09 * walk, idle * Math.sin(t * 0.55) * 0.018);
        chest.rotation.set(0.04 * walk + run * 0.15, s * 0.2 * walk, 0);
        chest.scale.y = 1 + idle * breath * 0.01;
        for (const arm of arms) {
            const side = -arm.x, open = 0.24 + run * 0.12 + idle * breath * 0.02;
            arm.j.rotation.set(side * s * swing * 1.05 - run * 0.1, 0, arm.x * open);
            arm.elbow.rotation.set(-0.16 - walk * 0.22 - run * 1.05 + side * s * walk * 0.15, 0, -arm.x * (0.1 + run * 0.15));
        }
        // 裙子：腳跨多大就撐多開，比腰慢半拍
        const flare = Math.abs(s) * swing;
        skirt.scale.set(1 + run * 0.05, 1, 1 + flare * 0.42);
        skirt.rotation.set(run * 0.1, Math.sin(me.stride - 0.7) * 0.09 * walk, Math.sin(me.stride - 0.5) * 0.03 * walk);
        neck.rotation.set(-run * 0.12 + idle * breath * 0.008, -s * 0.13 * walk + idle * Math.sin(t * 0.7) * 0.12, s * 0.03 * walk + idle * Math.sin(t * 0.43) * 0.025);
        // 辮子：有自己的重量，走路會甩、停下來再晃兩下
        const bob = Math.sin(me.stride * 2 - 0.7) * 0.15 * walk, target = 0.08 * walk + run * 0.5 + bob;
        for (const b of braids) {
            const h = Math.min(dt, 0.034);
            b.speed += ((target - b.swing) * 130 - b.speed * 9) * h; b.swing += b.speed * h;
            b.swing = Math.max(-0.35, Math.min(1.2, b.swing));
            b.j.rotation.set(b.swing, 0, b.x * (0.1 + run * 0.18 + Math.abs(bob) * 0.3) - Math.max(-0.2, Math.min(0.2, spin * 2)));
            b.tail.rotation.set(Math.max(-0.5, Math.min(0.5, b.speed * 0.06)) + b.swing * 0.25, 0, b.x * 0.08);
        }
        // 眨眼：開 → 半閉 → 閉 → 半閉 → 開；跑起來會張嘴笑
        me.blinkIn -= dt;
        if (me.blinkIn < -0.18) me.blinkIn = 1.8 + Math.random() * 3;
        const shut = me.blinkIn < 0 ? 1 - Math.abs(me.blinkIn + 0.09) / 0.09 : 0;
        me.joy = damp(me.joy, run > 0.5 ? 1 : 0, run > 0.5 ? 6 : 1.6, dt);
        const now = faces(1 - shut, me.joy > 0.5);
        if (faceSkin.map !== now) faceSkin.map = now;
    };
    return me;
}
