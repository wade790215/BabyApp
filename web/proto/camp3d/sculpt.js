// 捏形狀用的三個工具：一圈一圈疊起來（身體、衣服、鞋子）、沿著一條線掃過去（髮束、辮子、背帶、手指）、照格子算（頭、頭髮）。
// 回傳的都是可以直接丟給 Shapes.add 的形狀；面朝哪邊自己會算，不用管繞的方向。
import * as THREE from './vendor/three.module.min.js';

/** 照格子算：at(u, v) 回 [x, y, z]，u、v 是 0～1；wrap＝u 的頭尾接起來。 */
export function sheet(across, down, wrap, at) {
    const pos = [], index = [], row = wrap ? across : across + 1;
    for (let j = 0; j <= down; j++) for (let i = 0; i < row; i++) pos.push.apply(pos, at(i / across, j / down));
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
        const a = j * row + i, b = j * row + (i + 1) % row, c = a + row, d = b + row;
        index.push(a, c, b, b, c, d);
    }
    let volume = 0;         // 負的＝整張裡外翻了
    for (let i = 0; i < index.length; i += 3) {
        const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
        volume += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) + pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
    }
    if (volume < 0) for (let i = 0; i < index.length; i += 3) { const t = index[i]; index[i] = index[i + 1]; index[i + 1] = t; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
}

const mix = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** 一圈一圈疊：rings 每一筆 [高, 左右半寬, 前後半寬, 往前移多少]，中間自己補圓滑。ripple(角度, 高的比例) 回半徑要乘多少（皺褶、百褶）。 */
export function loft(rings, across, down, ripple) {
    const n = rings.length - 1, get = (i, k) => rings[Math.max(0, Math.min(n, i))][k] || 0;
    return sheet(across, down, true, (u, v) => {
        const f = v * n, i = Math.min(n - 1, Math.floor(f)), t = f - i, a = u * Math.PI * 2;
        const val = k => mix(get(i - 1, k), get(i, k), get(i + 1, k), get(i + 2, k), t);
        const r = ripple ? ripple(a, v) : 1;
        return [Math.sin(a) * Math.max(0, val(1)) * r, val(0), Math.cos(a) * Math.max(0, val(2)) * r + val(3)];
    });
}

/** 沿著一條線掃：points 是點；wide(t)、thick(t) 是那裡的半寬、半厚；out(點) 回「朝外」的方向（扁的那一面朝外）。 */
export function sweep(points, wide, thick, out, sides, steps) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const T = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3();
    const n = steps || points.length * 5, rows = [];
    for (let j = 0; j <= n; j++) {
        const t = j / n;
        curve.getPoint(t, P); curve.getTangent(t, T);
        const o = out(P.x, P.y, P.z, t);
        S.crossVectors(T, O.set(o[0], o[1], o[2])).normalize();
        O.crossVectors(S, T).normalize();
        rows.push([P.clone(), S.clone(), O.clone(), wide(t), thick(t)]);
    }
    return sheet(sides || 8, n, true, (u, v) => {
        const r = rows[Math.round(v * n)], a = u * Math.PI * 2, c = Math.cos(a) * r[3], s = Math.sin(a) * r[4];
        return [r[0].x + r[1].x * c + r[2].x * s, r[0].y + r[1].y * c + r[2].y * s, r[0].z + r[1].z * c + r[2].z * s];
    });
}
/** 掃的時候兩頭收圓。 */
export const rounded = (size, end) => t => size * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 1 - Math.min(t, 1 - t) / (end || 0.2)), 2)));
