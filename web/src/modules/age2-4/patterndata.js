// 接接看（2026-12-23）的資料：每一檔的規律、選項幾個、用珠子還是卡片。畫面那支 modules/age2-4/screens/pattern.js 裡沒有任何一張卡、一句話的名字。
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D2。難度的鍵 PATTERN_LEVEL_KEY 在 modules/age2-4/agelevels.js（年齡開關一起設）。
// 出題的純函式 planPattern 在 modules/age2-4/gameplan.js。

export const PatternLevels = [1, 2, 3];      // 預設 1，不會自己變難
export const PATTERN_DEFAULT_LEVEL = 1;

// units：規律（a、b、c 各是一種東西）；choices：下面幾顆可以選；sets：用珠子（顏色）還是卡片
export const PatternLevelDefs = {
    1: { units: ['ab'], choices: 2, sets: ['beads'] },
    2: { units: ['ab', 'abb', 'aabb'], choices: 3, sets: ['beads', 'cards'] },
    3: { units: ['abc', 'aabb'], choices: 3, sets: ['beads', 'cards'] }
};

export const PatternSets = {
    beads: { colors: ['color_red', 'color_yellow', 'color_blue', 'color_green', 'color_orange', 'color_purple'] },   // 顏色卡：珠子的顏色和名字都從那張卡來
    cards: { decks: ['fruits', 'animals'], apart: [['fruit_apple', 'fruit_tomato', 'fruit_orange', 'fruit_peach']] }
};

export const PATTERN_ROUND = 4;              // 一輪幾串
export const PATTERN_SHOWN = 5;              // 串上露出幾顆（第六格空著）

export const PatternLines = {
    next: 'pattern_next',        // 「接下來是什麼呢？」（沒檔：念完那一串就停，小熊歪頭想）
    done: 'pattern_done'         // 「全部接好了！」
};
