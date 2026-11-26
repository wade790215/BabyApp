using System.Collections.Generic;
using System.IO;
using BabyApp.Core;
using BabyApp.Data;
using BabyApp.UI;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.Rendering.Universal;
using UnityEngine.UI;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem.UI;
#endif

namespace BabyApp.EditorTools
{
    /// <summary>
    /// 一鍵把整個 Main 場景與 DeckButton 預置物建出來並接好線。
    /// 手動在 Inspector 拉幾十個欄位很容易漏，交給程式做比較不會錯，
    /// 而且之後想改版面重跑一次就好。
    ///
    /// 視覺風格是「軟圓淡色」的幼兒 App：淡粉彩背景（可在設定換）、白色圓角邊、柔和陰影、
    /// 正方形格子按鈕、圓形圖示按鈕（不用文字，2～3 歲不認字）、每個畫面角落一隻蜂蜜小熊。
    ///
    /// 版面全部用錨點百分比，不用固定像素，iPad 和各種平板都不會有東西跑到畫面外。
    /// </summary>
    public static class BabyAppSceneBuilder
    {
        // 設計基準解析度，橫向平板
        private static readonly Vector2 Reference = new Vector2(1600f, 900f);

        private static readonly Color Ink = new Color32(0x3A, 0x3A, 0x5A, 0xFF);        // 柔和的深藍灰，所有文字與圖示
        private static readonly Color Frame = Color.white;                                // 白色圓角邊
        private static readonly Color Peach = new Color32(0xFF, 0x9F, 0x68, 0xFF);       // 長按進度環、錄音
        private static readonly Color CoverYellow = new Color32(0xFF, 0xE8, 0xA3, 0xFF); // 「？」蓋子
        private static readonly Color Lavender = new Color32(0xA5, 0x8C, 0xFF, 0xFF);    // 畫畫
        private static readonly Color Mint = new Color32(0x7E, 0xD9, 0xA8, 0xFF);        // 一般按鈕的面
        private static readonly Color Sky = new Color32(0x6F, 0xCB, 0xFF, 0xFF);         // 找一找
        private static readonly Color Sun = new Color32(0xFF, 0xD1, 0x66, 0xFF);         // 數數
        private static readonly Color Rose = new Color32(0xFF, 0x9E, 0xC4, 0xFF);        // 摸一摸
        private static readonly Color Lime = new Color32(0xB5, 0xE0, 0x6C, 0xFF);        // 餵小熊
        private static readonly Color Aqua = new Color32(0x6F, 0xD8, 0xD2, 0xFF);        // 換裝
        private static readonly Color Amber = new Color32(0xFF, 0xB3, 0x47, 0xFF);       // 工地（跟工程車主題同色）
        private static readonly Color Sand = new Color32(0xE3, 0xC0, 0x8D, 0xFF);        // 工地的地面
        private static readonly Color Orchid = new Color32(0xE6, 0x8F, 0xE0, 0xFF);      // 兒歌
        private static readonly Color Steel = new Color32(0x46, 0x52, 0x6B, 0xFF);       // 吊車的繩子（跟車圖的深色零件同色）
        private static readonly Color ShadowColor = new Color(0f, 0f, 0f, 0.16f);

        // 白邊寬度，卡片與按鈕共用，整體才像同一套
        private const float Border = 10f;

        private static Font _font;
        private static Sprite _rounded;
        private static Sprite _circle;
        private static readonly Dictionary<string, Sprite> Icons = new Dictionary<string, Sprite>();
        private static AudioClip _tapSfx;
        private static AudioClip _pageSfx;
        private static AudioClip _doorSfx;
        private static AudioClip _correctSfx;
        private static AudioClip _chewSfx;
        private static AudioClip _bloopSfx;
        private static AudioClip[] _melodies;

        public static void BuildScene() => BuildScene(confirm: true);

        /// <summary>
        /// confirm=false 是給 MCP（execute_code）用的：不跳任何對話框直接重建。
        /// 選單走 confirm=true，會先問要不要存目前場景、要不要覆蓋。Play 模式下兩種都不做。
        /// </summary>
        public static void BuildScene(bool confirm)
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode)
            {
                Debug.LogWarning("[BabyApp] Play 模式下不能重建場景，請先停止 Play。");
                return;
            }

            if (confirm)
            {
                if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;

                if (File.Exists(BabyAppPaths.MainScene) &&
                    !EditorUtility.DisplayDialog(
                        "重建場景",
                        BabyAppPaths.MainScene + " 已經存在，重建會覆蓋掉你在場景裡的手動調整。要繼續嗎？",
                        "重建", "取消"))
                {
                    return;
                }
            }

            _font = BabyAppFontSetup.EnsureFont();
            Icons.Clear();
            foreach (var name in new[] { "arrow", "house", "mic", "eraser", "picture", "gear", "magnifier", "count", "play", "cards", "paw", "match", "puzzle", "bowl", "hat", "digger", "note" })
            {
                Icons[name] = BabyAppUiSprites.EnsureIcon(name);
            }
            (_tapSfx, _pageSfx, _doorSfx, _correctSfx, _chewSfx, _bloopSfx) = BabyAppSfxGenerator.EnsureAll();
            // 兒歌：音符表有錯先講，再照它合成旋律（表沒變的檔不會重做）
            foreach (var error in SongBook.Validate()) Debug.LogError("[BabyApp] 兒歌音符表：" + error);
            _melodies = BabyAppSongSynth.EnsureAll();
            // 大圓角底圖（程式畫的，九宮格），所有方塊共用；圓形也是程式畫的（內建的 Knob 太小、邊帶一圈灰，放大就糊）
            _rounded = BabyAppUiSprites.EnsureRoundRect();
            _circle = BabyAppUiSprites.EnsureCircle();
            BabyAppUiSprites.EnsureMascotPlaceholders();
            BabyAppUiSprites.EnsureOutfitArt();
            BabyAppUiSprites.EnsureSongArt();
            BabyAppUiSprites.EnsureAmbientArt();
            CheckOutfitBounds();

            Directory.CreateDirectory(BabyAppPaths.Scenes);
            Directory.CreateDirectory(BabyAppPaths.Prefabs);

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            CreateCamera();
            CreateEventSystem();

            var canvas = CreateCanvas();
            var safeRoot = CreateSafeRoot(canvas.transform, out var ambient);
            var home = CreateHomeScreen(safeRoot);
            var deckPick = CreateDeckPickScreen(safeRoot);
            var deck = CreateDeckScreen(safeRoot);
            var touch = CreateTouchScreen(safeRoot);
            var find = CreateFindScreen(safeRoot);
            var count = CreateCountScreen(safeRoot);
            var match = CreateMatchScreen(safeRoot);
            var puzzle = CreatePuzzleScreen(safeRoot);
            var paint = CreatePaintScreen(safeRoot);
            var feed = CreateFeedScreen(safeRoot);
            var dress = CreateDressScreen(safeRoot);
            var site = CreateSiteScreen(safeRoot);
            var songs = CreateSongScreen(safeRoot);
            var settings = CreateSettingsScreen(safeRoot);
            var familyEdit = CreateFamilyEditScreen(safeRoot);

            var deckButton = BuildDeckButtonPrefab();
            Wire(deckPick, ("buttonPrefab", deckButton));

            CreateAppRoot(home, deckPick, deck, touch, find, count, match, puzzle, paint, feed, dress, site, songs, settings, familyEdit);
            CreateAmbientZones(ambient, home, touch, feed, dress, songs);

            deckPick.gameObject.SetActive(false);
            deck.gameObject.SetActive(false);
            touch.gameObject.SetActive(false);
            find.gameObject.SetActive(false);
            count.gameObject.SetActive(false);
            match.gameObject.SetActive(false);
            puzzle.gameObject.SetActive(false);
            paint.gameObject.SetActive(false);
            feed.gameObject.SetActive(false);
            dress.gameObject.SetActive(false);
            site.gameObject.SetActive(false);
            songs.gameObject.SetActive(false);
            settings.gameObject.SetActive(false);
            familyEdit.gameObject.SetActive(false);

            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene, BabyAppPaths.MainScene);

            RegisterSceneInBuildSettings();

            Debug.Log("[BabyApp] 場景建好了：" + BabyAppPaths.MainScene + "。按 Play 就能試玩。");
        }

        // ---------- 場景骨架 ----------

        private static void CreateCamera()
        {
            var go = new GameObject("Main Camera");
            var cam = go.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = AppSettings.BackgroundColor;
            cam.orthographic = true;
            cam.cullingMask = 0; // 畫面全是 UI Overlay，相機不用畫任何東西
            go.AddComponent<UniversalAdditionalCameraData>();
            // 用選單建相機會自動附耳朵，用程式建不會；沒有 AudioListener 整個 App 都是無聲的
            go.AddComponent<AudioListener>();
            go.tag = "MainCamera";
        }

        private static void CreateEventSystem()
        {
            var go = new GameObject("EventSystem");
            go.AddComponent<EventSystem>();
#if ENABLE_INPUT_SYSTEM
            var module = go.AddComponent<InputSystemUIInputModule>();
            // 用 AddComponent 加上去不會自己帶預設操作設定，沒接的話整個畫面都點不動。
            // AssignDefaultActions 把 DefaultInputActions 存在 static 欄位裡重複用，但它的 asset 是記憶體裡的
            // ScriptableObject，上一次 BuildScene 的 NewScene 會把它一起毀掉；同一次 domain reload 內第二次重建
            // 就會丟「must be part of an InputActionAsset」。所以先把壞掉的快取清掉再叫。
            var cacheField = typeof(InputSystemUIInputModule).GetField("defaultActions",
                System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic);
            if (cacheField?.GetValue(null) is UnityEngine.InputSystem.DefaultInputActions cached && cached.asset == null)
            {
                cacheField.SetValue(null, null);
            }
            module.AssignDefaultActions();
#else
            go.AddComponent<StandaloneInputModule>();
#endif
        }

        private static Canvas CreateCanvas()
        {
            var go = new GameObject("UICanvas", typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            var canvas = go.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;

            var scaler = go.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = Reference;
            scaler.screenMatchMode = CanvasScaler.ScreenMatchMode.MatchWidthOrHeight;
            // 0.5 讓版面在細長手機與方正平板上都不會被切掉
            scaler.matchWidthOrHeight = 0.5f;

            return canvas;
        }

        private static void CreateAppRoot(HomeScreen home, DeckPickScreen deckPick, DeckScreen deck, TouchScreen touch,
            FindScreen find, CountScreen count, MatchScreen match, PuzzleScreen puzzle, PaintScreen paint, FeedScreen feed,
            DressScreen dress, SiteScreen site, SongScreen songs, SettingsScreen settings, FamilyEditScreen familyEdit)
        {
            var go = new GameObject("AppRoot");
            var voiceSource = go.AddComponent<AudioSource>();
            var sfxSource = go.AddComponent<AudioSource>();
            var songSource = go.AddComponent<AudioSource>(); // 兒歌自己一軌，見 VoiceService
            voiceSource.playOnAwake = sfxSource.playOnAwake = songSource.playOnAwake = false;

            var voice = go.AddComponent<VoiceService>();
            Wire(voice,
                ("voiceSource", voiceSource),
                ("sfxSource", sfxSource),
                ("songSource", songSource),
                ("tapSfx", _tapSfx),
                ("pageSfx", _pageSfx),
                ("doorSfx", _doorSfx),
                ("correctSfx", _correctSfx),
                ("chewSfx", _chewSfx),
                ("bloopSfx", _bloopSfx));

            go.AddComponent<VoiceRecorder>();

            // 小熊說的話：從 Audio/Prompts 接上，缺的就是 null（那句會被跳過）
            var prompts = go.AddComponent<PromptLibrary>();
            Wire(prompts,
                ("whereZh", Prompt("prompt_where")),
                ("whoseSoundZh", Prompt("prompt_whose_sound")),
                ("correctZh", Prompt("prompt_correct")),
                ("tryAgainZh", Prompt("prompt_try_again")),
                ("allCountedZh", Prompt("prompt_all_counted")),
                ("hereZh", Prompt("prompt_here")),
                ("yummyZh", Prompt("prompt_yummy")),
                ("sameZh", Prompt("prompt_same")),
                ("comeOnZh", Prompt("prompt_come_on")),
                ("doneZh", Prompt("prompt_done")),
                ("fullZh", Prompt("prompt_full")),
                ("prettyZh", Prompt("prompt_pretty")),
                ("whereEn", Prompt("prompt_where_en")),
                ("whoseSoundEn", Prompt("prompt_whose_sound_en")),
                ("correctEn", Prompt("prompt_correct_en")),
                ("tryAgainEn", Prompt("prompt_try_again_en")),
                ("allCountedEn", Prompt("prompt_all_counted_en")),
                ("hereEn", Prompt("prompt_here_en")),
                ("yummyEn", Prompt("prompt_yummy_en")),
                ("sameEn", Prompt("prompt_same_en")),
                ("comeOnEn", Prompt("prompt_come_on_en")),
                ("doneEn", Prompt("prompt_done_en")),
                ("fullEn", Prompt("prompt_full_en")),
                ("prettyEn", Prompt("prompt_pretty_en")));
            WireArray(prompts, "numbersZh", Prompt("num_1"), Prompt("num_2"), Prompt("num_3"), Prompt("num_4"), Prompt("num_5"));
            WireArray(prompts, "numbersEn", Prompt("num_1_en"), Prompt("num_2_en"), Prompt("num_3_en"), Prompt("num_4_en"), Prompt("num_5_en"));

            // 家人相片卡：固定四格沒錄稱呼時的預設語音（跟小熊台詞同一套聲音）
            var family = go.AddComponent<FamilyLibrary>();
            WireArray(family, "fallbackZh", Prompt("family_dad"), Prompt("family_mom"), Prompt("family_grandpa"), Prompt("family_grandma"));
            WireArray(family, "fallbackEn", Prompt("family_dad_en"), Prompt("family_mom_en"), Prompt("family_grandpa_en"), Prompt("family_grandma_en"));

            var root = go.AddComponent<AppRoot>();
            Wire(root,
                ("homeScreen", home),
                ("deckPickScreen", deckPick),
                ("deckScreen", deck),
                ("touchScreen", touch),
                ("findScreen", find),
                ("countScreen", count),
                ("matchScreen", match),
                ("puzzleScreen", puzzle),
                ("paintScreen", paint),
                ("feedScreen", feed),
                ("dressScreen", dress),
                ("siteScreen", site),
                ("songScreen", songs),
                ("settingsScreen", settings),
                ("familyEditScreen", familyEdit));
        }

        private static AudioClip Prompt(string name)
        {
            // edge-tts 出的是 mp3、SAPI 出的是 wav，兩種都接受
            AudioClip clip = null;
            foreach (var ext in new[] { ".wav", ".mp3", ".ogg" })
            {
                clip = AssetDatabase.LoadAssetAtPath<AudioClip>(BabyAppPaths.PromptAudio + "/" + name + ext);
                if (clip != null) break;
            }
            if (clip == null) Debug.LogWarning("[BabyApp] 找不到提示語音 " + name + "，請跑 python tools/make-voices-azure.py --prompts --only " + name + "。");
            return clip;
        }

        // ---------- 首頁 ----------

        private static HomeScreen CreateHomeScreen(Transform parent)
        {
            var screen = CreateScreen("HomeScreen", parent);
            var home = screen.gameObject.AddComponent<HomeScreen>();

            // 首頁不放標題：小孩不認字，空間留給格子
            // 十一個大格自動排 4×3：卡片、摸一摸、找一找、數數、配對、拼圖、畫畫、餵小熊、換裝、工地、兒歌。主題選擇在「卡片」裡面
            // 第三排已經三格，剩下的位置站著小熊：第 12 格在 iPad 上會撞到牠，所以首頁滿了，再加玩法要先分層
            // 新玩法一律接在最後面：小孩已經記住前面幾格的位置，不要打亂
            var grid = CreateChild("TileGrid", screen);
            Anchor(grid, new Vector2(0.06f, 0.05f), new Vector2(0.94f, 0.9f));
            grid.gameObject.AddComponent<GridLayoutGroup>();
            grid.gameObject.AddComponent<ResponsiveGrid>();

            var cardsButton = CreateFeatureTile("CardsButton", grid, "cards", "cards", Peach);
            var touchButton = CreateFeatureTile("TouchButton", grid, "paw", "touch", Rose);
            var findButton = CreateFeatureTile("FindButton", grid, "magnifier", "find", Sky);
            var countButton = CreateFeatureTile("CountButton", grid, "count", "count", Sun);
            var matchButton = CreateFeatureTile("MatchButton", grid, "match", "match", Mint);
            var puzzleButton = CreateFeatureTile("PuzzleButton", grid, "puzzle", "puzzle", CoverYellow);
            var paintButton = CreatePaintButton(grid);
            var feedButton = CreateFeatureTile("FeedButton", grid, "bowl", "feed", Lime);
            var dressButton = CreateFeatureTile("DressButton", grid, "hat", "dress", Aqua);
            var siteButton = CreateFeatureTile("SiteButton", grid, "digger", "site", Amber);
            var songsButton = CreateFeatureTile("SongsButton", grid, "note", "songs", Orchid);

            var (settingsButton, _) = CreateHoldButton("SettingsButton", screen, "gear", Mint,
                new Vector2(1f, 1f), new Vector2(-90f, -90f), 130f);
            // 小熊放右下角：九格排成 4×3 之後，iPad（4:3）上格子會長到左上角，原本放那裡的小熊會蓋住「卡片」格；
            // 第三排右邊還空著，牠站那裡不擋任何一格。第三排排滿之前都可以放這裡。
            var (mascot, _) = CreateMascot(screen, new Vector2(1f, 0f), new Vector2(-130f, 120f), 190f);

            Wire(home,
                ("cardsButton", cardsButton),
                ("touchButton", touchButton),
                ("findButton", findButton),
                ("countButton", countButton),
                ("matchButton", matchButton),
                ("puzzleButton", puzzleButton),
                ("paintButton", paintButton),
                ("feedButton", feedButton),
                ("dressButton", dressButton),
                ("siteButton", siteButton),
                ("songsButton", songsButton),
                ("settingsButton", settingsButton),
                ("mascot", mascot));
            return home;
        }

        // ---------- 選主題 ----------

        private static DeckPickScreen CreateDeckPickScreen(Transform parent)
        {
            var screen = CreateScreen("DeckPickScreen", parent);
            var pick = screen.gameObject.AddComponent<DeckPickScreen>();

            var grid = CreateChild("DeckGrid", screen);
            Anchor(grid, new Vector2(0.06f, 0.05f), new Vector2(0.94f, 0.9f));
            grid.gameObject.AddComponent<GridLayoutGroup>();
            grid.gameObject.AddComponent<ResponsiveGrid>();

            var (home, _) = CreateHomeButton(screen);
            var (mascot, _) = CreateMascot(screen, new Vector2(0f, 1f), new Vector2(130f, -100f), 190f);

            Wire(pick,
                ("buttonContainer", grid),
                ("homeButton", home),
                ("mascot", mascot));
            return pick;
        }

        private static DeckButton BuildDeckButtonPrefab()
        {
            var (root, _, fill) = CreateTile("DeckButton", null, new Vector2(400f, 400f), Lavender);

            var button = root.gameObject.AddComponent<Button>();
            button.targetGraphic = fill;
            // 顏色由主題色決定，按下的回饋交給 Pulse 的彈跳，別讓內建變色蓋掉主題色
            button.transition = Selectable.Transition.None;

            var pulse = root.gameObject.AddComponent<Pulse>();
            var deckButton = root.gameObject.AddComponent<DeckButton>();

            var cover = CreateImage("Cover", root, null, Color.white);
            cover.preserveAspect = true;
            Anchor(cover.rectTransform, new Vector2(0.14f, 0.3f), new Vector2(0.86f, 0.92f));

            var (label, labelGroup) = CreateTileLabel(root, "主題");
            AddLabelToggle(root, labelGroup, cover.rectTransform,
                new Vector2(0.14f, 0.3f), new Vector2(0.86f, 0.92f),
                new Vector2(0.1f, 0.1f), new Vector2(0.9f, 0.9f));

            Wire(deckButton,
                ("cover", cover),
                ("panel", fill),
                ("label", label),
                ("button", button),
                ("pulse", pulse));

            var prefab = PrefabUtility.SaveAsPrefabAsset(root.gameObject, BabyAppPaths.DeckButtonPrefab);
            Object.DestroyImmediate(root.gameObject);

            return prefab.GetComponent<DeckButton>();
        }

        /// <summary>
        /// 首頁的功能格：一個大圖示加名稱（名稱預設藏起來，設定裡打開才顯示）。
        /// 有 Art/UI/tile_{name}.png（AI 畫的彩色小圖，例如拿放大鏡的小熊）就用它、不染色；沒有就用程式畫的深色剪影。
        /// </summary>
        private static Button CreateFeatureTile(string name, Transform parent, string iconName, string labelKey, Color color)
        {
            var (root, _, fill) = CreateTile(name, parent, new Vector2(400f, 400f), color);

            var button = root.gameObject.AddComponent<Button>();
            button.targetGraphic = fill;
            button.transition = Selectable.Transition.None;
            root.gameObject.AddComponent<Pulse>();

            var art = AssetDatabase.LoadAssetAtPath<Sprite>(BabyAppPaths.UiArt + "/tile_" + labelKey + ".png");
            var icon = CreateImage("Icon", root, art != null ? art : Icon(iconName), art != null ? Color.white : Ink);
            icon.preserveAspect = true;
            icon.raycastTarget = false;
            var withMin = new Vector2(0.25f, 0.36f);
            var withMax = new Vector2(0.75f, 0.88f);
            Anchor(icon.rectTransform, withMin, withMax);

            var (label, labelGroup) = CreateTileLabel(root, Strings.Get(labelKey), 40);
            Localize(label, labelKey);
            AddLabelToggle(root, labelGroup, icon.rectTransform, withMin, withMax,
                art != null ? new Vector2(0.1f, 0.1f) : new Vector2(0.2f, 0.2f),
                art != null ? new Vector2(0.9f, 0.9f) : new Vector2(0.8f, 0.8f));
            return button;
        }

        /// <summary>首頁的「畫畫」格：薰衣草紫，上面三顆顏料點。</summary>
        private static Button CreatePaintButton(Transform parent)
        {
            var (root, _, fill) = CreateTile("PaintButton", parent, new Vector2(400f, 400f), Lavender);

            var button = root.gameObject.AddComponent<Button>();
            button.targetGraphic = fill;
            button.transition = Selectable.Transition.None;
            root.gameObject.AddComponent<Pulse>();

            // 三顆點放在一個容器裡，文字藏起來時整個容器往中間移
            var dotsRt = CreateChild("Dots", root);
            var withMin = new Vector2(0f, 0.3f);
            var withMax = new Vector2(1f, 0.92f);
            Anchor(dotsRt, withMin, withMax);

            var dots = new[] { PaintScreen.DefaultPalette[0], PaintScreen.DefaultPalette[5], PaintScreen.DefaultPalette[12] };
            for (int i = 0; i < dots.Length; i++)
            {
                float x = 0.22f + 0.28f * i;
                var ring = CreateImage("DotRing" + i, dotsRt, _circle, Frame);
                ring.raycastTarget = false;
                ring.preserveAspect = true;
                Anchor(ring.rectTransform, new Vector2(x - 0.12f, 0.3f), new Vector2(x + 0.12f, 0.7f));

                var dot = CreateImage("Dot" + i, dotsRt, _circle, dots[i]);
                dot.raycastTarget = false;
                dot.preserveAspect = true;
                Anchor(dot.rectTransform, new Vector2(x - 0.1f, 0.33f), new Vector2(x + 0.1f, 0.67f));
            }

            var (label, labelGroup) = CreateTileLabel(root, Strings.Get("paint"), 40);
            Localize(label, "paint");
            AddLabelToggle(root, labelGroup, dotsRt, withMin, withMax, new Vector2(0f, 0.1f), new Vector2(1f, 0.9f));
            return button;
        }

        /// <summary>
        /// 格子下方的名稱：白色小圓角底、深色字，字會依格子大小自動縮放。
        /// 兩個都包在一個 LabelGroup 裡，方便整塊藏起來。回傳 (文字, 整塊)。
        /// </summary>
        private static (Text, GameObject) CreateTileLabel(Transform tile, string text, int maxSize = 64)
        {
            var group = CreateChild("LabelGroup", tile);
            Stretch(group);

            var pill = CreateImage("LabelPill", group, _rounded, new Color(1f, 1f, 1f, 0.85f));
            pill.type = Image.Type.Sliced;
            pill.raycastTarget = false;
            Anchor(pill.rectTransform, new Vector2(0.1f, 0.06f), new Vector2(0.9f, 0.26f));

            // maxSize 不能超過標籤框的高（格子邊長的 18%）：Best Fit 只會為寬度縮字，字比框高就會撐出白底。
            // 所以小格子（首頁九格約 231、換裝的配件格約 200）要傳比較小的 maxSize。
            var label = CreateText("Label", group, text, maxSize, Ink);
            Anchor(label.rectTransform, new Vector2(0.12f, 0.07f), new Vector2(0.88f, 0.25f));
            label.resizeTextForBestFit = true;
            label.resizeTextMinSize = Mathf.Min(18, maxSize);
            label.resizeTextMaxSize = maxSize;
            // 要設成 Wrap，Best Fit 才會在寬度放不下時縮字；Overflow 的話字會直接撐出格子（「太陽眼鏡」「餵小熊」踩過）
            label.horizontalOverflow = HorizontalWrapMode.Wrap;
            return (label, group.gameObject);
        }

        /// <summary>文字只給家長看：接上 TileLabelToggle，設定關著時整塊藏起來、圖長滿格子。</summary>
        private static void AddLabelToggle(RectTransform tile, GameObject labelGroup, RectTransform content,
            Vector2 withMin, Vector2 withMax, Vector2 noMin, Vector2 noMax)
        {
            var toggle = tile.gameObject.AddComponent<TileLabelToggle>();
            toggle.Configure(labelGroup, content, withMin, withMax, noMin, noMax);
            // Configure 只是改記憶體裡的值，要寫回序列化欄位場景才存得住
            EditorUtility.SetDirty(toggle);
        }

        // ---------- 卡片畫面 ----------

        private static DeckScreen CreateDeckScreen(Transform parent)
        {
            var screen = CreateScreen("DeckScreen", parent);
            var deck = screen.gameObject.AddComponent<DeckScreen>();

            var (cardView, dragger) = CreateCardPanel(screen);
            var (previous, previousFace) = CreateArrowButton("PreviousButton", screen, left: true);
            var (next, nextFace) = CreateArrowButton("NextButton", screen, left: false);
            var (homeButton, homeFace) = CreateHomeButton(screen);
            var record = CreateRecordButton(screen);
            var (autoplay, autoplayFace, _) = CreateRoundButtonBase("AutoplayButton", screen, Mint,
                new Vector2(0f, 0f), new Vector2(250f, 100f), 120f);
            AddIcon(autoplay.transform, "play", 0.5f);
            var (mascot, _) = CreateMascot(screen, new Vector2(0f, 1f), new Vector2(130f, -100f), 190f);

            Wire(deck,
                ("cardView", cardView),
                ("dragger", dragger),
                ("previousButton", previous),
                ("nextButton", next),
                ("homeButton", homeButton),
                ("recordButton", record),
                ("autoplayButton", autoplay),
                ("autoplayFace", autoplayFace),
                ("mascot", mascot));
            WireArray(deck, "themedAccents", previousFace, nextFace, homeFace);

            return deck;
        }

        /// <summary>
        /// 外層 CardHolder 負責被拖著走（DraggableCard），裡層 CardPanel 負責彈跳（TapReaction），
        /// 兩個動畫動不同的物件才不會互相蓋掉。
        /// </summary>
        private static (CardView, DraggableCard) CreateCardPanel(Transform parent)
        {
            // 高度跟著螢幕走，寬度固定 900；在最窄的 4:3 平板上兩邊還留得下箭頭
            var holder = CreateChild("CardHolder", parent);
            holder.anchorMin = new Vector2(0.5f, 0.1f);
            holder.anchorMax = new Vector2(0.5f, 0.93f);
            holder.pivot = new Vector2(0.5f, 0.5f);
            holder.sizeDelta = new Vector2(900f, 0f);
            holder.anchoredPosition = Vector2.zero;
            var dragger = holder.gameObject.AddComponent<DraggableCard>();

            var (root, _, fill) = CreateTile("CardPanel", holder, Vector2.zero, Color.white);
            Inset(root, 0f);

            var tap = root.gameObject.AddComponent<Button>();
            tap.targetGraphic = fill;
            tap.transition = Selectable.Transition.None;

            var reaction = root.gameObject.AddComponent<TapReaction>();

            var cardView = root.gameObject.AddComponent<CardView>();

            var image = CreateImage("CardImage", root, null, Color.white);
            image.preserveAspect = true;
            Anchor(image.rectTransform, new Vector2(0.08f, 0.3f), new Vector2(0.92f, 0.96f));

            var label = CreateText("NameLabel", root, "名稱", 130, Ink);
            Anchor(label.rectTransform, new Vector2(0.05f, 0.03f), new Vector2(0.95f, 0.28f));
            label.resizeTextForBestFit = true;
            label.resizeTextMinSize = 40;
            label.resizeTextMaxSize = 130;

            // 蓋子最後建，才會畫在圖的上面
            var door = CreateCover(root);

            Wire(cardView,
                ("image", image),
                ("fill", fill),
                ("nameLabel", label),
                ("tapTarget", tap),
                ("door", door),
                ("reaction", reaction));

            return (cardView, dragger);
        }

        /// <summary>蓋在卡片上的淡黃蓋子，中間一個大大的「？」。點了縮小淡出。</summary>
        private static CardDoor CreateCover(Transform parent)
        {
            var coverRt = CreateChild("Cover", parent);
            Inset(coverRt, Border);
            var group = coverRt.gameObject.AddComponent<CanvasGroup>();
            group.blocksRaycasts = false; // 點擊穿過去給卡片的 Button，由 DeckScreen 決定要開蓋子
            var door = coverRt.gameObject.AddComponent<CardDoor>();

            var face = coverRt.gameObject.AddComponent<Image>();
            face.sprite = _rounded;
            face.type = Image.Type.Sliced;
            face.color = CoverYellow;
            face.raycastTarget = false;

            var mark = CreateText("Mark", coverRt, "？", 260, Ink);
            Anchor(mark.rectTransform, new Vector2(0.2f, 0.2f), new Vector2(0.8f, 0.8f));
            mark.resizeTextForBestFit = true;
            mark.resizeTextMinSize = 80;
            mark.resizeTextMaxSize = 260;

            Wire(door, ("cover", coverRt), ("group", group));
            return door;
        }

        /// <summary>圓形的換頁按鈕：白邊、主題色的面、深色箭頭。回傳面的 Image 讓主題色能套上。</summary>
        private static (Button, Image) CreateArrowButton(string name, Transform parent, bool left)
        {
            var anchor = left ? new Vector2(0f, 0.5f) : new Vector2(1f, 0.5f);
            var (button, face, rt) = CreateRoundButtonBase(name, parent, Mint, anchor,
                new Vector2(left ? 110f : -110f, 0f), 170f);

            var arrow = AddIcon(rt, "arrow", 0.45f);
            if (left) arrow.rectTransform.localRotation = Quaternion.Euler(0f, 0f, 180f);

            return (button, face);
        }

        private static (HoldButton, Image) CreateHomeButton(Transform parent)
        {
            return CreateHoldButton("HomeButton", parent, "house", Mint,
                new Vector2(1f, 1f), new Vector2(-100f, -100f), 150f);
        }

        /// <summary>要按住才觸發的圓形按鈕：外圈桃色進度環、白邊、彩色面、一個圖示。</summary>
        private static (HoldButton, Image) CreateHoldButton(string name, Transform parent, string iconName,
            Color faceColor, Vector2 anchor, Vector2 position, float size)
        {
            var rt = CreateChild(name, parent);
            Place(rt, anchor, anchor, position, new Vector2(size, size));

            // 整塊都要能按到，所以根物件自己也放一張全透明的圖當接收範圍
            var hitArea = rt.gameObject.AddComponent<Image>();
            hitArea.color = new Color(0f, 0f, 0f, 0f);

            var hold = rt.gameObject.AddComponent<HoldButton>();

            // 按住的進度是最外圈那一圈（寬 band）：先浮出一圈淡淡的白色軌道，色帶從正上方順時針長出來。
            // 色帶是一整個圓用扇形填滿，中間被白邊蓋住，所以露出來的只有外圈；扇形的兩頭是平的，
            // 起點蓋一個同色的小圓、最前面蓋一顆白色的小珠子，看起來就是圓頭的（HoldButton 會帶著珠子繞）
            const float band = 11f;
            var center = new Vector2(0.5f, 0.5f);

            var track = CreateImage("Track", rt, _circle, new Color(1f, 1f, 1f, 0f));
            track.raycastTarget = false;
            Place(track.rectTransform, center, center, Vector2.zero, new Vector2(size, size));

            var ring = CreateImage("Ring", rt, _circle, Peach);
            ring.type = Image.Type.Filled;
            ring.fillMethod = Image.FillMethod.Radial360;
            ring.fillOrigin = (int)Image.Origin360.Top;
            ring.fillClockwise = true;
            ring.fillAmount = 0f;
            ring.raycastTarget = false;
            Place(ring.rectTransform, center, center, Vector2.zero, new Vector2(size, size));

            var startCap = CreateImage("StartCap", rt, _circle, Peach);
            startCap.raycastTarget = false;
            startCap.enabled = false;
            Place(startCap.rectTransform, center, center, new Vector2(0f, (size - band) * 0.5f), new Vector2(band, band));

            float inner = size - band * 2f;
            var border = CreateImage("Border", rt, _circle, Frame);
            border.raycastTarget = false;
            AddShadow(border.gameObject);
            Place(border.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(inner, inner));

            var face = CreateImage("Face", rt, _circle, faceColor);
            face.raycastTarget = false;
            Place(face.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(inner - Border * 2f, inner - Border * 2f));

            AddIcon(rt, iconName, 0.42f);

            // 小珠子最後建，疊在最上面：比那一圈寬一點，像一顆珠子沿著軌道滾
            var tipCap = CreateImage("TipCap", rt, _circle, Color.white);
            tipCap.raycastTarget = false;
            tipCap.enabled = false;
            AddShadow(tipCap.gameObject);
            tipCap.GetComponent<Shadow>().effectDistance = new Vector2(0f, -2f);
            Place(tipCap.rectTransform, center, center, new Vector2(0f, (size - band) * 0.5f), new Vector2(band + 6f, band + 6f));

            Wire(hold, ("progressRing", ring), ("track", track), ("startCap", startCap), ("tipCap", tipCap));
            return (hold, face);
        }

        /// <summary>普通一點就觸發的圓形按鈕，中間一個圖示。</summary>
        private static Button CreateRoundButton(string name, Transform parent, string iconName, Color faceColor,
            Vector2 anchor, Vector2 position, float size)
        {
            var (button, _, rt) = CreateRoundButtonBase(name, parent, faceColor, anchor, position, size);
            AddIcon(rt, iconName, 0.46f);
            return button;
        }

        /// <summary>圓形按鈕的底：白邊 + 陰影 + 彩色面。回傳 (按鈕, 面, 根物件)。</summary>
        private static (Button, Image, RectTransform) CreateRoundButtonBase(string name, Transform parent,
            Color faceColor, Vector2 anchor, Vector2 position, float size)
        {
            var rt = CreateChild(name, parent);
            Place(rt, anchor, anchor, position, new Vector2(size, size));

            var border = rt.gameObject.AddComponent<Image>();
            border.sprite = _circle;
            border.color = Frame;
            AddShadow(rt.gameObject);

            var button = rt.gameObject.AddComponent<Button>();
            button.targetGraphic = border;
            button.transition = Selectable.Transition.None;
            rt.gameObject.AddComponent<Pulse>();

            var face = CreateImage("Face", rt, _circle, faceColor);
            face.raycastTarget = false;
            Place(face.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(size - Border * 2f, size - Border * 2f));

            return (button, face, rt);
        }

        /// <summary>左下角的錄音鈕：按住錄、放開存。外圈跟著錄音長度長出來，錄的時候面變紅。</summary>
        private static RecordButton CreateRecordButton(Transform parent)
        {
            // 卡片頁左下角那顆，位置與大小維持原樣
            return CreateRecordButton(parent, new Vector2(0f, 0f), new Vector2(100f, 100f), 150f);
        }

        /// <summary>同一顆錄音鈕，但位置與大小由呼叫端決定（家長頁每格一顆）。</summary>
        private static RecordButton CreateRecordButton(Transform parent, Vector2 anchor, Vector2 position, float size)
        {
            var rt = CreateChild("RecordButton", parent);
            Place(rt, anchor, anchor, position, new Vector2(size, size));

            var hitArea = rt.gameObject.AddComponent<Image>();
            hitArea.color = new Color(0f, 0f, 0f, 0f);

            var record = rt.gameObject.AddComponent<RecordButton>();

            var ring = CreateImage("Ring", rt, _circle, new Color32(0xFF, 0x3B, 0x30, 0xFF));
            ring.type = Image.Type.Filled;
            ring.fillMethod = Image.FillMethod.Radial360;
            ring.fillOrigin = (int)Image.Origin360.Top;
            ring.fillClockwise = true;
            ring.fillAmount = 0f;
            ring.raycastTarget = false;
            Place(ring.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(size, size));

            float inner = size - 22f;
            var border = CreateImage("Border", rt, _circle, Frame);
            border.raycastTarget = false;
            AddShadow(border.gameObject);
            Place(border.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(inner, inner));

            var face = CreateImage("Face", rt, _circle, Peach);
            face.raycastTarget = false;
            Place(face.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(inner - Border * 2f, inner - Border * 2f));

            AddIcon(rt, "mic", 0.42f);

            Wire(record, ("progressRing", ring), ("face", face));
            return record;
        }

        // ---------- 摸一摸 ----------

        private static TouchScreen CreateTouchScreen(Transform parent)
        {
            var screen = CreateScreen("TouchScreen", parent);
            var touch = screen.gameObject.AddComponent<TouchScreen>();

            // 六格正方形自動排 3×2，底下留一條給小熊
            var field = CreateChild("Field", screen);
            Anchor(field, new Vector2(0.05f, 0.24f), new Vector2(0.95f, 0.96f));
            field.gameObject.AddComponent<GridLayoutGroup>();
            field.gameObject.AddComponent<ResponsiveGrid>();

            var (cell, _, cellFill) = CreateTile("ItemTemplate", field, new Vector2(300f, 300f), Color.white);
            var cellButton = cell.gameObject.AddComponent<Button>();
            cellButton.targetGraphic = cellFill;
            cellButton.transition = Selectable.Transition.None;
            cell.gameObject.AddComponent<Pulse>();
            var thumb = CreateImage("Thumb", cell, null, Color.white);
            thumb.preserveAspect = true;
            thumb.raycastTarget = false;
            Inset(thumb.rectTransform, 24f);
            cell.gameObject.SetActive(false);

            var (home, _) = CreateHomeButton(screen);
            var (mascot, mascotHandle) = CreateMascot(screen, new Vector2(0.5f, 0f), new Vector2(0f, 100f), 190f);

            Wire(touch,
                ("mascot", mascot),
                ("mascotHandle", mascotHandle),
                ("homeButton", home),
                ("field", field),
                ("itemTemplate", cellButton));
            return touch;
        }

        // ---------- 找一找 ----------

        private static FindScreen CreateFindScreen(Transform parent)
        {
            var screen = CreateScreen("FindScreen", parent);
            var find = screen.gameObject.AddComponent<FindScreen>();

            var tiles = new RectTransform[2];
            var images = new Image[2];
            var fills = new Image[2];
            var buttons = new Button[2];
            var pulses = new Pulse[2];
            for (int i = 0; i < 2; i++)
            {
                var (root, _, fill) = CreateTile("Choice" + i, screen, Vector2.zero, Color.white);
                Anchor(root, new Vector2(i == 0 ? 0.07f : 0.53f, 0.24f), new Vector2(i == 0 ? 0.47f : 0.93f, 0.9f));

                var button = root.gameObject.AddComponent<Button>();
                button.targetGraphic = fill;
                button.transition = Selectable.Transition.None;
                var pulse = root.gameObject.AddComponent<Pulse>();

                var thumb = CreateImage("Thumb", root, null, Color.white);
                thumb.preserveAspect = true;
                thumb.raycastTarget = false;
                Inset(thumb.rectTransform, 34f);

                tiles[i] = root; images[i] = thumb; fills[i] = fill; buttons[i] = button; pulses[i] = pulse;
            }

            var (home, _) = CreateHomeButton(screen);
            var (mascot, mascotHandle) = CreateMascot(screen, new Vector2(0.5f, 0f), new Vector2(0f, 100f), 190f);

            Wire(find, ("mascot", mascot), ("mascotHandle", mascotHandle), ("homeButton", home));
            WireArray(find, "choiceTiles", tiles);
            WireArray(find, "choiceImages", images);
            WireArray(find, "choiceFills", fills);
            WireArray(find, "choiceButtons", buttons);
            WireArray(find, "choicePulses", pulses);
            return find;
        }

        // ---------- 數數 ----------

        private static CountScreen CreateCountScreen(Transform parent)
        {
            var screen = CreateScreen("CountScreen", parent);
            var count = screen.gameObject.AddComponent<CountScreen>();

            var number = CreateText("NumberLabel", screen, "", 170, Ink, shadowed: true);
            Anchor(number.rectTransform, new Vector2(0.3f, 0.8f), new Vector2(0.7f, 0.98f));

            var field = CreateChild("Field", screen);
            Anchor(field, new Vector2(0.06f, 0.26f), new Vector2(0.94f, 0.8f));

            // 樣板：白色格、一張圖，關著；CountScreen 每一題複製幾個出來
            var (cell, _, cellFill) = CreateTile("ItemTemplate", field, new Vector2(200f, 200f), Color.white);
            var cellButton = cell.gameObject.AddComponent<Button>();
            cellButton.targetGraphic = cellFill;
            cellButton.transition = Selectable.Transition.None;
            cell.gameObject.AddComponent<Pulse>();
            var thumb = CreateImage("Thumb", cell, null, Color.white);
            thumb.preserveAspect = true;
            thumb.raycastTarget = false;
            Inset(thumb.rectTransform, 18f);
            cell.gameObject.SetActive(false);

            var (home, _) = CreateHomeButton(screen);
            var (mascot, mascotHandle) = CreateMascot(screen, new Vector2(0.5f, 0f), new Vector2(0f, 100f), 190f);

            Wire(count,
                ("mascot", mascot),
                ("mascotHandle", mascotHandle),
                ("homeButton", home),
                ("field", field),
                ("itemTemplate", cellButton),
                ("numberLabel", number));
            return count;
        }

        // ---------- 餵小熊 ----------

        /// <summary>
        /// 餵小熊：左邊一隻大小熊（是目標，不能拖走），右邊三個盤子排成弧形，中間那個最靠近小熊。
        /// 建立順序就是疊放順序：小熊 → 盤子 → Field（食物在這層，蓋在小熊上面）→ 回首頁鈕。
        /// </summary>
        private static FeedScreen CreateFeedScreen(Transform parent)
        {
            var screen = CreateScreen("FeedScreen", parent);
            var feed = screen.gameObject.AddComponent<FeedScreen>();

            var (mascot, handle) = CreateMascot(screen, new Vector2(0.5f, 0.5f), Vector2.zero, 190f);
            var mascotRt = (RectTransform)mascot.transform;
            Anchor(mascotRt, new Vector2(0.06f, 0.08f), new Vector2(0.50f, 0.92f));
            Object.DestroyImmediate(handle); // 這頁的小熊是餵食的目標，被拖走就沒地方餵了
            var mascotButton = mascot.gameObject.AddComponent<Button>();
            mascotButton.targetGraphic = mascot.GetComponent<Image>();
            mascotButton.transition = Selectable.Transition.None;

            var slotAnchors = new[]
            {
                (new Vector2(0.62f, 0.68f), new Vector2(0.84f, 0.94f)),
                (new Vector2(0.56f, 0.37f), new Vector2(0.78f, 0.63f)),
                (new Vector2(0.62f, 0.06f), new Vector2(0.84f, 0.32f))
            };
            var slots = new RectTransform[slotAnchors.Length];
            for (int i = 0; i < slots.Length; i++)
            {
                slots[i] = CreateChild("Slot" + i, screen);
                Anchor(slots[i], slotAnchors[i].Item1, slotAnchors[i].Item2);

                var plate = CreateImage("Plate", slots[i], BabyAppUiSprites.EnsurePlate(), Color.white);
                plate.preserveAspect = true;
                plate.raycastTarget = false;
                Stretch(plate.rectTransform);
                AddShadow(plate.gameObject);
            }

            // 食物都生在這層；它自己沒有圖，不會擋到點小熊
            var field = CreateChild("Field", screen);
            Stretch(field);

            var food = CreateImage("FoodTemplate", field, null, Color.white);
            food.preserveAspect = true;
            food.raycastTarget = true;
            Size(food.rectTransform, new Vector2(200f, 200f));
            var foodItem = food.gameObject.AddComponent<FoodItem>();
            Wire(foodItem, ("image", food));
            food.gameObject.SetActive(false);

            var (home, _) = CreateHomeButton(screen);

            Wire(feed,
                ("mascot", mascot),
                ("mascotButton", mascotButton),
                ("homeButton", home),
                ("field", field),
                ("foodTemplate", foodItem));
            WireArray(feed, "slots", slots);
            return feed;
        }

        // ---------- 工地 ----------

        /// <summary>
        /// 工地：上排吊車（左）＋挖土機（右），下排土山＋推土機。每台車一條「區域」，整條都吃點擊，
        /// 區域裡的東西全部不吃點擊。建立順序就是疊放順序。
        /// 區域裡每樣東西的位置與大小都由 SiteScreen 在執行時照區域的高（S）去擺，這裡只先擺個大概。
        /// </summary>
        private static SiteScreen CreateSiteScreen(Transform parent)
        {
            var screen = CreateScreen("SiteScreen", parent);
            var site = screen.gameObject.AddComponent<SiteScreen>();

            // 一整片沙地，從畫面底鋪到比上排輪子再高一點：車子是站在地上，不是站在地平線上
            var ground = CreateSolid("Ground", screen, Sand);
            ground.raycastTarget = false;
            Anchor(ground.rectTransform, new Vector2(0f, 0f), new Vector2(1f, 0.565f));

            var pileSprite = BabyAppUiSprites.EnsureSiteArt("pile");
            var clumpSprite = BabyAppUiSprites.EnsureSiteArt("clump");
            var boxSprite = BabyAppUiSprites.EnsureSiteArt("box");
            var hookSprite = BabyAppUiSprites.EnsureSiteArt("hook");
            const float s = 378f; // 參考解析度下區域的高（0.42 × 900），只是讓還沒進 Play 的場景看起來不要全擠在角落

            // 吊車：車身 → 繩 → 箱子 → 鉤（鉤蓋在箱子的吊環上）
            var (craneLaneRt, craneLane) = CreateSiteLane("CraneLane", screen, new Vector2(0.02f, 0.48f), new Vector2(0.56f, 0.90f));
            var craneBody = CreateSiteVehicle("CraneBody", craneLaneRt, "construction_crane", out _);
            var rope = CreateSolid("Rope", craneLaneRt, Steel);
            rope.raycastTarget = false;
            SitePart(rope.rectTransform, new Vector2(0.5f, 1f), new Vector2(4f, 4f), Vector2.zero);
            rope.gameObject.SetActive(false);
            var box = CreateSitePart("Box", craneLaneRt, boxSprite, new Vector2(0.5f, 0f), new Vector2(0.15f, 0.15f) * s, new Vector2(0.91f, 0.15f) * s);
            var hook = CreateSitePart("Hook", craneLaneRt, hookSprite, new Vector2(0.5f, 1f), new Vector2(0.08f, 0.08f) * s, Vector2.zero);
            hook.gameObject.SetActive(false);

            // 挖土機：旁邊的土堆 → 車身與手臂（一層一層，見 CreateDiggerRig）→ 鏟斗前面那一小堆土（蓋在車前面）
            var (diggerLaneRt, diggerLane) = CreateSiteLane("DiggerLane", screen, new Vector2(0.56f, 0.48f), new Vector2(0.98f, 0.90f));
            var heap = CreateSitePart("Heap", diggerLaneRt, pileSprite, new Vector2(0.5f, 0f), new Vector2(0.5f, 0.5f) * s, new Vector2(1.23f, 0.15f) * s);
            var diggerBody = CreateSiteVehicle("DiggerBody", diggerLaneRt, "construction_excavator", out var diggerArt);
            var rig = CreateDiggerRig(diggerBody, diggerArt, pileSprite, s);
            var mound = CreateSitePart("Mound", diggerLaneRt, pileSprite, new Vector2(0.5f, 0f), new Vector2(0.28f, 0.36f) * s, new Vector2(0.79f, 0.15f) * s);

            // 推土機：土山 → 鏟刀前面的土 → 車身（鏟刀蓋住土的右緣，看起來像頂著）
            var (dozerLaneRt, dozerLane) = CreateSiteLane("DozerLane", screen, new Vector2(0.02f, 0.03f), new Vector2(0.80f, 0.45f));
            var hill = CreateSitePart("Hill", dozerLaneRt, pileSprite, new Vector2(0f, 0f), new Vector2(0.70f, 0.70f) * s, new Vector2(0f, 0.15f) * s);
            var pile = CreateSitePart("Pile", dozerLaneRt, pileSprite, new Vector2(1f, 0f), new Vector2(0.40f, 0.40f) * s, new Vector2(2.96f, 0.15f) * s);
            var dozerBody = CreateSiteVehicle("DozerBody", dozerLaneRt, "construction_bulldozer", out _);
            dozerBody.anchoredPosition = new Vector2(2.88f * s, 0f);

            // 小熊站在右下角看，不能拖（拖到車子的區域上會擋住點擊），點牠會開心跳一下
            var (mascot, handle) = CreateMascot(screen, new Vector2(0.5f, 0.5f), Vector2.zero, 190f);
            Anchor((RectTransform)mascot.transform, new Vector2(0.84f, 0.05f), new Vector2(0.98f, 0.30f));
            Object.DestroyImmediate(handle);
            var mascotButton = mascot.gameObject.AddComponent<Button>();
            mascotButton.targetGraphic = mascot.GetComponent<Image>();
            mascotButton.transition = Selectable.Transition.None;

            var (home, _) = CreateHomeButton(screen);

            Wire(site,
                ("mascot", mascot),
                ("mascotButton", mascotButton),
                ("homeButton", home),
                ("clumpSprite", clumpSprite),
                ("craneLane", craneLane),
                ("craneBody", craneBody),
                ("rope", rope.rectTransform),
                ("hook", hook),
                ("box", box),
                ("diggerLane", diggerLane),
                ("diggerBody", diggerBody),
                ("diggerArt", diggerArt),
                ("diggerBoom", rig.boom),
                ("diggerBoomFrame", rig.boomFrame),
                ("diggerStick", rig.stick),
                ("diggerBucket", rig.bucket),
                ("boomCylinder", rig.boomCylinder),
                ("boomRod", rig.boomRod),
                ("stickCylinder", rig.stickCylinder),
                ("stickRod", rig.stickRod),
                ("bucketCylinder", rig.bucketCylinder),
                ("bucketRod", rig.bucketRod),
                ("bucketDirt", rig.dirt),
                ("mound", mound),
                ("heap", heap),
                ("dozerLane", dozerLane),
                ("dozerBody", dozerBody),
                ("pile", pile),
                ("hill", hill));
            return site;
        }

        private struct DiggerRig
        {
            public RectTransform boom, boomFrame, stick, bucket, dirt;
            public RectTransform boomCylinder, boomRod, stickCylinder, stickRod, bucketCylinder, bucketRod;
        }

        /// <summary>
        /// 挖土機拆成一層一層（tools/site-digger-layers.py 從卡片圖切出來的），手臂才能自己動。疊放順序（後面的蓋前面的）：
        ///   Under 履帶（不動）
        ///   Art 車身以上的框（鏟下去時整個微微點頭）
        ///     BoomRod、BoomCylinder 大臂底下那支油壓缸 → Boom 大臂 → Body 車身（蓋住大臂的腳與缸筒的底）
        ///     BoomFrame 跟大臂一起轉的空框（小臂要跟著大臂走，又要畫在車身前面，所以另外開一個框排在車身後面）
        ///       StickRod、StickCylinder → Stick 小臂
        ///         BucketRod、BucketCylinder → BucketDirt 鏟斗裡的土 → Bucket 鏟斗
        /// 五層大圖都跟車子的正方形一樣大（貼滿），軸心與角度由 SiteScreen 在執行時設；
        /// 油壓缸的小圖以 1024 圖上的像素當大小、錨在父層的左下角，位置、角度、縮放也是 SiteScreen 設。
        /// 少了任何一張圖就退回整張卡片圖（手臂不會動），Console 會有一則警告。
        /// </summary>
        private static DiggerRig CreateDiggerRig(RectTransform body, RectTransform art, Sprite pileSprite, float s)
        {
            var rig = new DiggerRig();
            var sprites = new Dictionary<string, Sprite>();
            var missing = new List<string>();
            foreach (var name in new[] { "under", "body", "boom", "stick", "bucket", "cyl", "cyl_dark", "rod" })
            {
                string path = BabyAppPaths.SiteArt + "/site_digger_" + name + ".png";
                var sprite = AssetDatabase.LoadAssetAtPath<Sprite>(path);
                if (sprite == null) missing.Add(path);
                sprites[name] = sprite;
            }

            if (missing.Count > 0)
            {
                Debug.LogWarning("[BabyApp] 挖土機分層的圖不齊（少了 " + string.Join("、", missing) +
                                 "），先用整張卡片圖，手臂不會動。跑 python tools/site-digger-layers.py 再重建場景。");
                var plain = CreateImage("BucketDirt", art, pileSprite, Color.white);
                plain.raycastTarget = false;
                plain.rectTransform.anchorMin = plain.rectTransform.anchorMax = Vector2.zero;
                plain.rectTransform.pivot = new Vector2(0.5f, 0f);
                plain.rectTransform.localScale = Vector3.zero;
                rig.dirt = plain.rectTransform;
                return rig;
            }

            RectTransform Layer(string name, Transform parent, string sprite)
            {
                var image = CreateImage(name, parent, sprites[sprite], Color.white);
                image.preserveAspect = true;
                image.raycastTarget = false;
                Stretch(image.rectTransform);
                return image.rectTransform;
            }

            // pivotY＝釘住的那一頭在小圖上的高度（切圖工具印出來的 pivot y）
            RectTransform Bar(string name, Transform parent, string sprite, float pivotY)
            {
                var image = CreateImage(name, parent, sprites[sprite], Color.white);
                image.raycastTarget = false;
                var rt = image.rectTransform;
                rt.anchorMin = rt.anchorMax = Vector2.zero;
                rt.pivot = new Vector2(0.5f, pivotY);
                rt.sizeDelta = sprites[sprite].rect.size;
                rt.localScale = Vector3.one * (s / 1024f);
                return rt;
            }

            // Art 原本是一張圖，分層以後只是個框
            Object.DestroyImmediate(art.GetComponent<Image>());
            Object.DestroyImmediate(art.GetComponent<CanvasRenderer>());

            Layer("Under", body, "under").SetAsFirstSibling();

            rig.boomRod = Bar("BoomRod", art, "rod", 3f / 156f);
            rig.boomCylinder = Bar("BoomCylinder", art, "cyl_dark", 3f / 153f);
            rig.boom = Layer("Boom", art, "boom");
            Layer("Body", art, "body");

            rig.boomFrame = CreateChild("BoomFrame", art);
            Stretch(rig.boomFrame);
            rig.stickRod = Bar("StickRod", rig.boomFrame, "rod", 3f / 156f);
            rig.stickCylinder = Bar("StickCylinder", rig.boomFrame, "cyl", 16f / 171f);
            rig.stick = Layer("Stick", rig.boomFrame, "stick");

            rig.bucketRod = Bar("BucketRod", rig.stick, "rod", 3f / 156f);
            rig.bucketCylinder = Bar("BucketCylinder", rig.stick, "cyl", 16f / 171f);
            var dirt = CreateImage("BucketDirt", rig.stick, pileSprite, Color.white);
            dirt.raycastTarget = false;
            dirt.rectTransform.anchorMin = dirt.rectTransform.anchorMax = Vector2.zero;
            dirt.rectTransform.pivot = new Vector2(0.5f, 0f);
            dirt.rectTransform.sizeDelta = new Vector2(0.15f, 0.15f) * s;
            dirt.rectTransform.localScale = Vector3.zero;
            rig.dirt = dirt.rectTransform;
            rig.bucket = Layer("Bucket", rig.stick, "bucket");
            return rig;
        }

        /// <summary>一台車的整條區域：一張透明的圖吃點擊，加上 SiteLane 把「按下去」傳給 SiteScreen。</summary>
        private static (RectTransform, SiteLane) CreateSiteLane(string name, Transform parent, Vector2 anchorMin, Vector2 anchorMax)
        {
            var rt = CreateChild(name, parent);
            Anchor(rt, anchorMin, anchorMax);
            rt.pivot = Vector2.zero; // 區域裡的座標都從左下角算
            var hit = rt.gameObject.AddComponent<Image>();
            hit.color = new Color(0f, 0f, 0f, 0f);
            hit.raycastTarget = true;
            return (rt, rt.gameObject.AddComponent<SiteLane>());
        }

        /// <summary>區域裡的一樣東西：錨在區域左下角、不吃點擊。</summary>
        private static RectTransform CreateSitePart(string name, Transform lane, Sprite sprite, Vector2 pivot, Vector2 size, Vector2 position)
        {
            var image = CreateImage(name, lane, sprite, Color.white);
            image.raycastTarget = false;
            SitePart(image.rectTransform, pivot, size, position);
            return image.rectTransform;
        }

        private static void SitePart(RectTransform rt, Vector2 pivot, Vector2 size, Vector2 position)
        {
            rt.anchorMin = rt.anchorMax = Vector2.zero;
            rt.pivot = pivot;
            rt.sizeDelta = size;
            rt.anchoredPosition = position;
        }

        /// <summary>工程車：一個正方形的車身，裡面貼滿那張卡片圖（圖另外一層，挖土機才能只轉圖不動車身的位置）。</summary>
        private static RectTransform CreateSiteVehicle(string name, Transform lane, string cardId, out RectTransform art)
        {
            var body = CreateChild(name, lane);
            SitePart(body, Vector2.zero, new Vector2(378f, 378f), Vector2.zero);

            string path = BabyAppPaths.CardArt + "/Construction/" + cardId + ".png";
            var sprite = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (sprite == null) Debug.LogWarning("[BabyApp] 工地找不到車子的圖 " + path + "，那台車會是空的。");

            var image = CreateImage("Art", body, sprite, Color.white);
            image.preserveAspect = true;
            image.raycastTarget = false;
            Stretch(image.rectTransform);
            art = image.rectTransform;
            return body;
        }

        // ---------- 兒歌 ----------

        /// <summary>
        /// 兒歌：上面正中間一隻大小熊（會跟拍子跳，不能拖走），下面兩排歌，每格一張圖。
        /// 建立順序就是疊放順序：小熊 → Field（飄的音符，蓋在小熊上面）→ 歌 → 回首頁鈕。
        /// 歌的清單、順序、格子顏色都來自 SongBook.All；旋律檔是 BabyAppSongSynth 照同一份音符表合成的。
        /// </summary>
        private static SongScreen CreateSongScreen(Transform parent)
        {
            var screen = CreateScreen("SongScreen", parent);
            var songs = screen.gameObject.AddComponent<SongScreen>();

            var (mascot, handle) = CreateMascot(screen, new Vector2(0.5f, 0.5f), Vector2.zero, 190f);
            Anchor((RectTransform)mascot.transform, new Vector2(0.30f, 0.50f), new Vector2(0.70f, 0.98f));
            Object.DestroyImmediate(handle); // 這頁的小熊是在台上跳舞的，被拖走音符就不在牠旁邊了
            var mascotButton = mascot.gameObject.AddComponent<Button>();
            mascotButton.targetGraphic = mascot.GetComponent<Image>();
            mascotButton.transition = Selectable.Transition.None;

            // 音符都在這層；它自己沒有圖、音符也不吃點擊，所以不會擋到下面的東西
            var field = CreateChild("Field", screen);
            Stretch(field);
            var noteSprite = AssetDatabase.LoadAssetAtPath<Sprite>(BabyAppUiSprites.SongArtPath("note"));
            if (noteSprite == null) Debug.LogWarning("[BabyApp] 找不到兒歌的音符圖 " + BabyAppUiSprites.SongArtPath("note") + "。");
            var notes = new Object[10];
            for (int i = 0; i < notes.Length; i++)
            {
                var note = CreateImage("Note" + i, field, noteSprite, Color.white);
                note.preserveAspect = true;
                note.raycastTarget = false;
                Size(note.rectTransform, new Vector2(80f, 80f));
                note.enabled = false;
                notes[i] = note;
            }

            // 歌排兩排，每排自己置中（CenteredRows）：九首就是上面五首、下面四首，下面那排往中間靠。
            // 每格約是畫面高的 22%；兩排最多放十首（一排五首），第十一首一排會變六首、iPad 上格子就縮到 2 成以下了
            var strip = CreateChild("SongRows", screen);
            Anchor(strip, new Vector2(0.03f, 0.03f), new Vector2(0.97f, 0.49f));
            var rows = strip.gameObject.AddComponent<CenteredRows>();
            rows.Configure(rowCount: 2, gap: 24f, maxGap: 70f, max: 300f);
            EditorUtility.SetDirty(rows);

            int count = SongBook.All.Length;
            var ids = new string[count];
            var buttons = new Object[count];
            var pulses = new Object[count];
            var melodies = new Object[count];
            var titlesZh = new Object[count];
            var titlesEn = new Object[count];
            for (int i = 0; i < count; i++)
            {
                var song = SongBook.All[i];
                ids[i] = song.Id;
                (buttons[i], pulses[i]) = CreateSongTile(strip, song);
                melodies[i] = _melodies != null && i < _melodies.Length ? _melodies[i] : null;
                titlesZh[i] = Prompt("song_" + song.Id);
                titlesEn[i] = Prompt("song_" + song.Id + "_en");
            }

            var (home, _) = CreateHomeButton(screen);

            Wire(songs,
                ("mascot", mascot),
                ("mascotButton", mascotButton),
                ("homeButton", home),
                ("field", field));
            WireStrings(songs, "songIds", ids);
            WireArray(songs, "songButtons", buttons);
            WireArray(songs, "songPulses", pulses);
            WireArray(songs, "melodies", melodies);
            WireArray(songs, "titlesZh", titlesZh);
            WireArray(songs, "titlesEn", titlesEn);
            WireArray(songs, "notes", notes);
            return songs;
        }

        /// <summary>兒歌頁的一格：歌自己的底色，中間一張圖（Art/Songs/song_{id}.png）；歌名跟其他格子一樣預設藏著。</summary>
        private static (Button, Pulse) CreateSongTile(Transform parent, SongBook.Song song)
        {
            var (root, _, fill) = CreateTile("Song_" + song.Id, parent, new Vector2(300f, 300f), song.Tile);

            var button = root.gameObject.AddComponent<Button>();
            button.targetGraphic = fill;
            button.transition = Selectable.Transition.None;
            var pulse = root.gameObject.AddComponent<Pulse>();

            string path = BabyAppUiSprites.SongArtPath(song.Id);
            var sprite = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (sprite == null) Debug.LogWarning("[BabyApp] 找不到兒歌的圖 " + path + "，那一格會是空的。");
            var icon = CreateImage("Icon", root, sprite, Color.white);
            icon.preserveAspect = true;
            icon.raycastTarget = false;
            var withMin = new Vector2(0.18f, 0.30f);
            var withMax = new Vector2(0.82f, 0.90f);
            Anchor(icon.rectTransform, withMin, withMax);

            string key = "song_" + song.Id;
            // 兩排之後格子真的變小了（長手機上邊長約 180，標籤框高只有 18%＝32），字級上限要跟著小，不然字會撐出框
            var (label, labelGroup) = CreateTileLabel(root, Strings.Get(key), 30);
            // 英文歌名是好幾個字（"Wheels on the Bus"）：Best Fit 遇到可以折行的字不會縮，只會折成兩三行撐出框。
            // 直的方向設成 Truncate，它才會把高度也算進去、縮到一行放得下為止；下限放低，免得縮到底還放不下被切掉
            label.verticalOverflow = VerticalWrapMode.Truncate;
            label.resizeTextMinSize = 10;
            Localize(label, key);
            AddLabelToggle(root, labelGroup, icon.rectTransform, withMin, withMax,
                new Vector2(0.14f, 0.14f), new Vector2(0.86f, 0.86f));
            return (button, pulse);
        }

        // ---------- 換裝 ----------

        /// <summary>
        /// 換裝（紙娃娃）：左邊一隻大小熊（不能拖走），右邊六格配件自動排 3×2，閃開右上角的回首頁鈕。
        /// 建立順序就是疊放順序：小熊 → 配件格 → Field（飛行中的複製圖在這層，蓋在小熊上面）→ 回首頁鈕。
        /// </summary>
        private static DressScreen CreateDressScreen(Transform parent)
        {
            var screen = CreateScreen("DressScreen", parent);
            var dress = screen.gameObject.AddComponent<DressScreen>();

            var (mascot, handle) = CreateMascot(screen, new Vector2(0.5f, 0.5f), Vector2.zero, 190f);
            var mascotRt = (RectTransform)mascot.transform;
            Anchor(mascotRt, new Vector2(0.04f, 0.08f), new Vector2(0.48f, 0.92f));
            Object.DestroyImmediate(handle); // 這頁的小熊是被打扮的對象，不能拖走
            var mascotButton = mascot.gameObject.AddComponent<Button>();
            mascotButton.targetGraphic = mascot.GetComponent<Image>();
            mascotButton.transition = Selectable.Transition.None;

            // 只有這一頁：小熊頭上、臉上戴的東西點得到，點了就脫掉
            var headWearButton = MakeWearTappable(mascotRt.Find("HeadWear"));
            var faceWearButton = MakeWearTappable(mascotRt.Find("FaceWear"));

            var grid = CreateChild("OutfitGrid", screen);
            Anchor(grid, new Vector2(0.50f, 0.06f), new Vector2(0.97f, 0.80f));
            grid.gameObject.AddComponent<GridLayoutGroup>();
            grid.gameObject.AddComponent<ResponsiveGrid>(); // 6 格會排成 3×2

            var tiles = new Object[Outfit.All.Length];
            var namesZh = new Object[Outfit.All.Length];
            var namesEn = new Object[Outfit.All.Length];
            for (int i = 0; i < tiles.Length; i++)
            {
                var item = Outfit.All[i];
                tiles[i] = CreateOutfitTile(grid, item);
                namesZh[i] = Prompt("outfit_" + item.Id);
                namesEn[i] = Prompt("outfit_" + item.Id + "_en");
            }

            // 飛行中、被拖著的複製圖都生在這層；它自己沒有圖，不會擋到點擊
            var field = CreateChild("Field", screen);
            Stretch(field);

            var (home, _) = CreateHomeButton(screen);

            Wire(dress,
                ("mascot", mascot),
                ("mascotButton", mascotButton),
                ("headWearButton", headWearButton),
                ("faceWearButton", faceWearButton),
                ("homeButton", home),
                ("field", field));
            WireArray(dress, "tiles", tiles);
            WireArray(dress, "namesZh", namesZh);
            WireArray(dress, "namesEn", namesEn);
            return dress;
        }

        private static Button MakeWearTappable(Transform layer)
        {
            var image = layer.GetComponent<Image>();
            image.raycastTarget = true; // 沒戴東西時這張圖是關著的，關著就不吃點擊
            var button = layer.gameObject.AddComponent<Button>();
            button.targetGraphic = image;
            button.transition = Selectable.Transition.None;
            return button;
        }

        /// <summary>換裝頁的一格配件：白色圓角方塊，中間一張配件圖；名稱跟其他格子一樣預設藏著。</summary>
        private static OutfitTile CreateOutfitTile(Transform parent, Outfit.Item item)
        {
            var (root, _, _) = CreateTile("Outfit_" + item.Id, parent, new Vector2(300f, 300f), new Color32(0xFF, 0xFB, 0xF2, 0xFF));

            var sprite = AssetDatabase.LoadAssetAtPath<Sprite>(BabyAppUiSprites.OutfitPath(item.Id));
            var icon = CreateImage("Icon", root, sprite, Color.white);
            icon.preserveAspect = true;
            icon.raycastTarget = false;
            var withMin = new Vector2(0.2f, 0.3f);
            var withMax = new Vector2(0.8f, 0.9f);
            Anchor(icon.rectTransform, withMin, withMax);

            var (label, labelGroup) = CreateTileLabel(root, Strings.Get(item.LabelKey), 34);
            Localize(label, item.LabelKey);
            AddLabelToggle(root, labelGroup, icon.rectTransform, withMin, withMax,
                new Vector2(0.14f, 0.14f), new Vector2(0.86f, 0.86f));

            var tile = root.gameObject.AddComponent<OutfitTile>();
            Wire(tile, ("icon", icon));
            return tile;
        }

        // ---------- 配對 ----------

        private static MatchScreen CreateMatchScreen(Transform parent)
        {
            var screen = CreateScreen("MatchScreen", parent);
            var match = screen.gameObject.AddComponent<MatchScreen>();

            // 左邊一張大的「樣子」，右邊三張一排選一樣的
            var (sample, _, _) = CreateTile("Sample", screen, Vector2.zero, CoverYellow);
            Anchor(sample, new Vector2(0.05f, 0.3f), new Vector2(0.37f, 0.94f));
            var sampleImage = CreateImage("Thumb", sample, null, Color.white);
            sampleImage.preserveAspect = true;
            sampleImage.raycastTarget = false;
            Inset(sampleImage.rectTransform, 34f);

            const int slots = 3;
            var tiles = new RectTransform[slots];
            var images = new Image[slots];
            var fills = new Image[slots];
            var buttons = new Button[slots];
            var pulses = new Pulse[slots];
            for (int i = 0; i < slots; i++)
            {
                float x0 = 0.42f + 0.18f * i;
                var (root, _, fill) = CreateTile("Choice" + i, screen, Vector2.zero, Color.white);
                Anchor(root, new Vector2(x0, 0.42f), new Vector2(x0 + 0.165f, 0.82f));

                var button = root.gameObject.AddComponent<Button>();
                button.targetGraphic = fill;
                button.transition = Selectable.Transition.None;
                var pulse = root.gameObject.AddComponent<Pulse>();
                root.gameObject.AddComponent<CanvasGroup>();

                var thumb = CreateImage("Thumb", root, null, Color.white);
                thumb.preserveAspect = true;
                thumb.raycastTarget = false;
                Inset(thumb.rectTransform, 26f);

                tiles[i] = root; images[i] = thumb; fills[i] = fill; buttons[i] = button; pulses[i] = pulse;
            }

            var (home, _) = CreateHomeButton(screen);
            var (mascot, mascotHandle) = CreateMascot(screen, new Vector2(0.5f, 0f), new Vector2(0f, 100f), 190f);

            Wire(match,
                ("mascot", mascot),
                ("mascotHandle", mascotHandle),
                ("homeButton", home),
                ("sampleImage", sampleImage),
                ("sampleTile", sample));
            WireArray(match, "choiceTiles", tiles);
            WireArray(match, "choiceImages", images);
            WireArray(match, "choiceFills", fills);
            WireArray(match, "choiceButtons", buttons);
            WireArray(match, "choicePulses", pulses);
            return match;
        }

        // ---------- 拼圖 ----------

        private static PuzzleScreen CreatePuzzleScreen(Transform parent)
        {
            var screen = CreateScreen("PuzzleScreen", parent);
            var puzzle = screen.gameObject.AddComponent<PuzzleScreen>();

            // 底盤：正方形、高度跟著螢幕走；裡面淡淡一張完整的圖當提示
            var (board, _, boardFill) = CreateTile("Board", screen, Vector2.zero, Color.white);
            board.anchorMin = new Vector2(0.5f, 0.3f);
            board.anchorMax = new Vector2(0.5f, 0.97f);
            board.pivot = new Vector2(0.5f, 0.5f);
            board.sizeDelta = new Vector2(600f, 0f);
            board.anchoredPosition = Vector2.zero;
            boardFill.color = new Color(1f, 1f, 1f, 1f);

            var inner = CreateChild("Inner", board);
            Inset(inner, Border + 6f);
            var ghost = CreateImage("Ghost", inner, null, new Color(1f, 1f, 1f, 0.28f));
            ghost.preserveAspect = false;
            ghost.raycastTarget = false;
            Stretch(ghost.rectTransform);

            // 托盤：底下一條，散放拼圖片
            var tray = CreateChild("Tray", screen);
            Anchor(tray, new Vector2(0.08f, 0.03f), new Vector2(0.92f, 0.27f));

            // 拼圖片的父層：鋪滿整個畫面，片才能從托盤拖到底盤
            var pieces = CreateChild("Pieces", screen);
            Stretch(pieces);

            // 樣板：白邊 + 遮罩 + 裡面整張圖
            var pieceRt = CreateChild("PieceTemplate", pieces);
            Size(pieceRt, new Vector2(200f, 200f));
            var frame = pieceRt.gameObject.AddComponent<Image>();
            frame.sprite = _rounded;
            frame.type = Image.Type.Sliced;
            frame.color = Frame;
            AddShadow(pieceRt.gameObject);

            var mask = CreateChild("Mask", pieceRt);
            Inset(mask, Border * 0.6f);
            mask.gameObject.AddComponent<RectMask2D>();
            var maskImage = mask.gameObject.AddComponent<Image>();
            maskImage.color = new Color(1f, 1f, 1f, 0f);
            maskImage.raycastTarget = false;

            var pic = CreateImage("Pic", mask, null, Color.white);
            pic.raycastTarget = false;

            var piece = pieceRt.gameObject.AddComponent<PuzzlePiece>();
            Wire(piece, ("frame", pieceRt), ("picture", pic.rectTransform));
            pieceRt.gameObject.SetActive(false);

            var (home, _) = CreateHomeButton(screen);
            var (mascot, mascotHandle) = CreateMascot(screen, new Vector2(0f, 1f), new Vector2(130f, -100f), 190f);

            Wire(puzzle,
                ("mascot", mascot),
                ("mascotHandle", mascotHandle),
                ("homeButton", home),
                ("board", board),
                ("boardInner", inner),
                ("ghost", ghost),
                ("tray", tray),
                ("pieceTemplate", piece));
            return puzzle;
        }

        // ---------- 著色畫面 ----------

        private static PaintScreen CreatePaintScreen(Transform parent)
        {
            var screen = CreateScreen("PaintScreen", parent);
            var paint = screen.gameObject.AddComponent<PaintScreen>();

            // 畫板貼邊留白：右邊留給一欄按鈕
            var (board, _, _) = CreateTile("Board", screen, Vector2.zero, Color.white);
            Anchor(board, Vector2.zero, Vector2.one, new Vector2(40f, 40f), new Vector2(-210f, -40f));

            var backdrop = CreateImage("Backdrop", board, null, new Color(1f, 1f, 1f, 0.22f));
            backdrop.preserveAspect = true;
            backdrop.raycastTarget = false;
            Anchor(backdrop.rectTransform, new Vector2(0.1f, 0.08f), new Vector2(0.9f, 0.92f));

            var canvasRt = CreateChild("PaintCanvas", board);
            Inset(canvasRt, Border);
            var raw = canvasRt.gameObject.AddComponent<RawImage>();
            raw.color = Color.white;
            var paintCanvas = canvasRt.gameObject.AddComponent<PaintCanvas>();

            var center = new Vector2(0.5f, 0.5f);

            // 右欄由上到下：家、目前顏色、三種粗細、圖、擦。
            // 交給 EvenStrip 平均分配：高螢幕拉開間距，矮螢幕整欄等比縮小，永遠不重疊。
            var column = CreateChild("RightColumn", screen);
            column.anchorMin = new Vector2(1f, 0f);
            column.anchorMax = new Vector2(1f, 1f);
            column.pivot = new Vector2(1f, 0.5f);
            column.sizeDelta = new Vector2(170f, -30f);
            column.anchoredPosition = new Vector2(-15f, 0f);
            column.gameObject.AddComponent<EvenStrip>().Configure(isHorizontal: false, min: 12f, max: 70f);

            var (home, _) = CreateHoldButton("HomeButton", column, "house", Mint, center, Vector2.zero, 150f);

            // 顯示目前顏色的圓鈕，點開色盤
            var palette = PaintScreen.DefaultPalette;
            var (colorButton, colorFace, _) = CreateRoundButtonBase("ColorButton", column, palette[0],
                center, Vector2.zero, 136f);

            var sizes = PaintScreen.BrushSizes;
            var sizeButtons = new Button[sizes.Length];
            var sizeRings = new Image[sizes.Length];
            for (int i = 0; i < sizes.Length; i++)
            {
                var (button, ring) = CreateSizeButton("Size" + i, column, sizes[i], center, Vector2.zero);
                sizeButtons[i] = button;
                sizeRings[i] = ring;
            }

            var pick = CreateRoundButton("PickButton", column, "picture", Mint, center, Vector2.zero, 120f);
            var (clear, _) = CreateHoldButton("ClearButton", column, "eraser", Peach, center, Vector2.zero, 130f);

            var (colorPicker, colorButtons, colorRings, colorDismiss) = CreateColorPicker(screen, palette);
            var (picturePicker, pickerContent, cellTemplate, pictureDismiss) = CreatePicturePicker(screen);

            Wire(paint,
                ("paintCanvas", paintCanvas),
                ("backdrop", backdrop),
                ("homeButton", home),
                ("clearButton", clear),
                ("pickButton", pick),
                ("colorButton", colorButton),
                ("colorFace", colorFace),
                ("colorPicker", colorPicker),
                ("picturePicker", picturePicker),
                ("pickerContent", pickerContent),
                ("cellTemplate", cellTemplate));
            WireArray(paint, "colorButtons", colorButtons);
            WireArray(paint, "colorRings", colorRings);
            WireArray(paint, "sizeButtons", sizeButtons);
            WireArray(paint, "sizeRings", sizeRings);
            WireArray(paint, "dismissButtons", colorDismiss, pictureDismiss);

            return paint;
        }

        /// <summary>色盤：暗掉的底、白色面板、裡面一格一格的顏色圓鈕，8 顆一排。</summary>
        private static (GameObject, Button[], Image[], Button) CreateColorPicker(Transform parent, Color[] palette)
        {
            var dim = CreateSolid("ColorPicker", parent, new Color(0.2f, 0.2f, 0.3f, 0.5f));
            Stretch(dim.rectTransform);
            var dismiss = CreateDismissArea(dim.transform);

            var (panel, _, _) = CreateTile("Panel", dim.transform, Vector2.zero, Color.white);
            Anchor(panel, new Vector2(0.08f, 0.12f), new Vector2(0.92f, 0.88f));

            var grid = CreateChild("Grid", panel);
            Inset(grid, Border + 12f);
            var layout = grid.gameObject.AddComponent<GridLayoutGroup>();
            layout.cellSize = new Vector2(124f, 124f);
            layout.spacing = new Vector2(14f, 14f);
            layout.childAlignment = TextAnchor.MiddleCenter;
            layout.constraint = GridLayoutGroup.Constraint.FixedColumnCount;
            layout.constraintCount = 8;

            var buttons = new Button[palette.Length];
            var rings = new Image[palette.Length];
            for (int i = 0; i < palette.Length; i++)
            {
                // 白色的面用一點點灰，不然在白邊裡看不見
                var face = palette[i] == Color.white ? new Color32(0xF2, 0xF2, 0xF2, 0xFF) : (Color32)palette[i];
                var (button, ring) = CreateColorButton("Color" + i, grid, face, new Vector2(0.5f, 0.5f), Vector2.zero);
                buttons[i] = button;
                rings[i] = ring;
            }

            dim.gameObject.SetActive(false);
            return (dim.gameObject, buttons, rings, dismiss);
        }

        /// <summary>
        /// 彈出面板旁邊暗掉的那一片：點了就把面板關掉（由 PaintScreen 接）。
        /// 做成面板的「兄弟」而且排在面板前面（畫在面板底下）：點面板裡的空白處時，
        /// 點擊往上找不到這顆鈕，面板才不會被誤關。直接把 Button 掛在暗底上的話，面板是它的子物件，
        /// 點面板空白處會一路冒泡上來把面板關掉。
        /// </summary>
        private static Button CreateDismissArea(Transform dim)
        {
            var area = CreateSolid("Dismiss", dim, new Color(0f, 0f, 0f, 0f));
            Stretch(area.rectTransform);
            var button = area.gameObject.AddComponent<Button>();
            button.targetGraphic = area;
            button.transition = Selectable.Transition.None;
            return button;
        }

        /// <summary>一顆圓形色塊：白邊、陰影；被選中時外面多一圈深色。</summary>
        private static (Button, Image) CreateColorButton(string name, Transform parent, Color color,
            Vector2 anchor, Vector2 position)
        {
            const float size = 100f;
            var rt = CreateChild(name, parent);
            Place(rt, anchor, anchor, position, new Vector2(size, size));

            var ring = CreateImage("Ring", rt, _circle, Ink);
            ring.raycastTarget = false;
            ring.enabled = false;
            Place(ring.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(size + 14f, size + 14f));

            var border = CreateImage("Border", rt, _circle, Frame);
            AddShadow(border.gameObject);
            Place(border.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(size, size));

            var face = CreateImage("Face", rt, _circle, color);
            face.raycastTarget = false;
            Place(face.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(size - Border * 2f, size - Border * 2f));

            var button = rt.gameObject.AddComponent<Button>();
            button.targetGraphic = border;
            button.transition = Selectable.Transition.None;
            rt.gameObject.AddComponent<Pulse>();

            return (button, ring);
        }

        /// <summary>粗細按鈕：白色圓面上一顆對應大小的深色點。</summary>
        private static (Button, Image) CreateSizeButton(string name, Transform parent, int radius,
            Vector2 anchor, Vector2 position)
        {
            var (button, ring) = CreateColorButton(name, parent, Color.white, anchor, position);

            var dot = CreateImage("Dot", button.transform, _circle, Ink);
            dot.raycastTarget = false;
            float size = Mathf.Clamp(radius * 1.4f, 14f, 64f);
            Place(dot.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f),
                Vector2.zero, new Vector2(size, size));

            return (button, ring);
        }

        /// <summary>
        /// 選圖牆：暗掉的底、白色面板、裡面一個直向捲動的格子牆。
        /// 格子由 PaintScreen 執行時從樣板複製出來，這裡只放一個關著的樣板。
        /// </summary>
        private static (GameObject, Transform, PictureCell, Button) CreatePicturePicker(Transform parent)
        {
            var dim = CreateSolid("PicturePicker", parent, new Color(0.2f, 0.2f, 0.3f, 0.5f));
            Stretch(dim.rectTransform);
            var dismiss = CreateDismissArea(dim.transform);
            var pickerGo = dim.gameObject;

            var (panel, _, _) = CreateTile("Panel", dim.transform, Vector2.zero, Color.white);
            Anchor(panel, Vector2.zero, Vector2.one, new Vector2(90f, 70f), new Vector2(-90f, -70f));

            var viewport = CreateChild("Viewport", panel);
            Inset(viewport, Border);
            viewport.gameObject.AddComponent<RectMask2D>();
            var viewportImage = viewport.gameObject.AddComponent<Image>();
            viewportImage.color = new Color(1f, 1f, 1f, 0f); // 透明但要吃到拖曳

            var content = CreateChild("Content", viewport);
            content.anchorMin = new Vector2(0f, 1f);
            content.anchorMax = new Vector2(1f, 1f);
            content.pivot = new Vector2(0.5f, 1f);
            content.offsetMin = Vector2.zero;
            content.offsetMax = Vector2.zero;

            var grid = content.gameObject.AddComponent<GridLayoutGroup>();
            grid.cellSize = new Vector2(200f, 200f);
            grid.spacing = new Vector2(24f, 24f);
            grid.padding = new RectOffset(24, 24, 24, 24);
            grid.childAlignment = TextAnchor.UpperCenter;

            var fitter = content.gameObject.AddComponent<ContentSizeFitter>();
            fitter.verticalFit = ContentSizeFitter.FitMode.PreferredSize;

            var scroll = panel.gameObject.AddComponent<ScrollRect>();
            scroll.viewport = viewport;
            scroll.content = content;
            scroll.horizontal = false;
            scroll.vertical = true;
            scroll.movementType = ScrollRect.MovementType.Clamped;
            scroll.scrollSensitivity = 30f;

            // 樣板：淡色格、縮圖、一個字（給「空白」用），關著
            var (cell, _, cellFill) = CreateTile("CellTemplate", content, new Vector2(200f, 200f),
                AppSettings.Backgrounds[0].Color);
            var cellButton = cell.gameObject.AddComponent<Button>();
            cellButton.targetGraphic = cellFill;
            cellButton.transition = Selectable.Transition.None;
            cell.gameObject.AddComponent<Pulse>();

            var thumb = CreateImage("Thumb", cell, null, Color.white);
            thumb.preserveAspect = true;
            thumb.raycastTarget = false;
            Inset(thumb.rectTransform, 22f);

            var cellLabel = CreateText("Label", cell, "空", 72, Ink);
            Inset(cellLabel.rectTransform, 22f);

            var pictureCell = cell.gameObject.AddComponent<PictureCell>();
            Wire(pictureCell, ("thumb", thumb), ("label", cellLabel), ("button", cellButton));
            cell.gameObject.SetActive(false);

            pickerGo.SetActive(false);
            return (pickerGo, content, pictureCell, dismiss);
        }

        // ---------- 設定畫面 ----------

        private static SettingsScreen CreateSettingsScreen(Transform parent)
        {
            var screen = CreateScreen("SettingsScreen", parent);
            var settings = screen.gameObject.AddComponent<SettingsScreen>();

            var title = CreateText("Title", screen, Strings.Get("settings"), 76, Ink, shadowed: true);
            Anchor(title.rectTransform, new Vector2(0.2f, 0.86f), new Vector2(0.8f, 0.98f));
            Localize(title, "settings");

            // 面板用百分比，上面留標題、下面留「回首頁」，矮螢幕上三者也不會疊
            var (panel, _, _) = CreateTile("Panel", screen, Vector2.zero, Color.white);
            Anchor(panel, new Vector2(0.08f, 0.17f), new Vector2(0.92f, 0.84f));

            // 每一列用面板高度的百分比定位，面板矮一點列就靠近一點，不會疊。
            // 四個開關排兩欄兩列：2026-11-23 加了「會動的背景」，一欄排四列在矮螢幕上會疊在一起
            var sfx = CreateToggleRow(panel, "sfx", 0.86f, 0.155f, 0.38f);
            var voice = CreateToggleRow(panel, "voice", 0.86f, 0.645f, 0.87f);
            var labels = CreateToggleRow(panel, "labels", 0.68f, 0.155f, 0.38f);
            var ambientToggle = CreateToggleRow(panel, "ambient", 0.68f, 0.645f, 0.87f);

            CreateRowLabel(panel, "language", 0.49f);
            var (languageButton, languageName) = CreateTextButton("LanguageButton", panel, "language_name", Mint,
                new Vector2(0.78f, 0.49f), Vector2.zero, new Vector2(240f, 80f));

            CreateRowLabel(panel, "background", 0.29f);
            var options = AppSettings.Backgrounds;
            var swatchButtons = new Button[options.Length];
            var swatchRings = new Image[options.Length];
            for (int i = 0; i < options.Length; i++)
            {
                var (button, ring) = CreateColorButton("Background" + i, panel, options[i].Color,
                    new Vector2(0.42f + 0.085f * i, 0.29f), Vector2.zero);
                swatchButtons[i] = button;
                swatchRings[i] = ring;
            }

            // 給家長看的一行小統計
            var stats = CreateText("Stats", panel, "", 32, Ink);
            Anchor(stats.rectTransform, new Vector2(0.04f, 0.02f), new Vector2(0.96f, 0.11f));
            FitText(stats, 18);

            var (close, _) = CreateTextButton("CloseButton", screen, "back_home", Mint,
                new Vector2(0.5f, 0.085f), Vector2.zero, new Vector2(300f, 96f));
            var (clearRecordings, _) = CreateTextButton("ClearRecordingsButton", screen, "clear_recordings", Peach,
                new Vector2(0.2f, 0.085f), Vector2.zero, new Vector2(340f, 96f));
            // 家人相片卡的編輯入口：跟「回首頁」「清除錄音」並排在底部，只有家長會到這裡
            var (familyButton, _) = CreateTextButton("FamilyButton", screen, "family_cards", Rose,
                new Vector2(0.8f, 0.085f), Vector2.zero, new Vector2(300f, 96f));

            Wire(settings,
                ("familyButton", familyButton),
                ("closeButton", close),
                ("sfxToggle", sfx),
                ("voiceToggle", voice),
                ("labelsToggle", labels),
                ("ambientToggle", ambientToggle),
                ("languageButton", languageButton),
                ("languageLabel", languageName),
                ("clearRecordingsButton", clearRecordings),
                ("statsLabel", stats));
            WireArray(settings, "backgroundButtons", swatchButtons);
            WireArray(settings, "backgroundRings", swatchRings);

            return settings;
        }

        // ---------- 家人相片卡（家長頁）----------

        /// <summary>
        /// 家長編輯家人卡的畫面：標題、一行提醒、8 格 4×2、回設定。
        /// 文字可以給家長看，但按鈕仍然是圖示，跟整個 App 一致。
        /// </summary>
        private static FamilyEditScreen CreateFamilyEditScreen(Transform parent)
        {
            var screen = CreateScreen("FamilyEditScreen", parent);
            var edit = screen.gameObject.AddComponent<FamilyEditScreen>();

            var title = CreateText("Title", screen, Strings.Get("family_cards"), 76, Ink, shadowed: true);
            Anchor(title.rectTransform, new Vector2(0.2f, 0.89f), new Vector2(0.8f, 0.98f));
            Localize(title, "family_cards");

            // 提醒：照片只存在這台平板。家長要知道換平板就沒了
            // 字串裡用換行切成兩行；Best Fit 只看寬度不看高度，所以框要留足兩行的高
            var notice = CreateText("Notice", screen, Strings.Get("family_notice"), 28, Ink);
            Anchor(notice.rectTransform, new Vector2(0.06f, 0.795f), new Vector2(0.94f, 0.885f));
            FitText(notice, 16);
            Localize(notice, "family_notice");

            var grid = CreateChild("SlotGrid", screen);
            Anchor(grid, new Vector2(0.04f, 0.15f), new Vector2(0.96f, 0.78f));
            grid.gameObject.AddComponent<GridLayoutGroup>();
            grid.gameObject.AddComponent<ResponsiveGrid>(); // 8 格會排成 4×2 的正方形

            var slots = new FamilySlotView[FamilyLibrary.SlotCount];
            for (int i = 0; i < slots.Length; i++) slots[i] = CreateFamilySlot(grid, i);

            var (close, _) = CreateTextButton("CloseButton", screen, "back_settings", Mint,
                new Vector2(0.5f, 0.075f), Vector2.zero, new Vector2(300f, 96f));

            Wire(edit, ("closeButton", close));
            WireArray(edit, "slots", slots);
            return edit;
        }

        /// <summary>家長頁的一格：上面照片（或淡淡的相片圖示），中間稱呼與狀態，下面四顆圓鈕平均排。</summary>
        private static FamilySlotView CreateFamilySlot(Transform grid, int index)
        {
            var (root, _, _) = CreateTile("FamilySlot_" + index, grid, new Vector2(300f, 300f), Color.white);
            var view = root.gameObject.AddComponent<FamilySlotView>();

            // 格子實際約 300 單位見方（ResponsiveGrid 在 iPad 與 16:10 平板上算出來都差不多），
            // 由上到下：照片 46%、稱呼 14%、狀態 9%、按鈕 23%。
            // Best Fit 只會為了寬度縮字、不管高度，所以文字框的高要大於等於最大字級。
            var photo = CreateImage("Photo", root, null, Color.white);
            photo.preserveAspect = true;
            photo.raycastTarget = false;
            Anchor(photo.rectTransform, new Vector2(0.08f, 0.50f), new Vector2(0.92f, 0.96f));

            var placeholder = CreateImage("Placeholder", root, Icon("picture"), new Color(Ink.r, Ink.g, Ink.b, 0.25f));
            placeholder.preserveAspect = true;
            placeholder.raycastTarget = false;
            Anchor(placeholder.rectTransform, new Vector2(0.08f, 0.50f), new Vector2(0.92f, 0.96f));

            var name = CreateText("Name", root, "", 36, Ink);
            Anchor(name.rectTransform, new Vector2(0.05f, 0.36f), new Vector2(0.95f, 0.50f));
            FitText(name, 18);

            var status = CreateText("Status", root, "", 22, Ink);
            Anchor(status.rectTransform, new Vector2(0.05f, 0.27f), new Vector2(0.95f, 0.36f));
            FitText(status, 12);

            // 四顆鈕交給 EvenStrip 平均排：太寬或太高都會整條等比縮小，按鈕隱藏／顯示也會自己重排
            var strip = CreateChild("Buttons", root);
            Anchor(strip, new Vector2(0f, 0.03f), new Vector2(1f, 0.26f));
            var even = strip.gameObject.AddComponent<EvenStrip>();
            even.Configure(isHorizontal: true, min: 6f, max: 30f);
            EditorUtility.SetDirty(even);

            const float button = 66f;
            var center = new Vector2(0.5f, 0.5f);
            var pick = CreateRoundButton("PickButton", strip, "picture", Sky, center, Vector2.zero, button);
            var record = CreateRecordButton(strip, center, Vector2.zero, button);
            var play = CreateRoundButton("PlayButton", strip, "play", Mint, center, Vector2.zero, button);
            var (delete, _) = CreateHoldButton("DeleteButton", strip, "eraser", CoverYellow, center, Vector2.zero, button);

            Wire(view,
                ("photo", photo),
                ("placeholder", placeholder),
                ("nameLabel", name),
                ("statusLabel", status),
                ("pickButton", pick),
                ("recordButton", record),
                ("playButton", play),
                ("deleteButton", delete));
            return view;
        }

        /// <summary>設定頁一列左邊的名稱，x、y 是面板寬高的百分比。</summary>
        private static Text CreateRowLabel(Transform parent, string key, float y, float x = 0.22f)
        {
            var label = CreateText(key + "Label", parent, Strings.Get(key), 56, Ink);
            Place(label.rectTransform, new Vector2(x, y), new Vector2(x, y),
                Vector2.zero, new Vector2(320f, 76f));
            FitText(label, 24);
            Localize(label, key);
            return label;
        }

        /// <summary>設定頁的一個開關：左邊一個名稱（中心在 labelX），右邊一顆開／關（中心在 toggleX）。</summary>
        private static ToggleRow CreateToggleRow(Transform parent, string key, float y, float labelX, float toggleX)
        {
            CreateRowLabel(parent, key, y, labelX);

            var (root, _, fill) = CreateTile(key + "Toggle", parent, new Vector2(200f, 80f), Color.gray);
            Place(root, new Vector2(toggleX, y), new Vector2(toggleX, y), Vector2.zero, new Vector2(200f, 80f));

            var button = root.gameObject.AddComponent<Button>();
            button.targetGraphic = fill;
            button.transition = Selectable.Transition.None;
            root.gameObject.AddComponent<Pulse>();

            var state = CreateText("State", root, Strings.Get("on"), 52, Color.white);
            Inset(state.rectTransform, Border);
            FitText(state, 20);

            var toggle = root.gameObject.AddComponent<ToggleRow>();
            Wire(toggle, ("button", button), ("face", fill), ("stateLabel", state));
            return toggle;
        }

        /// <summary>長方形的文字按鈕。回傳 (按鈕, 文字) 讓需要的人改字。</summary>
        private static (Button, Text) CreateTextButton(string name, Transform parent, string key, Color color,
            Vector2 anchor, Vector2 position, Vector2 size)
        {
            var (root, _, fill) = CreateTile(name, parent, size, color);
            Place(root, anchor, anchor, position, size);

            var button = root.gameObject.AddComponent<Button>();
            button.targetGraphic = fill;
            button.transition = Selectable.Transition.None;
            root.gameObject.AddComponent<Pulse>();

            var label = CreateText("Label", root, Strings.Get(key), 48, Ink);
            Inset(label.rectTransform, Border);
            FitText(label, 20);
            Localize(label, key);

            return (button, label);
        }

        // ---------- 吉祥物 ----------

        /// <summary>
        /// 蜂蜜小熊。五張表情從 Art/Mascot 接（程式畫的佔位或 AI 圖），缺的用待機圖。
        /// 整隻可以拖到別處（擋到畫面就拖走，位置記住），點一下不算拖，發 Tapped（找一找、數數用來再聽一次題目）。
        /// </summary>
        private static (Mascot, DraggableWidget) CreateMascot(Transform parent, Vector2 anchor, Vector2 position, float size)
        {
            var rt = CreateChild("Mascot", parent);
            Place(rt, anchor, anchor, position, new Vector2(size, size));

            var image = rt.gameObject.AddComponent<Image>();
            image.preserveAspect = true;
            image.raycastTarget = true;

            var sprites = new Sprite[BabyAppPaths.MascotPoses.Length];
            Sprite fallback = AssetDatabase.LoadAssetAtPath<Sprite>(BabyAppPaths.CardArt + "/Animals/animal_bear.png");
            for (int i = 0; i < sprites.Length; i++)
            {
                sprites[i] = AssetDatabase.LoadAssetAtPath<Sprite>(BabyAppPaths.MascotArt + "/" + BabyAppPaths.MascotPoses[i] + ".png");
            }
            bool usingFallback = sprites[0] == null;
            if (usingFallback)
            {
                sprites[0] = fallback;
                Debug.LogWarning("[BabyApp] 還沒有吉祥物的圖（Art/Mascot/mascot_idle.png），先用動物卡的熊頂著。生圖方式見 docs/AI圖片生成指南.md。");
            }
            image.sprite = sprites[0];
            image.enabled = sprites[0] != null;

            // 紙娃娃：臉上、頭頂各一層配件圖疊在小熊圖上（先臉後頭，帽子蓋在眼鏡上面）。
            // 位置由 Mascot 照 Outfit.All 算，平常不吃點擊（只有換裝頁那隻會另外打開）。
            var faceWear = CreateWearLayer("FaceWear", rt);
            var headWear = CreateWearLayer("HeadWear", rt);

            var mascot = rt.gameObject.AddComponent<Mascot>();
            Wire(mascot,
                ("image", image),
                ("idle", sprites[0]),
                ("happy", sprites[1]),
                ("surprised", sprites[2]),
                ("think", sprites[3]),
                ("sleep", sprites[4]),
                ("faceWear", faceWear),
                ("headWear", headWear));
            // 用動物卡的熊頂替時，頭的位置跟吉祥物的圖不一樣，配件會戴歪，乾脆不戴
            if (!usingFallback) WireArray(mascot, "outfitSprites", OutfitSprites());

            var handle = rt.gameObject.AddComponent<DraggableWidget>();
            return (mascot, handle);
        }

        private static Image CreateWearLayer(string name, Transform mascot)
        {
            var layer = CreateImage(name, mascot, null, Color.white);
            layer.preserveAspect = true;
            layer.raycastTarget = false;
            Size(layer.rectTransform, new Vector2(10f, 10f));
            return layer;
        }

        /// <summary>配件的圖，順序跟 Outfit.All 一樣。</summary>
        private static Object[] OutfitSprites()
        {
            var sprites = new Object[Outfit.All.Length];
            for (int i = 0; i < sprites.Length; i++)
            {
                string path = BabyAppUiSprites.OutfitPath(Outfit.All[i].Id);
                sprites[i] = AssetDatabase.LoadAssetAtPath<Sprite>(path);
                if (sprites[i] == null) Debug.LogWarning("[BabyApp] 找不到配件的圖 " + path + "。");
            }
            return sprites;
        }

        /// <summary>
        /// 配件整張圖（歪掉之後的四個角也算）要留在小熊圖的範圍裡：小熊貼著螢幕邊的時候，
        /// 高出去的帽子會被螢幕切掉，DraggableWidget 也只會管小熊自己的框。容許一點點（2%）。
        /// </summary>
        private static void CheckOutfitBounds()
        {
            const float slack = 0.02f;
            foreach (var item in Outfit.All)
            {
                float rad = item.Tilt * Mathf.Deg2Rad;
                float half = item.Size * 0.5f * (Mathf.Abs(Mathf.Cos(rad)) + Mathf.Abs(Mathf.Sin(rad)));
                if (item.Center.x - half < -slack || item.Center.x + half > 1f + slack ||
                    item.Center.y - half < -slack || item.Center.y + half > 1f + slack)
                {
                    Debug.LogWarning("[BabyApp] 配件 " + item.Id + " 超出小熊圖的範圍，貼著螢幕邊的小熊會被切到。調 Outfit.All 裡它的位置或大小。");
                }
            }
        }

        // ---------- 軟圓風格的積木 ----------

        /// <summary>
        /// 一張鋪滿整個螢幕、跟著設定變色的背景，上面一層會動的東西（Ambient），再加一個縮到安全區裡的容器。
        /// 所有畫面都放在容器裡，所以瀏海跟圓角切不到任何按鈕；背景則照樣鋪到螢幕邊。
        /// 建立順序就是疊放順序：純色背景 → Ambient → 所有畫面。
        /// </summary>
        private static Transform CreateSafeRoot(Transform canvas, out AmbientBackground ambient)
        {
            var background = CreateSolid("Background", canvas, AppSettings.BackgroundColor);
            Stretch(background.rectTransform);
            background.raycastTarget = false;
            background.gameObject.AddComponent<ThemedBackground>();

            ambient = CreateAmbient(canvas);

            var safe = CreateChild("SafeArea", canvas);
            Stretch(safe);
            safe.gameObject.AddComponent<SafeAreaFitter>();
            return safe;
        }

        /// <summary>
        /// 會動的背景那一層（AmbientBackground）：大色塊、接空白處點擊的透明圖、三個飄浮物、漣漪。
        /// 它自己一個巢狀 Canvas：裡面的東西每幀在動，不要拖著外面整個介面重新合批；巢狀 Canvas 要有自己的 GraphicRaycaster
        /// 才接得到點擊。畫的順序與射線的先後都照階層走，所以它在純色背景上面、所有畫面下面，畫面上的東西會先吃到點擊。
        /// 接點擊的那片（Catcher）排在飄浮物前面，飄浮物才會蓋在它上面、先被點到。
        /// </summary>
        private static AmbientBackground CreateAmbient(Transform canvas)
        {
            var root = CreateChild("Ambient", canvas);
            Stretch(root);
            var nested = root.gameObject.AddComponent<Canvas>();
            nested.overrideSorting = false;
            var raycaster = root.gameObject.AddComponent<GraphicRaycaster>();
            var ambient = root.gameObject.AddComponent<AmbientBackground>();

            // 設定關掉「會動的背景」時整塊收起來（不是關 Canvas，原因寫在 AmbientBackground.Apply）
            var content = CreateChild("Content", root);
            Stretch(content);

            var blobLayer = CreateChild("Blobs", content);
            Stretch(blobLayer);
            var blobs = new Object[4];
            for (int i = 0; i < blobs.Length; i++)
            {
                var blob = CreateImage("Blob" + i, blobLayer, AmbientSprite("blob"), new Color(1f, 1f, 1f, 0.2f));
                blob.preserveAspect = true;
                blob.raycastTarget = false;
                Size(blob.rectTransform, new Vector2(600f, 600f));
                blobs[i] = blob;
            }

            // 透明的圖照樣接得到點擊：上面沒有任何東西吃掉的點擊才會落到這裡 → 冒一個漣漪
            var catcherImage = CreateSolid("Catcher", content, new Color(0f, 0f, 0f, 0f));
            Stretch(catcherImage.rectTransform);
            var catcher = catcherImage.gameObject.AddComponent<AmbientTapTarget>();

            // 飄浮物放在安全區裡：它們的活動範圍（AmbientZone）跟畫面用同一套座標
            var area = CreateChild("FloaterArea", content);
            Stretch(area);
            area.gameObject.AddComponent<SafeAreaFitter>();
            string[] kinds = { "cloud", "bubble", "star" }; // 順序跟 AmbientZone 的 lanes 一樣
            string[] names = { "Cloud", "Bubble", "Star" };
            var floaters = new Object[kinds.Length];
            var targets = new Object[kinds.Length];
            for (int i = 0; i < kinds.Length; i++)
            {
                var floater = CreateImage(names[i], area, AmbientSprite(kinds[i]), new Color(1f, 1f, 1f, 0f));
                floater.preserveAspect = true;
                floater.raycastTarget = false; // 淡入到看得見才打開
                Size(floater.rectTransform, new Vector2(120f, 120f));
                floaters[i] = floater;
                targets[i] = floater.gameObject.AddComponent<AmbientTapTarget>();
            }

            var rippleLayer = CreateChild("Ripples", content);
            Stretch(rippleLayer);
            var ripples = new Object[4];
            for (int i = 0; i < ripples.Length; i++)
            {
                var ripple = CreateImage("Ripple" + i, rippleLayer, AmbientSprite("ring"), Color.white);
                ripple.raycastTarget = false;
                Size(ripple.rectTransform, new Vector2(100f, 100f));
                ripple.enabled = false;
                ripples[i] = ripple;
            }

            Wire(ambient,
                ("content", content.gameObject),
                ("raycaster", raycaster),
                ("floaterArea", area),
                ("ripplesLayer", rippleLayer),
                ("catcher", catcher));
            WireArray(ambient, "blobs", blobs);
            WireArray(ambient, "floaters", floaters);
            WireArray(ambient, "floaterTargets", targets);
            WireArray(ambient, "ripples", ripples);
            return ambient;
        }

        private static Sprite AmbientSprite(string name)
        {
            string path = BabyAppUiSprites.AmbientPath(name);
            var sprite = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (sprite == null) Debug.LogWarning("[BabyApp] 找不到背景的圖 " + path + "。");
            return sprite;
        }

        /// <summary>
        /// 哪些畫面的背景是「活潑」的，以及三個飄浮物（雲、泡泡、星星）在每個畫面可以待的範圍。
        /// 沒列在這裡的畫面（找一找、配對、數數、拼圖、卡片、選主題、畫畫、工地、設定）背景是安靜的：只有很慢的色塊。
        ///
        /// 範圍是飄浮物「中心」的活動範圍，安全區的比例（左下 x, y → 右上 x, y）。怎麼量的：照各畫面在這支檔案裡的錨點，
        /// 算 16:9 與 iPad 兩種比例下哪裡是空的——飄浮物在所有畫面的後面，走到格子或小熊的框後面就看不到、點不到
        /// （大小熊用 preserveAspect，圖旁邊透明的地方看得到後面，但射線打到的還是小熊的框）。
        /// 都避開畫面下面四分之一（小孩的手腕會靠在平板下緣）與右上角的回首頁鈕。改了畫面的版面，這裡要跟著重量。
        /// </summary>
        private static void CreateAmbientZones(AmbientBackground ambient, Component home, Component touch, Component feed,
            Component dress, Component songs)
        {
            var none = default(Rect);
            var zones = new Object[]
            {
                // 首頁：格子幾乎佔滿，只剩上緣和左右兩條
                AddAmbientZone(home, Lane(0.18f, 0.925f, 0.78f, 0.935f), Lane(0.04f, 0.30f, 0.065f, 0.85f), Lane(0.935f, 0.32f, 0.96f, 0.76f)),
                // 摸一摸：六格的左右兩條
                AddAmbientZone(touch, none, Lane(0.04f, 0.36f, 0.075f, 0.86f), Lane(0.92f, 0.30f, 0.96f, 0.72f)),
                // 餵小熊：盤子右邊那一欄
                AddAmbientZone(feed, none, none, Lane(0.90f, 0.38f, 0.94f, 0.70f)),
                // 換裝：配件格的上方
                AddAmbientZone(dress, Lane(0.58f, 0.915f, 0.78f, 0.915f), none, Lane(0.54f, 0.745f, 0.80f, 0.775f)),
                // 兒歌：小熊的左右兩邊
                AddAmbientZone(songs, Lane(0.06f, 0.90f, 0.22f, 0.92f), Lane(0.06f, 0.58f, 0.20f, 0.74f), Lane(0.78f, 0.56f, 0.84f, 0.72f))
            };
            WireArray(ambient, "zones", zones);
        }

        private static Rect Lane(float xMin, float yMin, float xMax, float yMax) => Rect.MinMaxRect(xMin, yMin, xMax, yMax);

        private static AmbientZone AddAmbientZone(Component screen, Rect cloud, Rect bubble, Rect star)
        {
            var zone = screen.gameObject.AddComponent<AmbientZone>();
            zone.Configure(cloud, bubble, star);
            // Configure 只是改記憶體裡的值，要寫回序列化欄位場景才存得住
            EditorUtility.SetDirty(zone);
            return zone;
        }

        /// <summary>一個畫面的根：貼滿安全區。背景不在這裡，在外面那張共用的。</summary>
        private static RectTransform CreateScreen(string name, Transform parent)
        {
            var screen = CreateChild(name, parent);
            Stretch(screen);
            return screen;
        }

        /// <summary>
        /// 白邊圓角方塊：外層一張白色圓角圖當邊框（帶柔和陰影），裡面縮進 Border 再鋪一層顏色。
        /// 卡片、格子按鈕、面板都用這個，看起來才像同一套。
        /// 回傳 (根物件, 邊框 Image, 內層 Image)。
        /// </summary>
        private static (RectTransform, Image, Image) CreateTile(
            string name, Transform parent, Vector2 size, Color fillColor)
        {
            var root = CreateChild(name, parent);
            Size(root, size);

            var frame = root.gameObject.AddComponent<Image>();
            frame.sprite = _rounded;
            frame.type = Image.Type.Sliced;
            frame.color = Frame;
            AddShadow(root.gameObject);

            var fill = CreateImage("Fill", root, _rounded, fillColor);
            fill.type = Image.Type.Sliced;
            fill.raycastTarget = false;
            Inset(fill.rectTransform, Border);

            return (root, frame, fill);
        }

        /// <summary>柔和的下方陰影，讓白邊方塊從淡色背景浮出來。</summary>
        private static void AddShadow(GameObject go)
        {
            var shadow = go.AddComponent<Shadow>();
            shadow.effectColor = ShadowColor;
            shadow.effectDistance = new Vector2(0f, -6f);
            shadow.useGraphicAlpha = true;
        }

        private static Sprite Icon(string name)
        {
            return Icons.TryGetValue(name, out var sprite) ? sprite : BabyAppUiSprites.EnsureIcon(name);
        }

        /// <summary>在圓形按鈕中間放一個深色圖示，大小是按鈕的 fraction。</summary>
        private static Image AddIcon(Transform button, string iconName, float fraction)
        {
            var icon = CreateImage("Icon", button, Icon(iconName), Ink);
            icon.preserveAspect = true;
            icon.raycastTarget = false;
            float half = 0.5f - fraction * 0.5f;
            Anchor(icon.rectTransform, new Vector2(half, half), new Vector2(1f - half, 1f - half));
            return icon;
        }

        // ---------- 小工具 ----------

        private static RectTransform CreateChild(string name, Transform parent)
        {
            var go = new GameObject(name, typeof(RectTransform));
            if (parent != null) go.transform.SetParent(parent, false);
            return (RectTransform)go.transform;
        }

        private static Image CreateImage(string name, Transform parent, Sprite sprite, Color color)
        {
            var rt = CreateChild(name, parent);
            var image = rt.gameObject.AddComponent<Image>();
            image.sprite = sprite;
            image.color = color;
            if (sprite == null) image.enabled = false; // 素材還沒接上時不要顯示白方塊
            return image;
        }

        /// <summary>
        /// 單純的色塊。背景不能用內建的圓角圖去拉滿全螢幕，
        /// 那個圓角會被放大成誇張的大弧形；不給 sprite 的 Image 畫出來就是乾淨的純色。
        /// </summary>
        private static Image CreateSolid(string name, Transform parent, Color color)
        {
            var rt = CreateChild(name, parent);
            var image = rt.gameObject.AddComponent<Image>();
            image.color = color;
            return image;
        }

        private static Text CreateText(string name, Transform parent, string content, int fontSize, Color color,
            bool shadowed = false)
        {
            var rt = CreateChild(name, parent);
            var text = rt.gameObject.AddComponent<Text>();
            text.text = content;
            text.font = _font;
            text.fontSize = fontSize;
            text.fontStyle = FontStyle.Bold;
            text.color = color;
            text.alignment = TextAnchor.MiddleCenter;
            text.horizontalOverflow = HorizontalWrapMode.Overflow;
            text.verticalOverflow = VerticalWrapMode.Overflow;
            text.raycastTarget = false;

            if (shadowed)
            {
                // 標題在淡色底上加一道白色的柔邊，像貼紙；在夜間深色底上也還看得清楚
                var outline = rt.gameObject.AddComponent<Outline>();
                outline.effectColor = new Color(1f, 1f, 1f, 0.9f);
                outline.effectDistance = new Vector2(3f, -3f);
            }
            return text;
        }

        /// <summary>文字跟著語言設定走。</summary>
        private static void Localize(Text text, string key)
        {
            text.gameObject.AddComponent<LocalizedText>().SetKey(key);
        }

        /// <summary>英文比中文長，字放不下就自動縮小。</summary>
        private static void FitText(Text text, int minSize)
        {
            text.resizeTextForBestFit = true;
            text.resizeTextMinSize = minSize;
            text.resizeTextMaxSize = text.fontSize;
            text.horizontalOverflow = HorizontalWrapMode.Wrap;
        }

        private static void Stretch(RectTransform rt)
        {
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.anchoredPosition = Vector2.zero;
            rt.sizeDelta = Vector2.zero;
        }

        /// <summary>貼滿父物件但四邊往內縮 inset。</summary>
        private static void Inset(RectTransform rt, float inset)
        {
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.offsetMin = new Vector2(inset, inset);
            rt.offsetMax = new Vector2(-inset, -inset);
        }

        /// <summary>用父物件的百分比定位，可再加左下／右上的像素留白。這是整個版面自適應的關鍵。</summary>
        private static void Anchor(RectTransform rt, Vector2 anchorMin, Vector2 anchorMax,
            Vector2 offsetMin = default, Vector2 offsetMax = default)
        {
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.offsetMin = offsetMin;
            rt.offsetMax = offsetMax;
        }

        private static void Size(RectTransform rt, Vector2 size)
        {
            rt.anchorMin = rt.anchorMax = rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
        }

        private static void Place(RectTransform rt, Vector2 anchorMin, Vector2 anchorMax,
            Vector2 anchoredPosition, Vector2 size)
        {
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
            rt.anchoredPosition = anchoredPosition;
        }

        /// <summary>
        /// 用 SerializedObject 把 [SerializeField] 的私有欄位接起來。
        /// 這樣程式裡的欄位可以保持私有，不必為了建場景把它們全開成 public。
        /// </summary>
        private static void Wire(Object target, params (string field, Object value)[] values)
        {
            var so = new SerializedObject(target);
            foreach (var pair in values)
            {
                var property = so.FindProperty(pair.field);
                if (property == null)
                {
                    Debug.LogError("[BabyApp] " + target.GetType().Name +
                                   " 上找不到欄位「" + pair.field + "」，接線失敗。");
                    continue;
                }
                property.objectReferenceValue = pair.value;
            }
            so.ApplyModifiedPropertiesWithoutUndo();
        }

        private static void WireArray(Object target, string field, params Object[] values)
        {
            var so = new SerializedObject(target);
            var property = so.FindProperty(field);
            if (property == null)
            {
                Debug.LogError("[BabyApp] " + target.GetType().Name +
                               " 上找不到陣列欄位「" + field + "」，接線失敗。");
                return;
            }
            property.arraySize = values.Length;
            for (int i = 0; i < values.Length; i++)
            {
                property.GetArrayElementAtIndex(i).objectReferenceValue = values[i];
            }
            so.ApplyModifiedPropertiesWithoutUndo();
        }

        /// <summary>接一個字串陣列欄位（WireArray 只接得了物件參照）。</summary>
        private static void WireStrings(Object target, string field, params string[] values)
        {
            var so = new SerializedObject(target);
            var property = so.FindProperty(field);
            if (property == null)
            {
                Debug.LogError("[BabyApp] " + target.GetType().Name +
                               " 上找不到陣列欄位「" + field + "」，接線失敗。");
                return;
            }
            property.arraySize = values.Length;
            for (int i = 0; i < values.Length; i++)
            {
                property.GetArrayElementAtIndex(i).stringValue = values[i];
            }
            so.ApplyModifiedPropertiesWithoutUndo();
        }

        private static void RegisterSceneInBuildSettings()
        {
            var scenes = new List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);

            if (scenes.Exists(s => s.path == BabyAppPaths.MainScene))
            {
                foreach (var s in scenes) s.enabled = s.path == BabyAppPaths.MainScene;
            }
            else
            {
                // Main 要排第一個，打包出來才會從首頁開始
                foreach (var s in scenes) s.enabled = false;
                scenes.Insert(0, new EditorBuildSettingsScene(BabyAppPaths.MainScene, true));
            }

            EditorBuildSettings.scenes = scenes.ToArray();
        }
    }
}
