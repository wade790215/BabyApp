// 有骨架的角色（2026-12-24）：場景裡的小熊、爸爸、老師、同學…，頭、手、腳、耳朵、尾巴各自繞關節動，會眨眼、呼吸、講話動嘴。
// 動物和鞦韆這種東西也是同一套，只是動作不用 dollmoves.js 的那一套手腳，是跟著骨架表走的（rig.osc）。
// 每一隻的零件圖和骨架表是 tools/doll-rig.py 做的（modules/{組}/dollrig.js；由呼叫的人傳進來，core 不認得任何一隻），
// 每個動作各關節轉多少在 dollmoves.js。App 那隻可以換裝、可以拖的小熊是另一支（mascot.js），不是這裡。
//
//   canDoll(rigs, spec)                  這一隻有骨架、圖也在 → true（不行就照舊用整張圖）
//   const d = createDoll(parent, rigs, { tilt, seed })
//   d.show(spec)                         換成這一隻、這個樣子；spec 是位置表的 doll：{ id, u, v, k, wear, face, pose }。null＝收起來。回圖載好的 Promise
//   d.place(x, y, k)                     腳底在 parent 的哪裡（左下角為原點）、一個設計單位多大
//   d.play(名字, 幾秒, { dir, side })     做一個動作（dollmoves.js 的 MOVES）；做到一半再叫，從現在的姿勢接過去
//   d.anchor(dx, dy)                     整隻被外面搬開多少（跳起來、飛起來、走過去）：留在原地的那幾片（水面、荷葉、腳下的地）往回移一樣多
//   d.rooted                             有東西固定在地上（鞦韆的架子、水面）：外面不要把整張圖轉歪
//   d.gait(第幾步, 跳著走?)              走路：走的那幾幀每一幀叫一次，不叫就自己站好
//   d.mood(眼睛, 嘴)                     自己指定表情（不給＝照平常）
//   d.talk(音量 0～1)                    講話動嘴，每一幀叫
//   createDoll 的 tone                   這個地點的色調（位置表的 tone，九個數字的顏色矩陣；放學是下午的光）
//   d.speed                              幾倍速（安靜的地點慢一點）
//   d.info                               除錯
//
// 零件用 Pixi 的 Container／Sprite 直接疊，不是 ui.Node：一隻二十幾個節點、位置每一幀都在變，不需要排版那一套。
// 一隻的零件都切自同一張圖，所以圖的快取和上限（assets.js）照舊：這一隻是一個使用者。
import { Container, Sprite, Texture, Rectangle } from '../../vendor/pixi.min.mjs';
import * as ui from './ui.js';
import * as rt from './runtime.js';
import * as assets from './assets.js';
import { AppSettings } from './settings.js';
import { MOVES, MOVE_FACE, MOVE_MOUTH, AXES, EAR_SECONDS, add, idle, earFlick, gait, leap, limit, oscillate, actOut } from './dollmoves.js';

// 都是起始值，等使用者和小孩看過再調
const SHEET_SIZE = 1024;
const BLINK_EVERY = [3, 6], BLINK_SHUT = 0.13, BLINK_TWICE = 0.2;   // 隔幾秒眨一次、閉多久、連眨兩下的機率（跟 App 的小熊差不多）
const EAR_EVERY = [6, 12];
const BLEND = 0.12;               // 換動作的時候從現在的姿勢接過去花幾秒
const GAIT_IN = 0.1, GAIT_OUT = 0.15;
const TALK_OPEN = [0.15, 0.55], TALK_CLOSE = [0.08, 0.40], TALK_HOLD = 0.07;   // 嘴開合的門檻：跟 mascot.js 同一組
const SAD_TILT = -4;
const CALM = 0.3, CALM_TIME = 0.15;          // 做動作的時候，沒事的那些小動作收到幾成、花多久收放

const RAD = Math.PI / 180;
const slices = new WeakMap();     // 一張零件圖 → 切好的每一片（同一隻同時出現兩次也只切一次）

function sliceOf(sheet, rig, name) {
    let table = slices.get(sheet);
    if (!table) slices.set(sheet, table = {});
    if (!table[name]) {
        const f = rig.parts[name].frame;
        table[name] = new Texture({ source: sheet.source, frame: new Rectangle(f[0], f[1], f[2], f[3]) });
    }
    return table[name];
}

// 有自己色調的地點：背景和其他東西的顏色是畫的時候就調好的，零件圖是共用的，所以載進來再照同一個矩陣調（跟小熊換毛色同一條路）
assets.registerTransform('tone', (image, arg) => {
    const m = arg.split(',').map(Number), d = image.data;
    for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];          // Uint8ClampedArray 自己會夾在 0～255
        d[i] = m[0] * r + m[1] * g + m[2] * b;
        d[i + 1] = m[3] * r + m[4] * g + m[5] * b;
        d[i + 2] = m[6] * r + m[7] * g + m[8] * b;
    }
});

/** 這一隻的零件圖的路徑；沒有骨架或沒有圖回 null。 */
export function dollSheet(rigs, spec, tone) {
    const rig = rigs && spec ? rigs[spec.id] : null, path = rig ? assets.art('dolls', rig.sheet) : null;
    return path && tone ? assets.transformed('tone', tone.join(','), path) : path;
}
export const canDoll = (rigs, spec) => !!dollSheet(rigs, spec);
/** 先載好用的：[路徑, 最長邊]（跟 assets.preload 的格式一樣）。 */
export const dollImage = (rigs, spec, tone) => [dollSheet(rigs, spec, tone), SHEET_SIZE];

export function createDoll(parent, rigs, options = {}) {
    // 一個沒有大小的點，釘在 parent 的左下角；整隻掛在它底下
    const node = ui.child('Doll', parent);
    node.setAnchors(0, 0, 0, 0);
    node.setPivot(0, 0);
    node.setSizeDelta(0, 0);
    const root = new Container();
    root.eventMode = 'none';
    node.addChild(root);

    const seed = options.seed == null ? Math.random() : options.seed, tilt = options.tilt || 1;
    let rig = null, id = null, path = null, sheet = null;
    let sprites = [], joints = {}, slots = {}, gates = [], stays = [];
    let away = [0, 0], calm = 1;
    let face = '', wear = [], stance = '';
    let leaning = {};                  // 每個姿勢（骨架表的 poses）現在擺到幾成
    let moodEyes = null, moodMouth = null;
    let clip = null;                   // { name, t, total, o }
    let from = null, blend = 0;        // 換動作那一刻的姿勢、還剩多少要接
    let last = {};                     // 上一幀每個關節的值
    let step = 0, stepping = false, stride = 0, leaping = false;
    let level = 0, frame = 0, held = 0;
    let clock = 0, lively = true, sadness = 0;
    const blink = { wait: rt.randomRange(BLINK_EVERY[0], BLINK_EVERY[1]), t: 0, shut: false, count: 0 };
    const ear = { wait: rt.randomRange(EAR_EVERY[0], EAR_EVERY[1]), t: 0, side: null, count: 0 };

    // ---------- 組起來 ----------

    function clear() {
        root.removeChildren().forEach(c => c.destroy({ children: true }));
        sprites = []; joints = {}; slots = {}; gates = []; stays = [];
        last = {}; from = null; blend = 0; clip = null; stride = 0; leaning = {};      // blend 要一起歸零：動作剛開始就換成另一隻的話，沒有舊的姿勢可以接
    }

    function sprite(name, into) {
        const s = new Sprite(Texture.EMPTY);
        into.addChild(s);
        sprites.push({ s, name });
        return s;
    }

    function build(list, into) {
        for (const n of list) {
            let at = into;
            if (n.mirror) {                                 // 左邊那一片翻過來當右邊：裡面照左邊的座標
                const flip = new Container();
                flip.pivot.x = flip.position.x = 512;
                flip.scale.x = -1;
                into.addChild(flip);
                at = flip;
            }
            const group = new Container();
            at.addChild(group);
            if (n.joint) {
                group.pivot.set(n.at[0], n.at[1]);
                group.position.set(n.at[0], n.at[1]);
                joints[n.joint] = { group, at: n.at };
            }
            if (n.shift) group.position.set(n.shift[0], n.shift[1]);        // 只是挪位置（坐在椅子上墊高）
            if (n.stay) stays.push(group);
            if (n.wear || n.face || n.pose || n.not) gates.push({ group, wear: n.wear, face: n.face, pose: n.pose, not: n.not });
            if (n.slot) {
                const kinds = {};
                (slots[n.slot] || (slots[n.slot] = [])).push(kinds);               // 兩隻小鳥有兩雙眼睛
                for (const kind of Object.keys(n.parts)) kinds[kind] = sprite(n.parts[kind], group);
            } else for (const name of n.parts || []) sprite(name, group);
            if (n.kids) build(n.kids, group);
        }
    }

    /** 把圖貼上去（圖換過、被丟掉再載回來都走這裡）。 */
    function dress(tex) {
        sheet = tex;
        root.visible = !!tex;
        for (const { s, name } of sprites) {
            const box = rig.parts[name].box;
            s.texture = tex ? sliceOf(tex, rig, name) : Texture.EMPTY;
            if (!tex) continue;
            s.position.set(box[0], box[1]);
            s.scale.set(box[2] / rig.parts[name].frame[2], box[3] / rig.parts[name].frame[3]);
        }
    }

    function load() {
        if (!path) return Promise.resolve(null);
        const want = path, now = assets.textureNow(path, SHEET_SIZE);
        const promise = assets.texture(path, SHEET_SIZE, { user: node });
        if (now) { if (now !== sheet) dress(now); return promise; }
        dress(null);
        return promise.then(tex => {
            if (!node.destroyed && path === want && tex && tex !== sheet) dress(tex);
            return tex;
        });
    }
    // 圖超過上限被丟掉（assets.trim 叫的）：先拿下來，畫面再打開時載回來
    node._textureEvicted = () => { if (!node.destroyed && sheet) dress(null); };
    node.onEnable(() => { if (path && !sheet) load(); });
    // 換地點時整個拿掉：圖不再算在用、每一幀的更新也一起停（runtime 不會自己拿掉已經不在的節點）
    const stopUpdates = rt.addUpdater(node, dt => { if (rig) pose(dt); });
    node.on('destroyed', () => { stopUpdates(); if (path) assets.release(path, SHEET_SIZE, node); });
    ui.bindSettings(node, () => { lively = AppSettings.ambientEnabled; });

    function show(spec) {
        const next = dollSheet(rigs, spec, options.tone);
        node.setActive(!!next);
        if (!next) return Promise.resolve(null);
        face = spec.face || '';
        wear = spec.wear || [];
        stance = spec.pose || '';
        let ready = Promise.resolve(sheet);
        if (spec.id !== id) {
            if (path) assets.release(path, SHEET_SIZE, node);
            clear();
            id = spec.id;
            path = next;
            rig = rigs[id];
            root.pivot.set(rig.base[0], rig.base[1]);
            build(rig.tree, root);
            stay();
            sadness = face === 'sad' ? 1 : 0;
            ready = load();
            pose(0);
        }
        for (const g of gates) g.group.visible = (!g.wear || wear.includes(g.wear)) && (!g.face || g.face === face) && (!g.pose || g.pose === stance) && (!g.not || g.not !== stance);
        return ready;
    }

    function place(x, y, k) {
        root.position.set(x, -y);
        root.scale.set(k, k * tilt);
        stay();
    }

    function stay() {
        const k = root.scale.x;
        for (const group of stays) group.position.set(-away[0] / k, away[1] / (k * tilt));
    }

    // ---------- 每一幀 ----------

    function choose(list, want) {
        for (const kinds of list || []) {
            const pick = kinds[want] ? want : Object.keys(kinds)[0];
            for (const kind of Object.keys(kinds)) kinds[kind].visible = kind === pick;
        }
    }

    /** 眨眼（每個人都有）、抖耳朵（「會動的背景」開著才有）。 */
    function small(dt) {
        blink.t += dt;
        if (blink.shut ? blink.t > BLINK_SHUT : blink.t > blink.wait) {
            blink.shut = !blink.shut;
            blink.t = 0;
            if (blink.shut) blink.count++;
            else blink.wait = Math.random() < BLINK_TWICE ? 0.15 : rt.randomRange(BLINK_EVERY[0], BLINK_EVERY[1]);
        }
        ear.t += dt;
        if (ear.side ? ear.t > EAR_SECONDS : ear.t > ear.wait) {
            if (!ear.side && lively && !clip) { ear.side = Math.random() < 0.5 ? 'L' : 'R'; ear.count++; }
            else { ear.side = null; ear.wait = rt.randomRange(EAR_EVERY[0], EAR_EVERY[1]); }
            ear.t = 0;
        }
    }

    function mouth(dt) {
        held += dt;
        if (held < TALK_HOLD) return;
        const was = frame;
        if (frame < 2 && level > TALK_OPEN[frame]) frame++;
        else if (frame > 0 && level < TALK_CLOSE[frame - 1]) frame--;
        if (frame !== was) held = 0;
    }

    function pose(dt) {
        const out = {};
        clock += dt * api.speed;
        small(dt);
        mouth(dt);
        stride = stepping ? Math.min(1, stride + dt / GAIT_IN) : Math.max(0, stride - dt / GAIT_OUT);
        stepping = false;
        sadness += ((face === 'sad' ? 1 : 0) - sadness) * Math.min(1, dt / 0.08);
        calm += ((clip ? CALM : 1) - calm) * Math.min(1, dt / CALM_TIME);
        if (lively) { if (rig.osc) oscillate(out, rig.osc.idle, clock + seed * 40, calm); else idle(out, clock, seed, calm); }
        if (ear.side) earFlick(out, ear.side, ear.t);
        if (stride > 0) {
            if (rig.osc) oscillate(out, (leaping && rig.osc.leap) || rig.osc.walk, step, stride);
            else (leaping ? leap : gait)(out, step, stride);
        }
        if (sadness > 0.001) add(out, 'head', 'r', SAD_TILT * sadness);
        for (const name of Object.keys(rig.poses || {})) {
            const k = leaning[name] = (leaning[name] || 0) + ((stance === name ? 1 : 0) - (leaning[name] || 0)) * Math.min(1, dt / (rig.poseTime || 0.08));
            if (k > 0.001) for (const joint of Object.keys(rig.poses[name])) {
                const [r, y, x] = rig.poses[name][joint];
                add(out, joint, 'r', r * k); add(out, joint, 'y', y * k); add(out, joint, 'x', (x || 0) * k);
            }
        }
        if (clip) {
            clip.t += dt;
            if (clip.t >= clip.total + clip.linger) clip = null;
            else if (clip.list) actOut(out, clip.list, clip.t, clip.total, clip.linger, clip.from);
            else MOVES[clip.name](out, clip.t, clip.total, clip.o);
        }
        for (const joint of rig.still || []) delete out[joint];              // 握著把手的手不跟著動
        limit(out, rig.limits);
        if (blend > 0) {
            blend = Math.max(0, blend - dt / BLEND);
            for (const name of Object.keys(joints)) {
                const a = from[name], b = out[name] || (out[name] = { r: 0, x: 0, y: 0, sx: 0, sy: 0 });
                for (const axis of AXES) b[axis] += ((a ? a[axis] : 0) - b[axis]) * blend;
            }
        }
        for (const name of Object.keys(joints)) {
            const { group, at } = joints[name], j = out[name];
            group.position.set(at[0] + (j ? j.x : 0), at[1] + (j ? j.y : 0));
            group.rotation = j ? j.r * RAD : 0;
            group.scale.set(1 + (j ? j.sx : 0), 1 + (j ? j.sy : 0));
        }
        last = out;
        const mood = clip && face !== 'sad' ? MOVE_FACE[clip.name] : rig.smile ? 'happy' : null;
        const chew = clip && MOVE_MOUTH[clip.name] ? MOVE_MOUTH[clip.name](clip.t) : null;
        choose(slots.eyes, moodEyes || (mood === 'happy' ? 'happy' : blink.shut ? 'sleep' : 'dot'));
        choose(slots.mouth, moodMouth || chew || (frame === 2 ? 'happy' : frame === 1 ? 'talk1' : mood || (face === 'sad' ? 'sad' : 'idle')));
    }

    const api = {
        node, show, place,
        speed: 1,
        get shown() { return node.active && !!rig; },
        get rooted() { return !!rig && (!!rig.rooted || stays.length > 0); },
        anchor(dx, dy) { away = [dx, dy]; if (stays.length) stay(); },
        play(name, seconds, o = {}) {
            const list = rig && rig.osc ? rig.osc[name] || rig.osc.act : null;
            if (!rig || (!rig.osc && !MOVES[name])) return false;
            const swung = clip && list && clip.list === list ? clip.from + clip.t : 0;      // 還在做同一個動作（鞦韆還在盪）又點：接著原本的方向，不從頭來
            from = last;
            blend = 1;
            clip = { name, list, t: 0, total: Math.max(0.1, seconds), linger: rig.linger || 0, from: swung, o };
            return true;
        },
        gait(at, hop) { step = at; stepping = true; leaping = !!hop; },
        mood(eyes, mouth) { moodEyes = eyes || null; moodMouth = mouth || null; },
        talk(value) { level = value; },
        get info() {
            const round = v => Math.round(v * 10) / 10;
            return {
                id, ready: !!sheet, clip: clip ? clip.name : null, face, pose: stance, wear: wear.slice(), blinks: blink.count, ears: ear.count, mouth: frame, walking: stride > 0,
                joints: Object.fromEntries(Object.keys(joints).map(name => [name, last[name] ? [round(last[name].r), round(last[name].y)] : [0, 0]]))
            };
        }
    };
    return api;
}
