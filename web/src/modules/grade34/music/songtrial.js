// 曲子試聽的邏輯（2026-12-31，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 4.3 第 4 步）：給大人聽曲譜對不對。
// 不碰畫面、不碰聲音、不存任何東西；時鐘和發聲由外面給，Node 直接測得到。畫面在 screens/songtrialui.js。
//
//   trialList(songs, draft, checked)   → 看得到的曲子（照 order 排），每首一筆給畫面用的資料
//   clarinetNote(一筆)                 → 選單簧管時給大人看的那一句（聽起來比鋼琴版低幾個半音）；沒有單簧管版是 ''
//   measureStarts(song, part)          → [{ measure, at }]：這一段的每一小節從第幾拍開始（從這一段的開頭算）
//   measureAt(starts, beat)            → 第 beat 拍在第幾小節
//   noteTimes(tune, percent)           → 每個音該在第幾毫秒起（從頭到尾同一個速度）
//   createSongTrial(list, { now, noteOn, noteOff, onChange })  → 同時只播一首的試聽器（寫在下面）
import { parseNotes, buildTune, partsOf, addFrac, toNumber } from './songs.js';
import { createPlayer, normalizeTempo, beatMs } from './player.js';
import { songVisible } from './songdata.js';

/** 試聽一打開的速度：核對曲譜先聽原速（遊戲裡的預設 75 是給小孩跟彈的，在 player.js）。五檔用 player.js 的 TEMPO_STEPS。 */
export const TRIAL_TEMPO = 100;

/** 單簧管版實際響的音比鋼琴版低幾個半音（負的是高）；整首移一樣多，看第一個音就好。 */
function lowerBy(song) { return buildTune(song).notes[0].sound - buildTune(song, { instrument: 'clarinet' }).notes[0].sound; }

/** 每筆 { id, title, composer, unheard（還沒審過＝草稿）, measures（幾小節）, parts, caveat, moved, clarinet, lower, song }。 */
export function trialList(songs, draft, checked) {
    return songs.filter(s => songVisible(s.id, draft, checked)).sort((a, b) => a.order - b.order).map(s => ({
        id: s.id, title: s.title, composer: s.composer, unheard: !songVisible(s.id, false, checked),
        measures: parseNotes(s.notes).measures.length, parts: partsOf(s), caveat: s.caveat || '', moved: s.moved || '',
        clarinet: !!s.clarinet, lower: s.clarinet ? lowerBy(s) : 0, song: s
    }));
}
/** 免得把「移了調」聽成「譜錯了」。 */
export function clarinetNote(item) {
    if (!item.clarinet) return '';
    if (!item.lower) return '單簧管版聽起來跟鋼琴版一樣高';
    return '單簧管版聽起來比鋼琴版' + (item.lower > 0 ? '低 ' : '高 ') + Math.abs(item.lower) + ' 個半音，是移了調，旋律一樣';
}

export function measureStarts(song, part) {
    const all = parseNotes(song.notes).measures, range = part ? partsOf(song)[part - 1] : { from: 1, to: all.length };
    let at = [0, 1];
    return all.filter(m => m.number >= range.from && m.number <= range.to).map(m => {
        const one = { measure: m.number, at: toNumber(at) };
        at = addFrac(at, m.beats);
        return one;
    });
}
/** 剛好踩在小節線上算後面那一小節（player 的拍是毫秒換算回來的，留一點點誤差）。 */
export function measureAt(starts, beat) {
    let found = starts[0].measure;
    for (let i = 1; i < starts.length && starts[i].at <= beat + 1e-6; i++) found = starts[i].measure;
    return found;
}

export function noteTimes(tune, percent) {
    const ms = beatMs(tune.bpm, normalizeTempo(percent));
    return tune.notes.map(n => toNumber(n.at) * ms);
}

/**
 * list：trialList 的結果（至少一首）。o：
 *   now()                        現在的毫秒
 *   noteOn(sound, instrument)    起一個音（sound 是實際要發的音，單簧管低一個全音已經算好）
 *   noteOff(instrument)          收掉。單簧管緊接著下一個音時不叫：直接再 noteOn，讓合成自己斷一下重新起音，不然連著的同一個音會糊成一個
 *   onChange()                   選的曲子、段、速度、樂器、播放／停有變
 * 每一幀叫 tick()；離開、切到背景叫 stop()。
 */
export function createSongTrial(list, o) {
    let item = list[0], part = 0, percent = TRIAL_TEMPO, want = 'piano';
    let used = 'piano';             // 正在響的是哪一種
    let tune = null, starts = null, startedAt = 0, skew = 0, held = false, finished = false, log = [];

    const now = () => o.now() + skew;
    const changed = () => { if (o.onChange) o.onChange(); };
    const player = createPlayer({
        noteOn(note) {
            held = false;
            log.push({ i: note.i, measure: note.measure, sound: note.sound, ms: now() - startedAt });
            o.noteOn(note.sound, used);
        },
        noteOff() { if (used === 'clarinet') held = true; else o.noteOff(used); }
    });
    const release = () => { if (held) { held = false; o.noteOff(used); } };
    const instrument = () => (item.clarinet ? want : 'piano');

    function silence() { player.stop(); release(); }
    function stop() {
        const was = player.playing;
        silence();
        if (was) changed();
        return was;
    }
    function start() {
        silence();
        used = instrument();
        tune = buildTune(item.song, { instrument: used, part });
        starts = measureStarts(item.song, part);
        log = [];
        finished = false;
        startedAt = now();
        player.play(tune, startedAt, percent);
        changed();
    }
    function tick() {
        if (!player.playing) return;
        player.tick(now());
        release();
        if (!player.playing) { finished = true; changed(); }
    }

    return {
        list, stop, tick,
        /** 回到一打開的樣子：停、原速、鋼琴、整首（選到的曲子不動）。每次打開面板都叫，免得以為上次調慢的就是原速。 */
        reset() {
            silence();
            percent = TRIAL_TEMPO;
            want = 'piano';
            part = 0;
            finished = false;
            changed();
        },
        /** 按某一首的播放：播整首；它正在播就停。沒有這一首回 false。 */
        playSong(id) {
            const found = list.filter(x => x.id === id)[0];
            if (!found) return false;
            if (player.playing && found === item) { stop(); return true; }
            item = found;
            part = 0;
            start();
            return true;
        },
        /** 現在這一首只播第 k 段（0＝整首），馬上從那一段的開頭播。 */
        playPart(k) {
            if (k !== 0 && !item.parts[k - 1]) return false;
            part = k;
            start();
            return true;
        },
        /** 五檔之一；播到一半換，從下一個音開始生效。 */
        setTempo(p) {
            percent = normalizeTempo(p);
            player.setTempo(percent);
            changed();
            return percent;
        },
        /** 'piano'／'clarinet'；正在播就從這一段的開頭重播。這一首沒有單簧管版回 false。 */
        setInstrument(kind) {
            if (kind !== 'piano' && !(kind === 'clarinet' && item.clarinet)) return false;
            if (kind === instrument()) return true;
            want = kind;
            if (player.playing) start(); else changed();
            return true;
        },
        /** 檢查用：假裝又過了 ms 毫秒（一幀一幀走，音照樣一個一個起），不用真的等完一首。 */
        advance(ms) {
            for (let left = ms; left > 0 && player.playing; left -= 16) { skew += Math.min(16, left); tick(); }
        },
        get item() { return item; },
        get playing() { return player.playing; },
        get finished() { return finished; },
        get part() { return part; },
        get tempo() { return percent; },
        get instrument() { return instrument(); },
        /** 播到第幾小節（整首的號碼）；沒在播是 0。 */
        get measure() { return player.playing ? measureAt(starts, player.beatAt(now())) : 0; },
        /** 這一次播放已經起了哪些音：[{ i, measure, sound, ms（從按下播放算起） }]。 */
        get log() { return log; },
        get total() { return tune ? tune.notes.length : 0; },
        /** 用現在的速度從頭播的話，每個音該在第幾毫秒起。 */
        get plan() { return tune ? noteTimes(tune, percent) : []; }
    };
}
