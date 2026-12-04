// 對講機式的錄音鈕：按住就錄、放開就存。錄的時候面變紅、外圈跟著錄音長度長出來。
// 對應 Unity 的 RecordButton ＋ Builder 的 CreateRecordButton。卡片頁左下角一顆，家人卡頁每格一顆。
//
// 跟 Unity 不一樣的一點：瀏覽器要麥克風是「等一下才知道拿不拿得到」的，所以面是等真的開始收音了才變紅
// （通常是按下去之後零點幾秒）。看到變紅再講話，開頭才不會被切掉。
// 第一次按會跳出「要不要允許麥克風」，那一次不會錄；按了允許之後再按一次。
import * as ui from './ui.js';
import { Recorder } from './recorder.js';

const IDLE_COLOR = 0xFF9F68;
const RECORDING_COLOR = 0xFF3B30;

/**
 * 回傳 { button, face }。button.started（開始錄了，用來把正在播的聲音停掉）與 button.recorded(blob)（錄完了）
 * 自己設成函式。這個瀏覽器不能錄音（不是 HTTPS、沒有麥克風功能）的話，按鈕整顆不顯示。
 */
export function recordButton(parent, anchorPt, pos, sz) {
    const center = [0.5, 0.5];
    const button = ui.child('RecordButton', parent);
    ui.place(button, anchorPt, anchorPt, pos, [sz, sz]);
    button.setRaycast(true);

    const ring = ui.pie('Ring', button, RECORDING_COLOR);
    ui.place(ring, center, center, [0, 0], [sz, sz]);
    const inner = sz - 22;
    const border = ui.circle('Border', button, ui.Colors.Frame);
    ui.addShadow(border);
    ui.place(border, center, center, [0, 0], [inner, inner]);
    const face = ui.circle('Face', button, IDLE_COLOR);
    ui.place(face, center, center, [0, 0], [inner - ui.BORDER * 2, inner - ui.BORDER * 2]);
    ui.addIcon(button, 'mic', 0.42);

    button.started = null;
    button.recorded = null;
    /** 設成 true：錄完順便把頭尾的空白剪掉、太小聲的放大（錄音室用；卡片頁與家人卡照原樣存）。 */
    button.tidy = false;

    let pressing = false;  // 手指按著
    let holding = false;   // 真的在錄了
    let pointerId = -1;
    let press = 0;         // 每按一次加一，晚回來的結果對不上就不理

    const idle = () => {
        face.setColor(IDLE_COLOR);
        ring.setFill(0);
    };

    function finish() {
        if (!pressing) return;
        pressing = false;
        pointerId = -1;
        if (!holding) {
            // 還在等麥克風（或正在問權限）手就放開了：這次不算
            Recorder.cancel();
            return;
        }
        holding = false;
        idle();
        Recorder.stop({ tidy: button.tidy }).then(blob => {
            if (blob && button.recorded) button.recorded(blob);
        });
    }

    button.listen('pointerdown', e => {
        if (pressing || !Recorder.isAvailable) return;
        pressing = true;
        pointerId = e.pointerId;
        const mine = ++press;
        Recorder.start().then(ok => {
            if (mine !== press) return;
            if (!ok) {
                pressing = false;
                return;
            }
            if (!pressing) {
                Recorder.cancel();
                return;
            }
            holding = true;
            face.setColor(RECORDING_COLOR);
            if (button.started) button.started();
        });
    });

    button.onUpdate(() => {
        if (!pressing) return;
        // 手指放開了、或滑出按鈕外面，就算放開
        const at = ui.pointerAt(pointerId);
        if (!at || !button.containsWorld(at)) {
            finish();
            return;
        }
        if (!holding) return;
        const progress = Recorder.progress;
        ring.setFill(progress);
        if (progress >= 1) finish();
    });

    // 畫面被關掉：正在錄的丟掉，樣子收乾淨
    button.onDisable(() => {
        press++;
        if (pressing || holding) Recorder.cancel();
        pressing = false;
        holding = false;
        pointerId = -1;
        idle();
    });
    button.onEnable(idle);
    // 能不能錄音在這一頁的一生裡不會變，建的時候決定一次就好
    if (!Recorder.isAvailable) button.setActive(false);

    return { button, face };
}
