// 自動走一遍網頁版（2026-12-23）：用看不到視窗的瀏覽器打開每一個畫面、真的點每一個入口，確認 window.__babyapp.errors 是空的。
//
//     node tools/web-check.mjs                      走一遍，印哪裡不對；都好結束碼 0，有問題 1
//     node tools/web-check.mjs --save 檔.json       把走到的樣子存起來（搬檔案之前跑一次）
//     node tools/web-check.mjs --against 檔.json    走完跟存著的那一份比，有一個地方不一樣也算有問題（搬完再跑）
//       --size 1024x768    螢幕大小（預設 1600x900）
//       --root 資料夾      送哪一份（預設 web/；打包好的那一份是 Builds/web-site）
//       --quick            只開畫面、點入口，不逐一點玩法裡的東西
//       --only 哪幾段      只走這幾段（逗號隔開：rooms,books,routines,grownups），抓問題時用；跟 --against 一起用的話沒走的都算不一樣
// 有問題的當下會把狀態印出來、存一張截圖在 Builds/web-check-shots/。
//
// 自己開一個本機伺服器（空的埠）和一個用完就丟設定檔的 Chrome／Edge，走完只關自己開的那兩個；不需要 npm，要 Node 22 以上。
//
// 走的路：
//   1. 開機：建了哪些畫面、每個畫面的節點長什麼樣（名字的樹，算成指紋）
//   2. 首頁每一間：每一個入口真的點下去 → 有沒有到該到的畫面 → 版面檢查 → 在上面亂點一輪、換過每一種難度 →
//      長按家那條路回來 → 有沒有回到原本那一間。小東西也點。箭頭真的按、走一圈
//   3. 書櫃上每一組卡、一天的流程每一站的每一樣東西
//   4. 大人那邊：長按齒輪 → 說明 → 設定 → 錄音室（每個分類每一頁列了哪些）、家人卡、同步；中英文各看一次設定頁的字、切兩次年齡看寫了哪些鍵
// 亂數是固定的種子，所以同一份程式走兩次，報告要一樣。畫面好不好看、聲音對不對、實機上順不順，這支都看不到。
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const flag = name => args.includes('--' + name);
const [WIDTH, HEIGHT] = option('size', '1600x900').split('x').map(Number);
const ROOT = resolve(option('root', join(REPO, 'web')));
const ONLY = option('only') ? option('only').split(',') : null;
const part = name => !ONLY || ONLY.includes(name);
const SPEED = 3;                    // App 的時間走快一點（ticker.speed），聲音不受影響
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hash = text => createHash('sha1').update(text).digest('hex').slice(0, 12);

const cleanups = [];
const problems = [];
const report = { size: WIDTH + 'x' + HEIGHT, screens: {}, rooms: {}, decks: {}, routines: {}, grownups: {} };
const say = text => console.log(text);
const bad = text => { problems.push(text); say('  ✗ ' + text); };
const SHOTS = join(REPO, 'Builds', 'web-check-shots');

// ---------- 開伺服器和瀏覽器 ----------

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
    const child = spawn('python', [join(REPO, 'tools', 'web-serve.py'), String(port), ROOT, '--sync-dir', join(REPO, 'Builds', 'web-check-sync')],
        { stdio: 'ignore', windowsHide: true });
    cleanups.push(() => killTree(child));
    for (let i = 0; i < 100; i++) {
        try { if ((await fetch('http://localhost:' + port + '/index.html')).ok) return 'http://localhost:' + port; } catch (e) { /* 還沒好 */ }
        await sleep(100);
    }
    throw new Error('本機伺服器開不起來');
}

async function startBrowser() {
    const exe = findBrowser();
    if (!exe) throw new Error('找不到 Chrome 或 Edge');
    const base = join(REPO, 'Builds');
    mkdirSync(base, { recursive: true });
    const profile = mkdtempSync(join(base, 'web-check-'));
    const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run',
        '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--window-size=' + WIDTH + ',' + HEIGHT, 'about:blank'],
    { stdio: 'ignore', windowsHide: true });
    cleanups.push(async () => {
        killTree(child);
        for (let i = 0; i < 20 && existsSync(profile); i++) {
            try { rmSync(profile, { recursive: true, force: true }); } catch (e) { await sleep(250); }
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

// ---------- 放進網頁裡的小工具（window.__check） ----------

function pageTools(speed) {
    const app = () => window.__babyapp.app;
    const live = n => n.activeInHierarchy === undefined || n.activeInHierarchy;
    const walk = (n, fn) => { fn(n); for (const c of n.children || []) walk(c, fn); };
    const problemsOf = l => (l && Array.isArray(l.problems) ? l.problems : []);
    /** 畫面掛出來給除錯用的那些物件（screen.room、screen.game…） */
    const debugOf = screen => Object.keys(screen).filter(k => {
        if (k[0] === '_') return false;
        const v = Object.getOwnPropertyDescriptor(screen, k).value;
        return v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype &&
            Object.keys(v).some(f => f === 'layout' || /^cycle/.test(f));
    }).map(k => screen[k]);
    const last = [];
    window.__check = {
        ready() { return !!(app() && app().current && !document.getElementById('loading') && app().screens.home.room && app().screens.home.room.phase === 'idle' && app().screens.home.room.loaded); },
        start() {
            app().pixi.ticker.speed = speed;
            // 最近幾下點擊：什麼時候、在哪、點到誰（出問題時印出來）
            for (const type of ['pointerdown', 'pointerup', 'pointercancel']) {
                window.addEventListener(type, e => {
                    const hit = app().pixi.renderer.events.rootBoundary.hitTest(e.clientX, e.clientY), path = [];
                    for (let n = hit; n && path.length < 4; n = n.parent) path.push(n.label);
                    last.push([Math.round(performance.now()), type, Math.round(e.clientX), Math.round(e.clientY), path.join(' < '), app().current, app().screens.home.room.phase, app().veil.info.blocking]);
                    if (last.length > 6) last.shift();
                }, true);
            }
        },
        last() { return { now: Math.round(performance.now()), events: last }; },
        /** 節點的樹：深度＋名字（順序也算），一個字串 */
        tree(name) {
            const out = [];
            const go = (n, d) => { out.push(d + ':' + (n.label || '')); for (const c of n.children || []) go(c, d + 1); };
            go(app().screens[name], 0);
            return out.join('\n');
        },
        texts(name) {
            const out = [];
            walk(app().screens[name], n => { if (typeof n.text === 'string' && n.text && live(n) && n.toWorld) out.push(n.text); });
            return out;
        },
        /** 畫面裡叫這個名字的節點的中心（看得到的才算） */
        center(name, label) {
            let hit = null;
            walk(app().screens[name], n => { if (!hit && n.label === label && n.toWorld && live(n)) hit = n; });
            if (!hit) return null;
            const r = hit.rect, p = hit.toWorld(r.centerX, r.centerY);
            return { x: p.x, y: p.y };
        },
        state() {
            const a = app(), r = a.screens.home.room;
            return { current: a.current, arg: typeof a.currentArg === 'string' ? a.currentArg : a.currentArg && a.currentArg.id ? a.currentArg.id : null,
                room: r.roomId, phase: r.phase, veil: a.veil ? +a.veil.alpha.toFixed(2) : 0 };
        },
        problems() {
            return debugOf(app().screens[app().current]).flatMap(d => (typeof d.layout === 'function' ? problemsOf(d.layout()) : []));
        },
        /** 背景活不活潑、小熊會不會東張西望：這兩樣照「是不是自由玩的畫面」決定 */
        mood() {
            let lively = null;
            walk(app().screens[app().current], n => { if (lively === null && n.puppet && live(n)) lively = !!n.puppet.lively; });
            return { ambient: !!(app().ambient && app().ambient.info.isLively), bear: lively };
        },
        cycles() {
            const s = app().screens[app().current];
            return debugOf(s).flatMap(d => Object.keys(d).filter(f => /^cycle/.test(f)));
        },
        cycle(name) {
            for (const d of debugOf(app().screens[app().current])) if (typeof d[name] === 'function') d[name]();
        },
        prefs() {
            const out = {};
            for (const k of Object.keys(localStorage).sort()) if (k.startsWith('babyapp.')) out[k] = localStorage.getItem(k);
            return out;
        }
    };
}

const seededRandom = `(() => { let s = 20261223; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();`;

// ---------- 走 ----------

async function main() {
    const site = await startServer();
    const failed = [], consoleErrors = [];
    const urls = new Map();
    const send = await connect(await startBrowser(), (method, p) => {
        if (method === 'Network.requestWillBeSent') urls.set(p.requestId, p.request.url);
        if (method === 'Network.responseReceived' && p.response.status >= 400) failed.push(p.response.status + ' ' + p.response.url.replace(site, ''));
        if (method === 'Network.loadingFailed' && !p.canceled) failed.push(p.errorText + ' ' + (urls.get(p.requestId) || '').replace(site, ''));
        if (method === 'Runtime.exceptionThrown') consoleErrors.push(p.exceptionDetails.exception ? p.exceptionDetails.exception.description : p.exceptionDetails.text);
        if (method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'warning')) consoleErrors.push(p.type + '：' + p.args.map(a => a.value || a.description).join(' '));
        if (method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: false });
    });
    const run = async expression => {
        const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
        return r.result.value;
    };
    const call = (name, ...a) => run('__check.' + name + '(' + a.map(x => JSON.stringify(x)).join(',') + ')');
    const until = async (test, ms, step = 60) => {
        const end = Date.now() + ms;
        for (;;) {
            const v = await test();
            if (v) return v;
            if (Date.now() > end) return null;
            await sleep(step);
        }
    };
    const press = async (p, holdMs = 40) => {
        // 先等畫面真的畫過兩格（人要看到才會點）
        await run('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
        const at = { x: Math.round(p.x), y: Math.round(p.y), button: 'left', clickCount: 1 };
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at });
        await sleep(holdMs);
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at });
    };
    /** 這一步之後有沒有新的錯；有就記在這一步的名下。 */
    let seen = 0;
    /** 直接跳過去（goRoom 到不是隔壁的那一間、app.show）沒有幕擋著，新的還沒畫出來就點，會照上一格的位置算到別的東西頭上。
        小孩走的路（箭頭、入口、長按家）都有幕，掀開才點得到，所以那幾條不等，真的漏點才抓得到。 */
    const JUMP_WAIT = 300;
    const checkErrors = async where => {
        const list = await run('__babyapp.errors.slice(' + seen + ')');
        seen += list.length;
        for (const e of list) bad(where + '：' + e);
    };
    const atHome = room => until(async () => { const s = await call('state'); return s.current === 'home' && s.phase === 'idle' && s.veil === 0 && (!room || s.room === room) ? s : null; }, 15000);
    const arrived = (screen, arg) => until(async () => { const s = await call('state'); return s.current === screen && s.veil === 0 && (!arg || s.arg === arg) ? s : null; }, 15000);

    /** 出問題的當下：印狀態、存截圖。 */
    const capture = async name => {
        say('    當下：' + JSON.stringify(await run('({ ...__check.state(), veil: __babyapp.app.veil.info, fps: Math.round(__babyapp.app.pixi.ticker.FPS), taps: __babyapp.app.screens.home.room.taps, ...__check.last() })').catch(e => e.message)));
        const shot = await send('Page.captureScreenshot', { format: 'png' }).catch(() => null);
        if (!shot) return;
        mkdirSync(SHOTS, { recursive: true });
        const file = join(SHOTS, name.replace(/[^\w-]+/g, '_') + '.png');
        writeFileSync(file, Buffer.from(shot.data, 'base64'));
        say('    截圖：' + file);
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: seededRandom + '(' + pageTools + ')(' + SPEED + ');' });

    say('開機');
    await send('Page.navigate', { url: site + '/?debug' });
    if (!(await until(() => run('!!(window.__babyapp && window.__check && __check.ready())').catch(() => false), 40000, 200))) {
        // 開不起來：有哪些檔抓不到、丟了什麼例外都講出來（main.js 沒跑起來的話連 __babyapp 都沒有）
        if (await run('!!window.__babyapp')) await checkErrors('開機'); else bad('main.js 沒有跑起來');
        for (const f of new Set(failed)) bad('抓不到的檔：' + f);
        for (const e of new Set(consoleErrors)) bad(String(e).split('\n')[0]);
        await capture('boot');
        throw new Error('首頁一直沒有好');
    }
    await checkErrors('開機');
    const names = await run('Object.keys(__babyapp.app.screens)');
    for (const name of names) {
        const tree = await call('tree', name);
        report.screens[name] = { nodes: tree.split('\n').length, tree: hash(tree) };
    }
    say('  ' + names.length + ' 個畫面：' + names.join('、'));
    await call('start');

    // 畫面上亂點一輪：避開右上角的家（長按才算，點了只會晃）和難度鈕，其他的照五欄三列點
    const poke = async () => {
        if (flag('quick')) return;
        for (const v of [0.3, 0.55, 0.8]) for (const u of [0.12, 0.3, 0.5, 0.68, 0.84]) await press({ x: u * WIDTH, y: v * HEIGHT }, 25);
        await sleep(250);
    };

    // ----- 首頁每一間 -----
    const start = (await call('state')).room;
    const order = [start], queue = [start];
    const arrowsOf = {};
    const goRoom = async id => {
        await run('__babyapp.app.screens.home.room.goRoom(' + JSON.stringify(id) + ')');
        const s = await atHome(id);
        await sleep(JUMP_WAIT);
        return s;
    };
    // 有骨架的角色（core/doll.js）：零件圖都載好、動作做完有回到休息的樣子（手放下來、不再走）
    const dollsRest = async (where, owner) => {
        const list = `Object.entries(${owner}.dolls || {})`;
        if (!(await until(() => run(`${list}.every(([, d]) => d.ready && !d.clip && !d.walking)`), 6000)))
            bad(where + ' 的骨架沒載好或停不下來：' + JSON.stringify(await run(`${list}.filter(([, d]) => !d.ready || d.clip || d.walking).map(([k, d]) => [k, d.id, d.ready, d.clip, d.walking])`)));
    };
    while (part('rooms') && queue.length) {
        const id = queue.shift();
        if (!(await goRoom(id))) { bad('到不了「' + id + '」這一間'); continue; }
        const room = await run(`(() => { const r = __babyapp.app.screens.home.room; return { entrances: r.entrances, toys: r.toys, still: r.still, missing: r.missing, arrows: r.arrows, slots: Object.keys(r.castPools), problems: r.layout().problems }; })()`);
        say('首頁／' + id + '：' + Object.keys(room.entrances).length + ' 個入口、' + room.toys.length + ' 樣小東西');
        if (room.missing.length) bad(id + ' 位置表有、資料沒有：' + room.missing.join('、'));
        for (const p of room.problems) bad(id + ' 版面：' + p);
        await dollsRest('首頁／' + id, '__babyapp.app.screens.home.room');
        const out = report.rooms[id] = { entrances: {}, toys: [...new Set([...room.toys, ...room.slots])].sort(),   // 換人站的位置（slots）這次有沒有站人是隨機的，一律列進去
            still: room.still, arrows: room.arrows, mood: await call('mood') };
        arrowsOf[id] = room.arrows;
        for (const side of ['left', 'right']) if (room.arrows[side] && !order.includes(room.arrows[side])) { order.push(room.arrows[side]); queue.push(room.arrows[side]); }

        for (const thing of Object.keys(room.entrances)) {
            const go = room.entrances[thing], where = id + ' 的 ' + thing;
            await press(await run('__babyapp.app.screens.home.room.center(' + JSON.stringify(thing) + ')'));
            if (go.startsWith('room:')) {
                const target = go.slice(5);
                if (!order.includes(target)) { order.push(target); queue.push(target); }
                const s = await atHome(target);
                out.entrances[thing] = s ? go : '沒有到';
                if (!s) { bad(where + ' 沒有走到「' + target + '」'); await capture('entrance-' + id + '-' + thing); }
                await checkErrors(where);
                await goRoom(id);
                continue;
            }
            if (!(await run('__babyapp.app.ready(' + JSON.stringify(go) + ')'))) {       // 還沒有的畫面、或它自己說還不能玩（語音還沒做）：點了只彈一下，人還在這一間
                await sleep(900);
                const s = await call('state');
                out.entrances[thing] = go + '（還沒有）';
                if (s.current !== 'home' || s.room !== id) bad(where + '：' + go + ' 還沒有，點了卻離開了這一間');
                await checkErrors(where);
                await atHome(id);
                continue;
            }
            const s = await arrived(go);
            if (!s) {
                bad(where + ' 點了沒有到 ' + go);
                await capture('entrance-' + id + '-' + thing);
                out.entrances[thing] = '沒有到';
                await run("__babyapp.app.show('home')");
                await atHome();
                await goRoom(id);
                continue;
            }
            await sleep(700);
            const visit = { screen: s.current, arg: s.arg, mood: await call('mood'), levels: await call('cycles') };
            for (const p of await call('problems')) bad(where + ' → ' + go + ' 版面：' + p);
            await poke();
            for (const name of visit.levels) {
                for (let i = 0; i < 3 && (await call('state')).current === go; i++) {
                    await call('cycle', name);
                    await sleep(350);
                    for (const p of await call('problems')) bad(where + ' → ' + go + ' 換了難度的版面：' + p);
                }
            }
            await checkErrors(where + ' → ' + go);
            await run('__babyapp.app.goHome()');
            const back = await atHome(id);
            visit.back = (back || await call('state')).room;
            if (!back) { bad(where + '：從 ' + go + ' 回來不在「' + id + '」'); await run("__babyapp.app.show('home')"); await atHome(); await goRoom(id); }
            out.entrances[thing] = visit;
        }
        // 正在走進來的人點了只打招呼、不算做動作：等他們站好
        await until(() => run('!__babyapp.app.screens.home.room.coming.length'), 6000);
        for (const toy of await run('__babyapp.app.screens.home.room.toys')) {          // 進出過之後站的人會換，重問一次
            // 小事件會讓它自己先動起來（風箏自己飛高一下），正在動的時候點本來就不重來：等它停
            await until(() => run('!__babyapp.app.screens.home.room.busy.includes(' + JSON.stringify(toy) + ')'), 6000);
            const p = await run('__babyapp.app.screens.home.room.center(' + JSON.stringify(toy) + ')');
            const before = await run('__babyapp.app.screens.home.room.plays');
            await press(p);
            if (!(await until(async () => (await run('__babyapp.app.screens.home.room.plays')) > before, 2500))) bad(id + ' 的 ' + toy + ' 點了沒反應');
            await sleep(120);
        }
        await checkErrors(id + ' 的小東西');
    }

    // 箭頭真的按一次
    for (const id of part('rooms') ? order : []) {
        for (const side of ['left', 'right']) {
            const target = arrowsOf[id] && arrowsOf[id][side];
            if (!target) continue;
            if ((await call('state')).room !== id) await goRoom(id);
            await atHome(id);
            await press(await run('__babyapp.app.screens.home.room.arrowCenter(' + JSON.stringify(side) + ')'));
            if (!(await atHome(target))) bad(id + ' 的' + (side === 'left' ? '左' : '右') + '箭頭沒有到「' + target + '」');
        }
    }
    await checkErrors('箭頭');

    // ----- 書櫃上的每一組卡 -----
    if (part('books') && names.includes('deckpick')) {
        await run("__babyapp.app.show('deckpick')");
        await arrived('deckpick');
        const books = await run('__babyapp.app.screens.deckpick.shelf.books');
        say('書櫃：' + books.join('、'));
        for (const book of books) {
            await run("__babyapp.app.show('deckpick')");
            await arrived('deckpick');
            await until(() => run('!__babyapp.app.screens.deckpick.shelf.busy'), 5000);
            await sleep(JUMP_WAIT);
            await press(await run('__babyapp.app.screens.deckpick.shelf.center(' + JSON.stringify(book) + ')'));
            const s = await arrived('deck', book);
            report.decks[book] = s ? 'deck' : '沒有到';
            if (!s) { bad('書櫃上的 ' + book + ' 點了打不開'); await capture('book-' + book); continue; }
            await sleep(300);
            await press({ x: WIDTH / 2, y: HEIGHT / 2 });
            await checkErrors('卡片 ' + book);
        }
    }

    // ----- 一天的流程：每一站的每一樣東西 -----
    const routineIds = !part('rooms') ? await run("__babyapp.app.group ? [...new Set(__babyapp.app.group.home.rooms.flatMap(r => Object.values(r.things)).filter(t => t.go === 'routine').map(t => t.arg))] : []") : [...new Set(Object.values(report.rooms).flatMap(r => Object.values(r.entrances)).filter(e => e.screen === 'routine').map(e => e.arg))];
    const R = '__babyapp.app.screens.routine.routine';
    for (const id of flag('quick') || !part('routines') ? [] : routineIds) {
        await run("__babyapp.app.show('home')");
        await atHome();
        await run("__babyapp.app.show('routine', " + JSON.stringify(id) + ')');
        const ready = place => until(() => run(`(() => { const r = ${R}; return r.routineId === ${JSON.stringify(id)} && r.placeId && !r.transitioning && ${place ? `r.placeId === ${JSON.stringify(place)}` : 'true'}; })()`), 15000);
        await ready();
        const places = await run(R + '.places');
        const out = report.routines[id] = {};
        for (let i = 0; i < places.length; i++) {
            if (i > 0) await run(R + '.go(' + i + ')');
            if (!(await ready(places[i]))) { bad(id + ' 到不了 ' + places[i]); break; }
            await sleep(200);
            const here = await run(`({ tappable: ${R}.tappable, still: ${R}.still, missing: ${R}.missing })`);
            out[places[i]] = { tappable: here.tappable, still: here.still };
            if (here.missing.length) bad(id + '／' + places[i] + ' 位置表有、資料沒有：' + here.missing.join('、'));
            for (const thing of here.tappable) { await run(R + '.tap(' + JSON.stringify(thing) + ')'); await sleep(90); }
            await sleep(600);
            await dollsRest(id + '／' + places[i], R);
            await checkErrors(id + '／' + places[i]);
        }
        say('流程／' + id + '：' + places.length + ' 站');
    }

    // ----- 大人那邊 -----
    if (part('grownups')) await (async () => {
    say('大人那邊：齒輪、說明、設定、錄音室、家人卡、同步');
    await run("__babyapp.app.show('home')");
    await atHome();
    const open = async (from, label, to, hold) => {
        const p = await call('center', from, label);
        if (!p) { bad(from + ' 上找不到 ' + label); return false; }
        await press(p, hold);
        if (!(await arrived(to))) { bad(from + ' 的 ' + label + ' 點了沒有到 ' + to); return false; }
        await sleep(200);
        await checkErrors(to);
        return true;
    };
    const g = report.grownups;
    await open('home', 'SettingsButton', 'help', 900);           // 第一次長按齒輪先看說明（設定檔是全新的）
    g.help = await call('texts', 'help');
    await open('help', 'CloseButton', 'settings');
    // 設定頁：中英文各看一次，年齡切過去再切回來，看寫了哪些鍵
    const settingsTexts = async () => (await call('texts', 'settings')).filter(t => !/^(版本|Version)\s|^(今天|Today)/.test(t));
    g.settings = await settingsTexts();
    g.keysAtStart = await call('prefs');
    for (const n of ['ageA', 'ageB']) {
        await press(await call('center', 'settings', 'AgeButton'));
        await sleep(200);
        g[n] = await call('prefs');
    }
    await press(await call('center', 'settings', 'LanguageButton'));
    await sleep(250);
    g.settingsOther = await settingsTexts();
    await press(await call('center', 'settings', 'LanguageButton'));
    await sleep(250);
    await checkErrors('設定');
    // 錄音室：每個分類、每一頁列了哪些聲音
    if (await open('settings', 'StudioButton', 'studio')) {
        g.studio = {};
        for (const tab of ['names', 'classmates', 'sounds', 'bear', 'titles', 'sfx']) {
            const p = await call('center', 'studio', 'Tab_' + tab);
            if (!p) { g.studio[tab] = null; continue; }
            await press(p);
            await sleep(120);
            const pages = [];
            const label = async () => (await call('texts', 'studio')).find(t => /^\d+ \/ \d+$/.test(t)) || '1 / 1';
            const count = Number((await label()).split(' / ')[1]);
            for (let i = 0; i < count; i++) {
                pages.push(await call('texts', 'studio'));
                if (count > 1) { await press(await call('center', 'studio', 'NextButton')); await sleep(60); }
            }
            g.studio[tab] = { pages: count, first: pages[0], all: hash(JSON.stringify(pages)) };
        }
        await checkErrors('錄音室');
        await open('studio', 'CloseButton', 'settings');
    }
    if (await open('settings', 'FamilyButton', 'family')) { g.family = await call('texts', 'family'); await run("__babyapp.app.show('settings')"); }
    if (names.includes('sync')) { await run("__babyapp.app.show('sync')"); await arrived('sync'); await sleep(300); g.sync = await call('texts', 'sync'); await checkErrors('同步'); }
    await run('__babyapp.app.goHome()');
    if (!(await atHome())) bad('從大人那邊回不了首頁');
    })();

    // 沒有入口也要打得開的畫面，全部直接開一次
    for (const name of names) {
        await run('__babyapp.app.show(' + JSON.stringify(name) + ')');
        await sleep(300);
        report.screens[name].mood = await call('mood');
        await checkErrors('直接開 ' + name);
    }

    // 抓不到的檔：本機伺服器一忙會漏接（連線被拒），再要一次，要得到就只是漏接；還是要不到才算錯
    const dropped = [];
    for (const f of [...new Set(failed)].filter(x => !/version\.json|favicon/.test(x))) {
        const path = f.slice(f.indexOf(' ') + 1);
        const again = await fetch(site + path).then(r => r.ok, () => false);
        if (again) { dropped.push(path); say('  （本機伺服器漏接過一次）' + path); } else bad('抓不到的檔：' + f);
    }
    report.warnings = [...new Set(consoleErrors)].filter(w => !dropped.some(path => w.includes(path.replace(/^\/assets\//, '')))).sort();
    for (const w of report.warnings) say('  （Console）' + w);
    report.errors = await run('__babyapp.errors');
    say('window.__babyapp.errors：' + JSON.stringify(report.errors));
}

/** 兩份報告哪裡不一樣（只列路徑和兩邊的值）。 */
function differences(a, b, path = '') {
    if (JSON.stringify(a) === JSON.stringify(b)) return [];
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [path + '：' + JSON.stringify(a) + ' → ' + JSON.stringify(b)];
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => differences(a[k], b[k], path ? path + '.' + k : k));
}

const cleanUp = async () => { for (const fn of cleanups.splice(0).reverse()) await fn(); };
process.on('SIGINT', () => { cleanUp().then(() => process.exit(130)); });   // 按 Ctrl-C 也要把自己開的收掉

let code = 1;
try {
    await main();
    if (option('save')) { writeFileSync(option('save'), JSON.stringify(report, null, 1)); say('存到 ' + option('save')); }
    if (option('against')) {
        const diff = differences(JSON.parse(readFileSync(option('against'), 'utf8')), report);
        for (const line of diff.slice(0, 60)) bad('跟存著的不一樣 ' + line.slice(0, 300));
        if (!diff.length) say('跟 ' + option('against') + ' 完全一樣。');
    }
    say(problems.length ? '有 ' + problems.length + ' 個問題。' : '都過了。');
    code = problems.length ? 1 : 0;
} catch (e) {
    say('沒有走完：' + (e && e.stack ? e.stack : e));
} finally {
    await cleanUp();
}
process.exit(code);
