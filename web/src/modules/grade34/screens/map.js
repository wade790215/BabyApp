// 一個遊戲的闖關地圖：一關一格，寫著第幾關、名字、拿過幾顆星。前一關過了下一關才開。
import * as ui from '../../../core/ui.js';
import { T, background, header, starText, toast } from '../theme.js';
import { VoiceService } from '../../../core/audio.js';
import { gameById } from '../games.js';
import { Save } from '../save.js';
import { Daily } from '../daily.js';
import { STORIES, revealed, revealPoints } from '../story.js';
import { Graphics } from '../../../../vendor/pixi.min.mjs';

export function create(parent, nav) {
    const screen = ui.screen('G34Map', parent);
    background(screen);
    const head = header(screen, () => nav.show('hub'));
    const field = ui.child('Field', screen);
    ui.anchor(field, [0.05, 0.16], [0.95, 0.78]);
    // 島上的秘密：這座島的小故事揭開到哪一段（story.js；故事是編的），右邊的霧揭一段散一團
    const secret = ui.rounded('Secret', screen, T.panel, 1, 24);
    ui.anchor(secret, [0.05, 0.795], [0.95, 0.87]);
    const secretText = ui.text('Text', secret, '', 28, T.ink, { bestFit: [12, 28], align: 'left' });
    ui.anchor(secretText, [0.015, 0.05], [0.86, 0.95]);
    const fogBox = ui.child('Fog', secret);
    ui.anchor(fogBox, [0.86, 0], [1, 1]);
    const fog = new Graphics();
    fogBox.addChild(fog);
    let fogLeft = 4;
    fogBox.layoutFn = n => {
        fog.clear();
        for (let i = 0; i < fogLeft; i++) fog.circle((i - 1.5) * n._w * 0.2, Math.sin(i * 2.1) * n._h * 0.12, n._h * 0.34).fill({ color: 0xffffff, alpha: 0.34 });
    };
    ui.centeredRows(field, 2, 26, 60, 250);
    const note = ui.text('Note', screen, '', 30, T.dim, { bestFit: [14, 30] });
    ui.anchor(note, [0.05, 0.08], [0.95, 0.15]);
    const tip = toast(screen, [0.1, 0.01], [0.9, 0.08]);

    let cells = [];
    let gameId = 'make';

    screen.open = id => {
        if (id) gameId = id;
        const game = gameById(gameId);
        for (const c of cells) c.remove();
        ui.centeredRows(field, game.levels.length > 12 ? 3 : 2, 22, 60, 250);
        cells = [];
        tip.hush();
        head.title.setText(game.title);
        head.info.setText('★ ' + Save.total(game.id, game.levels.length) + ' / ' + game.levels.length * 3);
        note.setText(game.note || '');
        const story = STORIES[game.id], done = Daily.cleared(game.id), n = revealed(game.levels.length, done);
        const nextAt = revealPoints(game.levels.length)[n];
        secret.setActive(!!story);
        if (story) secretText.setText('島上的秘密：' + (n > 0 ? story.lines[n - 1] : '霧還很濃。') + (nextAt ? '（過了第 ' + nextAt + ' 關，霧會再散開一點）' : ''));
        fogLeft = 4 - n;
        if (fogBox._h > 0) fogBox.layoutFn(fogBox);
        game.levels.forEach((level, i) => {
            const open = Save.unlocked(game.id, i);
            const got = Save.stars(game.id, i);
            const cell = ui.rounded('Level' + (i + 1), field, open ? (got > 0 ? game.color : T.panelLight) : T.panel, 1, 36);
            ui.size(cell, 200, 200);
            if (open) ui.addShadow(cell, 6);
            ui.addPulse(cell, 1.06, 0.22);
            const ink = open && got > 0 ? T.dark : T.ink;
            const number = ui.text('Number', cell, String(i + 1), 84, ink, { bestFit: [24, 84] });
            ui.anchor(number, [0.1, 0.46], [0.9, 0.96]);
            const name = ui.text('Name', cell, level.title, 26, ink, { bestFit: [12, 26] });
            ui.anchor(name, [0.06, 0.27], [0.94, 0.47]);
            const stars = ui.text('Stars', cell, open ? starText(got) : '未開放', 30, open ? (got > 0 ? T.dark : T.yellow) : T.dim, { bestFit: [12, 30] });
            ui.anchor(stars, [0.06, 0.06], [0.94, 0.27]);
            if (!open) cell.alpha = 0.55;
            cell.onTap(() => {
                cell.pulse.play();
                if (!Save.unlocked(game.id, i)) {
                    VoiceService.playBloop(0.7);
                    tip.say('先過第 ' + i + ' 關，這一關就會打開。', T.dim);
                    return;
                }
                VoiceService.playPage();
                nav.show(game.id, i);
            });
            cells.push(cell);
        });
    };
    screen.debug = { get cells() { return cells; }, get gameId() { return gameId; }, get secret() { return secretText._g.text; }, get fog() { return fogLeft; } };
    return screen;
}
