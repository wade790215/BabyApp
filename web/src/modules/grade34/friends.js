// 島上的朋友什麼時候來營地、來了說什麼（2027-01-02；以前要整座島全過才來，最短 10 關、最長 33 關，太久了）。
// 規則：那座島過了 MEET_AT 關，牠下一次開營地就來認識她；認識過的每天來一位。見面會說一句「看到你做過的事」，只講存檔裡真的有的。
// **沒有好感度、沒有送禮、沒有「好久沒來」**：沒來玩不會怎樣，也不會提。純函式，Node 可以直接測。
import { hash, pickFrom } from './today.js';

export const MEET_AT = 1;
const NEAR = 2;             // 幾格以內算「旁邊」

/** 存檔 queue 裡記「認識過這座島的朋友」的鑰匙；同一天的 days 也用它，值是那天第幾個認識的。 */
export const metKey = game => 'met_' + game;

/**
 * 今天誰在營地：{ game, first } 或 null。
 * islands：[{ game, cleared }]（照島的順序）；met(game)：認識過沒；today：今天做過的事（Save.day）。
 * 還沒認識的先來；今天剛認識的就留到今天結束（不會一轉頭換了別人）；不然照日期從認識的裡面挑一位。
 */
export function friendToday(islands, met, today, day) {
    const able = islands.filter(i => i.cleared >= MEET_AT);
    const fresh = able.find(i => !met(i.game));
    if (fresh) return { game: fresh.game, first: true };
    let last = null, top = 0;
    for (const i of able) { const n = Number(today[metKey(i.game)]) || 0; if (n > top) { top = n; last = i; } }
    const one = last || pickFrom(able, day + '|visitor');
    return one ? { game: one.game, first: false } : null;
}

/** 地上這一格在什麼東西旁邊（給「你的燈籠放在水邊」用）。map 是 parseMap 回的。 */
export function whereWord(map, c, r) {
    let best = null, near = NEAR + 1;
    const words = { tent: '帳篷', fire: '營火', hut: '小屋', plant: '小盆栽', ruins: '石頭迷宮' };
    for (const id of Object.keys(map.places)) {
        const p = map.places[id], word = p.bed ? '花圃' : words[id];
        if (!word) continue;
        const dx = Math.max(p.cells[0] - c, 0, c - (p.cells[0] + p.cells[2] - 1)), dy = Math.max(p.cells[1] - r, 0, r - (p.cells[1] + p.cells[3] - 1));
        const d = Math.max(dx, dy);
        if (d < near) { near = d; best = word + '旁邊'; }
    }
    for (let y = r - NEAR; y <= r + NEAR; y++) for (let x = c - NEAR; x <= c + NEAR; x++) {
        const d = Math.max(Math.abs(x - c), Math.abs(y - r));
        if (d < near && y >= 0 && y < map.rows && x >= 0 && x < map.cols && map.ground[y][x] === 'water') { near = d; best = '水邊'; }
    }
    return best || '營地裡';
}

/** 可以說的「我記得」：facts＝{ level 這座島最近過的那一關, deco: { name, where }, flower 開著的花, indoor 小屋裡的一件 }，沒有的就不說。 */
export function memories(facts) {
    const out = [];
    if (facts.deco) out.push('你的「' + facts.deco.name + '」放在' + facts.deco.where + '，真好看！');
    if (facts.flower) out.push('你種的' + facts.flower + '開花了，我一來就看到！');
    if (facts.level) out.push('你過了「' + facts.level + '」那一關，我有看到喔！');
    if (facts.indoor) out.push('你的小屋裡有「' + facts.indoor + '」，我也好想進去坐坐。');
    return out;
}
/** 今天說哪一句：每天從不一樣的開始，同一天多點幾下就換下一句（turn＝點了幾下）。沒有就 ''。 */
export const pickMemory = (list, key, turn) => (list.length ? list[(hash(key) + turn) % list.length] : '');
