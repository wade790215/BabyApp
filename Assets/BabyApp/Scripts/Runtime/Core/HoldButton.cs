using System;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace BabyApp.Core
{
    /// <summary>
    /// 要按住一段時間才會觸發的按鈕，並用環形進度顯示還要按多久。
    /// 用在「回首頁」這種不希望小孩亂點就跳走的操作。
    ///
    /// 進度圈的樣子：按下去，外圈先浮出一圈淡淡的軌道，一條圓頭的色帶從正上方順時針長出來，
    /// 最前面帶著一顆白色的小珠子；整顆按鈕被按得微微縮一下，放開就彈回來。
    /// 軌道、圓頭、小珠子都是可以不接的（沒接就只有原本那一圈）。
    /// </summary>
    public class HoldButton : MonoBehaviour, IPointerDownHandler, IPointerUpHandler, IPointerExitHandler
    {
        [SerializeField] private float holdSeconds = 0.8f;
        [Tooltip("用來顯示進度的 Image，Image Type 要設成 Filled")]
        [SerializeField] private Image progressRing;
        [Tooltip("進度圈底下那一圈淡淡的軌道，按住的時候才浮出來")]
        [SerializeField] private Image track;
        [Tooltip("進度帶起點的圓頭（固定在正上方）")]
        [SerializeField] private Image startCap;
        [Tooltip("進度帶最前面的小珠子，跟著進度繞圈")]
        [SerializeField] private Image tipCap;
        [Tooltip("進度圈那一圈有多寬（按鈕外圈留給它的寬度）")]
        [SerializeField] private float band = 11f;

        private const float TrackAlpha = 0.65f;
        private const float PressedScale = 0.94f;

        public event Action Triggered;

        private bool _holding;
        private float _held;
        private float _press; // 0～1：按下去的程度，軌道的濃度與按鈕的縮放都跟著它

        private void Update()
        {
            // 放開之後還要把「縮下去」彈回來，所以沒按著也要跑一下；彈完就什麼都不做
            if (!_holding && _press <= 0f) return;

            _press = Mathf.MoveTowards(_press, _holding ? 1f : 0f, Time.unscaledDeltaTime / 0.1f);

            if (_holding)
            {
                _held += Time.unscaledDeltaTime;
                if (_held >= holdSeconds)
                {
                    // 先放開再通知：通知出去之後這顆按鈕所在的畫面多半就被關掉了
                    Release();
                    Show();
                    Triggered?.Invoke();
                    return;
                }
            }
            Show();
        }

        // 畫面被關掉時（例如長按到底回首頁）把樣子收乾淨，下次打開不會留著半圈或縮著的按鈕
        private void OnDisable()
        {
            _holding = false;
            _held = 0f;
            _press = 0f;
            Show();
        }

        public void OnPointerDown(PointerEventData eventData)
        {
            _holding = true;
            _held = 0f;
        }

        public void OnPointerUp(PointerEventData eventData) => Release();
        public void OnPointerExit(PointerEventData eventData) => Release();

        private void Release()
        {
            _holding = false;
            _held = 0f;
            if (progressRing != null) progressRing.fillAmount = 0f;
        }

        /// <summary>照現在的進度把進度帶、圓頭、小珠子、軌道、按鈕的縮放擺好。</summary>
        private void Show()
        {
            float progress = _holding ? Mathf.Clamp01(_held / Mathf.Max(0.01f, holdSeconds)) : 0f;
            if (progressRing != null) progressRing.fillAmount = progress;

            bool started = progress > 0.001f;
            // 開關的是圖的 enabled 不是物件：這裡會在畫面被關掉的途中被叫到，那時不能對子物件 SetActive
            if (startCap != null && startCap.enabled != started) startCap.enabled = started;
            if (tipCap != null)
            {
                if (tipCap.enabled != started) tipCap.enabled = started;
                if (started)
                {
                    // 從正上方順時針繞；半徑是那一圈的正中間
                    float radius = (((RectTransform)transform).rect.width - band) * 0.5f;
                    float angle = progress * 2f * Mathf.PI;
                    tipCap.rectTransform.anchoredPosition = new Vector2(Mathf.Sin(angle), Mathf.Cos(angle)) * radius;
                }
            }

            if (track != null)
            {
                var color = track.color;
                color.a = TrackAlpha * _press;
                track.color = color;
            }

            float scale = Mathf.Lerp(1f, PressedScale, _press);
            transform.localScale = new Vector3(scale, scale, 1f);
        }
    }
}
