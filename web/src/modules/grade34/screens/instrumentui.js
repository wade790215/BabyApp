// 營地樂器幾個畫面共用的東西（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.2、2.5）。
// S1：聲音的總線（總音量 → 壓縮器 → 喇叭）和上方列的「‹ 返回」。
// S3：音名切換鈕（C D E／Do Re Mi，記在這台裝置）、「？」說明面板（給大人看；文字在下面的 HELP，鋼琴和單簧管共用）、
//     「兩個設定都關才靜音」的那一行小字。整條上方列用 instrumentBar 一次建好。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { AppSettings, prefs } from '../../../core/settings.js';
import { T, button, sheet } from '../theme.js';
import { loadNameMode, saveNameMode, otherMode } from '../music/notes.js';

/**
 * 「？」說明面板的字（規格 2.8 的草稿，等使用者看過再定）。common 兩個樂器都有；piano、clarinet 只在那個樂器的面板上。
 * 要改說明只改這裡。中文夾英文的地方照專案習慣用不斷行空白（ ）。
 */
export const HELP = {
    title: '給大人看的說明',
    common: [
        '這是自由彈奏，沒有分數，也不用照著彈。',
        '四指或五指在螢幕上滑，會被 iPad 當成切換 App，網頁擋不掉。請到「設定」關掉多工處理的手勢：iPadOS 14 在「設定 › 主畫面與 Dock › 多工處理」；較新的版本位置不同（依版本不同，可能在「設定 › 主畫面與多工處理」或「設定 › 一般 › 手勢」）。',
        '沒聲音的話，先看 iPad 有沒有開靜音（側邊開關或控制中心）。幼兒那邊設定裡的語音和音效兩個都關，樂器也會沒聲音。',
        '只適合平板，手機放不下。',
        '在電腦上可以用鍵盤彈（給大人測試用；按過一次鍵盤，琴鍵和孔上才會出現對應的字母）。一般的電腦鍵盤同時按太多鍵會漏鍵，單簧管的低音要九個鍵一起按，可能按不出來；真正的測試還是用平板。'
    ],
    /** 有曲子可以選的時候，第一條換成這一句（沒有這一筆的樂器、或一首曲子都看不到，照舊用 common 的第一條）。 */
    songs: {
        piano: '平常是自由彈奏。按「選曲」可以照著曲子彈，會等你彈對才往下，沒有分數、彈錯也沒關係。'
    },
    piano: [
        '鋼琴：可以同時按好幾個鍵（和弦），手指在琴鍵上滑過去就是滑奏。換音域用上面的「八度」鈕，或點一下 88 鍵的小圖，跳到最近的 C。鋼琴是橫的，平板要橫著放；方向鎖定在直向也沒關係，把平板轉成橫的就可以，畫面上下顛倒的話就往另一邊轉。'
    ],
    clarinet: [
        '單簧管照真的貝姆式指法，右手拇指按住「出聲」就是吹氣；按住換指法是圓滑奏、點一下是斷奏。畫面上寫的是譜上的音，實際聲音比寫的低一個全音（降 B 調）。指法表還沒有請會吹單簧管的人核對過；C♯6 以上不保證。',
        '平板直著平放在桌上，單簧管直直畫在中間：吹嘴在下（靠自己）、喇叭口在上，就像低頭看自己手上的樂器。左手在下半、從左邊伸進來，右手在上半、從右邊伸進來；每個孔旁邊寫著用哪根手指（食指、中指、無名指），左小指鍵在管子左邊中間、右小指鍵在管子右邊最上面。左手拇指是左邊斜放的一條，分三段，由上到下：上段＝拇指孔、中段＝拇指孔加高音鍵、下段＝只有高音鍵（吹喉音的 B♭），手指按著往下滑就換段。右手拇指按右邊的「出聲」。平放時 iPad 可能自己轉成橫的，建議先在控制中心鎖定直向。按法認不得的時候只有很小聲的氣聲，左上角會寫最接近哪個音、差哪個鍵；寫著「指法未核對」的是替代指法、高音域，或有幾個鍵被當成不影響音高。'
    ]
};

/** 說明面板上實際列出來的幾條（kind：'piano'／'clarinet'；withSongs＝現在有沒有曲子可以選）。 */
export function helpLines(kind, withSongs) {
    const own = HELP[kind] || [];
    return [(withSongs && HELP.songs[kind]) || HELP.common[0]].concat(own, HELP.common.slice(1));
}

/** 現在的音名寫法（'abc'／'solfege'；core 的 prefs，不同步；認不得的值當預設、不寫回）。 */
export function readNameMode() { return loadNameMode(prefs); }
/** 存音名寫法，回存進去的值。 */
export function writeNameMode(mode) { return saveNameMode(prefs, mode); }
const MODE_CAPTION = { abc: 'C D E', solfege: 'Do Re Mi' };

/**
 * 壓縮器的起始值（規格 2.5）；knee 規格沒寫，用瀏覽器的預設。
 * 總音量規格沒給數字：壓縮器會自己補增益（makeup），總音量 1 時鋼琴十個音一起按峰值剛好超過 1.0，所以先壓到 0.7（S1 的 selfTest 量的）。
 */
export const BUS = { volume: 0.7, threshold: -12, ratio: 4, attack: 0.003, release: 0.1, closeDelay: 0.5 };

/** 照兒歌那一軌的規則：語音和音效「兩個都關」才靜音。 */
export function isMuted() {
    return !AppSettings.voiceEnabled && !AppSettings.sfxEnabled;
}
export const MUTE_NOTE = '設定裡的語音和音效都關著，所以樂器沒有聲音；打開其中一個就有。';

let liveBuses = 0;
/** 除錯：現在還接著喇叭的總線有幾條（畫面關掉 0.5 秒後該回到 0）。 */
export function busCount() { return liveBuses; }

/**
 * 在某個 context 上建一條總線：input（GainNode，總音量）→ DynamicsCompressor → ctx.destination。
 * 不看設定、不聽事件（自我測試用 OfflineAudioContext 也走這一條，數字才跟真的一樣）。
 * 回 { ctx, input, compressor, setMuted(bool), close() }。
 */
export function createBus(ctx) {
    const input = ctx.createGain();
    input.gain.value = BUS.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = BUS.threshold;
    comp.ratio.value = BUS.ratio;
    comp.attack.value = BUS.attack;
    comp.release.value = BUS.release;
    input.connect(comp);
    comp.connect(ctx.destination);
    let closed = false;
    return {
        ctx, input, compressor: comp,
        setMuted(off) {
            const now = ctx.currentTime;
            input.gain.cancelScheduledValues(now);
            input.gain.setTargetAtTime(off ? 0 : BUS.volume, now, 0.02);
        },
        close() {
            if (closed) return;
            closed = true;
            try { input.disconnect(); comp.disconnect(); } catch (e) { /* 已經斷了 */ }
        }
    };
}

/**
 * 畫面打開時叫：在 core 共用的 AudioContext（VoiceService.context）上建總線，
 * 跟著設定靜音、從背景回來時多叫醒一次。回 { ctx, input, muted, close() }；ctx 是 null 的話這台沒有 Web Audio。
 * close()：畫面關掉時叫（先自己把聲音 allOff），0.5 秒後才真的斷開，收尾的聲音不會被切掉。
 */
export function openBus() {
    const ctx = VoiceService.context;
    if (!ctx) return { ctx: null, input: null, muted: isMuted(), close() {} };
    const bus = createBus(ctx);
    liveBuses++;
    const api = { ctx, input: bus.input, compressor: bus.compressor, muted: false, close: null };
    const apply = () => { api.muted = isMuted(); bus.setMuted(api.muted); };
    apply();
    const stopListening = AppSettings.onChanged(apply);
    // 主畫面的網頁 App 從背景回來，context 有時說自己在跑、其實沒聲音（研究 D4）：只在樂器畫面開著時，暫停再繼續一次
    const wake = () => {
        if (document.hidden || !ctx.suspend) return;
        ctx.suspend().then(() => ctx.resume()).catch(() => {});
    };
    document.addEventListener('visibilitychange', wake);
    let closing = false;
    api.close = () => {
        if (closing) return;
        closing = true;
        stopListening();
        document.removeEventListener('visibilitychange', wake);
        setTimeout(() => { bus.close(); liveBuses--; }, BUS.closeDelay * 1000);
    };
    return api;
}

/**
 * 上方列：左邊「‹ 返回」（一點就回），中間一行標題。高度約 1 公分（4:3 下 y 0.925～0.99），不用 theme.header 那條 11% 高的。
 * 回 { back, title }；右邊要放東西的畫面自己放在 y 同一段。
 */
export function topBar(screen, onBack, caption) {
    const back = button('Back', screen, '‹ 返回', T.panelLight, { fontSize: 34, textColor: T.ink, radius: 20 });
    ui.anchor(back, [0.01, 0.925], [0.13, 0.99]);
    back.onPress(onBack);
    const title = ui.text('Title', screen, caption || '', 36, T.ink, { bestFit: [16, 36] });
    ui.anchor(title, [0.2, 0.925], [0.8, 0.99]);
    return { back, title };
}

/**
 * 「兩個設定都關才靜音」的那一行小字：只在真的靜音時出現，設定一改馬上跟著變（畫面開著時才聽）。
 */
export function muteLine(screen, min, max) {
    const t = ui.text('MuteNote', screen, MUTE_NOTE, 26, T.yellow, { bestFit: [12, 26], align: 'right', wrap: true });
    ui.anchor(t, min, max);
    ui.bindSettings(t, () => { t.visible = isMuted(); });
    return t;
}

/**
 * 演奏畫面的上方列（規格 2.2）：左「‹ 返回」、標題、右邊音名切換鈕和「？」。
 * o：{ onBack, caption, kind（'piano'／'clarinet'，說明面板多列哪幾條）, onNames(mode)（切了音名之後叫）, onHelp(open)（說明面板開／關）, onTap(名字)（每顆鈕按了都叫，除錯數 Pixi 的點擊用） }
 * 回 { back, title, names, help, helpSheet, mode（getter）, setMode(mode), setSongs(有沒有曲子可以選), buttons（名字 → Node）, helpText }。
 * 音名切換鈕上寫的是「現在的」寫法（C D E 或 Do Re Mi），點了換成另一種、存起來。
 */
export function instrumentBar(screen, o) {
    const bar = topBar(screen, () => { if (o.onTap) o.onTap('Back'); o.onBack(); }, o.caption);
    ui.anchor(bar.title, [0.15, 0.925], [0.62, 0.99]);
    let mode = readNameMode();
    const names = button('Names', screen, MODE_CAPTION[mode], T.mint, { fontSize: 32, radius: 20 });
    ui.anchor(names, [0.65, 0.925], [0.86, 0.99]);
    const help = button('Help', screen, '？', T.panelLight, { fontSize: 36, textColor: T.ink, radius: 20 });
    ui.anchor(help, [0.88, 0.925], [0.99, 0.99]);

    const panel = sheet(screen, 'HelpSheet', [0.07, 0.05], [0.93, 0.95]);
    const heading = ui.text('HelpTitle', panel.panel, HELP.title, 44, T.yellow, { bestFit: [18, 44] });
    ui.anchor(heading, [0.05, 0.88], [0.85, 0.97]);
    const numbered = list => list.map((s, i) => (i + 1) + '.\u00a0' + s).join('\n\n');
    let lines = helpLines(o.kind);
    const body = ui.text('HelpBody', panel.panel, numbered(lines), 32, T.ink,
        { bestFit: [12, 32], wrap: true, align: 'left', valign: 'top' });
    ui.anchor(body, [0.05, 0.04], [0.95, 0.86]);
    panel.onHide(() => { if (o.onHelp) o.onHelp(false); });

    const setMode = m => {
        mode = writeNameMode(m);
        names.setCaption(MODE_CAPTION[mode]);
        if (o.onNames) o.onNames(mode);
        return mode;
    };
    names.onPress(() => { if (o.onTap) o.onTap('Names'); setMode(otherMode(mode)); });
    help.onPress(() => {
        if (o.onTap) o.onTap('Help');
        panel.show();
        if (o.onHelp) o.onHelp(true);
    });
    // 每次打開畫面重讀一次（別的畫面改過、或重新整理過）
    screen.onEnable(() => { mode = readNameMode(); names.setCaption(MODE_CAPTION[mode]); });

    return {
        back: bar.back, title: bar.title, names, help, helpSheet: panel,
        get helpText() { return lines; },
        setSongs(on) { lines = helpLines(o.kind, on); body.setText(numbered(lines)); },
        get mode() { return mode; },
        setMode,
        buttons: { Back: bar.back, Names: names, Help: help }
    };
}
