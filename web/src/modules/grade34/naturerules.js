// 營地動植物的規則：誰在哪裡。純資料＋純函式，不 import three、不 import 存檔，Node 可以直接測。
// 規格 docs/specs/2026-12-30-營地天空森林與動植物.md 2.4。這一版（N3）只有固定的八種；引來的（N5）之後加在這支。
//
// 固定的只站在本來就不能擺東西的格子（campmap 的 'T' 樹、'B' 灌木），所以不佔格子、不擋路、不用搬家、存檔不變。
//   cell     站哪一格 [c, r]
//   beside   站在旁邊的哪幾格，照順序挑第一個走得到的：左右兩側優先（站正前面會把牠擋住，小孩看不到牠動）；都走不到才讓 campgrid 的 standFor 找
//   instead  true＝那一格原本的樹或灌木不畫，換成牠自己的模型；false＝停在原本的灌木上，灌木照畫
//   kind     'plant' 植物（合成一個 mesh）、'animal' 動物（另一個 mesh）
//   sfx      點了出哪個木頭聲 [名字, 音高]（core 的 VoiceService.playEffect；沒有新的聲音檔）
export const FIXED_NATURE = [
    { id: 'nat-aroid', cell: [2, 1], beside: [[3, 1]], instead: true, kind: 'plant', sfx: ['page', 0.9] },
    { id: 'nat-fungi', cell: [0, 4], beside: [[1, 4]], instead: true, kind: 'plant', sfx: ['bloop', 0.8] },
    { id: 'nat-fern', cell: [0, 6], beside: [[1, 6]], instead: true, kind: 'plant', sfx: ['page', 1.15] },
    { id: 'nat-treefern', cell: [0, 9], beside: [[1, 9]], instead: true, kind: 'plant', sfx: ['page', 0.75] },
    { id: 'nat-goldenrain', cell: [27, 9], beside: [[26, 9]], instead: true, kind: 'plant', sfx: ['page', 1.3] },
    { id: 'nat-snail', cell: [4, 4], beside: [[5, 4], [3, 4]], instead: false, kind: 'animal', sfx: ['bloop', 1.35] },
    { id: 'nat-spider', cell: [22, 11], beside: [[21, 11], [23, 11]], instead: false, kind: 'animal', sfx: ['tap', 1.4] },
    { id: 'nat-dragonfly', cell: [3, 6], beside: [[2, 6]], instead: false, kind: 'animal', sfx: ['tap', 1.8] }
];

const BY_ID = {};
for (const f of FIXED_NATURE) BY_ID[f.id] = f;

/** 固定的那一種站在哪；不是固定的（或不認得）回 null。 */
export const fixedNature = id => (Object.prototype.hasOwnProperty.call(BY_ID, id) ? BY_ID[id] : null);

/** 哪幾格原本的樹不畫：{ 'c,r': true }（props3d 的 createProps 用）。 */
export function natureSkips() {
    const out = {};
    for (const f of FIXED_NATURE) if (f.instead) out[f.cell[0] + ',' + f.cell[1]] = true;
    return out;
}
