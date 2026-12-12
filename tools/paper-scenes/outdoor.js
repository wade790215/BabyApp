// 戶外的地點共用的東西（flat 畫法，2026-12-12）：幼稚園的院子、公園、之後的滑步車都用這一份，顏色才會一樣。
import * as props from './props.js';

// 草地、院子的沙地、天空、小山、深一階的草地（看小動物那一塊）
export const FLAT = { lawn: '#d5ecc0', yard: '#fbeccb', sky: '#cdeafa', hillA: '#bfe3b0', hillB: '#a9d79c', patch: '#c3e2aa' };
// 戶外的鏡頭：壓低到 30 度（原本 40），最後面才看得到天空和小山。寫在情境或地點的 view 裡。
export const OUTDOOR_VIEW = { pitch: 30 };

/**
 * 最後面那一片天空和小山（一張很寬的紙卡，像教室的牆）。
 * near：這張卡離鏡頭比較近的世界用（公園）——山矮一點、雲和太陽低一點，不然畫面上只看得到山、看不到天空。
 */
export const backdrop = ({ near = false } = {}) => props.piece((g, ink) => {
  const hill = near ? [1.7, 1.0] : [9.5, 6], sky = near ? 2.55 : 18, k = near ? 0.3 : 1;
  g.fillStyle = ink(FLAT.sky); props.D.rect(g, -70, 0, 140, 26);
  g.fillStyle = ink('#ffffff'); props.many(g, () => { for (const [cx, dy, s] of [[-30, 0.5, 1.2], [-9, 3.5, 0.9], [14, 0, 1.3], [33, 3, 1]]) { const cy = sky + (near ? dy * 0.12 : dy - 1.5); props.D.ell(g, cx * (near ? 0.3 : 1), cy, 4.2 * s * k, 1.5 * s * k); props.D.ell(g, cx * (near ? 0.3 : 1) + 2.6 * s * k, cy + 1.1 * s * k, 2.6 * s * k, 1.5 * s * k); props.D.ell(g, cx * (near ? 0.3 : 1) - 2.4 * s * k, cy + 0.6 * s * k, 2.2 * s * k, 1.2 * s * k); } });
  g.fillStyle = ink('#ffe08a'); props.D.ell(g, near ? -5.6 : 24, near ? 2.8 : 21.5, near ? 0.6 : 2.2, near ? 0.6 : 2.2);
  g.fillStyle = ink(FLAT.hillA); props.many(g, () => { for (const cx of [-52, -18, 20, 55]) props.D.ell(g, cx, 0, 24, hill[0]); });
  g.fillStyle = ink(FLAT.hillB); props.many(g, () => { for (const cx of [-36, 2, 38]) props.D.ell(g, cx, 0, 20, hill[1]); });
}, 70, 26, '天空', 14);
