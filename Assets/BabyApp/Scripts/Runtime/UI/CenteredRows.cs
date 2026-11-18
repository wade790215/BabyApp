using System.Collections.Generic;
using UnityEngine;

namespace BabyApp.UI
{
    /// <summary>
    /// 把子物件排成固定幾排的正方形格子，每一排自己置中：九個排兩排就是上面五個、下面四個，下面那排往中間靠。
    /// 格子多大自己算——寬跟高都塞得下的最大正方形（有上限）；橫的間距在寬螢幕上會拉開一點（有上限）。
    /// 子物件開關、數量或畫面大小變了就重排。
    ///
    /// 跟另外兩個的差別：ResponsiveGrid 靠 GridLayoutGroup，最後一排只能靠左，而且幾欄是它自己決定的；
    /// EvenStrip 只有一條。要「指定幾排、每排置中」用這個。
    /// 改的是子物件的大小（sizeDelta）不是縮放，所以子物件上的彈跳動畫（Pulse）不受影響。
    /// </summary>
    [RequireComponent(typeof(RectTransform))]
    public class CenteredRows : MonoBehaviour
    {
        [SerializeField] private int rows = 2;
        [Tooltip("格子之間最少隔多少（直的間距固定用這個）")]
        [SerializeField] private float spacing = 24f;
        [Tooltip("寬螢幕上橫的間距最多拉到多少")]
        [SerializeField] private float maxSpacing = 70f;
        [SerializeField] private float maxCell = 300f;

        private RectTransform _rt;
        private readonly List<RectTransform> _items = new List<RectTransform>();
        // 上次排版時哪些子物件是開著的；SetActive 不會觸發任何回呼，所以每幀比對一次
        private int _activeMask;

        public void Configure(int rowCount, float gap, float maxGap, float max)
        {
            rows = rowCount;
            spacing = gap;
            maxSpacing = maxGap;
            maxCell = max;
        }

        private void Awake() => _rt = (RectTransform)transform;

        private void OnEnable() => Layout();
        private void OnRectTransformDimensionsChange() => Layout();
        private void OnTransformChildrenChanged() => Layout();

        private void LateUpdate()
        {
            if (ActiveMask() != _activeMask) Layout();
        }

        private int ActiveMask()
        {
            int mask = 0, bit = 0;
            foreach (Transform child in transform)
            {
                if (child.gameObject.activeSelf && bit < 31) mask |= 1 << bit;
                bit++;
            }
            return mask;
        }

        private void Layout()
        {
            if (_rt == null) _rt = (RectTransform)transform;
            _activeMask = ActiveMask();

            _items.Clear();
            foreach (Transform child in transform)
            {
                if (!child.gameObject.activeSelf) continue;
                var item = child as RectTransform;
                if (item != null) _items.Add(item);
            }

            int count = _items.Count;
            if (count == 0) return;

            // 前面的排先排滿：九個排兩排是 5＋4，不是 4＋5
            int wanted = Mathf.Clamp(rows, 1, count);
            int perRow = Mathf.CeilToInt(count / (float)wanted);
            int used = Mathf.CeilToInt(count / (float)perRow);

            float width = _rt.rect.width;
            float height = _rt.rect.height;
            float cell = Mathf.Min(
                (width - spacing * (perRow - 1)) / perRow,
                (height - spacing * (used - 1)) / used,
                maxCell);
            if (cell <= 0f) return;

            // 橫的間距：最滿的那一排剛好撐到兩邊為止，但不超過上限；每一排都用同一個間距，才會上下對得整齊
            float gap = perRow > 1 ? Mathf.Clamp((width - cell * perRow) / (perRow - 1), spacing, Mathf.Max(spacing, maxSpacing)) : 0f;

            float top = (used * cell + (used - 1) * spacing) * 0.5f;
            for (int i = 0; i < count; i++)
            {
                int row = i / perRow;
                int inRow = Mathf.Min(perRow, count - row * perRow);
                float rowWidth = inRow * cell + (inRow - 1) * gap;

                var item = _items[i];
                item.anchorMin = item.anchorMax = new Vector2(0.5f, 0.5f);
                item.pivot = new Vector2(0.5f, 0.5f);
                item.sizeDelta = new Vector2(cell, cell);
                item.anchoredPosition = new Vector2(
                    -rowWidth * 0.5f + cell * 0.5f + (i - row * perRow) * (cell + gap),
                    top - cell * 0.5f - row * (cell + spacing));
            }
        }
    }
}
