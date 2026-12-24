// 骨架的動作（2026-12-24）：每個動作在某個時間點，每個關節要轉幾度、移多少。
// 純函式，不 import 任何東西：App（core/doll.js）、產圖工具的自動檢查（tools/paper-scenes/doll-rig.js）、Node 的測試（tools/doll-test.mjs）用的是同一份，
// 所以「工具檢查過不會露洞」的姿勢就是 App 裡真的會出現的姿勢。
//
// 座標跟畫法一樣（tools/paper-scenes/bear.js 的設計座標：1024 見方、y 往下；一隻站著大約 850 高）。一個關節有五個值：
//   r 轉幾度、x y 移多少、sx sy 縮放（都是「離休息姿勢多少」，所以全部是 0 就是原本那張圖的樣子）。
// 方向：中間的關節（torso、head、tail、trunk）順時針為正；成對的（armL／armR、legL／legR、earL／earR）往外、往上為正——右邊是左邊鏡射的，
// 所以同一個數字兩邊是對稱的。畫面的左邊叫 L、右邊叫 R。
//
// 角度、速度都是起始值，等使用者和小孩看過再調。

const TAU = Math.PI * 2;
const clamp01 = v => Math.min(1, Math.max(0, v));
const ease = p => { p = clamp01(p); return p * p * (3 - 2 * p); };
/** 0 → 1 → 1 → 0：前 a 秒升上去、最後 b 秒降下來（t、total 都是秒）。 */
const hold = (t, total, a, b) => Math.min(ease(t / a), ease((total - t) / b));

export const AXES = ['r', 'x', 'y', 'sx', 'sy'];

/** 把 value 加到 out[joint] 的 axis 上（一個關節同時有呼吸、走路、動作時是加起來的）。 */
export function add(out, joint, axis, value) {
    const j = out[joint] || (out[joint] = { r: 0, x: 0, y: 0, sx: 0, sy: 0 });
    j[axis] += value;
}

/** 夾進這個關節能轉的範圍（limits：{ 關節: [最小, 最大] }，只管 r；沒寫的不夾）。 */
export function limit(out, limits) {
    for (const joint of Object.keys(out)) {
        const range = limits && limits[joint];
        if (range) out[joint].r = Math.min(range[1], Math.max(range[0], out[joint].r));
    }
    return out;
}

// ---------- 沒事的時候 ----------

export const BREATH = 2.9;          // 呼吸一次幾秒
export const EAR_SECONDS = 0.38;    // 耳朵抖一下幾秒
export const EAR_DEG = 9;

/** 呼吸、尾巴和象鼻輕輕擺。t 是秒，seed 讓每一隻錯開；k 是幅度（0～1，做動作的時候收小）。 */
export function idle(out, t, seed = 0, k = 1) {
    const b = Math.sin((t / BREATH + seed) * TAU);
    add(out, 'torso', 'sy', 0.012 * b * k);
    add(out, 'armL', 'r', (2 + 2 * b) * k);
    add(out, 'armR', 'r', (2 + 2 * b) * k);
    add(out, 'tail', 'r', 5 * Math.sin((t * 0.2 + seed * 1.7) * TAU) * k);
    add(out, 'trunk', 'r', 5 * Math.sin((t * 0.15 + seed * 2.3) * TAU) * k);
    add(out, 'quilt', 'sy', 0.045 * b * k);              // 睡覺的：被子一起一伏、頭跟著輕輕動
    add(out, 'snooze', 'r', 1.2 * b * k);
}

/** 抖耳朵：side 是 'L' 或 'R'，t 是抖了幾秒。 */
export function earFlick(out, side, t) {
    const p = clamp01(t / EAR_SECONDS);
    add(out, 'ear' + side, 'r', EAR_DEG * Math.sin(p * TAU * 1.5) * (1 - p));
}

// ---------- 走路 ----------

/**
 * 走路（角色都是正面的，所以是左右腳輪流抬、手跟著擺，身體往踩著的那一邊靠）。
 * step 是走到第幾步（1.5＝第二步走到一半），跟呼叫的人讓身體上下晃的是同一個數字，腳落地剛好是身體最低的時候。k 是幅度 0～1。
 */
export function gait(out, step, k = 1) {
    const lift = Math.sin((step % 1) * Math.PI), even = Math.floor(step) % 2 === 0;
    const swing = Math.sin(step * Math.PI);             // 一步一個方向：+1 是抬左腳那一步
    const up = even ? 'legL' : 'legR';
    add(out, up, 'y', -34 * lift * k);
    add(out, up, 'r', 7 * lift * k);
    add(out, 'armL', 'r', (10 - 16 * swing) * k);
    add(out, 'armR', 'r', (10 + 16 * swing) * k);
    add(out, 'torso', 'r', 2.5 * swing * k);
    add(out, 'head', 'r', -1.5 * swing * k);
    add(out, 'tail', 'r', 6 * swing * k);
}

/** 跳著過去：兩手往上、兩腳一起縮。step 跟 gait 一樣是第幾步。 */
export function leap(out, step, k = 1) {
    const air = Math.sin((step % 1) * Math.PI);
    for (const s of ['L', 'R']) {
        add(out, 'arm' + s, 'r', 50 * air * k);
        add(out, 'leg' + s, 'y', -18 * air * k);
        add(out, 'leg' + s, 'r', 7 * air * k);
    }
    add(out, 'tail', 'r', 10 * air * k);
}

// ---------- 動物和東西 ----------
// 每一種的關節都不一樣，所以動作是跟著骨架表走的（rig.osc；怎麼寫在 tools/paper-scenes/animals.js 開頭），這裡只會照著算。

/**
 * 照 list 把每個關節擺到第 t 秒（走路的話 t 是第幾步）的樣子。k 是幅度 0～1。
 * 一筆：j 關節、a 軸、at 偏多少、by 來回多少、hz 每秒幾次、ph 從哪裡開始、up 只往一邊、sharp 越大＝越偶爾才動一下。
 */
export function oscillate(out, list, t, k = 1) {
    for (const e of list || []) {
        let s = 0;
        if (e.by) {
            // up：|sin|，所以 hz 是一秒「往那邊去」幾次（不是來回幾次）
            s = Math.sin((t * e.hz * (e.up ? 0.5 : 1) + (e.ph || 0)) * TAU);
            if (e.up) s = Math.abs(s);
            if (e.sharp) s = (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), e.sharp);
        }
        add(out, e.j, e.a, ((e.at || 0) + (e.by || 0) * s) * k);
    }
}

/** 點了之後做 total 秒：開頭很快擺進去、結尾慢慢停（linger 秒是多出來的收尾，一共 total + linger 秒）。from：從擺到第幾秒的地方接著擺。 */
export function actOut(out, list, t, total, linger = 0, from = 0) {
    oscillate(out, list, from + t, hold(t, total + linger, 0.12, 0.2 + linger));
}

// ---------- 點了之後的動作 ----------
// 每一個：(out, t, total, o) — t 是開始了幾秒、total 是這次一共幾秒；開始和結束的那一刻都要回到 0。
// o.dir：對方在哪一邊（1 右、-1 左）；o.side：用哪一隻手。

const near = o => (o.dir < 0 ? 'L' : 'R');
const far = o => (o.dir < 0 ? 'R' : 'L');

export const MOVES = {
    /** 揮手：手往旁邊抬起來來回揮（頭和耳朵很大，抬超過 85 度手掌就被擋住了）。 */
    wave(out, t, total, o) {
        const arm = 'arm' + (o.side || 'R'), k = hold(t, total, 0.16, 0.18);
        add(out, arm, 'r', (62 - 22 * Math.cos(Math.max(0, t - 0.1) / 0.32 * TAU)) * k);
        add(out, 'head', 'r', (o.side === 'L' ? -4 : 4) * k);
        add(out, 'torso', 'r', (o.side === 'L' ? 1.5 : -1.5) * k);
        add(out, 'tail', 'r', 9 * Math.sin(t * 2.5 * TAU) * k);
    },

    /** 抱抱：往對方靠過去，靠近的那隻手抬起來抱，頭靠過去。 */
    hug(out, t, total, o) {
        const k = hold(t, total, 0.3, 0.3), dir = o.dir < 0 ? -1 : 1;
        const squeeze = Math.sin(clamp01((t - 0.3) / Math.max(0.1, total - 0.6)) * TAU * 1.5) * 4;   // 抱著的時候輕輕拍
        add(out, 'torso', 'r', 5 * dir * k);
        add(out, 'head', 'r', 6 * dir * k);
        add(out, 'arm' + near(o), 'r', (66 + squeeze) * k);
        add(out, 'arm' + far(o), 'r', 24 * k);
        add(out, 'tail', 'r', 8 * Math.sin(t * 2 * TAU) * k);
    },

    /** 跳：先蹲、跳起來手往上腳縮起來、落地再蹲一下。三段的比例跟畫面讓整隻離地的時間對得上。 */
    hop(out, t, total) {
        const p = t / total, down = 0.14, land = 0.7;
        if (p < down) {
            const k = ease(p / down);
            add(out, 'torso', 'y', 14 * k); add(out, 'armL', 'r', -8 * k); add(out, 'armR', 'r', -8 * k);
        } else if (p < land) {
            const q = (p - down) / (land - down), air = Math.sin(q * Math.PI), in_ = 1 - ease(q / 0.3), out_ = ease((q - 0.7) / 0.3);
            add(out, 'torso', 'y', 14 * in_ + 10 * out_);
            for (const s of ['L', 'R']) {
                add(out, 'arm' + s, 'r', 55 * air - 8 * in_);
                add(out, 'leg' + s, 'y', -18 * air); add(out, 'leg' + s, 'r', 8 * air);
                add(out, 'ear' + s, 'r', -8 * air);
            }
            add(out, 'tail', 'r', 12 * air);
        } else add(out, 'torso', 'y', 10 * (1 - ease((p - land) / (1 - land))));
    },

    /** 被點了一下：手往外張一下、點個頭。 */
    bounce(out, t, total) {
        const k = Math.sin(clamp01(t / total) * Math.PI);
        for (const s of ['L', 'R']) { add(out, 'arm' + s, 'r', 34 * k); add(out, 'ear' + s, 'r', 6 * k); }
        add(out, 'head', 'r', 3 * Math.sin(clamp01(t / total) * TAU));
        add(out, 'quilt', 'sy', 0.09 * k); add(out, 'snooze', 'r', 3 * Math.sin(clamp01(t / total) * TAU));
        add(out, 'tail', 'r', 10 * Math.sin(clamp01(t / total) * TAU * 2));
    },

    /** 左右扭一扭：身體和頭反方向，手跟著甩。 */
    wiggle(out, t, total) {
        const p = clamp01(t / total), s = Math.sin(p * 3 * TAU) * Math.min(1, p * 8) * (1 - p);
        add(out, 'torso', 'r', 5 * s); add(out, 'head', 'r', -6 * s);
        add(out, 'armL', 'r', 26 * Math.max(0, s) + 8 * (1 - p) * Math.min(1, p * 8));
        add(out, 'armR', 'r', 26 * Math.max(0, -s) + 8 * (1 - p) * Math.min(1, p * 8));
        add(out, 'tail', 'r', 14 * s);
    },

    /** 吃東西：頭湊過來一點，嚼的時候輕輕點頭（嘴一開一合在 MOVE_MOUTH）。 */
    eat(out, t, total) {
        const k = hold(t, total, 0.15, 0.2);
        add(out, 'head', 'r', 3 * k * Math.sin(t / 0.32 * TAU));
        add(out, 'head', 'y', 5 * k * Math.abs(Math.sin(t / 0.32 * Math.PI)));
        for (const s of ['L', 'R']) add(out, 'arm' + s, 'r', 16 * k);
        add(out, 'tail', 'r', 10 * Math.sin(t * 2 * TAU) * k);
    },

    /** 溜滑梯：兩手舉高。 */
    whee(out, t, total) {
        const k = hold(t, total, 0.2, 0.2);
        for (const s of ['L', 'R']) {
            add(out, 'arm' + s, 'r', (76 + 6 * Math.sin(t * 3 * TAU)) * k);
            add(out, 'leg' + s, 'r', 8 * k); add(out, 'leg' + s, 'y', -8 * k);
        }
        add(out, 'head', 'r', 3 * Math.sin(t * 1.5 * TAU) * k);
    }
};

/** 做這個動作的時候嘴巴怎麼動（回嘴的樣子；沒寫＝跟著臉）。 */
export const MOVE_MOUTH = { eat: t => (Math.floor(t / 0.16) % 2 ? 'talk1' : 'happy') };

/** 做這個動作的時候換哪張臉（沒寫＝不換）。 */
export const MOVE_FACE = { wave: 'happy', hop: 'happy', bounce: 'happy', wiggle: 'happy', hug: 'happy', eat: 'happy', whee: 'happy' };

/** 某個動作在第 t 秒的姿勢（給檢查用；App 是跟呼吸、走路加在一起算的）。 */
export function moveAt(name, t, total, o = {}) {
    const out = {};
    MOVES[name](out, t, total, o);
    return out;
}
