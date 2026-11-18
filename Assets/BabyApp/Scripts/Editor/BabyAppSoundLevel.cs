using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using BabyApp.Core;
using UnityEditor;
using UnityEngine;
using Object = UnityEngine.Object;

namespace BabyApp.EditorTools
{
    /// <summary>
    /// 把卡片叫聲（Audio/Cards 底下的 *_sound）調成聽起來一樣大聲。
    ///
    /// 「一樣大聲」量的是響度（ITU-R BS.1770 的 K 加權＋閘門），不是 RMS：
    /// 同樣的 RMS，低沉的引擎聲聽起來比尖的鳥叫小聲很多，狗叫那種中間有空檔的也會被空檔拉低。
    /// 只量、只留 App 真的會播的那一段（開頭 <see cref="KeepSeconds"/> 秒），後面的本來就聽不到。
    ///
    /// 調過的檔一律存成單聲道 16-bit WAV：原本就是 .wav 的原地蓋掉（GUID 不變），
    /// .ogg／.mp3 的寫成同名 .wav 再把舊檔刪掉（不然同名兩個檔，素材檢查會報）。
    /// 原始檔在 git 歷史裡。已經在目標附近的檔不會動，所以可以重複跑。
    /// </summary>
    public static class BabyAppSoundLevel
    {
        public const string ReportPath = "Temp/BabyAppSound/report.txt";

        /// <summary>
        /// 目標響度（LUFS）。訂在名稱語音的中位數（2026-11-18 量到 -19.3）旁邊，叫聲才不會蓋過或輸給後面念的名稱。
        /// 改了這個值要重跑一次選單，全部的叫聲都會重調。
        /// </summary>
        public const float TargetLufs = -19f;
        /// <summary>離目標在這個範圍內就不動它。</summary>
        public const float LevelTolerance = 0.5f;
        /// <summary>素材檢查用：離目標超過這麼多才算問題（留一點空間給匯入時的壓縮誤差）。</summary>
        public const float CheckTolerance = 1.5f;
        /// <summary>
        /// 留開頭幾秒。VoiceService 最多播 maxClipSeconds（2.5）秒，後面接下一段前還有 0.12 秒的空檔，
        /// 所以 2.6 秒的檔剛好整個播完，結尾的淡出聽得到。
        /// </summary>
        public const float KeepSeconds = 2.6f;

        private const float FadeOutSeconds = 0.1f;
        /// <summary>調完的最大振幅（約 -1 dBFS）。超過的用軟限幅壓回來，不硬切。</summary>
        private const float Ceiling = 0.891f;
        private const float Knee = 0.6f;
        /// <summary>要放大超過這麼多的不調：那多半是開頭根本沒聲音，放大只會放大雜音，該先重剪。</summary>
        private const float MaxBoostDb = 20f;
        /// <summary>限幅吃掉的響度最多用這麼多額外增益補回來，再多聲音會破。</summary>
        private const float MaxMakeupDb = 6f;

        public class Item
        {
            public string Path;
            public float Seconds;
            public int Channels;
            public float Before = float.NaN;
            public float After = float.NaN;
            public float GainDb;
            /// <summary>放大後超過上限幾 dB（靠軟限幅壓掉的量），0 表示沒碰到。</summary>
            public float OverDb;
            public string Action = "";
            public bool Changed;
            public bool Failed;
        }

        // ---------- 找檔 ----------

        public static bool IsCardSound(string assetPath)
        {
            if (!assetPath.StartsWith(BabyAppPaths.CardAudio + "/", StringComparison.OrdinalIgnoreCase)) return false;
            return System.IO.Path.GetFileNameWithoutExtension(assetPath).EndsWith("_sound", StringComparison.OrdinalIgnoreCase);
        }

        private static List<string> SoundPaths()
        {
            return AssetDatabase.FindAssets("t:AudioClip", new[] { BabyAppPaths.CardAudio })
                .Select(AssetDatabase.GUIDToAssetPath)
                .Where(IsCardSound)
                .Distinct()
                .OrderBy(p => p, StringComparer.OrdinalIgnoreCase)
                .ToList();
        }

        // ---------- 量 ----------

        /// <summary>把開頭 seconds 秒讀成單聲道（seconds ≤ 0 讀整段）。讀不到取樣回傳 null。</summary>
        public static float[] ReadMono(AudioClip clip, float seconds)
        {
            if (clip == null || clip.samples <= 0 || clip.channels <= 0 || clip.frequency <= 0) return null;
            if (clip.loadState != AudioDataLoadState.Loaded && !clip.LoadAudioData()) return null;

            int frames = clip.samples;
            if (seconds > 0f) frames = Mathf.Min(frames, Mathf.RoundToInt(seconds * clip.frequency));
            int ch = clip.channels;
            var data = new float[frames * ch];
            if (!clip.GetData(data, 0)) return null;
            if (ch == 1) return data;

            var mono = new float[frames];
            for (int i = 0; i < frames; i++)
            {
                float sum = 0f;
                for (int c = 0; c < ch; c++) sum += data[i * ch + c];
                mono[i] = sum / ch;
            }
            return mono;
        }

        /// <summary>叫聲開頭那一段的響度（LUFS）。讀不到回傳 false。</summary>
        public static bool Measure(AudioClip clip, out float lufs)
        {
            lufs = float.NegativeInfinity;
            var mono = ReadMono(clip, KeepSeconds);
            if (mono == null) return false;
            lufs = Loudness(mono, clip.frequency);
            return true;
        }

        /// <summary>
        /// BS.1770 的響度：K 加權（高頻架高 4 dB＋38 Hz 高通）後，以 0.4 秒一格、每 0.1 秒移一格算能量，
        /// 丟掉 -70 LUFS 以下與「比平均小 10 dB 以上」的格子（空檔不算），剩下的平均。整段沒聲音回傳負無限大。
        /// </summary>
        public static float Loudness(float[] mono, int frequency)
        {
            int n = mono.Length;
            if (n == 0 || frequency <= 0) return float.NegativeInfinity;

            // 第一段：高頻架（係數照取樣率算，公式同 pyloudnorm）
            double k1 = Math.Tan(Math.PI * 1681.974450955533 / frequency), q1 = 0.7071752369554196;
            double vh = Math.Pow(10.0, 3.999843853973347 / 20.0), vb = Math.Pow(vh, 0.4996667741545416);
            double a0 = 1.0 + k1 / q1 + k1 * k1;
            double b0 = (vh + vb * k1 / q1 + k1 * k1) / a0;
            double b1 = 2.0 * (k1 * k1 - vh) / a0;
            double b2 = (vh - vb * k1 / q1 + k1 * k1) / a0;
            double a1 = 2.0 * (k1 * k1 - 1.0) / a0;
            double a2 = (1.0 - k1 / q1 + k1 * k1) / a0;
            // 第二段：高通
            double k2 = Math.Tan(Math.PI * 38.13547087602444 / frequency), q2 = 0.5003270373238773;
            double c0 = 1.0 + k2 / q2 + k2 * k2;
            double d1 = 2.0 * (k2 * k2 - 1.0) / c0;
            double d2 = (1.0 - k2 / q2 + k2 * k2) / c0;

            // 前綴和：prefix[i] = 前 i 個加權後取樣的平方和
            var prefix = new double[n + 1];
            double x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, v1 = 0, v2 = 0;
            for (int i = 0; i < n; i++)
            {
                double x = mono[i];
                double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
                x2 = x1; x1 = x; y2 = y1; y1 = y;
                double v = y - 2.0 * u1 + u2 - d1 * v1 - d2 * v2;
                u2 = u1; u1 = y; v2 = v1; v1 = v;
                prefix[i + 1] = prefix[i] + v * v;
            }

            int block = Math.Max(1, (int)(0.4 * frequency)), hop = Math.Max(1, (int)(0.1 * frequency));
            var blocks = new List<double>();
            if (n <= block) blocks.Add(prefix[n] / n);
            else
                for (int start = 0; start + block <= n; start += hop)
                    blocks.Add((prefix[start + block] - prefix[start]) / block);

            double absolute = Math.Pow(10.0, (-70.0 + 0.691) / 10.0);
            var loud = blocks.Where(b => b > absolute).ToList();
            if (loud.Count == 0) return float.NegativeInfinity;
            double relative = loud.Average() * 0.1;
            var kept = loud.Where(b => b > relative).ToList();
            if (kept.Count == 0) return float.NegativeInfinity;
            return (float)(-0.691 + 10.0 * Math.Log10(kept.Average()));
        }

        private static float Peak(float[] samples)
        {
            float peak = 0f;
            foreach (float s in samples) peak = Mathf.Max(peak, Mathf.Abs(s));
            return peak;
        }

        // ---------- 調 ----------

        /// <summary>乘上增益；超過 Knee 的部分用 tanh 彎進 Ceiling，接點的斜率是 1，所以沒超過的地方完全不變。</summary>
        private static float[] Shape(float[] source, float gainDb)
        {
            float gain = Mathf.Pow(10f, gainDb / 20f);
            float room = Ceiling - Knee;
            var result = new float[source.Length];
            for (int i = 0; i < source.Length; i++)
            {
                float x = source[i] * gain;
                float mag = Mathf.Abs(x);
                if (mag > Knee) x = Mathf.Sign(x) * (Knee + room * (float)Math.Tanh((mag - Knee) / room));
                result[i] = x;
            }
            return result;
        }

        /// <summary>找出讓響度落在目標上的增益。限幅會吃掉一點響度，所以量了再補，補到上限為止。</summary>
        private static float[] LevelTo(float[] mono, int frequency, float before, out float gainDb, out float overDb)
        {
            float baseGain = TargetLufs - before;
            gainDb = baseGain;
            float[] shaped = Shape(mono, gainDb);
            for (int i = 0; i < 6; i++)
            {
                float miss = TargetLufs - Loudness(shaped, frequency);
                if (Mathf.Abs(miss) < 0.05f) break;
                float next = Mathf.Min(gainDb + miss, baseGain + MaxMakeupDb);
                if (Mathf.Approximately(next, gainDb)) break;
                gainDb = next;
                shaped = Shape(mono, gainDb);
            }
            float peak = Peak(mono) * Mathf.Pow(10f, gainDb / 20f);
            overDb = peak > Ceiling ? 20f * Mathf.Log10(peak / Ceiling) : 0f;
            return shaped;
        }

        private static void WriteWav(string path, float[] mono, int frequency)
        {
            // 先寫到旁邊的暫存檔再換上去：寫到一半失敗（磁碟滿、檔案被佔用）的話，原本的檔還是完整的
            string temp = path + ".leveling";
            var clip = AudioClip.Create("leveled", mono.Length, 1, frequency, false);
            try
            {
                clip.SetData(mono, 0);
                WavFile.Save(temp, clip);
                File.Copy(temp, path, true);
            }
            finally
            {
                Object.DestroyImmediate(clip);
                if (File.Exists(temp)) File.Delete(temp);
            }
        }

        // ---------- 入口 ----------

        /// <summary>只量不改：每個叫聲現在多大聲、名稱語音大概多大聲。</summary>
        public static string Report()
        {
            AssetDatabase.Refresh();
            var items = new List<Item>();
            foreach (string path in SoundPaths())
            {
                var item = new Item { Path = path };
                var clip = AssetDatabase.LoadAssetAtPath<AudioClip>(path);
                if (clip == null || !Measure(clip, out item.Before)) { item.Failed = true; item.Action = "讀不到取樣"; }
                else { item.Seconds = clip.length; item.Channels = clip.channels; }
                items.Add(item);
            }
            return Format(items, "只量不改") + VoiceReference();
        }

        /// <summary>把每個叫聲調到目標響度。回傳報告文字，也存一份在 <see cref="ReportPath"/>。</summary>
        public static string Level()
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode)
            {
                const string busy = "[BabyApp 叫聲音量] 現在在 Play 模式，先停下來再跑。";
                Debug.LogWarning(busy);
                return busy;
            }

            AssetDatabase.Refresh();
            var items = new List<Item>();
            var after = new Dictionary<Item, string>();

            foreach (string path in SoundPaths())
            {
                var item = new Item { Path = path };
                items.Add(item);

                var clip = AssetDatabase.LoadAssetAtPath<AudioClip>(path);
                var mono = ReadMono(clip, KeepSeconds);
                if (mono == null)
                {
                    item.Failed = true;
                    item.Action = "讀不到取樣，沒調（Load Type 要是 Decompress On Load）";
                    continue;
                }

                int frequency = clip.frequency;
                item.Seconds = clip.length;
                item.Channels = clip.channels;
                item.Before = Loudness(mono, frequency);
                bool tooLong = clip.length > KeepSeconds + 0.05f;
                bool offTarget = Mathf.Abs(item.Before - TargetLufs) > LevelTolerance;

                if (float.IsNegativeInfinity(item.Before))
                {
                    item.Failed = true;
                    item.Action = "開頭 " + KeepSeconds.ToString("0.#") + " 秒完全沒聲音，沒調；要先把有聲音的那段剪到開頭";
                    continue;
                }
                if (TargetLufs - item.Before > MaxBoostDb)
                {
                    item.Failed = true;
                    item.Action = "要放大 " + (TargetLufs - item.Before).ToString("F0") + " dB 才夠，沒調（超過 " + MaxBoostDb.ToString("0")
                        + " dB 多半是開頭沒聲音，放大只會放大雜音）；先把最大聲的那段剪到開頭";
                    continue;
                }
                if (!tooLong && !offTarget)
                {
                    item.After = item.Before;
                    item.Action = "已經對了，沒動";
                    continue;
                }

                if (tooLong)
                {
                    // 後面被切掉了，結尾淡出才不會「啪」一聲
                    int fade = Mathf.Min(mono.Length, Mathf.RoundToInt(FadeOutSeconds * frequency));
                    for (int i = 0; i < fade; i++) mono[mono.Length - 1 - i] *= i / (float)fade;
                }

                float[] shaped = LevelTo(mono, frequency, item.Before, out item.GainDb, out item.OverDb);

                string wavPath = System.IO.Path.ChangeExtension(path, ".wav");
                bool converted = !string.Equals(wavPath, path, StringComparison.OrdinalIgnoreCase);
                if (converted && File.Exists(wavPath))
                {
                    item.Failed = true;
                    item.Action = "旁邊已經有同名的 .wav，沒調；先決定留哪一個";
                    continue;
                }

                try
                {
                    WriteWav(wavPath, shaped, frequency);
                }
                catch (Exception e)
                {
                    // 一個檔寫不進去不要讓整批停下來；舊檔沒動，修好原因再跑一次就會補上
                    item.Failed = true;
                    item.Action = "寫檔失敗，沒調（" + e.Message + "）";
                    continue;
                }
                if (converted) AssetDatabase.DeleteAsset(path);

                var notes = new List<string>();
                notes.Add((item.GainDb >= 0 ? "放大 " : "降低 ") + Mathf.Abs(item.GainDb).ToString("F1") + " dB");
                if (item.OverDb > 0.05f) notes.Add("最大聲的地方壓了 " + item.OverDb.ToString("F1") + " dB");
                if (tooLong) notes.Add("只留開頭 " + KeepSeconds.ToString("0.#") + " 秒");
                if (converted) notes.Add(System.IO.Path.GetExtension(path) + " 改存成 .wav");
                item.Action = string.Join("、", notes);
                item.Changed = true;
                after[item] = wavPath;
            }

            // 重新匯入之後再量一次，報告裡的「調完」是 Unity 實際匯進去的結果，不是我們算的
            AssetDatabase.Refresh();
            foreach (var pair in after)
            {
                pair.Key.Path = pair.Value;
                var clip = AssetDatabase.LoadAssetAtPath<AudioClip>(pair.Value);
                if (clip == null || !Measure(clip, out pair.Key.After))
                {
                    pair.Key.Failed = true;
                    pair.Key.Action += "；但調完的檔 Unity 讀不回來";
                }
            }

            int changed = items.Count(i => i.Changed);
            string text = Format(items, "調了 " + changed + " 個");
            Directory.CreateDirectory(System.IO.Path.GetDirectoryName(ReportPath));
            File.WriteAllText(ReportPath, text, new UTF8Encoding(false));

            string headline = "[BabyApp 叫聲音量] " + items.Count + " 個叫聲，調了 " + changed + " 個，目標 " + TargetLufs.ToString("0.#") + " LUFS";
            int failed = items.Count(i => i.Failed);
            if (failed > 0) Debug.LogError(headline + "；有 " + failed + " 個沒調成，看 " + ReportPath);
            else Debug.Log(headline + "。報告在 " + ReportPath);

            // 改了副檔名的檔 GUID 會換，Deck 要重接；順便跑素材檢查
            if (changed > 0) BabyAppMenu.ImportCards();
            return text;
        }

        private static string Format(List<Item> items, string what)
        {
            var sb = new StringBuilder();
            sb.AppendLine("叫聲音量（" + what + "）　目標 " + TargetLufs.ToString("0.#") + " LUFS，量開頭 " + KeepSeconds.ToString("0.#") + " 秒");
            var measured = items.Where(i => !float.IsNaN(i.Before) && !float.IsInfinity(i.Before)).ToList();
            if (measured.Count > 0)
                sb.AppendLine("原本：最小聲 " + measured.Min(i => i.Before).ToString("F1") + "、最大聲 " + measured.Max(i => i.Before).ToString("F1")
                    + "，差 " + (measured.Max(i => i.Before) - measured.Min(i => i.Before)).ToString("F1") + " dB");
            var done = items.Where(i => !float.IsNaN(i.After) && !float.IsInfinity(i.After)).ToList();
            if (done.Count > 0)
                sb.AppendLine("現在：最小聲 " + done.Min(i => i.After).ToString("F1") + "、最大聲 " + done.Max(i => i.After).ToString("F1")
                    + "，差 " + (done.Max(i => i.After) - done.Min(i => i.After)).ToString("F1") + " dB");
            sb.AppendLine();
            sb.AppendLine("檔名".PadRight(36) + "原本 → 現在（LUFS）  調之前的長度");
            foreach (var item in items)
            {
                sb.Append(System.IO.Path.GetFileName(item.Path).PadRight(38));
                sb.Append(float.IsNaN(item.Before) ? "   ?  " : item.Before.ToString("F1").PadLeft(6));
                sb.Append(" → ");
                sb.Append(float.IsNaN(item.After) ? "   ?  " : item.After.ToString("F1").PadLeft(6));
                sb.Append("  " + item.Seconds.ToString("F1").PadLeft(5) + " 秒 " + item.Channels + " 聲道  ");
                sb.AppendLine(item.Action);
            }
            return sb.ToString();
        }

        /// <summary>名稱語音整段的響度分布，拿來對照目標訂得合不合理。</summary>
        private static string VoiceReference()
        {
            var values = new List<float>();
            foreach (string guid in AssetDatabase.FindAssets("t:AudioClip", new[] { BabyAppPaths.CardAudio }))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                if (IsCardSound(path)) continue;
                var clip = AssetDatabase.LoadAssetAtPath<AudioClip>(path);
                var mono = ReadMono(clip, 0f);
                if (mono == null) continue;
                float lufs = Loudness(mono, clip.frequency);
                if (!float.IsInfinity(lufs)) values.Add(lufs);
            }
            if (values.Count == 0) return "";
            values.Sort();
            return "\n名稱語音 " + values.Count + " 段：最小聲 " + values[0].ToString("F1") + "、中位數 " + values[values.Count / 2].ToString("F1")
                + "、最大聲 " + values[values.Count - 1].ToString("F1") + " LUFS\n";
        }
    }
}
