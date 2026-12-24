// 探險隊員（人形角色）：一副骨架，每一節是從「整隻站好的手繪插畫」切下來的一片（cutout.js 切、paintedspec.js 講怎麼切）。
// 換裝＝那幾片換成從另一張圖切下來的：髮型（頭那一片）、上衣（身體＋兩隻手的四片）、下身（腰那一片）、鞋（兩條小腿）、帽子（疊在頭上的一片）。
// 髮色、膚色是程式調的（cutout.js 的 tintPart）。有哪些東西在 wardrobe.js。
//
// 前後順序（後到前）：腿 → 上臂 → 下身 → 上衣 → 頭 → 前臂和手。
// 上臂在身體後面、繞著腋下轉（舉手時袖子從肩角和腋下中間伸出來，切口藏在身體後面）；前臂在最前面（手才能舉到臉前面），
// 所以前臂不是上臂的子節點，是每幀照肩膀和手肘算出位置擺上去的。
// 表情：眼睛、嘴是圖上本來畫好的；眨眼、笑瞇眼、張嘴是用臉的顏色蓋掉再畫一筆。
import { Container, Graphics, Sprite, Texture } from '../../../../vendor/pixi.min.mjs';
import { loadCutout, tintPart } from './cutout.js';
import { JOINTS, SOURCES, THIGHS, HAIR_REF, SKIN_REF, elbowRadius } from './paintedspec.js';
import { cleanLook, findItem } from './wardrobe.js';

export const PAINTED_HEIGHT = 356;
const SOURCE_HEIGHT = 1066;          // 圖上從頭頂到腳底大約幾像素
const LINE = 0x5A3A2A;
const INK = 0x4A3528;                // 插畫描邊的顏色（cutout.js 的 INK）
const INK_WIDTH = 3.6;               // 插畫描邊大約多粗（原圖像素）
const ARM_TILT = 0.34;               // 原圖上手臂往外斜多少（弧度）：手肘外側那段描邊從這個方向開始畫
const SHOULDER_LIFT = 0;             // 手平舉時肩膀往上聳多少（原圖像素；舉到頂就不聳了）
// 連動（2026-12-24 使用者：「骨架要跟著連動比較自然」）：動作表只寫「哪一節要到哪」，下面這幾個數字讓其他節跟著反應，每個動作都有
const LINK = {
    tilt: 0.035,        // 一隻手每多舉 1 弧度，身體往另一邊歪多少（兩手一樣高就抵消）
    sway: 0.0075,       // 手擺動的速度（弧度／秒）帶著身體晃多少；有延遲，所以身體比手慢半拍
    swayRate: 7,        // 身體跟上的快慢（越小越拖）
    head: 0.55,         // 身體歪了，頭轉回來多少（1＝頭完全保持正的）
    headRate: 5,        // 頭跟上的快慢（比身體再慢一點）
    other: 0.5,         // 另一隻手跟著身體晃、往反方向擺多少
    foreRate: 10        // 前臂跟上的快慢（上臂是 14：前臂慢一點，甩起來才有先後）
};
const REST = { armL: [0.3, 0], armR: [0.3, 0], legL: [0, 0], legR: [0, 0], head: 0, lean: 0, y: 0, squash: 0 };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);
const hex = c => (c[0] << 16) | (c[1] << 8) | c[2];

const textures = new WeakMap();      // canvas → Texture（同一張 canvas 只做一次）
const textureOf = canvas => { if (!textures.has(canvas)) textures.set(canvas, Texture.from(canvas)); return textures.get(canvas); };
const rgb = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255];

const ACTIONS = {
    // 待機時手的角度跟原圖一樣（JOINTS.armRest），每一片才會照畫的那樣接在一起，袖子和身體中間不會開一條縫
    idle(t) { const s = Math.sin(t * 2.2); return { armL: [0.3 + s * 0.02, 0.01], armR: [0.3 - s * 0.02, 0.01], squash: s * 0.008 }; },
    cheer(t) {
        const hop = Math.abs(Math.sin(t * 7)), w = Math.sin(t * 14) * 0.22;
        return { armL: [2.45, 0.45 + w], armR: [2.45, 0.45 - w], y: -hop * 34, squash: (1 - hop) * 0.04, legL: [0.08 * hop, 0.2 * hop], legR: [0.08 * hop, 0.2 * hop], eyes: 'happy', mouth: 'open', done: t > 1.8 };
    },
    // 揮手：上臂往旁邊抬到肩膀的高度（幾乎不動），只有前臂繞著手肘左右擺、手在頭的旁邊——
    // 原本是整隻手舉到頭頂、手肘往頭彎，手會伸進頭髮裡，像在抓頭（2026-12-24 使用者說「很不像人」）
    wave(t) { const s = Math.sin(t * 9.5); return { armR: [1.72 + s * 0.05, 1.12 + s * 0.42], armL: [0.22, 0.12], head: 0.05, eyes: 'happy', mouth: 'open', done: t > 1.7 }; },
    nod(t) { return { head: Math.sin(t * 16) * 0.07, armL: [0.2, 0.08], armR: [0.2, 0.08], done: t > 0.5 }; },
    think(t) { return { armR: [0.55, 2.35], armL: [0.3, 0.12], head: -0.1 + Math.sin(t * 1.6) * 0.02, lean: -0.02, mouth: 'flat', done: t > 2.6 }; },
    sad() { return { armL: [0.1, 0.02], armR: [0.1, 0.02], head: 0.06, y: 5, squash: 0.02, eyes: 'closed', mouth: 'sad' }; },
    surprise(t) { return { armL: [0.9, 0.5], armR: [0.9, 0.5], y: t < 0.2 ? -14 * Math.sin(t / 0.2 * Math.PI) : 0, mouth: 'o', done: t > 1.1 }; },
    walk(t) {
        const s = Math.sin(t * 8.5), c = Math.cos(t * 8.5);
        return { legL: [0.02, Math.max(0, c) * 0.85], legR: [0.02, Math.max(0, -c) * 0.85], armL: [0.26, 0.35], armR: [0.26, 0.35], swing: s * 0.6, y: -Math.abs(c) * 6, lean: 0.02 * s };
    },
    dance(t) {
        const s = Math.sin(t * 9), k = Math.sin(t * 4.5);
        return {
            armL: [1.5 + s * 0.9, 0.8], armR: [1.5 - s * 0.9, 0.8], lean: k * 0.08, head: -k * 0.1,
            legL: [Math.max(0, k) * 0.2, Math.max(0, k) * 0.4], legR: [Math.max(0, -k) * 0.2, Math.max(0, -k) * 0.4],
            y: -Math.abs(s) * 10, eyes: 'happy', mouth: 'open', done: t > 2.8
        };
    },
    spin(t) { const p = clamp01(t / 0.55); return { armL: [0.9, 0.2], armR: [0.9, 0.2], y: -Math.sin(p * Math.PI) * 22, flip: Math.cos(p * Math.PI * 2), eyes: 'happy', mouth: 'open', done: t > 0.65 }; }
};
ACTIONS.sad = (inner => t => Object.assign(inner(t), { done: t > 1.6 }))(ACTIONS.sad);

const NO_BACK = typeof location !== 'undefined' && /[?&]noback\b/.test(location.search);

export function createPaintedAvatar(initial) {
    let look = cleanLook(initial);
    const J = JOINTS;
    const view = new Container();
    const shadowG = new Graphics();
    shadowG.ellipse(0, 4, 78, 13).fill({ color: 0x3A2A1A, alpha: 0.22 });
    view.addChild(shadowG);
    const root = new Container();
    view.addChild(root);
    root.scale.set(PAINTED_HEIGHT / SOURCE_HEIGHT);
    const make = parent => parent.addChild(new Container());
    const at = (node, p, from) => { node.position.set(p[0] - from[0], p[1] - from[1]); return node; };
    const origin = [J.center, J.ground];
    const mirrorX = p => [J.center * 2 - p[0], p[1]];

    // 每一片的 Sprite：名字 → { sprite, pivot }（pivot＝這一片掛在哪個關節上，原圖座標）
    const slots = {};
    const slot = (name, parent, pivot) => {
        const sprite = new Sprite(Texture.EMPTY);
        parent.addChild(sprite);
        slots[name] = { sprite, pivot };
        return sprite;
    };

    const legs = [0, 1].map(i => {
        const side = i ? 'R' : 'L';
        const hipAt = i ? mirrorX(J.hip) : J.hip, kneeAt = i ? mirrorX(J.knee) : J.knee;
        const hip = at(make(root), hipAt, origin);
        slot('thigh' + side, hip, hipAt);
        const knee = at(make(hip), kneeAt, hipAt);
        slot('shin' + side, knee, kneeAt);
        return { hip, knee };
    });
    const torso = at(make(root), J.waist, origin);
    const arms = [0, 1].map(i => {
        const side = i ? 'R' : 'L';
        const shoulderAt = i ? mirrorX(J.shoulder) : J.shoulder, elbowAt = i ? mirrorX(J.elbow) : J.elbow;
        const shoulder = at(make(torso), shoulderAt, J.waist);
        slot('upper' + side, shoulder, shoulderAt);
        return { side, shoulder, shoulderAt, elbowAt, home: [shoulderAt[0] - J.waist[0], shoulderAt[1] - J.waist[1]], reach: [elbowAt[0] - shoulderAt[0], elbowAt[1] - shoulderAt[1]] };
    });
    slot('bottom', torso, J.waist);
    const neckG = torso.addChild(new Graphics());      // 領口露出來的脖子：上衣那一片的皮膚擦掉了，這裡用現在的膚色補
    slot('top', torso, J.waist);
    const head = at(make(torso), J.neck, J.waist);
    slot('head', head, J.neck);
    const faceG = head.addChild(new Graphics());
    slot('hat', head, J.neck);
    for (const arm of arms) {
        arm.fore = make(torso);                      // 前臂：在最前面，位置每幀算
        slot('lower' + arm.side, arm.fore, arm.elbowAt);
        arm.rim = arm.fore.addChild(new Graphics());      // 手肘彎起來時外側露出來的那段圓角：原圖上那裡是手臂裡面、沒有描邊，補一段
        arm.rimKey = '';
    }

    const pose = JSON.parse(JSON.stringify(REST));
    const state = { action: 'idle', time: 0, loop: true, flip: 1, side: 1, back: false, sway: 0, blink: 0, nextBlink: 2.5, face: '', ready: false, elbowR: 26, link: { sweepL: 0.3, sweepR: 0.3, sway: 0, head: 0 }, skin: hex(SKIN_REF[0]), counts: { blink: 0, play: 0, loads: 0 } };

    // 哪一片用哪一張圖、要不要調色
    const role = name => (name === 'head' ? 'hair' : name === 'hat' ? 'hat' : name === 'bottom' ? 'bottom' : /^shin/.test(name) ? 'shoes' : /^thigh/.test(name) ? null : 'top');
    const specOf = name => {
        const slot = role(name);
        return slot ? SOURCES[slot][look[slot]] || null : THIGHS;      // 大腿每一套都一樣
    };
    let ticket = 0;
    function refresh() {
        const mine = ++ticket;
        const names = Object.keys(slots).filter(name => specOf(name) && specOf(name).parts[name]);
        const hairTo = (findItem('hairColor', look.hairColor) || {}).tint, skinTo = (findItem('skin', look.skin) || {}).tint;
        return Promise.all(names.map(name => loadCutout(specOf(name)))).then(cuts => {
            if (mine !== ticket || view.destroyed) return;      // 等圖的時候又換了造型，或這一隻已經被拿掉了（更衣室的格子）
            for (const name of Object.keys(slots)) slots[name].sprite.visible = names.includes(name);
            names.forEach((name, i) => {
                const s = slots[name], part = cuts[i].parts[name];
                const rules = [];
                if (name === 'head' && hairTo !== undefined) rules.push({ refs: HAIR_REF, base: HAIR_REF[0], to: rgb(hairTo), tol: 30 });
                // 背面（營地往上走）：沒有背面的圖，頭那一片把臉的膚色換成髮色，五官再用髮色蓋掉（drawFace）
                if (name === 'head' && state.back) rules.push({ refs: SKIN_REF, base: SKIN_REF[0], to: hairTo === undefined ? HAIR_REF[0] : rgb(hairTo), tol: 20 });
                else if (skinTo !== undefined && name !== 'hat' && name !== 'top' && name !== 'bottom') rules.push({ refs: SKIN_REF, base: SKIN_REF[0], to: rgb(skinTo), tol: 20 });
                const key = (name === 'head' ? look.hairColor + (state.back ? '/back' : '') : '') + '/' + look.skin;
                s.sprite.texture = textureOf(tintPart(part, key, rules));
                s.sprite.position.set(part.x - s.pivot[0], part.y - s.pivot[1]);
            });
            state.skin = skinTo === undefined ? hex(SKIN_REF[0]) : skinTo;
            state.hair = hairTo === undefined ? hex(HAIR_REF[0]) : hairTo;
            state.elbowR = elbowRadius(SOURCES.top[look.top]);
            neckG.clear();
            neckG.ellipse(J.neck[0] - J.waist[0], J.neck[1] + 22 - J.waist[1], 40, 28).fill(state.skin);
            state.ready = true;
            state.face = '';
            state.counts.loads++;
        });
    }

    // 臉上蓋的那幾筆（座標相對於脖子）
    function drawFace(eyes, mouth) {
        const g = faceG;
        g.clear();
        const rel = p => [p[0] - J.neck[0], p[1] - J.neck[1]];
        if (state.back) {
            for (const eye of J.eyes) { const [x, y] = rel(eye); g.ellipse(x, y, 30, 30).fill(state.hair); }
            const [mx, my] = rel(J.mouth);
            g.ellipse(mx, my - 10, 62, 44).fill(state.hair);
            return;
        }
        if (eyes === 'happy' || eyes === 'closed') {
            for (const eye of J.eyes) {
                const [x, y] = rel(eye);
                g.ellipse(x, y, 21, 22).fill(state.skin);
                if (eyes === 'happy') g.moveTo(x - 15, y + 5).quadraticCurveTo(x, y - 13, x + 15, y + 5);
                else g.moveTo(x - 15, y).quadraticCurveTo(x, y + 10, x + 15, y);
                g.stroke({ width: 4, color: LINE, cap: 'round' });
            }
        }
        if (mouth && mouth !== 'smile') {
            const [x, y] = rel(J.mouth);
            g.ellipse(x, y + 3, 34, 17).fill(state.skin);
            if (mouth === 'open') {
                g.moveTo(x - 20, y - 5).quadraticCurveTo(x, y + 26, x + 20, y - 5).closePath().fill(0xA8483C);
                g.stroke({ width: 3.5, color: LINE, join: 'round' });
                g.ellipse(x, y + 8, 9, 5).fill(0xE9917F);
            } else if (mouth === 'o') {
                g.ellipse(x, y + 3, 9, 11).fill(0xA8483C);
                g.stroke({ width: 3.5, color: LINE });
            } else if (mouth === 'flat') {
                g.moveTo(x - 13, y + 1).lineTo(x + 13, y).stroke({ width: 3.5, color: LINE, cap: 'round' });
            } else if (mouth === 'sad') {
                g.moveTo(x - 15, y + 7).quadraticCurveTo(x, y - 6, x + 15, y + 7).stroke({ width: 3.5, color: LINE, cap: 'round' });
            }
        }
    }

    function play(name, options = {}) {
        if (!ACTIONS[name]) name = 'idle';
        state.action = name;
        state.time = 0;
        state.loop = !!options.loop || name === 'walk' || name === 'idle';
        state.counts.play++;
    }

    function setLook(next, options = {}) {
        look = cleanLook(Object.assign({}, look, next));
        if (options.spin) play('spin');
        return refresh();
    }

    function update(dt) {
        if (dt > 0.05) dt = 0.05;
        state.time += dt;
        let target = ACTIONS[state.action](state.time);
        if (target.done && !state.loop) { play('idle'); target = ACTIONS.idle(0); }
        if (state.hold) target = Object.assign({}, target, state.hold);      // 除錯：debug.state.hold = { armL: [舉, 彎], legL: [張, 抬], head, lean… } 把那幾節釘在指定的角度（檢查關節用）
        const k = clamp01(dt * 14);
        for (const key of ['armL', 'armR', 'legL', 'legR']) {
            const to = target[key] || REST[key];
            pose[key][0] = lerp(pose[key][0], to[0], k);
            pose[key][1] = lerp(pose[key][1], to[1], /^arm/.test(key) ? clamp01(dt * LINK.foreRate) : k);
        }
        for (const key of ['head', 'lean', 'y', 'squash']) pose[key] = lerp(pose[key], target[key] || 0, k);
        state.sway = lerp(state.sway, target.swing || 0, k);
        state.flip = target.flip === undefined ? lerp(state.flip, 1, clamp01(dt * 20)) : target.flip;

        // 連動：手一動，身體、頭、另一隻手跟著反應（腳不動：腳在地上滑反而假）
        const link = state.link, sweepL = pose.armL[0] + pose.armL[1], sweepR = pose.armR[0] + pose.armR[1];
        const speedL = dt > 0 ? (sweepL - link.sweepL) / dt : 0, speedR = dt > 0 ? (sweepR - link.sweepR) / dt : 0;
        link.sweepL = sweepL;
        link.sweepR = sweepR;
        const push = Math.max(-6, Math.min(6, speedR - speedL));      // 右手往外甩是正的
        link.sway = lerp(link.sway, push * LINK.sway, clamp01(dt * LINK.swayRate));
        const bodyTilt = (pose.armL[0] - pose.armR[0]) * LINK.tilt + link.sway;      // 加在動作表的 lean 上面
        link.head = lerp(link.head, -bodyTilt * LINK.head, clamp01(dt * LINK.headRate));
        const otherL = Math.max(0, link.sway) * LINK.other * 4, otherR = Math.max(0, -link.sway) * LINK.other * 4;

        // 手：圖上本來就往外張 armRest，所以要扣掉
        const up = [pose.armL[0] + otherL + state.sway * 0.3 - J.armRest, -(pose.armR[0] + otherR - state.sway * 0.3 - J.armRest)];
        const bend = [pose.armL[1] + otherL * 0.6, -(pose.armR[1] + otherR * 0.6)];
        arms.forEach((arm, i) => {
            arm.shoulder.rotation = up[i];
            const c = Math.cos(up[i]), s = Math.sin(up[i]);
            // 手平舉的時候肩膀聳一點（手臂上緣才不會比肩角低一截），舉到頂就回來
            const hx = arm.home[0], hy = arm.home[1] - SHOULDER_LIFT * Math.max(0, Math.sin(Math.abs(up[i]) * Math.PI / 2.15));
            arm.shoulder.position.set(hx, hy);
            arm.fore.position.set(hx + arm.reach[0] * c - arm.reach[1] * s, hy + arm.reach[0] * s + arm.reach[1] * c);
            arm.fore.rotation = up[i] + bend[i];
            // 前臂那一頭的半圓，被上臂蓋住的部分看不到；彎多少度，外側就露出多少度的圓弧——只在那一段補描邊
            // （整圈都畫的話，手伸直時手臂中間會多一條線）
            const open = i ? Math.max(0, -bend[i]) : Math.max(0, bend[i]), key = Math.round(open * 40) + '/' + state.elbowR;
            if (key !== arm.rimKey) {
                arm.rimKey = key;
                arm.rim.clear();
                if (open > 0.06) {
                    const from = i ? Math.PI - ARM_TILT : ARM_TILT, to = i ? from + open : from - open, r = state.elbowR - INK_WIDTH / 2;
                    arm.rim.arc(0, 0, r, Math.min(from, to), Math.max(from, to)).stroke({ width: INK_WIDTH, color: INK, cap: 'round' });
                }
            }
        });
        // 腿：[往外張, 抬起來 0～1]；抬腿＝整條腿變短（小腿和鞋不跟著扁）、膝蓋往外一點
        [pose.legL, pose.legR].forEach((leg, i) => {
            const sign = i ? -1 : 1, squeeze = 1 - leg[1] * 0.3;
            legs[i].hip.rotation = sign * leg[0];
            legs[i].hip.scale.y = squeeze;
            legs[i].knee.scale.y = 1 / squeeze;
            legs[i].knee.rotation = -sign * leg[1] * 0.3;
        });
        torso.rotation = pose.lean + bodyTilt;
        head.rotation = pose.head + link.head;
        torso.scale.set(1 + pose.squash, 1 - pose.squash);
        root.position.y = pose.y;
        const air = Math.min(1, Math.max(0, -pose.y / 40));
        shadowG.scale.set(1 - air * 0.35);
        shadowG.alpha = 1 - air * 0.5;
        root.scale.x = state.flip * state.side * PAINTED_HEIGHT / SOURCE_HEIGHT;

        // 表情和眨眼
        state.nextBlink -= dt;
        if (state.nextBlink <= 0) { state.blink = 0.13; state.nextBlink = 2.4 + Math.random() * 3; state.counts.blink++; }
        if (state.blink > 0) state.blink -= dt;
        const eyes = target.eyes || (state.blink > 0 ? 'closed' : 'open'), mouth = target.mouth || 'smile';
        const face = eyes + '/' + mouth + '/' + state.skin + (state.back ? '/back/' + state.hair : '');
        if (face !== state.face) { state.face = face; drawFace(eyes, mouth); }
    }

    /** 面向哪邊：'left' 左右翻過來、'up' 背面（臉換成頭髮）、'down'／'right' 原本的樣子。網址加 ?noback＝不要背面。 */
    function setFacing(dir) {
        state.side = dir === 'left' ? -1 : 1;
        const back = dir === 'up' && !NO_BACK;
        if (back !== state.back) { state.back = back; state.face = ''; refresh(); }
    }

    refresh();
    update(0.016);
    return {
        view, update, play, setLook, setFacing,
        get look() { return Object.assign({}, look); },
        get action() { return state.action; },
        get ready() { return state.ready; },
        debug: { state, pose, slots }
    };
}

/** 包成版面系統的一個 Node：隊員腳底在框的下緣中間、照框的高縮放。options.still＝不會動（更衣室格子裡的小圖）。 */
export function paintedNode(ui, name, parent, look, options = {}) {
    const node = ui.child(name, parent);
    const avatar = createPaintedAvatar(look);
    node.addChild(avatar.view);
    node.layoutFn = n => {
        avatar.view.scale.set(Math.min(n._h / PAINTED_HEIGHT, n._w / 250));
        avatar.view.position.set((0.5 - n.pivotUV.x) * n._w, n.pivotUV.y * n._h);
    };
    if (!options.still) node.onUpdate(dt => avatar.update(dt));
    node.avatar = avatar;
    return node;
}
