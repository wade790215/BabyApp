// 小熊的家：首頁原本「餵小熊」那一格進來，裡面選要跟小熊玩什麼——餵牠吃東西、照顧牠
// （看醫生、看牙醫、剪頭髮、洗澡；清單在 core/caredata.js，那裡加一個情境這裡就多一格），
// 或是跟牠過一天（互動情境；清單在 core/routines.js，一樣是加一筆就多一格）。
// 是選單頁，跟「選主題」一樣：格子上只有圖，名稱要「顯示文字」開著才出現。
import * as ui from '../core/ui.js';
import * as assets from '../core/assets.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { createMascot, Pose } from '../core/mascot.js';
import { CareScenes } from '../core/caredata.js';
import { Routines } from '../core/routines.js';

/** 一格：圖＋名稱。tinted＝那張圖是白色剪影，要染成深色（介面圖示）。 */
function roomTile(name, parent, color, artPath, tinted, labelKey) {
    const { root } = ui.tile(name, parent, 340, 340, color);
    root.setRaycast(true);
    ui.addPulse(root);

    const icon = ui.image('Icon', root, artPath, { tint: tinted ? ui.Colors.Ink : 0xFFFFFF, preserveAspect: true, maxSize: 512 });
    const withMin = tinted ? [0.25, 0.36] : [0.18, 0.30], withMax = tinted ? [0.75, 0.88] : [0.82, 0.92];
    ui.anchor(icon, withMin, withMax);

    const { label, group } = ui.tileLabel(root, Strings.get(labelKey), 40);
    ui.localize(label, labelKey);
    ui.labelToggle(root, group, icon, withMin, withMax, tinted ? [0.2, 0.2] : [0.14, 0.14], tinted ? [0.8, 0.8] : [0.86, 0.86]);
    return root;
}

export function create(parent, app) {
    const screen = ui.screen('BearHomeScreen', parent);

    const grid = ui.child('Grid', screen);
    // 六格排兩排（上三下三），每排自己置中；左邊讓出一條給站在左下角的小熊，右上角是回家鈕
    ui.anchor(grid, [0.19, 0.05], [0.93, 0.9]);
    ui.centeredRows(grid, 2, 36, 70, 300);

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());
    const mascot = createMascot(screen, [0, 0], [150, 150], 220);

    const go = (tile, name, arg) => {
        tile.onTap(() => {
            VoiceService.playTap();
            mascot.react(Pose.Happy, 0.8);
            tile.pulse.play();
            app.show(name, arg);
        });
    };

    if (app.has('feed')) {
        go(roomTile('Room_feed', grid, ui.Colors.Lime, ui.icon('bowl'), true, 'feed'), 'feed');
    }
    if (app.has('care')) {
        for (const scene of CareScenes) {
            go(roomTile('Room_' + scene.id, grid, scene.color, assets.art('care', scene.tile), false, 'care_' + scene.id),
                'care', scene.id);
        }
    }
    if (app.has('routine')) {
        for (const r of Routines) {
            go(roomTile('Room_' + r.id, grid, r.color, assets.art('routines', r.tile), false, 'routine_' + r.id), 'routine', r.id);
        }
    }

    return screen;
}
