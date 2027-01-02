// 錄音室（家長用，從設定頁進來）：App 裡每一段聲音都可以換成自己錄的。
// 上面一排分類：卡片名稱、叫聲、小熊的話、歌名與配件、音效；中間一頁十列（兩欄五列），底下翻頁。
// 每一列：這一段是什麼、聽現在的、按住錄、還原成內建的。有錄過的那一列是黃色的。
// 規則只有一條：有錄就用錄的，沒錄用內建的。所以想錄幾段就錄幾段，不用一次錄完。
//
// 卡片名稱與小熊的話、歌名、配件名稱是中英文各一份：現在 App 是哪個語言，這裡列的、錄的就是那個語言的。
// 叫聲與音效不分語言。本來沒有叫聲的卡（兔子、每一種水果）在這裡錄了之後就有自己的聲音。
//
// 錄音怎麼蓋掉內建的寫在 core/custom.js；這裡錄的會先把頭尾的空白剪掉、太小聲的放大（Recorder 的 tidy）。
// 底下還有：備份（把這台裝置上的照片與錄音包成一個檔）、還原（把那個檔選回來）、全部清除（要按兩次）。
// 錄音鈕只有在 HTTPS／localhost 的網址上才有；沒有的時候還是可以試聽、還原、備份。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import * as assets from '../core/assets.js';
import { AppSettings } from '../core/settings.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, UsageStats, promptPath } from '../core/data.js';
import { FamilyLibrary } from '../core/family.js';
import { Store } from '../core/store.js';
import { CustomSounds } from '../core/custom.js';
import { Recorder, RecordingStore } from '../core/recorder.js';
import { recordButton } from '../core/recordbutton.js';
import { Backup } from '../core/backup.js';

const C = ui.Colors;
const COLUMNS = 2, ROWS = 5, PAGE = COLUMNS * ROWS;
const ROW_PLAIN = 0xFFFFFF, ROW_RECORDED = 0xFFE9A8;
const TAB_OFF = 0xD9EEFF;
const TABS = ['names', 'sounds', 'bear', 'titles', 'sfx'];
// 年齡組自己多出來的分類（app.group.studioTabs，例如 2～4 歲「同學的名字」）排在卡片名稱後面：
//   { id, owns(名字) 這一句台詞歸這一頁管、不列在「小熊的話」, items(pathItem) 這一頁有哪些列 }；分頁上的字是 studio_tab_{id}。
//   items 回空的時候那個分頁不出現
const SFX = ['sfx_tap', 'sfx_page', 'sfx_door', 'sfx_correct', 'sfx_chew', 'sfx_bloop'];
const MESSAGE_SECONDS = 6;
const CONFIRM_SECONDS = 4;

const warn = what => e => console.warn('[BabyApp] ' + what + '：', e && e.message ? e.message : e);

// ---------- 每個分類有哪些聲音 ----------
// 一段聲音＝{ label, color, sfx, builtin, custom(), save(blob), remove() }
//   builtin   沒錄的時候會播的那一段（沒有是 null）
//   custom()  自己錄的那一段的路徑，沒錄是 null

/** 用素材路徑當鑰匙的聲音（叫聲、小熊的話、歌名、配件、音效）。 */
function pathItem(label, color, key, builtin, sfx = false) {
    return {
        label, color, sfx, builtin,
        custom: () => CustomSounds.local(key),
        async save(blob) {
            VoiceService.forget(key);
            await CustomSounds.save(key, blob);
        },
        async remove() {
            VoiceService.forget(key);
            await CustomSounds.remove(key);
        }
    };
}

function nameItems() {
    const list = [];
    for (const deck of DeckLibrary.all) {
        for (const card of deck.playableCards()) {
            list.push({
                label: card.localizedName, color: deck.themeColor, sfx: false, builtin: card.builtinVoice,
                custom: () => CustomSounds.cardVoice(card.id, AppSettings.isEnglish),
                save: blob => RecordingStore.save(card.id, blob),
                remove: () => RecordingStore.remove(card.id)
            });
        }
    }
    return list;
}

function soundItems() {
    const list = [];
    for (const deck of DeckLibrary.all) {
        // 整組共用的那一聲排在這一組的最前面
        if (deck.fallbackSound) {
            list.push(pathItem(Strings.format('studio_shared', deck.localizedName), deck.themeColor,
                deck.fallbackSound, deck.fallbackSound));
        }
        for (const card of deck.playableCards()) {
            // 自己有叫聲的蓋那個檔；沒有的錄了之後多一個自己的（沒錄的時候播的是整組共用的）
            const key = card.sound || CustomSounds.cardSoundKey(card.id);
            list.push(pathItem(card.localizedName, deck.themeColor, key, card.sound || deck.fallbackSound));
        }
    }
    return list;
}

/** 台詞清單裡目前語言的那些；titles 是 true 給歌名與配件名稱，false 給小熊的話與數字。 */
function promptItems(titles, extras) {
    const manifest = assets.getManifest() || {};
    const paths = manifest.prompts || {}, texts = manifest.promptText || {};
    const english = AppSettings.isEnglish;
    const list = [];
    // 家人打招呼（首頁的信箱，shell/home.js 的 greeting）：有照片的家人各一列，沒有內建的；沒錄就念稱呼加「你好！」
    if (!titles) {
        FamilyLibrary.ids.forEach((id, i) => {
            if (FamilyLibrary.isPlayable(i)) list.push(pathItem(Strings.format('studio_visit', FamilyLibrary.slotLabel(i)), C.Rose, promptPath('visit_' + id + (english ? '_en' : '')), null));
        });
    }
    for (const name of Object.keys(paths)) {
        if (name.endsWith('_en') !== english) continue;
        if (name.startsWith('family_')) continue; // 家人的稱呼在家人卡那一頁錄
        if (extras.some(t => t.owns(name))) continue; // 歸這一組自己的那一頁管（同學的名字和打招呼的那幾句）
        if ((name.startsWith('song_') || name.startsWith('outfit_')) !== titles) continue;
        list.push(pathItem(texts[name] || name, titles ? C.Orchid : C.CoverYellow, paths[name], paths[name]));
    }
    return list;
}

function sfxItems() {
    const list = [];
    for (const name of SFX) {
        const path = assets.sfx(name);
        if (path) list.push(pathItem(Strings.get('studio_' + name), C.Mint, path, path, true));
    }
    return list;
}

function itemsOf(tab, extras) {
    const extra = extras.find(t => t.id === tab);
    if (extra) return extra.items(pathItem);
    switch (tab) {
        case 'names': return nameItems();
        case 'sounds': return soundItems();
        case 'bear': return promptItems(false, extras);
        case 'titles': return promptItems(true, extras);
        default: return sfxItems();
    }
}

// ---------- 小積木 ----------

/** 白邊圓角的文字鈕；字自己管（不像 ui.textButton 綁死一個字串代號）。回傳 { root, fill, label }。 */
function labelButton(name, parent, w, h, color) {
    const { root, fill } = ui.tile(name, parent, w, h, color);
    root.setRaycast(true);
    ui.addPulse(root);
    const label = ui.text('Label', root, '', 42, C.Ink);
    ui.inset(label, ui.BORDER + 4);
    ui.fitText(label, 16);
    return { root, fill, label };
}

function rowView(parent, col, row, onChanged) {
    const GAP = 0.012;
    const { root, fill } = ui.tile('Row' + (row * COLUMNS + col), parent, 0, 0, ROW_PLAIN);
    ui.anchor(root,
        [col / COLUMNS + GAP, 1 - (row + 1) / ROWS + GAP],
        [(col + 1) / COLUMNS - GAP, 1 - row / ROWS - GAP]);

    const dot = ui.circle('Dot', root, C.Sky);
    ui.place(dot, [0.045, 0.5], [0.045, 0.5], [0, 0], [24, 24]);
    const label = ui.text('Label', root, '', 38, C.Ink, { align: 'left' });
    ui.anchor(label, [0.085, 0.1], [0.6, 0.9]);
    ui.fitText(label, 15);

    const play = ui.roundButton('PlayButton', root, 'play', C.Mint, [0.68, 0.5], [0, 0], 64);
    const record = recordButton(root, [0.8, 0.5], [0, 0], 74).button;
    record.tidy = true;
    const restore = ui.roundButton('RestoreButton', root, 'eraser', C.CoverYellow, [0.92, 0.5], [0, 0], 64);

    let item = null;
    let recordingFor = null;

    const audition = () => {
        if (!item) return;
        const path = item.custom() || item.builtin;
        if (path) VoiceService.audition(path, item.sfx);
    };

    function refresh() {
        root.setActive(!!item);
        if (!item) return;
        const recorded = !!item.custom();
        fill.setColor(recorded ? ROW_RECORDED : ROW_PLAIN);
        dot.setColor(item.color);
        label.setText(item.label);
        restore.setActive(recorded);
        play.setActive(recorded || !!item.builtin);
    }

    play.onTap(() => {
        play.pulse.play();
        audition();
    });

    record.started = () => {
        // 喇叭先安靜，免得把 App 自己的聲音錄進去
        VoiceService.stopVoice();
        recordingFor = item;
    };
    record.recorded = blob => {
        const target = recordingFor;
        recordingFor = null;
        if (!target) return;
        target.save(blob).then(() => {
            UsageStats.recordingMade();
            onChanged();
            // 錄完馬上播一次給家長聽（這一列已經翻到別頁就不播了）
            if (item === target) audition();
        }).catch(warn('錄音存不起來'));
    };

    restore.onTap(() => {
        restore.pulse.play();
        const target = item;
        if (!target) return;
        VoiceService.stopVoice();
        VoiceService.playTap();
        target.remove().then(onChanged).catch(warn('還原不了'));
    });

    return {
        root,
        bind(next) { item = next; refresh(); },
        refresh,
        get item() { return item; }
    };
}

// ---------- 畫面 ----------

export function create(parent, app) {
    const screen = ui.screen('StudioScreen', parent);
    const center = [0.5, 0.5];
    const tap = () => VoiceService.playTap();

    const title = ui.text('Title', screen, Strings.get('studio'), 72, C.Ink, { outline: true });
    ui.anchor(title, [0.2, 0.9], [0.8, 0.985]);
    ui.localize(title, 'studio');

    // 一行說明；備份、還原、清除的結果也暫時顯示在這裡
    const notice = ui.text('Notice', screen, '', 28, C.Ink);
    ui.anchor(notice, [0.04, 0.825], [0.96, 0.9]);
    ui.fitText(notice, 14);

    // ----- 分類 -----

    const tabStrip = ui.child('Tabs', screen);
    ui.anchor(tabStrip, [0.03, 0.725], [0.97, 0.82]);
    ui.evenStrip(tabStrip, true, 10, 40);
    const extras = app.group.studioTabs || [];
    const tabs = [TABS[0], ...extras.map(t => t.id), ...TABS.slice(1)].map(id => {
        const view = labelButton('Tab_' + id, tabStrip, 270, 78, TAB_OFF);
        view.root.onTap(() => {
            view.root.pulse.play();
            tap();
            if (tab === id) return;
            tab = id;
            page = 0;
            VoiceService.stopVoice();
            rebuild();
        });
        return { id, view };
    });

    // ----- 列 -----

    const listArea = ui.child('List', screen);
    ui.anchor(listArea, [0.03, 0.165], [0.97, 0.715]);
    const rows = [];
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLUMNS; col++) rows.push(rowView(listArea, col, row, () => refreshRows()));
    }

    // ----- 底下那一排 -----

    const bottom = ui.child('Bottom', screen);
    ui.anchor(bottom, [0.02, 0.025], [0.98, 0.15]);
    ui.evenStrip(bottom, true, 10, 44);

    const back = labelButton('CloseButton', bottom, 230, 90, C.Mint);
    const prev = ui.roundButtonBase('PrevButton', bottom, C.Sky, center, [0, 0], 84);
    ui.addIcon(prev.button, 'arrow', 0.45).setRot(180);
    const pageLabel = ui.text('Page', bottom, '', 40, C.Ink);
    ui.size(pageLabel, 130, 80);
    ui.fitText(pageLabel, 18);
    const next = ui.roundButtonBase('NextButton', bottom, C.Sky, center, [0, 0], 84);
    ui.addIcon(next.button, 'arrow', 0.45);
    const backup = labelButton('BackupButton', bottom, 250, 90, C.Lavender);
    const restoreAll = labelButton('RestoreAllButton', bottom, 230, 90, C.Lavender);
    const clear = labelButton('ClearButton', bottom, 290, 90, C.Peach);

    // ----- 狀態 -----

    let tab = TABS[0];
    let page = 0;
    let items = [];
    let message = null, messageLeft = 0;
    let building = false;       // 按了備份、還在包
    let again = false;          // 包好了但沒能當場交出去：鈕變黃，等家長再按一下
    let clearArmed = 0;         // 「再按一次」還剩幾秒
    let busy = false;           // 正在還原

    const pageCount = () => Math.max(1, Math.ceil(items.length / PAGE));

    function showNotice() {
        if (message) {
            notice.setText(message);
            return;
        }
        const language = Strings.get('language_name');
        notice.setText(Recorder.isAvailable
            ? Strings.format('studio_notice', language)
            : Strings.format('studio_no_mic', language));
    }

    function say(text) {
        message = text;
        messageLeft = MESSAGE_SECONDS;
        showNotice();
    }

    function refreshBottom() {
        back.label.setText(Strings.get('back_settings'));
        restoreAll.label.setText(Strings.get('studio_restore'));
        const waiting = again ? Backup.ready : null;
        if (building) backup.label.setText(Strings.get('studio_backup_wait'));
        else if (waiting) backup.label.setText(Strings.format('studio_backup_save', (waiting.bytes / 1048576).toFixed(1)));
        else backup.label.setText(Strings.get('studio_backup'));
        backup.fill.setColor(waiting && !building ? C.Sun : C.Lavender);
        // 雲端同步開著的時候，這裡清掉的別台也會跟著清：第二下之前講清楚
        const synced = !!(app.sync && app.sync.on && ['ok', 'offline', 'full'].includes(app.sync.state));
        clear.label.setText(Strings.get(clearArmed > 0 ? (synced ? 'studio_clear_synced' : 'studio_clear_confirm') : 'studio_clear'));
        clear.fill.setColor(clearArmed > 0 ? C.Rose : C.Peach);
        pageLabel.setText((page + 1) + ' / ' + pageCount());
    }

    function refreshRows() {
        for (const row of rows) row.refresh();
        // 存的東西變了，包好的備份就舊了（Backup 自己會作廢那一份）
        if (again) { again = false; refreshBottom(); }
    }

    /** 分類、語言、頁數變了：整頁重排。 */
    function rebuild() {
        // 這一組自己的那幾頁：有東西可以列才出現（那一條會自己重排）；正開著卻沒了就回第一頁
        for (const extra of extras) {
            const any = extra.items(pathItem).length > 0;
            tabs.find(t => t.id === extra.id).view.root.setActive(any);
            if (tab === extra.id && !any) { tab = TABS[0]; page = 0; }
        }
        items = itemsOf(tab, extras);
        page = Math.min(page, pageCount() - 1);
        rows.forEach((row, i) => row.bind(items[page * PAGE + i] || null));
        for (const t of tabs) {
            t.view.label.setText(Strings.get('studio_tab_' + t.id));
            t.view.fill.setColor(t.id === tab ? C.Sun : TAB_OFF);
        }
        const many = pageCount() > 1;
        prev.button.setActive(many);
        next.button.setActive(many);
        pageLabel.setActive(many);
        showNotice();
        refreshBottom();
    }

    function turn(delta) {
        const count = pageCount();
        page = (page + delta + count) % count;
        VoiceService.stopVoice();
        VoiceService.playPage();
        rebuild();
    }
    prev.button.onTap(() => { prev.button.pulse.play(); turn(-1); });
    next.button.onTap(() => { next.button.pulse.play(); turn(1); });

    back.root.onTap(() => {
        back.root.pulse.play();
        VoiceService.stopVoice();
        app.show('settings');
    });

    // ----- 備份：按一下就交出去。一進錄音室就先偷偷包好（onEnable），所以按下去的當下檔已經在手上；
    //       還沒包好就按了、瀏覽器又不讓隔太久才交的時候，才會退成「鈕變黃、再按一次」-----

    backup.root.onTap(() => {
        backup.root.pulse.play();
        tap();
        if (building || busy) return;
        building = !Backup.ready && Backup.hasAnything;
        again = false;
        refreshBottom();
        Backup.run((how, built) => {
            building = false;
            refreshBottom();
            // 分享選單這時候才剛跳出來，存好了沒有要等它回來才知道
            if (how === 'share') say(Strings.format('studio_backup_shared', built.name));
        }).then(result => {
            building = false;
            if (!screen.activeInHierarchy) return;
            if (result.state === 'empty') say(Strings.get('studio_backup_empty'));
            else if (result.state === 'saved') {
                say(Strings.format(result.how === 'share' ? 'studio_backup_saved' : 'studio_backup_done', result.built.name));
            } else if (result.state === 'again') {
                again = true;
                say(Strings.format('studio_backup_ready', result.built.files));
            }
            refreshBottom();
        }).catch(e => {
            building = false;
            refreshBottom();
            say(Strings.get('studio_backup_failed'));
            warn('備份包不起來')(e);
        });
    });

    // ----- 還原 -----

    restoreAll.root.onTap(() => {
        restoreAll.root.pulse.play();
        tap();
        if (busy || building) return;
        // 選檔視窗要在點擊的當下開
        Backup.pick().then(file => {
            if (!file) return null;
            busy = true;
            say(Strings.get('studio_restore_wait'));
            return Backup.restore(file).then(count => {
                say(Strings.format('studio_restore_done', count));
                // 照片、錄音、家人卡的快取都是舊的：整頁重來一次最乾淨
                setTimeout(() => location.reload(), 1500);
            });
        }).catch(e => {
            busy = false;
            say(Strings.get('studio_restore_failed'));
            warn('還原不了')(e);
        });
    });

    // ----- 全部清除：要按兩次 -----

    clear.root.onTap(() => {
        clear.root.pulse.play();
        tap();
        if (busy) return;
        if (clearArmed <= 0) {
            clearArmed = CONFIRM_SECONDS;
            refreshBottom();
            return;
        }
        clearArmed = 0;
        VoiceService.stopVoice();
        Promise.all([RecordingStore.deleteAll(), CustomSounds.removeAll()]).then(([names, paths]) => {
            for (const path of paths) VoiceService.forget(path);
            say(Strings.format('studio_cleared', names + paths.length));
            refreshRows();
            refreshBottom();
        }).catch(warn('清不掉'));
    });

    screen.onUpdate(() => {
        const dt = rt.time.dt;
        if (messageLeft > 0) {
            messageLeft -= dt;
            if (messageLeft <= 0) { message = null; showNotice(); }
        }
        if (clearArmed > 0) {
            clearArmed -= dt;
            if (clearArmed <= 0) refreshBottom();
        }
    });

    // 一打開、語言一換：整頁重排（列的是目前語言的那些）
    ui.bindSettings(screen, () => {
        clearArmed = 0;
        rebuild();
    });
    const storeOk = Store.available;
    // 先把備份檔包好等著，家長按「備份」的那一下才能當場交出去
    screen.onEnable(() => {
        if (storeOk && Backup.hasAnything) Backup.prepare().catch(warn('備份包不起來'));
    });
    screen.onDisable(() => {
        VoiceService.stopVoice();
        message = null;
        messageLeft = 0;
        again = false;
        building = false;
        clearArmed = 0;
        Backup.release();
    });

    backup.root.setActive(storeOk);
    restoreAll.root.setActive(storeOk);
    clear.root.setActive(storeOk);

    /** 檢查用。 */
    screen.studio = {
        rows,
        get tab() { return tab; },
        get page() { return page; },
        get pages() { return pageCount(); },
        get items() { return items; },
        get built() { return Backup.ready; },
        get again() { return again; },
        get notice() { return notice.text; }
    };
    return screen;
}
