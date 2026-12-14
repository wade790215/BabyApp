// 資料夾（2026-12-08，首頁分層）：一格點進去是一頁選單，裡面才是幾個玩法。
// 四個：brain 動動腦（找一找、數數、配對、拼圖、分類、聽小熊說——六格，滿了）、bearhome 小熊的家（餵小熊＋照顧小熊的每個情境）、
// outing 出去玩（「一天的流程」的每個流程：上幼稚園、去公園、去博物館…）、
// more 客廳的門後面那一頁（2026-12-14 場景式首頁：動動腦、小熊的家、出去玩、工地——前三格自己又是資料夾）。
// 這支管三件事：每個資料夾裡有什麼（Folders）、那一頁選單怎麼蓋（createFolderScreen，四個畫面檔都只叫它）、
// 格子上面的小預覽（folderPreview：把裡面的東西縮小排上去，像平板桌面上的資料夾；門後面那一頁的動動腦、出去玩兩格在用）。
// 要在某個資料夾裡加一格：在 Folders 加一筆（或在 caredata.js／routines.js 加一筆，會自己長出來），
// 那個畫面的回家鈕改成回這個資料夾，main.js 的 SCREEN_NAMES 裡資料夾要排在它裡面的畫面後面。
// 一頁最多六格（上三下三）是量過的；第七格之前要先看版面。
import * as ui from './ui.js';
import * as assets from './assets.js';
import { Strings } from './strings.js';
import { VoiceService } from './audio.js';
import { createMascot, Pose } from './mascot.js';
import { CareScenes } from './caredata.js';
import { Routines } from './routines.js';

const C = ui.Colors;

// 一筆：screen 要開的畫面、arg 開的時候帶的參數、label 名稱的字串鍵、color 格子的顏色、
// art 圖的路徑、tinted＝那張圖是白色剪影，要染成深色（介面圖示）；
// preview＝這一格不放圖，放那個資料夾的小預覽（資料夾的 id）。
// 寫成函式是因為圖的路徑要等素材清單載好才問得到。
export const Folders = {
    brain: () => [
        { screen: 'find', label: 'find', color: C.Sky, art: ui.icon('magnifier'), tinted: true },
        { screen: 'count', label: 'count', color: C.Sun, art: ui.icon('count'), tinted: true },
        { screen: 'match', label: 'match', color: C.Mint, art: ui.icon('match'), tinted: true },
        { screen: 'puzzle', label: 'puzzle', color: C.CoverYellow, art: ui.icon('puzzle'), tinted: true },
        { screen: 'sort', label: 'sort', color: C.Lavender, art: assets.art('ui', 'tile_sort'), tinted: false },
        { screen: 'listen', label: 'listen', color: C.Rose, art: assets.art('ui', 'tile_listen'), tinted: false }
    ],
    bearhome: () => [
        { screen: 'feed', label: 'feed', color: C.Lime, art: ui.icon('bowl'), tinted: true },
        ...CareScenes.map(scene => ({
            screen: 'care', arg: scene.id, label: 'care_' + scene.id, color: scene.color,
            art: assets.art('care', scene.tile), tinted: false
        }))
    ],
    outing: () => Routines.map(r => ({
        screen: 'routine', arg: r.id, label: 'routine_' + r.id, color: r.color,
        art: assets.art('ui', r.tile) || assets.art('routines', r.tile), tinted: false
    })),
    // 客廳的門後面：原本首頁九格裡沒有變成家具的那四格，顏色和樣子都照原本首頁上的（小孩已經認得了）
    more: () => [
        { screen: 'brain', label: 'brain', color: C.Sun, preview: 'brain' },
        { screen: 'bearhome', label: 'bearhome', color: C.Lime, art: ui.icon('bearhome') || ui.icon('bowl'), tinted: true },
        { screen: 'outing', label: 'outing', color: C.Sky, preview: 'outing' },
        { screen: 'site', label: 'site', color: C.Amber, art: ui.icon('digger'), tinted: true }
    ]
};

/** 這個資料夾裡的每一格。有給 app 的話，畫面還沒做的那幾格不算。 */
export function folderItems(id, app) {
    const items = Folders[id] ? Folders[id]() : [];
    return app ? items.filter(item => app.has(item.screen)) : items;
}

/**
 * 這個畫面是從哪一頁選單進來的（它的家長按要回那裡）：有哪個資料夾裡有它就回那個資料夾，都沒有就是首頁。
 * 一層一層退——玩法 → 資料夾 → 門後面那一頁 → 客廳（2026-12-14 使用者要的：
 * 原本資料夾和工地直接跳回客廳，想換一個玩就得再從門走一次）。
 */
export function parentScreen(name, app) {
    for (const id of Object.keys(Folders)) {
        if (id !== name && app.has(id) && folderItems(id, app).some(item => item.screen === name)) return id;
    }
    return 'home';
}

/** 幾格排幾排：三格以內一排，再多就兩排（五格是上三下二）。 */
function rowsFor(count) {
    return count <= 3 ? 1 : 2;
}

/** 選單頁的一格：圖＋名稱（名稱要「顯示文字」開著才出現）。 */
function folderTile(parent, item) {
    const { root } = ui.tile('Tile_' + (item.arg || item.screen), parent, 340, 340, item.color);
    root.setRaycast(true);
    ui.addPulse(root);

    // 這一格自己是資料夾（item.preview）：上面放裡面那幾樣東西的縮小版，跟原本首頁上那一格長得一樣；不然就是一張圖
    let content, withMin, withMax, noMin, noMax;
    if (item.preview) {
        content = folderPreview(root, item.preview);
        withMin = [0.1, 0.3]; withMax = [0.9, 0.93];
        noMin = [0.08, 0.08]; noMax = [0.92, 0.92];
    } else {
        content = ui.image('Icon', root, item.art, { tint: item.tinted ? C.Ink : 0xFFFFFF, preserveAspect: true, maxSize: 512 });
        withMin = item.tinted ? [0.25, 0.36] : [0.18, 0.30]; withMax = item.tinted ? [0.75, 0.88] : [0.82, 0.92];
        noMin = item.tinted ? [0.2, 0.2] : [0.14, 0.14]; noMax = item.tinted ? [0.8, 0.8] : [0.86, 0.86];
    }
    ui.anchor(content, withMin, withMax);

    const { label, group } = ui.tileLabel(root, Strings.get(item.label), 40);
    ui.localize(label, item.label);
    ui.labelToggle(root, group, content, withMin, withMax, noMin, noMax);
    return root;
}

/**
 * 一個資料夾的選單頁：左下角小熊、右上角回家鈕（長按回首頁）、中間幾格。
 * 只有圖示；不是自由玩的畫面（不列在 ambient.js 的 ZONES）。
 * 除錯看 畫面.folder（id、items、layout() 每一格、小熊、回家鈕在螢幕上的框，problems 是空的才對）。
 */
export function createFolderScreen(parent, app, id, name) {
    const screen = ui.screen(name, parent);
    const items = folderItems(id, app);

    const grid = ui.child('Grid', screen);
    // 每排自己置中；左邊讓出一條給站在左下角的小熊，右上角是回家鈕
    ui.anchor(grid, [0.19, 0.05], [0.93, 0.9]);
    ui.centeredRows(grid, rowsFor(items.length), 36, 70, items.length <= 3 ? 340 : 300);

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.show(parentScreen(id, app)));
    const mascot = createMascot(screen, [0, 0], [150, 150], 220);
    screen.mascot = mascot;

    const tiles = items.map(item => {
        const tile = folderTile(grid, item);
        tile.onTap(() => {
            VoiceService.playTap();
            mascot.react(Pose.Happy, 0.8);
            tile.pulse.play();
            app.show(item.screen, item.arg);
        });
        return tile;
    });

    const frame = node => {
        const a = node.toWorld(-node.w / 2, -node.h / 2), b = node.toWorld(node.w / 2, node.h / 2);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    };
    screen.folder = {
        id,
        get items() { return items.map(item => item.arg || item.screen); },
        center(i) { return tiles[i].toWorld(0, 0); },
        layout() {
            const boxes = tiles.map(frame), bear = frame(mascot), house = frame(home);
            const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
            const problems = [];
            boxes.forEach((box, i) => {
                if (hit(box, bear)) problems.push(items[i].label + ' 撞到小熊');
                if (hit(box, house)) problems.push(items[i].label + ' 撞到回家鈕');
                if (box.x0 < 0 || box.y0 < 0 || box.x1 > app.pixi.screen.width || box.y1 > app.pixi.screen.height) {
                    problems.push(items[i].label + ' 超出螢幕');
                }
                for (let j = i + 1; j < boxes.length; j++) if (hit(box, boxes[j])) problems.push(items[i].label + ' 撞到 ' + items[j].label);
            });
            return { tiles: boxes, mascot: bear, home: house, problems };
        }
    };
    return screen;
}

/**
 * 資料夾那一格上面的小預覽（現在用在客廳的門後面那一頁 more；2026-12-14 以前是首頁九格上的那一格）：把資料夾裡的東西縮小排上去（一樣是每排置中，所以長得就像點進去之後那一頁的縮小版）。
 * 只有一樣東西的資料夾直接放那張圖。回傳那個容器（首頁拿去跟名稱的開關一起調位置）。
 */
export function folderPreview(parent, id) {
    const items = folderItems(id);
    const box = ui.child('Preview', parent);
    if (items.length === 1) {
        const only = items[0];
        const art = ui.image('Only', box, only.art, { tint: only.tinted ? C.Ink : 0xFFFFFF, preserveAspect: true, maxSize: 512 });
        ui.stretch(art);
        return box;
    }
    ui.centeredRows(box, rowsFor(items.length), 10, 10, 220);
    for (const item of items) {
        // 小格子的圓角照比例縮：整格是 72，這裡大概是它的四分之一大
        const mini = ui.rounded('Mini_' + (item.arg || item.screen), box, C.Frame, 1, 22);
        ui.size(mini, 100, 100);
        const fill = ui.rounded('Fill', mini, item.color, 1, 18);
        ui.inset(fill, 4);
        const art = ui.image('Icon', mini, item.art, { tint: item.tinted ? C.Ink : 0xFFFFFF, preserveAspect: true, maxSize: 256 });
        const pad = item.tinted ? 0.22 : 0.12;
        ui.anchor(art, [pad, pad], [1 - pad, 1 - pad]);
    }
    return box;
}
