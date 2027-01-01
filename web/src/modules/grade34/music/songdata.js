// 音樂遊戲的曲譜（2026-12-31 M1，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 4.1）。純資料，不 import 任何東西。
// 第一批五首（2026-12-31 M2）：音是照舊譜抄的，出處在每首的 source 和 docs/素材授權.md；第二份在 tools/songs/，node tools/song-check.mjs 逐音比。
// 不要憑印象改音。五首都走完 tools/songs/README.md 的五個步驟了：2027-01-01 使用者在試聽頁聽過、說都對，五句 fact 也審過。
// fact 是審過的原文，一個字都不要改；要改就先把那一首在 SONG_CHECKED 的日期清掉、重新請使用者審（song-test.mjs 有把字釘住）。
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
//                                   （可省略）兩份原譜真的不一樣、決定用這一份的地方和原因。index 不寫＝整個小節
//                                   （音的個數不一樣時一定要寫整個小節）；休止算一個，同一小節裡 ~ 連起來的算一個。
//                                   只是記法不同（C4/2 和 C4 ~C4、一個長休止和兩個短的）比對本來就算一樣，不用記。後來變一樣了要拿掉
//     caveat: '…',                  （可省略）這首的出處有什麼但書，給大人看的一句話；song-check 會印成「提醒」，不算錯
//   }
//
// notes 的寫法（解析在 songs.js 的 parseNotes）：
//   空白或換行分開；「|」小節線（最後一條可寫可不寫）。
//   音名大寫＋升降＋八度：C4（中央 C）、F#4、Bb3；♯ ♭ 也認得。R＝休止。
//   「/」後面是幾拍，沒寫就是 1 拍：C4/2 兩拍、C4/3:2 一拍半、C4/1:2 半拍、C4/1:3 三連音的一個。不收小數。
//   「~」寫在後面那個音的前面，跟前一個音連成一個長音、不用再彈（可以跨小節）：C4/2 | ~C4。
//   「,」前後空白、自己一個，寫在某個音後面＝那個音吹完換氣：C4 D4/2 , E4。不佔拍子、不算第幾個音、只給畫面看。
//     三個限制：不能放在休止後面（休止本來就可以換氣）、不能連續寫兩個、後面不能接 ~（那是同一個長音）。
//   符號都用半形：, | / ~ : #（全形的會報錯）。
export const SONGS = [
    {
        id: 'song-joy', title: '歡樂頌', composer: '貝多芬', order: 1,
        meter: [4, 4], pickup: 0, key: 'C', bpm: 132, start: 48,
        notes:
            'E4/2 F4 G4 | G4 F4 E4 D4 | C4/2 D4 E4 | E4/3:2 D4/1:2 D4/2 | ' +
            'E4/2 F4 G4 | G4 F4 E4 D4 | C4/2 D4 E4 | D4/3:2 C4/1:2 C4/2 | ' +
            'D4/2 E4 C4 | D4 E4/1:2 F4/1:2 E4 C4 | D4 E4/1:2 F4/1:2 E4 D4 | C4 D4 G3 E4 | ' +
            '~E4 E4 F4 G4 | G4 F4 E4 D4 | C4/2 D4 E4 | D4/3:2 C4/1:2 C4/2',
        parts: [1, 5, 9, 13],
        clarinet: { shift: 0, formal: true },
        range: 'G3–G4',
        moved: '原調 D 大調（A2–A3），移到 C 大調（整首高 10 個半音）',
        fact: '貝多芬寫這首曲子的時候，耳朵已經幾乎聽不見了。',
        source: [
            { what: '第九號交響曲第一版總譜，終樂章的大提琴那一行',
              publisher: 'B. Schott’s Söhne（Mainz、Paris）', year: 1826,
              url: 'https://archive.org/details/sinfoniemitschlu00beet',
              bars: '第 101 頁第一行第 7～9 小節、第二行 10 小節，第 102 頁第一行第 1～3 小節' },
            { what: 'George Grove《Beethoven and his nine symphonies》譜例 No. 62',
              publisher: 'Novello（London）', year: 1896,
              url: 'https://archive.org/details/beethovenhisnine00grovuoft',
              bars: '第 374 頁譜例 No. 62，三行共 16 小節' }
        ]
    },
    {
        id: 'song-chime', title: '西敏寺鐘聲', composer: '英國劍橋的鐘聲（1793 年）', order: 2,
        meter: [3, 4], pickup: 0, key: 'C', bpm: 80, start: 48,
        notes:
            'C4 E4 D4 | G3/3 | C4 D4 E4 | C4/3 | ' +
            'E4 C4 D4 | G3/3 | G3 D4 E4 | C4/3',
        parts: [1, 3, 5, 7],
        clarinet: { shift: 0, formal: true },
        range: 'G3–E4',
        moved: '1912 年那份印在降 B 大調（譜上只印一個降記號，F4–D5），移到 C 大調（整首低 10 個半音）；真正的鐘是 E 大調（1858 年那份）',
        fact: '這段鐘聲最早是英國劍橋一座教堂的鐘在敲的，後來倫敦的大鐘也跟著用。',
        source: [
            { what: '鑄鐘廠型錄〈Westminster or Cambridge Chimes〉附的譜',
              publisher: 'Meneely & Co.（Watervliet, N.Y.）', year: 1912,
              url: 'https://archive.org/details/churchbellspeals00mene_0',
              bars: '第 34 頁第二行「4th」括線底下，第 3 小節到行尾，共 8 小節' },
            { what: '期刊 The Musical Times 1858 年 12 月 1 日〈Westminster Chimes〉附的譜；只用來核對音高（原譜沒有拍號，每個音一樣長）',
              publisher: 'Novello（London）', year: 1858,
              url: 'https://archive.org/details/jstor-3369957',
              bars: '第 350 頁右欄「4th quarter」那一行，16 個音（沒有印小節線）' }
        ],
        caveat: '時值（三短一長）只有 1912 年那一份有；1858 年那份每個音印成一樣長，只核對了音高'
    },
    {
        id: 'song-twinkle', title: '小星星', composer: '法國曲調（作者不詳）', order: 3,
        meter: [2, 4], pickup: 0, key: 'C', bpm: 100, start: 53,
        notes:
            'C4 C4 | G4 G4 | A4 A4 | G4/2 | F4 F4 | E4 E4 | D4 D4 | C4/2 | ' +
            'G4 G4 | F4 F4 | E4 E4 | D4/2 | G4 G4 | F4 F4 | E4 E4 | D4/2 | ' +
            'C4 C4 | G4 G4 | A4 A4 | G4/2 | F4 F4 | E4 E4 | D4 D4 | C4/2',
        parts: [1, 9, 17],
        clarinet: { shift: -5, formal: true },
        range: 'C4–A4',
        moved: '原調 D 大調（1911 年那份，D4–B4），移到 C 大調（整首低 2 個半音）',
        fact: '這個曲調兩百多年前就有了，沒有人知道是誰寫的。莫札特用它寫過 12 段變奏。',
        source: [
            { what: 'John Graham 編《Traditional Nursery Rhymes, with their Old Tunes and New Accompaniments》第 20 首 Twinkle, Twinkle, Little Star，VOICE 那一行',
              publisher: 'J. Curwen & Sons（London）', year: 1911,
              url: 'https://archive.org/details/traditionalnurse00grah',
              bars: '第 15 頁兩行 16 小節；照譜上的 Fine 和 D.C. 展開成 24 小節（第 1～8、9～16、再 1～8）' },
            { what: '《The Academy Song-Book》的 Twinkle, Twinkle, Little Star，高音譜表上聲部（Charles H. Levermore 編）',
              publisher: 'Ginn & Company（Boston、London）', year: 1895,
              url: 'https://archive.org/details/academysongbookf0000char',
              bars: '第 3 頁上面三行，24 小節' }
        ]
    },
    {
        id: 'song-surprise', title: '驚愕交響曲', composer: '海頓', order: 4,
        meter: [2, 4], pickup: 0, key: 'C', bpm: 72, start: 55,
        notes:
            'C4/1:2 C4/1:2 E4/1:2 E4/1:2 | G4/1:2 G4/1:2 E4 | F4/1:2 F4/1:2 D4/1:2 D4/1:2 | B3/1:2 B3/1:2 G3 | ' +
            'C4/1:2 C4/1:2 E4/1:2 E4/1:2 | G4/1:2 G4/1:2 E4 | C5/1:2 C5/1:2 F#4/1:2 F#4/1:2 | G4 G3/1:2 R/1:2 | ' +
            'C4/1:2 C4/1:2 E4/1:2 E4/1:2 | G4/1:2 G4/1:2 E4 | F4/1:2 F4/1:2 D4/1:2 D4/1:2 | B3/1:2 B3/1:2 G3 | ' +
            'C4/1:2 C4/1:2 E4/1:2 E4/1:2 | G4/1:2 G4/1:2 E4 | C5/1:2 C5/1:2 F#4/1:2 F#4/1:2 | G4/1:2 R/1:2 G5',
        parts: [1, 9],
        clarinet: { shift: 0, formal: false },
        range: 'G3–G5',
        fact: '安安靜靜的音樂忽然很大聲「砰」一下，所以叫「驚愕」。',
        source: [
            { what: '第 94 號交響曲第二樂章，Muzio Clementi 改編的鋼琴譜，右手最上面的音',
              publisher: 'Clementi & Co.（London）', year: '約 1823',
              url: 'https://archive.org/details/surprisehaydnsce00hayd',
              bars: '第 8 頁第一行 10 小節、第二行第 1～6 小節' },
            { what: '《Symphonien für Piano Solo》第 94 號交響曲第二樂章，August Horn 改編，右手最上面的音',
              publisher: 'C.F. Peters（Leipzig）', year: 1880,
              url: 'https://archive.org/details/aeb0406.0001.001.umich.edu',
              bars: '第 96 頁第一行 9 小節、第二行第 1～7 小節' }
        ]
    },
    {
        id: 'song-minuet', title: 'G 大調小步舞曲', composer: '佩措爾德', order: 5,
        meter: [3, 4], pickup: 0, key: 'G', bpm: 112, start: 60,
        notes:
            'D5 G4/1:2 A4/1:2 B4/1:2 C5/1:2 | D5 G4 G4 | E5 C5/1:2 D5/1:2 E5/1:2 F#5/1:2 | G5 G4 G4 | ' +
            'C5 D5/1:2 C5/1:2 B4/1:2 A4/1:2 | B4 C5/1:2 B4/1:2 A4/1:2 G4/1:2 | F#4 G4/1:2 A4/1:2 B4/1:2 G4/1:2 | A4/3 | ' +
            'D5 G4/1:2 A4/1:2 B4/1:2 C5/1:2 | D5 G4 G4 | E5 C5/1:2 D5/1:2 E5/1:2 F#5/1:2 | G5 G4 G4 | ' +
            'C5 D5/1:2 C5/1:2 B4/1:2 A4/1:2 | B4 C5/1:2 B4/1:2 A4/1:2 G4/1:2 | A4 B4/1:2 A4/1:2 G4/1:2 F#4/1:2 | G4/3',
        parts: [1, 9],
        clarinet: { shift: -12, formal: true },
        range: 'F#4–G5',
        fact: '很多人以為這首是巴哈寫的，其實是佩措爾德寫的。它被抄在巴哈太太的音樂筆記本裡。',
        source: [
            { what: '巴哈全集第 43 年度第 2 冊〈安娜·瑪格達蓮娜的樂譜本〉第 IV 首，右手（Paul Graf Waldersee 編）',
              publisher: 'Bach-Gesellschaft（Leipzig, Breitkopf）', year: 1894,
              url: 'https://archive.org/details/bach-gesellschaft-ausgabe',
              bars: '第 26 頁第 1、2 行，第 1～16 小節' },
            { what: '1725 年樂譜本的單行本，右手（Richard Batka 編）',
              publisher: 'G.D.W. Callwey（München）', year: 1906,
              url: 'https://archive.org/details/johannsebastianb00bach_0',
              bars: '第 44 頁第 1、2 行，第 1～16 小節' }
        ],
        caveat: '兩份出處的源頭是同一本 1725 年的手稿（兩個編者各自刻版），不算兩個獨立的來源'
    }
];

/** 使用者聽過、說對了才填：{ 'song-demo': '2027-01-05' }。 */
export const SONG_CHECKED = {
    'song-joy': '2027-01-01',
    'song-chime': '2027-01-01',
    'song-twinkle': '2027-01-01',
    'song-surprise': '2027-01-01',
    'song-minuet': '2027-01-01'
};

/** 這一首可不可以給小孩看：聽過（有日期）才可以；draft＝「草稿也顯示」（?draft、?debug）。checked 平常不用給（測試用）。 */
export function songVisible(id, draft, checked) {
    const list = checked || SONG_CHECKED;
    return !!draft || (Object.prototype.hasOwnProperty.call(list, id) && !!list[id]);
}
