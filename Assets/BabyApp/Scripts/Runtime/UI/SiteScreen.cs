using System;
using System.Collections;
using System.Collections.Generic;
using BabyApp.Core;
using BabyApp.Data;
using UnityEngine;
using UnityEngine.UI;

namespace BabyApp.UI
{
    /// <summary>
    /// 工地：三台工程車各佔一條區域，點一下那台車就把一個動作從頭做到尾——
    /// 推土機把土推進土山再倒車回來、吊車把箱子吊到另一邊、挖土機伸手臂挖一鏟土倒到旁邊的土堆。
    /// 純沙盒：沒有順序、沒有「蓋好了」、不會沒東西可做；動作中再點同一台會被忽略，三台可以同時動。
    ///
    /// 推土機與吊車是卡片那張整張圖，能做的只有整台平移、顛一顛，加上程式畫的土與箱子。
    /// 挖土機例外：圖切成一層一層（履帶、車身、大臂、小臂、鏟斗），手臂三節各自繞自己的關節轉，
    /// 三支油壓缸是另外的小圖，兩頭對準插銷去擺，手臂一動就跟著伸縮（見下面「挖土機」那一段）。
    /// 區域裡所有位置都用「S＝區域的高＝車子正方形的邊長」當單位，從區域左下角算，
    /// 每次都乘上當下的 S，換螢幕比例不用改數字。三張車圖的輪子底都在圖高 0.15，所以地面線＝0.15 S。
    /// 做法：協程只改狀態（下面那些底線開頭的數字），再由 ApplyXxx 把狀態擺到畫面上；
    /// 版面大小變了只要重新 Apply，動到一半也不會跑掉。
    /// 規格在 docs/specs/2026-11-18-工地.md。
    /// </summary>
    public class SiteScreen : MonoBehaviour
    {
        [SerializeField] private Mascot mascot;
        [SerializeField] private Button mascotButton;
        [SerializeField] private HoldButton homeButton;
        [SerializeField] private Sprite clumpSprite;

        [Header("吊車")]
        [SerializeField] private SiteLane craneLane;
        [SerializeField] private RectTransform craneBody;
        [SerializeField] private RectTransform rope;
        [SerializeField] private RectTransform hook;
        [SerializeField] private RectTransform box;

        [Header("挖土機")]
        [SerializeField] private SiteLane diggerLane;
        [SerializeField] private RectTransform diggerBody;
        [Tooltip("車身以上（車身＋整支手臂）的框，鏟下去的時候整個微微點一下頭")]
        [SerializeField] private RectTransform diggerArt;
        [Tooltip("大臂的圖（畫在車身後面）")]
        [SerializeField] private RectTransform diggerBoom;
        [Tooltip("跟大臂一起轉的空框，排在車身前面；小臂掛在它底下，才會跟著大臂走又畫在車身前面")]
        [SerializeField] private RectTransform diggerBoomFrame;
        [SerializeField] private RectTransform diggerStick;
        [SerializeField] private RectTransform diggerBucket;
        [Tooltip("三支油壓缸：缸筒釘在靠車身那一節，活塞桿釘在外面那一節")]
        [SerializeField] private RectTransform boomCylinder;
        [SerializeField] private RectTransform boomRod;
        [SerializeField] private RectTransform stickCylinder;
        [SerializeField] private RectTransform stickRod;
        [SerializeField] private RectTransform bucketCylinder;
        [SerializeField] private RectTransform bucketRod;
        [SerializeField] private RectTransform bucketDirt;
        [SerializeField] private RectTransform mound;
        [SerializeField] private RectTransform heap;

        [Header("推土機")]
        [SerializeField] private SiteLane dozerLane;
        [SerializeField] private RectTransform dozerBody;
        [SerializeField] private RectTransform pile;
        [SerializeField] private RectTransform hill;

        [Header("聲音用哪幾張卡（叫聲＋名稱）")]
        [SerializeField] private string excavatorId = "construction_excavator";
        [SerializeField] private string bulldozerId = "construction_bulldozer";
        [SerializeField] private string craneId = "construction_crane";

        [Header("從車圖上量的位置（0～1，左下角是原點）；換車圖要重量")]
        [Tooltip("吊車圖上畫好的那個鉤子的底端，繩子從這裡垂下來")]
        [SerializeField] private Vector2 hookTipUv = new Vector2(0.91f, 0.48f);
        [Tooltip("推土機鏟刀最前面貼地的那一點")]
        [SerializeField] private Vector2 bladeUv = new Vector2(0.06f, 0.17f);

        [Header("大小（以 S 為單位）")]
        [SerializeField] private float groundY = 0.15f;
        [SerializeField] private float boxSize = 0.15f;
        [SerializeField] private float hookSize = 0.08f;
        [SerializeField] private float ropeWidth = 0.012f;
        [SerializeField] private float minRope = 0.03f;
        [Tooltip("挖土機旁邊那堆土最多長高幾次，之後只會晃")]
        [SerializeField] private int heapSteps = 2;

        public event Action HomeRequested;

        // 非 null＝那台車正在動
        private Coroutine _dig, _push, _lift;

        // 吊車
        private bool _craneAtB;
        private float _craneX, _craneBob, _ropeLen, _sway, _boxTilt, _boxSquash = 1f, _boxX;
        private bool _ropeOut, _boxHeld;

        // 推土機
        private float _dozerX, _dozerBob, _pileRight, _hillSquash = 1f;
        private Vector2 _pileScale = Vector2.one;

        // 挖土機
        private int _heapStep;
        private float _digAngle, _bucketFill, _moundSquash = 1f, _heapSquash = 1f;
        // 手臂三個關節各轉了幾度（逆時針為正，0＝卡片圖上的姿勢）：大臂對車身、小臂對大臂、鏟斗對小臂
        private float _boom, _stick, _curl;

        private readonly List<GameObject> _clumps = new List<GameObject>();
        private CardEntry _excavator, _bulldozer, _crane;

        private void Awake()
        {
            if (homeButton != null) homeButton.Triggered += () => HomeRequested?.Invoke();
            if (mascotButton != null && mascot != null)
            {
                mascotButton.onClick.AddListener(() => mascot.React(Mascot.Pose.Happy, 0.8f));
            }
            if (craneLane != null) craneLane.Pressed += OnCranePressed;
            if (diggerLane != null) diggerLane.Pressed += OnDiggerPressed;
            if (dozerLane != null) dozerLane.Pressed += OnDozerPressed;
        }

        private void OnEnable()
        {
            FindCards();
            ResetState();
            Layout();
            StartCoroutine(Begin());
        }

        private void OnDisable()
        {
            StopAllCoroutines();
            _dig = _push = _lift = null;
            ClearClumps();
            ResetState();
            Layout();
            if (VoiceService.Instance != null) VoiceService.Instance.StopVoice();
        }

        // 螢幕轉向、視窗大小變了：照新的大小重排（正在動的車也一樣，位置都是從狀態算的）
        private void OnRectTransformDimensionsChange()
        {
            if (isActiveAndEnabled) Layout();
        }

        private IEnumerator Begin()
        {
            // 第一幀版面還沒算好大小，等一幀再排一次
            yield return null;
            Layout();
            yield return new WaitForSecondsRealtime(0.3f);
            if (VoiceService.Instance != null && PromptLibrary.Instance != null)
            {
                VoiceService.Instance.PlaySequence(PromptLibrary.Instance.ComeOn);
            }
        }

        private void FindCards()
        {
            _excavator = _bulldozer = _crane = null;
            foreach (var deck in DeckLibrary.All)
            {
                if (deck == null || deck.cards == null) continue;
                foreach (var card in deck.cards)
                {
                    if (card == null) continue;
                    if (card.id == excavatorId) _excavator = card;
                    else if (card.id == bulldozerId) _bulldozer = card;
                    else if (card.id == craneId) _crane = card;
                }
            }
        }

        private void ResetState()
        {
            _craneAtB = false;
            _craneX = CraneStop(false);
            _craneBob = 0f;
            _ropeLen = 0f;
            _sway = 0f;
            _boxTilt = 0f;
            _boxSquash = 1f;
            _boxX = BoxRestX(false);
            _ropeOut = false;
            _boxHeld = false;

            _dozerX = DozerHome();
            _dozerBob = 0f;
            _pileRight = _dozerX + bladeUv.x + 0.02f;
            _pileScale = Vector2.one;
            _hillSquash = 1f;

            _heapStep = 0;
            _digAngle = 0f;
            _boom = _stick = _curl = 0f;
            _bucketFill = 0f;
            _moundSquash = 1f;
            _heapSquash = 1f;
        }

        private void Layout()
        {
            // 車子閒著的時候，停靠位置跟著區域的寬度走（寬度一變，右邊那個停靠點就不一樣）
            if (_lift == null)
            {
                _craneX = CraneStop(_craneAtB);
                _boxX = BoxRestX(_craneAtB);
            }
            if (_push == null)
            {
                _dozerX = DozerHome();
                _pileRight = _dozerX + bladeUv.x + 0.02f;
            }
            ApplyCrane();
            ApplyDozer();
            ApplyDigger();
        }

        // ---------- 共用 ----------

        private static float LaneS(Component lane)
        {
            return lane != null ? Mathf.Max(1f, ((RectTransform)lane.transform).rect.height) : 1f;
        }

        /// <summary>區域有幾個 S 寬。</summary>
        private static float LaneW(Component lane)
        {
            if (lane == null) return 1f;
            var rect = ((RectTransform)lane.transform).rect;
            return rect.width / Mathf.Max(1f, rect.height);
        }

        private static void Put(RectTransform rt, float x, float y, float s)
        {
            if (rt != null) rt.anchoredPosition = new Vector2(x * s, y * s);
        }

        private static void Resize(RectTransform rt, float w, float h, float s)
        {
            if (rt != null) rt.sizeDelta = new Vector2(w * s, h * s);
        }

        private static void Turn(RectTransform rt, float degrees)
        {
            if (rt != null) rt.localRotation = Quaternion.Euler(0f, 0f, degrees);
        }

        private static float Smooth(float p) => p * p * (3f - 2f * p);

        /// <summary>稍微衝過頭再彈回來（跟 FoodItem 冒出來同一條曲線）。</summary>
        private static float OutBack(float p)
        {
            const float c1 = 1.70158f, c3 = c1 + 1f;
            float q = p - 1f;
            return 1f + c3 * q * q * q + c1 * q * q;
        }

        /// <summary>壓一下再彈回來：0 → 1 → 0。</summary>
        private static float Bump(float p) => Mathf.Sin(Mathf.Clamp01(p) * Mathf.PI);

        /// <summary>履帶在地上顛：一直是往上的小跳。</summary>
        private static float Rumble(float seconds) => Mathf.Abs(Mathf.Sin(seconds * 22f)) * 0.006f;

        private static IEnumerator Run(float seconds, Action<float> step)
        {
            float t = 0f;
            while (t < seconds)
            {
                t += Time.unscaledDeltaTime;
                step(Mathf.Clamp01(t / seconds));
                yield return null;
            }
            step(1f);
        }

        private static AudioClip NameClip(CardEntry card)
        {
            if (card == null) return null;
            var recorded = RecordingStore.TryGet(card.id);
            return recorded != null ? recorded : card.LocalizedVoice;
        }

        /// <summary>按下去當下：那台車的聲音（最多 2.5 秒）接名稱，小熊「喔！」一下。</summary>
        private void Announce(CardEntry card)
        {
            if (card != null && VoiceService.Instance != null)
            {
                VoiceService.Instance.PlayCard(card.sound, NameClip(card));
            }
            if (mascot != null) mascot.React(Mascot.Pose.Surprised, 0.6f, jump: false);
        }

        private void Cheer()
        {
            if (mascot != null) mascot.React(Mascot.Pose.Happy, 0.8f);
        }

        private static void Sfx(Action<VoiceService> play)
        {
            if (VoiceService.Instance != null) play(VoiceService.Instance);
        }

        // ---------- 推土機 ----------

        private float DozerHome() => Mathf.Max(DozerFar() + 0.3f, LaneW(dozerLane) - 0.97f);
        private const float HillWidth = 0.70f;
        private const float PileWidth = 0.40f;
        /// <summary>推到最左邊時車身的位置：土堆剛好整個進到土山裡。</summary>
        private float DozerFar() => HillWidth - 0.08f - bladeUv.x;

        private void OnDozerPressed()
        {
            if (_push != null) return;
            Announce(_bulldozer);
            _push = StartCoroutine(Push());
        }

        private IEnumerator Push()
        {
            float home = DozerHome(), far = DozerFar();
            float lead = bladeUv.x + 0.02f; // 土堆右緣壓住鏟刀尖一點點

            // 發動：左右抖三下
            yield return Run(0.20f, p =>
            {
                _dozerX = home + Mathf.Sin(p * Mathf.PI * 6f) * 0.008f;
                ApplyDozer();
            });

            // 往前推：土堆被擠扁一點，跟著鏟刀走
            float clock = 0f;
            yield return Run(1.60f, p =>
            {
                clock += Time.unscaledDeltaTime;
                _dozerX = Mathf.Lerp(home, far, Smooth(p));
                _dozerBob = Rumble(clock);
                _pileRight = _dozerX + lead;
                _pileScale = Vector2.Lerp(Vector2.one, new Vector2(0.92f, 1.08f), Mathf.Clamp01(p * 4f));
                ApplyDozer();
            });

            // 土進了土山：小土堆縮掉、土山鼓一下，車子頂到反彈一點
            Sfx(v => v.PlayPage());
            StartCoroutine(Run(0.35f, p => { _hillSquash = 1f + 0.12f * Bump(p); ApplyDozer(); }));
            yield return Run(0.25f, p =>
            {
                _pileScale = Vector2.Lerp(new Vector2(0.92f, 1.08f), new Vector2(0.3f, 0f), p);
                _dozerX = far + 0.03f * Bump(Mathf.Clamp01(p / 0.6f));
                _dozerBob = 0f;
                ApplyDozer();
            });
            _pileScale = Vector2.zero;

            // 倒車回去
            clock = 0f;
            yield return Run(1.10f, p =>
            {
                clock += Time.unscaledDeltaTime;
                _dozerX = Mathf.Lerp(far, home, Smooth(p));
                _dozerBob = Rumble(clock);
                ApplyDozer();
            });
            _dozerX = home;
            _dozerBob = 0f;

            // 原位冒出一堆新的土，可以再推
            _pileRight = home + lead;
            Sfx(v => v.PlayDoor());
            yield return Run(0.30f, p =>
            {
                _pileScale = Vector2.one * OutBack(p);
                ApplyDozer();
            });
            _pileScale = Vector2.one;
            ApplyDozer();

            _push = null;
            Cheer();
        }

        private void ApplyDozer()
        {
            if (dozerLane == null) return;
            float s = LaneS(dozerLane);

            Resize(hill, HillWidth, HillWidth, s);
            Put(hill, 0f, groundY, s);
            if (hill != null) hill.localScale = new Vector3(1f, _hillSquash, 1f);

            Resize(pile, PileWidth, PileWidth, s);
            Put(pile, _pileRight, groundY, s);
            if (pile != null) pile.localScale = new Vector3(_pileScale.x, _pileScale.y, 1f);

            Resize(dozerBody, 1f, 1f, s);
            Put(dozerBody, _dozerX, _dozerBob, s);
        }

        // ---------- 吊車 ----------

        /// <summary>吊車停在哪：A 在左邊，B 靠右（箱子離區域右緣留一點）。</summary>
        private float CraneStop(bool atB)
        {
            if (!atB) return 0f;
            return Mathf.Max(0.3f, LaneW(craneLane) - (hookTipUv.x + boxSize * 0.5f + 0.03f));
        }

        private float BoxRestX(bool atB) => CraneStop(atB) + hookTipUv.x;

        /// <summary>鉤子的勾點在鉤圖從上往下 0.75 的地方、箱子的吊環在箱圖從下往上 0.86 的地方。</summary>
        private float HookReach => hookSize * 0.75f;
        private float RingHeight => boxSize * 0.86f;

        /// <summary>箱子放在地上時，繩子要放多長才勾得到吊環。</summary>
        private float LowRope => Mathf.Max(minRope, hookTipUv.y - groundY - HookReach - RingHeight);

        private void OnCranePressed()
        {
            if (_lift != null) return;
            Announce(_crane);
            _lift = StartCoroutine(Lift());
        }

        private IEnumerator Lift()
        {
            bool toB = !_craneAtB;
            float from = CraneStop(_craneAtB), to = CraneStop(toB);
            float low = LowRope;

            // 鉤子垂下來
            _ropeOut = true;
            yield return Run(0.50f, p =>
            {
                _ropeLen = Mathf.Lerp(0f, low, 1f - (1f - p) * (1f - p));
                ApplyCrane();
            });

            // 勾到了：箱子晃一下
            Sfx(v => v.PlayTap());
            _boxHeld = true;
            yield return Run(0.20f, p =>
            {
                _boxTilt = Mathf.Sin(p * Mathf.PI * 2f) * 5f * (1f - p);
                ApplyCrane();
            });
            _boxTilt = 0f;

            // 吊起來
            yield return Run(0.50f, p =>
            {
                _ropeLen = Mathf.Lerp(low, minRope, Smooth(p));
                ApplyCrane();
            });

            // 開到另一邊：箱子落在後面晃
            float lag = to > from ? -1f : 1f;
            float clock = 0f;
            yield return Run(1.60f, p =>
            {
                clock += Time.unscaledDeltaTime;
                _craneX = Mathf.Lerp(from, to, Smooth(p));
                _craneBob = Rumble(clock);
                _sway = lag * 7f * Mathf.Sin(p * Mathf.PI);
                ApplyCrane();
            });
            _craneX = to;
            _craneBob = 0f;

            // 停下來，箱子多晃兩下才靜止
            yield return Run(0.30f, p =>
            {
                _sway = -lag * 3f * Mathf.Sin(p * Mathf.PI * 2f) * (1f - p);
                ApplyCrane();
            });
            _sway = 0f;

            // 放下
            yield return Run(0.40f, p =>
            {
                _ropeLen = Mathf.Lerp(minRope, low, Smooth(p));
                ApplyCrane();
            });
            Sfx(v => v.PlayTap());
            _boxHeld = false;
            _boxX = to + hookTipUv.x;
            StartCoroutine(Run(0.15f, p => { _boxSquash = Mathf.Lerp(0.9f, 1f, p); ApplyCrane(); }));

            // 鉤子收回去
            yield return Run(0.35f, p =>
            {
                _ropeLen = Mathf.Lerp(low, 0f, Smooth(p));
                ApplyCrane();
            });
            _ropeOut = false;
            _ropeLen = 0f;
            _craneAtB = toB;
            ApplyCrane();

            _lift = null;
            Cheer();
        }

        private void ApplyCrane()
        {
            if (craneLane == null) return;
            float s = LaneS(craneLane);

            Resize(craneBody, 1f, 1f, s);
            Put(craneBody, _craneX, _craneBob, s);

            // 繩子從圖上那個鉤子的底端垂下來，整條（繩、鉤、箱子）繞著那一點擺
            float tipX = _craneX + hookTipUv.x, tipY = _craneBob + hookTipUv.y;
            float rad = _sway * Mathf.Deg2Rad;
            float dirX = Mathf.Sin(rad), dirY = -Mathf.Cos(rad);

            if (rope != null)
            {
                rope.gameObject.SetActive(_ropeOut);
                Resize(rope, ropeWidth, _ropeLen, s);
                Put(rope, tipX, tipY, s);
                Turn(rope, _sway);
            }
            if (hook != null)
            {
                hook.gameObject.SetActive(_ropeOut);
                Resize(hook, hookSize, hookSize, s);
                Put(hook, tipX + dirX * _ropeLen, tipY + dirY * _ropeLen, s);
                Turn(hook, _sway);
            }
            if (box != null)
            {
                Resize(box, boxSize, boxSize, s);
                if (_boxHeld)
                {
                    float hang = _ropeLen + HookReach + RingHeight;
                    Put(box, tipX + dirX * hang, tipY + dirY * hang, s);
                    Turn(box, _sway + _boxTilt);
                }
                else
                {
                    Put(box, _boxX, groundY, s);
                    Turn(box, _boxTilt);
                }
                box.localScale = new Vector3(1f, _boxSquash, 1f);
            }
        }

        // ---------- 挖土機 ----------

        private const float DiggerX = -0.05f;
        private const float MoundX = 0.79f;
        private const float HeapLeft = 0.98f;
        private float HeapWidth => Mathf.Clamp(LaneW(diggerLane) - 1.0f, 0.30f, 0.50f);

        // 從挖土機的圖上量的點（1024 的圖上的像素，y 往下）。tools/site-digger-layers.py 切圖用的是同一組，
        // 換了圖、重切之後這裡要跟著改。
        private const float DiggerArtSize = 1024f;
        private static Vector2 Px(float x, float y) => new Vector2(x / DiggerArtSize, 1f - y / DiggerArtSize);
        // 三個關節
        private static readonly Vector2 BoomJoint = Px(481f, 471f);       // 大臂接車身
        private static readonly Vector2 StickJoint = Px(803f, 256f);      // 小臂接大臂
        private static readonly Vector2 BucketJoint = Px(888.5f, 528f);   // 鏟斗接小臂
        // 三支油壓缸兩頭的插銷：From 是缸筒那一頭，To 是活塞桿那一頭
        private static readonly Vector2 BoomCylFrom = Px(511.75f, 641.75f), BoomCylTo = Px(552f, 404f);
        private static readonly Vector2 StickCylFrom = Px(566.75f, 288.5f), StickCylTo = Px(780.6f, 170f);
        private static readonly Vector2 BucketCylFrom = Px(868.5f, 301f), BucketCylTo = Px(941.5f, 549.5f);
        // 鏟斗口的正中間往裡面一點（土堆的底貼在這裡），以及鏟斗口在卡片圖上斜了幾度
        private static readonly Vector2 BucketMouth = Px(833f, 606.5f);
        private const float BucketMouthTilt = 30.9f;
        // 車身點頭的支點：轉盤頂端的正中間
        private static readonly Vector2 DiggerNodPivot = new Vector2(0.444f, 0.347f);

        private void OnDiggerPressed()
        {
            if (_dig != null) return;
            Announce(_excavator);
            _dig = StartCoroutine(Dig());
        }

        /// <summary>手臂從現在的姿勢擺到指定的姿勢（三個關節的角度＋車身點頭幾度）。</summary>
        private IEnumerator Arm(float seconds, float boom, float stick, float curl, float nod = 0f)
        {
            float b0 = _boom, s0 = _stick, c0 = _curl, n0 = _digAngle;
            yield return Run(seconds, p =>
            {
                float e = Smooth(p);
                _boom = Mathf.Lerp(b0, boom, e);
                _stick = Mathf.Lerp(s0, stick, e);
                _curl = Mathf.Lerp(c0, curl, e);
                _digAngle = Mathf.Lerp(n0, nod, e);
                ApplyDigger();
            });
        }

        private IEnumerator Dig()
        {
            // 手臂伸出去、鏟斗張開
            yield return Arm(0.40f, 4f, 14f, 28f);

            // 往下插進前面那一小堆土，車身跟著沉一下
            yield return Arm(0.30f, -10f, 14f, 25f, -2f);

            // 鏟斗往回勾，把土兜起來：鏟斗裡冒出一團土，小土堆被挖掉一點
            Sfx(v => v.PlayPage());
            StartCoroutine(Run(0.30f, p =>
            {
                _bucketFill = OutBack(p);
                _moundSquash = Mathf.Lerp(1f, 0.85f, p);
                ApplyDigger();
            }));
            yield return Arm(0.45f, -7f, 0f, -38f, -1f);

            // 抬起來，停一下（鏟斗口保持朝上，土才不會倒出來）
            yield return Arm(0.45f, 12f, -6f, -36f, 1f);
            yield return new WaitForSecondsRealtime(0.15f);

            // 伸到旁邊那堆土的上面
            yield return Arm(0.55f, 2f, 48f, -80f);

            // 鏟斗一翻：土塊掉到土堆上
            StartCoroutine(Fling());
            yield return Arm(0.22f, 2f, 48f, 5f, -1f);

            // 等第一塊土落地：土堆被壓一下、長高一點；前面那一小堆土慢慢補回來
            yield return new WaitForSecondsRealtime(0.20f);
            Sfx(v => v.PlayPage());
            if (_heapStep < heapSteps) _heapStep++;
            StartCoroutine(Run(0.30f, p =>
            {
                _heapSquash = 1f - 0.10f * Bump(p);
                _moundSquash = Mathf.Lerp(0.85f, 1f, p);
                ApplyDigger();
            }));

            // 手臂收回來
            yield return Arm(0.60f, 0f, 0f, 0f);
            _boom = _stick = _curl = _digAngle = 0f;
            _heapSquash = 1f;
            _moundSquash = 1f;
            ApplyDigger();

            _dig = null;
            Cheer();
        }

        /// <summary>鏟斗裡那團土變成四塊，一塊接一塊飛出去。</summary>
        private IEnumerator Fling()
        {
            yield return new WaitForSecondsRealtime(0.08f);
            Vector3 from = bucketDirt != null ? bucketDirt.position : transform.position;
            _bucketFill = 0f;
            ApplyDigger();

            for (int i = 0; i < 4; i++)
            {
                StartCoroutine(FlyClump(from));
                yield return new WaitForSecondsRealtime(0.04f);
            }
        }

        private IEnumerator FlyClump(Vector3 fromWorld)
        {
            if (clumpSprite == null || diggerLane == null) yield break;
            var laneRt = (RectTransform)diggerLane.transform;

            var go = new GameObject("Clump", typeof(RectTransform));
            var rt = (RectTransform)go.transform;
            rt.SetParent(laneRt, false);
            rt.anchorMin = rt.anchorMax = Vector2.zero;
            var image = go.AddComponent<Image>();
            image.sprite = clumpSprite;
            image.raycastTarget = false;
            _clumps.Add(go);

            float s = LaneS(diggerLane);
            float size = UnityEngine.Random.Range(0.06f, 0.08f);
            rt.sizeDelta = new Vector2(size * s, size * s);

            // 起點、終點都記成 S 單位，飛到一半版面變了也不會歪
            Vector2 start = (Vector2)laneRt.InverseTransformPoint(fromWorld) / s;
            float w = HeapWidth;
            var end = new Vector2(HeapLeft + w * 0.5f + UnityEngine.Random.Range(-0.3f, 0.3f) * w,
                groundY + w * 0.47f * 0.75f);

            yield return Run(0.50f, p =>
            {
                if (rt == null) return;
                float now = LaneS(diggerLane);
                Vector2 at = Vector2.Lerp(start, end, p);
                at.y += 0.10f * 4f * p * (1f - p);
                rt.anchoredPosition = at * now;
                rt.localRotation = Quaternion.Euler(0f, 0f, p * -200f);
            });

            _clumps.Remove(go);
            if (go != null) Destroy(go);
        }

        private void ClearClumps()
        {
            foreach (var go in _clumps)
            {
                if (go != null) Destroy(go);
            }
            _clumps.Clear();
        }

        private void ApplyDigger()
        {
            if (diggerLane == null) return;
            float s = LaneS(diggerLane);

            float w = HeapWidth;
            Resize(heap, w, w, s);
            Put(heap, HeapLeft + w * 0.5f, groundY, s);
            if (heap != null)
            {
                heap.localScale = new Vector3(1f + 0.05f * _heapStep, (1f + 0.15f * _heapStep) * _heapSquash, 1f);
            }

            Resize(diggerBody, 1f, 1f, s);
            Put(diggerBody, DiggerX, 0f, s);
            Hinge(diggerArt, DiggerNodPivot, _digAngle);

            // 手臂：大臂 → 小臂 → 鏟斗，一節掛在一節底下，各自繞自己的關節轉。
            // 每一層的圖都跟車子的正方形一樣大，所以關節在圖上的位置（0～1）直接當軸心用。
            Hinge(diggerBoom, BoomJoint, _boom);
            Hinge(diggerBoomFrame, BoomJoint, _boom);
            Hinge(diggerStick, StickJoint, _stick);
            Hinge(diggerBucket, BucketJoint, _curl);

            // 油壓缸：缸筒釘在裡面那一節，活塞桿那一頭的插銷跟著外面那一節繞關節走
            Strut(boomCylinder, boomRod, BoomCylFrom, Swing(BoomCylTo, BoomJoint, _boom), s);
            Strut(stickCylinder, stickRod, StickCylFrom, Swing(StickCylTo, StickJoint, _stick), s);
            Strut(bucketCylinder, bucketRod, BucketCylFrom, Swing(BucketCylTo, BucketJoint, _curl), s);

            // 鏟斗裡的土：畫在鏟斗後面、底貼著鏟斗口，跟著鏟斗轉，只有高出鏟斗口的那一截看得到
            Resize(bucketDirt, 0.15f, 0.15f, s);
            if (bucketDirt != null)
            {
                Vector2 mouth = Swing(BucketMouth, BucketJoint, _curl);
                bucketDirt.anchoredPosition = mouth * s;
                Turn(bucketDirt, _curl + BucketMouthTilt);
                bucketDirt.localScale = Vector3.one * Mathf.Max(0f, _bucketFill);
            }

            Resize(mound, 0.28f, 0.36f, s);
            Put(mound, MoundX, groundY, s);
            if (mound != null) mound.localScale = new Vector3(1f, _moundSquash, 1f);
        }

        /// <summary>貼滿父物件的一層圖：繞著圖上的某一點（0～1）轉。</summary>
        private static void Hinge(RectTransform rt, Vector2 pivot, float degrees)
        {
            if (rt == null) return;
            if (rt.pivot != pivot) rt.pivot = pivot;
            rt.localRotation = Quaternion.Euler(0f, 0f, degrees);
        }

        /// <summary>圖上的一點繞著關節轉了幾度之後在哪（都是 0～1 的圖上位置）。</summary>
        private static Vector2 Swing(Vector2 point, Vector2 joint, float degrees)
        {
            float rad = degrees * Mathf.Deg2Rad;
            float cos = Mathf.Cos(rad), sin = Mathf.Sin(rad);
            Vector2 d = point - joint;
            return joint + new Vector2(d.x * cos - d.y * sin, d.x * sin + d.y * cos);
        }

        /// <summary>
        /// 一支油壓缸：缸筒的底釘在 from、活塞桿的頭釘在 to，兩支都指向對方，重疊的那一段藏在缸筒裡。
        /// 兩張小圖都是直立的（釘住的那一頭在下）、大小是 1024 圖上的像素，所以整個縮成 S／1024。
        /// </summary>
        private static void Strut(RectTransform cylinder, RectTransform rod, Vector2 from, Vector2 to, float s)
        {
            Vector2 d = to - from;
            float angle = Mathf.Atan2(d.y, d.x) * Mathf.Rad2Deg - 90f;
            float scale = s / DiggerArtSize;
            if (cylinder != null)
            {
                cylinder.anchoredPosition = from * s;
                cylinder.localRotation = Quaternion.Euler(0f, 0f, angle);
                cylinder.localScale = new Vector3(scale, scale, 1f);
            }
            if (rod != null)
            {
                rod.anchoredPosition = to * s;
                rod.localRotation = Quaternion.Euler(0f, 0f, angle + 180f);
                rod.localScale = new Vector3(scale, scale, 1f);
            }
        }
    }
}
