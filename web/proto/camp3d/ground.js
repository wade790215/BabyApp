// 地面和海。地圖就是現在營地那一張（campmap.js），這裡只換畫法。
// 每種地形先畫成一張很小的「哪裡是什麼」的圖、糊一下，著色器再切出圓圓的邊，所以拉多近都不會糊。
import * as THREE from './vendor/three.module.min.js';
import { bendable, bendUniforms, BEND_GLSL } from './bend.js';

export const PAD = 14;          // 地圖外面多鋪幾格（看得到的地方不能露底）
const PX = 8;                   // 每格幾點
const WATER_Y = -0.17;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 地圖外面的地形照最靠近的那一格延伸出去。 */
export const kindAt = (map, c, r) => map.ground[clamp(r, 0, map.rows - 1)][clamp(c, 0, map.cols - 1)];

function buildMask(map) {
    const cols = map.cols + PAD * 2, rows = map.rows + PAD * 2, w = cols * PX, h = rows * PX;
    const layers = ['dirt', 'sand', 'stone', 'water'].map(() => new Float32Array(w * h));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const kind = kindAt(map, Math.floor(x / PX) - PAD, Math.floor(y / PX) - PAD), i = y * w + x;
        if (kind === 'dirt') layers[0][i] = 1;
        if (kind === 'sand' || kind === 'water') layers[1][i] = 1;      // 水底下也是沙
        if (kind === 'stone') layers[2][i] = 1;
        if (kind === 'water') layers[3][i] = 1;
    }
    const blur = (src, step, len, lines, lineStep) => {
        const out = new Float32Array(src.length), R = 2;
        for (let l = 0; l < lines; l++) for (let i = 0; i < len; i++) {
            let sum = 0;
            for (let k = -R; k <= R; k++) sum += src[l * lineStep + clamp(i + k, 0, len - 1) * step];
            out[l * lineStep + i * step] = sum / (R * 2 + 1);
        }
        return out;
    };
    const data = new Uint8Array(w * h * 4);
    layers.forEach((layer, k) => {
        for (let n = 0; n < 3; n++) { layer = blur(layer, 1, w, h, w); layer = blur(layer, w, h, w, 1); }
        for (let i = 0; i < w * h; i++) data[i * 4 + k] = Math.round(layer[i] * 255);
    });
    const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    const waterAt = (x, z) => {
        const u = clamp((x + PAD) * PX - 0.5, 0, w - 1.001), v = clamp((z + PAD) * PX - 0.5, 0, h - 1.001);
        const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, at = (a, b) => data[(b * w + a) * 4 + 3] / 255;
        return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
    };
    return { texture, cols, rows, waterAt };
}

const SHAPE_GLSL = `
uniform sampler2D uMask;
uniform vec4 uArea;
varying vec2 vFlat;
vec4 maskAt(vec2 p) { return texture2D(uMask, (p + uArea.xy) / uArea.zw); }`;

export function buildGround(map) {
    const mask = buildMask(map);
    const heightAt = (x, z) => -0.95 * smooth(0.4, 1, mask.waterAt(x, z));
    const own = { uMask: { value: mask.texture }, uArea: { value: new THREE.Vector4(PAD, PAD, mask.cols, mask.rows) } };
    const plane = step => {
        const g = new THREE.PlaneGeometry(mask.cols, mask.rows, Math.round(mask.cols / step), Math.round(mask.rows / step));
        g.rotateX(-Math.PI / 2);
        g.translate(map.cols / 2, 0, map.rows / 2);
        return g;
    };

    const land = plane(0.5), p = land.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
    const ground = new THREE.Mesh(land, bendable(new THREE.MeshLambertMaterial({ color: '#ffffff' }), {
        key: 'ground',
        patch: shader => {
            Object.assign(shader.uniforms, own);
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec2 vFlat;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = position.xz;');
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\n' + SHAPE_GLSL + `
                // 0～1：斜的小三角形一排一排交錯，草地上很淡的花紋
                float tri(vec2 p) {
                    p *= 1.9; float row = floor(p.y); p.x += row * 0.5; vec2 f = fract(p) - vec2(0.5, 0.25);
                    return (1.0 - smoothstep(0.0, 0.05, abs(f.x) * 1.7 + f.y - 0.3)) * smoothstep(0.0, 0.05, f.y);
                }
                float cut(float v, float at) { return smoothstep(at - 0.03, at + 0.03, v); }`)
                .replace('#include <color_fragment>', `
                {
                    vec2 q = vFlat;
                    vec4 m = maskAt(q);
                    float wob = (sin(q.x * 4.1 + sin(q.y * 2.3) * 1.5) + sin(q.y * 4.7 + sin(q.x * 1.9) * 1.7)) * 0.035;
                    float broad = sin(q.x * 0.55 + 1.0) * sin(q.y * 0.47) * 0.5 + 0.5;
                    vec3 grass = mix(vec3(0.190, 0.470, 0.110), vec3(0.245, 0.545, 0.135), broad);
                    grass = mix(grass, grass * 0.86, tri(q) * 0.75);
                    vec3 sand = mix(vec3(0.830, 0.690, 0.420), vec3(0.880, 0.750, 0.490), broad);
                    sand *= 1.0 - 0.035 * step(0.95, fract(sin(dot(floor(q * 14.0), vec2(12.99, 78.23))) * 43758.5));
                    sand = mix(sand, vec3(0.560, 0.430, 0.240), cut(m.a, 0.36) * 0.55);
                    vec3 dirt = mix(vec3(0.560, 0.350, 0.160), vec3(0.620, 0.400, 0.195), broad);
                    vec2 brick = q * vec2(1.6, 2.2); brick.x += mod(floor(brick.y), 2.0) * 0.5;
                    vec2 bf = abs(fract(brick) - 0.5);
                    float gap = max(smoothstep(0.42, 0.47, bf.x), smoothstep(0.40, 0.46, bf.y));
                    vec3 stone = mix(vec3(0.560, 0.545, 0.500), vec3(0.400, 0.400, 0.360), gap);
                    vec3 c = grass;
                    c = mix(c, grass * 0.78, cut(m.g + wob, 0.42)); c = mix(c, sand, cut(m.g + wob, 0.48));
                    c = mix(c, grass * 0.80, cut(m.r + wob, 0.34)); c = mix(c, dirt, cut(m.r + wob, 0.41));
                    c = mix(c, grass * 0.80, cut(m.b + wob, 0.40)); c = mix(c, stone, cut(m.b + wob, 0.47));
                    diffuseColor.rgb = c;
                }`);
        }
    }));
    ground.receiveShadow = true;
    ground.frustumCulled = false;

    const seaUniforms = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    Object.assign(seaUniforms, bendUniforms, own);
    const sea = new THREE.Mesh(plane(1), new THREE.ShaderMaterial({
        uniforms: seaUniforms, fog: true, transparent: true,
        vertexShader: `#include <fog_pars_vertex>
            ${BEND_GLSL}
            varying vec2 vFlat;
            void main() {
                vFlat = position.xz;
                vec3 w = position; w.y = ${WATER_Y} + sin(uTime * 0.9) * 0.025;
                vec4 mvPosition = viewMatrix * vec4(bendWorld(w), 1.0);
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `#include <common>
            #include <fog_pars_fragment>
            uniform float uTime;
            ${SHAPE_GLSL}
            void main() {
                float deep = maskAt(vFlat).a;
                vec2 q = vFlat;
                float wave = sin(q.x * 2.6 + uTime * 0.8 + sin(q.y * 2.1 + uTime * 0.5)) * sin(q.y * 4.6 - uTime * 0.6 + sin(q.x * 1.3));
                vec3 c = mix(vec3(0.200, 0.640, 0.640), vec3(0.050, 0.360, 0.560), smoothstep(0.55, 1.0, deep));
                float glint = smoothstep(0.90, 0.94, wave);
                c = mix(c, vec3(0.62, 0.90, 0.92), glint * 0.35);
                float edge = 0.575 + 0.02 * sin(uTime * 0.9) + 0.01 * sin(q.x * 3.0 + uTime);
                float foam = 1.0 - smoothstep(edge, edge + 0.03, deep);
                float ring = smoothstep(edge + 0.10, edge + 0.12, deep) - smoothstep(edge + 0.13, edge + 0.15, deep);
                c = mix(c, vec3(0.95), max(foam, ring * 0.45));
                gl_FragColor = vec4(c, (mix(0.62, 0.90, smoothstep(0.5, 1.0, deep)) + foam * 0.2) * smoothstep(0.525, 0.555, deep));
                #include <colorspace_fragment>
                #include <fog_fragment>
            }`
    }));
    sea.frustumCulled = false;
    return { ground, sea, heightAt };
}
