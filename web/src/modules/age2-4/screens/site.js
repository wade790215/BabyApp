// 工地（2026-12-14 重做）：三台機械各一個畫面，小孩用手指直接操作——
//   app.show('site', 'digger')  挖土機：手指帶著鏟斗走，伸進土堆就挖一斗、移到砂石車上面就倒進去
//   app.show('site', 'dozer')   推土機：手指往哪，鏟刀就開到哪，把地上的土一路推進土山
//   app.show('site', 'crane')   吊車：手指帶著吊鉤走，碰到箱子的吊環就勾起來，放開就落下去、可以疊高
// 三台共用的規矩（使用者定的）：**按在畫面的哪裡都算**（不用對準機械；右上的回家鈕和小熊除外），機械會動的那一部分往手指去；
// **放開手，機械自己把做到一半的事做完、再收回原位**（永遠不會卡在奇怪的姿勢，也沒有「做錯」）；
// **點一下（沒有拖）＝機械自己做完整的一趟**。沒有按鈕、沒有拉桿、沒有分數、沒有做完；做了什麼只在記憶體，離開就歸零。
// 沒有新的台詞和聲音：進來的時候念一次那台車的名字和叫聲（卡片的），動作是六個木頭聲變音高。
//
// 這支只是殼：背景、小熊、回家鈕、把手指的位置交給那台機械。每台機械自己的玩法在 core/site{digger,dozer,crane}.js，
// 機械怎麼組起來、怎麼動在 modules/age2-4/sitekit.js；每一片的圖和位置是 tools/machine-rig.py 寫的（modules/age2-4/machinerig.js），
// 背景是 python tools/paper-scenes.py site 畫的（modules/age2-4/routinerig.js 的 site：bg 背景、slots[0].v 地面線、bear 小熊站的框）。
// 入口在首頁戶外的最後一頁「工地」（modules/age2-4/homerooms.js 的 site：三台停著的機械各是一個入口）。長按家＝回那裡。
// 被場景蓋住的自由玩畫面：不列在這一組 index.js 的 freePlay.zones，列在 freePlay.covered（小熊沒事照樣東張西望）。
// 規格 docs/specs/2026-12-14-工地操作與戶外兩景.md，研究 docs/research/2026-12-14-工程車操作手勢與分畫面.md。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { RoutineRig } from '../routinerig.js';
import { UNIT } from '../sitekit.js';
import { createDigger } from '../sitedigger.js';
import { createDozer } from '../sitedozer.js';
import { createCrane } from '../sitecrane.js';

const MAKERS = { digger: createDigger, dozer: createDozer, crane: createCrane };
const MACHINE_IDS = Object.keys(MAKERS);
const BG_SIZE = 2048;
const GROUND_V = 0.23;                       // 位置表不見的時候（不該發生）地面線放這裡
const BEAR_BOX = [0.155, 0.015, 0.2956, 0.265];
const VEIL_WAIT = 3;                         // 幕最多等背景幾秒
const TAP_SLOP = 20;                         // 手指移動不到這麼多（CSS 像素）、
const TAP_TIME = 0.5;                        // 而且這麼快就放開，才算「點一下」
const EDGE_DEAD = 0.04;                      // 畫面最下面這一條不接手指（扶著平板的手掌常常靠在底邊，那一下不要變成「第一根手指」）
const SKY = '#cdeafa';

export function create(parent, app) {
    const screen = ui.screen('SiteScreen', parent);

    // 疊放順序：Room（背景、Field＝機械、土、箱子）→ Pad（整個畫面接手指，蓋在機械上面）→ Front（小熊：點牠是牠自己接，不會變成操作機械）→ 回家鈕
    const stage = ui.stretch(ui.child('Stage', screen));
    const room = ui.child('Room', stage);
    const bg = ui.stretch(ui.image('Bg', room, null, { maxSize: BG_SIZE }));
    const bgSides = ui.mirroredSides(bg);    // 比 16:9 寬的螢幕（手機）兩邊接鏡像
    bg.setRaycast(true);                     // 場景蓋住整個螢幕：點擊不要漏到後面那層會動的背景
    const pad = ui.stretch(ui.child('Pad', stage));
    const field = ui.child('Field', room);   // 原點＝畫面正中間的地面線；裡面的單位是設計像素（1 S＝UNIT），大小跟著場景縮放
    const front = ui.child('Front', stage);  // 跟 Room 一樣大、一樣的位置，疊在 Pad 上面
    const mascot = createMascot(front, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 512 });
    mascot.onTapped(() => mascot.react(Pose.Happy, 0.8));

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());    // 回首頁出發的那個地方（工地那一頁那台機械旁邊）

    let machine = null, rig = null, lastId = null, pendingId = null, bgLoading = null, ready = false;
    let pointer = null;                      // 現在按著的那根手指：{ p, t, grabbed }
    const counts = { taps: 0, drags: 0, ignoredTaps: 0 };
    let lastEngine = null;

    function fitRoom() {
        const k = stage._h / 900;
        for (const node of [room, front]) {
            node.anchorMin.x = node.anchorMin.y = node.anchorMax.x = node.anchorMax.y = 0.5;
            node.pivotUV.x = node.pivotUV.y = 0.5;
            node.anchoredPosition.x = node.anchoredPosition.y = 0;
            node.sizeDelta.x = 1600 * k;
            node.sizeDelta.y = 900 * k;
        }
        bgSides.fit(1600 * k, stage._w);
        if (machine) field.setScale(Math.max(0.0001, 900 * k * machine.scale / UNIT));
    }
    stage.layoutFn = fitRoom;

    /** 那張卡（名字、叫聲；家長在錄音室錄過的也算）。 */
    function cardOf(id) {
        for (const deck of DeckLibrary.all) for (const card of deck.cards) if (card && card.id === id) return { card, sound: deck.soundFor(card) };
        return null;
    }

    // 交給機械用的東西
    const ctx = {
        field, owner: screen,
        /** 畫面的半寬是場景高的幾倍（開出畫面外要開多遠）。 */
        edge: () => stage._w / 2 / Math.max(1, stage._h),
        sfx: (name, rate, gain) => VoiceService.playEffect(name, rate, gain),
        /** 那張卡的叫聲（引擎聲）；小熊正在講話就不搶。 */
        engine(cardId) {
            const found = cardOf(cardId);
            lastEngine = cardId;
            if (found && found.sound && !VoiceService.isSpeaking) VoiceService.playSequence(VoiceService.sound(found.sound));
        },
        /** 小熊的反應：happy 開心一下、wow 嚇一跳、wave 揮手。 */
        cheer(kind) {
            if (kind === 'wave') mascot.wave('r', 2);
            else mascot.react(kind === 'wow' ? Pose.Surprised : Pose.Happy, kind === 'wow' ? 1.2 : 0.9, false);
        }
    };

    function clearMachine() {
        if (machine) machine.remove();
        machine = null;
        pointer = null;
        ready = false;
    }

    function setMachine(id) {
        if (!MAKERS[id]) id = MACHINE_IDS[0];
        if (machine && machine.id === id) return;
        clearMachine();
        lastId = id;
        rig = (RoutineRig.site || {})[id] || null;
        const v = rig && rig.slots && rig.slots[0] ? rig.slots[0].v : GROUND_V;
        ui.place(field, [0.5, v], [0.5, v], [0, 0], [0, 0]);
        const box = (rig && rig.bear) || BEAR_BOX;
        ui.anchor(mascot, [box[0], box[1]], [box[2], box[3]]);
        bgLoading = rig ? bgSides.set(assets.art('routines', rig.bg), BG_SIZE) : Promise.resolve(null);
        machine = MAKERS[id](ctx);
        const mine = machine;
        machine.ready.then(() => { if (machine === mine) ready = true; });
        fitRoom();
        room.setSizeDelta(room.sizeDelta.x, room.sizeDelta.y);   // 叫版面重排一次
        front.setSizeDelta(front.sizeDelta.x, front.sizeDelta.y);
    }

    // ---------- 手指 ----------

    const toField = global => { const q = field.fromWorld(global); return { x: q.x / UNIT, y: q.y / UNIT }; };

    function down(global) {
        if (!machine) return;
        const at = pad.fromWorld(global), area = pad.rect;
        // 落在最下面那一條：這根手指整個不認（要放掉，不然它會佔著「第一根手指」的位置，真的手指反而進不來）
        if (at.y < area.yMin + area.height * EDGE_DEAD) { touch.cancel(); return; }
        pointer = { p: toField(global), t: rt.time.now, grabbed: false };
        // 機械正在自己做一趟的時候先不搶：等確定是「拖」或「按住」才接手，單單點一下就不理（讓它做完）
        if (!machine.auto) { machine.grab(pointer.p); pointer.grabbed = true; }
    }
    function drag(global) {
        if (!machine || !pointer) return;
        pointer.p = toField(global);
        if (!pointer.grabbed) { machine.grab(pointer.p); pointer.grabbed = true; }
        if (!pointer.dragged) { pointer.dragged = true; counts.drags++; }
        machine.move(pointer.p);
    }
    function up(global, wasDrag) {
        if (!machine || !pointer) return;
        const was = pointer;
        pointer = null;
        const quick = !wasDrag && rt.time.now - was.t < TAP_TIME;
        if (quick) {
            // 機械正在自己做一趟：不打斷，但還是出一聲，讓小孩知道有點到
            if (machine.auto && !was.grabbed) { counts.ignoredTaps++; VoiceService.playEffect('tap', 1.15, 0.45); return; }
            counts.taps++;
            machine.tap(global ? toField(global) : was.p);
        } else if (was.grabbed) machine.drop();
    }
    const touch = ui.draggable(pad, {
        onDown: e => down(e.global),
        onDrag: e => drag(e.global),
        onEnd: e => up(e.global, true),
        onTap: e => up(e.global, false),
        onCancel: e => up(e.global, true)
    }, TAP_SLOP);

    // 手指不見了（切到別的 App、視窗失焦）：當成放開，機械自己收尾，不會卡在「還按著」
    const lost = () => { if (pointer) { touch.cancel(); up(null, true); } };
    const hidden = () => { if (document.hidden) lost(); };

    screen.onUpdate(dt => {
        if (!machine) return;
        // 機械自己在做的時候按住不放：過了「點一下」的時間就當成要接手
        if (pointer && !pointer.grabbed && rt.time.now - pointer.t >= TAP_TIME) { machine.grab(pointer.p); pointer.grabbed = true; }
        machine.update(dt);
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.site.site ----------

    const screenPoint = p => { const g = field.toWorld(p.x * UNIT, p.y * UNIT); return { x: g.x, y: g.y }; };
    screen.site = {
        get machine() { return machine ? machine.id : null; },
        machines: MACHINE_IDS,
        get ready() { return ready; },
        get room() { return rig ? rig.bg : null; },
        get phase() { return machine ? machine.phase : null; },
        get auto() { return machine ? machine.auto : false; },
        get pointer() { return pointer ? { p: pointer.p, grabbed: pointer.grabbed } : null; },
        get state() { return machine ? machine.state : null; },
        get taps() { return counts.taps; },
        get drags() { return counts.drags; },
        get ignoredTaps() { return counts.ignoredTaps; },
        get lastEngine() { return lastEngine; },
        /** Field 底下現在有幾個節點（離開畫面之後要是 0）。 */
        get nodes() { return field.children.length; },
        /** 場地座標（S）的一點在螢幕的哪裡（給測試發事件用）。 */
        point(x, y) { return screenPoint({ x, y }); },
        /** 那台機械幾個好按的地方（名字看各自的 spots()）在螢幕的哪裡。 */
        center(name) { const s = machine && machine.spots()[name]; return s ? screenPoint(s) : null; },
        get spots() { return machine ? machine.spots() : {}; },
        bearCenter() { const g = mascot.toWorld(0, 0); return { x: g.x, y: g.y }; },
        // 走跟手指一樣的路（座標是場地的 S）
        press(x, y) { down(screenPoint({ x, y })); },
        drag(x, y) { drag(screenPoint({ x, y })); },
        release() { up(null, true); },
        tap(x, y) {
            const g = screenPoint({ x: x === undefined ? 0 : x, y: y === undefined ? 0.5 : y });
            down(g);
            up(g, false);
        },
        /** 版面檢查：problems 要是空的。 */
        layout() {
            const problems = [], W = app.pixi.screen.width, H = app.pixi.screen.height;
            if (!machine) problems.push('沒有機械');
            if (!rig) problems.push('位置表裡沒有這個畫面的背景（python tools/paper-scenes.py site）');
            const spots = machine ? machine.spots() : {}, out = {};
            for (const name of Object.keys(spots)) {
                const g = screenPoint(spots[name]);
                out[name] = [+(g.x / W).toFixed(3), +(g.y / H).toFixed(3)];
                if (g.x < 0 || g.x > W || g.y < 0 || g.y > H) problems.push(name + ' 在畫面外面：' + out[name].join(', '));
            }
            const ground = screenPoint({ x: 0, y: 0 });
            const bear = mascot.toWorld(0, 0);
            if (bear.x < 0 || bear.x > W || bear.y < 0 || bear.y > H) problems.push('小熊在畫面外面');
            return { problems, spots: out, ground: +(ground.y / H).toFixed(3), scale: +field.scaleX.toFixed(4), screen: [W, H] };
        }
    };

    /** app.show('site', 'digger')：main.js 在畫面打開之後叫這個。 */
    screen.open = id => {
        pendingId = id;
        setMachine(id);
    };

    screen.onEnable(() => {
        window.addEventListener('blur', lost);
        document.addEventListener('visibilitychange', hidden);
        // open(id) 是在這之後才被叫的；沒有人叫（直接 app.show('site')）就開上一次的那一台
        pendingId = lastId || MACHINE_IDS[0];
        screen.start(function* () {
            yield null;
            setMachine(pendingId);
            if (app.veil && app.veil.alpha > 0) {
                // 從首頁那台機械拉近進來：幕蓋著天空的顏色，等背景和機械的圖載好才掀
                yield Promise.race([Promise.all([bgLoading, machine.ready]), new Promise(done => setTimeout(done, VEIL_WAIT * 1000))]);
                app.veil.release();
            }
            // 進來的時候念一次這台車：叫聲＋名字
            const found = cardOf(machine.card);
            if (found) VoiceService.playCard(found.sound, found.card.localizedVoice);
            mascot.react(Pose.Happy, 1.0, false);
        });
    });
    screen.mascot = mascot;
    screen.holdsVeil = true;                 // main.js：切到這個畫面的時候幕先不要自己掀，等上面那一段
    screen.veilColor = () => SKY;
    screen.onDisable(() => {
        window.removeEventListener('blur', lost);
        document.removeEventListener('visibilitychange', hidden);
        screen.stopAll();
        clearMachine();
        bgSides.set(null, BG_SIZE);          // 背景那張大圖放掉
        VoiceService.stopVoice();
    });

    return screen;
}
