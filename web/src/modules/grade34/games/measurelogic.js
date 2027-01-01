// 測量港（分數、小數、時間、單位、圖形、概數）的出題。不 import 任何東西，Node 可以直接測。
// 單元和題型是對著均一教育平台三、四年級的小節排的（docs/research/2026-12-24-均一三四年級數學題型.md）；題目全部是這裡自己出的。
//
// 一題的樣子：
//   { mode: 'choice', prompt, choices: [字串…], answer: 第幾個, hint, figure? }
//   { mode: 'fill',   prompt, frame: [片段…], blanks: [每一格的答案（字串）], swap?: [[i, j]…], hint, figure? }
// frame 的片段：字串｜{ blank: 第幾格 }｜{ frac: [上面, 下面] }（上下各是字串、數字或 { blank }）。
// 選項寫成 '3/8' 的，畫面會畫成上下的分數。swap＝這兩格對調也算對（長和寬）。
// figure：{ kind: 'bars', items: [{ n, d }] }（平分成 d 格、塗 n 格的紙帶）
//         { kind: 'line', from, to, ticks, marker }（數線：兩端的數、分幾格、問號在第幾格）
//         { kind: 'rect', w, h, wLabel, hLabel }（長方形和兩邊的長度）
//         { kind: 'chart', labels, values, max }（長條圖）
// 範圍照教育部學習扶助的「基本學習內容」（docs/research/2026-12-24-教育部學習扶助基本學習內容.md）：
// 單位只從大的換成小的、三年級的時間不跨小時進位。

export const MEASURE_ROUND = 6;   // 一關幾題

const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const one = (r, list) => list[Math.floor(r() * list.length)];
const step = (r, lo, hi, by) => lo + by * int(r, 0, Math.floor((hi - lo) / by));
function mix(r, list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
const B = i => ({ blank: i });
const F = (top, bottom) => ({ frac: [top, bottom] });
/** n 是「幾個 0.1」或「幾個 0.01」：變成 0.7、1.35 這樣的字。 */
const dec = (n, places = 1) => String(n / Math.pow(10, places));

function choiceQ(r, prompt, right, wrongs, extra) {
    const seen = new Set([right]);
    const others = [];
    for (const w of wrongs) {
        if (seen.has(w)) continue;
        seen.add(w);
        others.push(w);
    }
    const choices = mix(r, [right, ...mix(r, others).slice(0, 3)]);
    return Object.assign({ mode: 'choice', prompt, choices, answer: choices.indexOf(right) }, extra);
}
function fillQ(prompt, frame, blanks, extra) {
    return Object.assign({ mode: 'fill', prompt, frame, blanks: blanks.map(String) }, extra);
}
/** 兩個裡面哪個大（選項固定是這兩個加「一樣大」，不洗牌：左右就是題目的左右）。 */
function biggerQ(prompt, a, b, aIsBigger, extra) {
    return Object.assign({ mode: 'choice', prompt, choices: [a, b, '一樣大'], answer: aIsBigger ? 0 : 1 }, extra);
}

// ───────── 三年級 ─────────

function fractionRead(r) {
    const d = one(r, [2, 3, 4, 5, 6, 8, 10]);
    const n = int(r, 1, d - 1);
    const figure = { kind: 'bars', items: [{ n, d }] };
    const hint = '平分成幾份，下面（分母）就是幾；塗了幾份，上面（分子）就是幾。';
    if (r() < 0.5) {
        const right = n + '/' + d;
        return choiceQ(r, '一條紙帶平分成 ' + d + ' 份，塗了顏色的是整條的幾分之幾？', right,
            [(d - n) + '/' + d, n + '/' + (d + 1), (n + 1) + '/' + (d + 1), d + '/' + n, n + '/' + (d + 2)], { figure, hint });
    }
    return fillQ('看圖填填看：塗了顏色的是整條紙帶的幾分之幾？', [F(B(0), B(1))], [n, d], { figure, hint });
}

function fractionCompare(r) {
    if (r() < 0.5) {
        const d = one(r, [4, 5, 6, 8, 10]);
        const a = int(r, 1, d - 1);
        let b = int(r, 1, d - 2);
        if (b >= a) b++;
        return biggerQ('哪一個比較大？', a + '/' + d, b + '/' + d, a > b,
            { figure: { kind: 'bars', items: [{ n: a, d }, { n: b, d }] }, hint: '分母一樣，就是每一份一樣大：份數多的比較大。' });
    }
    const n = int(r, 1, 3);
    const pool = [2, 3, 4, 5, 6, 8, 10].filter(d => d > n);
    const [d1, d2] = mix(r, pool);
    return biggerQ('哪一個比較大？', n + '/' + d1, n + '/' + d2, d1 < d2,
        { figure: { kind: 'bars', items: [{ n, d: d1 }, { n, d: d2 }] }, hint: '分子一樣時，平分成越多份，每一份就越小。' });
}

function fractionAdd(r) {
    const d = one(r, [4, 5, 6, 7, 8, 9, 10, 12]);
    const hint = '分母一樣，每一份一樣大：只要算分子。';
    const kind = int(r, 0, 2);
    if (kind === 0) {
        const a = int(r, 1, d - 2), b = int(r, 1, d - 1 - a);
        return fillQ('算算看。', [F(a, d), '＋', F(b, d), '＝', F(B(0), d)], [a + b], { hint });
    }
    if (kind === 1) {
        const a = int(r, 2, d - 1), b = int(r, 1, a - 1);
        return fillQ('算算看。', [F(a, d), '－', F(b, d), '＝', F(B(0), d)], [a - b], { hint });
    }
    const a = int(r, 1, d - 2), b = int(r, 1, d - 1 - a);
    return fillQ('一個蛋糕平分成 ' + d + ' 塊，哥哥吃了 ' + a + ' 塊，妹妹吃了 ' + b + ' 塊。兩個人一共吃了幾分之幾個蛋糕？',
        [F(a, d), '＋', F(b, d), '＝', F(B(0), d)], [a + b], { hint });
}

function decimalOne(r) {
    const kind = int(r, 0, 3);
    if (kind === 0) {
        const from = int(r, 0, 3), k = int(r, 1, 9);
        return fillQ('數線上「？」的位置是多少？', ['？＝', B(0)], [dec(from * 10 + k)],
            { figure: { kind: 'line', from, to: from + 1, ticks: 10, marker: k }, hint: from + ' 到 ' + (from + 1) + ' 平分成 10 格，每一格是 0.1。' });
    }
    if (kind === 1) {
        let k = int(r, 2, 19);
        if (k === 10) k = 13;
        return fillQ(k + ' 個 0.1 合起來是多少？', [B(0)], [dec(k)], { hint: '10 個 0.1 是 1。' });
    }
    if (kind === 2) {
        const w = int(r, 1, 9), t = int(r, 1, 9);
        return fillQ(w + ' 個 1 和 ' + t + ' 個 0.1 合起來是多少？', [B(0)], [dec(w * 10 + t)], { hint: '個位寫幾個 1，小數點後面那一位寫幾個 0.1。' });
    }
    const a = int(r, 1, 30);
    let b = int(r, 1, 29);
    if (b >= a) b++;
    return biggerQ('哪一個比較大？', dec(a), dec(b), a > b, { hint: '先比個位，個位一樣再比小數點後面那一位。' });
}

function decimalAdd(r) {
    const kind = int(r, 0, 3);
    const hint = '小數點對齊，像整數一樣算，答案記得點上小數點。';
    if (kind === 0) {
        const a = int(r, 1, 59), b = int(r, 1, 59);
        return fillQ('算算看。', [dec(a), '＋', dec(b), '＝', B(0)], [dec(a + b)], { hint });
    }
    if (kind === 1) {
        const a = int(r, 12, 90), b = int(r, 1, a - 1);
        return fillQ('算算看。', [dec(a), '－', dec(b), '＝', B(0)], [dec(a - b)], { hint });
    }
    const a = int(r, 3, 29), b = int(r, 3, 29);
    if (kind === 2) {
        return fillQ('紅色彩帶長 ' + dec(a) + ' 公尺，藍色彩帶長 ' + dec(b) + ' 公尺。兩條接起來一共長幾公尺？', [dec(a), '＋', dec(b), '＝', B(0)], [dec(a + b)], { hint });
    }
    const long = Math.max(a, b) + int(r, 1, 9), short = Math.min(a, b);
    return fillQ('水壺裡有 ' + dec(long) + ' 公升的水，喝掉 ' + dec(short) + ' 公升，還剩下幾公升？', [dec(long), '－', dec(short), '＝', B(0)], [dec(long - short)], { hint });
}

function elapsed(r) {
    const kind = int(r, 0, 3);
    const hint = '1 小時是 60 分。';
    if (kind === 0) {
        const h1 = int(r, 6, 10), h2 = int(r, h1 + 1, 11);
        return fillQ('從上午 ' + h1 + ' 時到上午 ' + h2 + ' 時，經過了幾小時？', ['經過', B(0), '小時'], [h2 - h1], { hint: '從幾時數到幾時，數了幾個小時？' });
    }
    if (kind === 1) {
        const h = int(r, 1, 11), m1 = step(r, 0, 40, 5), m2 = step(r, m1 + 10, 55, 5);
        return fillQ('從 ' + h + ' 時 ' + m1 + ' 分到 ' + h + ' 時 ' + m2 + ' 分，經過了幾分鐘？', ['經過', B(0), '分鐘'], [m2 - m1], { hint: '同一個小時裡面，分鐘直接相減。' });
    }
    if (kind === 2) {
        // 三年級不跨小時（基本學習內容 NC-3-17-2：不進退位）
        const h = int(r, 1, 11), m = step(r, 5, 35, 5), add = step(r, 10, 55 - m, 5);
        return fillQ('現在是 ' + h + ' 時 ' + m + ' 分，再過 ' + add + ' 分鐘是幾時幾分？', [B(0), '時', B(1), '分'], [h, m + add], { hint: '還在同一個小時裡面，分鐘直接加上去。' });
    }
    const h = int(r, 1, 3), m = step(r, 5, 55, 5);
    return fillQ('換換看。', [h + ' 小時 ' + m + ' 分＝', B(0), '分'], [h * 60 + m], { hint });
}

const UNITS = [
    { big: '公分', small: '毫米', k: 10, lo: 1, hi: 9, by: 1 },
    { big: '公尺', small: '公分', k: 100, lo: 5, hi: 95, by: 5 },
    { big: '公升', small: '毫升', k: 1000, lo: 50, hi: 950, by: 50 },
    { big: '公斤', small: '公克', k: 1000, lo: 50, hi: 950, by: 50 }
];
function unitQuestion(r, u) {
    const a = int(r, 1, 9), rest = step(r, u.lo, u.hi, u.by);
    const hint = '1 ' + u.big + '＝' + u.k + ' ' + u.small + '。';
    // 只從大單位換成小單位（基本學習內容的範圍）
    if (r() < 0.65) return fillQ('換換看。', [a + ' ' + u.big + ' ' + rest + ' ' + u.small + '＝', B(0), u.small], [a * u.k + rest], { hint });
    return fillQ('換換看。', [a + ' ' + u.big + '＝', B(0), u.small], [a * u.k], { hint });
}
const units = r => unitQuestion(r, one(r, UNITS));

/** 一串數裡挖掉第 hole 個。 */
function sequence(terms, hole) {
    const frame = [];
    let text = '';
    terms.forEach((t, i) => {
        if (i === hole) {
            if (text) frame.push(text);
            frame.push(B(0));
            text = '';
        } else {
            text += t;
        }
        if (i < terms.length - 1) text += '、';
    });
    if (text) frame.push(text);
    return frame;
}
function pattern(r) {
    const kind = int(r, 0, 3);
    let terms, hole, hint;
    if (kind === 0) {
        const k = int(r, 2, 9), start = int(r, 1, 30);
        terms = [0, 1, 2, 3, 4].map(i => start + i * k);
        hole = int(r, 2, 4);
        hint = '看看每一個比前一個多多少。';
    } else if (kind === 1) {
        const k = int(r, 2, 9), start = k * 4 + int(r, 1, 30);
        terms = [0, 1, 2, 3, 4].map(i => start - i * k);
        hole = int(r, 2, 4);
        hint = '看看每一個比前一個少多少。';
    } else if (kind === 2) {
        const start = int(r, 1, 5);
        terms = [1, 2, 4, 8, 16].map(m => start * m);
        hole = 4;
        hint = '每一個是前一個的幾倍？';
    } else {
        let v = int(r, 1, 10);
        terms = [v];
        for (let i = 1; i <= 5; i++) { v += i; terms.push(v); }
        hole = 5;
        hint = '每次多的數不一樣：先多 1，再多 2，再多 3……';
    }
    return fillQ('找找看規律，空格裡是多少？', sequence(terms, hole), [terms[hole]], { hint });
}

function missing(r) {
    const a = int(r, 2, 9), b = int(r, 2, 9), c = a * b;
    const hint = '乘和除是一家，用九九乘法想想看。';
    const kind = int(r, 0, 3);
    if (kind === 0) return fillQ('空格裡是多少？', [B(0), '×', String(b), '＝', String(c)], [a], { hint });
    if (kind === 1) return fillQ('空格裡是多少？', [String(a), '×', B(0), '＝', String(c)], [b], { hint });
    if (kind === 2) return fillQ('空格裡是多少？', [B(0), '÷', String(b), '＝', String(a)], [c], { hint });
    return fillQ('空格裡是多少？', [String(c), '÷', B(0), '＝', String(a)], [b], { hint });
}

// ───────── 四年級 ─────────

const PLACES = [{ name: '十位', p: 10 }, { name: '百位', p: 100 }, { name: '千位', p: 1000 }, { name: '萬位', p: 10000 }];
function rounding(r) {
    const place = one(r, PLACES), p = place.p;
    let n = int(r, p * 2, Math.min(999999, p * 100 - 1));
    if (n % p === 0) n += int(r, 1, p - 1);
    const roll = r();
    let method, answer, hint;
    if (roll < 0.6) {
        method = '四捨五入法';
        answer = Math.floor(n / p + 0.5) * p;
        hint = '看' + place.name + '右邊那一位：0～4 捨去，5～9 進一。';
    } else if (roll < 0.8) {
        method = '無條件進入法';
        answer = Math.ceil(n / p) * p;
        hint = place.name + '右邊只要不是全部 0，就往前進一。';
    } else {
        method = '無條件捨去法';
        answer = Math.floor(n / p) * p;
        hint = place.name + '右邊的數全部當成 0。';
    }
    return fillQ('把 ' + n + ' 用' + method + '取概數到' + place.name + '，大約是多少？', ['大約是', B(0)], [answer], { hint });
}

function mixedNumber(r) {
    const d = one(r, [2, 3, 4, 5, 6, 8]), w = int(r, 1, 4), rem = int(r, 1, d - 1), n = w * d + rem;
    const hint = d + ' 個「' + d + ' 分之 1」合起來是 1。';
    if (r() < 0.5) return fillQ('把假分數換成帶分數。', [F(n, d), '＝', B(0), F(B(1), d)], [w, rem], { hint });
    return fillQ('把帶分數換成假分數。', [String(w), F(rem, d), '＝', F(B(0), d)], [n], { hint });
}

const LOWEST = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [1, 6], [5, 6]];
function equivalent(r) {
    const [a, b] = one(r, LOWEST), k = int(r, 2, 5);
    const hint = '分子和分母同時乘（或除以）同一個數，分數一樣大。';
    const kind = int(r, 0, 2);
    if (kind === 0) return fillQ('填填看，讓兩邊一樣大。', [F(a, b), '＝', F(B(0), b * k)], [a * k], { hint });
    if (kind === 1) return fillQ('填填看，讓兩邊一樣大。', [F(a, b), '＝', F(a * k, B(0))], [b * k], { hint });
    return fillQ('填填看，讓兩邊一樣大。', [F(a * k, b * k), '＝', F(B(0), b)], [a], { hint });
}

function decimalTwo(r) {
    const kind = int(r, 0, 3);
    const hint = '小數點對齊，像整數一樣算，答案記得點上小數點。';
    if (kind === 0) {
        const a = int(r, 5, 499), b = int(r, 5, 499);
        return fillQ('算算看。', [dec(a, 2), '＋', dec(b, 2), '＝', B(0)], [dec(a + b, 2)], { hint });
    }
    if (kind === 1) {
        const a = int(r, 30, 900), b = int(r, 5, a - 1);
        return fillQ('算算看。', [dec(a, 2), '－', dec(b, 2), '＝', B(0)], [dec(a - b, 2)], { hint });
    }
    if (kind === 2) {
        let k = int(r, 11, 199);
        if (k === 100) k = 108;
        return fillQ(k + ' 個 0.01 合起來是多少？', [B(0)], [dec(k, 2)], { hint: '10 個 0.01 是 0.1，100 個 0.01 是 1。' });
    }
    // 位數不一樣的比大小（0.5 和 0.45）
    const a = int(r, 1, 9) * 10;
    let b = a + int(r, -9, 9);
    if (b === a) b = a - 3;
    return biggerQ('哪一個比較大？', dec(a, 2), dec(b, 2), a > b, { hint: '一位一位比：先比小數點後面第一位，一樣再比第二位。' });
}

function perimeter(r) {
    const kind = int(r, 0, 2);
    const hint = '周長是繞一圈的長度：四個邊都要算到。';
    if (kind === 0) {
        const w = int(r, 4, 20), h = int(r, 2, w - 1);
        return fillQ('長方形的長是 ' + w + ' 公分，寬是 ' + h + ' 公分，周長是幾公分？', ['（', B(0), '＋', B(1), '）×2＝', B(2)], [w, h, 2 * (w + h)],
            { swap: [[0, 1]], figure: { kind: 'rect', w, h, wLabel: w + ' 公分', hLabel: h + ' 公分' }, hint });
    }
    const a = int(r, 2, 25);
    if (kind === 1) {
        return fillQ('正方形的邊長是 ' + a + ' 公分，周長是幾公分？', [String(a), '×', B(0), '＝', B(1)], [4, 4 * a],
            { figure: { kind: 'rect', w: a, h: a, wLabel: a + ' 公分', hLabel: '' }, hint: '正方形的四個邊一樣長。' });
    }
    return fillQ('一條繩子剛好圍成一個正方形，繩子長 ' + 4 * a + ' 公分。正方形的邊長是幾公分？', ['邊長', B(0), '公分'], [a], { hint: '正方形的四個邊一樣長。' });
}

function area(r) {
    const kind = int(r, 0, 2);
    const hint = '長方形的面積＝長×寬。';
    const w = int(r, 4, 12), h = int(r, 2, w - 1);
    if (kind === 0) {
        return fillQ('長方形的長是 ' + w + ' 公分，寬是 ' + h + ' 公分，面積是幾平方公分？', [B(0), '×', B(1), '＝', B(2)], [w, h, w * h],
            { swap: [[0, 1]], figure: { kind: 'rect', w, h, wLabel: w + ' 公分', hLabel: h + ' 公分' }, hint });
    }
    if (kind === 1) {
        const a = int(r, 2, 12);
        return fillQ('正方形的邊長是 ' + a + ' 公分，面積是幾平方公分？', [String(a), '×', B(0), '＝', B(1)], [a, a * a],
            { figure: { kind: 'rect', w: a, h: a, wLabel: a + ' 公分', hLabel: '' }, hint: '正方形的面積＝邊長×邊長。' });
    }
    return fillQ('長方形的面積是 ' + w * h + ' 平方公分，長是 ' + w + ' 公分，寬是幾公分？', ['寬', B(0), '公分'], [h],
        { figure: { kind: 'rect', w, h, wLabel: w + ' 公分', hLabel: '？' }, hint });
}

function kilometers(r) {
    const u = { big: '公里', small: '公尺', k: 1000, lo: 50, hi: 950, by: 50 };
    if (r() < 0.6) return unitQuestion(r, u);
    const k1 = int(r, 1, 5), m1 = step(r, 100, 900, 100), k2 = int(r, 1, 4), m2 = step(r, 100, 900, 100);
    const total = (k1 + k2) * 1000 + m1 + m2;
    return fillQ('從家裡到公園 ' + k1 + ' 公里 ' + m1 + ' 公尺，從公園到學校 ' + k2 + ' 公里 ' + m2 + ' 公尺。兩段路合起來多長？',
        [B(0), '公里', B(1), '公尺'], [Math.floor(total / 1000), total % 1000], { hint: '公尺和公尺加、公里和公里加；滿 1000 公尺就進 1 公里。' });
}

function time24(r) {
    const part = h => h >= 6 ? '晚上' : '下午';
    const kind = int(r, 0, 4);
    if (kind === 0) {
        const h = int(r, 1, 11);
        return fillQ(part(h) + ' ' + h + ' 時，用 24 時制來說是幾時？', [B(0), '時'], [h + 12], { hint: '中午 12 時之後，下午和晚上的時數加 12。' });
    }
    if (kind === 1) {
        const h = int(r, 13, 23);
        return fillQ('24 時制的 ' + h + ' 時，是' + part(h - 12) + '幾時？', [part(h - 12), B(0), '時'], [h - 12], { hint: '超過 12 的時數減 12，就是下午或晚上的時數。' });
    }
    if (kind === 2) {
        const a = int(r, 8, 11), b = int(r, 5, 8);
        return fillQ('晚上 ' + a + ' 時睡覺，隔天早上 ' + b + ' 時起床，一共睡了幾小時？', ['睡了', B(0), '小時'], [12 - a + b], { hint: '分兩段算：先算到半夜 12 時，再算半夜 12 時到起床。' });
    }
    if (kind === 3) {
        const h1 = int(r, 1, 5), m1 = step(r, 15, 55, 5), h2 = int(r, 1, 3), m2 = step(r, 10, 50, 5);
        const total = (h1 + h2) * 60 + m1 + m2;
        return fillQ('算算看。', [h1 + ' 小時 ' + m1 + ' 分＋' + h2 + ' 小時 ' + m2 + ' 分＝', B(0), '小時', B(1), '分'], [Math.floor(total / 60), total % 60], { hint: '分和分加、小時和小時加；滿 60 分就進 1 小時。' });
    }
    const m = int(r, 1, 5), s = step(r, 5, 55, 5);
    return fillQ('換換看。', [m + ' 分 ' + s + ' 秒＝', B(0), '秒'], [m * 60 + s], { hint: '1 分是 60 秒。' });
}

function order(r) {
    const kind = int(r, 0, 4);
    const hint = '有括號先算括號；沒有括號，先乘除、後加減。';
    if (kind === 0) {
        const a = int(r, 2, 30), b = int(r, 2, 9), c = int(r, 2, 9);
        return fillQ('算算看。', [a + '＋' + b + '×' + c + '＝', B(0)], [a + b * c], { hint });
    }
    if (kind === 1) {
        const a = int(r, 2, 12), b = int(r, 2, 12), c = int(r, 2, 9);
        return fillQ('算算看。', ['（' + a + '＋' + b + '）×' + c + '＝', B(0)], [(a + b) * c], { hint });
    }
    if (kind === 2) {
        const q = int(r, 2, 9), c = int(r, 2, 9), a = q + int(r, 1, 30);
        return fillQ('算算看。', [a + '－' + q * c + '÷' + c + '＝', B(0)], [a - q], { hint });
    }
    if (kind === 3) {
        const b = int(r, 1, 6), c = int(r, 2, 6), q = int(r, 2, 9);
        return fillQ('算算看。', [(b + c) * q + '÷（' + b + '＋' + c + '）＝', B(0)], [q], { hint });
    }
    const a = int(r, 4, 9), b = int(r, 4, 9), c = int(r, 2, 3), d = int(r, 2, 5);
    return fillQ('算算看。', [a + '×' + b + '－' + c + '×' + d + '＝', B(0)], [a * b - c * d], { hint });
}

const FRUITS = ['蘋果', '香蕉', '葡萄', '西瓜', '芒果', '鳳梨'];
function barChart(r) {
    const labels = mix(r, FRUITS).slice(0, 4);
    const values = mix(r, [2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 4);
    const figure = { kind: 'chart', labels, values, max: 10 };
    const lead = '這是四年一班「最喜歡的水果」長條圖。';
    const hint = '看每一根長條的頂端，對到左邊的哪一個數。';
    const top = values.indexOf(Math.max(...values)), low = values.indexOf(Math.min(...values));
    const kind = int(r, 0, 5);
    if (kind === 0) return { mode: 'choice', prompt: lead + '最多人喜歡的是哪一種？', choices: labels, answer: top, figure, hint: '找最高的那一根長條。' };
    if (kind === 1) return { mode: 'choice', prompt: lead + '最少人喜歡的是哪一種？', choices: labels, answer: low, figure, hint: '找最矮的那一根長條。' };
    if (kind === 2) return fillQ(lead + '最多的和最少的相差幾人？', ['相差', B(0), '人'], [values[top] - values[low]], { figure, hint });
    if (kind === 5) return fillQ(lead + '四種水果合起來一共有幾人？', ['一共', B(0), '人'], [values[0] + values[1] + values[2] + values[3]], { figure, hint });
    let [i, j] = mix(r, [0, 1, 2, 3]);
    if (kind === 3) return fillQ(lead + '喜歡' + labels[i] + '和喜歡' + labels[j] + '的合起來有幾人？', ['合起來', B(0), '人'], [values[i] + values[j]], { figure, hint });
    if (values[i] < values[j]) [i, j] = [j, i];
    return fillQ(lead + '喜歡' + labels[i] + '的比喜歡' + labels[j] + '的多幾人？', ['多', B(0), '人'], [values[i] - values[j]], { figure, hint });
}

/** 關卡：1～9 三年級、10 以後四年級。source＝對到均一哪一章（給大人看的）。 */
export const MEASURE_LEVELS = [
    { title: '幾分之幾', grade: 3, source: '分數：認識分數', make: fractionRead },
    { title: '分數比大小', grade: 3, source: '分數：比大小', make: fractionCompare },
    { title: '分數加減', grade: 3, source: '分數：同分母加減', make: fractionAdd },
    { title: '一位小數', grade: 3, source: '小數：認識一位小數', make: decimalOne },
    { title: '小數加減', grade: 3, source: '小數：一位小數加減', make: decimalAdd },
    { title: '經過多久', grade: 3, source: '時間：時間的計算', make: elapsed },
    { title: '換單位', grade: 3, source: '毫米、公升毫升、公斤公克', make: units },
    { title: '找規律', grade: 3, source: '找規律：數字的規律', make: pattern },
    { title: '缺的那個數', grade: 3, source: '乘除互逆', make: missing },
    { title: '大約是多少', grade: 4, source: '概數', make: rounding },
    { title: '假分數帶分數', grade: 4, source: '分數：假分數和帶分數', make: mixedNumber },
    { title: '一樣大的分數', grade: 4, source: '等值分數', make: equivalent },
    { title: '二位小數', grade: 4, source: '二位小數', make: decimalTwo },
    { title: '周長', grade: 4, source: '周長與面積', make: perimeter },
    { title: '面積', grade: 4, source: '周長與面積', make: area },
    { title: '公里', grade: 4, source: '長度：公里', make: kilometers },
    { title: '時間進階', grade: 4, source: '時間：24 時制、跨日', make: time24 },
    { title: '先算哪一個', grade: 4, source: '四則計算規律', make: order },
    { title: '長條圖', grade: 4, source: '統計圖：報讀長條圖', make: barChart }
];

/** 兩題是不是同一題（一關裡不要重複）。 */
const signature = q => JSON.stringify([q.prompt, q.frame || q.choices]);

/** 一關的題目：MEASURE_ROUND 題，盡量不重複。 */
export function makeRound(level, random = Math.random, count = MEASURE_ROUND) {
    const spec = MEASURE_LEVELS[level];
    const round = [], seen = new Set();
    let guard = 0;
    while (round.length < count) {
        const q = spec.make(random);
        const key = signature(q);
        if (seen.has(key) && guard++ < 60) continue;
        seen.add(key);
        round.push(q);
    }
    return round;
}

/** 填的字跟答案是不是同一個數（0.50 和 0.5 算一樣；空的不算）。 */
export function sameNumber(input, answer) {
    if (input === '' || input === undefined || input === null) return false;
    const a = Number(input), b = Number(answer);
    return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-9;
}

/** 每一格對不對。swap 的那兩格對調也算對。 */
export function checkFill(q, inputs) {
    const ok = q.blanks.map((answer, i) => sameNumber(inputs[i], answer));
    for (const [i, j] of q.swap || []) {
        if ((!ok[i] || !ok[j]) && sameNumber(inputs[i], q.blanks[j]) && sameNumber(inputs[j], q.blanks[i])) ok[i] = ok[j] = true;
    }
    return ok;
}

/** 一題裡有哪幾格（照編號排）。 */
export function blankIds(frame) {
    const ids = [];
    const visit = part => {
        if (part && typeof part === 'object') {
            if ('blank' in part) ids.push(part.blank);
            if (part.frac) part.frac.forEach(visit);
        }
    };
    frame.forEach(visit);
    return ids.sort((a, b) => a - b);
}

/** 答錯和按提示一共幾次 → 幾顆星。 */
export function measureStars(slips) {
    return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}
