// 首頁：十一個大格——卡片、摸一摸、找一找、數數、配對、拼圖、畫畫、小熊的家、換裝、工地、兒歌，自動排 4×3。
// 第三排剩下的那個位置站著小熊。角落一顆要長按的「設」給家長進設定。
// 對應 Unity 的 HomeScreen ＋ Builder 的 CreateHomeScreen。
import * as ui from '../core/ui.js';
import * as assets from '../core/assets.js';
import { Strings } from '../core/strings.js';
import { AppSettings } from '../core/settings.js';
import { VoiceService } from '../core/audio.js';
import { PaintPalette } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';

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

    // 首頁不放標題：小孩不認字，空間留給格子。新玩法一律接在最後面，不要打亂前面幾格的位置
    const grid = ui.child('TileGrid', screen);
    ui.anchor(grid, [0.06, 0.05], [0.94, 0.9]);
    ui.responsiveGrid(grid);

    const tiles = [
        [featureTile('CardsButton', grid, 'cards', 'cards', C.Peach), 'deckpick'],
        [featureTile('TouchButton', grid, 'paw', 'touch', C.Rose), 'touch'],
        [featureTile('FindButton', grid, 'magnifier', 'find', C.Sky), 'find'],
        [featureTile('CountButton', grid, 'count', 'count', C.Sun), 'count'],
        [featureTile('MatchButton', grid, 'match', 'match', C.Mint), 'match'],
        [featureTile('PuzzleButton', grid, 'puzzle', 'puzzle', C.CoverYellow), 'puzzle'],
        [paintTile(grid), 'paint'],
        // 這一格原本直接進餵小熊；2026-12-06 起是「小熊的家」，餵小熊和照顧小熊的幾個情境都在裡面
        [featureTile('BearHomeButton', grid, ui.icon('bearhome') ? 'bearhome' : 'bowl', 'bearhome', C.Lime), 'bearhome'],
        [featureTile('DressButton', grid, 'hat', 'dress', C.Aqua), 'dress'],
        [featureTile('SiteButton', grid, 'digger', 'site', C.Amber), 'site'],
        [featureTile('SongsButton', grid, 'note', 'songs', C.Orchid), 'song']
    ];

    const { button: settingsButton } = ui.holdButton('SettingsButton', screen, 'gear', C.Mint, [1, 1], [-90, -90], 130);
    // 小熊放右下角：4×3 之後 iPad 上格子會長到左上角，第三排右邊還空著，牠站那裡不擋任何一格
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
