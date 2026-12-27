// 滾筒：每個材質的頂點都繞著一根橫的軸彎下去（營地 3D 共用）。
// LOG.z＝彎的中心在世界的哪個 z、LOG.r＝滾筒半徑（越小越彎）；鏡頭每一幀會去寫它們。
//
// 卡通明暗（2026-12-26，營地 3D 第二輪 S1a）：在 Lambert 上打補丁，太陽那一份光照分成亮、暗兩塊（暗面偏冷紫），
// 半球光（間接光）照舊。不用 MeshToonMaterial：它沒給 gradientMap 時用 fwidth()，WebGL 1 沒開擴充會編不過。
//   TOON          所有卡通材質共用的 uniform（可以即時調：mix＝0 原本、1 卡通；edge 亮暗交界；soft 交界的寬度；shade 暗面的顏色；amt 暗面多亮）
//   toonPatch(m)  在一個 Lambert 材質上打補丁（保留 bend 的彎曲）；ShaderChunk 裡找不到要換的那兩行就不打，報給 onToonProblem 的每個監聽各一次（還沒人聽時先排著，掛上就補報）
//   untoon(m)     拿掉補丁、回到只有彎曲的版本（shader 編不過時隊員自動退回用）
//   toon(c, x)    ＝ toonPatch(lambert(c, x))；網址 ?toon=0 時就是 lambert
//   網址旗標：?toon=0 隊員照原本；預設 1 只有隊員是卡通；?toon=all 連 lambert() 也回卡通（樹、帳篷、地面一起換，給人比較用）
// 程式快取的坑：r162 預設的 customProgramCacheKey() 是 onBeforeCompile.toString()，所以這裡的 onBeforeCompile 一律是
// 模組裡有名字的函式（不讀任何「每個材質不一樣」的閉包變數），可以調的一律走 TOON 這組共用的 uniform。
import * as THREE from '../../../../vendor/three.module.min.js';

export const LOG = { z: { value: 0 }, r: { value: 15 } };
export const LOG_MAX = 1.45;

const BEND_HEAD = 'uniform float uLogZ;\nuniform float uLogR;\n';
const BEND_VERTEX = [
    'vec4 mvPosition = vec4( transformed, 1.0 );',
    '#ifdef USE_INSTANCING',
    '  mvPosition = instanceMatrix * mvPosition;',
    '#endif',
    'vec4 logW = modelMatrix * mvPosition;',
    'float logA = clamp( ( logW.z - uLogZ ) / uLogR, -' + LOG_MAX + ', ' + LOG_MAX + ' );',
    'float logRad = logW.y + uLogR;',
    'logW.y = logRad * cos( logA ) - uLogR;',
    'logW.z = uLogZ + logRad * sin( logA );',
    'mvPosition = viewMatrix * logW;',
    'gl_Position = projectionMatrix * mvPosition;'
].join('\n');
/** 彎曲（有名字、沒有閉包：所有彎過的材質共用同一個程式快取鍵）。 */
function bendCompile(shader) {
    shader.uniforms.uLogZ = LOG.z;
    shader.uniforms.uLogR = LOG.r;
    shader.vertexShader = BEND_HEAD + shader.vertexShader.replace('#include <project_vertex>', BEND_VERTEX);
}

export function bend(mat) {
    mat.onBeforeCompile = bendCompile;
    return mat;
}

/** 跟 shader 同一條公式：平的世界座標 → 彎過之後的位置（點地面要用）。 */
export function bendPoint(x, y, z, out) {
    const a = Math.max(-LOG_MAX, Math.min(LOG_MAX, (z - LOG.z.value) / LOG.r.value)), rad = y + LOG.r.value;
    return out.set(x, rad * Math.cos(a) - LOG.r.value, LOG.z.value + rad * Math.sin(a));
}

// ---------- 卡通明暗 ----------
export const TOON = {
    mix: { value: 1 }, edge: { value: 0.18 }, soft: { value: 0.06 },
    shade: { value: new THREE.Color(0.62, 0.52, 0.78) }, amt: { value: 0.32 }
};
const query = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
/** '0'＝不用、'1'＝只有隊員、'all'＝lambert() 也回卡通。 */
export const TOON_MODE = query && query.get('toon') === '0' ? '0' : query && query.get('toon') === 'all' ? 'all' : '1';
/**
 * 補丁要換掉的原文（r162 的 lights_lambert_pars_fragment 裡逐字的兩行）和換成什麼。
 * find、bad 是給自我測試改的（改掉 find＝假裝 three 升版找不到；bad＝故意在補丁裡寫錯一個字，看會不會自動退回）；
 * 改了要 version++，程式快取鍵才會換、真的重編。
 */
export const TOON_SRC = {
    find: 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;',
    bad: false,
    version: 0
};
const TOON_HEAD = 'uniform float uToonMix;\nuniform float uToonEdge;\nuniform float uToonSoft;\nuniform vec3 uToonShade;\nuniform float uToonAmt;\n';
// 只用 smoothstep、mix、saturate、dot（WebGL 1 可以）。以後要加邊緣暗化就加在 toonIrr 這一行後面（這次不做）
const TOON_LINES = [
    'float dotNL = dot( geometryNormal, directLight.direction );',
    '\tfloat lit = smoothstep( uToonEdge - uToonSoft, uToonEdge + uToonSoft, dotNL );',
    '\tvec3 toonIrr = mix( uToonShade * uToonAmt, vec3( 1.0 ), lit ) * directLight.color;',
    '\tvec3 irradiance = mix( saturate( dotNL ) * directLight.color, toonIrr, uToonMix );'
].join('\n');

// 報補丁打不上：
//   有人在聽 → 每個聽的人同一個原因只收一次（各自記；營地每建一次掛一個新的，所以每建一次營地報一次）
//   還沒人在聽（例如 ?toon=all 時營地的 lambert() 比 world 掛監聽早）→ 先排著（同一個原因排一次）、console.warn 一次；
//   下一個掛上來的人一掛上就收到排著的那幾筆，收完清掉
const pendingProblems = [];
const warned = [];
const toonListeners = [];
/** 補丁打不上（找不到原文）時叫 fn(訊息)；同一個原因對同一個 fn 只叫一次；掛上之前排著的會馬上補叫。回傳取消用的函式。 */
export function onToonProblem(fn) {
    const entry = { fn, seen: [] };
    toonListeners.push(entry);
    const queued = pendingProblems.splice(0);
    for (const msg of queued) deliver(entry, msg);
    return () => { const i = toonListeners.indexOf(entry); if (i >= 0) toonListeners.splice(i, 1); };
}
function deliver(entry, msg) {
    if (entry.seen.indexOf(msg) >= 0) return;
    entry.seen.push(msg);
    try { entry.fn(msg); } catch (e) { /* 報錯的人自己壞了 */ }
}
function toonProblem(msg) {
    if (!toonListeners.length) {
        if (pendingProblems.indexOf(msg) < 0) pendingProblems.push(msg);
        if (warned.indexOf(msg) < 0 && typeof console !== 'undefined') { warned.push(msg); console.warn(msg); }
        return;
    }
    for (const entry of toonListeners.slice()) deliver(entry, msg);
}
/** 換好的 lights_lambert_pars_fragment；找不到原文回 null。 */
function toonChunk() {
    const src = THREE.ShaderChunk.lights_lambert_pars_fragment;
    if (typeof src !== 'string' || src.indexOf(TOON_SRC.find) < 0) return null;
    return src.replace(TOON_SRC.find, TOON_LINES + (TOON_SRC.bad ? '\n\tnope' : ''));
}
function toonFragment(shader) {
    const chunk = toonChunk();
    if (!chunk) return;                       // 打補丁那時候檢查過；萬一編的時候不見了，照原本的畫
    shader.uniforms.uToonMix = TOON.mix;
    shader.uniforms.uToonEdge = TOON.edge;
    shader.uniforms.uToonSoft = TOON.soft;
    shader.uniforms.uToonShade = TOON.shade;
    shader.uniforms.uToonAmt = TOON.amt;
    shader.fragmentShader = TOON_HEAD + shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>', chunk);
}
/** 卡通（沒彎的：試看頁用）。 */
function toonCompile(shader) { toonFragment(shader); }
/** 卡通＋彎曲（營地用）。 */
function toonBendCompile(shader) { bendCompile(shader); toonFragment(shader); }
/** 卡通材質的程式快取鍵：模組裡的狀態（version 換了＝要重編）＋這個材質切過幾次（toonGen，見下面）。 */
function toonCacheKey() { return 'toon' + TOON_SRC.version + (TOON_SRC.bad ? 'x' : '') + '|' + (this.userData.toonGen || 0) + '|' + this.onBeforeCompile.name; }
/** 拿掉補丁之後的快取鍵：原本的（onBeforeCompile.toString()）再加 toonGen。 */
function plainCacheKey() { return 'plain' + (this.userData.toonGen || 0) + '|' + this.onBeforeCompile.toString(); }
// 切換的坑（r162）：材質切回「以前用過的快取鍵」時，renderer 從材質自己的 programs 拿回舊 program、不再叫 onBeforeCompile，
// 但 uniform 表留著的是上一次（另一種）建的——卡通 → Lambert → 卡通，第二次卡通的表裡沒有 uToon*（沒傳的 uniform 是 0，畫出來等於 Lambert）。
// 所以每切一次就給它一個沒用過的 toonGen：快取鍵一定是新的、一定重叫 onBeforeCompile、uniform 表一定是這一種的。
// （不用 mat.dispose()：shader 編不過的退回是在 renderer.render 裡面叫的，那時候丟掉正在用的 program 不安全。）
let toonGenNext = 0;
const noCompile = THREE.Material.prototype.onBeforeCompile;

/** 打補丁；回 true＝有打上。不是 Lambert、或原本的 onBeforeCompile 不是 bend 的（認不得）就不打。 */
export function toonPatch(mat) {
    if (!mat || !mat.isMeshLambertMaterial) return false;
    const ud = mat.userData;
    const base = ud.toonBase || mat.onBeforeCompile;
    if (base !== bendCompile && base !== noCompile) {
        toonProblem('卡通明暗：材質原本的 onBeforeCompile 認不得，不打補丁（照原本的 Lambert 畫）');
        return false;
    }
    if (!toonChunk()) {
        toonProblem('卡通明暗：three 的 ShaderChunk.lights_lambert_pars_fragment 裡找不到要換的那兩行（three 換版了？），卡通材質照原本的 Lambert 畫');
        if (ud.toon) untoon(mat);
        return false;
    }
    if (ud.toonBase && !ud.toon) ud.toonGen = ++toonGenNext;        // 拿掉過、現在再打回去：換一個沒用過的快取鍵
    ud.toonBase = base;
    mat.onBeforeCompile = base === bendCompile ? toonBendCompile : toonCompile;
    mat.customProgramCacheKey = toonCacheKey;
    ud.toon = true;
    mat.needsUpdate = true;
    return true;
}
/** 拿掉補丁（回到只有彎曲、或什麼都沒有）。 */
export function untoon(mat) {
    if (!mat || !mat.userData.toon) return;
    mat.onBeforeCompile = mat.userData.toonBase || noCompile;
    mat.userData.toonGen = ++toonGenNext;
    mat.customProgramCacheKey = plainCacheKey;      // 原本的鍵＋toonGen（見上面「切換的坑」）
    mat.userData.toon = false;
    mat.needsUpdate = true;
}

const lambertRaw = (color, extra) => bend(new THREE.MeshLambertMaterial(Object.assign({ color }, extra)));
export const toon = (color, extra) => { const m = lambertRaw(color, extra); if (TOON_MODE !== '0') toonPatch(m); return m; };
export const lambert = TOON_MODE === 'all' ? toon : lambertRaw;
export const basic = (color, extra) => bend(new THREE.MeshBasicMaterial(Object.assign({ color }, extra)));
