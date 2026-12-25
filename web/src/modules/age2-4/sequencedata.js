// 排一排（2026-12-25）的資料：有哪些故事、每個故事四步的圖和話、兩張三張的時候用哪幾步。
// 畫面那支 modules/age2-4/screens/sequence.js 裡沒有任何一個故事、一句話的名字。
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D3。難度的鍵 SEQUENCE_STEPS_KEY 在 modules/age2-4/agelevels.js（年齡開關一起設）。
// 圖是 web/assets/play/{art}_{1..4}.png：python tools/bear-rig.py --play --quiet 畫的（畫法 tools/paper-scenes/play-cards.js），不要手改。

export const SequenceLevels = [2, 3, 4];     // 一個故事幾張圖；預設 2，不會自己變難
export const SEQUENCE_DEFAULT_STEPS = 2;
export const SEQUENCE_ROUND = 3;             // 一輪幾個故事

// lines：四步各念哪一句（台詞鍵；沒有聲音檔的那一步就安靜扣進去）。
// pick：兩張、三張的時候用第幾步（從 1 數）——挑「先後只有一種說法」的，所以兩張都是最前面和最後面。
export const SequenceStories = [
    { id: 'out', art: 'seq_out', lines: ['seq_out_1', 'seq_out_2', 'seq_out_3', 'seq_out_4'], pick: { 2: [1, 4], 3: [1, 2, 4] } },
    { id: 'bath', art: 'seq_bath', lines: ['seq_bath_1', 'care_bath_shampoo', 'care_bath_shower', 'care_bath_towel'], pick: { 2: [1, 4], 3: [1, 2, 4] } },
    { id: 'bed', art: 'seq_bed', lines: ['care_dentist_brush', 'seq_bed_2', 'seq_bed_3', 'seq_bed_4'], pick: { 2: [1, 4], 3: [1, 3, 4] } },
    { id: 'flower', art: 'seq_flower', lines: ['seq_flower_1', 'seq_flower_2', 'seq_flower_3', 'seq_flower_4'], pick: { 2: [1, 4], 3: [1, 3, 4] } }
];

export const SequenceLines = {
    first: 'seq_first',          // 「先做什麼呢？」（沒檔就不念，空格自己跳一下）
    then: 'seq_then',            // 「然後呢？」
    done: 'seq_done'             // 「說完了！」
};

/** 一個故事拿 steps 張的時候，照對的順序是哪幾步：[{ art, line }…]。 */
export function storySteps(story, steps) {
    const which = story.pick[steps] || story.lines.map((line, i) => i + 1);
    return which.map(k => ({ art: story.art + '_' + k, line: story.lines[k - 1] }));
}
