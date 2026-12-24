// 翻翻牌（2026-12-23）的資料：一盤幾對、用哪幾組卡、要等多久。畫面那支 modules/age2-4/screens/memory.js 裡沒有任何一張卡、一句話的名字。
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D1。難度的鍵 MEMORY_PAIRS_KEY 在 modules/age2-4/agelevels.js（年齡開關一起設）。

export const MemoryLevels = [4, 6];          // 一盤幾對：4 對＝4×2、6 對＝4×3。預設 4，不會自己變難
export const MEMORY_DEFAULT_PAIRS = 4;

export const MemoryBoard = {
    decks: ['animals', 'fruits', 'vehicles', 'construction'],   // 一盤用一組卡，盡量不跟上一盤同一組
    apart: [['fruit_apple', 'fruit_tomato', 'fruit_orange', 'fruit_peach']],   // 長得太像的不同時出
    columns: 4,
    preview: { 4: 2.5, 6: 0 },   // 開始先全部翻開幾秒再蓋回去（4 對那一檔才有）
    flipBack: 1.2,               // 翻到兩張不一樣：停幾秒再蓋回去
    helpAfter: 4                 // 連續幾次翻不到一對，就把一對兩張都翻開過的淡淡亮一下
};

// 台詞（沒有聲音檔的那一句自己跳過：memory_match 沒檔只念卡名，memory_done 沒檔不念）
export const MemoryLines = {
    ask: 'prompt_same',          // 「一樣的在哪裡？」（現成的）
    match: 'memory_match',       // 「一樣耶！」
    done: 'memory_done'          // 「全部找到了！」
};
