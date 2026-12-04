// 蜂蜜小熊：每個畫面角落都有牠，平常慢慢呼吸，有事發生就換表情、跳一下，過一會兒回到待機。
// 對應 Unity 的 Mascot ＋ DraggableWidget ＋ Builder 的 CreateMascot。
import * as ui from './ui.js';
import * as rt from './runtime.js';
import * as assets from './assets.js';
import { prefs } from './settings.js';
import { Outfit, Prompts } from './data.js';
import { VoiceService } from './audio.js';
import { Fur } from './fur.js';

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

/** 小熊圖的路徑（現在的毛色，或指定的 fur）；沒有那個表情就退回待機圖。 */
export function poseArt(pose, fur) {
    return Fur.path(assets.art('mascot', 'mascot_' + pose) || assets.art('mascot', 'mascot_idle'), fur);
}

// 小熊的圖是常駐的（大小兩種尺寸、五個表情），換表情才不會等。換毛色時新顏色那十張先備好、
// 舊顏色那十張放掉常駐（之後記憶體不夠才會真的被丟），所以同時常駐的永遠只有一種顏色。
const SIZES = [512, 1024];

/** 開機時要先載好的小熊圖：[路徑, 最長邊] 的陣列。 */
export function mascotArt(fur) {
    const list = [];
    for (const pose of Object.values(Pose)) for (const size of SIZES) list.push([poseArt(pose, fur), size]);
    return list;
}

Fur.prepareWith(async (next, before) => {
    await assets.preload(mascotArt(next));
    // 等圖的時候可能又被換回原本那個顏色了（蜂蜜→粉紅→蜂蜜連點）：那就不能把它放掉
    if (before === Fur.current) return;
    for (const [path, size] of mascotArt(before)) assets.unpin(path, size);
});

/**
 * CreateMascot。anchor、pos 是 [x, y]，size 是邊長。回傳小熊的 Node，上面多了這些：
 *   react(pose, seconds = 1.4, jump = true)  換表情，幾秒後回待機，順便跳一下
 *   chew(seconds)   嚼幾秒        bop() / stopDance()   跟一拍／把頭擺正
 *   jump()          holdSlot(slot) / releaseSlot(slot)  換裝頁用：那個部位先藏著／放出來
 *   wearPose(index) → { x, y, side }：配件戴在這隻身上時的中心（小熊自己的座標）與邊長
 *   onTapped(fn)    點一下（沒有拖）
 * options.maxSize：小熊圖的最長邊（角落的小熊 512 就夠，大隻的給 1024）。
 */
export function createMascot(parent, anchor, pos, size, options = {}) {
    const maxSize = options.maxSize || (size > 300 ? 1024 : 512);
    const node = ui.image('Mascot', parent, poseArt(Pose.Idle), { preserveAspect: true, maxSize });
    ui.place(node, anchor, anchor, pos, [size, size]);
    node.setRaycast(true);

    // 紙娃娃：每個部位一層配件圖疊在小熊圖上（先鼻子、再臉、最後頭頂：眼鏡蓋在紅鼻子上、帽子在最上面）
    const wear = {}; // 部位 → 那一層的 Node
    for (const slot of [...Outfit.SLOTS].reverse()) {
        const layer = ui.image(slot[0].toUpperCase() + slot.slice(1) + 'Wear', node, null, { preserveAspect: true, maxSize: 512 });
        ui.size(layer, 10, 10);
        wear[slot] = layer;
    }
    node.wear = wear;

    let hold = null;
    let jumpRoutine = null;
    let breathPhase = 0;
    let idle = 0;
    let chewLeft = 0;
    let bopLeft = 0;
    let sway = 0;
    let swayTarget = 0;
    let swaySign = 1;
    let jumpHome = { x: 0, y: 0 };
    let jumpLastSet = { x: 0, y: 0 };
    const held = {}; // 部位 → 是不是先藏著

    let shown = Pose.Idle;
    const show = pose => {
        shown = pose;
        node.setImage(poseArt(pose), maxSize);
    };
    const applyFur = () => show(shown);
    const bearSide = () => Math.min(node.w, node.h);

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
        Outfit.onChanged(applyOutfit);
        applyOutfit();
        // 這個畫面關著的時候毛色可能換過了
        Fur.onChanged(applyFur);
        if (node.imagePath !== poseArt(shown)) applyFur();
    });
    node.onDisable(() => {
        hold = null;
        show(Pose.Idle);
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

    // 小熊的框大小變了（轉向、視窗大小），配件要重擺
    let lastSide = -1;
    node.onUpdate(dt => {
        const side = bearSide();
        if (side !== lastSide) {
            lastSide = side;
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

        // 小孩分心太久，小熊跳一下、喊一聲把他叫回來
        if (rt.pointer.isDown) idle = 0;
        else idle += dt;
        if (idle >= IDLE_NUDGE_SECONDS) {
            idle = 0;
            node.react(Pose.Happy, 1.6);
            if (!VoiceService.isSpeaking) VoiceService.playSequence(Prompts.comeOn);
        }
    });

    /** 換個表情，seconds 秒後回到待機；順便跳一下。 */
    node.react = (pose, seconds = 1.4, jump = true) => {
        idle = 0;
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
        chewLeft = Math.max(chewLeft, seconds);
    };

    /** 跟一拍：壓一下身體，頭換歪另一邊。 */
    node.bop = () => {
        idle = 0;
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
                    return;
                }
                jumpLastSet = { x: jumpHome.x, y: jumpHome.y + Math.sin(p * Math.PI) * height };
                node.setPos(jumpLastSet.x, jumpLastSet.y);
                yield;
            }
            node.setPos(jumpHome.x, jumpHome.y);
            jumpRoutine = null;
        });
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

    /** Outfit.all[index] 戴在這隻小熊身上時的中心（小熊自己的座標，pivot 為原點）與邊長。 */
    node.wearPose = index => {
        const bear = bearSide();
        if (index < 0 || index >= Outfit.all.length) return { x: 0, y: 0, side: 0 };
        const it = Outfit.all[index];
        return { x: (it.center.x - 0.5) * bear, y: (it.center.y - 0.5) * bear, side: it.size * bear };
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
        ui.draggable(node, {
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
