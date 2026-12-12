// 幼稚園外面的世界：教室、大門、彩色籬笆、院子（溜滑梯、鞦韆、沙坑）、門口的步道和草地。
// 一個「地點」＝這個世界＋一個鏡頭（shots.js 的 at 是鏡頭對著哪裡）＋哪幾樣東西可以點。
// 座標是世界自己的（大門在 x = 1、z = -2，z 越大越靠近鏡頭）；harness 的原點是鏡頭對著的那一點，所以擺的時候都減掉 at。
import * as P2 from './lib/paperkit-2d.js';
import { C } from './props.js';
import * as props from './props.js';
import { FLAT, backdrop } from './outdoor.js';

export const harness = { ground: C.ground, shadow: C.shadow, kraft: C.kraft, grade: 'saturate(1.14) contrast(1.05)', light: [-0.7, 1.1, 0.4] };

const GATE_Z = -2, GATE_X = 1, SCHOOL_X = 5, SCHOOL_Z = -10;
const pathX = (z) => (z >= GATE_Z ? GATE_X - (z - GATE_Z) * 0.28 + Math.sin((z - GATE_Z) * 0.24) * 2.2 : GATE_X + (GATE_Z - z) * 0.5);
const YARD = { x0: -34, x1: 36, z0: -17.5, z1: GATE_Z };          // 籬笆裡面
const SAND = { x: 16.5, z: -5.6, w: 7, d: 4.2 };                   // 沙坑

// 固定在這個世界裡的東西（名字 → 怎麼做、放哪）。地點可以把其中幾樣變成「可以點的」，或用 omit 拿掉。
const FIXED = {
  school: { make: () => props.school(), x: SCHOOL_X, z: SCHOOL_Z, r: 8 },
  teacher: { make: () => props.elephant(), x: SCHOOL_X + 2.9, z: SCHOOL_Z + 1.3, r: 1.6, sway: 0.25 },
  slide: { make: () => props.slide(), x: -9, z: -7.6, r: 3.6, yaw: 0.12 },
  swing: { make: () => props.swing(), x: -19, z: -6.2, r: 3.6, yaw: -0.1 },
  bucket: { make: () => props.bucket(), x: SAND.x - 1.8, z: SAND.z + 0.3, r: 1.1 },
  ball: { make: () => props.ball(1), x: SAND.x + 1.9, z: SAND.z - 0.6, r: 0.9 },
  blocks: { make: () => props.blocks(), x: 11.5, z: -4.2, r: 1.3, yaw: 0.2 },
  ball2: { make: () => props.ball(2), x: -13.5, z: -4.0, r: 0.9 },
  gate: { make: () => props.gate(), x: GATE_X, z: GATE_Z, r: 3 },
  rabbit: { make: () => props.rabbit(), x: GATE_X - 5.3, z: GATE_Z + 2.0, r: 1.2, sway: 0.3 },
  cat: { make: () => props.cat(), x: GATE_X + 5.6, z: GATE_Z + 2.6, r: 1.2, sway: 0.3, yaw: -0.2 },
  mailbox: { make: () => props.mailbox(), x: GATE_X + 7.8, z: GATE_Z + 1.2, r: 1.2 },
  bench: { make: () => props.bench(), x: -10.5, z: 2.4, r: 2.4, yaw: 0.15 },
  bus: { make: () => props.bus(), x: 15, z: 5.2, r: 4.4, yaw: -0.08 },
};
const TREES = [[-6.5, -13.5, 0], [17, -13, 1], [-17, -14.5, 2], [26, -11.5, 3], [-27, -11, 4], [-17.5, 3, 5], [-25, 8, 6], [24.5, 1, 7], [22, 10.5, 8], [9, 13.5, 9]];

/** build(H, shot, put)：put(名字, [pts, paint], 世界 x, 世界 z, 選項) 由 shoot.js 給，它知道哪幾樣是可以點的。 */
export function build(H, shot, put) {
  const [ox, oz] = shot.at, clean = !!H.look.clean;              // clean＝flat 畫法：地面只有幾塊乾淨的顏色，不撒草和花、不擺草叢
  H.printGround((t) => {
    const { x, GQ, rnd, washes, drifts } = t, X = (wx) => t.X(wx - ox), Z = (wz) => t.Z(wz - oz), zNear = t.GZ1 + oz;
    const pathPts = []; for (let z = SCHOOL_Z + 0.9; z <= zNear; z += 0.5) pathPts.push([pathX(z) - ox, z - oz]);   // 步道只到教室門口
    const ribbon = (w, col) => t.line(pathPts, w, col);
    const blob = (grow, col) => {                                  // 院子：一大片淡沙色，邊緣外面多一圈更淡的（撕紙的毛邊）
      x.fillStyle = col; x.beginPath();
      const pts = [];
      for (let wx = YARD.x0; wx <= YARD.x1; wx += 1.5) pts.push([wx, YARD.z1 + grow + Math.sin(wx * 0.9) * 0.12]);
      for (let wz = YARD.z1; wz >= YARD.z0; wz -= 1.5) pts.push([YARD.x1 + grow + Math.sin(wz * 1.3) * 0.3, wz]);
      for (let wx = YARD.x1; wx >= YARD.x0; wx -= 1.5) pts.push([wx, YARD.z0 - grow + Math.sin(wx * 0.5) * 0.6]);
      for (let wz = YARD.z0; wz <= YARD.z1; wz += 1.5) pts.push([YARD.x0 - grow + Math.sin(wz * 1.1) * 0.3, wz]);
      pts.forEach(([wx, wz], i) => (i ? x.lineTo(X(wx), Z(wz)) : x.moveTo(X(wx), Z(wz)))); x.closePath(); x.fill();
    };
    const stones = (jitter, a) => {                                // 步道上一塊一塊的踏石
      for (let z = 26, i = 0; z > SCHOOL_Z + 0.6; z -= 1.25, i++) {
        const wx = pathX(z) + (i % 2 ? 0.55 : -0.55) + (jitter ? (rnd() - 0.5) * 0.25 : 0), rx = (jitter ? 0.62 + rnd() * 0.16 : 0.66) * GQ;
        if (jitter) { x.fillStyle = P2.rgba('#b98a5a', 0.35); x.beginPath(); x.ellipse(X(wx) + 0.06 * GQ, Z(z) + 0.08 * GQ, rx, rx * 0.72, 0, 0, 7); x.fill(); }
        x.fillStyle = P2.rgba(i % 3 === 0 ? C.stoneB : C.stoneA, a); x.beginPath(); x.ellipse(X(wx), Z(z), rx, rx * 0.72, 0, 0, 7); x.fill();
      }
    };
    const rr = (wx, wz, w, d, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(X(wx - w / 2), Z(wz - d / 2), w * GQ, d * GQ, r * GQ); x.fill(); };
    const sandbox = () => { rr(SAND.x, SAND.z, SAND.w + 0.8, SAND.d + 0.8, 0.9, '#c98f58'); rr(SAND.x, SAND.z, SAND.w, SAND.d, 0.6, '#fbeec4'); };
    if (clean) {                                                   // 乾淨的平塗：草地、院子、步道、踏石、沙坑各一塊顏色
      x.fillStyle = FLAT.lawn; x.fillRect(0, 0, t.W, t.H);
      blob(0.5, P2.rgba(C.yardEdge, 0.9)); blob(0, FLAT.yard);
      ribbon(4.0, P2.rgba('#fffaf0', 0.85)); ribbon(3.3, C.path); stones(false, 1); sandbox();
      for (const [px, pz, pw, pd] of shot.patches || []) { rr(px, pz, pw + 0.7, pd + 0.7, 1.6, P2.rgba('#fffaf0', 0.75)); rr(px, pz, pw, pd, 1.3, FLAT.patch); }
      return;
    }
    washes([C.lawn, C.lawn, C.lawn2, C.warm]);
    blob(0.5, P2.rgba(C.yardEdge, 0.9)); blob(0, C.yard);
    for (let k = 0; k < 260; k++) {                                // 沙地上的淡色斑
      const wx = YARD.x0 + rnd() * (YARD.x1 - YARD.x0), wz = YARD.z0 + rnd() * (YARD.z1 - YARD.z0), r = (0.6 + rnd() * 1.8) * GQ;
      x.fillStyle = P2.rgba(rnd() < 0.5 ? '#e7d2a2' : '#f8ecc8', 0.35); x.beginPath(); x.ellipse(X(wx), Z(wz), r, r * 0.7, 0, 0, 7); x.fill();
    }
    ribbon(4.0, P2.rgba('#fffaf0', 0.85)); ribbon(3.3, C.path); stones(true, 1);
    rr(SAND.x + 0.1, SAND.z + 0.14, SAND.w + 0.9, SAND.d + 0.9, 0.9, P2.rgba('#8a5a3a', 0.35)); sandbox();
    for (let k = 0; k < 40; k++) { x.fillStyle = P2.rgba('#e3c98c', 0.7); x.beginPath(); x.arc(X(SAND.x + (rnd() - 0.5) * (SAND.w - 0.8)), Z(SAND.z + (rnd() - 0.5) * (SAND.d - 0.8)), (0.08 + rnd() * 0.14) * GQ, 0, 7); x.fill(); }
    drifts((px, py) => {                                           // 草地上的草和小花
      if (rnd() < 0.7) { x.strokeStyle = P2.rgba(rnd() < 0.5 ? '#8fae6a' : '#a9bf78', 0.8); x.lineWidth = 0.08 * GQ; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 0.15 * GQ, py - (0.22 + rnd() * 0.22) * GQ); x.stroke(); }
      else { x.fillStyle = [C.pink, '#fff6e0', C.sun][Math.floor(rnd() * 3)]; for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283; x.beginPath(); x.arc(px + Math.cos(a) * 0.11 * GQ, py + Math.sin(a) * 0.11 * GQ, 0.08 * GQ, 0, 7); x.fill(); } x.fillStyle = '#e59a2e'; x.beginPath(); x.arc(px, py, 0.06 * GQ, 0, 7); x.fill(); }
    }, { n: 9000 });
    blob(0, P2.rgba(C.yard, 0.86)); ribbon(3.3, P2.rgba(C.path, 0.8)); stones(false, 0.9); sandbox();   // 草和花是整張撒的，院子和步道再蓋回去一層
    for (const [px, pz, pw, pd] of shot.patches || []) {          // 這個地點自己的一塊草地（看小動物）：[中心 x, 中心 z, 寬, 深]
      rr(px, pz, pw + 0.7, pd + 0.7, 1.6, P2.rgba('#fffaf0', 0.75)); rr(px, pz, pw, pd, 1.3, C.lawn2);
      for (let k = 0; k < pw * pd * 1.6; k++) { const wx = px + (rnd() - 0.5) * (pw - 1), wz = pz + (rnd() - 0.5) * (pd - 1); x.strokeStyle = P2.rgba(rnd() < 0.5 ? '#8fae6a' : '#a9bf78', 0.8); x.lineWidth = 0.08 * GQ; x.lineCap = 'round'; x.beginPath(); x.moveTo(X(wx), Z(wz)); x.lineTo(X(wx) + (rnd() - 0.5) * 0.15 * GQ, Z(wz) - (0.22 + rnd() * 0.22) * GQ); x.stroke(); }
    }
  });

  const taken = (shot.things || []).filter((t) => t.x != null).map((t) => [t.x, t.z, t.r ?? 1.6]);   // [x, z, 半徑]：已經有東西的地方
  const omit = new Set(shot.omit || []);
  if (clean) { omit.add('edge'); put('backdrop', () => backdrop(), ox, YARD.z0 - 3, {}); }
  for (const [name, f] of Object.entries(FIXED)) {
    if (omit.has(name)) continue;
    const at = put(name, f.make, f.x, f.z, { yaw: f.yaw || 0, sway: f.sway || 0 });
    taken.push([at.x, at.z, f.r]);
  }
  taken.push([SAND.x, SAND.z, 4.4]);
  for (const [x, z, i] of TREES) { if (omit.has('tree' + i) || (clean && z > oz + 4)) continue; put('tree', () => props.tree(11 + i * 5, i % 3 === 1), x, z, { sway: 0.7, slotted: !H.look.plain }); taken.push([x, z, 2.6]); }   // 平塗的畫法不畫交叉的那一片（看起來是一條深色）
  for (let i = 0; i < 7 && !omit.has('fence'); i++) {             // 鏡頭在院子裡面的地點（體能課、操場、看動物）不要前面那一排籬笆
    put('fence', () => props.fence(i), GATE_X - 4.3 - 2.3 - i * 4.5, GATE_Z, { yaw: (i % 2 ? 0.1 : -0.1), seed: 300 + i });
    put('fence', () => props.fence(i + 2), GATE_X + 4.3 + 2.3 + i * 4.5, GATE_Z, { yaw: (i % 2 ? -0.1 : 0.1), seed: 320 + i });
  }

  // 其他地方的填充：固定的格子、每格自己的種子（鏡頭換了也長在同一個地方）
  const pathDist = (x, z) => { let d = 1e9; for (let s = -5; s <= 5; s += 0.25) d = Math.min(d, Math.hypot(x - pathX(z + s), s)); return d; };
  const KINDS = { bush: props.bush, flowers: props.flowers, tuft: props.tuft, pebble: props.pebble };
  const LOW = ['flowers', 'tuft', 'pebble', 'flowers', 'tuft'], ANY = ['bush', 'flowers', 'tuft', 'bush', 'pebble', 'flowers'];
  const variants = {}; for (const k of Object.keys(KINDS)) variants[k] = [1, 2, 3, 4, 5].map((s) => KINDS[k](s * 13 + k.length));
  const free = (x, z, m = 0) => pathDist(x, z) > 2.6 + m && Math.abs(z - GATE_Z) > 1.3 && taken.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + m);
  const cellSeed = (gx, gz) => (Math.imul(Math.round(gx * 10), 73856093) ^ Math.imul(Math.round(gz * 10), 19349663) ^ 97) >>> 0;
  const snap = (v) => Math.floor(v / 3.3) * 3.3;
  const density = clean ? 0 : shot.filler ?? 1;                                // 地點可以把填充調稀（東西要大、要點得到的近景用 0.6 左右）
  for (let gz = snap(H.zTop + oz - 5); gz <= H.zBot + oz + 4; gz += 3.3) for (let gx = snap(ox - H.halfAt(gz - oz) - 3); gx <= ox + H.halfAt(gz - oz) + 3; gx += 3.3) {
    const rnd = P2.rng(cellSeed(gx, gz));
    const x = gx + (rnd() - 0.5) * 2.2, z = gz + (rnd() - 0.5) * 2.2, inYard = z < GATE_Z && z > YARD.z0;
    if (rnd() < 1 - (inYard ? 0.25 : 0.62) * density || !free(x, z, 0.6)) continue;
    const low = inYard || (z > 1 && pathDist(x, z) < 6);            // 步道旁邊不放高的東西，才不會擋住角色
    const n = low ? 1 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 2), list = low ? LOW : ANY, kinds = [];
    while (kinds.length < n) { const k = list[Math.floor(rnd() * list.length)]; if (!kinds.includes(k)) kinds.push(k); }
    kinds.forEach((k, i) => {
      const px = x + (i - (n - 1) / 2) * 1.9 + (rnd() - 0.5) * 0.6, pz = z + (i % 2) * 0.9 - 0.4, v = variants[k][Math.floor(rnd() * 5)];
      if (!free(px, pz, 0.3) || (pz < GATE_Z) !== inYard) return;
      put('filler', () => v, px, pz, { yaw: (rnd() - 0.5) * 0.6, sway: k === 'pebble' ? 0 : 0.5 });
      taken.push([px, pz, 0.9]);
    });
  }
  // 最下面壓著畫面邊緣、糊糊的大東西（讓整個世界看起來像小模型）；放在兩個角，中間留給可以點的
  for (const [f, dz, kind, s] of omit.has('edge') ? [] : [[-1.02, 3, 'tree', 41], [1.0, 3.4, 'tree', 46]]) {
    const z = H.zBot + dz, x = H.frame.cx + f * H.frame.half(z);
    put('edge', () => (kind === 'tree' ? props.tree(s, s === 46) : props.bush(s)), x + ox, z + oz, { sway: 0.6, slotted: kind === 'tree' && !H.look.plain });   // 平塗的畫法不畫交叉的那一片（沒有模糊蓋著，看起來是一塊深色）
  }
}
