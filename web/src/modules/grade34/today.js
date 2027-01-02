// 「今天島上的事」：每天從池子裡固定挑三件可以做的事。純函式，不 import 任何東西，Node 可以直接測。
// **不是登入獎勵**：沒有連續天數、沒有「完成幾件」、不會過期、可以都不做；做了不給擺設，只是一件接回學習的小事。
// 這支檔裡沒有、也不可以有任何東西去讀「昨天有沒有來」。
// 三類各挑一件：出發（去玩一關）、營地（在營地做的）、想一想（一題或生字）；那一類沒有能做的就從別類補。
// ctx（外面算好傳進來）：
//   next   { game, level0, title, gameTitle } 或 null   還沒過的下一關（推薦的）
//   again  { game, level0, title, stars } 或 null       不到三星、可以再試的一關
//   visitor { game, name } 或 null                     今天在營地的那位島民（friends.js）
//   speak  { level0, en } 或 null                      說說看已經過的一關裡的一句
//   quizId 可以考的發現 id 或 ''
//   hasWords 這週有沒有生字　plant 盆栽還能不能長　bottle 還有沒有沒讀過的信

export function dayKey(date) {
    const p = n => (n < 10 ? '0' : '') + n;
    return date.getFullYear() + '-' + p(date.getMonth() + 1) + '-' + p(date.getDate());
}
export const validDay = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

/** 字串 → 固定的整數（同一天、同樣的字每台算出來一樣）。 */
export function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}
/** 從清單裡照 key 固定挑一個。 */
export const pickFrom = (list, key) => (list.length ? list[hash(key) % list.length] : null);

export const GROUPS = ['go', 'camp', 'think'];
export const POOL = [
    { kind: 'next', group: 'go', title: '今天推薦的一關', can: c => !!c.next,
      say: c => c.next.gameTitle + '第 ' + (c.next.level0 + 1) + ' 關「' + c.next.title + '」，會帶回什麼還不知道。', param: c => c.next.game + ':' + c.next.level0 },
    { kind: 'again', group: 'go', title: '再試一次', can: c => !!c.again,
      say: c => '「' + c.again.title + '」上次 ' + '★'.repeat(c.again.stars) + '，想換個方法再試試嗎？', param: c => c.again.game + ':' + c.again.level0 },
    { kind: 'visitor', group: 'go', title: '有訪客', can: c => !!c.visitor,
      say: c => c.visitor.name + '來營地了，想找你一起玩一下。', param: c => c.visitor.game },
    { kind: 'speak1', group: 'go', title: '說一句英文', can: c => !!c.speak,
      say: c => '回說說看第 ' + (c.speak.level0 + 1) + ' 關再唸一次，裡面有這一句：' + c.speak.en, param: c => String(c.speak.level0) },
    { kind: 'bottle', group: 'camp', title: '海邊漂來一個瓶子', can: c => !!c.bottle,
      say: () => '裡面有一封信，好像在問你問題。', param: () => '' },
    { kind: 'care', group: 'camp', title: '照顧小盆栽', can: c => !!c.plant,
      say: () => '澆一點水，看看它今天長怎樣。', param: () => '' },
    { kind: 'quizme', group: 'think', title: '考考你', can: c => !!c.quizId,
      say: () => '你帶回來的東西裡，有一樣想考考你。', param: c => c.quizId },
    { kind: 'words', group: 'think', title: '這週的生字', can: c => !!c.hasWords,
      say: () => '大人放了這週的字，來練一輪。', param: () => '' }
];

/** 那一天的三件事：[{ kind, group, title, say, param }]。同一天、同樣的 ctx 一定挑出一樣的；都是現在能做的；不重複。 */
export function pickTasks(day, ctx, max = 3) {
    const able = POOL.filter(t => { try { return t.can(ctx); } catch (e) { return false; } });
    const out = [];
    for (const group of GROUPS) {
        const one = pickFrom(able.filter(t => t.group === group), day + '|' + group);
        if (one) out.push(one);
    }
    // 不夠三件：從剩下的補（一樣照日期固定挑）
    let rest = able.filter(t => out.indexOf(t) < 0), n = 0;
    while (out.length < max && rest.length) {
        const one = pickFrom(rest, day + '|more' + n++);
        out.push(one);
        rest = rest.filter(t => t !== one);
    }
    return out.slice(0, max).map(t => ({ kind: t.kind, group: t.group, title: t.title, say: t.say(ctx), param: t.param(ctx) }));
}

/** 今天的瓶中信是第幾封（從 0 算）：讀到第 read 封了，今天讀過的話回今天那封（不往前跳）。doneToday＝今天記的那封的編號字串或 undefined。 */
export function bottleIndex(read, doneToday) {
    if (doneToday !== undefined && doneToday !== '' && !isNaN(Number(doneToday))) return Number(doneToday);
    return read;
}
