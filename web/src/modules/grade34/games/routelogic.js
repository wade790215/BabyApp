// 機關迷宮（排路線）的地圖、執行、找最少指令。純函式，不 import 任何東西，Node 可以直接測（test/logic-test.mjs）。
//
// 地圖一列一個字串：'#' 牆、'.' 路、'G' 蜂蜜罐（終點）、'^' '>' 'v' '<' 小熊的起點和面對的方向；
//   'o' 洞（走進去會掉下去，要用「跳」跳過）、'K' 鑰匙（走到就撿起來）、'D' 鎖著的門（身上有鑰匙才過得去，一把開一扇）。
// 程式：{ cmds: [{ c: 'F'|'L'|'R'|'J', n: 1～4 }], loop: 1～4 }
//   F 前進、L 左轉、R 右轉、J 跳（往前飛過一格、落在第二格；中間那一格是牆或門就跳不過去）；
//   U 走到底（一直前進到前面過不去為止）、A 有牆左轉、B 有牆右轉（前面過不去才轉，過得去就什麼都不做）；
//   「過不去」＝牆、地圖外面、沒鑰匙的門。洞不算（走到底遇到洞一樣會掉下去）。
//   n 是這一塊做幾次；loop 是整段重複幾次。走到蜂蜜罐就停（後面的不用做）。

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // 0 上、1 右、2 下、3 左（y 往下）
const START = { '^': 0, '>': 1, 'v': 2, '<': 3 };
export const MAX_COUNT = 4;
export const MAX_LOOP = 4;

export function parse(rows) {
    const h = rows.length, w = rows[0].length;
    let start = null, goal = null;
    const wall = [], hole = [], keys = [], doors = [];
    for (let y = 0; y < h; y++) {
        wall.push([]);
        hole.push([]);
        for (let x = 0; x < w; x++) {
            const ch = rows[y][x];
            wall[y].push(ch === '#');
            hole[y].push(ch === 'o');
            if (ch === 'K') keys.push({ x, y });
            if (ch === 'D') doors.push({ x, y });
            if (ch in START) start = { x, y, d: START[ch] };
            if (ch === 'G') goal = { x, y };
        }
    }
    return { w, h, wall, hole, keys, doors, start, goal };
}

/**
 * 跑一次。回 { result: 'goal'|'bump'|'locked'|'fall'|'short', steps }；
 * steps 每一步 { kind: 'move'|'jump'|'turn'|'bump'|'fall'|'skip'（這一塊什麼都沒做）, x, y, d, block }（block＝正在做第幾塊指令，畫面拿來亮那一塊）；
 * 撿到鑰匙的那一步多 key: 'x,y'，開了門的那一步多 door: 'x,y'；撞到鎖著的門是 kind 'bump' 加 locked: true。
 */
export function run(grid, program) {
    let { x, y, d } = grid.start;
    const steps = [];
    const loop = program.loop || 1;
    const at = (px, py) => px + ',' + py;
    const keysLeft = new Set((grid.keys || []).map(k => at(k.x, k.y)));
    const doorsShut = new Set((grid.doors || []).map(k => at(k.x, k.y)));
    let held = 0;
    const solid = (px, py) => px < 0 || py < 0 || px >= grid.w || py >= grid.h || grid.wall[py][px];
    for (let round = 0; round < loop; round++) {
        for (let block = 0; block < program.cmds.length; block++) {
            const cmd = program.cmds[block];
            const blocked = () => {
                const fx = x + DIRS[d][0], fy = y + DIRS[d][1];
                return solid(fx, fy) || (doorsShut.has(at(fx, fy)) && held < 1);
            };
            if (cmd.c === 'A' || cmd.c === 'B') {
                if (blocked()) { d = (d + (cmd.c === 'A' ? 3 : 1)) % 4; steps.push({ kind: 'turn', x, y, d, block }); }
                else steps.push({ kind: 'skip', x, y, d, block });
                continue;
            }
            const until = cmd.c === 'U';
            if (until && blocked()) steps.push({ kind: 'skip', x, y, d, block });
            for (let k = 0; k < (until ? 60 : cmd.n || 1); k++) {
                if (until && blocked()) break;
                if (cmd.c === 'L') { d = (d + 3) % 4; steps.push({ kind: 'turn', x, y, d, block }); continue; }
                if (cmd.c === 'R') { d = (d + 1) % 4; steps.push({ kind: 'turn', x, y, d, block }); continue; }
                const jump = cmd.c === 'J';
                const mx = x + DIRS[d][0], my = y + DIRS[d][1];
                const nx = jump ? mx + DIRS[d][0] : mx, ny = jump ? my + DIRS[d][1] : my;
                // 跳：中間那一格是牆或關著的門就跳不過去
                if (solid(nx, ny) || (jump && (solid(mx, my) || doorsShut.has(at(mx, my))))) {
                    steps.push({ kind: 'bump', x, y, d, block });
                    return { result: 'bump', steps };
                }
                const step = { kind: jump ? 'jump' : 'move', x: nx, y: ny, d, block };
                if (doorsShut.has(at(nx, ny))) {
                    if (held < 1) {
                        steps.push({ kind: 'bump', x, y, d, block, locked: true });
                        return { result: 'locked', steps };
                    }
                    held--;
                    doorsShut.delete(at(nx, ny));
                    step.door = at(nx, ny);
                }
                x = nx; y = ny;
                if (grid.hole && grid.hole[y][x]) {
                    steps.push({ kind: 'fall', x, y, d, block });
                    return { result: 'fall', steps };
                }
                if (keysLeft.has(at(x, y))) { keysLeft.delete(at(x, y)); held++; step.key = at(x, y); }
                steps.push(step);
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
    for (const c of ['F', 'L', 'R'].concat(level.jump ? ['J'] : [], level.sense ? ['U', 'A', 'B'] : [])) {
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
    { title: '繞過石頭', rows: ['>.#.G', '..#..', '.....'], slots: 6, count: true, loop: true, par: 5 },
    // 16 以後：小熊會跳、會撿鑰匙開門
    { title: '跳過去', rows: ['>.o.G'], slots: 4, count: true, jump: true, par: 3, tip: '前面有洞！新指令「跳」會飛過一格，落在第二格。' },
    { title: '跳跳跳', rows: ['>o.o.o.oG'], slots: 3, count: true, loop: true, jump: true, par: 1, tip: '洞一個接一個。同一件事做好幾次，用什麼最省？' },
    { title: '拿鑰匙', rows: ['>.K#', '##.#', 'GD.#'], slots: 5, count: true, loop: true, jump: true, par: 2, tip: '門鎖著。小熊走到鑰匙上會自己撿起來，帶著鑰匙就能開門。' },
    { title: '洞洞樓梯', rows: ['>o.###', '##o###', '##.o.#', '####o#', '####G#'], slots: 6, count: true, loop: true, jump: true, par: 4 },
    { title: '跳還是走', rows: ['>.o..', '.###o', '.###.', '....G'], slots: 6, count: true, loop: true, jump: true, par: 4, tip: '兩條路都到得了，哪一條用的指令比較少？' },
    { title: '兩扇門', rows: ['>K.D.', '####K', 'G.D..'], slots: 6, count: true, loop: true, jump: true, par: 4, tip: '一把鑰匙只能開一扇門。' },
    { title: '門後有洞', rows: ['>K..', '###D', 'G.o.'], slots: 7, count: true, loop: true, jump: true, par: 5 },
    { title: '岔路', rows: ['..K..', '.#.#.', '>.o.D', '####G'], slots: 7, count: true, loop: true, jump: true, par: 5, tip: '鑰匙不在路上，要先繞去拿。' },
    { title: '大冒險', rows: ['>.oK.#', '####.#', '#Go..#', '#.####', '#D..##'], slots: 8, count: true, loop: true, jump: true, par: 6, tip: '不是每一扇門都要開。' },
    { title: '先往回走', rows: ['K.>.D.G'], slots: 8, count: true, loop: true, jump: true, par: 6, tip: '鑰匙在背後。轉兩次就是回頭。' },
    // 26 以後：小熊會自己看路——「走到底」和「有牆才轉」
    { title: '走到底', rows: ['>........G'], slots: 3, count: true, loop: true, jump: true, sense: true, par: 1, tip: '新指令「走到底」：一直走，走到前面過不去才停。不用數幾格。' },
    { title: '碰壁轉彎', rows: ['>.....', '#####.', '#####.', '#####G'], slots: 4, count: true, loop: true, jump: true, sense: true, par: 2, tip: '「有牆右轉」：前面有牆才轉，沒牆就什麼都不做。' },
    { title: '螺旋', rows: ['>....', '####.', 'G.#..', '.###.', '.....'], slots: 4, count: true, loop: true, jump: true, sense: true, par: 2, tip: '每一段路都不一樣長，可是做的事情一樣。' },
    { title: '門前停', rows: ['>...D.G', '###.###', '###K###'], slots: 6, count: true, loop: true, jump: true, sense: true, par: 3, tip: '沒鑰匙的門也算過不去，「走到底」會停在門前面。' },
    { title: '轉進去', rows: ['>....', '####.', '..G#.', '.###.', '.....'], slots: 6, count: true, loop: true, jump: true, sense: true, par: 3 },
    { title: '閃電路', rows: ['>..####', '##.####', '##...##', '####.##', '####..G'], slots: 7, count: true, loop: true, jump: true, sense: true, par: 4, tip: '有時候往右、有時候往左。' },
    { title: '跳格子', rows: ['>o.o.#', '####.#', 'Go.o.#'], slots: 7, count: true, loop: true, jump: true, sense: true, par: 4, tip: '「走到底」不會看洞，遇到洞一樣會掉下去。' },
    { title: '大迷宮', rows: ['>.#...', '..#.#.', '.##.#.', '....#G'], slots: 8, count: true, loop: true, jump: true, sense: true, par: 6 }
];

/** 星星：用的指令不比最少的多 3 顆、多一塊 2 顆、其他 1 顆。試幾次都不扣。 */
export function routeStars(blocks, par) {
    return blocks <= par ? 3 : blocks === par + 1 ? 2 : 1;
}
