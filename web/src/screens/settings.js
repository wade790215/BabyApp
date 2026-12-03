// 家長用的設定頁：四個開關（音效、語音、顯示文字、會動的背景）、語言切換、六個背景色塊，
// 還有一行小統計（今天翻了幾張、最愛哪張、錄了幾段、找對幾次、數了幾回）。改了就立刻存起來，不需要「儲存」按鈕。
// 對應 Unity 的 SettingsScreen ＋ ToggleRow ＋ Builder 的 CreateSettingsScreen。
// 底下三顆：清除錄音、回首頁、家人卡。照片與錄音存在這台裝置的瀏覽器裡（core/store.js）；
// 存不了的瀏覽器（無痕模式之類）左右兩顆不出現。
import * as ui from '../core/ui.js';
import { AppSettings, Backgrounds } from '../core/settings.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, UsageStats } from '../core/data.js';
import { Store } from '../core/store.js';
import { RecordingStore } from '../core/recorder.js';
import { FamilyLibrary } from '../core/family.js';
import { Offline } from '../core/offline.js';

const C = ui.Colors;
const ON_COLOR = 0x34C759, OFF_COLOR = 0xBDBDBD;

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
    const sfx = toggleRow(panel, 'sfx', 0.86, 0.155, 0.38, v => { AppSettings.sfxEnabled = v; tap(); });
    const voice = toggleRow(panel, 'voice', 0.86, 0.645, 0.87, v => { AppSettings.voiceEnabled = v; tap(); });
    const labels = toggleRow(panel, 'labels', 0.68, 0.155, 0.38, v => { AppSettings.showLabels = v; tap(); });
    const ambient = toggleRow(panel, 'ambient', 0.68, 0.645, 0.87, v => { AppSettings.ambientEnabled = v; tap(); });

    rowLabel(panel, 'language', 0.49);
    const language = ui.textButton('LanguageButton', panel, 'language_name', C.Mint, [0.78, 0.49], [0, 0], [240, 80]);
    language.button.onTap(() => {
        language.button.pulse.play();
        AppSettings.isEnglish = !AppSettings.isEnglish;
        tap();
    });

    rowLabel(panel, 'background', 0.29);
    const rings = [];
    Backgrounds.forEach((option, i) => {
        const { button, ring } = ui.colorButton('Background' + i, panel, option.color, [0.42 + 0.085 * i, 0.29]);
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

    const close = ui.textButton('CloseButton', screen, 'back_home', C.Mint, [0.5, 0.085], [0, 0], [300, 96]);
    close.button.onTap(() => {
        close.button.pulse.play();
        app.goHome();
    });

    const clearRecordings = ui.textButton('ClearRecordingsButton', screen, 'clear_recordings', C.Peach, [0.2, 0.085], [0, 0], [340, 96]);
    clearRecordings.button.onTap(() => {
        clearRecordings.button.pulse.play();
        VoiceService.stopVoice();
        tap();
        RecordingStore.deleteAll().then(refresh)
            .catch(e => console.warn('[BabyApp] 錄音清不掉：', e && e.message ? e.message : e));
    });
    // 家人相片卡的編輯入口：只有家長會到這裡
    const family = ui.textButton('FamilyButton', screen, 'family_cards', C.Rose, [0.8, 0.085], [0, 0], [300, 96]);
    family.button.onTap(() => {
        family.button.pulse.play();
        tap();
        app.show('family');
    });
    clearRecordings.button.setActive(Store.available);
    family.button.setActive(Store.available && app.has('family'));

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
    }
    ui.bindSettings(screen, refresh);

    return screen;
}
