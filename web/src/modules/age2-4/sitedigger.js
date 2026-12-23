// 工地：挖土機那一頁的玩法（2026-12-14）。畫面的殼是 modules/age2-4/screens/site.js，機械怎麼組在 modules/age2-4/sitekit.js。
// 手指按在哪，鏟斗就往哪去（大臂、小臂是算出來的；有速度上限，所以是「跟著」不是「瞬間到」）：
//   空的鏟斗伸進中間的土堆 → 自己捲起來，鏟一斗土；裝著土移到右邊砂石車的車斗上面 → 自己翻過去倒掉。
//   放開手：裝著土的話它自己拿去倒完，再把手臂收回來；空的就直接收回來。點一下（沒有拖）＝自己做完整的一趟：挖、倒、收。
//   砂石車裝滿三斗就開走，土堆補回來，再倒車進來一台空的。沒有順序、沒有對錯、沒有做完，什麼都不存。
// 長度單位是 S（工地畫面的單位；節點裡是設計像素，1 S＝UNIT）。場地的原點在畫面正中間的地面線上，x 往右、y 往上。
// 這裡的數字（速度、位置、幾斗開走）都是起始值，等使用者和小孩看過再調。
import * as rt from '../../core/runtime.js';
import { UNIT, buildMachine, buildProp, runner, toward, angleDiff } from './sitekit.js';

export const SCALE = 0.44;              // 1 S 是場景高的幾倍
const HOME_X = -0.92;                   // 挖土機站在哪（履帶正中間）
const HEAP_X = 0.2;                     // 土堆（中間）
const TRUCK_X = 1.03;                   // 砂石車停在哪（車子正中間）
const HAND_SPEED = 1.7;                 // 鏟斗跟著手指最快每秒走幾 S
const CURL_SPEED = 420;                 // 鏟斗每秒最快轉幾度
const CURL = { empty: -108, full: -182, dump: -38 };   // 鏟斗的齒朝哪（度）：空的朝下、裝著土的捲到開口朝上、倒的時候翻出去
const WRIST_FLOOR = 0.26;               // 手腕最低到哪（鏟斗的齒剛好碰到地）
const WRIST_TOP = 1.5;
const FINGER_UP = 0.12;                 // 手指按的是鏟斗，不是手腕：手腕在手指上面這麼多
const TRUCK_FULL = 3;                   // 幾斗開走
const HEAP_MIN = 0.62, HEAP_STEP = 0.1; // 土堆最小縮到幾倍、挖一斗縮多少
const PARK = [0.5, 0.72];               // 手臂收起來的時候，手腕在肩膀（大臂接車身的地方）右邊多遠、離地多高
const RUMBLE_EVERY = 0.38;

export function createDigger(ctx) {
    const field = ctx.field, U = UNIT;
    // 疊放順序：土堆（在手臂後面）→ 砂石車 → 挖土機 → 飛出來的土塊
    const heap = buildProp(field, 'dirt_heap', 'Heap');
    heap.setPos(HEAP_X * U, 0);
    const truck = buildMachine(field, 'truck', 'Truck');
    const bedDirt = buildProp(truck.slot('load'), 'dirt_load', 'BedDirt');
    const digger = buildMachine(field, 'digger', 'Digger');
    digger.node.setPos(HOME_X * U, 0);
    const scoop = buildProp(digger.slot('load'), 'dirt_load', 'Scoop');
    const info = digger.rig.info, L1 = info.L1 / U, L2 = info.L2 / U;
    const bendRest = info.stickRest - info.boomRest;         // 休息時小臂比大臂多轉幾度
    const wristRest = info.bucketRest - info.stickRest;      // 休息時鏟斗（齒的方向）比小臂多轉幾度
    {   // 鏟斗裡的土：底貼著開口那條線、往開口外面鼓出去（它疊在鏟斗後面，只露出高過開口的那一截）
        const mouth = digger.rest(digger.rig.points.mouth.at), k = 0.86;
        const up = (info.mouthTilt + 270) * rt.DEG2RAD;
        scoop.setPos(mouth[0] - Math.cos(up) * 26, mouth[1] - Math.sin(up) * 26);
        scoop.setRot(info.mouthTilt + 180);
        scoop.setScale(k);
        scoop.setActive(false);
    }
    const truckRig = truck.rig, bedL = (truckRig.points.bedL.at[0] - truckRig.origin[0]) / U, bedR = (truckRig.points.bedR.at[0] - truckRig.origin[0]) / U;
    const rim = (truckRig.origin[1] - truckRig.points.rim.at[1]) / U;
    {   // 車斗裡的土：底在車斗裡面，越裝越高
        const at = truck.rest([truckRig.origin[0] + (bedL + bedR) / 2 * U, truckRig.origin[1] - (rim - 0.13) * U]);
        bedDirt.setPos(at[0], at[1]);
        bedDirt.setActive(false);
    }

    const toField = p => ({ x: HOME_X + p[0] / U, y: p[1] / U });
    const shoulder = toField(digger.point('shoulder'));
    const REST = { x: shoulder.x + PARK[0], y: PARK[1] };   // 手臂收起來的時候手腕在哪（鏟斗懸在土堆左邊的上面，不碰土）

    const hand = { x: REST.x, y: REST.y }, goal = { x: REST.x, y: REST.y };
    let curl = info.bucketRest, curlGoal = CURL.empty;
    let phase = 'idle';          // idle｜manual｜auto（點一下、或放開之後它自己做完）｜back（只是把手臂收回來，隨時可以接手）
    let loaded = false, scooping = false, dumping = false, intoBed = false;
    let heapSize = 1, nod = 0;
    const lorry = { x: TRUCK_X, loads: 0, ready: true, spin: 0 };
    const stats = { digs: 0, dumps: 0, trucks: 0 };
    let clumps = [], rumble = 0, lastSound = null;
    const script = runner(ctx.owner), traffic = runner(ctx.owner);

    const sound = (name, rate, gain) => { lastSound = name; ctx.sfx(name, rate, gain); };

    /** 手腕最低可以到哪：平常是地面；砂石車那一段要高過車斗（靠近車子的時候慢慢升上去，手臂才不會穿過車身）。 */
    function floorAt(x) {
        const edge = lorry.x + bedL - 0.12;
        return rt.lerp(WRIST_FLOOR, rim + 0.3, rt.smoothStep((x - (edge - 0.34)) / 0.34));
    }
    function setGoal(x, y) {
        goal.x = rt.clamp(x, shoulder.x + 0.3, shoulder.x + L1 + L2 - 0.06);
        goal.y = rt.clamp(y, floorAt(goal.x), WRIST_TOP);
    }

    /** 手腕在 hand：算出大臂、小臂各轉幾度（手肘在上面），鏟斗照 curl 擺。 */
    function solve() {
        let dx = hand.x - shoulder.x, dy = hand.y - shoulder.y;
        const d = rt.clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 0.06, L1 + L2 - 0.02);
        const a = Math.atan2(dy, dx) * rt.RAD2DEG;
        const k = Math.acos(rt.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)) * rt.RAD2DEG;
        const boom = info.boomRest + digger.set('boom', a + k - info.boomRest);
        const ex = shoulder.x + L1 * Math.cos(boom * rt.DEG2RAD), ey = shoulder.y + L1 * Math.sin(boom * rt.DEG2RAD);
        const want = Math.atan2(hand.y - ey, hand.x - ex) * rt.RAD2DEG;
        const stick = boom + bendRest + digger.set('stick', angleDiff(want, boom) - bendRest);
        digger.set('bucket', angleDiff(curl, stick) - wristRest);
        digger.set('house', -nod);
        digger.apply();
    }

    const tip = () => toField(digger.point('tip'));
    const mouth = () => toField(digger.point('mouth'));
    const heapTop = () => 0.4 * heapSize;
    const inHeap = p => {
        const half = 0.33 * heapSize, dx = (p.x - HEAP_X) / half;
        return Math.abs(dx) < 1 && p.y < heapTop() * (1 - dx * dx) + 0.02;
    };
    const overBed = p => lorry.ready && p.x > lorry.x + bedL + 0.07 && p.x < lorry.x + bedR - 0.07 && p.y > rim - 0.06 && p.y < rim + 0.75;

    function fling(from, count, spread, up) {
        for (let i = 0; i < count; i++) {
            const node = buildProp(field, 'dirt_clump', 'Clump', [0.5, 0.5]);
            node.setScale(rt.randomRange(0.55, 1));
            clumps.push({ node, x: from.x + rt.randomRange(-0.05, 0.05), y: from.y, vx: rt.randomRange(-spread, spread), vy: rt.randomRange(up * 0.5, up), life: 1.2, floor: 0.02 });
        }
    }

    function scoopUp() {
        if (scooping || loaded) return;
        scooping = true;
        curlGoal = CURL.full;
        nod = 2.4;
        stats.digs++;
        sound('chew', 0.72);
        fling(tip(), 3, 0.5, 1.3);
    }
    function pourOut() {
        if (dumping || !loaded) return;
        dumping = true;
        curlGoal = CURL.dump;
    }

    function showBed() {
        bedDirt.setActive(lorry.loads > 0);
        bedDirt.setScale(1.5 + 0.12 * lorry.loads, 0.55 + 0.3 * lorry.loads);
    }

    /** 砂石車裝滿了：開走、土堆補回來、倒車進來一台空的。 */
    function* swapTruck() {
        lorry.ready = false;
        yield 0.7;
        ctx.engine('vehicle_truck');
        ctx.cheer('wave');
        const out = ctx.edge() / SCALE + 0.7;
        while (lorry.x < out) { lorry.x += Math.min(1.5, 0.3 + (lorry.x - TRUCK_X) * 1.6) * rt.time.dt; yield null; }
        lorry.loads = 0;
        stats.trucks++;
        showBed();
        heapSize = 1;
        sound('bloop', 0.9);
        yield 0.5;
        while (lorry.x > TRUCK_X) { lorry.x = Math.max(TRUCK_X, lorry.x - Math.min(1.2, 0.25 + (lorry.x - TRUCK_X) * 1.8) * rt.time.dt); yield null; }
        sound('tap', 0.7);
        lorry.ready = true;
    }

    function* arrive(x, y, near) {
        let waited = 0;
        while (waited < 4) {
            setGoal(x, y);
            if (Math.hypot(hand.x - goal.x, hand.y - goal.y) < (near || 0.03)) return;
            waited += rt.time.dt;
            yield null;
        }
    }
    function* waitFor(test, seconds) {
        let waited = 0;
        while (!test() && waited < seconds) { waited += rt.time.dt; yield null; }
    }
    /** 自己做完：沒有土就先去挖一斗，再拿去砂石車倒，最後把手臂收回來。 */
    function* cycle() {
        phase = 'auto';
        if (!loaded) {
            yield* arrive(HEAP_X + 0.1, heapTop() + 0.42);
            yield* arrive(HEAP_X + 0.07, WRIST_FLOOR + 0.1 + heapTop() * 0.3);
            scoopUp();
            yield* waitFor(() => loaded, 1.2);
        }
        yield* arrive(HEAP_X + 0.25, rim + 0.5, 0.08);
        yield* waitFor(() => lorry.ready, 8);
        yield* arrive(lorry.x + (bedL + bedR) / 2 + 0.11, rim + 0.4);
        pourOut();
        yield* waitFor(() => !loaded && !dumping, 1.6);
        phase = 'back';
        yield* arrive(REST.x, REST.y);
        if (phase === 'back') phase = 'idle';
    }
    function* goBack() {
        phase = 'back';
        yield* arrive(REST.x, REST.y);
        if (phase === 'back') phase = 'idle';
    }

    function update(dt) {
        // 砂石車倒車回來的時候，停在那裡的手臂要讓開（手指沒動也要：地板是跟著車子變的）
        const low = floorAt(goal.x);
        if (goal.y < low) goal.y = low;
        // 手腕往目標走
        const dx = goal.x - hand.x, dy = goal.y - hand.y, far = Math.hypot(dx, dy), step = HAND_SPEED * dt;
        if (far > 0.0005) {
            const k = far <= step ? 1 : step / far;
            hand.x += dx * k;
            hand.y = Math.max(hand.y + dy * k, floorAt(hand.x));
            if (phase === 'manual' && far > 0.05) {
                rumble -= dt;
                if (rumble <= 0) { rumble = RUMBLE_EVERY; ctx.sfx('tap', 0.5, 0.3); }
            }
        }
        // 鏟斗
        curl = toward(curl, curlGoal, CURL_SPEED * dt);
        nod = toward(nod, 0, 6 * dt);
        if (scooping && curl <= CURL.full + 40) {
            scooping = false;
            loaded = true;
            scoop.setActive(true);
            heapSize = Math.max(HEAP_MIN, heapSize - HEAP_STEP);
        }
        if (dumping && loaded && curl >= CURL.dump - 60) {
            loaded = false;
            scoop.setActive(false);
            stats.dumps++;
            sound('bloop', 0.7);
            const from = mouth();
            // 倒到一半被手指拖走：土落在地上，不算進車裡（這裡比 overBed 寬一點：鏟斗翻過去的時候開口本來就會移一小段）
            intoBed = lorry.ready && from.x > lorry.x + bedL - 0.04 && from.x < lorry.x + bedR + 0.04 && from.y > rim - 0.15;
            for (let i = 0; i < 4; i++) {
                const node = buildProp(field, 'dirt_clump', 'Clump', [0.5, 0.5]);
                clumps.push({ node, x: from.x + rt.randomRange(-0.06, 0.06), y: from.y + rt.randomRange(-0.03, 0.05), vx: rt.randomRange(-0.12, 0.12), vy: rt.randomRange(-0.2, 0.3), life: intoBed ? 0.9 : 1.2, floor: intoBed ? rim - 0.12 : 0.02, into: intoBed });
            }
        }
        if (dumping && !loaded && curl >= CURL.dump) {
            dumping = false;
            curlGoal = CURL.empty;
            if (intoBed) {
                lorry.loads++;
                showBed();
                ctx.cheer('happy');
                if (lorry.loads >= TRUCK_FULL) traffic.run(swapTruck());
            }
        }
        // 碰到土堆、移到車斗上面：自己挖、自己倒（手動和它自己做都走這裡）
        if (!loaded && !scooping && !dumping && curl > CURL.empty - 20 && inHeap(tip())) scoopUp();
        if (loaded && !dumping && overBed(mouth())) pourOut();
        solve();

        // 砂石車、土堆
        const before = truck.node.posX;
        truck.node.setPos(lorry.x * U, 0);
        lorry.spin -= (lorry.x * U - before) / truckRig.info.wheelRadius * rt.RAD2DEG;
        truck.set('wheelR', lorry.spin); truck.set('wheelF', lorry.spin);
        truck.apply();
        const shown = heap.scaleX + (heapSize - heap.scaleX) * Math.min(1, dt * 8);
        heap.setScale(shown);

        // 飛著的土塊
        for (const c of clumps) {
            c.vy -= 4.2 * dt;
            c.x += c.vx * dt; c.y += c.vy * dt;
            c.life -= dt;
            if (c.y < c.floor) { c.y = c.floor; c.life = Math.min(c.life, c.into ? 0 : 0.25); c.vx = 0; c.vy = 0; }
            c.node.setPos(c.x * U, c.y * U);
            c.node.alpha = rt.clamp01(c.life * 5);
            if (c.life <= 0) c.node.remove();
        }
        clumps = clumps.filter(c => c.life > 0);
    }

    showBed();
    solve();

    return {
        id: 'digger', scale: SCALE, card: 'construction_excavator',
        ready: Promise.all([digger.ready, truck.ready, heap.loading]),
        update,
        /** 手指接手：鏟斗往 p 去。 */
        grab(p) { script.cancel(); phase = 'manual'; setGoal(p.x, p.y + FINGER_UP); },
        move(p) { if (phase === 'manual') setGoal(p.x, p.y + FINGER_UP); },
        /** 放開手：裝著土就自己拿去倒完，空的就把手臂收回來。 */
        drop() { if (phase === 'manual') script.run(loaded || scooping ? cycle() : goBack()); },
        /** 點一下：自己做完整的一趟。 */
        tap() { script.run(cycle()); },
        get auto() { return phase === 'auto'; },
        get phase() { return phase; },
        remove() {
            script.cancel(); traffic.cancel();
            for (const c of clumps) c.node.remove();
            clumps = [];
            digger.remove(); truck.remove(); heap.remove();
        },
        // 給 ?debug 和測試看的
        get state() {
            const t = tip(), m = mouth();
            return {
                phase, loaded, scooping, dumping, curl: +curl.toFixed(1), hand: [+hand.x.toFixed(3), +hand.y.toFixed(3)], goal: [+goal.x.toFixed(3), +goal.y.toFixed(3)],
                tip: [+t.x.toFixed(3), +t.y.toFixed(3)], mouth: [+m.x.toFixed(3), +m.y.toFixed(3)], pose: Object.assign({}, digger.pose),
                heap: +heapSize.toFixed(2), truck: { x: +lorry.x.toFixed(3), loads: lorry.loads, ready: lorry.ready }, clumps: clumps.length,
                digs: stats.digs, dumps: stats.dumps, trucks: stats.trucks, lastSound
            };
        },
        /** 幾個好按的地方（場地座標，S）：測試發事件用。 */
        spots() {
            return { heap: { x: HEAP_X + 0.05, y: 0.16 }, bed: { x: lorry.x + (bedL + bedR) / 2 + 0.1, y: rim + 0.28 }, air: { x: HEAP_X + 0.3, y: 1.0 }, rest: { x: REST.x, y: REST.y - FINGER_UP } };
        }
    };
}
