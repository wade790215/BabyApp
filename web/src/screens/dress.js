// 換裝（紙娃娃第一版）：小熊大大地在左邊，右邊六格配件。點一下，配件就飛到小熊頭上戴好，
// 小熊開心地跳一下、念出名稱、「好好看！」。再點一次同一個就脫掉、飛回格子；點同部位的另一個就換。
// 也可以拖：拖起來放手，不管放在哪都會飛到頭上，沒有「放錯」這回事。點小熊頭上的東西也能脫掉。
// 頭頂跟臉各戴一樣。造型記在 Outfit 裡，回首頁、去別的遊戲小熊都還戴著。
//
// 造型是「按下去的當下」就存好的，飛行只是演給小孩看：這樣連點、飛到一半離開畫面，
// 狀態都不會亂。飛上去的途中先請小熊把那個部位藏著（holdSlot），落地才露出來。
// 對應 Unity 的 DressScreen ＋ OutfitTile ＋ Builder 的 CreateDressScreen / CreateOutfitTile。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import { Strings } from '../core/strings.js';
import { VoiceService } from '../core/audio.js';
import { Outfit, Prompts } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';

const FLY_SECONDS = 0.4;
const RETURN_SECONDS = 0.3;
const AWAY_ALPHA = 0.22; // 東西不在格子裡（戴在頭上、正在飛、被拖著）時，留在格子裡的影子有多淡

/** 兩個角度之間走最短的那一邊。 */
function lerpAngle(a, b, t) {
    let d = (b - a) % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return a + d * rt.clamp01(t);
}

export function create(parent, app) {
    const screen = ui.screen('DressScreen', parent);

    // 這頁的小熊是被打扮的對象，不能拖走
    const mascot = createMascot(screen, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
    ui.anchor(mascot, [0.04, 0.08], [0.48, 0.92]);
    // 點小熊：開心地跳一下
    mascot.onTapped(() => mascot.react(Pose.Happy, 0.8));
    // 只有這一頁：小熊頭上、臉上戴的東西點得到，點了就脫掉
    const wearTap = slot => () => {
        const worn = Outfit.worn(slot);
        if (worn >= 0) takeOff(worn);
        else mascot.react(Pose.Happy, 0.8);
    };
    mascot.headWear.onTap(wearTap('head'));
    mascot.faceWear.onTap(wearTap('face'));

    const grid = ui.child('OutfitGrid', screen);
    ui.anchor(grid, [0.50, 0.06], [0.97, 0.80]);
    ui.responsiveGrid(grid); // 6 格會排成 3×2

    const count = Outfit.all.length;
    const tiles = [];      // { root, icon }
    const ghosts = new Array(count).fill(null);   // 每樣配件最多一張複製圖在外面飛（或被拖著）
    const moves = new Array(count).fill(null);
    const dragging = new Array(count).fill(false);
    const grabOffset = new Array(count).fill(null);
    const incoming = { head: -1, face: -1 };      // 每個部位正在飛上去的是哪一個

    Outfit.all.forEach((item, index) => {
        const { root } = ui.tile('Outfit_' + item.id, grid, 300, 300, 0xFFFBF2);
        const icon = ui.image('Icon', root, Outfit.art(index), { preserveAspect: true, maxSize: 512 });
        const withMin = [0.2, 0.3], withMax = [0.8, 0.9];
        ui.anchor(icon, withMin, withMax);
        const { label, group } = ui.tileLabel(root, Strings.get(item.labelKey), 34);
        ui.localize(label, item.labelKey);
        ui.labelToggle(root, group, icon, withMin, withMax, [0.14, 0.14], [0.86, 0.86]);

        // 格子自己不會動，只負責回報「被點了」「被拖起來、拖到哪、放手了」；飛來飛去的是複製圖
        ui.draggable(root, {
            // 手指一碰就有反應，還沒放開就知道「我按到了」
            onDown() { root.setScale(0.94); },
            onTap() { root.setScale(1); onTileTapped(index); },
            onBegin(e) { onDragStarted(index, e.global); },
            onDrag(e) { onDragMoved(index, e.global); },
            onEnd(e) { root.setScale(1); onDragEnded(index); }
        });
        root.onDisable(() => root.setScale(1));
        tiles.push({ root, icon });
    });

    // 飛行中、被拖著的複製圖都生在這層；它自己沒有圖，不會擋到點擊
    const field = ui.child('Field', screen);
    ui.stretch(field);

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());

    /** 格子裡的東西在不在：戴在頭上、正在飛、被拖著，都只留影子。 */
    function refreshTiles() {
        tiles.forEach((tile, i) => tile.icon.setGAlpha(Outfit.isWorn(i) || ghosts[i] ? AWAY_ALPHA : 1));
    }

    // ---------- 輸入 ----------

    function onTileTapped(index) {
        if (dragging[index]) return;
        if (Outfit.isWorn(index)) takeOff(index);
        else wear(index);
    }

    function onDragStarted(index, global) {
        // 已經戴在頭上，格子裡只剩影子，沒有東西可以拿起來
        if (Outfit.isWorn(index)) return;
        const g = ghost(index, false);
        stopMove(index);
        dragging[index] = true;
        g.toFront();
        g.setScale(1.1);
        const local = field.fromWorld(global);
        grabOffset[index] = { x: g.posX - local.x, y: g.posY - local.y };
        VoiceService.playTap();
    }

    function onDragMoved(index, global) {
        if (!dragging[index] || !ghosts[index]) return;
        const local = field.fromWorld(global);
        ghosts[index].setPos(local.x + grabOffset[index].x, local.y + grabOffset[index].y);
    }

    function onDragEnded(index) {
        if (!dragging[index]) {
            // 拖的是已經戴著的那格：沒東西可拿，但不能「按了沒反應」，小熊跳一下
            mascot.react(Pose.Happy, 0.8);
            return;
        }
        dragging[index] = false;
        if (ghosts[index]) ghosts[index].setScale(1);
        // 放手一律是「戴上」，不管放在哪：從放手的地方飛到頭上
        wear(index, false);
    }

    // ---------- 戴、脫 ----------

    function wear(index, playTap = true) {
        if (Outfit.isWorn(index)) return;
        const item = Outfit.all[index];

        // 同部位原本戴的（或還在飛上去的）那個，飛回自己的格子
        const previous = Outfit.worn(item.slot);
        if (previous >= 0) sendHome(previous);

        // 先藏、再存：存的那一刻每隻小熊都會換上新的圖，這一隻要等複製圖落地才露出來
        incoming[item.slot] = index;
        mascot.holdSlot(item.slot);
        Outfit.wear(index);

        const g = ghost(index, false);
        stopMove(index);
        moves[index] = screen.start(flyToHead(index, g));
        if (playTap) VoiceService.playTap();
    }

    function takeOff(index) {
        if (index < 0 || !Outfit.isWorn(index)) return;
        const slot = Outfit.all[index].slot;
        sendHome(index);
        if (incoming[slot] === index) incoming[slot] = -1;
        Outfit.takeOff(slot);
        mascot.releaseSlot(slot);
        mascot.react(Pose.Surprised, 0.6, false);
        VoiceService.playPage();
    }

    /** 讓 index 那樣東西飛回格子：已經有複製圖在外面就從它現在的位置飛，沒有就從頭上生一張。 */
    function sendHome(index) {
        const g = ghost(index, true);
        stopMove(index);
        dragging[index] = false;
        g.setScale(1);
        moves[index] = screen.start(flyHome(index, g));
    }

    function* flyToHead(index, g) {
        const item = Outfit.all[index];
        g.toFront();
        const fromX = g.posX, fromY = g.posY, fromSide = g.sizeDelta.x, fromAngle = g.rot;

        let t = 0;
        while (t < FLY_SECONDS) {
            t += rt.time.dt;
            const p = rt.clamp01(t / FLY_SECONDS);
            const eased = p * p * (3 - 2 * p);
            // 小熊在呼吸、在跳，終點每幀重算
            const to = headPose(index);
            g.setPos(rt.lerp(fromX, to.x, eased), rt.lerp(fromY, to.y, eased) + Math.sin(p * Math.PI) * 60);
            const side = rt.lerp(fromSide, to.side, eased);
            g.setSizeDelta(side, side);
            g.setRot(lerpAngle(fromAngle, item.tilt, eased));
            yield;
        }

        moves[index] = null;
        dropGhost(index);
        if (incoming[item.slot] === index) {
            incoming[item.slot] = -1;
            mascot.releaseSlot(item.slot);
        }
        if (!Outfit.isWorn(index)) return;

        mascot.react(Pose.Happy, 1.2);
        // 每次整串重播，新的會取代舊的，連點不會排隊
        VoiceService.playSequence(Prompts.named('outfit_' + item.id), Prompts.pretty);
    }

    function* flyHome(index, g) {
        const fromX = g.posX, fromY = g.posY, fromSide = g.sizeDelta.x, fromAngle = g.rot;
        let t = 0;
        while (t < RETURN_SECONDS) {
            t += rt.time.dt;
            const p = rt.clamp01(t / RETURN_SECONDS);
            const eased = 1 - (1 - p) * (1 - p);
            const to = tilePose(index);
            g.setPos(rt.lerp(fromX, to.x, eased), rt.lerp(fromY, to.y, eased));
            const side = rt.lerp(fromSide, to.side, eased);
            g.setSizeDelta(side, side);
            g.setRot(lerpAngle(fromAngle, 0, eased));
            yield;
        }
        moves[index] = null;
        dropGhost(index);
    }

    // ---------- 複製圖 ----------

    /** 拿 index 的複製圖；外面沒有就生一張，放在格子上（或頭上）。 */
    function ghost(index, atHead) {
        if (ghosts[index]) return ghosts[index];
        const g = ui.image('Ghost_' + Outfit.all[index].id, field, Outfit.art(index), { preserveAspect: true, maxSize: 512 });
        const pose = atHead ? headPose(index) : tilePose(index);
        ui.place(g, [0.5, 0.5], [0.5, 0.5], [pose.x, pose.y], [pose.side, pose.side]);
        if (atHead) g.setRot(Outfit.all[index].tilt);
        ghosts[index] = g;
        refreshTiles();
        return g;
    }

    function dropGhost(index) {
        if (ghosts[index]) ghosts[index].remove();
        ghosts[index] = null;
        refreshTiles();
    }

    function stopMove(index) {
        if (moves[index]) screen.stop(moves[index]);
        moves[index] = null;
    }

    /** 格子裡那張圖在 Field 座標的位置與邊長。 */
    function tilePose(index) {
        const icon = tiles[index].icon;
        const p = ui.convert(icon, 0, 0, field);
        return { x: p.x, y: p.y, side: Math.min(icon.w, icon.h) };
    }

    /** 戴在小熊頭上時，在 Field 座標的位置與邊長。 */
    function headPose(index) {
        const pose = mascot.wearPose(index);
        const p = ui.convert(mascot, pose.x, pose.y, field);
        return { x: p.x, y: p.y, side: pose.side };
    }

    screen.onEnable(() => {
        Outfit.onChanged(refreshTiles);
        refreshTiles();
        VoiceService.preload(Prompts.pretty, Prompts.comeOn, ...Outfit.all.map(item => Prompts.named('outfit_' + item.id)));
        screen.start(function* () {
            yield 0.3;
            VoiceService.playSequence(Prompts.comeOn);
        });
    });
    screen.onDisable(() => {
        Outfit.offChanged(refreshTiles);
        screen.stopAll();
        for (let i = 0; i < count; i++) {
            if (ghosts[i]) ghosts[i].remove();
            ghosts[i] = null;
            moves[i] = null;
            dragging[i] = false;
        }
        incoming.head = incoming.face = -1;
        // 造型早就存好了，這裡只要把藏著的部位放出來
        mascot.releaseSlot('head');
        mascot.releaseSlot('face');
        VoiceService.stopVoice();
    });

    return screen;
}
