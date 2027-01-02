// 文字森林（部件拼字）的畫面。字在 glyphdata.js。
// 上面是一個缺了字的詞和一句意思，下面是一堆部件；點兩個部件拼成那個字。一關把每個字都拼出來。
// 拼錯沒有紅叉：兩個部件晃一下放回去，講一句為什麼（拼得出別的字會說是哪個字）。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { T, background, button, header, toast, shake, celebrate, resultPanel } from '../theme.js';
import { GLYPH_LEVELS, sameParts, filled, glyphStars } from './glyphdata.js';
import { Save } from '../save.js';

export function create(parent, nav) {
    const screen = ui.screen('G34Glyph', parent);
    background(screen);
    const head = header(screen, () => nav.show('map', 'glyph'));

    const clueBox = ui.rounded('Clue', screen, T.panel, 1, 44);
    ui.anchor(clueBox, [0.2, 0.67], [0.8, 0.87]);
    const clueText = ui.text('Word', clueBox, '', 96, T.ink, { bestFit: [30, 96] });
    ui.anchor(clueText, [0.04, 0.34], [0.96, 0.98]);
    const hintText = ui.text('Meaning', clueBox, '', 34, T.dim, { bestFit: [14, 34] });
    ui.anchor(hintText, [0.04, 0.04], [0.96, 0.36]);

    // 中間那一排：［部件］＋［部件］＝［字］
    const bench = ui.child('Bench', screen);
    ui.anchor(bench, [0.25, 0.5], [0.75, 0.65]);
    ui.evenStrip(bench, true, 14, 30);
    const slot = (name, color) => {
        const node = ui.rounded(name, bench, color, 1, 30);
        ui.size(node, 124, 124);
        const text = ui.text('Text', node, '', 78, T.dark, { bestFit: [24, 78] });
        ui.inset(text, 10);
        node.glyph = text;
        return node;
    };
    const sign = (name, s) => ui.size(ui.text(name, bench, s, 64, T.dim), 60, 124);
    const slotA = slot('SlotA', T.panelLight);
    sign('Plus', '＋');
    const slotB = slot('SlotB', T.panelLight);
    sign('Equals', '＝');
    const slotOut = slot('SlotOut', T.panel);

    const pool = ui.child('Pool', screen);
    ui.anchor(pool, [0.05, 0.16], [0.95, 0.48]);
    ui.centeredRows(pool, 2, 16, 40, 140);

    const hintButton = button('Hint', screen, '提示', T.sky);
    ui.anchor(hintButton, [0.85, 0.03], [0.97, 0.13]);
    const tip = toast(screen, [0.12, 0.02], [0.84, 0.14]);
    const result = resultPanel(screen);

    const state = { level: 0, data: GLYPH_LEVELS[0], order: [], index: 0, tiles: [], picked: [], slips: 0, busy: false, hintId: null, done: [] };
    let tileNodes = [];

    const current = () => state.order[state.index];

    function render(outcome) {
        for (const n of tileNodes) n.remove();
        tileNodes = state.tiles.map(tile => {
            const picked = state.picked.includes(tile.id);
            const node = ui.rounded('Part' + tile.id, pool, picked ? T.yellow : tile.id === state.hintId ? T.sky : T.cream, 1, 32);
            ui.size(node, 130, 130);
            const text = ui.text('Text', node, tile.part, 84, T.dark, { bestFit: [24, 84] });
            ui.inset(text, 10);
            if (tile.used) {
                // 用掉的留著位置（別的部件才不會跳來跳去），只是看不到、點不到
                node.alpha = 0;
            } else {
                ui.addShadow(node, 6);
                node.onTap(() => tapPart(tile.id));
            }
            node.tileId = tile.id;
            return node;
        });
        const item = current();
        const parts = state.picked.map(id => state.tiles.find(t => t.id === id).part);
        slotA.glyph.setText(parts[0] || '');
        slotB.glyph.setText(parts[1] || '');
        slotA.setColor(parts[0] ? T.cream : T.panelLight);
        slotB.setColor(parts[1] ? T.cream : T.panelLight);
        if (outcome && outcome.ch) {
            slotOut.glyph.setText(outcome.ch);
            slotOut.setColor(outcome.right ? T.mint : T.panelLight);
            slotOut.glyph.setColor(outcome.right ? T.dark : T.dim);
        } else {
            slotOut.glyph.setText(outcome && outcome.none ? '？' : '');
            slotOut.setColor(T.panel);
            slotOut.glyph.setColor(T.dim);
        }
        if (item) {
            clueText.setText(outcome && outcome.right ? filled(item) : item.clue);
            clueText.setColor(outcome && outcome.right ? T.mint : T.ink);
            hintText.setText(item.hint);
        }
        head.title.setText('文字森林　第 ' + (state.level + 1) + ' 關　' + state.data.title);
        head.info.setText(Math.min(state.index + 1, state.order.length) + ' / ' + state.order.length + ' 個字');
    }

    function startLevel(index) {
        state.level = Math.max(0, Math.min(GLYPH_LEVELS.length - 1, index | 0));
        state.data = GLYPH_LEVELS[state.level];
        state.order = rt.shuffle(state.data.items.slice());
        state.index = 0;
        state.slips = 0;
        state.busy = false;
        state.picked = [];
        state.hintId = null;
        state.done = [];
        let id = 1;
        const parts = [];
        for (const item of state.data.items) parts.push(...item.parts);
        for (const extra of state.data.extra || []) parts.push(extra);
        state.tiles = rt.shuffle(parts).map(part => ({ id: id++, part, used: false }));
        result.hide();
        tip.hush();
        render();
        if (state.level === 0) tip.say('看上面的詞缺了哪個字，點兩個部件把它拼出來。', T.ink, 6);
    }

    function tapPart(id) {
        if (state.busy) return;
        const tile = state.tiles.find(t => t.id === id);
        if (!tile || tile.used) return;
        VoiceService.playTap();
        if (state.picked.includes(id)) state.picked = state.picked.filter(p => p !== id);
        else if (state.picked.length < 2) state.picked.push(id);
        state.hintId = null;
        if (state.picked.length < 2) { render(); return; }
        judge();
    }

    function judge() {
        const item = current();
        const [a, b] = state.picked.map(id => state.tiles.find(t => t.id === id));
        state.busy = true;
        if (sameParts(item, a.part, b.part)) {
            a.used = b.used = true;
            state.done.push(item.ch);
            VoiceService.playCorrect();
            tip.hush();
            render({ ch: item.ch, right: true });
            screen.start(function* () {
                yield 1.2;
                state.picked = [];
                state.index++;
                state.busy = false;
                if (state.index >= state.order.length) finish();
                else render();
            });
            return;
        }
        // 拼錯：這一對拼得出這一關別的字就講是哪個字，拼不出字就說拼不起來
        state.slips++;
        const other = state.order.slice(state.index + 1).find(o => sameParts(o, a.part, b.part));
        VoiceService.playBloop(0.7);
        if (other) tip.say('這樣是「' + other.ch + '」，可是這一題要的不是它。再看一次題目！', T.coral, 4);
        else tip.say(a.part + ' 和 ' + b.part + ' 拼不出這一關的字，換一個試試。', T.coral, 4);
        render(other ? { ch: other.ch, right: false } : { none: true });
        for (const n of tileNodes) if (state.picked.includes(n.tileId)) shake(n);
        screen.start(function* () {
            yield 0.9;
            state.picked = [];
            state.busy = false;
            render();
        });
    }

    function finish() {
        const stars = glyphStars(state.slips);
        Save.record('glyph', state.level, stars);
        celebrate(screen, [0.5, 0.5]);
        const hasNext = state.level + 1 < GLYPH_LEVELS.length;
        result.show({
            title: stars === 3 ? '一次都沒拼錯！' : '過關！',
            stars,
            detail: '拼出來的字：' + state.done.join('、') + (state.slips ? '\n拼錯和提示一共 ' + state.slips + ' 次。' : ''),
            onMap: () => nav.show('map', 'glyph'),
            onRetry: () => startLevel(state.level),
            onNext: hasNext ? () => startLevel(state.level + 1) : null
        });
    }

    hintButton.onPress(() => {
        if (state.busy || !current()) return;
        const item = current();
        const pickedParts = state.picked.map(id => state.tiles.find(t => t.id === id).part);
        // 已經選對一個就亮另一個；選的不對就先放回去、亮第一個
        let want = item.parts[0];
        if (pickedParts.length === 1 && item.parts.includes(pickedParts[0])) {
            want = item.parts[0] === pickedParts[0] ? item.parts[1] : item.parts[0];
        } else {
            state.picked = [];
        }
        const tile = state.tiles.find(t => !t.used && t.part === want && !state.picked.includes(t.id));
        state.hintId = tile ? tile.id : null;
        state.slips++;
        tip.say('試試亮起來的那一塊。', T.sky, 4);
        render();
    });

    screen.open = index => startLevel(index === undefined ? state.level : index);
    screen.onDisable(() => { result.hide(); });

    // 除錯：state；tapPart(id) 走跟手指一樣的路；autoPick() 把現在這一題拼對
    screen.game = {
        state, tapPart, current,
        get tileNodes() { return tileNodes; },
        get resultOpen() { return result.open; },
        autoPick() {
            const item = current();
            if (!item || state.busy) return false;
            state.picked = [];
            const first = state.tiles.find(t => !t.used && t.part === item.parts[0]);
            const second = state.tiles.find(t => !t.used && t.part === item.parts[1] && t.id !== first.id);
            tapPart(first.id);
            tapPart(second.id);
            return true;
        }
    };
    return screen;
}
