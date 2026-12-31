// 營地樂器 S1：試聽頁和觸控探針（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 第 3 節 S1）。
// 只有網址 ?show=soundlab 進得去，營地裡沒有入口。給大人在 iPad 上聽兩種合成的音色、量手指和延遲，把畫面上的數字唸回來。
//   左邊：鋼琴（每個 C 一顆、和弦、琶音）和單簧管（鈕上是譜上的音，聽到的低一個全音）
//   中間：觸控探針——直接聽 DOM 的 pointer 事件（window、capture），整個畫面的手指都算，每根手指畫一個圈
//   右邊：手指的數字、歸零、聲音的資訊
//   右上角「曲子試聽」（2026-12-31，網址有 ?draft 或 ?debug、或有審過的曲子才有）：大人聽曲譜抄得對不對，畫面在 songtrialui.js
// 除錯：__g34.screens.soundlab.game（play、touches、maxTouches、cancels、selfTest()…，寫在最下面）。
import * as ui from '../../../core/ui.js';
import { Graphics, Text, TextStyle } from '../../../../vendor/pixi.min.mjs';
import { T, background, button } from '../theme.js';
import { openBus, createBus, topBar, isMuted, MUTE_NOTE, busCount } from './instrumentui.js';
import { createVoice } from '../music/synth.js';
import { noteName, parseNote, writtenToSounding, midiToFreq } from '../music/notes.js';
import { addSongTrial } from './songtrialui.js';

const PIANO_CS = [36, 48, 60, 72, 84, 96];          // C2～C7
const CHORD = [60, 64, 67];                          // C 大三和弦（C4 E4 G4）
const ARPEGGIO = [48, 52, 55, 60, 64, 67, 72, 76, 79, 84];
// 單簧管：譜上的音（發聲時 −2）
const CLARINET_ROWS = [
    ['低音區', ['E3', 'G3', 'C4']],
    ['喉音', ['G4', 'Bb4']],
    ['中音區', ['B4', 'C5', 'G5']]
];
const LEGATO = ['C4', 'E4', 'G4'];
const NOTE_SECONDS = 1.4;       // 鋼琴的鈕按一下響多久才放開
const CLARINET_SECONDS = 1.0;
const RING = 62;                 // 手指的圈（設計單位，約 0.9 公分）
const RING_COLORS = [0xFFD166, 0x5ED6A8, 0x6FCBFF, 0xFF9EC4, 0xC3A6FF, 0xFFA94D, 0xB8E06A, 0x58D8D0, 0xFF7B6B, 0xFFFFFF];

const label = midi => noteName(midi, 'abc', true);

export function create(parent, nav) {
    const screen = ui.screen('G34Soundlab', parent);
    background(screen);
    const bar = topBar(screen, () => nav.show('camp'), '樂器試聽與觸控測試（大人用）');

    const buttons = { Back: bar.back };      // 名字 → 按鈕（layout 檢查、測試找位置用）
    const timers = [], breathTimers = [];      // 鋼琴的放開、單簧管的換音／放開分兩串（單簧管換一個示範只清自己的）
    let bus = null, piano = null, clarinet = null, lastVoices = null, tagNo = 0;

    const later = (seconds, fn, list) => { (list || timers).push(setTimeout(fn, seconds * 1000)); };
    const clearBreath = () => { while (breathTimers.length) clearTimeout(breathTimers.pop()); };
    const clearTimers = () => { clearBreath(); while (timers.length) clearTimeout(timers.pop()); };

    // ----- 左邊：兩種樂器的鈕 -----
    const left = ui.child('Left', screen);
    ui.anchor(left, [0.01, 0.02], [0.34, 0.91]);
    const heading = (name, text, min, max) => {
        const t = ui.text(name, left, text, 34, T.yellow, { bestFit: [16, 34], align: 'left' });
        ui.anchor(t, min, max);
        return t;
    };
    /** 按下去那一刻就出聲（不等放開）；回按鈕。 */
    const padButton = (name, parentNode, caption, color, min, max, fn, fontSize) => {
        const b = button(name, parentNode, caption, color, { quiet: true, fontSize: fontSize || 34, radius: 18, textColor: color === T.panelLight ? T.ink : T.dark });
        ui.anchor(b, min, max);
        b.onDown(() => { b.pulse.play(); fn(); });
        buttons[name] = b;
        return b;
    };
    const lastLine = ui.text('Last', left, '點一顆鈕試聽', 30, T.ink, { bestFit: [18, 30], align: 'left', wrap: true });

    heading('PianoHead', '鋼琴', [0, 0.935], [1, 1]);
    PIANO_CS.forEach((midi, i) => {
        const col = i % 3, row = Math.floor(i / 3);
        padButton('Piano_' + label(midi), left, label(midi), T.cream,
            [col * 0.34, 0.835 - row * 0.1], [col * 0.34 + 0.32, 0.925 - row * 0.1], () => playPiano([midi]));
    });
    padButton('Chord', left, 'C 大三和弦', T.yellow, [0, 0.635], [0.49, 0.725], () => playPiano(CHORD, 2.0));
    padButton('Arpeggio', left, '琶音', T.yellow, [0.51, 0.635], [1, 0.725], () => playArpeggio());

    heading('ClarinetHead', '單簧管（鈕上是譜上的音）', [0, 0.555], [1, 0.62]);
    CLARINET_ROWS.forEach(([title, notes], r) => {
        const y0 = 0.455 - r * 0.1;
        const t = ui.text('Row_' + r, left, title, 26, T.dim, { bestFit: [12, 26], align: 'left' });
        ui.anchor(t, [0, y0], [0.2, y0 + 0.09]);
        notes.forEach((n, i) => {
            const written = parseNote(n);
            padButton('Clarinet_' + n, left, label(written), T.mint, [0.21 + i * 0.27, y0], [0.46 + i * 0.27, y0 + 0.09], () => playClarinet(written));
        });
    });
    padButton('Legato', left, '連奏 C4→E4→G4', T.lilac, [0, 0.135], [0.6, 0.225], () => playLegato(), 30);
    padButton('Staccato', left, '斷奏', T.lilac, [0.62, 0.135], [1, 0.225], () => playStaccato(), 30);
    ui.anchor(lastLine, [0, 0.005], [1, 0.125]);

    // ----- 中間：觸控探針 -----
    const pad = ui.rounded('ProbePad', screen, T.panel, 1, 36);
    ui.anchor(pad, [0.355, 0.05], [0.715, 0.91]);
    const padHint = ui.text('Hint', pad, '手指放在這裡\n（整個畫面的手指都算）', 34, T.dim, { bestFit: [14, 34] });
    ui.anchor(padHint, [0.06, 0.4], [0.94, 0.6]);

    // ----- 右邊：數字 -----
    const right = ui.child('Right', screen);
    ui.anchor(right, [0.73, 0.02], [0.99, 0.91]);
    const line = (name, size, color, min, max, wrap) => {
        const t = ui.text(name, right, '', size, color, { bestFit: [12, size], align: 'left', wrap: !!wrap });
        ui.anchor(t, min, max);
        return t;
    };
    const nowText = line('Now', 60, T.ink, [0, 0.89], [1, 1]);
    const maxText = line('Max', 60, T.yellow, [0, 0.78], [1, 0.89]);
    const cancelText = line('Cancels', 52, T.ink, [0, 0.68], [1, 0.78]);
    const pointsText = line('MaxPoints', 40, T.dim, [0, 0.6], [1, 0.68]);
    const reset = button('Reset', right, '歸零', T.panelLight, { fontSize: 36, radius: 18, textColor: T.ink });
    ui.anchor(reset, [0, 0.5], [0.6, 0.58]);
    reset.onPress(() => resetProbe());
    buttons.Reset = reset;
    const soundHead = line('SoundHead', 32, T.yellow, [0, 0.42], [1, 0.48]);
    soundHead.setText('聲音');
    const stateText = line('State', 32, T.ink, [0, 0.36], [1, 0.42]);
    const rateText = line('Rate', 32, T.ink, [0, 0.3], [1, 0.36]);
    const baseText = line('Base', 32, T.ink, [0, 0.24], [1, 0.3]);
    const outText = line('Output', 32, T.ink, [0, 0.18], [1, 0.24]);
    const muteText = line('Mute', 24, T.dim, [0, 0], [1, 0.17], true);

    // ----- 手指的圈：蓋在最上面，不接點擊 -----
    const overlay = ui.stretch(ui.child('Fingers', screen));
    const rings = new Graphics();
    overlay.addChild(rings);
    const ringLabels = [];

    const probe = { touches: new Map(), max: 0, cancels: 0, stale: 0, events: 0 };

    function draw() {
        rings.clear();
        let i = 0;
        probe.touches.forEach(p => {
            const local = overlay.toLocal({ x: p.x, y: p.y });
            const color = RING_COLORS[(p.n - 1) % RING_COLORS.length];
            rings.circle(local.x, local.y, RING).fill({ color, alpha: 0.35 }).stroke({ color, width: 8 });
            let t = ringLabels[i];
            if (!t) { t = new Text({ text: '', style: new TextStyle({ fontFamily: ui.FONT, fontWeight: '700', fontSize: 44, fill: color }) }); t.anchor.set(0.5); overlay.addChild(t); ringLabels.push(t); }
            t.text = String(p.n);
            t.style.fill = color;
            t.position.set(local.x, local.y - RING - 30);
            t.visible = true;
            i++;
        });
        for (; i < ringLabels.length; i++) ringLabels[i].visible = false;
        nowText.setText('現在 ' + probe.touches.size + ' 根手指');
        maxText.setText('最多同時 ' + probe.max + ' 根');
        cancelText.setText('被取消 ' + probe.cancels + ' 次');
        const mtp = typeof navigator !== 'undefined' && navigator.maxTouchPoints !== undefined ? navigator.maxTouchPoints : '沒有';
        pointsText.setText('maxTouchPoints：' + mtp);
    }

    function freeNumber() {
        const used = {};
        probe.touches.forEach(p => { used[p.n] = true; });
        let n = 1;
        while (used[n]) n++;
        return n;
    }
    const where = e => ui.clientToGlobal(e);
    function onDown(e) {
        probe.events++;
        // 防卡住：觸控的 isPrimary＝那時候螢幕上沒有別的手指，之前沒放開的觸控都是漏掉的
        if (e.pointerType === 'touch' && e.isPrimary) {
            probe.touches.forEach((p, id) => { if (p.type === 'touch') { probe.touches.delete(id); probe.stale++; } });
        }
        const g = where(e);
        probe.touches.set(e.pointerId, { x: g.x, y: g.y, type: e.pointerType || '', n: freeNumber() });
        if (probe.touches.size > probe.max) probe.max = probe.touches.size;
        draw();
    }
    function onMove(e) {
        const p = probe.touches.get(e.pointerId);
        if (!p) return;
        const g = where(e);
        p.x = g.x; p.y = g.y;
        draw();
    }
    function onUp(e) {
        probe.events++;
        if (probe.touches.delete(e.pointerId)) draw();
    }
    function onCancel(e) {
        probe.events++;
        probe.cancels++;
        probe.touches.delete(e.pointerId);
        draw();
    }
    const LISTEN = [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onCancel]];
    let listening = false;
    function listen(on) {
        if (on === listening) return;
        listening = on;
        for (const [type, fn] of LISTEN) {
            if (on) window.addEventListener(type, fn, { capture: true, passive: true });
            else window.removeEventListener(type, fn, { capture: true, passive: true });
        }
    }
    function resetProbe() {
        probe.touches.clear();
        probe.max = 0; probe.cancels = 0; probe.stale = 0; probe.events = 0;
        draw();
    }

    // ----- 聲音 -----
    function sounding(text) { lastLine.setText(text); }
    function playPiano(midis, seconds) {
        if (!piano) { sounding('這台沒有 Web Audio，出不了聲'); return; }
        const tags = midis.map(m => { const tag = 'b' + (++tagNo); piano.noteOn(tag, m, 1); return tag; });
        later(seconds || NOTE_SECONDS, () => { if (piano) for (const tag of tags) piano.noteOff(tag); });
        sounding('剛剛：鋼琴 ' + midis.map(label).join(' ') + (midis.length === 1 ? '（' + midiToFreq(midis[0]).toFixed(1) + ' Hz）' : ''));
    }
    function playArpeggio() {
        ARPEGGIO.forEach((m, i) => later(i * 0.14, () => {
            if (!piano) return;
            const tag = 'a' + (++tagNo);
            piano.noteOn(tag, m, 0.9);
            later(1.0, () => { if (piano) piano.noteOff(tag); });
        }));
        sounding('剛剛：鋼琴琶音 ' + label(ARPEGGIO[0]) + '→' + label(ARPEGGIO[ARPEGGIO.length - 1]));
    }
    function clarinetText(written) {
        const s = writtenToSounding(written);
        return '譜上 ' + label(written) + ' → 聽到 ' + label(s) + '（' + midiToFreq(s).toFixed(1) + ' Hz）';
    }
    function playClarinet(written, seconds) {
        if (!clarinet) { sounding('這台沒有 Web Audio，出不了聲'); return; }
        clearBreath();
        clarinet.noteOn('breath', writtenToSounding(written), 1);
        later(seconds || CLARINET_SECONDS, () => { if (clarinet) clarinet.noteOff('breath'); }, breathTimers);
        sounding('剛剛：單簧管 ' + clarinetText(written));
    }
    function playLegato() {
        if (!clarinet) { sounding('這台沒有 Web Audio，出不了聲'); return; }
        clearBreath();
        const notes = LEGATO.map(parseNote);
        clarinet.noteOn('breath', writtenToSounding(notes[0]), 1);
        notes.slice(1).forEach((m, i) => later((i + 1) * 0.5, () => { if (clarinet) clarinet.glide('breath', writtenToSounding(m)); }, breathTimers));
        later(notes.length * 0.5 + 0.2, () => { if (clarinet) clarinet.noteOff('breath'); }, breathTimers);
        sounding('剛剛：單簧管連奏（只起音一次）譜上 ' + LEGATO.map(n => label(parseNote(n))).join('→'));
    }
    function playStaccato() {
        if (!clarinet) { sounding('這台沒有 Web Audio，出不了聲'); return; }
        clearBreath();
        const notes = LEGATO.map(parseNote).concat([parseNote('C5')]);
        notes.forEach((m, i) => {
            later(i * 0.3, () => { if (clarinet) clarinet.noteOn('breath', writtenToSounding(m), 1); }, breathTimers);
            later(i * 0.3 + 0.16, () => { if (clarinet) clarinet.noteOff('breath'); }, breathTimers);
        });
        sounding('剛剛：單簧管斷奏（每個音都重新起音）');
    }

    function soundInfo() {
        const ctx = bus && bus.ctx;
        const ms = v => (typeof v === 'number' && isFinite(v)) ? (v * 1000).toFixed(1) + ' 毫秒' : '沒有';
        return {
            state: ctx ? ctx.state : '沒有 Web Audio',
            sampleRate: ctx ? ctx.sampleRate : 0,
            baseLatency: ctx && typeof ctx.baseLatency === 'number' ? ctx.baseLatency : null,
            outputLatency: ctx && typeof ctx.outputLatency === 'number' ? ctx.outputLatency : null,
            text: { base: ms(ctx && ctx.baseLatency), output: ms(ctx && ctx.outputLatency) }
        };
    }
    function showSound() {
        const s = soundInfo();
        stateText.setText('狀態：' + s.state);
        rateText.setText('取樣率：' + (s.sampleRate || '—') + ' Hz');
        baseText.setText('baseLatency：' + s.text.base);
        outText.setText('outputLatency：' + s.text.output);
        const off = isMuted();
        muteText.setText(off ? MUTE_NOTE : '語音和音效兩個都關才會沒聲音。平板的靜音開關、控制中心的靜音也會讓這裡沒聲音。');
        muteText.setColor(off ? T.yellow : T.dim);
    }
    let since = 0;
    screen.onUpdate(dt => { since += dt; if (since >= 0.5) { since = 0; showSound(); } });

    screen.onEnable(() => {
        bus = openBus();
        if (bus.ctx) {
            piano = createVoice('piano', bus.ctx, bus.input);
            clarinet = createVoice('clarinet', bus.ctx, bus.input);
            lastVoices = [piano, clarinet];
        }
        listen(true);
        resetProbe();
        showSound();
    });
    screen.onDisable(() => {
        if (songs) songs.close();       // 不關的話下次進來面板還開著
        listen(false);
        clearTimers();
        if (piano) { piano.allOff(true); piano.dispose(); }
        if (clarinet) { clarinet.allOff(true); clarinet.dispose(); }
        piano = clarinet = null;
        if (bus) bus.close();
        bus = null;
    });
    screen.open = () => { sounding('點一顆鈕試聽'); };

    // ----- 曲子試聽：一首都看不到時是 null，這一頁跟以前一模一樣 -----
    const songs = addSongTrial(screen, {
        voices: () => (piano ? { piano, clarinet } : null),
        onOpen: () => { clearTimers(); if (piano) piano.allOff(true); if (clarinet) clarinet.allOff(true); }      // 還在響的示範先收掉
    });
    if (songs) buttons.SongTrial = songs.button;

    // ----- 版面檢查：鈕都在畫面裡、彼此不疊 -----
    function worldBox(node) {
        const r = node.rect, a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    }
    function layout() {
        const problems = [], boxes = {};
        const s = worldBox(screen);
        for (const name of Object.keys(buttons)) {
            const b = worldBox(buttons[name]);
            boxes[name] = b;
            if (b.x0 < s.x0 - 1 || b.y0 < s.y0 - 1 || b.x1 > s.x1 + 1 || b.y1 > s.y1 + 1) problems.push(name + ' 超出畫面');
            if (b.x1 - b.x0 < 20 || b.y1 - b.y0 < 20) problems.push(name + ' 太小');
        }
        const names = Object.keys(boxes);
        for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
            const a = boxes[names[i]], b = boxes[names[j]];
            if (a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1) problems.push(names[i] + ' 和 ' + names[j] + ' 疊在一起');
        }
        const p = worldBox(pad);
        for (const name of names) {
            const b = boxes[name];
            if (b.x0 < p.x1 - 1 && p.x0 < b.x1 - 1 && b.y0 < p.y1 - 1 && p.y0 < b.y1 - 1) problems.push(name + ' 壓到探針那一塊');
        }
        return { problems, boxes, pad: p };
    }

    // ----- 除錯介面 -----
    screen.game = {
        /** 出一個音：鋼琴給實際音高；單簧管給「譜上的音」（跟鈕一樣，發聲時 −2）。回 { kind, midi, sounding, freq } */
        play(kind, midi) {
            if (kind === 'piano') { playPiano([midi]); return { kind, midi, sounding: midi, freq: midiToFreq(midi) }; }
            if (kind === 'clarinet') { playClarinet(midi); const s = writtenToSounding(midi); return { kind, midi, sounding: s, freq: midiToFreq(s) }; }
            return null;
        },
        get touches() { return probe.touches.size; },
        get maxTouches() { return probe.max; },
        get cancels() { return probe.cancels; },
        get stale() { return probe.stale; },
        get events() { return probe.events; },
        get listening() { return listening; },
        resetProbe,
        /** 現在（或最後一次開著時）兩個聲音還在響的聲部數加起來；關掉畫面之後該是 0 */
        get voices() { return lastVoices ? lastVoices[0].info.voices + lastVoices[1].info.voices : 0; },
        get voiceInfo() { return lastVoices ? { piano: lastVoices[0].info, clarinet: lastVoices[1].info } : null; },
        get buses() { return busCount(); },
        get sound() { return soundInfo(); },
        get muted() { return isMuted(); },
        /** 曲子試聽（songtrialui.js 的 debug）；一首都看不到時是 null */
        songs: songs ? songs.debug : null,
        center(name) { const b = buttons[name]; return b ? b.toWorld(0, 0) : null; },
        padCenter() { return pad.toWorld(0, 0); },
        layout,
        selfTest
    };
    return screen;
}

// ---------- 自我測試：用 OfflineAudioContext 算，不出聲、headless 跑得動 ----------

const SR = 44100;

/** 算一段聲音：script(ctx, bus) 回 [{ at: 秒, fn }]，at 0 的馬上做，其他的在那個時間點暫停 context 做完再繼續。 */
function render(seconds, script) {
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Off) return Promise.reject(new Error('沒有 OfflineAudioContext'));
    const ctx = new Off(1, Math.ceil(seconds * SR), SR);
    const bus = createBus(ctx);
    const steps = script(ctx, bus) || [];
    const quantum = t => Math.round(t * SR / 128) * 128 / SR;
    for (const s of steps) {
        if (!(s.at > 0)) { s.fn(); continue; }
        if (!ctx.suspend) return Promise.reject(new Error('OfflineAudioContext 不能暫停（這個瀏覽器測不了收尾）'));
        ctx.suspend(quantum(s.at)).then(() => { s.fn(); ctx.resume(); });
    }
    const done = ctx.startRendering();
    if (done && done.then) return done.then(buffer => buffer.getChannelData(0));
    return new Promise(resolve => { ctx.oncomplete = e => resolve(e.renderedBuffer.getChannelData(0)); });
}

function peakOf(data, from, to) {
    let m = 0;
    const a = Math.max(0, Math.floor(from * SR)), b = Math.min(data.length, Math.floor(to * SR));
    for (let i = a; i < b; i++) { const v = Math.abs(data[i]); if (v > m) m = v; }
    return m;
}
const dB = v => v > 0 ? 20 * Math.log(v) / Math.LN10 : -200;      // 完全沒聲音記成 −200（JSON 送得出去）

/** 基頻（YIN 的累積平均差分＋拋物線內插）：從 from 秒起取 2048 點。 */
function pitchOf(data, from, fmin = 50, fmax = 2000) {
    const W = 2048, start = Math.floor(from * SR);
    const maxTau = Math.floor(SR / fmin), minTau = Math.max(2, Math.floor(SR / fmax));
    if (start + W + maxTau > data.length) return 0;
    const d = new Float64Array(maxTau + 1);
    for (let tau = 1; tau <= maxTau; tau++) {
        let s = 0;
        for (let j = 0; j < W; j++) { const x = data[start + j] - data[start + j + tau]; s += x * x; }
        d[tau] = s;
    }
    const c = new Float64Array(maxTau + 1);
    let run = 0;
    c[0] = 1;
    for (let tau = 1; tau <= maxTau; tau++) { run += d[tau]; c[tau] = run > 0 ? d[tau] * tau / run : 1; }
    let tau = -1;
    for (let t = minTau; t < maxTau; t++) {
        if (c[t] < 0.15) { while (t + 1 < maxTau && c[t + 1] < c[t]) t++; tau = t; break; }
    }
    if (tau < 0) {      // 沒有夠深的谷：用最深的那個
        let best = minTau;
        for (let t = minTau; t < maxTau; t++) if (c[t] < c[best]) best = t;
        tau = best;
    }
    const a = c[tau - 1], b = c[tau], e = c[tau + 1], den = a - 2 * b + e;
    const shift = den !== 0 ? 0.5 * (a - e) / den : 0;
    return SR / (tau + shift);
}

/**
 * 規格第 4 節 S1 的幾條（camp-check 的 music 段也是叫這個）：
 * 鋼琴 A4 基頻 440 ±1%；單簧管譜上 A4 → 392、譜上 B4 → 440（±1%）；鋼琴十個音一起按總線峰值 < 1；
 * 鋼琴放開後 1.5 秒內 < −60 dB；單簧管 allOff 後 0.2 秒內 < −60 dB。回 { ok, problems, …數字 }。
 */
async function selfTest() {
    const out = { sampleRate: SR, problems: [] };
    const near = (got, want) => Math.abs(got - want) / want <= 0.01;
    const voiceOn = (kind, notes, vel) => (ctx, bus) => {
        const v = createVoice(kind, ctx, bus.input);
        notes.forEach((m, i) => v.noteOn(kind === 'clarinet' ? 'breath' : 't' + i, m, vel === undefined ? 1 : vel));
        return [];
    };
    const pianoA4 = await render(0.8, voiceOn('piano', [69]));
    out.pianoA4 = pitchOf(pianoA4, 0.15);
    if (!near(out.pianoA4, 440)) out.problems.push('鋼琴 A4 的基頻 ' + out.pianoA4.toFixed(2) + ' Hz（要 440 ±1%）');

    const clA4 = await render(0.8, voiceOn('clarinet', [writtenToSounding(69)]));
    out.clarinetWrittenA4 = pitchOf(clA4, 0.2);
    if (!near(out.clarinetWrittenA4, 392)) out.problems.push('單簧管譜上 A4 的基頻 ' + out.clarinetWrittenA4.toFixed(2) + ' Hz（要 392 ±1%）');
    const clB4 = await render(0.8, voiceOn('clarinet', [writtenToSounding(71)]));
    out.clarinetWrittenB4 = pitchOf(clB4, 0.2);
    if (!near(out.clarinetWrittenB4, 440)) out.problems.push('單簧管譜上 B4 的基頻 ' + out.clarinetWrittenB4.toFixed(2) + ' Hz（要 440 ±1%）');

    const chord = await render(1.5, voiceOn('piano', [48, 52, 55, 60, 64, 67, 72, 76, 79, 84]));
    out.tenNotePeak = peakOf(chord, 0, 1.5);
    if (!(out.tenNotePeak < 1)) out.problems.push('鋼琴十個音一起按，總線峰值 ' + out.tenNotePeak.toFixed(3) + '（要 < 1.0）');

    let pv = null;
    const tail = await render(2.6, (ctx, bus) => {
        pv = createVoice('piano', ctx, bus.input);
        pv.noteOn('t', 60, 1);
        return [{ at: 0.5, fn: () => pv.noteOff('t') }];
    });
    out.pianoHeldPeakDb = dB(peakOf(tail, 0, 0.5));
    out.pianoTailDb = dB(peakOf(tail, 2.0, 2.6));
    if (!(out.pianoTailDb < -60)) out.problems.push('鋼琴放開 1.5 秒後還有 ' + out.pianoTailDb.toFixed(1) + ' dB（要 < −60）');

    let cv = null;
    const cTail = await render(1.2, (ctx, bus) => {
        cv = createVoice('clarinet', ctx, bus.input);
        cv.noteOn('breath', 60, 1);
        return [{ at: 0.5, fn: () => cv.allOff(true) }];
    });
    out.clarinetHeldPeakDb = dB(peakOf(cTail, 0.1, 0.5));
    out.clarinetTailDb = dB(peakOf(cTail, 0.7, 1.2));
    out.clarinetVoicesAfter = cv.info.voices;
    if (!(out.clarinetTailDb < -60)) out.problems.push('單簧管 allOff 0.2 秒後還有 ' + out.clarinetTailDb.toFixed(1) + ' dB（要 < −60）');
    if (cv.info.voices !== 0) out.problems.push('單簧管 allOff 之後 voices 是 ' + cv.info.voices);
    pv.dispose(); cv.dispose();
    out.ok = out.problems.length === 0;
    return out;
}
