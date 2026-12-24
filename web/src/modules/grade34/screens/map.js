// 一個遊戲的闖關地圖：一關一格，寫著第幾關、名字、拿過幾顆星。前一關過了下一關才開。
import * as ui from '../../../core/ui.js';
import { T, background, header, starText, toast } from '../theme.js';
import { VoiceService } from '../../../core/audio.js';
import { gameById } from '../games.js';
import { Save } from '../save.js';

export function create(parent, nav) {
    const screen = ui.screen('G34Map', parent);
    background(screen);
    const head = header(screen, () => nav.show('hub'));
    const field = ui.child('Field', screen);
    ui.anchor(field, [0.05, 0.16], [0.95, 0.84]);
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
    screen.debug = { get cells() { return cells; }, get gameId() { return gameId; } };
    return screen;
}
