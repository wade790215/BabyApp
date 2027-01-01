// bear-rig.html 的程式：把 bear.js 的小熊畫出來，存對照圖（之後也存 App 的每一片）。由 tools/bear-rig.py 開。
import { BEAR_SIZE, BEAR_COLORS, BEAR_POSES, BEAR_JOINTS, drawBear, drawArm, drawLeg, drawSole, drawTorso, drawFold, drawEar, drawHead, drawEye, drawMouth, handAt, PAPER_POSES, drawPackBack, drawPackStraps, drawCap, drawHelmet, drawBikeHelmet, drawBikeFront } from './bear.js';
import { STORIES } from './play-cards.js';
import { FACES } from './feel-faces.js';

const S = BEAR_SIZE;
const TILES = new URLSearchParams(location.search).has('tiles');       // 帶 ?tiles 只畫「出去玩」的入口圖：小熊的拆片、身體卡、位置表都不碰
const PLAY = new URLSearchParams(location.search).has('play');         // 帶 ?play 只畫「排一排」的圖卡（play-cards.js）和「心情」的臉（feel-faces.js），一樣不碰其他的
const WRITE = new URLSearchParams(location.search).has('write');       // 帶 ?write 才動 App 的檔，不帶只畫對照圖
const log = [];
const say = text => { log.push(text); document.getElementById('log').textContent = log.join('\n'); };

function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
}

async function post(path, body) {
    const r = await fetch(path, { method: 'POST', body });
    if (!r.ok) throw new Error(path + ' → ' + r.status);
}

const savePng = async (name, c) => post('/check/' + name + '.png', await new Promise(done => c.toBlob(done, 'image/png')));

function loadImage(url) {
    return new Promise(done => {
        const img = new Image();
        img.onload = () => done(img);
        img.onerror = () => done(null);
        img.src = url;
    });
}

function poseCanvas(pose, opts = {}) {
    const c = canvas(S, S);
    drawBear(c.getContext('2d'), { pose, ...opts });
    return c;
}

/** 這張圖不透明的範圍。 */
function bounds(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    return [x0, y0, x1, y1];
}

/** 跟試畫 A 比：輪廓重疊多少（交集／聯集），並存一張左右並排＋疊在一起的對照圖。 */
async function compareWithA() {
    const ref = await loadImage('/ref/bear_a.png');
    if (!ref) { say('沒有 tools/gemini-trial/img/bear_a.png，跳過跟 A 的對照。'); return null; }
    const mine = poseCanvas('idle');
    const a = canvas(S, S);
    a.getContext('2d').drawImage(ref, 0, 0, S, S);
    const da = a.getContext('2d').getImageData(0, 0, S, S).data, dm = mine.getContext('2d').getImageData(0, 0, S, S).data;
    let both = 0, either = 0;
    const diff = canvas(S, S), dctx = diff.getContext('2d'), out = dctx.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
        const ia = da[i * 4 + 3] > 128, im = dm[i * 4 + 3] > 128;
        if (ia && im) both++;
        if (ia || im) either++;
        const o = i * 4;
        if (ia && !im) { out.data[o] = 230; out.data[o + 1] = 60; out.data[o + 2] = 60; out.data[o + 3] = 255; }        // A 有、我沒有：紅
        else if (!ia && im) { out.data[o] = 60; out.data[o + 1] = 90; out.data[o + 2] = 230; out.data[o + 3] = 255; }   // 我有、A 沒有：藍
        else if (ia) { out.data[o] = dm[o]; out.data[o + 1] = dm[o + 1]; out.data[o + 2] = dm[o + 2]; out.data[o + 3] = 255; }
    }
    dctx.putImageData(out, 0, 0);
    const sheet = canvas(S * 3, S), sctx = sheet.getContext('2d');
    sctx.fillStyle = '#c9e8fb'; sctx.fillRect(0, 0, S * 3, S);
    sctx.drawImage(a, 0, 0);
    sctx.drawImage(mine, S, 0);
    sctx.fillStyle = '#ffffff'; sctx.fillRect(S * 2, 0, S, S);
    sctx.drawImage(diff, S * 2, 0);
    await savePng('compare_a', sheet);
    const iou = both / either;
    say('跟 A 的輪廓重疊：' + (iou * 100).toFixed(1) + '%（compare_a.png：左 A、中 程式畫的、右 差異——紅是 A 多出來的、藍是我多出來的）');
    return iou;
}

// ---- App 用的每一片 ----
// 設計座標（A 那張圖的 1024）→ App 的小熊那個正方形：縮成 0.9 倍、腳底放在 y=950、左右置中。
// 縮是為了頭頂上面留位置給帽子（配件整張圖要留在小熊的正方形裡）；腳底 926 是舊小熊腳底的高度——
// 每個畫面的地板、浴缸、盤子都是照那條線擺的，所以不要動。
const K = 0.9, FEET = 926, FEET_DESIGN = 941;
const tx = x => 512 + (x - 512) * K, ty = y => FEET - (FEET_DESIGN - y) * K;
const place = ctx => { ctx.translate(512 - 512 * K, FEET - FEET_DESIGN * K); ctx.scale(K, K); };
const round1 = v => Math.round(v * 10) / 10;
const uv = (x, y) => ({ u: Math.round(tx(x) / S * 1000) / 1000, v: Math.round((1 - ty(y) / S) * 1000) / 1000 });
const C = BEAR_COLORS;

/** 在 App 的正方形裡畫一樣東西，裁到剛好（四邊留 2px）。回傳 { box: [x, y, 寬, 高], canvas }。 */
function part(draw) {
    const full = canvas(S, S), ctx = full.getContext('2d');
    ctx.save(); place(ctx); draw(ctx); ctx.restore();
    const b = bounds(full);
    const box = [Math.max(0, b[0] - 2), Math.max(0, b[1] - 2), 0, 0];
    box[2] = Math.min(S, b[2] + 3) - box[0];
    box[3] = Math.min(S, b[3] + 3) - box[1];
    const c = canvas(box[2], box[3]);
    c.getContext('2d').drawImage(full, -box[0], -box[1]);
    return { box, canvas: c, full };
}

function buildRig() {
    const parts = {};
    const add = (name, draw) => { parts[name] = part(draw); };
    // 帶毛的片（跟著毛色換）：頭、耳朵、身體（站／坐）、腿、手（每隻三種邊：後面的不描邊、中間的靠身體那側一條線、頭前面的整圈深色）
    add('rig_head', ctx => { drawFold(ctx, C); drawHead(ctx, C); });
    add('rig_body', ctx => drawTorso(ctx, C));
    add('rig_body_sit', ctx => { drawTorso(ctx, C, true); drawSole(ctx, C, 'l'); drawSole(ctx, C, 'r'); });
    const RIMS = { back: ['rig_arm_plain_', 'none'], mid: ['rig_arm_', 'line'], front: ['rig_arm_rim_', 'all'] };
    for (const side of ['l', 'r']) {
        add('rig_ear_' + side, ctx => drawEar(ctx, C, side));
        add('rig_leg_' + side, ctx => drawLeg(ctx, C, side));
        for (const [prefix, rim] of Object.values(RIMS)) add(prefix + side, ctx => drawArm(ctx, C, side, 0, rim));
    }
    const furry = Object.keys(parts).sort();
    // 五官（不帶毛，每種毛色共用）
    for (const side of ['l', 'r']) {
        add('rig_pupil_' + side, ctx => drawEye(ctx, C, side, 'dot'));
        add('rig_lid_happy_' + side, ctx => drawEye(ctx, C, side, 'happy'));
        add('rig_lid_sleep_' + side, ctx => drawEye(ctx, C, side, 'sleep'));
    }
    for (const kind of ['idle', 'happy', 'surprised', 'think', 'sleep']) add('rig_mouth_' + kind, ctx => drawMouth(ctx, C, kind));

    const ROOM = 12;                                  // 圓點眼睛看旁邊最多移幾個像素
    const eyes = {};
    for (const side of ['l', 'r']) {
        const [x, y, w, h] = parts['rig_pupil_' + side].box;
        const j = BEAR_JOINTS[side === 'l' ? 'eyeL' : 'eyeR'];
        const center = [round1(tx(j[0])), round1(ty(j[1]))];
        eyes[side] = { white: null, box: [x - ROOM, y - ROOM, w + ROOM * 2, h + ROOM * 2], pupil: 'rig_pupil_' + side, center, pupilCenter: center, room: ROOM };
    }
    const same = v => ({ l: v, r: v });
    const poses = {};
    for (const [name, P] of Object.entries(BEAR_POSES)) {
        const open = P.eyes === 'dot';
        poses[name] = {
            arm: { l: -P.arm[0], r: P.arm[1] },      // 每隻手繞肩膀轉幾度。App 那邊逆時針為正：畫面左邊那隻往外抬是負的、右邊那隻是正的
            layer: { l: P.layer[0], r: P.layer[1] },  // 那隻手在哪一層：back 身體後面、mid 身體前面頭後面、front 頭前面
            rot: -(P.tilt || 0),                      // 頭歪幾度（逆時針為正）
            shift: [0, round1(-(P.headUp || 0) * K)], // 只有頭移多少（1024 圖上的像素，y 往下）
            drop: round1(((P.sit ? 46 : 0) - (P.lift || 0)) * K),   // 整隻往下移多少（坐下是正的、開心踮起來是負的）
            sit: !!P.sit,
            mouth: 'rig_mouth_' + P.mouth
        };
        if (open) {
            poses[name].look = same([round1((P.look ? P.look[0] : 0) * K), round1((P.look ? P.look[1] : 0) * K)]);
            poses[name].pupil = same([P.big || 1, P.big || 1]);
        } else {
            poses[name].lids = { l: 'rig_lid_' + P.eyes + '_l', r: 'rig_lid_' + P.eyes + '_r' };
        }
    }
    const J = BEAR_JOINTS, joint = name => [round1(tx(J[name][0])), round1(ty(J[name][1]))];
    const hand = sideName => {                        // 垂著時掌心在哪（拿東西、指東西用；跟著手轉）
        const x = sideName === 'l' ? 299 : 2 * 512 - 299;
        return [round1(tx(x)), round1(ty(720))];
    };
    const rig = {
        version: 2, size: S, scale: K,
        neck: joint('neck'),
        joints: { shoulderL: joint('shoulderL'), shoulderR: joint('shoulderR'), earL: joint('earL'), earR: joint('earR'), pawL: hand('l'), pawR: hand('r') },
        parts: Object.fromEntries(Object.keys(parts).sort().map(name => [name, parts[name].box])),
        furry,
        head: 'rig_head',
        ears: { l: 'rig_ear_l', r: 'rig_ear_r' },
        body: { stand: 'rig_body', sit: 'rig_body_sit' },
        legs: { l: 'rig_leg_l', r: 'rig_leg_r' },
        arms: Object.fromEntries(['l', 'r'].map(side => [side, Object.fromEntries(Object.entries(RIMS).map(([layer, [prefix]]) => [layer, prefix + side]))])),
        eyes,
        mouthTop: [round1(tx(512)), round1(ty(434))],
        blink: { l: 'rig_lid_sleep_l', r: 'rig_lid_sleep_r', drop: round1(4 * K) },
        poses,
        // 小熊身上常用的點（u、v：0～1，原點左下——跟配件的 center 同一套）。layer：'head' 跟著頭歪、'body' 不跟。
        spots: {
            crown: { layer: 'head', ...uv(512, 104) },       // 頭頂最高的地方
            top: { layer: 'head', ...uv(512, 128) },         // 頭頂（貼東西用，往裡面一點）
            brow: { layer: 'head', ...uv(425, 250) },        // 額頭偏左
            ear: { layer: 'head', ...uv(723, 178) },         // 畫面右邊那隻耳朵
            eyeLine: { layer: 'head', ...uv(512, 382) },     // 兩眼中間
            nose: { layer: 'head', ...uv(512, 417) },
            mouth: { layer: 'head', ...uv(512, 468) },
            chest: { layer: 'body', ...uv(432, 630) },       // 胸口偏左（肚子那塊奶油色的左上）
            arm: { layer: 'body', ...uv(372, 640) },         // 畫面左邊的上臂
            sideL: { layer: 'body', ...uv(385, 770) },
            sideR: { layer: 'body', ...uv(639, 770) },
            belly: { layer: 'body', ...uv(512, 715) },
            feet: { layer: 'body', ...uv(512, 941) }
        }
    };
    return { parts, rig };
}

/**
 * 照 App 疊圖的方式把一個表情疊出來，給檢查用（順序跟 mascot.js 的節點一樣）：
 * 後面的手 → 腿 → 身體 → 中間的手 → 頭（耳朵 → 頭 → 眼睛或閉眼的弧 → 嘴；繞脖子歪）→ 前面的手。
 * extraTilt 是多歪幾度；armTurn 是兩隻手各多轉幾度（{ l, r }，逆時針為正）。
 */
function assemble(parts, rig, name, extraTilt = 0, armTurn = { l: 0, r: 0 }) {
    const p = rig.poses[name], c = canvas(S, S), ctx = c.getContext('2d');
    const put = n => ctx.drawImage(parts[n].canvas, parts[n].box[0], parts[n].box[1]);
    const arms = layer => {
        for (const side of ['l', 'r']) {
            if (p.layer[side] !== layer) continue;
            const j = rig.joints[side === 'l' ? 'shoulderL' : 'shoulderR'];
            ctx.save();
            ctx.translate(j[0], j[1]); ctx.rotate(-(p.arm[side] + armTurn[side]) * Math.PI / 180); ctx.translate(-j[0], -j[1]);
            put(rig.arms[side][layer]);
            ctx.restore();
        }
    };
    ctx.save();
    ctx.translate(0, p.drop);
    arms('back');
    if (!p.sit) { put(rig.legs.l); put(rig.legs.r); }
    put(p.sit ? rig.body.sit : rig.body.stand);
    arms('mid');
    ctx.save();
    ctx.translate(p.shift[0], p.shift[1]);
    ctx.translate(rig.neck[0], rig.neck[1]);
    ctx.rotate(-(p.rot + extraTilt) * Math.PI / 180);
    ctx.translate(-rig.neck[0], -rig.neck[1]);
    put(rig.ears.l); put(rig.ears.r); put(rig.head);
    for (const side of ['l', 'r']) {
        if (p.lids) { put(p.lids[side]); continue; }
        const n = rig.eyes[side].pupil, b = parts[n].box, cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
        ctx.save();
        ctx.translate(cx + p.look[side][0], cy + p.look[side][1]);
        ctx.scale(p.pupil[side][0], p.pupil[side][1]);
        ctx.drawImage(parts[n].canvas, -b[2] / 2, -b[3] / 2);
        ctx.restore();
    }
    put(p.mouth);
    ctx.restore();
    arms('front');
    ctx.restore();
    return c;
}

/** 兩張圖差多少：每個像素四個值差的平均（0～255）。 */
function difference(a, b) {
    const da = a.getContext('2d').getImageData(0, 0, S, S).data, db = b.getContext('2d').getImageData(0, 0, S, S).data;
    let sum = 0;
    for (let i = 0; i < da.length; i += 4) {
        const wa = da[i + 3] / 255, wb = db[i + 3] / 255;
        sum += Math.abs(da[i] * wa - db[i] * wb) + Math.abs(da[i + 1] * wa - db[i + 1] * wb) + Math.abs(da[i + 2] * wa - db[i + 2] * wb) + Math.abs(da[i + 3] - db[i + 3]);
    }
    return sum / (da.length);
}

async function writeRig() {
    const { parts, rig } = buildRig();
    let problems = 0;
    for (const name of Object.keys(BEAR_POSES)) {             // 疊回去跟整隻直接畫的像不像
        const whole = canvas(S, S), wctx = whole.getContext('2d');
        place(wctx); drawBear(wctx, { pose: name });
        const diff = difference(assemble(parts, rig, name), whole);
        const ok = diff < 0.8;                                // 手是轉過的圖，邊緣跟直接畫的差一點點
        if (!ok) problems++;
        say('疊回去 ' + name.padEnd(10) + ' 平均差 ' + diff.toFixed(3) + (ok ? '' : '  ← 差太多'));
        await post('/part/mascot_' + name + '.png', await new Promise(done => whole.toBlob(done, 'image/png')));
    }
    let maxTilt = 0;                                          // 待機的頭歪幾度以內脖子不會露洞
    for (let deg = 1; deg <= 12; deg++) {
        let hole = false;
        for (const sign of [-1, 1]) {
            const d = assemble(parts, rig, 'idle', deg * sign).getContext('2d').getImageData(0, 0, S, S).data;
            for (let y = Math.round(ty(520)); y <= Math.round(ty(600)) && !hole; y++) {
                for (let x = Math.round(tx(400)); x <= Math.round(tx(624)); x++) if (d[(y * S + x) * 4 + 3] < 250) { hole = true; break; }
            }
        }
        if (hole) break;
        maxTilt = deg;
    }
    rig.maxTilt = maxTilt;
    if (maxTilt < 6) { problems++; say('頭歪 ' + (maxTilt + 1) + ' 度脖子就露洞了  ← 至少要撐到 6 度'); }
    else say('頭歪到 ' + maxTilt + ' 度脖子都不露洞');
    for (const [name, p] of Object.entries(parts)) {
        if (p.box[0] <= 0 || p.box[1] <= 0 || p.box[0] + p.box[2] >= S || p.box[1] + p.box[3] >= S) { problems++; say(name + '  ← 碰到正方形的邊了'); }
        await post('/part/' + name + '.png', await new Promise(done => p.canvas.toBlob(done, 'image/png')));
    }
    if (!problems) await post('/rig', JSON.stringify(rig));
    say(problems ? '有 ' + problems + ' 個問題，位置表沒有寫。' : '寫好了 ' + Object.keys(parts).length + ' 片、五張整張的圖與 web/src/core/mascotrig.js。接著跑 python tools/web-manifest.py。');
    return problems;
}

/** 配件戴起來的對照圖：照 App 的 Outfit.all（位置、大小、歪幾度）一樣一樣戴在小熊上，最後幾格是戴著換表情。 */
async function wearSheet() {
    const text = await fetch('/app/src/core/data.js').then(r => (r.ok ? r.text() : ''), () => '');
    const items = [...text.matchAll(/item\('(\w+)', '(\w+)', ([\d.]+), ([\d.]+), ([\d.]+)(?:, (-?[\d.]+))?(?:, '\w+')?\)/g)]
        .map(m => ({ id: m[1], slot: m[2], u: +m[3], v: +m[4], size: +m[5], tilt: +(m[6] || 0) }));
    if (!items.length) { say('讀不到 web/src/core/data.js 的配件表，跳過配件的對照圖。'); return 0; }
    for (const it of items) it.img = await loadImage('/app/assets/outfits/outfit_' + it.id + '.png');
    const by = id => items.find(it => it.id === id);
    const cells = items.map(it => ({ pose: 'idle', wear: [it] }));
    for (const [pose, ids] of [['happy', ['cowboy', 'sunglasses']], ['think', ['hat', 'glasses', 'mustache']], ['sleep', ['crown', 'nose']], ['surprised', ['ears', 'heartglasses']], ['idle', ['bow', 'glasses', 'nose']], ['happy', ['santa']], ['think', ['witch']]]) {
        cells.push({ pose, wear: ids.map(by).filter(Boolean) });
    }
    const cols = 6, cell = 384, rows = Math.ceil(cells.length / cols);
    const sheet = canvas(cols * cell, rows * cell), sctx = sheet.getContext('2d');
    sctx.fillStyle = '#c9e8fb'; sctx.fillRect(0, 0, sheet.width, sheet.height);
    const order = ['nose', 'face', 'head'];
    let problems = 0;
    cells.forEach((c, i) => {
        const one = canvas(S, S), ctx = one.getContext('2d'), P = BEAR_POSES[c.pose];
        ctx.save(); place(ctx); drawBear(ctx, { pose: c.pose }); ctx.restore();
        const neck = [tx(BEAR_JOINTS.neck[0]), ty(BEAR_JOINTS.neck[1])];
        ctx.save();                                   // 配件掛在頭上：跟著這個表情的頭移、歪
        ctx.translate(0, ((P.sit ? 46 : 0) - (P.lift || 0) - (P.headUp || 0)) * K);
        ctx.translate(neck[0], neck[1]); ctx.rotate((P.tilt || 0) * Math.PI / 180); ctx.translate(-neck[0], -neck[1]);
        for (const it of [...c.wear].sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot))) {
            if (!it.img) continue;
            const half = it.size * S / 2, cx = it.u * S, cy = (1 - it.v) * S;
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(-it.tilt * Math.PI / 180);
            ctx.drawImage(it.img, -half, -half, half * 2, half * 2);
            ctx.restore();
            if (c.pose === 'idle' && (cx - half < 0 || cy - half < 0 || cx + half > S || cy + half > S)) { problems++; say('配件 ' + it.id + ' 的圖超出小熊的正方形  ← 小熊貼著螢幕邊時會被切掉'); }
        }
        ctx.restore();
        const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
        sctx.strokeStyle = '#9ccdea'; sctx.strokeRect(x + 4, y + 4, cell - 8, cell - 8);   // 框＝小熊那個正方形
        sctx.drawImage(one, x + 4, y + 4, cell - 8, cell - 8);
    });
    await savePng('wear', sheet);
    say('配件戴起來的對照圖：wear.png（' + items.length + ' 樣；框是小熊的正方形）');
    return problems;
}

/**
 * 「出去玩」裡上幼稚園那一格的圖（web/assets/ui/tile_kindergarten.png，512、去背）：戴小帽、背書包、揮手的小熊。
 * 跟場景裡的紙小熊是同一份畫法、同一套帽子和書包（bear.js），只是用 App 的平塗顏色直接畫，不過紙卡那一手。
 */
function kindergartenTile() {
    const A = { pack: '#6fb6e0', buckle: '#f6c84a', cap: '#3fa39d', capDark: '#2f8a85', button: '#f6c84a' };
    const big = canvas(S, S), bctx = big.getContext('2d');
    drawBear(bctx, { pose: PAPER_POSES.wave, extra: { behind: c => drawPackBack(c, A), arms: c => drawPackStraps(c, A), head: c => drawCap(c, A) } });
    const b = bounds(big), w = b[2] - b[0] + 1, h = b[3] - b[1] + 1, T = 512, k = (T - 28) / Math.max(w, h);
    const out = canvas(T, T), octx = out.getContext('2d');
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(big, b[0], b[1], w, h, (T - w * k) / 2, (T - h * k) / 2, w * k, h * k);
    return out;
}

/**
 * 「出去玩」裡去公園那一格的圖（web/assets/ui/tile_park.png，512、去背）：小熊舉著手放風箏。
 * 風箏跟場景裡那一個（props-park.js 的 kite）同樣的四個顏色；線先畫、小熊後畫，線尾藏在手後面。
 */
function parkTile() {
    const big = canvas(S, S), g = big.getContext('2d');
    const k = 0.74, ox = -30, oy = S * (1 - k) - 12;                        // 小熊縮小、靠左下，右上留給風箏
    const [hx, hy] = handAt('r', PAPER_POSES.wave.arm[1]);
    const hand = [ox + hx * k, oy + hy * k], kx = S * 0.82, ky = S * 0.2, u = S * 0.082, lean = 0.3;
    const at = (x, y) => [kx + (x * Math.cos(lean) - y * Math.sin(lean)) * u, ky + (x * Math.sin(lean) + y * Math.cos(lean)) * u];
    const tip = at(0, 1.65);
    g.strokeStyle = '#fff6dc'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(tip[0], tip[1]); g.quadraticCurveTo(tip[0] - u * 0.2, hand[1] - u * 0.6, hand[0], hand[1]); g.stroke();
    const tri = (color, ...pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => { const q = at(x, y); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.fill(); };
    tri('#e0634a', [0, -1.4], [-1.3, 0], [0, 0]);
    tri('#f2bf3d', [0, -1.4], [1.3, 0], [0, 0]);
    tri('#5aa9d6', [0, 0], [-1.3, 0], [0, 1.65]);
    tri('#8fc7c2', [0, 0], [1.3, 0], [0, 1.65]);
    g.save(); g.translate(ox, oy); g.scale(k, k);
    drawBear(g, { pose: PAPER_POSES.wave });
    g.restore();
    const b = bounds(big), w = b[2] - b[0] + 1, h = b[3] - b[1] + 1, T = 512, f = (T - 28) / Math.max(w, h);
    const out = canvas(T, T), octx = out.getContext('2d');
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(big, b[0], b[1], w, h, (T - w * f) / 2, (T - h * f) / 2, w * f, h * f);
    return out;
}

/**
 * 「出去玩」裡去博物館那一格的圖（web/assets/ui/tile_museum.png，512、去背）：戴探險帽的小熊和一隻綠色的小恐龍。
 * 探險帽是場景裡小熊戴的那一頂（bear.js 的 drawHelmet）；小恐龍跟場景裡紀念品攤的玩具同一個樣子
 * （props-museum.js 的 drawToyDino——這一支只靠 bear.js，所以照著再畫一次；改了那邊的樣子這裡要跟著改）。
 */
function museumTile() {
    const A = { helmet: '#d2ab72', band: '#3fa39d' };
    const big = canvas(S, S), g = big.getContext('2d');
    const k = 0.74, ox = -34, oy = S * (1 - k) - 12;                        // 小熊縮小、靠左下，右邊留給小恐龍
    g.save(); g.translate(ox, oy); g.scale(k, k);
    drawBear(g, { pose: PAPER_POSES.wave, extra: { head: c => drawHelmet(c, A) } });
    g.restore();
    const u = S * 0.15;                                                     // 小恐龍：一個單位多大；腳底在下緣，頭朝左（看著小熊）
    g.save(); g.translate(S * 0.745, S - 14); g.scale(-u, -u);
    const ell = (color, x, y, rx, ry) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
    const poly = (color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    const box = (color, x, y, w, h, r) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    for (const [x, y] of [[-0.75, 1.05], [-0.3, 1.32], [0.18, 1.4]]) poly('#f6a65a', [[x - 0.22, y - 0.1], [x + 0.22, y - 0.1], [x, y + 0.3]]);
    poly('#8fce8a', [[-0.7, 0.95], [-1.65, 0.42], [-0.7, 0.45]]);
    box('#6fb27a', -0.62, 0, 0.36, 0.6, 0.14); box('#6fb27a', 0.18, 0, 0.36, 0.6, 0.14);
    ell('#8fce8a', -0.15, 0.82, 0.85, 0.62);
    box('#8fce8a', 0.28, 0.9, 0.52, 0.95, 0.24);
    ell('#8fce8a', 0.72, 1.82, 0.58, 0.46);
    ell('#e3f5c0', -0.05, 0.62, 0.55, 0.34);
    ell(BEAR_COLORS.ink, 0.86, 1.92, 0.085, 0.105);
    ell('#f4a0a8', 0.62, 1.66, 0.135, 0.09);
    ell(BEAR_COLORS.ink, 1.18, 1.86, 0.035, 0.035);
    g.strokeStyle = BEAR_COLORS.ink; g.lineWidth = 0.045; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0.92, 1.6); g.quadraticCurveTo(1.08, 1.54, 1.2, 1.64); g.stroke();
    g.restore();
    const b = bounds(big), w = b[2] - b[0] + 1, h = b[3] - b[1] + 1, T = 512, f = (T - 28) / Math.max(w, h);
    const out = canvas(T, T), octx = out.getContext('2d');
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(big, b[0], b[1], w, h, (T - w * f) / 2, (T - h * f) / 2, w * f, h * f);
    return out;
}

/**
 * 「出去玩」裡玩滑步車那一格的圖（web/assets/ui/tile_bike.png，512、去背）：戴安全帽、騎在滑步車上的小熊（從正面看）。
 * 帽子和車就是場景裡小熊用的那一份（bear.js 的 drawBikeHelmet／drawBikeFront），顏色跟 props.js 的 BIKE 一樣
 * （這一支只靠 bear.js，所以顏色在這裡再寫一次；改了那邊這裡要跟著改）。
 */
function bikeTile() {
    const A = { shell: '#ef7a63', vent: '#fff3dc', tire: '#5a626c', frame: '#5aa9d6', grip: '#3d4650', plate: '#fff3dc', star: '#f2bf3d' };
    const big = canvas(S, S), g = big.getContext('2d');
    drawBear(g, { pose: PAPER_POSES.ride, extra: { body: c => drawBikeFront(c, A), head: c => drawBikeHelmet(c, A) } });
    const b = bounds(big), w = b[2] - b[0] + 1, h = b[3] - b[1] + 1, T = 512, f = (T - 28) / Math.max(w, h);
    const out = canvas(T, T), octx = out.getContext('2d');
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(big, b[0], b[1], w, h, (T - w * f) / 2, (T - h * f) / 2, w * f, h * f);
    return out;
}

/** 入口格的圖：存對照圖，帶 ?write 的話寫進 web/assets/ui/。 */
async function entryTiles() {
    for (const [name, draw] of [['tile_kindergarten', kindergartenTile], ['tile_park', parkTile], ['tile_museum', museumTile], ['tile_bike', bikeTile]]) {
        const tile = draw();
        await savePng(name, tile);
        if (WRITE) await post('/ui/' + name + '.png', await new Promise(done => tile.toBlob(done, 'image/png')));
        say('出去玩那一格的圖：' + name + '.png' + (WRITE ? '（已寫進 web/assets/ui/）' : '（只畫對照圖）'));
    }
}

// ---- 身體卡（web/assets/cards/body_*.png，1024、去背）----
// 八張都是同一隻新小熊擺姿勢：手碰得到的部位用手去指或摸，碰不到的（耳朵、頭髮——頭太大手太短）靠旁邊幾道強調的短線。
// 每張卡是一個姿勢（跟 BEAR_POSES 同一種寫法）＋畫在小熊上面的東西（marks）。

/** 從 (cx, cy) 往外放射的幾道短線。degs：每一道的方向（0＝正上方，順時針）；從半徑 r 畫到 r+len。 */
function ticks(ctx, cx, cy, r, degs, len = 34, width = 13) {
    ctx.save();
    ctx.strokeStyle = C.blush;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    for (const deg of degs) {
        const a = deg * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
        ctx.beginPath();
        ctx.moveTo(cx + dx * r, cy + dy * r);
        ctx.lineTo(cx + dx * (r + len), cy + dy * (r + len));
        ctx.stroke();
    }
    ctx.restore();
}
/** 左右各一組（右邊是鏡射的）。 */
const ticksBoth = (ctx, cx, cy, r, degs, len, width) => {
    ticks(ctx, cx, cy, r, degs, len, width);
    ticks(ctx, 2 * 512 - cx, cy, r, degs.map(d => -d), len, width);
};

/** 掌心的肉球（「手」那張卡）：一顆大的＋往指尖那邊三顆小的。 */
function palm(ctx, which, raise) {
    const [x, y] = handAt(which, raise), [sx, sy] = which === 'r' ? BEAR_JOINTS.shoulderR : BEAR_JOINTS.shoulderL;
    const len = Math.hypot(x - sx, y - sy), ux = (x - sx) / len, uy = (y - sy) / len, px = -uy, py = ux;
    ctx.fillStyle = C.deep;
    ctx.beginPath(); ctx.ellipse(x - ux * 9, y - uy * 9, 24, 24, 0, 0, Math.PI * 2); ctx.fill();
    for (const [along, across] of [[23, -25], [33, 0], [23, 25]]) {
        ctx.beginPath(); ctx.ellipse(x + ux * along + px * across, y + uy * along + py * across, 9.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    }
}

/** 頭頂的一撮頭髮（「頭髮」那張卡）：幾個圓黏成一團，咖啡色（舊的那張卡也是）。 */
function hairTuft(ctx) {
    ctx.fillStyle = '#a8672e';
    for (const [x, y, r] of [[512, 96, 62], [440, 112, 50], [584, 112, 50], [476, 66, 44], [548, 66, 44], [512, 132, 56], [398, 138, 34], [626, 138, 34]]) {
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    }
}

const SIT = 46;   // 坐著的小熊整隻往下移多少（bear.js 的 drawBear）
const BODY_CARDS = {
    eyes: {
        pose: { arm: [128, 128], layer: ['front', 'front'], tilt: 0, eyes: 'dot', mouth: 'idle', big: 1.3 },
        marks: ctx => ticksBoth(ctx, BEAR_JOINTS.eyeL[0], BEAR_JOINTS.eyeL[1], 52, [-55, -15, 25], 26, 12)
    },
    nose: {
        pose: { arm: [0, 160], layer: ['mid', 'front'], tilt: 0, eyes: 'dot', mouth: 'idle', look: [5, 4] },
        marks: ctx => ticks(ctx, BEAR_JOINTS.nose[0], BEAR_JOINTS.nose[1], 44, [-42, 0, 42], 26, 12)
    },
    mouth: {
        pose: { arm: [0, 0], layer: ['mid', 'mid'], tilt: 0, eyes: 'happy', mouth: 'happy' },
        marks: ctx => ticks(ctx, 512, 476, 52, [118, 150, 210, 242], 26, 12)
    },
    ears: {
        pose: { arm: [0, 0], layer: ['mid', 'mid'], tilt: 0, eyes: 'dot', mouth: 'idle' },
        marks: ctx => ticksBoth(ctx, 301, 178, 106, [-82, -47, -12], 40, 15)
    },
    hands: {
        pose: { arm: [74, 74], layer: ['mid', 'mid'], tilt: 0, eyes: 'happy', mouth: 'happy' },
        marks: ctx => {
            palm(ctx, 'l', 74); palm(ctx, 'r', 74);
            const [x, y] = handAt('l', 74);
            ticksBoth(ctx, x, y, 64, [-118, -80, -42], 34, 14);
        }
    },
    feet: {
        pose: { arm: [-6, -6], layer: ['mid', 'mid'], tilt: 0, eyes: 'dot', mouth: 'idle', sit: true },
        marks: ctx => ticksBoth(ctx, 404, 868 + SIT, 82, [-128, -92, -56], 34, 14)
    },
    hair: {
        pose: { arm: [0, 0], layer: ['mid', 'mid'], tilt: 0, eyes: 'dot', mouth: 'idle', look: [0, -9] },
        head: hairTuft,
        marks: ctx => ticks(ctx, 512, 96, 92, [-52, -18, 18, 52], 38, 15)
    },
    tummy: {
        pose: { arm: [30, 30], layer: ['back', 'back'], tilt: 0, eyes: 'happy', mouth: 'idle' },
        marks: ctx => {                               // 手張開把肚子露出來＋一顆肚臍＋兩邊的線（手放在肚子上會把肚子整個蓋住）
            ctx.fillStyle = '#e6cf9c';
            ctx.beginPath(); ctx.ellipse(512, 742, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
            ticksBoth(ctx, 512, 715, 128, [-118, -90, -62], 34, 14);
        }
    }
};

/** 畫一張身體卡：小熊＋強調的東西，裁掉四周的空白、置中放進 1024 的畫布。 */
function bodyCard(name) {
    const card = BODY_CARDS[name], PAD = 200, big = canvas(S + PAD * 2, S + PAD * 2), bctx = big.getContext('2d');
    bctx.translate(PAD, PAD);
    drawBear(bctx, { pose: card.pose, extra: card.head ? { head: card.head } : {} });
    card.marks(bctx);
    const b = bounds(big), w = b[2] - b[0] + 1, h = b[3] - b[1] + 1, k = Math.min(1, (S - 72) / Math.max(w, h));
    const out = canvas(S, S), octx = out.getContext('2d');
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(big, b[0], b[1], w, h, (S - w * k) / 2, (S - h * k) / 2, w * k, h * k);
    return out;
}

/** 八張身體卡：存對照圖，帶 ?write 的話寫進 web/assets/cards/。 */
async function bodyCards() {
    const names = Object.keys(BODY_CARDS), sheet = canvas(S * 2, S), sctx = sheet.getContext('2d');
    sctx.fillStyle = '#fff6e6'; sctx.fillRect(0, 0, sheet.width, sheet.height);
    for (const [i, name] of names.entries()) {
        const c = bodyCard(name);
        sctx.drawImage(c, (i % 4) * S / 2, Math.floor(i / 4) * S / 2, S / 2, S / 2);
        if (WRITE) await post('/card/body_' + name + '.png', await new Promise(done => c.toBlob(done, 'image/png')));
    }
    await savePng('cards', sheet);
    say('身體卡 ' + names.length + ' 張：' + names.join('、') + (WRITE ? '（已寫進 web/assets/cards/）' : '（只畫對照圖 cards.png）'));
}

/**
 * 一批 512 去背的小圖：sets[哪一列][哪一欄](ctx) 畫在 1024 的畫布上，存成 play/{prefix}_{列}_{欄}.png（帶 ?write 才寫），
 * 另外存一張對照圖 {sheetName}.png。回傳幾張有問題。
 */
async function playArt(title, prefix, sets, sheetName) {
    const T = 512, rows = Object.keys(sets), columns = Object.keys(sets[rows[0]]);
    const sheet = canvas(columns.length * T, rows.length * T), sctx = sheet.getContext('2d');
    sctx.fillStyle = '#ffffff'; sctx.fillRect(0, 0, sheet.width, sheet.height);
    let problems = 0;
    for (const [y, row] of rows.entries()) {
        for (const [x, column] of columns.entries()) {
            const big = canvas(S, S);
            sets[row][column](big.getContext('2d'));
            const b = bounds(big), name = prefix + '_' + row + '_' + column;
            if (b[0] < 4 || b[1] < 4 || b[2] > S - 5 || b[3] > S - 5) { problems++; say(name + '  ← 碰到圖的邊了（' + b.join('、') + '）'); }
            const c = canvas(T, T), ctx = c.getContext('2d');
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(big, 0, 0, T, T);
            sctx.drawImage(c, x * T, y * T);
            if (WRITE) await post('/play/' + name + '.png', await new Promise(done => c.toBlob(done, 'image/png')));
        }
    }
    await savePng(sheetName, sheet);
    say(title + ' ' + rows.length * columns.length + ' 張：' + rows.join('、') + (WRITE ? '（已寫進 web/assets/play/，接著跑 python tools/web-manifest.py）' : '（只畫對照圖 ' + sheetName + '.png）'));
    return problems;
}

async function main() {
    if (PLAY) {             // 只畫排一排的圖卡、心情的臉
        const problems = await playArt('排一排的圖卡', 'seq', STORIES, 'play') + await playArt('心情的臉', 'feel', FACES, 'feel');
        say(problems ? '有 ' + problems + ' 張有問題，看上面。' : '都過了（小熊的拆片、身體卡、位置表、入口圖沒有動）。');
        window.__bear = { log, problems };
        try { await post('/report', JSON.stringify({ text: log.join('\n'), problems })); await post('/done', 'done'); } catch (e) { /* serve 模式沒人等 */ }
        return;
    }
    if (TILES) {            // 只畫入口圖
        await entryTiles();
        say('只畫了入口圖（小熊的拆片、身體卡、位置表沒有動）。');
        window.__bear = { log, problems: 0 };
        try { await post('/report', JSON.stringify({ text: log.join('\n'), problems: 0 })); await post('/done', 'done'); } catch (e) { /* serve 模式沒人等 */ }
        return;
    }
    const names = Object.keys(BEAR_POSES);
    const sheet = canvas(S * names.length / 2, S / 2 + 150), sctx = sheet.getContext('2d');
    sctx.fillStyle = '#c9e8fb'; sctx.fillRect(0, 0, sheet.width, sheet.height);
    let problems = 0;
    for (const [i, name] of names.entries()) {
        const c = poseCanvas(name);
        await savePng('pose_' + name, c);
        const b = bounds(c);
        const ok = b[0] >= 8 && b[1] >= 8 && b[2] <= S - 9 && b[3] <= S - 9;
        if (!ok) problems++;
        say(name.padEnd(10) + ' 範圍 x ' + b[0] + '～' + b[2] + '、y ' + b[1] + '～' + b[3] + (ok ? '' : '  ← 太靠近畫布的邊'));
        sctx.drawImage(c, i * S / 2, 0, S / 2, S / 2);
        sctx.drawImage(c, i * S / 2 + S / 4 - 60, S / 2 + 15, 120, 120);      // 首頁角落的大小
        document.getElementById('poses').appendChild(c);
    }
    await savePng('sheet', sheet);
    await entryTiles();
    await bodyCards();
    const fur = canvas(S * 5 / 2, S / 2), fctx = fur.getContext('2d');           // 五種毛色先看個大概（正式的換色在 App 裡做）
    fctx.fillStyle = '#c9e8fb'; fctx.fillRect(0, 0, fur.width, fur.height);
    const furs = [['#f8d144', '#e9b93a'], ['#b9834f', '#9c6a3a'], ['#f6a9c0', '#e98aa8'], ['#9fdcc0', '#7cc7a6'], ['#c5a8ee', '#a98ada']];
    furs.forEach(([f, d], i) => fctx.drawImage(poseCanvas('idle', { colors: { ...BEAR_COLORS, fur: f, deep: d } }), i * S / 2, 0, S / 2, S / 2));
    await savePng('fur_preview', fur);
    const iou = await compareWithA();
    problems += await wearSheet();
    if (WRITE) problems += await writeRig();
    say(problems ? '有 ' + problems + ' 個姿勢有問題，看上面。' : '都過了（對照圖在 Builds/mascot-check/）。');
    window.__bear = { log, problems, iou };
    try { await post('/report', JSON.stringify({ text: log.join('\n'), problems })); await post('/done', 'done'); } catch (e) { /* serve 模式沒人等 */ }
}

main().catch(e => { say('出錯了：' + (e && e.stack || e)); window.__bear = { log, error: String(e) }; });
