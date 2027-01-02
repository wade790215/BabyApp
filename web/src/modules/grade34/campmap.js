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
        'TTT..TTTTTTTT........######T',      // c16-18 的樹 2026-12-27 拿掉了（小屋的後牆在 z=2，樹冠會穿進去）；c7-8 原本是兩格草，花圃 A（c5-9 r2-3）蓋下去會把它們圍成走不到的洞，補成樹
        'TT..B................######T',      // (19,2) 的石頭 R 2026-12-27 拿掉了（小屋佔 c16-21 r2-7）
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
    // 不能擺東西、但可以走的格子：[左上 c, 左上 r, 寬, 高]。r1 c16-21＝小屋後牆和屋簷擋住的那一排（佈置時會點錯）。2026-12-27
    noPlace: [[16, 1, 6, 1]],
    // 固定的東西：cells＝[左上 c, 左上 r, 寬, 高] 佔的格；stand＝走到哪一格互動；face＝站好之後面向哪。
    // optional＝有那件事才出現（沒出現的時候那一格不擋路，但一樣不能擺東西）。
    // hut＝營地小屋、bed＝花圃（2026-12-27，規格 docs/specs/2026-12-27-營地小屋與種花.md 2.1）：都是擋著的格子。3D 的小屋是 camp3d/hut3d.js、花圃是 flowers3d.js
    //   （world3d 的 FIXED_IDS 已經包含 hut、bedA～C）；props3d.createPlaces、camp2d 的 addFixed 只認自己點名的那幾個 id，遇到它們安靜地跳過（2D 是 S10）。
    //   小屋的室內是 c16-21 r2-7、門格 (18,7)、門外站的格 (18,8)（主路 r8 上），跟 hutplan.js 的 HUT 一樣。花圃一格一朵、編號 A0～C9（規格 2.1，S6 的 garden.js 才用到）。
    //   花圃的位置：A 在 c5-9 r2-3（左上，離帳篷夠遠、不會被帳篷擋住）、C 在 c4-8 r5-6（A 下面隔一列，盆栽上面）、B 在 c16-20 r10-11（小屋門口南邊）；家 (11,8) 南邊 r10-12 c1-15 一塊都不放（小孩最常擺東西的空地，S1 修正）。
    places: {
        tent:    { cells: [11, 5, 3, 2], stand: [12, 7], face: 'up', label: '換造型' },
        sign:    { cells: [14, 6, 1, 1], stand: [14, 7], face: 'up', label: '今天的事' },     // 2026-12-27 左移一格（原本 [15,6]、站 [15,7]），離小屋的左屋簷遠一點
        fire:    { cells: [13, 8, 1, 1], stand: [12, 8], face: 'right', label: '大人聊聊' },
        plant:   { cells: [4, 7, 1, 1], stand: [4, 8], face: 'up', label: '小盆栽' },
        bottle:  { cells: [19, 14, 1, 1], stand: [19, 13], face: 'down', label: '瓶中信', optional: true },
        visitor: { cells: [22, 9, 1, 1], stand: [21, 9], face: 'right', label: '訪客', optional: true },
        ruins:   { cells: [23, 2, 3, 2], stand: [24, 4], face: 'up', label: '自己出一關' },      // 2026-12-27 右移一格（原本 [22,2]、站 [23,4]），不貼著小屋的東牆
        hut:     { cells: [16, 2, 6, 6], stand: [18, 8], face: 'up', label: '小屋', hut: true },
        // 花圃的站位在側邊、跟前排同一列，面向花圃（2026-12-28 修正 5；原本站在正前方 (7,4)、(18,12)、(6,7)，會擋住前排中間那一朵）。
        // 站到之後鏡頭對準那一塊的中心（campscreen3d.js 的 bedFocusStep），所以最遠那一欄在 1024×768 也在畫面裡。
        // A、C 站在右邊、B 站在左邊：另一邊的格子出口比較少（A 的左邊 (4,3) 上下都是灌木、只剩一個出口；C 的左邊 (3,5) 下面是灌木；B 的右邊 (21,11) 右鄰是灌木），
        // 選的這三格各有三個出口，要三件擺設才圍得死（圍死了照舊由 planEvictions 搬開一件）
        bedA:    { cells: [5, 2, 5, 2], stand: [10, 3], face: 'left', label: '花圃', bed: true },
        bedB:    { cells: [16, 10, 5, 2], stand: [15, 11], face: 'right', label: '花圃', bed: true },
        bedC:    { cells: [4, 5, 5, 2], stand: [9, 6], face: 'left', label: '花圃', bed: true }
    }
};
