// 蜂蜜小熊（2026-12-11 重畫的造型：大頭、點點眼、腮紅）的畫法。App 的吉祥物和情境裡的紙小熊共用這一份，
// 所以整個 App 一定是同一隻熊。只用 canvas 2D 的路徑，不靠任何程式庫。
//
// 座標是「設計座標」：1024×1024、原點左上、y 往下，數字是照使用者選的那張試畫（A）量的。
// 要放進別的大小或位置，呼叫的人自己先 ctx.translate／ctx.scale。
// 規格 docs/specs/2026-12-11-吉祥物重畫.md。

export const BEAR_SIZE = 1024;
export const BEAR_COLORS = {
    fur: '#f8d144',     // 毛
    deep: '#e9b93a',    // 深一階：內耳、摺線、掌上的線
    cream: '#f6e7c1',   // 嘴部、肚子
    ink: '#424c61',     // 眼睛、鼻子、嘴
    blush: '#f4a08a'    // 腮紅、舌頭
};

export const MID = 512;                                   // 左右對稱的那條線
export const HEAD = { x: 512, y: 378, rx: 264.5, up: 274, down: 203 };   // 上半、下半各是半個橢圓（下巴比較扁）
const EAR = { x: 301, y: 178, r: 88, inner: 44 };
export const EYE = { x: 392, y: 382, rx: 22, ry: 26.5 };
export const BLUSH = { x: 344, y: 440, rx: 34, ry: 27 };
export const MUZZLE = { x: 512, y: 450, rx: 87, ry: 72.5 };
const BELLY = { x: 512, y: 715, rx: 101.5, ry: 106 };
const SHOULDER = { x: 388, y: 592, r: 50 };        // 左手：肩膀（樞紐）
const HAND = { x: 299, y: 720, r: 46 };            // 左手：垂著時手掌的圓心
const LEG = { x: 430, top: 820, footX: 421, footY: 902, rx: 60, ry: 39, half: 55 };
const FOLD = { x: 512, y: 540, rx: 146, ry: 52 };  // 頭下面那一圈深色（下巴的影子）

/** 樞紐與幾個常用的點（設計座標）。右邊的用 mirror()。 */
export const BEAR_JOINTS = {
    neck: [512, 560],
    shoulderL: [SHOULDER.x, SHOULDER.y], shoulderR: [2 * MID - SHOULDER.x, SHOULDER.y],
    earL: [EAR.x + 40, EAR.y + 50], earR: [2 * MID - EAR.x - 40, EAR.y + 50],
    eyeL: [EYE.x, EYE.y], eyeR: [2 * MID - EYE.x, EYE.y],
    mouth: [512, 466], nose: [512, 417], crown: [512, 104], feet: [512, 942]
};

const rad = deg => deg * Math.PI / 180;

export function oval(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

/** 兩個圓包起來的形狀（一頭粗一頭細的膠囊）。 */
export function taper(ctx, x1, y1, r1, x2, y2, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1), b = Math.acos((r1 - r2) / Math.hypot(x2 - x1, y2 - y1));
    ctx.beginPath();
    ctx.arc(x1, y1, r1, a + b, a - b + Math.PI * 2);
    ctx.arc(x2, y2, r2, a - b, a + b);
    ctx.closePath();
}

export function stroke(ctx, color, width, draw) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    draw();
    ctx.stroke();
    ctx.restore();
}

/** 左右各畫一次：draw 畫的是左邊（畫面的左邊）那一個。 */
export function both(ctx, draw) {
    draw();
    ctx.save();
    ctx.translate(2 * MID, 0);
    ctx.scale(-1, 1);
    draw();
    ctx.restore();
}

function side(ctx, which, draw) {
    if (which !== 'r') return draw();
    ctx.save();
    ctx.translate(2 * MID, 0);
    ctx.scale(-1, 1);
    draw();
    ctx.restore();
}

// ---- 每一片 ----

export function drawEar(ctx, C, which) {
    side(ctx, which, () => {
        ctx.fillStyle = C.fur;
        oval(ctx, EAR.x, EAR.y, EAR.r, EAR.r); ctx.fill();
        ctx.fillStyle = C.deep;
        oval(ctx, EAR.x - 1, EAR.y + 4, EAR.inner, EAR.inner); ctx.fill();
    });
}

export function headPath(ctx) {
    ctx.beginPath();
    ctx.ellipse(HEAD.x, HEAD.y, HEAD.rx, HEAD.up, 0, Math.PI, Math.PI * 2);
    ctx.ellipse(HEAD.x, HEAD.y, HEAD.rx, HEAD.down, 0, 0, Math.PI);
    ctx.closePath();
}

/** 頭：輪廓、嘴部、腮紅、鼻子。不含耳朵、眼睛、嘴。 */
export function drawHead(ctx, C) {
    ctx.fillStyle = C.fur;
    headPath(ctx); ctx.fill();
    ctx.fillStyle = C.cream;
    oval(ctx, MUZZLE.x, MUZZLE.y, MUZZLE.rx, MUZZLE.ry); ctx.fill();
    ctx.fillStyle = C.blush;
    both(ctx, () => { oval(ctx, BLUSH.x, BLUSH.y, BLUSH.rx, BLUSH.ry); ctx.fill(); });
    ctx.fillStyle = C.ink;
    ctx.beginPath();                                // 鼻子：圓角的倒三角
    ctx.moveTo(484, 403);
    ctx.quadraticCurveTo(512, 393, 540, 403);
    ctx.quadraticCurveTo(552, 409, 544, 421);
    ctx.quadraticCurveTo(528, 438, 512, 438);
    ctx.quadraticCurveTo(496, 438, 480, 421);
    ctx.quadraticCurveTo(472, 409, 484, 403);
    ctx.fill();
}

/** 眼睛。kind：'dot' 圓點、'happy' 笑瞇的弧（∩）、'sleep' 閉著的弧（∪）。look 是圓點偏多少（設計座標），big 是放大幾倍。 */
export function drawEye(ctx, C, which, kind = 'dot', look = [0, 0], big = 1) {
    side(ctx, which, () => {
        const flip = which === 'r' ? -1 : 1;       // 鏡射之後 x 方向反了，look 要轉回來
        if (kind === 'dot') {
            ctx.fillStyle = C.ink;
            oval(ctx, EYE.x + look[0] * flip, EYE.y + look[1], EYE.rx * big, EYE.ry * big); ctx.fill();
        } else if (kind === 'happy') {
            stroke(ctx, C.ink, 11, () => { ctx.moveTo(EYE.x - 24, EYE.y + 10); ctx.quadraticCurveTo(EYE.x, EYE.y - 28, EYE.x + 24, EYE.y + 10); });
        } else {
            stroke(ctx, C.ink, 11, () => { ctx.moveTo(EYE.x - 23, EYE.y - 4); ctx.quadraticCurveTo(EYE.x, EYE.y + 22, EYE.x + 23, EYE.y - 4); });
        }
    });
}

/** 嘴。kind：idle（ω 微笑）、happy（張嘴笑）、surprised（小圓 o）、think（抿一邊）、sleep（小小的弧）、talk1／talk2（講話開一點／開大）。 */
export function drawMouth(ctx, C, kind = 'idle') {
    const stem = to => stroke(ctx, C.ink, 8, () => { ctx.moveTo(512, 434); ctx.lineTo(512, to); });
    if (kind === 'idle') {
        stroke(ctx, C.ink, 8, () => {
            ctx.moveTo(512, 434); ctx.lineTo(512, 458);
            ctx.moveTo(471, 453);
            ctx.bezierCurveTo(474, 478, 508, 480, 512, 458);
            ctx.bezierCurveTo(516, 480, 550, 478, 553, 453);
        });
    } else if (kind === 'happy' || kind === 'talk2') {
        stem(452);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.moveTo(470, 452);
        ctx.quadraticCurveTo(512, 464, 554, 452);
        ctx.bezierCurveTo(552, 486, 534, 502, 512, 502);
        ctx.bezierCurveTo(490, 502, 472, 486, 470, 452);
        ctx.fill();
        ctx.save();                                 // 舌頭：只露在嘴裡
        ctx.clip();
        ctx.fillStyle = C.blush;
        oval(ctx, 512, 504, 26, 18); ctx.fill();
        ctx.restore();
        stroke(ctx, C.ink, 8, () => { ctx.moveTo(470, 452); ctx.quadraticCurveTo(512, 464, 554, 452); });
    } else if (kind === 'surprised' || kind === 'talk1') {
        stem(452);
        ctx.fillStyle = C.ink;
        const s = kind === 'talk1' ? 0.8 : 1;
        oval(ctx, 512, 470, 15 * s, 18 * s); ctx.fill();
    } else if (kind === 'think') {
        stem(456);
        stroke(ctx, C.ink, 8, () => { ctx.moveTo(494, 462); ctx.quadraticCurveTo(512, 470, 532, 458); });
    } else if (kind === 'sad') {                    // 有一點點難過：嘴角往下的小弧（不哭）
        stem(454);
        stroke(ctx, C.ink, 8, () => { ctx.moveTo(492, 472); ctx.quadraticCurveTo(512, 454, 532, 472); });
    } else if (kind === 'angry') {                  // 生氣（只有「心情」的臉用）：嘴角往下的一條寬弧，閉著、不露牙
        stem(454);
        stroke(ctx, C.ink, 10, () => { ctx.moveTo(474, 486); ctx.quadraticCurveTo(512, 450, 550, 486); });
    } else if (kind === 'scared') {                 // 害怕（只有「心情」的臉用）：抖抖的一條波浪
        stem(454);
        stroke(ctx, C.ink, 10, () => {
            ctx.moveTo(466, 480);
            ctx.quadraticCurveTo(477, 462, 489, 474); ctx.quadraticCurveTo(500, 488, 512, 474);
            ctx.quadraticCurveTo(524, 460, 535, 474); ctx.quadraticCurveTo(547, 488, 558, 470);
        });
    } else {
        stem(456);
        stroke(ctx, C.ink, 8, () => { ctx.moveTo(497, 458); ctx.quadraticCurveTo(512, 470, 527, 458); });
    }
}

/** 眉毛。kind：sad 兩道往外垂的短線（場景裡難過的臉）；angry 往中間壓下來、worried 抬得高高的往外垂（這兩種只有「心情」的臉用）。 */
export function drawBrows(ctx, C, kind = 'sad') {
    if (kind === 'angry') {
        both(ctx, () => stroke(ctx, C.ink, 15, () => { ctx.moveTo(EYE.x - 40, EYE.y - 70); ctx.lineTo(EYE.x + 36, EYE.y - 36); }));
    } else if (kind === 'worried') {
        both(ctx, () => stroke(ctx, C.ink, 10, () => { ctx.moveTo(EYE.x - 34, EYE.y - 62); ctx.quadraticCurveTo(EYE.x + 4, EYE.y - 74, EYE.x + 26, EYE.y - 96); }));
    } else {
        both(ctx, () => stroke(ctx, C.ink, 9, () => { ctx.moveTo(EYE.x - 30, EYE.y - 46); ctx.lineTo(EYE.x + 14, EYE.y - 60); }));
    }
}

export function torsoPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(512, 540);
    ctx.bezierCurveTo(430, 540, 372, 560, 358, 620);
    ctx.bezierCurveTo(350, 670, 350, 730, 353, 772);
    ctx.bezierCurveTo(356, 815, 362, 840, 370, 858);
    ctx.lineTo(2 * MID - 370, 858);
    ctx.bezierCurveTo(2 * MID - 362, 840, 2 * MID - 356, 815, 2 * MID - 353, 772);
    ctx.bezierCurveTo(2 * MID - 350, 730, 2 * MID - 350, 670, 2 * MID - 358, 620);
    ctx.bezierCurveTo(2 * MID - 372, 560, 2 * MID - 430, 540, 512, 540);
    ctx.closePath();
}

/** 身體：軀幹、肚子、肚子下面兩條摺線。不含手腳。sit＝坐著（下緣是圓的，沒有腿縫）。 */
export function drawTorso(ctx, C, sit = false) {
    ctx.fillStyle = C.fur;
    if (sit) {
        ctx.beginPath();
        ctx.moveTo(512, 540);
        ctx.bezierCurveTo(430, 540, 372, 560, 356, 620);
        ctx.bezierCurveTo(330, 700, 326, 800, 356, 850);
        ctx.bezierCurveTo(390, 900, 634, 900, 668, 850);
        ctx.bezierCurveTo(698, 800, 694, 700, 668, 620);
        ctx.bezierCurveTo(652, 560, 594, 540, 512, 540);
        ctx.fill();
    } else {
        torsoPath(ctx); ctx.fill();
    }
    ctx.fillStyle = C.cream;
    oval(ctx, BELLY.x, BELLY.y + (sit ? 8 : 0), BELLY.rx * (sit ? 1.06 : 1), BELLY.ry); ctx.fill();
    if (!sit) both(ctx, () => stroke(ctx, C.deep, 12, () => { ctx.moveTo(451, 846); ctx.quadraticCurveTo(462, 868, 485, 864); }));
}

/** 頭下面那一圈深色：畫在手的上面、頭的下面，跟著頭一起歪（是下巴的影子）。 */
export function drawFold(ctx, C) {
    ctx.fillStyle = C.deep;
    oval(ctx, FOLD.x, FOLD.y, FOLD.rx, FOLD.ry); ctx.fill();
}

/**
 * 一隻手。raise 是從垂著的位置往外往上抬幾度（繞肩膀）。
 * rim：'line' 只在靠身體那一邊畫一條深色的線（垂著時用，A 就是這樣）；'all' 整圈深色的邊（手疊在頭或肚子前面時用，
 * 不然黃手疊在黃毛上看不見）；'none' 不畫。
 */
export function drawArm(ctx, C, which, raise = 0, rim = 'line') {
    side(ctx, which, () => {
        const hx = HAND.x - SHOULDER.x, hy = HAND.y - SHOULDER.y, len = Math.hypot(hx, hy);
        ctx.save();
        ctx.translate(SHOULDER.x, SHOULDER.y);
        ctx.rotate(rad(raise));
        if (rim === 'all') {
            ctx.fillStyle = C.deep;
            taper(ctx, 0, 0, SHOULDER.r + 6, hx, hy, HAND.r + 6); ctx.fill();
        }
        ctx.fillStyle = C.fur;
        taper(ctx, 0, 0, SHOULDER.r, hx, hy, HAND.r); ctx.fill();
        if (rim === 'line') stroke(ctx, C.deep, 10, () => { ctx.moveTo(-13, 31); ctx.quadraticCurveTo(-22, 84, -50, 135); });   // 靠身體那一邊的線（照 A 的位置）
        const ux = hx / len, uy = hy / len;         // 掌上兩條短線
        for (const [cx, cy] of [[-120, 142], [-95, 155]]) {
            stroke(ctx, C.deep, 10, () => { ctx.moveTo(cx - ux * 8, cy - uy * 8); ctx.lineTo(cx + ux * 8, cy + uy * 8); });
        }
        ctx.restore();
    });
}

/** 手抬了 raise 度之後，手掌的圓心在哪（設計座標）。身體卡在掌心畫肉球、畫強調線用。 */
export function handAt(which, raise = 0) {
    const hx = HAND.x - SHOULDER.x, hy = HAND.y - SHOULDER.y, a = rad(raise);
    const x = SHOULDER.x + hx * Math.cos(a) - hy * Math.sin(a), y = SHOULDER.y + hx * Math.sin(a) + hy * Math.cos(a);
    return which === 'r' ? [2 * MID - x, y] : [x, y];
}

/** 一條腿（站著）。 */
export function drawLeg(ctx, C, which) {
    side(ctx, which, () => {
        ctx.fillStyle = C.fur;
        ctx.beginPath();                            // 腿和腳是一筆：外側往外鼓一點，腳底是圓的
        ctx.moveTo(374, LEG.top);
        ctx.bezierCurveTo(374, 870, 358, 884, 361, 906);
        ctx.bezierCurveTo(364, 932, 392, 941, 421, 941);
        ctx.bezierCurveTo(456, 941, 483, 930, 485, 900);
        ctx.lineTo(486, LEG.top);
        ctx.closePath();
        ctx.fill();
        for (const x of [384, 415]) stroke(ctx, C.deep, 10, () => { ctx.moveTo(x, 913 + (x - 384) * 0.1); ctx.lineTo(x, 929 + (x - 384) * 0.1); });
    });
}

/** 坐著時朝前的腳掌。 */
export function drawSole(ctx, C, which) {
    side(ctx, which, () => {
        ctx.fillStyle = C.deep;
        oval(ctx, 404, 872, 66, 60); ctx.fill();
        ctx.fillStyle = C.fur;
        oval(ctx, 404, 866, 62, 56); ctx.fill();
        ctx.fillStyle = C.deep;
        oval(ctx, 404, 874, 30, 26); ctx.fill();
        for (const [x, y] of [[372, 836], [404, 826], [436, 836]]) { oval(ctx, x, y, 10, 10); ctx.fill(); }
    });
}

// ---- 姿勢 ----
// arm：[左手抬幾度, 右手抬幾度]；layer：每隻手在哪一層——'back' 身體後面、'mid' 身體前面頭後面（垂著時）、
// 'front' 頭前面（會加一圈深色的邊，不然黃手疊在黃臉上看不見）；
// tilt：頭歪幾度（順時針為正，繞脖子）；eyes／mouth 用哪一種；look 圓點偏多少；sit 坐著。
export const BEAR_POSES = {
    idle:      { arm: [0, 0],     layer: ['mid', 'mid'],   tilt: 0,  eyes: 'dot',   mouth: 'idle' },
    happy:     { arm: [86, 86],   layer: ['back', 'back'], tilt: 0,  eyes: 'happy', mouth: 'happy', lift: 14 },
    surprised: { arm: [24, 24],   layer: ['back', 'back'], tilt: 0,  eyes: 'dot',   mouth: 'surprised', big: 1.22, headUp: 8 },
    think:     { arm: [0, 124],   layer: ['mid', 'front'], tilt: 5,  eyes: 'dot',   mouth: 'think', look: [-7, -8] },
    sleep:     { arm: [-6, -6],   layer: ['mid', 'mid'],   tilt: -7, eyes: 'sleep', mouth: 'sleep', sit: true }
};

// 場景裡的紙小熊和入口圖用的姿勢（App 的小熊不用這幾個，所以不放進 BEAR_POSES——那五個會被工具切成 rig）
const RIDE_ARM = 8;                                  // 騎車時手往外抬一點點，握得到把手
export const PAPER_POSES = {
    stand: { arm: [0, 0],     layer: ['mid', 'mid'],  tilt: 0,  eyes: 'dot', mouth: 'idle' },
    sad:   { arm: [0, 0],     layer: ['mid', 'mid'],  tilt: -4, eyes: 'dot', mouth: 'sad', brows: true },
    seat:  { arm: [-6, -6],   layer: ['mid', 'mid'],  tilt: 0,  eyes: 'dot', mouth: 'idle', sit: true },
    wave:  { arm: [0, 100],   layer: ['mid', 'mid'], tilt: 4,  eyes: 'happy', mouth: 'happy' },
    behind: { arm: [-34, -34], layer: ['back', 'back'], tilt: 0, eyes: 'dot', mouth: 'idle', look: [0, -9] },  // 手背在後面、抬頭看（博物館：我用眼睛看）
    ride:  { arm: [RIDE_ARM, RIDE_ARM], layer: ['mid', 'mid'], tilt: 0, eyes: 'happy', mouth: 'happy' }           // 騎滑步車：兩手握著把手（把手畫在 drawBikeFront）
};

// ---- 身上的東西（場景裡的紙小熊和「出去玩」那一格用；App 的小熊不穿這些，牠戴的是換裝頁的配件）----
// 顏色都從外面給（A）：場景那邊要把每個顏色過一手紙卡的 ink()，所以這裡不寫死色碼。

/** 書包：身體後面露出兩邊的一塊（behind 那一層）＋兩條繞過肩膀的背帶（arms 那一層）。A：{ pack, buckle }。 */
export function drawPackBack(ctx, A) {
    ctx.fillStyle = A.pack;
    ctx.beginPath(); ctx.roundRect(288, 640, 448, 196, 44); ctx.fill();
}
export function drawPackStraps(ctx, A) {
    both(ctx, () => {
        stroke(ctx, A.pack, 30, () => { ctx.moveTo(452, 566); ctx.quadraticCurveTo(404, 610, 396, 700); });
        ctx.fillStyle = A.buckle;
        oval(ctx, 400, 668, 12, 12); ctx.fill();
    });
}

/** 小帽子：圓頂、往畫面右邊伸的帽舌、頂上一顆扣子。畫在頭那一層（跟著頭歪）。A：{ cap, capDark, button }。 */
export function drawCap(ctx, A) {
    ctx.fillStyle = A.cap;
    ctx.beginPath();
    ctx.moveTo(350, 176);
    ctx.bezierCurveTo(352, 96, 430, 56, 512, 56);
    ctx.bezierCurveTo(594, 56, 672, 96, 674, 176);
    ctx.quadraticCurveTo(512, 150, 350, 176);
    ctx.fill();
    ctx.fillStyle = A.capDark;
    ctx.beginPath(); ctx.roundRect(486, 150, 250, 36, 18); ctx.fill();
    ctx.fillStyle = A.button;
    oval(ctx, 512, 58, 20, 13); ctx.fill();
}

/** 探險帽（博物館的發現室）：圓頂、一圈帽簷、一條帽帶。畫在頭那一層（跟著頭歪）。A：{ helmet, band }。 */
export function drawHelmet(ctx, A) {
    ctx.fillStyle = A.helmet;
    ctx.beginPath();
    ctx.moveTo(352, 176);
    ctx.bezierCurveTo(354, 92, 432, 46, 512, 46);
    ctx.bezierCurveTo(592, 46, 670, 92, 672, 176);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath(); ctx.roundRect(316, 152, 392, 40, 20); ctx.fill();          // 帽簷
    ctx.fillStyle = A.band;
    ctx.beginPath(); ctx.roundRect(362, 122, 300, 28, 8); ctx.fill();           // 帽帶
}

/** 安全帽（滑步車）：蓋住頭頂的圓殼、三道通風孔。畫在頭那一層（跟著頭歪）。A：{ shell, vent }。 */
export function drawBikeHelmet(ctx, A) {
    ctx.fillStyle = A.shell;
    ctx.beginPath();
    ctx.moveTo(332, 206);
    ctx.bezierCurveTo(328, 96, 424, 34, 512, 34);
    ctx.bezierCurveTo(600, 34, 696, 96, 692, 206);
    ctx.quadraticCurveTo(512, 158, 332, 206);
    ctx.fill();
    ctx.fillStyle = A.vent;
    for (const [x, rot] of [[512, 0], [432, -0.34], [592, 0.34]]) {
        ctx.beginPath(); ctx.ellipse(x, 100 + Math.abs(rot) * 30, 15, 42, rot, 0, Math.PI * 2); ctx.fill();
    }
}

/**
 * 滑步車（從正面看）：兩腿中間的前輪、往上的前叉、一根橫的把手、把手中間一塊小牌子。
 * 畫在身體那一層（手的後面），所以手是握在把手上的；把手的兩端就在掌心（姿勢用 PAPER_POSES.ride）。
 * A：{ tire, frame, grip, plate, star }。
 */
export function drawBikeFront(ctx, A) {
    const [lx, ly] = handAt('l', RIDE_ARM), [rx] = handAt('r', RIDE_ARM);
    ctx.fillStyle = A.tire;
    ctx.beginPath(); ctx.roundRect(MID - 31, 786, 62, 156, 31); ctx.fill();            // 前輪
    ctx.fillStyle = A.frame;
    ctx.beginPath(); ctx.roundRect(MID - 15, ly - 4, 30, 800 - ly, 12); ctx.fill();     // 前叉
    ctx.beginPath(); ctx.roundRect(MID - 48, 764, 96, 42, 18); ctx.fill();              // 輪子上面的擋泥板
    ctx.beginPath(); ctx.roundRect(lx, ly - 14, rx - lx, 28, 14); ctx.fill();           // 把手
    ctx.fillStyle = A.grip;
    ctx.beginPath(); ctx.roundRect(lx - 34, ly - 19, 70, 38, 17); ctx.fill();
    ctx.beginPath(); ctx.roundRect(rx - 36, ly - 19, 70, 38, 17); ctx.fill();
    ctx.fillStyle = A.plate;
    ctx.beginPath(); ctx.roundRect(MID - 46, ly - 44, 92, 74, 18); ctx.fill();          // 小牌子
    ctx.fillStyle = A.star;
    oval(ctx, MID, ly - 7, 19, 19); ctx.fill();
}

/** 背心（爸爸）：蓋住肚子的一件，中間兩顆扣子。畫在身體那一層。A：{ vest, button }。 */
export function drawVest(ctx, A) {
    ctx.save();
    torsoPath(ctx); ctx.clip();
    ctx.fillStyle = A.vest;
    ctx.fillRect(330, 530, 364, 262);
    ctx.restore();
    ctx.fillStyle = A.button;
    for (const y of [668, 738]) { oval(ctx, 512, y, 13, 13); ctx.fill(); }
}

/**
 * 洋裝（媽媽，2026-12-13）：蓋住整個身體、下面一圈往外張一點的裙襬（蓋到腿的上半截，腳露在外面），裙襬上一條淡一階的邊。
 * 畫在身體那一層（手的後面）。A：{ dress, hem }。只有場景用，App 的小熊不穿。
 */
export function drawDress(ctx, A) {
    ctx.fillStyle = A.dress;
    ctx.save();
    torsoPath(ctx); ctx.clip();
    ctx.fillRect(330, 530, 364, 340);
    ctx.restore();
    const skirt = () => {
        ctx.beginPath();
        ctx.moveTo(352, 712);
        ctx.lineTo(318, 862);
        ctx.quadraticCurveTo(MID, 906, 2 * MID - 318, 862);
        ctx.lineTo(2 * MID - 352, 712);
        ctx.closePath();
    };
    skirt(); ctx.fill();
    ctx.save();
    skirt(); ctx.clip();
    ctx.fillStyle = A.hem;
    ctx.beginPath();                                                              // 裙襬那一條邊：跟著下緣彎
    ctx.moveTo(300, 836); ctx.quadraticCurveTo(MID, 880, 2 * MID - 300, 836);
    ctx.lineTo(2 * MID - 300, 910); ctx.lineTo(300, 910);
    ctx.closePath(); ctx.fill();
    ctx.restore();
}

/** 蝴蝶結（媽媽）：別在一邊耳朵的前面，兩片圓圓的結、中間一顆。畫在頭那一層（跟著頭歪）。A：{ bow, knot }。 */
export function drawBow(ctx, A) {
    ctx.save();
    ctx.translate(2 * MID - EAR.x - 6, EAR.y + 30);
    ctx.rotate(0.42);
    ctx.fillStyle = A.bow;
    for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(k * 26, -62, k * 104, -66, k * 98, -4);
        ctx.bezierCurveTo(k * 104, 58, k * 26, 54, 0, 0);
        ctx.fill();
    }
    ctx.fillStyle = A.knot;
    oval(ctx, 0, -3, 24, 27); ctx.fill();
    ctx.restore();
}

/**
 * 整隻畫出來。opts：pose（名字或一個姿勢物件）、colors、face（false＝不畫眼睛和嘴，給 rig 當底）、
 * extra（疊在中間的東西，每個是 ctx => …）：behind 最後面、body 身體上（手的後面）、arms 手上面頭後面、head 頭上（跟著頭歪）。
 * 疊的順序（後到前）：後面的手 → 腿 → 身體 → 中間的手 → 下巴的影子 → 耳朵 → 頭 → 眼睛和嘴 → 前面的手。
 */
export function drawBear(ctx, opts = {}) {
    const C = opts.colors || BEAR_COLORS;
    const P = typeof opts.pose === 'object' ? opts.pose : BEAR_POSES[opts.pose || 'idle'];
    const face = opts.face !== false;
    ctx.save();
    if (P.sit) ctx.translate(0, 46);                // 坐下：整隻往下，腳掌的下緣跟站著時的腳底差不多高
    if (P.lift) ctx.translate(0, -P.lift);
    const arms = layer => ['l', 'r'].forEach((which, i) => {
        if (P.layer[i] === layer) drawArm(ctx, C, which, P.arm[i], layer === 'front' ? 'all' : layer === 'mid' ? 'line' : 'none');
    });
    const X = opts.extra || {};
    if (X.behind) X.behind(ctx);
    arms('back');
    if (!P.sit) { drawLeg(ctx, C, 'l'); drawLeg(ctx, C, 'r'); }
    drawTorso(ctx, C, !!P.sit);
    if (X.body) X.body(ctx);
    if (P.sit) { drawSole(ctx, C, 'l'); drawSole(ctx, C, 'r'); }
    arms('mid');
    if (X.arms) X.arms(ctx);
    ctx.save();                                     // 頭（繞脖子歪）
    if (P.headUp) ctx.translate(0, -P.headUp);
    if (P.tilt) {
        ctx.translate(BEAR_JOINTS.neck[0], BEAR_JOINTS.neck[1]);
        ctx.rotate(rad(P.tilt));
        ctx.translate(-BEAR_JOINTS.neck[0], -BEAR_JOINTS.neck[1]);
    }
    drawFold(ctx, C);
    drawEar(ctx, C, 'l'); drawEar(ctx, C, 'r');
    drawHead(ctx, C);
    if (face) {
        drawEye(ctx, C, 'l', P.eyes, P.look, P.big); drawEye(ctx, C, 'r', P.eyes, P.look, P.big);
        drawMouth(ctx, C, P.mouth);
        if (P.brows) drawBrows(ctx, C);
    }
    if (X.head) X.head(ctx);
    ctx.restore();
    arms('front');
    ctx.restore();
}
