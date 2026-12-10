// 統一的播音入口，對應 Unity 的 VoiceService。語音、音效、兒歌分三軌：
// 點卡片時語音會立刻換成新的一句，不會像小孩連點時那樣疊成一團。
//
// 語音軌一次播一串（叫聲 → 名稱，或 名稱 →「在哪裡？」）。語音一定念完才接下一段；
// 叫聲用 sound(path) 包起來，最多播 MAX_CLIP_SECONDS 秒就接下一段。
// 畫面要等小熊講完再換題：yield* VoiceService.waitForSpeech(0.5)，不要猜秒數。
//
// 這裡的「一段聲音」就是素材的相對路徑（'audio/cards/animal_dog.wav'），null 會被跳過。
// 聲音檔要用才抓、抓過就留著；第一次播會多等一下下載的時間，那段時間也算「正在講話」。
//
// 瀏覽器規定要先有人碰過畫面才能出聲：第一次點擊時解鎖（iPad 上尤其如此）。
//
// 小熊講話時嘴巴會動（core/mascot.js）：每一段語音第一次播的時候先算好「哪裡大聲、哪裡小聲」，
// 播的時候照聲音卡的時鐘去查（mouthLevel）。不是即時去聽喇叭的聲音（iPad 上那條路有人回報會失靈），
// 而且自己錄的聲音走的是同一條 load()，所以一樣會動。叫聲、音效、兒歌不算講話，嘴不動。
import { AppSettings } from './settings.js';
import { time } from './runtime.js';
import * as assets from './assets.js';
import { CustomSounds } from './custom.js';

const MAX_CLIP_SECONDS = 2.5;
const SFX_VOLUME = 0.45;

let ctx = null;
let voiceGain = null;
let sfxGain = null;
let songGain = null;

function ensure() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    voiceGain = ctx.createGain();
    sfxGain = ctx.createGain();
    songGain = ctx.createGain();
    sfxGain.gain.value = SFX_VOLUME;
    voiceGain.connect(ctx.destination);
    sfxGain.connect(ctx.destination);
    songGain.connect(ctx.destination);
    applySettings();
    return ctx;
}

function unlock() {
    if (!ensure()) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

if (typeof window !== 'undefined') {
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
        window.addEventListener(type, unlock, { capture: true, passive: true });
    }
    // 切到別的 App 再回來，iOS 會把聲音停掉；回來時再叫醒一次
    document.addEventListener('visibilitychange', () => { if (!document.hidden) unlock(); });
}

const buffers = new Map(); // path → Promise<AudioBuffer|null>

function load(asked) {
    if (!asked || !ensure()) return Promise.resolve(null);
    // 家長在錄音室錄過這一段的話，播的是錄的那一份（core/custom.js）。每次都問，剛錄完下一次播就是新的
    const path = CustomSounds.resolve(asked);
    let p = buffers.get(path);
    if (!p) {
        p = assets.bytes(path)
            .then(data => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
            .catch(err => {
                console.warn('[BabyApp] 聲音載不進來：' + path, err);
                return null;
            });
        buffers.set(path, p);
    }
    return p;
}

const sleep = seconds => new Promise(resolve => setTimeout(resolve, seconds * 1000));

// ---------- 講話動嘴用的音量 ----------

const ENVELOPE_STEP = 0.03; // 每幾秒量一次音量
const envelopes = new WeakMap(); // AudioBuffer → Float32Array（每一格 0～1）

/** 這段聲音每 ENVELOPE_STEP 秒的音量（0～1）。照這一段自己最大聲的地方當 1，所以錄得小聲的也一樣會動。 */
function envelopeOf(buffer) {
    let env = envelopes.get(buffer);
    if (env) return env;
    const data = buffer.getChannelData(0);
    const hop = Math.max(1, Math.round(buffer.sampleRate * ENVELOPE_STEP));
    env = new Float32Array(Math.ceil(data.length / hop));
    for (let i = 0; i < env.length; i++) {
        const end = Math.min(data.length, (i + 1) * hop);
        let sum = 0;
        for (let j = i * hop; j < end; j++) sum += data[j] * data[j];
        env[i] = Math.sqrt(sum / Math.max(1, end - i * hop));
    }
    // 拿「比 95% 的格子都大聲」的那個音量當 1（不拿最大的那一格：一個爆音會讓其他地方全部變很小）；
    // 整段幾乎沒聲音的話不要硬放大，很小聲的地方當成沒聲音（不然換氣聲嘴也在動）
    const sorted = Float32Array.from(env).sort();
    const loud = Math.max(0.02, sorted[Math.floor(sorted.length * 0.95)] || 0);
    for (let i = 0; i < env.length; i++) {
        const v = env[i] / loud;
        env[i] = v < 0.08 ? 0 : Math.min(1, v);
    }
    envelopes.set(buffer, env);
    return env;
}

let voiceNow = null; // 語音軌現在這一段：{ env, start（開始播的那一刻，AudioContext 的時間）}；不算講話的段落是 null

// ---------- 語音軌 ----------

let sequenceToken = 0;
let speaking = false;
let voiceSource = null;

function stopVoiceSource() {
    if (voiceSource) {
        try { voiceSource.stop(); } catch (e) { /* 還沒開始或已經停了 */ }
        voiceSource.disconnect();
        voiceSource = null;
    }
    voiceNow = null;
}

function stopSequence() {
    sequenceToken++;
    speaking = false;
    stopVoiceSource();
}

async function runSequence(list, token) {
    for (let i = 0; i < list.length; i++) {
        if (list[i].pause) {
            // 停頓：上一段已經念完了，這幾秒什麼都不播，但整串還算「在講」（waitForSpeech 會等）
            voiceNow = null;
            await sleep(list[i].pause);
            if (token !== sequenceToken) return;
            continue;
        }
        const buffer = await load(list[i].path);
        if (token !== sequenceToken) return;
        if (!buffer) continue;
        stopVoiceSource();
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(list[i].sfx ? sfxGain : voiceGain);
        source.start();
        voiceSource = source;
        // 叫聲（capped）、走音效那一軌的、試聽的，都不是小熊在講話
        const talk = !list[i].capped && !list[i].sfx && !list[i].silentMouth;
        voiceNow = talk ? { env: envelopeOf(buffer), start: ctx.currentTime } : null;
        const last = i === list.length - 1;
        // 語音檔頭尾靜音都剪掉了，念多久就等多久；叫聲才砍
        const wait = list[i].capped ? Math.min(buffer.duration, MAX_CLIP_SECONDS) : buffer.duration;
        await sleep(wait + (last ? 0 : 0.12));
        if (token !== sequenceToken) return;
    }
    if (token === sequenceToken) {
        speaking = false;
        voiceNow = null;
    }
}

// ---------- 兒歌（第三軌）----------

let songSource = null;
let songStart = 0;     // 開始播的那一刻（AudioContext 的時間）
let songLength = 0;
let songToken = 0;
let songPending = false; // 檔案還在下載

function stopSongSource() {
    if (songSource) {
        try { songSource.stop(); } catch (e) { /* 已經停了 */ }
        songSource.disconnect();
        songSource = null;
    }
}

function applySettings() {
    if (!AppSettings.voiceEnabled) stopSequence();
    // 兒歌平常不看開關；但語音跟音效「兩個都關」就是家長要整台安靜，那時連歌也不出聲。
    // 只是把音量關掉：歌照樣在走，小熊照樣跟拍子跳
    if (songGain) songGain.gain.value = (!AppSettings.voiceEnabled && !AppSettings.sfxEnabled) ? 0 : 1;
}

AppSettings.onChanged(applySettings);

function normalize(segment) {
    if (!segment) return null;
    if (typeof segment === 'string') return { path: segment, capped: false };
    if (segment.pause > 0) return { pause: segment.pause };
    return segment.path ? segment : null;
}

export const VoiceService = {
    /** 把叫聲標成「最多播 2.5 秒」，串在語音裡用：playSequence(correct, sound(bark), name)。 */
    sound(path) {
        return path ? { path, capped: true } : null;
    },

    /** 一串語音中間停幾秒：playSequence(first, name, pause(0.5), then, name)。「先…（停一下）再…」用。 */
    pause(seconds) {
        return seconds > 0 ? { pause: seconds } : null;
    },

    /** 語音軌是不是還在播一串。 */
    get isSpeaking() { return speaking; },

    /**
     * 小熊的嘴現在該張多大：語音軌正在念的那一段此刻的音量，0～1；沒在講話（或在播叫聲）是 0。
     * 跟 songTime 一樣讀聲音卡的時鐘、扣掉輸出延遲。聲音還沒解鎖（時鐘沒在走）的時候是 0。
     */
    get mouthLevel() {
        if (!voiceNow || !ctx || ctx.state !== 'running') return 0;
        const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
        const i = Math.floor((ctx.currentTime - voiceNow.start - latency) / ENVELOPE_STEP);
        return i >= 0 && i < voiceNow.env.length ? voiceNow.env[i] : 0;
    },

    /** 檢查用：某一段聲音的音量表（Promise<Float32Array|null>），一格是 ENVELOPE_STEP 秒。 */
    envelopeFor(path) {
        return load(path).then(buffer => (buffer ? envelopeOf(buffer) : null));
    },

    /** 播一串，每段都念完，null 的段落自動跳過。再叫一次會從頭換成新的一串。可以傳陣列或一個一個傳。 */
    playSequence(...segments) {
        stopSequence();
        if (!AppSettings.voiceEnabled) return;
        const list = [];
        for (const s of segments.flat()) {
            const seg = normalize(s);
            if (seg) list.push(seg);
        }
        if (list.length === 0 || !ensure()) return;
        speaking = true;
        runSequence(list, sequenceToken);
    },

    /** 播一張卡：先叫聲（最多幾秒），再名稱。 */
    playCard(soundPath, voicePath) {
        this.playSequence(this.sound(soundPath), voicePath);
    },

    /** 只念名稱，沒有叫聲。 */
    speakCard(voicePath) {
        this.playSequence(voicePath);
    },

    /** 把正在播的那一串整個停掉。音效不受影響。 */
    stopVoice() {
        stopSequence();
    },

    /**
     * 給畫面的協程用：小熊還在講就等它講完（最多 timeout 秒），講完再停 pauseAfter 秒。
     * 一開始就沒在講的話立刻回來。用法：yield* VoiceService.waitForSpeech(0.5);
     */
    *waitForSpeech(pauseAfter = 0, timeout = 8) {
        if (!speaking) return;
        let waited = 0;
        while (speaking && waited < timeout) {
            waited += time.dt;
            yield;
        }
        if (pauseAfter > 0) yield pauseAfter;
    },

    /** 這段聲音不會再用了（重錄、刪掉之後叫），把解好的那一份放掉。 */
    forget(path) {
        if (!path) return;
        buffers.delete(path);
        buffers.delete(CustomSounds.resolve(path));
    },

    /**
     * 試聽（錄音室用）：不管語音、音效的開關都播，家長才聽得到自己錄了什麼。
     * asSfx 是 true 時走音效那一軌的音量，聽到的大小才跟實際在 App 裡一樣。
     */
    audition(path, asSfx = false) {
        stopSequence();
        if (!path || !ensure()) return;
        speaking = true;
        runSequence([{ path, capped: false, sfx: asSfx, silentMouth: true }], sequenceToken);
    },

    /** 給錄音用：同一個 AudioContext（解錄到的聲音要用它）。還沒有人碰過畫面的話可能是暫停的。 */
    get context() { return ensure(); },

    /** 先把之後要用的聲音抓好（進畫面時叫，第一次點就不用等）。 */
    preload(...paths) {
        for (const p of paths.flat()) {
            const seg = normalize(p);
            if (seg && seg.path) load(seg.path);
        }
    },

    playTap() { playSfx('sfx_tap'); },
    playPage() { playSfx('sfx_page'); },
    playDoor() { playSfx('sfx_door'); },
    /** 答對、拼完、數完：一聲木琴。每個畫面一回合只響一次，不要每點一下都響。 */
    playCorrect() { playSfx('sfx_correct'); },
    playChew() { playSfx('sfx_chew'); },
    /** 點到背景的小東西：一小聲「噗」。rate 是播放速度（＝音高）：小泡泡給高一點、大泡泡低一點。 */
    playBloop(rate = 1) { playSfx('sfx_bloop', rate); },
    /** 介面音效換個音高再播：playEffect('tap', 1.6)。照顧小熊拿這六個木頭聲湊工具的聲音用。gain 是音量（1＝原本；午睡那種安靜的地方給小一點）。 */
    playEffect(name, rate = 1, gain = 1) { playSfx('sfx_' + name, rate, gain); },

    // ---------- 兒歌 ----------

    /** 從頭播一首旋律（路徑）。再叫一次會換成新的那首。不影響語音與音效。 */
    playSong(path) {
        this.stopSong();
        if (!path || !ensure()) return;
        const token = ++songToken;
        songPending = true;
        load(path).then(buffer => {
            if (token !== songToken) return;
            songPending = false;
            if (!buffer) return;
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(songGain);
            source.onended = () => { if (songSource === source) songSource = null; };
            source.start();
            songSource = source;
            songStart = ctx.currentTime;
            songLength = buffer.duration;
        });
    },

    stopSong() {
        songToken++;
        songPending = false;
        stopSongSource();
    },

    /** 旋律是不是還在播（檔案還在下載的那一下也算）。 */
    get isSongPlaying() {
        return songPending || songSource !== null;
    },

    /**
     * 旋律播到第幾秒。讀的是聲音卡的時鐘，不是自己累加的時間，所以畫面掉幀時跟拍子的動畫不會越走越偏。
     * 扣掉輸出延遲（藍牙喇叭可以到零點幾秒），畫面才不會比聽到的聲音早。
     */
    get songTime() {
        if (!songSource || !ctx) return 0;
        const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
        const t = ctx.currentTime - songStart - latency;
        return Math.min(Math.max(t, 0), songLength);
    }
};

function playSfx(name, rate = 1, gain = 1) {
    if (!AppSettings.sfxEnabled) return;
    const path = assets.sfx(name);
    if (!path || !ensure()) return;
    load(path).then(buffer => {
        if (!buffer || !AppSettings.sfxEnabled) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        if (rate !== 1) source.playbackRate.value = rate;
        if (gain !== 1) {
            const quiet = ctx.createGain();
            quiet.gain.value = gain;
            source.connect(quiet);
            quiet.connect(sfxGain);
        } else {
            source.connect(sfxGain);
        }
        source.start();
    });
}
