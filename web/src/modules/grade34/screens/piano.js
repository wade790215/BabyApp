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
// 除錯：__g34.screens.piano.game（寫在最下面）。
import * as ui from '../../../core/ui.js';
import { Container, Graphics, Text, TextStyle } from '../../../../vendor/pixi.min.mjs';
import { T, background, button } from '../theme.js';
import { openBus, instrumentBar, muteLine, isMuted } from './instrumentui.js';
import { createVoice } from '../music/synth.js';
import { createTouchpad } from '../music/touchpad.js';
import { noteName } from '../music/notes.js';
import {
    PIANO, PIANO_BOARD, WHITES, BOTTOM_DEAD, fitBoard, pianoKeys, keyAt, keyCenter as boardKeyCenter,
    windowOf, shiftWindow, jumpWindow, stripMidiAt, stripRange, whiteIndex, isBlack
} from '../music/layouts.js';

const PRESS_VEL = 1;            // 按下去的力道
const SLIDE_VEL = 0.8;          // 滑進來的力道（規格 2.2）
const MIN_WHITE = 80;           // 白鍵最窄（設計單位；規格第 4 節 S3：1024×768 下）
const COLORS = {
    frame: 0x7A5233, felt: 0x8E2F3C,
    white: 0xFFF8EC, whiteDown: 0xFFD166, whiteEdge: 0xC9BFAE,
    black: 0x23273A, blackDown: 0xE0A82E,
    label: 0x6B7390, labelC: 0x2A3760
};

export function create(parent, nav) {
    const screen = ui.screen('G34Piano', parent);
    background(screen);
    // ----- 狀態（放最前面：建版面時 layoutFn 就會用到） -----
    let start = PIANO.defaultStart, keys = pianoKeys(start), slotMidi = {}, midiSlot = {};
    let voice = null, lastVoice = null, bus = null, dirty = true;
    const helpOpen = () => bar.helpSheet.open;      // 說明面板開著的時候不收琴鍵（手指在暗底上）
    const holders = new Map();      // midi → 幾根手指按著（同一個鍵只起音一次）
    const counts = { attacks: 0, releases: 0 };

    const buttons = {};
    let pixiTaps = 0;
    const tapped = name => { pixiTaps++; lastTap = name; };
    let lastTap = '';

    const bar = instrumentBar(screen, {
        onBack: () => nav.show('camp'), caption: '鋼琴', kind: 'piano',
        onNames: () => { relabel(); dirty = true; },
        onHelp: open => { if (open) pad.releaseAll('manual'); },      // 說明面板蓋住琴鍵：按著的先放開
        onTap: tapped
    });
    Object.assign(buttons, bar.buttons);

    // ----- 正在按、靜音 -----
    const pressedText = ui.text('Pressed', screen, '', 34, T.ink, { bestFit: [14, 34], align: 'left' });
    ui.anchor(pressedText, [0.01, 0.865], [0.55, 0.915]);
    const mute = muteLine(screen, [0.56, 0.86], [0.99, 0.92]);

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
    ui.anchor(board, [0.01, 0], [0.99, 0.75]);
    const keysLayer = new Container();      // 板子公分（scale＝設計單位／公分）
    const keysG = new Graphics();
    keysLayer.addChild(keysG);
    const labelLayer = new Container();     // 不縮放（字才不糊），位置照 fit 算
    board.addChild(keysLayer);
    board.addChild(labelLayer);
    const labels = [];
    let fit = { scale: 1, x: 0, y: 0, w: 0, h: 0 };
    board.layoutFn = n => {
        fit = fitBoard(PIANO_BOARD, { x: n.rectLeft, y: n.rectTop, w: n._w, h: n._h });
        keysLayer.position.set(fit.x, fit.y);
        keysLayer.scale.set(fit.scale);
        relabel();
        dirty = true;
    };

    function rebuildSlots() {
        keys = pianoKeys(start);
        const whites = windowOf(start).whites;
        slotMidi = {}; midiSlot = {};
        for (const k of keys) {
            const slot = k.black ? 'b' + whites.indexOf(k.midi - 1) : 'w' + whites.indexOf(k.midi);
            slotMidi[slot] = k.midi;
            midiSlot[k.midi] = slot;
        }
    }
    rebuildSlots();

    function setStart(s) {
        if (s === start) { dirty = true; return; }
        start = s;
        rebuildSlots();       // 按著的手指記的是位置（slot）和按下去時的音，所以不斷、不重起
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
            if (helpOpen() || !screen.activeInHierarchy) return false;
            if (inBottom(g)) return false;
            return b.x >= 0 && b.x <= PIANO_BOARD.w && b.y >= 0 && b.y <= PIANO_BOARD.keysH;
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
            dirty = true;                                                     // 畫面下一幀才改
        },
        onLeave(f) {
            const midi = f.data.midi;
            f.data.midi = null;
            if (midi !== null && midi !== undefined) dropNote(midi);
            dirty = true;
        },
        onAllOff() {
            holders.clear();
            if (voice) voice.allOff(true);
            dirty = true;
        }
    });

    // ----- 畫 -----
    function heldSlots() {
        const set = {};
        pad.fingers.forEach(f => { if (f.zone !== null && f.zone !== undefined) set[f.zone] = true; });
        return set;
    }
    function heldMidis() {
        const list = [];
        holders.forEach((n, m) => list.push(m));
        return list.sort((a, b) => a - b);
    }
    function drawKeys() {
        const held = heldSlots(), g = keysG, kh = PIANO_BOARD.keysH, gap = 0.05;
        g.clear();
        g.roundRect(-0.15, kh - 0.3, PIANO_BOARD.w + 0.3, PIANO_BOARD.h - kh + 0.3, 0.25).fill(COLORS.frame);
        for (const k of keys) {
            if (k.black) continue;
            const down = held[midiSlot[k.midi]];
            g.roundRect(k.x + gap / 2, 0, k.w - gap, kh, 0.14).fill(down ? COLORS.whiteDown : COLORS.white).stroke({ color: COLORS.whiteEdge, width: 0.03 });
        }
        for (const k of keys) {
            if (!k.black) continue;
            const down = held[midiSlot[k.midi]];
            g.roundRect(k.x, 0, k.w, k.h, 0.1).fill(down ? COLORS.blackDown : COLORS.black);
        }
        g.rect(-0.15, -0.12, PIANO_BOARD.w + 0.3, 0.24).fill(COLORS.felt);
    }
    function relabel() {
        const mode = bar.mode, whites = windowOf(start).whites, ww = PIANO_BOARD.w / whites.length;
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
            t.position.set(fit.x + (i + 0.5) * ww * fit.scale, fit.y + (PIANO_BOARD.keysH - 0.2) * fit.scale);
            t.visible = true;
        });
        for (let i = whites.length; i < labels.length; i++) labels[i].visible = false;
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
        relabel();
        drawStrip();
        dirty = true;
    });
    screen.onDisable(() => {
        pad.stop();
        holders.clear();
        if (voice) { voice.allOff(true); voice.dispose(); }
        voice = null;
        if (bus) bus.close();
        bus = null;
        if (bar.helpSheet.open) bar.helpSheet.hide();
    });
    screen.open = () => { dirty = true; };

    // ----- 版面檢查 -----
    function worldBox(node) {
        const r = node.rect, a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    }
    function keysBox() {
        ui.flushLayout();
        const a = keysLayer.toGlobal({ x: 0, y: 0 }), b = keysLayer.toGlobal({ x: PIANO_BOARD.w, y: PIANO_BOARD.keysH });
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    }
    const overlap = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
    function layout() {
        const problems = [], boxes = {};
        const s = worldBox(screen);
        const inside = b => b.x0 >= s.x0 - 1 && b.y0 >= s.y0 - 1 && b.x1 <= s.x1 + 1 && b.y1 <= s.y1 + 1;
        for (const name of Object.keys(buttons)) {
            const b = worldBox(buttons[name]);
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
        if (overlap(k, p)) problems.push('琴鍵壓到「正在按」那一行');
        const whiteDesign = fit.scale * PIANO_BOARD.w / PIANO.whites;
        if (whiteDesign < MIN_WHITE) problems.push('白鍵寬 ' + whiteDesign.toFixed(1) + ' 設計單位（要 ≥ ' + MIN_WHITE + '）');
        // 琴鍵的下緣要在最下面 4% 上面（world 的 y 往下）
        const deadTop = s.y1 - (s.y1 - s.y0) * BOTTOM_DEAD;
        if (k.y1 > deadTop + 0.5) problems.push('琴鍵伸進最下面 4%');
        if (bar.helpSheet.open && !inside(worldBox(bar.helpSheet.panel))) problems.push('說明面板超出畫面');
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
                names: mode,
                labels: labels.filter(t => t.visible).map(t => t.text),
                pressedText: pressedLine(),
                attacks: counts.attacks, releases: counts.releases,
                helpOpen: helpOpen(), muted: isMuted(), muteShown: mute.visible,
                pixiTaps, lastTap,
                listening: pad.listening, pad: pad.stats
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
        /** 鈕的中心：Back、Names、Help、OctDown、OctUp、Strip、HelpClose。 */
        buttonCenter(name) {
            if (name === 'HelpClose') { const c = bar.helpSheet.panel.nodes.filter(n => n.label === 'Close')[0]; return c ? center(c) : null; }
            const b = buttons[name];
            return b ? center(b) : null;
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
        layout
    };
    return screen;
}
