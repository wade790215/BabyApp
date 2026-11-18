using System;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;

namespace BabyApp.Data
{
    /// <summary>
    /// 兒歌的音符表：每首歌的每個音（音高、幾拍）都寫在這裡，全專案只有這一份。
    /// Editor 照它合成旋律檔（BabyAppSongSynth）、兒歌頁照它讓小熊跟拍子跳與冒音符（SongScreen）、
    /// 素材檢查照它確認旋律檔沒有過期。所以改了音符一定要重建場景，旋律檔才會跟著重做。
    ///
    /// 只有旋律，沒有歌詞：每首的旋律都是公有領域的老歌（出處在 docs/素材授權.md），中文詞的版權查不到（docs/research/2026-11-18-兒歌.md）。
    ///
    /// 音符的寫法：用空白分開；「|」是小節線，只拿來驗拍數。
    /// 音名＋八度（C4 是中央 C），可以加 # 或 b；「/」後面是拍數，沒寫就是 1 拍：
    /// D4 一拍、A4/2 兩拍、G4/3 三拍、C5/.5 半拍、C5/1:3 三分之一拍（6/8 拍的歌用）。R 是休止符。
    ///
    /// 弱起拍的歌（第一個音不在小節的第一拍，像 Happy Birthday 的「Hap-py」）：第一小節照樣寫滿，前面用休止符墊，
    /// 再用最後一個參數 skip 說「開頭這幾個整拍不要」——旋律檔會從那裡開始，不然點了歌要先聽一小節的空白。
    /// 拍子的編號不變（小節的第一拍還是小熊跳的那一拍），只是前 skip 拍不在檔案裡。要唱兩遍就把兩遍直接寫出來，
    /// 第一遍的最後一小節接第二遍的弱起；用 times 重複的話中間會多一小節空白。
    ///
    /// 加一首歌：在 All 加一行，再補 Strings 的 song_{id}、tools/prompts.csv 的歌名語音、Art/Songs/song_{id}.png，
    /// 然後重建場景。程式不用改。
    /// </summary>
    public static class SongBook
    {
        /// <summary>旋律檔開頭留的靜音（秒），免得第一個音「啪」一聲。</summary>
        public const float LeadIn = 0.10f;
        /// <summary>最後一個音之後留多久讓它自己消失（秒）。</summary>
        public const float Tail = 1.2f;

        public readonly struct Note
        {
            /// <summary>MIDI 音高（C4 = 60）；-1 是休止。</summary>
            public readonly int Midi;
            public readonly float Beats;
            /// <summary>從歌的開頭算起第幾拍開始（0 起算）。</summary>
            public readonly float BeatStart;
            /// <summary>在旋律檔裡第幾秒開始（已經含 LeadIn）。</summary>
            public readonly float Time;

            public Note(int midi, float beats, float beatStart, float time)
            {
                Midi = midi;
                Beats = beats;
                BeatStart = beatStart;
                Time = time;
            }

            public bool IsRest => Midi < 0;
        }

        public sealed class Song
        {
            public readonly string Id;
            public readonly float Bpm;
            public readonly int BeatsPerBar;
            /// <summary>整首唱幾遍（太短的歌唱兩遍）。</summary>
            public readonly int Times;
            /// <summary>弱起拍的歌：開頭有幾個整拍是墊的休止符、不放進旋律檔。</summary>
            public readonly int SkipBeats;
            public readonly string Score;
            /// <summary>兒歌頁那一格的底色（重建場景時用）。</summary>
            public readonly Color32 Tile;

            /// <summary>已經照 Times 展開的每一個音。</summary>
            public readonly Note[] Notes;
            public readonly int TotalBeats;
            public readonly int MinMidi;
            public readonly int MaxMidi;

            private readonly List<string> _errors = new List<string>();
            public IReadOnlyList<string> Errors => _errors;

            public float BeatSeconds => 60f / Bpm;
            /// <summary>第 k 拍在旋律檔裡的秒數。弱起拍的歌，前 SkipBeats 拍是負的（不在檔案裡）。</summary>
            public float BeatTime(int k) => LeadIn + (k - SkipBeats) * BeatSeconds;
            /// <summary>旋律檔的長度（秒）。</summary>
            public float Length => LeadIn + (TotalBeats - SkipBeats) * BeatSeconds + Tail;

            public Song(string id, float bpm, int beatsPerBar, int times, string score, Color32 tile, int skip = 0)
            {
                Id = id;
                Bpm = Mathf.Max(1f, bpm);
                BeatsPerBar = Mathf.Max(1, beatsPerBar);
                Times = Mathf.Max(1, times);
                SkipBeats = Mathf.Max(0, skip);
                Score = score ?? "";
                Tile = tile;

                // 這裡是靜態初始化的一部分：丟例外會讓整個 SongBook 用不了，所以錯誤只記下來、那個字跳過
                var once = new List<(int midi, float beats)>();
                try
                {
                    Parse(once);
                }
                catch (Exception e)
                {
                    _errors.Add("《" + Id + "》的音符表讀不了：" + e.Message);
                }

                var notes = new List<Note>();
                float beat = 0f;
                int min = int.MaxValue, max = int.MinValue;
                for (int t = 0; t < Times; t++)
                {
                    foreach (var (midi, beats) in once)
                    {
                        notes.Add(new Note(midi, beats, beat, LeadIn + (beat - SkipBeats) * BeatSeconds));
                        if (midi >= 0 && beat < SkipBeats - 0.001f)
                            _errors.Add("《" + Id + "》開頭要跳過 " + SkipBeats + " 拍，但第 " + beat.ToString("0.##") + " 拍就有音了");
                        beat += beats;
                        if (midi < 0) continue;
                        min = Mathf.Min(min, midi);
                        max = Mathf.Max(max, midi);
                    }
                }
                Notes = notes.ToArray();
                TotalBeats = Mathf.RoundToInt(beat);
                if (Mathf.Abs(beat - TotalBeats) > 0.001f) _errors.Add("《" + Id + "》的總拍數是 " + beat.ToString("0.##") + "，不是整數");
                MinMidi = min == int.MaxValue ? 60 : min;
                MaxMidi = max == int.MinValue ? 60 : max;
                if (Notes.Length == 0) _errors.Add("《" + Id + "》一個音都沒有");
            }

            private void Parse(List<(int midi, float beats)> into)
            {
                int bar = 1;
                float inBar = 0f;
                foreach (string token in Score.Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    if (token == "|")
                    {
                        CheckBar(bar, inBar);
                        bar++;
                        inBar = 0f;
                        continue;
                    }
                    if (!TryParseNote(token, out int midi, out float beats))
                    {
                        _errors.Add("《" + Id + "》第 " + bar + " 小節有看不懂的音「" + token + "」");
                        continue;
                    }
                    into.Add((midi, beats));
                    inBar += beats;
                }
                if (inBar > 0f) CheckBar(bar, inBar);
            }

            private void CheckBar(int bar, float beats)
            {
                if (Mathf.Abs(beats - BeatsPerBar) > 0.001f)
                    _errors.Add("《" + Id + "》第 " + bar + " 小節拍數是 " + beats.ToString("0.##") + "，不是 " + BeatsPerBar);
            }
        }

        /// <summary>順序就是兒歌頁上由左到右的順序。</summary>
        public static readonly Song[] All =
        {
            // 小星星／Twinkle Twinkle Little Star：D 大調。六句，每句六個一拍加一個兩拍
            new Song("twinkle", 96f, 4, 1,
                "D4 D4 A4 A4 | B4 B4 A4/2 | G4 G4 F#4 F#4 | E4 E4 D4/2 | " +
                "A4 A4 G4 G4 | F#4 F#4 E4/2 | A4 A4 G4 G4 | F#4 F#4 E4/2 | " +
                "D4 D4 A4 A4 | B4 B4 A4/2 | G4 G4 F#4 F#4 | E4 E4 D4/2",
                new Color32(0x8F, 0xA8, 0xFF, 0xFF)),

            // 王老先生有塊地／Old MacDonald Had a Farm：G 大調，一段完整的主歌
            // （有塊地 → 咿呀咿呀喲 → 他在田邊養小牛 → 咿呀咿呀喲 → 這裡哞那裡哞 → 回到開頭）
            new Song("farm", 112f, 4, 1,
                "G4 G4 G4 D4 | E4 E4 D4/2 | B4 B4 A4 A4 | G4/3 D4 | " +
                "G4 G4 G4 D4 | E4 E4 D4/2 | B4 B4 A4 A4 | G4/3 D4/.5 D4/.5 | " +
                "G4 G4 G4 D4/.5 D4/.5 | G4 G4 G4/2 | G4/.5 G4/.5 G4 G4/.5 G4/.5 G4 | G4/.5 G4/.5 G4/.5 G4/.5 G4 G4 | " +
                "G4 G4 G4 D4 | E4 E4 D4/2 | B4 B4 A4 A4 | G4/4",
                new Color32(0xB5, 0xE0, 0x6C, 0xFF)),

            // 兩隻老虎／Frère Jacques：F 大調。四句各重複一次，一遍只有 17 秒，所以唱兩遍
            new Song("tigers", 112f, 4, 2,
                "F4 G4 A4 F4 | F4 G4 A4 F4 | A4 Bb4 C5/2 | A4 Bb4 C5/2 | " +
                "C5/.5 D5/.5 C5/.5 Bb4/.5 A4 F4 | C5/.5 D5/.5 C5/.5 Bb4/.5 A4 F4 | F4 C4 F4/2 | F4 C4 F4/2",
                new Color32(0x6F, 0xCB, 0xFF, 0xFF)),

            // 划小船／Row, Row, Row Your Boat：C 大調，6/8 拍——這裡的一拍是三個八分音符，所以有 2:3、1:3 拍的音。
            // 一遍只有 11 秒，唱三遍
            new Song("boat", 84f, 2, 3,
                "C4 C4 | C4/2:3 D4/1:3 E4 | E4/2:3 D4/1:3 E4/2:3 F4/1:3 | G4/2 | " +
                "C5/1:3 C5/1:3 C5/1:3 G4/1:3 G4/1:3 G4/1:3 | E4/1:3 E4/1:3 E4/1:3 C4/1:3 C4/1:3 C4/1:3 | " +
                "G4/2:3 F4/1:3 E4/2:3 D4/1:3 | C4/2",
                new Color32(0x62, 0xD2, 0xC3, 0xFF)),

            // 瑪莉有隻小綿羊／Mary Had a Little Lamb：F 大調，唱兩遍
            new Song("lamb", 108f, 4, 2,
                "A4/1.5 G4/.5 F4 G4 | A4 A4 A4/2 | G4 G4 G4/2 | A4 C5 C5/2 | " +
                "A4/1.5 G4/.5 F4 G4 | A4 A4 A4 A4 | G4 G4 A4 G4 | F4/4",
                new Color32(0xFF, 0xA9, 0xC4, 0xFF)),

            // 倫敦鐵橋垮下來／London Bridge Is Falling Down：D 大調，唱兩遍
            new Song("bridge", 112f, 4, 2,
                "A4/1.5 B4/.5 A4 G4 | F#4 G4 A4/2 | E4 F#4 G4/2 | F#4 G4 A4/2 | " +
                "A4/1.5 B4/.5 A4 G4 | F#4 G4 A4/2 | E4/2 A4/2 | F#4 D4/3",
                new Color32(0xFF, 0xD3, 0x6B, 0xFF)),

            // 小蜘蛛／Itsy Bitsy Spider：F 大調，6/8 拍（一拍＝三個八分音符），弱起：第一個音在第一小節的最後三分之一拍。
            // 一遍 16 小節，唱一遍
            new Song("spider", 84f, 2, 1,
                "R/5:3 C4/1:3 | " +
                "F4/2:3 F4/1:3 F4/2:3 G4/1:3 | A4 A4/2:3 A4/1:3 | G4/2:3 F4/1:3 G4/2:3 A4/1:3 | F4/2 | " +
                "A4 A4/2:3 Bb4/1:3 | C5/5:3 C5/1:3 | Bb4/2:3 A4/1:3 Bb4/2:3 C5/1:3 | A4/2 | " +
                "F4 F4/2:3 G4/1:3 | A4/5:3 A4/1:3 | G4/2:3 F4/1:3 G4/2:3 A4/1:3 | F4 C4/2:3 C4/1:3 | " +
                "F4/2:3 F4/1:3 F4/2:3 G4/1:3 | A4 A4/2:3 A4/1:3 | G4/2:3 F4/1:3 G4/2:3 A4/1:3 | F4/2",
                new Color32(0xFF, 0x9F, 0x80, 0xFF), skip: 1),

            // 生日快樂／Happy Birthday to You：F 大調，3/4 拍，弱起（「Hap-py」在第三拍）。一遍只有 8 小節，
            // 兩遍直接寫出來：第一遍最後一小節的第三拍就是第二遍的「Hap-py」
            new Song("birthday", 104f, 3, 1,
                "R/2 C4/.75 C4/.25 | " +
                "D4 C4 F4 | E4/2 C4/.75 C4/.25 | D4 C4 G4 | F4/2 C4/.75 C4/.25 | " +
                "C5 A4 F4 | E4 D4 Bb4/.75 Bb4/.25 | A4 F4 G4 | F4/2 C4/.75 C4/.25 | " +
                "D4 C4 F4 | E4/2 C4/.75 C4/.25 | D4 C4 G4 | F4/2 C4/.75 C4/.25 | " +
                "C5 A4 F4 | E4 D4 Bb4/.75 Bb4/.25 | A4 F4 G4 | F4/3",
                new Color32(0xC9, 0xA8, 0xFF, 0xFF), skip: 1),

            // 公車輪子轉呀轉／The Wheels on the Bus：F 大調，弱起（「The」在第四拍）。兩遍直接寫出來
            new Song("bus", 116f, 4, 1,
                "R/3 C4 | " +
                "F4 F4/.5 F4/.5 F4 A4 | C5 A4 F4/2 | G4 E4 C4/2 | C5 A4 F4 C4 | " +
                "F4 F4/.5 F4/.5 F4 A4 | C5 A4 F4/2 | G4/2 C4 C4 | F4/3 C4 | " +
                "F4 F4/.5 F4/.5 F4 A4 | C5 A4 F4/2 | G4 E4 C4/2 | C5 A4 F4 C4 | " +
                "F4 F4/.5 F4/.5 F4 A4 | C5 A4 F4/2 | G4/2 C4 C4 | F4/4",
                new Color32(0x8E, 0xDC, 0xB0, 0xFF), skip: 2)
        };

        public static int IndexOf(string id)
        {
            for (int i = 0; i < All.Length; i++)
            {
                if (All[i].Id == id) return i;
            }
            return -1;
        }

        /// <summary>MIDI 音高的頻率（A4 = 69 = 440 Hz）。</summary>
        public static float Frequency(int midi) => 440f * Mathf.Pow(2f, (midi - 69) / 12f);

        /// <summary>每首歌的音符表有沒有寫錯（小節拍數不對、看不懂的字、代號重複）。沒有問題回傳空的。</summary>
        public static List<string> Validate()
        {
            var errors = new List<string>();
            var seen = new HashSet<string>();
            foreach (var song in All)
            {
                if (string.IsNullOrEmpty(song.Id)) errors.Add("有一首歌沒有代號");
                else if (!seen.Add(song.Id)) errors.Add("歌的代號「" + song.Id + "」重複了");
                errors.AddRange(song.Errors);
            }
            return errors;
        }

        private static bool TryParseNote(string token, out int midi, out float beats)
        {
            midi = -1;
            beats = 1f;

            string pitch = token;
            int slash = token.IndexOf('/');
            if (slash >= 0)
            {
                pitch = token.Substring(0, slash);
                string length = token.Substring(slash + 1);
                int colon = length.IndexOf(':');
                if (colon >= 0)
                {
                    // 分數：1:3 是三分之一拍。寫成小數 .333 的話六個加起來不是整數，小節會驗不過
                    if (!float.TryParse(length.Substring(0, colon), NumberStyles.Float, CultureInfo.InvariantCulture, out float top) ||
                        !float.TryParse(length.Substring(colon + 1), NumberStyles.Float, CultureInfo.InvariantCulture, out float bottom) ||
                        bottom <= 0f)
                        return false;
                    beats = top / bottom;
                }
                else if (!float.TryParse(length, NumberStyles.Float, CultureInfo.InvariantCulture, out beats)) return false;
                if (beats <= 0f) return false;
            }

            if (pitch == "R") return true;
            if (pitch.Length < 2) return false;

            int semitone;
            switch (pitch[0])
            {
                case 'C': semitone = 0; break;
                case 'D': semitone = 2; break;
                case 'E': semitone = 4; break;
                case 'F': semitone = 5; break;
                case 'G': semitone = 7; break;
                case 'A': semitone = 9; break;
                case 'B': semitone = 11; break;
                default: return false;
            }

            int at = 1;
            if (pitch[at] == '#') { semitone++; at++; }
            else if (pitch[at] == 'b') { semitone--; at++; }

            if (!int.TryParse(pitch.Substring(at), NumberStyles.Integer, CultureInfo.InvariantCulture, out int octave)) return false;
            if (octave < 0 || octave > 8) return false;
            midi = 12 * (octave + 1) + semitone;
            return true;
        }
    }
}
