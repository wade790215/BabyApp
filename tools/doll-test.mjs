// 骨架的動作有沒有寫對（純 Node，不開瀏覽器）：node tools/doll-test.mjs
// 每個動作開始和結束都回到休息姿勢（不然會跳一下）、沒有超過關節的範圍太多、走路不會兩隻腳同時離地；
// 骨架表裡每一隻的關節、片、嘴眼都對得上。畫出來好不好看、會不會露洞是 tools/doll-rig.py 檢查的。
import { MOVES, MOVE_FACE, moveAt, gait, leap, idle, limit, earFlick, EAR_SECONDS, oscillate, actOut, AXES } from '../web/src/core/dollmoves.js';
import { DollRig } from '../web/src/modules/age2-4/dollrig.js';
import { readFileSync } from 'node:fs';
import { RoutineRig } from '../web/src/modules/age2-4/routinerig.js';

let fails = 0, count = 0;
const ok = (good, text) => { count++; if (!good) { fails++; console.log('✗ ' + text); } };
const biggest = pose => Math.max(0, ...Object.values(pose).map(j => Math.max(Math.abs(j.r), Math.abs(j.x), Math.abs(j.y), Math.abs(j.sx) * 100, Math.abs(j.sy) * 100)));
const limits = DollRig.bear.limits;

for (const name of Object.keys(MOVES)) for (const total of [0.44, 0.64, 1.15, 1.6, 2.7]) for (const o of [{ dir: 1 }, { dir: -1, side: 'L' }]) {
    ok(biggest(moveAt(name, 0, total, o)) < 0.6, `${name}（${total} 秒）一開始就不在休息姿勢`);
    ok(biggest(moveAt(name, total, total, o)) < 0.6, `${name}（${total} 秒）結束的時候沒有回到休息姿勢：${biggest(moveAt(name, total, total, o)).toFixed(2)}`);
    let before = null, jump = 0, moved = 0;
    for (let t = 0; t <= total; t += 1 / 60) {
        const pose = moveAt(name, t, total, o);
        for (const [joint, j] of Object.entries(pose)) {
            ok(Object.values(j).every(Number.isFinite), `${name} 的 ${joint} 算出來不是數字`);
            if (limits[joint]) ok(j.r >= limits[joint][0] - 1 && j.r <= limits[joint][1] + 1, `${name} 的 ${joint} 轉到 ${j.r.toFixed(1)}，範圍是 ${limits[joint]}`);
            if (before && before[joint]) jump = Math.max(jump, Math.abs(j.r - before[joint].r));
            moved = Math.max(moved, Math.abs(j.r), Math.abs(j.y));
        }
        before = pose;
    }
    if (total >= 0.64) ok(jump < 16, `${name}（${total} 秒）一幀跳了 ${jump.toFixed(1)} 度`);
    ok(moved > 3, `${name} 幾乎沒有在動`);
    ok(['happy', undefined].includes(MOVE_FACE[name]), `${name} 的臉 ${MOVE_FACE[name]} 沒有圖`);
}
for (let i = 0; i <= 80; i++) {
    const pose = {}; gait(pose, i / 20);
    const up = ['legL', 'legR'].filter(l => pose[l] && pose[l].y < -0.5);
    ok(up.length <= 1, `走到第 ${i / 20} 步時兩隻腳都離地`);
    if (i % 20 === 0) ok(up.length === 0, `第 ${i / 20} 步落地的時候腳還沒放下`);
    const jump = {}; leap(jump, i / 20);
    ok(jump.legL.y === jump.legR.y && (i % 20 || biggest(jump) < 0.5), `跳著走第 ${i / 20} 步兩隻腳不一起`);
}
for (let i = 0; i < 200; i++) { const pose = {}; idle(pose, i * 0.13, 0.37); ok(biggest(limit(pose, limits)) <= 6, '沒事的時候動太多'); }
const flick = {}; earFlick(flick, 'L', EAR_SECONDS); ok(biggest(flick) < 0.01, '抖耳朵結束沒有回到原位');

for (const [id, rig] of Object.entries(DollRig)) {
    const joints = [], used = [];
    const walk = list => { for (const n of list) { if (n.joint) joints.push(n.joint); used.push(...(Array.isArray(n.parts) ? n.parts : Object.values(n.parts || {}))); if (n.kids) walk(n.kids); } };
    walk(rig.tree);
    ok(new Set(joints).size === joints.length, `${id} 有同名的關節`);
    // 坐著的（…seat）沒有腿，睡覺的（…sleep）只有頭和被子
    const need = rig.osc ? [] : /sleep$/.test(id) ? ['quilt', 'snooze'] : ['torso', 'head', 'armL', 'armR'].concat(/seat$/.test(id) ? [] : ['legL', 'legR']);
    for (const name of need) ok(joints.includes(name), `${id} 沒有 ${name}`);
    // 動物和東西：動作寫在骨架表裡（osc）。關節都存在、點了之後開始和結束都在休息姿勢、沒事的時候不會轉過頭、轉的角度沒有被範圍夾掉一大截
    if (rig.osc) {
        ok(!!rig.osc.idle && !!rig.osc.act, `${id} 要有 idle 和 act`);
        for (const [name, list] of Object.entries(rig.osc)) {
            const moving = name === 'idle' || name === 'walk' || name === 'leap', fade = rig.linger || 0;
            for (const e of list) { ok(joints.includes(e.j), `${id} 的 ${name} 用到沒有的關節 ${e.j}`); ok(AXES.includes(e.a), `${id} 的 ${name} 沒有這個軸 ${e.a}`); }
            for (const total of moving ? [8] : [0.6, 1.65]) for (let i = 0; i <= 120; i++) {
                const pose = {}, t = (total + (moving ? 0 : fade)) * i / 120;
                if (moving) oscillate(pose, list, t); else actOut(pose, list, t, total, fade);
                if (!moving && (i === 0 || i === 120)) ok(biggest(pose) < 0.6, `${id} 的 ${name} 開始或結束不在休息姿勢`);
                for (const [joint, j] of Object.entries(pose)) {
                    ok(Object.values(j).every(Number.isFinite), `${id} 的 ${name} 的 ${joint} 算出來不是數字`);
                    const range = rig.limits[joint];
                    if (range) ok(j.r >= range[0] - 1 && j.r <= range[1] + 1, `${id} 的 ${name} 把 ${joint} 轉到 ${j.r.toFixed(1)}，範圍是 ${range}`);
                    ok(j.sx > -0.9 && j.sy > -0.9, `${id} 的 ${name} 把 ${joint} 壓到不見了`);
                }
            }
        }
        for (const shape of Object.values(rig.poses || {})) for (const joint of Object.keys(shape)) ok(joints.includes(joint), `${id} 的姿勢用到沒有的關節 ${joint}`);
    }
    for (const name of joints) ok(!!rig.limits[name], `${id} 的 ${name} 沒有範圍`);
    for (const name of used) ok(!!rig.parts[name], `${id} 的骨架用到 ${name}，沒有這一片`);
    // 零件圖的大小要跟骨架表一樣（圖和表不是同一次畫的話，切出來會是碎塊）
    const b = readFileSync(new URL(`../web/assets/dolls/${rig.sheet}.webp`, import.meta.url)), kind = b.toString('latin1', 12, 16);
    const real = kind === 'VP8X' ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : kind === 'VP8L' ? [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    ok(real[0] === rig.size[0] && real[1] === rig.size[1], `${id} 的零件圖是 ${real.join('×')}，骨架表寫 ${rig.size.join('×')}（重跑 python tools/doll-rig.py ${id}）`);
    for (const name of Object.keys(rig.parts)) {
        ok(used.includes(name), `${id} 的 ${name} 沒有掛在骨架上`);
        const [x, y, w, h] = rig.parts[name].frame;
        ok(x >= 0 && y >= 0 && x + w <= rig.size[0] && y + h <= rig.size[1], `${id} 的 ${name} 超出零件圖`);
    }
}
let placed = 0;
for (const [routine, places] of Object.entries(RoutineRig)) for (const [place, entry] of Object.entries(places)) for (const piece of entry.pieces || []) {
    for (const [label, e] of [['', piece], ...Object.entries(piece.alts || {}), ...Object.entries(piece.cast || {})]) {
        if (!e.doll) continue;
        placed++;
        const own = DollRig[e.doll.id];
        if (own && e.doll.pose) ok(!!(own.poses && own.poses[e.doll.pose]), `${routine}/${place}/${piece.id} ${label} 的姿勢 ${e.doll.pose} 骨架表沒有`);
        if (own) for (const w of e.doll.wear || []) ok(JSON.stringify(own.tree).includes(`"wear":"${w}"`), `${routine}/${place}/${piece.id} ${label} 穿的 ${w} 骨架表沒有`);
        ok(!!own, `${routine}/${place}/${piece.id} ${label} 用到沒有骨架的 ${e.doll.id}`);
        ok(Math.abs(e.doll.u - e.u) < e.w && Math.abs(e.doll.v - e.v) < 0.02, `${routine}/${place}/${piece.id} ${label} 的腳底跟圖對不上`);
    }
}
console.log(`${Object.keys(DollRig).length} 隻、場景裡 ${placed} 個樣子有骨架，檢查 ${count} 項，${fails ? fails + ' 項沒過' : '都過了'}。`);
process.exit(fails ? 1 : 0);
