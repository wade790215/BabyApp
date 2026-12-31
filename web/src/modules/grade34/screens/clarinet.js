// 營地樂器 S4：單簧管（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md 2.2、2.3、2.4、2.5、2.7、S4）。
// 現在只有網址 ?show=clarinet 進得去（營地的入口是 S5）；「‹ 返回」回營地。
//   上方列：‹ 返回、標題、（靜音時的小字）、音名切換（C D E／Do Re Mi）、「？」說明
//   板子（直式 14.4×18 公分、等比縮放置中；2026-12-30 取代橫式攤平）：照 music/layouts.js 畫管身（喇叭口在上、吹嘴在下）、7 孔＋17 鍵、
//   左拇指斜長條（T／T＋R／R 三段，在管子左邊）、右拇指「出聲」（在右邊），左上角是譜上的音（大字）和實際音高（小字，−2 半音）、
//   認不得時的提示，旁邊是直的五線譜。座標全部來自 layouts.js（觸控區、管身、字、手指字、五線譜），這裡沒有另一份。
// 方向：畫面上的東西都掛在 Frame 底下。觸控裝置直拿時 core 會把整個根轉 +90°（畫面座標永遠是橫的），Frame 再轉回來（setRot(90)），
//   所以在裝置上看是正的、返回鈕在裝置上緣。Frame 高 ≥ 寬＝直式（正常）；橫的（桌機視窗、平板橫拿）＝板子縮小置中，觸控和鍵盤照常，
//   觸控裝置上板子左邊多一行「轉成直的」。每一幀看方向和大小變了沒（4:3 的 iPad 橫轉直時根的大小一樣、不會觸發版面），變了就重擺並全部放開。
// 手指走 music/touchpad.js（DOM pointer 事件），板子上的東西只負責畫、不接 Pixi 的點擊；上面那幾顆鈕照舊是 Pixi 的點擊。
// 流程：手指一變 → music/settle.js（等手指到齊；時間到了沒是每一幀和 setTimeout 兩條路一起看）→ clarinetdata 的 fingeringOf → 認得：起音 noteOn／同一口氣內換音 glide；
//       認不得：只有很小聲的氣聲（air），畫面寫「最接近：○○（多按了 …）」；沒按出聲＝沒聲音，但畫面照樣寫現在這個按法是什麼音。先出聲再改畫面。
// 電腦鍵盤（給大人測試，music/keyboard.js）：照手指對（F D S＝左手三孔、J K L＝右手三孔、C／V＝左拇指孔／高音鍵、空白鍵＝出聲…，表在 keyboard.js 的 CLARINET_KEYMAP），
//       按下去跟手指加進同一份 holders → settle → 查表，鍵盤和手指可以混用。第一次按了有對應的鍵，孔和鍵上才出現鍵盤字母。
// 六個孔旁邊（孔的外側）永遠寫著用哪根手指（食／中／無名；字和位置在 layouts.js 的 CLARINET_FINGERS）。
// 除錯：__g34.screens.clarinet.game（寫在最下面）。
import * as ui from '../../../core/ui.js';
import { Container, Graphics, Text, TextStyle } from '../../../../vendor/pixi.min.mjs';
import { T, background } from '../theme.js';
import { openBus, instrumentBar, muteLine, isMuted } from './instrumentui.js';
import { createVoice } from '../music/synth.js';
import { createTouchpad } from '../music/touchpad.js';
import { createKeyboard, CLARINET_KEYMAP, keyLabel, codeOf } from '../music/keyboard.js';
import { createSettle, QUIET_MS, MAX_MS } from '../music/settle.js';
import { noteName, writtenToSounding, pitchClass, octaveOf } from '../music/notes.js';
import { KEYS, toMask, idsOf, fingeringOf, nearest, diffText } from '../music/clarinetdata.js';
import {
    CLARINET_BOARD, CLARINET_LABEL, CLARINET_STAFF, CLARINET_ZONES, CLARINET_FINGERS, CLARINET_BODY, CLARINET_CAPTIONS, FINGER_SIZE,
    BOTTOM_DEAD, fitBoard, zoneAt, zoneBounds, zoneContains, zoneDistance, segmentCenter, zoneCenter as boardZoneCenter
} from '../music/layouts.js';

// ───── 多指、等待、發聲的參數（實機沒試過，都是起始值；改這裡就好） ─────
const QUERY = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const numParam = (name, fallback) => { const v = QUERY ? parseFloat(QUERY.get(name)) : NaN; return isFinite(v) && v >= 0 ? v : fallback; };
/** 等手指到齊：最後一次變化後安靜幾毫秒才換音（規格 D6 起始 40；網址 ?settle=25 這一次換別的值）。 */
const SETTLE_QUIET = numParam('settle', QUIET_MS);
/** 從第一次變化起最多等幾毫秒（起始 90；?settlemax= 換）。 */
const SETTLE_MAX = Math.max(SETTLE_QUIET, numParam('settlemax', MAX_MS));
// 畫面卡住時（主執行緒忙，手指事件排在佇列裡還沒輪到）不要搶先換音：等手指的時間照「事件自己的時間」算，剛卡過就多等一下讓排隊的事件先進來。
/** 事件時間比現在早超過這麼多毫秒，就當成它跟 performance.now() 不是同一種時鐘，退回用現在的時間（舊版 Safari 的 timeStamp 可能從 1970 年算起）。 */
const LAG_MAX = 1000;
/** 事件時間比現在還晚，這麼多毫秒以內當成取整數的誤差（算 0）；再多就是時鐘不一樣。 */
const LAG_SLOP = 2;
/** 距上一次每幀更新超過這麼多毫秒＝剛卡過（60 幀是 17、30 幀是 33，平常不會到）。 */
const STALL_GAP = 40;
/** 剛卡過而時間到了：先不換，至少再等這麼多毫秒、下一幀再看。 */
const STALL_HOLD = 12;
/** 同一串變化最多這樣多等幾次（所以最多大約多等兩幀；沒有幀的時候靠計時器，一樣會換）。 */
const STALL_TIMES = 2;
const BREATH_VEL = 1;               // 出聲的力道（沒有力道感應）
const AIR_LEVEL = 1;                // 認不得的指法：氣聲的大小（合成器裡再乘 0.06）
/** 按著孔或鍵的手指能不能滑進「出聲」：不行（只有從出聲開始的手指算在吹；規格 2.2「每根手指一開始落在哪一區就屬於哪一區」）。 */
const SLIDE_INTO_BLOW = false;
const SETTLE_LOG = 30;              // 除錯：記最近幾次換音
const MIN_SCALE = 60;               // 板子 1 公分最少幾個設計單位（1600×900 約 65、1024×768 約 70）
const MIN_CM = { hole: 1.6, pinky: 1.0, side: 0.75 };      // 最小尺寸（板子公分，跟 S2 的檢查同一套；只在直式查）
/** 板子在 Frame 裡的區域（錨點；上方列在它上面 0.925～0.99）。 */
const BOARD_MIN = [0.01, 0], BOARD_MAX = [0.99, 0.915];
/** 橫的時候板子左邊那一行（只有觸控裝置）。 */
const TURN_NOTE = '把平板轉成直的、平放在桌上，比較好按';

const COLORS = {
    board: 0x223055, tube: 0x2B211E, tubeEdge: 0x4A3A33, barrel: 0x5A463D, ring: 0xC9CED6,
    hole: 0x120D0B, key: 0xC9CED6, keyDark: 0x8D95A3, down: T.yellow,
    left: T.sky, right: T.coral, blow: T.mint, blowDown: T.yellow,
    staff: 0xA9B4D6, note: 0xFFFFFF,
    hint: 0xFFE9A8, hintDown: 0x2A3760          // 鍵盤字母（孔是黑的：淡黃；按下去變黃：深藍）
};
/** 鍵盤字母的大小（板子公分）：孔的字在孔正中間、鍵的字在左上角、長條的字在每一段靠下、出聲的字在「出聲」上面。 */
const KEY_HINT = { hole: 0.4, key: 0.2, inset: 0.06, thumb: 0.18, thumbOffset: 0.37, blow: 0.24, blowOffset: 0.7 };
const HAND = {};
KEYS.forEach(k => { HAND[k.id] = k.hand; });
HAND.THUMB = 'L'; HAND.BLOW = 'R';
const ZONE = {};
CLARINET_ZONES.forEach(z => { ZONE[z.id] = z; });
const THUMB_ZONE = ZONE.THUMB, BLOW_ZONE = ZONE.BLOW;
const ZONES_NO_BLOW = CLARINET_ZONES.filter(z => z.id !== 'BLOW');
const SEG_NAMES = THUMB_ZONE.segments.map(s => s.name);          // 長條自己座標由下往上 T、T+REG、REG（直式畫面上是由上往下）
const PINKY_LEFT = { P_E: 'LP_E', P_F: 'LP_F', P_FS: 'LP_FS' };
const PINKY_RIGHT = { P_E: 'RP_E', P_F: 'RP_F', P_FS: 'RP_FS' };
// 五線譜：固定拼法（跟 notes.js 一樣）每個音在第幾個字母、要不要寫升降
const LETTER_STEP = [0, 0, 1, 2, 2, 3, 3, 4, 4, 5, 6, 6];
const ACCIDENTAL = ['', '♯', '', '♭', '', '', '♯', '', '♯', '', '♭', ''];
const STAFF_LOW = 23, STAFF_HIGH = 46, STAFF_BOTTOM = 30;        // E3、G6、第一線 E4（以 C0＝0 的白鍵步數）
const K = 100;                      // 畫圖的座標是公分的幾倍（見 ink）
/** 斜的字照長條的角度轉，但超過 90° 就轉 angle − 180（不要倒著寫）。回弧度。 */
const uprightAngle = deg => { let d = deg; while (d > 90) d -= 180; while (d < -90) d += 180; return d * Math.PI / 180; };
/** 用公分下筆、實際畫在 K 倍座標的筆（只包這支檔用到的幾個方法）。 */
function pen(g) {
    const w = {
        clear: () => { g.clear(); return w; },
        circle: (x, y, r) => { g.circle(x * K, y * K, r * K); return w; },
        ellipse: (x, y, rx, ry) => { g.ellipse(x * K, y * K, rx * K, ry * K); return w; },
        rect: (x, y, ww, h) => { g.rect(x * K, y * K, ww * K, h * K); return w; },
        roundRect: (x, y, ww, h, r) => { g.roundRect(x * K, y * K, ww * K, h * K, r * K); return w; },
        poly: pts => { g.poly(pts.map(v => v * K)); return w; },
        fill: c => { g.fill(c); return w; },
        stroke: o => { g.stroke(Object.assign({}, o, { width: o.width * K })); return w; }
    };
    return w;
}
const stepOf = midi => octaveOf(midi) * 7 + LETTER_STEP[pitchClass(midi)];

/** 觸控層的區名 → 這一區等於按了哪些鍵（長條是 'THUMB:0'～'THUMB:2'）。 */
function zoneKeys(name) {
    if (name === 'BLOW') return [];
    if (name.indexOf('THUMB:') === 0) return THUMB_ZONE.segments[+name.slice(6)].keys;
    return ZONE[name] ? ZONE[name].keys : [];
}
const baseZone = name => (name ? (name.indexOf('THUMB:') === 0 ? 'THUMB' : name) : null);

export function create(parent, nav) {
    const screen = ui.screen('G34Clarinet', parent);
    background(screen);
    // 畫面上所有的東西都掛在 Frame 底下（背景照舊鋪在 screen）；Frame 的大小和轉角在 reframe() 裡定
    const frame = ui.child('Frame', screen);
    ui.size(frame, 1600, 900);
    let shape = { turned: null, w: -1, h: -1 };        // 上一次擺 Frame 時的方向和 screen 大小
    let mode = 'portrait';                              // 'portrait'＝直式、'landscape'＝橫的（縮小置中）

    // ----- 狀態 -----
    let voice = null, lastVoice = null, bus = null, dirty = true, timer = null;
    const holders = {};             // 鍵名 → 幾根手指按著（同一個控制兩根手指只算一次）
    let blowCount = 0;              // 幾根手指在出聲上
    let mask = 0;                   // 現在手指的樣子（24 位元）
    let tone = false;               // 現在發的是有音高的聲音（不是只有氣聲）
    let soundingMidi = null;        // 正在響的譜上的音（只有氣聲時 null）
    const counts = { attacks: 0, glides: 0, airs: 0, stops: 0 };
    const log = [];                 // 最近幾次 settle 的事件
    let settle = createSettle({ quiet: SETTLE_QUIET, max: SETTLE_MAX, initial: 0 });
    let pixiTaps = 0, lastTap = '';
    const tapped = name => { pixiTaps++; lastTap = name; };
    const buttons = {};

    let from = null;            // 從營地的哪一件樂器進來的：返回時帶回去，營地才知道要站回哪裡
    const bar = instrumentBar(frame, {
        onBack: () => (from ? nav.show('camp', { from }) : nav.show('camp')), caption: '單簧管', kind: 'clarinet',
        onNames: () => { dirty = true; relabel(); },
        onHelp: open => { if (open) pad.releaseAll('manual'); },      // 說明面板蓋住板子：按著的先放開
        onTap: tapped
    });
    Object.assign(buttons, bar.buttons);
    ui.anchor(bar.title, [0.15, 0.925], [0.3, 0.99]);
    const mute = muteLine(frame, [0.31, 0.925], [0.64, 0.99]);
    const helpOpen = () => bar.helpSheet.open;

    // ----- 板子 -----
    const board = ui.child('Board', frame);
    ui.anchor(board, BOARD_MIN, BOARD_MAX);
    // 橫的時候（觸控裝置）板子左邊的空位寫一行；不接點擊
    const turnNote = ui.text('TurnNote', frame, TURN_NOTE, 30, T.yellow, { bestFit: [12, 30], wrap: true, align: 'center' });
    ui.anchor(turnNote, [0.01, 0.2], [0.2, 0.7]);
    turnNote.setActive(false);
    const art = new Container();            // 板子公分（scale＝設計單位／公分）
    const ink = new Container();            // 圖畫在 K 倍的座標裡再縮回來：Pixi 照半徑決定圓要切幾段，直接用公分畫（半徑 0.55）圓會變成八角形
    ink.scale.set(1 / K);
    art.addChild(ink);
    const baseG = new Graphics(), zonesG = new Graphics(), staffG = new Graphics();
    ink.addChild(baseG); ink.addChild(zonesG); ink.addChild(staffG);
    const words = new Container();          // 字不縮放（才不糊），位置照 fit 算
    board.addChild(art);
    board.addChild(words);
    let fit = { scale: 1, x: 0, y: 0, w: 0, h: 0 };
    board.layoutFn = n => {
        fit = fitBoard(CLARINET_BOARD, { x: n.rectLeft, y: n.rectTop, w: n._w, h: n._h });
        art.position.set(fit.x, fit.y);
        art.scale.set(fit.scale);
        relabel();
        dirty = true;
    };

    const makeText = (color, weight) => {
        const t = new Text({ text: '', style: new TextStyle({ fontFamily: ui.FONT, fontWeight: weight || '700', fontSize: 20, fill: color, align: 'left' }) });
        words.addChild(t);
        return t;
    };
    const big = makeText(T.ink, '800'), real = makeText(T.dim, '600'), hintT = makeText(T.yellow, '600');
    big.anchor.set(0, 0); real.anchor.set(0, 0); hintT.anchor.set(0, 0);
    const clef = makeText(COLORS.staff, '400'), acc = makeText(COLORS.note, '700');
    clef.anchor.set(0.5, 0.5); acc.anchor.set(1, 0.5);
    clef.text = '𝄞';     // 𝄞（舊 iPad 畫不畫得出來沒試過，規格風險 R12）
    const keyLabels = {};           // 區名 → Text
    const captions = [];            // 「左手」這種固定的字：{ t, x, y, size, rot }
    function caption(text, x, y, size, color, rot) {
        const t = makeText(color || T.dim, '700');
        t.anchor.set(0.5, 0.5);
        t.text = text;
        captions.push({ t, x, y, size, rot: rot || 0 });
        return t;
    }
    let blowWord = null;
    CLARINET_CAPTIONS.forEach(c => {
        const t = caption(c.text, c.x, c.y, c.size, c.hand === 'L' ? COLORS.left : c.hand === 'R' ? COLORS.right : T.dark);
        if (c.id === 'blow') blowWord = t;
    });
    THUMB_ZONE.segments.forEach((s, i) => {
        const c = segmentCenter(THUMB_ZONE, i);
        captions.push({ t: (() => { const t = makeText(T.dark, '800'); t.anchor.set(0.5, 0.5); t.text = ['T', 'T+R', 'R'][i]; return t; })(), x: c.x, y: c.y, size: 0.34, rot: uprightAngle(THUMB_ZONE.angle) });
    });

    /** 鍵上的小字（小指鍵、A、G♯ 照音名設定；側鍵寫 1～4；孔和兩個 sliver 不寫）。 */
    const KEY_WORDS = {
        LP_CS: [1, 8], LP_E: [4, 11], LP_FS: [6, 1], LP_F: [5, 0],
        RP_GS: [8, 3], RP_E: [4, 11], RP_FS: [6, 1], RP_F: [5, 0],
        A: [9], GS: [8]
    };
    function keyWord(id) {
        if (/^SK\d$/.test(id)) return id.slice(2);
        const pcs = KEY_WORDS[id];
        if (!pcs) return '';
        return pcs.map(pc => noteName(pc + 60, bar.mode, false)).join('/');
    }
    CLARINET_ZONES.forEach(z => {
        if (z.kind === 'hole' || z.kind === 'sliver' || z.kind === 'thumb' || z.kind === 'blow') return;
        const t = makeText(T.dark, '700');
        t.anchor.set(0.5, 0.5);
        keyLabels[z.id] = t;
    });
    /** 六個孔用哪根手指（永遠顯示，不跟音名設定走）。 */
    const fingerLabels = {};
    CLARINET_FINGERS.forEach(f => {
        const t = makeText(HAND[f.id] === 'R' ? COLORS.right : COLORS.left, '700');
        t.anchor.set(0.5, 0.5);
        t.text = f.text;
        fingerLabels[f.id] = { t, x: f.x, y: f.y };
    });
    /** 鍵盤字母：控制名 → { t, code }（第一次用鍵盤才建）。 */
    const keyHints = {};

    // ----- 出聲（先出聲，畫面下一幀才改） -----
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const noteText = midi => noteName(midi, bar.mode, true);
    function remember(ev, from, to) {
        // t、waited 照等手指用的時鐘（真的手指＝事件時間）；at 是真的換下去的時間
        log.push({ t: Math.round(ev.t), at: Math.round(now()), type: ev.type, from, to, waited: Math.round(ev.waited || 0) });
        if (log.length > SETTLE_LOG) log.shift();
    }
    function sound(ev) {
        if (!ev) return;
        if (ev.type === 'stop') {
            if (voice) voice.noteOff('breath');
            counts.stops++;
            remember(ev, soundingMidi === null ? (tone ? '?' : '氣聲') : noteText(soundingMidi), null);
            tone = false; soundingMidi = null;
            dirty = true;
            return;
        }
        const f = fingeringOf(ev.set);
        const from = soundingMidi === null ? (ev.type === 'start' ? null : '氣聲') : noteText(soundingMidi);
        if (f) {
            const sounding = writtenToSounding(f.midi);
            if (ev.type === 'start') { if (voice) voice.noteOn('breath', sounding, BREATH_VEL); counts.attacks++; }
            else if (!tone || soundingMidi !== f.midi) { if (voice) voice.glide('breath', sounding); counts.glides++; }
            tone = true; soundingMidi = f.midi;
            remember(ev, from, noteText(f.midi));
        } else {
            if (voice) voice.air('breath', AIR_LEVEL);
            counts.airs++;
            tone = false; soundingMidi = null;
            remember(ev, from, '氣聲');
        }
        dirty = true;
    }
    // 等手指到齊的時間到了沒：兩條路一起看，誰先到誰處理（settle.poll 換過一次就不在等了，所以不會換兩次）。
    //   每一幀（screen.onUpdate，只在 waiting 時才看）＋ setTimeout（分頁在背景、沒有幀的時候的備援）。
    //   只靠 setTimeout 的話：無頭 Chrome 在除錯協定的觸控之後 setTimeout(1) 要約 100 毫秒才跑，換音從 40 毫秒拖成 100（S4 量到的；實機沒量過）。
    let waiting = false;
    const via = { frame: 0, timer: 0 };     // 除錯：換音（或起音）是哪一條路先看到的
    // 等手指用的時鐘＝現在 − lag。lag 是最近一個手指事件「處理到的時間 − 事件自己的時間」：push 用事件時間、poll 和 wait 用同一個差，兩邊才對得起來
    //   （只改 push 的話，事件平常就晚一點才處理到的瀏覽器會提早換）。看不見的手指、鍵盤、時鐘不對的事件＝null：全部用現在的時間，也不多等。
    let lag = null;
    let lastFrame = 0;                      // 上一次每幀更新的時間
    let holds = 0, holdUntil = 0;           // 這一串多等了幾次、等到什麼時候
    const stall = { holds: 0, maxGap: 0 };  // 除錯：總共多等過幾次、多等的那幾次離上一幀最久幾毫秒
    const clock = () => now() - (lag || 0);
    /** 手指或出聲變了：決定這一次用哪個時間，回等手指的時鐘現在幾點。 */
    function stamp() {
        const real = now(), ts = pad.eventTime;
        holdUntil = 0;
        let d = typeof ts === 'number' ? real - ts : NaN;
        if (d < 0 && d >= -LAG_SLOP) d = 0;
        const good = d >= 0 && d <= LAG_MAX;            // NaN 也是不好
        if (!waiting) holds = 0;                        // 新的一串
        if (!good || (waiting && lag === null)) lag = null;      // 一串裡面有一個不能用，剩下的就都用現在的時間，不混兩種
        else lag = Math.min(d, Math.max(0, real - settle.state.lastMoveAt));       // 時鐘不倒退
        return clock();
    }
    function schedule() {
        if (timer) { clearTimeout(timer); timer = null; }
        const w = settle.wait(clock());
        waiting = w >= 0;
        if (!waiting) return;
        timer = setTimeout(() => { timer = null; pollSettle('timer'); }, Math.ceil(Math.max(w, holdUntil - now())) + 1);
    }
    /** 時間到了，可是主執行緒剛卡過：手指事件可能還在排隊，先不換（回 true）。 */
    function holdBack(gap) {
        const real = now();
        if (real < holdUntil) return true;
        if (lag === null || gap <= STALL_GAP || holds >= STALL_TIMES) return false;
        holds++;
        holdUntil = real + STALL_HOLD;
        stall.holds++;
        stall.maxGap = Math.max(stall.maxGap, Math.round(gap));
        return true;
    }
    /** gap：離上一次每幀更新幾毫秒。 */
    function pollSettle(path, gap) {
        if (!waiting) return;
        const t = clock(), w = settle.wait(t);
        if (w > 0 || (w === 0 && holdBack(gap === undefined ? now() - lastFrame : gap))) { if (!timer) schedule(); return; }      // 還沒到、或剛卡過：計時器照舊等著
        const ev = settle.poll(t);
        if (ev) via[path]++;
        sound(ev);
        schedule();
    }
    function stopWaiting() {
        if (timer) { clearTimeout(timer); timer = null; }
        waiting = false;
        lag = null; holds = 0; holdUntil = 0;
    }
    function pressedIds() {
        const list = [];
        for (const id in holders) if (holders[id] > 0) list.push(id);
        return list;
    }
    const moves = [];               // 除錯：最近幾次手指的樣子變了（時間、按法）
    function fingersChanged() {
        const m = toMask(pressedIds());
        if (m !== mask) { moves.push({ t: now(), mask: m }); if (moves.length > 40) moves.shift(); }
        mask = m;
        sound(settle.push(mask, stamp()));
        schedule();
        dirty = true;
    }
    function blowChanged(on) {
        sound(settle.blow(on, stamp()));
        schedule();
        dirty = true;
    }

    // ----- 手指 -----
    const toBoard = g => { ui.flushLayout(); const p = art.toLocal(g); return { x: p.x, y: p.y }; };
    /** 落在裝置最下面 4%（Frame 的下緣；直拿時 Frame 轉過，所以這就是裝置的下緣）。 */
    function inBottom(g) {
        const p = frame.fromWorld(g), r = frame.rect;
        return (p.y - r.yMin) / Math.max(1, r.height) < BOTTOM_DEAD;
    }
    /** 一點落在哪一區（觸控層的區名）。從出聲開始的手指一直是出聲；別的手指不會滑進出聲。 */
    function judgeAt(b, prev, f) {
        if (f && f.startZone === 'BLOW') return 'BLOW';
        if (f && inBottom({ x: f.gx, y: f.gy })) return null;
        // 剛按下去（startZone 還沒定）才看得到出聲；之後別的手指滑不進出聲
        const zones = !(f && f.startZone) || SLIDE_INTO_BLOW ? CLARINET_ZONES : ZONES_NO_BLOW;
        const h = zoneAt(zones, b.x, b.y, baseZone(prev));
        if (!h) return null;
        return h.segment >= 0 ? h.id + ':' + h.segment : h.id;
    }
    /** 手指和鍵盤都放開之後要歸零的那些（pad.onAllOff 和鍵盤失焦共用）。 */
    function allOff() {
        const was = settle.state.blowing;
        for (const k in holders) holders[k] = 0;
        blowCount = 0; mask = 0;
        stopWaiting();
        settle.reset(0);
        if (voice) voice.allOff(true);
        if (was) { counts.stops++; log.push({ t: Math.round(now()), at: Math.round(now()), type: 'allOff', from: soundingMidi === null ? '氣聲' : noteText(soundingMidi), to: null, waited: 0 }); if (log.length > SETTLE_LOG) log.shift(); }
        tone = false; soundingMidi = null;
        dirty = true;
    }
    const pad = createTouchpad({
        toLocal: toBoard,
        accept(g, info, b) {
            if (helpOpen() || !screen.activeInHierarchy) return false;
            if (inBottom(g)) return false;
            return zoneAt(CLARINET_ZONES, b.x, b.y, null) !== null;      // 落在任何區之外的手指不做任何事
        },
        judge: judgeAt,
        onEnter(f, name, how) {
            if (name === 'BLOW') { blowCount++; if (blowCount === 1) blowChanged(true); return; }
            const keys = zoneKeys(name);
            let changed = false;
            for (const k of keys) { holders[k] = (holders[k] || 0) + 1; if (holders[k] === 1) changed = true; }
            if (changed || how === 'slide') fingersChanged();
            dirty = true;
        },
        onLeave(f, name, how) {
            const silent = how === 'cancel' || how === 'stop';      // 全部放開：onAllOff 一次收
            if (name === 'BLOW') {
                blowCount = Math.max(0, blowCount - 1);
                if (blowCount === 0 && !silent) blowChanged(false);
                return;
            }
            for (const k of zoneKeys(name)) holders[k] = Math.max(0, (holders[k] || 0) - 1);
            if (!silent && how !== 'slide') fingersChanged();       // 滑去別區：接著的 onEnter 再算
            dirty = true;
        },
        onAllOff() {
            if (kb) kb.clear();          // 鍵盤按著的也一起算放開了（holders 整個歸零）
            allOff();
        }
    });

    // ----- 電腦鍵盤（測試用；跟手指加進同一份 holders、同一個出聲計數） -----
    const kb = createKeyboard({
        resolve: code => CLARINET_KEYMAP[code] || null,
        enabled: () => !helpOpen() && screen.activeInHierarchy,
        onDown(code, id) {
            if (id === 'BLOW') { blowCount++; if (blowCount === 1) blowChanged(true); dirty = true; return id; }
            holders[id] = (holders[id] || 0) + 1;
            if (holders[id] === 1) fingersChanged();
            dirty = true;
            return id;
        },
        onUp(code, id) {
            if (id === 'BLOW') { blowCount = Math.max(0, blowCount - 1); if (blowCount === 0) blowChanged(false); dirty = true; return; }
            holders[id] = Math.max(0, (holders[id] || 0) - 1);
            if (holders[id] === 0) fingersChanged();
            dirty = true;
        },
        onAllOff() { allOff(); },
        onFirst() { relabel(); dirty = true; }
    });
    const kbHas = id => { let on = false; kb.keys.forEach(v => { if (v === id) on = true; }); return on; };

    // ----- 現在要顯示什麼 -----
    /** 畫面上的音：吹著的時候照正在響的那一組（等手指到齊之後的），沒吹的時候照現在手指的樣子。 */
    function shownMask() { return settle.state.blowing && settle.state.sounding !== null ? settle.state.sounding : mask; }
    function readout() {
        const m = shownMask(), f = fingeringOf(m);
        if (f) {
            const unchecked = !f.verified || f.rules.length > 0;
            return {
                known: true, midi: f.midi, label: f.label, verified: f.verified, rules: f.rules,
                name: noteText(f.midi), sounding: writtenToSounding(f.midi),
                real: '實際音高 ' + noteText(writtenToSounding(f.midi)),
                hint: unchecked ? '指法未核對' : ''
            };
        }
        const near = nearest(m);
        const hint = near.length ? '最接近：' + near.map(it => noteText(it.midi) + '（' + diffText(it) + '）').join('或 ') : '認不得這個按法';
        return { known: false, midi: null, label: null, verified: false, rules: [], name: '？', sounding: null, real: '認不得這個按法', hint: near.length ? hint : '' };
    }

    // ----- 畫 -----
    function isDown(name) {
        if (name === 'BLOW') return blowCount > 0;
        return zoneKeys(name).length > 0 && zoneKeys(name).every(k => holders[k] > 0);
    }
    function fingerSegments() {
        const set = {};
        pad.fingers.forEach(f => { if (f.zone && String(f.zone).indexOf('THUMB:') === 0) set[+String(f.zone).slice(6)] = true; });
        const t = kbHas('T'), r = kbHas('REG');          // 鍵盤的 C／V：兩個一起＝中段
        if (t && r) set[1] = true; else if (t) set[0] = true; else if (r) set[2] = true;
        return set;
    }
    function rotRect(g, z, color, alpha) {
        const a = (z.angle || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hw = z.w / 2, hh = z.h / 2;
        const pt = (lx, ly) => ({ x: z.cx + lx * c - ly * s, y: z.cy + lx * s + ly * c });
        const p = [pt(-hw, -hh), pt(hw, -hh), pt(hw, hh), pt(-hw, hh)];
        g.poly([p[0].x, p[0].y, p[1].x, p[1].y, p[2].x, p[2].y, p[3].x, p[3].y]).fill({ color, alpha: alpha === undefined ? 1 : alpha });
        return p;
    }
    function drawBase() {
        const g = pen(baseG), Y = CLARINET_BODY;
        g.clear();
        g.roundRect(0, 0, CLARINET_BOARD.w, CLARINET_BOARD.h, 0.4).fill(COLORS.board);
        // 喇叭口（上）→ 下節（右手）→ 接環 → 上節（左手）→ 小節 → 吹嘴（下）
        g.poly(Y.bell).fill(COLORS.tube).stroke({ color: COLORS.tubeEdge, width: 0.05 });
        g.rect(Y.bell[2], Y.bell[3], Y.bell[4] - Y.bell[2], 0.12).fill(COLORS.ring);
        const part = p => g.roundRect(p.x, p.y0, p.w, p.y1 - p.y0, 0.3).fill(COLORS.tube).stroke({ color: COLORS.tubeEdge, width: 0.05 });
        part(Y.lower);
        part(Y.upper);
        g.rect(Y.lower.x - 0.06, Y.ring.y0, Y.lower.w + 0.12, Y.ring.y1 - Y.ring.y0).fill(COLORS.ring);
        g.roundRect(Y.barrel.x, Y.barrel.y0, Y.barrel.w, Y.barrel.y1 - Y.barrel.y0, 0.15).fill(COLORS.barrel);
        g.rect(Y.barrel.x - 0.05, Y.upper.y1, Y.barrel.w + 0.1, Y.barrel.y0 - Y.upper.y1).fill(COLORS.ring);
        const m = Y.mouthpiece, cx = Y.barrel.x + Y.barrel.w / 2;
        g.poly([cx - m.w0 / 2, m.y0, cx + m.w0 / 2, m.y0, cx + m.w1 / 2, m.y1, cx - m.w1 / 2, m.y1]).fill(COLORS.tube);
        g.rect(cx - m.w0 / 2, m.y0, m.w0, 0.08).fill(COLORS.ring);
    }
    function drawZones() {
        const g = pen(zonesG), segs = fingerSegments();
        g.clear();
        for (const z of CLARINET_ZONES) {
            const hand = HAND[z.id] === 'R' ? COLORS.right : COLORS.left;
            if (z.kind === 'hole') {
                const down = isDown(z.id);
                g.circle(z.cx, z.cy, z.drawR + 0.09).fill(hand);
                g.circle(z.cx, z.cy, z.drawR).fill(down ? COLORS.down : COLORS.hole);
                if (!down) g.circle(z.cx, z.cy, z.drawR * 0.45).fill({ color: 0x000000, alpha: 0.6 });
            } else if (z.kind === 'thumb') {
                rotRect(g, z, hand);
                const n = z.segments.length, segLen = z.h / n, inset = 0.08;
                for (let i = 0; i < n; i++) {
                    const c = segmentCenter(z, i);
                    rotRect(g, { cx: c.x, cy: c.y, w: z.w - inset * 2, h: segLen - inset * 2, angle: z.angle }, segs[i] ? COLORS.down : COLORS.key);
                }
            } else if (z.kind === 'blow') {
                const down = blowCount > 0;
                g.circle(z.cx, z.cy, z.r).fill(down ? COLORS.blowDown : COLORS.blow);
                g.circle(z.cx, z.cy, z.r).stroke({ color: down ? 0xFFFFFF : hand, width: down ? 0.12 : 0.08 });
            } else {
                const down = isDown(z.id), x = z.cx - z.w / 2, y = z.cy - z.h / 2;
                g.roundRect(x, y, z.w, z.h, Math.min(z.w, z.h) * 0.25).fill(hand);
                g.roundRect(x + 0.07, y + 0.07, z.w - 0.14, z.h - 0.14, Math.min(z.w, z.h) * 0.2).fill(down ? COLORS.down : z.kind === 'sliver' ? COLORS.keyDark : COLORS.key);
            }
        }
        blowWord.text = blowCount > 0 ? '吹著' : '出聲';
        for (const id in keyHints) {
            const z = ZONE[id];
            if (z && z.kind === 'hole') keyHints[id].t.style.fill = isDown(id) ? COLORS.hintDown : COLORS.hint;
        }
    }
    // 五線譜（直式時是音名那一格右邊的一個窄格；位置和譜號、音符的橫向比例都在 layouts.js 的 CLARINET_STAFF）
    const staffHalf = () => (CLARINET_STAFF.h - 0.7) / (STAFF_HIGH - STAFF_LOW);
    const staffY = step => CLARINET_STAFF.y + 0.35 + (STAFF_HIGH - step) * staffHalf();
    function drawStaff(r) {
        const g = pen(staffG), S = CLARINET_STAFF, half = staffHalf(), yOf = staffY;
        g.clear();
        const x0 = S.x + 0.1, x1 = S.x + S.w - 0.1, lw = 0.035;
        for (let s = STAFF_BOTTOM; s <= STAFF_BOTTOM + 8; s += 2) g.rect(x0, yOf(s) - lw / 2, x1 - x0, lw).fill(COLORS.staff);
        clef.visible = true;
        acc.visible = false;
        if (!r.known) return;
        const step = stepOf(r.midi), cx = S.x + S.w * S.noteX, y = yOf(step), color = settle.state.blowing ? T.yellow : COLORS.note;
        const ledger = Math.min(0.42, (x1 - cx) - 0.02);
        for (let s = STAFF_BOTTOM - 2; s >= step; s -= 2) g.rect(cx - ledger, yOf(s) - lw / 2, ledger * 2, lw).fill(COLORS.staff);
        for (let s = STAFF_BOTTOM + 10; s <= step; s += 2) g.rect(cx - ledger, yOf(s) - lw / 2, ledger * 2, lw).fill(COLORS.staff);
        g.ellipse(cx, y, half * 1.3, half * 0.95).fill(color);
        const a = ACCIDENTAL[pitchClass(r.midi)];
        if (a) {
            acc.visible = true;
            acc.text = a;
            acc.style.fill = color;
            acc.style.fontSize = Math.max(8, Math.round(half * 3.2 * fit.scale));
            acc.position.set(fit.x + (cx - half * 1.7) * fit.scale, fit.y + y * fit.scale);
        }
    }
    /** 一段字放進寬 w、高 h（設計單位）裡：先用 size，太寬或太高就縮。 */
    function fitText(t, text, size, w, h, wrap) {
        t.text = text;
        t.style.wordWrap = !!wrap;
        if (wrap) { t.style.wordWrapWidth = Math.max(10, w); t.style.breakWords = true; }
        t.style.fontSize = Math.max(8, Math.round(size));
        for (let i = 0; i < 12 && (t.width > w + 0.5 || t.height > h + 0.5) && t.style.fontSize > 8; i++) {
            const k = Math.min(w / Math.max(1, t.width), h / Math.max(1, t.height), 0.92);
            t.style.fontSize = Math.max(8, Math.floor(t.style.fontSize * k));
        }
    }
    function drawReadout(r) {
        const L = CLARINET_LABEL, s = fit.scale, x = fit.x + L.x * s;
        fitText(big, r.name, 1.55 * s, L.w * s, 1.7 * s, false);
        big.position.set(x, fit.y + L.y * s);
        big.style.fill = r.known ? (settle.state.blowing ? T.yellow : T.ink) : T.dim;
        fitText(real, r.real, 0.4 * s, L.w * s, 0.55 * s, false);
        real.position.set(x, fit.y + (L.y + 1.75) * s);
        fitText(hintT, r.hint, 0.34 * s, L.w * s, (L.h - 2.35) * s, true);
        hintT.position.set(x, fit.y + (L.y + 2.35) * s);
        hintT.visible = !!r.hint;
    }
    function relabel() {
        const s = fit.scale;
        for (const c of captions) {
            c.t.style.fontSize = Math.max(8, Math.round(c.size * s));
            c.t.position.set(fit.x + c.x * s, fit.y + c.y * s);
            c.t.rotation = c.rot;
        }
        for (const id in keyLabels) {
            const z = ZONE[id], t = keyLabels[id], text = keyWord(id);
            fitText(t, text, 0.3 * s, (z.w - 0.12) * s, (z.h - 0.12) * s, false);
            t.position.set(fit.x + z.cx * s, fit.y + z.cy * s);
            t.visible = !!text;
        }
        for (const id in fingerLabels) {
            const f = fingerLabels[id];
            f.t.style.fontSize = Math.max(8, Math.round(FINGER_SIZE * s));
            f.t.position.set(fit.x + f.x * s, fit.y + f.y * s);
        }
        relabelKeys();
        const S = CLARINET_STAFF, half = staffHalf();
        clef.style.fontSize = Math.max(8, Math.round(half * 9.5 * s));
        clef.position.set(fit.x + (S.x + S.w * S.clefX) * s, fit.y + staffY(STAFF_BOTTOM + 3) * s);
        dirty = true;
    }
    /** 鍵盤字母（沒用過鍵盤就一個都不建）。長條的 T、REG 兩個鍵各寫在自己那一段，中段寫兩個一起。 */
    function hintText(id, text, color, anchorX, anchorY) {
        let h = keyHints[id];
        if (!h) { const t = makeText(color, '800'); h = keyHints[id] = { t, code: '' }; }
        h.t.text = text;
        h.t.anchor.set(anchorX, anchorY);
        h.t.style.fill = color;
        h.t.visible = true;
        return h;
    }
    function relabelKeys() {
        if (!kb.seen) return;
        const s = fit.scale, at = (t, x, y) => t.position.set(fit.x + x * s, fit.y + y * s);
        for (const z of CLARINET_ZONES) {
            if (z.kind === 'thumb') {
                const a = z.angle * Math.PI / 180, cT = codeOf(CLARINET_KEYMAP, 'T'), cR = codeOf(CLARINET_KEYMAP, 'REG');
                ['T', 'T+REG', 'REG'].forEach((name, i) => {
                    const text = i === 0 ? keyLabel(cT) : i === 2 ? keyLabel(cR) : keyLabel(cT) + '+' + keyLabel(cR);
                    const h = hintText('THUMB:' + i, text, T.dark, 0.5, 0.5);
                    h.code = i === 0 ? cT : i === 2 ? cR : cT + '+' + cR;
                    h.t.style.fontSize = Math.max(8, Math.round(KEY_HINT.thumb * s));
                    h.t.rotation = uprightAngle(z.angle);
                    // 往這一段的下端挪（區域座標往下是正）：至少 thumbOffset；板子縮小時字相對變大（最小 8 像素），再往外挪到不碰那一段中間的「T」「T+R」「R」
                    const c = segmentCenter(z, i), segLen = z.h / z.segments.length, hh = h.t.height / 2 / s;
                    const cap = captions.filter(k => k.rot && Math.abs(k.x - c.x) < 1e-6)[0], capHalf = cap ? cap.t.height / 2 / s : 0;
                    const ly = Math.min(Math.max(KEY_HINT.thumbOffset, capHalf + hh + 0.02), segLen / 2 - 0.045 - hh);
                    at(h.t, c.x - ly * Math.sin(a), c.y + ly * Math.cos(a));
                    h.local = { x: c.x, y: c.y, ly };
                });
                continue;
            }
            const code = codeOf(CLARINET_KEYMAP, z.id);
            if (!code) continue;
            let h;
            if (z.kind === 'hole') {
                h = hintText(z.id, keyLabel(code), isDown(z.id) ? COLORS.hintDown : COLORS.hint, 0.5, 0.5);
                h.t.style.fontSize = Math.max(8, Math.round(KEY_HINT.hole * s));
                at(h.t, z.cx, z.cy);
            } else if (z.kind === 'blow') {
                h = hintText(z.id, keyLabel(code), T.dark, 0.5, 0.5);
                h.t.style.fontSize = Math.max(8, Math.round(KEY_HINT.blow * s));
                at(h.t, z.cx, z.cy - KEY_HINT.blowOffset);
            } else if (z.kind === 'sliver') {
                h = hintText(z.id, keyLabel(code), T.dark, 0.5, 0.5);
                h.t.style.fontSize = Math.max(8, Math.round(KEY_HINT.key * 1.3 * s));
                at(h.t, z.cx, z.cy);
            } else {
                h = hintText(z.id, keyLabel(code), T.dark, 0, 0);
                h.t.style.fontSize = Math.max(8, Math.round(KEY_HINT.key * s));
                at(h.t, z.cx - z.w / 2 + KEY_HINT.inset + 0.04, z.cy - z.h / 2 + KEY_HINT.inset);
            }
            h.code = code;
        }
    }
    function redraw() {
        const r = readout();
        drawZones();
        drawReadout(r);
        drawStaff(r);
    }
    drawBase();

    // ----- 方向 -----
    const touchDevice = () => (typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0);
    let reframes = 0;
    /**
     * 照現在的方向擺 Frame：觸控裝置直拿（ui.env.turned）時根轉了 +90°，Frame 大小是 [screen 的高, screen 的寬]、轉 −90° 抵掉
     * （setRot(90)：逆時針 90°），在裝置上看是正的；沒轉就鋪滿、不轉。回 true＝真的變了。
     */
    function reframe() {
        const turned = !!ui.env.turned, sw = screen._w, sh = screen._h;
        if (turned === shape.turned && sw === shape.w && sh === shape.h) return false;
        shape = { turned, w: sw, h: sh };
        const fw = turned ? sh : sw, fh = turned ? sw : sh;
        frame.setSizeDelta(fw, fh);
        frame.setRot(turned ? 90 : 0);
        mode = fh >= fw ? 'portrait' : 'landscape';
        // 橫的：觸控裝置在板子左邊的空位寫「轉成直的」
        const showNote = mode === 'landscape' && touchDevice();
        if (showNote) {
            const ax = { x: BOARD_MIN[0] * fw, y: 0, w: (BOARD_MAX[0] - BOARD_MIN[0]) * fw, h: (BOARD_MAX[1] - BOARD_MIN[1]) * fh };
            const f = fitBoard(CLARINET_BOARD, ax), right = Math.max(0.06, (f.x - 0.015 * fw) / fw);
            turnNote.setAnchors(0.015, 0.25, right, 0.7);
            turnNote.setOffsets(0, 0, 0, 0);
        }
        if (turnNote.active !== showNote) turnNote.setActive(showNote);
        reframes++;
        ui.flushLayout();
        relabel();
        dirty = true;
        return true;
    }
    screen.onUpdate(() => {
        // 方向或大小變了（4:3 的 iPad 橫轉直時根的大小一樣、版面不會重排，所以每一幀自己看）：重擺、按著的全部放開（沒聲音）
        if (ui.env.turned !== shape.turned || screen._w !== shape.w || screen._h !== shape.h) {
            const first = shape.turned === null;
            if (reframe() && !first) { pad.releaseAll('orientation'); kb.clear(); }
        }
        const real = now(), gap = real - lastFrame;
        lastFrame = real;
        if (waiting) pollSettle('frame', gap);       // 每一幀也看一次（只在有東西在等的時候）
        if (!dirty) return;
        dirty = false;
        redraw();
    });

    // ----- 開、關 -----
    screen.onEnable(() => {
        lastFrame = now();
        bus = openBus();
        voice = bus.ctx ? createVoice('clarinet', bus.ctx, bus.input) : null;
        if (voice) lastVoice = voice;
        for (const k in holders) holders[k] = 0;
        blowCount = 0; mask = 0; tone = false; soundingMidi = null;
        settle = createSettle({ quiet: SETTLE_QUIET, max: SETTLE_MAX, initial: 0 });
        pad.start();
        kb.start();
        reframe();
        relabel();
        dirty = true;
    });
    screen.onDisable(() => {
        pad.stop();
        kb.stop();
        stopWaiting();
        settle.reset(0);
        for (const k in holders) holders[k] = 0;
        blowCount = 0; mask = 0; tone = false; soundingMidi = null;
        if (voice) { voice.allOff(true); voice.dispose(); }
        voice = null;
        if (bus) bus.close();
        bus = null;
        if (bar.helpSheet.open) bar.helpSheet.hide();
    });
    screen.open = arg => { dirty = true; from = (arg && arg.from) || null; };

    // ----- 版面檢查 -----
    /** 方向：{ turned（core 有沒有把根轉 90°）, mode, upright（板子的左上角在畫布上確實在左上、右下角在右下＝在裝置上看是正的） }。 */
    function orientation() {
        ui.flushLayout();
        const a = art.toGlobal({ x: 0, y: 0 }), b = art.toGlobal({ x: CLARINET_BOARD.w, y: CLARINET_BOARD.h });
        const c = art.toGlobal({ x: CLARINET_BOARD.w, y: 0 });
        return { turned: !!ui.env.turned, mode, upright: a.x < b.x - 1 && a.y < b.y - 1 && Math.abs(c.y - a.y) < 1 && c.x > a.x + 1, reframes };
    }
    function worldBox(node) {
        const r = node.rect, a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    }
    function boardBox(b) {
        ui.flushLayout();
        const p = art.toGlobal({ x: b.x0, y: b.y0 }), q = art.toGlobal({ x: b.x1, y: b.y1 });
        return { x0: Math.min(p.x, q.x), y0: Math.min(p.y, q.y), x1: Math.max(p.x, q.x), y1: Math.max(p.y, q.y) };
    }
    const overlap = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
    const rectOf = R => ({ x0: R.x, y0: R.y, x1: R.x + R.w, y1: R.y + R.h });
    const boxOverlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    /** 兩區真的疊在一起嗎（板子公分；在兩個外框重疊的那一塊撒點，兩邊都含到才算）。 */
    function zonesTouch(a, b) {
        const A = zoneBounds(a), B = zoneBounds(b);
        const x0 = Math.max(A.x0, B.x0), y0 = Math.max(A.y0, B.y0), x1 = Math.min(A.x1, B.x1), y1 = Math.min(A.y1, B.y1);
        if (x0 >= x1 || y0 >= y1) return false;
        const n = 24;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
            const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * j / n;
            if (zoneDistance0(a, x, y) && zoneDistance0(b, x, y)) return true;
        }
        return false;
    }
    const zoneDistance0 = (z, x, y) => zoneContains(z, x, y);
    function minCm(z) {
        if (z.shape === 'circle') return z.r * 2;
        return Math.min(z.w, z.h);
    }
    function layout() {
        const problems = [], boxes = {};
        ui.flushLayout();
        const s = worldBox(frame), portrait = mode === 'portrait';      // Frame 在畫布上永遠是正的（直拿時轉回來了），所以它的框就是裝置看到的畫面
        const inside = b => b.x0 >= s.x0 - 1 && b.y0 >= s.y0 - 1 && b.x1 <= s.x1 + 1 && b.y1 <= s.y1 + 1;
        const deadTop = s.y1 - (s.y1 - s.y0) * BOTTOM_DEAD;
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
        if (mute.visible) {
            const m = worldBox(mute);
            for (const name of names) if (overlap(m, boxes[name])) problems.push('靜音小字壓到 ' + name);
        }
        const whole = boardBox({ x0: 0, y0: 0, x1: CLARINET_BOARD.w, y1: CLARINET_BOARD.h });
        boxes.Board = whole;
        if (!inside(whole)) problems.push('板子超出畫面');
        for (const name of names) if (overlap(whole, boxes[name])) problems.push('板子壓到 ' + name);
        if (portrait && fit.scale < MIN_SCALE) problems.push('板子 1 公分只有 ' + fit.scale.toFixed(1) + ' 設計單位（要 ≥ ' + MIN_SCALE + '）');
        if (portrait !== (s.y1 - s.y0 >= s.x1 - s.x0 - 1)) problems.push('模式是 ' + mode + '，畫面卻是 ' + Math.round(s.x1 - s.x0) + '×' + Math.round(s.y1 - s.y0));
        const up = orientation();
        if (!up.upright) problems.push('板子在畫布上不是正的（左上角不在左上）');
        if (turnNote.activeInHierarchy) {
            const nb = worldBox(turnNote);
            boxes.TurnNote = nb;
            if (!inside(nb)) problems.push('「轉成直的」那一行超出畫面');
            if (boxOverlap(nb, whole)) problems.push('「轉成直的」那一行壓到板子');
            for (const name of names) if (overlap(nb, boxes[name])) problems.push('「轉成直的」那一行壓到 ' + name);
        }
        const label = rectOf(CLARINET_LABEL), staff = rectOf(CLARINET_STAFF);
        for (const z of CLARINET_ZONES) {
            const zb = zoneBounds(z), g = boardBox(zb);
            boxes['Zone_' + z.id] = g;
            if (zb.x0 < 0 || zb.y0 < 0 || zb.x1 > CLARINET_BOARD.w || zb.y1 > CLARINET_BOARD.h) problems.push(z.id + ' 超出板子');
            if (zb.y1 > CLARINET_BOARD.h * (1 - BOTTOM_DEAD)) problems.push(z.id + ' 伸進板子最下面 4%');
            if (!inside(g)) problems.push(z.id + ' 超出畫面');
            if (g.y1 > deadTop + 0.5) problems.push(z.id + ' 伸進畫面最下面 4%');
            if (boxOverlap(zb, label)) problems.push(z.id + ' 壓到音名那一格');
            if (boxOverlap(zb, staff)) problems.push(z.id + ' 壓到五線譜');
            const min = !portrait ? 0 : z.kind === 'hole' ? MIN_CM.hole : z.kind === 'pinky' ? MIN_CM.pinky : z.kind === 'side' ? MIN_CM.side : 0;
            if (min && minCm(z) < min - 1e-9) problems.push(z.id + ' 只有 ' + minCm(z).toFixed(2) + ' 公分（要 ≥ ' + min + '）');
            if (z.kind === 'thumb' && z.h / z.segments.length < 1.0) problems.push('拇指長條每段太短');
        }
        for (let i = 0; i < CLARINET_ZONES.length; i++) for (let j = i + 1; j < CLARINET_ZONES.length; j++) {
            if (zonesTouch(CLARINET_ZONES[i], CLARINET_ZONES[j])) problems.push(CLARINET_ZONES[i].id + ' 和 ' + CLARINET_ZONES[j].id + ' 疊在一起');
        }
        if (boxOverlap(label, staff)) problems.push('音名那一格和五線譜疊在一起');
        // 字有沒有被切掉（量的是 Pixi 實際排出來的寬高）
        const L = CLARINET_LABEL, sc = fit.scale;
        if (big.width > L.w * sc + 1 || real.width > L.w * sc + 1 || (hintT.visible && (hintT.width > L.w * sc + 1 || hintT.height > (L.h - 2.35) * sc + 1))) problems.push('音名那一格的字放不下');
        for (const id in keyLabels) {
            const z = ZONE[id], t = keyLabels[id];
            if (t.visible && (t.width > z.w * sc + 1 || t.height > z.h * sc + 1)) problems.push(id + ' 上的字放不下');
        }
        if (bar.helpSheet.open && !inside(worldBox(bar.helpSheet.panel))) problems.push('說明面板超出畫面');
        // 孔旁邊的手指字、鍵盤字母：在畫面裡、不碰別的字；手指字不碰任何控制的觸控區，鍵盤字母在自己那一區裡
        const textBox = t => { const b = t.getBounds(); return { x0: b.minX, y0: b.minY, x1: b.maxX, y1: b.maxY }; };
        const flat = [big, real, clef].concat(captions.filter(c => !c.rot).map(c => c.t));
        if (hintT.visible) flat.push(hintT);
        for (const id in keyLabels) if (keyLabels[id].visible) flat.push(keyLabels[id]);
        const toBoardPt = (x, y) => { const p = art.toLocal({ x, y }); return p; };
        const touchesZone = b => {
            const n = 8, hitZones = [];
            for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
                const p = toBoardPt(b.x0 + (b.x1 - b.x0) * i / n, b.y0 + (b.y1 - b.y0) * j / n);
                for (const z of CLARINET_ZONES) if (zoneContains(z, p.x, p.y) && hitZones.indexOf(z.id) < 0) hitZones.push(z.id);
            }
            return hitZones;
        };
        const fingerBoxes = [];
        for (const id in fingerLabels) {
            const t = fingerLabels[id].t, b = textBox(t);
            fingerBoxes.push(b);
            if (!t.visible || !t.text) problems.push(id + ' 的手指字不見了');
            if (!inside(b)) problems.push(id + ' 的手指字超出畫面');
            if (b.y1 > deadTop + 0.5) problems.push(id + ' 的手指字伸進最下面 4%');
            const hz = touchesZone(b);
            if (hz.length) problems.push(id + ' 的手指字壓到 ' + hz.join('、') + ' 的觸控區');
            for (const o of flat) if (o.visible && overlap(textBox(o), b)) problems.push(id + ' 的手指字壓到「' + o.text + '」');
            if (boxOverlap(b, boardBox(rectOf(CLARINET_LABEL))) || boxOverlap(b, boardBox(rectOf(CLARINET_STAFF)))) problems.push(id + ' 的手指字壓到音名那一格或五線譜');
        }
        for (const id in keyHints) {
            const h = keyHints[id];
            if (!h.t.visible) continue;
            const b = textBox(h.t);
            if (!inside(b)) problems.push('鍵盤字母 ' + h.t.text + ' 超出畫面');
            if (fingerBoxes.some(fb => overlap(fb, b))) problems.push('鍵盤字母 ' + h.t.text + ' 壓到手指字');
            if (id.indexOf('THUMB:') === 0) {
                // 斜的：在那一段自己的座標裡比（寬 × 長），不跟「T」「T+R」「R」那個字疊、不出那一段
                const z = THUMB_ZONE, i = +id.slice(6), segLen = z.h / z.segments.length, cap = captions.filter(c => c.rot && Math.abs(c.x - segmentCenter(z, i).x) < 1e-6)[0];
                const hw = h.t.width / 2 / sc, hh = h.t.height / 2 / sc;
                if (hw > z.w / 2 - 0.08 || h.local.ly + hh > segLen / 2 - 0.04) problems.push('鍵盤字母 ' + h.t.text + ' 超出長條那一段');
                if (cap && h.local.ly - hh < cap.t.height / 2 / sc) problems.push('鍵盤字母 ' + h.t.text + ' 壓到長條上的字');       // 兩個字都在那一段的中線上，只看沿長的距離
                continue;
            }
            const z = ZONE[id], g = boardBox(zoneBounds(z));
            if (b.x0 < g.x0 - 1 || b.x1 > g.x1 + 1 || b.y0 < g.y0 - 1 || b.y1 > g.y1 + 1) problems.push('鍵盤字母 ' + h.t.text + ' 超出 ' + id);
            for (const o of flat) if (o.visible && overlap(textBox(o), b)) problems.push('鍵盤字母 ' + h.t.text + ' 壓到「' + o.text + '」');
        }
        return { problems, boxes, scale: fit.scale, mode };
    }

    // ----- 除錯介面 -----
    const center = node => node.toWorld(0, 0);
    function toScreen(p) { ui.flushLayout(); const g = art.toGlobal(p); return { x: g.x, y: g.y }; }
    /** 名字 → 觸控層的區名：P_E 這種換成左小指（right 給 true 換成右小指）。 */
    function zoneOfKey(id, right) {
        if (PINKY_LEFT[id]) return right ? PINKY_RIGHT[id] : PINKY_LEFT[id];
        return id;
    }
    /** 看不見的手指一次擺好一組按法（ids：['T','L1','REG'…]，P_E 這種也收；o.right：小指 E/F/F♯ 用右手）。blow：true 按出聲、false 放開、不給就不動。 */
    function finger(ids, blow, o) {
        const opts = o || {}, list = typeof ids === 'string' ? ids.split(/\s+/).filter(Boolean) : (ids || []).slice();
        const hasT = list.indexOf('T') >= 0, hasR = list.indexOf('REG') >= 0;
        const seg = hasT && hasR ? 1 : hasT ? 0 : hasR ? 2 : -1;
        const want = {};
        list.forEach(id => { if (id !== 'T' && id !== 'REG') want[zoneOfKey(id, opts.right)] = true; });
        Object.keys(want).forEach(z => { if (!ZONE[z]) throw new Error('單簧管畫面沒有這個鍵：' + z); });
        // 先放開不要的
        const have = [];
        pad.fingers.forEach(f => { if (f.type === 'virtual' && String(f.id).indexOf('v:k:') === 0) have.push(String(f.id).slice(4)); });
        for (const z of have) if (z !== 'THUMB' && !want[z]) pad.release('k:' + z);
        if (seg < 0 && have.indexOf('THUMB') >= 0) pad.release('k:THUMB');
        // 再按要的
        for (const z in want) {
            if (have.indexOf(z) >= 0) continue;
            const c = toScreen(boardZoneCenter(CLARINET_ZONES, z));
            pad.press('k:' + z, c.x, c.y);
        }
        if (seg >= 0) {
            const c = toScreen(segmentCenter(THUMB_ZONE, seg));
            if (have.indexOf('THUMB') >= 0) pad.move('k:THUMB', c.x, c.y); else pad.press('k:THUMB', c.x, c.y);
        }
        if (blow === true && !pad.fingers.has('v:blow')) { const c = toScreen({ x: BLOW_ZONE.cx, y: BLOW_ZONE.cy }); pad.press('blow', c.x, c.y); }
        if (blow === false && pad.fingers.has('v:blow')) pad.release('blow');
        return screen.game.state;
    }
    /** 給擺設測試模式的標籤（boot.js）：孔、鍵、拇指長條、出聲都是畫的，不是 Pixi 的鈕，也不能壓。斜的長條切成小段各給一個框，整條的外框會多算很多空的地方。 */
    function zoneBoxes() {
        const out = [];
        for (const z of CLARINET_ZONES) {
            if (z.kind !== 'thumb') { out.push(boardBox(zoneBounds(z))); continue; }
            const n = 12, a = z.angle * Math.PI / 180;
            for (let i = 0; i < n; i++) {
                const ly = ((i + 0.5) / n - 0.5) * z.h;
                out.push(boardBox(zoneBounds(Object.assign({}, z, { cx: z.cx - ly * Math.sin(a), cy: z.cy + ly * Math.cos(a), h: z.h / n }))));
            }
        }
        return out;
    }
    screen.tagHints = () => ({ blocks: zoneBoxes() });
    screen.game = {
        get state() {
            const r = readout(), st = settle.state, fingers = [];
            pad.fingers.forEach(f => fingers.push({ id: f.id, type: f.type, zone: f.zone, start: f.startZone }));
            const pressed = pressedIds();
            return {
                pressed, mask, masked: idsOf(mask),
                note: r.known ? { midi: r.midi, name: r.name, label: r.label, verified: r.verified, rules: r.rules } : null,
                written: r.midi, name: r.name, sounding: r.sounding, real: r.real, known: r.known, hint: r.hint,
                breath: st.blowing, blowing: st.blowing, tone, soundingMidi, blowFingers: blowCount,
                thumb: (() => { const s = []; for (const k in fingerSegments()) s.push(SEG_NAMES[+k]); return s; })(),
                settle: { quiet: settle.quiet, max: settle.max, waiting: st.pending || st.startPending, polling: waiting, via: { frame: via.frame, timer: via.timer }, clock: lag === null ? 'now' : 'event', lag, stall: { holds: stall.holds, maxGap: stall.maxGap }, changes: st.changes, starts: st.starts, log: log.slice(), moves: moves.slice() },
                attacks: counts.attacks, glides: counts.glides, airs: counts.airs, stops: counts.stops,
                fingers, names: bar.mode,
                keyWords: (() => { const o = {}; for (const id in keyLabels) o[id] = keyLabels[id].text; return o; })(),
                shown: { big: big.text, real: real.text, hint: hintT.visible ? hintT.text : '' },
                helpOpen: helpOpen(), muted: isMuted(), muteShown: mute.visible,
                pixiTaps, lastTap, listening: pad.listening, pad: pad.stats,
                keys: kb.held, keyboard: { listening: kb.listening, seen: kb.seen, stats: kb.stats },
                keyHints: (() => { const o = {}; for (const id in keyHints) if (keyHints[id].t.visible) o[id] = keyHints[id].t.text; return o; })(),
                fingerLabels: (() => { const o = {}; for (const id in fingerLabels) o[id] = fingerLabels[id].t.visible ? fingerLabels[id].t.text : ''; return o; })(),
                captions: captions.map(c => c.t.text)
            };
        },
        get voice() {
            const v = voice || lastVoice;
            return { info: v ? v.info : { voices: 0, peak: 0, stolen: 0, attacks: 0, lastFreq: 0, tone: false, air: 0 }, live: !!voice };
        },
        // 規格 S4 列的名字（跟 state 裡同一份，直接拿）
        get pressed() { return pressedIds(); },
        get note() { return screen.game.state.note; },
        get hint() { return readout().hint; },
        get breath() { return settle.state.blowing; },
        get settle() { return log.slice(); },
        get bus() { return bus; },
        /** 一區的中心（畫面座標）；長條是中間那一段。 */
        zoneCenter(id) { const c = boardZoneCenter(CLARINET_ZONES, zoneOfKey(id)); return c ? toScreen(c) : null; },
        /** 左拇指長條某一段的中心：'T'、'T+REG'（也收 'T+R'）、'REG'（也收 'R'）。 */
        thumbCenter(name) {
            const n = name === 'T+R' ? 'T+REG' : name === 'R' ? 'REG' : name;
            const i = SEG_NAMES.indexOf(n);
            return i < 0 ? null : toScreen(segmentCenter(THUMB_ZONE, i));
        },
        blowCenter() { return toScreen({ x: BLOW_ZONE.cx, y: BLOW_ZONE.cy }); },
        /** 板子上任一點（板子公分）→ 畫面座標。 */
        boardPoint(x, y) { return toScreen({ x, y }); },
        get orientation() { return orientation(); },
        /** 裝置最下面那一條裡的畫面座標：橫向跟板子的 x（公分）對齊，高度是 Frame 由下往上的比例（0.02＝最下面 2%）。 */
        edgePoint(bx, ratio) {
            const p = frame.fromWorld(toScreen({ x: bx, y: CLARINET_BOARD.h })), r = frame.rect;
            const w = frame.toWorld(p.x, r.yMin + r.height * (ratio === undefined ? 0.02 : ratio));
            return { x: w.x, y: w.y };
        },
        /** 板子上一個確定沒有控制的點（離每一區都超過 0.6 公分、不在最下面 10%）→ 畫面座標。 */
        blankPoint() {
            let best = null, bestD = -1;
            for (let x = 0.5; x <= CLARINET_BOARD.w - 0.5; x += 0.25) for (let y = 0.5; y <= CLARINET_BOARD.h * 0.9; y += 0.25) {
                let d = Infinity;
                for (const z of CLARINET_ZONES) d = Math.min(d, zoneDistance(z, x, y));
                if (d > 0.6 && d > bestD) { bestD = d; best = { x, y }; }
            }
            return best ? toScreen(best) : null;
        },
        /** 鈕的中心：Back、Names、Help、HelpClose。 */
        buttonCenter(name) {
            if (name === 'HelpClose') { const c = bar.helpSheet.panel.nodes.filter(n => n.label === 'Close')[0]; return c ? center(c) : null; }
            const b = buttons[name];
            return b ? center(b) : null;
        },
        press(id, x, y) { const f = pad.press(id, x, y); return f ? f.zone : null; },
        move(id, x, y) { const f = pad.move(id, x, y); return f ? f.zone : null; },
        release(id) { return !!pad.release(id); },
        cancel() { return pad.cancel(); },
        releaseAll() { return pad.releaseAll('manual'); },
        finger,
        setFingering(ids, blow) { return finger(ids, blow === undefined ? undefined : !!blow); },
        get settleConfig() { return { quiet: SETTLE_QUIET, max: SETTLE_MAX }; },
        /** 鍵盤對照：{ code: 控制名 }（T、REG 是拇指長條的兩個鍵；BLOW＝出聲）。 */
        get keymap() { return Object.assign({}, CLARINET_KEYMAP); },
        /** 模擬一個鍵（event.code），走跟真鍵盤同一條路。 */
        key(code, down) { return kb.key(code, !!down); },
        layout
    };
    return screen;
}
