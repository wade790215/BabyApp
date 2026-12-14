// 工地：三台工程車各佔一條區域，手指一按下去那台車就把一個動作從頭做到尾——
// 推土機把土推進土山再倒車回來、吊車把箱子吊到另一邊、挖土機伸手臂挖一鏟土倒到旁邊的土堆。
// 純沙盒：沒有順序、沒有「蓋好了」、不會沒東西可做；動作中再點同一台會被忽略，三台可以同時動。
//
// 推土機與吊車是卡片那張整張圖，能做的只有整台平移、顛一顛，加上程式畫的土與箱子。
// 挖土機例外：圖切成一層一層（履帶、車身、大臂、小臂、鏟斗），手臂三節各自繞自己的關節轉，
// 三支油壓缸是另外的小圖，兩頭對準插銷去擺，手臂一動就跟著伸縮。
// 區域裡所有位置都用「S＝區域的高＝車子正方形的邊長」當單位，從區域左下角算，
// 每次都乘上當下的 S，換螢幕比例不用改數字。三張車圖的輪子底都在圖高 0.15，所以地面線＝0.15 S。
// 做法：協程只改狀態，再由 applyXxx 把狀態擺到畫面上；版面大小變了只要重新 apply，動到一半也不會跑掉。
// 對應 Unity 的 SiteScreen ＋ SiteLane ＋ Builder 的 CreateSiteScreen / CreateDiggerRig。數字全部照抄。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import * as assets from '../core/assets.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, Prompts } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';
import { parentScreen } from '../core/folders.js';

const C = ui.Colors;
const ART_SIZE = 768; // 車圖載多大（最長邊）。車子在畫面上大約是螢幕高的四成，768 夠清楚

// 從車圖上量的位置（0～1，左下角是原點）；換車圖要重量
const HOOK_TIP = { x: 0.91, y: 0.48 };  // 吊車圖上畫好的那個鉤子的底端，繩子從這裡垂下來
const BLADE = { x: 0.06, y: 0.17 };     // 推土機鏟刀最前面貼地的那一點

// 大小（以 S 為單位）
const GROUND_Y = 0.15, BOX_SIZE = 0.15, HOOK_SIZE = 0.08, ROPE_WIDTH = 0.012, MIN_ROPE = 0.03;
const HEAP_STEPS = 2; // 挖土機旁邊那堆土最多長高幾次，之後只會晃
const HILL_WIDTH = 0.70, PILE_WIDTH = 0.40;
const DIGGER_X = -0.05, MOUND_X = 0.79, HEAP_LEFT = 0.98;

// 從挖土機的圖上量的點（1024 的圖上的像素，y 往下）。tools/site-digger-layers.py 切圖用的是同一組，
// Unity 的 SiteScreen 裡也是同一組，三邊要一起改。
const DIGGER_ART = 1024;
const px = (x, y) => ({ x: x / DIGGER_ART, y: 1 - y / DIGGER_ART });
const BOOM_JOINT = px(481, 471);       // 大臂接車身
const STICK_JOINT = px(803, 256);      // 小臂接大臂
const BUCKET_JOINT = px(888.5, 528);   // 鏟斗接小臂
// 三支油壓缸兩頭的插銷：FROM 是缸筒那一頭，TO 是活塞桿那一頭
const BOOM_CYL_FROM = px(511.75, 641.75), BOOM_CYL_TO = px(552, 404);
const STICK_CYL_FROM = px(566.75, 288.5), STICK_CYL_TO = px(780.6, 170);
const BUCKET_CYL_FROM = px(868.5, 301), BUCKET_CYL_TO = px(941.5, 549.5);
// 鏟斗口的正中間往裡面一點（土堆的底貼在這裡），以及鏟斗口在卡片圖上斜了幾度
const BUCKET_MOUTH = px(833, 606.5);
const BUCKET_MOUTH_TILT = 30.9;
// 車身點頭的支點：轉盤頂端的正中間
const NOD_PIVOT = { x: 0.444, y: 0.347 };
// 油壓缸小圖的大小（像素）與釘住的那一頭在小圖上的高度
const BARS = {
    rod: { w: 21, h: 156, pivotY: 3 / 156 },
    cyl: { w: 32, h: 171, pivotY: 16 / 171 },
    cyl_dark: { w: 38, h: 153, pivotY: 3 / 153 }
};

const smooth = p => p * p * (3 - 2 * p);
/** 稍微衝過頭再彈回來。 */
const outBack = p => {
    const c1 = 1.70158, c3 = c1 + 1, q = p - 1;
    return 1 + c3 * q * q * q + c1 * q * q;
};
/** 壓一下再彈回來：0 → 1 → 0。 */
const bump = p => Math.sin(rt.clamp01(p) * Math.PI);
/** 履帶在地上顛：一直是往上的小跳。 */
const rumble = seconds => Math.abs(Math.sin(seconds * 22)) * 0.006;

function* run(seconds, step) {
    let t = 0;
    while (t < seconds) {
        t += rt.time.dt;
        step(rt.clamp01(t / seconds));
        yield;
    }
    step(1);
}

/** 圖上的一點繞著關節轉了幾度之後在哪（都是 0～1 的圖上位置）。 */
function swing(point, joint, degrees) {
    const rad = degrees * rt.DEG2RAD;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const dx = point.x - joint.x, dy = point.y - joint.y;
    return { x: joint.x + dx * cos - dy * sin, y: joint.y + dx * sin + dy * cos };
}

/** 貼滿父物件的一層圖：繞著圖上的某一點（0～1）轉。 */
function hinge(node, pivot, degrees) {
    if (!node) return;
    if (node.pivotUV.x !== pivot.x || node.pivotUV.y !== pivot.y) node.setPivot(pivot.x, pivot.y);
    node.setRot(degrees);
}

/**
 * 一支油壓缸：缸筒的底釘在 from、活塞桿的頭釘在 to，兩支都指向對方，重疊的那一段藏在缸筒裡。
 * 兩張小圖都是直立的（釘住的那一頭在下）、大小是 1024 圖上的像素，所以整個縮成 S／1024。
 */
function strut(cylinder, rod, from, to, s) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x) * rt.RAD2DEG - 90;
    const scale = s / DIGGER_ART;
    cylinder.setPos(from.x * s, from.y * s);
    cylinder.setRot(angle);
    cylinder.setScale(scale);
    rod.setPos(to.x * s, to.y * s);
    rod.setRot(angle + 180);
    rod.setScale(scale);
}

const put = (node, x, y, s) => node.setPos(x * s, y * s);
const resize = (node, w, h, s) => {
    if (node.sizeDelta.x !== w * s || node.sizeDelta.y !== h * s) node.setSizeDelta(w * s, h * s);
};

export function create(parent, app) {
    const screen = ui.screen('SiteScreen', parent);
    const S0 = 378; // 參考解析度下區域的高，只是先擺個大概；真正的大小每次 apply 時照區域的高算

    // 一整片沙地，從畫面底鋪到比上排輪子再高一點：車子是站在地上，不是站在地平線上
    const ground = ui.solid('Ground', screen, C.Sand);
    ui.anchor(ground, [0, 0], [1, 0.565]);

    const siteArt = name => assets.art('site', 'site_' + name);
    const cardArt = id => {
        for (const deck of DeckLibrary.all) {
            for (const card of deck.cards) if (card && card.id === id) return card.image;
        }
        console.warn('[BabyApp] 工地找不到車子的圖 ' + id + '，那台車會是空的。');
        return null;
    };

    /** 一台車的整條區域：整條都吃點擊，手指一按下去就算（不等放開）。區域裡的座標都從左下角算。 */
    function createLane(name, min, max, onPressed) {
        const lane = ui.child(name, screen);
        ui.anchor(lane, min, max);
        lane.setPivot(0, 0);
        lane.onDown(onPressed);
        return lane;
    }

    /** 區域裡的一樣東西：錨在區域左下角、不吃點擊。 */
    function sitePart(node, pivot, size, pos) {
        node.setAnchors(0, 0, 0, 0);
        node.setPivot(pivot[0], pivot[1]);
        node.setSizeDelta(size[0], size[1]);
        node.setPos(pos[0], pos[1]);
        return node;
    }
    const part = (name, lane, path, pivot, size, pos) =>
        sitePart(ui.image(name, lane, path, { maxSize: 512 }), pivot, size, pos);

    /** 工程車：一個正方形的車身，裡面貼滿那張圖（圖另外一層，挖土機才能只轉圖不動車身的位置）。 */
    function vehicle(name, lane, cardId, layered) {
        const body = sitePart(ui.child(name, lane), [0, 0], [S0, S0], [0, 0]);
        const art = layered ? ui.child('Art', body)
            : ui.image('Art', body, cardArt(cardId), { preserveAspect: true, maxSize: ART_SIZE });
        ui.stretch(art);
        return { body, art };
    }

    // 吊車：車身 → 繩 → 箱子 → 鉤（鉤蓋在箱子的吊環上）
    const craneLane = createLane('CraneLane', [0.02, 0.48], [0.56, 0.90], onCranePressed);
    const craneBody = vehicle('CraneBody', craneLane, 'construction_crane', false).body;
    const rope = sitePart(ui.solid('Rope', craneLane, C.Steel), [0.5, 1], [4, 4], [0, 0]);
    rope.setActive(false);
    const box = part('Box', craneLane, siteArt('box'), [0.5, 0], [0.15 * S0, 0.15 * S0], [0.91 * S0, 0.15 * S0]);
    const hook = part('Hook', craneLane, siteArt('hook'), [0.5, 1], [0.08 * S0, 0.08 * S0], [0, 0]);
    hook.setActive(false);

    // 挖土機：旁邊的土堆 → 車身與手臂（一層一層）→ 鏟斗前面那一小堆土（蓋在車前面）
    const diggerLane = createLane('DiggerLane', [0.56, 0.48], [0.98, 0.90], onDiggerPressed);
    const heap = part('Heap', diggerLane, siteArt('pile'), [0.5, 0], [0.5 * S0, 0.5 * S0], [1.23 * S0, 0.15 * S0]);
    const digger = vehicle('DiggerBody', diggerLane, 'construction_excavator', true);
    const diggerBody = digger.body, diggerArt = digger.art;

    // 疊放順序（後面的蓋前面的）：
    //   Under 履帶（不動）
    //   Art 車身以上的框（鏟下去時整個微微點頭）
    //     BoomRod、BoomCylinder 大臂底下那支油壓缸 → Boom 大臂 → Body 車身（蓋住大臂的腳與缸筒的底）
    //     BoomFrame 跟大臂一起轉的空框（小臂要跟著大臂走，又要畫在車身前面，所以另外開一個框排在車身後面）
    //       StickRod、StickCylinder → Stick 小臂
    //         BucketRod、BucketCylinder → BucketDirt 鏟斗裡的土 → Bucket 鏟斗
    const layer = (name, parentNode, sprite) => {
        const node = ui.image(name, parentNode, siteArt('digger_' + sprite), { preserveAspect: true, maxSize: ART_SIZE });
        ui.stretch(node);
        return node;
    };
    const bar = (name, parentNode, sprite) => {
        const info = BARS[sprite];
        const node = ui.image(name, parentNode, siteArt('digger_' + sprite), { maxSize: 256 });
        node.setAnchors(0, 0, 0, 0);
        node.setPivot(0.5, info.pivotY);
        node.setSizeDelta(info.w, info.h);
        node.setScale(S0 / DIGGER_ART);
        return node;
    };
    layer('Under', diggerBody, 'under').toBack();
    const boomRod = bar('BoomRod', diggerArt, 'rod');
    const boomCylinder = bar('BoomCylinder', diggerArt, 'cyl_dark');
    const diggerBoom = layer('Boom', diggerArt, 'boom');
    layer('Body', diggerArt, 'body');
    const boomFrame = ui.child('BoomFrame', diggerArt);
    ui.stretch(boomFrame);
    const stickRod = bar('StickRod', boomFrame, 'rod');
    const stickCylinder = bar('StickCylinder', boomFrame, 'cyl');
    const diggerStick = layer('Stick', boomFrame, 'stick');
    const bucketRod = bar('BucketRod', diggerStick, 'rod');
    const bucketCylinder = bar('BucketCylinder', diggerStick, 'cyl');
    const bucketDirt = ui.image('BucketDirt', diggerStick, siteArt('pile'), { maxSize: 512 });
    bucketDirt.setAnchors(0, 0, 0, 0);
    bucketDirt.setPivot(0.5, 0);
    bucketDirt.setSizeDelta(0.15 * S0, 0.15 * S0);
    bucketDirt.setScale(0);
    const diggerBucket = layer('Bucket', diggerStick, 'bucket');

    const mound = part('Mound', diggerLane, siteArt('pile'), [0.5, 0], [0.28 * S0, 0.36 * S0], [0.79 * S0, 0.15 * S0]);

    // 推土機：土山 → 鏟刀前面的土 → 車身（鏟刀蓋住土的右緣，看起來像頂著）
    const dozerLane = createLane('DozerLane', [0.02, 0.03], [0.80, 0.45], onDozerPressed);
    const hill = part('Hill', dozerLane, siteArt('pile'), [0, 0], [0.70 * S0, 0.70 * S0], [0, 0.15 * S0]);
    const pile = part('Pile', dozerLane, siteArt('pile'), [1, 0], [0.40 * S0, 0.40 * S0], [2.96 * S0, 0.15 * S0]);
    const dozerBody = vehicle('DozerBody', dozerLane, 'construction_bulldozer', false).body;

    // 小熊站在右下角看，不能拖（拖到車子的區域上會擋住點擊），點牠會開心跳一下
    const mascot = createMascot(screen, [0.5, 0.5], [0, 0], 190, { draggable: false });
    ui.anchor(mascot, [0.84, 0.05], [0.98, 0.30]);
    mascot.onTapped(() => mascot.react(Pose.Happy, 0.8));

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.show(parentScreen('site', app)));   // 從門後面那一頁進來的，回那一頁

    // ---------- 狀態 ----------

    // 非 null＝那台車正在動
    let dig = null, push = null, lift = null;
    // 吊車
    let craneAtB = false, craneX = 0, craneBob = 0, ropeLen = 0, sway = 0, boxTilt = 0, boxSquash = 1, boxX = 0;
    let ropeOut = false, boxHeld = false;
    // 推土機
    let dozerX = 0, dozerBob = 0, pileRight = 0, hillSquash = 1;
    let pileScale = { x: 1, y: 1 };
    // 挖土機
    let heapStep = 0, digAngle = 0, bucketFill = 0, moundSquash = 1, heapSquash = 1;
    // 手臂三個關節各轉了幾度（逆時針為正，0＝卡片圖上的姿勢）：大臂對車身、小臂對大臂、鏟斗對小臂
    let boomAngle = 0, stickAngle = 0, curlAngle = 0;

    let clumps = [];
    const cards = { excavator: null, bulldozer: null, crane: null };

    const laneS = lane => Math.max(1, lane.h);
    /** 區域有幾個 S 寬。 */
    const laneW = lane => lane.w / Math.max(1, lane.h);

    /** 每台車的叫聲（經過 deck.soundFor：家長在錄音室錄過的也算）。 */
    const sounds = new Map();

    function findCards() {
        const ids = { construction_excavator: 'excavator', construction_bulldozer: 'bulldozer', construction_crane: 'crane' };
        for (const deck of DeckLibrary.all) {
            for (const card of deck.cards) {
                if (card && ids[card.id]) {
                    cards[ids[card.id]] = card;
                    sounds.set(card, deck.soundFor(card));
                }
            }
        }
    }

    function resetState() {
        craneAtB = false;
        craneX = craneStop(false);
        craneBob = 0;
        ropeLen = 0;
        sway = 0;
        boxTilt = 0;
        boxSquash = 1;
        boxX = boxRestX(false);
        ropeOut = false;
        boxHeld = false;

        dozerX = dozerHome();
        dozerBob = 0;
        pileRight = dozerX + BLADE.x + 0.02;
        pileScale = { x: 1, y: 1 };
        hillSquash = 1;

        heapStep = 0;
        digAngle = 0;
        boomAngle = stickAngle = curlAngle = 0;
        bucketFill = 0;
        moundSquash = 1;
        heapSquash = 1;
    }

    function layout() {
        // 車子閒著的時候，停靠位置跟著區域的寬度走（寬度一變，右邊那個停靠點就不一樣）
        if (!lift) {
            craneX = craneStop(craneAtB);
            boxX = boxRestX(craneAtB);
        }
        if (!push) {
            dozerX = dozerHome();
            pileRight = dozerX + BLADE.x + 0.02;
        }
        applyCrane();
        applyDozer();
        applyDigger();
    }

    // ---------- 共用 ----------

    /** 按下去當下：那台車的聲音（最多 2.5 秒）接名稱，小熊「喔！」一下。 */
    function announce(card) {
        if (card) VoiceService.playCard(sounds.get(card), card.localizedVoice);
        mascot.react(Pose.Surprised, 0.6, false);
    }
    const cheer = () => mascot.react(Pose.Happy, 0.8);

    // ---------- 推土機 ----------

    /** 推到最左邊時車身的位置：土堆剛好整個進到土山裡。 */
    const dozerFar = () => HILL_WIDTH - 0.08 - BLADE.x;
    const dozerHome = () => Math.max(dozerFar() + 0.3, laneW(dozerLane) - 0.97);

    function onDozerPressed() {
        if (push) return;
        announce(cards.bulldozer);
        push = screen.start(pushRoutine());
    }

    function* pushRoutine() {
        const homeX = dozerHome(), far = dozerFar();
        const lead = BLADE.x + 0.02; // 土堆右緣壓住鏟刀尖一點點

        // 發動：左右抖三下
        yield* run(0.20, p => {
            dozerX = homeX + Math.sin(p * Math.PI * 6) * 0.008;
            applyDozer();
        });

        // 往前推：土堆被擠扁一點，跟著鏟刀走
        let clock = 0;
        yield* run(1.60, p => {
            clock += rt.time.dt;
            dozerX = rt.lerp(homeX, far, smooth(p));
            dozerBob = rumble(clock);
            pileRight = dozerX + lead;
            const k = rt.clamp01(p * 4);
            pileScale = { x: rt.lerp(1, 0.92, k), y: rt.lerp(1, 1.08, k) };
            applyDozer();
        });

        // 土進了土山：小土堆縮掉、土山鼓一下，車子頂到反彈一點
        VoiceService.playPage();
        screen.start(run(0.35, p => { hillSquash = 1 + 0.12 * bump(p); applyDozer(); }));
        yield* run(0.25, p => {
            pileScale = { x: rt.lerp(0.92, 0.3, p), y: rt.lerp(1.08, 0, p) };
            dozerX = far + 0.03 * bump(rt.clamp01(p / 0.6));
            dozerBob = 0;
            applyDozer();
        });
        pileScale = { x: 0, y: 0 };

        // 倒車回去
        clock = 0;
        yield* run(1.10, p => {
            clock += rt.time.dt;
            dozerX = rt.lerp(far, homeX, smooth(p));
            dozerBob = rumble(clock);
            applyDozer();
        });
        dozerX = homeX;
        dozerBob = 0;

        // 原位冒出一堆新的土，可以再推
        pileRight = homeX + lead;
        VoiceService.playDoor();
        yield* run(0.30, p => {
            const k = outBack(p);
            pileScale = { x: k, y: k };
            applyDozer();
        });
        pileScale = { x: 1, y: 1 };
        applyDozer();

        push = null;
        cheer();
    }

    function applyDozer() {
        const s = laneS(dozerLane);
        resize(hill, HILL_WIDTH, HILL_WIDTH, s);
        put(hill, 0, GROUND_Y, s);
        hill.setScale(1, hillSquash);

        resize(pile, PILE_WIDTH, PILE_WIDTH, s);
        put(pile, pileRight, GROUND_Y, s);
        pile.setScale(pileScale.x, pileScale.y);

        resize(dozerBody, 1, 1, s);
        put(dozerBody, dozerX, dozerBob, s);
    }

    // ---------- 吊車 ----------

    /** 吊車停在哪：A 在左邊，B 靠右（箱子離區域右緣留一點）。 */
    function craneStop(atB) {
        if (!atB) return 0;
        return Math.max(0.3, laneW(craneLane) - (HOOK_TIP.x + BOX_SIZE * 0.5 + 0.03));
    }
    const boxRestX = atB => craneStop(atB) + HOOK_TIP.x;
    // 鉤子的勾點在鉤圖從上往下 0.75 的地方、箱子的吊環在箱圖從下往上 0.86 的地方
    const HOOK_REACH = HOOK_SIZE * 0.75, RING_HEIGHT = BOX_SIZE * 0.86;
    /** 箱子放在地上時，繩子要放多長才勾得到吊環。 */
    const LOW_ROPE = Math.max(MIN_ROPE, HOOK_TIP.y - GROUND_Y - HOOK_REACH - RING_HEIGHT);

    function onCranePressed() {
        if (lift) return;
        announce(cards.crane);
        lift = screen.start(liftRoutine());
    }

    function* liftRoutine() {
        const toB = !craneAtB;
        const from = craneStop(craneAtB), to = craneStop(toB);
        const low = LOW_ROPE;

        // 鉤子垂下來
        ropeOut = true;
        yield* run(0.50, p => {
            ropeLen = rt.lerp(0, low, 1 - (1 - p) * (1 - p));
            applyCrane();
        });

        // 勾到了：箱子晃一下
        VoiceService.playTap();
        boxHeld = true;
        yield* run(0.20, p => {
            boxTilt = Math.sin(p * Math.PI * 2) * 5 * (1 - p);
            applyCrane();
        });
        boxTilt = 0;

        // 吊起來
        yield* run(0.50, p => {
            ropeLen = rt.lerp(low, MIN_ROPE, smooth(p));
            applyCrane();
        });

        // 開到另一邊：箱子落在後面晃
        const lag = to > from ? -1 : 1;
        let clock = 0;
        yield* run(1.60, p => {
            clock += rt.time.dt;
            craneX = rt.lerp(from, to, smooth(p));
            craneBob = rumble(clock);
            sway = lag * 7 * Math.sin(p * Math.PI);
            applyCrane();
        });
        craneX = to;
        craneBob = 0;

        // 停下來，箱子多晃兩下才靜止
        yield* run(0.30, p => {
            sway = -lag * 3 * Math.sin(p * Math.PI * 2) * (1 - p);
            applyCrane();
        });
        sway = 0;

        // 放下
        yield* run(0.40, p => {
            ropeLen = rt.lerp(MIN_ROPE, low, smooth(p));
            applyCrane();
        });
        VoiceService.playTap();
        boxHeld = false;
        boxX = to + HOOK_TIP.x;
        screen.start(run(0.15, p => { boxSquash = rt.lerp(0.9, 1, p); applyCrane(); }));

        // 鉤子收回去
        yield* run(0.35, p => {
            ropeLen = rt.lerp(low, 0, smooth(p));
            applyCrane();
        });
        ropeOut = false;
        ropeLen = 0;
        craneAtB = toB;
        applyCrane();

        lift = null;
        cheer();
    }

    function applyCrane() {
        const s = laneS(craneLane);
        resize(craneBody, 1, 1, s);
        put(craneBody, craneX, craneBob, s);

        // 繩子從圖上那個鉤子的底端垂下來，整條（繩、鉤、箱子）繞著那一點擺
        const tipX = craneX + HOOK_TIP.x, tipY = craneBob + HOOK_TIP.y;
        const rad = sway * rt.DEG2RAD;
        const dirX = Math.sin(rad), dirY = -Math.cos(rad);

        if (rope.active !== ropeOut) rope.setActive(ropeOut);
        resize(rope, ROPE_WIDTH, ropeLen, s);
        put(rope, tipX, tipY, s);
        rope.setRot(sway);

        if (hook.active !== ropeOut) hook.setActive(ropeOut);
        resize(hook, HOOK_SIZE, HOOK_SIZE, s);
        put(hook, tipX + dirX * ropeLen, tipY + dirY * ropeLen, s);
        hook.setRot(sway);

        resize(box, BOX_SIZE, BOX_SIZE, s);
        if (boxHeld) {
            const hang = ropeLen + HOOK_REACH + RING_HEIGHT;
            put(box, tipX + dirX * hang, tipY + dirY * hang, s);
            box.setRot(sway + boxTilt);
        } else {
            put(box, boxX, GROUND_Y, s);
            box.setRot(boxTilt);
        }
        box.setScale(1, boxSquash);
    }

    // ---------- 挖土機 ----------

    const heapWidth = () => rt.clamp(laneW(diggerLane) - 1.0, 0.30, 0.50);

    function onDiggerPressed() {
        if (dig) return;
        announce(cards.excavator);
        dig = screen.start(digRoutine());
    }

    /** 手臂從現在的姿勢擺到指定的姿勢（三個關節的角度＋車身點頭幾度）。 */
    function* arm(seconds, boom, stick, curl, nod = 0) {
        const b0 = boomAngle, s0 = stickAngle, c0 = curlAngle, n0 = digAngle;
        yield* run(seconds, p => {
            const e = smooth(p);
            boomAngle = rt.lerp(b0, boom, e);
            stickAngle = rt.lerp(s0, stick, e);
            curlAngle = rt.lerp(c0, curl, e);
            digAngle = rt.lerp(n0, nod, e);
            applyDigger();
        });
    }

    function* digRoutine() {
        // 手臂伸出去、鏟斗張開
        yield* arm(0.40, 4, 14, 28);

        // 往下插進前面那一小堆土，車身跟著沉一下
        yield* arm(0.30, -10, 14, 25, -2);

        // 鏟斗往回勾，把土兜起來：鏟斗裡冒出一團土，小土堆被挖掉一點
        VoiceService.playPage();
        screen.start(run(0.30, p => {
            bucketFill = outBack(p);
            moundSquash = rt.lerp(1, 0.85, p);
            applyDigger();
        }));
        yield* arm(0.45, -7, 0, -38, -1);

        // 抬起來，停一下（鏟斗口保持朝上，土才不會倒出來）
        yield* arm(0.45, 12, -6, -36, 1);
        yield 0.15;

        // 伸到旁邊那堆土的上面
        yield* arm(0.55, 2, 48, -80);

        // 鏟斗一翻：土塊掉到土堆上
        screen.start(fling());
        yield* arm(0.22, 2, 48, 5, -1);

        // 等第一塊土落地：土堆被壓一下、長高一點；前面那一小堆土慢慢補回來
        yield 0.20;
        VoiceService.playPage();
        if (heapStep < HEAP_STEPS) heapStep++;
        screen.start(run(0.30, p => {
            heapSquash = 1 - 0.10 * bump(p);
            moundSquash = rt.lerp(0.85, 1, p);
            applyDigger();
        }));

        // 手臂收回來
        yield* arm(0.60, 0, 0, 0);
        boomAngle = stickAngle = curlAngle = digAngle = 0;
        heapSquash = 1;
        moundSquash = 1;
        applyDigger();

        dig = null;
        cheer();
    }

    /** 鏟斗裡那團土變成四塊，一塊接一塊飛出去。 */
    function* fling() {
        yield 0.08;
        // 起點記成區域裡的 S 單位，飛到一半版面變了也不會歪
        const from = ui.convert(bucketDirt, 0, 0, diggerLane);
        const s = laneS(diggerLane);
        const start = { x: from.x / s, y: from.y / s };
        bucketFill = 0;
        applyDigger();
        for (let i = 0; i < 4; i++) {
            screen.start(flyClump(start));
            yield 0.04;
        }
    }

    function* flyClump(start) {
        const clump = ui.image('Clump', diggerLane, siteArt('clump'), { maxSize: 256 });
        clump.setAnchors(0, 0, 0, 0);
        clumps.push(clump);

        const size = rt.randomRange(0.06, 0.08);
        const w = heapWidth();
        const end = {
            x: HEAP_LEFT + w * 0.5 + rt.randomRange(-0.3, 0.3) * w,
            y: GROUND_Y + w * 0.47 * 0.75
        };
        yield* run(0.50, p => {
            const now = laneS(diggerLane);
            clump.setSizeDelta(size * now, size * now);
            clump.setPos(rt.lerp(start.x, end.x, p) * now, (rt.lerp(start.y, end.y, p) + 0.10 * 4 * p * (1 - p)) * now);
            clump.setRot(p * -200);
        });
        clumps = clumps.filter(c => c !== clump);
        clump.remove();
    }

    function clearClumps() {
        for (const clump of clumps) clump.remove();
        clumps = [];
    }

    function applyDigger() {
        const s = laneS(diggerLane);

        const w = heapWidth();
        resize(heap, w, w, s);
        put(heap, HEAP_LEFT + w * 0.5, GROUND_Y, s);
        heap.setScale(1 + 0.05 * heapStep, (1 + 0.15 * heapStep) * heapSquash);

        resize(diggerBody, 1, 1, s);
        put(diggerBody, DIGGER_X, 0, s);
        hinge(diggerArt, NOD_PIVOT, digAngle);

        // 手臂：大臂 → 小臂 → 鏟斗，一節掛在一節底下，各自繞自己的關節轉。
        // 每一層的圖都跟車子的正方形一樣大，所以關節在圖上的位置（0～1）直接當軸心用。
        hinge(diggerBoom, BOOM_JOINT, boomAngle);
        hinge(boomFrame, BOOM_JOINT, boomAngle);
        hinge(diggerStick, STICK_JOINT, stickAngle);
        hinge(diggerBucket, BUCKET_JOINT, curlAngle);

        // 油壓缸：缸筒釘在裡面那一節，活塞桿那一頭的插銷跟著外面那一節繞關節走
        strut(boomCylinder, boomRod, BOOM_CYL_FROM, swing(BOOM_CYL_TO, BOOM_JOINT, boomAngle), s);
        strut(stickCylinder, stickRod, STICK_CYL_FROM, swing(STICK_CYL_TO, STICK_JOINT, stickAngle), s);
        strut(bucketCylinder, bucketRod, BUCKET_CYL_FROM, swing(BUCKET_CYL_TO, BUCKET_JOINT, curlAngle), s);

        // 鏟斗裡的土：畫在鏟斗後面、底貼著鏟斗口，跟著鏟斗轉，只有高出鏟斗口的那一截看得到
        resize(bucketDirt, 0.15, 0.15, s);
        const mouth = swing(BUCKET_MOUTH, BUCKET_JOINT, curlAngle);
        bucketDirt.setPos(mouth.x * s, mouth.y * s);
        bucketDirt.setRot(curlAngle + BUCKET_MOUTH_TILT);
        bucketDirt.setScale(Math.max(0, bucketFill));

        resize(mound, 0.28, 0.36, s);
        put(mound, MOUND_X, GROUND_Y, s);
        mound.setScale(1, moundSquash);
    }

    // ---------- 開關 ----------

    screen.onEnable(() => {
        findCards();
        resetState();
        layout();
        VoiceService.preload(Prompts.comeOn,
            ...Object.values(cards).flatMap(card => (card ? [sounds.get(card), card.localizedVoice] : [])));
        screen.start(function* () {
            // 第一幀版面還沒算好大小，等一幀再排一次
            yield;
            layout();
            yield 0.3;
            VoiceService.playSequence(Prompts.comeOn);
        });
    });
    screen.onDisable(() => {
        screen.stopAll();
        dig = push = lift = null;
        clearClumps();
        resetState();
        layout();
        VoiceService.stopVoice();
    });

    // 螢幕轉向、視窗大小變了：照新的大小重排（正在動的車也一樣，位置都是從狀態算的）
    let lastKey = '';
    screen.onUpdate(() => {
        const key = craneLane.w + 'x' + craneLane.h + 'x' + dozerLane.w + 'x' + diggerLane.w;
        if (key !== lastKey) {
            lastKey = key;
            layout();
        }
    });

    return screen;
}
