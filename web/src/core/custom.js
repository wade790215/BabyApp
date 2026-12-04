// 自己錄的聲音放在哪、怎麼取代內建的。
//
// App 裡每一段聲音都是一個素材路徑（'audio/prompts/prompt_here.wav'、'audio/sfx/sfx_tap.wav'）。
// 家長在錄音室錄了某一段，就在這台裝置的檔案櫃（core/store.js）裡多一個 'custom/' ＋那個路徑的檔；
// 播放那一層（core/audio.js 的 load）每次都先來這裡問 resolve(path)：有錄就給錄的，沒錄就給原本的。
// 所以每個畫面都不用知道這件事，叫聲、小熊的話、歌名、配件名稱、介面音效全部自動套用。
//
// 卡片的名字是另一種存法（比這個功能早就有了）：'recordings/{cardId}_{zh|en}.wav'，
// 因為家人卡的自訂格本來就沒有內建的名稱語音、沒有路徑可以蓋。Card.localizedVoice 會先看它。
//
// 這個檔只認得檔案櫃，不認得播放（audio.js 要 import 它，反過來會打結）；
// 重錄、刪掉之後要把解好的舊聲音放掉（VoiceService.forget）是呼叫的人的事。
import { Store } from './store.js';

const CUSTOM = 'custom/';
const RECORDINGS = 'recordings/';

export const CustomSounds = {
    CUSTOM,
    RECORDINGS,

    // ---------- 卡片的名字 ----------

    /** 這張卡某個語言的名字錄音存成什麼名字。 */
    cardVoiceName(cardId, english) {
        return RECORDINGS + cardId + (english ? '_en' : '_zh') + '.wav';
    },

    /** 這張卡的名字有沒有自己錄的；有就回 local: 路徑，沒有回 null。 */
    cardVoice(cardId, english) {
        return cardId ? Store.local(this.cardVoiceName(cardId, english)) : null;
    },

    /**
     * 一張卡自己的叫聲用哪個路徑當鑰匙。卡片本來就有叫聲的用那個檔的路徑；
     * 沒有的（兔子、每一種水果）用這個「如果有的話會叫這個名字」的路徑，錄了之後牠就有自己的聲音了。
     */
    cardSoundKey(cardId) {
        return 'audio/cards/' + cardId + '_sound.wav';
    },

    // ---------- 其他所有聲音（用素材路徑當鑰匙）----------

    has(path) {
        return !!path && Store.has(CUSTOM + path);
    },

    /** 自己錄的那一份的 local: 路徑；沒錄回 null。 */
    local(path) {
        return path ? Store.local(CUSTOM + path) : null;
    },

    /** 真的要拿去播的路徑：有自己錄的用它，沒有就是原本那個。 */
    resolve(path) {
        if (!path || Store.isLocal(path)) return path;
        return Store.local(CUSTOM + path) || path;
    },

    async save(path, blob) {
        if (!path || !blob) return;
        await Store.write(CUSTOM + path, blob);
    },

    async remove(path) {
        if (path) await Store.remove(CUSTOM + path);
    },

    /** 現在存著幾段（卡片名字不算）。 */
    get count() {
        return Store.names(CUSTOM).length;
    },

    /** 全部還原成內建的。回傳刪掉的那些 local: 路徑（給呼叫的人去 forget）。 */
    async removeAll() {
        const paths = Store.names(CUSTOM).map(name => Store.local(name));
        await Store.removeAll(CUSTOM);
        return paths;
    }
};
