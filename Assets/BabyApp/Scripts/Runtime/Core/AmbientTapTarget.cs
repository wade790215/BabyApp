using System;
using UnityEngine;
using UnityEngine.EventSystems;

namespace BabyApp.Core
{
    /// <summary>
    /// 背景層裡「被按到就通知」的東西：飄浮物（雲、泡泡、星星）與最底下那片接空白處點擊的透明圖。
    /// 用按下而不是點擊：小孩的手指常常按著不放或滑一下，按下去當下就要有反應。
    /// 故意沒有 Awake：<see cref="AmbientBackground"/> 會在自己的 Awake 就來訂閱，那時這裡的 Awake 可能還沒跑。
    /// </summary>
    public class AmbientTapTarget : MonoBehaviour, IPointerDownHandler
    {
        public event Action<AmbientTapTarget, PointerEventData> Pressed;

        public void OnPointerDown(PointerEventData eventData) => Pressed?.Invoke(this, eventData);
    }
}
