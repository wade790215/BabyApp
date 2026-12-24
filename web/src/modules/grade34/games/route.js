// 機關迷宮（排路線）的畫面。地圖、執行、星星在 routelogic.js。
// 左邊是地圖，右邊排指令：點「前進／左轉／右轉」放進格子，按出發，小熊照著走。
// 放好的「前進」點一下會變成做 2、3、4 次（第 3 關起）；「整段重複」讓整段從頭再做（第 6 關起）。
// 撞牆、沒走到都不扣東西：小熊回到起點，指令留著讓人改。星星看用了幾塊指令。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, toast, celebrate, resultPanel } from '../theme.js';
import { parse, run, routeStars, ROUTE_LEVELS, DIRS, MAX_COUNT, MAX_LOOP } from './routelogic.js';
import { Save } from '../save.js';

const NAMES = { F: '前進', L: '左轉', R: '右轉' };
const FACES = { F: T.mint, L: T.sky, R: T.coral };
const STEP = 0.24;   // 走一格幾秒

export function create(parent, nav) {
    const screen = ui.screen('G34Route', parent);
    background(screen);
    const head = header(screen, () => nav.show('map', 'route'));

    // ----- 左邊：地圖 -----
    const board = ui.child('Board', screen);
    ui.anchor(board, [0.03, 0.15], [0.56, 0.86]);
    let cells = [];          // { node, x, y }
    let cell = 100;          // 一格多大（照地圖和框算的）
    let grid = parse(ROUTE_LEVELS[0].rows);
    const bear = ui.child('Bear', board);
    const pos = { x: 0, y: 0, angle: 0 };   // 小熊現在在哪一格（可以是小數）、轉了幾度

    const place = (node, gx, gy, scale = 1) => {
        node.anchorMin.x = node.anchorMax.x = 0.5;
        node.anchorMin.y = node.anchorMax.y = 0.5;
        node.setSizeDelta(cell * scale, cell * scale);
        node.setPos((gx - (grid.w - 1) / 2) * cell, ((grid.h - 1) / 2 - gy) * cell);
    };
    const placeBear = () => { place(bear, pos.x, pos.y, 0.74); bear.setRot(pos.angle); };
    board.layoutFn = n => {
        cell = Math.max(10, Math.min(n._w / grid.w, n._h / grid.h, 170));
        for (const c of cells) place(c.node, c.x, c.y, 0.92);
        placeBear();
    };

    // 小熊：從上面看的一顆頭，鼻子指著前面
    for (const side of [0, 1]) {
        const ear = ui.circle('Ear' + side, bear, 0xE9B93A);
        ui.anchor(ear, side ? [0.6, 0.55] : [0.04, 0.55], side ? [0.96, 0.91] : [0.4, 0.91]);
    }
    const headCircle = ui.circle('Head', bear, T.honey);
    ui.anchor(headCircle, [0.08, 0.04], [0.92, 0.86]);
    const muzzle = ui.circle('Muzzle', bear, T.cream);
    ui.anchor(muzzle, [0.34, 0.52], [0.66, 0.88]);
    const nose = ui.circle('Nose', bear, T.dark);
    ui.anchor(nose, [0.43, 0.74], [0.57, 0.88]);
    for (const side of [0, 1]) {
        const eye = ui.circle('Eye' + side, bear, T.dark);
        ui.anchor(eye, side ? [0.6, 0.46] : [0.3, 0.46], side ? [0.7, 0.56] : [0.4, 0.56]);
    }

    // ----- 右邊：指令 -----
    const panel = ui.rounded('Panel', screen, T.panel, 1, 44);
    ui.anchor(panel, [0.59, 0.15], [0.97, 0.86]);
    const tipText = ui.text('Tip', panel, '', 28, T.dim, { bestFit: [13, 28], wrap: true });
    ui.anchor(tipText, [0.05, 0.8], [0.95, 0.98]);
    const slotsRow = ui.child('Slots', panel);
    ui.anchor(slotsRow, [0.03, 0.5], [0.97, 0.78]);
    ui.evenStrip(slotsRow, true, 8, 16, 4);
    const loopButton = button('Loop', panel, '', T.panelLight, { textColor: T.ink, fontSize: 34 });
    ui.anchor(loopButton, [0.05, 0.37], [0.95, 0.48]);
    const palette = {};
    ['F', 'L', 'R'].forEach((c, i) => {
        const b = button('Add' + c, panel, '＋' + NAMES[c], FACES[c], { fontSize: 34 });
        ui.anchor(b, [0.05 + i * 0.31, 0.2], [0.33 + i * 0.31, 0.34]);
        b.onPress(() => addCommand(c));
        palette[c] = b;
    });
    const removeButton = button('Remove', panel, '刪一塊', T.panelLight, { textColor: T.ink, fontSize: 30 });
    ui.anchor(removeButton, [0.05, 0.04], [0.27, 0.16]);
    const clearButton = button('Clear', panel, '清空', T.panelLight, { textColor: T.ink, fontSize: 30 });
    ui.anchor(clearButton, [0.3, 0.04], [0.5, 0.16]);
    const goButton = button('Go', panel, '出發 ▶', T.yellow, { fontSize: 40 });
    ui.anchor(goButton, [0.55, 0.04], [0.95, 0.16]);

    const tip = toast(screen, [0.03, 0.02], [0.97, 0.13]);
    const result = resultPanel(screen);

    const state = { level: 0, data: ROUTE_LEVELS[0], cmds: [], loop: 1, busy: false, running: -1, tries: 0, last: null };
    let slotNodes = [];

    function renderProgram() {
        for (const n of slotNodes) n.remove();
        slotNodes = [];
        for (let i = 0; i < state.data.slots; i++) {
            const cmd = state.cmds[i];
            const lit = i === state.running;
            const node = ui.rounded('Slot' + i, slotsRow, cmd ? (lit ? T.yellow : FACES[cmd.c]) : T.bg, 1, 22);
            ui.size(node, 104, 150);
            if (cmd) {
                ui.addShadow(node, 5);
                const name = ui.text('Name', node, NAMES[cmd.c], 34, T.dark, { bestFit: [14, 34] });
                ui.anchor(name, [0.06, 0.45], [0.94, 0.9]);
                const times = ui.text('Times', node, cmd.n > 1 ? '×' + cmd.n : '', 44, T.dark, { bestFit: [16, 44] });
                ui.anchor(times, [0.06, 0.08], [0.94, 0.46]);
                node.onTap(() => tapSlot(i));
            } else {
                const number = ui.text('Number', node, String(i + 1), 34, T.panelLight);
                ui.inset(number, 8);
            }
            slotNodes.push(node);
        }
        loopButton.setActive(!!state.data.loop);
        loopButton.setCaption(state.loop > 1 ? '整段重複 ×' + state.loop : '整段重複：只做一次');
        loopButton.setFace(state.loop > 1 ? T.yellow : T.panelLight, state.loop > 1 ? T.dark : T.ink);
        const full = state.cmds.length >= state.data.slots;
        for (const c of ['F', 'L', 'R']) palette[c].setDisabled(full || state.busy);
        removeButton.setDisabled(state.cmds.length === 0 || state.busy);
        clearButton.setDisabled(state.cmds.length === 0 || state.busy);
        goButton.setDisabled(state.cmds.length === 0 || state.busy);
        head.title.setText('機關迷宮　第 ' + (state.level + 1) + ' 關　' + state.data.title);
        head.info.setText('最少 ' + state.data.par + ' 塊');
    }

    function resetBear() {
        pos.x = grid.start.x;
        pos.y = grid.start.y;
        pos.angle = -90 * grid.start.d;
        placeBear();
    }

    function buildBoard() {
        for (const c of cells) c.node.remove();
        cells = [];
        grid = parse(state.data.rows);
        for (let y = 0; y < grid.h; y++) {
            for (let x = 0; x < grid.w; x++) {
                const isGoal = x === grid.goal.x && y === grid.goal.y;
                const node = grid.wall[y][x]
                    ? ui.rounded('Wall', board, T.dark, 1, 18)
                    : ui.rounded(isGoal ? 'Goal' : 'Floor', board, isGoal ? T.yellow : T.panelLight, 1, 18);
                if (isGoal) {
                    const jar = ui.text('Jar', node, '蜜', 60, T.dark, { bestFit: [16, 60] });
                    ui.inset(jar, 10);
                }
                cells.push({ node, x, y });
            }
        }
        bear.toFront();
        board._childrenChanged();
        resetBear();
    }

    function startLevel(index) {
        state.level = Math.max(0, Math.min(ROUTE_LEVELS.length - 1, index | 0));
        state.data = ROUTE_LEVELS[state.level];
        state.cmds = [];
        state.loop = 1;
        state.busy = false;
        state.running = -1;
        state.tries = 0;
        state.last = null;
        result.hide();
        tip.hush();
        buildBoard();
        tipText.setText(state.data.tip || (state.data.loop
            ? '點放好的「前進」可以改成做幾次；「整段重複」讓整段從頭再做。'
            : state.data.count ? '點放好的「前進」可以改成做 2、3、4 次。' : '把指令照順序放好，再按出發。'));
        renderProgram();
    }

    function addCommand(c) {
        if (state.busy || state.cmds.length >= state.data.slots) return;
        state.cmds.push({ c, n: 1 });
        renderProgram();
    }

    function tapSlot(i) {
        if (state.busy) return;
        const cmd = state.cmds[i];
        if (!cmd) return;
        VoiceService.playTap();
        if (!state.data.count) { tip.say('這一關一塊指令只做一次。', T.dim, 2.5); return; }
        if (cmd.c !== 'F') { tip.say('轉彎一次就夠了；「前進」才能改成做幾次。', T.dim, 3); return; }
        cmd.n = cmd.n >= MAX_COUNT ? 1 : cmd.n + 1;
        renderProgram();
    }

    loopButton.onPress(() => {
        if (state.busy) return;
        state.loop = state.loop >= MAX_LOOP ? 1 : state.loop + 1;
        renderProgram();
    });
    removeButton.onPress(() => { if (!state.busy) { state.cmds.pop(); renderProgram(); } });
    clearButton.onPress(() => { if (!state.busy) { state.cmds = []; state.loop = 1; renderProgram(); } });

    function* glide(toX, toY, toAngle, seconds) {
        const fromX = pos.x, fromY = pos.y, fromAngle = pos.angle;
        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const p = rt.smoothStep(t / seconds);
            pos.x = fromX + (toX - fromX) * p;
            pos.y = fromY + (toY - fromY) * p;
            pos.angle = fromAngle + (toAngle - fromAngle) * p;
            placeBear();
            yield;
        }
        pos.x = toX; pos.y = toY; pos.angle = toAngle;
        placeBear();
    }

    function go() {
        if (state.busy || state.cmds.length === 0) return;
        state.busy = true;
        state.tries++;
        tip.hush();
        resetBear();
        const outcome = run(grid, { cmds: state.cmds, loop: state.loop });
        state.last = outcome.result;
        screen.start(function* () {
            let angle = pos.angle, dir = grid.start.d;
            for (const step of outcome.steps) {
                if (state.running !== step.block) { state.running = step.block; renderProgram(); }
                if (step.kind === 'move') {
                    VoiceService.playBloop(1.1);
                    yield* glide(step.x, step.y, angle, STEP);
                } else if (step.kind === 'turn') {
                    // 往左轉角度加 90，往右轉減 90（角度是逆時針為正）
                    angle += step.d === (dir + 3) % 4 ? 90 : -90;
                    dir = step.d;
                    VoiceService.playTap();
                    yield* glide(pos.x, pos.y, angle, STEP * 0.8);
                } else {
                    VoiceService.playBloop(0.6);
                    const bx = pos.x + DIRS[step.d][0] * 0.22, by = pos.y + DIRS[step.d][1] * 0.22;
                    const hx = pos.x, hy = pos.y;
                    yield* glide(bx, by, angle, 0.1);
                    yield* glide(hx, hy, angle, 0.14);
                }
            }
            state.running = -1;
            if (outcome.result === 'goal') {
                VoiceService.playCorrect();
                celebrate(screen, [0.3, 0.5]);
                yield 0.9;
                finish();
                return;
            }
            tip.say(outcome.result === 'bump'
                ? '撞到了！看看是哪一塊指令出了問題，改一改再出發。'
                : '指令做完了，還沒走到蜂蜜罐。再加幾塊，或是用重複。', T.coral, 5);
            yield 0.7;
            resetBear();
            state.busy = false;
            renderProgram();
        });
    }
    goButton.onPress(go);

    function finish() {
        const blocks = state.cmds.length;
        const stars = routeStars(blocks, state.data.par);
        Save.record('route', state.level, stars);
        const hasNext = state.level + 1 < ROUTE_LEVELS.length;
        result.show({
            title: stars === 3 ? '最精簡的走法！' : '走到了！',
            stars,
            detail: '用了 ' + blocks + ' 塊指令' + (stars === 3 ? '，這是最少的。' : '，最少只要 ' + state.data.par + ' 塊。想得出來嗎？'),
            onMap: () => nav.show('map', 'route'),
            onRetry: () => startLevel(state.level),
            onNext: hasNext ? () => startLevel(state.level + 1) : null
        });
        state.busy = false;
        renderProgram();
    }

    screen.open = index => startLevel(index === undefined ? state.level : index);
    screen.onDisable(() => { result.hide(); state.busy = false; state.running = -1; });

    // 除錯：state、pos（小熊在哪一格）；add('F')／tapSlot(i)／setLoop(n)／go() 走跟手指一樣的路
    screen.game = {
        state, pos,
        add: addCommand, tapSlot,
        setLoop(n) { state.loop = n; renderProgram(); },
        go,
        get grid() { return grid; },
        get cell() { return cell; },
        get slotNodes() { return slotNodes; },
        get resultOpen() { return result.open; }
    };
    return screen;
}
