// 營地擺設、圖鑑卡片上的那一張小圖。現在用的是平板自己的表情符號（一個字），腳下一小團影子——先不花產圖的額度；
// 之後有手繪的圖集，換掉這一支裡面的畫法就好，外面的用法不用變。
// iconNode(ui, 名字, parent, 符號, { shadow, silhouette, fill, resolution })：一個 Node，圖貼著底邊中間、照 Node 的高放大。silhouette＝畫成一團黑影（圖鑑裡還沒拿到的那一格）。
import { Text, Graphics } from '../../../../vendor/pixi.min.mjs';

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const BASE = 120;      // 字畫多大（再照 Node 的高縮放）

export function iconNode(ui, name, parent, icon, options = {}) {
    const node = ui.child(name, parent);
    const shadow = new Graphics();
    if (options.shadow !== false) node.addChild(shadow);
    const glyph = new Text({ text: icon || '❔', style: { fontFamily: EMOJI_FONT, fontSize: BASE, fill: 0xffffff, padding: 16 }, resolution: options.resolution || 2 });
    glyph.anchor.set(0.5, 0.5);
    if (options.silhouette) { glyph.tint = 0x10182c; glyph.alpha = 0.55; }
    node.addChild(glyph);
    const fill = options.fill || 1;      // 圖佔 Node 高的幾成（Node 比圖大＝點得到的範圍比較大）
    let lift = 0;                          // 圖浮起來多高（拖的時候、落下來的時候）；影子留在地上
    node.layoutFn = n => {
        const h = n._h * fill, s = h / (BASE * 1.18);
        glyph.scale.set(s);
        const cx = (0.5 - n.pivotUV.x) * n._w, bottom = n.pivotUV.y * n._h;
        glyph.position.set(cx, bottom - h * 0.5 - lift);
        const fade = Math.max(0.25, 1 - lift / 400);
        shadow.clear().ellipse(cx, bottom - h * 0.04, h * 0.34 * fade, h * 0.07 * fade).fill({ color: 0x1b2540, alpha: 0.22 });
    };
    node.setLift = px => { lift = px; if (node._h > 0) node.layoutFn(node); };
    node.glyph = glyph;
    node.setIcon = next => { glyph.text = next || '❔'; };
    return node;
}
