// 營地上「叫小孩去佈置」那幾句話，照現在有沒有東西挑哪一句。純函式，不 import 任何東西（3D、2D、面板、測試共用，兩種畫法講法一致）。
// ground＝地上有幾件擺設，bag＝背包裡有幾件。

/** 按「佈置」時冒出來的那一句。 */
export function decorateHint(ground, bag) {
    if (ground > 0) return '按著東西拖去別的地方。綠色的格子可以放；拖到「背包」上就收起來。';
    if (bag > 0) return '地上沒有東西了。按「背包」，把東西拿出來再擺。';
    return '還沒有東西可以擺。按「出發」過一關，就會帶一件回來。';
}

/** 背包面板底下那一行。 */
export function bagHint(ground, bag) {
    if (bag > 0) return '點一樣，就放回營地。';
    if (ground > 0) return '背包是空的。按「佈置」，把東西拖到「背包」上就能收起來。';
    return '還沒有東西可以擺。按「出發」過一關，就會帶一件回來。';
}

/** 點隊員時輪流念的話。第三句平常是叫人去佈置；地上和背包都沒東西時改成告訴他怎麼拿到東西。 */
export function greetings(ground, bag) {
    const none = ground + bag === 0;
    return ['今天想去哪一座島？', '走到帳篷可以換造型。', none ? '按「出發」過一關，就會帶一件東西回來擺。' : '按「佈置」，東西就可以搬去別的地方。', '告示板上寫著今天島上的事。', '卡住了就按提示，沒關係的！', '探險隊，出發！'];
}

/** 點到帳篷、告示板這些固定物（佈置時，點一下不是拖）：說它們不能搬。 */
export const FIXED_HINT = '這個不能搬喔，能搬的是帶回來的東西。';

const names = list => list.map(f => '「' + f.name + '」').join('、');

/** 舊存檔第一次進來，補了基本擺設：placed＝擺在地上的、bagged＝放不下進背包的（都是 find 物件）。
 *  where：'front'＝地上的都在帳篷前面約定的那幾格；別的值（被擠到別處）就不講位置。 */
export function starterNote(placed, bagged, where) {
    let text = '營地多了' + names(placed.concat(bagged)) + '。';
    const inBag = bagged.length ? names(bagged) + '先收在背包裡，按「背包」就能拿出來' : '';
    if (placed.length) {
        // 有一部分進背包時，要講清楚哪幾件在地上（不然像是三件都在帳篷前）
        const who = bagged.length ? names(placed) : '';
        text += who + (where === 'front' ? '放在帳篷前面' : '已經擺在地上') + (inBag ? '，' + inBag : '') + '。想搬去別的地方就按「佈置」。';
    } else text += inBag + '。';
    return text;
}

/** 補送的基本擺設擺好之後：地上的是不是都在約定的格子（帳篷前面）。2D、3D 共用。plan.placed 每筆有 atWant。 */
export function starterWhere(placedPlan) {
    return placedPlan.every(p => p.atWant) ? 'front' : 'ground';
}

/** 同一次開機，已經有「帶回來了」那句時，再補一小句講基本擺設（不要兩個泡泡互蓋）。沒補就回空字串。 */
export function starterAlso(placed, bagged) {
    if (!placed.length && !bagged.length) return '';
    return '營地也多了' + names(placed.concat(bagged)) + (bagged.length ? '，其中' + names(bagged) + '在背包裡' : '') + '。';
}

/** 全新存檔第一次進營地的歡迎詞後面接的那一小句（沒補基本擺設就空字串）。 */
export function welcomeExtra(placedCount, baggedCount) {
    if (placedCount > 0) return '地上先放了幾樣小東西，按「佈置」就能搬著玩。';
    if (baggedCount > 0) return '背包裡先放了幾樣小東西，按「背包」就能拿出來。';
    return '';
}
