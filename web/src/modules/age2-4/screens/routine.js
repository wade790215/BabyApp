// 互動情境：一串地點照順序走（右下、左下兩顆箭頭換地點），每個地點是一張鋪滿畫面的剪紙場景，
// 裡面幾樣東西可以點：點了動一下、出個聲音，有幾樣紙小熊會說一句。純沙盒：沒有目標、沒有對錯、
// 不計數、不催、什麼都不存；箭頭一進來就在，最後一個地點再按「下一個」回到第一個。
//
// 這支檔裡沒有任何情境、地點、東西的名字。點了怎樣寫在 modules/age2-4/routines.js；東西在哪、多大、誰在前面是
// 工具算的（modules/age2-4/routinerig.js，python tools/paper-scenes.py 產生）。app.show('routine', 情境的 id)。
//
// 一個地點怎麼疊：背景一張（地面和不能點的東西）→ 每樣東西的影子 → 光暈 → 每樣東西（照前後順序）→ 飛出來的小東西 → 暗幕。
// 場景是 16:9 的，鋪滿畫面、多的裁掉（4:3 的平板裁左右兩邊）；可以點的東西都擺在裁不到的範圍裡（工具檢查過）。
// 這一頁沒有 App 那隻小熊：講話的是場景裡的紙小熊（情境的 talker），台詞響的時候牠的身體跟著聲音一伸一縮。
//
// 同時亂點的規則：同一樣東西動作還沒做完再點不理它；別的照常。台詞和動物叫聲走語音軌，
// 正在講話時點到有台詞的東西只做動作和音效、不念（不互相打斷）；有步驟的東西只有那一句真的念了才往下一步。
//
// 「這個位置每次站不同的人」（2026-12-13）：位置表的一筆可以帶 cast: { 誰: { art, u, v, w, h } }——每次進那個地點，
// 從這幾個裡面隨機挑一個站進去（同一個地點不重複、盡量不跟這個位置上一次一樣；上一次是誰只記在記憶體，什麼都不存）。
// 挑中的是誰記在那樣東西的 who，資料的 lead 裡寫 {who} 就會換成它（先念那個人的名字、再念 line 那一句）。
//
// 佈景（2026-12-13）：資料寫 still: true 的東西照樣站在場景上，但不接點擊（點它等於點到後面的東西或背景）、不彈、不出聲——
// 一個地點能點的東西太多會把注意力拉走，所以純裝飾的降成佈景；別的東西的動作照樣可以帶到它（with、target、then）。
// 骨架（2026-12-24）：位置表那一筆有 doll 而且那一隻的零件圖在，就用會動的那一隻（core/doll.js：手腳耳朵尾巴各自動、會眨眼、講話動嘴），
// 沒有就照舊用整張圖。有骨架的東西，下面的動作照樣移動整隻，但是「整張圖搖、壓扁」的幅度收小（soft），搖的部分交給關節。
//
// 過一下才換的 toggle（資料的 wait／back，2026-12-13）：計時掛在那樣東西自己的節點上，換地點、離開畫面跟著一起停；
// 時間到了如果小熊正在講話，先等牠講完（最多多等 FLIP_PATIENCE 秒），換過去的那一句才聽得到。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, Prompts } from '../../../core/data.js';
import { Routines } from '../routines.js';
import { RoutineRig } from '../routinerig.js';
import { AppSettings } from '../../../core/settings.js';
import { castPiece, leadKeys, planCast as pickCast } from '../../../core/cast.js';
import { canDoll, createDoll, dollImage } from '../../../core/doll.js';
import { makeBend } from '../../../core/bend.js';
import { DollRig } from '../dollrig.js';

// 都是起始值，等使用者和小孩看過再調
const MIN_HIT = 160;          // 點得到的範圍最少這麼大（版面單位；圖比較小的往外補）
const BG_SIZE = 2048, ART_SIZE = 1024, SHADOW_SIZE = 512;
const SWAP_FOLD = 0.22;       // 換地點：舊的東西摺下去
const SWAP_FADE = 0.3;        //         新背景淡進來
const SWAP_RISE = 0.26;       //         新的東西一片片立起來（每片）
const SWAP_STAGGER = 0.05;    //         一片接一片隔多久
const QUIET = { speed: 0.6, pitch: 0.85, gain: 0.5 };   // 安靜的地點：動作幾倍速、音高、音量
const DIM_COLOR = 0x1B2748, DIM_ALPHA = 0.45, DIM_TIME = 0.8;
const TALK_STRETCH = 0.05;    // 紙小熊講話時身體最多拉高多少
const TALK_STRETCH_DOLL = 0.015;   // 有骨架的會動嘴，身體只要一點點
const SOFT = { bounce: 0.4, lean: 0.5, wave: 0, wiggle: 0.25 };   // 有骨架的：整張圖搖、壓扁剩幾成
const FACE_MIN = 1.2;         // 換臉至少維持幾秒（語音關掉的時候也看得到）
const STACK_RESET = 1.5;      // 積木倒了之後幾秒回到原本那一堆
const WAVE_SECONDS = 1.15;     // 有骨架的揮手揮幾秒
const HOP = 0.25, LEAN_DEG = 10, LEAN_SHIFT = 0.15, WAVE_DEG = 6, WIGGLE_DEG = 8;
const SAND = 0xE3C98C;
const FLIP_PATIENCE = 3;      // 過一下才換的 toggle：時間到了小熊還在講話，最多再等幾秒
const GLOW_COLOR = 0xFFE9A0, GLOW_ALPHA = 0.5, GLOW_TIME = 1.6, GLOW_SIZE = 1.7;   // 光暈：顏色、最亮多亮、亮多久、是那樣東西的幾倍大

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

export function create(parent, app) {
    const screen = ui.screen('RoutineScreen', parent);

    // 建立順序就是疊放順序
    const stage = ui.stretch(ui.child('Stage', screen));
    const scene = ui.child('Scene', stage);
    const bg = ui.stretch(ui.image('Bg', scene, null, { maxSize: BG_SIZE }));
    const nextBg = ui.stretch(ui.image('NextBg', scene, null, { maxSize: BG_SIZE }));
    const shadows = ui.stretch(ui.child('Shadows', scene));
    const glows = ui.stretch(ui.child('Glows', scene));
    const layer = ui.stretch(ui.child('Things', scene));
    const fx = ui.stretch(ui.child('Fx', scene));
    const dim = ui.stretch(ui.solid('Dim', scene, DIM_COLOR, 0));
    nextBg.alpha = 0;
    const bgSides = ui.mirroredSides(bg), nextBgSides = ui.mirroredSides(nextBg);   // 比 16:9 寬的螢幕（手機）兩邊接鏡像

    const previous = ui.roundButtonBase('PreviousButton', screen, ui.Colors.Mint, [0, 0], [110, 110], 160);
    ui.addIcon(previous.button, 'arrow', 0.45).setRot(180);
    const next = ui.roundButtonBase('NextButton', screen, ui.Colors.Mint, [1, 0], [-110, 110], 160);
    ui.addIcon(next.button, 'arrow', 0.45);
    // 家＝回「出去玩」那一頁；再長按一次才是首頁
    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());   // 回到家裡（或街上）出發的那個地方：首頁記得是從哪一樣東西進來的

    let routine = null, places = [], skipped = [], missing = [];
    let place = null, rig = null, placeIndex = 0;
    let lastId = null, pendingId = null;
    let things = new Map();
    let transitioning = false;
    let dimOn = false;
    let talking = false;         // 現在語音軌上是不是紙小熊的台詞
    let face = null;             // { thing, until }：換了臉、等念完要換回來的
    let plays = 0, taps = 0, lastLine = null, lastSound = null, lastScript = null;
    // 每個位置這次站誰：castPlan 是「下一次進那個地點要用的」（先挑好，圖和語音才能先載）、castLast 是上一次站的、castForced 是驗收指定的。
    // 鑰匙是「情境/地點」，裡面是 { 位置: 誰 }。都只在記憶體，離開 App 就沒了。
    const castPlan = {}, castLast = {}, castForced = {};
    let sceneW = 0, sceneH = 0;

    // ---------- 版面：照螢幕的高放滿。比 16:9 窄的（平板）左右裁掉一點，比 16:9 寬的（手機）兩邊接鏡像 ----------

    stage.layoutFn = n => {
        const k = n._h / 900;
        sceneW = 1600 * k;
        sceneH = 900 * k;
        scene.anchorMin.x = scene.anchorMin.y = scene.anchorMax.x = scene.anchorMax.y = 0.5;
        scene.pivotUV.x = scene.pivotUV.y = 0.5;
        scene.anchoredPosition.x = scene.anchoredPosition.y = 0;
        scene.sizeDelta.x = sceneW;
        scene.sizeDelta.y = sceneH;
        bgSides.fit(sceneW, n._w);
        nextBgSides.fit(sceneW, n._w);
        dim.sizeDelta.x = Math.max(0, n._w - sceneW) + 4;   // 關燈那一層要蓋到兩邊的鏡像
        for (const t of things.values()) fit(t);
    };

    const span = r => [r.u - r.w / 2, r.v, r.u + r.w / 2, r.v + r.h];   // 位置表的一筆 → [左, 下, 右, 上]（場景的比例）

    /** 這一樣東西的點擊範圍（圖太小就往外補）和它的圖現在該在哪（換了圖大小會變）。 */
    function fit(t) {
        if (sceneW <= 0) return;
        const p = t.piece, now = t.alt ? p.alts[t.alt] : p;
        const padX = Math.max(0, (MIN_HIT - p.w * sceneW) / 2), padY = Math.max(0, MIN_HIT - p.h * sceneH);
        t.node.setOffsets(-padX, 0, padX, padY);
        const a = span(p), b = span(now);
        t.body.setOffsets((b[0] - a[0]) * sceneW + padX, (b[1] - a[1]) * sceneH, (b[2] - a[2]) * sceneW - padX, (b[3] - a[3]) * sceneH - padY);
        if (t.lively) t.doll.place((now.doll.u - b[0]) * sceneW, (now.doll.v - b[1]) * sceneH, now.doll.k * sceneW);
        t.home = { x: t.body.posX, y: t.body.posY };
        if (t.dx || t.dy) t.body.setPos(t.home.x + t.dx, t.home.y + t.dy);
    }

    // ---------- 一樣東西 ----------

    const artPath = name => assets.art('routines', name);
    const pose = (t, sx, sy = sx) => t.body.setScale(sx, sy);

    /** 把圖移開原位（版面單位）。影子跟著左右走，上下只跟 ground（跳起來的時候影子留在地上）。 */
    function move(t, dx, dy, ground = 0) {
        t.dx = dx;
        t.dy = dy;
        t.body.setPos(t.home.x + dx, t.home.y + dy);
        if (t.shadow) t.shadow.setPos(dx, ground);
        if (t.lively) t.doll.anchor(dx, dy);
    }

    /** 立著的紙卡在畫面上是壓扁的；要轉的東西先還原成正的再轉，轉完再壓回去。 */
    function flatten(t, on) {
        const tilt = (rig && rig.tilt) || 1;
        t.flat.setScale(1, on ? tilt : 1);
        t.turn.setScale(1, on ? 1 / tilt : 1);
        if (!on) t.turn.setRot(0);
    }

    function rest(t) {
        pose(t, 1, 1);
        t.body.setRot(0);
        if (t.bend) t.bend.push = 0;
        t.body.alpha = 1;
        move(t, 0, 0);
        flatten(t, false);
        if (t.shadow) { t.shadow.alpha = 1; t.shadow.setScale(1, 1); }
        t.busy = false;
    }

    /** 這一樣東西圖上的一點（u、v 是圖的比例，左下是 0,0）在 to 那一層的哪裡。 */
    function pointOf(t, u, v, to) {
        const r = t.body.rect;
        return ui.convert(t.body, r.xMin + r.width * u, r.yMin + r.height * v, to);
    }

    /** 這一樣東西現在用哪張圖：有骨架的用會動的那一隻，沒有的用整張圖。回圖載好的 Promise。 */
    function paint(t, entry) {
        const on = canDoll(DollRig, entry.doll);
        if (on && !t.doll) t.doll = createDoll(t.turn, DollRig, { tilt: t.table.tilt, tone: t.table.tone });
        t.lively = on;
        const ready = on || t.doll ? t.doll.show(on ? entry.doll : null) : null;
        if (on && t.quiet) t.doll.speed = QUIET.speed;
        return Promise.all([ready, t.art.setImage(on ? null : artPath(entry.art), ART_SIZE)]);
    }

    /** 有骨架的東西做這個動作時，整張圖還搖幾成（沒有骨架的照舊是 1）。有東西固定在地上的（鞦韆的架子、小鳥腳下的地）整張圖都不轉。 */
    const soft = (t, act) => (!t.lively ? 1 : t.doll.rooted && act !== 'bounce' ? 0 : SOFT[act] == null ? 1 : SOFT[act]);

    /** 關節的動作（沒有骨架就不做）。to：對著哪一樣東西做（抱抱要知道對方在哪一邊）。 */
    function act2(t, name, seconds, to) {
        if (!t || !t.lively) return;
        t.doll.play(name, seconds, { dir: to ? Math.sign(to.piece.u - t.piece.u) || 1 : 1 });
    }

    /** 換成另一張圖（alt = null 是原本那張）。speak：換過去時有台詞就說。 */
    function showAlt(t, alt, speak) {
        const entry = alt ? t.piece.alts && t.piece.alts[alt] : t.piece;
        if (!entry) return false;
        t.alt = alt || null;
        t.timer = null;          // 不管是誰換的，排著的「過一下才換」都作廢（過完馬路燈被換回紅的，就不用再自己變一次）
        paint(t, entry);
        if (t.bend) t.bend.show(entry, artPath(entry.art));
        fit(t);
        const line = speak && t.data.lines && t.data.lines[alt || 'off'];
        if (line) voice({ line }, t);
        return true;
    }

    /** 先載好：有骨架的載零件圖（同一隻的每個樣子是同一張），沒有的載整張圖。 */
    const preloadArt = (entry, table) => (canDoll(DollRig, entry.doll) ? assets.texture(...dollImage(DollRig, entry.doll, table.tone)) : assets.texture(artPath(entry.art), ART_SIZE));

    /** who：這個位置這次站誰（位置表那一筆有 cast 才有）。站進來的人用自己的圖和框，其他（前後順序、影子）照那個位置的。 */
    function makeThing(slot, data, who, table, quiet) {
        const piece = castPiece(slot, who);
        const t = { id: piece.id, piece, data, who: piece === slot ? null : who, busy: false, step: 0, alt: null, toy: null, timer: null, hold: 0, dx: 0, dy: 0, home: { x: 0, y: 0 }, shadow: null,
            doll: null, lively: false, table, quiet };
        const loads = [];
        if (piece.shadow) {
            t.shadow = ui.image('Shadow_' + piece.id, shadows, null, { maxSize: SHADOW_SIZE });
            const s = span(piece.shadow);
            ui.anchor(t.shadow, [s[0], s[1]], [s[2], s[3]]);
            loads.push(t.shadow.setImage(artPath(piece.shadow.art), SHADOW_SIZE));
        }
        t.node = ui.child('Thing_' + piece.id, layer);
        const r = span(piece);
        t.node.setAnchors(r[0], r[1], r[2], r[3]);
        t.body = ui.child('Body', t.node);
        t.body.setAnchors(0, 0, 1, 1);
        t.body.setPivot(0.5, data.pivot === 'center' ? 0.5 : 0);
        t.flat = ui.stretch(ui.child('Flat', t.body));
        t.turn = ui.stretch(ui.child('Turn', t.flat));
        t.art = ui.stretch(ui.image('Art', t.turn, null, { maxSize: ART_SIZE }));
        loads.push(paint(t, piece));
        t.bend = t.lively ? null : makeBend(t.art, piece, data.bend, artPath(piece.art), ART_SIZE);        // 樹：底不動、越上面彎越多（core/bend.js）
        if (t.bend) loads.push(t.bend.loaded);
        t.phase = piece.u * 37;                                                           // 每一樣錯開，不要同一個節拍
        for (const alt of Object.values(piece.alts || {})) loads.push(preloadArt(alt, table));   // 換圖的時候不用等
        fit(t);
        if (!data.still) t.node.onDown(e => tap(t.id, e.global));     // 佈景不接點擊：節點沒有人聽，手指會點到後面的東西
        return { t, loads };
    }

    // ---------- 聲音 ----------

    const tone = o => (((place && place.quiet) || (o && o.quiet)) ? QUIET : { speed: 1, pitch: 1, gain: 1 });

    function sounds(list, c) {
        for (const [name, rate = 1, delay = 0] of list || []) {
            if (delay <= 0) { VoiceService.playEffect(name, rate * c.pitch, c.gain); continue; }
            screen.start(function* () {
                yield delay / c.speed;
                VoiceService.playEffect(name, rate * c.pitch, c.gain);
            });
        }
    }

    /** 那張卡的叫聲（沒有就 null）。 */
    function cardSound(cardId) {
        for (const deck of DeckLibrary.all) {
            const card = deck.cards.find(c => c && c.id === cardId);
            if (card) return deck.soundFor(card);
        }
        return null;
    }

    /** 資料的 lead（念在 line／say 前面的台詞，一個或幾個完整的名字）；{who} 換成那個位置這次站的人。寫了 {who} 但那樣東西沒有 who＝整串不念。 */
    // （leadKeys 在 core/cast.js，跟首頁共用）

    /** 說一句（lead 接 line／say）或出叫聲（card）；t 是被點的那一樣（lead 的 {who} 看它）。全部在同一串裡念。正在講話就不說，回 false；沒有東西要說也回 true。 */
    function voice(o, t) {
        const key = o.line ? 'routine_' + routine.id + '_' + o.line : (o.say || null);
        const lead = leadKeys(o, t && t.who);
        const sound = o.card ? cardSound(o.card) : null;
        if (!key && !sound && lead.length === 0) return true;
        if (VoiceService.isSpeaking) return false;
        VoiceService.playSequence(VoiceService.sound(sound), ...lead.map(Prompts.named), key ? Prompts.named(key) : null);
        if (sound) lastSound = sound;
        if (key) lastLine = key;
        if (key || lead.length) { lastScript = [...lead, key].filter(Boolean); talking = true; }
        return true;
    }

    // ---------- 飛出來的小東西 ----------

    /** 從 at（Fx 那一層的座標）冒出一個小東西，飛一下就淡掉。o：size、vx、vy、gravity、life、delay、spin、tint。 */
    function particle(path, at, o) {
        if (!path) return;
        const node = ui.image('Bit', fx, path, { preserveAspect: true, maxSize: 256, tint: o.tint });
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [at.x, at.y], [o.size, o.size]);
        node.alpha = 0;
        node.start(function* () {
            if (o.delay) yield o.delay;
            let x = at.x, y = at.y, vx = o.vx || 0, vy = o.vy || 0, e = 0;
            while (e < o.life) {
                const dt = rt.time.dt;
                e += dt;
                vy -= (o.gravity || 0) * dt;
                x += vx * dt;
                y += vy * dt;
                node.setPos(x, y);
                if (o.spin) node.setRot(o.spin * e);
                node.alpha = Math.min(1, (o.life - e) / (o.life * 0.4));
                yield;
            }
            node.remove();
        });
    }

    /** 往上慢慢飄幾顆星星（資料的 stars；from 是從圖的哪裡，預設頭頂）。 */
    function floatStars(t, o, c) {
        const from = o.from || [0.5, 1], star = assets.art('ambient', 'ambient_star');
        for (let i = 0; i < o.stars; i++) {
            const at = pointOf(t, from[0] + (i - (o.stars - 1) / 2) * 0.16, from[1], fx);
            particle(star, at, { size: 44, vx: rt.randomRange(-12, 12), vy: 90 * c.speed, life: 1.1 / c.speed, delay: i * 0.22 / c.speed, spin: 40 });
        }
    }

    /**
     * 冒出幾個小東西（資料的 bits：{ art: '資料夾/檔名', n, from, size, vx, vy, gravity, spin, life, tint }）。
     * 圖的名字只寫在資料裡，這裡不認得任何一種。vx 是左右散開多少、vy 是往上的速度（往下掉就給負的或用 gravity）。
     */
    function scatter(t, o, c) {
        const b = o.bits, [folder, name] = String(b.art || '').split('/');
        const path = folder && name ? assets.art(folder, name) : null;
        const from = b.from || [0.5, 1], n = b.n || 5;
        for (let i = 0; i < n; i++) {
            const at = pointOf(t, from[0] + rt.randomRange(-0.12, 0.12), from[1], fx);
            particle(path, at, {
                size: (b.size || 48) * rt.randomRange(0.75, 1.15), vx: rt.randomRange(-1, 1) * (b.vx || 0),
                vy: (b.vy == null ? 80 : b.vy) * rt.randomRange(0.8, 1.2) * c.speed, gravity: b.gravity || 0,
                life: (b.life || 1.4) / c.speed, delay: i * 0.12 / c.speed, spin: b.spin ? b.spin * rt.randomRange(-1, 1) : 0, tint: b.tint
            });
        }
    }

    /** 在那樣東西後面亮一圈柔柔的光，慢慢亮起來再暗掉（資料的 glow：true 或一個顏色）。 */
    function glow(t, o, c) {
        const at = pointOf(t, 0.5, 0.5, glows), r = t.body.rect;
        const size = Math.max(r.width, r.height) * GLOW_SIZE;
        const node = ui.child('Glow', glows);
        ui.place(node, [0.5, 0.5], [0.5, 0.5], [at.x, at.y], [size, size]);
        // 三圈疊起來，邊緣才不會是一刀切的
        for (const k of [1, 0.72, 0.46]) {
            const ring = ui.circle('Ring', node, typeof o.glow === 'number' ? o.glow : GLOW_COLOR, 0.34);
            ring.setAnchors(0.5 - k / 2, 0.5 - k / 2, 0.5 + k / 2, 0.5 + k / 2);
        }
        node.alpha = 0;
        node.start(function* () {
            yield* over(GLOW_TIME / c.speed, p => { node.alpha = GLOW_ALPHA * Math.sin(p * Math.PI); });
            node.remove();
        });
    }

    // ---------- 動作 ----------
    // 每一個都是協程：(t 被點的那一樣, o 資料, c 快慢與音量, partner 一起動的那一樣)。做完的歸位由 perform 統一做。

    const ACTS = {
        *bounce(t, o, c) {
            const a = (o.amount == null ? 1 : o.amount) * soft(t, 'bounce');
            act2(t, o.move || 'bounce', (o.move === 'eat' ? 1 : 0.6) / c.speed);        // move：吃東西的（feed）
            yield* over(0.1 / c.speed, p => pose(t, 1 + 0.06 * a * p, 1 - 0.15 * a * p));
            yield* over(0.14 / c.speed, p => pose(t, mix(1 + 0.06 * a, 1 - 0.04 * a, p), mix(1 - 0.15 * a, 1 + 0.1 * a, p)));
            yield* over(0.2 / c.speed, p => pose(t, mix(1 - 0.04 * a, 1, ease(p)), mix(1 + 0.1 * a, 1, ease(p))));
        },

        *wiggle(t, o, c) {
            const swings = o.long ? 5 : 3, seconds = (o.long ? 1.6 : 0.7) / c.speed, deg = WIGGLE_DEG * soft(t, 'wiggle');
            act2(t, 'wiggle', seconds);
            if (t.bend && t.bend.tap && t.bend.ready) {                                    // 樹：從下往上彎，不是整張轉
                yield* over(seconds, p => { t.bend.push = deg * Math.sin(p * swings * Math.PI * 2) * (1 - p); });
                return;
            }
            yield* over(seconds, p => t.body.setRot(deg * Math.sin(p * swings * Math.PI * 2) * (1 - p)));
        },

        *hop(t, o, c) {
            const height = t.body.h * (o.height == null ? HOP : o.height);
            act2(t, 'hop', 0.64 / c.speed);
            yield* over(0.09 / c.speed, p => pose(t, 1 + 0.07 * p, 1 - 0.12 * p));
            yield* over(0.36 / c.speed, p => {
                const up = 4 * p * (1 - p);
                move(t, 0, height * up);
                pose(t, 1 - 0.04 * up, 1 + 0.06 * up);
                if (t.shadow) { t.shadow.alpha = 1 - 0.4 * up; t.shadow.setScale(1 - 0.15 * up); }
            });
            yield* over(0.07 / c.speed, p => pose(t, 1 + 0.08 * p, 1 - 0.1 * p));
            yield* over(0.12 / c.speed, p => pose(t, mix(1.08, 1, ease(p)), mix(0.9, 1, ease(p))));
        },

        /** 飛起來：往上升 height 個自己的高度、一路左右擺 sway 度，停 hold 秒再降回原位。比 hop 慢很多。 */
        *fly(t, o, c) {
            const height = t.body.h * (o.height == null ? 1 : o.height), sway = o.sway == null ? 6 : o.sway;
            const up = 0.5 / c.speed, hold = (o.hold == null ? 0.6 : o.hold) / c.speed, down = 0.6 / c.speed, total = up + hold + down, deg = sway * soft(t, 'fly');
            act2(t, 'fly', total);
            yield* over(total, p => {
                const s = p * total;
                const k = s < up ? ease(s / up) : s < up + hold ? 1 : 1 - ease((s - up - hold) / down);
                move(t, 0, height * k);
                t.body.setRot(deg * Math.sin(p * Math.PI * 4) * Math.min(1, k * 2));
                if (t.shadow && !(t.lively && t.doll.rooted)) { t.shadow.alpha = 1 - 0.5 * k; t.shadow.setScale(1 - 0.2 * k); }     // 腳下那塊地留在原地的（小鳥）：地的影子也留著
            });
        },

        *turn(t, o, c) {
            act2(t, 'bounce', 0.7 / c.speed);
            yield* over(0.5 / c.speed, p => pose(t, Math.cos(p * Math.PI * 2), 1));
        },

        *lean(t, o, c, partner) {
            const dir = partner ? (Math.sign(partner.piece.u - t.piece.u) || 1) : 1;
            const set = (x, k, sign, amount) => {
                x.body.setRot(-sign * LEAN_DEG * soft(x, 'lean') * amount * k);
                move(x, sign * x.body.w * LEAN_SHIFT * amount * k, 0);
            };
            const both = k => { set(t, k, dir, 1); if (partner) set(partner, k, -dir, 0.6); };
            act2(t, 'hug', 1.6 / c.speed, partner);
            if (partner) act2(partner, 'hug', 1.6 / c.speed, t);
            yield* over(0.3 / c.speed, p => both(ease(p)));
            yield 1 / c.speed;
            yield* over(0.3 / c.speed, p => both(1 - ease(p)));
        },

        *wave(t, o, c, partner) {
            // 有骨架的真的抬手揮；揮的時間比整張圖搖的久一點，這時候再點會從現在的手勢接過去
            const mine = WAVE_DEG * soft(t, 'wave'), theirs = partner ? WAVE_DEG * soft(partner, 'wave') : 0;
            act2(t, 'wave', WAVE_SECONDS / c.speed);
            if (partner) act2(partner, 'wave', WAVE_SECONDS / c.speed);
            yield* over(0.75 / c.speed, p => {
                t.body.setRot(mine * Math.sin(Math.min(1, p / 0.8) * 4 * Math.PI * 2));
                if (partner) partner.body.setRot(p < 0.2 ? 0 : theirs * Math.sin((p - 0.2) / 0.8 * 4 * Math.PI * 2));
            });
        },

        // wait＝點了之後過幾秒才換成 on（像按行人按鈕：等的時候再點只彈一下、不重新計時）；
        // back＝換成 on 之後幾秒自己換回來（這種的 on 的時候點了也只彈一下，它會自己回去）。兩個都沒寫＝點了馬上換。
        *toggle(t, o, c) {
            const on = t.alt === 'on';
            if (on ? o.back > 0 : o.wait > 0) {
                if (!on && !t.timer) later(t, o, o.wait, 'on');
                yield* ACTS.bounce(t, { amount: 0.6 }, c);
                return;
            }
            showAlt(t, on ? null : 'on', true);
            if (!on && o.back > 0) later(t, o, o.back, null);
            yield* over(0.25 / c.speed, p => pose(t, mix(1.12, 1, ease(p))));
        },

        *cycle(t, o, c) {
            const list = o.cycle || [];
            if (!showAlt(t, list[list.indexOf(t.alt) + 1] || null, true)) showAlt(t, null, false);
            yield* over(0.25 / c.speed, p => pose(t, mix(1.12, 1, ease(p))));
        },

        *spin(t, o, c, partner) {
            const turns = o.turns || 1;
            const ratio = o.ratio || (partner ? t.piece.w / partner.piece.w : 1);
            flatten(t, true);
            if (partner) flatten(partner, true);
            yield* over((o.time || 1.3) * turns / c.speed, p => {
                const angle = 360 * turns * ease(p);
                t.turn.setRot(-angle);
                if (partner) partner.turn.setRot(angle * ratio);
            });
            t.toy = { turns: ((t.toy && t.toy.turns) || 0) + 1 };
        },

        *stack(t, o, c) {
            const toy = t.toy || (t.toy = { height: 0, bricks: [] });
            const kinds = (o.pieces || []).filter(name => t.piece.alts && t.piece.alts[name]);
            if (kinds.length === 0) { yield* ACTS.bounce(t, o, c); return; }
            const [name = 'tap', base = 1] = (o.sfx && o.sfx[0]) || [];
            const kind = t.piece.alts[kinds[toy.height % kinds.length]];
            const w = kind.w * sceneW, h = kind.h * sceneH;
            const top = pointOf(t, 0.5, 1, fx);
            const x = top.x + (toy.height % 2 ? 1 : -1) * w * 0.07;
            const y = top.y + h * 0.5 + toy.height * h * 0.86 - h * 0.08;
            const brick = ui.image('Brick', fx, artPath(kind.art), { maxSize: ART_SIZE });
            ui.place(brick, [0.5, 0.5], [0.5, 0.5], [x, y + h * 1.6], [w, h]);
            toy.bricks.push(brick);
            toy.height++;
            VoiceService.playEffect(name, (base + 0.12 * (toy.height - 1)) * c.pitch, c.gain);
            yield* over(0.16 / c.speed, p => { brick.setPos(x, y + h * 1.6 * (1 - p * p)); brick.alpha = Math.min(1, p * 3); });
            yield* over(0.1 / c.speed, p => brick.setScale(1 + 0.08 * (1 - p), 1 - 0.12 * (1 - p)));
            if (toy.height < (o.max || 5)) return;
            // 嘩啦：全部往外飛、轉、淡掉，過一下回到原本那一堆
            yield 0.12 / c.speed;
            sounds(o.fallSfx || [['bloop', 0.8], ['bloop', 0.8, 0.12], ['bloop', 0.8, 0.24]], c);
            if (o.fallLine) voice({ line: o.fallLine });
            const flying = toy.bricks.map((node, i) => ({
                node, x: node.posX, y: node.posY, vx: (i % 2 ? 1 : -1) * rt.randomRange(160, 420), vy: rt.randomRange(260, 520), spin: rt.randomRange(-420, 420)
            }));
            let e = 0;
            yield* over(0.8 / c.speed, p => {
                const dt = rt.time.dt * c.speed;
                e += dt;
                for (const f of flying) {
                    f.vy -= 1700 * dt;
                    f.x += f.vx * dt;
                    f.y += f.vy * dt;
                    f.node.setPos(f.x, f.y);
                    f.node.setRot(f.spin * e);
                    f.node.alpha = 1 - p * p;
                }
            });
            for (const f of flying) f.node.remove();
            toy.bricks = [];
            yield Math.max(0, STACK_RESET - 0.92) / c.speed;
            toy.height = 0;
            yield* ACTS.bounce(t, { amount: 0.6 }, c);
        },

        *keys(t, o, c) {
            const n = o.n || 1, r = t.body.rect;
            let index = o.key || 0;
            if (o.global) index = Math.floor((t.body.fromWorld(o.global).x - r.xMin) / r.width * n);
            index = rt.clamp(index, 0, n - 1);
            t.toy = { lastKey: index };
            const name = (o.sfx && o.sfx[0] && o.sfx[0][0]) || 'tap';
            VoiceService.playEffect(name, ((o.scale && o.scale[index]) || 1) * c.pitch, c.gain);
            const at = pointOf(t, (index + 0.5) / n, 1, fx);
            particle(assets.art('ambient', 'ambient_star'), at, { size: 46, vx: rt.randomRange(-30, 30), vy: 210, gravity: 160, life: 0.6, spin: 120 });
            yield* over(0.1 / c.speed, p => pose(t, 1, 1 - 0.05 * Math.sin(p * Math.PI)));
        },

        *splash(t, o, c) {
            const sand = o.particles === 'sand', from = o.from || [0.5, 1];
            const drop = assets.art('care', 'care_drop');
            for (let i = 0; i < (o.count || 5); i++) {
                const at = pointOf(t, from[0] + rt.randomRange(-0.04, 0.04), from[1], fx);
                particle(drop, at, {
                    size: 34, vx: rt.randomRange(-70, 70), vy: rt.randomRange(40, 170), gravity: 900, life: 0.65 / c.speed,
                    delay: i * 0.08 / c.speed, tint: sand ? SAND : 0xFFFFFF
                });
            }
            yield* ACTS.bounce(t, { amount: 0.5 }, c);
            yield 0.35 / c.speed;
        },

        // 誰（who，預設是會講話的那一樣）過去 target（預設是被點的這一樣）旁邊一下再回來；with 的那一樣跟著一起走
        *visit(t, o, c, partner, who) {
            const dest = things.get(o.target) || t;
            if (!who || who === dest) { yield* ACTS.bounce(t, o, c); return; }
            const off = o.offset || [0, 0];
            const dx = (dest.piece.u + off[0] * dest.piece.w - who.piece.u) * sceneW;
            const dy = (dest.piece.v + off[1] * dest.piece.h - who.piece.v) * sceneH;
            const walk = o.style === 'walk', steps = walk ? 4 : 2, lift = walk ? 0.04 : 0.22;
            const along = partner && partner !== who && partner !== dest ? partner : null;        // with：一起走過去的那一樣（跟 who 移一樣多）
            const time = (o.time || (walk ? 0.95 : 0.6)) / c.speed;
            const go = (a, b) => over(time, p => {
                const k = mix(a, b, ease(p)), bob = Math.abs(Math.sin(p * steps * Math.PI));
                move(who, dx * k, dy * k + who.body.h * lift * bob, dy * k);
                if (who.lively && p < 1) who.doll.gait(p * steps, !walk);
                if (along && along.lively && p < 1) along.doll.gait(p * steps, !walk);
                if (along) move(along, dx * k, dy * k + along.body.h * lift * bob, dy * k);
            });
            yield* go(0, 1);
            if (dest !== who) yield* ACTS.bounce(dest, { amount: 0.5 }, c);
            yield 0.6 / c.speed;
            yield* go(1, 0);
        },

        // 誰（who，預設是會講話的那一樣）沿著一條路滑下來：先跳到第一個點，照順序滑到最後一個點，停一下再走回原位。
        // path 的每個點是 [u, v]（被點的這一樣圖上的比例，左下是 0,0）或 [另一樣的名字, u, v]；who 的腳踩在點上。
        // hide: [i, j]＝從第 i 個點到第 j 個點這一段看不到（鑽進管子裡）。time＝滑的那一段幾秒。
        *slide(t, o, c, partner, who) {
            const path = o.path || [];
            if (!who || who === t || path.length < 2) { yield* ACTS.bounce(t, o, c); return; }
            const foot = pointOf(who, 0.5, 0, scene);
            const pts = path.map(p => {
                const on = p.length > 2 ? things.get(p[0]) : t;
                const at = pointOf(on || t, p[p.length - 2], p[p.length - 1], scene);
                return [at.x - foot.x, at.y - foot.y];
            });
            const [hideFrom, hideTo] = o.hide || [-1, -1];
            const shade = a => { if (who.shadow) who.shadow.alpha = a; };
            const [x0, y0] = pts[0], hop = who.body.h * 0.35;
            act2(who, 'hop', 0.8 / c.speed);
            yield* over(0.7 / c.speed, p => {                                   // 跳上去
                const k = ease(p);
                move(who, x0 * k, y0 * k + hop * Math.sin(p * Math.PI));
                shade(1 - k);
            });
            yield 0.3 / c.speed;
            const lens = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]));
            const total = lens.reduce((a, b) => a + b, 0) || 1;
            act2(who, 'whee', ((o.time || 1.1) + 0.25) / c.speed);
            yield* over((o.time || 1.1) / c.speed, p => {                       // 滑下來：越滑越快
                let d = total * p * p, i = 0;
                while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
                const k = lens[i] ? Math.min(1, d / lens[i]) : 1, a = pts[i], b = pts[i + 1];
                move(who, mix(a[0], b[0], k), mix(a[1], b[1], k));
                who.body.alpha = i >= hideFrom && i < hideTo ? 0 : 1;
            });
            who.body.alpha = 1;
            const [x1, y1] = pts[pts.length - 1];
            yield* over(0.22 / c.speed, p => pose(who, 1 + 0.08 * Math.sin(p * Math.PI), 1 - 0.12 * Math.sin(p * Math.PI)));   // 落地蹲一下
            if (partner && partner !== who) yield* ACTS.bounce(partner, { amount: 0.5 }, c);
            yield 0.45 / c.speed;
            yield* over(0.8 / c.speed, p => {                                   // 走回原位
                const k = 1 - ease(p);
                move(who, x1 * k, y1 * k + who.body.h * 0.04 * Math.abs(Math.sin(p * 4 * Math.PI)), y1 * k);
                if (who.lively && p < 1) who.doll.gait(p * 4);
                shade(1 - k);
            });
        },

        // 這一樣飛到 target 那裡：keep＝碰一下再飛回來（紙巾擦嘴）；不然就是被吃掉，過一下從原位冒回來
        *feed(t, o, c) {
            const dest = things.get(o.target);
            if (!dest || dest === t) { yield* ACTS.bounce(t, o, c); return; }
            const at = o.at || [0.5, 0.7];
            const to = pointOf(dest, at[0], at[1], scene), from = pointOf(t, 0.5, 0.5, scene);
            const dx = to.x - from.x, dy = to.y - from.y, arc = Math.max(60, Math.abs(dx) * 0.25);
            const fly = (a, b, shrink) => over(0.45 / c.speed, p => {
                const k = mix(a, b, ease(p));
                move(t, dx * k, dy * k + arc * Math.sin(k * Math.PI));
                pose(t, mix(1, shrink, k));
                if (t.shadow) t.shadow.alpha = 1 - k;
            });
            if (o.keep) {
                yield* fly(0, 1, 0.8);
                yield 0.35 / c.speed;
                yield* fly(1, 0, 0.8);
                return;
            }
            yield* fly(0, 1, 0.25);
            t.body.alpha = 0;
            yield* ACTS.bounce(dest, { move: 'eat' }, c);
            yield 1.5 / c.speed;
            move(t, 0, 0);
            t.body.alpha = 1;
            yield* over(0.25 / c.speed, p => { pose(t, ease(p)); if (t.shadow) t.shadow.alpha = p; });
        },

        *eat(t, o, c) {
            showAlt(t, 'empty', false);
            yield* over(0.25 / c.speed, p => pose(t, mix(1.1, 1, ease(p))));
            yield (o.refill || 3) / c.speed;
            showAlt(t, null, false);
            yield* over(0.25 / c.speed, p => pose(t, mix(1.12, 1, ease(p))));
        },

        *dim(t, o, c) {
            dimOn = !dimOn;
            const from = dim.gAlpha, to = dimOn ? DIM_ALPHA : 0;
            let e = 0;
            yield* over(DIM_TIME, p => {
                dim.setGAlpha(mix(from, to, ease(p)));
                if (t) { e = Math.min(1, p * 3); pose(t, 1 + 0.04 * Math.sin(e * Math.PI), 1 - 0.08 * Math.sin(e * Math.PI)); }
            });
        }
    };

    /**
     * 過 seconds 秒把 t 換成 alt 那張圖（null＝原本那張），換過去時照 lines 說一句、再出一次 sfx。toggle 的 wait／back 在用。
     * 計時掛在 t 自己的節點上（換地點、離開畫面一起停）；中間被別人換了圖（showAlt）這一份就作廢。
     * 時間到了但 t 正在動、被 then 扣著（hold）、或紙小熊正在講話，就再等一下——講話最多多等 FLIP_PATIENCE 秒。
     */
    function later(t, o, seconds, alt) {
        const mine = t.timer = { alt, left: seconds };
        t.node.start(function* () {
            let patience = FLIP_PATIENCE;
            while (t.timer === mine) {
                const dt = rt.time.dt;
                if (mine.left > 0) { if (!t.hold) mine.left -= dt; yield; continue; }
                if (t.hold || t.busy || transitioning) { yield; continue; }
                if (VoiceService.isSpeaking && patience > 0) { patience -= dt; yield; continue; }
                break;
            }
            if (t.timer !== mine) return;
            const c = tone(o);
            sounds(o.sfx, c);
            showAlt(t, alt, true);
            if (alt && o.back > 0) later(t, o, o.back, null);
            t.busy = true;
            try { yield* over(0.25 / c.speed, p => pose(t, mix(1.12, 1, ease(p)))); }
            finally { rest(t); }
        });
    }

    /** 讓一樣東西做一個動作（o 是那一步的資料）。回傳：台詞有沒有念（或本來就沒有台詞）。 */
    function perform(t, o) {
        const c = tone(o);
        const act = ACTS[o.act] || ACTS.bounce;
        const partner = o.with ? things.get(o.with) : null;
        const who = o.act === 'visit' || o.act === 'slide' ? things.get(o.who || routine.talker) : null;
        const cast = [t, partner, who].filter((x, i, all) => x && all.indexOf(x) === i && (x === t || !x.busy));
        const mate = cast.includes(partner) ? partner : null, mover = cast.includes(who) ? who : null;
        for (const x of cast) x.busy = true;
        plays++;
        if (o.act !== 'stack' && o.act !== 'keys') sounds(o.sfx, c);
        const spoke = voice(o, t);
        if (o.face && spoke) {
            const talker = things.get(routine.talker);
            if (talker && showAlt(talker, o.face, false)) face = { thing: talker, until: rt.time.now + FACE_MIN };
        }
        if (t && o.stars) floatStars(t, o, c);
        if (t && o.bits) scatter(t, o, c);
        if (t && o.glow) glow(t, o, c);
        // 沒有被點的東西（整個地點的動作，例如關燈）掛在光暈那一層：換地點時跟著一起停
        // 做完要換圖的那一樣（then）：動作期間先扣住它自己的計時，免得走到一半它自己換掉（過馬路過到一半燈變紅）
        const held = o.then ? things.get(o.then.thing) : null;
        if (held) held.hold++;
        (t ? t.node : glows).start(function* () {
            // 動作中途出錯也要歸位，不然那一樣會永遠點不動
            try { yield* act(t, { ...o }, c, mate, mover); }
            finally { for (const x of cast) rest(x); if (held) held.hold--; }
            const after = o.then && things.get(o.then.thing);
            if (after) showAlt(after, o.then.follow && t && !t.alt ? null : o.then.alt, true);     // follow：被點的這一樣換回原本的圖時，那一樣也換回來
        });
        return spoke;
    }

    /** 資料的 when：另一樣東西現在是某張圖（'off'＝原本那張）時，改用那一份（蓋在原本的上面）。 */
    function pick(o) {
        for (const [id, cases] of Object.entries(o.when || {})) {
            const other = things.get(id);
            const hit = other && cases[other.alt || 'off'];
            if (hit) return { ...o, ...hit };
        }
        return o;
    }

    function tap(id, global) {
        if (transitioning) return;
        let t = things.get(id);
        if (!t) return;
        taps++;
        if (t.data.still) return;        // 佈景：不接點擊（節點本來就沒有人聽；這裡擋的是驗收用的 tap(id)）
        if (t.data.same && things.get(t.data.same)) t = things.get(t.data.same);
        if (t.busy) return;
        const steps = t.data.steps;
        const spoke = perform(t, { ...pick(steps ? steps[t.step % steps.length] : t.data), global });
        if (steps && spoke) t.step = (t.step + 1) % steps.length;
    }

    // 紙小熊講話：身體跟著聲音一伸一縮；換過的臉等念完換回來
    let bendClock = 0, bendOn = true;
    ui.bindSettings(screen, () => { bendOn = AppSettings.ambientEnabled; });
    screen.onUpdate(() => {
        bendClock += rt.time.dt * (place && place.quiet ? QUIET.speed : 1);
        for (const t of things.values()) if (t.bend && t.bend.ready) t.bend.tick(bendOn, bendClock + t.phase, t.data.idleAmp);
        if (talking && !VoiceService.isSpeaking) talking = false;
        const talker = routine && things.get(routine.talker);
        const loud = talking ? VoiceService.mouthLevel : 0;
        if (talker && talker.lively) talker.doll.talk(loud);
        if (talker && !talker.busy && !transitioning) pose(talker, 1, 1 + (talker.lively ? TALK_STRETCH_DOLL : TALK_STRETCH) * loud);
        if (face && !VoiceService.isSpeaking && rt.time.now >= face.until) {
            if (things.get(face.thing.id) === face.thing) showAlt(face.thing, null, false);
            face = null;
        }
    });

    // ---------- 地點 ----------

    function clearPlace() {
        for (const t of things.values()) {
            t.node.remove();
            if (t.shadow) t.shadow.remove();
        }
        things = new Map();
        for (const node of [...fx.nodes, ...glows.nodes]) node.remove();
        glows.stopAll();
        fx.alpha = 1;
        face = null;
        talking = false;
    }

    /** 照位置表把這個地點的東西建出來（先全部的影子，再照前後順序一樣一樣疊）。回傳圖載好的 Promise。 */
    function buildPlace(target, plan = {}) {
        const table = RoutineRig[routine.id][target.id];
        const pieces = [...table.pieces].sort((a, b) => a.order - b.order);
        const loads = [];
        for (const id of Object.keys(target.things)) {
            if (!pieces.some(p => p.id === id)) missing.push(target.id + '/' + id + '（位置表裡沒有）');
        }
        for (const piece of pieces) {
            if (!target.things[piece.id]) missing.push(target.id + '/' + piece.id + '（沒寫點了怎樣）');
            const made = makeThing(piece, target.things[piece.id] || {}, plan[piece.id], table, !!target.quiet);
            things.set(piece.id, made.t);
            loads.push(...made.loads);
        }
        if (missing.length) console.warn('[BabyApp] 互動情境的資料和位置表對不上：' + missing.join('、'));
        return Promise.all(loads);
    }

    const castKey = target => routine.id + '/' + target.id;

    /** 這個地點每個有 cast 的位置這次站誰：{ 位置: 誰 }。同一個地點不重複（人不夠分才重複），盡量不跟這個位置上一次一樣。 */
    function planCast(target) {
        const table = RoutineRig[routine.id][target.id], key = castKey(target);
        const forced = castForced[key];
        delete castForced[key];
        return pickCast(table.pieces, castLast[key], forced);
    }

    /** 下一次進這個地點要用的那一份（還沒挑就現在挑）。 */
    const castFor = target => castPlan[castKey(target)] || (castPlan[castKey(target)] = planCast(target));

    /** 這個地點會用到的語音（台詞、lead、say 的現成台詞、card 的叫聲）的路徑，預載用。plan：每個位置這次站誰。 */
    const linesOf = (target, plan = {}) => {
        const keys = [target.hi], paths = [];
        for (const [id, d] of Object.entries(target.things)) {
            for (const o of [d, ...(d.steps || [])]) {
                keys.push(o.line, o.fallLine, ...Object.values(o.lines || {}));
                paths.push(...leadKeys(o, plan[id]).map(Prompts.named));
                if (o.say) paths.push(Prompts.named(o.say));
                if (o.card) paths.push(cardSound(o.card));
            }
        }
        return [...keys.filter(Boolean).map(key => Prompts.named('routine_' + routine.id + '_' + key)), ...paths].filter(Boolean);
    };

    /** 先把下一個地點的圖和台詞載起來，按箭頭的時候不用等。 */
    function warm(target) {
        const table = RoutineRig[routine.id][target.id], plan = castFor(target);
        assets.texture(artPath(table.bg), BG_SIZE);
        for (const piece of table.pieces) preloadArt(plan[piece.id] ? piece.cast[plan[piece.id]] : piece, table);
        VoiceService.preload(...linesOf(target, plan));
    }

    /** 換到第 index 個地點：舊的東西摺下去 → 新背景淡進來 → 新的東西一片片立起來 → 紙小熊說開場白。 */
    function* goPlace(index) {
        transitioning = true;
        VoiceService.stopVoice();
        const target = places[index], table = RoutineRig[routine.id][target.id];
        const slow = target.quiet ? 1 / QUIET.speed : 1;
        const path = artPath(table.bg);
        const loading = nextBgSides.set(path, BG_SIZE);
        const plan = castFor(target);
        VoiceService.preload(...linesOf(target, plan));

        const old = [...things.values()];
        const dimFrom = dim.gAlpha;
        if (old.length) {
            for (const t of old) { t.node.stopAll(); t.busy = true; }
            yield* over(SWAP_FOLD * slow, p => {
                for (const t of old) {
                    pose(t, t.body.scaleX, Math.max(0, 1 - ease(p)));
                    if (t.shadow) t.shadow.alpha = 1 - p;
                }
                fx.alpha = 1 - p;
            });
        }
        const arriving = !old.length && !!app.veil && app.veil.alpha > 0;   // 從首頁的街上拉近進來：幕還蓋著，第一個地點不用淡入，圖好了就掀幕
        yield Promise.race([loading, sleep(arriving ? 3 : 4)]);   // 從首頁進來的少等一點：幕自己的保底是 4.5 秒，不要讓它先掀
        if (arriving) { nextBg.alpha = 1; dim.setGAlpha(0); app.veil.release(); }
        else yield* over(SWAP_FADE * slow, p => { nextBg.alpha = p; dim.setGAlpha(dimFrom * (1 - p)); });
        dimOn = false;
        clearPlace();
        yield bgSides.set(path, BG_SIZE);
        nextBg.alpha = 0;
        nextBgSides.set(null);

        place = target;
        rig = table;
        placeIndex = index;
        previous.button.setActive(index > 0);
        const ready = buildPlace(target, plan);
        castLast[castKey(target)] = plan;
        delete castPlan[castKey(target)];   // 用掉了：下一次進來重新挑
        const fresh = [...things.values()];
        for (const t of fresh) { pose(t, 1, 0); if (t.shadow) t.shadow.alpha = 0; t.busy = true; }
        yield Promise.race([ready, sleep(4)]);
        assets.trim();
        VoiceService.playEffect('page', target.quiet ? QUIET.pitch : 1, target.quiet ? QUIET.gain : 1);
        const total = SWAP_RISE + SWAP_STAGGER * Math.max(0, fresh.length - 1);
        yield* over(total * slow, p => {
            fresh.forEach((t, i) => {
                const k = rt.clamp01((p * total - i * SWAP_STAGGER) / SWAP_RISE);
                pose(t, 1, k < 0.7 ? 1.08 * ease(k / 0.7) : mix(1.08, 1, (k - 0.7) / 0.3));
                if (t.shadow) t.shadow.alpha = k;
            });
        });
        for (const t of fresh) rest(t);
        transitioning = false;
        if (target.hi) voice({ line: target.hi });
        if (places.length > 1) warm(places[(index + 1) % places.length]);
    }

    function go(index) {
        if (transitioning || !routine || places.length === 0) return false;
        screen.start(goPlace((index + places.length) % places.length));
        return true;
    }

    const arrow = (button, step) => button.onTap(() => {
        if (transitioning) return;
        VoiceService.playTap();
        button.pulse.play();
        go(placeIndex + step);
    });
    arrow(previous.button, -1);
    arrow(next.button, 1);

    // ---------- 進出畫面 ----------

    function reset() {
        clearPlace();
        transitioning = false;
        dimOn = false;
        dim.setGAlpha(0);
        nextBg.alpha = 0;
        place = null;
        rig = null;
        placeIndex = 0;
    }

    function begin(id) {
        reset();
        routine = Routines.find(r => r.id === id) || Routines[0];
        lastId = routine.id;
        const table = RoutineRig[routine.id] || {};
        places = routine.places.filter(p => table[p.id]);
        skipped = routine.places.filter(p => !table[p.id]).map(p => p.id);
        missing = [];
        plays = taps = 0;
        lastLine = lastSound = lastScript = null;
        if (skipped.length) console.warn('[BabyApp] 這幾個地點還沒有位置表，先跳過：' + skipped.join('、'));
        next.button.setActive(places.length > 1);
        previous.button.setActive(false);
        if (!go(0) && app.veil && app.veil.alpha > 0) app.veil.release();   // 一個地點都沒有（位置表不見）：至少把幕掀開
    }

    /** app.show('routine', 情境的 id)：main.js 在畫面打開之後叫這個。 */
    screen.open = id => { pendingId = id; };
    screen.holdsVeil = true;   // 從首頁進來的幕先不要自己掀：等第一個地點的背景載好（goPlace 裡面掀）

    screen.onEnable(() => {
        // open(id) 是在這之後才被叫的，所以晚一點才開；沒有人叫 open 就開上一次的
        pendingId = lastId || Routines[0].id;
        screen.start(function* () {
            yield 0.2;
            begin(pendingId);
        });
    });
    screen.onDisable(() => {
        screen.stopAll();
        VoiceService.stopVoice();
        reset();
        bgSides.set(null);
        nextBgSides.set(null);
    });

    // 給 ?debug 看的：__babyapp.app.screens.routine.routine
    const boxOf = node => {
        const r = node.rect, a = ui.convert(node, r.xMin, r.yMin, screen), b = ui.convert(node, r.xMax, r.yMax, screen);
        const x = screen.w / 2, y = screen.h / 2;
        return [a.x + x, a.y + y, b.x + x, b.y + y].map(v => Math.round(v * 10) / 10);
    };
    const ordered = () => [...things.values()].sort((a, b) => a.piece.order - b.piece.order);
    screen.routine = {
        get routineId() { return routine ? routine.id : null; },
        get placeId() { return place ? place.id : null; },
        get placeIndex() { return placeIndex; },
        get placeCount() { return places.length; },
        get places() { return places.map(p => p.id); },
        get skipped() { return skipped; },
        get missing() { return missing; },
        get transitioning() { return transitioning; },
        get quiet() { return !!(place && place.quiet); },
        get dim() { return dimOn; },
        get dimAlpha() { return dim.gAlpha; },
        get things() { return ordered().map(t => t.id); },
        get busy() { return ordered().filter(t => t.busy).map(t => t.id); },
        get steps() { return Object.fromEntries(ordered().filter(t => t.data.steps).map(t => [t.id, t.step])); },
        get alts() { return Object.fromEntries(ordered().filter(t => t.alt).map(t => [t.id, t.alt])); },
        /** 這個地點哪幾樣是佈景（still：站在場景上、不接點擊）、哪幾樣點得到。 */
        get still() { return ordered().filter(t => t.data.still).map(t => t.id); },
        get tappable() { return ordered().filter(t => !t.data.still).map(t => t.id); },
        /** 這個情境每個地點的佈景（照資料，不用走到那一站）：{ 地點: [東西…] }，沒有的地點不列。 */
        get stills() {
            return Object.fromEntries(places.map(p => [p.id, Object.keys(p.things).filter(id => p.things[id].still)]).filter(([, list]) => list.length));
        },
        /** 排著「過一下才換」的東西：{ 東西: { to 要換成哪張（'off'＝原本那張）, left 還有幾秒, hold 被 then 扣著幾層 } }。 */
        get timers() {
            return Object.fromEntries(ordered().filter(t => t.timer).map(t => [t.id, { to: t.timer.alt || 'off', left: Math.round(t.timer.left * 100) / 100, hold: t.hold }]));
        },
        get toys() {
            return Object.fromEntries(ordered().filter(t => t.toy).map(t => {
                const { bricks, ...shown } = t.toy;
                return [t.id, shown];
            }));
        },
        get plays() { return plays; },
        get taps() { return taps; },
        get lastLine() { return lastLine; },
        get lastSound() { return lastSound; },
        /** 最近一次念的整串台詞名字（lead 接 line／say；聲音檔還沒做也看得到想念什麼）。 */
        get lastScript() { return lastScript; },
        /** 用骨架的那幾隻現在的樣子（core/doll.js 的 info）。 */
        get dolls() { return Object.fromEntries(ordered().filter(t => t.lively).map(t => [t.id, t.doll.info])); },
        /** 用彎的那幾樣（樹；core/bend.js 的 info）。 */
        get bends() { return Object.fromEntries(ordered().filter(t => t.bend).map(t => [t.id, t.bend.info])); },
        /** 這個地點每個位置現在站誰（位置表有 cast 的才有）。 */
        get cast() { return Object.fromEntries(ordered().filter(t => t.who).map(t => [t.id, t.who])); },
        /** 這個地點每個位置可以站哪些人。 */
        get castPools() { return Object.fromEntries(((rig && rig.pieces) || []).filter(p => p.cast).map(p => [p.id, Object.keys(p.cast)])); },
        get talking() { return talking; },
        /** 每一樣東西的點擊範圍與圖的框（畫面的版面單位，左下是 0,0）。 */
        layout() {
            return ordered().map(t => {
                const [x0, y0, x1, y1] = boxOf(t.node);
                return { id: t.id, x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, order: t.piece.order, art: boxOf(t.body), shadow: t.shadow ? boxOf(t.shadow) : null };
            });
        },
        /** 畫面、場景、三顆鈕的框（同一套座標）。 */
        frame() {
            return {
                w: screen.w, h: screen.h, scene: boxOf(scene),
                buttons: [home, next.button, previous.button].filter(b => b.activeInHierarchy).map(b => ({ name: b.label, box: boxOf(b) }))
            };
        },
        /** 每一樣東西現在的姿勢（驗「做完有沒有歸位」用）。 */
        poses() {
            return ordered().map(t => ({
                id: t.id, sx: t.body.scaleX, sy: t.body.scaleY, rot: t.body.rot, dx: t.dx, dy: t.dy, alpha: t.body.alpha,
                turn: t.turn.rot, flat: t.flat.scaleY, shadow: t.shadow ? [t.shadow.posX, t.shadow.posY, t.shadow.scaleX, t.shadow.alpha] : null
            }));
        },
        /** 只給驗收用：照資料點一下那樣東西（走跟手指點下去同一條路：steps、same、busy 都照算）。回傳有沒有真的做動作。 */
        tap(id) {
            const before = plays;
            tap(id);
            return plays > before;
        },
        /** 只給驗收用：對任何一樣強制做某個動作（id 可以是 null，例如 dim）。 */
        testAct(id, act, opts = {}) {
            const t = id ? things.get(id) : null;
            if ((id && !t) || (t && t.busy) || transitioning) return false;
            perform(t, { ...opts, act });
            return true;
        },
        /** 只給驗收用：下一次進那個地點（這個情境裡的地點 id），這幾個位置照這樣站（{ 位置: 誰 }；不在那個位置的名單裡的不理）。 */
        forceCast(placeId, who) {
            if (!routine || !places.some(p => p.id === placeId)) return false;
            castForced[routine.id + '/' + placeId] = { ...who };
            delete castPlan[routine.id + '/' + placeId];
            return true;
        },
        go
    };

    return screen;
}
