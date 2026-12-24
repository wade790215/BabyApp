// 每一隻有骨架的角色拆成哪幾片、關節在哪（2026-12-24）。畫法全部在 bear.js／friends.js，這裡只決定「怎麼拆、掛在哪個關節」。
// 由 doll-rig.js 畫成零件圖（web/assets/dolls/doll_{角色}.webp）和骨架表（web/src/modules/age2-4/dollrig.js）。
//
// 一隻＝{ parts: { 片名: ctx => 畫 }, tree: 骨架, points }。座標是 bear.js 的設計座標（1024 見方、y 往下）。
// tree 從後面疊到前面；一筆是
//   { joint, at: [x, y] 繞哪一點轉, parts: [片名], kids: [掛在這個關節底下的], mirror: true＝左邊那一片左右翻過來當右邊 }
//   { slot: 'eyes'|'mouth', parts: { 樣子: 片名 } }  一次只顯示一種樣子（眨眼、講話、表情）
//   { parts: [片名], wear: '名字' }                  穿戴：場景說有穿才顯示；face: '名字'＝那張臉才顯示（難過的眉毛）；
//                                                    pose: '名字'＝那個姿勢才顯示、not: '名字'＝那個姿勢就收起來（手背在後面的時候換成身體後面那兩隻手）
// poses：{ 姿勢: { 關節: [轉幾度, 往下移多少] } }；still：不跟著動作動的關節（騎車的時候手握著把手）。
// 動物和鞦韆（四隻腳、翅膀，每一種關節都不一樣）在 animals.js，最後面一起放進 DOLLS。
// 坐在椅子上（…seat）、騎滑步車（bearride）、睡覺（…sleep）的身體不一樣，是另外一隻、另外一張零件圖。
import { BEAR_COLORS, BEAR_JOINTS, drawEar, drawHead, drawEye, drawMouth, drawBrows, drawTorso, drawFold, drawArm, drawLeg,
    drawVest, drawDress, drawBow, drawPackBack, drawPackStraps, drawCap, drawHelmet, drawBikeHelmet, drawBikeFront, drawSole, PAPER_POSES } from './bear.js';
import { CLASSMATE_IDS, friendLayers } from './friends.js';
import { bearInks, bearAcc, friendInkSet, DAD, MOM, C as COLOR, chair, SEAT_UP, DOLL_UNIT } from './props.js';
import { sleeperBed, sleeperHead, sleeperQuilt } from './props-day.js';
import { ANIMALS } from './animals.js';

const plain = c => c;
const NECK = BEAR_JOINTS.neck, HIP = [512, 858], SHOULDER = BEAR_JOINTS.shoulderL, HIP_L = [430, 838];
const EYES = ['dot', 'happy', 'sleep'], MOUTHS = ['idle', 'happy', 'talk1', 'sad'];
/** 能轉的範圍（度）。成對的左右共用。工具會把每個關節轉到底檢查會不會露洞。 */
const LIMITS = { armB: [-40, -20], quilt: [-3, 3], snooze: [-5, 5], eyes: [0, 0], torso: [-8, 8], head: [-12, 12], tail: [-16, 16], trunk: [-14, 14], arm: [-34, 110], leg: [-4, 12], ear: [-14, 14] };

/** 只畫左邊那一半（耳朵、企鵝的腳掌是左右一起畫的，拆片只要左邊那一隻）。 */
const leftOnly = draw => ctx => { ctx.save(); ctx.beginPath(); ctx.rect(-400, -400, 912, 1800); ctx.clip(); draw(ctx); ctx.restore(); };
const pair = (joint, at, parts, extra = {}) => [{ joint: joint + 'L', at, parts, ...extra }, { joint: joint + 'R', at, parts, mirror: true, ...extra }];

/** 小熊一家。fur／dark 毛色、body 身體上的衣服、hat 固定在頭上的東西、extras 有沒有書包和小帽。 */
function bearDoll({ fur = BEAR_COLORS.fur, dark = BEAR_COLORS.deep, acc = {}, body = null, hat = null, extras = false, seat = null, ride = false }) {
    const C = bearInks(plain, fur, dark), A = bearAcc(plain, acc);
    const parts = {
        leg: g => drawLeg(g, C, 'l'), body: g => { drawTorso(g, C); if (body) body(g, A); }, arm: g => drawArm(g, C, 'l'),
        fold: g => drawFold(g, C), ear: g => drawEar(g, C, 'l'), head: g => { drawHead(g, C); if (hat) hat(g, A); }
    };
    for (const k of EYES) parts['eyes_' + k] = g => { drawEye(g, C, 'l', k); drawEye(g, C, 'r', k); };
    for (const k of MOUTHS) parts['mouth_' + k] = g => drawMouth(g, C, k);
    if (extras) {
        parts.brows = g => drawBrows(g, C);
        parts.pack = g => drawPackBack(g, A); parts.straps = g => drawPackStraps(g, A); parts.cap = g => drawCap(g, A);
    }
    if (extras) {
        parts.helmet = g => drawHelmet(g, A); parts.shell = g => drawBikeHelmet(g, A);
        parts.armBack = g => drawArm(g, C, 'l', 0, 'none');
    }
    const on = (name, more) => (extras ? [{ parts: [name], ...more }] : []);
    const hats = [...on('cap', { wear: 'cap' }), ...on('helmet', { wear: 'helmet' }), ...on('shell', { wear: 'shell' })];
    if (seat) {
        for (const name of ['pack', 'straps', 'helmet', 'shell', 'armBack', 'brows', 'leg']) delete parts[name];
        return seated(parts, C, null, seat, [{ joint: 'head', at: NECK, parts: ['fold'], kids: [...pair('ear', BEAR_JOINTS.earL, ['ear']), { parts: ['head'] }, ...faceKids(MOUTHS), { parts: ['cap'], wear: 'cap' }] }]);
    }
    if (ride) {
        for (const name of ['pack', 'straps', 'helmet', 'cap', 'armBack', 'brows']) delete parts[name];
        parts.bike = g => drawBikeFront(g, A);
        parts.arm = g => drawArm(g, C, 'l', PAPER_POSES.ride.arm[0]);
        return { ...finish(parts, [...pair('leg', HIP_L, ['leg']), { joint: 'torso', at: HIP, parts: [], kids: [{ parts: ['body'] }, { parts: ['bike'] }, ...pair('arm', SHOULDER, ['arm']),
            { joint: 'head', at: NECK, parts: ['fold'], kids: [...pair('ear', BEAR_JOINTS.earL, ['ear']), { parts: ['head'] }, ...faceKids(MOUTHS), { parts: ['shell'], wear: 'shell' }] }] }]),
            still: ['armL', 'armR'], smile: true };
    }
    const doll = finish(parts, [
        ...(extras ? pair('armB', SHOULDER, ['armBack'], { pose: 'behind' }) : []),
        ...pair('leg', HIP_L, ['leg']),
        { joint: 'torso', at: HIP, parts: [], kids: [
            ...on('pack', { wear: 'pack' }), { parts: ['body'] }, ...pair('arm', SHOULDER, ['arm'], extras ? { not: 'behind' } : {}), ...on('straps', { wear: 'pack' }),
            { joint: 'head', at: NECK, parts: ['fold'], kids: [...pair('ear', BEAR_JOINTS.earL, ['ear']), { parts: ['head'] }, ...faceKids(MOUTHS), ...on('brows', { face: 'sad' }), ...hats] }
        ] }
    ]);
    if (extras) doll.poses = { behind: { armBL: [PAPER_POSES.behind.arm[0], 0], armBR: [PAPER_POSES.behind.arm[1], 0], eyes: [0, PAPER_POSES.behind.look[1]] } };
    return doll;
}

const slotOf = (name, kinds) => ({ slot: name, ...(name === 'eyes' ? { joint: 'eyes', at: [512, 382] } : {}), parts: Object.fromEntries(kinds.map(k => [k, name + '_' + k])) });
const faceKids = mouths => [slotOf('eyes', EYES), ...(mouths ? [slotOf('mouth', mouths)] : [])];

/** 朋友（老師、同學、狼）：哪幾層、關節在哪由 friendLayers 照原本的畫法分出來。 */
function friendDoll(kind, seat = null) {
    const L = friendLayers(kind), { colors: C, acc: A } = friendInkSet(kind, plain);
    const parts = {
        leg: g => { drawLeg(g, C, 'l'); if (L.leg) leftOnly(h => L.leg(h, C, A, false))(g); },
        body: g => { drawTorso(g, C); if (L.body) L.body(g, C, A, false); }, arm: g => drawArm(g, C, 'l'),
        fold: g => { drawFold(g, C); if (L.crown) L.crown(g, C, A); }, head: g => L.head(g, C, A)
    };
    if (L.tail) parts.tail = g => L.tail.draw(g, C, A, false);
    if (L.ear) parts.ear = leftOnly(g => L.ear.draw(g, C, A, 0));
    for (const k of EYES) parts['eyes_' + k] = g => L.eyes(g, C, A, k);
    const mouths = L.mouth ? MOUTHS.filter(k => k !== 'sad') : null;
    for (const k of mouths || []) parts['mouth_' + k] = g => L.mouth(g, C, A, k);
    if (L.top) parts.top = g => L.top(g, C, A);
    if (L.trunk) parts.trunk = g => L.trunk.draw(g, C, A);
    const ears = L.ear ? pair('ear', L.ear.at, ['ear']) : [];
    if (seat) {
        delete parts.leg;
        return seated(parts, C, { body: g => L.body && L.body(g, C, A, true), soles: L.soles ? g => L.soles(g, C, A) : null }, seat, [{ joint: 'head', at: NECK, parts: ['fold'], kids: [
            ...(L.ear && !L.ear.over ? ears : []), { parts: ['head'] }, ...faceKids(mouths), ...(L.top ? [{ parts: ['top'] }] : []), ...(L.ear && L.ear.over ? ears : [])] }],
            L.tail ? [{ joint: 'tail', at: L.tail.at, parts: ['tail'] }] : []);
    }
    return finish(parts, [
        ...(L.tail ? [{ joint: 'tail', at: L.tail.at, parts: ['tail'] }] : []),
        ...pair('leg', HIP_L, ['leg']),
        { joint: 'torso', at: HIP, parts: [], kids: [
            { parts: ['body'] }, ...pair('arm', SHOULDER, ['arm']),
            { joint: 'head', at: NECK, parts: ['fold'], kids: [
                ...(L.ear && !L.ear.over ? ears : []), { parts: ['head'] }, ...faceKids(mouths), ...(L.top ? [{ parts: ['top'] }] : []),
                ...(L.ear && L.ear.over ? ears : []), ...(L.trunk ? [{ joint: 'trunk', at: L.trunk.at, parts: ['trunk'] }] : [])
            ] }
        ] }
    ]);
}

/** 在「世界單位、y 往上、底在 0」的座標裡畫（椅子、床是這樣畫的），換到設計座標。 */
const inWorld = draw => g => { g.save(); g.translate(DOLL_UNIT.base[0], DOLL_UNIT.base[1]); g.scale(1 / DOLL_UNIT.k, -1 / DOLL_UNIT.k); draw(g, plain); g.restore(); };

/** 坐在小椅子上：椅子不動，坐著的身體（腳掌朝前）會左右晃，手、頭、耳朵照常。整隻的高度跟 props.js 坐著的那張卡一樣。 */
function seated(parts, C, own, col, head, behind = []) {
    const lift = 46 - (SEAT_UP + 0.16) / DOLL_UNIT.k;                          // bear.js 坐下往下 46，再墊到椅面上
    const raise = PAPER_POSES.seat.arm[0];
    Object.assign(parts, {
        chair: inWorld((g, ink) => chair(g, ink, col)), arm: g => drawArm(g, C, 'l', raise),
        body: g => { drawTorso(g, C, true); if (own) own.body(g); drawSole(g, C, 'l'); drawSole(g, C, 'r'); if (own && own.soles) own.soles(g); }
    });
    return finish(parts, [{ parts: ['chair'] }, { shift: [0, lift], parts: [], kids: [...behind, { joint: 'torso', at: [512, 890], parts: ['body'], kids: [...pair('arm', SHOULDER, ['arm']), ...head] }] }]);
}

/** 睡在小床上：床不動，被子一起一伏，頭輕輕動。 */
function sleeping(who) {
    const at = (x, y) => [DOLL_UNIT.base[0] + x / DOLL_UNIT.k, DOLL_UNIT.base[1] - y / DOLL_UNIT.k];
    const parts = { bed: inWorld((g, ink) => sleeperBed(g, ink, who)), snooze: inWorld((g, ink) => sleeperHead(g, ink, who)), quilt: inWorld((g, ink) => sleeperQuilt(g, ink, who)) };
    return { ...finish(parts, [{ parts: ['bed'] }, { joint: 'snooze', at: at(-1.3, 0.9), parts: ['snooze'] }, { joint: 'quilt', at: at(0.65, 0.4), parts: ['quilt'] }]), points: {} };
}

function finish(parts, tree) {
    const limits = {};
    const walk = list => { for (const n of list) { if (n.joint) limits[n.joint] = LIMITS[n.joint.replace(/[LR]$/, '')]; if (n.kids) walk(n.kids); } };
    walk(tree);
    return { parts, tree, limits, points: { mouth: ['head', ...BEAR_JOINTS.mouth], crown: ['head', ...BEAR_JOINTS.crown] } };
}

export const DOLLS = {
    bear: () => bearDoll({ extras: true }),
    dad: () => bearDoll({ fur: DAD.fur, dark: DAD.dark, acc: { vest: DAD.vest }, body: drawVest }),
    mom: () => bearDoll({ fur: MOM.fur, dark: MOM.dark, acc: { dress: MOM.dress, bow: MOM.bow }, body: drawDress, hat: drawBow }),
    ...Object.fromEntries(['elephant', 'wolf', ...CLASSMATE_IDS].map(id => [id, () => friendDoll(id)])),
    // 坐著的（吃點心那一站）、騎車的（玩滑步車）、睡覺的（午睡）：哪些人會坐、會睡照 shots.js 那兩站的名單
    bearseat: () => bearDoll({ extras: true, seat: '#8fc7c2' }),
    ...Object.fromEntries(['cat', 'frog', 'raccoon', 'penguin', 'lion'].map(id => [id + 'seat', () => friendDoll(id, COLOR.pink)])),
    bearride: () => bearDoll({ extras: true, ride: true }),
    ...Object.fromEntries(['bear', 'rabbit', 'koala', 'pig', 'cow', 'dog'].map(id => [id + 'sleep', () => sleeping(id)])),
    ...ANIMALS
};
