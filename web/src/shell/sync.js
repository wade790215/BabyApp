// 雲端同步（2026-12-14）：給大人的頁，從設定頁那一條進來。跟說明頁、錄音室同一類——有字、不是小孩的畫面，
// 沒有登記在 ambient.js 的 zones。同步本身在 core/sync.js，這裡只有畫面。
//
// 面板裡有五種樣子，同一時間只開一個：
//   intro  還沒開：說明、兩顆鈕（開啟同步＝第一台／我有代碼）
//   code   顯示代碼給大人抄：新開的要按「我存好了」才真的建立；「看代碼」進來的只有「好」
//   join   輸入別台的代碼：畫在畫面上的 32 鍵小鍵盤（不叫系統鍵盤——整個 App 沒有輸入框，
//          系統鍵盤會把畫布推上去；而且代碼只會用到這 32 個字）
//   merge  兩邊同一格都有、內容不一樣：先講會換掉幾個，可以先備份這台
//   on     已經開著：狀態、現在同步、看代碼、關掉同步、刪除雲端上的資料（後兩個都要按兩次）
//
// 預留的兩塊（之後放 QR 碼和掃描）現在是空的：QR_RESERVED、SCAN_RESERVED，layout() 會檢查沒有東西壓到。
// 除錯看 畫面.sync（mode、typed、message、press(字)、tap(鈕名)、center(鈕名) 給測試發事件用的座標、layout()）。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { Store } from '../core/store.js';
import { Backup } from '../core/backup.js';

const C = ui.Colors;
const CONFIRM_SECONDS = 4;      // 「再按一次」等幾秒（跟錄音室一樣）
const NOTE_SECONDS = 6;
const KEY_COLUMNS = 8, KEY_ROWS = 4;
const QR_RESERVED = [[0.70, 0.30], [0.96, 0.86]];     // code 那一頁右邊：之後放 QR 碼
const SCAN_RESERVED = [[0.77, 0.19], [0.96, 0.31]];   // join 那一頁右邊那一欄最下面：之後放「掃描」

const warn = what => e => console.warn('[BabyApp] ' + what + '：', e && e.message ? e.message : e);

export function create(parent, app) {
    const Sync = app.sync;
    // 同步那一支沒載進來：不建這個畫面，設定頁就不會有入口
    if (!Sync) throw new Error('沒有雲端同步（core/sync.js 沒載進來）');

    const screen = ui.screen('SyncScreen', parent);
    const tap = () => VoiceService.playTap();
    const texts = [];   // 每一段字和它的最小字級，layout() 檢查放不放得下

    const title = ui.text('Title', screen, '', 76, C.Ink, { outline: true });
    ui.anchor(title, [0.2, 0.89], [0.8, 0.98]);

    const { root: panel } = ui.tile('Panel', screen, 0, 0, 0xFFFFFF);
    ui.anchor(panel, [0.06, 0.17], [0.94, 0.87]);

    const close = ui.textButton('CloseButton', screen, 'back_settings', C.Mint, [0.5, 0.075], [0, 0], [300, 96]);
    close.button.onTap(() => {
        close.button.pulse.play();
        tap();
        app.show('settings');
    });

    function words(name, group, size, min, min0, max0, options) {
        const node = ui.text(name, group, '', size, C.Ink, options || {});
        ui.anchor(node, min0, max0);
        ui.fitText(node, min);
        texts.push({ node, min, name: group.label + '/' + name });
        return node;
    }

    const buttons = {};
    function button(name, group, color, min0, max0) {
        const { root, fill } = ui.tile(name, group, 0, 0, color);
        ui.anchor(root, min0, max0);
        root.setRaycast(true);
        ui.addPulse(root);
        const label = ui.text('Label', root, '', 40, C.Ink);
        ui.inset(label, ui.BORDER + 4);
        ui.fitText(label, 16);
        texts.push({ node: label, min: 16, name: group.label + '/' + name });
        const view = {
            root, fill, label, color, action: null,
            /** 灰掉＝按了沒反應。 */
            setEnabled(on) { view.enabled = on; root.alpha = on ? 1 : 0.4; },
            enabled: true
        };
        root.onTap(() => {
            if (!view.enabled || !view.action) return;
            root.pulse.play();
            tap();
            view.action();
        });
        buttons[name] = view;
        return view;
    }

    function group(name) {
        const node = ui.child(name, panel);
        ui.stretch(node);
        node.setActive(false);
        return node;
    }

    // ----- intro -----
    const intro = group('Intro');
    const introBody = words('Body', intro, 34, 18, [0.05, 0.40], [0.95, 0.95], { align: 'left' });
    const introNote = words('Note', intro, 32, 18, [0.05, 0.06], [0.95, 0.36]);
    const enableButton = button('Enable', intro, C.Mint, [0.08, 0.10], [0.48, 0.30]);
    const joinButton = button('Join', intro, C.Sky, [0.52, 0.10], [0.92, 0.30]);

    // ----- code -----
    const code = group('Code');
    const codeTitle = words('Title', code, 40, 20, [0.04, 0.87], [0.66, 0.97]);
    const codeText = words('Chars', code, 72, 40, [0.04, 0.56], [0.66, 0.86]);
    const codeNote = words('Note', code, 30, 18, [0.04, 0.27], [0.66, 0.55], { align: 'left' });
    const qrReserved = ui.child('QrReserved', code);
    ui.anchor(qrReserved, QR_RESERVED[0], QR_RESERVED[1]);
    const copyButton = button('Copy', code, C.Lavender, [0.06, 0.05], [0.32, 0.22]);
    const cancelButton = button('Cancel', code, C.Peach, [0.37, 0.05], [0.63, 0.22]);
    const savedButton = button('Saved', code, C.Mint, [0.68, 0.05], [0.94, 0.22]);

    // ----- join -----
    const join = group('JoinCode');
    const joinTitle = words('Title', join, 32, 16, [0.04, 0.90], [0.96, 0.97]);
    const typedText = words('Typed', join, 60, 26, [0.04, 0.75], [0.96, 0.89]);
    const keyNodes = [];
    {
        const x0 = 0.04, x1 = 0.74, y0 = 0.19, y1 = 0.73, gap = 0.006;
        const cw = (x1 - x0) / KEY_COLUMNS, ch = (y1 - y0) / KEY_ROWS;
        [...Sync.ALPHABET].forEach((char, i) => {
            const col = i % KEY_COLUMNS, row = Math.floor(i / KEY_COLUMNS);
            const { root } = ui.tile('Key_' + char, join, 0, 0, C.CoverYellow);
            ui.anchor(root, [x0 + col * cw + gap, y1 - (row + 1) * ch + gap], [x0 + (col + 1) * cw - gap, y1 - row * ch - gap]);
            root.setRaycast(true);
            ui.addPulse(root);
            const glyph = ui.text('Glyph', root, char, 56, C.Ink);
            ui.inset(glyph, ui.BORDER);
            ui.fitText(glyph, 24);
            root.onTap(() => {
                root.pulse.play();
                tap();
                type(char);
            });
            keyNodes.push({ char, root });
        });
    }
    const backButton = button('Back', join, C.Peach, [0.77, 0.60], [0.96, 0.73]);
    const clearButton = button('Clear', join, C.Peach, [0.77, 0.46], [0.96, 0.59]);
    const pasteButton = button('Paste', join, C.Lavender, [0.77, 0.32], [0.96, 0.45]);
    const scanReserved = ui.child('ScanReserved', join);
    ui.anchor(scanReserved, SCAN_RESERVED[0], SCAN_RESERVED[1]);
    const goButton = button('Go', join, C.Mint, [0.77, 0.03], [0.96, 0.17]);
    const joinMessage = words('Message', join, 34, 18, [0.04, 0.02], [0.74, 0.17]);

    // ----- merge -----
    const merge = group('Merge');
    const mergeTitle = words('Title', merge, 44, 22, [0.05, 0.80], [0.95, 0.95]);
    const mergeBody = words('Body', merge, 36, 20, [0.07, 0.36], [0.93, 0.78]);
    const mergeMessage = words('Message', merge, 30, 18, [0.05, 0.26], [0.95, 0.35]);
    const mergeBackup = button('MergeBackup', merge, C.Lavender, [0.06, 0.06], [0.32, 0.23]);
    const mergeCancel = button('MergeCancel', merge, C.Peach, [0.37, 0.06], [0.63, 0.23]);
    const mergeGo = button('MergeGo', merge, C.Mint, [0.68, 0.06], [0.94, 0.23]);

    // ----- on -----
    const on = group('On');
    const onStatus = words('Status', on, 44, 22, [0.04, 0.80], [0.96, 0.95]);
    const onDetail = words('Detail', on, 32, 18, [0.04, 0.48], [0.96, 0.78]);
    const nowButton = button('Now', on, C.Mint, [0.06, 0.25], [0.32, 0.42]);
    const showButton = button('ShowCode', on, C.Sky, [0.37, 0.25], [0.63, 0.42]);
    const offButton = button('TurnOff', on, C.Peach, [0.68, 0.25], [0.94, 0.42]);
    const deleteButton = button('DeleteCloud', on, C.Rose, [0.2, 0.04], [0.8, 0.19]);

    // ----- 狀態 -----
    let mode = 'intro';
    let draft = null;         // 新產生、還沒建立的代碼（26 個字）
    let viewing = false;      // code 頁是「看代碼」進來的
    let typed = '';           // join 頁打到哪
    let message = null;       // join／merge／intro／code 頁那一行暫時的話（字串鍵）
    let messageLeft = 0;
    let working = false;      // 正在跟伺服器講話：鈕先不收
    let preview = null;       // merge 頁要顯示的四個數字
    let offArmed = 0, deleteArmed = 0, copiedLeft = 0;

    const canCopy = () => !!(navigator.clipboard && navigator.clipboard.writeText);
    const canPaste = () => !!(navigator.clipboard && navigator.clipboard.readText);

    function ago(at) {
        if (!at) return Strings.get('sync_never');
        const minutes = Math.floor((Date.now() - at) / 60000);
        if (minutes < 1) return Strings.get('sync_just_now');
        if (minutes < 60) return Strings.format('sync_minutes', minutes);
        const day = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
        const days = Math.round((day(Date.now()) - day(at)) / 86400000);
        if (days <= 0) return Strings.get('backup_today');
        if (days === 1) return Strings.get('backup_yesterday');
        return Strings.format('backup_days', days);
    }

    /** 代碼排成兩行：三組、兩組。組跟組之間用不換行空白，才不會從奇怪的地方折。 */
    function twoLines(chars) {
        const groups = Sync.groupCode(chars, ' ').split(' ');
        return groups.slice(0, 3).join(' ') + '\n' + groups.slice(3).join(' ');
    }

    /** 打到一半的樣子：還沒打的位置用「·」。 */
    function slots() {
        const padded = typed + '·'.repeat(Math.max(0, Sync.CODE_LENGTH - typed.length));
        return Sync.groupCode(padded, '  ');
    }

    function say(key, seconds = NOTE_SECONDS) {
        message = key;
        messageLeft = key ? seconds : 0;
        render();
    }

    function go(next) {
        mode = next;
        message = null;
        messageLeft = 0;
        offArmed = 0;
        deleteArmed = 0;
        copiedLeft = 0;
        working = false;
        render();
    }

    function render() {
        title.setText(Strings.get('sync'));
        const state = Sync.state;
        intro.setActive(mode === 'intro');
        code.setActive(mode === 'code');
        join.setActive(mode === 'join');
        merge.setActive(mode === 'merge');
        on.setActive(mode === 'on');

        if (mode === 'intro') {
            const usable = state === 'off';
            const asking = usable && asked === 'asking';
            introBody.setText(Strings.get('sync_intro') + '\n\n' + Strings.get('sync_intro_warn'));
            ui.anchor(introBody, [0.05, usable ? 0.40 : 0.30], [0.95, 0.95]);
            enableButton.root.setActive(usable && !asking);
            joinButton.root.setActive(usable && !asking);
            enableButton.label.setText(Strings.get(working ? 'sync_creating' : 'sync_enable'));
            joinButton.label.setText(Strings.get('sync_join'));
            let note = '';
            if (state === 'unsupported') note = Strings.get('sync_unsupported');
            else if (state === 'nobackend') note = Strings.get('sync_nobackend');
            else if (asking) note = Strings.get('sync_join_checking');
            else if (message) note = Strings.get(message);
            introNote.setText(note);
            // 有兩顆鈕的時候，那一行話放在鈕的上面一小條；沒有鈕就用鈕的位置
            ui.anchor(introNote, usable && !asking ? [0.05, 0.31] : [0.05, 0.06], usable && !asking ? [0.95, 0.39] : [0.95, 0.28]);
        } else if (mode === 'code') {
            const chars = viewing ? Sync.code : draft;
            codeTitle.setText(Strings.get('sync_code_title'));
            codeText.setText(chars ? twoLines(chars) : '');
            codeNote.setText(Strings.get(message || 'sync_code_note'));
            copyButton.root.setActive(canCopy());
            copyButton.label.setText(Strings.get(copiedLeft > 0 ? 'sync_copied' : 'sync_copy'));
            cancelButton.root.setActive(!viewing);
            cancelButton.label.setText(Strings.get('sync_cancel'));
            savedButton.label.setText(Strings.get(viewing ? 'sync_ok' : (working ? 'sync_creating' : 'sync_code_saved')));
            cancelButton.setEnabled(!working);
            savedButton.setEnabled(!working);
        } else if (mode === 'join') {
            joinTitle.setText(Strings.get('sync_join_title'));
            typedText.setText(slots());
            backButton.label.setText(Strings.get('sync_key_back'));
            clearButton.label.setText(Strings.get('sync_key_clear'));
            pasteButton.label.setText(Strings.get('sync_paste'));
            pasteButton.root.setActive(canPaste());
            goButton.label.setText(Strings.get('sync_join_go'));
            goButton.setEnabled(typed.length === Sync.CODE_LENGTH && !working);
            backButton.setEnabled(typed.length > 0 && !working);
            clearButton.setEnabled(typed.length > 0 && !working);
            joinMessage.setText(Strings.get(message || 'sync_join_hint'));
        } else if (mode === 'merge') {
            mergeTitle.setText(Strings.get('sync_merge_title'));
            mergeBody.setText(preview ? Strings.format('sync_merge_body', preview.cloud, preview.local, preview.differ, preview.upload) : '');
            mergeMessage.setText(message ? Strings.get(message) : '');
            mergeBackup.root.setActive(!!preview && preview.local > 0 && Store.available);
            mergeBackup.label.setText(Strings.get('sync_merge_backup'));
            mergeCancel.label.setText(Strings.get('sync_cancel'));
            mergeGo.label.setText(Strings.get(working ? 'sync_merging' : 'sync_merge_go'));
            mergeBackup.setEnabled(!working);
            mergeCancel.setEnabled(!working);
            mergeGo.setEnabled(!working);
        } else {
            const stopped = state === 'gone' || state === 'badauth';
            let status;
            if (message) status = Strings.get(message);
            else if (state === 'gone') status = Strings.get('sync_status_gone');
            else if (state === 'badauth') status = Strings.get('sync_status_badauth');
            else if (Sync.busy) status = Strings.get('sync_status_busy');
            else if (state === 'offline') status = Strings.get('sync_status_offline');
            else if (state === 'full') status = Strings.get('sync_status_full');
            else if (Sync.pending > 0) status = Strings.format('sync_status_pending', Sync.pending);
            else status = Strings.get('sync_status_ok');
            onStatus.setText(status);
            const lines = [Strings.format('sync_last', ago(Sync.lastOk))];
            if (!stopped && Sync.pending > 0 && (Sync.busy || state !== 'ok')) lines.push(Strings.format('sync_status_pending', Sync.pending));
            const usage = Sync.usage;
            if (usage && usage.limit > 0) {
                lines.push(Strings.format('sync_usage', (usage.used / 1048576).toFixed(1), Math.round(usage.limit / 1048576)));
            }
            onDetail.setText(lines.join('\n'));
            nowButton.label.setText(Strings.get('sync_now'));
            showButton.label.setText(Strings.get('sync_show_code'));
            offButton.label.setText(Strings.get(offArmed > 0 ? 'sync_turn_off_confirm' : 'sync_turn_off'));
            offButton.fill.setColor(offArmed > 0 ? C.Sun : C.Peach);
            deleteButton.label.setText(Strings.get(working ? 'sync_deleting' : (deleteArmed > 0 ? 'sync_delete_confirm' : 'sync_delete_cloud')));
            deleteButton.fill.setColor(deleteArmed > 0 ? C.Sun : C.Rose);
            nowButton.root.setActive(!stopped);
            showButton.root.setActive(!stopped);
            deleteButton.root.setActive(!stopped);
            nowButton.setEnabled(!working && !Sync.busy);
            offButton.setEnabled(!working);
            deleteButton.setEnabled(!working);
        }
    }

    // 同步的伺服器在不在：還沒開的時候，每次進這一頁問一次（開著的不用問，狀態自己會講）
    let asked = null;   // null 還沒問、'asking'、'done'
    function ask() {
        asked = 'asking';
        render();
        Sync.probe().then(() => { asked = 'done'; render(); }, () => { asked = 'done'; render(); });
    }

    function type(char) {
        if (working || typed.length >= Sync.CODE_LENGTH || !Sync.ALPHABET.includes(char)) return;
        typed += char;
        message = null;
        render();
    }

    function failed(error) {
        if (error === 'typo' || error === 'length' || error === 'badchar') return 'sync_join_typo';
        if (error === 'no-family') return 'sync_join_notfound';
        if (error === 'too-many' || error === 'no-room') return 'sync_enable_full';
        if (error === 'offline' || error === 'unsupported') return 'sync_nobackend';
        return 'sync_failed';
    }

    // ----- 每顆鈕做什麼 -----
    enableButton.action = () => {
        if (working) return;
        working = true;
        render();
        Sync.draft().then(chars => {
            draft = chars;
            viewing = false;
            go('code');
        }, e => { warn('代碼產生不出來')(e); working = false; say('sync_failed'); });
    };
    joinButton.action = () => { typed = ''; go('join'); };

    copyButton.action = () => {
        const chars = viewing ? Sync.code : draft;
        if (!chars) return;
        navigator.clipboard.writeText(Sync.groupCode(chars, '-')).then(() => { copiedLeft = 2.5; render(); }, warn('拷貝不了'));
    };
    cancelButton.action = () => { draft = null; go('intro'); };
    savedButton.action = () => {
        if (viewing) { viewing = false; go('on'); return; }
        if (!draft || working) return;
        working = true;
        message = null;
        render();
        Sync.enable(draft).then(result => {
            if (result.ok) { draft = null; go('on'); return; }
            working = false;
            say(failed(result.error), 10);
        });
    };

    backButton.action = () => { typed = typed.slice(0, -1); message = null; render(); };
    clearButton.action = () => { typed = ''; message = null; render(); };
    pasteButton.action = () => {
        navigator.clipboard.readText().then(text => {
            typed = [...Sync.cleanCode(text)].filter(char => Sync.ALPHABET.includes(char)).join('').slice(0, Sync.CODE_LENGTH);
            message = null;
            render();
        }, warn('貼不上'));
    };
    goButton.action = () => {
        if (working || typed.length !== Sync.CODE_LENGTH) return;
        working = true;
        message = 'sync_join_checking';
        messageLeft = 0;
        render();
        Sync.preview(typed).then(result => {
            if (!result.ok) { working = false; say(failed(result.error), 10); return null; }
            if (result.local > 0 && result.differ > 0) {
                // 有會被換掉的：先講清楚。順便把備份檔包好，「先備份這台」才能一按就交出去
                preview = result;
                go('merge');
                Backup.prepare().catch(() => {});
                return null;
            }
            return Sync.join(typed).then(joined => {
                if (joined.ok) { typed = ''; go('on'); return; }
                working = false;
                say(failed(joined.error), 10);
            });
        });
    };

    mergeBackup.action = () => {
        Backup.run().then(result => {
            if (result.state === 'again') say('backup_again', 10);
        }, warn('備份包不起來'));
    };
    mergeCancel.action = () => { preview = null; go('join'); };
    mergeGo.action = () => {
        if (working) return;
        working = true;
        message = null;
        render();
        Sync.join(typed).then(joined => {
            if (joined.ok) { typed = ''; preview = null; go('on'); return; }
            working = false;
            say(failed(joined.error), 10);
        });
    };

    nowButton.action = () => { Sync.run(); render(); };
    showButton.action = () => { viewing = true; go('code'); };
    offButton.action = () => {
        if (offArmed <= 0) { offArmed = CONFIRM_SECONDS; deleteArmed = 0; render(); return; }
        offArmed = 0;
        working = true;
        render();
        Sync.disable().then(() => { go('intro'); ask(); });
    };
    deleteButton.action = () => {
        if (deleteArmed <= 0) { deleteArmed = CONFIRM_SECONDS; offArmed = 0; render(); return; }
        deleteArmed = 0;
        working = true;
        render();
        Sync.deleteCloud().then(result => {
            if (result.ok) { go('intro'); say('sync_deleted', 10); ask(); return; }
            working = false;
            say(failed(result.error), 10);
        });
    };

    // ----- 開、關、每一幀 -----
    // 接了鍵盤的平板或電腦可以直接打（只有輸入代碼那一頁開著的時候聽）
    const onKey = e => {
        if (mode !== 'join' || working) return;
        if (e.key === 'Backspace') { if (typed) backButton.action(); e.preventDefault(); }
        else if (e.key === 'Enter') goButton.action();
        else if (e.key && e.key.length === 1) type(e.key.toUpperCase());
    };

    screen.onEnable(() => {
        draft = null;
        viewing = false;
        typed = '';
        preview = null;
        asked = null;
        go(Sync.on ? 'on' : 'intro');
        if (!Sync.on && Sync.state !== 'unsupported') ask();
        Sync.onChanged(render);
        window.addEventListener('keydown', onKey);
    });
    screen.onDisable(() => {
        Sync.offChanged(render);
        window.removeEventListener('keydown', onKey);
        draft = null;   // 還沒按「我存好了」就離開：那組代碼丟掉，什麼都沒發生
        typed = '';
        Backup.release();
    });

    screen.onUpdate(() => {
        const dt = rt.time.dt;
        let changed = false;
        const tick = left => {
            if (left <= 0) return left;
            const next = left - dt;
            if (next <= 0) changed = true;
            return next;
        };
        offArmed = tick(offArmed);
        deleteArmed = tick(deleteArmed);
        copiedLeft = tick(copiedLeft);
        if (messageLeft > 0) {
            messageLeft -= dt;
            if (messageLeft <= 0) { message = null; changed = true; }
        }
        if (changed) render();
    });

    // 語言一換：整頁的字重寫
    ui.bindSettings(screen, render);

    // ----- 除錯 -----
    const frame = node => {
        const a = node.toWorld(-node.w / 2, -node.h / 2), b = node.toWorld(node.w / 2, node.h / 2);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    };
    const shown = node => node.activeInHierarchy;
    screen.sync = {
        get mode() { return mode; },
        get typed() { return typed; },
        get draft() { return draft; },
        get message() { return message; },
        get working() { return working; },
        get preview() { return preview; },
        get armed() { return { off: offArmed > 0, delete: deleteArmed > 0 }; },
        /** 某顆鈕現在寫什麼字、有沒有出現。 */
        label(name) { const b = buttons[name]; return b ? { text: b.label.text, shown: shown(b.root), enabled: b.enabled } : null; },
        /** 跟手指點那顆鈕走同一條路（不含聲音）。 */
        tap(name) { const b = buttons[name]; if (b && shown(b.root) && b.enabled && b.action) b.action(); },
        /** 跟點小鍵盤上那個字一樣。 */
        press(char) { type(char); },
        /** 鈕（或小鍵盤上某個字）在螢幕上的中心，給測試對 canvas 發事件用。 */
        center(name) {
            const key = keyNodes.find(k => k.char === name);
            const node = key ? key.root : (buttons[name] ? buttons[name].root : (name === 'close' ? close.button : null));
            return node ? node.toWorld(0, 0) : null;
        },
        /** 版面檢查：現在看得到的每一段字放不放得下、有沒有東西壓到預留給 QR／掃描的那兩塊。 */
        layout() {
            const problems = [];
            let minFont = Infinity;
            const sizes = {};
            for (const t of texts) {
                if (!shown(t.node) || !t.node.text) continue;
                const obj = t.node._g.obj;
                const size = obj.style.fontSize;
                sizes[t.name] = Math.round(size * 10) / 10;
                minFont = Math.min(minFont, size);
                // 跟 ui.js 的 Best Fit 同一把尺：畫出來的高比字級多出來的那一截（行距、上下留白）不算
                const tall = obj.height - size * 0.34;
                if (obj.width > t.node.w + 6 || tall > t.node.h + 4) problems.push(t.name + ' 的字放不下（縮到 ' + sizes[t.name] + ' 還是超出）');
            }
            const hit = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
            const reserved = mode === 'code' ? ['QR', frame(qrReserved)] : mode === 'join' ? ['掃描', frame(scanReserved)] : null;
            if (reserved) {
                for (const t of texts) {
                    if (shown(t.node) && t.node.text && hit(frame(t.node), reserved[1])) problems.push(t.name + ' 壓到預留給' + reserved[0] + '的地方');
                }
                for (const name of Object.keys(buttons)) {
                    if (shown(buttons[name].root) && hit(frame(buttons[name].root), reserved[1])) problems.push(name + ' 壓到預留給' + reserved[0] + '的地方');
                }
                if (mode === 'join') {
                    for (const key of keyNodes) if (hit(frame(key.root), reserved[1])) problems.push('小鍵盤的 ' + key.char + ' 壓到預留給掃描的地方');
                }
            }
            const names = Object.keys(buttons).filter(name => shown(buttons[name].root));
            for (let i = 0; i < names.length; i++) {
                for (let j = i + 1; j < names.length; j++) {
                    if (hit(frame(buttons[names[i]].root), frame(buttons[names[j]].root))) problems.push(names[i] + ' 撞到 ' + names[j]);
                }
            }
            return { mode, problems, minFont: minFont === Infinity ? null : Math.round(minFont * 10) / 10, sizes };
        }
    };

    return screen;
}
