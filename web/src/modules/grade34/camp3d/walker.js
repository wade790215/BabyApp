// 營地 3D 的走路規則（純函式，只用 campgrid.js；Node 可以直接測）。
// 規則照 2D 的 screens/camp.js（走路、尋路、搖桿、鍵盤、findNear、arrive），只是面向從四個方向改成角度。
// 座標是格子單位的小數：x 往右、y（＝3D 的 z）往下＝往鏡頭這邊。
import { findPath, smoothPath, footBlocked, isBlocked, nearestWalk, slide, facingOf } from '../campgrid.js';

/** 四個方向對應的角度，跟 proto3d 同一套：angle = atan2(vx, vz)，0＝朝鏡頭（下）。 */
export const FACE_ANGLE = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };

export function createWalker(map, occ, { speed = 3.6 } = {}) {
    const getOcc = () => (occ ? occ() : {});
    let facing = 'down';
    const w = {
        x: map.home.c + 0.5, y: map.home.r + 0.5,
        angle: 0, path: null, then: null, walking: false,
        speed,
        get facing() { return facing; },      // 角度換成最近的四個方向（除錯相容）
        place(x, y) { w.x = x; w.y = y; },
        /** 換一張地圖（營地小屋 S3：進屋換成 makeHutMap 的那一張、出來換回戶外的）。走到一半的路照走（路上的點本來就算好了）。 */
        setMap(m) { if (m) map = m; },
        get map() { return map; },
        stop() { w.path = null; w.then = null; w.walking = false; },
        /** x 往右為正、y 往畫面上方為正，長度 0～1；一推就取消原本的路（不叫 then）。 */
        steer(sx, sy) {
            sx = +sx || 0; sy = +sy || 0;
            const len = Math.hypot(sx, sy);
            if (len > 1) { sx /= len; sy /= len; }
            steerX = sx; steerY = sy;
            if ((sx || sy) && w.path) { w.path = null; w.then = null; }
        },
        get steering() { return { x: steerX, y: steerY }; },
        /** 走到某一格（繞過擋路的）；到了叫 then。走不到就原地叫 then 回 false。ready＝已經算好的路。 */
        goTo(cell, then, ready) {
            const o = getOcc();
            let soft = null, path = ready || findPath(map, o, w, cell);
            if (!path) { soft = { soft: true }; path = findPath(map, o, w, cell, soft); }
            if (!path) { w.stop(); if (then) then(); return false; }
            w.path = smoothPath(map, o, w, path, soft || (footBlocked(map, o, w.x, w.y) ? { soft: true } : null));
            w.then = then || null;
            return true;
        },
        /** 走到地上某個點（格子單位小數）；點到擋路的格就走到最近能站的那一格。 */
        walkToPoint(pt) {
            const o = getOcc();
            let cell = { c: Math.max(0, Math.min(map.cols - 1, Math.floor(pt.x))), r: Math.max(0, Math.min(map.rows - 1, Math.floor(pt.y))) };
            if (isBlocked(map, cell.c, cell.r, o)) cell = nearestWalk(map, o, cell.c, cell.r);
            if (cell) w.goTo(cell);
        },
        /** 面向一個方向（'down'｜'up'｜'left'｜'right'）或一個角度（弧度）。 */
        face(dirOrAngle) {
            if (typeof dirOrAngle === 'string') {
                if (FACE_ANGLE[dirOrAngle] === undefined) return;
                w.angle = FACE_ANGLE[dirOrAngle]; facing = dirOrAngle;
            } else if (Number.isFinite(dirOrAngle)) setAngle(dirOrAngle);
        },
        /** 轉向地上的某一點（格子單位）。 */
        lookAt(x, y) {
            const dx = x - w.x, dy = y - w.y;
            if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
            setAngle(Math.atan2(dx, dy));
        },
        /** 走一步。回 { moved: 這一步走了幾格, arrived: 這一步走到路的終點（then 在這裡叫，只叫一次） }。 */
        step(dt) {
            let moved = 0, arrived = false;
            if (steerX || steerY) {
                const vx = steerX * w.speed, vy = -steerY * w.speed * STEER_DEPTH;
                const next = slide(map, getOcc(), w, vx * dt, vy * dt);
                moved = Math.hypot(next.x - w.x, next.y - w.y);
                w.x = next.x; w.y = next.y;
                setAngle(Math.atan2(vx, vy));
                w.walking = true;
            } else if (w.path && w.path.length) {
                w.walking = true;
                let left = w.speed * dt;
                while (left > 0 && w.path && w.path.length) {
                    const to = w.path[0], dx = to.x - w.x, dy = to.y - w.y, d = Math.hypot(dx, dy);
                    if (d > 1e-6) setAngle(Math.atan2(dx, dy));
                    if (d <= left || d < 1e-4) {
                        w.x = to.x; w.y = to.y; left -= d; moved += d;
                        w.path.shift();
                    } else {
                        w.x += dx / d * left; w.y += dy / d * left; moved += left; left = 0;
                    }
                }
                if (!w.path.length) { arrived = true; finish(); }
            } else if (w.walking) w.stop();
            return { moved, arrived };
        },
        /** 除錯用：直接瞬間走到路的終點，叫 then。沒在走路回 false。 */
        arrive() {
            if (!w.path || !w.path.length) return false;
            const last = w.path[w.path.length - 1];
            w.x = last.x; w.y = last.y;
            finish();
            return true;
        }
    };
    let steerX = 0, steerY = 0;
    // 搖桿往畫面上推＝往 -z 走；3D 是透視，前後不用再減速（2D 才有 0.8）
    const STEER_DEPTH = 1;
    function setAngle(a) {
        w.angle = a;
        facing = facingOf(Math.sin(a), Math.cos(a), facing);
    }
    function finish() {
        const then = w.then;
        w.stop();
        if (then) then();
    }
    return w;
}

/** 離隊員最近、在 radius 以內的那一件：list: [{ id, x, y, half }]。公式跟 2D 的 findNear 一樣
 *  （橫向扣掉東西的半寬、縱向看東西腳底往上 0.4 格、縱向算 1.15 倍）；一樣近取清單前面的。 */
export function nearest(list, hero, radius) {
    let best = null, bd = radius;
    for (const t of list) {
        const half = t.half === undefined ? 0.5 : t.half;
        const d = Math.hypot(Math.max(0, Math.abs(t.x - hero.x) - half + 0.5), (t.y - 0.4 - hero.y) * 1.15);
        if (d < bd) { bd = d; best = t; }
    }
    return best;
}
