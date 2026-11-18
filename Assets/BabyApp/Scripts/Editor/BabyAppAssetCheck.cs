using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using BabyApp.Core;
using BabyApp.Data;
using UnityEditor;
using UnityEngine;
using UnityEngine.SceneManagement;
using Object = UnityEngine.Object;

namespace BabyApp.EditorTools
{
    /// <summary>
    /// 素材檢查：專門抓「不會報錯、但東西其實沒接上」的狀況。
    /// 選單「BabyApp → 檢查還缺哪些素材」，選單 2 匯入完也會自動跑一次。
    ///
    /// 會抓的事（每一種都真的發生過，或差一點發生）：
    /// 1. 檔案在資料夾裡，但 Unity 沒把它匯成聲音／圖（帶 Skeleton 軌的 .ogg：警車一個月沒聲音）
    /// 2. 清單上的卡缺圖、缺名稱語音；一組裡只有幾張缺圖時，那幾張會直接從 App 裡消失
    /// 3. 素材在，但 Deck 資產沒接上（丟完素材忘了跑選單 2：身體與生活用品空轉過一陣子）
    /// 4. 檔名對不上清單上任何一張卡（打錯字），不會有人用到它
    /// 5. 同一個名字有兩個檔（重剪成 .wav 之後舊的 .ogg 沒刪），用到哪個看運氣
    /// 6. 叫聲開頭幾乎沒聲音（App 只播前 2.5 秒）；名稱語音或台詞是空的
    /// 7. 小熊台詞缺檔、檔案在但場景沒接上
    /// 8. 素材的 .meta 沒進版控（借 tools/check-meta.py）
    ///
    /// 「問題」是該修的，一個都沒有才算 PASS；「提醒」是多半故意如此、列出來給人看一眼的。
    /// 它查不到的：圖好不好看、聲音對不對（狗的檔案裡放的是不是狗叫）。
    /// </summary>
    public static class BabyAppAssetCheck
    {
        public const string ReportPath = "Temp/BabyAppAssets/report.txt";

        /// <summary>叫聲前幾秒的 RMS 低於這個就算「開頭幾乎沒聲音」。重剪過的叫聲約 0.12。</summary>
        private const float QuietHeadRms = 0.045f;
        /// <summary>名稱語音／台詞整段 RMS 低於這個，或短於 MinVoiceSeconds，就當成是空的。</summary>
        private const float SilentVoiceRms = 0.01f;
        private const float MinVoiceSeconds = 0.2f;
        /// <summary>場景裡找不到 VoiceService 時用的值，要跟 VoiceService.maxClipSeconds 的預設一樣。</summary>
        private const float DefaultHeadSeconds = 2.5f;
        private const string PromptsCsv = "tools/prompts.csv";
        private const string MetaScript = "tools/check-meta.py";

        private static readonly string[] AudioExts = { ".wav", ".ogg", ".mp3", ".aif", ".aiff" };
        private static readonly string[] ImageExts = { ".png", ".jpg", ".jpeg" };

        public class Result
        {
            public readonly List<string> Problems = new List<string>();
            public readonly List<string> Notes = new List<string>();
            /// <summary>這次沒辦法查的項目（找不到 python、開著的不是主場景…）。不算問題，但標題會講，免得 PASS 被當成全部查過。</summary>
            public readonly List<string> Skipped = new List<string>();
            public readonly List<string> Summary = new List<string>();
            public bool Passed => Problems.Count == 0;
            public string Headline;
            public string Text;
        }

        private class Found
        {
            public string Path;     // Assets/...，正斜線
            public string Name;     // 不含副檔名
            public bool Imported;   // Unity 有把它匯成對的型別
        }

        /// <summary>跑整套檢查，寫報告檔，Console 印一則（有問題是紅字）。</summary>
        public static Result Run()
        {
            var result = new Result();
            try
            {
                Check(result);
            }
            catch (Exception e)
            {
                // 檢查自己壞掉不能安靜地當成 PASS
                result.Problems.Add("檢查跑到一半自己出錯了，下面的結果不完整：" + e.GetType().Name + "：" + e.Message
                    + "\n      " + (e.StackTrace ?? string.Empty).Split('\n').FirstOrDefault());
            }

            var extras = new List<string>();
            if (result.Skipped.Count > 0) extras.Add("有 " + result.Skipped.Count + " 項這次沒查到");
            if (result.Notes.Count > 0) extras.Add(result.Notes.Count + " 則提醒");
            string tail = extras.Count > 0 ? "（" + string.Join("，", extras) + "）" : string.Empty;
            result.Headline = result.Passed
                ? "[BabyApp 素材檢查] PASS 沒有發現問題" + tail
                : "[BabyApp 素材檢查] 有 " + result.Problems.Count + " 個問題要處理" + tail;

            var text = new StringBuilder();
            text.AppendLine(result.Headline);
            foreach (var line in result.Summary) text.AppendLine("  " + line);
            if (result.Problems.Count > 0)
            {
                text.AppendLine();
                text.AppendLine("問題（" + result.Problems.Count + "）：");
                foreach (var p in result.Problems) text.AppendLine("  ✗ " + p);
            }
            if (result.Skipped.Count > 0)
            {
                text.AppendLine();
                text.AppendLine("這次沒查到（" + result.Skipped.Count + "，不代表那邊沒問題）：");
                foreach (var k in result.Skipped) text.AppendLine("  ? " + k);
            }
            if (result.Notes.Count > 0)
            {
                text.AppendLine();
                text.AppendLine("提醒（" + result.Notes.Count + "，多半是故意的，看一眼就好）：");
                foreach (var n in result.Notes) text.AppendLine("  · " + n);
            }
            text.AppendLine();
            text.AppendLine("這個檢查查不到：圖好不好看、聲音的內容對不對。完整報告在 " + ReportPath);
            result.Text = text.ToString();

            Directory.CreateDirectory(Path.GetDirectoryName(ReportPath));
            File.WriteAllText(ReportPath, result.Text, new UTF8Encoding(false));

            if (result.Passed) Debug.Log(result.Text);
            else Debug.LogError(result.Text);
            return result;
        }

        private static void Check(Result result)
        {
            // 剛丟進資料夾、Unity 還沒看到的檔案先讓它匯入，不然會被誤判成「沒匯成聲音」
            AssetDatabase.Refresh();

            if (!File.Exists(BabyAppPaths.Manifest))
            {
                result.Problems.Add("找不到卡片清單 " + BabyAppPaths.Manifest + "。");
                return;
            }

            var rows = BabyAppDeckImporter.ReadManifest(BabyAppPaths.Manifest);
            var notes = new List<string>();

            var audio = Scan(BabyAppPaths.Root + "/Audio", AudioExts, typeof(AudioClip), notes);
            var art = Scan(BabyAppPaths.Root + "/Art", ImageExts, typeof(Sprite), notes);

            CheckManifestLines(rows, result);
            CheckImportedTypes(audio, art, result);
            CheckDuplicates(audio, "聲音", result);
            CheckDuplicates(art, "圖", result);

            var audioByName = Lookup(audio);
            var artByName = Lookup(art);

            CheckCards(rows, artByName, audioByName, result);
            CheckDeckAssets(rows, artByName, audioByName, result);
            CheckUnclaimed(rows, audio, art, result);

            var prompts = ReadPromptIds(result);
            var sceneClips = CheckScene(result, out float headSeconds);
            CheckPrompts(prompts, audio, audioByName, sceneClips, result, notes);
            CheckSongs(prompts, audio, result);
            CheckLoudness(audio, headSeconds, result);
            CheckMetaTracking(result);

            result.Notes.AddRange(notes);
        }

        // ---------- 掃資料夾 ----------

        private static List<Found> Scan(string folder, string[] exts, Type type, List<string> notes)
        {
            var list = new List<Found>();
            if (!Directory.Exists(folder)) return list;

            var strangers = new List<string>();
            foreach (var raw in Directory.GetFiles(folder, "*", SearchOption.AllDirectories))
            {
                string path = raw.Replace('\\', '/');
                string file = Path.GetFileName(path);
                // Unity 自己會跳過的：.meta、點開頭（.gitkeep）、波浪結尾的備份
                if (file.EndsWith(".meta") || file.StartsWith(".") || file.EndsWith("~")) continue;

                string ext = Path.GetExtension(file).ToLowerInvariant();
                if (Array.IndexOf(exts, ext) < 0)
                {
                    strangers.Add(path);
                    continue;
                }

                list.Add(new Found
                {
                    Path = path,
                    Name = Path.GetFileNameWithoutExtension(file),
                    Imported = AssetDatabase.LoadAssetAtPath(path, type) != null
                });
            }

            if (strangers.Count > 0)
                notes.Add(folder + " 裡有 " + strangers.Count + " 個不是" + (type == typeof(AudioClip) ? "聲音" : "圖")
                    + "的檔，App 不會用到：" + Short(strangers.Select(Rel)));
            return list;
        }

        private static Dictionary<string, List<Found>> Lookup(List<Found> files)
        {
            var map = new Dictionary<string, List<Found>>(StringComparer.OrdinalIgnoreCase);
            foreach (var f in files)
            {
                if (!map.TryGetValue(f.Name, out var same)) map[f.Name] = same = new List<Found>();
                same.Add(f);
            }
            return map;
        }

        /// <summary>這個名字有沒有「Unity 認得」的檔（選單 2 接不接得上）。</summary>
        private static bool Has(Dictionary<string, List<Found>> map, string name)
            => map.TryGetValue(name, out var same) && same.Any(f => f.Imported);

        // ---------- 1. 清單本身 ----------

        private static void CheckManifestLines(List<BabyAppDeckImporter.Row> rows, Result result)
        {
            int dataLines = 0;
            var lines = File.ReadAllLines(BabyAppPaths.Manifest, Encoding.UTF8);
            for (int i = 0; i < lines.Length; i++)
            {
                string line = lines[i].TrimStart('﻿').Trim();
                if (line.Length == 0 || line.StartsWith("#")) continue;
                if (i == 0 && line.StartsWith("deckId")) continue;
                dataLines++;

                // 下面三種匯入時頂多一行黃字、甚至沒有，卡片照樣做出來，只是內容是錯的
                var parts = line.Split(',');
                if (parts.Length > 8)
                    result.Problems.Add("CardManifest.csv 第 " + (i + 1) + " 行有 " + parts.Length + " 欄（要剛好 8 欄），多半是名稱裡有逗號，"
                        + "後面的欄位全部錯位了：" + line);
                if (parts.Length >= 8)
                {
                    if (parts[0].Trim().Length == 0 || parts[5].Trim().Length == 0)
                        result.Problems.Add("CardManifest.csv 第 " + (i + 1) + " 行的主題代號或卡片代號是空的，這張卡接不到任何素材：" + line);
                    if (!ColorUtility.TryParseHtmlString(parts[4].Trim(), out _))
                        result.Problems.Add("CardManifest.csv 第 " + (i + 1) + " 行的主題顏色「" + parts[4].Trim() + "」看不懂（要像 #FFB84D），這組會被塗成預設的黃色。");
                }
            }
            if (dataLines != rows.Count)
                result.Problems.Add("CardManifest.csv 有 " + (dataLines - rows.Count) + " 行欄位不足（要 8 欄），那幾張卡被跳過了。"
                    + "是哪幾行看 Console 的黃色警告。");

            foreach (var dup in rows.GroupBy(r => r.CardId, StringComparer.OrdinalIgnoreCase).Where(g => g.Count() > 1))
                result.Problems.Add("CardManifest.csv 裡卡片代號「" + dup.Key + "」出現 " + dup.Count() + " 次，它們會共用同一張圖和語音。");

            result.Summary.Add("清單：" + rows.Select(r => r.DeckId).Distinct().Count() + " 組、" + rows.Count + " 張卡");
        }

        // ---------- 2. 檔案在，但 Unity 沒匯成對的東西 ----------

        private static void CheckImportedTypes(List<Found> audio, List<Found> art, Result result)
        {
            foreach (var f in audio.Where(f => !f.Imported))
            {
                string hint = f.Path.EndsWith(".ogg", StringComparison.OrdinalIgnoreCase)
                    ? "。.ogg 多半是帶了一條 Skeleton 軌，拿掉就好：python tools/ogg-strip-skeleton.py 原檔.ogg 新檔.ogg，再用新檔蓋掉"
                    : "。檔案可能壞了或格式 Unity 不吃，重新產生或轉成 .wav";
                result.Problems.Add(Rel(f.Path) + " 在資料夾裡，但 Unity 沒把它當成聲音，所以不會被接上、也不會報錯" + hint);
            }
            foreach (var f in art.Where(f => !f.Imported))
                result.Problems.Add(Rel(f.Path) + " 在資料夾裡，但 Unity 沒把它匯成 Sprite，不會被接上。"
                    + "在 Project 視窗對它按右鍵 Reimport；還是不行就看檔案是不是壞的。");
        }

        // ---------- 3. 同名的檔 ----------

        private static void CheckDuplicates(List<Found> files, string kind, Result result)
        {
            foreach (var same in files.GroupBy(f => f.Name, StringComparer.OrdinalIgnoreCase).Where(g => g.Count() > 1))
                result.Problems.Add("有 " + same.Count() + " 個" + kind + "檔都叫「" + same.Key + "」，會用到哪一個看 Unity 先找到誰："
                    + string.Join("、", same.Select(f => Rel(f.Path))) + "。留一個，其他刪掉（連 .meta）。");
        }

        // ---------- 4. 清單上的卡：圖與名稱語音 ----------

        private static void CheckCards(List<BabyAppDeckImporter.Row> rows,
            Dictionary<string, List<Found>> art, Dictionary<string, List<Found>> audio, Result result)
        {
            int withImage = 0, withZh = 0, withEn = 0, withSound = 0;
            var noZh = new List<string>();
            var noEn = new List<string>();
            var noCover = new List<string>();

            foreach (var deck in rows.GroupBy(r => r.DeckId))
            {
                var noImage = deck.Where(r => !Has(art, r.CardId)).Select(r => r.CardId).ToList();
                int count = deck.Count();
                withImage += count - noImage.Count;

                if (noImage.Count == count)
                    result.Problems.Add("「" + deck.First().DeckName + "」整組 " + count + " 張都沒有圖，App 裡會是純文字卡。"
                        + "檔名用卡片代號（.png），放進 " + Rel(BabyAppPaths.CardArt) + " 的對應資料夾：" + Short(noImage));
                else if (noImage.Count > 0)
                    result.Problems.Add("「" + deck.First().DeckName + "」有 " + noImage.Count + " 張沒有圖。同組其他卡有圖，"
                        + "所以這幾張在 App 裡會直接不見（不是變文字卡）：" + Short(noImage));

                foreach (var row in deck)
                {
                    if (Has(audio, row.CardId)) withZh++; else noZh.Add(row.CardId);
                    if (Has(audio, row.CardId + "_en")) withEn++; else noEn.Add(row.CardId);
                    if (Has(audio, row.CardId + "_sound") || Has(audio, row.DeckId + "_sound")) withSound++;
                }

                if (!Has(art, "cover_" + deck.Key)) noCover.Add(deck.Key);

                // 叫聲本來就不是每張都有；只有「同組別人都有、就它沒有」才值得看一眼（也可能是檔名打錯）
                bool deckSound = Has(audio, deck.Key + "_sound");
                var silent = deck.Where(r => !Has(audio, r.CardId + "_sound")).Select(r => r.CardId).ToList();
                if (!deckSound && silent.Count > 0 && silent.Count < count)
                    result.Notes.Add("「" + deck.First().DeckName + "」裡沒有叫聲的卡：" + Short(silent)
                        + "（同組其他卡都有；找不到錄音就算了）");
            }

            if (noZh.Count > 0)
                result.Problems.Add(noZh.Count + " 張卡沒有中文名稱語音，點了不會念名字：" + Short(noZh)
                    + "。補：python tools/make-voices-azure.py --cards --lang zh --only <代號前綴>");
            if (noEn.Count > 0)
                result.Problems.Add(noEn.Count + " 張卡沒有英文名稱語音：" + Short(noEn)
                    + "。補：python tools/make-voices-azure.py --cards --lang en --only <代號前綴>");
            if (noCover.Count > 0)
                result.Notes.Add("沒有封面圖的主題（選主題頁會改用那組的第一張卡當封面）：" + string.Join("、", noCover));

            result.Summary.Add("卡片素材：圖 " + withImage + "/" + rows.Count + "、中文語音 " + withZh + "/" + rows.Count
                + "、英文語音 " + withEn + "/" + rows.Count + "、有叫聲 " + withSound + "/" + rows.Count);
        }

        // ---------- 5. Deck 資產有沒有跟上素材（忘了跑選單 2） ----------

        private static void CheckDeckAssets(List<BabyAppDeckImporter.Row> rows,
            Dictionary<string, List<Found>> art, Dictionary<string, List<Found>> audio, Result result)
        {
            int stale = 0;
            var deckIds = new HashSet<string>(rows.Select(r => r.DeckId), StringComparer.OrdinalIgnoreCase);

            foreach (var group in rows.GroupBy(r => r.DeckId))
            {
                var first = group.First();
                string path = BabyAppPaths.DeckAssets + "/Deck_" + first.DeckId + ".asset";
                var deck = AssetDatabase.LoadAssetAtPath<CardDeck>(path);
                if (deck == null)
                {
                    stale++;
                    result.Problems.Add("清單上有「" + first.DeckName + "」（" + first.DeckId + "），但還沒有 Deck 資產，App 裡看不到這組。跑「BabyApp → 2. 匯入卡片素材」。");
                    continue;
                }

                var diffs = new List<string>();
                if (deck.displayName != first.DeckName || deck.displayNameEn != first.DeckNameEn) diffs.Add("主題名稱");
                if (deck.sortOrder != first.SortOrder) diffs.Add("排序");
                if (!SameColor(deck.themeColor, first.ThemeColor)) diffs.Add("主題顏色");
                Compare(diffs, "封面", deck.cover, "cover_" + first.DeckId, art);
                Compare(diffs, "整組共用叫聲", deck.fallbackSound, first.DeckId + "_sound", audio);

                var wanted = group.ToList();
                if (deck.cards == null)
                {
                    diffs.Add("卡片清單是空的");
                }
                else if (deck.cards.Count != wanted.Count || !wanted.Select(r => r.CardId).SequenceEqual(deck.cards.Select(c => c == null ? null : c.id)))
                {
                    diffs.Add("卡片的張數或順序（清單 " + wanted.Count + " 張、資產 " + deck.cards.Count + " 張）");
                }
                else
                {
                    for (int i = 0; i < wanted.Count; i++)
                    {
                        var row = wanted[i];
                        var card = deck.cards[i]; // 上面比過代號了，這裡不會是 null
                        if (card.displayName != row.CardName || card.displayNameEn != row.CardNameEn) diffs.Add(row.CardId + " 的名稱");
                        Compare(diffs, row.CardId + " 的圖", card.image, row.CardId, art);
                        Compare(diffs, row.CardId + " 的中文語音", card.voice, row.CardId, audio);
                        Compare(diffs, row.CardId + " 的英文語音", card.voiceEn, row.CardId + "_en", audio);
                        Compare(diffs, row.CardId + " 的叫聲", card.sound, row.CardId + "_sound", audio);
                    }
                }

                if (diffs.Count == 0) continue;
                stale++;
                result.Problems.Add("Deck_" + first.DeckId + ".asset 跟現在的素材／清單對不上（" + diffs.Count + " 處）：" + Short(diffs)
                    + "。素材或 CSV 改過之後沒有重新匯入，跑「BabyApp → 2. 匯入卡片素材」。");
            }

            // 清單裡拿掉的主題，資產不會自己消失，DeckLibrary 照樣會載到它
            var deckGuids = AssetDatabase.IsValidFolder(BabyAppPaths.DeckAssets)
                ? AssetDatabase.FindAssets("t:CardDeck", new[] { BabyAppPaths.DeckAssets })
                : new string[0];
            foreach (var guid in deckGuids)
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                var deck = AssetDatabase.LoadAssetAtPath<CardDeck>(path);
                if (deck == null || deckIds.Contains(deck.deckId)) continue;
                stale++;
                result.Problems.Add(Rel(path) + "（" + deck.deckId + "）已經不在 CardManifest.csv 裡，但資產還在，App 裡還是會出現這一組。"
                    + "不要了就把這個 .asset 連 .meta 刪掉。");
            }

            result.Summary.Add("Deck 資產：" + (stale == 0 ? "都跟素材對得上" : stale + " 個對不上"));
        }

        /// <summary>Deck 上接的東西，跟「現在照檔名應該接到的」一不一樣。</summary>
        private static void Compare(List<string> diffs, string what, Object actual, string key, Dictionary<string, List<Found>> files)
        {
            bool exists = Has(files, key);
            if (actual == null)
            {
                if (exists) diffs.Add(what + "沒接上（檔案在）");
                return;
            }

            string actualPath = AssetDatabase.GetAssetPath(actual);
            string actualName = Path.GetFileNameWithoutExtension(actualPath);
            if (!string.Equals(actualName, key, StringComparison.OrdinalIgnoreCase))
                diffs.Add(what + "接的是 " + Path.GetFileName(actualPath) + "，照檔名應該是 " + key);
        }

        private static bool SameColor(Color a, Color b)
            => Mathf.Abs(a.r - b.r) < 0.004f && Mathf.Abs(a.g - b.g) < 0.004f
               && Mathf.Abs(a.b - b.b) < 0.004f && Mathf.Abs(a.a - b.a) < 0.004f;

        // ---------- 6. 沒人認領的檔（檔名打錯） ----------

        private static void CheckUnclaimed(List<BabyAppDeckImporter.Row> rows, List<Found> audio, List<Found> art, Result result)
        {
            var cardIds = rows.Select(r => r.CardId).Distinct().ToList();
            var deckIds = rows.Select(r => r.DeckId).Distinct().ToList();

            var imageNames = new HashSet<string>(cardIds, StringComparer.OrdinalIgnoreCase);
            var coverNames = new HashSet<string>(deckIds.Select(d => "cover_" + d), StringComparer.OrdinalIgnoreCase);
            var audioNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var id in cardIds)
            {
                audioNames.Add(id);
                audioNames.Add(id + "_en");
                audioNames.Add(id + "_sound");
            }
            foreach (var id in deckIds) audioNames.Add(id + "_sound");

            Unclaimed(art, BabyAppPaths.CardArt + "/", imageNames, "卡片圖要叫 {卡片代號}.png", result);
            Unclaimed(art, BabyAppPaths.CoverArt + "/", coverNames, "封面要叫 cover_{主題代號}.png", result);
            Unclaimed(audio, BabyAppPaths.CardAudio + "/", audioNames,
                "卡片的聲音要叫 {卡片代號}.wav／{卡片代號}_en.wav／{卡片代號}_sound.*／{主題代號}_sound.*", result);
        }

        private static void Unclaimed(List<Found> files, string folder, HashSet<string> valid, string rule, Result result)
        {
            foreach (var f in files)
            {
                if (!f.Path.StartsWith(folder, StringComparison.OrdinalIgnoreCase) || valid.Contains(f.Name)) continue;
                string near = Nearest(f.Name, valid);
                result.Problems.Add(Rel(f.Path) + " 的檔名對不上清單上任何一張卡，App 不會用到它（" + rule + "）。"
                    + (near != null ? "是不是要叫「" + near + "」？" : "打錯字就改檔名，不要了就刪掉。"));
            }
        }

        private static string Nearest(string name, IEnumerable<string> candidates)
        {
            string best = null;
            int bestDistance = 4; // 差 3 個字以內才猜
            foreach (var c in candidates)
            {
                if (Math.Abs(c.Length - name.Length) >= bestDistance) continue;
                int d = EditDistance(name.ToLowerInvariant(), c.ToLowerInvariant());
                if (d < bestDistance) { bestDistance = d; best = c; }
            }
            return best;
        }

        private static int EditDistance(string a, string b)
        {
            var prev = new int[b.Length + 1];
            var cur = new int[b.Length + 1];
            for (int j = 0; j <= b.Length; j++) prev[j] = j;
            for (int i = 1; i <= a.Length; i++)
            {
                cur[0] = i;
                for (int j = 1; j <= b.Length; j++)
                {
                    int cost = a[i - 1] == b[j - 1] ? 0 : 1;
                    cur[j] = Math.Min(Math.Min(cur[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost);
                }
                var swap = prev; prev = cur; cur = swap;
            }
            return prev[b.Length];
        }

        // ---------- 7. 小熊台詞 ----------

        /// <summary>tools/prompts.csv 第一欄：應該要有的台詞檔名。沒有這個檔就回 null（那幾項不查）。</summary>
        private static List<string> ReadPromptIds(Result result)
        {
            if (!File.Exists(PromptsCsv))
            {
                result.Skipped.Add("找不到 " + PromptsCsv + "，小熊台詞「該有哪些檔」沒查。");
                return null;
            }

            var ids = new List<string>();
            var lines = File.ReadAllLines(PromptsCsv, Encoding.UTF8);
            for (int i = 0; i < lines.Length; i++)
            {
                string line = lines[i].TrimStart('﻿').Trim();
                if (line.Length == 0 || line.StartsWith("#")) continue;
                int comma = line.IndexOf(',');
                string id = (comma < 0 ? line : line.Substring(0, comma)).Trim();
                if (i == 0 && id == "file") continue;
                if (id.Length > 0) ids.Add(id);
            }
            return ids;
        }

        /// <summary>
        /// 看場景：BabyApp 的元件上聲音欄位有沒有空的，順便收集場景用到了哪些聲音檔。
        /// 開著的不是主場景就回 null（不替使用者換場景）。
        /// </summary>
        private static HashSet<string> CheckScene(Result result, out float headSeconds)
        {
            headSeconds = DefaultHeadSeconds;
            var scene = SceneManager.GetActiveScene();
            if (scene.path != BabyAppPaths.MainScene)
            {
                result.Skipped.Add("現在開著的不是 " + Rel(BabyAppPaths.MainScene) + "，「場景裡的台詞有沒有接上」沒查。開主場景再跑一次。");
                return null;
            }

            var used = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var empty = new List<string>();
            int refs = 0;

            foreach (var root in scene.GetRootGameObjects())
            {
                foreach (var behaviour in root.GetComponentsInChildren<MonoBehaviour>(true))
                {
                    if (behaviour == null) continue;
                    string ns = behaviour.GetType().Namespace;
                    if (ns == null || !ns.StartsWith("BabyApp")) continue;

                    var serialized = new SerializedObject(behaviour);
                    if (behaviour is VoiceService)
                    {
                        var cap = serialized.FindProperty("maxClipSeconds");
                        if (cap != null && cap.floatValue > 0f) headSeconds = cap.floatValue;
                    }

                    var it = serialized.GetIterator();
                    while (it.NextVisible(true))
                    {
                        if (it.propertyType != SerializedPropertyType.ObjectReference || it.type != "PPtr<$AudioClip>") continue;
                        refs++;
                        if (it.objectReferenceValue == null)
                            empty.Add(behaviour.GetType().Name + "." + it.propertyPath.Replace(".Array.data[", "["));
                        else
                            used.Add(AssetDatabase.GetAssetPath(it.objectReferenceValue));
                    }
                }
            }

            if (empty.Count > 0)
                result.Problems.Add("場景裡有 " + empty.Count + " 個聲音欄位是空的，那句話／那個音效不會響：" + Short(empty)
                    + "。先確定 " + Rel(BabyAppPaths.PromptAudio) + " 有對應的檔，再跑「BabyApp → 3. 重建場景」。");

            result.Summary.Add("場景：" + refs + " 個聲音欄位，" + (empty.Count == 0 ? "都有接上" : empty.Count + " 個是空的"));
            return used;
        }

        private static void CheckPrompts(List<string> prompts, List<Found> audio, Dictionary<string, List<Found>> audioByName,
            HashSet<string> sceneClips, Result result, List<string> notes)
        {
            string folder = BabyAppPaths.PromptAudio + "/";
            var files = audio.Where(f => f.Path.StartsWith(folder, StringComparison.OrdinalIgnoreCase)).ToList();

            if (prompts != null)
            {
                var have = new HashSet<string>(files.Where(f => f.Imported).Select(f => f.Name), StringComparer.OrdinalIgnoreCase);
                var missing = prompts.Where(p => !have.Contains(p)).ToList();
                if (missing.Count > 0)
                    result.Problems.Add(PromptsCsv + " 列了 " + missing.Count + " 句台詞但沒有聲音檔，小熊講到那句會直接跳過：" + Short(missing)
                        + "。補：python tools/make-voices-azure.py --prompts --only <檔名>，然後重建場景。");

                var listed = new HashSet<string>(prompts, StringComparer.OrdinalIgnoreCase);
                var extra = files.Where(f => !listed.Contains(f.Name)).Select(f => Rel(f.Path)).ToList();
                if (extra.Count > 0)
                    notes.Add(Rel(BabyAppPaths.PromptAudio) + " 裡有 " + extra.Count + " 個檔不在 " + PromptsCsv + " 上（下次重跑語音不會更新到它）：" + Short(extra));

                result.Summary.Add("小熊台詞：" + (prompts.Count - missing.Count) + "/" + prompts.Count + " 句有聲音檔");
            }

            if (sceneClips != null)
            {
                // 檔案生好了，但 Builder 沒接、或接了沒重建場景：一樣不會響，也不會有人發現
                var unused = files.Where(f => f.Imported && !sceneClips.Contains(f.Path)).Select(f => f.Name).ToList();
                if (unused.Count > 0)
                    result.Problems.Add(unused.Count + " 個台詞檔在資料夾裡，但場景裡沒有任何東西用到它：" + Short(unused)
                        + "。剛加的台詞要在 BabyAppSceneBuilder 接上（Prompt(\"檔名\")）並重建場景；不要了就刪檔。");
            }
        }

        // ---------- 7b. 兒歌：旋律檔有沒有跟著音符表 ----------

        /// <summary>
        /// 兒歌頁的拍子與音符是照 SongBook 的音符表走的，旋律檔也是照它合成的。
        /// 改了音符表沒重建場景，兩邊就對不上，而且完全不會報錯——所以這裡比簽名。
        /// </summary>
        private static void CheckSongs(List<string> prompts, List<Found> audio, Result result)
        {
            foreach (string error in SongBook.Validate())
                result.Problems.Add("兒歌的音符表（SongBook.cs）有錯：" + error + "。");

            var melodyNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            int current = 0;
            foreach (var song in SongBook.All)
            {
                string path = BabyAppSongSynth.MelodyPath(song.Id);
                melodyNames.Add(Path.GetFileNameWithoutExtension(path));

                var clip = AssetDatabase.LoadAssetAtPath<AudioClip>(path);
                if (clip == null)
                {
                    result.Problems.Add("兒歌《" + song.Id + "》的旋律檔 " + Rel(path) + " 不見了。跑「BabyApp → 3. 重建場景」會照音符表重新合成。");
                }
                else if (!BabyAppSongSynth.IsCurrent(song))
                {
                    result.Problems.Add(Rel(path) + " 跟 SongBook 的音符表對不上（改了音符、速度或合成方法之後沒重建場景），"
                        + "畫面上的拍子與音符會跟聲音錯開。跑「BabyApp → 3. 重建場景」就會重做。");
                }
                else
                {
                    current++;
                    var mono = BabyAppSoundLevel.ReadMono(clip, 0f);
                    float lufs = mono != null ? BabyAppSoundLevel.Loudness(mono, clip.frequency) : float.NaN;
                    if (!float.IsNaN(lufs) && !float.IsInfinity(lufs) && Mathf.Abs(lufs - BabyAppSongSynth.TargetLufs) > BabyAppSongSynth.CheckTolerance)
                        result.Problems.Add(Rel(path) + " 的響度是 " + lufs.ToString("F1") + "，離目標 " + BabyAppSongSynth.TargetLufs.ToString("0.#")
                            + " 太遠。刪掉這個檔（留著 .meta 也沒關係）再重建場景。");
                }

                string art = BabyAppUiSprites.SongArtPath(song.Id);
                if (AssetDatabase.LoadAssetAtPath<Sprite>(art) == null)
                    result.Problems.Add("兒歌《" + song.Id + "》沒有圖 " + Rel(art) + "，兒歌頁那一格會是空的。丟一張同名 PNG，或重建場景讓程式畫。");

                if (prompts == null) continue;
                foreach (string line in new[] { "song_" + song.Id, "song_" + song.Id + "_en" })
                {
                    if (!prompts.Contains(line))
                        result.Problems.Add("兒歌《" + song.Id + "》沒有歌名語音：" + PromptsCsv + " 少了「" + line + "」這一行。加上去再跑 "
                            + "python tools/make-voices-azure.py --prompts --only " + line + "，然後重建場景。");
                }
            }

            string noteArt = BabyAppUiSprites.SongArtPath("note");
            if (AssetDatabase.LoadAssetAtPath<Sprite>(noteArt) == null)
                result.Problems.Add("找不到兒歌頁飄的音符圖 " + Rel(noteArt) + "。重建場景會重畫。");

            foreach (var f in audio)
            {
                if (!f.Path.StartsWith(BabyAppPaths.SongAudio + "/", StringComparison.OrdinalIgnoreCase) || melodyNames.Contains(f.Name)) continue;
                result.Problems.Add(Rel(f.Path) + " 對不上 SongBook 裡任何一首歌，App 不會用到它（旋律檔叫 melody_{歌的代號}.wav，是重建場景時合成的）。"
                    + "歌已經拿掉的話就刪掉它。");
            }

            result.Summary.Add("兒歌：" + SongBook.All.Length + " 首，" + (current == SongBook.All.Length
                ? "旋律檔都跟音符表一致"
                : "只有 " + current + " 首的旋律檔跟音符表一致"));
        }

        // ---------- 8. 聲音的內容：開頭沒聲音、整段是空的 ----------

        private static void CheckLoudness(List<Found> audio, float headSeconds, Result result)
        {
            var unreadable = new List<string>();
            int sounds = 0, voices = 0;

            foreach (var f in audio.Where(f => f.Imported))
            {
                bool inCards = f.Path.StartsWith(BabyAppPaths.CardAudio + "/", StringComparison.OrdinalIgnoreCase);
                bool inPrompts = f.Path.StartsWith(BabyAppPaths.PromptAudio + "/", StringComparison.OrdinalIgnoreCase);
                if (!inCards && !inPrompts) continue; // 介面音效是程式合成的，本來就短又輕

                var clip = AssetDatabase.LoadAssetAtPath<AudioClip>(f.Path);
                if (!Measure(clip, headSeconds, out float head, out float whole, out float loudestAt, out float loudest))
                {
                    unreadable.Add(Rel(f.Path));
                    continue;
                }

                bool isSound = inCards && f.Name.EndsWith("_sound", StringComparison.OrdinalIgnoreCase);
                if (isSound)
                {
                    sounds++;
                    if (head >= QuietHeadRms)
                    {
                        CheckLevel(clip, f, result);
                        continue;
                    }
                    string where = loudest >= QuietHeadRms
                        ? "，最大聲的一段從第 " + loudestAt.ToString("F1") + " 秒開始（音量 " + loudest.ToString("F3") + "），把那段剪到檔案開頭"
                        : "，而且整段都很小聲（最大聲的一段也只有 " + loudest.ToString("F3") + "），要換錄音或把音量拉大";
                    result.Problems.Add(Rel(f.Path) + " 開頭幾乎沒聲音：App 只播前 " + headSeconds.ToString("0.#") + " 秒，那一段的音量是 "
                        + head.ToString("F3") + "（低於 " + QuietHeadRms.ToString("0.###") + " 就聽不太到）" + where + "。剪法在 CLAUDE.md 的「叫聲」。");
                }
                else
                {
                    voices++;
                    if (clip.length >= MinVoiceSeconds && whole >= SilentVoiceRms) continue;
                    result.Problems.Add(Rel(f.Path) + " 幾乎是空的（長度 " + clip.length.ToString("F2") + " 秒、音量 " + whole.ToString("F3")
                        + "），念不出東西。用 make-voices-azure.py 重新產生這一個（--only " + WithoutEn(f.Name) + "）。");
                }
            }

            if (unreadable.Count > 0)
                result.Skipped.Add(unreadable.Count + " 個聲音檔讀不到取樣（Load Type 不是 Decompress On Load？），它們的音量沒查：" + Short(unreadable));
            result.Summary.Add("音量：量了 " + sounds + " 個叫聲的前 " + headSeconds.ToString("0.#") + " 秒、" + voices + " 段語音");
        }

        /// <summary>叫聲跟別的叫聲差太多：小孩點到那張會被嚇到，或聽不到。</summary>
        private static void CheckLevel(AudioClip clip, Found f, Result result)
        {
            if (!BabyAppSoundLevel.Measure(clip, out float lufs) || float.IsInfinity(lufs)) return;
            float off = lufs - BabyAppSoundLevel.TargetLufs;
            if (Mathf.Abs(off) <= BabyAppSoundLevel.CheckTolerance) return;
            result.Problems.Add(Rel(f.Path) + " 比別的叫聲" + (off > 0 ? "大聲" : "小聲") + " " + Mathf.Abs(off).ToString("F1")
                + " dB（響度 " + lufs.ToString("F1") + "，目標 " + BabyAppSoundLevel.TargetLufs.ToString("0.#")
                + "）。跑「BabyApp → 把叫聲音量調成一致」就會調好。");
        }

        /// <summary>量一個聲音：開頭 headSeconds 的 RMS、整段 RMS、最大聲那個 headSeconds 視窗的起點與 RMS。</summary>
        private static bool Measure(AudioClip clip, float headSeconds, out float head, out float whole, out float loudestAt, out float loudest)
        {
            head = whole = loudestAt = loudest = 0f;
            if (clip == null || clip.samples <= 0 || clip.channels <= 0 || clip.frequency <= 0) return false;
            if (clip.loadState != AudioDataLoadState.Loaded && !clip.LoadAudioData()) return false;

            // 最多看前 3 分鐘，夠找出最大聲的地方了，也不會為了一個超長的檔吃光記憶體
            int frames = Mathf.Min(clip.samples, clip.frequency * 180);
            var data = new float[frames * clip.channels];
            if (!clip.GetData(data, 0)) return false;

            // 每 0.1 秒算一格能量，之後開頭、整段、滑動視窗都從這些格子加
            int block = Mathf.Max(1, clip.frequency / 10) * clip.channels;
            int blocks = Mathf.Max(1, Mathf.CeilToInt(data.Length / (float)block));
            var energy = new double[blocks];
            var counts = new int[blocks];
            for (int i = 0; i < data.Length; i++)
            {
                int b = i / block;
                energy[b] += (double)data[i] * data[i];
                counts[b]++;
            }

            int window = Mathf.Clamp(Mathf.RoundToInt(headSeconds * 10f), 1, blocks);
            double sum = 0, total = 0;
            long n = 0, totalN = 0;
            for (int b = 0; b < blocks; b++) { total += energy[b]; totalN += counts[b]; }
            for (int b = 0; b < window; b++) { sum += energy[b]; n += counts[b]; }

            head = Rms(sum, n);
            whole = Rms(total, totalN);
            loudest = head;
            for (int start = 1; start + window <= blocks; start++)
            {
                sum += energy[start + window - 1] - energy[start - 1];
                n += counts[start + window - 1] - counts[start - 1];
                float rms = Rms(sum, n);
                if (rms > loudest) { loudest = rms; loudestAt = start * 0.1f; }
            }
            return true;
        }

        private static float Rms(double energy, long samples)
            => samples <= 0 ? 0f : (float)Math.Sqrt(Math.Max(0, energy) / samples);

        // ---------- 9. .meta 有沒有進版控 ----------

        private static void CheckMetaTracking(Result result)
        {
            if (!File.Exists(MetaScript))
            {
                result.Skipped.Add("找不到 " + MetaScript + "，「.meta 有沒有進版控」沒查。");
                return;
            }

            try
            {
                var info = new System.Diagnostics.ProcessStartInfo("python", "-I " + MetaScript)
                {
                    WorkingDirectory = Directory.GetCurrentDirectory(),
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    StandardOutputEncoding = Encoding.UTF8,
                    StandardErrorEncoding = Encoding.UTF8
                };

                using (var process = System.Diagnostics.Process.Start(info))
                {
                    var errors = new StringBuilder();
                    process.ErrorDataReceived += (_, e) => { if (e.Data != null) errors.AppendLine(e.Data); };
                    process.BeginErrorReadLine();
                    var reading = process.StandardOutput.ReadToEndAsync();

                    if (!process.WaitForExit(30000))
                    {
                        try { process.Kill(); } catch (Exception) { /* 已經自己結束了 */ }
                        result.Skipped.Add(MetaScript + " 跑超過 30 秒被停掉，「.meta 有沒有進版控」沒查。");
                        return;
                    }
                    process.WaitForExit(); // 等輸出讀完
                    string output = reading.Result ?? string.Empty;

                    if (process.ExitCode == 0)
                    {
                        result.Summary.Add("版控：素材的 .meta 都有追蹤");
                    }
                    else if (process.ExitCode == 1 && output.Contains("ERROR"))
                    {
                        var lines = output.Split('\n').Select(l => l.TrimEnd()).Where(l => l.Length > 0 && !l.StartsWith("---")).ToList();
                        result.Problems.Add("有素材進了 git 但它的 .meta 沒進，別台電腦 clone 下來參照會全斷。"
                            + "python tools/check-meta.py 的輸出：\n      " + string.Join("\n      ", lines.Take(20))
                            + (lines.Count > 20 ? "\n      …（還有 " + (lines.Count - 20) + " 行，自己跑一次看全部）" : string.Empty));
                    }
                    else
                    {
                        // 結束碼 1 但沒有 ERROR 那幾行：是腳本自己停掉（不在 git 裡、找不到 Assets），不是查到東西
                        result.Skipped.Add(MetaScript + " 自己出錯了（結束碼 " + process.ExitCode + "），「.meta 有沒有進版控」沒查："
                            + (errors.ToString().Trim().Split('\n').LastOrDefault() ?? string.Empty).Trim());
                    }
                }
            }
            catch (Exception e)
            {
                result.Skipped.Add("沒辦法跑 python（" + e.GetType().Name + "），「.meta 有沒有進版控」沒查；要查就自己在終端機跑 python " + MetaScript + "。");
            }
        }

        // ---------- 小工具 ----------

        private static string WithoutEn(string name)
            => name.EndsWith("_en", StringComparison.OrdinalIgnoreCase) ? name.Substring(0, name.Length - 3) : name;

        /// <summary>報告裡的路徑去掉前面的 Assets/BabyApp/，短一點比較好讀。</summary>
        private static string Rel(string path)
            => path.StartsWith(BabyAppPaths.Root + "/") ? path.Substring(BabyAppPaths.Root.Length + 1) : path;

        /// <summary>最多列 12 個，其餘只講還有幾個；完整的自己看資料夾。</summary>
        private static string Short(IEnumerable<string> items)
        {
            var list = items.ToList();
            const int max = 12;
            return list.Count <= max
                ? string.Join("、", list)
                : string.Join("、", list.Take(max)) + " …還有 " + (list.Count - max) + " 個";
        }
    }
}
