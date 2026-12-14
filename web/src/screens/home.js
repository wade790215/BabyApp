// 首頁：九個大格——卡片、摸一摸、動動腦、畫畫、小熊的家、換裝、工地、兒歌、出去玩。
// 其中三格是資料夾（2026-12-08 首頁分層）：動動腦、小熊的家、出去玩，點進去是一頁選單，裡面才是玩法（core/folders.js）。
// 格子自己挑排得最大的排法（寬螢幕上五下四、4:3 的平板三排三個），右下角站著小熊。角落一顆要長按的「設」給家長進設定。
// 對應 Unity 的 HomeScreen ＋ Builder 的 CreateHomeScreen。
import * as ui from '../core/ui.js';
import * as assets from '../core/assets.js';
import { Strings } from '../core/strings.js';
import { AppSettings } from '../core/settings.js';
import { VoiceService } from '../core/audio.js';
import { PaintPalette } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';
import { folderPreview } from '../core/folders.js';
import { Store } from '../core/store.js';
import { Backup } from '../core/backup.js';

const C = ui.Colors;

/** 首頁的功能格：一個大圖示加名稱（名稱預設藏起來，設定裡打開才顯示）。 */
function featureTile(name, parent, iconName, labelKey, color) {
    const { root } = ui.tile(name, parent, 400, 400, color);
    root.setRaycast(true);
    ui.addPulse(root);

    // 有 ui/tile_{name}.png（彩色小圖）就用它、不染色；沒有就用深色剪影
    const art = assets.art('ui', 'tile_' + labelKey);
    const icon = ui.image('Icon', root, art || ui.icon(iconName),
        { tint: art ? 0xFFFFFF : C.Ink, preserveAspect: true, maxSize: art ? 512 : 256 });
    const withMin = [0.25, 0.36], withMax = [0.75, 0.88];
    ui.anchor(icon, withMin, withMax);

    const { label, group } = ui.tileLabel(root, Strings.get(labelKey), 40);
    ui.localize(label, labelKey);
    ui.labelToggle(root, group, icon, withMin, withMax, art ? [0.1, 0.1] : [0.2, 0.2], art ? [0.9, 0.9] : [0.8, 0.8]);
    return root;
}

/** 首頁的資料夾格：上面是裡面那幾樣東西的縮小版（像平板桌面上的資料夾），小孩看得到原本那幾格搬進這裡了。 */
function folderTile(name, parent, folderId, color) {
    const { root } = ui.tile(name, parent, 400, 400, color);
    root.setRaycast(true);
    ui.addPulse(root);

    const preview = folderPreview(root, folderId);
    const withMin = [0.1, 0.3], withMax = [0.9, 0.93];
    ui.anchor(preview, withMin, withMax);

    const { label, group } = ui.tileLabel(root, Strings.get(folderId), 40);
    ui.localize(label, folderId);
    ui.labelToggle(root, group, preview, withMin, withMax, [0.08, 0.08], [0.92, 0.92]);
    return root;
}

/** 首頁的「畫畫」格：薰衣草紫，上面三顆顏料點。 */
function paintTile(parent) {
    const { root } = ui.tile('PaintButton', parent, 400, 400, C.Lavender);
    root.setRaycast(true);
    ui.addPulse(root);

    // 三顆點放在一個容器裡，文字藏起來時整個容器往中間移
    const dots = ui.child('Dots', root);
    const withMin = [0, 0.3], withMax = [1, 0.92];
    ui.anchor(dots, withMin, withMax);
    const colors = [PaintPalette[0], PaintPalette[5], PaintPalette[12]];
    colors.forEach((color, i) => {
        const x = 0.22 + 0.28 * i;
        const ring = ui.image('DotRing' + i, dots, assets.art('ui', 'circle'), { tint: C.Frame, preserveAspect: true, maxSize: 256 });
        ui.anchor(ring, [x - 0.12, 0.3], [x + 0.12, 0.7]);
        const dot = ui.image('Dot' + i, dots, assets.art('ui', 'circle'), { tint: color, preserveAspect: true, maxSize: 256 });
        ui.anchor(dot, [x - 0.1, 0.33], [x + 0.1, 0.67]);
    });

    const { label, group } = ui.tileLabel(root, Strings.get('paint'), 40);
    ui.localize(label, 'paint');
    ui.labelToggle(root, group, dots, withMin, withMax, [0, 0.1], [1, 0.9]);
    return root;
}

export function create(parent, app) {
    const screen = ui.screen('HomeScreen', parent);

    // 首頁不放標題：小孩不認字，空間留給格子。新的格子一律接在最後面，不要打亂前面幾格的位置
    // （新玩法先想能不能放進現有的資料夾，不要直接加在首頁）
    const grid = ui.child('TileGrid', screen);
    ui.anchor(grid, [0.06, 0.05], [0.94, 0.9]);
    ui.responsiveGrid(grid, 36, 520, true);

    const tiles = [
        [featureTile('CardsButton', grid, 'cards', 'cards', C.Peach), 'deckpick'],
        [featureTile('TouchButton', grid, 'paw', 'touch', C.Rose), 'touch'],
        // 找一找、數數、配對、拼圖原本各佔一格，2026-12-08 起跟分類一起收進「動動腦」
        [folderTile('BrainButton', grid, 'brain', C.Sun), 'brain'],
        [paintTile(grid), 'paint'],
        // 這一格原本直接進餵小熊；2026-12-06 起是「小熊的家」，餵小熊和照顧小熊的幾個情境都在裡面
        // （圖示沿用原本那一張，沒有換成小預覽：使用者和小孩已經認得了）
        [featureTile('BearHomeButton', grid, ui.icon('bearhome') ? 'bearhome' : 'bowl', 'bearhome', C.Lime), 'bearhome'],
        [featureTile('DressButton', grid, 'hat', 'dress', C.Aqua), 'dress'],
        [featureTile('SiteButton', grid, 'digger', 'site', C.Amber), 'site'],
        [featureTile('SongsButton', grid, 'note', 'songs', C.Orchid), 'song'],
        // 出去玩：「一天的流程」（上幼稚園，之後的滑步車）
        // 底色用天空藍：流程的圖是黃色的紙小熊，放在黃底上看不清楚
        [folderTile('OutingButton', grid, 'outing', C.Sky), 'outing']
    ];

    const { button: settingsButton } = ui.holdButton('SettingsButton', screen, 'gear', C.Mint, [1, 1], [-90, -90], 130);
    // 齒輪右上角的小黃點（2026-12-13）：這台上有照片或錄音還沒備份（跟設定頁那一條變黃是同一個判斷，Backup.status.needed）。
    // 備份的提醒原本只在設定頁裡，而設定頁要長按才進得去，大人平常看不到。只是一個點：沒有字、不動、不出聲、點它沒有另外的反應；
    // 備份交出去之後、或這台上根本沒有照片和錄音時不出現。每次回到首頁重看一次（照片、錄音、備份都是在別的畫面變的），
    // 檔案櫃有東西存進來或刪掉時也看一次
    const backupDot = ui.circle('BackupDot', settingsButton, C.Frame);
    ui.place(backupDot, [0.5, 0.5], [0.5, 0.5], [36, 36], [34, 34]);
    const backupDotFill = ui.circle('Fill', backupDot, C.Sun);
    ui.place(backupDotFill, [0.5, 0.5], [0.5, 0.5], [0, 0], [24, 24]);
    // 雲端同步好好的時候不亮（2026-12-14）：照片和錄音在雲端有一份了，不用再催大人交 zip（設定頁的備份條照舊）。
    // 這裡只看同步「安不安靜」，首頁上沒有任何跟同步有關的記號
    const synced = () => !!(app.sync && app.sync.quiet);
    const showBackupDot = () => backupDot.setActive(Store.available && Backup.status.needed && !synced());
    screen.onEnable(showBackupDot);
    Store.onChanged(showBackupDot);
    if (app.sync) app.sync.onChanged(showBackupDot);
    showBackupDot();
    screen.backupDot = { get shown() { return backupDot.active; }, refresh: showBackupDot };   // 除錯用
    // 小熊放右下角：最後一排右邊空著（寬螢幕是上五下四），4:3 的平板上三排三個、右邊整條空著，牠站那裡不擋任何一格
    const mascot = createMascot(screen, [1, 0], [-130, 120], 190);
    screen.mascot = mascot;

    for (const [tile, target] of tiles) {
        tile.onTap(() => {
            VoiceService.playTap();
            mascot.react(Pose.Happy, 0.8);
            // 那個畫面還沒做好：格子彈一下，不要讓小孩覺得按了沒反應
            if (!app.show(target)) tile.pulse.play();
        });
    }
    // 第一次進設定先看一次給大人的說明（看過就記在這台裝置，之後從設定頁右上的「？」再看）。
    // 在這裡決定、不在設定頁的 onEnable 裡切：畫面打開到一半再切畫面，剩下的 onEnable 會掛在已經關掉的畫面上
    settingsButton.onTriggered(() => app.show(app.has('help') && !AppSettings.helpSeen ? 'help' : 'settings'));

    return screen;
}
