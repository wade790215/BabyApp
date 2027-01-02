// 天平島（天平推理）的出題。純函式，不 import 任何東西，Node 可以直接測。
// 一題：{ scales: [{ left, right }], prompt, mode: 'number'|'choice', answer, lead, unit, choices, hint, weights }
//   left／right 是一串東西：{ f: 水果代號, n: 幾個 } 或 { w: 幾公克的砝碼 }。天平都是平的（兩邊一樣重）。
//   weights 是每種水果「其實」多重（只給測試驗天平平不平，畫面不顯示）。
// 這是代數的前身：用換的、拿掉一樣的、平分，不用寫 x。

export const SCALE_ROUND = 5;
// 題目一律說「幾個」，所以只放量詞是「個」也順的水果（香蕉要說「根」、葡萄要說「顆」，不放）
export const FRUITS = {
    apple: { name: '蘋果', ch: '蘋', color: 0xFF7B6B },
    orange: { name: '橘子', ch: '橘', color: 0xFFA94D },
    pear: { name: '梨子', ch: '梨', color: 0x5ED6A8 },
    plum: { name: '李子', ch: '李', color: 0xC3A6FF },
    mango: { name: '芒果', ch: '芒', color: 0xFFD166 },
    melon: { name: '甜瓜', ch: '瓜', color: 0x6FCBFF }
};
const IDS = Object.keys(FRUITS);

const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
function pick(r, count) {
    const a = IDS.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, count);
}
const name = id => FRUITS[id].name;
const F = (f, n = 1) => ({ f, n });
const W = w => ({ w });
const numberQ = (scales, prompt, lead, answer, unit, hint, weights) => ({ scales, prompt, mode: 'number', lead, answer, unit, hint, weights });

function swap(r) {
    const [a, b] = pick(r, 2), k = int(r, 2, 4), m = int(r, 2, 3);
    return numberQ([{ left: [F(a)], right: [F(b, k)] }], m + ' 個' + name(a) + '和幾個' + name(b) + '一樣重？', m + ' 個' + name(a) + '＝', m * k, '個' + name(b),
        '1 個' + name(a) + '換 ' + k + ' 個' + name(b) + '，' + m + ' 個就換 ' + m + ' 次。', { [a]: k, [b]: 1 });
}
function takeAway(r) {
    const [a, b] = pick(r, 2), x = int(r, 1, 3), k = int(r, 2, 4);
    return numberQ([{ left: [F(a), F(b, x)], right: [F(b, x + k)] }], '1 個' + name(a) + '和幾個' + name(b) + '一樣重？', '1 個' + name(a) + '＝', k, '個' + name(b),
        '兩邊各拿掉 ' + x + ' 個' + name(b) + '，天平還是平的。', { [a]: k, [b]: 1 });
}
function share(r) {
    const [a, b] = pick(r, 2), m = int(r, 2, 3), k = int(r, 2, 3);
    return numberQ([{ left: [F(a, m)], right: [F(b, m * k)] }], '1 個' + name(a) + '和幾個' + name(b) + '一樣重？', '1 個' + name(a) + '＝', k, '個' + name(b),
        '把右邊的' + name(b) + '平分成 ' + m + ' 堆，一堆對一個' + name(a) + '。', { [a]: k, [b]: 1 });
}
function heavier(r) {
    const [a, b] = pick(r, 2), m = int(r, 2, 3), n = m + int(r, 1, 2);
    const light = r() < 0.5;
    // m 個 a ＝ n 個 b（n 比較多），所以 a 比較重
    return {
        scales: [{ left: [F(a, m)], right: [F(b, n)] }], prompt: '1 個' + name(a) + '和 1 個' + name(b) + '，哪一個比較' + (light ? '輕' : '重') + '？',
        mode: 'choice', choices: [name(a), name(b), '一樣重'], answer: light ? 1 : 0,
        hint: '兩邊一樣重，可是' + name(b) + '要比較多個才夠，所以一個' + name(b) + '比較輕。', weights: { [a]: n, [b]: m }
    };
}
function relay(r) {
    const [a, b, c] = pick(r, 3), x = int(r, 2, 3), y = int(r, 2, 3);
    return numberQ([{ left: [F(a)], right: [F(b, x)] }, { left: [F(b)], right: [F(c, y)] }], '1 個' + name(a) + '和幾個' + name(c) + '一樣重？', '1 個' + name(a) + '＝', x * y, '個' + name(c),
        '先把' + name(a) + '換成 ' + x + ' 個' + name(b) + '，再把每個' + name(b) + '換成 ' + y + ' 個' + name(c) + '。', { [a]: x * y, [b]: y, [c]: 1 });
}
function grams(r) {
    const [a] = pick(r, 1), m = int(r, 2, 3), g = int(r, 2, 9), w = int(r, 1, 9);
    return numberQ([{ left: [F(a, m), W(w)], right: [W(m * g + w)] }], '1 個' + name(a) + '是幾公克？（方塊上的數字是公克）', '1 個' + name(a) + '＝', g, '公克',
        '先把 ' + w + ' 公克拿掉，右邊剩 ' + (m * g) + ' 公克，再平分給 ' + m + ' 個' + name(a) + '。', { [a]: g });
}
function bothSides(r) {
    const [a, b] = pick(r, 2), p = int(r, 1, 2), q = int(r, 1, 2), k = int(r, 2, 3);
    return numberQ([{ left: [F(a, p + 1), F(b, q)], right: [F(a, p), F(b, q + k)] }], '1 個' + name(a) + '和幾個' + name(b) + '一樣重？', '1 個' + name(a) + '＝', k, '個' + name(b),
        '兩邊一樣的東西可以一起拿掉：各拿掉 ' + p + ' 個' + name(a) + '和 ' + q + ' 個' + name(b) + '。', { [a]: k, [b]: 1 });
}
function relayShare(r) {
    const [a, b, c] = pick(r, 3), m = int(r, 2, 3), x = int(r, 2, 3), y = int(r, 2, 3);
    return numberQ([{ left: [F(a, m)], right: [F(b, m * x)] }, { left: [F(b)], right: [F(c, y)] }], '1 個' + name(a) + '和幾個' + name(c) + '一樣重？', '1 個' + name(a) + '＝', x * y, '個' + name(c),
        '先看左邊的天平：1 個' + name(a) + '是 ' + x + ' 個' + name(b) + '。再換成' + name(c) + '。', { [a]: x * y, [b]: y, [c]: 1 });
}
function sumAndGap(r) {
    const [a, b] = pick(r, 2), small = int(r, 2, 8), gap = int(r, 1, 5);
    const big = small + gap;
    return numberQ([{ left: [F(a), F(b)], right: [W(big + small)] }, { left: [F(a)], right: [F(b), W(gap)] }], '1 個' + name(a) + '是幾公克？', '1 個' + name(a) + '＝', big, '公克',
        '右邊的天平說' + name(a) + '比' + name(b) + '重 ' + gap + ' 公克。把左邊天平的' + name(a) + '換成「' + name(b) + '加 ' + gap + '」試試看。', { [a]: big, [b]: small });
}
const ALL = [swap, takeAway, share, heavier, relay, grams, bothSides, relayShare, sumAndGap];
function mixed(r) { return ALL[int(r, 4, ALL.length - 1)](r); }

export const SCALE_LEVELS = [
    { title: '換換看', make: swap },
    { title: '拿掉一樣的', make: takeAway },
    { title: '平分', make: share },
    { title: '誰比較重', make: heavier },
    { title: '接力換', make: relay },
    { title: '幾公克', make: grams },
    { title: '兩邊都有', make: bothSides },
    { title: '接力再平分', make: relayShare },
    { title: '合起來和相差', make: sumAndGap },
    { title: '天平大師', make: mixed }
];

/** 一關的題目：盡量不重複。 */
export function makeScaleRound(level, random = Math.random, count = SCALE_ROUND) {
    const make = SCALE_LEVELS[level].make, out = [], seen = new Set();
    for (let tries = 0; out.length < count && tries < 200; tries++) {
        const q = make(random), key = JSON.stringify([q.scales, q.prompt]);
        if (seen.has(key) && tries < 150) continue;
        seen.add(key);
        out.push(q);
    }
    return out;
}

/** 一邊多重（測試用）。 */
export function sideWeight(side, weights) {
    return side.reduce((sum, item) => sum + (item.w !== undefined ? item.w : weights[item.f] * item.n), 0);
}
