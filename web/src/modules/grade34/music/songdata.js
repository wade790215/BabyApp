// 音樂遊戲的曲譜（2026-12-31 M1，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 4.1）。純資料，不 import 任何東西。
// 現在是空的：真的曲子要走完 tools/songs/README.md 的五個步驟才進來。
//
// 三條規矩：
//   1. id 永遠不改、不刪（彈完記在存檔的 seen 裡，改了等於小孩沒彈過）。
//   2. 沒查證、使用者沒聽過的，SONG_CHECKED 不填日期（沒有日期的，遊戲裡看不到）。
//   3. 不放歌詞（檢查會擋：不認得的欄位一律算錯）。
//
// 一首的樣子（下面的音是亂寫的，只示範寫法）：
//   {
//     id: 'song-demo',              小寫英文、數字、-，'song-' 開頭，最長 32 個字
//     title: '…', composer: '…',
//     order: 1,                     選曲單的順序，不能重複
//     meter: [2, 4],                拍號。「一拍」是下面那個數字的音符：[6, 8] 的一拍是八分音符，一小節 6 拍
//     pickup: 0,                    弱起幾拍；分數寫字串 '1:2'。弱起那一小節就是第 1 小節
//     key: 'C',
//     bpm: 88,                      100% 時一分鐘幾拍（拍的意思同上）
//     start: 48,                    鋼琴露出的 15 個白鍵最左邊那個（MIDI，一定是白鍵）
//     notes: 'C4 F#4/1:2 Bb4/1:2 | R ~…',
//     parts: [1, 5],                每一段從第幾小節開始；第一個一定是 1
//     clarinet: { shift: 0, formal: true },   shift＝單簧管譜上的音比 notes 高幾個半音；formal＝有沒有正式檔。不給單簧管彈就寫 null
//     range: '…', moved: '…', fact: '…',      （可省略）音域、從哪個調移過來、一句小事實
//     source: [{ what, publisher, year, url, bars }, { … }],   兩份不同的出處
//     onlySource: '…',              （可省略）真的只找得到一份時寫原因；沒寫就算錯
//     differences: [{ measure: 3, index: 2, why: '…' }]
//                                   （可省略）跟第二份真的不一樣、決定用這一份的地方和原因。index 不寫＝整個小節
//                                   （音的個數不一樣、或只是記法不同時，一定要寫整個小節）。後來變一樣了要拿掉
//   }
//
// notes 的寫法（解析在 songs.js 的 parseNotes）：
//   空白或換行分開；「|」小節線（最後一條可寫可不寫）。
//   音名大寫＋升降＋八度：C4（中央 C）、F#4、Bb3；♯ ♭ 也認得。R＝休止。
//   「/」後面是幾拍，沒寫就是 1 拍：C4/2 兩拍、C4/3:2 一拍半、C4/1:2 半拍、C4/1:3 三連音的一個。不收小數。
//   「~」寫在後面那個音的前面，跟前一個音連成一個長音、不用再彈（可以跨小節）：C4/2 | ~C4。
//   「,」前後空白、自己一個，寫在某個音後面＝那個音吹完換氣：C4 D4/2 , E4。不佔拍子、不算第幾個音、只給畫面看。
export const SONGS = [];

/** 使用者聽過、說對了才填：{ 'song-demo': '2027-01-05' }。 */
export const SONG_CHECKED = {};

/** 這一首可不可以給小孩看：聽過（有日期）才可以；draft＝「草稿也顯示」（?draft、?debug）。checked 平常不用給（測試用）。 */
export function songVisible(id, draft, checked) {
    const list = checked || SONG_CHECKED;
    return !!draft || (Object.prototype.hasOwnProperty.call(list, id) && !!list[id]);
}
