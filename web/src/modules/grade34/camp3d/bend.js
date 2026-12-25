// 滾筒：每個材質的頂點都繞著一根橫的軸彎下去（營地 3D 共用）。
// LOG.z＝彎的中心在世界的哪個 z、LOG.r＝滾筒半徑（越小越彎）；鏡頭每一幀會去寫它們。
import * as THREE from '../../../../vendor/three.module.min.js';

export const LOG = { z: { value: 0 }, r: { value: 15 } };
export const LOG_MAX = 1.45;

export function bend(mat) {
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uLogZ = LOG.z;
        shader.uniforms.uLogR = LOG.r;
        shader.vertexShader = 'uniform float uLogZ;\nuniform float uLogR;\n' + shader.vertexShader.replace('#include <project_vertex>', [
            'vec4 mvPosition = vec4( transformed, 1.0 );',
            '#ifdef USE_INSTANCING',
            '  mvPosition = instanceMatrix * mvPosition;',
            '#endif',
            'vec4 logW = modelMatrix * mvPosition;',
            'float logA = clamp( ( logW.z - uLogZ ) / uLogR, -' + LOG_MAX + ', ' + LOG_MAX + ' );',
            'float logRad = logW.y + uLogR;',
            'logW.y = logRad * cos( logA ) - uLogR;',
            'logW.z = uLogZ + logRad * sin( logA );',
            'mvPosition = viewMatrix * logW;',
            'gl_Position = projectionMatrix * mvPosition;'
        ].join('\n'));
    };
    return mat;
}

/** 跟 shader 同一條公式：平的世界座標 → 彎過之後的位置（點地面要用）。 */
export function bendPoint(x, y, z, out) {
    const a = Math.max(-LOG_MAX, Math.min(LOG_MAX, (z - LOG.z.value) / LOG.r.value)), rad = y + LOG.r.value;
    return out.set(x, rad * Math.cos(a) - LOG.r.value, LOG.z.value + rad * Math.sin(a));
}

export const lambert = (color, extra) => bend(new THREE.MeshLambertMaterial(Object.assign({ color }, extra)));
export const basic = (color, extra) => bend(new THREE.MeshBasicMaterial(Object.assign({ color }, extra)));
