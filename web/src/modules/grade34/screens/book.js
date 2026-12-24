// 探險圖鑑：帶回來的每一樣「發現」一張卡。上面一排分頁（每座島一頁＋探險日記），島的那一頁最上面是那座島的小故事（編的，揭開了幾段寫幾段），
// 下面是拿到的卡，最後多一張剪影＝這座島下一個帶得回來的（只露一張，不顯示一共有幾張）。點一張卡放大：圖、名字、一句事實；按「翻面」看給大人問的那一句。
// 探險日記：照日期列第一次過了哪一關、帶回什麼（只會變多；不畫圖表、不寫總數）。
// 內容在 finds.js／finddata.js、story.js。第一次打開一張卡會記進 Save 的 seen（營地「圖鑑」鈕上的小點看這個）。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, sheet } from '../theme.js';
import { GAMES, gameById } from '../games.js';
import { Save } from '../save.js';
import { Daily } from '../daily.js';
import { findById, islandFinds, nextFind, factVisible, diary } from '../finds.js';
import { STORIES, revealed } from '../story.js';
import { paintedNode } from '../avatar/painted.js';
import { myLook } from '../avatar/mylook.js';
import { iconNode } from '../avatar/itemart.js';

const PAGE = 12;          // 一頁幾張卡（兩排）
const DIARY_PAGE = 7;
const stars = (g, l) => Save.stars(g, l);

/** 一樣發現的小圖：擺設是它的圖，衣服是隊員穿上那一件。 */
export function findIcon(name, parent, find, options) {
    if (find.kind === 'wear') return paintedNode(ui, name, parent, Object.assign({}, myLook(), { [find.wear.slot]: find.wear.id }), { still: true });
    return iconNode(ui, name, parent, find.icon, Object.assign({ shadow: false }, options));
}

export function create(parent, nav) {
    const screen = ui.screen('G34Book', parent);
    background(screen);
    const head = header(screen, () => nav.show('camp'));
    head.title.setText('探險圖鑑');
    const tabs = ui.child('Tabs', screen);
    ui.anchor(tabs, [0.02, 0.76], [0.98, 0.875]);
    ui.evenStrip(tabs, true, 6, 12);
    const storyBox = ui.rounded('Story', screen, T.panel, 1, 28);
    ui.anchor(storyBox, [0.03, 0.59], [0.97, 0.75]);
    const storyLabel = ui.text('Label', storyBox, '島的故事（這是編的故事）', 24, T.yellow, { bestFit: [12, 24], align: 'left' });
    ui.anchor(storyLabel, [0.02, 0.74], [0.6, 0.98]);
    const storyText = ui.text('Text', storyBox, '', 28, T.ink, { bestFit: [13, 28], wrap: true, align: 'left' });
    ui.anchor(storyText, [0.02, 0.04], [0.98, 0.76]);
    const grid = ui.child('Grid', screen);
    ui.anchor(grid, [0.03, 0.12], [0.97, 0.58]);
    ui.centeredRows(grid, 2, 14, 30, 200);
    const list = ui.child('List', screen);        // 日記
    ui.anchor(list, [0.04, 0.12], [0.96, 0.75]);
    const note = ui.text('Note', screen, '', 28, T.dim, { bestFit: [13, 28] });
    ui.anchor(note, [0.2, 0.02], [0.8, 0.11]);
    const prev = button('Prev', screen, '‹', T.panelLight, { textColor: T.ink, fontSize: 44 });
    ui.anchor(prev, [0.03, 0.02], [0.13, 0.11]);
    const next = button('Next', screen, '›', T.panelLight, { textColor: T.ink, fontSize: 44 });
    ui.anchor(next, [0.87, 0.02], [0.97, 0.11]);

    const state = { tab: GAMES[0].id, page: 0, open: '', flipped: false };
    let tabNodes = [], cells = [], rows = [];

    // ----- 放大的那一張 -----
    const card = sheet(screen, 'Card', [0.22, 0.1], [0.78, 0.9], T.cream);
    const cardIcon = ui.child('Icon', card.panel);
    ui.anchor(cardIcon, [0.3, 0.52], [0.7, 0.95]);
    const cardName = ui.text('Name', card.panel, '', 56, T.dark, { bestFit: [22, 56] });
    ui.anchor(cardName, [0.06, 0.4], [0.94, 0.53]);
    const cardText = ui.text('Text', card.panel, '', 38, T.dark, { bestFit: [16, 38], wrap: true });
    ui.anchor(cardText, [0.08, 0.17], [0.92, 0.4]);
    const flip = button('Flip', card.panel, '翻面 ↻', T.panel, { textColor: T.ink, fontSize: 32 });
    ui.anchor(flip, [0.33, 0.035], [0.67, 0.15]);
    let iconNow = null;
    function renderCard() {
        const find = findById(state.open);
        if (!find) return;
        if (iconNow) iconNow.remove();
        iconNow = findIcon('Art', cardIcon, find);
        ui.stretch(iconNow);
        cardName.setText(find.name);
        const shown = factVisible(find, Daily.draft);
        cardText.setText(state.flipped ? '大人' + find.ask : shown ? find.fact : '這一頁的小知識，等大人看過就會出現。');
        cardText.setColor(state.flipped ? 0x3B4C80 : T.dark);
        flip.setCaption(state.flipped ? '翻回來 ↻' : '翻面 ↻');
    }
    flip.onPress(() => { state.flipped = !state.flipped; VoiceService.playPage(); renderCard(); });
    function openCard(id) {
        const find = findById(id);
        if (!find || !(stars(find.game, find.level - 1) > 0)) return false;
        state.open = id;
        state.flipped = false;
        Save.markSeen(id);
        renderCard();
        card.show();
        return true;
    }
    card.onHide(() => { state.open = ''; render(); });

    function renderTabs() {
        for (const t of tabNodes) t.remove();
        const all = GAMES.map(g => ({ id: g.id, title: g.title, color: g.color })).concat([{ id: 'diary', title: '探險日記', color: T.yellow }]);
        tabNodes = all.map(tab => {
            const on = tab.id === state.tab;
            const b = button('Tab_' + tab.id, tabs, tab.title, on ? tab.color : T.panelLight, { textColor: on ? T.dark : T.ink, fontSize: 28, radius: 20 });
            ui.size(b, 160, 84);
            b.onPress(() => { state.tab = tab.id; state.page = 0; render(); });
            return b;
        });
    }

    function renderIsland() {
        const game = gameById(state.tab), story = STORIES[game.id];
        const got = islandFinds(game.id).filter(f => stars(f.game, f.level - 1) > 0);
        const upcoming = nextFind(game.id, stars);
        const n = revealed(game.levels.length, Daily.cleared(game.id));
        storyText.setText(story && n > 0 ? story.lines.slice(0, n).join('') : '這座島還蓋著霧。多闖幾關，霧就會散開一點。');
        const entries = got.map(f => ({ find: f })).concat(upcoming ? [{ find: upcoming, ghost: true }] : []);
        const pages = Math.max(1, Math.ceil(entries.length / PAGE));
        state.page = Math.max(0, Math.min(pages - 1, state.page));
        cells = entries.slice(state.page * PAGE, state.page * PAGE + PAGE).map(entry => {
            const find = entry.find, fresh = !entry.ghost && !Save.seen(find.id);
            const cell = ui.rounded('Card_' + find.id, grid, entry.ghost ? T.panel : T.cream, 1, 26);
            ui.size(cell, 190, 190);
            ui.addPulse(cell, 1.05, 0.2);
            if (entry.ghost) {
                if (find.kind === 'deco') { const shade = iconNode(ui, 'Icon', cell, find.icon, { shadow: false, silhouette: true }); ui.anchor(shade, [0.2, 0.3], [0.8, 0.95]); }
                else { const q = ui.text('Q', cell, '？', 90, T.dim); ui.anchor(q, [0.2, 0.3], [0.8, 0.95]); }
                const where = ui.text('Name', cell, '第 ' + find.level + ' 關帶得回來', 22, T.dim, { bestFit: [10, 22] });
                ui.anchor(where, [0.04, 0.04], [0.96, 0.26]);
                cell.onTap(() => { cell.pulse.play(); VoiceService.playBloop(0.8); note.setText('過了「' + game.title + '」第 ' + find.level + ' 關，就知道它是什麼。'); });
            } else {
                const icon = findIcon('Icon', cell, find);
                ui.anchor(icon, find.kind === 'wear' ? [0.1, 0.26] : [0.18, 0.28], find.kind === 'wear' ? [0.9, 0.98] : [0.82, 0.96]);
                const name = ui.text('Name', cell, find.name, 26, T.dark, { bestFit: [11, 26] });
                ui.anchor(name, [0.04, 0.04], [0.96, 0.26]);
                if (fresh) { const dot = ui.circle('Dot', cell, T.coral); ui.place(dot, [1, 1], [1, 1], [-20, -20], [24, 24]); }
                cell.onTap(() => { cell.pulse.play(); VoiceService.playPage(); openCard(find.id); });
            }
            cell.findId = find.id;
            cell.ghost = !!entry.ghost;
            return cell;
        });
        prev.setActive(pages > 1);
        next.setActive(pages > 1);
        note.setText(got.length ? '點一張卡看它的小知識。' : '這座島還沒有帶東西回來。');
    }

    function renderDiary() {
        const d = diary(stars, (g, l) => Save.at(g, l));
        const lines = d.dated.map(e => {
            const day = new Date(e.at), f = e.find;
            return { id: f.id, text: (day.getMonth() + 1) + '/' + day.getDate() + '　第一次過了' + gameById(f.game).title + '第 ' + f.level + ' 關「' + Daily.levelTitle(f.game, f.level - 1) + '」，' + (f.kind === 'wear' ? '更衣室多了' : '帶回') + f.name };
        }).concat(d.old.length ? [{ id: '', text: '以前過的：' + d.old.map(e => e.find.name).join('、') }] : []);
        const pages = Math.max(1, Math.ceil(lines.length / DIARY_PAGE));
        state.page = Math.max(0, Math.min(pages - 1, state.page));
        rows = lines.slice(state.page * DIARY_PAGE, state.page * DIARY_PAGE + DIARY_PAGE).map((line, i) => {
            const row = ui.rounded('Row' + i, list, T.panel, 1, 22);
            ui.anchor(row, [0, 1 - (i + 1) / DIARY_PAGE], [1, 1 - i / DIARY_PAGE], [0, 5], [0, -5]);
            const text = ui.text('Text', row, line.text, 30, T.ink, { bestFit: [13, 30], align: 'left', wrap: true });
            ui.anchor(text, [0.02, 0.05], [0.98, 0.95]);
            if (line.id) { ui.addPulse(row, 1.02, 0.2); row.onTap(() => { row.pulse.play(); openCard(line.id); }); }
            row.line = line.text;
            return row;
        });
        prev.setActive(pages > 1);
        next.setActive(pages > 1);
        note.setText(lines.length ? '' : '日記還是空的。過了第一關，這裡就會多一行。');
    }

    function render() {
        for (const c of cells) c.remove();
        for (const r of rows) r.remove();
        cells = []; rows = [];
        renderTabs();
        const isDiary = state.tab === 'diary';
        storyBox.setActive(!isDiary);
        grid.setActive(!isDiary);
        list.setActive(isDiary);
        if (isDiary) renderDiary(); else renderIsland();
    }
    prev.onPress(() => { state.page--; render(); });
    next.onPress(() => { state.page++; render(); });

    // open()、open({ find: id })＝直接翻到那一張、open({ tab })
    screen.open = arg => {
        card.hide();
        state.page = 0;
        const find = arg && typeof arg === 'object' && arg.find ? findById(arg.find) : null;
        if (find) state.tab = find.game;
        else if (arg && typeof arg === 'object' && arg.tab) state.tab = arg.tab;
        if (find) state.page = Math.floor(islandFinds(find.game).filter(f => stars(f.game, f.level - 1) > 0).findIndex(f => f.id === find.id) / PAGE) || 0;
        render();
        if (find) openCard(find.id);
    };
    screen.onDisable(() => card.hide());

    // 除錯：island（現在哪一頁）、cards（這一頁的卡 { id, ghost }）、rows（日記的每一行）、open(id)、flip()、showTab(id)、card（放大的那一張）
    screen.game = {
        state,
        get island() { return state.tab; },
        get cards() { return cells.map(c => ({ id: c.findId, ghost: c.ghost })); },
        get rows() { return rows.map(r => r.line); },
        get story() { return storyText._g.text; },
        get card() { return card.open ? { id: state.open, flipped: state.flipped, text: cardText._g.text } : null; },
        open: openCard,
        flip() { state.flipped = !state.flipped; renderCard(); },
        showTab(id) { state.tab = id; state.page = 0; render(); }
    };
    return screen;
}
