// 錄音：用麥克風錄一小段聲音（Recorder，對應 Unity 的 VoiceRecorder ＋ WavFile），
// 以及小孩在卡片上錄的聲音放哪裡（RecordingStore，對應 Unity 的同名類別）。
//
// 按住錄、放開停，最多 MAX_SECONDS 秒。錄到的聲音一律轉成單聲道 16-bit 的 WAV 再存：
// 瀏覽器自己錄出來的格式每家不一樣（Chrome 是 webm、Safari 是 mp4），轉過之後哪裡都解得開，而且小很多。
//
// 麥克風只有在 HTTPS（或 localhost）的網址上瀏覽器才給。第一次按會跳出「要不要允許麥克風」，
// 那一次多半錄不到（手已經放開了），按了允許之後再按一次就能錄——跟 Unity 的 Android 版一樣。
// 每次錄完就把麥克風關掉，不一直佔著（一直開著的話平板上會一直亮著「正在錄音」的燈）。
import { AppSettings } from './settings.js';
import { VoiceService } from './audio.js';
import { Store } from './store.js';
import { CustomSounds } from './custom.js';

const MAX_SECONDS = 4;
const MIN_SECONDS = 0.15;   // 比這短的當成誤觸
const SAVE_RATE = 22050;    // 存檔的取樣率（跟 Unity 一樣）

const now = () => performance.now() / 1000;

let session = null; // 正在進行的那一次：{ cancelled, stream, recorder, chunks, startedAt, stopped }

function stopTracks(stream) {
    if (!stream) return;
    for (const track of stream.getTracks()) {
        try { track.stop(); } catch (e) { /* 已經停了 */ }
    }
}

/** 把解好的聲音混成單聲道、降到 SAVE_RATE。做不到（很舊的瀏覽器）就只混成單聲道、取樣率照舊。 */
async function toMono(buffer) {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (Offline) {
        try {
            const frames = Math.max(1, Math.round(buffer.duration * SAVE_RATE));
            const offline = new Offline(1, frames, SAVE_RATE);
            const source = offline.createBufferSource();
            source.buffer = buffer;
            source.connect(offline.destination);
            source.start();
            const rendered = await offline.startRendering();
            return { samples: rendered.getChannelData(0), rate: SAVE_RATE };
        } catch (e) {
            // 落到下面手動混
        }
    }
    const mixed = new Float32Array(buffer.length);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
        const data = buffer.getChannelData(c);
        for (let i = 0; i < data.length; i++) mixed[i] += data[i] / buffer.numberOfChannels;
    }
    return { samples: mixed, rate: buffer.sampleRate };
}

/**
 * 把錄到的聲音整理一下（錄音室用）：頭尾沒聲音的地方剪掉、太小聲的放大。
 * 錄的東西會被串在別的聲音後面（「狗狗」＋「在哪裡？」）、或是當成點一下的音效，
 * 開頭要是有半秒空白，整個 App 聽起來就會慢半拍。
 * 幾乎沒錄到聲音、或剪完太短的話原樣還回去，不硬剪。
 */
const TIDY_LEAD = 0.04;     // 開頭留這麼多秒，子音才不會被切掉
const TIDY_TAIL = 0.15;
const TIDY_PEAK = 0.8;      // 最大聲的地方放大到這裡
const TIDY_MAX_GAIN = 6;    // 最多放大幾倍（再多只是把底噪放大）
const TIDY_FADE = 0.005;

function tidy(samples, rate) {
    const n = samples.length;
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(samples[i]));
    if (peak < 0.005) return samples;
    const threshold = Math.max(0.012, peak * 0.08);
    let first = 0;
    while (first < n && Math.abs(samples[first]) < threshold) first++;
    let last = n - 1;
    while (last > first && Math.abs(samples[last]) < threshold) last--;
    const start = Math.max(0, first - Math.round(rate * TIDY_LEAD));
    const end = Math.min(n, last + 1 + Math.round(rate * TIDY_TAIL));
    if ((end - start) / rate < MIN_SECONDS) return samples;
    const out = samples.slice(start, end);
    const gain = Math.min(TIDY_PEAK / peak, TIDY_MAX_GAIN);
    if (gain > 1) for (let i = 0; i < out.length; i++) out[i] *= gain;
    // 頭尾各淡一下，剪的地方才不會「啪」一聲
    const fade = Math.min(Math.round(rate * TIDY_FADE), out.length >> 1);
    for (let i = 0; i < fade; i++) {
        out[i] *= i / fade;
        out[out.length - 1 - i] *= i / fade;
    }
    return out;
}

/** 單聲道的浮點取樣 → 16-bit PCM 的 WAV 檔。 */
export function encodeWav(samples, rate) {
    const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const text = (at, s) => { for (let i = 0; i < s.length; i++) data.setUint8(at + i, s.charCodeAt(i)); };
    text(0, 'RIFF');
    data.setUint32(4, 36 + samples.length * 2, true);
    text(8, 'WAVE');
    text(12, 'fmt ');
    data.setUint32(16, 16, true);       // fmt 區塊的長度
    data.setUint16(20, 1, true);        // PCM
    data.setUint16(22, 1, true);        // 單聲道
    data.setUint32(24, rate, true);
    data.setUint32(28, rate * 2, true); // 每秒幾個位元組
    data.setUint16(32, 2, true);        // 一個取樣幾個位元組
    data.setUint16(34, 16, true);
    text(36, 'data');
    data.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) {
        const v = Math.max(-1, Math.min(1, samples[i]));
        data.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7FFF, true);
    }
    return new Blob([data.buffer], { type: 'audio/wav' });
}

export const Recorder = {
    MAX_SECONDS,

    /** 這個瀏覽器、這個網址能不能錄音（要 HTTPS 或 localhost，而且有 MediaRecorder）。 */
    get isAvailable() {
        return typeof window !== 'undefined' && window.isSecureContext &&
            !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof window.MediaRecorder === 'function';
    },

    /** 現在是不是真的在錄（麥克風已經拿到、開始收音了）。 */
    get isRecording() {
        return !!(session && session.recorder && !session.stopped);
    },

    /** 0～1，錄到最大長度就是 1。還沒真的開始錄是 0。 */
    get progress() {
        return this.isRecording ? Math.min(1, (now() - session.startedAt) / MAX_SECONDS) : 0;
    },

    /**
     * 開始錄（手指按下去時叫）。回傳 Promise<boolean>：true ＝真的開始收音了。
     * 沒有麥克風、家長按了不允許、或是還在問權限時手就放開了（cancel() 被叫過），都是 false。
     */
    async start() {
        if (!this.isAvailable) return false;
        if (session) this.cancel();
        const mine = { cancelled: false, stream: null, recorder: null, chunks: [], startedAt: 0, stopped: false };
        session = mine;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            if (mine.cancelled) {
                stopTracks(stream);
                return false;
            }
            mine.stream = stream;
            const recorder = new MediaRecorder(stream);
            recorder.ondataavailable = e => { if (e.data && e.data.size > 0) mine.chunks.push(e.data); };
            recorder.start();
            mine.recorder = recorder;
            mine.startedAt = now();
            return true;
        } catch (e) {
            console.warn('[BabyApp] 麥克風用不了：', e && e.name ? e.name : e);
            if (session === mine) session = null;
            stopTracks(mine.stream);
            return false;
        }
    },

    /** 不錄了、也不要結果（還在問權限時手放開、離開畫面）。 */
    cancel() {
        const mine = session;
        if (!mine) return;
        session = null;
        mine.cancelled = true;
        mine.stopped = true;
        if (mine.recorder && mine.recorder.state !== 'inactive') {
            try { mine.recorder.stop(); } catch (e) { /* 已經停了 */ }
        }
        stopTracks(mine.stream);
    },

    /**
     * 停下來，把錄到的轉成 WAV。回傳 Promise<Blob|null>；太短（不到 0.15 秒）視為誤觸，回 null。
     * options.tidy：順便把頭尾的空白剪掉、太小聲的放大（錄音室用）。
     */
    async stop(options = {}) {
        const mine = session;
        if (!mine || !mine.recorder || mine.stopped) {
            this.cancel();
            return null;
        }
        session = null;
        mine.stopped = true;
        const seconds = now() - mine.startedAt;

        const recorded = await new Promise(resolve => {
            mine.recorder.onstop = () => resolve(new Blob(mine.chunks, { type: mine.recorder.mimeType || '' }));
            mine.recorder.onerror = () => resolve(null);
            try { mine.recorder.stop(); } catch (e) { resolve(null); }
        });
        stopTracks(mine.stream);
        if (!recorded || recorded.size === 0 || seconds < MIN_SECONDS) return null;

        try {
            const ctx = VoiceService.context;
            const raw = await recorded.arrayBuffer();
            const buffer = await new Promise((resolve, reject) => ctx.decodeAudioData(raw, resolve, reject));
            if (buffer.duration < MIN_SECONDS) return null;
            const { samples, rate } = await toMono(buffer);
            return encodeWav(options.tidy ? tidy(samples, rate) : samples, rate);
        } catch (e) {
            // 解不開就原樣存：同一個瀏覽器錄的，它自己之後播得出來
            console.warn('[BabyApp] 錄到的聲音轉不成 WAV，原樣存：', e && e.message ? e.message : e);
            return recorded;
        }
    }
};

// ---------- 小孩在卡片上錄的聲音 ----------

// 名字怎麼取寫在 core/custom.js（Card.localizedVoice 也要查同一個名字）
const FOLDER = CustomSounds.RECORDINGS;
const nameFor = (cardId, english) => CustomSounds.cardVoiceName(cardId, english);

/**
 * 自己錄的卡片語音，中英文各一份。有錄過的卡片會優先用錄音，沒有的才用內建語音。
 */
export const RecordingStore = {
    /** 這張卡在目前語言下有沒有錄音；有就回傳路徑，沒有回 null。 */
    tryGet(cardId) {
        return cardId ? Store.local(nameFor(cardId, AppSettings.isEnglish)) : null;
    },

    async save(cardId, blob) {
        if (!cardId || !blob) return;
        const name = nameFor(cardId, AppSettings.isEnglish);
        VoiceService.forget(Store.local(name));
        await Store.write(name, blob);
    },

    /** 只刪目前語言的那一段（錄音室的「還原」）。 */
    async remove(cardId) {
        if (!cardId) return;
        const name = nameFor(cardId, AppSettings.isEnglish);
        VoiceService.forget(Store.local(name));
        await Store.remove(name);
    },

    /** 刪掉這張卡中英兩段錄音（家長刪掉一張家人卡時，小孩在那張卡錄的聲音也一起清）。 */
    async delete(cardId) {
        if (!cardId) return;
        for (const english of [false, true]) {
            const name = nameFor(cardId, english);
            VoiceService.forget(Store.local(name));
            await Store.remove(name);
        }
    },

    async deleteAll() {
        for (const name of Store.names(FOLDER)) VoiceService.forget(Store.local(name));
        return Store.removeAll(FOLDER);
    },

    /** 現在存著幾段。 */
    get count() { return Store.names(FOLDER).length; }
};
