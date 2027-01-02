// 一題一題出的遊戲共用的畫面（天平島、積木山）：上面題目、中間一張圖、下面填一個數（右邊數字鍵）或選一個。
// 用法：createQuiz(parent, nav, { id, title, levels, round(level) → 題目陣列, drawFigure(q, 節點, keep), drawChoice?(選項, 卡片) })
// 題目：{ prompt, mode: 'number'|'choice', answer, lead, unit, choices, hint }。
// 答錯沒有紅叉：晃一下、講提示；同一題錯兩次就把答案亮出來（藍色），看完按「下一題」。星星看整關錯了幾次。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, toast, shake, celebrate, resultPanel, keepUnits } from '../theme.js';
import { Save } from '../save.js';

const REVEAL_AFTER = 2;

export function quizStars(slips) {
    return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}

export function createQuiz(parent, nav, spec) {
    const screen = ui.screen('G34' + spec.id, parent);
    background(screen);
    const head = header(screen, () => nav.show('map', spec.id));
    const prompt = ui.text('Prompt', screen, '', 46, T.ink, { bestFit: [20, 46], wrap: true });
    ui.anchor(prompt, [0.04, 0.76], [0.96, 0.875]);
    const figure = ui.child('Figure', screen);

    // 填數字：左下一行「一共 [ ] 個」，右邊數字鍵
    const answerRow = ui.child('Answer', screen);
    ui.anchor(answerRow, [0.03, 0.14], [0.62, 0.3]);
    const lead = ui.text('Lead', answerRow, '', 54, T.ink, { bestFit: [20, 54], align: 'right' });
    ui.anchor(lead, [0, 0], [0.5, 1]);
    const box = ui.rounded('Box', answerRow, T.cream, 1, 22);
    ui.anchor(box, [0.53, 0.04], [0.72, 0.96]);
    const boxText = ui.text('Text', box, '', 62, T.dark, { bestFit: [20, 62] });
    ui.inset(boxText, 6);
    const unit = ui.text('Unit', answerRow, '', 54, T.ink, { bestFit: [20, 54], align: 'left' });
    ui.anchor(unit, [0.75, 0], [1, 1]);
    const pad = ui.child('Pad', screen);
    ui.anchor(pad, [0.66, 0.03], [0.86, 0.5]);
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].forEach((key, i) => {
        if (!key) return;
        const col = i % 3, row = Math.floor(i / 3);
        const k = button('Key' + key, pad, key, key === '⌫' ? T.panelLight : T.cream, { fontSize: 54, textColor: key === '⌫' ? T.ink : T.dark, radius: 24 });
        ui.anchor(k, [col / 3, 1 - (row + 1) / 4], [(col + 1) / 3, 1 - row / 4], [5, 5], [-5, -5]);
        k.onPress(() => press(key));
    });
    // 選一個：下面一排卡片
    const choiceRow = ui.child('Choices', screen);
    ui.anchor(choiceRow, [0.03, 0.03], [0.86, 0.25]);       // 上面留一條給提示，提示才不會壓到圖底下的字

    const hintButton = button('Hint', screen, '提示', T.sky);
    ui.anchor(hintButton, [0.88, 0.39], [0.98, 0.5]);
    const okButton = button('Ok', screen, '確定', T.yellow, { fontSize: 44 });
    ui.anchor(okButton, [0.88, 0.03], [0.98, 0.22]);
    const tip = toast(screen, [0.03, 0.02], [0.62, 0.13]);
    const result = resultPanel(screen);

    const state = { level: 0, round: [], index: 0, slips: 0, tries: 0, input: '', busy: false, revealed: false, dimmed: [] };
    let figureNodes = [], choiceNodes = [];
    const current = () => state.round[state.index];

    function refresh() {
        const q = current();
        if (!q) return;
        const number = q.mode === 'number';
        boxText.setText(state.revealed ? String(q.answer) : state.input);
        box.setColor(state.revealed ? T.sky : T.cream);
        okButton.setCaption(state.revealed ? '下一題' : '確定');
        okButton.setActive(number || state.revealed);
        okButton.setDisabled(number && !state.revealed && state.input === '');
        choiceNodes.forEach((node, i) => {
            node.setColor(state.revealed && i === q.answer ? T.sky : T.panelLight);
            node.alpha = state.dimmed.includes(i) ? 0.3 : 1;
        });
        head.info.setText((state.index + 1) + ' / ' + state.round.length + ' 題');
    }

    function showQuestion() {
        const q = current();
        state.tries = 0; state.input = ''; state.revealed = false; state.dimmed = []; state.busy = false;
        tip.hush();
        prompt.setText(keepUnits(q.prompt));
        for (const n of figureNodes) n.remove();
        figureNodes = [];
        for (const n of choiceNodes) n.remove();
        choiceNodes = [];
        const number = q.mode === 'number';
        ui.anchor(figure, [0.03, number ? 0.32 : 0.345], number ? [0.63, 0.75] : [0.86, 0.75]);
        spec.drawFigure(q, figure, n => { figureNodes.push(n); return n; }, number);
        answerRow.setActive(number);
        pad.setActive(number);
        choiceRow.setActive(!number);
        ui.anchor(tip, number ? [0.03, 0.02] : [0.03, 0.258], number ? [0.62, 0.13] : [0.86, 0.34]);
        if (number) {
            lead.setText(q.lead || '');
            unit.setText(q.unit || '');
        } else {
            const count = q.choices.length, pitch = 1 / count;
            q.choices.forEach((choice, i) => {
                const card = ui.rounded('Choice' + i, choiceRow, T.panelLight, 1, 28);
                ui.anchor(card, [i * pitch, 0], [(i + 1) * pitch, 1], [8, 0], [-8, 0]);
                ui.addShadow(card, 6);
                if (typeof choice === 'string') {
                    const label = ui.text('Label', card, choice, 50, T.ink, { bestFit: [18, 50] });
                    ui.inset(label, 12);
                } else spec.drawChoice(choice, card);
                card.onTap(() => pick(i));
                choiceNodes.push(card);
            });
        }
        refresh();
    }

    function wrong(node) {
        state.slips++;
        state.tries++;
        VoiceService.playBloop(0.7);
        shake(node);
        const q = current();
        if (state.tries >= REVEAL_AFTER) {
            state.revealed = true;
            tip.say('答案是藍色的那一個。' + (q.hint || ''), T.sky, 9);
        } else tip.say(q.hint || '再想想看。', T.yellow, 6);
        refresh();
    }

    function right() {
        state.busy = true;
        VoiceService.playCorrect();
        celebrate(screen, [0.4, 0.5]);
        screen.start(function* () { yield 0.8; next(); });
    }

    function next() {
        if (state.index + 1 < state.round.length) { state.index++; showQuestion(); return; }
        if (state.short) {
            // 營地訪客帶來的兩題：不記星星
            state.busy = false;
            result.show({ short: true, game: spec.id, level: state.level, title: '謝謝你陪我玩！', stars: 3, detail: '這兩題是訪客帶來的，不算星星。', mapCaption: '回營地', onMap: () => nav.show('camp'), onRetry: () => startLevel(state.level), onNext: null });
            return;
        }
        const stars = quizStars(state.slips);
        Save.record(spec.id, state.level, stars);
        const hasNext = state.level + 1 < spec.levels.length;
        state.busy = false;
        result.show({
            title: stars === 3 ? '全部一次答對！' : '過關！',
            stars,
            detail: state.slips === 0 ? state.round.length + ' 題都沒有答錯。' : '答錯了 ' + state.slips + ' 次，再玩一次可以拿更多星星。',
            onMap: () => nav.show('map', spec.id),
            onRetry: () => startLevel(state.level),
            onNext: hasNext ? () => startLevel(state.level + 1) : null
        });
    }

    function press(key) {
        const q = current();
        if (state.busy || state.revealed || !q || q.mode !== 'number') return;
        if (key === '⌫') state.input = state.input.slice(0, -1);
        else if (state.input.length < 3) state.input = (state.input === '0' ? '' : state.input) + key;
        refresh();
    }
    function submit() {
        const q = current();
        if (state.busy || !q) return;
        if (state.revealed) { next(); return; }
        if (q.mode !== 'number' || state.input === '') return;
        if (Number(state.input) === q.answer) right();
        else { state.input = ''; wrong(box); }
    }
    function pick(i) {
        const q = current();
        if (state.busy || state.revealed || !q || q.mode !== 'choice' || state.dimmed.includes(i)) return;
        VoiceService.playTap();
        if (i === q.answer) { right(); return; }
        state.dimmed.push(i);
        wrong(choiceNodes[i]);
    }
    okButton.onPress(submit);
    hintButton.onPress(() => { const q = current(); if (q && !state.busy) tip.say(q.hint || '慢慢看圖。', T.yellow, 7); });

    function startLevel(index) {
        state.level = Math.max(0, Math.min(spec.levels.length - 1, index | 0));
        state.round = spec.round(state.level);
        if (state.short) state.round = state.round.slice(0, state.short);
        state.index = 0;
        state.slips = 0;
        result.hide();
        head.title.setText(spec.title + '　第 ' + (state.level + 1) + ' 關　' + spec.levels[state.level].title);
        showQuestion();
    }

    // open(第幾關)；或 open({ level, short: 幾題 })＝只出前幾題、不記星星（營地的訪客）
    screen.open = arg => {
        const brief = arg && typeof arg === 'object';
        state.short = brief ? arg.short | 0 : 0;
        startLevel(brief ? arg.level : arg === undefined ? state.level : arg);
    };
    screen.onDisable(() => { result.hide(); state.busy = false; });

    // 除錯：state、current()；press／submit／pick 走跟手指一樣的路；solve() 把這一題答對
    screen.game = {
        state, current, press, submit, pick,
        solve() {
            const q = current();
            if (!q || state.busy) return;
            if (state.revealed) { next(); return; }
            if (q.mode === 'choice') pick(q.answer);
            else { state.input = String(q.answer); submit(); }
        },
        get resultOpen() { return result.open; },
        get choiceNodes() { return choiceNodes; },
        get figureNodes() { return figureNodes; }
    };
    return screen;
}
