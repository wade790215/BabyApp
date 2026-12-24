// 版面系統與積木。目的是讓 Unity 那邊的畫面可以幾乎照抄過來：
//
//   Node            ＝ GameObject ＋ RectTransform（錨點、pivot、anchoredPosition、sizeDelta 的意思都一樣）
//   座標            ＝ 跟 Unity 一樣：x 往右、y 往上，角度逆時針為正（Pixi 本身是 y 往下，這裡統一換掉）
//   單位            ＝ 畫布單位（基準 1600×900，寬高各佔一半去縮放，跟 CanvasScaler 的 match 0.5 一樣）
//   node.setActive  ＝ SetActive；onEnable / onDisable / onUpdate / start(協程) 對應 MonoBehaviour
//   一個 Node 最多一張「圖」（Image 或 Text）：image / solid / rounded / circle / pie / text
//
// 底下的 tile、roundButton、holdButton… 對應 BabyAppSceneBuilder 裡同名的 Create 函式，數字都照抄。
import {
    Container, Sprite, Graphics, Text, TextStyle, Texture, Rectangle, CanvasTextMetrics
} from '../../vendor/pixi.min.mjs';
import * as rt from './runtime.js';
import * as assets from './assets.js';
import { AppSettings } from './settings.js';
import { Strings } from './strings.js';

export const Colors = {
    Ink: 0x3A3A5A,         // 柔和的深藍灰，所有文字與圖示
    Frame: 0xFFFFFF,       // 白色圓角邊
    Peach: 0xFF9F68,       // 長按進度環、錄音
    CoverYellow: 0xFFE8A3, // 「？」蓋子
    Lavender: 0xA58CFF,    // 畫畫
    Mint: 0x7ED9A8,        // 一般按鈕的面
    Sky: 0x6FCBFF,         // 找一找
    Sun: 0xFFD166,         // 數數
    Rose: 0xFF9EC4,        // 摸一摸
    Lime: 0xB5E06C,        // 餵小熊
    Aqua: 0x6FD8D2,        // 換裝
    Amber: 0xFFB347,       // 工地
    Sand: 0xE3C08D,        // 工地的地面
    Orchid: 0xE68FE0,      // 兒歌
    Steel: 0x46526B,       // 吊車的繩子
    White: 0xFFFFFF,
    Black: 0x000000,
    RecordRed: 0xFF3B30
};

/** 白邊寬度，卡片與按鈕共用。 */
export const BORDER = 10;
const SHADOW_ALPHA = 0.16;
export const ROUND_RADIUS = 72;

export const FONT = '"Noto Sans TC", "PingFang TC", "Heiti TC", "Microsoft JhengHei", "Noto Sans CJK TC", sans-serif';

/** 目前的縮放（畫布單位 → CSS 像素）與文字該用的解析度。 */
export const env = { scale: 1, textRes: 2, canvas: null, root: null, safe: null };

// ---------- 版面排程 ----------

const dirty = new Set();
let flushing = false;

/** 把還沒算的版面算完。讀 node.w / node.h 時會自動叫，平常不用管。 */
export function flushLayout() {
    if (flushing || dirty.size === 0) return;
    flushing = true;
    try {
        let guard = 0;
        while (dirty.size > 0 && guard++ < 10) {
            const batch = [...dirty];
            dirty.clear();
            for (const n of batch) if (!n.destroyed) n._relayout();
        }
    } finally {
        flushing = false;
    }
}

function fireEnable(node) {
    for (const c of node.children) {
        if (c instanceof Node && c._active) fireEnable(c);
    }
    if (node._enableHooks) for (const fn of [...node._enableHooks]) fn();
}

function fireDisable(node) {
    for (const c of node.children) {
        if (c instanceof Node && c._active) fireDisable(c);
    }
    rt.stopRoutinesOf(node);
    if (node._disableHooks) for (const fn of [...node._disableHooks]) fn();
}

export class Node extends Container {
    constructor(name = 'Node') {
        super();
        this.label = name;
        this.anchorMin = { x: 0.5, y: 0.5 };
        this.anchorMax = { x: 0.5, y: 0.5 };
        this.pivotUV = { x: 0.5, y: 0.5 };
        this.anchoredPosition = { x: 0, y: 0 };
        this.sizeDelta = { x: 100, y: 100 };
        this._w = 0;
        this._h = 0;
        this._rot = 0;
        this._ux = 1;
        this._uy = 1;
        this._active = true;
        this._isRoot = false;
        this._g = null;        // 這個 Node 的圖（最多一張）
        this._hit = null;      // 接點擊的範圍
        this._enableHooks = null;
        this._disableHooks = null;
        this._childDirty = false;
        /** 排子物件的函式（responsiveGrid、evenStrip、centeredRows 會設）。 */
        this.layoutFn = null;
        dirty.add(this);
    }

    // ----- 階層 -----

    /** 掛到 parent 底下（排在最後面＝畫在最上面）。 */
    setParent(parent) {
        if (this.parent === parent) return this;
        if (this.parent instanceof Node) this.parent._childrenChanged();
        const wasLive = this.activeInHierarchy;
        parent.addChild(this);
        if (parent instanceof Node) parent._childrenChanged();
        dirty.add(this);
        if (!wasLive && this.activeInHierarchy) fireEnable(this);
        return this;
    }

    /** 子物件裡的 Node（不含自己的圖與點擊範圍）。 */
    get nodes() {
        return this.children.filter(c => c instanceof Node);
    }

    _internalCount() {
        return (this._hit ? 1 : 0) + (this._g && this._g.obj ? 1 : 0);
    }

    /** 在兄弟之間排第幾個（0 = 最底下）。 */
    setSiblingIndex(index) {
        const p = this.parent;
        if (!p) return;
        const base = p instanceof Node ? p._internalCount() : 0;
        const max = p.children.length - 1;
        p.setChildIndex(this, Math.min(Math.max(base + index, base), max));
        if (p instanceof Node) p._childrenChanged();
    }

    get siblingIndex() {
        const p = this.parent;
        if (!p) return 0;
        return p.children.indexOf(this) - (p instanceof Node ? p._internalCount() : 0);
    }

    /** SetAsLastSibling：畫在兄弟的最上面。 */
    toFront() {
        if (this.parent) this.setSiblingIndex(this.parent.children.length);
    }

    /** SetAsFirstSibling。 */
    toBack() {
        this.setSiblingIndex(0);
    }

    _childrenChanged() {
        this._childDirty = true;
        dirty.add(this);
    }

    /** 整個拿掉（含子物件）。 */
    remove() {
        const p = this.parent;
        if (this.activeInHierarchy) fireDisable(this);
        const drop = n => {
            rt.stopRoutinesOf(n);
            if (n._g && n._g.kind === 'image' && n._g.path) assets.release(n._g.path, n._g.maxSize, n);
            for (const c of n.children) if (c instanceof Node) drop(c);
        };
        drop(this);
        if (p) p.removeChild(this);
        if (p instanceof Node) p._childrenChanged();
        dirty.delete(this);
        this.destroy({ children: true });
    }

    // ----- 開關 -----

    get active() { return this._active; }

    get activeInHierarchy() {
        let n = this;
        while (n) {
            if (n instanceof Node) {
                if (!n._active) return false;
                if (n._isRoot) return true;
            }
            n = n.parent;
        }
        return false;
    }

    setActive(value) {
        value = !!value;
        if (this._active === value) return;
        const parentLive = this._isRoot || (this.parent instanceof Node && this.parent.activeInHierarchy);
        if (!value && parentLive) fireDisable(this);
        this._active = value;
        this.visible = value;
        if (this.parent instanceof Node) this.parent._childrenChanged();
        if (value) {
            dirty.add(this);
            if (parentLive) fireEnable(this);
        }
    }

    /** 這個 Node 每次被打開時叫（對應 OnEnable）。註冊當下已經開著的話馬上叫一次。 */
    onEnable(fn) {
        (this._enableHooks || (this._enableHooks = [])).push(fn);
        if (this.activeInHierarchy) fn();
        return this;
    }

    onDisable(fn) {
        (this._disableHooks || (this._disableHooks = [])).push(fn);
        return this;
    }

    /** 每一幀叫 fn(dt)，只在開著的時候叫（對應 Update）。 */
    onUpdate(fn) {
        rt.addUpdater(this, fn);
        return this;
    }

    /** StartCoroutine。 */
    start(gen) {
        return rt.startRoutine(this, gen);
    }

    stop(routine) {
        rt.stopRoutine(routine);
    }

    stopAll() {
        rt.stopRoutinesOf(this);
    }

    // ----- 位置與大小 -----

    setAnchors(minX, minY, maxX, maxY) {
        this.anchorMin.x = minX; this.anchorMin.y = minY;
        this.anchorMax.x = maxX; this.anchorMax.y = maxY;
        dirty.add(this);
        return this;
    }

    setPivot(x, y) {
        this.pivotUV.x = x; this.pivotUV.y = y;
        this._childDirty = true;
        this._gDirty = true;
        dirty.add(this);
        return this;
    }

    /** anchoredPosition。 */
    setPos(x, y) {
        this.anchoredPosition.x = x; this.anchoredPosition.y = y;
        if (!flushing && this._w > 0 && !dirty.has(this)) this._reposition();
        else dirty.add(this);
        return this;
    }

    get posX() { return this.anchoredPosition.x; }
    get posY() { return this.anchoredPosition.y; }

    /** sizeDelta。 */
    setSizeDelta(w, h) {
        this.sizeDelta.x = w; this.sizeDelta.y = h;
        dirty.add(this);
        return this;
    }

    /** offsetMin = (left, bottom)、offsetMax = (right, top)，跟 Unity 一樣 offsetMax 往內縮是負的。 */
    setOffsets(left, bottom, right, top) {
        this.sizeDelta.x = right - left;
        this.sizeDelta.y = top - bottom;
        this.anchoredPosition.x = left + this.sizeDelta.x * this.pivotUV.x;
        this.anchoredPosition.y = bottom + this.sizeDelta.y * this.pivotUV.y;
        dirty.add(this);
        return this;
    }

    /** 實際的寬高（rect.width / rect.height）。 */
    get w() { if (dirty.size) flushLayout(); return this._w; }
    get h() { if (dirty.size) flushLayout(); return this._h; }

    /** rect 的四個邊，以 pivot 為原點、y 往上（跟 RectTransform.rect 一樣）。 */
    get rect() {
        const w = this.w, h = this.h;
        const xMin = -this.pivotUV.x * w, yMin = -this.pivotUV.y * h;
        return { xMin, yMin, xMax: xMin + w, yMax: yMin + h, width: w, height: h, centerX: xMin + w / 2, centerY: yMin + h / 2 };
    }

    /** 旋轉，度，逆時針為正（localEulerAngles.z）。 */
    setRot(degrees) {
        this._rot = degrees;
        this.rotation = -degrees * rt.DEG2RAD;
        return this;
    }

    get rot() { return this._rot; }

    /** localScale。 */
    setScale(sx, sy = sx) {
        this._ux = sx; this._uy = sy;
        this.scale.set(sx, sy);
        return this;
    }

    get scaleX() { return this._ux; }
    get scaleY() { return this._uy; }

    _computePlacement() {
        const p = this.parent;
        const pw = p._w, ph = p._h;
        const ax0 = this.anchorMin.x * pw, ay0 = this.anchorMin.y * ph;
        const ax1 = this.anchorMax.x * pw, ay1 = this.anchorMax.y * ph;
        const w = Math.max(0, (ax1 - ax0) + this.sizeDelta.x);
        const h = Math.max(0, (ay1 - ay0) + this.sizeDelta.y);
        // pivot 在父物件裡的位置（父物件左下角為原點）
        const px = ax0 + (ax1 - ax0) * this.pivotUV.x + this.anchoredPosition.x;
        const py = ay0 + (ay1 - ay0) * this.pivotUV.y + this.anchoredPosition.y;
        // 父物件的 Pixi 原點在它的 pivot，y 往下
        return { w, h, x: -p.pivotUV.x * pw + px, y: p.pivotUV.y * ph - py };
    }

    _reposition() {
        if (!(this.parent instanceof Node)) return;
        const pl = this._computePlacement();
        this.position.set(pl.x, pl.y);
    }

    _relayout() {
        let sizeChanged = false;
        if (this._isRoot) {
            sizeChanged = this._rootResized === true;
            this._rootResized = false;
        } else {
            if (!(this.parent instanceof Node)) return;
            const pl = this._computePlacement();
            this.position.set(pl.x, pl.y);
            sizeChanged = pl.w !== this._w || pl.h !== this._h;
            this._w = pl.w;
            this._h = pl.h;
        }
        const gfx = sizeChanged || this._gDirty;
        if (gfx) {
            this._gDirty = false;
            this._updateGraphic();
            this._updateHit();
        }
        const kids = sizeChanged || this._childDirty;
        this._childDirty = false;
        if (kids) {
            if (this.layoutFn) this.layoutFn(this);
            for (const c of this.children) if (c instanceof Node) c._relayout();
        }
        dirty.delete(this);
    }

    /** 這個 Node 自己座標裡的一點（pivot 為原點、y 往上）→ 整個畫面的座標（Pixi global，y 往下）。 */
    toWorld(x = 0, y = 0) {
        flushLayout();
        return this.toGlobal({ x, y: -y });
    }

    /** 畫面座標 → 這個 Node 自己的座標（pivot 為原點、y 往上）。 */
    fromWorld(global) {
        flushLayout();
        const p = this.toLocal(global);
        return { x: p.x, y: -p.y };
    }

    /** 畫面上的一點有沒有落在這個 Node 的框裡。 */
    containsWorld(global) {
        const p = this.fromWorld(global);
        const r = this.rect;
        return p.x >= r.xMin && p.x <= r.xMax && p.y >= r.yMin && p.y <= r.yMax;
    }

    // ----- 接點擊 -----

    /** raycastTarget：true 的話這個 Node 的框會接到點擊（也會擋住後面的東西）。 */
    setRaycast(value) {
        if (value && !this._hit) {
            this._hit = new Container();
            this._hit.label = 'hit';
            this.addChildAt(this._hit, 0);
            this._updateHit();
        }
        if (this._hit) this._hit.eventMode = value ? 'static' : 'none';
        return this;
    }

    get raycast() { return !!this._hit && this._hit.eventMode === 'static'; }

    _updateHit() {
        if (!this._hit) return;
        this._hit.hitArea = new Rectangle(-this.pivotUV.x * this._w, -(1 - this.pivotUV.y) * this._h, this._w, this._h);
    }

    /** CanvasGroup.blocksRaycasts / Button.interactable：false 的話這個 Node 跟底下的東西都點不到。 */
    setInteractable(value) {
        this.eventMode = value ? (this._listening ? 'static' : 'passive') : 'none';
        this.interactiveChildren = !!value;
        return this;
    }

    /**
     * 接一種指標事件（'pointertap'、'pointerdown'…）。會順便打開 raycast，而且事件到這裡就停，
     * 不會再往上傳給祖先（跟 Unity 一樣：最近的那個處理者吃掉）。
     * Pixi 只會把冒泡上來的事件交給 eventMode 是 static 的物件，所以這裡一併設好。
     */
    listen(type, fn) {
        this.setRaycast(true);
        this._listening = true;
        if (this.eventMode !== 'none') this.eventMode = 'static';
        this.on(type, e => { e.stopPropagation(); fn(e); });
        return this;
    }

    /** 點一下（按下、放開都在這個 Node 上）。會順便打開 raycast。 */
    onTap(fn) {
        return this.listen('pointertap', fn);
    }

    /** 手指按下去的那一刻。 */
    onDown(fn) {
        return this.listen('pointerdown', fn);
    }

    // ----- 圖 -----

    _attachGraphic(obj) {
        this.addChildAt(obj, this._hit ? 1 : 0);
    }

    get rectLeft() { return -this.pivotUV.x * this._w; }
    get rectTop() { return -(1 - this.pivotUV.y) * this._h; }

    _updateGraphic() {
        const g = this._g;
        if (!g) return;
        const w = this._w, h = this._h;
        const L = this.rectLeft, T = this.rectTop;
        switch (g.kind) {
            case 'image': {
                const s = g.obj;
                const tex = s.texture;
                const visible = g.enabled && g.hasTexture;
                s.visible = visible;
                if (!visible) break;
                const tw = tex.width, th = tex.height;
                if (g.preserveAspect && tw > 0 && th > 0) {
                    const k = Math.min(w / tw, h / th);
                    s.width = tw * k;
                    s.height = th * k;
                } else {
                    s.width = w;
                    s.height = h;
                }
                s.position.set(L + w / 2, T + h / 2);
                s.tint = g.color;
                s.alpha = g.alpha;
                break;
            }
            case 'solid':
            case 'rounded':
            case 'circle': {
                const d = g.obj;
                d.clear();
                d.visible = g.enabled;
                if (!g.enabled || w <= 0 || h <= 0) break;
                const draw = (dy, color, alpha) => {
                    if (g.kind === 'solid') d.rect(L, T + dy, w, h);
                    else if (g.kind === 'rounded') d.roundRect(L, T + dy, w, h, Math.min(g.radius, w / 2, h / 2));
                    else d.ellipse(L + w / 2, T + h / 2 + dy, w / 2, h / 2);
                    d.fill({ color, alpha });
                };
                if (g.shadow > 0 && g.alpha > 0) draw(g.shadow, 0x000000, SHADOW_ALPHA * g.alpha);
                draw(0, g.color, g.alpha);
                break;
            }
            case 'pie': {
                const d = g.obj;
                d.clear();
                d.visible = g.enabled && g.fill > 0.001;
                if (!d.visible) break;
                const cx = L + w / 2, cy = T + h / 2, r = Math.min(w, h) / 2;
                if (g.fill >= 0.999) {
                    d.circle(cx, cy, r);
                } else {
                    // 從正上方順時針（Pixi 的 y 往下，角度增加就是順時針）
                    const a0 = -Math.PI / 2;
                    d.moveTo(cx, cy);
                    d.arc(cx, cy, r, a0, a0 + g.fill * Math.PI * 2);
                    d.closePath();
                }
                d.fill({ color: g.color, alpha: g.alpha });
                break;
            }
            case 'text':
                this._updateText();
                break;
            default:
                break;
        }
    }

    _refreshGraphic() {
        if (this._w > 0 || (this._g && this._g.kind === 'text' && !this._g.bestFit)) this._updateGraphic();
        else this._gDirty = true;
    }

    /** 換顏色（圖的染色、色塊的顏色、文字的顏色）。alpha 不給就不動。 */
    setColor(color, alpha) {
        const g = this._g;
        if (!g) return this;
        g.color = color;
        if (alpha !== undefined) g.alpha = alpha;
        this._refreshGraphic();
        return this;
    }

    get gColor() { return this._g ? this._g.color : 0xFFFFFF; }

    /** 只改圖的透明度（Image.color.a）。整個 Node 連子物件一起淡的話用 node.alpha。 */
    setGAlpha(alpha) {
        const g = this._g;
        if (!g || g.alpha === alpha) return this;
        g.alpha = alpha;
        this._refreshGraphic();
        return this;
    }

    get gAlpha() { return this._g ? this._g.alpha : 1; }

    /** Image.enabled / Text.enabled：只藏這個 Node 自己的圖，子物件不受影響。 */
    setEnabled(value) {
        const g = this._g;
        if (!g || g.enabled === !!value) return this;
        g.enabled = !!value;
        this._refreshGraphic();
        return this;
    }

    get enabled() { return this._g ? this._g.enabled : false; }

    /** 換圖。path 是素材的相對路徑（null = 沒有圖），maxSize 是最長邊。回傳 Promise，圖載好時結束。 */
    setImage(path, maxSize = 512) {
        const g = this._g;
        if (!g || g.kind !== 'image') return Promise.resolve(null);
        if (g.path && (g.path !== path || g.maxSize !== maxSize)) assets.release(g.path, g.maxSize, this);
        g.path = path || null;
        g.maxSize = maxSize;
        g.evicted = false;
        if (!path) {
            g.hasTexture = false;
            g.obj.texture = Texture.EMPTY;
            this._refreshGraphic();
            return Promise.resolve(null);
        }
        const promise = assets.texture(path, maxSize, { user: this });
        const now = assets.textureNow(path, maxSize);
        if (now) {
            g.obj.texture = now;
            g.hasTexture = true;
            this._refreshGraphic();
            return promise;
        }
        g.hasTexture = false;
        this._refreshGraphic();
        return promise.then(tex => {
            if (this.destroyed || g.path !== path || g.maxSize !== maxSize) return tex;
            if (tex) {
                g.obj.texture = tex;
                g.hasTexture = true;
                this._refreshGraphic();
            }
            return tex;
        });
    }

    /** 直接給一張 Texture（例如從大圖切出來的一塊）。 */
    setTexture(texture) {
        const g = this._g;
        if (!g || g.kind !== 'image') return this;
        if (g.path) assets.release(g.path, g.maxSize, this);
        g.path = null;
        g.obj.texture = texture || Texture.EMPTY;
        g.hasTexture = !!texture;
        this._refreshGraphic();
        return this;
    }

    get imagePath() { return this._g && this._g.kind === 'image' ? this._g.path : null; }
    get hasImage() { return !!(this._g && this._g.kind === 'image' && (this._g.path || this._g.hasTexture)); }

    _textureEvicted() {
        const g = this._g;
        if (!g || g.kind !== 'image') return;
        g.obj.texture = Texture.EMPTY;
        g.hasTexture = false;
        g.evicted = true;
        this._refreshGraphic();     // 圖沒了就藏起來：不然之前被 setEnabled(true) 打開的 sprite 會停在「看得見、但貼圖是空的」
    }

    /** 扇形填滿的比例 0～1（Image.fillAmount）。 */
    setFill(amount) {
        const g = this._g;
        if (!g || g.kind !== 'pie') return this;
        amount = rt.clamp01(amount);
        if (g.fill === amount) return this;
        g.fill = amount;
        this._refreshGraphic();
        return this;
    }

    setText(text) {
        const g = this._g;
        if (!g || g.kind !== 'text') return this;
        text = text == null ? '' : String(text);
        if (g.text === text) return this;
        g.text = text;
        this._refreshGraphic();
        return this;
    }

    get text() { return this._g && this._g.kind === 'text' ? this._g.text : ''; }

    _updateText() {
        const g = this._g, t = g.obj;
        const w = this._w, h = this._h;
        t.visible = g.enabled && g.text.length > 0;
        let size = g.fontSize;
        if (g.bestFit && w > 0 && h > 0) size = fitFontSize(g, w, h);
        const style = t.style;
        style.fontSize = size;
        style.lineHeight = Math.round(size * 1.2);
        style.fill = g.color;
        style.align = g.align;
        style.wordWrap = !!g.wrap && w > 0;
        style.wordWrapWidth = Math.max(8, w);
        style.breakWords = true;
        t.text = g.text;
        t.alpha = g.alpha;
        t.resolution = env.textRes;
        const ax = g.align === 'left' ? 0 : g.align === 'right' ? 1 : 0.5;
        const ay = g.valign === 'top' ? 0 : g.valign === 'bottom' ? 1 : 0.5;
        t.anchor.set(ax, ay);
        t.position.set(this.rectLeft + ax * w, this.rectTop + ay * h);
    }
}

// ---------- 文字縮放（Best Fit）----------

const measureStyle = new TextStyle({ fontFamily: FONT, fontWeight: '700' });
const fitCache = new Map();

function textFits(g, size, w, h) {
    measureStyle.fontSize = size;
    measureStyle.lineHeight = Math.round(size * 1.2);
    measureStyle.wordWrap = !!g.wrap;
    measureStyle.wordWrapWidth = Math.max(8, w);
    measureStyle.breakWords = true;
    const m = CanvasTextMetrics.measureText(g.text, measureStyle);
    const lines = m.lines ? m.lines.length : 1;
    const height = (lines - 1) * measureStyle.lineHeight + size;
    return m.maxLineWidth <= w + 1 && height <= h + 1;
}

/** 寬跟高都放得下的最大字級（Unity 的 Best Fit 只看寬，這裡兩個都看，字不會撐出框）。 */
function fitFontSize(g, w, h) {
    const key = g.text + '|' + Math.round(w) + '|' + Math.round(h) + '|' + g.bestFit.min + '|' + g.bestFit.max + '|' + (g.wrap ? 1 : 0);
    const cached = fitCache.get(key);
    if (cached !== undefined) return cached;
    let lo = Math.min(g.bestFit.min, g.bestFit.max), hi = g.bestFit.max;
    let best = lo;
    if (textFits(g, hi, w, h)) best = hi;
    else {
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (textFits(g, mid, w, h)) lo = mid;
            else hi = mid;
        }
        best = lo;
    }
    if (fitCache.size > 2000) fitCache.clear();
    fitCache.set(key, best);
    return best;
}

/** 解析度變了（視窗大小、縮放）之後把所有文字重畫一次，才不會糊。 */
export function refreshAllText(node = env.root) {
    if (!node) return;
    if (node._g && node._g.kind === 'text') node._updateGraphic();
    for (const c of node.children) if (c instanceof Node) refreshAllText(c);
}

// ---------- 最基本的積木（對應 Builder 的小工具）----------

/** CreateChild：一個空的 Node。 */
export function child(name, parent) {
    const node = new Node(name);
    if (parent) node.setParent(parent);
    return node;
}

/** Stretch：貼滿父物件。 */
export function stretch(node) {
    node.setAnchors(0, 0, 1, 1);
    node.pivotUV.x = node.pivotUV.y = 0.5;
    node.anchoredPosition.x = node.anchoredPosition.y = 0;
    node.setSizeDelta(0, 0);
    return node;
}

/**
 * 場景背景的兩邊各接一張「左右翻過來的同一張圖」（2026-12-13）。
 * 整張場景是 16:9，以前是「鋪滿螢幕、多的裁掉」——在比 16:9 還寬的手機上裁的是上下，站在最前面的角色腳被切掉、牆上的東西頭被切掉。
 * 現在場景一律照螢幕的高放滿（4:3 的平板跟以前一樣是左右裁掉一點），比場景寬的螢幕兩邊就用這兩張鏡像接出去：
 * 邊緣是同一排像素，接得起來。bg 是 ui.stretch 在場景裡的那張背景圖；回傳 { set(path, maxSize), fit(sceneW, stageW) }，
 * 換背景一律叫 set（三張一起換）、畫面排版時叫 fit。兩張鏡像是 bg 的子物件，所以 bg.alpha 淡入淡出時一起變。
 */
export function mirroredSides(bg) {
    const sides = [-1, 1].map(k => {
        const s = image(k < 0 ? 'MirrorLeft' : 'MirrorRight', bg, null, { maxSize: bg._g.maxSize });
        s.setAnchors(k < 0 ? 0 : 1, 0, k < 0 ? 0 : 1, 1);
        s.pivotUV.x = s.pivotUV.y = 0.5;
        s.setScale(-1, 1);
        s.setActive(false);
        return s;
    });
    return {
        sides,
        set(path, maxSize) {
            for (const s of sides) s.setImage(path, maxSize);
            return bg.setImage(path, maxSize);
        },
        fit(sceneW, stageW) {
            const wide = stageW > sceneW + 1;
            sides.forEach((s, i) => {
                s.setActive(wide);
                s.setSizeDelta(sceneW, 0);
                s.anchoredPosition.x = (i ? 1 : -1) * (sceneW / 2 - 1);   // 疊一個像素，接縫才不會露出一條線
            });
        }
    };
}

/** Inset：貼滿父物件但四邊往內縮。 */
export function inset(node, px) {
    node.setAnchors(0, 0, 1, 1);
    node.pivotUV.x = node.pivotUV.y = 0.5;
    node.setOffsets(px, px, -px, -px);
    return node;
}

/** Anchor：用父物件的百分比定位，可再加左下／右上的留白。min、max、offMin、offMax 都是 [x, y]。 */
export function anchor(node, min, max, offMin = [0, 0], offMax = [0, 0]) {
    node.setAnchors(min[0], min[1], max[0], max[1]);
    node.pivotUV.x = node.pivotUV.y = 0.5;
    node.setOffsets(offMin[0], offMin[1], offMax[0], offMax[1]);
    return node;
}

/** Size：錨點與 pivot 都在正中間，固定大小。 */
export function size(node, w, h) {
    node.setAnchors(0.5, 0.5, 0.5, 0.5);
    node.pivotUV.x = node.pivotUV.y = 0.5;
    node.setSizeDelta(w, h);
    return node;
}

/** Place：錨在父物件的某一點（或某一段），給位置與大小。anchorMin、anchorMax、pos、sz 都是 [x, y]。 */
export function place(node, anchorMin, anchorMax, pos, sz) {
    node.setAnchors(anchorMin[0], anchorMin[1], anchorMax[0], anchorMax[1]);
    node.pivotUV.x = node.pivotUV.y = 0.5;
    node.setSizeDelta(sz[0], sz[1]);
    node.setPos(pos[0], pos[1]);
    return node;
}

function graphicsNode(kind, name, parent, color, alpha, extra) {
    const node = child(name, parent);
    const obj = new Graphics();
    node._g = Object.assign({ kind, obj, color, alpha, enabled: true, shadow: 0, radius: ROUND_RADIUS }, extra);
    node._attachGraphic(obj);
    node._gDirty = true;
    return node;
}

/** CreateSolid：單純的色塊。 */
export function solid(name, parent, color, alpha = 1) {
    return graphicsNode('solid', name, parent, color, alpha);
}

/** 圓角方塊（Unity 那邊是 roundrect.png 九宮格，圓角半徑 72，框太小時跟著縮）。 */
export function rounded(name, parent, color, alpha = 1, radius = ROUND_RADIUS) {
    return graphicsNode('rounded', name, parent, color, alpha, { radius });
}

/** 實心圓（Unity 那邊是 circle.png）。框不是正方形時是橢圓。 */
export function circle(name, parent, color, alpha = 1) {
    return graphicsNode('circle', name, parent, color, alpha);
}

/** 扇形填滿的圓（Image.Type.Filled、Radial360、從正上方順時針），用 setFill(0～1)。 */
export function pie(name, parent, color, alpha = 1) {
    return graphicsNode('pie', name, parent, color, alpha, { fill: 0 });
}

/** AddShadow：柔和的下方陰影（只有 rounded / circle / solid 有）。 */
export function addShadow(node, distance = 6) {
    if (node._g) {
        node._g.shadow = distance;
        node._refreshGraphic();
    }
    return node;
}

/**
 * CreateImage：一張圖。path 是素材的相對路徑（可以先給 null，之後 setImage）。
 * options：tint 染色、alpha、preserveAspect、maxSize 最長邊（預設 512）。
 */
export function image(name, parent, path, options = {}) {
    const node = child(name, parent);
    const sprite = new Sprite(Texture.EMPTY);
    sprite.anchor.set(0.5);
    node._g = {
        kind: 'image', obj: sprite, enabled: true, hasTexture: false, evicted: false,
        path: null, maxSize: options.maxSize || 512,
        color: options.tint === undefined ? 0xFFFFFF : options.tint,
        alpha: options.alpha === undefined ? 1 : options.alpha,
        preserveAspect: !!options.preserveAspect
    };
    node._attachGraphic(sprite);
    // 圖被丟掉過的話，畫面再打開時載回來
    node.onEnable(() => {
        const g = node._g;
        if (g.evicted && g.path) node.setImage(g.path, g.maxSize);
    });
    if (path) node.setImage(path, node._g.maxSize);
    return node;
}

/**
 * CreateText：粗體、置中、深色。options：
 *   bestFit: [最小, 最大]  放不下就縮字（寬高都看）
 *   wrap: true             可以折行
 *   align: 'left' | 'center' | 'right'，valign: 'top' | 'middle' | 'bottom'
 *   outline: true          白色柔邊（標題用）
 */
export function text(name, parent, content, fontSize, color = Colors.Ink, options = {}) {
    const node = child(name, parent);
    const style = new TextStyle({
        fontFamily: FONT, fontWeight: '700', fontSize, fill: color, align: options.align || 'center', padding: 6
    });
    if (options.outline) style.stroke = { color: 0xFFFFFF, width: 6, alpha: 0.9, join: 'round' };
    const obj = new Text({ text: '', style });
    node._g = {
        kind: 'text', obj, enabled: true, color, alpha: 1,
        text: content == null ? '' : String(content), fontSize,
        bestFit: options.bestFit ? { min: options.bestFit[0], max: options.bestFit[1] } : null,
        wrap: !!options.wrap, align: options.align || 'center', valign: options.valign || 'middle'
    };
    node._attachGraphic(obj);
    node._gDirty = true;
    return node;
}

/** FitText：字放不下就自動縮小（最小 minSize，最大是原本的字級）。 */
export function fitText(node, minSize) {
    const g = node._g;
    g.bestFit = { min: minSize, max: g.fontSize };
    g.wrap = true;
    node._refreshGraphic();
    return node;
}

/** Localize：文字跟著語言設定走。 */
export function localize(node, key) {
    bindSettings(node, () => node.setText(Strings.get(key)));
    return node;
}

/** 開著的時候跟著設定變（一打開先套一次）。對應 OnEnable 裡 Apply() ＋ 訂閱 AppSettings.Changed。 */
export function bindSettings(node, apply) {
    node.onEnable(() => {
        apply();
        AppSettings.onChanged(apply);
    });
    node.onDisable(() => AppSettings.offChanged(apply));
    return node;
}

/** CreateScreen：一個畫面的根，貼滿安全區，一開始是關著的。 */
export function screen(name, parent) {
    const node = child(name, parent);
    stretch(node);
    node._active = false;
    node.visible = false;
    return node;
}

// ---------- 動畫小元件 ----------

/** Pulse：被點到時放大再彈回來（5%、0.4 秒）。回傳的東西掛在 node.pulse。 */
export function addPulse(node, scaleUp = 1.05, duration = 0.4) {
    let running = null;
    const baseX = node.scaleX, baseY = node.scaleY;
    node.pulse = {
        play() {
            if (running) node.stop(running);
            running = node.start(function* () {
                let t = 0;
                while (t < duration) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / duration);
                    const k = 1 + (scaleUp - 1) * Math.sin(p * Math.PI);
                    node.setScale(baseX * k, baseY * k);
                    yield;
                }
                node.setScale(baseX, baseY);
                running = null;
            });
        },
        resetScale() {
            if (running) { node.stop(running); running = null; }
            node.setScale(baseX, baseY);
        }
    };
    node.onDisable(() => { running = null; node.setScale(baseX, baseY); });
    return node.pulse;
}

/** TapReaction：三種輕微動畫（彈一下、搖一搖、壓一壓）隨機挑一種，不會連續兩次一樣。掛在 node.reaction。 */
export function addTapReaction(node) {
    let running = null;
    let last = -1;
    const baseX = node.scaleX, baseY = node.scaleY, baseRot = node.rot;
    const reset = () => {
        if (running) { node.stop(running); running = null; }
        node.setScale(baseX, baseY);
        node.setRot(baseRot);
    };
    node.reaction = {
        play() {
            let kind;
            do { kind = rt.randomInt(0, 3); } while (kind === last);
            last = kind;
            reset();
            const duration = kind === 0 ? 0.45 : kind === 1 ? 0.6 : 0.55;
            running = node.start(function* () {
                let t = 0;
                while (t < duration) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / duration);
                    if (kind === 0) {
                        const k = 1 + 0.06 * Math.sin(p * Math.PI);
                        node.setScale(baseX * k, baseY * k);
                    } else if (kind === 1) {
                        // 左右搖頭，幅度隨時間收斂
                        node.setRot(baseRot + Math.sin(p * Math.PI * 3) * 4 * (1 - p));
                    } else {
                        // 先壓扁再拉長再回正，像果凍
                        const wave = Math.sin(p * Math.PI * 2) * 0.06 * (1 - p);
                        node.setScale(baseX * (1 + wave), baseY * (1 - wave));
                    }
                    yield;
                }
                node.setScale(baseX, baseY);
                node.setRot(baseRot);
                running = null;
            });
        },
        reset
    };
    node.onDisable(() => { running = null; node.setScale(baseX, baseY); node.setRot(baseRot); });
    return node.reaction;
}

// ---------- 排版元件 ----------

function activeNodes(node) {
    const list = [];
    for (const c of node.children) if (c instanceof Node && c._active) list.push(c);
    return list;
}

/**
 * ResponsiveGrid：格子永遠是正方形、剛好塞滿可用空間。
 * 1～3 顆一排、4 顆 2×2、5～6 顆 3×2、7 顆以上 4 欄；最後一排靠左（跟 GridLayoutGroup 一樣），整塊置中。
 * fit＝true 時七顆以上不固定 4 欄，自己挑格子最大的欄數（2026-12-14 以前的首頁九格用的：寬螢幕上五下四、4:3 三排三個；現在沒有畫面傳 true）。
 */
export function responsiveGrid(node, spacing = 36, maxCell = 520, fit = false) {
    node.layoutFn = n => {
        const items = activeNodes(n);
        const count = items.length;
        if (count === 0) return;
        let columns;
        if (count <= 3) columns = count;
        else if (count === 4) columns = 2;
        else if (count <= 6) columns = 3;
        else columns = 4;
        const cellFor = c => Math.min((n._w - spacing * (c - 1)) / c, (n._h - spacing * (Math.ceil(count / c) - 1)) / Math.ceil(count / c), maxCell);
        // fit：七格以上不固定四欄，試每一種欄數、挑格子最大的；一樣大就用欄數少的（比較方正）
        if (fit && count > 6) {
            columns = 3;
            for (let c = 4; c <= count; c++) if (cellFor(c) > cellFor(columns) + 0.5) columns = c;
        }
        const rows = Math.ceil(count / columns);
        const cell = cellFor(columns);
        if (cell <= 0) return;
        const totalW = columns * cell + (columns - 1) * spacing;
        const totalH = rows * cell + (rows - 1) * spacing;
        // 子物件的 pivot 在父物件的正中間算位置
        const cx = (0.5 - n.pivotUV.x) * n._w, cy = (0.5 - n.pivotUV.y) * n._h;
        items.forEach((item, i) => {
            const col = i % columns, row = Math.floor(i / columns);
            item.anchorMin.x = item.anchorMax.x = n.pivotUV.x;
            item.anchorMin.y = item.anchorMax.y = n.pivotUV.y;
            item.pivotUV.x = item.pivotUV.y = 0.5;
            item.sizeDelta.x = item.sizeDelta.y = cell;
            item.anchoredPosition.x = cx - totalW / 2 + cell / 2 + col * (cell + spacing);
            item.anchoredPosition.y = cy + totalH / 2 - cell / 2 - row * (cell + spacing);
        });
    };
    node._childrenChanged();
    return node;
}

/**
 * EvenStrip：把子物件沿一條線平均排開。空間夠就拉大間距（有上限），不夠就把整條等比縮小。
 * 子物件的大小用它們自己的 sizeDelta。縮的是這一條的 scale，子物件上的彈跳動畫不受影響。
 */
export function evenStrip(node, horizontal, minSpacing = 12, maxSpacing = 70, padding = 10) {
    node.layoutFn = n => {
        const items = activeNodes(n);
        const count = items.length;
        if (count === 0) return;
        const extent = item => (horizontal ? item.sizeDelta.x : item.sizeDelta.y);
        const cross = item => (horizontal ? item.sizeDelta.y : item.sizeDelta.x);
        let total = 0, thickest = 0;
        for (const item of items) {
            total += extent(item);
            thickest = Math.max(thickest, cross(item));
        }
        const available = (horizontal ? n._w : n._h) - padding * 2;
        if (available <= 0) return;
        const gaps = Math.max(0, count - 1);
        const spacing = gaps > 0 ? rt.clamp((available - total) / gaps, minSpacing, maxSpacing) : 0;
        const needed = total + spacing * gaps;
        let scale = needed > available ? available / needed : 1;
        const crossAvailable = horizontal ? n._h : n._w;
        if (crossAvailable > 0 && thickest > crossAvailable) scale = Math.min(scale, crossAvailable / thickest);
        n.setScale(scale);
        const cx = (0.5 - n.pivotUV.x) * n._w, cy = (0.5 - n.pivotUV.y) * n._h;
        let cursor = -needed / 2;
        for (const item of items) {
            const sz = extent(item);
            item.anchorMin.x = item.anchorMax.x = n.pivotUV.x;
            item.anchorMin.y = item.anchorMax.y = n.pivotUV.y;
            item.pivotUV.x = item.pivotUV.y = 0.5;
            const center = cursor + sz / 2;
            // 直的從上往下排
            item.anchoredPosition.x = cx + (horizontal ? center : 0);
            item.anchoredPosition.y = cy + (horizontal ? 0 : -center);
            cursor += sz + spacing;
        }
    };
    node._childrenChanged();
    return node;
}

/**
 * CenteredRows：排成固定幾排的正方形格子，每一排自己置中（九個排兩排是上五下四）。
 * 改的是子物件的大小不是縮放。
 */
export function centeredRows(node, rows = 2, spacing = 24, maxSpacing = 70, maxCell = 300) {
    node.layoutFn = n => {
        const items = activeNodes(n);
        const count = items.length;
        if (count === 0) return;
        const wanted = rt.clamp(rows, 1, count);
        const perRow = Math.ceil(count / wanted);
        const used = Math.ceil(count / perRow);
        const width = n._w, height = n._h;
        const cell = Math.min((width - spacing * (perRow - 1)) / perRow, (height - spacing * (used - 1)) / used, maxCell);
        if (cell <= 0) return;
        const gap = perRow > 1 ? rt.clamp((width - cell * perRow) / (perRow - 1), spacing, Math.max(spacing, maxSpacing)) : 0;
        const top = (used * cell + (used - 1) * spacing) / 2;
        const cx = (0.5 - n.pivotUV.x) * width, cy = (0.5 - n.pivotUV.y) * height;
        items.forEach((item, i) => {
            const row = Math.floor(i / perRow);
            const inRow = Math.min(perRow, count - row * perRow);
            const rowWidth = inRow * cell + (inRow - 1) * gap;
            item.anchorMin.x = item.anchorMax.x = n.pivotUV.x;
            item.anchorMin.y = item.anchorMax.y = n.pivotUV.y;
            item.pivotUV.x = item.pivotUV.y = 0.5;
            item.sizeDelta.x = item.sizeDelta.y = cell;
            item.anchoredPosition.x = cx - rowWidth / 2 + cell / 2 + (i - row * perRow) * (cell + gap);
            item.anchoredPosition.y = cy + top - cell / 2 - row * (cell + spacing);
        });
    };
    node._childrenChanged();
    return node;
}

// ---------- 軟圓風格的積木 ----------

/**
 * CreateTile：白邊圓角方塊。外層白色圓角當邊框（帶陰影），裡面縮進 BORDER 再鋪一層顏色。
 * 回傳 { root, frame, fill }（root 跟 frame 是同一個 Node）。
 */
export function tile(name, parent, w, h, fillColor) {
    const root = rounded(name, parent, Colors.Frame);
    size(root, w, h);
    addShadow(root);
    const fill = rounded('Fill', root, fillColor);
    inset(fill, BORDER);
    return { root, frame: root, fill };
}

/** 圖示的路徑：icon('house') → 'ui/icon_house.png'。 */
export function icon(name) {
    return assets.art('ui', 'icon_' + name);
}

/** AddIcon：在按鈕中間放一個深色圖示，大小是按鈕的 fraction。 */
export function addIcon(button, iconName, fraction) {
    const node = image('Icon', button, icon(iconName), { tint: Colors.Ink, preserveAspect: true, maxSize: 256 });
    const half = 0.5 - fraction * 0.5;
    anchor(node, [half, half], [1 - half, 1 - half]);
    return node;
}

/**
 * CreateTileLabel：格子下方的名稱，白色小圓角底、深色字，字依格子大小自動縮。
 * 回傳 { label, group }。maxSize 不能超過標籤框的高（格子邊長的 18%）。
 */
export function tileLabel(tileNode, content, maxSize = 64) {
    const group = child('LabelGroup', tileNode);
    stretch(group);
    const pill = rounded('LabelPill', group, 0xFFFFFF, 0.85);
    anchor(pill, [0.1, 0.06], [0.9, 0.26]);
    const label = text('Label', group, content, maxSize, Colors.Ink, { bestFit: [Math.min(18, maxSize), maxSize], wrap: true });
    anchor(label, [0.12, 0.07], [0.88, 0.25]);
    return { label, group };
}

/**
 * AddLabelToggle：文字只給家長看。「顯示文字」關著時整塊藏起來、圖長滿格子；打開時圖讓出下面一條。
 * withMin/withMax/noMin/noMax 是 content 在兩種情況下的錨點（[x, y]）。
 */
export function labelToggle(tileNode, labelGroup, content, withMin, withMax, noMin, noMax) {
    bindSettings(tileNode, () => {
        const show = AppSettings.showLabels;
        if (labelGroup) labelGroup.setActive(show);
        if (content) {
            const min = show ? withMin : noMin, max = show ? withMax : noMax;
            content.setAnchors(min[0], min[1], max[0], max[1]);
            content.setOffsets(0, 0, 0, 0);
        }
    });
}

/**
 * CreateRoundButtonBase：圓形按鈕的底（白邊＋陰影＋彩色面），掛了 Pulse。
 * 回傳 { button, face }，button 就是根 Node；要接點擊用 button.onTap(fn)。
 */
export function roundButtonBase(name, parent, faceColor, anchorPt, pos, sz) {
    const button = circle(name, parent, Colors.Frame);
    place(button, anchorPt, anchorPt, pos, [sz, sz]);
    addShadow(button);
    button.setRaycast(true);
    addPulse(button);
    const face = circle('Face', button, faceColor);
    place(face, [0.5, 0.5], [0.5, 0.5], [0, 0], [sz - BORDER * 2, sz - BORDER * 2]);
    return { button, face };
}

/** CreateRoundButton：一點就觸發的圓形按鈕，中間一個圖示。回傳按鈕的 Node。 */
export function roundButton(name, parent, iconName, faceColor, anchorPt, pos, sz) {
    const { button } = roundButtonBase(name, parent, faceColor, anchorPt, pos, sz);
    addIcon(button, iconName, 0.46);
    return button;
}

/** CreateColorButton：一顆圓形色塊，白邊、陰影；被選中時外面多一圈深色（ring.setEnabled(true)）。回傳 { button, ring }。 */
export function colorButton(name, parent, color, anchorPt, pos = [0, 0]) {
    const SIZE = 100;
    const button = child(name, parent);
    place(button, anchorPt, anchorPt, pos, [SIZE, SIZE]);
    const ring = circle('Ring', button, Colors.Ink);
    place(ring, [0.5, 0.5], [0.5, 0.5], [0, 0], [SIZE + 14, SIZE + 14]);
    ring.setEnabled(false);
    const border = circle('Border', button, Colors.Frame);
    addShadow(border);
    place(border, [0.5, 0.5], [0.5, 0.5], [0, 0], [SIZE, SIZE]);
    const face = circle('Face', button, color);
    place(face, [0.5, 0.5], [0.5, 0.5], [0, 0], [SIZE - BORDER * 2, SIZE - BORDER * 2]);
    button.setRaycast(true);
    addPulse(button);
    return { button, ring, face };
}

/** RectMask2D：超出這個 Node 範圍的子物件切掉（也點不到）。 */
export function clip(node) {
    const mask = solid('ClipMask', node, 0xFFFFFF);
    stretch(mask);
    node.mask = mask._g.obj;
    return node;
}

/** CreateArrowButton：卡片頁左右兩顆換頁鈕。回傳 { button, face }。 */
export function arrowButton(name, parent, left) {
    const base = roundButtonBase(name, parent, Colors.Mint, left ? [0, 0.5] : [1, 0.5], [left ? 110 : -110, 0], 170);
    const arrow = addIcon(base.button, 'arrow', 0.45);
    if (left) arrow.setRot(180);
    base.arrow = arrow;          // 首頁會在鈕上放目的地的小圖，那時候把中間這個大箭頭藏起來
    return base;
}

// 現在手指在哪裡（長按鈕要知道手指有沒有滑出去）
const pointers = new Map();
if (typeof window !== 'undefined') {
    const track = e => pointers.set(e.pointerId, clientToGlobal(e));
    window.addEventListener('pointerdown', track, true);
    window.addEventListener('pointermove', track, true);
    const drop = e => pointers.delete(e.pointerId);
    window.addEventListener('pointerup', drop, true);
    window.addEventListener('pointercancel', drop, true);
}

/** 這根手指現在在畫面的哪裡（畫面座標）；已經放開了回 null。錄音鈕這類「按住」的東西用。 */
export function pointerAt(pointerId) {
    return pointers.get(pointerId) || null;
}

/** 瀏覽器的指標事件 → 畫面座標（跟 Pixi 事件的 e.global 同一套）。 */
export function clientToGlobal(e) {
    const canvas = env.canvas;
    if (!canvas) return { x: e.clientX, y: e.clientY };
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/**
 * CreateHoldButton：要按住才觸發的圓形按鈕。外圈桃色進度環、白邊、彩色面、一個圖示。
 * 按住時外圈浮出一圈白色軌道、圓頭的色帶從正上方順時針長出來、最前面帶一顆白珠子，整顆按鈕微微縮一下。
 * 沒按夠久就放開的話整顆晃一下（給大人的提示：這顆要按住）；每一顆長按鈕都有，所以不要另外去轉長按鈕。
 * 回傳 { button, face }；觸發時叫 button.triggered（自己設成函式），也可以用 button.onTriggered(fn)。
 */
export function holdButton(name, parent, iconName, faceColor, anchorPt, pos, sz, holdSeconds = 0.8) {
    const band = 11;
    const center = [0.5, 0.5];
    const button = child(name, parent);
    place(button, anchorPt, anchorPt, pos, [sz, sz]);
    button.setRaycast(true);

    const track = circle('Track', button, 0xFFFFFF, 0);
    place(track, center, center, [0, 0], [sz, sz]);
    const ring = pie('Ring', button, Colors.Peach);
    place(ring, center, center, [0, 0], [sz, sz]);
    const startCap = circle('StartCap', button, Colors.Peach);
    place(startCap, center, center, [0, (sz - band) * 0.5], [band, band]);
    startCap.setEnabled(false);

    const inner = sz - band * 2;
    const border = circle('Border', button, Colors.Frame);
    addShadow(border);
    place(border, center, center, [0, 0], [inner, inner]);
    const face = circle('Face', button, faceColor);
    place(face, center, center, [0, 0], [inner - BORDER * 2, inner - BORDER * 2]);
    if (iconName) addIcon(button, iconName, 0.42);   // 沒給圖示：臉上要畫什麼由外面自己放（聽小熊說的幾步鈕）

    const tipCap = circle('TipCap', button, 0xFFFFFF);
    addShadow(tipCap, 2);
    place(tipCap, center, center, [0, (sz - band) * 0.5], [band + 6, band + 6]);
    tipCap.setEnabled(false);

    const TRACK_ALPHA = 0.65, PRESSED_SCALE = 0.94;
    // 沒按夠久就放開：整顆左右晃一下、外圈的軌道淡淡亮一下再淡掉，讓大人知道「這顆要按住」。
    // 沒有字、不出聲、不擋畫面；小孩一直敲也最多 HINT_COOLDOWN 秒晃一次
    const HINT_SECONDS = 0.45, HINT_ANGLE = 7, HINT_COOLDOWN = 1.2;
    let holding = false, held = 0, press = 0, pointerId = -1;
    let hint = -1, hintCooldown = 0; // hint：晃到第幾秒，-1＝沒在晃
    const listeners = [];
    button.triggered = null;
    button.onTriggered = fn => { listeners.push(fn); return button; };

    const show = () => {
        const progress = holding ? rt.clamp01(held / Math.max(0.01, holdSeconds)) : 0;
        ring.setFill(progress);
        const started = progress > 0.001;
        startCap.setEnabled(started);
        tipCap.setEnabled(started);
        if (started) {
            const radius = (button.w - band) * 0.5;
            const angle = progress * 2 * Math.PI;
            tipCap.setPos(Math.sin(angle) * radius, Math.cos(angle) * radius);
        }
        track.setGAlpha(TRACK_ALPHA * Math.max(press, hint >= 0 ? 1 - hint / HINT_SECONDS : 0));
        button.setScale(rt.lerp(1, PRESSED_SCALE, press));
    };
    const release = () => {
        holding = false;
        held = 0;
        pointerId = -1;
        ring.setFill(0);
    };

    button.listen('pointerdown', e => {
        holding = true;
        held = 0;
        pointerId = e.pointerId;
    });
    button.onUpdate(dt => {
        if (hintCooldown > 0) hintCooldown -= dt;
        if (!holding && press <= 0 && hint < 0) return;
        // 手指放開了、或滑出按鈕外面，就算放開（還沒按滿：晃一下提示）
        if (holding) {
            const at = pointers.get(pointerId);
            if (!at || !button.containsWorld(at)) {
                release();
                if (hintCooldown <= 0) {
                    hint = 0;
                    hintCooldown = HINT_COOLDOWN;
                }
            }
        }
        if (hint >= 0) {
            hint += dt;
            const p = rt.clamp01(hint / HINT_SECONDS);
            button.setRot(Math.sin(p * Math.PI * 4) * HINT_ANGLE * (1 - p));
            if (p >= 1) {
                hint = -1;
                button.setRot(0);
            }
        }
        press = rt.moveTowards(press, holding ? 1 : 0, dt / 0.1);
        if (holding) {
            held += dt;
            if (held >= holdSeconds) {
                // 先放開再通知：通知出去之後這顆按鈕所在的畫面多半就被關掉了
                release();
                show();
                if (button.triggered) button.triggered();
                for (const fn of [...listeners]) fn();
                return;
            }
        }
        show();
    });
    // 畫面被關掉時把樣子收乾淨，下次打開不會留著半圈或縮著的按鈕
    button.onDisable(() => {
        holding = false;
        held = 0;
        press = 0;
        hint = -1;
        hintCooldown = 0;
        button.setRot(0);
        show();
    });
    return { button, face };
}

/** CreateHomeButton：每個畫面右上角長按回首頁的那顆。 */
export function homeButton(parent) {
    return holdButton('HomeButton', parent, 'house', Colors.Mint, [1, 1], [-100, -100], 150);
}

/** CreateTextButton：長方形的文字按鈕。回傳 { button, label }。 */
export function textButton(name, parent, key, color, anchorPt, pos, sz) {
    const { root } = tile(name, parent, sz[0], sz[1], color);
    place(root, anchorPt, anchorPt, pos, sz);
    root.setRaycast(true);
    addPulse(root);
    const label = text('Label', root, Strings.get(key), 48, Colors.Ink);
    inset(label, BORDER);
    fitText(label, 20);
    localize(label, key);
    return { button: root, label };
}

/**
 * CreateDismissArea：彈出面板旁邊暗掉的地方，點了就關。是一片透明的鈕、蓋滿暗底，
 * 要排在面板「前面」建（面板才會蓋在它上面、面板裡的空白不會點到它）。回傳那片 Node，用 .onTap(fn)。
 */
export function dismissArea(dim) {
    const area = child('Dismiss', dim);
    stretch(area);
    area.setRaycast(true);
    return area;
}

// ---------- 拖曳 ----------

/**
 * 讓一個 Node 可以被拖。handlers（都可以不給）：
 *   onDown(e)    手指按下去
 *   onBegin(e)   開始拖（移動超過 threshold 個 CSS 像素才算，跟 Unity 的拖曳門檻一樣）
 *   onDrag(e)    拖著走
 *   onEnd(e)     放開（有拖過）
 *   onTap(e)     放開（沒拖過＝點一下）
 *   onCancel(e)  按下去還沒拖就被系統收走（pointercancel）；有拖過的走 onEnd
 * e.global 是畫面座標，用 someNode.fromWorld(e.global) 換成那個 Node 自己的座標。
 * 一次只認一根手指。回傳 { cancel() }。
 */
export function draggable(node, handlers, threshold = 10) {
    node.setRaycast(true);
    let active = null;

    const move = ev => {
        if (!active || ev.pointerId !== active.id) return;
        const global = clientToGlobal(ev);
        const e = { global, pointerId: ev.pointerId };
        if (!active.dragging) {
            if (Math.hypot(global.x - active.x, global.y - active.y) < threshold) return;
            active.dragging = true;
            if (handlers.onBegin) handlers.onBegin({ global: { x: active.x, y: active.y }, pointerId: ev.pointerId });
        }
        if (handlers.onDrag) handlers.onDrag(e);
    };
    const end = ev => {
        if (!active || ev.pointerId !== active.id) return;
        const was = active;
        detach();
        const e = { global: clientToGlobal(ev), pointerId: ev.pointerId };
        if (was.dragging) { if (handlers.onEnd) handlers.onEnd(e); }
        else if (ev.type === 'pointercancel') { if (handlers.onCancel) handlers.onCancel(e); }
        else if (handlers.onTap) handlers.onTap(e);
    };
    function detach() {
        active = null;
        window.removeEventListener('pointermove', move, true);
        window.removeEventListener('pointerup', end, true);
        window.removeEventListener('pointercancel', end, true);
    }

    node.listen('pointerdown', e => {
        if (active) return;
        active = { id: e.pointerId, x: e.global.x, y: e.global.y, dragging: false };
        window.addEventListener('pointermove', move, true);
        window.addEventListener('pointerup', end, true);
        window.addEventListener('pointercancel', end, true);
        if (handlers.onDown) handlers.onDown({ global: { x: e.global.x, y: e.global.y }, pointerId: e.pointerId });
    });
    node.onDisable(() => {
        if (!active) return;
        const was = active;
        detach();
        if (was.dragging && handlers.onEnd) handlers.onEnd({ global: { x: was.x, y: was.y }, pointerId: was.id, cancelled: true });
    });
    return { cancel: detach, get dragging() { return !!active && active.dragging; } };
}

/** 把 from 自己座標裡的一點換成 to 自己座標裡的位置（都以各自的 pivot 為原點、y 往上）。 */
export function convert(from, x, y, to) {
    return to.fromWorld(from.toWorld(x, y));
}

// ---------- 根 ----------

const REFERENCE = { w: 1600, h: 900 };

function readSafeInsets() {
    let probe = document.getElementById('safe-area-probe');
    if (!probe) {
        probe = document.createElement('div');
        probe.id = 'safe-area-probe';
        probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
            'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);';
        document.body.appendChild(probe);
    }
    const cs = getComputedStyle(probe);
    const px = v => parseFloat(v) || 0;
    return { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
}

/**
 * 建立整棵樹的根（對應 UICanvas ＋ CanvasScaler）。回傳 { root, resize }；
 * 視窗大小變了要叫 resize()。之後建的 safeArea 節點用 fitSafeArea(node) 貼進安全區。
 */
export function createRoot(app) {
    const root = new Node('UICanvas');
    root._isRoot = true;
    root._active = false; // 全部建好再 goLive
    app.stage.addChild(root);
    env.root = root;
    env.canvas = app.canvas;

    const safeNodes = [];
    env.safe = safeNodes;

    const resize = () => {
        const PW = app.screen.width, PH = app.screen.height;
        if (PW <= 0 || PH <= 0) return;
        // 直的拿平板或手機：整個畫面轉 90 度，永遠是橫的（Unity 那邊是鎖橫向）。桌機的瀏覽器視窗拉成直的不轉
        const turned = PH > PW && (navigator.maxTouchPoints || 0) > 0;
        const W = turned ? PH : PW, H = turned ? PW : PH;
        // 寬高各佔一半（matchWidthOrHeight = 0.5，在對數空間裡取中間）
        const s = Math.sqrt((W / REFERENCE.w) * (H / REFERENCE.h));
        const textRes = Math.min(3, Math.max(1, Math.ceil(s * (app.renderer.resolution || 1) * 2) / 2));
        const resChanged = Math.abs(env.scale - s) > 0.001 || textRes !== env.textRes;
        env.scale = s;
        env.textRes = textRes;
        env.turned = turned;
        root.scale.set(s);
        root.rotation = turned ? Math.PI / 2 : 0;
        root.position.set(PW / 2, PH / 2);
        const w = W / s, h = H / s;
        if (w !== root._w || h !== root._h) {
            root._w = w;
            root._h = h;
            root._rootResized = true;
        }
        // 轉過去之後，畫面的左邊是裝置的上面、右邊是下面、上面是右邊、下面是左邊
        const p = readSafeInsets();
        const insets = turned ? { left: p.top, right: p.bottom, top: p.right, bottom: p.left } : p;
        for (const n of safeNodes) {
            n.setAnchors(insets.left / W, insets.bottom / H, 1 - insets.right / W, 1 - insets.top / H);
            n.setOffsets(0, 0, 0, 0);
        }
        dirty.add(root);
        flushLayout();
        if (resChanged) refreshAllText(root);
    };
    return { root, resize };
}

/** SafeAreaFitter：把這個 Node 縮到螢幕的安全區裡（避開瀏海、iPad 底部那條）。 */
export function fitSafeArea(node) {
    stretch(node);
    env.safe.push(node);
    return node;
}

/** 全部建好之後叫一次：根打開，開著的東西的 onEnable 開始跑。 */
export function goLive() {
    const root = env.root;
    root._active = true;
    root.visible = true;
    flushLayout();
    fireEnable(root);
}
