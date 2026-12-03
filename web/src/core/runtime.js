// 每一幀要做的事：Update、協程、指標狀態。對應 Unity 的 MonoBehaviour.Update 與 StartCoroutine。
//
// 協程寫成 generator：
//   yield;            等下一幀（yield return null）
//   yield 0.5;        等 0.5 秒（WaitForSecondsRealtime）
//   yield* other();   跑完另一段再回來（yield return OtherRoutine()）
//   yield promise;    等 Promise 結束
// 擁有它的 Node 被關掉（setActive(false) 或它的祖先被關掉）協程就停，跟 Unity 一樣。

export const time = {
    dt: 0,      // 這一幀過了幾秒（最多 0.1，分頁切回來時不會一次跳一大步）
    now: 0,     // 開始到現在的秒數
    frame: 0
};

/** 現在有沒有手指（或滑鼠鍵）按著。 */
export const pointer = { downCount: 0, get isDown() { return this.downCount > 0; } };

if (typeof window !== 'undefined') {
    const ids = new Set();
    window.addEventListener('pointerdown', e => { ids.add(e.pointerId); pointer.downCount = ids.size; }, true);
    const up = e => { ids.delete(e.pointerId); pointer.downCount = ids.size; };
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    window.addEventListener('blur', () => { ids.clear(); pointer.downCount = 0; });
}

const updaters = [];
const routines = [];

/** 每一幀叫一次 fn(dt)，只在 node 開著的時候叫。回傳一個取消用的函式。 */
export function addUpdater(node, fn) {
    const entry = { node, fn, dead: false };
    updaters.push(entry);
    return () => { entry.dead = true; };
}

class Routine {
    constructor(owner, gen) {
        this.owner = owner;
        this.stack = [gen];
        this.wait = 0;
        this.promise = null;
        this.done = false;
    }
}

function step(r) {
    while (!r.done) {
        const gen = r.stack[r.stack.length - 1];
        let res;
        try {
            res = gen.next();
        } catch (e) {
            r.done = true;
            console.error('[BabyApp] 協程丟出例外', e);
            return;
        }
        if (res.done) {
            r.stack.pop();
            if (r.stack.length === 0) r.done = true;
            continue;
        }
        const v = res.value;
        if (v == null) return;
        if (typeof v === 'number') { r.wait = v; return; }
        if (typeof v.next === 'function') { r.stack.push(v); continue; }
        if (typeof v.then === 'function') {
            r.promise = v;
            const clear = () => { if (r.promise === v) r.promise = null; };
            v.then(clear, clear);
            return;
        }
        return;
    }
}

/** 開始一段協程（馬上跑到第一個 yield）。gen 可以是 generator 物件或 generator 函式。 */
export function startRoutine(owner, gen) {
    if (typeof gen === 'function') gen = gen();
    const r = new Routine(owner, gen);
    step(r);
    if (!r.done) routines.push(r);
    return r;
}

export function stopRoutine(r) {
    if (r) r.done = true;
}

export function stopRoutinesOf(owner) {
    for (const r of routines) if (r.owner === owner) r.done = true;
}

/** 協程是不是還在跑。 */
export function isRunning(r) {
    return !!r && !r.done;
}

/** 主迴圈每一幀叫一次。 */
export function tick(deltaSeconds) {
    time.dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    time.now += time.dt;
    time.frame++;

    for (let i = 0; i < updaters.length; i++) {
        const u = updaters[i];
        if (u.dead) { updaters.splice(i--, 1); continue; }
        if (!u.node || u.node.activeInHierarchy) {
            try { u.fn(time.dt); } catch (e) { console.error('[BabyApp] Update 丟出例外', e); }
        }
    }

    const count = routines.length;
    for (let i = 0; i < count; i++) {
        const r = routines[i];
        if (r.done) continue;
        if (r.owner && !r.owner.activeInHierarchy) { r.done = true; continue; }
        if (r.promise) continue;
        if (r.wait > 0) {
            r.wait -= time.dt;
            if (r.wait > 0) continue;
        }
        step(r);
    }
    for (let i = routines.length - 1; i >= 0; i--) if (routines[i].done) routines.splice(i, 1);
}

// ---------- 常用的數學（對應 Mathf）----------

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * clamp01(t);
export const lerpUnclamped = (a, b, t) => a + (b - a) * t;
export const moveTowards = (cur, target, maxDelta) =>
    Math.abs(target - cur) <= maxDelta ? target : cur + Math.sign(target - cur) * maxDelta;
export const smoothStep = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
/** Random.Range(min, max) 的整數版：含 min、不含 max。 */
export const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min));
export const randomRange = (min, max) => min + Math.random() * (max - min);
export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
}
