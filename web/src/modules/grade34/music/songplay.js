// 曲子模式的邏輯（2026-12-31 M3，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 第 2 節）：選曲單、等你彈對、先聽一次、音符落到哪、哪個鍵要亮。
// 不碰畫面、不碰聲音、不碰存檔；時間（毫秒）都由外面傳進來，Node 直接測得到。畫面在 screens/songui.js（兩個樂器共用）和各自的樂器畫面。
//
//   songList(songs, draft, seen, checked)     → 選曲單 [{ id, title, composer, draft（還沒審過）, done（彈完過）, song }]，照 order 排
//   loadTempo／saveTempo、loadHint／saveHint  → 記在這台裝置的速度、提示檔（store 是 core 的 prefs；認不得的值當預設、不寫回）
//   createSongPlay(mode, { noteOn, noteOff, onChange, onDone })   → 一首曲子（寫在下面）
import { buildTune, partsOf, toNumber } from './songs.js';
import { createFollow, STUCK_MS } from './follow.js';
import { createPlayer, normalizeTempo, beatMs, DEFAULT_TEMPO } from './player.js';
import { songVisible } from './songdata.js';

export const SONG_TEMPO_KEY = 'babyapp.g34.songTempo';
export const SONG_HINT_KEY = 'babyapp.g34.songHint';
/** 提示檔：'keys'＝亮鍵（預設）、'notes'＝看音符。 */
export const DEFAULT_HINT = 'keys';
export const normalizeHint = v => (v === 'notes' ? 'notes' : DEFAULT_HINT);
export const otherHint = v => (normalizeHint(v) === 'keys' ? 'notes' : 'keys');

export function loadTempo(store) { return normalizeTempo(store.getString(SONG_TEMPO_KEY, String(DEFAULT_TEMPO))); }
export function saveTempo(store, v) { const n = normalizeTempo(v); store.set(SONG_TEMPO_KEY, n); return n; }
export function loadHint(store) { return normalizeHint(store.getString(SONG_HINT_KEY, DEFAULT_HINT)); }
export function saveHint(store, v) { const h = normalizeHint(v); store.set(SONG_HINT_KEY, h); return h; }

export function songList(songs, draft, seen, checked) {
    return songs.filter(s => songVisible(s.id, draft, checked)).sort((a, b) => a.order - b.order).map(s => ({
        id: s.id, title: s.title, composer: s.composer, draft: !songVisible(s.id, false, checked), done: !!seen(s.id), song: s
    }));
}

/** 第一個音從線上面多遠開始滑下來（毫秒；示範的第一個音也等這麼久才響）。 */
export const LEAD_MS = 900;
/** 彈錯之後，該彈的鍵輕輕亮多久。 */
export const FLASH_MS = 600;
/** 比音符早彈對時，畫面追上去的速度是平常的幾倍（不追的話，彈得比較快的人後面的音會越落越遠）。 */
const CATCH_UP = 8;
/** 示範時一個音快結束就先暗掉（拍）：同一個音連兩次才看得出是兩下。 */
const DARK_BEATS = 0.12;

/**
 * mode：follow.js 的 'piano'｜'simple'｜'formal'。o：
 *   noteOn(note)、noteOff(note)   示範的聲音（note 是 buildTune 的音，發聲用 note.sound）；小孩自己彈的聲音不歸這裡管
 *   onChange()                    換段、開始或停止示範、重來
 *   onDone({ id, part, parts, completed })   彈到最後一個音。completed＝整首從頭到尾都是自己彈的
 * 每一幀叫 tick(t)。同一首從頭到尾要用同一個時鐘。
 */
export function createSongPlay(mode, o) {
    const instrument = mode === 'piano' ? 'piano' : 'clarinet';
    let song = null, part = 0, tune = null, follow = null, ats = [], ends = [];
    let listening = false, playFrom = 0;    // playFrom：示範的第一個音什麼時候響（之前是滑下來的那一小段）
    let tempo = DEFAULT_TEMPO, pace = DEFAULT_TEMPO;     // pace：現在滑下來的這個音用的速度（換速度從下一個音生效）
    let beat = 0, last = 0, reached = 0;    // beat：落下區的線現在在第幾拍；reached：剛彈對的那個音在第幾拍
    let flashUntil = 0, resumed = 0;        // resumed：從什麼時候開始輪到小孩（聽示範的時間不算在「卡住」裡）

    const changed = () => { if (o.onChange) o.onChange(); };
    const player = createPlayer({ noteOn: n => o.noteOn(n), noteOff: n => o.noteOff(n), onEnd: () => { listening = false; } });
    const ms = percent => beatMs(tune.bpm, percent);

    /** 等的那個音退回線的上面，重新滑下來。 */
    function drop(t) {
        const i = follow.state.index;
        pace = tempo;
        last = t;
        resumed = t;
        beat = reached = i < ats.length ? ats[i] - LEAD_MS / ms(pace) : toNumber(tune.beats);
    }
    function silence() {
        const was = listening;
        listening = false;
        player.stop();
        return was;
    }
    /** 小孩彈對的那一下。 */
    function advance(r, t) {
        if (!r) return;
        flashUntil = 0;
        pace = tempo;
        reached = ats[r.note.i];
        if (r.type === 'done' && o.onDone) o.onDone({ id: song.id, part, parts: partsOf(song).length, completed: r.completed });
    }

    const api = {
        /** 換一首或換一段（part 0＝整首），從頭等。 */
        load(newSong, newPart, t) {
            silence();
            song = newSong;
            part = newPart || 0;
            tune = buildTune(song, { instrument, part });
            ats = tune.notes.map(n => toNumber(n.at));
            ends = tune.notes.map((n, i) => ats[i] + toNumber(n.beats));
            follow = createFollow(tune, mode, t);
            flashUntil = 0;
            drop(t);
            changed();
        },
        restart(t) { silence(); follow.restart(t); flashUntil = 0; drop(t); changed(); },
        /** 示範，從這一段的開頭播。彈到哪裡不會忘，停了接著彈。 */
        listen(t) {
            silence();
            if (follow.state.done) follow.restart(t);
            listening = true;
            flashUntil = 0;
            playFrom = t + LEAD_MS;
            changed();
        },
        stopListening(t) {
            if (!silence()) return false;
            drop(t);
            changed();
            return true;
        },
        setTempo(percent) { tempo = normalizeTempo(percent); player.setTempo(tempo); return tempo; },

        /** 鋼琴：手指進到一個鍵／離開一個鍵（follow.js 的規則）。示範的時候按下一個鍵＝停下來換你彈，那一下照樣算。 */
        down(midi, how, t) {
            if (how === 'down') api.stopListening(t);
            if (listening) return;
            advance(follow.down(midi, how, t), t);
        },
        up(midi) { follow.up(midi); },
        allUp() { follow.allUp(); },

        tick(t) {
            const dt = Math.max(0, t - last);
            last = t;
            if (listening) {
                if (!player.playing && t >= playFrom) player.play(tune, playFrom, tempo);
                if (player.playing) { player.tick(t); beat = player.beatAt(t); }
                else if (listening) beat = (t - playFrom) / ms(tempo);
                if (!listening) { drop(t); changed(); }         // 自己播完了
                return;
            }
            const i = follow.state.index, step = dt / ms(pace);
            if (beat < reached) beat = Math.min(reached, beat + step * CATCH_UP);
            else if (i < ats.length) beat = Math.min(ats[i], beat + step);
            if (follow.poll(t)) flashUntil = t + FLASH_MS;
        },

        /** 要亮哪個鍵：{ midi, kind }，kind 是 'play'（示範正在響）、'flash'（彈錯之後提醒一下）、'target'（要彈的）；沒有是 null。 */
        lit(t, hint) {
            if (!tune) return null;
            if (listening) {
                const n = player.note;
                return n && beat < ends[n.i] - DARK_BEATS ? { midi: n.midi, kind: 'play' } : null;
            }
            const want = follow.state.target;
            if (!want) return null;
            if (t < flashUntil) return { midi: want.midi, kind: 'flash' };
            return hint === 'keys' || Math.min(follow.stuckFor(t), t - resumed) >= STUCK_MS ? { midi: want.midi, kind: 'target' } : null;
        },
        /** 線上面 span 拍以內的音：[{ i, midi, from, to }]，from、to 是離線幾拍（正在響的 from 是 0）。 */
        falling(span) {
            const out = [];
            for (let i = listening ? 0 : follow.state.index; i < ats.length && ats[i] - beat < span; i++) {
                if (ends[i] - beat > 1e-6) out.push({ i, midi: tune.notes[i].midi, from: Math.max(0, ats[i] - beat), to: Math.min(span, ends[i] - beat) });
            }
            return out;
        },

        get song() { return song; },
        get part() { return part; },
        get parts() { return song ? partsOf(song) : []; },
        get tune() { return tune; },
        get listening() { return listening; },
        get tempo() { return tempo; },
        get beat() { return beat; },
        get index() { return follow ? follow.state.index : 0; },
        get target() { return follow ? follow.state.target : null; },
        get done() { return !!follow && follow.state.done; }
    };
    return api;
}
