// 動物和會擺的東西怎麼拆成一片一片、關節在哪、怎麼動（骨架第三批，2026-12-24）。畫法在 props*.js（每一塊用 J(名字, …) 標它是哪一片），
// 這裡只決定「哪幾片掛在哪個關節、做什麼動作的時候怎麼轉」；由 doll-rig.js 跟 dolls.js 的人物一起畫成零件圖、寫進骨架表。
//
// 跟人物不一樣的地方：人物的動作寫在 core/dollmoves.js（大家共用一套手腳），動物每一種的關節都不一樣，所以動作跟著資料走：
//   osc: { idle: 沒事的時候, act: 點了之後（沒寫的動作都用這一份）, hop／fly／eat／wiggle…: 那個動作專用的, walk: 走路, leap: 一跳一跳地過去 }
//   每一筆 { j 關節, a 軸, at 偏多少, by 來回多少, hz 每秒幾次, ph 從哪裡開始（0～1）, up: true＝只往一邊（蹲下、跳起來）, sharp: 數字越大＝偶爾才動一下 }。
//   軸：r 度（順時針為正：頭朝右的動物，頭 + 是低頭、尾巴 + 是翹起來）、x y 設計單位（一個世界單位＝U；y 往下）、sx sy 縮放。walk／leap 的 hz 是每一步幾次。
// 其他：stay: true（掛在樹最外層的那一筆）＝整隻跳起來、飛起來、走開的時候這幾片留在原地（水面、荷葉、腳下的地）；
//   rooted: true＝有一部分固定在地上，所以整張圖不要跟著歪（有 stay 的自動算）；linger＝動作做完再多擺幾秒慢慢停下來；
//   poses 的一筆是 [轉幾度, 往下, 往右]。zoom＝畫的時候縮成幾倍（太大放不進一張零件圖的）；fine＝零件圖畫細幾倍。
// 角度、速度都是起始值，等使用者和小孩看過再調。
import { DOLL_UNIT, onlyPart, drawSwing, SWING_S, drawFlowers, flowerStems } from './props.js';
import { drawDucks, drawTurtle, drawFrog, drawFish, drawDog, drawBird, drawBirds, drawKite, kiteTail, KITE_TAIL, KITE_S } from './props-park.js';
import { drawButterfly, BUTTERFLY_Y } from './props-street.js';
import { drawBunny, drawSheep, drawChicken } from './props-day.js';
import { drawPlush, drawCuckoo, CUCKOO_IN } from './props-home.js';
import { drawBalloons, BALLOONS_S } from './props-town.js';
import { drawToyDino, drawBones, drawEgg, BONES_S } from './props-museum.js';

const plain = c => c, U = 1 / DOLL_UNIT.k;                       // U：一個世界單位是幾個設計單位（大約 262）
const at = (x, y) => [DOLL_UNIT.base[0] + x * U, DOLL_UNIT.base[1] - y * U];
const o = (j, a, by, hz, more) => ({ j, a, by, hz, ...more });
const lean = (j, a, value) => ({ j, a, at: value });             // 整個動作期間都偏著

/** 眼睛那一格：平常圓點、眨眼的時候閉起來。part 是畫法裡眼睛那一片的名字。 */
const eyes = (part = 'eye') => ({ slot: 'eyes', parts: { dot: part, sleep: part + 'Shut' } });

/**
 * draw(g, ink)：畫法（整隻）；single：拆片的時候改畫這一份（兩隻小鳥只拆一隻，另一隻翻過來）；
 * eyes：哪幾片是眼睛（要另外畫一份閉起來的）；skip：畫法裡有、骨架用別的片代替的。
 */
function animal({ draw, single = draw, tree, limits, osc, eyes: lids = [], skip = [], zoom = 1, looks, wholeOf, ...rest }) {
    const inWorld = fn => g => { g.save(); g.translate(DOLL_UNIT.base[0], DOLL_UNIT.base[1]); g.scale(U * zoom, -U * zoom); fn(g); g.restore(); };
    const parts = {};
    const use = list => { for (const n of list) { for (const name of Array.isArray(n.parts) ? n.parts : Object.values(n.parts || {})) parts[name] = null; if (n.kids) use(n.kids); } };
    use(tree);
    for (const name of Object.keys(parts)) {
        const shut = name.endsWith('Shut') ? name.slice(0, -4) : null, from = [draw, single];
        parts[name] = inWorld(g => {
            let met = onlyPart(shut || name, () => from[1](g, plain), !!shut);
            if (!met.includes(shut || name)) met = onlyPart(shut || name, () => from[0](g, plain), !!shut);     // single 裡沒有的（腳下那塊地）從整隻拿
            if (!met.includes(shut || name)) throw new Error('畫法裡沒有「' + (shut || name) + '」這一片');
        });
    }
    return {
        parts, tree, limits, osc, points: {}, ...rest, looks,
        whole: look => inWorld(g => (wholeOf ? wholeOf(g, look) : draw(g, plain))),
        /** 沒有標到名字的筆畫（要是空的）、標了但骨架沒用到的片（回名字）。 */
        stray: inWorld(g => onlyPart('（沒有這一片）', () => draw(g, plain))),
        unused: g => { const names = onlyPart('（沒有這一片）', () => draw(g, plain)); return names.filter(n => !(n in parts) && !skip.includes(n) && !lids.includes(n)); }
    };
}

export const ANIMALS = {
    /** 小狗：尾巴搖、耳朵垂著晃、四隻腳對角輪流。 */
    dogpet: () => animal({
        draw: drawDog,
        tree: [
            { joint: 'tail', at: at(-1.06, 1.18), parts: ['tail'] },
            { joint: 'hindFar', at: at(-0.77, 0.72), parts: ['hindFar'] }, { joint: 'foreFar', at: at(0.46, 0.72), parts: ['foreFar'] },
            { joint: 'torso', at: at(-0.2, 0.5), parts: ['body'] },
            { joint: 'hindNear', at: at(-0.42, 0.72), parts: ['hindNear'] }, { joint: 'foreNear', at: at(0.8, 0.72), parts: ['foreNear'] },
            { parts: ['collar'] },
            { joint: 'head', at: at(0.62, 1.5), parts: ['head'], kids: [{ joint: 'ear', at: at(0.42, 2.24), parts: ['ear'] }, { parts: ['face'] }, eyes()] }
        ],
        limits: { tail: [-34, 34], hindFar: [-30, 30], foreFar: [-30, 30], hindNear: [-30, 30], foreNear: [-30, 30], torso: [-4, 4], head: [-14, 16], ear: [-20, 26] },
        osc: {
            idle: [o('tail', 'r', 9, 1.1), o('torso', 'sy', 0.014, 0.4), o('head', 'r', 2, 0.16)],
            act: [o('tail', 'r', 26, 4), o('head', 'r', 5, 1.6), o('ear', 'r', 9, 3.2)],
            hop: [o('tail', 'r', 26, 4), lean('head', 'r', -6), lean('ear', 'r', 14), ...['hindFar', 'hindNear'].map(j => lean(j, 'r', 20)), ...['foreFar', 'foreNear'].map(j => lean(j, 'r', -20))],
            walk: [o('hindFar', 'r', 24, 0.5), o('foreNear', 'r', 24, 0.5), o('hindNear', 'r', 24, 0.5, { ph: 0.5 }), o('foreFar', 'r', 24, 0.5, { ph: 0.5 }), o('tail', 'r', 18, 1), o('head', 'r', 4, 1), o('ear', 'r', 10, 1, { ph: 0.3 })]
        }
    }),

    /** 兩隻小鳥：腳下那塊地留在原地；飛的時候拍翅膀；沒事偶爾各自跳一下。 */
    birdpair: () => {
        const one = (n, mirror) => ({ joint: 'bird' + n, at: at(-0.9, 0.12), mirror, parts: [], kids: [
            { joint: 'tail' + n, at: at(-1.32, 0.95), parts: ['tail'] }, { parts: ['body'] },
            { joint: 'head' + n, at: at(-0.66, 1.26), parts: ['head'], kids: [eyes()] },
            { joint: 'wing' + n, at: at(-0.84, 1.16), parts: ['wing'] }
        ] });
        const both = make => ['A', 'B'].flatMap((n, i) => make(n, i * 0.37));
        return animal({
            draw: drawBirds, single: drawBird,
            tree: [{ stay: true, parts: ['ground'] }, one('A', false), one('B', true)],
            limits: Object.fromEntries(both(n => [['bird' + n, [-8, 8]], ['tail' + n, [-20, 24]], ['head' + n, [-20, 24]], ['wing' + n, [-40, 95]]])),
            osc: {
                idle: both((n, ph) => [o('bird' + n, 'y', -30, 0.16, { ph, up: true, sharp: 30 }), o('head' + n, 'r', 9, 0.13, { ph, sharp: 3 }), o('tail' + n, 'r', 5, 0.5, { ph })]),
                act: both((n, ph) => [o('bird' + n, 'y', -40, 1.7, { ph: ph * 0.3, up: true }), o('wing' + n, 'r', 30, 5, { ph, up: true }), o('tail' + n, 'r', 10, 3, { ph })]),
                fly: both((n, ph) => [lean('wing' + n, 'sx', 0.7), lean('wing' + n, 'sy', 0.5), { j: 'wing' + n, a: 'r', at: 34, by: 46, hz: 5, ph }, lean('bird' + n, 'r', -5), o('bird' + n, 'y', 12, 5, { ph: ph + 0.25 }), lean('tail' + n, 'r', -8)])
            }
        });
    },

    /** 鴨媽媽和小鴨：水面不動，兩隻錯開一上一下。 */
    ducks: () => animal({
        draw: drawDucks,
        tree: [
            { stay: true, parts: ['water'] },
            { joint: 'duck', at: at(-0.4, 0.3), parts: [], kids: [
                { joint: 'tail', at: at(-1.3, 1.08), parts: ['tail'] }, { parts: ['body'] }, { joint: 'wing', at: at(-0.2, 1.08), parts: ['wing'] },
                { joint: 'head', at: at(0.06, 1.42), parts: ['head'], kids: [eyes()] }] },
            { joint: 'baby', at: at(1.5, 0.35), parts: ['babyBody'], kids: [{ joint: 'babyHead', at: at(1.72, 0.9), parts: ['babyHead'], kids: [eyes('babyEye')] }] },
            { stay: true, parts: ['ripples'] }
        ],
        limits: { duck: [-6, 6], baby: [-8, 8], tail: [-16, 26], wing: [-10, 30], head: [-14, 14], babyHead: [-16, 16] },
        osc: {
            idle: [o('duck', 'y', 7, 0.42), o('duck', 'r', 1.5, 0.42, { ph: 0.25 }), o('baby', 'y', 8, 0.55, { ph: 0.4 }), o('baby', 'r', 2.5, 0.55, { ph: 0.6 }), o('tail', 'r', 14, 1.6, { up: true, sharp: 12 }), o('head', 'r', 2.5, 0.15), o('babyHead', 'r', 4, 0.2, { ph: 0.3 })],
            act: [{ j: 'tail', a: 'r', at: 4, by: 18, hz: 5 }, o('wing', 'r', 24, 4, { up: true }), o('head', 'r', 9, 2.4), o('baby', 'y', -34, 1.6, { up: true, ph: 0.15 }), o('babyHead', 'r', 10, 2.4, { ph: 0.4 })]
        }
    }),

    /** 烏龜：頭和腳滑進殼裡（pose: 'hide'）。 */
    turtle: () => animal({
        draw: drawTurtle, wholeOf: (g, look) => drawTurtle(g, plain, look.pose === 'hide'), looks: [{}, { pose: 'hide' }], poseTime: 0.14,
        tree: [
            { parts: ['stone'] }, { joint: 'feet', at: at(0, 0.9), parts: ['feet'] }, { joint: 'tail', at: at(-1.05, 1.15), parts: ['tail'] },
            { joint: 'head', at: at(0.86, 1.4), parts: ['head'], kids: [eyes()] }, { parts: ['shell'] }
        ],
        poses: { hide: { head: [0, 0, -1.02 * U], feet: [0, -0.34 * U, 0], tail: [0, -0.1 * U, 0.55 * U] } },
        limits: { feet: [-2, 2], tail: [-16, 16], head: [-10, 10] },
        osc: { idle: [o('head', 'r', 4, 0.17), o('head', 'x', 6, 0.23), o('tail', 'r', 8, 0.4)], act: [o('head', 'r', 6, 1.6), o('tail', 'r', 14, 2.4)] }
    }),

    /** 池塘的青蛙：荷葉留在原地，跳的時候身體拉長、腳往下伸。 */
    pondfrog: () => animal({
        draw: drawFrog,
        tree: [{ stay: true, parts: ['pad'] }, { joint: 'frog', at: at(0, 0.42), parts: [], kids: [{ joint: 'feet', at: at(0, 0.56), parts: ['feet'] }, { parts: ['body'] }, eyes()] }],
        limits: { frog: [-8, 8], feet: [-4, 4] },
        osc: {
            idle: [o('frog', 'sy', 0.022, 0.45), o('frog', 'sx', -0.012, 0.45)],
            act: [o('frog', 'sy', -0.12, 1.8, { up: true }), o('frog', 'sx', 0.06, 1.8, { up: true })],
            leap: [o('frog', 'sy', 0.12, 1, { up: true }), o('frog', 'sx', -0.07, 1, { up: true }), o('feet', 'sy', 1.0, 1, { up: true }), o('feet', 'sx', -0.15, 1, { up: true })]
        }
    }),

    /** 魚：水面和水花不動，身體左右擺。 */
    fish: () => animal({
        draw: drawFish,
        tree: [{ stay: true, parts: ['water'] }, { joint: 'fish', at: at(0, 0.45), parts: [], kids: [{ parts: ['body'] }, eyes()] }, { stay: true, parts: ['foam'] }],
        limits: { fish: [-16, 16] },
        osc: { idle: [o('fish', 'r', 4, 0.3), o('fish', 'y', 6, 0.42)], act: [o('fish', 'r', 13, 2.2), o('fish', 'y', -34, 1.1, { up: true })] }
    }),

    /** 蝴蝶：左右翅膀各自開合（壓扁那一片），身體不壓扁。 */
    butterfly: () => {
        const wings = list => ['wingL', 'wingR'].flatMap(j => list.map(e => ({ ...e, j })));
        return animal({
            draw: (g, ink) => drawButterfly(g, ink, BUTTERFLY_Y), skip: ['wingR'],
            tree: [{ joint: 'whole', at: at(0, BUTTERFLY_Y), parts: [], kids: [{ joint: 'wingL', at: at(0, BUTTERFLY_Y), parts: ['wingL'] }, { joint: 'wingR', at: at(0, BUTTERFLY_Y), parts: ['wingL'], mirror: true }, { parts: ['body'] }] }],
            limits: { whole: [-12, 12], wingL: [-10, 10], wingR: [-10, 10] },
            osc: {
                idle: [...wings([{ a: 'sx', at: -0.2, by: 0.2, hz: 1.5 }]), o('whole', 'y', 26, 0.27), o('whole', 'x', 40, 0.14), o('whole', 'r', 3, 0.14, { ph: 0.25 })],
                act: [...wings([{ a: 'sx', at: -0.34, by: 0.34, hz: 4.5 }, { a: 'r', by: 5, hz: 4.5 }]), o('whole', 'r', 5, 1.2)]
            }
        });
    },

    /** 學校養的兔子：耳朵抖、吃東西低頭。 */
    bunnypet: () => animal({
        draw: drawBunny,
        tree: [
            { joint: 'tail', at: at(-0.95, 0.95), parts: ['tail'] }, { joint: 'torso', at: at(-0.2, 0.2), parts: ['body'] },
            { joint: 'head', at: at(0.5, 1.2), parts: [], kids: [{ joint: 'earL', at: at(0.71, 2.02), parts: ['earBack'] }, { joint: 'earR', at: at(1.04, 2.02), parts: ['earFront'] }, { parts: ['head'] }, eyes()] }
        ],
        limits: { tail: [-20, 20], torso: [-4, 4], head: [-12, 22], earL: [-24, 16], earR: [-24, 16] },
        osc: {
            idle: [o('torso', 'sy', 0.016, 0.5), o('head', 'r', 2, 0.19), o('earL', 'r', 2, 0.3), o('earR', 'r', 2, 0.3, { ph: 0.2 })],
            act: [o('earL', 'r', 12, 3), o('earR', 'r', 12, 3, { ph: 0.15 }), o('head', 'r', 4, 1.6), o('tail', 'r', 12, 5)],
            hop: [lean('earL', 'r', -18), lean('earR', 'r', -18), lean('head', 'r', -6)],
            eat: [{ j: 'head', a: 'r', at: 14, by: 5, hz: 3.4 }, o('earL', 'r', 6, 3.4), o('earR', 'r', 6, 3.4, { ph: 0.2 })]
        }
    }),

    sheep: () => animal({
        draw: drawSheep,
        tree: [{ joint: 'torso', at: at(0, 0.6), parts: ['body'] }, { joint: 'head', at: at(0.95, 1.75), parts: [], kids: [{ joint: 'ear', at: at(1.15, 2.2), parts: ['ear'] }, { parts: ['head'] }, eyes()] }],
        limits: { torso: [-3, 3], head: [-10, 22], ear: [-26, 26] },
        osc: {
            idle: [o('torso', 'sy', 0.014, 0.36), o('head', 'r', 2.5, 0.17), o('ear', 'r', 14, 1.3, { sharp: 9 })],
            act: [o('head', 'r', 7, 1.8), o('ear', 'r', 18, 4)],
            eat: [{ j: 'head', a: 'r', at: 15, by: 5, hz: 2.8 }, o('ear', 'r', 10, 2.8)]
        }
    }),

    chicken: () => animal({
        draw: drawChicken,
        tree: [
            { parts: ['legs'] }, { joint: 'tail', at: at(-0.62, 1.1), parts: ['tail'] }, { joint: 'torso', at: at(0, 0.45), parts: ['body'], kids: [
                { joint: 'head', at: at(0.36, 1.5), parts: ['head'], kids: [eyes()] }, { joint: 'wing', at: at(0.2, 1.1), parts: ['wing'] }] }
        ],
        limits: { torso: [-6, 6], tail: [-16, 22], head: [-16, 40], wing: [-12, 40] },
        osc: {
            idle: [o('torso', 'sy', 0.014, 0.55), { j: 'head', a: 'r', at: 0, by: 11, hz: 0.21, sharp: 5 }, o('tail', 'r', 5, 0.5)],
            act: [o('wing', 'r', 34, 5, { up: true }), o('tail', 'r', 14, 4), o('head', 'r', -8, 2.4)],
            eat: [{ j: 'head', a: 'r', at: 18, by: 16, hz: 3 }, o('tail', 'r', 10, 3), lean('torso', 'r', 4)]
        }
    }),

    /** 綠色小恐龍（紀念品攤上的玩具、博物館門口那隻）。 */
    toydino: () => animal({
        draw: drawToyDino,
        tree: [{ joint: 'tail', at: at(-0.62, 0.72), parts: ['tail'] }, { parts: ['body'] }, { joint: 'head', at: at(0.5, 1.1), parts: ['head'], kids: [eyes()] }],
        limits: { tail: [-24, 24], head: [-14, 16] },
        osc: { idle: [o('tail', 'r', 6, 0.35), o('head', 'r', 2.5, 0.22)], act: [o('tail', 'r', 18, 2.8), o('head', 'r', 10, 2.2)] }
    }),

    /** 蛋裡探頭的小恐龍：頭和頭上的蛋殼一起動，草窩和下半截蛋殼不動。 */
    eggbaby: () => animal({
        draw: (g, ink) => drawEgg(g, ink, 'baby'), rooted: true,
        tree: [{ parts: ['nest'] }, { joint: 'baby', at: at(0, 1.3), parts: ['baby'], kids: [eyes(), { joint: 'cap', at: at(0, 2.66), parts: ['cap'] }] }, { parts: ['shell'] }],
        limits: { baby: [-10, 10], cap: [-8, 8] },
        osc: { idle: [o('baby', 'r', 4, 0.32), o('baby', 'y', 7, 0.45), o('cap', 'r', 3, 0.32, { ph: 0.4 })], act: [o('baby', 'r', 8, 1.6), o('cap', 'r', 6, 1.6, { ph: 0.3 })] }
    }),

    /** 恐龍廳的大骨架：腳和背不動，脖子抬一下、尾巴擺一下。是展品，所以沒人點的時候完全不動。 */
    bones: () => animal({
        draw: drawBones, zoom: BONES_S, fine: 1.15, rooted: true,
        tree: [{ parts: ['far'] }, { joint: 'tail', at: at(-1.7 * BONES_S, 3.5 * BONES_S), parts: ['tail'] }, { parts: ['back'] }, { joint: 'neck', at: at(1.5 * BONES_S, 3.55 * BONES_S), parts: ['neck'] }, { parts: ['legs'] }],
        limits: { tail: [-12, 12], neck: [-10, 8] },
        osc: { idle: [], act: [{ j: 'neck', a: 'r', at: -3, by: 4.5, hz: 1.2 }, o('tail', 'r', 8, 1.5)] }
    }),

    /** 臥室的小兔娃娃。 */
    plush: () => animal({
        draw: drawPlush, skip: ['earR'],
        tree: [{ parts: ['body'] }, { joint: 'head', at: at(0, 0.98), parts: [], kids: [{ joint: 'earL', at: at(-0.24, 1.72), parts: ['earL'] }, { joint: 'earR', at: at(-0.24, 1.72), parts: ['earL'], mirror: true }, { parts: ['head'] }] }, { parts: ['scarf'] }],
        limits: { head: [-14, 14], earL: [-18, 18], earR: [-18, 18] },
        osc: { idle: [o('head', 'r', 2.5, 0.2)], act: [o('head', 'r', 10, 2.6), o('earL', 'r', 14, 2.6, { ph: 0.2 }), o('earR', 'r', -14, 2.6, { ph: 0.2 })] }
    }),

    /** 鞦韆：架子不動，兩個座位繞著上面的橫桿盪，做完再慢慢停下來。兩個只差一點點拍子（差太多會撞在一起）。 */
    swing: () => animal({
        draw: drawSwing, zoom: SWING_S, rooted: true, linger: 1.4,
        tree: [{ parts: ['frame'] }, { joint: 'seatA', at: at(-0.95 * SWING_S, 4.28 * SWING_S), parts: ['seatA'] }, { joint: 'seatB', at: at(0.95 * SWING_S, 4.28 * SWING_S), parts: ['seatB'] }],
        limits: { seatA: [-20, 20], seatB: [-20, 20] },
        osc: { idle: [o('seatA', 'r', 1.6, 0.3), o('seatB', 'r', 1.6, 0.3, { ph: 0.1 })], act: [o('seatA', 'r', 12, 0.8), o('seatB', 'r', 12, 0.8, { ph: -0.08 })] }
    }),

    /** 風箏：整隻慢慢飄，尾巴三節一節拖著一節擺（後面的慢一拍）。 */
    kite: () => {
        const tail = (deg, hz) => KITE_TAIL.map(([j], i) => o(j, 'r', deg * (1 + i * 0.35), hz, { ph: -0.14 * i }));
        const knot = t => { const [x, y] = kiteTail(t); return at(x * KITE_S, y * KITE_S); };
        return animal({
            draw: drawKite, zoom: KITE_S,
            tree: [{ joint: 'kite', at: at(0, 3.0 * KITE_S), parts: [], kids: [
                KITE_TAIL.reduceRight((next, [j, from]) => ({ joint: j, at: knot(from), parts: [j], ...(next ? { kids: [next] } : {}) }), null),
                { parts: ['sail'] }] }],
            limits: { kite: [-14, 14], tailA: [-26, 26], tailB: [-30, 30], tailC: [-34, 34] },
            osc: {
                idle: [o('kite', 'r', 3, 0.17), o('kite', 'x', 18, 0.13), o('kite', 'y', 14, 0.24, { ph: 0.3 }), ...tail(6, 0.42)],
                act: [o('kite', 'r', 7, 0.9), ...tail(13, 1.5)]
            }
        });
    },

    /** 飄在空中的一束氣球：整束慢慢搖，三顆各自擠來擠去，線跟在後面晃。 */
    balloonsky: () => bunch(false),
    /** 綁著沙包、立在地上的一束：沙包不歪，線帶著氣球搖。 */
    balloons: () => bunch(true),

    /** 一叢花：草堆不動，五朵各自搖，像風從左邊吹過去。莖在草堆後面、花在前面，所以一朵分兩片、一起轉。 */
    flowers3: () => flowerbed(3),
    flowers5: () => flowerbed(5),

    /** 咕咕鐘：小鳥從小門滑出來、點頭叫；掛在牆上的鐘跟著輕輕晃。沒人碰的時候鐘不動。 */
    cuckoo: () => animal({
        draw: (g, ink) => drawCuckoo(g, ink, { out: true, bird: 0 }), wholeOf: (g, look) => drawCuckoo(g, plain, { out: look.pose === 'out' }), looks: [{}, { pose: 'out' }], poseTime: 0.13,
        tree: [{ joint: 'clock', at: at(0, 2.1), parts: ['house'], kids: [{ joint: 'perch', at: at(0.3 - CUCKOO_IN, 1.54), pose: 'out', parts: ['arm'], kids: [{ joint: 'bird', at: at(0.5 - CUCKOO_IN, 1.5), parts: ['bird'] }] }] }],
        poses: { out: { perch: [0, 0, CUCKOO_IN * U] } },
        limits: { clock: [-6, 6], perch: [-4, 4], bird: [-20, 20] },
        osc: { idle: [o('bird', 'r', 11, 1.7)], act: [o('clock', 'r', 3, 1.8), o('bird', 'r', 13, 3)] }          // 點頭一直在算，縮在門裡的時候看不到
    })
};

function flowerbed(seed) {
    const st = flowerStems(seed), n = st.map((_, i) => i), both = make => n.flatMap(i => [make('stem' + i, i), make('head' + i, i)]);
    const part = (kind, i) => ({ joint: kind + i, at: at(st[i][0], 0.3), parts: [kind + i] });
    const front = [0, 1, 2, 3].flatMap(c => n.filter(i => (i + seed) % 4 === c));              // 花疊的先後跟畫法一樣
    return animal({
        draw: (g, ink) => drawFlowers(g, ink, seed), rooted: true,
        tree: [...n.map(i => part('stem', i)), { parts: ['grass'] }, ...front.map(i => part('head', i))],
        limits: Object.fromEntries(both(j => [j, [-16, 16]])),
        osc: { idle: both((j, i) => o(j, 'r', 3.2, 0.21 + (i % 2) * 0.03, { ph: -i * 0.09 })), act: both((j, i) => o(j, 'r', 10, 2.6 + (i % 3) * 0.2, { ph: -i * 0.07 })) }
    });
}

function bunch(bag) {
    const S = bag ? BALLOONS_S : 1, top = bag ? 2.3 : 1.0, p = (x, y) => at(x * S, y * S), seed = bag ? 2 : 0;
    const balls = ['ballA', 'ballB', 'ballC'].map(j => ({ joint: j, at: p(0, top - 0.5), parts: [j] }));
    const each = (deg, hz) => balls.map((b, i) => o(b.joint, 'r', deg, hz * (1 + i * 0.13), { ph: i * 0.31 }));
    return animal({
        draw: (g, ink) => drawBalloons(g, ink, { seed, bag }), zoom: S,
        tree: bag ? [{ joint: 'bunch', at: p(0, 0.3), parts: ['string'], kids: balls }, { parts: ['bag'] }]
            : [{ joint: 'bunch', at: p(0, top + 0.2), parts: [], kids: [{ joint: 'string', at: p(0, top + 0.1), parts: ['string'] }, ...balls] }],
        limits: { bunch: [-12, 12], string: [-24, 24], ballA: [-9, 9], ballB: [-9, 9], ballC: [-9, 9] },
        osc: {
            idle: [o('bunch', 'r', bag ? 2.4 : 2.8, 0.25), ...(bag ? [] : [o('string', 'r', 6, 0.25, { ph: -0.2 })]), ...each(1.8, 0.31)],
            act: [o('bunch', 'r', 5, 1.1), ...(bag ? [] : [o('string', 'r', 14, 1.1, { ph: -0.2 })]), ...each(4.5, 1.6)]
        }
    });
}
