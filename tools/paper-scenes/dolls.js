// 每一隻有骨架的角色拆成哪幾片、關節在哪（2026-12-24）。畫法全部在 bear.js／friends.js，這裡只決定「怎麼拆、掛在哪個關節」。
// 由 doll-rig.js 畫成零件圖（web/assets/dolls/doll_{角色}.webp）和骨架表（web/src/modules/age2-4/dollrig.js）。
//
// 一隻＝{ parts: { 片名: ctx => 畫 }, tree: 骨架, points }。座標是 bear.js 的設計座標（1024 見方、y 往下）。
// tree 從後面疊到前面；一筆是
//   { joint, at: [x, y] 繞哪一點轉, parts: [片名], kids: [掛在這個關節底下的], mirror: true＝左邊那一片左右翻過來當右邊 }
//   { slot: 'eyes'|'mouth', parts: { 樣子: 片名 } }  一次只顯示一種樣子（眨眼、講話、表情）
//   { parts: [片名], wear: '名字' }                  穿戴：場景說有穿才顯示；face: '名字'＝那張臉才顯示（難過的眉毛）
import { BEAR_COLORS, BEAR_JOINTS, drawEar, drawHead, drawEye, drawMouth, drawBrows, drawTorso, drawFold, drawArm, drawLeg,
    drawVest, drawDress, drawBow, drawPackBack, drawPackStraps, drawCap } from './bear.js';
import { CLASSMATE_IDS, friendLayers } from './friends.js';
import { bearInks, bearAcc, friendInkSet, DAD, MOM } from './props.js';

const plain = c => c;
const NECK = BEAR_JOINTS.neck, HIP = [512, 858], SHOULDER = BEAR_JOINTS.shoulderL, HIP_L = [430, 838];
const EYES = ['dot', 'happy', 'sleep'], MOUTHS = ['idle', 'happy', 'talk1', 'sad'];
/** 能轉的範圍（度）。成對的左右共用。工具會把每個關節轉到底檢查會不會露洞。 */
const LIMITS = { torso: [-8, 8], head: [-12, 12], tail: [-16, 16], trunk: [-14, 14], arm: [-34, 110], leg: [-4, 12], ear: [-14, 14] };

/** 只畫左邊那一半（耳朵、企鵝的腳掌是左右一起畫的，拆片只要左邊那一隻）。 */
const leftOnly = draw => ctx => { ctx.save(); ctx.beginPath(); ctx.rect(-400, -400, 912, 1800); ctx.clip(); draw(ctx); ctx.restore(); };
const pair = (joint, at, parts, extra = {}) => [{ joint: joint + 'L', at, parts, ...extra }, { joint: joint + 'R', at, parts, mirror: true, ...extra }];

/** 小熊一家。fur／dark 毛色、body 身體上的衣服、hat 固定在頭上的東西、extras 有沒有書包和小帽。 */
function bearDoll({ fur = BEAR_COLORS.fur, dark = BEAR_COLORS.deep, acc = {}, body = null, hat = null, extras = false }) {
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
    const on = (name, more) => (extras ? [{ parts: [name], ...more }] : []);
    return finish(parts, [
        ...pair('leg', HIP_L, ['leg']),
        { joint: 'torso', at: HIP, parts: [], kids: [
            ...on('pack', { wear: 'pack' }), { parts: ['body'] }, ...pair('arm', SHOULDER, ['arm']), ...on('straps', { wear: 'pack' }),
            { joint: 'head', at: NECK, parts: ['fold'], kids: [...pair('ear', BEAR_JOINTS.earL, ['ear']), { parts: ['head'] }, ...faceKids(MOUTHS), ...on('brows', { face: 'sad' }), ...on('cap', { wear: 'cap' })] }
        ] }
    ]);
}

const slotOf = (name, kinds) => ({ slot: name, parts: Object.fromEntries(kinds.map(k => [k, name + '_' + k])) });
const faceKids = mouths => [slotOf('eyes', EYES), ...(mouths ? [slotOf('mouth', mouths)] : [])];

/** 朋友（老師、同學、狼）：哪幾層、關節在哪由 friendLayers 照原本的畫法分出來。 */
function friendDoll(kind) {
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
    ...Object.fromEntries(['elephant', ...CLASSMATE_IDS].map(id => [id, () => friendDoll(id)]))
};
