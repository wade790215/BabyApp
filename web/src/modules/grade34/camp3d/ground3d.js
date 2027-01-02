// 營地 3D 的地面：整張地圖畫成一張圖，貼在一片切得很細的平面上，外面再鋪一片海。
import * as THREE from '../../../../vendor/three.module.min.js';
import { hash2 } from '../campgrid.js';
import { bend, lambert } from './bend.js';

export const MARGIN = 4;                                  // 地圖外面多畫幾格（邊緣那一格的地形往外延伸）
export const COLORS = { grass: '#8ED36B', grass2: '#7FC95E', grass3: '#9ADB78', dirt: '#E2C28A', sand: '#F5E3A8', stone: '#C9C3D6', water: '#58C4DD', foam: '#DFF6FB' };

function groundTexture(map) {
    const groundAt = (c, r) => map.ground[Math.max(0, Math.min(map.rows - 1, r))][Math.max(0, Math.min(map.cols - 1, c))];
    const S = 56, W = map.cols + MARGIN * 2, H = map.rows + MARGIN * 2;
    const cv = document.createElement('canvas');
    cv.width = W * S; cv.height = H * S;
    const g = cv.getContext('2d');
    g.fillStyle = COLORS.water;
    g.fillRect(0, 0, cv.width, cv.height);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // 一種地形畫成一團：每格一個圓，跟右邊、下面同一種的用粗的圓頭線連起來，邊緣就是圓的
    const blob = (is, color, width) => {
        g.strokeStyle = color; g.lineWidth = width * S;
        g.beginPath();
        for (let r = -MARGIN; r < map.rows + MARGIN; r++) for (let c = -MARGIN; c < map.cols + MARGIN; c++) {
            if (!is(groundAt(c, r))) continue;
            const x = (c + MARGIN + 0.5) * S, y = (r + MARGIN + 0.5) * S;
            g.moveTo(x, y); g.lineTo(x + 0.01, y);
            if (c + 1 < map.cols + MARGIN && is(groundAt(c + 1, r))) { g.moveTo(x, y); g.lineTo(x + S, y); }
            if (r + 1 < map.rows + MARGIN && is(groundAt(c, r + 1))) { g.moveTo(x, y); g.lineTo(x, y + S); }
        }
        g.stroke();
        g.fillStyle = color;
        const k = S * 0.3;
        for (let r = -MARGIN; r < map.rows + MARGIN - 1; r++) for (let c = -MARGIN; c < map.cols + MARGIN - 1; c++) {
            if (is(groundAt(c, r)) && is(groundAt(c + 1, r)) && is(groundAt(c, r + 1)) && is(groundAt(c + 1, r + 1))) g.fillRect((c + MARGIN + 1) * S - k / 2, (r + MARGIN + 1) * S - k / 2, k, k);
        }
    };
    const land = (t) => t !== 'water';
    blob(land, COLORS.foam, 1.62);
    blob(land, COLORS.sand, 1.42);
    blob((t) => t !== 'water' && t !== 'sand', COLORS.grass, 1.3);
    // 草地上深淺不一的小三角（一格兩三個，位置照格子算，每次都一樣）
    for (let r = -MARGIN; r < map.rows + MARGIN; r++) for (let c = -MARGIN; c < map.cols + MARGIN; c++) {
        if (groundAt(c, r) !== 'grass') continue;
        for (let i = 0; i < 3; i++) {
            const x = (c + MARGIN + hash2(c, r, 11 + i)) * S, y = (r + MARGIN + hash2(c, r, 21 + i)) * S, k = S * (0.07 + 0.05 * hash2(c, r, 31 + i));
            g.fillStyle = hash2(c, r, 41 + i) < 0.5 ? COLORS.grass2 : COLORS.grass3;
            g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k, y + k * 0.7); g.lineTo(x - k, y + k * 0.7); g.closePath(); g.fill();
        }
    }
    blob((t) => t === 'dirt', '#D3B078', 1.02);
    blob((t) => t === 'dirt', COLORS.dirt, 0.9);
    blob((t) => t === 'stone', '#B4ADC4', 1.0);
    blob((t) => t === 'stone', COLORS.stone, 0.88);
    // 小花
    for (const k of Object.keys(map.flowers)) {
        const p = k.split(','), c = +p[0], r = +p[1];
        for (let i = 0; i < 4; i++) {
            const x = (c + MARGIN + 0.15 + 0.7 * hash2(c, r, 51 + i)) * S, y = (r + MARGIN + 0.15 + 0.7 * hash2(c, r, 61 + i)) * S;
            g.fillStyle = ['#ffffff', '#FFE066', '#FF9EBB', '#ffffff'][i];
            for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + Math.cos(j * 1.257) * S * 0.07, y + Math.sin(j * 1.257) * S * 0.07, S * 0.05, 0, 6.3); g.fill(); }
            g.fillStyle = '#F2B134'; g.beginPath(); g.arc(x, y, S * 0.04, 0, 6.3); g.fill();
        }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;                   // 不是 2 的次方的圖，舊 iPad（WebGL 1）不能做 mipmap
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
}

/** 把一個 group 底下的 geometry、material、貼圖全部釋放掉。 */
export function disposeGroup(group) {
    group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.isInstancedMesh) o.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) { if (m.map) m.map.dispose(); m.dispose(); }
    });
}

/** 地面（一片貼著整張地圖的平面）加外面的海。map 是 parseMap 的結果，CAMP_MAP 是原始的地圖資料。 */
export function createGround(map, CAMP_MAP) {      // eslint-disable-line no-unused-vars
    const group = new THREE.Group();
    const W = map.cols + MARGIN * 2, H = map.rows + MARGIN * 2;
    const geo = new THREE.PlaneGeometry(W, H, 1, H * 2).rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(geo, bend(new THREE.MeshLambertMaterial({ map: groundTexture(map) })));
    ground.position.set(map.cols / 2, 0, map.rows / 2);
    group.add(ground);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 120, 1, 120).rotateX(-Math.PI / 2), lambert(COLORS.water));
    sea.position.set(map.cols / 2, -0.03, map.rows / 2);
    group.add(sea);
    group.traverse((o) => { o.frustumCulled = false; });      // 彎過之後的位置跟原本的不一樣，不能照原本的位置判斷看不看得到
    return { group, dispose() { disposeGroup(group); } };
}
