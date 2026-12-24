// 量詞：數數的時候小熊不是念「一、二、三」，是念「一隻、兩隻、三隻」（2026-12-11，使用者要的）。
// 中文才有；英文照舊念 one、two、three。
//
// 哪張卡用哪個量詞：先看 CARD_MEASURES（卡的 id），沒有就用那一組的 DECK_MEASURES，都沒有就不帶量詞（只念數字）。
// 表裡的值是量詞的代號（MEASURES 的鑰匙），聲音檔是 audio/prompts/num_{數字}_{代號}.wav（「兩隻」＝num_2_zhi）。
// **聲音檔還沒做的量詞會自己退回只念數字**，所以表可以先填、聲音之後補。
//
// 加一個量詞：MEASURES 加一行 → tools/prompts.csv 加五句（num_1_xxx,zh,一隻 … num_5_xxx,zh,五隻；二要寫「兩」）
// → python tools/make-voices-gemini.py --prompts --only num_ → --apply → python tools/web-manifest.py。
import * as assets from '../../core/assets.js';
import { AppSettings } from '../../core/settings.js';

/** 代號 → 字（給 prompts.csv 對照、除錯看的；畫面上不顯示）。 */
export const MEASURES = {
    ge: '個', zhi: '隻', ke: '顆', tai: '台',
    tiao: '條', gen: '根', chuan: '串', pian: '片', jia: '架', sou: '艘', zhi2: '支', shuang: '雙', ding: '頂', zhang: '張'
};

/** 每一組卡預設的量詞。顏色不拿來數；身體那組用「個」。 */
export const DECK_MEASURES = {
    animals: 'zhi', fruits: 'ke', vehicles: 'tai', construction: 'tai', daily: 'ge', body: 'ge', shapes: 'ge'
};

/** 跟那一組預設不一樣的卡。 */
export const CARD_MEASURES = {
    animal_fish: 'tiao',
    // 量詞要跟卡片上畫的對得上（2026-12-15 使用者發現的）：香蕉那張畫的是一整串、西瓜畫的是切好的一片。
    // 「根」現在沒有卡在用（聲音檔留著，哪天香蕉換成一根的圖再接回來）；「片」的聲音檔同一天補了
    fruit_banana: 'chuan', fruit_grape: 'chuan', fruit_watermelon: 'pian',
    vehicle_airplane: 'jia', vehicle_boat: 'sou',
    daily_spoon: 'zhi2', daily_toothbrush: 'zhi2', daily_shoes: 'shuang', daily_hat: 'ding',
    daily_bed: 'zhang', daily_chair: 'zhang', daily_ball: 'ke',
    shape_star: 'ke',
    // 身體：成對的說「隻」（一隻手、一隻眼睛），嘴巴是「張」；鼻子、肚子、頭髮用那一組預設的「個」
    body_eyes: 'zhi', body_ears: 'zhi', body_hands: 'zhi', body_feet: 'zhi', body_mouth: 'zhang'
};

/** 這張卡用哪個量詞（代號）；沒有回 null。 */
export function measureOf(card, deckId) {
    return (card && CARD_MEASURES[card.id]) || DECK_MEASURES[deckId] || null;
}

/**
 * 「三隻」的聲音檔；英文、沒有量詞、或那個聲音檔還沒做，都回 null（呼叫的人退回只念數字）。
 */
export function countVoice(n, card, deckId) {
    if (AppSettings.isEnglish) return null;
    const m = measureOf(card, deckId);
    return m ? assets.prompt('num_' + n + '_' + m) : null;
}
