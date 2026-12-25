// 滾筒狀的世界：所有東西照平的擺、照平的算（走路、碰撞、影子都是平的），
// 只有「畫到畫面上」的最後一步，才在頂點著色器裡把整個世界捲到一個橫躺的圓筒上。
// 圓筒的最高點永遠跟著鏡頭看的地方（centerZ），所以隊員腳下是平的，越遠越往下彎。
import * as THREE from './vendor/three.module.min.js';

export const bendUniforms = {
    uRadius: { value: 40 },     // 圓筒的半徑（格）；越小彎得越明顯
    uCenterZ: { value: 0 },
    uTime: { value: 0 },
    uHero: { value: new THREE.Vector3(0, 0, -10) }    // 隊員在鏡頭座標裡的位置（擋住她的樹要變透明）
};

export const BEND_GLSL = `
uniform float uRadius;
uniform float uCenterZ;
uniform float uTime;
vec3 bendWorld(vec3 p) {
    float a = clamp((p.z - uCenterZ) / uRadius, -1.5, 1.5);
    float r = uRadius + p.y;
    return vec3(p.x, r * cos(a) - uRadius, uCenterZ + r * sin(a));
}`;

const PROJECT = `
vec4 mvPosition = modelMatrix * vec4(transformed, 1.0);
mvPosition.xyz = bendWorld(mvPosition.xyz);
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`;

/** 讓一個材質會彎。options.sway＝葉子會被風吹；options.seeThrough＝擋在隊員前面的時候挖成網點；options.patch(shader)＝再加自己的。 */
export function bendable(material, options) {
    const o = options || {};
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, bendUniforms);
        const sway = o.sway ? 'float sw = max(0.0, transformed.y - 0.8); transformed.x += sin(uTime * 1.3 + position.x * 0.7 + position.z) * 0.012 * sw * sw;' : '';
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\n' + BEND_GLSL + (o.seeThrough ? '\nvarying vec3 vSeen;' : ''))
            .replace('#include <project_vertex>', sway + PROJECT + (o.seeThrough ? '\nvSeen = mvPosition.xyz;' : ''));
        if (o.seeThrough) {
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nuniform vec3 uHero;\nvarying vec3 vSeen;')
                .replace('#include <clipping_planes_fragment>', `
                    if (-vSeen.z < -uHero.z - 0.5) {
                        float away = length(vSeen.xy / -vSeen.z - uHero.xy / -uHero.z) * -uHero.z;
                        float keep = smoothstep(0.7, 1.35, away) * 0.8 + 0.2;
                        vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
                        float dither = fract((cell.x * 5.0 + cell.y * 3.0 + mod(cell.x * cell.y, 4.0) * 7.0) / 16.0 + 0.03);
                        if (dither > keep) discard;
                    }`);
        }
        if (o.patch) o.patch(shader);
    };
    material.customProgramCacheKey = () => 'bend' + (o.sway ? 's' : '') + (o.seeThrough ? 't' : '') + (o.key || '');
    return material;
}

/** 平的世界座標 → 彎過之後的位置（跟著色器同一條算式）。 */
export function bendPoint(p, out) {
    const R = bendUniforms.uRadius.value, z0 = bendUniforms.uCenterZ.value;
    const a = Math.max(-1.5, Math.min(1.5, (p.z - z0) / R)), r = R + p.y;
    return out.set(p.x, r * Math.cos(a) - R, z0 + r * Math.sin(a));
}

/** 手指點的那條線打到圓筒表面的哪裡，再攤平回地圖座標；點到天空回 null。 */
export function pickGround(ray, out) {
    const R = bendUniforms.uRadius.value, z0 = bendUniforms.uCenterZ.value;
    const oy = ray.origin.y + R, oz = ray.origin.z - z0, dy = ray.direction.y, dz = ray.direction.z;
    const a = dy * dy + dz * dz, b = oy * dy + oz * dz, c = oy * oy + oz * oz - R * R, d = b * b - a * c;
    if (d < 0) return null;
    const t = (-b - Math.sqrt(d)) / a;
    if (t < 0) return null;
    return out.set(ray.origin.x + ray.direction.x * t, 0, z0 + R * Math.atan2(oz + dz * t, oy + dy * t));
}
