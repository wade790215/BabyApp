// 小熊的家（首頁的場景，2026-12-14）。東西在哪、多大、誰在前面是工具算的（core/routinerig.js 的 home：python tools/paper-scenes.py home living），
// 這裡只寫「點了怎樣」。畫面那支 screens/home.js 裡沒有任何一件家具的名字。欄位的名字盡量跟 core/routines.js 一樣，之後好合併。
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
//
// 這些東西的狀態（晚上、花開了、換了哪張畫）只放在記憶體：App 開著的時候回客廳還是原樣，重開就回到原本的樣子。什麼都不存、不計數。
//
// 加一個入口：工具那邊 tools/paper-scenes/shots.js 的 home 畫出那件家具，這裡加一筆 go。
// 第二階段會有別的房間：在 HomeRooms 再加一筆（位置表是 RoutineRig.home[房間的 id]）。
export const HomeRooms = [
    {
        id: 'living',
        things: {
            // 入口。stand 是對著畫面調的：小熊站在那裡的時候，身體不要蓋住隔壁那件家具的正中間
            // （牠站在家具旁邊的那一兩秒，點牠是牠自己接，後面的家具點不到）
            door:      { go: 'more',     stand: 0.46,  label: 'home_door', sfx: [['door', 1]] },
            wardrobe:  { go: 'dress',    stand: 0.75,  label: 'dress',     sfx: [['door', 1.2]] },
            bookshelf: { go: 'deckpick', stand: -1.15, label: 'cards',     sfx: [['page', 1]] },   // 站遠一點：正前面是畫架，會擋住牠大半
            toybox:    { go: 'touch',    stand: 0.5,   label: 'touch',     sfx: [['bloop', 1]] },
            xylophone: { go: 'song',     stand: 0.4,   label: 'songs',     sfx: [['tap', 1], ['tap', 1.26, 0.12], ['tap', 1.5, 0.24]] },
            easel:     { go: 'paint',    stand: -0.75, label: 'paint',     sfx: [['tap', 1.3]] },
            // 點了會變的小東西（不通到別的畫面）
            window:    { act: 'toggle', alt: 'night', sfx: [['page', 0.8]] },
            clock:     { act: 'toggle', alt: 'out', back: 1.6, card: 'animal_bird' },
            frame:     { act: 'cycle', cycle: ['star', 'fish'], sfx: [['page', 1.2]] },
            plant:     { act: 'toggle', alt: 'bloom', sfx: [['bloop', 1.4]], stars: 2 },
            ball:      { act: 'roll', pivot: 'center', sfx: [['bloop', 0.8]] }
        },
        events: ['clock', 'ball', 'wave', 'sparkle']   // 回到這間的時候可能發生的小事件（下面 HomeEvents 的鍵）
    }
];

// 回到客廳時的小事件：每次回來過一下子放一個，不跟上一次一樣；小孩先點了東西，這一次就不放。
// 不是獎勵——跟小孩做了什麼無關，回來就有。只在記憶體裡記「上一次是哪個」。
//   thing  哪一樣東西；其他欄位蓋在那樣東西自己的資料上面（寫 only: true＝只用這裡寫的，不帶它原本的聲音和動作）
//   bear   小熊做什麼：'wave' 揮手
export const HomeEvents = {
    clock:   { thing: 'clock' },                                                  // 咕咕鐘的小鳥自己跑出來叫一聲
    ball:    { thing: 'ball', reach: 0.35, quiet: true },                         // 球自己滾一小段再滾回來
    wave:    { bear: 'wave' },                                                    // 小熊揮揮手
    sparkle: { thing: 'toybox', only: true, act: 'bounce', stars: 3, from: [0.5, 0.85], sfx: [['bloop', 1.5]] }   // 玩具箱冒星星
};
