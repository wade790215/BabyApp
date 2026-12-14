// 全 App 共用的一層「幕」（2026-12-14 場景式首頁第二階段）：蓋在所有畫面的上面，平常是透明的、不接點擊。
//
// 用途：從一個地方到下一個地方的時候，畫面往入口拉近、同時把幕蓋上「目的地的顏色」，換好畫面（或房間）、
// 目的地的圖也備好了才掀開——看起來是從那個顏色裡走出來，不是啪一下換掉。
// 第一階段首頁自己有一片 Cover，但它是首頁的子物件，一換畫面就跟著首頁不見，所以別的畫面是「啪」一下出來的。
//
// 誰來掀：
//   - 畫面的根上寫 holdsVeil = true 的（一張場景、要等圖的：首頁、上幼稚園那一類、照顧小熊、大書櫃）自己掀：
//     圖好了叫 app.veil.release()。萬一它忘了或卡住，過 VEIL_MAX_HOLD 秒幕會自己掀，不會把整個 App 蓋住。
//   - 其他畫面不用知道這件事：main.js 的 show() 換完畫面看到幕還蓋著，就自己淡掉（VEIL_AUTO）。
//
// 看得見的時候擋住所有點擊（拉近到一半不能再點別的）。
import * as ui from './ui.js';
import * as rt from './runtime.js';

export const VEIL_IN = 0.35;        // 目的地準備好了，掀開花幾秒
export const VEIL_AUTO = 0.25;      // 沒有說要自己掀的畫面，換完畫面之後自動淡掉花幾秒
export const VEIL_CLOSE = 0.18;     // 回上一層（長按家）：先把幕蓋上花幾秒
export const VEIL_MAX_HOLD = 4.5;   // 說要自己掀的畫面最久可以蓋多久（那些畫面等圖最多等 4 秒）
const BLOCK_FROM = 0.02;            // 多不透明就開始擋點擊

/** 顏色可以寫成 0xRRGGBB 或 '#rrggbb'（資料裡用字串比較好讀）。 */
export function colorOf(value, fallback) {
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return parseInt(value.slice(1), 16);
    return fallback === undefined ? 0xFFFFFF : fallback;
}

export function createVeil(root) {
    const node = ui.stretch(ui.solid('Veil', root, 0xFFFFFF, 0));
    node.setRaycast(false);

    const state = { alpha: 0, color: 0xFFFFFF, holding: false, held: 0, holder: '', released: false, block: false };
    let tween = null;      // { from, to, t, seconds, resolve }：自己跑的那一段淡入淡出

    function apply() {
        if (node.gColor !== state.color) node.setColor(state.color);
        node.setGAlpha(state.alpha);
        node.setRaycast(state.block || state.alpha > BLOCK_FROM);
    }

    function finish(done) {
        const t = tween;
        tween = null;
        if (t && t.resolve) t.resolve(done);
    }

    node.onUpdate(dt => {
        if (tween) {
            tween.t += dt;
            const p = tween.seconds > 0 ? rt.clamp01(tween.t / tween.seconds) : 1;
            state.alpha = rt.lerp(tween.from, tween.to, rt.smoothStep(p));
            apply();
            if (p >= 1) finish(true);
        }
        if (state.holding) {
            state.held += dt;
            if (state.held > VEIL_MAX_HOLD) {
                console.warn('[BabyApp] 幕蓋太久了，自己掀開（' + state.holder + ' 沒有掀）');
                veil.release();
            }
        }
    });

    const veil = {
        node,
        get alpha() { return state.alpha; },
        get color() { return state.color; },
        get holding() { return state.holding; },

        /** 直接設成這樣（畫面自己每一幀推：拉近的時候跟著拉近的進度蓋上）。會打斷正在跑的淡入淡出。 */
        set(alpha, color) {
            if (tween) finish(false);
            state.alpha = rt.clamp01(alpha);
            if (color !== undefined) state.color = colorOf(color, state.color);
            apply();
        },

        /** 花 seconds 秒淡到 to（0＝掀開、1＝蓋滿）。回傳 Promise：淡完是 true，被別的動作打斷是 false。 */
        fade(to, seconds, color) {
            if (tween) finish(false);
            if (color !== undefined) state.color = colorOf(color, state.color);
            apply();
            if (!(seconds > 0) || Math.abs(state.alpha - to) < 0.001) {
                state.alpha = rt.clamp01(to);
                apply();
                return Promise.resolve(true);
            }
            return new Promise(resolve => { tween = { from: state.alpha, to: rt.clamp01(to), t: 0, seconds, resolve }; });
        },

        /**
         * 換畫面之前叫（main.js 的 show）：這一次換畫面還沒有人掀過。
         */
        begin() { state.released = false; state.block = false; state.holding = false; apply(); },   // 上一個畫面留下來的「等人掀」也不算了

        /** 還看不見，但先擋住點擊（拉近的前半段幕還是透明的，這時候就不能再點別的了）。掀開、換畫面的時候自己解除。 */
        block(on) { state.block = !!on; apply(); },

        /**
         * 幕現在蓋著，交給剛打開的那個畫面去掀（main.js 的 show 用）。那個畫面在自己的 onEnable 裡已經掀過了就不算。
         */
        hold(holder) {
            if (state.released || state.alpha <= 0) return;
            state.holding = true;
            state.held = 0;
            state.holder = holder || '';
        },

        /** 目的地準備好了：掀開。回傳 Promise（掀完）。沒蓋著的時候叫也沒關係。 */
        release(seconds) {
            state.holding = false;
            state.released = true;
            state.block = false;
            return veil.fade(0, seconds === undefined ? VEIL_IN : seconds);
        },

        /** 除錯用。 */
        get info() {
            return { alpha: state.alpha, color: '#' + state.color.toString(16).padStart(6, '0'), holding: state.holding,
                holder: state.holder, blocking: state.block || state.alpha > BLOCK_FROM, fading: !!tween };
        }
    };
    return veil;
}
