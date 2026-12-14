// 家人相片卡的資料（對應 Unity 的 FamilyLibrary）：固定 8 個槽位（爸爸、媽媽、阿公、阿嬤 + 4 個自訂），
// 每格一張照片（JPEG）加一段家長錄的稱呼（WAV），全部只存在這台裝置的這個瀏覽器裡（store.js）。
// 執行時把可玩的槽位組成一個 Deck 給選主題頁／卡片頁用，走跟內建卡完全一樣的流程；
// 刻意不放進 DeckLibrary，所以找一找、配對那些遊戲不會抓到家人卡。
import { AppSettings } from './settings.js';
import { Strings } from './strings.js';
import { Store } from './store.js';
import { VoiceService } from './audio.js';
import { Deck } from './data.js';
import { RecordingStore } from './recorder.js';
import * as assets from './assets.js';

const SLOT_COUNT = 8;
const FIXED_SLOTS = 4;
const DECK_ID = 'family';

/** 卡片代號，也是檔名。固定以 family_ 開頭，跟 CSV 裡的卡不會撞。 */
const IDS = [
    'family_dad', 'family_mom', 'family_grandpa', 'family_grandma',
    'family_custom1', 'family_custom2', 'family_custom3', 'family_custom4'
];

// 卡名是卡片內容（相當於 CSV），所以不走 Strings
const NAMES = [
    ['爸爸', 'Daddy'], ['媽媽', 'Mommy'], ['阿公', 'Grandpa'], ['阿嬤', 'Grandma'],
    ['家人', 'Family'], ['家人', 'Family'], ['家人', 'Family'], ['家人', 'Family']
];

const THEME_COLOR = '#FF9EC4';

const photoName = i => 'family/' + IDS[i] + '.jpg';
const voiceName = i => 'family/' + IDS[i] + '.wav';
const inRange = i => i >= 0 && i < SLOT_COUNT;

const listeners = new Set();
let version = 0;
let deck = null;

function bump() {
    version++;
    deck = null;
    for (const fn of [...listeners]) fn();
}

// 雲端同步從別台拉下來（或照別台刪掉）的家人照片和稱呼：這裡自己存、刪的時候本來就會 bump，
// 同步寫進來的不會經過這裡，所以聽檔案櫃的通知補上——選主題頁、拼圖的「家人」那一格才會跟著變。
Store.onChanged((name, what, from) => {
    if (from === 'sync' && name.startsWith('family/')) bump();
});

/** 固定四格的預設稱呼語音；language 是 'zh' 或 'en'。 */
const fallback = (i, english) => (i < FIXED_SLOTS ? assets.prompt(IDS[i] + (english ? '_en' : '')) : null);

function buildDeck() {
    const cards = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
        if (!FamilyLibrary.isPlayable(i)) continue;
        const voice = FamilyLibrary.voice(i);
        cards.push({
            id: IDS[i],
            name: NAMES[i][0],
            nameEn: NAMES[i][1],
            image: FamilyLibrary.photo(i),
            // 家長錄的稱呼放在「叫聲」的位置；有它就不再接預設稱呼，免得念兩次
            sound: voice,
            voice: voice ? null : fallback(i, false),
            voiceEn: voice ? null : fallback(i, true)
        });
    }
    return new Deck({
        id: DECK_ID,
        name: '家人',
        nameEn: 'Family',
        color: THEME_COLOR,
        sortOrder: Number.MAX_SAFE_INTEGER,
        cover: null, // 沒封面時選主題頁自動用第一張可玩卡（爸爸的照片）
        cards
    });
}

export const FamilyLibrary = {
    SLOT_COUNT,
    FIXED_SLOTS,
    DECK_ID,
    ids: IDS,

    /** 資料每改一次就 +1，選主題頁用它判斷要不要重排「家人」那一格。 */
    get version() { return version; },

    onChanged(fn) { listeners.add(fn); },
    offChanged(fn) { listeners.delete(fn); },

    // ---------- 查詢 ----------

    hasPhoto(i) { return inRange(i) && Store.has(photoName(i)); },
    hasVoice(i) { return inRange(i) && Store.has(voiceName(i)); },

    /** 固定槽有照片就能玩（沒錄音用預設稱呼）；自訂槽要照片加錄音都有。 */
    isPlayable(i) { return this.hasPhoto(i) && (i < FIXED_SLOTS || this.hasVoice(i)); },

    /** 照片的路徑（給 ui.image 用）；沒有是 null。 */
    photo(i) { return inRange(i) ? Store.local(photoName(i)) : null; },

    /** 家長錄的稱呼的路徑（給 VoiceService 用）；沒有是 null。 */
    voice(i) { return inRange(i) ? Store.local(voiceName(i)) : null; },

    /** 沒錄音時會播的預設稱呼（只有固定四格有）。 */
    fallbackVoice(i) { return inRange(i) ? fallback(i, AppSettings.isEnglish) : null; },

    /** 家長頁上這一格的名字：固定槽是稱呼，自訂槽是「自訂 1」。 */
    slotLabel(i) {
        if (!inRange(i)) return '';
        if (i < FIXED_SLOTS) return NAMES[i][AppSettings.isEnglish ? 1 : 0];
        return Strings.format('family_custom', i - FIXED_SLOTS + 1);
    },

    anyPlayable() {
        for (let i = 0; i < SLOT_COUNT; i++) {
            if (this.isPlayable(i)) return true;
        }
        return false;
    },

    /** 可玩槽位組成的卡片組；一張都沒有就回 null（選主題頁就不會出現「家人」格）。 */
    get deck() {
        if (!this.anyPlayable()) return null;
        if (!deck) deck = buildDeck();
        return deck;
    },

    /** 這張卡是不是家人卡（設定頁的「最愛」要查得到它的名字）。 */
    cardName(cardId) {
        const i = IDS.indexOf(cardId);
        return i >= 0 ? NAMES[i][AppSettings.isEnglish ? 1 : 0] : null;
    },

    // ---------- 修改 ----------

    /** 存一張照片（已經縮好的 JPEG）。舊照片會被蓋掉。 */
    async savePhoto(i, blob) {
        if (!inRange(i) || !blob) return;
        await Store.write(photoName(i), blob);
        bump();
    },

    async saveVoice(i, blob) {
        if (!inRange(i) || !blob) return;
        VoiceService.forget(Store.local(voiceName(i)));
        await Store.write(voiceName(i), blob);
        bump();
    },

    /** 整格清掉：照片、家長錄音、還有小孩在這張卡上錄的聲音。 */
    async delete(i) {
        if (!inRange(i)) return;
        VoiceService.forget(Store.local(voiceName(i)));
        await Store.remove(photoName(i));
        await Store.remove(voiceName(i));
        await RecordingStore.delete(IDS[i]);
        bump();
    }
};
