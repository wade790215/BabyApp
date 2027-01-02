// 機關迷宮（排路線）的畫面。地圖、執行、星星在 routelogic.js。
// 左邊是地圖，右邊排指令：點「前進／左轉／右轉」放進格子，按出發，小熊照著走。
// 放好的「前進」點一下會變成做 2、3、4 次（第 3 關起）；「整段重複」讓整段從頭再做（第 6 關起）；
// 第 16 關起小熊多一個指令「跳」（飛過洞），地圖上有洞、鑰匙和鎖著的門；
// 第 26 關起多「走到底」「有牆左轉」「有牆右轉」（小熊自己看前面過不過得去），指令鈕變兩排。
// 撞牆、沒走到都不扣東西：小熊回到起點，指令留著讓人改。星星看用了幾塊指令。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, toast, celebrate, resultPanel } from '../theme.js';
import { parse, run, routeStars, ROUTE_LEVELS, DIRS, MAX_COUNT, MAX_LOOP } from './routelogic.js';
import { Save } from '../save.js';
import { prefs } from '../../../core/settings.js';
import { MAZES_KEY, parseMazes, wonMaze } from '../mazes.js';

const NAMES = { F: '前進', L: '左轉', R: '右轉', J: '跳', U: '走到底', A: '有牆左轉', B: '有牆右轉' };
const FACES = { F: T.mint, L: T.sky, R: T.coral, J: T.lilac, U: 0xFFB070, A: T.cream, B: T.cream };
// 格子很窄，長的名字分兩行
const SLOT_NAMES = { U: '走\n到底', A: '有牆\n左轉', B: '有牆\n右轉' };
const CMDS = ['F', 'L', 'R', 'J', 'U', 'A', 'B'];
const SENSE = ['U', 'A', 'B'];
const STEP = 0.24;   // 走一格幾秒

export function create(parent, nav) {
    const screen = ui.screen('G34Route', parent);
    background(screen);
    const head = header(screen, () => (state.custom ? nav.show('build', 'book') : nav.show('map', 'route')));

    // ----- 左邊：地圖 -----
    const board = ui.child('Board', screen);
    ui.anchor(board, [0.03, 0.15], [0.56, 0.86]);
    let cells = [];          // { node, x, y }
    let props = {};          // 'x,y' → 鑰匙或門的節點（撿走、打開就藏起來，回起點再放回去）
    let cell = 100;          // 一格多大（照地圖和框算的）
    let grid = parse(ROUTE_LEVELS[0].rows);
    const bear = ui.child('Bear', board);
    const pos = { x: 0, y: 0, angle: 0, size: 1 };   // 小熊現在在哪一格（可以是小數）、轉了幾度

    const place = (node, gx, gy, scale = 1) => {
        node.anchorMin.x = node.anchorMax.x = 0.5;
        node.anchorMin.y = node.anchorMax.y = 0.5;
        node.setSizeDelta(cell * scale, cell * scale);
        node.setPos((gx - (grid.w - 1) / 2) * cell, ((grid.h - 1) / 2 - gy) * cell);
    };
    const placeBear = () => { place(bear, pos.x, pos.y, 0.74 * pos.size); bear.setRot(pos.angle); };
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
    CMDS.forEach(c => {
        const b = button('Add' + c, panel, '＋' + NAMES[c], FACES[c], { fontSize: 34 });
        b.onPress(() => addCommand(c));
        palette[c] = b;
    });
    // 這一關有幾個指令就平分成幾顆
    function layoutPalette() {
        const two = !!state.data.sense;
        const rows = [CMDS.filter(c => !SENSE.includes(c) && (c !== 'J' || state.data.jump)), two ? SENSE : []];
        CMDS.forEach(c => palette[c].setActive(false));
        rows.forEach((list, r) => {
            const pitch = 0.9 / Math.max(1, list.length);
            const y = two ? (r === 0 ? [0.275, 0.355] : [0.185, 0.265]) : [0.2, 0.34];
            list.forEach((c, i) => {
                palette[c].setActive(true);
                ui.anchor(palette[c], [0.05 + i * pitch, y[0]], [0.05 + i * pitch + pitch - 0.03, y[1]]);
            });
        });
        ui.anchor(loopButton, [0.05, two ? 0.38 : 0.37], [0.95, 0.48]);
    }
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
                const name = ui.text('Name', node, SLOT_NAMES[cmd.c] || NAMES[cmd.c], 34, T.dark, { bestFit: [14, 34], wrap: !!SLOT_NAMES[cmd.c] });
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
        for (const c of CMDS) palette[c].setDisabled(full || state.busy);
        removeButton.setDisabled(state.cmds.length === 0 || state.busy);
        clearButton.setDisabled(state.cmds.length === 0 || state.busy);
        goButton.setDisabled(state.cmds.length === 0 || state.busy);
        head.title.setText(state.custom ? '機關迷宮　' + state.custom.title : '機關迷宮　第 ' + (state.level + 1) + ' 關　' + state.data.title);
        head.info.setText('最少 ' + state.data.par + ' 塊');
    }

    function resetBear() {
        pos.x = grid.start.x;
        pos.y = grid.start.y;
        pos.angle = -90 * grid.start.d;
        pos.size = 1;
        for (const key in props) props[key].setActive(true);
        placeBear();
    }

    function buildBoard() {
        for (const c of cells) c.node.remove();
        cells = [];
        props = {};
        grid = parse(state.data.rows);
        const isAt = (list, x, y) => list.some(p => p.x === x && p.y === y);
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
                if (grid.hole[y][x]) {
                    const pit = ui.circle('Hole', node, T.bg);
                    ui.anchor(pit, [0.14, 0.14], [0.86, 0.86]);
                }
                if (isAt(grid.keys, x, y)) {
                    const key = ui.circle('Key', node, T.yellow);
                    ui.anchor(key, [0.2, 0.2], [0.8, 0.8]);
                    const word = ui.text('Word', key, '鑰', 44, T.dark, { bestFit: [12, 44] });
                    ui.inset(word, 6);
                    props[x + ',' + y] = key;
                }
                if (isAt(grid.doors, x, y)) {
                    const door = ui.rounded('Door', node, T.coral, 1, 18);
                    ui.inset(door, 0);
                    const word = ui.text('Word', door, '門', 50, T.dark, { bestFit: [12, 50] });
                    ui.inset(word, 8);
                    props[x + ',' + y] = door;
                }
                cells.push({ node, x, y });
            }
        }
        bear.toFront();
        board._childrenChanged();
        resetBear();
    }

    function startLevel(index) {
        if (!state.custom) {
            state.level = Math.max(0, Math.min(ROUTE_LEVELS.length - 1, index | 0));
            state.data = ROUTE_LEVELS[state.level];
        } else state.data = state.custom;
        state.cmds = [];
        state.loop = 1;
        state.busy = false;
        state.running = -1;
        state.tries = 0;
        state.last = null;
        result.hide();
        tip.hush();
        buildBoard();
        layoutPalette();
        tipText.setText(state.data.tip || (state.data.sense
            ? '「走到底」走到過不去才停；「有牆左轉／右轉」前面有牆才轉。'
            : state.data.jump
            ? '「跳」會飛過一格。走到鑰匙上會撿起來，有鑰匙才開得了門。'
            : state.data.loop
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
        if (cmd.c !== 'F') { tip.say('只有「前進」才能改成做幾次。', T.dim, 3); return; }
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

    // 跳：飛過去的時候變大一點，像離開地面
    function* hop(toX, toY, toAngle, seconds) {
        const fromX = pos.x, fromY = pos.y;
        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const p = Math.min(1, t / seconds);
            pos.x = fromX + (toX - fromX) * p;
            pos.y = fromY + (toY - fromY) * p;
            pos.size = 1 + 0.45 * Math.sin(Math.PI * p);
            placeBear();
            yield;
        }
        pos.x = toX; pos.y = toY; pos.angle = toAngle; pos.size = 1;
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
                if (step.kind === 'move' || step.kind === 'jump' || step.kind === 'fall') {
                    const jump = Math.abs(step.x - pos.x) + Math.abs(step.y - pos.y) > 1.5;
                    VoiceService.playBloop(jump ? 1.5 : 1.1);
                    // 門先打開再走進去
                    if (step.door && props[step.door]) { VoiceService.playTap(); props[step.door].setActive(false); }
                    if (jump) yield* hop(step.x, step.y, angle, STEP * 1.7);
                    else yield* glide(step.x, step.y, angle, STEP);
                    if (step.key && props[step.key]) { VoiceService.playBloop(1.8); props[step.key].setActive(false); }
                    if (step.kind === 'fall') {
                        VoiceService.playBloop(0.5);
                        let t = 0;
                        while (t < 0.35) { t += rt.time.dt; pos.size = Math.max(0, 1 - t / 0.35); pos.angle += 900 * rt.time.dt; placeBear(); yield; }
                    }
                } else if (step.kind === 'skip') {
                    yield STEP * 0.6;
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
            tip.say({
                bump: '撞到了！看看是哪一塊指令出了問題，改一改再出發。',
                locked: '門鎖著！要先走到鑰匙那一格，把鑰匙撿起來。',
                fall: '掉進洞裡了！洞要用「跳」飛過去，而且不能剛好落在洞上。'
            }[outcome.result] || '指令做完了，還沒走到蜂蜜罐。再加幾塊，或是用重複。', T.coral, 5);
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
        if (state.custom) {
            // 家裡的人出的一關：不記星星，只在題目本記最少用了幾塊，玩完回題目本
            prefs.set(MAZES_KEY, JSON.stringify(wonMaze(parseMazes(prefs.getString(MAZES_KEY, '[]')), state.custom.maze, blocks)));
            result.show({ title: '走到了！', stars, detail: '這是' + state.custom.by + '出的一關。用了 ' + blocks + ' 塊指令，最少要 ' + state.data.par + ' 塊。換你出一關考' + (state.custom.by === '我' ? '別人' : state.custom.by) + '？', mapCaption: '題目本', onMap: () => nav.show('build', 'book'), onRetry: () => startLevel(0), onNext: null });
            state.busy = false;
            renderProgram();
            return;
        }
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

    // open(第幾關)；或 open({ custom: 一關的資料 })＝玩題目本裡的一關（screens/build.js），不記星星
    screen.open = arg => {
        state.custom = arg && typeof arg === 'object' ? arg.custom : null;
        startLevel(state.custom || arg === undefined ? state.level : arg);
    };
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
