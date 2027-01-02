// 首頁：小熊的家（2026-12-14 場景式首頁；第二階段起是好幾間「房間」）。整個畫面是一張場景，App 那隻會動的小熊站在裡面。
// 房間有哪幾間、每一間有什麼由現在的年齡組交過來（app.group.home；2～4 歲的寫在 modules/age2-4/homerooms.js：客廳、遊戲間、門外面的街上…）；一次只看得到一間。
//
// 場景裡的東西有三種：
//   入口（資料有 go）：點下去馬上彈一下、出一聲 → 小熊走過去 → 那樣東西晃一下 → 畫面往它拉近、蓋上目的地的顏色 → 進那個畫面；
//       從那個畫面回首頁，會回到同一間、從同一樣東西拉遠出來，小熊就站在它旁邊。
//   通到另一間的（資料有 room，例如門）：一樣走過去、拉近，但不換畫面——在幕後面換成另一間，再從那一間的 arrive 那一樣拉遠出來
//       （從客廳的門拉近進去、從街上小熊家的門口拉遠出來＝走出門）。左下、右下的箭頭（房間的 arrows）是走到隔壁那一間：
//       小熊先走出畫面那一邊，房間往旁邊滑走，新的一間從另一邊滑進來、小熊跟著走進來。
//   小東西：點了只是好玩（窗外變晚上、花開、咕咕鐘…），不通到別的地方。
// 每次回到一間房過一下子有一個小事件（小鳥自己跑出來叫、球自己滾一下…），跟小孩做了什麼無關。
//
// 這支裡沒有任何一間房、一樣東西的名字：東西在哪、多大、誰在前面是工具算的（位置表 routinerig.js 的 home；python tools/paper-scenes.py home <房間>），
// 點了怎樣、通到哪裡寫在那一組的 homerooms.js。畫面的骨架跟照顧小熊（care.js）一樣：場景照螢幕的高放滿、比 16:9 寬的螢幕兩邊接鏡像、
// 小熊站在位置表的 bear 框裡；每一片的擺法和小動作是照「一天的流程」（routine.js）寫的（那邊的動作綁著它自己的狀態，沒辦法直接拿來用）。
//
// 小熊只有一隻：換房間的時候把牠搬到那一間的 BearSlot（夾在後排和前排中間的一層）。
// 蓋住畫面的那一層是全 App 共用的幕（core/veil.js）：換了畫面還蓋著，由下一個畫面掀開。
//
// 圖的記憶體：第一間（客廳）的圖一直留著；現在這一間、還有「出去玩的那一間」（launched）也留著；其他房間的放掉，
// 之後記憶體不夠就跟別的圖一樣被丟（再進去的時候重新載，幕會等它，最多 ROOM_WAIT 秒）。
//
// 什麼都不存、不計數：現在在哪一間、小東西的狀態、上一次是從哪裡出去的、上一個小事件，都只在記憶體裡——重開 App 一律從第一間開始。
// 右上角一顆要長按的齒輪給家長進設定。舊的九格首頁、第一階段只有客廳的版本都在 git 裡。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import * as assets from '../core/assets.js';
import { AppSettings } from '../core/settings.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary, Prompts } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';
import { Store } from '../core/store.js';
import { Backup } from '../core/backup.js';
import { Gallery } from '../core/gallery.js';
import { FamilyLibrary } from '../core/family.js';
import { colorOf } from '../core/veil.js';
import { castPiece, planCast, leadKeys } from '../core/cast.js';
import { canDoll, createDoll, dollImage } from '../core/doll.js';
import { makeBend } from '../core/bend.js';

const C = ui.Colors;

const MIN_HIT = 150;          // 點得到的範圍最少這麼大（版面單位；圖比較小的往上、往兩邊補）
const BG_SIZE = 2048, ART_SIZE = 1024, SHADOW_SIZE = 512;
const BEAR_FEET = 0.0957;     // 小熊的腳在牠那個正方形框底往上多少（畫法的腳底在 1024 裡的 y=926）
const BEAR_BODY = [0.46, 0.8];   // 小熊的身體佔那個正方形中間多寬、多高（點擊框；頭上留給帽子的空位不算）
const STAND_MIN = 0.2, STAND_MAX = 0.8;   // 小熊最左、最右走到場景的哪裡（4:3 的平板左右會裁掉一點）
const WALK_SPEED = 0.42;      // 小熊走路：每秒走場景寬的幾分之幾
const WALK_MIN = 0.3, WALK_MAX = 0.85;    // 走一趟最少、最多幾秒
const STEP_SECONDS = 0.19;    // 一步幾秒（走路時上下晃一次）
const WALK_BOB = 0.035;       // 走路時每一步抬多高（小熊的邊長為單位）
const HOP = 0.045;            // 小熊開心跳一下跳多高（小熊的邊長為單位）、多久
const HOP_SECONDS = 0.5;
const AT_SPOT = 0.004;        // 離那個位置不到這麼遠（場景寬的比例）就算站在那裡了
const KNOCK_WAIT = 0.22;      // 走到之後、那樣東西晃起來，過多久開始拉近
const HOME_WAIT = 0.6;        // 回到房間、拉遠完，小熊在那樣東西旁邊站多久才走回中間
const ZOOM_SCALE = 1.8;       // 拉近到幾倍（那樣東西的資料有 zoom 就用它的）
const ZOOM_IN = 0.4, ZOOM_OUT = 0.45;     // 拉近、拉遠各幾秒
const ZOOM_IN_DOOR = 0.5;     // 通到另一間的（門）拉近幾秒：比進玩法慢一點，像走過去
const COVER_FROM = 0.4;       // 拉近到這個比例之後才開始蓋上幕（拉遠是反過來：前面這一段掀開）
const DOOR_SHUT = 0.3;        // 從門口出來、拉遠完，過多久門自己關上
const OPEN_WAIT = 3, RETURN_WAIT = 1, ROOM_WAIT = 1;   // 圖還沒載好最多等幾秒（開機、回來、換房間）
const OPEN_FADE = 0.25;
const EXIT_U = 1.05;          // 按箭頭換房間：小熊走到場景的哪裡算走出去了（往左是 1 - 這個數）
const SLIDE_AT = 0.72;        // 小熊走過這裡，房間開始往旁邊滑
const SLIDE = 0.35;           // 滑出去、滑進來各幾秒
const SLIDE_DIST = 0.3;       // 滑多遠（畫面寬的比例）
const ARROW_SIZE = 170, ARROW_AT = 105;   // 換房間的箭頭多大、離角落多遠
const ARROW_ART = 256;        // 箭頭上那張目的地的小圖載多大
const ARROW_PICTURE = [0.16, 0.2, 0.84, 0.88];   // 小圖佔鈕的哪裡；ARROW_BADGE＝角落那顆小箭頭多大（鈕的比例）
const ARROW_BADGE = 0.38;
const IDLE_DRIFT = 0.03;      // 雲自己飄：左右各飄場景寬的幾分之幾
const EVENT_DELAY = [0.8, 1.6];           // 回到房間之後過多久放小事件
const WIGGLE_DEG = 7;
const WAVE_DEG = 6;           // 揮手（整個人左右擺）擺幾度
const WAVE_SECONDS = 1.15;    // 有骨架的人是真的抬手揮，揮幾秒
const WALK_IN = 1.4;          // 走進這一間的人（資料的 comeFrom）走幾秒；CAST_FADE＝一開始花幾秒淡出來
const CAST_FADE = 0.2;
const WALK_IN_BOB = 0.04;     // 走進來的時候每一步抬多高（自己的高為單位）
const ROLL_SPEED = 0.5;       // 球滾：每秒滾場景寬的幾分之幾
const LABEL_SIZE = [170, 50];
const BEAR_SHADOW = [0x8C6A3F, 0.2];      // 小熊腳下那團影子的顏色、多淡

const SHOW_IN = 0.28, SHOW_HOLD = 5;      // 點開來看的大圖（資料的 show）：放大幾秒、沒人點的話幾秒後自己收
const SHOW_HEIGHT = 0.72, SHOW_WIDTH = 0.7;               // 大圖最多佔畫面多高、多寬
const PRAISE_GAP = 10;        // 「好好看」最多幾秒一次

const ease = rt.smoothStep;
const mix = rt.lerpUnclamped;

/** 花 seconds 秒，每一幀叫 fn(0～1)。 */
function* over(seconds, fn) {
    let e = 0;
    while (e < seconds) {
        e += rt.time.dt;
        fn(Math.min(1, e / seconds));
        yield;
    }
    fn(1);
}

const sleep = seconds => new Promise(resolve => setTimeout(resolve, seconds * 1000));
const artPath = name => assets.art('routines', name);
const span = r => [r.u - r.w / 2, r.v, r.u + r.w / 2, r.v + r.h];   // 位置表的一筆 → [左, 下, 右, 上]（場景的比例）
const isEntrance = t => !!(t.data.go || t.data.room);               // 小熊會走過去的：進玩法的、通到另一間的
const zoomOf = t => t.data.zoom || ZOOM_SCALE;

/** 這個畫面（＋參數）是從哪一間的哪一樣東西進去的：{ room, id }；找不到回 null。 */
function findEntrance(rooms, screen, arg) {
    if (!screen) return null;
    for (const room of rooms) {
        for (const id of Object.keys(room.things)) {
            const data = room.things[id];
            if (data.go === screen && (data.arg === undefined || data.arg === arg)) return { room: room.id, id };
        }
    }
    // 沒有指定是哪一個（?show=routine 這種）：至少回到對的那一間，不從哪樣東西拉遠
    if (arg === undefined) {
        for (const room of rooms) {
            for (const id of Object.keys(room.things)) if (room.things[id].go === screen) return { room: room.id, id: null };
        }
    }
    return null;
}

export function create(parent, app) {
    // 有哪幾間、每一樣東西在哪、有哪些小事件，都是現在這個年齡組交過來的（modules/{組}/index.js 的 home）
    const { rooms: HomeRooms, events: HomeEvents, rig: rigs } = app.group.home;
    const dolls = app.group.dolls || null;      // 角色的骨架（core/doll.js）；沒有就全部用整張圖
    const screen = ui.screen('HomeScreen', parent);
    const roomData = id => HomeRooms.find(r => r.id === id) || null;
    /** 這一間做好了沒（資料有、位置表也有）。還沒畫的房間，通到它的門和箭頭只會彈一下／不出現。 */
    const roomReady = id => !!(roomData(id) && rigs[id] && rigs[id].bear);
    const tintOf = data => colorOf(data && data.tint, AppSettings.backgroundColor);

    // 建立順序就是疊放順序：Stage（每一間房一個 View，一次只開一間）→ 換房間的箭頭 → 齒輪
    const stage = ui.stretch(ui.child('Stage', screen));
    const arrows = {}, arrowLooks = {};
    for (const side of ['left', 'right']) {
        const { button, arrow } = ui.arrowButton('Arrow_' + side, screen, side === 'left');
        const x = side === 'left' ? 0 : 1;
        ui.place(button, [x, 0], [x, 0], [side === 'left' ? ARROW_AT : -ARROW_AT, ARROW_AT], [ARROW_SIZE, ARROW_SIZE]);
        button.setActive(false);
        button.onTap(() => arrowTap(side));
        arrows[side] = button;
        // 鈕上畫著會去哪裡（那一間的資料寫了 icon＝用它哪一樣東西的圖）：小孩不認字，看圖才知道這一邊通到哪。
        // 有圖的時候中間的大箭頭收起來，換成外側角落一顆小的
        const where = ui.image('Where', button, null, { preserveAspect: true, maxSize: ARROW_ART });
        ui.anchor(where, [ARROW_PICTURE[0], ARROW_PICTURE[1]], [ARROW_PICTURE[2], ARROW_PICTURE[3]]);
        const badge = ui.circle('Badge', button, C.Frame);
        const bx = side === 'left' ? -0.02 : 1.02 - ARROW_BADGE;
        ui.anchor(badge, [bx, -0.02], [bx + ARROW_BADGE, ARROW_BADGE - 0.02]);
        const mark = ui.addIcon(badge, 'arrow', 0.6);
        if (side === 'left') mark.setRot(180);
        where.setActive(false);
        badge.setActive(false);
        arrowLooks[side] = { arrow, where, badge, art: null };
    }

    const { button: settingsButton } = ui.holdButton('SettingsButton', screen, 'gear', C.Mint, [1, 1], [-90, -90], 130);
    // 齒輪右上角的小黃點（2026-12-13）：這台上有照片或錄音還沒備份（跟設定頁那一條變黃是同一個判斷，Backup.status.needed）。
    // 備份的提醒原本只在設定頁裡，而設定頁要長按才進得去，大人平常看不到。只是一個點：沒有字、不動、不出聲、點它沒有另外的反應；
    // 備份交出去之後、或這台上根本沒有照片和錄音時不出現。每次回到首頁重看一次（照片、錄音、備份都是在別的畫面變的），
    // 檔案櫃有東西存進來或刪掉時也看一次
    const backupDot = ui.circle('BackupDot', settingsButton, C.Frame);
    ui.place(backupDot, [0.5, 0.5], [0.5, 0.5], [36, 36], [34, 34]);
    const backupDotFill = ui.circle('Fill', backupDot, C.Sun);
    ui.place(backupDotFill, [0.5, 0.5], [0.5, 0.5], [0, 0], [24, 24]);
    // 雲端同步好好的時候不亮（2026-12-14）：照片和錄音在雲端有一份了，不用再催大人交 zip（設定頁的備份條照舊）。
    // 這裡只看同步「安不安靜」，首頁上沒有任何跟同步有關的記號
    const synced = () => !!(app.sync && app.sync.quiet);
    const showBackupDot = () => backupDot.setActive(Store.available && Backup.status.needed && !synced());
    screen.onEnable(showBackupDot);
    Store.onChanged(showBackupDot);
    if (app.sync) app.sync.onChanged(showBackupDot);
    showBackupDot();
    screen.backupDot = { get shown() { return backupDot.active; }, refresh: showBackupDot };   // 除錯用

    // 全 App 共用的那一層幕（core/veil.js）：拉近的後半段蓋上目的地的顏色、換了畫面由目的地掀開；
    // 回來的時候幕是蓋著的，首頁從出發的那樣東西拉遠、同時掀開。看得見的時候擋住所有點擊。
    const veil = app.veil;
    screen.holdsVeil = roomReady(HomeRooms[0].id);            // 位置表不見（只剩保底的圓鈕）就沒有人會掀幕：交給 main.js 自己淡掉

    // ---------- 狀態（都只在記憶體） ----------

    const rooms = new Map();     // 蓋好的房間：id → R（用到才蓋，蓋好就留著）
    let cur = null;              // 現在這一間
    let mascot = null;
    let sceneW = 0, sceneH = 0;
    let phase = 'idle';          // 'idle' | 'opening'（開機等圖）| 'walking' | 'zooming' | 'leaving'（換房間中）| 'returning'
    let target = null;           // 小熊正要去的那個入口
    let launched = null;         // { room, id }：上一次是從哪個入口出去的（回來時回那一間、從那裡拉遠）；從齒輪出去不算
    let trip = null;             // 現在這一趟（走過去、拉近、換房間）或回來（拉遠）的協程
    let stroll = null;           // 按箭頭換房間時，小熊自己走出去的那一段
    let touched = false;         // 回到房間之後小孩點過東西了沒（點過就不放這一次的小事件）
    let eventCount = 0;
    let taps = 0, plays = 0;
    let lastScript = null;       // 小熊最後一次想說的那一串台詞鍵
    const bear = { u: 0.5, lift: 0, hop: 0 };
    let hopping = null;          // 小熊正在跳的那一小下

    const locked = () => phase !== 'idle' && phase !== 'walking';   // 拉近、拉遠、換房間、等圖的時候什麼都不接

    /** 要回首頁的時候，幕該蓋什麼顏色（main.js 的 back 問的）：要回去的那一間的主色。 */
    screen.veilColor = () => {
        const back = launched || findEntrance(HomeRooms, app.current, app.currentArg);
        return tintOf(back && roomReady(back.room) ? roomData(back.room) : (cur ? cur.data : HomeRooms[0]));
    };

    // ---------- 版面：照螢幕的高放滿。比 16:9 窄的（平板）左右裁掉一點，比 16:9 寬的（手機）兩邊接鏡像 ----------

    function fitRoom(R, n) {
        const k = n._h / 900;
        sceneW = 1600 * k;
        sceneH = 900 * k;
        const room = R.room;
        room.anchorMin.x = room.anchorMin.y = room.anchorMax.x = room.anchorMax.y = 0.5;
        room.pivotUV.x = room.pivotUV.y = 0.5;
        room.anchoredPosition.x = room.anchoredPosition.y = 0;
        room.sizeDelta.x = sceneW;
        room.sizeDelta.y = sceneH;
        R.bgSides.fit(sceneW, n._w);
        R.viewW = n._w;
        for (const t of R.things.values()) fit(t);
        // 小熊走到哪是用場景的比例記的；畫面大小變了，位移要重算（正在走的那一趟每一幀自己會放）
        R.side = (R.rig.bear[3] - R.rig.bear[1]) * sceneH;
        if (R === cur) placeBear();
        if (R.focus) aim(R, R.focus, R.zoom);
        else applyView(R);
    }

    /** 這一樣東西的點擊範圍（圖太小就往外補）和它的圖現在該在哪（換了圖大小會變）。 */
    function fit(t) {
        if (sceneW <= 0) return;
        const p = t.piece, now = t.alt ? p.alts[t.alt] : p;
        // 往上補的不超出場景的上緣（牆上掛得高的東西）
        const padX = Math.max(0, (MIN_HIT - p.w * sceneW) / 2);
        const padY = Math.max(0, Math.min(MIN_HIT - p.h * sceneH, (1 - p.v - p.h) * sceneH));
        t.node.setOffsets(-padX, 0, padX, padY);
        const a = span(p), b = span(now);
        t.body.setOffsets((b[0] - a[0]) * sceneW + padX, (b[1] - a[1]) * sceneH, (b[2] - a[2]) * sceneW - padX, (b[3] - a[3]) * sceneH - padY);
        if (t.lively) t.doll.place((now.doll.u - b[0]) * sceneW, (now.doll.v - b[1]) * sceneH, now.doll.k * sceneW);
        t.home = { x: t.body.posX, y: t.body.posY };
        if (t.dx || t.dy) t.body.setPos(t.home.x + t.dx, t.home.y + t.dy);
    }

    // ---------- 一樣東西 ----------

    const pose = (t, sx, sy = sx) => t.body.setScale(sx, sy);

    /** 把圖移開原位（版面單位），影子跟著走。 */
    function move(t, dx, dy) {
        t.dx = dx;
        t.dy = dy;
        t.body.setPos(t.home.x + dx, t.home.y + dy);
        if (t.shadow) t.shadow.setPos(dx, dy);
        if (t.lively) t.doll.anchor(dx, dy);
    }

    /** 把圖抬離地面（版面單位）：影子留在地上，飛得越高越淡、越小。 */
    function hover(t, dx, dy) {
        t.dx = dx;
        t.dy = dy;
        t.body.setPos(t.home.x + dx, t.home.y + dy);
        if (t.lively) t.doll.anchor(dx, dy);
        if (!t.shadow || (t.lively && t.doll.rooted)) return;             // 腳下那塊地留在原地的（小鳥）：地的影子也留著
        const k = rt.clamp01(dy / Math.max(1, t.piece.h * sceneH));
        t.shadow.setPos(dx, 0);
        t.shadow.alpha = 1 - 0.6 * k;
        t.shadow.setScale(1 - 0.3 * k, 1 - 0.3 * k);
    }

    function rest(t) {
        pose(t, 1, 1);
        t.body.setRot(0);
        t.body.alpha = 1;
        move(t, 0, 0);
        if (t.shadow) { t.shadow.alpha = 1; t.shadow.setScale(1, 1); }
        t.busy = false;
        t.coming = false;
    }

    /** 這一樣東西圖上的一點（u、v 是圖的比例，左下是 0,0）在 to 那一層的哪裡。 */
    function pointOf(t, u, v, to) {
        const r = t.body.rect;
        return ui.convert(t.body, r.xMin + r.width * u, r.yMin + r.height * v, to);
    }

    /** 這一樣東西現在用哪張圖：有骨架的（位置表的 doll）用會動的那一隻，沒有的用整張圖。 */
    function paint(t, entry) {
        const on = canDoll(dolls, entry.doll);
        if (on && !t.doll) t.doll = createDoll(t.body, dolls, { tilt: t.R.rig.tilt });
        t.lively = on;
        if (t.doll) t.doll.show(on ? entry.doll : null);
        t.art.setImage(on ? null : artPath(entry.art), ART_SIZE);
    }
    /** 這一筆要先載好的圖：[路徑, 最長邊]。 */
    const imageOf = entry => (canDoll(dolls, entry.doll) ? dollImage(dolls, entry.doll) : [artPath(entry.art), ART_SIZE]);

    /** 換成另一張圖（alt = null 是原本那張）。 */
    function showAlt(t, alt) {
        const entry = alt ? t.piece.alts && t.piece.alts[alt] : t.piece;
        if (!entry) return false;
        t.alt = alt || null;
        t.timer = null;          // 不管是誰換的，排著的「過一下自己換回來」都作廢
        paint(t, entry);
        if (t.bend) t.bend.show(entry, artPath(entry.art));
        fit(t);
        return true;
    }

    function makeThing(R, piece, data, layer) {
        const t = { id: piece.id, R, piece, data, busy: false, alt: null, timer: null, act: null, dx: 0, dy: 0, home: { x: 0, y: 0 }, shadow: null,
            slot: null, who: null, coming: false, doll: null, lively: false,
            showAt: 0, opened: false, wall: null, wallArt: null };
        const paths = [];
        if (piece.shadow) {
            t.shadow = ui.image('Shadow_' + piece.id, R.shadows, null, { maxSize: SHADOW_SIZE });
            const s = span(piece.shadow);
            ui.anchor(t.shadow, [s[0], s[1]], [s[2], s[3]]);
            t.shadow.setImage(artPath(piece.shadow.art), SHADOW_SIZE);
            paths.push([artPath(piece.shadow.art), SHADOW_SIZE]);
        }
        t.node = ui.child('Thing_' + piece.id, layer);
        const r = span(piece);
        t.node.setAnchors(r[0], r[1], r[2], r[3]);
        t.body = ui.child('Body', t.node);
        t.body.setAnchors(0, 0, 1, 1);
        t.body.setPivot(0.5, data.pivot === 'center' ? 0.5 : 0);
        t.art = ui.stretch(ui.image('Art', t.body, null, { maxSize: ART_SIZE }));
        // 沒事的時候自己動的（資料的 idle）動的是圖這一層；搖的、呼吸的繞著底邊，其他的繞著中心。每一樣錯開一點，不要整頁同一個節拍
        if (data.idle === 'sway' || data.idle === 'breathe') t.art.setPivot(0.5, 0);
        t.bend = data.idle === 'sway' && !canDoll(dolls, piece.doll) ? makeBend(t.art, piece, data.bend, artPath(piece.art), ART_SIZE) : null;      // 底不動、越上面彎越多（core/bend.js）
        t.phase = 0;
        for (let i = 0; i < piece.id.length; i++) t.phase = (t.phase * 31 + piece.id.charCodeAt(i) + R.id.length * 7) % 628;
        t.phase /= 100;
        // 每次來換人站的位置（位置表的 cast）：先藏著，誰站進來是 restage 挑的。沒有骨架的，池子裡每一個人的圖都跟著這一間留著、換人不用等；
        // 有骨架的只留站進來的那幾個（零件圖比較大，十五個都留著太佔記憶體），見 holdCast
        if (piece.cast && Object.keys(piece.cast).length) {
            t.slot = piece;
            for (const entry of Object.values(piece.cast)) if (!canDoll(dolls, entry.doll)) paths.push(imageOf(entry));
            t.node.setActive(false);
            if (t.shadow) t.shadow.setActive(false);
        } else {
            paint(t, piece);
            paths.push(imageOf(piece));
            for (const alt of Object.values(piece.alts || {})) paths.push(imageOf(alt));   // 換圖的時候不用等
        }
        fit(t);
        // 手指按下去的那一刻就有反應。佈景不接點擊：節點沒有人聽，手指會點到後面的東西
        if (!data.still) t.node.onDown(() => tap(t.id));
        return { t, paths };
    }

    // ---------- 聲音 ----------

    function sounds(list) {
        for (const [name, rate = 1, delay = 0] of list || []) {
            if (delay <= 0) { VoiceService.playEffect(name, rate); continue; }
            screen.start(function* () {
                yield delay;
                VoiceService.playEffect(name, rate);
            });
        }
    }

    /** 放那張卡的叫聲；小熊正在講話（或那張卡沒有叫聲）就改成一聲木頭聲，不插話。 */
    function chirp(cardId) {
        let path = null;
        for (const deck of DeckLibrary.all) {
            const card = deck.cards.find(c => c && c.id === cardId);
            if (card) { path = deck.soundFor(card); break; }
        }
        if (path && !VoiceService.isSpeaking) VoiceService.playSequence(VoiceService.sound(path));
        else VoiceService.playEffect('tap', 1.8);
    }

    /** 小熊說一句（資料的 lead 接 say；lead 的 {who} 換成這個位置現在站的人）。牠正在講話就不插話，回 false。 */
    function speak(o, t) {
        const keys = leadKeys(o, t.who).concat(o.say ? [o.say] : []);
        if (!keys.length) return true;
        lastScript = keys;                                       // 想念什麼（聲音檔還沒做也看得到）
        if (VoiceService.isSpeaking) return false;
        VoiceService.playSequence(...keys.map(key => Prompts.named(key)));
        return true;
    }

    /** 資料寫了 bear: 'wave'：小熊也揮一下手（牠正在走去別的地方就不揮）。 */
    function bearGreets(o) {
        if (o.bear !== 'wave' || phase !== 'idle' || !mascot) return;
        mascot.wave('r', 1);
        mascot.react(Pose.Happy, 0.8, false);
    }

    // ---------- 飛出來的小東西 ----------

    function particle(path, at, o) {
        if (!path || !cur) return;
        const node = ui.image('Bit', cur.fx, path, { preserveAspect: true, maxSize: 256 });
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [at.x, at.y], [o.size, o.size]);
        node.alpha = 0;
        node.start(function* () {
            if (o.delay) yield o.delay;
            let x = at.x, y = at.y, e = 0;
            while (e < o.life) {
                const dt = rt.time.dt;
                e += dt;
                x += (o.vx || 0) * dt;
                y += (o.vy || 0) * dt;
                node.setPos(x, y);
                if (o.spin) node.setRot(o.spin * e);
                node.alpha = Math.min(1, (o.life - e) / (o.life * 0.4));
                yield;
            }
            node.remove();
        });
    }

    /** 往上慢慢飄幾顆星星（資料的 stars；from 是從圖的哪裡，預設頭頂）。 */
    function floatStars(t, o) {
        const from = o.from || [0.5, 1], star = assets.art('ambient', 'ambient_star');
        for (let i = 0; i < o.stars; i++) {
            const at = pointOf(t, from[0] + (i - (o.stars - 1) / 2) * 0.2, from[1], t.R.fx);
            particle(star, at, { size: 44, vx: rt.randomRange(-12, 12), vy: 90, life: 1.1, delay: i * 0.2, spin: 40 });
        }
    }

    // ---------- 動作 ----------
    // 每一個都是協程：(t 被點的那一樣, o 資料)。做完的歸位由 perform／play 統一做。

    const ACTS = {
        *bounce(t, o) {
            const a = (o.amount == null ? 1 : o.amount) * (t.lively ? 0.4 : 1);
            if (t.lively) t.doll.play('bounce', 0.6);
            yield* over(0.1, p => pose(t, 1 + 0.06 * a * p, 1 - 0.15 * a * p));
            yield* over(0.14, p => pose(t, mix(1 + 0.06 * a, 1 - 0.04 * a, p), mix(1 - 0.15 * a, 1 + 0.1 * a, p)));
            yield* over(0.2, p => pose(t, mix(1 - 0.04 * a, 1, ease(p)), mix(1 + 0.1 * a, 1, ease(p))));
        },

        *wiggle(t) {
            const deg = WIGGLE_DEG * (!t.lively ? 1 : t.doll.rooted ? 0 : 0.25);
            if (t.lively) t.doll.play('wiggle', 0.7);
            yield* over(0.6, p => t.body.setRot(deg * Math.sin(p * 3 * Math.PI * 2) * (1 - p)));
        },

        // 揮手：有骨架的抬手揮；沒有的整個人左右擺幾下
        *wave(t) {
            if (t.lively) { t.doll.play('wave', WAVE_SECONDS); yield 0.75; return; }
            yield* over(0.75, p => t.body.setRot(WAVE_DEG * Math.sin(Math.min(1, p / 0.8) * 4 * Math.PI * 2)));
        },

        // 從旁邊移進來（comeFrom＝從場景寬的幾倍遠，負的＝左邊）；bob＝邊走邊上下晃（人），沒寫＝平移（車子）。點擊的框一直在終點
        *arrive(t, o) {
            const from = (o.comeFrom || 0) * sceneW, seconds = o.time || WALK_IN, step = t.piece.h * sceneH * WALK_IN_BOB;
            yield* over(seconds, p => {
                const lift = o.bob ? Math.abs(Math.sin(p * seconds / STEP_SECONDS * Math.PI)) * step * Math.min(1, (1 - p) * 6) : 0;
                move(t, from * (1 - p) * (1 - p * 0.35), lift);
                if (o.bob && t.lively && p < 1) t.doll.gait(p * seconds / STEP_SECONDS);
                t.body.alpha = rt.clamp01(p * seconds / CAST_FADE);
                if (t.shadow) t.shadow.alpha = t.body.alpha;
            });
        },

        // 換成 alt 那張圖，再點換回來；有 back 的話過一下自己換回來
        *toggle(t, o) {
            const on = !t.alt;
            showAlt(t, on ? o.alt : null);
            if (on && o.back > 0) later(t, o.back);
            yield* over(0.25, p => pose(t, mix(1.12, 1, ease(p))));
        },

        // 照 cycle 的順序一張一張換，最後回到原本那張
        *cycle(t, o) {
            const list = [null].concat(o.cycle || []);
            showAlt(t, list[(list.indexOf(t.alt) + 1) % list.length]);
            yield* over(0.25, p => pose(t, mix(1.12, 1, ease(p))));
        },

        // 滾到小熊腳邊（reach＝只滾這麼遠就回頭），小熊開心一下，再滾回來
        *roll(t, o) { yield* toBear(t, o, true); },

        // 跑到小熊腳邊再跑回來（跟 roll 一樣的路，只是不轉、邊跑邊上下晃；faces＝圖朝哪邊，1 右、-1 左，寫了才會轉身）
        *visit(t, o) { yield* toBear(t, o, false); },

        // 飛起來（rise＝飛多高，自己的高的幾倍）、在上面飄一下（hold 秒）、再回來。影子留在地上
        *fly(t, o) {
            const h = t.piece.h * sceneH * (o.rise == null ? 1 : o.rise), w = t.piece.w * sceneW * 0.3;
            if (t.lively) t.doll.play('fly', 0.95 + (o.hold == null ? 0.7 : o.hold));
            yield* over(0.45, p => hover(t, Math.sin(p * Math.PI) * w * 0.5, h * ease(p)));
            yield* over(o.hold == null ? 0.7 : o.hold, p => hover(t, Math.sin(p * Math.PI * 2) * w, h * (1 + 0.08 * Math.sin(p * Math.PI * 3))));
            yield* over(0.5, p => hover(t, 0, h * (1 - ease(p))));
        },

        // 原地跳幾下（hops，預設 2；rise＝跳多高，自己的高的幾倍）
        *hop(t, o) {
            const n = o.hops || 2, h = t.piece.h * sceneH * (o.rise == null ? 0.3 : o.rise);
            if (t.lively) t.doll.play('hop', 0.3 * n);
            yield* over(0.3 * n, p => {
                const up = p >= 1 ? 0 : Math.sin(((p * n) % 1) * Math.PI);
                hover(t, 0, h * up);
                pose(t, 1 - 0.05 * up, 1 + 0.07 * up);
            });
        },

        // 繞自己轉幾圈（turns，預設 2；資料要寫 pivot: 'center'），越轉越慢
        *spin(t, o) {
            const turns = o.turns || 2;
            yield* over(1.1, p => t.body.setRot(-360 * turns * (1 - (1 - p) * (1 - p))));
        }
    };

    /** roll 和 visit 共用：到小熊腳邊（reach＝只走這麼遠就回頭），小熊開心一下，再回來。rolling＝滾的（轉），不然是跑的（晃）。 */
    function* toBear(t, o, rolling) {
        const p0 = t.piece, reach = o.reach == null ? 1 : o.reach;
        const side = p0.u >= bear.u ? 1 : -1;
        const dx = (bear.u + side * (p0.w * 0.5 + 0.02) - p0.u) * sceneW * reach;
        const dy = (t.R.footV - 0.045 - p0.v) * sceneH * reach;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 4) { yield* ACTS.bounce(t, o); return; }
        const seconds = rt.clamp(dist / (ROLL_SPEED * sceneW), 0.3, 0.8) * (rolling ? 1 : 1.5);
        const turn = rolling ? -dx / (Math.PI * p0.w * sceneW) * 360 : 0;    // 滾多遠就轉多少（往右滾＝順時針）
        const far = 1 - 0.1 * reach;                                          // 往裡面走，看起來小一點
        const step = rolling ? 0 : p0.h * sceneH * 0.07;
        const go = (a, b) => over(seconds, p => {
            const k = mix(a, b, ease(p));
            move(t, dx * k, dy * k + Math.abs(Math.sin(p * seconds / STEP_SECONDS * Math.PI)) * step * Math.min(1, (1 - p) * 6));
            t.body.setRot(turn * k);
            if (!rolling && t.lively && p < 1) t.doll.gait(p * seconds / STEP_SECONDS);
            // 跑的：往圖朝的反方向跑的那一趟左右翻過來
            const heading = (b - a) * dx >= 0 ? 1 : -1;
            pose(t, mix(1, far, k) * (!rolling && o.faces && heading !== o.faces ? -1 : 1), mix(1, far, k));
        });
        yield* go(0, 1);
        if (!o.quiet && phase === 'idle') cheer(0.9, true);
        yield 0.3;
        yield* go(1, 0);
    }

    /** 過 seconds 秒把 t 換回原本那張圖。計時掛在 t 自己的節點上（離開畫面一起停）；中間被點回去了這一份就作廢。 */
    function later(t, seconds) {
        const mine = t.timer = {};
        t.node.start(function* () {
            yield seconds;
            while (t.timer === mine && t.busy) yield;
            if (t.timer !== mine) return;
            showAlt(t, null);
            t.busy = true;
            yield* over(0.25, p => pose(t, mix(1.12, 1, ease(p))));
            rest(t);
        });
    }

    // ---------- 家裡自己的圖：小孩的畫、家人的照片（資料的 show） ----------
    // 有圖的時候點那樣東西＝拿出一張放大給小孩看，再點一下（或過一會）收回去；一張都沒有就照資料原本的動作。
    // 每一種：list() 現在有哪些 { image, lines（打開時念的，拿到才算）}；ratio 大圖的寬高比；fresh／seen 有沒有新的還沒亮相。

    let praised = -PRAISE_GAP;
    const SHOWS = {
        drawings: {
            ratio: 1.6,
            list: () => Gallery.paths.map(image => ({
                image,
                lines() {
                    if (rt.time.now - praised < PRAISE_GAP) return [];
                    praised = rt.time.now;
                    return [Prompts.named('prompt_pretty')];
                }
            })),
            get fresh() { return Gallery.fresh; },
            seen() { Gallery.seen(); }
        },
        family: {
            ratio: 1,
            list: () => (FamilyLibrary.deck ? FamilyLibrary.deck.cards : []).map(card => ({ image: card.image, lines: () => greeting(card) })),
            fresh: false,
            seen() {}
        }
    };

    /** 家人打招呼：錄音室錄過那一句就放那一句；沒有就是稱呼（家長錄的或內建的）接「你好！」。 */
    function greeting(card) {
        const own = Prompts.named('visit_' + card.id);
        return own ? [own] : [card.sound || card.localizedVoice, Prompts.named('routine_kindergarten_friend_hi')];
    }

    const showItems = t => (SHOWS[t.data.show] ? SHOWS[t.data.show].list() : []);
    const itemAt = (t, items) => items[t.showAt % items.length];
    let showing = null;          // 現在放大的那一張：{ t, close() }

    /** 掛在那樣東西上的小圖（資料的 wall＝圖上的哪一塊）；沒有圖就收起來，露出原本的。 */
    function hang(t) {
        if (!t.data.wall) return;
        const items = showItems(t), w = t.data.wall;
        if (!items.length) { if (t.wall) t.wall.setActive(false); return; }
        if (t.alt) showAlt(t, null);
        if (!t.wall) {
            t.wall = ui.solid('Wall', t.body, 0xFFFFFF);
            ui.anchor(t.wall, [w[0], w[1]], [w[2], w[3]]);
            t.wallArt = ui.stretch(ui.image('Picture', t.wall, null, { preserveAspect: true, maxSize: 512 }));
        }
        t.wall.setActive(true);
        t.wallArt.setImage(itemAt(t, items).image, 512);
    }
    const hangAll = R => { for (const t of R.things.values()) if (t.data.show) hang(t); };
    Gallery.onChanged(() => {
        for (const R of rooms.values()) for (const t of R.things.values()) if (t.data.show === 'drawings') { t.showAt = 0; t.opened = false; hang(t); }
    });

    /** 點了有圖的東西：從它那裡放大一張。沒有圖回 false（照原本的動作）。 */
    function present(t) {
        const items = showItems(t);
        if (!items.length) return false;
        if (showing || t.busy) return true;
        plays++;
        if (t.opened) t.showAt++;                                // 第一次點看現在掛著的，之後一張一張輪
        t.opened = true;
        hang(t);
        const item = itemAt(t, items), kind = SHOWS[t.data.show];
        kind.seen();
        sounds(t.data.sfx);
        if (t.data.alt) showAlt(t, t.data.alt);
        const lines = item.lines().filter(Boolean);
        if (lines.length) VoiceService.playSequence(...lines);
        cheer(1.2, bearAtHome());

        const layer = ui.solid('Show', screen, 0x33334D, 0.5);   // 蓋住整個畫面：點哪裡都是收起來
        ui.stretch(layer);
        layer.setRaycast(true);
        const h = Math.min(screen.h * SHOW_HEIGHT, screen.w * SHOW_WIDTH / kind.ratio);
        const { root } = ui.tile('Card', layer, h * kind.ratio, h, 0xFFFFFF);
        const picture = ui.image('Picture', root, item.image, { preserveAspect: true, maxSize: 1024 });
        ui.inset(picture, ui.BORDER + 16);      // 卡片是圓角，方方的照片不要戳到角
        const r = t.node.rect, from = ui.convert(t.node, r.centerX, r.centerY, layer), small = Math.min(0.5, r.height / h);
        const grow = k => { root.setPos(from.x * (1 - k), from.y * (1 - k)); root.setScale(mix(small, 1, k)); layer.alpha = Math.min(1, k * 2); };
        grow(0);
        let closing = false;
        const mine = showing = {
            t,
            end() {
                if (showing !== mine) return;
                showing = null;
                if (t.data.alt) showAlt(t, null);
                layer.remove();
            },
            close() {
                if (closing) return;
                closing = true;
                VoiceService.playPage();
                layer.start(function* () { yield* over(SHOW_IN, p => grow(1 - ease(p))); mine.end(); });
            }
        };
        layer.onDown(() => mine.close());
        layer.start(function* () {
            yield* over(SHOW_IN, p => { if (!closing) grow(ease(p)); });
            yield SHOW_HOLD;
            yield* VoiceService.waitForSpeech(0.3);
            mine.close();
        });
        return true;
    }

    /** 這一間有剛畫好、還沒亮相的畫：掛著的那樣東西彈一下、冒星星，小熊開心一下。 */
    function unveil(R) {
        const t = [...R.things.values()].find(x => x.data.show && SHOWS[x.data.show].fresh && showItems(x).length);
        if (!t || t.busy) return false;
        SHOWS[t.data.show].seen();
        perform(t, { act: 'bounce', stars: 3, from: [0.5, 0.3], sfx: [['bloop', 1.5]] });
        cheer(1.2, true);
        return true;
    }

    /** 讓一樣東西照資料做一次（聲音、星星、動作）。正在動就不做，回 false。 */
    function perform(t, o) {
        if (t.busy) return false;
        plays++;
        t.busy = true;
        speak(o, t);
        bearGreets(o);
        const closing = o.act === 'toggle' && !!t.alt;     // 換回原本那張的那一下不放叫聲
        sounds(o.sfx);
        if (o.card && !closing) chirp(o.card);
        if (o.stars && !closing) floatStars(t, o);
        const act = ACTS[o.act] || ACTS.bounce;
        t.act = t.node.start(function* () {
            // 動作中途出錯也要歸位，不然那一樣會永遠點不動
            try { yield* act(t, o); }
            finally { rest(t); }
        });
        return true;
    }

    /** 入口用：不管它正在做什麼，換成這個動作（彈一下、晃一下）。 */
    function play(t, name) {
        if (t.act) t.node.stop(t.act);
        rest(t);
        t.busy = true;
        t.act = t.node.start(function* () {
            try { yield* ACTS[name](t, {}); }
            finally { rest(t); }
        });
    }


    // ---------- 每次來換人站的位置（位置表的 cast）、走進來的人 ----------

    /** 這個位置換成 who 站（null＝這次沒有人，藏起來）。 */
    function castInto(t, who) {
        if (t.act) t.node.stop(t.act);
        t.act = null;
        rest(t);
        t.who = who && t.slot.cast[who] ? who : null;
        t.piece = castPiece(t.slot, t.who);
        t.alt = null;
        const r = span(t.piece);
        t.node.setAnchors(r[0], r[1], r[2], r[3]);
        if (t.who) paint(t, t.piece);
        t.node.setActive(!!t.who);
        if (t.shadow) t.shadow.setActive(!!t.who);
        fit(t);
    }

    /** 從旁邊走進來（資料的 comeFrom）。走的時候點它只會打招呼，不打斷。 */
    function comeIn(t) {
        if (t.act) t.node.stop(t.act);
        rest(t);
        t.busy = true;
        t.coming = true;
        move(t, (t.data.comeFrom || 0) * sceneW, 0);
        t.body.alpha = 0;
        if (t.shadow) t.shadow.alpha = 0;
        t.act = t.node.start(function* () {
            try { yield* ACTS.arrive(t, t.data); }
            finally { rest(t); }
        });
    }

    /**
     * 來到這一間：有 cast 的位置重新挑人（房間的 crowd＝[最少, 最多] 幾個位置站人；沒寫＝每個位置都站），
     * 寫了 comeFrom 的照 comeChance 決定這一次要不要從旁邊走進來（有人站的話至少一個走進來）。挑了誰只放在記憶體。
     */
    function restage(R) {
        const all = [...R.things.values()], slots = all.filter(t => t.slot);
        if (slots.length) {
            const crowd = R.data.crowd, n = crowd ? rt.randomInt(crowd[0], crowd[1] + 1) : undefined;
            const forced = R.castForced;
            R.castForced = null;
            const plan = planCast(slots.map(t => t.slot), R.castLast, forced, n);
            R.castLast = plan;
            for (const t of slots) castInto(t, plan[t.id] || null);
            holdCast(R);
            const lines = [];
            for (const t of all) {
                if (!t.node.active || t.data.still) continue;
                for (const key of leadKeys(t.data, t.who).concat(t.data.say ? [t.data.say] : [])) lines.push(Prompts.named(key));
            }
            VoiceService.preload(...lines.filter(Boolean));
        }
        const walkers = all.filter(t => t.data.comeFrom != null && t.node.active && !t.data.still);
        const coming = walkers.filter(t => Math.random() < (t.data.comeChance == null ? 1 : t.data.comeChance));
        if (!coming.length && walkers.length && slots.length) coming.push(walkers[rt.randomInt(0, walkers.length)]);
        for (const t of walkers) {
            if (coming.indexOf(t) >= 0) comeIn(t);
            else if (t.coming) { t.node.stop(t.act); t.act = null; rest(t); }
        }
    }

    // ---------- 小熊：站在哪、走過去 ----------

    function placeBear() {
        if (!cur || !mascot) return;
        mascot.setPos((bear.u - cur.homeU) * sceneW, (bear.lift + bear.hop) * cur.side);
    }

    /**
     * 小熊開心一下；hop＝再原地跳一小下。不用 mascot 自己的 jump：那個會記住起跳的位置、跳完放回去，
     * 剛好碰上牠開始走路的那一幀會被拉回原地閃一下。這裡的跳只是多加一點高度，走路照走。
     */
    function cheer(seconds, hop) {
        mascot.react(Pose.Happy, seconds, false);
        if (!hop) return;
        if (hopping) screen.stop(hopping);
        hopping = screen.start(function* () {
            yield* over(HOP_SECONDS, p => { bear.hop = HOP * Math.sin(p * Math.PI); placeBear(); });
            bear.hop = 0;
            placeBear();
            hopping = null;
        });
    }

    /** 小熊走到這樣東西旁邊站的地方（場景的比例）。 */
    function standAt(t) {
        return t.piece.u + (t.data.stand || 0) * t.piece.w;
    }
    const standU = t => rt.clamp(standAt(t), STAND_MIN, STAND_MAX);

    /** 小熊沿著牠自己那條深度線橫著走到 u（只動左右；前後順序不變）。回傳有沒有真的走。 */
    function* walkTo(u1) {
        const u0 = bear.u, dist = Math.abs(u1 - u0);
        if (dist < AT_SPOT) { bear.u = u1; bear.lift = 0; placeBear(); return false; }
        const seconds = rt.clamp(dist / WALK_SPEED, WALK_MIN, WALK_MAX);
        const steps = Math.max(2, Math.round(seconds / STEP_SECONDS));
        mascot.react(Pose.Happy, seconds + 0.3, false);    // 走路的時候不東張西望、不跳
        yield* over(seconds, p => {
            bear.u = mix(u0, u1, ease(p));
            bear.lift = WALK_BOB * Math.abs(Math.sin(p * steps * Math.PI));
            if (p < 1) mascot.step(p * steps);
            placeBear();
        });
        bear.lift = 0;
        placeBear();
        return true;
    }

    // ---------- 鏡頭：往一樣東西拉近、拉遠；整間往旁邊滑 ----------

    /** 照 R 現在的 zoom、focus、slide 擺它的 View。 */
    function applyView(R) {
        const t = R.focus, s = R.zoom;
        const x = t ? (t.piece.u - 0.5) * sceneW : 0, y = t ? (t.piece.v + t.piece.h / 2 - 0.5) * sceneH : 0;
        R.view.setScale(s);
        R.view.setPos(-x * (s - 1) + R.slide * (R.viewW || 0), -y * (s - 1));
    }

    /** 鏡頭對著 t 放大 s 倍（t 的中心留在原地不動）。 */
    function aim(R, t, s) {
        R.focus = t;
        R.zoom = s;
        applyView(R);
    }

    function resetCamera(R) {
        R.focus = null;
        R.zoom = 1;
        R.slide = 0;
        applyView(R);
    }

    // ---------- 房間：蓋、換 ----------

    /** 這張圖 R 不留了；別的還留著的房間也在用的話就不放（家門口的貓和幼稚園的貓是同一張零件圖）。 */
    function letGo(R, path, size) {
        for (const other of rooms.values()) {
            if (other !== R && other.pinned && other.paths.concat(other.castPaths).some(p => p[0] === path)) return;
        }
        assets.unpin(path, size);
    }

    /** 有骨架的同學：只把這次站進來的留著，上一次的放掉（這一間放掉的時候也一起放）。 */
    function holdCast(R) {
        const want = [];
        if (R.pinned) for (const t of R.things.values()) if (t.slot && t.who && t.lively) want.push(imageOf(t.piece));
        for (const [path, size] of R.castPaths) if (!want.some(w => w[0] === path) && !(R.pinned && R.paths.some(w => w[0] === path))) letGo(R, path, size);
        R.castPaths = want;
        if (!want.length) return;
        const here = R.loaded && want.every(([path, size]) => assets.textureNow(path, size));     // 都已經在了：不用等
        const mine = R.ready = Promise.all([R.ready, assets.preload(want)]);
        if (here) return;
        R.loaded = false;
        mine.then(() => { if (R.pinned && R.ready === mine) R.loaded = true; });
    }

    /** 這一間的圖留著不丟（進這一間的時候叫）。已經留著就不重做。 */
    function pin(R) {
        if (R.pinned) return;
        R.pinned = true;
        R.loaded = false;
        const mine = R.ready = assets.preload(R.paths);
        mine.then(() => { if (R.pinned && R.ready === mine) R.loaded = true; });
    }

    function unpin(R) {
        if (!R.pinned) return;
        R.pinned = false;
        R.loaded = false;
        for (const [path, size] of R.paths) letGo(R, path, size);
        holdCast(R);
    }

    /** 入口的名稱：一條白底的字，放在那樣東西的圖上（預設底部中間）。 */
    function sceneLabel(R, t) {
        const at = t.data.labelAt || [0.5, 0.08], p = t.piece;
        const u = p.u + (at[0] - 0.5) * p.w, v = p.v + at[1] * p.h;
        const strip = ui.rounded('Label_' + t.id, R.labels, C.Frame, 0.88, 22);
        ui.place(strip, [u, v], [u, v], [0, 0], LABEL_SIZE);
        const text = ui.text('Text', strip, '', 30, C.Ink, { bestFit: [14, 30] });
        ui.inset(text, 8);
        ui.localize(text, t.data.label);
    }

    /** 蓋一間房（只蓋節點；圖要 pin 了才保證留著）。位置表裡沒有這一間就回 null。 */
    function buildRoom(data) {
        const rig = rigs[data.id];
        if (!rig || !rig.bear) return null;
        // View 那一層只給拉近、拉遠、往旁邊滑用（改它的縮放和位置）；Room 是 16:9 的場景，裡面的東西都用場景的比例擺
        const view = ui.stretch(ui.child('View_' + data.id, stage));
        const room = ui.child('Room', view);
        const bg = ui.stretch(ui.image('Bg', room, null, { maxSize: BG_SIZE }));
        const R = {
            id: data.id, data, rig, view, room, bg,
            bgSides: ui.mirroredSides(bg),                       // 比 16:9 寬的螢幕（手機）兩邊接鏡像
            shadows: ui.stretch(ui.child('Shadows', room)),
            bearShadow: null,
            back: ui.stretch(ui.child('Back', room)),            // 在小熊後面的（靠牆的、牆上的）
            slot: ui.stretch(ui.child('BearSlot', room)),        // 小熊站在這一層（換房間時把牠搬進來）
            // 小熊的框是整個正方形，頭上留給帽子的空位會蓋住後面的窗和櫃子；所以牠自己不接點擊，另外放一個只有身體那麼大的框
            bearHit: ui.child('BearHit', room),
            front: ui.stretch(ui.child('Front', room)),          // 在小熊前面的（地板上靠近鏡頭的那一排）
            labels: ui.stretch(ui.child('Labels', room)),        // 入口的名稱（「顯示文字」開著才有）
            fx: ui.stretch(ui.child('Fx', room)),
            things: new Map(), missing: [], paths: [], castPaths: [],
            homeU: 0.5, footV: 0, side: 0, viewW: 0,
            zoom: 1, focus: null, slide: 0,
            pinned: false, loaded: false, ready: Promise.resolve(),
            opened: null,                                        // 現在開著的那扇門（資料的 opens）
            lastEvent: null
        };
        // 小熊腳下的一小團影子（跟著牠左右走，跳起來的時候留在地上）
        R.bearShadow = ui.circle('BearShadow', R.shadows, BEAR_SHADOW[0], BEAR_SHADOW[1]);
        view.layoutFn = n => fitRoom(R, n);

        const b = rig.bear, bw = b[2] - b[0], bh = b[3] - b[1];
        ui.anchor(R.bearHit, [b[0] + bw * (1 - BEAR_BODY[0]) / 2, b[1] + bh * (1 - BEAR_BODY[1]) / 2],
            [b[2] - bw * (1 - BEAR_BODY[0]) / 2, b[3] - bh * (1 - BEAR_BODY[1]) / 2]);
        R.homeU = (b[0] + b[2]) / 2;
        R.footV = b[1] + bh * BEAR_FEET;
        ui.anchor(R.bearShadow, [R.homeU - bw * 0.2, R.footV - bh * 0.028], [R.homeU + bw * 0.2, R.footV + bh * 0.028]);
        R.bearHit.onDown(tapBear);

        R.paths.push([artPath(rig.bg), BG_SIZE]);
        R.bgSides.set(artPath(rig.bg), BG_SIZE);
        // 場景蓋住整個螢幕：後面那層會動的背景看不到了，點擊也不要漏下去
        bg.setRaycast(true);

        const pieces = rig.pieces.slice().sort((a, b2) => a.order - b2.order);
        for (const id of Object.keys(data.things)) {
            if (!pieces.some(p => p.id === id)) R.missing.push(id + '（位置表裡沒有）');
        }
        for (const piece of pieces) {
            if (!data.things[piece.id]) R.missing.push(piece.id + '（沒寫點了怎樣）');
            // 底邊比小熊的腳高的＝在牠後面（靠牆的、牆上的），其餘在牠前面
            const made = makeThing(R, piece, data.things[piece.id] || {}, piece.v >= R.footV ? R.back : R.front);
            R.things.set(piece.id, made.t);
            R.paths.push(...made.paths);
            if (isEntrance(made.t) && made.t.data.label) sceneLabel(R, made.t);
        }
        if (R.missing.length) console.warn('[BabyApp] 首頁「' + data.id + '」的資料和位置表對不上：' + R.missing.join('、'));
        ui.bindSettings(room, () => R.labels.setActive(AppSettings.showLabels));
        view.setActive(false);
        rooms.set(data.id, R);
        return R;
    }

    /** 拿到那一間（第一次要去才蓋），順便開始載它的圖。 */
    function ensureRoom(id) {
        let R = rooms.get(id);
        if (!R && roomReady(id)) R = buildRoom(roomData(id));
        if (R) pin(R);
        return R || null;
    }

    /** 一間房收起來之前：做到一半的東西歸位、開著的門關上、鏡頭歸位。 */
    function quiet(R) {
        // 「過一下自己換回來」的（咕咕鐘的小鳥）直接換回來——計時跟著節點一起停了
        for (const t of R.things.values()) {
            if (t.act) t.node.stop(t.act);
            t.act = null;
            const pending = t.timer;
            rest(t);
            if (pending) showAlt(t, null);
        }
        if (R.opened) { showAlt(R.opened, null); R.opened = null; }
        for (const node of R.fx.nodes) node.remove();
        resetCamera(R);
    }

    /** 這樣東西的資料寫了 opens：把那扇門換成開著的（on = false 換回來）。 */
    function swing(R, t, on) {
        const o = t && t.data.opens, doorThing = o ? R.things.get(o.id) : null;
        if (!doorThing) return;
        showAlt(doorThing, on ? o.alt : null);
        R.opened = on ? doorThing : null;
    }

    /** 直接換到 R 這一間（不演；演的是呼叫的人）。小熊搬進去，站在牠原本的 bear.u。 */
    function switchTo(R) {
        const old = cur;
        if (old && old !== R) quiet(old);
        cur = R;
        pin(R);
        R.view.setActive(true);
        // 留著的只有：第一間、現在這一間、出去玩的那一間；其他的放掉
        for (const other of rooms.values()) {
            const keep = other === R || other.id === HomeRooms[0].id || (launched && launched.room === other.id);
            if (!keep) unpin(other);
        }
        if (mascot) {
            const b = R.rig.bear;
            mascot.setParent(R.slot);
            ui.anchor(mascot, [b[0], b[1]], [b[2], b[3]]);
        }
        // 小熊搬過去了才把舊的那一間關掉：牠中間沒有被關過，眨眼、表情的計時不會斷
        if (old && old !== R) old.view.setActive(false);
        showArrows();
        ui.flushLayout();
        bear.lift = bear.hop = 0;
        placeBear();
        if (old !== R) { hangAll(R); restage(R); }
    }

    /** 通到 id 那一間的箭頭上要畫的圖（那一間的資料的 icon＝它哪一樣東西）；沒寫、或位置表裡沒有那一樣就回 null（只有箭頭）。 */
    function iconOf(id) {
        const data = roomData(id), rig = rigs[id];
        const piece = data && data.icon && rig ? rig.pieces.find(p => p.id === data.icon) : null;
        return piece ? artPath(piece.art) : null;
    }

    function showArrows() {
        for (const side of ['left', 'right']) {
            const to = cur && cur.data.arrows ? cur.data.arrows[side] : null;
            const on = !!to && roomReady(to), look = arrowLooks[side];
            arrows[side].setActive(on);
            look.art = on ? iconOf(to) : null;
            look.where.setActive(!!look.art);
            look.badge.setActive(!!look.art);
            look.arrow.setActive(!look.art);
            if (look.art) look.where.setImage(look.art, ARROW_ART);
        }
    }

    /** 站在這一間的時候，順手把隔壁幾間的背景先載進來（不留著；換過去的時候比較不用等）。 */
    function warmNeighbours() {
        const ids = [];
        for (const side of ['left', 'right']) if (cur.data.arrows && cur.data.arrows[side]) ids.push(cur.data.arrows[side]);
        for (const t of cur.things.values()) if (t.data.room) ids.push(t.data.room);
        for (const id of ids) {
            if (roomReady(id) && !(rooms.get(id) && rooms.get(id).pinned)) assets.texture(artPath(rigs[id].bg), BG_SIZE).catch(() => {});
        }
    }

    // ---------- 入口：進去、回來 ----------

    function enter(t) {
        if (locked()) return;                                    // 已經在拉近、拉遠、換房間、還在等圖：不理
        if (target === t) return;                                // 同一個入口連點
        VoiceService.playTap();
        play(t, 'bounce');
        // 那個畫面（那一間）還沒做好：彈一下就好，不要讓小孩覺得按了沒反應
        if (t.data.room ? !roomReady(t.data.room) : !app.has(t.data.go)) return;
        // 走到一半點了別的入口：換目標，從現在站的地方走過去（最後點的算數）
        if (trip) screen.stop(trip);
        if (cur.opened) swing(cur, target, false);               // 上一個目標已經把門打開了（街上的家）：關回去
        if (t.data.room) ensureRoom(t.data.room);                // 走過去的這段時間先載那一間的圖
        target = t;
        phase = 'walking';
        trip = screen.start(function* () {
            const walked = yield* walkTo(standU(t));
            if (!walked) yield 0.18;                             // 本來就站在旁邊：等剛剛那一下彈完
            sounds(t.data.sfx);
            if (t.data.card) chirp(t.data.card);                 // 入口也可以出一張卡的叫聲（咕咕鐘：小鳥跑出來叫一聲）
            play(t, 'wiggle');
            cheer(0.8, false);
            swing(cur, t, true);
            yield KNOCK_WAIT;
            if (t.data.room) yield* passThrough(t);
            else yield* zoomInto(t);
        });
    }

    /** 進玩法：往那樣東西拉近、蓋上目的地的顏色、換畫面。 */
    function* zoomInto(t) {
        phase = 'zooming';
        veil.block(true);                                        // 從這裡開始什麼都點不到
        const tint = colorOf(t.data.veil, AppSettings.backgroundColor), z = zoomOf(t);
        yield* over(ZOOM_IN, p => {
            aim(cur, t, mix(1, z, ease(p)));
            veil.set(rt.clamp01((p - COVER_FROM) / (1 - COVER_FROM)), tint);
        });
        launched = { room: cur.id, id: t.id };
        target = null;
        // 一定要是最後一行：切畫面會把首頁關掉（onDisable 把鏡頭歸位），後面不能再碰畫面
        app.show(t.data.go, t.data.arg);
    }

    /** 通到另一間（門）：往它拉近、蓋上那一間的顏色，在幕後面換房間，再從那一間的 arrive 那一樣拉遠出來。 */
    function* passThrough(t) {
        phase = 'leaving';
        veil.block(true);
        const data = roomData(t.data.room);
        const tint = colorOf(t.data.veil, tintOf(data)), z = zoomOf(t);
        yield* over(ZOOM_IN_DOOR, p => {
            aim(cur, t, mix(1, z, ease(p)));
            veil.set(rt.clamp01((p - COVER_FROM) / (1 - COVER_FROM)), tint);
        });
        const dest = ensureRoom(t.data.room);
        if (!dest.loaded) yield Promise.race([dest.ready, sleep(ROOM_WAIT)]);
        target = null;
        switchTo(dest);
        if (!dest.loaded) yield Promise.race([dest.ready, sleep(ROOM_WAIT)]);     // 剛挑好站進來的人，圖可能還沒到
        const from = dest.things.get(t.data.arrive) || null;
        yield* emerge(dest, from);
    }

    /** 從 from 那樣東西拉遠出來（幕同時掀開）；沒有 from 就只是淡出來。做完就站定。 */
    function* emerge(R, from) {
        if (from) {
            const z = zoomOf(from);
            bear.u = standU(from);
            bear.lift = 0;
            placeBear();
            swing(R, from, true);                                // 剛從這扇門出來：門還開著
            aim(R, from, z);
            yield* over(ZOOM_OUT, p => {
                aim(R, from, mix(z, 1, ease(p)));
                veil.set(1 - rt.clamp01(p / (1 - COVER_FROM)));
            });
        } else {
            yield* over(OPEN_FADE, p => veil.set(1 - p));
        }
        settle();
    }

    /** 回到首頁（或開機）：圖載好了（最多等 wait 秒）才把蓋著的幕掀開；from 有給就從那樣東西拉遠。 */
    function arrive(from, wait) {
        phase = from ? 'returning' : 'opening';
        veil.set(1, tintOf(cur.data));
        veil.block(true);
        if (from) {
            bear.u = standU(from);
            bear.lift = 0;
            placeBear();
            aim(cur, from, zoomOf(from));
        }
        trip = screen.start(function* () {
            if (!cur.loaded) yield Promise.race([cur.ready, sleep(wait)]);
            yield* emerge(cur, from);
        });
    }

    /** 站定了：鏡頭歸位、可以點了，過一下子放一個小事件。walking＝小熊已經在走回中間的那一趟（從隔壁走進來）。 */
    function settle(walking) {
        resetCamera(cur);
        veil.release(0);
        phase = 'idle';
        target = null;
        launched = null;
        touched = false;
        const R = cur;
        // 小熊站在入口旁邊會擋到後面的東西（站在門邊就蓋住衣櫃），所以過一下自己走回中間；這時候點了入口，牠就從半路改走過去
        trip = walking || screen.start(function* () {
            if (Math.abs(bear.u - R.homeU) >= AT_SPOT) yield HOME_WAIT;
            yield* walkTo(R.homeU);      // 已經在旁邊的話只是對齊，不走
            trip = null;
        });
        // 剛從一扇門出來：過一下門自己關上
        if (R.opened) {
            const doorThing = R.opened;
            R.view.start(function* () {
                yield DOOR_SHUT;
                if (R.opened !== doorThing || doorThing.busy) return;
                showAlt(doorThing, null);
                R.opened = null;
                VoiceService.playEffect('door', 1.15);
                play(doorThing, 'bounce');
            });
        }
        R.view.start(function* () {
            yield rt.randomRange(EVENT_DELAY[0], EVENT_DELAY[1]);
            if (touched || phase !== 'idle' || cur !== R) return;
            if (unveil(R)) return;
            const usable = (R.data.events || []).filter(key => key !== R.lastEvent && canPlayEvent(key));
            if (usable.length) playEvent(usable[rt.randomInt(0, usable.length)]);
        });
        warmNeighbours();
    }

    // ---------- 走到隔壁那一間（左下、右下的箭頭） ----------

    /**
     * 小熊往 side 那一邊走出畫面，這一間跟著往反方向滑走、蓋上隔壁的顏色；在幕後面換房間；
     * 隔壁那一間從 side 那一邊滑進來，小熊從另一邊走進來、走到中間。
     */
    function walkToRoom(id, side) {
        if (locked() || !cur || !roomReady(id) || id === cur.id) return false;
        if (trip) screen.stop(trip);                             // 正要去某個入口：不去了（最後按的算數）
        target = null;
        phase = 'leaving';
        const dir = side === 'left' ? -1 : 1;
        const from = cur, dest = ensureRoom(id), tint = tintOf(dest.data);
        const outU = dir > 0 ? EXIT_U : 1 - EXIT_U, gate = dir > 0 ? SLIDE_AT : 1 - SLIDE_AT;
        stroll = screen.start(function* () { yield* walkTo(outU); });
        trip = screen.start(function* () {
            while ((bear.u - gate) * dir < 0 && rt.isRunning(stroll)) yield;
            veil.block(true);
            yield* over(SLIDE, p => {
                from.slide = -dir * SLIDE_DIST * ease(p);
                applyView(from);
                veil.set(p, tint);
            });
            screen.stop(stroll);
            if (!dest.loaded) yield Promise.race([dest.ready, sleep(ROOM_WAIT)]);
            switchTo(dest);
            if (!dest.loaded) yield Promise.race([dest.ready, sleep(ROOM_WAIT)]);
            bear.u = 1 - outU;                                   // 從另一邊走進來
            placeBear();
            dest.slide = dir * SLIDE_DIST;
            applyView(dest);
            stroll = screen.start(function* () { yield* walkTo(dest.homeU); stroll = null; });
            yield* over(SLIDE, p => {
                dest.slide = dir * SLIDE_DIST * (1 - ease(p));
                applyView(dest);
                veil.set(1 - p);
            });
            settle(stroll);
        });
        return true;
    }

    // 換房間只有箭頭這一條路。手指橫著滑換頁 2026-12-15 拿掉了（使用者用過之後說可以移除；
    // 這個畫面上的東西都是「按下去那一刻就算」，滑和點很容易搞混）。舊的寫法在 git 裡（7b64968 之前）。
    function arrowTap(side) {
        const to = cur && cur.data.arrows ? cur.data.arrows[side] : null;
        if (!to) return;
        touched = true;
        if (locked()) return;
        VoiceService.playTap();
        if (walkToRoom(to, side)) VoiceService.playEffect('page', 1);
    }

    // ---------- 回到房間的小事件 ----------

    function canPlayEvent(key) {
        const e = HomeEvents[key];
        if (!e || !cur) return false;
        if (e.bear) return true;
        const t = cur.things.get(e.thing);
        return !!t && !t.busy && !t.data.still && t.node.active && (!e.call || showItems(t).length > 0);
    }

    function playEvent(key) {
        const e = HomeEvents[key];
        if (!canPlayEvent(key)) return false;
        if (e.bear === 'wave') {
            mascot.wave('r', 2);
            mascot.react(Pose.Happy, 1, false);
        } else {
            const t = cur.things.get(e.thing);
            perform(t, e.only ? e : Object.assign({}, t.data, e));
            if (e.call && !VoiceService.isSpeaking) {            // 家人的聲音先傳來，點了才看得到是誰（就是接下來會打開的那一張）
                const items = showItems(t);
                t.showAt = rt.randomInt(0, items.length);
                t.opened = false;
                VoiceService.playSequence(...itemAt(t, items).lines().filter(Boolean));
            }
        }
        cur.lastEvent = key;
        eventCount++;
        return true;
    }

    // ---------- 點 ----------

    function tap(id) {
        const t = cur ? cur.things.get(id) : null;
        if (!t) return;
        taps++;
        touched = true;
        if (t.data.still || !t.node.active) return;        // 佈景、這次沒有人站的位置（節點本來就沒有人聽；這裡擋的是驗收用的 tap(id)）
        if (isEntrance(t)) { enter(t); return; }
        if (locked()) return;
        // 還在走進來的人：照樣打招呼，只是不打斷牠走路
        if (t.coming) { sounds(t.data.sfx); speak(t.data, t); bearGreets(t.data); return; }
        if (t.data.show && present(t)) return;
        perform(t, t.data);
    }

    const bearAtHome = () => !!cur && phase === 'idle' && Math.abs(bear.u - cur.homeU) < AT_SPOT;
    // 點小熊：開心一下；站在中間的時候還會跳一小下。牠不管站在哪都自己接這一下——
    // 站在入口旁邊、正在走的時候，點牠不能變成點到牠後面的東西（小孩伸手摸會動的小熊，結果跑進別的畫面）
    function tapBear() {
        touched = true;
        if (locked()) return;
        VoiceService.playTap();
        cheer(0.8, bearAtHome());
    }
    screen.onUpdate(() => {
        if (!cur || !mascot) return;
        cur.bearHit.setPos(mascot.posX, mascot.posY);
        cur.bearShadow.setPos(mascot.posX, 0);
        idleTick();
    });

    // ---------- 沒事的時候自己動一動（資料的 idle） ----------
    // 不用點就在動的小動靜：花搖、人和動物一呼一吸、蝴蝶拍翅膀、雲慢慢飄……（2026-12-15 使用者要的：每一頁有點動態）。
    // 動的是圖那一層（t.art），點了之後的動作動的是外面那一層（t.body），兩邊不會搶。
    // 家長設定的「會動的背景」關掉＝這些也停（小熊自己的眨眼和小動作不歸它管）。跟小孩做了什麼無關，什麼都不記。
    const IDLE = {
        sway(t, s, a) { t.art.setRot(2.4 * a * Math.sin(s * 1.6)); },
        breathe(t, s, a) { const k = Math.sin(s * 2.2); t.art.setScale(1 - 0.008 * a * k, 1 + 0.016 * a * k); },
        float(t, s, a) {
            const r = t.art.rect;
            t.art.setPos(Math.sin(s * 0.8) * r.width * 0.08 * a, Math.sin(s * 1.5) * r.height * 0.05 * a);
            t.art.setRot(3 * a * Math.sin(s * 1.1));
        },
        flutter(t, s, a) {
            const r = t.art.rect;
            t.art.setPos(Math.sin(s * 0.9) * r.width * 0.2 * a, Math.sin(s * 1.7) * r.height * 0.16 * a);
            t.art.setScale(0.7 + 0.3 * Math.abs(Math.cos(s * 7)), 1);
        },
        hop(t, s, a) {
            const c = s % 3.4;
            t.art.setPos(0, c < 0.26 ? Math.sin(c / 0.26 * Math.PI) * t.art.rect.height * 0.14 * a : 0);
        },
        turn(t, s, a) { t.art.setRot(-(s * 50 * a) % 360); },
        rumble(t, s, a) { t.art.setPos(0, Math.sin(s * 34) * 0.9 * a); },
        drift(t, s, a) { t.art.setPos(Math.sin(s * 0.11) * sceneW * IDLE_DRIFT * a, 0); }
    };
    let idleClock = 0, idleOn = true, idleAllowed = true;
    ui.bindSettings(screen, () => { idleAllowed = AppSettings.ambientEnabled; });

    function idleTick() {
        const on = idleAllowed;
        if (!on && !idleOn) return;
        idleClock += rt.time.dt;
        for (const t of cur.things.values()) {
            const fn = IDLE[t.data.idle];
            if (!fn || !t.node.active) continue;
            if (t.lively) continue;                                                    // 有骨架的自己會動（呼吸、搖尾巴、拍翅膀；core/doll.js 一樣看「會動的背景」）
            if (t.bend && t.bend.ready) {
                if (t.swung) { t.art.setRot(0); t.swung = false; }      // 圖還沒到的時候照原本整張轉過，換成骨架版先把那一層轉回來
                t.bend.tick(on, idleClock + t.phase, t.data.idleAmp);
                continue;
            }
            if (t.bend) t.swung = true;
            if (on) fn(t, idleClock + t.phase, t.data.idleAmp == null ? 1 : t.data.idleAmp);
            else { t.art.setPos(0, 0); t.art.setRot(0); t.art.setScale(1, 1); }      // 剛關掉：歸位一次
        }
        idleOn = on;
    }

    // ---------- 開始：蓋第一間 ----------

    /**
     * 位置表不見了（不該發生：圖和位置表是跟程式一起的）：不要整個 App 進不去——留小熊、齒輪，每個入口一顆圓鈕。
     * 只是保底，不是第二套首頁。
     */
    function buildFallback() {
        console.warn('[BabyApp] 首頁的場景不見了（位置表 routinerig.js 沒有 home），先用一排按鈕頂著');
        mascot = createMascot(screen, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
        ui.place(mascot, [0, 0], [0, 0], [200, 200], [300, 300]);
        const entries = [];
        for (const data of HomeRooms) {
            for (const id of Object.keys(data.things)) if (data.things[id].go) entries.push(data.things[id]);
        }
        const perRow = 7, rows = Math.ceil(entries.length / perRow);
        entries.forEach((e, i) => {
            const row = Math.floor(i / perRow), inRow = Math.min(perRow, entries.length - row * perRow);
            const x = (i % perRow - (inRow - 1) / 2) * 180, y = ((rows - 1) / 2 - row) * 180 + 60;
            const button = ui.roundButton('Go_' + i, screen, 'arrow', C.Mint, [0.5, 0.5], [x, y], 150);
            button.onTap(() => { VoiceService.playTap(); if (app.has(e.go)) app.show(e.go, e.arg); });
        });
    }

    const first = ensureRoom(HomeRooms[0].id);
    if (first) {
        // 小熊自己走到入口旁邊，所以這一頁的不能拖（拖走了起點和落點都會亂），位置也不記
        mascot = createMascot(first.slot, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
        mascot.setInteractable(false);
        cur = first;
        const b = first.rig.bear;
        ui.anchor(mascot, [b[0], b[1]], [b[2], b[3]]);
        bear.u = first.homeU;
        first.view.setActive(true);
        showArrows();
    } else {
        buildFallback();
    }
    screen.mascot = mascot;

    // ---------- 進出這個畫面 ----------

    screen.onEnable(() => {
        if (!cur) return;
        // 回到哪一間、從哪樣東西出來：記著的那個入口；沒記（?show= 直接跳進玩法再回來）就照上一個畫面去找
        let back = launched;
        if (!back && veil.alpha > 0 && app.previous) back = findEntrance(HomeRooms, app.previous, app.previousArg);
        const R = (back && ensureRoom(back.room)) || cur;
        const same = R === cur;
        if (!same) {
            bear.u = R.homeU;
            switchTo(R);
        }
        // 版面要先排好：下面要用場景的大小擺小熊和鏡頭
        ui.flushLayout();
        showArrows();
        if (same) { hangAll(cur); restage(cur); }                                  // 每次回到這一間都重新挑人、重新走進來（剛換過來的 switchTo 挑過了）
        const from = back ? cur.things.get(back.id) || null : null;
        if (from) arrive(from, RETURN_WAIT);
        else if (!cur.loaded) {
            bear.u = cur.homeU;
            bear.lift = 0;
            placeBear();
            arrive(null, OPEN_WAIT);
        }
        else {
            // 從設定回來：小熊站回原位，不拉遠
            bear.u = cur.homeU;
            bear.lift = 0;
            placeBear();
            // 幕蓋著（長按家回來的）就淡出來；沒蓋著（直接切過來的）就直接站好
            if (veil.alpha > 0) arrive(null, 0);
            else settle();
        }
    });

    screen.onDisable(() => {
        screen.stopAll();
        if (showing) showing.end();
        trip = null;
        stroll = null;
        hopping = null;
        bear.lift = bear.hop = 0;
        target = null;
        phase = 'idle';
        // 幕不在這裡動：離開的時候它是蓋著的，要交給下一個畫面掀
        for (const R of rooms.values()) {
            R.view.stopAll();
            quiet(R);
        }
        // launched 不清：回來的時候要知道回哪一間、從哪樣東西拉遠
    });

    // 第一次進設定先看一次給大人的說明（看過就記在這台裝置，之後從設定頁右上的「？」再看）。
    // 在這裡決定、不在設定頁的 onEnable 裡切：畫面打開到一半再切畫面，剩下的 onEnable 會掛在已經關掉的畫面上
    settingsButton.onTriggered(() => {
        launched = null;     // 從齒輪出去的，回來不拉遠（留在現在這一間）
        app.show(app.has('help') && !AppSettings.helpSeen ? 'help' : 'settings');
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.home.room（都是現在這一間的） ----------

    const frameOf = (node, r) => {
        const a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    };
    const thingList = () => (cur ? [...cur.things.values()] : []);
    const tappable = () => thingList().filter(t => !t.data.still && t.node.active);

    screen.room = {
        get roomId() { return cur ? cur.id : null; },
        get rooms() { return [...rooms.keys()]; },
        roomReady(id) { return roomReady(id); },
        get things() { return thingList().map(t => t.id); },
        get entrances() {
            const out = {};
            for (const t of thingList()) if (isEntrance(t)) out[t.id] = t.data.go || ('room:' + t.data.room);
            return out;
        },
        get toys() { return tappable().filter(t => !isEntrance(t)).map(t => t.id); },
        get still() { return thingList().filter(t => t.data.still).map(t => t.id); },
        get missing() { return cur ? cur.missing.slice() : []; },
        get alts() {
            const out = {};
            for (const t of thingList()) if (t.alt) out[t.id] = t.alt;
            return out;
        },
        get busy() { return thingList().filter(t => t.busy).map(t => t.id); },
        get phase() { return phase; },
        get target() { return target ? target.id : null; },
        get launched() { return launched ? launched.id : null; },
        get launchedRoom() { return launched ? launched.room : null; },
        get loaded() { return !!cur && cur.loaded; },
        get pinned() { return [...rooms.values()].filter(R => R.pinned).map(R => R.id); },
        get bear() {
            const stops = {};
            for (const t of thingList()) if (isEntrance(t)) stops[t.id] = +standU(t).toFixed(4);
            return { u: +bear.u.toFixed(4), homeU: cur ? +cur.homeU.toFixed(4) : null, footV: cur ? +cur.footV.toFixed(4) : null,
                atHome: bearAtHome(), stops, room: mascot && mascot.parent && mascot.parent.parent ? mascot.parent.parent.parent.name : null };
        },
        get camera() { return { scale: cur ? cur.zoom : 1, slide: cur ? cur.slide : 0, cover: veil.alpha, blocking: veil.info.blocking }; },
        /** 有自己的圖的東西（資料的 show）：{ 東西: 現在有幾張 }；showing＝正在放大的那一樣。 */
        get shows() {
            const out = {};
            for (const t of thingList()) if (t.data.show) out[t.id] = showItems(t).length;
            return out;
        },
        get showing() { return showing ? showing.t.id : null; },
        closeShow() { if (showing) showing.close(); },
        get event() { return cur ? cur.lastEvent : null; },
        get events() { return eventCount; },
        get labels() { return cur && cur.labels.active ? cur.labels.nodes.length : 0; },
        get taps() { return taps; },
        get plays() { return plays; },
        /** 每次來換人站的位置：現在各站誰（沒站人的不列）、每個位置的池子、正在走進來的、小熊最後想說的那一串。 */
        get cast() {
            const out = {};
            for (const t of thingList()) if (t.slot && t.who) out[t.id] = t.who;
            return out;
        },
        get castPools() {
            const out = {};
            for (const t of thingList()) if (t.slot) out[t.id] = Object.keys(t.slot.cast);
            return out;
        },
        get coming() { return thingList().filter(t => t.coming).map(t => t.id); },
        /** 骨架版的搖（資料的 bend）：這一間每一樣的狀態（?noskel 時是空的）。 */
        get bends() {
            const out = {};
            for (const t of thingList()) {
                if (t.bend) out[t.id] = t.bend.info;
            }
            return out;
        },
        get lastScript() { return lastScript ? lastScript.slice() : null; },
        /** 用骨架的那幾隻現在的樣子（core/doll.js 的 info）；castPinned＝為了站進來的人留著的零件圖。 */
        get dolls() {
            const out = {};
            for (const t of thingList()) if (t.lively && t.node.active) out[t.id] = t.doll.info;
            return out;
        },
        get castPinned() { return cur ? cur.castPaths.map(p => p[0]) : []; },
        /** 驗收用：馬上把這幾個位置換成指定的人（null＝沒有人）；{ 位置: 誰 }。 */
        forceCast(who) {
            if (!cur) return false;
            for (const id of Object.keys(who || {})) {
                const t = cur.things.get(id);
                if (t && t.slot) castInto(t, who[id]);
            }
            holdCast(cur);
            return true;
        },
        /** 驗收用：這一間重新挑一次人（跟剛走進這一間一樣）；next＝這一次指定誰。 */
        restage(next) {
            if (!cur) return false;
            if (next) cur.castForced = next;
            restage(cur);
            return true;
        },
        get arrows() {
            const out = {};
            for (const side of ['left', 'right']) out[side] = arrows[side].active ? cur.data.arrows[side] : null;
            return out;
        },
        arrowCenter(side) { const r = arrows[side].rect; return arrows[side].toWorld(r.centerX, r.centerY); },
        /** 走到隔壁那一間（跟按箭頭同一條路）；不是隔壁的就直接換過去（驗收用，不演）。 */
        goRoom(id) {
            const a = cur && cur.data.arrows ? cur.data.arrows : {};
            for (const side of ['left', 'right']) if (a[side] === id) return walkToRoom(id, side);
            const R = !locked() && id !== (cur && cur.id) ? ensureRoom(id) : null;
            if (!R) return false;
            if (trip) screen.stop(trip);
            bear.u = R.homeU;
            switchTo(R);
            settle();
            return true;
        },
        /** 那一樣東西現在在畫面上的中心（給測試發 PointerEvent 用）。 */
        center(id) {
            const t = cur ? cur.things.get(id) : null;
            if (!t) return null;
            const r = t.node.rect;
            return t.node.toWorld(r.centerX, r.centerY);
        },
        bearCenter() { const r = cur.bearHit.rect; return cur.bearHit.toWorld(r.centerX, r.centerY); },
        /** 照資料點一下，走跟手指同一條路。 */
        tap(id) { tap(id); },
        /** 直接放一個小事件（驗收用）。 */
        playEvent(key) { return playEvent(key); },
        /** 版面檢查：每樣能點的東西的點擊框、小熊的身體、齒輪、箭頭在螢幕上的框（像素）；problems 是空的才對。 */
        layout() {
            if (!cur) return { problems: ['沒有場景'] };
            const W = app.pixi.screen.width, H = app.pixi.screen.height;
            const boxes = {}, problems = [];
            const list = tappable();
            for (const t of list) boxes[t.id] = frameOf(t.node, t.node.rect);
            const bearBox = frameOf(cur.bearHit, cur.bearHit.rect), gear = frameOf(settingsButton, settingsButton.rect);
            const fixed = { '齒輪': gear };
            for (const side of ['left', 'right']) if (arrows[side].active) fixed[side === 'left' ? '左箭頭' : '右箭頭'] = frameOf(arrows[side], arrows[side].rect);
            const hit = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
            const area = a => (a.x1 - a.x0) * (a.y1 - a.y0);
            const inside = (p, a) => p.x > a.x0 && p.x < a.x1 && p.y > a.y0 && p.y < a.y1;
            const mid = a => ({ x: (a.x0 + a.x1) / 2, y: (a.y0 + a.y1) / 2 });
            const k = sceneW > 0 ? (bearBox.x1 - bearBox.x0) / ((cur.rig.bear[2] - cur.rig.bear[0]) * BEAR_BODY[0] * sceneW) : 1;   // 版面單位 → 螢幕像素
            list.forEach((t, i) => {
                const box = boxes[t.id];
                for (const name of Object.keys(fixed)) {
                    // 齒輪不能碰到；箭頭是不能蓋住那樣東西的正中間（箭頭在上面，會先接到）
                    if (name === '齒輪' ? hit(box, fixed[name]) > 0 : inside(mid(box), fixed[name])) problems.push(t.id + ' 撞到' + name);
                }
                if (box.x0 < -1 || box.y0 < -1 || box.x1 > W + 1 || box.y1 > H + 1) problems.push(t.id + ' 超出螢幕');
                for (let j = i + 1; j < list.length; j++) {
                    const other = boxes[list[j].id], shared = hit(box, other);
                    if (shared / Math.min(area(box), area(other)) > 0.25) problems.push(t.id + ' 和 ' + list[j].id + ' 的點擊範圍重疊太多');
                }
                if (!isEntrance(t)) return;
                if (standAt(t) < STAND_MIN || standAt(t) > STAND_MAX) problems.push(t.id + ' 的 stand 落在可以走的範圍外面');
                // 小熊站在這個入口旁邊的時候，身體不能蓋住別的入口的正中間（牠後面的才會被擋；前排的東西在牠前面）
                const shift = (standU(t) - bear.u) * sceneW * k;
                const there = { x0: bearBox.x0 + shift, x1: bearBox.x1 + shift, y0: bearBox.y0, y1: bearBox.y1 };
                for (const other of list) {
                    if (other === t || !isEntrance(other) || other.node.parent !== cur.back) continue;
                    if (inside(mid(boxes[other.id]), there)) problems.push('小熊站在 ' + t.id + ' 旁邊會擋住 ' + other.id);
                }
            });
            // 每次來換人站的位置（在小熊後面那一排的）：小熊站在中間、站在每個入口旁邊的時候，身體不能蓋住它的正中間
            const stops = [['中間', cur.homeU]].concat(list.filter(isEntrance).map(t => [t.id + ' 旁邊', standU(t)]));
            for (const t of list) {
                if (!t.slot || t.node.parent !== cur.back) continue;
                for (const stop of stops) {
                    const shift = (stop[1] - bear.u) * sceneW * k;
                    if (inside(mid(boxes[t.id]), { x0: bearBox.x0 + shift, x1: bearBox.x1 + shift, y0: bearBox.y0, y1: bearBox.y1 })) problems.push('小熊站在' + stop[0] + '會擋住 ' + t.id);
                }
            }
            for (const name of Object.keys(fixed)) if (hit(bearBox, fixed[name]) > 0) problems.push('小熊撞到' + name);
            return { screen: { w: W, h: H }, things: boxes, bear: bearBox, gear, fixed, problems };
        }
    };

    return screen;
}
