// 自己出一關機關迷宮（給大人或朋友玩）：在格子上放牆、起點、蜂蜜罐，按「檢查」——程式真的去找最少幾塊指令走得到（routelogic.js 的 minBlocks），
// 走得到才能「給別人玩」。出的題存在這台裝置（babyapp.g34.custom，不同步）；玩的人過關不記星星。
// 創作本身就是練習：要出一關走得到、又不會太簡單的，得自己先在腦子裡走一遍。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { prefs } from '../../../core/settings.js';
import { T, background, button, header, toast } from '../theme.js';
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
    const board = ui.child('Board', screen);
    ui.anchor(board, [0.05, 0.2], [0.68, 0.85]);
    const side = ui.child('Side', screen);
    ui.anchor(side, [0.71, 0.2], [0.96, 0.85]);
    const tip = toast(screen, [0.05, 0.03], [0.95, 0.17]);

    const state = { rows: blank(), tool: '#', result: null };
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
    const play = button('Play', side, '給別人玩 ›', T.yellow, { fontSize: 36 });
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
        const level = { title: '她出的一關', rows: state.rows.slice(), slots: Math.min(8, state.result.par + 2), count: true, loop: true, par: state.result.par, tip: '這一關是她出的。出題的人最少用 ' + state.result.par + ' 塊指令，你呢？' };
        nav.show('route', { custom: level });
    });
    const clear = button('Clear', screen, '全部清掉', T.panelLight, { textColor: T.ink, fontSize: 30 });
    ui.anchor(clear, [0.82, 0.89], [0.975, 0.975]);
    clear.onPress(() => { state.rows = blank(); state.result = null; prefs.set(KEY, JSON.stringify({ rows: state.rows })); render(); });

    screen.open = () => {
        state.result = null;
        render();
        tip.say('選右邊的東西，再點格子放上去。點起點可以換方向。放好按「檢查」。', T.ink, 9);
    };
    // 除錯：state、paint(x, y)、setTool(id)、check()、play()、cells
    screen.game = {
        state, paint, check: runCheck,
        setTool(id) { state.tool = id; render(); },
        setRows(rows) { state.rows = clean(rows); state.result = null; render(); },
        play() { play.emit('pointertap', { stopPropagation() {} }); },
        get cells() { return cells; }
    };
    return screen;
}
