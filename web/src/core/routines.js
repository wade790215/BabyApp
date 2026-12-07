// 互動情境（上幼稚園…）：一個情境是一串地點，照順序走；每個地點裡隨便點，沒有對錯、沒有順序、不計數。
// 東西在哪、多大、誰在前面是工具算的（core/routinerig.js，不要手改）；這裡只寫每樣東西「點了怎樣」。
// 畫面是 screens/routine.js，裡面沒有任何情境、地點、東西的名字——加地點、加情境只動資料和素材：
//   1. tools/paper-scenes/shots.js 加那個地點（哪個世界、鏡頭、哪幾樣可以點）→ python tools/paper-scenes.py {情境} {地點}
//   2. 這裡加一筆（things 的名字要跟 shots.js 的 id 一樣；位置表裡有、這裡沒寫的，會照樣出現、點了只彈一下）
//   3. tools/prompts.csv 加台詞 → python tools/make-voices-azure.py --prompts --only routine_{情境}_ → python tools/web-manifest.py
//   新情境再加：core/strings.js 的 routine_{id}（小熊的家會自動多一格；六格以上要先看版面）
//
// 台詞原則跟 caredata.js 同一套：只講小熊自己的感覺；不哭、不騙、不說「勇敢」「乖」。接送的人是爸爸。
//
// 情境的欄位：id、color（小熊的家那一格的顏色）、tile（那一格的圖，routines/ 底下的檔名）、
//             talker（哪一樣是會講話的紙小熊：台詞響的時候牠的身體跟著聲音一伸一縮）、places
// 地點的欄位：id、hi（進來時說的那一句）、quiet（安靜的地方：動作放慢、聲音變低變小）、things
// 東西的欄位（都可以不寫；什麼都沒寫＝點了彈一下）：
//   act      動作：bounce 彈、wiggle 搖、hop 跳、turn 翻面、lean 靠過去、wave 揮手、toggle 換成 on 那張圖再換回來、
//            cycle 照 cycle 的清單輪流換圖、spin 轉、stack 疊積木、keys 一鍵一個音、splash 噴小東西、
//            visit 紙小熊過去一下、feed 飛過去餵、eat 吃掉過一下補回來、dim 關燈／開燈
//   sfx      [[音效名字, 音高, 幾秒後], …]：只用六個木頭聲（tap、page、door、chew、bloop；不用 correct，那是答對的聲音）
//   line     台詞，只寫後半段（前面的 routine_{情境}_ 程式會接上）；say 是直接用某一句現有台詞的完整名字
//   lines    換圖的時候才說的：{ 圖的名字: 台詞 }（toggle、cycle、then 換過去時說）
//   card     卡片的代號（animal_duck）：出那張卡的叫聲
//   steps    輪流的步驟（每一步自己有 act、sfx、line…）；那一句真的念了才往下一步
//   same     點它等於點另一樣
//   with     一起動的另一樣（lean、wave、spin）
//   face     這個動作期間紙小熊換成哪一張臉（念完換回來）
//   pivot    'center'＝繞著自己的中心（預設是繞著底邊的中間）
//   then     { thing, alt }：做完之後把另一樣換成那張圖
//   其他     height（hop 跳多高，自己的幾倍）、long（wiggle 搖久一點）、turns／ratio（spin 轉幾圈、一起轉的那個轉幾倍）、
//            max／pieces／fallLine（stack：疊到幾塊倒、輪流用哪幾張積木圖、倒下來說什麼）、n／scale（keys：幾鍵、每鍵的音高）、
//            particles（splash：'drops' 水滴或 'sand' 沙）／from（從圖的哪裡冒出來 [u, v]）、
//            stars（任何動作都能加：往上慢慢飄幾顆星星，從 from，預設頭頂）、
//            glow（任何動作都能加：後面亮一圈柔柔的光再暗掉；true 是淡黃，也可以給顏色 0xRRGGBB）、
//            who／target／style／offset（visit：誰去、去哪一樣旁邊、'hop' 或 'walk'）、target／keep／at（feed）、
//            cycle（cycle 的清單）、refill（eat 幾秒後補回來）
import { Colors } from './ui.js';

const WAVE = [['tap', 1.6], ['tap', 1.6, 0.3]];

export const Routines = [
    {
        id: 'kindergarten', color: Colors.Rose, tile: 'routine_kindergarten_gate_bear', talker: 'bear',
        places: [
            {   // 校門口・早上：跟爸爸說再見（先說出感覺 → 抱一下 → 揮手說放學見）
                id: 'gate', hi: 'gate_hi',
                things: {
                    dad: {
                        steps: [
                            { act: 'lean', with: 'bear', face: 'sad', sfx: [['bloop', 0.7]], line: 'gate_hug' },
                            { act: 'wave', with: 'bear', sfx: [['tap', 1.8], ['tap', 1.8, 0.3]], line: 'gate_bye' }
                        ]
                    },
                    bear: { same: 'dad' },
                    teacher: { act: 'wave', sfx: WAVE, line: 'gate_teacher' },
                    rabbit: { act: 'hop', sfx: [['bloop', 1.5]] },
                    cat: { act: 'turn', sfx: [['page', 1.2]] },
                    mailbox: { act: 'bounce', sfx: [['door', 1.3]] },
                    flowers: { act: 'wiggle', sfx: [['page', 1.5]] }
                }
            },
            {   // 教室：掛書包、洗手、積木、齒輪、木琴
                id: 'class', hi: 'class_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    teacher: { act: 'wave', sfx: WAVE },
                    hook: { act: 'toggle', sfx: [['tap', 1.3]], lines: { on: 'class_hook' } },
                    sink: { act: 'splash', particles: 'drops', from: [0.6, 0.74], sfx: [['bloop', 1.6], ['bloop', 1.9, 0.15], ['bloop', 1.4, 0.3]], line: 'class_sink' },
                    blocks: { act: 'stack', max: 5, pieces: ['block_a', 'block_b', 'block_c'], sfx: [['tap', 1.0]], fallLine: 'class_fall' },
                    // 大齒輪 10 齒、小齒輪 8 齒：大的轉一圈，小的反著轉一圈又四分之一，停下來剛好跟原本的樣子對得上
                    gear1: { act: 'spin', pivot: 'center', with: 'gear2', turns: 1, ratio: 1.25, sfx: [['page', 0.8], ['page', 0.8, 0.4], ['page', 0.8, 0.8]] },
                    gear2: { act: 'spin', pivot: 'center', with: 'gear1', turns: 1.25, ratio: 0.8, sfx: [['page', 1.1], ['page', 1.1, 0.4], ['page', 1.1, 0.8]] },
                    xylo: { act: 'keys', n: 6, scale: [1, 1.12, 1.26, 1.33, 1.5, 1.68] }
                }
            },
            {   // 放學：爸爸來接
                id: 'pickup', hi: 'pickup_hi',
                things: {
                    dad: { act: 'lean', with: 'bear', sfx: [['bloop', 0.9]], line: 'pickup_dad' },
                    bear: { act: 'hop', sfx: [['bloop', 1.2]], line: 'pickup_bear' },
                    teacher: { act: 'wave', sfx: WAVE },
                    rabbit: { act: 'wave', sfx: [['tap', 1.9]] },
                    cat: { act: 'turn', sfx: [['page', 1.2]] },
                    bus: { act: 'bounce', sfx: [['tap', 0.7], ['tap', 0.7, 0.25]] }
                }
            }
        ]
    }
];
