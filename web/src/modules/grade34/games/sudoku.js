// 數獨塔（小數獨）的畫面。出題在 sudokulogic.js。
// 左邊盤面：點一個空格（變黃），再點右邊的數字。放對了留著；放錯了那一格晃一下、講是跟哪裡撞到，不留錯的數字。
// 「提示」會幫忙挑一格最好推的。星星看放錯和按提示一共幾次。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, toast, shake, celebrate, resultPanel } from '../theme.js';
import { SUDOKU_LEVELS, generate, boxOf, clash, easiestCell, candidates, sudokuStars } from './sudokulogic.js';
import { Save } from '../save.js';

const BOX_GAP = 12;     // 宮和宮中間多空一點

export function create(parent, nav) {
    const screen = ui.screen('G34Sudoku', parent);
    background(screen);
    const head = header(screen, () => nav.show('map', 'sudoku'));
    const rule = ui.text('Rule', screen, '', 32, T.dim, { bestFit: [14, 32], wrap: true });
    ui.anchor(rule, [0.6, 0.72], [0.97, 0.86]);
    const board = ui.child('Board', screen);
    ui.anchor(board, [0.03, 0.14], [0.57, 0.87]);
    const pad = ui.child('Pad', screen);
    ui.anchor(pad, [0.62, 0.3], [0.95, 0.7]);
    const hintButton = button('Hint', screen, '提示', T.sky);
    ui.anchor(hintButton, [0.62, 0.15], [0.78, 0.26]);
    const eraseNote = ui.text('Left', screen, '', 34, T.yellow, { bestFit: [14, 34], align: 'right' });
    ui.anchor(eraseNote, [0.79, 0.15], [0.95, 0.26]);
    const tip = toast(screen, [0.03, 0.02], [0.97, 0.13]);
    const result = resultPanel(screen);

    const state = { level: 0, size: 4, cells: [], given: [], solution: [], selected: -1, slips: 0, busy: false };
    let cellNodes = [], keyNodes = [];
    let unit = 100;

    function placeCells(n) {
        const { bw, bh } = boxOf(state.size), size = state.size;
        const gapsX = size / bw - 1, gapsY = size / bh - 1;
        unit = Math.max(10, Math.min((n._w - gapsX * BOX_GAP) / size, (n._h - gapsY * BOX_GAP) / size, 150));
        const width = unit * size + gapsX * BOX_GAP, height = unit * size + gapsY * BOX_GAP;
        cellNodes.forEach((c, i) => {
            const x = i % size, y = Math.floor(i / size);
            c.box.anchorMin.x = c.box.anchorMax.x = 0.5;
            c.box.anchorMin.y = c.box.anchorMax.y = 0.5;
            c.box.setSizeDelta(unit - 6, unit - 6);
            c.box.setPos(-width / 2 + x * unit + Math.floor(x / bw) * BOX_GAP + unit / 2, height / 2 - y * unit - Math.floor(y / bh) * BOX_GAP - unit / 2);
        });
    }
    board.layoutFn = placeCells;

    function refresh() {
        const sel = state.selected, size = state.size;
        const sx = sel % size, sy = Math.floor(sel / size);
        cellNodes.forEach((c, i) => {
            const x = i % size, y = Math.floor(i / size);
            const v = state.cells[i];
            c.text.setText(v ? String(v) : '');
            c.text.setColor(state.given[i] ? T.ink : T.dark);
            const lined = sel >= 0 && (x === sx || y === sy);
            c.box.setColor(i === sel ? T.yellow : state.given[i] ? T.panel : v ? T.mint : lined ? 0x56689E : T.panelLight);
        });
        const left = state.cells.filter(v => !v).length;
        eraseNote.setText('還有 ' + left + ' 格');
        head.info.setText(state.slips === 0 ? '★★★' : '失誤 ' + state.slips);
    }

    function build() {
        for (const c of cellNodes) c.box.remove();
        for (const k of keyNodes) k.remove();
        cellNodes = []; keyNodes = [];
        const size = state.size;
        for (let i = 0; i < size * size; i++) {
            const box = ui.rounded('Cell' + i, board, T.panelLight, 1, 16);
            const text = ui.text('Text', box, '', 70, T.ink, { bestFit: [18, 70] });
            ui.inset(text, 6);
            box.onTap(() => select(i));
            cellNodes.push({ box, text });
        }
        board._childrenChanged();
        const cols = 3, rows = Math.ceil(size / cols);
        for (let n = 1; n <= size; n++) {
            const col = (n - 1) % cols, row = Math.floor((n - 1) / cols);
            const k = button('Key' + n, pad, String(n), T.cream, { fontSize: 64, radius: 26 });
            ui.anchor(k, [col / cols, 1 - (row + 1) / rows], [(col + 1) / cols, 1 - row / rows], [6, 6], [-6, -6]);
            k.onPress(() => put(n));
            keyNodes.push(k);
        }
    }

    function select(i) {
        if (state.busy) return;
        if (state.given[i] || state.cells[i]) { VoiceService.playBloop(0.8); return; }
        VoiceService.playTap();
        state.selected = i;
        refresh();
    }

    function put(n) {
        if (state.busy) return;
        const i = state.selected;
        if (i < 0) { tip.say('先點一個空格，再點數字。', T.dim, 3); return; }
        if (n === state.solution[i]) {
            state.cells[i] = n;
            state.selected = -1;
            VoiceService.playBloop(1.3);
            refresh();
            if (state.cells.every(Boolean)) finish();
            return;
        }
        state.slips++;
        VoiceService.playBloop(0.7);
        shake(cellNodes[i].box);
        const why = clash(state.cells, state.size, i, n);
        tip.say(why === 'row' ? '這一橫排已經有 ' + n + ' 了。' : why === 'col' ? '這一直排已經有 ' + n + ' 了。' : why === 'box' ? '這一宮（粗框裡）已經有 ' + n + ' 了。'
            : n + ' 放這裡，別的格子會沒有數字可以放。看看這一排還有哪一格只能放 ' + n + '。', T.coral, 5);
        refresh();
    }

    function hint() {
        if (state.busy) return;
        const i = easiestCell(state.cells, state.size);
        if (i < 0) return;
        state.slips++;
        state.selected = i;
        const options = candidates(state.cells, state.size, i);
        tip.say(options.length === 1 ? '看黃色這一格：它的橫排、直排和宮裡，1 到 ' + state.size + ' 只剩一個數沒出現。'
            : '看黃色這一格：先把橫排、直排、宮裡有的數字劃掉，剩下 ' + options.join('、') + '，再看別格幫忙決定。', T.yellow, 8);
        refresh();
    }
    hintButton.onPress(hint);

    function finish() {
        state.busy = true;
        VoiceService.playCorrect();
        celebrate(screen, [0.3, 0.5]);
        const stars = sudokuStars(state.slips);
        Save.record('sudoku', state.level, stars);
        const hasNext = state.level + 1 < SUDOKU_LEVELS.length;
        screen.start(function* () {
            yield 0.9;
            state.busy = false;
            result.show({
                title: stars === 3 ? '一格都沒放錯！' : '填滿了！',
                stars,
                detail: state.slips === 0 ? '全部自己推出來的。' : '放錯和提示一共 ' + state.slips + ' 次。',
                onMap: () => nav.show('map', 'sudoku'),
                onRetry: () => startLevel(state.level),
                onNext: hasNext ? () => startLevel(state.level + 1) : null
            });
        });
    }

    function startLevel(index) {
        state.level = Math.max(0, Math.min(SUDOKU_LEVELS.length - 1, index | 0));
        const data = SUDOKU_LEVELS[state.level];
        const made = generate(data.size, data.givens);
        const rebuild = state.size !== data.size || cellNodes.length === 0;
        state.size = data.size;
        state.cells = made.puzzle.slice();
        state.given = made.puzzle.map(v => v > 0);
        state.solution = made.solution;
        state.selected = -1;
        state.slips = 0;
        state.busy = false;
        result.hide();
        tip.hush();
        if (rebuild) build();
        const { bw, bh } = boxOf(data.size);
        rule.setText('每一橫排、每一直排、每一宮（' + bw + '×' + bh + ' 的小區）裡，1 到 ' + data.size + ' 都只能出現一次。');
        head.title.setText('數獨塔　第 ' + (state.level + 1) + ' 關　' + data.title);
        refresh();
    }

    screen.open = index => startLevel(index === undefined ? state.level : index);
    screen.onDisable(() => { result.hide(); state.busy = false; });

    // 除錯：state；select(i)／put(n)／hint() 走跟手指一樣的路；solve() 把全部填對
    screen.game = {
        state, select, put, hint,
        solve() { for (let i = 0; i < state.cells.length; i++) if (!state.cells[i]) { select(i); put(state.solution[i]); } },
        get cellNodes() { return cellNodes; },
        get unit() { return unit; },
        get resultOpen() { return result.open; }
    };
    return screen;
}
