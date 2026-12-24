// doll-rig.html 的程式：把 dolls.js 的每一隻拆片畫成一張零件圖、寫骨架表、自己檢查。由 tools/doll-rig.py 開。
// 檢查：(1) 照休息姿勢疊回去跟整隻直接畫的一樣；(2) 每個動作（core/dollmoves.js，App 用的同一份）的每個時間點、每個關節轉到底，
// 脖子、肩膀、髖、耳根都不露洞；(3) 每一片沒碰到畫布邊、整張圖不超過 1024。某一隻沒過，那一隻的檔不會動。
import { PAPER_POSES, drawBear, drawPackBack, drawPackStraps, drawCap, drawVest, drawDress, drawBow, drawHelmet, drawBikeHelmet, drawBikeFront } from './bear.js';
import { drawFriend } from './friends.js';
import { bearInks, bearAcc, friendInkSet, DAD, MOM, C, chair, SEAT_UP, DOLL_UNIT } from './props.js';
import { sleeperBed, sleeperHead, sleeperQuilt } from './props-day.js';
import { DOLLS } from './dolls.js';
import { MOVES, MOVE_FACE, moveAt, gait, leap, idle, limit, oscillate, actOut } from '/src/core/dollmoves.js';

let Q = 0.6;                                // 零件圖是設計座標的幾倍（場景裡最大的角色大約 0.56）
const Q_BASE = Q;                            // 某一隻要細一點的寫 fine（幾倍；場景裡放得比較大的恐龍骨架）
const PAD = 220, FULL = 1024 + PAD * 2;     // 畫一片的時候四周多留多少（耳朵、尾巴會超出 1024）
const GAP = 10, SHEET_MAX = 1024;
const GRADE = 'contrast(0.86) brightness(1.12) saturate(1.08)';   // 跟場景的平塗畫法同一道色調（shoot.js 的 SOFT.grade）
const DIFF_MAX = 0.8;
const q = new URLSearchParams(location.search), WRITE = q.has('write'), ONLY = (q.get('only') || '').split(',').filter(Boolean);

const log = [];
const say = text => { log.push(text); document.getElementById('log').textContent = log.join('\n'); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const blobOf = (c, type, quality) => new Promise(done => c.toBlob(done, type, quality));
async function post(path, body) { const r = await fetch(path, { method: 'POST', body }); if (!r.ok) throw new Error(path + ' → ' + r.status); }

/** 在「設計座標 × Q」的大畫布上畫。 */
function drawn(draw) {
    const c = canvas(FULL * Q, FULL * Q), g = c.getContext('2d', { willReadFrequently: true });
    g.scale(Q, Q); g.translate(PAD, PAD);
    draw(g);
    return c;
}
function bounds(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : [Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(c.width, x1 + 2), Math.min(c.height, y1 + 2)];
}
/** 兩張圖平均差多少（只算有東西的地方；0～255）。 */
function difference(a, b) {
    const w = a.width, h = a.height, da = a.getContext('2d').getImageData(0, 0, w, h).data, db = b.getContext('2d').getImageData(0, 0, w, h).data;
    let sum = 0, n = 0;
    for (let i = 0; i < da.length; i += 4) {
        if (!da[i + 3] && !db[i + 3]) continue;
        n++;
        const pa = da[i + 3] / 255, pb = db[i + 3] / 255;
        sum += (Math.abs(da[i] * pa - db[i] * pb) + Math.abs(da[i + 1] * pa - db[i + 1] * pb) + Math.abs(da[i + 2] * pa - db[i + 2] * pb) + Math.abs(da[i + 3] - db[i + 3])) / 4;
    }
    return n ? sum / n : 0;
}

/** 照骨架把零件疊起來（跟 App 的 core/doll.js 同一套規則，只是畫在 canvas 上）。look：{ eyes, mouth, face, wear }。 */
function assemble(g, doll, pieces, pose, look = {}) {
    const put = name => { const p = pieces[name]; if (p) g.drawImage(p.img, p.box[0], p.box[1], p.box[2], p.box[3]); };
    const walk = list => {
        for (const n of list) {
            if (n.wear && !(look.wear || []).includes(n.wear)) continue;
            if (n.face && n.face !== look.face) continue;
            if ((n.pose && n.pose !== look.pose) || (n.not && n.not === look.pose)) continue;
            g.save();
            if (n.shift) g.translate(n.shift[0], n.shift[1]);
            if (n.mirror) { g.translate(1024, 0); g.scale(-1, 1); }
            const j = n.joint && pose[n.joint];
            if (j) { g.translate(n.at[0] + j.x, n.at[1] + j.y); g.rotate(j.r * Math.PI / 180); g.scale(1 + j.sx, 1 + j.sy); g.translate(-n.at[0], -n.at[1]); }
            if (n.slot) put(n.parts[look[n.slot]] || Object.values(n.parts)[0]); else for (const name of n.parts || []) put(name);
            if (n.kids) walk(n.kids);
            g.restore();
        }
    };
    walk(doll.tree);
}

/** 整隻直接畫（沒有拆）的樣子。 */
function whole(g, id, look, doll) {
    if (doll.whole) { doll.whole(look)(g); return; }
    const world = draw => { g.save(); g.translate(...DOLL_UNIT.base); g.scale(1 / DOLL_UNIT.k, -1 / DOLL_UNIT.k); draw(g, c => c); g.restore(); };
    const kind = id.replace(/(seat|ride|sleep)$/, ''), how = id.slice(kind.length), wear = look.wear || [], P = bearAcc(c => c, {});
    if (how === 'sleep') { for (const part of [sleeperBed, sleeperHead, sleeperQuilt]) world((h, ink) => part(h, ink, kind)); return; }
    if (how === 'ride') { drawBear(g, { pose: PAPER_POSES.ride, colors: bearInks(c => c), extra: { body: c => drawBikeFront(c, P), head: wear.includes('shell') ? c => drawBikeHelmet(c, P) : null } }); return; }
    if (how === 'seat') {
        world((h, ink) => chair(h, ink, kind === 'bear' ? '#8fc7c2' : C.pink));
        g.save(); g.translate(0, -(SEAT_UP + 0.16) / DOLL_UNIT.k);
        if (kind === 'bear') drawBear(g, { pose: PAPER_POSES.seat, colors: bearInks(c => c), extra: { head: wear.includes('cap') ? c => drawCap(c, P) : null } });
        else drawFriend(g, kind, { pose: 'seat', ...friendInkSet(kind, c => c) });
        g.restore(); return;
    }
    if (id === 'bear' || id === 'dad' || id === 'mom') {
        const F = id === 'dad' ? DAD : id === 'mom' ? MOM : null, A = bearAcc(c => c, { vest: DAD.vest, dress: MOM.dress, bow: MOM.bow });
        drawBear(g, {
            pose: PAPER_POSES[look.face === 'sad' ? 'sad' : look.pose || 'stand'], colors: F ? bearInks(c => c, F.fur, F.dark) : bearInks(c => c),
            extra: { behind: wear.includes('pack') ? c => drawPackBack(c, A) : null, arms: wear.includes('pack') ? c => drawPackStraps(c, A) : null,
                body: id === 'dad' ? c => drawVest(c, A) : id === 'mom' ? c => drawDress(c, A) : null,
                head: id === 'mom' ? c => drawBow(c, A) : wear.includes('cap') ? c => drawCap(c, A) : wear.includes('helmet') ? c => drawHelmet(c, A) : wear.includes('shell') ? c => drawBikeHelmet(c, A) : null }
        });
    } else drawFriend(g, id, { pose: 'stand', ...friendInkSet(id, c => c) });
}

/** 每個關節接在身上的那一點（休息姿勢）；轉的時候那一小圈都要是實心的。 */
function seams(doll) {
    const out = [];
    const walk = (list, parents, flip) => {
        for (const n of list) {
            const m = flip !== !!n.mirror, chain = n.joint ? [...parents, { joint: n.joint, at: n.at, mirror: m }] : n.shift ? [...parents, { shift: n.shift }] : parents;
            if (n.joint && !['torso', 'tail', 'eyes', 'quilt', 'snooze', 'armBL', 'armBR', 'whole'].includes(n.joint)) out.push({ joint: n.joint, at: n.at, mirror: m, parents, r: n.joint === 'head' ? 40 : 12 });
            if (n.kids) walk(n.kids, chain, m);
        }
    };
    walk(doll.tree, [], false);
    return out;
}
function through(point, seam, pose) {
    let [x, y] = seam.mirror ? [1024 - point[0], point[1]] : point;
    for (const p of seam.parents.slice().reverse()) {
        if (p.shift) { x += p.shift[0]; y += p.shift[1]; continue; }
        const j = pose[p.joint]; if (!j) continue;
        const s = p.mirror ? -1 : 1, ax = p.mirror ? 1024 - p.at[0] : p.at[0], a = j.r * s * Math.PI / 180, dx = (x - ax) * (1 + j.sx), dy = (y - p.at[1]) * (1 + j.sy);
        x = ax + j.x * s + dx * Math.cos(a) - dy * Math.sin(a); y = p.at[1] + j.y + dx * Math.sin(a) + dy * Math.cos(a);
    }
    return [x, y];
}
function openSeams(img, list, pose) {
    const g = img.getContext('2d', { willReadFrequently: true }), bad = [];
    for (const s of list) {
        const [x, y] = through(s.at, s, pose), r = s.r * Q, cx = (x + PAD) * Q, cy = (y + PAD) * Q, n = Math.ceil(r) * 2 + 1;
        const d = g.getImageData(Math.round(cx - r), Math.round(cy - r), n, n).data;
        let low = 255;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(i - r, j - r) <= r) low = Math.min(low, d[(j * n + i) * 4 + 3]);
        if (low < 250) bad.push(`${s.joint} ${low}`);
    }
    return bad;
}

/** 一片片排進一張圖：高的先排，一排排不下就換下一排；寬度試幾種，挑面積最小的。 */
function pack(list) {
    let best = null;
    for (const width of [256, 320, 384, 448, 512, 576, 640, 768, 896, 1024]) {
        let x = GAP, y = GAP, row = 0, w = 0; const at = {};
        if (list.some(p => p.w + GAP * 2 > width)) continue;
        for (const p of [...list].sort((a, b) => b.h - a.h || b.w - a.w)) {
            if (x + p.w + GAP > width) { x = GAP; y += row + GAP; row = 0; }
            at[p.name] = [x, y]; x += p.w + GAP; row = Math.max(row, p.h); w = Math.max(w, x);
        }
        const h = y + row + GAP;
        if (h <= SHEET_MAX && (!best || w * h < best.w * best.h)) best = { w, h, at };
    }
    return best;
}

const STRIP = { hug: { dir: 1 }, wave: {} }, SECONDS = { wave: 1.15, hug: 1.6, hop: 0.64, bounce: 0.44, wiggle: 0.7, eat: 1, whee: 1.2 };

async function make(id) {
    const doll = DOLLS[id](), problems = [], pieces = {}, list = [];
    Q = Q_BASE * (doll.fine || 1);
    for (const [name, draw] of Object.entries(doll.parts)) {
        const c = drawn(draw), b = bounds(c);
        if (!b) { problems.push(name + '：畫出來是空的'); continue; }
        if (b[0] < 2 || b[1] < 2 || b[2] > c.width - 2 || b[3] > c.height - 2) problems.push(name + '：碰到畫布的邊');
        const w = b[2] - b[0], h = b[3] - b[1], img = canvas(w, h);
        img.getContext('2d').drawImage(c, -b[0], -b[1]);
        pieces[name] = { img, box: [b[0] / Q - PAD, b[1] / Q - PAD, w / Q, h / Q] };
        list.push({ name, w, h });
    }
    const smile = doll.smile ? { eyes: 'happy', mouth: 'happy' } : {};
    const looks = doll.looks ? doll.looks : id === 'bear' ? [{}, { wear: ['cap', 'pack'] }, { wear: ['cap', 'pack'], face: 'sad', mouth: 'sad' }, { wear: ['helmet'] }, { wear: ['shell'] }, { wear: ['cap'], pose: 'behind' }]
        : id === 'bearseat' ? [{}, { wear: ['cap'] }] : id === 'bearride' ? [smile, { ...smile, wear: ['shell'] }] : [{}];
    const stanceOf = look => Object.fromEntries(Object.entries((doll.poses || {})[look.pose] || {}).map(([joint, [r, y, x = 0]]) => [joint, { r, x, y, sx: 0, sy: 0 }]));
    if (doll.stray) {
        if (bounds(drawn(doll.stray))) problems.push('有沒標到名字的筆畫（props 裡要用 J 包起來）');
        const left = doll.unused(canvas(8, 8).getContext('2d'));
        if (left.length) problems.push('畫法裡有、骨架沒用到的片：' + left.join('、'));
    }
    const diffs = [];
    for (const look of looks) {
        const pose = look.face === 'sad' ? { head: { r: -4, x: 0, y: 0, sx: 0, sy: 0 } } : stanceOf(look);
        const d = difference(drawn(g => assemble(g, doll, pieces, pose, look)), drawn(g => whole(g, id, look, doll)));
        diffs.push(d.toFixed(2));
        if (d > DIFF_MAX) problems.push(`疊回去跟整隻直接畫的差 ${d.toFixed(2)}（> ${DIFF_MAX}）${JSON.stringify(look)}`);
    }
    // 露洞
    const spots = seams(doll), bad = new Set(), rest = drawn(g => assemble(g, doll, pieces, {}, {})), solid = spots.filter(s => !openSeams(rest, [s], {}).length);
    const freeze = pose => { for (const joint of doll.still || []) delete pose[joint]; return pose; };
    const test = (pose, label) => { freeze(pose); for (const b of openSeams(drawn(g => assemble(g, doll, pieces, limit(pose, doll.limits), {})), solid, pose)) bad.add(label + '：' + b); };
    if (doll.osc) {
        for (const [name, list] of Object.entries(doll.osc)) for (let i = 0; i <= 40; i++) {
            const pose = {}, walking = name === 'walk' || name === 'leap';
            if (name === 'idle' || walking) oscillate(pose, list, walking ? i / 20 : i * 0.23); else actOut(pose, list, 1.2 * i / 40, 1.2);
            if (name !== 'idle') oscillate(pose, doll.osc.idle, i * 0.31, 0.3);
            test(pose, name);
        }
    } else for (const name of Object.keys(MOVES)) for (const dir of [1, -1]) for (let i = 0; i <= 10; i++) { const T = SECONDS[name], pose = moveAt(name, T * i / 10, T, { dir, side: dir > 0 ? 'R' : 'L' }); idle(pose, i * 0.31, 0.2); test(pose, name); }
    if (!doll.osc) for (let i = 0; i < 16; i++) { const pose = {}; gait(pose, i / 8); idle(pose, i * 0.31, 0.2); test(pose, 'gait'); const hop = {}; leap(hop, i / 8); test(hop, 'leap'); }
    for (const [joint, range] of Object.entries(doll.limits)) for (const r of range) test({ [joint]: { r, x: 0, y: 0, sx: 0, sy: 0 } }, joint + ' ' + r + '°');
    for (const b of bad) problems.push('露洞 ' + b);

    const sheet = pack(list);
    if (!sheet) problems.push('排不進 ' + SHEET_MAX);
    // 對照圖：整隻、疊回去、每個動作中間幾格、走路
    const first = looks[looks.length > 1 && !doll.looks ? 1 : 0], frames = [['整隻', {}, first, true], ['疊回去', {}, first]];
    const mid = doll.osc ? {} : { wave: [0.3, 0.45, 0.6], hug: [0.5], hop: [0.14, 0.42], bounce: [0.5], wiggle: [0.12], eat: [0.4], whee: [0.5] };
    for (const [name, at] of Object.entries(mid)) for (const p of at) frames.push([name + ' ' + p, freeze(moveAt(name, SECONDS[name] * p, SECONDS[name], STRIP[name] || {})), { eyes: MOVE_FACE[name], mouth: MOVE_FACE[name], wear: looks[looks.length > 1 ? 1 : 0].wear }]);
    if (doll.osc) {
        for (const [name, list] of Object.entries(doll.osc)) for (const t of name === 'idle' ? [0.9, 2.3] : name === 'walk' || name === 'leap' ? [0.5, 1.5] : [0.35, 0.55, 0.75]) {
            const pose = {};
            if (name === 'idle' || name === 'walk' || name === 'leap') oscillate(pose, list, t); else actOut(pose, list, t, 1.2);
            frames.push([name + ' ' + t, pose, {}]);
        }
        frames.push(['閉眼', {}, { eyes: 'sleep' }]);
    } else for (const s of [0.5, 1.5]) { const pose = {}; gait(pose, s); frames.push(['走 ' + s, freeze(pose), { eyes: 'dot', mouth: 'talk1' }]); }
    for (const look of doll.looks ? looks.slice(1) : looks.slice(id === 'bear' ? 3 : 2)) frames.push([look.pose || (look.wear || []).join(), stanceOf(look), look]);
    if (id === 'bear') frames.push(['難過', { head: { r: -4, x: 0, y: 0, sx: 0, sy: 0 } }, { face: 'sad', mouth: 'sad' }]);
    const CELL = 300, strip = canvas(CELL * frames.length, CELL + 24), sg = strip.getContext('2d');
    sg.fillStyle = '#d9ecc8'; sg.fillRect(0, 0, strip.width, strip.height);
    frames.forEach(([label, pose, look, direct], i) => {
        const img = drawn(g => (direct ? whole(g, id, look, doll) : assemble(g, doll, pieces, pose, look)));
        sg.filter = GRADE; sg.drawImage(img, PAD * Q * 0.35, 20, img.width - PAD * Q * 0.7, img.height - 40, i * CELL, 0, CELL, CELL); sg.filter = 'none';
        sg.fillStyle = '#424c61'; sg.font = '16px sans-serif'; sg.fillText(label, i * CELL + 8, CELL + 18);
    });
    await post('/check/' + id + '.png', await blobOf(strip, 'image/png'));

    let size = 0;
    if (!problems.length) {
        const c = canvas(sheet.w, sheet.h), g = c.getContext('2d');
        g.filter = GRADE;
        const parts = {}, r = n => Math.round(n * 100) / 100;
        for (const p of list) {
            const [x, y] = sheet.at[p.name];
            g.drawImage(pieces[p.name].img, x, y);
            parts[p.name] = { box: pieces[p.name].box.map(r), frame: [x, y, p.w, p.h] };
        }
        const blob = await blobOf(c, 'image/webp', 0.95);
        size = blob.size;
        if (WRITE) {
            await post('/sheet/doll_' + id + '.webp', blob);
            await post('/rig/' + id, JSON.stringify({ sheet: 'doll_' + id, size: [sheet.w, sheet.h], base: [512, 941], limits: doll.limits, ...(doll.poses ? { poses: doll.poses } : {}), ...(doll.still ? { still: doll.still } : {}), ...(doll.smile ? { smile: true } : {}), ...Object.fromEntries(['osc', 'rooted', 'linger', 'poseTime'].filter(k => doll[k]).map(k => [k, doll[k]])), points: doll.points, parts, tree: doll.tree }));
        }
    }
    const text = `${id.padEnd(9)} ${list.length} 片，零件圖 ${sheet ? sheet.w + '×' + sheet.h : '—'}、${Math.round(size / 1024)} KB，疊回去差 ${diffs.join('／')}`
        + (problems.length ? '\n' + problems.slice(0, 12).map(p => '    ✗ ' + p).join('\n') + (problems.length > 12 ? `\n    …還有 ${problems.length - 12} 個` : '') : WRITE ? '，寫好了' : '，可以');
    say(text);
    await post('/report', JSON.stringify({ id, problems, text }));
}

try {
    for (const id of ONLY.length ? ONLY : Object.keys(DOLLS)) await make(id);
} catch (e) {
    say('出錯了：' + (e.stack || e));
    await post('/report', JSON.stringify({ id: '?', problems: [String(e)], text: '出錯了：' + (e.stack || e) })).catch(() => {});
}
await post('/done', '{}').catch(() => {});
