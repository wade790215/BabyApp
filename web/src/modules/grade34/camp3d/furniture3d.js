// 營地小屋的家具（2026-12-30，規格 docs/specs/2026-12-30-營地小屋家具.md 的 F1）：furnituredata.js 的點和三角形 → BufferGeometry。
// 不 import three（THREE 從外面給）、不建材質：畫的人用 kit.lambert(0xffffff, { vertexColors: true })，才會跟著滾筒彎、?toon=all 時是卡通明暗。
// 現在只有試看頁 proto3d/furniture.html 在用；F3 會接進 models3d.js，所以 spec 和形狀的樣子跟那邊的 MODEL_SPECS、buildGeometries 一樣。
//
//   FURNITURE_KINDS                       12 種：bed、nightstand、sofa、armchair、shelf、desk、chair、table、lamp、cactus、coat、tv
//   FURNITURE_COLORS                      顏色名字 → 顏色（改顏色改這裡就好，不用重轉）
//   FURNITURE_SPECS[kind]                 { w, h, d（格）, parts: ['body'] 或 ['body', 'lamp'], lamp?: 'lamp'（哪一部分是會亮的燈） }
//   furnitureGeometries(THREE, kind)      { 部分名: BufferGeometry }（位置、平面法線、頂點色；原點在底面中心、正面朝 +z、1＝1 格）；認不得回 null
//   furnitureTriangles(kind)              幾個三角形
import { FURNITURE_DATA } from './furnituredata.js';

const UNIT = 1000;              // 資料裡 1 格＝1000（跟 tools/furniture-build.mjs 一樣）

// 名字是原本素材的材質名。原色偏亮、偏冷，這裡往營地的色調靠：木頭比小屋的木地板（#CC985C、#D8A56A）深一點才分得開、
// 紅色跟帳篷的旗子和屋頂同一家、綠色跟樹同一個、純白改成暖白
export const FURNITURE_COLORS = {
    wood: 0xB9794A,
    carpet: 0xE2604F, carpetDarker: 0x9C4A45,
    carpetWhite: 0xF3EEDF, _defaultMat: 0xF3EEDF,
    metal: 0xC6CED0, metalMedium: 0x72858A, metalDark: 0x505F66,
    plant: 0x4FAE5B,
    lamp: 0xFFE08A
};

export const FURNITURE_KINDS = Object.keys(FURNITURE_DATA);

/** 那一種的每個部分用哪幾個顏色：split 裡的顏色各自一個部分，其他的都在 body。 */
function partColors(kind) {
    const data = FURNITURE_DATA[kind], split = data.split || [], out = { body: [] };
    for (const name of Object.keys(data.f)) {
        if (split.indexOf(name) >= 0) out[name] = [name];
        else out.body.push(name);
    }
    return out;
}

function specOf(kind) {
    const v = FURNITURE_DATA[kind].v, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < v.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], v[i]); hi[k] = Math.max(hi[k], v[i]); }
    const spec = { w: (hi[0] - lo[0]) / UNIT, h: (hi[1] - lo[1]) / UNIT, d: (hi[2] - lo[2]) / UNIT, parts: Object.keys(partColors(kind)) };
    if (spec.parts.indexOf('lamp') >= 0) spec.lamp = 'lamp';
    return spec;
}
export const FURNITURE_SPECS = {};
for (const kind of FURNITURE_KINDS) FURNITURE_SPECS[kind] = specOf(kind);

export function furnitureTriangles(kind) {
    const f = FURNITURE_DATA[kind].f;
    let n = 0;
    for (const name of Object.keys(f)) n += f[name].length / 3;
    return n;
}

/** 一個部分：每個三角形自己三個點（平面法線，一面一面的），不用 index。 */
function geometryOf(THREE, data, names) {
    let count = 0;
    for (const name of names) count += data.f[name].length;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], U = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Color();
    let o = 0;
    for (const name of names) {
        const list = data.f[name];
        C.setHex(FURNITURE_COLORS[name]);
        for (let i = 0; i < list.length; i += 3) {
            for (let k = 0; k < 3; k++) P[k].fromArray(data.v, list[i + k] * 3).divideScalar(UNIT);
            N.subVectors(P[1], P[0]).cross(U.subVectors(P[2], P[0])).normalize();
            for (let k = 0; k < 3; k++, o += 3) { P[k].toArray(pos, o); N.toArray(nor, o); C.toArray(col, o); }
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
}

export function furnitureGeometries(THREE, kind) {
    if (FURNITURE_KINDS.indexOf(kind) < 0) return null;
    const parts = partColors(kind), out = {};
    for (const name of Object.keys(parts)) out[name] = geometryOf(THREE, FURNITURE_DATA[kind], parts[name]);
    return out;
}
