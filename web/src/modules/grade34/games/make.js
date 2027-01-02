// 數字火山（湊數）的畫面。規則和出題在 makelogic.js。
// 點一個數 → 點運算 → 點另一個數，兩個數合成一個；全部用完剩下的那個等於目標就過一題，一關三題。
// 復原、重來不扣星（可以放心試）；提示分兩層：第一次只講看哪兩個數，再按一次才講怎麼算。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, toast, shake, celebrate, resultPanel } from '../theme.js';
import { apply, whyNot, solve, generate, makeStars, MAKE_LEVELS, MAKE_ROUND, OP_SIGN } from './makelogic.js';
import { Save } from '../save.js';

const TILE = 170;

export function create(parent, nav) {
    const screen = ui.screen('G34Make', parent);
    background(screen);
    const head = header(screen, () => nav.show('map', 'make'));

    const targetBox = ui.rounded('Target', screen, T.panel, 1, 44);
    ui.anchor(targetBox, [0.36, 0.62], [0.64, 0.86]);
    const targetCaption = ui.text('Caption', targetBox, '目標', 32, T.dim, { bestFit: [14, 32] });
    ui.anchor(targetCaption, [0.1, 0.72], [0.9, 0.95]);
    const targetText = ui.text('Number', targetBox, '', 130, T.yellow, { bestFit: [40, 130] });
    ui.anchor(targetText, [0.06, 0.04], [0.94, 0.76]);

    const topic = ui.text('Topic', screen, '', 30, T.dim, { bestFit: [14, 30], align: 'left', wrap: true });
    ui.anchor(topic, [0.03, 0.64], [0.34, 0.84]);
    const trail = ui.text('Trail', screen, '', 34, T.ink, { bestFit: [14, 34], align: 'left', wrap: true, valign: 'top' });
    ui.anchor(trail, [0.67, 0.6], [0.97, 0.86]);

    const tilesRow = ui.child('Tiles', screen);
    ui.anchor(tilesRow, [0.06, 0.36], [0.94, 0.58]);
    ui.evenStrip(tilesRow, true, 24, 60);
    const opsRow = ui.child('Ops', screen);
    ui.anchor(opsRow, [0.25, 0.17], [0.75, 0.33]);
    ui.evenStrip(opsRow, true, 24, 60);

    const undo = button('Undo', screen, '復原', T.panelLight, { textColor: T.ink });
    ui.anchor(undo, [0.03, 0.03], [0.15, 0.13]);
    const again = button('Reset', screen, '重來', T.panelLight, { textColor: T.ink });
    ui.anchor(again, [0.165, 0.03], [0.285, 0.13]);
    const hintButton = button('Hint', screen, '提示', T.sky);
    ui.anchor(hintButton, [0.85, 0.03], [0.97, 0.13]);
    const tip = toast(screen, [0.3, 0.02], [0.84, 0.14]);
    const result = resultPanel(screen);

    const state = {
        level: 0, spec: MAKE_LEVELS[0], round: 0, hints: 0,
        question: null, tiles: [], history: [], steps: [],
        a: null, op: null, busy: false, hintStage: 0, hintIds: [], nextId: 1
    };
    let tileNodes = [], opNodes = [];

    const tileById = id => state.tiles.find(t => t.id === id) || null;

    function buildOps() {
        for (const n of opNodes) n.node.remove();
        opNodes = state.spec.ops.split('').map(op => {
            const node = ui.circle('Op' + op, opsRow, T.panelLight);
            ui.size(node, 124, 124);
            ui.addShadow(node, 6);
            ui.addPulse(node, 1.08, 0.2);
            const sign = ui.text('Sign', node, OP_SIGN[op], 72, T.ink);
            ui.inset(sign, 12);
            node.onTap(() => tapOp(op));
            return { op, node, sign };
        });
    }

    function render() {
        for (const n of tileNodes) n.remove();
        tileNodes = state.tiles.map(tile => {
            const picked = tile.id === state.a, hinted = state.hintIds.includes(tile.id);
            const node = ui.rounded('Tile' + tile.id, tilesRow, picked ? T.yellow : hinted ? T.sky : tile.made ? T.mint : T.cream, 1, 40);
            ui.size(node, TILE, TILE);
            ui.addShadow(node, 8);
            if (picked) node.setScale(1.08);
            const text = ui.text('Value', node, String(tile.value), 96, T.dark, { bestFit: [28, 96] });
            ui.inset(text, 14);
            node.onTap(() => tapTile(tile.id));
            node.tileId = tile.id;
            return node;
        });
        for (const o of opNodes) {
            const on = o.op === state.op;
            o.node.setColor(on ? T.yellow : T.panelLight);
            o.sign.setColor(on ? T.dark : T.ink);
        }
        targetText.setText(String(state.question.target));
        trail.setText(state.steps.join('\n'));
        head.title.setText('數字火山　第 ' + (state.level + 1) + ' 關　' + state.spec.title);
        head.info.setText('第 ' + Math.min(state.round + 1, MAKE_ROUND) + ' / ' + MAKE_ROUND + ' 題');
        topic.setText((state.spec.grade === 3 ? '三' : '四') + '年級　' + state.spec.topic + '\n每個數字都要用，只能用一次。');
        undo.setDisabled(state.history.length === 0);
    }

    function nextPuzzle() {
        const q = generate(state.spec);
        state.question = q;
        state.tiles = q.nums.map(v => ({ id: state.nextId++, value: v, made: false }));
        state.history = [];
        state.steps = [];
        state.a = null;
        state.op = null;
        state.hintStage = 0;
        state.hintIds = [];
        state.busy = false;
        render();
    }

    function startLevel(index) {
        state.level = Math.max(0, Math.min(MAKE_LEVELS.length - 1, index | 0));
        state.spec = MAKE_LEVELS[state.level];
        state.round = 0;
        state.hints = 0;
        result.hide();
        tip.hush();
        buildOps();
        nextPuzzle();
        if (state.level === 0) tip.say('先點一個數字，再點 ＋，再點另一個數字。', T.ink, 6);
    }

    function tapOp(op) {
        if (state.busy) return;
        if (state.a === null) {
            tip.say('先選一個數字，再選要怎麼算。', T.dim);
            return;
        }
        VoiceService.playTap();
        state.op = state.op === op ? null : op;
        render();
    }

    function tapTile(id) {
        if (state.busy) return;
        VoiceService.playTap();
        if (state.a === id) {
            state.a = null;
            state.op = null;
        } else if (state.a === null || state.op === null) {
            state.a = id;
        } else {
            combine(tileById(state.a), tileById(id));
            return;
        }
        render();
    }

    function combine(first, second) {
        const cap = state.spec.cap || 200;
        const r = apply(first.value, state.op, second.value, cap);
        if (r === null) {
            tip.say(whyNot(first.value, state.op, second.value) || '這樣算出來太大了，換一種算法。', T.coral);
            VoiceService.playBloop(0.7);
            const node = tileNodes.find(n => n.tileId === second.id);
            if (node) shake(node);
            return;
        }
        state.history.push({ tiles: state.tiles.slice(), steps: state.steps.slice() });
        const made = { id: state.nextId++, value: r, made: true };
        state.tiles = state.tiles.map(t => (t.id === second.id ? made : t)).filter(t => t.id !== first.id);
        state.steps.push(first.value + ' ' + OP_SIGN[state.op] + ' ' + second.value + ' ＝ ' + r);
        state.a = state.tiles.length > 1 ? made.id : null;
        state.op = null;
        state.hintStage = 0;
        state.hintIds = [];
        tip.hush();
        VoiceService.playBloop(1 + 0.12 * state.steps.length);
        render();
        if (state.tiles.length === 1) check();
    }

    function check() {
        const got = state.tiles[0].value, want = state.question.target;
        if (got !== want) {
            tip.say('算出來是 ' + got + '，目標是 ' + want + '。按「復原」退一步再試試！', T.coral, 4);
            return;
        }
        state.busy = true;
        VoiceService.playCorrect();
        celebrate(screen, [0.5, 0.47]);
        screen.start(function* () {
            yield 1.1;
            state.round++;
            if (state.round < MAKE_ROUND) nextPuzzle();
            else finish();
        });
    }

    function finish() {
        const stars = makeStars(state.hints);
        Save.record('make', state.level, stars);
        const hasNext = state.level + 1 < MAKE_LEVELS.length;
        result.show({
            title: stars === 3 ? '太厲害了！' : '過關！',
            stars,
            detail: state.hints === 0 ? '三題都自己想出來，沒有用提示。' : '用了 ' + state.hints + ' 次提示。不用提示可以拿三顆星！',
            onMap: () => nav.show('map', 'make'),
            onRetry: () => startLevel(state.level),
            onNext: hasNext ? () => startLevel(state.level + 1) : null
        });
    }

    undo.onPress(() => {
        if (state.busy || state.history.length === 0) return;
        const back = state.history.pop();
        state.tiles = back.tiles;
        state.steps = back.steps;
        state.a = null;
        state.op = null;
        state.hintStage = 0;
        state.hintIds = [];
        tip.hush();
        render();
    });

    again.onPress(() => {
        if (state.busy) return;
        state.tiles = state.question.nums.map(v => ({ id: state.nextId++, value: v, made: false }));
        state.history = [];
        state.steps = [];
        state.a = null;
        state.op = null;
        state.hintStage = 0;
        state.hintIds = [];
        tip.hush();
        render();
    });

    hintButton.onPress(() => {
        if (state.busy) return;
        const solution = solve(state.tiles.map(t => t.value), state.question.target, state.spec.ops, state.spec.cap || 200);
        if (!solution || solution.length === 0) {
            tip.say('這條路走不通了，按「復原」退一步。', T.sky, 3.5);
            return;
        }
        const step = solution[0];
        const first = state.tiles.find(t => t.value === step.a);
        const second = state.tiles.find(t => t.value === step.b && t.id !== first.id);
        state.hintStage++;
        state.hints++;
        state.hintIds = [first.id, second.id];
        state.a = null;
        state.op = null;
        if (state.hintStage === 1) tip.say('先看看 ' + step.a + ' 和 ' + step.b + ' 這兩個數。', T.sky, 5);
        else tip.say('試試 ' + step.a + ' ' + OP_SIGN[step.op] + ' ' + step.b + ' ＝ ' + step.r, T.sky, 6);
        render();
    });

    screen.open = index => startLevel(index === undefined ? state.level : index);
    screen.onDisable(() => { result.hide(); });

    // 除錯：state 現在的樣子；tapTile／tapOp 走跟手指一樣的路；solveNow() 回現在這一題的一種解法
    screen.game = {
        state,
        tapTile, tapOp,
        get tileNodes() { return tileNodes; },
        get opNodes() { return opNodes; },
        get resultOpen() { return result.open; },
        solveNow: () => solve(state.tiles.map(t => t.value), state.question.target, state.spec.ops, state.spec.cap || 200),
        /** 照解法自己做完這一題（測試用）。 */
        autoSolve() {
            let guard = 0;
            while (state.tiles.length > 1 && guard++ < 10) {
                const step = screen.game.solveNow()[0];
                const first = state.tiles.find(t => t.value === step.a);
                const second = state.tiles.find(t => t.value === step.b && t.id !== first.id);
                state.a = null; state.op = null;
                tapTile(first.id); tapOp(step.op); tapTile(second.id);
            }
        }
    };
    return screen;
}
