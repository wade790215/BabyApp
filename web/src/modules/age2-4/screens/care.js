// 照顧小熊：小熊當客人，小孩當醫生、牙醫、理髮師、幫忙洗澡的人。左邊一隻大小熊，右邊幾樣工具，
// 點一下工具、或把它拖到小熊身上，工具就自己飛過去做完那個動作：小熊換表情、說一句、有聲音，
// 有的會留下東西（OK 繃、泡泡、頭頂那撮毛變短）。跟餵小熊是同一種互動，只有一步。
//
// 純沙盒：沒有順序、沒有對錯、沒有分數。做了幾樣之後小熊說「謝謝醫生！」，然後繼續玩——是收尾，不是關卡，
// 身上的東西不會被清掉。離開畫面才清；什麼都不存。
//
// 四個情境共用這一支，差別全在 modules/age2-4/caredata.js：app.show('care', 'doctor')。
// 會讓小孩緊張的工具都走同一個弧線：小熊先說「有一點點怕」→ 做了 →「好了！」（研究與定案在
// docs/research/2026-12-06-生活情境模擬.md）。
//
// 一次只做一個動作：打針那一串（怕 → 戳 → 哎唷 → 好了）中途被別的工具打斷的話，弧線就斷了。
// 忙的時候點別的工具，它會晃一下（按到了），但不會做。
//
// 每個情境有自己的房間（2026-12-07，使用者要「像幼稚園那樣先有一個場景，再去用道具」）：診間、牙醫、理髮店、浴室。
// 房間是 tools/paper-scenes.py care 畫的（跟上幼稚園同一套工具、同一種平塗畫法），圖在 assets/routines/routine_care_*，
// 位置在 modules/age2-4/routinerig.js 的 care 那一段：bg 背景、bear 小熊站的框、slots 櫃子的四格（工具放那裡）、
// pieces 疊在小熊前面的片（浴缸的前半）。場景鋪滿整個螢幕（4:3 的平板左右會裁掉一點），小熊、工具都在場景的座標裡。
// 位置表裡沒有的情境（新加的、還沒畫房間）退回原本的樣子：淡色背景上左邊小熊、右邊幾個盤子。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { Outfit, Prompts } from '../../../core/data.js';
import { Fur } from '../../../core/fur.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { CareScenes, CareSpots } from '../caredata.js';
import { RoutineRig } from '../routinerig.js';

const CLOSE_AFTER = 6;       // 做幾樣之後小熊說謝謝（收尾；之後照樣可以玩）
const TOOL_SCALE = 0.85;     // 工具佔盤子的比例
const SHELF_TOOL_SCALE = 0.92; // 有房間的時候：工具佔櫃子那一格的比例
const BG_SIZE = 2048;        // 房間的背景圖載多大
const VEIL_WAIT = 3;         // 從首頁進來：背景圖最多等幾秒，等不到也先掀幕
const PIECE_SIZE = 1024;     // 疊在小熊前面的片
const BEAR_BOX = [[0.06, 0.08], [0.50, 0.92]];   // 沒有房間的時候小熊的框
const TAP_SLOP = 40;         // 拖不到這麼遠（版面單位）就放手，算點一下
const BACK_OFF = 0.16;       // 工具先停在離小熊多遠的地方（以小熊邊長為單位），再靠上去
const MAX_FOAM = 8;          // 頭上、身上各最多幾顆泡泡
const MAX_BANDAIDS = 2;
const TUFT_STAGES = [1, 0.78, 0.56]; // 頭頂那撮毛的三種長度

// 盤子的位置（錨點），照工具有幾樣挑。右上角留給回家鈕
const SLOT_LAYOUTS = {
    3: [[[0.62, 0.68], [0.84, 0.94]], [[0.56, 0.37], [0.78, 0.63]], [[0.62, 0.06], [0.84, 0.32]]],
    4: [[[0.55, 0.48], [0.71, 0.78]], [[0.73, 0.48], [0.89, 0.78]], [[0.55, 0.12], [0.71, 0.42]], [[0.73, 0.12], [0.89, 0.42]]],
    5: [[[0.55, 0.62], [0.71, 0.86]], [[0.73, 0.62], [0.89, 0.86]], [[0.64, 0.37], [0.80, 0.61]],
        [[0.55, 0.10], [0.71, 0.34]], [[0.73, 0.10], [0.89, 0.34]]]
};

// OK 繃貼哪裡：第一張在打針的手臂上，再貼一張在額頭
const BANDAID_SPOTS = [
    { spot: 'arm', size: 0.085, rot: -20 },
    { spot: 'brow', size: 0.085, rot: 16 }
];
// 泡泡冒在哪：[u 中心, v 中心, u 左右多遠, v 上下多遠]
const FOAM_HEAD = [[CareSpots.top.u, CareSpots.top.v - 0.045, 0.17, 0.04]];
const FOAM_BODY = [[CareSpots.sideL.u, CareSpots.sideL.v + 0.02, 0.025, 0.06], [CareSpots.sideR.u, CareSpots.sideR.v + 0.02, 0.025, 0.06]];

const say = (...keys) => VoiceService.playSequence(...keys.map(key => Prompts.named(key)));

export function create(parent, app) {
    const screen = ui.screen('CareScreen', parent);

    // 建立順序就是疊放順序：房間的背景 → 前面那幾片的影子 → 小熊 → 盤子 → 疊在小熊前面的片 → Field（工具和飛出來的小東西）→ 回家鈕。
    // 全部放在 Room 裡：有房間的時候 Room 是一張鋪滿螢幕的 16:9 場景，沒有的時候就是整個畫面
    const stage = ui.stretch(ui.child('Stage', screen));
    const room = ui.child('Room', stage);
    const bg = ui.stretch(ui.image('Bg', room, null, { maxSize: BG_SIZE }));
    const bgSides = ui.mirroredSides(bg);   // 比 16:9 寬的螢幕（手機）兩邊接鏡像
    const shadows = ui.stretch(ui.child('Shadows', room));
    // 這頁的小熊是工具的目標，被拖走就對不到了，所以不能拖
    const mascot = createMascot(room, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
    ui.anchor(mascot, ...BEAR_BOX);
    mascot.onTapped(() => { if (!busy) mascot.react(Pose.Happy, 0.8); });

    const plates = ui.stretch(ui.child('Plates', room));
    const front = ui.stretch(ui.child('Front', room));
    const field = ui.stretch(ui.child('Field', room));

    // 家＝回「小熊的家」換一個情境；再長按一次才是首頁
    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的

    let scene = null;
    let rig = null;          // 這個情境的房間（位置表的那一筆）；沒有就是 null
    let lastId = null, pendingId = null;
    let items = [];
    let busy = false;
    let touching = null;     // 現在哪一樣工具正碰著小熊（給 ?debug 看）
    let actions = 0;
    let spotTurn = 0;
    let loose = [];          // Field 裡飛著的小東西
    const marks = { bandaids: [], foamHead: [], foamBody: [], tuft: null, tuftStage: 0 };

    // 給 ?debug 看的：__babyapp.app.screens.care.care
    screen.care = {
        get sceneId() { return scene ? scene.id : null; },
        get room() { return rig ? rig.bg : null; },
        /** 版面檢查：小熊和每樣工具（在盤子上的位置）在螢幕上的框，[左, 上, 右, 下]（螢幕的比例）。 */
        layout() {
            const box = (node, w, h) => {
                const a = node.toWorld(-w / 2, h / 2), b = node.toWorld(w / 2, -h / 2);
                const W = app.pixi.screen.width, H = app.pixi.screen.height;
                return [a.x / W, a.y / H, b.x / W, b.y / H].map(n => +n.toFixed(3));
            };
            const out = { bear: box(mascot, mascot.w * 0.46, mascot.h * 0.8) };
            for (const item of items) out[item.tool.id] = box(item.node, item.size, item.size);
            return out;
        },
        get busy() { return busy; },
        get touching() { return touching; },
        get actions() { return actions; },
        get tools() { return items.map(item => item.tool.id); },
        get items() { return items; },
        get marks() {
            return {
                bandaids: marks.bandaids.length, foamHead: marks.foamHead.length, foamBody: marks.foamBody.length,
                tuft: marks.tuft ? TUFT_STAGES[marks.tuftStage] : 0
            };
        }
    };

    const side = () => Math.min(mascot.w, mascot.h);

    // ---------- 版面：有房間就照螢幕的高放滿（跟「一天的流程」同一種鋪法：平板左右裁掉一點，手機兩邊接鏡像） ----------

    function fitRoom() {
        const k = rig ? stage._h / 900 : 0;
        room.anchorMin.x = room.anchorMin.y = room.anchorMax.x = room.anchorMax.y = 0.5;
        room.pivotUV.x = room.pivotUV.y = 0.5;
        room.anchoredPosition.x = room.anchoredPosition.y = 0;
        room.sizeDelta.x = rig ? 1600 * k : stage._w;
        room.sizeDelta.y = rig ? 900 * k : stage._h;
        bgSides.fit(rig ? 1600 * k : stage._w, stage._w);
    }
    // 畫面大小變了（瀏覽器視窗被拉、Safari 的工具列收起來）：櫃子的格子會跟著房間移動，工具的「家」是進場時算的一個點，要重算。
    // 排版當下格子還沒排好，所以只記一筆，下一幀再搬
    let rehome = false;
    stage.layoutFn = () => { fitRoom(); rehome = true; };
    screen.onUpdate(() => {
        if (!rehome) return;
        rehome = false;
        for (const item of items) {
            const at = ui.convert(item.slot, 0, 0, field);
            const size = Math.min(item.slot.w, item.slot.h) * (rig ? SHELF_TOOL_SCALE : TOOL_SCALE);
            if (Math.abs(at.x - item.homePos.x) < 0.5 && Math.abs(at.y - item.homePos.y) < 0.5 && Math.abs(size - item.size) < 0.5) continue;
            item.homePos.x = at.x;
            item.homePos.y = at.y;
            item.size = size;
            item.node.setSizeDelta(size, size);
            if (item.resting()) item.node.setPos(at.x, at.y);   // 正在飛、被拿著的不動它：做完自己會回新的家
        }
    });

    const span = r => [[r.u - r.w / 2, r.v], [r.u + r.w / 2, r.v + r.h]];   // 位置表的一筆 → 錨點（左下、右上）
    const roomArt = name => assets.art('routines', name);

    /** 這個情境的房間：位置表裡有、而且櫃子的格子夠放它的工具才算有。 */
    function roomOf(s) {
        const table = s && (RoutineRig.care || {})[s.id];
        return table && table.slots && table.slots.length >= s.tools.length ? table : null;
    }

    let roomLoading = null;   // 房間的背景圖還在載的話是那個 Promise（從首頁拉近進來的時候，幕等它載好才掀）

    /** 換房間：背景、小熊站哪、疊在小熊前面的片。next 是 null 就收掉房間。已經是這一間就不動。 */
    function setRoom(next) {
        if ((next || null) === rig) return;
        roomLoading = null;
        rig = next || null;
        for (const node of [...shadows.nodes, ...front.nodes]) node.remove();
        // 背景圖載好才淡進來，不要「啪」一下換掉
        bg.stopAll();
        bg.alpha = 0;   // 用整個節點的 alpha：兩邊的鏡像是它的子物件，要一起淡進來
        const loading = bgSides.set(rig ? roomArt(rig.bg) : null, BG_SIZE);
        roomLoading = rig ? loading : null;
        if (rig) {
            bg.start(function* () {
                yield loading;
                let t = 0;
                while (t < 0.2) { t += rt.time.dt; bg.alpha = rt.clamp01(t / 0.2); yield; }
                bg.alpha = 1;
            });
        }
        // 房間蓋住整個螢幕：後面那層會動的背景看不到了，點擊也不要漏下去（不然會戳破看不見的泡泡）
        bg.setRaycast(!!rig);
        if (rig && rig.bear) ui.anchor(mascot, [rig.bear[0], rig.bear[1]], [rig.bear[2], rig.bear[3]]);
        else ui.anchor(mascot, ...BEAR_BOX);
        for (const piece of (rig && rig.pieces) || []) {
            if (piece.shadow) ui.anchor(ui.image('Shadow_' + piece.id, shadows, roomArt(piece.shadow.art), { maxSize: PIECE_SIZE }), ...span(piece.shadow));
            ui.anchor(ui.image('Front_' + piece.id, front, roomArt(piece.art), { maxSize: PIECE_SIZE }), ...span(piece));
        }
        fitRoom();
        room.setSizeDelta(room.sizeDelta.x, room.sizeDelta.y);   // 叫版面重排一次
    }

    /** 小熊身上那一點現在在 Field 座標的哪裡（可以再往右、往上偏一點，單位是小熊的邊長）。小熊在呼吸、在跳，所以每次重算。 */
    function spotPoint(name, right = 0, up = 0) {
        const s = CareSpots[name];
        const p = mascot.spot(s.u + right, s.v + up, s.layer);
        return ui.convert(mascot, p.x, p.y, field);
    }

    // ---------- 飛出來的小東西 ----------

    function drop(node) {
        const at = loose.indexOf(node);
        if (at >= 0) loose.splice(at, 1);
        node.remove();
    }

    /** 從 (x, y) 冒出一個小東西，飛一下就淡掉。o：size、vx、vy、gravity、life、delay、spin、grow。 */
    function particle(path, x, y, o) {
        const node = ui.image('Fx', field, path, { preserveAspect: true, maxSize: 256 });
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [x, y], [o.size, o.size]);
        node.setScale(0);
        loose.push(node);
        node.start(function* () {
            if (o.delay) yield o.delay;
            let t = 0, px = x, py = y, vy = o.vy || 0;
            const vx = o.vx || 0, life = o.life || 1;
            while (t < life) {
                t += rt.time.dt;
                const p = t / life;
                vy += (o.gravity || 0) * rt.time.dt;
                px += vx * rt.time.dt;
                py += vy * rt.time.dt;
                node.setPos(px, py);
                node.setScale(Math.min(1, p * 6) * (1 + (o.grow || 0) * p));
                node.setGAlpha(p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1);
                if (o.spin) node.setRot(o.spin * t);
                yield;
            }
            drop(node);
        });
        return node;
    }

    const between = (a, b) => rt.randomRange(a, b);
    const art = name => assets.art('care', 'care_' + name);
    const bubbleArt = () => assets.art('ambient', 'ambient_bubble');
    const starArt = () => assets.art('ambient', 'ambient_star');

    const effects = {
        hearts(p, s) {
            for (let i = 0; i < 3; i++) {
                particle(art('heart'), p.x + between(-0.05, 0.05) * s, p.y + 0.04 * s,
                    { size: 0.075 * s, vx: between(-30, 30), vy: 150, life: 1.1, delay: i * 0.22 });
            }
        },
        sparkle(p, s) {
            for (let i = 0; i < 4; i++) {
                const a = i * Math.PI / 2 + 0.6;
                particle(starArt(), p.x + Math.cos(a) * 0.07 * s, p.y + Math.sin(a) * 0.07 * s,
                    { size: 0.06 * s, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, life: 0.7, delay: 0.3 + i * 0.05, spin: 120 });
            }
        },
        drops(p, s) {
            for (let i = 0; i < 5; i++) {
                particle(art('drop'), p.x + between(-0.05, 0.05) * s, p.y - 0.02 * s,
                    { size: between(0.03, 0.045) * s, vx: between(-40, 40), vy: 40, gravity: -900, life: 0.7, delay: 0.5 + i * 0.07 });
            }
        },
        mist(p, s) {
            for (let i = 0; i < 6; i++) {
                particle(art('drop'), p.x + 0.10 * s, p.y + 0.05 * s,
                    { size: between(0.022, 0.035) * s, vx: between(-260, -120), vy: between(-40, 120), gravity: -500, life: 0.6, delay: i * 0.09 });
            }
        },
        mouthFoam(p, s) {
            for (let i = 0; i < 3; i++) {
                particle(bubbleArt(), p.x + between(-0.05, 0.05) * s, p.y,
                    { size: between(0.035, 0.05) * s, vx: between(-30, 30), vy: 90, life: 0.9, delay: 0.2 + i * 0.25 });
            }
            effects.sparkle(p, s);
        },
        bits(p, s) {
            for (let i = 0; i < 5; i++) {
                particle(Fur.path(art('bit')), p.x + between(-0.07, 0.03) * s, p.y - 0.03 * s,
                    { size: between(0.035, 0.05) * s, vx: between(-90, 90), vy: 120, gravity: -1100, life: 0.9, delay: i * 0.08, spin: between(-300, 300) });
            }
        },
        wind(p, s) {
            for (let i = 0; i < 4; i++) {
                particle(art('wind'), p.x + 0.02 * s, p.y + between(-0.03, 0.03) * s,
                    { size: 0.10 * s, vx: -0.45 * s, vy: 0, life: 0.55, delay: i * 0.28, grow: 0.3 });
            }
        },
        foamHead() { addFoam(marks.foamHead, 'head', FOAM_HEAD, 3); },
        foamBody() { addFoam(marks.foamBody, 'body', FOAM_BODY, 3); },
        rinse(p, s) {
            for (let i = 0; i < 9; i++) {
                particle(art('drop'), p.x + between(-0.12, 0.12) * s, p.y - 0.03 * s,
                    { size: between(0.03, 0.045) * s, vy: -80, gravity: -900, life: 0.75, delay: i * 0.1 });
            }
            popAllFoam(0.25);
        },
        dry() { popAllFoam(0.1); }
    };

    // ---------- 留在小熊身上的東西 ----------

    function popIn(node, to = 1) {
        node.setScale(0);
        node.start(function* () {
            const seconds = 0.22, c1 = 1.70158, c3 = c1 + 1;
            let t = 0;
            while (t < seconds) {
                t += rt.time.dt;
                const p = rt.clamp01(t / seconds) - 1;
                node.setScale(to * (1 + c3 * p * p * p + c1 * p * p)); // 稍微衝過頭再彈回來
                yield;
            }
            node.setScale(to);
        });
    }

    function fadeOut(node, seconds = 0.18, grow = 0.3) {
        node.start(function* () {
            const from = node.scaleX;
            let t = 0;
            while (t < seconds) {
                t += rt.time.dt;
                const p = rt.clamp01(t / seconds);
                node.setScale(from * (1 + grow * p));
                node.setGAlpha(1 - p);
                yield;
            }
            node.remove();
        });
    }

    /** 在小熊圖的 (u, v) 貼一張圖，邊長是小熊的 size 倍。用錨點擺，小熊大小變了會跟著。 */
    function stick(layer, path, u, v, size, name) {
        const node = ui.image(name, mascot.overlay(layer), path, { preserveAspect: true, maxSize: 256 });
        ui.anchor(node, [u - size / 2, v - size / 2], [u + size / 2, v + size / 2]);
        return node;
    }

    function addFoam(list, layer, zones, count) {
        for (let i = 0; i < count; i++) {
            if (list.length >= MAX_FOAM) fadeOut(list.shift());
            const [u, v, du, dv] = zones[rt.randomInt(0, zones.length)];
            const bubble = stick(layer, bubbleArt(), u + between(-du, du), v + between(-dv, dv), between(0.05, 0.085), 'Foam');
            list.push(bubble);
            // 一顆一顆冒出來
            bubble.setScale(0);
            const wait = 0.15 + i * 0.2;
            bubble.start(function* () { yield wait; popIn(bubble); });
        }
    }

    function popAllFoam(firstDelay) {
        const all = [...marks.foamHead, ...marks.foamBody];
        marks.foamHead = [];
        marks.foamBody = [];
        all.forEach((bubble, i) => {
            bubble.start(function* () {
                yield firstDelay + i * 0.07;
                VoiceService.playBloop(between(1.2, 1.9));
                fadeOut(bubble, 0.15, 0.5);
            });
        });
    }

    function addBandaid() {
        let place = BANDAID_SPOTS[marks.bandaids.length];
        if (!place) {
            // 貼滿了：最舊的那張換一張新的
            const old = marks.bandaids.shift();
            place = old.place;
            fadeOut(old.node);
        }
        const s = CareSpots[place.spot];
        const node = stick(s.layer, art('bandaid'), s.u, s.v, place.size, 'Bandaid');
        node.setRot(place.rot);
        popIn(node);
        marks.bandaids.push({ node, place });
    }

    function makeTuft() {
        // 一撮毛：根在頭頂。圖的根部在下面正中間（圖高的 0.156），所以以那裡為軸放大縮小、左右擺
        const node = ui.image('Tuft', mascot.overlay('head'), Fur.path(art('tuft')), { preserveAspect: true, maxSize: 512 });
        const s = CareSpots.top, size = 0.24;
        ui.anchor(node, [s.u - size / 2, s.v - 0.156 * size], [s.u + size / 2, s.v + (1 - 0.156) * size]);
        node.setPivot(0.5, 0.156);
        marks.tuft = node;
        marks.tuftStage = 0;
        popIn(node);
    }

    function setTuft(stage) {
        const node = marks.tuft;
        if (!node) return;
        marks.tuftStage = rt.clamp(stage, 0, TUFT_STAGES.length - 1);
        const to = TUFT_STAGES[marks.tuftStage], from = node.scaleX;
        node.start(function* () {
            let t = 0;
            while (t < 0.3) {
                t += rt.time.dt;
                node.setScale(rt.lerp(from, to, rt.smoothStep(t / 0.3)));
                yield;
            }
            node.setScale(to);
        });
    }

    function swayTuft() {
        const node = marks.tuft;
        if (!node) return;
        node.start(function* () {
            let t = 0;
            while (t < 1.2) {
                t += rt.time.dt;
                node.setRot(Math.sin(t * 16) * 14 * (1 - t / 1.2));
                yield;
            }
            node.setRot(0);
        });
    }

    const marking = {
        bandaid: addBandaid,
        tuftDown: () => setTuft(marks.tuftStage + 1),
        tuftUp: () => setTuft(marks.tuftStage - 1),
        tuftSway: swayTuft
    };

    // ---------- 一樣工具 ----------

    function createTool(tool, homePos, size) {
        const node = ui.image('Tool_' + tool.id, field, art(tool.id), { preserveAspect: true, maxSize: 512 });
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [homePos.x, homePos.y], [size, size]);
        const item = { node, tool, size, homePos, working: false, saidBefore: false };
        let anim = null, dragging = false;
        let grab = { x: 0, y: 0 }, dragStart = { x: 0, y: 0 };

        const stopAnim = () => { if (anim) node.stop(anim); anim = null; };
        item.stopAnim = stopAnim;
        /** 乖乖待在自己的位置上（沒在做動作、沒被拿著、沒在滑回去的路上）。 */
        item.resting = () => !item.working && !dragging && !anim;

        /** 從盤子上「啵」地冒出來。 */
        item.popIn = () => {
            stopAnim();
            node.setScale(0);
            anim = node.start(function* () {
                const seconds = 0.25, c1 = 1.70158, c3 = c1 + 1;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / seconds) - 1;
                    node.setScale(1 + c3 * p * p * p + c1 * p * p);
                    yield;
                }
                node.setScale(1);
                anim = null;
            });
        };

        /** 滑回盤子（沒放到小熊身上、或做完了）。途中可以再被抓起來。 */
        item.returnHome = (seconds = 0.25) => {
            stopAnim();
            anim = node.start(function* () {
                const fromX = node.posX, fromY = node.posY, fromScale = node.scaleX, fromRot = node.rot;
                let t = 0;
                while (t < seconds) {
                    t += rt.time.dt;
                    const eased = 1 - Math.pow(1 - rt.clamp01(t / seconds), 3);
                    node.setPos(rt.lerpUnclamped(fromX, homePos.x, eased), rt.lerpUnclamped(fromY, homePos.y, eased));
                    node.setScale(rt.lerpUnclamped(fromScale, 1, eased));
                    node.setRot(rt.lerpUnclamped(fromRot, 0, eased));
                    yield;
                }
                node.setPos(homePos.x, homePos.y);
                node.setScale(1);
                node.setRot(0);
                anim = null;
            });
        };

        /** 小熊正在忙別的：晃一下，讓小孩知道按到了。 */
        item.wobble = () => {
            stopAnim();
            anim = node.start(function* () {
                let t = 0;
                while (t < 0.3) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / 0.3);
                    node.setRot(Math.sin(p * Math.PI * 3) * 9 * (1 - p));
                    node.setScale(1 + 0.08 * (1 - p));
                    yield;
                }
                node.setRot(0);
                node.setScale(1);
                anim = null;
            });
        };

        const letGo = () => {
            // 剛剛拖起來的時候小熊已經先說了「有一點點怕」，沒做成就不用怕了
            // （別樣工具正在動的話不停：現在講話的是它那一句）
            if (item.saidBefore && !busy) VoiceService.stopVoice();
            item.saidBefore = false;
            item.returnHome();
            if (!busy) mascot.react(Pose.Idle, 0, false);
        };

        ui.draggable(node, {
            onDown() {
                if (item.working) return;
                if (busy) { item.wobble(); return; }
                stopAnim();
                // 手指一碰就有反應，還沒放開就知道「我按到了」
                node.setScale(1.08);
            },
            onTap() {
                if (item.working || busy) return;
                node.setScale(1);
                screen.start(use(item, false));
            },
            onBegin(e) {
                if (item.working || busy) return;
                stopAnim();
                dragging = true;
                dragStart = { x: node.posX, y: node.posY };
                node.toFront();
                const local = field.fromWorld(e.global);
                grab = { x: node.posX - local.x, y: node.posY - local.y };
                node.setScale(1.1);
                // 會怕的工具：一拿起來小熊就先說出來
                if (tool.before) {
                    mascot.react(tool.before.pose, 30, false);
                    if (tool.before.line) say(tool.before.line);
                    item.saidBefore = true;
                }
            },
            onDrag(e) {
                if (!dragging || item.working) return;
                const local = field.fromWorld(e.global);
                node.setPos(local.x + grab.x, local.y + grab.y);
            },
            onCancel() {
                // 按下去之後被系統收走（邊緣手勢、通知）：把按下時放大的那一點縮回來
                if (!item.working && !dragging) node.setScale(1);
            },
            onEnd(e) {
                if (!dragging || item.working) return;
                dragging = false;
                // 拖到一半畫面關了：不要在關掉的畫面上開始動作
                if (e.cancelled) { letGo(); return; }
                // 拖到一半，另一根手指點了別的工具：這一樣先放回去
                if (busy) { letGo(); return; }
                // 手抖造成的小拖曳一律當成點一下，不然看起來就是「按了沒反應」
                if (Math.hypot(node.posX - dragStart.x, node.posY - dragStart.y) < TAP_SLOP) {
                    screen.start(use(item, false));
                    return;
                }
                // 判定很寬：手指放在小熊整個框裡，或工具離小熊夠近，都算
                const s = side();
                const center = ui.convert(mascot, 0, 0, field);
                const near = Math.hypot(node.posX - center.x, node.posY - center.y) <= s * 0.55;
                if (mascot.containsWorld(e.global) || near) screen.start(use(item, true));
                else letGo();
            }
        });
        return item;
    }

    // ---------- 用一樣工具 ----------

    /** 工具轉了 rot 度之後，「要碰小熊的那個地方」離工具中心多遠。 */
    function tipOffset(item, rot) {
        const [tx, ty] = item.tool.tip || [0, 0];
        const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
        return { x: (tx * c - ty * s) * item.size, y: (tx * s + ty * c) * item.size };
    }

    /** 沿著工具自己的方向往後退 distance：針筒是「針往後抽」，沒有方向的工具（OK 繃、毛巾）往右上退。 */
    function backedOff(point, item, rot, distance) {
        const off = tipOffset(item, rot);
        const length = Math.hypot(off.x, off.y);
        const ux = length > 1 ? off.x / length : -0.7, uy = length > 1 ? off.y / length : -0.7;
        return { x: point.x - ux * distance, y: point.y - uy * distance };
    }

    /** 工具的頭在 seconds 秒內滑到 pointFn() 那一點（每幀重算，小熊在動也對得上），同時轉到 rotTo 度。 */
    function* glide(item, pointFn, rotTo, seconds, arc = 0) {
        const node = item.node;
        const fromX = node.posX, fromY = node.posY, fromRot = node.rot, fromScale = node.scaleX;
        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const p = rt.clamp01(t / seconds), e = rt.smoothStep(p);
            const rot = rt.lerpUnclamped(fromRot, rotTo, e);
            const target = pointFn(), off = tipOffset(item, rot);
            node.setPos(rt.lerpUnclamped(fromX, target.x - off.x, e),
                rt.lerpUnclamped(fromY, target.y - off.y, e) + Math.sin(p * Math.PI) * arc);
            node.setRot(rot);
            node.setScale(rt.lerpUnclamped(fromScale, 1, e));
            yield;
        }
    }

    /** 工具的頭停在 pointFn() 那一點 seconds 秒；move(t) 可以回 { x, y, rot } 讓它邊停邊動。 */
    function* stay(item, pointFn, rot, seconds, move = null) {
        const node = item.node;
        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const m = move ? move(t) : null;
            const r = rot + (m && m.rot || 0);
            const target = pointFn(), off = tipOffset(item, r);
            node.setPos(target.x - off.x + (m && m.x || 0), target.y - off.y + (m && m.y || 0));
            node.setRot(r);
            yield;
        }
    }

    function playEffects(list) {
        if (!list) return;
        screen.start(function* () {
            let t = 0;
            for (const [name, rate, at] of list) {
                if (at > t) { yield at - t; t = at; }
                VoiceService.playEffect(name, rate);
            }
        });
    }

    function* use(item, dropped) {
        const tool = item.tool, node = item.node;
        busy = true;
        item.working = true;
        item.stopAnim();
        node.toFront();

        const spots = Array.isArray(tool.spot) ? tool.spot : [tool.spot];
        const spotName = spots[spotTurn++ % spots.length];
        const at = tool.at || [0, 0], turn = tool.turn || 0;
        const target = () => spotPoint(spotName, at[0], at[1]);
        const waiting = () => backedOff(target(), item, turn, BACK_OFF * side());

        // 先說出感覺（拖過來的話，拿起來那一刻已經說了）
        if (tool.before && !item.saidBefore) {
            mascot.react(tool.before.pose, 30, false);
            if (tool.before.line) say(tool.before.line);
        }
        item.saidBefore = false;

        // 飛到小熊旁邊；點一下的往上拋一道弧線，已經拖到身上的直接過去
        yield* glide(item, waiting, turn, dropped ? 0.2 : 0.4, dropped ? 0 : 60);
        if (tool.before && tool.before.line) yield* VoiceService.waitForSpeech(0.15, 3);

        // 碰到小熊的那一刻
        const touch = () => {
            touching = tool.id;
            mascot.react(tool.pose, tool.after ? 30 : 1.6, false);
            if (tool.line) say(tool.line);
            playEffects(tool.sfx);
            if (tool.fx) effects[tool.fx](target(), side());
            if (tool.mark) marking[tool.mark]();
        };

        const s = side();
        switch (tool.motion) {
            case 'poke':
                yield* glide(item, target, turn, 0.12);
                touch();
                yield* stay(item, target, turn, 0.3);
                yield* glide(item, waiting, turn, 0.2);
                break;
            case 'count':
                // 輕輕點三下，邊點邊數
                for (let n = 1; n <= 3; n++) {
                    yield* glide(item, target, turn, 0.14);
                    touching = tool.id;
                    if (n === 1) mascot.react(tool.pose, 30, false);
                    VoiceService.playSequence(Prompts.number(n));
                    VoiceService.playEffect('tap', 1.8);
                    yield* stay(item, target, turn, 0.2);
                    yield* glide(item, () => backedOff(target(), item, turn, 0.06 * side()), turn, 0.15);
                    yield* VoiceService.waitForSpeech(0.05, 1.2);
                }
                break;
            case 'scrub':
                yield* glide(item, target, turn, 0.2);
                touch();
                yield* stay(item, target, turn, 1.2, t => ({ x: Math.sin(t * 16) * 0.05 * s }));
                break;
            case 'snip':
                yield* glide(item, target, turn, 0.2);
                touch();
                yield* stay(item, target, turn, 0.6, t => ({ rot: Math.sin(t * 21) * 12 }));
                break;
            case 'tilt':
                yield* glide(item, target, turn, 0.2);
                yield* glide(item, target, turn + 35, 0.2);
                touch();
                yield* stay(item, target, turn + 35, 0.8, t => ({ y: Math.sin(t * 18) * 0.006 * s }));
                break;
            case 'hover':
                yield* glide(item, target, turn, 0.2);
                touch();
                yield* stay(item, target, turn, 1.3, t => ({ x: Math.sin(t * 7) * 0.012 * s, y: Math.sin(t * 11) * 0.008 * s }));
                break;
            default: // press：按著停一下
                yield* glide(item, target, turn, 0.2);
                touch();
                yield* stay(item, target, turn, 0.7, t => ({ y: Math.sin(t * 14) * 0.006 * s }));
        }

        touching = null;

        // 做完之後：沒事了
        if (tool.after) {
            yield* VoiceService.waitForSpeech(0.15, 3);
            mascot.react(tool.after.pose, 1.4, true);
            if (tool.after.line) say(tool.after.line);
        }

        item.working = false;
        item.returnHome(0.35);
        actions++;
        if (actions >= CLOSE_AFTER) yield* closeRoutine();
        busy = false;
    }

    /** 做了幾樣之後：小熊說謝謝。是收尾不是關卡——身上的東西不清，說完繼續玩。 */
    function* closeRoutine() {
        yield* VoiceService.waitForSpeech(0.3, 4);
        VoiceService.playCorrect();
        mascot.react(Pose.Happy, 2.0, true);
        const center = ui.convert(mascot, 0, 0, field), s = side();
        for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3 + 0.3;
            particle(starArt(), center.x + Math.cos(a) * 0.30 * s, center.y + Math.sin(a) * 0.30 * s,
                { size: 0.07 * s, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 1.0, delay: i * 0.06, spin: 160 });
        }
        say(...scene.bye);
        yield* VoiceService.waitForSpeech(0.2, 5);
        actions = 0;
    }

    // ---------- 開一個情境 ----------

    function clear() {
        for (const item of items) item.node.remove();
        items = [];
        for (const node of [...plates.nodes]) node.remove();
        for (const node of loose) node.remove();
        loose = [];
        // 貼在小熊身上的東西整層掃掉，不照清單一個一個拿：正在消失的泡泡和 OK 繃已經不在清單裡了，
        // 離開畫面時它們的動畫停在半路，照清單拿會留一顆半透明的在小熊身上
        for (const layer of ['head', 'body']) {
            for (const node of [...mascot.overlay(layer).nodes]) node.remove();
        }
        marks.bandaids = [];
        marks.foamHead = [];
        marks.foamBody = [];
        marks.tuft = null;
        marks.tuftStage = 0;
        busy = false;
        touching = null;
        actions = 0;
        spotTurn = 0;
    }

    /** 這個情境會被配件擋到的部位先收起來（只是藏，造型沒有改；離開畫面小熊自己會戴回去）。 */
    function hideOutfit(id) {
        const next = CareScenes.find(s => s.id === id) || CareScenes[0];
        for (const slot of Outfit.SLOTS) {
            if (next.hide && next.hide.includes(slot)) mascot.holdSlot(slot);
            else mascot.releaseSlot(slot);
        }
    }

    function* begin(id) {
        clear();
        scene = CareScenes.find(s => s.id === id) || CareScenes[0];
        lastId = scene.id;
        hideOutfit(scene.id);

        // 有房間：工具放在櫃子的格子裡；不然就是原本的盤子
        setRoom(roomOf(scene));
        const shelf = rig ? rig.slots : null;
        const layout = shelf ? shelf.map(span) : SLOT_LAYOUTS[scene.tools.length] || SLOT_LAYOUTS[4];
        const slots = scene.tools.slice(0, layout.length).map((tool, i) => {
            const slot = ui.child('Slot' + i, plates);
            ui.anchor(slot, layout[i][0], layout[i][1]);
            if (!shelf) ui.stretch(ui.image('Plate', slot, assets.art('ui', 'plate'), { preserveAspect: true, maxSize: 512 }));
            return slot;
        });

        const lines = [scene.hi, ...scene.bye];
        for (const tool of scene.tools) lines.push(tool.line, tool.before && tool.before.line, tool.after && tool.after.line);
        VoiceService.preload(...lines.filter(Boolean).map(key => Prompts.named(key)), Prompts.number(1), Prompts.number(2), Prompts.number(3));

        if (scene.tuft) makeTuft();

        // 等盤子的大小算好，工具才知道要放哪、要多大
        yield 0.1;
        for (let i = 0; i < slots.length; i++) {
            const slot = slots[i];
            const item = createTool(scene.tools[i], ui.convert(slot, 0, 0, field), Math.min(slot.w, slot.h) * (rig ? SHELF_TOOL_SCALE : TOOL_SCALE));
            item.slot = slot;
            item.popIn();
            items.push(item);
            yield 0.12;
        }
        mascot.react(Pose.Happy, 1.2, true);
        say(scene.hi);
    }

    /** app.show('care', 'doctor')：main.js 在畫面打開之後叫這個。 */
    screen.open = id => {
        pendingId = id;
        hideOutfit(id);
        setRoom(roomOf(CareScenes.find(s => s.id === id)));   // 房間先鋪好，不等工具
    };

    screen.onEnable(() => {
        // open(id) 是在這之後才被叫的，所以情境晚一點才開；沒有人叫 open（直接 app.show('care')）就開上一次的
        pendingId = lastId || CareScenes[0].id;
        screen.start(function* () {
            yield 0.2;
            if (app.veil && app.veil.alpha > 0) {
                // 從首頁（街上的小店、遊戲間的浴室門）拉近進來：幕蓋著這個房間的牆色，等背景圖載好才掀，不會先看到一片空的
                yield Promise.race([Promise.resolve(roomLoading), new Promise(done => setTimeout(done, VEIL_WAIT * 1000))]);
                app.veil.release();
            }
            yield* begin(pendingId);
        });
    });
    screen.holdsVeil = true;   // main.js：切到這個畫面的時候幕先不要自己掀，等上面那一段
    screen.onDisable(() => {
        screen.stopAll();
        clear();
        setRoom(null);   // 背景那張大圖放掉
        VoiceService.stopVoice();
    });

    return screen;
}
