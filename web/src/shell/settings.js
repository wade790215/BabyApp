// 家長用的設定頁：四個開關（音效、語音、顯示文字、會動的背景）、語言切換、六個背景色塊，
// 還有一行小統計（今天翻了幾張、最愛哪張、錄了幾段、找對幾次、數了幾回）。改了就立刻存起來，不需要「儲存」按鈕。
// 對應 Unity 的 SettingsScreen ＋ ToggleRow ＋ Builder 的 CreateSettingsScreen。
// 底下三顆：錄音室、回首頁、家人卡。照片與錄音存在這台裝置的瀏覽器裡（core/store.js）；
// 存不了的瀏覽器（無痕模式之類）家人卡那顆不出現（錄音室還在：可以試聽）。
// 「清除錄音」搬進錄音室了（2026-12-04），在那裡要按兩次才清。
// 面板裡還有一長條「備份」（2026-12-05）：有新的照片或錄音還沒備份就變黃，按一下就把備份檔交出去。
// 離線那一行的右邊有很小的一行版本（2026-12-13；打包出來的那一份才有，見下面 version 那一段）。
// 右上角一顆「？」開給大人看的說明（shell/help.js）；在 iPad 的 Safari 分頁裡開的時候，
// 離線那行小字的位置換成一條「加到主畫面」。
// 備份那一條的右邊有一條「雲端同步」（2026-12-14）：寫著同步的狀態，點了進雲端同步頁（shell/sync.js）。
import * as ui from '../core/ui.js';
import { AppSettings, Backgrounds } from '../core/settings.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, UsageStats } from '../core/data.js';
import { Store } from '../core/store.js';
import { FamilyLibrary } from '../core/family.js';
import { Backup } from '../core/backup.js';

const C = ui.Colors;
const ON_COLOR = 0x34C759, OFF_COLOR = 0xBDBDBD;
const BACKUP_OK = 0xE9ECF3; // 備份檔交出去之後沒有新的東西：那一條是不搶眼的淡灰
const SYNC_BAR = 0xD6ECFB;  // 雲端同步那一條：淡天空藍
// 備份條和同步條排在同一列（面板寬高的比例）。沒有雲端同步那一頁的時候，備份條自己佔一整條
const BAR_Y = [0.197, 0.303];
const BACKUP_BAR = [0.03, 0.655], SYNC_BAR_X = [0.67, 0.97], BACKUP_ALONE = [0.128, 0.872];

/** 設定頁一列左邊的名稱，x、y 是面板寬高的百分比。 */
function rowLabel(parent, key, y, x = 0.22) {
    const label = ui.text(key + 'Label', parent, Strings.get(key), 56, C.Ink);
    ui.place(label, [x, y], [x, y], [0, 0], [320, 76]);
    ui.fitText(label, 24);
    ui.localize(label, key);
    return label;
}

/** 一個開關：左邊一個名稱（中心在 labelX），右邊一顆開／關（中心在 toggleX）。 */
function toggleRow(parent, key, y, labelX, toggleX, onChanged) {
    rowLabel(parent, key, y, labelX);
    const { root, fill } = ui.tile(key + 'Toggle', parent, 200, 80, OFF_COLOR);
    ui.place(root, [toggleX, y], [toggleX, y], [0, 0], [200, 80]);
    root.setRaycast(true);
    ui.addPulse(root);
    const state = ui.text('State', root, Strings.get('on'), 52, 0xFFFFFF);
    ui.inset(state, ui.BORDER);
    ui.fitText(state, 20);

    let value = false;
    const row = {
        /** 設定顯示狀態；notify 為 true 時會叫 onChanged。 */
        set(v, notify) {
            value = v;
            fill.setColor(v ? ON_COLOR : OFF_COLOR);
            state.setText(Strings.get(v ? 'on' : 'off'));
            if (notify) onChanged(v);
        }
    };
    root.onTap(() => row.set(!value, true));
    return row;
}

export function create(parent, app) {
    const screen = ui.screen('SettingsScreen', parent);
    const tap = () => VoiceService.playTap();

    const title = ui.text('Title', screen, Strings.get('settings'), 76, C.Ink, { outline: true });
    ui.anchor(title, [0.2, 0.86], [0.8, 0.98]);
    ui.localize(title, 'settings');

    // 面板用百分比，上面留標題、下面留「回首頁」，矮螢幕上三者也不會疊
    const { root: panel } = ui.tile('Panel', screen, 0, 0, 0xFFFFFF);
    ui.anchor(panel, [0.08, 0.17], [0.92, 0.84]);

    // 四個開關排兩欄兩列
    const sfx = toggleRow(panel, 'sfx', 0.89, 0.155, 0.38, v => { AppSettings.sfxEnabled = v; tap(); });
    const voice = toggleRow(panel, 'voice', 0.89, 0.645, 0.87, v => { AppSettings.voiceEnabled = v; tap(); });
    const labels = toggleRow(panel, 'labels', 0.735, 0.155, 0.38, v => { AppSettings.showLabels = v; tap(); });
    const ambient = toggleRow(panel, 'ambient', 0.735, 0.645, 0.87, v => { AppSettings.ambientEnabled = v; tap(); });

    // 語言和年齡排同一列兩欄（2026-12-23 多了年齡）
    rowLabel(panel, 'language', 0.575, 0.155);
    const language = ui.textButton('LanguageButton', panel, 'language_name', C.Mint, [0.38, 0.575], [0, 0], [200, 80]);
    language.button.onTap(() => {
        language.button.pulse.play();
        AppSettings.isEnglish = !AppSettings.isEnglish;
        tap();
    });

    // 年齡：點一下換到這一組的下一檔（2～4 歲那一組是 2～3 歲／3～4 歲），把每個玩法的難度鈕一次設到那一檔。
    // 有哪幾檔、每一檔設什麼由現在的年齡組交過來（app.group.levels）；沒有分檔的組就沒有這一列。
    // 之後在玩法裡按住鈕還是可以單獨換；再切一次年齡會蓋掉個別調過的（說明頁有寫）。
    const levels = app.group.levels;
    let showAge = () => {};
    if (levels) {
        rowLabel(panel, 'age', 0.575, 0.645);
        const at = () => Math.max(0, levels.bands.findIndex(b => b.id === levels.band()));
        const age = ui.textButton('AgeButton', panel, levels.bands[0].label, C.Mint, [0.87, 0.575], [0, 0], [200, 80]);
        showAge = () => age.label.setText(Strings.get(levels.bands[at()].label));
        const switchAge = () => {
            age.button.pulse.play();
            levels.apply(levels.bands[(at() + 1) % levels.bands.length].id);
            showAge();
            tap();
        };
        age.button.onTap(switchAge);
        screen.age = {
            get band() { return levels.band(); },
            get text() { return age.label.text; },
            tap() { switchAge(); },
            center() {
                const g = age.button.toWorld(0, 0), r = app.pixi.canvas.getBoundingClientRect();
                return { x: Math.round(g.x + r.left), y: Math.round(g.y + r.top) };
            }
        };
    }

    rowLabel(panel, 'background', 0.41);
    const rings = [];
    Backgrounds.forEach((option, i) => {
        const { button, ring } = ui.colorButton('Background' + i, panel, option.color, [0.42 + 0.085 * i, 0.41]);
        button.onTap(() => {
            button.pulse.play();
            AppSettings.backgroundIndex = i;
            tap();
        });
        rings.push(ring);
    });

    // 給家長看的一行小統計
    const stats = ui.text('Stats', panel, '', 32, C.Ink);
    ui.anchor(stats, [0.04, 0.02], [0.96, 0.11]);
    ui.fitText(stats, 18);

    // 這裡原本有一行小字講離線的檔存了多少（「已經存在這台平板上，沒有網路也能玩」），2026-12-14 使用者說拿掉。
    // 離線功能本身沒動；存了幾個檔用 ?debug 看 __babyapp.Offline.state（supported、cached、total）。

    // 在 iPad／iPhone 的 Safari 分頁裡開的（navigator.standalone === false）：統計上面那一行出現一條淡黃底的
    // 「加到主畫面」，點了打開說明頁。從主畫面開（true）、不是 iOS（undefined）都不出現。只看這個屬性、不讀 User-Agent
    // （iPadOS 的 Safari 預設送桌面版的）。顏色不用備份條的那種黃：兩條緊鄰，同色會像兩個警告。
    const addHome = ui.rounded('AddToHome', panel, C.CoverYellow, 1, 24);
    ui.anchor(addHome, [0.03, 0.115], [0.97, 0.185]);
    addHome.setRaycast(true);
    ui.addPulse(addHome, 1.02);
    const addHomeLabel = ui.text('Label', addHome, Strings.get('add_home'), 26, C.Ink);
    ui.inset(addHomeLabel, 6);
    ui.fitText(addHomeLabel, 14);
    ui.localize(addHomeLabel, 'add_home');
    addHome.onTap(() => {
        addHome.pulse.play();
        tap();
        app.show('help');
    });

    // 線上那一份是哪個版本（2026-12-13）：打包時 tools/web-pack.py 寫的 version.json（git 的短 hash、打包時間、
    // 打包當下工作區有沒有還沒 commit 的改動）。很小、很淡的一行，放在統計上面那一行的右邊；大人回報「某某壞了」時看得到平板上是哪一版，
    // 也看得出改版之後換過去了沒。本機（web/ 直接開）沒有這個檔＝不顯示；抓不到、讀不懂都當作沒有，不報錯。只抓一次。
    const version = ui.text('Version', panel, '', 20, C.Ink, { align: 'right' });
    ui.anchor(version, [0.66, 0.115], [0.97, 0.185]);   // 4:3 的平板上面板比較窄，留到三成寬才排得成一行
    ui.fitText(version, 12);
    version.setGAlpha(0.5);
    let versionInfo = null, versionAsked = false;
    function showVersion() {
        const label = versionInfo
            ? versionInfo.commit + (versionInfo.dirty ? '+' : '') + (versionInfo.built ? ' · ' + versionInfo.built.slice(5) : '')
            : '';   // 例：「版本 b46ab65 · 12-13 19:05」；打包時有還沒 commit 的改動是「b46ab65+」
        // 空白全部換成不換行的：這一行寧可縮小也不要折成兩行
        version.setText(label ? Strings.format('version_line', label).replace(/ /g, ' ') : '');
        version.setActive(!!label);
        // 有版本要顯示時，「加到主畫面」那一條讓出右邊那一段，才不會疊在一起
        ui.anchor(addHome, [0.03, 0.115], [label ? 0.65 : 0.97, 0.185]);
    }
    function askVersion() {
        if (versionAsked) return;
        versionAsked = true;
        fetch('version.json').then(r => (r.ok ? r.json() : null)).then(info => {
            if (!info || typeof info.commit !== 'string' || !/^[0-9a-z]{4,40}$/i.test(info.commit)) return;
            versionInfo = { commit: info.commit, dirty: info.dirty === true, built: typeof info.built === 'string' ? info.built.slice(0, 16) : '' };
            showVersion();
        }).catch(() => {});
    }
    screen.onEnable(askVersion);
    // 除錯用：現在顯示的版本；show(info) 塞一個假的進來看版面（本機沒有 version.json）
    screen.version = {
        get info() { return versionInfo; },
        get shown() { return version.active; },
        show(info) { versionInfo = info; showVersion(); }
    };

    // 備份：一長條的鈕，寫著照片和錄音的備份檔交出去了沒；有新的還沒備份就變黃。按一下就把備份檔交出去
    // （進設定頁時先偷偷包好，見 core/backup.js）。這台上沒有照片也沒有錄音時整條不出現。
    // 字只說「交出備份」、不說「備份過了」（2026-12-13）：檔有沒有真的存好我們看不到，所以請大人到「檔案」確認。
    const hasSync = app.has('sync') && !!app.sync;
    const backupSpan = hasSync ? BACKUP_BAR : BACKUP_ALONE;
    const backup = ui.tile('BackupButton', panel, 0, 0, BACKUP_OK);
    ui.anchor(backup.root, [backupSpan[0], BAR_Y[0]], [backupSpan[1], BAR_Y[1]]);
    backup.root.setRaycast(true);
    ui.addPulse(backup.root);
    // 一行寫完、放不下就縮字，不折行（備份條變窄之後折成兩行會頂到上下緣）
    const backupLabel = ui.text('Label', backup.root, '', 30, C.Ink, { bestFit: [14, 30] });
    ui.inset(backupLabel, ui.BORDER);
    let backupBusy = false;     // 還在包
    let backupNote = null;      // 暫時蓋掉平常那行字的話（'backup_share'、'backup_again'）

    function when(at) {
        const day = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
        const days = Math.round((day(Date.now()) - day(at)) / 86400000);
        if (days <= 0) return Strings.get('backup_today');
        if (days === 1) return Strings.get('backup_yesterday');
        return Strings.format('backup_days', days);
    }

    function showBackup() {
        const status = Store.available ? Backup.status : { files: 0 };
        backup.root.setActive(status.files > 0);
        if (status.files === 0) return;
        let text;
        if (backupBusy) text = Strings.get('backup_wait');
        else if (backupNote) text = Strings.get(backupNote);
        else if (status.at <= 0) text = Strings.format('backup_never', status.files);
        else if (status.needed) text = Strings.format('backup_stale', when(status.at));
        else text = Strings.format('backup_ok', when(status.at));
        backupLabel.setText(text);
        backup.fill.setColor(status.needed || backupNote === 'backup_again' ? C.Sun : BACKUP_OK);
    }

    backup.root.onTap(() => {
        backup.root.pulse.play();
        tap();
        if (backupBusy) return;
        backupBusy = !Backup.ready;
        backupNote = null;
        showBackup();
        Backup.run(how => {
            backupBusy = false;
            // 分享選單這時候才剛跳出來，存好了沒有要等它回來才知道
            backupNote = how === 'share' ? 'backup_share' : null;
            showBackup();
        }).then(result => {
            backupBusy = false;
            backupNote = result.state === 'again' ? 'backup_again' : null;
            showBackup();
        }).catch(e => {
            backupBusy = false;
            backupNote = null;
            showBackup();
            console.warn('[BabyApp] 備份包不起來：', e && e.message ? e.message : e);
        });
    });

    screen.onEnable(() => {
        backupBusy = false;
        backupNote = null;
        // 有新的還沒備份才先包（都備份過了的話，家長多半不會按）
        if (Store.available && Backup.status.needed) Backup.prepare().catch(() => {});
    });
    screen.onDisable(() => Backup.release());

    // 雲端同步：一條寫著狀態的鈕，點了進雲端同步頁。有那一頁就一直在（還不能用也照實寫），
    // 不像備份條——沒有照片也沒有錄音時備份條會藏起來。
    const syncBar = ui.tile('SyncButton', panel, 0, 0, SYNC_BAR);
    ui.anchor(syncBar.root, [SYNC_BAR_X[0], BAR_Y[0]], [SYNC_BAR_X[1], BAR_Y[1]]);
    syncBar.root.setRaycast(true);
    ui.addPulse(syncBar.root);
    const syncLabel = ui.text('Label', syncBar.root, '', 28, C.Ink, { bestFit: [14, 28] });
    ui.inset(syncLabel, ui.BORDER);
    syncBar.root.setActive(hasSync);
    syncBar.root.onTap(() => {
        syncBar.root.pulse.play();
        tap();
        app.show('sync');
    });

    function syncWhen(at) {
        const minutes = Math.floor((Date.now() - at) / 60000);
        if (minutes < 1) return Strings.get('sync_just_now');
        if (minutes < 60) return Strings.format('sync_minutes', minutes);
        return when(at);
    }

    function showSync() {
        if (!hasSync) return;
        const sync = app.sync;
        const state = sync.state;
        let text;
        if (state === 'unsupported') text = Strings.get('sync_bar_unsupported');
        else if (state === 'off' || state === 'nobackend') text = Strings.get('sync_bar_off');
        else if (state === 'gone') text = Strings.get('sync_bar_gone');
        else if (state === 'badauth') text = Strings.get('sync_bar_badauth');
        else if (sync.busy) text = Strings.get('sync_bar_busy');
        else if (state === 'offline') text = Strings.get('sync_bar_offline');
        else if (state === 'full') text = Strings.get('sync_bar_full');
        else if (sync.pending > 0) text = Strings.format('sync_bar_pending', sync.pending);
        else text = Strings.format('sync_bar_ok', sync.lastOk ? syncWhen(sync.lastOk) : Strings.get('sync_never'));
        syncLabel.setText(text);
        syncBar.fill.setColor(state === 'gone' || state === 'badauth' || state === 'full' ? C.Sun : SYNC_BAR);
    }
    if (hasSync) {
        screen.onEnable(() => app.sync.onChanged(showSync));
        screen.onDisable(() => app.sync.offChanged(showSync));
    }
    // 除錯用：兩條鈕現在寫什麼、字縮到多小（最長的那幾句在 4:3 的平板上要量）
    screen.bars = {
        get backup() { return { shown: backup.root.active, text: backupLabel.text, font: backupLabel._g.obj.style.fontSize }; },
        get sync() { return { shown: syncBar.root.active, text: syncLabel.text, font: syncLabel._g.obj.style.fontSize }; },
        /** 塞一句字進去量（不改狀態，下次重整就蓋掉）。 */
        measure(which, text) {
            const label = which === 'sync' ? syncLabel : backupLabel;
            label.setText(text);
            return label._g.obj.style.fontSize;
        }
    };

    const close = ui.textButton('CloseButton', screen, 'back_home', C.Mint, [0.5, 0.085], [0, 0], [300, 96]);
    close.button.onTap(() => {
        close.button.pulse.play();
        app.goHome();
    });

    // 錄音室：每一段聲音都可以換成自己錄的；備份、還原、清除也在裡面
    const studio = ui.textButton('StudioButton', screen, 'studio', C.Peach, [0.2, 0.085], [0, 0], [300, 96]);
    studio.button.onTap(() => {
        studio.button.pulse.play();
        tap();
        app.show('studio');
    });
    // 家人相片卡的編輯入口：只有家長會到這裡
    const family = ui.textButton('FamilyButton', screen, 'family_cards', C.Rose, [0.8, 0.085], [0, 0], [300, 96]);
    family.button.onTap(() => {
        family.button.pulse.play();
        tap();
        app.show('family');
    });
    studio.button.setActive(app.has('studio'));
    family.button.setActive(Store.available && app.has('family'));

    // 給大人看的說明：畫面右上角一顆「？」（設定頁是大人的地方，鈕上可以用字）
    const help = ui.roundButtonBase('HelpButton', screen, C.Sky, [1, 1], [-75, -72], 100);
    const helpMark = ui.text('Mark', help.button, '?', 60, C.Ink);
    ui.inset(helpMark, ui.BORDER);
    help.button.onTap(() => {
        help.button.pulse.play();
        tap();
        app.show('help');
    });
    help.button.setActive(app.has('help'));

    // 左上角：換到別的年齡組（2027-01-01；整頁重新開，所以要按兩次。現在有 2～4 歲和三、四年級兩組，按了到下一組）
    const groups = app.groups, others = groups ? groups.list.filter(g => g.id !== groups.current) : [];
    const group = ui.textButton('GroupButton', screen, 'group_again', C.Sky, [0, 1], [188, -72], [326, 84]);
    let groupArmed = false, groupTimer = 0;
    const showGroup = () => {
        if (!others.length) return;
        const name = AppSettings.isEnglish ? others[0].titleEn : others[0].title;
        group.label.setText(groupArmed ? Strings.get('group_again') : Strings.format('group_go', name));
    };
    const disarm = () => { clearTimeout(groupTimer); groupArmed = false; showGroup(); };
    group.button.setActive(others.length > 0);
    group.button.onTap(() => {
        group.button.pulse.play();
        tap();
        if (groupArmed) { disarm(); groups.choose(others[0].id); return; }
        groupArmed = true;
        showGroup();
        groupTimer = setTimeout(disarm, 4000);
    });
    ui.bindSettings(group.label, showGroup);         // 切語言時 textButton 會先把字放回預設的那一句，接著這裡改成現在該寫的
    screen.onDisable(disarm);
    screen.group = { get text() { return group.label.text; }, get shown() { return group.button.active; } };     // 除錯

    function topCardName() {
        const id = UsageStats.topCardId();
        if (!id) return Strings.get('none');
        // 家人卡不在 DeckLibrary 裡，另外查
        const familyName = FamilyLibrary.cardName(id);
        if (familyName) return familyName;
        for (const deck of DeckLibrary.all) {
            for (const card of deck.cards) {
                if (card && card.id === id) return card.localizedName;
            }
        }
        return Strings.get('none');
    }

    function refresh() {
        sfx.set(AppSettings.sfxEnabled, false);
        voice.set(AppSettings.voiceEnabled, false);
        labels.set(AppSettings.showLabels, false);
        ambient.set(AppSettings.ambientEnabled, false);
        const selected = AppSettings.backgroundIndex;
        rings.forEach((ring, i) => ring.setEnabled(i === selected));
        stats.setText(Strings.format('stats', UsageStats.todayViews, topCardName(), UsageStats.recordings,
            UsageStats.findCorrect, UsageStats.countRounds));
        showAge();
        showGroup();
        showBackup();
        showSync();
        showVersion();
        // 每次進來重看一次（不在建畫面時算死）
        const inSafariTab = app.has('help') && navigator.standalone === false;
        addHome.setActive(inSafariTab);
    }
    ui.bindSettings(screen, refresh);

    return screen;
}
