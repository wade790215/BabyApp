// 自動走一遍三、四年級模組的營地（2026-12-25）：在背景用看不到視窗的瀏覽器，真的點、真的拖，確認 3D 營地沒有偷偷退回 2D、
// 每個固定物、面板、佈置都正常，每一步之後 __g34.errors 和 game.layout().problems 都是空的。
//
//     node tools/g34-camp-check.mjs                  走三輪；都好印「都過了。」結束碼 0，有一項不過列出來、結束碼 1
//       --port N        用已經開著的伺服器（要能開 /src/modules/grade34/），不自己開
//       --size 1024x768 螢幕大小（預設 1600x900）
//       --only 段名     只走這幾段（逗號隔開）：輪名 3d,2d,nogl；或段名 boot,fixed,panels,decorate,fingers,nav,full
//                       （開機和放進存檔那兩步一定會走）
//       --shots 資料夾  每一步存一張截圖
//       --verbose       每一步多印幾行細節
//       --inject 名字   自我測試：故意搞壞一處，看這支會不會紅（renderer＝假裝退回 2D、errors＝塞一筆錯、panel＝告示板面板不開）
//
// 三輪：
//   3d    ?debug          營地要真的是 3D（game.renderer === '3d'），不是就整輪算失敗——這支存在的理由就是不讓「偷偷退回 2D」過關
//   2d    ?debug&camp2d   舊的 2D 版，跑兩邊都有的那些步驟（同一段程式）
//   nogl  ?debug&nogl     假裝建不起 WebGL：要退回 2D、fallback 有寫原因、告示板走得到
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
        heroDist(c, r) { const h = game().hero; return near({ x: h.x, y: h.y }, { x: c + 0.5, y: r + 0.5 }); },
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
    const urls = new Map();
    const send = await connect(await startBrowser(), (method, p) => {
        if (method === 'Network.requestWillBeSent') urls.set(p.requestId, p.request.url);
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
        round = { name, seen: 0, pass: 0, fail: 0, skip: 0, n: 0 };
        seenRounds.push(round);
        say('');
        say('第 ' + seenRounds.length + ' 輪 ' + label + '（' + query + '）');
        await send('Storage.clearDataForOrigin', { origin: site, storageTypes: 'all' }).catch(() => null);
        failedLoads.length = 0;
        await send('Page.navigate', { url: site + PATH + query });
        const ok = await until(() => run('!!(window.__c && __c.ready())').catch(() => false), 45000, 200);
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
    const is3d = () => round.name === '3d';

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
    const runs = n => !ONLY || !ONLY.some(g => ['3d', '2d', 'nogl'].includes(g)) || ONLY.includes(n);
    // ---------- 第一輪：3D ----------
    if (runs('3d')) {
        if (await openRound('3d', '?debug', '3D')) {
            await step('boot', '開機：renderer 是 3d、沒有退回 2D、畫布顯示', async () => {
                if (INJECT === 'renderer') await run('(__g34.screens.camp.game.renderer = "2d", true)');
                const s = await call('state');
                if (s.current !== 'camp') return '現在的畫面是 ' + s.current + '，不是 camp';
                if (s.renderer !== '3d') return 'renderer 是 ' + JSON.stringify(s.renderer) + '（不是 3d；fallback：' + JSON.stringify(s.fallback) + '）——偷偷退回 2D 不算過';
                if (s.fallback) return 'fallback 不是空的：' + s.fallback;
                if (s.canvas !== 'block') return '3D 的畫布 display 是 ' + s.canvas;
                if (s.bgAlpha !== 0) return 'Pixi 背景 alpha 是 ' + s.bgAlpha + '（3D 營地時要 0）';
                if (s.lost) return 'WebGL context 被收走了';
                await sleep(500);
                const calls = (await call('state')).calls;
                note('draw call ' + calls + '、webgl2 ' + s.webgl2);
                if (!(calls >= 1 && calls <= 120)) return 'draw call ' + calls + '，不在 1～120 之間';
            }, { always: true });
            if (seenRounds.at(-1).fail === 0) {
                await seedAndOpen();
                await step('boot', '擺設落完後 draw call 在 1～120、renderer 還是 3d', async () => {
                    const s = await call('state');
                    note('draw call ' + s.calls);
                    if (s.renderer !== '3d') return 'renderer 變成 ' + s.renderer;
                    if (!(s.calls >= 1 && s.calls <= 120)) return 'draw call ' + s.calls;
                });
                await commonSteps()();
                await fingerSteps();
                await navSteps();
                await fullStep();
            } else {
                say('  （開機那一步沒過，這一輪後面不走）');
            }
            const fresh = [...new Set(failedLoads)].filter(f => !/favicon/.test(f));
            for (const f of fresh) say('  ⚠ 抓不到的檔（沒算進不過）：' + f);
        }
    }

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
        await step('fingers', '每件擺設：螢幕中心 pick 拿回同一件', async () => {
            await run('__g34.screens.camp.open()');
            await sleep(300);
            const list = await call('pickBack');
            if (!list.length) return '畫面裡沒有擺設可以量';
            const wrong = list.filter(([id, got]) => id !== got);
            note('量了 ' + list.length + ' 件');
            if (wrong.length) return wrong.length + ' 件對不上：' + wrong.map(([id, got]) => id + '→' + got).join('、');
        });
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
            note('地上 ' + n + ' 件，draw call ' + s.calls);
            if (n < 60) return '只擺上去 ' + n + ' 件（要接近 80）';
            if (s.renderer !== '3d') return 'renderer 變成 ' + s.renderer;
            if (!(s.calls >= 1 && s.calls <= 120)) return 'draw call ' + s.calls;
        });
    }

    // ---------- 收尾 ----------
    say('');
    let all = true;
    for (const r of seenRounds) {
        if (r.fail) all = false;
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
