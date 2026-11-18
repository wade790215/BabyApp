using System;
using UnityEngine;
using UnityEngine.EventSystems;

namespace BabyApp.UI
{
    /// <summary>
    /// 工地裡一台車的整條區域：手指一按下去就算（不等放開），所以點到車子、土堆、旁邊的空地都會讓那台車動，
    /// 滑一下、拖一下也一樣。根物件要有一張吃點擊的透明圖。
    /// 不要在這上面掛 Pulse 或 TapReaction，它們會跟車子的動畫搶縮放。
    /// </summary>
    public class SiteLane : MonoBehaviour, IPointerDownHandler
    {
        public event Action Pressed;

        public void OnPointerDown(PointerEventData eventData) => Pressed?.Invoke();
    }
}
