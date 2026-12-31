// 營地樂器的觸控層（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.4、S3）：直接接 DOM 的 pointer 事件，鋼琴和單簧管共用。
// 為什麼不用 Pixi 的事件：要自己對每根手指做「滑進滑出換區」「黏住」「遲滯」，要收得到 pointercancel，而且不想每次移動都走 Pixi 的場景命中判定。
// 只 import core 的 ui.js（只用 clientToGlobal）。「手指在哪一區」由呼叫的畫面傳 judge 進來，這一支不認得任何琴鍵、按孔。
//
//   const pad = createTouchpad({
//       toLocal(global)            畫面座標（Pixi global）→ 呼叫端自己的座標（例如板子公分）
//       accept(global, info)       這根手指要不要收（剛按下去時問一次；不收的手指之後的移動、放開都不理）。可省略＝都收
//       judge(local, prevZone, finger)   這一點落在哪一區（任何值；null＝不在任何區）。prevZone 是這根手指上一區（剛按下去是 null）
//       onEnter(finger, zone, how) 手指進了一區：how 'down'（按下去）／'slide'（從別區或區外滑進來）
//       onLeave(finger, zone, how) 手指離開一區：how 'up'／'slide'（滑去別區）／'out'（滑到區外）／'cancel'／'stale'／'stop'
//       onAllOff(reason)           全部放開之後叫一次（reason：'cancel'／'blur'／'hidden'／'pagehide'／'stop'／'manual'）
//   });
//   pad.start() 開始聽（畫面 onEnable）、pad.stop() 不聽並全部放開（畫面 onDisable）
//   pad.releaseAll(reason)、pad.fingers（Map：id → finger）、pad.count
//   pad.eventTime：正在處理 DOM 的按下、移動、放開時，那個事件自己的 timeStamp（原封不動，時鐘對不對由呼叫端判斷）；其他時候（看不見的手指、全部放開）是 null
//   pad.press(id, x, y) / move / release / cancel：看不見的手指（x、y 是畫面座標），走跟真的手指同一條路（除錯、測試用）
//
// finger：{ id, type, zone, x, y（呼叫端座標）, gx, gy（畫面座標）, startZone, data（呼叫端自己放東西） }
// 區的比較用 ===，所以 zone 用字串或數字最方便。
// 取消的規則（規格 2.4）：任何一根 pointercancel、window 失焦、visibilitychange 變 hidden、pagehide、stop() → 全部放開。
// 防卡住：觸控的 pointerdown 而且 isPrimary＝那時候螢幕上沒有別的手指，之前記著還沒放開的觸控一定是漏掉的，先全部放開（how 'stale'）。
import * as ui from '../../../core/ui.js';

const LISTEN_OPTS = { capture: true, passive: true };

export function createTouchpad(opts) {
    const fingers = new Map();
    const stats = { downs: 0, ups: 0, cancels: 0, stale: 0, ignored: 0, allOffs: 0, lastAllOff: '' };
    let listening = false;
    let eventTime = null;           // 正在處理的 DOM 事件的 timeStamp（見檔頭）

    const toLocal = g => (opts.toLocal ? opts.toLocal(g) : { x: g.x, y: g.y });

    function enter(f, zone, how) {
        f.zone = zone;
        if (zone !== null && zone !== undefined && opts.onEnter) opts.onEnter(f, zone, how);
    }
    function leave(f, how) {
        const zone = f.zone;
        f.zone = null;
        if (zone !== null && zone !== undefined && opts.onLeave) opts.onLeave(f, zone, how);
    }

    function down(id, type, primary, global) {
        // 防卡住：新的觸控是 isPrimary，代表螢幕上本來沒有別的手指，之前沒放開的觸控都是漏掉的
        if (type === 'touch' && primary) {
            const stale = [];
            fingers.forEach(f => { if (f.type === 'touch' && f.id !== id) stale.push(f); });
            for (const f of stale) { fingers.delete(f.id); stats.stale++; leave(f, 'stale'); }
        }
        const old = fingers.get(id);
        if (old) { fingers.delete(id); leave(old, 'up'); }        // 同一個 id 又按下去（漏掉了放開）：先收掉舊的
        const local = toLocal(global);
        const info = { id, type, primary };
        if (opts.accept && !opts.accept(global, info, local)) { stats.ignored++; return null; }
        const f = { id, type, zone: null, x: local.x, y: local.y, gx: global.x, gy: global.y, startZone: null, data: {} };
        fingers.set(id, f);
        stats.downs++;
        const zone = opts.judge(local, null, f);
        f.startZone = zone === undefined ? null : zone;
        enter(f, f.startZone, 'down');
        return f;
    }

    function move(id, global) {
        const f = fingers.get(id);
        if (!f) return null;
        const local = toLocal(global);
        f.x = local.x; f.y = local.y; f.gx = global.x; f.gy = global.y;
        let zone = opts.judge(local, f.zone, f);
        if (zone === undefined) zone = null;
        if (zone === f.zone) return f;
        leave(f, zone === null ? 'out' : 'slide');
        enter(f, zone, 'slide');
        return f;
    }

    function up(id) {
        const f = fingers.get(id);
        if (!f) return null;
        fingers.delete(id);
        stats.ups++;
        leave(f, 'up');
        return f;
    }

    function releaseAll(reason, how) {
        const list = [];
        fingers.forEach(f => list.push(f));
        fingers.clear();
        for (const f of list) leave(f, how || 'cancel');
        stats.allOffs++;
        stats.lastAllOff = reason || 'manual';
        if (opts.onAllOff) opts.onAllOff(reason || 'manual');
        return list.length;
    }

    // ----- DOM 事件 -----
    const where = e => ui.clientToGlobal(e);
    /** 處理一個手指事件，處理的時候 pad.eventTime 是這個事件的時間（丟例外也會清掉）。 */
    const timed = (e, fn) => { eventTime = e.timeStamp; try { fn(); } finally { eventTime = null; } };
    const onDown = e => { timed(e, () => down(e.pointerId, e.pointerType || '', !!e.isPrimary, where(e))); };
    const onMove = e => { if (fingers.has(e.pointerId)) timed(e, () => move(e.pointerId, where(e))); };
    const onUp = e => { timed(e, () => up(e.pointerId)); };
    const onCancel = () => { stats.cancels++; releaseAll('cancel'); };
    const onBlur = () => { releaseAll('blur'); };
    const onVisibility = () => { if (document.hidden || document.visibilityState === 'hidden') releaseAll('hidden'); };
    const onPageHide = () => { releaseAll('pagehide'); };

    const POINTER = [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onCancel]];
    function listen(on) {
        if (on === listening) return;
        listening = on;
        const method = on ? 'addEventListener' : 'removeEventListener';
        for (let i = 0; i < POINTER.length; i++) window[method](POINTER[i][0], POINTER[i][1], LISTEN_OPTS);
        window[method]('blur', onBlur);
        window[method]('pagehide', onPageHide);
        document[method]('visibilitychange', onVisibility);
    }

    const vid = id => 'v:' + id;
    return {
        start() { listen(true); },
        stop() { listen(false); if (fingers.size) releaseAll('stop', 'stop'); },
        releaseAll(reason) { return releaseAll(reason || 'manual'); },
        get fingers() { return fingers; },
        get count() { return fingers.size; },
        get listening() { return listening; },
        get eventTime() { return eventTime; },
        stats,
        // 看不見的手指：畫面座標，走跟真的手指同一條路（type 'virtual'，不會觸發防卡住）
        press(id, x, y) { return down(vid(id), 'virtual', false, { x, y }); },
        move(id, x, y) { return move(vid(id), { x, y }); },
        release(id) { return up(vid(id)); },
        cancel() { stats.cancels++; return releaseAll('cancel'); }
    };
}
