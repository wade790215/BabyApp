// 程式組的 3D 隊員：雙辮子、淡藍上衣、珊瑚色裙子（照插畫隊員的配色），大頭、手腳短短的。
// 每一節一個關節，動作是當場算的，沒有模型檔也沒有動畫檔。面向 +z（面對鏡頭）。
import * as THREE from './vendor/three.module.min.js';
import { bendable } from './bend.js';
import { Shapes, ball, tube, custom } from './shapes.js';

const SKIN = ['#ffdcb8', '#fbcda2'], HAIR = ['#a45f3d', '#7c4029'], SHIRT = ['#b9e3f2', '#8fc9e0'], SKIRT = ['#ff9a8c', '#ee7469'], WHITE = ['#ffffff', '#e6e6de'];
const LEG = 0.36;       // 腿長＝腰的高度

const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function buildPerson() {
    const skin = bendable(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const put = (parent, draw) => { const s = new Shapes(); draw(s); const m = s.mesh(skin); parent.add(m); return m; };
    const root = new THREE.Group(), turn = joint(root, 0, 0, 0), hips = joint(turn, 0, LEG, 0), chest = joint(hips, 0, 0, 0);

    put(chest, s => {
        s.add(custom('skirt', () => new THREE.LatheGeometry([[0, -0.1], [0.27, -0.11], [0.275, -0.08], [0.19, 0.12], [0, 0.13]].map(p => new THREE.Vector2(p[0], p[1])), 20)), SKIRT, [0, 0.02, 0], [1, 1, 0.9]);
        s.add(custom('shirt', () => new THREE.LatheGeometry([[0, 0], [0.195, 0], [0.2, 0.03], [0.175, 0.2], [0.13, 0.3], [0.07, 0.34], [0, 0.34]].map(p => new THREE.Vector2(p[0], p[1])), 20)), SHIRT, [0, 0.1, 0], [1, 1, 0.84]);
        s.add(tube(0.065, 0.07), SKIN[1], [0, 0.44, 0], [1, 0.1, 1]);
        // 背上的探險小背包，從後面看也認得出是誰
        s.add(ball(12, 10), ['#f4c25b', '#d99a37'], [0, 0.26, -0.2], [0.15, 0.17, 0.1]);
        s.add(ball(10, 8), '#c98630', [0, 0.21, -0.285], [0.085, 0.07, 0.035]);
    });

    const head = joint(chest, 0, 0.46, 0);
    put(head, s => {
        s.add(ball(24, 18), SKIN, [0, 0.31, 0.01], [0.365, 0.335, 0.335]);
        for (const x of [-1, 1]) {
            s.add(ball(8, 6), SKIN[1], [x * 0.36, 0.27, 0], [0.05, 0.07, 0.045]);
            s.add(ball(8, 6), '#ffb4a0', [x * 0.215, 0.2, 0.27], [0.06, 0.035, 0.03], [0, x * 0.6, 0]);
        }
        s.add(ball(8, 6), '#f3b48c', [0, 0.245, 0.348], [0.026, 0.02, 0.02]);
        s.add(custom('smile', () => new THREE.TorusGeometry(0.06, 0.011, 6, 12, Math.PI * 0.8)), '#a8503f', [0, 0.205, 0.325], 1, [0.25, 0, Math.PI * 1.1]);
        // 頭髮：後腦一整顆，前面兩片斜瀏海中分
        s.add(ball(24, 18), HAIR, [0, 0.36, -0.055], [0.4, 0.36, 0.355]);
        for (const x of [-1, 1]) {
            s.add(ball(16, 12), HAIR, [x * 0.17, 0.535, 0.165], [0.22, 0.12, 0.17], [0.55, x * 0.35, x * -0.42]);
            s.add(ball(12, 9), HAIR, [x * 0.325, 0.4, 0.12], [0.085, 0.17, 0.12], [0, 0, x * 0.12]);
        }
    });
    const eyes = joint(head, 0, 0.3, 0);
    put(eyes, s => {
        for (const x of [-1, 1]) {
            s.add(ball(12, 10), '#3b2720', [x * 0.14, 0, 0.312], [0.043, 0.064, 0.028], [0, x * 0.4, 0]);
            s.add(ball(6, 5), '#ffffff', [x * 0.14 + 0.012, 0.024, 0.336], [0.014, 0.018, 0.008]);
        }
    }).castShadow = false;
    const braids = [-1, 1].map(x => {
        const j = joint(head, x * 0.345, 0.2, -0.06);
        put(j, s => {
            s.add(ball(10, 8), HAIR, [x * 0.02, -0.03, 0], [0.085, 0.08, 0.085]);
            s.add(ball(10, 8), HAIR, [x * 0.035, -0.13, 0], [0.075, 0.07, 0.075]);
            s.add(ball(8, 6), '#f2705f', [x * 0.045, -0.2, 0], [0.05, 0.025, 0.05]);
            s.add(ball(10, 8), HAIR, [x * 0.06, -0.27, 0], [0.065, 0.09, 0.065], [0, 0, x * 0.2]);
        });
        return j;
    });
    const arms = [-1, 1].map(x => {
        const j = joint(chest, x * 0.15, 0.37, 0);
        put(j, s => {
            s.add(tube(0.055, 0.085), SHIRT, [0, -0.06, 0], [1, 0.16, 1]);
            s.add(ball(10, 8), SHIRT[0], [0, 0.01, 0], [0.06, 0.05, 0.06]);
            s.add(tube(0.045, 0.04), SKIN, [0, -0.19, 0], [1, 0.16, 1]);
            s.add(ball(10, 8), SKIN[0], [0, -0.28, 0.005], 0.055);
        });
        return j;
    });
    const legs = [-1, 1].map(x => {
        const j = joint(hips, x * 0.09, 0, 0);
        put(j, s => {
            s.add(tube(0.065, 0.055), SKIN, [0, -0.11, 0], [1, 0.22, 1]);
            s.add(tube(0.06, 0.06), WHITE, [0, -0.25, 0], [1, 0.1, 1]);
            s.add(ball(12, 8), WHITE, [0, -0.315, 0.035], [0.075, 0.055, 0.115]);
            s.add(ball(12, 6), '#f2705f', [0, -0.345, 0.035], [0.078, 0.02, 0.118]);
        });
        return j;
    });

    const me = { root, facing: 0, pace: 0, stride: 0, blinkIn: 2, footfall: 0 };
    const armBase = 0.28;
    /** speed 是現在每秒走幾格；want 是想面向的角度（null＝不轉）。踩下去的那一刻 footfall 加一。 */
    me.update = (dt, speed, want, t) => {
        if (want !== null) {
            const gap = Math.atan2(Math.sin(want - me.facing), Math.cos(want - me.facing));
            me.facing += gap * (1 - Math.exp(-13 * dt));
        }
        turn.rotation.y = me.facing;
        me.pace = damp(me.pace, speed, 12, dt);
        const walk = Math.min(1, me.pace / 1.2), run = Math.max(0, Math.min(1, (me.pace - 2.6) / 1.8));
        const before = Math.floor(me.stride / Math.PI);
        me.stride += dt * me.pace * (4.7 - run * 1.1);
        if (Math.floor(me.stride / Math.PI) !== before && walk > 0.5) me.footfall++;
        const s = Math.sin(me.stride), c = Math.abs(Math.cos(me.stride)), idle = 1 - walk;
        const swing = (0.55 + run * 0.45) * walk;
        legs[0].rotation.x = -s * swing; legs[1].rotation.x = s * swing;
        arms[0].rotation.set(s * swing * 1.05 - run * 0.25, 0, -armBase - run * 0.2 - idle * Math.sin(t * 2) * 0.025);
        arms[1].rotation.set(-s * swing * 1.05 - run * 0.25, 0, armBase + run * 0.2 + idle * Math.sin(t * 2) * 0.025);
        hips.position.y = LEG + (1 - c) * -0.035 * walk + c * (0.02 + run * 0.05) * walk;
        chest.rotation.set(0.05 * walk + run * 0.16, s * 0.13 * walk, 0);
        chest.scale.y = 1 + idle * Math.sin(t * 2) * 0.012;
        head.rotation.set(-run * 0.1, -s * 0.09 * walk + idle * Math.sin(t * 0.7) * 0.1, Math.sin(me.stride) * 0.035 * walk);
        const lag = Math.sin(me.stride * 2 - 0.7) * 0.16 * walk;
        braids.forEach((b, i) => { b.rotation.set(0.12 * walk + run * 0.5 + lag, 0, (i ? 1 : -1) * (0.12 + run * 0.22 + Math.abs(lag) * 0.4)); });
        me.blinkIn -= dt;
        if (me.blinkIn < -0.13) me.blinkIn = 1.8 + Math.random() * 3;
        eyes.scale.y = me.blinkIn < 0 ? 0.12 : 1;
    };
    return me;
}
