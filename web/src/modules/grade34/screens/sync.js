// 給大人的一頁：進度同步到別台（家庭代碼，跟 2～4 歲那邊同一套：core/sync.js）、匯出／匯入進度。
// 同步的是 save.js 抄到檔案櫃的那一個檔（g34/progress.json）；別台的進度進來是合併，不會蓋掉這台的。
// 家庭代碼就是鑰匙：裝置上先加密才傳，伺服器看不懂內容；代碼弄丟沒有人救得回來，所以另外有匯出。
// 輸入代碼、貼上匯出的文字要打字，用一層網頁的輸入框疊在畫面上（跟「這週的生字」同一種做法）。
import * as ui from '../../../core/ui.js';
import { Sync } from '../../../core/sync.js';
import { T, background, button, header, toast } from '../theme.js';
import { Save } from '../save.js';
import { exportText, importText, totalStars } from '../savemerge.js';
import { mountLayer } from '../textlayer.js';
import { Sandbox } from '../sandbox.js';

const encode = text => btoa(unescape(encodeURIComponent(text)));
const decode = text => decodeURIComponent(escape(atob(text)));

const STATE_TEXT = {
    ok: '同步開著，一切正常。', offline: '同步開著，但是現在連不上（等一下會自己再試）。', full: '雲端的空間滿了。',
    gone: '雲端上的這個家庭被刪掉了。按「關掉這台的同步」之後可以重新開始。', badauth: '這台記著的代碼不對了。按「關掉這台的同步」之後重新輸入。',
    unsupported: '這個瀏覽器不能用同步（要從 https 的網址開）。還是可以用下面的匯出和匯入。',
    nobackend: '連不上同步的伺服器。還是可以用下面的匯出和匯入。', off: '同步還沒開。'
};
const ERROR_TEXT = {
    length: '代碼的長度不對，要 26 個字。', badchar: '代碼裡有不會出現的字（沒有 0、1、I、O）。', typo: '代碼好像打錯了一兩個字，再對一次。',
    'no-family': '找不到這組代碼的家庭。', offline: '連不上，等一下再試。', 'too-many': '今天開太多次了，明天再試。', 'no-room': '名額滿了。',
    exists: '這組代碼已經有人用了，再按一次換一組。', unsupported: '這個瀏覽器不能用同步。', 'already-on': '同步已經開著了。', failed: '沒有成功，再試一次。'
};

export function create(parent, nav) {
    const screen = ui.screen('G34Sync', parent);
    background(screen);
    const head = header(screen, () => nav.show('hub'));
    head.title.setText('進度同步（給大人）');
    ui.anchor(head.title, [0.18, 0.88], [0.75, 0.985]);

    // 換到別的年齡組（整頁重新開，所以要按兩次）。單獨開的那一份沒有別組，這顆不出現
    const swap = button('Group', screen, '', T.panelLight, { fontSize: 30, textColor: T.ink });
    ui.anchor(swap, [0.77, 0.885], [0.98, 0.98]);
    const otherGroup = () => (nav.host ? nav.host.groups.find(g => g.id !== nav.host.current) : null);
    swap.onPress(() => {
        const other = otherGroup();
        if (!other) return;
        if (state.groupArmed) { nav.host.choose(other.id); return; }
        state.groupArmed = true;
        refresh();
        tip.say('會換成「' + other.title + '」的遊戲。這裡的進度都留著，之後在那邊的設定頁左上角可以換回來。', T.dim, 7);
    });

    const panel = ui.rounded('Panel', screen, T.panel, 1, 44);
    ui.anchor(panel, [0.05, 0.34], [0.95, 0.86]);
    const status = ui.text('Status', panel, '', 38, T.ink, { bestFit: [16, 38], wrap: true });
    ui.anchor(status, [0.04, 0.7], [0.96, 0.96]);
    const codeText = ui.text('Code', panel, '', 54, T.yellow, { bestFit: [18, 54] });
    ui.anchor(codeText, [0.04, 0.46], [0.96, 0.7]);
    const note = ui.text('Note', panel, '', 28, T.dim, { bestFit: [13, 28], wrap: true });
    ui.anchor(note, [0.04, 0.28], [0.96, 0.46]);
    const row = ui.child('Buttons', panel);
    ui.anchor(row, [0.03, 0.04], [0.97, 0.25]);
    const buttons = {};
    const add = (id, caption, color, ink) => {
        const b = button(id, row, caption, color, { fontSize: 34, textColor: ink || T.dark });
        buttons[id] = b;
        return b;
    };
    add('enable', '開啟同步（第一台）', T.yellow);
    add('join', '我有代碼', T.sky);
    add('confirm', '我抄好了，開啟', T.yellow);
    add('cancel', '取消', T.panelLight, T.ink);
    add('run', '現在同步', T.mint);
    add('show', '看代碼', T.panelLight, T.ink);
    add('off', '關掉這台的同步', T.panelLight, T.ink);

    const backupTitle = ui.text('BackupTitle', screen, '', 30, T.dim, { bestFit: [13, 30], align: 'left', wrap: true });
    ui.anchor(backupTitle, [0.05, 0.19], [0.5, 0.32]);
    const exportButton = button('Export', screen, '匯出進度', T.panelLight, { fontSize: 34, textColor: T.ink });
    ui.anchor(exportButton, [0.52, 0.2], [0.72, 0.31]);
    const importButton = button('Import', screen, '匯入進度', T.panelLight, { fontSize: 34, textColor: T.ink });
    ui.anchor(importButton, [0.75, 0.2], [0.95, 0.31]);
    const tip = toast(screen, [0.05, 0.03], [0.95, 0.17]);

    const state = { mode: 'idle', draft: null, showCode: false, busy: false, offArmed: false, groupArmed: false };

    function layout(ids) {
        for (const id of Object.keys(buttons)) buttons[id].setActive(ids.includes(id));
        const pitch = 1 / Math.max(ids.length, 2);
        const start = (1 - pitch * ids.length) / 2;
        ids.forEach((id, i) => ui.anchor(buttons[id], [start + i * pitch, 0], [start + (i + 1) * pitch, 1], [8, 0], [-8, 0]));
    }

    function refresh() {
        const s = Sync.state, other = otherGroup();
        swap.setActive(!!other);
        if (other) swap.setCaption(state.groupArmed ? '再按一次就換' : '換到' + other.title + ' ›');
        backupTitle.setText('這台現在有 ' + totalStars(Save.bundle()) + ' 顆星。\n匯出：把進度變成一段文字，換裝置時貼過去。');
        if (Sandbox.on) {       // 擺設測試模式：不同步（鈕都收起來；匯出、匯入照樣能用，匯入的也只在記憶體裡）
            status.setText('現在是擺設測試模式（網址有 ?sandbox）：不會存檔，也不會同步。');
            codeText.setText('');
            note.setText('拿掉網址的 ?sandbox 重新整理，就回到原本的進度。');
            layout([]);
            return;
        }
        if (state.mode === 'draft') {
            status.setText('這是你們家的代碼。請抄下來或拍照，別台平板輸入它就會拿到同一份進度。');
            codeText.setText(Sync.groupCode(state.draft));
            note.setText('代碼就是鑰匙：弄丟了沒有人救得回來，也不要給家人以外的人。');
            layout(['confirm', 'cancel']);
            return;
        }
        status.setText(STATE_TEXT[s] || s);
        if (Sync.on) {
            codeText.setText(state.showCode ? Sync.groupCode(Sync.code) : '');
            const last = Sync.lastOk ? new Date(Sync.lastOk) : null;
            note.setText((last ? '上次同步：' + (last.getMonth() + 1) + ' 月 ' + last.getDate() + ' 日 ' + String(last.getHours()).padStart(2, '0') + ':' + String(last.getMinutes()).padStart(2, '0') + '。' : '還沒同步成功過。')
                + (Sync.pending ? '還有 ' + Sync.pending + ' 個等著傳。' : '') + '只有 App 開著的時候才會同步。兩台都玩過的話，每一關會留星星多的那一邊。');
            buttons.show.setCaption(state.showCode ? '藏起代碼' : '看代碼');
            buttons.off.setCaption(state.offArmed ? '再按一次就關掉' : '關掉這台的同步');
            layout(['run', 'show', 'off']);
        } else {
            codeText.setText('');
            note.setText(s === 'off' ? '開了之後，這台的關卡進度和造型會加密放到雲端；別台輸入同一組代碼就拿得到。跟 2～4 歲那邊可以用同一組代碼。' : '');
            layout(s === 'off' ? ['enable', 'join'] : []);
        }
    }

    const fail = result => tip.say(ERROR_TEXT[result && result.error] || ERROR_TEXT.failed, T.coral, 6);
    async function guard(work) {
        if (state.busy) return;
        state.busy = true;
        try { await work(); } catch (e) { tip.say(ERROR_TEXT.failed, T.coral, 5); }
        state.busy = false;
        refresh();
    }

    buttons.enable.onPress(() => guard(async () => { state.draft = await Sync.draft(); state.mode = 'draft'; }));
    buttons.cancel.onPress(() => { state.mode = 'idle'; state.draft = null; refresh(); });
    buttons.confirm.onPress(() => guard(async () => {
        tip.say('開啟中…', T.dim, 8);
        const result = await Sync.enable(state.draft);
        if (!result.ok) { fail(result); if (result.error === 'exists') state.draft = await Sync.draft(); return; }
        state.mode = 'idle'; state.draft = null; state.showCode = true;
        tip.say('同步開好了。別台平板按「我有代碼」，輸入上面這一組。', T.mint, 8);
    }));
    buttons.run.onPress(() => guard(async () => { tip.say('同步中…', T.dim, 8); const s = await Sync.run(); tip.say(s === 'ok' ? '同步好了。' : STATE_TEXT[s] || '沒有成功。', s === 'ok' ? T.mint : T.coral, 5); }));
    buttons.show.onPress(() => { state.showCode = !state.showCode; refresh(); });
    buttons.off.onPress(() => {
        if (!state.offArmed) { state.offArmed = true; refresh(); tip.say('關掉之後這台的進度還在，雲端上的也不會動，只是不再同步。', T.dim, 6); return; }
        guard(async () => { state.offArmed = false; state.showCode = false; await Sync.disable(); tip.say('這台的同步關掉了。', T.dim, 4); });
    });

    // ----- 要打字的地方：疊一層網頁的輸入框 -----
    let editor = null;
    function closeEditor() { if (editor) { editor.remove(); editor = null; } }
    function openEditor(options) {
        closeEditor();
        const el = (tag, css, text) => { const n = document.createElement(tag); n.style.cssText = css; if (text) n.textContent = text; return n; };
        const font = 'font-family: system-ui, "PingFang TC", "Microsoft JhengHei", sans-serif;';
        editor = el('div', 'position:fixed;inset:0;z-index:10;background:rgba(10,14,28,.82);display:flex;align-items:center;justify-content:center;touch-action:auto;');
        const box = el('div', 'width:min(92vw,640px);max-height:96%;background:#2A3760;border-radius:28px;padding:22px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;color:#fff;' + font);
        box.appendChild(el('div', 'font-size:24px;font-weight:700;', options.title));
        box.appendChild(el('div', 'font-size:17px;line-height:1.6;color:#A9B4D6;white-space:pre-line;', options.help));
        const area = el('textarea', (options.tall ? 'flex:1 1 30vh;min-height:3.4em' : 'min-height:4.2em') + ';font-size:22px;line-height:1.6;padding:12px;border-radius:16px;border:none;outline:none;resize:none;background:#FFF3D6;color:#141B30;-webkit-user-select:text;user-select:text;touch-action:auto;word-break:break-all;' + font);
        area.value = options.value || '';
        area.readOnly = !!options.readOnly;
        for (const [k, v] of [['autocapitalize', options.upper ? 'characters' : 'off'], ['autocomplete', 'off'], ['autocorrect', 'off'], ['spellcheck', 'false']]) area.setAttribute(k, v);
        box.appendChild(area);
        const message = el('div', 'font-size:17px;line-height:1.5;color:#FF7B6B;min-height:1.5em;white-space:pre-line;');
        box.appendChild(message);
        const line = el('div', 'display:flex;gap:12px;justify-content:flex-end;');
        const css = 'font-size:20px;font-weight:700;padding:12px 26px;border:none;border-radius:16px;cursor:pointer;' + font;
        const cancel = el('button', css + 'background:#3B4C80;color:#fff;', options.readOnly ? '關閉' : '取消');
        const ok = el('button', css + 'background:#FFD166;color:#141B30;', options.ok);
        line.appendChild(cancel);
        line.appendChild(ok);
        box.appendChild(line);
        editor.appendChild(box);
        mountLayer(editor);
        cancel.addEventListener('click', closeEditor);
        let working = false;
        ok.addEventListener('click', async () => {
            if (working) return;
            working = true;
            const say = (text, good) => { message.style.color = good ? '#5ED6A8' : '#FF7B6B'; message.textContent = text; };
            try { if (await options.onOk(area.value, say, area) === true) closeEditor(); } catch (e) { say(ERROR_TEXT.failed); }
            working = false;
        });
        if (options.select) { area.focus(); area.select(); }
        screen.editor = { area, ok, cancel, message };
    }

    let previewed = null;   // 上一次看過的那組代碼（同一組按第二次才真的加入）
    function joinFlow() {
        previewed = null;
        openEditor({
            title: '輸入家庭代碼', ok: '加入', upper: true,
            help: '26 個字，大小寫、空白、橫線都沒關係。別台平板的同步頁按「看代碼」就看得到。',
            async onOk(value, say) {
                const code = Sync.cleanCode(value);
                if (previewed !== code) {
                    say('檢查中…', true);
                    const look = await Sync.preview(code);
                    if (!look.ok) { say(ERROR_TEXT[look.error] || ERROR_TEXT.failed); return false; }
                    previewed = code;
                    say('找到了。加入之後，雲端的進度和這台的會合在一起（每一關留星星多的）。再按一次「加入」。', true);
                    return false;
                }
                say('加入中…', true);
                const result = await Sync.join(code);
                if (!result.ok) { say(ERROR_TEXT[result.error] || ERROR_TEXT.failed); return false; }
                tip.say('加入了！進度會自己合在一起。', T.mint, 6);
                refresh();
                return true;
            }
        });
    }
    buttons.join.onPress(joinFlow);

    exportButton.onPress(() => {
        const text = exportText(Save.bundle(), encode);
        openEditor({
            title: '匯出進度', ok: '複製', value: text, readOnly: true, tall: true, select: true,
            help: '把下面整段文字複製起來（傳給自己、貼到記事本都可以）。到別台平板按「匯入進度」貼上。\n裡面只有每一關的星星和隊員的造型。',
            async onOk(value, say, area) {
                try { await navigator.clipboard.writeText(text); say('複製好了。', true); }
                catch (e) { area.focus(); area.select(); say('沒辦法自動複製，請長按上面的文字自己複製。'); }
                return false;
            }
        });
    });
    importButton.onPress(() => {
        openEditor({
            title: '匯入進度', ok: '匯入', tall: true,
            help: '把別台匯出的那段文字（G34: 開頭）貼在下面。匯入是合併：每一關留星星多的那一邊，這台原本的不會不見。',
            async onOk(value, say) {
                const bundle = importText(value, decode);
                if (!bundle) { say('看不懂這段文字。要整段貼上，開頭是 G34:'); return false; }
                const before = totalStars(Save.bundle());
                Save.absorb(bundle);
                const after = totalStars(Save.bundle());
                tip.say(after > before ? '匯入好了，多了 ' + (after - before) + ' 顆星。' : '匯入好了，這台的進度本來就不比它少。', T.mint, 6);
                refresh();
                return true;
            }
        });
    });

    const watch = () => { if (screen.active) refresh(); };
    Sync.onChanged(watch);
    screen.open = () => {
        state.mode = 'idle'; state.offArmed = false; state.groupArmed = false; state.showCode = false;
        refresh();
        if (!Sandbox.on) Sync.probe().then(refresh, refresh);
    };
    screen.onDisable(() => { closeEditor(); tip.hush(); });

    // 除錯：state、buttons；press(id) 按面板上的鈕；joinFlow()／exportText()／importText(文字)
    screen.game = {
        state, buttons,
        press: id => buttons[id] && buttons[id].emit && buttons[id].emit('pointertap'),
        joinFlow, closeEditor,
        exportText: () => exportText(Save.bundle(), encode),
        importText: text => { const b = importText(text, decode); if (b) Save.absorb(b); refresh(); return !!b; },
        get editorOpen() { return !!editor; },
        get statusText() { return status.text; }
    };
    return screen;
}
