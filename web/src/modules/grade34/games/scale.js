// 天平島（天平推理）的畫面。出題在 scalelogic.js，共用的版面在 quiz.js。
// 圖：一個或兩個天平，兩邊盤子上放水果（圓的，上面一個字）和砝碼（方的，上面是公克數）。天平都是平的。
import * as ui from '../../../core/ui.js';
import { T } from '../theme.js';
import { createQuiz } from './quiz.js';
import { SCALE_LEVELS, FRUITS, makeScaleRound } from './scalelogic.js';

const TOKEN = 62;

function drawSide(keep, figure, side, cx, y, perRow) {
    const tokens = [];
    for (const item of side) {
        if (item.w !== undefined) tokens.push(item);
        else for (let i = 0; i < item.n; i++) tokens.push(item);
    }
    // 一排放不下的往上疊一排
    tokens.forEach((item, i) => {
        const row = Math.floor(i / perRow), inRow = Math.min(perRow, tokens.length - row * perRow), col = i % perRow;
        const pos = [(col - (inRow - 1) / 2) * (TOKEN + 4), 30 + TOKEN / 2 + row * (TOKEN + 4)];
        if (item.w !== undefined) {
            const weight = keep(ui.rounded('Weight', figure, T.cream, 1, 12));
            ui.place(weight, [cx, y], [cx, y], pos, [TOKEN + 14, TOKEN]);
            const label = ui.text('Label', weight, String(item.w), 40, T.dark, { bestFit: [14, 40] });
            ui.inset(label, 4);
        } else {
            const fruit = keep(ui.circle('Fruit', figure, FRUITS[item.f].color));
            ui.place(fruit, [cx, y], [cx, y], pos, [TOKEN, TOKEN]);
            const label = ui.text('Label', fruit, FRUITS[item.f].ch, 36, T.dark, { bestFit: [12, 36] });
            ui.inset(label, 6);
        }
    });
    const pan = keep(ui.rounded('Pan', figure, T.dim, 1, 8));
    ui.place(pan, [cx, y], [cx, y], [0, 20], [Math.min(perRow, Math.max(2, tokens.length)) * (TOKEN + 4) + 6, 14]);
}

function drawFigure(q, figure, keep) {
    const count = q.scales.length;
    q.scales.forEach((scale, i) => {
        const x0 = i / count, x1 = (i + 1) / count, mid = (x0 + x1) / 2, reach = (x1 - x0) * 0.25, y = 0.34;
        // 兩個天平並排的時候盤子窄一點，才不會碰在一起
        const perRow = count === 1 ? 5 : 3;
        drawSide(keep, figure, scale.left, mid - reach, y, perRow);
        drawSide(keep, figure, scale.right, mid + reach, y, perRow);
        const beam = keep(ui.rounded('Beam', figure, T.ink, 1, 6));
        ui.anchor(beam, [mid - reach, y], [mid + reach, y], [0, 2], [0, 14]);
        const post = keep(ui.rounded('Post', figure, T.ink, 1, 6));
        ui.place(post, [mid, y], [mid, y], [0, -34], [14, 84]);
        const foot = keep(ui.rounded('Foot', figure, T.ink, 1, 8));
        ui.place(foot, [mid, y], [mid, y], [0, -76], [110, 16]);
        const equal = keep(ui.text('Equal', figure, '一樣重', 28, T.dim));
        ui.place(equal, [mid, y], [mid, y], [0, -104], [200, 34]);
    });
}

export function create(parent, nav) {
    return createQuiz(parent, nav, { id: 'scale', title: '天平島', levels: SCALE_LEVELS, round: level => makeScaleRound(level), drawFigure });
}
