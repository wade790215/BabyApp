// 給大人看的說明（2026-12-05）：設定頁右上的「？」進來；第一次長按齒輪進設定時會先自動到這裡一次（shell/home.js）。
// 一頁放完：標題、一行特色、六張卡（兩欄三列，每張一個現有圖示＋小標＋一兩句話）、一行給大人的提醒（2026-12-13：出去玩的過馬路和騎車
// 不能代替大人牽著陪著）、底下「回設定」。
// 六張是：一起玩（2026-12-13 加的，放第一張——研究最確定的結論是大人一起玩才有效）、要按住的鈕、加到主畫面、
// 家人卡和錄音室（原本各一張，為了放得下「一起玩」併成一張）、設定的開關、備份。版面只排得下六張，要加第七張得先併或拿掉一張。
// 只有字和現有圖示，沒有新圖。是有字的說明頁、不是自由玩的畫面，沒有登記在 ambient.js 的 zones。
// 右上角刻意什麼都不放：自動打開的那一下，家長的手指還停在首頁齒輪的位置。
import * as ui from '../core/ui.js';
import { AppSettings } from '../core/settings.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';

const C = ui.Colors;

// [代號, 圓點裡放什麼, 圖示逆時針轉幾度, 圓點的顏色]；字串是 help_{代號}_title 與 help_{代號}。
// 圓點裡放的是現有圖示的名字；開頭是「=」的話放那幾個字（「顯示文字」那張用 Aa）。
// 箭頭圖本來朝右，轉 -90 度朝下（存下來）
const SECTIONS = [
    ['play', 'paw', 0, C.Peach],
    ['hold', 'gear', 0, C.Mint],
    ['home', 'house', 0, C.Sky],
    ['family', 'picture', 0, C.Rose],
    ['settings', '=Aa', 0, C.Sun],
    ['backup', 'arrow', -90, C.Lavender]
];
const COLUMNS = 2, ROWS = 3;
const TOP = 0.80, BOTTOM = 0.185, GAP = 0.008; // 六張卡佔畫面的哪一段高度、卡跟卡之間留多少（下面留一行給提醒）

function sectionCard(parent, index, [id, iconName, rot, color]) {
    const col = index % COLUMNS, row = Math.floor(index / COLUMNS);
    const rowHeight = (TOP - BOTTOM) / ROWS;
    const left = 0.03 + col * 0.475;
    const { root } = ui.tile('Section_' + id, parent, 0, 0, 0xFFFFFF);
    ui.anchor(root, [left, TOP - (row + 1) * rowHeight + GAP], [left + 0.465, TOP - row * rowHeight - GAP]);

    const dot = ui.circle('IconDot', root, color);
    ui.place(dot, [0, 0.62], [0, 0.62], [58, 0], [80, 80]);
    if (iconName.startsWith('=')) {
        const glyph = ui.text('Glyph', dot, iconName.slice(1), 36, C.Ink);
        ui.inset(glyph, 6);
        ui.fitText(glyph, 16);
    } else {
        const icon = ui.image('Icon', dot, ui.icon(iconName), { tint: C.Ink, preserveAspect: true, maxSize: 256 });
        ui.anchor(icon, [0.22, 0.22], [0.78, 0.78]);
        if (rot) icon.setRot(rot);
    }

    const heading = ui.text('Heading', root, Strings.get('help_' + id + '_title'), 34, C.Ink, { align: 'left' });
    ui.anchor(heading, [0.17, 0.70], [0.97, 0.94]);
    ui.fitText(heading, 20);
    ui.localize(heading, 'help_' + id + '_title');

    const body = ui.text('Body', root, Strings.get('help_' + id), 26, C.Ink, { align: 'left', valign: 'top' });
    ui.anchor(body, [0.17, 0.06], [0.97, 0.68]);
    ui.fitText(body, 16);
    ui.localize(body, 'help_' + id);
    return root;
}

export function create(parent, app) {
    const screen = ui.screen('HelpScreen', parent);

    const title = ui.text('Title', screen, Strings.get('help'), 76, C.Ink, { outline: true });
    ui.anchor(title, [0.2, 0.89], [0.8, 0.98]);
    ui.localize(title, 'help');

    const intro = ui.text('Intro', screen, Strings.get('help_intro'), 30, C.Ink);
    ui.anchor(intro, [0.05, 0.81], [0.95, 0.885]);
    ui.fitText(intro, 16);
    ui.localize(intro, 'help_intro');

    SECTIONS.forEach((section, i) => sectionCard(screen, i, section));

    const note = ui.text('OutingNote', screen, Strings.get('help_outing_note'), 24, C.Ink);
    ui.anchor(note, [0.04, 0.135], [0.96, 0.18]);
    ui.fitText(note, 14);
    ui.localize(note, 'help_outing_note');

    const close = ui.textButton('CloseButton', screen, 'back_settings', C.Mint, [0.5, 0.075], [0, 0], [300, 96]);
    close.button.onTap(() => {
        close.button.pulse.play();
        VoiceService.playTap();
        app.show('settings');
    });

    // 一打開就算看過了：家長看到一半把 App 關掉，下次長按齒輪也直接進設定，不會一直跳出來
    screen.onEnable(() => AppSettings.markHelpSeen());

    return screen;
}
