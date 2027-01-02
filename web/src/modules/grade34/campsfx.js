// 營地的三個音效（2026-12-29）：種花、拔花、放下擺設。
// 聲音是 tools/make-camp-sfx.mjs 用 Bfxr2 做的 web/assets/audio/sfx/sfx_camp_{plant,pull,place}.wav。
// 清單（manifest）裡找不到那個檔就退回原本的木頭聲 bloop（fallbackRate 是原本的音高），不丟錯；
// 「音效」開關由 VoiceService 自己看（關了就不出聲）。
import { VoiceService } from '../../core/audio.js';
import * as assets from '../../core/assets.js';

export const CAMP_SFX_KINDS = ['plant', 'pull', 'place'];

/** 除錯用：最後一個叫的種類、每種叫了幾次、最後一次是用新的檔還是退回原本的。 */
export const campSfxLog = { last: null, lastFallback: false, plant: 0, pull: 0, place: 0 };

export function campSfx(kind, fallbackRate) {
    campSfxLog.last = kind;
    campSfxLog[kind] = (campSfxLog[kind] | 0) + 1;
    if (CAMP_SFX_KINDS.indexOf(kind) >= 0 && assets.sfx('sfx_camp_' + kind)) {
        campSfxLog.lastFallback = false;
        VoiceService.playEffect('camp_' + kind);
    } else {
        campSfxLog.lastFallback = true;
        VoiceService.playBloop(fallbackRate);
    }
}
