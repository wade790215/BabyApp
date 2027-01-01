// 營地樂器的合成聲音（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.5）：鋼琴和單簧管各一個，介面一樣，之後換成取樣只要寫一個一樣介面的東西。
// 不 import 任何東西；AudioContext 和要接到哪裡（out）由外面給（畫面用 VoiceService.context 和 instrumentui 的總線，試聽頁的自我測試用 OfflineAudioContext）。
//
//   const v = createVoice('piano' | 'clarinet', ctx, out)
//   v.noteOn(tag, midi, vel = 1)   tag：哪根手指（鋼琴）或 'breath'（單簧管）；同一個 tag 還在響就先快速收掉再起
//   v.noteOff(tag)
//   v.glide(tag, midi)             單簧管連奏：不重新起音（鋼琴沒有滑音，等於重新按）
//   v.air(tag, level)              只有氣聲（認不得的指法），level 0～1；鋼琴沒有，不做事
//   v.allOff(fast = true)
//   v.info                         { voices, peak, stolen, attacks, lastFreq, tone, air }：除錯、測試用（voices 是現在還算在響的聲部數）
//   v.ready                        Promise：合成的一開始就好了；取樣版要先載檔
//   v.dispose()
//
// midi 是「實際聽到的音」：單簧管畫面要先用 notes.js 的 writtenToSounding 換過再給。
// 舊 Safari 能跑的寫法：只用工廠方法（createOscillator、createGain、createBiquadFilter、createBufferSource、createPeriodicWave），
// 不用 cancelAndHoldAtTime（Safari 沒有）——要接著當下的值往別的地方走，一律 cancelScheduledValues(now) 再 setTargetAtTime。
// 數字全部是起始值（規格寫的），沒有出處，要等人聽過再調。

const A4 = 440;
const freqOf = midi => A4 * Math.pow(2, (midi - 69) / 12);

// ---------- 共用的波形和噪音（每個 context 建一次） ----------

const shared = typeof WeakMap === 'function' ? new WeakMap() : null;

function wave(ctx, amps) {
    const real = new Float32Array(amps.length + 1);
    const imag = new Float32Array(amps.length + 1);
    for (let i = 0; i < amps.length; i++) imag[i + 1] = amps[i];
    return ctx.createPeriodicWave(real, imag);
}

function kit(ctx) {
    let k = shared ? shared.get(ctx) : ctx.__musicKit;
    if (k) return k;
    const pianoAmps = [];
    for (let n = 1; n <= 16; n++) pianoAmps.push(1 / Math.pow(n, 1.3));
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate), ctx.sampleRate);
    const data = noise.getChannelData(0);
    let seed = 12345;       // 固定種子：每次一樣，自我測試才比得出來
    for (let i = 0; i < data.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; data[i] = seed / 0x3fffffff - 1; }
    k = {
        piano: wave(ctx, pianoAmps),
        low: wave(ctx, [1, 0.05, 0.55, 0.04, 0.35, 0.05, 0.22, 0.04, 0.14, 0.03, 0.09, 0.02]),       // 低音區：奇次泛音為主
        high: wave(ctx, [1, 0.35, 0.45, 0.25, 0.25, 0.15, 0.12, 0.08, 0.06, 0.04]),                // 中音區、喉音區
        noise
    };
    if (shared) shared.set(ctx, k); else ctx.__musicKit = k;
    return k;
}

const nyquist = (ctx, f) => Math.min(f, ctx.sampleRate * 0.45);

/** 從當下的值接著往 target 走（Safari 沒有 cancelAndHoldAtTime 的替代寫法）。 */
function glideTo(param, target, now, tau) {
    param.cancelScheduledValues(now);
    param.setTargetAtTime(target, now, tau);
}

function stopLater(node, at) {
    try { node.stop(at); } catch (e) { /* 已經停過 */ }
}

// ---------- 鋼琴 ----------

export const PIANO = {
    maxVoices: 16,          // 十根手指加正在收尾的
    peak: 0.18,             // 每個音的峰值（乘力道）
    attack: 0.003,          // 線性起音（秒）
    decay1: 0.12, level1: 0.4,      // 第一段衰減：時間常數、降到峰值的幾成
    release: 0.08,          // 放開（制音）的時間常數
    fastRelease: 0.006,     // 同一根手指重按、被搶走、allOff 的快速收尾
    detune2: 3,             // 第二個振盪器（cents）
    third: 0.15, detune3: 6,        // 第三個：正弦、2 倍頻
    hammer: 0.05, hammerHz: 2500, hammerLen: 0.015
};
/** 第二段衰減的時間常數：低音久、高音短。 */
export function pianoDecay2(midi) {
    return Math.min(4, Math.max(0.4, 3.0 * Math.pow(2, -(midi - 48) / 24)));
}

function pianoSynth(ctx, out) {
    const k = kit(ctx);
    const live = [];        // 還在響（按著、或正在收尾）的聲部；endAt 之後就不算
    const info = { peak: PIANO.peak, stolen: 0, attacks: 0, lastFreq: 0, tone: false, air: 0 };
    Object.defineProperty(info, 'voices', { enumerable: true, get() { prune(); return live.length; } });
    let disposed = false;

    function prune() {
        const now = ctx.currentTime;
        for (let i = live.length - 1; i >= 0; i--) if (live[i].endAt <= now) live.splice(i, 1);
    }

    function release(v, tau) {
        const now = ctx.currentTime;
        if (v.released && v.endAt <= now + tau * 9) return;
        v.released = true;
        glideTo(v.env.gain, 0, now, tau);
        v.endAt = now + tau * 9;        // e^-9 ≈ −78 dB
        for (const o of v.oscs) stopLater(o, v.endAt);
    }

    function steal() {
        prune();
        if (live.length < PIANO.maxVoices) return;
        let pick = -1;
        for (let i = 0; i < live.length; i++) if (live[i].released) { pick = i; break; }      // 最舊的已放開的
        if (pick < 0) pick = 0;                                                                 // 沒有就最舊的按著的
        const v = live[pick];
        release(v, PIANO.fastRelease);
        live.splice(pick, 1);
        info.stolen++;
    }

    function noteOn(tag, midi, vel) {
        if (disposed) return;
        vel = vel === undefined ? 1 : Math.max(0, Math.min(1, vel));
        for (const v of live) if (v.tag === tag && !v.released) release(v, PIANO.fastRelease);
        steal();
        const now = ctx.currentTime, f = freqOf(midi), d2 = pianoDecay2(midi);
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
        o1.setPeriodicWave(k.piano); o2.setPeriodicWave(k.piano);
        o3.type = 'sine';
        o1.frequency.value = f; o2.frequency.value = f; o3.frequency.value = f * 2;
        o2.detune.value = PIANO.detune2; o3.detune.value = PIANO.detune3;
        // 兩個主振盪器各半，加上一點 2 倍頻：一個音最大約 1.15 倍的波形，再乘包絡
        const g1 = ctx.createGain(), g3 = ctx.createGain();
        g1.gain.value = 0.5; g3.gain.value = PIANO.third;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 0.7;
        filter.frequency.setValueAtTime(nyquist(ctx, Math.min(12000, f * 12)), now);
        filter.frequency.setTargetAtTime(nyquist(ctx, f * 3), now + PIANO.attack, d2 * 0.6);     // 越來越暗
        const env = ctx.createGain();
        const peak = PIANO.peak * vel;
        env.gain.setValueAtTime(0, now);
        env.gain.linearRampToValueAtTime(peak, now + PIANO.attack);
        env.gain.setTargetAtTime(peak * PIANO.level1, now + PIANO.attack, PIANO.decay1);
        const stage2 = now + PIANO.attack + PIANO.decay1 * 3;
        env.gain.setTargetAtTime(0, stage2, d2);
        o1.connect(g1); o2.connect(g1); o3.connect(g3);
        g1.connect(filter); g3.connect(filter);
        filter.connect(env);
        env.connect(out);
        // 琴槌聲：一小段帶通的噪音
        const hammer = ctx.createBufferSource();
        hammer.buffer = k.noise;
        const hb = ctx.createBiquadFilter();
        hb.type = 'bandpass'; hb.frequency.value = nyquist(ctx, PIANO.hammerHz); hb.Q.value = 1;
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(PIANO.hammer * vel, now);
        hg.gain.setTargetAtTime(0, now + PIANO.hammerLen * 0.4, PIANO.hammerLen * 0.25);
        hammer.connect(hb); hb.connect(hg); hg.connect(out);
        hammer.start(now, Math.random() * 0.5);
        stopLater(hammer, now + PIANO.hammerLen * 3);
        const v = { tag, midi, env, oscs: [o1, o2, o3], released: false, endAt: stage2 + d2 * 7, startedAt: now };
        for (const o of v.oscs) { o.start(now); stopLater(o, v.endAt); }
        o1.onended = () => { for (const n of [o1, o2, o3, g1, g3, filter, env, hammer, hb, hg]) { try { n.disconnect(); } catch (e) { /* 已經斷了 */ } } };
        live.push(v);
        info.attacks++;
        info.lastFreq = f;
        info.peak = peak;
    }

    function noteOff(tag) {
        for (const v of live) if (v.tag === tag && !v.released) release(v, PIANO.release);
    }

    function allOff(fast) {
        const tau = fast === false ? PIANO.release : PIANO.fastRelease;
        for (const v of live) release(v, tau);
        live.length = 0;        // 收尾交給排好的 stop；從這一刻起不算在響
    }

    return {
        kind: 'piano',
        ready: Promise.resolve(),
        noteOn,
        noteOff,
        glide(tag, midi) { noteOn(tag, midi, 0.8); },
        air() { /* 鋼琴沒有氣聲 */ },
        allOff,
        info,
        dispose() { allOff(true); disposed = true; }
    };
}

// ---------- 單簧管（同時只有一個聲部） ----------

export const CLARINET = {
    peak: 0.35, sustain: 0.9,
    attackTau: 0.018,       // 約 50 毫秒到 95%
    releaseTau: 0.03,       // 約 90 毫秒
    fastTau: 0.008,         // allOff、認不得的指法淡掉
    staccatoGap: 0.008,     // 斷奏：先淡掉 8 毫秒再起
    glideTau: 0.008,        // 連奏滑音：約 25 毫秒
    crossTau: 0.005,        // 換音區的交叉淡入淡出：約 15 毫秒
    filterMax: 5500, filterMul: 6, throatMul: 4.5, filterOpen: 0.02,
    breathStart: 0.12, breathHold: 0.03, breathOnly: 0.06, breathMul: 3,
    lowTop: 64, throatTop: 68       // 實際音高：≤64（譜上 ≤F♯4）低音區、65～68（譜上 G4～B♭4）喉音、≥69（譜上 B4 起）中音區
};
/** 這個實際音高在哪一區：'low'、'throat'、'clarion'。 */
export function clarinetRegion(midi) {
    return midi <= CLARINET.lowTop ? 'low' : midi <= CLARINET.throatTop ? 'throat' : 'clarion';
}

function clarinetSynth(ctx, out) {
    const k = kit(ctx);
    const info = { voices: 0, peak: CLARINET.peak, stolen: 0, attacks: 0, lastFreq: 0, tone: false, air: 0 };
    let g = null;           // 第一次出聲才建：兩個一直在跑的振盪器、濾波、包絡、氣聲
    let blowing = false, region = 'low', freq = 0, vel = 1, disposed = false;

    function build() {
        if (g) return g;
        const now = ctx.currentTime;
        const low = ctx.createOscillator(), high = ctx.createOscillator();
        low.setPeriodicWave(k.low); high.setPeriodicWave(k.high);
        low.frequency.value = 220; high.frequency.value = 220;
        const gLow = ctx.createGain(), gHigh = ctx.createGain();
        gLow.gain.value = 1; gHigh.gain.value = 0;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.Q.value = 0.7; filter.frequency.value = 1000;
        const env = ctx.createGain();
        env.gain.value = 0;
        low.connect(gLow); high.connect(gHigh);
        gLow.connect(filter); gHigh.connect(filter);
        filter.connect(env); env.connect(out);
        const noise = ctx.createBufferSource();
        noise.buffer = k.noise; noise.loop = true;
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass'; band.Q.value = 1; band.frequency.value = 1000;
        const breath = ctx.createGain();
        breath.gain.value = 0;
        noise.connect(band); band.connect(breath); breath.connect(out);
        low.start(now); high.start(now); noise.start(now);
        g = { low, high, gLow, gHigh, filter, env, noise, band, breath };
        return g;
    }

    function cutoff(f, r) { return nyquist(ctx, Math.min(CLARINET.filterMax, f * (r === 'throat' ? CLARINET.throatMul : CLARINET.filterMul))); }

    /** 把兩個振盪器、濾波、氣聲的帶通設到這個音。at：從哪個時間點起；glide：用滑的。 */
    function tune(midi, at, glide) {
        const f = freqOf(midi), r = clarinetRegion(midi);
        const set = (param, value, tau) => { if (glide) glideTo(param, value, at, tau); else { param.cancelScheduledValues(at); param.setValueAtTime(value, at); } };
        set(g.low.frequency, f, CLARINET.glideTau);
        set(g.high.frequency, f, CLARINET.glideTau);
        set(g.band.frequency, nyquist(ctx, f * CLARINET.breathMul), CLARINET.glideTau);
        const wantLow = r === 'low' ? 1 : 0;
        set(g.gLow.gain, wantLow, CLARINET.crossTau);
        set(g.gHigh.gain, 1 - wantLow, CLARINET.crossTau);
        freq = f; region = r;
        info.lastFreq = f;
        return f;
    }

    function attack(midi, at) {
        const f = tune(midi, at, false), c = cutoff(f, region);
        g.filter.frequency.cancelScheduledValues(at);
        g.filter.frequency.setValueAtTime(c / 2, at);
        g.filter.frequency.setTargetAtTime(c, at, CLARINET.filterOpen);
        const top = CLARINET.peak * vel;
        g.env.gain.setTargetAtTime(top, at, CLARINET.attackTau);
        g.env.gain.setTargetAtTime(top * CLARINET.sustain, at + 0.08, 0.1);
        g.breath.gain.setTargetAtTime(CLARINET.breathStart * vel, at, 0.005);
        g.breath.gain.setTargetAtTime(CLARINET.breathHold * vel, at + 0.04, 0.03);
        info.attacks++;
        info.tone = true;
        info.air = CLARINET.breathHold * vel;
        info.peak = top;
    }

    function noteOn(tag, midi, v) {
        if (disposed) return;
        vel = v === undefined ? 1 : Math.max(0, Math.min(1, v));
        build();
        const now = ctx.currentTime;
        let at = now;
        if (blowing) {
            // 斷奏：同一個聲部先 8 毫秒淡掉再起音（這是唯一往後排的起音）
            glideTo(g.env.gain, 0, now, CLARINET.staccatoGap / 3);
            glideTo(g.breath.gain, 0, now, CLARINET.staccatoGap / 3);
            at = now + CLARINET.staccatoGap;
        } else {
            // 上一個音可能還在收尾：不跳回 0，從當下的值接著起（setTargetAtTime 會從那裡接過去）
            g.env.gain.cancelScheduledValues(now);
            g.breath.gain.cancelScheduledValues(now);
        }
        attack(midi, at);
        blowing = true;
        info.voices = 1;
    }

    function glide(tag, midi) {
        if (disposed) return;
        if (!blowing) { noteOn(tag, midi, vel); return; }
        const now = ctx.currentTime;
        const f = tune(midi, now, true);
        glideTo(g.filter.frequency, cutoff(f, region), now, CLARINET.glideTau);
        if (!info.tone) {
            // 從「只有氣聲」回到有音高：淡回來，不重新起音
            glideTo(g.env.gain, CLARINET.peak * vel * CLARINET.sustain, now, 0.01);
            glideTo(g.breath.gain, CLARINET.breathHold * vel, now, 0.02);
            info.tone = true;
            info.air = CLARINET.breathHold * vel;
        }
    }

    function air(tag, level) {
        if (disposed) return;
        level = Math.max(0, Math.min(1, level === undefined ? 1 : level));
        build();
        const now = ctx.currentTime;
        glideTo(g.env.gain, 0, now, CLARINET.fastTau);        // 30 毫秒內淡成只有氣聲
        if (!freq) tune(60, now, false);
        glideTo(g.breath.gain, CLARINET.breathOnly * level, now, 0.01);
        blowing = true;
        info.tone = false;
        info.air = CLARINET.breathOnly * level;
        info.voices = 1;
    }

    function stop(tau) {
        blowing = false;
        info.voices = 0;
        info.tone = false;
        info.air = 0;
        if (!g) return;
        const now = ctx.currentTime;
        glideTo(g.env.gain, 0, now, tau);
        glideTo(g.breath.gain, 0, now, Math.min(tau, 0.02));
    }

    return {
        kind: 'clarinet',
        ready: Promise.resolve(),
        noteOn,
        noteOff() { if (blowing) stop(CLARINET.releaseTau); },
        glide,
        air,
        allOff(fast) { stop(fast === false ? CLARINET.releaseTau : CLARINET.fastTau); },
        info,
        get region() { return region; },
        dispose() {
            stop(CLARINET.fastTau);
            disposed = true;
            if (!g) return;
            const end = ctx.currentTime + 0.25, parts = g;
            for (const o of [parts.low, parts.high, parts.noise]) stopLater(o, end);
            parts.low.onended = () => { for (const n of Object.keys(parts)) { try { parts[n].disconnect(); } catch (e) { /* 已經斷了 */ } } };
            g = null;
        }
    };
}

/** 有哪幾種聲音（之後加 pianoSampler 就在這裡多一筆）。 */
export const VOICES = { piano: pianoSynth, clarinet: clarinetSynth };

export function createVoice(kind, ctx, out) {
    const make = VOICES[kind];
    if (!make) throw new Error('沒有這種聲音：' + kind);
    return make(ctx, out || ctx.destination);
}
