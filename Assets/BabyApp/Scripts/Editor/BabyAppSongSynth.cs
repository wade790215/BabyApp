using System;
using System.Globalization;
using System.IO;
using BabyApp.Core;
using BabyApp.Data;
using UnityEditor;
using UnityEngine;
using Object = UnityEngine.Object;

namespace BabyApp.EditorTools
{
    /// <summary>
    /// 照 <see cref="SongBook"/> 的音符表把兒歌旋律合成成 WAV（Audio/Songs/melody_{id}.wav），重建場景時做。
    /// 音色是木琴／音樂盒那一類：一個柔和的基音，敲下去的瞬間帶一點很快消失的高泛音，跟介面音效的木頭聲是一家。
    /// 只有一條單音旋律，沒有伴奏、沒有人聲。
    ///
    /// 旋律檔跟畫面上的拍子出自同一份音符表，所以「表改了、檔沒重做」不能發生：
    /// 合成時把音符表的簽名寫進這個檔的 .meta（AssetImporter.userData），重建場景時簽名不一樣就重做，
    /// 素材檢查也會比。所以不像介面音效那樣「檔案在就不重做」。
    /// 想換音色就改這裡再把 SynthVersion 加一；想整體大小聲就改 TargetLufs，下次重建場景三首會自己重做。
    /// </summary>
    public static class BabyAppSongSynth
    {
        private const int Rate = 22050;
        /// <summary>合成方法改了就加一，舊的旋律檔才會被重做。</summary>
        private const int SynthVersion = 1;
        /// <summary>
        /// 整首的響度（LUFS）。比名稱語音與叫聲（約 -19）小一點點：歌名念出來要比旋律清楚，
        /// 而且這是連續三十幾秒的聲音，不該比點一下才響的叫聲還大聲。
        /// </summary>
        public const float TargetLufs = -20f;
        /// <summary>素材檢查用：匯入後的響度離目標超過這麼多算問題（留給壓縮的誤差）。</summary>
        public const float CheckTolerance = 1.5f;
        private const float Ceiling = 0.89f;

        public static string MelodyPath(string id) => BabyAppPaths.SongAudio + "/melody_" + id + ".wav";

        /// <summary>這首歌「現在的音符表＋現在的合成方法」的簽名。旋律檔的 .meta 裡存著它被合成時的簽名。</summary>
        public static string Signature(SongBook.Song song)
        {
            var inv = CultureInfo.InvariantCulture;
            string signature = string.Join("|", song.Id, song.Bpm.ToString("R", inv), song.BeatsPerBar.ToString(inv), song.Times.ToString(inv),
                song.Score, "v" + SynthVersion, TargetLufs.ToString("R", inv), Rate.ToString(inv),
                SongBook.LeadIn.ToString("R", inv), SongBook.Tail.ToString("R", inv));
            // 弱起拍的歌才多這一段：沒有跳拍的歌簽名跟以前一樣，不會全部被重做一次
            return song.SkipBeats > 0 ? signature + "|skip" + song.SkipBeats.ToString(inv) : signature;
        }

        /// <summary>旋律檔在、而且是照現在的音符表合成的。</summary>
        public static bool IsCurrent(SongBook.Song song)
        {
            string path = MelodyPath(song.Id);
            if (!File.Exists(path)) return false;
            var importer = AssetImporter.GetAtPath(path);
            return importer != null && importer.userData == Signature(song);
        }

        /// <summary>每首歌的旋律檔都備好（過期的重做），照 SongBook.All 的順序回傳。</summary>
        public static AudioClip[] EnsureAll()
        {
            Directory.CreateDirectory(BabyAppPaths.SongAudio);
            var clips = new AudioClip[SongBook.All.Length];
            for (int i = 0; i < clips.Length; i++) clips[i] = Ensure(SongBook.All[i]);
            return clips;
        }

        private static AudioClip Ensure(SongBook.Song song)
        {
            string path = MelodyPath(song.Id);
            if (IsCurrent(song))
            {
                var existing = AssetDatabase.LoadAssetAtPath<AudioClip>(path);
                if (existing != null) return existing;
            }

            float[] samples = Synthesize(song);
            float lufs = Normalize(samples);
            WriteWav(path, samples);

            // 第一次連資料夾都是新的，要整個重新整理 Unity 才認得
            AssetDatabase.Refresh();
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
            var importer = AssetImporter.GetAtPath(path);
            if (importer == null)
            {
                Debug.LogError("[BabyApp] 兒歌旋律 " + path + " 寫出去了但 Unity 匯不進來。");
                return null;
            }
            importer.userData = Signature(song);
            importer.SaveAndReimport();

            Debug.Log("[BabyApp] 兒歌旋律 " + song.Id + " 重做了：" + song.Length.ToString("F1") + " 秒、" + song.Notes.Length + " 個音、"
                      + lufs.ToString("F1") + " LUFS。");
            return AssetDatabase.LoadAssetAtPath<AudioClip>(path);
        }

        /// <summary>合成一首（單聲道、<see cref="Rate"/> Hz，還沒調音量）。</summary>
        public static float[] Synthesize(SongBook.Song song)
        {
            var buffer = new float[Mathf.RoundToInt(song.Length * Rate)];
            var random = new System.Random(12345); // 固定種子：同一份音符表每次合成出來都一樣

            foreach (var note in song.Notes)
            {
                if (note.IsRest) continue;

                float frequency = SongBook.Frequency(note.Midi);
                float duration = note.Beats * song.BeatSeconds;
                // 長音響久一點、短音收得快，但都不會硬切：尾巴自然疊到下一個音上
                float tau = Mathf.Clamp(0.45f * duration, 0.12f, 0.45f);
                float ring = Mathf.Min(5f * tau, duration + 0.25f);
                int start = Mathf.RoundToInt(note.Time * Rate);
                int count = Mathf.RoundToInt(ring * Rate);
                float lowpassed = 0f;

                for (int i = 0; i < count; i++)
                {
                    int at = start + i;
                    if (at >= buffer.Length) break;

                    float t = i / (float)Rate;
                    float envelope = Mathf.Clamp01(t / 0.004f) * Mathf.Exp(-t / tau);
                    float left = ring - t;
                    if (left < 0.03f) envelope *= left / 0.03f;

                    // 基音為主；高兩個八度的泛音很快消失，是敲下去那一下的「叩」；泛音都是整數倍，音高不會聽起來歪
                    double phase = 2.0 * Math.PI * frequency * t;
                    float tone = (float)Math.Sin(phase)
                                 + 0.18f * (float)Math.Sin(phase * 4.0) * Mathf.Exp(-t / (0.35f * tau))
                                 + 0.06f * (float)Math.Sin(phase * 2.0);

                    // 開頭 3 毫秒疊一點點悶悶的雜音，像琴槌碰到木頭
                    float knock = 0f;
                    if (t < 0.003f)
                    {
                        lowpassed += 0.3f * ((float)(random.NextDouble() * 2.0 - 1.0) - lowpassed);
                        knock = lowpassed * 0.05f * (1f - t / 0.003f);
                    }

                    buffer[at] += 0.3f * (tone * envelope + knock);
                }
            }
            return buffer;
        }

        /// <summary>整首調到 TargetLufs（原地改），回傳調完的響度。峰值會超過上限的話少放大一點並警告。</summary>
        private static float Normalize(float[] samples)
        {
            float before = BabyAppSoundLevel.Loudness(samples, Rate);
            if (float.IsInfinity(before)) return before;

            float peak = 0f;
            foreach (float s in samples) peak = Mathf.Max(peak, Mathf.Abs(s));
            float gain = Mathf.Pow(10f, (TargetLufs - before) / 20f);
            if (peak * gain > Ceiling) gain = Ceiling / peak;
            for (int i = 0; i < samples.Length; i++) samples[i] *= gain;

            float after = BabyAppSoundLevel.Loudness(samples, Rate);
            if (after < TargetLufs - 1f)
                Debug.LogWarning("[BabyApp] 兒歌旋律的響度只到 " + after.ToString("F1") + " LUFS（目標 " + TargetLufs.ToString("0.#") + "），再大聲峰值就會破。");
            return after;
        }

        private static void WriteWav(string path, float[] mono)
        {
            var clip = AudioClip.Create("melody", mono.Length, 1, Rate, false);
            try
            {
                clip.SetData(mono, 0);
                WavFile.Save(path, clip);
            }
            finally
            {
                Object.DestroyImmediate(clip);
            }
        }
    }
}
