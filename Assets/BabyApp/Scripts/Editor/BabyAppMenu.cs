using UnityEditor;

namespace BabyApp.EditorTools
{
    /// <summary>
    /// Unity 上方選單的 BabyApp 項目。日常只會用到前兩項：
    /// 丟新素材進來 → 「2. 匯入卡片素材」→ 按 Play。
    /// </summary>
    public static class BabyAppMenu
    {
        [MenuItem("BabyApp/1. 一鍵初始化專案", priority = 10)]
        public static void InitialiseEverything()
        {
            BabyAppFontSetup.EnsureFont();
            ImportCardsOnly();
            BabyAppPlayerSetup.Apply();
            BabyAppSceneBuilder.BuildScene();
            BabyAppAssetCheck.Run();
        }

        [MenuItem("BabyApp/2. 匯入卡片素材", priority = 20)]
        public static void ImportCards()
        {
            ImportCardsOnly();
            // 匯入「沒報錯」不等於東西都接上了（檔名打錯、Unity 解不出來的 .ogg 都不會報錯），
            // 所以匯完直接檢查一次，有問題當場就是紅字
            BabyAppAssetCheck.Run();
        }

        private static void ImportCardsOnly()
        {
            // 顏色與形狀兩組卡片的圖是程式畫的，先確定它們在，匯入才接得上
            BabyAppUiSprites.EnsureColorCards();
            BabyAppUiSprites.EnsureShapeCards();
            BabyAppDeckImporter.Import();
        }

        [MenuItem("BabyApp/3. 重建場景", priority = 30)]
        public static void RebuildScene() => BabyAppSceneBuilder.BuildScene();

        [MenuItem("BabyApp/4. 套用播放器設定", priority = 40)]
        public static void ApplyPlayerSettings() => BabyAppPlayerSetup.Apply();

        [MenuItem("BabyApp/5. 切換平台到 Android", priority = 50)]
        public static void SwitchToAndroid() => BabyAppPlayerSetup.SwitchToAndroid();

        [MenuItem("BabyApp/6. 切換平台到 iOS (iPad)", priority = 60)]
        public static void SwitchToIos() => BabyAppPlayerSetup.SwitchToIos();

        [MenuItem("BabyApp/7. 出 Android APK", priority = 70)]
        public static void BuildAndroid() => BabyAppBuilder.BuildAndroid();

        [MenuItem("BabyApp/8. 匯出 iOS Xcode 專案", priority = 80)]
        public static void BuildIos() => BabyAppBuilder.BuildIos();

        // 進 Play 把每個畫面打開點一輪，Console 有紅字就算沒過；改完程式或重建場景後跑一次
        [MenuItem("BabyApp/自動檢查：每個畫面點一輪", priority = 101)]
        public static void SmokeTest() => BabyAppSmokeTest.Run();

        // 抓「不會報錯但其實沒接上」的素材問題；選單 2 匯完也會自動跑。報告在 Temp/BabyAppAssets/report.txt
        [MenuItem("BabyApp/檢查還缺哪些素材", priority = 100)]
        public static void ReportMissingAssets() => BabyAppAssetCheck.Run();

        // 丟了新的叫聲、或素材檢查說哪個叫聲太大聲／太小聲時跑；已經對的不會動。報告在 Temp/BabyAppSound/report.txt
        [MenuItem("BabyApp/把叫聲音量調成一致", priority = 102)]
        public static void LevelSounds() => BabyAppSoundLevel.Level();
    }
}
