using BabyApp.Data;
using BabyApp.UI;
using UnityEngine;

namespace BabyApp.Core
{
    /// <summary>
    /// 整支 App 的入口。只有一個場景，各個畫面用開關顯示切換，
    /// 所以不會有載入畫面，小孩按下去就立刻有反應。
    /// </summary>
    public class AppRoot : MonoBehaviour
    {
        [SerializeField] private HomeScreen homeScreen;
        [SerializeField] private DeckPickScreen deckPickScreen;
        [SerializeField] private DeckScreen deckScreen;
        [SerializeField] private TouchScreen touchScreen;
        [SerializeField] private FindScreen findScreen;
        [SerializeField] private CountScreen countScreen;
        [SerializeField] private MatchScreen matchScreen;
        [SerializeField] private PuzzleScreen puzzleScreen;
        [SerializeField] private PaintScreen paintScreen;
        [SerializeField] private FeedScreen feedScreen;
        [SerializeField] private DressScreen dressScreen;
        [SerializeField] private SiteScreen siteScreen;
        [SerializeField] private SongScreen songScreen;
        [SerializeField] private SettingsScreen settingsScreen;
        [SerializeField] private FamilyEditScreen familyEditScreen;

        private void Awake()
        {
            // 平板上不要關螢幕，也不要讓螢幕變暗
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Application.targetFrameRate = 60;

            if (homeScreen != null)
            {
                homeScreen.CardsChosen += () => ShowOnly(deckPickScreen);
                homeScreen.TouchChosen += () => ShowOnly(touchScreen);
                homeScreen.FindChosen += () => ShowOnly(findScreen);
                homeScreen.CountChosen += () => ShowOnly(countScreen);
                homeScreen.MatchChosen += () => ShowOnly(matchScreen);
                homeScreen.PuzzleChosen += () => ShowOnly(puzzleScreen);
                homeScreen.PaintChosen += () => ShowOnly(paintScreen);
                homeScreen.FeedChosen += () => ShowOnly(feedScreen);
                homeScreen.DressChosen += () => ShowOnly(dressScreen);
                homeScreen.SiteChosen += () => ShowOnly(siteScreen);
                homeScreen.SongsChosen += () => ShowOnly(songScreen);
                homeScreen.SettingsChosen += () => ShowOnly(settingsScreen);
            }
            if (deckPickScreen != null)
            {
                deckPickScreen.DeckChosen += OpenDeck;
                deckPickScreen.HomeRequested += GoHome;
            }
            if (deckScreen != null) deckScreen.HomeRequested += GoHome;
            if (touchScreen != null) touchScreen.HomeRequested += GoHome;
            if (findScreen != null) findScreen.HomeRequested += GoHome;
            if (countScreen != null) countScreen.HomeRequested += GoHome;
            if (matchScreen != null) matchScreen.HomeRequested += GoHome;
            if (puzzleScreen != null) puzzleScreen.HomeRequested += GoHome;
            if (paintScreen != null) paintScreen.HomeRequested += GoHome;
            if (feedScreen != null) feedScreen.HomeRequested += GoHome;
            if (dressScreen != null) dressScreen.HomeRequested += GoHome;
            if (siteScreen != null) siteScreen.HomeRequested += GoHome;
            if (songScreen != null) songScreen.HomeRequested += GoHome;
            if (settingsScreen != null)
            {
                settingsScreen.CloseRequested += GoHome;
                settingsScreen.FamilyRequested += () => ShowOnly(familyEditScreen);
            }
            // 家人卡編輯完回設定頁，不是回首頁
            if (familyEditScreen != null) familyEditScreen.CloseRequested += () => ShowOnly(settingsScreen);
        }

        private void Start() => GoHome();

        private void OpenDeck(CardDeck deck)
        {
            if (deckScreen == null) return;
            ShowOnly(deckScreen);
            deckScreen.Open(deck);
        }

        private void GoHome() => ShowOnly(homeScreen);

        private void ShowOnly(Component screen)
        {
            if (screen == null) return;
            Toggle(homeScreen, screen);
            Toggle(deckPickScreen, screen);
            Toggle(deckScreen, screen);
            Toggle(touchScreen, screen);
            Toggle(findScreen, screen);
            Toggle(countScreen, screen);
            Toggle(matchScreen, screen);
            Toggle(puzzleScreen, screen);
            Toggle(paintScreen, screen);
            Toggle(feedScreen, screen);
            Toggle(dressScreen, screen);
            Toggle(siteScreen, screen);
            Toggle(songScreen, screen);
            Toggle(settingsScreen, screen);
            Toggle(familyEditScreen, screen);
        }

        private static void Toggle(Component candidate, Component wanted)
        {
            if (candidate != null) candidate.gameObject.SetActive(candidate == wanted);
        }
    }
}
