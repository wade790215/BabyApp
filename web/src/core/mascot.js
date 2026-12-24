// 蜂蜜小熊：每個畫面角落都有牠，平常慢慢呼吸、眨眼，有事發生就換表情、跳一下，過一會兒回到待機；
// 講話的時候嘴巴會跟著聲音開合，自由玩的畫面上沒事還會東張西望、歪一下頭。
// 對應 Unity 的 Mascot ＋ DraggableWidget ＋ Builder 的 CreateMascot。
//
// 小熊是一片一片疊起來的（2026-12-06 拆片；2026-12-11 整隻重畫，同一天手、腳、耳朵也各自拆成一片：
// 片是 tools/bear-rig.py 照 tools/paper-scenes/bear.js 用程式畫出來的，每一片在哪、每個表情怎麼擺、
// 小熊身上常用的點都在它產生的 mascotrig.js（第 2 版），這裡不寫任何像素座標）：
//
//   Mascot（整隻：呼吸、嚼、跟拍子、跳、拖曳都是動這一個，跟拆片之前一樣）
//     Art（正中間的正方形＝原本那張小熊圖的範圍）
//       Figure    整隻小熊：坐下（睡覺）、踮起來（開心）是把這一層往下、往上移
//         ArmBackL、ArmBackR    手在身體後面時用的（開心、驚訝舉著的手）。每隻手有後面、中間、前面三個節點，
//                               同時只開一個（表情決定哪一個），都繞著肩膀轉
//         LegL、LegR            腿（坐著的時候藏起來）
//         Body                  身體（站著的／坐著的＝含朝前的腳掌）
//         ArmMidL、ArmMidR      手在身體前面、頭後面（垂著的時候）
//         Head      「頭」這個位置：繞著脖子轉
//           EarL、EarR  耳朵（在頭的後面，繞耳根轉：開心時翹起來、沒事偶爾抖一下）
//           HeadImage   頭的圖
//           EyeL、EyeR  眼睛那一格（裡面一顆圓點 Pupil：看旁邊＝移它、驚訝＝放大它；眨眼＝把整格壓扁。
//                       位置表有給眼白 white 的話會多一張 White，現在這隻的眼睛是實心圓點、沒有眼白）
//           LidL、LidR  閉著的眼睛那兩道弧線（開心、睡覺，還有眨眼閉上的那一格）
//           Mouth       這個表情的嘴        Talk   講話張開的嘴（「o」，照聲音大小拉長）
//           NoseWear、FaceWear、HeadWear   配件三層：在頭裡面，所以跟著頭歪
//           HeadOverlay                    別的畫面要貼在頭上的東西（照顧小熊的泡泡、OK 繃、那撮毛）；有人要才建
//         ArmFrontL、ArmFrontR  手在頭前面（想事情時托著臉的那隻；這一張有一圈深色的邊，不然黃手疊在黃臉上看不見）
//         BodyOverlay           同上，貼在身體上的；不跟著頭歪，跟著整隻坐下
//
// 換表情不是瞬間換：手、頭、耳朵用 POSE_BLEND 秒轉過去（眼睛和嘴是直接換）。
// 拆片的圖不在（rig_head 沒有）或位置表不是第 2 版的話退回整張的圖：照樣能玩，只是不會眨眼、不會動嘴、手不會動。
import * as ui from './ui.js';
import * as rt from './runtime.js';
import * as assets from './assets.js';
import { prefs } from './settings.js';
import { Outfit, Prompts } from './data.js';
import { VoiceService } from './audio.js';
import { Fur } from './fur.js';
import { isFreePlay } from './ambient.js';
import { RIG } from './mascotrig.js';

export const Pose = { Idle: 'idle', Happy: 'happy', Surprised: 'surprised', Think: 'think', Sleep: 'sleep' };

const BREATH_AMOUNT = 0.015;
const CHEW_AMOUNT = 0.05;
const CHEW_SPEED = 22;
const BOP_AMOUNT = 0.06;
const BOP_SECONDS = 0.22;
const SWAY_DEGREES = 4;
const SWAY_SPEED = 40;
// 多久沒人碰螢幕就招手說「來玩吧」。60 秒：小孩發呆也是在玩，不要一直催
const IDLE_NUDGE_SECONDS = 60;

// ----- 手、耳朵的動作。都是起始值，等使用者和小孩看過再調 -----
const POSE_BLEND = 0.15;          // 換表情時手、頭、耳朵花幾秒轉過去
const ARM_BREATH = 2;             // 呼吸時兩隻手跟著往外擺幾度
const ARM_BOP = 12;               // 跟拍子時頭歪向哪邊、哪邊的手抬幾度
const ARM_JUMP = 20;              // 跳起來時兩隻手往上抬幾度
const EAR_UP = { happy: 6 };      // 哪個表情耳朵翹幾度
const WAVE_LOW = 58, WAVE_HIGH = 96;   // 揮手：手抬到這兩個角度之間來回（手掌剛好在臉頰旁邊露出來）
const WAVE_BEAT = 0.22;           // 揮一下（往上或往下）幾秒
const STEP_LIFT = 34, STEP_ARM = 16;   // 走路：腳抬多高（1024 圖上的像素）、手前後擺幾度（跟場景裡的角色一樣，dollmoves.js 的 gait）
const STEP_IN = 0.1, STEP_OUT = 0.15;  // 開始走、停下來各花幾秒接過去
const WAVE_IN = 0.18;             // 手舉起來、放回去各幾秒
const EAR_TWITCH = 9;             // 耳朵抖一下幾度
const EAR_TWITCH_SECONDS = 0.38;
const FIDGET_EAR = 0.25;          // 待機小動作裡有多少次是「抖一下耳朵」（其他是看旁邊、歪頭）
const LAYERS = ['back', 'mid', 'front'];
const BLEND_KEYS = ['armL', 'armR', 'rot', 'shiftX', 'shiftY', 'drop', 'ear'];

// ----- 眨眼、待機小動作、講話動嘴的節奏。都是起始值，等使用者和小孩看過再調 -----
// 眨眼（每個畫面都有；只有眼睛睜著的待機和思考會眨）：閉得快、開得慢
const BLINK_EVERY = [3, 6];       // 隔幾秒眨一次（隨機）
const BLINK_TWICE = 0.2;          // 連眨兩下的機率
const BLINK_CLOSE = 0.07, BLINK_SHUT = 0.05, BLINK_OPEN = 0.12, BLINK_BETWEEN = 0.15;
const BLINK_SQUASH = 0.12;        // 眼睛壓扁到剩多少才換成閉眼的弧線
// 待機小動作（只有自由玩的畫面、只在待機的表情）：看旁邊、歪頭、或兩個一起
const FIDGET_EVERY = [5, 10];
const FIDGET_CALM = 2;            // 剛做完別的反應（換表情、跳、嚼）之後幾秒內不做
const FIDGET_TILT = 4;            // 歪頭幾度；不要超過 6（身體藏在頭後面的那一段只夠到那裡）
const FIDGET_LOOK = 8;            // 眼睛的圓點移多遠（1024 那張圖上的像素）
const FIDGET_IN = 0.3, FIDGET_OUT = 0.35, FIDGET_STAY = [0.8, 1.6];
// 講話動嘴：聲音的大小（VoiceService.mouthLevel，0～1）→ 閉／小開／大開三格
const TALK_SHAPES = [null, [0.9, 0.55], [1.05, 1.0]]; // 「o」那張嘴的寬、高各放大幾倍
const TALK_OPEN = [0.15, 0.55];   // 音量超過這個就開到下一格
const TALK_CLOSE = [0.08, 0.40];  // 掉到這個以下才退回上一格（跟上面錯開，才不會在邊界上一直抖）
const TALK_HOLD = 0.07;           // 每一格至少停多久
const TALK_RISE = 0.03, TALK_FALL = 0.08; // 音量平滑：張開快、閉上慢

/** 小熊圖的路徑（現在的毛色，或指定的 fur）；沒有那個表情就退回待機圖。整張的圖：換裝頁的毛色格在用。 */
export function poseArt(pose, fur) {
    return Fur.path(assets.art('mascot', 'mascot_' + pose) || assets.art('mascot', 'mascot_idle'), fur);
}

const rigged = () => RIG.version === 2 && !!assets.art('mascot', 'rig_head');
// 帶毛的幾片（頭、耳朵、身體、手、腿；位置表的 furry）要跟著毛色換；五官不帶毛，每種毛色共用同一張
const FURRY_PARTS = new Set(RIG.furry || []);
const FURRY = name => FURRY_PARTS.has(name);
const partArt = (name, fur) => (FURRY(name) ? Fur.path(assets.art('mascot', name), fur) : assets.art('mascot', name));
/** 這一片在「整張圖最長邊是 maxSize」的小熊身上要載多大。 */
const partMax = (name, maxSize) => Math.ceil(Math.max(RIG.parts[name][2], RIG.parts[name][3]) * maxSize / RIG.size);

// 小熊的圖是常駐的（大小兩種尺寸），換表情才不會等。換毛色時新顏色那幾片先備好、
// 舊顏色那幾片放掉常駐（之後記憶體不夠才會真的被丟），所以同時常駐的帶毛的片永遠只有一種顏色。
const SIZES = [512, 1024];

function artList(fur, furry) {
    const list = [];
    if (!rigged()) {
        if (furry) for (const pose of Object.values(Pose)) for (const size of SIZES) list.push([poseArt(pose, fur), size]);
        return list;
    }
    for (const name of Object.keys(RIG.parts)) {
        if (FURRY(name) !== furry) continue;
        for (const size of SIZES) list.push([partArt(name, fur), partMax(name, size)]);
    }
    return list;
}

/** 開機時要先載好的小熊圖：[路徑, 最長邊] 的陣列。 */
export function mascotArt(fur) {
    return [...artList(fur, true), ...artList(fur, false)];
}

Fur.prepareWith(async (next, before) => {
    await assets.preload(artList(next, true));
    // 等圖的時候可能又被換回原本那個顏色了（蜂蜜→粉紅→蜂蜜連點）：那就不能把它放掉
    if (before === Fur.current) return;
    // 只放掉帶毛的：五官每種毛色都是同一張，放掉的話之後會被丟、眨眼就會慢半拍
    for (const [path, size] of artList(before, true)) assets.unpin(path, size);
});

const SIDES = ['l', 'r'];
/** 把 node 擺在父物件裡 box（1024 圖上的 [x, y, 寬, 高]）的位置；parentBox 是父物件自己佔的框。 */
function placeBox(node, box, parentBox = [0, 0, RIG.size, RIG.size]) {
    const [px, py, pw, ph] = parentBox;
    node.setAnchors((box[0] - px) / pw, 1 - (box[1] + box[3] - py) / ph, (box[0] + box[2] - px) / pw, 1 - (box[1] - py) / ph);
    node.setSizeDelta(0, 0);
    node.setPos(0, 0);
    return node;
}

/**
 * CreateMascot。anchor、pos 是 [x, y]，size 是邊長。回傳小熊的 Node，上面多了這些：
 *   react(pose, seconds = 1.4, jump = true)  換表情，幾秒後回待機，順便跳一下
 *   chew(seconds)   嚼幾秒        bop() / stopDance()   跟一拍／把頭擺正
 *   jump()          holdSlot(slot) / releaseSlot(slot)  換裝頁用：那個部位先藏著／放出來
 *   wearPose(index) → { x, y, side }：配件戴在這隻身上時的中心（小熊自己的座標）與邊長
 *   onTapped(fn)    點一下（沒有拖）
 *   wear            部位 → 配件那一層的 Node          puppet   眨眼、待機、動嘴的狀態（給 ?debug 看的）
 *   overlay(where)  貼東西在小熊身上的那一層（'head'／'body'）   spot(u, v, where)  小熊圖上的一點現在在哪
 *   point(name)     位置表裡有名字的點（'mouth'、'crown'、'belly'…，RIG.spots）現在在哪
 *   sit(on = true)  坐下／站起來   wave(side = 'r', times = 2)  揮手（那隻手抬到臉頰旁邊來回擺幾下）   paw(side)  那隻手的掌心現在在哪（小熊自己的座標）
 *   step(n)         走路：走的那幾幀每一幀叫一次，n 是走到第幾步（1.5＝第二步走到一半），左右腳輪流抬、手跟著擺；不叫就自己站好
 * options.maxSize：小熊圖的最長邊（角落的小熊 512 就夠，大隻的給 1024）。
 */
export function createMascot(parent, anchor, pos, size, options = {}) {
    const maxSize = options.maxSize || (size > 300 ? 1024 : 512);
    const pieces = rigged();
    const node = ui.child('Mascot', parent);
    ui.place(node, anchor, anchor, pos, [size, size]);
    node.setRaycast(true);

    const art = ui.size(ui.child('Art', node), size, size);
    const figure = ui.stretch(ui.child('Figure', art));
    const base = ui.image('Base', figure, null, { maxSize });   // 沒有拆片的圖時用的那張整隻的圖
    const arms = { l: {}, r: {} };                               // 每隻手三個節點，同時只開一個
    const addArms = layer => {
        for (const side of SIDES) {
            arms[side][layer] = ui.image('Arm' + layer[0].toUpperCase() + layer.slice(1) + side.toUpperCase(), figure, null, { maxSize });
        }
    };
    addArms('back');
    const legs = {}, ears = {};
    for (const side of SIDES) legs[side] = ui.image('Leg' + side.toUpperCase(), figure, null, { maxSize });
    const body = ui.image('Body', figure, null, { maxSize });
    addArms('mid');
    const head = ui.stretch(ui.child('Head', figure));
    head.setPivot(RIG.neck[0] / RIG.size, 1 - RIG.neck[1] / RIG.size);
    for (const side of SIDES) ears[side] = ui.image('Ear' + side.toUpperCase(), head, null, { maxSize });
    const headImage = ui.image('HeadImage', head, null, { maxSize });
    const eyes = {}, pupils = {}, lids = {};
    for (const side of SIDES) {
        const eye = RIG.eyes[side];
        const frame = eye.white ? RIG.parts[eye.white] : eye.box;
        eyes[side] = placeBox(ui.child('Eye' + side.toUpperCase(), head), frame);
        if (eye.white) ui.stretch(ui.image('White', eyes[side], null, { maxSize }));
        pupils[side] = placeBox(ui.image('Pupil', eyes[side], null, { maxSize }), RIG.parts[eye.pupil], frame);
    }
    for (const side of SIDES) lids[side] = ui.image('Lid' + side.toUpperCase(), head, null, { maxSize });
    const mouth = ui.image('Mouth', head, null, { maxSize });
    const talk = ui.image('Talk', head, null, { maxSize });
    addArms('front');

    // 紙娃娃：每個部位一層配件圖疊在臉上（先鼻子、再臉、最後頭頂：眼鏡蓋在紅鼻子上、帽子在最上面）
    const wear = {}; // 部位 → 那一層的 Node
    for (const slot of [...Outfit.SLOTS].reverse()) {
        const layer = ui.image(slot[0].toUpperCase() + slot.slice(1) + 'Wear', head, null, { preserveAspect: true, maxSize: 512 });
        ui.size(layer, 10, 10);
        wear[slot] = layer;
    }
    node.wear = wear;

    let hold = null;
    let jumpRoutine = null;
    let breathPhase = 0;
    let idle = 0;
    let calm = 0; // 多久沒做別的反應了（待機小動作要等牠靜下來）
    let chewLeft = 0;
    let bopLeft = 0;
    let sway = 0;
    let swayTarget = 0;
    let swaySign = 1;
    let jumpHome = { x: 0, y: 0 };
    let jumpLastSet = { x: 0, y: 0 };
    let jumpArc = 0; // 跳到多高了（0～1；手跟著抬）
    let drag = null;
    const held = {}; // 部位 → 是不是先藏著

    const bearSide = () => Math.min(node.w, node.h);
    const unit = () => bearSide() / RIG.size; // 1024 圖上的一個像素在這隻小熊身上是多少

    // ----- 眨眼、待機小動作、講話的狀態 -----
    const puppet = {
        pieces, rigVersion: RIG.version, pose: Pose.Idle, lively: null, sitting: false,
        parts: { base, figure, body, legs, arms, head, ears, headImage, eyes, pupils, lids, mouth, talk },
        blink: { wait: 0, phase: '', t: 0, again: false, count: 0 },
        fidget: { wait: 0, phase: '', t: 0, stay: 0, look: [0, 0], tilt: 0, count: 0 },
        look: [0, 0], tilt: 0,
        mouth: { level: 0, frame: 0, held: 0, switches: 0 },
        // 每一節現在在哪：armL／armR 手轉幾度（逆時針為正，含呼吸、跟拍子、揮手）、rot 頭歪幾度、drop 整隻往下移多少、ear 耳朵翹幾度
        joints: { armL: 0, armR: 0, rot: 0, shiftX: 0, shiftY: 0, drop: 0, ear: 0 },
        blend: { from: null, to: null, t: POSE_BLEND },
        wave: { side: null, t: 0, times: 0, weight: 0, raise: 0, count: 0 },
        step: { at: 0, on: false, weight: 0 },
        ear: { side: null, t: 0, angle: 0, count: 0 }
    };
    node.puppet = puppet;
    const between = range => rt.randomRange(range[0], range[1]);

    const setPart = (target, name) => {
        target.setImage(partArt(name), partMax(name, maxSize));
        return placeBox(target, RIG.parts[name]);
    };
    const info = () => RIG.poses[puppet.pose] || RIG.poses.idle;
    // 坐下時整隻往下移多少：照位置表裡本來就坐著的那個表情（睡覺）
    const SIT_DROP = Math.max(0, ...Object.values(RIG.poses).filter(p => p.sit).map(p => p.drop || 0));
    const eyesOpen = () => !!info().look;
    // 會眨眼的只有待機和思考：開心、睡覺本來就閉著，驚訝是瞪大眼
    const canBlink = () => pieces && (puppet.pose === Pose.Idle || puppet.pose === Pose.Think);

    /** 眼睛現在是睜著（兩顆圓）還是閉著（兩道弧線）；閉著的話用 names 那兩張、擺在 at 給的位置。 */
    const setEyes = (open, names, drop = null) => {
        for (const side of SIDES) {
            eyes[side].setActive(open);
            lids[side].setActive(!open);
            if (open) continue;
            const name = names[side];
            lids[side].setImage(partArt(name), partMax(name, maxSize));
            const box = RIG.parts[name];
            if (drop === null) placeBox(lids[side], box);
            else {
                // 眨眼那一格：弧線放在這隻眼睛的中心往下一點
                const c = RIG.eyes[side].center;
                placeBox(lids[side], [c[0] - box[2] / 2, c[1] + drop - box[3] / 2, box[2], box[3]]);
            }
        }
    };

    /** 這個表情每一節要擺到哪。 */
    const targetOf = p => ({
        armL: p.arm.l, armR: p.arm.r, rot: p.rot || 0,
        shiftX: p.shift ? p.shift[0] : 0, shiftY: p.shift ? p.shift[1] : 0,
        drop: (p.drop || 0) + (puppet.sitting && !p.sit ? SIT_DROP : 0), ear: EAR_UP[puppet.pose] || 0
    });

    /** 每一節現在的樣子：表情本身的（換表情時從舊的慢慢轉過去）＋呼吸、跟拍子、跳、揮手、待機小動作。 */
    const applyPose = () => {
        const p = info(), k = unit(), j = puppet.joints, b = puppet.blend;
        const mix = rt.smoothStep(rt.clamp01(b.t / POSE_BLEND));
        const now = {};
        for (const key of BLEND_KEYS) now[key] = rt.lerp(b.from[key], b.to[key], mix);
        figure.setPos(0, -now.drop * k);
        head.setRot(now.rot + puppet.tilt);
        head.setPos(now.shiftX * k, -now.shiftY * k);
        const swing = sway / SWAY_DEGREES;                     // 跟拍子時頭歪到哪了（-1～1）
        const walk = puppet.step, stride = Math.sin(walk.at * Math.PI) * walk.weight;    // 走路：正的是抬左腳那一步
        for (const side of SIDES) {
            const out = side === 'l' ? -1 : 1;                  // 往外抬：畫面左邊那隻是順時針（負的）、右邊那隻是逆時針
            const key = side === 'l' ? 'armL' : 'armR';
            // 托著臉的那隻手（front）只跟著呼吸動一點點：跳、跟拍子時再抬的話手會滑到眼睛上
            const lift = Math.sin(breathPhase) * ARM_BREATH
                + (p.layer[side] === 'front' ? 0 : jumpArc * ARM_JUMP + Math.max(0, swing * out) * ARM_BOP);
            let angle = now[key] + out * lift;
            if (p.layer[side] !== 'front') angle += out * (side === 'l' ? -1 : 1) * stride * STEP_ARM;
            legs[side].setPos(0, Math.max(0, side === 'l' ? stride : -stride) * STEP_LIFT * k);
            const w = puppet.wave;
            if (w.side === side && w.weight > 0) angle = rt.lerp(angle, out * w.raise, w.weight);
            arms[side][p.layer[side]].setRot(angle);
            now[key] = angle;
            ears[side].setRot(out * (now.ear + (puppet.ear.side === side ? puppet.ear.angle : 0)));
        }
        Object.assign(j, now);
        if (!p.look) return;
        for (const side of SIDES) {
            const eye = RIG.eyes[side];
            // 圓點離眼睛中心不能超過 room
            let x = eye.pupilCenter[0] - eye.center[0] + p.look[side][0] + puppet.look[0];
            let y = eye.pupilCenter[1] - eye.center[1] + p.look[side][1] + puppet.look[1];
            const far = Math.hypot(x, y);
            if (far > eye.room) { x *= eye.room / far; y *= eye.room / far; }
            x -= eye.pupilCenter[0] - eye.center[0];
            y -= eye.pupilCenter[1] - eye.center[1];
            pupils[side].setPos(x * k, -y * k);
            pupils[side].setScale(p.pupil[side][0], p.pupil[side][1]);
        }
    };

    const setMouth = frame => {
        puppet.mouth.frame = frame;
        mouth.setActive(frame === 0);
        talk.setActive(frame !== 0);
        if (frame) talk.setScale(TALK_SHAPES[frame][0], TALK_SHAPES[frame][1]);
    };

    const calmDown = () => {
        // 眨到一半、歪到一半都直接收掉：睜眼、正視、頭擺回這個表情該在的角度
        puppet.blink.phase = '';
        puppet.blink.wait = between(BLINK_EVERY);
        puppet.fidget.phase = '';
        puppet.fidget.wait = between(FIDGET_EVERY);
        puppet.look = [0, 0];
        puppet.tilt = 0;
        for (const side of SIDES) eyes[side].setScale(1, 1);
    };

    let furShown = null;
    /** 換表情。snap＝不要漸變，直接擺好（剛建好、畫面關掉、換毛色）。 */
    const show = (pose, snap = false) => {
        puppet.pose = pose;
        furShown = Fur.current;
        if (!pieces) {
            base.setImage(poseArt(pose), maxSize);
            return;
        }
        const p = info(), b = puppet.blend;
        // 從現在擺到的地方轉過去（手的部分要扣掉呼吸那些加上去的：直接拿上一次的目標和進度重算）
        const mix = b.from ? rt.smoothStep(rt.clamp01(b.t / POSE_BLEND)) : 1;
        const from = {};
        for (const key of BLEND_KEYS) from[key] = b.from ? rt.lerp(b.from[key], b.to[key], mix) : 0;
        b.to = targetOf(p);
        b.from = snap || !b.from ? { ...b.to } : from;
        b.t = snap ? POSE_BLEND : 0;
        const sit = !!(p.sit || puppet.sitting);
        setPart(body, sit ? RIG.body.sit : RIG.body.stand);
        for (const side of SIDES) {
            legs[side].setActive(!sit);
            for (const layer of LAYERS) arms[side][layer].setActive(layer === p.layer[side]);
        }
        // 揮到一半換成「那隻手托著臉」的表情：揮手直接收掉，不然托著臉的手會跟著擺
        if (puppet.wave.side && p.layer[puppet.wave.side] === 'front') {
            puppet.wave.side = null;
            puppet.wave.weight = 0;
        }
        calmDown();
        setEyes(eyesOpen(), p.lids);
        setPart(mouth, p.mouth);
        applyPose();
    };
    const pivotAt = (target, name, point) => {
        const box = RIG.parts[name];
        return target.setPivot((point[0] - box[0]) / box[2], 1 - (point[1] - box[1]) / box[3]);
    };
    /** 不隨表情換的那幾片（頭、耳朵、腿、手）：剛建好、換了毛色的時候擺一次。 */
    const dressParts = () => {
        setPart(headImage, RIG.head);
        for (const side of SIDES) {
            const up = side.toUpperCase();
            pivotAt(setPart(ears[side], RIG.ears[side]), RIG.ears[side], RIG.joints['ear' + up]);
            setPart(legs[side], RIG.legs[side]);
            for (const layer of LAYERS) pivotAt(setPart(arms[side][layer], RIG.arms[side][layer]), RIG.arms[side][layer], RIG.joints['shoulder' + up]);
        }
    };
    const applyFur = () => {
        if (pieces) dressParts();
        show(puppet.pose, true);
    };

    if (pieces) {
        for (const side of SIDES) {
            const eye = RIG.eyes[side];
            if (eye.white) eyes[side].nodes.find(n => n.label === 'White').setImage(partArt(eye.white), partMax(eye.white, maxSize));
            pupils[side].setImage(partArt(eye.pupil), partMax(eye.pupil, maxSize));
        }
        // 講話張開的嘴：從接著鼻子的那一點往下拉
        const open = 'rig_mouth_surprised', box = RIG.parts[open];
        setPart(talk, open);
        talk.setPivot((RIG.mouthTop[0] - box[0]) / box[2], 1 - (RIG.mouthTop[1] - box[1]) / box[3]);
        talk.setActive(false);
        base.setActive(false);
        dressParts();
    } else {
        ui.stretch(base);
        for (const part of [body, head, legs.l, legs.r, ...SIDES.flatMap(side => LAYERS.map(layer => arms[side][layer]))]) part.setActive(false);
        console.warn('[BabyApp] 沒有拆片的小熊圖（rig_*.png，位置表第 2 版），用整張的：不會眨眼、不會動嘴、手不會動');
    }
    show(Pose.Idle, true);

    const placeWear = (layer, slot) => {
        const index = Outfit.worn(slot);
        const path = index >= 0 ? Outfit.art(index) : null;
        if (!path) {
            layer.setEnabled(false);
            return;
        }
        const it = Outfit.all[index];
        const side = bearSide();
        layer.setAnchors(0.5, 0.5, 0.5, 0.5);
        layer.setPos((it.center.x - 0.5) * side, (it.center.y - 0.5) * side);
        layer.setSizeDelta(it.size * side, it.size * side);
        layer.setRot(it.tilt);
        layer.setImage(path, 512);
        layer.setEnabled(!held[slot]);
    };
    const applyOutfit = () => {
        for (const slot of Outfit.SLOTS) placeWear(wear[slot], slot);
    };

    node.onEnable(() => {
        idle = 0;
        calm = 0;
        puppet.lively = null;
        Outfit.onChanged(applyOutfit);
        applyOutfit();
        // 這個畫面關著的時候毛色可能換過了
        Fur.onChanged(applyFur);
        if (furShown !== Fur.current) applyFur();
    });
    node.onDisable(() => {
        hold = null;
        show(Pose.Idle, true);
        puppet.wave.side = null;
        puppet.wave.weight = 0;
        puppet.step.on = false;
        puppet.step.weight = 0;
        puppet.ear.side = null;
        puppet.ear.angle = 0;
        jumpArc = 0;
        setMouth(0);
        puppet.mouth.level = 0;
        // 跳到一半被關掉，先放回地面，不然下次打開會浮在半空
        if (jumpRoutine) node.setPos(jumpHome.x, jumpHome.y);
        jumpRoutine = null;
        chewLeft = 0;
        bopLeft = 0;
        swayTarget = 0;
        sway = 0;
        node.setRot(0);
        Outfit.offChanged(applyOutfit);
        Fur.offChanged(applyFur);
        for (const slot of Outfit.SLOTS) held[slot] = false;
    });

    // ----- 每幀：眨眼 -----
    const blinkStep = dt => {
        const b = puppet.blink;
        if (!b.phase) {
            b.wait -= dt;
            if (b.wait > 0) return;
            b.phase = 'close';
            b.t = 0;
            b.again = Math.random() < BLINK_TWICE;
        }
        b.t += dt;
        const squash = v => { for (const side of SIDES) eyes[side].setScale(1, v); };
        if (b.phase === 'close') {
            squash(rt.lerp(1, BLINK_SQUASH, rt.smoothStep(b.t / BLINK_CLOSE)));
            if (b.t < BLINK_CLOSE) return;
            setEyes(false, RIG.blink, RIG.blink.drop);
            b.phase = 'shut';
            b.t = 0;
        } else if (b.phase === 'shut') {
            if (b.t < BLINK_SHUT) return;
            setEyes(true);
            squash(BLINK_SQUASH);
            b.phase = 'open';
            b.t = 0;
        } else if (b.phase === 'open') {
            squash(rt.lerp(BLINK_SQUASH, 1, rt.smoothStep(b.t / BLINK_OPEN)));
            if (b.t < BLINK_OPEN) return;
            b.count++;
            if (b.again) {
                b.again = false;
                b.phase = 'between';
                b.t = 0;
            } else {
                b.phase = '';
                b.wait = between(BLINK_EVERY);
            }
        } else if (b.t >= BLINK_BETWEEN) {
            b.phase = 'close';
            b.t = 0;
        }
    };

    // ----- 每幀：待機小動作（看旁邊、歪頭）-----
    const fidgetStep = dt => {
        const f = puppet.fidget;
        // 有別的事在發生：在講話、在嚼、在跟拍子、在跳、被拖著
        const busy = VoiceService.isSpeaking || chewLeft > 0 || bopLeft > 0 || sway !== 0 || swayTarget !== 0
            || rt.isRunning(jumpRoutine) || !!(drag && drag.dragging);
        if (!f.phase) {
            // 靜靜待著的時候才倒數：有別的事、或剛做完別的反應，都先不動
            const quiet = puppet.pose === Pose.Idle && calm >= FIDGET_CALM && !busy;
            if (!quiet) return;
            f.wait -= dt;
            if (f.wait > 0) return;
            if (Math.random() < FIDGET_EAR) {
                // 抖一下耳朵：不看旁邊也不歪頭，抖完就算做完一次
                Object.assign(puppet.ear, { side: Math.random() < 0.5 ? 'l' : 'r', t: 0, angle: 0 });
                f.wait = between(FIDGET_EVERY);
                f.count++;
                return;
            }
            const pick = Math.random(), way = Math.random() < 0.5 ? -1 : 1;
            const looks = pick < 0.45 || pick >= 0.75, tilts = pick >= 0.45;
            // 看旁邊：往左或往右，一半的時候順便往上；歪頭跟看的是同一邊（頭往右歪＝順時針＝負的）
            f.look = looks ? [way * FIDGET_LOOK, Math.random() < 0.5 ? -FIDGET_LOOK * 0.6 : 0] : [0, 0];
            f.tilt = tilts ? -way * FIDGET_TILT : 0;
            f.stay = between(FIDGET_STAY);
            f.phase = 'in';
            f.t = 0;
        } else if (busy && f.phase !== 'out') {
            // 做到一半有別的事（小孩點了、小熊開口講話）：不做完，從現在歪到的地方直接收回來
            const now = f.phase === 'in' ? rt.smoothStep(f.t / FIDGET_IN) : 1;
            f.look = [f.look[0] * now, f.look[1] * now];
            f.tilt *= now;
            f.phase = 'out';
            f.t = 0;
        }
        f.t += dt;
        let amount = 1;
        if (f.phase === 'in') {
            amount = rt.smoothStep(f.t / FIDGET_IN);
            if (f.t >= FIDGET_IN) { f.phase = 'stay'; f.t = 0; }
        } else if (f.phase === 'stay') {
            if (f.t >= f.stay) { f.phase = 'out'; f.t = 0; }
        } else {
            amount = 1 - rt.smoothStep(f.t / FIDGET_OUT);
            if (f.t >= FIDGET_OUT) {
                amount = 0;
                f.phase = '';
                f.wait = between(FIDGET_EVERY);
                f.count++;
            }
        }
        puppet.look = [f.look[0] * amount, f.look[1] * amount];
        puppet.tilt = f.tilt * amount;
    };

    // ----- 每幀：揮手、抖耳朵 -----
    const waveStep = dt => {
        const w = puppet.wave;
        if (!w.side) return;
        w.t += dt;
        const swing = w.times * 2 * WAVE_BEAT, total = swing + WAVE_IN * 2;
        // 舉起來 → 上下擺幾下 → 放回去
        w.weight = rt.smoothStep(rt.clamp01(Math.min(w.t, total - w.t) / WAVE_IN));
        w.raise = rt.lerp(WAVE_LOW, WAVE_HIGH, 0.5 - 0.5 * Math.cos(rt.clamp(w.t - WAVE_IN, 0, swing) / WAVE_BEAT * Math.PI));
        if (w.t >= total) {
            w.side = null;
            w.weight = 0;
            w.count++;
        }
    };
    const earStep = dt => {
        const e = puppet.ear;
        if (!e.side) return;
        e.t += dt;
        const p = e.t / EAR_TWITCH_SECONDS;
        e.angle = p >= 1 ? 0 : Math.sin(p * Math.PI * 2) * EAR_TWITCH * (1 - p * 0.5);
        if (p >= 1) {
            e.side = null;
            e.count++;
        }
    };

    // ----- 每幀：講話動嘴 -----
    const talkStep = dt => {
        const m = puppet.mouth;
        const target = VoiceService.mouthLevel || 0;
        m.level += (target - m.level) * (1 - Math.exp(-dt / (target > m.level ? TALK_RISE : TALK_FALL)));
        m.held += dt;
        if (m.held < TALK_HOLD) return;
        let frame = m.frame;
        if (frame < 2 && m.level > TALK_OPEN[frame]) frame++;
        else if (frame > 0 && m.level < TALK_CLOSE[frame - 1]) frame--;
        if (frame === m.frame) return;
        m.held = 0;
        m.switches++;
        setMouth(frame);
    };

    // 小熊的框大小變了（轉向、視窗大小），配件與頭要重擺
    let lastSide = -1;
    node.onUpdate(dt => {
        const side = bearSide();
        if (side !== lastSide) {
            lastSide = side;
            art.setSizeDelta(side, side);
            applyOutfit();
        }

        // 慢慢呼吸，活著的感覺
        breathPhase += dt * 1.4;
        const s = 1 + Math.sin(breathPhase) * BREATH_AMOUNT;
        let sx = s, sy = 1 + (s - 1) * 0.6;
        // 嚼：上下壓扁、左右微微鼓出去
        if (chewLeft > 0) {
            chewLeft -= dt;
            const k = Math.abs(Math.sin(chewLeft * CHEW_SPEED)) * CHEW_AMOUNT;
            sx *= 1 + k * 0.6;
            sy *= 1 - k;
        }
        // 跳舞：每一拍壓一下（矮一點、胖一點）再彈回來
        if (bopLeft > 0) {
            bopLeft -= dt;
            const k = Math.sin((1 - rt.clamp01(bopLeft / BOP_SECONDS)) * Math.PI) * BOP_AMOUNT;
            sx *= 1 + k * 0.5;
            sy *= 1 - k;
        }
        node.setScale(sx, sy);

        // 左右歪頭
        if (sway !== swayTarget) {
            sway = rt.moveTowards(sway, swayTarget, SWAY_SPEED * dt);
            node.setRot(sway);
        }

        if (pieces) {
            calm += dt;
            if (canBlink()) blinkStep(dt);
            // 這個畫面是不是自由玩的（跟會動的背景同一份清單）：第一次用到才往上找，畫面的名字是 main.js 標的
            if (puppet.lively === null) {
                let p = node.parent;
                while (p && !p.screenName) p = p.parent;
                puppet.lively = !!p && isFreePlay(p.screenName);
            }
            if (puppet.lively) fidgetStep(dt);
            talkStep(dt);
            puppet.blend.t += dt;
            puppet.step.weight = rt.clamp01(puppet.step.weight + (puppet.step.on ? dt / STEP_IN : -dt / STEP_OUT));
            puppet.step.on = false;
            waveStep(dt);
            earStep(dt);
            applyPose();
        }

        // 小孩分心太久，小熊揮揮手、喊一聲把他叫回來
        if (rt.pointer.isDown) idle = 0;
        else idle += dt;
        if (idle >= IDLE_NUDGE_SECONDS) {
            idle = 0;
            node.react(Pose.Happy, 1.6, !pieces);
            node.wave('r', 3);
            if (!VoiceService.isSpeaking) VoiceService.playSequence(Prompts.comeOn);
        }
    });

    /** 換個表情，seconds 秒後回到待機；順便跳一下。 */
    node.react = (pose, seconds = 1.4, jump = true) => {
        idle = 0;
        calm = 0;
        show(pose);
        if (hold) node.stop(hold);
        hold = node.start(function* () {
            yield seconds;
            show(Pose.Idle);
            hold = null;
        });
        if (jump) node.jump();
    };

    /** 嚼幾秒（咔滋咔滋）。只動縮放，不換表情。 */
    node.chew = seconds => {
        idle = 0;
        calm = 0;
        chewLeft = Math.max(chewLeft, seconds);
    };

    /** 跟一拍：壓一下身體，頭換歪另一邊。 */
    node.bop = () => {
        idle = 0;
        calm = 0;
        bopLeft = BOP_SECONDS;
        swaySign = -swaySign;
        swayTarget = SWAY_DEGREES * swaySign;
    };

    node.stopDance = () => {
        bopLeft = 0;
        swayTarget = 0;
    };

    node.jump = () => {
        idle = 0;
        calm = 0;
        // 落地點只在「沒在跳」的時候記，連點時在半空被再叫一次才不會越跳越高
        if (!rt.isRunning(jumpRoutine)) jumpHome = { x: node.posX, y: node.posY };
        else node.stop(jumpRoutine);
        jumpRoutine = node.start(function* () {
            // 小幅慢跳，像點頭，不是彈跳床
            const duration = 0.55, height = 16;
            jumpLastSet = { x: node.posX, y: node.posY };
            let t = 0;
            while (t < duration) {
                t += rt.time.dt;
                const p = rt.clamp01(t / duration);
                // 位置不是我們上一幀放的 → 正在被拖，放棄這一跳、不要把牠拉回原地
                if (node.posX !== jumpLastSet.x || node.posY !== jumpLastSet.y) {
                    jumpRoutine = null;
                    jumpArc = 0;
                    return;
                }
                jumpArc = Math.sin(p * Math.PI);
                jumpLastSet = { x: jumpHome.x, y: jumpHome.y + jumpArc * height };
                node.setPos(jumpLastSet.x, jumpLastSet.y);
                yield;
            }
            node.setPos(jumpHome.x, jumpHome.y);
            jumpRoutine = null;
            jumpArc = 0;
        });
    };

    /** 揮手：side 那隻手（'l' 畫面左邊、'r' 右邊）抬到臉頰旁邊來回擺 times 下再放回去。那隻手正托著臉（想事情）就換另一隻。 */
    node.wave = (side = 'r', times = 2) => {
        if (!pieces) return false;
        const layer = info().layer;
        if (layer[side] === 'front') side = side === 'l' ? 'r' : 'l';
        if (layer[side] === 'front') return false;
        idle = 0;
        calm = 0;
        Object.assign(puppet.wave, { side, t: 0, times: Math.max(1, times), weight: 0, raise: WAVE_LOW });
        return true;
    };

    node.step = at => {
        idle = 0;
        calm = 0;
        puppet.step.at = at;
        puppet.step.on = true;
    };

    /**
     * 坐下／站起來：整隻往下、換成坐著的身體（腳掌朝前）、不畫腿；表情、手、頭照常。
     * 畫面自己決定要不要坐（進畫面時叫），不會自己站起來；睡覺那個表情本來就坐著，不用叫。
     */
    node.sit = (on = true) => {
        if (puppet.sitting === !!on) return;
        puppet.sitting = !!on;
        if (pieces) show(puppet.pose);
    };

    /** 那隻手的掌心現在在哪（小熊自己的座標，pivot 為原點）：拿東西、指東西用，手轉了會跟著。 */
    node.paw = (side = 'r') => {
        if (!pieces) return node.spot(side === 'l' ? 0.3 : 0.7, 0.35, 'body');
        const up = side.toUpperCase(), k = unit();
        const shoulder = RIG.joints['shoulder' + up], palm = RIG.joints['paw' + up];
        return ui.convert(arms[side][info().layer[side]], (palm[0] - shoulder[0]) * k, -(palm[1] - shoulder[1]) * k, node);
    };

    /** 先把這個部位藏起來（造型已經換了，但配件還在飛過來）；落地後叫 releaseSlot。 */
    node.holdSlot = slot => {
        held[slot] = true;
        applyOutfit();
    };

    node.releaseSlot = slot => {
        if (!held[slot]) return;
        held[slot] = false;
        applyOutfit();
    };

    /** Outfit.all[index] 戴在這隻小熊身上時的中心（小熊自己的座標，pivot 為原點）與邊長；頭現在歪著的話也算進去。 */
    node.wearPose = index => {
        const bear = bearSide();
        if (index < 0 || index >= Outfit.all.length) return { x: 0, y: 0, side: 0 };
        const it = Outfit.all[index];
        // 配件是掛在頭上的：先算它在「頭」自己座標裡的位置（頭的原點在脖子），再換回整隻小熊的座標
        const at = ui.convert(head, (it.center.x - head.pivotUV.x) * bear, (it.center.y - head.pivotUV.y) * bear, node);
        return { x: at.x, y: at.y, side: it.size * bear };
    };

    // ----- 照顧小熊用：把東西貼在小熊身上（OK 繃、泡泡、頭頂那撮毛）-----
    // 兩層，都是鋪滿「小熊圖那個正方形」的空 Node，裡面的東西用錨點（0～1，原點左下，跟 Outfit 的 center 同一套）擺：
    //   'head'＝在頭裡面，跟著頭歪，蓋在配件上面；'body'＝在整隻上（蓋在頭上面；小熊坐下時跟著往下）。
    // 第一次要的時候才建。貼了什麼由要的那個畫面自己清，小熊不管。
    const overlays = {};
    node.overlay = where => {
        const key = where === 'head' ? 'head' : 'body';
        if (!overlays[key]) {
            overlays[key] = ui.stretch(ui.child(key === 'head' ? 'HeadOverlay' : 'BodyOverlay', key === 'head' ? head : figure));
        }
        return overlays[key];
    };

    /** 小熊圖上的一點（u、v：0～1，原點左下）現在在哪裡：小熊自己的座標，pivot 為原點。頭上的點會把頭歪著也算進去。 */
    node.spot = (u, v, where) => {
        const bear = bearSide();
        return where === 'head'
            ? ui.convert(head, (u - head.pivotUV.x) * bear, (v - head.pivotUV.y) * bear, node)
            : ui.convert(figure, (u - 0.5) * bear, (v - 0.5) * bear, node);
    };

    /** 位置表裡有名字的點（RIG.spots：mouth、nose、crown、belly…）現在在哪裡：小熊自己的座標。沒有那個名字就回正中間。 */
    node.point = name => {
        const s = (RIG.spots || {})[name];
        return s ? node.spot(s.u, s.v, s.layer) : node.spot(0.5, 0.5, 'body');
    };

    // ----- 可以拖到別處，位置會記住；沒拖、只是點一下的話通知 onTapped -----
    const tapped = [];
    node.onTapped = fn => { tapped.push(fn); return node; };

    if (options.draggable !== false) {
        const key = () => 'widget.' + (node.parent ? node.parent.label + '/' : '') + node.label;
        // 父物件裡錨點的位置（父物件的 pivot 為原點）
        const anchorPoint = () => {
            const r = node.parent.rect;
            return {
                x: r.xMin + (r.xMax - r.xMin) * node.anchorMin.x,
                y: r.yMin + (r.yMax - r.yMin) * node.anchorMin.y
            };
        };
        // 不要讓牠被拖出畫面外
        const clampPos = (x, y) => {
            const r = node.parent.rect;
            const a = anchorPoint();
            const w = node.w, h = node.h;
            return {
                x: rt.clamp(x + a.x, r.xMin + w * 0.5, r.xMax - w * 0.5) - a.x,
                y: rt.clamp(y + a.y, r.yMin + h * 0.5, r.yMax - h * 0.5) - a.y
            };
        };
        let grab = { x: 0, y: 0 };
        node.onEnable(() => {
            if (!prefs.has(key() + '.x')) return;
            const p = clampPos(prefs.getFloat(key() + '.x'), prefs.getFloat(key() + '.y'));
            node.setPos(p.x, p.y);
        });
        drag = ui.draggable(node, {
            onBegin(e) {
                const local = node.parent.fromWorld(e.global);
                const a = anchorPoint();
                grab = { x: node.posX - (local.x - a.x), y: node.posY - (local.y - a.y) };
            },
            onDrag(e) {
                const local = node.parent.fromWorld(e.global);
                const a = anchorPoint();
                const p = clampPos(local.x - a.x + grab.x, local.y - a.y + grab.y);
                node.setPos(p.x, p.y);
            },
            onEnd() {
                prefs.set(key() + '.x', node.posX);
                prefs.set(key() + '.y', node.posY);
            },
            onTap() {
                for (const fn of [...tapped]) fn();
            }
        });
    } else {
        node.onTap(() => { for (const fn of [...tapped]) fn(); });
    }

    return node;
}
