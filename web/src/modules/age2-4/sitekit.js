// 工地的機械怎麼在畫面上組起來、怎麼動（2026-12-14）。畫面是 modules/age2-4/screens/site.js，三台各自的玩法在 core/site{digger,dozer,crane}.js。
// 每台機械的每一片在哪、關節在哪、能動多少，是 tools/machine-rig.py 寫的位置表（modules/age2-4/machinerig.js；樣子在 tools/paper-scenes/machines.js）。
//
// 座標：一台機械的根 Node 放在「它站的那一點」（履帶或底盤正中間、貼著地面），裡面的單位是位置表的設計像素（1000＝工地畫面的 1 S）、
// y 往上。**每一片都是根的直接子物件、照位置表的順序疊**（大臂要在車身後面、小臂要在車身前面，用一層包一層的節點做不到），
// 所以關節不是節點：apply() 每次把每一片「經過它那一串關節之後」的位置和角度算出來，直接擺。
// 油壓缸是兩個色塊（缸筒釘在一頭、活塞桿釘在另一頭，兩段互相滑過去）。
import * as ui from '../../core/ui.js';
import * as assets from '../../core/assets.js';
import { MachineRig } from './machinerig.js';

export const UNIT = MachineRig.digger ? MachineRig.digger.unit : 1000;
const RAD = Math.PI / 180;
const STRUT = { cyl: [0x3A4560, 46], rod: [0x8D98AD, 22] };
const ART_SIZE = 1024;

export const siteArt = name => assets.art('site', name);

/** 休息姿勢時在 at 的那一點，經過一串關節之後在哪（設計座標，y 往下）。跟 tools/paper-scenes/machines.js 的 movePoint 同一套算法。 */
export function movePoint(rig, at, chain, pose) {
    let x = at[0], y = at[1];
    for (let i = chain.length - 1; i >= 0; i--) {
        const j = rig.joints[chain[i]], v = pose[chain[i]] || 0;
        if (j.type === 'slide') { x += j.axis[0] * v; y += j.axis[1] * v; continue; }
        const a = v * RAD, dx = x - j.at[0], dy = -(y - j.at[1]);
        x = j.at[0] + dx * Math.cos(a) - dy * Math.sin(a);
        y = j.at[1] - (dx * Math.sin(a) + dy * Math.cos(a));
    }
    return [x, y];
}

/** 一串關節一共轉了幾度。 */
function turnOf(rig, chain, pose) {
    let sum = 0;
    for (const name of chain) if (rig.joints[name].type !== 'slide') sum += pose[name] || 0;
    return sum;
}

/**
 * 把一台機械（位置表的一筆）組到 parent 底下。回傳：
 *   node             根（setPos 擺到它站的那一點；單位是設計像素）
 *   pose             { 關節: 值 }；set(關節, 值) 會夾到範圍裡；改完叫 apply() 才會動
 *   point(名字)      位置表 points 裡的一點現在在哪（根的座標：設計像素、y 往上）
 *   local(at, chain) 任何一個設計座標的點經過一串關節之後在根的哪裡
 *   slot(片的 id)    位置表裡留給 App 放東西的空位（一個跟著那一串關節動的 Node；放進去的東西用 rest(at) 給的座標）
 *   rest(at)         設計座標的一點 → 根的座標（休息姿勢）
 *   ready            圖都載好的 Promise
 */
export function buildMachine(parent, id, name) {
    const rig = MachineRig[id];
    const root = ui.size(ui.child(name || id, parent), 0, 0);
    const pose = {};
    for (const joint of Object.keys(rig.joints)) pose[joint] = 0;
    const rest = at => [at[0] - rig.origin[0], rig.origin[1] - at[1]];
    const parts = [], slots = {}, loading = [];

    for (const part of rig.parts) {
        if (part.slot) {
            const node = ui.size(ui.child('Slot_' + part.id, root), 0, 0);
            slots[part.id] = node;
            parts.push({ part, node });
        } else if (part.strut) {
            const make = kind => {
                const node = ui.solid(part.id + '_' + kind, root, STRUT[kind][0]);
                ui.size(node, part.strut[kind], STRUT[kind][1]);
                node.setPivot(0, 0.5);
                return node;
            };
            const rod = make('rod');   // 桿先建：在缸筒後面
            parts.push({ part, rod, cyl: make('cyl') });
        } else {
            const node = ui.image(part.id, root, null, { maxSize: ART_SIZE });
            ui.size(node, part.box[2], part.box[3]);
            loading.push(node.setImage(siteArt(part.art), ART_SIZE));
            parts.push({ part, node, center: [part.box[0] + part.box[2] / 2, part.box[1] + part.box[3] / 2] });
        }
    }

    const local = (at, chain) => rest(movePoint(rig, at, chain || [], pose));

    function apply() {
        for (const entry of parts) {
            const part = entry.part;
            if (part.strut) {
                const s = part.strut;
                const from = local(s.from, part.chain);
                const to = rest(movePoint(rig, movePoint(rig, s.to, [s.joint], pose), part.chain, pose));
                const angle = Math.atan2(to[1] - from[1], to[0] - from[0]) / RAD;
                entry.cyl.setPos(from[0], from[1]);
                entry.cyl.setRot(angle);
                entry.rod.setPos(to[0], to[1]);
                entry.rod.setRot(angle + 180);
                continue;
            }
            const at = local(part.slot ? rig.origin : entry.center, part.chain);
            entry.node.setPos(at[0], at[1]);
            entry.node.setRot(turnOf(rig, part.chain, pose));
        }
    }

    const machine = {
        id, rig, node: root, pose, apply, local, rest,
        ready: Promise.all(loading),
        set(joint, value) {
            const j = rig.joints[joint];
            if (!j) return 0;
            pose[joint] = j.spin ? value : Math.max(j.min, Math.min(j.max, value));
            return pose[joint];
        },
        point(pointName) {
            const p = rig.points[pointName];
            return p ? local(p.at, p.chain) : [0, 0];
        },
        slot: slotId => slots[slotId] || null,
        remove() { root.remove(); }
    };
    apply();
    return machine;
}

/** 一樣道具（位置表 props 的一筆：土堆、箱子、吊鉤）。pivot 預設在底邊中間。回傳 Node（大小是設計像素）。 */
export function buildProp(parent, propId, name, pivot) {
    const prop = MachineRig.props[propId];
    const node = ui.image(name || propId, parent, null, { maxSize: 512 });
    ui.size(node, prop.size[0], prop.size[1]);
    node.setPivot(pivot ? pivot[0] : 0.5, pivot ? pivot[1] : 0);
    node.loading = node.setImage(siteArt(prop.art), 512);
    node.prop = prop;
    return node;
}

/** 一段會自己停的動作：run(gen) 開始（先停掉上一段），cancel() 停。owner 關掉的時候協程自己會停。 */
export function runner(owner) {
    let routine = null;
    return {
        run(gen) {
            if (routine) routine.done = true;
            routine = owner.start(gen);
            return routine;
        },
        cancel() { if (routine) routine.done = true; routine = null; },
        get running() { return !!routine && !routine.done; }
    };
}

/** 往目標走，一次最多走 step。 */
export const toward = (cur, target, step) => (Math.abs(target - cur) <= step ? target : cur + Math.sign(target - cur) * step);

/** 角度的差（-180～180）。 */
export const angleDiff = (to, from) => ((((to - from) % 360) + 540) % 360) - 180;
