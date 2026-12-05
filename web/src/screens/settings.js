// 家長用的設定頁：四個開關（音效、語音、顯示文字、會動的背景）、語言切換、六個背景色塊，
// 還有一行小統計（今天翻了幾張、最愛哪張、錄了幾段、找對幾次、數了幾回）。改了就立刻存起來，不需要「儲存」按鈕。
// 對應 Unity 的 SettingsScreen ＋ ToggleRow ＋ Builder 的 CreateSettingsScreen。
// 底下三顆：錄音室、回首頁、家人卡。照片與錄音存在這台裝置的瀏覽器裡（core/store.js）；
// 存不了的瀏覽器（無痕模式之類）家人卡那顆不出現（錄音室還在：可以試聽）。
// 「清除錄音」搬進錄音室了（2026-12-04），在那裡要按兩次才清。
// 面板裡還有一長條「備份」（2026-12-05）：有新的照片或錄音還沒備份就變黃，按一下就把備份檔交出去。
// 右上角一顆「？」開給大人看的說明（screens/help.js）；在 iPad 的 Safari 分頁裡開的時候，
// 離線那行小字的位置換成一條「加到主畫面」。
import * as ui from '../core/ui.js';
import { AppSettings, Backgrounds } from '../core/settings.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, UsageStats } from '../core/data.js';
import { Store } from '../core/store.js';
import { FamilyLibrary } from '../core/family.js';
import { Offline } from '../core/offline.js';
import { Backup } from '../core/backup.js';

const C = ui.Colors;
const ON_COLOR = 0x34C759, OFF_COLOR = 0xBDBDBD;
const BACKUP_OK = 0xE9ECF3; // 都備份過了：那一條是不搶眼的淡灰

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

    rowLabel(panel, 'language', 0.575);
    const language = ui.textButton('LanguageButton', panel, 'language_name', C.Mint, [0.78, 0.575], [0, 0], [240, 80]);
    language.button.onTap(() => {
        language.button.pulse.play();
        AppSettings.isEnglish = !AppSettings.isEnglish;
        tap();
    });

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

    // 離線的檔存了多少（只有 HTTPS 的網址上有；沒有這個功能時這一行是空的）
    const offline = ui.text('Offline', panel, '', 26, C.Ink);
    ui.anchor(offline, [0.04, 0.115], [0.96, 0.185]);
    ui.fitText(offline, 14);
    offline.setGAlpha(0.6);
    const showOffline = () => {
        const s = Offline.state;
        if (!s.supported || s.total === 0) offline.setText('');
        else if (s.cached >= s.total) offline.setText(Strings.get('offline_ready'));
        else offline.setText(Strings.format('offline_progress', s.cached, s.total));
    };
    screen.onEnable(() => Offline.onChanged(showOffline));
    screen.onDisable(() => Offline.offChanged(showOffline));

    // 在 iPad／iPhone 的 Safari 分頁裡開的（navigator.standalone === false）：離線那行的位置換成一條淡黃底的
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

    // 備份：一長條的鈕，寫著照片和錄音備份過了沒；有新的還沒備份就變黃。按一下就把備份檔交出去
    // （進設定頁時先偷偷包好，見 core/backup.js）。這台上沒有照片也沒有錄音時整條不出現。
    const backup = ui.tile('BackupButton', panel, 1000, 66, BACKUP_OK);
    ui.place(backup.root, [0.5, 0.25], [0.5, 0.25], [0, 0], [1000, 66]);
    backup.root.setRaycast(true);
    ui.addPulse(backup.root);
    const backupLabel = ui.text('Label', backup.root, '', 30, C.Ink);
    ui.inset(backupLabel, ui.BORDER);
    ui.fitText(backupLabel, 14);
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
        showOffline();
        showBackup();
        // 每次進來重看一次（不在建畫面時算死）
        const inSafariTab = app.has('help') && navigator.standalone === false;
        addHome.setActive(inSafariTab);
        offline.setActive(!inSafariTab);
    }
    ui.bindSettings(screen, refresh);

    return screen;
}
