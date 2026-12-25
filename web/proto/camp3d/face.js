// 臉：眼睛、眉毛、腮紅、嘴巴畫在一張小圖上，再貼到頭的正面（所以可以畫得很細、換表情只要換圖）。
import * as THREE from './vendor/three.module.min.js';

export const FACE = 0.29;       // 圖的一半是頭上的多寬；圖的中心＝頭的中心
const SIZE = 512, INK = '#4a2a20';

function drawEye(g, side, open) {
    g.save();
    g.translate(side * 0.118, -0.028);
    g.scale(side, 1);           // 畫的是右邊那隻，外側朝 +x
    g.lineCap = g.lineJoin = 'round';
    if (open < 0.2) {
        g.strokeStyle = INK; g.lineWidth = 0.0105;
        g.beginPath(); g.moveTo(-0.043, 0.012); g.quadraticCurveTo(0, 0.04, 0.045, 0.01); g.stroke();
        g.lineWidth = 0.007;
        g.beginPath(); g.moveTo(0.04, 0.014); g.lineTo(0.058, 0.02); g.stroke();
    } else {
        const h = 0.058 * open, top = -h, lid = () => { g.moveTo(-0.045, 0.004); g.bezierCurveTo(-0.04, top * 1.12, 0.03, top * 1.3, 0.05, -0.004); };
        const shape = () => { g.beginPath(); lid(); g.bezierCurveTo(0.047, 0.06, -0.036, 0.066, -0.045, 0.004); g.closePath(); };
        shape(); g.fillStyle = '#fffdf8'; g.fill();
        g.save(); shape(); g.clip();
        g.translate(-0.001, 0.002);
        const iris = g.createLinearGradient(0, -0.05, 0, 0.05);
        iris.addColorStop(0, '#3a1d14'); iris.addColorStop(0.5, '#70402a'); iris.addColorStop(1, '#b9774a');
        g.fillStyle = iris; g.beginPath(); g.ellipse(0, 0, 0.034, 0.047, 0, 0, 7); g.fill();
        g.strokeStyle = '#3a1d14'; g.lineWidth = 0.005; g.stroke();
        g.fillStyle = '#26110c'; g.beginPath(); g.ellipse(0, -0.002, 0.017, 0.025, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,214,160,.55)'; g.beginPath(); g.ellipse(0, 0.03, 0.019, 0.009, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(74,42,32,.25)'; g.fillRect(-0.06, -0.08, 0.12, 0.08 + top * 0.55);       // 眼皮的影子
        g.fillStyle = '#ffffff';            // 兩隻眼睛的亮點在同一邊（光從左上來）
        g.beginPath(); g.ellipse(-side * 0.013, -0.02, 0.0115, 0.0145, 0, 0, 7); g.fill();
        g.beginPath(); g.arc(side * 0.014, 0.019, 0.0055, 0, 7); g.fill();
        g.restore();
        g.strokeStyle = INK; g.lineWidth = 0.0115;
        g.beginPath(); lid(); g.stroke();
        g.lineWidth = 0.0075;               // 眼尾兩根睫毛
        g.beginPath(); g.moveTo(0.047, -0.008); g.lineTo(0.063, -0.02); g.moveTo(0.04, -0.024); g.lineTo(0.054, -0.038); g.stroke();
        g.strokeStyle = 'rgba(150,84,58,.55)'; g.lineWidth = 0.0045;
        g.beginPath(); g.moveTo(-0.026, 0.052); g.quadraticCurveTo(0.004, 0.06, 0.032, 0.046); g.stroke();
        g.beginPath(); g.moveTo(-0.03, top - 0.013); g.quadraticCurveTo(0.004, top - 0.026, 0.038, top - 0.008); g.stroke();   // 雙眼皮
    }
    g.fillStyle = '#7d4430';                // 眉毛：中間粗、兩頭尖
    g.beginPath(); g.moveTo(-0.04, -0.098); g.quadraticCurveTo(0.004, -0.126, 0.052, -0.1); g.quadraticCurveTo(0.004, -0.112, -0.04, -0.098); g.fill();
    g.strokeStyle = '#7d4430'; g.lineWidth = 0.004; g.stroke();
    g.restore();
}

function drawMouth(g, big) {
    g.lineCap = g.lineJoin = 'round';
    if (big) {
        const shape = () => { g.beginPath(); g.moveTo(-0.048, 0.113); g.quadraticCurveTo(0, 0.127, 0.048, 0.113); g.quadraticCurveTo(0.036, 0.172, 0, 0.172); g.quadraticCurveTo(-0.036, 0.172, -0.048, 0.113); g.closePath(); };
        shape(); g.fillStyle = '#8e3a33'; g.fill();
        g.save(); shape(); g.clip();
        g.fillStyle = '#f58d84'; g.beginPath(); g.ellipse(0, 0.172, 0.03, 0.021, 0, 0, 7); g.fill();
        g.fillStyle = '#fffaf2'; g.beginPath(); g.ellipse(0, 0.113, 0.038, 0.0145, 0, 0, 7); g.fill();
        g.restore();
        shape(); g.strokeStyle = '#7a3a2c'; g.lineWidth = 0.006; g.stroke();
    } else {
        g.strokeStyle = '#8f4636'; g.lineWidth = 0.0085;
        g.beginPath(); g.moveTo(-0.05, 0.118); g.quadraticCurveTo(0, 0.153, 0.05, 0.118); g.stroke();
        g.lineWidth = 0.006;                // 嘴角的小窩、下唇的一點影子
        g.beginPath(); g.moveTo(-0.056, 0.112); g.lineTo(-0.049, 0.122); g.moveTo(0.056, 0.112); g.lineTo(0.049, 0.122); g.stroke();
        g.strokeStyle = 'rgba(200,110,80,.4)'; g.beginPath(); g.moveTo(-0.014, 0.16); g.quadraticCurveTo(0, 0.165, 0.014, 0.16); g.stroke();
    }
}

function draw(skin, open, big) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext('2d');
    g.fillStyle = skin; g.fillRect(0, 0, SIZE, SIZE);
    g.translate(SIZE / 2, SIZE / 2); g.scale(SIZE / 2 / FACE, SIZE / 2 / FACE);
    for (const side of [-1, 1]) {
        g.save(); g.translate(side * 0.178, 0.066); g.scale(1, 0.68);
        const pink = g.createRadialGradient(0, 0, 0, 0, 0, 0.062);
        pink.addColorStop(0, 'rgba(255,128,108,.5)'); pink.addColorStop(0.5, 'rgba(255,134,112,.32)'); pink.addColorStop(1, 'rgba(255,140,118,0)');
        g.fillStyle = pink; g.fillRect(-0.07, -0.07, 0.14, 0.14);
        g.restore();
        drawEye(g, side, open);
    }
    g.fillStyle = 'rgba(196,112,78,.35)'; g.beginPath(); g.ellipse(0, 0.068, 0.016, 0.006, 0, 0, 7); g.fill();     // 鼻子下面的影子
    drawMouth(g, big);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

/** look(眼睛開多少 0～1, 嘴巴有沒有張開) 回那張臉；用到才畫，畫過就留著。 */
export function buildFaces(skin) {
    const kept = {};
    return (open, big) => {
        const lid = open > 0.75 ? 1 : open > 0.3 ? 0.55 : 0, key = lid + (big ? 'b' : 's');
        return kept[key] || (kept[key] = draw(skin, lid, big));
    };
}
