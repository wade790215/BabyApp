// 營地 3D 的天空和遠景：天空漸層＋雲、兩層遠山、一層遠林剪影、一隻盤旋的大冠鷲。規格 docs/specs/2026-12-30-營地天空森林與動植物.md 2.2、9.1。
// 純裝飾：不能點、什麼都不記。合計 5 個 mesh（5 個 draw call）、1,500 個三角形以內。
//
// createSky3d(kit, { cols }) → { group, layers, eagle, info, update(dt, o), eagleScreen(), dispose() }
//   update(dt, { target: {x, z}, tune: { dist, pitch, fov, up, radius }, show, move })   每幀叫；鏡頭擺好之後
//     show  屋外而且不是佈置鏡頭才 true；false＝整組不畫
//     move  家長設定的「會動的背景」；false＝雲和大冠鷲停在原地（不消失）
// skyLine(tune) → { top, horizon, at(v) }   純函式：在「鏡頭看的點那個 z 的直立平面」上，畫面最上緣、地平線、畫面高度 v（0＝最上緣）各是多高
// eagleAt(t) → { u, dv, yaw, bank }          純函式：盤旋第 t 秒的位置（u、dv 以畫面高度為單位，離盤旋中心多遠）；同一個 t 永遠一樣
//
// 怎麼疊：五個材質都不讀也不寫深度、renderOrder 最低，永遠最先畫，後面的院子直接蓋上去——所以隊員往南走、遠景跟著往南移的時候
// 不會插進院子裡。每幀把整組的 z 設成鏡頭看的點的 z：彎曲的中心也是那裡（LOG.z），所以山離中心的角度固定、在畫面上的高度就固定。
// 天空和大冠鷲放在正好是彎曲中心的那個平面上（不會被彎），高度照鏡頭算；遠山、遠林放在後面、跟著滾筒彎下去。
// 遠林下面接一大片草地色的裙襬：地圖最外面再過去沒有地面，露出來的是草色，不是天空。

/** 畫面上看得到的顏色（十六進位）。 */
export const SKY_COLORS = { top: 0xBFE8FF, low: 0xEFFAFF, cloud: 0xFFFFFF, far: 0xB0CDE8, mid: 0x8FC4BE, wood: 0x70B882, skirt: 0x8FD468, eagle: 0x5B3A22, eagleBand: 0xE9DCC0 };
/** 三層遠景：d＝離鏡頭看的點幾格、h＝最高多高、follow＝左右跟著鏡頭走幾成（越遠跟得越多，看起來越遠）。 */
export const SKY_LAYERS = { far: { d: 16, h: 5.2, follow: 0.95 }, mid: { d: 13, h: 3.0, follow: 0.85 }, wood: { d: 10.5, h: 1.25, follow: 0.6 } };
/** 大冠鷲：turn 一圈幾秒、span 翼展（畫面高度的幾成；1600×900 時 90 像素）、rx／ry 盤旋的橢圓（畫面高度的幾成）、
 *  near／mid 盤旋中心在畫面高度的幾成、side 中心離畫面正中間多遠（畫面高度的幾成，負＝左邊）、follow 左右跟著鏡頭走幾成、maxPitch 鏡頭往下看超過幾度就收起來（遠鏡頭 56）。
 *  mid、side、follow、rx 是掃過一遍挑的：家門口、北邊、西邊、沙灘四個地方，一圈裡沒被樹和小屋擋住的時間都過得了四成（改樹的位置要重量，camp-check 的 sky 段會講）。 */
export const EAGLE = { turn: 24, span: 0.1, rx: 0.15, ry: 0.012, near: 0.22, mid: 0.175, side: -0.12, follow: 0.88, maxPitch: 47 };
/** 雲：一個週期幾格、每秒飄幾格。 */
const CLOUD = { period: 16, speed: 0.05 };
const HALF = 30;                                    // 左右各畫多寬（格）：最寬的手機、走到最邊也不會露出邊
const DEG = Math.PI / 180;

export function skyLine(tune) {
    const p = tune.pitch * DEG, half = tune.fov * DEG / 2, dz = Math.cos(p) * tune.dist, cy = Math.sin(p) * tune.dist + tune.up;
    const at = v => cy + dz * Math.tan(-p + Math.atan(Math.tan(half) * (1 - 2 * v)));
    // 地平線：從鏡頭往滾筒（圓心在 (y −R, z 0)）拉切線
    const R = tune.radius, D = Math.hypot(cy + R, dz), elev = -(Math.atan2(cy + R, dz) - Math.asin(Math.min(1, R / D)));
    return { top: at(0), horizon: cy + dz * Math.tan(elev), v: (1 - Math.tan(elev + p) / Math.tan(half)) / 2, at };
}

export function eagleAt(t) {
    const a = (t / EAGLE.turn) * Math.PI * 2;
    // 畫面上順時針繞一個扁的橢圓；yaw＝頭朝哪（切線方向）、bank＝往圈裡側一點點
    return { u: Math.cos(a) * EAGLE.rx, dv: Math.sin(a) * EAGLE.ry, yaw: -a, bank: -0.22 + Math.sin(t * 1.3) * 0.03 };
}

export function createSky3d(kit, opts) {
    const T = kit.THREE, midX = ((opts && opts.cols) || 28) / 2, group = new T.Group();
    group.name = 'sky';
    const own = [], col = new T.Color();

    /** 一層：頂點、顏色、三角形各一串，最後一次建成 mesh。 */
    function builder() {
        const pos = [], color = [], index = [];
        const b = {
            v(x, y, z, hex) { col.set(hex); pos.push(x, y, z); color.push(col.r, col.g, col.b); return pos.length / 3 - 1; },
            tri(a, c, d) { index.push(a, c, d); },
            mesh(name, order) {
                const g = new T.BufferGeometry();
                g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
                g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
                g.setIndex(index);
                const m = new T.Mesh(g, kit.basic(0xffffff, { vertexColors: true, depthTest: false, depthWrite: false, fog: false, side: T.DoubleSide }));
                own.push(g, m.material);
                m.name = name;
                m.frustumCulled = false;
                m.renderOrder = order;
                m.userData.triangles = index.length / 3;
                group.add(m);
                return m;
            }
        };
        return b;
    }

    // 天空：y 0＝地平線、1＝畫面最上緣（每幀照鏡頭拉到那個高度）；往下多畫一截。雲畫在同一個 mesh 裡，排在漸層後面
    const S = builder(), W = HALF + CLOUD.period;
    const stops = [[-6, SKY_COLORS.low], [0, SKY_COLORS.low], [1, SKY_COLORS.top], [4, SKY_COLORS.top]];
    stops.forEach(([y, hex], i) => {
        const a = S.v(-W, y, 0, hex); S.v(W, y, 0, hex);
        if (i) { S.tri(a - 2, a - 1, a); S.tri(a - 1, a + 1, a); }
    });
    const puff = (x, y, rx, ry) => {                 // 上半圓鼓、下緣平：一朵雲三四個疊起來
        const n = 7, c = S.v(x, y, 0, SKY_COLORS.cloud);
        for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; const k = S.v(x + Math.cos(a) * rx, y + Math.sin(a) * ry, 0, SKY_COLORS.cloud); if (i) S.tri(c, k - 1, k); }
    };
    // [x, y, 大小]：y 是 0（地平線）～1（最上緣）之間
    const CLOUDS = [[1.5, 0.42, 0.8], [6.6, 0.6, 0.6], [11.8, 0.5, 0.7]];
    for (let x0 = -Math.ceil(W / CLOUD.period) * CLOUD.period; x0 < W; x0 += CLOUD.period) for (const [x, y, k] of CLOUDS) {
        const cx = x0 + x;
        if (cx < -W + 1 || cx > W - 1) continue;
        puff(cx - 0.42 * k, y, 0.34 * k, 0.13 * k); puff(cx, y, 0.42 * k, 0.22 * k); puff(cx + 0.44 * k, y, 0.36 * k, 0.15 * k);
    }
    const sky = S.mesh('skyDome', -100);

    // 遠山：上緣幾個固定的波疊起來，最高剛好是 h
    function ridge(name, L, hex, order, seed, low) {
        const b = builder(), n = 72, raw = [];
        for (let i = 0; i <= n; i++) {
            const x = -HALF + 2 * HALF * i / n;
            raw.push(Math.sin(x * 0.42 + seed) * 0.5 + Math.sin(x * 0.93 + seed * 2.3) * 0.3 + Math.sin(x * 1.9 + seed * 0.7) * 0.12);
        }
        const lo = Math.min.apply(null, raw), hi = Math.max.apply(null, raw);
        raw.forEach((r, i) => {
            const x = -HALF + 2 * HALF * i / n, y = L.h * (low + (1 - low) * (r - lo) / (hi - lo));
            const a = b.v(x, y, -L.d, hex); b.v(x, -1, -L.d, hex);
            if (i) { b.tri(a - 2, a - 1, a); b.tri(a - 1, a + 1, a); }
        });
        return b.mesh(name, order);
    }
    const far = ridge('skyFar', SKY_LAYERS.far, SKY_COLORS.far, -99, 1.1, 0.52);
    const mid = ridge('skyMid', SKY_LAYERS.mid, SKY_COLORS.mid, -98, 4.2, 0.35);

    // 遠林：一顆一顆的樹冠（圓頂一個接一個），下面是草色的裙襬
    const w = builder(), L = SKY_LAYERS.wood;
    {
        const a = w.v(-HALF, -1, -L.d, SKY_COLORS.skirt); w.v(HALF, -1, -L.d, SKY_COLORS.skirt); w.v(-HALF, -15, -L.d, SKY_COLORS.skirt); w.v(HALF, -15, -L.d, SKY_COLORS.skirt);
        const base = w.v(-HALF, 0.62, -L.d, SKY_COLORS.wood); w.v(HALF, 0.62, -L.d, SKY_COLORS.wood); w.v(-HALF, -1, -L.d, SKY_COLORS.wood); w.v(HALF, -1, -L.d, SKY_COLORS.wood);
        w.tri(a, a + 2, a + 1); w.tri(a + 1, a + 2, a + 3);
        w.tri(base, base + 2, base + 1); w.tri(base + 1, base + 2, base + 3);
        const hs = [1, 0.8, 0.92, 0.72, 0.96, 0.84, 0.76], n = 6;
        for (let i = 0, x = -HALF; x < HALF; i++, x += 1.05) {
            const top = L.h * hs[i % hs.length], c = w.v(x, 0.5, -L.d, SKY_COLORS.wood);
            for (let j = 0; j <= n; j++) { const t = Math.PI * j / n; const k = w.v(x + Math.cos(t) * 0.72, 0.5 + Math.sin(t) * (top - 0.5), -L.d, SKY_COLORS.wood); if (j) w.tri(c, k - 1, k); }
        }
    }
    const wood = w.mesh('skyWood', -97);

    // 大冠鷲：張開翅膀從下面看的樣子，翼展 1、頭朝 +x；翅膀下面一道淺色的帶子（牠的特徵）
    const E = builder(), dark = SKY_COLORS.eagle, band = SKY_COLORS.eagleBand;
    const poly = (pts, hex) => { const k = pts.map(p => E.v(p[0], p[2] || 0, p[1], hex)); for (let i = 2; i < k.length; i++) E.tri(k[0], k[i - 1], k[i]); };
    poly([[0.2, 0], [0.13, 0.045], [-0.1, 0.045], [-0.16, 0], [-0.1, -0.045], [0.13, -0.045]], dark);                 // 身體和頭
    poly([[-0.12, 0], [-0.27, 0.085], [-0.3, 0], [-0.27, -0.085]], dark);                                             // 扇形的尾巴
    for (const s of [1, -1]) {
        poly([[0.1, 0.03 * s], [0.13, 0.26 * s, 0.02], [0.05, 0.5 * s, 0.07], [-0.05, 0.47 * s, 0.06], [-0.1, 0.24 * s, 0.02], [-0.08, 0.03 * s]], dark);
        poly([[-0.035, 0.1 * s, 0.004], [-0.02, 0.26 * s, 0.024], [-0.015, 0.44 * s, 0.058], [-0.045, 0.43 * s, 0.056], [-0.065, 0.24 * s, 0.024], [-0.065, 0.1 * s, 0.004]], band);
    }
    const eagle = E.mesh('skyEagle', -96);
    eagle.rotation.order = 'XYZ';                   // 先側（z）、再轉頭（y）、最後整隻往鏡頭這邊立起來（x）

    let cloudT = 0, eagleT = 0, at = eagleAt(0);
    const spot = { v: 0, u: 0 };                    // 大冠鷲中心在畫面的哪裡（v 由上往下 0～1；u＝離正中間幾個畫面高度）
    const layers = [sky, far, mid, wood];

    return {
        group, layers, eagle, sky,
        get info() { let t = 0; for (const m of group.children) t += m.userData.triangles; return { meshes: group.children.length, triangles: t, eagle: eagle.userData.triangles, visible: group.visible, eagleOn: group.visible && eagle.visible, cloudT, eagleT }; },
        /** 大冠鷲中心在畫面上的位置（v、u 見上面）；沒在畫的時候是 null。 */
        eagleScreen() { return group.visible && eagle.visible ? { u: spot.u, v: spot.v } : null; },
        /** 除錯：把盤旋的時間撥到第 t 秒（下一次 update 才會動過去）。 */
        setEagle(t) { eagleT = t; },
        update(dt, o) {
            group.visible = !!o.show;
            if (!o.show) return;
            const tune = o.tune, line = skyLine(tune), tx = o.target.x;
            if (o.move) { cloudT += dt; eagleT += dt; }
            group.position.set(tx, 0, o.target.z);
            // 天空：地平線～最上緣拉成 0～1；左右只移雲（漸層左右一樣，移了看不出來）
            sky.position.y = line.horizon;
            sky.scale.y = Math.max(0.05, line.top - line.horizon);
            const drift = (cloudT * CLOUD.speed - (tx - midX) * 0.05) % CLOUD.period;
            sky.position.x = drift;
            far.position.x = -(tx - midX) * (1 - SKY_LAYERS.far.follow);
            mid.position.x = -(tx - midX) * (1 - SKY_LAYERS.mid.follow);
            wood.position.x = -(tx - midX) * (1 - SKY_LAYERS.wood.follow);
            // 大冠鷲：遠鏡頭（往下看得多）沒有天空可以飛，收起來
            eagle.visible = tune.pitch < EAGLE.maxPitch;
            if (!eagle.visible) return;
            at = eagleAt(eagleT);
            const k = (tune.dist - 9.5) / 4.5, v = EAGLE.near + (EAGLE.mid - EAGLE.near) * Math.max(0, Math.min(1.2, k)) + at.dv;
            const y = line.at(v), p = tune.pitch * DEG, dz = Math.cos(p) * tune.dist, cy = Math.sin(p) * tune.dist + tune.up;
            const depth = dz * Math.cos(p) + (cy - y) * Math.sin(p), H = 2 * depth * Math.tan(tune.fov * DEG / 2);        // 那個深度一個畫面高是幾格
            const x = (EAGLE.side + at.u) * H - (tx - midX) * (1 - EAGLE.follow);
            spot.v = v; spot.u = x / H;
            eagle.position.set(x, y, 0);
            eagle.scale.setScalar(EAGLE.span * H);
            eagle.rotation.set(1.02, at.yaw, at.bank);
        },
        dispose() { for (const x of own) x.dispose(); own.length = 0; if (group.parent) group.parent.remove(group); }
    };
}
