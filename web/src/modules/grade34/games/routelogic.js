// 機關迷宮（排路線）的地圖、執行、找最少指令。純函式，不 import 任何東西，Node 可以直接測（test/logic-test.mjs）。
//
// 地圖一列一個字串：'#' 牆、'.' 路、'G' 蜂蜜罐（終點）、'^' '>' 'v' '<' 小熊的起點和面對的方向。
// 程式：{ cmds: [{ c: 'F'|'L'|'R', n: 1～4 }], loop: 1～4 }
//   F 前進、L 左轉、R 右轉；n 是這一塊做幾次；loop 是整段重複幾次。走到蜂蜜罐就停（後面的不用做）。

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // 0 上、1 右、2 下、3 左（y 往下）
const START = { '^': 0, '>': 1, 'v': 2, '<': 3 };
export const MAX_COUNT = 4;
export const MAX_LOOP = 4;

export function parse(rows) {
    const h = rows.length, w = rows[0].length;
    let start = null, goal = null;
    const wall = [];
    for (let y = 0; y < h; y++) {
        wall.push([]);
        for (let x = 0; x < w; x++) {
            const ch = rows[y][x];
            wall[y].push(ch === '#');
            if (ch in START) start = { x, y, d: START[ch] };
            if (ch === 'G') goal = { x, y };
        }
    }
    return { w, h, wall, start, goal };
}

/**
 * 跑一次。回 { result: 'goal'|'bump'|'short', steps }；
 * steps 每一步 { kind: 'move'|'turn'|'bump', x, y, d, block }（block＝正在做第幾塊指令，畫面拿來亮那一塊）。
 */
export function run(grid, program) {
    let { x, y, d } = grid.start;
    const steps = [];
    const loop = program.loop || 1;
    for (let round = 0; round < loop; round++) {
        for (let block = 0; block < program.cmds.length; block++) {
            const cmd = program.cmds[block];
            for (let k = 0; k < (cmd.n || 1); k++) {
                if (cmd.c === 'L') { d = (d + 3) % 4; steps.push({ kind: 'turn', x, y, d, block }); continue; }
                if (cmd.c === 'R') { d = (d + 1) % 4; steps.push({ kind: 'turn', x, y, d, block }); continue; }
                const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
                if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h || grid.wall[ny][nx]) {
                    steps.push({ kind: 'bump', x, y, d, block });
                    return { result: 'bump', steps };
                }
                x = nx; y = ny;
                steps.push({ kind: 'move', x, y, d, block });
                if (x === grid.goal.x && y === grid.goal.y) return { result: 'goal', steps };
            }
        }
    }
    return { result: 'short', steps };
}

/** 最少幾塊指令走得到（照這一關開放的功能）。找不到回 null。只給測試用：關卡的 par 是寫死的，測試會對。 */
export function minBlocks(level) {
    const grid = parse(level.rows);
    const counts = level.count ? [1, 2, 3, 4] : [1];
    const loops = level.loop ? [1, 2, 3, 4] : [1];
    const options = [];
    for (const c of ['F', 'L', 'R']) {
        // 轉彎做兩次以上沒有意義（左轉三次＝右轉一次），只試一次
        for (const n of (c === 'F' ? counts : [1])) options.push({ c, n });
    }
    for (let size = 1; size <= level.slots; size++) {
        const cmds = [];
        const search = depth => {
            if (depth === size) {
                for (const loop of loops) {
                    if (run(grid, { cmds, loop }).result === 'goal') return true;
                }
                return false;
            }
            for (const o of options) {
                cmds[depth] = o;
                if (search(depth + 1)) return true;
            }
            return false;
        };
        if (search(0)) return size;
    }
    return null;
}

/**
 * 關卡。slots 最多放幾塊；count＝可以點一塊指令讓它做 2～4 次；loop＝可以整段重複；par＝最少幾塊（測試會驗）。
 * 新東西一次只加一樣：先順序（1～2）、再「一塊做幾次」（3～5）、再「整段重複」（6 以後）。
 */
export const ROUTE_LEVELS = [
    { title: '直直走', rows: ['>..G'], slots: 4, par: 3, tip: '點「前進」三次，再按出發。' },
    { title: '轉個彎', rows: ['>..#', '##.#', '##G#'], slots: 6, par: 5, tip: '走到轉角要先轉彎，再前進。' },
    { title: '走很遠', rows: ['>......G'], slots: 3, count: true, par: 2, tip: '只有三格放指令！點一下放好的指令，它會變成做 2 次、3 次、4 次。' },
    { title: '大轉彎', rows: ['>....', '####.', '####.', '####G'], slots: 4, count: true, par: 3 },
    { title: '之字路', rows: ['>..##', '##.##', '##..G'], slots: 6, count: true, par: 5 },
    { title: '繞一圈', rows: ['G..', '.#.', '>..'], slots: 3, count: true, loop: true, par: 2, tip: '按「整段重複」，同一段指令會從頭再做一次。' },
    { title: '下樓梯', rows: ['>.###', '#..##', '##..#', '###.G'], slots: 4, count: true, loop: true, par: 4 },
    { title: '迴轉', rows: ['>...#', '###.#', 'G...#'], slots: 5, count: true, loop: true, par: 4 },
    { title: '大樓梯', rows: ['>..####', '##.####', '##...##', '####.##', '####..G'], slots: 4, count: true, loop: true, par: 4 },
    { title: '長長的路', rows: ['>...###', '###.###', '###...G'], slots: 5, count: true, loop: true, par: 4 },
    { title: '十字路口', rows: ['##.##', '##.##', '>...G', '##.##'], slots: 3, count: true, loop: true, par: 1, tip: '岔路很多，但是蜂蜜罐就在正前方。' },
    { title: '大迴圈', rows: ['>.....', '.####.', '.####.', '.####.', 'G.....'], slots: 3, count: true, loop: true, par: 2 },
    { title: '過橋', rows: ['>.###', '#.###', '#....', '####.', '####G'], slots: 6, count: true, loop: true, par: 5 },
    { title: '閃電', rows: ['>..###', '##.###', '##....', '#####.', '#####G'], slots: 6, count: true, loop: true, par: 5 },
    { title: '繞過石頭', rows: ['>.#.G', '..#..', '.....'], slots: 6, count: true, loop: true, par: 5 }
];

/** 星星：用的指令不比最少的多 3 顆、多一塊 2 顆、其他 1 顆。試幾次都不扣。 */
export function routeStars(blocks, par) {
    return blocks <= par ? 3 : blocks === par + 1 ? 2 : 1;
}
