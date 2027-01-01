// 測量港（分數、小數、時間、單位、圖形、概數）的畫面。出題在 measurelogic.js。
// 一題一題出：有的四選一（點了就算），有的填算式裡的空格（右邊的數字鍵，填好按「確定」）。一關 6 題。
// 答錯沒有紅叉：錯的那一格晃一下清掉、講一句提示；同一題第二次還錯，就把答案亮出來（藍色），看完按「下一題」。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, toast, shake, celebrate, resultPanel, keepUnits } from '../theme.js';
import { MEASURE_LEVELS, MEASURE_ROUND, makeRound, checkFill, measureStars } from './measurelogic.js';
import { Save } from '../save.js';

const REVEAL_AFTER = 2;     // 同一題錯幾次就亮答案
const MAX_DIGITS = 7;
const FRACTION = /^(\d+)\/(\d+)$/;

/** 一段字大概多寬（中文字一個算整格，數字符號算半格多一點）。 */
function textWidth(s, size) {
    let w = 0;
    for (const ch of String(s)) w += ch.charCodeAt(0) > 0x2e7f ? size * 1.04 : ch === ' ' ? size * 0.3 : size * 0.62;
    return Math.max(size * 0.6, w + 8);
}

export function create(parent, nav) {
    const screen = ui.screen('G34Measure', parent);
    background(screen);
    const head = header(screen, () => nav.show('map', 'measure'));

    const prompt = ui.text('Prompt', screen, '', 48, T.ink, { bestFit: [20, 48], wrap: true });
    const figure = ui.child('Figure', screen);
    ui.anchor(figure, [0.12, 0.52], [0.88, 0.7]);

    // 左下：算式（填空）或選項（四選一），同一塊地方
    const answerRow = ui.child('Answer', screen);
    ui.anchor(answerRow, [0.03, 0.27], [0.63, 0.5]);
    ui.evenStrip(answerRow, true, 10, 26, 6);

    // 右下：數字鍵
    const pad = ui.child('Pad', screen);
    ui.anchor(pad, [0.65, 0.03], [0.855, 0.5]);
    const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];
    KEYS.forEach((key, i) => {
        const col = i % 3, row = Math.floor(i / 3);
        const k = button('Key' + key, pad, key, key === '⌫' ? T.panelLight : T.cream, { fontSize: 54, textColor: key === '⌫' ? T.ink : T.dark, radius: 24 });
        ui.anchor(k, [col / 3, 1 - (row + 1) / 4], [(col + 1) / 3, 1 - row / 4], [5, 5], [-5, -5]);
        k.onPress(() => press(key));
    });

    const hintButton = button('Hint', screen, '提示', T.sky);
    ui.anchor(hintButton, [0.875, 0.39], [0.98, 0.5]);
    const okButton = button('Ok', screen, '確定', T.yellow, { fontSize: 44 });
    ui.anchor(okButton, [0.875, 0.03], [0.98, 0.22]);
    const tip = toast(screen, [0.03, 0.03], [0.63, 0.25]);
    const result = resultPanel(screen);

    const state = { level: 0, round: [], index: 0, slips: 0, tries: 0, inputs: [], active: 0, busy: false, revealed: false, dimmed: [], solved: false };
    let answerNodes = [], figureNodes = [], blankNodes = [], choiceNodes = [];

    const current = () => state.round[state.index];

    // ── 圖 ──
    function drawFigure(spec) {
        for (const n of figureNodes) n.remove();
        figureNodes = [];
        if (!spec) return;
        const keep = n => { figureNodes.push(n); return n; };
        if (spec.kind === 'bars') {
            const count = spec.items.length;
            spec.items.forEach((item, row) => {
                const bar = keep(ui.child('Bar' + row, figure));
                const top = 1 - row / count, bottom = 1 - (row + 1) / count;
                ui.anchor(bar, [0.14, bottom], [0.86, top], [0, 8], [0, -8]);
                for (let i = 0; i < item.d; i++) {
                    const cell = ui.rounded('Cell' + i, bar, i < item.n ? T.yellow : T.panelLight, 1, 10);
                    ui.anchor(cell, [i / item.d, 0], [(i + 1) / item.d, 1], [3, 0], [-3, 0]);
                }
            });
        } else if (spec.kind === 'line') {
            const line = keep(ui.solid('Line', figure, T.ink));
            ui.anchor(line, [0.08, 0.5], [0.92, 0.5], [0, -3], [0, 3]);
            for (let i = 0; i <= spec.ticks; i++) {
                const x = 0.08 + 0.84 * i / spec.ticks;
                const end = i === 0 || i === spec.ticks;
                const tick = keep(ui.solid('Tick' + i, figure, T.ink));
                ui.place(tick, [x, 0.5], [x, 0.5], [0, 0], [end ? 6 : 4, end ? 44 : 26]);
                if (end) {
                    const label = keep(ui.text('End' + i, figure, String(i === 0 ? spec.from : spec.to), 40, T.ink));
                    ui.place(label, [x, 0.5], [x, 0.5], [0, -52], [120, 50]);
                }
            }
            const mx = 0.08 + 0.84 * spec.marker / spec.ticks;
            const dot = keep(ui.circle('Marker', figure, T.yellow));
            ui.place(dot, [mx, 0.5], [mx, 0.5], [0, 0], [26, 26]);
            const mark = keep(ui.text('Question', figure, '？', 46, T.yellow));
            ui.place(mark, [mx, 0.5], [mx, 0.5], [0, 50], [80, 56]);
        } else if (spec.kind === 'chart') {
            const L = 0.24, R = 0.78, Y0 = 0.2, Y1 = 0.97;
            for (let v = 0; v <= spec.max; v++) {
                const y = Y0 + (Y1 - Y0) * v / spec.max;
                const grid = keep(ui.solid('Grid' + v, figure, T.ink, v === 0 ? 1 : v % 2 ? 0.14 : 0.3));
                ui.anchor(grid, [L, y], [R, y], [0, -1.5], [0, 1.5]);
                if (v % 2 === 0) {
                    const n = keep(ui.text('Scale' + v, figure, String(v), 26, T.dim, { align: 'right' }));
                    ui.place(n, [L, y], [L, y], [-40, 0], [60, 30]);
                }
            }
            const unit = keep(ui.text('Unit', figure, '（人）', 24, T.dim));
            ui.place(unit, [L, Y1], [L, Y1], [-100, 0], [80, 30]);
            spec.values.forEach((value, i) => {
                const x = L + (R - L) * (i + 0.5) / spec.values.length, half = (R - L) / spec.values.length * 0.28;
                const bar = keep(ui.solid('Bar' + i, figure, [T.coral, T.yellow, T.mint, T.sky][i % 4]));
                ui.anchor(bar, [x - half, Y0], [x + half, Y0 + (Y1 - Y0) * value / spec.max]);
                const label = keep(ui.text('Label' + i, figure, spec.labels[i], 30, T.ink));
                ui.place(label, [x, Y0], [x, Y0], [0, -22], [150, 36]);
            });
        } else if (spec.kind === 'rect') {
            const k = Math.min(300 / spec.w, 118 / spec.h);
            const w = Math.max(60, spec.w * k), h = Math.max(40, spec.h * k);
            const box = keep(ui.rounded('Rect', figure, T.mint, 1, 6));
            ui.place(box, [0.5, 0.5], [0.5, 0.5], [0, -14], [w, h]);
            const wLabel = keep(ui.text('WLabel', figure, spec.wLabel || '', 32, T.ink));
            ui.place(wLabel, [0.5, 0.5], [0.5, 0.5], [0, h / 2 + 8], [260, 40]);
            const hLabel = keep(ui.text('HLabel', figure, spec.hLabel || '', 32, T.ink, { align: 'left' }));
            ui.place(hLabel, [0.5, 0.5], [0.5, 0.5], [w / 2 + 110, -14], [190, 40]);
        }
    }

    // ── 算式和選項 ──
    function blankBox(parentNode, id, w, h) {
        const box = ui.rounded('Blank' + id, parentNode, T.cream, 1, 20);
        if (w) ui.size(box, w, h);
        const text = ui.text('Text', box, '', 58, T.dark, { bestFit: [18, 58] });
        ui.inset(text, 6);
        box.onTap(() => {
            if (state.busy || state.revealed) return;
            state.active = id;
            VoiceService.playTap();
            refresh();
        });
        blankNodes[id] = { box, text };
        return box;
    }

    /** 上下的分數。上面、下面各是字或空格。 */
    function fractionNode(parentNode, top, bottom, color, w = 120, h = 190) {
        const node = ui.child('Frac', parentNode);
        ui.size(node, w, h);
        const bar = ui.solid('Bar', node, color);
        ui.anchor(bar, [0.04, 0.5], [0.96, 0.5], [0, -3], [0, 3]);
        [[top, [0.02, 0.54], [0.98, 1]], [bottom, [0.02, 0], [0.98, 0.46]]].forEach(([part, min, max]) => {
            if (part && typeof part === 'object') ui.anchor(blankBox(node, part.blank), min, max, [0, 2], [0, -2]);
            else ui.anchor(ui.text('Part', node, String(part), 62, color, { bestFit: [18, 62] }), min, max);
        });
        return node;
    }

    function buildAnswer(q) {
        for (const n of answerNodes) n.remove();
        answerNodes = [];
        blankNodes = [];
        choiceNodes = [];
        if (q.mode === 'choice') {
            q.choices.forEach((choice, i) => {
                const card = ui.rounded('Choice' + i, answerRow, T.cream, 1, 30);
                ui.size(card, 215, 200);
                ui.addShadow(card, 6);
                ui.addPulse(card, 1.05, 0.2);
                const m = FRACTION.exec(choice);
                if (m) ui.size(fractionNode(card, m[1], m[2], T.dark, 110, 170), 110, 170);
                else ui.inset(ui.text('Text', card, choice, 58, T.dark, { bestFit: [18, 58] }), 12);
                card.onTap(() => pick(i));
                choiceNodes.push(card);
                answerNodes.push(card);
            });
            return;
        }
        q.frame.forEach((part, i) => {
            let node;
            if (part && typeof part === 'object' && part.frac) node = fractionNode(answerRow, part.frac[0], part.frac[1], T.ink);
            else if (part && typeof part === 'object') node = blankBox(answerRow, part.blank, 150, 104);
            else {
                node = ui.text('Part' + i, answerRow, String(part), 58, T.ink);
                ui.size(node, textWidth(part, 58), 104);
            }
            answerNodes.push(node);
        });
    }

    function refresh() {
        const q = current();
        if (!q) return;
        blankNodes.forEach((b, id) => {
            if (!b) return;
            const shown = state.revealed || state.solved ? q.blanks[id] : state.inputs[id];
            b.text.setText(shown || '');
            b.box.setColor(state.solved ? T.mint : state.revealed ? T.sky : id === state.active ? T.yellow : T.cream);
        });
        choiceNodes.forEach((card, i) => {
            const right = i === q.answer;
            card.setColor((state.solved || state.revealed) && right ? (state.solved ? T.mint : T.sky) : T.cream);
            card.alpha = state.dimmed.includes(i) || ((state.solved || state.revealed) && !right) ? 0.3 : 1;
        });
        const fill = q.mode === 'fill';
        pad.setActive(fill && !state.revealed);
        okButton.setActive(fill || state.revealed);
        okButton.setCaption(state.revealed ? '下一題 ›' : '確定');
        hintButton.setDisabled(state.revealed || state.solved);
        head.info.setText((state.index + 1) + ' / ' + state.round.length + ' 題');
    }

    function showQuestion() {
        const q = current();
        state.tries = 0;
        state.busy = false;
        state.revealed = false;
        state.solved = false;
        state.dimmed = [];
        state.inputs = q.mode === 'fill' ? q.blanks.map(() => '') : [];
        state.active = 0;
        // 長條圖要高一點，題目那一行讓出位置
        const tall = !!q.figure && q.figure.kind === 'chart';
        ui.anchor(prompt, [0.05, tall ? 0.79 : q.figure ? 0.71 : 0.55], [0.95, 0.87]);
        ui.anchor(figure, [0.12, 0.52], [0.88, tall ? 0.78 : 0.7]);
        // 四選一沒有數字鍵，選項那一排可以放寬到提示鈕旁邊
        ui.anchor(answerRow, [0.03, 0.27], [q.mode === 'choice' ? 0.86 : 0.63, 0.5]);
        prompt.setText(keepUnits(q.prompt));
        drawFigure(q.figure);
        buildAnswer(q);
        refresh();
    }

    function startLevel(index) {
        state.level = Math.max(0, Math.min(MEASURE_LEVELS.length - 1, index | 0));
        state.round = makeRound(state.level);
        if (state.short) state.round = state.round.slice(0, state.short);
        state.index = 0;
        state.slips = 0;
        result.hide();
        tip.hush();
        head.title.setText('測量港　第 ' + (state.level + 1) + ' 關　' + MEASURE_LEVELS[state.level].title);
        showQuestion();
        if (state.level === 0) tip.say('看題目回答：有的用點的，有的用右邊的數字鍵填空格。', T.ink, 6);
    }

    function next() {
        state.index++;
        if (state.index >= state.round.length) { state.index = state.round.length - 1; finish(); return; }
        tip.hush();
        showQuestion();
    }

    function right() {
        state.busy = true;
        state.solved = true;
        VoiceService.playCorrect();
        tip.hush();
        refresh();
        screen.start(function* () {
            yield 1.0;
            next();
        });
    }

    /** 答錯一次：講提示；錯到第二次就亮答案。回傳有沒有亮答案。 */
    function slip(q) {
        state.slips++;
        state.tries++;
        VoiceService.playBloop(0.7);
        if (state.tries >= REVEAL_AFTER) {
            state.revealed = true;
            tip.say('藍色的是答案。' + q.hint + '\n看懂了就按「下一題」。', T.sky, 60);
            return true;
        }
        tip.say('再想想看：' + q.hint, T.coral, 8);
        return false;
    }

    function pick(i) {
        const q = current();
        if (state.busy || state.revealed || !q || q.mode !== 'choice' || state.dimmed.includes(i)) return;
        choiceNodes[i].pulse.play();
        if (i === q.answer) { right(); return; }
        state.dimmed.push(i);
        shake(choiceNodes[i]);
        slip(q);
        refresh();
    }

    function press(key) {
        const q = current();
        if (state.busy || state.revealed || !q || q.mode !== 'fill') return;
        let value = state.inputs[state.active] || '';
        if (key === '⌫') value = value.slice(0, -1);
        else if (key === '.') { if (value !== '' && !value.includes('.') && value.length < MAX_DIGITS - 1) value += '.'; }
        else if (value.length < MAX_DIGITS) value = value === '0' ? key : value + key;
        state.inputs[state.active] = value;
        refresh();
    }

    function submit() {
        const q = current();
        if (!q || state.busy) return;
        if (state.revealed) { next(); return; }
        if (q.mode !== 'fill') return;
        const empty = state.inputs.findIndex(v => v === '');
        if (empty >= 0) {
            state.active = empty;
            tip.say('還有空格沒填喔。', T.dim, 3);
            refresh();
            return;
        }
        const ok = checkFill(q, state.inputs);
        if (ok.every(Boolean)) { right(); return; }
        const revealed = slip(q);
        if (!revealed) {
            // 錯的那幾格晃一下、清掉，從第一個錯的開始重填
            ok.forEach((good, id) => {
                if (good) return;
                shake(blankNodes[id].box);
                state.inputs[id] = '';
            });
            state.active = ok.indexOf(false);
        }
        refresh();
    }

    function finish() {
        if (state.short) {
            // 營地訪客帶來的兩題：不記星星
            result.show({ short: true, game: 'measure', level: state.level, title: '謝謝你陪我玩！', stars: 3, detail: '這兩題是訪客帶來的，不算星星。', mapCaption: '回營地', onMap: () => nav.show('camp'), onRetry: () => startLevel(state.level), onNext: null });
            return;
        }
        const stars = measureStars(state.slips);
        Save.record('measure', state.level, stars);
        celebrate(screen, [0.5, 0.5]);
        const hasNext = state.level + 1 < MEASURE_LEVELS.length;
        result.show({
            title: stars === 3 ? '全部一次答對！' : '過關！',
            stars,
            detail: '這一關練的是「' + MEASURE_LEVELS[state.level].title + '」，一共 ' + state.round.length + ' 題。' + (state.slips ? '\n答錯和提示一共 ' + state.slips + ' 次。' : ''),
            onMap: () => nav.show('map', 'measure'),
            onRetry: () => startLevel(state.level),
            onNext: hasNext ? () => startLevel(state.level + 1) : null
        });
    }

    okButton.onPress(submit);
    hintButton.onPress(() => {
        const q = current();
        if (!q || state.busy || state.revealed) return;
        state.slips++;
        tip.say(q.hint, T.sky, 8);
    });

    // open(第幾關)；或 open({ level, short: 幾題 })＝只出前幾題、不記星星（營地的訪客）
    screen.open = arg => {
        const brief = arg && typeof arg === 'object';
        state.short = brief ? arg.short | 0 : 0;
        startLevel(brief ? arg.level : arg === undefined ? state.level : arg);
    };
    screen.onDisable(() => { result.hide(); });

    // 除錯：state；press(鍵)、pick(第幾個)、submit() 走跟手指一樣的路；solve() 把現在這一題答對
    screen.game = {
        state, current, press, pick, submit, round: MEASURE_ROUND,
        get resultOpen() { return result.open; },
        get blankNodes() { return blankNodes; },
        get choiceNodes() { return choiceNodes; },
        solve() {
            const q = current();
            if (!q || state.busy) return false;
            if (state.revealed) { submit(); return true; }
            if (q.mode === 'choice') { pick(q.answer); return true; }
            state.inputs = q.blanks.slice();
            submit();
            return true;
        }
    };
    return screen;
}
