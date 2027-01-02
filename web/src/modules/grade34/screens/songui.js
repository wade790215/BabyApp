// 曲子模式的畫面（2026-12-31 M3，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 第 2 節）：「選曲」鈕、選曲面板、工具列、彈完面板。
// 兩個樂器共用，所以這裡不認得任何琴鍵、按孔；邏輯在 music/songplay.js。落下的音符、哪個鍵亮，由樂器的畫面拿 songs.play 自己畫。
//
//   const songs = addSongs(screen, {
//       mode              follow.js 的 'piano'｜'simple'｜'formal'
//       bar               instrumentBar 回的那一份（標題、說明的第一句會跟著換）
//       tools: [y0, y1]   工具列在畫面的哪一段（錨點，從下面算）
//       onTap(名字)       每顆鈕按了都叫（除錯數點擊）
//       releaseAll()      手指和鍵盤全部放開（開面板、換曲子之前）
//       noteOn(note)、noteOff(note)   示範的聲音
//       onMode(song)      進曲子模式（換一首也叫）；回自由彈是 null
//       toCamp()          「回營地」
//       onFinished(id)    （可省略）一首審過的、整首自己彈完、而且已經記進存檔之後叫。回一行字的話寫在彈完面板上——之後的獎勵接這裡
//   });
// 樂器的畫面要叫的：
//   songs.open()          畫面 onEnable：重看有哪些曲子。一首都看不到就沒有「選曲」鈕，畫面跟以前一模一樣
//   songs.leave()         畫面 onDisable、按「自由彈」：回自由彈，示範停掉
//   songs.tick()          每一幀
//   songs.down(midi, how)／up(midi)／allUp(reason)   手指（只在曲子模式裡有作用）
//   songs.active、songs.covered（面板開著：樂器不收手指）、songs.play（songplay.js）、songs.hint、songs.buttons（現在看得到的鈕）
// 記進存檔的只有一種情形：審過的曲子、整首、自己彈完 → Save.markSeen(id)。
import * as ui from '../../../core/ui.js';
import { prefs } from '../../../core/settings.js';
import { T, button, sheet } from '../theme.js';
import { Daily } from '../daily.js';
import { Save } from '../save.js';
import { SONGS, songVisible } from '../music/songdata.js';
import { TEMPO_STEPS, stepTempo } from '../music/player.js';
import { songList, createSongPlay, loadTempo, saveTempo, loadHint, saveHint, otherHint } from '../music/songplay.js';

const PER_PAGE = 10, COLUMNS = 2, LINES = PER_PAGE / COLUMNS;
const ROW_FACE = 0x324170;          // 沒選到的那幾列（選到的是 T.panelLight）
const DONE_DELAY = 700;             // 最後一個音彈下去到面板出來（毫秒）：先聽到那個音
const HINT_CAPTION = { keys: '亮鍵', notes: '看音符' };
/** 標題的框：沒有「選曲」鈕、有鈕（曲子模式的「自由彈」在同一個位置）。 */
const TITLE_WIDE = [[0.15, 0.925], [0.62, 0.99]], TITLE_NARROW = [[0.15, 0.925], [0.47, 0.99]], PICK_AT = [[0.49, 0.925], [0.63, 0.99]];

export function addSongs(screen, o) {
    const now = () => performance.now();
    const freeTitle = o.bar.title._g.text;
    let list = [], view = null;             // view：畫面上的東西，第一次有曲子可以選才建
    let song = null, page = 0, chosen = null;
    let hint = loadHint(prefs), finished = null, finishedAt = 0;      // finished：剛彈完、面板還沒出來

    const play = createSongPlay(o.mode, {
        noteOn: o.noteOn, noteOff: o.noteOff,
        onChange: () => refreshTools(),
        onDone(info) {
            let extra = '';
            if (info.completed && songVisible(info.id, false)) {
                Save.markSeen(info.id);
                if (o.onFinished) extra = o.onFinished(info.id) || '';
            }
            finished = Object.assign({ extra }, info);
            finishedAt = now();
        }
    });

    // ----- 進、出 -----
    function enter(newSong, listen) {
        o.releaseAll();
        view.picker.hide();
        view.over.hide();
        finished = null;
        song = newSong;
        play.setTempo(loadTempo(prefs));
        hint = loadHint(prefs);
        play.load(song, 0, now());
        o.bar.title.setText(song.title);
        showMode();
        o.onMode(song);
        if (listen) play.listen(now());
    }
    function leave() {
        if (!view) return;
        view.picker.hide();
        view.over.hide();
        if (!song) return;
        o.releaseAll();
        play.stopListening(now());
        song = null;
        finished = null;
        o.bar.title.setText(freeTitle);
        showMode();
        o.onMode(null);
    }
    function loadPart(part) {
        o.releaseAll();
        finished = null;
        play.load(song, part, now());
    }
    function again() { o.releaseAll(); finished = null; play.restart(now()); }

    function showMode() {
        const some = list.length > 0;
        view.pick.setActive(some && !song);
        view.free.setActive(!!song);
        view.tools.setActive(!!song);
        const at = some || song ? TITLE_NARROW : TITLE_WIDE;
        ui.anchor(o.bar.title, at[0], at[1]);
        refreshTools();
    }
    function open() {
        list = songList(SONGS, Daily.draft, id => Save.seen(id));
        o.bar.setSongs(list.length > 0);
        if (list.length && !view) view = build();
        if (view) showMode();
    }

    // ----- 畫面上的東西 -----
    function build() {
        const buttons = {}, texts = {}, actions = {}, off = {};
        const add = (name, parent, caption, face, min, max, fn, options) => {
            const b = button(name, parent, caption, face, Object.assign({ fontSize: 32, radius: 20, textColor: face === T.panelLight ? T.ink : T.dark }, options));
            ui.anchor(b, min, max);
            const act = () => { o.onTap(name); fn(); };
            b.onPress(act);
            buttons[name] = b;
            actions[name] = act;
            return b;
        };
        const line = (name, parent, size, color, min, max, options) => {
            const t = ui.text(name, parent, '', size, color, Object.assign({ bestFit: [12, size] }, options));
            ui.anchor(t, min, max);
            texts[name] = t;
            return t;
        };

        // 上方列
        const pick = add('Pick', screen, '選曲', T.yellow, PICK_AT[0], PICK_AT[1], () => showPicker());
        const free = add('Free', screen, '自由彈', T.panelLight, PICK_AT[0], PICK_AT[1], () => leave());

        // 工具列
        const tools = ui.child('SongTools', screen);
        ui.anchor(tools, [0, o.tools[0]], [1, o.tools[1]]);
        add('TempoDown', tools, '－', T.panelLight, [0.01, 0], [0.07, 1], () => setTempo(stepTempo(play.tempo, -1)), { fontSize: 40 });
        line('Tempo', tools, 36, T.ink, [0.075, 0], [0.155, 1]);
        add('TempoUp', tools, '＋', T.panelLight, [0.16, 0], [0.22, 1], () => setTempo(stepTempo(play.tempo, 1)), { fontSize: 40 });
        add('Hint', tools, '', T.mint, [0.24, 0], [0.38, 1], () => { hint = saveHint(prefs, otherHint(hint)); refreshTools(); });
        add('Part', tools, '', T.panelLight, [0.395, 0], [0.535, 1], () => loadPart((play.part + 1) % (play.parts.length + 1)));
        add('Listen', tools, '', T.yellow, [0.55, 0], [0.69, 1], () => {
            if (!play.stopListening(now())) { o.releaseAll(); finished = null; play.listen(now()); }
        });

        // 選曲面板
        const picker = sheet(screen, 'SongPicker', [0.05, 0.04], [0.95, 0.96]), inside = picker.panel;
        line('PickHead', inside, 42, T.yellow, [0.04, 0.89], [0.88, 0.98], { align: 'left' }).setText('選一首曲子');
        const rows = [];
        for (let i = 0; i < PER_PAGE; i++) {
            const col = Math.floor(i / LINES), top = 0.87 - (i % LINES) * 0.142, x = 0.03 + col * 0.475;
            const row = ui.rounded('Row' + i, inside, ROW_FACE, 1, 24);
            ui.anchor(row, [x, top - 0.13], [x + 0.465, top]);
            ui.addPulse(row, 1.02, 0.18);
            const act = () => { o.onTap('Row' + i); chosen = list[page * PER_PAGE + i]; refreshPicker(); };
            row.onTap(() => { row.pulse.play(); act(); });
            buttons['Row' + i] = row;
            actions['Row' + i] = act;
            const cell = (name, size, color, min, max, align) => {
                const t = ui.text(name, row, '', size, color, { bestFit: [12, size], align });
                ui.anchor(t, min, max);
                return t;
            };
            rows.push({
                row,
                mark: cell('Mark', 44, T.yellow, [0.02, 0.1], [0.11, 0.9], 'center'),
                title: cell('Title', 38, T.ink, [0.12, 0.42], [0.98, 0.94], 'left'),
                composer: cell('Composer', 26, T.dim, [0.12, 0.08], [0.98, 0.42], 'left')
            });
        }
        const turn = d => { page += d; chosen = null; refreshPicker(); };
        add('Prev', inside, '‹ 上一頁', T.panelLight, [0.03, 0.03], [0.17, 0.13], () => turn(-1));
        line('Page', inside, 28, T.dim, [0.18, 0.03], [0.26, 0.13]);
        add('Next', inside, '下一頁 ›', T.panelLight, [0.27, 0.03], [0.41, 0.13], () => turn(1));
        add('ListenFirst', inside, '先聽一次', T.mint, [0.47, 0.03], [0.7, 0.13], () => enter(chosen.song, true), { fontSize: 36 });
        add('Start', inside, '開始彈', T.yellow, [0.73, 0.03], [0.97, 0.13], () => enter(chosen.song, false), { fontSize: 36 });

        // 彈完（整首、或一段）的面板
        const over = sheet(screen, 'SongOver', [0.2, 0.2], [0.8, 0.8]), panel = over.panel;
        line('OverHead', panel, 64, T.ink, [0.06, 0.74], [0.88, 0.94]);
        line('OverTitle', panel, 44, T.yellow, [0.06, 0.58], [0.94, 0.73]);
        line('OverFact', panel, 30, T.dim, [0.07, 0.4], [0.93, 0.57], { wrap: true });
        line('OverExtra', panel, 32, T.yellow, [0.07, 0.27], [0.93, 0.39], { wrap: true });
        const third = i => [[0.05 + i * 0.31, 0.06], [0.33 + i * 0.31, 0.24]];
        const overButton = (name, caption, face, i, fn) => add(name, panel, caption, face, third(i)[0], third(i)[1], () => { closing = true; over.hide(); closing = false; fn(); }, { fontSize: 36 });
        let closing = false;            // 按了面板上的鈕才關的（不是按 ✕ 或旁邊）
        overButton('Again', '再彈一次', T.yellow, 0, again);
        overButton('Another', '換一首', T.panelLight, 1, () => showPicker());
        overButton('ToCamp', '回營地', T.panelLight, 2, () => o.toCamp());
        overButton('PartAgain', '再彈這段', T.panelLight, 0, again);
        overButton('PartNext', '下一段', T.yellow, 1, () => loadPart(play.part + 1));
        overButton('Whole', '整首', T.panelLight, 2, () => loadPart(0));
        // 沒選就關掉：曲子還在，從頭等
        over.onHide(() => { if (!closing && song && play.done) again(); });
        picker.onHide(() => { if (song && play.done) again(); });

        return { buttons, texts, actions, off, pick, free, tools, picker, over, rows };
    }
    const setOff = (name, value) => { view.off[name] = value; view.buttons[name].setDisabled(value); };

    function setTempo(percent) { play.setTempo(saveTempo(prefs, percent)); refreshTools(); }
    function refreshTools() {
        if (!view || !song) return;
        view.texts.Tempo.setText(play.tempo + '%');
        setOff('TempoDown', play.tempo === TEMPO_STEPS[0]);
        setOff('TempoUp', play.tempo === TEMPO_STEPS[TEMPO_STEPS.length - 1]);
        view.buttons.Hint.setCaption(HINT_CAPTION[hint]);
        view.buttons.Part.setCaption(play.part ? '第 ' + play.part + ' 段' : '整首');
        setOff('Part', play.parts.length < 2);
        view.buttons.Listen.setCaption(play.listening ? '停' : '再聽一次');
    }

    function showPicker() {
        o.releaseAll();
        list = songList(SONGS, Daily.draft, id => Save.seen(id));       // ♪ 要是最新的
        page = 0;
        chosen = null;
        view.picker.show();
        refreshPicker();
    }
    function refreshPicker() {
        const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
        view.rows.forEach((r, i) => {
            const x = list[page * PER_PAGE + i];
            r.row.setActive(!!x);
            if (!x) return;
            r.row.setColor(x === chosen ? T.panelLight : ROW_FACE);
            r.mark.setText(x.done ? '♪' : '');
            r.title.setText(x.title + (x.draft ? '（草稿）' : ''));
            r.composer.setText(x.composer);
        });
        ['Prev', 'Next'].forEach(n => view.buttons[n].setActive(pages > 1));
        view.texts.Page.setText(pages > 1 ? (page + 1) + '／' + pages : '');
        setOff('Prev', page === 0);
        setOff('Next', page === pages - 1);
        ['ListenFirst', 'Start'].forEach(n => view.buttons[n].setActive(!!chosen));
    }
    function showOver() {
        const info = finished, whole = info.part === 0 || info.completed;
        finished = null;
        o.releaseAll();
        view.texts.OverHead.setText(whole ? '彈完了！' : '第 ' + info.part + ' 段彈完了！');
        view.texts.OverTitle.setText(song.title);
        view.texts.OverFact.setText(whole && song.fact && songVisible(song.id, false) ? song.fact : '');
        view.texts.OverExtra.setText(info.extra);
        ['Again', 'Another', 'ToCamp'].forEach(n => view.buttons[n].setActive(whole));
        ['PartAgain', 'PartNext', 'Whole'].forEach(n => view.buttons[n].setActive(!whole));
        setOff('PartNext', info.part >= info.parts);
        view.over.show();
    }

    // ----- 版面檢查 -----
    function boxOf(n) {
        const r = n.rect, a = n.toWorld(r.xMin, r.yMin), b = n.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    }
    const cross = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
    const within = (b, out) => b.x0 >= out.x0 - 1 && b.y0 >= out.y0 - 1 && b.x1 <= out.x1 + 1 && b.y1 <= out.y1 + 1;
    /** 開著的那張面板：裡面看得到的東西（有字的字、鈕、列）都在面板裡、互相不疊；面板在畫面裡。 */
    function problems() {
        const out = [];
        if (!view) return out;
        [['選曲面板', view.picker], ['彈完面板', view.over]].forEach(([label, box]) => {
            if (!box.open) return;
            const outer = boxOf(box.panel);
            if (!within(outer, boxOf(screen))) out.push(label + '超出畫面');
            const items = box.panel.nodes.filter(n => n.active && !(n._g && n._g.kind === 'text' && !n._g.text)).map(n => ({ name: n.label, box: boxOf(n) }));
            items.forEach((a, i) => {
                if (!within(a.box, outer)) out.push(label + '：' + a.name + ' 超出面板');
                items.slice(i + 1).forEach(b => { if (cross(a.box, b.box)) out.push(label + '：' + a.name + ' 和 ' + b.name + ' 疊在一起'); });
            });
        });
        return out;
    }

    const api = {
        play, open, leave, problems,
        get active() { return !!song; },
        get covered() { return !!view && (view.picker.open || view.over.open); },
        get hint() { return hint; },
        /** 工具列整條（節點）；還沒建是 null。 */
        get tools() { return view && view.tools; },
        /** 樂器自己那一頁上（不含面板裡）現在看得到的鈕和字，給它的版面檢查用。 */
        get buttons() {
            const out = {};
            if (!view) return out;
            ['Pick', 'Free', 'TempoDown', 'TempoUp', 'Hint', 'Part', 'Listen'].forEach(n => {
                const b = view.buttons[n];
                if (b.active && (b.parent !== view.tools || view.tools.active)) out[n] = b;
            });
            if (view.tools.active) out.Tempo = view.texts.Tempo;
            return out;
        },
        tick() {
            if (!song) return;
            const t = now();
            play.tick(t);
            if (finished && t - finishedAt >= DONE_DELAY) showOver();
        },
        down(midi, how) { if (song) play.down(midi, how, now()); },
        up(midi) { if (song) play.up(midi); },
        /** 全部放開；切到背景的話示範也停。 */
        allUp(reason) {
            if (!song) return;
            play.allUp();
            if (reason === 'hidden' || reason === 'pagehide') play.stopListening(now());
        },
        stopListening() { if (song) play.stopListening(now()); },
        lit() { return song ? play.lit(now(), hint) : null; }
    };

    // ----- 除錯 -----
    api.debug = {
        /** 選曲單（跟選曲面板同一份）；一首都看不到是空的 */
        get list() { return list.map(x => ({ id: x.id, title: x.title, draft: x.draft, done: x.done })); },
        get song() { return song ? song.id : ''; },
        get part() { return play.part; },
        get index() { return play.index; },
        get total() { return play.tune ? play.tune.notes.length : 0; },
        get tempo() { return play.tempo; },
        get hint() { return hint; },
        get listening() { return play.listening; },
        get beat() { return play.beat; },
        get lit() { return api.lit(); },
        get pickerOpen() { return !!view && view.picker.open; },
        get overOpen() { return !!view && view.over.open; },
        get page() { return page; },
        /** 跟手指按到那顆鈕同一個函式；看不到或不能按就回 false。 */
        press(name) {
            const b = view && view.buttons[name];
            if (!b || !b.activeInHierarchy || view.off[name]) return false;
            view.actions[name]();
            return true;
        },
        /** 看得到的鈕的中心（螢幕座標）；PickerClose、OverClose 是面板的 ✕。 */
        center(name) {
            if (!view) return null;
            const close = { PickerClose: view.picker, OverClose: view.over }[name];
            const b = close ? close.panel.nodes.filter(n => n.label === 'Close')[0] : view.buttons[name];
            return b && b.activeInHierarchy ? b.toWorld(0, 0) : null;
        }
    };
    return api;
}
