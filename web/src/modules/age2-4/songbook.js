// 兒歌的音符表：每首歌的每個音（音高、幾拍）。
// 這裡只拿它來對拍子（小熊哪一拍跳、哪個音冒音符）；旋律檔 assets/audio/songs/melody_{id}.wav 是
// 以前 Unity 版照同一份表合成好的（那支合成程式跟 Unity 一起拿掉了，在 git 的 unity-final 標籤裡）。
// 所以 **這裡的音符跟旋律檔要對得上**：只改這裡不重做旋律檔，畫面的拍子會跟聲音錯開；
// 要改歌或加歌得先有新的旋律檔（目前沒有工具做，見 web/README.md 的「還沒做的」）。
//
// 音符的寫法：用空白分開；「|」是小節線，只拿來驗拍數。
// 音名＋八度（C4 是中央 C），可以加 # 或 b；「/」後面是拍數，沒寫就是 1 拍：
// D4 一拍、A4/2 兩拍、C5/.5 半拍、C5/1:3 三分之一拍（6/8 拍的歌用）。R 是休止符。
// 弱起拍的歌：第一小節照樣寫滿、前面用休止符墊，再用 skip 說開頭幾個整拍不在旋律檔裡。

/** 旋律檔開頭留的靜音（秒）。 */
export const LEAD_IN = 0.10;
/** 最後一個音之後留多久讓它自己消失（秒）。 */
export const TAIL = 1.2;

const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 讀一個音：回傳 { midi, beats }（休止符的 midi 是 -1），看不懂回傳 null。 */
function parseNote(token) {
    let pitch = token;
    let beats = 1;
    const slash = token.indexOf('/');
    if (slash >= 0) {
        pitch = token.slice(0, slash);
        const length = token.slice(slash + 1);
        const colon = length.indexOf(':');
        if (colon >= 0) {
            // 分數：1:3 是三分之一拍。寫成小數 .333 的話六個加起來不是整數
            const top = Number(length.slice(0, colon)), bottom = Number(length.slice(colon + 1));
            if (!isFinite(top) || !isFinite(bottom) || bottom <= 0) return null;
            beats = top / bottom;
        } else {
            beats = Number(length);
            if (length === '' || !isFinite(beats)) return null;
        }
        if (beats <= 0) return null;
    }

    if (pitch === 'R') return { midi: -1, beats };
    if (pitch.length < 2 || !(pitch[0] in SEMITONES)) return null;
    let semitone = SEMITONES[pitch[0]];
    let at = 1;
    if (pitch[at] === '#') { semitone++; at++; }
    else if (pitch[at] === 'b') { semitone--; at++; }
    const digits = pitch.slice(at);
    if (!/^\d+$/.test(digits)) return null;
    const octave = parseInt(digits, 10);
    if (octave < 0 || octave > 8) return null;
    return { midi: 12 * (octave + 1) + semitone, beats };
}

class Song {
    /**
     * @param id 代號（圖 song_{id}、旋律 melody_{id}、歌名語音 song_{id}）
     * @param bpm 速度   @param beatsPerBar 一小節幾拍   @param times 整首唱幾遍
     * @param score 音符表   @param tile 兒歌頁那一格的底色   @param skip 弱起拍：開頭幾個整拍不在旋律檔裡
     */
    constructor(id, bpm, beatsPerBar, times, score, tile, skip = 0) {
        this.id = id;
        this.bpm = Math.max(1, bpm);
        this.beatsPerBar = Math.max(1, beatsPerBar);
        this.times = Math.max(1, times);
        this.skipBeats = Math.max(0, skip);
        this.tile = tile;
        this.errors = [];

        const once = [];
        let bar = 1, inBar = 0;
        const checkBar = () => {
            if (Math.abs(inBar - this.beatsPerBar) > 0.001) {
                this.errors.push(`《${id}》第 ${bar} 小節拍數是 ${inBar.toFixed(2)}，不是 ${this.beatsPerBar}`);
            }
        };
        for (const token of score.split(/\s+/).filter(Boolean)) {
            if (token === '|') { checkBar(); bar++; inBar = 0; continue; }
            const note = parseNote(token);
            if (!note) { this.errors.push(`《${id}》第 ${bar} 小節有看不懂的音「${token}」`); continue; }
            once.push(note);
            inBar += note.beats;
        }
        if (inBar > 0) checkBar();

        /** 已經照 times 展開的每一個音：{ midi, beats, beatStart, time }，time 是在旋律檔裡第幾秒開始。 */
        this.notes = [];
        let beat = 0, min = Infinity, max = -Infinity;
        for (let t = 0; t < this.times; t++) {
            for (const { midi, beats } of once) {
                this.notes.push({ midi, beats, beatStart: beat, time: LEAD_IN + (beat - this.skipBeats) * this.beatSeconds });
                beat += beats;
                if (midi < 0) continue;
                min = Math.min(min, midi);
                max = Math.max(max, midi);
            }
        }
        this.totalBeats = Math.round(beat);
        if (Math.abs(beat - this.totalBeats) > 0.001) this.errors.push(`《${id}》的總拍數是 ${beat.toFixed(2)}，不是整數`);
        this.minMidi = isFinite(min) ? min : 60;
        this.maxMidi = isFinite(max) ? max : 60;
        if (this.notes.length === 0) this.errors.push(`《${id}》一個音都沒有`);
    }

    get beatSeconds() { return 60 / this.bpm; }
    /** 第 k 拍在旋律檔裡的秒數。弱起拍的歌，前 skipBeats 拍是負的（不在檔案裡）。 */
    beatTime(k) { return LEAD_IN + (k - this.skipBeats) * this.beatSeconds; }
    /** 旋律檔的長度（秒）。 */
    get length() { return LEAD_IN + (this.totalBeats - this.skipBeats) * this.beatSeconds + TAIL; }
}

/** 順序就是兒歌頁上由左到右、由上到下的順序。 */
const all = [
    // 小星星／Twinkle Twinkle Little Star：D 大調
    new Song('twinkle', 96, 4, 1,
        'D4 D4 A4 A4 | B4 B4 A4/2 | G4 G4 F#4 F#4 | E4 E4 D4/2 | ' +
        'A4 A4 G4 G4 | F#4 F#4 E4/2 | A4 A4 G4 G4 | F#4 F#4 E4/2 | ' +
        'D4 D4 A4 A4 | B4 B4 A4/2 | G4 G4 F#4 F#4 | E4 E4 D4/2',
        0x8FA8FF),

    // 王老先生有塊地／Old MacDonald Had a Farm：G 大調
    new Song('farm', 112, 4, 1,
        'G4 G4 G4 D4 | E4 E4 D4/2 | B4 B4 A4 A4 | G4/3 D4 | ' +
        'G4 G4 G4 D4 | E4 E4 D4/2 | B4 B4 A4 A4 | G4/3 D4/.5 D4/.5 | ' +
        'G4 G4 G4 D4/.5 D4/.5 | G4 G4 G4/2 | G4/.5 G4/.5 G4 G4/.5 G4/.5 G4 | G4/.5 G4/.5 G4/.5 G4/.5 G4 G4 | ' +
        'G4 G4 G4 D4 | E4 E4 D4/2 | B4 B4 A4 A4 | G4/4',
        0xB5E06C),

    // 兩隻老虎／Frère Jacques：F 大調，唱兩遍
    new Song('tigers', 112, 4, 2,
        'F4 G4 A4 F4 | F4 G4 A4 F4 | A4 Bb4 C5/2 | A4 Bb4 C5/2 | ' +
        'C5/.5 D5/.5 C5/.5 Bb4/.5 A4 F4 | C5/.5 D5/.5 C5/.5 Bb4/.5 A4 F4 | F4 C4 F4/2 | F4 C4 F4/2',
        0x6FCBFF),

    // 划小船／Row, Row, Row Your Boat：C 大調，6/8 拍（一拍＝三個八分音符），唱三遍
    new Song('boat', 84, 2, 3,
        'C4 C4 | C4/2:3 D4/1:3 E4 | E4/2:3 D4/1:3 E4/2:3 F4/1:3 | G4/2 | ' +
        'C5/1:3 C5/1:3 C5/1:3 G4/1:3 G4/1:3 G4/1:3 | E4/1:3 E4/1:3 E4/1:3 C4/1:3 C4/1:3 C4/1:3 | ' +
        'G4/2:3 F4/1:3 E4/2:3 D4/1:3 | C4/2',
        0x62D2C3),

    // 瑪莉有隻小綿羊／Mary Had a Little Lamb：F 大調，唱兩遍
    new Song('lamb', 108, 4, 2,
        'A4/1.5 G4/.5 F4 G4 | A4 A4 A4/2 | G4 G4 G4/2 | A4 C5 C5/2 | ' +
        'A4/1.5 G4/.5 F4 G4 | A4 A4 A4 A4 | G4 G4 A4 G4 | F4/4',
        0xFFA9C4),

    // 倫敦鐵橋垮下來／London Bridge Is Falling Down：D 大調，唱兩遍
    new Song('bridge', 112, 4, 2,
        'A4/1.5 B4/.5 A4 G4 | F#4 G4 A4/2 | E4 F#4 G4/2 | F#4 G4 A4/2 | ' +
        'A4/1.5 B4/.5 A4 G4 | F#4 G4 A4/2 | E4/2 A4/2 | F#4 D4/3',
        0xFFD36B),

    // 小蜘蛛／Itsy Bitsy Spider：F 大調，6/8 拍，弱起
    new Song('spider', 84, 2, 1,
        'R/5:3 C4/1:3 | ' +
        'F4/2:3 F4/1:3 F4/2:3 G4/1:3 | A4 A4/2:3 A4/1:3 | G4/2:3 F4/1:3 G4/2:3 A4/1:3 | F4/2 | ' +
        'A4 A4/2:3 Bb4/1:3 | C5/5:3 C5/1:3 | Bb4/2:3 A4/1:3 Bb4/2:3 C5/1:3 | A4/2 | ' +
        'F4 F4/2:3 G4/1:3 | A4/5:3 A4/1:3 | G4/2:3 F4/1:3 G4/2:3 A4/1:3 | F4 C4/2:3 C4/1:3 | ' +
        'F4/2:3 F4/1:3 F4/2:3 G4/1:3 | A4 A4/2:3 A4/1:3 | G4/2:3 F4/1:3 G4/2:3 A4/1:3 | F4/2',
        0xFF9F80, 1),

    // 生日快樂／Happy Birthday to You：F 大調，3/4 拍，弱起，兩遍直接寫出來
    new Song('birthday', 104, 3, 1,
        'R/2 C4/.75 C4/.25 | ' +
        'D4 C4 F4 | E4/2 C4/.75 C4/.25 | D4 C4 G4 | F4/2 C4/.75 C4/.25 | ' +
        'C5 A4 F4 | E4 D4 Bb4/.75 Bb4/.25 | A4 F4 G4 | F4/2 C4/.75 C4/.25 | ' +
        'D4 C4 F4 | E4/2 C4/.75 C4/.25 | D4 C4 G4 | F4/2 C4/.75 C4/.25 | ' +
        'C5 A4 F4 | E4 D4 Bb4/.75 Bb4/.25 | A4 F4 G4 | F4/3',
        0xC9A8FF, 1),

    // 公車輪子轉呀轉／The Wheels on the Bus：F 大調，弱起，兩遍直接寫出來
    new Song('bus', 116, 4, 1,
        'R/3 C4 | ' +
        'F4 F4/.5 F4/.5 F4 A4 | C5 A4 F4/2 | G4 E4 C4/2 | C5 A4 F4 C4 | ' +
        'F4 F4/.5 F4/.5 F4 A4 | C5 A4 F4/2 | G4/2 C4 C4 | F4/3 C4 | ' +
        'F4 F4/.5 F4/.5 F4 A4 | C5 A4 F4/2 | G4 E4 C4/2 | C5 A4 F4 C4 | ' +
        'F4 F4/.5 F4/.5 F4 A4 | C5 A4 F4/2 | G4/2 C4 C4 | F4/4',
        0x8EDCB0, 2)
];

export const SongBook = {
    all,
    indexOf(id) { return all.findIndex(song => song.id === id); },
    /** 每首歌的音符表有沒有寫錯。沒有問題回傳空陣列。 */
    validate() {
        const errors = [];
        const seen = new Set();
        for (const song of all) {
            if (!song.id) errors.push('有一首歌沒有代號');
            else if (seen.has(song.id)) errors.push(`歌的代號「${song.id}」重複了`);
            seen.add(song.id);
            errors.push(...song.errors);
        }
        return errors;
    }
};
