using System;
using System.IO;
using UnityEditor;
using UnityEngine;

namespace BabyApp.EditorTools
{
    /// <summary>
    /// 介面用的圖示用程式畫出來存成 PNG：箭頭、房子、麥克風、橡皮擦、圖片、齒輪、放大鏡、數數、播放、卡片、腳掌、配對。
    /// 全部是白色剪影，放到 Image 上用顏色染；風格一致、不用等 AI 生圖也不用找素材包。
    /// 另外也畫顏色卡片組的色球。
    /// </summary>
    public static class BabyAppUiSprites
    {
        /// <summary>大圓角底圖的圓角半徑（像素）。所有方塊、卡片、面板都用這張九宮格拉。</summary>
        public const float RoundRectRadius = 72f;

        public static Sprite EnsureArrow() => EnsureIcon("arrow");

        /// <summary>白色大圓角方形，九宮格切，用來當所有方塊的底，角才會又大又柔。</summary>
        public static Sprite EnsureRoundRect()
        {
            string path = BabyAppPaths.UiArt + "/roundrect.png";
            var existing = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (existing != null) return existing;

            Directory.CreateDirectory(BabyAppPaths.UiArt);
            const int size = 256;
            float r = RoundRectRadius * 128f / size; // 畫布是 0～128 座標
            var canvas = new Canvas(size);
            canvas.Fill((x, y) => Inside.RoundRect(x, y, 0f, 0f, 128f, 128f, r));
            File.WriteAllBytes(path, canvas.ToPng(Color.white));
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
            return AssetDatabase.LoadAssetAtPath<Sprite>(path);
        }

        /// <summary>
        /// 一個乾淨的白色實心圓（Art/UI/circle.png，256 像素），所有圓形的東西共用：圓形按鈕的白邊與面、色球的外框、
        /// 長按鈕的進度圈。以前用的是 Unity 內建的 Knob：那張圖很小，邊緣還帶一圈灰，放大到按鈕的大小邊就糊了。
        /// 圓比畫布小一點點（留一像素的邊），圖設成平鋪時邊緣才不會從對面滲過來。
        /// </summary>
        public static Sprite EnsureCircle()
        {
            string path = BabyAppPaths.UiArt + "/circle.png";
            var existing = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (existing != null) return existing;

            Directory.CreateDirectory(BabyAppPaths.UiArt);
            var canvas = new Canvas(256);
            canvas.Fill((x, y) => Inside.Circle(x, y, 64f, 64f, 63.5f));
            File.WriteAllBytes(path, canvas.ToPng(Color.white));
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
            return AssetDatabase.LoadAssetAtPath<Sprite>(path);
        }

        /// <summary>
        /// 程式畫的蜂蜜小熊五張表情，存到 Art/Mascot 當佔位；AI 圖生好後同名覆蓋。
        /// 圓頭圓身、小耳朵、奶油色肚子與嘴巴、抱著藍色蜂蜜罐。已存在的檔跳過。
        /// </summary>
        public static void EnsureMascotPlaceholders()
        {
            Directory.CreateDirectory(BabyAppPaths.MascotArt);
            bool any = false;
            foreach (var pose in BabyAppPaths.MascotPoses)
            {
                string path = BabyAppPaths.MascotArt + "/" + pose + ".png";
                if (File.Exists(path)) continue;
                File.WriteAllBytes(path, DrawBear(pose.Replace("mascot_", "")));
                any = true;
            }
            if (any) AssetDatabase.Refresh();
        }

        private static byte[] DrawBear(string pose)
        {
            const int size = 512;
            var outline = new Canvas(size);   // 深色描邊（每個形狀放大一點）
            var fur = new Canvas(size);       // 金黃色
            var cream = new Canvas(size);     // 肚子、嘴巴、耳朵內側
            var pot = new Canvas(size);       // 藍色蜂蜜罐
            var ink = new Canvas(size);       // 眼睛、鼻子、嘴
            var white = new Canvas(size);     // 眼睛反光

            bool happy = pose == "happy", surprised = pose == "surprised", think = pose == "think", sleep = pose == "sleep";
            float armY = happy ? 76f : 50f;              // 開心時雙手舉高
            float rightArmX = think ? 86f : 96f;         // 思考時右手靠近下巴
            float rightArmY = think ? 68f : armY;
            float headTilt = sleep ? 6f : 0f;

            void Blob(float cx, float cy, float r, Canvas layer)
            {
                outline.Fill((x, y) => Inside.Circle(x, y, cx, cy, r + 2.2f));
                layer.Fill((x, y) => Inside.Circle(x, y, cx, cy, r));
            }

            // 腿、身體、手臂、頭、耳朵（後面的先畫）
            Blob(48f, 18f, 11f, fur);
            Blob(80f, 18f, 11f, fur);
            Blob(64f, 44f, 29f, fur);
            Blob(32f, armY, 10f, fur);
            Blob(rightArmX, rightArmY, 10f, fur);
            Blob(64f + headTilt * 0.3f, 84f, 31f, fur);
            Blob(40f, 109f, 11f, fur);
            Blob(88f, 109f, 11f, fur);
            cream.Fill((x, y) => Inside.Circle(x, y, 40f, 109f, 5.5f));
            cream.Fill((x, y) => Inside.Circle(x, y, 88f, 109f, 5.5f));

            // 肚子與嘴巴那塊
            cream.Fill((x, y) => Inside.Circle(x, y, 64f, 40f, 17f));
            cream.Fill((x, y) => Inside.Circle(x, y, 64f, 75f, 12f));

            // 蜂蜜罐：抱在身前偏右
            if (!happy)
            {
                outline.Fill((x, y) => Inside.RoundRect(x, y, 70f, 26f, 102f, 54f, 6f + 2.2f));
                pot.Fill((x, y) => Inside.RoundRect(x, y, 72f, 28f, 100f, 52f, 6f));
                outline.Fill((x, y) => Inside.RoundRect(x, y, 68f, 50f, 104f, 58f, 3f + 2.2f));
                pot.Fill((x, y) => Inside.RoundRect(x, y, 70f, 52f, 102f, 56f, 3f));
            }
            else
            {
                outline.Fill((x, y) => Inside.RoundRect(x, y, 96f, 4f, 124f, 28f, 6f + 2.2f));
                pot.Fill((x, y) => Inside.RoundRect(x, y, 98f, 6f, 122f, 26f, 6f));
            }

            // 鼻子
            ink.Fill((x, y) => Inside.Circle(x, y, 64f, 79f, 4.5f));

            // 眼睛
            float eyeY = 91f;
            if (sleep)
            {
                ink.Fill((x, y) => Inside.RoutedLine(x, y, 46f, eyeY, 58f, eyeY, 2.2f));
                ink.Fill((x, y) => Inside.RoutedLine(x, y, 70f, eyeY, 82f, eyeY, 2.2f));
            }
            else if (happy)
            {
                // 瞇瞇眼：上弧
                ink.Fill((x, y) => Inside.Circle(x, y, 52f, eyeY - 2f, 5.5f) && !Inside.Circle(x, y, 52f, eyeY - 4.5f, 5.5f));
                ink.Fill((x, y) => Inside.Circle(x, y, 76f, eyeY - 2f, 5.5f) && !Inside.Circle(x, y, 76f, eyeY - 4.5f, 5.5f));
            }
            else
            {
                float r = surprised ? 6f : 4.2f;
                float dx = think ? 1.5f : 0f, dy = think ? 1.5f : 0f;
                ink.Fill((x, y) => Inside.Circle(x, y, 52f + dx, eyeY + dy, r));
                ink.Fill((x, y) => Inside.Circle(x, y, 76f + dx, eyeY + dy, r));
                white.Fill((x, y) => Inside.Circle(x, y, 53.5f + dx, eyeY + 1.5f + dy, 1.6f));
                white.Fill((x, y) => Inside.Circle(x, y, 77.5f + dx, eyeY + 1.5f + dy, 1.6f));
            }

            // 嘴
            if (surprised) ink.Fill((x, y) => Inside.Circle(x, y, 64f, 70f, 3.5f));
            else if (happy) ink.Fill((x, y) => Inside.Circle(x, y, 64f, 71f, 5f) && y < 71f);
            else if (!sleep) ink.Fill((x, y) => Inside.Circle(x, y, 64f, 72f, 4.5f) && !Inside.Circle(x, y, 64f, 73.8f, 4.5f) && y < 72f);

            // 思考時頭上一個小問號（兩個點湊的）
            if (think)
            {
                ink.Fill((x, y) => Inside.Circle(x, y, 100f, 118f, 4f) && !Inside.Circle(x, y, 100f, 118f, 2f) && !(x < 100f && y < 118f));
                ink.Fill((x, y) => Inside.RoutedLine(x, y, 100f, 114f, 100f, 110f, 1.8f));
                ink.Fill((x, y) => Inside.Circle(x, y, 100f, 105f, 1.8f));
            }

            return Canvas.ComposeMany(
                (outline, new Color32(0x3A, 0x3A, 0x5A, 0xFF)),
                (fur, new Color32(0xFF, 0xC9, 0x4D, 0xFF)),
                (cream, new Color32(0xFF, 0xF0, 0xC8, 0xFF)),
                (pot, new Color32(0x5A, 0xA9, 0xE6, 0xFF)),
                (ink, new Color32(0x3A, 0x3A, 0x5A, 0xFF)),
                (white, new Color32(0xFF, 0xFF, 0xFF, 0xFF)));
        }

        public static Sprite EnsureIcon(string name)
        {
            // 256 像素：iPad 上首頁的圖示會畫到 160 像素以上，以前 128 的圖放大後邊緣有鋸齒。
            // 比這小的舊圖直接原地重畫（.meta 不動，所以參照不會斷）
            const int size = 256;
            string path = BabyAppPaths.UiArt + "/icon_" + name + ".png";
            var existing = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (existing != null && existing.texture.width >= size) return existing;

            Directory.CreateDirectory(BabyAppPaths.UiArt);
            var canvas = new Canvas(size);
            Draw(name, canvas);
            File.WriteAllBytes(path, canvas.ToPng(Color.white));
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
            return AssetDatabase.LoadAssetAtPath<Sprite>(path);
        }

        /// <summary>餵小熊的盤子：白色圓盤、中間一圈淡淡的米色盤底，平塗無框線。</summary>
        public static Sprite EnsurePlate()
        {
            string path = BabyAppPaths.UiArt + "/plate.png";
            var existing = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (existing != null) return existing;

            Directory.CreateDirectory(BabyAppPaths.UiArt);
            var rim = new Canvas(512);
            rim.Fill((x, y) => Inside.Circle(x, y, 64, 64, 62));
            var well = new Canvas(512);
            well.Fill((x, y) => Inside.Circle(x, y, 64, 64, 46));
            File.WriteAllBytes(path, Canvas.ComposeMany(
                (rim, Color.white),
                (well, new Color32(0xF3, 0xEE, 0xE2, 0xFF))));
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
            return AssetDatabase.LoadAssetAtPath<Sprite>(path);
        }

        /// <summary>顏色卡片組的八顆色球，存到 Art/Cards/Colors，檔名就是卡片代號。</summary>
        public static void EnsureColorCards()
        {
            string folder = BabyAppPaths.CardArt + "/Colors";
            Directory.CreateDirectory(folder);
            bool any = false;

            foreach (var pair in BabyApp.Data.ColorPalette.All)
            {
                string id = pair.Key;
                Color32 color = pair.Value;
                string path = folder + "/" + id + ".png";
                if (File.Exists(path)) continue;

                // 一顆圓球加左上角一點反光，像玻璃彈珠
                var ball = new Canvas(512);
                ball.Fill((x, y) => Inside.Circle(x, y, 256, 256, 210));
                var highlight = new Canvas(512);
                highlight.Fill((x, y) => Inside.Circle(x, y, 190, 330, 58));

                File.WriteAllBytes(path, Canvas.Compose(ball, color, highlight, new Color(1f, 1f, 1f, 0.45f)));
                any = true;
            }
            if (any) AssetDatabase.Refresh();
        }

        // 形狀卡：(卡片代號, 顏色, 畫法)。Pok Pok 風的平塗色塊，一個形狀一個顏色、沒有框線。
        // 座標 0～128、y 往上，跟圖示同一套。
        private static readonly (string id, Color32 color, Func<float, float, bool> inside)[] ShapeCards =
        {
            ("shape_circle", new Color32(0xF2, 0x66, 0x4B, 0xFF), (x, y) => Inside.Circle(x, y, 64, 64, 50)),
            ("shape_square", new Color32(0x3F, 0x8F, 0xD8, 0xFF), (x, y) => Inside.RoundRect(x, y, 18, 18, 110, 110, 5)),
            ("shape_triangle", new Color32(0xF6, 0xC2, 0x3E, 0xFF), (x, y) => Inside.Polygon(x, y, (64, 112), (12, 22), (116, 22))),
            ("shape_rectangle", new Color32(0x4B, 0xAF, 0x7A, 0xFF), (x, y) => Inside.RoundRect(x, y, 8, 34, 120, 94, 5)),
            ("shape_star", new Color32(0xF5, 0x9A, 0x3C, 0xFF), (x, y) => Inside.Polygon(x, y, StarPoints)),
            ("shape_heart", new Color32(0xEE, 0x6F, 0xA0, 0xFF), InsideHeart),
            ("shape_oval", new Color32(0x8E, 0x6F, 0xD1, 0xFF), (x, y) =>
            {
                float u = (x - 64f) / 56f, v = (y - 64f) / 36f;
                return u * u + v * v <= 1f;
            }),
            ("shape_diamond", new Color32(0x2F, 0xB3, 0xB0, 0xFF), (x, y) => Inside.Polygon(x, y, (64, 118), (104, 64), (64, 10), (24, 64)))
        };

        // 五角星：外圈半徑 56、內圈 23，尖端朝上
        private static readonly (float x, float y)[] StarPoints = BuildStar(64f, 60f, 56f, 23f);

        private static (float x, float y)[] BuildStar(float cx, float cy, float outer, float inner)
        {
            var points = new (float x, float y)[10];
            for (int i = 0; i < 10; i++)
            {
                float angle = (90f + i * 36f) * Mathf.Deg2Rad;
                float r = i % 2 == 0 ? outer : inner;
                points[i] = (cx + Mathf.Cos(angle) * r, cy + Mathf.Sin(angle) * r);
            }
            return points;
        }

        // 愛心用隱函數 (u²+v²−1)³ − u²v³ ≤ 0，比兩個圓加三角形拼出來的圓滑
        private static bool InsideHeart(float x, float y)
        {
            float u = (x - 64f) / 44f, v = (y - 56f) / 44f;
            float a = u * u + v * v - 1f;
            return a * a * a - u * u * v * v * v <= 0f;
        }

        /// <summary>形狀卡片組的八張圖與封面，存到 Art/Cards/Shapes 與 Art/Covers，檔名就是卡片代號。檔案在就不重畫。</summary>
        public static void EnsureShapeCards()
        {
            string folder = BabyAppPaths.CardArt + "/Shapes";
            Directory.CreateDirectory(folder);
            bool any = false;

            foreach (var (id, color, inside) in ShapeCards)
            {
                string path = folder + "/" + id + ".png";
                if (File.Exists(path)) continue;

                var canvas = new Canvas(512);
                canvas.Fill(inside);
                File.WriteAllBytes(path, canvas.ToPng(color));
                any = true;
            }

            // 封面：圓、方、三角疊在一起
            string cover = BabyAppPaths.CoverArt + "/cover_shapes.png";
            if (!File.Exists(cover))
            {
                Directory.CreateDirectory(BabyAppPaths.CoverArt);
                var square = new Canvas(512);
                square.Fill((x, y) => Inside.RoundRect(x, y, 62, 56, 118, 112, 5));
                var circle = new Canvas(512);
                circle.Fill((x, y) => Inside.Circle(x, y, 42, 84, 30));
                var triangle = new Canvas(512);
                triangle.Fill((x, y) => Inside.Polygon(x, y, (62, 66), (22, 10), (102, 10)));
                File.WriteAllBytes(cover, Canvas.ComposeMany(
                    (square, ShapeCards[1].color),
                    (circle, ShapeCards[0].color),
                    (triangle, ShapeCards[2].color)));
                any = true;
            }

            if (any) AssetDatabase.Refresh();
        }

        // ---------- 工地的土、箱子、吊鉤 ----------

        public static string SitePath(string name) => BabyAppPaths.SiteArt + "/site_" + name + ".png";

        /// <summary>
        /// 工地用的小東西（pile 土堆、clump 土塊、box 木箱、hook 吊鉤），存到 Art/Site/site_{name}.png。
        /// 一樣是平塗色塊、沒有框線；檔案在就不重畫，想改樣子就刪掉 PNG（留著 .meta）再重建場景。
        /// </summary>
        public static Sprite EnsureSiteArt(string name)
        {
            string path = SitePath(name);
            var existing = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (existing != null) return existing;

            var png = DrawSite(name);
            if (png == null)
            {
                Debug.LogWarning("[BabyApp] 工地的 " + name + " 沒有畫法（BabyAppUiSprites.DrawSite）。");
                return null;
            }
            Directory.CreateDirectory(BabyAppPaths.SiteArt);
            File.WriteAllBytes(path, png);
            // 第一次連資料夾都是新的，要整個重新整理 Unity 才認得
            AssetDatabase.Refresh();
            return AssetDatabase.LoadAssetAtPath<Sprite>(path);
        }

        // 座標 0～128、y 往上，跟圖示同一套
        private static byte[] DrawSite(string name)
        {
            Color32 soil = Hex(0xB5814F), soilDark = Hex(0x9C6A3D);
            Color32 wood = Hex(0xE8A65A), woodDark = Hex(0xC98642), steel = Hex(0x46526B);

            switch (name)
            {
                case "pile":
                {
                    // 土堆：貼著畫布底邊的半個橢圓，只佔下面 0.47；上面幾顆深一階的土塊
                    Func<float, float, bool> dome = (x, y) =>
                    {
                        float dx = (x - 64f) / 63f, dy = y / 60f;
                        return dx * dx + dy * dy <= 1f;
                    };
                    return Canvas.ComposeMany(
                        (Layer(dome), soil),
                        (Layer((x, y) => dome(x, y) && (Inside.Circle(x, y, 38, 20, 9) || Inside.Circle(x, y, 76, 34, 11) ||
                                                        Inside.Circle(x, y, 100, 12, 8) || Inside.Circle(x, y, 58, 5, 8))), soilDark));
                }

                case "clump":
                    // 一塊飛出去的土：三個疊在一起的圓
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Inside.Circle(x, y, 50, 62, 36) || Inside.Circle(x, y, 84, 72, 30) ||
                                         Inside.Circle(x, y, 72, 42, 30)), soilDark),
                        (Layer((x, y) => Inside.Circle(x, y, 54, 72, 11)), soil));

                case "box":
                {
                    // 木箱：兩條直木條、一條橫帶，頂上一個吊環（環的中心在畫布高 0.86）
                    Func<float, float, bool> body = (x, y) => Inside.RoundRect(x, y, 6, 0, 122, 92, 10);
                    return Canvas.ComposeMany(
                        (Layer((x, y) => (Inside.Circle(x, y, 64, 110, 14) && !Inside.Circle(x, y, 64, 110, 7)) ||
                                         Inside.Rect(x, y, 59, 88, 69, 98)), steel),
                        (Layer(body), wood),
                        (Layer((x, y) => body(x, y) && (Inside.Rect(x, y, 30, 0, 42, 92) || Inside.Rect(x, y, 86, 0, 98, 92) ||
                                                        Inside.Rect(x, y, 6, 40, 122, 52))), woodDark));
                }

                case "hook":
                    // 小吊鉤：上面一個接繩子的圓眼、一段直柄、下面往左彎上來的 J 形（勾點大約在從上往下 0.75）
                    return Canvas.ComposeMany(
                        (Layer((x, y) =>
                            (Inside.Circle(x, y, 64, 110, 12) && !Inside.Circle(x, y, 64, 110, 5)) ||
                            Inside.Rect(x, y, 58.5f, 46, 69.5f, 100) ||
                            (Inside.Circle(x, y, 48.5f, 46, 21) && !Inside.Circle(x, y, 48.5f, 46, 10) &&
                             (y <= 46f || (x < 40f && y < 58f)))), steel));

                default:
                    return null;
            }
        }

        // ---------- 兒歌的圖 ----------

        public static string SongArtPath(string name) => BabyAppPaths.SongArt + "/song_" + name + ".png";

        // 這幾首歌的格子直接借卡片的圖（王老先生的農場 → 牛、划小船 → 船、公車輪子轉呀轉 → 公車）
        private static readonly (string song, string card)[] BorrowedSongArt =
        {
            ("farm", BabyAppPaths.CardArt + "/Animals/animal_cow.png"),
            ("boat", BabyAppPaths.CardArt + "/Vehicles/vehicle_boat.png"),
            ("bus", BabyAppPaths.CardArt + "/Vehicles/vehicle_bus.png")
        };

        /// <summary>
        /// 兒歌頁的圖：每首歌一張（Art/Songs/song_{id}.png）加一個會飄的音符（song_note.png，白色，執行時染色）。
        /// 一樣是平塗色塊、沒有框線；檔案在就不重畫，想換成 AI 畫的就丟同名 PNG（主體置中、填滿畫布）。
        /// </summary>
        public static void EnsureSongArt()
        {
            Directory.CreateDirectory(BabyAppPaths.SongArt);
            bool any = false;

            string notePath = SongArtPath("note");
            if (!File.Exists(notePath))
            {
                // 一個八分音符：斜斜的符頭、符桿、一片符尾
                var note = new Canvas(256);
                note.Fill((x, y) => Inside.TiltedEllipse(x, y, 46, 34, 22, 16, 20f));
                note.Fill((x, y) => Inside.Rect(x, y, 60, 36, 70, 110));
                note.Fill((x, y) => Inside.Polygon(x, y, (70, 110), (98, 86), (96, 72), (70, 92)));
                File.WriteAllBytes(notePath, note.ToPng(Color.white));
                any = true;
            }

            foreach (var song in BabyApp.Data.SongBook.All)
            {
                string path = SongArtPath(song.Id);
                if (File.Exists(path)) continue;

                string borrowed = null;
                foreach (var (id, card) in BorrowedSongArt)
                {
                    if (id == song.Id) borrowed = card;
                }
                if (borrowed != null)
                {
                    if (File.Exists(borrowed))
                    {
                        File.Copy(borrowed, path);
                        any = true;
                    }
                    else Debug.LogWarning("[BabyApp] 兒歌 " + song.Id + " 的圖要借 " + borrowed + "，但它不在。");
                    continue;
                }

                var png = DrawSongArt(song.Id);
                if (png == null)
                {
                    Debug.LogWarning("[BabyApp] 兒歌 " + song.Id + " 沒有圖也沒有畫法：丟一張 " + path + "，或在 BabyAppUiSprites.DrawSongArt 加畫法。");
                    continue;
                }
                File.WriteAllBytes(path, png);
                any = true;
            }

            if (any) AssetDatabase.Refresh();
        }

        // 座標 0～128、y 往上，跟圖示同一套
        private static byte[] DrawSongArt(string id)
        {
            switch (id)
            {
                case "twinkle":
                {
                    // 一顆胖胖的黃星星，旁邊兩個小閃光
                    var star = BuildStar(64f, 62f, 54f, 24f);
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Sparkle(x, y, 22, 104, 11) || Sparkle(x, y, 108, 26, 9)), Hex(0xFFF3B0)),
                        (Layer((x, y) => Inside.Polygon(x, y, star)), Hex(0xFFD45C)));
                }

                case "tigers":
                {
                    // 兩個老虎頭，左後一個、右前一個；一層一層疊，前面那隻的臉才蓋得住後面那隻的條紋
                    var layers = new System.Collections.Generic.List<(Canvas, Color)>();
                    AddTigerHead(layers, 44f, 60f, 28f);
                    AddTigerHead(layers, 86f, 52f, 32f);
                    return Canvas.ComposeMany(layers.ToArray());
                }

                case "lamb":
                {
                    // 一隻側面的小綿羊：一團白毛、深色的臉與四條腿，頭頂再一小撮毛
                    Color32 wool = Hex(0xFFFBF0), dark = Hex(0x4A4A6A);
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Inside.RoundRect(x, y, 48, 14, 57, 46, 4) || Inside.RoundRect(x, y, 62, 14, 71, 46, 4) ||
                                         Inside.RoundRect(x, y, 82, 14, 91, 46, 4) || Inside.RoundRect(x, y, 96, 14, 105, 46, 4)), dark),
                        (Layer((x, y) => Inside.Circle(x, y, 54, 54, 20) || Inside.Circle(x, y, 78, 50, 22) ||
                                         Inside.Circle(x, y, 98, 58, 18) || Inside.Circle(x, y, 64, 74, 20) ||
                                         Inside.Circle(x, y, 88, 76, 19) || Inside.Circle(x, y, 46, 70, 14) ||
                                         Inside.Circle(x, y, 114, 64, 8)), wool),
                        (Layer((x, y) => Inside.TiltedEllipse(x, y, 30, 64, 14, 17, 8f) ||
                                         Inside.TiltedEllipse(x, y, 14, 72, 9, 5, -25f) ||
                                         Inside.TiltedEllipse(x, y, 45, 77, 9, 5, 25f)), dark),
                        (Layer((x, y) => Inside.Circle(x, y, 30, 83, 10) || Inside.Circle(x, y, 24, 65, 2.6f) ||
                                         Inside.Circle(x, y, 35, 65, 2.6f)), wool));
                }

                case "bridge":
                {
                    // 兩座塔、一條橋面、兩條斜的吊索，底下一條河
                    Color32 stone = Hex(0x7A86B8), roof = Hex(0x4F5A8C), deck = Hex(0xE2574C), water = Hex(0x6FCBFF), light = Hex(0xFFF3D6);
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Inside.RoundRect(x, y, 6, 8, 122, 28, 10)), water),
                        (Layer((x, y) => Inside.RoutedLine(x, y, 32, 88, 6, 52, 2.2f) || Inside.RoutedLine(x, y, 96, 88, 122, 52, 2.2f) ||
                                         Inside.Rect(x, y, 48, 80, 80, 86)), roof),
                        (Layer((x, y) => Inside.Rect(x, y, 28, 22, 50, 94) || Inside.Rect(x, y, 78, 22, 100, 94)), stone),
                        (Layer((x, y) => Inside.Polygon(x, y, (24, 94), (54, 94), (39, 118)) ||
                                         Inside.Polygon(x, y, (74, 94), (104, 94), (89, 118))), roof),
                        (Layer((x, y) => Inside.RoundRect(x, y, 4, 42, 124, 53, 3)), deck),
                        (Layer((x, y) => Inside.RoundRect(x, y, 35, 62, 43, 78, 4) || Inside.RoundRect(x, y, 85, 62, 93, 78, 4)), light));
                }

                case "spider":
                {
                    // 一隻吊在絲上的小蜘蛛：圓身體、八隻彎彎的腳、兩顆大眼睛、一點腮紅
                    Color32 body = Hex(0x4A4A6A), white = Hex(0xFFFBF0), blush = Hex(0xFF9EC4);
                    // 左邊四隻腳：身體 → 膝蓋 → 腳尖；右邊是鏡射
                    var legs = new (float ax, float ay, float kx, float ky, float fx, float fy)[]
                    {
                        (50, 66, 28, 86, 14, 72), (46, 58, 22, 66, 8, 50), (46, 50, 22, 42, 10, 24), (52, 42, 34, 26, 26, 8)
                    };
                    Func<float, float, bool> leg = (x, y) =>
                    {
                        foreach (var l in legs)
                        {
                            if (Inside.RoutedLine(x, y, l.ax, l.ay, l.kx, l.ky, 3.4f) || Inside.RoutedLine(x, y, l.kx, l.ky, l.fx, l.fy, 3.4f) ||
                                Inside.RoutedLine(x, y, 128 - l.ax, l.ay, 128 - l.kx, l.ky, 3.4f) ||
                                Inside.RoutedLine(x, y, 128 - l.kx, l.ky, 128 - l.fx, l.fy, 3.4f)) return true;
                        }
                        return false;
                    };
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Inside.Rect(x, y, 62.4f, 76, 65.6f, 128)), white),
                        (Layer((x, y) => leg(x, y) || Inside.Circle(x, y, 64, 54, 27)), body),
                        (Layer((x, y) => Inside.Circle(x, y, 53, 60, 9) || Inside.Circle(x, y, 75, 60, 9) ||
                                         (Inside.Circle(x, y, 64, 46, 8) && !Inside.Circle(x, y, 64, 50, 8.5f))), white),
                        (Layer((x, y) => Inside.Circle(x, y, 55, 58, 4.2f) || Inside.Circle(x, y, 77, 58, 4.2f)), body),
                        (Layer((x, y) => Inside.Circle(x, y, 44, 46, 4.5f) || Inside.Circle(x, y, 84, 46, 4.5f)), blush));
                }

                case "birthday":
                {
                    // 盤子上的一個蛋糕：兩層蛋糕夾一條草莓醬、粉紅奶油往下滴、三根蠟燭
                    Color32 plate = Hex(0xFFFBF0), sponge = Hex(0xF6C177), jam = Hex(0xE2574C), cream = Hex(0xFF8FB4);
                    Color32 flame = Hex(0xFFD45C), blue = Hex(0x5AA9E6), green = Hex(0x6CC788);
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Inside.RoundRect(x, y, 6, 8, 122, 20, 6)), plate),
                        (Layer((x, y) => Inside.RoundRect(x, y, 20, 16, 108, 70, 8)), sponge),
                        (Layer((x, y) => Inside.Rect(x, y, 20, 36, 108, 43)), jam),
                        (Layer((x, y) => Inside.RoundRect(x, y, 16, 58, 112, 78, 10) || Inside.Circle(x, y, 32, 58, 8) ||
                                         Inside.Circle(x, y, 54, 56, 9) || Inside.Circle(x, y, 78, 58, 8) || Inside.Circle(x, y, 98, 56, 8)), cream),
                        (Layer((x, y) => Inside.RoundRect(x, y, 36, 76, 45, 100, 3) || Inside.RoundRect(x, y, 83, 76, 92, 100, 3)), blue),
                        (Layer((x, y) => Inside.RoundRect(x, y, 59.5f, 76, 68.5f, 104, 3)), green),
                        (Layer((x, y) => Inside.TiltedEllipse(x, y, 40.5f, 109, 5.5f, 8.5f, 0f) || Inside.TiltedEllipse(x, y, 87.5f, 109, 5.5f, 8.5f, 0f) ||
                                         Inside.TiltedEllipse(x, y, 64, 113, 5.5f, 8.5f, 0f)), flame));
                }

                default:
                    return null;
            }
        }

        // 四個尖角的小閃光
        private static bool Sparkle(float x, float y, float cx, float cy, float r)
        {
            float k = r * 0.28f;
            return Inside.Polygon(x, y, (cx, cy + r), (cx + k, cy + k), (cx + r, cy), (cx + k, cy - k),
                (cx, cy - r), (cx - k, cy - k), (cx - r, cy), (cx - k, cy + k));
        }

        private static void AddTigerHead(System.Collections.Generic.List<(Canvas, Color)> layers, float cx, float cy, float r)
        {
            Color32 orange = Hex(0xF5A04A), cream = Hex(0xFFE7C2), brown = Hex(0x8A4B1F), ink = Hex(0x3A3A5A);
            Func<float, float, bool> face = (x, y) => Inside.Circle(x, y, cx, cy, r);

            layers.Add((Layer((x, y) => face(x, y) ||
                                        Inside.Circle(x, y, cx - 0.72f * r, cy + 0.78f * r, 0.34f * r) ||
                                        Inside.Circle(x, y, cx + 0.72f * r, cy + 0.78f * r, 0.34f * r)), orange));
            layers.Add((Layer((x, y) => Inside.Circle(x, y, cx - 0.72f * r, cy + 0.78f * r, 0.18f * r) ||
                                        Inside.Circle(x, y, cx + 0.72f * r, cy + 0.78f * r, 0.18f * r) ||
                                        Inside.Circle(x, y, cx - 0.22f * r, cy - 0.35f * r, 0.30f * r) ||
                                        Inside.Circle(x, y, cx + 0.22f * r, cy - 0.35f * r, 0.30f * r)), cream));
            // 額頭三條、臉頰各一條；都切在臉的圓裡面
            layers.Add((Layer((x, y) => face(x, y) && (
                Inside.RoundRect(x, y, cx - 0.06f * r, cy + 0.46f * r, cx + 0.06f * r, cy + 0.78f * r, 0.06f * r) ||
                Inside.RoundRect(x, y, cx - 0.30f * r, cy + 0.46f * r, cx - 0.20f * r, cy + 0.70f * r, 0.05f * r) ||
                Inside.RoundRect(x, y, cx + 0.20f * r, cy + 0.46f * r, cx + 0.30f * r, cy + 0.70f * r, 0.05f * r) ||
                Inside.RotatedRect(x, y, cx - 0.85f * r, cy - 0.05f * r, 0.30f * r, 0.08f * r, -15f) ||
                Inside.RotatedRect(x, y, cx + 0.85f * r, cy - 0.05f * r, 0.30f * r, 0.08f * r, 15f))), brown));
            layers.Add((Layer((x, y) => Inside.Circle(x, y, cx - 0.36f * r, cy + 0.12f * r, 0.09f * r) ||
                                        Inside.Circle(x, y, cx + 0.36f * r, cy + 0.12f * r, 0.09f * r) ||
                                        Inside.Polygon(x, y, (cx - 0.12f * r, cy - 0.12f * r), (cx + 0.12f * r, cy - 0.12f * r),
                                            (cx, cy - 0.26f * r))), ink));
        }

        // ---------- 會動的背景 ----------

        public static string AmbientPath(string name) => BabyAppPaths.AmbientArt + "/ambient_" + name + ".png";

        /// <summary>
        /// 背景那一層的圖（Art/Ambient/ambient_{name}.png）：blob 是飄的大色塊（白的，執行時染色調透明度）、
        /// cloud／bubble／star 是可以點的飄浮物、ring 是點空白處冒出來的漣漪（白的）。
        /// 一樣是平塗、沒有框線、沒有漸層；檔案在就不重畫，要改樣子就刪 PNG（留著 .meta）再重建場景。
        /// </summary>
        public static void EnsureAmbientArt()
        {
            Directory.CreateDirectory(BabyAppPaths.AmbientArt);
            bool any = false;
            foreach (string name in new[] { "blob", "cloud", "bubble", "star", "ring" })
            {
                string path = AmbientPath(name);
                if (File.Exists(path)) continue;
                File.WriteAllBytes(path, DrawAmbient(name));
                any = true;
            }
            if (any) AssetDatabase.Refresh();
        }

        // 座標 0～128、y 往上，跟圖示同一套
        private static byte[] DrawAmbient(string name)
        {
            switch (name)
            {
                case "blob":
                    // 四個圓疊成一團不規則的軟色塊
                    return Layer((x, y) => Inside.Circle(x, y, 52, 60, 40) || Inside.Circle(x, y, 82, 72, 34) ||
                                           Inside.Circle(x, y, 74, 46, 36) || Inside.Circle(x, y, 46, 84, 28)).ToPng(Color.white);

                case "cloud":
                {
                    // 白雲，下緣留一道淡藍灰：同一個形狀往上挪一點疊上去，露出來的底就是那道邊
                    Func<float, float, bool> shape = (x, y) => Inside.RoundRect(x, y, 12, 34, 116, 70, 18) ||
                        Inside.Circle(x, y, 44, 70, 24) || Inside.Circle(x, y, 72, 78, 28) || Inside.Circle(x, y, 96, 66, 18);
                    return Canvas.ComposeMany(
                        (Layer(shape), Hex(0xD6E4F3)),
                        (Layer((x, y) => shape(x, y) && shape(x, y - 9f)), Color.white));
                }

                case "bubble":
                    // 半透明的球、白色的外圈、左上一小塊反光
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Inside.Circle(x, y, 64, 64, 58)), new Color(1f, 1f, 1f, 0.30f)),
                        (Layer((x, y) => Inside.Circle(x, y, 64, 64, 58) && !Inside.Circle(x, y, 64, 64, 51)), new Color(1f, 1f, 1f, 0.85f)),
                        (Layer((x, y) => Inside.TiltedEllipse(x, y, 43, 87, 11, 6, 40f)), new Color(1f, 1f, 1f, 0.9f)));

                case "star":
                {
                    var outer = BuildStar(64f, 62f, 58f, 27f);
                    var inner = BuildStar(64f, 62f, 36f, 17f);
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Inside.Polygon(x, y, outer)), Hex(0xFFC94D)),
                        (Layer((x, y) => Inside.Polygon(x, y, inner)), Hex(0xFFE29A)));
                }

                default:
                    // ring：一圈細細的圓環
                    return Layer((x, y) => Inside.Circle(x, y, 64, 64, 60) && !Inside.Circle(x, y, 64, 64, 53)).ToPng(Color.white);
            }
        }

        // ---------- 紙娃娃的配件 ----------

        private static Color32 Hex(uint rgb)
        {
            return new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 0xFF);
        }

        private static Canvas Layer(Func<float, float, bool> inside)
        {
            var c = new Canvas(512);
            c.Fill(inside);
            return c;
        }

        public static string OutfitPath(string id) => BabyAppPaths.OutfitArt + "/outfit_" + id + ".png";

        /// <summary>
        /// 小熊的配件圖（Outfit.All 的每一樣），存到 Art/Outfits/outfit_{id}.png。Pok Pok 風的平塗色塊、沒有框線，
        /// 每張都是「配件置中、填滿自己的畫布」，戴在頭上的位置寫在 Outfit.All。
        /// 檔案在就不重畫：想換成 AI 畫的，丟同名 PNG 進來就好；想重畫就刪掉再重建場景。
        /// </summary>
        public static void EnsureOutfitArt()
        {
            Directory.CreateDirectory(BabyAppPaths.OutfitArt);
            bool any = false;
            foreach (var item in BabyApp.Core.Outfit.All)
            {
                string path = OutfitPath(item.Id);
                if (File.Exists(path)) continue;

                var png = DrawOutfit(item.Id);
                if (png == null)
                {
                    Debug.LogWarning("[BabyApp] 配件 " + item.Id + " 沒有畫法（BabyAppUiSprites.DrawOutfit），也沒有 " + path + "。");
                    continue;
                }
                File.WriteAllBytes(path, png);
                any = true;
            }
            if (any) AssetDatabase.Refresh();
        }

        // 座標 0～128、y 往上，跟圖示同一套
        private static byte[] DrawOutfit(string id)
        {
            Color32 red = Hex(0xF2664B), pink = Hex(0xEE6FA0), blue = Hex(0x3F8FD8), yellow = Hex(0xF6C23E);
            Color32 cream = Hex(0xF3EEDF);

            switch (id)
            {
                case "hat":
                {
                    // 尖尖的派對帽：斜條紋、帽簷、頂端一顆毛球
                    Func<float, float, bool> cone = (x, y) => Inside.Polygon(x, y, (64, 118), (24, 20), (104, 20));
                    return Canvas.ComposeMany(
                        (Layer(cone), pink),
                        (Layer((x, y) => cone(x, y) && (Inside.RotatedRect(x, y, 64, 46, 140, 12, 18f) ||
                                                        Inside.RotatedRect(x, y, 64, 80, 140, 12, 18f))), yellow),
                        (Layer((x, y) => Inside.RoundRect(x, y, 16, 10, 112, 26, 8)), blue),
                        (Layer((x, y) => Inside.Circle(x, y, 64, 114, 12)), cream));
                }

                case "crown":
                    return Canvas.ComposeMany(
                        (Layer((x, y) => Inside.Polygon(x, y, (14, 24), (114, 24), (116, 96), (90, 60), (64, 104), (38, 60), (12, 96))), Hex(0xF59A3C)),
                        (Layer((x, y) => Inside.RoundRect(x, y, 12, 18, 116, 40, 6)), Hex(0xE07B2A)),
                        (Layer((x, y) => Inside.Circle(x, y, 12, 98, 8) || Inside.Circle(x, y, 64, 106, 8) || Inside.Circle(x, y, 116, 98, 8)), red),
                        (Layer((x, y) => Inside.Circle(x, y, 64, 29, 7)), Hex(0x5AA9E6)),
                        (Layer((x, y) => Inside.Circle(x, y, 36, 29, 5) || Inside.Circle(x, y, 92, 29, 5)), cream));

                case "bow":
                    return Canvas.ComposeMany(
                        // 兩片翅膀：往中間收的三角形，外側接一條圓角邊，角才不會尖
                        (Layer((x, y) => Inside.Polygon(x, y, (64, 64), (16, 104), (16, 24)) ||
                                         Inside.Polygon(x, y, (64, 64), (112, 104), (112, 24)) ||
                                         Inside.RoundRect(x, y, 6, 24, 30, 104, 12) ||
                                         Inside.RoundRect(x, y, 98, 24, 122, 104, 12)), red),
                        (Layer((x, y) => Inside.RoundRect(x, y, 48, 44, 80, 84, 14)), Hex(0xD4472F)));

                case "flower":
                    return Canvas.ComposeMany(
                        (Layer((x, y) =>
                        {
                            for (int i = 0; i < 5; i++)
                            {
                                float angle = (90f + i * 72f) * Mathf.Deg2Rad;
                                if (Inside.Circle(x, y, 64f + Mathf.Cos(angle) * 32f, 64f + Mathf.Sin(angle) * 32f, 24f)) return true;
                            }
                            return false;
                        }), pink),
                        (Layer((x, y) => Inside.Circle(x, y, 64, 64, 19)), yellow));

                case "glasses":
                {
                    // 兩個圓框中間一段鼻樑；鏡片不上色（試過淡白色，會把後面的眼珠蓋成灰的）
                    var frame = new Canvas(512);
                    frame.Fill((x, y) => Inside.Circle(x, y, 34, 64, 29) || Inside.Circle(x, y, 94, 64, 29) ||
                                         Inside.RoundRect(x, y, 56, 62, 72, 72, 4));
                    frame.Cut((x, y) => Inside.Circle(x, y, 34, 64, 20) || Inside.Circle(x, y, 94, 64, 20));
                    return frame.ToPng(red);
                }

                case "sunglasses":
                {
                    Func<float, float, bool> lenses = (x, y) => Inside.RoundRect(x, y, 4, 40, 56, 90, 22) ||
                                                              Inside.RoundRect(x, y, 72, 40, 124, 90, 22);
                    // 鏡片不塗死：留一點透，底下的眼睛（笑眼、閉眼）還隱約看得到表情
                    Color ink = new Color32(0x3A, 0x3A, 0x5A, 0xFF);
                    Color lens = new Color(ink.r, ink.g, ink.b, 0.78f);
                    return Canvas.ComposeMany(
                        (Layer(lenses), lens),
                        (Layer((x, y) => !lenses(x, y) && Inside.RoundRect(x, y, 50, 70, 78, 82, 5)), ink),
                        (Layer((x, y) => lenses(x, y) && (Inside.RotatedRect(x, y, 22, 68, 7, 60, -35f) ||
                                                          Inside.RotatedRect(x, y, 90, 68, 7, 60, -35f))), new Color(1f, 1f, 1f, 0.3f)));
                }

                default:
                    return null;
            }
        }

        // ---------- 每個圖示的畫法（座標 0～128，y 往上）----------

        private static void Draw(string name, Canvas c)
        {
            switch (name)
            {
                case "arrow":
                    c.Fill((x, y) => Inside.Polygon(x, y, (26, 14), (26, 114), (110, 64)));
                    break;

                case "house":
                    c.Fill((x, y) => Inside.Rect(x, y, 84, 70, 96, 104));              // 煙囪
                    c.Fill((x, y) => Inside.Rect(x, y, 30, 22, 98, 72));               // 房身
                    c.Fill((x, y) => Inside.Polygon(x, y, (16, 68), (64, 114), (112, 68))); // 屋頂
                    c.Cut((x, y) => Inside.Rect(x, y, 54, 22, 74, 54));                // 門
                    break;

                case "mic":
                    c.Fill((x, y) => Inside.Circle(x, y, 64, 56, 28));                 // 外弧
                    c.Cut((x, y) => Inside.Circle(x, y, 64, 56, 20));
                    c.Cut((x, y) => Inside.Rect(x, y, 0, 56, 128, 128));               // 只留下半圈
                    c.Fill((x, y) => Inside.Rect(x, y, 50, 56, 78, 100));              // 麥克風頭
                    c.Fill((x, y) => Inside.Circle(x, y, 64, 100, 14));
                    c.Fill((x, y) => Inside.Circle(x, y, 64, 56, 14));
                    c.Fill((x, y) => Inside.Rect(x, y, 60, 24, 68, 36));               // 桿
                    c.Fill((x, y) => Inside.Rect(x, y, 44, 18, 84, 26));               // 底座
                    break;

                case "eraser":
                    c.Fill((x, y) => Inside.RotatedRect(x, y, 64, 64, 88, 42, 40f));
                    c.Cut((x, y) => Inside.RotatedRect(x, y, 76, 76, 6, 46, 40f));     // 一條縫，看得出是兩截
                    break;

                case "picture":
                    c.Fill((x, y) => Inside.Rect(x, y, 14, 22, 114, 106));             // 框
                    c.Cut((x, y) => Inside.Rect(x, y, 26, 34, 102, 94));
                    c.Fill((x, y) => Inside.Polygon(x, y, (28, 36), (56, 76), (72, 58), (100, 36))); // 山
                    c.Fill((x, y) => Inside.Circle(x, y, 86, 80, 9));                  // 太陽
                    break;

                case "gear":
                    for (int i = 0; i < 8; i++)
                    {
                        float angle = i * 45f;
                        float rad = angle * Mathf.Deg2Rad;
                        float cx = 64 + Mathf.Cos(rad) * 42f;
                        float cy = 64 + Mathf.Sin(rad) * 42f;
                        c.Fill((x, y) => Inside.RotatedRect(x, y, cx, cy, 22, 18, angle));
                    }
                    c.Fill((x, y) => Inside.Circle(x, y, 64, 64, 36));
                    c.Cut((x, y) => Inside.Circle(x, y, 64, 64, 14));
                    break;

                case "magnifier":
                    c.Fill((x, y) => Inside.Circle(x, y, 54, 74, 32));
                    c.Cut((x, y) => Inside.Circle(x, y, 54, 74, 22));
                    c.Fill((x, y) => Inside.RotatedRect(x, y, 92, 36, 44, 16, 45f));  // 把手
                    break;

                case "count":
                    c.Fill((x, y) => Inside.Circle(x, y, 26, 64, 11));
                    c.Fill((x, y) => Inside.Circle(x, y, 62, 64, 15));
                    c.Fill((x, y) => Inside.Circle(x, y, 102, 64, 19));
                    break;

                case "cards":
                    // 兩張疊著的卡片，後面那張微微斜
                    c.Fill((x, y) => Inside.RotatedRect(x, y, 70, 68, 56, 76, -14f));
                    c.Cut((x, y) => Inside.RotatedRect(x, y, 70, 68, 44, 64, -14f));
                    c.Fill((x, y) => Inside.RoundRect(x, y, 26, 22, 82, 100, 8));
                    c.Cut((x, y) => Inside.RoundRect(x, y, 34, 30, 74, 92, 5));
                    c.Fill((x, y) => Inside.Circle(x, y, 54, 68, 11));          // 卡片上的一個圓（代表圖）
                    break;

                case "paw":
                    // 一個腳掌印：大肉墊 + 四根腳趾
                    c.Fill((x, y) => Inside.Circle(x, y, 64, 46, 24));
                    c.Cut((x, y) => Inside.Circle(x, y, 64, 20, 18));
                    c.Fill((x, y) => Inside.Circle(x, y, 32, 72, 11));
                    c.Fill((x, y) => Inside.Circle(x, y, 52, 92, 11));
                    c.Fill((x, y) => Inside.Circle(x, y, 76, 92, 11));
                    c.Fill((x, y) => Inside.Circle(x, y, 96, 72, 11));
                    break;

                case "puzzle":
                    // 一片拼圖：方塊，上面與右邊各一個凸起、左邊一個凹口
                    c.Fill((x, y) => Inside.RoundRect(x, y, 22, 22, 94, 94, 8));
                    c.Fill((x, y) => Inside.Circle(x, y, 58, 94, 14));
                    c.Fill((x, y) => Inside.Circle(x, y, 94, 58, 14));
                    c.Cut((x, y) => Inside.Circle(x, y, 22, 58, 14));
                    break;

                case "match":
                    // 兩個一模一樣的圓角方塊並排，中間一個小等號
                    c.Fill((x, y) => Inside.RoundRect(x, y, 10, 40, 52, 88, 8));
                    c.Cut((x, y) => Inside.Circle(x, y, 31, 64, 10));
                    c.Fill((x, y) => Inside.RoundRect(x, y, 76, 40, 118, 88, 8));
                    c.Cut((x, y) => Inside.Circle(x, y, 97, 64, 10));
                    c.Fill((x, y) => Inside.Rect(x, y, 57, 68, 71, 73));
                    c.Fill((x, y) => Inside.Rect(x, y, 57, 55, 71, 60));
                    break;

                case "play":
                    c.Fill((x, y) => Inside.Polygon(x, y, (40, 22), (40, 106), (108, 64)));
                    break;

                case "bowl":
                    // 一個碗，上面冒出一顆圓圓的水果和一片葉子（餵小熊）
                    c.Fill((x, y) => Inside.Circle(x, y, 64, 64, 52));
                    c.Cut((x, y) => Inside.Rect(x, y, 0, 60, 128, 128));              // 只留下半圓＝碗身
                    c.Fill((x, y) => Inside.RoundRect(x, y, 8, 54, 120, 66, 6));     // 碗口
                    c.Fill((x, y) => Inside.RoundRect(x, y, 44, 6, 84, 16, 4));      // 碗腳
                    c.Fill((x, y) => Inside.Circle(x, y, 60, 88, 20));               // 水果
                    c.Fill((x, y) => Inside.RotatedRect(x, y, 78, 112, 22, 10, 35f)); // 葉子
                    break;

                case "hat":
                    // 一頂圓頂帽：帽頂、一條帽帶的縫、寬帽簷（換裝）
                    c.Fill((x, y) => y >= 48f && Inside.Circle(x, y, 64, 48, 42));
                    c.Cut((x, y) => Inside.Rect(x, y, 0, 56, 128, 63));
                    c.Fill((x, y) => Inside.RoundRect(x, y, 6, 34, 122, 51, 8));
                    break;

                case "digger":
                    // 挖土機剪影：履帶、車身、駕駛室、彎起來的手臂、鏟斗（工地）
                    c.Fill((x, y) => Inside.RoundRect(x, y, 10, 14, 82, 36, 11));
                    c.Cut((x, y) => Inside.Circle(x, y, 26, 25, 5) || Inside.Circle(x, y, 46, 25, 5) || Inside.Circle(x, y, 66, 25, 5));
                    c.Fill((x, y) => Inside.RoundRect(x, y, 14, 38, 74, 60, 6));
                    c.Fill((x, y) => Inside.RoundRect(x, y, 16, 56, 46, 88, 6));
                    c.Cut((x, y) => Inside.Rect(x, y, 24, 66, 40, 80));
                    c.Fill((x, y) => Inside.RoutedLine(x, y, 60, 56, 88, 100, 7));
                    c.Fill((x, y) => Inside.RoutedLine(x, y, 88, 100, 108, 64, 6));
                    c.Fill((x, y) => Inside.Polygon(x, y, (96, 66), (124, 66), (118, 40), (100, 46)));
                    break;

                case "note":
                    // 兩個連在一起的八分音符（兒歌）
                    c.Fill((x, y) => Inside.TiltedEllipse(x, y, 40, 34, 18, 13, 20f) || Inside.TiltedEllipse(x, y, 88, 26, 18, 13, 20f));
                    c.Fill((x, y) => Inside.Rect(x, y, 52, 36, 60, 104) || Inside.Rect(x, y, 100, 28, 108, 96));
                    c.Fill((x, y) => Inside.Polygon(x, y, (52, 104), (108, 96), (108, 80), (52, 88)));
                    break;

                default:
                    c.Fill((x, y) => Inside.Circle(x, y, 64, 64, 40));
                    break;
            }
        }

        // ---------- 小小的點陣繪圖器 ----------

        /// <summary>一張覆蓋率圖：每個像素 0～1，用 3×3 超取樣讓邊緣不鋸齒。</summary>
        private sealed class Canvas
        {
            private const int Samples = 3;
            private readonly int _size;
            private readonly float[] _coverage;

            public Canvas(int size)
            {
                _size = size;
                _coverage = new float[size * size];
            }

            public void Fill(Func<float, float, bool> inside) => Apply(inside, union: true);
            public void Cut(Func<float, float, bool> inside) => Apply(inside, union: false);

            private void Apply(Func<float, float, bool> inside, bool union)
            {
                float scale = 128f / _size; // 圖示的畫法都用 0～128 座標，大張的畫布照比例縮放
                for (int y = 0; y < _size; y++)
                {
                    for (int x = 0; x < _size; x++)
                    {
                        int hits = 0;
                        for (int sy = 0; sy < Samples; sy++)
                        {
                            for (int sx = 0; sx < Samples; sx++)
                            {
                                float px = (x + (sx + 0.5f) / Samples) * scale;
                                float py = (y + (sy + 0.5f) / Samples) * scale;
                                if (inside(px, py)) hits++;
                            }
                        }
                        float cov = hits / (float)(Samples * Samples);
                        int i = y * _size + x;
                        _coverage[i] = union ? Mathf.Max(_coverage[i], cov) : _coverage[i] * (1f - cov);
                    }
                }
            }

            public byte[] ToPng(Color tint)
            {
                var texture = new Texture2D(_size, _size, TextureFormat.RGBA32, false);
                var pixels = new Color32[_size * _size];
                for (int i = 0; i < pixels.Length; i++)
                {
                    pixels[i] = new Color32((byte)(tint.r * 255), (byte)(tint.g * 255), (byte)(tint.b * 255),
                        (byte)(_coverage[i] * tint.a * 255));
                }
                texture.SetPixels32(pixels);
                texture.Apply();
                var png = texture.EncodeToPNG();
                UnityEngine.Object.DestroyImmediate(texture);
                return png;
            }

            /// <summary>底層一個顏色、上層一個顏色（含透明度）疊起來。</summary>
            public static byte[] Compose(Canvas bottom, Color bottomColor, Canvas top, Color topColor)
            {
                return ComposeMany((bottom, bottomColor), (top, topColor));
            }

            /// <summary>好幾層由下往上疊，每層一個顏色（含透明度），像剪紙。</summary>
            public static byte[] ComposeMany(params (Canvas layer, Color color)[] layers)
            {
                int size = layers[0].layer._size;
                var texture = new Texture2D(size, size, TextureFormat.RGBA32, false);
                var pixels = new Color32[size * size];
                for (int i = 0; i < pixels.Length; i++)
                {
                    var result = new Color(0f, 0f, 0f, 0f);
                    foreach (var (layer, color) in layers)
                    {
                        float a = layer._coverage[i] * color.a;
                        if (a <= 0f) continue;
                        // 一般的 over 合成
                        float outA = a + result.a * (1f - a);
                        var rgb = (new Color(color.r, color.g, color.b) * a + new Color(result.r, result.g, result.b) * result.a * (1f - a)) / Mathf.Max(outA, 1e-5f);
                        result = new Color(rgb.r, rgb.g, rgb.b, outA);
                    }
                    pixels[i] = result;
                }
                texture.SetPixels32(pixels);
                texture.Apply();
                var png = texture.EncodeToPNG();
                UnityEngine.Object.DestroyImmediate(texture);
                return png;
            }
        }

        private static class Inside
        {
            public static bool Circle(float x, float y, float cx, float cy, float r)
            {
                float dx = x - cx, dy = y - cy;
                return dx * dx + dy * dy <= r * r;
            }

            /// <summary>斜的橢圓（音符的符頭）。degrees 是逆時針轉幾度（y 往上）。</summary>
            public static bool TiltedEllipse(float x, float y, float cx, float cy, float rx, float ry, float degrees)
            {
                float rad = degrees * Mathf.Deg2Rad;
                float dx = x - cx, dy = y - cy;
                float lx = dx * Mathf.Cos(rad) + dy * Mathf.Sin(rad);
                float ly = -dx * Mathf.Sin(rad) + dy * Mathf.Cos(rad);
                return lx * lx / (rx * rx) + ly * ly / (ry * ry) <= 1f;
            }

            public static bool Rect(float x, float y, float x0, float y0, float x1, float y1)
            {
                return x >= x0 && x <= x1 && y >= y0 && y <= y1;
            }

            public static bool RotatedRect(float x, float y, float cx, float cy, float w, float h, float degrees)
            {
                float rad = -degrees * Mathf.Deg2Rad;
                float dx = x - cx, dy = y - cy;
                float lx = dx * Mathf.Cos(rad) - dy * Mathf.Sin(rad);
                float ly = dx * Mathf.Sin(rad) + dy * Mathf.Cos(rad);
                return Mathf.Abs(lx) <= w * 0.5f && Mathf.Abs(ly) <= h * 0.5f;
            }

            public static bool RoundRect(float x, float y, float x0, float y0, float x1, float y1, float r)
            {
                if (x < x0 || x > x1 || y < y0 || y > y1) return false;
                float cx = Mathf.Clamp(x, x0 + r, x1 - r);
                float cy = Mathf.Clamp(y, y0 + r, y1 - r);
                float dx = x - cx, dy = y - cy;
                return dx * dx + dy * dy <= r * r;
            }

            /// <summary>兩點之間一條有寬度、圓頭的線。</summary>
            public static bool RoutedLine(float x, float y, float ax, float ay, float bx, float by, float halfWidth)
            {
                float vx = bx - ax, vy = by - ay;
                float len2 = vx * vx + vy * vy;
                float t = len2 > 0f ? Mathf.Clamp01(((x - ax) * vx + (y - ay) * vy) / len2) : 0f;
                float px = ax + vx * t, py = ay + vy * t;
                float dx = x - px, dy = y - py;
                return dx * dx + dy * dy <= halfWidth * halfWidth;
            }

            public static bool Polygon(float x, float y, params (float x, float y)[] points)
            {
                bool inside = false;
                for (int i = 0, j = points.Length - 1; i < points.Length; j = i++)
                {
                    var a = points[i];
                    var b = points[j];
                    if ((a.y > y) != (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
                }
                return inside;
            }
        }
    }
}
