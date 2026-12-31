// 營地樂器 S3：鋼琴（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.2、2.4、2.7、S3）。
// 現在只有網址 ?show=piano 進得去（營地的入口是 S5）；「‹ 返回」回營地。
//   上方列：‹ 返回、標題、音名切換（C D E／Do Re Mi）、「？」說明
//   下一行：正在按的音（左）、靜音時的小字（右）
//   再下一行：◀ 八度、88 鍵縮圖（點一下跳到最近的 C）、八度 ▶
//   下面一大塊：15 個白鍵＋黑鍵（預設 C3～C5），白鍵下緣標音名（C 加八度數字）
// 琴鍵只負責畫、不接 Pixi 的點擊；手指走 music/touchpad.js（DOM pointer 事件），上面那幾顆鈕照舊是 Pixi 的點擊。
// 規則：琴鍵上永遠是彈和滑奏（手指移進另一個鍵＝前一個放開、新的起音，力道 0.8）；可以多指；
//       同一個鍵同時只有一個聲部（兩根手指壓同一個鍵只起音一次，最後一根放開才放開）；
//       按著的時候換八度，原本的音不斷、不重起（手指的「鍵」記的是位置，音高是按下去那一刻記的）；
//       最下面 4% 不接手指；先出聲再改畫面。
// 電腦鍵盤（給大人測試，music/keyboard.js）：Z～M／Q～U、I 是露出的 15 個白鍵，S D G H J／2 3 5 6 7 是黑鍵，←→ 換八度；按下去走跟手指同一個計數。
//       第一次按了有對應的鍵，琴鍵上才出現鍵盤字母（iPad 上沒用過鍵盤就完全不畫）。
// 曲子模式（2026-12-31 M3，規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 第 2 節）：上方列「選曲」進去、「自由彈」出來。
//       面板和工具列在 songui.js、規則在 music/songplay.js；這裡管矮的板子（PIANO_SONG_BOARD）、落下的音符、哪個鍵亮。
//       琴鍵照樣是上面那些規則（先出聲），只是範圍固定在那首曲子的 15 個白鍵。一首曲子都看不到時，這一頁跟沒有曲子模式一樣。
// 除錯：__g34.screens.piano.game（寫在最下面）。
import * as ui from '../../../core/ui.js';
import { Container, Graphics, Text, TextStyle } from '../../../../vendor/pixi.min.mjs';
import { T, background, button } from '../theme.js';
import { openBus, instrumentBar, muteLine, isMuted } from './instrumentui.js';
import { createVoice } from '../music/synth.js';
import { createTouchpad } from '../music/touchpad.js';
import { createKeyboard, pianoKeymap, keyLabel, PIANO_WHITE_CODES, PIANO_GAP_CODES, PIANO_OCTAVE_CODES } from '../music/keyboard.js';
import { noteName } from '../music/notes.js';
import { addSongs } from './songui.js';
import {
    PIANO, PIANO_BOARD, PIANO_SONG_BOARD, WHITES, BOTTOM_DEAD, fitBoard, pianoKeys, keyAt, keyCenter as boardKeyCenter,
    windowOf, shiftWindow, jumpWindow, stripMidiAt, stripRange, whiteIndex, isBlack
} from '../music/layouts.js';

const PRESS_VEL = 1;            // 按下去的力道
const SLIDE_VEL = 0.8;          // 滑進來的力道（規格 2.2）
const MIN_WHITE = 80;           // 白鍵最窄（設計單位；規格第 4 節 S3：1024×768 下）
const COLORS = {
    frame: 0x7A5233, felt: 0x8E2F3C,
    white: 0xFFF8EC, whiteDown: 0xFFD166, whiteEdge: 0xC9BFAE,
    black: 0x23273A, blackDown: 0xE0A82E,
    label: 0x6B7390, labelC: 0x2A3760,
    hint: 0xA7A29A, hintBlack: 0xB9BFCC            // 鍵盤字母（淡，不跟音名搶）
};
/** 曲子模式：工具列、落下區的上緣（畫面高的比例，從下面算）；落下區看得到幾拍；線離琴鍵多遠、長條兩邊縮多少（板子公分）。 */
const SONG = { tools: [0.835, 0.91], laneTop: 0.825, span: 4, lineGap: 0.16, inset: 0.08 };
const SONG_COLORS = { lane: 0x141B30, grid: 0x2A3760, line: 0xFFD166, white: 0x6FCBFF, black: 0xC3A6FF, whiteFlash: 0x5ED6A8, blackFlash: 0x5ED6A8 };
/** 自由彈的板子和「正在按」的位置；曲子模式的板子、靜音小字（工具列右邊）。 */
const AREA = { free: [[0.01, 0], [0.99, 0.75]], song: [[0.01, 0], [0.99, 0.51]] };
const MUTE_AT = { free: [[0.56, 0.86], [0.99, 0.92]], song: [[0.71, 0.835], [0.99, 0.91]] };
/** 鍵盤字母的大小（板子公分）和位置：白鍵的字在黑鍵下端下面 whiteGap、黑鍵的字在黑鍵下端上面 blackGap。 */
const KEY_HINT = { white: 0.34, black: 0.3, whiteGap: 0.5, blackGap: 0.45 };

export function create(parent, nav) {
    const screen = ui.screen('G34Piano', parent);
    background(screen);
    // ----- 狀態（放最前面：建版面時 layoutFn 就會用到） -----
    let spec = PIANO_BOARD, freeStart = PIANO.defaultStart;     // spec：現在的板子；freeStart：進曲子模式前彈到哪個八度
    let start = PIANO.defaultStart, keys = pianoKeys(start), slotMidi = {}, midiSlot = {}, kbMap = {};
    let voice = null, lastVoice = null, bus = null, dirty = true;
    const covered = () => helpOpen() || songs.covered;      // 有面板蓋著：不收手指
    const helpOpen = () => bar.helpSheet.open;      // 說明面板開著的時候不收琴鍵（手指在暗底上）
    const holders = new Map();      // midi → 幾根手指按著（同一個鍵只起音一次）
    const counts = { attacks: 0, releases: 0 };

    const buttons = {};
    let pixiTaps = 0;
    const tapped = name => { pixiTaps++; lastTap = name; };
    let lastTap = '';

    let from = null;            // 從營地的哪一件樂器進來的：返回時帶回去，營地才知道要站回哪裡
    const bar = instrumentBar(screen, {
        onBack: () => toCamp(), caption: '鋼琴', kind: 'piano',
        onNames: () => { relabel(); dirty = true; },
        onHelp: open => { if (open) { pad.releaseAll('manual'); songs.stopListening(); } },      // 說明面板蓋住琴鍵：按著的先放開
        onTap: tapped
    });
    Object.assign(buttons, bar.buttons);

    const toCamp = () => (from ? nav.show('camp', { from }) : nav.show('camp'));
    const songs = addSongs(screen, {
        mode: 'piano', bar, tools: SONG.tools, onTap: tapped, toCamp,
        releaseAll: () => pad.releaseAll('manual'),
        noteOn: n => { if (voice) voice.noteOn('song', n.sound, PRESS_VEL); },
        noteOff: () => { if (voice) voice.noteOff('song'); },
        onMode: setSong
    });

    // ----- 正在按、靜音 -----
    const pressedText = ui.text('Pressed', screen, '', 34, T.ink, { bestFit: [14, 34], align: 'left' });
    ui.anchor(pressedText, [0.01, 0.865], [0.55, 0.915]);
    const mute = muteLine(screen, MUTE_AT.free[0], MUTE_AT.free[1]);

    // ----- 八度鈕、縮圖 -----
    const octDown = button('OctDown', screen, '◀ 八度', T.panelLight, { fontSize: 30, textColor: T.ink, radius: 20 });
    ui.anchor(octDown, [0.01, 0.765], [0.115, 0.855]);
    octDown.onPress(() => { tapped('OctDown'); setStart(shiftWindow(start, -1)); });
    const octUp = button('OctUp', screen, '八度 ▶', T.panelLight, { fontSize: 30, textColor: T.ink, radius: 20 });
    ui.anchor(octUp, [0.885, 0.765], [0.99, 0.855]);
    octUp.onPress(() => { tapped('OctUp'); setStart(shiftWindow(start, 1)); });
    buttons.OctDown = octDown;
    buttons.OctUp = octUp;

    const strip = ui.rounded('Strip', screen, T.panel, 1, 18);
    ui.anchor(strip, [0.125, 0.765], [0.875, 0.855]);
    const stripG = new Graphics();
    strip.addChild(stripG);
    const STRIP_PAD = 10;
    strip.layoutFn = () => drawStrip();
    strip.onTap(e => {
        tapped('Strip');
        const p = strip.fromWorld(e.global), r = strip.rect;
        const frac = (p.x - r.xMin - STRIP_PAD) / Math.max(1, r.width - STRIP_PAD * 2);
        setStart(jumpWindow(stripMidiAt(frac)));
    });
    buttons.Strip = strip;

    // ----- 琴鍵（板子） -----
    const board = ui.child('Board', screen);
    ui.anchor(board, AREA.free[0], AREA.free[1]);
    const keysLayer = new Container();      // 板子公分（scale＝設計單位／公分）
    const keysG = new Graphics(), blacksG = new Graphics();     // 分兩層：曲子模式亮起來的白鍵要夾在中間
    const litWhite = new Graphics(), litBlack = new Graphics();
    litWhite.label = 'LitWhite'; litBlack.label = 'LitBlack';
    litWhite.visible = litBlack.visible = false;
    for (const g of [keysG, litWhite, blacksG, litBlack]) keysLayer.addChild(g);
    const fall = new Container();           // 落下區（不縮放，座標跟 labelLayer 一樣）
    fall.label = 'Fall';
    fall.visible = false;
    const laneG = new Graphics(), barsLayer = new Container(), bars = [];
    fall.addChild(laneG);
    fall.addChild(barsLayer);
    board.addChild(fall);
    const labelLayer = new Container();     // 不縮放（字才不糊），位置照 fit 算
    board.addChild(keysLayer);
    board.addChild(labelLayer);
    const labels = [];
    let fit = { scale: 1, x: 0, y: 0, w: 0, h: 0 };
    board.layoutFn = n => {
        fit = fitBoard(spec, { x: n.rectLeft, y: n.rectTop, w: n._w, h: n._h });
        if (songs.active) placeSongBoard(n);
        keysLayer.position.set(fit.x, fit.y);
        keysLayer.scale.set(fit.scale);
        relabel();
        dirty = true;
    };
    /** 曲子模式：琴鍵貼著最下面那 4% 的上緣（不置中），上面到工具列全部給落下的音符。 */
    let lane = { x: 0, w: 0, top: 0, line: 0 };
    function placeSongBoard(n) {
        const bottom = n.rectTop + n._h, H = screen._h;
        fit.y = bottom - H * BOTTOM_DEAD - 1 - spec.keysH * fit.scale;
        lane = { x: fit.x, w: fit.w, top: bottom - H * SONG.laneTop, line: fit.y - SONG.lineGap * fit.scale };
        laneG.clear();
        laneG.roundRect(lane.x, lane.top, lane.w, fit.y - lane.top, 14).fill(SONG_COLORS.lane);
        for (const k of keys) if (!k.black && k.x > 0) laneG.rect(fit.x + k.x * fit.scale - 1, lane.top, 2, fit.y - lane.top).fill(SONG_COLORS.grid);
        laneG.rect(lane.x, lane.line, lane.w, 4).fill(SONG_COLORS.line);
        fallKey = '';
    }

    function rebuildSlots() {
        keys = pianoKeys(start, spec);
        const whites = windowOf(start).whites;
        slotMidi = {}; midiSlot = {};
        for (const k of keys) {
            const slot = k.black ? 'b' + whites.indexOf(k.midi - 1) : 'w' + whites.indexOf(k.midi);
            slotMidi[slot] = k.midi;
            midiSlot[k.midi] = slot;
        }
        kbMap = pianoKeymap(whites);
    }
    rebuildSlots();

    function setStart(s) {
        if (songs.active) return;           // 曲子模式的範圍是固定的
        moveTo(s);
    }
    function moveTo(s) {
        if (s === start) { dirty = true; return; }
        start = s;
        rebuildSlots();       // 按著的手指記的是位置（slot）和按下去時的音，所以不斷、不重起
        relabel();
        drawStrip();
        dirty = true;
    }

    /** 進曲子模式（song）或回自由彈（null）：換板子、換範圍、收起用不到的東西。 */
    function setSong(song) {
        const was = spec === PIANO_SONG_BOARD, at = song ? 'song' : 'free';
        if (song && !was) freeStart = start;
        spec = song ? PIANO_SONG_BOARD : PIANO_BOARD;
        for (const n of [octDown, octUp, strip, pressedText]) n.setActive(!song);
        fall.visible = !!song;
        ui.anchor(mute, MUTE_AT[at][0], MUTE_AT[at][1]);
        ui.anchor(board, AREA[at][0], AREA[at][1]);
        start = song ? windowOf(song.start).start : freeStart;
        rebuildSlots();
        litKey = fallKey = '';
        litWhite.visible = litBlack.visible = litLabel.visible = false;
        labels.forEach(t => { t.alpha = 1; });
        ui.flushLayout();
        relabel();
        drawStrip();
        dirty = true;
    }

    // ----- 出聲 -----
    function holdNote(midi, vel) {
        const n = holders.get(midi) || 0;
        holders.set(midi, n + 1);
        if (n > 0) return;
        counts.attacks++;
        if (voice) voice.noteOn('k' + midi, midi, vel);
    }
    function dropNote(midi) {
        const n = holders.get(midi) || 0;
        if (n <= 0) return;
        if (n > 1) { holders.set(midi, n - 1); return; }
        holders.delete(midi);
        counts.releases++;
        if (voice) voice.noteOff('k' + midi);
    }

    // ----- 手指 -----
    const toBoard = g => { ui.flushLayout(); const p = keysLayer.toLocal(g); return { x: p.x, y: p.y }; };
    function inBottom(g) {
        const p = screen.fromWorld(g), r = screen.rect;
        return (p.y - r.yMin) / Math.max(1, r.height) < BOTTOM_DEAD;
    }
    const pad = createTouchpad({
        toLocal: toBoard,
        accept(g, info, b) {
            if (covered() || !screen.activeInHierarchy) return false;
            if (inBottom(g)) return false;
            return b.x >= 0 && b.x <= spec.w && b.y >= 0 && b.y <= spec.keysH;
        },
        judge(b, prev, f) {
            if (inBottom({ x: f.gx, y: f.gy })) return null;
            const k = keyAt(keys, b.x, b.y);
            return k ? midiSlot[k.midi] : null;
        },
        onEnter(f, slot, how) {
            const midi = slotMidi[slot];
            f.data.midi = midi;
            holdNote(midi, how === 'down' ? PRESS_VEL : SLIDE_VEL);       // 先出聲
            songs.down(midi, how);
            dirty = true;                                                     // 畫面下一幀才改
        },
        onLeave(f) {
            const midi = f.data.midi;
            f.data.midi = null;
            if (midi !== null && midi !== undefined) { dropNote(midi); songs.up(midi); }
            dirty = true;
        },
        onAllOff(reason) {
            songs.allUp(reason);
            holders.clear();
            if (kb) kb.clear();          // 鍵盤按著的也一起算放開了（聲音上面這兩行已經收掉）
            if (voice) voice.allOff(true);
            dirty = true;
        }
    });

    // ----- 電腦鍵盤（測試用；走跟手指同一個 holders 計數） -----
    const kb = createKeyboard({
        resolve(code) {
            if (PIANO_OCTAVE_CODES[code]) return { octave: PIANO_OCTAVE_CODES[code] };
            const midi = kbMap[code];
            return midi === undefined ? null : { midi, slot: midiSlot[midi] };
        },
        enabled: () => !covered() && screen.activeInHierarchy,
        onDown(code, t) {
            if (t.octave) { setStart(shiftWindow(start, t.octave)); return null; }
            holdNote(t.midi, PRESS_VEL);         // 記的是按下去那一刻的音和位置：按著換八度不斷、不重起
            songs.down(t.midi, 'down');
            dirty = true;
            return t;
        },
        onUp(code, t) {
            if (t && t.midi !== undefined) { dropNote(t.midi); songs.up(t.midi); }
            dirty = true;
        },
        onAllOff(reason, list) {
            for (const it of list) if (it.data && it.data.midi !== undefined) { dropNote(it.data.midi); songs.up(it.data.midi); }
            dirty = true;
        },
        onFirst() { relabel(); dirty = true; }
    });

    // ----- 畫 -----
    function heldSlots() {
        const set = {};
        pad.fingers.forEach(f => { if (f.zone !== null && f.zone !== undefined) set[f.zone] = true; });
        kb.keys.forEach(t => { if (t && t.slot) set[t.slot] = true; });
        return set;
    }
    function heldMidis() {
        const list = [];
        holders.forEach((n, m) => list.push(m));
        return list.sort((a, b) => a - b);
    }
    function drawKeys() {
        const held = heldSlots(), g = keysG, b = blacksG, kh = spec.keysH, gap = 0.05;
        g.clear();
        b.clear();
        g.roundRect(-0.15, kh - 0.3, spec.w + 0.3, spec.h - kh + 0.3, 0.25).fill(COLORS.frame);
        for (const k of keys) {
            if (k.black) continue;
            const down = held[midiSlot[k.midi]];
            g.roundRect(k.x + gap / 2, 0, k.w - gap, kh, 0.14).fill(down ? COLORS.whiteDown : COLORS.white).stroke({ color: COLORS.whiteEdge, width: 0.03 });
        }
        for (const k of keys) {
            if (!k.black) continue;
            const down = held[midiSlot[k.midi]];
            b.roundRect(k.x, 0, k.w, k.h, 0.1).fill(down ? COLORS.blackDown : COLORS.black);
        }
        b.rect(-0.15, -0.12, spec.w + 0.3, 0.24).fill(COLORS.felt);
    }

    // ----- 曲子模式：亮的鍵、落下的音符 -----
    const litLabel = new Text({ text: '', style: new TextStyle({ fontFamily: ui.FONT, fontWeight: '700', fontSize: 40, fill: COLORS.labelC }) });
    litLabel.label = 'LitLabel';
    litLabel.anchor.set(0.5, 1);
    litLabel.visible = false;
    labelLayer.addChild(litLabel);
    let litKey = '', fallKey = '';
    /** 亮的鍵：整個鍵換顏色、寫上音名。手指正按著的鍵是黃的，不蓋過去。 */
    function drawLit() {
        const lit = songs.lit(), held = lit && holders.has(lit.midi);
        const key = lit && !held ? [lit.midi, lit.kind, bar.mode, fit.scale, fit.y].join() : '';
        if (key === litKey) return;
        litKey = key;
        litWhite.visible = litBlack.visible = litLabel.visible = false;
        labels.forEach(t => { t.alpha = 1; });
        const k = key && keys.filter(x => x.midi === lit.midi)[0];
        if (!k) return;
        const g = k.black ? litBlack : litWhite, flash = lit.kind === 'flash', gap = k.black ? 0 : 0.05;
        g.clear();
        g.roundRect(k.x + gap / 2, 0, k.w - gap, k.h, k.black ? 0.1 : 0.14).fill(k.black ? (flash ? SONG_COLORS.blackFlash : SONG_COLORS.black) : (flash ? SONG_COLORS.whiteFlash : SONG_COLORS.white));
        g.visible = true;
        litLabel.text = noteName(k.midi, bar.mode);
        litLabel.style.fontSize = Math.round((k.black ? 0.34 : 0.56) * fit.scale);
        litLabel.position.set(fit.x + (k.x + k.w / 2) * fit.scale, fit.y + (k.h - 0.18) * fit.scale);
        litLabel.visible = true;
        if (!k.black) labels[windowOf(start).whites.indexOf(k.midi)].alpha = 0;       // 下緣原本的小字讓給大的
    }
    function drawFall() {
        const key = songs.play.beat + '|' + songs.play.index + '|' + songs.play.listening;
        if (key === fallKey) return;
        fallKey = key;
        const unit = (lane.line - lane.top) / SONG.span, list = songs.play.falling(SONG.span);
        list.forEach((n, i) => {
            let g = bars[i];
            if (!g) {
                g = bars[i] = new Graphics();
                g.label = 'Bar';
                barsLayer.addChild(g);
            }
            const k = keys.filter(x => x.midi === n.midi)[0], pad = k.black ? 0 : SONG.inset;
            const h = Math.max(6, (n.to - n.from) * unit - 5), w = (k.w - pad * 2) * fit.scale;     // 留 5 的縫：同一個音連著時看得出是兩個
            g.clear();
            g.roundRect(0, 0, w, h, Math.min(12, h / 2)).fill(k.black ? SONG_COLORS.black : SONG_COLORS.white);
            g.position.set(fit.x + (k.x + pad) * fit.scale, lane.line - n.from * unit - h);
            g.visible = true;
        });
        for (let i = list.length; i < bars.length; i++) bars[i].visible = false;
    }
    function relabel() {
        const mode = bar.mode, whites = windowOf(start).whites, ww = spec.w / whites.length;
        const size = Math.max(10, Math.round(0.4 * fit.scale));
        whites.forEach((m, i) => {
            let t = labels[i];
            if (!t) {
                t = new Text({ text: '', style: new TextStyle({ fontFamily: ui.FONT, fontWeight: '700', fontSize: size, fill: COLORS.label }) });
                t.anchor.set(0.5, 1);
                labelLayer.addChild(t);
                labels.push(t);
            }
            const isC = m % 12 === 0;
            t.text = noteName(m, mode, isC);
            t.style.fontSize = size;
            t.style.fill = isC ? COLORS.labelC : COLORS.label;
            t.position.set(fit.x + (i + 0.5) * ww * fit.scale, fit.y + (spec.keysH - 0.2) * fit.scale);
            t.visible = true;
        });
        for (let i = whites.length; i < labels.length; i++) labels[i].visible = false;
        relabelKeys(whites, ww);
    }
    /** 鍵盤字母（白鍵在黑鍵下緣下面一點、黑鍵在黑鍵下端）：沒用過鍵盤就一個都不建。 */
    const keyHints = [];        // { t, code }
    function relabelKeys(whites, ww) {
        for (const h of keyHints) h.t.visible = false;
        if (!kb.seen) return;
        let n = 0;
        const put = (code, x, y, size, color) => {
            let h = keyHints[n];
            if (!h) {
                const t = new Text({ text: '', style: new TextStyle({ fontFamily: ui.FONT, fontWeight: '700', fontSize: size, fill: color }) });
                t.anchor.set(0.5, 0.5);
                labelLayer.addChild(t);
                h = { t, code: '' };
                keyHints.push(h);
            }
            n++;
            h.code = code;
            h.t.text = keyLabel(code);
            h.t.style.fontSize = size;
            h.t.style.fill = color;
            h.t.position.set(fit.x + x * fit.scale, fit.y + y * fit.scale);
            h.t.visible = true;
        };
        const kh = spec.keysH, blackH = kh * PIANO.blackLen;
        const wSize = Math.max(9, Math.round(KEY_HINT.white * fit.scale)), bSize = Math.max(9, Math.round(KEY_HINT.black * fit.scale));
        whites.forEach((m, i) => {
            if (i < PIANO_WHITE_CODES.length) put(PIANO_WHITE_CODES[i], (i + 0.5) * ww, blackH + KEY_HINT.whiteGap, wSize, COLORS.hint);
            if (i + 1 < whites.length && whites[i + 1] - whites[i] === 2 && i < PIANO_GAP_CODES.length) put(PIANO_GAP_CODES[i], (i + 1) * ww, blackH - KEY_HINT.blackGap, bSize, COLORS.hintBlack);
        });
    }
    function drawStrip() {
        const g = stripG, w = strip._w, h = strip._h;
        g.clear();
        if (!(w > 0)) return;
        const x0 = strip.rectLeft + STRIP_PAD, y0 = strip.rectTop + STRIP_PAD * 0.7, iw = w - STRIP_PAD * 2, ih = h - STRIP_PAD * 1.4;
        const n = WHITES.length, ww = iw / n;
        g.rect(x0, y0, iw, ih).fill(COLORS.white);
        for (let i = 1; i < n; i++) g.rect(x0 + i * ww - 0.5, y0, 1, ih).fill(COLORS.whiteEdge);
        for (let i = 0; i < n - 1; i++) if (isBlack(WHITES[i] + 1)) g.rect(x0 + (i + 1) * ww - ww * 0.3, y0, ww * 0.6, ih * 0.6).fill(COLORS.black);
        const r = stripRange(start);
        g.rect(x0 + r.from * iw, y0 - 3, (r.to - r.from) * iw, ih + 6).fill({ color: T.yellow, alpha: 0.35 }).stroke({ color: T.yellow, width: 4 });
        const c4 = whiteIndex(60);
        g.circle(x0 + (c4 + 0.5) * ww, y0 + ih * 0.82, Math.max(2, ww * 0.25)).fill(T.coral);       // 中央 C 的小點
        octDown.setDisabled(shiftWindow(start, -1) === start);
        octUp.setDisabled(shiftWindow(start, 1) === start);
    }
    function pressedLine() {
        const list = heldMidis();
        return list.length ? '正在按：' + list.map(m => noteName(m, bar.mode, true)).join('  ') : '正在按：—';
    }
    screen.onUpdate(() => {
        if (songs.active) {
            songs.tick();
            if (songs.active) { drawLit(); drawFall(); }
        }
        if (!dirty) return;
        dirty = false;
        drawKeys();
        pressedText.setText(pressedLine());
    });

    // ----- 開、關 -----
    screen.onEnable(() => {
        bus = openBus();
        voice = bus.ctx ? createVoice('piano', bus.ctx, bus.input) : null;
        if (voice) lastVoice = voice;
        holders.clear();
        pad.start();
        kb.start();
        relabel();
        drawStrip();
        dirty = true;
        songs.open();
    });
    screen.onDisable(() => {
        songs.leave();
        pad.stop();
        kb.stop();
        holders.clear();
        if (voice) { voice.allOff(true); voice.dispose(); }
        voice = null;
        if (bus) bus.close();
        bus = null;
        if (bar.helpSheet.open) bar.helpSheet.hide();
    });
    screen.open = arg => { dirty = true; from = (arg && arg.from) || null; };

    // ----- 版面檢查 -----
    function worldBox(node) {
        const r = node.rect, a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    }
    function keysBox() {
        ui.flushLayout();
        const a = keysLayer.toGlobal({ x: 0, y: 0 }), b = keysLayer.toGlobal({ x: spec.w, y: spec.keysH });
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    }
    /** 曲子模式：落下音符那一塊（上緣到琴鍵）。 */
    function fallBox() {
        const a = board.toGlobal({ x: lane.x, y: lane.top }), c = board.toGlobal({ x: lane.x + lane.w, y: fit.y });
        return { x0: Math.min(a.x, c.x), y0: Math.min(a.y, c.y), x1: Math.max(a.x, c.x), y1: Math.max(a.y, c.y) };      // 直拿時根轉了 90°，左右會顛倒
    }
    /** 給擺設測試模式的標籤（boot.js）：琴鍵和落下那一塊不是 Pixi 的鈕，也不能壓；選曲面板、說明開著時工具列整條在面板底下，不用讓（彈完面板比較小，蓋不到）。 */
    screen.tagHints = () => ({ blocks: songs.active ? [keysBox(), fallBox()] : [keysBox()], skip: (helpOpen() || songs.debug.pickerOpen) && songs.tools ? [songs.tools] : [] });
    const overlap = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
    function layout() {
        const problems = [], boxes = {};
        const s = worldBox(screen);
        const inside = b => b.x0 >= s.x0 - 1 && b.y0 >= s.y0 - 1 && b.x1 <= s.x1 + 1 && b.y1 <= s.y1 + 1;
        const shown = Object.assign({}, buttons, songs.buttons);
        if (songs.active) for (const name of ['OctDown', 'OctUp', 'Strip']) delete shown[name];
        for (const name of Object.keys(shown)) {
            const b = worldBox(shown[name]);
            boxes[name] = b;
            if (!inside(b)) problems.push(name + ' 超出畫面');
            if (b.x1 - b.x0 < 20 || b.y1 - b.y0 < 20) problems.push(name + ' 太小');
        }
        const names = Object.keys(boxes);
        for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
            if (overlap(boxes[names[i]], boxes[names[j]])) problems.push(names[i] + ' 和 ' + names[j] + ' 疊在一起');
        }
        const k = keysBox();
        boxes.Keys = k;
        if (!inside(k)) problems.push('琴鍵超出畫面');
        for (const name of names) if (overlap(k, boxes[name])) problems.push('琴鍵壓到 ' + name);
        const p = worldBox(pressedText);
        if (!songs.active && overlap(k, p)) problems.push('琴鍵壓到「正在按」那一行');
        const whiteDesign = fit.scale * spec.w / PIANO.whites;
        if (whiteDesign < MIN_WHITE) problems.push('白鍵寬 ' + whiteDesign.toFixed(1) + ' 設計單位（要 ≥ ' + MIN_WHITE + '）');
        // 琴鍵的下緣要在最下面 4% 上面（world 的 y 往下）
        const deadTop = s.y1 - (s.y1 - s.y0) * BOTTOM_DEAD;
        if (k.y1 > deadTop + 0.5) problems.push('琴鍵伸進最下面 4%');
        if (bar.helpSheet.open && !inside(worldBox(bar.helpSheet.panel))) problems.push('說明面板超出畫面');
        if (songs.active) {
            const f = boxes.Fall = fallBox();
            if (!inside(f)) problems.push('落下區超出畫面');
            if (f.y1 - f.y0 < (s.y1 - s.y0) * 0.25) problems.push('落下區太矮');
            for (const name of names) if (overlap(f, boxes[name])) problems.push('落下區壓到 ' + name);
        }
        if (mute.visible) for (const name of names) if (overlap(worldBox(mute), boxes[name])) problems.push('靜音那一行壓到 ' + name);
        problems.push.apply(problems, songs.problems());
        // 鍵盤字母：在自己那個鍵裡、不碰白鍵下緣的音名、不出畫面
        const textBox = t => { const b = t.getBounds(); return { x0: b.minX, y0: b.minY, x1: b.maxX, y1: b.maxY }; };
        const nameBoxes = labels.filter(t => t.visible).map(textBox);
        for (const h of keyHints) {
            if (!h.t.visible) continue;
            const b = textBox(h.t);
            if (!inside(b)) problems.push('鍵盤字母 ' + h.t.text + ' 超出畫面');
            if (b.x1 > k.x1 + 1 || b.x0 < k.x0 - 1 || b.y1 > k.y1 + 1) problems.push('鍵盤字母 ' + h.t.text + ' 超出琴鍵');
            if (nameBoxes.some(nb => overlap(nb, b))) problems.push('鍵盤字母 ' + h.t.text + ' 壓到音名');
            const midi = kbMap[h.code], kk = keys.filter(x => x.midi === midi)[0];
            if (kk) {
                const a = keysLayer.toGlobal({ x: kk.x, y: 0 }), c = keysLayer.toGlobal({ x: kk.x + kk.w, y: kk.h });
                if (b.x0 < a.x - 1 || b.x1 > c.x + 1 || b.y1 > c.y + 1) problems.push('鍵盤字母 ' + h.t.text + ' 超出自己的鍵');
                if (!kk.black) {
                    const blackBottom = keysLayer.toGlobal({ x: 0, y: spec.keysH * PIANO.blackLen }).y;
                    if (b.y0 < blackBottom - 0.5) problems.push('鍵盤字母 ' + h.t.text + ' 被黑鍵蓋到');
                }
            }
        }
        return { problems, boxes, whiteWidth: whiteDesign, scale: fit.scale };
    }

    // ----- 除錯介面 -----
    const center = node => node.toWorld(0, 0);
    screen.game = {
        get state() {
            const win = windowOf(start), mode = bar.mode;
            const down = [];
            pad.fingers.forEach(f => down.push({ id: f.id, type: f.type, slot: f.zone, midi: f.data.midi === undefined ? null : f.data.midi,
                name: f.data.midi === null || f.data.midi === undefined ? null : noteName(f.data.midi, mode, true) }));
            return {
                down: down.filter(d => d.midi !== null),
                fingers: down,
                held: heldMidis(),
                window: { start: win.start, end: win.end, whites: win.whites.length, from: noteName(win.start, mode, true), to: noteName(win.end, mode, true) },
                names: mode, mode: songs.active ? 'song' : 'free',
                labels: labels.filter(t => t.visible).map(t => t.text),
                pressedText: pressedLine(),
                attacks: counts.attacks, releases: counts.releases,
                helpOpen: helpOpen(), muted: isMuted(), muteShown: mute.visible,
                pixiTaps, lastTap,
                listening: pad.listening, pad: pad.stats,
                keys: kb.held, keyboard: { listening: kb.listening, seen: kb.seen, stats: kb.stats },
                keyHints: keyHints.filter(h => h.t.visible).map(h => h.t.text)
            };
        },
        get voice() {
            const v = voice || lastVoice;
            return { info: v ? v.info : { voices: 0, peak: 0, stolen: 0, attacks: 0, lastFreq: 0, tone: false, air: 0 }, live: !!voice };
        },
        get bus() { return bus; },
        /** 這個音的鍵在畫面上的中心（畫面座標）；不在現在的範圍裡回 null。 */
        keyCenter(midi) {
            const c = boardKeyCenter(keys, midi);
            if (!c) return null;
            ui.flushLayout();
            const g = keysLayer.toGlobal(c);
            return { x: g.x, y: g.y };
        },
        /** 曲子模式（songui.js 最下面）：list、song、part、index／total、tempo、hint、listening、lit、pickerOpen、overOpen、press(鈕名)、center(鈕名)。 */
        songs: songs.debug,
        /** 鈕的中心：Back、Names、Help、OctDown、OctUp、Strip、HelpClose；曲子模式的鈕（Pick、Free、Start…）也可以。 */
        buttonCenter(name) {
            if (name === 'HelpClose') { const c = bar.helpSheet.panel.nodes.filter(n => n.label === 'Close')[0]; return c ? center(c) : null; }
            const b = buttons[name];
            return b ? center(b) : songs.debug.center(name);
        },
        /** 縮圖上某一個白鍵的位置（畫面座標）。 */
        stripCenter(midi) {
            const i = whiteIndex(midi);
            if (i < 0) return null;
            const r = strip.rect, x = r.xMin + STRIP_PAD + (i + 0.5) * (r.width - STRIP_PAD * 2) / WHITES.length;
            return strip.toWorld(x, 0);
        },
        setStart,
        get start() { return start; },
        press(id, x, y) { const f = pad.press(id, x, y); return f ? f.zone : null; },
        move(id, x, y) { const f = pad.move(id, x, y); return f ? f.zone : null; },
        release(id) { return !!pad.release(id); },
        cancel() { return pad.cancel(); },
        releaseAll() { return pad.releaseAll('manual'); },
        /** 鍵盤對照（現在這個範圍）：notes＝{ code: { midi, name } }、octave＝方向鍵。 */
        get keymap() {
            const notes = {};
            for (const code in kbMap) notes[code] = { midi: kbMap[code], name: noteName(kbMap[code], bar.mode, true), label: keyLabel(code) };
            return { notes, octave: Object.assign({}, PIANO_OCTAVE_CODES) };
        },
        /** 模擬一個鍵（event.code），走跟真鍵盤同一條路。 */
        key(code, down) { return kb.key(code, !!down); },
        layout
    };
    return screen;
}
