// 會動的背景：夾在純色背景與所有畫面之間的一層。對應 Unity 的 AmbientBackground ＋ AmbientZone ＋
// Builder 的 CreateAmbient / CreateAmbientZones。
//
// 1. 色塊：幾個很大、很淡的色塊繞著很慢的迴圈飄，每個畫面都有，不能點。
// 2. 飄浮物：雲、星星，只在「自由玩」的畫面（ZONES 有列的）出現，各自待在那個畫面空著的地方。
//    點了有一個小動作和一聲小小的「噗」，就這樣——不計數、不給獎勵、不存任何東西。
// 3. 泡泡（2026-12-03，使用者要「可以戳破的感覺」）：自由玩的畫面上，幾顆大小不一的泡泡從底下慢慢飄上去，
//    戳到就「啵」一聲破掉、濺出一圈小水珠，過一下底下再冒一顆。一樣不計數、不給獎勵。
//    泡泡跟其他飄浮物一樣在所有畫面的後面：飄到格子後面就看不到、也戳不到，從格子之間的縫和旁邊露出來的才戳得到。
//    **這一項只有網頁版有**：Unity 那邊還是「一顆泡泡待在固定的範圍裡」（ZONES 中間那一欄，這裡不用了）。
// 4. 漣漪：自由玩的畫面上，點到沒有任何東西的空白處，手指底下冒一圈淡淡的圓，不出聲。
//
// 有題目的畫面（找一找、配對、數數…）不在 ZONES 裡：飄浮物淡出、整層不接點擊、色塊放慢變淡，
// 免得搶走題目的注意力。家長在設定頁關掉「會動的背景」＝整層不顯示，回到純色。
//
// 「現在是哪種畫面」是每幀自己看 app.current，不靠誰來通知，所以跟畫面切換的先後順序無關。
// 位置全部是比例（錨點），大小跟著畫面的高走。
//
// 點擊怎麼落到這裡：這一層排在所有畫面的後面，畫面上接點擊的東西會先吃到；
// 沒有任何東西吃掉的點擊才會落到 Catcher（一片透明的）→ 冒一個漣漪。飄浮物排在 Catcher 前面，會先被點到。
import * as ui from './ui.js';
import * as rt from './runtime.js';
import * as assets from './assets.js';
import { AppSettings } from './settings.js';
import { VoiceService } from './audio.js';

// ZONES 每一行的三欄：雲、泡泡、星星。中間那一欄網頁版不用了（泡泡改成整個畫面飄），留著是為了跟 Unity 對得起來
const CLOUD = 0, STAR = 2;
const LANE_KINDS = [CLOUD, STAR];
const KINDS = ['cloud', 'bubble', 'star'];
const NAMES = ['Cloud', 'Bubble', 'Star'];

/**
 * 哪些畫面的背景是「活潑」的，以及三個飄浮物（雲、泡泡、星星）在每個畫面可以待的範圍。
 * 範圍是飄浮物「中心」的活動範圍，安全區的比例 [左, 下, 右, 上]；null ＝這個畫面沒有那一個。
 * 數字照抄 Unity 的 CreateAmbientZones（照各畫面的錨點量出來的空位）：飄浮物在所有畫面的後面，
 * 走到格子或小熊的框後面就點不到，所以改了畫面的版面，這裡要跟著重量。新的自由玩畫面在這裡加一行。
 */
const ZONES = {
    // 首頁：格子幾乎佔滿，只剩上緣和右邊。2026-12-08 首頁變九格之後重量過：寬螢幕是上五下四，上排會排到最右邊，
    // 所以星星待在右邊「上排下面、小熊上面」那一塊（4:3 是三排三個，那一塊在格子右邊，一樣是空的）
    // 雲往上貼一點：4:3 上最上排的格子離上緣很近，原本的高度雲的下緣會壓到格子
    home: [[0.18, 0.945, 0.76, 0.955], [0.04, 0.30, 0.065, 0.85], [0.88, 0.33, 0.94, 0.42]],
    // 摸一摸：六格的左右兩條
    touch: [null, [0.04, 0.36, 0.075, 0.86], [0.92, 0.30, 0.96, 0.72]],
    // 餵小熊：盤子右邊那一欄
    feed: [null, null, [0.90, 0.38, 0.94, 0.70]],
    // 換裝：雲在配件格的下面（格子上面現在是三顆分頁鈕），星星在分頁鈕跟格子中間那一條
    dress: [[0.60, 0.085, 0.90, 0.095], null, [0.54, 0.745, 0.80, 0.775]],
    // 兒歌：小熊的左右兩邊
    song: [[0.06, 0.90, 0.22, 0.92], [0.06, 0.58, 0.20, 0.74], [0.78, 0.56, 0.84, 0.72]]
};

// 自由玩、但整個畫面被自己的場景蓋住的畫面：背景這一層看不到，所以不列在 ZONES（飄浮物和泡泡不用白白在後面跑），
// 可是小熊沒事還是會東張西望。照顧小熊（2026-12-07 起每個情境有自己的房間）就是這種。
const COVERED_FREE_PLAY = ['care'];

/** 這個畫面是不是自由玩的（上面有列的，加上被場景蓋住的那幾個）。小熊用這個決定沒事的時候要不要東張西望（core/mascot.js）。 */
export function isFreePlay(screenName) {
    return Object.prototype.hasOwnProperty.call(ZONES, screenName) || COVERED_FREE_PLAY.includes(screenName);
}

// ---------- 色塊 ----------

// 中心與擺幅是整個螢幕的比例、大小是螢幕高的倍數、週期是秒。週期彼此不成整數倍，看不出在重複。
// 最快的地方大約每秒移動螢幕寬的 2%。
const BLOBS = [
    { x: 0.18, y: 0.78, size: 0.90, swayX: 0.10, swayY: 0.08, periodX: 41, periodY: 29, bright: true },
    { x: 0.82, y: 0.25, size: 1.10, swayX: 0.08, swayY: 0.10, periodX: 47, periodY: 37, bright: true },
    { x: 0.55, y: 0.55, size: 0.70, swayX: 0.15, swayY: 0.12, periodX: 53, periodY: 31, bright: false },
    { x: 0.90, y: 0.85, size: 0.60, swayX: 0.07, swayY: 0.09, periodX: 37, periodY: 43, bright: true }
];

// 這些透明度是 Unity 那邊的數字。Unity 專案是 Linear 色彩空間（半透明是在線性亮度上混的），
// 瀏覽器是直接拿螢幕上的數字混，同一個透明度疊出來深淺不一樣——夜間背景上差到三倍。
// 所以不直接用，而是用 matchAlpha() 換算成「在瀏覽器裡看起來一樣」的透明度。
const BRIGHT_ALPHA = 0.28, DARK_ALPHA = 0.045;
const NIGHT_BRIGHT_ALPHA = 0.014, NIGHT_DARK_ALPHA = 0.25;
// 有題目的畫面：色塊的速度與濃度各打幾折
const QUIET_SPEED = 0.4, QUIET_ALPHA = 0.6;
const MOOD_SECONDS = 1.5;

// ---------- 飄浮物 ----------

// 大小是安全區高的比例；在範圍裡走的迴圈週期（秒）
const FLOATER_SIZE = [0.16, 0.11, 0.11];
const FLOATER_PERIOD_X = [23, 19, 29];
const FLOATER_PERIOD_Y = [13, 11, 17];
const FADE_OUT_SECONDS = 0.3, FADE_IN_SECONDS = 0.8;
const NIGHT_FLOATER_ALPHA = 0.75;
const CLOUD_SECONDS = 0.5, STAR_SECONDS = 0.6;
const BLOOP_GAP = 0.08;

// ---------- 泡泡 ----------

const BUBBLE_COUNT = 8;
const BUBBLE_SIZE = [0.08, 0.16];        // 直徑，安全區高的比例
const BUBBLE_RISE = [15, 26];            // 從底飄到頂要幾秒（大的慢一點）
const BUBBLE_SWAY = [0.010, 0.028];      // 左右晃的幅度，安全區寬的比例
const BUBBLE_SWAY_PERIOD = [3.5, 6];
const BUBBLE_REST = [0.6, 2.5];          // 破掉或飄出去之後，隔幾秒底下才再冒一顆
const BUBBLE_GROW_SECONDS = 0.5;         // 剛冒出來時由小變大
const BUBBLE_POP_SECONDS = 0.14;         // 破掉：脹一下就不見
// 破掉的那一下：一圈圓往外擴、幾顆小水珠濺出去再往下掉一點
const BURST_POOL = 5;
const BURST_DROPS = 7;
const BURST_SECONDS = 0.5;
// 戳破的聲音用同一聲「噗」變音高：小泡泡高、大泡泡低
const POP_RATE_SMALL = 1.45, POP_RATE_BIG = 0.85;

// ---------- 漣漪 ----------

const RIPPLE_POOL = 4;
const RIPPLE_SECONDS = 0.7;
const RIPPLE_FROM = 0.05, RIPPLE_TO = 0.20;
const RIPPLE_ALPHA = 0.5, NIGHT_RIPPLE_ALPHA = 0.35;

const TURN = 2 * Math.PI;

const toLinear = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = c => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

/** 顏色的灰階亮度（0～1），跟 Unity 的 Color.grayscale 同一條公式。 */
function grayscale(color) {
    return (0.299 * ((color >> 16) & 255) + 0.587 * ((color >> 8) & 255) + 0.114 * (color & 255)) / 255;
}

/**
 * Unity（線性混色）裡透明度 alpha 的白（overlay = 1）或黑（overlay = 0）疊在亮度 bg 的底上，
 * 在瀏覽器裡要用多少透明度才會一樣深淺。
 */
function matchAlpha(alpha, overlay, bg) {
    const seen = toSrgb(toLinear(bg) * (1 - alpha) + overlay * alpha);
    const room = overlay - bg;
    return Math.abs(room) < 0.02 ? alpha : rt.clamp01((seen - bg) / room);
}

export function createAmbient(root, app) {
    const ambient = ui.child('Ambient', root);
    ui.stretch(ambient);

    // 設定關掉「會動的背景」時整塊收起來
    const content = ui.child('Content', ambient);
    ui.stretch(content);

    const blobLayer = ui.child('Blobs', content);
    ui.stretch(blobLayer);
    const blobPath = assets.art('ambient', 'ambient_blob');
    const blobs = BLOBS.map((spec, i) => {
        const blob = ui.image('Blob' + i, blobLayer, blobPath, { preserveAspect: true, maxSize: 512, alpha: 0 });
        ui.size(blob, 600, 600);
        blob.setColor(spec.bright ? 0xFFFFFF : 0x000000);
        return blob;
    });

    // 透明的一片照樣接得到點擊：上面沒有任何東西吃掉的點擊才會落到這裡 → 冒一個漣漪
    const catcher = ui.child('Catcher', content);
    ui.stretch(catcher);
    catcher.onDown(e => onBlankPressed(e.global));
    catcher.setRaycast(false);

    // 飄浮物放在安全區裡：它們的活動範圍跟畫面用同一套座標
    const area = ui.child('FloaterArea', content);
    ui.fitSafeArea(area);
    // 泡泡排在雲和星星的後面
    const bubbleLayer = ui.child('Bubbles', area);
    ui.stretch(bubbleLayer);
    bubbleLayer.setActive(false);
    const bubblePath = assets.art('ambient', 'ambient_bubble');
    const bubbles = [];
    for (let i = 0; i < BUBBLE_COUNT; i++) {
        const node = ui.image('Bubble' + i, bubbleLayer, bubblePath, { preserveAspect: true, maxSize: 512, alpha: 0 });
        ui.size(node, 120, 120);
        const bubble = { node, x: 0.5, y: 0, size: 0.1, rise: 20, sway: 0.02, swayPeriod: 4, phase: 0, grow: 1, pop: -1, rest: 0 };
        node.onDown(() => onBubblePressed(bubble));
        node.setRaycast(false);
        node.setEnabled(false);
        bubbles.push(bubble);
    }

    const floaters = LANE_KINDS.map(kind => {
        const floater = ui.image(NAMES[kind], area, assets.art('ambient', 'ambient_' + KINDS[kind]),
            { preserveAspect: true, maxSize: 512, alpha: 0 });
        ui.size(floater, 120, 120);
        floater.setRaycast(false); // 淡入到看得見才打開
        floater.setActive(false);
        return floater;
    });

    // 泡泡破掉的水花：一圈圓加幾顆小水珠，放在泡泡與雲的前面，不接點擊
    const burstLayer = ui.child('Bursts', area);
    ui.stretch(burstLayer);
    const bursts = [];
    for (let i = 0; i < BURST_POOL; i++) {
        const holder = ui.child('Burst' + i, burstLayer);
        ui.place(holder, [0.5, 0.5], [0.5, 0.5], [0, 0], [0, 0]);
        const ring = ui.image('Ring', holder, assets.art('ambient', 'ambient_ring'), { maxSize: 512 });
        ui.place(ring, [0.5, 0.5], [0.5, 0.5], [0, 0], [100, 100]);
        const drops = [];
        for (let k = 0; k < BURST_DROPS; k++) {
            const drop = ui.circle('Drop' + k, holder, 0xFFFFFF);
            ui.place(drop, [0.5, 0.5], [0.5, 0.5], [0, 0], [100, 100]);
            drops.push({ node: drop, angle: 0, reach: 1, size: 1 });
        }
        holder.setActive(false);
        bursts.push({ holder, ring, drops, age: -1, size: 100 });
    }
    let nextBurst = 0;
    let bubblesShown = 0; // 整群泡泡的淡入淡出 0～1

    const rippleLayer = ui.child('Ripples', content);
    ui.stretch(rippleLayer);
    const ringPath = assets.art('ambient', 'ambient_ring');
    const ripples = [];
    for (let i = 0; i < RIPPLE_POOL; i++) {
        const ring = ui.image('Ripple' + i, rippleLayer, ringPath, { maxSize: 512 });
        ui.size(ring, 100, 100);
        ring.setEnabled(false);
        ripples.push({ node: ring, age: -1 });
    }

    let zone = null;        // 現在這個畫面的三個範圍；null ＝有題目的畫面
    let zoneName;           // 上一幀是哪個畫面（undefined ＝還沒看過）
    let night = false;
    let bgGray = 1;
    let time = 0, phase = 0;
    let speed = 1, mood = 1;
    let lastBloop = -10;
    let nextRipple = 0;

    // 每個飄浮物：哪一種、範圍、這個畫面有沒有它、是不是正在搬（換畫面了：先淡出，淡完再搬到新畫面的範圍）、
    // 淡入淡出 0～1、被點之後過了幾秒（< 0 = 沒在反應）、自己的時間差
    const state = floaters.map((node, i) => ({
        kind: LANE_KINDS[i], node, lane: null, has: false, moving: false, shown: 0, react: -1, offset: LANE_KINDS[i] * 7.3
    }));
    state.forEach(s => s.node.onDown(() => onFloaterPressed(s)));

    /** 設定變了（開關、背景色）就重看一次。 */
    function apply() {
        const on = AppSettings.ambientEnabled;
        if (content.active !== on) content.setActive(on);
        catcher.setRaycast(on && zone !== null);
        bgGray = grayscale(AppSettings.backgroundColor);
        night = bgGray < 0.35;
    }
    ui.bindSettings(ambient, apply);

    ambient.onUpdate(dt => {
        if (!content.active) return;
        time += dt;

        if (zoneName !== app.current) {
            zoneName = app.current;
            zone = ZONES[zoneName] || null;
            catcher.setRaycast(zone !== null);
            for (const s of state) s.moving = true;
        }

        const lively = zone !== null;
        speed = rt.moveTowards(speed, lively ? 1 : QUIET_SPEED, dt * (1 - QUIET_SPEED) / MOOD_SECONDS);
        mood = rt.moveTowards(mood, lively ? 1 : QUIET_ALPHA, dt * (1 - QUIET_ALPHA) / MOOD_SECONDS);
        // 相位是累加的，所以速度變了也不會跳
        phase += dt * speed;

        moveBlobs();
        moveBubbles(dt, lively);
        for (const s of state) moveFloater(s, dt);
        moveBursts(dt);
        moveRipples(dt);
    });

    // ---------- 色塊 ----------

    function moveBlobs() {
        const height = ambient.h;
        blobs.forEach((blob, i) => {
            const spec = BLOBS[i];
            const x = spec.x + spec.swayX * Math.sin(TURN * phase / spec.periodX + i * 1.7);
            const y = spec.y + spec.swayY * Math.sin(TURN * phase / spec.periodY + i * 2.3 + 0.5);
            const size = height * spec.size * (1 + 0.04 * Math.sin(TURN * phase / (23 + 2.7 * i)));
            blob.setAnchors(x, y, x, y);
            blob.setPos(0, 0);
            blob.setSizeDelta(size, size);

            const alpha = spec.bright
                ? (night ? NIGHT_BRIGHT_ALPHA : BRIGHT_ALPHA)
                : (night ? NIGHT_DARK_ALPHA : DARK_ALPHA);
            blob.setGAlpha(matchAlpha(alpha * mood, spec.bright ? 1 : 0, bgGray));
        });
    }

    // ---------- 泡泡 ----------

    const between = range => rt.lerp(range[0], range[1], Math.random());

    /** 換一顆新的：大小、位置、速度都重抽。scattered ＝一開始就散在整個畫面的高度上（剛進畫面時），不然從底下冒。 */
    function spawnBubble(bubble, scattered) {
        const big = Math.random();
        bubble.size = rt.lerp(BUBBLE_SIZE[0], BUBBLE_SIZE[1], big);
        bubble.rise = rt.lerp(BUBBLE_RISE[0], BUBBLE_RISE[1], big) * rt.lerp(0.85, 1.15, Math.random());
        bubble.x = rt.lerp(0.03, 0.97, Math.random());
        bubble.sway = between(BUBBLE_SWAY);
        bubble.swayPeriod = between(BUBBLE_SWAY_PERIOD);
        bubble.phase = Math.random() * TURN;
        bubble.y = scattered ? Math.random() * 0.9 : 0;
        bubble.grow = scattered ? 1 : 0;
        bubble.pop = -1;
        bubble.rest = 0;
    }

    function moveBubbles(dt, lively) {
        if (lively && bubblesShown === 0 && !bubbleLayer.active) {
            // 進到自由玩的畫面：整群重新撒一次
            bubbleLayer.setActive(true);
            for (const bubble of bubbles) spawnBubble(bubble, true);
        }
        bubblesShown = rt.moveTowards(bubblesShown, lively ? 1 : 0, dt / (lively ? FADE_IN_SECONDS : FADE_OUT_SECONDS));
        if (!lively && bubblesShown === 0) {
            if (bubbleLayer.active) bubbleLayer.setActive(false);
            return;
        }

        const width = area.w, height = area.h;
        for (const bubble of bubbles) {
            const node = bubble.node;
            if (bubble.rest > 0) {
                // 破掉或飄出去了：等一下，底下再冒一顆
                bubble.rest -= dt;
                if (bubble.rest > 0) continue;
                spawnBubble(bubble, false);
            }

            let scale = 1, alpha = bubblesShown;
            if (bubble.pop >= 0) {
                bubble.pop += dt;
                const p = bubble.pop / BUBBLE_POP_SECONDS;
                if (p >= 1) {
                    bubble.pop = -1;
                    bubble.rest = between(BUBBLE_REST);
                    node.setEnabled(false);
                    node.setRaycast(false);
                    continue;
                }
                scale = 1 + 0.3 * p;
                alpha *= 1 - p;
            } else {
                bubble.y += dt / bubble.rise;
                bubble.grow = rt.moveTowards(bubble.grow, 1, dt / BUBBLE_GROW_SECONDS);
                if (bubble.y >= 1) {
                    bubble.rest = between(BUBBLE_REST) * 0.5;
                    node.setEnabled(false);
                    node.setRaycast(false);
                    continue;
                }
                // 剛冒出來由小變大；平常輕輕地呼吸
                scale = rt.lerp(0.4, 1, rt.smoothStep(bubble.grow)) * (1 + 0.03 * Math.sin(TURN * time / 3.7 + bubble.phase));
            }

            const size = height * bubble.size;
            const half = size / height / 2;
            // y 從「整顆在畫面底下」走到「整顆在畫面上面」
            const x = bubble.x + bubble.sway * Math.sin(TURN * time / bubble.swayPeriod + bubble.phase) * (height / Math.max(1, width)) * 1.6;
            const y = -half + bubble.y * (1 + half * 2);
            node.setAnchors(x, y, x, y);
            node.setPos(0, 0);
            node.setSizeDelta(size, size);
            node.setScale(scale);
            node.setGAlpha(alpha * (night ? NIGHT_FLOATER_ALPHA : 1));
            if (!node.enabled) node.setEnabled(true);
            // 看不太到的不能戳得到（淡入淡出途中、正在破）
            const hittable = lively && bubblesShown >= 0.3 && bubble.pop < 0 && bubble.grow >= 0.5;
            if (node.raycast !== hittable) node.setRaycast(hittable);
        }
    }

    function onBubblePressed(bubble) {
        if (bubble.pop >= 0 || bubble.rest > 0 || zone === null) return;
        bubble.pop = 0;
        bubble.node.setRaycast(false);
        burstAt(bubble);
        if (rt.time.now - lastBloop >= BLOOP_GAP) {
            lastBloop = rt.time.now;
            const big = rt.clamp01((bubble.size - BUBBLE_SIZE[0]) / (BUBBLE_SIZE[1] - BUBBLE_SIZE[0]));
            VoiceService.playBloop(rt.lerp(POP_RATE_SMALL, POP_RATE_BIG, big));
        }
    }

    /** 在這顆泡泡的位置放一朵水花。 */
    function burstAt(bubble) {
        const burst = bursts[nextBurst];
        nextBurst = (nextBurst + 1) % bursts.length; // 滿了就重用最舊的
        const node = bubble.node;
        burst.holder.setAnchors(node.anchorMin.x, node.anchorMin.y, node.anchorMin.x, node.anchorMin.y);
        burst.holder.setPos(0, 0);
        burst.size = area.h * bubble.size;
        burst.age = 0;
        const turn = Math.random() * TURN;
        burst.drops.forEach((drop, k) => {
            // 平均分一圈再各自歪一點，每次破都不太一樣
            drop.angle = turn + TURN * (k + rt.lerp(-0.25, 0.25, Math.random())) / BURST_DROPS;
            drop.reach = rt.lerp(0.45, 0.8, Math.random());
            drop.size = rt.lerp(0.11, 0.2, Math.random());
        });
        burst.holder.setActive(true);
        placeBurst(burst);
    }

    function moveBursts(dt) {
        for (const burst of bursts) {
            if (burst.age < 0) continue;
            burst.age += dt;
            if (burst.age >= BURST_SECONDS) {
                burst.age = -1;
                burst.holder.setActive(false);
                continue;
            }
            placeBurst(burst);
        }
    }

    function placeBurst(burst) {
        const p = rt.clamp01(burst.age / BURST_SECONDS);
        const eased = 1 - (1 - p) * (1 - p) * (1 - p);
        const dim = night ? NIGHT_FLOATER_ALPHA : 1;
        const ringSize = burst.size * rt.lerp(0.95, 1.55, eased);
        burst.ring.setSizeDelta(ringSize, ringSize);
        burst.ring.setGAlpha((1 - p * p) * dim);
        for (const drop of burst.drops) {
            const distance = burst.size * (0.5 + drop.reach * eased);
            // 濺出去之後往下掉一點
            const fall = burst.size * 0.35 * p * p;
            drop.node.setPos(Math.cos(drop.angle) * distance, Math.sin(drop.angle) * distance - fall);
            drop.node.setScale(burst.size * drop.size * (1 - 0.5 * p) / 100);
            drop.node.alpha = (1 - p * p * p) * dim;
        }
    }

    // ---------- 飄浮物（雲、星星）----------

    function moveFloater(s, dt) {
        const node = s.node;

        if (s.moving) {
            // 換畫面：先淡出，淡完才搬到新畫面的範圍（新畫面沒有這一個就收起來）
            s.shown = rt.moveTowards(s.shown, 0, dt / FADE_OUT_SECONDS);
            if (s.shown > 0 && s.has) {
                place(s);
                return;
            }
            s.moving = false;
            s.react = -1;
            s.lane = zone ? zone[s.kind] : null;
            s.has = !!s.lane;
            if (node.active !== s.has) node.setActive(s.has);
            if (!s.has) return;
        }
        if (!s.has) return;

        if (s.react >= 0) s.react += dt;
        s.shown = rt.moveTowards(s.shown, 1, dt / FADE_IN_SECONDS);
        const length = s.kind === CLOUD ? CLOUD_SECONDS : STAR_SECONDS;
        if (s.react >= length) s.react = -1;

        place(s);
    }

    function place(s) {
        const node = s.node;
        const i = s.kind;
        const t = time + s.offset;
        const [x0, y0, x1, y1] = s.lane;
        const x = (x0 + x1) / 2 + (x1 - x0) / 2 * Math.sin(TURN * t / FLOATER_PERIOD_X[i]);
        const y = (y0 + y1) / 2 + (y1 - y0) / 2 * Math.sin(TURN * t / FLOATER_PERIOD_Y[i] + 1.3);

        const height = area.h;
        const size = height * FLOATER_SIZE[i];
        let scaleX = 1, scaleY = 1, lift = 0, tilt = 0;

        if (i === CLOUD) {
            if (s.react >= 0) {
                // 被戳一下：壓扁、往上彈一點再回來
                const k = Math.sin(Math.PI * rt.clamp01(s.react / CLOUD_SECONDS));
                scaleX = 1 + 0.12 * k;
                scaleY = 1 - 0.10 * k;
                lift = 0.03 * height * k;
            }
        } else {
            tilt = 6 * Math.sin(TURN * t / 7);
            if (s.react >= 0) {
                // 脹一下、左右搖兩下慢慢停；不轉圈、不發亮
                const p = rt.clamp01(s.react / STAR_SECONDS);
                scaleX = scaleY = 1 + 0.2 * Math.sin(Math.PI * p);
                tilt += 15 * Math.sin(2 * TURN * p) * (1 - p);
            }
        }

        node.setAnchors(x, y, x, y);
        node.setPos(0, lift);
        node.setSizeDelta(size, size);
        node.setScale(scaleX, scaleY);
        node.setRot(tilt);
        node.setGAlpha(s.shown * (night ? NIGHT_FLOATER_ALPHA : 1));
        // 看不太到的東西不能點得到（淡入淡出途中）
        const hittable = s.shown >= 0.3 && !s.moving;
        if (node.raycast !== hittable) node.setRaycast(hittable);
    }

    function onFloaterPressed(s) {
        if (!s.has || s.moving) return;
        // 再點就從頭再來
        s.react = 0;
        if (rt.time.now - lastBloop >= BLOOP_GAP) {
            lastBloop = rt.time.now;
            VoiceService.playBloop();
        }
    }

    // ---------- 漣漪 ----------

    function onBlankPressed(global) {
        const local = rippleLayer.fromWorld(global);
        const slot = ripples[nextRipple];
        nextRipple = (nextRipple + 1) % ripples.length; // 滿了就重用最舊的

        slot.age = 0;
        slot.node.setAnchors(0.5, 0.5, 0.5, 0.5);
        slot.node.setPos(local.x, local.y);
        slot.node.setEnabled(true);
        placeRipple(slot);
    }

    function moveRipples(dt) {
        for (const slot of ripples) {
            if (slot.age < 0) continue;
            slot.age += dt;
            if (slot.age >= RIPPLE_SECONDS) {
                slot.age = -1;
                slot.node.setEnabled(false);
                continue;
            }
            placeRipple(slot);
        }
    }

    function placeRipple(slot) {
        const p = rt.clamp01(slot.age / RIPPLE_SECONDS);
        const eased = 1 - (1 - p) * (1 - p) * (1 - p);
        const size = rippleLayer.h * rt.lerp(RIPPLE_FROM, RIPPLE_TO, eased);
        slot.node.setSizeDelta(size, size);
        slot.node.setGAlpha(matchAlpha((night ? NIGHT_RIPPLE_ALPHA : RIPPLE_ALPHA) * (1 - p), 1, bgGray));
    }

    // 給檢查用的：現在接不接點擊、是不是自由玩的畫面、有幾個漣漪與水花在跑、雲和星星、每一顆泡泡。
    // 包在 info 裡，不直接掛在 Node 上：Pixi 的 Container 自己就有 interactive 這個屬性
    ambient.info = {
        get interactive() { return content.active && catcher.raycast; },
        get isLively() { return zone !== null; },
        get activeRipples() { return ripples.filter(slot => slot.age >= 0).length; },
        get activeBursts() { return bursts.filter(burst => burst.age >= 0).length; },
        floaters,
        bubbles
    };
    return ambient;
}
