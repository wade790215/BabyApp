// 花、樹、盆栽的搖：底固定、越上面彎越多（2026-12-24）。首頁和一天的流程共用；真的把圖彎起來的是 skelmesh.js，這裡只管「怎麼搖」。
//
//   const b = makeBend(art, piece, data.bend, 路徑, 最長邊);     // art 是 ui.image 的那個節點；建不起來（或網址有 ?noskel）回 null，呼叫的人照原本整張圖動
//   b.tick(on, 秒, 幅度)      每一幀叫一次：on＝「會動的背景」開著嗎（關掉就只剩點了的那一下）
//   b.push = 幾度             點了的那一下：頂端多彎幾度（逆時針為正），平均分給每一道關節；做完要放回 0
//   b.show(entry, 路徑)       換成另一張圖（盆栽開花）；關節離底邊的實際高度不變
//
// 資料的 bend：{ joints: [離底邊幾成高, …]（由下往上；最底下那一節不動）, band＝每道關節前後平滑過渡多長（圖高的幾成）,
//   slow＝慢幾倍（樹比花重），tap: true＝點了的那一下也用彎的（沒寫＝照原本整張圖晃） }。比例是照原本那張圖量的。
//
// 畫得出來（網格建好、圖也載到了）的時候把 art 自己那張藏起來；圖還沒到、被丟掉了的時候 art 那張照常出現。
import * as ui from './ui.js';
import { skelImage } from './skelmesh.js';

// 每一道關節彎幾度（由下往上；乘呼叫的人給的幅度）、多快、上面那一道比下面慢幾拍（弧度）。都是起始值，等使用者看過再調
const BEND_DEG = [1.6, 2.2, 2.6];
const BEND_SPEED = 1.3;
const BEND_LAG = 0.6;
const BEND_BAND = 0.14;
const SKEL_ON = !new URLSearchParams(location.search).has('noskel');   // 網址加 ?noskel＝這一次不用（回到整張圖動、節點跟以前一樣）

export function makeBend(art, piece, data, path, maxSize) {
    if (!data || !SKEL_ON) return null;
    const shape = entry => {
        const k = piece.h / entry.h;
        return { joints: data.joints.map(f => f * k), band: (data.band == null ? BEND_BAND : data.band) * k };
    };
    let skel, loaded;
    try {
        skel = ui.stretch(skelImage('Bend', art, null, Object.assign({ maxSize }, shape(piece)))).skel;
        skel.onReadyChange = ready => art.setEnabled(!ready);
        loaded = skel.setImage(path, maxSize);
    } catch (e) {
        console.warn('[BabyApp] 骨架版建不起來，照原本整張轉：' + (e && e.message ? e.message : e));
        return null;
    }
    const api = {
        skel, loaded, push: 0, tap: !!data.tap,
        get ready() { return skel.ready; },
        show(entry, p) { return skel.setImage(p, maxSize, shape(entry)); },
        tick(on, seconds, amount = 1) {
            const s = seconds * BEND_SPEED / (data.slow || 1), n = skel.count;
            for (let i = 0; i < n; i++) {
                skel.setBend(i, (on ? BEND_DEG[Math.min(i, BEND_DEG.length - 1)] * amount * Math.sin(s - i * BEND_LAG) : 0) + api.push / n);
            }
        },
        get info() {
            const k = skel;
            return { ready: k.ready, failed: k.failed, errors: k.errors, lastError: k.lastError, limits: k.limits, ramp: k.ramp, vertices: k.vertices, batched: k.batched, joints: k.joints, angles: k.angles, stats: k.stats };
        }
    };
    return api;
}
