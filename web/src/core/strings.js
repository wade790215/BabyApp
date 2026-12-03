// 介面上會出現的所有文字，中英各一份。卡片名稱不在這裡，在 CardManifest.csv。
// 跟 Unity 的 Strings.cs 是同一張表，兩邊要一起改。
import { AppSettings } from './settings.js';

const Table = {
    title: ['我會認東西', 'Look and Learn'],
    paint: ['畫畫', 'Paint'],
    feed: ['餵小熊', 'Feed Bear'],
    dress: ['換裝', 'Dress Up'],
    site: ['工地', 'Diggers'],
    songs: ['兒歌', 'Songs'],
    // 兒歌的歌名（只有歌名，沒有歌詞）：代號跟 songbook.js 的 id 一樣
    song_twinkle: ['小星星', 'Twinkle Twinkle'],
    song_farm: ['王老先生有塊地', 'Old MacDonald'],
    song_tigers: ['兩隻老虎', 'Are You Sleeping'],
    song_boat: ['划小船', 'Row Your Boat'],
    song_lamb: ['瑪莉有隻小綿羊', "Mary's Lamb"],
    song_bridge: ['倫敦鐵橋垮下來', 'London Bridge'],
    song_spider: ['小蜘蛛', 'Itsy Bitsy Spider'],
    song_birthday: ['生日快樂', 'Happy Birthday'],
    song_bus: ['公車輪子轉呀轉', 'Wheels on the Bus'],
    // 配件名稱：key 是 outfit_{id}
    outfit_hat: ['帽子', 'Hat'],
    outfit_crown: ['皇冠', 'Crown'],
    outfit_bow: ['蝴蝶結', 'Bow'],
    outfit_flower: ['小花', 'Flower'],
    outfit_glasses: ['眼鏡', 'Glasses'],
    outfit_sunglasses: ['太陽眼鏡', 'Sunglasses'],
    settings: ['設定', 'Settings'],
    sfx: ['音效', 'Sounds'],
    voice: ['語音', 'Voice'],
    background: ['背景', 'Background'],
    language: ['語言', 'Language'],
    language_name: ['中文', 'English'],
    back_home: ['回首頁', 'Home'],
    on: ['開', 'On'],
    off: ['關', 'Off'],
    home: ['家', 'Home'],
    set: ['設', 'Set'],
    clear: ['擦', 'Clear'],
    pic: ['圖', 'Pic'],
    blank: ['空', 'Blank'],
    record: ['錄', 'Rec'],
    clear_recordings: ['清除錄音', 'Clear recordings'],
    find: ['找一找', 'Find It'],
    count: ['數數', 'Count'],
    cards: ['卡片', 'Cards'],
    touch: ['摸一摸', 'Touch'],
    match: ['配對', 'Match'],
    puzzle: ['拼圖', 'Puzzle'],
    labels: ['顯示文字', 'Show labels'],
    ambient: ['會動的背景', 'Motion'],
    stats: ['今天翻了 {0} 張　最愛：{1}　錄了 {2} 段　找對 {3} 次　數了 {4} 回',
        'Today: {0} cards · Favourite: {1} · {2} recordings · {3} found · {4} counted'],
    none: ['還沒有', 'none'],
    family_cards: ['家人卡', 'Family cards'],
    family_notice: ['照片和錄音只存在這台平板上，換平板或刪除 App 就會不見。\n按住麥克風錄稱呼，按住橡皮擦刪除。',
        'Photos and recordings stay on this tablet only; switching tablets or deleting the app loses them.\nHold the mic to record a name, hold the eraser to delete.'],
    family_custom: ['自訂 {0}', 'Custom {0}'],
    family_need_photo: ['還沒選照片', 'Pick a photo'],
    family_need_voice: ['還沒錄稱呼', 'Record a name'],
    family_builtin_voice: ['可以玩了（用內建稱呼）', 'Ready (built-in name)'],
    family_ready: ['可以玩了', 'Ready'],
    family_pick_title: ['選一張照片', 'Choose a photo'],
    back_settings: ['回設定', 'Back'],
    // 下面兩句只有網頁版有（Unity 的 App 本來就整個裝在平板上）
    offline_ready: ['已經存在這台平板上，沒有網路也能玩', 'Saved on this tablet: works without internet'],
    offline_progress: ['正在存到這台平板上（{0}／{1}），存完沒有網路也能玩', 'Saving to this tablet ({0}/{1}) for offline play']
};

export const Strings = {
    get(key) {
        if (!key) return '';
        const pair = Table[key];
        if (!pair) return key;
        return AppSettings.isEnglish ? pair[1] : pair[0];
    },
    /** 把 {0} {1}… 換成參數，對應 string.Format。 */
    format(key, ...args) {
        return this.get(key).replace(/\{(\d+)\}/g, (m, i) => (args[i] !== undefined ? String(args[i]) : m));
    }
};
