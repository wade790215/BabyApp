// 三、四年級的首頁：小熊探險隊，每個遊戲一張卡（幾個遊戲就平分成幾張）。
import * as ui from '../../../core/ui.js';
import * as assets from '../../../core/assets.js';
import { T, background, backdrop, button, starText } from '../theme.js';
import { VoiceService } from '../../../core/audio.js';
import { GAMES } from '../games.js';
import { Save } from '../save.js';
import { paintedNode } from '../avatar/painted.js';
import { myLook } from '../avatar/mylook.js';

const GREETINGS = ['今天想去哪一座島？', '每一關第一次過，都會帶一樣東西回營地。', '點一下隊員，可以幫她換造型。', '卡住了就按提示，沒關係的！', '拿到三顆星的關卡，可以再挑戰別的解法。', '探險隊，出發！'];

export function create(parent, nav) {
    const screen = ui.screen('G34Hub', parent);
    background(screen, 0xBFD9E6);
    backdrop(screen, 'camp.jpg');      // 水彩的營地：火山、森林、遺跡三條路
    const bar = ui.rounded('TopBar', screen, T.bg, 0.9, 40);      // 標題後面墊一塊深色的，字才看得到
    ui.anchor(bar, [0.03, 0.735], [0.97, 0.985]);

    // 回營地（首頁是營地，這一頁是「出發」挑島）
    const toCamp = button('Camp', screen, '‹ 營地', T.panelLight, { fontSize: 36, textColor: T.ink });
    ui.anchor(toCamp, [0.045, 0.85], [0.17, 0.955]);
    toCamp.onPress(() => nav.show('camp'));
    const title = ui.text('Title', screen, '小熊探險隊', 92, T.ink, { bestFit: [30, 92], align: 'left' });
    ui.anchor(title, [0.19, 0.8], [0.62, 0.97]);
    const sub = ui.text('Sub', screen, '三、四年級', 38, T.dim, { bestFit: [16, 38], align: 'left' });
    ui.anchor(sub, [0.19, 0.73], [0.62, 0.81]);
    const total = ui.text('Total', screen, '', 54, T.yellow, { bestFit: [20, 54], align: 'right' });
    ui.anchor(total, [0.62, 0.82], [0.95, 0.96]);

    const cards = [];
    GAMES.forEach((game, i) => {
        // 五個以上排兩排（上排多一張），卡片變矮、不放說明那一行
        const rows = GAMES.length > 4 ? 2 : 1, perRow = Math.ceil(GAMES.length / rows);
        const row = Math.floor(i / perRow), inRow = row === rows - 1 ? GAMES.length - perRow * row : perRow, col = i - row * perRow;
        const pitch = 0.9 / perRow, x0 = 0.05 + (perRow - inRow) * pitch / 2 + col * pitch + pitch * 0.045;
        const y1 = 0.71 - row * 0.235, y0 = rows === 1 ? 0.24 : y1 - 0.215;
        const card = ui.rounded('Card_' + game.id, screen, T.panel, 1, 44);
        ui.anchor(card, [x0, y0], [x0 + pitch * 0.91, y1]);
        ui.addShadow(card, 8);
        ui.addPulse(card, 1.04, 0.25);
        const band = ui.rounded('Band', card, game.color, 1, 44);
        ui.anchor(band, [0, rows === 1 ? 0.56 : 0.3], [1, 1]);
        const subject = ui.text('Subject', band, game.subject, 34, T.dark, { bestFit: [14, 34] });
        ui.anchor(subject, [0.06, 0.62], [0.94, 0.92]);
        const name = ui.text('Name', band, game.title, 68, T.dark, { bestFit: [24, 68] });
        ui.anchor(name, [0.06, 0.1], [0.94, 0.66]);
        const blurb = ui.text('Blurb', card, game.blurb, 30, T.ink, { bestFit: [14, 30], wrap: true });
        ui.anchor(blurb, [0.08, 0.22], [0.92, 0.54]);
        blurb.setActive(rows === 1);
        const stars = ui.text('Stars', card, '', 36, T.yellow, { bestFit: [14, 36] });
        ui.anchor(stars, [0.08, 0.04], [0.92, rows === 1 ? 0.2 : 0.28]);
        card.onTap(() => {
            card.pulse.play();
            VoiceService.playPage();
            nav.show('map', game.id);
        });
        cards.push({ game, stars });
    });

    // 小熊在左下角當夥伴（先用現成的圖，等 core 整理好再換成會動的）
    const bear = ui.image('Bear', screen, assets.art('mascot', 'mascot_happy'), { preserveAspect: true, maxSize: 512 });
    ui.anchor(bear, [0.15, 0.01], [0.225, 0.13]);
    // 她的探險隊員站在左下角，點了去更衣室
    const hero = paintedNode(ui, 'Hero', screen, myLook());
    ui.anchor(hero, [0.0, 0.005], [0.16, 0.3]);
    hero.setRaycast(true);
    hero.onTap(() => { VoiceService.playPage(); nav.show('dressup'); });
    const bubble = ui.rounded('Bubble', screen, T.panelLight, 1, 30);
    ui.anchor(bubble, [0.235, 0.05], [0.555, 0.17]);
    const say = ui.text('Say', bubble, '', 34, T.ink, { bestFit: [14, 34], wrap: true });
    ui.inset(say, 14);
    // 大人輸入學校這週教的字，變成練習題
    const week = button('Week', screen, '這週的生字 ›', T.yellow, { fontSize: 36 });
    ui.anchor(week, [0.71, 0.05], [0.95, 0.17]);
    week.onPress(() => nav.show('words'));
    // 給大人的：進度同步到別台、匯出匯入
    const syncButton = button('Sync', screen, '同步', T.panelLight, { fontSize: 34, textColor: T.ink });
    ui.anchor(syncButton, [0.57, 0.05], [0.695, 0.17]);
    syncButton.onPress(() => nav.show('sync'));

    let greeting = 0;
    bear.onTap(() => {
        greeting = (greeting + 1) % GREETINGS.length;
        say.setText(GREETINGS[greeting]);
        VoiceService.playBloop(1.2);
    });

    screen.open = () => {
        hero.avatar.setLook(myLook());
        hero.avatar.play('wave');
        let sum = 0, max = 0;
        for (const { game, stars } of cards) {
            const got = Save.total(game.id, game.levels.length);
            sum += got;
            max += game.levels.length * 3;
            stars.setText('★ ' + got + ' / ' + game.levels.length * 3);
        }
        total.setText('★ ' + sum + ' / ' + max);
        say.setText(sum === 0 ? '嗨！挑一座島開始探險，點隊員可以換造型。' : GREETINGS[greeting]);
    };
    screen.debug = { cards, starText, get hero() { return hero.avatar; } };
    return screen;
}
