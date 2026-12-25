// 把很多小形狀黏成一個網格（顏色存在頂點上）。整片樹林一次畫完，舊平板才跑得動。
import * as THREE from './vendor/three.module.min.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const N = new THREE.Matrix3(), V = new THREE.Vector3(), A = new THREE.Color(), B = new THREE.Color();

const cache = {};
const keep = (key, make) => cache[key] || (cache[key] = make().toNonIndexed());
export const ball = (w = 14, h = 10) => keep('b' + w + ',' + h, () => new THREE.SphereGeometry(1, w, h));
export const tube = (top, bottom, sides = 12) => keep('t' + top + ',' + bottom + ',' + sides, () => new THREE.CylinderGeometry(top, bottom, 1, sides));
export const box = () => keep('box', () => new THREE.BoxGeometry(1, 1, 1));
export const custom = (key, make) => keep(key, make);

export class Shapes {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.base = new THREE.Matrix4(); }

    /** 之後加的東西都放在這裡（一棵樹一個位置）。 */
    at(x, y, z, turn = 0, scale = 1) {
        this.base.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, turn, 0)), S.set(scale, scale, scale));
        return this;
    }

    /** color 是一個顏色、[上面, 下面] 漸層，或 (x, y, z, 顏色) => 自己填（座標是還沒縮放的形狀）。size、turn 是數字或 [x, y, z]。 */
    add(shape, color, at, size = 1, turn = null) {
        const geometry = shape.index ? shape.toNonIndexed() : shape;
        const sz = typeof size === 'number' ? [size, size, size] : size, t = turn || [0, 0, 0];
        M.compose(P.set(at[0], at[1], at[2]), Q.setFromEuler(E.set(t[0], t[1], t[2])), S.set(sz[0], sz[1], sz[2]));
        M.premultiply(this.base);
        N.getNormalMatrix(M);
        const p = geometry.attributes.position, n = geometry.attributes.normal;
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        const y0 = geometry.boundingBox.min.y, dy = geometry.boundingBox.max.y - y0 || 1;
        const own = typeof color === 'function' ? color : null;
        if (!own) { A.set(Array.isArray(color) ? color[0] : color); B.set(Array.isArray(color) ? color[1] : color); }
        for (let i = 0; i < p.count; i++) {
            const k = own ? 1 : (p.getY(i) - y0) / dy;
            if (own) own(p.getX(i), p.getY(i), p.getZ(i), A);
            V.fromBufferAttribute(p, i).applyMatrix4(M);
            this.pos.push(V.x, V.y, V.z);
            V.fromBufferAttribute(n, i).applyMatrix3(N).normalize();
            this.nor.push(V.x, V.y, V.z);
            this.col.push(B.r + (A.r - B.r) * k, B.g + (A.g - B.g) * k, B.b + (A.b - B.b) * k);
        }
        return this;
    }

    mesh(material, shadow = true) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
        const m = new THREE.Mesh(g, material);
        m.frustumCulled = false;      // 世界是彎的，Three 照平的位置算「看不看得到」會算錯
        m.castShadow = shadow;
        m.receiveShadow = true;
        return m;
    }
}
