// 每個情境的每個地點：用哪個世界、鏡頭對著哪裡、哪幾樣東西可以點。
//   world   world-{名字}.js
//   at      鏡頭對著世界的哪一點 [x, z]（那一點落在畫面中間偏下一點的「清楚的那一帶」）
//   view    鏡頭：across＝畫面橫著看得到幾個世界單位（越小越近；小熊 3.3 高，20 左右時牠大約佔畫面高的兩成）
//   omit    這個世界固定的東西裡，這個地點不要的
//   extra   這個地點自己多擺的背景（不能點）：[{ make, x, z, yaw }]
//   harness 這個地點自己的光和色調（蓋掉世界的：grade、light…）；只在 'paper' 畫法用
//   tint    平塗的畫法（soft／sticker）下這個地點多加的色調（接在那個畫法的 grade 後面的 canvas filter，例如下午的暖色）
//   filler  草叢、小花、石頭的密度（1＝原本，近景用 0.5 左右，留空位給可以點的）；flat 畫法不擺這些，寫了也沒有作用
//   things  可以點的：id 就是 web/src/modules/age2-4/routines.js 裡的名字。make 怎麼畫、x／z 放在世界的哪裡；
//           id 跟世界裡固定的東西同名、又沒寫 make／x／z 的，就是「把那一樣變成可以點的」。
//           alts 是同一樣東西的其他樣子（開／關、難過的臉），站在同一個位置。
//           float: true＝不落地的（掛在牆上、板子上），沒有影子。
//           cast 是「這個位置輪流站不同的人」（幼稚園的同學，2026-12-13）：一串 friends.js 的同學 id，make 會收到那個 id；
//           每個 id 各畫一張圖，App 每次進這個地點從裡面挑一個（同一個地點的幾個位置不重複）。第一個是主圖。不能跟 alts 一起寫。
//           姿勢看位置不看人：站著 pal(…)、坐在小椅子上（吃點心）make: (k) => props.friend(k, { seat: true })、躺著（午睡）make: (k) => day.sleeper(k)。
//   patches 戶外的世界：這個地點自己的一塊草地 [[中心 x, 中心 z, 寬, 深]]；omit 裡寫 'fence'＝不要大門兩邊那一排籬笆（鏡頭在院子裡面的地點）、
//           'edge'＝不要壓在下面兩個角的大樹、'tree5'＝不要第 5 棵樹（world-school.js 的 TREES，從 0 數）
//   look    這個地點自己再調的畫法選項（蓋在情境的 look 上面；鏡頭特別近的把 printQ 調高，紙卡才不會糊）
//   r       戶外的世界：這樣東西周圍多大的範圍不要長草叢小花（預設 1.6；很寬的東西給大一點）
// 改完跑：python tools/paper-scenes.py kindergarten [地點…]，它會重畫、重寫位置表、自己檢查。
import * as props from './props.js';
import * as care from './props-care.js';
import * as day from './props-day.js';
import * as park from './props-park.js';
import * as mus from './props-museum.js';
import * as st from './props-street.js';
import * as home from './props-home.js';
import * as town from './props-town.js';
import * as site from './props-site.js';
import * as shop from './props-shop.js';
import { FLAT, OUTDOOR_VIEW } from './outdoor.js';
import { PAPER_POSES } from './bear.js';

const C = props.C;
const kid = (o) => props.bear({ hat: true, ...o });
// 首頁的戶外六頁：鏡頭、小熊的框、每一頁的主角放大多少
const TOWN = { at: [0, -3], across: 24, siteAcross: 28, bear: [0.4297, 0.223, 0.5703, 0.473], house: 0.95, school: 0.8, shop: 1.07, park: 1.6, museum: 1.3, machine: 1, pal: 1 };
// 首頁戶外每一頁天上一朵自己慢慢飄的雲（不能點；homerooms.js 的 idle: 'drift'）。x、at（多高）要挑一塊空的天空：
// 它排在最前面（z 在建築前面——排在後面的話會被樹和屋頂擋到，擺回去就跟整張圖對不上），飄的範圍裡不要有屋頂和樹。
const CLOUD = (seed, x, at = 6.9) => ({ id: 'cloud', make: () => town.cloud(seed, 0.9, at), x, z: 1, float: true, still: true });
const rider = (o) => props.bear({ bikeHelmet: true, ride: true, ...o });   // 戴安全帽、騎在滑步車上的小熊
// 幼稚園的同學站的位置：id 是 pal1、pal2…（routines.js 裡用同一個名字），cast 是會輪流站進來的那幾個人
const pal = (id, cast, x, z, o = {}) => ({ id, cast, make: (k) => props.friend(k), x, z, ...o });
// 照顧小熊：App 的小熊站的框、放工具的櫃子（四個房間同一個位置）
const BEAR = [0.135, 0.06, 0.535, 0.771];
// 工地：App 的小熊站的框（左前方）、機械站的那條線
const SITE_BEAR = [0.155, 0.015, 0.2956, 0.265];
const SITE_GROUND = { id: 'ground', make: () => site.groundRow(18), x: 0, z: 0, cells: [[0, 0, 1, 1]] };
const SHELF = (room) => ({ id: 'shelf', make: () => care.toolShelf(room), x: 2.33, z: 4.0, cells: care.shelfCells });
const PLANT = { make: () => props.plant(), x: 5.15, z: 2.2 };      // 櫃子右邊的盆栽：寬螢幕才看得到（4:3 的平板那裡被裁掉）
// 小熊問時間的狼：站著的姿勢換眼睛和嘴（講話、吃東西）
const WOLF_POSE = (o) => ({ ...PAPER_POSES.stand, ...o });

export const Shots = {
  kindergarten: {
    style: 'flat',      // 畫法（shoot.js 的 STYLES）：乾淨的平塗（2026-12-12）。'soft' 是前一版（地上撒草和花）、'paper' 是最早的剪紙
    gate: {
      world: 'school', at: [1, -3.2], view: { ...OUTDOOR_VIEW, across: 21, focus: 0.5 }, omit: ['bench', 'bus', 'rabbit', 'cat'],
      things: [
        { id: 'teacher', make: () => props.elephant(), x: 5.6, z: -0.5 },
        pal('pal1', ['rabbit', 'pig', 'koala', 'penguin'], -4.65, -0.5),      // 原本兔子站的地方（往右一點：無尾熊的大耳朵才不會出安全區）
        { id: 'dad', make: () => props.dad(), x: -1.5, z: 2.2 },
        { id: 'bear', make: () => kid({ pack: true }), alts: { sad: () => kid({ pack: true, face: 'sad' }) }, x: 1.5, z: 2.0 },
        pal('pal2', ['cat', 'frog', 'deer', 'lion'], 4.25, 5.0),               // 原本貓站的地方（往左一點：小鹿、獅子比較寬，會碰到右下角的鈕）
        { id: 'mailbox', x: -2.7, z: 5.4 },
        { id: 'flowers', make: () => props.flowers(3, 1.6), x: 1.0, z: 6.3 },
      ],
    },
    class: {
      world: 'indoor', at: [0, 0], view: { across: 21 },
      extra: [{ make: () => props.gearBoard(), x: 2.6, z: -1.62 }],
      things: [
        { id: 'hook', make: () => props.hookboard(), alts: { on: () => props.hookboard({ on: true }) }, x: -5.3, z: -1.7 },
        { id: 'sink', make: () => props.sink(), x: -1.7, z: -1.5 },
        { id: 'gear1', make: () => props.gear({ r: 1.25, teeth: 10, col: C.roof, cy: 1.95 }), x: 1.85, z: -1.5, float: true },
        { id: 'gear2', make: () => props.gear({ r: 0.95, teeth: 8, col: C.sun, hub: C.teal, cy: 2.9 }), x: 3.6, z: -1.5, float: true },
        { id: 'teacher', make: () => props.elephant(), x: 5.2, z: 2.0 },
        { id: 'bear', make: () => kid(), x: -1.3, z: 2.6 },
        pal('pal1', ['monkey', 'hippo', 'cow', 'fox', 'squirrel'], 2.4, 1.9),   // 小熊和老師中間、鐵琴後面
        { id: 'blocks', make: () => props.brickPile(), alts: { block_a: () => props.brick(C.roof), block_b: () => props.brick(C.sun), block_c: () => props.brick(C.sky) }, x: -4.7, z: 3.6 },
        { id: 'xylo', make: () => props.xylophone(), x: 1.7, z: 4.6 },
      ],
    },
    // ---- 第二批 ----
    pe: {       // 體能課：鏡頭在院子裡面（沒有大門和籬笆），後面是教室
      world: 'school', at: [2.2, -9.6], view: { ...OUTDOOR_VIEW, across: 21, focus: 0.5 },
      omit: ['gate', 'fence', 'rabbit', 'cat', 'mailbox', 'bench', 'bus', 'blocks', 'bucket', 'ball2', 'slide', 'swing'],
      things: [
        { id: 'teacher', make: () => props.elephant(), x: -3.3, z: -9.1 },
        { id: 'beam', make: () => day.beam(), x: 3.5, z: -9.0, r: 3.4 },
        { id: 'hoop', make: () => day.hoops(FLAT.yard), x: -0.6, z: -7.4, float: true, r: 2.8 },
        { id: 'cones', make: () => day.cones(), x: 6.3, z: -6.2, r: 2.2 },
        pal('pal2', ['rabbit', 'lion', 'cow', 'frog'], -2.85, -3.6),          // 左邊多一個同學（原本球在這裡，球搬到最前面）
        { id: 'ball', make: () => props.ball(1, 2), x: -1.0, z: -0.4 },
        { id: 'bear', make: () => kid(), x: 1.4, z: -2.5 },
        pal('pal1', ['dog', 'penguin', 'fox', 'raccoon'], 4.8, -2.4),
      ],
    },
    play: {     // 操場：溜滑梯和鞦韆搬到沙坑後面（世界裡原本的位置離太遠，一個鏡頭裝不下）
      world: 'school', at: [16.5, -10.3], view: { ...OUTDOOR_VIEW, across: 22, focus: 0.5 },
      omit: ['gate', 'fence', 'tree7', 'teacher', 'rabbit', 'cat', 'mailbox', 'bench', 'bus', 'blocks', 'ball', 'ball2'],
      things: [
        { id: 'slide', x: 12.1, z: -9.3, yaw: 0, r: 3.4 },
        { id: 'swing', x: 18.9, z: -9.3, yaw: 0, r: 3.4 },
        { id: 'sandbox', make: () => day.sandHeap(), alts: { castle: () => day.sandCastle(), flat: () => day.sandFlat() }, x: 16.5, z: -5.6 },
        { id: 'bucket', make: () => day.pail(), x: 14.2, z: -4.55 },
        { id: 'shovel', make: () => day.shovel(), x: 18.8, z: -4.55 },
        { id: 'bear', make: () => kid(), x: 10.6, z: -4.9 },
        pal('pal1', ['cat', 'monkey', 'deer', 'hippo', 'squirrel'], 22.1, -4.9),
      ],
    },
    pets: {     // 看小動物：院子西邊的一塊草地，後面是小木屋和圍欄。學校養的是兔子、羊、雞（使用者說的）
      world: 'school', at: [-17, -10], view: { ...OUTDOOR_VIEW, across: 20, focus: 0.5 },
      omit: ['gate', 'fence', 'tree5', 'teacher', 'rabbit', 'cat', 'mailbox', 'bench', 'bus', 'blocks', 'bucket', 'ball', 'ball2', 'slide', 'swing'],
      patches: [[-17, -6.6, 15, 8.4]],
      extra: [{ make: () => day.hutch(), x: -21.6, z: -11.4 }, { make: () => day.penFence(), x: -16.3, z: -11.2 }, { make: () => day.penFence(), x: -11.7, z: -11.2 }],
      things: [
        { id: 'bunny', make: () => day.bunnyPet(), x: -20.2, z: -7.6 },
        { id: 'sheep', make: () => day.sheep(), x: -17, z: -7.6, r: 2.2 },
        { id: 'chicken', make: () => day.chicken(), x: -12.7, z: -7.6 },
        { id: 'bear', make: () => kid(), x: -22.3, z: -4.9 },
        { id: 'carrot', make: () => day.carrot(), x: -19.2, z: -3.2 },
        { id: 'grass', make: () => day.grassBundle(), x: -16.6, z: -3.0 },
        { id: 'corn', make: () => day.corn(), x: -14.0, z: -3.2 },
      ],
    },
    nap: {      // 午睡：教室裡，暗一點；窗簾掛在牆上那扇窗前面
      world: 'indoor', at: [0, -1], view: { across: 21 }, omit: ['table'], tint: 'brightness(0.92) saturate(0.9)',
      things: [
        { id: 'curtain', make: () => day.curtains(), alts: { on: () => day.curtains({ closed: true }) }, x: -1.65, z: -1.7, float: true },
        { id: 'pillow', make: () => day.pillows(), x: -5.9, z: -1.3 },
        { id: 'lamp', make: () => day.floorLamp(), x: 3.8, z: -1.0 },
        { id: 'bear', make: () => day.sleepingBear(), x: -2.85, z: 2.0 },
        { id: 'pal1', cast: ['rabbit', 'koala', 'pig', 'cow', 'dog'], make: (k) => day.sleeper(k), x: 2.85, z: 2.0 },   // 躺著的同學（浣熊閉眼看不清、小鹿的角會戳出枕頭，不排這裡）
        { id: 'nightlight', make: () => day.nightLight(), x: 0, z: 5.0 },
      ],
    },
    snack: {    // 吃點心（午睡起來之後）：鏡頭比教室近，桌上的東西是 float 的卡、放在桌子前面一點點
      world: 'indoor', at: [0, 0], view: { across: 17 }, omit: ['table'], look: { printQ: 110 },
      extra: [{ make: () => day.snackTable(), x: 0, z: 3.5 }, { make: () => day.foodCart(), x: -2.35, z: -1.3 }],     // 餐車在老師旁邊（原本這裡是洗手台，位置讓給餐車）
      things: [
        { id: 'rice', make: () => day.riceBowl(), x: -4.25, z: -1.2, float: true },                // 飯、麵、菜：點了飛去給小熊吃
        { id: 'noodle', make: () => day.noodleBowl(), x: -2.35, z: -1.2, float: true },
        { id: 'veg', make: () => day.vegPlate(), x: -0.4, z: -1.2, float: true },
        { id: 'teacher', make: () => props.elephant(), x: 2.4, z: -0.8 },
        { id: 'bear', make: () => kid({ seat: true }), x: -4.45, z: 3.5 },                     // 兩個小朋友各坐一張小椅子（椅子畫在同一張卡裡）
        { id: 'pal1', cast: ['cat', 'frog', 'raccoon', 'penguin', 'lion'], make: (k) => props.friend(k, { seat: true }), x: 4.2, z: 3.5 },   // 坐著的同學（松鼠的大尾巴會蓋住椅背，不排這裡）
        { id: 'fruit', make: () => day.fruitPlate(), alts: { empty: () => day.fruitPlate({ empty: true }) }, x: -1.9, z: 3.62, float: true },
        { id: 'milk', make: () => day.milk(), x: 0, z: 3.6, float: true },
        { id: 'napkin', make: () => day.napkin(), x: 1.85, z: 3.61, float: true },
      ],
    },
    pickup: {
      world: 'school', at: [1, -3.2], view: { ...OUTDOOR_VIEW, across: 21, focus: 0.5 }, omit: ['bench', 'bus', 'rabbit', 'cat'],
      harness: { grade: 'saturate(1.12) contrast(1.05) sepia(0.2)', light: [0.75, 1.0, 0.4] }, tint: 'sepia(0.18) saturate(1.15)',     // 下午：偏暖的光，影子倒向另一邊
      things: [
        { id: 'teacher', make: () => props.elephant(), x: -4.2, z: -0.5 },
        pal('pal2', ['cat', 'pig', 'deer'], -2.4, 3.6),
        { id: 'bear', make: () => kid({ pack: true }), x: -0.4, z: 2.2 },
        pal('pal1', ['monkey', 'koala', 'squirrel'], 5.6, -0.4),
        { id: 'dad', make: () => props.dad(), x: 2.4, z: 2.4 },
        pal('pal3', ['hippo', 'raccoon', 'dog', 'fox'], 4.2, 4.0),
        { id: 'bus', make: () => props.bus(0.62), x: 0.6, z: 6.4 },
      ],
    },
  },
  // 去公園（2026-12-12）：池塘 → 大草地 → 小徑與噴水池。世界是 world-park.js；沒有溜滑梯、鞦韆、沙坑。陪的大人是爸爸和媽媽（媽媽 2026-12-13 加的，博物館、滑步車也是；上幼稚園只有爸爸）。
  park: {
    style: 'flat',
    playground: {   // 遊戲場（2026-12-13）：小山丘上的瞭望塔、綠色的管狀溜滑梯、寬的磨石子滑梯、沙坑。鏡頭退後一點、遠一點，塔才站得進天空裡
      world: 'park', at: [66, -15.2], view: { ...OUTDOOR_VIEW, across: 27, focus: 0.5 },
      extra: [{ make: () => park.tubeRun(), x: 63.325, z: -8.3, float: true }],   // 右端插進塔的左邊，左端＝出口那一圈的中心（x 要跟下面 tube 那一筆對：63.325 - TUBE.run / 2 = 58.9）
      things: [
        { id: 'tower', make: () => park.tower(), x: 69.45, z: -8.5, float: true },
        { id: 'slide', make: () => park.mound(), x: 69.45, z: -7.6 },                        // x 跟塔一樣：塔要站在滑梯平台的正上方
        { id: 'tube', make: () => park.tubeMouth(), x: 58.9, z: -8.25, float: true },
        { id: 'dad', make: () => props.dad(), x: 64.2, z: -6.4 },
        { id: 'mom', make: () => props.mom(), x: 70.1, z: -2.65 },
        { id: 'sandbox', make: () => day.sandHeap(), alts: { castle: () => day.sandCastle(), flat: () => day.sandFlat() }, x: 61.9, z: -5.2 },
        { id: 'bear', make: () => kid(), x: 67.7, z: -3.4 },
        { id: 'bucket', make: () => day.pail(), x: 64.6, z: -2.9 },
      ],
    },
    pond: {     // 池塘：水上的東西（鴨子、青蛙、荷葉、魚）是 float 的卡；烏龜在後面岸邊的石頭上
      world: 'park', at: [-22, -9.2], view: { ...OUTDOOR_VIEW, across: 20, focus: 0.5 },
      things: [
        { id: 'turtle', make: () => park.turtle(), alts: { on: () => park.turtle({ hide: true }) }, x: -26.6, z: -11.4 },
        { id: 'lilypad', make: () => park.lilypad(), x: -22.9, z: -10.0, float: true },
        { id: 'ducks', make: () => park.ducks(), x: -26.0, z: -7.4, float: true },
        { id: 'frog', make: () => park.frog(), x: -16.8, z: -10.3, float: true },
        { id: 'fish', make: () => park.fish(), x: -22.35, z: -6.1, float: true },
        { id: 'bear', make: () => kid(), x: -25.4, z: -2.0 },
        { id: 'feed', make: () => park.feedCup(), x: -22.3, z: -1.4 },
        { id: 'dad', make: () => props.dad(), x: -19.76, z: -3.7 },
        { id: 'mom', make: () => props.mom(), x: -17.05, z: -3.6 },
      ],
    },
    meadow: {   // 大草地：風箏畫在半空（float）；野餐墊印在地上，上面一盤水果
      world: 'park', at: [0, -9.2], view: { ...OUTDOOR_VIEW, across: 20, focus: 0.5 },
      things: [
        { id: 'kite', make: () => park.kite(), x: -3.3, z: -10.0, float: true },
        { id: 'dog', make: () => park.dog(), x: 1.6, z: -8.6 },
        { id: 'ball', make: () => props.ball(1, 1.6), x: 5.6, z: -8.8 },
        { id: 'dad', make: () => props.dad(), x: -4.9, z: -5.0 },
        { id: 'mom', make: () => props.mom(), x: 0.9, z: -2.3 },
        { id: 'bear', make: () => kid(), x: -1.7, z: -3.8 },
        { id: 'picnic', make: () => day.fruitPlate({ y: 0, s: 1.4 }), alts: { empty: () => day.fruitPlate({ y: 0, s: 1.4, empty: true }) }, x: 4.3, z: -4.2 },
        { id: 'bubbles', make: () => park.bubbleJar(), x: -3.45, z: 0.2 },
      ],
    },
    path: {     // 小徑與噴水池：鏡頭遠一點（樹很大）
      world: 'park', at: [22, -9.4], view: { ...OUTDOOR_VIEW, across: 22, focus: 0.5 }, omit: ['tree6'],
      things: [
        { id: 'fountain', make: () => park.fountain(), x: 22, z: -8.6 },
        { id: 'bench', make: () => props.bench(), x: 27.2, z: -9.0 },
        { id: 'tree', make: () => props.tree(20, true), x: 17.9, z: -6.0 },
        { id: 'birds', make: () => park.birds(), x: 26.8, z: -5.4 },
        { id: 'bear', make: () => kid(), x: 21.2, z: -3.4 },
        { id: 'dad', make: () => props.dad(), x: 23.8, z: -2.4 },
        { id: 'mom', make: () => props.mom(), x: 25.15, z: 1.15 },
        { id: 'flowers', make: () => props.flowers(3, 1.6), x: 19.1, z: -1.0 },
      ],
    },
  },
  // 小熊問時間（What's the time, Mr. Wolf?，2026-12-16）：web/src/modules/age2-4/screens/wolf.js 的背景＋一隻狼。公園世界最東邊的草地（遊戲場再過去，
  // 步道拿掉——踏石是 App 自己畫的）。App 的小熊站在左邊的 bear 框（起點），狼站在右邊；marks 的 plate 是狼左後方的空盤子
  // （位置表的 slots[0]，吃東西時水果從這裡冒出來）。右上角只有回家鈕。狼的四個樣子：talk 講話、wave 揮手、yum／chew 吃東西。
  wolf: {
    style: 'flat', look: { printQ: 150, groundQ: 100 },
    meadow: {
      world: 'park', at: [78, -9.2], view: { ...OUTDOOR_VIEW, across: 16, focus: 0.5 }, omit: ['path'], corners: ['top-right'],
      bear: [0.0943, 0.2993, 0.3357, 0.7283],     // 對著 x 73.6、z -6.4 那裡一隻紙小熊量的（腳底、頭頂跟它重疊），App 的小熊站起來跟狼一樣大、站在同一條線上
      marks: [{ id: 'plate', make: () => day.fruitPlate({ y: 0, s: 0.9 }), x: 77.0, z: -9.4, cells: [[0, 0, 1, 1]] }],
      things: [
        { id: 'wolf', make: () => props.friend('wolf'), x: 81.7, z: -6.4,
          alts: { talk: () => props.friend('wolf', { pose: WOLF_POSE({ mouth: 'talk2' }) }), wave: () => props.friend('wolf', { pose: 'wave' }),
            yum: () => props.friend('wolf', { pose: WOLF_POSE({ eyes: 'happy', mouth: 'happy' }) }), chew: () => props.friend('wolf', { pose: WOLF_POSE({ eyes: 'happy', mouth: 'talk1' }) }) } },
      ],
    },
  },
  // 去博物館（2026-12-13）：恐龍館。入口 → 恐龍廳 → 發現室。世界是 world-museum.js（room＝哪一個房間）；室內，鏡頭跟教室一樣不壓低。
  museum: {
    style: 'flat',
    lobby: {    // 入口（2026-12-13 重畫成挑高的大廳，鏡頭拉遠）：買票、掛書包、紀念品攤上的小恐龍玩具、海報、往恐龍廳的腳印地墊
      world: 'museum', room: 'lobby', at: [0, -4.1], view: { across: 23 },
      extra: [{ make: () => mus.shopStand(), x: -4.9, z: 2.4 }],
      things: [
        { id: 'booth', make: () => mus.booth(), x: -5.2, z: -1.6 },
        { id: 'poster', make: () => mus.poster(), x: -2.6, z: -2.2, float: true },
        { id: 'hook', make: () => props.hookboard(), alts: { on: () => props.hookboard({ on: true }) }, x: 6.1, z: -2.1 },
        { id: 'dad', make: () => props.dad(), x: -1.9, z: 1.2 },
        { id: 'mom', make: () => props.mom(), x: 3.1, z: 1.1 },
        { id: 'bear', make: () => kid(), x: 0.5, z: 1.7 },
        { id: 'toy', make: () => mus.toyDino(), x: -5.2, z: 2.5, float: true },
        { id: 'prints', make: () => mus.prints(), x: 2.0, z: 4.3, float: true },
      ],
    },
    hall: {     // 恐龍廳（2026-12-13 重畫成挑高的大廳）：化石色的大骨架站在沙地上，翼龍吊在天花板（另外兩隻和蕨樹是佈景），絨繩在骨架前面；小熊的 behind＝手背在後面（我用眼睛看）
      world: 'museum', room: 'hall', at: [0, -6.3], view: { across: 26 },
      extra: [
        { make: () => mus.ptero({ s: 0.55, at: 10.4, wire: 3.4, bar: false }), x: 4.6, z: -3.5, float: true },
        { make: () => mus.ptero({ s: 0.7, at: 8.6, wire: 5, bar: false }), x: -8.6, z: -3.2, float: true },
        { make: () => mus.fern({ s: 1.25 }), x: -11.2, z: 0.6 },
        { make: () => mus.fern({ s: 0.9 }), x: 10.9, z: -2.6 },
      ],
      things: [
        { id: 'skeleton', make: () => mus.skeleton({ s: 1.3, fossil: true }), x: 0.2, z: -1.8 },
        { id: 'ptero', make: () => mus.ptero({ s: 1.15, at: 9.6, wire: 1.6 }), x: -2.2, z: -2.6, float: true },
        { id: 'dad', make: () => props.dad(), x: -6.9, z: -0.6 },
        { id: 'mom', make: () => props.mom(), x: -2.0, z: 2.75 },
        { id: 'case', make: () => mus.displayCase(), alts: { on: () => mus.displayCase({ on: true }) }, x: 7.3, z: -0.8 },
        { id: 'rope', make: () => mus.rope(), x: 1.5, z: 2.2 },
        { id: 'bear', make: () => kid(), alts: { behind: () => kid({ pose: 'behind' }) }, x: -4.4, z: 3.4 },
        { id: 'egg', make: () => mus.egg(), alts: { crack: () => mus.egg({ state: 'crack' }), baby: () => mus.egg({ state: 'baby' }) }, x: 4.2, z: 3.4 },
      ],
    },
    lab: {      // 發現室（可以摸）：挖化石、拼骨頭、探險帽（小熊的 hat＝戴著探險帽）、放大鏡、小隧道
      world: 'museum', room: 'lab', at: [0, -1.5], view: { across: 21 },
      things: [
        { id: 'hat', make: () => mus.hatRack(), alts: { on: () => mus.hatRack({ empty: true }) }, x: -5.9, z: -1.0 },
        { id: 'bones', make: () => mus.bonePuzzle(0), alts: { one: () => mus.bonePuzzle(1), two: () => mus.bonePuzzle(2), done: () => mus.bonePuzzle(3) }, x: -1.7, z: -0.9 },
        { id: 'tunnel', make: () => mus.tunnel(), x: 4.8, z: -0.4 },
        { id: 'dad', make: () => props.dad(), x: 1.7, z: 2.6 },
        { id: 'mom', make: () => props.mom(), x: 2.6, z: 6.0 },
        { id: 'bear', make: () => kid(), alts: { hat: () => props.bear({ helmet: true }) }, x: -1.3, z: 3.4 },
        { id: 'dig', make: () => mus.digBox(), alts: { bone: () => mus.digBox({ state: 'bone' }), fossil: () => mus.digBox({ state: 'fossil' }) }, x: -4.9, z: 3.3 },
        { id: 'lens', make: () => mus.lens(), alts: { on: () => mus.lens({ on: true }) }, x: 5.1, z: 3.3 },
      ],
    },
  },
  // 玩滑步車（2026-12-13）：家門口 → 人行道 → 路口 → 公園。前三個是 world-street.js（block＝哪一種街區），最後一站用公園的世界。
  bike: {
    style: 'flat',
    home: {     // 家門口：戴安全帽（凳子上的帽子拿走＝戴到小熊頭上）、停著的滑步車、門、信箱
      world: 'street', block: 'home', at: [0, -4.6], view: { ...OUTDOOR_VIEW, across: 21, focus: 0.5 },
      things: [
        { id: 'door', make: () => st.door(), alts: { on: () => st.door({ open: true }) }, x: 2.7, z: -4.9, float: true },
        { id: 'mailbox', make: () => props.mailbox(), x: 5.9, z: -3.0 },
        { id: 'dad', make: () => props.dad(), x: -5.3, z: -0.4 },
        { id: 'mom', make: () => props.mom(), x: -1.4, z: -2.65 },
        { id: 'helmet', make: () => st.stool(), alts: { on: () => st.stool({ empty: true }) }, x: -2.2, z: 0.8 },
        { id: 'bear', make: () => props.bear(), alts: { helmet: () => props.bear({ bikeHelmet: true }) }, x: 0.7, z: 1.4 },
        { id: 'bike', make: () => st.balanceBike(), x: 3.6, z: 1.1 },
      ],
    },
    walk: {     // 人行道：小熊騎在車上、爸爸在旁邊；點了往前騎到貓那裡再回來
      world: 'street', block: 'walk', at: [0, -4.6], view: { ...OUTDOOR_VIEW, across: 21, focus: 0.5 },
      things: [
        { id: 'tree', make: () => props.tree(20, true), x: 2.0, z: -5.4 },
        { id: 'butterfly', make: () => st.butterfly(), x: -2.6, z: -3.0, float: true },
        { id: 'flowers', make: () => props.flowers(3, 1.5), x: 3.4, z: -2.4 },
        { id: 'dad', make: () => props.dad(), x: -5.2, z: 0.2 },
        { id: 'mom', make: () => props.mom(), x: -0.05, z: 0.7 },
        { id: 'cat', make: () => props.cat(), x: 5.7, z: 0.4 },
        { id: 'bear', make: () => rider(), x: -2.7, z: 1.4 },
      ],
    },
    cross: {    // 路口：紅綠燈在對面（預設紅燈，on＝綠燈）；小熊和爸爸在這一邊的人行道，綠燈才走斑馬線過去
      world: 'street', block: 'cross', at: [0, -6.2], view: { ...OUTDOOR_VIEW, across: 23, focus: 0.5 },
      things: [
        { id: 'light', make: () => st.signal(), alts: { on: () => st.signal({ green: true }) }, x: -2.6, z: -7.5 },
        { id: 'birds', make: () => park.birds(), x: 5.0, z: -8.0 },
        { id: 'car', make: () => st.car(), x: -5.1, z: -1.7 },
        { id: 'flowers', make: () => props.flowers(5, 1.5), x: 0.5, z: -7.5 },
        { id: 'dad', make: () => props.dad(), x: 3.5, z: 1.4 },
        { id: 'mom', make: () => props.mom(), x: -2.4, z: 2.6 },
        { id: 'bear', make: () => rider(), x: 0.4, z: 1.8 },
      ],
    },
    park: {     // 公園（公園世界的草地，池塘在左邊）：停好車、安全帽拿下來放長椅上、喝水
      world: 'park', at: [-8.4, -9.2], view: { ...OUTDOOR_VIEW, across: 20, focus: 0.5 },
      things: [
        { id: 'bench', make: () => st.bench(), alts: { on: () => st.bench({ helmet: true }) }, x: -3.6, z: -9.75 },
        { id: 'ball', make: () => props.ball(1, 1.6), x: -11.8, z: -7.0 },
        { id: 'bike', make: () => st.balanceBike(), x: -12.9, z: -3.4 },
        { id: 'bear', make: () => props.bear({ bikeHelmet: true }), alts: { bare: () => props.bear() }, x: -9.8, z: -2.6 },
        { id: 'dad', make: () => props.dad(), x: -7.15, z: -4.4 },
        { id: 'mom', make: () => props.mom(), x: -3.5, z: -3.5 },
        { id: 'bottle', make: () => st.bottle(), x: -5.75, z: -1.6 },
      ],
    },
  },
  // 照顧小熊的四個房間（畫面是 web/src/modules/age2-4/screens/care.js，不是「一天的流程」那一支）。這裡的地點名字＝caredata.js 的情境 id。
  //   bear   App 的那隻大小熊站的框（[左, 下, 右, 上]，16:9 場景的比例；正方形）。原樣寫進位置表，畫面照它擺小熊。
  //   marks  畫進背景、但要知道在哪的東西：放工具的櫃子，cells 是它的每一格（寫進位置表的 slots，畫面把工具擺在那裡）
  //   things 這裡不是拿來點的，是「疊在小熊前面」的片（still: true）：浴缸的前半
  //   rug    小熊腳下那塊墊子 [x, z, 寬, 深]
  // 鏡頭很近（across 12），所以 look 把紙卡和地面都印細一點。小熊的框、櫃子的位置四間一樣，換房間不會跳。
  care: {
    style: 'flat', look: { printQ: 170, groundQ: 110 },      // 2026-12-13 從 'soft' 換成跟出去玩同一種乾淨的平塗（使用者同意的建議）
    doctor: {
      world: 'room', room: 'doctor', at: [0, 0], view: { across: 12 }, bear: BEAR,
      extra: [{ make: () => care.examBed(), x: -2.1, z: 2.6 }, PLANT],
      marks: [SHELF('doctor')],
    },
    dentist: {
      world: 'room', room: 'dentist', at: [0, 0], view: { across: 12 }, bear: BEAR,
      extra: [{ make: () => care.dentistChair(), x: -1.9, z: 2.6 }, PLANT],
      marks: [SHELF('dentist')],
    },
    hair: {
      world: 'room', room: 'hair', at: [0, 0], view: { across: 12 }, bear: BEAR,
      extra: [{ make: () => care.barberChair(), x: -1.9, z: 2.6 }, PLANT],
      marks: [SHELF('hair')],
    },
    bath: {
      world: 'room', room: 'bath', at: [0, 0], view: { across: 12 }, bear: BEAR, rug: [-1.9, 4.3, 6.2, 1.9],
      extra: [{ make: () => care.tubBack(), x: -1.9, z: 3.45 }, PLANT],
      marks: [SHELF('bath')],
      things: [{ id: 'tub', make: () => care.tubFront(), x: -1.9, z: 3.95, still: true }],
    },
  },
  // 水果店的店裡（2026-12-15）：畫面是 web/src/modules/age2-4/screens/shop.js，房間借照顧小熊那一套（world-room.js，room: 'fruit'）。
  // **背景裡沒有可以點的東西**：水果、籃子都是 App 疊上去的。marks 寫進位置表的 slots，順序是固定的：
  // slots[0..5] 架子的六格（上排左、上排右、中排左、中排右、下排左、下排右）、slots[6] 放籃子的小木台（籃子站在它的上緣）。
  // 架子跟照顧小熊的工具櫃同一個位置、同一個大小；bear 是 App 的小熊（客人）站的框。
  shop: {
    style: 'flat', look: { printQ: 170, groundQ: 110 },
    fruit: {
      world: 'room', room: 'fruit', at: [0, 0], view: { across: 12 }, bear: BEAR,
      extra: [PLANT],
      marks: [
        { id: 'stand', make: () => shop.fruitStand(), x: 2.33, z: 4.0, cells: shop.standCells },
        { id: 'step', make: () => shop.basketStep(), x: -0.05, z: 4.7, cells: shop.stepCells },
      ],
    },
  },
  // 工地（2026-12-14）：三個畫面（挖土機、推土機、吊車）各一張背景，畫面是 web/src/modules/age2-4/screens/site.js。
  // **背景裡沒有可以點的東西**（things 是空的）：機械、土堆、砂石車、箱子都是 App 用 web/assets/site/mach_*.png 疊上去的（tools/machine-rig.py）。
  // marks 的 ground 是機械站的那條線（一條很矮的土埂）：它在畫面上的位置寫進位置表的 slots[0]，v＝地面線的高度（要在 0.22～0.30）。
  // z = 0 前後不要擺佈景（會被機械蓋住、或蓋住機械）；bear 是 App 的小熊站的框（左前方）。右上角是回家鈕，那裡只能是天空。
  site: {
    style: 'flat', look: { printQ: 150, groundQ: 100 }, view: { ...OUTDOOR_VIEW, across: 22, focus: 0.5 },
    digger: {
      world: 'site', at: [0, -6.2], corners: [], bear: SITE_BEAR, marks: [SITE_GROUND], things: [],
      extra: [{ make: () => site.cabin(), x: 3.2, z: -3.4 }, { make: () => site.barrier(3), x: -6.2, z: -3.6 }, { make: () => site.cones(2), x: 9.4, z: -2.6 }, { make: () => site.cones(1), x: 8.8, z: 4.4 }],
    },
    dozer: {
      world: 'site', at: [0, -6.2], corners: [], bear: SITE_BEAR, marks: [SITE_GROUND], things: [],
      extra: [{ make: () => site.pipes(), x: -7.6, z: -3.2 }, { make: () => site.barrier(4), x: 2.4, z: -3.7 }, { make: () => site.cones(2), x: 7.4, z: 4.6 }],
    },
    crane: {
      world: 'site', at: [0, -6.2], corners: [], bear: SITE_BEAR, marks: [SITE_GROUND], things: [],
      extra: [{ make: () => site.cabin('#f2a3a8'), x: -6.4, z: -3.4 }, { make: () => site.barrier(3), x: 3.4, z: -3.7 }, { make: () => site.pipes(), x: 9.2, z: -3.0 }, { make: () => site.cones(2), x: 9.0, z: 4.4 }],
    },
  },
  // 小熊的家（首頁的場景，2026-12-14）：客廳。每一樣可以點的家具是一個玩法的入口；點了怎樣寫在 web/src/modules/age2-4/homerooms.js，
  // 畫面是 web/src/shell/home.js。bear 是 App 那隻會動的小熊站的框（跟照顧小熊的房間一樣，原樣寫進位置表）：
  // 正方形（寬＝高×900/1600），小熊的腳在框底往上 9.6% 的地方、身體大約佔框中間 46% 寬。
  home: {
    style: 'flat', look: { printQ: 150, groundQ: 100 },
    living: {
      // 兩排：靠牆一排（門、衣櫃、窗、書櫃）、地板一排（玩具箱、鐵琴、畫架），中間是小熊。前排的東西都矮，不擋後排。
      // 六個入口之外還有五樣「點了會變」的小東西（不通到別的畫面）：咕咕鐘、畫框、窗、盆栽、球。
      // 右下角是去遊戲間的箭頭；左下角第一階段就留空了，照舊不放東西。
      world: 'home', at: [0, 0.0], view: { across: 20 }, rug: [0.5, 4.5, 8.4, 3.6],
      bear: [0.396, 0.258, 0.655, 0.718],
      extra: [
        { make: () => home.lamp(), x: -8.5, z: 1.3 },                     // 最左、最右：只有寬螢幕看得到的佈景
        { make: () => home.armchair(), x: 8.5, z: 1.6 },
      ],
      things: [
        // 入口
        { id: 'door', make: () => home.door(), x: -5.3, z: 0.62, float: true },// 出去（其他玩法）
        { id: 'wardrobe', make: () => home.wardrobe(), x: -2.4, z: 1.3 },     // 換裝
        { id: 'bookshelf', make: () => home.bookshelf(), x: 5.4, z: 1.3 },    // 卡片
        { id: 'toybox', make: () => home.toybox(), x: -5.1, z: 4.3 },         // 摸一摸
        { id: 'xylophone', make: () => home.xylophone(), x: -2.3, z: 6.3 },   // 兒歌
        { id: 'easel', make: () => home.easel(0.9), x: 3.4, z: 5.7 },         // 畫畫
        // 點了會變的小東西
        { id: 'window', make: () => home.windowPane(), alts: { night: () => home.windowPane({ night: true }) }, x: 1.5, z: 0.58, float: true },
        { id: 'clock', make: () => home.cuckoo(), alts: { out: () => home.cuckoo({ out: true }) }, x: -5.3, z: 0.58, float: true },
        { id: 'frame', make: () => home.frame(), alts: { star: () => home.frame({ pic: 'star' }), fish: () => home.frame({ pic: 'fish' }) }, x: -2.4, z: 0.58, float: true },
        { id: 'plant', make: () => home.flowerpot(), alts: { bloom: () => home.flowerpot({ bloom: true }) }, x: 5.75, z: 4.3 },
        { id: 'ball', make: () => home.ball(), x: 0.95, z: 6.2 },
      ],
    },
    playroom: {
      // 遊戲間（2026-12-14 第二階段）：從客廳右下的箭頭走過來。八樣東西各是一個玩法的入口，擺法跟客廳一樣分兩排，中間是小熊。
      // 靠牆：浴室的門口（洗澡）、算盤（數數）、牆上的配對板（配對）、餐櫃（餵小熊）；地板：放大鏡（找一找）、拼圖、兩個籃子（分類）、小矮桌（聽小熊說）。
      // 左下角是回客廳的箭頭、右上角是齒輪，東西不要放到那兩個角。
      world: 'home', palette: 'playroom', at: [0, 0.0], view: { across: 20 }, rug: [0.5, 4.5, 8.0, 3.4],
      bear: [0.396, 0.258, 0.655, 0.718], corners: ['top-right', 'bottom-left'],
      extra: [
        { make: () => home.lamp(), x: -8.5, z: 1.3 },                     // 最左、最右：只有寬螢幕看得到的佈景
        { make: () => props.plant(), x: 8.6, z: 1.6 },
        { make: () => home.bunting(6.4), x: -1.3, z: 0.56, float: true }, // 牆上的三角旗
      ],
      things: [
        { id: 'bathdoor', make: () => home.bathDoor(), x: -5.3, z: 0.62, float: true },   // 洗澡
        { id: 'abacus', make: () => home.abacus(), x: -2.4, z: 1.3 },                     // 數數
        { id: 'cards', make: () => home.matchBoard({ y0: 3.3 }), x: 2.7, z: 0.58, float: true },     // 配對
        { id: 'table', make: () => home.sideboard(), x: 5.1, z: 1.4 },                    // 餵小熊
        { id: 'lens', make: () => home.magnifier(), x: -5.1, z: 4.3 },                    // 找一找
        { id: 'jigsaw', make: () => home.jigsaw(), x: -2.9, z: 6.3 },                     // 拼圖
        { id: 'blocks', make: () => home.blockPile(), x: 0.25, z: 6.6 },                  // 疊積木（2026-12-15；拼圖和籃子往兩邊挪開讓位）
        { id: 'baskets', make: () => home.baskets(), x: 3.2, z: 6.3 },                    // 分類
        { id: 'picnic', make: () => home.listenTable(), x: 5.3, z: 5.0 },                 // 聽小熊說
      ],
    },
    nook: {
      // 疊積木的那一角（2026-12-15）：web/src/modules/age2-4/screens/blocks.js 的背景，就是遊戲間的一角（同一個牆、同一種地板和地毯）。
      // 左半邊一塊矮木台（畫進背景的；位置表的 slots[0]＝整塊木台，積木站在它的上緣 v + h），App 的小熊站在右邊（bear），
      // 右上角是回家鈕。**木台上面那一整片牆要是素的**：積木會疊到畫面的八成高，後面有東西會看不清楚。沒有可以點的片。
      world: 'home', palette: 'playroom', at: [0, -1.6], view: { across: 14 }, rug: [0.4, 2.7, 11.0, 2.8],
      bear: [0.66, 0.08, 0.85, 0.418], corners: [],
      extra: [{ make: () => props.plant(), x: 6.3, z: 1.2 }],
      marks: [{ id: 'board', make: () => home.playBoard(6.7), x: -1.45, z: 2.5, cells: home.playBoardCells }],
      things: [],
    },
    bedroom: {
      // 臥室（2026-12-23，3～4 歲的四個新玩法）：從客廳左下的箭頭走過來；右下角是回客廳的箭頭、右上角是齒輪。
      // 靠牆：立著的鏡子（心情）、牆上的串珠（接接看）、床（佈景，右後方）；地上：小書架上的圖畫書（排一排）、小桌上的翻翻牌、夜燈、小兔娃娃。
      world: 'home', palette: 'bedroom', at: [0, 0.0], view: { across: 20 }, rug: [0.3, 4.6, 8.0, 3.4],
      bear: [0.396, 0.258, 0.655, 0.718], corners: ['top-right', 'bottom-right'],
      extra: [
        { make: () => home.lamp(), x: -8.5, z: 1.3 },                     // 最左、最右：只有寬螢幕看得到的佈景
        { make: () => props.plant(), x: 8.6, z: 1.6 },
        { make: () => home.bed(), x: 5.2, z: 1.4 },                       // 床（佈景）
        { make: () => home.moonPlaque(), x: -1.9, z: 0.56, float: true }, // 牆上的月亮圓牌
      ],
      things: [
        { id: 'mirror', make: () => home.mirror(), x: -5.0, z: 1.3 },                       // 心情
        { id: 'beads', make: () => home.beadString(), x: 2.3, z: 0.58, float: true },       // 接接看
        { id: 'storybook', make: () => home.storyStand(), x: -4.7, z: 4.6 },                // 排一排
        { id: 'memory', make: () => home.memoryTable(), x: -1.5, z: 6.4 },                  // 翻翻牌
        { id: 'nightlight', make: () => home.nightlight(), alts: { on: () => home.nightlight({ on: true }) }, x: 2.9, z: 5.9 },
        { id: 'bunny', make: () => home.plushBunny(), x: 5.3, z: 4.6 },
      ],
    },
    library: {
      // 書房（2026-12-14 第二階段）：選主題那一頁（modules/age2-4/screens/deckpick.js）的背景。一整面大書櫃佔掉畫面的左邊大半，
      // 架子是空的——書是 App 照卡片組排上去的；右邊是小熊站的地方，右上角是回家鈕（書櫃不要伸到那裡）。
      // 鏡頭拉得很近（across 14）、往牆的後面看，書櫃才能從地板一路到畫面頂端。沒有可以點的片。
      world: 'home', palette: 'library', at: [0, -3.6], view: { across: 14 }, rug: [3.95, 1.4, 3.3, 1.0],
      bear: [0.7, 0.075, 0.86, 0.36], corners: [],
      marks: [{ id: 'shelf', make: () => home.bigShelf(), x: -0.75, z: 0.9, cells: home.bigShelfCells }],
      things: [],
    },
    // ---- 戶外六頁（2026-12-14，使用者看了兩景的版本說每個地方要各自一頁、物件比例要調）----
    // 從客廳的門走出來是 front，往右一頁一頁是 school、shops、park、museum、site；左下、右下的箭頭（或手指滑）換頁。
    // 每一頁只有一個主角，所以鏡頭拉近（across 34～36 → 24 上下）、房子放大到跟「出去玩」裡差不多的比例：小熊大約是房子的三分之一高。
    // 世界都是 world-town.js，block 決定是哪一頁。右上角是齒輪、左下右下是箭頭，東西不要放到角落（corners 列出這一頁要檢查的角）。
    front: {
      // 家門口：自己家（回客廳）、門口的滑步車；信箱、貓、花、蝴蝶點了只是好玩。左邊的箭頭繞到工地、右邊去幼稚園。
      // 滑步車和貓的大小跟「玩滑步車」裡面一樣：車大約是小熊的三分之二高（2026-12-15 使用者說家門口那台比例怪怪的——原本比小熊還大）。
      world: 'town', block: 'front', at: TOWN.at, view: { ...OUTDOOR_VIEW, across: TOWN.across, focus: 0.5 },
      bear: TOWN.bear,
      extra: [
        { make: () => props.fence(1), x: -11.4, z: -0.6 },
        { make: () => props.fence(3), x: 9.6, z: -0.6 },
      ],
      things: [
        { id: 'house', make: () => st.house(TOWN.house), x: -1.8, z: -1 },                                           // 回客廳
        { id: 'housedoor', make: () => st.door({ s: TOWN.house }), alts: { on: () => st.door({ s: TOWN.house, open: true, inside: [home.HOME.wall, home.HOME.rug] }) }, x: -1.8 + st.DOORWAY.x * TOWN.house, z: -0.9, float: true, still: true },
        CLOUD(1, 4.6),
        { id: 'mailbox', make: () => props.mailbox(), alts: { on: () => props.mailbox({ letter: true }) }, x: 6.9, z: 0.2 },   // 小東西：信箱（點了有一封信露出來）
        { id: 'flowers', make: () => props.flowers(3, 1.4), x: 4.2, z: 0.1 },                                        // 小東西：花
        { id: 'butterfly', make: () => st.butterfly({ y: 3.6 }), x: 5.0, z: 0.4, float: true },              // 小東西：蝴蝶（在花上面飛）
        { id: 'bike', make: () => st.balanceBike({ s: 0.9 }), x: 3.8, z: 4.2 },                                      // 玩滑步車
        { id: 'cat', make: () => props.cat({ k: 1.0 }), x: -5.4, z: 3.6 },                                           // 小東西：喵
      ],
    },
    school: {
      // 幼稚園：整棟學校（進去上幼稚園）。門口每次來隨機站兩三個同學（cast；資料的 crowd），大象老師站在學校旁邊。
      // 同學和老師都站在前面的人行道上、跟小熊差不多一排：站在建築正前面的話，點擊範圍會跟學校疊在一起。
      world: 'town', block: 'school', at: TOWN.at, view: { ...OUTDOOR_VIEW, across: TOWN.across, focus: 0.5 },
      bear: TOWN.bear,
      extra: [
        { make: () => props.flowers(4, 1.2), x: -7.4, z: 0.3 },
        { make: () => props.flowers(9, 1.2), x: 7.4, z: 0.3 },
        { make: () => props.fence(2), x: -10.6, z: -0.6 },
        { make: () => props.fence(4), x: 10.6, z: -0.6 },
      ],
      things: [
        { id: 'kinder', make: () => props.school(TOWN.school), x: 0, z: -1 },                                        // 上幼稚園
        { id: 'teacher', make: () => props.elephant({ k: TOWN.pal }), x: 5.9, z: 2.8 },                              // 老師早！
        { id: 'pal1', cast: ['rabbit', 'pig', 'koala', 'penguin'], make: (k) => props.friend(k, { k: TOWN.pal }), x: -6.2, z: 2.6 },
        { id: 'pal2', cast: ['cat', 'frog', 'deer', 'lion'], make: (k) => props.friend(k, { k: TOWN.pal }), x: 3.1, z: 4.2 },
        { id: 'pal3', cast: ['dog', 'monkey', 'hippo', 'raccoon', 'fox', 'cow', 'squirrel'], make: (k) => props.friend(k, { k: TOWN.pal }), x: -3.1, z: 4.4 },
        // 前排已經站滿了人，新的小東西放在學校兩邊的天空：左邊一束飄著的氣球、右邊一隻蝴蝶
        CLOUD(2, -6.9),
        { id: 'balloons', make: () => town.balloons(0, 1.15, 3.0), x: -6.7, z: 0.2, float: true },
        { id: 'butterfly', make: () => st.butterfly({ y: 3.7 }), x: 6.6, z: 0.3, float: true },
      ],
    },
    shops: {
      // 商店街：診所、牙醫、理髮店、水果店四間並排。水果店的玩法還沒做，先當佈景（still）。
      world: 'town', block: 'shops', at: TOWN.at, view: { ...OUTDOOR_VIEW, across: TOWN.across, focus: 0.5 },
      bear: TOWN.bear,
      extra: [
        { make: () => props.bush(6), x: -10.4, z: 0.2 },
        { make: () => props.bush(9), x: 10.4, z: 0.2 },
        { make: () => town.pinwheelStick(), x: -5.8, z: 3.9 },                                                        // 風車的桿子和小花盆（頭是另一片，會轉）
      ],
      things: [
        CLOUD(3, -5.3),
        { id: 'pinwheel', make: () => town.pinwheel(), x: -5.8, z: 3.95, float: true },                              // 小東西：風車
        { id: 'balloons', make: () => town.balloons(2, 1.1), x: 4.2, z: 4.1 },                                       // 小東西：氣球
        { id: 'clinic', make: () => town.shop('doctor', TOWN.shop), x: -6.0, z: -1 },                               // 看醫生
        { id: 'dentist', make: () => town.shop('dentist', TOWN.shop), x: -2.0, z: -1 },                             // 看牙醫
        { id: 'barber', make: () => town.shop('hair', TOWN.shop), x: 2.0, z: -1 },                                  // 剪頭髮
        { id: 'fruit', make: () => town.shop('fruit', TOWN.shop), x: 6.0, z: -1 },                                  // 水果店（modules/age2-4/screens/shop.js）
      ],
    },
    park: {
      // 公園：整個公園的入口（進去去公園）。小狗、小鳥點了只是好玩。
      world: 'town', block: 'park', at: TOWN.at, view: { ...OUTDOOR_VIEW, across: TOWN.across, focus: 0.5 },
      bear: TOWN.bear,
      extra: [
        { make: () => props.bench(), x: 8.6, z: 0.4 },
        { make: () => props.flowers(6, 1.2), x: -8.2, z: 0.4 },
      ],
      things: [
        { id: 'park', make: () => town.park(TOWN.park), x: 0, z: -1 },                                               // 去公園
        { id: 'dog', make: () => park.dog(1.0), x: 5.4, z: 3.0 },                                                      // 小東西：汪
        { id: 'birds', make: () => park.birds(1.0), x: -5.0, z: 2.6 },                                                 // 小東西：啾
        CLOUD(4, -3.2, 7.2),
        { id: 'kite', make: () => park.kite(), x: -6.9, z: -4.6, float: true },                                       // 小東西：風箏（在左邊的天空）
        { id: 'ball', make: () => props.ball(1, 1.45), x: 2.4, z: 4.8 },                                              // 小東西：球（會滾到小熊腳邊）
      ],
    },
    museum: {
      // 博物館：一整棟（進去去博物館）。門口一隻小恐龍，點了只是好玩。
      world: 'town', block: 'museum', at: TOWN.at, view: { ...OUTDOOR_VIEW, across: TOWN.across, focus: 0.5 },
      bear: TOWN.bear,
      extra: [
        { make: () => props.bush(4), x: -8.4, z: 0.2 },
        { make: () => props.flowers(2, 1.2), x: -6.9, z: 0.5 },
      ],
      things: [
        { id: 'museum', make: () => town.museum(TOWN.museum), x: 0, z: -1 },                                         // 去博物館
        { id: 'dino', make: () => mus.toyDino({ y: 0 }), x: 5.6, z: 2.0 },                                            // 小東西：小恐龍
        CLOUD(5, -6.4),
        { id: 'egg', make: () => mus.egg(), alts: { crack: () => mus.egg({ state: 'crack' }), baby: () => mus.egg({ state: 'baby' }) }, x: -4.6, z: 2.6 },   // 小東西：恐龍蛋（蛋 → 裂開 → 小恐龍）
        { id: 'butterfly', make: () => st.butterfly({ y: 3.2 }), x: -6.4, z: 0.5, float: true },             // 小東西：蝴蝶
      ],
    },
    site: {
      // 工地（路的盡頭，整片泥土地）：後面停著挖土機和吊車、右前方一台推土機，點哪一台就進去操作哪一台
      // （畫法跟 App 裡操作的是同一份，props-site.js）。右邊的箭頭繞回家門口。三角錐、水泥管、土堆點了只是好玩。
      world: 'town', block: 'site', at: TOWN.at, view: { ...OUTDOOR_VIEW, across: TOWN.siteAcross, focus: 0.5 },
      bear: TOWN.bear,
      extra: [
        { make: () => site.barrier(2), x: -12.8, z: -3.6 },
        { make: () => site.barrier(2), x: 12.8, z: -3.6 },
        { make: () => site.cones(2), x: 0.2, z: -1.6 },
      ],
      things: [
        { id: 'digger', make: () => site.excavator(TOWN.machine), x: -5.6, z: -1.6 },                                // 工地：挖土機
        { id: 'crane', make: () => site.crane(TOWN.machine), x: 5.8, z: -1.6 },                                      // 工地：吊車
        { id: 'dozer', make: () => site.bulldozer(TOWN.machine), x: 6.0, z: 4.8 },                                   // 工地：推土機
        CLOUD(6, 0.5, 8.0),
        { id: 'cones', make: () => site.cones(1, 1.9), x: -3.4, z: 3.0 },                                             // 小東西：三角錐
        { id: 'pipes', make: () => site.pipes(), x: -6.9, z: 4.4 },                                                   // 小東西：水泥管
        { id: 'dirt', make: () => site.dirtPile(0.9), x: -3.0, z: 7.2 },                                              // 小東西：土堆
      ],
    },
  },
};
