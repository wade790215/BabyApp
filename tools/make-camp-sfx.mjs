// 三四年級營地的三個音效：種花、拔花、放下擺設。純 Node，不用任何套件。
//   node tools/make-camp-sfx.mjs
// 程式庫是 Bfxr2 的 lib/bfxrlib.min.js（MIT，放在 tools/bfxr/，只有工具用、不進 web/）。
// 流程：bfxr.render（44.1 kHz 單聲道）→ 低通＋降到 22050 Hz → 切掉開頭的靜音 → 最長 0.4 秒 →
//       結尾淡出 → 調音量（最大聲那 50 ms 的 RMS 約 0.081）→ 16-bit 單聲道 WAV 寫進 web/assets/audio/sfx/。
// 同一個種子連算兩次取樣要完全一樣，不一樣就停下來（結束碼 1）。
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const outDir = path.join(root, 'web', 'assets', 'audio', 'sfx');

// 使用者定案的三個（合成器、預設、種子）
const SOUNDS = [
    { file: 'sfx_camp_plant.wav', synth: 'Footsteppr', preset: 'dirt', seed: 1 },
    { file: 'sfx_camp_pull.wav', synth: 'Squishr', preset: 'bubble_pop', seed: 1 },
    { file: 'sfx_camp_place.wav', synth: 'Clonkr', preset: 'wood_knock', seed: 1 },
];
const OUT_RATE = 22050;
const MAX_SECONDS = 0.4;
const FADE_SECONDS = 0.04;
const TARGET_RMS = 0.081;       // 最大聲那 50 ms 的 RMS（滿刻度 = 1）
const RMS_WINDOW = 0.05;
const SILENCE = 0.01;           // 超過峰值的 1% 才算有聲音

// 載入程式庫：它是一個 IIFE，把 bfxr 掛在 globalThis 上
const code = fs.readFileSync(path.join(here, 'bfxr', 'bfxrlib.min.js'), 'utf8');
vm.runInThisContext(code, { filename: 'bfxrlib.min.js' });
const bfxr = globalThis.bfxr;
if (!bfxr || typeof bfxr.render !== 'function') { console.error('bfxrlib 沒有載進來'); process.exit(1); }

const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const bytesOf = f32 => Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength);

/** 低通（視窗 sinc，截止 0.45×輸出取樣率）再每隔一點取一點。 */
function downsample(x, inRate, outRate) {
    const step = inRate / outRate;
    if (step !== Math.round(step)) throw new Error('只支援整數倍降取樣');
    const taps = 63, mid = (taps - 1) / 2, fc = 0.45 * outRate / inRate;       // fc 是相對輸入取樣率
    const h = new Float64Array(taps);
    let sum = 0;
    for (let i = 0; i < taps; i++) {
        const n = i - mid;
        const s = n === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * n) / (Math.PI * n);
        const w = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / (taps - 1)) + 0.08 * Math.cos(4 * Math.PI * i / (taps - 1));       // Blackman
        h[i] = s * w; sum += h[i];
    }
    for (let i = 0; i < taps; i++) h[i] /= sum;
    const n = Math.floor(x.length / step), y = new Float64Array(n);
    for (let j = 0; j < n; j++) {
        const c = j * step;
        let acc = 0;
        for (let i = 0; i < taps; i++) { const k = c + i - mid; if (k >= 0 && k < x.length) acc += h[i] * x[k]; }
        y[j] = acc;
    }
    return y;
}

function treat(pcm) {
    let y = downsample(pcm, bfxr.sampleRate, OUT_RATE);
    let peak0 = 0;
    for (const v of y) peak0 = Math.max(peak0, Math.abs(v));
    if (peak0 === 0) throw new Error('算出來是全靜音');
    let start = 0;
    while (start < y.length && Math.abs(y[start]) < peak0 * SILENCE) start++;
    y = y.slice(start);
    const max = Math.round(MAX_SECONDS * OUT_RATE);
    if (y.length > max) y = y.slice(0, max);
    const fade = Math.min(Math.round(FADE_SECONDS * OUT_RATE), y.length);
    for (let i = 0; i < fade; i++) { const g = 0.5 + 0.5 * Math.cos(Math.PI * (i + 1) / fade); y[y.length - fade + i] *= g; }       // 升餘弦淡出，最後一點是 0
    const rmsMax = maxRms(y);
    const gain = TARGET_RMS / rmsMax;
    for (let i = 0; i < y.length; i++) y[i] *= gain;
    return { y, trimmed: start / OUT_RATE, gain };
}

function maxRms(y) {
    const w = Math.min(Math.round(RMS_WINDOW * OUT_RATE), y.length);
    let acc = 0, best = 0;
    for (let i = 0; i < y.length; i++) {
        acc += y[i] * y[i];
        if (i >= w) acc -= y[i - w] * y[i - w];
        if (i >= w - 1) best = Math.max(best, acc / w);
    }
    if (y.length < Math.round(RMS_WINDOW * OUT_RATE)) best = acc / Math.round(RMS_WINDOW * OUT_RATE);       // 比 50 ms 短：後面當成靜音補滿
    return Math.sqrt(best);
}

function wavOf(y) {
    const n = y.length, buf = Buffer.alloc(44 + n * 2);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
    buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(OUT_RATE, 24); buf.writeUInt32LE(OUT_RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
    buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(y[i] * 32767))), 44 + i * 2);
    return buf;
}

fs.mkdirSync(outDir, { recursive: true });
let bad = false;
console.log('bfxr 取樣率 ' + bfxr.sampleRate + '，版本 ' + bfxr.version);
for (const s of SOUNDS) {
    const a = bfxr.render(bfxr.preset(s.synth, s.preset, s.seed));
    const b = bfxr.render(bfxr.preset(s.synth, s.preset, s.seed));
    const ha = sha(bytesOf(a)), hb = sha(bytesOf(b));
    if (ha !== hb) { console.error(s.file + '：同一個種子算兩次不一樣（' + ha + ' / ' + hb + '）'); process.exit(1); }
    const { y, trimmed, gain } = treat(a);
    let peak = 0;
    for (const v of y) peak = Math.max(peak, Math.abs(v));
    const rms = maxRms(y);
    const wav = wavOf(y);
    fs.writeFileSync(path.join(outDir, s.file), wav);
    const ok = peak < 1 && Math.abs(rms - TARGET_RMS) < 0.002;
    if (!ok) bad = true;
    console.log(s.file + '  ' + s.synth + '/' + s.preset + '/' + s.seed + '  原始 ' + (a.length / bfxr.sampleRate).toFixed(3) + ' 秒 sha256(raw)=' + ha.slice(0, 12)
        + '  → ' + (y.length / OUT_RATE).toFixed(3) + ' 秒 ' + OUT_RATE + ' Hz  切掉開頭 ' + (trimmed * 1000).toFixed(1) + ' ms  增益 ' + gain.toFixed(3)
        + '  峰值 ' + peak.toFixed(3) + '  最大50msRMS ' + rms.toFixed(4) + '  ' + wav.length + ' bytes  sha256=' + sha(wav) + (ok ? '' : '  ← 不合格'));
}
if (bad) { console.error('有檔案破音或音量不對'); process.exit(1); }
console.log('兩次算的取樣一樣；三個都沒有破音。');
