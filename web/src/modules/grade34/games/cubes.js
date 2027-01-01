// 積木山（積木視圖）的畫面。出題在 cubeslogic.js，共用的版面在 quiz.js。
// 積木的正面是正方形，上面和右面是長方形推斜（Pixi 的 skew）：core/ui 沒有畫斜面的積木，這樣不用碰 core。
// 畫的順序：後排先畫、同一排左邊先畫、同一疊下面先畫，前面的自然蓋住後面的。
import * as ui from '../../../core/ui.js';
import { T } from '../theme.js';
import { createQuiz } from './quiz.js';
import { CUBES_LEVELS, makeCubesRound } from './cubeslogic.js';

const FACE = 0xFFD98A, EDGE = 0x8A6420, SIDE = 0xC98F2E, TOP = 0xFFF1C9;
const SLANT = Math.SQRT2;  // Pixi 的 skew 推 45 度會把那一邊壓成 0.707 倍，先放大回來，斜面才接得上隔壁的積木
const DEPTH = 0.42;     // 往後一排，往右上錯開多少（一個積木邊長的幾成）
const LINE = 6;         // 兩個積木中間的切線多寬（每一面四周各留一半）
const CAPTION = 44;     // 積木下面留給「前面」兩個字的高度

function drawFigure(q, figure, keep, narrow) {
    const h = q.h, rows = h.length, cols = h[0].length, top = Math.max(...h.map(r => Math.max(...r)));
    // 高度照這一塊實際有多高算（手機比較扁），「前面」兩個字才不會掉到下面的選項卡後面
    const S = Math.min(92, Math.min(360, figure.h - CAPTION) / (top + rows * DEPTH), (narrow ? 760 : 1000) / (cols + rows * DEPTH));
    const D = S * DEPTH;
    const width = cols * S + rows * D, height = top * S + rows * D, bottom = (CAPTION - height) / 2;
    for (let y = rows - 1; y >= 0; y--) {
        for (let x = 0; x < cols; x++) {
            for (let z = 0; z < h[y][x]; z++) {
                const px = -width / 2 + x * S + y * D + S / 2, py = bottom + z * S + y * D + S / 2;
                // 每一面都先鋪一片深色、上面再放小一圈的，三個面四周都有線：少了線，隔壁的積木會黏成一塊長方形，數不出來
                // 上面和右面：長方形推斜成平行四邊形（Pixi 的 skew）；往後那個方向的長度推斜會壓短，線的寬度也要先放大
                const plate = (name, color, x0, y0, w, t, skewX, skewY) => {
                    const node = keep(ui.solid(name, figure, color));
                    ui.place(node, [0.5, 0.5], [0.5, 0.5], [x0, y0], [w, t]);
                    node.skew.set(skewX, skewY);
                };
                const tx = px + D / 2, ty = py + S / 2 + D / 2, sx = px + S / 2 + D / 2, sy = py + D / 2, deep = D * SLANT;
                plate('TopEdge', EDGE, tx, ty, S, deep, -Math.PI / 4, 0);
                plate('Top', TOP, tx, ty, S - LINE * SLANT, deep - LINE * SLANT, -Math.PI / 4, 0);
                plate('SideEdge', EDGE, sx, sy, deep, S, 0, -Math.PI / 4);
                plate('Side', SIDE, sx, sy, deep - LINE * SLANT, S - LINE * SLANT, 0, -Math.PI / 4);
                plate('Edge', EDGE, px, py, S, S, 0, 0);
                plate('Face', FACE, px, py, S - LINE, S - LINE, 0, 0);
            }
        }
    }
    const front = keep(ui.text('Front', figure, '↑ 前面', 28, T.dim));
    ui.place(front, [0.5, 0.5], [0.5, 0.5], [-width / 2 + cols * S / 2, bottom - 24], [200, 34]);
    const right = keep(ui.text('Right', figure, '← 右邊', 28, T.dim, { align: 'left' }));
    ui.place(right, [0.5, 0.5], [0.5, 0.5], [width / 2 + 110, bottom + D], [180, 34]);
}

function drawChoice(view, card) {
    const cell = Math.min(46, 150 / view.rows, 210 / view.cols);
    view.cells.forEach((row, y) => row.forEach((on, x) => {
        const node = ui.rounded('Cell', card, on ? FACE : T.panel, on ? 1 : 0.55, 6);
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [(x - (view.cols - 1) / 2) * cell, ((view.rows - 1) / 2 - y) * cell], [cell - 5, cell - 5]);
    }));
}

export function create(parent, nav) {
    return createQuiz(parent, nav, { id: 'cubes', title: '積木山', levels: CUBES_LEVELS, round: level => makeCubesRound(level), drawFigure, drawChoice });
}
