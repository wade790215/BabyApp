// 營地樂器：單簧管「等手指到齊」的狀態機（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.3、S2）。
// 純函式，不 import 任何東西，時間由呼叫的人傳進來（毫秒），所以 Node 可以用模擬的時間測。
//
// 規則（數字都可以用 createSettle({ quiet, max }) 換掉；規格 D6 的起始值 40／90，實機吹過再調）：
// - 吹著（出聲按著）時指法變了，不馬上換音：從最後一次變化起安靜 quiet 毫秒才換，從這一串變化的第一次起最多等 max 毫秒。
//   等的時候前一個音照常響；換的時候畫面用滑音（glide），不重新起音。手指又回到原本的指法＝什麼都不換。
// - 剛按下出聲時，前 quiet 毫秒內有手指在動，起音延到手指到齊（從按下出聲起最多等 max 毫秒）；手指沒在動就馬上起音。
// - 放開出聲沒有等待。
// 畫面的用法：每次手指變了叫 push、出聲按下／放開叫 blow，回傳的事件不是 null 就照做；
// 回傳 null 而且 wait(now) ≥ 0 時，用 setTimeout 照 wait(now) 毫秒之後再叫 poll（不等下一幀）。
//
// 事件：{ type: 'start', set, t, waited }、{ type: 'change', from, set, t, waited }、{ type: 'stop', from, t }。
// 集合可以是任何值，預設用 === 比較（單簧管傳 clarinetdata 的 24 位元整數）；別的寫法給 opts.same。

export const QUIET_MS = 40;
export const MAX_MS = 90;

export function createSettle(opts) {
    const o = opts || {};
    const quiet = o.quiet == null ? QUIET_MS : o.quiet;
    const max = o.max == null ? MAX_MS : o.max;
    const same = o.same || ((a, b) => a === b);

    const s = {
        fingers: o.initial == null ? 0 : o.initial,   // 現在手指的樣子（最新的）
        blowing: false,
        sounding: null,         // 正在響的指法（吹著時才有）
        pending: false,         // 吹著、手指變了、還在等
        startPending: false,    // 剛按出聲、手指還在動、起音延後
        firstAt: -1,            // 這一串等待從什麼時候算（換音＝第一次變化；起音＝按下出聲）
        lastMoveAt: -Infinity,  // 最後一次手指變化
        changes: 0, starts: 0   // 換了幾次、起了幾次音（給測試和除錯看）
    };

    function commit(t) {
        const waited = t - s.firstAt;
        if (s.startPending) {
            s.startPending = false;
            s.sounding = s.fingers;
            s.starts++;
            return { type: 'start', set: s.fingers, t, waited };
        }
        s.pending = false;
        if (same(s.fingers, s.sounding)) return null;
        const from = s.sounding;
        s.sounding = s.fingers;
        s.changes++;
        return { type: 'change', from, set: s.fingers, t, waited };
    }

    function due(t) {
        return t - s.lastMoveAt >= quiet || t - s.firstAt >= max;
    }

    return {
        quiet, max,
        state: s,

        /** 手指變了（set 是現在全部按著的）。回事件或 null。 */
        push(set, t) {
            if (same(set, s.fingers)) return null;
            s.fingers = set;
            s.lastMoveAt = t;
            if (!s.blowing) return null;
            if (s.startPending) return t - s.firstAt >= max ? commit(t) : null;
            if (same(set, s.sounding)) { s.pending = false; return null; }   // 回到原本的指法：不用換
            if (!s.pending) { s.pending = true; s.firstAt = t; }
            return t - s.firstAt >= max ? commit(t) : null;
        },

        /** 出聲按下（on＝true）或放開。 */
        blow(on, t) {
            if (on) {
                if (s.blowing) return null;
                s.blowing = true;
                s.pending = false;
                if (t - s.lastMoveAt < quiet) {
                    s.startPending = true;
                    s.firstAt = t;
                    return null;
                }
                s.firstAt = t;
                s.startPending = true;
                return commit(t);          // 手指沒在動：馬上起音，waited 0
            }
            if (!s.blowing) return null;
            const from = s.sounding;
            s.blowing = false; s.pending = false; s.startPending = false; s.sounding = null;
            return { type: 'stop', from, t };
        },

        /** 時間到了沒：到了就回事件。 */
        poll(t) {
            if (!s.blowing || !(s.pending || s.startPending)) return null;
            return due(t) ? commit(t) : null;
        },

        /** 還要等幾毫秒再 poll；沒在等回 −1。 */
        wait(t) {
            if (!s.blowing || !(s.pending || s.startPending)) return -1;
            return Math.max(0, Math.min(s.lastMoveAt + quiet, s.firstAt + max) - t);
        },

        /** 全部放開（取消、失焦）。 */
        reset(set) {
            s.blowing = false; s.pending = false; s.startPending = false; s.sounding = null;
            s.firstAt = -1; s.lastMoveAt = -Infinity;
            if (set !== undefined) s.fingers = set;
        }
    };
}
