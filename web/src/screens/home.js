// 首頁：小熊的客廳（2026-12-14 場景式首頁，第一階段）。整個畫面是一張場景，App 那隻會動的小熊站在裡面。
// 六件家具是六個玩法的入口：點下去家具馬上彈一下、出一聲 → 小熊走過去 → 家具晃一下 → 畫面往它拉近 → 進那個畫面；
// 從那個畫面回首頁，會從同一件家具拉遠出來，小熊就站在它旁邊。門後面是一頁選單（screens/more.js：動動腦、小熊的家、出去玩、工地）。
// 另外幾樣小東西點了只是好玩（窗外變晚上、花開、換一張畫、咕咕鐘、球），不通到別的畫面。
// 每次回到客廳過一下子有一個小事件（小鳥自己跑出來叫、球自己滾一下…），跟小孩做了什麼無關。
//
// 這支裡沒有任何一件家具的名字：東西在哪、多大、誰在前面是工具算的（core/routinerig.js 的 home；python tools/paper-scenes.py home living），
// 點了怎樣寫在 core/homerooms.js。畫面的骨架跟照顧小熊（care.js）一樣：場景照螢幕的高放滿、比 16:9 寬的螢幕兩邊接鏡像、
// 小熊站在位置表的 bear 框裡；每一片的擺法和小動作是照「一天的流程」（routine.js）寫的（那邊的動作綁著它自己的狀態，沒辦法直接拿來用）。
//
// 什麼都不存、不計數：小東西的狀態、上一次是從哪件家具出去的、上一個小事件，都只在記憶體裡。
// 右上角一顆要長按的齒輪給家長進設定（跟以前一樣）。舊的九格首頁在 git 裡（2026-12-14 之前的這支檔）。
import * as ui from '../core/ui.js';
import * as rt from '../core/runtime.js';
import * as assets from '../core/assets.js';
import { AppSettings } from '../core/settings.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary } from '../core/data.js';
import { createMascot, Pose } from '../core/mascot.js';
import { Store } from '../core/store.js';
import { Backup } from '../core/backup.js';
import { RoutineRig } from '../core/routinerig.js';
import { HomeRooms, HomeEvents } from '../core/homerooms.js';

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
const KNOCK_WAIT = 0.22;      // 走到之後、家具晃起來，過多久開始拉近
const HOME_WAIT = 0.6;        // 回到客廳、拉遠完，小熊在家具旁邊站多久才走回中間
const ZOOM_SCALE = 1.8;       // 拉近到幾倍
const ZOOM_IN = 0.4, ZOOM_OUT = 0.45;     // 拉近、拉遠各幾秒
const COVER_FROM = 0.4;       // 拉近到這個比例之後才開始蓋上背景色（拉遠是反過來：前面這一段淡掉）
const OPEN_WAIT = 3, RETURN_WAIT = 1;     // 圖還沒載好最多等幾秒（開機、回來）
const OPEN_FADE = 0.25;
const EVENT_DELAY = [0.8, 1.6];           // 回到客廳之後過多久放小事件
const WIGGLE_DEG = 7;
const ROLL_SPEED = 0.5;       // 球滾：每秒滾場景寬的幾分之幾
const LABEL_SIZE = [170, 50];
const BEAR_SHADOW = [0x8C6A3F, 0.2];      // 小熊腳下那團影子的顏色、多淡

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

export function create(parent, app) {
    const screen = ui.screen('HomeScreen', parent);

    // 第一階段只有一間；之後多了房間，這裡換成「現在在哪一間」
    const roomData = HomeRooms[0];
    const roomId = roomData.id;
    const rig = (RoutineRig.home || {})[roomId] || null;

    // 建立順序就是疊放順序。Camera 那一層只給拉近、拉遠用（改它的縮放和位置）；Room 是 16:9 的場景，裡面的東西都用場景的比例擺
    const stage = ui.stretch(ui.child('Stage', screen));
    const camera = ui.stretch(ui.child('Camera', stage));
    const room = ui.child('Room', camera);
    const bg = ui.stretch(ui.image('Bg', room, null, { maxSize: BG_SIZE }));
    const bgSides = ui.mirroredSides(bg);    // 比 16:9 寬的螢幕（手機）兩邊接鏡像
    const shadows = ui.stretch(ui.child('Shadows', room));
    const bearShadow = ui.circle('BearShadow', shadows, BEAR_SHADOW[0], BEAR_SHADOW[1]);   // 小熊腳下的一小團影子（跟著牠左右走，跳起來的時候留在地上）
    const back = ui.stretch(ui.child('Back', room));       // 在小熊後面的（靠牆的、牆上的）
    // 小熊自己走到家具旁邊，所以這一頁的不能拖（拖走了起點和落點都會亂），位置也不記
    const mascot = createMascot(room, [0.5, 0.5], [0, 0], 190, { draggable: false, maxSize: 1024 });
    screen.mascot = mascot;
    // 小熊的框是整個正方形，頭上留給帽子的空位會蓋住後面的窗和櫃子；所以牠自己不接點擊，另外放一個只有身體那麼大的框
    mascot.setInteractable(false);
    const bearHit = ui.child('BearHit', room);
    const front = ui.stretch(ui.child('Front', room));     // 在小熊前面的（地板上靠近鏡頭的那一排）
    const labels = ui.stretch(ui.child('Labels', room));   // 入口的名稱（「顯示文字」開著才有）
    const fx = ui.stretch(ui.child('Fx', room));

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

    // 蓋在最上面的一層背景色：拉近的後半段蓋上來、拉遠的前半段淡掉（別的畫面底下就是這個顏色，看起來像從同一個顏色裡出來）；
    // 看得見的時候也擋住所有點擊
    const cover = ui.stretch(ui.solid('Cover', screen, AppSettings.backgroundColor, 0));
    ui.bindSettings(cover, () => cover.setColor(AppSettings.backgroundColor));
    function setCover(alpha, block) {
        cover.setGAlpha(alpha);
        cover.setRaycast(!!block);
    }

    // ---------- 狀態（都只在記憶體） ----------

    const things = new Map();
    const missing = [];
    let sceneW = 0, sceneH = 0;
    let phase = 'idle';          // 'idle' | 'opening'（開機等圖）| 'walking' | 'zooming' | 'returning'
    let target = null;           // 小熊正要去的那個入口
    let launched = null;         // { room, id }：上一次是從哪個入口出去的（回來時從那裡拉遠）；從齒輪出去不算
    let trip = null;             // 現在這一趟（走過去、拉近）或回來（拉遠）的協程
    let loaded = false;          // 場景的圖載好了沒
    let ready = Promise.resolve();
    let zoom = 1;
    let focus = null;            // 鏡頭現在對著哪一樣（拉近、拉遠的時候）
    let touched = false;         // 回到客廳之後小孩點過東西了沒（點過就不放這一次的小事件）
    let lastEvent = null, eventCount = 0;
    let taps = 0, plays = 0;
    const bear = { u: 0.5, homeU: 0.5, footV: 0, lift: 0, hop: 0, side: 0 };
    let hopping = null;          // 小熊正在跳的那一小下

    // ---------- 版面：照螢幕的高放滿。比 16:9 窄的（平板）左右裁掉一點，比 16:9 寬的（手機）兩邊接鏡像 ----------

    camera.layoutFn = n => {
        const k = n._h / 900;
        sceneW = 1600 * k;
        sceneH = 900 * k;
        room.anchorMin.x = room.anchorMin.y = room.anchorMax.x = room.anchorMax.y = 0.5;
        room.pivotUV.x = room.pivotUV.y = 0.5;
        room.anchoredPosition.x = room.anchoredPosition.y = 0;
        room.sizeDelta.x = rig ? sceneW : n._w;
        room.sizeDelta.y = rig ? sceneH : n._h;
        bgSides.fit(sceneW, n._w);
        for (const t of things.values()) fit(t);
        // 小熊走到哪是用場景的比例記的；畫面大小變了，位移要重算（正在走的那一趟每一幀自己會放）
        bear.side = rig && rig.bear ? (rig.bear[3] - rig.bear[1]) * sceneH : 0;
        placeBear();
        if (zoom !== 1 && focus) aim(focus, zoom);
    };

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
    }

    function rest(t) {
        pose(t, 1, 1);
        t.body.setRot(0);
        t.body.alpha = 1;
        move(t, 0, 0);
        if (t.shadow) { t.shadow.alpha = 1; t.shadow.setScale(1, 1); }
        t.busy = false;
    }

    /** 這一樣東西圖上的一點（u、v 是圖的比例，左下是 0,0）在 to 那一層的哪裡。 */
    function pointOf(t, u, v, to) {
        const r = t.body.rect;
        return ui.convert(t.body, r.xMin + r.width * u, r.yMin + r.height * v, to);
    }

    /** 換成另一張圖（alt = null 是原本那張）。 */
    function showAlt(t, alt) {
        const entry = alt ? t.piece.alts && t.piece.alts[alt] : t.piece;
        if (!entry) return false;
        t.alt = alt || null;
        t.timer = null;          // 不管是誰換的，排著的「過一下自己換回來」都作廢
        t.art.setImage(artPath(entry.art), ART_SIZE);
        fit(t);
        return true;
    }

    function makeThing(piece, data, layer) {
        const t = { id: piece.id, piece, data, busy: false, alt: null, timer: null, act: null, dx: 0, dy: 0, home: { x: 0, y: 0 }, shadow: null };
        const paths = [];
        if (piece.shadow) {
            t.shadow = ui.image('Shadow_' + piece.id, shadows, null, { maxSize: SHADOW_SIZE });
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
        t.art.setImage(artPath(piece.art), ART_SIZE);
        paths.push([artPath(piece.art), ART_SIZE]);
        for (const alt of Object.values(piece.alts || {})) paths.push([artPath(alt.art), ART_SIZE]);   // 換圖的時候不用等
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

    // ---------- 飛出來的小東西 ----------

    function particle(path, at, o) {
        if (!path) return;
        const node = ui.image('Bit', fx, path, { preserveAspect: true, maxSize: 256 });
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
            const at = pointOf(t, from[0] + (i - (o.stars - 1) / 2) * 0.2, from[1], fx);
            particle(star, at, { size: 44, vx: rt.randomRange(-12, 12), vy: 90, life: 1.1, delay: i * 0.2, spin: 40 });
        }
    }

    // ---------- 動作 ----------
    // 每一個都是協程：(t 被點的那一樣, o 資料)。做完的歸位由 perform／play 統一做。

    const ACTS = {
        *bounce(t, o) {
            const a = o.amount == null ? 1 : o.amount;
            yield* over(0.1, p => pose(t, 1 + 0.06 * a * p, 1 - 0.15 * a * p));
            yield* over(0.14, p => pose(t, mix(1 + 0.06 * a, 1 - 0.04 * a, p), mix(1 - 0.15 * a, 1 + 0.1 * a, p)));
            yield* over(0.2, p => pose(t, mix(1 - 0.04 * a, 1, ease(p)), mix(1 + 0.1 * a, 1, ease(p))));
        },

        *wiggle(t) {
            yield* over(0.6, p => t.body.setRot(WIGGLE_DEG * Math.sin(p * 3 * Math.PI * 2) * (1 - p)));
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
        *roll(t, o) {
            const p0 = t.piece, reach = o.reach == null ? 1 : o.reach;
            const side = p0.u >= bear.u ? 1 : -1;
            const dx = (bear.u + side * (p0.w * 0.5 + 0.02) - p0.u) * sceneW * reach;
            const dy = (bear.footV - 0.045 - p0.v) * sceneH * reach;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 4) { yield* ACTS.bounce(t, o); return; }
            const seconds = rt.clamp(dist / (ROLL_SPEED * sceneW), 0.3, 0.8);
            const turn = -dx / (Math.PI * p0.w * sceneW) * 360;    // 滾多遠就轉多少（往右滾＝順時針）
            const far = 1 - 0.1 * reach;                            // 往裡面滾，看起來小一點
            const go = (a, b) => over(seconds, p => {
                const k = mix(a, b, ease(p));
                move(t, dx * k, dy * k);
                t.body.setRot(turn * k);
                pose(t, mix(1, far, k));
            });
            yield* go(0, 1);
            if (!o.quiet && phase === 'idle') cheer(0.9, true);
            yield 0.3;
            yield* go(1, 0);
        }
    };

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

    /** 讓一樣東西照資料做一次（聲音、星星、動作）。正在動就不做，回 false。 */
    function perform(t, o) {
        if (t.busy) return false;
        plays++;
        t.busy = true;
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

    // ---------- 小熊：站在哪、走過去 ----------

    function placeBear() {
        if (!rig || !rig.bear) return;
        mascot.setPos((bear.u - bear.homeU) * sceneW, (bear.lift + bear.hop) * bear.side);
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

    /** 小熊走到這件家具旁邊站的地方（場景的比例）。 */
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
            placeBear();
        });
        bear.lift = 0;
        placeBear();
        return true;
    }

    // ---------- 鏡頭：往一件家具拉近、拉遠 ----------

    /** 鏡頭對著 t 放大 s 倍（t 的中心留在原地不動）。 */
    function aim(t, s) {
        focus = t;
        zoom = s;
        const x = (t.piece.u - 0.5) * sceneW, y = (t.piece.v + t.piece.h / 2 - 0.5) * sceneH;
        camera.setScale(s);
        camera.setPos(-x * (s - 1), -y * (s - 1));
    }

    function resetCamera() {
        focus = null;
        zoom = 1;
        camera.setScale(1);
        camera.setPos(0, 0);
    }

    // ---------- 入口：進去、回來 ----------

    function enter(t) {
        if (phase !== 'idle' && phase !== 'walking') return;     // 已經在拉近、拉遠、還在等圖：不理
        if (target === t) return;                                // 同一個入口連點
        VoiceService.playTap();
        play(t, 'bounce');
        // 那個畫面還沒做好：家具彈一下就好，不要讓小孩覺得按了沒反應
        if (!app.has(t.data.go)) return;
        // 走到一半點了別的入口：換目標，從現在站的地方走過去（最後點的算數）
        if (trip) screen.stop(trip);
        target = t;
        phase = 'walking';
        trip = screen.start(function* () {
            const walked = yield* walkTo(standU(t));
            if (!walked) yield 0.18;                             // 本來就站在旁邊：等剛剛那一下彈完
            sounds(t.data.sfx);
            play(t, 'wiggle');
            cheer(0.8, false);
            yield KNOCK_WAIT;
            phase = 'zooming';
            setCover(0, true);                                   // 從這裡開始什麼都點不到
            yield* over(ZOOM_IN, p => {
                aim(t, mix(1, ZOOM_SCALE, ease(p)));
                cover.setGAlpha(rt.clamp01((p - COVER_FROM) / (1 - COVER_FROM)));
            });
            launched = { room: roomId, id: t.id };
            target = null;
            // 一定要是最後一行：切畫面會把首頁關掉（onDisable 把鏡頭歸位），後面不能再碰畫面
            app.show(t.data.go, t.data.arg);
        });
    }

    /** 回到客廳：圖載好了（最多等 wait 秒）才把蓋著的那一層拿掉；from 有給就從那件家具拉遠。 */
    function arrive(from, wait) {
        phase = from ? 'returning' : 'opening';
        setCover(1, true);
        if (from) {
            bear.u = standU(from);
            bear.lift = 0;
            placeBear();
            aim(from, ZOOM_SCALE);
        }
        trip = screen.start(function* () {
            if (!loaded) yield Promise.race([ready, sleep(wait)]);
            if (from) {
                yield* over(ZOOM_OUT, p => {
                    aim(from, mix(ZOOM_SCALE, 1, ease(p)));
                    cover.setGAlpha(1 - rt.clamp01(p / (1 - COVER_FROM)));
                });
            } else {
                yield* over(OPEN_FADE, p => cover.setGAlpha(1 - p));
            }
            settle();
        });
    }

    /** 站定了：鏡頭歸位、可以點了，過一下子放一個小事件。 */
    function settle() {
        resetCamera();
        setCover(0, false);
        phase = 'idle';
        target = null;
        launched = null;
        touched = false;
        // 小熊站在家具旁邊會擋到後面的東西（站在門邊就蓋住衣櫃），所以過一下自己走回中間；這時候點了入口，牠就從半路改走過去
        trip = screen.start(function* () {
            if (Math.abs(bear.u - bear.homeU) >= AT_SPOT) yield HOME_WAIT;
            yield* walkTo(bear.homeU);      // 已經在旁邊的話只是對齊，不走
            trip = null;
        });
        screen.start(function* () {
            yield rt.randomRange(EVENT_DELAY[0], EVENT_DELAY[1]);
            if (touched || phase !== 'idle') return;
            const usable = (roomData.events || []).filter(key => key !== lastEvent && canPlayEvent(key));
            if (usable.length) playEvent(usable[rt.randomInt(0, usable.length)]);
        });
    }

    // ---------- 回到客廳的小事件 ----------

    function canPlayEvent(key) {
        const e = HomeEvents[key];
        if (!e) return false;
        if (e.bear) return true;
        const t = things.get(e.thing);
        return !!t && !t.busy && !t.data.still;
    }

    function playEvent(key) {
        const e = HomeEvents[key];
        if (!canPlayEvent(key)) return false;
        if (e.bear === 'wave') {
            mascot.wave('r', 2);
            mascot.react(Pose.Happy, 1, false);
        } else {
            const t = things.get(e.thing);
            perform(t, e.only ? e : Object.assign({}, t.data, e));
        }
        lastEvent = key;
        eventCount++;
        return true;
    }

    // ---------- 點 ----------

    function tap(id) {
        const t = things.get(id);
        if (!t) return;
        taps++;
        touched = true;
        if (t.data.still) return;        // 佈景（節點本來就沒有人聽；這裡擋的是驗收用的 tap(id)）
        if (t.data.go) { enter(t); return; }
        if (phase === 'zooming' || phase === 'returning' || phase === 'opening') return;
        perform(t, t.data);
    }

    const bearAtHome = () => phase === 'idle' && Math.abs(bear.u - bear.homeU) < AT_SPOT;
    // 點小熊：開心一下；站在中間的時候還會跳一小下。牠不管站在哪都自己接這一下——
    // 站在家具旁邊、正在走的時候，點牠不能變成點到牠後面的家具（小孩伸手摸會動的小熊，結果跑進別的畫面）
    bearHit.onDown(() => {
        touched = true;
        if (phase === 'zooming' || phase === 'returning' || phase === 'opening') return;
        VoiceService.playTap();
        cheer(0.8, bearAtHome());
    });
    screen.onUpdate(() => {
        bearHit.setPos(mascot.posX, mascot.posY);
        bearShadow.setPos(mascot.posX, 0);
    });

    // ---------- 蓋房間 ----------

    /** 入口的名稱：一條白底的字，放在家具圖上（預設底部中間）。 */
    function sceneLabel(t) {
        const at = t.data.labelAt || [0.5, 0.08], p = t.piece;
        const u = p.u + (at[0] - 0.5) * p.w, v = p.v + at[1] * p.h;
        const strip = ui.rounded('Label_' + t.id, labels, C.Frame, 0.88, 22);
        ui.place(strip, [u, v], [u, v], [0, 0], LABEL_SIZE);
        const text = ui.text('Text', strip, '', 30, C.Ink, { bestFit: [14, 30] });
        ui.inset(text, 8);
        ui.localize(text, t.data.label);
    }

    function buildRoom() {
        const b = rig.bear;
        ui.anchor(mascot, [b[0], b[1]], [b[2], b[3]]);
        const bw = b[2] - b[0], bh = b[3] - b[1];
        ui.anchor(bearHit, [b[0] + bw * (1 - BEAR_BODY[0]) / 2, b[1] + bh * (1 - BEAR_BODY[1]) / 2],
            [b[2] - bw * (1 - BEAR_BODY[0]) / 2, b[3] - bh * (1 - BEAR_BODY[1]) / 2]);
        bear.homeU = bear.u = (b[0] + b[2]) / 2;
        bear.footV = b[1] + bh * BEAR_FEET;
        ui.anchor(bearShadow, [bear.homeU - bw * 0.2, bear.footV - bh * 0.028], [bear.homeU + bw * 0.2, bear.footV + bh * 0.028]);

        const paths = [[artPath(rig.bg), BG_SIZE]];
        bgSides.set(artPath(rig.bg), BG_SIZE);
        // 場景蓋住整個螢幕：後面那層會動的背景看不到了，點擊也不要漏下去
        bg.setRaycast(true);

        const pieces = rig.pieces.slice().sort((a, b2) => a.order - b2.order);
        for (const id of Object.keys(roomData.things)) {
            if (!pieces.some(p => p.id === id)) missing.push(id + '（位置表裡沒有）');
        }
        for (const piece of pieces) {
            if (!roomData.things[piece.id]) missing.push(piece.id + '（沒寫點了怎樣）');
            // 底邊比小熊的腳高的＝在牠後面（靠牆的、牆上的），其餘在牠前面
            const made = makeThing(piece, roomData.things[piece.id] || {}, piece.v >= bear.footV ? back : front);
            things.set(piece.id, made.t);
            paths.push(...made.paths);
            if (made.t.data.go && made.t.data.label) sceneLabel(made.t);
        }
        if (missing.length) console.warn('[BabyApp] 首頁場景的資料和位置表對不上：' + missing.join('、'));
        // 客廳的圖一直留著（不跟別的圖一起被丟掉）：每次回首頁都要馬上有圖才能拉遠。背景一張 2048，其他都很小
        ready = assets.preload(paths).then(() => { loaded = true; });
    }

    /** 位置表不見了（不該發生：圖和位置表是跟程式一起的）：不要整頁壞掉，留小熊、齒輪和一顆通到選單的鈕。 */
    function buildFallback() {
        console.warn('[BabyApp] 首頁的場景不見了（core/routinerig.js 沒有 home），先用一顆按鈕頂著');
        ui.place(mascot, [0.5, 0.5], [0.5, 0.5], [-220, 0], [360, 360]);
        ui.place(bearHit, [0.5, 0.5], [0.5, 0.5], [-220, 0], [0, 0]);
        bearShadow.setActive(false);
        const door = ui.roundButton('MoreButton', screen, 'arrow', C.Mint, [0.5, 0.5], [220, 0], 260);
        door.onTap(() => { VoiceService.playTap(); app.show('more'); });
        loaded = true;
    }

    if (rig && rig.bear) buildRoom();
    else buildFallback();
    ui.bindSettings(room, () => labels.setActive(AppSettings.showLabels));

    // ---------- 進出這個畫面 ----------

    screen.onEnable(() => {
        if (!rig) return;
        // 版面要先排好：下面要用場景的大小擺小熊和鏡頭
        ui.flushLayout();
        const from = launched && launched.room === roomId ? things.get(launched.id) : null;
        if (from) arrive(from, RETURN_WAIT);
        else if (!loaded) arrive(null, OPEN_WAIT);
        else {
            // 從設定回來、?show= 跳走再回來：小熊站回原位，不拉遠
            bear.u = bear.homeU;
            bear.lift = 0;
            placeBear();
            settle();
        }
    });

    screen.onDisable(() => {
        screen.stopAll();
        trip = null;
        hopping = null;
        bear.lift = bear.hop = 0;
        target = null;
        phase = 'idle';
        resetCamera();
        setCover(0, false);
        // 做到一半的東西歸位；「過一下自己換回來」的（咕咕鐘的小鳥）直接換回來——計時跟著畫面一起停了
        for (const t of things.values()) {
            if (t.act) t.node.stop(t.act);
            t.act = null;
            const pending = t.timer;
            rest(t);
            if (pending) showAlt(t, null);
        }
        for (const node of fx.nodes) node.remove();
        // launched 不清：回來的時候要知道從哪件家具拉遠
    });

    // 第一次進設定先看一次給大人的說明（看過就記在這台裝置，之後從設定頁右上的「？」再看）。
    // 在這裡決定、不在設定頁的 onEnable 裡切：畫面打開到一半再切畫面，剩下的 onEnable 會掛在已經關掉的畫面上
    settingsButton.onTriggered(() => {
        launched = null;     // 從齒輪出去的，回來不拉遠
        app.show(app.has('help') && !AppSettings.helpSeen ? 'help' : 'settings');
    });

    // ---------- 給 ?debug 看的：__babyapp.app.screens.home.room ----------

    const frameOf = (node, r) => {
        const a = node.toWorld(r.xMin, r.yMin), b = node.toWorld(r.xMax, r.yMax);
        return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
    };
    const tappable = () => [...things.values()].filter(t => !t.data.still);

    screen.room = {
        roomId,
        get things() { return [...things.keys()]; },
        get entrances() {
            const out = {};
            for (const t of things.values()) if (t.data.go) out[t.id] = t.data.go;
            return out;
        },
        get toys() { return tappable().filter(t => !t.data.go).map(t => t.id); },
        get still() { return [...things.values()].filter(t => t.data.still).map(t => t.id); },
        get missing() { return missing.slice(); },
        get alts() {
            const out = {};
            for (const t of things.values()) if (t.alt) out[t.id] = t.alt;
            return out;
        },
        get busy() { return [...things.values()].filter(t => t.busy).map(t => t.id); },
        get phase() { return phase; },
        get target() { return target ? target.id : null; },
        get launched() { return launched ? launched.id : null; },
        get loaded() { return loaded; },
        get bear() {
            const stops = {};
            for (const t of things.values()) if (t.data.go) stops[t.id] = +standU(t).toFixed(4);
            return { u: +bear.u.toFixed(4), homeU: +bear.homeU.toFixed(4), footV: +bear.footV.toFixed(4), atHome: bearAtHome(), stops };
        },
        get camera() { return { scale: zoom, cover: cover.gAlpha, blocking: cover.raycast }; },
        get event() { return lastEvent; },
        get events() { return eventCount; },
        get labels() { return labels.active ? labels.nodes.length : 0; },
        get taps() { return taps; },
        get plays() { return plays; },
        /** 那一樣東西現在在畫面上的中心（給測試發 PointerEvent 用）。 */
        center(id) {
            const t = things.get(id);
            if (!t) return null;
            const r = t.node.rect;
            return t.node.toWorld(r.centerX, r.centerY);
        },
        bearCenter() { const r = bearHit.rect; return bearHit.toWorld(r.centerX, r.centerY); },
        /** 照資料點一下，走跟手指同一條路。 */
        tap(id) { tap(id); },
        /** 直接放一個小事件（驗收用）。 */
        playEvent(key) { return playEvent(key); },
        /** 版面檢查：每樣能點的東西的點擊框、小熊的身體、齒輪在螢幕上的框（像素）；problems 是空的才對。 */
        layout() {
            const W = app.pixi.screen.width, H = app.pixi.screen.height;
            const boxes = {}, problems = [];
            const list = tappable();
            for (const t of list) boxes[t.id] = frameOf(t.node, t.node.rect);
            const bearBox = frameOf(bearHit, bearHit.rect), gear = frameOf(settingsButton, settingsButton.rect);
            const hit = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
            const area = a => (a.x1 - a.x0) * (a.y1 - a.y0);
            list.forEach((t, i) => {
                const box = boxes[t.id];
                if (hit(box, gear) > 0) problems.push(t.id + ' 撞到齒輪');
                if (box.x0 < -1 || box.y0 < -1 || box.x1 > W + 1 || box.y1 > H + 1) problems.push(t.id + ' 超出螢幕');
                for (let j = i + 1; j < list.length; j++) {
                    const other = boxes[list[j].id], shared = hit(box, other);
                    if (shared / Math.min(area(box), area(other)) > 0.25) problems.push(t.id + ' 和 ' + list[j].id + ' 的點擊範圍重疊太多');
                }
                if (t.data.go && (standAt(t) < STAND_MIN || standAt(t) > STAND_MAX)) problems.push(t.id + ' 的 stand 落在可以走的範圍外面');
            });
            if (hit(bearBox, gear) > 0) problems.push('小熊撞到齒輪');
            return { screen: { w: W, h: H }, things: boxes, bear: bearBox, gear, problems };
        }
    };

    return screen;
}
