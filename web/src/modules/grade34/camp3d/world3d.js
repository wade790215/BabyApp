// 營地 3D 的「世界」：把 camp3d/ 底下的零件（舞台、地面、樹石、固定物、隊員、擺設看板、地上的標記、鏡頭、點地面的數學）組起來。
// 畫面那一支（screens/campscreen3d.js）唯一碰得到的 3D 入口；存檔、每天的事、面板、聲音都不在這裡——這裡只負責「畫出來」和「手指點到哪」。
// 規格 docs/specs/2026-12-25-營地3D.md 第 2.2 節（介面以這支檔為準，跟規格不一樣、多出來的地方在下面標「規格沒有」）。
//
// 座標（跟原型一樣）：一格＝1 單位；地圖的 (c, r) 那一格的中心是 x = c+0.5、z = r+0.5；y 往上。
// 「格子單位小數 { x, y }」＝ 3D 的 (x, z)（y 就是地圖的列方向，往下＝往鏡頭這邊）。
// 手指的座標一律是 Pixi 的 global（e.global）；直拿平板時的 90 度由 stage.viewOf／globalOf 處理，這裡不用管。
//
// ---------------- 成員 ----------------
// createWorld3d({ map, pixi, report, look, def }) → world      建不起 WebGL 會丟錯（stage3d 丟的，原樣往外傳），呼叫的人接住退回 2D
//   map＝parseMap(CAMP_MAP) 的結果；pixi＝Pixi 的 Application；report(訊息)＝每幀出錯時叫（同一個錯只報一次）；
//   look＝隊員一開始的造型（可省）；def＝原始地圖資料（可省，預設 CAMP_MAP；地面和樹要用）【規格沒有 look、def】
//   舞台建好之後別的地方丟錯（例如建隊員時）：已經建的全部收掉（3D 畫布拿出 DOM、Pixi 背景回不透明）再把錯往外丟
// world.attach() / detach()        轉給 stage：顯示／收起 3D 畫布（Pixi 背景跟著透明／不透明）。離開營地時東西都留著，只是不畫
// world.active                      stage 是不是 attach 著【規格沒有】
// world.frame(dt, opts)             每幀叫一次：對齊大小、鏡頭、隊員姿勢、擺設、標記、固定物、遮擋、拖著的那一件、畫。
//                                   opts.render === false＝只更新不畫（測試推時間用）【opts 規格沒有】
//                                   每一段各自包 try/catch（一段壞了別段照跑、照樣畫），錯了走 report、同一個錯只報一次；畫圖的 try/catch 在 stage.render 裡
// ---- 隊員 ----
// world.hero.set(x, y, angle, moved)   畫面每幀把走路規則算出來的結果交進來：位置（格子單位小數）、面向角度（弧度，atan2(vx, vz)，0＝朝鏡頭）、
//                                       這一幀走了幾格。world 自己把 moved 累成走路的相位、決定 moving（走路動畫的份量），轉身走最短的那一邊、慢慢轉
// world.hero.place(x, y, angle)        直接站過去、直接轉好（不慢慢轉；開場、傳送用）【規格沒有】
// world.hero.play(name, opts) → 秒     轉給 hero3d（cheer、wave、nod、think、sad、surprised、dance、spin；認不得的回 0）
// world.hero.stop()                    轉給 hero3d：停掉正在播的動作（補間回原本的樣子）【規格沒有】
// world.hero.setLook(look, opts) → 這次重做了哪幾部分   轉給 hero3d（opts.spin＝換完轉一圈）
// world.hero.x / y / angle / face / moving / busy / height / inner（hero3d 回的那個物件）【除了 set／play／setLook 都是規格沒有】
// ---- 擺設（items3d 看板；id 是 find.id，不能用 '#' 開頭——'#plant'、'#visitor' 是保留給盆栽和訪客的） ----
// world.addItem(id, icon, c, r, { drop, onLand, size }) → bool    站在 (c+0.5, r+ITEM_Z)；drop ≥ 0＝延遲幾秒從上面落下，落地叫 onLand(id)
//                                       還在等著落下（看不到）的點不到；落下中的框跟著它現在的高度
// world.removeItem(id); world.hasItem(id)【hasItem 規格沒有】
// world.itemIds → [id…]                地上擺設的 id（照加進來的順序；不含盆栽、訪客）【規格沒有】
// world.placeItem(id, c, r)            搬到某一格（拖的時候每一格叫一次也可以）
// world.liftItem(id, h)                浮起來 h 單位（拖的時候 0.6；0＝放下）。浮著的那一件畫在最上面（帳篷、樹、隊員都擋不住它）
// world.cancelDrag()                   收尾：浮著的擺設全部放下（lift 歸零）、收掉 marks.decor。切模式、離開畫面時叫（不會把擺設搬回原本那一格，那是畫面的事）【規格沒有】
// world.dragging → [id…]               現在浮著（lift > 0）的擺設【規格沒有】
// world.bounce(id) / shake(id)         擺設、盆栽、訪客走 items3d；帳篷、告示板、營火、瓶子、石頭迷宮整組彈一下／晃一下（以自己的中心為支點）；'hero' 點頭
// world.wobble(on, exceptId)           佈置模式：地上的擺設輕輕搖（盆栽、訪客不搖——它們放在另一份 items3d 裡）
// ---- 固定物（id：tent、sign、fire、plant、bottle、visitor、ruins；位置照 campmap.js 的 places） ----
// world.setFixedActive(id, on)         瓶子、訪客出現／不見（其他的也可以藏，但平常不用）。訪客一開始是不見的、瓶子也是
// world.setFixedIcon(id, icon)         盆栽那一階的圖示、訪客是誰（表情符號）
// world.fixed → { id: { active, x, z, foot, icon } }   除錯用【規格沒有】
// world.sizeOf(id) → { w, h, d } | null   那一樣在世界裡的大小（格子單位：寬、高、進深），給畫面算腳下亮圈多大。
//                                       固定物照點得到的那個方塊；擺設、盆栽那一階、訪客照看板（d 是 0.2）；'hero' 照隊員【規格沒有】
// ---- 鏡頭 ----
// world.follow(x, y, { lead, snap })   平常鏡頭自己跟著隊員（不用每幀叫）。給 (x, y)＝改看那一點（一直到 follow(null)）；
//                                       follow(null)＝回去跟隊員；snap: true＝馬上跳過去不慢慢滑；lead＝往走路的方向多看幾格（預設 LEAD）
// world.setCameraMode('walk'|'decorate')   0.4 秒滑到佈置的俯視鏡頭（camera3d.js 的 DECOR_CAM）／滑回平常的，回來之後接著跟隊員。
//                                       怎麼連點、切到一半又切都一樣：'walk' 最後一定回到進佈置之前的那組平常鏡頭（近中遠、調過的 radius），'decorate' 一定到佈置那組
// world.cameraMode【規格沒有】
// world.panStart(global) / panMove(global) / panEnd()   佈置時抓著地面拖：按下去那一點的地面一直留在手指下面（panEnd 規格沒有，不叫也沒關係）
// world.edgeScroll(ex, ey, dt)         鏡頭往 (ex, ey) 捲：ex > 0 往右、ey > 0 往畫面上方；各是 -1～1，每秒 EDGE_SPEED 格
// world.edgeOf(global, margin) → { x, y }   手指離畫面邊 margin（預設 0.12）以內時該往哪捲（-1、0、1；直拿也對）【規格沒有】
// world.cameraTarget → { x, y }        鏡頭現在看的那一點（格子單位小數）
// world.rig                            camera3d 的 rig（tune／want／target、setCam(近中遠)）；除錯和調整面板用【規格沒有】
// ---- 標記 ----（world.marks 是一個物件，不是函式）
// world.marks.near(x, y, rx, ry) / near(null)    靠近的東西腳下會呼吸的黃圈（中心、半徑都是格子單位）
// world.marks.decor({ focus, cell, selected })   佈置的格線、綠格紅格（cell.ok）、選起來的黃圈（都是 {c, r}；null＝不畫）
// world.marks.inner                    marks3d 回的那個物件（除錯）【規格沒有】
// ---- 手指 ----
// world.pointAt(global) → { x, y } | null    手指下面的地面（格子單位小數；射線跟滾筒求交點，精確）；
//                                             沒打到地面（天空、彎得太後面）、或手指在 3D 畫布外面回 null
// world.cellAt(global) → { c, r } | null     在地圖裡才回（手指在畫布外面回 null）
// world.pick(global, kinds) → id | null       手指下面最前面的那一樣；kinds 是 ['item','fix','hero'] 的子集（省略＝全部）。樹和石頭不算
//                                              擺設回 find.id、固定物回 'tent' 等、隊員回 'hero'。
//                                              規則：先看螢幕框（寬鬆）裡有誰；手指那一點真的畫著誰（射線打到它的形狀、擺設看表情符號的不透明處），
//                                              就挑打到的裡面離鏡頭最近的那一個（＝跟畫出來的前後一致）；誰都沒打到（點在框裡的空白處），挑中心離鏡頭最近的
// world.screenOf(id) → { x, y } | null        那一樣東西中心的 Pixi global（擺設、固定物、'hero' 都可以；不見的、在鏡頭後面的回 null）
// world.screenOfPoint(x, y, h) → { x, y } | null   地上 (x, y) 高 h 的那一點的 Pixi global【規格沒有】
// world.boxOf(id) → { x0, y0, x1, y1, depth }     那一樣在 3D 畫布座標（沒轉的邏輯像素）上的框，pick 先用它挑候選；
//                                                  depth 越大越前面（＝負的「中心到鏡頭的距離」）【規格沒有】
// ---- 其他 ----
// world.faded → { tent: 透明度, …, trees: [第幾棵: 透明度…] }   遮擋：隊員走到帳篷、告示板、石頭迷宮、樹後面時那一樣變半透明（0.45）；樹最多同時 TREE_SLOTS 棵【規格沒有】
// world.info → stage.info 再加 { items, heroMeshes, mode, fallback: null }
// world.stage / camera / scene / THREE  除錯用【規格沒有】
// world.dispose()                      自己建的全部放掉（連舞台），之後不能再用
import { createStage3d } from './stage3d.js';
import { LOG, LOG_MAX, bendPoint } from './bend.js';
import { createGround } from './ground3d.js';
import { createProps, createPlaces, blobShadow } from './props3d.js';
import { CAMS, DECOR_CAM, createCameraRig } from './camera3d.js';
import { createItems3d } from './items3d.js';
import { createMarks3d } from './marks3d.js';
import { createHero } from './hero3d.js';
import { groundFromRay, pickBoxes, clampTarget } from './pick3d.js';
import { CAMP_MAP } from '../campmap.js';

const ITEM_Z = 0.55;            // 擺設站在格子裡多下面（0＝上緣、1＝下緣；2D 是 0.72，3D 的看板往後仰，0.55 看起來就在格子中間）
const ITEM_SIZE = 0.9;          // 擺設看板多大（格）
const ITEM_HIT_W = 0.84;        // 點得到的範圍：看板寬的幾成（items3d 的字是格子的 0.74，留一點寬鬆）
const ITEM_HIT_Y = [0.08, 0.9]; // 點得到的範圍：看板高的哪一段（從底邊算）
const ITEM_TILT = 0.3;          // items3d 的看板往後仰幾弧度（只在讀不到矩陣時用）
const PLANT_SIZE = 0.72, PLANT_LIFT = 0.2;      // 盆栽那一階的看板：多大、從多高開始（盆子的口）
const VISITOR_SIZE = 1.1;       // 訪客的看板（2D 是擺設的 1.25 倍）
const VISITOR_HOP = 3.2;        // 訪客每幾秒彈一下（2D 是一直輕輕搖，items3d 沒有單件搖，改成偶爾彈一下）
const HERO_W = 0.62;            // 隊員點得到的框多寬（格）
const LEAD = 0.6;               // 鏡頭往走路的方向多看幾格
const CAM_MARGIN = 3;           // 鏡頭看的點離地圖邊至少幾格
const MODE_TIME = 0.4;          // 平常↔佈置的鏡頭滑多久
const EDGE_SPEED = 7;           // 佈置時靠邊捲動，每秒幾格
const FADE_TO = 0.45;           // 擋住隊員時變多透明
const FADE_EASE = 10;
const TREE_SLOTS = 3;           // 最多同時幾棵樹變半透明（每棵多 4 個 draw call）
const TREE_NEAR = 4;            // 只看隊員前面幾格以內的樹
const TURN_EASE = 12;           // 轉身的快慢
const STRIDE = 5.2;             // 走一格，走路的相位走多少（跟原型一樣）
const BOUNCE_TIME = 0.3;
const DRAG_SHOW = 0.02;         // 浮起來超過這麼高，就另外畫一份在最上面
// 表情符號怎麼畫在一格裡：跟 items3d.js 的 paint／writeUV 同一組數字（點擊看不透明處、拖著的那一份都要畫得一模一樣）
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const CELL = 96, CELL_PAD = 1.5;

// 固定物點得到的框（3D 的長寬高，格）；中心 x、z 照 places 的格子（帳篷照 props3d 擺的位置）
const FIXED_BOX = {
    tent: { w: 2.4, h: 2.75, d: 2.2 },
    sign: { w: 1.0, h: 1.3, d: 0.4 },
    fire: { w: 1.0, h: 0.85, d: 1.0 },
    plant: { w: 0.8, h: 1.0, d: 0.55 },
    bottle: { w: 0.62, h: 0.85, d: 0.5 },
    visitor: { w: VISITOR_SIZE, h: VISITOR_SIZE, d: 0.4 },
    ruins: { w: 3.0, h: 1.55, d: 2.0 }
};
const FIXED_IDS = ['tent', 'sign', 'fire', 'plant', 'bottle', 'visitor', 'ruins'];
const FADES = ['tent', 'sign', 'ruins'];           // 高的、會擋住隊員的那幾樣
const RESERVED = { plant: '#plant', visitor: '#visitor' };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
function turnTo(from, to, k) {
    let d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return from + d * k;
}
const wrapAngle = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const camCopy = c => ({ dist: c.dist, pitch: c.pitch, fov: c.fov, up: c.up, radius: c.radius });

/** 一格裡畫一個表情符號（跟 items3d 一樣的字級、位置）。 */
function paintEmoji(g, icon, x, y) {
    g.clearRect(x, y, CELL, CELL);
    g.font = Math.round(CELL * 0.74) + 'px ' + EMOJI_FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#000';
    g.fillText(icon || '❔', x + CELL / 2, y + CELL * 0.54);
}

export function createWorld3d(opts) {
    const map = opts.map, pixi = opts.pixi, def = opts.def || CAMP_MAP;
    const reported = {};
    function fail(e, where) {
        const msg = '3D 世界（' + where + '）壞了：' + String((e && (e.stack || e.message)) || e);
        const key = where + '|' + String((e && e.message) || e);
        if (reported[key]) return;
        reported[key] = true;
        if (opts.report) opts.report(msg); else console.error(msg);
    }

    const stage = createStage3d({ pixi, report: opts.report });        // 建不起來會丟錯，原樣往外傳
    const built = [];               // 已經建好的零件（建到一半丟錯時要收掉的）
    try {
        return build();
    } catch (e) {
        for (let i = built.length - 1; i >= 0; i--) { try { built[i](); } catch (e2) { /* 已經壞了 */ } }
        try { stage.dispose(); } catch (e3) { /* 已經壞了 */ }
        throw e;
    }

    function build() {
    const kit = stage.kit, THREE = kit.THREE, scene = stage.scene;
    let disposed = false;
    const own = [];                // 自己建的 geometry／material／texture（dispose 用）
    const keep = x => { own.push(x); return x; };
    built.push(() => { for (const x of own) x.dispose(); own.length = 0; });

    // ---------- 鏡頭 ----------
    const camera = new THREE.PerspectiveCamera(CAMS.mid.fov, 1, 0.5, 200);
    const rig = createCameraRig(camera);
    const WALK_CAM = { dist: rig.want.dist, pitch: rig.want.pitch, fov: rig.want.fov, up: rig.want.up, radius: rig.tune.radius };
    const cam = {
        mode: 'walk',
        goal: null,                // follow(x, y) 給的點；null＝跟隊員
        lead: LEAD,
        tween: null,               // { t, from, to }
        back: null,                // 進佈置之前的平常鏡頭（回來用）
        pan: null                  // { x, z }：按下去那一點的地面
    };
    let view = { w: 1, h: 1 };
    function prepCamera() {
        const s = stage.sync();
        view = { w: s.w || 1, h: s.h || 1 };
        const aspect = view.w / view.h;
        if (Math.abs(camera.aspect - aspect) > 1e-6) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
        camera.updateMatrixWorld(true);
    }
    function setTarget(x, z) {                     // 直接把鏡頭看的點放到 (x, z)（夾在地圖裡），擺好 camera
        const t = clampTarget(x, z, map, CAM_MARGIN);
        rig.snap(t.x, t.z);
        camera.updateMatrixWorld(true);
    }

    // ---------- 世界 ----------
    const ground = createGround(map, def);
    built.push(() => ground.dispose());
    scene.add(ground.group);
    const props = createProps(map, def);
    built.push(() => props.dispose());
    scene.add(props.group);
    const places = createPlaces(map);
    built.push(() => places.dispose());
    scene.add(places.group);
    const items = createItems3d(kit, { capacity: 96 });
    built.push(() => items.dispose());
    scene.add(items.group);
    // 盆栽那一階和訪客放在另一份 items3d：wobble 只能排除一件，放在這裡就永遠不搖（多 2 個 draw call）
    const deco = createItems3d(kit, { capacity: 4, atlas: 2 * CELL, cell: CELL });
    built.push(() => deco.dispose());
    scene.add(deco.group);
    const marks = createMarks3d(kit);
    built.push(() => marks.dispose());
    scene.add(marks.group);

    // 瓶子：props3d 沒有，用幾個基本形狀組（材質一律走 kit，才會跟著彎）
    const bottle = new THREE.Group();
    const bottleArt = new THREE.Group();
    bottle.add(bottleArt);
    (function buildBottle() {
        const glass = keep(kit.lambert(0x9fe3d2, { transparent: true, opacity: 0.86 }));
        const paper = keep(kit.lambert(0xfff3d6)), cork = keep(kit.lambert(0xb98552));
        const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(keep(geo), mat); m.position.set(x, y, z); m.frustumCulled = false; bottleArt.add(m); return m; };
        add(new THREE.BoxGeometry(0.13, 0.22, 0.06), paper, 0, 0.23, 0);                 // 裡面捲起來的信
        add(new THREE.CylinderGeometry(0.16, 0.17, 0.34, 14), glass, 0, 0.2, 0);          // 瓶身
        const sh = add(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 0.37, 0);
        sh.scale.set(1, 0.55, 1);
        add(new THREE.CylinderGeometry(0.065, 0.07, 0.16, 10), glass, 0, 0.5, 0);         // 瓶頸
        add(new THREE.CylinderGeometry(0.075, 0.07, 0.08, 10), cork, 0, 0.6, 0);          // 軟木塞
        const sd = blobShadow(0.28, 0.16);
        keep(sd.geometry); keep(sd.material);
        sd.frustumCulled = false;
        bottle.add(sd);
    })();
    scene.add(bottle);

    // 固定物的位置
    const fixed = {};
    for (const id of FIXED_IDS) {
        const p = map.places[id];
        if (!p) continue;
        const cl = p.cells;
        fixed[id] = { id, place: p, x: cl[0] + cl[2] / 2, z: cl[1] + cl[3] / 2, foot: cl[1] + cl[3] - 0.12, active: !p.optional, icon: null, group: null, bounce: -1, shake: -1 };
    }
    const things = places.things;
    for (const id of ['tent', 'sign', 'fire', 'plant', 'ruins']) if (fixed[id] && things[id]) fixed[id].group = things[id];
    if (fixed.tent && things.tent) { fixed.tent.x = things.tent.position.x; fixed.tent.z = things.tent.position.z; }
    // 石頭迷宮的 Group 原點在格子的左後角：包一層原點在中心的，彈一下、晃一下才會以中心為支點
    if (fixed.ruins && things.ruins && things.ruins.parent) {
        const r = things.ruins, pivot = new THREE.Group();
        pivot.name = 'ruinsPivot';
        pivot.position.set(fixed.ruins.x, 0, fixed.ruins.z);
        r.parent.add(pivot);
        r.position.set(r.position.x - fixed.ruins.x, r.position.y, r.position.z - fixed.ruins.z);
        pivot.add(r);
        fixed.ruins.group = pivot;
    }
    if (fixed.bottle) { fixed.bottle.group = bottle; bottle.position.set(fixed.bottle.x, 0, fixed.bottle.z); }
    bottle.visible = !!(fixed.bottle && fixed.bottle.active);
    // 盆栽：藏起盆子上面的莖和兩片葉子，換成一張表情符號看板
    if (things.plant) {
        things.plant.children.forEach(m => {
            const g = m.geometry, t = g && g.type;
            if (t === 'SphereGeometry' || (t === 'CylinderGeometry' && g.parameters.radiusTop < 0.05)) m.visible = false;
        });
    }
    function plantIcon(icon) {
        const f = fixed.plant;
        if (!f) return;
        f.icon = icon || f.icon || '🌰';
        if (deco.has(RESERVED.plant)) { deco.setIcon(RESERVED.plant, f.icon); return; }
        deco.add(RESERVED.plant, f.icon, f.x, f.z + 0.02, { size: PLANT_SIZE });
        deco.lift(RESERVED.plant, PLANT_LIFT);
        deco.update(1, 0);          // 浮起來是慢慢追的，一開始直接放到盆子上（這一份只有盆栽和訪客）
    }
    plantIcon('🌰');
    function visitorShow(on) {
        const f = fixed.visitor;
        if (!f) return;
        f.active = !!on;
        if (on && !deco.has(RESERVED.visitor)) deco.add(RESERVED.visitor, f.icon || '🐢', f.x, f.z + 0.1, { size: VISITOR_SIZE });
        else if (!on && deco.has(RESERVED.visitor)) deco.remove(RESERVED.visitor);
    }
    const storeOf = id => (id === RESERVED.plant || id === RESERVED.visitor ? deco : items);

    // 遮擋要變透明的那幾樣：材質換成自己的一份（clone 不會帶 onBeforeCompile，自己接回去，才會跟著彎）
    const fades = {};
    for (const id of FADES) {
        const g = fixed[id] && fixed[id].group;
        if (!g) continue;
        const swap = new Map(), mats = [];
        g.traverse(o => {
            if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
            const m = o.material;
            if (m.transparent || m.depthWrite === false) return;        // 影子本來就是半透明的，不動
            let c = swap.get(m);
            if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; keep(c); swap.set(m, c); mats.push(c); }
            o.material = c;
        });
        swap.forEach((c, m) => m.dispose());
        fades[id] = { mats, alpha: 1, want: 1, see: false };
    }
    function setAlpha(f, a) {
        f.alpha = a;
        const see = a < 0.999;
        for (const m of f.mats) {
            m.opacity = see ? a : 1;
            if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
        }
        f.see = see;
    }

    // 樹的遮擋：擋住隊員的那一兩棵從整批（InstancedMesh）裡藏起來，換成單獨的半透明 mesh（材質走 kit，才會跟著彎）
    const treeSlots = [];
    for (let s = 0; s < TREE_SLOTS; s++) {
        const grp = new THREE.Group();
        grp.name = 'treeFade' + s;
        grp.visible = false;
        const meshes = [];
        for (let j = 0; j < 4; j++) {
            const m = new THREE.Mesh(undefined, keep(kit.lambert(0xffffff, { transparent: true, opacity: 1 })));
            m.matrixAutoUpdate = false;
            m.frustumCulled = false;
            m.visible = false;
            grp.add(m);
            meshes.push(m);
        }
        scene.add(grp);
        treeSlots.push({ grp, meshes, tree: -1, alpha: 1, want: 1 });
    }
    const treeList = props.trees || [];

    // ---------- 隊員 ----------
    const hero = createHero(kit, opts.look);
    built.push(() => hero.dispose());
    scene.add(hero.root);
    const hs = { x: map.home.c + 0.5, y: map.home.r + 0.5, angle: 0, face: 0, moved: 0, moving: 0, phase: 0, t: 0 };

    // ---------- 拖著的那一件：另外畫一份在最上面（不寫深度、不比深度、最後畫） ----------
    const dragCanvas = document.createElement('canvas');
    dragCanvas.width = dragCanvas.height = CELL;
    const dragTex = keep(new THREE.CanvasTexture(dragCanvas));
    dragTex.generateMipmaps = false;
    dragTex.minFilter = THREE.LinearFilter;
    dragTex.magFilter = THREE.LinearFilter;
    dragTex.colorSpace = THREE.SRGBColorSpace;
    const dragGeo = keep(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0));
    (function insetUV() {           // 跟 items3d 的 writeUV 一樣往內縮 1.5 像素
        const uv = dragGeo.attributes.uv, k = (CELL - 2 * CELL_PAD) / CELL, o = CELL_PAD / CELL;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, o + uv.getX(i) * k, o + uv.getY(i) * k);
        uv.needsUpdate = true;
    })();
    const dragMesh = new THREE.Mesh(dragGeo, keep(kit.basic(0xffffff, { map: dragTex, alphaTest: 0.5, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false })));
    dragMesh.matrixAutoUpdate = false;
    dragMesh.frustumCulled = false;
    dragMesh.renderOrder = 1000;
    dragMesh.visible = false;
    dragMesh.name = 'dragItem';
    scene.add(dragMesh);
    const drag = { id: null, icon: null };
    const lifted = new Set();       // liftItem 給過 h > 0、還沒放下的
    const iconOf = {};              // 擺設 id → 表情符號（拖的那一份、點擊看不透明處要用）

    // ---------- 投影 ----------
    const V = new THREE.Vector3(), O = new THREE.Vector3(), D = new THREE.Vector3();
    const M4 = new THREE.Matrix4(), P3 = new THREE.Vector3();
    /** 平的世界座標 → 3D 畫布座標（邏輯像素）；在鏡頭後面回 null。 */
    function toView(x, y, z) {
        bendPoint(x, y, z, V).project(camera);
        if (V.z > 1 || V.z < -1) return null;
        return { x: (V.x + 1) / 2 * view.w, y: (1 - V.y) / 2 * view.h };
    }
    /** 平的世界座標的一點彎過之後離鏡頭多遠；越大越後面。 */
    function camDist(x, y, z) {
        bendPoint(x, y, z, V);
        return V.distanceTo(camera.position);
    }
    function boxFromPoints(pts, depth) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0;
        for (const p of pts) {
            const s = toView(p[0], p[1], p[2]);
            if (!s) continue;
            n++;
            if (s.x < x0) x0 = s.x; if (s.x > x1) x1 = s.x;
            if (s.y < y0) y0 = s.y; if (s.y > y1) y1 = s.y;
        }
        return n ? { x0, y0, x1, y1, depth } : null;
    }
    /** 一個立著的方塊（中心 x、z，長寬高）的 8 個角投影成的框；depth＝負的「中心到鏡頭的距離」。 */
    function solidBox(x, z, w, h, d) {
        const pts = [];
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, h]) pts.push([x + sx * w / 2, y, z + sz * d / 2]);
        return boxFromPoints(pts, -camDist(x, h / 2, z));
    }
    /** 擺設那一件在 InstancedMesh 裡現在的矩陣（含落下、浮起、彈、晃、搖）。還在等著落下（縮成 0）、找不到的回 null。
     *  items3d 沒有給 index，用 box 的 x、z 去對（晃的時候 x 最多偏 0.07）。這裡讀了 items3d 的 group 裡第一個帶 instUV 的 InstancedMesh，items3d 改結構要跟著看。 */
    function instMesh(store) {
        const ch = store.group.children;
        for (let i = 0; i < ch.length; i++) if (ch[i].isInstancedMesh && ch[i].geometry.attributes.instUV) return ch[i];
        return null;
    }
    function itemMatrix(id, out) {
        const store = storeOf(id), b = store.box(id), mesh = b && instMesh(store);
        if (!mesh) return null;
        const a = mesh.instanceMatrix.array;
        // 同一格有兩件（落下來、拖過去時會暫時這樣）：落下中、浮著的那一件是比較高的，另一件是比較低的
        const high = pending.has(id) || b.lift > 0.01 ? 1 : -1;
        let best = -1, bestY = -Infinity;
        for (let i = 0; i < mesh.count; i++) {
            const k = i * 16;
            if (Math.abs(a[k + 12] - b.x) < 0.12 && Math.abs(a[k + 14] - b.z) < 1e-4 && a[k + 13] * high > bestY) { best = i; bestY = a[k + 13] * high; }
        }
        if (best < 0) return null;
        out.fromArray(a, best * 16);
        const e = out.elements;
        if (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] < 1e-8) return null;        // 還在等著落下：縮成 0、看不到
        return out;
    }
    /** 看板上的一點（本地座標：x -0.5～0.5、y 0～1）→ 平的世界座標，寫進 out。 */
    function boardPoint(m, lx, ly, out) { return out.set(lx, ly, 0).applyMatrix4(m); }
    /** 擺設的看板（往後仰）上「畫著表情符號的那一塊」的四個角（看板四周是透明的留白，算進去的話前排會把後排整個蓋住）。 */
    function itemBox(id) {
        const m = itemMatrix(id, M4);
        if (m) {
            const hw = ITEM_HIT_W / 2, pts = [];
            for (const ly of ITEM_HIT_Y) for (const lx of [-hw, hw]) { boardPoint(m, lx, ly, P3); pts.push([P3.x, P3.y, P3.z]); }
            boardPoint(m, 0, 0.5, P3);
            return boxFromPoints(pts, -camDist(P3.x, P3.y, P3.z));
        }
        // 讀不到矩陣：還在等著落下的點不到；其他（不該發生）照 box 估
        const store = storeOf(id), b = store.box(id);
        if (!b || (store === items && pending.has(id))) return null;
        const ct = Math.cos(ITEM_TILT), st = Math.sin(ITEM_TILT);
        const hw = b.w * ITEM_HIT_W / 2, y0 = ITEM_HIT_Y[0] * b.h, y1 = ITEM_HIT_Y[1] * b.h;
        return boxFromPoints([[b.x - hw, b.lift + y0 * ct, b.z - y0 * st], [b.x + hw, b.lift + y0 * ct, b.z - y0 * st],
            [b.x - hw, b.lift + y1 * ct, b.z - y1 * st], [b.x + hw, b.lift + y1 * ct, b.z - y1 * st]], -camDist(b.x, b.lift + b.h / 2, b.z));
    }
    function heroBox() {
        return solidBox(hs.x, hs.y, HERO_W, hero.height || 1.25, 0.4);
    }
    function fixedBox(id) {
        const f = fixed[id];
        if (!f || !f.active) return null;
        if (id === 'visitor') return itemBox(RESERVED.visitor);
        const s = FIXED_BOX[id];
        return solidBox(f.x, f.z, s.w, s.h, s.d);
    }
    function boxOf(id) {
        if (id === 'hero') return heroBox();
        if (fixed[id]) return fixedBox(id);
        if (typeof id === 'string' && id.charAt(0) === '#') return null;
        return itemBox(id);
    }
    function ray(global) {
        prepCamera();
        const v = stage.viewOf(global);
        const nx = v.x / v.w * 2 - 1, ny = -(v.y / v.h * 2 - 1);
        O.setFromMatrixPosition(camera.matrixWorld);
        D.set(nx, ny, 0.5).unproject(camera).sub(O).normalize();
        return { v, origin: O, dir: D };
    }
    const outside = v => !(v.x >= 0 && v.y >= 0 && v.x <= v.w && v.y <= v.h);

    // ---------- 點擊：射線打形狀（跟畫出來的前後一致） ----------
    const TA = new THREE.Vector3(), TB = new THREE.Vector3(), TC = new THREE.Vector3();
    const E1 = new THREE.Vector3(), E2 = new THREE.Vector3(), PV = new THREE.Vector3(), TV = new THREE.Vector3(), QV = new THREE.Vector3();
    const triHit = { t: Infinity, u: 0, v: 0 };
    /** 射線打三角形（兩面都算）；打到回 true，t、u、v 寫進 triHit。 */
    function rayTri(o, d, a, b, c) {
        E1.subVectors(b, a); E2.subVectors(c, a);
        PV.crossVectors(d, E2);
        const det = E1.dot(PV);
        if (Math.abs(det) < 1e-12) return false;
        const inv = 1 / det;
        TV.subVectors(o, a);
        const u = TV.dot(PV) * inv;
        if (u < 0 || u > 1) return false;
        QV.crossVectors(TV, E1);
        const v = d.dot(QV) * inv;
        if (v < 0 || u + v > 1) return false;
        const t = E2.dot(QV) * inv;
        if (!(t > 0)) return false;
        triHit.t = t; triHit.u = u; triHit.v = v;
        return true;
    }
    let bentBuf = new Float32Array(3 * 1024);
    /** 射線打一整組 mesh（看得到的、不透明的；頂點照 matrixWorld 再彎過），回最近的 t（沒打到回 Infinity）。 */
    function rayMeshes(root, o, d) {
        root.updateWorldMatrix(true, true);
        let best = Infinity;
        root.traverseVisible(m => {
            if (!m.isMesh || m.isInstancedMesh || !m.material || Array.isArray(m.material) || m.material.depthWrite === false) return;
            const pos = m.geometry && m.geometry.attributes.position;
            if (!pos) return;
            if (bentBuf.length < pos.count * 3) bentBuf = new Float32Array(pos.count * 3);
            for (let i = 0; i < pos.count; i++) {
                V.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
                bendPoint(V.x, V.y, V.z, V);
                bentBuf[i * 3] = V.x; bentBuf[i * 3 + 1] = V.y; bentBuf[i * 3 + 2] = V.z;
            }
            const idx = m.geometry.index, n = idx ? idx.count : pos.count;
            for (let k = 0; k + 2 < n; k += 3) {
                const i0 = idx ? idx.getX(k) : k, i1 = idx ? idx.getX(k + 1) : k + 1, i2 = idx ? idx.getX(k + 2) : k + 2;
                TA.fromArray(bentBuf, i0 * 3); TB.fromArray(bentBuf, i1 * 3); TC.fromArray(bentBuf, i2 * 3);
                if (rayTri(o, d, TA, TB, TC) && triHit.t < best) best = triHit.t;
            }
        });
        return best;
    }
    // 表情符號的不透明處（點擊用）：每個表情符號畫一次、記下 alpha
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = maskCanvas.height = CELL;
    const maskG = maskCanvas.getContext('2d', { willReadFrequently: true });
    const masks = new Map();
    function maskOf(icon) {
        let m = masks.get(icon);
        if (m) return m;
        if (masks.size > 160) masks.clear();
        paintEmoji(maskG, icon, 0, 0);
        const data = maskG.getImageData(0, 0, CELL, CELL).data;
        m = new Uint8Array(CELL * CELL);
        for (let i = 0; i < m.length; i++) m[i] = data[i * 4 + 3];
        masks.set(icon, m);
        return m;
    }
    /** 看板本地 (lx 0～1 左到右、ly 0～1 下到上) 那一點附近有沒有畫著東西（放寬 2 像素）。 */
    function opaqueAt(icon, lx, ly) {
        const m = maskOf(icon), k = CELL - 2 * CELL_PAD;
        const cx = CELL_PAD + lx * k, cy = CELL - CELL_PAD - ly * k;
        for (let dy = -2; dy <= 2; dy += 2) for (let dx = -2; dx <= 2; dx += 2) {
            const px = Math.floor(cx + dx), py = Math.floor(cy + dy);
            if (px >= 0 && py >= 0 && px < CELL && py < CELL && m[py * CELL + px] > 127) return true;
        }
        return false;
    }
    const BL = new THREE.Vector3(), BR = new THREE.Vector3(), TR = new THREE.Vector3(), TL = new THREE.Vector3();
    /** 射線打擺設（盆栽那一階、訪客也是）的看板，而且打在表情符號畫著的地方；回 t 或 Infinity。 */
    function rayBoard(id, icon, o, d) {
        const m = itemMatrix(id, M4);
        if (!m) return Infinity;
        const bent = (lx, ly, out) => { boardPoint(m, lx, ly, out); return bendPoint(out.x, out.y, out.z, out); };
        bent(-0.5, 0, BL); bent(0.5, 0, BR); bent(0.5, 1, TR); bent(-0.5, 1, TL);
        let lx, ly;
        if (rayTri(o, d, BL, BR, TR)) { lx = triHit.u + triHit.v; ly = triHit.v; }
        else if (rayTri(o, d, BL, TR, TL)) { lx = triHit.u; ly = triHit.u + triHit.v; }
        else return Infinity;
        return opaqueAt(icon, lx, ly) ? triHit.t : Infinity;
    }
    /** 射線打到那一樣的「形狀」的距離（打不到回 Infinity）。 */
    function shapeHit(id, o, d) {
        if (id === 'hero') return rayMeshes(hero.root, o, d);
        if (fixed[id]) {
            const f = fixed[id];
            if (id === 'visitor') return rayBoard(RESERVED.visitor, f.icon || '🐢', o, d);
            let t = f.group ? rayMeshes(f.group, o, d) : Infinity;
            if (id === 'plant') t = Math.min(t, rayBoard(RESERVED.plant, f.icon || '🌰', o, d));
            if (fades[id] && fades[id].alpha < 0.9) t += 1000;      // 變半透明的：後面看得到的東西優先
            return t;
        }
        return rayBoard(id, iconOf[id], o, d);
    }

    // ---------- 每一幀 ----------
    let clock = 0, visitorClock = 0;
    function updateCamera(dt) {
        if (cam.tween) {
            const tw = cam.tween;
            tw.t = Math.min(MODE_TIME, tw.t + dt);
            const k = ease(tw.t / MODE_TIME);
            for (const key of ['dist', 'pitch', 'fov', 'up']) { rig.tune[key] = rig.want[key] = lerp(tw.from[key], tw.to[key], k); }
            rig.tune.radius = lerp(tw.from.radius, tw.to.radius, k);
            if (tw.t >= MODE_TIME) cam.tween = null;
        }
        if (cam.mode === 'walk') {
            let gx, gz;
            if (cam.goal) { gx = cam.goal.x; gz = cam.goal.z; }
            else { const lead = cam.lead * hs.moving; gx = hs.x + Math.sin(hs.face) * lead; gz = hs.y + Math.cos(hs.face) * lead; }
            const t = clampTarget(gx, gz, map, CAM_MARGIN);
            rig.follow(t.x, t.z, dt);
        } else {
            rig.follow(rig.target.x, rig.target.z, dt);      // 佈置時不跟人：原地，只讓 tune 和 LOG 擺好
        }
    }
    function updateHero(dt) {
        hs.t += dt;
        const walking = hs.moved > 1e-5;
        if (walking) hs.phase += hs.moved * STRIDE;
        hs.moving += ((walking ? 1 : 0) - hs.moving) * Math.min(1, dt * 12);
        if (!walking && hs.moving < 0.05) hs.phase += (Math.round(hs.phase / Math.PI) * Math.PI - hs.phase) * Math.min(1, dt * 10);
        hs.moved = 0;
        hs.face = wrapAngle(turnTo(hs.face, hs.angle, Math.min(1, dt * TURN_EASE)));
        hero.root.position.set(hs.x, 0, hs.y);
        hero.root.rotation.y = hs.face;
        hero.update(dt, { moving: hs.moving, phase: hs.phase });
    }
    function updateFixed(dt) {
        places.update(clock);
        bottleArt.rotation.z = Math.sin(clock * 1.6) * 0.12;
        if (fixed.visitor && fixed.visitor.active) {
            visitorClock += dt;
            if (visitorClock > VISITOR_HOP) { visitorClock = 0; deco.bounce(RESERVED.visitor); }
        }
        for (const id of FIXED_IDS) {
            const f = fixed[id];
            if (!f || !f.group || (f.bounce < 0 && f.shake < 0)) continue;
            let s = 1, rz = 0;
            if (f.bounce >= 0) { f.bounce += dt; const p = f.bounce / BOUNCE_TIME; if (p >= 1) f.bounce = -1; else s = 1 + Math.sin(p * Math.PI) * 0.12; }
            if (f.shake >= 0) { f.shake += dt; const p = f.shake / 0.42; if (p >= 1) f.shake = -1; else rz = Math.sin(p * 26) * 0.08 * (1 - p); }
            f.group.scale.set(s, s, s);
            f.group.rotation.z = rz;
        }
    }
    function heroBody() { return toView(hs.x, Math.min(0.6, (hero.height || 1.25) * 0.5), hs.y); }
    function updateFades(dt) {
        const body = heroBody();
        const k = 1 - Math.exp(-dt * FADE_EASE);
        for (const id of Object.keys(fades)) {
            const f = fades[id], fx = fixed[id];
            let hide = false;
            if (body && fx.active && fx.foot > hs.y) {
                const b = fixedBox(id);
                hide = !!b && body.x > b.x0 && body.x < b.x1 && body.y > b.y0 && body.y < b.y1;
            }
            f.want = hide ? FADE_TO : 1;
            if (Math.abs(f.alpha - f.want) > 1e-3) setAlpha(f, lerp(f.alpha, f.want, k));
            else if (f.alpha !== f.want) setAlpha(f, f.want);
        }
    }
    function treeRect(t) {
        const cx = t.x, cz = t.z;
        return boxFromPoints([[cx - t.r, 0, cz], [cx + t.r, 0, cz], [cx - t.r, t.top, cz], [cx + t.r, t.top, cz], [cx, 0, cz + t.r], [cx, t.top, cz - t.r]], 0);
    }
    function slotTake(slot, i) {
        const parts = props.treeParts(i);
        slot.tree = i; slot.alpha = 1;
        slot.meshes.forEach((m, j) => {
            const p = parts[j];
            m.visible = !!p;
            if (!p) return;
            m.geometry = p.geometry;
            m.matrix.copy(p.matrix);
            m.matrixWorldNeedsUpdate = true;
            m.material.color.copy(p.color);
            m.material.opacity = 1;
        });
        slot.grp.visible = true;
        props.hideTree(i, true);
    }
    function slotFree(slot) {
        if (slot.tree >= 0) props.hideTree(slot.tree, false);
        slot.tree = -1; slot.alpha = 1; slot.want = 1;
        slot.grp.visible = false;
        for (const m of slot.meshes) m.visible = false;
    }
    function updateTrees(dt) {
        if (!treeList.length || !props.treeParts) return;
        const body = heroBody();
        const want = [];
        if (body) {
            const head = toView(hs.x, (hero.height || 1.25) * 0.85, hs.y);
            for (let i = 0; i < treeList.length; i++) {
                const t = treeList[i];
                if (t.z <= hs.y + 0.05 || t.z - hs.y > TREE_NEAR || Math.abs(t.x - hs.x) > t.r + 1) continue;
                const b = treeRect(t);
                const inside = p => p && p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1;
                if (b && (inside(body) || inside(head))) want.push({ i, d: Math.abs(t.x - hs.x) + (t.z - hs.y) * 0.3 });
            }
            want.sort((a, b) => a.d - b.d);
            if (want.length > TREE_SLOTS) want.length = TREE_SLOTS;
        }
        const wanted = {};
        for (const w of want) wanted[w.i] = true;
        for (const s of treeSlots) s.want = (s.tree >= 0 && wanted[s.tree]) ? FADE_TO : 1;
        for (const w of want) {
            if (treeSlots.some(s => s.tree === w.i)) continue;
            const free = treeSlots.find(s => s.tree < 0);
            if (!free) break;
            slotTake(free, w.i);
            free.want = FADE_TO;
        }
        const k = 1 - Math.exp(-dt * FADE_EASE);
        for (const s of treeSlots) {
            if (s.tree < 0) continue;
            s.alpha = Math.abs(s.alpha - s.want) > 1e-3 ? lerp(s.alpha, s.want, k) : s.want;
            if (s.want === 1 && s.alpha > 0.995) { slotFree(s); continue; }
            for (const m of s.meshes) m.material.opacity = s.alpha;
        }
    }
    function updateDrag() {
        // 浮起來的那一件（最後一個 liftItem 的優先）另外畫一份在最上面；放下去之後收掉
        let id = null;
        const list = Array.from(lifted);
        for (let i = list.length - 1; i >= 0 && !id; i--) { const b = items.box(list[i]); if (b && b.lift > DRAG_SHOW) id = list[i]; }
        if (!id && drag.id) { const b = items.box(drag.id); if (b && b.lift > DRAG_SHOW) id = drag.id; }
        const m = id && itemMatrix(id, M4);
        if (!m) { dragMesh.visible = false; drag.id = null; return; }
        const icon = iconOf[id] || '❔';
        if (drag.icon !== icon) { paintEmoji(dragCanvas.getContext('2d'), icon, 0, 0); dragTex.needsUpdate = true; drag.icon = icon; }
        drag.id = id;
        dragMesh.matrix.copy(m);
        dragMesh.matrixWorldNeedsUpdate = true;
        dragMesh.visible = true;
    }
    const steps = [
        ['camera', dt => { updateCamera(dt); camera.updateMatrixWorld(true); }],
        ['hero', updateHero],
        ['items', dt => { items.update(dt, clock); deco.update(dt, clock); }],
        ['marks', () => marks.update(clock)],
        ['fixed', updateFixed],
        ['fades', updateFades],
        ['trees', updateTrees],
        ['drag', updateDrag]
    ];
    function frame(dt, o) {
        if (disposed) return;
        dt = clamp(+dt || 0, 0, 0.1);
        clock += dt;
        try { prepCamera(); } catch (e) { fail(e, 'sync'); }
        for (let i = 0; i < steps.length; i++) {
            try { steps[i][1](dt); } catch (e) { fail(e, steps[i][0]); }
        }
        if (!o || o.render !== false) stage.render(camera);
    }

    // ---------- 對外 ----------
    const checkItemId = id => {
        if (typeof id === 'string' && id.charAt(0) === '#') { fail(new Error('擺設的 id 不能用 # 開頭：' + id), 'addItem'); return false; }
        return true;
    };
    const itemIds = new Set();      // 擺設的 id 另外記一份（items3d 沒有列舉的方法；保留的 '#' 開頭不算）
    const pending = new Set();      // 還沒落地的（落下中、等著落下）
    const world = {
        THREE, stage, scene, camera, rig,
        attach() { if (!disposed) { stage.attach(); prepCamera(); } },
        detach() { stage.detach(); },
        get active() { return stage.active; },
        frame,
        hero: {
            set(x, y, angle, moved) {
                if (Number.isFinite(x)) hs.x = x;
                if (Number.isFinite(y)) hs.y = y;
                if (Number.isFinite(angle)) hs.angle = wrapAngle(angle);
                if (moved > 0) hs.moved += moved;
            },
            place(x, y, angle) {
                hs.x = x; hs.y = y;
                if (Number.isFinite(angle)) hs.angle = hs.face = wrapAngle(angle);
                hs.moved = 0; hs.moving = 0;
                hero.root.position.set(hs.x, 0, hs.y);
                hero.root.rotation.y = hs.face;
            },
            play(name, o) { return hero.play(name, o); },
            stop() { hero.stop(); },
            setLook(look, o) { return hero.setLook(look, o); },
            get x() { return hs.x; },
            get y() { return hs.y; },
            get angle() { return hs.angle; },
            get face() { return hs.face; },
            get moving() { return hs.moving; },
            get busy() { return hero.busy; },
            get height() { return hero.height; },
            inner: hero
        },
        addItem(id, icon, c, r, o) {
            if (!checkItemId(id)) return false;
            o = o || {};
            const drop = o.drop === undefined ? -1 : o.drop, onLand = o.onLand;
            const land = drop >= 0 ? (x => { pending.delete(id); if (onLand) onLand(x); }) : onLand;
            const ok = items.add(id, icon, c + 0.5, r + ITEM_Z, { size: o.size || ITEM_SIZE, drop, onLand: land });
            if (ok) {
                itemIds.delete(id); itemIds.add(id);
                iconOf[id] = icon;
                if (drop >= 0) pending.add(id); else pending.delete(id);
                lifted.delete(id);
            }
            return ok;
        },
        removeItem(id) {
            if (!checkItemId(id)) return;
            items.remove(id);
            itemIds.delete(id); pending.delete(id); lifted.delete(id); delete iconOf[id];
            if (drag.id === id) { drag.id = null; dragMesh.visible = false; }
        },
        hasItem(id) { return checkItemId(id) && items.has(id); },
        get itemIds() { return Array.from(itemIds); },
        placeItem(id, c, r) { if (checkItemId(id)) items.move(id, c + 0.5, r + ITEM_Z); },
        liftItem(id, h) {
            if (!checkItemId(id)) return;
            items.lift(id, h || 0);
            if (h > 0 && items.has(id)) { lifted.delete(id); lifted.add(id); } else lifted.delete(id);
        },
        cancelDrag() {
            lifted.forEach(id => items.lift(id, 0));
            lifted.clear();
            marks.decor({});
        },
        get dragging() { return Array.from(lifted); },
        bounce(id) {
            if (id === 'hero') { hero.play('nod'); return; }
            if (RESERVED[id]) { deco.bounce(RESERVED[id]); return; }
            if (fixed[id]) { fixed[id].bounce = 0; return; }
            items.bounce(id);
        },
        shake(id) {
            if (id === 'hero') { hero.play('sad'); return; }
            if (RESERVED[id]) { deco.shake(RESERVED[id]); return; }
            if (fixed[id]) { fixed[id].shake = 0; return; }
            items.shake(id);
        },
        wobble(on, exceptId) {
            items.wobble(on, exceptId);
        },
        setFixedActive(id, on) {
            const f = fixed[id];
            if (!f) return;
            if (id === 'visitor') { visitorShow(on); return; }
            f.active = !!on;
            if (id === 'plant') { if (deco.has(RESERVED.plant) !== !!on) { if (on) plantIcon(f.icon); else deco.remove(RESERVED.plant); } }
            if (f.group) f.group.visible = !!on;
        },
        setFixedIcon(id, icon) {
            const f = fixed[id];
            if (!f || !icon) return;
            if (id === 'plant') { if (f.active) plantIcon(icon); else f.icon = icon; return; }
            if (id === 'visitor') { f.icon = icon; if (deco.has(RESERVED.visitor)) deco.setIcon(RESERVED.visitor, icon); }
        },
        get fixed() {
            const out = {};
            for (const id of Object.keys(fixed)) out[id] = { active: fixed[id].active, x: fixed[id].x, z: fixed[id].z, foot: fixed[id].foot, icon: fixed[id].icon };
            return out;
        },
        sizeOf(id) {
            if (id === 'hero') return { w: HERO_W, h: hero.height || 1.25, d: 0.4 };
            if (fixed[id]) { const s = FIXED_BOX[id]; return { w: s.w, h: s.h, d: s.d }; }
            if (typeof id === 'string' && id.charAt(0) === '#') return null;
            const b = items.box(id);
            return b ? { w: b.w, h: b.h, d: 0.2 } : null;
        },
        // ---- 鏡頭 ----
        follow(x, y, o) {
            o = o || {};
            if (o.lead !== undefined) cam.lead = +o.lead || 0;
            cam.goal = (x === null || x === undefined) ? null : { x, z: y };
            if (o.snap) {
                prepCamera();
                const gx = cam.goal ? cam.goal.x : hs.x, gz = cam.goal ? cam.goal.z : hs.y;
                setTarget(gx, gz);
            }
        },
        setCameraMode(mode) {
            mode = mode === 'decorate' ? 'decorate' : 'walk';
            if (mode === cam.mode) return;
            const from = { dist: rig.tune.dist, pitch: rig.tune.pitch, fov: rig.tune.fov, up: rig.tune.up, radius: rig.tune.radius };
            let to;
            if (mode === 'decorate') {
                // 回去要用的平常鏡頭：正在滑回平常的話，是那一趟的終點（want 這時候正被補間改著，不能抄）；不然是現在選的那組
                if (cam.tween && cam.tween.toWalk) cam.back = camCopy(cam.tween.to);
                else cam.back = { dist: rig.want.dist, pitch: rig.want.pitch, fov: rig.want.fov, up: rig.want.up, radius: rig.tune.radius };
                to = DECOR_CAM;
            } else {
                to = cam.back || WALK_CAM;
                cam.pan = null;
            }
            cam.tween = { t: 0, from, to: camCopy(to), toWalk: mode === 'walk' };
            cam.mode = mode;
        },
        get cameraMode() { return cam.mode; },
        panStart(global) {
            const p = world.pointAt(global);
            cam.pan = p ? { x: p.x, z: p.y } : null;
            return !!cam.pan;
        },
        panMove(global) {
            if (!cam.pan) return false;
            const p = world.pointAt(global);
            if (!p) return false;
            // 鏡頭和滾筒的中心都跟著看的點平移，所以手指下面的地面也平移一樣多：差多少就搬多少
            setTarget(rig.target.x + cam.pan.x - p.x, rig.target.z + cam.pan.z - p.y);
            return true;
        },
        panEnd() { cam.pan = null; },
        edgeScroll(ex, ey, dt) {
            if (!ex && !ey) return;
            prepCamera();
            setTarget(rig.target.x + clamp(ex, -1, 1) * EDGE_SPEED * dt, rig.target.z - clamp(ey, -1, 1) * EDGE_SPEED * dt);
        },
        edgeOf(global, margin) {
            const m = margin === undefined ? 0.12 : margin, v = stage.viewOf(global), u = v.x / v.w, w = v.y / v.h;
            return { x: u < m ? -1 : u > 1 - m ? 1 : 0, y: w < m ? 1 : w > 1 - m ? -1 : 0 };
        },
        get cameraTarget() { return { x: rig.target.x, y: rig.target.z }; },
        // ---- 標記 ----
        marks: {
            near(x, y, rx, ry) { if (x === null || x === undefined) marks.near(null); else marks.near(x, y, rx, ry); },
            decor(o) { marks.decor(o || {}); },
            inner: marks
        },
        // ---- 手指 ----
        pointAt(global) {
            if (!global) return null;
            const r = ray(global);
            if (outside(r.v)) return null;
            const hit = groundFromRay(r.origin, r.dir, LOG.z.value, LOG.r.value, LOG_MAX);
            return hit ? { x: hit.x, y: hit.z } : null;
        },
        cellAt(global) {
            const p = world.pointAt(global);
            if (!p) return null;
            const c = Math.floor(p.x), r = Math.floor(p.y);
            return c >= 0 && r >= 0 && c < map.cols && r < map.rows ? { c, r } : null;
        },
        pick(global, kinds) {
            if (!global) return null;
            const r = ray(global), v = r.v;
            if (outside(v)) return null;
            const want = kinds || ['item', 'fix', 'hero'], boxes = [];
            const has = k => want.indexOf(k) >= 0;
            const inBox = b => v.x >= b.x0 && v.x <= b.x1 && v.y >= b.y0 && v.y <= b.y1;
            if (has('item')) itemIds.forEach(id => { const b = itemBox(id); if (b && inBox(b)) { b.id = id; boxes.push(b); } });
            if (has('fix')) for (const id of FIXED_IDS) { const b = fixedBox(id); if (b && inBox(b)) { b.id = id; boxes.push(b); } }
            if (has('hero')) { const b = heroBox(); if (b && inBox(b)) { b.id = 'hero'; boxes.push(b); } }
            if (!boxes.length) return null;
            // 手指那一點真的畫著誰：打到形狀的裡面挑最近的
            let best = null, bestT = Infinity;
            for (const b of boxes) {
                const t = shapeHit(b.id, r.origin, r.dir);
                if (t < bestT) { bestT = t; best = b.id; }
            }
            if (best !== null) return best;
            return pickBoxes(boxes, v.x, v.y);              // 點在框裡的空白處：中心離鏡頭最近的
        },
        screenOf(id) {
            prepCamera();
            const b = boxOf(id);
            if (!b) return null;
            return stage.globalOf((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
        },
        screenOfPoint(x, y, h) {
            prepCamera();
            const s = toView(x, h || 0, y);
            return s ? stage.globalOf(s.x, s.y) : null;
        },
        boxOf(id) { prepCamera(); return boxOf(id); },
        get faded() {
            const out = {};
            for (const id of Object.keys(fades)) out[id] = Math.round(fades[id].alpha * 1000) / 1000;
            out.trees = {};
            for (const s of treeSlots) if (s.tree >= 0) out.trees[s.tree] = Math.round(s.alpha * 1000) / 1000;
            return out;
        },
        get info() {
            let heroMeshes = 0;
            hero.root.traverse(o => { if (o.isMesh && o.visible) heroMeshes++; });
            return Object.assign({}, stage.info, { items: items.info, heroMeshes, mode: cam.mode, fallback: null });
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            stage.detach();
            try {
                for (const s of treeSlots) slotFree(s);
                hero.dispose();
                items.dispose();
                deco.dispose();
                marks.dispose();
                ground.dispose();
                props.dispose();
                places.dispose();
                for (const x of own) x.dispose();
                own.length = 0;
            } catch (e) { fail(e, 'dispose'); }
            stage.dispose();
        }
    };

    // 一開始：鏡頭直接看著隊員
    world.hero.place(hs.x, hs.y, 0);
    prepCamera();
    setTarget(hs.x, hs.y);
    return world;
    }
}
