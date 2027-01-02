// 營地 3D 的鏡頭：斜上方跟著人，近中遠三段，順便把滾筒的中心和半徑寫進 LOG。
import * as THREE from '../../../../vendor/three.module.min.js';
import { LOG } from './bend.js';

export const CAMS = {                       // dist 鏡頭離人多遠、pitch 往下看幾度、fov 視野、up 看人頭上多高
    near: { label: '近', dist: 9.5, pitch: 30, fov: 30, up: 0.9 },
    mid:  { label: '中', dist: 14, pitch: 38, fov: 28, up: 0.7 },
    far:  { label: '遠', dist: 19, pitch: 56, fov: 28, up: 0.4 }
};
const CAM_KEYS = ['dist', 'pitch', 'fov', 'up'];
// 佈置模式的鏡頭（world3d.js 的 setCameraMode('decorate') 用）：比較俯視、比較不彎（radius 大），格子比較方正好瞄。
// 起始值照規格 4.4，等使用者看過再調。這一段只是資料，rig 本身的行為沒有變。
export const DECOR_CAM = { label: '佈置', dist: 17, pitch: 55, fov: 28, up: 0.3, radius: 40 };
// 營地小屋（2026-12-27 S3，規格 docs/specs/2026-12-27-營地小屋與種花.md 2.5）：在屋裡時鏡頭固定看小屋中間 (19,5)，不跟人。
// ROOM_CAM 平常、ROOM_DECOR_CAM 室內佈置（S4 才會用；不能拖、不能邊緣捲動）。進出時 HUT_CAM_TIME 秒滑過去。起始值，等使用者看過再調。
export const ROOM_CAM = { label: '小屋', dist: 11, pitch: 46, fov: 30, up: 0.4, radius: 30 };
export const ROOM_DECOR_CAM = { label: '佈置小屋', dist: 13, pitch: 58, fov: 30, up: 0.3, radius: 40 };
export const HUT_CAM_TIME = 0.5;

export function createCameraRig(camera) {
    // radius＝滾筒的半徑（越小越彎）；speed 是原型的走路速度，放在同一包好讓調整面板一起拉
    const tune = { dist: 14, pitch: 38, fov: 28, up: 0.7, radius: 15, ahead: 0, speed: 3.4 };
    const want = Object.assign({}, CAMS.mid);
    const target = new THREE.Vector3();
    LOG.r.value = tune.radius;

    function place() {
        LOG.z.value = target.z - tune.ahead;
        LOG.r.value = tune.radius;
        const pitch = tune.pitch * Math.PI / 180;
        camera.position.set(target.x, Math.sin(pitch) * tune.dist + tune.up, target.z + Math.cos(pitch) * tune.dist);
        camera.lookAt(target.x, tune.up, target.z);
        if (Math.abs(camera.fov - tune.fov) > 0.01) { camera.fov = tune.fov; camera.updateProjectionMatrix(); }
    }
    return {
        tune, want, target,
        /** 換一段鏡頭（只改想要的值，tune 會慢慢追上去）。 */
        setCam(key) { Object.assign(want, CAMS[key]); },
        /** 慢慢跟上 (x, z)，三段之間也是慢慢換，然後擺好 camera、寫 LOG。 */
        follow(x, z, dt) {
            const k = 1 - Math.exp(-dt * 5), kc = 1 - Math.exp(-dt * 4);
            target.x += (x - target.x) * k; target.z += (z - target.z) * k;
            for (const key of CAM_KEYS) tune[key] += (want[key] - tune[key]) * kc;
            place();
        },
        /** 直接跳到 (x, z)，不慢慢滑。 */
        snap(x, z) { target.set(x, 0, z); place(); }
    };
}
