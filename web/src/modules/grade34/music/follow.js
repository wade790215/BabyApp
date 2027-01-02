// 音樂遊戲：「等你彈對才往下」（2026-12-31 M1，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 2.3、2.4、3.2、3.3）。
// 純狀態機，不 import 任何東西；時間都由呼叫的人傳進來（毫秒，跟 settle.js 一樣）。
//
//   const f = createFollow(tune, mode, t)     tune 是 songs.js 的 buildTune；mode：'piano'｜'simple'｜'formal'（單簧管兩檔）
//   鋼琴：  f.down(midi, how, t)  每一根手指（或電腦鍵盤的鍵）進到一個鍵都要叫；how 照 touchpad 的 onEnter：'down'｜'slide'
//           f.up(midi)            每一根離開都要叫（滑走也算）；所以同一個鍵幾根手指壓著，這裡自己數得出來
//   簡單檔：f.blow(on, t)         「出聲」按下 true、放開 false。放開的那一下才換下一個音，所以按著的時候 target 就是正在吹的音
//   正式檔：f.tone(type, midi, t) settle.js 的事件（'start'｜'change'｜'stop'）；midi 是譜上的音，認不得的指法給 null
//   全部放開（失焦、取消）：f.allUp()，不往前
//   每一幀：f.poll(t)
//   重頭來：f.restart(t)。重來之前就按著的鍵、正在吹的那一口氣都不算：要放開再按、重新吹
//
// 會往前的那幾個（down、blow、tone）回 null 或 { type: 'next' 或 'done', note: 剛彈對的那個, target: 下一個（沒有了是 null）, completed }。
//   completed＝整首從第一個音走到最後一個音；只彈一段的 'done' 是 completed: false。記「彈完了」只看這個。
// 彈錯：狀態不變，也不記幾次。過 CLUMP_MS 還是沒有對的，poll 回一次 { type: 'hint', target }，畫面讓該彈的鍵輕輕亮一下
//   （等這一下，是因為手指同時碰到旁邊的鍵不算錯：旁邊的先到、對的馬上跟著到，就不提示）。滑過去的不提示。
//   按對了但離上一個音太近（同一把只往前一個）的，也這樣提示，不然小孩會以為沒反應。
// 休止符不在 tune.notes 裡，所以自己就走過去了；~ 連起來的音已經併成一個，不用再彈。按多長不判。

/** 這麼短的時間裡按下的鍵算「同一把」（毫秒）。 */
export const CLUMP_MS = 80;
/** 同一把裡，第幾個（含）以後的不算對。 */
export const PALM_KEYS = 4;
/** 同一個音卡這麼久，畫面就讓那個鍵一直亮著（規格 2.4；拿 stuckFor 來比）。 */
export const STUCK_MS = 6000;

export function createFollow(tune, mode, t0) {
    if (mode !== 'piano' && mode !== 'simple' && mode !== 'formal') throw new Error('沒有這種彈法：' + mode);
    const notes = tune.notes;
    const held = {};                // 鋼琴：midi → 幾根手指壓著
    let index = 0;
    let since = t0 === undefined ? null : t0;     // 現在這個音從什麼時候開始等（沒給時間就從第一次 poll 算）
    let recent = [];                // 鋼琴：最近 CLUMP_MS 裡新按下的時間（只拿來認手掌）
    let advancedAt = -Infinity;     // 上一次往前的時間：同一把只往前一個音
    let hintAt = null;              // 該提示的時間（彈錯之後才有）；不對外
    let blowing = false;            // 簡單檔：「出聲」按著
    let breath = false;             // 單簧管：現在這一口氣是這一輪（重來之後）才開始吹的

    const target = () => (index < notes.length ? notes[index] : null);
    const finished = () => index >= notes.length;
    const completed = () => finished() && notes.length > 0 && !!tune.whole;

    function advance(t) {
        const note = notes[index];
        index++;
        since = t;
        advancedAt = t;
        hintAt = null;
        return { type: finished() ? 'done' : 'next', note, target: target(), completed: completed() };
    }
    function miss(t) {
        if (hintAt === null) hintAt = t + CLUMP_MS;
        return null;
    }

    return {
        mode,

        down(midi, how, t) {
            const already = held[midi] > 0;
            held[midi] = (held[midi] || 0) + 1;
            if (mode !== 'piano' || how !== 'down' || already) return null;     // 只認新按下去的
            recent = recent.filter(x => t - x <= CLUMP_MS);
            recent.push(t);
            if (finished()) return null;
            const right = midi === target().midi;
            if (t - advancedAt <= CLUMP_MS) return right ? miss(t) : null;      // 同一把已經對過一個：不多走一個音（剛好是下一個音就提示一下），旁邊的不算錯
            if (right && recent.length < PALM_KEYS) return advance(t);
            return miss(t);
        },
        up(midi) {
            if (held[midi] > 1) held[midi]--;
            else delete held[midi];
        },

        blow(on, t) {
            if (mode !== 'simple' || !!on === blowing) return null;
            blowing = !!on;
            if (blowing) { breath = true; return null; }
            const counts = breath;                                              // 重來之前就按著的那一口，放開不算
            breath = false;
            return counts && !finished() ? advance(t) : null;
        },

        tone(type, midi, t) {
            if (mode !== 'formal') return null;
            if (type === 'start') breath = true;
            else if (type !== 'change') { breath = false; return null; }
            if (finished()) return null;
            if (midi !== target().midi || !breath) return miss(t);              // 重來之前就在吹的那一口氣，換到對的音也不算
            // 同一個音連兩次：第二次一定要重新吹（換成替代指法、繞去別的音再回來都不算）
            if (type === 'change' && index > 0 && notes[index - 1].midi === midi) return null;
            return advance(t);
        },

        allUp() {
            Object.keys(held).forEach(k => { delete held[k]; });
            blowing = false;
            breath = false;
        },

        poll(t) {
            if (since === null) since = t;
            if (hintAt === null || t < hintAt || finished()) return null;
            hintAt = null;
            return { type: 'hint', target: target() };
        },

        /** 現在這個音等了多久（毫秒）；彈完了是 0。 */
        stuckFor(t) { return since === null || finished() ? 0 : Math.max(0, t - since); },

        restart(t) {
            index = 0;
            since = t === undefined ? null : t;
            recent = [];
            advancedAt = -Infinity;
            hintAt = null;
            breath = false;
        },

        /** index＝現在等第幾個音（0 起）。刻意沒有彈錯幾次、分數、花了多久。 */
        get state() { return { index, target: target(), done: finished(), completed: completed() }; }
    };
}
