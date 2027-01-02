// 「心情」的臉（2027-01-01）：五隻、每隻四種心情，App 那邊是 web/assets/play/feel_{誰}_{心情}.png（512、去背、只有頭）。
// 由 bear-rig.html?play 畫（python tools/bear-rig.py --play），跟「排一排」的圖卡一起；臉用 bear.js／friends.js 同一份畫法。
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D4、第 7 節。**不畫眼淚**，生氣不露牙。
//
// 五隻的頭一樣大，所以並排的時候只有表情（和是誰）不同；整顆頭（連耳朵）在圖裡上下置中，放在圓牌上才不會偏下面。
import { BEAR_COLORS, drawEar, drawHead, drawEye, drawMouth, drawBrows } from './bear.js';
import { FRIENDS, drawFriendHead, classmateInks } from './friends.js';

// 眼睛、嘴、眉毛各用 bear.js 的哪一種；look 圓點偏多少、big 放大幾倍；blush 腮紅換成深一階的（生氣：臉紅紅的）
const FEELINGS = {
    happy:  { eyes: 'happy', mouth: 'happy' },
    sad:    { eyes: 'dot', mouth: 'sad', brows: 'sad', look: [0, 9] },
    angry:  { eyes: 'dot', mouth: 'angry', brows: 'angry', blush: '#e8705c' },
    scared: { eyes: 'dot', mouth: 'scared', brows: 'worried', big: 1.3 }
};
// 都是眼睛、嘴跟小熊同一種的（friends.js 裡有自己嘴型的那幾隻接不住新的嘴）。兔子、貓的配色跟 props.js 的 FRIEND_ACC 同色
const WHO = {
    bear: null,
    rabbit: () => ({ colors: { ...FRIENDS.rabbit, ink: BEAR_COLORS.ink }, acc: { pink: '#f4a9b4' } }),
    cat: () => ({ colors: { ...FRIENDS.cat, ink: BEAR_COLORS.ink }, acc: { pink: '#f48a7a' } }),
    dog: () => classmateInks('dog'),
    monkey: () => classmateInks('monkey')
};
const SIZE = 1.38, CHIN = 581;                 // 頭放大幾倍（兔子的長耳朵剛好放得下）；下巴在 bear.js 的哪個高度
const TOP = { bear: 90, rabbit: -108, cat: 69, dog: 104, monkey: 104 };      // 每一隻最高的地方（耳朵尖或頭頂）在哪個高度

/** 畫一張臉（1024×1024）。 */
function face(g, who, feeling) {
    const F = FEELINGS[feeling], set = WHO[who] ? WHO[who]() : { colors: BEAR_COLORS };
    const C = { fur: set.colors.fur, deep: set.colors.deep, cream: set.colors.cream, ink: set.colors.ink, blush: F.blush || set.colors.blush };
    const eyes = () => { drawEye(g, C, 'l', F.eyes, F.look, F.big); drawEye(g, C, 'r', F.eyes, F.look, F.big); };
    g.save();
    g.translate(512, 512); g.scale(SIZE, SIZE); g.translate(-512, -(TOP[who] + CHIN) / 2);
    if (who === 'bear') {
        drawEar(g, C, 'l'); drawEar(g, C, 'r');
        drawHead(g, C);
        eyes();
        drawMouth(g, C, F.mouth);
    } else {
        drawFriendHead(g, who, C, set.acc, { eyes: F.eyes, mouth: F.mouth, look: F.look, big: F.big });
    }
    if (F.brows) drawBrows(g, C, F.brows);
    g.restore();
}

/** 每一隻的四張：FACES[誰][心情](ctx)。 */
export const FACES = {};
for (const who of Object.keys(WHO)) {
    FACES[who] = {};
    for (const feeling of Object.keys(FEELINGS)) FACES[who][feeling] = g => face(g, who, feeling);
}
