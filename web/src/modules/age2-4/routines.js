// 互動情境（上幼稚園…）：一個情境是一串地點，照順序走；每個地點裡隨便點，沒有對錯、沒有順序、不計數。
// 東西在哪、多大、誰在前面是工具算的（modules/age2-4/routinerig.js，不要手改）；這裡只寫每樣東西「點了怎樣」。
// 畫面是 modules/age2-4/screens/routine.js，裡面沒有任何情境、地點、東西的名字——加地點、加情境只動資料和素材：
//   1. tools/paper-scenes/shots.js 加那個地點（哪個世界、鏡頭、哪幾樣可以點）→ python tools/paper-scenes.py {情境} {地點}
//   2. 這裡加一筆（things 的名字要跟 shots.js 的 id 一樣；位置表裡有、這裡沒寫的，會照樣出現、點了只彈一下）
//   3. tools/prompts.csv 加台詞 → python tools/make-voices-gemini.py --prompts --only routine_{情境}_（到齊再加 --apply） → python tools/web-manifest.py
//   新情境再加：core/strings.js 的 routine_{id}（小熊的家會自動多一格；六格以上要先看版面）
//
// 台詞原則跟 caredata.js 同一套：只講小熊自己的感覺；不哭、不騙、不說「勇敢」「乖」。上幼稚園只有爸爸（送、接都是他，使用者定的）；去公園、去博物館、玩滑步車爸爸媽媽都在（2026-12-13 使用者要加媽媽）——媽媽（mom）現在只會揮手、沒有台詞。
//
// 情境的欄位：id、color（小熊的家那一格的顏色）、tile（那一格的圖：ui/ 底下的檔名，沒有的話找 routines/ 底下的）、
//             talker（哪一樣是會講話的紙小熊：台詞響的時候牠的身體跟著聲音一伸一縮）、places
// 地點的欄位：id、hi（進來時說的那一句）、quiet（安靜的地方：動作放慢、聲音變低變小）、things
// 東西的欄位（都可以不寫；什麼都沒寫＝點了彈一下）：
//   still    true＝佈景：照樣站在場景上，但不接點擊、不彈、不出聲（2026-12-13：一個地點能點的東西太多會把注意力拉走，
//            所以每站盡量留六、七樣，其餘純裝飾的降成佈景）。只給「沒有台詞、動作只是彈／搖／跳／翻／靠／轉」的裝飾用；
//            會講話的、角色、會換圖或跟別樣連動的不要降。原本的 act、sfx 留著沒關係（拿掉 still 就回來）；
//            別的東西的 with／target／who／then 照樣可以帶到它（池塘的荷葉是佈景，青蛙照樣跳過去）。
//   act      動作：bounce 彈、wiggle 搖、hop 跳、turn 翻面、lean 靠過去、wave 揮手、toggle 換成 on 那張圖再換回來、
//            cycle 照 cycle 的清單輪流換圖、spin 轉、stack 疊積木、keys 一鍵一個音、splash 噴小東西、
//            visit 紙小熊過去一下、feed 飛過去餵、eat 吃掉過一下補回來、dim 關燈／開燈、fly 飛起來停一下再降回來
//   sfx      [[音效名字, 音高, 幾秒後], …]：只用六個木頭聲（tap、page、door、chew、bloop；不用 correct，那是答對的聲音）
//   line     台詞，只寫後半段（前面的 routine_{情境}_ 程式會接上）；say 是直接用某一句現有台詞的完整名字
//   lead     念在 line／say 前面的台詞：一個或幾個**完整的名字**（不會接 routine_{情境}_），跟後面那一句在同一串裡念完。
//            裡面寫 {who} 會換成「這個位置這次站的人」（見下面的 cast）——'classmate_{who}' 就是先念那個同學的名字。
//            寫了 {who} 但那樣東西不是 cast 的位置＝lead 整串不念（line 照念）。聲音檔還沒做的那一段會自己跳過。
//   lines    換圖的時候才說的：{ 圖的名字: 台詞 }（toggle、cycle、then 換過去時說；'off' 是換回原本那張時說的）
//   card     卡片的代號（animal_duck）：出那張卡的叫聲
//   steps    輪流的步驟（每一步自己有 act、sfx、line…）；那一句真的念了才往下一步
//   same     點它等於點另一樣
//   with     一起動的另一樣（lean、wave、spin；visit 的話是跟著一起走過去的那一樣；slide 的話是滑到底時彈一下的那一樣）
//   path／hide／time（slide：會講話的那一樣沿著這條路滑下來。path 的每個點是 [u, v]（被點的這一樣圖上的比例，左下 0,0）
//            或 [另一樣的名字, u, v]，腳踩在點上；hide: [i, j]＝第 i 點到第 j 點這一段看不到（在管子裡）；time＝滑的那一段幾秒）
//   face     這個動作期間紙小熊換成哪一張臉（念完換回來）
//   pivot    'center'＝繞著自己的中心（預設是繞著底邊的中間）
//   when     { 另一樣的名字: { 它現在的圖（'off'＝原本那張）: { 這時候改用的 act、line… } } }：這一樣的反應看另一樣東西現在的樣子
//            （路口：紅綠燈是綠燈時點小熊才過馬路，紅燈時牠說一句、原地等）。沒有對到的就用原本寫的。
//   then     { thing, alt }：做完之後把另一樣換成那張圖（alt: null＝換回原本那張）；加 follow: true＝跟著被點的這一樣走（這一樣換回原本的圖時，那一樣也換回來）。
//            follow 是給 toggle 用的（只有兩個樣子）；用在 cycle 上的話中間幾個樣子都會把那一樣換成 alt、回到原圖才換回來
//   其他     height（hop 跳多高，自己的幾倍）、long（wiggle 搖久一點）、turns／ratio（spin 轉幾圈、一起轉的那個轉幾倍）、
//            max／pieces／fallLine（stack：疊到幾塊倒、輪流用哪幾張積木圖、倒下來說什麼）、n／scale（keys：幾鍵、每鍵的音高）、
//            particles（splash：'drops' 水滴或 'sand' 沙）／from（從圖的哪裡冒出來 [u, v]）、
//            stars（任何動作都能加：往上慢慢飄幾顆星星，從 from，預設頭頂）、
//            glow（任何動作都能加：後面亮一圈柔柔的光再暗掉；true 是淡黃，也可以給顏色 0xRRGGBB）、
//            bits（任何動作都能加：冒出幾個小東西 { art: '資料夾/檔名', n, from, size, vx 左右散開, vy 往上多快, gravity, spin, life, tint }——泡泡、落葉）、
//            height／sway／hold（fly：升多高（自己的幾倍）、左右擺幾度、停幾秒）、
//            who／target／style／offset／time（visit：誰去、去哪一樣旁邊、'hop' 或 'walk'、offset 是那一樣的寬高的幾倍、單程幾秒）、target／keep／at（feed）、
//            cycle（cycle 的清單）、refill（eat 幾秒後補回來）、
//            wait／back（toggle：wait＝點了之後過幾秒才換成 on，像按行人按鈕——等的時候再點只彈一下、不重新計時；
//            back＝換成 on 之後幾秒自己換回來，這種的 on 的時候點了也只彈一下。換過去時照 lines 說、再出一次 sfx；
//            時間到了小熊正在講話會先等牠講完。別的東西用 then 把它換掉、或離開這個地點，排著的計時就作廢；
//            有別的東西的動作帶著「then 要換它」正在做的時候，它的計時先停著——過馬路過到一半燈不會自己變紅）
//
// 「這個位置每次站不同的人」（cast，2026-12-13）：不是這裡寫的，是位置表（routinerig.js）那一筆帶的 cast: { 誰: { art, u, v, w, h } }
// （shots.js 那個位置寫 cast: [誰, 誰, …]，工具每個人各畫一張）。畫面每次進那個地點從裡面隨機挑一個站進去：同一個地點不重複、
// 盡量不跟上一次一樣，什麼都不存。這裡的 things 照樣用位置的名字（pal1、pal2…）寫點了怎樣，不用管這次站的是誰。
import { Colors } from '../../core/ui.js';

// 樹：底不動、越上面彎越多，沒事也輕輕搖（資料的 bend，寫法在 core/bend.js；idleAmp＝沒事的時候搖幾成）。花叢是每朵各自有關節的骨架（位置表的 doll）
const TREE_BEND = { joints: [0.22, 0.55], slow: 1.4, tap: true };

const WAVE = [['tap', 1.6], ['tap', 1.6, 0.3]];
const BELL = [['tap', 2.0], ['tap', 2.0, 0.18]];        // 滑步車的鈴鐺：叮叮
// 幼稚園的同學（每個位置每次站不同的人）：點了揮手，小熊叫他的名字再說一句——「米米｜你好！」「米米｜掰掰！明天見！」。
// 名字是 classmate_{誰}、後面那一句是 routine_kindergarten_friend_hi／_bye，這些都可以在錄音室換成家裡自己錄的。
// 幼稚園各站的 pal1、pal2…（位置表裡有 cast 的位置）在用：校門口、教室、體能課、操場用 PAL_HI，放學用 PAL_BYE；
// 吃點心是坐著的（只晃一下、小熊不跟著動）；午睡的同學在睡覺，不叫名字。
export const PAL_HI = { act: 'wave', with: 'bear', sfx: WAVE, lead: 'classmate_{who}', line: 'friend_hi' };
export const PAL_BYE = { act: 'wave', with: 'bear', sfx: WAVE, lead: 'classmate_{who}', line: 'friend_bye' };

export const Routines = [
    {
        id: 'kindergarten', color: Colors.Rose, tile: 'tile_kindergarten', talker: 'bear',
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
                    pal1: { ...PAL_HI },
                    pal2: { ...PAL_HI },
                    mailbox: { act: 'bounce', sfx: [['door', 1.3]] },
                    flowers: { act: 'wiggle', sfx: [['page', 1.5]] }
                }
            },
            {   // 教室：掛書包、洗手、智高（積木和齒輪；台詞說「智高」是使用者定的）、木琴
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
                    xylo: { act: 'keys', n: 6, scale: [1, 1.12, 1.26, 1.33, 1.5, 1.68] },
                    pal1: { ...PAL_HI }
                }
            },
            {   // 體能課：圈圈、平衡木（紙小熊自己過去一下再回來）
                id: 'pe', hi: 'pe_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    hoop: { act: 'visit', style: 'hop', offset: [0, 0.55], sfx: [['bloop', 1.0], ['bloop', 1.4, 0.6]], line: 'pe_hoop' },
                    beam: { act: 'visit', style: 'walk', offset: [0, 0.4], sfx: [['tap', 1.2], ['tap', 1.2, 0.24], ['tap', 1.2, 0.48], ['tap', 1.2, 0.72]], line: 'pe_beam' },
                    cones: { still: true, act: 'wiggle', sfx: [['tap', 1.7]] },        // 佈景
                    ball: { act: 'hop', height: 0.5, sfx: [['bloop', 1.5]] },
                    teacher: { act: 'wave', sfx: WAVE },
                    pal1: { ...PAL_HI },
                    pal2: { ...PAL_HI }
                }
            },
            {   // 操場：溜滑梯、鞦韆、沙坑（沙堆 → 沙堡 → 拍扁 → 沙堆；點水桶也會變出沙堡）
                id: 'play', hi: 'play_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    slide: { act: 'visit', style: 'hop', offset: [-0.29, 0.62], sfx: [['bloop', 1.6], ['bloop', 1.2, 0.15]], line: 'play_slide' },
                    swing: { act: 'wiggle', long: true, sfx: [['page', 0.9]] },
                    sandbox: { act: 'cycle', cycle: ['castle', 'flat'], sfx: [['bloop', 0.9]], lines: { castle: 'play_sand' } },
                    bucket: { act: 'wiggle', sfx: [['bloop', 0.9]], then: { thing: 'sandbox', alt: 'castle' } },
                    shovel: { act: 'splash', particles: 'sand', from: [0.5, 0.3], sfx: [['page', 1.3]] },
                    pal1: { ...PAL_HI }
                }
            },
            {   // 看小動物：學校養的是兔子、羊、雞（使用者說的）。卡片裡沒有羊和雞，所以沒有叫聲，用木頭聲；三樣吃的各餵一隻
                id: 'pets', hi: 'pets_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    bunny: { act: 'hop', sfx: [['bloop', 1.4]] },
                    sheep: { act: 'bounce', sfx: [['bloop', 0.75], ['bloop', 0.7, 0.18]] },
                    chicken: { act: 'hop', height: 0.3, sfx: [['tap', 1.9], ['tap', 2.1, 0.12], ['tap', 1.9, 0.24]] },
                    carrot: { act: 'feed', target: 'bunny', sfx: [['chew', 1, 0.45]], line: 'pets_carrot' },
                    grass: { act: 'feed', target: 'sheep', sfx: [['chew', 0.85, 0.45]], line: 'pets_grass' },
                    corn: { act: 'feed', target: 'chicken', sfx: [['chew', 1.3, 0.45]], line: 'pets_corn' }
                }
            },
            {   // 午睡（安靜的地方）：立燈關燈、小夜燈發光、窗簾拉上
                id: 'nap', hi: 'nap_hi', quiet: true,
                things: {
                    bear: { act: 'bounce', amount: 0.5, stars: 2, from: [0.2, 1], sfx: [['bloop', 0.6]], line: 'nap_bear' },
                    pal1: { act: 'bounce', amount: 0.5, stars: 1, from: [0.2, 1], sfx: [['bloop', 0.8]] },      // 睡著的同學：不叫名字
                    lamp: { act: 'dim', sfx: [['tap', 0.8]] },
                    nightlight: { act: 'bounce', glow: true, sfx: [['bloop', 1.2]] },
                    curtain: { act: 'toggle', sfx: [['page', 0.7]] },
                    pillow: { act: 'bounce', sfx: [['bloop', 0.7]] }
                }
            },
            {   // 吃點心：午睡起來之後（使用者說的）。小熊和兔子坐在小椅子上（使用者說吃飯要有坐在椅子上的感覺）。水果吃掉過一下補回來、餐巾飛去小熊嘴邊擦一下再回來
                id: 'snack', hi: 'snack_hi',
                things: {
                    bear: { act: 'wiggle', sfx: [['bloop', 1.2]] },          // 兩個小朋友坐在椅子上：點了坐著晃一下，不跳（椅子畫在同一張圖裡，跳的話椅子會跟著飛）
                    teacher: { act: 'wave', sfx: WAVE },
                    pal1: { act: 'wiggle', sfx: [['bloop', 1.5]], lead: PAL_HI.lead, line: PAL_HI.line },   // 坐在小椅子上的同學：晃一下，小熊叫名字打招呼
                    rice: { act: 'feed', target: 'bear', at: [0.5, 0.61], sfx: [['chew', 1, 0.45]], line: 'snack_rice' },          // 餐車上的飯、麵、菜：點了飛去給小熊吃，過一下從餐車上冒回來
                    noodle: { act: 'feed', target: 'bear', at: [0.5, 0.61], sfx: [['chew', 1.15, 0.45]], line: 'snack_noodle' },
                    veg: { act: 'feed', target: 'bear', at: [0.5, 0.61], sfx: [['chew', 0.9, 0.45]], line: 'snack_veg' },
                    fruit: { act: 'eat', refill: 3, sfx: [['chew', 1]], say: 'prompt_yummy' },
                    milk: { act: 'wiggle', sfx: [['bloop', 0.8], ['bloop', 0.8, 0.2], ['bloop', 0.8, 0.4]], line: 'snack_milk' },
                    napkin: { act: 'feed', target: 'bear', keep: true, at: [0.5, 0.61], sfx: [['page', 1.4]], line: 'snack_napkin' }
                }
            },
            {   // 放學：爸爸來接
                id: 'pickup', hi: 'pickup_hi',
                things: {
                    dad: { act: 'lean', with: 'bear', sfx: [['bloop', 0.9]], line: 'pickup_dad' },
                    bear: { act: 'hop', sfx: [['bloop', 1.2]], line: 'pickup_bear' },
                    teacher: { act: 'wave', sfx: WAVE },
                    pal1: { ...PAL_BYE },
                    pal2: { ...PAL_BYE },
                    pal3: { ...PAL_BYE },
                    bus: { act: 'bounce', sfx: [['tap', 0.7], ['tap', 0.7, 0.25]] }
                }
            }
        ]
    },
    {
        // 去公園（2026-12-12）：池塘 → 大草地 → 小徑與噴水池。沒有溜滑梯、鞦韆、沙坑（那些在幼稚園的操場）。
        id: 'park', color: Colors.Lime, tile: 'tile_park', talker: 'bear',
        places: [
            {   // 遊戲場（2026-12-13，使用者給的照片：台灣的特色公園）：小山丘上的瞭望塔、綠色的管狀溜滑梯、寬的磨石子滑梯、沙坑。
                // 溜滑梯是真的滑下來（slide）：點管子的出口＝小熊跳上塔、鑽進管子（看不到）、從出口溜出來；點寬滑梯＝從上面溜到底，爸爸在旁邊
                id: 'playground', hi: 'playground_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'wave', with: 'bear', sfx: WAVE },
                    mom: { act: 'wave', sfx: WAVE },
                    tower: { act: 'visit', style: 'hop', offset: [0, 0.02], sfx: [['bloop', 1.0], ['bloop', 1.4, 0.6]], line: 'playground_tower' },
                    tube: {
                        act: 'slide', path: [['tower', 0.5, 0.02], ['tower', 0.06, 0.2], [0.5, 0.2], [0.3, -0.35]], hide: [1, 2], time: 1.5,   // 塔上 → 鑽進管子 → 從出口那一圈的中間冒出來 → 滑到圈前面的沙地上
                        sfx: [['bloop', 1.0], ['page', 0.8, 1.0], ['page', 1.2, 1.5], ['bloop', 1.6, 2.4]], line: 'playground_tube'
                    },
                    slide: {
                        act: 'slide', path: [[0.4, 0.8], [0.335, 0.07]], time: 0.9, with: 'dad',   // 走左邊那一道（中間是分隔的那一條，不是滑道）
                        sfx: [['bloop', 1.0], ['page', 1.3, 1.0], ['bloop', 1.5, 1.9]], line: 'playground_slide'
                    },
                    sandbox: { act: 'cycle', cycle: ['castle', 'flat'], sfx: [['bloop', 0.9]], lines: { castle: 'playground_sand' } },
                    bucket: { act: 'wiggle', sfx: [['bloop', 0.9]], then: { thing: 'sandbox', alt: 'castle' } }
                }
            },
            {   // 池塘：餵鴨子（一小杯飼料，不是麵包）、烏龜縮進殼裡、青蛙跳到另一片荷葉（點青蛙）、魚跳出水面
                id: 'pond', hi: 'pond_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'lean', with: 'bear', sfx: [['bloop', 0.7]] },
                    mom: { act: 'wave', sfx: WAVE },
                    ducks: { act: 'hop', height: 0.3, card: 'animal_duck' },
                    feed: { act: 'feed', target: 'ducks', at: [0.45, 0.45], sfx: [['chew', 1.3, 0.45]], line: 'pond_feed' },
                    turtle: { act: 'toggle', sfx: [['tap', 0.8]], lines: { on: 'pond_turtle' } },
                    // 點青蛙＝跳到另一片荷葉再跳回來（原本要點那片荷葉；荷葉降成佈景，免得點青蛙沒反應、點旁邊的葉子牠才跳）
                    frog: { act: 'visit', who: 'frog', target: 'lilypad', style: 'hop', offset: [0.12, 0.2], sfx: [['bloop', 1.7], ['bloop', 1.4, 0.6]] },
                    lilypad: { still: true },
                    fish: { act: 'splash', particles: 'drops', from: [0.5, 0.25], sfx: [['bloop', 1.9], ['bloop', 1.5, 0.15]], card: 'animal_fish' }
                }
            },
            {   // 大草地：風箏、吹泡泡、野餐、小狗追球
                id: 'meadow', hi: 'meadow_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'wave', with: 'bear', sfx: WAVE },
                    mom: { act: 'wave', sfx: WAVE },
                    kite: { act: 'fly', pivot: 'center', height: 0.3, sway: 8, hold: 0.9, sfx: [['page', 1.6], ['page', 1.3, 0.5]], line: 'meadow_kite' },
                    bubbles: {
                        act: 'wiggle', sfx: [['bloop', 1.8], ['bloop', 2.1, 0.2], ['bloop', 1.6, 0.4]], line: 'meadow_bubble',
                        bits: { art: 'ambient/ambient_bubble', n: 6, from: [0.72, 0.95], size: 54, vx: 60, vy: 110, life: 1.8 }
                    },
                    picnic: { act: 'eat', refill: 3, sfx: [['chew', 1]], say: 'prompt_yummy' },
                    dog: { act: 'hop', height: 0.35, card: 'animal_dog' },
                    ball: { act: 'visit', who: 'dog', style: 'hop', offset: [-0.9, 0], sfx: [['tap', 1.4], ['tap', 1.1, 0.6]] }
                }
            },
            {   // 小徑與噴水池：散步、看噴水池、小鳥飛起來、樹葉飄下來；點爸爸＝今天的收尾那一句
                id: 'path', hi: 'path_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'lean', with: 'bear', sfx: [['bloop', 0.7]], line: 'path_home' },
                    mom: { act: 'wave', sfx: WAVE },
                    fountain: { act: 'splash', particles: 'drops', count: 8, from: [0.5, 0.92], sfx: [['bloop', 1.6], ['bloop', 1.9, 0.15], ['bloop', 1.4, 0.3]], line: 'path_fountain' },
                    birds: { act: 'fly', height: 1.3, sway: 5, hold: 0.5, card: 'animal_bird' },
                    tree: {
                        act: 'wiggle', sfx: [['page', 1.1], ['page', 1.4, 0.25]], bend: TREE_BEND, idleAmp: 0.45,
                        bits: { art: 'care/care_leaf', n: 6, from: [0.5, 0.7], size: 60, vx: 90, vy: -60, spin: 160, life: 2 }
                    },
                    flowers: { still: true, act: 'wiggle', sfx: [['page', 1.5]] },        // 佈景
                    bench: { act: 'visit', style: 'hop', offset: [0, 0.45], sfx: [['bloop', 1.0], ['bloop', 1.4, 0.6]] }
                }
            }
        ]
    },
    {
        // 去博物館（2026-12-13）：恐龍館。入口 → 恐龍廳 → 發現室。陪的大人是爸爸。
        // 沒有恐龍的叫聲（沒有錄音，也不想嚇到小孩）：骨架和展品用低音的木頭聲。
        id: 'museum', color: Colors.Lavender, tile: 'tile_museum', talker: 'bear',
        places: [
            {   // 入口：買票、掛書包、紀念品攤的小恐龍玩具（飛過來碰一下小熊再回去）、海報、跟著腳印地墊走
                id: 'lobby', hi: 'lobby_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'lean', with: 'bear', sfx: [['bloop', 0.7]] },
                    mom: { act: 'wave', sfx: WAVE },
                    booth: { act: 'bounce', sfx: [['door', 1.2], ['tap', 1.7, 0.25]], line: 'lobby_ticket' },
                    hook: { act: 'toggle', sfx: [['tap', 1.3]] },
                    poster: { still: true, act: 'wiggle', pivot: 'center', sfx: [['page', 1.2]] },        // 佈景
                    toy: { act: 'feed', target: 'bear', keep: true, at: [0.5, 0.4], sfx: [['bloop', 1.6], ['bloop', 1.9, 0.5]] },
                    prints: { act: 'visit', style: 'hop', offset: [0, 0.35], sfx: [['bloop', 1.0], ['bloop', 1.4, 0.6]] }
                }
            },
            {   // 恐龍廳：大骨架、吊著的翼龍、展示櫃的燈、恐龍蛋（蛋 → 裂開 → 小恐龍探頭 → 蛋）。
                // 絨繩是整個情境裡唯一的「用看的」：點了小熊把手背到後面、說牠自己怎麼做，不是叫小孩不可以摸
                id: 'hall', hi: 'hall_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'wave', with: 'bear', sfx: WAVE },
                    mom: { act: 'wave', sfx: WAVE },
                    skeleton: { act: 'wiggle', sfx: [['door', 0.5], ['tap', 0.5, 0.22], ['tap', 0.45, 0.44]], line: 'hall_big' },
                    ptero: { still: true, act: 'wiggle', long: true, pivot: 'center', sfx: [['page', 0.8], ['page', 0.8, 0.5]] },        // 佈景
                    case: { act: 'toggle', glow: true, sfx: [['tap', 1.4]] },
                    egg: { act: 'cycle', cycle: ['crack', 'baby'], sfx: [['tap', 1.8]], lines: { baby: 'hall_egg' } },
                    rope: { act: 'wiggle', face: 'behind', sfx: [['bloop', 0.9]], line: 'hall_look' }
                }
            },
            {   // 發現室（這裡的東西可以摸）：挖化石（沙 → 露出骨頭 → 挖到了）、拼骨頭（點三下拼好）、探險帽（戴上／掛回去）、放大鏡、小隧道；
                // 點爸爸＝今天的收尾那一句
                id: 'lab', hi: 'lab_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'lean', with: 'bear', sfx: [['bloop', 0.7]], line: 'lab_home' },
                    mom: { act: 'wave', sfx: WAVE },
                    dig: { act: 'cycle', cycle: ['bone', 'fossil'], sfx: [['page', 1.3], ['page', 1.5, 0.15]], lines: { fossil: 'lab_dig' } },
                    bones: { act: 'cycle', cycle: ['one', 'two', 'done'], sfx: [['tap', 1.2]], lines: { done: 'lab_bones' } },
                    hat: { act: 'toggle', sfx: [['bloop', 1.3]], lines: { on: 'lab_hat' }, then: { thing: 'bear', alt: 'hat', follow: true } },
                    lens: { act: 'toggle', sfx: [['bloop', 1.7]] },
                    tunnel: { act: 'visit', style: 'hop', offset: [-0.12, 0.05], sfx: [['bloop', 1.0], ['bloop', 1.4, 0.6]] }
                }
            }
        ]
    },
    {
        // 玩滑步車（2026-12-13）：家門口 → 人行道 → 路口 → 公園。爸爸全程在旁邊。
        // 放進去的五件事（使用者定的）：戴安全帽、騎在人行道上、到路口停下來、紅燈等綠燈、爸爸陪著過馬路（畫面上沒有畫牽手，台詞是「爸爸陪著我」）。
        // 都是小熊講牠自己怎麼做，不對小孩下指令；紅燈時點牠不是「不行」，是牠自己說要等。
        id: 'bike', color: Colors.Sun, tile: 'tile_bike', talker: 'bear',
        places: [
            {   // 家門口：凳子上的安全帽點了戴到小熊頭上（再點放回去）、滑步車的鈴鐺、門開關、信箱
                id: 'home', hi: 'home_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'lean', with: 'bear', sfx: [['bloop', 0.7]] },
                    mom: { act: 'wave', sfx: WAVE },
                    helmet: { act: 'toggle', sfx: [['bloop', 1.3]], lines: { on: 'home_helmet' }, then: { thing: 'bear', alt: 'helmet', follow: true } },
                    bike: { act: 'wiggle', sfx: BELL },
                    door: { act: 'toggle', sfx: [['door', 1.1]] },
                    mailbox: { act: 'bounce', sfx: [['door', 1.3]] }
                }
            },
            {   // 人行道：點小熊（或爸爸）＝往前騎一小段到貓那裡再回來，爸爸跟在旁邊
                id: 'walk', hi: 'walk_hi',
                things: {
                    bear: { act: 'visit', target: 'cat', offset: [-1.5, 0], style: 'walk', time: 1.3, with: 'dad', sfx: BELL, line: 'walk_ride' },
                    dad: { same: 'bear' },
                    mom: { act: 'wave', sfx: WAVE },
                    cat: { act: 'turn', sfx: [['page', 1.2]], card: 'animal_cat' },
                    flowers: { act: 'wiggle', sfx: [['page', 1.5]] },
                    butterfly: { act: 'fly', pivot: 'center', height: 0.5, sway: 10, hold: 0.6, sfx: [['page', 1.8], ['page', 2.0, 0.4]] },
                    tree: {
                        act: 'wiggle', long: true, sfx: [['page', 0.9], ['page', 1.0, 0.3]], bend: TREE_BEND, idleAmp: 0.45,
                        bits: { art: 'care/care_leaf', n: 6, from: [0.5, 0.7], size: 60, vx: 90, vy: -60, spin: 160, life: 2, tint: 0xF7A8C4 }
                    }
                }
            },
            {   // 路口：紅綠燈原本是紅燈。點它＝按行人按鈕：彈一下、出一聲，過 4 秒才自己變綠（2026-12-13 改的：以前一點就綠，
                // 「等」的時間是零）；綠燈放著 10 秒沒人過馬路就自己變回紅的。紅燈時點小熊，牠說「紅燈，我們等一下」、不走；
                // 綠燈時點牠，爸爸和牠一起走斑馬線到對面再回來，回來之後燈變回紅的（過馬路的時候燈不會自己變）
                id: 'cross', hi: 'cross_hi',
                things: {
                    light: { act: 'toggle', wait: 4, back: 10, sfx: [['tap', 1.5]], lines: { on: 'cross_green', off: 'cross_red' } },
                    bear: {
                        act: 'bounce', sfx: [['bloop', 0.8]], line: 'cross_wait',
                        when: {
                            light: {
                                on: {
                                    act: 'visit', target: 'light', offset: [1.5, -0.03], style: 'walk', time: 1.8, with: 'dad',
                                    sfx: [['bloop', 1.0], ['bloop', 1.3, 0.5]], line: 'cross_go', then: { thing: 'light', alt: null }
                                }
                            }
                        }
                    },
                    dad: { same: 'bear' },
                    mom: { act: 'wave', sfx: WAVE },
                    car: { act: 'bounce', card: 'vehicle_car' },
                    birds: { act: 'fly', height: 1.1, sway: 5, hold: 0.5, card: 'animal_bird' },
                    flowers: { act: 'wiggle', sfx: [['page', 1.5]] }
                }
            },
            {   // 公園：車停好了。長椅點了＝把安全帽拿下來放在上面（再點戴回去）、水壺飛到嘴邊喝一口；
                // 點爸爸＝今天的收尾那一句
                id: 'park', hi: 'park_hi',
                things: {
                    bear: { act: 'hop', sfx: [['bloop', 1.2]] },
                    dad: { act: 'lean', with: 'bear', sfx: [['bloop', 0.7]], line: 'park_home' },
                    mom: { act: 'wave', sfx: WAVE },
                    bike: { act: 'wiggle', sfx: BELL },
                    bench: { act: 'toggle', sfx: [['bloop', 1.3]], lines: { on: 'park_helmet' }, then: { thing: 'bear', alt: 'bare', follow: true } },
                    bottle: { act: 'feed', target: 'bear', keep: true, at: [0.5, 0.42], sfx: [['bloop', 1.6], ['bloop', 1.9, 0.5]], line: 'park_water' },
                    ball: { act: 'bounce', sfx: [['bloop', 1.1]] }
                }
            }
        ]
    }
];
