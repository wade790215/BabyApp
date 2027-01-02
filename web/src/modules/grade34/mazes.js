// 題目本：自己出的機關迷宮存好幾題，每一題寫著是誰出的（2027-01-02，親子一起玩）。純函式，不碰畫面、不碰存檔；
// 畫面是 screens/build.js。只存在這台裝置（babyapp.g34.mazes，不同步），玩了不記星星。
// 一題：{ id, rows, par（最少幾塊）, by（誰出的，AUTHORS 的 id）, best（別人走到過、最少用了幾塊；0＝還沒有人走到） }
export const MAZES_KEY = 'babyapp.g34.mazes';
export const MAZES_MAX = 12;
export const AUTHORS = [
    { id: 'me', name: '我', icon: '🧒' }, { id: 'dad', name: '爸爸', icon: '👨' }, { id: 'mom', name: '媽媽', icon: '👩' },
    { id: 'grandpa', name: '阿公', icon: '👴' }, { id: 'grandma', name: '阿嬤', icon: '👵' }, { id: 'sibling', name: '兄弟姊妹', icon: '👫' },
    { id: 'friend', name: '朋友', icon: '🤝' }
];
const ROW = /^[#.G><v^]{6}$/;
export const authorOf = id => AUTHORS.find(a => a.id === id) || AUTHORS[0];

const whole = (v, max) => { const n = Math.floor(Number(v)); return n > 0 && n <= max ? n : 0; };
function cleanOne(m) {
    if (!m || typeof m !== 'object' || !Array.isArray(m.rows) || m.rows.length !== 4 || !m.rows.every(r => typeof r === 'string' && ROW.test(r))) return null;
    const id = whole(m.id, 1e9), par = whole(m.par, 8);
    return id && par ? { id, rows: m.rows.slice(), par, by: authorOf(m.by).id, best: whole(m.best, 99) } : null;
}
/** 存檔的字串 → 一串題目；壞掉的那幾題丟掉，整串壞掉就當空的。 */
export function parseMazes(text) {
    let list = null;
    try { list = JSON.parse(text); } catch (e) { /* 壞掉的當空的 */ }
    const seen = {};
    return (Array.isArray(list) ? list : []).map(cleanOne).filter(m => m && !seen[m.id] && (seen[m.id] = true)).slice(0, MAZES_MAX);
}
/** 存一題，新的排最前面。回 { list, id, why }：why 'full' 滿了、'same' 已經有一模一樣的（id 是那一題）。 */
export function addMaze(list, rows, par, by) {
    const same = list.find(m => m.rows.join() === rows.join());
    if (same) return { list, id: same.id, why: 'same' };
    if (list.length >= MAZES_MAX) return { list, id: 0, why: 'full' };
    const id = list.reduce((n, m) => Math.max(n, m.id), 0) + 1, maze = cleanOne({ id, rows, par, by });
    return maze ? { list: [maze].concat(list), id, why: '' } : { list, id: 0, why: 'bad' };
}
export const removeMaze = (list, id) => list.filter(m => m.id !== id);
/** 有人走到了：記最少用了幾塊。 */
export const wonMaze = (list, id, blocks) => list.map(m => (m.id === id && whole(blocks, 99) && (!m.best || blocks < m.best) ? { ...m, best: blocks } : m));
/** 一題 → 機關迷宮那一頁要的一關。 */
export function mazeLevel(m) {
    const who = authorOf(m.by).name;
    return { maze: m.id, by: who, title: who + '出的一關', rows: m.rows.slice(), slots: Math.min(8, m.par + 2), count: true, loop: true, par: m.par,
        tip: '這一關是' + who + '出的，最少用 ' + m.par + ' 塊指令走得到。換你試試看！' };
}
