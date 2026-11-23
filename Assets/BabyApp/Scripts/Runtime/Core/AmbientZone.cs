using UnityEngine;

namespace BabyApp.Core
{
    /// <summary>
    /// 掛在「自由玩」的畫面根上（首頁、摸一摸、餵小熊、換裝、兒歌）：有它的畫面開著時，背景是活潑的——
    /// 飄浮物會出現、點空白處會冒漣漪。沒有它的畫面（找一找、配對這些有題目的）背景只剩很慢的色塊。
    ///
    /// 每個飄浮物在這個畫面可以去的範圍（中心點的範圍）寫在 lanes，順序固定是 0 雲、1 泡泡、2 星星，
    /// 單位是安全區的比例（跟畫面的錨點同一套座標）。整個是零的那一格＝這個畫面沒有那一個飄浮物。
    /// 範圍是照 Builder 裡各畫面的錨點量出來的空位：畫面很滿，飄浮物在所有畫面的後面，走到格子後面就點不到了。
    /// </summary>
    public class AmbientZone : MonoBehaviour
    {
        public const int LaneCount = 3;

        [SerializeField] private Rect[] lanes = new Rect[LaneCount];

        public Rect Lane(int index) => lanes != null && index >= 0 && index < lanes.Length ? lanes[index] : default;

        /// <summary>這個畫面有沒有第 index 個飄浮物。</summary>
        public bool Has(int index) => Lane(index).xMax > 0f;

        /// <summary>給建場景的程式用；呼叫完要 EditorUtility.SetDirty 場景才存得住。</summary>
        public void Configure(params Rect[] value)
        {
            lanes = new Rect[LaneCount];
            for (int i = 0; i < LaneCount && value != null && i < value.Length; i++) lanes[i] = value[i];
        }
    }
}
