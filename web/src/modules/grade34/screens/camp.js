// 營地畫面的入口（index.js 還是 import 這支）：選 3D 還是 2D。
//   網址有 ?camp2d → 建舊的 2D 版（camp2d.js）
//   否則試著建 3D（campscreen3d.js）；丟錯（沒有 WebGL、?nogl、three 建不起來）→ console.warn、改建 2D，
//   並在 screen.game 記 renderer = '2d'、fallback = 原因。
// 2D 和 3D 只會建其中一個：兩邊都會在 window 掛鍵盤監聽，一起建會打架。
// 註：campscreen3d.js 是靜態 import（create 要同步回畫面），所以 ?camp2d 時 three 的檔照樣會載進來，只是不建。
import { create as create2d } from './camp2d.js';
import { create as create3d } from './campscreen3d.js';

const query = new URLSearchParams(location.search);

function as2d(screen, fallback) {
    if (screen && screen.game) { screen.game.renderer = '2d'; screen.game.fallback = fallback; }
    return screen;
}

export function create(parent, nav) {
    if (query.has('camp2d')) return as2d(create2d(parent, nav), null);
    try {
        return create3d(parent, nav);
    } catch (e) {
        const why = String((e && e.message) || e);
        console.warn('[G34] 3D 營地建不起來，改用 2D：' + why);
        return as2d(create2d(parent, nav), why);
    }
}
