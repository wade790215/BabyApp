// 小熊的毛色。換了之後全 App 每一隻小熊都跟著換，記在這台裝置上（babyapp.fur）。
//
// 小熊的圖只有蜂蜜色的，別的顏色不是另外畫的：圖載進來之後在 canvas 上把「毛」的像素換掉，
// 奶油色的肚子和嘴、腮紅、眼睛、鼻子都不動（core/assets.js 的「加工過的圖」）。
// 耳朵裡面、下巴底下那道摺痕是深一階的蜂蜜黃，算毛，會照原本的明暗一起換。
// 為什麼不用 Pixi 的 tint：乘色只能變深，而且整張圖一起染，肚子和腮紅也會變色。
// （2026-12-11 小熊整隻重畫過：顏色還是那幾個，所以下面認毛的門檻沒有動。手上的蜂蜜罐拿掉了。）
//
// 怎麼認出毛：五張圖的毛都是很接近 FUR 的黃，肚子那些奶油色跟它色相一樣、只是淡很多，
// 所以不看色相，看「離 FUR 多遠」與「有多黃」（紅綠裡比較小的那個減藍）。
//   - 很接近 FUR 的：整個換成新顏色，照原本的明暗調（手臂比身體暗一點點，換完還是暗一點點）。
//   - 一點都不黃的（奶油、白、黑、藍）：不動。
//   - 介於中間的是毛跟別的顏色交界那一條抗鋸齒的邊：看它旁邊「不是毛」的那個顏色是什麼，
//     算出這個像素有幾成是毛，就換掉幾成。不這樣做的話，換成粉紅之後眼睛和肚子外面會留一圈黃邊。
import * as assets from './assets.js';
import { prefs } from './settings.js';

const KEY = 'babyapp.fur';
const FUR = [248, 209, 68];
const NEAR = 70;        // 三個顏色差加起來在這以內＝就是毛
const NOT_YELLOW = 50;  // 「有多黃」在這以下＝跟毛無關（奶油色大約 36～40，毛是 140）
const DEEP_YELLOW = 100; // 「有多黃」在這以上又不比毛亮＝毛上面深色的線
const REACH = 2;        // 交界的像素往旁邊看幾格

const luma = (r, g, b) => r * 0.299 + g * 0.587 + b * 0.114;
const FUR_LUMA = luma(FUR[0], FUR[1], FUR[2]);
const clamp255 = v => (v < 0 ? 0 : v > 255 ? 255 : v);

/** 把 ImageData 裡的毛換成 target（0xRRGGBB）。 */
export function recolor(image, target) {
    const { data, width, height } = image;
    const tr = (target >> 16) & 255, tg = (target >> 8) & 255, tb = target & 255;
    const count = width * height;
    // 0＝不是毛（或透明） 1＝毛 2＝交界
    const kind = new Uint8Array(count);
    const edges = [];
    for (let i = 0, p = 0; i < count; i++, p += 4) {
        if (data[p + 3] === 0) continue;
        const r = data[p], g = data[p + 1], b = data[p + 2];
        const yellow = Math.min(r, g) - b;
        if (Math.abs(r - FUR[0]) + Math.abs(g - FUR[1]) + Math.abs(b - FUR[2]) < NEAR) kind[i] = 1;
        // 很黃、而且不比毛亮：毛上面比較深的線（think 那張手臂的輪廓 #d8a830）、毛跟眼睛鼻子交界的暗邊。
        // 這些照明暗換成「深一點的新顏色」就對了；比毛亮的黃才是跟奶油色、白色混出來的邊，走下面那條路
        else if (yellow >= DEEP_YELLOW && luma(r, g, b) <= FUR_LUMA + 4) kind[i] = 1;
        else if (yellow >= NOT_YELLOW) { kind[i] = 2; edges.push(i); }
    }

    // 交界的要看原本的顏色來算，所以先算好、最後一起寫回去
    const patch = new Uint8ClampedArray(edges.length * 3);
    for (let e = 0; e < edges.length; e++) {
        const i = edges[e], p = i * 4;
        const x = i % width, y = (i - x) / width;
        let or = 0, og = 0, ob = 0, others = 0, furs = 0;
        for (let dy = -REACH; dy <= REACH; dy++) {
            const yy = y + dy;
            if (yy < 0 || yy >= height) continue;
            for (let dx = -REACH; dx <= REACH; dx++) {
                const xx = x + dx;
                if (xx < 0 || xx >= width) continue;
                const j = yy * width + xx;
                if (kind[j] === 1) furs++;
                else if (kind[j] === 0 && data[j * 4 + 3] > 128) {
                    or += data[j * 4]; og += data[j * 4 + 1]; ob += data[j * 4 + 2];
                    others++;
                }
            }
        }
        const r = data[p], g = data[p + 1], b = data[p + 2];
        let part; // 這個像素有幾成是毛
        if (furs === 0) part = 0; // 附近根本沒有毛：是別的黃色的東西，不動
        else if (others === 0) part = Math.min(1, (Math.min(r, g) - b) / (Math.min(FUR[0], FUR[1]) - FUR[2]));
        else {
            or /= others; og /= others; ob /= others;
            const fr = FUR[0] - or, fg = FUR[1] - og, fb = FUR[2] - ob;
            const length = fr * fr + fg * fg + fb * fb;
            part = length > 1 ? ((r - or) * fr + (g - og) * fg + (b - ob) * fb) / length : 0;
            part = part < 0 ? 0 : part > 1 ? 1 : part;
        }
        patch[e * 3] = clamp255(r + part * (tr - FUR[0]));
        patch[e * 3 + 1] = clamp255(g + part * (tg - FUR[1]));
        patch[e * 3 + 2] = clamp255(b + part * (tb - FUR[2]));
    }

    for (let i = 0, p = 0; i < count; i++, p += 4) {
        if (kind[i] !== 1) continue;
        const k = luma(data[p], data[p + 1], data[p + 2]) / FUR_LUMA;
        data[p] = clamp255(tr * k);
        data[p + 1] = clamp255(tg * k);
        data[p + 2] = clamp255(tb * k);
    }
    for (let e = 0; e < edges.length; e++) {
        const p = edges[e] * 4;
        data[p] = patch[e * 3];
        data[p + 1] = patch[e * 3 + 1];
        data[p + 2] = patch[e * 3 + 2];
    }
}

const listeners = new Set();
let preparer = null;
let changing = 0;

export const Fur = {
    // 第一個是圖本來的顏色（不加工）。其他的顏色挑的時候要記得：肚子是奶油色，太淡的毛會跟肚子糊在一起；
    // 腮紅是橘粉色，太接近它的毛腮紅會不見。
    all: [
        { id: 'honey', color: 0xF8D144 },
        { id: 'brown', color: 0xC88D5A },
        { id: 'pink', color: 0xF7A3BC },
        { id: 'mint', color: 0x8ED6A6 },
        { id: 'purple', color: 0xB9A2E8 }
    ],

    get current() {
        const id = prefs.getString(KEY, '');
        return this.all.some(f => f.id === id) ? id : this.all[0].id;
    },

    get index() {
        return this.all.findIndex(f => f.id === this.current);
    },

    /** 某張小熊圖在某個毛色（預設＝現在的）下要用的路徑。 */
    path(art, id = this.current) {
        return !art || id === this.all[0].id ? art : assets.transformed('fur', id, art);
    },

    /**
     * 換毛色。馬上就存；畫面上的小熊等新顏色的圖都備好了才一起換（不然會先空一下）。
     * 回傳的 Promise 在小熊換好之後才完成。
     */
    async set(id) {
        if (!this.all.some(f => f.id === id) || id === this.current) return;
        const before = this.current;
        prefs.set(KEY, id);
        const mine = ++changing;
        if (preparer) {
            try { await preparer(id, before); } catch (e) { console.warn('[BabyApp] 毛色的圖備不起來', e); }
        }
        if (mine !== changing) return; // 等的時候又被換成別的了，讓後面那一次去通知
        for (const fn of [...listeners]) fn();
    },

    onChanged(fn) { listeners.add(fn); },
    offChanged(fn) { listeners.delete(fn); },

    /** 小熊那邊登記「換顏色之前先把圖備好」的函式：(新的 id, 舊的 id) => Promise。 */
    prepareWith(fn) { preparer = fn; }
};

assets.registerTransform('fur', (image, id) => {
    const fur = Fur.all.find(f => f.id === id);
    if (fur) recolor(image, fur.color);
});
