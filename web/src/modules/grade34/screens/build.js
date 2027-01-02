// 自己出一關機關迷宮（給大人或朋友玩）：在格子上放牆、起點、蜂蜜罐，按「檢查」——程式真的去找最少幾塊指令走得到（routelogic.js 的 minBlocks），
// 走得到才能「存起來給別人玩」：先選這一關是誰出的，存進題目本（../mazes.js，最多 12 題，寫著作者和別人最少用了幾塊）。
// 正在畫的這一張另外記（babyapp.g34.custom）。都只存在這台裝置、不同步；玩的人過關不記星星。
// 創作本身就是練習：要出一關走得到、又不會太簡單的，得自己先在腦子裡走一遍。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { prefs } from '../../../core/settings.js';
import { T, background, button, header, sheet, toast } from '../theme.js';
import { AUTHORS, MAZES_KEY, MAZES_MAX, addMaze, authorOf, mazeLevel, parseMazes, removeMaze } from '../mazes.js';
import { minBlocks } from '../games/routelogic.js';

const KEY = 'babyapp.g34.custom';
const COLS = 6, ROWS = 4;
const CHECK_SLOTS = 6;      // 最多找到幾塊（再多會算很久，也太難了）
const TOOLS = [['#', '牆'], ['.', '路'], ['S', '起點'], ['G', '蜂蜜罐']];
const ARROWS = ['>', 'v', '<', '^'], ARROW_FACE = { '>': '▶', 'v': '▼', '<': '◀', '^': '▲' };
const blank = () => ['>.....', '......', '......', '.....G'];

export function clean(rows) {
    if (!Array.isArray(rows) || rows.length !== ROWS) return blank();
    const out = rows.map(r => String(r).slice(0, COLS).replace(/[^#.G><v^]/g, '.'));
    return out.every(r => r.length === COLS) ? out : blank();
}
/** 檢查一張圖：回 { ok, par, why }。 */
export function check(rows) {
    const text = rows.join('');
    const starts = text.replace(/[^><v^]/g, '').length, goals = text.replace(/[^G]/g, '').length;
    if (starts !== 1) return { ok: false, why: '要有一個起點（剛好一個）。' };
    if (goals !== 1) return { ok: false, why: '要有一個蜂蜜罐（剛好一個）。' };
    const par = minBlocks({ rows, slots: CHECK_SLOTS, count: true, loop: true });
    if (!par) return { ok: false, why: '用 ' + CHECK_SLOTS + ' 塊指令走不到蜂蜜罐。少放幾面牆，或把路弄短一點。' };
    return { ok: true, par, why: par <= 1 ? '走得到，可是一塊指令就到了，有點太簡單。要不要加幾面牆？' : '走得到！最少要 ' + par + ' 塊指令。' };
}

export function create(parent, nav) {
    const screen = ui.screen('G34Build', parent);
    background(screen);
    const head = header(screen, () => nav.show('camp'));
    head.title.setText('自己出一關機關迷宮');
    ui.anchor(head.title, [0.16, 0.88], [0.6, 0.985]);
    const board = ui.child('Board', screen);
    ui.anchor(board, [0.05, 0.2], [0.68, 0.85]);
    const side = ui.child('Side', screen);
    ui.anchor(side, [0.71, 0.2], [0.96, 0.85]);
    const tip = toast(screen, [0.05, 0.03], [0.95, 0.17]);

    const state = { rows: blank(), tool: '#', result: null, mazes: [] };
    let cells = [], toolNodes = [];
    try { const saved = JSON.parse(prefs.getString(KEY, 'null')); if (saved && saved.rows) state.rows = clean(saved.rows); } catch (e) { /* 壞掉的就用空白的 */ }

    const setCell = (x, y, ch) => { state.rows[y] = state.rows[y].slice(0, x) + ch + state.rows[y].slice(x + 1); };
    function paint(x, y) {
        const was = state.rows[y][x];
        if (state.tool === 'S') {
            // 起點只有一個：點在原本的起點上＝換方向，點別格＝搬過去
            if (ARROWS.indexOf(was) >= 0) setCell(x, y, ARROWS[(ARROWS.indexOf(was) + 1) % 4]);
            else { state.rows = state.rows.map(r => r.replace(/[><v^]/g, '.')); setCell(x, y, '>'); }
        } else if (state.tool === 'G') {
            state.rows = state.rows.map(r => r.replace(/G/g, '.'));
            setCell(x, y, 'G');
        } else setCell(x, y, was === state.tool ? (state.tool === '#' ? '.' : '#') : state.tool);
        state.result = null;
        VoiceService.playTap();
        prefs.set(KEY, JSON.stringify({ rows: state.rows }));
        render();
    }
    function render() {
        for (const c of cells) c.remove();
        cells = [];
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                const ch = state.rows[y][x];
                const cell = ui.rounded('Cell' + x + '_' + y, board, ch === '#' ? T.dark : T.panelLight, 1, 18);
                ui.anchor(cell, [x / COLS, 1 - (y + 1) / ROWS], [(x + 1) / COLS, 1 - y / ROWS], [5, 5], [-5, -5]);
                if (ch === 'G') { const t = ui.text('T', cell, '🍯', 70, T.ink, { bestFit: [20, 70] }); ui.inset(t, 8); }
                else if (ARROWS.indexOf(ch) >= 0) { const t = ui.text('T', cell, ARROW_FACE[ch], 64, T.honey, { bestFit: [20, 64] }); ui.inset(t, 8); }
                cell.onTap(() => paint(x, y));
                cell.ch = ch;
                cells.push(cell);
            }
        }
        for (const t of toolNodes) t.remove();
        toolNodes = TOOLS.map(([id, caption], i) => {
            const on = state.tool === id;
            const b = button('Tool_' + id, side, caption, on ? T.yellow : T.panelLight, { textColor: on ? T.dark : T.ink, fontSize: 36 });
            ui.anchor(b, [0, 0.86 - i * 0.15], [1, 0.99 - i * 0.15]);
            b.onPress(() => { state.tool = id; render(); });
            return b;
        });
        play.setDisabled(!(state.result && state.result.ok));
    }
    const test = button('Check', side, '檢查', T.mint, { fontSize: 40 });
    ui.anchor(test, [0, 0.2], [1, 0.35]);
    const play = button('Play', side, '存起來給別人玩', T.yellow, { fontSize: 36 });
    ui.anchor(play, [0, 0.02], [1, 0.17]);
    function runCheck() {
        state.result = check(state.rows);
        tip.say(state.result.why, state.result.ok ? T.mint : T.yellow, 8);
        render();
        return state.result;
    }
    test.onPress(runCheck);
    play.onPress(() => {
        if (!state.result || !state.result.ok) return;
        whoSheet.show();
    });

    // ----- 這一關是誰出的 -----
    const whoSheet = sheet(screen, 'WhoSheet', [0.14, 0.2], [0.86, 0.82]);
    const whoTitle = ui.text('Title', whoSheet.panel, '這一關是誰出的？', 46, T.ink, { bestFit: [18, 46] });
    ui.anchor(whoTitle, [0.1, 0.8], [0.9, 0.96]);
    AUTHORS.forEach((a, i) => {
        const row = i < 4 ? 0 : 1, n = row ? AUTHORS.length - 4 : 4, x = 0.5 + (i - row * 4 - (n - 1) / 2) * 0.23;
        const b = button('Who_' + a.id, whoSheet.panel, a.icon + ' ' + a.name, T.panelLight, { textColor: T.ink, fontSize: 36 });
        ui.anchor(b, [x - 0.105, 0.45 - row * 0.35], [x + 0.105, 0.74 - row * 0.35]);
        b.onPress(() => keep(a.id));
    });
    function keep(by) {
        if (!state.result || !state.result.ok) return;
        const r = addMaze(state.mazes, state.rows, state.result.par, by);
        whoSheet.hide();
        if (r.why === 'full') tip.say('題目本滿了（最多 ' + MAZES_MAX + ' 題）。先拿掉一題再存。', T.yellow, 6);
        setMazes(r.list);
        openBook();
    }

    // ----- 題目本 -----
    const bookSheet = sheet(screen, 'MazeBook', [0.04, 0.05], [0.96, 0.96]);
    const bookTitle = ui.text('Title', bookSheet.panel, '', 44, T.ink, { bestFit: [18, 44], align: 'left' });
    ui.anchor(bookTitle, [0.03, 0.87], [0.9, 0.98]);
    const shelf = ui.child('Shelf', bookSheet.panel);
    ui.anchor(shelf, [0.02, 0.03], [0.98, 0.86]);
    let cards = [], dropping = 0;      // dropping＝哪一題的 ✕ 按過一次了（再按一次才真的拿掉）
    function setMazes(list) {
        state.mazes = list;
        prefs.set(MAZES_KEY, JSON.stringify(list));
        bookButton.setCaption('題目本 ' + list.length);
    }
    function renderBook() {
        for (const c of cards) c.remove();
        bookTitle.setText(state.mazes.length ? '題目本：選一題來挑戰' : '題目本還是空的。出一關、檢查好，就可以存進來。');
        cards = state.mazes.map((m, i) => {
            const who = authorOf(m.by), x = (i % 4) / 4, y = 1 - Math.floor(i / 4) / 3;
            const card = ui.rounded('Maze' + m.id, shelf, T.panelLight, 1, 24);
            ui.anchor(card, [x, y - 1 / 3], [x + 0.25, y], [8, 8], [-8, -8]);
            ui.addPulse(card, 1.04, 0.2);
            const name = ui.text('Who', card, who.icon + ' ' + who.name + '出的', 30, T.yellow, { bestFit: [13, 30], align: 'left' });
            ui.anchor(name, [0.05, 0.76], [0.78, 0.97]);
            const map = ui.rounded('Map', card, T.panel, 1, 12);
            ui.anchor(map, [0.17, 0.25], [0.83, 0.74]);
            m.rows.forEach((row, r) => row.split('').forEach((ch, c) => {
                if (ch === '.') return;
                const dot = ch === '#' ? ui.rounded('W', map, T.dark, 1, 5) : ui.circle('P', map, ch === 'G' ? T.yellow : T.mint);
                ui.anchor(dot, [c / COLS, 1 - (r + 1) / ROWS], [(c + 1) / COLS, 1 - r / ROWS], [2, 2], [-2, -2]);
            }));
            const best = ui.text('Best', card, m.best ? '有人走到了！用了 ' + m.best + ' 塊' : '還沒有人走到', 24, m.best ? T.mint : T.ink, { bestFit: [12, 24] });
            ui.anchor(best, [0.04, 0.04], [0.96, 0.22]);
            card.onTap(() => { card.pulse.play(); VoiceService.playTap(); challenge(m.id); });
            const drop = button('Drop', card, dropping === m.id ? '拿掉？' : '✕', dropping === m.id ? T.coral : T.panel, { textColor: T.ink, fontSize: 24, radius: 16 });
            ui.anchor(drop, [dropping === m.id ? 0.68 : 0.8, 0.77], [0.97, 0.96]);
            drop.onPress(() => {
                if (dropping === m.id) { dropping = 0; setMazes(removeMaze(state.mazes, m.id)); } else dropping = m.id;
                renderBook();
            });
            return card;
        });
    }
    function openBook() { dropping = 0; renderBook(); bookSheet.show(); }
    function challenge(id) {
        const m = state.mazes.find(x => x.id === id);
        if (m) nav.show('route', { custom: mazeLevel(m) });
    }
    const bookButton = button('Book', screen, '題目本', T.yellow, { fontSize: 32 });
    ui.anchor(bookButton, [0.62, 0.89], [0.8, 0.975]);
    bookButton.onPress(openBook);
    const clear = button('Clear', screen, '全部清掉', T.panelLight, { textColor: T.ink, fontSize: 30 });
    ui.anchor(clear, [0.82, 0.89], [0.975, 0.975]);
    clear.onPress(() => { state.rows = blank(); state.result = null; prefs.set(KEY, JSON.stringify({ rows: state.rows })); render(); });

    // open('book')＝從挑戰回來：題目本直接開著
    screen.open = arg => {
        state.result = null;
        whoSheet.hide();
        bookSheet.hide();
        setMazes(parseMazes(prefs.getString(MAZES_KEY, '[]')));
        render();
        tip.say('選右邊的東西，再點格子放上去。點起點可以換方向。放好按「檢查」。', T.ink, 9);
        if (arg === 'book') openBook();
    };
    // 除錯：state、paint(x, y)、setTool(id)、check()、play()、cells
    screen.game = {
        state, paint, check: runCheck,
        setTool(id) { state.tool = id; render(); },
        setRows(rows) { state.rows = clean(rows); state.result = null; render(); },
        play() { play.emit('pointertap', { stopPropagation() {} }); },
        keep, openBook, challenge,
        get sheets() { return { who: whoSheet.open, book: bookSheet.open }; },
        get cells() { return cells; }
    };
    return screen;
}
