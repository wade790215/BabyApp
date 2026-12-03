// 家長編輯家人卡的畫面（從設定頁的「家人卡」進來）：標題、一行提醒（只存在這台平板），8 格排成 4×2。
// 每格：照片（或佔位圖示）、稱呼、狀態一行字，下面四顆鈕：選照片、按住錄稱呼、聽一次、按住刪除。
// 改了就直接存，沒有「儲存」鍵。關閉回到設定頁，不是回首頁。
// 對應 Unity 的 FamilyEditScreen ＋ FamilySlotView ＋ Builder 的 CreateFamilyEditScreen / CreateFamilySlot。
//
// 網頁版的差別：照片是用瀏覽器的選檔視窗挑的（core/photo.js）；錄音鈕只有在 HTTPS 的網址上才會出現
// （區網的 http:// 拿不到麥克風），那時固定四格還是能用內建的稱呼玩，自訂四格因為一定要錄音所以玩不了。
import * as ui from '../core/ui.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { FamilyLibrary } from '../core/family.js';
import { PhotoPicker } from '../core/photo.js';
import { recordButton } from '../core/recordbutton.js';

const C = ui.Colors;

function slotView(grid, index) {
    const { root } = ui.tile('FamilySlot_' + index, grid, 300, 300, 0xFFFFFF);
    const tap = () => VoiceService.playTap();

    // 由上到下：照片 46%、稱呼 14%、狀態 9%、按鈕 23%
    const photo = ui.image('Photo', root, null, { preserveAspect: true, maxSize: 512 });
    ui.anchor(photo, [0.08, 0.50], [0.92, 0.96]);
    const placeholder = ui.image('Placeholder', root, ui.icon('picture'), { tint: C.Ink, alpha: 0.25, preserveAspect: true, maxSize: 256 });
    ui.anchor(placeholder, [0.08, 0.50], [0.92, 0.96]);

    const name = ui.text('Name', root, '', 36, C.Ink);
    ui.anchor(name, [0.05, 0.36], [0.95, 0.50]);
    ui.fitText(name, 18);
    const status = ui.text('Status', root, '', 22, C.Ink);
    ui.anchor(status, [0.05, 0.27], [0.95, 0.36]);
    ui.fitText(status, 12);

    // 四顆鈕平均排：太寬或太高都會整條等比縮小，按鈕隱藏／顯示也會自己重排
    const strip = ui.child('Buttons', root);
    ui.anchor(strip, [0, 0.03], [1, 0.26]);
    ui.evenStrip(strip, true, 6, 30);

    const SIZE = 66, center = [0.5, 0.5];
    const pick = ui.roundButton('PickButton', strip, 'picture', C.Sky, center, [0, 0], SIZE);
    const record = recordButton(strip, center, [0, 0], SIZE).button;
    const play = ui.roundButton('PlayButton', strip, 'play', C.Mint, center, [0, 0], SIZE);
    const remove = ui.holdButton('DeleteButton', strip, 'eraser', C.CoverYellow, center, [0, 0], SIZE).button;

    function refresh() {
        const hasPhoto = FamilyLibrary.hasPhoto(index);
        const hasVoice = FamilyLibrary.hasVoice(index);
        const fixedSlot = index < FamilyLibrary.FIXED_SLOTS;

        photo.setImage(hasPhoto ? FamilyLibrary.photo(index) : null, 512);
        photo.setEnabled(hasPhoto);
        placeholder.setEnabled(!hasPhoto);
        name.setText(FamilyLibrary.slotLabel(index));

        let key;
        if (!hasPhoto) key = 'family_need_photo';
        else if (hasVoice) key = 'family_ready';
        else key = fixedSlot ? 'family_builtin_voice' : 'family_need_voice';
        status.setText(Strings.get(key));

        // 空格子沒東西可刪、也沒東西可聽（自訂槽沒錄音就沒聲音）
        remove.setActive(hasPhoto || hasVoice);
        play.setActive(hasVoice || fixedSlot);
    }

    pick.onTap(() => {
        pick.pulse.play();
        tap();
        // 選檔視窗要在點擊的當下開，所以這裡不能先等別的事
        PhotoPicker.pick().then(blob => {
            if (!blob) return;
            return FamilyLibrary.savePhoto(index, blob).then(refresh);
        }).catch(e => console.warn('[BabyApp] 照片存不起來：', e && e.message ? e.message : e));
    });

    record.started = () => VoiceService.stopVoice();
    // 錄完就存起來並馬上播給家長聽，確認錄到了
    record.recorded = blob => {
        FamilyLibrary.saveVoice(index, blob).then(() => {
            VoiceService.speakCard(FamilyLibrary.voice(index));
            refresh();
        }).catch(e => console.warn('[BabyApp] 錄音存不起來：', e && e.message ? e.message : e));
    };

    play.onTap(() => {
        play.pulse.play();
        const voice = FamilyLibrary.voice(index) || FamilyLibrary.fallbackVoice(index);
        if (voice) VoiceService.speakCard(voice);
    });

    remove.onTriggered(() => {
        tap();
        FamilyLibrary.delete(index).then(refresh)
            .catch(e => console.warn('[BabyApp] 刪不掉：', e && e.message ? e.message : e));
    });

    ui.bindSettings(root, refresh);
    return { root, refresh };
}

export function create(parent, app) {
    const screen = ui.screen('FamilyEditScreen', parent);

    const title = ui.text('Title', screen, Strings.get('family_cards'), 76, C.Ink, { outline: true });
    ui.anchor(title, [0.2, 0.89], [0.8, 0.98]);
    ui.localize(title, 'family_cards');

    // 提醒：照片只存在這台平板。家長要知道換平板就沒了
    const notice = ui.text('Notice', screen, Strings.get('family_notice'), 28, C.Ink);
    ui.anchor(notice, [0.06, 0.795], [0.94, 0.885]);
    ui.fitText(notice, 16);
    ui.localize(notice, 'family_notice');

    const grid = ui.child('SlotGrid', screen);
    ui.anchor(grid, [0.04, 0.15], [0.96, 0.78]);
    ui.responsiveGrid(grid); // 8 格會排成 4×2 的正方形

    const slots = [];
    for (let i = 0; i < FamilyLibrary.SLOT_COUNT; i++) slots.push(slotView(grid, i));

    const close = ui.textButton('CloseButton', screen, 'back_settings', C.Mint, [0.5, 0.075], [0, 0], [300, 96]);
    close.button.onTap(() => {
        close.button.pulse.play();
        VoiceService.stopVoice();
        app.show('settings');
    });

    screen.onDisable(() => VoiceService.stopVoice());
    /** 檢查用：第幾格的 refresh。 */
    screen.slots = slots;
    return screen;
}
