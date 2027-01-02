// 音樂遊戲：播放器（2026-12-31 M1，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 2.4～2.6、5.4）。「先聽一次」和營地的唱片機共用。
// 純邏輯，只 import songs.js；不碰聲音、不碰畫面。時鐘是外面給的：每一幀叫 tick(現在的毫秒)，用哪個時鐘都可以（沒有聲音時用畫面的時鐘照樣播得完），
// 但是同一次播放從頭到尾要用同一個。
//
//   const p = createPlayer({ noteOn(note, i), noteOff(note, i), onEnd() })
//     note 是 buildTune 的音。要發聲用 note.sound（單簧管低一個全音已經算好了），畫面上的鍵用 note.midi。
//     onEnd 只有自己播完（含最後的休止）才叫；stop 不叫。
//   p.play(tune, t, percent)   從頭播（正在播的先停）；第一個音當下就出來。percent 認不得就當 75——唱片機要原速，記得傳 100
//   p.tick(t)、p.stop()        stop：還響著的音一定會先 noteOff
//   p.setTempo(percent)        從下一個音開始生效（現在這個音和它後面的休止照舊的速度）
//   p.playing、p.note（正在響的，沒有是 null）、p.tempo、p.beatAt(t)（播到第幾拍，有小數，給落下的音符用）
//
// 音什麼時候開始是照譜算的，不是照「上一次 tick 是什麼時候」，所以一幀晚一點不會越差越多。
// 兩次 tick 隔超過 GAP_MS（切到背景、整個卡住）：當成暫停過，從停的地方接著播，不會把漏掉的音一口氣全部倒出來。
import { toNumber } from './songs.js';

export const TEMPO_STEPS = [50, 60, 75, 90, 100];
export const DEFAULT_TEMPO = 75;
export const GAP_MS = 1000;

/** 認不得的值當 75。存檔讀回來是字（'60'），也認得。不寫回。 */
export function normalizeTempo(v) {
    const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? parseInt(v, 10) : NaN;
    return TEMPO_STEPS.indexOf(n) >= 0 ? n : DEFAULT_TEMPO;
}
/** －／＋ 鈕：dir 是 -1 或 +1，到底就停在那裡。 */
export function stepTempo(v, dir) {
    const i = TEMPO_STEPS.indexOf(normalizeTempo(v)) + (dir > 0 ? 1 : dir < 0 ? -1 : 0);
    return TEMPO_STEPS[Math.max(0, Math.min(TEMPO_STEPS.length - 1, i))];
}
/** 一拍幾毫秒。 */
export function beatMs(bpm, percent) { return 60000 / bpm * 100 / percent; }
/** 整份用這個速度播要幾毫秒（從頭到尾同一個速度）。 */
export function tuneMs(tune, percent) { return toNumber(tune.beats) * beatMs(tune.bpm, normalizeTempo(percent)); }

export function createPlayer(callbacks) {
    const cb = callbacks || {};
    let tune = null, run = 0;           // run：每次 play／stop 加一；回呼裡又叫了 play 或 stop，舊的那一輪就看得出來要收手
    let next = 0, sounding = null;      // next：下一個要起的音
    let tempo = DEFAULT_TEMPO, wanted = DEFAULT_TEMPO;
    let baseBeat = 0, baseTime = 0;     // 第 baseBeat 拍是 baseTime 毫秒，之後照 tempo 走；換速度就換一個起點
    let last = 0;

    const timeOf = beat => baseTime + (beat - baseBeat) * beatMs(tune.bpm, tempo);
    const endOf = n => toNumber(n.at) + toNumber(n.beats);

    function off() {
        const n = sounding;
        sounding = null;
        if (n && cb.noteOff) cb.noteOff(n, n.i);
    }
    function stop() {
        if (!tune) return false;
        run++;
        tune = null;
        off();
        return true;
    }
    function tick(t) {
        if (!tune) return;
        if (t - last > GAP_MS) baseTime += t - last;
        last = t;
        const mine = run;
        while (run === mine) {
            // 先收再起：兩個音接在一起時，前一個的結束和後一個的開始是同一個時間
            if (sounding) {
                if (timeOf(endOf(sounding)) > t) return;
                off();
            } else if (next < tune.notes.length) {
                const n = tune.notes[next], beat = toNumber(n.at), at = timeOf(beat);
                if (at > t) return;
                next++;
                baseBeat = beat; baseTime = at; tempo = wanted;     // 新的速度從這個音開始
                sounding = n;
                if (cb.noteOn) cb.noteOn(n, n.i);
            } else {
                if (timeOf(toNumber(tune.beats)) > t) return;
                run++;
                tune = null;
                if (cb.onEnd) cb.onEnd();
            }
        }
    }

    return {
        play(newTune, t, percent) {
            stop();
            run++;
            tune = newTune;
            next = 0;
            tempo = wanted = normalizeTempo(percent);
            baseBeat = 0; baseTime = t; last = t;
            tick(t);
        },
        tick,
        stop,
        setTempo(percent) { wanted = normalizeTempo(percent); return wanted; },
        get playing() { return !!tune; },
        get note() { return sounding; },
        get tempo() { return wanted; },
        beatAt(t) {
            if (!tune) return 0;
            return Math.max(0, Math.min(toNumber(tune.beats), baseBeat + (t - baseTime) / beatMs(tune.bpm, tempo)));
        }
    };
}
