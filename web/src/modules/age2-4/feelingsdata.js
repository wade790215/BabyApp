// 心情（2027-01-01）的資料：有哪幾種心情、每一種問哪一句、答對念哪一句、小熊做什麼動作、兩檔各出什麼。
// 畫面那支 modules/age2-4/screens/feelings.js 裡沒有任何一種心情、一個人、一句話的名字。
// 規格 docs/specs/2026-12-23-三到四歲擴充.md 第 6 節 D4。難度的鍵 FEELINGS_LEVEL_KEY 在 modules/age2-4/agelevels.js（年齡開關一起設）。
// 圖是 web/assets/play/feel_{誰}_{心情}.png：python tools/bear-rig.py --play --quiet 畫的（畫法 tools/paper-scenes/feel-faces.js），不要手改。
// 台詞照照顧小熊的原則：只講小熊自己的感覺和牠怎麼做，不說「不可以生氣」。

export const FEELINGS_DEFAULT_LEVEL = 1;
export const FEELINGS_ROUND = 4;             // 一輪幾題

// ask 問的那一句、name 幫忙的時候接在「在這裡！」後面的、cope 點對了小熊說的。
// act：小熊的動作（App 的小熊不做新表情）——pose 換哪個表情、seconds 幾秒、jump 跳一下、breathe 整隻慢慢放大再縮回，像深呼吸。
export const Feelings = [
    { id: 'happy', ask: 'feel_ask_happy', name: 'feel_happy', cope: 'feel_cope_happy', act: { pose: 'happy', seconds: 2.4, jump: true } },
    { id: 'sad', ask: 'feel_ask_sad', name: 'feel_sad', cope: 'feel_cope_sad', act: { pose: 'think', seconds: 2.4 } },
    { id: 'angry', ask: 'feel_ask_angry', name: 'feel_angry', cope: 'feel_cope_angry', act: { pose: 'idle', seconds: 2.4, breathe: true } },
    { id: 'scared', ask: 'feel_ask_scared', name: 'feel_scared', cope: 'feel_cope_scared', act: { pose: 'surprised', seconds: 2.4 } }
];

// 每一檔：幾張臉、出哪幾種、誰的臉（只有一個＝每張都是他，只有表情不同；好幾個＝每張不同的人，要看表情不是看是誰）
export const FeelingsLevelDefs = {
    1: { faces: 2, feelings: ['happy', 'sad', 'angry'], who: ['bear'] },
    2: { faces: 3, feelings: ['happy', 'sad', 'angry', 'scared'], who: ['bear', 'rabbit', 'cat', 'dog', 'monkey'] }
};
export const FeelingsLevels = Object.keys(FeelingsLevelDefs).map(Number);

export const FeelingsLines = {
    here: 'prompt_here',         // 「在這裡！」（現成的）
    done: 'feel_done'            // 「好多心情喔！」
};

export const faceArt = (who, feeling) => 'feel_' + who + '_' + feeling;
