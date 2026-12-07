// 「照顧小熊」的情境：看醫生、看牙醫、剪頭髮、洗澡。四個情境共用同一支畫面（screens/care.js），
// 每個情境只是這裡的一筆資料：幾樣工具，每樣工具碰小熊哪裡、怎麼動、小熊說什麼、發出什麼聲音、留下什麼。
//
// 加一個新情境只動資料和素材，不用改畫面程式：
//   1. 這裡的 CareScenes 加一筆
//   2. tools/draw-care.py 加每樣工具的畫法 → python tools/draw-care.py
//   3. core/strings.js 加 care_{id}（選單那一格的名字）
//   4. tools/prompts.csv 加台詞 → python tools/make-voices-azure.py --prompts --only care_{id}_ → python tools/web-manifest.py
//   5. 房間（可以晚一點做：沒有房間的情境是淡色背景上幾個盤子）：tools/paper-scenes/shots.js 的 care 加一筆（地點名字＝這裡的 id）、
//      props-care.js 加那一間的顏色和家具 → python tools/paper-scenes.py care {id} → python tools/web-manifest.py。
//      櫃子只有四格：工具超過四樣的情境不會用房間。工具的順序＝櫃子的左上、右上、左下、右下。
// 「小熊的家」那一頁會自動多一格。
//
// 會讓小孩緊張的工具（針筒、探針、剪刀、吹風機、蓮蓬頭）都走同一個弧線：
// 先說出感覺（before）→ 做了（line）→ 沒事（after，或 line 本身就是「剪好了，癢癢的耶」）。
// 台詞只講小熊自己的感覺：不講「不會痛」（連真的不痛的剪頭髮、探針也不講）、不說「不乖就打針」、不說「勇敢才是好孩子」
// （docs/research/2026-12-06-生活情境模擬.md 第 5 節）。
import { Colors } from './ui.js';

/**
 * 小熊身上的幾個點：u、v 是小熊圖裡的位置（0～1，原點左下，跟 Outfit 的 center 同一套），
 * layer 是那一點在「頭」上還是「身體」上（頭會歪，頭上的點要跟著）。
 * **是照現在這五張小熊圖量的**：身體上的點要五張圖在那裡都是毛才能用（肚子正中間有蜂蜜罐，不能用）。換了小熊圖要重量。
 */
export const CareSpots = {
    top: { layer: 'head', u: 0.500, v: 0.880 },    // 頭頂
    brow: { layer: 'head', u: 0.400, v: 0.790 },   // 額頭偏左（五張都是毛）
    ear: { layer: 'head', u: 0.652, v: 0.850 },    // 畫面右邊那隻耳朵
    mouth: { layer: 'head', u: 0.505, v: 0.625 },
    chest: { layer: 'body', u: 0.430, v: 0.505 },
    arm: { layer: 'body', u: 0.366, v: 0.482 },    // 畫面左邊的肩膀（五張都是毛的範圍很小，約 0.06）
    sideL: { layer: 'body', u: 0.327, v: 0.355 },
    sideR: { layer: 'body', u: 0.690, v: 0.375 }
};

// 工具的欄位：
//   id      圖是 care/care_{id}.png
//   spot    碰小熊哪裡（CareSpots 的名字；給陣列＝每次輪流）
//   at      工具的頭要停在那一點旁邊多遠（[右, 上]，以小熊邊長為單位）；不給＝正好碰到
//   tip     工具圖上「要碰到小熊的那個地方」離圖中心多遠（[右, 上]，以圖的邊長為單位；從 512 的圖上量的）
//   turn    飛過去的途中轉幾度（正的＝逆時針）；tip 會跟著轉
//   motion  怎麼動：press 按著、scrub 左右搓、poke 慢慢靠近戳一下、count 輕輕點三下邊數、
//           snip 剪兩下、tilt 歪過去倒、hover 停在旁邊
//   before  { pose, line }：動手之前小熊先說的（有點怕的那一句）
//   pose、line   碰到的時候小熊的表情與台詞
//   after   { pose, line }：做完之後再說一句
//   sfx     [[音效名, 音高, 幾秒後], …]：拿六個木頭聲湊的
//   fx      飛出來的小東西；mark  留在小熊身上的東西
export const CareScenes = [
    {
        id: 'doctor', color: Colors.Mint, tile: 'care_stethoscope', hide: [],
        hi: 'care_doctor_hi', bye: ['care_doctor_bye'],
        tools: [
            // 轉四分之一圈：聽頭在左上、管子往右下垂，才不會蓋住小熊的臉
            { id: 'stethoscope', spot: 'chest', tip: [-0.26, -0.29], turn: -90, motion: 'press', pose: 'happy', line: 'care_doctor_stetho',
                fx: 'hearts', sfx: [['bloop', 0.6, 0], ['bloop', 0.6, 0.26], ['bloop', 0.6, 0.72], ['bloop', 0.6, 0.98]] },
            { id: 'thermometer', spot: 'ear', tip: [-0.34, 0.41], motion: 'press', pose: 'happy', line: 'care_doctor_thermo',
                fx: 'sparkle', sfx: [['tap', 2.0, 0.35]] },
            { id: 'syringe', spot: 'arm', tip: [-0.32, -0.32], turn: 90, motion: 'poke',
                before: { pose: 'think', line: 'care_doctor_shot_before' },
                pose: 'surprised', line: 'care_doctor_shot_ouch',
                after: { pose: 'happy', line: 'care_doctor_shot_done' }, sfx: [['tap', 1.3, 0]] },
            { id: 'bandaid', spot: 'arm', tip: [0, 0], motion: 'press', pose: 'happy', line: 'care_doctor_bandaid',
                mark: 'bandaid', sfx: [['page', 1.2, 0]] }
        ]
    },
    {
        // 鼻子上的配件（鬍子、紅鼻子）正好蓋在嘴上，看牙的時候先收起來
        id: 'dentist', color: Colors.Sky, tile: 'care_toothbrush', hide: ['nose'],
        hi: 'care_dentist_hi', bye: ['care_dentist_bye'],
        tools: [
            { id: 'mirror', spot: 'mouth', tip: [-0.17, 0.15], motion: 'press', pose: 'surprised', line: 'care_dentist_mirror',
                sfx: [['tap', 1.5, 0]] },
            { id: 'toothbrush', spot: 'mouth', tip: [-0.16, 0.29], motion: 'scrub', pose: 'surprised', line: 'care_dentist_brush',
                fx: 'mouthFoam', sfx: [['page', 1.4, 0], ['page', 1.4, 0.3], ['page', 1.4, 0.6]] },
            { id: 'probe', spot: 'mouth', tip: [-0.34, 0.15], motion: 'count',
                before: { pose: 'think', line: 'care_dentist_probe_before' },
                pose: 'surprised',
                after: { pose: 'happy', line: 'care_dentist_probe_after' } },
            { id: 'cup', spot: 'mouth', tip: [0, 0.21], at: [0.03, -0.02], motion: 'tilt', pose: 'happy', line: 'care_dentist_rinse',
                fx: 'drops', sfx: [['bloop', 0.8, 0.1], ['bloop', 0.8, 0.3], ['bloop', 0.8, 0.5], ['bloop', 1.3, 0.85]] }
        ]
    },
    {
        // 帽子會跟頭頂那撮毛疊在一起，剪頭髮的時候先收起來
        id: 'hair', color: Colors.Lavender, tile: 'care_scissors', hide: ['head'], tuft: true,
        hi: 'care_hair_hi', bye: ['care_hair_bye', 'prompt_pretty'],
        tools: [
            { id: 'comb', spot: 'top', tip: [0, -0.20], at: [0, 0.07], motion: 'scrub', pose: 'happy', line: 'care_hair_comb',
                mark: 'tuftSway', sfx: [['page', 1.6, 0], ['page', 1.6, 0.4]] },
            { id: 'spray', spot: 'top', tip: [-0.25, 0.25], at: [0.15, 0.10], motion: 'hover', pose: 'surprised', line: 'care_hair_spray',
                fx: 'mist', sfx: [['bloop', 1.6, 0.1], ['bloop', 1.6, 0.5]] },
            { id: 'scissors', spot: 'top', tip: [0, 0.38], turn: 90, at: [0.06, 0.09], motion: 'snip',
                before: { pose: 'think', line: 'care_hair_scissors_before' },
                pose: 'happy', line: 'care_hair_scissors',
                fx: 'bits', mark: 'tuftDown', sfx: [['tap', 1.6, 0], ['tap', 1.9, 0.14], ['tap', 1.6, 0.3], ['tap', 1.9, 0.44]] },
            { id: 'dryer', spot: 'top', tip: [-0.42, 0.11], at: [0.17, 0.08], motion: 'hover',
                before: { pose: 'surprised', line: 'care_hair_dryer_before' },
                pose: 'happy', line: 'care_hair_dryer',
                fx: 'wind', mark: 'tuftUp', sfx: [['page', 0.6, 0], ['page', 0.6, 0.35], ['page', 0.6, 0.7]] }
        ]
    },
    {
        id: 'bath', color: Colors.Sun, tile: 'care_shower', hide: ['head'],
        hi: 'care_bath_hi', bye: ['care_bath_bye'],
        tools: [
            { id: 'shampoo', spot: 'top', tip: [-0.21, 0.36], at: [0.06, 0.10], motion: 'tilt', pose: 'happy', line: 'care_bath_shampoo',
                fx: 'foamHead', sfx: [['bloop', 1.0, 0.1], ['bloop', 1.3, 0.3], ['bloop', 1.6, 0.5]] },
            { id: 'soap', spot: ['sideL', 'sideR'], tip: [0, -0.10], motion: 'scrub', pose: 'happy', line: 'care_bath_soap',
                fx: 'foamBody', sfx: [['bloop', 1.1, 0.1], ['bloop', 1.5, 0.35], ['bloop', 1.2, 0.6]] },
            { id: 'shower', spot: 'top', tip: [0.12, 0.17], at: [0, 0.24], motion: 'hover',
                before: { pose: 'sleep', line: 'care_bath_shower_before' },
                pose: 'sleep', line: 'care_bath_shower',
                after: { pose: 'happy' },
                fx: 'rinse', sfx: [['bloop', 1.9, 0], ['bloop', 1.5, 0.12], ['bloop', 2.0, 0.24], ['bloop', 1.3, 0.36],
                    ['bloop', 1.8, 0.48], ['bloop', 1.4, 0.6], ['bloop', 2.0, 0.72], ['bloop', 1.6, 0.84]] },
            { id: 'towel', spot: 'chest', tip: [0, 0], motion: 'scrub', pose: 'happy', line: 'care_bath_towel',
                fx: 'dry', sfx: [['page', 0.8, 0], ['page', 0.8, 0.45]] }
        ]
    }
];
