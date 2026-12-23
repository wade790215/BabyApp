// 工地：推土機那一頁的玩法（2026-12-14）。畫面的殼是 modules/age2-4/screens/site.js，機械怎麼組在 modules/age2-4/sitekit.js。
// 手指按在哪，推土機的鏟刀就往哪開（只看左右；有速度上限）：往前開的時候鏟刀貼著地，碰到地上的小土堆就一路推著走，
// 推到右邊的大土山就併進去（土山長大一點）；倒車的時候鏟刀自己抬起來，土留在原地。
//   放開手：前面有推著土的話它自己推到土山，再倒車回原位；沒有就直接倒車回去。點一下（沒有拖）＝自己把地上的土全部推進土山再回來。
//   地上的土都推完了，過一下會再冒出幾堆新的（土山也縮回原本的大小）。沒有順序、沒有對錯、沒有做完，什麼都不存。
// 長度單位是 S（節點裡是設計像素，1 S＝UNIT）。場地的原點在畫面正中間的地面線上，x 往右。
// 這裡的數字都是起始值，等使用者和小孩看過再調。
import * as rt from '../../core/runtime.js';
import { UNIT, buildMachine, buildProp, runner, toward } from './sitekit.js';

export const SCALE = 0.4;               // 1 S 是場景高的幾倍
const HOME_X = -1.08;                   // 推土機停在哪（履帶正中間）
const HILL_X = 1.3;                     // 右邊的大土山（中心）
const HILL_HALF = 0.34;                 // 土山的半寬（原本的大小）
const DRIVE_SPEED = 0.95;               // 每秒最快開幾 S
const PILE_SPOTS = [-0.12, 0.26, 0.62]; // 地上的小土堆原本在哪
const PILE_HALF = 0.13;                 // 一堆小土的半寬
const HILL_GROW = 0.07, HILL_MAX = 5;   // 推進去一堆土山長多少、最多長幾次
const NEW_PILES_AFTER = 1.4;            // 推完之後過幾秒再冒新的
const RUMBLE_EVERY = 0.3;

export function createDozer(ctx) {
    const field = ctx.field, U = UNIT;
    // 疊放順序：土山 → 小土堆 → 推土機（鏟刀在土的前面）→ 飛出來的土塊
    const hill = buildProp(field, 'dirt_heap', 'Hill');
    hill.setPos(HILL_X * U, 0);
    const pileLayer = field;
    let piles = [];
    const dozer = buildMachine(field, 'dozer', 'Dozer');
    const rig = dozer.rig;
    const bladeOut = (rig.points.blade.at[0] - rig.origin[0]) / U;     // 鏟刀的最前面離履帶正中間多遠
    const MAX_X = HILL_X - HILL_HALF - bladeOut + 0.04;                 // 開到這裡鏟刀就頂到土山

    let x = HOME_X, goalX = HOME_X, lift = 0, spin = 0, bob = 0;
    let phase = 'idle';          // idle｜manual｜auto｜back
    let hillAdds = 0, hillSize = 1, wait = 0, rumble = 0, lastSound = null, dir = 0;
    const stats = { pushed: 0, batches: 0 };
    let clumps = [];
    const script = runner(ctx.owner);
    const sound = (name, rate, gain) => { lastSound = name; ctx.sfx(name, rate, gain); };

    function addPile(at, pop) {
        const node = buildProp(pileLayer, 'dirt_load', 'Pile');
        node.setSiblingIndex(hill.siblingIndex + 1);       // 在土山前面、推土機後面
        const pile = { node, x: at, size: 1, shown: pop ? 0 : 1 };
        piles.push(pile);
        return pile;
    }
    function spawn(pop) {
        for (const at of PILE_SPOTS) addPile(at + rt.randomRange(-0.04, 0.04), pop);
        if (pop) sound('bloop', 1.2);
    }
    function fling(at, count) {
        for (let i = 0; i < count; i++) {
            const node = buildProp(field, 'dirt_clump', 'Clump', [0.5, 0.5]);
            node.setScale(rt.randomRange(0.6, 1));
            clumps.push({ node, x: at + rt.randomRange(-0.05, 0.05), y: 0.12, vx: rt.randomRange(-0.25, 0.5), vy: rt.randomRange(0.8, 1.5), life: 1 });
        }
    }

    const blade = () => x + bladeOut;
    const carrying = () => piles.some(p => p.pushed);

    function* driveTo(target) {
        let waited = 0;
        while (waited < 6) {
            goalX = rt.clamp(target, HOME_X, MAX_X);
            if (Math.abs(x - goalX) < 0.005) return;
            waited += rt.time.dt;
            yield null;
        }
    }
    function* pushAll() {
        phase = 'auto';
        yield* driveTo(MAX_X);
        yield 0.15;
        phase = 'back';
        yield* driveTo(HOME_X);
        if (phase === 'back') phase = 'idle';
    }
    function* goBack() {
        phase = 'back';
        yield* driveTo(HOME_X);
        if (phase === 'back') phase = 'idle';
    }

    function update(dt) {
        const before = x;
        x = toward(x, goalX, DRIVE_SPEED * dt);
        const moved = x - before;
        if (Math.abs(moved) > 0.0001) dir = Math.sign(moved);
        spin -= moved * U / rig.info.wheelRadius * rt.RAD2DEG;
        // 往前開鏟刀貼地、倒車抬起來
        lift = toward(lift, dir < 0 && Math.abs(moved) > 0.0001 ? rig.joints.lift.max * 0.8 : 0, 40 * dt);
        if (Math.abs(moved) > 0.0001) {
            bob += dt * 22;
            rumble -= dt;
            if (rumble <= 0 && phase !== 'idle') { rumble = RUMBLE_EVERY; ctx.sfx('tap', 0.45, 0.3); }
        }
        // 鏟刀碰到的土：推著走（由近到遠，一堆頂一堆）。不看鏟刀放下來了沒——剛倒完車馬上往前，鏟刀還在放，
        // 那一小段不推的話車會開過土堆，等鏟刀放好土又一下子跳到前面
        if (moved > 0) {
            let front = blade();
            const order = piles.slice().sort((a, b) => a.x - b.x);
            for (const p of order) {
                const half = PILE_HALF * p.size;
                if (p.x - half * 0.5 < front) {
                    if (!p.pushed) { p.pushed = true; sound('chew', 0.8, 0.7); }
                    p.x = front + half * 0.5;
                    front = p.x + half * 0.9;
                }
            }
        } else if (moved < 0) for (const p of piles) p.pushed = false;
        // 推到土山：併進去
        const edge = HILL_X - HILL_HALF * hillSize;
        for (const p of piles) {
            if (p.x + PILE_HALF * 0.4 >= edge && !p.gone) {
                p.gone = true;
                stats.pushed++;
                hillAdds = Math.min(HILL_MAX, hillAdds + 1);
                hillSize = 1 + HILL_GROW * hillAdds;
                sound('bloop', 0.7);
                fling(edge, 3);
                ctx.cheer('happy');
            }
        }
        for (const p of piles) {
            p.shown = toward(p.shown, p.gone ? 0 : 1, dt * 5);
            p.node.setPos(p.x * U, 0);
            p.node.setScale(Math.max(0.001, p.shown) * p.size);
            if (p.gone && p.shown <= 0) p.node.remove();
        }
        piles = piles.filter(p => !(p.gone && p.shown <= 0));
        // 地上的土都推完了：過一下再冒新的
        if (!piles.length) {
            wait += dt;
            if (wait >= NEW_PILES_AFTER && x < PILE_SPOTS[0] - bladeOut - 0.1) {
                wait = 0;
                stats.batches++;
                hillAdds = 0; hillSize = 1;
                spawn(true);
            }
        } else wait = 0;

        dozer.node.setPos(x * U, Math.abs(moved) > 0.0001 ? Math.sin(bob) * 3 : 0);
        dozer.set('wheel1', spin); dozer.set('wheel2', spin); dozer.set('wheel3', spin);
        dozer.set('lift', lift);
        dozer.apply();
        hill.setScale(hill.scaleX + (hillSize - hill.scaleX) * Math.min(1, dt * 8));

        for (const c of clumps) {
            c.vy -= 4.2 * dt;
            c.x += c.vx * dt; c.y += c.vy * dt;
            c.life -= dt;
            if (c.y < 0.02) { c.y = 0.02; c.vx = 0; c.vy = 0; c.life = Math.min(c.life, 0.25); }
            c.node.setPos(c.x * U, c.y * U);
            c.node.alpha = rt.clamp01(c.life * 5);
            if (c.life <= 0) c.node.remove();
        }
        clumps = clumps.filter(c => c.life > 0);
    }

    spawn(false);
    update(0);

    return {
        id: 'dozer', scale: SCALE, card: 'construction_bulldozer',
        ready: Promise.all([dozer.ready, hill.loading]),
        update,
        /** 手指接手：鏟刀往手指的左右位置開。 */
        grab(p) { script.cancel(); phase = 'manual'; goalX = rt.clamp(p.x - bladeOut, HOME_X, MAX_X); },
        move(p) { if (phase === 'manual') goalX = rt.clamp(p.x - bladeOut, HOME_X, MAX_X); },
        /** 放開手：推著土就自己推到土山再回來，沒有就倒車回去。 */
        drop() { if (phase === 'manual') script.run(carrying() ? pushAll() : goBack()); },
        /** 點一下：自己把地上的土全部推進土山再回來。 */
        tap() { script.run(pushAll()); },
        get auto() { return phase === 'auto'; },
        get phase() { return phase; },
        remove() {
            script.cancel();
            for (const c of clumps) c.node.remove();
            for (const p of piles) p.node.remove();
            clumps = []; piles = [];
            dozer.remove(); hill.remove();
        },
        get state() {
            return {
                phase, x: +x.toFixed(3), goal: +goalX.toFixed(3), blade: +blade().toFixed(3), lift: +lift.toFixed(1), pose: Object.assign({}, dozer.pose),
                piles: piles.map(p => ({ x: +p.x.toFixed(3), pushed: !!p.pushed, gone: !!p.gone })), hill: +hillSize.toFixed(2), hillAdds,
                pushed: stats.pushed, batches: stats.batches, clumps: clumps.length, lastSound, range: [HOME_X, +MAX_X.toFixed(3)]
            };
        },
        spots() {
            return { hill: { x: HILL_X - 0.1, y: 0.2 }, mid: { x: 0.3, y: 0.3 }, home: { x: HOME_X + bladeOut, y: 0.3 }, air: { x: 0.2, y: 1.1 } };
        }
    };
}
