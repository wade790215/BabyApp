// 把一張「整隻站好的插畫」變成一片一片可以接上骨架的圖（在瀏覽器裡用 canvas 做，不用另外的工具）：
//   1. 去背：從四邊（和指定的幾個點）把接近純白的底淹掉，邊緣那一圈淡的做成半透明。
//   2. 切片：每一片是一個多邊形（加幾個圓，給關節那一頭一個圓角），照樣子剪下來。
//   3. 清掉混進來的別件東西：那一片裡顏色接近「指定的幾個取樣點」的像素擦掉（袖子上的辮子、裙子上方的衣服下襬）。
//   4. 往上拉長：把某一列像素往上複製（大腿被裙子蓋住的那一截）。
// 回傳每一片的 canvas 和它在原圖的左上角；骨架那邊（painted.js）照關節的位置放。
//   5. 調色（tintPart）：把一片裡「某個顏色」的像素換成另一個顏色（髮色、膚色），深淺和描邊照舊。
// 座標都是原圖的像素。這支檔不 import 任何東西。

const WHITE = 246;        // 三個顏色都比這個亮＝底色（襪子、白鞋是 236～247 的米白，不會被淹掉）
const FRINGE_DARK = 105;  // 邊緣那一圈比這個亮的像素還原成半透明的描邊色

const INK = [74, 53, 40];     // 描邊的深咖啡色

const cache = new Map();

function loadImage(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('載不到圖：' + url));
        img.src = url;
    });
}

// 去背：回一張透明底的 canvas
function knockout(img, seeds) {
    const w = img.width, h = img.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const image = ctx.getImageData(0, 0, w, h), d = image.data;
    const gone = new Uint8Array(w * h);
    const stack = [];
    const isWhite = i => d[i * 4] >= WHITE && d[i * 4 + 1] >= WHITE && d[i * 4 + 2] >= WHITE;
    const push = (x, y) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const i = y * w + x;
        if (gone[i] || !isWhite(i)) return;
        gone[i] = 1;
        stack.push(i);
    };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    for (const [x, y] of seeds || []) push(Math.round(x), Math.round(y));
    while (stack.length) {
        const i = stack.pop(), x = i % w, y = (i - x) / w;
        push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
    }
    for (let i = 0; i < w * h; i++) if (gone[i]) d[i * 4 + 3] = 0;
    // 邊緣那一圈：原圖是「深色的描邊畫在白底上」，邊上的像素是描邊和白混在一起的（JPEG 還會糊開兩三個像素），
    // 直接留著放到深色的背景上會有一圈白邊。所以把它還原成「描邊的顏色＋半透明」：越白越透明。往裡面做三圈，碰到夠深的就停。
    let soft = gone;
    for (let pass = 0; pass < 3; pass++) {
        const next = new Uint8Array(w * h);
        let any = false;
        for (let i = 0; i < w * h; i++) {
            if (gone[i] || next[i] || d[i * 4 + 3] < 255) continue;
            const x = i % w;
            if (!((x > 0 && soft[i - 1]) || (x < w - 1 && soft[i + 1]) || (i >= w && soft[i - w]) || (i < w * (h - 1) && soft[i + w]))) continue;
            const light = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
            if (light <= FRINGE_DARK) continue;
            const alpha = Math.round(255 * (255 - light) / (255 - FRINGE_DARK));
            d[i * 4] = INK[0]; d[i * 4 + 1] = INK[1]; d[i * 4 + 2] = INK[2];
            d[i * 4 + 3] = alpha;
            if (alpha < 150) { next[i] = 1; any = true; }      // 還很淡＝還沒到描邊，下一圈再往裡看
        }
        if (!any) break;
        soft = next;
    }
    ctx.putImageData(image, 0, 0);
    return { canvas, ctx };
}

function cutPart(base, part, palette) {
    const xs = [], ys = [];
    for (const [x, y] of part.poly) { xs.push(x); ys.push(y); }
    for (const [x, y, r] of part.circles || []) { xs.push(x - r, x + r); ys.push(y - r, y + r); }
    if (part.stretchUp) ys.push(part.stretchUp[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys)));
    const x1 = Math.min(base.canvas.width, Math.ceil(Math.max(...xs))), y1 = Math.min(base.canvas.height, Math.ceil(Math.max(...ys)));
    const w = x1 - x0, h = y1 - y0;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    // 先畫剪影（多邊形和圓聯集），再只留剪影裡的原圖
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    part.poly.forEach(([x, y], i) => (i ? ctx.lineTo(x - x0, y - y0) : ctx.moveTo(x - x0, y - y0)));
    ctx.closePath();
    ctx.fill();
    for (const [x, y, r] of part.circles || []) {
        ctx.beginPath();
        ctx.arc(x - x0, y - y0, r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(base.canvas, -x0, -y0);
    ctx.globalCompositeOperation = 'source-over';

    // 擦掉混進來的別件東西
    for (const rule of part.drop || []) {
        const colors = rule.colors.flatMap(name => palette[name] || []);
        const tol2 = (rule.tol || 42) ** 2;
        const from = Math.max(0, Math.round((rule.below === undefined ? 0 : rule.below) - y0));
        const to = Math.min(h, Math.round((rule.above === undefined ? 1e9 : rule.above) - y0));
        if (to <= from || !colors.length) continue;
        const image = ctx.getImageData(0, from, w, to - from), d = image.data;
        if (rule.keepNear) {
            // 反過來：只留「這幾個顏色」和它旁邊 keepNear 個像素以內的（頭髮和頭髮的描邊），其他的擦掉——
            // 頭那一片垂到肩膀的範圍裡，衣服擦掉之後還留著一條肩膀的描邊，手一動就會露出來
            const rows = to - from, near = new Uint8Array(w * rows), R = rule.keepNear;
            for (let i = 0; i < w * rows; i++) {
                if (!d[i * 4 + 3]) continue;
                for (const c of colors) {
                    const dr = d[i * 4] - c[0], dg = d[i * 4 + 1] - c[1], db = d[i * 4 + 2] - c[2];
                    if (dr * dr + dg * dg + db * db < tol2) { near[i] = 1; break; }
                }
            }
            // 要「一整塊」才算：往上下左右各走 3 個像素都還是這個顏色。描邊跟底色混出來的那一兩個像素寬的邊，顏色有時剛好像頭髮，不算
            const solid = (x, y) => x >= 3 && y >= 3 && x < w - 3 && y < rows - 3 && near[y * w + x - 3] && near[y * w + x + 3] && near[(y - 3) * w + x] && near[(y + 3) * w + x];
            const wide = new Uint8Array(w * rows);
            for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) {
                if (!near[y * w + x] || !solid(x, y)) continue;
                for (let k = Math.max(0, x - R); k <= Math.min(w - 1, x + R); k++) wide[y * w + k] = 1;
            }
            for (let x = 0; x < w; x++) for (let y = 0; y < rows; y++) {
                let keep = 0;
                for (let k = Math.max(0, y - R); k <= Math.min(rows - 1, y + R) && !keep; k++) keep = wide[k * w + x];
                if (!keep) d[(y * w + x) * 4 + 3] = 0;
            }
            ctx.putImageData(image, 0, from);
            continue;
        }
        for (let i = 0; i < d.length; i += 4) {
            if (!d[i + 3]) continue;
            for (const c of colors) {
                const dr = d[i] - c[0], dg = d[i + 1] - c[1], db = d[i + 2] - c[2];
                if (dr * dr + dg * dg + db * db < tol2) { d[i + 3] = 0; break; }
            }
        }
        ctx.putImageData(image, 0, from);
    }

    // 補洞：指定的幾塊多邊形，裡面透明的地方用原圖某一點的顏色墊在底下（寬袖子和身體中間那條縫，換了姿勢會像破一個洞）
    for (const patch of part.fill || []) {
        const c = base.ctx.getImageData(patch.at[0], patch.at[1], 1, 1).data;
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
        ctx.beginPath();
        patch.poly.forEach(([x, y], i) => (i ? ctx.lineTo(x - x0, y - y0) : ctx.moveTo(x - x0, y - y0)));
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
    }

    // 把一列往上拉長（被別件衣服蓋住、原圖上沒有的那一截）
    if (part.stretchUp) {
        const row = Math.round(part.stretchUp[0] - y0), top = Math.round(part.stretchUp[1] - y0);
        const copy = document.createElement('canvas');
        copy.width = w;
        copy.height = 1;
        copy.getContext('2d').drawImage(canvas, 0, row, w, 1, 0, 0, w, 1);
        ctx.clearRect(0, top, w, row - top);
        ctx.drawImage(copy, 0, 0, w, 1, 0, top, w, row - top);
    }
    return { canvas, x: x0, y: y0, w, h };
}

/**
 * 載一張圖、照 spec 切好。spec：{ url, seeds, palette: { 名字: [[x,y]…] 取樣點 }, colors: { 名字: [[r,g,b]…] 直接給顏色 }, parts: { 名字: { poly, circles, drop, fill: [{ poly, at }], stretchUp } } }
 * 回 Promise<{ parts: { 名字: { canvas, x, y, w, h } }, palette: { 名字: [[r,g,b]…] }, size: [w, h] }>。同一份 spec 只做一次。
 */
export function loadCutout(spec) {
    if (cache.has(spec)) return cache.get(spec);
    const job = loadImage(spec.url).then(img => {
        const base = knockout(img, spec.seeds);
        const palette = {};
        for (const [name, points] of Object.entries(spec.palette || {})) {
            palette[name] = points.map(([x, y]) => Array.from(base.ctx.getImageData(x, y, 1, 1).data.slice(0, 3)));
        }
        Object.assign(palette, spec.colors);      // 直接寫死的顏色（[r,g,b]）
        const parts = {};
        for (const [name, part] of Object.entries(spec.parts)) parts[name] = cutPart(base, part, palette);
        return { parts, palette, size: [img.width, img.height] };
    });
    cache.set(spec, job);
    return job;
}


/**
 * 調色：回一張新的 canvas（同一片、同一把 key 只做一次）。rules：[{ refs: [[r,g,b]…] 原本的顏色（亮面、暗面）, base: 拿哪一個當基準, to: 要變成的顏色, tol }]。
 * 做法：一個像素如果落在「描邊色 → 原本的顏色」這條線附近，就照它在線上的位置，改放到「描邊色 → 新顏色」那條線上——
 * 所以亮面、暗面、跟描邊混在一起的邊緣都會跟著變，描邊本身不變。
 */
export function tintPart(part, key, rules) {
    if (!rules || !rules.length) return part.canvas;
    part.variants = part.variants || {};
    if (part.variants[key]) return part.variants[key];
    const canvas = document.createElement('canvas');
    canvas.width = part.w;
    canvas.height = part.h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(part.canvas, 0, 0);
    const image = ctx.getImageData(0, 0, part.w, part.h), d = image.data;
    const lines = [];
    for (const rule of rules) {
        for (const ref of rule.refs) {
            const v = [ref[0] - INK[0], ref[1] - INK[1], ref[2] - INK[2]];
            const to = [0, 1, 2].map(c => Math.min(255, ref[c] * rule.to[c] / rule.base[c]) - INK[c]);
            lines.push({ v, vv: v[0] * v[0] + v[1] * v[1] + v[2] * v[2], to, tol2: (rule.tol || 24) ** 2 });
        }
    }
    for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const w0 = d[i] - INK[0], w1 = d[i + 1] - INK[1], w2 = d[i + 2] - INK[2];
        let best = null, bestScore = 1, bestT = 0;
        for (const line of lines) {
            let t = (w0 * line.v[0] + w1 * line.v[1] + w2 * line.v[2]) / line.vv;
            t = t < 0 ? 0 : t > 1.1 ? 1.1 : t;
            const e0 = w0 - t * line.v[0], e1 = w1 - t * line.v[1], e2 = w2 - t * line.v[2];
            const score = (e0 * e0 + e1 * e1 + e2 * e2) / line.tol2;
            if (score < bestScore) { bestScore = score; best = line; bestT = t; }
        }
        if (!best) continue;
        for (let c = 0; c < 3; c++) {
            const value = INK[c] + best.to[c] * bestT;
            d[i + c] = value < 0 ? 0 : value > 255 ? 255 : value;
        }
    }
    ctx.putImageData(image, 0, 0);
    part.variants[key] = canvas;
    return canvas;
}
