// 幼稚園同學的對照圖（工具頁用，不進網站）。見 friends-sheet.html。
import { BEAR_COLORS, PAPER_POSES, drawBear, drawVest, drawCap } from './bear.js';
import { FRIENDS, CLASSMATES, CLASSMATE_IDS, drawFriend, drawClassmate, drawSleepHead, classmateInks } from './friends.js';

const K = 3.25 / 851;                       // 設計座標 → 世界單位（跟 props.js 的 BEAR_K 一樣）
const log = document.getElementById('log'), out = document.getElementById('out');
const params = new URLSearchParams(location.search);

// 兔子、貓、大象老師身上的顏色（原色；場景裡的在 props.js 的 FRIEND_ACC，這裡抄一份只給這張圖用）
const OLD_ACC = {
    rabbit: { pink: '#f4a9b4', dress: '#5aa9d6', dot: '#fbf0d6' },
    cat: { pink: '#f48a7a', shirt: '#2f8f8a', pocket: '#f2bf3d' },
    elephant: { ear: '#b9cadc', pink: '#f6b7c0', bow: '#f2bf3d', dress: '#f2a3a8', apron: '#fbf0d6', dot: '#e0634a' }
};
const friendColors = id => ({ fur: FRIENDS[id].fur, deep: FRIENDS[id].deep, cream: FRIENDS[id].cream, blush: FRIENDS[id].blush, ink: BEAR_COLORS.ink });

/** 每一隻：名字、比小熊大幾倍、怎麼畫（設計座標 1024×1024、腳底 y=941）。 */
function cast() {
    const list = [];
    for (const id of CLASSMATE_IDS) {
        const row = CLASSMATES.find(r => r.id === id);
        list.push({
            id, label: id + (row ? ' ' + row.animal : id === 'rabbit' ? ' 兔子' : ' 貓'), s: FRIENDS[id].s, mate: true,
            draw: (ctx, pose) => (row ? drawClassmate(ctx, id, { pose }) : drawFriend(ctx, id, { pose, colors: friendColors(id), acc: OLD_ACC[id] }))
        });
    }
    list.push({ id: 'bear', label: '（小熊）', s: 1, draw: (ctx, pose) => drawBear(ctx, { pose: PAPER_POSES[pose], extra: { head: c => drawCap(c, { cap: '#2f8f8a', capDark: '#256f6c' }) } }) });
    list.push({ id: 'elephant', label: '（大象老師）', s: FRIENDS.elephant.s, draw: (ctx, pose) => drawFriend(ctx, 'elephant', { pose, colors: friendColors('elephant'), acc: OLD_ACC.elephant }) });
    list.push({ id: 'dad', label: '（爸爸）', s: 1.32, draw: (ctx, pose) => drawBear(ctx, { pose: PAPER_POSES[pose], colors: { ...BEAR_COLORS, fur: '#eeb93c', deep: '#d79a2a' }, extra: { body: c => drawVest(c, { vest: '#2f8f8a', button: '#fbf0d6' }) } }) });
    return list;
}

/** 把一隻畫在 ctx 的 (cx, footY)：px＝小熊（s＝1）的設計座標 1024 佔幾個像素。 */
function place(ctx, who, cx, footY, px, pose = 'stand') {
    const k = px / 1024 * who.s;
    ctx.save();
    ctx.translate(cx, footY); ctx.scale(k, k); ctx.translate(-512, -941);
    who.draw(ctx, pose);
    ctx.restore();
}

/** 量一隻實際畫到哪（設計座標）：回 { left, right, top, bottom }。 */
function measure(who, pose = 'stand') {
    const W = 1600, H = 1400, ox = 288, oy = 300;
    const c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
    g.translate(ox, oy); who.draw(g, pose);
    const d = g.getImageData(0, 0, W, H).data;
    let l = W, r = 0, t = H, b = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    return { left: l - ox, right: r - ox, top: t - oy, bottom: b - oy };
}

/**
 * 紙卡會不會出問題（只檢查表裡的同學）：照紙卡的解析度把「一層紙」的部分畫成黑的，
 * (1) 被圍起來的洞有幾個像素（紙卡會把洞填成白紙）、(2) 「印上去的」顏色有多少畫到紙的外面（會被剪掉或露出去）。
 */
function cutCheck(id, pose) {
    const s = FRIENDS[id].s, k = 60 * K * s, W = Math.ceil(1500 * k), H = Math.ceil(1300 * k);
    const render = ink => {
        const c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
        g.scale(k, k); g.translate(240, 220);
        drawClassmate(g, id, { pose, ink });
        return g.getImageData(0, 0, W, H).data;
    };
    const paper = render((c, how) => (how === 'print' ? 'rgba(0,0,0,0)' : '#000')), all = render(c => c);
    const solid = new Uint8Array(W * H), seen = new Uint8Array(W * H);
    let outside = 0;
    for (let i = 0; i < W * H; i++) { solid[i] = paper[i * 4 + 3] > 127 ? 1 : 0; if (!solid[i] && all[i * 4 + 3] > 200) outside++; }
    const stack = [];
    for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
    for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
    while (stack.length) {
        const i = stack.pop();
        if (seen[i] || solid[i]) continue;
        seen[i] = 1;
        const x = i % W;
        if (x > 0) stack.push(i - 1); if (x < W - 1) stack.push(i + 1); if (i >= W) stack.push(i - W); if (i < W * (H - 1)) stack.push(i + W);
    }
    let holes = 0;
    for (let i = 0; i < W * H; i++) if (!solid[i] && !seen[i]) holes++;
    return { holes, outside };
}

async function post(name, blob) {
    try { const r = await fetch('/check/' + name, { method: 'POST', body: blob }); return r.status; } catch (e) { return 'POST 失敗：' + e; }
}

async function sheet() {
    const all = cast(), lines = [];
    const COLS = 9, CELL = 300, PX = 250, ROW = 380, PAD = 30;
    const rows = Math.ceil(all.length / COLS);
    const W = COLS * CELL + PAD * 2, top = 70, smallY = top + rows * ROW + 40, seatY = smallY + 330, H = seatY + 360;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fdf4dc'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#424c61'; g.font = 'bold 30px system-ui, "Microsoft JhengHei", sans-serif'; g.textAlign = 'left';
    g.fillText('幼稚園的同學：十五個（兔子、貓是原本的）＋ 小熊、大象老師、爸爸當對照', PAD, 44);
    g.font = '24px system-ui, "Microsoft JhengHei", sans-serif'; g.textAlign = 'center';
    all.forEach((who, i) => {
        const cx = PAD + (i % COLS) * CELL + CELL / 2, footY = top + Math.floor(i / COLS) * ROW + 318;
        g.fillStyle = who.mate ? '#f3e6c4' : '#e6ecd6'; g.beginPath(); g.ellipse(cx, footY - 4, 104, 16, 0, 0, Math.PI * 2); g.fill();
        place(g, who, cx, footY, PX);
        g.fillStyle = '#424c61'; g.fillText((who.mate ? (i + 1) + ' ' : '') + who.label, cx, footY + 44);
    });
    // 縮到場景裡差不多的大小：一排在淡綠的草地上、一排在奶油色的地板上（場景的兩種底），再一排更小的（手機上）
    const strip = (y, h, color, px, title) => {
        g.fillStyle = color; g.fillRect(0, y, W, h);
        g.fillStyle = '#424c61'; g.textAlign = 'left'; g.font = '20px system-ui, "Microsoft JhengHei", sans-serif'; g.fillText(title, PAD, y + 26);
        const step = (W - PAD * 2) / all.length;
        all.forEach((who, i) => place(g, who, PAD + step * (i + 0.5), y + h - 16, px));
    };
    strip(smallY, 170, '#dff0c4', 120, '場景裡的大小（草地）');
    strip(smallY + 170, 130, '#fbeccb', 78, '手機上的大小（地板）');
    // 坐著的樣子（之後吃點心那一站要用；現在只是看零件坐下來有沒有壞）
    g.fillStyle = '#f6efdd'; g.fillRect(0, seatY, W, 360);
    g.fillStyle = '#424c61'; g.textAlign = 'left'; g.fillText('坐著（seat）和揮手（wave）：只是先看零件有沒有壞，還沒放進場景', PAD, seatY + 26);
    const mates = all.filter(w => w.mate), step = (W - PAD * 2) / mates.length;
    mates.forEach((who, i) => place(g, who, PAD + step * (i + 0.5), seatY + 310, 150, i % 2 ? 'wave' : 'seat'));
    out.appendChild(c);

    for (const who of all) {
        const m = measure(who), half = Math.max(512 - m.left, m.right - 512);
        const w = 2 * half * K * who.s, h = (941 - m.top) * K * who.s;
        lines.push(`${who.id.padEnd(9)} s=${who.s}  實際畫到 x ${m.left}～${m.right}  y ${m.top}～${m.bottom}  →  寬 ${w.toFixed(2)}  高 ${h.toFixed(2)}（世界單位，不含留白）` +
            (FRIENDS[who.id] ? `  表裡 w=${FRIENDS[who.id].w} h=${FRIENDS[who.id].h}${FRIENDS[who.id].w < w + 0.3 || FRIENDS[who.id].h < h + 0.2 ? '  ← 表裡的太小' : ''}` : ''));
    }
    lines.push('', '紙卡檢查（每個姿勢：被圍起來的洞／印到紙外面的像素，都要是 0）：');
    for (const row of CLASSMATES) lines.push(row.id.padEnd(9) + ['stand', 'wave', 'seat'].map(pose => { const r = cutCheck(row.id, pose); return ` ${pose} ${r.holes}／${r.outside}`; }).join('  '));
    log.textContent = lines.join('\n');
    if (params.has('save')) {
        const blob = await new Promise(r => c.toBlob(r, 'image/png'));
        log.textContent += '\n存圖：' + await post('classmates_sheet.png', blob) + '\n量的結果：' + await post('classmates_measure.txt', new Blob([lines.join('\n')], { type: 'text/plain' }));
    }
    window.__sheet = { done: true, lines };
}

/** 兔子、貓、大象老師：改之前的 friends.js 和現在的畫出來一不一樣（每個姿勢比每一個像素）。 */
async function compare() {
    const before = await import('/__head/friends.js'), lines = [];
    const render = (mod, id, pose) => {
        const c = new OffscreenCanvas(1400, 1300), g = c.getContext('2d', { willReadFrequently: true });
        g.translate(188, 200);
        mod.drawFriend(g, id, { pose, colors: { fur: mod.FRIENDS[id].fur, deep: mod.FRIENDS[id].deep, cream: mod.FRIENDS[id].cream, blush: mod.FRIENDS[id].blush, ink: BEAR_COLORS.ink }, acc: OLD_ACC[id] });
        return g.getImageData(0, 0, 1400, 1300).data;
    };
    const now = await import('./friends.js');
    for (const id of ['rabbit', 'cat', 'elephant']) for (const pose of ['stand', 'wave', 'seat', 'sad', 'behind']) {
        const a = render(before, id, pose), b = render(now, id, pose);
        let diff = 0, painted = 0;
        for (let i = 0; i < a.length; i += 4) { if (a[i + 3]) painted++; if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) diff++; }
        lines.push(`${id} ${pose}: 有畫到的像素 ${painted}，不一樣的像素 ${diff}`);
    }
    for (const id of ['rabbit', 'cat', 'elephant']) lines.push(`FRIENDS.${id}: ${JSON.stringify(before.FRIENDS[id]) === JSON.stringify(now.FRIENDS[id]) ? '一樣' : '不一樣'}  ${JSON.stringify(now.FRIENDS[id])}`);
    log.textContent = lines.join('\n');
    if (params.has('save')) log.textContent += '\n存：' + await post('classmates_compare.txt', new Blob([lines.join('\n')], { type: 'text/plain' }));
    window.__sheet = { done: true, lines };
}

// ---- 第二張：坐著的、睡覺時露出來的頭（?poses）----
// 椅子和小床的畫法在 props.js／props-day.js（那邊是紙卡）；這裡照同一組數字用原色再畫一次，只給這張對照圖用。
const SEAT_UP = 0.5 + 0.16, U1 = 1 / K;      // 坐在椅子上整隻往上墊多少（世界單位）；一個世界單位＝幾個設計座標
const CHAIR_COLORS = ['#f2a3a8', '#8fc7c2', '#f2bf3d', '#9ed3d6', '#c9b6e6'];
function seated(ctx, who, cx, footY, px, chairColor) {
    const k = px / 1024 * who.s;
    ctx.save();
    ctx.translate(cx, footY); ctx.scale(k, k); ctx.translate(-512, -941);
    const X = x => 512 + x * U1, Y = y => 941 - y * U1, box = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(X(x), Y(y + h), w * U1, h * U1, r * U1); ctx.fill(); };
    ctx.fillStyle = chairColor; box(-1.05, 0.55, 2.1, 2.05, 0.34);                         // 椅背
    ctx.fillStyle = '#c98f58'; box(-0.98, 0, 0.26, 0.7, 0.1); box(0.72, 0, 0.26, 0.7, 0.1);   // 椅腳
    ctx.fillStyle = '#e6c08a'; box(-1.1, 0.62, 2.2, 0.3, 0.13);                            // 椅面
    ctx.translate(0, -SEAT_UP * U1);
    who.draw(ctx, 'seat');
    ctx.restore();
}
function bed(ctx, who, cx, baseY, U) {
    ctx.save();
    ctx.translate(cx, baseY); ctx.scale(U, -U);
    const ell = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
    const rect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
    ctx.fillStyle = '#8fc7c2'; rect(-2.15, 0, 4.3, 0.62, 0.22);                            // 床墊
    ctx.fillStyle = '#fffaf0'; ell(-1.4, 0.82, 0.78, 0.36);                                // 枕頭
    ctx.save(); ctx.translate(-1.3, 1.34); ctx.rotate(0.14); ctx.scale(0.0028, -0.0028); ctx.translate(-512, -378);
    who.head(ctx);
    ctx.restore();
    ctx.fillStyle = '#f2bf3d'; ell(0.35, 0.95, 1.5, 0.75); rect(-0.75, 0.4, 2.8, 0.6, 0.25);   // 被子
    ctx.fillStyle = '#fffaf0'; for (const [x, y] of [[-0.3, 1.05], [0.4, 1.35], [1.1, 1.0], [0.3, 0.7], [1.45, 0.62], [-0.45, 0.62]]) ell(x, y, 0.1, 0.1);
    ctx.restore();
}
async function poses() {
    const SNACK = ['cat', 'frog', 'raccoon', 'penguin', 'lion'], NAP = ['rabbit', 'koala', 'pig', 'cow', 'dog'];
    const mates = cast().filter(w => w.mate);
    for (const who of mates) {
        const row = CLASSMATES.find(r => r.id === who.id), inks = row ? classmateInks(who.id) : { colors: friendColors(who.id), acc: OLD_ACC[who.id] };
        who.head = ctx => drawSleepHead(ctx, who.id, inks.colors, inks.acc);
    }
    const PAD = 30, W = 2760, font = '24px system-ui, "Microsoft JhengHei", sans-serif';
    const c = document.createElement('canvas'); c.width = W; c.height = 2150;
    const g = c.getContext('2d');
    g.fillStyle = '#fbeccb'; g.fillRect(0, 0, W, c.height);
    const title = (text, y) => { g.fillStyle = '#424c61'; g.textAlign = 'left'; g.font = 'bold 30px system-ui, "Microsoft JhengHei", sans-serif'; g.fillText(text, PAD, y); };
    const label = (text, x, y, star) => { g.fillStyle = star ? '#c24d38' : '#424c61'; g.textAlign = 'center'; g.font = font; g.fillText((star ? '★ ' : '') + text, x, y); };
    title('坐在小椅子上（吃點心那一站）：★ 是那一站會用到的五隻', 44);
    const COLS = 8, CELL = (W - PAD * 2) / COLS;
    mates.forEach((who, i) => {
        const cx = PAD + (i % COLS) * CELL + CELL / 2, footY = 470 + Math.floor(i / COLS) * 480;
        seated(g, who, cx, footY, 300, CHAIR_COLORS[i % CHAIR_COLORS.length]);
        label(who.label, cx, footY + 40, SNACK.includes(who.id));
    });
    title('睡覺時露出來的頭（午睡那一站）：上面一排是那一站會用到的五隻，下面是其他十隻', 1080);
    const big = NAP.map(id => mates.find(w => w.id === id)), rest = mates.filter(w => !NAP.includes(w.id));
    big.forEach((who, i) => { const cx = PAD + (W - PAD * 2) / 5 * (i + 0.5); bed(g, who, cx, 1500, 105); label(who.label, cx, 1545, true); });
    rest.forEach((who, i) => { const cx = PAD + (W - PAD * 2) / 5 * ((i % 5) + 0.5), y = 1810 + Math.floor(i / 5) * 280; bed(g, who, cx, y, 72); label(who.label, cx, y + 38, false); });
    out.appendChild(c);
    log.textContent = '坐著的、睡覺的頭畫好了';
    if (params.has('save')) log.textContent += '\n存圖：' + await post('classmates_poses.png', await new Promise(r => c.toBlob(r, 'image/png')));
    window.__sheet = { done: true };
}

(params.has('compare') ? compare() : params.has('poses') ? poses() : sheet()).catch(e => { log.textContent = '出錯了：' + (e && e.stack || e); window.__sheet = { done: true, error: String(e) }; });
