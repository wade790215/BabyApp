// 這週的生字：大人輸入學校這週教的字和詞，小孩練習「這個詞缺的是哪個字」。
// 規則在 games/weekwords.js。輸入用的是蓋在畫布上面的一個網頁輸入框（畫布裡沒辦法叫出注音輸入法）。
// 字存在這台裝置（babyapp.g34.words，存的是大人打的原文），不上傳。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { prefs } from '../../../core/settings.js';
import { Daily } from '../daily.js';
import { T, background, button, header, toast, shake, celebrate, resultPanel } from '../theme.js';
import { GLYPH_LEVELS } from '../games/glyphdata.js';
import { mountLayer } from '../textlayer.js';
import { parseWords, buildQuestion, weekStars, WEEK_MAX } from '../games/weekwords.js';

const KEY = 'babyapp.g34.words';
const TABLE = [];
for (const level of GLYPH_LEVELS) for (const item of level.items) TABLE.push(item);

const EXAMPLE = '晴 晴天 出太陽、沒有雲\n清 清水\n蝴蝶';

export function create(parent, nav) {
    const screen = ui.screen('G34Words', parent);
    background(screen);
    const head = header(screen, () => (state.mode === 'quiz' ? showMenu() : nav.show('hub')));

    // ----- 進來先看到的那一頁 -----
    const menu = ui.stretch(ui.child('Menu', screen));
    const summary = ui.text('Summary', menu, '', 44, T.ink, { bestFit: [18, 44], wrap: true });
    ui.anchor(summary, [0.1, 0.52], [0.9, 0.84]);
    const start = button('Start', menu, '開始練習 ▶', T.yellow, { fontSize: 48 });
    ui.anchor(start, [0.32, 0.32], [0.68, 0.48]);
    const edit = button('Edit', menu, '輸入這週的生字', T.panelLight, { textColor: T.ink });
    ui.anchor(edit, [0.32, 0.14], [0.68, 0.27]);
    const note = ui.text('Note', menu, '字只存在這台裝置上。', 28, T.dim, { bestFit: [14, 28] });
    ui.anchor(note, [0.1, 0.04], [0.9, 0.11]);

    // ----- 練習 -----
    const quiz = ui.stretch(ui.child('Quiz', screen));
    const clueBox = ui.rounded('Clue', quiz, T.panel, 1, 44);
    ui.anchor(clueBox, [0.2, 0.56], [0.8, 0.86]);
    const clueText = ui.text('Word', clueBox, '', 130, T.ink, { bestFit: [36, 130] });
    ui.anchor(clueText, [0.04, 0.3], [0.96, 0.98]);
    const hintText = ui.text('Meaning', clueBox, '', 34, T.dim, { bestFit: [14, 34] });
    ui.anchor(hintText, [0.04, 0.04], [0.96, 0.3]);
    const choicesRow = ui.child('Choices', quiz);
    ui.anchor(choicesRow, [0.1, 0.2], [0.9, 0.5]);
    ui.evenStrip(choicesRow, true, 30, 60);
    const tip = toast(quiz, [0.1, 0.03], [0.9, 0.15]);
    const result = resultPanel(screen);

    const state = { mode: 'menu', items: [], problems: [], order: [], index: 0, question: null, slips: 0, missed: [], busy: false, wrong: [] };
    let choiceNodes = [];

    function load() {
        const parsed = parseWords(prefs.getString(KEY, ''));
        state.items = parsed.items;
        state.problems = parsed.problems;
    }

    function showMenu() {
        state.mode = 'menu';
        closeEditor();
        result.hide();
        load();
        menu.setActive(true);
        quiz.setActive(false);
        head.title.setText('這週的生字');
        head.info.setText(state.items.length ? state.items.length + ' 個字' : '');
        start.setActive(state.items.length > 0);
        edit.setCaption(state.items.length ? '修改這週的生字' : '輸入這週的生字');
        if (state.items.length === 0) {
            summary.setText('還沒有生字。\n請大人把學校這週教的字和詞打進來，這裡就會變成練習題。');
        } else {
            summary.setText('這週要練習的字：\n' + state.items.map(i => i.ch).join('　')
                + (state.problems.length ? '\n（有 ' + state.problems.length + ' 行沒有收，按「修改」看原因）' : ''));
        }
    }

    function render() {
        for (const n of choiceNodes) n.remove();
        const q = state.question;
        choiceNodes = q.choices.map(ch => {
            const off = state.wrong.includes(ch);
            const node = ui.rounded('Choice' + ch, choicesRow, T.cream, 1, 40);
            ui.size(node, 200, 200);
            const text = ui.text('Text', node, ch, 130, T.dark, { bestFit: [36, 130] });
            ui.inset(text, 14);
            if (off) node.alpha = 0.3;
            else { ui.addShadow(node, 8); node.onTap(() => pick(ch)); }
            node.choice = ch;
            return node;
        });
        clueText.setText(q.clue);
        clueText.setColor(T.ink);
        hintText.setText(q.hint || '缺的是哪一個字？');
        head.title.setText('這週的生字');
        head.info.setText((state.index + 1) + ' / ' + state.order.length);
    }

    function ask() {
        state.wrong = [];
        state.busy = false;
        state.question = buildQuestion(state.order[state.index], state.items, TABLE);
        render();
    }

    function startQuiz() {
        load();
        if (state.items.length === 0) return;
        state.mode = 'quiz';
        state.order = rt.shuffle(state.items.slice());
        state.index = 0;
        state.slips = 0;
        state.missed = [];
        menu.setActive(false);
        quiz.setActive(true);
        tip.hush();
        ask();
    }

    function pick(ch) {
        if (state.busy || state.mode !== 'quiz') return;
        const q = state.question, item = state.order[state.index];
        if (ch !== q.answer) {
            // 選到別的字：那個字淡掉，再選一次。不出錯誤音，只講它不是
            state.slips++;
            if (!state.missed.includes(item.ch)) state.missed.push(item.ch);
            state.wrong.push(ch);
            VoiceService.playBloop(0.7);
            tip.say('「' + q.clue.split('＿').join(ch) + '」怪怪的，再看一次。', T.coral, 3);
            const node = choiceNodes.find(n => n.choice === ch);
            if (node) shake(node);
            screen.start(function* () { yield 0.4; if (state.mode === 'quiz' && !state.busy) render(); });
            return;
        }
        state.busy = true;
        tip.hush();
        VoiceService.playCorrect();
        clueText.setText(item.word);
        clueText.setColor(T.mint);
        const node = choiceNodes.find(n => n.choice === ch);
        if (node) node.setColor(T.mint);
        screen.start(function* () {
            yield 1.1;
            if (state.mode !== 'quiz') return;
            state.index++;
            if (state.index < state.order.length) { ask(); return; }
            const stars = weekStars(state.slips);
            celebrate(screen, [0.5, 0.5]);
            const fromCamp = !!(Daily.mission && Daily.mission.kind === 'words');
            if (fromCamp) { Daily.note('words', ''); Daily.mission = null; }
            result.show({
                title: stars === 3 ? '全部都對！' : '練習完了！',
                stars,
                detail: state.missed.length ? '可以再多看幾次的字：' + state.missed.join('、') : state.order.length + ' 個字一次就選對。',
                mapCaption: fromCamp ? '回營地' : '回去',
                onMap: fromCamp ? () => nav.show('camp') : showMenu,
                onRetry: startQuiz,
                onNext: null
            });
        });
    }

    // ----- 輸入框（網頁的，不是畫布裡的） -----
    let editor = null;
    function closeEditor() {
        if (editor) { editor.remove(); editor = null; }
    }
    function openEditor() {
        closeEditor();
        const el = (tag, css, text) => {
            const node = document.createElement(tag);
            node.style.cssText = css;
            if (text) node.textContent = text;
            return node;
        };
        const font = 'font-family: system-ui, "PingFang TC", "Microsoft JhengHei", sans-serif;';
        editor = el('div', 'position:fixed;inset:0;z-index:10;background:rgba(10,14,28,.82);display:flex;align-items:center;justify-content:center;touch-action:auto;');
        const box = el('div', 'width:min(92vw,640px);max-height:96%;background:#2A3760;border-radius:28px;padding:22px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;color:#fff;' + font);
        box.appendChild(el('div', 'font-size:24px;font-weight:700;', '這週的生字'));
        box.appendChild(el('div', 'font-size:17px;line-height:1.6;color:#A9B4D6;white-space:pre-line;',
            '一行一個：字　詞　意思（意思可以不寫），用空白隔開。只寫一個詞就是考第一個字。最多 ' + WEEK_MAX + ' 個。'));
        const area = el('textarea', 'flex:1 1 38vh;min-height:4.4em;font-size:22px;line-height:1.6;padding:12px;border-radius:16px;border:none;outline:none;resize:none;background:#FFF3D6;color:#141B30;-webkit-user-select:text;user-select:text;touch-action:auto;' + font);
        area.value = prefs.getString(KEY, '');
        area.placeholder = EXAMPLE;
        area.setAttribute('autocapitalize', 'off');
        area.setAttribute('spellcheck', 'false');
        box.appendChild(area);
        const problems = el('div', 'font-size:17px;line-height:1.5;color:#FF7B6B;white-space:pre-line;min-height:1em;');
        box.appendChild(problems);
        const row = el('div', 'display:flex;gap:12px;justify-content:flex-end;');
        const buttonCss = 'font-size:20px;font-weight:700;padding:12px 26px;border:none;border-radius:16px;cursor:pointer;' + font;
        const cancel = el('button', buttonCss + 'background:#3B4C80;color:#fff;', '取消');
        const save = el('button', buttonCss + 'background:#FFD166;color:#141B30;', '存起來');
        row.appendChild(cancel);
        row.appendChild(save);
        box.appendChild(row);
        editor.appendChild(box);
        mountLayer(editor);
        const preview = () => {
            const parsed = parseWords(area.value);
            problems.style.color = parsed.problems.length ? '#FF7B6B' : '#5ED6A8';
            problems.textContent = parsed.problems.length ? parsed.problems.slice(0, 4).join('\n') : (parsed.items.length ? '會收 ' + parsed.items.length + ' 個字：' + parsed.items.map(i => i.ch).join(' ') : '');
        };
        area.addEventListener('input', preview);
        preview();
        cancel.addEventListener('click', () => { closeEditor(); });
        save.addEventListener('click', () => {
            const text = area.value.trim();
            if (text) prefs.set(KEY, text); else prefs.remove(KEY);
            closeEditor();
            showMenu();
        });
        screen.editor = { area, save, cancel, problems };
    }

    start.onPress(startQuiz);
    edit.onPress(openEditor);

    screen.open = () => showMenu();
    screen.onDisable(() => { closeEditor(); result.hide(); });

    // 除錯：state；setWords(文字) 直接存；start()、pick(字) 走跟手指一樣的路；answer() 現在這一題的答案
    screen.game = {
        state,
        setWords(text) { if (text) prefs.set(KEY, text); else prefs.remove(KEY); showMenu(); },
        start: startQuiz, pick, openEditor, closeEditor,
        answer: () => (state.question ? state.question.answer : null),
        get choiceNodes() { return choiceNodes; },
        get editorOpen() { return !!editor; },
        get resultOpen() { return result.open; }
    };
    return screen;
}
