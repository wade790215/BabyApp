// 換裝（紙娃娃）：小熊大大地在左邊，右邊一頁最多六格。點一下，配件就飛到小熊頭上戴好，
// 小熊開心地跳一下、念出名稱、「好好看！」。再點一次同一個就脫掉、飛回格子；點同部位的另一個就換。
// 說話（2026-12-20，使用者要的）：名稱每次都念，「好好看」最多 PRETTY_GAP 秒一次（連著換的時候一直聽到太多）；
// 連點的時候不切斷正在念的那一句，念完再念「最後點的那一樣」（中間點的不排隊，免得一路念下去）。
// 也可以拖：拖起來放手，不管放在哪都會飛到頭上，沒有「放錯」這回事。點小熊頭上的東西也能脫掉。
// 頭頂、臉、鼻子各戴一樣。造型記在 Outfit 裡，回首頁、去別的遊戲小熊都還戴著。
//
// 東西超過六樣之後分頁（2026-12-05 三頁；2026-12-11 多一頁節日的帽子，四頁），格子上面一排圓鈕換頁，鈕上畫的就是那一頁的東西：
//   帽子＝頭頂那六樣；眼鏡＝臉和鼻子那五樣；小熊＝毛色（五種，點了全 App 的小熊都換，見 core/fur.js）。
// 每次進來都從頭頂那頁開始。一頁最多六格是故意的：格子再小 2 歲的手指就點不準了。
//
// 造型是「按下去的當下」就存好的，飛行只是演給小孩看：這樣連點、飛到一半離開畫面，
// 狀態都不會亂。飛上去的途中先請小熊把那個部位藏著（holdSlot），落地才露出來。
// 對應 Unity 的 DressScreen ＋ OutfitTile ＋ Builder 的 CreateDressScreen / CreateOutfitTile。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { Strings } from '../../../core/strings.js';
import { VoiceService } from '../../../core/audio.js';
import { Outfit, Prompts } from '../../../core/data.js';
import { createMascot, Pose, poseArt } from '../../../core/mascot.js';
import { Fur } from '../../../core/fur.js';

const FLY_SECONDS = 0.4;
const RETURN_SECONDS = 0.3;
const AWAY_ALPHA = 0.22; // 東西不在格子裡（戴在頭上、正在飛、被拖著）時，留在格子裡的影子有多淡
const TILE_FILL = 0xFFFBF2;
const TAB_SIZE = 130;
const PRETTY_GAP = 10;   // 「好好看」至少隔幾秒才再念一次（起始值）

// 每一頁：id、這一頁放哪幾個部位的配件（毛色那頁沒有配件）、分頁鈕上畫哪一樣配件
const PAGES = [
    { id: 'head', slots: ['head'], icon: 'hat' },
    { id: 'face', slots: ['face', 'nose'], icon: 'glasses' },
    // 節日的帽子（2026-12-11）：部位也是頭頂，但配件自己寫了 page: 'holiday' 才放這一頁
    { id: 'holiday', slots: [], icon: 'santa' },
    { id: 'fur', slots: [], icon: null }
];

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
    for (const slot of Outfit.SLOTS) mascot.wear[slot].onTap(wearTap(slot));

    // 每一頁疊在同一個位置，一次只開一頁；5 格跟 6 格都排成 3 欄，所以每一頁的格子一樣大
    const pages = PAGES.map(page => {
        const node = ui.child('Page_' + page.id, screen);
        ui.anchor(node, [0.50, 0.06], [0.97, 0.80]);
        ui.responsiveGrid(node);
        return node;
    });
    // 一樣配件在哪一頁：自己有寫 page 的照它，沒寫的照部位
    const pageOf = item => PAGES.findIndex(page => (item.page ? page.id === item.page : page.slots.includes(item.slot)));
    let currentPage = 0;

    const count = Outfit.all.length;
    const tiles = [];      // { root, icon }
    const ghosts = new Array(count).fill(null);   // 每樣配件最多一張複製圖在外面飛（或被拖著）
    const moves = new Array(count).fill(null);
    const dragging = new Array(count).fill(false);
    const grabOffset = new Array(count).fill(null);
    const incoming = {};                          // 每個部位正在飛上去的是哪一個
    for (const slot of Outfit.SLOTS) incoming[slot] = -1;

    Outfit.all.forEach((item, index) => {
        const { root } = ui.tile('Outfit_' + item.id, pages[pageOf(item)], 300, 300, TILE_FILL);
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

    // ---------- 毛色那一頁：每格一隻那個顏色的小熊，現在用的那格外面多一圈深色 ----------

    const furTiles = Fur.all.map(fur => {
        const cell = ui.child('Fur_' + fur.id, pages[PAGES.findIndex(page => page.id === 'fur')]);
        ui.size(cell, 300, 300);
        const ring = ui.rounded('Ring', cell, ui.Colors.Ink);
        ui.inset(ring, -10);
        const { root } = ui.tile('Tile', cell, 300, 300, TILE_FILL);
        ui.stretch(root);
        const bear = ui.image('Bear', root, poseArt(Pose.Idle, fur.id), { preserveAspect: true, maxSize: 512 });
        // 小熊在牠那張圖裡只佔中間一塊（寬一半、高八成），所以圖框放到跟格子一樣大、往上挪一點，熊才夠大
        const withMin = [0.1, 0.24], withMax = [0.9, 1.04];
        ui.anchor(bear, withMin, withMax);
        const { label, group } = ui.tileLabel(root, Strings.get('fur_' + fur.id), 34);
        ui.localize(label, 'fur_' + fur.id);
        ui.labelToggle(root, group, bear, withMin, withMax, [0, 0.02], [1, 1.02]);
        cell.setRaycast(true);
        ui.addPulse(cell);
        cell.onTap(() => onFurTapped(fur.id));
        return { cell, ring, id: fur.id };
    });

    function refreshFur() {
        const current = Fur.current;
        furTiles.forEach(tile => tile.ring.setEnabled(tile.id === current));
        if (furTab) furTab.setImage(poseArt(Pose.Idle), 512);
    }

    function onFurTapped(id) {
        VoiceService.playTap();
        if (id === Fur.current) {
            mascot.react(Pose.Happy, 0.8);
            return;
        }
        // 存是馬上存的；新顏色的圖要算一下，備好了小熊才換、才跳
        Fur.set(id).then(() => {
            if (!screen.activeInHierarchy || Fur.current !== id) return;
            mascot.react(Pose.Happy, 1.2);
            say(-1);
        });
        refreshFur();
    }

    // ---------- 分頁鈕 ----------

    const tabs = ui.child('Tabs', screen);
    ui.anchor(tabs, [0.42, 0.82], [0.86, 0.98]);   // 四顆鈕：往左多佔一點（小熊頭頂上面那一塊是空的）
    ui.evenStrip(tabs, true, 24, 60);
    let furTab = null;
    const tabButtons = PAGES.map((page, index) => {
        const { button, face } = ui.roundButtonBase('Tab_' + page.id, tabs, TILE_FILL, [0.5, 0.5], [0, 0], TAB_SIZE);
        const art = page.icon ? Outfit.art(Outfit.indexOf(page.icon)) : poseArt(Pose.Idle);
        const picture = ui.image('Icon', button, art, { preserveAspect: true, maxSize: 512 });
        if (page.icon) ui.anchor(picture, [0.2, 0.2], [0.8, 0.8]);
        else {
            ui.anchor(picture, [0.06, 0.08], [0.94, 0.96]);
            furTab = picture;
        }
        button.onTap(() => {
            if (index === currentPage) return;
            VoiceService.playPage();
            showPage(index);
        });
        return { button, face };
    });

    function showPage(index) {
        // 一根手指拖著配件、另一根手指換頁：那一格要被收起來了，收不到放手，當成現在就放手（＝戴上）
        for (let i = 0; i < count; i++) {
            if (!dragging[i]) continue;
            dragging[i] = false;
            if (ghosts[i]) ghosts[i].setScale(1);
            wear(i, false);
        }
        currentPage = index;
        pages.forEach((node, i) => node.setActive(i === index));
        // 現在在哪一頁：那顆鈕的面是黃的
        tabButtons.forEach((tab, i) => tab.face.setColor(i === index ? ui.Colors.Sun : TILE_FILL));
    }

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
        say(index);
    }

    // ---------- 說話 ----------

    let wantSay = null;          // 小熊正在講話時點的：等牠講完再念（只記最後一個）；{ index }，-1＝換毛色
    let lastPretty = -Infinity;  // 上一次念「好好看」的時間（rt.time.now）
    const voice = { said: [], waited: 0, dropped: 0 };   // 除錯：實際念了什麼、等過幾次、等完已經脫掉而不念的

    function sayNow(index) {
        const name = index >= 0 ? Prompts.named('outfit_' + Outfit.all[index].id) : null;
        const pretty = rt.time.now - lastPretty >= PRETTY_GAP ? Prompts.pretty : null;
        if (pretty) lastPretty = rt.time.now;
        voice.said.push([index >= 0 ? Outfit.all[index].id : 'fur', !!name, !!pretty]);
        if (name || pretty) VoiceService.playSequence(name, pretty);
    }
    /** 戴上（index）或換了毛色（-1）之後要說的話；正在講就等講完。 */
    function say(index) {
        if (VoiceService.isSpeaking) {
            wantSay = { index };
            voice.waited++;
            return;
        }
        sayNow(index);
    }
    // 除錯：app.screens.dress.talk（tap(i) 走跟點格子一樣的路、furTap(id) 點毛色）
    screen.talk = {
        voice,
        get wantSay() { return wantSay; },
        get lastPretty() { return lastPretty; },
        get prettyGap() { return PRETTY_GAP; },
        tap: i => onTileTapped(i),
        furTap: id => onFurTapped(id)
    };
    function* sayLater() {
        for (;;) {
            if (wantSay && !VoiceService.isSpeaking) {
                const index = wantSay.index;
                wantSay = null;
                if (index < 0 || Outfit.isWorn(index)) sayNow(index);
                else voice.dropped++;
            }
            yield;
        }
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

    /**
     * 格子裡那張圖在 Field 座標的位置與邊長。那一格在沒開著的那一頁時（在毛色頁點小熊頭上的帽子脫掉），
     * 改成飛進那一頁的分頁鈕、越飛越小：藏起來的格子沒有位置可以拿。
     */
    function tilePose(index) {
        const icon = tiles[index].icon;
        if (!icon.activeInHierarchy) {
            const tab = tabButtons[pageOf(Outfit.all[index])].button;
            const p = ui.convert(tab, 0, 0, field);
            return { x: p.x, y: p.y, side: 10 };
        }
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
        Fur.onChanged(refreshFur);
        showPage(0);
        refreshTiles();
        refreshFur();
        VoiceService.preload(Prompts.pretty, Prompts.comeOn, ...Outfit.all.map(item => Prompts.named('outfit_' + item.id)));
        wantSay = null;
        screen.start(sayLater());
        screen.start(function* () {
            yield 0.3;
            if (!VoiceService.isSpeaking) VoiceService.playSequence(Prompts.comeOn);
        });
    });
    screen.onDisable(() => {
        Outfit.offChanged(refreshTiles);
        Fur.offChanged(refreshFur);
        screen.stopAll();
        for (let i = 0; i < count; i++) {
            if (ghosts[i]) ghosts[i].remove();
            ghosts[i] = null;
            moves[i] = null;
            dragging[i] = false;
        }
        // 造型早就存好了，這裡只要把藏著的部位放出來
        for (const slot of Outfit.SLOTS) {
            incoming[slot] = -1;
            mascot.releaseSlot(slot);
        }
        VoiceService.stopVoice();
    });

    return screen;
}
