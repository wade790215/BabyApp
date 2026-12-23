// 工地的三台機械（挖土機、推土機、吊車）和它們的道具（砂石車、土、箱子、吊鉤）怎麼畫（2026-12-14）。
// 只用 canvas 2D 的路徑，不靠任何程式庫——跟 bear.js 一樣，所以兩邊都拿它來畫：
//   tools/machine-rig.py     把每一片單獨畫出來、切好，寫成 App 的圖（web/assets/site/mach_*.png）和位置表（web/src/modules/age2-4/machinerig.js）
//   props-site.js            場景裡停著的那三台紙卡機械（首頁戶外的工地那一頁），所以場景裡看到的跟點進去操作的是同一台
// 座標是每台機械自己的「設計座標」：像素、原點左上、y 往下；UNIT 個像素＝ App 裡的 1 S（工地畫面的長度單位）。
// 角度一律「逆時針為正、度」，0＝畫出來的那個休息姿勢。
//
// 一台機械＝ MACHINES 裡的一筆：
//   size    設計框 [寬, 高]；ground 輪子、履帶底的 y；origin 這台「站在哪」的那一點（App 把它對到場地座標的 x）
//   joints  關節。hinge＝繞 at 轉（min／max 度）；slide＝沿 axis（設計座標的單位向量）滑（min／max 像素）；parent＝掛在哪個關節底下
//   parts   照疊放順序（後 → 前）。joint＝這一片跟著哪個關節動（沒寫＝車子本身）；
//           draw(c, C) 把它畫在休息姿勢的位置；strut＝一支油壓缸（兩個長方塊，App 用色塊畫，不出圖）；slot＝App 自己放東西的空位（鏟斗裡的土）
//   points  特別的點（休息姿勢時的位置＋它跟著哪個關節）
// 要改樣子、改關節範圍都改這裡，再跑 python tools/machine-rig.py（位置表不要手改）。
export const UNIT = 1000;

// 顏色照卡片那三張（web/assets/cards/construction_*.png）：黃、橘、深藍灰、淡藍的窗。
export const MACHINE_COLORS = {
    yellow: '#f8cf2a', yellowDeep: '#e9b91c', orange: '#f58423', orangeDeep: '#de6c12',
    navy: '#3a4560', slate: '#56627e', steel: '#8d98ad', glass: '#9fd4f0', white: '#fff8e6',
    green: '#4fb873', greenDeep: '#379a5a',
    dirt: '#c99a6b', dirtLight: '#ddb588', dirtDark: '#b5845a',
    red: '#ef7a63', redDeep: '#d85f4a', blue: '#6fb1e6', blueDeep: '#4d93cb', leaf: '#7fcb8a', leafDeep: '#5cae6a', sun: '#f6c544', sunDeep: '#dda72a',
};

const rad = (d) => d * Math.PI / 180;
/** 從 p 往「逆時針 deg 度」的方向走 len（設計座標 y 往下，所以 y 是減的）。 */
export const polar = (p, len, deg) => [p[0] + len * Math.cos(rad(deg)), p[1] - len * Math.sin(rad(deg))];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const round1 = (v) => Math.round(v * 10) / 10;

// ---- 路徑（只加進現在的 path、不 fill；每一塊都是順時針，疊在一起才不會互相挖洞） -----------------------------------
const P = {
    circle(c, x, y, r) { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); c.closePath(); },
    rect(c, x, y, w, h, r = 0) { if (r > 0) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); },
    /** 多邊形；r > 0 的話每個角修圓。 */
    poly(c, pts, r = 0) {
        let area = 0;
        for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
        const q = area < 0 ? pts.slice().reverse() : pts, n = q.length;
        if (!(r > 0)) { q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); return; }
        for (let i = 0; i < n; i++) {
            const prev = q[(i + n - 1) % n], cur = q[i], next = q[(i + 1) % n];
            const k0 = Math.min(r, dist(prev, cur) / 2) / (dist(prev, cur) || 1), k1 = Math.min(r, dist(cur, next) / 2) / (dist(cur, next) || 1);
            const a = mix(cur, prev, k0), b = mix(cur, next, k1);
            if (i) c.lineTo(a[0], a[1]); else c.moveTo(a[0], a[1]);
            c.quadraticCurveTo(cur[0], cur[1], b[0], b[1]);
        }
        c.closePath();
    },
    /** 一節手臂：兩頭是圓、中間直直接起來（兩頭的粗細可以不一樣）。 */
    limb(c, a, b, ra, rb) {
        P.circle(c, a[0], a[1], ra); P.circle(c, b[0], b[1], rb);
        const d = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(d), ny = Math.cos(d);
        P.poly(c, [[a[0] + nx * ra, a[1] + ny * ra], [b[0] + nx * rb, b[1] + ny * rb], [b[0] - nx * rb, b[1] - ny * rb], [a[0] - nx * ra, a[1] - ny * ra]]);
    },
};
/** 一個顏色畫一次：fn 裡面用 P.* 加路徑。 */
const fill = (c, color, fn) => { c.fillStyle = color; c.beginPath(); fn(); c.fill(); };

/** 輪子：深色的胎、淺色的輪框、四個小圓孔（轉的時候看得出來在轉）。 */
function wheel(c, C, x, y, r) {
    fill(c, C.navy, () => P.circle(c, x, y, r));
    fill(c, C.hub, () => P.circle(c, x, y, r * 0.52));
    fill(c, C.pin, () => { for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; P.circle(c, x + Math.cos(a) * r * 0.28, y + Math.sin(a) * r * 0.28, r * 0.1); } P.circle(c, x, y, r * 0.1); });
}
/** 履帶：外圈深色、裡面淺一階、兩頭的大輪和中間的小輪（都不轉）。 */
function track(c, C, x, y, w, h) {
    fill(c, C.navy, () => P.rect(c, x, y, w, h, h / 2));
    fill(c, C.tread, () => P.rect(c, x + 24, y + 24, w - 48, h - 48, (h - 48) / 2));
    const r = h / 2 - 34;
    fill(c, C.pin, () => { P.circle(c, x + h / 2, y + h / 2, r); P.circle(c, x + w - h / 2, y + h / 2, r); for (const k of [0.36, 0.5, 0.64]) P.circle(c, x + w * k, y + h - 52, 20); });
    fill(c, C.hub, () => { P.circle(c, x + h / 2, y + h / 2, r * 0.42); P.circle(c, x + w - h / 2, y + h / 2, r * 0.42); });
}

// ---- 挖土機 ------------------------------------------------------------------------------------------------------
const DG = (() => {
    const G = 1340, TX = 570;                                     // 地面、履帶的正中間
    const B = [TX + 320, G - 500];                                // 大臂接車身
    const L1 = 950, L2 = 750, A1 = 38, A2 = -80, AB = -110;      // 大臂、小臂的長度；休息時大臂、小臂、鏟斗（關節 → 齒尖）各朝哪
    const E = polar(B, L1, A1), W = polar(E, L2, A2);            // 手肘、手腕
    const K = polar(mix(B, E, 0.46), 95, A1 + 90);               // 大臂中間往上拱的那一點
    const TAIL = polar(E, 135, A2 + 180);                        // 小臂在手肘後面多出來的那一截（油壓缸推這裡）
    // 鏟斗：自己的座標 u＝關節往齒尖、v＝u 逆時針轉 90 度（背面圓的那一側）；開口在 -v 那一側（朝著車子）
    const bk = (u, v) => { const p = polar(W, u, AB); return polar(p, v, AB + 90); };
    const LIP = bk(-34, -62), TIP = bk(246, -44);
    return {
        G, TX, B, E, W, K, TAIL, L1, L2, A1, A2, AB, bk, LIP, TIP,
        mouth: mix(LIP, TIP, 0.5), mouthTilt: Math.atan2(-(TIP[1] - LIP[1]), TIP[0] - LIP[0]) * 180 / Math.PI,
        boomStrut: { from: [TX + 372, G - 330], to: mix(B, K, 0.66) },
        stickStrut: { from: polar(K, 22, A1 + 90), to: TAIL },
        bucketStrut: { from: polar(polar(E, 150, A2), 30, A2 + 90), to: bk(-18, 64) },
    };
})();

const digger = {
    size: [2000, 1400], ground: DG.G, origin: [DG.TX, DG.G],
    joints: {
        house: { type: 'hinge', at: [DG.TX, DG.G - 250], min: -3, max: 2 },                 // 整個上半身點頭（鏟下去的時候）
        boom: { type: 'hinge', parent: 'house', at: DG.B, min: -53, max: 27 },
        stick: { type: 'hinge', parent: 'boom', at: DG.E, min: -46, max: 96 },
        bucket: { type: 'hinge', parent: 'stick', at: DG.W, min: -140, max: 90 },
    },
    parts: [
        { id: 'stick_strut', joint: 'boom', strut: { joint: 'stick', ...DG.stickStrut } },
        { id: 'boom_strut', joint: 'house', strut: { joint: 'boom', ...DG.boomStrut } },
        { id: 'boom', joint: 'boom', draw(c, C) {
            fill(c, C.arm, () => { P.limb(c, DG.B, DG.K, 78, 68); P.limb(c, DG.K, DG.E, 68, 54); });
            fill(c, C.pin, () => { P.circle(c, DG.E[0], DG.E[1], 20); });
        } },
        { id: 'track', draw(c, C) {
            track(c, C, DG.TX - 450, DG.G - 190, 900, 190);
            fill(c, C.slate, () => P.rect(c, DG.TX - 120, DG.G - 262, 240, 84, 16));       // 轉盤
        } },
        { id: 'house', joint: 'house', draw(c, C) {
            const { TX, G } = DG;
            fill(c, C.body, () => { P.rect(c, TX - 410, G - 480, 830, 240, 60); P.rect(c, TX - 410, G - 570, 350, 200, 56); P.rect(c, TX + 20, G - 770, 340, 360, 56); });
            fill(c, C.trim, () => { P.rect(c, TX - 410, G - 312, 830, 72, 36); });          // 車身下緣深一階的一條
            fill(c, C.glass, () => P.rect(c, TX + 62, G - 728, 256, 176, 34));
            fill(c, C.trim, () => { for (const x of [-350, -290, -230]) P.rect(c, TX + x, G - 520, 26, 86, 13); });   // 引擎蓋的散熱孔
            fill(c, C.pin, () => P.circle(c, DG.boomStrut.from[0], DG.boomStrut.from[1], 18));
        } },
        { id: 'bucket_strut', joint: 'stick', strut: { joint: 'bucket', ...DG.bucketStrut } },
        { id: 'stick', joint: 'stick', draw(c, C) {
            fill(c, C.body, () => { P.limb(c, DG.TAIL, DG.E, 36, 56); P.limb(c, DG.E, DG.W, 56, 40); });
            fill(c, C.pin, () => { P.circle(c, DG.E[0], DG.E[1], 20); P.circle(c, DG.TAIL[0], DG.TAIL[1], 14); P.circle(c, DG.W[0], DG.W[1], 16); });
        } },
        { id: 'load', joint: 'bucket', slot: true },                                         // 鏟斗裡的土（App 放；畫在鏟斗後面，只露出高過開口的那一截）
        { id: 'bucket', joint: 'bucket', draw(c, C) {
            const b = DG.bk;
            fill(c, C.scoop, () => P.poly(c, [DG.LIP, DG.TIP, b(236, 26), b(196, 128), b(106, 182), b(14, 166), b(-60, 96)], 36));
            fill(c, C.scoopEdge, () => P.poly(c, [DG.TIP, b(236, 26), b(206, 20), b(214, -40)], 8));   // 齒
            fill(c, C.hub, () => P.circle(c, DG.W[0], DG.W[1], 15));
        } },
    ],
    points: {
        tip: { at: DG.TIP, joint: 'bucket' }, mouth: { at: DG.mouth, joint: 'bucket' }, wrist: { at: DG.W, joint: 'stick' }, elbow: { at: DG.E, joint: 'boom' },
        shoulder: { at: DG.B, joint: 'house' },
    },
    info: { L1: DG.L1, L2: DG.L2, boomRest: DG.A1, stickRest: DG.A2, bucketRest: DG.AB, mouthTilt: round1(DG.mouthTilt) },
};

// ---- 推土機 ------------------------------------------------------------------------------------------------------
const DZ = (() => {
    const G = 850, TX = 610;                                      // 地面、履帶的正中間
    const PV = [TX + 60, G - 170];                                // 推桿接車身（抬鏟刀繞這裡轉）
    return { G, TX, PV, wheels: [TX - 330, TX, TX + 330], back: [TX + 560, G - 150], strut: { from: [TX + 340, G - 440], to: [TX + 566, G - 330] }, blade: [TX + 712, G] };
})();

const dozer = {
    size: [1500, 930], ground: DZ.G, origin: [DZ.TX, DZ.G],
    joints: {
        wheel1: { type: 'hinge', at: [DZ.wheels[0], DZ.G - 115], spin: true },
        wheel2: { type: 'hinge', at: [DZ.wheels[1], DZ.G - 115], spin: true },
        wheel3: { type: 'hinge', at: [DZ.wheels[2], DZ.G - 115], spin: true },
        lift: { type: 'hinge', at: DZ.PV, min: 0, max: 9 },                                 // 0＝鏟刀貼地，往上抬
    },
    parts: [
        { id: 'track', draw(c, C) {
            fill(c, C.navy, () => P.rect(c, DZ.TX - 460, DZ.G - 230, 920, 230, 115));
            fill(c, C.tread, () => P.rect(c, DZ.TX - 436, DZ.G - 206, 872, 182, 91));
        } },
        ...[0, 1, 2].map((i) => ({ id: 'wheel' + (i + 1), art: 'wheel', joint: 'wheel' + (i + 1), draw(c, C) { wheel(c, C, DZ.wheels[i], DZ.G - 115, 74); } })),
        { id: 'lift_strut', strut: { joint: 'lift', ...DZ.strut } },
        { id: 'body', draw(c, C) {
            const { TX, G } = DZ;
            fill(c, C.navy, () => P.rect(c, TX + 196, G - 670, 46, 170, 16));                 // 排氣管
            fill(c, C.body, () => { P.rect(c, TX - 400, G - 540, 800, 350, 64); P.rect(c, TX - 372, G - 790, 400, 330, 56); });
            fill(c, C.trim, () => P.rect(c, TX - 400, G - 268, 800, 78, 39));
            fill(c, C.glass, () => P.rect(c, TX - 326, G - 746, 300, 186, 34));
            fill(c, C.trim, () => { for (const x of [150, 214, 278]) P.rect(c, TX + x, G - 480, 28, 96, 14); });
        } },
        { id: 'arm', joint: 'lift', draw(c, C) {
            fill(c, C.navy, () => P.limb(c, DZ.PV, DZ.back, 40, 32));
            fill(c, C.hub, () => P.circle(c, DZ.PV[0], DZ.PV[1], 18));
        } },
        { id: 'blade', joint: 'lift', draw(c, C) {
            const { TX, G } = DZ;
            fill(c, C.blade, () => P.poly(c, [[TX + 530, G - 404], [TX + 590, G - 414], [TX + 622, G - 230], [TX + 712, G - 14], [TX + 700, G], [TX + 548, G], [TX + 524, G - 120]], 22));
            fill(c, C.bladeEdge, () => P.poly(c, [[TX + 604, G - 56], [TX + 712, G - 14], [TX + 700, G], [TX + 548, G], [TX + 540, G - 44]], 10));
        } },
    ],
    points: { blade: { at: DZ.blade, joint: 'lift' }, top: { at: [DZ.TX + 590, DZ.G - 414], joint: 'lift' } },
    info: { wheelRadius: 74 },
};

// ---- 吊車 --------------------------------------------------------------------------------------------------------
const CR = (() => {
    const G = 1380, CX = 800;                                     // 地面、底盤的正中間
    const PV = [CX - 370, G - 548], A = 40;                       // 吊臂的根、休息時吊臂朝哪
    const along = (s, off = 0) => polar(polar(PV, s, A), off, A + 90);
    return { G, CX, PV, A, along, tip: along(1075), strut: { from: [CX - 70, G - 420], to: along(520, -24) } };
})();
/** 吊臂的一節：沿著吊臂的方向從 s0 到 s1、半寬 h0 → h1。 */
const boomSection = (c, s0, s1, h0, h1) => P.poly(c, [CR.along(s0, h0), CR.along(s1, h1), CR.along(s1, -h1), CR.along(s0, -h0)], 14);
const AXIS = [Math.cos(rad(CR.A)), -Math.sin(rad(CR.A))];

const crane = {
    size: [1650, 1440], ground: CR.G, origin: [CR.CX, CR.G],
    joints: {
        luff: { type: 'hinge', at: CR.PV, min: -30, max: 12 },                              // 吊臂抬高、放低
        ext1: { type: 'slide', parent: 'luff', axis: AXIS, min: 0, max: 700 },               // 第二節伸出去
        ext2: { type: 'slide', parent: 'ext1', axis: AXIS, min: 0, max: 700 },               // 第三節再伸出去
    },
    parts: [
        { id: 'boom2', joint: 'ext2', draw(c, C) {
            fill(c, C.body, () => boomSection(c, 240, 1060, 27, 24));
            fill(c, C.navy, () => P.circle(c, CR.tip[0], CR.tip[1], 42));                      // 最末端的滑輪
            fill(c, C.hub, () => P.circle(c, CR.tip[0], CR.tip[1], 17));
        } },
        { id: 'boom1', joint: 'ext1', draw(c, C) { fill(c, C.arm, () => boomSection(c, 200, 1020, 37, 34)); } },
        { id: 'luff_strut', strut: { joint: 'luff', ...CR.strut } },
        { id: 'boom0', joint: 'luff', draw(c, C) {
            fill(c, C.body, () => { boomSection(c, -40, 1000, 52, 46); P.circle(c, CR.PV[0], CR.PV[1], 60); });
            fill(c, C.trim, () => boomSection(c, 944, 1000, 50, 46));                          // 第一節口上的一圈
        } },
        { id: 'chassis', draw(c, C) {
            const { CX, G } = CR;
            fill(c, C.navy, () => { for (const x of [-560, 150]) { P.rect(c, CX + x - 17, G - 150, 34, 136); P.rect(c, CX + x - 52, G - 26, 104, 26, 10); } });   // 兩支撐腳
            fill(c, C.body, () => { P.rect(c, CX - 650, G - 270, 1300, 140, 44); P.rect(c, CX + 330, G - 580, 350, 450, 60); });                            // 底盤、前面的駕駛室
            fill(c, C.trim, () => P.rect(c, CX - 650, G - 176, 1300, 46, 23));
            fill(c, C.glass, () => P.poly(c, [[CX + 420, G - 530], [CX + 590, G - 530], [CX + 646, G - 360], [CX + 420, G - 360]], 28));
            fill(c, C.navy, () => P.rect(c, CX + 656, G - 226, 44, 80, 14));                   // 保險桿
            for (const x of [-430, -190, 430]) wheel(c, C, CX + x, G - 104, 104);
        } },
        { id: 'turret', draw(c, C) {
            const { CX, G } = CR;
            fill(c, C.slate, () => P.rect(c, CX - 330, G - 300, 300, 44, 12));                // 轉台
            fill(c, C.navy, () => P.rect(c, CX - 520, G - 470, 110, 190, 30));                 // 後面的配重
            fill(c, C.body, () => { P.rect(c, CX - 460, G - 530, 480, 250, 54); P.rect(c, CX - 250, G - 660, 270, 290, 50); P.poly(c, [[CX - 420, G - 500], [CX - 240, G - 650], [CX - 200, G - 500]]); });   // 最後那塊三角：吊臂、轉台、駕駛室中間不留洞
            fill(c, C.glass, () => P.rect(c, CX - 214, G - 624, 198, 158, 30));
            fill(c, C.trim, () => P.rect(c, CX - 460, G - 340, 480, 60, 30));
            fill(c, C.pin, () => P.circle(c, CR.PV[0] + 40, CR.PV[1] + 46, 20));                 // 吊臂的插銷（畫在轉台上，吊臂在它後面）
        } },
    ],
    points: { tip: { at: CR.tip, joint: 'ext2' }, pivot: { at: CR.PV } },
    info: { boomRest: CR.A, reach0: 1075 },
};

// ---- 砂石車（挖土機那一頁的道具；跟機械同一種格式，輪子會轉） -----------------------------------------------------------
const TK = (() => { const G = 720, CX = 480; return { G, CX, wheels: [CX - 250, CX + 250], bed: [CX - 420, G - 500, CX + 110, G - 210] }; })();
const truck = {
    size: [960, 800], ground: TK.G, origin: [TK.CX, TK.G],
    joints: {
        wheelR: { type: 'hinge', at: [TK.wheels[0], TK.G - 96], spin: true },
        wheelF: { type: 'hinge', at: [TK.wheels[1], TK.G - 96], spin: true },
    },
    parts: [
        { id: 'bed_back', draw(c, C) { fill(c, C.bedIn, () => P.poly(c, [[TK.CX - 440, TK.G - 520], [TK.CX + 130, TK.G - 520], [TK.CX + 110, TK.G - 240], [TK.CX - 400, TK.G - 240]], 26)); } },
        { id: 'load', slot: true },                                                           // 車斗裡的土（App 放）
        { id: 'bed_front', draw(c, C) {
            fill(c, C.bed, () => P.poly(c, [[TK.CX - 452, TK.G - 452], [TK.CX + 142, TK.G - 452], [TK.CX + 116, TK.G - 196], [TK.CX - 404, TK.G - 196]], 30));
            fill(c, C.bedTrim, () => { for (const x of [-290, -150, -10]) P.rect(c, TK.CX + x - 12, TK.G - 420, 24, 190, 12); });
        } },
        { id: 'body', draw(c, C) {
            const { CX, G } = TK;
            fill(c, C.navy, () => P.rect(c, CX - 420, G - 216, 840, 72, 24));                  // 底盤
            fill(c, C.body, () => P.poly(c, [[CX + 150, G - 470], [CX + 350, G - 470], [CX + 440, G - 290], [CX + 440, G - 150], [CX + 150, G - 150]], 44));   // 駕駛室
            fill(c, C.glass, () => P.poly(c, [[CX + 210, G - 424], [CX + 328, G - 424], [CX + 392, G - 296], [CX + 210, G - 296]], 24));
            fill(c, C.trim, () => P.rect(c, CX + 150, G - 206, 290, 56, 28));
        } },
        { id: 'wheel_r', art: 'wheel', joint: 'wheelR', draw(c, C) { wheel(c, C, TK.wheels[0], TK.G - 96, 96); } },
        { id: 'wheel_f', art: 'wheel', joint: 'wheelF', draw(c, C) { wheel(c, C, TK.wheels[1], TK.G - 96, 96); } },
    ],
    points: { bedL: { at: [TK.bed[0], TK.bed[1]] }, bedR: { at: [TK.bed[2], TK.bed[3]] }, rim: { at: [TK.CX - 150, TK.G - 452] } },
    info: { wheelRadius: 96 },
};

export const MACHINES = { digger, dozer, crane, truck };
/** 會寫進 App 位置表的那幾台（順序＝工具畫的順序）。 */
export const MACHINE_IDS = ['digger', 'dozer', 'crane', 'truck'];

// ---- 道具：土、箱子、吊鉤（一樣一張圖；size 是畫布，畫的東西底貼著畫布的底、左右置中） -------------------------------------
function mound(c, C, w, h, bumps) {
    const cx = w / 2;
    fill(c, C.dirt, () => { c.moveTo(0, h); c.bezierCurveTo(w * 0.06, h * 0.3, w * 0.3, 0, cx, 0); c.bezierCurveTo(w * 0.7, 0, w * 0.94, h * 0.3, w, h); c.closePath(); });
    fill(c, C.dirtLight, () => c.ellipse(cx - w * 0.14, h * 0.34, w * 0.17, h * 0.13, -0.5, 0, Math.PI * 2));
    fill(c, C.dirtDark, () => { for (const [u, v, r] of bumps) P.circle(c, w * u, h * v, w * r); });
}
const crate = (main, deep) => ({
    size: [280, 320], ring: [140, 36],                                                        // ring＝吊環頂（鉤子勾這裡）；箱子本身是底下 260 見方
    draw(c, C) {
        c.save(); c.strokeStyle = C.navy; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.arc(140, 64, 38, Math.PI, 0); c.stroke(); c.restore();   // 吊環
        fill(c, C[main], () => P.rect(c, 10, 60, 260, 260, 30));
        fill(c, C[deep], () => { P.rect(c, 10, 60, 260, 46, 23); P.rect(c, 10, 274, 260, 46, 23); P.rect(c, 117, 60, 46, 260); });
        fill(c, C.white, () => P.circle(c, 140, 190, 30));
    },
});
export const PROPS = {
    dirt_heap: { size: [700, 400], draw(c, C) { mound(c, C, 700, 400, [[0.62, 0.5, 0.022], [0.3, 0.72, 0.026], [0.74, 0.8, 0.02], [0.48, 0.84, 0.018], [0.2, 0.9, 0.016]]); } },
    dirt_load: { size: [300, 170], draw(c, C) { mound(c, C, 300, 170, [[0.64, 0.56, 0.03], [0.34, 0.78, 0.028]]); } },
    dirt_clump: { size: [90, 80], draw(c, C) { fill(c, C.dirt, () => { c.ellipse(45, 42, 40, 34, 0.3, 0, Math.PI * 2); }); fill(c, C.dirtDark, () => P.circle(c, 56, 50, 9)); } },
    crate_red: crate('red', 'redDeep'), crate_yellow: crate('sun', 'sunDeep'), crate_blue: crate('blue', 'blueDeep'), crate_green: crate('leaf', 'leafDeep'),
    hook: {
        size: [150, 240], top: [75, 14], ring: [75, 188],                                     // top＝繩子接的地方；ring＝勾住吊環的那一點（鉤子彎的最底）
        draw(c, C) {
            c.save(); c.strokeStyle = C.navy; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath();
            c.moveTo(75, 96); c.lineTo(75, 118); c.bezierCurveTo(120, 128, 120, 200, 75, 200); c.bezierCurveTo(48, 200, 36, 182, 40, 162); c.stroke(); c.restore();
            fill(c, C.navy, () => P.poly(c, [[36, 10], [114, 10], [128, 70], [100, 104], [50, 104], [22, 70]], 16));
            fill(c, C.hub, () => P.circle(c, 75, 54, 19));
        },
    },
};
export const PROP_IDS = Object.keys(PROPS);

// ---- 顏色：哪一片用哪個顏色 -----------------------------------------------------------------------------------------
// 每個「用途」拿 MACHINE_COLORS 的哪一個顏色。PRINT 那幾個是印在車身上的細節（窗、輪框、插銷、深一階的邊）：
// 紙卡那邊（props-site.js）拿它分「這一筆是一層紙、還是印上去的」。
const COMMON = { navy: 'navy', slate: 'slate', tread: 'slate', hub: 'steel', pin: 'navy', glass: 'glass', white: 'white', dirt: 'dirt', dirtLight: 'dirtLight', dirtDark: 'dirtDark',
    red: 'red', redDeep: 'redDeep', blue: 'blue', blueDeep: 'blueDeep', leaf: 'leaf', leafDeep: 'leafDeep', sun: 'sun', sunDeep: 'sunDeep' };
const ROLES = {
    digger: { ...COMMON, body: 'yellow', trim: 'yellowDeep', arm: 'yellowDeep', scoop: 'slate', scoopEdge: 'navy' },
    crane: { ...COMMON, body: 'yellow', trim: 'yellowDeep', arm: 'yellowDeep' },
    dozer: { ...COMMON, body: 'orange', trim: 'orangeDeep', blade: 'orange', bladeEdge: 'orangeDeep' },
    truck: { ...COMMON, body: 'yellow', trim: 'yellowDeep', bed: 'green', bedTrim: 'greenDeep', bedIn: 'greenDeep' },
    props: COMMON,
};
export const PRINT_ROLES = ['tread', 'hub', 'pin', 'glass', 'white', 'trim', 'scoopEdge', 'bladeEdge', 'bedTrim', 'dirtLight', 'dirtDark', 'redDeep', 'blueDeep', 'leafDeep', 'sunDeep'];
/**
 * 每台機械自己的那一組顏色（body 車身、trim 深一階的邊、arm 手臂…）。顏色是「要用的那一刻」才拿的（getter）：
 * 紙卡那邊傳 wrap(用途, 色碼) 進來，把每一筆過一手它的 ink()。
 */
export function machineColors(id, wrap = null, base = MACHINE_COLORS) {
    const out = {};
    for (const [role, key] of Object.entries(ROLES[id] || COMMON)) Object.defineProperty(out, role, { enumerable: true, get: () => (wrap ? wrap(role, base[key]) : base[key]) });
    return out;
}
export const STRUT_COLORS = { cyl: MACHINE_COLORS.navy, rod: MACHINE_COLORS.steel };
export const STRUT_WIDTH = { cyl: 46, rod: 22 };

// ---- 運動：關節的鏈、把關節套到畫布、算一個點現在在哪 ------------------------------------------------------------------
/** 從車子本身到這個關節要經過哪幾個關節（外 → 內）。 */
export function chainOf(machine, joint) {
    const chain = [];
    for (let j = joint; j; j = machine.joints[j].parent) chain.unshift(j);
    return chain;
}
const clampJoint = (j, v) => (j.spin ? v : Math.max(j.min, Math.min(j.max, v)));
/** 把一串關節現在的值套到畫布上（之後畫的東西就在那個位置）。 */
function applyChain(c, machine, chain, pose) {
    for (const name of chain) {
        const j = machine.joints[name], v = pose[name] || 0;
        if (j.type === 'slide') c.translate(j.axis[0] * v, j.axis[1] * v);
        else { c.translate(j.at[0], j.at[1]); c.rotate(-rad(v)); c.translate(-j.at[0], -j.at[1]); }
    }
}
/** 休息姿勢時在 at 的那一點，套上一串關節之後在哪（設計座標）。App 的 sitekit.js 有同一套算法。 */
export function movePoint(machine, at, chain, pose) {
    let [x, y] = at;
    for (let i = chain.length - 1; i >= 0; i--) {
        const j = machine.joints[chain[i]], v = pose[chain[i]] || 0;
        if (j.type === 'slide') { x += j.axis[0] * v; y += j.axis[1] * v; continue; }
        const a = rad(v), dx = x - j.at[0], dy = -(y - j.at[1]);
        x = j.at[0] + dx * Math.cos(a) - dy * Math.sin(a); y = j.at[1] - (dx * Math.sin(a) + dy * Math.cos(a));
    }
    return [x, y];
}
/** 一支油壓缸的缸筒、活塞桿各多長：關節從 min 掃到 max，兩頭最近、最遠各多少，缸筒和桿都不能比最近的時候長。 */
export function strutSpan(machine, strut) {
    const j = machine.joints[strut.joint];
    let lo = Infinity, hi = 0;
    for (let i = 0; i <= 40; i++) {
        const d = dist(strut.from, movePoint(machine, strut.to, [strut.joint], { [strut.joint]: j.min + (j.max - j.min) * i / 40 }));
        lo = Math.min(lo, d); hi = Math.max(hi, d);
    }
    const len = Math.floor(lo * 0.96);
    return { lo: round1(lo), hi: round1(hi), cyl: len, rod: len, ok: len * 2 >= hi + 8 };
}
function drawStrut(c, machine, strut, pose, colors = STRUT_COLORS) {
    const span = strutSpan(machine, strut), to = movePoint(machine, strut.to, [strut.joint], pose), a = Math.atan2(to[1] - strut.from[1], to[0] - strut.from[0]);
    c.save(); c.translate(to[0], to[1]); c.rotate(a + Math.PI); c.fillStyle = colors.rod; c.fillRect(0, -STRUT_WIDTH.rod / 2, span.rod, STRUT_WIDTH.rod); c.restore();
    c.save(); c.translate(strut.from[0], strut.from[1]); c.rotate(a); c.fillStyle = colors.cyl; c.fillRect(0, -STRUT_WIDTH.cyl / 2, span.cyl, STRUT_WIDTH.cyl); c.restore();
}

/** 單獨畫一片（休息姿勢的位置；切片用）。 */
export function drawPart(c, id, partId, wrap = null) {
    const part = MACHINES[id].parts.find((p) => p.id === partId);
    if (!part || !part.draw) throw new Error('machines.js：' + id + ' 沒有可以畫的 ' + partId);
    part.draw(c, machineColors(id, wrap));
}
/**
 * 整台照一個姿勢畫出來。pose＝{ 關節: 值 }（沒寫的＝ 0），會夾到關節的範圍裡。
 * opts.wrap 顏色要過的那一手（紙卡用）；opts.struts: false 不畫油壓缸（紙卡用：缸和手臂中間圍出來的洞會被填成白紙）；opts.slot(c, partId) 畫 App 放東西的那個空位。
 */
export function drawMachine(c, id, pose = {}, opts = {}) {
    const machine = MACHINES[id], C = machineColors(id, opts.wrap), p = {};
    for (const [name, j] of Object.entries(machine.joints)) p[name] = clampJoint(j, pose[name] || 0);
    for (const part of machine.parts) {
        c.save(); applyChain(c, machine, chainOf(machine, part.joint), p);
        if (part.strut) { if (opts.struts !== false) drawStrut(c, machine, part.strut, p, opts.strutColors); }
        else if (part.slot) { if (opts.slot) opts.slot(c, part.id); }
        else part.draw(c, C);
        c.restore();
    }
}
export function drawProp(c, id, wrap = null) { PROPS[id].draw(c, machineColors('props', wrap)); }

/** 一個特別的點在這個姿勢下的位置（設計座標）。 */
export function pointAt(id, name, pose = {}) {
    const machine = MACHINES[id], pt = machine.points[name];
    return movePoint(machine, pt.at, chainOf(machine, pt.joint), pose);
}
