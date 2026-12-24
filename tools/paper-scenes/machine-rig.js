// machine-rig.html 的程式：把 machines.js 的三台機械和道具畫出來、切成一片一片、寫位置表、自己檢查。由 tools/machine-rig.py 開。
//   ?write            才動 App 的檔（web/assets/site/mach_*.png、web/src/modules/age2-4/machinerig.js）；不帶只畫對照圖
//   ?only=digger,…    只做這幾台（props＝道具）
// 檢查：每一片沒碰到畫布邊、照位置表疊回去跟整台直接畫的一樣（休息、每個關節到最小、到最大）、關節不露洞、吊臂伸到最長不斷開、油壓缸夠長。
// 一台沒過，那一台的圖和位置表都不會送出去。
import { UNIT, MACHINES, MACHINE_IDS, PROPS, PROP_IDS, STRUT_COLORS, STRUT_WIDTH, chainOf, movePoint, strutSpan, drawMachine, drawProp, pointAt, machineColors } from './machines.js';

const Q = new URLSearchParams(location.search);
const WRITE = Q.has('write'), ONLY = (Q.get('only') || '').split(',').filter(Boolean);
const log = [];
const say = (text) => { log.push(text); document.getElementById('log').textContent = log.join('\n'); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const blobOf = (c) => new Promise((done) => c.toBlob(done, 'image/png'));
async function post(path, body) { const r = await fetch(path, { method: 'POST', body }); if (!r.ok) throw new Error(path + ' → ' + r.status); }
const round1 = (v) => Math.round(v * 10) / 10;
const pt = (p) => [round1(p[0]), round1(p[1])];

function bounds(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    return [x0, y0, x1, y1];
}

/** 一台機械：切片＋位置表。回 { rig, images: { art: canvas }, problems }。 */
function buildRig(id) {
    const machine = MACHINES[id], [W, H] = machine.size, problems = [], images = {}, parts = [];
    for (const part of machine.parts) {
        const chain = chainOf(machine, part.joint);
        if (part.slot) { parts.push({ id: part.id, slot: true, chain }); continue; }
        if (part.strut) {
            const span = strutSpan(machine, part.strut);
            if (!span.ok) problems.push(`${part.id}：油壓缸不夠長（兩頭最近 ${span.lo}、最遠 ${span.hi}，缸筒加桿只有 ${span.cyl + span.rod}）`);
            parts.push({ id: part.id, chain, strut: { joint: part.strut.joint, from: pt(part.strut.from), to: pt(part.strut.to), cyl: span.cyl, rod: span.rod } });
            continue;
        }
        const full = canvas(W, H), ctx = full.getContext('2d');
        part.draw(ctx, colorsOf(id));
        const b = bounds(full);
        if (b[2] < 0) { problems.push(part.id + '：畫出來是空的'); continue; }
        if (b[0] < 2 || b[1] < 2 || b[2] > W - 3 || b[3] > H - 3) problems.push(`${part.id}：碰到畫布的邊了（範圍 x ${b[0]}～${b[2]}、y ${b[1]}～${b[3]}，畫布 ${W}×${H}）`);
        const box = [Math.max(0, b[0] - 2), Math.max(0, b[1] - 2), 0, 0];
        box[2] = Math.min(W, b[2] + 3) - box[0]; box[3] = Math.min(H, b[3] + 3) - box[1];
        const art = 'mach_' + id + '_' + (part.art || part.id);
        if (!images[art]) { const c = canvas(box[2], box[3]); c.getContext('2d').drawImage(full, -box[0], -box[1]); images[art] = c; }
        else if (images[art].width !== box[2] || images[art].height !== box[3]) problems.push(`${part.id}：跟共用同一張圖（${art}）的另一片大小不一樣`);
        parts.push({ id: part.id, art, box, chain });
    }
    const joints = {};
    for (const [name, j] of Object.entries(machine.joints)) {
        joints[name] = j.type === 'slide' ? { type: 'slide', parent: j.parent || null, axis: [+j.axis[0].toFixed(5), +j.axis[1].toFixed(5)], min: j.min, max: j.max }
            : { type: 'hinge', parent: j.parent || null, at: pt(j.at), ...(j.spin ? { spin: true } : { min: j.min, max: j.max }) };
    }
    const points = {};
    for (const [name, p] of Object.entries(machine.points)) points[name] = { at: pt(p.at), chain: chainOf(machine, p.joint) };
    const rest = canvas(W, H); drawMachine(rest.getContext('2d'), id, {});
    const rb = bounds(rest);
    const rig = { size: machine.size, ground: machine.ground, origin: machine.origin, unit: UNIT, bounds: [rb[0], rb[1], rb[2] + 1, rb[3] + 1], joints, parts, points, info: machine.info || {} };
    return { rig, images, problems };
}

const colorsOf = (id) => machineColors(id);

// ---- 照位置表疊回去（跟 App 的 sitekit.js 同一套算法：每一片照它的 chain 套關節，再貼上去） ------------------------------
function assemble(ctx, rig, images, pose) {
    const apply = (chain) => {
        for (const name of chain) {
            const j = rig.joints[name], v = pose[name] || 0;
            if (j.type === 'slide') ctx.translate(j.axis[0] * v, j.axis[1] * v);
            else { ctx.translate(j.at[0], j.at[1]); ctx.rotate(-v * Math.PI / 180); ctx.translate(-j.at[0], -j.at[1]); }
        }
    };
    const moved = (at, name) => {                                           // 只繞一個關節
        const j = rig.joints[name], a = (pose[name] || 0) * Math.PI / 180, dx = at[0] - j.at[0], dy = -(at[1] - j.at[1]);
        return [j.at[0] + dx * Math.cos(a) - dy * Math.sin(a), j.at[1] - (dx * Math.sin(a) + dy * Math.cos(a))];
    };
    for (const part of rig.parts) {
        if (part.slot) continue;
        ctx.save(); apply(part.chain);
        if (part.strut) {
            const s = part.strut, to = moved(s.to, s.joint), a = Math.atan2(to[1] - s.from[1], to[0] - s.from[0]);
            ctx.save(); ctx.translate(to[0], to[1]); ctx.rotate(a + Math.PI); ctx.fillStyle = STRUT_COLORS.rod; ctx.fillRect(0, -STRUT_WIDTH.rod / 2, s.rod, STRUT_WIDTH.rod); ctx.restore();
            ctx.save(); ctx.translate(s.from[0], s.from[1]); ctx.rotate(a); ctx.fillStyle = STRUT_COLORS.cyl; ctx.fillRect(0, -STRUT_WIDTH.cyl / 2, s.cyl, STRUT_WIDTH.cyl); ctx.restore();
        } else ctx.drawImage(images[part.art], part.box[0], part.box[1]);
        ctx.restore();
    }
}

const PAD = 1900, K = 0.5;                                                // 比對用的大畫布：四邊多留 PAD（手臂轉出去不會被切掉），縮一半
function big(size, draw) {
    const c = canvas((size[0] + PAD * 2) * K, (size[1] + PAD * 2) * K), ctx = c.getContext('2d');
    ctx.scale(K, K); ctx.translate(PAD, PAD); draw(ctx);
    return c;
}
/** 兩張圖差多少：只算其中一張有顏色的像素，四個值差的平均（0～255）。 */
function difference(a, b) {
    const da = a.getContext('2d').getImageData(0, 0, a.width, a.height).data, db = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
    let sum = 0, n = 0;
    for (let i = 0; i < da.length; i += 4) {
        if (da[i + 3] < 8 && db[i + 3] < 8) continue;
        const wa = da[i + 3] / 255, wb = db[i + 3] / 255;
        sum += (Math.abs(da[i] * wa - db[i] * wb) + Math.abs(da[i + 1] * wa - db[i + 1] * wb) + Math.abs(da[i + 2] * wa - db[i + 2] * wb) + Math.abs(da[i + 3] - db[i + 3])) / 4; n++;
    }
    return n ? sum / n : 0;
}
const opaqueAt = (c, p) => {                                              // 設計座標的一點在大畫布上是不是不透明的
    const x = Math.round((p[0] + PAD) * K), y = Math.round((p[1] + PAD) * K);
    if (x < 0 || y < 0 || x >= c.width || y >= c.height) return false;
    return c.getContext('2d').getImageData(x, y, 1, 1).data[3] > 240;
};

function poses(rig) {
    const at = (k) => Object.fromEntries(Object.entries(rig.joints).map(([name, j]) => [name, j.spin ? [0, 37, 143][k] : [0, j.min, j.max][k]]));
    return { rest: at(0), min: at(1), max: at(2) };
}

function checkRig(id, rig, images) {
    const machine = MACHINES[id], problems = [], sheets = [];
    for (const [name, pose] of Object.entries(poses(rig))) {
        const whole = big(rig.size, (ctx) => drawMachine(ctx, id, pose)), built = big(rig.size, (ctx) => assemble(ctx, rig, images, pose));
        const diff = difference(whole, built), ok = diff <= 3;
        say(`  疊回去 ${name.padEnd(5)} 平均差 ${diff.toFixed(2)}${ok ? '' : '  ← 差太多（上限 3）'}`);
        if (!ok) problems.push(`${name} 姿勢照位置表疊回去跟整台直接畫的差 ${diff.toFixed(2)}`);
        sheets.push([name, built, pose]);
        // 關節不露洞：每個會轉的關節（輪子不算）周圍 30 像素都要有顏色
        if (name !== 'rest') for (const [jn, j] of Object.entries(rig.joints)) {
            if (j.type !== 'hinge' || j.spin) continue;
            const c = movePoint(machine, j.at, chainOf(machine, machine.joints[jn].parent), pose);
            let hole = false;
            for (let a = 0; a < 16 && !hole; a++) for (const r of [0, 14, 28]) if (!opaqueAt(built, [c[0] + Math.cos(a * Math.PI / 8) * r, c[1] + Math.sin(a * Math.PI / 8) * r])) { hole = true; break; }
            if (hole) problems.push(`${jn} 轉到${name === 'min' ? '最小' : '最大'}的時候關節那裡露洞了`);
        }
        // 伸縮的：從第一個伸縮關節的上一節一路到最末端，中心線上都要有顏色
        if (name === 'max' && Object.values(rig.joints).some((j) => j.type === 'slide') && rig.points.tip && rig.points.pivot) {
            const a = movePoint(machine, machine.points.pivot.at, chainOf(machine, machine.points.pivot.joint), pose), b = pointAt(id, 'tip', pose);
            let gap = 0;
            for (let i = 4; i <= 96; i++) if (!opaqueAt(built, [a[0] + (b[0] - a[0]) * i / 100, a[1] + (b[1] - a[1]) * i / 100])) gap++;
            if (gap) problems.push(`伸到最長的時候吊臂中間斷開了（中心線上 ${gap}% 是空的）`);
        }
    }
    return { problems, sheets };
}

/** 對照圖：三個姿勢並排，關節點紅點、特別的點藍點。 */
function posesSheet(id, rig, sheets) {
    const cellW = sheets[0][1].width, cellH = sheets[0][1].height, out = canvas(cellW * sheets.length, cellH), ctx = out.getContext('2d'), machine = MACHINES[id];
    ctx.fillStyle = '#cdeafa'; ctx.fillRect(0, 0, out.width, out.height);
    sheets.forEach(([name, c, pose], i) => {
        ctx.drawImage(c, i * cellW, 0);
        ctx.fillStyle = '#c9a77c'; ctx.fillRect(i * cellW, (rig.ground + PAD) * K, cellW, 3);
        const dot = (p, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(i * cellW + (p[0] + PAD) * K, (p[1] + PAD) * K, 6, 0, 7); ctx.fill(); };
        for (const [jn, j] of Object.entries(rig.joints)) if (j.type === 'hinge') dot(movePoint(machine, j.at, chainOf(machine, machine.joints[jn].parent), pose), '#e02020');
        for (const pn of Object.keys(rig.points)) dot(pointAt(id, pn, pose), '#2050e0');
        ctx.fillStyle = '#424c61'; ctx.font = '28px sans-serif'; ctx.fillText(id + ' / ' + name, i * cellW + 20, 40);
    });
    return out;
}

/** 對照圖：休息姿勢放大看（App 裡大概就是這個大小的兩倍清楚），旁邊是手臂／吊臂搆得到的範圍。 */
function closeSheet(id, rig) {
    const [W, H] = rig.size, margin = 60, out = canvas(W + margin * 2, H + margin * 2), ctx = out.getContext('2d'), machine = MACHINES[id];
    ctx.fillStyle = '#cdeafa'; ctx.fillRect(0, 0, out.width, out.height);
    ctx.fillStyle = '#ecd3a8'; ctx.fillRect(0, margin + rig.ground, out.width, out.height);
    ctx.translate(margin, margin);
    const reach = id === 'digger' ? ['wrist', ['boom', 'stick']] : id === 'crane' ? ['tip', ['luff', 'ext1', 'ext2']] : null;
    if (reach) {
        ctx.fillStyle = 'rgba(60,120,255,0.18)';
        const [name, js] = reach, steps = 22;
        const walk = (k, pose) => {
            if (k === js.length) { const p = pointAt(id, name, pose); ctx.fillRect(p[0] - 9, p[1] - 9, 18, 18); return; }
            const j = machine.joints[js[k]];
            for (let i = 0; i <= steps; i++) walk(k + 1, { ...pose, [js[k]]: j.min + (j.max - j.min) * i / steps });
        };
        walk(0, {});
    }
    drawMachine(ctx, id, {});
    return out;
}

async function doMachine(id) {
    say(id + '：');
    const { rig, images, problems } = buildRig(id);
    const check = checkRig(id, rig, images);
    problems.push(...check.problems);
    await post('/check/' + id + '_poses.png', await blobOf(posesSheet(id, rig, check.sheets)));
    await post('/check/' + id + '_rest.png', await blobOf(closeSheet(id, rig)));
    const drawn = rig.parts.filter((p) => p.art).length, kb = Math.round(rig.bounds[2] - rig.bounds[0]) + '×' + Math.round(rig.bounds[3] - rig.bounds[1]);
    say(`  ${drawn} 片、${Object.keys(images).length} 張圖，休息時的範圍 ${kb}（地面 y=${rig.ground}、1 S＝${UNIT}）`);
    for (const p of rig.parts) if (p.strut) say(`  ${p.id.padEnd(13)} 缸筒 ${p.strut.cyl}、桿 ${p.strut.rod}`);
    if (problems.length) { say('  沒過（這一台的圖和位置表都沒有動）：\n' + problems.map((p) => '    ✗ ' + p).join('\n')); return problems.length; }
    if (WRITE) {
        for (const [art, c] of Object.entries(images)) await post('/part/' + art + '.png', await blobOf(c));
        await post('/rig/' + id, JSON.stringify(rig));
    }
    say('  都過了');
    return 0;
}

async function doProps() {
    say('props：');
    const rig = {}, images = {}, sheet = canvas(PROP_IDS.reduce((w, id) => w + PROPS[id].size[0] + 40, 40), 520), sctx = sheet.getContext('2d');
    sctx.fillStyle = '#cdeafa'; sctx.fillRect(0, 0, sheet.width, sheet.height); sctx.fillStyle = '#ecd3a8'; sctx.fillRect(0, 460, sheet.width, 60);
    let x = 40, problems = 0;
    for (const id of PROP_IDS) {
        const prop = PROPS[id], c = canvas(prop.size[0], prop.size[1]);
        drawProp(c.getContext('2d'), id);
        const b = bounds(c);
        if (b[2] < 0) { problems++; say('  ✗ ' + id + '：畫出來是空的'); continue; }
        images['mach_' + id] = c;
        rig[id] = { art: 'mach_' + id, size: prop.size, ...(prop.ring ? { ring: prop.ring } : {}), ...(prop.top ? { top: prop.top } : {}) };
        sctx.drawImage(c, x, 460 - prop.size[1]); x += prop.size[0] + 40;
    }
    await post('/check/props.png', await blobOf(sheet));
    say(`  ${Object.keys(images).length} 張圖`);
    if (problems) { say('  沒過（道具的圖和位置表都沒有動）'); return problems; }
    if (WRITE) {
        for (const [art, c] of Object.entries(images)) await post('/part/' + art + '.png', await blobOf(c));
        await post('/rig/props', JSON.stringify(rig));
    }
    say('  都過了');
    return 0;
}

async function main() {
    let problems = 0;
    const todo = [...MACHINE_IDS, 'props'].filter((id) => !ONLY.length || ONLY.includes(id));
    for (const id of todo) problems += id === 'props' ? await doProps() : await doMachine(id);
    say(problems ? `有 ${problems} 個問題，看上面。` : WRITE ? '寫好了（web/assets/site/mach_*.png 與 web/src/modules/age2-4/machinerig.js；對照圖在 Builds/machine-check/）。接著跑 python tools/web-manifest.py。' : '都過了（只畫了對照圖 Builds/machine-check/，沒有動 App 的檔；要寫加 ?write）。');
    window.__machines = { log, problems };
    try { await post('/report', JSON.stringify({ text: log.join('\n'), problems, full: !ONLY.length })); await post('/done', 'done'); } catch (e) { /* serve 模式沒人等 */ }
}

main().catch(async (e) => {
    say('出錯了：' + (e && e.stack || e)); window.__machines = { log, error: String(e) };
    try { await post('/report', JSON.stringify({ text: log.join('\n'), problems: 1 })); await post('/done', 'done'); } catch (err) { /* serve 模式沒人等 */ }
});
