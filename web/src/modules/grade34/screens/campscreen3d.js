// 【3D 營地】首頁的正式 3D 版（2026-12-25）。網址加 ?camp2d、或建不起 WebGL 時，camp.js 改建舊的 2D 版（camp2d.js）。
// 規則（擺設怎麼排、能不能放、每天的事、固定物各自做什麼、存檔）照 camp2d.js 抄，只有三塊換掉：
//   畫出來、點到哪、鏡頭、遮擋 → camp3d/world3d.js（這支唯一碰得到的 3D 入口）
//   走路、尋路、搖桿、靠近誰 → camp3d/walker.js（純函式）
//   泡泡、HUD、四張面板、字牌、搖桿圈 → screens/camppanels.js（檔頭 14 條「畫面自己要做的事」照做，標在下面 #1～#14）
// 這個畫面沒有不透明的 Pixi 背景：Pixi 在營地時是透明的，下面墊的是 3D 的畫布（world.attach／detach 跟著 onEnable／onDisable）。
// 規格 docs/specs/2026-12-25-營地3D.md（第 2.2、2.3、4 節）；舊的 2D 規格 docs/specs/2026-12-24-格子營地.md。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { campSfx, campSfxLog } from '../campsfx.js';       // 種花、拔花、放下擺設的音效（2026-12-29）
import { T } from '../theme.js';
import { Save } from '../save.js';
import { Daily } from '../daily.js';
import { findById, ownedFinds, ownedDeco, STARTERS, STARTER_CELLS, factVisible } from '../finds.js';
import { greetings, starterNote, starterAlso, starterWhere, welcomeExtra, evictNote, FIXED_HINT } from '../camphints.js';
import { GARDEN_NO_SEED, GARDEN_PULLED, GARDEN_HIDDEN, GARDEN_CANT, gardenSeedLine, gardenFrameHint, gardenPlantedNote } from '../camphints.js';      // 營地小屋與種花 S8
import { bedLayout, plantsOf, plantAtSlot, flowerById } from '../garden.js';
import { SOIL_Y } from '../camp3d/flowers3d.js';
import { createGardenPanel } from './gardenpanel.js';
import { planStarters } from '../starterplan.js';
import { planEvictions, planIndoorEvictions, makeHutMap, HUT, INDOOR_MAX, indoorWhy, indoorFree } from '../hutplan.js';
import { HUT_FULL, HUT_ALL_FULL, HUT_NO_ROOM, YARD_NO_ROOM, HUT_DOOR_HINT, hutMovedNote } from '../camphints.js';
import { NATURE_BOOK, NATURE_BOOK_ON, natureLine } from '../camphints.js';      // 可以點的動植物（2026-12-31 N3）
import { NATURE, natureVisible } from '../naturedata.js';
import { fixedNature } from '../naturerules.js';
import { ITEM_ACTS, ITEM_MODELS, ITEM_PLAYS } from '../itemacts.js';
import { CAMP_MAP } from '../campmap.js';
import { parseMap, GROUND_MAX, placeable, spotOfCell, cellOfSpot, nearestFree, nearestWalk, resolveItems, whyNot, findPath, standFor, footBlocked, isBlocked, keepsReach, clampCamera } from '../campgrid.js';
import { myLook } from '../avatar/mylook.js';
import { createWorld3d } from '../camp3d/world3d.js';
import { createWalker, nearest } from '../camp3d/walker.js';
import { createCampPanels } from './camppanels.js';

const ITEM_FOOT = 0.72;      // 擺設的「腳底」算在格子裡多下面（靠近誰、轉向它用；跟 2D 一樣）。畫的位置是 world3d 自己決定的（0.55）
const FRESH_MAX = 6;         // 一次最多幾樣新的落在地上，再多的先進背包
const FRESH_FROM = [12, 9];  // 新帶回來的從哪一格往外找空位（帳篷前面）
const STICK_DEAD = 0.18;     // 搖桿推不到這麼多不算
const NEAR = 1.45;           // 離多近（格）東西會亮起來
const HIDDEN_BEHIND = ['plant'];      // 走到旁邊就整個被隊員擋住的矮東西（2027-01-01 試玩：小盆栽走到之後再也點不到，一直點到隊員）
const DRAG_LIFT = 0.6;       // 拖的時候擺設浮起來多高（格；2D 是 60 像素）
const EDGE_SCROLL = 0.12;    // 佈置時拖到離畫面邊多近，鏡頭自己捲
const CARRY_SPEED = 5.4;     // S2：佈置時拖擺設，隊員跑過去舉起來的速度（格／秒；平常走路是 walker 自己的 3.6）
const CARRY_REGOAL = 0.2;    // S2：手指換了格，至少隔幾秒（遊戲時間）才重算一次隊員要站哪
const MIN_ITEM_BOX = 80;     // 擺設在螢幕上點得到的框，寬高各至少幾個設計單位（交給 world.setMinItemBox 補大；layout 也照這個量）
const MIN_ITEM_DRAWN = 60;   // layout 檢查：擺設「畫出來」的框最短邊至少幾個設計單位（點擊框可以補，畫出來的不行）
const ITEM_CHECK_R = 3;      // layout 檢查：只量隊員身邊幾格以內的擺設
const CAM_UP_2D = 70;        // 2D 的鏡頭看隊員頭上多高（camp2d.js followHero 的 -70，設計像素）；佈置時「背包拿出來放哪」要照 2D 的起點算
const LOST_WAIT = 3;         // 3D 的 context 被收走超過幾秒沒還回來，畫面中間出「重新整理」的鈕
const BUBBLE_COVER = 0.3;    // 泡泡蓋到某個固定物框的幾成以上，就改放隊員的左上或右上
const BUBBLE_HYST = 0.1;     // 換位置的遲滯：新位置要好過現在的這麼多才換（蓋住的比例）
const BUBBLE_DWELL = 0.8;    // 換過位置之後至少停幾秒才能再換（走路經過一排東西時不會左右閃）
const MAX_CALLS = 120;      // layout 檢查：draw call 上限
const BUBBLE_W = 0.6, BUBBLE_H = 0.22;      // 泡泡的大小（畫面的比例，跟 2D 一樣）
const BUBBLE_TOP = 0.855, BUBBLE_LOW = 0.12; // 泡泡上緣最高到哪（右上的鈕下面）、下緣最低到哪（字牌上面）
const FIXED_IDS = ['tent', 'sign', 'fire', 'plant', 'bottle', 'visitor', 'ruins'];
// #11 留在畫面的字串（照 camp2d.js 搬）
// out（2026-12-28 從「那裡太遠了，放不到。」改）：屋裡拖到牆外、拖到天上、搬另一區的擺設都是這一句；屋裡的牆外不是「遠」，是不能放
const WHY = { full: '那一格已經有東西了。', ground: '那裡不能放東西。', path: '放在那裡會把路擋住。', out: '那裡不能放東西。',
    hutFull: HUT_FULL, hutRoom: HUT_NO_ROOM, yardRoom: YARD_NO_ROOM };       // 營地小屋 S4：跨門搬放不下（小屋裡滿 24 件、裡面或外面沒有空位）
// 營地小屋 S4：規格 2.5 的「擺設跨門」——戶外佈置時拖到小屋上＝放進門格附近第一個空格；室內佈置時拖到門外那一格＝放到戶外 (18,9) 附近最近的空格。
// 關掉（false）的話，兩邊都只能靠背包：拖到小屋上照舊說「那裡不能放東西」、拖到門外照 WHY.out 說「那裡不能放東西」。
const CROSS_DOOR = true;
const YARD_FROM = [18, 9];   // 從屋裡拖到門外，在戶外從這一格往外找空位（規格 2.5）
const GREETINGS_N = 6;       // 點隊員輪流念的話有幾句（句子在 camphints.js 的 greetings，看地上和背包有沒有東西）

const K = (c, r) => c + ',' + r;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const canPlay = id => !!ITEM_PLAYS[id];       // 可以彈的樂器（camphints.js 的 plays）

export function create(parent, nav) {
    const map = parseMap(CAMP_MAP);
    const report = msg => { if (window.__g34 && window.__g34.report) window.__g34.report(msg); else console.error(msg); };
    if (!nav || !nav.pixi) throw new Error('nav.pixi 沒有（boot.js 要先給）');
    // 先建 3D（建不起來直接丟錯，這時候還沒建任何 Pixi 節點、沒掛任何監聽，camp.js 接住改建 2D）
    const world = createWorld3d({ map, pixi: nav.pixi, report, look: myLook() });
    // 建到一半丟錯：先把建了一半的畫面節點從 parent 拿掉（ui 的 node.remove()：停協程、放圖、從 parent 拿掉、destroy），
    // 再放掉 3D，然後把錯往外丟給 camp.js 改建 2D。所以 camp.js 那邊不用收，場景樹裡不會留一個關著的 3D 畫面。
    // （screen 要記在外面這一層：build 裡一建好就寫進來，丟錯時才拿得到。）
    let screen = null;
    try {
        build();
        return screen;
    } catch (e) {
        if (screen) try { screen.remove(); } catch (e3) { /* 已經壞了 */ }
        screen = null;
        try { world.dispose(); } catch (e2) { /* 已經壞了 */ }
        throw e;
    }

    function build() {
        screen = ui.screen('G34Camp', parent);       // 不加 background()：3D 在下面
        let mode = 'walk';          // 'walk' | 'decorate'
        let selected = null;        // 佈置時點起來的那一件（擺設的 t）
        let drag = null;            // 佈置時正在拖的 { t, from, cell, why, overBag, edge, at }
        let pan = false;            // 佈置時拖空地移鏡頭
        let fixedTaps = 0;          // 佈置時點到固定物（給了回饋）的次數，除錯用
        let near = null;            // 現在亮著的那一樣 { id, kind, x, y, half, t? }
        let greeting = -1;
        let panels = null;          // HUD 和面板（下面建；先宣告，前面的函式才拿得到）
        let nearKey = '', decorKey = '';      // 亮圈、佈置標記上一次給了什麼（沒變就不重給）
        let decorFrom = null;       // 佈置時背包拿出來的起點：{ base: 2D 的鏡頭中心（格子單位）, t0: 進佈置時 3D 鏡頭看的點 }

        // ----- 地上的擺設：{ id, kind: 'item', find, c, r } -----
        const things = [];
        const items = () => things;
        const itemOf = id => things.find(t => t.id === id) || null;
        const fixedOn = { bottle: false, visitor: false };       // 有 optional 的那兩樣現在出現了沒（其他的一直在）
        const isOn = id => (map.places[id].optional ? !!fixedOn[id] : true);

        /** 現在佔著格子的：擺設，和出現了的瓶子、訪客。without＝不算這一件（正在拖的）。 */
        function occ(without) {
            const o = {};
            for (const t of things) if (t !== without) o[K(t.c, t.r)] = t.id;
            for (const id of FIXED_IDS) {
                const p = map.places[id];
                if (p && p.optional && fixedOn[id]) o[K(p.cells[0], p.cells[1])] = '@' + id;
            }
            return o;
        }
        const walker = createWalker(map, () => occ(drag ? drag.t : null));
        const WALK_SPEED = walker.speed;

        // ----- 營地小屋 S3：進出小屋（規格 2.2、2.5）。area 是這個畫面管的（world.area 跟著 enterHut／exitHut 走）。 -----
        // 在屋裡時走路、找路、站位都用 makeHutMap 那一張（只有室內 36 格和門外那一格能走）；佔格（occ）兩邊共用一份：
        // 室內的擺設只在室內那 36 格（戶外地圖上是 solid），戶外的不會在室內，所以混在一起算不會互相擋到。
        const hutMap = makeHutMap(map);
        let area = 'yard';          // 'yard' | 'hut'
        const hutWalk = { wasIn: false, wantOut: false, then: null, push: 0, enters: 0, exits: 0, refused: 0 };
        const DOOR_SLOPE = 0.35, DOOR_HOLD = 0.25;      // 搖桿進門：偏左右 ≤ 約 19°、在門外那一格中間三分之一連續推 0.25 秒（2026-12-28 從 37°、一碰就進收緊）
        const DOOR_SUCK = 2;        // 門外那一格幾乎正上推、站得偏左右時，往門的中線滑的速度（格／秒）
        const curMap = () => (area === 'hut' ? hutMap : map);
        const mapOf = t => (t.area === 'hut' ? hutMap : map);
        const inHutCell = (c, r) => c >= HUT.cells[0] && r >= HUT.cells[1] && c < HUT.cells[0] + HUT.cells[2] && r < HUT.cells[1] + HUT.cells[3];
        /** 進屋。walkIn＝自己走進門格（點小屋走到門口的那一條）；推搖桿進來的不用（搖桿還推著，她自己會走進去）。
         *  snap＝屋頂、鏡頭馬上到位（彈完樂器回來，她本來就在屋裡）。 */
        function enterHut(walkIn, snap) {
            if (area === 'hut' || !world.hut) return false;
            if (mode === 'decorate') setMode('walk');       // S4：佈置的鏡頭、「牆和地板」鈕屋裡屋外不一樣，換邊時先收起來（平常佈置中不會走進去，只有除錯會）
            area = 'hut';
            walker.stop();          // 換了地圖，舊的路（照另一張地圖算的）不能再走：進門走到一半點出去時，原本那條路會把她帶進戶外地圖的牆裡
            walker.setMap(hutMap);
            settleHero();
            world.enterHut(snap ? { snap: true } : undefined);
            hutWalk.wasIn = false; hutWalk.wantOut = false; hutWalk.then = null; hutWalk.push = 0; hutWalk.enters++;
            near = null;
            // 往裡面多走一格（有放東西就停在門格）：停在門格的話她在畫面最下面，被字牌蓋住
            if (walkIn) walker.goTo({ c: HUT.door[0], r: HUT.door[1] - (isBlocked(hutMap, HUT.door[0], HUT.door[1] - 1, occ()) ? 0 : 1) }, () => walker.face('up'));
            return true;
        }
        /** 出來（她已經站在門外那一格，或除錯直接叫）。then＝出來之後接著走去的那一點（點屋外的地面）。 */
        function exitHut() {
            if (area !== 'hut') return false;
            if (mode === 'decorate') setMode('walk');
            area = 'yard';
            walker.stop();          // 同 enterHut：剩下的路是照室內地圖算的
            walker.setMap(map);
            settleHero();
            world.exitHut();
            const then = hutWalk.then;
            hutWalk.wasIn = false; hutWalk.wantOut = false; hutWalk.then = null; hutWalk.push = 0; hutWalk.exits++;
            near = null;
            if (then) walker.walkToPoint(then);
            return true;
        }
        /** 換了 area 之後：她站的地方在新地圖上擋路（不該發生，保險）就放到最近能走的那一格中間。 */
        function settleHero() {
            if (!footBlocked(curMap(), occ(), walker.x, walker.y)) return;
            const c = nearestWalk(curMap(), occ(), Math.floor(walker.x), Math.floor(walker.y));
            if (c) { walker.place(c.c + 0.5, c.r + 0.5); world.hero.place(walker.x, walker.y, walker.angle); }
        }
        /** 在屋裡要出去（點門、點屋外的地面）：走到門外那一格，到了 checkHutDoor 就換成屋外；then 是之後要去的點。 */
        function leaveHut(then) {
            if (area !== 'hut') return;
            hutWalk.wantOut = true; hutWalk.then = then || null;
            if (Math.floor(walker.x) === HUT.out[0] && Math.floor(walker.y) === HUT.out[1]) { exitHut(); return; }
            walker.goTo({ c: HUT.out[0], r: HUT.out[1] });
        }
        /** 每一幀（平常模式）：屋裡走到門外那一格＝出來（要先進到屋裡過、或是點了要出去、或搖桿往下推；剛用搖桿往上推進門、還站在門外那一格時不會馬上又出來）；
         *  屋外站在門外那一格、搖桿幾乎正上（|x| ≤ DOOR_SLOPE·y、y ≥ 0.5）連續推滿 DOOR_HOLD 秒、而且在中間三分之一＝進去（偏左右的先往中線滑過去）。
         *  主路 r8 經過門口（找路走過去、搖桿左右推、斜推沿著小屋前牆滑過去）都不會進去。 */
        function checkHutDoor(dt) {
            if (!world.hut) return;
            const c = Math.floor(walker.x), r = Math.floor(walker.y), atOut = c === HUT.out[0] && r === HUT.out[1];
            if (area === 'hut') {
                if (r <= HUT.door[1]) hutWalk.wasIn = true;
                if (atOut && (hutWalk.wasIn || hutWalk.wantOut || walker.steering.y <= -0.5)) exitHut();
                return;
            }
            const s = walker.steering;
            const pushing = atOut && s.y >= 0.5 && Math.abs(s.x) <= s.y * DOOR_SLOPE;
            // 2026-12-28 門口吸附：在門外那一格、幾乎正上推，但站得偏左或偏右（不在中間三分之一）時，往門的中線滑過去再進門。
            // 往格子中心移不會碰到新的格子（腳底框只會越來越在這一格裡），所以直接改 x、不走 slide。
            if (pushing) {
                const mid = c + 0.5, dx = mid - walker.x, mv = DOOR_SUCK * (dt || 0);
                if (Math.abs(dx) > 1e-6) { walker.place(Math.abs(dx) <= mv ? mid : walker.x + (dx > 0 ? mv : -mv), walker.y); world.hero.set(walker.x, walker.y, walker.angle, true); }
            }
            const fx = walker.x - c;
            hutWalk.push = pushing ? hutWalk.push + (dt || 0) : 0;
            if (hutWalk.push >= DOOR_HOLD - 1e-6 && fx >= 1 / 3 && fx <= 2 / 3) enterHut(false);
        }
        // ----- 營地小屋 S4：室內佈置（規格 2.5、S4）。規則跟戶外一樣：一格一件、門格不能放、不能把門到每一格的路擋住（hutplan.indoorWhy）；
        //   室內最多 INDOOR_MAX 件、地上加小屋最多 GROUND_MAX 件（跨門搬不改總數，所以只有從背包拿出來時看）。室內寫存檔走 Save.placeIndoor。 -----
        const hutDecor = { crossed: 0, refused: 0, last: null, peeks: 0, bounced: 0 };       // 除錯：跨門搬了幾次、跨門被擋幾次、最後一次跨門的結果、屋頂打開給她看了幾次、那一件彈了幾次
        const HUT_PEEK = 1.2, HUT_PEEK_BOUNCE = 0.4;       // 院子搬進小屋時屋頂打開幾秒、打開多久之後那一件彈一下（屋頂 0.35 秒才打開）
        let hutPeek = null;         // { id, at }：等著彈一下的那一件
        // 2026-12-28：屋頂打開那 1.2 秒，「『沙漏』放進小屋了。」的泡泡（佈置時在上面中間）正好蓋住大半個屋內、看不到彈的那一件。
        // 改成先把泡泡收起來，等屋頂合上（world.hut.shown 變 false）才說；最晚 HUT_NOTE_MAX 秒。這中間別的話先講了（panels.lastSay 換了）就不說了
        const HUT_NOTE_MAX = HUT_PEEK + 1.2;
        let hutNote = null;         // { text, at, last }：等屋頂合上才說的那一句
        const hutCount = without => things.filter(t => t.area === 'hut' && t !== without).length;
        /** t 搬到它自己那一區的 (c, r) 為什麼不行；'' ＝可以。 */
        const whyAt = (t, c, r) => (t.area === 'hut' ? indoorWhy(hutMap, occ(t), c, r) : whyNot(map, occ(t), c, r));
        /** 這一下是不是跨門：t 在院子、手指下面的地面是小屋那 36 格 → 'hut'；t 在屋裡、手指在門外那一格或門上 → 'yard'；不是回 ''。 */
        function crossOf(t, c, r, fid) {
            if (!CROSS_DOOR || !world.hut || t.area !== area) return '';
            // 只有手指下面的地面那一格是小屋自己的 36 格之一＝搬進去（2026-12-28 收緊：以前「看得到小屋、那一格又放不下」也算，
            // 拖到屋頂後面、牆邊放手會被吸進去、看起來像不見了）。旁邊的格子照一般規則：放得下就放、放不下退回並說為什麼。fid 留著不用。
            if (t.area === 'yard' && inHutCell(c, r)) return 'hut';
            // 屋裡：拖到前牆外面那一排（門外那一格 (18,8) 和它左右；r ≥ 8、在小屋那幾欄）＝搬出去。門格本身不算（規格 S4：搬到門格失敗）。
            // 規格寫的是「門外那一格」，放寬成一整排：室內佈置的鏡頭（ROOM_DECOR_CAM）在 16:9 上 (18,8) 的中心在畫面外，只露出上緣一條
            if (t.area === 'hut' && r >= HUT.out[1] && c >= HUT.cells[0] && c < HUT.cells[0] + HUT.cells[2]) return 'yard';
            return '';
        }
        /** 跨門搬過去放哪一格：{ cell } 或放不下 { why }。小屋裡從門格往外找、院子從 YARD_FROM 往外找（都要不擋路）。 */
        function crossCell(t, to) {
            const o = occ(t);
            if (to === 'hut') {
                if (hutCount(t) >= INDOOR_MAX) return { why: 'hutFull' };
                const cell = indoorFree(hutMap, o, HUT.door[0], HUT.door[1]);
                return cell ? { cell } : { why: 'hutRoom' };
            }
            const cell = nearestFree(map, YARD_FROM[0], YARD_FROM[1], null, (c, r) => !whyNot(map, o, c, r));
            return cell ? { cell } : { why: 'yardRoom' };
        }
        /** 跨門搬：存檔、畫面都換到 to 那一區，隊員說一句。回 { ok, why, to, cell }。 */
        function crossMove(t, to) {
            const got = crossCell(t, to);
            if (got.why) {
                hutDecor.refused++; hutDecor.last = { id: t.id, to, why: got.why };
                world.placeItem(t.id, t.c, t.r);
                world.shake(t.id); VoiceService.playBloop(0.7);
                panels.say({ text: WHY[got.why], seconds: 4 });
                return { ok: false, why: got.why, to };
            }
            const find = t.find, spot = spotOfCell(to === 'hut' ? hutMap : map, got.cell.c, got.cell.r);
            if (to === 'hut') Save.placeIndoor(find.id, spot.u, spot.v); else Save.placeItem(find.id, spot.u, spot.v);
            dropThing(t);
            addItem(find, got.cell, 0, to);
            campSfx('place', 0.8);
            hutDecor.crossed++; hutDecor.last = { id: find.id, to, cell: got.cell };
            // 2026-12-28：從院子搬進去＝屋頂打開 HUT_PEEK 秒、那一件在裡面彈一下再合上（不然只看到它不見了）
            if (to === 'hut' && area === 'yard' && world.peekHut(HUT_PEEK)) {
                hutPeek = { id: find.id, at: clock + HUT_PEEK_BOUNCE }; hutDecor.peeks++;
                panels.hush();
                hutNote = { text: hutMovedNote(find.name, true), at: clock + HUT_NOTE_MAX, last: panels.lastSay };
            } else { hutNote = null; panels.say({ text: hutMovedNote(find.name, to === 'hut'), seconds: 4 }); }
            return { ok: true, why: '', to, cell: got.cell };
        }
        let clock = 0;              // 這個畫面的遊戲時間（onUpdate 的 dt 累加；S2 隔多久重算站位用，不看牆上時鐘）
        let carryGoals = 0;         // S2：拖的時候算過幾次「隊員要站哪」（除錯）
        let noReach = false;        // S2 除錯：假裝隊員走不到（standFor 回 null 那條路），自動檢查「走不到也不卡住」用

        // ----- S2 舉在頭上搬：佈置時拖擺設，隊員跑到手指那一格旁邊，把它頂在頭上 -----
        /** 隊員往拖著的那一件現在那一格的旁邊跑（standFor：四個鄰格裡路最短的；都走不到就不動，擺設照樣跟著手指）。 */
        function carryGoal() {
            if (!drag) return;
            drag.goalAt = clock; drag.goalCell = { c: drag.cell.c, r: drag.cell.r }; drag.goalStale = false;
            carryGoals++;
            const s = noReach ? null : standFor(curMap(), occ(drag.t), drag.cell, walker);      // S4：屋裡用室內的地圖
            if (s) walker.goTo({ c: s.c, r: s.r }, () => walker.face('down'), s.path);
            else walker.stop();
            drag.goal = s ? { c: s.c, r: s.r } : null;
        }
        /** 放手、取消之後：隊員腳下如果壓到擺設（拖的時候她可以走過那一件原本的格子），走到 cell 旁邊；沒有那種格子就走到最近能站的地方。 */
        function stepAside(cell) {
            const o = occ(), m = curMap();
            if (!footBlocked(m, o, walker.x, walker.y)) return;
            const s = cell ? standFor(m, o, cell, walker) : null;
            if (s) walker.goTo({ c: s.c, r: s.r }, null, s.path);
            else walker.walkToPoint({ x: walker.x, y: walker.y });
        }
        /** 拖的那一件收尾：放手（world 的頭上那一份拋回去）、速度換回平常。snap＝馬上收好（離開畫面）。 */
        function carryEnd(snap) {
            world.carry(null, snap ? { snap: true } : undefined);
            walker.speed = WALK_SPEED;
        }

        function dropThing(t) {
            const i = things.indexOf(t);
            if (i >= 0) things.splice(i, 1);
            if (near && near.t === t) near = null;
            if (selected === t) selected = null;
            world.removeItem(t.id);
        }

        // ----- 隊員 -----
        function greet() {
            greeting = (greeting + 1) % GREETINGS_N;
            walker.face('down');
            world.hero.play('cheer');
            VoiceService.playBloop(1.3);
            panels.say({ text: greetings(items().length, panels.bagged().length)[greeting], seconds: 5 });
        }
        function stopWalk() { walker.stop(); }
        const lookAt = t => walker.lookAt(t.c + 0.5, t.r + ITEM_FOOT - 0.3);

        // ----- 搖桿和鍵盤 -----
        const steer = { keys: {}, stick: null };
        const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };
        const keyDir = () => {
            let x = 0, y = 0;
            for (const k in steer.keys) if (steer.keys[k]) { x += KEYS[k][0]; y += KEYS[k][1]; }
            const d = Math.hypot(x, y);
            walker.steer(d ? x / d : 0, d ? y / d : 0);
        };
        function stickEnd() {
            steer.stick = null;
            if (panels) panels.stick.hide();
            if (!Object.keys(steer.keys).some(k => steer.keys[k])) walker.steer(0, 0);
        }
        const steering = () => { const s = walker.steering; return !!(s.x || s.y); };

        // ----- 手指：一層蓋滿畫面的節點接所有的點和拖（#14：要在 createCampPanels 之前建，字牌和搖桿圈才蓋在它上面） -----
        const touch = ui.stretch(ui.child('Touch', screen));
        const tapThing = id => {
            if (id === 'hero') { greet(); return; }
            VoiceService.playTap();
            if (id === 'door') { leaveHut(null); return; }        // 營地小屋 S3：屋裡點門＝走出去
            const t = itemOf(id);
            if (t) tellItem(t);
            else if (map.places[id]) goPlace(id);
        };
        /** 手指下面的地面（格子單位小數）→ 那一格，夾在地圖裡（跟 2D 一樣）；手指在天空（打不到地面）回 null。 */
        function clampedCell(global) {
            const pt = world.pointAt(global);
            if (!pt) return null;
            return { c: clamp(Math.floor(pt.x), 0, map.cols - 1), r: clamp(Math.floor(pt.y), 0, map.rows - 1) };
        }
        function dragTo(global) {
            const t = drag.t;
            drag.at = { x: global.x, y: global.y };
            const cell = clampedCell(global);
            // S4 跨門：院子裡拖到小屋上（看得到的屋子、或屋子那幾格）、屋裡拖到門外那一格＝放手時搬到另一邊
            const fid = CROSS_DOOR ? world.pick(global, ['fix']) : null;
            drag.cross = crossOf(t, cell ? cell.c : -1, cell ? cell.r : -1, fid);
            if (drag.cross) {
                if (cell) drag.cell = cell;
                drag.why = '';
            } else if (cell) {
                drag.cell = cell;
                drag.why = whyAt(t, cell.c, cell.r);
            } else drag.why = 'out';       // 拖到天上：留在上一格、算放不下
            world.placeItem(t.id, drag.cell.c, drag.cell.r);
            // S2：手指換了格就重算隊員要站哪（太密的話先記著，onUpdate 等滿 CARRY_REGOAL 秒再算）
            if (!drag.goalCell || drag.goalCell.c !== drag.cell.c || drag.goalCell.r !== drag.cell.r) {
                if (clock - drag.goalAt >= CARRY_REGOAL) carryGoal(); else drag.goalStale = true;
            } else drag.goalStale = false;
            const bag = panels.buttons.bag, over = bag.containsWorld(global);
            drag.overBag = over;
            bag.setFace(over ? T.yellow : T.panel, over ? T.dark : T.ink);       // #8
            const edge = world.edgeOf(global, EDGE_SCROLL);
            // #8：手指在背包上不往「背包那一邊」捲。背包在畫面頂端，edgeOf 的慣例是頂端＝+1（edgeScroll 的 ey > 0＝往畫面上方），
            // 所以壓掉的是 y > 0（2D 是 camp2d.js 的 v > 1 - EDGE_SCROLL && !over，同一邊）
            drag.edge = { x: edge.x, y: edge.y > 0 && over ? 0 : edge.y };
        }
        function dragEnd() {
            const d = drag, t = d.t;
            drag = null;
            carryEnd();             // S2：頭上那一份拋回去（收進背包時 world.removeItem 會直接收掉）
            world.liftItem(t.id, 0);
            world.wobble(mode === 'decorate');
            panels.buttons.bag.setFace(T.panel, T.ink);       // #8
            if (d.overBag) { stow(t); return; }
            if (d.cross && !d.why) {         // S4 跨門：放不下的話 crossMove 自己讓它回原本那一格
                walker.stop();
                const r = crossMove(t, d.cross);
                if (!r.ok) { world.placeItem(t.id, d.from.c, d.from.r); stepAside(d.from); world.hero.play('think'); }
                else { stepAside(null); world.hero.play('putdown'); }
                return;
            }
            if (d.why) {
                world.placeItem(t.id, d.from.c, d.from.r);
                world.shake(t.id);
                VoiceService.playBloop(0.7);
                panels.say({ text: WHY[d.why] || WHY.out, seconds: 4 });
                // S2：放不下＝擺設飛回原本那一格，她停下來想一下（不用 sad，免得像在罰她）
                walker.stop();
                stepAside(d.from);
                world.hero.play('think');
                return;
            }
            settle(t, d.cell);
            // S2：放下的動作；她如果還在路上（或剛好踩在那一格），改走到那一件旁邊
            world.hero.play('putdown');
            if (walker.path || footBlocked(curMap(), occ(), walker.x, walker.y)) {
                const s = standFor(curMap(), occ(), d.cell, walker);
                if (s) walker.goTo({ c: s.c, r: s.r }, () => walker.face('down'), s.path);
                else stepAside(null);
            }
        }
        /** 搖桿：手指移動的量換成 3D 畫布上的方向（直拿時 Pixi 轉了 90 度，用 world.stage.viewOf 才是眼睛看到的上下左右）。 */
        function viewDelta(global) {
            const a = world.stage.viewOf({ x: steer.stick.x, y: steer.stick.y }), b = world.stage.viewOf(global);
            return { dx: b.x - a.x, dy: b.y - a.y };
        }
        const touchDrag = ui.draggable(touch, {
            onTap: e => {
                if (mode === 'decorate') {
                    const id = world.pick(e.global, ['item']), t = id ? itemOf(id) : null;
                    if (t) { selected = selected === t ? null : t; VoiceService.playTap(); return; }
                    if (selected) {
                        // 點在帳篷、告示板這些固定物看得到的形狀上：射線會穿過去打到後面的地面，不能把東西搬去那裡。那件晃一下、維持選取
                        // S4：點在小屋上（院子）、門上（屋裡）＝跨門搬（moveItem 認得）
                        const sfid = world.pick(e.global, ['fix']), pt = world.pointAt(e.global);
                        const pc = pt ? Math.floor(pt.x) : -1, pr = pt ? Math.floor(pt.y) : -1;
                        if (sfid && !crossOf(selected, pc, pr, sfid)) { world.shake(selected.id); VoiceService.playBloop(0.7); panels.say({ text: WHY.ground, seconds: 4 }); return; }
                        moveItem(selected, pc, pr, sfid);
                        return;
                    }
                    // 點（不是拖）帳篷、告示板這些固定物：它晃一下、說不能搬。拖它還是移鏡頭（onBegin 的 panStart）
                    const fid = world.pick(e.global, ['fix']);
                    if (fid === 'door') { VoiceService.playBloop(0.7); panels.say({ text: CROSS_DOOR ? HUT_DOOR_HINT : FIXED_HINT, seconds: 4 }); fixedTaps++; }      // S4：屋裡點門（門不是固定物，不晃）
                    else if (fid) { world.bounce(fid); VoiceService.playBloop(0.7); panels.say({ text: FIXED_HINT, seconds: 4 }); fixedTaps++; }
                    return;
                }
                // 字牌寫著「點一下：◯◯」，就真的點得到：當成點那一樣
                if (near && panels.chipHit(e.global)) { panels.hush(); tapThing(near.id); return; }
                let id = world.pick(e.global);
                if (id === 'hero' && near && HIDDEN_BEHIND.includes(near.id)) id = near.id;       // 她站著剛好把那一樣擋住：點她＝點那一樣
                panels.hush();       // #3
                const bedSlot = bedTapSlot(e.global, id);      // 營地小屋與種花 S8：點花圃（或伸出花圃的花頭；隊員蓋住的那一格也算）＝那一格
                if (bedSlot !== undefined) tapBed(id === 'hero' ? null : id, bedSlot);
                else if (id) tapThing(id);
                // 這裡刻意跟 2D 不一樣（就算 2D 會照原路走完也不跟）：正在走去某個固定物（goPlace）的途中點地面，walkToPoint 會換成走到新點、
                // 原本那件事不做了。小孩點了別的地方就是改主意了，跟著手指走比較合理，走到一半突然開出一張面板反而嚇人。
                // （2026-12-25 獨立檢查回報 2D 會照樣走到固定物並做事；同一天用真的滑鼠在 camp2d 重試，2D 也是換成走到新點，沒有重現。）
                else {
                    const nat = area === 'yard' ? world.pick(e.global, ['nature']) : null;      // N3：擺設、固定物、隊員、花圃都沒點到才輪到動植物
                    if (nat && tapNature(nat)) return;
                    const pt = world.pointAt(e.global);
                    // 營地小屋 S3：屋裡點室內的地板＝走過去；點屋外（含門外那一格）＝先走出去、再走到那一點
                    if (pt && area === 'hut' && !inHutCell(Math.floor(pt.x), Math.floor(pt.y))) leaveHut(pt);
                    else if (pt) walker.walkToPoint(pt);
                }
            },
            onBegin: e => {
                if (mode === 'decorate') {
                    const id = world.pick(e.global, ['item']), t = id ? itemOf(id) : null;
                    if (t) {
                        drag = { t, from: { c: t.c, r: t.r }, cell: { c: t.c, r: t.r }, why: '', overBag: false, edge: { x: 0, y: 0 }, at: { x: e.global.x, y: e.global.y },
                            goal: null, goalCell: null, goalAt: -1e9, goalStale: false };
                        selected = null;
                        world.liftItem(t.id, DRAG_LIFT);
                        // S2：隊員兩手舉起、跑過去（離得近就頂到頭上，遠了擺設照樣跟著手指）
                        world.carry(t.id);
                        walker.speed = CARRY_SPEED;
                        carryGoal();
                        world.wobble(true, t.id);
                        panels.hush();       // #3
                        VoiceService.playTap();
                    } else pan = world.panStart(e.global);
                    return;
                }
                steer.stick = panels.stick.show(e.global);
            },
            onDrag: e => {
                if (drag) { dragTo(e.global); return; }
                if (pan) { world.panMove(e.global); return; }
                if (!steer.stick) return;
                const v = viewDelta(e.global), d = Math.hypot(v.dx, v.dy);
                const reach = Math.min(d, steer.stick.r), k = d > 0 ? reach / d : 0;
                panels.stick.knob(v.dx * k, v.dy * k);
                if (d < steer.stick.r * STICK_DEAD) walker.steer(0, 0);
                else walker.steer(v.dx / d * reach / steer.stick.r, -v.dy / d * reach / steer.stick.r);
            },
            onEnd: () => { if (drag) dragEnd(); pan = false; world.panEnd(); stickEnd(); },
            onCancel: () => { if (drag) { drag.why = drag.why || 'out'; drag.overBag = false; dragEnd(); } pan = false; world.panEnd(); stickEnd(); }
        });

        // ----- HUD 和面板 -----
        // #13：host 一律包一層（函式是後面才宣告的）
        panels = createCampPanels(screen, nav, {
            takeOut: f => takeOut(f),
            tendPlant: () => tendPlant(),
            refreshFixed: () => refreshFixed(),
            mode: () => mode,
            groundCount: () => items().length,
            setMode: next => setMode(next),
            area: () => area,                                   // 營地小屋 S5：室內佈置時才有「牆和地板」
            hutStyle: () => Save.hutStyle(),
            setHutStyle: (w, f) => setHutStyle(w, f)
        });
        // 營地小屋與種花 S8：花圃的兩張面板（選花、一朵花）；種和拔在下面的 plantSlot／pullSlot
        const gardenUi = createGardenPanel(screen, { plant: (slot, k) => plantSlot(slot, k), pull: slot => pullSlot(slot) });
        const anyPanel = () => panels.anyOpen() || gardenUi.open;

        /** #5：畫面這一半——停下走路、放掉搖桿（連圈圈）、鍵盤歸零、清掉選到的和拖到一半的、鏡頭；最後交給 panels。 */
        function setMode(next) {
            // 營地小屋 S4：屋裡按「佈置」＝室內佈置（S3 時是先擋下、請她出去；hutWalk.refused 留著，S4 起不會再加）
            const back = drag ? drag.from : null;
            if (drag) { world.liftItem(drag.t.id, 0); world.placeItem(drag.t.id, drag.from.c, drag.from.r); panels.buttons.bag.setFace(T.panel, T.ink); }
            carryEnd();             // S2：拖到一半按「完成」：頭上那一件飛回原本那一格、手放下、速度換回來
            mode = next;
            const on = mode === 'decorate';
            selected = null; drag = null; pan = false; world.panEnd();
            stopWalk(); steer.keys = {}; stickEnd(); walker.steer(0, 0);
            if (back) stepAside(back);      // 她剛好站在那一件原本的格子上：讓開
            // 進佈置時記下「2D 這時候鏡頭看哪一格」和 3D 鏡頭看的點：之後背包拿出來的起點＝2D 的那一點＋3D 鏡頭後來移了多少（見 takeOut）
            decorFrom = on ? { base: cam2dCells(), t0: world.cameraTarget } : null;
            world.setCameraMode(on ? 'decorate' : 'walk');
            world.wobble(on);
            world.marks.decor({}); decorKey = '';
            world.marks.near(null); nearKey = '';
            gardenUi.hideAll();         // S8
            panels.setMode(next);
        }
        /** 營地小屋 S5：換牆和地板（存檔 world.hut、畫面馬上重畫那張貼圖）。 */
        function setHutStyle(wall, floor) {
            Save.setHutStyle(wall, floor);
            applyHutStyle();
        }
        /** 存檔的牆和地板畫到小屋上（認不得的畫成預設、不寫回存檔；跟現在一樣的話 hut3d 不重畫）。開營地、refresh 都走 refreshFixed 叫它。 */
        function applyHutStyle() {
            if (world.hut) world.hut.setStyle(Save.hutStyle().wall, Save.hutStyle().floor);
        }

        const onKey = down => ev => {
            const k = ev.key && ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
            if (!screen.activeInHierarchy || anyPanel()) return;       // #4（S8：花圃的面板也算）
            if (down && (k === ' ' || k === 'Enter') && near && mode === 'walk') { ev.preventDefault(); tapThing(near.id); return; }
            if (!KEYS[k] || mode !== 'walk') return;
            if (down) ev.preventDefault();
            steer.keys[k] = down;
            keyDir();
        };

        // ----- 擺設 -----
        // 彈完樂器回來要站回原地：走到樂器旁邊、開演奏畫面之前記下 { id, area, c, r（那一件在哪）, x, y, angle（她站哪、面向哪） }。只在記憶體。
        // 演奏畫面按「‹ 返回」會把 { from: id } 帶回來（open 的參數），對得上才用；從別的入口回營地沒有這個參數，照舊在家門口。
        let playedAt = null;
        /** 回營地時（syncItems 之後）站回樂器旁邊；那一件不在原處、站的地方被擋住就回 false（照舊在家門口）。 */
        function backToInstrument(from) {
            const p = playedAt, t = p && from === p.id ? itemOf(p.id) : null;
            playedAt = null;
            if (!t || t.area !== p.area || t.c !== p.c || t.r !== p.r || (p.area === 'hut' && !world.hut)) return false;
            if (footBlocked(mapOf(t), occ(), p.x, p.y)) return false;
            walker.place(p.x, p.y);
            walker.face(p.angle);
            world.hero.place(walker.x, walker.y, walker.angle);
            return true;
        }
        function tellItem(t) {
            const find = t.find, shown = factVisible(find, Daily.draft);
            const at = standFor(mapOf(t), occ(), { c: t.c, r: t.r }, walker);       // 室內的擺設（S3）用室內的地圖找站位
            const arrived = () => {
                lookAt(t);
                const play = ITEM_PLAYS[t.id];
                if (play) {         // 營地樂器 S5：可以彈的，直接開演奏畫面（不冒常識那一句）
                    world.bounce(t.id);
                    VoiceService.playPage();
                    if (!find.starter) { Save.markSeen(find.id); panels.refreshDot(); }       // 過關帶回來的那一件照樣算「看過」，圖鑑的紅點才會消
                    playedAt = { id: t.id, area: t.area, c: t.c, r: t.r, x: walker.x, y: walker.y, angle: walker.angle };
                    nav.show(play, { from: t.id });
                    return;
                }
                if (!actItem(t)) { world.bounce(t.id); VoiceService.playBloop(1.1); }       // 有互動的（itemacts.js）做它自己的事，沒有的照舊彈一下
                if (find.starter) { panels.say({ title: find.name, text: find.fact, seconds: 10 }); return; }       // 基本擺設不在圖鑑裡：沒有「看過」、沒有圖鑑的鈕
                Save.markSeen(find.id);       // #9
                panels.refreshDot();
                panels.say({ title: find.name, text: shown ? find.fact : '（這一樣的小知識，等大人看過就會出現。）', action: { caption: '看圖鑑 ›', fn: () => nav.show('book', { find: find.id }) }, seconds: 12 });
            };
            if (at) walker.goTo(at, arrived, at.path); else arrived();
        }
        // 可以點的動植物（N3）：走到旁邊（naturerules 的 beside，左右兩側優先；四周都走不到就原地）→ 牠做個小動作、出一聲、冒泡泡、記成看過。
        // 「看過」跟擺設記在同一個 Save.seen（id 是 nat- 開頭）；圖鑑的小紅點只看擺設，不受影響。
        const natureLog = { taps: 0, last: null, stood: null };
        function tapNature(id) {
            const f = fixedNature(id), row = NATURE[id];
            if (!f || !row || area !== 'yard') return false;
            const t = { c: f.cell[0], r: f.cell[1] }, o = occ();
            let at = null;
            for (const s of f.beside) { const path = at ? null : findPath(map, o, walker, { c: s[0], r: s[1] }); if (path) at = { c: s[0], r: s[1], path }; }
            if (!at) at = standFor(map, o, t, walker);
            natureLog.stood = null;
            const arrived = () => {
                natureLog.taps++; natureLog.last = id; natureLog.stood = at ? { c: at.c, r: at.r } : null;
                lookAt(t);
                if (world.nature) world.nature.act(id);
                VoiceService.playEffect(f.sfx[0], f.sfx[1]);
                Save.markSeen(id);
                panels.say({ title: row[0], text: natureLine(row, natureVisible(id, Daily.draft)), action: NATURE_BOOK_ON ? { caption: NATURE_BOOK, fn: () => nav.show('book', { find: id }) } : null, seconds: 12 });      // 鈕先不顯示，N4 放回來
            };
            if (at) walker.goTo(at, arrived, at.path); else arrived();
            return true;
        }
        // 擺設的互動（S3a）：itemacts.js 的 tap 做動作、sfx 出聲（world 不出聲）。沒登記的、做不起來的回 false，由呼叫的人彈一下
        const pianoAt = {};
        function actSound(id, s) {
            if (!s) return;
            let rate = s[1];
            if (Array.isArray(rate)) { const n = pianoAt[id] | 0; rate = rate[n % rate.length]; pianoAt[id] = n + 1; }
            const times = s[2] || 1, gap = s[3] || 0.12;
            for (let i = 0; i < times; i++) {
                if (i === 0) VoiceService.playEffect(s[0], rate);
                else setTimeout(() => VoiceService.playEffect(s[0], rate), i * gap * 1000);
            }
        }
        function actItem(t) {
            const a = ITEM_ACTS[t.id];
            if (!a || !a.tap) return false;
            const ok = world.itemAct(t.id, a.tap, ev => { if (ev === 'land' && a.land) VoiceService.playEffect(a.land[0], a.land[1]); });
            if (!ok) return false;
            actSound(t.id, a.sfx);
            return true;
        }
        function addItem(find, cell, fresh, where, fromBag) {
            const t = { id: find.id, kind: 'item', find, c: cell.c, r: cell.r, area: where === 'hut' ? 'hut' : 'yard' };      // area：營地小屋 S3
            // 新帶回來的從上面落下來（2D 是 0.25 秒起、一件晚 0.18 秒）；落地的木頭聲照 2D
            const o = fresh ? { drop: 0.25 + (fresh - 1) * 0.18, onLand: () => (fromBag ? campSfx('place', 0.9) : VoiceService.playBloop(0.9)) } : {};
            if (ITEM_MODELS[find.id]) o.model = ITEM_MODELS[find.id];          // S3b：這幾件畫成立體模型（?nomodel 時 world 不理）
            if (t.area === 'hut') o.hut = true;         // 營地小屋 S3：室內的擺設（小屋合上時 world 把它整個藏起來）
            const ok = world.addItem(find.id, find.icon, cell.c, cell.r, o);
            // 3D 放不上去也照樣記進 things：存檔裡它就在這一格（規則照算它佔著，跟 2D 一樣），
            // layout() 的「在清單上、3D 裡沒有」才抓得到（以前不記，存檔有、地上沒有，layout 看不出來）
            if (!ok) console.warn('[G34] 3D 營地放不下擺設 ' + find.id);
            const act = ITEM_ACTS[find.id];
            if (ok && act) { if (act.idle) world.itemIdle(find.id, act.idle); if (act.light) world.itemLight(find.id, true); }
            things.push(t);
            return t;
        }
        function settle(t, cell) {
            t.c = cell.c; t.r = cell.r;
            world.placeItem(t.id, cell.c, cell.r);
            world.bounce(t.id);
            campSfx('place', 0.8);
            const spot = spotOfCell(mapOf(t), cell.c, cell.r);
            if (t.area === 'hut') Save.placeIndoor(t.id, spot.u, spot.v);       // S4：室內的擺設（u、v 是 HUT_YARD 裡的比例）
            else Save.placeItem(t.id, spot.u, spot.v);
        }
        /** 把一件搬到某一格（佈置模式點兩下、除錯都走這裡）。回 { ok, why }（跨門搬的多一個 to）。
         *  S4：只搬得動現在這一區的（院子裡搬不到屋裡的、屋裡搬不到院子的）；院子裡點小屋（fid 'hut' 或小屋那幾格）、屋裡點門外那一格＝跨門搬。 */
        function moveItem(t, c, r, fid) {
            if (t.area !== area) { world.shake(t.id); VoiceService.playBloop(0.7); panels.say({ text: WHY.out, seconds: 4 }); return { ok: false, why: 'out' }; }
            const to = crossOf(t, c, r, fid);
            if (to) return crossMove(t, to);
            const why = c === t.c && r === t.r ? '' : whyAt(t, c, r);
            if (why) { world.shake(t.id); VoiceService.playBloop(0.7); panels.say({ text: WHY[why], seconds: 4 }); return { ok: false, why }; }
            settle(t, { c, r });
            return { ok: true, why: '' };
        }
        function stow(t) {
            Save.bagItem(t.id);
            dropThing(t);
            VoiceService.playPage();
            panels.refreshBag();       // #9
            panels.say({ text: '「' + t.find.name + '」收進背包了。想拿出來就按「背包」。', seconds: 5 });
        }
        /** 地上加小屋裡一共擺了幾件（營地小屋與種花 S1：GROUND_MAX 80 件的上限算的是這個，照存檔數、只數擁有的擺設）。owned 不給就自己算。 */
        function placedNow(owned) {
            return Save.placedCount((owned || ownedDeco((g, l) => Save.stars(g, l))).map(f => f.id));
        }
        /** 只有出現了的瓶子、訪客（'@' 開頭）的佔格：算「放了會不會把路堵住」時，加上地上的擺設一起看。 */
        function fixedOcc() {
            const o = occ(), out = {};
            for (const k of Object.keys(o)) if (String(o[k]).charAt(0) === '@') out[k] = o[k];
            return out;
        }
        /** 最近一次開營地搬了哪些（除錯 game.evicted）：[{ id, to: { u, v } | 'bag' }]。 */
        let evicted = [];
        /** 跑 hutplan.js 的 planEvictions、把結果寫回存檔（一般的時間戳：人沒動，但這是這一台的新安排，要蓋過舊位置）。回搬了的那幾件。 */
        function runEvictions(owned) {
            const spots = {};
            for (const f of owned) { const s = Save.spot(f.id); if (s) spots[f.id] = s; }
            const moves = planEvictions(map, spots, fixedOcc());      // 只算出現了的瓶子、訪客；地上的擺設照存檔算
            for (const m of moves) { if (m.to === 'bag') Save.bagItem(m.id); else Save.placeItem(m.id, m.to.u, m.to.v); }
            return moves;
        }
        /** 最近一次開營地／refresh 小屋裡搬了哪些（除錯 game.indoorMoved）。 */
        let indoorMoved = [];
        /** 跑 hutplan.js 的 planIndoorEvictions、寫回存檔（Save.placeIndoor／bagItem，一般的時間戳，跟 runEvictions 一樣）。 */
        function runIndoorEvictions(owned) {
            const spots = {};
            for (const f of owned) { const s = Save.spot(f.id); if (s && Save.where(f.id) === 'hut') spots[f.id] = s; }
            const moves = planIndoorEvictions(hutMap, spots);
            for (const m of moves) { if (m.to === 'bag') Save.bagItem(m.id); else Save.placeIndoor(m.id, m.to.u, m.to.v); }
            return moves;
        }
        /** 照存檔把地上的擺設排好（照 camp2d.js 的 syncItems）。回這次新放的。 */
        function syncItems() {
            const owned = ownedDeco((g, l) => Save.stars(g, l));
            const ownedIds = {};
            for (const f of owned) ownedIds[f.id] = true;
            // 營地小屋與種花 S1：存的格子現在被小屋、花圃、後牆那一排佔掉的擺設，搬到旁邊（或收進背包）、照一般的時間戳寫回存檔。
            // 每次開營地都跑（舊版裝置之後又擺進那些格子，下次會再搬一次）；平常什麼都不做。
            evicted = runEvictions(owned);
            // 2026-12-28：小屋裡也搬一次（在門格、同一格兩件、超過 24 件、把空格跟門隔開的），照一般的時間戳寫回存檔，跟上面戶外的一樣
            indoorMoved = runIndoorEvictions(owned);
            if (indoorMoved.length) evicted = evicted.concat(indoorMoved);
            const once = {};
            // 營地小屋 S3：小屋裡的（where 'hut'）也畫出來；換了地方（地上 ↔ 小屋）的先拿掉、下面照新的地方重加
            const areaOf = id => { const w = Save.where(id); return w === 'ground' ? 'yard' : w === 'hut' ? 'hut' : null; };
            for (const t of items().slice()) {
                if (!ownedIds[t.id] || areaOf(t.id) !== t.area || once[t.id]) dropThing(t);
                once[t.id] = true;
            }
            const entries = [];
            for (const f of owned) { const s = Save.spot(f.id); if (Save.where(f.id) === 'ground') entries.push({ id: f.id, u: s.u, v: s.v, at: s.at, auto: !!f.starter && !(s.at > 0) }); }
            const solved = resolveItems(map, entries), taken = solved.taken;
            const fresh = [], starters = [], starterBagged = [];
            let stowed = 0, count = placedNow(owned);      // 80 件的上限算地上＋小屋裡（存檔裡的件數；planEvictions 已經寫回去了）
            fresh.evicted = evicted;
            // 基本擺設（新存檔送的，舊存檔第一次進來也補）：還沒有位置的，擺到帳篷前面約定的格子；放不下進背包。不算「帶回來的」，不落下、不 announce。
            // 怎麼挑格子在 starterplan.js（純函式，2D 共用）；寫進存檔時帶 auto（時間記 0，輸給任何一台上人動過的安排）。
            const plan = planStarters(map, { starters: owned, hasSpot: id => !!Save.spot(id), occ: Object.assign({}, occ(), taken), count, cells: STARTER_CELLS, fallback: FRESH_FROM });
            for (const p of plan.placed) {
                taken[K(p.cell.c, p.cell.r)] = p.find.id;
                Save.placeItem(p.find.id, p.u, p.v, { auto: true });
                count++;
                starters.push(p.find);
                entries.push({ id: p.find.id, u: p.u, v: p.v, at: 0, auto: true });
                solved.cells[p.find.id] = p.cell;
            }
            for (const find of plan.bagged) { Save.bagItem(find.id, { auto: true }); starterBagged.push(find); }
            for (const find of owned) {
                if (find.starter || Save.spot(find.id)) continue;
                const reach = Object.assign(fixedOcc(), taken);      // S1 修正 2：新帶回來的也不放在會把站位圍死的格子（以前只看空不空）
                const cell = count < GROUND_MAX && fresh.length < FRESH_MAX ? nearestFree(map, FRESH_FROM[0], FRESH_FROM[1], null, (c, r) => !whyNot(map, reach, c, r)) : null;
                if (!cell) { Save.bagItem(find.id); stowed++; continue; }
                taken[K(cell.c, cell.r)] = find.id;
                const spot = spotOfCell(map, cell.c, cell.r);
                Save.placeItem(find.id, spot.u, spot.v);
                count++;
                fresh.push(find);
                addItem(find, cell, fresh.length);
            }
            for (const e of entries) {
                const cell = solved.cells[e.id], had = itemOf(e.id);
                if (!cell) { if (had) dropThing(had); continue; }
                if (!had) addItem(findById(e.id), cell, 0);
                else if (!drag || drag.t !== had) { had.c = cell.c; had.r = cell.r; world.placeItem(had.id, cell.c, cell.r); }
            }
            // 營地小屋 S3：小屋裡的擺設（存檔 { bag: 1, in: 'hut', u, v }，u、v 是 HUT_YARD 裡的比例）照室內的地圖排：
            // 同一格兩件、門格這種不能擺的，跟地上一樣交給 resolveItems 挪到最近的空格（只拿來顯示，不寫回存檔；S4 佈置時才會寫）
            const inside = [];
            for (const f of owned) { const s = Save.spot(f.id); if (areaOf(f.id) === 'hut' && s) inside.push({ id: f.id, u: s.u, v: s.v, at: s.at }); }
            const hutSolved = resolveItems(hutMap, inside);
            for (const e of inside) {
                const cell = hutSolved.cells[e.id], had = itemOf(e.id);
                if (!cell) { if (had) dropThing(had); continue; }
                if (!had) addItem(findById(e.id), cell, 0, 'hut');
                else if (!drag || drag.t !== had) { had.c = cell.c; had.r = cell.r; world.placeItem(had.id, cell.c, cell.r); }      // S4：正在拖的那一件不拉回去
            }
            fresh.stowed = stowed;
            fresh.starters = starters; fresh.starterBagged = starterBagged;
            fresh.starterWhere = starterWhere(plan.placed);
            return fresh;
        }

        // ----- 背包（#1 的面板在 camppanels；拿出來的規則在這裡） -----
        /** 2D 的鏡頭這時候看的那一點（格子單位）：camp2d.js 的 followHero（隊員頭上 CAM_UP_2D、停著不往前看）＋ clampCamera，
         *  畫面大小用這個畫面自己的設計座標（2D 的 Stage 貼滿畫面，一樣大）。 */
        function cam2dCells() {
            const r = screen.rect, TW = map.tile.w, TH = map.tile.h;
            const vw = r && r.width > 0 ? r.width : 1600, vh = r && r.height > 0 ? r.height : 900;
            const c = clampCamera(walker.x * TW, walker.y * TH - CAM_UP_2D, vw, vh, map.w, map.h);
            return { x: c.x / TW, y: c.y / TH };
        }
        /** 背包拿出來從哪一格往外找空位，[c, r]。
         *  平常：隊員下面那一格（跟 2D 一樣）。佈置時：2D 是「鏡頭中心那一格」，而 2D 的鏡頭看的是隊員頭上，所以起點落在隊員上面一列；
         *  3D 的鏡頭看的是隊員本人，直接拿 cameraTarget 會從隊員站的那一格開始找。所以照 2D 算進佈置那一刻的起點，
         *  之後 3D 鏡頭拖了、捲了多少就跟著挪多少（兩邊的拖法本來就不一樣大，拖過之後不會一格不差）。 */
        function takeOutFrom() {
            if (mode !== 'decorate') return [Math.floor(walker.x), Math.floor(walker.y) + 1];
            const ct = world.cameraTarget, d = decorFrom || { base: ct, t0: ct };
            const moved = v => (Math.abs(v) < 1e-3 ? 0 : v);       // 鏡頭的小數雜訊不算移動（2D 的起點常常剛好落在整數格線上，差一點點就 floor 到隔壁）
            return [Math.floor(d.base.x + moved(ct.x - d.t0.x)), Math.floor(d.base.y + moved(ct.y - d.t0.y))];
        }
        /** 哪些格子可以放：2D 的（院子裡、本來能擺、沒東西）再加兩條，2D 運氣不好時會犯、3D 不犯：
         *  不放在隊員腳底踩著的格（放了 layout 會報「隊員站在擋路的格子裡」）、不放在會把路堵住的格（跟拖過去放的 whyNot 'path' 同一條）。 */
        function takeOutFits(o) {
            const under = footBlocked(map, o, walker.x, walker.y);
            return (c, r) => {
                if (!placeable(map, c, r) || o[K(c, r)]) return false;
                const k = K(c, r);
                o[k] = '?';
                const stepsOn = !under && footBlocked(map, o, walker.x, walker.y);
                delete o[k];
                return !stepsOn && keepsReach(map, o, c, r);
            };
        }
        /** 營地小屋 S4：在屋裡從背包拿出來＝放進屋裡。從隊員那一格往外找（室內的規則 indoorWhy，也不放在她腳底踩著的格）。 */
        function takeOutIndoor(find) {
            if (placedNow() >= GROUND_MAX) { panels.bagNote(HUT_ALL_FULL); return false; }
            if (hutCount() >= INDOOR_MAX) { panels.bagNote(HUT_FULL); return false; }
            const o = occ(), Y = HUT.cells, under = footBlocked(hutMap, o, walker.x, walker.y);
            const fc = clamp(Math.floor(walker.x), Y[0], Y[0] + Y[2] - 1), fr = clamp(Math.floor(walker.y), Y[1], Y[1] + Y[3] - 1);
            const cell = nearestFree(hutMap, fc, fr, null, (c, r) => {
                if (indoorWhy(hutMap, o, c, r)) return false;
                const k = K(c, r);
                o[k] = '?';
                const stepsOn = !under && footBlocked(hutMap, o, walker.x, walker.y);
                delete o[k];
                return !stepsOn;
            });
            if (!cell) { panels.bagNote(HUT_NO_ROOM); return false; }
            const spot = spotOfCell(hutMap, cell.c, cell.r);
            Save.placeIndoor(find.id, spot.u, spot.v);
            const t = addItem(find, cell, 1, 'hut', true);
            panels.refreshBag();
            if (mode === 'decorate' && t) selected = t;
            return true;
        }
        function takeOut(find) {
            if (area === 'hut') return takeOutIndoor(find);        // 營地小屋 S4（S3 時是先擋下、請她出去）
            if (placedNow() >= GROUND_MAX) { panels.bagNote('地上放滿了，先收幾樣進背包。'); return false; }
            const cell = nearestFree(map, ...takeOutFrom(), null, takeOutFits(occ()));
            if (!cell) { panels.bagNote('地上沒有空位了。'); return false; }
            const spot = spotOfCell(map, cell.c, cell.r);
            Save.placeItem(find.id, spot.u, spot.v);
            const t = addItem(find, cell, 1, undefined, true);
            panels.refreshBag();
            if (mode === 'decorate' && t) selected = t;
            return true;
        }

        // ----- 固定在地圖上的：帳篷、告示板、營火、盆栽、瓶子、訪客、石頭迷宮 -----
        const acts = {};
        /** 走到那樣東西前面、轉過去、做它的事。 */
        function goPlace(id) {
            const p = map.places[id];
            panels.hush();       // #3
            walker.goTo({ c: p.stand[0], r: p.stand[1] }, () => { walker.face(p.face); if (acts[id]) acts[id](); });
        }
        // #10：告示板、營火、瓶子先 playPage 再開面板
        acts.tent = () => { VoiceService.playPage(); nav.show('dressup'); };
        acts.sign = () => { VoiceService.playPage(); panels.openToday(); };
        acts.ruins = () => { VoiceService.playPage(); nav.show('build'); };
        acts.fire = () => { VoiceService.playPage(); if (world && world.ambient) world.ambient.burst('fire'); panels.openFire(); };
        acts.plant = () => {
            const before = Daily.plant();
            const now = before.watered || before.grown ? before : Daily.water();
            world.setFixedIcon('plant', now.info.icon);
            world.bounce('plant');
            VoiceService.playBloop(1.2);
            const grew = now.stage > before.stage;
            panels.say({
                title: '小盆栽：' + now.info.name,
                text: (grew ? '澆水了！' : now.grown ? '它長大了，不用再澆水。' : '今天澆過水了，明天再來看看。') + (now.showFact ? now.info.fact : ''),
                seconds: 10
            });
        };
        const tendPlant = () => goPlace('plant');
        acts.bottle = () => { VoiceService.playPage(); panels.openBottle(); };
        // 營地小屋 S3：點小屋＝走到門口 (18,8)、進去、自己走進門格。?nohut（沒有小屋可以畫）時只是走到門口轉過去。
        acts.hut = () => { if (world.hut) enterHut(true); };
        acts.visitor = () => {
            const v = Daily.visitor();
            if (!v) return;
            VoiceService.playBloop(1.2);
            panels.say({ title: v.who.name, text: v.who.hello, action: { caption: '好啊 ›', fn: () => panels.startTask(v.task) }, seconds: 12 });      // #10
        };
        function refreshFixed() {
            const tasks = Daily.tasks();
            const b = Daily.bottle();
            fixedOn.bottle = tasks.some(t => t.kind === 'bottle') && !!b;
            world.setFixedActive('bottle', fixedOn.bottle);
            const v = Daily.visitor();
            fixedOn.visitor = !!v;
            world.setFixedActive('visitor', fixedOn.visitor);
            if (v) world.setFixedIcon('visitor', v.who.icon);
            world.setFixedIcon('plant', Daily.plant().info.icon);
            applyHutStyle();                                            // 營地小屋 S5：牆和地板（同步換了也跟著換）
            gardenSync();       // 花（S7 交給 world；S8 長大的彈一下、開著的面板對一次）：開營地、refresh 都走這裡
        }

        // ----- 營地小屋與種花 S8：種花、拔花（規格 2.7～2.9） -----
        const bedLay = bedLayout(map.places);
        const BED_IDS = { bedA: true, bedB: true, bedC: true };
        const FRAME_EDGE = 0.16;                 // 離整塊花圃外緣這麼近算點在木框上（flowers3d 的 INSET 0.04＋框厚 0.12）
        const FLOWER_TAP = [0.3, 0.72, 0.72];    // 每一階從土面往上多高的地方算「花頭」（小芽矮；花苞、開花的莖 0.4～0.62 加上頭）
        const SLOT_CORE = 0.3;                   // 格心區的半徑（格子單位；格子半寬 0.5 的六成）：落在這裡比花頭、隊員優先（修正 3）
        let seenStages = null;                   // 上次看到每一格長到第幾階 { slot: 'k:g' }，只在記憶體；null＝這次 App 開著還沒看過（第一次開營地不彈）
        const gardenLog = { taps: 0, lastSlot: undefined, lastHint: '', planted: 0, pulled: 0, bounced: [], bounces: 0 };     // bounced 只留最近 60 個；bounces 是一共彈了幾次
        /** 點 p 到線段 a–b 的距離（螢幕像素）。 */
        function segDist(p, a, b) {
            const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
            const t = L > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
            return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
        }
        /** 手指點在哪一朵花上（花比土高：射線穿過花頭會打到後面那一格的土，所以先看花）。花頭一圈（半徑≈0.22 格）或莖（窄一點）；
         *  好幾朵疊在一起挑最前面的（根在螢幕上最下面的）。沒有回 null。 */
        function flowerAtTap(global) {
            const f = world.flowers;
            if (!f || area !== 'yard') return null;
            let best = null;
            for (const p of f.plants) {
                const cell = bedLay.cellOfSlot(p.slot);
                if (!cell) continue;
                const x = cell[0] + 0.5, z = cell[1] + 0.5, top = SOIL_Y + FLOWER_TAP[p.g];
                const a = world.screenOfPoint(x, z, SOIL_Y + 0.05), b = world.screenOfPoint(x, z, top), e = world.screenOfPoint(x + 0.22, z, top);
                if (!a || !b || !e) continue;
                const r = Math.hypot(e.x - b.x, e.y - b.y);
                const d = Math.min(Math.hypot(global.x - b.x, global.y - b.y), segDist(global, a, b) + r * 0.55);
                if (d > r) continue;
                if (!best || a.y > best.y + 0.5 || (Math.abs(a.y - best.y) <= 0.5 && d < best.d)) best = { slot: p.slot, y: a.y, d };      // 根在螢幕上越下面越前面
            }
            return best ? best.slot : null;
        }
        /** 點到花圃（pick 回 bedA／B／C）或花頭時是哪一格：花頭優先，再看射線打到土面（SOIL_Y）落在哪一格。
         *  回 格子編號｜null（點在框上、算不出來）｜undefined（沒點到花圃也沒點到花：照平常走路）。bed＝pick 回的那一塊（null＝pick 沒打到東西）。 */
        function slotAtTap(global, bed) {
            const hit = flowerAtTap(global);
            if (hit) return hit;
            if (!bed) return undefined;
            const pt = world.pointAt(global, SOIL_Y);
            const slot = pt ? bedLay.slotOf(Math.floor(pt.x), Math.floor(pt.y)) : null;
            if (!slot || 'bed' + slot.charAt(0) !== bed) return null;
            const c = map.places[bed].cells, e = FRAME_EDGE;
            if (pt.x < c[0] + e || pt.x > c[0] + c[2] - e || pt.y < c[1] + e || pt.y > c[1] + c[3] - e) return null;
            return slot;
        }
        /** 手指的射線打在土面（SOIL_Y）的那一點如果落在某一格的「格心區」（離格子中心 ≤ SLOT_CORE 格），回那一格；不然 null。
         *  （2026-12-28 修正 3：前排開了花或花苞時，花頭在畫面上剛好蓋住後一排的土面中心，以前點後排的格心會開成前排那朵花；
         *  隊員站在站位時頭也蓋在後排上。格心區比花頭、隊員優先，所以每一格的中心一定點得到自己。） */
        function coreSlot(global) {
            const pt = world.pointAt(global, SOIL_Y);
            if (!pt) return null;
            const c = Math.floor(pt.x), r = Math.floor(pt.y), slot = bedLay.slotOf(c, r);
            if (!slot) return null;
            return Math.hypot(pt.x - c - 0.5, pt.y - r - 0.5) <= SLOT_CORE ? slot : null;
        }
        /** 平常模式點一下算不算點花圃。規則（2026-12-28 修正 3）：pick 到擺設（或別的固定物）＝照舊是那一樣；
         *  pick 到花圃、隊員或沒打到東西時，射線打在土面的那一點落在某一格的格心區＝那一格（不管上面蓋著前排的花頭還是隊員）；
         *  格心區以外：pick 到隊員＝點隊員，pick 到花圃或沒打到東西＝照 slotAtTap（花頭→那朵花、土→那一格、框→null）。回值同 slotAtTap。 */
        function bedTapSlot(global, id) {
            if (area !== 'yard') return undefined;
            if (id && id !== 'hero' && !BED_IDS[id]) return undefined;
            const core = coreSlot(global);
            if (core) return core;
            if (id === 'hero') return undefined;
            return slotAtTap(global, id);
        }
        /** 手指點了花圃：走到那一塊的站位，到了才開面板（走到一半改點別的地方，walker 的 then 換掉，這件事就不做了）。 */
        function tapBed(bed, slot) {
            VoiceService.playTap();
            gardenLog.taps++; gardenLog.lastSlot = slot;
            goBed(bed || 'bed' + slot.charAt(0), slot);
        }
        function goBed(bed, slot) {
            const p = map.places[bed];
            panels.hush();
            walker.goTo({ c: p.stand[0], r: p.stand[1] }, () => {
                walker.face(p.face);
                if (mode !== 'walk' || area !== 'yard' || !screen.activeInHierarchy) return;
                if (slot) openSlot(slot); else bedHint(bed);
            });
        }
        function gardenSay(text) { gardenLog.lastHint = text; panels.say({ text, seconds: 5 }); }
        /** 到了站位、點的是哪一格：種了＝那一朵的卡；空的＝有種子開選花、沒有就說怎麼拿。 */
        function openSlot(slot) {
            if (!world.flowers) { gardenSay(GARDEN_HIDDEN); return; }       // ?noflower：看不到花就不種
            const plot = plantAtSlot(Save.garden(), slot);
            if (plot) { gardenUi.openCard(slot, plot, Daily.draft); return; }
            const n = Save.seeds();
            if (n > 0) gardenUi.openPick(slot, n);
            else { VoiceService.playBloop(0.8); gardenSay(GARDEN_NO_SEED); }
        }
        /** 點在框上（或從 tapThing／鍵盤走到花圃）：不替她挑格子，只說一句。 */
        function bedHint(bed) {
            const g = Save.garden();
            let empty = 0;
            for (const s of bedLay.slots) if ('bed' + s.charAt(0) === bed && !plantAtSlot(g, s)) empty++;
            world.bounce(bed);
            gardenSay(world.flowers ? gardenFrameHint(Save.seeds(), empty) : GARDEN_HIDDEN);
        }
        acts.bedA = () => bedHint('bedA');
        acts.bedB = () => bedHint('bedB');
        acts.bedC = () => bedHint('bedC');
        function plantSlot(slot, kind) {
            const r = Save.plantFlower(slot, kind);
            gardenUi.hideAll();
            if (!r.ok) { VoiceService.playBloop(0.7); gardenSay(r.why === 'noseed' ? GARDEN_NO_SEED : GARDEN_CANT); gardenSync(); return false; }
            gardenLog.planted++;
            gardenSync();           // 新的那一朵不在 seenStages 裡：gardenSync 讓它彈一下
            campSfx('plant', 1.3);
            const f = flowerById(kind);
            gardenSay(gardenPlantedNote(f ? f.name : '') + gardenSeedLine(Save.seeds()));
            return true;
        }
        function pullSlot(slot) {
            const r = Save.pullFlower(slot);
            gardenUi.hideAll();
            gardenSync();
            if (!r.ok) { VoiceService.playBloop(0.7); return false; }
            gardenLog.pulled++;
            campSfx('pull', 0.8);
            gardenSay(GARDEN_PULLED + gardenSeedLine(Save.seeds()));
            return true;
        }
        /** 存檔的花交給 world；跟記憶體裡上次看到的比，長大的（同一種、階段變大）和新冒出來的彈一下（第一次不彈）；開著的面板對一次。 */
        function gardenSync() {
            const g = Save.garden(), now = {};
            if (world.setGarden) world.setGarden(g);
            const f = world.flowers;
            for (const p of plantsOf(g)) {
                now[p.slot] = p.k + ':' + p.g;
                if (!seenStages) continue;
                const was = seenStages[p.slot], wasK = was ? was.split(':')[0] : null, wasG = was ? Number(was.split(':')[1]) : -1;
                if ((!was || wasK !== p.k || p.g > wasG) && f && f.bounce(p.slot)) { gardenLog.bounced.push(p.slot); gardenLog.bounces++; }
            }
            if (gardenLog.bounced.length > 60) gardenLog.bounced.splice(0, gardenLog.bounced.length - 60);
            seenStages = now;
            // 開著的面板（同步進來改了）：那一格被種了／沒種子了就關選花；那一朵不見了、換了一種就關卡，還在就重畫
            const st = gardenUi.state;
            if (st.which === 'pick') {
                if (plantAtSlot(g, st.slot) || !(Save.seeds() > 0)) gardenUi.hideAll(); else gardenUi.setSeeds(Save.seeds());
            } else if (st.which === 'card') {
                const plot = plantAtSlot(g, st.slot);
                if (!plot || plot.k !== st.kind) gardenUi.hideAll(); else gardenUi.openCard(st.slot, plot, Daily.draft, true);
            }
        }

        // ----- 靠近誰、字牌、亮圈 -----
        const fixedPos = world.fixed;        // 位置不會變，記一份（每幀拿會一直生物件）
        function nearList() {
            const list = [];
            if (area === 'hut') {        // 營地小屋 S3：屋裡只有室內的擺設和門
                list.push({ id: 'door', kind: 'door', x: HUT.out[0] + 0.5, y: HUT.out[1] - 0.12, half: 0.5 });
                for (const t of things) if (t.area === 'hut') list.push({ id: t.id, kind: 'item', t, x: t.c + 0.5, y: t.r + ITEM_FOOT, half: 0.5 });
                return list;
            }
            for (const id of FIXED_IDS) {
                const p = map.places[id];
                if (!p || !isOn(id)) continue;
                const cl = p.cells;
                list.push({ id, kind: 'fix', x: cl[0] + cl[2] / 2, y: cl[1] + cl[3] - 0.12, half: cl[2] / 2 });
            }
            for (const t of things) if (t.area !== 'hut') list.push({ id: t.id, kind: 'item', t, x: t.c + 0.5, y: t.r + ITEM_FOOT, half: 0.5 });
            return list;
        }
        function nearName(n) {      // #1
            if (n.kind === 'item') return n.t.find.name;
            if (n.kind === 'door') return '出去';
            if (n.id === 'visitor' && Daily.visitor()) return Daily.visitor().who.name;
            return map.places[n.id].label;
        }
        function showNearMark() {
            let key = '';
            let args = null;
            if (mode === 'walk' && near) {
                if (near.kind === 'item') args = [near.t.c + 0.5, near.t.r + 0.55, 0.62, 0.32];
                else {
                    const f = fixedPos[near.id] || { x: near.x };
                    args = [f.x, near.y - 0.3, Math.min(1.5, near.half + 0.2), 0.35];
                }
                key = args.join(',');
            }
            if (key === nearKey) return;
            nearKey = key;
            if (args) world.marks.near(args[0], args[1], args[2], args[3]); else world.marks.near(null);
        }
        function showDecor() {
            let o = {};
            if (mode === 'decorate') {
                const focus = drag ? drag.cell : selected ? { c: selected.c, r: selected.r } : null;
                o = {
                    focus,
                    cell: drag ? { c: drag.cell.c, r: drag.cell.r, ok: !drag.why } : null,
                    selected: selected && !drag ? { c: selected.c, r: selected.r } : null
                };
            }
            const key = JSON.stringify(o);
            if (key === decorKey) return;
            decorKey = key;
            world.marks.decor(o);
        }

        // ----- 泡泡跟著隊員（camppanels 的泡泡是固定在上面中間的；平常每幀照隊員頭頂挪錨點，佈置時放回上面中間） -----
        // 三個候選：頭上（優先）、左上、右上。頭上那個蓋到某個固定物（帳篷是換造型的入口）的螢幕框超過 BUBBLE_COVER，
        // 就挑三個裡蓋得最少的；換位置有遲滯（BUBBLE_HYST），走路時不會每幀左右跳。都夾在畫面裡、HUD 的鈕下面、字牌上面。
        const BUBBLE_SPOTS = ['head', 'left', 'right'];
        const bubblePos = { u: 0.2, v: 0.635, spot: 'head', switches: 0, was: false, cover: 0, since: 0 };
        /** 一個 Pixi global 的框（{x0,y0,x1,y1}）換成這個畫面錨點的比例（y 往上）。 */
        function fracBox(g) {
            const r = screen.rect;
            const pts = [[g.x0, g.y0], [g.x1, g.y0], [g.x0, g.y1], [g.x1, g.y1]].map(q => screen.fromWorld({ x: q[0], y: q[1] }));
            const us = pts.map(p => (p.x - r.xMin) / r.width), vs = pts.map(p => (p.y - r.yMin) / r.height);
            return { u0: Math.min.apply(null, us), u1: Math.max.apply(null, us), v0: Math.min.apply(null, vs), v1: Math.max.apply(null, vs) };
        }
        /** 泡泡候選位置蓋到固定物的比例：每個固定物（出現著的）被蓋住的面積 ÷ 它自己的面積，取最大的。 */
        function bubbleCover(u0, v0, boxes) {
            let worst = 0;
            for (const b of boxes) {
                const a = (b.u1 - b.u0) * (b.v1 - b.v0);
                if (a <= 1e-9) continue;
                const w = Math.min(b.u1, u0 + BUBBLE_W) - Math.max(b.u0, u0), h = Math.min(b.v1, v0 + BUBBLE_H) - Math.max(b.v0, v0);
                if (w > 0 && h > 0) worst = Math.max(worst, w * h / a);
            }
            return worst;
        }
        function placeBubble(dt) {
            const b = panels.bubble;
            bubblePos.since += dt || 0;
            if (!b.active) { bubblePos.was = false; return; }
            const fresh = !bubblePos.was;       // 剛冒出來（新的一句）：不看遲滯，直接挑最好的
            bubblePos.was = true;
            let u0 = 0.2, v0 = 0.635, spot = 'head', cover = 0;
            // 佈置時鏡頭不跟著她、泡泡講的是「放不下」這種提示：回到 2D 的位置（上面中間）
            const head = mode === 'walk' ? world.screenOfPoint(walker.x, walker.y, (world.hero.height || 1.25) + 0.12) : null;
            const r = screen.rect;
            if (head && r && r.width > 0 && r.height > 0) {
                const p = screen.fromWorld(head);
                const u = (p.x - r.xMin) / r.width, v = (p.y - r.yMin) / r.height;      // fromWorld 的 y 往上，正好是錨點的方向
                const vv = clamp(v + 0.02, BUBBLE_LOW, BUBBLE_TOP - BUBBLE_H);
                const at = {
                    head: clamp(u - BUBBLE_W / 2, 0.02, 0.98 - BUBBLE_W),
                    left: clamp(u + 0.08 - BUBBLE_W, 0.02, 0.98 - BUBBLE_W),       // 泡泡大半在她左邊，右端還在她頭上一點
                    right: clamp(u - 0.08, 0.02, 0.98 - BUBBLE_W)
                };
                const boxes = [];
                for (const id of FIXED_IDS) {
                    if (!map.places[id] || !isOn(id) || area === 'hut') continue;       // 屋裡（S3）看不到外面的固定物，不躲它們
                    const g = globalBox(world.boxOf(id));
                    if (g) boxes.push(fracBox(g));
                }
                const score = {};
                for (const s of BUBBLE_SPOTS) score[s] = bubbleCover(at[s], vv, boxes);
                // 成本：頭上沒蓋超過三成就當作 0（優先）；其他照蓋住的比例
                const cost = s => (s === 'head' && score.head <= BUBBLE_COVER ? 0 : score[s]);
                let best = 'head';
                for (const s of BUBBLE_SPOTS) if (cost(s) < cost(best) - 1e-6) best = s;
                spot = bubblePos.spot;
                if (fresh || (best !== spot && bubblePos.since >= BUBBLE_DWELL && cost(best) < cost(spot) - BUBBLE_HYST)) spot = best;
                u0 = at[spot]; v0 = vv; cover = score[spot];
            } else spot = 'top';
            if (spot !== bubblePos.spot) { if (!fresh) bubblePos.switches++; bubblePos.spot = spot; bubblePos.since = 0; }
            if (fresh) bubblePos.switches = 0;
            bubblePos.cover = cover;
            if (Math.abs(u0 - bubblePos.u) < 0.004 && Math.abs(v0 - bubblePos.v) < 0.004) return;
            bubblePos.u = u0; bubblePos.v = v0;
            ui.anchor(b, [u0, v0], [u0 + BUBBLE_W, v0 + BUBBLE_H]);
        }

        // ----- 螢幕上的框 -----
        // world.boxOf 回 3D 畫布座標（沒轉的邏輯像素）的 { x0, y0, x1, y1 }；有 setMinItemBox 之後 x0～y1 是補過的框，
        // 另外多 x、y、w、h（同一個框）和 drawn（照畫出來大小的框，一樣有 x0～y1）。直拿時畫布座標跟 Pixi global 差 90 度，所以一律走 globalOf。
        /** world.boxOf 回的框換成 Pixi global 的 { x0, y0, x1, y1 }（四個角各自轉，取外框）。沒有 x0 只有 x/y/w/h 的就當成已經是 global。 */
        function globalBox(b) {
            if (!b) return null;
            if (b.x0 !== undefined) {
                const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(q => world.stage.globalOf(q[0], q[1]));
                const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
                return { x0: Math.min.apply(null, xs), y0: Math.min.apply(null, ys), x1: Math.max.apply(null, xs), y1: Math.max.apply(null, ys) };
            }
            if (b.w !== undefined) return { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
            return null;
        }
        /** 螢幕 1 像素（Pixi global）＝這個畫面的設計座標幾個單位。量長度不量 x 分量：直拿時 Pixi 轉了 90 度，只看 x 會變成 0。 */
        function unitsPerPx() {
            const cx = (window.innerWidth || 1600) / 2, cy = (window.innerHeight || 900) / 2;
            const p = screen.fromWorld({ x: cx, y: cy }), a = screen.fromWorld({ x: cx + 100, y: cy });
            return Math.hypot(a.x - p.x, a.y - p.y) / 100 || 1;
        }
        /** #3 擺設的點擊框至少 MIN_ITEM_BOX 個設計單位：換成 Pixi global 的像素交給 world（那邊還沒有這個成員時不叫）。畫面大小變了重給。 */
        let minItemPx = 0;
        function syncMinItemBox() {
            if (typeof world.setMinItemBox !== 'function') return;
            const px = MIN_ITEM_BOX / unitsPerPx();
            if (Math.abs(px - minItemPx) < 0.5) return;
            minItemPx = px;
            world.setMinItemBox(px);
        }

        // ----- 3D 的 context 被收走（舊 iPad 切 App 回來常見）一直沒還回來：畫面中間出一顆大圓鈕，按了重新整理 -----
        // 不自動重新整理（小孩玩到一半會嚇到）；context 回來就收掉。
        const lostState = { for: 0, shown: 0 };
        const reload = ui.roundButtonBase('Reload', screen, T.yellow, [0.5, 0.5], [0, 0], 240).button;
        const reloadText = ui.text('Glyph', reload, '↻', 150, T.dark, { bestFit: [40, 150] });
        ui.inset(reloadText, 30);
        reload.onTap(() => { VoiceService.playPage(); lostState.reloads = (lostState.reloads | 0) + 1; screen.game.reloadNow(); });
        reload.setActive(false);
        function watchLost(dt) {
            const lost = !!(world.stage && world.stage.lost);
            lostState.for = lost ? lostState.for + dt : 0;
            const show = lost && lostState.for > LOST_WAIT;
            if (show !== reload.active) { reload.setActive(show); if (show) lostState.shown++; }
        }

        // ----- 2026-12-28 修正 5：花圃的站位在側邊，到了之後鏡頭對準那一塊花圃的中心 -----
        // 站位在側邊（campmap.js 的 places.bedX.stand）才不會擋住前排的花；可是鏡頭平常跟著她，花圃 5 格寬、1024×768 左右只看得到她兩邊各 4.5 格上下，
        // 最遠那一欄會出畫面。所以：她站在某一塊花圃的站位上、停下來（沒在走、沒有路要走）＝鏡頭看那一塊的中心（world.follow(x, y)，跟平常一樣的緩動、
        // 照樣夾在地圖裡）；離開站位（開始走、被搖桿推、被拖走、換地圖）、進小屋、切佈置模式＝馬上 follow(null) 跟回她。
        // 只看「她現在站哪、有沒有在走」，不記「是不是點花圃走過來的」：面板開著、關掉之後還站著、refresh、同步重畫都照樣對準；
        // 走路經過站位中心那一幀不算（要停下來才對準），已經對準時再點同一塊的別格（原地「走」一幀）也不會先鬆開。
        const BED_FOCUS_EPS = 0.05;              // 離站位中心幾格以內算站在站位上（goTo 走到的終點剛好是中心）
        let bedFocus = null;                     // 正在對準的那一塊花圃 id（null＝鏡頭跟著隊員）
        let bedFocusCount = 0;                   // 除錯：對準過幾次
        /** 隊員站在哪一塊花圃的站位上（離中心 BED_FOCUS_EPS 以內）；都不是回 null。 */
        function bedAtStand() {
            for (const id of Object.keys(BED_IDS)) {
                const p = map.places[id];
                if (p && Math.abs(walker.x - p.stand[0] - 0.5) <= BED_FOCUS_EPS && Math.abs(walker.y - p.stand[1] - 0.5) <= BED_FOCUS_EPS) return id;
            }
            return null;
        }
        function bedFocusStep() {
            let want = null;
            if (mode === 'walk' && area === 'yard' && screen.activeInHierarchy) {
                const at = bedAtStand();
                if (at && (at === bedFocus || (!walker.walking && !walker.path))) want = at;
            }
            if (want === bedFocus) return;
            bedFocus = want;
            if (want) {
                const c = map.places[want].cells;
                world.follow(c[0] + c[2] / 2, c[1] + c[3] / 2);
                bedFocusCount++;
            } else world.follow(null, null);
        }
        function bedFocusReset() { bedFocus = null; world.follow(null, null); }

        // ----- 每一幀：走路 → 交給 world → 靠近誰 → 字牌、亮圈 → 畫 -----
        // 每一幀做的事抽成 tick：除錯的 game.simulate 用同一段、用固定的 dt 推（量測不靠牆上時鐘）
        function tick(dt, render) {
            clock += dt;
            if (hutPeek && clock >= hutPeek.at) { const id = hutPeek.id; hutPeek = null; if (itemOf(id) && world.hut && world.hut.shown) { world.bounce(id); hutDecor.bounced++; } }      // 跨門搬進去：屋頂打開了，那一件彈一下
            if (hutNote && !hutPeek && (clock >= hutNote.at || !(world.hut && world.hut.shown))) {      // 屋頂合上了（或等太久）：才說「放進小屋了」
                const n = hutNote; hutNote = null;
                if (panels.lastSay === n.last) panels.say({ text: n.text, seconds: 4 });
            }
            if (mode === 'walk') {
                if (steering()) panels.hush();       // #3：推搖桿的每一幀
                if (walker.then && anyPanel()) walker.then = null;       // 走到一半開了面板（背包、告示板、營火…）：照樣走完，但到了不做那件事（不然演奏畫面、更衣室會把面板蓋掉）
                const r = walker.step(dt);
                world.hero.set(walker.x, walker.y, walker.angle, r.moved);
                checkHutDoor(dt);       // 營地小屋 S3：走到門外那一格就出來、門外推搖桿往上就進去
                near = nearest(nearList(), walker, NEAR);
                bedFocusStep();         // 修正 5：站在花圃的站位時鏡頭對準那一塊花圃，一離開就跟回她
            } else if (bedFocus) {
                bedFocus = null; world.follow(null, null);          // 佈置模式：鏡頭照佈置的規矩（不看花圃），回平常模式時跟著隊員
            } else {
                near = null;
                if (drag && drag.edge && (drag.edge.x || drag.edge.y)) { world.edgeScroll(drag.edge.x, drag.edge.y, dt); dragTo(drag.at); }
                if (drag && drag.goalStale && clock - drag.goalAt >= CARRY_REGOAL) carryGoal();
                // S2：佈置時隊員也會走（跑去舉拖著的那一件、放完讓開）；沒有路要走時什麼都不動
                const r = walker.step(dt);
                world.hero.set(walker.x, walker.y, walker.angle, r.moved);
            }
            // #2：字牌藏不藏每幀決定
            panels.chip(near && mode === 'walk' && !anyPanel() ? '點一下：' + nearName(near) : null);
            showNearMark();
            showDecor();
            syncMinItemBox();       // 畫面大小變了（轉向、改視窗）就重給；沒變不叫
            world.frame(dt, render === false ? { render: false } : undefined);
            placeBubble(dt);
            watchLost(dt);
        }
        screen.onUpdate(dt => tick(dt));
        // 3D 的畫布跟著這個畫面開關（nav.show 會先關掉別的畫面再開要去的那個，所以切走的每一條路都會走 onDisable）
        screen.onEnable(() => { world.attach(); minItemPx = 0; syncMinItemBox(); });

        /** #7：存檔因為同步變了：只把地上的東西和幾個鈕對一次，不動隊員、不關面板。 */
        screen.refresh = () => {
            refreshFixed();         // 營地小屋 S3：先決定今天瓶子、訪客出不出現，syncItems 裡的搬家（planEvictions）才看得到它們佔的格子
            const dropped = syncCancel();       // 2026-12-28：正在拖／選著的那一件，存檔裡的位置被同步改了＝存檔贏，先放掉
            const fresh = syncItems();
            if (dropped) stepAside(null);       // 她剛好踩在那一件現在的格子上：讓開
            panels.refreshBag(); panels.refreshDot();
            if (panels.sheets.hutStyle.open) panels.markStyle();      // 營地小屋 S5：牆和地板的面板開著時，同步換了的那一格跟著變黃
            if (fresh.length) announce(fresh);
            else if (fresh.evicted.length) panels.say({ text: evictNote(fresh.evicted), seconds: 8 });
        };
        /** 存檔裡 t 現在在哪（地上／小屋的哪一格）跟畫面上的 t（拖之前、選起來時的那一格）一樣嗎。拖的時候 t.c、t.r 不動（只動畫面），
         *  存檔要到放手才寫，所以不一樣＝別台改的（收進背包、搬到別格、搬到屋裡屋外）。 */
        function savedMatches(t) {
            const w = Save.where(t.id), s = Save.spot(t.id);
            if (!s || (w !== 'ground' && w !== 'hut')) return false;
            if ((w === 'hut' ? 'hut' : 'yard') !== t.area) return false;
            const cell = cellOfSpot(w === 'hut' ? hutMap : map, s.u, s.v);
            return cell.c === t.c && cell.r === t.r;
        }
        /** 同步 refresh 時：拖著（含舉在頭上）、或點起來選著的那一件，存檔裡的位置變了就放掉（存檔贏，下面 syncItems 照存檔重畫）；
         *  沒變就照常拖下去。拖的那一件不放回原本那一格（syncItems 會放到存檔的位置），不出聲、不跳字。 */
        let syncCancels = 0;
        function syncCancel() {
            let dropped = false;
            if (drag && !savedMatches(drag.t)) {
                dropped = true;
                touchDrag.cancel();
                const d = drag;
                drag = null;
                carryEnd();
                world.liftItem(d.t.id, 0);
                world.wobble(mode === 'decorate');
                panels.buttons.bag.setFace(T.panel, T.ink);
                walker.stop();
                syncCancels++;
            }
            if (selected && !savedMatches(selected)) { selected = null; syncCancels++; }
            return dropped;
        }
        function announce(fresh) {
            panels.say({ title: '帶回來了！', text: fresh.map(f => '「' + f.name + '」').join('、') + '放在帳篷前面了。想搬去別的地方就按「佈置」。' + (fresh.stowed ? '其他 ' + fresh.stowed + ' 樣先放在背包裡。' : '') + starterAlso(fresh.starters, fresh.starterBagged, canPlay) + evictNote(fresh.evicted), seconds: 12 });
        }
        /** #6：先自己的 setMode('walk')，再 hideAll、refreshBag、refreshDot，最後歡迎詞／announce／hush。 */
        screen.open = arg => {
            world.attach();       // onEnable 已經叫過；直接 open（沒經過 setActive）時保險
            syncMinItemBox();
            world.hero.setLook(myLook());
            setMode('walk');
            // 營地小屋 S3：上次在屋裡離開的話，回來一律在屋外（家門口），小屋合上、鏡頭馬上回到平常那組
            if (area === 'hut') { area = 'yard'; walker.setMap(map); }
            hutWalk.wasIn = false; hutWalk.wantOut = false; hutWalk.then = null;
            world.exitHut({ snap: true });
            walker.place(map.home.c + 0.5, map.home.r + 0.5);
            walker.face('down');
            world.hero.place(walker.x, walker.y, walker.angle);
            panels.hideAll();
            gardenUi.hideAll();     // S8
            refreshFixed();         // 營地小屋 S3：先決定瓶子、訪客出不出現，再搬家（syncItems 裡的 planEvictions 要看到它們佔的格子）
            const fresh = syncItems();
            panels.refreshBag();
            panels.refreshDot();
            const back = backToInstrument(arg && arg.from);         // 彈完樂器回來：站回那一件旁邊
            if (!back) world.hero.play('wave');
            bedFocus = null;        // 修正 5：上次離開時對準花圃的話，不留到這次（下一行的 follow(null) 把鏡頭放回隊員身上）
            world.follow(null, null, { snap: true });
            if (back && inHutCell(Math.floor(walker.x), Math.floor(walker.y))) enterHut(false, true);       // 樂器在小屋裡：人也在小屋裡（跟自己走進去同一條路，只是不用等屋頂和鏡頭）
            const owned = ownedFinds((g, l) => Save.stars(g, l)).length;
            if (fresh.length) announce(fresh);
            else if (!owned && !back) panels.say({ title: '這裡是你的營地', text: '按著畫面拖就可以走。按「出發」去島上闖關，每過一關新的，就會帶一樣東西回來擺。' + welcomeExtra(fresh.starters, fresh.starterBagged, canPlay), seconds: 12 });
            else if (fresh.starters.length || fresh.starterBagged.length) panels.say({ title: '營地多了新東西', text: starterNote(fresh.starters, fresh.starterBagged, fresh.starterWhere, canPlay) + evictNote(fresh.evicted), seconds: 12 });
            else if (fresh.evicted.length) panels.say({ text: evictNote(fresh.evicted), seconds: 8 });
            else panels.hush();
        };
        screen.onDisable(() => {
            stopWalk(); steer.keys = {}; stickEnd(); walker.steer(0, 0);
            if (drag) {      // 拖到一半離開：放回原本那一格（觸控層自己的 onDisable 通常已經先收掉了）
                world.liftItem(drag.t.id, 0);
                world.placeItem(drag.t.id, drag.from.c, drag.from.r);
                panels.buttons.bag.setFace(T.panel, T.ink);      // #8
            }
            drag = null; pan = false; world.panEnd();
            hutNote = null;         // 等屋頂合上才說的那一句不留到下次開營地
            // S2：馬上收好（畫面關著不會再推時間）：頭上那一件回去、手放下、速度換回來；她踩在擺設上（拖的時候可以走過擺設原本的格子）就直接站到最近能站的格子
            carryEnd(true);
            if (footBlocked(curMap(), occ(), walker.x, walker.y)) {          // 在屋裡（S3）用室內的地圖
                const c = nearestWalk(curMap(), occ(), Math.floor(walker.x), Math.floor(walker.y));
                if (c) { walker.place(c.c + 0.5, c.r + 0.5); world.hero.place(walker.x, walker.y, walker.angle); }
            }
            gardenUi.hideAll();     // S8：花圃的面板不留到下次
            bedFocusReset();        // 修正 5：鏡頭對準花圃不留到下次
            world.detach();
        });
        // 鍵盤、失焦（2D 和 3D 只會建一個，所以不會兩邊都掛；最後才掛，前面丟錯就不會留下監聽）
        window.addEventListener('keydown', onKey(true));
        window.addEventListener('keyup', onKey(false));
        // 失焦、切到別的分頁（visibilitychange 變 hidden）：同一套收尾
        function windowLost() {
            steer.keys = {}; stickEnd(); walker.steer(0, 0);
            gardenUi.disarm();      // S8：「拔掉」按了一次就失焦：回來要重按兩次（面板照樣開著，跟其他面板一樣）
            // S2：拖到一半視窗失焦／頁面被藏起來（切到別的 App、別的分頁、系統跳出東西），放手的事件可能永遠不會來：安靜地放回原本那一格
            // （不出聲、不跳字），觸控層也放掉這根手指，免得擺設一直浮著、隊員一直舉著手
            if (drag) {
                touchDrag.cancel();
                const d = drag;
                drag = null;
                carryEnd();
                world.liftItem(d.t.id, 0);
                world.placeItem(d.t.id, d.from.c, d.from.r);
                world.wobble(mode === 'decorate');
                panels.buttons.bag.setFace(T.panel, T.ink);
                stepAside(d.from);
            }
        }
        window.addEventListener('blur', windowLost);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') windowLost(); });

        // ----- 除錯（名字跟 2D 一樣；多 renderer、view3d、pick、cellAt；ground 回 null） -----
        // #12（比 2D 多：renderer、fallback、world、view3d、pick、cellAt、minItemBox、bubbleAt、lost、reloadNow）
        screen.game = {
            map,
            renderer: '3d',
            fallback: null,
            world,
            get view3d() { return world.info; },
            /** 地上的擺設（小屋裡的在 game.indoor；營地小屋 S3 起畫面也會畫小屋裡的，這裡照舊只列地上的，跟 2D 一樣） */
            get items() { return items().filter(t => t.area !== 'hut').map(t => ({ id: t.id, c: t.c, r: t.r })); },
            /** 擺設現在的互動狀態：{ idle, act, light, flipped }（S3a）；沒有這一件回 null */
            itemState(id) { return world.itemState(id); },
            /** 不走路，直接做那一件的互動（itemacts.js 的 tap＋聲音）；回有沒有開始 */
            tryAct(id) { const t = itemOf(id); return !!t && actItem(t); },
            get hero() { return { x: walker.x, y: walker.y, angle: walker.angle, facing: walker.facing, walking: walker.walking, path: walker.path ? walker.path.length : 0,
                to: walker.path && walker.path.length ? { x: walker.path[walker.path.length - 1].x, y: walker.path[walker.path.length - 1].y } : null, avatar: world.hero.inner }; },
            /** 除錯：隊員直接站到 (x, y)（格子單位小數），不走路、不檢查能不能站 */
            placeHero(x, y) { walker.stop(); walker.place(x, y); world.hero.place(x, y, walker.angle); },
            /** 「背包」鈕的中心（Pixi global，測試拖擺設進背包用） */
            get bagCenter() { const b = panels.buttons.bag, r = b.rect, p = b.toWorld(r.centerX, r.centerY); return { x: p.x, y: p.y }; },
            get camera() { const ct = world.cameraTarget, i = world.stage.info; return { x: ct.x, y: ct.y, mode: world.cameraMode, view: { w: i.w, h: i.h } }; },
            /** 修正 5：鏡頭正在對準哪一塊花圃（null＝跟著隊員）、那一塊的中心、對準過幾次 */
            get bedFocus() { const c = bedFocus ? map.places[bedFocus].cells : null; return { bed: bedFocus, x: c ? c[0] + c[2] / 2 : null, y: c ? c[1] + c[3] / 2 : null, count: bedFocusCount }; },
            get near() { return near ? near.id : null; },
            get mode() { return mode; },
            get selected() { return selected ? selected.id : null; },
            /** 2026-12-28：同步 refresh 時因為存檔改了位置而放掉拖著／選著的那一件，放了幾次。 */
            get syncCancels() { return syncCancels; },
            get ground() { return null; },
            get bubble() { return panels.bubble.active ? panels.lastSay : null; },
            get bag() { return panels.bagged().map(f => f.id); },
            /** 營地小屋與種花 S1：最近一次開營地（syncItems）搬了哪些：[{ id, to: { u, v } | 'bag' }]，沒搬是 []。 */
            get evicted() { return evicted.map(m => ({ id: m.id, to: m.to === 'bag' ? 'bag' : { u: m.to.u, v: m.to.v } })); },
            /** 2026-12-28：最近一次開營地／refresh 小屋裡搬了哪些（也併進 evicted）。 */
            get indoorMoved() { return indoorMoved.map(m => ({ id: m.id, to: m.to === 'bag' ? 'bag' : { u: m.to.u, v: m.to.v } })); },
            get sheets() { const s = panels.sheets; return { bag: s.bag.open, ask: s.ask.open, today: s.today.open, fire: s.fire.open, hutStyle: !!(s.hutStyle && s.hutStyle.open) }; },
            get today() { return panels.todayCards; },
            get fireCards() { return panels.fireCards; },
            get asking() { return panels.asking; },
            get fixed() { return { bottle: fixedOn.bottle, visitor: fixedOn.visitor, plant: Daily.plant() }; },
            get chip() { return panels.chipActive; },
            get drag() { return drag ? { id: drag.t.id, cell: { c: drag.cell.c, r: drag.cell.r }, why: drag.why, overBag: drag.overBag, edge: drag.edge, goal: drag.goal ? { c: drag.goal.c, r: drag.goal.r } : null } : null; },
            /** S2 舉在頭上搬：world.carryInfo（{ id, k, want, held }）加上隊員現在的速度、算過幾次站位 */
            get carry() { const c = world.carryInfo; c.speed = walker.speed; c.goals = carryGoals; return c; },
            /** S2 除錯：頭上那一份最低點的 y 和隊員（含帽子）最高點的 y（沒頂著回 null） */
            get carryHeight() { return world.carryHeight; },
            /** S2 除錯：true＝假裝隊員走不到拖著那一件的旁邊（走 standFor 回 null 的那條路：她不動，擺設照樣跟著手指、放得下） */
            get noReach() { return noReach; },
            set noReach(v) { noReach = !!v; },
            /** 用固定的 dt 推這個畫面 sec 秒（跟每一幀同一段：走路、交給 world、亮圈；不畫圖）。自動檢查量「幾秒內」用，不看牆上時鐘。
             *  each(秒) 每一步之後叫一次，回 true 就提早停；回推了幾秒。 */
            simulate(sec, each, dt) {
                dt = dt || 1 / 60;
                let t = 0;
                for (let i = 0, n = Math.round(sec / dt); i < n; i++) { tick(dt, false); t += dt; if (each && each(t)) break; }
                return t;
            },
            get panning() { return pan; },
            /** 最近一次交給 world.setMinItemBox 的像素（0＝還沒給過，或 world 沒有這個成員） */
            get minItemBox() { return minItemPx; },
            /** 泡泡現在放哪：spot（head／left／right／top＝佈置時的上面中間）、蓋到固定物的比例、這一句裡換過幾次位置 */
            get bubbleAt() { return { spot: bubblePos.spot, u: bubblePos.u, v: bubblePos.v, cover: bubblePos.cover, switches: bubblePos.switches }; },
            /** 3D context 被收走：lost、連續幾秒、重新整理的鈕有沒有出來、出來過幾次 */
            get lost() { return { lost: !!(world.stage && world.stage.lost), seconds: lostState.for, button: reload.active, shown: lostState.shown, center: reload.active ? (() => { const r = reload.rect, p = reload.toWorld(r.centerX, r.centerY); return { x: p.x, y: p.y }; })() : null }; },
            /** 重新整理的鈕按下去叫的（測試可以換掉） */
            reloadNow() { location.reload(); },
            get fixedTaps() { return fixedTaps; },
            // ---- 營地小屋與種花 S8 ----
            /** 營地三個音效（種花、拔花、放下擺設）：最後叫的是哪個、每種叫了幾次、最後一次是不是退回了木頭聲。 */
            get campSfx() { return Object.assign({}, campSfxLog); },
            /** 花圃：面板現在怎樣（which pick｜card｜null、slot、kind、armed、面板上的字）＋種子、存檔的花、記憶體裡上次看到的階段、點了幾次、彈過哪些。 */
            get garden() {
                const st = gardenUi.state;
                return Object.assign(st, { seeds: Save.seeds(), plants: plantsOf(Save.garden()), seen: seenStages ? Object.assign({}, seenStages) : null,
                    taps: gardenLog.taps, lastSlot: gardenLog.lastSlot, lastHint: gardenLog.lastHint, planted: gardenLog.planted, pulled: gardenLog.pulled, bounced: gardenLog.bounced.slice(), bounces: gardenLog.bounces });
            },
            /** 不用手指：走到那一格的花圃站位、到了開那一格（跟手指點到那一格同一條路）。 */
            tapSlot(slot) { const cell = bedLay.cellOfSlot(slot); if (!cell || area !== 'yard') return false; tapBed('bed' + slot.charAt(0), slot); return true; },
            /** 直接種／拔（不走路、不開面板；跟面板上按下去同一支）。回 true／false。 */
            plant(slot, kind) { return plantSlot(slot, kind); },
            pull(slot) { return pullSlot(slot); },
            /** 那一格土面中心在螢幕上的位置（Pixi global）；看不到回 null。 */
            slotCenter(slot) { const c = bedLay.cellOfSlot(slot); return c ? world.screenOfPoint(c[0] + 0.5, c[1] + 0.5, SOIL_Y) : null; },
            /** 螢幕上這一點點下去算哪一格（同 onTap：格心區最優先，再來花頭、土面；pick 到隊員時只有格心區算格子；pick 是擺設回 undefined）。 */
            slotAt(x, y) { return bedTapSlot({ x, y }, world.pick({ x, y })); },
            /** 螢幕上這一點的射線打在土面上，落在哪一格的格心區（修正 3）；沒有回 null。slotCore＝格心區的半徑（格子單位）。 */
            coreAt(x, y) { return area === 'yard' ? coreSlot({ x, y }) : null; },
            slotCore: SLOT_CORE,
            /** 花圃面板上各個鈕的中心（Pixi global）：{ close, pull, keep, tiles: { 花: 點 }, outside, panel（面板的框）, topRow } */
            gardenCenters() {
                const c = gardenUi.centers(), b = panels.buttons.bag, r = b.rect, p = b.toWorld(r.xMin, r.yMin), q = b.toWorld(r.xMax, r.yMax);
                c.topRow = Math.max(p.y, q.y);          // 最上面那一排鈕（拿「背包」量）的下緣：面板的上緣不能比它高
                return c;
            },
            decorate(on) { setMode(on ? 'decorate' : 'walk'); },
            tapCell(c, r) { panels.hush(); const pt = { x: c + 0.5, y: r + 0.5 }; if (area === 'hut' && !inHutCell(c, r)) leaveHut(pt); else walker.walkToPoint(pt); },
            tapThing(id) { const ok = id === 'hero' || !!itemOf(id) || !!map.places[id] || (id === 'door' && area === 'hut'); if (ok) tapThing(id); return ok; },
            /** 可以點的動植物（N3）：畫在營地上的有哪幾種（?nonature 是空的）、點過幾次、最後一次是誰、那次站在哪一格（null＝走不到、原地做）、正在做小動作的。 */
            get nature() { const n = world.nature; return { ids: n ? n.ids : [], taps: natureLog.taps, last: natureLog.last, stood: natureLog.stood, acting: n ? n.info.acting : [] }; },
            /** 不用手指：跟手指點到牠同一條路。natureAt＝螢幕上這一點點到哪一種（沒有回 null）。 */
            tapNature(id) { return !!world.nature && tapNature(id); },
            natureAt(x, y) { return world.pick({ x, y }, ['nature']); },
            // ---- 營地小屋 S3 ----
            /** 'yard' | 'hut'（畫面管的；world.area 跟著走） */
            get area() { return area; },
            /** 直接進屋／出來（不走路；隊員站哪就是哪，除錯用。進屋時隊員放到門格、出來時放到門外那一格）。回有沒有換。 */
            enterHut() { if (area === 'hut' || !world.hut) return false; walker.stop(); walker.place(HUT.door[0] + 0.5, HUT.door[1] + 0.5); world.hero.place(walker.x, walker.y, walker.angle); return enterHut(false); },
            exitHut() { if (area !== 'hut') return false; walker.stop(); walker.place(HUT.out[0] + 0.5, HUT.out[1] + 0.5); world.hero.place(walker.x, walker.y, walker.angle); return exitHut(); },
            /** 進出的小帳：進去幾次、出來幾次、在屋裡按「佈置」被擋了幾次、wasIn／wantOut（出來的條件）、出來之後要去哪 */
            get hutWalk() { return { enters: hutWalk.enters, exits: hutWalk.exits, refused: hutWalk.refused, wasIn: hutWalk.wasIn, wantOut: hutWalk.wantOut, then: hutWalk.then ? { x: hutWalk.then.x, y: hutWalk.then.y } : null }; },
            /** 室內的擺設：[{ id, c, r }] */
            get indoor() { return items().filter(t => t.area === 'hut').map(t => ({ id: t.id, c: t.c, r: t.r })); },
            /** 現在用的那一張地圖（屋裡是 makeHutMap 的） */
            get curMap() { return curMap(); },
            // ---- 營地小屋 S4、S5 ----
            /** 室內佈置的小帳：跨門搬了幾次（crossed）、跨門被擋幾次（refused）、最後一次（last：{ id, to, cell } 或 { id, to, why }）；CROSS_DOOR 開不開 */
            get hutDecor() { return { crossed: hutDecor.crossed, refused: hutDecor.refused, last: hutDecor.last, crossDoor: CROSS_DOOR, max: INDOOR_MAX, count: hutCount(), peeks: hutDecor.peeks, bounced: hutDecor.bounced, indoorMoved: indoorMoved.length, note: hutNote ? hutNote.text : null }; },
            /** (c, r) 室內能不能放 id 那一件（hutplan.indoorWhy；id 不給＝新的一件） */
            indoorWhy(c, r, id) { const t = id ? itemOf(id) : null; return indoorWhy(hutMap, occ(t), c, r); },
            /** 牆和地板：存檔的（save）、畫在小屋上的（drawn）、那張貼圖的 version（真的重畫一次 +1） */
            get hutStyle() { const h = world.hut, m = h && h.interior.material.map; return { save: Save.hutStyle(), drawn: h ? h.style : null, version: m ? m.version : null }; },
            setHutStyle(w, f) { setHutStyle(w, f); panels.markStyle(); },
            openHutStyle() { panels.openHutStyle(); return panels.sheets.hutStyle.open; },
            /** 「牆和地板」那顆鈕看不看得到、中心；面板上每一格的中心（Pixi global）：{ wall: { id: {x,y} }, floor: {…} }、哪一格是黃的 */
            get hutStyleButton() { const b = panels.buttons.hutStyle, r = b.rect, p = b.toWorld(r.centerX, r.centerY); return { active: b.activeInHierarchy, x: p.x, y: p.y }; },
            get hutStyleTiles() {
                const out = { wall: {}, floor: {}, on: {} };
                for (const k of ['wall', 'floor']) for (const t of panels.styleTiles[k]) { const r = t.rect, p = t.toWorld(r.centerX, r.centerY); out[k][t.styleId] = { x: p.x, y: p.y }; if (t.gColor === T.yellow) out.on[k] = t.styleId; }
                return out;
            },
            steer(x, y) { walker.steer(x, y); },
            get steering() { const s = walker.steering; return { x: s.x, y: s.y, stick: !!steer.stick }; },
            cellOf(id) { const t = itemOf(id); return t ? { c: t.c, r: t.r } : null; },
            moveItem(id, c, r) { const t = itemOf(id); return t ? moveItem(t, c, r) : { ok: false, why: 'none' }; },
            stow(id) { const t = itemOf(id); if (t) stow(t); return !!t; },
            takeOut(id) { const f = findById(id); return !!f && Save.where(id) === 'bag' && !itemOf(id) && takeOut(f); },
            arrive() { return walker.arrive(); },
            openToday: () => panels.openToday(),
            openFire: () => panels.openFire(),
            openBag: () => { gardenUi.hideAll(); panels.openBag(); },       // S8：真的手指按不到（花圃的面板蓋著鈕），除錯從這裡開時先收掉
            tendPlant: () => tendPlant(),
            openBottle: () => panels.openBottle(),
            openQuiz: id => panels.openQuiz(id),
            startTask(kind) { const t = Daily.tasks().find(x => x.kind === kind); if (t) panels.startTask(t); return !!t; },
            answer(right) { return panels.answer(right); },
            /** 那樣東西在螢幕上的中心（Pixi global，測試拿來發手指事件）；不見的、在鏡頭後面的回 null。 */
            center(id) { return world.screenOf(id); },
            pick(x, y) { return world.pick({ x, y }); },
            cellAt(x, y) { return world.cellAt({ x, y }); },
            layout() {
                const problems = [], seen = {}, o = occ();
                for (const t of items()) {
                    if (!placeable(mapOf(t), t.c, t.r)) problems.push(t.id + ' 在不能擺的格子 ' + t.c + ',' + t.r + (t.area === 'hut' ? '（小屋裡）' : ''));
                    if (seen[K(t.c, t.r)]) problems.push(t.id + ' 和 ' + seen[K(t.c, t.r)] + ' 在同一格');
                    seen[K(t.c, t.r)] = t.id;
                    if (!world.hasItem(t.id)) problems.push(t.id + ' 在清單上、3D 裡沒有');
                }
                for (const id of Object.keys(map.places)) {
                    const s = map.places[id].stand;
                    if (!findPath(map, o, { x: map.home.c + 0.5, y: map.home.r + 0.5 }, { c: s[0], r: s[1] })) problems.push('走不到 ' + id);
                }
                if (footBlocked(curMap(), o, walker.x, walker.y)) problems.push('隊員站在擋路的格子裡' + (area === 'hut' ? '（小屋裡）' : ''));
                if (area !== world.area && world.hut) problems.push('畫面的 area（' + area + '）跟 world 的（' + world.area + '）不一樣');
                // 3D 多的三件
                // 透視：離鏡頭遠的本來就比較小，只量隊員身邊 ITEM_CHECK_R 格以內、小孩正要點的那幾件
                // 量點擊框（world.setMinItemBox 補過的那個，boxOf 的 w/h）；畫出來的大小（boxOf 的 drawn）另外量、門檻低一點。
                // world 還沒有 setMinItemBox 時 boxOf 是舊的樣子（沒補過），兩個量的是同一個框。
                if (world.cameraMode === 'walk') {
                    const k = unitsPerPx();
                    for (const t of items()) {
                        if ((t.area === 'hut') !== (area === 'hut')) continue;       // S3：只量現在這一邊（屋裡／屋外）看得到、點得到的
                        if (Math.hypot(t.c + 0.5 - walker.x, t.r + 0.5 - walker.y) > ITEM_CHECK_R) continue;
                        const b = world.boxOf(t.id), g = globalBox(b);
                        if (!g) continue;
                        const hitW = (g.x1 - g.x0) * k, hitH = (g.y1 - g.y0) * k;
                        if (Math.min(hitW, hitH) < MIN_ITEM_BOX - 0.5) problems.push(t.id + ' 在螢幕上點得到的框只有 ' + Math.round(hitW) + '×' + Math.round(hitH) + '（寬高要各至少 ' + MIN_ITEM_BOX + '）');
                        const d = b.drawn ? globalBox(b.drawn) : g;
                        const side = d ? Math.min(d.x1 - d.x0, d.y1 - d.y0) * k : MIN_ITEM_DRAWN;
                        if (side < MIN_ITEM_DRAWN - 0.5) problems.push(t.id + ' 畫出來太小：最短邊 ' + Math.round(side) + '（少於 ' + MIN_ITEM_DRAWN + '）');
                    }
                }
                const info = world.info;
                if (info.calls > MAX_CALLS) problems.push('draw call ' + info.calls + ' 超過 ' + MAX_CALLS);
                if (info.lost) problems.push('3D 的 context 被收走了');
                return { problems, count: items().length, cells: map.cols + '×' + map.rows };
            }
        };
        return screen;
    }
}
