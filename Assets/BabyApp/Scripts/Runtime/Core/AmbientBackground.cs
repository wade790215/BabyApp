using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace BabyApp.Core
{
    /// <summary>
    /// 會動的背景：夾在純色背景與所有畫面之間的一層（自己一個巢狀 Canvas，它每幀在動不會拖著整個介面重排）。
    ///
    /// 1. 色塊：幾個很大、很淡的色塊繞著很慢的迴圈飄，每個畫面都有，不能點。
    /// 2. 飄浮物：雲、泡泡、星星，只在「自由玩」的畫面（根上掛著 <see cref="AmbientZone"/> 的）出現，
    ///    各自待在那個畫面空著的地方。點了有一個小動作和一聲小小的「啵」，就這樣——不計數、不給獎勵、不存任何東西。
    /// 3. 漣漪：自由玩的畫面上，點到沒有任何東西的空白處，手指底下冒一圈淡淡的圓，不出聲。
    ///
    /// 有題目的畫面（找一找、配對、數數…）沒有 AmbientZone：飄浮物淡出、整層不接點擊、色塊放慢變淡，
    /// 免得搶走題目的注意力（docs/research/2026-11-23-動態背景與互動元素.md）。
    /// 家長在設定頁關掉「會動的背景」＝整層不顯示，回到純色。
    ///
    /// 「現在是哪種畫面」是每幀自己看哪個 AmbientZone 開著，不靠誰來通知，所以跟畫面切換的先後順序無關。
    /// 時間一律用 unscaled。位置全部是比例（錨點），大小跟著畫面的高走。
    /// </summary>
    public class AmbientBackground : MonoBehaviour
    {
        private const int Cloud = 0, Bubble = 1, Star = 2;

        [SerializeField] private GameObject content;
        [SerializeField] private GraphicRaycaster raycaster;
        [SerializeField] private RectTransform floaterArea;
        [SerializeField] private RectTransform ripplesLayer;
        [SerializeField] private AmbientTapTarget catcher;
        [SerializeField] private Image[] blobs;
        [Tooltip("順序固定：雲、泡泡、星星（跟 AmbientZone 的 lanes 同一個順序）")]
        [SerializeField] private Image[] floaters;
        [SerializeField] private AmbientTapTarget[] floaterTargets;
        [SerializeField] private Image[] ripples;
        [Tooltip("所有自由玩的畫面；哪一個開著，飄浮物就照它的範圍擺")]
        [SerializeField] private AmbientZone[] zones;

        // ---------- 色塊 ----------

        private readonly struct BlobSpec
        {
            public readonly Vector2 Center, Sway;
            public readonly float Size, PeriodX, PeriodY;
            public readonly bool Bright;

            public BlobSpec(float x, float y, float size, float swayX, float swayY, float periodX, float periodY, bool bright)
            {
                Center = new Vector2(x, y);
                Size = size;
                Sway = new Vector2(swayX, swayY);
                PeriodX = periodX;
                PeriodY = periodY;
                Bright = bright;
            }
        }

        // 中心與擺幅是整個螢幕的比例、大小是螢幕高的倍數、週期是秒。週期彼此不成整數倍，看不出在重複。
        // 最快的地方大約每秒移動螢幕寬的 2%。
        private static readonly BlobSpec[] BlobSpecs =
        {
            new BlobSpec(0.18f, 0.78f, 0.90f, 0.10f, 0.08f, 41f, 29f, true),
            new BlobSpec(0.82f, 0.25f, 1.10f, 0.08f, 0.10f, 47f, 37f, true),
            new BlobSpec(0.55f, 0.55f, 0.70f, 0.15f, 0.12f, 53f, 31f, false),
            new BlobSpec(0.90f, 0.85f, 0.60f, 0.07f, 0.09f, 37f, 43f, true)
        };

        // 淡色背景上：亮的色塊是白的、深的是一點點黑。
        // 夜間背景的白要淡非常多：專案是 Linear 色彩空間，白色疊在深色上看起來比數字亮很多
        // （透明度 0.06 的白疊在夜間底色上，截圖量到的亮度像 0.18），所以夜間只給 0.014
        private const float BrightAlpha = 0.28f, DarkAlpha = 0.045f;
        private const float NightBrightAlpha = 0.014f, NightDarkAlpha = 0.25f;
        // 有題目的畫面：色塊的速度與濃度各打幾折
        private const float QuietSpeed = 0.4f, QuietAlpha = 0.6f;
        private const float MoodSeconds = 1.5f;

        // ---------- 飄浮物 ----------

        // 大小是安全區高的比例；在範圍裡走的迴圈週期（秒）
        private static readonly float[] FloaterSize = { 0.16f, 0.11f, 0.11f };
        private static readonly float[] FloaterPeriodX = { 23f, 19f, 29f };
        private static readonly float[] FloaterPeriodY = { 13f, 11f, 17f };
        private const float FadeOutSeconds = 0.3f, FadeInSeconds = 0.8f;
        private const float NightFloaterAlpha = 0.75f;
        private const float PopSeconds = 0.25f, PopGoneSeconds = 2f;
        private const float CloudSeconds = 0.5f, StarSeconds = 0.6f;
        private const float BloopGap = 0.15f;

        // ---------- 漣漪 ----------

        private const float RippleSeconds = 0.7f;
        private const float RippleFrom = 0.05f, RippleTo = 0.20f;
        private const float RippleAlpha = 0.5f, NightRippleAlpha = 0.35f;

        private AmbientZone _zone;
        private bool _zoneKnown;
        private bool _night;
        private float _time;
        private float _phase;
        private float _speed = 1f;
        private float _alpha = 1f;

        private Rect[] _lane;
        private bool[] _has;
        private bool[] _moving;     // 換畫面了：先淡出，淡完再搬到新畫面的範圍
        private float[] _shown;     // 0～1，淡入淡出
        private float[] _react;     // 被點之後過了幾秒；< 0 = 沒在反應
        private float[] _offset;    // 每個飄浮物自己的時間差，泡泡破了之後換一個，就會從別的地方長回來
        private float[] _rippleAge;
        private int _nextRipple;
        private float _lastBloop = -10f;

        /// <summary>背景現在接不接點擊（自由玩的畫面而且設定開著才接）。</summary>
        public bool Interactive => raycaster != null && raycaster.enabled;

        /// <summary>現在開著的是不是自由玩的畫面。</summary>
        public bool IsLively => _zone != null;

        public int ActiveRipples
        {
            get
            {
                int count = 0;
                for (int i = 0; _rippleAge != null && i < _rippleAge.Length; i++)
                {
                    if (_rippleAge[i] >= 0f) count++;
                }
                return count;
            }
        }

        /// <summary>自動檢查用：三個飄浮物上接點擊的元件。</summary>
        public IReadOnlyList<AmbientTapTarget> FloaterTargets => floaterTargets;

        /// <summary>自動檢查用：接空白處點擊的那一片。</summary>
        public AmbientTapTarget Catcher => catcher;

        private void Awake()
        {
            int count = floaters != null ? floaters.Length : 0;
            _lane = new Rect[count];
            _has = new bool[count];
            _moving = new bool[count];
            _shown = new float[count];
            _react = new float[count];
            _offset = new float[count];
            for (int i = 0; i < count; i++)
            {
                _react[i] = -1f;
                _offset[i] = i * 7.3f;
                if (floaters[i] != null) floaters[i].gameObject.SetActive(false);
            }

            int pool = ripples != null ? ripples.Length : 0;
            _rippleAge = new float[pool];
            for (int i = 0; i < pool; i++)
            {
                _rippleAge[i] = -1f;
                if (ripples[i] != null) ripples[i].enabled = false;
            }

            // 只是訂閱事件，不呼叫它們的任何方法，所以不管誰的 Awake 先跑都沒關係
            if (catcher != null) catcher.Pressed += OnBlankPressed;
            for (int i = 0; floaterTargets != null && i < floaterTargets.Length; i++)
            {
                if (floaterTargets[i] != null) floaterTargets[i].Pressed += OnFloaterPressed;
            }
        }

        private void OnEnable()
        {
            Apply();
            AppSettings.Changed += Apply;
        }

        private void OnDisable() => AppSettings.Changed -= Apply;

        /// <summary>設定變了（開關、背景色）就重看一次。</summary>
        private void Apply()
        {
            bool on = AppSettings.AmbientEnabled;
            // 關掉是把內容整塊收起來，不是關 Canvas：巢狀 Canvas 一關，裡面的圖會改掛到外面那個 Canvas，
            // 那片透明的接點擊圖就會被外面的射線打到
            if (content != null && content.activeSelf != on) content.SetActive(on);
            if (raycaster != null) raycaster.enabled = on && _zone != null;
            _night = AppSettings.BackgroundColor.grayscale < 0.35f;
        }

        // 放在 LateUpdate：同一幀裡剛被切換的畫面，這裡已經看得到
        private void LateUpdate()
        {
            if (content == null || !content.activeSelf) return;

            // 切到別的 App 再回來的那一幀時間差很大，不設上限東西會一下跳很遠
            float dt = Mathf.Min(Time.unscaledDeltaTime, 0.1f);
            _time += dt;

            var zone = CurrentZone();
            if (!_zoneKnown || zone != _zone)
            {
                _zoneKnown = true;
                _zone = zone;
                if (raycaster != null) raycaster.enabled = zone != null;
                for (int i = 0; i < _moving.Length; i++) _moving[i] = true;
            }

            bool lively = zone != null;
            _speed = Mathf.MoveTowards(_speed, lively ? 1f : QuietSpeed, dt * (1f - QuietSpeed) / MoodSeconds);
            _alpha = Mathf.MoveTowards(_alpha, lively ? 1f : QuietAlpha, dt * (1f - QuietAlpha) / MoodSeconds);
            // 相位是累加的，所以速度變了也不會跳
            _phase += dt * _speed;

            MoveBlobs();
            for (int i = 0; i < _shown.Length; i++) MoveFloater(i, dt);
            MoveRipples(dt);
        }

        private AmbientZone CurrentZone()
        {
            for (int i = 0; zones != null && i < zones.Length; i++)
            {
                if (zones[i] != null && zones[i].isActiveAndEnabled) return zones[i];
            }
            return null;
        }

        // ---------- 色塊 ----------

        private void MoveBlobs()
        {
            if (blobs == null) return;
            float height = ((RectTransform)transform).rect.height;

            for (int i = 0; i < blobs.Length && i < BlobSpecs.Length; i++)
            {
                var image = blobs[i];
                if (image == null) continue;
                var spec = BlobSpecs[i];

                const float turn = 2f * Mathf.PI;
                var anchor = new Vector2(
                    spec.Center.x + spec.Sway.x * Mathf.Sin(turn * _phase / spec.PeriodX + i * 1.7f),
                    spec.Center.y + spec.Sway.y * Mathf.Sin(turn * _phase / spec.PeriodY + i * 2.3f + 0.5f));
                float size = height * spec.Size * (1f + 0.04f * Mathf.Sin(turn * _phase / (23f + 2.7f * i)));

                var rt = image.rectTransform;
                rt.anchorMin = rt.anchorMax = anchor;
                rt.anchoredPosition = Vector2.zero;
                rt.sizeDelta = new Vector2(size, size);

                float alpha = spec.Bright
                    ? (_night ? NightBrightAlpha : BrightAlpha)
                    : (_night ? NightDarkAlpha : DarkAlpha);
                var color = spec.Bright ? Color.white : Color.black;
                color.a = alpha * _alpha;
                if (image.color != color) image.color = color;
            }
        }

        // ---------- 飄浮物 ----------

        private void MoveFloater(int i, float dt)
        {
            var image = floaters[i];
            if (image == null || floaterArea == null) return;

            if (_moving[i])
            {
                // 換畫面：先淡出，淡完才搬到新畫面的範圍（新畫面沒有這一個就收起來）
                _shown[i] = Mathf.MoveTowards(_shown[i], 0f, dt / FadeOutSeconds);
                if (_shown[i] > 0f && _has[i])
                {
                    Place(i, image);
                    return;
                }
                _moving[i] = false;
                _react[i] = -1f;
                _has[i] = _zone != null && _zone.Has(i);
                _lane[i] = _has[i] ? _zone.Lane(i) : default;
                if (image.gameObject.activeSelf != _has[i]) image.gameObject.SetActive(_has[i]);
                if (!_has[i]) return;
            }
            if (!_has[i]) return;

            if (_react[i] >= 0f) _react[i] += dt;

            if (i == Bubble && _react[i] >= 0f)
            {
                // 破掉 → 空一下 → 換個地方長回來
                if (_react[i] >= PopSeconds + PopGoneSeconds)
                {
                    _react[i] = -1f;
                    _shown[i] = 0f;
                    _offset[i] = Random.Range(0f, 100f);
                }
            }
            else
            {
                _shown[i] = Mathf.MoveTowards(_shown[i], 1f, dt / FadeInSeconds);
                float length = i == Cloud ? CloudSeconds : StarSeconds;
                if (_react[i] >= length) _react[i] = -1f;
            }

            Place(i, image);
        }

        private void Place(int i, Image image)
        {
            const float turn = 2f * Mathf.PI;
            float t = _time + _offset[i];
            var lane = _lane[i];
            var anchor = new Vector2(
                lane.center.x + lane.width * 0.5f * Mathf.Sin(turn * t / FloaterPeriodX[i]),
                lane.center.y + lane.height * 0.5f * Mathf.Sin(turn * t / FloaterPeriodY[i] + 1.3f));

            float height = floaterArea.rect.height;
            float size = height * FloaterSize[i];
            var scale = Vector2.one;
            float lift = 0f, tilt = 0f;
            float alpha = _shown[i];
            bool popped = false;

            switch (i)
            {
                case Cloud:
                    if (_react[i] >= 0f)
                    {
                        // 被戳一下：壓扁、往上彈一點再回來
                        float s = Mathf.Sin(Mathf.PI * Mathf.Clamp01(_react[i] / CloudSeconds));
                        scale = new Vector2(1f + 0.12f * s, 1f - 0.10f * s);
                        lift = 0.03f * height * s;
                    }
                    break;

                case Bubble:
                    // 長出來的時候由小變大；平常輕輕地呼吸
                    scale = Vector2.one * (Mathf.Lerp(0.6f, 1f, _shown[i]) * (1f + 0.03f * Mathf.Sin(turn * t / 3.7f)));
                    if (_react[i] >= 0f)
                    {
                        popped = true;
                        float p = Mathf.Clamp01(_react[i] / PopSeconds);
                        scale = Vector2.one * (1f + 0.3f * p);
                        alpha *= 1f - p;
                    }
                    break;

                case Star:
                    tilt = 6f * Mathf.Sin(turn * t / 7f);
                    if (_react[i] >= 0f)
                    {
                        // 脹一下、左右搖兩下慢慢停；不轉圈、不發亮
                        float p = Mathf.Clamp01(_react[i] / StarSeconds);
                        scale = Vector2.one * (1f + 0.2f * Mathf.Sin(Mathf.PI * p));
                        tilt += 15f * Mathf.Sin(2f * turn * p) * (1f - p);
                    }
                    break;
            }

            var rt = image.rectTransform;
            rt.anchorMin = rt.anchorMax = anchor;
            rt.anchoredPosition = new Vector2(0f, lift);
            rt.sizeDelta = new Vector2(size, size);
            rt.localScale = new Vector3(scale.x, scale.y, 1f);
            rt.localEulerAngles = new Vector3(0f, 0f, tilt);

            var color = image.color;
            color.a = alpha * (_night ? NightFloaterAlpha : 1f);
            image.color = color;
            // 看不太到的東西不能點得到（淡入淡出途中、泡泡破掉的空檔）
            bool hittable = alpha >= 0.3f && !popped && !_moving[i];
            if (image.raycastTarget != hittable) image.raycastTarget = hittable;
        }

        private void OnFloaterPressed(AmbientTapTarget target, PointerEventData eventData)
        {
            int index = -1;
            for (int i = 0; floaterTargets != null && i < floaterTargets.Length; i++)
            {
                if (floaterTargets[i] == target) index = i;
            }
            if (index < 0 || index >= _has.Length || !_has[index] || _moving[index]) return;
            // 泡泡破掉途中不能再破一次；雲和星星再點就從頭再來
            if (index == Bubble && _react[index] >= 0f) return;

            _react[index] = 0f;
            if (Time.unscaledTime - _lastBloop >= BloopGap && VoiceService.Instance != null)
            {
                _lastBloop = Time.unscaledTime;
                VoiceService.Instance.PlayBloop();
            }
        }

        // ---------- 漣漪 ----------

        private void OnBlankPressed(AmbientTapTarget target, PointerEventData eventData)
        {
            if (ripples == null || ripples.Length == 0 || ripplesLayer == null) return;
            // Canvas 是 Overlay，所以相機傳 null
            if (!RectTransformUtility.ScreenPointToLocalPointInRectangle(ripplesLayer, eventData.position, null, out var local)) return;

            int slot = _nextRipple;
            _nextRipple = (_nextRipple + 1) % ripples.Length; // 滿了就重用最舊的
            var image = ripples[slot];
            if (image == null) return;

            _rippleAge[slot] = 0f;
            var rt = image.rectTransform;
            rt.anchorMin = rt.anchorMax = new Vector2(0.5f, 0.5f);
            rt.anchoredPosition = local;
            image.enabled = true;
            PlaceRipple(slot);
        }

        private void MoveRipples(float dt)
        {
            for (int i = 0; i < _rippleAge.Length; i++)
            {
                if (_rippleAge[i] < 0f) continue;
                _rippleAge[i] += dt;
                if (_rippleAge[i] >= RippleSeconds)
                {
                    _rippleAge[i] = -1f;
                    if (ripples[i] != null) ripples[i].enabled = false;
                    continue;
                }
                PlaceRipple(i);
            }
        }

        private void PlaceRipple(int slot)
        {
            var image = ripples[slot];
            if (image == null) return;

            float p = Mathf.Clamp01(_rippleAge[slot] / RippleSeconds);
            float eased = 1f - (1f - p) * (1f - p) * (1f - p);
            float size = ripplesLayer.rect.height * Mathf.Lerp(RippleFrom, RippleTo, eased);
            image.rectTransform.sizeDelta = new Vector2(size, size);

            var color = image.color;
            color.a = (_night ? NightRippleAlpha : RippleAlpha) * (1f - p);
            image.color = color;
        }
    }
}
