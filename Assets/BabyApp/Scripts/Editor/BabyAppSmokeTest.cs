using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using BabyApp.Core;
using BabyApp.UI;
using UnityEditor;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace BabyApp.EditorTools
{
    /// <summary>
    /// 自動檢查：進 Play，從首頁開始把每個畫面打開、每個按得到的東西點一輪、拖一拖、長按回首頁，
    /// 過程中 Console 只要出現紅字（例外、錯誤）就算沒過，最後把結果寫到 Temp/BabyAppSmoke/report.txt。
    ///
    /// 為什麼要有這支：2026-11 抓到兩次「第一次打開畫面就在背景丟 NullReference」（畫畫頁、摸一摸），
    /// 都是碰巧看到的。改完東西跑一次這個，就知道有沒有弄壞別的畫面。
    ///
    /// 做法上的幾個重點：
    /// - 整支都在 Editor 組件裡，不會進到 App。流程是借 AppRoot 跑的 coroutine，所以是在遊戲自己的迴圈裡走。
    /// - 「點」是照真的輸入模組的順序做的：先從螢幕座標打射線，打到誰就對誰送 down／up／click／drag。
    ///   所以按鈕被別的東西蓋住時，這裡點到的也是蓋住它的那個（報告的「提醒」會寫出來）。
    /// - 畫面清單從 AppRoot 的欄位讀，新畫面接上 AppRoot 就會被走到，不用改這支。
    /// - 有幾個按鈕絕對不碰（見 BuildDenyList）：選照片會開系統的檔案視窗把編輯器卡住、
    ///   清除錄音與刪家人卡會刪掉真的資料、錄音鈕會開麥克風並蓋掉原本的錄音。
    ///   **新增會刪資料或會開系統視窗的按鈕，要加進 BuildDenyList。**
    /// - 會動到的設定（PlayerPrefs）開跑前備份、結束時還原；備份另存一份在 Library，編輯器中途被關掉下次也還得回來。
    /// </summary>
    public static class BabyAppSmokeTest
    {
        public const string ReportPath = "Temp/BabyAppSmoke/report.txt";

        private const string Tag = "[BabyApp 自動檢查]";
        private const string PendingKey = "BabyApp.Smoke.Pending";
        private const string BackupPath = "Library/BabyAppSmoke/prefs-backup.txt";
        private const float StallSeconds = 45f;
        private const float MaxRunSeconds = 900f;
        private const BindingFlags AnyInstance = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
        private const BindingFlags AnyStatic = BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;

        private enum Kind { Tap, Drag, Hold }

        private sealed class Target
        {
            public GameObject Go;
            public Kind Kind;
            public string Path;   // 從畫面根往下每一層的子物件序號，例如 "2/0/1"；用來「照原路再點一次」
            public string Label;  // 給人看的名字
        }

        private sealed class Entry
        {
            public Component From;
            public string Path;
            public Kind Kind;
        }

        private sealed class Tally
        {
            public int Taps, Drags, Holds;
        }

        private sealed class Press
        {
            public PointerEventData Ped;
            public GameObject Hit, Pressed, Clicker, Dragger;
        }

        private static readonly Dictionary<string, string> ScreenNames = new Dictionary<string, string>
        {
            { "HomeScreen", "首頁" }, { "DeckPickScreen", "選主題" }, { "DeckScreen", "卡片" },
            { "TouchScreen", "摸一摸" }, { "FindScreen", "找一找" }, { "CountScreen", "數數" },
            { "MatchScreen", "配對" }, { "PuzzleScreen", "拼圖" }, { "PaintScreen", "畫畫" },
            { "FeedScreen", "餵小熊" }, { "DressScreen", "換裝" }, { "SiteScreen", "工地" }, { "SongScreen", "兒歌" }, { "SettingsScreen", "設定" },
            { "FamilyEditScreen", "家人卡" }
        };

        // ---------- 一次檢查的狀態 ----------

        private static bool _running;
        private static AppRoot _root;
        private static Component _home;
        private static List<Component> _screens;
        private static HashSet<Component> _visited;
        private static List<Component> _poking;
        private static Dictionary<Component, Entry> _entry;
        private static Dictionary<Component, Tally> _tally;
        private static HashSet<GameObject> _denied;
        private static List<string> _failures;
        private static Dictionary<string, int> _failureCounts;
        private static List<string> _notes;
        private static Dictionary<string, int> _noteCounts;
        private static List<string> _trace;
        private static string _where;
        private static double _startedAt;
        private static double _beat;
        private static float _volume;
        private static bool _runInBackground;
        private static bool _backedUp;
        private static int _restored;
        private static int _dragCount;
        private static int _skipped;
        private static int _ambientTaps;
        private static int _ambientBlanks;
        private static string _screenSize;
        private static readonly List<RaycastResult> Hits = new List<RaycastResult>();

        private static double Now => EditorApplication.timeSinceStartup;

        // ---------- 進入點 ----------

        [InitializeOnLoadMethod]
        private static void Hook()
        {
            EditorApplication.playModeStateChanged -= OnPlayModeChanged;
            EditorApplication.playModeStateChanged += OnPlayModeChanged;

            // Unity 另外開著的素材匯入行程（AssetImportWorker）也會載入這支程式、也會跑到這裡。
            // 它不在 Play 裡，看到備份檔就會以為「上次沒跑完」而把檔案吃掉——2026-11-18 就這樣，
            // 檢查開跑一秒後備份就不見了，結束時沒東西可還原。所以只有主編輯器可以碰備份。
            if (AssetDatabase.IsAssetImportWorkerProcess() || Application.isBatchMode) return;

            // 上次跑到一半編輯器被關掉或重新編譯：設定還停在檢查時的樣子，這裡還回去
            if (!EditorApplication.isPlayingOrWillChangePlaymode && File.Exists(BackupPath))
            {
                int restored = RestorePrefs();
                Debug.LogWarning(Tag + " 上次的自動檢查沒有正常結束，已經把 " + restored + " 個設定還原成檢查前的樣子。");
            }
        }

        public static void Run()
        {
            if (EditorApplication.isPlaying)
            {
                Debug.LogWarning(Tag + " 要從頭開始跑，請先停掉 Play 再按一次。");
                return;
            }
            if (EditorApplication.isCompiling)
            {
                Debug.LogWarning(Tag + " 程式還在編譯，等編完再按一次。");
                return;
            }

            if (File.Exists(ReportPath)) File.Delete(ReportPath);
            SessionState.SetBool(PendingKey, true);
            EditorApplication.EnterPlaymode();
        }

        private static void OnPlayModeChanged(PlayModeStateChange change)
        {
            if (change == PlayModeStateChange.EnteredPlayMode)
            {
                if (!SessionState.GetBool(PendingKey, false)) return;
                SessionState.EraseBool(PendingKey);
                Begin();
            }
            else if (change == PlayModeStateChange.ExitingPlayMode && _running)
            {
                Fail("Play 被中途停掉，沒有跑完。最後在做：" + _where);
                Finish(exitPlay: false);
            }
        }

        private static void Begin()
        {
            _running = true;
            _visited = new HashSet<Component>();
            _poking = new List<Component>();
            _entry = new Dictionary<Component, Entry>();
            _tally = new Dictionary<Component, Tally>();
            _denied = new HashSet<GameObject>();
            _failures = new List<string>();
            _failureCounts = new Dictionary<string, int>();
            _notes = new List<string>();
            _noteCounts = new Dictionary<string, int>();
            _trace = new List<string>();
            _screens = new List<Component>();
            _home = null;
            _where = "開始";
            _dragCount = 0;
            _skipped = 0;
            _ambientTaps = 0;
            _ambientBlanks = 0;
            _screenSize = "?";
            _backedUp = false;
            _restored = -1;
            _startedAt = _beat = Now;
            _volume = AudioListener.volume;

            // Unity 視窗不在最前面時遊戲預設會停住（專案的 Run In Background 是關的），
            // 檢查常常是從別的視窗叫起來的，所以跑的期間先打開、結束時還回去
            _runInBackground = Application.runInBackground;
            Application.runInBackground = true;

            Application.logMessageReceived += OnLog;
            EditorApplication.update += Watchdog;

            _root = UnityEngine.Object.FindAnyObjectByType<AppRoot>();
            if (_root == null)
            {
                Fail("場景裡找不到 AppRoot（開著的是不是 Main 場景？）");
                Finish(exitPlay: true);
                return;
            }
            _root.StartCoroutine(Main());
        }

        // ---------- 主流程 ----------

        private static IEnumerator Main()
        {
            yield return Wait(1f); // 讓每個物件的 Start 跑完
            if (!Setup())
            {
                Finish(exitPlay: true);
                yield break;
            }

            _screenSize = Screen.width + "×" + Screen.height;
            AudioListener.volume = 0f; // 幾分鐘的亂點不要吵到人

            yield return GoHome();
            yield return Poke(_home, full: true);

            foreach (var screen in _screens)
            {
                if (!_visited.Contains(screen))
                    Fail("沒走到「" + Name(screen) + "」：從首頁一路點都進不去這個畫面");
            }

            _where = "收尾";
            yield return GoHome();
            Finish(exitPlay: true);
        }

        /// <summary>讀畫面清單、列出不能碰的按鈕、備份設定。任何一步不確定就不跑，寧可停下來也不要亂按。</summary>
        private static bool Setup()
        {
            if (EventSystem.current == null)
            {
                Fail("場景裡沒有 EventSystem，沒辦法模擬點擊");
                return false;
            }

            foreach (var field in typeof(AppRoot).GetFields(AnyInstance))
            {
                if (!typeof(Component).IsAssignableFrom(field.FieldType)) continue;
                var screen = field.GetValue(_root) as Component;
                if (screen == null)
                {
                    Fail("AppRoot." + field.Name + " 沒有接上（重建場景了嗎？）");
                    continue;
                }
                _screens.Add(screen);
                _tally[screen] = new Tally();
                if (screen is HomeScreen) _home = screen;
            }
            if (_home == null)
            {
                Fail("AppRoot 上找不到首頁（HomeScreen）");
                return false;
            }

            if (!BuildDenyList()) return false;
            return BackupPrefs();
        }

        /// <summary>
        /// 不能碰的按鈕。欄位名字是寫死的：欄位被改名的話這裡會找不到，就整個不跑，
        /// 不然檢查會默默去按到清除錄音之類的東西。
        /// </summary>
        private static bool BuildDenyList()
        {
            bool ok = true;
            foreach (var screen in _screens)
            {
                foreach (var slot in screen.GetComponentsInChildren<FamilySlotView>(true))
                {
                    ok &= Deny(slot, "pickButton");    // 開系統的選檔視窗，會把編輯器卡住
                    ok &= Deny(slot, "deleteButton");  // 刪掉家人的照片與錄音
                    ok &= Deny(slot, "recordButton");  // 開麥克風、蓋掉原本的錄音
                }
                foreach (var settings in screen.GetComponentsInChildren<SettingsScreen>(true))
                {
                    ok &= Deny(settings, "clearRecordingsButton"); // 刪掉全部錄音
                }
            }
            return ok;
        }

        private static bool Deny(Component owner, string fieldName)
        {
            var field = owner.GetType().GetField(fieldName, AnyInstance);
            if (field == null)
            {
                Fail(owner.GetType().Name + "." + fieldName + " 這個欄位不見了（改名了？）。"
                     + "它是自動檢查不能碰的按鈕，請更新 BabyAppSmokeTest.BuildDenyList 之後再跑");
                return false;
            }
            var component = field.GetValue(owner) as Component;
            if (component != null) _denied.Add(component.gameObject);
            return true;
        }

        // ---------- 把一個畫面點一輪 ----------

        /// <summary>
        /// full＝第一次來：每樣點得到的東西點兩遍（會換畫面的只點一遍），中途點到別的畫面就先去把那個畫面點完再回來，最後長按回首頁。
        /// 不是 full＝之前來過：隨便點幾下就好（例如每一組卡片都打開翻兩張）。
        /// </summary>
        private static IEnumerator Poke(Component screen, bool full)
        {
            if (full)
            {
                _visited.Add(screen);
                _poking.Add(screen);
                Trace("== " + Name(screen));
            }
            yield return Wait(0.6f);
            CheckOneScreen();
            if (full) CheckReach(screen);
            if (full) yield return PokeAmbient(screen);

            const int maxActs = 30, minActs = 12;
            var done = new Dictionary<string, int>();
            var leaving = new HashSet<string>();
            int cap = 2, acts = 0, cursor = 0, empty = 0;

            while (acts < (full ? maxActs : 3))
            {
                if (!IsActive(screen))
                {
                    if (!full) yield break;
                    yield return Goto(screen);
                    if (!IsActive(screen)) break;
                }

                var targets = Collect(screen, reachableOnly: true).Where(t => t.Kind != Kind.Hold).ToList();
                if (targets.Count == 0)
                {
                    // 東西都在飛或正在換題：等一下再看，等三次還是沒有就算了
                    if (++empty > 3) break;
                    yield return Wait(0.5f);
                    continue;
                }

                Target target = null;
                for (int k = 0; k < targets.Count && target == null; k++)
                {
                    var candidate = targets[(cursor + k) % targets.Count];
                    string candidateKey = ActKey(candidate);
                    if (leaving.Contains(candidateKey)) continue;
                    done.TryGetValue(candidateKey, out int times);
                    if (times >= cap) continue;
                    target = candidate;
                    cursor += k + 1;
                }
                if (target == null)
                {
                    // 東西很少的畫面（找一找只有兩張圖）多點幾輪，「答對換下一題」才走得到
                    bool anyLeft = targets.Any(t => !leaving.Contains(ActKey(t)));
                    if (full && acts < minActs && cap < 6 && anyLeft)
                    {
                        cap += 2;
                        continue;
                    }
                    break;
                }

                string key = ActKey(target);
                done.TryGetValue(key, out int soFar);
                done[key] = soFar + 1;
                acts++;

                yield return Act(screen, target);
                yield return Wait(0.2f);
                // 「答對了 → 小熊講完 → 換下一題」這種慢的流程，中間停一下讓它有機會走完
                if (full && acts == 6) yield return Wait(2f);
                if (ActiveScreen() != screen) leaving.Add(key);
                yield return AfterAct(screen, target, full);
            }

            yield return Wait(full ? 2f : 0.3f);
            if (!full) yield break;

            // 長按的鈕最後才按：回首頁那顆排最後，其他的（例如畫畫的清空）先按
            var homeGo = FieldObject(screen, "homeButton");
            foreach (var path in Collect(screen, reachableOnly: false).Where(t => t.Kind == Kind.Hold && t.Go != homeGo).Select(t => t.Path).ToList())
            {
                if (!IsActive(screen)) yield return Goto(screen);
                if (!IsActive(screen)) break;
                var hold = Collect(screen, reachableOnly: false).FirstOrDefault(t => t.Kind == Kind.Hold && t.Path == path);
                if (hold == null) continue;
                yield return Act(screen, hold);
                yield return Wait(0.4f);
                yield return AfterAct(screen, hold, true);
            }

            if (homeGo != null && screen != _home)
            {
                if (!IsActive(screen)) yield return Goto(screen);
                if (IsActive(screen))
                {
                    yield return Act(screen, MakeTarget(screen, homeGo, Kind.Hold));
                    yield return Wait(0.4f);
                    CheckOneScreen();
                    if (ActiveScreen() != _home) Fail(Name(screen) + "：長按回首頁鈕之後沒有回到首頁");
                }
            }

            _poking.Remove(screen);
        }

        /// <summary>剛剛那一下如果換了畫面：記下怎麼進去的，沒去過就整個點一輪，去過就隨便點幾下。</summary>
        private static IEnumerator AfterAct(Component screen, Target target, bool full)
        {
            CheckOneScreen();
            var current = ActiveScreen();
            if (current == null || current == screen) yield break;

            if (current != _home && !_entry.ContainsKey(current))
                _entry[current] = new Entry { From = screen, Path = target.Path, Kind = target.Kind };
            Trace("   " + Name(screen) + " → " + Name(current));

            if (!full) yield break;
            if (!_visited.Contains(current)) yield return Poke(current, true);
            else if (!_poking.Contains(current)) yield return Poke(current, false);
        }

        // ---------- 走路：回首頁、照原路走回某個畫面 ----------

        private static IEnumerator GoHome()
        {
            for (int guard = 0; guard < 5; guard++)
            {
                var current = ActiveScreen();
                if (current == _home) yield break;
                if (current == null) break;

                var go = FieldObject(current, "homeButton") ?? FieldObject(current, "closeButton");
                if (go == null)
                {
                    Fail(Name(current) + " 沒有 homeButton 或 closeButton 欄位，自動檢查不知道怎麼從這裡回首頁");
                    break;
                }
                var kind = go.GetComponent<HoldButton>() != null ? Kind.Hold : Kind.Tap;
                yield return Act(current, MakeTarget(current, go, kind));
                yield return Wait(0.4f);
            }

            if (ActiveScreen() == _home) yield break;

            // 用按的回不去：記一筆，然後直接叫 AppRoot 回首頁，後面的畫面才檢查得下去
            Fail("從「" + Name(ActiveScreen()) + "」按回首頁的鈕回不了首頁");
            var goHome = typeof(AppRoot).GetMethod("GoHome", AnyInstance);
            if (goHome != null) goHome.Invoke(_root, null);
            yield return Wait(0.4f);
        }

        private static IEnumerator Goto(Component target)
        {
            if (IsActive(target)) yield break;

            var chain = new List<Entry>();
            var step = target;
            while (step != _home)
            {
                if (!_entry.TryGetValue(step, out var entry) || chain.Count > 6)
                {
                    Fail("不知道怎麼走回「" + Name(target) + "」");
                    yield break;
                }
                chain.Insert(0, entry);
                step = entry.From;
            }

            yield return GoHome();
            foreach (var entry in chain)
            {
                var go = FindByPath(entry.From, entry.Path);
                if (go == null || !IsActive(entry.From))
                {
                    Fail("照原路走回「" + Name(target) + "」的時候，在「" + Name(entry.From) + "」找不到原本那顆鈕");
                    yield break;
                }
                yield return Act(entry.From, MakeTarget(entry.From, go, entry.Kind));
                yield return Wait(0.5f);
            }
            if (!IsActive(target)) Fail("照原路走不回「" + Name(target) + "」");
        }

        // ---------- 找出畫面上可以按、可以拖的東西 ----------

        /// <summary>
        /// reachableOnly：只留「手指放在它正中央真的會按到它」的。被彈出選單蓋住的、正在飛的都不算，
        /// 這樣亂點的每一下都是小孩真的做得到的動作。
        /// </summary>
        private static List<Target> Collect(Component screen, bool reachableOnly)
        {
            var list = new List<Target>();
            if (screen == null) return list;

            foreach (var behaviour in screen.GetComponentsInChildren<MonoBehaviour>(false))
            {
                if (behaviour == null || !behaviour.isActiveAndEnabled) continue;
                var go = behaviour.gameObject;
                if (IsForbidden(go)) continue;

                if (behaviour is Button button)
                {
                    if (button.IsInteractable()) Add(list, screen, go, Kind.Tap);
                }
                else if (behaviour is HoldButton)
                {
                    Add(list, screen, go, Kind.Hold);
                }
                else if (IsOurs(behaviour))
                {
                    if (behaviour is IPointerClickHandler || behaviour is IPointerDownHandler) Add(list, screen, go, Kind.Tap);
                    if (behaviour is IDragHandler) Add(list, screen, go, Kind.Drag);
                }
            }
            if (reachableOnly) list.RemoveAll(t => !Reaches(Aim(Center(t.Go)), t));
            return list;
        }

        private static bool Reaches(Press press, Target target)
        {
            switch (target.Kind)
            {
                case Kind.Tap: return press.Clicker == target.Go || press.Pressed == target.Go;
                case Kind.Drag: return press.Dragger == target.Go;
                default: return press.Pressed == target.Go;
            }
        }

        private static string ActKey(Target target) => target.Kind + ":" + target.Path;

        /// <summary>
        /// 剛進畫面、還沒亂點之前，每個按鈕的正中央點不點得到。點不到的寫進提醒：
        /// 多半是被小熊或別的圖蓋住了，小孩會按不到。（父子關係的不算，例如眼鏡本來就疊在小熊身上。）
        /// </summary>
        private static void CheckReach(Component screen)
        {
            foreach (var target in Collect(screen, reachableOnly: false))
            {
                var press = Aim(Center(target.Go));
                if (Reaches(press, target)) continue;
                // 打到背景那一層＝畫面上沒有東西接到，跟打空是同一回事
                if (press.Hit == null || IsAmbient(press.Hit))
                {
                    Note(Name(screen) + "：一進畫面，「" + target.Label + "」的正中央就點不到（那裡沒有東西接得到點擊）");
                    continue;
                }
                var hit = press.Hit.transform;
                if (hit.IsChildOf(target.Go.transform) || target.Go.transform.IsChildOf(hit)) continue;
                Note(Name(screen) + "：一進畫面，「" + target.Label + "」的正中央就點不到，上面蓋著「" + press.Hit.name + "」");
            }
        }

        private static void Add(List<Target> list, Component screen, GameObject go, Kind kind)
        {
            foreach (var existing in list)
            {
                if (existing.Go == go && existing.Kind == kind) return;
            }
            var rt = go.transform as RectTransform;
            if (rt == null || rt.rect.width < 1f || rt.rect.height < 1f) return;
            var center = Center(go);
            if (center.x < 0f || center.y < 0f || center.x > Screen.width || center.y > Screen.height) return;
            list.Add(MakeTarget(screen, go, kind));
        }

        private static Target MakeTarget(Component screen, GameObject go, Kind kind)
        {
            var indices = new List<string>();
            var names = new List<string>();
            for (var t = go.transform; t != null && t != screen.transform; t = t.parent)
            {
                indices.Insert(0, t.GetSiblingIndex().ToString());
                names.Insert(0, t.name);
            }
            string label = names.Count == 0 ? go.name
                : names.Count == 1 ? names[0]
                : names[names.Count - 2] + "/" + names[names.Count - 1];
            if (go.transform.parent != null && go.transform.parent.childCount > 1) label += "#" + go.transform.GetSiblingIndex();
            return new Target { Go = go, Kind = kind, Path = string.Join("/", indices), Label = label };
        }

        private static GameObject FindByPath(Component screen, string path)
        {
            var t = screen.transform;
            if (string.IsNullOrEmpty(path)) return t.gameObject;
            foreach (var part in path.Split('/'))
            {
                int index = int.Parse(part);
                if (index >= t.childCount) return null;
                t = t.GetChild(index);
            }
            return t.gameObject;
        }

        private static bool IsOurs(MonoBehaviour behaviour)
        {
            string ns = behaviour.GetType().Namespace;
            return ns != null && ns.StartsWith("BabyApp");
        }

        private static bool IsForbidden(GameObject go)
        {
            return go != null && (_denied.Contains(go) || go.GetComponent<RecordButton>() != null);
        }

        // ---------- 模擬手指：順序照 Unity 的輸入模組 ----------

        private static IEnumerator Act(Component screen, Target target)
        {
            // 檢查已經收尾（設定也還原了）之後不能再按任何東西：退出 Play 要等到下一幀，這中間協程還會被叫到
            if (!_running) yield break;
            _beat = Now;
            if (target == null || target.Go == null) yield break;
            switch (target.Kind)
            {
                case Kind.Tap: yield return Tap(screen, target); break;
                case Kind.Drag: yield return Drag(screen, target); break;
                case Kind.Hold: yield return Hold(screen, target); break;
            }
        }

        private static IEnumerator Tap(Component screen, Target target)
        {
            _where = Name(screen) + "｜點 " + target.Label;
            var press = Aim(Center(target.Go));
            if (press.Hit == null || IsAmbient(press.Hit)) yield break;
            if (Forbidden(press))
            {
                _skipped++;
                yield break;
            }

            Trace("   點 " + target.Label);
            _tally[screen].Taps++;
            Down(press);
            yield return null;
            Up(press, dragging: false);
        }

        private static IEnumerator Drag(Component screen, Target target)
        {
            var from = Center(target.Go);
            var to = DragDestination(screen, target, from);
            _where = Name(screen) + "｜拖 " + target.Label;

            var press = Aim(from);
            if (press.Hit == null || IsAmbient(press.Hit)) yield break;
            if (Forbidden(press))
            {
                _skipped++;
                yield break;
            }

            Trace("   拖 " + target.Label + "  (" + Mathf.RoundToInt(to.x - from.x) + ", " + Mathf.RoundToInt(to.y - from.y) + ")");
            _tally[screen].Drags++;
            Down(press);
            yield return null;

            var ped = press.Ped;
            bool dragging = false;
            if (ped.pointerDrag != null)
            {
                // 真的輸入模組：開始拖的那一刻，按下去的如果不是被拖的那個，就先對它放開，而且之後不算點擊
                if (ped.pointerPress != ped.pointerDrag)
                {
                    if (ped.pointerPress != null) ExecuteEvents.Execute(ped.pointerPress, ped, ExecuteEvents.pointerUpHandler);
                    ped.eligibleForClick = false;
                    ped.pointerPress = null;
                    ped.rawPointerPress = null;
                }
                ExecuteEvents.Execute(ped.pointerDrag, ped, ExecuteEvents.beginDragHandler);
                ped.dragging = true;
                dragging = true;

                const int steps = 6;
                for (int i = 1; i <= steps; i++)
                {
                    var next = Vector2.Lerp(from, to, i / (float)steps);
                    ped.delta = next - ped.position;
                    ped.position = next;
                    if (ped.pointerDrag != null) ExecuteEvents.Execute(ped.pointerDrag, ped, ExecuteEvents.dragHandler);
                    yield return null;
                }
            }
            Up(press, dragging);
        }

        private static IEnumerator Hold(Component screen, Target target)
        {
            _where = Name(screen) + "｜長按 " + target.Label;
            var position = Center(target.Go);
            var press = Aim(position);

            // 被東西蓋住（多半是彈出的選單）：點一下選單裡第一個點得到的東西把它關掉，像大人會先隨便選一個
            for (int attempt = 0; attempt < 3 && press.Pressed != target.Go; attempt++)
            {
                var other = Collect(screen, reachableOnly: true).FirstOrDefault(t => t.Kind == Kind.Tap);
                if (other == null) break;
                Note(Name(screen) + "：要長按「" + target.Label + "」的時候它被「" + (press.Hit != null && !IsAmbient(press.Hit) ? press.Hit.name : "？")
                     + "」蓋住，要先點掉才按得到");
                Trace("   （" + target.Label + " 被蓋住，先點 " + other.Label + "）");
                yield return Tap(screen, other);
                yield return Wait(0.4f);
                if (!IsActive(screen) || target.Go == null || !target.Go.activeInHierarchy) yield break;
                _where = Name(screen) + "｜長按 " + target.Label;
                press = Aim(position);
            }
            if (press.Pressed != target.Go)
            {
                Note(Name(screen) + "：長按不到「" + target.Label + "」，正中央打到的是「" + (press.Hit != null && !IsAmbient(press.Hit) ? press.Hit.name : "空的") + "」");
                yield break;
            }
            if (Forbidden(press))
            {
                _skipped++;
                yield break;
            }

            Trace("   長按 " + target.Label);
            _tally[screen].Holds++;
            Down(press);
            yield return Wait(HoldSeconds(target.Go) + 0.4f);
            Up(press, dragging: false);
        }

        // ---------- 背景那一層（會動的背景）----------

        private static bool IsAmbient(GameObject go) => go != null && go.GetComponentInParent<AmbientBackground>() != null;

        /// <summary>
        /// 背景那一層不在任何畫面的階層裡，平常的點一輪碰不到它，所以每個畫面第一次來的時候另外查：
        /// 自由玩的畫面（有 AmbientZone）——飄浮物點得到的各點兩下、找一處空白點一下要冒出漣漪；
        /// 其他畫面——空白處不能打到背景的任何東西（有題目的畫面背景要安靜）。
        /// </summary>
        private static IEnumerator PokeAmbient(Component screen)
        {
            var ambient = UnityEngine.Object.FindAnyObjectByType<AmbientBackground>();
            if (ambient == null)
            {
                Fail("場景裡沒有「會動的背景」那一層（AmbientBackground）。重建場景了嗎？");
                yield break;
            }
            if (!AppSettings.AmbientEnabled)
            {
                Note("設定裡「會動的背景」關著，背景的小東西與漣漪這次沒查");
                yield break;
            }

            var zone = screen.GetComponent<AmbientZone>();
            if (zone == null || !zone.isActiveAndEnabled)
            {
                foreach (var point in AmbientProbePoints())
                {
                    var probe = Aim(point);
                    if (!IsAmbient(probe.Hit)) continue;
                    Fail(Name(screen) + " 是安靜的畫面，但點空白處打到了背景的「" + probe.Hit.name + "」");
                    break;
                }
                yield break;
            }

            // 等飄浮物淡入
            yield return Wait(1.4f);
            if (!IsActive(screen)) yield break;

            int reached = 0;
            foreach (var target in ambient.FloaterTargets)
            {
                if (target == null || !target.gameObject.activeInHierarchy) continue;
                for (int i = 0; i < 2; i++)
                {
                    var press = Aim(Center(target.gameObject));
                    if (press.Pressed != target.gameObject) break;
                    if (i == 0) reached++;
                    _where = Name(screen) + "｜點背景的 " + target.name;
                    Trace("   點背景的 " + target.name);
                    _ambientTaps++;
                    Down(press);
                    yield return null;
                    Up(press, dragging: false);
                    yield return Wait(0.3f);
                }
            }
            if (reached == 0) Note(Name(screen) + "：背景的小東西一個都點不到（都被畫面上的東西蓋住了）");

            bool found = false;
            foreach (var point in AmbientProbePoints())
            {
                var press = Aim(point);
                if (ambient.Catcher == null || press.Hit != ambient.Catcher.gameObject) continue;
                found = true;
                _where = Name(screen) + "｜點空白處";
                Trace("   點空白處");
                _ambientBlanks++;
                Down(press);
                yield return null;
                Up(press, dragging: false);
                yield return null;
                if (ambient.ActiveRipples < 1) Fail(Name(screen) + "：點了空白處，但沒有冒出漣漪");
                break;
            }
            if (!found) Note(Name(screen) + "：找不到點得到的空白處（畫面太滿），漣漪這次沒查");
        }

        /// <summary>畫面上緣到中間偏下的 7×5 個點（避開下緣：那裡多半是小熊）。</summary>
        private static IEnumerable<Vector2> AmbientProbePoints()
        {
            for (int row = 0; row < 5; row++)
            {
                for (int column = 0; column < 7; column++)
                {
                    yield return new Vector2(Screen.width * (0.06f + 0.88f * column / 6f), Screen.height * (0.3f + 0.6f * row / 4f));
                }
            }
        }

        /// <summary>手指放在螢幕這一點的話，會打到誰、誰會收到按下／點擊／拖曳。</summary>
        private static Press Aim(Vector2 position)
        {
            var system = EventSystem.current;
            var ped = new PointerEventData(system)
            {
                pointerId = 0,
                position = position,
                pressPosition = position,
                button = PointerEventData.InputButton.Left,
                eligibleForClick = true,
                clickCount = 1
            };
            var press = new Press { Ped = ped };

            Hits.Clear();
            system.RaycastAll(ped, Hits);
            if (Hits.Count == 0) return press;

            ped.pointerCurrentRaycast = Hits[0];
            ped.pointerPressRaycast = Hits[0];
            press.Hit = Hits[0].gameObject;
            press.Pressed = ExecuteEvents.GetEventHandler<IPointerDownHandler>(press.Hit);
            press.Clicker = ExecuteEvents.GetEventHandler<IPointerClickHandler>(press.Hit);
            press.Dragger = ExecuteEvents.GetEventHandler<IDragHandler>(press.Hit);
            return press;
        }

        private static bool Forbidden(Press press)
        {
            return IsForbidden(press.Hit) || IsForbidden(press.Pressed) || IsForbidden(press.Clicker) || IsForbidden(press.Dragger);
        }

        private static void Down(Press press)
        {
            var ped = press.Ped;
            var pressed = ExecuteEvents.ExecuteHierarchy(press.Hit, ped, ExecuteEvents.pointerDownHandler);
            if (pressed == null) pressed = press.Clicker;
            ped.pointerPress = pressed;
            ped.rawPointerPress = press.Hit;
            ped.pointerDrag = press.Dragger;
            if (press.Dragger != null) ExecuteEvents.Execute(press.Dragger, ped, ExecuteEvents.initializePotentialDrag);
        }

        private static void Up(Press press, bool dragging)
        {
            var ped = press.Ped;
            var system = EventSystem.current;
            if (system == null) return;

            // 放開的時候手指底下是誰要重新量：被拖的東西會跟著手指走，畫面也可能已經換了
            Hits.Clear();
            system.RaycastAll(ped, Hits);
            GameObject over = null;
            if (Hits.Count > 0)
            {
                over = Hits[0].gameObject;
                ped.pointerCurrentRaycast = Hits[0];
            }

            if (ped.pointerPress != null) ExecuteEvents.Execute(ped.pointerPress, ped, ExecuteEvents.pointerUpHandler);

            var upClicker = over != null ? ExecuteEvents.GetEventHandler<IPointerClickHandler>(over) : null;
            if (press.Clicker != null && press.Clicker == upClicker && ped.eligibleForClick && !IsForbidden(upClicker))
                ExecuteEvents.Execute(press.Clicker, ped, ExecuteEvents.pointerClickHandler);

            if (dragging && ped.pointerDrag != null)
            {
                if (over != null) ExecuteEvents.ExecuteHierarchy(over, ped, ExecuteEvents.dropHandler);
                ExecuteEvents.Execute(ped.pointerDrag, ped, ExecuteEvents.endDragHandler);
            }

            ped.dragging = false;
            ped.pointerPress = null;
            ped.rawPointerPress = null;
            ped.pointerDrag = null;
        }

        /// <summary>拖去哪：輪流拖到小熊身上、往左滑、往右滑、拖到畫面中間。拼圖片三次裡有兩次直接拖到它該去的位置。</summary>
        private static Vector2 DragDestination(Component screen, Target target, Vector2 from)
        {
            float w = Screen.width, h = Screen.height;
            int turn = _dragCount++;

            var piece = target.Go.GetComponent<PuzzlePiece>();
            if (piece != null && turn % 3 != 2 && PuzzleHint(piece, from, out var hint)) return hint;

            switch (turn % 4)
            {
                case 0:
                    var mascot = screen.GetComponentsInChildren<Mascot>(false)
                        .OrderByDescending(m => ((RectTransform)m.transform).rect.width).FirstOrDefault();
                    return mascot != null ? Center(mascot.gameObject) : new Vector2(w * 0.5f, h * 0.5f);
                case 1: return ClampToScreen(from + new Vector2(-0.4f * w, 0f));
                case 2: return ClampToScreen(from + new Vector2(0.4f * w, 0.05f * h));
                default: return new Vector2(w * 0.5f, h * 0.5f);
            }
        }

        private static bool PuzzleHint(PuzzlePiece piece, Vector2 from, out Vector2 hint)
        {
            hint = from;
            var field = typeof(PuzzlePiece).GetField("_target", AnyInstance);
            var rt = piece.transform as RectTransform;
            var parent = rt != null ? rt.parent as RectTransform : null;
            if (field == null || parent == null) return false;

            var delta = (Vector2)field.GetValue(piece) - rt.anchoredPosition;
            hint = from + (ScreenPoint(parent, parent.TransformPoint(delta)) - ScreenPoint(parent, parent.TransformPoint(Vector3.zero)));
            return true;
        }

        private static Vector2 ClampToScreen(Vector2 p)
        {
            return new Vector2(Mathf.Clamp(p.x, 8f, Screen.width - 8f), Mathf.Clamp(p.y, 8f, Screen.height - 8f));
        }

        private static Vector2 Center(GameObject go)
        {
            var rt = go.transform as RectTransform;
            if (rt == null) return new Vector2(-1f, -1f);
            return ScreenPoint(rt, rt.TransformPoint(rt.rect.center));
        }

        private static Vector2 ScreenPoint(Component inCanvas, Vector3 world)
        {
            var canvas = inCanvas.GetComponentInParent<Canvas>();
            if (canvas != null) canvas = canvas.rootCanvas;
            var camera = canvas == null || canvas.renderMode == RenderMode.ScreenSpaceOverlay ? null : canvas.worldCamera;
            return RectTransformUtility.WorldToScreenPoint(camera, world);
        }

        private static float HoldSeconds(GameObject go)
        {
            var hold = go.GetComponent<HoldButton>();
            var field = typeof(HoldButton).GetField("holdSeconds", AnyInstance);
            return hold != null && field != null ? (float)field.GetValue(hold) : 0.8f;
        }

        // ---------- 檢查與紀錄 ----------

        private static Component ActiveScreen()
        {
            Component found = null;
            foreach (var screen in _screens)
            {
                if (screen != null && screen.gameObject.activeInHierarchy) found = screen;
            }
            return found;
        }

        private static bool IsActive(Component screen) => screen != null && screen.gameObject.activeInHierarchy;

        private static void CheckOneScreen()
        {
            var active = _screens.Where(IsActive).ToList();
            if (active.Count == 1) return;
            Fail(_where + " 之後，開著的畫面不是剛好一個：" +
                 (active.Count == 0 ? "一個都沒有" : string.Join("、", active.Select(Name))));
        }

        private static void OnLog(string condition, string stackTrace, LogType type)
        {
            if (type == LogType.Log || condition == null || condition.StartsWith(Tag)) return;
            string first = condition.Split('\n')[0].Trim();
            if (type == LogType.Warning)
            {
                Note("Console 警告：" + first);
                return;
            }

            string frame = "";
            if (!string.IsNullOrEmpty(stackTrace))
            {
                var lines = stackTrace.Split('\n').Select(l => l.Trim()).Where(l => l.Length > 0).ToList();
                frame = lines.FirstOrDefault(l => l.Contains("BabyApp") && !l.Contains("BabyAppSmokeTest")) ?? lines.FirstOrDefault() ?? "";
            }
            Fail(_where + " → " + first + (frame.Length > 0 ? "\n      在 " + frame : ""));
        }

        private static void Fail(string message)
        {
            if (_failures == null) return;
            if (_failureCounts.TryGetValue(message, out int n))
            {
                _failureCounts[message] = n + 1;
                return;
            }
            _failureCounts[message] = 1;
            if (_failures.Count < 60) _failures.Add(message);
            Trace("   ✗ " + message.Split('\n')[0]);
        }

        private static void Note(string message)
        {
            if (_notes == null) return;
            if (_noteCounts.TryGetValue(message, out int n))
            {
                _noteCounts[message] = n + 1;
                return;
            }
            _noteCounts[message] = 1;
            if (_notes.Count < 80) _notes.Add(message);
        }

        private static void Trace(string line)
        {
            if (_trace != null && _trace.Count < 4000) _trace.Add(line);
        }

        private static string Name(Component screen)
        {
            if (screen == null) return "（沒有畫面）";
            string type = screen.GetType().Name;
            return ScreenNames.TryGetValue(type, out string name) ? name : type;
        }

        private static GameObject FieldObject(Component owner, string fieldName)
        {
            var field = owner.GetType().GetField(fieldName, AnyInstance);
            var component = field != null ? field.GetValue(owner) as Component : null;
            return component != null ? component.gameObject : null;
        }

        private static IEnumerator Wait(float seconds)
        {
            _beat = Now;
            yield return new WaitForSecondsRealtime(seconds);
            _beat = Now;
        }

        private static void Watchdog()
        {
            if (!_running) return;
            if (EditorApplication.isPaused)
            {
                _beat = Now; // 使用者自己按了暫停，不算卡住
                return;
            }
            if (Now - _beat > StallSeconds)
            {
                Fail("檢查卡住超過 " + StallSeconds + " 秒沒有前進（遊戲沒在跑，或檢查程式自己丟了例外）。最後在做：" + _where);
                Finish(exitPlay: true);
            }
            else if (Now - _startedAt > MaxRunSeconds)
            {
                Fail("跑超過 " + MaxRunSeconds + " 秒還沒結束，先停下來。最後在做：" + _where);
                Finish(exitPlay: true);
            }
        }

        // ---------- 收尾與報告 ----------

        private static void Finish(bool exitPlay)
        {
            if (!_running) return;
            _running = false;
            Application.logMessageReceived -= OnLog;
            EditorApplication.update -= Watchdog;

            AudioListener.volume = _volume;
            Application.runInBackground = _runInBackground;
            _restored = RestorePrefs();
            if (_backedUp && _restored < 0)
                Fail("結束時找不到設定的備份檔，語言、背景、小熊造型與位置、使用統計沒有還原成檢查前的樣子");

            string report = BuildReport(out string summary);
            Directory.CreateDirectory(Path.GetDirectoryName(ReportPath));
            File.WriteAllText(ReportPath, report, new UTF8Encoding(false));

            if (_failures.Count == 0) Debug.Log(summary);
            else Debug.LogError(summary);

            if (exitPlay && EditorApplication.isPlaying) EditorApplication.ExitPlaymode();
        }

        private static string BuildReport(out string summary)
        {
            int seconds = Mathf.RoundToInt((float)(Now - _startedAt));
            int taps = _tally.Values.Sum(t => t.Taps), drags = _tally.Values.Sum(t => t.Drags), holds = _tally.Values.Sum(t => t.Holds);
            bool pass = _failures.Count == 0;

            var head = new StringBuilder();
            head.AppendLine(Tag + " " + (pass ? "PASS" : "FAIL（" + _failures.Count + " 個問題）"));
            head.AppendLine("走過 " + _visited.Count + "/" + _screens.Count + " 個畫面，點 " + taps + " 次、拖 " + drags + " 次、長按 " + holds
                            + " 次，花了 " + seconds + " 秒。畫面大小 " + _screenSize + "。");
            if (_skipped > 0) head.AppendLine("避開了 " + _skipped + " 次不能碰的按鈕（選照片、錄音、刪除、清除錄音）。");
            head.AppendLine("背景：點了 " + _ambientTaps + " 次飄的小東西、" + _ambientBlanks + " 次空白處。");
            if (_restored >= 0) head.AppendLine("結束時已把 " + _restored + " 個設定還原成檢查前的樣子（語言、背景、小熊造型與位置、使用統計）。");

            if (!pass)
            {
                head.AppendLine();
                head.AppendLine("【問題】");
                for (int i = 0; i < _failures.Count; i++)
                {
                    int n = _failureCounts[_failures[i]];
                    head.AppendLine((i + 1) + ". " + _failures[i] + (n > 1 ? "（共 " + n + " 次）" : ""));
                }
            }

            var summaryBuilder = new StringBuilder(head.ToString());
            if (_notes.Count > 0) summaryBuilder.AppendLine("另外有 " + _notes.Count + " 則提醒（不算失敗）。");
            summaryBuilder.AppendLine("完整報告：" + ReportPath);
            summary = summaryBuilder.ToString();

            var report = new StringBuilder(head.ToString());
            report.AppendLine();
            report.AppendLine("時間：" + DateTime.Now.ToString("yyyy-MM-dd HH:mm"));
            if (_notes.Count > 0)
            {
                report.AppendLine();
                report.AppendLine("【提醒】不算失敗，但值得看一眼。「一進畫面就點不到」通常是按鈕被小熊或別的圖蓋住了。");
                foreach (var note in _notes)
                {
                    int n = _noteCounts[note];
                    report.AppendLine("- " + note + (n > 1 ? "（共 " + n + " 次）" : ""));
                }
            }

            report.AppendLine();
            report.AppendLine("【每個畫面做了什麼】");
            foreach (var screen in _screens)
            {
                var tally = _tally[screen];
                report.AppendLine("- " + Name(screen) + "：" + (_visited.Contains(screen) ? "" : "沒走到。")
                                  + "點 " + tally.Taps + "、拖 " + tally.Drags + "、長按 " + tally.Holds);
            }

            report.AppendLine();
            report.AppendLine("【明細】");
            foreach (var line in _trace) report.AppendLine(line);
            return report.ToString();
        }

        // ---------- 設定的備份與還原 ----------

        /// <summary>
        /// 檢查會切語言、換背景、換小熊的造型、拖小熊、累計使用統計，這些都存在 PlayerPrefs。
        /// 開跑前把這些鍵的值記下來（記憶體裡不留，直接寫到 Library 的檔案），結束時照檔案還原。
        /// PlayerPrefs 沒辦法列出全部的鍵，所以鍵的來源是：程式裡名字以 Key 結尾的字串常數、Outfit 的兩個部位、每隻可拖的小熊。
        /// </summary>
        private static bool BackupPrefs()
        {
            var keys = new List<string>();

            foreach (var type in typeof(AppRoot).Assembly.GetTypes())
            {
                if (type.Namespace == null || !type.Namespace.StartsWith("BabyApp")) continue;
                foreach (var field in type.GetFields(AnyStatic | BindingFlags.DeclaredOnly))
                {
                    if (field.IsLiteral && field.FieldType == typeof(string) && field.Name.EndsWith("Key"))
                        keys.Add((string)field.GetRawConstantValue());
                }
            }
            if (keys.Count < 5)
            {
                Fail("只找到 " + keys.Count + " 個設定的鍵（AppSettings 的常數改名了？）。沒辦法保證檢查完能還原設定，所以不跑");
                return false;
            }

            var outfitKey = typeof(Outfit).GetMethod("Key", AnyStatic);
            if (outfitKey == null)
            {
                Fail("Outfit.Key(Slot) 不見了（改名了？）。沒辦法備份小熊的造型，所以不跑；請更新 BabyAppSmokeTest.BackupPrefs");
                return false;
            }
            foreach (Outfit.Slot slot in Enum.GetValues(typeof(Outfit.Slot)))
                keys.Add((string)outfitKey.Invoke(null, new object[] { slot }));

            var widgetKey = typeof(DraggableWidget).GetProperty("Key", AnyInstance);
            if (widgetKey == null)
            {
                Fail("DraggableWidget.Key 不見了（改名了？）。沒辦法備份小熊被拖到哪，所以不跑；請更新 BabyAppSmokeTest.BackupPrefs");
                return false;
            }
            foreach (var screen in _screens)
            {
                foreach (var widget in screen.GetComponentsInChildren<DraggableWidget>(true))
                {
                    string key = (string)widgetKey.GetValue(widget);
                    keys.Add(key + ".x");
                    keys.Add(key + ".y");
                }
            }

            var builder = new StringBuilder();
            foreach (var key in keys.Distinct())
            {
                string encodedKey = Convert.ToBase64String(Encoding.UTF8.GetBytes(key));
                if (!PlayerPrefs.HasKey(key))
                {
                    builder.AppendLine("N\t" + encodedKey + "\t");
                    continue;
                }
                // PlayerPrefs 查不到一個鍵是哪種型別，只能三種讀法都試。順序不能換：
                // 存的是整數或小數時，用字串去讀會拿到預設值；但存的是短字串時，用整數去讀會讀出一個怪數字
                // （"hat" 被讀成 7627112，帽子就這樣備份錯過），所以字串要先試。
                const string noString = "\u0001(none)";
                string asString = PlayerPrefs.GetString(key, noString);
                int asInt = PlayerPrefs.GetInt(key, int.MinValue);
                float asFloat = PlayerPrefs.GetFloat(key, float.NaN);
                if (asString != noString) builder.AppendLine("S\t" + encodedKey + "\t" + Convert.ToBase64String(Encoding.UTF8.GetBytes(asString)));
                else if (asInt != int.MinValue) builder.AppendLine("I\t" + encodedKey + "\t" + asInt);
                else if (!float.IsNaN(asFloat)) builder.AppendLine("F\t" + encodedKey + "\t" + asFloat.ToString("R", System.Globalization.CultureInfo.InvariantCulture));
                else
                {
                    Fail("設定「" + key + "」三種讀法都讀不出來，沒辦法備份，所以不跑");
                    return false;
                }
            }

            Directory.CreateDirectory(Path.GetDirectoryName(BackupPath));
            File.WriteAllText(BackupPath, builder.ToString(), new UTF8Encoding(false));
            _backedUp = true;
            return true;
        }

        /// <summary>照備份檔把設定寫回去，回傳還原了幾個鍵；沒有備份檔回傳 -1。</summary>
        private static int RestorePrefs()
        {
            if (!File.Exists(BackupPath)) return -1;
            int count = 0;
            foreach (var line in File.ReadAllLines(BackupPath))
            {
                var parts = line.Split('\t');
                if (parts.Length < 3) continue;
                string key = Encoding.UTF8.GetString(Convert.FromBase64String(parts[1]));
                switch (parts[0])
                {
                    case "N": PlayerPrefs.DeleteKey(key); break;
                    case "I": PlayerPrefs.SetInt(key, int.Parse(parts[2])); break;
                    case "F": PlayerPrefs.SetFloat(key, float.Parse(parts[2], System.Globalization.CultureInfo.InvariantCulture)); break;
                    case "S": PlayerPrefs.SetString(key, Encoding.UTF8.GetString(Convert.FromBase64String(parts[2]))); break;
                    default: continue;
                }
                count++;
            }
            PlayerPrefs.Save();
            File.Delete(BackupPath);
            return count;
        }
    }
}
