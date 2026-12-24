// 把一個地點畫出來、拆開、存檔（python tools/paper-scenes.py 會開這一頁；不用手動開）。
//   ?routine=kindergarten&places=gate,yard        一個地點畫完自己換下一個
//   ?routine=kindergarten&places=gate&look        只看不存（調位置的時候用）
// 一個地點輸出：背景（地面＋不能點的東西和它們的影子）、每一樣可以點的東西各一張去背圖（含 alts）和它自己的影子、位置表、對照圖。
// 位置不是算出來的：每一樣東西單獨畫在透明的畫布上，有顏色的範圍就是它的框，所以跟整張場景一定對得上。
// cast（2026-12-13，幼稚園的同學）：一個位置輪流站不同的人。shots.js 那一筆寫 cast: ['rabbit', 'pig', …]、make: (kind) => …；每個 kind 各畫一張
// （檔名 routine_{情境}_{地點}_{位置}_{kind}），第一個是主圖（對照圖、整張比對、影子都用它），位置表那一筆多一個 cast: { kind: { art, u, v, w, h } }，
// 而且那一筆自己的 art／u／v／w／h 就是第一個 kind 的。每個 kind 各檢查一次大小、安全區、三個角；跟別的東西比重疊時用所有 kind 的框合起來比。
// 照顧小熊的四個房間（routine＝care）也是這裡畫的：那邊的 things 不是拿來點的，是「疊在 App 小熊前面的那幾片」（still: true，不檢查點不點得到）；
// marks 是畫進背景、但要知道它在哪的東西（放工具的櫃子：它的每一格會寫進位置表的 slots）；bear 是 App 的小熊要站的框，原樣寫進位置表。
import { createHarness2D } from './harness-2d.js';
import { Shots } from './shots.js';
import { setStyle, DOLL_UNIT } from './props.js';

const q = new URLSearchParams(location.search), routine = q.get('routine'), places = (q.get('places') || '').split(',').filter(Boolean), index = Number(q.get('i')) || 0;
const DOLLS = q.has('dolls');                                              // 只補位置表的骨架欄位（--dolls），圖一張都不重畫
const LOOK = q.has('look'), W = 2048, HH = 1152, UNIT = W / 1600;          // 輸出的大小；UNIT＝App 的一個畫布單位是幾個像素
const MIN_ART = 110, MIN_HIT = 160, SAFE = [0.15, 0.85];                   // 畫布單位；安全區是 4:3 的平板裁掉兩邊之後還看得到的範圍
// 三個角的鈕。地點可以寫 corners: ['top-right', …]＝只有這幾個角有鈕（首頁的房間：不是每一間都有左右箭頭）；沒寫就是三個都檢查
const CORNERS = [['右上（回家鈕）', (u, v) => u > 0.75 && v > 0.78, 'top-right'], ['右下（下一個）', (u, v) => u > 0.75 && v < 0.22, 'bottom-right'], ['左下（上一個）', (u, v) => u < 0.25 && v < 0.22, 'bottom-left']];
// 畫法：paper＝原本的剪紙（牛皮紙的顆粒、紙的厚度、前後景模糊）；soft＝往 App 靠（平塗、淡色、沒有顆粒和模糊、影子很輕；照顧小熊的房間在用）；
// sticker＝soft 再加一圈白邊；flat＝更乾淨的平塗（出去玩在用，見下面）。
// 網址 ?style= 可以臨時換（試看用）；沒寫就用 shots.js 那個情境的 style，再沒有就是 paper。
const SOFT = { grade: 'contrast(0.86) brightness(1.12) saturate(1.08)', shadow: '#5b5470',
  look: { paper: { color: '#ffffff', fibres: 0, mottle: 0, grain: 0, tooth: 0, inclusions: 0 }, tooth: 0, rim: 0, base: 0, shade: 0, shadow: 0.16, contact: 0.42, vignette: 0, washes: 0, groundQ: 44, plain: true } };
const STYLES = {
  paper: { harness: {}, view: {}, props: {} },
  soft: { harness: SOFT, view: { maxBlur: 0.01 }, props: { finish: false, layer: { shadow: 0.35, lip: 0, shade: 0 } } },
  sticker: { harness: { ...SOFT, look: { ...SOFT.look, outline: 0.09 } }, view: { maxBlur: 0.01 }, props: { finish: false, layer: { shadow: 0.35, lip: 0, shade: 0 } } },
  // flat＝出去玩在用（2026-12-12，使用者看過對照圖定的）：比 soft 再往 App 靠——地上不撒草和花、沒有草叢和角落的大樹、影子只剩腳下一小團。
  // look.clean 是給世界檔（world-*.js）看的旗子：「地面只有幾塊乾淨的顏色」。鏡頭的角度不放在畫法裡（畫法的 view 最後才蓋，地點就改不了），放在情境或地點的 view。
  flat: { harness: { ...SOFT, look: { ...SOFT.look, clean: true, shadow: 0, contact: 0.3 } }, view: { maxBlur: 0.01 }, props: { finish: false, layer: { shadow: 0, lip: 0, shade: 0 } } },
};
/** 地點自己的 tint（canvas 的濾鏡字串）換成九個數字的顏色矩陣，寫進位置表的 tone：角色的零件圖是每個地點共用的，App 載進來再照這個調。沒有 tint 回 null。 */
function toneOf(tint) {
  if (!tint) return null;
  const L = [0.2126, 0.7152, 0.0722], mix = (k, row) => row.map((v) => v * k), times = (A, B) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]));
  const kinds = {
    brightness: (v) => [v, 0, 0, 0, v, 0, 0, 0, v],
    saturate: (v) => [0, 1, 2].flatMap((r) => mix(1 - v, L).map((x, c) => x + (r === c ? v : 0))),
    sepia: (v) => [0.393, 0.769, 0.189, 0.349, 0.686, 0.168, 0.272, 0.534, 0.131].map((x, i) => x * v + (i % 4 ? 0 : 1 - v)),
  };
  let m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (const [, name, value] of tint.matchAll(/([a-z-]+)\(([\d.]+)\)/g)) { if (!kinds[name]) throw new Error('tint 裡有骨架不會換算的濾鏡：' + name); m = times(kinds[name](Number(value)), m); }
  return m.map((v) => +v.toFixed(4));
}
const logEl = document.getElementById('log'), lines = [];
const say = (s) => { lines.push(s); logEl.textContent = lines.join('\n'); };
const post = (path, body, type) => (LOOK ? Promise.resolve() : fetch(path, { method: 'POST', body, headers: type ? { 'Content-Type': type } : {} }).then((r) => { if (!r.ok) throw new Error(path + ' → ' + r.status); }));
const blobOf = (cv, type, quality) => new Promise((res) => cv.toBlob(res, type, quality));

async function shoot(placeId) {
  const shot = Shots[routine]?.[placeId];
  if (!shot) throw new Error(`shots.js 裡沒有 ${routine} / ${placeId}`);
  // 試看用（只在 ?look）：?at=x:z 鏡頭對著哪、?move=id:x:z,id:x:z 把幾樣東西換位置——調好了再寫回 shots.js
  if (LOOK && q.get('at')) shot.at = q.get('at').split(':').map(Number);
  if (LOOK && q.get('move')) for (const m of q.get('move').split(',')) { const [id, mx, mz] = m.split(':'), t = (shot.things || []).find((o) => o.id === id); if (t) { t.x = Number(mx); t.z = Number(mz); } }
  const world = await import(`./world-${shot.world}.js`);
  const base = STYLES[q.get('style') || Shots[routine].style || 'paper'];
  if (!base) throw new Error('沒有這種畫法：' + (q.get('style') || Shots[routine].style));
  // 這個情境自己再調的（shots.js 的 look：例如鏡頭拉很近的要印細一點）
  const look = { ...(Shots[routine].look || {}), ...(shot.look || {}) };      // 地點自己也可以再調（鏡頭比別的地點近的）
  const style = Object.keys(look).length ? { ...base, harness: { ...base.harness, look: { ...(base.harness.look || {}), ...look } } } : base;
  setStyle(style.props);
  // 鏡頭：預設 ← 世界 ← 情境（shots.js 那個情境的 view）← 地點 ← 畫法（只管模糊）；?look 的時候網址的 pitch／focus 可以再蓋（試看用，正式跑不吃）
  const tryView = LOOK ? Object.fromEntries(['pitch', 'focus', 'across'].filter((k) => q.get(k)).map((k) => [k, Number(q.get(k))])) : {};
  const VIEW = { pitch: 40, dist: 70, across: 22, focus: 0.5, band: 0.5, ramp: 0.4, maxBlur: 6, ...(world.view || {}), ...(Shots[routine].view || {}), ...(shot.view || {}), ...style.view, ...tryView };
  // 地點自己的光和色調（harness）是照剪紙的畫法調的；平塗的畫法只多加一道 tint
  const tone = base === STYLES.paper ? (shot.harness || {}) : (shot.tint ? { grade: style.harness.grade + ' ' + shot.tint } : {});
  const H = createHarness2D({ ...world.harness, ...style.harness, ...tone, play: false, size: [W, HH], view: VIEW });
  const [ox, oz] = shot.at, things = new Map((shot.things || []).map((t) => [t.id, { ...t }]));
  // 世界固定的東西：跟可以點的同名就先不擺（記下世界原本要怎麼做、放哪，可以點的那一樣沒寫的就用這些）
  const put = (name, make, x, z, o = {}) => {
    const t = things.get(name);
    if (t) { t.make ??= make; t.x ??= x; t.z ??= z; t.yaw ??= o.yaw || 0; return { x: t.x, z: t.z }; }
    const [pts, paint] = make(); H.piece(pts, paint, { x: x - ox, z: z - oz, ...o });
    return { x, z };
  };
  world.build(H, shot, put);
  for (const e of shot.extra || []) put('extra', e.make, e.x, e.z, { yaw: e.yaw || 0, float: !!e.float });
  for (const m of shot.marks || []) { const [pts, paint] = m.make(); H.piece(pts, paint, { x: m.x - ox, z: m.z - oz, float: !!m.float }).mark = m.id; }
  let hero = null;
  for (const t of things.values()) {
    if (!t.make || t.x == null) throw new Error(`${placeId} 的 ${t.id}：沒寫 make／x／z，世界裡也沒有同名的東西`);
    const stand = (make, alt) => { const card = make(), [pts, paint] = card; const p = H.piece(pts, paint, { x: t.x - ox, z: t.z - oz, yaw: t.yaw || 0, float: !!t.float, sharp: true }); p.thing = t.id; p.doll = card.doll || null; if (alt) p.alt = alt; return p; };
    if (t.cast) {                                                          // 輪流站的位置：第一個當主圖，其餘的跟 alts 一樣先藏著、各自單獨畫
      if (t.alts) throw new Error(`${placeId} 的 ${t.id}：cast 和 alts 不能同時寫`);
      if (!Array.isArray(t.cast) || !t.cast.length || new Set(t.cast).size !== t.cast.length) throw new Error(`${placeId} 的 ${t.id}：cast 要是一串不重複的名字`);
      t.piece = stand(() => t.make(t.cast[0])); hero ??= t.piece;
      for (const kind of t.cast.slice(1)) stand(() => t.make(kind), kind);
      continue;
    }
    t.piece = stand(t.make); hero ??= t.piece;
    for (const [alt, make] of Object.entries(t.alts || {})) stand(make, alt);
  }
  H.setHero(hero || H.pieces[0], { parts: [] }); H.start();
  window.__papercraft.step(0.05);
  for (const p of H.pieces) p.spring.reset(1);                              // 每一張卡都立好（不等它慢慢翻起來）

  // 骨架（2026-12-24）：這張卡是哪一隻角色（props.js 的 withDoll），腳底站在畫面的哪裡、一個設計單位佔場景寬多少。
  // 立著的紙卡在畫面上只有等比縮放加垂直壓扁（tilt），所以這三個數字就夠，App 照著把會動的那一隻擺在同一個位置。
  const dollOf = (id, alt = '') => {
    const p = H.pieces.find((o) => o.thing === id && (o.alt || '') === alt);
    if (!p || !p.doll || p.yaw) return null;
    const [bx, by] = H.proj(p.x, 0, p.z), unit = H.proj(p.x + 1, 0, p.z)[0] - bx, { s, up = 0, wear, face, pose, ...rest } = p.doll, tilt = Math.cos(VIEW.pitch * Math.PI / 180);
    return { ...rest, u: +(bx / W).toFixed(4), v: +(1 - (by - up * unit * tilt) / HH).toFixed(4), k: +(unit * s * DOLL_UNIT.k / W).toFixed(7), ...(wear && wear.length ? { wear } : {}), ...(face ? { face } : {}), ...(pose ? { pose } : {}) };
  };
  if (DOLLS) {
    const found = {};
    let n = 0;
    for (const t of things.values()) {
      const kinds = t.cast ? t.cast.map((kind, i) => [kind, dollOf(t.id, i ? kind : '')]) : [], alts = Object.keys(t.alts || {}).map((alt) => [alt, dollOf(t.id, alt)]);
      found[t.id] = { doll: dollOf(t.id), alts: Object.fromEntries(alts), cast: Object.fromEntries(kinds) };
      n += (t.cast ? kinds : [['', found[t.id].doll], ...alts]).filter(([, d]) => d).length;
    }
    await post(`/dolls/${routine}/${placeId}`, JSON.stringify({ things: found, tone: toneOf(shot.tint) }), 'application/json');
    const text = `${routine} / ${placeId}：${n} 個樣子有骨架（只補位置表，圖沒有動）`;
    say(text); await post('/report', JSON.stringify({ place: placeId, ok: true, text }), 'application/json');
    return;
  }

  const cv = H.canvas, g = cv.getContext('2d', { willReadFrequently: true });
  const copy = (x = 0, y = 0, w = cv.width, h = cv.height) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, w, h); return c; };
  H.render({ shadow: (p) => !p.alt, card: (p) => !p.alt }); const full = copy();
  H.render({ shadow: (p) => !p.alt && !p.thing, card: (p) => !p.alt && !p.thing }); const bg = copy();
  const boxOf = (mine, shadow = false) => {                                 // 只畫 mine(p) 的那幾張卡（或只畫影子），回有顏色的範圍
    H.render({ ground: false, vignette: false, shadow: (p) => shadow && mine(p), card: (p) => !shadow && mine(p) });
    const d = g.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
    for (let y = 0; y < cv.height; y++) for (let x = 0, i = y * cv.width * 4 + 3; x < cv.width; x++, i += 4) if (d[i] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
  };
  const alone = (id, alt, shadow = false) => {                              // 單獨畫一樣東西（或只畫它的影子），回它的圖和框
    const b = boxOf((p) => p.thing === id && (p.alt || '') === alt, shadow);
    if (!b) { if (shadow) return null; throw new Error(`${placeId} 的 ${id}${alt ? '（' + alt + '）' : ''}：畫出來是空的（跑到畫面外面了？）`); }
    const { x0, y0, x1, y1 } = b;
    return { img: copy(x0, y0, x1 - x0, y1 - y0), x0, y0, x1, y1, art: `routine_${routine}_${placeId}_${id}${alt ? '_' + alt : ''}${shadow ? '_shadow' : ''}`,
      u: +((x0 + x1) / 2 / W).toFixed(4), v: +(1 - y1 / HH).toFixed(4), w: +((x1 - x0) / W).toFixed(4), h: +((y1 - y0) / HH).toFixed(4) };
  };
  const list = [...things.values()].sort((a, b) => a.piece.z - b.piece.z || a.piece.id - b.piece.id);   // 遠的先畫
  // 櫃子的每一格（cells：[左, 下, 右, 上]，是櫃子那張圖的比例）在畫面上的哪裡
  const slots = [], r4 = (n) => +n.toFixed(4);
  for (const m of shot.marks || []) {
    const b = boxOf((p) => p.mark === m.id); if (!b) throw new Error(`${placeId} 的 ${m.id}：畫出來是空的`);
    for (const [cx0, cy0, cx1, cy1] of m.cells || []) { const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      slots.push({ u: r4((b.x0 + bw * (cx0 + cx1) / 2) / W), v: r4(1 - (b.y1 - bh * cy0) / HH), w: r4(bw * (cx1 - cx0) / W), h: r4(bh * (cy1 - cy0) / HH) }); }
  }
  const out = list.map((t, order) => {
    const o = { id: t.id, order, still: !!t.still, main: alone(t.id, ''), shadow: alone(t.id, '', true), alts: Object.fromEntries(Object.keys(t.alts || {}).map((alt) => [alt, alone(t.id, alt)])), cast: null };
    if (t.cast) {                                                          // 主圖的檔名也帶 kind（影子不帶：同一個位置共用一張）
      o.main.art = `routine_${routine}_${placeId}_${t.id}_${t.cast[0]}`;
      o.cast = { [t.cast[0]]: o.main, ...Object.fromEntries(t.cast.slice(1).map((kind) => [kind, alone(t.id, kind)])) };
    }
    return o;
  });

  // ---- 檢查 ---------------------------------------------------------------------------------------------------------
  const problems = [], notes = [];
  const comp = document.createElement('canvas'); comp.width = W; comp.height = HH; const cg = comp.getContext('2d', { willReadFrequently: true });
  cg.drawImage(bg, 0, 0); for (const o of out) if (o.shadow) cg.drawImage(o.shadow.img, o.shadow.x0, o.shadow.y0);
  for (const o of out) cg.drawImage(o.main.img, o.main.x0, o.main.y0);
  const fg = full.getContext('2d', { willReadFrequently: true });
  for (const o of out) {
    const m = o.main, wU = (m.x1 - m.x0) / UNIT, hU = (m.y1 - m.y0) / UNIT;
    const a = fg.getImageData(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0).data, b = cg.getImageData(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0).data;
    let sum = 0; for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    const diff = sum / (a.length / 4) / 3;
    const hitOf = (r) => { const w = (r.x1 - r.x0) / UNIT, h = (r.y1 - r.y0) / UNIT; return { x0: (r.x0 + r.x1) / 2 / UNIT - Math.max(w, MIN_HIT) / 2, x1: (r.x0 + r.x1) / 2 / UNIT + Math.max(w, MIN_HIT) / 2, y1: r.y1 / UNIT, y0: r.y1 / UNIT - Math.max(h, MIN_HIT) }; };
    const looks = o.cast ? Object.entries(o.cast) : [['', m]];               // 這個位置會出現的每一種樣子（沒有 cast 就只有主圖）
    o.hit = looks.map(([, r]) => hitOf(r)).reduce((A, B) => ({ x0: Math.min(A.x0, B.x0), x1: Math.max(A.x1, B.x1), y0: Math.min(A.y0, B.y0), y1: Math.max(A.y1, B.y1) }));
    notes.push(`  ${o.id.padEnd(10)} ${Math.round(wU)}×${Math.round(hU)} 單位  位置 u=${m.u} v=${m.v}  跟整張比差 ${diff.toFixed(1)}${o.cast ? '  （主圖 ' + looks[0][0] + '）' : ''}`);
    if (o.cast) for (const [kind, r] of looks.slice(1)) notes.push(`    ${kind.padEnd(10)} ${Math.round((r.x1 - r.x0) / UNIT)}×${Math.round((r.y1 - r.y0) / UNIT)} 單位  位置 u=${r.u} v=${r.v}`);
    if (diff > 12) problems.push(`${o.id}：照位置擺回去跟整張場景差 ${diff.toFixed(1)}（> 12）——被不能點的東西擋到了，或它擋到別的`);
    if (o.still) continue;                                                 // 不是拿來點的：下面那些只跟「點不點得到」有關
    for (const [kind, r] of looks) {                                       // 每一種樣子各檢查一次
      const who = kind ? `${o.id}（${kind}）` : o.id, rw = (r.x1 - r.x0) / UNIT, rh = (r.y1 - r.y0) / UNIT;
      if (Math.min(rw, rh) < MIN_ART) problems.push(`${who}：畫出來只有 ${Math.round(rw)}×${Math.round(rh)} 單位，最短邊要 ${MIN_ART} 以上`);
      if (r.x0 / W < SAFE[0] || r.x1 / W > SAFE[1]) problems.push(`${who}：超出安全區（左右要在 ${SAFE[0]}～${SAFE[1]}，現在 ${(r.x0 / W).toFixed(3)}～${(r.x1 / W).toFixed(3)}），4:3 的平板上會被裁到`);
      if (r.y0 < 0 || r.y1 > HH - 2) problems.push(`${who}：碰到畫面上下邊`);
      for (const [name, inside, key] of CORNERS) if (!shot.corners || shot.corners.includes(key)) for (const [x, y] of [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]]) if (inside(x / W, 1 - y / HH)) { problems.push(`${who}：進到${name}那個角了`); break; }
    }
    for (const [alt, r] of Object.entries(o.alts)) if (Math.abs(r.u - m.u) > 0.03 || Math.abs(r.v - m.v) > 0.03) notes.push(`  （${o.id} 的 ${alt} 位置跟原本差比較多：u=${r.u} v=${r.v}）`);
  }
  const area = (r) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    if (out[i].still || out[j].still) continue;
    const A = out[i].hit, B = out[j].hit, over = area({ x0: Math.max(A.x0, B.x0), x1: Math.min(A.x1, B.x1), y0: Math.max(A.y0, B.y0), y1: Math.min(A.y1, B.y1) });
    if (over > 0.25 * Math.min(area(A), area(B))) problems.push(`${out[i].id} 和 ${out[j].id}：點得到的範圍重疊 ${Math.round(over / Math.min(area(A), area(B)) * 100)}%（上限 25%）`);
    const cx = (A.x0 + A.x1) / 2, cy = (A.y0 + A.y1) / 2;
    if (cx > B.x0 && cx < B.x1 && cy > B.y0 && cy < B.y1) problems.push(`${out[i].id} 的正中間被前面的 ${out[j].id} 蓋住，點不到`);
  }
  // 對照圖：擺回去的樣子＋每一樣點得到的範圍
  cg.lineWidth = 3; cg.font = '28px sans-serif';
  for (const o of out) { if (o.still) continue; cg.strokeStyle = 'rgba(255,40,40,0.9)'; cg.strokeRect(o.hit.x0 * UNIT, o.hit.y0 * UNIT, (o.hit.x1 - o.hit.x0) * UNIT, (o.hit.y1 - o.hit.y0) * UNIT); cg.fillStyle = '#b00'; cg.fillText(o.id, o.hit.x0 * UNIT + 6, o.hit.y0 * UNIT + 30); }
  cg.strokeStyle = 'rgba(40,90,255,0.8)'; cg.setLineDash([14, 10]); cg.strokeRect(SAFE[0] * W, 0, (SAFE[1] - SAFE[0]) * W, HH);   // 4:3 看得到的範圍
  const cornerOn = (key) => !shot.corners || shot.corners.includes(key);
  if (cornerOn('top-right')) cg.strokeRect(0.75 * W, 0, 0.25 * W, 0.22 * HH); if (cornerOn('bottom-right')) cg.strokeRect(0.75 * W, 0.78 * HH, 0.25 * W, 0.22 * HH); if (cornerOn('bottom-left')) cg.strokeRect(0, 0.78 * HH, 0.25 * W, 0.22 * HH);
  cg.setLineDash([]); cg.strokeStyle = 'rgba(20,150,60,0.9)';                                                             // 綠框：放工具的每一格、App 的小熊站的框
  for (const s of slots) cg.strokeRect((s.u - s.w / 2) * W, (1 - s.v - s.h) * HH, s.w * W, s.h * HH);
  if (shot.bear) { const [u0, v0, u1, v1] = shot.bear; cg.strokeRect(u0 * W, (1 - v1) * HH, (u1 - u0) * W, (v1 - v0) * HH); cg.strokeStyle = 'rgba(20,150,60,0.5)'; cg.strokeRect((u0 + (u1 - u0) * 0.27) * W, (1 - v0 - (v1 - v0) * 0.9) * HH, (u1 - u0) * 0.46 * W, (v1 - v0) * 0.8 * HH); }

  // ---- 存 -----------------------------------------------------------------------------------------------------------
  const half = (c) => { const s = document.createElement('canvas'); s.width = Math.max(1, Math.round(c.width / 2)); s.height = Math.max(1, Math.round(c.height / 2)); s.getContext('2d').drawImage(c, 0, 0, s.width, s.height); return s; };
  // 沒過就不存：圖先留在手上，檢查都過了才一次送出去（不然重排到一半，web/assets 裡會是新圖配舊的位置表）
  let bytes = 0; const pending = []; const save = async (name, canvas, quality) => { const b = await blobOf(canvas, 'image/webp', quality); bytes += b.size; pending.push([`/save/${name}.webp`, b]); };
  const rig = { bg: `routine_${routine}_${placeId}_bg`, tilt: +Math.cos(VIEW.pitch * Math.PI / 180).toFixed(4), ...(shot.tint ? { tone: toneOf(shot.tint) } : {}), pieces: [], ...(slots.length ? { slots } : {}), ...(shot.bear ? { bear: shot.bear } : {}) };   // tilt：立著的紙卡在畫面上被壓扁成幾倍高（轉的東西要先還原再轉）
  await save(rig.bg, bg, 0.86);
  for (const o of out) {
    const entry = ({ art, u, v, w, h }, alt = '') => { const doll = dollOf(o.id, alt); return { art, u, v, w, h, ...(doll ? { doll } : {}) }; };
    await save(o.main.art, o.main.img, 0.92);
    if (o.shadow) await save(o.shadow.art, half(o.shadow.img), 0.8);          // 影子本來就是糊的，存一半大
    const alts = {}; for (const [alt, r] of Object.entries(o.alts)) { await save(r.art, r.img, 0.92); alts[alt] = entry(r, alt); }
    const cast = {}; for (const [kind, r] of Object.entries(o.cast || {})) { if (r !== o.main) await save(r.art, r.img, 0.92); cast[kind] = entry(r, r === o.main ? '' : kind); }
    rig.pieces.push({ id: o.id, ...entry(o.main), order: o.order, ...(o.shadow ? { shadow: entry(o.shadow, '-') } : {}), ...(Object.keys(alts).length ? { alts } : {}), ...(o.cast ? { cast } : {}) });
  }
  await post(`/check/${routine}_${placeId}.png`, await blobOf(comp, 'image/png'));
  if (!problems.length) { for (const [path, b] of pending) await post(path, b); await post(`/rig/${routine}/${placeId}`, JSON.stringify(rig), 'application/json'); }
  const report = [`${routine} / ${placeId}：${out.length} 樣可以點的，圖共 ${Math.round(bytes / 1024)} KB，場景裡 ${H.pieces.length} 張紙卡`, ...notes,
    problems.length ? '  沒過（圖和位置表都沒有動）：\n' + problems.map((p) => '    ✗ ' + p).join('\n') : '  都過了'].join('\n');
  say(report); await post('/report', JSON.stringify({ place: placeId, ok: !problems.length, text: report }), 'application/json');
  window.__shoot = { place: placeId, ok: !problems.length, problems, notes, rig, full, comp, bg, out };   // bg、out：?look 的時候拿來拼「每個 kind 站進去」的對照圖
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(comp, 0, 0);               // 畫面上留著對照圖
}

try {
  await shoot(places[index]);
  if (index + 1 < places.length && !LOOK) { q.set('i', index + 1); location.search = q.toString(); }
  else { await post('/done', '{}', 'application/json'); window.__shootDone = true; }
} catch (e) {
  say('出錯了：' + (e.stack || e)); window.__shoot = { ok: false, error: String(e) };
  await post('/report', JSON.stringify({ place: places[index], ok: false, text: `${routine} / ${places[index]}：出錯了：${e.message}` }), 'application/json').catch(() => {});
  await post('/done', '{}', 'application/json').catch(() => {});
}
