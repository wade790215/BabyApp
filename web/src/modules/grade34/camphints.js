// 營地上「叫小孩去佈置」那幾句話，照現在有沒有東西挑哪一句。純函式，不 import 任何東西（3D、2D、面板、測試共用，兩種畫法講法一致）。
// ground＝地上有幾件擺設，bag＝背包裡有幾件。

/** 按「佈置」時冒出來的那一句。 */
export function decorateHint(ground, bag) {
    if (ground > 0) return '按著東西拖去別的地方。綠色的格子可以放；拖到「背包」上就收起來。';
    if (bag > 0) return '地上沒有東西了。按「背包」，把東西拿出來再擺。';
    return '還沒有東西可以擺。按「出發」過一關，就會帶一件回來。';
}

/** 背包面板底下那一行。 */
export function bagHint(ground, bag, indoor) {
    if (bag > 0) return indoor ? '點一樣，就放進小屋。' : '點一樣，就放回營地。';
    if (ground > 0) return '背包是空的。按「佈置」，把東西拖到「背包」上就能收起來。';
    return '還沒有東西可以擺。按「出發」過一關，就會帶一件回來。';
}

/** 點隊員時輪流念的話。第三句平常是叫人去佈置；地上和背包都沒東西時改成告訴他怎麼拿到東西。 */
export function greetings(ground, bag) {
    const none = ground + bag === 0;
    return ['今天想去哪一座島？', '走到帳篷可以換造型。', none ? '按「出發」過一關，就會帶一件東西回來擺。' : '按「佈置」，東西就可以搬去別的地方。', '告示板上寫著今天島上的事。', '卡住了就按提示，沒關係的！', '探險隊，出發！'];
}

// ---- 營地天空森林與動植物 N3：點了動植物冒出來的泡泡 ----
export const NATURE_BOOK = '看圖鑑 ›';
/** 動植物的泡泡要不要有「看圖鑑 ›」鈕。使用者 2026-12-31 決定：圖鑑還沒有動植物那一頁（N4），按了找不到牠，先不顯示。**N4 做完改回 true**（camp-check 的 nature 段會跟著查有沒有）。 */
export const NATURE_BOOK_ON = false;
export const NATURE_WAIT = '（這一種的小知識，等大人看過就會出現。）';
/** row＝naturedata.js 的一筆；shown＝natureVisible。看過的念事實，有安全提醒就接在後面；還沒看過的只講等大人看，不漏一個字。 */
export function natureLine(row, shown) { return shown ? row[2] + row[5].care : NATURE_WAIT; }

/** 點到帳篷、告示板這些固定物（佈置時，點一下不是拖）：說它們不能搬。 */
export const FIXED_HINT = '這個不能搬喔，能搬的是帶回來的東西。';

// ---- 營地小屋 S4、S5：室內佈置、牆和地板 ----
export const HUT_FULL = '小屋裡放滿了，先收幾樣進背包。';
export const HUT_ALL_FULL = '東西太多了，先收幾樣進背包。';
export const HUT_NO_ROOM = '小屋裡沒有空位了。';
export const YARD_NO_ROOM = '外面沒有空位了。';
export const HUT_DOOR_HINT = '把東西拖到門外，就會搬到外面。';
export const HUT_STYLE_BUTTON = '牆和地板';
export const HUT_STYLE_WALL = '牆';
export const HUT_STYLE_FLOOR = '地板';
/** 搬進小屋、搬到外面之後隊員說的。 */
export function hutMovedNote(name, into) { return '「' + name + '」' + (into ? '放進小屋了。' : '搬到外面了。'); }

const names = list => list.map(f => '「' + f.name + '」').join('、');

/** 舊存檔第一次進來，補了基本擺設：placed＝擺在地上的、bagged＝放不下進背包的（都是 find 物件）。
 *  plays：id → 是不是可以彈的樂器（itemacts.js 的 ITEM_PLAYS；這支不 import，由呼叫的人給）；補的裡面有就多接半句。
 *  where：'front'＝地上的都在帳篷前面約定的那幾格；別的值（被擠到別處）就不講位置。 */
export function starterNote(placed, bagged, where, plays) {
    let text = '營地多了' + names(placed.concat(bagged)) + '。';
    const inBag = bagged.length ? names(bagged) + '先收在背包裡，按「背包」就能拿出來' : '';
    if (placed.length) {
        // 有一部分進背包時，要講清楚哪幾件在地上（不然像是全部都在帳篷前）
        const who = bagged.length ? names(placed) : '';
        text += who + (where === 'front' ? '放在帳篷前面' : '已經擺在地上') + (inBag ? '，' + inBag : '') + '。想搬去別的地方就按「佈置」。';
    } else text += inBag + '。';
    return text + playNote(placed, bagged, plays);
}

/** 補的東西裡有可以彈的樂器時多接的那半句（plays 同 starterNote；沒有樂器、沒給 plays 回空字串）。 */
function playNote(placed, bagged, plays) {
    const has = list => !!plays && list.some(f => plays(f.id));
    if (has(placed)) return '點一下就能彈。';
    if (has(bagged)) return '擺出來以後，點一下就能彈。';       // 在背包裡點一下是拿出來，不是彈
    return '';
}

/** 補送的基本擺設擺好之後：地上的是不是都在約定的格子（帳篷前面）。2D、3D 共用。plan.placed 每筆有 atWant。 */
export function starterWhere(placedPlan) {
    return placedPlan.every(p => p.atWant) ? 'front' : 'ground';
}

/** 同一次開機，已經有「帶回來了」那句時，再補一小句講基本擺設（不要兩個泡泡互蓋）。沒補就回空字串。plays 同 starterNote。 */
export function starterAlso(placed, bagged, plays) {
    if (!placed.length && !bagged.length) return '';
    return '營地也多了' + names(placed.concat(bagged)) + (bagged.length ? '，其中' + names(bagged) + '在背包裡' : '') + '。' + playNote(placed, bagged, plays);
}

/** 一關都沒過的存檔，補了基本擺設那一次，歡迎詞後面接的那一小句（沒補就空字串）。
 *  placed、bagged：find 物件的清單（只給件數也可以，那就不講樂器）；plays 同 starterNote。這裡沒有列出名字，所以講明是「樂器」。 */
export function welcomeExtra(placed, bagged, plays) {
    const list = x => (Array.isArray(x) ? x : []), count = x => (Array.isArray(x) ? x.length : x);
    const play = playNote(list(placed), list(bagged), plays), tail = play ? '樂器' + play : '';
    if (count(placed) > 0) return '地上先放了幾樣小東西，按「佈置」就能搬著玩。' + tail;
    if (count(bagged) > 0) return '背包裡先放了幾樣小東西，按「背包」就能拿出來。' + tail;
    return '';
}

/** 營地小屋與種花 S1：開營地時把被小屋、花圃佔掉格子的擺設搬走了，隊員說的那一句。moves＝hutplan.js 的 planEvictions 回的
 *  [{ id, to: { u, v } | 'bag' }]；沒搬回 ''。 */
export function evictNote(moves) {
    const list = moves || [];
    const bag = list.filter(m => m.to === 'bag').length, moved = list.length - bag;
    if (!list.length) return '';
    if (!moved) return '我把 ' + bag + ' 件收進背包了。';
    return '我把 ' + moved + ' 件搬到旁邊了。' + (bag ? '還有 ' + bag + ' 件先收進背包。' : '');
}

// ---------- 營地小屋與種花 S8：種花、拔花的字（3D 的花圃面板和隊員說的話用） ----------
export const GARDEN_PICK_TITLE = '種什麼花？';
export const GARDEN_PULL = '拔掉';
export const GARDEN_PULL_AGAIN = '再按一次就拔掉';
export const GARDEN_KEEP = '不要';
export const GARDEN_NO_SEED = '還沒有種子。過關會拿到種子，一天最多三包。';      // 2026-12-28：統一叫「種子」；過關不一定送（一天最多 PACKS_PER_DAY 包、袋子滿了不送），不說「就會」
export const GARDEN_PULLED = '拔起來了，種子收回袋子。';
export const GARDEN_HIDDEN = '現在看不到花。';
export const GARDEN_CANT = '這一格現在不能種。';
export const GARDEN_FACT_LATER = '';       // 2026-12-28：還沒看過的花，卡上那一行什麼都不寫（以前寫「等大人看過就會出現」）；草稿模式照樣出事實
/** 袋子裡有幾顆種子（面板上、隊員說的話裡都用這一句）。 */
export function gardenSeedLine(n) { return '種子：' + Math.max(0, n | 0); }
/** 點到花圃的框（沒點到哪一格）時隊員說的：seeds＝袋子裡幾顆，empty＝這一塊還有幾格空的。 */
export function gardenFrameHint(seeds, empty) {
    if (!(seeds > 0)) return GARDEN_NO_SEED;
    if (!(empty > 0)) return '這一塊種滿了。';
    return '點一格來種花。（' + gardenSeedLine(seeds) + '）';
}
/** 花長到第幾階（0 小芽、1 花苞、2 開花）的名字。 */
export function gardenStageName(g) { return g >= 2 ? '開花了' : g === 1 ? '花苞' : '小芽'; }
/** 還要過幾關才開花（stages＝garden.js 的 STAGES）。 */
export function gardenBloomNote(g, stages) {
    const left = Math.max(0, (stages || 3) - 1 - (g | 0));
    return left ? '再過 ' + left + ' 關就開花。' : '已經長到最大了，會一直開著。';      // 上面那一行已經寫「開花了」，這裡不重複
}
/** 種好之後隊員說的。 */
export function gardenPlantedNote(name) { return '種好' + (name || '花') + '了！過一關，它就會長大。'; }

// ---------- 營地小屋與種花 S10：2D 營地（?camp2d、開不了 WebGL）只看不種、不進小屋 ----------
export const HUT_2D = '這裡進不了小屋。';         // 2026-12-28：小孩不知道什麼是「3D 營地」；修正 3：電腦上也會看到，不提「平板」
export const GARDEN_2D = '這裡只能看花，不能種。';
/** 2D 背包底下接的那一小句：小屋裡放著幾件（2D 看不到小屋裡面，不說的話東西像不見了）。0 件回 ''。 */
export function hutKeepsNote(n) { return n > 0 ? '另外有 ' + n + ' 件放在小屋裡。' : ''; }
