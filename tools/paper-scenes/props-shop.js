// 水果店店裡（web/src/modules/age2-4/screens/shop.js 的場景）用的紙卡：放水果的架子、放籃子的小木台。
// 牆和地板是照顧小熊那一套房間（world-room.js；顏色在 props-care.js 的 ROOMS.fruit、牆上掛的在 DECOR.fruit）。
// 鏡頭跟照顧小熊的房間一樣近：App 的那隻大小熊站在左邊，架子在右邊（跟工具櫃同一個位置、同一個大小，安全區才對得上）。
import { D, many, piece } from './props.js';

const R = 110;
const WOOD = '#e2ad6b', WOOD_DARK = '#c2854a', TRAY = '#fbf0d6', AWNING = '#f6a24e', WHITE = '#fffaf0';

// ---- 水果架：兩排三層、六格，每一格放一種水果（App 疊上去的）。上面一條遮陽棚 ------------------------------------------
const STAND_W = 3.3, STAND_H = 5.35;
// 格子在架子圖裡的位置（世界單位，底在 y = 0）。順序：上排左、上排右、中排左、中排右、下排左、下排右
const CELLS = [];
for (const [y0, y1] of [[3.42, 4.72], [1.98, 3.28], [0.54, 1.84]]) for (const [x0, x1] of [[-1.47, -0.08], [0.08, 1.47]]) CELLS.push([x0, y0, x1, y1]);
/** 每一格佔架子那張圖的哪裡（[左, 下, 右, 上]，0～1）：shots.js 的 marks 要的。 */
export const standCells = CELLS.map(([x0, y0, x1, y1]) => [(x0 + STAND_W / 2) / STAND_W, y0 / STAND_H, (x1 + STAND_W / 2) / STAND_W, y1 / STAND_H]);

export const fruitStand = () => piece((g, ink) => {
  const hw = STAND_W / 2;
  g.fillStyle = ink(WOOD_DARK); many(g, () => { D.rect(g, -hw + 0.2, 0, 0.42, 0.5, 0.12); D.rect(g, hw - 0.62, 0, 0.42, 0.5, 0.12); });   // 腳
  g.fillStyle = ink(WOOD); D.rect(g, -hw, 0.32, STAND_W, STAND_H - 0.72, 0.26);
  g.fillStyle = ink(TRAY); many(g, () => { for (const [x0, y0, x1, y1] of CELLS) D.rect(g, x0, y0, x1 - x0, y1 - y0, 0.2); });
  g.fillStyle = ink(WOOD_DARK, 'print'); many(g, () => { for (const [x0, y0, x1] of CELLS) D.rect(g, x0, y0, x1 - x0, 0.2, 0.08); });     // 每一格前面的一條木邊
  // 遮陽棚：橘白相間，下緣是一個一個半圓
  g.fillStyle = ink(AWNING); D.rect(g, -hw, STAND_H - 0.62, STAND_W, 0.62, 0.18);
  g.fillStyle = ink(WHITE, 'print'); many(g, () => { for (let i = 0; i < 4; i++) D.rect(g, -hw + 0.21 + i * 0.83, STAND_H - 0.56, 0.4, 0.5, 0.06); });
}, STAND_W + 0.3, STAND_H + 0.2, '水果架', R);

// ---- 放籃子的小木台（小熊和架子中間、靠前面）：籃子是 App 疊上去的，站在它上面 ----------------------------------------
const STEP_W = 1.7, STEP_H = 0.46;
/** 整張圖就是那一格：shop.js 把籃子放在它的上緣。 */
export const stepCells = [[0, 0, 1, 1]];
export const basketStep = () => piece((g, ink) => {
  g.fillStyle = ink(WOOD_DARK); many(g, () => { D.rect(g, -STEP_W / 2 + 0.12, 0, 0.3, 0.3, 0.08); D.rect(g, STEP_W / 2 - 0.42, 0, 0.3, 0.3, 0.08); });
  g.fillStyle = ink(WOOD); D.rect(g, -STEP_W / 2, 0.16, STEP_W, STEP_H - 0.16, 0.12);
}, STEP_W + 0.2, STEP_H + 0.2, '小木台', R);
