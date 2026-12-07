// 每個情境的每個地點：用哪個世界、鏡頭對著哪裡、哪幾樣東西可以點。
//   world   world-{名字}.js
//   at      鏡頭對著世界的哪一點 [x, z]（那一點落在畫面中間偏下一點的「清楚的那一帶」）
//   view    鏡頭：across＝畫面橫著看得到幾個世界單位（越小越近；小熊 3.3 高，20 左右時牠大約佔畫面高的兩成）
//   omit    這個世界固定的東西裡，這個地點不要的
//   extra   這個地點自己多擺的背景（不能點）：[{ make, x, z, yaw }]
//   harness 這個地點自己的光和色調（蓋掉世界的：grade、light…）
//   filler  草叢、小花、石頭的密度（1＝原本，近景用 0.5 左右，留空位給可以點的）
//   things  可以點的：id 就是 web/src/core/routines.js 裡的名字。make 怎麼畫、x／z 放在世界的哪裡；
//           id 跟世界裡固定的東西同名、又沒寫 make／x／z 的，就是「把那一樣變成可以點的」。
//           alts 是同一樣東西的其他樣子（開／關、難過的臉），站在同一個位置。
//           float: true＝不落地的（掛在牆上、板子上），沒有影子。
// 改完跑：python tools/paper-scenes.py kindergarten [地點…]，它會重畫、重寫位置表、自己檢查。
import * as props from './props.js';

const C = props.C;
const kid = (o) => props.bear({ hat: true, ...o });

export const Shots = {
  kindergarten: {
    gate: {
      world: 'school', at: [1, -0.9], view: { across: 21, focus: 0.5 }, filler: 0.5, omit: ['bench', 'bus'],
      things: [
        { id: 'teacher', make: () => props.elephant(), x: 4.1, z: -0.7 },
        { id: 'rabbit', x: -4.6, z: -0.4 },
        { id: 'dad', make: () => props.dad(), x: -1.5, z: 1.5 },
        { id: 'bear', make: () => kid({ pack: true }), alts: { sad: () => kid({ pack: true, face: 'sad' }) }, x: 1.0, z: 1.9 },
        { id: 'cat', x: 6.4, z: 2.2, yaw: 0 },
        { id: 'mailbox', x: -4.9, z: 2.6 },
        { id: 'flowers', make: () => props.flowers(3, 1.6), x: 3.0, z: 4.4 },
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
        { id: 'blocks', make: () => props.brickPile(), alts: { block_a: () => props.brick(C.roof), block_b: () => props.brick(C.sun), block_c: () => props.brick(C.sky) }, x: -4.7, z: 3.6 },
        { id: 'xylo', make: () => props.xylophone(), x: 1.7, z: 4.6 },
      ],
    },
    pickup: {
      world: 'school', at: [1, -0.9], view: { across: 21, focus: 0.5 }, filler: 0.5, omit: ['bench', 'bus'],
      harness: { grade: 'saturate(1.12) contrast(1.05) sepia(0.2)', light: [0.75, 1.0, 0.4] },     // 下午：偏暖的光，影子倒向另一邊
      things: [
        { id: 'teacher', make: () => props.elephant(), x: -2.4, z: -0.6 },
        { id: 'cat', x: 6.6, z: 0.3, yaw: 0 },
        { id: 'bear', make: () => kid({ pack: true }), x: 0.5, z: 1.4 },
        { id: 'rabbit', x: -4.6, z: 1.8 },
        { id: 'dad', make: () => props.dad(), x: 3.5, z: 1.9 },
        { id: 'bus', make: () => props.bus(0.62), x: -0.9, z: 4.7 },
      ],
    },
  },
};
