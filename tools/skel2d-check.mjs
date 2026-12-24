// src/skel2d.js（2D 骨架＋網格變形核心）的自我檢查。只讀、只印結果；有一項沒過 exit code 就是 1。不用任何套件。
//
//     node tools/skel2d-check.mjs
//     SKEL_MUTATE=lbs node tools/skel2d-check.mjs      # 自變異：蒙皮換成「線性混矩陣」→「關節帶不縮」那幾項應該要失敗
//     SKEL_MUTATE=nonorm node tools/skel2d-check.mjs   # 自變異：權重不正規化 →「權重和為 1」那一項應該要失敗
//     SKEL_MUTATE=nomirror node tools/skel2d-check.mjs # 自變異：關掉「靜止姿勢是鏡像」的修正 → 11-1 那幾項應該要失敗
//   nonorm 只有「帶子疊在一起」那個特製案例抓得到，這是算式本身決定的：帶子沒疊在一起時，每點的原始歸屬 h 本來就剛好兩根、加起來剛好是 1
//   （s·(1−s')＋s'·1…的展開），正規化是什麼都不做；gridForPart 現在把護欄夾在相鄰關節距離的一半以內、平滑帶夾在節長以內，
//   所以一般的網格根本做不出「和不是 1」的權重。要讓 nonorm 有差，一定要像那個案例一樣故意關掉 clampBand。
//     SKEL_MUTATE=percol node tools/skel2d-check.mjs   # 自變異：關掉「整列一起決定歸哪一對」（每點自己判）→ 12-2 那幾項應該要失敗
//     SKEL_MUTATE=envclamp node tools/skel2d-check.mjs # 自變異：平滑式的 inner:'tuck' 換回上一輪的夾法（inner:'clamp'）→ 12-7 的寬度、伸進相鄰一節那幾項應該要失敗
//     SKEL_MUTATE=nosafe node tools/skel2d-check.mjs   # 自變異：關掉平滑式「保證不翻面」（safe:false）→ 第 13 節「保證範圍內不翻面」「上限」那幾項應該要失敗
//     SKEL_CORE=別的路徑 node tools/skel2d-check.mjs    # 拿別的版本的核心檔來跑（例如修之前的版本：新加的檢查應該要失敗）
//
// 主角的數字手抄自 src/puppet.js：SHEETS.hero（第 32 行 k＝0.078；第 36 行 leg 的框 [467, 735, 120, 217]、軸 [512, 742]、s 0.62；
//   第 33 行 joints 的 legN 在 [−14, 128]；第 19 行 PAD＝12）；膝蓋在髖下 128×0.62＝79.36 px（關節的 px），等於腿那張圖 y＝742＋128＝870。
// 披風手抄自 src/dress.js 第 76 行 BACK_SHEET.parts.cape：框 [75, 89, 365, 461]、軸 [257, 112]、s 0.66。
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

// 核心檔在哪：這支檢查會被抄到別的專案，兩種擺法都要能跑——<上一層>/src/skel2d.js（PaperRogue），或 <上一層>/web/src/core/skel2d.js。
//   SKEL_CORE=路徑 可以指定別的檔（拿舊版來跑「修之前會不會失敗」用）。
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CORE_TRY = [path.join(HERE, '..', 'src', 'skel2d.js'), path.join(HERE, '..', 'web', 'src', 'core', 'skel2d.js')];
const CORE = process.env.SKEL_CORE ? path.resolve(process.env.SKEL_CORE) : CORE_TRY.find((f) => fs.existsSync(f));
if (!CORE || !fs.existsSync(CORE)) {
  console.error('skel2d-check：找不到核心檔 skel2d.js。試過：\n  ' + (process.env.SKEL_CORE ? CORE : CORE_TRY.join('\n  ')) + '\n（這支檢查要放在核心檔所在專案的 tools/ 之類、往上一層找得到 src/skel2d.js 或 web/src/core/skel2d.js 的地方）');
  process.exit(2);
}
const SK = await import(pathToFileURL(CORE).href);                        // 新加的工具函式用 SK.xxx 取（舊版沒有也不會在載入時就失敗）
const { makeSkeleton, gridForPart, autoWeights, skin, sampleKeys, sampleCycle } = SK;
console.log('核心檔：' + path.relative(HERE, CORE).replace(/\\/g, '/') + '（相對於這支檢查）');

const MUT = process.env.SKEL_MUTATE || '';
const DEG = Math.PI / 180;
let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) pass++; else fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  — ' + detail : ''));
}
// 一整段包起來：裡面丟出例外算一項失敗（不讓整支檢查停掉；自變異時核心可能在這裡丟錯）
const secEarly = (name, fn) => { try { fn(); } catch (e) { check(name + '（這一段丟出例外）', false, String(e && e.message || e).slice(0, 240)); } };
const f4 = (x) => (Math.abs(x) < 5e-5 ? '0' : x.toFixed(4));

// ---------- 自變異的開關 ----------
// 第 1～12 節是第三輪之前寫的，那時候平滑式的預設是 inner:'tuck'、inner:'fold' 不夾也不檢查。第三輪把預設改成「保證不翻面的 fold」（第 13 節在驗）；
//   舊的那幾節繼續驗原來那兩種算法（現在是試驗性的 inner:'tuck'、和 safe:false 的 fold），所以這個 aw 替它們補上舊的意思：
//   平滑式沒寫 inner → 'tuck'；寫了 inner:'fold' 沒寫 safe → safe:false。第 13 節用 awS（不補，照核心現在的預設）。
const legacy = (mesh, opts) => ((opts.style || mesh.style) !== 'smooth' ? opts : opts.inner == null ? { ...opts, inner: 'tuck' } : opts.inner === 'fold' && opts.safe === undefined ? { ...opts, safe: false } : opts);
const aw = (mesh, chain, opts0) => { const opts = legacy(mesh, opts0); return autoWeights(mesh, chain, MUT === 'nonorm' ? { ...opts, normalize: false } : MUT === 'nomirror' ? { ...opts, mirrorFix: false }
  : MUT === 'percol' ? { ...opts, rowWise: false }
  : MUT === 'envclamp' && (opts.style || mesh.style) === 'smooth' && opts.inner === 'tuck' ? { ...opts, inner: 'clamp' } : opts); };
// 第 13 節（保證範圍）用的：照核心現在的預設。SKEL_MUTATE=nosafe 把保證關掉（safe:false＝不夾、不檢查的舊 fold）→ 第 13 節「不翻面」那幾項應該要失敗
const awS = (mesh, chain, opts) => autoWeights(mesh, chain, MUT === 'nosafe' ? { ...opts, safe: false } : opts);
// 對照組：線性混矩陣（三角形頂點＝w0·K_b0·v ＋ w1·K_b1·v）。拿來證明混角度在 135° 比它寬；SKEL_MUTATE=lbs 時整支檢查都用它
function lbsSkin(mesh, sk, out, stride = 2, offset = 0, bbox) {
  const K = sk.skinM;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < mesh.n; i++) {
    const x = mesh.rest[i * 2], y = mesh.rest[i * 2 + 1], w0 = mesh.w[i * 2], w1 = mesh.w[i * 2 + 1], p = mesh.b0[i] * 6, q = mesh.b1[i] * 6;
    const X = w0 * (K[p] * x + K[p + 2] * y + K[p + 4]) + w1 * (K[q] * x + K[q + 2] * y + K[q + 4]);
    const Y = w0 * (K[p + 1] * x + K[p + 3] * y + K[p + 5]) + w1 * (K[q + 1] * x + K[q + 3] * y + K[q + 5]);
    out[offset + i * stride] = X; out[offset + i * stride + 1] = Y;
    x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y);
  }
  if (bbox) { bbox[0] = x0; bbox[1] = y0; bbox[2] = x1; bbox[3] = y1; }
  return out;
}
const doSkin = MUT === 'lbs' ? lbsSkin : skin;
if (MUT) console.log('*** 自變異模式：SKEL_MUTATE=' + MUT + ' ***');

// ---------- 主角的腿、披風 ----------
const HK = 0.078, LEG = { r: [467, 735, 120, 217], p: [512, 742], k: HK * 0.62 }, PAD = 12;
const HIP = [-14 * HK, 128 * HK], KNEE_DY = -79.36 * HK, KNEE_IMG = 870;
const KNEE_U = (KNEE_IMG - LEG.p[1]) * LEG.k;                              // 膝蓋離髖多遠（單位）。第 9 節以前手抄成 6.19（實際 6.19008）：差 0.0017px，護欄那兩列就不是純的 0／1，核心現在會丟錯
function heroLeg(style, inner = 'tuck') {
  const sk = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0 }, { name: 'legN', parent: 'body', x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: KNEE_DY }] });
  const mesh = gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], style, at: HIP });
  aw(mesh, ['legN', 'kneeN'], { sk, style, inner });
  return { sk, mesh };
}
const LEGS = [['摺痕 tuck', 'crease', 'tuck'], ['摺痕 fold', 'crease', 'fold'], ['平滑', 'smooth', 'tuck'], ['平滑 inner fold（舊行為）', 'smooth', 'fold']];
const CK = 0.078 * 0.66, CAPE = { r: [75, 89, 365, 461], p: [257, 112], k: CK }, CAPE_AT = [-14 * HK, 196 * HK];
const CSEG = (89 + 461 - 112) / 4;                                     // 軸到框底平均分 4 段（px）
function heroCape(extraW = {}, extraG = {}) {
  const bones = [{ name: 'chest', parent: null, x: 0, y: 0 }, { name: 'cape0', parent: 'chest', x: CAPE_AT[0], y: CAPE_AT[1] }];
  for (let i = 1; i < 4; i++) bones.push({ name: 'cape' + i, parent: 'cape' + (i - 1), x: 0, y: -CSEG * CK });
  const sk = makeSkeleton({ bones });
  const mesh = gridForPart(CAPE, { pad: PAD, style: 'smooth', joints: [1, 2, 3].map((i) => 112 + CSEG * i), at: CAPE_AT, ...extraG });
  aw(mesh, ['cape0', 'cape1', 'cape2', 'cape3'], { sk, style: 'smooth', ...extraW });
  return { sk, mesh };
}
const rowNear = (mesh, y) => { let best = 0; for (let r = 0; r < mesh.rowCount; r++) if (Math.abs(mesh.rowY[r] - y) < Math.abs(mesh.rowY[best] - y)) best = r; return best; };
const rot = (x, y, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy; return [cx + c * dx - s * dy, cy + s * dx + c * dy]; };
const finiteAll = (a, n) => { for (let i = 0; i < n; i++) if (!Number.isFinite(a[i])) return false; return true; };
const kneeOf = (sk) => [sk.world[sk.index('kneeN') * 6 + 4], sk.world[sk.index('kneeN') * 6 + 5]];
// 關節處的寬度：沿「摺線」（外角那一點和關節的連線）量，外側到外角、內側到落在這條線上最遠的點（摺線那列、tuck 收上來的點）。
//   fold／平滑時就是摺線那一列兩端的距離；tuck 時內側是相框斜角的內角。線性混矩陣時摺線那一列縮在中間。
function jointWidth(out, mesh, Jw, phi) {
  const r = rowNear(mesh, KNEE_IMG), iL = r * (mesh.cols + 1), iR = iL + mesh.cols;
  const io = mesh.side[iL] * phi < 0 ? iL : iR, ox = out[io * 2] - Jw[0], oy = out[io * 2 + 1] - Jw[1], dO = Math.hypot(ox, oy), dx = ox / dO, dy = oy / dO;
  let inner = 0;
  for (let i = 0; i < mesh.n; i++) {
    const vx = out[i * 2] - Jw[0], vy = out[i * 2 + 1] - Jw[1], along = vx * dx + vy * dy;
    if (Math.abs(vx * dy - vy * dx) < 1e-3 && along < inner) inner = along;
  }
  return { w: dO - inner, outer: dO, iL, iR, w0: Math.hypot(mesh.rest[iR * 2] - mesh.rest[iL * 2], mesh.rest[iR * 2 + 1] - mesh.rest[iL * 2 + 1]) };
}
// 有號面積變號的三角形數（靜止時都是逆時針、正的）
function flipped(out, mesh) {
  let c = 0;
  for (let t = 0; t < mesh.index.length; t += 3) {
    const a = mesh.index[t], b = mesh.index[t + 1], d = mesh.index[t + 2];
    const ar = (out[b * 2] - out[a * 2]) * (out[d * 2 + 1] - out[a * 2 + 1]) - (out[d * 2] - out[a * 2]) * (out[b * 2 + 1] - out[a * 2 + 1]);
    const r = mesh.rest, ar0 = (r[b * 2] - r[a * 2]) * (r[d * 2 + 1] - r[a * 2 + 1]) - (r[d * 2] - r[a * 2]) * (r[b * 2 + 1] - r[a * 2 + 1]);
    if (ar < -1e-4 * ar0) c++;                                           // 壓扁成一條線（面積≈0）不算翻面：容許靜止面積的萬分之一（輸出是 Float32，共線的點有 1e−6 級的誤差）
  }
  return c;
}
// 一欄（固定橫向位置）在 y0..y1（圖上 px）之間那一段折線的長度
function colLen(out, mesh, c, y0, y1) {
  let L = 0, prev = -1;
  for (let r = 0; r < mesh.rowCount; r++) {
    if (mesh.rowY[r] < y0 - 1e-3 || mesh.rowY[r] > y1 + 1e-3) continue;
    const i = r * (mesh.cols + 1) + c;
    if (prev >= 0) L += Math.hypot(out[i * 2] - out[prev * 2], out[i * 2 + 1] - out[prev * 2 + 1]);
    prev = i;
  }
  return L;
}

console.log('== 1. 靜止姿勢、權重 ==');
{
  const cases = [['腿 摺痕', heroLeg('crease')], ['腿 平滑', heroLeg('smooth')], ['披風 4 節平滑', heroCape()],
    ['披風 帶寬故意給 2000px（照預設自動夾）', heroCape({}, { band: 2000 })],
    ['披風 帶子故意疊在一起（band 300px、關掉夾）', heroCape({ band: 300 * CK, clampBand: false })]];
  for (const [name, { sk, mesh }] of cases) {
    sk.update();
    const out = new Float32Array(mesh.n * 2);
    doSkin(mesh, sk, out);
    let e = 0; for (let i = 0; i < mesh.n * 2; i++) e = Math.max(e, Math.abs(out[i] - mesh.rest[i]));
    check(`${name}：靜止時 skin＝rest`, e < 1e-5, `最大誤差 ${e.toExponential(2)}，${mesh.n} 點 ${mesh.tris} 個三角形`);
    let ws = 0, bad = 0;
    for (let i = 0; i < mesh.n; i++) {
      const w0 = mesh.w[i * 2], w1 = mesh.w[i * 2 + 1];
      ws = Math.max(ws, Math.abs(w0 + w1 - 1));
      if (!(w0 >= 0 && w1 >= 0) || (mesh.b0[i] === mesh.b1[i] && w1 !== 0)) bad++;
      if (mesh.b0[i] !== mesh.b1[i] && mesh.chain.indexOf(mesh.b1[i]) !== mesh.chain.indexOf(mesh.b0[i]) + 1) bad++;      // 兩根一定是鏈上相鄰的
    }
    check(`${name}：每點權重和為 1、最多 2 根（相鄰）骨頭、不為負`, ws < 1e-6 && bad === 0, `|和−1| 最大 ${ws.toExponential(2)}，不合格 ${bad} 點`);
  }
}

console.log('== 2. 兩節鏈轉 90° ==');
{
  for (const [label, style, inner] of LEGS) {
    const { sk, mesh } = heroLeg(style, inner);
    for (const hip of [0, -0.4]) {
      sk.set('legN', { rot: hip }); sk.set('kneeN', { rot: Math.PI / 2 }); sk.update();
      const out = doSkin(mesh, sk, new Float32Array(mesh.n * 2));
      const Jk = [HIP[0], HIP[1] + KNEE_DY];
      let far = 0, near = 0, eF = 0, eN = 0;
      for (let i = 0; i < mesh.n; i++) {
        const x = mesh.rest[i * 2], y = mesh.rest[i * 2 + 1], w1 = mesh.w[i * 2 + 1];
        if (w1 !== 1 && w1 !== 0) continue;
        if (inner === 'tuck' && mesh.side[i] > 0) continue;                        // tuck（摺痕、平滑都是）的內側會收攏（另外驗），這裡只比外側
        // 獨立算：先繞膝蓋轉 90°（只有小腿），再整條繞髖轉 hip
        let [px, py] = w1 === 1 ? rot(x, y, Jk[0], Jk[1], Math.PI / 2) : [x, y];
        [px, py] = rot(px, py, HIP[0], HIP[1], hip);
        const e = Math.hypot(out[i * 2] - px, out[i * 2 + 1] - py);
        if (w1 === 1) { far++; eF = Math.max(eF, e); } else { near++; eN = Math.max(eN, e); }
      }
      check(`腿 ${label}（髖 ${hip}）：小腿那邊的點剛好跟著轉 90°、大腿那邊只跟著髖${inner === 'tuck' ? '（只比外側）' : ''}`, far > 0 && near > 0 && eF < 1e-4 && eN < 1e-4, `小腿 ${far} 點誤差 ${eF.toExponential(2)}；大腿 ${near} 點誤差 ${eN.toExponential(2)}`);
    }
  }
}

console.log('== 3. 0°→135° 每 5° 掃一遍（正反兩個方向） ==');
// 關節帶不縮的門檻：關節處的寬度（jointWidth）÷ 靜止時摺線那一列的寬度 ≥ 0.9。
//   理由：混角度時摺線那一列是整列一起轉（平滑＝剛好 1.0、摺痕外側再推尖角 ≥ 1.0、tuck 的內角在更外面），所以 0.9 只是留給浮點誤差和以後微調的空間；
//   線性混矩陣那一列只剩 cos(θ/2)：50° 以上就掉到 0.9 以下，135° 時 0.38，一定擋得住。
const WIDTH_MIN = 0.9;
{
  for (const [label, style, inner] of LEGS) {
    const { sk, mesh } = heroLeg(style, inner);
    const Jk = [HIP[0], HIP[1] + KNEE_DY];
    let nan = 0, worstMiter = 0, worstW = Infinity, worstWdeg = 0, flips = 0, flipDeg = [], at135 = null, at90 = null;
    const out = new Float32Array(mesh.n * 2), lb = new Float32Array(mesh.n * 2);
    for (const sgn of [1, -1]) {
      for (let deg = 0; deg <= 135; deg += 5) {
        const phi = sgn * deg * DEG;
        sk.reset(); sk.set('kneeN', { rot: phi }); sk.update();
        doSkin(mesh, sk, out); lbsSkin(mesh, sk, lb);
        if (!finiteAll(out, mesh.n * 2)) nan++;
        const kw = kneeOf(sk), J = jointWidth(out, mesh, kw, phi), JL = jointWidth(lb, mesh, kw, phi);
        const dL = (o, i) => Math.hypot(o[i * 2] - kw[0], o[i * 2 + 1] - kw[1]) / Math.hypot(mesh.rest[i * 2] - Jk[0], mesh.rest[i * 2 + 1] - Jk[1]);
        const io = mesh.side[J.iL] * phi < 0 ? J.iL : J.iR, ii = io === J.iL ? J.iR : J.iL;
        worstMiter = Math.max(worstMiter, dL(out, io));
        const wr = J.w / J.w0;
        if (wr < worstW) { worstW = wr; worstWdeg = sgn * deg; }
        const f = flipped(out, mesh); flips += f; if (f && flipDeg.length < 4) flipDeg.push(sgn * deg);
        if (deg === 135 && sgn === 1) at135 = { wr, wl: JL.w / JL.w0 };
        if (deg === 90 && sgn === 1) at90 = { o: dL(out, io), i: dL(out, ii) };
      }
    }
    check(`腿 ${label}：沒有 NaN／Infinity`, nan === 0, `${nan} 個角度有`);
    if (style === 'crease') {
      check(`腿 ${label}：外角離關節 ≤ miterLimit(1.4)×那一邊的半寬`, worstMiter <= 1.4 + 1e-4, `最大 ${worstMiter.toFixed(4)} 倍`);
      check(`腿 ${label} 90°：外側那一角真的推成尖角（≈1.4 倍）`, Math.abs(at90.o - 1.4) < 0.01, `外 ${at90.o.toFixed(4)}、摺線那列內側那一點 ${at90.i.toFixed(4)}`);
      if (inner === 'fold') check(`腿 ${label} 90°：內側不推（≈1）`, Math.abs(at90.i - 1) < 0.01, `${at90.i.toFixed(4)}`);
    }
    // 平滑式預設（inner:'tuck'）也照同一個門檻：關節那一列整列轉 φ/2（內側的點收到角平分線上，正好在這一列的延長線上），寬度不縮。
    //   逐列跟線性混矩陣比的檢查在 12-7 (b)。
    const wMinHere = WIDTH_MIN, margin = 0.4;
    check(`腿 ${label}：關節處的寬度不縮（≥ ${wMinHere}×靜止）`, worstW >= wMinHere, `最窄 ${worstW.toFixed(4)}（${worstWdeg}°）`);
    check(`腿 ${label}：135° 時比線性混矩陣明顯寬（多 ${margin} 以上）`, at135.wr - at135.wl > margin, `這裡 ${at135.wr.toFixed(4)}、線性混矩陣 ${at135.wl.toFixed(4)}（理論 cos(67.5°)＝${Math.cos(67.5 * DEG).toFixed(4)}）`);
    if (style === 'crease' && inner === 'tuck') check(`腿 ${label}：沒有任何三角形的有號面積變號（正反各 28 個角度）`, flips === 0, `${flips} 個（例如 ${flipDeg.join('、')}°）`);
    if (style === 'crease' && inner === 'tuck') {
      let fs = 0;                                                        // 大腿 stretch（走路時腿拉長）＋小腿 sy 也一起掃
      for (const st of [0.85, 1.3]) for (const sgn of [1, -1]) for (let deg = 0; deg <= 135; deg += 5) {
        sk.reset(); sk.set('legN', { stretch: st }); sk.set('kneeN', { rot: sgn * deg * DEG, sy: 2 - st }); sk.update(); doSkin(mesh, sk, out); fs += flipped(out, mesh);
      }
      check(`腿 ${label}：大腿 stretch 0.85／1.3、小腿 sy 1.15／0.7 時一樣沒有翻面`, fs === 0, `${fs} 個`);
    }
    else console.log(`     資訊：腿 ${label} 掃一遍翻面的三角形累計 ${flips} 個${flipDeg.length ? '（從 ' + flipDeg.join('、') + '° 起）' : ''}`);
  }
  // 平滑式外側／內側邊拉長幾倍：量帶子裡那一段邊（一欄）彎完的長度 ÷ 靜止
  for (const [name, mk, jy, rowsOf] of [['腿（帶寬 0.9×片寬＝129.6px、半寬 57/87px）', () => heroLeg('smooth'), KNEE_IMG, null], ['披風（帶寬夾到節長 109.5px、半寬 194px；只彎 cape1）', () => heroCape(), 112 + CSEG, null]]) {
    const { sk, mesh } = mk(), bandPx = mesh.bandU / mesh.k, y0 = jy - bandPx / 2, y1 = jy + bandPx / 2, out = new Float32Array(mesh.n * 2);
    const jn = name.startsWith('腿') ? 'kneeN' : 'cape1', parts = [];
    for (const deg of [45, 90, 135]) {
      sk.reset(); sk.set(jn, { rot: deg * DEG }); sk.update(); doSkin(mesh, sk, out);
      const r = rowNear(mesh, jy), iL = r * (mesh.cols + 1), cO = mesh.side[iL] < 0 ? 0 : mesh.cols, cI = mesh.cols - cO;
      const o = colLen(out, mesh, cO, y0, y1) / colLen(mesh.rest, mesh, cO, y0, y1), ii = colLen(out, mesh, cI, y0, y1) / colLen(mesh.rest, mesh, cI, y0, y1);
      parts.push(`${deg}°：外側 ×${o.toFixed(2)}、內側 ×${ii.toFixed(2)}`);
    }
    console.log(`     平滑式邊長 ${name}：${parts.join('；')}`);
  }
}

console.log('== 4. 父層不等比縮放＋旋轉：世界矩陣＝手算連乘 ==');
{
  const def = [{ name: 'A', parent: null, x: 1, y: 2, rot: 0.3, sx: 2, sy: 0.5 }, { name: 'B', parent: 'A', x: 3, y: -1, rot: 0.7, sx: 1.2, sy: 0.8 }, { name: 'C', parent: 'B', x: 0.5, y: 2, rot: -0.4, sx: 1, sy: 1.5 }];
  const sk = makeSkeleton({ bones: [def[2], def[0], def[1]] });           // 故意亂序寫
  sk.set('A', { rot: -1.1, sx: 0.6, sy: 1.7 }); sk.set('C', { x: -0.3 }); sk.update();
  // 手算：3×3 矩陣（列優先的一般寫法）一個一個乘
  const m3 = (b) => { const c = Math.cos(b.rot), s = Math.sin(b.rot); return [[c * b.sx, -s * b.sy, b.x], [s * b.sx, c * b.sy, b.y], [0, 0, 1]]; };
  const mm = (P, Q) => P.map((row, i) => Q[0].map((_, j) => row.reduce((acc, _v, k) => acc + P[i][k] * Q[k][j], 0)));
  const vals = { A: { ...def[0], rot: -1.1, sx: 0.6, sy: 1.7 }, B: def[1], C: { ...def[2], x: -0.3 } };
  const MA = m3(vals.A), MB = mm(MA, m3(vals.B)), MC = mm(MB, m3(vals.C));
  let e = 0;
  for (const [nm, M] of [['A', MA], ['B', MB], ['C', MC]]) {
    const w = sk.worldOf(nm, new Float64Array(6)), ref = [M[0][0], M[1][0], M[0][1], M[1][1], M[0][2], M[1][2]];
    for (let k = 0; k < 6; k++) e = Math.max(e, Math.abs(w[k] - ref[k]));
  }
  check('A→B→C 三層（A 不等比 0.6×1.7 又轉 −1.1）：world＝手算的連乘', e < 1e-12, `最大誤差 ${e.toExponential(2)}`);
  // 蒙皮矩陣＝world·bind⁻¹：靜止時 bind 那個點要被搬到現在 world 的同一個點
  const bC = sk.bindOf('C', new Float64Array(6)), K = sk.skinM, o = sk.index('C') * 6;
  const px = K[o] * bC[4] + K[o + 2] * bC[5] + K[o + 4], py = K[o + 1] * bC[4] + K[o + 3] * bC[5] + K[o + 5];
  check('蒙皮矩陣把 C 的靜止原點搬到現在的原點', Math.hypot(px - MC[0][2], py - MC[1][2]) < 1e-12);
}

console.log('== 5. 骨頭沿自己方向拉長：sx/sy（會傳下去）與 stretch（只拉這一節） ==');
{
  const { sk, mesh } = heroLeg('crease', 'fold');
  const Jk = [HIP[0], HIP[1] + KNEE_DY], bot = (mesh.rowCount - 1) * (mesh.cols + 1), top = 0;
  const out = new Float32Array(mesh.n * 2);
  const kneeW = () => [sk.world[sk.index('kneeN') * 6 + 4], sk.world[sk.index('kneeN') * 6 + 5]];
  // (a) 小腿 sy＝1.3：小腿 1.3 倍、大腿不變、膝蓋不動
  sk.reset(); sk.set('kneeN', { sy: 1.3 }); sk.update(); doSkin(mesh, sk, out);
  let kw = kneeW();
  const shin0 = Jk[1] - mesh.rest[bot * 2 + 1], shinA = kw[1] - out[bot * 2 + 1];
  const thigh0 = HIP[1] - mesh.rest[(rowNear(mesh, KNEE_IMG - 6) * (mesh.cols + 1)) * 2 + 1];
  const thighA = HIP[1] - out[(rowNear(mesh, KNEE_IMG - 6) * (mesh.cols + 1)) * 2 + 1];
  check('(a) 小腿 sy 1.3：小腿長 1.3 倍、大腿不變、膝蓋位置不變', Math.abs(shinA / shin0 - 1.3) < 1e-5 && Math.abs(thighA - thigh0) < 1e-5 && Math.hypot(kw[0] - Jk[0], kw[1] - Jk[1]) < 1e-9,
    `小腿 ${f4(shin0)}→${f4(shinA)}（×${(shinA / shin0).toFixed(5)}）、大腿 ${f4(thigh0)}→${f4(thighA)}`);
  // (b) 大腿 sy＝1.3、膝蓋補 1/1.3：大腿 1.3 倍、膝蓋往下移到 1.3 倍處、小腿不變
  sk.reset(); sk.set('legN', { sy: 1.3 }); sk.set('kneeN', { sy: 1 / 1.3 }); sk.update(); doSkin(mesh, sk, out);
  kw = kneeW();
  const kExp = [HIP[0], HIP[1] + 1.3 * KNEE_DY], shinB = kw[1] - out[bot * 2 + 1], topB = out[top * 2 + 1] - HIP[1], top0 = mesh.rest[top * 2 + 1] - HIP[1];
  check('(b) 大腿 sy 1.3（膝蓋補 1/1.3）：膝蓋在 1.3 倍處、小腿不變、大腿那邊（含髖上面那一截）1.3 倍',
    Math.hypot(kw[0] - kExp[0], kw[1] - kExp[1]) < 1e-9 && Math.abs(shinB - shin0) < 1e-5 && Math.abs(topB / top0 - 1.3) < 1e-5,
    `膝蓋 y ${f4(kw[1])}（應 ${f4(kExp[1])}）、小腿 ${f4(shinB)}（應 ${f4(shin0)}）`);
  // (c) 小腿 sy 1.3 又彎 90°：遠的點＝膝蓋＋R(90°)·S(1, 1.3)·(v−膝蓋)
  sk.reset(); sk.set('kneeN', { sy: 1.3, rot: Math.PI / 2 }); sk.update(); doSkin(mesh, sk, out);
  let e = 0, cnt = 0;
  for (let i = 0; i < mesh.n; i++) {
    if (mesh.w[i * 2 + 1] !== 1) continue;
    const dx = mesh.rest[i * 2] - Jk[0], dy = (mesh.rest[i * 2 + 1] - Jk[1]) * 1.3, [ex, ey] = rot(Jk[0] + dx, Jk[1] + dy, Jk[0], Jk[1], Math.PI / 2);
    e = Math.max(e, Math.hypot(out[i * 2] - ex, out[i * 2 + 1] - ey)); cnt++;
  }
  check('(c) 小腿 sy 1.3＋彎 90°：小腿的點照「先沿骨頭拉長再轉」', cnt > 0 && e < 1e-4 && finiteAll(out, mesh.n * 2), `${cnt} 點，最大誤差 ${e.toExponential(2)}`);
  // (d) sy 會傳下去（跟巢狀群組一樣）：大腿 sy 1.3、膝蓋彎 90°、不補 → 膝蓋落在 1.3 倍處，小腿被斜切成「變寬 1.3 倍、長度不變」
  sk.reset(); sk.set('legN', { sy: 1.3 }); sk.set('kneeN', { rot: Math.PI / 2 }); sk.update(); doSkin(mesh, sk, out);
  kw = kneeW(); e = 0; cnt = 0;
  for (let i = 0; i < mesh.n; i++) {
    if (mesh.w[i * 2 + 1] !== 1) continue;
    const [rx, ry] = rot(mesh.rest[i * 2], mesh.rest[i * 2 + 1], Jk[0], Jk[1], Math.PI / 2);      // 先在膝蓋轉，再整個沿大腿的 y 乘 1.3（巢狀群組的算法）
    e = Math.max(e, Math.hypot(out[i * 2] - rx, out[i * 2 + 1] - (HIP[1] + (ry - HIP[1]) * 1.3))); cnt++;
  }
  check('(d) sy 傳下去：大腿 sy 1.3＋膝蓋彎 90°＝巢狀群組（小腿被斜切：橫躺後寬度方向乘 1.3、長度不變）', cnt > 0 && e < 1e-4 && Math.abs(kw[1] - (HIP[1] + 1.3 * KNEE_DY)) < 1e-9, `${cnt} 點，最大誤差 ${e.toExponential(2)}`);
  // (e) stretch 只拉這一節：大腿 stretch 1.3、膝蓋彎 90° → 膝蓋落在 1.3 倍處，小腿形狀（寬、長）完全不變，只是整個搬過去
  sk.reset(); sk.set('legN', { stretch: 1.3 }); sk.set('kneeN', { rot: Math.PI / 2 }); sk.update(); doSkin(mesh, sk, out);
  kw = kneeW(); e = 0; cnt = 0;
  const kE = [HIP[0], HIP[1] + 1.3 * KNEE_DY];
  for (let i = 0; i < mesh.n; i++) {
    if (mesh.w[i * 2 + 1] !== 1) continue;
    const [rx, ry] = rot(mesh.rest[i * 2], mesh.rest[i * 2 + 1], Jk[0], Jk[1], Math.PI / 2);
    e = Math.max(e, Math.hypot(out[i * 2] - (rx + kE[0] - Jk[0]), out[i * 2 + 1] - (ry + kE[1] - Jk[1]))); cnt++;
  }
  const iTop = 0;
  const thighE = Math.abs((out[iTop * 2 + 1] - HIP[1]) / (mesh.rest[iTop * 2 + 1] - HIP[1]) - 1.3);
  check('(e) stretch 只拉這一節：大腿 stretch 1.3＋膝蓋彎 90° → 膝蓋在 1.3 倍處、小腿寬和長都不變、大腿自己 1.3 倍',
    cnt > 0 && e < 1e-4 && Math.hypot(kw[0] - kE[0], kw[1] - kE[1]) < 1e-9 && thighE < 1e-5, `${cnt} 點，小腿最大誤差 ${e.toExponential(2)}、膝蓋 y ${f4(kw[1])}（應 ${f4(kE[1])}）`);
  // (f) stretch 的關節帶：大腿 stretch 1.3＋彎 0→135°，沒有 NaN、關節處寬度不縮
  let wMin = Infinity, nanS = 0;
  for (let deg = 0; deg <= 135; deg += 5) {
    sk.reset(); sk.set('legN', { stretch: 1.3 }); sk.set('kneeN', { rot: deg * DEG }); sk.update(); doSkin(mesh, sk, out);
    if (!finiteAll(out, mesh.n * 2)) nanS++;
    const J = jointWidth(out, mesh, kneeW(), deg * DEG); wMin = Math.min(wMin, J.w / J.w0);
  }
  check('(f) 大腿 stretch 1.3＋彎 0→135°：沒有 NaN、關節處寬度不縮', nanS === 0 && wMin >= WIDTH_MIN, `最窄 ${wMin.toFixed(4)}`);
}

console.log('== 5b. 靜止姿勢記在鏈第一根骨頭的座標裡 ==');
{
  for (const [label, style, inner] of LEGS) {
    const { sk, mesh } = heroLeg(style, inner);
    sk.set('legN', { x: HIP[0] + 2.5, y: HIP[1] - 0.7 }); sk.update();          // 像轉到背面時關節換一組 x
    const out = doSkin(mesh, sk, new Float32Array(mesh.n * 2));
    let e = 0; for (let i = 0; i < mesh.n; i++) e = Math.max(e, Math.abs(out[i * 2] - mesh.rest[i * 2] - 2.5), Math.abs(out[i * 2 + 1] - mesh.rest[i * 2 + 1] + 0.7));
    check(`腿 ${label}：把 legN 的本地位置改掉，靜止姿勢的網格整片跟著平移、形狀不變`, e < 1e-5, `最大誤差 ${e.toExponential(2)}`);
  }
}

console.log('== 6. 披風 4 節平滑：各節轉 20°，尾端＝手算的正向運動學 ==');
{
  const { sk, mesh } = heroCape();
  for (let i = 0; i < 4; i++) sk.set('cape' + i, { rot: 20 * DEG });
  sk.update();
  const out = doSkin(mesh, sk, new Float32Array(mesh.n * 2));
  const J = [0, 1, 2, 3].map((i) => [CAPE_AT[0], CAPE_AT[1] - i * CSEG * CK]);
  const bot = (mesh.rowCount - 1) * (mesh.cols + 1);
  let e = 0, tail = 0;
  for (let c = 0; c <= mesh.cols; c++) {
    const i = bot + c;
    let x = mesh.rest[i * 2], y = mesh.rest[i * 2 + 1];
    for (let j = 3; j >= 0; j--) [x, y] = rot(x, y, J[j][0], J[j][1], 20 * DEG);      // 從末端往根一節一節轉
    e = Math.max(e, Math.hypot(out[i * 2] - x, out[i * 2 + 1] - y)); tail++;
  }
  check('尾端那一列的點＝手算（從末端往根，每個靜止關節轉 20°）', e < 1e-4, `${tail} 點，最大誤差 ${e.toExponential(2)}；${mesh.n} 點、帶寬 ${(mesh.band / CK).toFixed(1)}px`);
  check('披風 80° 總彎：沒有 NaN', finiteAll(out, mesh.n * 2));
  // 平滑帶裡每一列也是整列一起轉：每一列的寬度不縮
  let wMin = Infinity;
  for (let r = 0; r < mesh.rowCount; r++) {
    const a = r * (mesh.cols + 1), b = a + mesh.cols;
    wMin = Math.min(wMin, Math.hypot(out[b * 2] - out[a * 2], out[b * 2 + 1] - out[a * 2 + 1]) / Math.hypot(mesh.rest[b * 2] - mesh.rest[a * 2], mesh.rest[b * 2 + 1] - mesh.rest[a * 2 + 1]));
  }
  check(`披風每一列的寬度不縮（≥ ${WIDTH_MIN}）`, wMin >= WIDTH_MIN, `最窄 ${wMin.toFixed(4)}`);
  // 帶寬故意給太大（2000px）：照預設夾到節長；彎完之後每條邊的長度變化有上下限（沒有斷開、沒有跳）
  const big = heroCape({}, { band: 2000 });
  for (let i = 0; i < 4; i++) big.sk.set('cape' + i, { rot: 20 * DEG });
  big.sk.update();
  const ob = doSkin(big.mesh, big.sk, new Float32Array(big.mesh.n * 2));
  let eMax = 0, eMin = Infinity;
  for (let t = 0; t < big.mesh.index.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = big.mesh.index[t + k], b = big.mesh.index[t + (k + 1) % 3];
    const r = Math.hypot(ob[a * 2] - ob[b * 2], ob[a * 2 + 1] - ob[b * 2 + 1]) / Math.hypot(big.mesh.rest[a * 2] - big.mesh.rest[b * 2], big.mesh.rest[a * 2 + 1] - big.mesh.rest[b * 2 + 1]);
    eMax = Math.max(eMax, r); eMin = Math.min(eMin, r);
  }
  // 姿勢連續：每節多轉 0.5°，每個點移動不超過「4 個關節 × 0.5° × 離最遠關節的距離」的 1.5 倍（有跳的話會差到好幾單位）
  for (let i = 0; i < 4; i++) big.sk.set('cape' + i, { rot: 20.5 * DEG });
  big.sk.update();
  const ob2 = doSkin(big.mesh, big.sk, new Float32Array(big.mesh.n * 2));
  let mv = 0, far = 0;
  for (let i = 0; i < big.mesh.n; i++) { mv = Math.max(mv, Math.hypot(ob2[i * 2] - ob[i * 2], ob2[i * 2 + 1] - ob[i * 2 + 1])); far = Math.max(far, Math.hypot(big.mesh.rest[i * 2] - CAPE_AT[0], big.mesh.rest[i * 2 + 1] - CAPE_AT[1])); }
  const mvMax = 1.5 * 4 * 0.5 * DEG * far;
  check('帶寬給 2000px：自動夾到節長；彎 4×20° 後每條邊 0.05～3 倍（沒斷、沒塌成 0）；再多轉 0.5° 每點移動很小（沒跳）',
    Math.abs(big.mesh.bandU / CK - CSEG) < 1e-6 && eMin > 0.05 && eMax < 3 && mv <= mvMax && finiteAll(ob, big.mesh.n * 2),
    `夾成 ${(big.mesh.bandU / CK).toFixed(1)}px、${big.mesh.n} 點；邊長 ×${eMin.toFixed(3)}～×${eMax.toFixed(3)}；多轉 0.5° 最多移動 ${mv.toFixed(4)}（上限 ${mvMax.toFixed(4)}）`);
}

console.log('== 7. 外框、stride 3、offset ==');
{
  const { sk, mesh } = heroLeg('crease');
  sk.set('legN', { rot: 0.5 }); sk.set('kneeN', { rot: 1.9, sy: 1.15 }); sk.update();
  const out = new Float32Array(mesh.n * 2), box = new Float32Array(4);
  doSkin(mesh, sk, out, 2, 0, box);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < mesh.n; i++) { x0 = Math.min(x0, out[i * 2]); x1 = Math.max(x1, out[i * 2]); y0 = Math.min(y0, out[i * 2 + 1]); y1 = Math.max(y1, out[i * 2 + 1]); }
  check('bbox＝逐點算出來的最小最大', Math.max(Math.abs(box[0] - x0), Math.abs(box[1] - y0), Math.abs(box[2] - x1), Math.abs(box[3] - y1)) < 1e-6, `[${box.map(f4).join(', ')}]`);
  const OFF = 5, o3 = new Float32Array(OFF + mesh.n * 3 + 4).fill(7.5);
  doSkin(mesh, sk, o3, 3, OFF);
  let zOk = true, xyE = 0;
  for (let i = 0; i < OFF; i++) if (o3[i] !== 7.5) zOk = false;
  for (let i = 0; i < mesh.n; i++) {
    if (o3[OFF + i * 3 + 2] !== 7.5) zOk = false;
    xyE = Math.max(xyE, Math.abs(o3[OFF + i * 3] - out[i * 2]), Math.abs(o3[OFF + i * 3 + 1] - out[i * 2 + 1]));
  }
  for (let i = OFF + mesh.n * 3; i < o3.length; i++) if (o3[i] !== 7.5) zOk = false;
  check('stride 3＋offset 5：z 和範圍外都沒被動、x/y 跟 stride 2 一樣', zOk && xyE === 0, `x/y 差 ${xyE}`);
}

console.log('== 8. 關鍵格表、循環表 ==');
{
  const C = Float64Array.from({ length: 32 }, (_, i) => Math.sin((i / 32) * Math.PI * 2) + 0.3 * Math.cos((i / 32) * Math.PI * 6) + (i % 5) * 0.01);
  let eg = 0; for (let i = 0; i < 32; i++) eg = Math.max(eg, Math.abs(sampleCycle(C, i / 32) - C[i]));
  check('sampleCycle 在格點上＝表值', eg < 1e-12, `誤差 ${eg.toExponential(2)}`);
  const jump = Math.abs(sampleCycle(C, 1 - 1e-9) - sampleCycle(C, 0)), h = 1e-5;
  const d1 = (sampleCycle(C, 1 - h) - sampleCycle(C, 1 - 2 * h)) / h, d2 = (sampleCycle(C, h) - sampleCycle(C, 0)) / h;
  check('sampleCycle 頭尾相接：值連續、斜率連續', jump < 1e-6 && Math.abs(d1 - d2) < 1e-2 * (1 + Math.abs(d1)), `跳 ${jump.toExponential(2)}，斜率 ${d1.toFixed(4)} vs ${d2.toFixed(4)}`);
  check('sampleCycle 超出 0–1 會繞回來', Math.abs(sampleCycle(C, 1.25) - sampleCycle(C, 0.25)) < 1e-12 && Math.abs(sampleCycle(C, -0.75) - sampleCycle(C, 0.25)) < 1e-12);

  const sk = makeSkeleton({ bones: [{ name: 'arm', parent: null, x: 0, y: 0 }, { name: 'elbow', parent: 'arm', x: 0, y: -3 }] });
  const tab = { T: [0, 0.03, 0.3, 0.62, 1], E: [2, 2, 2, 0], rows: [['arm', 'rot', -3.3, -3.3, -0.5, -0.15, -0.2], ['elbow', 'rot', 0.1, 0.4, 0.2, 0.9, 0.0], ['elbow', 'sy', 1, 1.1, 0.9, 1, 1], ['ghost', 'rot', 1, 2, 3, 4, 5]] };
  let ek = 0;
  for (let i = 0; i < tab.T.length; i++) {
    sk.reset(); sampleKeys(tab, tab.T[i], sk);
    ek = Math.max(ek, Math.abs(sk.bone('arm').rot - tab.rows[0][i + 2]), Math.abs(sk.bone('elbow').rot - tab.rows[1][i + 2]), Math.abs(sk.bone('elbow').sy - tab.rows[2][i + 2]));
  }
  check('sampleKeys 在關鍵格上＝表值（表上有骨架沒有的骨頭也不出錯）', ek < 1e-12, `誤差 ${ek.toExponential(2)}`);
  // 中間：跟 rogue.js 的 keyAt 同一個算法（這裡照它的寫法另外算一次）
  const keyAt = (T, E, row, c) => { let i = 0; while (i < T.length - 2 && c > T[i + 1]) i++; let u = Math.max(0, Math.min(1, (c - T[i]) / (T[i + 1] - T[i]))); u = E[i] === 1 ? u * u : E[i] === 2 ? 1 - (1 - u) * (1 - u) : u * u * (3 - 2 * u); return row[i + 1] + (row[i + 2] - row[i + 1]) * u; };
  let em = 0;
  for (let c = -0.1; c <= 1.1; c += 0.013) { sk.reset(); sampleKeys(tab, c, sk); em = Math.max(em, Math.abs(sk.bone('elbow').rot - keyAt(tab.T, tab.E, ['x', ...tab.rows[1].slice(2)], c))); }
  check('sampleKeys 中間的值＝rogue.js keyAt 的算法', em < 1e-12, `誤差 ${em.toExponential(2)}`);
  sk.reset(); sk.set('elbow', { rot: 1 }); sampleKeys(tab, 0.3, sk, 0.5);
  const mixOk = Math.abs(sk.bone('elbow').rot - (1 + (0.2 - 1) * 0.5)) < 1e-12;
  sk.reset(); sk.set('elbow', { rot: 1 }); sampleKeys({ ...tab, add: true }, 0.3, sk, 0.5);
  const addOk = Math.abs(sk.bone('elbow').rot - (1 + 0.2 * 0.5)) < 1e-12;
  check('sampleKeys 照權重混（覆蓋 w 0.5）、疊加（add）', mixOk && addOk);
}

console.log('== 9. 熱路徑不配置記憶體、效能（11 根骨頭、約 250 點） ==');
{
  let gc = globalThis.gc;
  if (typeof gc !== 'function') { v8.setFlagsFromString('--expose_gc'); gc = vm.runInNewContext('gc'); }
  const bones = [['body', null, 0, 0], ['legN', 'body', -1.09, 9.98], ['kneeN', 'legN', 0, -KNEE_U], ['legF', 'body', 1.25, 9.98], ['kneeF', 'legF', 0, -KNEE_U],
    ['chest', 'body', 0, 9.5], ['armN', 'chest', -3.4, 15.3], ['elbowN', 'armN', 0, -6.6], ['armF', 'chest', 4.8, 15.3], ['elbowF', 'armF', 0, -6.6], ['head', 'chest', 0.3, 16.2]]
    .map(([name, parent, x, y]) => ({ name, parent, x, y }));
  const sk = makeSkeleton({ bones });
  const W = (b) => [sk.bind[sk.index(b) * 6 + 4], sk.bind[sk.index(b) * 6 + 5]];
  const ARM = { r: [802, 429, 75, 219], p: [839, 436], k: HK * 0.8 };
  const meshes = [
    aw(gridForPart(LEG, { pad: PAD, cols: 5, joints: [KNEE_IMG], at: W('legN') }), ['legN', 'kneeN'], { sk }),
    aw(gridForPart(LEG, { pad: PAD, cols: 5, joints: [KNEE_IMG], at: W('legF') }), ['legF', 'kneeF'], { sk }),
    aw(gridForPart(ARM, { pad: PAD, cols: 5, joints: [436 + 6.6 / ARM.k], at: W('armN') }), ['armN', 'elbowN'], { sk }),
    aw(gridForPart(ARM, { pad: PAD, cols: 5, joints: [436 + 6.6 / ARM.k], at: W('armF') }), ['armF', 'elbowF'], { sk }),
    aw(gridForPart({ r: [75, 425, 232, 228], p: [205, 640], k: HK }, { pad: PAD, cols: 5, rows: 4, at: W('chest') }), ['chest'], { sk }),
    aw(gridForPart({ r: [61, 72, 277, 282], p: [200, 342], k: HK * 1.12 }, { pad: PAD, cols: 5, rows: 4, at: W('head') }), ['head'], { sk }),
  ];
  const verts = meshes.reduce((a, m) => a + m.n, 0);
  const bufs = meshes.map((m) => new Float32Array(m.n * 3)), box = new Float32Array(4);
  const A = Float64Array.from({ length: 1024 }, (_, i) => Math.sin(i * 0.37) * 1.2);
  const B = ['legN', 'kneeN', 'legF', 'kneeF', 'armN', 'elbowN', 'armF', 'elbowF', 'head', 'chest'].map((nm) => sk.bone(nm));
  const frame = (i) => {
    for (let b = 0; b < B.length; b++) B[b].rot = A[(i + b * 97) & 1023];
    B[1].sy = 1 + 0.1 * A[i & 1023];
    sk.update();
    for (let m = 0; m < meshes.length; m++) doSkin(meshes[m], sk, bufs[m], 3, 0, box);
  };
  const run = (a, b) => { for (let i = a; i < b; i++) frame(i); };      // 迴圈包成函式：最上層的迴圈本身不會被最佳化，會自己配置
  run(0, 50000);                                                        // 暖機：讓 V8 最佳化完
  gc(); gc();
  const h0 = process.memoryUsage().heapUsed;
  run(0, 20000);
  const h1 = process.memoryUsage().heapUsed;                            // 中間不 gc：每格有配置的話這裡會長（20000 格 × 每格 ≥ 16 bytes ≥ 312 KB）
  const t0 = process.hrtime.bigint();
  run(0, 200000);
  const t1 = process.hrtime.bigint();
  gc(); gc();
  const h2 = process.memoryUsage().heapUsed;
  const us = Number(t1 - t0) / 1000 / 200000;
  check('2 萬格 update+skin（中間不 gc）heap 沒長', h1 - h0 < 64 * 1024, `+${((h1 - h0) / 1024).toFixed(1)} KB（門檻 64 KB，約每格 3 bytes）`);
  check('20 萬格之後 gc 完 heap 沒留東西', h2 - h0 < 64 * 1024, `+${((h2 - h0) / 1024).toFixed(1)} KB`);
  console.log(`     效能：${sk.n} 根骨頭、${verts} 點（${meshes.length} 個網格），每次 update+skin 平均 ${us.toFixed(2)} µs（node ${process.version}）`);
  check('至少測到 240 點、11 根骨頭', verts >= 240 && sk.n === 11, `${verts} 點`);
}

console.log('== 9b. 含平滑披風的一整格、每點的成本（摺痕 vs 平滑） ==');
{
  let gc = globalThis.gc;
  if (typeof gc !== 'function') { v8.setFlagsFromString('--expose_gc'); gc = vm.runInNewContext('gc'); }
  const bones = [['body', null, 0, 0], ['legN', 'body', -1.09, 9.98], ['kneeN', 'legN', 0, -KNEE_U], ['legF', 'body', 1.25, 9.98], ['kneeF', 'legF', 0, -KNEE_U],
    ['chest', 'body', 0, 9.5], ['head', 'chest', 0.3, 16.2], ['cape0', 'chest', CAPE_AT[0], CAPE_AT[1] - 9.5]].map(([name, parent, x, y]) => ({ name, parent, x, y }));
  for (let i = 1; i < 4; i++) bones.push({ name: 'cape' + i, parent: 'cape' + (i - 1), x: 0, y: -CSEG * CK });
  const sk = makeSkeleton({ bones });
  const W = (b) => [sk.bind[sk.index(b) * 6 + 4], sk.bind[sk.index(b) * 6 + 5]];
  const meshes = [
    aw(gridForPart(LEG, { pad: PAD, cols: 5, joints: [KNEE_IMG], at: W('legN') }), ['legN', 'kneeN'], { sk }),
    aw(gridForPart(LEG, { pad: PAD, cols: 5, joints: [KNEE_IMG], at: W('legF') }), ['legF', 'kneeF'], { sk }),
    aw(gridForPart(CAPE, { pad: PAD, cols: 5, style: 'smooth', joints: [1, 2, 3].map((i) => 112 + CSEG * i), at: W('cape0') }), ['cape0', 'cape1', 'cape2', 'cape3'], { sk, style: 'smooth' }),
    aw(gridForPart({ r: [75, 425, 232, 228], p: [205, 640], k: HK }, { pad: PAD, cols: 5, rows: 4, at: W('chest') }), ['chest'], { sk }),
    aw(gridForPart({ r: [61, 72, 277, 282], p: [200, 342], k: HK * 1.12 }, { pad: PAD, cols: 5, rows: 4, at: W('head') }), ['head'], { sk }),
  ];
  const verts = meshes.reduce((a, m) => a + m.n, 0);
  const bufs = meshes.map((m) => new Float32Array(m.n * 2));
  const A = Float64Array.from({ length: 1024 }, (_, i) => Math.sin(i * 0.37));
  const B = ['legN', 'kneeN', 'legF', 'kneeF', 'cape1', 'cape2', 'cape3', 'head'].map((nm) => sk.bone(nm));
  const frame = (i) => {
    for (let b = 0; b < B.length; b++) B[b].rot = A[(i + b * 97) & 1023] * (b >= 4 && b < 7 ? 0.8 : 1.2);      // 披風各節 ±46°（會進到收內側的範圍）
    sk.update();
    for (let m = 0; m < meshes.length; m++) doSkin(meshes[m], sk, bufs[m]);
  };
  const run = (a, b) => { for (let i = a; i < b; i++) frame(i); };
  run(0, 30000); gc(); gc();
  const h0 = process.memoryUsage().heapUsed;
  run(0, 20000);
  const h1 = process.memoryUsage().heapUsed;
  const t0 = process.hrtime.bigint(); run(0, 100000); const t1 = process.hrtime.bigint();
  check(`含平滑披風（4 節）的一整格：${sk.n} 根骨頭、${verts} 點，2 萬格 heap 沒長`, sk.n === 11 && verts >= 240 && h1 - h0 < 64 * 1024, `${verts} 點；+${((h1 - h0) / 1024).toFixed(1)} KB`);
  console.log(`     效能：${sk.n} 根骨頭、${verts} 點（含平滑披風 ${meshes[2].n} 點），每次 update+skin 平均 ${(Number(t1 - t0) / 1000 / 100000).toFixed(2)} µs`);
  // 每點的成本：同一片腿（5 欄），摺痕 tuck vs 平滑預設，膝蓋在 0～135° 之間轉（平滑那邊大半的角度會收內側）
  // 四種輪流量、各取最好的一次（這台機器的雜訊很大：同一個設定前後兩次可以差 30%）
  const mk = (style, inner) => {
    const sk2 = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0 }, { name: 'legN', parent: 'body', x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: KNEE_DY }] });
    const m = aw(gridForPart(LEG, { pad: PAD, cols: 10, style, joints: [KNEE_IMG], at: HIP }), ['legN', 'kneeN'], { sk: sk2, style, inner });
    const out = new Float32Array(m.n * 2), kb = sk2.bone('kneeN'), AA = Float64Array.from({ length: 256 }, (_, i) => (i / 255) * 2.35);
    const go = (a, b) => { for (let i = a; i < b; i++) { kb.rot = AA[i & 255]; sk2.update(); doSkin(m, sk2, out); } };
    const upd = (a, b) => { for (let i = a; i < b; i++) { kb.rot = AA[i & 255]; sk2.update(); } };
    return { go, upd, n: m.n, tg: Infinity, tu: Infinity, ns: 0 };
  };
  const R4 = [mk('crease', 'tuck'), mk('smooth', 'tuck'), mk('smooth', 'fold'), mk('smooth', 'clamp')];
  for (const r of R4) { r.go(0, 40000); r.upd(0, 40000); }
  // 比值超過 2 倍時再多量兩輪（每輪 8 次、各自取最好的一次累積下去）：機器忙的時候單輪會量歪
  for (let round = 0; round < 3; round++) {
    for (let rep = 0; rep < 8; rep++) for (const r of R4) {
      const a0 = process.hrtime.bigint(); r.go(0, 20000); const a1 = process.hrtime.bigint(); r.upd(0, 20000); const a2 = process.hrtime.bigint();
      r.tg = Math.min(r.tg, Number(a1 - a0)); r.tu = Math.min(r.tu, Number(a2 - a1));
    }
    for (const r of R4) r.ns = (r.tg - r.tu) / 20000 / r.n;            // (update＋skin 最好的一次 − 只有 update 最好的一次)／點數
    if (R4[0].ns > 0 && R4[1].ns <= 2 * R4[0].ns) break;
  }
  const [pc, psm, pf, pe] = R4;
  console.log(`     每點：摺痕 tuck ${pc.ns.toFixed(1)} ns、平滑 inner:'tuck' ${psm.ns.toFixed(1)} ns（${(psm.ns / pc.ns).toFixed(2)} 倍）、平滑 inner:'fold' ${pf.ns.toFixed(1)} ns、inner:'clamp'（上一輪）${pe.ns.toFixed(1)} ns（${(pe.ns / pc.ns).toFixed(2)} 倍）；${pc.n} 點、膝蓋 0～135°`);
  check("(d) 平滑 inner:'tuck' 每點的成本 ≤ 2×摺痕 tuck", psm.ns <= 2 * pc.ns, `${(psm.ns / pc.ns).toFixed(2)} 倍`);
}

console.log('== 10. 原始碼掃描：src/skel2d.js 不綁引擎、不碰亂數時鐘網頁 ==');
{
  const src = fs.readFileSync(CORE, 'utf8');
  // 把註解拿掉（字串留著：字串裡寫了也算程式）
  let code = '', i = 0, q = '';
  while (i < src.length) {
    const ch = src[i], nx = src[i + 1];
    if (q) { code += ch; if (ch === '\\') { code += nx; i += 2; continue; } if (ch === q) q = ''; i++; continue; }
    if (ch === '/' && nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (ch === '/' && nx === '*') { i = src.indexOf('*/', i + 2); i = i < 0 ? src.length : i + 2; continue; }
    if (ch === "'" || ch === '"' || ch === '`') q = ch;
    code += ch; i++;
  }
  const bad = [['import', /\bimport\b/g], ['Math.random', /Math\s*\.\s*random/g], ['THREE', /THREE/g], ['PIXI', /PIXI/g], ['document', /\bdocument\b/g], ['window', /\bwindow\b/g],
    ['performance', /\bperformance\b/g], ['Date', /\bDate\b/g], ['require', /\brequire\s*\(/g], ['globalThis', /\bglobalThis\b/g], ['new 在熱路徑', null]];
  for (const [name, re] of bad) {
    if (!re) continue;
    const nCode = (code.match(re) || []).length, nAll = (src.match(re) || []).length;
    check(`「${name}」出現 0 次`, nCode === 0 && nAll === 0, `程式 ${nCode} 次、含註解 ${nAll} 次`);
  }
  // 熱路徑函式裡不可以有 new、[、{ 建東西：抓出 update／skin／sampleKeys／sampleCycle 的函式本體檢查
  const body = (sig) => { const a = code.indexOf(sig); if (a < 0) return null; let d = 0, j = code.indexOf('{', a); const s0 = j; for (; j < code.length; j++) { if (code[j] === '{') d++; else if (code[j] === '}' && --d === 0) break; } return code.slice(s0, j + 1); };
  for (const sig of ['function update()', 'function pointOf(', 'export function skin(', 'function setupPairs(', 'function skinCrease(', 'function skinSmooth(', 'function smoothColumns(', 'function nbClamp(', 'function skinEnvelope(', 'function skinRows(', 'function rowLines(', 'function rowsMin(', 'function envLine(', 'function envClamp(', 'export function sampleKeys(', 'export function sampleCycle(']) {
    const b = body(sig);
    const hits = b ? (b.match(/\bnew\b|=\s*\[|=\s*\{(?!\s*$)|\(\s*\[|=>\s*\(?\s*[\[{]/g) || []).length : -1;
    check(`熱路徑 ${sig.replace('export ', '')} 裡沒有 new／陣列／物件字面值`, hits === 0, b ? `${hits} 處` : '找不到函式');
  }
}

// ================= 11. 復驗找到的情況 =================
// 固定種子的亂數（mulberry32）：不用 Math.random，失敗時印出種子就能重現
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 翻面的三角形數、以及最差的「現在面積÷靜止面積」
function flipInfo(out, mesh) {
  let c = 0, worst = Infinity;
  for (let t = 0; t < mesh.index.length; t += 3) {
    const a = mesh.index[t], b = mesh.index[t + 1], d = mesh.index[t + 2], r = mesh.rest;
    const ar = (out[b * 2] - out[a * 2]) * (out[d * 2 + 1] - out[a * 2 + 1]) - (out[d * 2] - out[a * 2]) * (out[b * 2 + 1] - out[a * 2 + 1]);
    const ar0 = (r[b * 2] - r[a * 2]) * (r[d * 2 + 1] - r[a * 2 + 1]) - (r[d * 2] - r[a * 2]) * (r[b * 2 + 1] - r[a * 2 + 1]);
    if (ar < -1e-4 * ar0) c++;
    worst = Math.min(worst, ar / ar0);
  }
  return { c, worst };
}
const maxDiff = (a, b, n) => { let e = 0; for (let i = 0; i < n; i++) e = Math.max(e, Math.hypot(a[i * 2] - b[i * 2], a[i * 2 + 1] - b[i * 2 + 1])); return e; };
// 腿：可以給根骨頭的靜止縮放（鏡像）、legN 的本地 x（鏡像對照組用）、網格的 at、gridForPart／autoWeights 的額外選項
function legRig(o = {}) {
  const sk = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0, sx: o.rootSx ?? 1 }, { name: 'legN', parent: 'body', x: o.hipX ?? HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: KNEE_DY }] });
  const at = o.at || [sk.bind[sk.index('legN') * 6 + 4], sk.bind[sk.index('legN') * 6 + 5]];
  const style = o.style || 'crease';
  const mesh = gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], style, at, ...(o.g || {}) });
  aw(mesh, ['legN', 'kneeN'], { sk, style, inner: o.inner || 'tuck', ...(o.w || {}) });
  return { sk, mesh, at };
}
const STYLES3 = [['摺痕 tuck', 'crease', 'tuck'], ['摺痕 fold', 'crease', 'fold'], ['平滑', 'smooth', undefined]];
const poseSkin = (rig, set) => { rig.sk.reset(); set(rig.sk); rig.sk.update(); return doSkin(rig.mesh, rig.sk, new Float32Array(rig.mesh.n * 2)); };

console.log('== 11-1. 靜止姿勢是鏡像（根骨頭 bind 時 sx −1） ==');
secEarly('11-1', () => {
  // 鏡像的骨架轉 +θ，蒙皮矩陣等於「沒鏡像、骨頭位置對稱過去」的骨架轉 −θ（M·R(θ)·M⁻¹＝R(−θ)），所以兩邊的輸出要一模一樣
  for (const [label, style, inner] of STYLES3) {
    const A = legRig({ rootSx: -1, style, inner }), B = legRig({ hipX: -HIP[0], at: A.at, style, inner });
    let e = 0, eDeg = 0, worstStep = 0, flips = 0;
    let prev = null;
    for (let deg = -135; deg <= 135; deg += 1) {
      for (const [st, hip] of [[1, 0], [1.3, 0.4]]) {
        const oA = poseSkin(A, (s) => { s.set('kneeN', { rot: deg * DEG }); s.set('legN', { stretch: st, rot: hip }); });
        const oB = poseSkin(B, (s) => { s.set('kneeN', { rot: -deg * DEG }); s.set('legN', { stretch: st, rot: -hip }); });
        const d = maxDiff(oA, oB, A.mesh.n); if (d > e) { e = d; eDeg = deg; }
        if (st === 1) { if (prev) worstStep = Math.max(worstStep, maxDiff(prev, oA, A.mesh.n)); prev = oA; if (inner !== 'fold') flips += flipInfo(oA, A.mesh).c; }
      }
    }
    check(`鏡像 bind 腿 ${label}：轉 +θ＝不鏡像轉 −θ（−135°～135° 每 1°，含大腿 stretch 1.3＋髖轉）`, e < 1e-4, `最大差 ${e.toFixed(4)}（${eDeg}°）`);
    check(`鏡像 bind 腿 ${label}：每 1° 最多移動 < 0.5 單位${inner !== 'fold' ? '、沒有翻面' : ''}`, worstStep < 0.5 && flips === 0, `每 1° 最多 ${worstStep.toFixed(4)}、翻面 ${flips}`);
  }
  // 4 節披風（平滑）、4 節摺痕鏈
  for (const style of ['smooth', 'crease']) {
    const mk = (mirror) => {
      const bones = [{ name: 'chest', parent: null, x: 0, y: 0, sx: mirror ? -1 : 1 }, { name: 'cape0', parent: 'chest', x: mirror ? CAPE_AT[0] : -CAPE_AT[0], y: CAPE_AT[1] }];
      for (let i = 1; i < 4; i++) bones.push({ name: 'cape' + i, parent: 'cape' + (i - 1), x: 0, y: -CSEG * CK });
      const sk = makeSkeleton({ bones });
      const mesh = gridForPart(CAPE, { pad: PAD, style, joints: [1, 2, 3].map((i) => 112 + CSEG * i), at: [-CAPE_AT[0], CAPE_AT[1]] });
      aw(mesh, ['cape0', 'cape1', 'cape2', 'cape3'], { sk, style });
      return { sk, mesh };
    };
    const A = mk(true), B = mk(false), R = rng(11);
    let e = 0, bad = '';
    for (let k = 0; k < 60; k++) {
      const a = [0, 1, 2, 3].map(() => (R() * 2 - 1) * 130 * DEG), st = 0.8 + R() * 0.5;
      const oA = poseSkin(A, (s) => { a.forEach((v, i) => s.set('cape' + i, { rot: v })); s.set('cape1', { stretch: st }); });
      const oB = poseSkin(B, (s) => { a.forEach((v, i) => s.set('cape' + i, { rot: -v })); s.set('cape1', { stretch: st }); });
      const d = maxDiff(oA, oB, A.mesh.n); if (d > e) { e = d; bad = `種子 11 第 ${k} 組 [${a.map((v) => (v / DEG).toFixed(1)).join(', ')}]° stretch ${st.toFixed(3)}`; }
    }
    check(`鏡像 bind 披風 4 節 ${style}：轉 +θ＝不鏡像轉 −θ（60 組 ±130° 的亂數姿勢）`, e < 1e-4, `最大差 ${e.toFixed(4)}${e >= 1e-4 ? '（' + bad + '）' : ''}`);
  }
});

console.log('== 11-2. 超過 2 節的摺痕鏈：每個關節都不翻面 ==');
function chainRig(N, inner = 'tuck') {
  const bones = [{ name: 'a0', parent: null, x: 0, y: 0 }];
  for (let i = 1; i < N; i++) bones.push({ name: 'a' + i, parent: 'a' + (i - 1), x: 0, y: -5 });
  const sk = makeSkeleton({ bones });
  const mesh = gridForPart({ r: [100, 100, 80, 100 * N], p: [140, 100], k: 0.05 }, { joints: [200, 300, 400].slice(0, N - 1), style: 'crease', at: [0, 0] });
  aw(mesh, bones.map((b) => b.name), { sk, style: 'crease', inner });
  return { sk, mesh, N };
}
{
  for (const N of [3, 4]) {
    const rig = chainRig(N);
    let flips = 0, worst = Infinity, first = '';
    const tryPose = (a, tag) => {
      const out = poseSkin(rig, (s) => a.forEach((v, i) => s.set('a' + (i + 1), { rot: v })));
      const f = flipInfo(out, rig.mesh); flips += f.c; worst = Math.min(worst, f.worst);
      if (f.c && !first) first = `${tag} [${a.map((v) => (v / DEG).toFixed(1)).join(', ')}]°`;
    };
    for (let j = 0; j < N - 1; j++) for (let deg = -135; deg <= 135; deg += 5) { const a = new Array(N - 1).fill(0); a[j] = deg * DEG; tryPose(a, '單一關節'); }
    for (let deg = -135; deg <= 135; deg += 5) { tryPose(new Array(N - 1).fill(deg * DEG), '全部同時'); tryPose(Array.from({ length: N - 1 }, (_, i) => (i % 2 ? -1 : 1) * deg * DEG), '正反交錯'); }
    const R = rng(2024 + N);
    for (let k = 0; k < 300; k++) tryPose(Array.from({ length: N - 1 }, () => (R() * 2 - 1) * 135 * DEG), `種子 ${2024 + N} 第 ${k} 組`);
    const R2 = rng(4048 + N);
    for (let k = 0; k < 200; k++) {
      const a = Array.from({ length: N - 1 }, () => (R2() * 2 - 1) * 135 * DEG), st = Array.from({ length: N }, () => 0.85 + R2() * 0.45);
      const out = poseSkin(rig, (s) => { a.forEach((v, i) => s.set('a' + (i + 1), { rot: v })); st.forEach((v, i) => s.set('a' + i, { stretch: v })); });
      const f = flipInfo(out, rig.mesh); flips += f.c; worst = Math.min(worst, f.worst);
      if (f.c && !first) first = `種子 ${4048 + N} 第 ${k} 組（含每節 stretch）`;
    }
    check(`${N} 節摺痕鏈 tuck：每個關節各自彎、同時彎、300 組亂數姿勢、200 組含每節 stretch 都沒有翻面`, flips === 0, `翻面 ${flips} 次、最差面積比 ${worst.toFixed(3)}${first ? '；第一個：' + first : ''}`);
  }
}

console.log('== 11-3. 下一節 sx≠1 時，關節過直線那一瞬間不跳 ==');
{
  for (const [nm, v] of [['sx', 0.7], ['sx', 0.9], ['sy', 0.7]]) {
    const rig = legRig();
    const at = (deg) => poseSkin(rig, (s) => s.set('kneeN', { rot: deg * DEG, [nm]: v }));
    const o0 = at(0), jp = maxDiff(o0, at(0.01), rig.mesh.n), jm = maxDiff(o0, at(-0.01), rig.mesh.n);
    let typ = 0; for (const d of [-60, -20, -5, 5, 20, 60]) typ = Math.max(typ, maxDiff(at(d), at(d + 0.01), rig.mesh.n));
    check(`腿 tuck 小腿 ${nm} ${v}：0°→±0.01° 的位移跟其他角度每 0.01° 同一個量級（≤ 3 倍）`, Math.max(jp, jm) <= 3 * typ + 1e-5, `+0.01° ${jp.toFixed(5)}、−0.01° ${jm.toFixed(5)}；其他角度每 0.01° 最多 ${typ.toFixed(5)}`);
  }
}

console.log('== 11-4. 下一節本地位置被改：tuck 不翻面 ==');
{
  const halfMin = 57 * LEG.k, g = 6 * LEG.k;                              // 窄的那一邊的半寬、護欄寬（單位）
  for (const [label, dx, dy] of [['x +0.6', 0.6, 0], ['x +0.2', 0.2, 0], ['x −0.6', -0.6, 0], ['x ±半寬的一半 +', halfMin / 2, 0], ['x ±半寬的一半 −', -halfMin / 2, 0], ['y 縮短一個護欄寬', 0, g], ['y 拉長一個護欄寬', 0, -g], ['斜的', halfMin / 2, g]]) {
    const rig = legRig();
    let flips = 0, worst = Infinity, first = '';
    for (let deg = -170; deg <= 170; deg += 5) {
      const out = poseSkin(rig, (s) => s.set('kneeN', { rot: deg * DEG, x: dx, y: KNEE_DY + dy }));
      const f = flipInfo(out, rig.mesh); flips += f.c; worst = Math.min(worst, f.worst); if (f.c && first === '') first = `${deg}°`;
    }
    check(`腿 tuck 膝蓋本地位置 ${label}（${f4(dx)}, ${f4(dy)}）：−170°～170° 沒有翻面`, flips === 0, `翻面 ${flips}、最差面積比 ${worst.toFixed(3)}${first ? '（從 ' + first + ' 起）' : ''}`);
  }
  {
    const rig = legRig(), R = rng(404);
    let flips = 0, first = '';
    for (let k = 0; k < 300; k++) {
      const dx = (R() * 2 - 1) * halfMin / 2, dy = (R() * 2 - 1) * g, deg = (R() * 2 - 1) * 170, st = 0.85 + R() * 0.45, sy = 0.8 + R() * 0.4;
      const out = poseSkin(rig, (s) => { s.set('kneeN', { rot: deg * DEG, x: dx, y: KNEE_DY + dy, sy }); s.set('legN', { stretch: st }); });
      const f = flipInfo(out, rig.mesh).c; flips += f;
      if (f && !first) first = `種子 404 第 ${k} 組：dx ${dx.toFixed(3)} dy ${dy.toFixed(3)} ${deg.toFixed(1)}° 大腿 stretch ${st.toFixed(3)} 小腿 sy ${sy.toFixed(3)}`;
    }
    check('腿 tuck 膝蓋本地位置在範圍內亂數（橫向 ±半寬的一半、縱向 ±護欄寬、角度 ±170°、大腿 stretch、小腿 sy；300 組）：沒有翻面', flips === 0, `翻面 ${flips}${first ? '；' + first : ''}`);
  }
  // 超出範圍：要有定義的退化（不 NaN、不出尖刺：每點離膝蓋不超過靜止時最遠距離＋位移量的 1.5 倍）
  const rig = legRig();
  let ok = true, worstR = 0;
  for (const [dx, dy] of [[3, 0], [-3, 1], [0, 2], [0, -2]]) for (let deg = -135; deg <= 135; deg += 15) {
    const out = poseSkin(rig, (s) => s.set('kneeN', { rot: deg * DEG, x: dx, y: KNEE_DY + dy }));
    if (!finiteAll(out, rig.mesh.n * 2)) ok = false;
    let r0 = 0, r1 = 0; const kw = [HIP[0], HIP[1] + KNEE_DY];
    for (let i = 0; i < rig.mesh.n; i++) { r0 = Math.max(r0, Math.hypot(rig.mesh.rest[i * 2] - kw[0], rig.mesh.rest[i * 2 + 1] - kw[1])); r1 = Math.max(r1, Math.hypot(out[i * 2] - kw[0], out[i * 2 + 1] - kw[1])); }
    worstR = Math.max(worstR, r1 / (r0 + Math.hypot(dx, dy)));
  }
  check('腿 tuck 膝蓋本地位置偏很多（±3、±2 單位）：沒有 NaN、沒有尖刺', ok && worstR < 1.5, `最遠／（靜止最遠＋位移）＝${worstR.toFixed(3)}`);
}

console.log('== 11-5. 縮放正好是 0：輸出＝沒縮的輸出×縮放的極限 ==');
{
  for (const [label, style, inner] of STYLES3) {
    for (const [bn, cx] of [['body', 0], ['legN', HIP[0]]]) {
      const rig = legRig({ style, inner });
      const ref = poseSkin(rig, (s) => s.set('kneeN', { rot: 90 * DEG }));
      let e = 0, eb = 0, eS = 0;
      for (const sc of [0, 1e-13, 1e-7, 0.3]) {
        const out = poseSkin(rig, (s) => { s.set('kneeN', { rot: 90 * DEG }); s.set(bn, { sx: sc }); });
        const box = new Float32Array(4); doSkin(rig.mesh, rig.sk, out, 2, 0, box);
        let ee = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let i = 0; i < rig.mesh.n; i++) {
          const ex = cx + (ref[i * 2] - cx) * sc, ey = ref[i * 2 + 1];
          ee = Math.max(ee, Math.hypot(out[i * 2] - ex, out[i * 2 + 1] - ey));
          x0 = Math.min(x0, ex); x1 = Math.max(x1, ex); y0 = Math.min(y0, ey); y1 = Math.max(y1, ey);
        }
        if (ee > e) { e = ee; eS = sc; }
        eb = Math.max(eb, Math.abs(box[0] - x0), Math.abs(box[1] - y0), Math.abs(box[2] - x1), Math.abs(box[3] - y1));
      }
      check(`腿 ${label}：${bn} 的 sx＝0／1e−13／1e−7／0.3 時輸出＝沒縮的×sx、外框不跳`, e < 1e-4 && eb < 1e-4, `最大差 ${e.toFixed(4)}（sx ${eS}）、外框差 ${eb.toFixed(4)}`);
    }
  }
}

console.log('== 11-6. 彎到 ±180° 以上：停在上限、連續、不翻面 ==');
{
  for (const [label, style, inner] of STYLES3) {
    const rig = legRig({ style, inner });
    const lim = rig.sk.bone('kneeN').maxBend;
    let nan = 0, flips = 0, worstStep = 0, wsDeg = 0, prev = null, holdE = 0, rmax = 0;
    for (let i = 0; i < rig.mesh.n; i++) rmax = Math.max(rmax, Math.hypot(rig.mesh.rest[i * 2] - HIP[0], rig.mesh.rest[i * 2 + 1] - HIP[1] - KNEE_DY));
    for (const sgn of [1, -1]) {
      prev = null;
      const atLim = lim > 0 && lim < Math.PI * 2 ? poseSkin(rig, (s) => s.set('kneeN', { rot: sgn * lim })) : null;
      for (let deg = 0; deg <= 360; deg += 1) {
        const out = poseSkin(rig, (s) => s.set('kneeN', { rot: sgn * deg * DEG }));
        if (!finiteAll(out, rig.mesh.n * 2)) nan++;
        if (inner !== 'fold') flips += flipInfo(out, rig.mesh).c;
        if (prev) { const st = maxDiff(prev, out, rig.mesh.n); if (st > worstStep) { worstStep = st; wsDeg = sgn * deg; } }
        if (atLim && deg * DEG >= lim) holdE = Math.max(holdE, maxDiff(out, atLim, rig.mesh.n));
        prev = out;
      }
    }
    const stepMax = 4 * rmax * DEG;                                       // 剛體轉 1° 最遠的點移動 rmax·1°，容許 4 倍
    check(`腿 ${label}：0°～±360° 每 1° 掃：有上限（maxBend＝${(lim / DEG).toFixed(0)}°）、超過就停在上限、沒有 NaN${inner !== 'fold' ? '、沒有翻面' : ''}`,
      lim < Math.PI && nan === 0 && holdE < 1e-6 && flips === 0, `超過上限跟上限的差 ${holdE.toExponential(2)}、NaN ${nan}、翻面 ${flips}`);
    check(`腿 ${label}：每 1° 最多移動 ≤ 4×剛體轉 1°（${stepMax.toFixed(3)}）`, worstStep <= stepMax, `最多 ${worstStep.toFixed(4)}（${wsDeg}°）`);
  }
  const rig = legRig({ w: { maxBend: Infinity } });
  check('maxBend 可以關掉（Infinity）', rig.sk.bone('kneeN').maxBend === Infinity);
}

console.log('== 11-7. gridForPart：關節列永遠保留、摺痕一定有上下各一列 ==');
{
  for (const [label, jy, extra] of [['guard 0.1', KNEE_IMG, { guard: 0.1 }], ['guard 0', KNEE_IMG, { guard: 0 }], ['關節在框頂下 0.1px', 735 - PAD + 0.1, {}], ['關節在框底上 0.1px', 735 + 217 + PAD - 0.1, {}], ['關節在框頂下 3px', 735 - PAD + 3, {}]]) {
    const m = gridForPart(LEG, { pad: PAD, joints: [jy], style: 'crease', at: HIP, ...extra });
    const ys = Array.from(m.rowY), r = ys.findIndex((y) => Math.abs(y - jy) < 1e-3);
    const gp = (m.guards ? m.guards[0] : m.guard) / m.k;
    const ok = r > 0 && r < ys.length - 1 && Math.abs(ys[r - 1] - (jy - gp)) < 1e-3 && Math.abs(ys[r + 1] - (jy + gp)) < 1e-3 && gp >= 0.5 - 1e-9;
    let gaps = Infinity; for (let i = 1; i < ys.length; i++) gaps = Math.min(gaps, ys[i] - ys[i - 1]);
    let uvOk = true; for (let i = 0; i < m.uv.length; i++) if (m.uv[i] < 0 || m.uv[i] > 1) uvOk = false;
    check(`gridForPart ${label}：關節列在、上下各一列在護欄上（護欄 ${gp.toFixed(2)}px）、列距 ≥ 0.5px、UV 在 0–1`, ok && gaps >= 0.5 - 1e-6 && uvOk, `列 ${ys.slice(Math.max(0, r - 2), r + 3).map((y) => y.toFixed(2)).join(', ')}；最小列距 ${gaps.toFixed(3)}`);
  }
  {
    const m = gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], style: 'smooth', bandRows: 3, at: HIP });
    const ys = Array.from(m.rowY), inBand = ys.filter((y) => Math.abs(y - KNEE_IMG) <= m.band / m.k / 2 + 1e-6).length;
    check('bandRows 給奇數（3）時進位成偶數：帶裡 5 列、關節那一列在', inBand === 5 && ys.some((y) => Math.abs(y - KNEE_IMG) < 1e-3), `帶裡 ${inBand} 列`);
    const { sk } = legRig();
    const m2 = gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], guard: 0.1, at: HIP });
    aw(m2, ['legN', 'kneeN'], { sk });
    const rj = Array.from(m2.rowY).findIndex((y) => Math.abs(y - KNEE_IMG) < 1e-3), nx = m2.cols + 1;
    check('guard 0.1：權重在護欄那兩列剛好 0、1，摺線那列 0.5', m2.w[(rj - 1) * nx * 2 + 1] === 0 && m2.w[(rj + 1) * nx * 2 + 1] === 1 && Math.abs(m2.w[rj * nx * 2 + 1] - 0.5) < 1e-6);
  }
}

console.log('== 11-8. 平滑式 inner:tuck（試驗性；v2 的預設）不翻面 ==');
{
  const legS = legRig({ style: 'smooth' });
  let flips = 0, first = '', parts = [];
  for (const sgn of [1, -1]) for (let deg = 0; deg <= 135; deg += 1) {
    const out = poseSkin(legS, (s) => s.set('kneeN', { rot: sgn * deg * DEG }));
    const f = flipInfo(out, legS.mesh).c; flips += f; if (f && !first) first = `${sgn * deg}°`;
  }
  check('腿 平滑（預設）：0～±135° 每 1° 沒有三角形翻面', flips === 0, `翻面 ${flips}${first ? '（從 ' + first + ' 起）' : ''}`);
  const edgeRatios = (out, mesh) => {
    let lo = Infinity, hi = 0;
    for (let t = 0; t < mesh.index.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = mesh.index[t + k], b = mesh.index[t + (k + 1) % 3];
      const r = Math.hypot(out[a * 2] - out[b * 2], out[a * 2 + 1] - out[b * 2 + 1]) / Math.hypot(mesh.rest[a * 2] - mesh.rest[b * 2], mesh.rest[a * 2 + 1] - mesh.rest[b * 2 + 1]);
      lo = Math.min(lo, r); hi = Math.max(hi, r);
    }
    return [lo, hi];
  };
  for (const deg of [45, 90, 135]) { const [lo, hi] = edgeRatios(poseSkin(legS, (s) => s.set('kneeN', { rot: deg * DEG })), legS.mesh); parts.push(`${deg}°：最長邊 ×${hi.toFixed(2)}、最短邊 ×${lo.toFixed(2)}`); }
  console.log(`     腿 平滑 邊長相對靜止：${parts.join('；')}`);
  const cape = heroCape();
  let cf = 0, cfirst = ''; parts = [];
  const capeTry = (a, tag) => { const out = poseSkin(cape, (s) => a.forEach((v, i) => s.set('cape' + i, { rot: v * DEG }))); const f = flipInfo(out, cape.mesh).c; cf += f; if (f && !cfirst) cfirst = `${tag} [${a.join(', ')}]°`; return out; };
  for (let j = 1; j < 4; j++) for (let deg = -45; deg <= 45; deg += 1) { const a = [0, 0, 0, 0]; a[j] = deg; capeTry(a, '單節'); }
  for (let deg = -45; deg <= 45; deg += 1) { capeTry([0, deg, deg, deg], '同向'); capeTry([0, deg, -deg, deg], 'S 形'); capeTry([deg, deg, deg, deg], '含根'); }
  for (const a of [[20, 20, 20, 20], [10, 25, 35, 45], [25, -30, 30, -25]]) capeTry(a, 'demo');
  check('披風 平滑（預設）：各節 0～±45° 每 1°（單節、同向、S 形、demo 的姿勢）沒有三角形翻面', cf === 0, `翻面 ${cf}${cfirst ? '（第一個：' + cfirst + '）' : ''}`);
  for (const a of [[0, 45, 0, 0], [0, 45, 45, 45], [25, -30, 30, -25]]) { const [lo, hi] = edgeRatios(capeTry(a, ''), cape.mesh); parts.push(`[${a.join(', ')}]°：最長邊 ×${hi.toFixed(2)}、最短邊 ×${lo.toFixed(2)}`); }
  console.log(`     披風 平滑 邊長相對靜止：${parts.join('；')}`);
  const old = legRig({ style: 'smooth', inner: 'fold' });
  const of = flipInfo(poseSkin(old, (s) => s.set('kneeN', { rot: 90 * DEG })), old.mesh).c;
  console.log(`     資訊：平滑 inner:'fold'（舊行為）90° 時翻面 ${of} 個`);
}

console.log('== 11-9. 防呆 ==');
{
  const sk = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0 }, { name: 'legN', parent: 'body', x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: KNEE_DY }, { name: 'other', parent: 'body', x: HIP[0], y: HIP[1] + KNEE_DY }] });
  const thr = (fn) => { try { fn(); return ''; } catch (e) { return String(e.message || e); } };
  const e1 = thr(() => autoWeights(gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], at: HIP }), ['legN', 'other'], { sk }));
  check('骨鏈不是父子相連：autoWeights 丟出看得懂的錯誤', /父子|相連/.test(e1), e1);
  const e2 = thr(() => autoWeights(gridForPart({ ...LEG, rot: 60 * DEG }, { pad: PAD, joints: [KNEE_IMG], at: HIP }), ['legN', 'kneeN'], { sk }));
  check('零件直向跟骨頭方向差 60°：autoWeights 丟出看得懂的錯誤', /方向/.test(e2), e2);
  const m = autoWeights(gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], at: HIP }), ['legN', 'kneeN'], { sk });
  sk.update();
  const e3 = thr(() => skin(m, sk, new Float32Array(m.n * 2 - 1)));
  const e4 = thr(() => skin(m, sk, new Float32Array(m.n * 3 + 4), 3, 5));
  check('skin 的 out 太短時丟錯、剛好夠時不丟', /太短/.test(e3) && e4 === '', `${e3}／${e4 || '（沒丟）'}`);
}

// ================= 12. 第二次復驗找到的情況 =================
const thr = (fn) => { try { fn(); return ''; } catch (e) { return String(e.message || e); } };
const fnv = (out, h) => { const u = new Uint8Array(out.buffer, out.byteOffset, out.byteLength); for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 16777619) >>> 0; } return h; };
// 鏈上任意兩節的蒙皮：N 節直鏈（寬 100px、每節 120px、k 0.05），整組在紙面上轉 theta（零件 rot 和第一根骨頭的靜止 rot 一起）
function chainRot(N, theta, style = 'crease', inner = 'tuck') {
  const bones = [{ name: 'a0', parent: null, x: 0, y: 0, rot: theta }];
  for (let i = 1; i < N; i++) bones.push({ name: 'a' + i, parent: 'a' + (i - 1), x: 0, y: -120 * 0.05 });
  const sk = makeSkeleton({ bones });
  const mesh = gridForPart({ r: [100, 100, 100, 120 * N], p: [150, 100], k: 0.05, rot: theta }, { joints: Array.from({ length: N - 1 }, (_, i) => 220 + 120 * i), style, at: [0, 0] });
  aw(mesh, bones.map((b) => b.name), { sk, style, inner });
  return { sk, mesh };
}
const rigidStep = (mesh, c) => { let r = 0; for (let i = 0; i < mesh.n; i++) r = Math.max(r, Math.hypot(mesh.rest[i * 2] - c[0], mesh.rest[i * 2 + 1] - c[1])); return r; };

console.log('== 12-1. 下一節 sx≠1：摺痕 tuck 摺線那一列不翻、過 0° 不跳 ==');
{
  const rig = legRig();
  const o30 = poseSkin(rig, (s) => s.set('kneeN', { rot: 30 * DEG, sx: 0.7 }));
  const f30 = flipInfo(o30, rig.mesh);
  check('腿 tuck 小腿 rot 30°、sx 0.7（復驗的重現）：沒有翻面', f30.c === 0, `翻面 ${f30.c}、最差面積比 ${f30.worst.toFixed(3)}`);
  let flips = 0, worst = Infinity, first = '', cnt = 0;
  for (let k = 0; k <= 12; k++) {
    const sx = 0.7 + 0.05 * k;
    for (let h = -340; h <= 340; h++) {
      const deg = h / 2, out = poseSkin(rig, (s) => s.set('kneeN', { rot: deg * DEG, sx }));
      const f = flipInfo(out, rig.mesh); cnt++; flips += f.c; worst = Math.min(worst, f.worst);
      if (f.c && !first) first = `sx ${sx.toFixed(2)}、${deg}°（面積比 ${f.worst.toFixed(3)}）`;
    }
  }
  check(`腿 tuck 小腿 sx 0.7～1.3（每 0.05）× −170°～170°（每 0.5°）：沒有翻面（${cnt} 個姿勢）`, flips === 0, `翻面 ${flips}、最差面積比 ${worst.toFixed(3)}${first ? '；第一個：' + first : ''}`);
  for (const [nm, v] of [['sx', 0.99], ['sx', 1.3], ['sx', 0.7]]) {
    const at = (deg) => poseSkin(rig, (s) => s.set('kneeN', { rot: deg * DEG, [nm]: v }));
    const o0 = at(0), jp = maxDiff(o0, at(0.01), rig.mesh.n), jm = maxDiff(o0, at(-0.01), rig.mesh.n);
    let typ = 0; for (const d of [-60, -20, -5, 5, 20, 60]) typ = Math.max(typ, maxDiff(at(d), at(d + 0.01), rig.mesh.n));
    check(`腿 tuck 小腿 ${nm} ${v}：過 0° 不跳（0→±0.01° 的位移 ≤ 3×其他角度每 0.01°）`, Math.max(jp, jm) <= 3 * typ + 1e-5, `+0.01° ${jp.toFixed(5)}、−0.01° ${jm.toFixed(5)}；其他 ${typ.toFixed(5)}`);
  }
}

console.log('== 12-2. 3 節以上的摺痕鏈：整組不是軸對齊也不翻；同一列一定同一對 ==');
{
  for (const N of [3, 4, 5]) {
    let flips = 0, worst = Infinity, first = '', splitRows = 0, poses = 0;
    for (let th = 0; th <= 45; th++) {
      const theta = th * DEG, rig = chainRot(N, theta), nx = rig.mesh.cols + 1;
      for (let r = 0; r < rig.mesh.rowCount; r++) for (let c = 1; c < nx; c++) if (rig.mesh.seg[r * nx + c] !== rig.mesh.seg[r * nx]) { splitRows++; break; }
      const R = rng(7000 + N * 100 + th);
      const list = [[0, 90], [135, 90], [90, 0], [-135, -90]].map((a) => a.concat(new Array(N - 3).fill(0)).slice(0, N - 1));
      for (let k = 0; k < 12; k++) list.push(Array.from({ length: N - 1 }, () => (R() * 2 - 1) * 135));
      for (const a of list) {
        const out = poseSkin(rig, (s) => a.forEach((v, i) => s.set('a' + (i + 1), { rot: v * DEG })));
        const f = flipInfo(out, rig.mesh); poses++; flips += f.c; worst = Math.min(worst, f.worst);
        if (f.c && !first) first = `整組轉 ${th}°、姿勢 [${a.map((v) => v.toFixed(1)).join(', ')}]°（種子 ${7000 + N * 100 + th}；面積比 ${f.worst.toFixed(3)}）`;
      }
    }
    check(`${N} 節摺痕鏈 tuck：同一列的點一定歸同一對（整組轉 0～45° 每 1°）`, splitRows === 0, `被拆開的列 ${splitRows}`);
    check(`${N} 節摺痕鏈 tuck：整組轉 0～45°（每 1°）× 16 個姿勢（含 12 組亂數 ±135°）都沒有翻面`, flips === 0, `${poses} 個姿勢，翻面 ${flips}、最差面積比 ${worst.toFixed(3)}${first ? '；第一個：' + first : ''}`);
  }
  // 2 節鏈（主角的腿）的輸出跟最早那一版（f03603e）逐位元相同：只轉（膝蓋 −135°～135° 每 15°、髖 0／−0.4），tuck／fold 各算一個雜湊
  for (const [inner, ref] of [['tuck', 0xcee3cbd1], ['fold', 0x54aaa4f0]]) {
    const { sk, mesh } = heroLeg('crease', inner), out = new Float32Array(mesh.n * 2);
    let h = 2166136261 >>> 0;
    for (let d = -135; d <= 135; d += 15) for (const hip of [0, -0.4]) { sk.reset(); sk.set('legN', { rot: hip }); sk.set('kneeN', { rot: d * DEG }); sk.update(); doSkin(mesh, sk, out); h = fnv(out, h); }
    check(`主角腿 摺痕 ${inner}：只轉的姿勢，輸出跟 f03603e 逐位元相同（雜湊 ${ref.toString(16)}）`, h === ref, `這裡 ${h.toString(16)}`);
  }
}

{
  // 4 節披風（摺痕、軸對齊）：輸出的雜湊釘住（第三輪定的）。第三輪改了「正中間那幾列歸哪一對」：以前靠 Float32 的捨入決定（同一片換個地方擺會換邊），現在一律歸前一對，
  //   所以 tuck 的雜湊跟 71e8414 那版（80d2658e）不一樣了（fold 只差在權重的捨入，1e−6 的量級）；兩節的摺痕沒動（見 13-1）。
  const mk = (inner) => { const bones = [{ name: 'chest', parent: null, x: 0, y: 0 }, { name: 'cape0', parent: 'chest', x: CAPE_AT[0], y: CAPE_AT[1] }]; for (let i = 1; i < 4; i++) bones.push({ name: 'cape' + i, parent: 'cape' + (i - 1), x: 0, y: -CSEG * CK }); const sk = makeSkeleton({ bones }); const mesh = gridForPart(CAPE, { pad: PAD, style: 'crease', joints: [1, 2, 3].map((i) => 112 + CSEG * i), at: CAPE_AT }); aw(mesh, ['cape0', 'cape1', 'cape2', 'cape3'], { sk, style: 'crease', inner }); return { sk, mesh }; };
  for (const [inner, ref] of [['tuck', 0x437a5a89], ['fold', 0x622a8db7]]) {
    const { sk, mesh } = mk(inner), out = new Float32Array(mesh.n * 2);
    let h = 2166136261 >>> 0;
    for (let d = -120; d <= 120; d += 20) { sk.reset(); sk.set('cape1', { rot: d * DEG }); sk.set('cape2', { rot: -d / 2 * DEG }); sk.set('cape3', { rot: d / 3 * DEG }); sk.update(); doSkin(mesh, sk, out); h = fnv(out, h); }
    check(`披風 4 節摺痕 ${inner}：輸出跟第三輪定的逐位元相同（雜湊 ${ref.toString(16)}）`, h === ref, `這裡 ${h.toString(16)}`);
  }
}

console.log('== 12-3. 零件跟骨頭方向不一致、靜止時不等比 ==');
{
  // 零件斜放 β（骨頭直直往下），零件的關節那一道穿過膝蓋：膝蓋在零件裡沿直向 6.19·cosβ、橫向 6.19·sinβ
  const legTilt = (beta, inner = 'tuck', style = 'crease') => {
    const sk = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0 }, { name: 'legN', parent: 'body', x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: KNEE_DY }] });
    const jy = LEG.p[1] + (-KNEE_DY) * Math.cos(beta) / LEG.k;
    const mesh = gridForPart({ ...LEG, rot: beta }, { pad: PAD, joints: [jy], style, at: HIP });
    aw(mesh, ['legN', 'kneeN'], { sk, style, inner });
    return { sk, mesh };
  };
  for (const style of ['crease', 'smooth']) {
    let flips = 0, worst = Infinity, first = '', err = '';
    for (const bd of [-45, -30, -20, -10, -5, -2, 2, 5, 10, 20, 30, 45]) {
      let rig; const e = thr(() => { rig = legTilt(bd * DEG, 'tuck', style); });
      if (e) { if (!err) err = `${bd}°：${e}`; continue; }
      for (let deg = -170; deg <= 170; deg += 1) {
        const out = poseSkin(rig, (s) => s.set('kneeN', { rot: deg * DEG }));
        const f = flipInfo(out, rig.mesh); flips += f.c; worst = Math.min(worst, f.worst);
        if (f.c && !first) first = `斜 ${bd}°、膝蓋 ${deg}°（面積比 ${f.worst.toFixed(3)}）`;
      }
    }
    check(`腿 ${style === 'crease' ? '摺痕' : '平滑'} tuck、零件斜 ±2～45°（骨頭直的）× 膝蓋 −170°～170°：不丟錯、沒有翻面`, !err && flips === 0, `${err ? '丟錯：' + err + '；' : ''}翻面 ${flips}、最差面積比 ${worst.toFixed(3)}${first ? '；第一個：' + first : ''}`);
  }
  // 靜止時根骨頭不等比（1.5／0.7）：明確擋掉
  const e = thr(() => { const sk = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0, sx: 1.5, sy: 0.7 }, { name: 'legN', parent: 'body', x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: KNEE_DY }] }); aw(gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], at: [sk.bind[sk.index('legN') * 6 + 4], sk.bind[sk.index('legN') * 6 + 5]] }), ['legN', 'kneeN'], { sk }); });
  check('靜止時根骨頭 sx 1.5、sy 0.7：autoWeights 丟出看得懂的錯（說是不等比）', /等比/.test(e), e || '（沒丟）');
  const e2 = thr(() => { const sk = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0, sx: -1 }, { name: 'legN', parent: 'body', x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: KNEE_DY }] }); aw(gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], at: [sk.bind[sk.index('legN') * 6 + 4], sk.bind[sk.index('legN') * 6 + 5]] }), ['legN', 'kneeN'], { sk }); });
  check('靜止時根骨頭鏡像（sx −1，等比）：照樣可以用', e2 === '', e2);
}

console.log('== 12-4. 下一節本地位置偏移＋彎到 170° ==');
{
  const halfMin = 57 * LEG.k, g = 6 * LEG.k, rig = legRig();
  let flips = 0, worst = Infinity, first = '', poses = 0;
  for (const fx of [-0.5, -0.25, 0, 0.25, 0.5]) for (const fy of [-1, -0.5, 0, 0.5, 1]) for (let deg = -170; deg <= 170; deg += 1) {
    const dx = fx * halfMin, dy = fy * g, out = poseSkin(rig, (s) => s.set('kneeN', { rot: deg * DEG, x: dx, y: KNEE_DY + dy }));
    const f = flipInfo(out, rig.mesh); poses++; flips += f.c; worst = Math.min(worst, f.worst);
    if (f.c && !first) first = `偏移 (${dx.toFixed(3)}, ${dy.toFixed(3)})、${deg}°（面積比 ${f.worst.toFixed(3)}）`;
  }
  const R = rng(4040);
  for (let k = 0; k < 400; k++) {
    const dx = (R() * 2 - 1) * halfMin / 2, dy = (R() * 2 - 1) * g, deg = (R() * 2 - 1) * 170, st = 0.85 + R() * 0.45, sy = 0.8 + R() * 0.4;
    const out = poseSkin(rig, (s) => { s.set('kneeN', { rot: deg * DEG, x: dx, y: KNEE_DY + dy, sy }); s.set('legN', { stretch: st }); });
    const f = flipInfo(out, rig.mesh); poses++; flips += f.c; worst = Math.min(worst, f.worst);
    if (f.c && !first) first = `種子 4040 第 ${k} 組：偏移 (${dx.toFixed(3)}, ${dy.toFixed(3)})、${deg.toFixed(1)}°、大腿 stretch ${st.toFixed(3)}、小腿 sy ${sy.toFixed(3)}`;
  }
  check('腿 tuck 膝蓋本地位置偏移（橫向 ±半寬的一半、縱向 ±護欄寬，5×5 格）× −170°～170° 每 1°，再加 400 組亂數（含大腿 stretch、小腿 sy）：沒有翻面', flips === 0, `${poses} 個姿勢，翻面 ${flips}、最差面積比 ${worst.toFixed(3)}${first ? '；第一個：' + first : ''}`);
}

console.log('== 12-5. 下一節這一格是鏡像（姿勢時小腿 sx 或 sy 是負的） ==');
{
  for (const [label, style, inner] of STYLES3) {
    for (const [nm, v] of [['sx', -1], ['sy', -1], ['sx', -0.5]]) {
      const rig = legRig({ style, inner }), kw = [HIP[0], HIP[1] + KNEE_DY], r0 = rigidStep(rig.mesh, kw), stepMax = 4 * r0 * DEG * 2;
      let nan = 0, spike = 0, worstStep = 0, wsDeg = 0, prev = null, parentFlip = 0, firstPF = '';
      const at = (deg) => poseSkin(rig, (s) => s.set('kneeN', { rot: deg * DEG, [nm]: v }));
      for (let deg = -170; deg <= 170; deg += 1) {
        const out = at(deg);
        if (!finiteAll(out, rig.mesh.n * 2)) nan++;
        for (let i = 0; i < rig.mesh.n; i++) if (Math.hypot(out[i * 2] - kw[0], out[i * 2 + 1] - kw[1]) > 1.5 * r0) { spike++; break; }
        if (prev) { const st = maxDiff(prev, out, rig.mesh.n); if (st > worstStep) { worstStep = st; wsDeg = deg; } }
        prev = out;
        // 上一節那邊（三個點的權重都 ≤ 0.5）的三角形不可以翻：鏡像只該出現在下一節
        for (let t = 0; t < rig.mesh.index.length; t += 3) {
          const a = rig.mesh.index[t], b = rig.mesh.index[t + 1], d = rig.mesh.index[t + 2];
          if (rig.mesh.w[a * 2 + 1] > 0.5 || rig.mesh.w[b * 2 + 1] > 0.5 || rig.mesh.w[d * 2 + 1] > 0.5) continue;
          const r = rig.mesh.rest, ar = (out[b * 2] - out[a * 2]) * (out[d * 2 + 1] - out[a * 2 + 1]) - (out[d * 2] - out[a * 2]) * (out[b * 2 + 1] - out[a * 2 + 1]);
          const ar0 = (r[b * 2] - r[a * 2]) * (r[d * 2 + 1] - r[a * 2 + 1]) - (r[d * 2] - r[a * 2]) * (r[b * 2 + 1] - r[a * 2 + 1]);
          if (ar < -1e-4 * ar0) { parentFlip++; if (!firstPF) firstPF = `${deg}°`; }
        }
      }
      const o0 = at(0), jump = Math.max(maxDiff(o0, at(0.01), rig.mesh.n), maxDiff(o0, at(-0.01), rig.mesh.n));
      let typ = 0; for (const d of [-60, -20, 20, 60]) typ = Math.max(typ, maxDiff(at(d), at(d + 0.01), rig.mesh.n));
      check(`腿 ${label} 小腿 ${nm} ${v}：−170°～170° 沒有 NaN、沒有尖刺（離膝蓋 ≤ 1.5×靜止最遠）、每 1° 移動 ≤ 8×剛體轉 1°、上一節那邊不翻、過 0° 不跳`,
        nan === 0 && spike === 0 && worstStep <= stepMax && parentFlip === 0 && jump <= 3 * typ + 1e-5,
        `NaN ${nan}、尖刺 ${spike}、每 1° 最多 ${worstStep.toFixed(3)}（${wsDeg}°，上限 ${stepMax.toFixed(3)}）、上一節那邊翻 ${parentFlip}${firstPF ? '（' + firstPF + ' 起）' : ''}、0° ±0.01° ${jump.toFixed(5)}（其他 ${typ.toFixed(5)}）`);
    }
  }
}

console.log('== 12-6. 輸入防呆 ==');
{
  const cases = [
    ['框整個在圖外', () => gridForPart({ r: [2000, 2000, 50, 50], p: [2010, 2010], k: 0.05 }, {}), /沒有重疊|框/],
    ['框夾進圖裡之後 x1<x0', () => gridForPart({ r: [-100, 10, 50, 50], p: [-80, 20], k: 0.05 }, {}), /沒有重疊|寬或高/],
    ['框寬 0', () => gridForPart({ r: [10, 10, 0, 50], p: [10, 20], k: 0.05 }, {}), /寬高|大於 0/],
    ['框高 0', () => gridForPart({ r: [10, 10, 50, 0], p: [10, 10], k: 0.05 }, {}), /寬高|大於 0/],
    ['cols 0', () => gridForPart(LEG, { pad: PAD, cols: 0 }), /cols.*正整數/],
    ['cols 2.5', () => gridForPart(LEG, { pad: PAD, cols: 2.5 }), /cols.*正整數/],
    ['rows −1', () => gridForPart(LEG, { pad: PAD, rows: -1 }), /rows.*正整數/],
    ['兩個關節隔 0.3px', () => gridForPart(LEG, { pad: PAD, joints: [850, 850.3] }), /850.*850\.3/],
    ['兩個關節隔 0.8px（摺痕護欄放不下）', () => gridForPart(LEG, { pad: PAD, joints: [850, 850.8] }), /850.*850\.8/],
    ['makeSkeleton x 給字串', () => makeSkeleton({ bones: [{ name: 'a', parent: null, x: '3', y: 0 }] }), /x.*數字/],
    ['makeSkeleton rot 給 NaN', () => makeSkeleton({ bones: [{ name: 'a', parent: null, x: 0, y: 0, rot: NaN }] }), /rot.*數字/],
    ['makeSkeleton 父骨頭名字是空字串', () => makeSkeleton({ bones: [{ name: 'a', parent: null }, { name: 'b', parent: '' }] }), /空字串/],
  ];
  for (const [label, fn, re] of cases) { const e = thr(fn); check(`防呆：${label} → 丟出看得懂的錯`, e !== '' && re.test(e) && !/undefined|NaN（/.test(e), e || '（沒丟）'); }
  const { sk, mesh } = heroLeg('crease'); sk.update();
  const e = thr(() => skin(mesh, sk, mesh.rest));
  check('防呆：skin 的 out 就是 mesh.rest → 丟錯（rest 沒被改）', /rest/.test(e), e || '（沒丟）');
}

// 平滑式「伸進相鄰一節」的量法：每個關節（每一對骨頭）的內側，用骨頭的世界矩陣另外算分界線（過關節、方向＝上一節往上的方向＋下一節往下的方向，
//   就是兩節夾角的角平分線），屬於這一對、在內側的點，上一節那邊（權重 < 0.5）的點不可以在分界線靠下一節那一側，反之亦然。量越過去最遠的距離（單位）。
function penetration(out, mesh, sk) {
  let worst = 0;
  const nseg = mesh.segB.length >> 1;
  for (let j = 0; j < nseg; j++) {
    const p = mesh.segB[j * 2], c = mesh.segB[j * 2 + 1];
    if (p === c) continue;
    const W = sk.world, Jx = W[c * 6 + 4], Jy = W[c * 6 + 5];
    let ux = W[p * 6 + 2], uy = W[p * 6 + 3]; const lu = Math.hypot(ux, uy); ux /= lu; uy /= lu;          // 上一節往上（本地 +y）
    let vx = -W[c * 6 + 2], vy = -W[c * 6 + 3]; const lv = Math.hypot(vx, vy); vx /= lv; vy /= lv;        // 下一節往下（本地 −y）
    let dx = ux + vx, dy = uy + vy; const ld = Math.hypot(dx, dy); if (ld < 1e-9) continue; dx /= ld; dy /= ld;
    const sideU = dx * uy - dy * ux;                                     // 上一節那一側的正負
    const turn = ux * vy - uy * vx;                                      // 判斷內側：骨頭在關節往哪邊彎
    for (let i = 0; i < mesh.n; i++) {
      if (mesh.seg[i] !== j) continue;
      const rx = out[i * 2] - Jx, ry = out[i * 2 + 1] - Jy;
      if (rx * dx + ry * dy <= 0) continue;                              // 只看內側那一半（分界線的射線那邊）
      const sd = dx * ry - dy * rx, parentSide = mesh.w[i * 2 + 1] < 0.5;
      const wrong = parentSide ? sd * sideU < 0 : sd * sideU > 0;
      if (wrong && Math.abs(turn) > 1e-6) worst = Math.max(worst, Math.abs(sd));
    }
  }
  return worst;
}
// 每一列的寬度（第一點到最後一點的距離）÷ 靜止
function rowWidths(out, mesh) {
  const nx = mesh.cols + 1, r = [];
  for (let k = 0; k < mesh.rowCount; k++) { const a = k * nx, b = a + mesh.cols; r.push(Math.hypot(out[b * 2] - out[a * 2], out[b * 2 + 1] - out[a * 2 + 1]) / Math.hypot(mesh.rest[b * 2] - mesh.rest[a * 2], mesh.rest[b * 2 + 1] - mesh.rest[a * 2 + 1])); }
  return r;
}

console.log('== 12-7. 平滑式 inner:\'tuck\'（試驗性；v2 的預設）重做 ==');
{
  const capeRig = (inner) => { const bones = [{ name: 'chest', parent: null, x: 0, y: 0 }, { name: 'cape0', parent: 'chest', x: CAPE_AT[0], y: CAPE_AT[1] }]; for (let i = 1; i < 4; i++) bones.push({ name: 'cape' + i, parent: 'cape' + (i - 1), x: 0, y: -CSEG * CK }); const sk = makeSkeleton({ bones }); const mesh = gridForPart(CAPE, { pad: PAD, style: 'smooth', joints: [1, 2, 3].map((i) => 112 + CSEG * i), at: CAPE_AT }); aw(mesh, ['cape0', 'cape1', 'cape2', 'cape3'], { sk, style: 'smooth', inner }); return { sk, mesh }; };
  const capePose = (rig, a) => poseSkin(rig, (s) => a.forEach((v, i) => s.set('cape' + i, { rot: v * DEG })));
  // (a) 不翻面：腿 0～±135° 每 1°、披風 4 節各節 ±45°（單節、同向、S 形、兩節、含根）每 1°
  {
    const leg = legRig({ style: 'smooth' }); let lf = 0, lfirst = '';
    for (let deg = -135; deg <= 135; deg++) { const f = flipInfo(poseSkin(leg, (s) => s.set('kneeN', { rot: deg * DEG })), leg.mesh).c; lf += f; if (f && !lfirst) lfirst = `${deg}°`; }
    const cape = capeRig(); let cf = 0, cfirst = '';
    const tryC = (a) => { const f = flipInfo(capePose(cape, a), cape.mesh).c; cf += f; if (f && !cfirst) cfirst = `[${a.join(', ')}]°`; };
    for (let d = -45; d <= 45; d++) { for (let j = 1; j < 4; j++) { const a = [0, 0, 0, 0]; a[j] = d; tryC(a); } tryC([0, d, d, d]); tryC([0, d, -d, d]); tryC([0, -d, d, -d]); tryC([0, d, d, 0]); tryC([d, d, d, d]); }
    check('(a) 平滑預設：腿 0～±135° 每 1°、披風 4 節各節 ±45° 每 1°（單節、同向、兩種 S 形、兩節、含根）都沒有翻面', lf === 0 && cf === 0, `腿翻面 ${lf}${lfirst ? '（' + lfirst + '）' : ''}、披風翻面 ${cf}${cfirst ? '（' + cfirst + '）' : ''}`);
  }
  // (b) 帶內每一列的寬度不比線性混矩陣窄（逐列比）、關節那一列 135° ≥ 0.9
  {
    const legT = legRig({ style: 'smooth' }), parts = [];
    let worst = Infinity, wDesc = '', joint135 = 0;
    const rowsIn = (mesh) => { const nx = mesh.cols + 1, r = []; for (let k = 0; k < mesh.rowCount; k++) { const t = mesh.w[k * nx * 2 + 1]; if (t > 0 && t < 1) r.push(k); } return r; };
    // 例外（幾何上做不到，不算失敗、另外列出來）：相鄰兩個關節往同一邊彎時，兩條分界（角平分線）在內側離軸 h＝節長／(tan(φ1/2)＋tan(φ2/2)) 的地方相交；
    //   h 比內側半寬小的話，中間那一節的內側根本不存在（內側邊長 < 0），要嘛收到交點（這裡的做法：比線性混矩陣窄）、要嘛伸進相鄰一節（線性混矩陣的做法：寬度保住但重疊）。
    //   (c) 不准伸進相鄰一節，所以這兩對的列不跟線性混矩陣比寬度。
    let exWorst = Infinity, exRows = 0, exDesc = '';
    const cmp = (rig, set, tag, skipSeg) => {
      const out = poseSkin(rig, set), lb = new Float32Array(rig.mesh.n * 2); lbsSkin(rig.mesh, rig.sk, lb);
      const wo = rowWidths(out, rig.mesh), wl = rowWidths(lb, rig.mesh), nx = rig.mesh.cols + 1;
      for (const k of rowsIn(rig.mesh)) {
        const d = wo[k] - wl[k];
        if (skipSeg && skipSeg.has(rig.mesh.seg[k * nx])) { exRows++; if (d < exWorst) { exWorst = d; exDesc = `${tag} 第 ${k} 列：這裡 ${wo[k].toFixed(3)}、線性混矩陣 ${wl[k].toFixed(3)}`; } continue; }
        if (d < worst) { worst = d; wDesc = `${tag} 第 ${k} 列：這裡 ${wo[k].toFixed(3)}、線性混矩陣 ${wl[k].toFixed(3)}`; }
      }
      return wo;
    };
    const capeSkip = (mesh, a) => {
      const L = CSEG * CK, H = Math.min(mesh.segH[0], mesh.segH[1]), sk = new Set();
      for (let j = 1; j + 1 < 4; j++) if (a[j] * a[j + 1] > 0) { const h = L / (Math.tan(Math.abs(a[j]) * DEG / 2) + Math.tan(Math.abs(a[j + 1]) * DEG / 2)); if (h < H) { sk.add(j - 1); sk.add(j); } }
      return sk;
    };
    for (let deg = 15; deg <= 135; deg += 15) for (const sg of [1, -1]) {
      const wo = cmp(legT, (s) => s.set('kneeN', { rot: sg * deg * DEG }), `腿 ${sg * deg}°`);
      if (deg === 135) joint135 = Math.min(joint135 || Infinity, wo[rowNear(legT.mesh, KNEE_IMG)]);
    }
    const cape = capeRig();
    for (const a of [[0, 45, 0, 0], [0, -45, 0, 0], [0, 0, 45, 0], [0, 0, 0, -45], [0, 45, 45, 45], [0, -45, -45, -45], [0, 30, -30, 30], [0, 45, -45, 45], [25, -30, 30, -25], [20, 20, 20, 20]]) cmp(cape, (s) => a.forEach((v, i) => s.set('cape' + i, { rot: v * DEG })), `披風 [${a.join(', ')}]°`, capeSkip(cape.mesh, a));
    check('(b) 平滑預設：帶內每一列的寬度 ≥ 線性混矩陣的同一列（腿 ±15～135° 每 15°、披風 10 個姿勢，逐列比；相鄰兩個分界在片子裡相交的那幾對除外，見註解）', worst >= -1e-5, `最差：差 ${worst.toFixed(4)}（${wDesc}）`);
    console.log(`     例外（相鄰分界在片子裡相交，內側收到交點）：${exRows} 列，最窄比線性混矩陣少 ${exWorst === Infinity ? '—' : (-exWorst).toFixed(3)}${exDesc ? '（' + exDesc + '）' : ''}`);
    check('(b) 平滑預設：腿 ±135° 時關節那一列的寬度 ≥ 0.9×靜止', joint135 >= 0.9, `${joint135.toFixed(4)}`);
    for (const inner of ['clamp', 'fold']) {
      const r = legRig({ style: 'smooth', inner }), out = poseSkin(r, (s) => s.set('kneeN', { rot: 135 * DEG })), lb = new Float32Array(r.mesh.n * 2); lbsSkin(r.mesh, r.sk, lb);
      const wo = rowWidths(out, r.mesh), wl = rowWidths(lb, r.mesh); let m = Infinity; for (const k of rowsIn(r.mesh)) m = Math.min(m, wo[k] - wl[k]);
      parts.push(`inner:'${inner}' 135° 帶內最差（這裡−線性混矩陣）${m.toFixed(3)}、關節列 ${wo[rowNear(r.mesh, KNEE_IMG)].toFixed(3)}`);
    }
    console.log(`     對照：${parts.join('；')}`);
  }
  // (c) 內側不伸進相鄰一節（量法見 penetration）
  {
    const legT = legRig({ style: 'smooth' }); let pl = 0, plDeg = 0;
    for (let deg = -135; deg <= 135; deg += 5) { const p = penetration(poseSkin(legT, (s) => s.set('kneeN', { rot: deg * DEG })), legT.mesh, legT.sk); if (p > pl) { pl = p; plDeg = deg; } }
    const cape = capeRig(); let pc = 0, pcDesc = '';
    for (const a of [[0, 45, 0, 0], [0, 45, 45, 45], [0, -45, -45, -45], [0, 45, -45, 45], [0, 30, 30, 30], [25, -30, 30, -25]]) { const p = penetration(capePose(cape, a), cape.mesh, cape.sk); if (p > pc) { pc = p; pcDesc = `[${a.join(', ')}]°`; } }
    check('(c) 平滑預設：內側沒有伸進相鄰一節（越過兩節的角平分線 ≤ 1e−4 單位；腿 ±135° 每 5°、披風 6 個姿勢）', pl <= 1e-4 && pc <= 1e-4, `腿最多 ${pl.toFixed(4)}（${plDeg}°）、披風最多 ${pc.toFixed(4)}${pcDesc ? '（' + pcDesc + '）' : ''}`);
    const parts = [];
    for (const inner of ['clamp', 'fold']) {
      const r = capeRig(inner), p1 = penetration(capePose(r, [0, 45, 45, 45]), r.mesh, r.sk), p2 = penetration(capePose(r, [0, 45, -45, 45]), r.mesh, r.sk);
      const lr = legRig({ style: 'smooth', inner }), p3 = penetration(poseSkin(lr, (s) => s.set('kneeN', { rot: 135 * DEG })), lr.mesh, lr.sk);
      parts.push(`inner:'${inner}' 披風各節 45° ${p1.toFixed(3)}（${(p1 / CK).toFixed(0)}px）、S 形 ${p2.toFixed(3)}、腿 135° ${p3.toFixed(3)}`);
    }
    console.log(`     對照（越過角平分線最遠，單位）：${parts.join('；')}`);
  }
  // (e) 小角度（smoothBendLimit 以內）跟舊的平滑式（inner:'fold'）一樣；跨過那個角度時連續
  if (typeof SK.smoothBendLimit !== 'function') check('(e) smoothBendLimit 存在', false, '沒有這個函式');
  else {
    const A = legRig({ style: 'smooth' }), B = legRig({ style: 'smooth', inner: 'fold' });
    const lp = SK.smoothBendLimit(A.mesh, 0, 1), ln = SK.smoothBendLimit(A.mesh, 0, -1);
    let e = 0, eDeg = 0;
    for (const [sg, lim] of [[1, lp], [-1, ln]]) for (let k = 0; k <= 60; k++) {
      const a = sg * lim * k / 60 * 0.999;
      const d = maxDiff(poseSkin(A, (s) => s.set('kneeN', { rot: a })), poseSkin(B, (s) => s.set('kneeN', { rot: a })), A.mesh.n); if (d > e) { e = d; eDeg = a / DEG; }
    }
    const capeA = capeRig(), capeB = capeRig('fold'); let ec = 0;
    for (let j = 1; j < 4; j++) for (const sg of [1, -1]) {
      const lim = SK.smoothBendLimit(capeA.mesh, j - 1, sg);
      for (let k = 0; k <= 20; k++) { const a = [0, 0, 0, 0]; a[j] = sg * lim * k / 20 * 0.999 / DEG; ec = Math.max(ec, maxDiff(capePose(capeA, a), capePose(capeB, a), capeA.mesh.n)); }
    }
    check(`(e) smoothBendLimit 以內（腿 +${(lp / DEG).toFixed(1)}°／−${(ln / DEG).toFixed(1)}°、披風每個關節各自的）輸出＝inner:'fold'（差 ≤ 1e−6）`, e <= 1e-6 && ec <= 1e-6, `腿最大差 ${e.toExponential(2)}（${eDeg.toFixed(1)}°）、披風 ${ec.toExponential(2)}`);
    // 跨過上限：每 0.1° 的移動不超過剛體轉 0.1° 的 4 倍（有跳的話會差很多）
    const kw = [HIP[0], HIP[1] + KNEE_DY], r0 = rigidStep(A.mesh, kw); let ws = 0, wsDeg = 0;
    for (const sg of [1, -1]) { const lim = sg > 0 ? lp : ln; let prev = null; for (let k = 0; k <= 200; k++) { const a = sg * (lim / DEG * 0.5 + k * 0.1); const out = poseSkin(A, (s) => s.set('kneeN', { rot: a * DEG })); if (prev) { const st = maxDiff(prev, out, A.mesh.n); if (st > ws) { ws = st; wsDeg = a; } } prev = out; } }
    check('(e) 腿 平滑預設：從上限的一半到上限＋10° 每 0.1° 掃，每步移動 ≤ 4×剛體轉 0.1°（不夾→夾的過渡連續）', ws <= 4 * r0 * 0.1 * DEG, `最多 ${ws.toFixed(5)}（${wsDeg.toFixed(1)}°；上限 ${(4 * r0 * 0.1 * DEG).toFixed(5)}）`);
    check('smoothSafeBend：v→0 的極限＝帶寬÷(1.5×半寬)、不超過 2·atan(帶寬／2／半寬)', Math.abs(SK.smoothSafeBend(129.6, 87) - Math.min(129.6 / (1.5 * 87), 2 * Math.atan(64.8 / 87))) < 1e-6 && SK.smoothSafeBend(10, 100) <= 2 * Math.atan(5 / 100) + 1e-9,
      `腿（129.6px、87px）${(SK.smoothSafeBend(129.6, 87) / DEG).toFixed(2)}°；（129.6、57）${(SK.smoothSafeBend(129.6, 57) / DEG).toFixed(2)}°；披風（109.5、206）${(SK.smoothSafeBend(109.5, 206) / DEG).toFixed(2)}°`);
  }
  // 平滑 3 節、4 節（披風）在靜止鏡像、stretch、縮到 0 下：鏡像＝不鏡像轉反方向、stretch 不翻、縮到 0 是極限
  {
    let e = 0, flips = 0, ez = 0;
    for (const N of [3, 4]) {
      const mk = (mirror) => { const bones = [{ name: 'root', parent: null, x: 0, y: 0, sx: mirror ? -1 : 1 }, { name: 'a0', parent: 'root', x: mirror ? 1 : -1, y: 0 }]; for (let i = 1; i < N; i++) bones.push({ name: 'a' + i, parent: 'a' + (i - 1), x: 0, y: -6 }); const sk = makeSkeleton({ bones }); const mesh = gridForPart({ r: [100, 100, 160, 120 * N], p: [180, 100], k: 0.05 }, { style: 'smooth', joints: Array.from({ length: N - 1 }, (_, i) => 220 + 120 * i), at: [-1, 0] }); aw(mesh, bones.slice(1).map((b) => b.name), { sk, style: 'smooth' }); return { sk, mesh }; };
      const A = mk(true), B = mk(false), R = rng(900 + N);
      for (let k = 0; k < 60; k++) {
        const a = Array.from({ length: N - 1 }, () => (R() * 2 - 1) * 45), st = 0.8 + R() * 0.5;
        const oA = poseSkin(A, (s) => { a.forEach((v, i) => s.set('a' + (i + 1), { rot: v * DEG })); s.set('a1', { stretch: st }); });
        const oB = poseSkin(B, (s) => { a.forEach((v, i) => s.set('a' + (i + 1), { rot: -v * DEG })); s.set('a1', { stretch: st }); });
        e = Math.max(e, maxDiff(oA, oB, A.mesh.n)); flips += flipInfo(oB, B.mesh).c;
      }
      // 縮到 0：根骨頭 sx 0 時＝沒縮的輸出在 x 方向乘 0
      const ref = poseSkin(B, (s) => { s.set('a1', { rot: 40 * DEG }); s.set('a2', { rot: -40 * DEG }); });
      for (const sc of [0, 1e-9, 0.3]) { const out = poseSkin(B, (s) => { s.set('a1', { rot: 40 * DEG }); s.set('a2', { rot: -40 * DEG }); s.set('root', { sx: sc }); }); for (let i = 0; i < B.mesh.n; i++) ez = Math.max(ez, Math.hypot(out[i * 2] - ref[i * 2] * sc, out[i * 2 + 1] - ref[i * 2 + 1])); }
    }
    check('平滑 3／4 節鏈：靜止鏡像＝不鏡像轉反方向（60 組 ±45°＋stretch）、不翻面、根骨頭縮到 0 是極限', e < 1e-4 && flips === 0 && ez < 1e-4, `鏡像最大差 ${e.toFixed(5)}、翻面 ${flips}、縮放差 ${ez.toExponential(2)}`);
  }
}

console.log('== 12-8. 小工具、拆函式 ==');
{
  // sk.pointOf：骨頭本地座標的一點 → 世界座標；跟 skin 對照（完全跟著小腿的點，本地座標＝invBind·rest，含 stretch）
  const { sk, mesh } = heroLeg('crease', 'fold');
  if (typeof sk.pointOf !== 'function') check('sk.pointOf 存在', false, '沒有');
  else {
    sk.set('legN', { rot: 0.4, stretch: 1.2 }); sk.set('kneeN', { rot: 1.1, stretch: 0.9, sx: 1.1 }); sk.update();
    const out = skin(mesh, sk, new Float32Array(mesh.n * 2)), ib = sk.invBind, kc = sk.index('kneeN') * 6, pt = new Float64Array(4);
    let e = 0, cnt = 0;
    for (let i = 0; i < mesh.n; i++) {
      if (mesh.w[i * 2 + 1] !== 1) continue;
      const x = mesh.rest[i * 2], y = mesh.rest[i * 2 + 1];
      // 蒙皮的座標系是 bind＝world·S(1, stretch)（靜止時），所以「本地座標」＝bind⁻¹·rest 再把靜止時的 stretch 拿掉（主角腿靜止 stretch 是 1）
      const lx = ib[kc] * x + ib[kc + 2] * y + ib[kc + 4], ly = ib[kc + 1] * x + ib[kc + 3] * y + ib[kc + 5];
      sk.pointOf('kneeN', lx, ly, pt, 2); e = Math.max(e, Math.hypot(pt[2] - out[i * 2], pt[3] - out[i * 2 + 1])); cnt++;
    }
    const W = sk.world, o0 = sk.pointOf(sk.index('kneeN'), 0, 0, new Float64Array(2));
    check('sk.pointOf：小腿本地座標的點＝skin 出來的位置（含 stretch、sx）；原點＝骨頭的世界位置；可以給索引', cnt > 0 && e < 1e-5 && Math.hypot(o0[0] - W[kc + 4], o0[1] - W[kc + 5]) < 1e-12, `${cnt} 點，最大差 ${e.toExponential(2)}`);
  }
  // skin 拆成小函式：skin 本身很短，摺痕、平滑各自的迴圈是內部函式
  const src = fs.readFileSync(CORE, 'utf8');
  const a = src.indexOf('export function skin('), b = src.indexOf('\n}\n', a), lines = a < 0 ? -1 : src.slice(a, b).split('\n').length;
  check('skin 拆開：skin 本體 ≤ 20 行，有 setupPairs／skinCrease／skinSmooth 三個內部函式', lines > 0 && lines <= 20 && /function setupPairs\(/.test(src) && /function skinCrease\(/.test(src) && /function skinSmooth\(/.test(src), `skin 本體 ${lines} 行`);
}

// ================= 13. 第三輪：保證範圍內算對，範圍外夾住或丟錯 =================
// 這一節每一項都對應第三輪復驗找到的一個問題：拿修之前的核心（0456ee5）來跑應該要失敗（SKEL_CORE=舊檔），見各項後面的註記。
// sec：整段包起來，裡面丟出例外算一項失敗（舊版沒有 safeBend 之類的欄位時不會整支檢查停掉）
const sec = (name, fn) => { try { fn(); } catch (e) { check(name + '（這一段丟出例外）', false, String(e && e.message || e).slice(0, 240)); } };
const skinNew = (rig, set) => { rig.sk.reset(); set(rig.sk); rig.sk.update(); return skin(rig.mesh, rig.sk, new Float32Array(rig.mesh.n * 2)); };
const lim = (rig, name) => rig.sk.bendLimit(name);
// 直的軟鏈：N 節、每節 seg px、寬 W px。pl＝整組的擺放 { at, rot, sc }（位置、旋轉、等比縮放）；tilt＝零件的直向另外跟骨頭差幾度（零件斜放，關節那一道還是穿過骨頭的關節）
function softRig(N, o = {}) {
  const sc = o.sc ?? 1, rot = o.rot ?? 0, tilt = o.tilt ?? 0, at = o.at ?? [0, 0], seg = o.seg ?? 100, W = o.W ?? 240, k = (o.k ?? 0.05) * sc, style = o.style ?? 'smooth';
  const bones = [{ name: 'root', parent: null, x: at[0], y: at[1], rot, sx: sc, sy: sc }, { name: 'c0', parent: 'root', x: 0, y: 0 }];
  for (let i = 1; i < N; i++) bones.push({ name: 'c' + i, parent: 'c' + (i - 1), x: 0, y: -seg * (o.k ?? 0.05) });
  const sk = makeSkeleton({ bones });
  const ct = Math.cos(tilt), pad = 40 + W * Math.abs(Math.sin(tilt));
  const mesh = gridForPart({ r: [1000 - W / 2, 200 - pad, W, seg * N * ct + 2 * pad], p: [1000, 200], k, rot: rot + tilt },
    { img: [2048, 2048], style, joints: Array.from({ length: N - 1 }, (_, i) => 200 + seg * (i + 1) * ct), at, ...(o.g || {}) });
  awS(mesh, bones.slice(1).map((b) => b.name), { sk, style, ...(o.w || {}) });
  return { sk, mesh, N, o, names: bones.slice(1).map((b) => b.name) };
}
// 主角的披風切成 N 節（跟 heroCape 同一張圖、同一個位置），照核心現在的預設（不經過舊的 aw）
function capeS(N = 4, w = {}, g = {}) {
  const SEG = (89 + 461 - 112) / N, bones = [{ name: 'chest', parent: null, x: 0, y: 0 }, { name: 'cape0', parent: 'chest', x: CAPE_AT[0], y: CAPE_AT[1] }];
  for (let i = 1; i < N; i++) bones.push({ name: 'cape' + i, parent: 'cape' + (i - 1), x: 0, y: -SEG * CK });
  const sk = makeSkeleton({ bones });
  const mesh = gridForPart(CAPE, { pad: PAD, style: 'smooth', joints: Array.from({ length: N - 1 }, (_, i) => 112 + SEG * (i + 1)), at: CAPE_AT, ...g });
  awS(mesh, bones.slice(1).map((b) => b.name), { sk, style: 'smooth', ...w });
  return { sk, mesh, N, names: bones.slice(1).map((b) => b.name) };
}
function legS(w = {}, g = {}, style = 'smooth') {
  const sk = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0 }, { name: 'legN', parent: 'body', x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: -KNEE_U }] });
  const mesh = gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], style, at: HIP, ...g });
  awS(mesh, ['legN', 'kneeN'], { sk, style, ...w });
  return { sk, mesh, names: ['legN', 'kneeN'] };
}
const diag = (mesh) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < mesh.n; i++) { x0 = Math.min(x0, mesh.rest[i * 2]); x1 = Math.max(x1, mesh.rest[i * 2]); y0 = Math.min(y0, mesh.rest[i * 2 + 1]); y1 = Math.max(y1, mesh.rest[i * 2 + 1]); } return Math.hypot(x1 - x0, y1 - y0); };
const GAME = { inner: 'fold', maxBend: 30 * DEG };                      // 遊戲裡披風的叫法：autoWeights(mesh, chain, { sk, style:'smooth', inner:'fold', maxBend: 30° })

console.log('== 13-1. 兩節的摺痕：輸出跟 0456ee5 逐位元相同（雜湊釘住） ==');
sec('13-1', () => {
  // 腿 tuck／fold × 欄數 × 一組姿勢（只轉、stretch、sx、sy、位置偏移＋stretch＋sy、單軸鏡像、祖先不等比、根縮成 0），加一組整組轉過、放大過的
  let h = 2166136261 >>> 0, poses = 0;
  const run = (rig, knee, leg0, root) => { const out = new Float32Array(rig.mesh.n * 2); for (let d = -170; d <= 170; d += 5) { rig.sk.reset(); if (root) rig.sk.set(rig.rootName, root); if (leg0) rig.sk.set(rig.names[0], leg0); rig.sk.set(rig.names[1], { rot: d * DEG, ...knee }); rig.sk.update(); skin(rig.mesh, rig.sk, out); h = fnv(out, h); poses++; } };
  const rigs = [];
  for (const inner of ['tuck', 'fold']) for (const cols of [undefined, 5]) { const r = legS({ inner }, cols ? { cols } : {}, 'crease'); r.rootName = 'body'; rigs.push(r); }
  for (const inner of ['tuck', 'fold']) { const r = softRig(2, { style: 'crease', W: 120, at: [3.5, -2.25], rot: 0.7, sc: 1.6, w: { inner } }); r.rootName = 'root'; rigs.push(r); }
  for (const r of rigs) {
    run(r, {}); run(r, {}, { rot: -0.4, stretch: 1.15 }); run(r, { sy: 0.8 }); run(r, { sx: 1.25 }); run(r, { sx: 0.75, sy: 1.2 }, { stretch: 0.9 });
    run(r, { x: 0.4, y: r.sk.bone(r.names[1]).y0 - 0.1, sy: 0.9 }, { stretch: 1.2 }); run(r, { sx: -1 }); run(r, {}, null, { rot: 1, sx: 1.3, sy: 0.7 }); run(r, {}, null, { sx: 0 });
  }
  const REF = 0xd161771a;                                                      // 用 0456ee5 的核心跑出來的值
  check(`兩節摺痕 ${rigs.length} 組網格 × ${poses / rigs.length} 個姿勢：輸出的雜湊跟 0456ee5 一樣（${REF.toString(16)}）`, h === REF, `這裡 ${h.toString(16)}`);
});

console.log('== 13-2. 平滑式的預設＝保證不翻面的 fold；上限＝每個關節的安全彎角 ==');
sec('13-2', () => {
  const C = capeS(4), L = legS();
  // 修之前：預設是 inner:'tuck'、上限 170°
  check("平滑式不寫 inner：用的是 inner:'fold'、safe 開著", C.mesh.inner === 'fold' && C.mesh.safe === true && L.mesh.inner === 'fold' && L.mesh.safe === true, `披風 inner ${C.mesh.inner}／safe ${C.mesh.safe}`);
  const cl = C.names.slice(1).map((n) => lim(C, n) / DEG), ll = lim(L, 'kneeN') / DEG;
  check('上限：主角披風 4 節每個關節 22.78°（±0.05°）、主角的腿 58.26°（±0.05°）；mesh.safeBend 跟 sk.bendLimit 一樣', cl.every((v, i) => Math.abs(v - 22.78) < 0.05 && Math.abs(v - C.mesh.safeBend[i] / DEG) < 1e-9) && Math.abs(ll - 58.26) < 0.05,
    `披風 ${cl.map((v) => v.toFixed(2)).join('／')}°、腿 ${ll.toFixed(2)}°`);
  const Cl = capeS(4, { ramp: 'linear' }), Ll = legS({ ramp: 'linear' });
  check("ramp:'linear'：披風 31.04°、腿 75.77°（±0.05°）", Cl.names.slice(1).every((n) => Math.abs(lim(Cl, n) / DEG - 31.04) < 0.05) && Math.abs(lim(Ll, 'kneeN') / DEG - 75.77) < 0.05, `披風 ${(lim(Cl, 'cape1') / DEG).toFixed(2)}°、腿 ${(lim(Ll, 'kneeN') / DEG).toFixed(2)}°`);
  const G = capeS(4, GAME), Gl = capeS(4, { ...GAME, ramp: 'linear' });
  check("遊戲的叫法（inner:'fold'、maxBend 30°）：不加 ramp 停在 22.78°；加 ramp:'linear' 剛好 30°", Math.abs(lim(G, 'cape1') / DEG - 22.78) < 0.05 && Math.abs(lim(Gl, 'cape1') / DEG - 30) < 1e-9, `${(lim(G, 'cape1') / DEG).toFixed(2)}°、${(lim(Gl, 'cape1') / DEG).toFixed(2)}°`);
  // 安全彎角的意思：只轉那個關節到上限，最扁的三角形剩 2%；用不夾不檢查的版本多轉 0.5° 就低於 2%
  const U = capeS(4, { safe: false, maxBend: Infinity }), sb = C.mesh.safeBend[0];
  const at = flipInfo(skinNew(C, (s) => s.set('cape1', { rot: sb })), C.mesh).worst, at2 = flipInfo(skinNew(C, (s) => s.set('cape1', { rot: -sb })), C.mesh).worst;
  const over = Math.min(flipInfo(skinNew(U, (s) => s.set('cape1', { rot: sb + 0.5 * DEG })), U.mesh).worst, flipInfo(skinNew(U, (s) => s.set('cape1', { rot: -sb - 0.5 * DEG })), U.mesh).worst);
  check('安全彎角：停在上限時最扁的三角形 ≥ 2%（兩個方向其中一個剛好 2%）；多轉 0.5° 就低於 2%', Math.min(at, at2) >= 0.0199 && Math.min(at, at2) < 0.0205 && over < 0.02, `上限 ${at.toFixed(4)}／${at2.toFixed(4)}、多 0.5° ${over.toFixed(4)}`);
});

console.log('== 13-3. 保證範圍內不翻面：每個關節 ±上限，同向反向任意組合（固定種子） ==');
sec('13-3', () => {
  // 修之前：遊戲的叫法 ±30° 亂數 1500 組有 777 組翻面（最差 −0.29）
  const list = [['披風 4 節 遊戲的叫法', () => capeS(4, GAME), 30], ["披風 4 節 遊戲的叫法＋ramp:'linear'", () => capeS(4, { ...GAME, ramp: 'linear' }), 30], ['披風 3 節 預設', () => capeS(3), 60], ['披風 5 節 預設', () => capeS(5), 60],
    ["披風 5 節 ramp:'linear'", () => capeS(5, { ramp: 'linear' }), 60], ['腿 預設', () => legS(), 170], ["腿 ramp:'linear'", () => legS({ ramp: 'linear' }), 170],
    ['寬 400px 每節 100px 的 4 節鏈', () => softRig(4, { W: 400 }), 90], ['窄 60px 的 3 節鏈', () => softRig(3, { W: 60 }), 170], ['零件斜 20° 的 4 節鏈', () => softRig(4, { tilt: 20 * DEG }), 90], ['零件斜 −35° 的 3 節鏈、整組轉 1 弧度', () => softRig(3, { tilt: -35 * DEG, rot: 1, at: [5, -3] }), 90]];
  let total = 0;
  for (const [nm, mk, ask] of list) {
    const rig = mk(), J = rig.names.slice(1), R = rng(13300 + total), L = J.map((n) => lim(rig, n) / DEG);
    let worst = Infinity, flips = 0, sets = 0, wd = '', nan = 0, thrown = '';
    const one = (a) => { let out; try { out = skinNew(rig, (s) => J.forEach((n, i) => s.set(n, { rot: a[i] * DEG }))); } catch (e) { thrown = thrown || String(e.message).slice(0, 80); return; } const f = flipInfo(out, rig.mesh); sets++; if (!finiteAll(out, out.length)) nan++; if (f.c) flips++; if (f.worst < worst) { worst = f.worst; wd = a.map((v) => v.toFixed(1)).join(','); } };
    // 邊界格：每個關節在 ±上限、±要求的角度（會被夾住）的所有正負組合；再加亂數
    for (let m = 0; m < 1 << J.length; m++) { one(J.map((_, i) => ((m >> i) & 1 ? 1 : -1) * L[i])); one(J.map((_, i) => ((m >> i) & 1 ? 1 : -1) * ask)); }
    for (let k = 0; k < 1500; k++) one(J.map(() => (R() * 2 - 1) * ask));
    total += sets;
    check(`${nm}（上限 ${L.map((v) => v.toFixed(1)).join('／')}°；要求 ±${ask}°）：${sets} 組沒有翻面、沒有 NaN、不丟錯，最扁的三角形 ≥ 1.9%`, flips === 0 && nan === 0 && !thrown && worst >= 0.019, `最差面積比 ${worst.toFixed(4)}（[${wd}]°）${flips ? '、翻面 ' + flips + ' 組' : ''}${thrown ? '、丟錯：' + thrown : ''}`);
  }
  console.log(`     共 ${total} 組姿勢`);
});

console.log('== 13-4. 角度連續：整個範圍每 0.05° 掃一遍（含上限那一格），每一步移動 ≤ 1.5×Δφ×網格對角線 ==');
sec('13-4', () => {
  // 修之前：平滑式預設披風 [0, d, d, d] 在 41.00°→41.05° 跳 5.26 單位；腿在 −86.15° 每 0.001° 跳 0.166 單位
  const step = 0.05;
  const sweep = (rig, pose, a0, a1, st = step) => { let prev = null, mx = 0, at = 0; for (let d = a0; d <= a1 + 1e-9; d += st) { const out = skinNew(rig, (s) => pose(s, d)); if (prev) { const m = maxDiff(prev, out, rig.mesh.n); if (m > mx) { mx = m; at = d; } } prev = out; } return { mx, at }; };
  {
    const C = capeS(4), bound = 1.5 * step * DEG * diag(C.mesh) * 3;   // 三個關節一起轉
    const r = sweep(C, (s, d) => { s.set('cape1', { rot: d * DEG }); s.set('cape2', { rot: d * DEG }); s.set('cape3', { rot: d * DEG }); }, -50, 50);
    check(`披風 4 節預設 [0, d, d, d]，d＝−50°→50°（超過上限的部分停住）：每 ${step}° 最大移動 ≤ ${bound.toFixed(4)}`, r.mx <= bound, `最大 ${r.mx.toFixed(4)}（${r.at.toFixed(2)}°）`);
  }
  {
    const L = legS(), bound = 1.5 * 0.01 * DEG * diag(L.mesh);
    const r = sweep(L, (s, d) => s.set('kneeN', { rot: d * DEG }), -170, 170, 0.01), r2 = sweep(L, (s, d) => s.set('kneeN', { rot: d * DEG }), -86.2, -86.1, 0.001);
    check(`腿預設 −170°→170° 每 0.01°：最大移動 ≤ ${bound.toFixed(5)}；−86.2°→−86.1° 每 0.001° ≤ ${(bound / 10).toFixed(6)}`, r.mx <= bound && r2.mx <= bound / 10, `每 0.01° 最大 ${r.mx.toFixed(5)}（${r.at.toFixed(2)}°）、每 0.001° 最大 ${r2.mx.toFixed(6)}`);
  }
  for (const [nm, mk] of [["披風 4 節 遊戲的叫法＋ramp:'linear'", () => capeS(4, { ...GAME, ramp: 'linear' })], ['披風 5 節預設', () => capeS(5)], ['零件斜 20° 的 4 節鏈', () => softRig(4, { tilt: 20 * DEG })]]) {
    const rig = mk(), J = rig.names.slice(1), bound = 1.5 * step * DEG * diag(rig.mesh), R = rng(13400);
    let mx = 0, at = '';
    for (let j = 0; j < J.length; j++) for (let v = 0; v < 4; v++) {
      const L = lim(rig, J[j]) / DEG, others = J.map((n) => (v === 0 ? 1 : v === 1 ? -1 : R() * 2 - 1) * lim(rig, n));
      const r = sweep(rig, (s, d) => J.forEach((n, i) => s.set(n, { rot: i === j ? d * DEG : others[i] })), -L - 1, L + 1);   // 從上限外 1° 掃到另一邊上限外 1°
      if (r.mx > mx) { mx = r.mx; at = `${J[j]} ${r.at.toFixed(2)}°`; }
    }
    check(`${nm}：每個關節從 −上限−1° 掃到 ＋上限＋1°（其他關節在上限或亂數）每 ${step}° 最大移動 ≤ ${bound.toFixed(4)}`, mx <= bound, `最大 ${mx.toFixed(4)}（${at}）`);
  }
  {
    const C = capeS(4, GAME), L = lim(C, 'cape2');
    const a = skinNew(C, (s) => s.set('cape2', { rot: L })), b = skinNew(C, (s) => s.set('cape2', { rot: L + 0.3 })), c = skinNew(C, (s) => s.set('cape2', { rot: L - 1e-7 }));
    check('上限那一格：超過上限的輸出＝剛好在上限的輸出；差 1e−7 弧度的輸出差不到 1e−5', maxDiff(a, b, C.mesh.n) === 0 && maxDiff(a, c, C.mesh.n) < 1e-5, `超過 ${maxDiff(a, b, C.mesh.n)}、差一點 ${maxDiff(a, c, C.mesh.n).toExponential(2)}`);
  }
});

console.log('== 13-5. 擺放不變：整組換位置、轉、等比放大縮小、零件斜放，輸出只差那個擺放（固定種子） ==');
sec('13-5', () => {
  // 修之前：平滑式預設「開始收內側」的角度跟根的位置有關（根在 (0,0) 是 57.85°、(0,0.001) 是 83.15°）；3 節以上的摺痕 tuck 斜放後差 0.36 倍
  const PL = [{ at: [0, 0.001] }, { at: [0, 0.5] }, { at: [0, 9.98] }, { at: [37.25, -120.5] }, { at: [3, 4], rot: 0.3 }, { at: [-2, 7], rot: -1.2 }, { at: [1, 1], rot: 2.9 }, { at: [0, 5], sc: 2 }, { at: [10, 5], sc: 0.37, rot: 0.8 }, { at: [150, -90], rot: 1.1, sc: 1.7 }];
  const FAR = [{ at: [1000.3, 2000.7] }, { at: [20000.3, -5000.7], rot: 0.4 }];
  const cmp = (N, o, places, ask) => {
    const ref = softRig(N, o), J = ref.names.slice(1);
    let worst = 0, wd = '', sets = 0;
    for (const pl of places) {
      const rig = softRig(N, { ...o, ...pl }), sc = pl.sc ?? 1, c = Math.cos(pl.rot ?? 0), s = Math.sin(pl.rot ?? 0), R = rng(13500 + N);
      for (let it = 0; it < 120; it++) {
        const a = J.map((n, j) => { const L = Math.min(ask, lim(ref, n) / DEG); return it < 8 ? ((it >> j) & 1 ? L : -L) : (R() * 2 - 1) * L; });
        const pose = (sk) => J.forEach((n, j) => sk.set(n, { rot: a[j] * DEG }));
        const o0 = skinNew(ref, pose), o1 = skinNew(rig, pose); sets++;
        let far = 0; for (let i = 0; i < o1.length; i++) far = Math.max(far, Math.abs(o1[i]));
        for (let i = 0; i < ref.mesh.n; i++) { const ex = pl.at[0] + sc * (c * o0[i * 2] - s * o0[i * 2 + 1]), ey = pl.at[1] + sc * (s * o0[i * 2] + c * o0[i * 2 + 1]), d = Math.hypot(o1[i * 2] - ex, o1[i * 2 + 1] - ey) / (far + sc); if (d > worst) { worst = d; wd = `放在 (${pl.at}) 轉 ${pl.rot ?? 0} 放大 ${sc}、姿勢 [${a.map((v) => v.toFixed(1))}]°`; } }
      }
    }
    return { worst, wd, sets };
  };
  let total = 0;
  for (const [nm, N, o, places, ask] of [
    ['平滑預設 2 節', 2, {}, PL.concat(FAR), 170], ['平滑預設 3 節', 3, {}, PL.concat(FAR), 170], ['平滑預設 4 節', 4, {}, PL.concat(FAR), 170], ["平滑 ramp:'linear' 5 節", 5, { w: { ramp: 'linear' } }, PL.concat(FAR), 170],
    ['平滑預設 4 節、零件斜 20°', 4, { tilt: 20 * DEG }, PL.concat(FAR), 170], ['平滑預設 3 節、零件斜 −35°', 3, { tilt: -35 * DEG }, PL, 170],
    ['摺痕 tuck 2 節', 2, { style: 'crease', W: 60 }, PL, 170], ['摺痕 tuck 3 節', 3, { style: 'crease', W: 60 }, PL, 170], ['摺痕 tuck 4 節', 4, { style: 'crease', W: 60 }, PL, 170], ['摺痕 fold 4 節', 4, { style: 'crease', W: 60, w: { inner: 'fold' } }, PL, 170],
    ['摺痕 tuck 2 節、零件斜 20°', 2, { style: 'crease', W: 60, tilt: 20 * DEG }, PL, 170], ['摺痕 tuck 3 節、零件斜 −30°', 3, { style: 'crease', W: 60, tilt: -30 * DEG }, PL, 170]]) {
    const r = cmp(N, o, places, ask); total += r.sets;
    check(`${nm}：${places.length} 種擺放 × 120 個姿勢，差 ≤ 2e−6×(座標大小＋放大倍數)`, r.worst <= 2e-6, `最大 ${r.worst.toExponential(2)}${r.worst > 2e-6 ? '（' + r.wd + '）' : ''}`);
  }
  console.log(`     共 ${total} 組`);
});

console.log('== 13-6. 保證式的輸出＝不夾不檢查的 fold（上限以內）；每格的檢查是精確的 ==');
sec('13-6', () => {
  let e = 0, sets = 0;
  for (const [mkA, mkB] of [[() => capeS(4), () => capeS(4, { safe: false })], [() => capeS(5, { ramp: 'linear' }), () => capeS(5, { ramp: 'linear', safe: false })], [() => legS(), () => legS({ safe: false })],
    [() => softRig(4, { tilt: 20 * DEG, rot: 0.6, at: [2, 3], sc: 1.4 }), () => softRig(4, { tilt: 20 * DEG, rot: 0.6, at: [2, 3], sc: 1.4, w: { safe: false } })]]) {
    const A = mkA(), B = mkB(), J = A.names.slice(1), R = rng(13600 + sets);
    for (let k = 0; k < 400; k++) { const a = J.map((n) => (R() * 2 - 1) * lim(A, n)), root = { rot: R() * 6, sx: 0.5 + R(), sy: (R() < 0.3 ? -1 : 1) * (0.5 + R()) }; const pose = (s) => { s.set(A.names[0], root); J.forEach((n, i) => s.set(n, { rot: a[i] })); }; e = Math.max(e, maxDiff(skinNew(A, pose), skinNew(B, pose), A.mesh.n)); sets++; }
  }
  check(`保證式 vs safe:false（${sets} 組，含第一根骨頭亂轉、不等比、鏡像）：輸出差 ≤ 2e−5`, e <= 2e-5, `最大 ${e.toExponential(2)}`);
  // 範圍外但照算的輸入（鏈上骨頭的 stretch、sx／sy、位置偏移）：每一組不是丟錯就是真的沒有翻面。修之前：悄悄翻面（腿 sx 0.7 sy 0.7 在 59.5° −0.037；遊戲的叫法加偏移 −0.13）
  let ok = 0, thrownN = 0, silent = 0, loose = 0, worstOk = Infinity, dirty = 0;
  for (const [mk, mkU] of [[() => legS(), () => legS({ safe: false })], [() => capeS(4, { ...GAME, ramp: 'linear' }), () => capeS(4, { ...GAME, ramp: 'linear', safe: false })], [() => softRig(3, { W: 160, tilt: 15 * DEG }), () => softRig(3, { W: 160, tilt: 15 * DEG, w: { safe: false } })]]) {
    const A = mk(), U = mkU(), R = rng(13650 + ok + thrownN), out = new Float32Array(A.mesh.n * 2);
    for (let k = 0; k < 1500; k++) {
      const P = A.names.map((n, i) => ({ rot: i ? (R() * 2 - 1) * lim(A, n) : R(), stretch: 0.8 + R() * 0.5, sx: i ? 0.7 + R() * 0.6 : 1, sy: i ? 0.7 + R() * 0.6 : 1, dx: i && R() < 0.5 ? (R() - 0.5) * 0.6 : 0, dy: i && R() < 0.5 ? (R() - 0.5) * 0.3 : 0 }));
      const pose = (rig) => { rig.sk.reset(); A.names.forEach((n, i) => { const b = rig.sk.bone(n); rig.sk.set(n, { rot: P[i].rot, stretch: P[i].stretch, sx: P[i].sx, sy: P[i].sy, x: b.x0 + P[i].dx, y: b.y0 + P[i].dy }); }); rig.sk.update(); };
      pose(A); pose(U); out.fill(123.5);
      const truth = flipInfo(skin(U.mesh, U.sk, new Float32Array(U.mesh.n * 2)), U.mesh).worst;     // 不檢查的版本算出來的真實最差面積比
      let threw = false; try { skin(A.mesh, A.sk, out); } catch (err) { threw = true; }
      if (threw) { thrownN++; for (let i = 0; i < out.length; i++) if (out[i] !== 123.5) { dirty++; break; } if (truth > 0.03) loose++; }
      else { ok++; const w = flipInfo(out, A.mesh).worst; worstOk = Math.min(worstOk, w); if (w < 0.0009) silent++; }
    }
  }
  check(`平滑保證式加上鏈上骨頭的 stretch／sx／sy／位置偏移（亂數 4500 組）：照算的 ${ok} 組最扁 ≥ 0.09%（沒有翻面），其他 ${thrownN} 組丟錯`, silent === 0 && ok > 500 && thrownN > 50, `照算的最差面積比 ${worstOk.toFixed(4)}、悄悄翻面 ${silent} 組`);
  check('丟錯的時候 out 完全沒被寫；丟錯的都是真的快翻了（不檢查的版本最差面積比 ≤ 3%）', dirty === 0 && loose === 0, `out 被動過 ${dirty} 組、其實還很安全卻丟錯 ${loose} 組`);
});

console.log('== 13-7. 範圍外的輸入：丟錯，不悄悄算壞（修之前這些都照算、會翻面或跳） ==');
sec('13-7', () => {
  const T = (name, fn, re) => { const m = thr(fn); check(`丟錯：${name}`, re.test(m), m ? m.slice(0, 70) : '沒有丟錯'); };
  const tiltLeg = (inner, style = 'crease') => softRig(2, { style, W: 120, tilt: 20 * DEG, w: { inner } });
  // 零件斜放＋縮放（修之前：摺痕 tuck 小腿 sx 0.9 在 0.01° 面積比 −1.17、0→0.01° 跳 11.8 單位）
  T('摺痕 tuck、零件斜 20°、下一節 sx 0.9', () => skinNew(tiltLeg('tuck'), (s) => s.set('c1', { rot: 0.01 * DEG, sx: 0.9 })), /本地軸不平行/);
  T('摺痕 tuck、零件斜 20°、下一節 sy 0.9', () => skinNew(tiltLeg('tuck'), (s) => s.set('c1', { rot: 0.5, sy: 0.9 })), /本地軸不平行/);
  T('摺痕 tuck、零件斜 20°、下一節 stretch 0.9', () => skinNew(tiltLeg('tuck'), (s) => s.set('c1', { rot: 0.5, stretch: 0.9 })), /本地軸不平行/);
  T('摺痕 tuck、零件斜 20°、上一節 stretch 1.2', () => skinNew(tiltLeg('tuck'), (s) => { s.set('c0', { stretch: 1.2 }); s.set('c1', { rot: 0.01 * DEG }); }), /本地軸不平行/);
  T("平滑 inner:'tuck'（試驗性）、零件斜 20°、下一節 sx 0.9", () => skinNew(softRig(2, { W: 120, tilt: 20 * DEG, w: { inner: 'tuck' } }), (s) => s.set('c1', { rot: 0.01 * DEG, sx: 0.9 })), /本地軸不平行/);
  { // 同樣的輸入，摺痕 fold、平滑預設照算：過 0° 不跳、不翻
    const F = tiltLeg('fold'), S = softRig(2, { W: 120, tilt: 20 * DEG });
    const f0 = skinNew(F, (s) => s.set('c1', { sx: 0.9 })), f1 = skinNew(F, (s) => s.set('c1', { rot: 0.01 * DEG, sx: 0.9 })), s0 = skinNew(S, (s) => s.set('c1', { sx: 0.9 })), s1 = skinNew(S, (s) => s.set('c1', { rot: 0.01 * DEG, sx: 0.9 }));
    check('零件斜 20°、下一節 sx 0.9：摺痕 fold、平滑預設照算，0→0.01° 不跳、不翻面', maxDiff(f0, f1, F.mesh.n) < 0.01 && maxDiff(s0, s1, S.mesh.n) < 0.01 && flipInfo(f1, F.mesh).c === 0 && flipInfo(s1, S.mesh).c === 0, `fold 移動 ${maxDiff(f0, f1, F.mesh.n).toFixed(5)}、平滑 ${maxDiff(s0, s1, S.mesh.n).toFixed(5)}`);
    const A = tiltLeg('tuck'); let fl = 0; for (let d = -170; d <= 170; d += 2.5) fl += flipInfo(skinNew(A, (s) => s.set('c1', { rot: d * DEG })), A.mesh).c;
    check('零件斜 20°、只轉：摺痕 tuck 照算，−170°～170° 不翻面', fl === 0, `翻面 ${fl} 個`);
  }
  // 兩軸都反（修之前：摺痕 −14.5、平滑 −2.85）
  T('摺痕 tuck、下一節 sx −1、sy −0.7', () => skinNew(legS({}, {}, 'crease'), (s) => s.set('kneeN', { rot: 0.3, sx: -1, sy: -0.7 })), /正負都跟靜止時相反/);
  T('摺痕 fold、下一節 sx −1、sy −1', () => skinNew(legS({ inner: 'fold' }, {}, 'crease'), (s) => s.set('kneeN', { sx: -1, sy: -1 })), /正負都跟靜止時相反/);
  T('平滑預設、下一節 sx −1、sy −0.7', () => skinNew(legS(), (s) => s.set('kneeN', { rot: 0.3, sx: -1, sy: -0.7 })), /正負都跟靜止時相反/);
  T('平滑預設、下一節單軸鏡像（sx −1）', () => skinNew(legS(), (s) => s.set('kneeN', { rot: 0.3, sx: -1 })), /鏡像/);
  // 3 節以上的摺痕鏈改子骨頭的位置（修之前：4 節鏈 c2 偏移 149° 時 −0.92）
  for (const [b, dx, dy] of [['c1', 0.73, 0], ['c2', -0.73, 0.21], ['c3', 0.73, 0]]) T(`4 節摺痕鏈 ${b} 的本地位置偏移 (${dx}, ${dy})`, () => { const r = softRig(4, { style: 'crease', W: 100 }); skinNew(r, (s) => s.set(b, { x: dx, y: r.sk.bone(b).y0 + dy, rot: 1 })); }, /不支援改子骨頭的本地位置/);
  // 摺痕 tuck：位置＋sx（修之前：亂數 3000 組有 11 組翻面，最差 −0.011）
  T('兩節摺痕 tuck、下一節位置偏移＋sx 0.8', () => { const r = legS({}, {}, 'crease'); skinNew(r, (s) => s.set('kneeN', { x: 0.3, sx: 0.8, rot: 1 })); }, /本地位置和 sx/);
  // 不是 gridForPart 切的網格（修之前：4 節摺痕鏈拿掉 rowS、斜 20° −0.24）
  const strip = (m, keys) => { for (const k of keys) delete m[k]; return m; };
  const rawChain = (N, style, del, w = {}) => { const bones = [{ name: 'a0', parent: null, x: 0, y: 0, rot: 0.35 }]; for (let i = 1; i < N; i++) bones.push({ name: 'a' + i, parent: 'a' + (i - 1), x: 0, y: -6 }); const sk = makeSkeleton({ bones }); const m = strip(gridForPart({ r: [100, 100, 100, 120 * N], p: [150, 100], k: 0.05, rot: 0.35 }, { joints: Array.from({ length: N - 1 }, (_, i) => 220 + 120 * i), style, at: [0, 0] }), del); return awS(m, bones.map((b) => b.name), { sk, style, ...w }); };
  T('4 節摺痕鏈、網格的 rowS 被拿掉', () => rawChain(4, 'crease', ['rowS']), /gridForPart 切的網格/);
  T('3 節平滑鏈、網格的 colP 被拿掉', () => rawChain(3, 'smooth', ['colP']), /gridForPart 切的網格/);
  T('兩節摺痕 tuck、網格的 axis 被拿掉', () => rawChain(2, 'crease', ['axis']), /gridForPart 切的網格/);
  T('兩節平滑預設、網格的 rest 被改過', () => { const sk = makeSkeleton({ bones: [{ name: 'a0', parent: null, x: 0, y: 0 }, { name: 'a1', parent: 'a0', x: 0, y: -6 }] }); const m = gridForPart({ r: [100, 100, 100, 240], p: [150, 100], k: 0.05 }, { joints: [220], style: 'smooth', at: [0, 0] }); m.rest[7] += 0.01; awS(m, ['a0', 'a1'], { sk, style: 'smooth' }); }, /gridForPart 切的網格/);
  check("不是 gridForPart 的網格：兩節摺痕 inner:'fold'、兩節平滑 safe:false 照樣可以用", thr(() => rawChain(2, 'crease', ['rowS', 'colP'], { inner: 'fold' })) === '' && thr(() => rawChain(2, 'smooth', ['rowS', 'colP'], { safe: false })) === '');
  // 關節那一列沒對準骨頭（修之前：差 0.001px 護欄列就不是純的，加縮放翻面 −0.15；差 12px 170° 時 −0.69）
  const offLeg = (dpx, w = {}) => { const sk = makeSkeleton({ bones: [{ name: 'a', parent: null, x: 0, y: 0 }, { name: 'b', parent: 'a', x: 0, y: -KNEE_U }] }); return awS(gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG + dpx], at: [0, 0] }), ['a', 'b'], { sk, ...w }); };
  T('摺痕：關節那一列離骨頭的關節 0.001px', () => offLeg(0.001), /沒有一列剛好落在/);
  T('摺痕：關節那一列離骨頭的關節 12px', () => offLeg(12), /沒有一列剛好落在/);
  T('摺痕：autoWeights 的 guard 跟切網格時不一樣（3px vs 6px）', () => offLeg(0, { guard: 3 * LEG.k }), /護欄/);
  // 骨頭靜止時是斜的、零件是直的：關節那一列要照「關節沿零件直向離軸多遠」算。照骨頭長度算（修之前 170° 時 −0.39）→ 丟錯；算對了就照算（只轉不翻面）
  const bentLeg = (x, y) => { const sk = makeSkeleton({ bones: [{ name: 'a', parent: null, x: 0, y: 0 }, { name: 'b', parent: 'a', x, y }] }); return { sk, mesh: awS(gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], at: [0, 0] }), ['a', 'b'], { sk }), names: ['a', 'b'] }; };
  T('摺痕：骨頭靜止時斜 30°、關節那一列照骨頭長度算（沒對到）', () => bentLeg(KNEE_U * Math.sin(30 * DEG), -KNEE_U * Math.cos(30 * DEG)), /沒有一列剛好落在/);
  { const r = bentLeg(1.5, -KNEE_U); let fl = 0; for (let d = -170; d <= 170; d += 1) fl += flipInfo(skinNew(r, (s) => s.set('b', { rot: d * DEG })), r.mesh).c;
    check('摺痕：骨頭靜止時是斜的（關節橫向離軸 1.5 單位）、關節那一列對準：照算，只轉 −170°～170° 不翻面', fl === 0, `翻面 ${fl} 個`); }
  // 離原點太遠（修之前：腿放在 (1000.3, 2000.7) 加縮放翻面 −0.145）
  const farLeg = (at, style) => { const sk = makeSkeleton({ bones: [{ name: 'a', parent: null, x: at[0], y: at[1] }, { name: 'b', parent: 'a', x: 0, y: -KNEE_U }] }); return { sk, mesh: awS(gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], style, at }), ['a', 'b'], { sk, style }), names: ['a', 'b'] }; };
  T('摺痕：腿放在 (1000.3, 2000.7)', () => farLeg([1000.3, 2000.7], 'crease'), /離原點太遠/);
  // 容許範圍內：內側收成零面積的三角形只剩 Float32 輸出的捨入（座標 200 單位時一格 1.5e−5，三角形 0.3 單位寬 → 面積比抖 ±0.001 以內），沒有真的翻面
  { const r = farLeg([200.3, 20.7], 'crease'), R = rng(13700); let worst = Infinity; for (let k = 0; k < 800; k++) worst = Math.min(worst, flipInfo(skinNew(r, (s) => { s.set('a', { stretch: 0.85 + R() * 0.45 }); s.set('b', { rot: (R() * 2 - 1) * 170 * DEG, sx: 0.7 + R() * 0.6, sy: 0.7 + R() * 0.6 }); }), r.mesh).worst);
    check('摺痕：腿放在 (200.3, 20.7)（容許範圍內）加 stretch／sx／sy 亂數 800 組：最差面積比 ≥ −0.002（只剩輸出的捨入）', worst >= -0.002, `最差 ${worst.toFixed(5)}`); }
  check('平滑預設：腿放在 (20000.3, 5000.7) 照樣可以（權重用 Float64 的列位置算）', thr(() => skinNew(farLeg([20000.3, 5000.7], 'smooth'), (s) => s.set('b', { rot: 0.5 }))) === '');
  // 帶子疊在一起
  T('平滑預設：帶子疊在一起（band 300px、關掉 clampBand）', () => capeS(4, { band: 300 * CK, clampBand: false }), /帶子疊在一起/);
  check('帶子疊在一起＋safe:false 照樣可以（不保證）', thr(() => capeS(4, { band: 300 * CK, clampBand: false, safe: false })) === '');
  // 參數型別（修之前：band NaN 切出 0 個三角形不報錯、band −5／guard '6'／maxBend '1'／stride 1／offset −2 都照收）
  const G0 = (o) => gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], at: HIP, ...o });
  T('gridForPart band NaN', () => G0({ style: 'smooth', band: NaN }), /band/); T('gridForPart band −5', () => G0({ style: 'smooth', band: -5 }), /band/);
  T("gridForPart guard '6'", () => G0({ guard: '6' }), /guard.*字串/); T('gridForPart guard NaN', () => G0({ guard: NaN }), /guard/);
  T("gridForPart cols '3'（訊息寫出是字串）", () => G0({ cols: '3' }), /字串/); T('gridForPart joints 不是陣列', () => gridForPart(LEG, { joints: KNEE_IMG }), /joints 要是陣列/);
  T('gridForPart 關節的 style 打錯字', () => gridForPart(LEG, { joints: [{ y: KNEE_IMG, style: 'smoth' }] }), /style/); T('gridForPart 關節的 band 是負的', () => gridForPart(LEG, { joints: [{ y: KNEE_IMG, style: 'smooth', band: -1 }] }), /band/);
  const sk2 = () => makeSkeleton({ bones: [{ name: 'legN', parent: null, x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: -KNEE_U }] });
  T("autoWeights maxBend '1'", () => awS(G0({}), ['legN', 'kneeN'], { sk: sk2(), maxBend: '1' }), /maxBend/); T('autoWeights maxBend NaN', () => awS(G0({}), ['legN', 'kneeN'], { sk: sk2(), maxBend: NaN }), /maxBend/);
  T('autoWeights ramp 打錯字', () => awS(G0({ style: 'smooth' }), ['legN', 'kneeN'], { sk: sk2(), style: 'smooth', ramp: 'liner' }), /ramp/); T('autoWeights 的 mesh 不是網格', () => autoWeights({}, ['legN', 'kneeN'], { sk: sk2() }), /mesh/);
  { const L = legS({}, {}, 'crease'), o = new Float32Array(L.mesh.n * 3); L.sk.update();
    T('skin stride 1', () => skin(L.mesh, L.sk, o, 1), /stride/); T('skin stride 2.5', () => skin(L.mesh, L.sk, o, 2.5), /stride/); T('skin offset −2', () => skin(L.mesh, L.sk, o, 2, -2), /offset/);
    T('skin 的網格沒算過權重', () => skin(G0({}), L.sk, o), /還沒算過權重/); T('skin 的 sk 是 null', () => skin(L.mesh, null, o), /sk 不對/);
    T('skin 的 sk 是別的骨架（骨頭不夠）', () => skin(L.mesh, makeSkeleton({ bones: [{ name: 'x', parent: null }] }), o), /sk 不對/); }
});

console.log('== 13-8. 摺痕在寫明的範圍內不翻面（固定種子的亂數） ==');
sec('13-8', () => {
  const U = (R, a, b) => a + R() * (b - a);
  for (const [nm, N, W, tilt] of [['兩節', 2, 60, 0], ['兩節 寬 160px', 2, 160, 0], ['3 節', 3, 60, 0], ['4 節', 4, 60, 0], ['4 節 寬 160px', 4, 160, 0], ['3 節 整組轉 0.7 弧度', 3, 100, 0.7]]) {
    const rig = softRig(N, { style: 'crease', W, rot: tilt }), R = rng(13800 + N + W); let fl = 0, worst = Infinity;
    for (let k = 0; k < 800; k++) { const out = skinNew(rig, (s) => rig.names.forEach((n, j) => s.set(n, j ? { rot: U(R, -170, 170) * DEG, stretch: U(R, 0.85, 1.3), sx: U(R, 0.7, 1.3), sy: U(R, 0.7, 1.3) } : { stretch: U(R, 0.85, 1.3) }))); const f = flipInfo(out, rig.mesh); fl += f.c; worst = Math.min(worst, f.worst); }
    check(`摺痕 tuck ${nm}：每個關節 ±170°＋stretch 0.85～1.3＋sx／sy 0.7～1.3 亂數 800 組不翻面`, fl === 0, `翻面 ${fl} 個、最差面積比 ${worst.toFixed(5)}`);
  }
  { // 位置偏移（橫向 ±半寬的一半、縱向 ±護欄寬）＋上一節 stretch＋下一節 sy（沒有 sx）
    const rig = legS({}, {}, 'crease'), R = rng(13850), hw = 57 * LEG.k / 2, gd = 6 * LEG.k; let fl = 0, worst = Infinity;
    for (let k = 0; k < 1500; k++) { const out = skinNew(rig, (s) => { s.set('legN', { stretch: U(R, 0.85, 1.3) }); s.set('kneeN', { rot: U(R, -170, 170) * DEG, x: U(R, -hw, hw), y: -KNEE_U + U(R, -gd, gd), sy: U(R, 0.7, 1.3) }); }); const f = flipInfo(out, rig.mesh); fl += f.c; worst = Math.min(worst, f.worst); }
    check('兩節摺痕 tuck：位置偏移（橫向 ±半寬的一半、縱向 ±護欄寬）＋stretch＋sy 亂數 1500 組不翻面', fl === 0, `翻面 ${fl} 個、最差面積比 ${worst.toFixed(5)}`);
  }
});

console.log('== 13-9. 保證式的熱路徑不配置記憶體、每點的成本 ==');
sec('13-9', () => {
  let gc = globalThis.gc;
  if (typeof gc !== 'function') { v8.setFlagsFromString('--expose_gc'); gc = vm.runInNewContext('gc'); }
  const C = capeS(4, { ...GAME, ramp: 'linear' }), L = legS({}, {}, 'crease'), box = new Float32Array(4);
  const A = Float64Array.from({ length: 1024 }, (_, i) => Math.sin(i * 0.37) * 0.5);
  const cb = ['cape1', 'cape2', 'cape3'].map((n) => C.sk.bone(n)), kb = L.sk.bone('kneeN'), oc = new Float32Array(C.mesh.n * 2), ol = new Float32Array(L.mesh.n * 2);
  const fc = (i, sk) => { for (let b = 0; b < 3; b++) cb[b].rot = A[(i + b * 97) & 1023]; C.sk.update(); if (sk) skin(C.mesh, C.sk, oc, 2, 0, box); };
  const fl = (i, sk) => { kb.rot = A[i & 1023] * 4; L.sk.update(); if (sk) skin(L.mesh, L.sk, ol, 2, 0, box); };
  const run = (f, n, sk) => { for (let i = 0; i < n; i++) f(i, sk); };
  run(fc, 50000, true); run(fl, 50000, true); run(fc, 50000, false); run(fl, 50000, false);
  gc(); gc(); const h0 = process.memoryUsage().heapUsed; run(fc, 20000, true); const h1 = process.memoryUsage().heapUsed;
  check('保證式（skinRows）20000 格 heap 沒有長（< 64 KB）', h1 - h0 < 65536, `長了 ${((h1 - h0) / 1024).toFixed(1)} KB`);
  const best = (f, sk) => { let b = Infinity; for (let r = 0; r < 7; r++) { const t0 = process.hrtime.bigint(); run(f, 20000, sk); b = Math.min(b, Number(process.hrtime.bigint() - t0)); } return b; };
  let nc = 0, nl = 0;
  for (let attempt = 0; attempt < 4; attempt++) { nc = (best(fc, true) - best(fc, false)) / 20000 / C.mesh.n; nl = (best(fl, true) - best(fl, false)) / 20000 / L.mesh.n; if (nl > 0 && nc <= 2 * nl) break; }
  console.log(`     每點：平滑保證式（披風 ${C.mesh.n} 點、含每格的檢查）${nc.toFixed(1)} ns、摺痕 tuck（腿 ${L.mesh.n} 點）${nl.toFixed(1)} ns（${(nc / nl).toFixed(2)} 倍）`);
  check('平滑保證式每點的成本 ≤ 2×摺痕 tuck', nc <= 2 * nl, `${(nc / nl).toFixed(2)} 倍`);
  const box2 = new Float32Array(4), out = skinNew(C, (s) => { s.set('cape1', { rot: 0.4 }); s.set('cape3', { rot: -0.5 }); }); skin(C.mesh, C.sk, new Float32Array(C.mesh.n * 2), 2, 0, box2);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < C.mesh.n; i++) { x0 = Math.min(x0, out[i * 2]); x1 = Math.max(x1, out[i * 2]); y0 = Math.min(y0, out[i * 2 + 1]); y1 = Math.max(y1, out[i * 2 + 1]); }
  const o3 = new Float32Array(C.mesh.n * 3 + 1).fill(7); skin(C.mesh, C.sk, o3, 3, 1);
  let strideOk = true; for (let i = 0; i < C.mesh.n; i++) if (o3[1 + i * 3] !== out[i * 2] || o3[2 + i * 3] !== out[i * 2 + 1] || o3[i * 3] !== 7) strideOk = false;
  check('保證式的外框＝所有頂點的範圍；stride 3、offset 1 寫的位置對', Math.max(Math.abs(box2[0] - x0), Math.abs(box2[1] - y0), Math.abs(box2[2] - x1), Math.abs(box2[3] - y1)) < 1e-5 && strideOk);
});

console.log('== 13-10. 從底往上長的鏈：檔頭寫的繞法（圖上下顛倒交給核心、uv 換回來、畫的時候顛倒回來）照做一遍 ==');
sec('13-10', () => {
  // 圖：寬 200、高 400。花盆（根）在圖上 (100, 380)，往上長到 y＝20；三個關節在圖上 y＝290、200、110
  const H = 400, IMG = [200, H], R0 = [0, 0, 200, 400], P0 = [100, 380], JY = [290, 200, 110], k = 0.05, fy = (y) => H - y;
  const direct = thr(() => { const sk = makeSkeleton({ bones: [{ name: 'c0', parent: null, x: 0, y: 0 }, { name: 'c1', parent: 'c0', x: 0, y: 90 * k }] }); awS(gridForPart({ r: R0, p: P0, k }, { img: IMG, style: 'smooth', joints: [290], at: [0, 0] }), ['c0', 'c1'], { sk, style: 'smooth' }); });
  check('直接建往上長的鏈（子骨頭在根的上面）：autoWeights 丟錯（所以才需要繞法）', direct !== '', direct ? direct.slice(0, 60) : '沒有丟錯');
  const bones = [{ name: 'c0', parent: null, x: 0, y: 0 }]; let prev = P0[1];
  for (let i = 0; i < JY.length; i++) { bones.push({ name: 'c' + (i + 1), parent: 'c' + i, x: 0, y: -(prev - JY[i]) * k }); prev = JY[i]; }
  const sk = makeSkeleton({ bones });
  const mesh = gridForPart({ r: [R0[0], fy(R0[1] + R0[3]), R0[2], R0[3]], p: [P0[0], fy(P0[1])], k }, { img: IMG, style: 'smooth', joints: JY.map(fy), at: [0, 0] });
  for (let i = 0; i < mesh.n; i++) mesh.uv[i * 2 + 1] = 1 - mesh.uv[i * 2 + 1];
  awS(mesh, bones.map((b) => b.name), { sk, style: 'smooth' });
  // 靜止時：每個點在圖上的位置（uv×圖的大小）→ 正著擺的世界位置（x 往右、y 往上、花盆在原點）＝核心的輸出把 y 取負
  sk.update(); const rest = skin(mesh, sk, new Float32Array(mesh.n * 2)); let e = 0;
  for (let i = 0; i < mesh.n; i++) { const xi = mesh.uv[i * 2] * IMG[0], yi = mesh.uv[i * 2 + 1] * IMG[1]; e = Math.max(e, Math.hypot(rest[i * 2] - (xi - P0[0]) * k, -rest[i * 2 + 1] - (P0[1] - yi) * k)); }
  check('靜止時：y 取負之後，每個點都在它圖上那個位置該在的地方（花盆在原點、圖的上面在上面）', e < 1e-5, `最大差 ${e.toExponential(2)}`);
  // 彎：每個關節到上限，不翻面；顛倒回來之後頂端在花盆上面、rot 是正的往右倒
  const L = lim({ sk }, 'c1'), out = skinNew({ sk, mesh }, (s) => { for (let i = 1; i <= 3; i++) s.set('c' + i, { rot: lim({ sk }, 'c' + i) }); });
  let top = 0; for (let i = 1; i < mesh.n; i++) if (mesh.uv[i * 2 + 1] < mesh.uv[top * 2 + 1] || (mesh.uv[i * 2 + 1] === mesh.uv[top * 2 + 1] && Math.abs(mesh.uv[i * 2] - 0.5) < Math.abs(mesh.uv[top * 2] - 0.5))) top = i;
  const f = flipInfo(out, mesh);
  check(`彎到上限（每個關節 ${(L / DEG).toFixed(1)}°）：不翻面；y 取負之後圖最上面中間那一點在花盆上方、偏右（rot 正的＝往右倒）`, f.c === 0 && f.worst >= 0.019 && -out[top * 2 + 1] > 0 && out[top * 2] > 1, `最差面積比 ${f.worst.toFixed(4)}、頂端 (${out[top * 2].toFixed(2)}, ${(-out[top * 2 + 1]).toFixed(2)})`);
});

console.log('== 13-11. 核心檔：第一行、語法、雜湊 ==');
sec('13-11', () => {
  const raw = fs.readFileSync(CORE, 'utf8'), src = raw.replace(/\r\n/g, '\n');
  check('第一行是版本與來源的註解（skel2d v3.1 — 正本在 PaperRogue 的 src/skel2d.js，別處只抄不改）', /^\/\/ skel2d v\d+(\.\d+)? — 正本在 PaperRogue 的 src\/skel2d\.js，別處只抄不改/.test(src), src.slice(0, 60));
  // 拿掉註解和字串之後，不可以有比較新的語法（另一個專案的工具鏈比較舊）
  let code = '', i = 0;
  while (i < src.length) {
    const ch = src[i], nx = src[i + 1];
    if (ch === '/' && nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (ch === '/' && nx === '*') { i = src.indexOf('*/', i + 2); i = i < 0 ? src.length : i + 2; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { i++; while (i < src.length && src[i] !== ch) i += src[i] === '\\' ? 2 : 1; i++; code += '""'; continue; }
    code += ch; i++;
  }
  const bad = [['?.', /\?\.(?!\d)/g], ['??（含 ??=）', /\?\?/g], ['#私有欄位', /[^\w$]#[A-Za-z_$]/g], ['await', /\bawait\b/g], ['.at(', /\.at\s*\(/g], ['structuredClone', /\bstructuredClone\b/g], ['Object.hasOwn', /Object\s*\.\s*hasOwn\b/g], ['findLast', /\bfindLast(Index)?\b/g], ['||=', /\|\|=/g], ['&&=', /&&=/g]];
  const hits = bad.map(([nm, re]) => [nm, (code.match(re) || []).length]).filter(([, n]) => n > 0);
  check('核心檔沒有 ?.、??、#私有欄位、await、.at(、structuredClone、Object.hasOwn、findLast、||=、&&=、??=', hits.length === 0, hits.map(([nm, n]) => `${nm} ${n} 處`).join('、'));
  // 最後一項：旁邊有 skel2d.sha256（裡面是 64 個十六進位字）就比對；沒有就跳過。雜湊是把 CRLF 換成 LF 之後算的（檔案本來就是 LF 時跟 sha256sum 一樣）
  const sha = crypto.createHash('sha256').update(Buffer.from(src, 'utf8')).digest('hex'), f = path.join(HERE, 'skel2d.sha256');
  if (fs.existsSync(f)) { const want = ((fs.readFileSync(f, 'utf8').match(/[0-9a-fA-F]{64}/) || [''])[0]).toLowerCase(); check('核心檔的 sha256 跟旁邊的 skel2d.sha256 一樣（不一樣＝這份被改過，或正本更新了還沒抄過來）', want === sha, `這裡 ${sha}、skel2d.sha256 寫的 ${want || '（讀不到 64 個十六進位字）'}`); }
  else console.log('     略過雜湊比對：這支檢查旁邊沒有 skel2d.sha256（這份核心檔的 sha256＝' + sha + '）');
});

// ================= 14. 第三輪復驗之後（v3.1）：輸入檢查的洞 =================
// 每一項在 5398990（v3）的核心上會失敗（SKEL_CORE=舊版 跑得出來），修完會過。
const tryRun = (fn) => { try { return { r: fn() }; } catch (e) { return { e: String(e && e.message || e) }; } };
// 面積比（Float64 輸出）：現在的有號面積 ÷ (靜止面積 × 鏈第一根骨頭不含 stretch 的蒙皮矩陣行列式)；碰到鏡像對下一節點的三角形不算
function worstRatio(mesh, sk, out) {
  const W = sk.world, IB = sk.invBind, q = mesh.segB[0] * 6, st0 = sk.bones[mesh.segB[0]].stretch0;
  const a0 = W[q] * IB[q] + W[q + 2] * st0 * IB[q + 1], b0 = W[q + 1] * IB[q] + W[q + 3] * st0 * IB[q + 1], c0 = W[q] * IB[q + 2] + W[q + 2] * st0 * IB[q + 3], d0 = W[q + 1] * IB[q + 2] + W[q + 3] * st0 * IB[q + 3], det = a0 * d0 - b0 * c0;
  const r = mesh.rest, idx = mesh.index; let w = Infinity;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 2, b = idx[t + 1] * 2, c = idx[t + 2] * 2;
    const A0 = (r[b] - r[a]) * (r[c + 1] - r[a + 1]) - (r[c] - r[a]) * (r[b + 1] - r[a + 1]), A1 = (out[b] - out[a]) * (out[c + 1] - out[a + 1]) - (out[c] - out[a]) * (out[b + 1] - out[a + 1]);
    w = Math.min(w, A1 / (A0 * det));
  }
  return w;
}
function leg14(o = {}) {
  const k = o.k ?? 0.1, L = o.L ?? 5, style = o.style ?? 'crease';
  const sk = makeSkeleton({ bones: [{ name: 'hip', parent: null, x: 0, y: 0 }, { name: 'knee', parent: 'hip', x: 0, y: -L }] });
  const g = { joints: [o.jy ?? 792], cols: o.cols ?? 5, style }; if (o.pad != null) g.pad = o.pad;
  const mesh = gridForPart({ r: o.r ?? [412, 736, 200, 66], p: [512, 742], k }, g);
  autoWeights(mesh, ['hip', 'knee'], { sk, style, ...(o.w || {}) });
  return { sk, mesh };
}
// 擺一個姿勢跑 update＋skin（Float64）：丟錯回 { e }；沒丟錯回 { out }
function pose14(rig, set, after) {
  const { sk, mesh } = rig, out = new Float64Array(mesh.n * 2).fill(12345);
  sk.reset(); set(sk);
  const t = tryRun(() => { sk.update(); if (after) after(sk); skin(mesh, sk, out); return out; });
  return t.e ? { e: t.e, out, untouched: out.every((v) => v === 12345) } : { out };
}
const okOrThrow = (res, rig, tol) => res.e ? res.untouched : worstRatio(rig.mesh, rig.sk, res.out) >= -tol;
const tolOf = (mesh) => (mesh.creaseTol > 0 ? mesh.creaseTol : 0.004);

console.log('== 14-1. 洞 1：兩節摺痕的下一節有本地位置偏移時不會悄悄翻面（丟錯、或真的不翻） ==');
sec('14-1', () => {
  const cases = [['腿 k 0.1、cols 5、knee.x＝半寬的一半（5）、−120°', {}, -120, 5], ['同上 −140°', {}, -140, 5], ['同上 −150°', {}, -150, 5],
    ['cols 8、knee.x 2.5、−150°', { cols: 8 }, -150, 2.5],
    ['腿圖 120×217、pad 12、膝蓋在軸下 79.36px（k 0.078）、x＝半寬的一半、−170°', { r: [467, 735, 120, 217], k: 0.078, L: 79.36 * 0.078, jy: 742 + 79.36, cols: 3, pad: 12 }, -170, 57 * 0.078 / 2]];
  for (const [lab, o, deg, x] of cases) {
    const rig = leg14(o), res = pose14(rig, (sk) => sk.set('knee', { rot: deg * DEG, x }));
    check('洞 1：' + lab + '：丟錯（out 沒動）或最差面積比 ≥ −creaseTol', okOrThrow(res, rig, tolOf(rig.mesh)), res.e ? res.e.slice(8, 70) : '沒丟錯、最差面積比 ' + worstRatio(rig.mesh, rig.sk, res.out).toFixed(4));
  }
  // 亂數：各種寬度、比例、cols、護欄的兩節摺痕，下一節偏移（橫向 ±半寬的一半、縱向 ±護欄寬）＋sy、上一節 stretch 在量過的範圍裡，±170°
  const R = rng(14001); let n = 0, bad = 0, thrown = 0, worst = Infinity, ex = '';
  for (let ci = 0; ci < 40; ci++) {
    const lg = (a, b) => Math.exp(Math.log(a) + R() * (Math.log(b) - Math.log(a)));
    const w = lg(20, 400), segPx = lg(30, 200), k = lg(0.02, 1), cols = [undefined, 2, 3, 5, 8][(R() * 5) | 0], guard = R() < 0.5 ? undefined : lg(0.5, 12);
    const t = tryRun(() => { const sk = makeSkeleton({ bones: [{ name: 'hip', parent: null, x: 0, y: 0 }, { name: 'knee', parent: 'hip', x: 0, y: -segPx * k }] });
      const g = { joints: [300 + segPx], img: [2048, 4096] }; if (cols) g.cols = cols; if (guard) g.guard = guard;
      const mesh = gridForPart({ r: [1024 - w / 2, 300 - lg(2, 60), w, segPx + lg(30, 120)], p: [1024, 300], k }, g); autoWeights(mesh, ['hip', 'knee'], { sk }); return { sk, mesh }; });
    if (t.e) continue;
    const rig = t.r, half = w / 2 * k, gd = (guard == null ? 6 : Math.max(0.5, guard)) * k;
    for (let it = 0; it < 60; it++) {
      const res = pose14(rig, (sk) => { const B = sk.bone('knee'); B.rot = (R() * 2 - 1) * 170 * DEG; B.x = (R() * 2 - 1) * half / 2; B.y = B.y0 + (R() * 2 - 1) * gd; B.sy = 0.7 + R() * 0.6; sk.bone('hip').stretch = 0.85 + R() * 0.45; });
      n++;
      if (res.e) { thrown++; if (!res.untouched) bad++; continue; }
      const r = worstRatio(rig.mesh, rig.sk, res.out); worst = Math.min(worst, r);
      if (r < -tolOf(rig.mesh)) { bad++; if (!ex) ex = `w ${w.toFixed(0)}px k ${k.toFixed(3)} cols ${cols} 彎 ${(rig.sk.bone('knee').rot / DEG).toFixed(1)}° 面積比 ${r.toFixed(4)}`; }
    }
  }
  check(`洞 1 亂數：${n} 組有偏移的姿勢，沒有「沒丟錯但翻面超過 creaseTol」（丟錯 ${thrown} 組，丟錯時 out 都沒動）`, n > 1000 && bad === 0, bad ? `${bad} 組，例：${ex}` : `沒丟錯的最差 ${worst.toFixed(4)}`);
  // 常用路徑不變：沒有偏移、在量過範圍內的姿勢不走精確檢查（mesh.creaseTol 存在，表示算權重時準備好了）
  const L = legS({}, {}, 'crease');
  check('兩節摺痕 tuck 的網格有 creaseTol（精確檢查的門檻，≥ 1e−4）', L.mesh.creaseTol >= 1e-4, String(L.mesh.creaseTol));
});

console.log('== 14-2. 洞 2：姿勢值是 NaN、Infinity、字串、undefined 時，每種模式都在寫頂點前丟錯，訊息寫骨頭、欄位、值 ==');
sec('14-2', () => {
  const rigs = [['兩節摺痕 tuck', () => legS({}, {}, 'crease'), 'kneeN'], ['兩節摺痕 fold', () => legS({ inner: 'fold' }, {}, 'crease'), 'kneeN'], ['平滑保證式（腿）', () => legS({}, {}, 'smooth'), 'kneeN'],
    ['平滑保證式（披風 4 節）', () => capeS(4), 'cape2'], ['平滑 safe:false', () => legS({ safe: false, inner: 'fold' }, {}, 'smooth'), 'kneeN']];
  const vals = [NaN, Infinity, -Infinity, 'abc', '1.5', undefined, null, {}];
  let total = 0, okN = 0; const fails = [];
  for (const [lab, mk, child] of rigs) {
    const rig = mk(), bones = ['body', 'chest', 'legN', 'cape0', child].filter((b) => rig.sk.index(b) >= 0);
    for (const b of bones) for (const f of ['rot', 'x', 'y', 'sx', 'sy', 'stretch']) for (const v of vals) {
      const res = pose14(rig, (sk) => { sk.bone(b)[f] = v; });
      total++;
      const good = res.e && res.untouched && res.e.indexOf(b) >= 0 && res.e.indexOf(f) >= 0;
      if (good) okN++; else if (fails.length < 3) fails.push(`${lab} ${b}.${f}=${String(v)}：${res.e ? res.e.slice(8, 60) : '沒丟錯'}`);
    }
  }
  check(`洞 2：${total} 組（5 種模式 × 鏈上與祖先的骨頭 × 6 個欄位 × 8 種壞值）都丟錯、out 沒動、訊息裡有骨頭名和欄位名`, okN === total, fails.join('；'));
  const rig = legS({}, {}, 'crease'), r1 = pose14(rig, (sk) => { sk.bone('kneeN').maxBend = NaN; });
  check('洞 2：maxBend 是 NaN 也丟錯', !!r1.e && r1.untouched, r1.e ? r1.e.slice(8, 60) : '沒丟錯');
  const hard = makeSkeleton({ bones: [{ name: 'solo', parent: null, x: 0, y: 0 }] }), hm = gridForPart({ r: [0, 0, 64, 64], p: [32, 32], k: 0.1 }, {});
  autoWeights(hm, ['solo'], { sk: hard });
  const ho = new Float64Array(hm.n * 2).fill(7); hard.bone('solo').sx = NaN;
  const he = thr(() => { hard.update(); skin(hm, hard, ho); });
  check('洞 2：一根骨頭（硬的）sx NaN 也丟錯、out 沒動', he !== '' && ho.every((v) => v === 7), he ? he.slice(8, 60) : '沒丟錯');
});

console.log('== 14-3. 洞 2：改了骨頭沒有再 sk.update() 就 skin → 丟錯（不會拿新的值配舊的矩陣） ==');
sec('14-3', () => {
  for (const [lab, mk, child] of [['兩節摺痕 tuck', () => legS({}, {}, 'crease'), 'kneeN'], ['平滑保證式', () => legS({}, {}, 'smooth'), 'kneeN']]) {
    const rig = mk();
    const r1 = pose14(rig, () => {}, (sk) => { sk.bone(child).rot = NaN; });
    check(`${lab}：update 之後把 ${child}.rot 改成 NaN 再 skin → 丟錯、out 沒動`, !!r1.e && r1.untouched, r1.e ? r1.e.slice(8, 60) : '沒丟錯');
    const r2 = pose14(rig, () => {}, (sk) => { sk.bone(child).rot = 1.0; });
    check(`${lab}：update 之後改 ${child}.rot（有限的數字）再 skin → 丟錯（要先 update）`, !!r2.e && r2.untouched && /update/.test(r2.e), r2.e ? r2.e.slice(8, 60) : '沒丟錯');
  }
  // 上一次 update 丟錯了（world 只更新到一半）→ skin 也拒絕
  const rig = legS({}, {}, 'crease'); rig.sk.reset(); rig.sk.update();
  rig.sk.bone('kneeN').sx = 1e300; const e1 = thr(() => rig.sk.update()); rig.sk.bone('kneeN').sx = 1;
  const out = new Float64Array(rig.mesh.n * 2).fill(3), e2 = thr(() => skin(rig.mesh, rig.sk, out));
  check('update 丟錯（矩陣太大）之後沒有成功 update 就 skin → 丟錯、out 沒動', e1 !== '' && e2 !== '' && out.every((v) => v === 3), `${e1.slice(8, 40)}／${e2.slice(8, 50)}`);
});

console.log('== 14-4. 洞 3：stretch ≤ 0、sx／sy 是 0、極大極小的縮放 → 丟錯或真的不翻 ==');
sec('14-4', () => {
  const rig = leg14(), rigS = leg14({ style: 'smooth' });
  const cases = [['大腿 stretch −1、彎 120°', (sk) => { sk.bone('hip').stretch = -1; sk.bone('knee').rot = 120 * DEG; }], ['小腿 stretch 0、彎 120°', (sk) => { sk.bone('knee').stretch = 0; sk.bone('knee').rot = 120 * DEG; }],
    ['大腿 stretch 0、彎 60°', (sk) => { sk.bone('hip').stretch = 0; sk.bone('knee').rot = 60 * DEG; }], ['小腿 stretch −0.5', (sk) => { sk.bone('knee').stretch = -0.5; }],
    ['小腿 stretch 1e−300、彎 60°', (sk) => { sk.bone('knee').stretch = 1e-300; sk.bone('knee').rot = 60 * DEG; }], ['小腿 sx 0、彎 60°', (sk) => { sk.bone('knee').sx = 0; sk.bone('knee').rot = 60 * DEG; }],
    ['小腿 sy 0', (sk) => { sk.bone('knee').sy = 0; }], ['小腿 sx 1e200', (sk) => { sk.bone('knee').sx = 1e200; }], ['小腿 sx 1e−12、stretch 1.8e8、彎 30°', (sk) => { const B = sk.bone('knee'); B.sx = 1e-12; B.stretch = 1.8e8; B.rot = 30 * DEG; }],
    ['小腿 sx 1e9、彎 5°', (sk) => { const B = sk.bone('knee'); B.sx = 1e9; B.rot = 5 * DEG; }]];
  for (const [lab, set] of cases) {
    const a = pose14(rig, set), b = pose14(rigS, set);
    check('洞 3：' + lab + '：摺痕、平滑保證式都丟錯（out 沒動）或真的不翻', okOrThrow(a, rig, tolOf(rig.mesh)) && okOrThrow(b, rigS, 0), `摺痕 ${a.e ? '丟錯 ' + a.e.slice(8, 40) : f4(worstRatio(rig.mesh, rig.sk, a.out))}；平滑 ${b.e ? '丟錯 ' + b.e.slice(8, 40) : f4(worstRatio(rigS.mesh, rigS.sk, b.out))}`);
  }
  const big = pose14(rig, (sk) => { sk.bone('knee').sx = 1e200; });
  check('洞 3：極大的縮放的錯誤訊息說「太大」', !!big.e && /太大/.test(big.e), big.e ? big.e.slice(8, 60) : '沒丟錯');
});

console.log('== 14-5. 摺痕的關節角：maxBend 手動放寬到 179° 也停在 175°（v3.1 另外在 setupPairs 擋「實際 φ 超過 175°」，正常的姿勢走不到） ==');
sec('14-5', () => {
  const rig = leg14({ w: { maxBend: 179 * DEG } });
  const r1 = pose14(rig, (sk) => sk.set('knee', { rot: 178 * DEG }));
  check('兩節摺痕 tuck、maxBend 179°：要求 178° → 上限 175°、照算不翻（或丟錯）', Math.abs(rig.sk.bendLimit('knee') - 175 * DEG) < 1e-9 && okOrThrow(r1, rig, tolOf(rig.mesh)), r1.e ? r1.e.slice(8, 50) : f4(worstRatio(rig.mesh, rig.sk, r1.out)));
});

console.log('== 14-6. 不認得的選項鍵丟錯並列出認得的鍵；現有的合法用法照樣過 ==');
sec('14-6', () => {
  const e1 = thr(() => gridForPart({ r: [0, 0, 64, 64], p: [32, 0], k: 0.1 }, { joints: [32], gaurd: 3 }));
  check('gridForPart 的選項打錯字（gaurd）→ 丟錯，訊息裡有 gaurd 和認得的 guard', /gaurd/.test(e1) && /guard/.test(e1.replace('gaurd', '')), e1.slice(8, 90) || '沒丟錯');
  const e2 = thr(() => gridForPart({ r: [0, 0, 64, 64], p: [32, 0], k: 0.1 }, { joints: [{ y: 32, rowz: 4 }] }));
  check('gridForPart 的關節物件打錯字（rowz）→ 丟錯', /rowz/.test(e2), e2.slice(8, 80) || '沒丟錯');
  const sk = makeSkeleton({ bones: [{ name: 'a', parent: null, x: 0, y: 0 }, { name: 'b', parent: 'a', x: 0, y: -3.2 }] });
  const e3 = thr(() => autoWeights(gridForPart({ r: [0, 0, 64, 64], p: [32, 0], k: 0.1 }, { joints: [32] }), ['a', 'b'], { sk, stlye: 'smooth' }));
  check('autoWeights 的選項打錯字（stlye）→ 丟錯，訊息裡有認得的 style', /stlye/.test(e3) && /style/.test(e3.replace('stlye', '')), e3.slice(8, 90) || '沒丟錯');
  const e4 = thr(() => makeSkeleton({ bones: [{ name: 'a', parent: null, x: 0, y: 0, rotation: 1 }] }));
  check('makeSkeleton 的骨頭打錯欄位（rotation）→ 丟錯', /rotation/.test(e4), e4.slice(8, 80) || '沒丟錯');
});

console.log('== 14-7. autoWeights 丟錯時網格完全沒被改（index 沒被重排） ==');
sec('14-7', () => {
  const k = 0.1, L2 = 2.5;
  const sk = makeSkeleton({ bones: [{ name: 'a', parent: null, x: 0, y: 0 }, { name: 'b', parent: 'a', x: 0, y: -20 * k }, { name: 'c', parent: 'b', x: 0, y: -L2 * k }, { name: 'd', parent: 'c', x: 0, y: -20 * k }] });
  const mesh = gridForPart({ r: [490, 295, 40, 60], p: [500, 300], k }, { joints: [320, 320 + L2, 340 + L2], style: 'smooth', bandRows: 6 });
  const snap = {}; for (const key of Object.keys(mesh)) snap[key] = ArrayBuffer.isView(mesh[key]) ? Array.from(mesh[key]).join() : mesh[key];
  const e = thr(() => autoWeights(mesh, ['a', 'b', 'c', 'd'], { sk }));
  const changed = Object.keys(mesh).filter((key) => !(key in snap) || (ArrayBuffer.isView(mesh[key]) ? Array.from(mesh[key]).join() !== snap[key] : mesh[key] !== snap[key]));
  check('關節只隔 2.5px、bandRows 6（clampBand 開著）：autoWeights 丟錯，網格的欄位一個都沒變', e !== '' && changed.length === 0, e ? '改了：' + (changed.join('、') || '（沒有）') : '沒丟錯');
  check('帶子疊在一起的錯誤訊息不叫人「不要關 clampBand」，有寫關節太近、bandRows', e !== '' && !/不要關 clampBand/.test(e) && /bandRows/.test(e), e.slice(8, 120));
});

console.log('== 14-8. 錯誤訊息：摺痕網格離原點太遠時提到「把護欄加大」 ==');
sec('14-8', () => {
  const sk = makeSkeleton({ bones: [{ name: 'hip', parent: null, x: 3000, y: 2000 }, { name: 'knee', parent: 'hip', x: 0, y: -5 }] });
  const mesh = gridForPart({ r: [412, 736, 200, 66], p: [512, 742], k: 0.1 }, { joints: [792], at: [3000, 2000], guard: 1 });
  const e = thr(() => autoWeights(mesh, ['hip', 'knee'], { sk }));
  check('離原點太遠：丟錯，訊息提到「護欄加大」', /護欄加大/.test(e), e.slice(8, 140) || '沒丟錯');
});

// ================= 15. 第四次復驗之後（v3.2）：縮放極小但不是 0 時輸出悄悄跳 =================
// 15-1、15-3、15-5、15-6、15-7 在 aa9b02f（v3.1）的核心上會失敗（SKEL_CORE=舊版 跑得出來），修完會過；15-2 的掃描在 v3.1 上也會抓到跳的地方。
// N 節直鏈（含一根祖先 root）：寬 w px、每節 seg px、k；照核心現在的預設（不經過舊的 aw）
function chain15(N, style, o = {}) {
  const k = o.k ?? 0.05, seg = o.seg ?? 120, w = o.w ?? 100;
  const bones = [{ name: 'root', parent: null, x: 0, y: 0 }, { name: 'a0', parent: 'root', x: 0, y: 0 }];
  for (let i = 1; i < N; i++) bones.push({ name: 'a' + i, parent: 'a' + (i - 1), x: 0, y: -seg * k });
  const sk = makeSkeleton({ bones });
  const g = { joints: Array.from({ length: N - 1 }, (_, i) => 100 + seg * (i + 1)), style, at: [0, 0], img: [2048, 2048] }; if (o.cols) g.cols = o.cols; if (o.guard) g.guard = o.guard;
  const mesh = gridForPart({ r: [100, 100, w, seg * N], p: [100 + w * (o.pivX ?? 0.5), 100], k }, g);
  const ao = { sk, style }; if (o.ramp) ao.ramp = o.ramp; if (o.inner) ao.inner = o.inner;
  autoWeights(mesh, bones.slice(1).map((b) => b.name), ao);
  return { sk, mesh, names: bones.map((b) => b.name) };
}
const maxD15 = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > m) m = d; } return m; };
const restSize = (mesh) => { let m = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; const R = mesh.rest; for (let i = 0; i < mesh.n; i++) { x0 = Math.min(x0, R[i * 2]); x1 = Math.max(x1, R[i * 2]); y0 = Math.min(y0, R[i * 2 + 1]); y1 = Math.max(y1, R[i * 2 + 1]); m = Math.max(m, Math.abs(R[i * 2]), Math.abs(R[i * 2 + 1])); } return Math.max(x1 - x0, y1 - y0) + m; };

console.log('== 15-1. 洞：摺痕下一節的 sx 極小但不是 0（1e−11 → 1e−12）時輸出不可以悄悄跳（丟錯或連續） ==');
sec('15-1', () => {
  const rig = legS({}, {}, 'crease'), kpx = LEG.k;
  for (const [rot, a, b] of [[1.0, 1e-11, 1e-12], [0.5, 1e-11, 1e-12], [-1.0, 1e-11, 1e-12], [2.0, 1e-12, 1e-13]]) {
    const r1 = pose14(rig, (sk) => { sk.bone('kneeN').rot = rot; sk.bone('kneeN').sx = a; }), r2 = pose14(rig, (sk) => { sk.bone('kneeN').rot = rot; sk.bone('kneeN').sx = b; });
    const ok = (r1.e ? r1.untouched : true) && (r2.e ? r2.untouched : true) && (r1.e || r2.e || maxD15(r1.out, r2.out) / kpx < 0.01);
    check(`主角的腿（摺痕 tuck）knee.rot ${rot}、sx ${a} → ${b}：丟錯（out 沒動）或兩個輸出差 < 0.01px`, ok, r1.e || r2.e ? '丟錯：' + (r1.e || r2.e).slice(8, 70) : `沒丟錯，差 ${(maxD15(r1.out, r2.out) / kpx).toFixed(2)}px`);
  }
  // 另一隻腿（復驗者給的）：k 0.2、寬 106.7px、高 233px、cols 1、軸偏左 0.205、rot 1.0；sx 在 1.8305e−12 前後
  const k = 0.2, w = 106.71482467092574, h = 233.028527488932, px = 100 + w * 0.20509600923396648;
  const sk = makeSkeleton({ bones: [{ name: 'b0', parent: null, x: 0, y: 0 }, { name: 'b1', parent: 'b0', x: 0, y: -(h / 2) * k }] });
  const mesh = gridForPart({ r: [100, 100, w, h], p: [px, 100], k }, { img: [2048, 2048], at: [0, 0], cols: 1, joints: [100 + h / 2] });
  autoWeights(mesh, ['b0', 'b1'], { sk, style: 'crease' });
  const rig2 = { sk, mesh };
  const p1 = pose14(rig2, (s) => { s.bone('b1').rot = 1.0; s.bone('b1').sx = 1.8304877217124515e-12; }), p2 = pose14(rig2, (s) => { s.bone('b1').rot = 1.0; s.bone('b1').sx = 1.830487721712452e-12; });
  check('第二隻腿 sx 1.8304877217124515e−12 → 1.830487721712452e−12（相鄰兩個浮點數）：丟錯或輸出差 < 0.01 單位', (p1.e || p2.e) ? (!p1.e || p1.untouched) && (!p2.e || p2.untouched) : maxD15(p1.out, p2.out) < 0.01,
    p1.e || p2.e ? '丟錯：' + (p1.e || p2.e).slice(8, 70) : `沒丟錯，差 ${maxD15(p1.out, p2.out).toFixed(3)} 單位`);
});

console.log('== 15-2. 縮放從 1 對數掃到 1e−300（和往上掃到丟錯）：每一步要嘛丟錯（out 沒動）、要嘛跟上一個照算的步連續 ==');
// 判「跳」：相鄰兩步（每步 ×10^(−1/2)）的最大位移 > 3×|Δ縮放|×片子大小＋1e−7×片子大小 時，在這兩個值之間再二分 60 次；
//   縮到相鄰兩個值幾乎一樣還在跳（> 1e−6×片子大小）才算真的不連續（只是很陡的不算：例如 0.01 倍附近形狀變得快）。
sec('15-2', () => {
  const rigs = [['兩節摺痕 tuck（主角的腿）', legS({}, {}, 'crease'), ['body', 'legN', 'kneeN'], ['kneeN']],
    ['兩節摺痕 tuck（軸偏左、cols 1、k 0.2）', chain15(2, 'crease', { k: 0.2, w: 106.71482467092574, seg: 116.514263744466, cols: 1, pivX: 0.20509600923396648 }), ['root', 'a0', 'a1'], ['a1']],
    ['3 節摺痕 tuck', chain15(3, 'crease'), ['root', 'a0', 'a1', 'a2'], ['a1', 'a2']],
    ['平滑保證式（主角的腿）', legS({}, {}, 'smooth'), ['body', 'legN', 'kneeN'], ['kneeN']],
    ['平滑保證式（披風 4 節）', capeS(4), ['chest', 'cape0', 'cape1', 'cape2', 'cape3'], ['cape1', 'cape2', 'cape3']]];
  const FIELDS = [['sx'], ['sy'], ['stretch'], ['sx', 'sy', 'stretch']];
  const vals = []; for (let e = 0; e <= 600; e++) vals.push(Math.pow(10, -e / 2));
  const ups = []; for (let e = 0; e <= 40; e++) ups.push(Math.pow(10, e / 2));
  let cases = 0, steps = 0, thrown = 0, jumps = 0, dirty = 0; const ex = [];
  for (const [lab, rig, bones, joints] of rigs) {
    const size = restSize(rig.mesh), out = new Float64Array(rig.mesh.n * 2);
    const angSets = rig.mesh.crease ? [-150, 1, 60, 170] : [-20, 20];
    for (const bn of bones) for (const fs of FIELDS) for (const sgn of [1, -1]) for (const ang of angSets) for (const seq of [vals, ups]) {
      if (seq === ups && sgn < 0) continue;
      cases++;
      const set = (v) => (sk) => { joints.forEach((j, i) => { const B = sk.bone(j); B.rot = B.rot0 + (i % 2 ? -1 : 1) * ang * DEG; }); const B = sk.bone(bn); for (const f of fs) B[f] = B[f + '0'] * v * (f === fs[0] ? sgn : 1); };
      const run = (v) => pose14(rig, set(v));
      let prev = null, pv = 0, flagged = false;
      for (const v of seq) {
        const r = run(v); steps++;
        if (r.e) { thrown++; if (!r.untouched) dirty++; prev = null; continue; }
        if (prev) {
          const ds = Math.max(Math.abs(v - pv), Math.abs(v * v - pv * pv), Math.abs(v * v * v - pv * pv * pv)), d = maxD15(r.out, prev);
          if (d > 3 * ds * size + 1e-7 * size && !flagged) {
            let a = pv, b = v, A = prev.slice(), Bo = r.out.slice(), dd = d, real = true;
            for (let it = 0; it < 60; it++) {
              const m = Math.sqrt(a * b); if (m === a || m === b) break;
              const rm = run(m); if (rm.e) { real = false; break; }
              const d1 = maxD15(rm.out, A), d2 = maxD15(rm.out, Bo);
              if (d1 >= d2) { b = m; Bo = rm.out.slice(); dd = d1; } else { a = m; A = rm.out.slice(); dd = d2; }
            }
            if (real && dd > 1e-6 * size) { flagged = true; jumps++; if (ex.length < 3) ex.push(`${lab} ${bn}.${fs.join('+')}${sgn < 0 ? '（負）' : ''} 彎 ${ang}° 在 ${a.toExponential(3)} 附近跳 ${dd.toExponential(2)}（片子大小 ${size.toFixed(1)}）`); }
          }
        }
        prev = r.out.slice(); pv = v;
      }
    }
  }
  check(`${cases} 條掃描（5 種網格 × 祖先、第一根、鏈中間、最後一根 × sx／sy／stretch／三個一起 × 正負 × 幾種彎角，往下到 1e−300、往上到丟錯）、${steps} 步：沒有「沒丟錯但一步跳很遠」（丟錯 ${thrown} 步）`, jumps === 0, jumps ? `${jumps} 條，例：${ex.join('；')}` : '');
  check('掃描裡丟錯的每一步 out 都沒被動過', dirty === 0, String(dirty));
});

console.log('== 15-3. 鏈中間和最後一根骨頭縮到接近 0 → 丟錯；第一根和祖先的 sx／sy 縮到接近 0 → 照算（整片壓成線、連續，例外 (4)） ==');
sec('15-3', () => {
  for (const [lab, rig, mid] of [['3 節摺痕 tuck', chain15(3, 'crease'), 'a1'], ['3 節摺痕 fold', chain15(3, 'crease', { inner: 'fold' }), 'a1'], ['平滑保證式（披風 4 節）', capeS(4), 'cape2'], ['3 節平滑 linear', chain15(3, 'smooth', { ramp: 'linear' }), 'a1']]) {
    for (const f of ['sx', 'sy', 'stretch']) for (const v of [1e-8, 5e-324]) {
      const r = pose14(rig, (sk) => { sk.bone(mid)[f] = sk.bone(mid)[f + '0'] * v; });
      check(`${lab}：鏈中間的 ${mid}.${f}＝${v} 倍 → 丟錯、out 沒動`, !!r.e && r.untouched, r.e ? r.e.slice(8, 60) : '沒丟錯');
    }
  }
  const rig = chain15(3, 'crease'), r = pose14(rig, (sk) => { sk.bone('a0').stretch = 1e-8; sk.bone('a1').rot = 0.5; });
  check('鏈的第一根骨頭的 stretch 1e−8（只壓這一節，不是整片的仿射）→ 丟錯', !!r.e && r.untouched, r.e ? r.e.slice(8, 60) : '沒丟錯');
  for (const [lab, rig, names] of [['3 節摺痕 tuck', chain15(3, 'crease'), ['root', 'a0']], ['平滑保證式（披風 4 節）', capeS(4), ['chest', 'cape0']]]) for (const bn of names) {
    let prev = null, worst = 0, err = '';
    for (const v of [1, 1e-2, 1e-4, 1e-8, 1e-12, 1e-100, 1e-300, 5e-324]) {
      const res = pose14(rig, (sk) => { const B = sk.bone(bn); B.sx = B.sx0 * v; B.sy = B.sy0 * v; const j = sk.bone(rig.names ? rig.names[rig.names.length - 1] : 'a2'); j.rot = j.rot0 + 0.3; });
      if (res.e) { err = res.e.slice(8, 60); break; }
      if (prev) worst = Math.max(worst, maxD15(res.out, prev) / restSize(rig.mesh));
      prev = res.out.slice();
    }
    check(`${lab}：${bn} 的 sx、sy 一起從 1 縮到 5e−324 → 不丟錯、每步的位移 ≤ 1.01×片子大小（越縮越小，整片壓向一點）`, !err && worst <= 1.01, err || `最大 ${worst.toFixed(3)}`);
  }
});

console.log('== 15-4. 正常的縮放動畫（0.01 倍以上）不會被新的下限擋 ==');
sec('15-4', () => {
  let n = 0, bad = 0, ex = '';
  for (const [lab, rig, js] of [['兩節摺痕 tuck', legS({}, {}, 'crease'), ['kneeN']], ['平滑保證式（腿）', legS({}, {}, 'smooth'), ['kneeN']], ['3 節摺痕', chain15(3, 'crease'), ['a1', 'a2']], ['披風 4 節', capeS(4), ['cape1', 'cape2', 'cape3']]])
    for (const j of js) for (const f of ['sx', 'sy', 'stretch']) for (const v of [0.01, 0.0101, 0.03, 0.1, 0.5]) for (const sg of [1, -1]) {
      if (f === 'stretch' && sg < 0) continue;
      const r = pose14(rig, (sk) => { sk.bone(j)[f] = sk.bone(j)[f + '0'] * v * sg; }); n++;
      if (r.e && /小於靜止時的/.test(r.e)) { bad++; if (!ex) ex = `${lab} ${j}.${f}=${v * sg}：${r.e.slice(8, 60)}`; }
    }
  check(`${n} 組（鏈上第 2 根以後的骨頭 sx／sy／stretch 0.01～0.5 倍、正負）沒有一組是因為「小於靜止時的 1e−4 倍」丟錯`, bad === 0, ex);
});

console.log('== 15-5. 剛 autoWeights 完沒有再 update 就 skin：訊息說是 autoWeights 調了上限、要再 update ==');
sec('15-5', () => {
  for (const style of ['crease', 'smooth']) {
    const sk = makeSkeleton({ bones: [{ name: 'body', parent: null, x: 0, y: 0 }, { name: 'legN', parent: 'body', x: HIP[0], y: HIP[1] }, { name: 'kneeN', parent: 'legN', x: 0, y: -KNEE_U }] });
    const mesh = gridForPart(LEG, { pad: PAD, joints: [KNEE_IMG], style, at: HIP });
    autoWeights(mesh, ['legN', 'kneeN'], { sk, style });
    const out = new Float32Array(mesh.n * 2).fill(9), e = thr(() => skin(mesh, sk, out));
    check(`${style}：autoWeights 之後直接 skin → 丟錯、out 沒動，訊息提到 autoWeights 和 update`, e !== '' && /autoWeights/.test(e) && /update/.test(e) && out.every((v) => v === 9), e.slice(8, 90));
    sk.update(); const e2 = thr(() => skin(mesh, sk, out));
    check(`${style}：再 update 一次就照算`, e2 === '', e2.slice(8, 60));
    sk.bone('kneeN').rot = 0.3; const e3 = thr(() => skin(mesh, sk, out));
    check(`${style}：自己改了骨頭沒 update 的訊息照舊（「被改過」，不提 autoWeights）`, /被改過/.test(e3) && !/autoWeights 調了/.test(e3), e3.slice(8, 60));
  }
});

console.log('== 15-6. 摺痕 tuck 的精確檢查門檻 creaseTol 太大（格子相對於離原點的距離太小）→ autoWeights 丟錯；一般大小的零件不會 ==');
sec('15-6', () => {
  const k = 0.0002;
  const sk = makeSkeleton({ bones: [{ name: 'hip', parent: null, x: 8, y: 0 }, { name: 'knee', parent: 'hip', x: 0, y: -100 * k }] });
  const mesh = gridForPart({ r: [450, 700, 120, 200], p: [512, 742], k }, { joints: [842], at: [8, 0], guard: 0.5 });
  const e = thr(() => autoWeights(mesh, ['hip', 'knee'], { sk }));
  check('k 0.0002、護欄 0.5px、建在離原點 8 單位：autoWeights 丟錯，訊息提到門檻和怎麼改（k 調大／原點附近）', /門檻/.test(e) && /k 調大/.test(e) && mesh.w === undefined, e.slice(8, 120) || '沒丟錯（creaseTol ' + mesh.creaseTol + '）');
  const L2 = legS({}, {}, 'crease'), C2 = chain15(3, 'crease'), E2 = chain15(2, 'crease', { k: 0.2, w: 247.63769248733297, seg: 164.84423606564576, pivX: 0.21589040078688412, guard: 1, cols: 2 });
  check('主角的腿、3 節鏈、復驗者的那隻 k 0.2 護欄 1px 的腿：creaseTol 都 ≤ 0.1（照建）', L2.mesh.creaseTol <= 0.1 && C2.mesh.creaseTol <= 0.1 && E2.mesh.creaseTol <= 0.1, `${L2.mesh.creaseTol.toExponential(2)}／${C2.mesh.creaseTol.toExponential(2)}／${E2.mesh.creaseTol.toExponential(2)}`);
});

console.log('== 15-7. creaseTol 留得夠：保證範圍內 Float32 抖出來的最深的細縫（量過約 252ρ），剛超出範圍走精確檢查時不會被誤判成翻面 ==');
sec('15-7', () => {
  // 局部搜尋找到的形狀（k 0.2、寬 241.2px、高 609.7px、軸偏左 0.211、護欄 0.911px、cols 1、關節在軸下 162.4px），建在原點
  const k = 0.2, w = 241.2036305658263, h = 609.7145304309977, jy = 162.38862021290606;
  const sk = makeSkeleton({ bones: [{ name: 'b0', parent: null, x: 0, y: 0 }, { name: 'b1', parent: 'b0', x: 0, y: -jy * k }] });
  const mesh = gridForPart({ r: [100, 100, w, h], p: [100 + w * 0.211007936099861, 100], k }, { img: [2048, 2048], at: [0, 0], cols: 1, guard: 0.9112164387539164, joints: [100 + jy] });
  autoWeights(mesh, ['b0', 'b1'], { sk });
  const rig = { sk, mesh };
  const inR = pose14(rig, (s) => { s.bone('b1').rot = -170 * DEG; s.bone('b0').stretch = 0.85; s.bone('b1').sx = 1.3; s.bone('b1').sy = 1.3; s.bone('b1').stretch = 1.3; });
  const wr = inR.e ? NaN : worstRatio(mesh, sk, inR.out);
  check('範圍內（−170°、大腿 stretch 0.85、小腿 sx 1.3、sy 1.3、stretch 1.3）：照算，最差面積比是負的一點點、比 −creaseTol 淺', !inR.e && wr < 0 && wr > -mesh.creaseTol, inR.e ? inR.e.slice(8, 60) : `最差 ${wr.toExponential(3)}、creaseTol ${mesh.creaseTol.toExponential(3)}`);
  const outR = pose14(rig, (s) => { s.bone('b1').rot = -170 * DEG; s.bone('b0').stretch = 0.85; s.bone('b1').sx = 1.3; s.bone('b1').sy = 1.3; s.bone('b1').stretch = 1.31; });
  check('剛超出範圍（小腿 stretch 1.31 → sy×stretch 1.703，走精確檢查）：不會因為這條細縫丟錯', !outR.e, outR.e ? outR.e.slice(8, 80) : `最差 ${worstRatio(mesh, sk, outR.out).toExponential(3)}`);
});

console.log('== 15-8. 下一節的 sy×stretch 下限要單獨有效：sy、stretch 各自在 1e−4 以上但乘起來小於 1e−4 → 丟錯；略高於門檻時彎角在 0 附近不可以跳 ==');
// v3.2 註解修訂 補的洞：把核心裡「sy×stretch 小於 SCALE_MIN 就丟錯」那一項單獨拿掉，第 1～15-7 節照樣全過。拿掉之後（sy、stretch 各 1e−3，乘積 1e−6）
//   彎角在 0 附近（約 6e−7 rad）一步跳約 0.017 單位（片子寬 15 的 0.12%）；乘積 1e−7 時跳約 10%（見核心 SCALE_MIN 那段）。
//   這一節不碰 sx（sx 保持靜止值）：下一節 sx 極端放大的那種跳是檔頭例外 (7)，不在這裡驗。
function rig158() {
  const sk = makeSkeleton({ bones: [{ name: 'a0', parent: null, x: 0, y: 0 }, { name: 'a1', parent: 'a0', x: 0, y: -75 * 0.05 }] });
  const mesh = gridForPart({ r: [100, 100, 300, 150], p: [130, 100], k: 0.05 }, { img: [4096, 4096], at: [0, 0], style: 'crease', cols: 2, joints: [175] });
  autoWeights(mesh, ['a0', 'a1'], { sk, style: 'crease' });
  return { sk, mesh };
}
sec('15-8', () => {
  const rigs = [['兩節摺痕 tuck（寬 300px、k 0.05、cols 2）', rig158(), 'a1'], ['兩節摺痕 tuck（主角的腿）', legS({}, {}, 'crease'), 'kneeN'],
    ['3 節摺痕 tuck（鏈中間）', chain15(3, 'crease'), 'a1'], ['平滑保證式（主角的腿）', legS({}, {}, 'smooth'), 'kneeN']];
  // (1) 乘積小於門檻、各自不小於門檻 → 丟錯（訊息說「小於靜止時的」）、out 沒動；彎角 0、1e−9、0.5 都試
  for (const [lab, rig, j] of rigs) for (const [sy, st] of [[1e-3, 1e-3], [2e-4, 0.4], [0.4, 2e-4], [-1e-3, 1e-3], [1.5e-4, 0.5]]) for (const rot of [0, 1e-9, 0.5]) {
    const r = pose14(rig, (sk) => { const B = sk.bone(j); B.rot = B.rot0 + rot; B.sy = B.sy0 * sy; B.stretch = B.stretch0 * st; });
    check(`${lab}：${j}.sy ${sy}、stretch ${st}（各自 ≥ 1e−4、乘積 ${(Math.abs(sy) * st).toExponential(1)}）、彎 ${rot} rad → 丟錯、out 一個位元都沒動`, !!r.e && r.untouched && /小於靜止時的/.test(r.e), r.e ? (r.untouched ? '' : 'out 被動過；') + r.e.slice(8, 60) : '沒丟錯');
  }
  // (2) 乘積在門檻以上 → 不因為下限丟錯
  for (const [lab, rig, j] of rigs) for (const [sy, st] of [[0.02, 0.02], [0.0101, 0.0101], [1.0001e-4, 1], [1, 1.0001e-4]]) {
    const r = pose14(rig, (sk) => { const B = sk.bone(j); B.rot = B.rot0 + 1e-9; B.sy = B.sy0 * sy; B.stretch = B.stretch0 * st; });
    check(`${lab}：${j}.sy ${sy}、stretch ${st}（乘積 ${(sy * st).toExponential(4)}，門檻以上）→ 不因為「小於靜止時的 1e−4 倍」丟錯`, !(r.e && /小於靜止時的/.test(r.e)), r.e ? r.e.slice(8, 60) : '');
  }
  // (3) 乘積略高於門檻（1.0001e−4 附近幾種拆法），彎角在 0 附近密掃（±1e−11～±1e−3 rad，每 10 倍 200 點，正負兩邊，加上 0）：
  //   判定照 15-2：相鄰兩步的最大位移 > 3×|Δ彎角|×片子大小＋1e−7×片子大小 時在兩步之間二分 60 次，縮到幾乎相鄰還差 > 1e−6×片子大小 才算跳。
  //   丟錯的步要 out 沒動（範圍外的精確檢查可能丟錯），不算跳；整條都丟錯的拆法另外算失敗（不然等於沒掃）。
  const splits = [[1.0001e-2, 1.0001e-2], [1.0001e-4, 1], [1, 1.0001e-4], [1.0001e-3, 0.1], [0.1, 1.0001e-3], [2e-2, 5.0005e-3], [5.0005e-3, 2e-2]];
  const rots = []; for (let e = -2200; e <= -600; e++) rots.push(Math.pow(10, e / 200));
  for (const [lab, rig, j] of rigs.filter((x) => x[1].mesh.crease)) {          // 平滑保證式在這種縮放下精確檢查每一步都丟錯（判會翻），掃了等於沒掃，只掃摺痕
    const size = restSize(rig.mesh);
    let lines = 0, steps = 0, thrown = 0, dirty = 0, jumps = 0, dead = 0; const ex = [];
    for (const [sy, st] of splits) for (const sg of [1, -1]) {
      lines++;
      const run = (a) => pose14(rig, (sk) => { const B = sk.bone(j); B.rot = B.rot0 + a; B.sy = B.sy0 * sy; B.stretch = B.stretch0 * st; });
      let prev = run(0), pv = 0, okSteps = 0; steps++;
      if (prev.e) { thrown++; if (!prev.untouched) dirty++; prev = null; } else prev = prev.out.slice();
      for (const v of rots) {
        const a = sg * v, r = run(a); steps++;
        if (r.e) { thrown++; if (!r.untouched) dirty++; prev = null; continue; }
        if (prev) {
          const d = maxD15(r.out, prev);
          if (d > 3 * Math.abs(a - pv) * size + 1e-7 * size) {
            let lo = pv, hi = a, A = prev.slice(), Bo = r.out.slice(), dd = d, real = true;
            for (let it = 0; it < 60; it++) {
              const m = lo === 0 ? hi / 2 : Math.sign(hi) * Math.sqrt(lo * hi); if (m === lo || m === hi) break;
              const rm = run(m); if (rm.e) { real = false; break; }
              const d1 = maxD15(rm.out, A), d2 = maxD15(rm.out, Bo);
              if (d1 >= d2) { hi = m; Bo = rm.out.slice(); dd = d1; } else { lo = m; A = rm.out.slice(); dd = d2; }
            }
            if (real && dd > 1e-6 * size) { jumps++; if (ex.length < 3) ex.push(`sy ${sy}、stretch ${st}、彎角 ${lo.toExponential(4)} 附近跳 ${dd.toExponential(2)}（片子大小 ${size.toFixed(1)}）`); }
          }
        }
        prev = r.out.slice(); pv = a; okSteps++;
      }
      if (okSteps < rots.length / 2) dead++;
    }
    check(`${lab}：乘積略高於門檻的 ${splits.length} 種拆法 × 正負、彎角 0～±1e−3 rad 密掃（${lines} 條、${steps} 步，丟錯 ${thrown} 步）：沒有一步跳很遠，每條至少一半的步照算`, jumps === 0 && dead === 0, dead ? `${dead} 條一半以上的步都丟錯（等於沒掃）` : jumps ? `${jumps} 處，例：${ex.join('；')}` : '');
    check(`${lab}：上面密掃裡丟錯的步 out 都沒被動過`, dirty === 0, String(dirty));
  }
});

console.log('');
console.log(`結果：${pass} 項通過、${fail} 項失敗` + (MUT ? `（自變異 ${MUT}）` : ''));
process.exit(fail ? 1 : 0);
