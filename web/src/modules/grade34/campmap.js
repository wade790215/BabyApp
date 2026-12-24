// 格子營地的地圖（純資料，不 import 任何東西）。規格 docs/specs/2026-12-24-格子營地.md 第 2.1 節。
// 一格在畫面上 100 寬 × 80 高（比寬扁＝斜著往下看的感覺），人和東西照常直立著畫。
// 改地圖可以（撞到的擺設會自己挪到最近的空格），但 **yard 的範圍是存檔意思的一部分，定了就不要改**：
// 擺設存的 (u, v) 是「在 yard 這塊框裡的比例」，改了格數所有擺設都會跑掉。

export const TILE = { w: 100, h: 80 };

// 圖例：地面＋（有的話）上面站著的東西。walk: false＝不能走；place: false＝不能擺東西。
export const LEGEND = {
    '.': { ground: 'grass' },
    ',': { ground: 'grass', flowers: 1 },
    '=': { ground: 'dirt' },
    ':': { ground: 'sand' },
    '#': { ground: 'stone' },
    '~': { ground: 'water', walk: false, place: false },
    'T': { ground: 'grass', prop: 'tree', walk: false, place: false },
    'B': { ground: 'grass', prop: 'bush', walk: false, place: false },
    'R': { ground: 'grass', prop: 'rock', walk: false, place: false }
};

export const CAMP_MAP = {
    rows: [
        'TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
        'TTT..TT..TTTT...TTT..######T',
        'TT..B..............R.######T',
        'T....................######T',
        'T...B..................=...T',
        'T......................=...T',
        'T..B...................=..BT',
        'T........=========.....=...T',
        'T...,,...===================',      // 最右邊開口＝訪客從這裡來
        'T...,,...=========.........T',
        'T.B..........=.............T',
        'T............=........B....T',
        'R............=.............R',
        '::...........=..........::::',
        '::::::::::::::::::::::::::::',
        ':::::~~:::::::::::::::::~~::',
        '~~~:::~~~~~~~~~~~~~~~~::~~~~',
        '~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~~~~~~~~~'
    ],
    yard: { c: 1, r: 1, cols: 26, rows: 15 },
    home: [11, 8],
    // 固定的東西：cells＝[左上 c, 左上 r, 寬, 高] 佔的格；stand＝走到哪一格互動；face＝站好之後面向哪。
    // optional＝有那件事才出現（沒出現的時候那一格不擋路，但一樣不能擺東西）。
    places: {
        tent:    { cells: [11, 5, 3, 2], stand: [12, 7], face: 'up', label: '換造型' },
        sign:    { cells: [15, 6, 1, 1], stand: [15, 7], face: 'up', label: '今天的事' },
        fire:    { cells: [13, 8, 1, 1], stand: [12, 8], face: 'right', label: '大人聊聊' },
        plant:   { cells: [4, 7, 1, 1], stand: [4, 8], face: 'up', label: '小盆栽' },
        bottle:  { cells: [19, 14, 1, 1], stand: [19, 13], face: 'down', label: '瓶中信', optional: true },
        visitor: { cells: [22, 9, 1, 1], stand: [21, 9], face: 'right', label: '訪客', optional: true },
        ruins:   { cells: [22, 2, 3, 2], stand: [23, 4], face: 'up', label: '自己出一關' }
    }
};
