// 試聽頁的「曲子試聽」（2026-12-31，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 4.3 第 4 步）：大人聽曲譜抄得對不對。
// 上方列右邊一顆鈕，按了開一張蓋住整頁的面板（試聽頁本身已經排滿了）。一首都看不到時什麼都不建，回 null。
// 邏輯在 music/songtrial.js；這裡只有畫面，而且什麼都不存。
//
//   const songs = addSongTrial(screen, { voices, onOpen, draft })
//     voices()   → { piano, clarinet }（試聽頁自己的那兩個 createVoice；沒有 Web Audio 時是 null）
//     onOpen()   面板打開時叫：試聽頁把還在響的示範收掉
//     draft      不給就用 Daily.draft（網址有 ?draft 或 ?debug）
//   songs.button   上方列那顆鈕（交給試聽頁的版面檢查）
//   songs.close()  關面板、停掉；試聽頁離開時叫
//   songs.debug    掛在 __g34.screens.soundlab.game.songs
import * as ui from '../../../core/ui.js';
import { T, button, sheet } from '../theme.js';
import { Daily } from '../daily.js';
import { muteLine } from './instrumentui.js';
import { SONGS } from '../music/songdata.js';
import { TEMPO_STEPS } from '../music/player.js';
import { trialList, clarinetNote, createSongTrial } from '../music/songtrial.js';

const PER_PAGE = 5;          // 一頁幾首；超過就有上一頁、下一頁
const PER_ROW = 5;           // 分段的鈕一排幾顆
const ROW_FACE = 0x324170;   // 沒選到的那幾列（選到的是 T.panelLight）
const TAG = { piano: 'song', clarinet: 'breath' };

export function addSongTrial(screen, ctx) {
    const list = trialList(SONGS, ctx.draft === undefined ? Daily.draft : ctx.draft);
    if (!list.length) return null;

    const voiceOf = kind => { const v = ctx.voices(); return v ? v[kind] : null; };
    const trial = createSongTrial(list, {
        now: () => performance.now(),
        noteOn(sound, kind) { const v = voiceOf(kind); if (v) v.noteOn(TAG[kind], sound, 1); },
        noteOff(kind) { const v = voiceOf(kind); if (v) v.noteOff(TAG[kind]); },
        onChange: () => refresh()
    });

    const buttons = {}, actions = {}, off = {}, texts = {};
    const add = (name, node, min, max, fn) => {
        ui.anchor(node, min, max);
        node.onPress(fn);
        buttons[name] = node;
        actions[name] = fn;
        return node;
    };
    const setOff = (name, value) => { off[name] = value; buttons[name].setDisabled(value); };
    /** 一排互斥的鈕：選到的是黃的。 */
    const pick = (name, on) => buttons[name].setFace(on ? T.yellow : T.panelLight, on ? T.dark : T.ink);

    // 上方列的鈕（面板外面）
    const open = button('SongTrialOpen', screen, '曲子試聽', T.yellow, { fontSize: 34, radius: 20 });
    ui.anchor(open, [0.82, 0.925], [0.99, 0.99]);
    const show = () => { if (ctx.onOpen) ctx.onOpen(); page = 0; box.show(); trial.reset(); };
    open.onPress(show);

    const box = sheet(screen, 'SongTrial', [0.02, 0.02], [0.98, 0.915]);
    const panel = box.panel;
    const small = (name, caption) => button(name, panel, caption, T.panelLight, { quiet: true, fontSize: 32, textColor: T.ink, radius: 18 });
    const line = (name, parent, content, size, color, min, max, options) => {
        const t = ui.text(name, parent, content, size, color, Object.assign({ bestFit: [12, size], align: 'left' }, options));
        ui.anchor(t, min, max);
        if (parent === panel) texts[name] = t;
        return t;
    };
    line('Head', panel, '曲子試聽（給大人核對曲譜）', 38, T.yellow, [0.02, 0.9], [0.46, 0.985]);
    texts.MuteNote = muteLine(panel, [0.48, 0.9], [0.92, 0.985]);

    // ----- 左邊：曲子 -----
    let page = 0;
    const pages = Math.ceil(list.length / PER_PAGE), rows = [];
    for (let i = 0; i < Math.min(PER_PAGE, list.length); i++) {
        const top = 0.88 - i * 0.155;
        const row = ui.rounded('Row' + i, panel, ROW_FACE, 1, 24);
        ui.anchor(row, [0.02, top - 0.145], [0.6, top]);
        const play = add('Play' + i, button('Play' + i, row, '播放', T.mint, { quiet: true, fontSize: 34, radius: 18 }), [0.015, 0.13], [0.17, 0.87],
            () => trial.playSong(list[page * PER_PAGE + i].id));
        rows.push({
            row, play,
            title: line('Title', row, '', 36, T.ink, [0.19, 0.65], [0.98, 0.97]),
            about: line('About', row, '', 26, T.dim, [0.19, 0.42], [0.98, 0.65]),
            caveat: line('Caveat', row, '', 20, T.orange, [0.19, 0.03], [0.98, 0.41], { wrap: true, bestFit: [10, 20] })
        });
    }
    if (pages > 1) {
        const turn = d => () => { page = Math.max(0, Math.min(pages - 1, page + d)); refresh(); };
        add('Prev', small('Prev', '‹ 上一頁'), [0.02, 0.02], [0.18, 0.09], turn(-1));
        add('Next', small('Next', '下一頁 ›'), [0.44, 0.02], [0.6, 0.09], turn(1));
        line('Page', panel, '', 28, T.dim, [0.2, 0.02], [0.42, 0.09], { align: 'center' });
    }

    // ----- 右邊：現在這一首 -----
    line('Now', panel, '', 36, T.yellow, [0.63, 0.81], [0.92, 0.875]);
    line('Measure', panel, '', 48, T.ink, [0.63, 0.72], [0.98, 0.805]);
    line('State', panel, '', 26, T.dim, [0.63, 0.675], [0.98, 0.715]);
    line('Moved', panel, '', 20, T.orange, [0.63, 0.575], [0.98, 0.67], { wrap: true });       // 從哪個調移過來（songdata.js 的 moved）
    line('TempoHead', panel, '', 26, T.dim, [0.63, 0.53], [0.98, 0.57]);
    const cell = (i, count, y0, y1) => [[0.63 + 0.35 * i / count + 0.004, y0], [0.63 + 0.35 * (i + 1) / count - 0.004, y1]];
    TEMPO_STEPS.forEach((p, i) => {
        const at = cell(i, TEMPO_STEPS.length, 0.44, 0.525);
        add('Tempo' + p, small('Tempo' + p, p + '%'), at[0], at[1], () => trial.setTempo(p));
    });
    line('PartHead', panel, '', 26, T.dim, [0.63, 0.395], [0.98, 0.435]);
    const most = Math.max.apply(null, list.map(x => x.parts.length));
    for (let k = 0; k <= most; k++) add('Part' + k, small('Part' + k, k ? '第 ' + k + ' 段' : '整首'), [0.63, 0.3], [0.7, 0.4], () => trial.playPart(k));
    [['piano', '鋼琴'], ['clarinet', '單簧管']].forEach(([kind, caption], i) => {
        const at = cell(i, 2, 0.15, 0.228);
        add(kind, small(kind, caption), at[0], at[1], () => trial.setInstrument(kind));
    });
    line('ClarinetNote', panel, '', 20, T.orange, [0.63, 0.098], [0.98, 0.144], { wrap: true });      // 選單簧管時才有字
    add('Stop', button('Stop', panel, '停', T.coral, { quiet: true, fontSize: 36, radius: 18 }), [0.634, 0.02], [0.976, 0.092], () => trial.stop());

    /** 分段的鈕跟著現在這一首：只有一段的只剩「整首」；放不下一排就排兩排。 */
    function placeParts(count) {
        const lines = Math.ceil(count / PER_ROW), h = 0.155 / Math.max(2, lines);
        for (let k = 0; k <= most; k++) {
            const node = buttons['Part' + k];
            node.setActive(k < count);
            if (k >= count) continue;
            const top = 0.39 - Math.floor(k / PER_ROW) * h, at = cell(k % PER_ROW, PER_ROW, top - h + 0.008, top);
            ui.anchor(node, at[0], at[1]);
        }
    }

    let measureShown = '';
    function showMeasure() {
        const it = trial.item, part = trial.part ? it.parts[trial.part - 1] : null;
        const text = (trial.playing ? '第 ' + trial.measure + ' 小節' : '－') + '／共 ' + it.measures + ' 小節' + (part ? '（這一段 ' + part.from + '～' + part.to + '）' : '');
        if (text === measureShown) return;
        measureShown = text;
        texts.Measure.setText(text);
    }
    function refresh() {
        const it = trial.item, playing = trial.playing;
        rows.forEach((r, i) => {
            const x = list[page * PER_PAGE + i];
            r.row.setActive(!!x);
            if (!x) return;
            const on = x === it && playing;
            r.row.setColor(x === it ? T.panelLight : ROW_FACE);
            r.play.setCaption(on ? '停' : '播放');
            r.play.setFace(on ? T.coral : T.mint);
            r.title.setText(x.title + (x.unheard ? '（草稿）' : ''));
            r.about.setText(x.composer + '，' + x.measures + ' 小節');
            r.caveat.setText(x.caveat);
        });
        if (pages > 1) {
            texts.Page.setText((page + 1) + '／' + pages);
            setOff('Prev', page === 0);
            setOff('Next', page === pages - 1);
        }
        texts.Now.setText(it.title);
        texts.State.setText(!ctx.voices() ? '這台沒有 Web Audio，出不了聲' : playing ? '正在播' : trial.finished ? '播完了' : '按左邊的「播放」');
        texts.Moved.setText(it.moved);
        texts.ClarinetNote.setText(trial.instrument === 'clarinet' ? clarinetNote(it) : '');
        texts.TempoHead.setText('速度（100% 是一分鐘 ' + it.song.bpm + ' 拍）');
        TEMPO_STEPS.forEach(p => pick('Tempo' + p, p === trial.tempo));
        texts.PartHead.setText('播哪一段');
        placeParts(it.parts.length > 1 ? it.parts.length + 1 : 1);
        for (let k = 0; k <= most; k++) pick('Part' + k, k === trial.part);
        pick('piano', trial.instrument === 'piano');
        pick('clarinet', trial.instrument === 'clarinet');
        setOff('clarinet', !it.clarinet);
        setOff('Stop', !playing);
        showMeasure();
    }

    // ----- 開著的時候才走、才聽；關掉、離開畫面、切到背景都停 -----
    const node = box.node;
    const onHidden = () => { if (document.visibilityState === 'hidden') trial.stop(); };
    const onPageHide = () => { trial.stop(); };
    node.onUpdate(() => { trial.tick(); showMeasure(); });
    node.onEnable(() => {
        document.addEventListener('visibilitychange', onHidden);
        window.addEventListener('pagehide', onPageHide);
    });
    node.onDisable(() => {
        document.removeEventListener('visibilitychange', onHidden);
        window.removeEventListener('pagehide', onPageHide);
        trial.stop();
    });
    refresh();

    // ----- 除錯 -----
    function boxOf(n) {
        const r = n.rect, a = n.toWorld(r.xMin, r.yMin), b = n.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    }
    /** 面板裡看得到的鈕、右邊的字、每一列：都在面板裡、互相不疊、沒有太小。面板沒開就說沒開。 */
    function layout() {
        const problems = [], boxes = {};
        if (!box.open) return { problems: ['曲子試聽的面板沒開'], boxes };
        const outer = boxOf(panel), s = boxOf(screen);
        const inside = (b, o) => b.x0 >= o.x0 - 1 && b.y0 >= o.y0 - 1 && b.x1 <= o.x1 + 1 && b.y1 <= o.y1 + 1;
        const cross = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
        if (!inside(outer, s)) problems.push('面板超出畫面');
        const close = panel.children.filter(c => c.label === 'Close')[0];
        const items = [['Close', close]];
        rows.forEach((r, i) => {
            items.push(['Row' + i, r.row]);
            if (!r.row.active) return;
            const inner = [r.play, r.title, r.about, r.caveat].map(boxOf), whole = boxOf(r.row);
            inner.forEach((a, m) => {
                if (!inside(a, whole)) problems.push('第 ' + (i + 1) + ' 列有東西超出那一列');
                for (let n = m + 1; n < inner.length; n++) if (cross(a, inner[n])) problems.push('第 ' + (i + 1) + ' 列裡面疊在一起');
            });
        });
        Object.keys(buttons).forEach(name => { if (!/^Play/.test(name)) items.push([name, buttons[name]]); });
        Object.keys(texts).forEach(name => items.push([name, texts[name]]));
        const seen = items.filter(x => x[1] && x[1].activeInHierarchy);
        seen.forEach(x => {
            const b = boxes[x[0]] = boxOf(x[1]);
            if (!inside(b, outer)) problems.push(x[0] + ' 超出面板');
            if (b.x1 - b.x0 < 20 || b.y1 - b.y0 < 14) problems.push(x[0] + ' 太小');
        });
        for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) {
            if (cross(boxes[seen[i][0]], boxes[seen[j][0]])) problems.push(seen[i][0] + ' 和 ' + seen[j][0] + ' 疊在一起');
        }
        return { problems, boxes };
    }
    /** 跟手指按到那顆鈕同一個函式；鈕看不到或不能按就回 false。 */
    function press(name) {
        if (!actions[name] || off[name] || !buttons[name].activeInHierarchy) return false;
        actions[name]();
        return true;
    }
    const debug = {
        get list() { return list.map(x => ({ id: x.id, title: x.title, composer: x.composer, draft: x.unheard, measures: x.measures, parts: x.parts.length, caveat: x.caveat, clarinet: x.clarinet })); },
        get isOpen() { return box.open; },
        get page() { return page; },
        /** 現在播哪一首（沒在播是 ''） */
        get playing() { return trial.playing ? trial.item.id : ''; },
        get selected() { return trial.item.id; },
        get finished() { return trial.finished; },
        get part() { return trial.part; },
        get tempo() { return trial.tempo; },
        get instrument() { return trial.instrument; },
        get measure() { return trial.measure; },
        get measureText() { return measureShown; },
        /** 右邊那兩行小字現在寫什麼：從哪個調移過來、單簧管版低幾個半音 */
        get movedText() { return texts.Moved._g.text; },
        get clarinetText() { return texts.ClarinetNote._g.text; },
        /** 這一次播放已經起了幾個音、總共幾個；log 是每個音第幾毫秒起的，plan 是照現在的速度該第幾毫秒起 */
        get notes() { return trial.log.length; },
        get total() { return trial.total; },
        get log() { return trial.log.slice(); },
        get plan() { return trial.plan; },
        open() { if (!box.open) show(); return box.open; },
        close() { box.hide(); return !box.open; },
        /** 按清單第 n 首（從 0 數）的「播放／停」；不在這一頁會先翻過去 */
        play(n) {
            if (!list[n]) return false;
            const want = Math.floor(n / PER_PAGE);
            while (page < want && press('Next')) { /* 翻頁 */ }
            while (page > want && press('Prev')) { /* 翻頁 */ }
            return press('Play' + (n - want * PER_PAGE));
        },
        setTempo: p => press('Tempo' + p),
        setPart: k => press('Part' + k),
        setInstrument: kind => press(kind),
        stop: () => press('Stop'),
        press,
        /** 假裝又過了 ms 毫秒：音照樣一個一個起，不用真的等完一首 */
        advance(ms) { trial.advance(ms); showMeasure(); },
        /** 鈕的中心（螢幕座標，給真的手指點）：Open、Close、Play0…、Tempo50…、Part0…、piano、clarinet、Stop、Prev、Next */
        center(name) {
            const n = name === 'Open' ? open : name === 'Close' ? panel.children.filter(c => c.label === 'Close')[0] : buttons[name];
            return n && n.activeInHierarchy ? n.toWorld(0, 0) : null;
        },
        layout
    };
    return { button: open, close() { box.hide(); }, debug };
}
