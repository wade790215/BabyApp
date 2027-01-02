// 說說看（英語跟讀）的畫面。句子和比對在 speaklogic.js。
// 一句一句來：上面英文（一個字一塊）、下面中文意思。「聽」用平板自己的語音唸（speechSynthesis，不用聲音檔、不連外面）；
// 「我來說」打開平板的語音辨識（SpeechRecognition），聽到的字變綠、沒聽到的變橘，八成的字有聽到就過。
// 平板沒有語音辨識的時候（或是不給麥克風）：改成自己唸、自己按「我唸了」，不判對錯。
// 錄到的聲音不存、這個畫面自己不傳到任何地方（語音辨識是系統的功能，怎麼處理聲音看平板的設定）。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, toast, celebrate, resultPanel } from '../theme.js';
import { SPEAK_LEVELS, SPEAK_SKIP_AFTER, displayWords, bestMatch, speakStars } from './speaklogic.js';
import { Save } from '../save.js';

const Recognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

function wordWidth(s, size) {
    return Math.max(size * 0.7, s.length * size * 0.56 + 14);
}

export function create(parent, nav) {
    const screen = ui.screen('G34Speak', parent);
    background(screen);
    const head = header(screen, () => nav.show('map', 'speak'));

    const card = ui.rounded('Card', screen, T.panel, 1, 44);
    ui.anchor(card, [0.05, 0.42], [0.95, 0.85]);
    const wordsRow = ui.child('Words', card);
    ui.anchor(wordsRow, [0.03, 0.42], [0.97, 0.92]);
    ui.evenStrip(wordsRow, true, 10, 26, 6);
    const meaning = ui.text('Meaning', card, '', 46, T.dim, { bestFit: [18, 46] });
    ui.anchor(meaning, [0.04, 0.2], [0.96, 0.42]);
    const heardText = ui.text('Heard', card, '', 32, T.dim, { bestFit: [14, 32] });
    ui.anchor(heardText, [0.04, 0.03], [0.96, 0.19]);

    const listenButton = button('Listen', screen, '聽一次 ▶', T.sky, { fontSize: 42 });
    ui.anchor(listenButton, [0.05, 0.2], [0.25, 0.37]);
    const slowButton = button('Slow', screen, '慢慢唸', T.panelLight, { fontSize: 38, textColor: T.ink });
    ui.anchor(slowButton, [0.27, 0.2], [0.42, 0.37]);
    const talkButton = button('Talk', screen, '我來說 ●', T.yellow, { fontSize: 46 });
    ui.anchor(talkButton, [0.45, 0.2], [0.72, 0.37]);
    const nextButton = button('Next', screen, '下一句 ›', T.mint, { fontSize: 42 });
    ui.anchor(nextButton, [0.75, 0.2], [0.95, 0.37]);
    const tip = toast(screen, [0.05, 0.03], [0.95, 0.17]);
    const result = resultPanel(screen);

    // canHear：這台有沒有語音辨識（沒有，或試了不給用，就改成自己按「我唸了」）
    const state = { level: 0, index: 0, tries: 0, misses: 0, skips: 0, passed: false, listening: false, busy: false, canHear: !!Recognition, last: null };
    let wordNodes = [];
    let recognizer = null;
    const current = () => SPEAK_LEVELS[state.level].items[state.index];

    function say(rate) {
        if (!synth) { tip.say('這台平板不會唸英文，請大人幫忙唸一次。', T.dim, 4); return; }
        try {
            synth.cancel();
            const u = new SpeechSynthesisUtterance(current().en);
            u.lang = 'en-US';
            u.rate = rate;
            const voice = synth.getVoices().find(v => /^en[-_]US/i.test(v.lang)) || synth.getVoices().find(v => /^en/i.test(v.lang));
            if (voice) u.voice = voice;
            synth.speak(u);
        } catch (e) { /* 唸不出來就算了 */ }
    }

    function refresh() {
        const total = SPEAK_LEVELS[state.level].items.length;
        head.info.setText((state.index + 1) + ' / ' + total + ' 句');
        talkButton.setCaption(state.listening ? '在聽…' : state.canHear ? '我來說 ●' : '我唸了 ✓');
        talkButton.setFace(state.listening ? T.coral : T.yellow);
        const canSkip = state.tries >= SPEAK_SKIP_AFTER;
        nextButton.setCaption(state.passed ? '下一句 ›' : '先跳過');
        nextButton.setActive(state.passed || canSkip);
        nextButton.setFace(state.passed ? T.mint : T.panelLight, state.passed ? T.dark : T.ink);
    }

    function showSentence() {
        const item = current();
        state.tries = 0; state.passed = false; state.listening = false; state.busy = false; state.last = null;
        for (const n of wordNodes) n.box.remove();
        wordNodes = [];
        const shown = displayWords(item.en);
        const size = shown.join(' ').length > 20 ? 62 : 78;
        shown.forEach((w, i) => {
            const box = ui.rounded('Word' + i, wordsRow, T.panelLight, 1, 20);
            ui.size(box, wordWidth(w, size), size * 1.5);
            const text = ui.text('Text', box, w, size, T.ink, { bestFit: [20, size] });
            ui.inset(text, 4);
            wordNodes.push({ box, text });
        });
        wordsRow._childrenChanged();
        meaning.setText(item.zh);
        heardText.setText('');
        tip.hush();
        refresh();
        say(0.9);
    }

    /** 拿到一次辨識結果（alternatives：幾種可能聽到的字）。除錯也從這裡進。 */
    function heard(alternatives) {
        state.listening = false;
        const match = bestMatch(current().en, alternatives);
        state.last = match;
        state.tries++;
        match.words.forEach((w, i) => {
            wordNodes[i].box.setColor(w.ok ? T.mint : T.coral);
            wordNodes[i].text.setColor(T.dark);
        });
        heardText.setText(match.heard ? '平板聽到的是：' + match.heard : '');
        if (match.pass) {
            if (!state.passed) { VoiceService.playCorrect(); celebrate(screen, [0.5, 0.6]); }
            state.passed = true;
            tip.say(match.score === 1 ? '每個字都聽得很清楚！' : '聽懂了！橘色的字可以再唸清楚一點。', T.mint, 5);
        } else {
            if (!state.passed) state.misses++;      // 已經過了還想再唸幾次：多練習不扣星星
            VoiceService.playBloop(0.8);
            const missing = match.words.filter(w => !w.ok).map(w => w.text.replace(/[.,!?]/g, '')).join('、');
            tip.say('橘色的字沒聽清楚：' + missing + '。按「慢慢唸」聽一次，再說說看。', T.yellow, 7);
        }
        refresh();
    }

    function talk() {
        if (state.busy) return;
        if (!state.canHear) {       // 沒有語音辨識：自己唸、自己說唸好了
            state.tries++;
            state.passed = true;
            wordNodes.forEach(n => { n.box.setColor(T.mint); n.text.setColor(T.dark); });
            VoiceService.playCorrect();
            tip.say('唸得好！（這台平板沒有辦法聽，請旁邊的人幫忙聽聽看。）', T.mint, 5);
            refresh();
            return;
        }
        if (state.listening) { try { recognizer.stop(); } catch (e) { /* 已經停了 */ } return; }
        if (synth) synth.cancel();
        let got = false;
        try {
            recognizer = new Recognition();
            recognizer.lang = 'en-US';
            recognizer.interimResults = false;
            recognizer.maxAlternatives = 5;
            recognizer.onresult = e => {
                got = true;
                const list = [];
                for (let i = 0; i < e.results[0].length; i++) list.push(e.results[0][i].transcript);
                heard(list);
            };
            recognizer.onerror = e => {
                got = true;
                state.listening = false;
                if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
                    state.canHear = false;
                    tip.say('平板沒有開麥克風或語音辨識。先自己唸，唸完按「我唸了」。', T.dim, 6);
                } else if (e.error === 'no-speech') tip.say('沒有聽到聲音。按「我來說」之後，靠近平板大聲一點。', T.yellow, 5);
                else tip.say('這次沒聽成功，再按一次「我來說」。', T.yellow, 4);
                refresh();
            };
            recognizer.onend = () => {
                if (!got) { state.listening = false; tip.say('沒有聽到聲音，再試一次。', T.yellow, 4); refresh(); }
            };
            recognizer.start();
            state.listening = true;
            tip.say('請說：' + current().en, T.ink, 6);
        } catch (e) {
            state.canHear = false;
            state.listening = false;
            tip.say('這台平板沒有辦法聽。先自己唸，唸完按「我唸了」。', T.dim, 6);
        }
        refresh();
    }

    function next() {
        if (state.busy || state.listening) return;
        if (!state.passed) {
            if (state.tries < SPEAK_SKIP_AFTER) return;
            state.skips++;
        }
        const items = SPEAK_LEVELS[state.level].items;
        if (state.index + 1 < items.length) { state.index++; showSentence(); return; }
        const stars = speakStars(state.misses, state.skips);
        Save.record('speak', state.level, stars);
        const hasNext = state.level + 1 < SPEAK_LEVELS.length;
        result.show({
            title: stars === 3 ? '說得好清楚！' : '全部唸完了！',
            stars,
            detail: state.skips > 0 ? '跳過了 ' + state.skips + ' 句，下次再挑戰。' : '這 ' + items.length + ' 句，今天找機會真的用一次吧！',
            onMap: () => nav.show('map', 'speak'),
            onRetry: () => startLevel(state.level),
            onNext: hasNext ? () => startLevel(state.level + 1) : null
        });
    }

    listenButton.onPress(() => say(0.9));
    slowButton.onPress(() => say(0.55));
    talkButton.onPress(talk);
    nextButton.onPress(next);

    function startLevel(index) {
        state.level = Math.max(0, Math.min(SPEAK_LEVELS.length - 1, index | 0));
        state.index = 0; state.misses = 0; state.skips = 0;
        result.hide();
        head.title.setText('說說看　第 ' + (state.level + 1) + ' 關　' + SPEAK_LEVELS[state.level].title);
        showSentence();
    }

    screen.open = index => startLevel(index === undefined ? state.level : index);
    screen.onDisable(() => {
        result.hide();
        state.busy = false;
        if (synth) synth.cancel();
        if (recognizer && state.listening) { try { recognizer.abort(); } catch (e) { /* 已經停了 */ } }
        state.listening = false;
    });

    // 除錯：state、current()；hear('聽到的字') 假裝平板聽到這句；talk()／next() 走跟手指一樣的路
    screen.game = {
        state, current, talk, next, say,
        hear: text => heard(Array.isArray(text) ? text : [text]),
        get wordNodes() { return wordNodes; },
        get resultOpen() { return result.open; }
    };
    return screen;
}
