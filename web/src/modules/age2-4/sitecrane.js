// 工地：吊車那一頁的玩法（2026-12-14）。畫面的殼是 modules/age2-4/screens/site.js，機械怎麼組在 modules/age2-4/sitekit.js。
// 手指按在哪，吊鉤就往哪去（吊臂抬多高、伸多長、繩子放多長是算出來的；有速度上限）：
//   空的吊鉤碰到一個箱子頂上的吊環 → 勾住，箱子跟著吊鉤走；放開手 → 箱子直直落下來，落在地上、或疊在底下那個箱子上。
//   不放手也可以放：把箱子壓到地上（或別的箱子上）再往下壓一點，吊鉤就鬆開。
//   疊到第四個整疊會輕輕倒下來、散回地上（不是做錯：疊高了就會倒，再疊一次）。
//   點一下（沒有拖）＝它自己吊起一個箱子疊到另一個上面，再把吊鉤收回來。
// 沒有順序、沒有對錯、沒有做完，什麼都不存。長度單位是 S（節點裡是設計像素，1 S＝UNIT），原點在畫面正中間的地面線上。
// 這裡的數字都是起始值，等使用者和小孩看過再調。
import * as ui from '../../core/ui.js';
import * as rt from '../../core/runtime.js';
import { MachineRig } from './machinerig.js';
import { UNIT, buildMachine, buildProp, runner, toward } from './sitekit.js';

export const SCALE = 0.42;              // 1 S 是場景高的幾倍
const HOME_X = -0.82;                   // 吊車停在哪（底盤正中間）
const CRATES = ['crate_red', 'crate_yellow', 'crate_blue', 'crate_green'];
const SPOTS = [0.1, 0.42, 0.74, 1.06];  // 箱子原本排在哪
const HOOK_SPEED = 1.5;                 // 吊鉤跟著手指最快每秒走幾 S
const HOOK_X = [-0.05, 1.1];             // 吊鉤左右可以到哪（右邊再遠吊臂就抬不夠高，疊不上第四個）            // 吊鉤左右可以到哪
const HOOK_TOP = 1.25;
const GRAB_R = 0.13;                    // 吊鉤離吊環多近就勾住
const SNAP = 0.245;                     // 放下來的時候離別的箱子多近就疊上去（對齊；比箱子的邊長小一點：有壓到就算）
const PRESS = 0.1;                      // 壓到底之後手指再往下這麼多就鬆開
const TOPPLE_AT = 4;                    // 疊到第幾個倒
const FALL_G = 5.5;
const ROPE = 0x46526B;
const TIP_TOP = 1.75;                   // 吊臂的頭最高抬到哪
const ROPE_MIN = 0.05;                  // 繩子最短留多長

export function createCrane(ctx) {
    const field = ctx.field, U = UNIT;
    const crane = buildMachine(field, 'crane', 'Crane');
    crane.node.setPos(HOME_X * U, 0);
    const rig = crane.rig, props = MachineRig.props;
    const rope = ui.solid('Rope', field, ROPE);
    ui.size(rope, 10, 10);
    rope.setPivot(0.5, 1);
    const crateSize = props.crate_red.size, BOX = (crateSize[0] - 20) / U;                 // 箱子本身的邊長
    const RING_UP = (crateSize[1] - props.crate_red.ring[1]) / U;                          // 吊環頂離箱子底多高
    const crates = CRATES.map((id, i) => {
        const node = buildProp(field, id, 'Crate' + i);
        return { id, node, x: SPOTS[i], y: 0, vy: 0, rot: 0, held: false, flying: null };
    });
    const hookNode = buildProp(field, 'hook', 'Hook', [0.5, 1 - props.hook.ring[1] / props.hook.size[1]]);   // pivot 在勾住吊環的那一點
    const HOOK_TOP_UP = (props.hook.ring[1] - props.hook.top[1]) / U;                      // 繩子接的地方比那一點高多少

    const toField = p => ({ x: HOME_X + p[0] / U, y: p[1] / U });
    const pivot = toField(crane.point('pivot'));
    const REACH0 = rig.info.reach0 / U, REACH_MAX = REACH0 + (rig.joints.ext1.max + rig.joints.ext2.max) / U;
    const LUFF = [rig.info.boomRest + rig.joints.luff.min, rig.info.boomRest + rig.joints.luff.max];
    const REST = { x: HOOK_X[0], y: 0.86 };                   // 吊鉤收起來的時候在哪

    const hook = { x: REST.x, y: REST.y }, goal = { x: REST.x, y: REST.y };
    let finger = null;           // 手指想要的位置（還沒夾到地面以上）
    let phase = 'idle';          // idle｜manual｜auto｜back
    let held = null, lock = null, want = null, toppling = false, lastSound = null;
    const stats = { grabs: 0, drops: 0, stacks: 0, topples: 0 };
    const script = runner(ctx.owner);
    const sound = (name, rate, gain) => { lastSound = name; ctx.sfx(name, rate, gain); };

    const resting = c => !c.held && !c.flying && c.vy === 0;
    /** x 這個位置底下最高的東西頂在哪（不算 skip 那個箱子）。 */
    function surface(x, skip) {
        let top = 0;
        for (const c of crates) if (c !== skip && !c.held && !c.flying && Math.abs(c.x - x) < BOX * 0.95) top = Math.max(top, c.y + BOX);
        return top;
    }
    /** 那一疊（同一個 x）有幾個。 */
    const columnAt = x => crates.filter(c => !c.held && !c.flying && Math.abs(c.x - x) < 0.02);
    const isTop = c => !crates.some(o => o !== c && !o.held && !o.flying && Math.abs(o.x - c.x) < BOX * 0.95 && o.y > c.y);
    const ringOf = c => ({ x: c.x, y: c.y + RING_UP });

    function hookFloor(x) {
        return held ? surface(x, held) + RING_UP : surface(x, null) + 0.06;
    }
    /** 吊鉤在 x 最高可以到哪：吊臂的頭抬得到的高度再扣掉繩子最短的那一小段。 */
    function hookCeil(x) {
        const dx = Math.max(0.05, x - pivot.x);
        const tipMax = pivot.y + Math.min(dx * Math.tan(LUFF[1] * rt.DEG2RAD), Math.sqrt(Math.max(0, REACH_MAX * REACH_MAX - dx * dx)));
        return Math.min(HOOK_TOP, Math.min(TIP_TOP, tipMax) - HOOK_TOP_UP - ROPE_MIN);
    }
    function setGoal(x, y) {
        goal.x = rt.clamp(x, HOOK_X[0], HOOK_X[1]);
        goal.y = Math.max(Math.min(y, hookCeil(goal.x)), hookFloor(goal.x));     // 底下有東西擋著的時候，地板贏
    }

    /** 吊鉤在 hook：吊臂的頭要在它正上方。算吊臂抬幾度、伸多長。 */
    function solve() {
        const dx = hook.x - pivot.x;
        const wantY = rt.clamp(hook.y + 0.5, Math.max(1.0, hook.y + HOOK_TOP_UP + ROPE_MIN), TIP_TOP);
        let angle = rt.clamp(Math.atan2(wantY - pivot.y, dx) * rt.RAD2DEG, LUFF[0], LUFF[1]);
        let reach = dx / Math.cos(angle * rt.DEG2RAD);
        if (reach > REACH_MAX) { reach = REACH_MAX; angle = rt.clamp(Math.acos(rt.clamp(dx / REACH_MAX, -1, 1)) * rt.RAD2DEG, LUFF[0], LUFF[1]); }
        reach = rt.clamp(reach, REACH0, REACH_MAX);
        const out = (reach - REACH0) * U, half = rig.joints.ext1.max;
        crane.set('luff', angle - rig.info.boomRest);
        crane.set('ext1', Math.min(out, half));
        crane.set('ext2', Math.max(0, out - half));
        crane.apply();
        const tip = toField(crane.point('tip'));
        // 繩子：從吊臂的頭垂到吊鉤（吊鉤的左右跟著吊臂的頭，所以搆不到的地方吊鉤也不會飄出去）
        hook.x = tip.x;
        const top = hook.y + HOOK_TOP_UP;
        rope.setPos(tip.x * U, tip.y * U);
        rope.setSizeDelta(10, Math.max(1, (tip.y - top) * U));
        hookNode.setPos(hook.x * U, hook.y * U);
        if (held) { held.x = hook.x; held.y = hook.y - RING_UP; }
    }

    function grab(c) {
        held = c;
        c.held = true;
        c.vy = 0;
        c.node.toFront();
        hookNode.toFront();
        stats.grabs++;
        sound('tap', 1.3);
    }
    function letGo() {
        if (!held) return;
        const c = held;
        held = null;
        c.held = false;
        lock = c;                                    // 吊鉤離開它之前不會馬上又勾住同一個
        // 離別的箱子夠近就對齊，疊得整整齊齊
        let best = null;
        for (const o of crates) if (o !== c && !o.flying && Math.abs(o.x - c.x) < SNAP && (!best || Math.abs(o.x - c.x) < Math.abs(best.x - c.x))) best = o;
        if (best) c.x = best.x;
        c.vy = -0.01;
        stats.drops++;
    }
    function landed(c) {
        sound('tap', 0.75);
        const column = columnAt(c.x);
        if (column.length > 1) { stats.stacks++; ctx.cheer('happy'); }
        if (column.length >= TOPPLE_AT && !toppling) script2.run(topple(column));
    }
    /** 疊太高：整疊輕輕倒下來，每個箱子滾回一個空位。 */
    function* topple(column) {
        toppling = true;
        stats.topples++;
        yield 0.35;
        sound('bloop', 0.6);
        ctx.cheer('wow');
        const free = SPOTS.filter(s => !crates.some(c => column.indexOf(c) < 0 && Math.abs(c.x - s) < BOX));
        column.sort((a, b) => b.y - a.y).forEach((c, i) => {
            const to = free.length ? free.splice(Math.floor(Math.random() * free.length), 1)[0] : SPOTS[i];
            c.flying = { fromX: c.x, fromY: c.y, toX: to, t: 0, time: 0.55 + i * 0.08, wait: i * 0.07, turn: (to < c.x ? 1 : -1) * 360 };
        });
        yield* waitFor(() => !crates.some(c => c.flying), 3);
        sound('tap', 0.7);
        toppling = false;
    }
    const script2 = runner(ctx.owner);

    function* arrive(x, y) {
        let waited = 0;
        while (waited < 5) {
            setGoal(x, y);
            if (Math.hypot(hook.x - goal.x, hook.y - goal.y) < 0.025) return;
            waited += rt.time.dt;
            yield null;
        }
    }
    function* waitFor(test, seconds) {
        let waited = 0;
        while (!test() && waited < seconds) { waited += rt.time.dt; yield null; }
    }
    /** 自己做一趟：（手上沒有的話）吊起一個箱子，疊到另一個上面，再把吊鉤收回來。 */
    function* cycle() {
        phase = 'auto';
        yield* waitFor(() => !toppling && crates.every(c => c.held || resting(c)), 4);
        if (!held) {
            const lone = crates.filter(c => resting(c) && isTop(c)).sort((a, b) => columnAt(a.x).length - columnAt(b.x).length || a.x - b.x)[0];
            if (!lone) { yield* goBack(); return; }
            lock = null;
            want = lone;
            const ring = ringOf(lone);
            yield* arrive(ring.x, ring.y + 0.35);
            yield* arrive(ring.x, ring.y);
            if (!held) grab(lone);
            want = null;
        }
        const mine = held;
        const base = crates.filter(c => c !== mine && resting(c) && isTop(c)).sort((a, b) => columnAt(b.x).length - columnAt(a.x).length || b.x - a.x)[0];
        const overX = base ? base.x : SPOTS[SPOTS.length - 1];
        yield* arrive(hook.x, Math.min(HOOK_TOP, surface(overX, mine) + RING_UP + 0.45));
        yield* arrive(overX, Math.min(HOOK_TOP, surface(overX, mine) + RING_UP + 0.45));
        yield* arrive(overX, surface(overX, mine) + RING_UP + 0.03);
        letGo();
        yield 0.3;
        yield* goBack();
    }
    function* goBack() {
        phase = 'back';
        yield* arrive(hook.x, Math.min(HOOK_TOP, Math.max(hook.y, REST.y)));
        yield* arrive(REST.x, REST.y);
        if (phase === 'back') phase = 'idle';
    }

    function update(dt) {
        if (phase === 'manual' && finger) {
            setGoal(finger.x, finger.y);
            // 手上有箱子、已經壓到底、手指還繼續往下：鬆開
            if (held && hook.y <= hookFloor(hook.x) + 0.01 && Math.abs(hook.x - goal.x) < 0.05 && finger.y < goal.y - PRESS) { letGo(); setGoal(finger.x, finger.y); }
        }
        const dx = goal.x - hook.x, dy = goal.y - hook.y, far = Math.hypot(dx, dy), step = HOOK_SPEED * dt;
        if (far > 0.0005) {
            const k = far <= step ? 1 : step / far;
            hook.x += dx * k;
            hook.y = Math.max(Math.min(hook.y + dy * k, hookCeil(hook.x)), hookFloor(hook.x));
        }
        solve();
        // 空的吊鉤碰到最上面那個箱子的吊環：勾住（手指帶著的時候才會；自己做的時候只勾它要的那一個，路過的不勾）
        if (!held && !toppling && (phase === 'manual' || want)) {
            if (lock && Math.hypot(hook.x - lock.x, hook.y - (lock.y + RING_UP)) > GRAB_R * 1.7) lock = null;
            for (const c of crates) {
                if (c === lock || !resting(c) || !isTop(c) || (phase !== 'manual' && c !== want)) continue;
                const ring = ringOf(c);
                if (Math.hypot(hook.x - ring.x, hook.y - ring.y) < GRAB_R) { grab(c); break; }
            }
        }
        // 箱子：落下來、倒下來
        for (const c of crates) {
            if (c.flying) {
                const f = c.flying;
                if (f.wait > 0) f.wait -= dt;
                else {
                    f.t = Math.min(1, f.t + dt / f.time);
                    const e = rt.smoothStep(f.t);
                    c.x = rt.lerpUnclamped(f.fromX, f.toX, e);
                    c.y = rt.lerpUnclamped(f.fromY, 0, e) + Math.sin(f.t * Math.PI) * 0.22;
                    c.rot = f.turn * e;
                    if (f.t >= 1) { c.flying = null; c.rot = 0; c.y = 0; c.vy = 0; }
                }
            } else if (!c.held && (c.vy !== 0 || c.y > surface(c.x, c) + 0.0005)) {
                c.vy -= FALL_G * dt;
                c.y += c.vy * dt;
                const floor = surface(c.x, c);
                if (c.y <= floor) { c.y = floor; c.vy = 0; landed(c); }
            }
            const spin = !!c.flying;
            if (c.spinning !== spin) { c.spinning = spin; c.node.setPivot(0.5, spin ? BOX / 2 * U / crateSize[1] : 0); }   // 滾的時候繞箱子的中心轉
            c.node.setPos(c.x * U, (c.y + (c.flying ? BOX / 2 : 0)) * U);
            c.node.setRot(c.rot);
        }
    }

    update(0);

    return {
        id: 'crane', scale: SCALE, card: 'construction_crane',
        ready: Promise.all([crane.ready, hookNode.loading].concat(crates.map(c => c.node.loading))),
        update,
        /** 手指接手：吊鉤往 p 去。 */
        grab(p) { script.cancel(); want = null; phase = 'manual'; finger = { x: p.x, y: p.y }; setGoal(p.x, p.y); },
        move(p) { if (phase === 'manual') finger = { x: p.x, y: p.y }; },
        /** 放開手：吊著的箱子落下來，吊鉤收回去。 */
        drop() {
            if (phase !== 'manual') return;
            finger = null;
            letGo();
            script.run(goBack());
        },
        /** 點一下：自己吊一個箱子疊到另一個上面。 */
        tap() { finger = null; want = null; script.run(cycle()); },
        get auto() { return phase === 'auto'; },
        get phase() { return phase; },
        remove() {
            script.cancel(); script2.cancel();
            for (const c of crates) c.node.remove();
            hookNode.remove(); rope.remove(); crane.remove();
        },
        get state() {
            return {
                phase, hook: [+hook.x.toFixed(3), +hook.y.toFixed(3)], goal: [+goal.x.toFixed(3), +goal.y.toFixed(3)], held: held ? held.id : null, toppling,
                pose: Object.assign({}, crane.pose), crates: crates.map(c => ({ id: c.id, x: +c.x.toFixed(3), y: +c.y.toFixed(3), held: c.held, flying: !!c.flying })),
                tallest: Math.max.apply(null, crates.map(c => columnAt(c.x).length)),
                grabs: stats.grabs, drops: stats.drops, stacks: stats.stacks, topples: stats.topples, lastSound, box: +BOX.toFixed(3), ringUp: +RING_UP.toFixed(3)
            };
        },
        spots() {
            const out = { air: { x: 0.6, y: 1.0 }, rest: { x: REST.x, y: REST.y } };
            crates.forEach((c, i) => { out['ring' + i] = ringOf(c); out['above' + i] = { x: c.x, y: c.y + RING_UP + 0.45 }; });
            return out;
        }
    };
}
