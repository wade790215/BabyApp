// 小熊的家（首頁的場景，2026-12-14）。東西在哪、多大、誰在前面是工具算的（modules/age2-4/routinerig.js 的 home：python tools/paper-scenes.py home living），
// 這裡只寫「點了怎樣」。畫面那支 shell/home.js 裡沒有任何一件家具的名字。欄位的名字盡量跟 modules/age2-4/routines.js 一樣，之後好合併。
//
// 一樣東西：
//   go     入口：要開的畫面（arg 是開的時候帶的參數）。有 go 的才是入口：小熊走過去、家具晃一下、畫面往它拉近、進那個畫面；
//          從那個畫面回首頁時，會從同一件家具拉遠出來。那個畫面還沒做的話，家具只會彈一下
//   stand  小熊走過去站在哪：以這件家具的寬為單位，從家具中心往右多少（負的＝左邊）。畫面會把它夾在場景的 0.2～0.8
//   label  「顯示文字」開著時那條名稱的字串鍵；labelAt [u, v]＝名稱放在家具圖的哪裡（圖的比例，左下是 0,0；預設 [0.5, 0.08]）
//   act    小東西點了做什麼：
//            'toggle'  換成 alt 那張圖，再點換回來；有 back 的話過 back 秒自己換回來
//            'cycle'   照 cycle 的順序一張一張換，最後回到原本那張
//            'roll'    滾到小熊腳邊，小熊開心一下，再滾回來（reach＝只滾這麼遠就回頭，0～1）
//            沒寫      彈一下
//   pivot  'center'＝這一樣繞著自己的中心動（會滾的東西）；預設是底邊中間
//   sfx    [[音效名, 音高, 延遲秒], …]（VoiceService.playEffect）；card＝放那張卡的叫聲（小熊正在講話就改成一聲木頭聲）
//   stars  冒幾顆星星（from [u, v]＝從圖的哪裡冒，預設頭頂）
//   still  true＝佈景：站在場景上、不接點擊（能點的東西太多的時候，照這個順序降：畫框 → 咕咕鐘 → 盆栽）
//   room   通到另一間（跟 go 二選一）：小熊走過去、畫面往它拉近，在幕後面換成那一間；arrive＝到了那一間從哪一樣東西拉遠出來、
//          小熊站在它旁邊（例如客廳的門 → 家門口那一頁小熊家的門）。那一間還沒畫的話只會彈一下
//   zoom   拉近到幾倍（預設 1.8）。門、建築要拉到整個門口塞滿畫面，給 2～2.6
//   veil   拉近的最後蓋上的顏色（'#rrggbb'）＝目的地第一眼看到的主色（天空、牆）。沒寫：go 的用 App 的背景色，room 的用那一間的 tint
//   opens  { id, alt }：小熊要從這裡進出的時候，另一樣東西（一扇門）換成 alt 那張圖；從這裡出來之後過一下自己關上
//   say    點了小熊說的一句（完整的台詞鍵）；lead＝念在 say 前面的（一個或一串完整的台詞鍵），'{who}' 換成這個位置這次站的人——
//          位置表那一片有 cast（每次來換人站，工具 shots.js 的 cast）才有 who；這次沒有人站的位置整個藏起來、點不到
//   bear   'wave'＝點了小熊也揮一下手
//   act    另外還有 'wave'：整個人左右擺幾下
//   act    2026-12-15 多的：'fly'（飛起來、在上面飄一下再回來；rise＝飛多高，自己的高的幾倍，預設 1）、'hop'（原地跳 hops 下，預設 2）、
//          'spin'（繞自己轉 turns 圈，預設 2；要寫 pivot: 'center'）、'visit'（跑到小熊腳邊再跑回來；faces＝圖朝哪邊，1 右、-1 左，寫了才會轉身）
//   idle   沒事的時候自己動（不用點；家長設定的「會動的背景」關掉就不動）。idleAmp＝幅度的倍數（預設 1）
//            'sway' 左右輕輕搖（花、氣球）、'breathe' 一呼一吸（人和動物）、'float' 飄（風箏）、'flutter' 飄＋拍翅膀（蝴蝶）、
//            'hop' 偶爾跳一小下（小鳥）、'turn' 慢慢轉（風車）、'rumble' 引擎的小抖動（機械）、'drift' 慢慢左右飄（雲）
//   bend   2026-12-24：'sway' 改成「底不動、越上面彎越多」（整張圖當一片、直著放一條骨鏈，core/bend.js）。只適合窄的、一根往上長的；有骨架（位置表的 doll）的不用寫。
//            { joints: [離底邊幾成高, …]（由下往上，兩道＝三節；最底下那一節不動）, band＝每道關節前後平滑過渡多長（圖高的幾成，預設 0.14） }。
//            比例是照原本那張圖量的；換成 alt 那張（盆栽開花）時照兩張的高換算，關節離底邊的實際高度不變。網址加 ?noskel＝這一次不用，回到整張轉
//   show   有家裡自己的圖的時候，點了改成放大一張給小孩看（沒有圖就照 act）：'drawings' 小孩最近的三張畫（core/gallery.js）、
//          'family' 家人卡的照片，念那個人打招呼。wall＝[左, 下, 右, 上]：現在那張也掛在圖上的這一塊（圖的比例）
//   comeFrom  來到這一間的時候從旁邊移進來：從場景寬的幾倍遠（負的＝左邊）；bob: true＝邊走邊上下晃；time＝走幾秒；
//             comeChance（0～1，預設 1）＝這一次要不要走進來（不走進來就是已經站在那裡）
//
// 一間房：
//   tint    這一間的主色（牆或天空）：換進這一間、回到這一間的時候，幕用這個顏色
//   arrows  { left: 房間, right: 房間 }：左下、右下的箭頭走到哪一間（沒寫就沒有那顆；那一間還沒畫也不出現）。
//   events  回到這一間的時候可能發生的小事件（下面 HomeEvents 的鍵）
//   icon    別間的箭頭通到這一間的時候，箭頭上畫這一間的哪一樣東西（things 的 id）——小孩看圖知道那一邊去哪裡。沒寫＝只有箭頭
//   crowd   [最少, 最多]：有 cast 的位置每次來幾個站人（沒寫＝每個位置都站）。挑了誰只放在記憶體
//
// 這些東西的狀態（晚上、花開了、換了哪張畫）只放在記憶體：App 開著的時候回客廳還是原樣，重開就回到原本的樣子。什麼都不存、不計數。
//
// 加一個入口：工具那邊 tools/paper-scenes/shots.js 的 home 在某一間畫出那樣東西，這裡那一間加一筆 go。
// 加一間房：HomeRooms 再加一筆（位置表是 RoutineRig.home[房間的 id]），再從別間用 room 或 arrows 通過去。第一筆是開機的那一間。
// 每個玩法的回家鈕都是 app.goHome()：首頁記得是從哪一間的哪一樣出去的；沒記到的（?show= 直接跳）用 shell/home.js 的 findEntrance 照這張表找。
// 揮手的聲音（跟 modules/age2-4/routines.js 的一樣；這裡自己一份，不 import 那支）
const WAVE = [['tap', 1.6], ['tap', 1.6, 0.3]];

export const HomeRooms = [
    {
        id: 'living',
        tint: '#fdeed8',
        arrows: { left: 'bedroom', right: 'playroom' },
        things: {
            // 入口。stand 是對著畫面調的：小熊站在那裡的時候，身體不要蓋住隔壁那件家具的正中間
            // （牠站在家具旁邊的那一兩秒，點牠是牠自己接，後面的家具點不到）
            door:      { room: 'front', arrive: 'house', stand: 0.46, label: 'home_door', zoom: 2.6, sfx: [['door', 1]] },   // 出門：到家門口
            wardrobe:  { go: 'dress',    stand: 0.75,  label: 'dress',     sfx: [['door', 1.2]] },
            bookshelf: { go: 'deckpick', stand: -1.15, label: 'cards',     zoom: 2.2, veil: '#fbefe0', sfx: [['page', 1]] },   // 站遠一點：正前面是畫架，會擋住牠大半
            toybox:    { go: 'touch',    stand: 0.5,   label: 'touch',     sfx: [['bloop', 1]] },
            xylophone: { go: 'song',     stand: 0.4,   label: 'songs',     sfx: [['tap', 1], ['tap', 1.26, 0.12], ['tap', 1.5, 0.24]] },
            easel:     { go: 'paint',    stand: -0.75, label: 'paint',     sfx: [['tap', 1.3]] },
            // 咕咕鐘（2026-12-16 從小玩具改成入口）＝小熊問時間（What's the time, Mr. Wolf?）：走到鐘下面，小鳥跑出來叫一聲（opens＋card），再拉近到草地
            clock:     { go: 'wolf',     stand: 0.67,  label: 'wolf',      zoom: 2.4, veil: '#d5ecc0', opens: { id: 'clock', alt: 'out' }, card: 'animal_bird', sfx: [['tap', 1.6], ['tap', 1.3, 0.18]] },
            // 點了會變的小東西（不通到別的畫面）
            window:    { act: 'toggle', alt: 'night', sfx: [['page', 0.8]] },
            frame:     { act: 'cycle', cycle: ['star', 'fish'], sfx: [['page', 1.2]], show: 'drawings', wall: [0.08, 0.1, 0.92, 0.9] },
            plant:     { act: 'toggle', alt: 'bloom', sfx: [['bloop', 1.4]], stars: 2, idle: 'sway', idleAmp: 0.6, bend: { joints: [0.5, 0.75] } },   // 第一道在盆口上面一點：盆子不動
            ball:      { act: 'roll', pivot: 'center', sfx: [['bloop', 0.8]] }
        },
        events: ['clock', 'ball', 'wave', 'sparkle']   // 回到這間的時候可能發生的小事件（下面 HomeEvents 的鍵）
    },
    {
        // 遊戲間：從客廳右下的箭頭走過來。九樣東西都是入口（2026-12-15 多了積木），沒有小東西（已經十樣能點的了）。
        // veil 是那個畫面第一眼的主色：洗澡是浴室的牆；其他幾個玩法的底就是 App 的背景色，不用寫
        id: 'playroom',
        tint: '#e3f3ea',
        arrows: { left: 'living' },
        things: {
            bathdoor: { go: 'care', arg: 'bath', stand: 0.4,  label: 'care_bath', zoom: 2.2, veil: '#fff6dc', sfx: [['bloop', 1.2]] },
            abacus:   { go: 'count',  stand: 0.7,   label: 'count',  sfx: [['tap', 1], ['tap', 1.12, 0.1], ['tap', 1.26, 0.2]] },
            cards:    { go: 'match',  stand: -0.3,  label: 'match',  labelAt: [0.5, -0.12], sfx: [['page', 1.1]] },
            table:    { go: 'feed',   stand: -0.75, label: 'feed',   sfx: [['chew', 1]] },
            lens:     { go: 'find',   stand: 0.66,  label: 'find',   sfx: [['tap', 1.4]] },
            jigsaw:   { go: 'puzzle', stand: 0.6,   label: 'puzzle', sfx: [['tap', 0.9]] },
            blocks:   { go: 'blocks', stand: 0.55,  label: 'blocks', zoom: 2.2, veil: '#e3f3ea', sfx: [['tap', 0.95], ['tap', 1.1, 0.12]] },   // 疊積木：veil＝那一角的牆（就是這一間的牆）
            baskets:  { go: 'sort',   stand: -0.6,  label: 'sort',   sfx: [['bloop', 1]] },
            picnic:   { go: 'listen', stand: -0.9,  label: 'listen', sfx: [['page', 0.9]] }
        },
        events: ['wave', 'beads']
    },
    {
        // 臥室（2026-12-23，3～4 歲的四個新玩法；規格 docs/specs/2026-12-23-三到四歲擴充.md 第 5 節）：從客廳左下的箭頭走過來。
        // 四個入口：立著的鏡子＝心情、小書架上攤開的圖畫書＝排一排、小桌上蓋著的卡＝翻翻牌、牆上的串珠＝接接看。
        // 心情還沒做（要等語音）：那之前點了只彈一下（畫面不在＝還沒做）。另外兩樣點了只是好玩：夜燈、小兔娃娃。
        id: 'bedroom',
        tint: '#efe7f7',
        arrows: { right: 'living' },
        things: {
            mirror:     { go: 'feelings', stand: 0.7,   label: 'feelings', sfx: [['bloop', 1.3]] },
            storybook:  { go: 'sequence', stand: 0.75,  label: 'sequence', sfx: [['page', 1]] },
            memory:     { go: 'memory',   stand: -0.6,  label: 'memory',   sfx: [['page', 1.2], ['page', 1.35, 0.12]] },
            beads:      { go: 'pattern',  stand: -0.55, label: 'pattern',  labelAt: [0.5, -0.12], sfx: [['tap', 1.2], ['tap', 1.5, 0.12], ['tap', 1.2, 0.24]] },
            // 點了只是好玩的
            nightlight: { act: 'toggle', alt: 'on', sfx: [['bloop', 1.6]] },
            bunny:      { act: 'wiggle', idle: 'breathe', sfx: [['bloop', 1.4]] }
        },
        events: ['wave', 'nightlight', 'bunny']
    },
    // ---------- 戶外：六頁排成一條路（2026-12-14；使用者看了兩景的版本說每個地方要各自一頁、可以左右切換）----------
    // 家門口 → 幼稚園 → 商店街 → 公園 → 博物館 → 工地。左下、右下的箭頭換頁；2026-12-15 起接成一圈（工地往右回家門口）。
    // veil＝進去之後第一眼的主色（房間的牆、幼稚園的院子、人行道、草地、工地的天空），拉近到底蓋上它，換畫面才不會跳。
    // stand 是對著畫面調的：每一頁的主角都比小熊高，蓋不到它的正中間；要避開的是前排那幾樣小東西。
    {
        // 家門口：從客廳的門走出來到這裡（不是用箭頭）；點房子＝回家。
        // 戶外六頁是一圈（2026-12-15 使用者要的：出門口也可以往左）：家門口往左是工地、工地往右回到家門口，順序還是原本那一條路。
        id: 'front',
        tint: '#cdeafa',
        icon: 'house',
        arrows: { left: 'site', right: 'school' },
        things: {
            house:     { room: 'living', arrive: 'door', opens: { id: 'housedoor', alt: 'on' }, stand: 0.02, label: 'home_house', zoom: 2.2, sfx: [['door', 1]] },
            housedoor: { still: true },                       // 家的門：一片單獨的圖，小熊進出的時候換成開著的那張
            bike:      { go: 'routine', arg: 'bike', stand: -0.72, label: 'routine_bike', veil: '#f8eedb', sfx: [['tap', 1.5], ['tap', 1.5, 0.14]] },
            // 點了只是好玩的
            mailbox:   { act: 'toggle', alt: 'on', back: 2.5, sfx: [['door', 1.5]], show: 'family' },   // 一封信露出來，過一下自己收回去；有家人照片的時候信裡是家人
            cat:       { card: 'animal_cat', act: 'wave', idle: 'breathe' },
            flowers:   { act: 'wiggle', idle: 'sway', stars: 2, sfx: [['bloop', 1.5]] },     // 每朵各自搖（位置表的 doll）
            butterfly: { act: 'fly', rise: 0.8, idle: 'flutter', sfx: [['bloop', 1.8]] },
            cloud:     { still: true, idle: 'drift' }
        },
        events: ['wave', 'cat', 'butterfly', 'flowers', 'letter']
    },
    {
        // 幼稚園：一整棟學校。門口每次來隨機站兩三個同學（三個位置各有自己的池子，十五個同學都有地方站），有的從旁邊走進來；
        // 點同學＝牠揮手、小熊說「名字｜你好！」；大象老師一直都在，點了小熊說「老師早！」。同學只在這一頁，不會跟進校門。
        id: 'school',
        tint: '#cdeafa',
        icon: 'kinder',
        arrows: { left: 'front', right: 'shops' },
        crowd: [2, 3],
        things: {
            kinder:  { go: 'routine', arg: 'kindergarten', stand: 0.1, label: 'routine_kindergarten', zoom: 2.0, veil: '#fbeccb', sfx: [['tap', 1], ['tap', 1.26, 0.12]] },
            teacher: { act: 'wave', say: 'routine_kindergarten_gate_teacher', bear: 'wave', sfx: WAVE, idle: 'breathe' },
            pal1:    { act: 'wave', lead: 'classmate_{who}', say: 'routine_kindergarten_friend_hi', bear: 'wave', sfx: WAVE, comeFrom: -0.3, bob: true, comeChance: 0.6, idle: 'breathe' },
            pal2:    { act: 'wave', lead: 'classmate_{who}', say: 'routine_kindergarten_friend_hi', bear: 'wave', sfx: WAVE, comeFrom: 0.42, bob: true, comeChance: 0.6, idle: 'breathe' },
            pal3:    { act: 'wave', lead: 'classmate_{who}', say: 'routine_kindergarten_friend_hi', bear: 'wave', sfx: WAVE, idle: 'breathe' },
            // 點了只是好玩的（前排站滿了人，這兩樣在學校兩邊的天空）
            balloons:  { act: 'fly', rise: 0.45, hold: 0.5, idle: 'sway', sfx: [['bloop', 1.1]] },
            butterfly: { act: 'fly', rise: 0.6, idle: 'flutter', sfx: [['bloop', 1.8]] },
            cloud:     { still: true, idle: 'drift' }
        },
        events: ['wave', 'teacher', 'pal1', 'pal2', 'pal3', 'balloons', 'butterfly']
    },
    {
        // 商店街：診所、牙醫、理髮店、水果店（四間都是入口）。
        id: 'shops',
        tint: '#cdeafa',
        icon: 'fruit',
        arrows: { left: 'school', right: 'park' },
        things: {
            clinic:  { go: 'care', arg: 'doctor',  stand: 0,    label: 'care_doctor',  zoom: 2.4, veil: '#eef6e6', sfx: [['door', 1.2]] },
            dentist: { go: 'care', arg: 'dentist', stand: 0,    label: 'care_dentist', zoom: 2.4, veil: '#eaf4fb', sfx: [['door', 1.2]] },
            barber:  { go: 'care', arg: 'hair',    stand: 0,    label: 'care_hair',    zoom: 2.4, veil: '#f6ecf8', sfx: [['door', 1.2]] },
            fruit:   { go: 'shop', arg: 'fruit',   stand: 0,    label: 'shop_fruit',   zoom: 2.4, veil: '#fff3dc', sfx: [['door', 1.2]] },
            // 點了只是好玩的
            pinwheel: { act: 'spin', pivot: 'center', idle: 'turn', sfx: [['page', 1.4]] },       // 風車：自己慢慢轉，點了轉很快
            balloons: { act: 'fly', rise: 0.2, hold: 0.5, idle: 'sway', idleAmp: 0.7, sfx: [['bloop', 1.1]] },
            cloud:    { still: true, idle: 'drift' }
        },
        events: ['wave', 'pinwheel', 'balloons']
    },
    {
        // 公園：整個公園的入口。
        id: 'park',
        tint: '#cdeafa',
        icon: 'park',
        arrows: { left: 'shops', right: 'museum' },
        things: {
            park:  { go: 'routine', arg: 'park', stand: 0, label: 'routine_park', zoom: 2.0, veil: '#d5ecc0', sfx: [['bloop', 1.2]] },
            // 點了只是好玩的
            dog:   { card: 'animal_dog', act: 'visit', faces: 1, idle: 'breathe' },                // 跑到小熊旁邊再跑回去
            birds: { card: 'animal_bird', act: 'fly', rise: 1.1, idle: 'hop' },
            kite:  { act: 'fly', rise: 0.3, hold: 0.9, idle: 'float', sfx: [['page', 1.3]] },
            ball:  { act: 'roll', pivot: 'center', sfx: [['bloop', 0.8]] },
            cloud: { still: true, idle: 'drift' }
        },
        events: ['wave', 'dog', 'birds', 'ball', 'kite']
    },
    {
        // 博物館：一整棟。門口的小恐龍點了只是好玩（沒有恐龍的叫聲，用低音的木頭聲）。
        id: 'museum',
        tint: '#cdeafa',
        icon: 'museum',
        arrows: { left: 'park', right: 'site' },
        things: {
            museum: { go: 'routine', arg: 'museum', stand: 0, label: 'routine_museum', zoom: 2.0, veil: '#f5eddd', sfx: [['door', 0.8]] },
            dino:   { act: 'wiggle', sfx: [['bloop', 0.6]], idle: 'breathe' },
            egg:       { act: 'cycle', cycle: ['crack', 'baby'], sfx: [['tap', 0.9]] },          // 恐龍蛋 → 裂開 → 小恐龍探頭 → 蛋
            butterfly: { act: 'fly', rise: 0.8, idle: 'flutter', sfx: [['bloop', 1.8]] },
            cloud:     { still: true, idle: 'drift' }
        },
        events: ['wave', 'dino', 'butterfly']
    },
    {
        // 工地（路的盡頭）：停著三台機械，點哪一台就進去操作哪一台（modules/age2-4/screens/site.js）。veil 是工地畫面的天空。
        id: 'site',
        tint: '#cdeafa',
        icon: 'digger',
        arrows: { left: 'museum', right: 'front' },
        things: {
            digger: { go: 'site', arg: 'digger', stand: 0.62,  label: 'site_digger', zoom: 2.2, veil: '#cdeafa', sfx: [['tap', 0.7], ['tap', 0.7, 0.16]], idle: 'rumble' },
            dozer:  { go: 'site', arg: 'dozer',  stand: -0.75, label: 'site_dozer',  zoom: 2.2, veil: '#cdeafa', sfx: [['tap', 0.6], ['tap', 0.6, 0.16]], idle: 'rumble' },
            crane:  { go: 'site', arg: 'crane',  stand: -0.68, label: 'site_crane',  zoom: 2.2, veil: '#cdeafa', sfx: [['tap', 0.8], ['tap', 0.8, 0.16]], idle: 'rumble' },
            // 點了只是好玩的
            cones:  { act: 'hop', sfx: [['tap', 1.4], ['tap', 1.4, 0.3]] },
            pipes:  { sfx: [['bloop', 0.5]] },
            dirt:   { amount: 0.6, sfx: [['bloop', 0.7]] },
            cloud:  { still: true, idle: 'drift' }
        },
        events: ['wave', 'cones']
    }
];

// 回到客廳時的小事件：每次回來過一下子放一個，不跟上一次一樣；小孩先點了東西，這一次就不放。
// 不是獎勵——跟小孩做了什麼無關，回來就有。只在記憶體裡記「上一次是哪個」。
//   thing  哪一樣東西；其他欄位蓋在那樣東西自己的資料上面（寫 only: true＝只用這裡寫的，不帶它原本的聲音和動作）
//   bear   小熊做什麼：'wave' 揮手
//   call   true＝順便念 show 那一張的話（聽得到聲音，點了才看得到是誰）；一張都沒有就不會挑到這個事件
export const HomeEvents = {
    clock:   { thing: 'clock', only: true, act: 'toggle', alt: 'out', back: 1.6, card: 'animal_bird' },   // 咕咕鐘的小鳥自己跑出來叫一聲（鐘是入口，所以要寫 only：不然會照入口的資料走進去）
    ball:    { thing: 'ball', reach: 0.35, quiet: true },                         // 球自己滾一小段再滾回來
    wave:    { bear: 'wave' },                                                    // 小熊揮揮手
    sparkle: { thing: 'toybox', only: true, act: 'bounce', stars: 3, from: [0.5, 0.85], sfx: [['bloop', 1.5]] },  // 玩具箱冒星星
    beads:   { thing: 'abacus', only: true, act: 'bounce', sfx: [['tap', 1], ['tap', 1.26, 0.12]] },              // 算盤自己響兩聲
    cat:     { thing: 'cat', only: true, act: 'wiggle', sfx: [['bloop', 1.6]] },                                  // 貓自己扭一下
    dog:     { thing: 'dog', only: true, act: 'wiggle', sfx: [['bloop', 1.3]] },                                  // 小狗自己扭一下
    birds:   { thing: 'birds', only: true, act: 'bounce', sfx: [['bloop', 1.7]] },                                // 小鳥自己跳一下
    dino:    { thing: 'dino', only: true, act: 'wiggle', sfx: [['bloop', 0.6]] },                                 // 小恐龍自己扭一下
    butterfly: { thing: 'butterfly' },                                                                             // 蝴蝶自己飛起來一下
    flowers:   { thing: 'flowers', only: true, act: 'wiggle', sfx: [['bloop', 1.5]] },                             // 花自己搖一下
    balloons:  { thing: 'balloons', only: true, act: 'wiggle', sfx: [['bloop', 1.1]] },                            // 氣球自己晃一下
    pinwheel:  { thing: 'pinwheel' },                                                                              // 風車自己轉快一下
    kite:      { thing: 'kite' },                                                                                  // 風箏自己飛高一下
    cones:     { thing: 'cones' },                                                                                 // 三角錐自己跳兩下
    letter:  { thing: 'mailbox', only: true, act: 'toggle', alt: 'on', back: 4, sfx: [['door', 1.5]], call: true },  // 信箱裡傳來家人的聲音（沒有家人照片就不會挑到）
    teacher: { thing: 'teacher', only: true, act: 'wave', sfx: WAVE },                                            // 老師自己揮揮手（小事件不講話）
    nightlight: { thing: 'nightlight', only: true, act: 'toggle', alt: 'on', back: 1.5, sfx: [['bloop', 1.6]] },        // 臥室的夜燈自己亮一下
    bunny:   { thing: 'bunny', only: true, act: 'wiggle', sfx: [['bloop', 1.4]] },                                // 小兔娃娃自己扭一下
    pal1:    { thing: 'pal1', only: true, act: 'wave', sfx: WAVE },                                               // 同學自己揮揮手（這次沒有人站的位置不會被挑到）
    pal2:    { thing: 'pal2', only: true, act: 'wave', sfx: WAVE },
    pal3:    { thing: 'pal3', only: true, act: 'wave', sfx: WAVE }
};
