// 自動走一遍三、四年級模組的營地（2026-12-25）：在背景用看不到視窗的瀏覽器，真的點、真的拖，確認 3D 營地沒有偷偷退回 2D、
// 每個固定物、面板、佈置都正常，每一步之後 __g34.errors 和 game.layout().problems 都是空的。
//
//     node tools/g34-camp-check.mjs                  走三輪；都好印「都過了。」結束碼 0，有一項不過列出來、結束碼 1
//       --port N        用已經開著的伺服器（要能開 /src/modules/grade34/），不自己開
//       --size 1024x768 螢幕大小（預設 1600x900）
//       --only 段名     只走這幾段（逗號隔開）：輪名 3d,2d,nogl,gl1,noambient,nomodel,toon0,gl1all,toonbad；或段名 boot,fixed,panels,decorate,fingers,carry,nav,acts,models,full
//                       （models＝S3b 五件立體擺設，在 3d、gl1 兩輪走；nomodel 那一輪是 ?nomodel 五件照舊用看板）
//                       （carry＝S2 舉在頭上搬，只在 3d、gl1 兩輪走）
//                       （開機和放進存檔那兩步一定會走）
//       --shots 資料夾  每一步存一張截圖
//       --verbose       每一步多印幾行細節
//       --inject 名字   自我測試：故意搞壞一處，看這支會不會紅（renderer＝假裝退回 2D、errors＝塞一筆錯、panel＝告示板面板不開、
//                       shader＝塞一個故意寫錯的 shader 材質進 3D 場景，要被 __g34.errors 抓到）
//
// 四輪：
//   3d    ?debug          營地要真的是 3D（game.renderer === '3d'），不是就整輪算失敗——這支存在的理由就是不讓「偷偷退回 2D」過關
//   2d    ?debug&camp2d   舊的 2D 版，跑兩邊都有的那些步驟（同一段程式）
//   nogl  ?debug&nogl     假裝建不起 WebGL：要退回 2D、fallback 有寫原因、告示板走得到
//   gl1   ?debug&webgl1   強制 WebGL 1（舊 iPad 的寫法要在這裡編得過）：renderer 要是 3d、view3d.webgl2 要是 false、errors 空，走跟 3d 那一輪一樣的步驟
//   nomodel ?debug&nomodel  （S3b）五件立體擺設照舊畫看板：world.models 是 null、看板畫著、點得到
// 每一輪最後印「畫了多少」：draw call 最大值、三角形數、frameInfo.avgMs（不含畫圖的 JS 毫秒，headless 桌機）。只印；三角形超過 10 萬、avgMs 超過 4 標警告（不算失敗），draw call 照舊 ≤ 120。
// 自己開一個本機伺服器（空的埠）和一個用完就丟設定檔的 Chrome／Edge，走完只關自己開的那兩個；不需要 npm，要 Node 22 以上。
// 手指是 Chrome 除錯協定的滑鼠事件（跟真的手指一樣會變成 PointerEvent，Pixi 收得到），座標用 game.center／world.screenOfPoint。
// 它看不到好不好看、運鏡順不順、拖起來的手感，也不是 iPad。
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const flag = name => args.includes('--' + name);
const [WIDTH, HEIGHT] = option('size', '1600x900').split('x').map(Number);
const ONLY = option('only') ? option('only').split(',') : null;
const INJECT = option('inject', '');
const SHOTS = option('shots') ? join(process.cwd(), option('shots')) : '';
const VERBOSE = flag('verbose');
const PATH = '/src/modules/grade34/';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const cleanups = [];
let cleaned = false;
const say = text => console.log(text);

// ---------- 開伺服器和瀏覽器（照 web-check.mjs） ----------

const freePort = () => new Promise((ok, no) => {
    const s = createServer();
    s.on('error', no);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

/** 連它生的子行程一起收（照自己記的 PID，不會碰到別人開的）。 */
function killTree(child) {
    if (child.exitCode !== null) return;
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    else child.kill('SIGKILL');
}

function findBrowser() {
    const list = process.platform === 'win32'
        ? ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe'].flatMap(tail =>
            ['ProgramFiles', 'ProgramFiles(x86)', 'LocalAppData'].map(k => process.env[k] && join(process.env[k], tail)))
        : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
    return list.find(p => p && existsSync(p));
}

async function startServer() {
    const port = await freePort();
    const child = spawn('python', [join(REPO, 'tools', 'web-serve.py'), String(port), join(REPO, 'web'), '--no-sync'],
        { stdio: 'ignore', windowsHide: true });
    cleanups.push(() => killTree(child));
    await waitSite('http://localhost:' + port);
    return 'http://localhost:' + port;
}
async function waitSite(site) {
    for (let i = 0; i < 100; i++) {
        try { if ((await fetch(site + PATH + 'index.html')).ok) return; } catch (e) { /* 還沒好 */ }
        await sleep(100);
    }
    throw new Error('連不上伺服器 ' + site);
}

async function startBrowser() {
    const exe = findBrowser();
    if (!exe) throw new Error('找不到 Chrome 或 Edge');
    const base = join(REPO, 'Builds');
    mkdirSync(base, { recursive: true });
    const profile = mkdtempSync(join(base, 'g34-camp-check-'));
    const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
        '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--window-size=' + WIDTH + ',' + HEIGHT,
        '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', 'about:blank'],
    { stdio: 'ignore', windowsHide: true });
    cleanups.push(() => {
        killTree(child);
        for (let i = 0; i < 20 && existsSync(profile); i++) {
            try { rmSync(profile, { recursive: true, force: true }); } catch (e) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); }
        }
    });
    const file = join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !existsSync(file); i++) await sleep(100);
    await sleep(200);
    const port = readFileSync(file, 'utf8').split('\n')[0].trim();
    const pages = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
    return pages.find(p => p.type === 'page').webSocketDebuggerUrl;
}

/** Chrome 的除錯協定：send(方法, 參數) 回結果。 */
async function connect(address, onEvent) {
    const socket = new WebSocket(address);
    await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = () => no(new Error('連不上瀏覽器')); });
    let id = 0;
    const waiting = new Map();
    socket.onmessage = e => {
        const m = JSON.parse(e.data);
        if (!m.id) { onEvent(m.method, m.params); return; }
        const w = waiting.get(m.id);
        waiting.delete(m.id);
        if (m.error) w.no(new Error(m.error.message)); else w.ok(m.result);
    };
    return (method, params = {}) => new Promise((ok, no) => {
        waiting.set(++id, { ok, no });
        socket.send(JSON.stringify({ id, method, params }));
    });
}

// ---------- 放進網頁裡的小工具（window.__c；注意：這個函式會被轉成字串送進網頁，裡面不能用外面的變數） ----------

function pageTools() {
    const game = () => window.__g34.screens.camp.game;
    const CG = '/src/modules/grade34/campgrid.js';
    const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    window.__c = {
        /** 網頁自己的 requestAnimationFrame 有沒有在跑（沒有的話要自己推時鐘） */
        rafRuns() {
            return new Promise(done => {
                let n = 0, over = false;
                const t0 = performance.now();
                const f = () => { n++; if (performance.now() - t0 > 400) { if (!over) { over = true; done(n > 4); } } else requestAnimationFrame(f); };
                requestAnimationFrame(f);
                setTimeout(() => { if (!over) { over = true; done(n > 4); } }, 900);
            });
        },
        drive() { if (!window.__c._iv) window.__c._iv = setInterval(() => window.__g34.pixi.ticker.update(performance.now()), 16); },
        ready() { return !!(window.__g34 && window.__g34.nav && window.__g34.nav.current && window.__g34.screens && window.__g34.screens.camp && window.__g34.screens.camp.game && !document.getElementById('loading')); },
        state() {
            const g = game(), st = g.world && g.world.stage, cv = st && st.canvas;
            return {
                current: window.__g34.nav.current, renderer: g.renderer, fallback: g.fallback,
                bgAlpha: window.__g34.pixi.renderer.background.alpha,
                canvas: cv ? getComputedStyle(cv).display : null,
                calls: g.view3d ? g.view3d.calls : null, lost: g.view3d ? !!g.view3d.lost : null, webgl2: g.view3d ? g.view3d.webgl2 : null
            };
        },
        /** 這一刻畫了多少：draw call、三角形、frameInfo（最近 120 幀的 JS 毫秒）、每一段平均。 */
        sample() {
            const g = game(), v = g.view3d, f = g.world && g.world.frameInfo;
            if (!v) return null;
            return { calls: v.calls, triangles: v.triangles, webgl2: v.webgl2, avgMs: f ? f.avgMs : null, maxMs: f ? f.maxMs : null, renderMs: f ? f.renderMs : null, steps: f ? f.steps : null, frames: f ? f.frames : 0 };
        },
        /** 把存檔清掉、記一批過關（full＝每一關三顆星；不然只記一部分，留著「下一關」「再試一次」）。 */
        async seed(full) {
            const { GAMES } = await import('/src/modules/grade34/games.js');
            const { Save } = window.__g34;
            Save.reset();
            for (const g of GAMES) {
                g.levels.forEach((_, i) => {
                    let stars = 0;
                    if (full) stars = 3;
                    else if (g.id === 'cubes' || g.id === 'scale') stars = 3;                  // 整座島過完＝有訪客
                    else if (g.id === 'make') stars = i < 12 ? 3 : 0;
                    else if (g.id === 'glyph') stars = i < 10 ? 3 : 0;
                    else if (g.id === 'speak') stars = i < 1 ? 3 : 0;
                    else if (g.id === 'route') stars = i < 1 ? 1 : 0;                           // 一顆星＝「再試一次」
                    if (stars) Save.record(g.id, i, stars);
                });
            }
            return GAMES.map(g => g.id + ':' + g.levels.length).join(' ');
        },
        /** 找一個「今天的三件事裡有這一種」的日子，假裝今天是那天。 */
        dayWith(kind) {
            const { Daily } = window.__g34;
            const d = new Date(2026, 11, 26);
            for (let i = 0; i < 400; i++, d.setDate(d.getDate() + 1)) {
                const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
                Daily.pretend(key);
                if (Daily.tasks().some(t => t.kind === kind)) return key;
            }
            Daily.pretend('');
            return '';
        },
        /** 隊員附近一個走得到、不在任何東西底下的格子，和它在螢幕上的位置（3D）。 */
        async groundPoint(min, max) {
            const cg = await import(CG), g = game(), h = g.hero, W = innerWidth, H = innerHeight;
            const occ = {};
            for (const t of g.items) occ[t.c + ',' + t.r] = t.id;
            let best = null;
            for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) {
                const d = Math.hypot(c + 0.5 - h.x, r + 0.5 - h.y);
                if (d < min || d > max || cg.isBlocked(g.map, c, r, occ)) continue;
                const p = g.world.screenOfPoint(c + 0.5, r + 0.5, 0);
                if (!p) continue;
                const u = p.x / W, v = p.y / H;
                if (u < 0.2 || u > 0.8 || v < 0.3 || v > 0.68) continue;
                const cell = g.cellAt(p.x, p.y);
                if (!cell || cell.c !== c || cell.r !== r || g.pick(p.x, p.y)) continue;
                const score = Math.abs(d - (min + max) / 2);
                if (!best || score < best.score) best = { x: p.x, y: p.y, c, r, score };
            }
            return best;
        },
        /** 佈置時：這一件可以搬去哪幾格（離它至少 2 格、在螢幕中間一帶、真的放得下），由近到遠。 */
        async dropTargets(id) {
            const cg = await import(CG), g = game(), W = innerWidth, H = innerHeight;
            const me = g.cellOf(id), occ = {};
            for (const t of g.items) if (t.id !== id) occ[t.c + ',' + t.r] = t.id;
            for (const k of ['bottle', 'visitor']) if (g.fixed[k]) occ[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k;
            const list = [];
            for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) {
                const d = Math.hypot(c - me.c, r - me.r);
                if (d < 2 || cg.whyNot(g.map, occ, c, r)) continue;
                const p = g.world.screenOfPoint(c + 0.5, r + 0.5, 0);
                if (!p) continue;
                const u = p.x / W, v = p.y / H;
                if (u < 0.22 || u > 0.78 || v < 0.3 || v > 0.62) continue;
                list.push({ c, r, x: p.x, y: p.y, d });
            }
            return list.sort((a, b) => a.d - b.d).slice(0, 8);
        },
        /** S2 截圖用：跟 dropTargets 一樣，但只挑畫面下半（v 0.5～0.8），拖起來的那一份才不會被上面的提示面板蓋住。 */
        async lowTargets(id) {
            const cg = await import(CG), g = game(), W = innerWidth, H = innerHeight;
            const me = g.cellOf(id), occ = {};
            for (const t of g.items) if (t.id !== id) occ[t.c + ',' + t.r] = t.id;
            for (const k of ['bottle', 'visitor']) if (g.fixed[k]) occ[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k;
            const list = [];
            for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) {
                if (Math.hypot(c - me.c, r - me.r) < 2 || cg.whyNot(g.map, occ, c, r)) continue;
                const p = g.world.screenOfPoint(c + 0.5, r + 0.5, 0);
                if (!p || p.x / W < 0.2 || p.x / W > 0.8 || p.y / H < 0.5 || p.y / H > 0.8) continue;
                list.push({ c, r, x: p.x, y: p.y, d: Math.hypot(c + 0.5 - g.hero.x, r + 0.5 - g.hero.y) });
            }
            return list.sort((a, b) => b.d - a.d).slice(0, 8);
        },
        /** 院子外面（放不下）的一格。 */
        async outsideCell() {
            const cg = await import(CG), g = game();
            for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) if (!cg.placeable(g.map, c, r)) return { c, r, why: cg.whyNot(g.map, {}, c, r) };
            return null;
        },
        /** 現在空著的、放得下的一格（佈置用） */
        async freeCell(id) {
            const cg = await import(CG), g = game(), occ = {};
            for (const t of g.items) if (t.id !== id) occ[t.c + ',' + t.r] = t.id;
            for (const k of ['bottle', 'visitor']) if (g.fixed[k]) occ[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k;
            const me = g.cellOf(id);
            let best = null;
            for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) {
                if (cg.whyNot(g.map, occ, c, r)) continue;
                const d = Math.hypot(c - me.c, r - me.r);
                if (d > 0 && (!best || d < best.d)) best = { c, r, d };
            }
            return best;
        },
        /** 背包裡的擺設一件一件放到「放得下、不擋路」的格子，直到地上 80 件（照規則放，不是 takeOut 那條路）。 */
        async fillGround() {
            const cg = await import(CG), g = game(), { Save, Finds } = window.__g34;
            const occ = {};
            for (const t of g.items) occ[t.c + ',' + t.r] = t.id;
            for (const k of ['bottle', 'visitor']) if (g.fixed[k]) occ[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k;
            let n = g.items.length, put = 0;
            for (const id of g.bag) {
                if (n >= cg.GROUND_MAX) break;
                let cell = null;
                for (let r = 0; r < g.map.rows && !cell; r++) for (let c = 0; c < g.map.cols && !cell; c++) if (!cg.whyNot(g.map, occ, c, r)) cell = { c, r };
                if (!cell) break;
                occ[cell.c + ',' + cell.r] = id;
                const spot = cg.spotOfCell(g.map, cell.c, cell.r);
                Save.placeItem(id, spot.u, spot.v);
                n++; put++;
            }
            return put + ' 件，地上共 ' + n + ' 件';
        },
        /** 同一個畫面狀態下，有小東西和把小東西的 group 藏起來時各畫了幾個 draw call。 */
        async ambientCalls() {
            const g = game(), w = g.world, a = w.ambient;
            // three 不畫「數量是 0」的 InstancedMesh，所以有幾種現在有東西，就多幾個 draw call（最多 6）
            const live = () => ['butterfly', 'spark', 'smoke', 'leaf', 'ripple', 'bird'].filter(k => a.positions(k).length > 0).length;
            // 用模擬時間（固定 1/30 秒）推到「至少 5 種同時有東西」（落葉是隨機時間才掉的，不用牆上時鐘等），最多推 20 秒
            a.burst('birds');
            for (let i = 0; i < 600 && live() < 5; i++) w.frame(1 / 30, { render: false });
            w.frame(1 / 60, { render: true });
            const l0 = live(), withIt = g.view3d.calls;
            a.group.visible = false;
            w.frame(0, { render: true });
            const without = g.view3d.calls;
            a.group.visible = true;
            w.frame(0, { render: true });
            return { with: withIt, without, live: [l0, l0] };
        },
        /** 會動的小東西的量測（每一步都推 world.frame，不畫圖）：數量、蝴蝶會動、燃燒的火星、連跑 60 秒。其他的各有自己的一段（ambient*）。 */
        async ambientCheck() {
            const g = game(), w = g.world, a = w.ambient;
            const out = { has: !!a };
            if (!a) return out;
            const adv = (sec, dt = 1 / 60) => { for (let i = 0, n = Math.round(sec / dt); i < n; i++) w.frame(dt, { render: false }); };
            const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
            out.calls = a.info.calls;
            out.counts = a.info.counts;
            const b0 = a.positions('butterfly')[0];
            adv(2);
            const b1 = a.positions('butterfly')[0];
            out.moved = dist(b0, b1);
            // 連跑 60 秒：沒有 NaN、數量不漏不爆
            const mx = { spark: 0, smoke: 0, butterfly: 0, leaf: 0, ripple: 0, bird: 0 };
            let nan = 0, over = [];
            const fc = g.map.places.fire.cells, fx = fc[0] + fc[2] / 2, fz = fc[1] + fc[3] / 2, fireD = { spark: 0, smoke: 0 };     // 火星和煙離營火中心的水平距離最大值
            const lim = { spark: 16, smoke: 3, butterfly: 5, leaf: 4, ripple: 5, bird: 2 };
            for (let i = 0; i < 3600; i++) {
                w.frame(1 / 60, { render: false });
                if (i % 5 === 0) {
                    for (const k of Object.keys(mx)) {
                        const ps = a.positions(k);
                        if (ps.length > mx[k]) mx[k] = ps.length;
                        if (ps.length > lim[k] && !over.includes(k)) over.push(k);
                        for (const p of ps) if (!Number.isFinite(p.x + p.y + p.z) || p.y < 0) nan++;
                        if (k === 'spark' || k === 'smoke') for (const p of ps) fireD[k] = Math.max(fireD[k], Math.hypot(p.x - fx, p.z - fz));
                    }
                }
            }
            out.soak = { max: mx, nan, over, fireD };
            out.stepAvg = w.frameInfo.steps.ambient;         // 最近 120 幀的平均（一次尖峰就會被拉高，只印不判）
            // 每幀毫秒：直接量 ambient.update，30 次一批、15 批取中位數（一次尖峰不會紅，整體變慢才會紅）
            { const per = [], hero = { x: w.hero.x, y: w.hero.y }; let tt = 100;
              for (let b = 0; b < 15; b++) { const t0 = performance.now(); for (let i = 0; i < 30; i++) { tt += 1 / 60; a.update(1 / 60, tt, { hero, cam: hero }); } per.push((performance.now() - t0) / 30); }
              per.sort((x, y) => x - y); out.stepMs = per[7]; out.stepMsMax = per[14]; }
            out.triangles = a.info.triangles;
            return out;
        },
        /** 隊員貼到蝴蝶旁邊：蝴蝶被放到帳篷、營火、告示板旁邊和固定物邊界帶（離固定物 0.35～0.449）的各種位置，隊員從隨機角度貼臉 N 次，
         *  1 秒後要往離開隊員的方向多出 0.9 格以上（畫出來的位置有 ±0.11 的飄動，所以門檻比 1 格少一點）、整段路沒有貼進固定物 0.15 以內；對照：隊員在遠處時 1 秒內只是慢慢飄。 */
        async ambientScare(N) {
            N = N || 200;
            const g = game(), w = g.world, a = w.ambient, AM = await import('/src/modules/grade34/camp3d/ambient3d.js');
            const adv = (sec, dt = 1 / 60) => { for (let i = 0, n = Math.round(sec / dt); i < n; i++) w.frame(dt, { render: false }); };
            const keep = { x: w.hero.x, y: w.hero.y }, map = g.map;
            let seed = 20261227; const rng = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
            const grass = (x, z) => { const c = Math.floor(x), r = Math.floor(z); return map.ground[r] && map.ground[r][c] === 'grass' && !map.solid[c + ',' + r] && c >= map.yard.c && r >= map.yard.r && c < map.yard.c + map.yard.cols && r < map.yard.r + map.yard.rows; };
            const nearPlace = (x, z, id) => { const c = map.places[id].cells; return Math.hypot(Math.max(c[0] - x, 0, x - (c[0] + c[2])), Math.max(c[1] - z, 0, z - (c[1] + c[3]))) < 1.6; };
            const pools = { fire: [], tent: [], sign: [], band: [], any: [], mud: [] };
            const mudAt = (x, z) => { const c = Math.floor(x), r = Math.floor(z); return map.ground[r] && map.ground[r][c] !== 'grass' && map.ground[r][c] !== 'water' && !map.solid[c + ',' + r] && c >= map.yard.c && r >= map.yard.r && c < map.yard.c + map.yard.cols && r < map.yard.r + map.yard.rows; };
            for (let x = 2; x < 26; x += 0.05) for (let z = 2; z < 15; z += 0.05) {
                if (mudAt(x, z)) { const dm = AM.solidDist(map, x, z, 1); if (dm >= 0.3 && dm < 0.6) pools.mud.push({ x, z, d: dm }); continue; }
                if (!grass(x, z)) continue;
                const d = AM.solidDist(map, x, z, 1);
                if (d < 0.34) continue;
                const q = { x, z, d };
                for (const id of ['fire', 'tent', 'sign']) if (map.places[id] && nearPlace(x, z, id) && d < 0.9) pools[id].push(q);
                if (d < 0.45) pools.band.push(q);
                if (d >= 0.45 && rng() < 0.01) pools.any.push(q);
            }
            const names = ['fire', 'tent', 'sign', 'band', 'any', 'mud'], per = {}, trials = [];
            let cnt = 0, hit = 0;
            for (let k = 0; k < N; k++) {
                const name = names[k % names.length], pool = pools[name];
                if (!pool.length) { per[name] = per[name] || { n: 0, ok: 0, empty: true }; continue; }
                const pos = pool[Math.floor(rng() * pool.length)], ang = rng() * Math.PI * 2, i = k % 5;
                a.debugPlace(i, pos.x, pos.z);
                const hx = pos.x + Math.cos(ang) * 0.3, hz = pos.z + Math.sin(ang) * 0.3;
                w.hero.place(hx, hz, 0);
                adv(1 / 60);
                const b0 = a.positions('butterfly')[i];
                let close = 0;
                for (let f = 0; f < 60; f++) { w.frame(1 / 60, { render: false }); const q = a.positions('butterfly')[i]; if (AM.nearSolid(map, q.x, q.z, 0.15)) close++; }
                const b2 = a.positions('butterfly')[i], gain = Math.hypot(b2.x - hx, b2.z - hz) - Math.hypot(b0.x - hx, b0.z - hz);
                const rec = per[name] = per[name] || { n: 0, ok: 0, min: 99 };
                rec.n++; if (gain >= 0.9) rec.ok++; rec.min = Math.min(rec.min, gain);
                cnt++; hit += close;
                if (gain < 0.9 || close) trials.push({ name, x: +pos.x.toFixed(2), z: +pos.z.toFixed(2), d: +pos.d.toFixed(2), ang: +ang.toFixed(2), gain: +gain.toFixed(2), close });
            }
            // 對照：隊員在 12 格以外，1 秒內蝴蝶飛多遠
            w.hero.place(keep.x, keep.y, 0);
            adv(4);
            const calm = [];
            for (let rep = 0; rep < 6; rep++) for (let i = 0; i < 5; i++) {      // 6 輪 × 5 隻各量 1 秒，取中位數（單次可能剛好碰到換目標或鏡頭趕上）
                adv(0.3);
                const c0 = a.positions('butterfly')[i];
                adv(1);
                const c1 = a.positions('butterfly')[i];
                calm.push(Math.hypot(c1.x - c0.x, c1.z - c0.z));
            }
            calm.sort((x, y) => x - y);
            const calmMed = calm[Math.floor(calm.length / 2)];
            return { per, pools: Object.fromEntries(names.map(n => [n, pools[n].length])), cnt, close: hit, bad: trials.slice(0, 6), badN: trials.length, calmMax: calmMed, calmTop: calm[calm.length - 1] };
        },
        /** 走真的路徑：點營火 → 走到 → 火星變多（先靜下來量平常最多幾顆，再點、走到，看接下來 1.5 秒最多幾顆）。 */
        async ambientFire() {
            const g = game(), w = g.world, a = w.ambient, wait = ms => new Promise(r => setTimeout(r, ms));
            const adv = (sec, dt = 1 / 60) => { for (let i = 0, n = Math.round(sec / dt); i < n; i++) w.frame(dt, { render: false }); };
            w.follow(null);
            adv(3);
            let base = 0;
            for (let i = 0; i < 90; i++) { adv(1 / 60); base = Math.max(base, a.info.sparks); }
            if (!g.tapThing('fire')) return { ok: false, base };
            await wait(80);
            g.arrive();
            let after = 0;
            for (let i = 0; i < 90; i++) { adv(1 / 60); after = Math.max(after, a.info.sparks); }
            return { ok: true, base, after, sheet: !!g.sheets.fire };
        },
        /** 每一種真的畫出像素：把畫面畫一次、把那一種藏起來再畫一次，比那一個附近的像素。回每個實例：{ on（在畫面裡）, px（差了幾個像素）、bw、bh }。 */
        drawnDiff(kind, R) {
            R = R || 36;
            const w = game().world, a = w.ambient, m = a.group.children.find(c => c.userData.kind === kind), ps = a.positions(kind);
            const out = ps.map(p => ({ s: w.screenOfPoint(p.x, p.z, p.y), on: false, px: 0, bw: 0, bh: 0 }));
            if (!out.length || !m) return out;
            const cv = w.stage.canvas, c2 = document.createElement('canvas');
            c2.width = cv.width; c2.height = cv.height;
            const x2 = c2.getContext('2d', { willReadFrequently: true }), W0 = innerWidth, H0 = innerHeight;
            const shoot = () => { w.frame(0, { render: true }); x2.clearRect(0, 0, c2.width, c2.height); x2.drawImage(cv, 0, 0); };
            const regs = out.map(o => {
                if (!o.s || o.s.x < 0 || o.s.x > W0 || o.s.y < 0 || o.s.y > H0) return null;
                o.on = true;
                const x0 = Math.max(0, Math.round(o.s.x - R)), y0 = Math.max(0, Math.round(o.s.y - R));
                return { x0, y0, w: Math.min(W0, Math.round(o.s.x + R)) - x0, h: Math.min(H0, Math.round(o.s.y + R)) - y0 };
            });
            shoot();
            const A1 = regs.map(r => r && r.w > 0 && r.h > 0 ? x2.getImageData(r.x0, r.y0, r.w, r.h).data : null);
            const was = m.visible;
            m.visible = false;
            shoot();
            m.visible = was;
            regs.forEach((r, i) => {
                if (!A1[i]) return;
                const d2 = x2.getImageData(r.x0, r.y0, r.w, r.h).data;
                let n = 0, bx0 = 1e9, bx1 = -1, by0 = 1e9, by1 = -1;
                for (let k = 0; k < d2.length; k += 4) {
                    if (Math.abs(d2[k] - A1[i][k]) + Math.abs(d2[k + 1] - A1[i][k + 1]) + Math.abs(d2[k + 2] - A1[i][k + 2]) > 24) {
                        n++; const q = k / 4, px = q % r.w, py = Math.floor(q / r.w);
                        if (px < bx0) bx0 = px; if (px > bx1) bx1 = px; if (py < by0) by0 = py; if (py > by1) by1 = py;
                    }
                }
                out[i].px = n; out[i].bw = n ? bx1 - bx0 + 1 : 0; out[i].bh = n ? by1 - by0 + 1 : 0;
            });
            return out;
        },
        /** 每一種都「真的畫出東西」：鏡頭移到營火、花、海邊各看幾秒，每 0.5 秒量一次像素差分，每一種至少要有一次有一個實例差了 ≥ 4 個像素。 */
        async ambientDrawn() {
            const g = game(), w = g.world, a = w.ambient;
            const adv = (sec, dt = 1 / 30) => { for (let i = 0, n = Math.round(sec / dt); i < n; i++) w.frame(dt, { render: false }); };
            const drawn = { spark: 0, smoke: 0, butterfly: 0, leaf: 0, ripple: 0, bird: 0 }, R = { butterfly: 40, spark: 30, smoke: 60, leaf: 40, ripple: 100, bird: 80 };
            const look = (x, z, sec, birds) => {
                w.follow(x, z, { snap: true });
                adv(1);
                if (birds) a.burst('birds');
                for (let t = 0; t < sec; t += 0.5) {
                    adv(0.5);
                    for (const k of Object.keys(drawn)) {
                        if (drawn[k] >= 4) continue;
                        for (const o of window.__c.drawnDiff(k, R[k])) if (o.on && o.px >= 4 && o.px > drawn[k]) drawn[k] = o.px;
                    }
                }
            };
            look(13.5, 8.5, 8, true);
            look(5, 8.5, 4);
            look(12, 14.5, 4);
            look(13, 10, 12);
            w.follow(null);
            return drawn;
        },
        /** 落葉：鏡頭在營地中央和兩個角落各看 40 秒，量「掉落中」「躺著」各有幾次、真的畫出像素的比例、落點是不是都在院子裡。 */
        async ambientLeaves() {
            const g = game(), w = g.world, a = w.ambient, y = g.map.yard;
            const adv = (sec, dt = 1 / 30) => { for (let i = 0, n = Math.round(sec / dt); i < n; i++) w.frame(dt, { render: false }); };
            const res = {};
            for (const [name, x, z] of [['center', 13, 10], ['nw', 5, 4], ['se', 21, 12]]) {
                w.follow(x, z, { snap: true });
                adv(1);
                const S = { fall: 0, fallDrawn: 0, lie: 0, lieDrawn: 0, outsideYard: 0, notGrass: 0, kinds: {} };
                for (let t = 0; t < 40; t += 0.25) {
                    adv(0.25);
                    const ps = a.positions('leaf'), d = window.__c.drawnDiff('leaf');
                    ps.forEach((p, i) => {
                        const isFall = p.y > 0.0401;      // 躺著（含落地那一幀和縮小消失）的 y 固定是 0.04；掉落中最後幾幀 y 在 0.04～0.06 之間，位置還差一點點，不能算躺著
                        if (isFall) { S.fall++; if (d[i].on && d[i].px >= 6) S.fallDrawn++; } else { S.lie++; if (d[i].on && d[i].px >= 6) S.lieDrawn++; const c = Math.floor(p.x), r = Math.floor(p.z); if (!(c >= y.c && r >= y.r && c < y.c + y.cols && r < y.r + y.rows)) S.outsideYard++; const gk = (g.map.ground[r] || [])[c]; S.kinds[gk] = (S.kinds[gk] || 0) + 1; if (gk !== 'grass' || g.map.solid[c + ',' + r]) S.notGrass++; }
                    });
                }
                res[name] = S;
            }
            w.follow(null);
            return res;
        },
        /** 蝴蝶 5 分鐘（鏡頭輪流看院子各處、隊員偶爾貼過去嚇一下）：位置落在不能走的格子裡（樹、石頭、帳篷、營火、水…）的次數，離格子邊 0.15 內的次數。 */
        ambientButterflyPath() {
            const g = game(), w = g.world, a = w.ambient, map = g.map, home = { x: w.hero.x, y: w.hero.y };
            const spots = [[12, 8], [6, 5], [20, 5], [6, 11], [20, 11], [13, 13], [4, 8], [18, 8]];
            const solid = (x, z, pad) => {
                let kind = null;
                for (let c = Math.floor(x - pad); c <= Math.floor(x + pad); c++) for (let r = Math.floor(z - pad); r <= Math.floor(z + pad); r++) {
                    const k = c + ',' + r;
                    if (!(map.solid[k] || map.optional[k])) continue;
                    if (Math.hypot(Math.max(c - x, 0, x - (c + 1)), Math.max(r - z, 0, z - (r + 1))) <= pad) kind = map.placeAt[k] || (map.props.find(p => p.c === c && p.r === r) || {}).kind || (map.ground[r][c] === 'water' ? 'water' : 'solid');
                }
                return kind;
            };
            let samples = 0, inside = 0, near = 0;
            const by = {};
            for (let t = 0; t < 300; t += 0.2) {
                if (t % 30 < 0.2) { const s = spots[Math.floor(t / 30) % spots.length]; w.follow(s[0], s[1], { snap: true }); }
                if (t % 20 < 0.2 && t > 1) { const b = a.positions('butterfly')[Math.floor(t / 20) % 5]; w.hero.place(b.x + 0.3, b.z, 0); }
                for (let i = 0; i < 6; i++) w.frame(1 / 30, { render: false });
                for (const p of a.positions('butterfly')) {
                    samples++;
                    const k0 = solid(p.x, p.z, 0), k15 = solid(p.x, p.z, 0.15);
                    if (k0) { inside++; by[k0] = (by[k0] || 0) + 1; }
                    if (k15) near++;
                }
            }
            w.follow(null);
            w.hero.place(home.x, home.y, 0);
            return { samples, inside, near, by };
        },
        /** 波紋：鏡頭在海邊，120 秒內每 0.1 秒量一次，每一個圈的圓心和外緣 24 點都要在水格上（地圖外照 ground3d 的做法，邊緣那一格往外延伸）。 */
        ambientRipples() {
            const g = game(), w = g.world, a = w.ambient, map = g.map;
            const water = (x, z) => map.ground[Math.max(0, Math.min(map.rows - 1, Math.floor(z)))][Math.max(0, Math.min(map.cols - 1, Math.floor(x)))] === 'water';
            let n = 0, bad = 0, big = 0, maxR = 0;
            for (const s of [[5, 14], [12, 14], [20, 14], [24, 14]]) {
                w.follow(s[0], s[1], { snap: true });
                for (let t = 0; t < 30; t += 0.1) {
                    for (let i = 0; i < 3; i++) w.frame(1 / 30, { render: false });
                    for (const p of a.positions('ripple')) {
                        n++; if (p.r > 0.45) big++; maxR = Math.max(maxR, p.r);
                        let touch = !water(p.x, p.z);
                        for (let k = 0; k < 24 && !touch; k++) { const an = k / 24 * 6.2832; if (!water(p.x + Math.cos(an) * p.r, p.z + Math.sin(an) * p.r)) touch = true; }
                        if (touch) bad++;
                    }
                }
            }
            w.follow(null);
            return { n, bad, big, maxR };
        },
        /** 小鳥：隊員站在幾個地方（鏡頭跟著她），每一次放一趟、每 1/30 秒量小鳥的螢幕位置，不能壓到上方的按鈕列（錨點 v 0.87～0.975）、提示面板（隊員頭上那一格，三個候選位置的聯集；還有預設的上面中間），並量一趟在畫面裡幾秒。 */
        ambientBirds() {
            const g = game(), w = g.world, a = w.ambient, W = innerWidth, H = innerHeight, keep = { x: w.hero.x, y: w.hero.y };
            const BUBBLE_W = 0.6, BUBBLE_H = 0.22, BUBBLE_TOP = 0.855, BUBBLE_LOW = 0.12;
            const rects = [{ n: '按鈕列', x0: 0.02 * W, x1: 0.975 * W, y0: (1 - 0.975) * H, y1: (1 - 0.87) * H }, { n: '提示面板（預設的位置）', x0: 0.2 * W, x1: 0.8 * W, y0: (1 - 0.855) * H, y1: (1 - 0.635) * H }];
            const out = [];
            for (const [name, hx, hz] of [['營地中間', 11.5, 8.5], ['左上', 6, 5], ['右上', 20, 5], ['右下', 20, 12], ['左下', 6, 12]]) {
                w.hero.place(hx, hz, 0);
                w.follow(null);
                for (let i = 0; i < 180; i++) w.frame(1 / 30, { render: false });
                a.burst('birds');
                let hit = null, inSec = 0, yMin = 1e9, yMax = -1e9, tot = 0, seen = false;
                for (let i = 0; i < 40 * 30; i++) {
                    w.frame(1 / 30, { render: false });
                    const ps = a.positions('bird');
                    if (!ps.length) { if (seen) break; continue; }
                    seen = true; tot++;
                    // 隊員頭上的泡泡：左、中、右三個候選的聯集
                    const head = w.screenOfPoint(w.hero.x, w.hero.y, (w.hero.height || 1.25) + 0.12);
                    const u = head.x / W, v = 1 - head.y / H, vv = Math.max(BUBBLE_LOW, Math.min(BUBBLE_TOP - BUBBLE_H, v + 0.02));
                    const c = x => Math.max(0.02, Math.min(0.98 - BUBBLE_W, x));
                    const ux0 = Math.min(c(u - BUBBLE_W / 2), c(u + 0.08 - BUBBLE_W), c(u - 0.08)), ux1 = Math.max(c(u - BUBBLE_W / 2), c(u + 0.08 - BUBBLE_W), c(u - 0.08)) + BUBBLE_W;
                    const bub = { n: '提示面板（隊員頭上）', x0: ux0 * W, x1: ux1 * W, y0: (1 - (vv + BUBBLE_H)) * H, y1: (1 - vv) * H };
                    let any = false;
                    for (const p of ps) {
                        const s = w.screenOfPoint(p.x, p.z, p.y);
                        if (!s) continue;
                        if (s.x >= 0 && s.x <= W && s.y >= 0 && s.y <= H) {
                            any = true; yMin = Math.min(yMin, s.y / H); yMax = Math.max(yMax, s.y / H);
                            for (const r of rects.concat([bub])) if (s.x >= r.x0 - 30 && s.x <= r.x1 + 30 && s.y >= r.y0 - 30 && s.y <= r.y1 + 30 && !hit) hit = r.n + '（螢幕 ' + Math.round(s.x) + ',' + Math.round(s.y) + '）';
                        }
                    }
                    if (any) inSec += 1 / 30;
                }
                out.push({ name, hit, inSec: +inSec.toFixed(2), yMin: +(yMin * 100).toFixed(1), yMax: +(yMax * 100).toFixed(1), seen });
            }
            w.hero.place(keep.x, keep.y, 0);
            return out;
        },
        heroDist(c, r) { const h = game().hero; return near({ x: h.x, y: h.y }, { x: c + 0.5, y: r + 0.5 }); },
        /** S3a：存檔清掉、把 itemacts.js 那 15 件的關卡都給三顆星（基本擺設不用給）；回 15 件的 id、每件的 idle／tap／light。 */
        async actsSeed() {
            const { ITEM_ACTS } = await import('/src/modules/grade34/itemacts.js');
            const { Save, Finds } = window.__g34;
            Save.reset();
            for (const id of Object.keys(ITEM_ACTS)) { const f = Finds.findById(id); if (f && f.game !== 'camp') Save.record(f.game, f.level - 1, 3); }
            return Object.keys(ITEM_ACTS).map(id => Object.assign({ id }, ITEM_ACTS[id]));
        },
        /** S3b：存檔清掉、把 ITEM_MODELS 那五件（和 ITEM_ACTS 那 15 件）的關卡都給三顆星；回五件的 { id, model }。 */
        async modelsSeed() {
            const { ITEM_ACTS, ITEM_MODELS } = await import('/src/modules/grade34/itemacts.js');
            const { Save, Finds } = window.__g34;
            Save.reset();
            for (const id of Object.keys(ITEM_ACTS).concat(Object.keys(ITEM_MODELS))) { const f = Finds.findById(id); if (f && f.game !== 'camp') Save.record(f.game, f.level - 1, 3); }
            return Object.keys(ITEM_MODELS).map(id => ({ id, model: ITEM_MODELS[id] }));
        },
        /** S3b：把這幾件排成一排（同一列、隔一格，前面一格空著，從鏡頭看不會互相擋），寫進存檔；回 [{ id, c, r }]（找不到這樣的一排回 null）。
         *  呼叫完要重開營地才會照存檔擺。 */
        async spreadModels(ids) {
            const cg = await import(CG), g = game(), { Save } = window.__g34, W = innerWidth, H = innerHeight;
            const occ = {};
            for (const t of g.items) if (ids.indexOf(t.id) < 0) occ[t.c + ',' + t.r] = t.id;
            for (const k of ['bottle', 'visitor']) if (g.fixed[k]) occ[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k;
            const free = (c, r) => !cg.whyNot(g.map, occ, c, r);
            const home = g.map.home;
            let best = null;
            for (let r = 1; r < g.map.rows - 2; r++) for (let c = 0; c + 2 * (ids.length - 1) < g.map.cols; c++) {
                let ok = true;
                for (let i = 0; i < ids.length && ok; i++) { const x = c + 2 * i; ok = free(x, r) && free(x, r + 1) && free(x + 1, r) && free(x + 1, r + 1); }
                if (!ok) continue;
                const d = Math.hypot(c + ids.length - home.c, r - home.r);
                if (!best || d < best.d) best = { c, r, d };
            }
            if (!best) return null;
            const out = [];
            ids.forEach((id, i) => { const c = best.c + 2 * i, spot = cg.spotOfCell(g.map, c, best.r); Save.placeItem(id, spot.u, spot.v); out.push({ id, c, r: best.r }); });
            return out;
        },
        /** S3b：那一件在 3D 裡的樣子：看板縮成 0 了沒（scale）、hidden、是不是立體的、模型畫在哪（根的位置、看不看得到、在不在最上面）、看板矩陣（matrixOf）的位置。 */
        modelState(id) {
            const w = game().world, it = w.parts.items, mesh = it.group.children.find(c => c.isInstancedMesh && c.geometry.attributes.instUV);
            const i = it.indexOf(id), M = new w.THREE.Matrix4(), out = { has: it.has(id), hidden: it.hidden(id) };
            if (i >= 0) { mesh.getMatrixAt(i, M); const e = M.elements; out.boardScale = Math.hypot(e[0], e[1], e[2]) + Math.hypot(e[4], e[5], e[6]); }
            if (it.matrixOf(id, M)) out.m = { x: M.elements[12], y: M.elements[13], z: M.elements[14] };
            const md = w.models, root = md && md.groupOf(id);
            out.model = !!root;
            if (root) {
                root.updateWorldMatrix(true, true);
                const per = md.info.per[id] || {};
                out.root = { x: root.position.x, y: root.position.y, z: root.position.z, visible: root.visible, sx: root.scale.x, rz: root.rotation.z };
                out.top = per.top; out.light = per.light; out.triangles = per.triangles; out.meshes = per.meshes; out.kind = per.kind;
                let n = 0, low = Infinity;
                root.traverse(o => { if (o.isMesh) { n++; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); low = Math.min(low, b.min.y); } });
                out.low = low;
                const sw = root.getObjectByName('model_balloon_swing') || root.getObjectByName('model_lantern_swing');
                if (sw) { out.swingY = sw.parent.position.y; out.swingRz = sw.parent.rotation.z; out.emissive = sw.material.emissive ? sw.material.emissive.getHex() : null; out.color = sw.material.color.r; }
                const str = root.getObjectByName('model_balloon_string');
                if (str) out.stringLen = str.scale.y;
                out.toon = !!(root.getObjectByName('model_' + per.kind + '_body').material.userData.toon);
            }
            out.slots = [0, 1].map(k => { const m = w.scene.getObjectByName('dragItem' + k); return !!(m && m.visible); });
            return out;
        },
        /** S3b 修正：用 layers 把不要畫的東西藏起來（不動 visible：updateModels 每幀會重設模型的 visible），每個 pred 各畫一幀、各讀一份像素；
         *  回 { out: [ImageData.data…], w, h, k }（k＝畫布像素／CSS 像素）。畫完把 layers 還原。3D 的畫布要在畫完的同一個工作裡才讀得到。 */
        layerShots(preds) {
            const w = game().world, cv = w.stage.canvas, list = [], keep = [], out = [];
            w.scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { list.push(o); keep.push(o.layers.mask); } });
            try {
                for (const pred of preds) {
                    list.forEach(o => o.layers.set(pred(o) ? 0 : 1));
                    w.frame(0, { render: true });
                    const t = document.createElement('canvas');
                    t.width = cv.width; t.height = cv.height;
                    const x = t.getContext('2d', { willReadFrequently: true });
                    x.drawImage(cv, 0, 0);
                    out.push(x.getImageData(0, 0, t.width, t.height).data);
                }
            } finally { list.forEach((o, i) => { o.layers.mask = keep[i]; }); }
            return { out, w: cv.width, h: cv.height, k: cv.width / innerWidth };
        },
        /** S3b 修正：那一件立體擺設（現在的姿勢）畫出來的像素裡（只算被模型整個蓋住、離邊緣 2 像素以上的），別的東西蓋在它前面的有幾個。
         *  mask＝模型自己的像素、overlap＝隊員（不含影子）也在那裡畫的像素、occluded＝整張圖跟只畫模型不一樣的像素（被擋住）、inOverlap＝兩個都是。 */
        occlusion(id) {
            const w = game().world, root = w.models.groupOf(id), hr = w.hero.inner.root;
            const inside = (o, a) => { for (let p = o; p; p = p.parent) if (p === a) return true; return false; };
            const s = this.layerShots([() => false, o => inside(o, root), o => inside(o, hr) && o.renderOrder >= 0, () => true]);
            const bg = s.out[0], alone = s.out[1], hero = s.out[2], full = s.out[3], W = s.w, H = s.h;
            const d = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]);
            const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d(alone, bg, (y * W + x) * 4) > 40;
            let mask = 0, overlap = 0, occluded = 0, inOverlap = 0;
            for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
                if (!(on(x, y) && on(x - 2, y) && on(x + 2, y) && on(x, y - 2) && on(x, y + 2))) continue;
                const i = (y * W + x) * 4, h = d(hero, bg, i) > 40, o = d(full, alone, i) > 40;
                mask++;
                if (h) overlap++;
                if (o) occluded++;
                if (h && o) inOverlap++;
            }
            return { mask, overlap, occluded, inOverlap };
        },
        /** S3b 修正：那一件立體擺設（靜止的姿勢）畫出來的每一個像素是不是都在點擊的框（沒補到 minItemBox 的 drawn）裡面（容許 2 像素）；
         *  回 { mask, outside, rect, far }：far＝離框最遠的一個像素（沒有就 null）；pts＝最左、最右、最上、最下的像素（往中間縮 3 像素），給 pick 用。 */
        clickable(id) {
            const w = game().world, root = w.models.groupOf(id);
            const inside = (o, a) => { for (let p = o; p; p = p.parent) if (p === a) return true; return false; };
            const s = this.layerShots([() => false, o => inside(o, root)]);
            const bg = s.out[0], alone = s.out[1], W = s.w, H = s.h, k = s.k;
            const b = w.boxOf(id), g0 = w.stage.globalOf(b.drawn.x0, b.drawn.y0), g1 = w.stage.globalOf(b.drawn.x1, b.drawn.y1);
            const x0 = Math.min(g0.x, g1.x), x1 = Math.max(g0.x, g1.x), y0 = Math.min(g0.y, g1.y), y1 = Math.max(g0.y, g1.y);
            let mask = 0, outside = 0, far = null, sx = 0, sy = 0;
            const ext = { l: null, r: null, t: null, b: null };
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                if (Math.abs(alone[i] - bg[i]) + Math.abs(alone[i + 1] - bg[i + 1]) + Math.abs(alone[i + 2] - bg[i + 2]) + Math.abs(alone[i + 3] - bg[i + 3]) <= 40) continue;
                const cx = x / k, cy = y / k;
                mask++; sx += cx; sy += cy;
                const out = Math.max(x0 - 1 - cx, cx - x1 - 1 - 0, y0 - 1 - cy, cy - y1 - 1);
                if (out > 0) { outside++; if (!far || out > far.out) far = { x: cx, y: cy, out }; }
                if (!ext.l || cx < ext.l.x) ext.l = { x: cx, y: cy };
                if (!ext.r || cx > ext.r.x) ext.r = { x: cx, y: cy };
                if (!ext.t || cy < ext.t.y) ext.t = { x: cx, y: cy };
                if (!ext.b || cy > ext.b.y) ext.b = { x: cx, y: cy };
            }
            const mx = sx / (mask || 1), my = sy / (mask || 1);
            const pts = Object.keys(ext).filter(n => ext[n]).map(n => { const e = ext[n], dx = mx - e.x, dy = my - e.y, dd = Math.hypot(dx, dy) || 1; return { n, x: e.x + dx / dd * 3, y: e.y + dy / dd * 3 }; });
            return { mask, outside, far, rect: { x0, y0, x1, y1 }, pts };
        },
        /** S3b 修正：那一件立體擺設每一片的材質編譯過之後有沒有滾筒彎曲的 uniform（uLogZ、uLogR 就是 bend.js 的 LOG 那兩個物件）。 */
        bendOf(id) {
            const w = game().world, r = w.stage.renderer, root = w.models.groupOf(id), out = [];
            w.frame(0, { render: true });
            root.traverse(o => {
                if (!o.isMesh) return;
                const u = r.properties.get(o.material).uniforms;
                out.push({ name: o.name, bent: !!(u && u.uLogZ && u.uLogR) });
            });
            return out;
        },
        /** S3a：沒在地上的那幾件從背包拿出來（照正式的 takeOut，放在隊員附近）；回現在在地上的 id。 */
        takeOutAll(ids) {
            const g = game();
            for (const id of ids) if (!g.cellOf(id) && g.bag.includes(id)) g.takeOut(id);
            return ids.filter(id => g.cellOf(id));
        },
        /** 模擬時間：自己用固定 dt 推進世界，直到那一件的動作結束；回花了幾秒遊戲時間（超過 maxSec 回 null）。同步迴圈，不受電腦忙不忙影響。 */
        actSim(id, maxSec) {
            const g = game(), w = g.world;
            for (let i = 0, n = Math.round(maxSec * 60); i <= n; i++) {
                const s = g.itemState(id);
                if (!s || !s.act) return i / 60;
                w.frame(1 / 60, { render: false });
            }
            return null;
        },
        /** S3a：ms 毫秒內，這幾件的矩陣有沒有變過（每 40 毫秒量一次）；回變過的 id。 */
        idleMoves(ids, ms) {
            return new Promise(done => {
                const w = game().world, M = new w.THREE.Matrix4(), base = {}, moved = new Set();
                const get = id => { w.parts.items.matrixOf(id, M); return M.elements.slice(); };
                ids.forEach(id => { base[id] = get(id); });
                const t0 = performance.now();
                const iv = setInterval(() => {
                    for (const id of ids) { const e = get(id); if (e.some((v, j) => Math.abs(v - base[id][j]) > 1e-4)) moved.add(id); }
                    if (performance.now() - t0 > ms) { clearInterval(iv); done(Array.from(moved)); }
                }, 40);
            });
        },
        /** S3a：畫一幀，量那一件看板中間（inner）和它左右兩側光暈該在的地方（ring）的平均顏色；3D 的畫布在畫完的同一個工作裡才讀得到。 */
        look(id) {
            const g = game(), w = g.world, cv = w.stage.canvas, b = w.boxOf(id), c = g.center(id);
            if (!b || !c || !b.drawn) return null;
            w.frame(0, { render: true });
            const k = cv.width / innerWidth, tmp = document.createElement('canvas');
            tmp.width = cv.width; tmp.height = cv.height;
            const x = tmp.getContext('2d', { willReadFrequently: true });
            x.drawImage(cv, 0, 0);
            const size = b.drawn.w / 0.84, mean = (cx, cy, hw, hh) => {
                const px = Math.round((cx - hw) * k), py = Math.round((cy - hh) * k), pw = Math.max(1, Math.round(hw * 2 * k)), ph = Math.max(1, Math.round(hh * 2 * k));
                const d = x.getImageData(Math.max(0, px), Math.max(0, py), pw, ph).data;
                let r = 0, gg = 0, bb = 0, n = 0;
                for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; }
                return n ? [r / n, gg / n, bb / n] : [0, 0, 0];
            };
            const cy = (b.drawn.y0 + b.drawn.y1) / 2;
            const l = mean(c.x - size * 0.56, cy, size * 0.05, size * 0.15), r = mean(c.x + size * 0.56, cy, size * 0.05, size * 0.15);
            return { inner: mean(c.x, cy, size * 0.2, size * 0.2), ring: [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2], size };
        },
        /** 這一刻的 draw call，不被會飄來飄去的小東西（小鳥、蝴蝶、漣漪…）影響：把它們的 group 藏起來、同一個工作裡畫一幀、讀、再放回去。 */
        callsStable() {
            const g = game(), w = g.world, a = w.ambient;
            if (a) a.group.visible = false;
            w.frame(0, { render: true });
            const n = g.view3d.calls;
            if (a) a.group.visible = true;
            return n;
        },
        /** 用模擬時間（game.simulate，固定 1/60 秒）推 sec 秒，量那一件擺設的高度（matrixOf 的 y）最高減最低。 */
        bobRange(id, sec) {
            const g = game(), w = g.world, M = new w.THREE.Matrix4();
            let lo = 1e9, hi = -1e9;
            g.simulate(sec, () => { w.parts.items.matrixOf(id, M); const y = M.elements[13]; if (y < lo) lo = y; if (y > hi) hi = y; return false; });
            return hi - lo;
        },
        /** S3a：擺設的光暈（itemHalo）現在有幾個、看不看得到；world 的 items 沒有光暈（沒燈亮過）回 null。 */
        halo() {
            const m = game().world.parts.items.group.children.find(c => c.name === 'itemHalo');
            return m ? { count: m.count, visible: m.visible } : null;
        },
        /** 每件擺設：螢幕中心 → pick 拿回哪一件（只量中心在畫面裡的）。 */
        pickBack() {
            const g = game(), out = [];
            for (const t of g.items) {
                const p = g.center(t.id);
                if (!p || p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight) continue;
                out.push([t.id, g.world.pick({ x: p.x, y: p.y }, ['item'])]);      // 只在擺設之間比（隊員站在上面時 pick 先給隊員）
            }
            return out;
        }
    };
}

// ---------- 走 ----------

const seenRounds = [];     // [{ name, pass, fail, skip }]

async function main() {
    const portArg = option('port');
    const site = portArg ? 'http://localhost:' + portArg : await startServer();
    if (portArg) await waitSite(site);
    const failedLoads = [];
    let netTick = 0;                    // 網路有動靜就加一：開機等待用它判斷「還在載」還是「卡死了」
    const urls = new Map();
    let fetchSwap = null;       // { tail, body }：Fetch 攔下來的請求，網址（去掉 ?…）結尾是 tail 的換成 body（?toon=all 對照字串找不到那一輪用）
    const send = await connect(await startBrowser(), (method, p) => {
        if (method === 'Fetch.requestPaused') {
            const hit = fetchSwap && p.request.url.split('?')[0].endsWith(fetchSwap.tail);
            if (hit) send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, body: Buffer.from(fetchSwap.body, 'utf8').toString('base64'),
                responseHeaders: [{ name: 'Content-Type', value: 'text/javascript; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }] }).catch(() => null);
            else send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => null);
            if (hit) fetchSwap.hits++;
            return;
        }
        if (method === 'Network.requestWillBeSent') { urls.set(p.requestId, p.request.url); netTick++; }
        if (method === 'Network.loadingFinished' || method === 'Network.responseReceived') netTick++;
        if (method === 'Network.responseReceived' && p.response.status >= 400) failedLoads.push(p.response.status + ' ' + p.response.url.replace(site, ''));
        if (method === 'Network.loadingFailed' && !p.canceled) failedLoads.push(p.errorText + ' ' + (urls.get(p.requestId) || '').replace(site, ''));
        if (method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: false });
    });
    const run = async expression => {
        const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
        return r.result.value;
    };
    const call = (name, ...a) => run('__c.' + name + '(' + a.map(x => JSON.stringify(x)).join(',') + ')');
    const G = expr => run('(() => { const g = __g34.screens.camp.game; return ' + expr + '; })()');
    const until = async (test, ms, step = 50) => {
        const end = Date.now() + ms;
        for (;;) {
            const v = await test();
            if (v) return v;
            if (Date.now() > end) return null;
            await sleep(step);
        }
    };
    const HERO = '({ x: g.hero.x, y: g.hero.y })';      // g.hero 整個回傳會有循環參照（avatar），只拿位置
    const untilG = (expr, ms = 3000) => until(() => G(expr), ms);

    // 手指：一次完整的點或拖。座標是 Pixi 的 global（CSS 像素）。
    const rafTwice = () => run('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))').catch(() => null);
    const mouse = (type, p, extra = {}) => send('Input.dispatchMouseEvent', { type, x: Math.round(p.x), y: Math.round(p.y), button: 'left', ...extra });
    const finger = {
        async tap(p, holdMs = 50) {
            await rafTwice();
            await mouse('mouseMoved', p);
            await mouse('mousePressed', p, { clickCount: 1, buttons: 1 });
            await sleep(holdMs);
            await mouse('mouseReleased', p, { clickCount: 1, buttons: 0 });
        },
        async down(p) { await rafTwice(); await mouse('mouseMoved', p); await mouse('mousePressed', p, { clickCount: 1, buttons: 1 }); },
        async move(p) { await mouse('mouseMoved', p, { buttons: 1 }); },
        async up(p) { await mouse('mouseReleased', p, { clickCount: 1, buttons: 0 }); },
        async drag(from, to, steps = 12, stepMs = 25) {
            await finger.down(from);
            await sleep(40);
            for (let i = 1; i <= steps; i++) {
                await finger.move({ x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps });
                await sleep(stepMs);
            }
            await sleep(60);
            await finger.up(to);
        }
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: '(' + pageTools + ')();' });

    // ----- 一輪 -----
    let round = null;       // { name, seen, pass, fail, skip, n }
    let shotNo = 0;
    const shotOf = async name => {
        if (!SHOTS) return;
        mkdirSync(SHOTS, { recursive: true });
        const shot = await send('Page.captureScreenshot', { format: 'png' }).catch(() => null);
        if (shot) writeFileSync(join(SHOTS, String(++shotNo).padStart(3, '0') + '-' + round.name + '-' + name.replace(/[^\w一-鿿-]+/g, '_') + '.png'), Buffer.from(shot.data, 'base64'));
    };
    let lateCarry = null;      // carrySteps 留給 actsSteps 之後走的那一步（燈要等 acts 把 15 件放到地上）
    const wanted = (group, always) => always || !ONLY || ONLY.includes(round.name) || ONLY.includes(group);
    /**
     * 一個有名字的檢查。fn 回字串＝沒過（那是原因）、回 { skip } ＝這一步做不了、回別的＝過。
     * 做完一律再看有沒有新的 errors、camp 還是目前的畫面時 layout().problems 是不是空的。
     */
    async function step(group, name, fn, o = {}) {
        if (!wanted(group, o.always)) return null;
        let why = '', skip = '', value;
        try {
            const r = await fn();
            if (typeof r === 'string') why = r;
            else if (r && r.skip) skip = r.skip;
            else value = r;
        } catch (e) { why = '丟了例外：' + String((e && e.message) || e).split('\n')[0]; }
        const errs = await run('__g34.errors.slice(' + round.seen + ')').catch(() => []);
        round.seen += errs.length;
        for (const e of errs) why += (why ? '；' : '') + 'errors：' + String(e).split('\n')[0];
        if (o.layout !== false && !skip) {
            const problems = await run('__g34.nav.current === "camp" ? __g34.screens.camp.game.layout().problems : []').catch(e => ['layout 丟了例外：' + e.message]);
            for (const p of problems) why += (why ? '；' : '') + '版面：' + p;
        }
        round.n++;
        if (skip) { round.skip++; say('  - ' + name + '（跳過：' + skip + '）'); }
        else if (why) { round.fail++; say('  ✗ ' + name + '：' + why); }
        else { round.pass++; say('  ✓ ' + name); }
        await shotOf(name);
        return value === undefined ? true : value;
    }
    const note = text => { if (VERBOSE) say('      ' + text); };

    async function openRound(name, query, label) {
        round = { name, seen: 0, pass: 0, fail: 0, skip: 0, n: 0, maxCalls: 0, triangles: 0, avgMs: 0, full: null };
        seenRounds.push(round);
        say('');
        say('第 ' + seenRounds.length + ' 輪 ' + label + '（' + query + '）');
        await send('Storage.clearDataForOrigin', { origin: site, storageTypes: 'all' }).catch(() => null);
        failedLoads.length = 0;
        await send('Page.navigate', { url: site + PATH + query });
        // 開機等待：45 秒內好了最好；電腦忙時還在載東西（網路有動靜）就繼續等，連續 30 秒完全沒動靜、或總共超過 3 分鐘才算沒好
        let ok = false, lastTick = -1, lastMove = Date.now();
        const bootEnd = Date.now() + 180000;
        while (Date.now() < bootEnd) {
            ok = await run('!!(window.__c && __c.ready())').catch(() => false);
            if (ok) break;
            if (netTick !== lastTick) { lastTick = netTick; lastMove = Date.now(); }
            else if (Date.now() - lastMove > 30000) break;
            await sleep(200);
        }
        if (!ok) {
            const errs = await run('(window.__g34 && __g34.errors || []).slice(0, 5)').catch(() => []);
            round.fail++; round.n++;
            say('  ✗ 開機：營地一直沒有好' + (errs.length ? '（errors：' + errs.map(e => String(e).split('\n')[0]).join('；') + '）' : ''));
            for (const f of new Set(failedLoads)) say('      抓不到的檔：' + f);
            return false;
        }
        // 網頁自己的時鐘沒在跑（看不到視窗時可能）就自己推
        const raf = await run('__c.rafRuns()');
        if (!raf) { await run('__c.drive()'); note('requestAnimationFrame 沒在跑，改自己推時鐘'); }
        await sleep(300);
        return true;
    }

    /** 放進存檔、開營地、等東西落完。 */
    async function seedAndOpen(name = '放進存檔、開營地、擺設落完') {
        return step('seed', name, async () => {
            const info = await call('seed', false);
            note(info);
            await call('dayWith', 'bottle');
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            if (!(await untilG('g.items.length > 0', 5000))) return '開了營地、地上還是沒有擺設';
            await sleep(1800);
            const n = await G('({ items: g.items.length, bag: g.bag.length })');
            note('地上 ' + n.items + ' 件、背包 ' + n.bag + ' 件');
            if (n.bag < 1) return '背包是空的（要有擺設放不下才有）';
        }, { always: true });
    }

    // ---------- 兩種畫法都有的步驟（第一輪和第二輪共用同一段） ----------
    const is3d = () => round.name === '3d' || round.name === 'gl1';
    /** 量一次畫了多少，記進這一輪的最大值。 */
    const sampleNow = async () => {
        const m = await call('sample');
        if (m) {
            if (m.calls > round.maxCalls) round.maxCalls = m.calls;
            if (m.triangles > round.triangles) round.triangles = m.triangles;
        }
        return m;
    };

    /** 離開營地去別的畫面又回來：回來時營地還是這一輪該有的樣子。 */
    async function awayAndBack(screen, why) {
        const left = await run('__g34.nav.current');
        if (left !== screen) return why + '：該去 ' + screen + '，現在在 ' + left;
        if (is3d()) {
            const s = await call('state');
            if (s.canvas !== 'none') return why + '：去了別的畫面，3D 的畫布還是 ' + s.canvas;
            if (s.bgAlpha !== 1) return why + '：去了別的畫面，Pixi 背景 alpha 是 ' + s.bgAlpha + '（要 1）';
        }
        await run('__g34.nav.show("camp")');
        await sleep(300);
        const back = await call('state');
        if (back.current !== 'camp') return why + '：回不到營地';
        if (is3d()) {
            if (back.renderer !== '3d') return why + '：回來之後 renderer 是 ' + back.renderer;
            if (back.canvas !== 'block') return why + '：回來之後 3D 的畫布是 ' + back.canvas;
        }
        if (!(await G('g.items.length > 0'))) return why + '：回來之後地上沒有擺設';
        return '';
    }

    /** 走到某個固定物前面、做它的事：走一半就直接走到終點（arrive），再等該有的反應。 */
    const goThing = async id => {
        if (!(await G('g.tapThing(' + JSON.stringify(id) + ')'))) return false;
        await sleep(80);
        await G('g.arrive()');
        return true;
    };

    function commonSteps() {
        const fixedSteps = async () => {
            await step('fixed', '帳篷 tapThing → 去更衣室，回來', async () => {
                if (!(await goThing('tent'))) return 'tapThing(tent) 回 false';
                if (!(await until(async () => (await call('state')).current === 'dressup', 3000))) return '沒有到 dressup（現在：' + (await call('state')).current + '）';
                return await awayAndBack('dressup', '帳篷');
            });
            await step('fixed', '石頭迷宮 tapThing → 去自己出一關，回來', async () => {
                if (!(await goThing('ruins'))) return 'tapThing(ruins) 回 false';
                if (!(await until(async () => (await call('state')).current === 'build', 3000))) return '沒有到 build（現在：' + (await call('state')).current + '）';
                return await awayAndBack('build', '石頭迷宮');
            });
            await step('fixed', '告示板 tapThing → 今天的事面板開', async () => {
                if (INJECT === 'errors') await run('(__g34.errors.push("故意塞的一筆錯"), true)');
                if (INJECT === 'panel') await run('(() => { const g = __g34.screens.camp.game; window.__c._sheets = Object.getOwnPropertyDescriptor(g, "sheets"); Object.defineProperty(g, "sheets", { configurable: true, get: () => ({ bag: false, ask: false, today: false, fire: false }) }); return true; })()');
                if (!(await goThing('sign'))) return 'tapThing(sign) 回 false';
                const opened = await untilG('g.sheets.today', INJECT === 'panel' ? 1000 : 3000);
                if (INJECT === 'panel') await run('(() => { Object.defineProperty(__g34.screens.camp.game, "sheets", window.__c._sheets); return true; })()');
                if (!opened) return '今天的事的面板沒有開';
                const cards = await G('g.today.length');
                note('今天的事 ' + cards + ' 件');
                if (!cards) return '面板開了但沒有任何一件事';
                await run('__g34.screens.camp.open()');      // 收掉面板
            });
            await step('fixed', '營火 tapThing → 大人聊聊面板開', async () => {
                if (!(await goThing('fire'))) return 'tapThing(fire) 回 false';
                if (!(await untilG('g.sheets.fire', 3000))) return '營火的面板沒有開';
                await run('__g34.screens.camp.open()');
            });
            await step('fixed', '盆栽 tapThing → 說一句話', async () => {
                await run('__g34.screens.camp.open()');
                if (!(await goThing('plant'))) return 'tapThing(plant) 回 false';
                const b = await untilG('g.bubble && g.bubble.title', 3000);
                if (!b || !/小盆栽/.test(b)) return '泡泡不是小盆栽的：' + JSON.stringify(b);
            });
            await step('fixed', '瓶子 tapThing → 瓶中信的題目', async () => {
                const day = await call('dayWith', 'bottle');
                if (!day) return { skip: '找不到今天的事有「瓶子」的日子' };
                await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
                if (!(await G('g.fixed.bottle'))) return '今天有瓶子的事，營地上的瓶子卻沒出現（' + day + '）';
                if (!(await goThing('bottle'))) return 'tapThing(bottle) 回 false';
                if (!(await untilG('g.asking && g.sheets.ask', 3000))) return '瓶中信的面板沒有開';
            });
            await step('fixed', '訪客 tapThing → 說一句話', async () => {
                const day = await call('dayWith', 'visitor');
                if (!day) return { skip: '找不到今天的事有「訪客」的日子' };
                await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
                if (!(await G('g.fixed.visitor'))) return '今天有訪客的事，營地上的訪客卻沒出現（' + day + '）';
                if (!(await goThing('visitor'))) return 'tapThing(visitor) 回 false';
                const b = await untilG('g.bubble && g.bubble.title', 3000);
                if (!b) return '訪客沒有說話';
                note('訪客：' + b);
            });
            await step('fixed', '點隊員 → 打招呼', async () => {
                await run('__g34.screens.camp.open()');
                if (!(await G('g.tapThing("hero")'))) return 'tapThing(hero) 回 false';
                if (!(await untilG('g.bubble', 2000))) return '隊員沒有說話';
            });
        };

        return async () => {
            await step('boot', '點一格 → 走過去（tapCell、arrive）', async () => {
                await run('__g34.screens.camp.open()');
                const spot = await call('groundPoint', 3, 5).catch(() => null);
                let c, r;
                if (spot) { c = spot.c; r = spot.r; } else { const h = await G(HERO); c = Math.round(h.x) + 3; r = Math.round(h.y) + 2; }
                await G('g.tapCell(' + c + ',' + r + ')');
                if (!(await untilG('g.hero.walking || g.hero.path > 0', 1500))) return '點了格子，隊員沒有開始走';
                await G('g.arrive()');
                if (!(await until(async () => (await call('heroDist', c, r)) < 0.8, 4000))) return '沒有走到那一格（離 ' + (await call('heroDist', c, r)).toFixed(2) + ' 格）';
            });
            await fixedSteps();
            await step('boot', '點一件擺設 → 隊員走過去、冒出一句事實', async () => {
                await run('__g34.screens.camp.open()');
                const id = await G('g.items.length ? g.items[0].id : null');
                if (!id) return '地上沒有擺設';
                if (!(await G('g.tapThing(' + JSON.stringify(id) + ')'))) return 'tapThing 回 false';
                await sleep(80);
                await G('g.arrive()');
                const b = await untilG('g.bubble && g.bubble.title', 3000);
                const name = await run('__g34.Finds.findById(' + JSON.stringify(id) + ').name');
                if (b !== name) return '泡泡標題是 ' + JSON.stringify(b) + '，該是 ' + JSON.stringify(name);
            });
            await step('decorate', '佈置：搬到空格成功、搬到院子外失敗、收進背包、拿出來、關佈置', async () => {
                const id = await G('g.items[0].id');
                await G('g.decorate(true)');
                if ((await G('g.mode')) !== 'decorate') return '按了佈置，mode 不是 decorate';
                const to = await call('freeCell', id);
                if (!to) return '找不到空格';
                const r1 = await G('g.moveItem(' + JSON.stringify(id) + ',' + to.c + ',' + to.r + ')');
                if (!r1.ok) return '搬到空格 (' + to.c + ',' + to.r + ') 失敗：' + r1.why;
                const at = await G('g.cellOf(' + JSON.stringify(id) + ')');
                if (at.c !== to.c || at.r !== to.r) return '搬完擺設在 ' + at.c + ',' + at.r + '，該在 ' + to.c + ',' + to.r;
                const out = await call('outsideCell');
                if (!out) return '找不到院子外的格子';
                const r2 = await G('g.moveItem(' + JSON.stringify(id) + ',' + out.c + ',' + out.r + ')');
                const still = await G('g.cellOf(' + JSON.stringify(id) + ')');
                if (r2.ok) return '搬到院子外 (' + out.c + ',' + out.r + ') 居然成功了';
                if (still.c !== to.c || still.r !== to.r) return '搬到院子外失敗之後，擺設跑到 ' + still.c + ',' + still.r;
                note('院子外：' + r2.why);
                const before = await G('g.items.length');
                await G('g.stow(' + JSON.stringify(id) + ')');
                if ((await G('g.items.length')) !== before - 1 || (await G('g.cellOf(' + JSON.stringify(id) + ')'))) return '收進背包之後地上還在';
                if (!(await G('g.bag.includes(' + JSON.stringify(id) + ')'))) return '收進背包之後背包裡沒有';
                if (!(await G('g.takeOut(' + JSON.stringify(id) + ')'))) return '從背包拿出來失敗';
                if (!(await G('g.cellOf(' + JSON.stringify(id) + ')'))) return '拿出來之後地上沒有';
                await G('g.decorate(false)');
                if ((await G('g.mode')) !== 'walk') return '關了佈置，mode 不是 walk';
                if (is3d()) await sleep(2200);      // 鏡頭從佈置的俯視拉回來要一下，沒拉完 layout 量到的擺設比平常小
            });
            await step('panels', '今天的事、營火、背包面板（openToday／openFire／openBag）', async () => {
                await run('__g34.screens.camp.open()');
                await G('g.openToday()');
                if (!(await G('g.sheets.today'))) return 'openToday 之後面板沒開';
                await G('g.openFire()');
                if (!(await G('g.sheets.fire'))) return 'openFire 之後面板沒開';
                await G('g.openBag()');
                if (!(await G('g.sheets.bag'))) return 'openBag 之後面板沒開';
                await run('__g34.screens.camp.open()');
                if (await G('g.sheets.today || g.sheets.fire || g.sheets.bag')) return 'open() 之後面板沒有收掉';
            });
            await step('panels', '瓶中信：openBottle → 答錯 → 答對', async () => {
                const day = await call('dayWith', 'bottle');
                if (!day) return { skip: '找不到有瓶中信的日子' };
                await run('__g34.screens.camp.open()');
                await G('g.openBottle()');
                if (!(await untilG('g.asking && g.sheets.ask', 1500))) return 'openBottle 之後沒有題目';
                if (!(await G('g.answer(false)'))) return '找不到錯的選項';
                const a = await G('g.asking');
                if (!a || a.solved || a.wrong < 1) return '答錯之後狀態不對：' + JSON.stringify(a);
                if (!(await G('g.answer(true)'))) return '找不到對的選項';
                if (!(await G('g.asking && g.asking.solved'))) return '答對之後沒有 solved';
                await run('__g34.screens.camp.open()');
            });
            await step('panels', '澆盆栽：tendPlant', async () => {
                await run('__g34.screens.camp.open()');
                await G('g.tendPlant()');
                await sleep(80);
                await G('g.arrive()');
                const b = await untilG('g.bubble && g.bubble.title', 3000);
                if (!b || !/小盆栽/.test(b)) return '泡泡不是小盆栽的：' + JSON.stringify(b);
            });
            const task = async (kind, name, check) => step('panels', name, async () => {
                const day = await call('dayWith', kind);
                if (!day) return { skip: '找不到今天的事有「' + kind + '」的日子' };
                await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
                if (!(await G('g.startTask(' + JSON.stringify(kind) + ')'))) return 'startTask(' + kind + ') 回 false（' + day + '）';
                await sleep(80);
                await G('g.arrive()');
                return check();
            });
            await task('bottle', 'startTask(bottle) → 瓶中信', async () => {
                if (!(await untilG('g.asking && g.sheets.ask', 3000))) return '沒有題目';
            });
            await task('care', 'startTask(care) → 澆盆栽', async () => {
                const b = await untilG('g.bubble && g.bubble.title', 3000);
                if (!b || !/小盆栽/.test(b)) return '泡泡不是小盆栽的：' + JSON.stringify(b);
            });
            await task('quizme', 'startTask(quizme) → 考考你', async () => {
                const a = await untilG('g.asking', 3000);
                if (!a || !/考考你/.test(a.title)) return '沒有「考考你」的題目：' + JSON.stringify(a);
                if (!(await G('g.answer(false)'))) return '找不到錯的選項';
                if (!(await G('g.answer(true)'))) return '找不到對的選項';
                if (!(await G('g.asking.solved'))) return '答對之後沒有 solved';
            });
            await task('next', 'startTask(next) → 去闖關，回營地', async () => {
                const s = await until(async () => { const c = (await call('state')).current; return c !== 'camp' ? c : null; }, 3000);
                if (!s) return '沒有離開營地';
                note('去了 ' + s);
                return await awayAndBack(s, '去闖關');
            });
        };
    }

    // 有點名輪（3d,2d,nogl）就只走那幾輪；只點段名（fingers…）就每一輪都進去、只跑那一段
    const runs = n => !ONLY || !ONLY.some(g => ['3d', '2d', 'nogl', 'gl1', 'noambient', 'nomodel', 'toon0', 'gl1all', 'toonbad'].includes(g)) || ONLY.includes(n);
    // ---------- 會動的小東西（S4）：3d 和 gl1 兩輪各走一次；?noambient 另外一輪 ----------
    async function ambientStep() {
        await step('ambient', '小東西：6 個 draw call、蝴蝶會動、連跑 60 秒不壞、三角形和每幀毫秒在預算裡', async () => {
            const o = await call('ambientCheck');
            if (!o.has) return 'world.ambient 是 null（沒加 ?noambient 不該這樣）';
            const why = [];
            if (o.calls !== 6) why.push('info.calls ' + o.calls + '（要 6）');
            if (!(o.moved > 0.05)) why.push('蝴蝶 0 號 2 秒內只動了 ' + o.moved.toFixed(3));
            if (o.soak.nan) why.push('連跑 60 秒有 ' + o.soak.nan + ' 個 NaN 或跑到地面下');
            if (o.soak.over.length) why.push('數量爆了：' + o.soak.over.join('、'));
            if (!(o.soak.fireD.spark > 0.05 && o.soak.fireD.spark <= 0.8)) why.push('火星離營火最遠 ' + o.soak.fireD.spark.toFixed(2) + ' 格（要在 0.05～0.8 之間：從營火冒出來、不飄走）');
            if (!(o.soak.fireD.smoke > 0.05 && o.soak.fireD.smoke <= 0.8)) why.push('煙離營火最遠 ' + o.soak.fireD.smoke.toFixed(2) + ' 格（要在 0.05～0.8 之間）');
            if (o.soak.max.butterfly !== 5 || o.soak.max.smoke !== 3) why.push('蝴蝶或煙的數量不對：' + JSON.stringify(o.soak.max));
            if (!(o.stepMs <= 0.5)) why.push('ambient.update 每幀中位數 ' + o.stepMs.toFixed(3) + ' 毫秒（要 ≤ 0.5）');
            if (!(o.triangles <= 600)) why.push('小東西的三角形 ' + o.triangles + '（要 ≤ 600）');
            const c = await call('ambientCalls');
            round.without = c.without;
            if (c.with - c.without < c.live[0] || c.with - c.without > c.live[1] || c.with - c.without < 5) why.push('draw call 有小東西 ' + c.with + '、藏起來 ' + c.without + '（差 ' + (c.with - c.without) + '；現在有東西的有 ' + c.live.join('～') + ' 種，要差這麼多、至少 5）');
            say('      draw call：有小東西 ' + c.with + '、藏起來 ' + c.without + '（差 ' + (c.with - c.without) + '；有東西的種類 ' + c.live.join('～') + '）');
            say('      蝴蝶 2 秒動 ' + o.moved.toFixed(2) + ' 格｜60 秒最多 ' + JSON.stringify(o.soak.max) + '｜火星離營火最遠 ' + o.soak.fireD.spark.toFixed(2) + '、煙 ' + o.soak.fireD.smoke.toFixed(2) + '｜ambient.update ' + o.stepMs.toFixed(3) + ' ms（中位數；最近 120 幀平均 ' + o.stepAvg.toFixed(3) + '、最慢一批 ' + o.stepMsMax.toFixed(3) + '）｜三角形 ' + o.triangles);
            if (why.length) return why.join('；');
        });
        await step('ambient', '蝴蝶：隊員從隨機角度貼臉 200 次（帳篷、營火、告示板旁邊、固定物邊界帶都有），每一次都往離開隊員的方向多飛 0.9 格以上、路上不貼進固定物', async () => {
            const o = await call('ambientScare', 200), why = [];
            for (const k of ['fire', 'tent', 'sign', 'band', 'mud']) if (!o.per[k] || o.per[k].n < 20) why.push(k + ' 旁邊能測的位置不夠（' + JSON.stringify(o.per[k]) + '）');
            if (o.cnt < 150) why.push('只測了 ' + o.cnt + ' 次（要 ≥ 150）');
            if (o.badN) why.push(o.badN + ' 次沒飛開或貼進固定物（前幾個：' + JSON.stringify(o.bad) + '）');
            if (o.close) why.push('飛的路上有 ' + o.close + ' 幀離固定物不到 0.15');
            if (!(o.calmMax <= 1.3)) why.push('隊員在遠處時蝴蝶 1 秒中位數飛了 ' + o.calmMax.toFixed(2) + ' 格（平常該是慢慢飄、≤ 1.3）');
            say('      ' + o.cnt + ' 次｜' + Object.keys(o.per).map(k => k + ' ' + o.per[k].ok + '/' + o.per[k].n + (o.per[k].min < 99 ? '（最少 ' + o.per[k].min.toFixed(2) + '）' : '')).join('、') + '｜平常 1 秒中位數 ' + o.calmMax.toFixed(2) + '、最多 ' + o.calmTop.toFixed(2) + ' 格');
            if (why.length) return why.join('；');
        });
        await step('ambient', '營火：點營火 → 走到 → 火星變多（走真的 tapThing／arrive）', async () => {
            const o = await call('ambientFire');
            if (!o.ok) return 'tapThing(fire) 回 false';
            say('      火星最多：平常 ' + o.base + ' → 點營火走到之後 ' + o.after);
            await run('__g34.screens.camp.open()');      // 收掉大人聊聊的面板
            if (!(o.after > 8 && o.after >= o.base + 3)) return '點營火走到之後火星最多 ' + o.after + '（平常 ' + o.base + '；要比平常多 3 顆以上、超過 8）';
        });
        await step('ambient', '每一種都真的畫出像素（畫一次、把那一種藏起來再畫一次，比像素；只投影在螢幕內、被擋住也算過的不算）', async () => {
            const o = await call('ambientDrawn');
            say('      每一種最多差了幾個像素：' + JSON.stringify(o));
            const lack = Object.keys(o).filter(k => !(o[k] >= 4));
            if (lack.length) return lack.join('、') + ' 沒有畫出任何像素（像素差分 < 4）';
        });
        await step('ambient', '落葉：鏡頭在營地中央和兩個角落都有；掉落中、躺著都畫得出來（≥ 60%）、落點在院子裡的草地上（不是沙地、水、固定物）', async () => {
            const o = await call('ambientLeaves'), why = [];
            for (const k of Object.keys(o)) {
                const s = o[k];
                if (s.fall < 20 || s.lie < 20) why.push(k + '：掉落中 ' + s.fall + ' 次、躺著 ' + s.lie + ' 次（各要 ≥ 20）');
                else {
                    if (s.fallDrawn / s.fall < 0.6) why.push(k + '：掉落中只有 ' + s.fallDrawn + '/' + s.fall + ' 次畫得出像素');
                    if (s.lieDrawn / s.lie < 0.6) why.push(k + '：躺著只有 ' + s.lieDrawn + '/' + s.lie + ' 次畫得出像素');
                }
                if (s.outsideYard) why.push(k + '：' + s.outsideYard + ' 次躺在院子外面');
                if (s.notGrass) why.push(k + '：' + s.notGrass + ' 次躺在不是草地的地方（' + JSON.stringify(s.kinds) + '）');
            }
            say('      ' + Object.keys(o).map(k => k + ' 掉落 ' + o[k].fallDrawn + '/' + o[k].fall + '、躺著 ' + o[k].lieDrawn + '/' + o[k].lie).join('｜'));
            if (why.length) return why.join('；');
        });
        await step('ambient', '蝴蝶 5 分鐘：位置不進不能走的格子（樹、石頭、灌木、帳篷、營火、告示板、盆栽、石頭迷宮、水），離邊 0.15 內也沒有', async () => {
            const o = await call('ambientButterflyPath');
            say('      取樣 ' + o.samples + ' 次｜落在不能走的格子 ' + o.inside + '｜離邊 0.15 內 ' + o.near);
            if (o.inside || o.near) return '蝴蝶 ' + o.inside + ' 次在不能走的格子裡（' + JSON.stringify(o.by) + '）、' + o.near + ' 次貼著邊（0.15 內）';
        });
        await step('ambient', '波紋：每一個圈的圓心和整個外緣都在水格上', async () => {
            const o = await call('ambientRipples');
            say('      取樣 ' + o.n + ' 個圈（半徑 > 0.45 的 ' + o.big + ' 個）｜最大半徑 ' + o.maxR.toFixed(2) + '｜碰到非水格 ' + o.bad);
            if (o.n < 100 || o.big < 10) return '波紋太少，測不出來（' + o.n + ' 個、大圈 ' + o.big + ' 個）';
            if (o.bad) return o.bad + ' 個圈有一部分壓到不是水的格子';
        });
        await step('ambient', '小鳥：隊員在五個地方，小鳥的螢幕位置不壓到按鈕列和提示面板（各留 30 像素），一趟在畫面裡 ≥ 4.5 秒', async () => {
            const o = await call('ambientBirds'), why = [];
            for (const t of o) {
                if (!t.seen) why.push(t.name + '：小鳥沒有飛出來');
                else if (t.hit) why.push(t.name + '：壓到' + t.hit);
                else if (!(t.inSec >= 4.5)) why.push(t.name + '：在畫面裡只有 ' + t.inSec + ' 秒');
            }
            say('      ' + o.map(t => t.name + ' y ' + t.yMin + '～' + t.yMax + '%、' + t.inSec + ' 秒').join('｜'));
            if (why.length) return why.join('；');
        });
    }

    async function noAmbientRound() {
        if (!(await openRound('noambient', '?debug&noambient', '不要小東西（?noambient）'))) return;
        await step('boot', '開機：renderer 是 3d、world.ambient 是 null', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            if (await G('g.world.ambient !== null')) return '?noambient 時 world.ambient 不是 null';
        }, { always: true });
        if (seenRounds.at(-1).fail === 0) {
            await seedAndOpen();
            await step('ambient', '?noambient：draw call 跟藏起小東西時差不多（少那 6 個）', async () => {
                await sleep(500);
                const s = await call('state');
                const base = seenRounds.find(r => r.name === '3d');
                if (!base || !base.without) return { skip: '沒有 3d 那一輪的基準' };
                say('      draw call：?noambient ' + s.calls + '（3d 那一輪把小東西藏起來時 ' + base.without + '）');
                if (Math.abs(base.without - s.calls) > 2) return 'draw call ?noambient ' + s.calls + '、3d 藏起來時 ' + base.without + '（差太多）';
            });
        }
    }

    // ---------- 第一輪：3D；第四輪（gl1）是同一套步驟，網址多 &webgl1 ----------
    async function round3d(name, query, label) {
        if (!(await openRound(name, query, label))) return;
        await step('boot', '開機：renderer 是 3d、沒有退回 2D、畫布顯示' + (name === 'gl1' ? '、真的是 WebGL 1' : ''), async () => {
            if (INJECT === 'renderer' && name === '3d') await run('(__g34.screens.camp.game.renderer = "2d", true)');
            const s = await call('state');
            if (s.current !== 'camp') return '現在的畫面是 ' + s.current + '，不是 camp';
            if (s.renderer !== '3d') return 'renderer 是 ' + JSON.stringify(s.renderer) + '（不是 3d；fallback：' + JSON.stringify(s.fallback) + '）——偷偷退回 2D 不算過';
            if (s.fallback) return 'fallback 不是空的：' + s.fallback;
            if (s.canvas !== 'block') return '3D 的畫布 display 是 ' + s.canvas;
            if (s.bgAlpha !== 0) return 'Pixi 背景 alpha 是 ' + s.bgAlpha + '（3D 營地時要 0）';
            if (s.lost) return 'WebGL context 被收走了';
            if (name === 'gl1' && s.webgl2 !== false) return '?webgl1 的這一輪 view3d.webgl2 是 ' + s.webgl2 + '（要 false，不然沒有真的測到 WebGL 1）';
            await sleep(500);
            const m = await sampleNow();
            note('draw call ' + m.calls + '、webgl2 ' + s.webgl2);
            if (INJECT === 'shader' && name === '3d') {
                // 塞一個故意寫錯的 shader 材質（fragment 少了分號、用了不存在的變數）：要被 stage3d 的 onShaderError 抓進 errors，下面的步驟檢查 errors 時就會紅
                await run(`(() => { const w = __g34.screens.camp.game.world, T = w.THREE;
                    const mat = new T.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(0.0); }', fragmentShader: 'void main() { gl_FragColor = nope }' });
                    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat); mesh.frustumCulled = false; w.scene.add(mesh); return true; })()`);
                await sleep(600);
            }
            if (!(m.calls >= 1 && m.calls <= 120)) return 'draw call ' + m.calls + '，不在 1～120 之間';
        }, { always: true });
        if (seenRounds.at(-1).fail === 0) {
            await seedAndOpen();
            await step('boot', '擺設落完後 draw call 在 1～120、renderer 還是 3d', async () => {
                const s = await call('state');
                const m = await sampleNow();
                note('draw call ' + s.calls);
                round.settled = s.calls;
                if (s.renderer !== '3d') return 'renderer 變成 ' + s.renderer;
                if (!(m.calls >= 1 && m.calls <= 120)) return 'draw call ' + m.calls;
            });
            await heroSteps(true);
            await ambientStep();
            await commonSteps()();
            await fingerSteps();
            await carrySteps();
            await navSteps();
            await actsSteps();
            if (lateCarry) await lateCarry();
            await modelsSteps();
            await fullStep();
        } else {
            say('  （開機那一步沒過，這一輪後面不走）');
        }
        const fresh = [...new Set(failedLoads)].filter(f => !/favicon/.test(f));
        for (const f of fresh) say('  ⚠ 抓不到的檔（沒算進不過）：' + f);
    }
    if (runs('3d')) await round3d('3d', '?debug', '3D');

    // ---------- 第二輪：2D ----------
    if (runs('2d')) {
        if (await openRound('2d', '?debug&camp2d', '舊的 2D（?camp2d）')) {
            await step('boot', '開機：renderer 不是 3d、fallback 空', async () => {
                const s = await call('state');
                if (s.current !== 'camp') return '現在的畫面是 ' + s.current;
                if (s.renderer === '3d') return 'renderer 是 3d，?camp2d 應該是 2D';
                if (s.renderer !== '2d') return 'renderer 是 ' + JSON.stringify(s.renderer) + '（該是 2d）';
                if (s.fallback) return 'fallback 該是空的（網址要求的，不是退回）：' + s.fallback;
                if (s.canvas) return '2D 版居然有 3D 的畫布：' + s.canvas;
            }, { always: true });
            if (seenRounds.at(-1).fail === 0) {
                await seedAndOpen();
                await commonSteps()();
            }
        }
    }

    // ---------- 第三輪：假裝建不起 WebGL ----------
    if (runs('nogl')) {
        if (await openRound('nogl', '?debug&nogl', '假裝建不起 WebGL（?nogl）')) {
            await step('boot', '開機：退回 2D、fallback 有寫原因、errors 空', async () => {
                const s = await call('state');
                if (s.current !== 'camp') return '現在的畫面是 ' + s.current;
                if (s.renderer === '3d') return 'renderer 是 3d，?nogl 應該退回 2D';
                if (!s.fallback) return 'fallback 是空的，退回 2D 要寫原因';
                note('fallback：' + s.fallback);
                const errs = await run('__g34.errors.length');
                if (errs) return 'errors 有 ' + errs + ' 筆';
            }, { always: true });
            if (seenRounds.at(-1).fail === 0) {
                await seedAndOpen();
                await step('fixed', '告示板走得到、今天的事面板會開', async () => {
                    if (!(await goThing('sign'))) return 'tapThing(sign) 回 false';
                    if (!(await untilG('g.sheets.today', 3000))) return '今天的事的面板沒有開';
                    await run('__g34.screens.camp.open()');
                });
            }
        }
    }

    // ---------- 第四輪：強制 WebGL 1 ----------
    if (runs('gl1')) await round3d('gl1', '?debug&webgl1', '強制 WebGL 1（?webgl1）');
    if (runs('noambient')) await noAmbientRound();
    if (runs('nomodel')) await noModelRound();
    await toonRounds();

    // ---------- 隊員精緻化（S1a 卡通明暗、S1b 臉、S1c 動作）：3d、gl1 兩輪；?toon=0、?webgl1&toon=all 各一小輪 ----------
    // 網頁裡的共用開頭：g、w（world）、a（hero3d）、d（a.debug）、F(幾幀, 畫不畫) 用 world.frame 自己推時間
    // （這一段在 round3d 被叫的地方後面，所以不能用 const：放在函式裡面）
    /** 那一步故意製造的錯算進「看過了」，不讓 step 當成沒過（自我測試用：要先自己確認錯真的出現了）。 */
    async function swallowErrors() { round.seen = await run('__g34.errors.length'); }
    async function heroSteps(want = true) {
        const HW = 'const g = __g34.screens.camp.game, w = g.world, a = w.hero.inner, d = a.debug, dt = 1 / 60, F = (n, r) => { for (let i = 0; i < n; i++) w.frame(dt, { render: !!r }); };';
        // 接在 HW 後面（要先有 B＝bend.js）：probe() → { uni: [solid、double 的 uToon* 幾個], mix: TOON.mix 1 和 0 各畫一次（不推時間）整張的像素差 }
        const TU = ` const R = w.stage.renderer;
            const uniOf = m => { const p = R.properties.get(m); return p && p.uniforms ? Object.keys(p.uniforms).filter(k => /^uToon/.test(k)).length : -1; };
            const snap = () => { R.render(w.scene, w.camera); const gl = R.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
            const probe = () => { const m0 = B.TOON.mix.value; B.TOON.mix.value = 1; const p1 = snap(); B.TOON.mix.value = 0; const p0 = snap(); B.TOON.mix.value = m0;
                let s = 0; for (let i = 0; i < p1.length; i++) s += Math.abs(p1[i] - p0[i]); return { uni: [uniOf(d.mats.solid), uniOf(d.mats.double)], mix: s }; };`;
        await step('hero', '隊員：卡通明暗' + (want ? '打上了' : '沒打（?toon=0）') + '（debug.toon、兩個材質都有記號）', async () => {
            const r = await run('(() => { ' + HW + ' return { toon: d.toon, solid: d.mats.solid.userData.toon === true, dbl: d.mats.double.userData.toon === true, meshes: w.info.heroMeshes, calls: w.info.calls }; })()');
            say('      debug.toon ' + r.toon + '｜heroMeshes ' + r.meshes + '｜draw call ' + r.calls);
            if (r.toon !== want) return 'debug.toon 是 ' + r.toon + '（要 ' + want + '）';
            if (want && !(r.solid && r.dbl)) return 'mats 的 userData.toon 不對：solid ' + r.solid + '、double ' + r.dbl;
        });
        if (!want) return;
        // 卡通明暗是不是「真的」在：renderer 給這兩個材質的 uniform 表裡有 uToon*（5 個），而且把 TOON.mix 從 1 調到 0 畫出來的像素真的變了
        // （只看 debug.toon 不夠：r162 切回用過的快取鍵時不會重叫 onBeforeCompile，表裡會沒有 uToon*、畫出來等於 Lambert）
        await step('hero', '卡通明暗真的在畫：uToon* uniform 在、調 TOON.mix 像素會變；setToon(false) → setToon(true) 之後也一樣', async () => {
            const r = await run('(async () => { const B = await import("/src/modules/grade34/camp3d/bend.js"); ' + HW + TU + `
                const out = { first: probe() };
                a.setToon(false); F(2, true); out.off = probe();
                out.back = a.setToon(true); F(2, true); out.on = probe(); out.toon = d.toon;
                return out; })()`);
            note(JSON.stringify(r));
            const why = [];
            for (const k of ['first', 'on']) if (r[k].uni.join() !== '5,5' || !(r[k].mix > 2000)) why.push(k + '：uToon* ' + r[k].uni.join('／') + '（要 5／5）、mix 1→0 像素差 ' + r[k].mix);
            if (r.off.uni.join() !== '0,0') why.push('setToon(false) 之後 uToon* 還有 ' + r.off.uni.join('／'));
            if (round.name !== 'gl1all' && !(r.off.mix * 20 < r.first.mix)) why.push('setToon(false) 之後調 mix 像素還差 ' + r.off.mix + '（開著時 ' + r.first.mix + '）');
            if (r.back !== true || r.toon !== true) why.push('關了再開 setToon 回 ' + r.back + '、debug.toon ' + r.toon);
            say('      uToon* 開 ' + r.first.uni.join('／') + '、關 ' + r.off.uni.join('／') + '、再開 ' + r.on.uni.join('／') + '｜mix 1→0 像素差：開 ' + r.first.mix + '、關 ' + r.off.mix + '、再開 ' + r.on.mix);
            if (why.length) return why.join('；');
        });
        await step('hero', '隊員的臉：眉毛四種同時只開一種、sad／think／surprised／眨眼／歡呼的眉毛、sad 眼睛不帶眉毛、多 1 個 mesh、看旁邊', async () => {
            const r = await run('(() => { ' + HW + ` a.stop(); F(40);
                const f = d.faceMeshes.brows, vis = () => Object.keys(f).filter(k => f[k].visible);
                const out = { kinds: Object.keys(f).sort().join(','), idle: vis() };
                for (const [act] of [['sad'], ['think'], ['surprised']]) { a.play(act); F(30); out[act] = vis(); a.stop(); F(20); }
                const tri = m => (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
                out.sadTri = tri(d.faceMeshes.eyes.sad); out.openTri = tri(d.faceMeshes.eyes.open);
                const keep = {}; const m1 = w.info.heroMeshes;
                for (const k in f) { keep[k] = f[k].visible; f[k].visible = false; }
                out.meshDiff = m1 - w.info.heroMeshes;
                for (const k in f) f[k].visible = keep[k];
                // 眨眼（closed）和歡呼（happy）：眉毛也只開 soft；歡呼的眉毛比平常高 0.01
                d.st.blink = 0.5; F(2); out.closedEyes = d.st.eyes; out.closed = vis(); out.softY0 = f.soft.position.y; d.st.blink = 0; F(20);
                a.play('cheer'); F(20); out.happyEyes = d.st.eyes; out.happy = vis(); out.softY1 = f.soft.position.y; a.stop(); F(30);
                d.st.fidget = { kind: 'look', side: 1, t: 0, dur: 1.5 }; F(36); out.eyeRig = d.nodes.eyeRig.rotation.y; F(90);
                return out; })()`);
            note(JSON.stringify(r));
            const why = [];
            if (r.kinds !== 'focus,sad,soft,up') why.push('眉毛的種類是 ' + r.kinds);
            for (const [k, v] of [['idle', 'soft'], ['sad', 'sad'], ['think', 'focus'], ['surprised', 'up']]) if (r[k].length !== 1 || r[k][0] !== v) why.push(k + ' 時開著的眉毛是 ' + JSON.stringify(r[k]) + '（要只有 ' + v + '）');
            if (r.closedEyes !== 'closed' || r.closed.length !== 1 || r.closed[0] !== 'soft') why.push('眨眼（眼睛 ' + r.closedEyes + '）時開著的眉毛是 ' + JSON.stringify(r.closed) + '（要眼睛 closed、眉毛只有 soft）');
            if (r.happyEyes !== 'happy' || r.happy.length !== 1 || r.happy[0] !== 'soft') why.push('歡呼（眼睛 ' + r.happyEyes + '）時開著的眉毛是 ' + JSON.stringify(r.happy) + '（要眼睛 happy、眉毛只有 soft）');
            if (!(Math.abs(r.softY0) < 1e-6 && Math.abs(r.softY1 - 0.01) < 1e-6)) why.push('soft 眉毛的高度：眨眼 ' + r.softY0 + '（要 0）、歡呼 ' + r.softY1 + '（要 0.01）');
            if (!(r.sadTri < r.openTri)) why.push('sad 眼睛 ' + r.sadTri + ' 個三角形，沒有比 open（' + r.openTri + '）少（眉毛還在裡面？）');
            if (r.meshDiff !== 1) why.push('眉毛佔的 mesh 是 ' + r.meshDiff + '（要 1）');
            if (!(Math.abs(r.eyeRig) > 1e-4)) why.push('待機 look 時 eyeRig 沒有轉（' + r.eyeRig + '）');
            say('      眉毛 ' + r.kinds + '｜sad 眼睛 ' + r.sadTri + ' △、open ' + r.openTri + ' △｜眉毛 +' + r.meshDiff + ' mesh｜look 時 eyeRig ' + r.eyeRig.toFixed(4));
            if (why.length) return why.join('；');
        });
        await step('hero', '隊員的動作：落地壓扁、走路彈性、squash 在 [−0.02, 0.07]、左右急轉往內傾 ≤ 0.08 而且對稱、停步多擺一下、沒有 NaN', async () => {
            const r = await run('(() => { ' + HW + ` a.stop(); F(40);
                let lo = 9, hi = -9, nan = 0;
                const track = () => { const p = d.pose; lo = Math.min(lo, p.squash); hi = Math.max(hi, p.squash);
                    for (const k of ['armL', 'armR', 'legL', 'legR', 'head', 'lean']) for (const f in p[k]) if (!isFinite(p[k][f])) nan++; if (!isFinite(p.squash)) nan++; };
                const walk = n => { for (let i = 0; i < n; i++) { w.hero.set(w.hero.x, w.hero.y, w.hero.face, 3.6 * dt); F(1); track(); } };
                const out = {};
                // 落地：cheer 跳起來落下的那幾幀（st.land > 0）squash 比「底」（st.sq）多多少；計數器之外還要真的壓下去
                const l0 = d.st.counts.lands; let landPeak = 0;
                a.play('cheer'); for (let i = 0; i < 120; i++) { F(1); track(); if (d.st.land > 0) landPeak = Math.max(landPeak, d.pose.squash - d.st.sq); }
                out.lands = d.st.counts.lands - l0; out.landPeak = landPeak;
                for (const [act, n] of [['surprised', 70], ['spin', 50], ['dance', 170], ['sad', 100]]) { a.play(act); for (let i = 0; i < n; i++) { F(1); track(); } }
                F(30);
                // 停步：走 1.5 秒（後 1 秒量走路彈性的擺幅），再走到手擺到最遠（彈簧的速度換方向）才停，看 0.3 秒內有沒有擺過頭（正負號反過來）
                walk(30); let wlo = 9, whi = -9; for (let i = 0; i < 60; i++) { walk(1); wlo = Math.min(wlo, d.pose.squash); whi = Math.max(whi, d.pose.squash); }
                out.walkLo = wlo; out.walkHi = whi;
                let v0 = d.st.spring.armL.v, k = 0; for (; k < 60; k++) { walk(1); const v = d.st.spring.armL.v; if (v * v0 < 0) break; v0 = v; }
                const s0 = d.pose.armL.fwd; let flip = false, sqPrev = d.pose.squash, sqStep = 0;
                for (let i = 0; i < 18; i++) { F(1); track(); if (d.pose.armL.fwd * s0 < 0) flip = true; sqStep = Math.max(sqStep, Math.abs(d.pose.squash - sqPrev)); sqPrev = d.pose.squash; }
                out.stopAt = s0; out.flip = flip; out.stopStep = sqStep; F(60); out.stopRest = d.pose.squash;
                // 急轉：面向一下子差 +π/2（左）、−π/2（右）。往內傾＝身體的上方偏向轉彎的圓心那一邊：
                // 面向 a 時往前是 (sin a, cos a)，a 變大（turn > 0）時圓心在 root 的本地 +x，變小時在 −x
                const T = w.THREE, q = new T.Quaternion(), up = new T.Vector3(), side = new T.Vector3();
                const inward = sgn => { a.root.updateWorldMatrix(true, true); up.set(0, 1, 0).applyQuaternion(d.nodes.torso.getWorldQuaternion(q));
                    side.set(sgn, 0, 0).applyQuaternion(a.root.getWorldQuaternion(q)); return up.dot(side); };
                // 待機的小動作（sway 會加 lean.z ±0.05）這段先關掉，不然會蓋過轉身的傾斜、量到的方向和對稱都不準
                const turn = sgn => { d.st.fidget = null; d.st.nextFidget = 99; const f0 = w.hero.face; w.hero.set(w.hero.x, w.hero.y, f0 + sgn * Math.PI / 2, 0); F(1); track();
                    const o = { lean1: d.pose.lean.z, max: 0, inward: inward(sgn) };
                    for (let i = 0; i < 40; i++) { F(1); track(); if (Math.abs(d.pose.lean.z) > Math.abs(o.max)) { o.max = d.pose.lean.z; o.inward = inward(sgn); } }
                    F(60); return o; };
                out.left = turn(1); out.right = turn(-1); d.st.nextFidget = 5;
                out.lo = lo; out.hi = hi; out.nan = nan; return out; })()`);
            note(JSON.stringify(r));
            const why = [];
            if (!(r.lands >= 1)) why.push('cheer 之後 counts.lands 只多 ' + r.lands);
            if (!(r.landPeak >= 0.02)) why.push('落地那幾幀 squash 只比底多 ' + r.landPeak.toFixed(4) + '（要 ≥ 0.02；計數器有算不代表真的壓了）');
            if (!(r.walkHi >= 0.018 && r.walkHi <= 0.03 && r.walkLo <= -0.01 && r.walkLo >= -0.02)) why.push('穩定走路的 squash [' + r.walkLo.toFixed(4) + ', ' + r.walkHi.toFixed(4) + ']（方案：著地約 +0.025、最高點約 −0.015）');
            if (!(r.stopStep < 0.006 && Math.abs(r.stopRest) <= 0.01)) why.push('停下來 squash 一幀跳 ' + r.stopStep.toFixed(4) + '、1.3 秒後還有 ' + r.stopRest.toFixed(4));
            if (!(r.lo >= -0.02 - 1e-9 && r.hi <= 0.07 + 1e-9)) why.push('squash 跑到 [' + r.lo.toFixed(3) + ', ' + r.hi.toFixed(3) + ']');
            for (const s of ['left', 'right']) {
                const o = r[s];
                if (!(Math.abs(o.lean1) > 0 && Math.abs(o.lean1) <= 0.08 && Math.abs(o.max) <= 0.08 + 1e-9)) why.push(s + ' 急轉的 lean.z 下一幀 ' + o.lean1 + '、最大 ' + o.max);
                if (!(o.inward > 0.005)) why.push(s + ' 急轉身體沒有往內側傾（上方往圓心那一邊 ' + o.inward.toFixed(4) + '）');
            }
            if (!(Math.abs(r.left.max + r.right.max) <= 0.15 * Math.max(Math.abs(r.left.max), Math.abs(r.right.max)))) why.push('左右急轉不對稱：lean.z 最大 ' + r.left.max.toFixed(4) + '／' + r.right.max.toFixed(4));
            if (!r.flip) why.push('停步後 0.3 秒內 armL.fwd 沒有擺過頭（停的時候 ' + r.stopAt.toFixed(3) + '）');
            if (r.nan) why.push('有 ' + r.nan + ' 個 NaN');
            say('      cheer 落地 ' + r.lands + ' 次、多壓 ' + r.landPeak.toFixed(3) + '｜走路 squash [' + r.walkLo.toFixed(3) + ', ' + r.walkHi.toFixed(3) + ']｜squash [' + r.lo.toFixed(3) + ', ' + r.hi.toFixed(3) + ']'
                + '｜急轉 lean.z 左 ' + r.left.max.toFixed(4) + '（往內 ' + r.left.inward.toFixed(3) + '）右 ' + r.right.max.toFixed(4) + '（往內 ' + r.right.inward.toFixed(3) + '）｜停步擺過頭 ' + r.flip);
            if (why.length) return why.join('；');
        });
        await step('hero', '衣櫃每一樣換上去（卡通明暗下）：errors 空、還是卡通', async () => {
            const r = await run('(async () => { const { SLOTS, WARDROBE } = await import("/src/modules/grade34/avatar/wardrobe.js"); ' + HW + `
                const look0 = a.look; let n = 0; const bad = [];
                for (const s of SLOTS) for (const it of WARDROBE[s.id]) { w.hero.setLook({ [s.id]: it.id }); F(2, true); n++; if (!d.toon) bad.push(s.id + ':' + it.id); }
                w.hero.setLook(look0); F(2, true);
                return { n, bad, toon: d.toon }; })()`);
            say('      換了 ' + r.n + ' 樣');
            if (r.n < 30) return '衣櫃只有 ' + r.n + ' 樣（要 36 左右）';
            if (r.bad.length) return '換上之後不是卡通：' + r.bad.join('、');
            if (!r.toon) return '換回原本的造型之後不是卡通';
        });
        if (round.name === 'gl1all') return;      // 下面兩個自我測試會改共用的補丁，3d、gl1 兩輪做就好
        await step('hero', '自我測試：ShaderChunk 的對照字串改掉 → 報一筆、隊員退回 Lambert、照樣畫得出來', async () => {
            const r = await run('(async () => { const B = await import("/src/modules/grade34/camp3d/bend.js"); ' + HW + TU + `
                const n0 = __g34.errors.length, m0 = w.info.heroMeshes, keep = B.TOON_SRC.find;
                B.TOON_SRC.find = 'float dotNL = 這一行不存在;'; B.TOON_SRC.version++;
                const ret = a.setToon(true); F(2, true);
                const out = { ret, toon: d.toon, errs: __g34.errors.slice(n0).map(e => String(e).split('\\n')[0]), meshes: w.info.heroMeshes, m0, calls: w.info.calls };
                B.TOON_SRC.find = keep; B.TOON_SRC.version++;
                out.back = a.setToon(true); F(2, true); out.after = d.toon; out.total = __g34.errors.length - n0; out.probe = probe();
                return out; })()`);
            note(JSON.stringify(r));
            const why = [];
            if (r.ret !== false || r.toon !== false) why.push('找不到原文時 setToon 回 ' + r.ret + '、debug.toon ' + r.toon + '（都要 false）');
            if (r.errs.length !== 1 || !/找不到/.test(r.errs[0])) why.push('要剛好報一筆「找不到」，實際：' + JSON.stringify(r.errs));
            if (r.meshes !== r.m0 || !(r.calls > 0)) why.push('退回之後 heroMeshes ' + r.m0 + ' → ' + r.meshes + '、draw call ' + r.calls);
            if (r.back !== true || r.after !== true || r.total !== r.errs.length) why.push('改回來之後 setToon ' + r.back + '、debug.toon ' + r.after + '、多的錯 ' + r.total);
            if (r.probe.uni.join() !== '5,5' || !(r.probe.mix > 2000)) why.push('改回來之後卡通沒有真的回來：uToon* ' + r.probe.uni.join('／') + '（要 5／5）、mix 1→0 像素差 ' + r.probe.mix);
            if (!why.length) await swallowErrors();
            if (why.length) return why.join('；');
        });
        await step('hero', '自我測試：補丁裡故意寫錯一個字 → shader 錯誤被抓到、隊員自動退回、營地照樣畫', async () => {
            const r = await run('(async () => { const B = await import("/src/modules/grade34/camp3d/bend.js"); ' + HW + TU + `
                const n0 = __g34.errors.length, m0 = w.info.heroMeshes;
                B.TOON_SRC.bad = true; B.TOON_SRC.version++;
                const patched = a.setToon(true); F(1, true); const toonAfterFail = d.toon; F(2, true);
                const out = { patched, toon: toonAfterFail, errs: __g34.errors.slice(n0).map(e => String(e).split('\\n')[0].slice(0, 160)), meshes: w.info.heroMeshes, m0, calls: w.info.calls };
                B.TOON_SRC.bad = false; B.TOON_SRC.version++;
                const n1 = __g34.errors.length;
                out.back = a.setToon(true); F(3, true); out.after = d.toon; out.later = __g34.errors.length - n1; out.probe = probe();
                return out; })()`);
            note(JSON.stringify(r));
            const why = [];
            if (r.patched !== true) why.push('故意寫錯的補丁沒打上（setToon 回 ' + r.patched + '）');
            if (r.toon !== false) why.push('shader 編不過之後 debug.toon 還是 ' + r.toon + '（沒有自動退回）');
            if (!r.errs.some(e => /shader 編不過/.test(e))) why.push('errors 裡沒有 shader 錯誤：' + JSON.stringify(r.errs));
            if (!r.errs.some(e => /退回/.test(e))) why.push('errors 裡沒有「退回」那一筆：' + JSON.stringify(r.errs));
            if (r.meshes !== r.m0 || !(r.calls > 0)) why.push('退回之後 heroMeshes ' + r.m0 + ' → ' + r.meshes + '、draw call ' + r.calls + '（黑屏？）');
            if (r.back !== true || r.after !== true || r.later) why.push('改回來之後 setToon ' + r.back + '、debug.toon ' + r.after + '、又多了 ' + r.later + ' 筆錯');
            if (r.probe.uni.join() !== '5,5' || !(r.probe.mix > 2000)) why.push('改回來之後卡通沒有真的回來：uToon* ' + r.probe.uni.join('／') + '（要 5／5）、mix 1→0 像素差 ' + r.probe.mix);
            say('      抓到 ' + r.errs.length + ' 筆（' + r.errs.map(e => e.slice(0, 40)).join('｜') + '）');
            if (!why.length) await swallowErrors();
            if (why.length) return why.join('；');
        });
    }
    /** ?toon=0（隊員照原本）和 ?webgl1&toon=all（整個營地卡通、WebGL 1）兩小輪。 */
    async function toonRounds() {
        if (runs('toon0') && (await openRound('toon0', '?debug&toon=0', '隊員照原本的明暗（?toon=0）'))) {
            await step('boot', '開機：renderer 是 3d、errors 空', async () => {
                const s = await call('state');
                if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            }, { always: true });
            if (seenRounds.at(-1).fail === 0) await heroSteps(false);
        }
        if (runs('gl1all') && (await openRound('gl1all', '?debug&webgl1&toon=all', '整個營地卡通明暗＋WebGL 1（?webgl1&toon=all）'))) {
            await step('boot', '開機：renderer 是 3d、真的是 WebGL 1、errors 空', async () => {
                const s = await call('state');
                if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer + '（fallback：' + s.fallback + '）';
                if (s.webgl2 !== false) return 'view3d.webgl2 是 ' + s.webgl2;
            }, { always: true });
            if (seenRounds.at(-1).fail === 0) {
                await seedAndOpen();
                await step('hero', '?toon=all：隊員以外的東西（樹、帳篷、地面…）也是卡通材質', async () => {
                    const n = await run('(() => { const s = new Set(); __g34.screens.camp.game.world.scene.traverse(o => { const m = o.material; if (m && !Array.isArray(m) && m.userData && m.userData.toon) s.add(m); }); return s.size; })()');
                    say('      場景裡卡通材質 ' + n + ' 個');
                    if (!(n > 2)) return '卡通材質只有 ' + n + ' 個（隊員自己就 2 個）';
                });
                await heroSteps(true);
                await modelsToonStep();
                await fullStep();
            }
        }
        if (runs('toonbad')) await toonBadRound();
    }
    /**
     * ?toon=all＋bend.js 的對照字串一開機就找不到（假裝 three 換版）：營地的 lambert() 比 world 掛監聽早，
     * 這一筆還是要進 __g34.errors（剛好一筆）；之後在網頁裡再建兩次 world，每次建都要收到一筆（不漏、不洗版）。
     * 換掉的 bend.js 是先跟伺服器拿原本那一份、改一行、用 Fetch 攔下來回的（硬碟上的檔不動）；放在最後一輪，換完不影響別輪。
     */
    async function toonBadRound() {
        const src = await (await fetch(site + PATH + 'camp3d/bend.js')).text();      // 跟網頁拿到的是同一份（--port 指向別的資料夾也對）
        const body = src.replace(/find: '[^'\n]*',/, "find: 'float dotNL = 這一行不存在;',");
        if (body === src) {
            round = { name: 'toonbad', seen: 0, pass: 0, fail: 1, skip: 0, n: 1, maxCalls: 0, triangles: 0, avgMs: 0, full: null }; seenRounds.push(round);
            say(''); say('第 ' + seenRounds.length + ' 輪 ?toon=all 對照字串找不到'); say('  ✗ bend.js 裡找不到 TOON_SRC.find 那一行，沒辦法做這一輪');
            return;
        }
        fetchSwap = { tail: '/camp3d/bend.js', body, hits: 0 };
        await send('Network.setCacheDisabled', { cacheDisabled: true });
        await send('Fetch.enable', { patterns: [{ urlPattern: '*bend.js*' }] });
        try {
            if (!(await openRound('toonbad', '?debug&toon=all', '?toon=all＋卡通補丁的對照字串一開機就找不到'))) return;
            await step('boot', '開機：renderer 是 3d、對照字串找不到的那一筆剛好進 errors 一次', async () => {
                const s = await call('state');
                const errs = await run('__g34.errors.map(e => String(e).split("\\n")[0])');
                await swallowErrors();
                say('      換掉的 bend.js 回了 ' + fetchSwap.hits + ' 次｜errors ' + errs.length + ' 筆');
                if (!fetchSwap.hits) return '沒有攔到 bend.js（這一輪沒測到）';
                if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer + '（fallback：' + s.fallback + '）';
                const hit = errs.filter(e => /找不到/.test(e));
                if (hit.length !== 1 || errs.length !== 1) return '要剛好一筆「找不到」，實際：' + JSON.stringify(errs);
            }, { always: true });
            await step('hero', '?toon=all 對照字串找不到：在網頁裡再建兩次營地的 world，每次都收到剛好一筆', async () => {
                const r = await run(`(async () => { const { createWorld3d } = await import('/src/modules/grade34/camp3d/world3d.js');
                    const { CAMP_MAP } = await import('/src/modules/grade34/campmap.js'); const { parseMap } = await import('/src/modules/grade34/campgrid.js');
                    const got = [];
                    for (let i = 0; i < 2; i++) { const msgs = []; const wd = createWorld3d({ map: parseMap(CAMP_MAP), pixi: __g34.pixi, report: m => msgs.push(String(m).split('\\n')[0]) });
                        wd.frame(1 / 60, { render: false }); wd.dispose(); got.push(msgs.filter(m => /找不到/.test(m)).length + '/' + msgs.length); }
                    return { got, errs: __g34.errors.length }; })()`);
                await swallowErrors();
                say('      兩次建立各收到（找不到／全部）：' + r.got.join('、'));
                if (r.got.join() !== '1/1,1/1') return '每次建立要剛好一筆「找不到」，實際（找不到／全部）：' + r.got.join('、');
            });
        } finally {
            fetchSwap = null;
            await send('Fetch.disable').catch(() => null);
            await send('Network.setCacheDisabled', { cacheDisabled: false }).catch(() => null);
        }
    }

    // ----- 手指（只有 3D 有手指的路：搖桿、拖擺設、點 3D 場景裡的東西） -----
    async function fingerSteps() {
        await step('fingers', '真的手指：點地面 → 隊員走過去', async () => {
            await run('__g34.screens.camp.open()');
            const spot = await call('groundPoint', 3, 5);
            if (!spot) return '找不到畫面上點得到的地面';
            note('點 (' + Math.round(spot.x) + ',' + Math.round(spot.y) + ') ＝格子 ' + spot.c + ',' + spot.r);
            await finger.tap(spot);
            if (!(await untilG('g.hero.walking || g.hero.path > 0', 1500))) return '手指點了地面，隊員沒有開始走';
            await G('g.arrive()');
            if (!(await until(async () => (await call('heroDist', spot.c, spot.r)) < 0.8, 4000))) return '沒有走到（離 ' + (await call('heroDist', spot.c, spot.r)).toFixed(2) + ' 格）';
        });
        await step('fingers', '真的手指：點告示板 → 走過去、面板開', async () => {
            await run('__g34.screens.camp.open()');
            const dayOk = await call('dayWith', 'bottle');
            note('日子 ' + dayOk);
            const p = await G('g.center("sign")');
            if (!p) return 'center(sign) 是 null（在鏡頭後面）';
            if (p.x < 0 || p.y < 0 || p.x > WIDTH || p.y > HEIGHT) return '告示板的中心不在畫面裡：' + Math.round(p.x) + ',' + Math.round(p.y) + '（營地剛開，鏡頭對著隊員）';
            if ((await G('g.pick(' + p.x + ',' + p.y + ')')) !== 'sign') return 'pick 在告示板中心拿到 ' + (await G('g.pick(' + p.x + ',' + p.y + ')'));
            await finger.tap(p);
            await sleep(100);
            await G('g.arrive()');
            if (!(await untilG('g.sheets.today', 3000))) return '點了告示板，今天的事沒有開';
            await run('__g34.screens.camp.open()');
        });
        await step('fingers', '真的手指：按著拖＝搖桿，隊員動；放開就停', async () => {
            await run('__g34.screens.camp.open()');
            await sleep(200);
            const h0 = await G(HERO);
            const from = { x: WIDTH * 0.3, y: HEIGHT * 0.62 };
            await finger.down(from);
            for (let i = 1; i <= 6; i++) { await finger.move({ x: from.x + 25 * i, y: from.y }); await sleep(30); }
            const held = await G('g.steering');
            await sleep(900);
            const h1 = await G(HERO);
            await finger.up({ x: from.x + 150, y: from.y });
            await sleep(250);
            const after = await G('g.steering');
            const moved = Math.hypot(h1.x - h0.x, h1.y - h0.y);
            note('動了 ' + moved.toFixed(2) + ' 格，按著時 steering ' + JSON.stringify(held));
            if (!held.stick) return '按著的時候沒有搖桿（steering.stick 是 false）';
            if (moved < 0.5) return '推了搖桿，隊員只動了 ' + moved.toFixed(2) + ' 格';
            if (after.stick || after.x || after.y) return '放開之後 steering 還是 ' + JSON.stringify(after);
        });
        await step('fingers', '真的手指：佈置時拖一件擺設到別格', async () => {
            await run('__g34.screens.camp.open()');
            await G('g.decorate(true)');
            await until(() => run('__g34.screens.camp.game.world.cameraMode === "decorate"'), 1500);
            await sleep(1600);           // 鏡頭拉遠要一下
            const ids = await G('g.items.map(t => t.id)');
            let done = false, tried = [];
            for (const id of ids) {
                const from = await G('g.center(' + JSON.stringify(id) + ')');
                if (!from || from.x < 0 || from.y < 0 || from.x > WIDTH || from.y > HEIGHT) continue;
                if ((await G('g.pick(' + from.x + ',' + from.y + ')')) !== id) continue;
                const targets = await call('dropTargets', id);
                const origin = await G('g.cellOf(' + JSON.stringify(id) + ')');
                for (const t of targets.slice(0, 4)) {
                    await finger.drag(from, { x: t.x, y: t.y });
                    await sleep(250);
                    const at = await G('g.cellOf(' + JSON.stringify(id) + ')');
                    tried.push(id + ' ' + origin.c + ',' + origin.r + '→' + t.c + ',' + t.r + ' 落在 ' + at.c + ',' + at.r);
                    if (at.c === t.c && at.r === t.r) { done = true; break; }
                    break;      // 沒落在目標格就是問題，不換格子掩蓋
                }
                break;
            }
            note(tried.join('；'));
            await G('g.decorate(false)');
            await sleep(2200);      // 鏡頭拉回來
            if (!tried.length) return '找不到畫面上拿得起來的擺設（center／pick 對不上）';
            if (!done) return '拖了沒有落在目標格：' + tried.join('；');
            if (await G('g.drag')) return '放手之後 drag 還沒清掉';
        });
        await step('fingers', '每件擺設：螢幕中心 pick 拿回同一件（先把擺設自己動的停掉，做完再打開）', async () => {
            await run('__g34.screens.camp.open()');
            await run('(__g34.screens.camp.game.world.idleOn = false, true)');
            await sleep(300);
            const list = await call('pickBack').finally(() => run('(__g34.screens.camp.game.world.idleOn = true, true)'));
            if (!list.length) return '畫面裡沒有擺設可以量';
            const wrong = list.filter(([id, got]) => id !== got);
            note('量了 ' + list.length + ' 件');
            if (wrong.length) return wrong.length + ' 件對不上：' + wrong.map(([id, got]) => id + '→' + got).join('、');
        });
    }

    // ----- S2 舉在頭上搬（2026-12-27）：佈置時拖擺設，隊員跑過去頂在頭上、放手放下 -----
    // 手指是真的滑鼠事件；「幾秒內」一律用 game.simulate（固定 dt 推畫面，不畫圖）量，不看牆上時鐘。
    async function carrySteps() {
        const ST = 'g.hero.avatar.debug.st';
        /** 進佈置模式、等鏡頭拉遠。 */
        const enterDecorate = async () => {
            await run('__g34.screens.camp.open()');
            if (await G('g.mode !== "decorate"')) {
                await G('g.decorate(true)');
                await until(() => run('__g34.screens.camp.game.world.cameraMode === "decorate"'), 1500);
                await sleep(1600);
            }
            await G('(g.noReach = false, true)');
        };
        const leaveDecorate = async () => { await G('(g.noReach = false, g.decorate(false), true)'); await G('g.simulate(1.5)'); };
        /** 螢幕上拿得起來的一件（center 的地方 pick 回同一件）；skip＝不要這幾件。 */
        const pickable = async skip => {
            for (const id of await G('g.items.map(t => t.id)')) {
                if (skip && skip.indexOf(id) >= 0) continue;
                const from = await G('g.center(' + JSON.stringify(id) + ')');
                if (!from || from.x < 20 || from.y < 20 || from.x > WIDTH - 20 || from.y > HEIGHT - 20) continue;
                if ((await G('g.pick(' + from.x + ',' + from.y + ')')) !== id) continue;
                return { id, from };
            }
            return null;
        };
        /** 按下去、拖到 to（不放開）。 */
        const hold = async (from, to, steps = 12) => {
            await finger.down(from);
            await sleep(40);
            for (let i = 1; i <= steps; i++) { await finger.move({ x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps }); await sleep(25); }
            await sleep(40);
        };
        // 量時間的那幾段把畫面自己的時鐘停掉（手指事件照樣會進來），只用 game.simulate 推，按著拖的那幾百毫秒才不會偷偷讓她先走到
        const freeze = on => run('(__g34.pixi.ticker.' + (on ? 'stop' : 'start') + '(), true)');
        const heroTo = (c, r) => '(Math.hypot(g.hero.x - ' + (c + 0.5) + ', g.hero.y - ' + (r + 0.5) + '))';
        const carryNow = () => G('(() => { const c = g.carry; return { id: c.id, k: c.k, want: c.want, held: c.held, speed: c.speed, st: ' + ST + '.carry, up: g.hero.avatar.debug.pose.armL.up, action: ' + ST + '.action, walking: g.hero.walking }; })()');

        await step('carry', '舉在頭上搬：拖一件，隊員跑過去頂在頭上；放手放進那一格、放下的動作、頭上那份 0.5 秒內收掉', async () => {
            await enterDecorate();
            const p = await pickable();
            if (!p) return '找不到畫面上拿得起來的擺設';
            const id = p.id, J = JSON.stringify(id);
            const h = await G(HERO);
            const targets = await call('dropTargets', id);
            if (!targets.length) return '這一件沒有可以搬去的格子';
            // 挑離隊員最遠的那一格，她才要走一段
            const t = targets.slice().sort((a, b) => Math.hypot(b.c + 0.5 - h.x, b.r + 0.5 - h.y) - Math.hypot(a.c + 0.5 - h.x, a.r + 0.5 - h.y))[0];
            const plays0 = await G(ST + '.counts.plays');
            const dStart = Math.hypot(t.c + 0.5 - h.x, t.r + 0.5 - h.y);
            await freeze(true);
            try {
            // 開始拖的時候她正在揮手（剛進營地 open() 就會揮手，1.7 秒）：一拿起來就要收掉，不然動作蓋過舉著的姿勢、手會放下來
            await G('(g.world.hero.play("wave"), true)');
            await hold(p.from, t);
            try {
                const c0 = await carryNow();
                const dcell = await G('g.drag && g.drag.cell');
                if (!dcell || dcell.c !== t.c || dcell.r !== t.r) return '拖到目標格那裡，drag.cell 是 ' + JSON.stringify(dcell) + '，不是 ' + t.c + ',' + t.r;
                if (c0.id !== id) return '拖著的時候 game.carry.id 是 ' + c0.id + '，不是 ' + id;
                if (!(c0.speed > 5)) return '拖著的時候隊員速度 ' + c0.speed + '，不是較快的 CARRY_SPEED';
                // 兩秒內離目標越來越近；四秒內頂到頭上（k > 0.9）而且站好
                // 頂著的時候手不能被彈簧甩：站定之後（腳停了）兩隻手往前的角度 fwd 要穩在舉著的樣子附近，不能一直擺
                const m = await G('(() => { const d0 = ' + heroTo(t.c, t.r) + '; let d2 = -1, grab = -1, min = d0, upMin = 9, stopAt = -1, fLo = 9, fHi = -9;'
                    + ' const P = g.hero.avatar.debug.pose;'
                    + ' const used = g.simulate(5, s => { const d = ' + heroTo(t.c, t.r) + '; if (d < min) min = d; if (d2 < 0 && s >= 2) d2 = d;'
                    + ' if (grab < 0 && g.carry.k > 0.9) grab = s; if (grab >= 0) upMin = Math.min(upMin, P.armL.up);'
                    + ' if (stopAt < 0 && grab >= 0 && !g.hero.walking) stopAt = s;'
                    + ' if (stopAt >= 0 && s - stopAt > 0.15) { fLo = Math.min(fLo, P.armL.fwd, P.armR.fwd); fHi = Math.max(fHi, P.armL.fwd, P.armR.fwd); }'
                    + ' return grab >= 0 && stopAt >= 0 && s >= 2 && s - stopAt > 1.2; });'
                    + ' return { d0, d2, grab, used, upMin, fLo, fHi, end: ' + heroTo(t.c, t.r) + ' }; })()');
                const c1 = await carryNow();
                note('開始拖之前離目標 ' + dStart.toFixed(2) + '；按住拖到那裡時 ' + m.d0.toFixed(2) + ' → 2 秒時 ' + m.d2.toFixed(2) + ' → ' + m.end.toFixed(2) + ' 格；' + m.grab.toFixed(2) + ' 秒頂到頭上；之後手最低 up ' + m.upMin.toFixed(2)
                    + '；站定之後手往前 ' + m.fLo.toFixed(3) + '～' + m.fHi.toFixed(3) + '；k ' + c1.k.toFixed(2) + '、st.carry ' + c1.st.toFixed(2) + '、armL.up ' + c1.up.toFixed(2));
                round.carryGrab = m.grab;
                if (dStart < 2.5) return { skip: '隊員本來就站在目標旁邊（' + dStart.toFixed(2) + ' 格），量不到走過去' };
                if (m.d0 < dStart - 0.3) return '時鐘停著，按住拖的時候隊員卻先走了（' + dStart.toFixed(2) + ' → ' + m.d0.toFixed(2) + '）';
                if (!(m.d2 < m.d0 - 0.5)) return '兩秒內隊員沒有走近目標（' + m.d0.toFixed(2) + ' → ' + m.d2.toFixed(2) + '）';
                if (m.grab < 0) return '五秒內沒有頂到頭上（carry.k 最後 ' + c1.k.toFixed(2) + '，離目標 ' + m.end.toFixed(2) + ' 格）';
                if (!(c1.k > 0.9)) return '站好之後 carry.k 只有 ' + c1.k.toFixed(2);
                if (!(c1.st > 0.9)) return '站好之後 avatar 的 st.carry 只有 ' + c1.st.toFixed(2);
                if (!(c1.up > 2.0) || !(m.upMin > 2.0)) return '頂著的時候手沒有舉高（armL.up 現在 ' + c1.up.toFixed(2) + '、頂著那段最低 ' + m.upMin.toFixed(2) + '）';
            } finally {
                await finger.up(t);
            }
            const a = await G('({ cell: g.cellOf(' + J + '), plays: ' + ST + '.counts.plays, carry: g.carry, drag: !!g.drag })');
            if (a.drag) return '放手之後 drag 沒有清掉';
            if (!a.cell || a.cell.c !== t.c || a.cell.r !== t.r) return '放手之後在 ' + JSON.stringify(a.cell) + '，不是目標 ' + t.c + ',' + t.r;
            if (a.carry.id !== null) return '放手之後 carry.id 還是 ' + a.carry.id;
            if (!(a.plays > plays0)) return '放手之後隊員沒有播放下的動作（plays ' + plays0 + ' → ' + a.plays + '）';
            if (!(a.carry.speed < 4)) return '放手之後隊員速度沒有換回平常（' + a.carry.speed + '）';
            const b = await G('(() => { let at = -1; g.simulate(0.5, s => { if (at < 0 && g.carry.k < 0.05) at = s; return false; });'
                + ' return { at, k: g.carry.k, held: g.carry.held, hidden: g.world.parts.items.hidden(' + J + ') }; })()');
            note('放手後 ' + (b.at < 0 ? '0.5 秒還沒' : b.at.toFixed(2) + ' 秒') + ' k < 0.05；hidden ' + b.hidden);
            if (!(b.k < 0.05) || b.held !== null) return '放手 0.5 秒後頭上那份還在（k ' + b.k.toFixed(2) + '、held ' + b.held + '）';
            if (b.hidden !== false) return '放手 0.5 秒後那件的本體還藏著（hidden ' + b.hidden + '）';
            await G('g.simulate(1.5)');
            const z = await carryNow();
            if (!(z.st < 0.05)) return '放好 2 秒後隊員的手還舉著（st.carry ' + z.st.toFixed(2) + '）';
            } finally { await freeze(false); }
        });

        await step('carry', '舉在頭上搬：放在別的擺設上（紅格）→ 飛回原本那一格、隊員停下來想一下、手放下', async () => {
            await enterDecorate();
            const p = await pickable();
            if (!p) return '找不到畫面上拿得起來的擺設';
            const id = p.id, J = JSON.stringify(id);
            const origin = await G('g.cellOf(' + J + ')');
            // 另一件螢幕中間一帶的擺設那一格（佔住了＝放不下）
            const other = await G('(() => { for (const t of g.items) { if (t.id === ' + J + ') continue; const q = g.world.screenOfPoint(t.c + 0.5, t.r + 0.5, 0);'
                + ' if (q && q.x > innerWidth * 0.25 && q.x < innerWidth * 0.75 && q.y > innerHeight * 0.28 && q.y < innerHeight * 0.66 && Math.hypot(t.c - ' + origin.c + ', t.r - ' + origin.r + ') >= 2) return { id: t.id, c: t.c, r: t.r, x: q.x, y: q.y }; } return null; })()');
            if (!other) return { skip: '螢幕中間一帶找不到別的擺設可以壓' };
            await hold(p.from, other);
            let why;
            try {
                why = await G('g.drag && g.drag.why');
                await G('g.simulate(1)');
            } finally { await finger.up(other); }
            await sleep(30);
            const a = await G('({ cell: g.cellOf(' + J + '), carry: g.carry, action: ' + ST + '.action, other: g.cellOf(' + JSON.stringify(other.id) + ') })');
            note('壓在 ' + other.id + '（' + why + '）；放手後在 ' + JSON.stringify(a.cell) + '、動作 ' + a.action);
            if (!why) return '拖到別的擺設上 drag.why 是空的（應該放不下）';
            if (!a.cell || a.cell.c !== origin.c || a.cell.r !== origin.r) return '放不下卻沒有回到原本那一格：' + JSON.stringify(a.cell);
            if (a.other.c !== other.c || a.other.r !== other.r) return '被壓的那件被移走了';
            if (a.carry.id !== null) return 'carry.id 沒清掉：' + a.carry.id;
            if (a.action !== 'think') return '放不下之後隊員的動作是 ' + a.action + '，不是 think';
            await G('g.simulate(1.5)');
            const z = await carryNow();
            if (!(z.st < 0.05) || z.held !== null) return '放不下 1.5 秒後手還舉著或頭上還有東西（st.carry ' + z.st.toFixed(2) + '、held ' + z.held + '）';
        });

        await step('carry', '舉在頭上搬：拖進背包 → 收起來、頭上清掉，再拿出來', async () => {
            await enterDecorate();
            const p = await pickable();
            if (!p) return '找不到畫面上拿得起來的擺設';
            const id = p.id, J = JSON.stringify(id);
            const bag = await G('g.bagCenter');
            await hold(p.from, bag, 16);
            let over;
            try { over = await G('g.drag && g.drag.overBag'); } finally { await finger.up(bag); }
            await sleep(30);
            const a = await G('({ inBag: g.bag.includes(' + J + '), onGround: !!g.cellOf(' + J + '), carry: g.carry })');
            await G('g.simulate(0.6)');
            const z = await carryNow();
            note('overBag ' + over + '、收進背包 ' + a.inBag + '、carry ' + JSON.stringify(a.carry));
            if (a.inBag) await G('g.takeOut(' + J + ')');
            if (!over) return '拖到背包鈕上 drag.overBag 不是 true（背包鈕中心 ' + JSON.stringify(bag) + '）';
            if (!a.inBag || a.onGround) return '拖進背包沒有收起來';
            if (a.carry.id !== null || z.held !== null) return '收進背包之後頭上沒清掉：' + JSON.stringify(a.carry);
            if (!(z.st < 0.05)) return '收進背包 0.6 秒後手還舉著（' + z.st.toFixed(2) + '）';
        });

        await step('carry', '舉在頭上搬：拖到一半按完成／視窗失焦／離開營地 → 放回原位、手放下、沒有東西浮著', async () => {
            const bad = [];
            const check = async (label, id, origin, settleSec, alt) => {
                if (settleSec) await G('g.simulate(' + settleSec + ')');
                const s = await G('(() => { const c = g.carry; return { cell: g.cellOf(' + JSON.stringify(id) + '), id: c.id, held: c.held, k: c.k, st: ' + ST + '.carry, drag: !!g.drag, lifted: g.world.dragging.length, speed: c.speed }; })()');
                note(label + '：' + JSON.stringify(s));
                if (s.drag) bad.push(label + ' drag 沒清');
                if (s.id !== null || s.held !== null || s.k > 0.01) bad.push(label + ' 頭上沒清（' + s.id + '/' + s.held + '/' + s.k.toFixed(2) + '）');
                if (s.st > 0.05) bad.push(label + ' 手還舉著（' + s.st.toFixed(2) + '）');
                if (s.lifted) bad.push(label + ' 還有 ' + s.lifted + ' 件浮著');
                const atOrigin = s.cell && s.cell.c === origin.c && s.cell.r === origin.r, atAlt = alt && s.cell && s.cell.c === alt.c && s.cell.r === alt.r;
                if (!atOrigin && !atAlt) bad.push(label + ' 沒回原位' + (alt ? '也不在手指那一格' : '') + '（' + JSON.stringify(s.cell) + '）');
                if (!(s.speed < 4)) bad.push(label + ' 速度沒換回來（' + s.speed + '）');
            };
            // (1) 按「完成」
            await enterDecorate();
            let p = await pickable();
            if (!p) return '找不到畫面上拿得起來的擺設';
            let origin = await G('g.cellOf(' + JSON.stringify(p.id) + ')');
            let targets = await call('dropTargets', p.id);
            await hold(p.from, targets[0] || { x: p.from.x + 120, y: p.from.y });
            await G('g.simulate(1.2)');
            await G('g.decorate(false)');
            await finger.up(targets[0] || { x: p.from.x + 120, y: p.from.y });
            await check('按完成', p.id, origin, 0.6);
            // (2) 視窗失焦
            await enterDecorate();
            p = await pickable();
            origin = await G('g.cellOf(' + JSON.stringify(p.id) + ')');
            targets = await call('dropTargets', p.id);
            const to2 = targets[0] || { x: p.from.x + 120, y: p.from.y };
            await hold(p.from, to2);
            await G('g.simulate(1.2)');
            await run('(window.dispatchEvent(new Event("blur")), true)');
            await finger.move({ x: to2.x + 30, y: to2.y });          // 失焦之後手指再動、再放：都不能再拿起來
            await finger.up({ x: to2.x + 30, y: to2.y });
            await check('視窗失焦', p.id, origin, 0.6);
            // (2b) 切到別的分頁（visibilitychange → hidden；跟失焦一樣收尾）
            await enterDecorate();
            p = await pickable();
            origin = await G('g.cellOf(' + JSON.stringify(p.id) + ')');
            targets = await call('dropTargets', p.id);
            const to2b = targets[0] || { x: p.from.x + 120, y: p.from.y };
            await hold(p.from, to2b);
            await G('g.simulate(1.2)');
            await run('(Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }), document.dispatchEvent(new Event("visibilitychange")), delete document.visibilityState, true)');
            await finger.move({ x: to2b.x + 30, y: to2b.y });
            await finger.up({ x: to2b.x + 30, y: to2b.y });
            await check('切到別的分頁', p.id, origin, 0.6);
            // (3) 拖到一半離開營地再回來
            await enterDecorate();
            p = await pickable();
            origin = await G('g.cellOf(' + JSON.stringify(p.id) + ')');
            targets = await call('dropTargets', p.id);
            const to3 = targets[0] || { x: p.from.x + 120, y: p.from.y };
            await hold(p.from, to3);
            await G('g.simulate(1.2)');
            await run('__g34.nav.show("hub")');
            await finger.up(to3);
            await sleep(200);
            // 回來的那一刻（還沒推任何一幀）就要收好：離開時畫面不再推時間，沒有馬上收的話回來第一眼還舉著
            const s0 = await run('(() => { __g34.nav.show("camp"); const g = __g34.screens.camp.game, c = g.carry; return { held: c.held, k: c.k, st: g.hero.avatar.debug.st.carry, lifted: g.world.dragging.length }; })()');
            note('回來的那一刻：' + JSON.stringify(s0));
            if (s0.held !== null || s0.k > 0.01 || s0.st > 0.05 || s0.lifted) bad.push('離開營地 回來的那一刻還舉著或頭上還有東西（' + JSON.stringify(s0) + '）');
            await sleep(300);
            // 離開營地時觸控層先收到（onDisable → onEnd），照原本的規矩放在手指那一格（S2 沒有改這條）；這裡只要求放在原位或手指那一格
            await check('離開營地再回來', p.id, origin, 0, targets[0] ? { c: targets[0].c, r: targets[0].r } : null);
            await leaveDecorate();
            if (bad.length) return bad.join('；');
        });

        await step('carry', '舉在頭上搬：隊員走不到（noReach）→ 她不動、擺設照樣跟著手指、放得下、手放下', async () => {
            await enterDecorate();
            const p = await pickable();
            if (!p) return '找不到畫面上拿得起來的擺設';
            const id = p.id, J = JSON.stringify(id);
            const targets = await call('dropTargets', id);
            if (targets.length < 2) return { skip: '可以搬去的格子不到兩格' };
            const h = await G(HERO);
            // 離隊員至少 CARRY_LET 遠的兩格
            const far = targets.filter(t => Math.hypot(t.c + 0.5 - h.x, t.r + 0.5 - h.y) > 2.6);
            if (far.length < 2) return { skip: '離隊員夠遠的格子不到兩格' };
            await G('(g.noReach = true, true)');
            await freeze(true);
            let m1, m2, cellA;
            try {
                await hold(p.from, far[0]);
                m1 = await G('(() => { const h0 = { x: g.hero.x, y: g.hero.y }; let kMax = 0, stMax = 0, upMax = -9; const P = g.hero.avatar.debug.pose;'
                    + ' g.simulate(1.5, s => { kMax = Math.max(kMax, g.carry.k); if (s > 0.3) { stMax = Math.max(stMax, ' + ST + '.carry); upMax = Math.max(upMax, P.armL.up); } return false; });'
                    + ' return { moved: Math.hypot(g.hero.x - h0.x, g.hero.y - h0.y), kMax, stMax, upMax, cell: g.drag && g.drag.cell, id: g.carry.id }; })()');
                for (let i = 1; i <= 8; i++) { await finger.move({ x: far[0].x + (far[1].x - far[0].x) * i / 8, y: far[0].y + (far[1].y - far[0].y) * i / 8 }); await sleep(25); }
                cellA = await G('g.drag && g.drag.cell');
                m2 = await G('(() => { let kMax = 0; g.simulate(0.5, () => { kMax = Math.max(kMax, g.carry.k); return false; }); return { kMax }; })()');
            } finally { await finger.up(far[1]); await G('(g.noReach = false, true)'); await freeze(false); }
            await sleep(30);
            const a = await G('({ cell: g.cellOf(' + J + '), carry: g.carry })');
            await G('g.simulate(0.8)');
            const z = await carryNow();
            note('走不到：隊員動了 ' + m1.moved.toFixed(2) + ' 格、k 最高 ' + m1.kMax.toFixed(2) + '/' + m2.kMax.toFixed(2) + '；手指那一格 ' + JSON.stringify(m1.cell) + ' → ' + JSON.stringify(cellA) + '；放手後在 ' + JSON.stringify(a.cell));
            if (m1.id !== id) return '拖著的時候 carry.id 是 ' + m1.id;
            if (m1.moved > 0.3) return '走不到卻還是走了 ' + m1.moved.toFixed(2) + ' 格';
            note('走不到：她的手 st.carry 最高 ' + m1.stMax.toFixed(2) + '、armL.up 最高 ' + m1.upMax.toFixed(2));
            if (m1.stMax > 0.1) return '擺設跟著手指飄、沒在她頭上，她的兩手卻舉著（st.carry 最高 ' + m1.stMax.toFixed(2) + '、armL.up 最高 ' + m1.upMax.toFixed(2) + '）';
            if (m1.kMax > 0.05 || m2.kMax > 0.05) return '隊員離得遠，擺設卻往她頭上收（k 最高 ' + Math.max(m1.kMax, m2.kMax).toFixed(2) + '）';
            if (!m1.cell || m1.cell.c !== far[0].c || m1.cell.r !== far[0].r) return '擺設沒有跟著手指到第一格：' + JSON.stringify(m1.cell);
            if (!cellA || cellA.c !== far[1].c || cellA.r !== far[1].r) return '擺設沒有跟著手指到第二格：' + JSON.stringify(cellA);
            if (!a.cell || a.cell.c !== far[1].c || a.cell.r !== far[1].r) return '放手之後不在手指那一格：' + JSON.stringify(a.cell);
            if (a.carry.id !== null || z.held !== null) return '放手之後頭上沒清：' + JSON.stringify(a.carry);
            if (!(z.st < 0.05)) return '放手 0.8 秒後手還舉著（' + z.st.toFixed(2) + '）';
            await leaveDecorate();
        });
        const lerpPts = (a, b, n) => Array.from({ length: n }, (_, i) => ({ x: a.x + (b.x - a.x) * (i + 1) / n, y: a.y + (b.y - a.y) * (i + 1) / n }));
        await step('carry', '舉在頭上搬：手只有在擺設真的頂在頭上時才舉著（手指甩開她、擺設掉回手指那裡→手放下，追上了再舉起，不抖動）', async () => {
            await enterDecorate();
            const p = await pickable();
            if (!p) return '找不到畫面上拿得起來的擺設';
            const id = p.id;
            const h = await G(HERO);
            const targets = (await call('dropTargets', id)).map(t => Object.assign(t, { dh: Math.hypot(t.c + 0.5 - h.x, t.r + 0.5 - h.y) }));
            const near = targets.filter(t => t.dh >= 1.5 && t.dh <= 4.5).sort((a, b) => a.dh - b.dh)[0];
            if (!near) return { skip: '離隊員 1.5～4.5 格的可放格子找不到' };
            await freeze(true);
            try {
                await G('g.simulate(2)');
                const up0 = await G('g.hero.avatar.debug.pose.armL.up');
                await hold(p.from, near);
                await G('g.simulate(4, () => g.carry.k > 0.99 && !g.hero.walking)');
                await G('g.simulate(0.3)');
                const on = await carryNow();
                const h2 = await G(HERO);
                const far = targets.filter(t => Math.hypot(t.c + 0.5 - h2.x, t.r + 0.5 - h2.y) > 4).sort((a, b) => Math.hypot(b.c + 0.5 - h2.x, b.r + 0.5 - h2.y) - Math.hypot(a.c + 0.5 - h2.x, a.r + 0.5 - h2.y))[0];
                if (!far) { await finger.up(near); return { skip: '離隊員 4 格以上的可放格子找不到' }; }
                await finger.move(far);          // 一下子甩到很遠：她追不上
                const tr = await G('(() => { const P = g.hero.avatar.debug.pose, S = ' + ST + '; let flipsDown = 0, flipsUp = 0, prev = S.carryTarget, mismatch = 0, away = 0, awayUpMax = -9, awayStMax = -9, awayN = 0, back = -1, tFar = -1, t0 = -1, lo = 9;'
                    + ' const used = g.simulate(8, s => { const c = g.carry, tgt = S.carryTarget;'
                    + ' if (tgt !== prev) { if (tgt === 0) flipsDown++; else flipsUp++; prev = tgt; }'
                    + ' if ((tgt === 1) !== (c.want === 1)) mismatch++;'
                    + ' if (c.want === 0) { if (t0 < 0) t0 = s; if (s - t0 > 0.3) { awayN++; awayUpMax = Math.max(awayUpMax, P.armL.up); awayStMax = Math.max(awayStMax, S.carry); } }'
                    + ' if (c.want === 1 && t0 >= 0 && back < 0) back = s;'
                    + ' return back >= 0 && c.k > 0.99 && S.carry > 0.99; });'
                    + ' return { flipsDown, flipsUp, mismatch, awayN, awayUpMax, awayStMax, back, t0, used, k: g.carry.k, st: S.carry, up: P.armL.up }; })()');
                note('手：靜止 armL.up ' + up0.toFixed(2) + '、頂著 ' + on.up.toFixed(2) + '（st.carry ' + on.st.toFixed(2) + '）｜甩開後 want 變 0 的 ' + tr.t0.toFixed(2) + ' 秒起、' + tr.awayN + ' 幀裡 armL.up 最高 ' + tr.awayUpMax.toFixed(2)
                    + '、st.carry 最高 ' + tr.awayStMax.toFixed(2) + '｜追上（want 回 1）在 ' + tr.back.toFixed(2) + ' 秒、之後 k ' + tr.k.toFixed(2) + '、st.carry ' + tr.st.toFixed(2) + '、armL.up ' + tr.up.toFixed(2) + '｜手放下 ' + tr.flipsDown + ' 次、舉起 ' + tr.flipsUp + ' 次');
                await finger.up(far);
                if (!(on.st > 0.9)) return '頂在頭上時手沒有舉起來（st.carry ' + on.st.toFixed(2) + '）';
                if (tr.t0 < 0) return '甩到很遠的格子，擺設卻沒有掉回手指那裡（want 一直是 1）';
                if (tr.mismatch) return '手（st.carryTarget）和擺設在不在頭上（want）有 ' + tr.mismatch + ' 幀不一致';
                if (!(tr.awayN > 3)) return '擺設在手指那裡的時間太短，量不到手（' + tr.awayN + ' 幀）';
                if (!(tr.awayStMax < 0.1) || !(tr.awayUpMax < up0 + 1.2)) return '擺設在手指那裡、沒在頭上時，她的手還舉著（st.carry 最高 ' + tr.awayStMax.toFixed(2) + '、armL.up 最高 ' + tr.awayUpMax.toFixed(2) + '，靜止是 ' + up0.toFixed(2) + '）';
                if (tr.back < 0) return '她沒有追上手指那一格（8 秒）';
                if (!(tr.k > 0.99) || !(tr.st > 0.99)) return '追上之後沒有舉起來頂上去（k ' + tr.k.toFixed(2) + '、st.carry ' + tr.st.toFixed(2) + '）';
                if (tr.flipsDown !== 1 || tr.flipsUp !== 1) return '手放下 ' + tr.flipsDown + ' 次、舉起 ' + tr.flipsUp + ' 次（該各一次，不抖動）';
            } finally { await G('g.simulate(1)'); await freeze(false); }
            await G('g.simulate(1.5)');
            await leaveDecorate();
        });

        await step('carry', '舉在頭上搬：抓／放的門檻有遲滯（兩個門檻之間來回拖，頂／放翻轉次數不多）', async () => {
            await enterDecorate();
            const p = await pickable();
            if (!p) return '找不到畫面上拿得起來的擺設';
            const h = await G(HERO), cx = Math.floor(h.x), cy = Math.floor(h.y);
            let cells = null;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const A = { c: cx + dx, r: cy + dy }, B = { c: cx + 2 * dx, r: cy + 2 * dy };
                if (B.c < 0 || B.r < 0 || B.c >= await G('g.map.cols') || B.r >= await G('g.map.rows')) continue;
                const a = await G('g.world.screenOfPoint(' + (A.c + 0.5) + ',' + (A.r + 0.5) + ', 0)'), b = await G('g.world.screenOfPoint(' + (B.c + 0.5) + ',' + (B.r + 0.5) + ', 0)');
                const ok = q => q && q.x > 40 && q.x < WIDTH - 40 && q.y > 120 && q.y < HEIGHT - 40;
                if (ok(a) && ok(b) && Math.abs(a.x - p.from.x) + Math.abs(a.y - p.from.y) > 40) { cells = { A, B, a, b }; break; }
            }
            if (!cells) return { skip: '隊員附近找不到兩個一排的格子（螢幕上）' };
            await freeze(true);
            try {
                await hold(p.from, cells.a);
                await G('(g.noReach = true, g.placeHero(' + (cx + 0.5) + ', ' + (cy + 0.5) + '), true)');     // 她站著不動：到手指那一格的距離固定是 1.0（A）和 2.0（B），在 1.6 和 2.2 兩個門檻之間
                await G('g.simulate(0.6)');
                const first = await carryNow();
                const trace = [];
                for (let i = 0; i < 5; i++) {
                    for (const [to, q] of [[cells.b, 'B'], [cells.a, 'A']]) {
                        await finger.move(to);
                        trace.push(q + ':' + await G('(() => { g.simulate(0.4); return g.carry.want; })()'));
                    }
                }
                await finger.up(cells.a);
                note('先在 A（1.0 格）：want ' + first.want + '、k ' + first.k.toFixed(2) + '；來回 B（2.0 格）/A：' + trace.join(' '));
                if (first.want !== 1) return '手指在隊員旁邊 1 格，擺設沒有頂到頭上（want ' + first.want + '）';
                const wants = [first.want].concat(trace.map(t => Number(t.slice(2))));
                const flips = wants.reduce((n, w, i) => n + (i && w !== wants[i - 1] ? 1 : 0), 0);
                if (flips > 0) return '在兩個門檻之間（1.0 格和 2.0 格）來回拖，want 翻轉了 ' + flips + ' 次：' + trace.join(' ');
            } finally { await G('(g.noReach = false, true)'); await G('g.simulate(1)'); await freeze(false); }
            await leaveDecorate();
        });

        // 燈（make-13）和燈籠（glyph-16）要等 acts 那一段把 15 件放到地上才有：這一步等 actsSteps 之後才走（round 裡叫 lateCarry）
        lateCarry = () => step('carry', '舉在頭上搬：頭上那一份在頭和帽子上面（不沉進頭裡）；亮著的燈，光暈跟到頭上', async () => {
            const bad = [], seen = [];
            for (const id of ['make-13', 'glyph-16', null]) {
                await enterDecorate();
                let p;
                if (id) {
                    if (!(await G('g.items.some(t => t.id === ' + JSON.stringify(id) + ')'))) continue;
                    const from = await G('g.center(' + JSON.stringify(id) + ')');
                    if (!from || (await G('g.pick(' + from.x + ',' + from.y + ')')) !== id) continue;
                    p = { id, from };
                } else p = await pickable(['make-13', 'glyph-16']);
                if (!p) continue;
                const J = JSON.stringify(p.id);
                const h = await G(HERO);
                const targets = (await call('dropTargets', p.id)).filter(t => Math.hypot(t.c + 0.5 - h.x, t.r + 0.5 - h.y) > 2.5);
                if (!targets.length) continue;
                const t = targets[targets.length - 1];
                for (const l of ['make-13', 'route-6', 'glyph-16']) await G('(g.world.itemLight(' + JSON.stringify(l) + ', ' + (l === p.id) + '), true)');
                await freeze(true);
                try {
                    await hold(p.from, t);
                    await G('g.simulate(5, () => g.carry.k > 0.99 && !g.hero.walking)');
                    await G('g.simulate(0.5)');
                    const m = await G('(() => { const w = g.world, hh = w.carryHeight, halo = w.parts.items.group.children.find(c => c.name === "itemHalo");'
                        + ' const M = new w.THREE.Matrix4(); let hp = null; if (halo && halo.visible && halo.count > 0) { halo.getMatrixAt(0, M); hp = { x: M.elements[12], y: M.elements[13], z: M.elements[14] }; }'
                        + ' return { k: g.carry.k, hh, hp, hero: { x: g.hero.x, y: g.hero.y } }; })()');
                    seen.push(p.id + '：最低點 ' + (m.hh ? m.hh.bottom.toFixed(2) : '?') + '／頭（含帽子）最高點 ' + (m.hh ? m.hh.head.toFixed(2) : '?') + (m.hp ? '｜光暈 (' + m.hp.x.toFixed(2) + ',' + m.hp.y.toFixed(2) + ',' + m.hp.z.toFixed(2) + ') 隊員 (' + m.hero.x.toFixed(2) + ',' + m.hero.y.toFixed(2) + ')' : ''));
                    if (!(m.k > 0.99)) bad.push(p.id + ' 沒有頂到頭上（k ' + m.k.toFixed(2) + '）');
                    else if (!m.hh) bad.push(p.id + ' 量不到頭上那一份的高度');
                    else if (!(m.hh.bottom > m.hh.head + 0.01)) bad.push(p.id + ' 頭上那一份沉進頭裡（最低點 ' + m.hh.bottom.toFixed(3) + '、頭／帽子最高點 ' + m.hh.head.toFixed(3) + '）');
                    if (id && m.k > 0.99) {
                        if (!m.hp) bad.push(p.id + ' 亮著的燈量不到光暈');
                        else if (Math.hypot(m.hp.x - m.hero.x, m.hp.z - m.hero.y) > 0.45 || (m.hh && m.hp.y < m.hh.head - 0.3)) bad.push(p.id + ' 光暈沒有跟到頭上（光暈 ' + m.hp.x.toFixed(2) + ',' + m.hp.y.toFixed(2) + ',' + m.hp.z.toFixed(2) + '；隊員 ' + m.hero.x.toFixed(2) + ',' + m.hero.y.toFixed(2) + '）');
                    }
                } finally { await finger.up(t); await G('g.simulate(1.5)'); await freeze(false); }
                for (const l of ['make-13', 'route-6', 'glyph-16']) await G('(g.world.itemLight(' + JSON.stringify(l) + ', true), true)');
            }
            note(seen.join('；') || '什麼都沒量到');
            if (!seen.length) return { skip: '找不到可以量的擺設' };
            if (bad.length) return bad.join('；');
            await leaveDecorate();
        });

        await step('carry', '舉在頭上搬：放下之後她站在那一格（或放不下、飛回她站著的原位）→ 讓開，不留在擺設的格子裡', async () => {
            const stepOff = async (label, red) => {
                await enterDecorate();
                const p = await pickable();
                if (!p) return { skip: '找不到畫面上拿得起來的擺設' };
                const id = p.id, J = JSON.stringify(id);
                const origin = await G('g.cellOf(' + J + ')');
                let dest;
                if (red) {
                    dest = await G('(() => { for (const t of g.items) { if (t.id === ' + J + ') continue; const q = g.world.screenOfPoint(t.c + 0.5, t.r + 0.5, 0);'
                        + ' if (q && q.x > innerWidth * 0.25 && q.x < innerWidth * 0.75 && q.y > innerHeight * 0.28 && q.y < innerHeight * 0.66 && Math.hypot(t.c - ' + origin.c + ', t.r - ' + origin.r + ') >= 2) return { c: t.c, r: t.r, x: q.x, y: q.y }; } return null; })()');
                    if (!dest) return { skip: '螢幕中間找不到別的擺設可以壓' };
                } else {
                    dest = (await call('dropTargets', id))[0];
                    if (!dest) return { skip: '沒有可以放的格子' };
                }
                const stand = red ? origin : dest;          // 她站在這一格
                await G('(g.noReach = true, true)');
                await freeze(true);
                let r;
                try {
                    await hold(p.from, dest);
                    await G('(g.placeHero(' + (stand.c + 0.5) + ', ' + (stand.r + 0.5) + '), true)');
                    await finger.up(dest);
                    await G('g.simulate(2.5)');
                    r = await G('(() => { const lp = g.layout().problems || []; return { cell: g.cellOf(' + J + '), hero: { x: g.hero.x, y: g.hero.y }, problems: lp }; })()');
                } finally { await G('(g.noReach = false, true)'); await freeze(false); }
                const onIt = Math.floor(r.hero.x) === stand.c && Math.floor(r.hero.y) === stand.r;
                const at = red ? origin : dest;
                note(label + '：擺設在 ' + JSON.stringify(r.cell) + '（該在 ' + at.c + ',' + at.r + '）、隊員 (' + r.hero.x.toFixed(2) + ',' + r.hero.y.toFixed(2) + ') ' + (onIt ? '還在那一格上' : '已經離開那一格') + '、問題 ' + JSON.stringify(r.problems));
                if (!r.cell || r.cell.c !== at.c || r.cell.r !== at.r) return label + '：擺設不在該在的格子（' + JSON.stringify(r.cell) + '）';
                if (onIt) return label + '：放手後她還站在擺設那一格上（' + r.hero.x.toFixed(2) + ',' + r.hero.y.toFixed(2) + '）';
                if (r.problems.some(x => x.indexOf('隊員站在擋路的格子裡') >= 0)) return label + '：layout 說隊員站在擋路的格子裡：' + r.problems.join('、');
                await leaveDecorate();
                return '';
            };
            const a = await stepOff('放得下', false);
            if (a && typeof a === 'string') return a;
            const b = await stepOff('放不下', true);
            if (b && typeof b === 'string') return b;
            if (a && a.skip && b && b.skip) return { skip: a.skip + '；' + b.skip };
        });

        // 給人看的截圖（只有帶 --shots 時才走）：頂著走、放下的那一刻、放不下想一下、走不到時擺設跟著手指。時鐘停著、用 simulate 推到那一刻再畫一張
        if (SHOTS) await step('carry', '舉在頭上搬：截圖（--shots）', async () => {
            // 整張一張，再拍一張放大三倍的隊員附近（看得到手舉起來沒有）
            const snap = async label => {
                await G('(g.world.frame(0), true)');
                await shotOf('carry-' + label);
                const q = await G('g.world.screenOfPoint(g.hero.x, g.hero.y, 0.8)');
                if (!q) return;
                const z = 300, x = Math.max(0, Math.min(WIDTH - z, q.x - z / 2)), y = Math.max(0, Math.min(HEIGHT - z, q.y - z / 2));
                const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: z, height: z, scale: 3 } }).catch(() => null);
                if (shot) writeFileSync(join(SHOTS, String(shotNo).padStart(3, '0') + '-' + round.name + '-carry-' + label.replace(/[^\w一-鿿-]+/g, '_') + '-放大.png'), Buffer.from(shot.data, 'base64'));
            };
            const cellPt = (c, r) => G('g.world.screenOfPoint(' + (c + 0.5) + ',' + (r + 0.5) + ', 0)');
            await enterDecorate();
            const p = await pickable();
            if (!p) return '找不到畫面上拿得起來的擺設';
            const h = await G(HERO);
            const targets = await call('dropTargets', p.id);
            const t = targets.slice().sort((a, b) => Math.hypot(b.c + 0.5 - h.x, b.r + 0.5 - h.y) - Math.hypot(a.c + 0.5 - h.x, a.r + 0.5 - h.y))[0];
            await freeze(true);
            try {
                await hold(p.from, t);
                await G('g.simulate(3, () => g.carry.k > 0.99 && !g.hero.walking)');
                // 手指一格一格慢慢移，她頂著跟過去（在 CARRY_LET 以內就一直頂著）
                let cur = { c: t.c, r: t.r, x: t.x, y: t.y }, shot = false;
                for (const [dc, dr] of [[1, 0], [1, 0], [0, 1], [-1, 0]]) {
                    const nc = cur.c + dc, nr = cur.r + dr;
                    const q = await cellPt(nc, nr);
                    if (!q) continue;
                    for (let i = 1; i <= 4; i++) { await finger.move({ x: cur.x + (q.x - cur.x) * i / 4, y: cur.y + (q.y - cur.y) * i / 4 }); await sleep(20); }
                    cur = { c: nc, r: nr, x: q.x, y: q.y };
                    await G('g.simulate(0.12)');
                    const c = await G('({ k: g.carry.k, w: g.hero.walking })');
                    if (!shot && c.k > 0.9 && c.w) { await snap('1-頂著走'); shot = true; }
                    await G('g.simulate(0.3)');
                }
                if (!shot) { await snap('1-頂著（沒拍到走的那一刻）'); }
                await finger.up(cur);
                await G('g.simulate(0.12)');
                await snap('2-放下的那一刻');
                await G('g.simulate(1.5)');
                // 放不下：壓在別的擺設上
                const other = await G('(() => { for (const t of g.items) { if (t.id === ' + JSON.stringify(p.id) + ') continue; const q = g.world.screenOfPoint(t.c + 0.5, t.r + 0.5, 0);'
                    + ' if (q && q.x > innerWidth * 0.25 && q.x < innerWidth * 0.75 && q.y > innerHeight * 0.28 && q.y < innerHeight * 0.66) return { x: q.x, y: q.y }; } return null; })()');
                const p2 = await pickable();
                if (p2 && other) {
                    await hold(p2.from, other);
                    await G('g.simulate(1.2)');
                    await snap('3a-紅格還拿著');
                    await finger.up(other);
                    await G('g.simulate(0.35)');
                    await snap('3b-放不下想一下');
                    await G('g.simulate(1.5)');
                }
                // 走不到
                const p3 = await pickable();
                const tg = p3 && (await call('lowTargets', p3.id));      // 畫面下半的格子，免得拖起來的那一份被上面的提示面板蓋住
                const far = tg && tg.filter(x => x.d > 3)[0];
                if (far) {
                    await G('(g.noReach = true, true)');
                    await hold(p3.from, far);
                    await G('g.simulate(0.8)');
                    await snap('4-走不到擺設跟著手指');
                    await finger.up(far);
                    await G('(g.noReach = false, true)');
                    await G('g.simulate(1)');
                }
            } finally { await freeze(false); }
        });
        // 收尾：不管上面哪一步跳過或失敗，都回到走路模式（不是一個步驟）
        if (wanted('carry')) await G('(g.noReach = false, g.decorate(false), true)').catch(() => null);
    }

    async function navSteps() {
        await step('nav', '去 hub 再回來：隊員還在、3D 畫布顯示', async () => {
            await run('__g34.screens.camp.open()');
            const h0 = await G(HERO);
            await run('__g34.nav.show("hub")');
            await sleep(300);
            let s = await call('state');
            if (s.current !== 'hub') return '去 hub 沒去成，現在 ' + s.current;
            if (s.canvas !== 'none') return '在 hub，3D 的畫布 display 是 ' + s.canvas;
            if (s.bgAlpha !== 1) return '在 hub，Pixi 背景 alpha 是 ' + s.bgAlpha;
            await run('__g34.nav.show("camp")');
            await sleep(400);
            s = await call('state');
            if (s.renderer !== '3d' || s.canvas !== 'block' || s.bgAlpha !== 0) return '回營地：' + JSON.stringify(s);
            const h1 = await G(HERO);
            if (!(await G('g.items.length > 0'))) return '回來之後地上沒有擺設';
            if (!h1 || typeof h1.x !== 'number' || !Number.isFinite(h1.x)) return '隊員不見了：' + JSON.stringify(h1);
            note('隊員 ' + h0.x.toFixed(1) + ',' + h0.y.toFixed(1) + ' → ' + h1.x.toFixed(1) + ',' + h1.y.toFixed(1));
        });
        await step('nav', '去圖鑑（book）再回來：隊員還在、3D 畫布顯示', async () => {
            await run('__g34.nav.show("book")');
            await sleep(300);
            let s = await call('state');
            if (s.current !== 'book') return '去 book 沒去成，現在 ' + s.current;
            if (s.canvas !== 'none') return '在 book，3D 的畫布 display 是 ' + s.canvas;
            if (s.bgAlpha !== 1) return '在 book，Pixi 背景 alpha 是 ' + s.bgAlpha;
            await run('__g34.nav.show("camp")');
            await sleep(400);
            s = await call('state');
            if (s.renderer !== '3d' || s.canvas !== 'block' || s.bgAlpha !== 0) return '回營地：' + JSON.stringify(s);
            if (!(await G('Number.isFinite(g.hero.x)'))) return '隊員不見了';
        });
    }

    // ----- S3a：15 件會互動（itemacts.js）：3d、gl1 兩輪都走 -----
    async function actsSteps() {
        let list = [];
        const ids = () => list.map(a => a.id);
        const Q = id => JSON.stringify(id);
        const st = id => G('g.itemState(' + Q(id) + ')');
        const settle = async (id, ms = 3200) => (await call('actSim', id, ms / 1000)) !== null;
        const lampIds = ['make-13', 'route-6', 'glyph-16'];
        await step('acts', '放進存檔（15 件的關卡都有星）、開營地、15 件全在地上、idle 和燈都開好', async () => {
            list = await call('actsSeed');
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            if (!(await untilG('g.items.length > 0', 5000))) return '開了營地、地上還是沒有擺設';
            await sleep(2000);
            const got = await call('takeOutAll', ids());
            if (got.length !== list.length) return '只有 ' + got.length + ' 件在地上，缺：' + ids().filter(i => !got.includes(i)).join(',');
            await sleep(600);
            const bad = [];
            for (const a of list) {
                const s = await st(a.id);
                if (!s) { bad.push(a.id + '（3D 裡沒有）'); continue; }
                if ((a.idle || null) !== s.idle) bad.push(a.id + ' idle 是 ' + s.idle + '，該是 ' + (a.idle || null));
                if (!!a.light !== (s.light === true)) bad.push(a.id + ' light 是 ' + s.light);
            }
            note('地上 ' + (await G('g.items.length')) + ' 件');
            if (bad.length) return bad.join('；');
        });
        await step('acts', '每件 tryAct：狀態有變、2.5 秒（遊戲時間）內結束', async () => {
            const bad = [];
            for (const a of list) {
                const s0 = await st(a.id);
                if (!(await G('g.tryAct(' + Q(a.id) + ')'))) { bad.push(a.id + ' tryAct 回 false'); continue; }
                const s1 = await st(a.id);
                if (!s1 || !s1.act) { bad.push(a.id + ' tryAct 之後 act 是 ' + (s1 && s1.act)); continue; }
                const sim = await call('actSim', a.id, 2.5);        // 遊戲時間（固定 1/60 秒推進），不看牆上時鐘
                if (sim === null) { bad.push(a.id + ' 的 ' + s1.act + ' 超過 2.5 秒（遊戲時間）沒結束'); continue; }
                const s2 = await st(a.id);
                note(a.id + ' ' + s1.act + ' ' + sim.toFixed(2) + ' 秒（遊戲時間）');
                if (a.tap === 'light' && s2.light === s0.light) bad.push(a.id + ' 點了燈沒有變');
                if (a.tap === 'flip' && s2.flipped === s0.flipped) bad.push(a.id + ' 點了沙漏沒有翻');
            }
            if (bad.length) return bad.join('；');
        });
        await step('acts', '燈連點兩次回到原值、沙漏翻面再翻回', async () => {
            const bad = [];
            for (const id of lampIds) {
                const s0 = await st(id);
                await G('g.tryAct(' + Q(id) + ')'); await settle(id);
                const mid = await st(id);
                await G('g.tryAct(' + Q(id) + ')'); await settle(id);
                const s2 = await st(id);
                if (mid.light === s0.light || s2.light !== s0.light) bad.push(id + ' 亮暗 ' + s0.light + '→' + mid.light + '→' + s2.light);
            }
            const h0 = await st('measure-9');
            await G('g.tryAct("measure-9")'); await settle('measure-9');
            const h1 = await st('measure-9');
            await G('g.tryAct("measure-9")'); await settle('measure-9');
            const h2 = await st('measure-9');
            if (h1.flipped === h0.flipped || h2.flipped !== h0.flipped) bad.push('沙漏 ' + h0.flipped + '→' + h1.flipped + '→' + h2.flipped);
            if (bad.length) return bad.join('；');
        });
        await step('acts', '有 idle 的幾件：2 秒內矩陣都有變；idleOn = false 全部停住', async () => {
            const idleIds = list.filter(a => a.idle).map(a => a.id);
            const moved = await call('idleMoves', idleIds, 2200);
            const still = idleIds.filter(i => !moved.includes(i));
            note('idle ' + idleIds.length + ' 件，動的 ' + moved.length);
            if (still.length) return idleIds.length + ' 件裡 ' + still.join(',') + ' 2 秒內矩陣沒有變';
            await run('(__g34.screens.camp.game.world.idleOn = false, true)');
            await sleep(250);
            const after = await call('idleMoves', idleIds, 900);
            await run('(__g34.screens.camp.game.world.idleOn = true, true)');
            if (after.length) return 'idleOn = false 之後還在動：' + after.join(',');
        });
        await step('acts', '燈：全暗時光暈 visible 是 false；亮一盞有一個光暈；暗的時候看板像素真的變暗、亮的時候旁邊有光', async () => {
            const id = 'make-13';
            await run('__g34.screens.camp.open()');
            if (!(await G('g.tapThing(' + Q(id) + ')'))) return 'tapThing 回 false';
            await sleep(80); await G('g.arrive()');
            await settle(id); await sleep(900);
            // 中途回字串（沒過）也一定要把 idle 開回來：不然後面「氣球上下飄」會跟著量到 0（以前兩步一起時好時壞就是這樣連動的）
            try {
                await run('(__g34.screens.camp.game.world.idleOn = false, true)');
                const w = 'g.world';
                for (const l of lampIds) await G(w + '.itemLight(' + Q(l) + ', false)');
                await sleep(300);
                const h0 = await call('halo');
                const c0 = await call('callsStable');
                if (h0 && h0.visible) return '燈全暗了，光暈還是 visible（' + JSON.stringify(h0) + '）';
                await G(w + '.itemLight(' + Q(id) + ', true)');
                await sleep(300);
                const h1 = await call('halo');
                const c1 = await call('callsStable');
                if (!h1 || !h1.visible || h1.count !== 1) return '亮一盞，光暈該是 1 個、visible：' + JSON.stringify(h1);
                if (c1 !== c0 + 1) return '亮一盞，draw call 該多 1（' + c0 + ' → ' + c1 + '）';
                const lit = await call('look', id);
                await G(w + '.itemLight(' + Q(id) + ', false)');
                await sleep(300);
                const dim = await call('look', id);
                await run('(__g34.screens.camp.game.world.idleOn = true, true)');
                if (!lit || !dim) return '量不到那盞燈在畫面上的位置（看板的框或中心不在畫面裡）';
                const sum = a => a[0] + a[1] + a[2];
                note('看板中間 亮 ' + lit.inner.map(Math.round) + '｜暗 ' + dim.inner.map(Math.round) + '；兩側 亮 ' + lit.ring.map(Math.round) + '｜暗 ' + dim.ring.map(Math.round));
                if (!(sum(dim.inner) < sum(lit.inner) * 0.85)) return '暗的時候看板中間沒有明顯變暗（亮 ' + Math.round(sum(lit.inner)) + '、暗 ' + Math.round(sum(dim.inner)) + '）';
                const warm = a => a[0] - a[2];                       // 光暈是暖黃色：紅減藍變大
                if (!(warm(lit.ring) > warm(dim.ring) + 10)) return '亮的時候看板兩側沒有暖色光暈（紅減藍：亮 ' + Math.round(warm(lit.ring)) + '、暗 ' + Math.round(warm(dim.ring)) + '）';
                // 三盞燈現在都是暗的：下一步的截圖就是「燈暗」
            } finally { await run('(__g34.screens.camp.game.world.idleOn = true, true)'); }
        });
        await step('acts', '燈全部再亮起來：三個光暈', async () => {
            for (const l of lampIds) await G('g.world.itemLight(' + Q(l) + ', true)');
            await sleep(400);
            const h = await call('halo');
            if (!h || !h.visible || h.count !== 3) return '三盞都亮，光暈該是 3 個：' + JSON.stringify(h);
        });
        await step('acts', '真的走過去點（小野花、燈、鈴鐺、氣球）：走到→反應→泡泡', async () => {
            await run('(() => { const w = __g34.screens.camp.game.world; if (!w.__acts) { w.__acts = []; const o = w.itemAct; w.itemAct = (id, k, cb) => { w.__acts.push([id, k]); return o.call(w, id, k, cb); }; } return true; })()');
            for (const id of ['camp-flower', 'make-13', 'route-12', 'scale-3']) {
                await run('__g34.screens.camp.open()');
                const s0 = await st(id);
                await run('__g34.screens.camp.game.world.__acts.length = 0');
                if (!(await G('g.tapThing(' + Q(id) + ')'))) return id + ' tapThing 回 false';
                await sleep(80); await G('g.arrive()');
                const b = await untilG('g.bubble && g.bubble.title', 3000);
                const name = await run('__g34.Finds.findById(' + Q(id) + ').name');
                if (b !== name) return id + ' 泡泡標題是 ' + JSON.stringify(b) + '，該是 ' + JSON.stringify(name);
                const done = await run('__g34.screens.camp.game.world.__acts.map(a => a.join(":"))');
                const want = list.find(a => a.id === id).tap;
                if (!done.includes(id + ':' + want)) return id + ' 走到之後沒有做 ' + want + '（做的：' + done.join(',') + '）';
                if (want === 'light' && (await st(id)).light === s0.light) return id + ' 走到之後燈沒有變';
                await settle(id);
            }
        });
        await step('acts', '動作進行中：點它、拖它、收進背包、切佈置都不丟錯、不留殘影', async () => {
            await run('__g34.screens.camp.open()');
            const ghost = async what => {
                const n = await G('({ drawn: g.view3d.items.count, list: g.items.length, dragging: g.world.dragging.length })');
                if (n.drawn !== n.list) return what + '：3D 裡 ' + n.drawn + ' 件、清單 ' + n.list + ' 件';
                if (n.dragging) return what + '：還有 ' + n.dragging + ' 件浮著';
                const lp = await G('g.layout().problems');
                if (lp && lp.length) return what + '：版面 ' + lp.join('、') + '（隊員 ' + JSON.stringify(await G('({ x: g.hero.x, y: g.hero.y })')) + '）';
                return '';
            };
            // 氣球（升起 2 秒）：進行中點、切佈置、再切回來
            await G('g.tryAct("scale-3")');
            await sleep(300);
            const c = await G('g.center("scale-3")');
            if (c) { await finger.tap(c); await sleep(100); await G('g.arrive()'); }
            await G('g.decorate(true)'); await sleep(300); await G('g.decorate(false)');
            await sleep(2200);
            let bad = await ghost('點、切佈置之後');
            if (bad) return bad;
            // 氣球做到一半收進背包、再拿出來
            await G('g.tryAct("scale-3")'); await sleep(250);
            await G('g.stow("scale-3")');
            await sleep(200);
            if (await G('g.world.hasItem("scale-3")') || await G('g.itemState("scale-3")')) return '收進背包之後 3D 裡還有氣球';
            bad = await ghost('收氣球之後'); if (bad) return bad;
            await G('g.takeOut("scale-3")'); await sleep(300);
            if (!(await G('g.world.hasItem("scale-3")'))) return '拿出來之後 3D 裡沒有氣球';
            // 亮著的燈收進背包：光暈跟著收掉；拿出來是新的一件（亮著）
            await G('g.world.itemLight("make-13", true)'); await sleep(200);
            const hBefore = await call('halo');
            await G('g.stow("make-13")'); await sleep(250);
            const hAfter = await call('halo');
            if (!hBefore || !hAfter || hAfter.count !== hBefore.count - 1) return '收進一盞亮著的燈：光暈 ' + JSON.stringify(hBefore) + ' → ' + JSON.stringify(hAfter);
            await G('g.takeOut("make-13")'); await sleep(300);
            bad = await ghost('收燈、拿出來之後'); if (bad) return bad;
            // 佈置時、小野花正在點頭，用手指拖它
            await G('g.decorate(true)'); await sleep(1700);
            await G('g.tryAct("camp-flower")'); await sleep(150);
            const from = await G('g.center("camp-flower")');
            const hh = await G('({ x: g.hero.x, y: g.hero.y })');
            const to = from && (await call('dropTargets', 'camp-flower')).find(t => Math.hypot(t.c + 0.5 - hh.x, t.r + 0.5 - hh.y) >= 2);
            if (!from || !to) { await G('g.decorate(false)'); return { skip: '找不到小野花在畫面上的位置或可以放的格子' }; }
            if ((await G('g.pick(' + from.x + ',' + from.y + ')')) !== 'camp-flower') { await G('g.decorate(false)'); return '點頭進行中，pick 在小野花的中心拿到 ' + (await G('g.pick(' + from.x + ',' + from.y + ')')); }
            await finger.drag(from, { x: to.x, y: to.y });
            await sleep(300);
            const at = await G('g.cellOf("camp-flower")');
            await G('g.decorate(false)');
            await sleep(2200);
            if (at.c !== to.c || at.r !== to.r) return '拖到 ' + to.c + ',' + to.r + '，落在 ' + at.c + ',' + at.r;
            bad = await ghost('拖完之後'); if (bad) return bad;
            if (await G('g.drag')) return '放手之後 drag 還沒清掉';
        });
        await step('acts', '佈置模式 idle 停住（氣球不再上下飄）、走路時會飄', async () => {
            // 用模擬時間量（固定 1/60 秒推，不靠牆上時鐘；idle 的 bob 一圈 2.4 秒，量 2.6 秒一定走過一整圈）
            await run('__g34.screens.camp.open()');
            await settle('scale-3');
            const walk = await call('bobRange', 'scale-3', 2.6);
            await G('g.decorate(true)'); await G('g.simulate(2)');
            const deco = await call('bobRange', 'scale-3', 1);
            await G('g.decorate(false)'); await G('g.simulate(2)');
            note('氣球上下的幅度：走路 ' + walk.toFixed(3) + '、佈置 ' + deco.toFixed(5));
            if (!(walk > 0.01)) return '走路時氣球沒有上下飄（幅度 ' + walk + '）';
            if (!(deco < 1e-4)) return '佈置時氣球還在上下飄（幅度 ' + deco + '）';
        });
    }

    // ----- S3b：五件立體擺設（models3d.js；itemacts.js 的 ITEM_MODELS）：3d、gl1 兩輪都走 -----
    async function modelsSteps() {
        let list = [];
        const ids = () => list.map(a => a.id);
        const Q = id => JSON.stringify(id);
        const ms = id => call('modelState', id);
        const freeze = on => run('(__g34.pixi.ticker.' + (on ? 'stop' : 'start') + '(), true)');
        const hold = async (from, to, steps = 12) => {
            await finger.down(from);
            await sleep(40);
            for (let i = 1; i <= steps; i++) { await finger.move({ x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps }); await sleep(25); }
            await sleep(40);
        };
        const enterDecorate = async () => {
            await run('__g34.screens.camp.open()');
            if (await G('g.mode !== "decorate"')) {
                await G('g.decorate(true)');
                await until(() => run('__g34.screens.camp.game.world.cameraMode === "decorate"'), 1500);
                await sleep(1600);
            }
        };
        const leaveDecorate = async () => { await G('(g.noReach = false, g.decorate(false), true)'); await G('g.simulate(1.5)'); };
        /** 截一塊（那一件的中心附近，放大 scale 倍）存進 --shots 的資料夾。 */
        const clipShot = async (label, p, size = 300, scale = 2) => {
            if (!SHOTS || !p) return;
            await G('(g.world.frame(0), true)');
            const x = Math.max(0, Math.min(WIDTH - size, p.x - size / 2)), y = Math.max(0, Math.min(HEIGHT - size, p.y - size / 2));
            const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: size, height: size, scale } }).catch(() => null);
            if (shot) writeFileSync(join(SHOTS, String(++shotNo).padStart(3, '0') + '-' + round.name + '-models-' + label.replace(/[^\w一-鿿-]+/g, '_') + '.png'), Buffer.from(shot.data, 'base64'));
        };
        /** 隊員站到那一件旁邊（兩格以內、放得下的空格）、鏡頭跟過去。 */
        const standBy = id => G('(async () => { const cg = await import("/src/modules/grade34/campgrid.js"); const t = g.items.find(x => x.id === ' + Q(id) + '); const occ = {};'
            + ' for (const x of g.items) occ[x.c + "," + x.r] = x.id;'
            + ' for (const [dc, dr] of [[1, 0], [-1, 0], [1, 1], [-1, 1], [2, 0], [-2, 0], [0, -2]]) { const c = t.c + dc, r = t.r + dr; if (!cg.whyNot(g.map, occ, c, r)) { g.placeHero(c + 0.5, r + 0.5); g.world.follow(null, null, { snap: true }); g.simulate(0.5); return { c, r }; } }'
            + ' return null; })()');

        await step('models', '放進存檔、開營地、五件立體擺設在地上：world.models.ids 有它、看板縮成 0（hidden 是 false）、站在地上、每件 ≤ 800 個三角形', async () => {
            list = await call('modelsSeed');
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            if (!(await untilG('g.items.length > 0', 5000))) return '開了營地、地上還是沒有擺設';
            await sleep(2000);
            const got = await call('takeOutAll', ids());
            if (got.length !== list.length) return '只有 ' + got.length + ' 件在地上，缺：' + ids().filter(i => !got.includes(i)).join(',');
            const row = await call('spreadModels', ids());
            if (!row) return '找不到可以把五件排成一排的地方';
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            if (!(await untilG('g.items.length > 0', 5000))) return '重開營地、地上沒有擺設';
            await sleep(1500);
            for (const a of row) { const at = await G('g.cellOf(' + Q(a.id) + ')'); if (!at || at.c !== a.c || at.r !== a.r) return a.id + ' 沒有排到 ' + a.c + ',' + a.r + '（在 ' + JSON.stringify(at) + '）'; }
            await G('g.simulate(1.2)');
            const mids = await G('g.world.models ? g.world.models.ids : null');
            if (!mids) return 'world.models 是 null（沒有建立體擺設）';
            const bad = [];
            for (const a of list) {
                const s = await ms(a.id);
                if (mids.indexOf(a.id) < 0) { bad.push(a.id + ' 不在 world.models.ids'); continue; }
                if (s.kind !== a.model) bad.push(a.id + ' 的模型是 ' + s.kind + '（該是 ' + a.model + '）');
                if (s.hidden !== false) bad.push(a.id + ' hidden 是 ' + s.hidden);
                if (!(s.boardScale < 1e-6)) bad.push(a.id + ' 的看板沒有縮成 0（' + s.boardScale + '）');
                if (!s.root.visible) bad.push(a.id + ' 的模型看不到');
                if (!(s.triangles > 0 && s.triangles <= 800)) bad.push(a.id + ' 三角形 ' + s.triangles);
                if (!(Math.abs(s.low) < 0.02)) bad.push(a.id + ' 沒站在地上（最低點 y ' + s.low.toFixed(3) + '）');
                const at = await G('g.cellOf(' + Q(a.id) + ')');
                if (Math.abs(s.root.x - (at.c + 0.5)) > 1e-6) bad.push(a.id + ' 模型不在它那一格的中間（x ' + s.root.x + '，格子 ' + at.c + '）');
            }
            const info = await G('g.world.models.info');
            say('      立體擺設 ' + info.count + ' 件、draw call ' + info.calls + '、三角形 ' + info.triangles + '｜' + list.map(a => a.model + ' ' + info.per[a.id].triangles + ' 個三角形／' + info.per[a.id].meshes + ' 個 draw call').join('、'));
            if (bad.length) return bad.join('；');
        });
        if (!(await G('!!g.world.models'))) return;
        await step('models', '每件：隊員站在旁邊時 screenOf → pick 拿回同一件（氣球頂上要真的打到模型的三角形）；畫出來的框面積跟看板差不多、點擊的框補到 minItemBox、layout 沒問題（畫出來最短邊 ≥ 60）', async () => {
            await run('__g34.screens.camp.open()');
            await run('(__g34.screens.camp.game.world.idleOn = false, true)');
            const bad = [];
            try {
                for (const a of list) {
                    if (!(await standBy(a.id))) { bad.push(a.id + ' 旁邊找不到隊員能站的格子'); continue; }
                    const c = await G('g.center(' + Q(a.id) + ')');
                    if (!c) { bad.push(a.id + ' 沒有螢幕位置'); continue; }
                    const back = await G('g.world.pick({ x: ' + c.x + ', y: ' + c.y + ' }, ["item"])');
                    if (back !== a.id) bad.push(a.id + ' 的中心 pick 拿到 ' + back);
                    // 畫出來的框（模型）和同一個位置的看板（matrixOf 還在算）各多大
                    const sz = await G('(() => { const w = g.world, b = w.boxOf(' + Q(a.id) + '), M = new w.THREE.Matrix4(); w.parts.items.matrixOf(' + Q(a.id) + ', M);'
                        + ' const g0 = w.stage.globalOf(b.drawn.x0, b.drawn.y0), g1 = w.stage.globalOf(b.drawn.x1, b.drawn.y1); const xs = [], ys = [];'
                        + ' for (const ly of [0.08, 0.9]) for (const lx of [-0.42, 0.42]) { const v = new w.THREE.Vector3(lx, ly, 0).applyMatrix4(M); const q = w.screenOfPoint(v.x, v.z, v.y); xs.push(q.x); ys.push(q.y); }'
                        + ' return { mw: Math.abs(g1.x - g0.x), mh: Math.abs(g1.y - g0.y), bw: Math.max.apply(null, xs) - Math.min.apply(null, xs), bh: Math.max.apply(null, ys) - Math.min.apply(null, ys) }; })()');
                    note(a.id + ' 畫出來的框：立體 ' + Math.round(sz.mw) + '×' + Math.round(sz.mh) + '、看板 ' + Math.round(sz.bw) + '×' + Math.round(sz.bh));
                    round.modelBoxes = (round.modelBoxes || []).concat([a.model + ' ' + Math.round(sz.mw) + '×' + Math.round(sz.mh) + '（看板 ' + Math.round(sz.bw) + '×' + Math.round(sz.bh) + '）']);
                    if (!(sz.mw * sz.mh >= 0.75 * sz.bw * sz.bh)) bad.push(a.id + ' 畫出來的框 ' + Math.round(sz.mw) + '×' + Math.round(sz.mh) + ' 比看板 ' + Math.round(sz.bw) + '×' + Math.round(sz.bh) + ' 小太多（面積不到 75%）');
                    const hb = await G('(() => { const b = g.world.boxOf(' + Q(a.id) + '), g0 = g.world.stage.globalOf(b.x0, b.y0), g1 = g.world.stage.globalOf(b.x1, b.y1); return { w: Math.abs(g1.x - g0.x), h: Math.abs(g1.y - g0.y), min: g.minItemBox }; })()');
                    if (!(hb.w >= hb.min - 0.5 && hb.h >= hb.min - 0.5)) bad.push(a.id + ' 點擊的框 ' + Math.round(hb.w) + '×' + Math.round(hb.h) + ' 小於 ' + hb.min);
                    const lp = await G('g.layout().problems');
                    if (lp.length) bad.push(a.id + ' 旁邊：版面 ' + lp.join('、'));
                    await clipShot('特寫-' + a.model, c, 320, 2);
                }
            } finally { await run('(__g34.screens.camp.game.world.idleOn = true, true)'); }
            // 氣球頂上（比看板高、看板的表情符號畫不到的地方）：要真的打到模型的三角形（pickInfo 的 center 有距離），不是靠「點在空白處挑框」
            if (await standBy('scale-3')) {
                const top = await G('(() => { const w = g.world, r = w.models.groupOf("scale-3"); r.updateWorldMatrix(true, true); const sw = r.getObjectByName("model_balloon_swing");'
                    + ' sw.geometry.computeBoundingBox(); const b = sw.geometry.boundingBox.clone().applyMatrix4(sw.matrixWorld); const c = b.getCenter(new w.THREE.Vector3());'
                    + ' return { p: w.screenOfPoint(c.x, c.z, b.max.y - 0.07), y: b.max.y - 0.07 }; })()');
                const pi = await G('(() => { const i = g.world.pickInfo(' + JSON.stringify(top.p) + ', ["item"]); const c = i.candidates.find(x => x.id === "scale-3"); return { pick: i.pick, center: c ? c.center : "不是候選" }; })()');
                note('氣球頂上（y ' + top.y.toFixed(2) + '）：pick ' + pi.pick + '、center ' + pi.center);
                if (pi.pick !== 'scale-3' || typeof pi.center !== 'number') bad.push('氣球頂上打不到模型的形狀（pick ' + pi.pick + '、center ' + pi.center + '）');
            }
            say('      畫出來的框（立體 vs 同一位置的看板）：' + (round.modelBoxes || []).join('、'));
            if (bad.length) return bad.join('；');
        });
        await step('models', '真的手指點野餐籃、香菇、紙箱、燈籠、氣球：走到 → 泡泡是那一件的名字（燈籠會亮暗、氣球會升起）', async () => {
            const bad = [];
            for (const a of list) {
                await run('__g34.screens.camp.open()');
                await standBy(a.id);
                const c = await G('g.center(' + Q(a.id) + ')');
                const s0 = await ms(a.id);
                await finger.tap(c);
                await sleep(120);
                await G('g.arrive()');
                const b = await untilG('g.bubble && g.bubble.title', 3000);
                const name = await run('__g34.Finds.findById(' + Q(a.id) + ').name');
                if (b !== name) { bad.push(a.id + ' 泡泡標題是 ' + JSON.stringify(b) + '（該是 ' + name + '）'); continue; }
                if (a.model === 'lantern' && (await ms(a.id)).light === s0.light) bad.push('燈籠點了沒有變亮暗');
                if (a.model === 'balloon') { await G('g.simulate(0.7)'); const s1 = await ms(a.id); if (!(s1.swingY > s0.swingY + 0.5)) bad.push('氣球點了沒有升起（swing y ' + s0.swingY.toFixed(2) + ' → ' + s1.swingY.toFixed(2) + '）'); }
                await call('actSim', a.id, 3);
            }
            if (bad.length) return bad.join('；');
        });
        await step('models', '燈籠：暗了不發光、顏色乘 LIGHT_DIM、像素真的變暗；亮了有光暈；idle 是整個燈籠繞橫桿尖晃（木架不動）', async () => {
            const id = 'glyph-16';
            await run('__g34.screens.camp.open()');
            await standBy(id);
            await run('(__g34.screens.camp.game.world.idleOn = false, true)');
            await G('g.world.itemLight(' + Q(id) + ', true)'); await G('g.simulate(0.2)');
            const lit = await ms(id), h1 = await call('halo'), px1 = await call('look', id);
            await clipShot('燈籠-亮', await G('g.center(' + Q(id) + ')'), 300, 2);
            await G('g.world.itemLight(' + Q(id) + ', false)'); await G('g.simulate(0.2)');
            const dim = await ms(id), px0 = await call('look', id);
            await clipShot('燈籠-暗', await G('g.center(' + Q(id) + ')'), 300, 2);
            await G('g.world.itemLight(' + Q(id) + ', true)');
            await run('(__g34.screens.camp.game.world.idleOn = true, true)');
            const r0 = (await ms(id)).swingRz;
            // 只比兩個時間點的話，剛好落在同一個相位（晃到一樣的角度）就誤判沒在晃：模擬 1.6 秒、每 0.2 秒量一次，看範圍
            let rLo = r0, rHi = r0, s2 = null;
            for (let k = 0; k < 8; k++) { await G('g.simulate(0.2)'); s2 = await ms(id); rLo = Math.min(rLo, s2.swingRz); rHi = Math.max(rHi, s2.swingRz); }
            const sum = a => a[0] + a[1] + a[2];
            note('燈籠 亮：emissive ' + lit.emissive + '、中間 ' + (px1 && px1.inner.map(Math.round)) + '｜暗：emissive ' + dim.emissive + '、color ' + dim.color + '、中間 ' + (px0 && px0.inner.map(Math.round)) + '｜晃 ' + rLo.toFixed(3) + '～' + rHi.toFixed(3));
            if (!(lit.light === true && lit.emissive > 0)) return '亮著的時候紙燈沒有發光（light ' + lit.light + '、emissive ' + lit.emissive + '）';
            if (!h1 || !h1.visible || h1.count < 1) return '亮著沒有光暈：' + JSON.stringify(h1);
            if (!(dim.light === false && dim.emissive === 0 && Math.abs(dim.color - 0.5) < 0.01)) return '暗了：light ' + dim.light + '、emissive ' + dim.emissive + '、color ' + dim.color;
            if (!px0 || !px1 || !(sum(px0.inner) < sum(px1.inner) * 0.92)) return '像素沒有變暗（亮 ' + (px1 && Math.round(sum(px1.inner))) + '、暗 ' + (px0 && Math.round(sum(px0.inner))) + '）';
            if (!(rHi - rLo > 0.01) || Math.abs(s2.root.rz) > 1e-9) return 'idle：吊點那一層沒有晃（' + rLo + '～' + rHi + '）或木架跟著轉（' + s2.root.rz + '）';
        });
        await step('models', '氣球：升起來時只有氣球往上、繩子伸長、木樁留在地上；做完回原位', async () => {
            const id = 'scale-3';
            await run('__g34.screens.camp.open()');
            await standBy(id);
            await run('(__g34.screens.camp.game.world.idleOn = false, true)');
            await G('g.simulate(0.3)');
            const s0 = await ms(id);
            await G('g.tryAct(' + Q(id) + ')');
            await G('g.simulate(0.8)');
            const s1 = await ms(id);
            await clipShot('氣球-升起', await G('g.world.screenOfPoint(' + s1.root.x + ', ' + s1.root.z + ', 1.2)'), 360, 2);
            await call('actSim', id, 3);
            const s2 = await ms(id);
            await run('(__g34.screens.camp.game.world.idleOn = true, true)');
            note('氣球 swing y ' + s0.swingY.toFixed(2) + ' → ' + s1.swingY.toFixed(2) + ' → ' + s2.swingY.toFixed(2) + '；繩長 ' + s0.stringLen.toFixed(2) + ' → ' + s1.stringLen.toFixed(2) + '；根 y ' + s1.root.y.toFixed(3));
            if (!(s1.swingY > s0.swingY + 1)) return '氣球沒有升起來（' + s0.swingY + ' → ' + s1.swingY + '）';
            if (!(s1.stringLen > s0.stringLen + 1)) return '繩子沒有伸長（' + s0.stringLen + ' → ' + s1.stringLen + '）';
            if (!(Math.abs(s1.root.y - s0.root.y) < 1e-6 && Math.abs(s1.low) < 0.02)) return '木樁跟著飛起來了（根 y ' + s0.root.y + ' → ' + s1.root.y + '）';
            if (!(Math.abs(s2.swingY - s0.swingY) < 1e-3)) return '做完沒有回原位（' + s2.swingY + '）';
        });
        await step('models', '佈置模式：五件跟著輕輕搖（繞底邊）、拖著跟手指飄（畫在最上面、不佔拖著的那兩格）、放進別格', async () => {
            await enterDecorate();
            await G('(g.noReach = true, true)');
            const rz0 = {}, bad = [];
            for (const a of list) rz0[a.id] = (await ms(a.id)).root.rz;
            await G('g.simulate(0.3)');
            for (const a of list) if (Math.abs((await ms(a.id)).root.rz - rz0[a.id]) < 1e-4) bad.push(a.id + ' 佈置時沒有搖');
            if (SHOTS) await shotOf('models-佈置模式');
            // 拖紙箱到別格（隊員走不到＝擺設跟著手指飄）
            const id = 'cubes-2';
            const from = await G('g.center(' + Q(id) + ')');
            if ((await G('g.pick(' + from.x + ',' + from.y + ')')) !== id) { await leaveDecorate(); return bad.concat(['佈置時紙箱的中心 pick 拿到 ' + (await G('g.pick(' + from.x + ',' + from.y + ')'))]).join('；'); }
            const lt = (await call('lowTargets', id)) || [];
            const to = lt.filter(x => x.d > 3)[0];             // 離隊員遠一點（走不到＝擺設跟著手指，不是頂到頭上）、畫面下半（不被提示面板蓋住）
            if (!to) { await leaveDecorate(); return { skip: '紙箱沒有離隊員夠遠、可以搬去的格子' }; }
            await freeze(true);
            try {
                await hold(from, to);
                try {
                    await G('g.simulate(0.5)');
                    const s = await ms(id);
                    const d = await G('({ drag: !!g.drag, dragging: g.world.dragging })');
                    note('拖著：top ' + s.top + '、根 y ' + s.root.y.toFixed(2) + '、拖著的兩格 ' + JSON.stringify(s.slots) + '、dragging ' + JSON.stringify(d.dragging));
                    if (!d.drag) bad.push('拖著的時候 g.drag 是空的');
                    if (d.dragging.indexOf(id) < 0) bad.push('world.dragging 沒有紙箱');
                    if (s.slots[0] || s.slots[1]) bad.push('立體的拖著時 dragItem0／1 有一個是看得到的（' + JSON.stringify(s.slots) + '）');
                    if (!s.top) bad.push('拖著的時候模型沒有畫在最上面（top ' + s.top + '）');
                    if (!(s.root.y > 0.3)) bad.push('拖著的時候模型沒有浮起來（根 y ' + s.root.y + '）');
                    if (!(s.boardScale < 1e-6)) bad.push('拖著的時候看板冒出來了');
                    if (SHOTS) await clipShot('拖著跟手指飄', to, 360, 2);
                } finally { await finger.up(to); }
                await G('g.simulate(1)');
                const at = await G('g.cellOf(' + Q(id) + ')'), s3 = await ms(id);
                if (!at || at.c !== to.c || at.r !== to.r) bad.push('放手之後在 ' + JSON.stringify(at) + '（該是 ' + to.c + ',' + to.r + '）');
                if (s3.top) bad.push('放下之後模型還畫在最上面');
                if (!(Math.abs(s3.root.x - (to.c + 0.5)) < 1e-3)) bad.push('放下之後模型不在那一格（x ' + s3.root.x + '）');
            } finally { await freeze(false); await G('(g.noReach = false, true)'); }
            await leaveDecorate();
            if (bad.length) return bad.join('；');
        });
        await step('models', '舉在頭上：拖立體的一件，隊員頂在頭上——整個模型在頭頂上面（不插進頭裡）、不佔拖著的那兩格；放手放進那一格', async () => {
            await enterDecorate();
            const id = 'glyph-3', bad = [];
            const from = await G('g.center(' + Q(id) + ')');
            const targets = (await call('lowTargets', id)) || [];   // 畫面下半（頭上那一件不被提示面板蓋住），挑離隊員最近的
            if (!targets.length || !from) { await leaveDecorate(); return { skip: '香菇沒有可以搬去的格子' }; }
            const t = targets.slice().sort((a, b) => a.d - b.d)[0];
            await freeze(true);
            try {
                await hold(from, t);
                try {
                    await G('g.simulate(5, () => g.carry.k > 0.95 && !g.hero.walking)');
                    await G('g.simulate(0.3)');
                    const c = await G('g.carry'), s = await ms(id);
                    const head = await G('(() => { const a = g.world.hero.inner; return a.headTop() + a.debug.st.bodyY; })()');
                    note('頂著：k ' + c.k.toFixed(2) + '、模型最低點 ' + s.low.toFixed(3) + '、頭頂 ' + head.toFixed(3) + '、top ' + s.top + '、兩格 ' + JSON.stringify(s.slots));
                    if (!(c.k > 0.9)) bad.push('沒有頂到頭上（k ' + c.k.toFixed(2) + '）');
                    else {
                        if (!(s.low > head)) bad.push('模型插進頭裡（最低點 ' + s.low.toFixed(3) + '，頭頂 ' + head.toFixed(3) + '）');
                        const hp = await G(HERO);
                        if (!(Math.hypot(s.root.x - hp.x, s.root.z - hp.y) < 0.05)) bad.push('模型沒有在隊員正上方（差 ' + Math.hypot(s.root.x - hp.x, s.root.z - hp.y).toFixed(3) + ' 格）');
                        if (s.slots[0] || s.slots[1]) bad.push('頂著的時候 dragItem0／1 看得到');
                        if (!s.top) bad.push('頂著的時候模型沒有畫在最上面');
                        if (!(Math.abs(s.root.sx - 0.8) < 0.05)) bad.push('頂著的時候沒有縮成 0.8 倍（' + s.root.sx.toFixed(2) + '）');
                        if (SHOTS) await clipShot('舉在頭上', await G('g.world.screenOfPoint(g.hero.x, g.hero.y, 1.2)'), 360, 2);
                    }
                } finally { await finger.up(t); }
                await G('g.simulate(3)');                           // 放下有一下落地的晃（底邊會稍微斜進地面，跟看板一樣），等它停
                const at = await G('g.cellOf(' + Q(id) + ')'), s2 = await ms(id);
                if (!at || at.c !== t.c || at.r !== t.r) bad.push('放手之後在 ' + JSON.stringify(at) + '（該是 ' + t.c + ',' + t.r + '）');
                // 看底邊的位置（根），不看最低點：佈置模式裡擺設會輕輕搖，斜的時候底邊一角本來就會稍微進到地面（看板也一樣）
                if (!(Math.abs(s2.root.y) < 0.02) || s2.top) bad.push('放下 3 秒後模型沒有站回地上（底邊 y ' + s2.root.y.toFixed(3) + '、top ' + s2.top + '）');
            } finally { await freeze(false); }
            await leaveDecorate();
            if (bad.length) return bad.join('；');
        });
        // ----- S3b 修正（2026-12-27）：浮著的真的畫在最上面、點擊的框包住畫出來的每一處、滾筒彎曲、藏著的不畫、拿掉的真的離開場景 -----
        await step('models', '浮著的立體擺設真的畫在最上面（像素，不只看 top 旗標）：五件各自拖著經過隊員正後面——隊員蓋在它前面的那些像素，它自己的顏色照樣畫出來（被擋住的 ≤ 3%）', async () => {
            await enterDecorate();
            await G('(g.noReach = true, true)');
            const bad = [], h0 = await G(HERO);
            await freeze(true);
            try {
                for (const a of list) {
                    await G('(g.placeHero(' + h0.x + ', ' + h0.y + '), g.simulate(0.3), true)');
                    const from = await G('g.center(' + Q(a.id) + ')');
                    if (!from) { bad.push(a.id + ' 沒有螢幕位置'); continue; }
                    await finger.down(from);
                    await sleep(40);
                    let cur = from, best = null, worst = 0;
                    try {
                        // 手指停在隊員正後面 1 格的地上（擺設浮在那裡），再讓隊員站到它前面 hz 格：隊員在深度上真的比它近
                        const hp = await G(HERO), gz = hp.y - 1.0;
                        const to = await G('g.world.screenOfPoint(' + hp.x + ', ' + gz + ', 0)');
                        for (let i = 1; i <= 8; i++) { await finger.move({ x: cur.x + (to.x - cur.x) * i / 8, y: cur.y + (to.y - cur.y) * i / 8 }); await sleep(20); }
                        cur = to;
                        for (const dz of [0.6, 1.1, 1.6]) {
                            await G('(g.placeHero(' + hp.x + ', ' + (gz + dz) + '), g.simulate(0.5), true)');
                            const s = await ms(a.id), m = await call('occlusion', a.id);
                            if (!s.top) bad.push(a.id + ' 拖著的時候 top 不是 true');
                            if (m.mask < 300) { bad.push(a.id + ' 拖著時只畫出 ' + m.mask + ' 個像素（隊員在前 ' + dz + ' 格）'); continue; }
                            if (!best || m.overlap > best.m.overlap) best = { dz, m, to };
                            worst = Math.max(worst, m.occluded / m.mask);
                            if (m.occluded > Math.max(10, 0.03 * m.mask)) bad.push(a.id + '（隊員在前 ' + dz + ' 格）被擋住 ' + m.occluded + ' 個像素（模型自己 ' + m.mask + '、隊員也在畫的 ' + m.overlap + '）');
                        }
                        say('      ' + a.model + '：隊員在它前面畫的像素最多 ' + (best ? best.m.overlap : 0) + '（隊員在前 ' + (best ? best.dz : '-') + ' 格），被擋住 ' + (best ? best.m.occluded : '-') + '／模型自己 ' + (best ? best.m.mask : '-') + '，三個位置裡最多被擋住 ' + (worst * 100).toFixed(1) + '%');
                        // 氣球飄得高，隊員（比它矮）只擋得到繩子和結，所以它的門檻低；氣球主要靠下一步（兩件同時浮著）
                        const need = a.model === 'balloon' ? 12 : 300;
                        if (!best || best.m.overlap < need) bad.push(a.id + ' 測不準：隊員跟它重疊的像素只有 ' + (best ? best.m.overlap : 0) + '（要 ≥ ' + need + '，換個位置）');
                        if (SHOTS && best) {
                            await G('(g.placeHero(' + hp.x + ', ' + (gz + best.dz) + '), g.simulate(0.3), true)');
                            await clipShot('拖著經過隊員-' + a.model, await G('g.world.screenOfPoint(g.hero.x, g.hero.y, 0.9)'), 400, 2);
                        }
                    } finally {
                        for (let i = 1; i <= 8; i++) { await finger.move({ x: cur.x + (from.x - cur.x) * i / 8, y: cur.y + (from.y - cur.y) * i / 8 }); await sleep(15); }
                        await finger.up(from);
                        await G('g.simulate(1.2)');
                    }
                }
            } finally { await freeze(false); await G('(g.noReach = false, true)'); }
            await leaveDecorate();
            await standBy(list[0].id);             // 隊員是直接放的，回到站得住的格子
            if (bad.length) return bad.join('；');
        });
        await step('models', '同一幀兩件立體的都浮著：隊員站在其中一件正前面，兩件都畫在最上面（五件輪流，每件各跟隔壁那一件一起浮）、沒有東西浮著時 top 都是 false', async () => {
            await run('__g34.screens.camp.open()');
            const bad = [], rows = [];
            for (let n = 0; n < list.length; n++) {
                const a = list[n], b = list[n + 1 < list.length ? n + 1 : n - 1];
                const at = await G('g.cellOf(' + Q(a.id) + ')');
                await G('(g.placeHero(' + (at.c + 0.5) + ', ' + (at.r + 1.1) + '), g.world.follow(null, null, { snap: true }), g.simulate(0.6), true)');
                await run('(__g34.screens.camp.game.world.idleOn = false, true)');
                try {
                    const calm = await G('g.world.models.ids.map(id => g.world.models.info.per[id].top)');
                    if (calm.some(x => x)) bad.push('沒有東西浮著，top 卻是 ' + JSON.stringify(calm));
                    await G('(g.world.liftItem(' + Q(a.id) + ', 0.6), g.world.liftItem(' + Q(b.id) + ', 0.6), g.simulate(0.8), true)');
                    const sa = await ms(a.id), sb = await ms(b.id);
                    if (!(sa.top && sb.top)) bad.push(a.model + '＋' + b.model + ' 都浮著，top 是 ' + sa.top + '、' + sb.top);
                    const ma = await call('occlusion', a.id), mb = await call('occlusion', b.id);
                    rows.push(a.model + ' 畫出 ' + ma.mask + '、隊員重疊 ' + ma.overlap + '、被擋住 ' + ma.occluded + '（旁邊那件 ' + b.model + ' 被擋住 ' + mb.occluded + '／' + mb.mask + '）');
                    if (ma.mask < 300 || mb.mask < 300) bad.push(a.model + '＋' + b.model + ' 浮著時其中一件畫不出來（' + ma.mask + '、' + mb.mask + '）');
                    if (ma.occluded > Math.max(10, 0.03 * ma.mask) || mb.occluded > Math.max(10, 0.03 * mb.mask)) bad.push('兩件浮著時被擋住：' + a.model + ' ' + ma.occluded + '／' + ma.mask + '、' + b.model + ' ' + mb.occluded + '／' + mb.mask);
                    const need = a.model === 'balloon' ? 12 : 300;
                    if (ma.overlap < need) bad.push('測不準：隊員跟 ' + a.model + ' 重疊的像素只有 ' + ma.overlap + '（要 ≥ ' + need + '）');
                    if (SHOTS && n === 2) await clipShot('兩件同時浮著', await G('g.world.screenOfPoint(g.hero.x, g.hero.y, 0.9)'), 520, 2);
                } finally {
                    await G('(g.world.cancelDrag(), g.simulate(1.2), true)');
                    await standBy(a.id);                       // 隊員回到站得住的格子（剛才為了站在它前面是直接放的）
                    await run('(__g34.screens.camp.game.world.idleOn = true, true)');
                }
            }
            say('      兩件同時浮著、隊員站在前面：' + rows.join('｜'));
            if (bad.length) return bad.join('；');
        });
        await step('models', '模型有跟著滾筒彎曲：每一片的材質編譯出來有 uLogZ、uLogR（用 kit.lambert 才有；換成沒彎的材質就沒有）', async () => {
            await run('__g34.screens.camp.open()');
            const bad = [];
            for (const a of list) {
                const parts = await call('bendOf', a.id);
                if (!parts.length) bad.push(a.id + ' 沒有任何一片');
                for (const p of parts) if (!p.bent) bad.push(p.name + ' 沒有滾筒彎曲');
            }
            if (bad.length) return bad.join('；');
        });
        await step('models', '藏著的不畫、拿掉的真的離開場景：還在等著落下的那一件 root.visible 是 false 也不算 draw call，落下後才畫；removeItem 之後 mesh 不在場景裡', async () => {
            await run('__g34.screens.camp.open()');
            const r = await G('(() => { const w = g.world, id = "chk-drop"; w.addItem(id, "📦", 1, 1, { size: 0.9, drop: 1, model: "box" });'
                + ' const root = w.models.groupOf(id); if (!root) return { err: "沒有建模型" };'
                + ' w.frame(0, { render: false });'
                + ' const waiting = { visible: root.visible, calls: w.models.info.calls, per: w.models.info.per[id] };'
                + ' g.simulate(1.6);'
                + ' const landed = { visible: root.visible, calls: w.models.info.calls };'
                + ' w.removeItem(id);'
                + ' return { waiting, landed, gone: root.parent === null && w.scene.getObjectById(root.id) === undefined, has: w.models.ids.indexOf(id) >= 0 }; })()');
            say('      等著落下：visible ' + (r.waiting && r.waiting.visible) + '、draw call ' + (r.waiting && r.waiting.calls) + '｜落下後：visible ' + (r.landed && r.landed.visible) + '、draw call ' + (r.landed && r.landed.calls) + '｜拿掉：離開場景 ' + r.gone);
            if (r.err) return r.err;
            const bad = [];
            if (r.waiting.visible !== false) bad.push('還在等著落下的模型 root.visible 是 ' + r.waiting.visible);
            if (!(r.landed.visible === true && r.landed.calls > r.waiting.calls)) bad.push('落下之後沒有畫出來（visible ' + r.landed.visible + '、draw call ' + r.waiting.calls + ' → ' + r.landed.calls + '）');
            if (!r.gone || r.has) bad.push('removeItem 之後模型還在場景裡（離開場景 ' + r.gone + '、ids 還有 ' + r.has + '）');
            if (bad.length) return bad.join('；');
        });
        await step('models', '點擊的框包住模型畫出來的每一處：五件各自只畫模型，每個畫到的像素都在框裡（1 像素以內）——含紙箱打開的蓋子最外緣；最左、最右、最上、最下的點 pick 拿得到它', async () => {
            await run('__g34.screens.camp.open()');
            await run('(__g34.screens.camp.game.world.idleOn = false, true)');
            const bad = [];
            try {
                for (const a of list) {
                    if (!(await standBy(a.id))) { bad.push(a.id + ' 旁邊找不到隊員能站的格子'); continue; }
                    await G('g.simulate(0.6)');
                    const c = await call('clickable', a.id);
                    say('      ' + a.model + '：畫出 ' + c.mask + ' 個像素、在框外 ' + c.outside + '｜框 ' + Math.round(c.rect.x0) + '～' + Math.round(c.rect.x1) + '、' + Math.round(c.rect.y0) + '～' + Math.round(c.rect.y1) + (c.far ? '（最遠 ' + c.far.out.toFixed(1) + ' 像素，在 ' + Math.round(c.far.x) + ',' + Math.round(c.far.y) + '）' : ''));
                    if (c.mask < 300) { bad.push(a.id + ' 只畫出 ' + c.mask + ' 個像素'); continue; }
                    if (c.outside > 0) bad.push(a.id + ' 有 ' + c.outside + ' 個像素在點擊的框外（最遠 ' + c.far.out.toFixed(1) + ' 像素）');
                    for (const p of c.pts) {
                        const i = await G('(() => { const i = g.world.pickInfo({ x: ' + p.x + ', y: ' + p.y + ' }, ["item"]); return { pick: i.pick, has: i.candidates.some(x => x.id === ' + Q(a.id) + ') }; })()');
                        if (!i.has) bad.push(a.id + ' 的' + { l: '最左', r: '最右', t: '最上', b: '最下' }[p.n] + '那一點（' + Math.round(p.x) + ',' + Math.round(p.y) + '）不在候選裡（pick ' + i.pick + '）');
                    }
                }
            } finally { await run('(__g34.screens.camp.game.world.idleOn = true, true)'); }
            if (bad.length) return bad.join('；');
        });
        await step('models', '收進背包再拿出來：模型跟著收掉、拿出來是新的一件（看得到、看板還是 0）', async () => {
            await run('__g34.screens.camp.open()');
            const bad = [];
            for (const id of ['camp-basket', 'glyph-16']) {
                await run('(window.__keep = __g34.screens.camp.game.world.models.groupOf(' + Q(id) + '), true)');
                await G('g.stow(' + Q(id) + ')'); await G('g.simulate(0.2)');
                const off = await run('(() => { const r = window.__keep, w = __g34.screens.camp.game.world; return !!r && r.parent === null && w.scene.getObjectById(r.id) === undefined; })()');
                if (!off) bad.push(id + ' 收進背包之後模型的 mesh 還在場景裡');
                const gone = await G('g.world.models.ids');
                if (gone.indexOf(id) >= 0) bad.push(id + ' 收進背包之後模型還在');
                await G('g.takeOut(' + Q(id) + ')'); await G('g.simulate(1)');
                const s = await ms(id);
                if (!s.model || !s.root.visible || !(s.boardScale < 1e-6)) bad.push(id + ' 拿出來之後：model ' + s.model + '、看得到 ' + (s.root && s.root.visible) + '、看板 ' + s.boardScale);
            }
            const n = await G('({ drawn: g.view3d.items.count, list: g.items.length })');
            if (n.drawn !== n.list) bad.push('3D 裡 ' + n.drawn + ' 件、清單 ' + n.list + ' 件');
            if (bad.length) return bad.join('；');
        });
    }
    /** ?webgl1&toon=all：立體擺設也是卡通材質。 */
    async function modelsToonStep() {
        await step('models', '?toon=all：立體擺設的材質也是卡通的', async () => {
            const mids = await G('g.world.models ? g.world.models.ids : null');
            if (!mids) return 'world.models 是 null';
            if (!mids.length) return { skip: '地上沒有立體擺設' };
            const bad = [];
            for (const id of mids) if (!(await call('modelState', id)).toon) bad.push(id);
            say('      立體擺設 ' + mids.length + ' 件，卡通材質：' + (mids.length - bad.length));
            if (bad.length) return '不是卡通材質：' + bad.join(',');
        });
    }
    /** ?nomodel：五件照舊是看板（world.models 是 null）、點得到、版面沒問題。 */
    async function noModelRound() {
        if (!(await openRound('nomodel', '?debug&nomodel', '立體擺設照舊用看板（?nomodel）'))) return;
        await step('boot', '開機：renderer 是 3d、world.models 是 null', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            if (await G('g.world.models !== null')) return '?nomodel 時 world.models 不是 null';
        }, { always: true });
        if (seenRounds.at(-1).fail !== 0) return;
        await step('models', '五件在地上、看板畫著（不是 0）、沒有模型；screenOf → pick 拿回同一件', async () => {
            const list = await call('modelsSeed');
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            if (!(await untilG('g.items.length > 0', 5000))) return '開了營地、地上還是沒有擺設';
            await sleep(2000);
            const got = await call('takeOutAll', list.map(a => a.id));
            if (got.length !== list.length) return '只有 ' + got.length + ' 件在地上';
            await G('g.simulate(1.2)');
            await run('__g34.screens.camp.open()');
            const bad = [];
            for (const a of list) {
                const s = await call('modelState', a.id);
                if (s.model || !(s.boardScale > 0.1) || s.hidden) bad.push(a.id + '：model ' + s.model + '、看板 ' + s.boardScale + '、hidden ' + s.hidden);
            }
            const picks = await call('pickBack');
            for (const [id, back] of picks) if (list.some(a => a.id === id) && back !== id) bad.push(id + ' 的中心 pick 拿到 ' + back);
            const m = await sampleNow();
            say('      ?nomodel：draw call ' + m.calls + '、三角形 ' + m.triangles);
            if (bad.length) return bad.join('；');
        });
    }

    /** 全部過關：地上放到 80 件，draw call 還是 ≤ 120、layout 沒問題。 */
    async function fullStep() {
        await step('full', '擺滿 80 件：draw call ≤ 120、layout 空', async () => {
            await call('seed', true);
            await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
            note('放進去：' + await call('fillGround'));
            await run('__g34.screens.camp.refresh()');
            await sleep(1500);
            const n = await G('g.items.length');
            const s = await call('state');
            // 量 JS 時間要等最近 120 幀都是滿載的樣子
            await sleep(1500);
            const m = await sampleNow();
            round.full = m;
            if (m && m.avgMs !== null) round.avgMs = m.avgMs;
            say('      地上 ' + n + ' 件｜draw call ' + m.calls + '｜三角形 ' + m.triangles + '｜frameInfo.avgMs ' + m.avgMs.toFixed(2) + '（max ' + m.maxMs.toFixed(2) + '、renderMs ' + m.renderMs.toFixed(2) + '）｜webgl2 ' + m.webgl2);
            say('      每段平均毫秒：' + Object.keys(m.steps).map(k => k + ' ' + m.steps[k].toFixed(3)).join('、'));
            if (m.triangles > 100000) say('      ⚠ 三角形 ' + m.triangles + ' 超過 10 萬（目標）');
            if (m.avgMs > 4) say('      ⚠ frameInfo.avgMs ' + m.avgMs.toFixed(2) + ' 超過 4 毫秒（目標）');
            if (n < 60) return '只擺上去 ' + n + ' 件（要接近 80）';
            if (s.renderer !== '3d') return 'renderer 變成 ' + s.renderer;
            if (!(s.calls >= 1 && s.calls <= 120)) return 'draw call ' + s.calls;
        });
        await step('full', '擺滿 80 件、三盞燈全亮（光暈）：draw call ≤ 120', async () => {
            const lamps = ['make-13', 'route-6', 'glyph-16'];
            for (const id of lamps) {
                if (await G('g.cellOf(' + JSON.stringify(id) + ')')) continue;
                const victim = await G('g.items.map(t => t.id).find(x => ' + JSON.stringify(lamps) + '.indexOf(x) < 0 && x.indexOf("camp-") !== 0)');
                if (victim) await G('g.stow(' + JSON.stringify(victim) + ')');
                await G('g.takeOut(' + JSON.stringify(id) + ')');
            }
            for (const id of lamps) {
                if (!(await G('g.cellOf(' + JSON.stringify(id) + ')'))) return id + ' 放不上地面';
                await G('g.world.itemLight(' + JSON.stringify(id) + ', true)');
            }
            await sleep(1500);
            const n = await G('g.items.length');
            const m = await sampleNow();
            const h = await call('halo');
            say('      地上 ' + n + ' 件、三盞燈全亮｜draw call ' + m.calls + '｜三角形 ' + m.triangles + '｜光暈 ' + JSON.stringify(h) + '｜items 這一段 ' + (m.steps && m.steps.items !== undefined ? m.steps.items.toFixed(3) : '?') + ' 毫秒');
            if (n < 60) return '只擺上去 ' + n + ' 件';
            if (!h || !h.visible || h.count !== 3) return '三盞燈亮著，光暈該是 3 個：' + JSON.stringify(h);
            if (m.calls > 120) return 'draw call ' + m.calls + ' 超過 120';
        });
        await step('full', '擺滿 80 件、五件立體擺設都在地上（三盞燈亮著）：draw call ≤ 120、layout 空', async () => {
            const { ITEM_MODELS } = await run('import("/src/modules/grade34/itemacts.js").then(m => ({ ITEM_MODELS: m.ITEM_MODELS }))');
            const want = Object.keys(ITEM_MODELS), keep = want.concat(['make-13', 'route-6', 'glyph-16']);
            for (const id of want) {
                if (await G('g.cellOf(' + JSON.stringify(id) + ')')) continue;
                const victim = await G('g.items.map(t => t.id).find(x => ' + JSON.stringify(keep) + '.indexOf(x) < 0 && x.indexOf("camp-") !== 0)');
                if (victim) await G('g.stow(' + JSON.stringify(victim) + ')');
                await G('g.takeOut(' + JSON.stringify(id) + ')');
            }
            for (const id of want) if (!(await G('g.cellOf(' + JSON.stringify(id) + ')'))) return id + ' 放不上地面';
            await sleep(1500);
            const n = await G('g.items.length');
            const mi = await G('g.world.models ? g.world.models.info : null');
            await sleep(1500);
            const m = await sampleNow();
            say('      地上 ' + n + ' 件（立體 ' + (mi ? mi.count + ' 件、' + mi.calls + ' 個 draw call、' + mi.triangles + ' 個三角形' : '沒有') + '）｜draw call ' + m.calls + '｜三角形 ' + m.triangles + '｜frameInfo.avgMs ' + m.avgMs.toFixed(2)
                + '｜items 這一段 ' + (m.steps && m.steps.items !== undefined ? m.steps.items.toFixed(3) : '?') + '、models 這一段 ' + (m.steps && m.steps.models !== undefined ? m.steps.models.toFixed(3) : '?') + ' 毫秒');
            round.fullModels = m;
            if (n < 60) return '只擺上去 ' + n + ' 件';
            if (mi && mi.count !== want.length) return '立體擺設只有 ' + mi.count + ' 件';
            if (m.calls > 120) return 'draw call ' + m.calls + ' 超過 120';
        });
    }

    // ---------- 收尾 ----------
    say('');
    let all = true;
    for (const r of seenRounds) {
        if (r.fail) all = false;
        if (r.maxCalls) say(r.name + ' 畫了多少：draw call 最大 ' + r.maxCalls + '、三角形最大 ' + r.triangles + '、擺滿時 avgMs ' + r.avgMs.toFixed(2));
        say(r.name + '：過 ' + r.pass + ' 項、不過 ' + r.fail + ' 項' + (r.skip ? '、跳過 ' + r.skip + ' 項' : '') + '（共 ' + r.n + '）');
    }
    return all && seenRounds.length > 0;
}

// ---------- 關掉自己開的東西 ----------
function cleanAll() {
    if (cleaned) return;
    cleaned = true;
    for (const fn of cleanups.splice(0).reverse()) { try { fn(); } catch (e) { /* 盡量收 */ } }
}
process.on('exit', cleanAll);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(sig, () => { cleanAll(); process.exit(130); });

const started = Date.now();
let ok = false;
try {
    ok = await main();
} catch (e) {
    console.error('這支檢查自己出事了：' + (e && e.stack ? e.stack : e));
} finally {
    cleanAll();
}
say('花了 ' + Math.round((Date.now() - started) / 1000) + ' 秒');
if (ok) say('都過了。');
process.exit(ok ? 0 : 1);
