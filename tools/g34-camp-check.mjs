// 自動走一遍三、四年級模組的營地（2026-12-25）：在背景用看不到視窗的瀏覽器，真的點、真的拖，確認 3D 營地沒有偷偷退回 2D、
// 每個固定物、面板、佈置都正常，每一步之後 __g34.errors 和 game.layout().problems 都是空的。
//
//     node tools/g34-camp-check.mjs                  走三輪；都好印「都過了。」結束碼 0，有一項不過列出來、結束碼 1
//       --port N        用已經開著的伺服器（要能開 /src/modules/grade34/），不自己開
//       --size 1024x768 螢幕大小（預設 1600x900）
//       --only 段名     只走這幾段（逗號隔開）：輪名 3d,2d,nogl,gl1,noambient,nomodel,nohut,noflower,nosky,nofog,nonature,toon0,gl1all,toonbad；或段名 boot,fixed,panels,decorate,fingers,carry,nav,acts,models,full,hut,garden,sky,merge,nature
//                       （sky＝營地天空與森林 N1（2026-12-30），在 3d、gl1 兩輪走：站在樹最密的地方的 draw call、天空佔畫面多少、走到四邊有沒有露出深藍、
//                        進屋和佈置時關掉、大冠鷲盤旋一圈在不在天空裡看不看得到；自己會換 1600×900、1024×768 兩種大小；nosky 那一輪是 ?nosky 不建天空）
//                       （merge＝固定物合併 N2（2026-12-30），在 3d、gl1 兩輪走：手指點五個固定物走得到、滿載 draw call ≤ 84、隊員在後面時只有那一樣變淡、營火的火會動；nofog 那一輪是 ?nofog 不要霧）
//                       （nature＝可以點的動植物 N3（2026-12-31），在 3d、gl1 兩輪走：手指點八種走到旁邊、冒泡泡、記成看過；審過的（NATURE_CHECKED 有日期）看得到事實和安全提醒、把日期暫時拿掉就一句都找不到、圖鑑的欄位怎樣都不出現；跟擺設疊在一起時擺設優先；
//                        四周擺滿照樣有反應；佈置和屋裡點不到；沒把旁邊的隊員蓋掉一半、筆筒樹和欒樹擋住隊員時會變淡；world 收掉時有釋放；開關 20 次不漏；滿載只多 3 個 draw call。nonature 那一輪是 ?nonature 不建，後面接一輪「建到一半壞掉」、
//                        兩輪一般網址（沒有 ?debug、?draft；WebGL 2、WebGL 1）點八種：先照真的日期，再把八種的日期在網頁的記憶體裡拿掉，確認沒審過的字不會出現）
//                       （hut、garden＝營地小屋與種花，2026-12-27；S1 的 hut 是地圖、搬家、存檔那幾步，garden 還是空的；
//                        S2 的 hut 在 3d、gl1 兩輪多看小屋畫出來、+2 draw call、會彎、擋住隊員時淡掉、點了走到門口；nohut 那一輪是 ?nohut 不建小屋；
//                        S7 的 garden 在 3d、gl1 兩輪看花圃和花（draw call、像素、顏色、彎曲、存檔改了畫面跟著換、點花圃走到站位）；noflower 那一輪是 ?noflower 不建花）
//                       （models＝S3b 立體擺設（七件），在 3d、gl1 兩輪走；nomodel 那一輪是 ?nomodel 七件照舊用看板；plays＝營地樂器 S5 點直立鋼琴、單簧管、鋼琴開演奏畫面，在 3d、2d、nogl、gl1、nomodel 走）
//                       （carry＝S2 舉在頭上搬，只在 3d、gl1 兩輪走）
//                       （開機和放進存檔那兩步一定會走）
//                       music＝營地樂器 S1 的試聽頁（2026-12-29）：自己一輪 ?debug&show=soundlab，不開營地；selfTest 用 OfflineAudioContext 算基頻、峰值、收尾，
//                        假的多根 pointer 事件驗觸控探針，開關 20 次聲部和總線歸零，兩種大小的版面；「曲子試聽」（2026-12-31）：列哪些、真的等 6 秒、快轉播完五首、逐音比合成器收到的音（音高、力道、長短；五檔速度）、
//                        換速度、停得乾淨、面板的版面，最後用一般網址（沒有 ?debug、?draft）看它不出現。--only music 只走這一輪；只點別的段名時不走
//                       piano＝營地樂器 S3 的鋼琴（2026-12-29）：自己一輪 ?debug&show=piano，不開營地；三指同時（Input.dispatchTouchEvent，收不到就退回假的 PointerEvent）、
//                        滑過五個白鍵、同一個鍵兩根手指、按著換八度、點縮圖、pointercancel／失焦／hidden 全停、最下面 4%、切音名並重新整理、說明面板、靜音小字、
//                        兩種大小的版面（白鍵寬 ≥ 80）、開關 20 次、返回。--only piano 走這一輪和下面的 song；只點別的段名時不走
//                       song＝音樂遊戲 M3 的鋼琴曲子模式（2026-12-31）：跟在 piano 後面走，--only song 只走這一段。五個小輪：?debug、?draft、一般網址（一首都沒審過、有審過的各一頁，檔案裡現在不是的那一種在開頁時把日期換掉，所以 SONG_CHECKED 填幾首都跑得完；沒有審過的曲子時
//                        版面跟做曲子模式之前逐個數字一樣）、?sandbox。選曲面板、五首從頭彈到尾（亮的鍵、落下的長條、合成器收到的音都跟 buildTune 比）、彈錯 20 次、
//                        6 秒沒彈對、滑過去不算、先聽一次逐音比（五檔速度、每一段）、分段、只有審過的整首自己彈完才記、速度和提示檔重新整理還在、
//                        兩種大小的版面、彈完面板的小事實（審過、整首自己彈完才有，一字不差；五首 × 兩種大小的字都放得下）、靜音和沒有 Web Audio、離開後總線 0、回營地站回鋼琴旁邊、亮著的鍵上的音名、?sandbox 的標籤在每個狀態都不壓琴鍵和落下那一塊、彈一整首不換位置
//                       clarinet＝營地樂器 S4 的單簧管（2026-12-29）：自己一輪 ?debug&show=clarinet，不開營地；33 個基本指法逐一出聲（譜上的音、實際頻率低兩個半音）、
//                        左右小指、喉音 B♭4→中音 B4 九根手指 60 毫秒內落下只換一次（真的觸控和看不見的手指各一次）、點一下出聲、沒吹不出聲但顯示音名、
//                        換音等多久（真的觸控一根手指、九根手指各 20 次，印最小／中位／最大）、主執行緒卡 100 毫秒也只換一次、事件的時鐘不一樣時退回用現在的時間、
//                        （九根手指那幾步每一次先看「輸入」合不合前提：全部動了、60 毫秒內、相鄰 < 40 毫秒；不合的不算、補跑，湊不滿有效次數算紅，無效幾次和原因都印）、只有一根手指 pointercancel 也全停、提示寫多按還是少按、
//                        容錯才認得的寫「指法未核對」、最下面 4% 不收、
//                        認不得只有氣聲＋提示、長條三段、出聲黏住、兩指同一孔、touchCancel／失焦／hidden 全停、說明面板、音名、靜音小字、兩種大小的版面、
//                        開關 20 次、返回。--only clarinet 只走這一輪；只點別的段名時不走
//                       sandbox＝擺設測試模式（2026-12-30）：自己一輪 ?debug → ?debug&sandbox → ?debug；正常模式拍下 localStorage、檔案櫃、營地的樣子，
//                        sandbox 裡標籤在、擺設全有、佈置擺一件、放一件進小屋、換牆地板、拔花種花、換衣服、過一關、改生字，之後拿掉參數重新整理逐鍵一樣。
//                        這一輪自己另外開一個帶同步假後端的本機伺服器（資料放暫存資料夾，走完刪掉），正常模式先建家庭、把同步開起來，
//                        再進 ?sandbox：整段不能有 /api/ 請求，localStorage、檔案櫃、IndexedDB（babyapp、babyapp-sync）每個 store 的雜湊、同步伺服器的資料夾都不能動；
//                        在裡面把生字設了再清空、Save.reset()（走 prefs.remove）也一樣；標籤要「從它自己一路到最上層都看得見」，
//                        而且在 hub、map、book、dressup、words、build、make、route、sync、piano、clarinet、soundlab 都不疊到點得到的東西和字；單簧管另外看直拿和三種大小不壓到孔和鍵。
//                        --only sandbox 只走這一輪；只點別的段名時不走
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
//   nomodel ?debug&nomodel  （S3b）七件立體擺設照舊畫看板：world.models 是 null、看板畫著、點得到
//   nosky ?debug&nosky      （營地天空與森林 N1）不建天空和大冠鷲：world.sky 是 null、屋外的底是純色
//   nofog ?debug&nofog      （營地天空與森林 N1）不要霧：scene.fog 是 null、天空照畫
//   nonature ?debug&nonature （動植物 N3）不建可以點的動植物：world.nature 是 null、那五格照舊畫原本的樹、點不到
//   nohut ?debug&nohut      （營地小屋 S2）不建小屋：world.hut 是 null、draw call 跟 3d 那一輪把小屋藏起來時一樣
// 每一輪最後印「畫了多少」：draw call 最大值、三角形數、frameInfo.avgMs（不含畫圖的 JS 毫秒，headless 桌機）。只印；三角形超過 10 萬、avgMs 超過 4 標警告（不算失敗），draw call 照舊 ≤ 120。
// 自己開一個本機伺服器（空的埠）和一個用完就丟設定檔的 Chrome／Edge，走完只關自己開的那兩個；不需要 npm，要 Node 22 以上。
// 手指是 Chrome 除錯協定的滑鼠事件（跟真的手指一樣會變成 PointerEvent，Pixi 收得到），座標用 game.center／world.screenOfPoint。
// 它看不到好不好看、運鏡順不順、拖起來的手感，也不是 iPad。
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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

/** syncDir 給了就開同步假後端（資料放那個資料夾）；沒給就 --no-sync。回 { url, stop }。 */
async function startServer(syncDir) {
    const port = await freePort();
    const child = spawn('python', [join(REPO, 'tools', 'web-serve.py'), String(port), join(REPO, 'web'), ...(syncDir ? ['--sync-dir', syncDir] : ['--no-sync'])],
        { stdio: 'ignore', windowsHide: true });
    const stop = () => killTree(child);
    cleanups.push(stop);
    await waitSite('http://localhost:' + port);
    return { url: 'http://localhost:' + port, stop };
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
            // 蝴蝶 0 號 2 秒（120 幀）畫出來的路徑長＋有在變的幀數（2026-12-28 改：原本量頭尾兩點的距離，飛到目標停著飄、或飛一圈回來時，
            // 兩點剛好很近——Node 模擬三千次裡約 0.8% 小於 0.05，跟停花無關；路徑長五千次最小 0.117）。
            // 停花的時候蝴蝶本來就不動，所以同時記這 2 秒有沒有開的花頂、0 號有沒有在往花飛或停著（ambientStep 那一步要兩個都是 0，存檔剛清過、還沒種花）
            { let prev = a.positions('butterfly')[0], path = 0, live = 0, perchF = 0, perches = 0;
              for (let i = 0; i < 120; i++) {
                  w.frame(1 / 60, { render: false });
                  const q = a.positions('butterfly')[0], st = a.perch, d = dist(prev, q);
                  path += d; if (d > 1e-5) live++;
                  perches = Math.max(perches, st.perches); if (st.list.some(z => z.i === 0)) perchF++;
                  prev = q;
              }
              out.moved = path; out.movedFrames = live; out.movedPerch = { perches, frames: perchF }; }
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
            // S9（2026-12-28）：ambient 用的是 softBeds 的地圖（花圃不算擋路），量法跟著用同一份
            const keep = { x: w.hero.x, y: w.hero.y }, map = (await import('/src/modules/grade34/campgrid.js')).softBeds(g.map);
            let seed = 20261227; const rng = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
            const grass = (x, z) => { const c = Math.floor(x), r = Math.floor(z); return map.ground[r] && map.ground[r][c] === 'grass' && !map.solid[c + ',' + r] && c >= map.yard.c && r >= map.yard.r && c < map.yard.c + map.yard.cols && r < map.yard.r + map.yard.rows; };
            const nearPlace = (x, z, id) => { const c = map.places[id].cells; return Math.hypot(Math.max(c[0] - x, 0, x - (c[0] + c[2])), Math.max(c[1] - z, 0, z - (c[1] + c[3]))) < 1.6; };
            const pools = { fire: [], tent: [], sign: [], band: [], any: [], mud: [] };
            const mudAt = (x, z) => { const c = Math.floor(x), r = Math.floor(z); return map.ground[r] && map.ground[r][c] !== 'grass' && map.ground[r][c] !== 'water' && !map.solid[c + ',' + r] && c >= map.yard.c && r >= map.yard.r && c < map.yard.c + map.yard.cols && r < map.yard.r + map.yard.rows; };
            for (let x = 2; x < 26; x += 0.05) for (let z = 2; z < 15; z += 0.05) {
                // S9：營火四周是泥地，原本 fire 這一池只有 bedB 邊上 9 個草地點（測的其實是花圃的邊）；花圃不算擋路之後那幾點沒了，改成營火旁邊的泥地也算
                if (mudAt(x, z)) { const dm = AM.solidDist(map, x, z, 1); if (dm >= 0.3 && dm < 0.6) pools.mud.push({ x, z, d: dm }); if (dm >= 0.34 && dm < 0.9 && map.places.fire && nearPlace(x, z, 'fire')) pools.fire.push({ x, z, d: dm }); continue; }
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
        async ambientButterflyPath() {
            // S9（2026-12-28）：ambient 用的是 softBeds 的地圖（花圃不算擋路，蝴蝶飛得過去、停得到花），量法跟著用同一份
            const g = game(), w = g.world, a = w.ambient, map = (await import('/src/modules/grade34/campgrid.js')).softBeds(g.map), home = { x: w.hero.x, y: w.hero.y };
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
        /** S9（2026-12-28）：小鳥、落葉、蝴蝶不穿過小屋（另外量帳篷、石頭迷宮、告示板）。隊員站 9 個地方各 90 秒（鏡頭跟著她、每 20 秒放一趟小鳥），
         *  每 2 幀量一次：在不在小屋的實體裡＝x 16～22、z 2～8、y 比那一點從上往下打射線打到的屋頂（shell＋lid）低。掉落中的葉子才算（躺著的貼地）。 */
        ambientHut() {
            const g = game(), w = g.world, a = w.ambient, h = w.hut, T = w.THREE, keep = { x: w.hero.x, y: w.hero.y };
            if (!a || !h) return null;
            w.scene.updateMatrixWorld(true);
            const ray = new T.Raycaster(), DOWN = new T.Vector3(0, -1, 0), O = new T.Vector3(), memo = {};
            const hutObjs = [h.shell, h.lid], other = [], things = w.parts.places && w.parts.places.things;
            if (things) for (const id of ['tent', 'ruins', 'sign']) if (things[id]) things[id].traverse(m => { if (m.isMesh && !m.isInstancedMesh) other.push(m); });
            const box = new T.Box3();
            for (const m of other) box.expandByObject(m);
            const topOf = (objs, x, z, tag) => { const k = tag + Math.round(x * 50) + ',' + Math.round(z * 50); if (k in memo) return memo[k]; ray.set(O.set(x, 20, z), DOWN); const hit = ray.intersectObjects(objs, false); return (memo[k] = hit.length ? hit[0].point.y : 0); };
            const inHut = p => p.x >= 16 && p.x <= 22 && p.z >= 2 && p.z <= 8 && p.y < topOf(hutObjs, p.x, p.z, 'h');
            const inOther = p => other.length && p.x >= box.min.x && p.x <= box.max.x && p.z >= box.min.z && p.z <= box.max.z && p.y < box.max.y && p.y < topOf(other, p.x, p.z, 'o');
            const near = p => p.x > 15 && p.x < 23 && p.z > 1.5 && p.z < 9;
            const S = { ex: [] }, kinds = [['bird', 'bird'], ['leaf', 'leaf'], ['butterfly', 'butter']];
            for (const [, k] of kinds) { S[k] = 0; S[k + 'Near'] = 0; S[k + 'In'] = 0; S[k + 'Other'] = 0; }
            const lifted0 = a.birdLane.lifted;
            for (const [c, r] of [[14, 4], [14, 2], [15, 5], [24, 4], [18, 9], [20, 9], [23, 6], [12, 4], [22, 10]]) {
                w.hero.place(c + 0.5, r + 0.5, 0);
                w.follow(null);
                for (let i = 0; i < 90 * 30; i++) {
                    if (i % 600 === 0) a.burst('birds');
                    w.frame(1 / 30, { render: false });
                    if (i % 2) continue;
                    for (const [kind, k] of kinds) for (const p of a.positions(kind)) {
                        if (kind === 'leaf' && p.y <= 0.0401) continue;
                        S[k]++;
                        if (near(p)) S[k + 'Near']++;
                        if (inHut(p)) { S[k + 'In']++; if (S.ex.length < 4) S.ex.push(kind + ' (' + p.x.toFixed(2) + ',' + p.y.toFixed(2) + ',' + p.z.toFixed(2) + ')'); }
                        else if (inOther(p)) { S[k + 'Other']++; if (S.ex.length < 4) S.ex.push(kind + ' 在帳篷／迷宮／告示板裡 (' + p.x.toFixed(2) + ',' + p.y.toFixed(2) + ',' + p.z.toFixed(2) + ')'); }
                    }
                }
            }
            w.hero.place(keep.x, keep.y, 0);
            w.follow(null);
            S.lifted = a.birdLane.lifted - lifted0;
            S.maxH = a.solids ? +a.solids.maxH.toFixed(2) : null;
            S.otherMeshes = other.length;
            return S;
        },
        /** S9：蝴蝶停花。mode 'row'＝bedA 五朵開花、'bud'＝30 格都是花苞。隊員站在 (11.5, 8.5)（離 bedA 4 格以上），推 sec 秒：
         *  停了幾次、停著時離花頂（沒有搖的位置）的平面距離、是不是在現在的花頂上（跟著搖）。 */
        async ambientPerch(mode, sec) {
            const g = game(), w = g.world, a = w.ambient;
            if (!a) return null;
            await window.__c.seedGarden(mode);
            w.hero.place(11.5, 8.5, 0);
            w.follow(null);
            const v0 = a.perch.visits;
            let sitF = 0, far = 0, off = 0, maxD = 0, going = 0;
            for (let i = 0; i < sec * 30; i++) {
                w.frame(1 / 30, { render: false });
                const f = game().world.flowers, still = f ? f.perches() : [], live = f ? f.perches(true) : [], pos = a.positions('butterfly');
                for (const q of a.perch.list) {
                    going++;
                    if (!q.sitting) continue;
                    sitF++;
                    const s = still.find(z => z.slot === q.slot), l = live.find(z => z.slot === q.slot), p = pos[q.i];
                    const d = s ? Math.hypot(p.x - s.x, p.z - s.z) : 99;
                    maxD = Math.max(maxD, d);
                    if (d >= 0.15) far++;
                    if (!l || Math.abs(p.y - l.y) > 0.05 || Math.hypot(p.x - l.x, p.z - l.z) > 0.02) off++;
                }
            }
            return { visits: a.perch.visits - v0, sitF, far, off, maxD: +maxD.toFixed(3), going, perches: a.perch.perches, leaves: a.perch.leaves, same: game().world.ambient === a };
        },
        /** S9：先推到有一隻停在花上（最多 120 秒），kind 'scare'＝隊員走到牠旁邊 0.3 格、1 秒；'pull'＝把那一朵從存檔拔掉＋refresh（照真的那條路）、再推 2 秒。 */
        async ambientPerchPoke(kind) {
            const g = game(), w = g.world, a = w.ambient;
            let sat = null;
            for (let i = 0; i < 120 * 30 && !sat; i++) { w.frame(1 / 30, { render: false }); sat = a.perch.list.find(q => q.sitting) || null; }
            if (!sat) return { sat: null };
            const out = { sat: sat.slot };
            if (kind === 'scare') {
                const b0 = a.positions('butterfly')[sat.i], s0 = a.perch.leaves.scared, hx = b0.x + 0.3, hz = b0.z;
                w.hero.place(hx, hz, 0);
                for (let i = 0; i < 30; i++) w.frame(1 / 30, { render: false });
                const b1 = a.positions('butterfly')[sat.i];
                out.scared = a.perch.leaves.scared - s0;
                out.stillOn = a.perch.list.some(q => q.i === sat.i && q.sitting);
                out.gain = +(Math.hypot(b1.x - hx, b1.z - hz) - Math.hypot(b0.x - hx, b0.z - hz)).toFixed(2);
                w.hero.place(11.5, 8.5, 0);
                w.follow(null, null, { snap: true });          // 鏡頭馬上回到隊員身上（不然還停在後排花圃，下一步的版面檢查量到的擺設太小）
                for (let i = 0; i < 30; i++) w.frame(1 / 30, { render: false });
            } else {
                const g0 = a.perch.leaves.gone;
                const { Save } = window.__g34, gd = JSON.parse(JSON.stringify(Save.garden()));
                delete gd.plots[sat.slot];
                Save.setGarden(gd);
                window.__g34.screens.camp.refresh();
                let onIt = 0, stuck = 0;
                const a2 = game().world.ambient;
                for (let i = 0; i < 60; i++) {
                    game().world.frame(1 / 30, { render: false });
                    for (const q of a2.perch.list) if (q.slot === sat.slot) onIt++;
                    // 0.33 秒之後原本停著的那一隻還記著那一格（ambient.perch.list 是蝴蝶自己的狀態：b.perch 還沒清掉）＝停在空氣中。
                    // 不用「離原本的花頂 0.05 內」去猜：別隻剛好飛過、或那一隻起飛得慢，都會被算成還停著（2026-12-28 修正 4 改的）
                    if (i >= 10 && a2.perch.list.some(q => q.i === sat.i && q.slot === sat.slot)) stuck++;
                }
                out.same = a2 === a;
                out.gone = a2.perch.leaves.gone - g0;
                out.onIt = onIt; out.stuck = stuck;
                out.planted = game().world.flowers.plants.some(p => p.slot === sat.slot);
            }
            return out;
        },
        /** S9 補（2026-12-28）：停著的蝴蝶在一般鏡頭下看不看得出來。bedA 五格都種 kind、開了，隊員在 4 格外；推到有一隻停穩（最多 180 秒），
         *  鏡頭照平常的距離對準牠（只平移、不拉近），量螢幕上：蝴蝶中心離花心中心幾像素、翅膀張開時多寬、停著時放大幾倍、蝴蝶跟花瓣／花心的色差。回截圖的中心。 */
        async ambientPerchLook(kind) {
            const g = game(), w = g.world, a = w.ambient;
            if (!a) return null;
            const { colorGap } = await import('/src/modules/grade34/camp3d/ambient3d.js');
            const { Save } = window.__g34, now = Date.now(), plots = {};
            for (let i = 0; i < 5; i++) plots['A' + i] = { k: kind, at: now, g: 2 };
            Save.setGarden({ seeds: {}, plots, ext: {} });
            window.__g34.screens.camp.refresh();
            w.hero.place(11.5, 8.5, 0);
            w.follow(null, null, { snap: true });
            const zoom0 = w.camera && w.camera.zoom !== undefined ? w.camera.zoom : null;
            for (let i = 0; i < 180 * 30; i++) {
                w.frame(1 / 30, { render: false });
                const q0 = a.perch.list.find(z => z.sitting);
                if (!q0) continue;
                for (let k = 0; k < 8; k++) w.frame(1 / 30, { render: false });
                const q = a.perch.list.find(z => z.i === q0.i && z.sitting);
                if (!q) continue;
                const b = a.positions('butterfly')[q.i];
                w.follow(b.x, b.z, { snap: true });
                w.frame(0, { render: false });
                const top = w.flowers.perches(true).find(p => p.slot === q.slot);
                const cx = top.cx !== undefined ? top.cx : top.x, cy = top.cy !== undefined ? top.cy : top.y, cz = top.cz !== undefined ? top.cz : top.z;
                const sb = w.screenOfPoint(b.x, b.z, b.y), sc = w.screenOfPoint(cx, cz, cy);
                const s = q.scale || 1, yaw = q.yaw || 0, half = 0.112 * s, ux = Math.cos(yaw), uz = -Math.sin(yaw);
                const wa = w.screenOfPoint(b.x + ux * half, b.z + uz * half, b.y), wb = w.screenOfPoint(b.x - ux * half, b.z - uz * half, b.y);
                const gap = q.color !== undefined && top.petal !== undefined ? colorGap(q.color, top) : null;
                return { kind, slot: q.slot, i: q.i, s: sb, px: +Math.hypot(sb.x - sc.x, sb.y - sc.y).toFixed(1), up: +(sc.y - sb.y).toFixed(1), width: +Math.hypot(wa.x - wb.x, wa.y - wb.y).toFixed(1),
                    scale: +s.toFixed(2), gap: gap === null ? null : +gap.toFixed(1), color: q.color, zoom: zoom0, waited: +(i / 30).toFixed(1) };
            }
            return { kind, s: null };
        },
        /** S9 截圖用：鏡頭和隊員擺好、推到那個樣子（kind 'perch'＝一隻停在花上；'bird'＝小鳥在小屋上面；'leaf'＝一片葉子在小屋旁邊掉落中）。回要放大的螢幕座標。 */
        ambientPose(kind) {
            const g = game(), w = g.world, a = w.ambient;
            const adv = n => { for (let i = 0; i < n; i++) w.frame(1 / 30, { render: false }); };
            if (kind === 'perch') {
                for (let i = 0; i < 120 * 30; i++) { adv(1); const q = a.perch.list.find(z => z.sitting); if (q) { adv(10); const p = a.positions('butterfly')[q.i]; if (!a.perch.list.some(z => z.i === q.i && z.sitting)) continue; w.follow(p.x, p.z, { snap: true }); return { s: w.screenOfPoint(p.x, p.z, p.y), slot: q.slot }; } }
                return null;
            }
            if (kind === 'bird') { w.hero.place(14.5, 4.5, 0); w.follow(18.5, 3, { snap: true }); }      // 鏡頭看小屋後半：小鳥那條線（鏡頭前 2 格）剛好在屋脊附近
            else { w.hero.place(24.5, 6.5, 0); w.follow(24.5, 6.5, { snap: true }); }                  // 小屋右邊：原本葉子會穿過屋頂和右牆的那一側（鏡頭釘住，截圖時不會跑掉）
            const seen = { birds: 0, leaves: 0 };
            for (let tries = 0; tries < 40; tries++) {
                if (kind === 'bird') {
                    // 小鳥在小屋上空、因為前面有屋頂而飛高（y 比平常的 1.5～1.66 高）的那一刻
                    a.burst('birds');
                    for (let i = 0; i < 30 * 12; i++) { adv(1); const p = a.positions('bird')[0]; if (p) seen.birds++; if (p && p.x > 17 && p.x < 21 && p.z > 2.5 && p.z < 7.5 && p.y > 2) return { s: w.screenOfPoint(p.x, p.z, p.y), x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; }
                } else {
                    // 一片掉落中的葉子在小屋右牆旁邊（1.5 格內）；截圖的中心放在葉子和右牆中間，兩個都拍得到
                    adv(10);
                    for (const p of a.positions('leaf')) { if (p.y > 0.04) seen.leaves++; if (p.y > 0.3 && p.y < 1.6 && p.x > 21.9 && p.x < 23.5 && p.z > 5.5 && p.z < 9) return { s: w.screenOfPoint((p.x + 21.6) / 2, p.z, (p.y + 1) / 2), x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; }
                }
            }
            return { s: null, seen, cam: { x: +w.hero.x.toFixed(2), z: +w.hero.y.toFixed(2) } };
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
        /** S3b：存檔清掉、把 ITEM_MODELS 那七件（和 ITEM_ACTS 那 14 件）的關卡都給三顆星；回七件的 { id, model }。 */
        async modelsSeed() {
            const { ITEM_ACTS, ITEM_MODELS } = await import('/src/modules/grade34/itemacts.js');
            const { Save, Finds } = window.__g34;
            Save.reset();
            for (const id of Object.keys(ITEM_ACTS).concat(Object.keys(ITEM_MODELS))) { const f = Finds.findById(id); if (f && f.game !== 'camp') Save.record(f.game, f.level - 1, 3); }
            return Object.keys(ITEM_MODELS).map(id => ({ id, model: ITEM_MODELS[id] }));
        },
        /** S3b：把這幾件排成一排（同一列、隔一格；超過五件的另起一排，前面一格空著，從鏡頭看不會互相擋），寫進存檔；回 [{ id, c, r }]（找不到這樣的一排回 null）。
         *  呼叫完要重開營地才會照存檔擺。 */
        async spreadModels(ids) {
            const cg = await import(CG), g = game(), { Save } = window.__g34, W = innerWidth, H = innerHeight;
            const occ = {};
            for (const t of g.items) if (ids.indexOf(t.id) < 0) occ[t.c + ',' + t.r] = t.id;
            for (const k of ['bottle', 'visitor']) if (g.fixed[k]) occ[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k;
            const free = (c, r) => !cg.whyNot(g.map, occ, c, r);
            const home = g.map.home;
            // 2026-12-28 修正 5：花圃站位換到側邊之後 bedB 的站位 (15,11) 佔掉原本那一排（r11 c6～15）的一格，離家最近的一排變成 r11 c5～14，
            // 1024×768 上最左邊那一件在畫面外（x≈−93；原本那一排最左邊也只在 x≈10），後面幾步的手指按不到。
            // 所以照現在的鏡頭量每一排離畫面邊最近的那一件（格子中心、高 0.5）：離邊 ≥ 40 像素的排法裡挑離家最近的，都沒有就挑離邊最遠的
            const edge = (c, r) => { const p = g.world && g.world.screenOfPoint ? g.world.screenOfPoint(c + 0.5, r + 0.5, 0.5) : null; return p ? Math.min(p.x, W - p.x, p.y, H - p.y) : 1e9; };
            const out = [];
            // 2026-12-30 營地樂器 S5：現在七件，一排排不下（要 14 格寬、兩頭在畫面外）：一排最多五件，剩下的另外找一排（一樣的規則，前一排佔的格子和它前面那一格算佔著）
            for (let from = 0; from < ids.length; from += 5) {
                const part = ids.slice(from, from + 5);
                let best = null, bestSeen = null, bestEdge = null;
                for (let r = 1; r < g.map.rows - 2; r++) for (let c = 0; c + 2 * (part.length - 1) < g.map.cols; c++) {
                    let ok = true, m = 1e9;
                    for (let i = 0; i < part.length && ok; i++) { const x = c + 2 * i; ok = free(x, r) && free(x, r + 1) && free(x + 1, r) && free(x + 1, r + 1); m = Math.min(m, edge(x, r)); }
                    if (!ok) continue;
                    const d = Math.hypot(c + part.length - home.c, r - home.r);
                    if (!best || d < best.d) best = { c, r, d };
                    if (m >= 40 && (!bestSeen || d < bestSeen.d)) bestSeen = { c, r, d };
                    if (!bestEdge || m > bestEdge.m) bestEdge = { c, r, d, m };
                }
                if (bestSeen) best = bestSeen;
                else if (bestEdge) best = bestEdge;
                if (!best) return null;
                part.forEach((id, i) => {
                    const c = best.c + 2 * i, spot = cg.spotOfCell(g.map, c, best.r);
                    Save.placeItem(id, spot.u, spot.v); out.push({ id, c, r: best.r });
                    for (const q of [[c, best.r], [c + 1, best.r], [c, best.r + 1], [c + 1, best.r + 1]]) occ[q.join()] = id;
                });
            }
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
        // ---------- 營地天空與森林 N1（段名 sky） ----------
        /** 隊員站到 (x, y)、選近中遠、鏡頭馬上到位（推 sec 秒讓淡出、鏡頭都定下來）。 */
        skyStand(x, y, cam, sec) { const g = game(); g.placeHero(x, y); g.world.setCam(cam); g.world.follow(null, null, { snap: true }); g.simulate(sec || 1.5); return { x: g.hero.x, y: g.hero.y, cam: g.world.camName }; },
        /** 現在畫面最上面 5% 裡，看得到的是天空、雲、大冠鷲、遠山（不含遠林剪影、院子裡的東西）的佔幾成。只畫天空那一組跟整張比，一樣的像素才算。 */
        skyTop() {
            const w = game().world, sk = w.sky;
            if (!sk) return null;
            const inSky = o => { for (let p = o; p; p = p.parent) if (p === sk.group) return true; return false; };
            const s = this.layerShots([() => true, inSky, o => inSky(o) && o.name !== 'skyWood']), A = s.out[0], B = s.out[1], C = s.out[2], rows = Math.max(1, Math.round(s.h * 0.05));
            let n = 0;
            const same = (p, q, i) => Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) < 9;
            for (let i = 0; i < rows * s.w * 4; i += 4) if (same(A, B, i) && same(B, C, i)) n++;
            return n / (rows * s.w);
        },
        /** 有沒有露出底下的深藍（#1B2540）：整張 3D 的不透明度都是滿的；再把純色的底拿掉、只畫天空那一組，也要每個像素都蓋得到（純色的底只是保險，不能靠它）。 */
        skyHoles() {
            const w = game().world, sk = w.sky, cv = w.stage.canvas, R = w.stage.renderer, list = [], keep = [];
            const read = () => { const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, t.width, t.height).data; };
            const count = d => { let clear = 0, navy = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 255) clear++; else if (Math.abs(d[i] - 27) + Math.abs(d[i + 1] - 37) + Math.abs(d[i + 2] - 64) < 6) navy++; } return { clear, navy }; };
            w.frame(0, { render: true });
            const full = count(read());
            if (!sk) return { full, only: null };
            const inSky = o => { for (let p = o; p; p = p.parent) if (p === sk.group) return true; return false; };
            w.scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { list.push(o); keep.push(o.layers.mask); o.layers.set(inSky(o) ? 0 : 1); } });
            const bg = w.scene.background;
            let only = null;
            try { w.scene.background = null; R.render(w.scene, w.camera); only = count(read()); } finally { w.scene.background = bg; list.forEach((o, i) => { o.layers.mask = keep[i]; }); }
            return { full, only };
        },
        /** 大冠鷲盤旋一圈（每 0.25 秒一點）：中心在畫面高度的哪裡（自己用鏡頭投影，不問 sky3d）、地平線在哪（地面投影到最高的那一點）、
         *  有幾成時間沒被院子裡的東西擋住（牠的頂點落在「看得到天空」的像素上的過半才算；會飛的小東西不算擋）。 */
        eagleRun() {
            const g = game(), w = g.world, sk = w.sky, T = w.THREE, amb = w.ambient;
            if (!sk || !sk.info.eagleOn) return null;
            const under = (o, a) => { for (let p = o; p; p = p.parent) if (p === a) return true; return false; };
            const sky = o => under(o, sk.group) && o !== sk.eagle;
            const s = this.layerShots([o => o !== sk.eagle && !(amb && under(o, amb.group)), sky]), A = s.out[0], B = s.out[1], W = s.w, H = s.h;
            const open = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return false; const i = (y * W + x) * 4; return Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) < 9; };
            let horizon = 1e9;
            for (let d = 3; d < 14; d += 0.1) { const p = w.screenOfPoint(w.rig.target.x, w.rig.target.z - d, 0); if (p) horizon = Math.min(horizon, p.y / innerHeight); }
            const v = new T.Vector3(), pos = sk.eagle.geometry.attributes.position, start = sk.info.eagleT, r = { n: 0, seen: 0, vMin: 9, vMax: -9, uMin: 9, uMax: -9, span: 0, horizon };
            for (let t = 0; t < 24; t += 0.25) {
                sk.setEagle(t);
                w.frame(0, { render: false });
                w.scene.updateMatrixWorld(true);
                v.setFromMatrixPosition(sk.eagle.matrixWorld).project(w.camera);
                const cu = (v.x + 1) / 2, cv = (1 - v.y) / 2;
                r.vMin = Math.min(r.vMin, cv); r.vMax = Math.max(r.vMax, cv); r.uMin = Math.min(r.uMin, cu); r.uMax = Math.max(r.uMax, cu);
                let ok = 0, x0 = 1e9, x1 = -1e9;
                for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(sk.eagle.matrixWorld).project(w.camera); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); if (open(x, y)) ok++; }
                r.span = Math.max(r.span, (x1 - x0) / s.k);
                r.n++;
                if (ok > pos.count / 2) r.seen++;
            }
            sk.setEagle(start);
            w.frame(0, { render: false });
            r.seen /= r.n;
            return r;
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
            // 修正 3（2026-12-28）：量的這一幀把隊員（含影子）和小東西（小鳥、蝴蝶…）藏起來，畫完、讀完再放回去。
            // 以前隊員站在燈的南邊（畫面上在燈前面）就蓋住量測框，暗／亮比時好時壞（約 0.92 > 0.85 算不過）；量的是燈自己，跟她站哪無關
            const hr = w.hero && w.hero.inner ? w.hero.inner.root : null, amb = w.ambient ? w.ambient.group : null;
            const hv = hr ? hr.visible : true, av = amb ? amb.visible : true;
            if (hr) hr.visible = false;
            if (amb) amb.visible = false;
            const k = cv.width / innerWidth, tmp = document.createElement('canvas');
            tmp.width = cv.width; tmp.height = cv.height;
            const x = tmp.getContext('2d', { willReadFrequently: true });
            try { w.frame(0, { render: true }); x.drawImage(cv, 0, 0); } finally { if (hr) hr.visible = hv; if (amb) amb.visible = av; }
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
        /** 營地小屋 S2：同一個工作裡畫兩幀（小屋在、小屋整個藏起來）比 draw call；小東西照 callsStable 先藏起來。 */
        hutCalls() {
            const g = game(), w = g.world, h = w.hut;
            if (!h) return null;
            const a = w.ambient, was = h.group.visible;
            if (a) a.group.visible = false;
            w.frame(0, { render: true });
            const on = g.view3d.calls;
            h.group.visible = false;
            w.frame(0, { render: true });
            const off = g.view3d.calls;
            h.group.visible = was;
            if (a) a.group.visible = true;
            return { on, off, info: h.info };
        },
        /** 營地小屋 S2：整張畫面跟「小屋藏起來」那一張比，差了幾個像素（layers 藏，不動 visible）。 */
        hutPixels() {
            const w = game().world, h = w.hut;
            if (!h) return null;
            const inside = o => { for (let p = o; p; p = p.parent) if (p === h.group) return true; return false; };
            const s = this.layerShots([() => true, o => !inside(o)]);
            const A = s.out[0], B = s.out[1];
            let n = 0;
            for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24) n++;
            return { px: n, total: A.length / 4 };
        },
        /** 營地小屋 S2：三個 mesh 的材質是不是 kit 的（world.hut.bent）、編譯之後有沒有滾筒彎曲的 uniform（interior 暫時打開畫一幀再合上）、frustumCulled。 */
        hutBend() {
            const w = game().world, h = w.hut, r = w.stage.renderer;
            if (!h) return null;
            const meshes = { shell: h.shell, lid: h.lid, interior: h.interior }, out = { bent: h.bent, culled: {}, uniforms: {} };
            for (const k of Object.keys(meshes)) out.culled[k] = meshes[k].frustumCulled;
            h.setOpen(1);
            w.frame(0, { render: true });
            const u1 = r.properties.get(h.interior.material).uniforms;
            out.uniforms.interior = !!(u1 && u1.uLogZ && u1.uLogR);
            h.setOpen(0);
            w.frame(0, { render: true });
            for (const k of ['shell', 'lid']) { const u = r.properties.get(meshes[k].material).uniforms; out.uniforms[k] = !!(u && u.uLogZ && u.uLogR); }
            out.closed = h.info.visible;
            return out;
        },
        /** 營地小屋 S3：室內的擺設現在真的畫不畫——讀 InstancedMesh 那一格的矩陣（看板、影子）、模型的 root 往上每一層的 visible，不看旗子。
         *  回 { id: { board, shadow, model } }：board／shadow＝那一格的矩陣有沒有縮成 0（true＝畫得出來）；model＝null（不是模型）或模型畫不畫。 */
        hutDrawn() {
            const w = game().world, it = w.parts.items;
            const ims = it.group.children.filter(c => c.isInstancedMesh);
            const board = ims.find(c => c.material && c.material.map && c.name !== 'itemHalo'), shadow = ims.find(c => c.renderOrder === -1);
            const M = new w.THREE.Matrix4(), out = {};
            const size = (mesh, i) => {
                if (!mesh || i < 0 || i >= mesh.count) return 0;
                mesh.getMatrixAt(i, M);
                const e = M.elements;
                return Math.hypot(e[0], e[1], e[2]);       // 縮成 0 的那一格整個是 0；畫得出來的寬一定 > 0
            };
            for (const id of (w.hut ? w.hut.indoor : [])) {
                const i = it.indexOf(id), root = w.models ? w.models.groupOf(id) : null;
                let model = null;
                if (root) { model = true; for (let p = root; p; p = p.parent) if (!p.visible) { model = false; break; } }
                out[id] = { board: size(board, i) > 1e-8, shadow: size(shadow, i) > 1e-8, model };
            }
            return out;
        },
        /** 小事 C：小屋淡掉時真的透明——三張圖（全部、不畫隊員、不畫小屋）：小屋畫到的像素裡，隊員有沒有改到顏色（看得到後面的隊員）。
         *  同一個工作裡再把小屋 shell、lid 的材質暫時改成不透明（world.hut 沒有開 setFade；下一幀 world 的淡掉不會蓋回去：alpha 已經等於 want）量一次當對照，量完放回去。 */
        hutSeeThrough() {
            const w = game().world, h = w.hut;
            if (!h) return null;
            const hr = w.hero.inner.root;
            const inside = (o, a) => { for (let p = o; p; p = p.parent) if (p === a) return true; return false; };
            // 三張：全部、不畫隊員、不畫小屋（隊員的影子 renderOrder < 0 不算隊員）
            const shots = () => this.layerShots([() => true, o => !(inside(o, hr) && o.renderOrder >= 0), o => !inside(o, h.group)]).out;
            const d = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
            const a = h.fade, mat = h.shell.material, mats = [h.shell.material, h.lid.material];
            const T = shots();
            const keep = mats.map(m => ({ o: m.opacity, t: m.transparent, d: m.depthWrite }));
            mats.forEach(m => { m.opacity = 1; m.transparent = false; m.depthWrite = true; m.needsUpdate = true; });
            let O;
            let held = false;
            try { O = shots(); held = !mats[0].transparent && mats[0].opacity === 1; }      // world 的淡掉在這幾幀裡沒有把材質改回去（還在補間就會改回去，量到的不算數）
            finally { mats.forEach((m, i) => { m.opacity = keep[i].o; m.transparent = keep[i].t; m.depthWrite = keep[i].d; m.needsUpdate = true; }); }
            // hut＝不透明時小屋畫到的像素；through＝其中淡掉時跟不透明時顏色不一樣的（後面的東西透出來）；
            // hero／heroOpaque＝小屋畫到的像素裡，隊員畫不畫會改到顏色的（淡掉時、不透明時；隊員一直畫在最上面的部分兩邊都會算到）
            let hut = 0, through = 0, hero = 0, heroOpaque = 0;
            for (let i = 0; i < O[0].length; i += 4) {
                if (d(O[0], O[2], i) <= 30) continue;
                hut++;
                if (d(T[0], O[0], i) > 30) through++;
                if (d(T[0], T[1], i) > 30) hero++;
                if (d(O[0], O[1], i) > 30) heroOpaque++;
            }
            return { fade: a, transparent: mat.transparent, opacity: mat.opacity, lidOpacity: h.lid.material.opacity, hut, through, hero, heroOpaque, held };
        },
        /** 小事 C：小屋三個 mesh 每一個三角形的三條邊，沿 z 最長多少（滾筒彎要每 ≤0.5 切一段）。 */
        hutZEdges() {
            const h = game().world.hut;
            if (!h) return null;
            const out = {};
            for (const k of ['shell', 'lid', 'interior']) {
                const g = h[k].geometry, P = g.attributes.position, I = g.index;
                const n = I ? I.count : P.count, at = i => (I ? I.getX(i) : i);
                let max = 0, tris = 0;
                for (let i = 0; i + 2 < n; i += 3) {
                    const z = [P.getZ(at(i)), P.getZ(at(i + 1)), P.getZ(at(i + 2))];
                    max = Math.max(max, Math.abs(z[0] - z[1]), Math.abs(z[1] - z[2]), Math.abs(z[2] - z[0]));
                    tris++;
                }
                out[k] = { max: Math.round(max * 1e4) / 1e4, tris };
            }
            return out;
        },
        /** S5：小屋那張 512×256 的 canvas，左半（牆）和右半（地板）各縮成 8×8 個平均顏色，當成「這一款長什麼樣子」的指紋。 */
        hutTex() {
            const h = game().world.hut;
            if (!h) return null;
            const cv = h.interior.material.map.image, x = cv.getContext('2d');
            const sig = x0 => {
                const d = x.getImageData(x0, 0, 256, 256).data, out = [];
                for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) {
                    let r = 0, g = 0, b = 0, n = 0;
                    for (let y = by * 32; y < by * 32 + 32; y += 2) for (let xx = bx * 32; xx < bx * 32 + 32; xx += 2) { const i = (y * 256 + xx) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
                    out.push(Math.round(r / n), Math.round(g / n), Math.round(b / n));
                }
                return out;
            };
            return { wall: sig(0), floor: sig(256), uuid: h.interior.material.map.uuid, version: h.interior.material.map.version };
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
        },
        // ---------- 營地小屋與種花 S7：花圃和花 ----------
        /** 花的存檔（S6 的格式）：'all'＝30 格五種輪流、階段每 5 格換一次（每一塊花圃兩種階段、五種×三階段各 2 朵）；
         *  'sprout'／'bud'／'bloom'＝30 格都是那一階；'row'＝A0..A4 五種各一朵開花；'empty'＝沒有花。寫進存檔再叫 screen.refresh()（照真的那條路）。 */
        async seedGarden(mode) {
            const { FLOWERS, ALL_SLOTS } = await import('/src/modules/grade34/garden.js');
            const { Save } = window.__g34, kinds = FLOWERS.map(f => f.id), plots = {}, now = Date.now();
            const stage = mode === 'sprout' ? 0 : mode === 'bud' ? 1 : 2;
            if (mode === 'row') kinds.forEach((k, i) => { plots['A' + i] = { k, at: now, g: 2 }; });
            else if (mode !== 'empty') ALL_SLOTS.forEach((s, i) => { plots[s] = { k: kinds[i % kinds.length], at: now, g: mode === 'all' ? Math.floor(i / kinds.length) % 3 : stage }; });
            Save.setGarden({ seeds: {}, plots, ext: {} });
            window.__g34.screens.camp.refresh();
            const f = game().world.flowers;
            return f ? { info: f.info, plants: f.plants.length } : null;
        },
        /** 同一個工作裡畫三幀：全部、花藏起來（花圃在）、花和花圃都藏起來；小東西照 callsStable 先藏起來。 */
        flowerCalls() {
            const g = game(), w = g.world, f = w.flowers, b = w.beds, a = w.ambient;
            if (a) a.group.visible = false;
            w.frame(0, { render: true });
            const all = g.view3d.calls;
            if (f) f.group.visible = false;         // 整個 group 藏起來（不是 setVisible）：花底下多出來的任何東西都算進去
            w.frame(0, { render: true });
            const bedOnly = g.view3d.calls;
            if (b) b.group.visible = false;
            w.frame(0, { render: true });
            const none = g.view3d.calls;
            if (b) b.group.visible = true;
            if (f) f.group.visible = true;
            if (a) a.group.visible = true;
            return { all, bedOnly, none, info: f ? f.info : null, bedTriangles: b ? b.triangles : null };
        },
        /** 每一個 mesh（花圃、莖、平開、杯形、花心）藏起來前後差幾個像素（隊員不畫，免得站在花圃前面擋住）。 */
        flowerPixels() {
            const w = game().world, f = w.flowers, b = w.beds, hr = w.hero.inner ? w.hero.inner.root : null, amb = w.ambient ? w.ambient.group : null;
            const inside = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false; };
            // 隊員、會動的小東西（蝴蝶、落葉、小鳥自己照時間飛，兩張之間會挪一點）都不畫——量的是花圃和花
            const noHero = o => !(hr && inside(o, hr)) && !(amb && inside(o, amb));
            const parts = { bed: b ? b.mesh : null };
            if (f) for (const k of ['stem', 'flat', 'cup', 'center']) parts[k] = f.meshes[k];
            const keys = Object.keys(parts).filter(k => parts[k]);
            // 每一張「藏起一個」前面緊跟著一張「都畫」（最前面多畫一張暖身）：鏡頭、淡出這種還在慢慢收的東西不會算成花的像素
            const preds = [noHero];
            for (const k of keys) preds.push(noHero, o => noHero(o) && o !== parts[k]);
            const s = this.layerShots(preds), out = {};
            keys.forEach((k, j) => {
                const A = s.out[1 + j * 2], B = s.out[2 + j * 2];
                let n = 0;
                for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24) n++;
                out[k] = n;
            });
            return out;
        },
        /** 'row' 那五朵：每一朵頭附近，「有花／沒有花」兩張不一樣的像素平均起來是什麼顏色（隊員不畫）。 */
        flowerColors() {
            const w = game().world, f = w.flowers, hr = w.hero.inner ? w.hero.inner.root : null;
            if (!f) return null;
            const inside = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false; };
            const noHero = o => !(hr && inside(o, hr));
            const flowerMesh = o => o === f.meshes.flat || o === f.meshes.cup || o === f.meshes.center;
            const s = this.layerShots([noHero, o => noHero(o) && !flowerMesh(o)]);
            const A = s.out[0], B = s.out[1], W = s.w, H = s.h, k = s.k, out = [];
            for (const p of f.perches()) {
                const plant = f.plants.find(q => q.slot === p.slot);
                const c = w.screenOfPoint(p.x, p.z, p.y - 0.06), e = w.screenOfPoint(p.x + 0.3, p.z, p.y - 0.06);
                if (!c || !e) continue;
                const R = Math.max(4, Math.abs(e.x - c.x) * k), cx = c.x * k, cy = c.y * k;
                let r = 0, gg = 0, bb = 0, n = 0;
                for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(H, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(W, cx + R); x++) {
                    const i = (y * W + x) * 4;
                    if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) <= 24) continue;
                    r += A[i]; gg += A[i + 1]; bb += A[i + 2]; n++;
                }
                out.push({ slot: p.slot, k: plant ? plant.k : '?', n, rgb: n ? [Math.round(r / n), Math.round(gg / n), Math.round(bb / n)] : null, at: [Math.round(c.x), Math.round(c.y)] });
            }
            return out;
        },
        /** InstancedMesh 的滾筒彎對不對：每一個 InstancedMesh 的每一個 instance 各放一個一般 Mesh（同一個 geometry、同一個材質、
         *  矩陣＝mesh.matrixWorld × instanceMatrix），兩張「只畫這一種」的圖蓋到的像素要一樣；另外看材質是不是 kit 的、編譯後有沒有 uLogZ／uLogR。 */
        flowerBend() {
            const w = game().world, f = w.flowers, T = w.THREE, r = w.stage.renderer;
            if (!f) return null;
            const out = { bent: f.bent, culled: {}, uniforms: {}, parts: {} };
            const probes = [];
            const M = new T.Matrix4();
            const kinds = ['stem', 'flat', 'cup', 'center'];
            w.frame(0, { render: true });
            for (const k of ['bed'].concat(kinds)) {
                const m = f.meshes[k];
                out.culled[k] = m.frustumCulled;
                const u = m.visible ? r.properties.get(m.material).uniforms : null;
                out.uniforms[k] = m.visible ? !!(u && u.uLogZ && u.uLogR) : null;
            }
            for (const k of kinds) {
                const im = f.meshes[k];
                for (let i = 0; i < im.count; i++) {
                    im.getMatrixAt(i, M);
                    const p = new T.Mesh(im.geometry, im.material);
                    p.matrixAutoUpdate = false;
                    p.matrix.multiplyMatrices(im.matrixWorld, M);
                    p.frustumCulled = false;
                    p.userData.kind = k;
                    w.scene.add(p);
                    probes.push(p);
                }
            }
            try {
                const preds = [() => false];
                for (const k of kinds) { preds.push(o => o === f.meshes[k]); preds.push(o => probes.indexOf(o) >= 0 && o.userData.kind === k); }
                const s = this.layerShots(preds), bg = s.out[0];
                const on = (img, i) => Math.abs(img[i] - bg[i]) + Math.abs(img[i + 1] - bg[i + 1]) + Math.abs(img[i + 2] - bg[i + 2]) > 24;
                kinds.forEach((k, j) => {
                    const A = s.out[1 + j * 2], B = s.out[2 + j * 2];
                    let a = 0, b = 0, x = 0;
                    for (let i = 0; i < bg.length; i += 4) { const ia = on(A, i), ib = on(B, i); if (ia) a++; if (ib) b++; if (ia !== ib) x++; }
                    out.parts[k] = { inst: a, mesh: b, diff: x };
                });
            } finally { for (const p of probes) w.scene.remove(p); }
            return out;
        },
        /** 每一塊花圃在螢幕上的框（Pixi global；地面到 0.9 高）。 */
        bedRect(id) {
            const w = game().world, b = w.beds;
            if (!b || !b.rects[id]) return null;
            const R = b.rects[id];
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            for (const c of [R.c, R.c + R.w]) for (const r of [R.r, R.r + R.h]) for (const h of [0, 0.9]) {
                const p = w.screenOfPoint(c, r, h);
                if (!p) continue;
                x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
            }
            return x1 > x0 ? { x0, y0, x1, y1 } : null;
        },
        /** 某一塊花圃的框裡，花藏起來前後差幾個像素（隊員不畫）。 */
        flowerPixelsIn(id) {
            const w = game().world, f = w.flowers, hr = w.hero.inner ? w.hero.inner.root : null;
            const box = this.bedRect(id);
            if (!f || !box) return null;
            const inside = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false; };
            const noHero = o => !(hr && inside(o, hr));
            const isFlower = o => inside(o, f.group);
            const s = this.layerShots([noHero, o => noHero(o) && !isFlower(o)]);
            const A = s.out[0], B = s.out[1], W = s.w, H = s.h, k = s.k;
            let n = 0;
            for (let y = Math.max(0, Math.floor(box.y0 * k)); y < Math.min(H, box.y1 * k); y++) for (let x = Math.max(0, Math.floor(box.x0 * k)); x < Math.min(W, box.x1 * k); x++) {
                const i = (y * W + x) * 4;
                if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24) n++;
            }
            return { px: n, box };
        },
        /** set 100 次（每 10 次畫一幀）前後 renderer.info.memory 的 geometries、textures。 */
        flowerMemory() {
            const g = game(), w = g.world, f = w.flowers, info = w.stage.renderer.info.memory;
            if (!f) return null;
            const keep = f.plants;
            w.frame(0, { render: true });
            const before = { geometries: info.geometries, textures: info.textures };
            const slots = []; for (const l of 'ABC') for (let i = 0; i < 10; i++) slots.push(l + i);
            const kinds = ['sunflower', 'tulip', 'cosmos', 'hibiscus', 'rose'];
            for (let n = 0; n < 100; n++) {
                const list = slots.filter((s, i) => (i + n) % 3 !== 0).map((s, i) => ({ slot: s, k: kinds[(i + n) % 5], g: (i + n) % 3 }));
                f.set(list);
                if (n % 10 === 9) w.frame(1 / 60, { render: true });
            }
            f.set(keep);
            w.frame(0, { render: true });
            return { before, after: { geometries: info.geometries, textures: info.textures } };
        }
    };
}

// ---------- 走 ----------

const seenRounds = [];     // [{ name, pass, fail, skip }]

async function main() {
    const portArg = option('port');
    let site = portArg ? 'http://localhost:' + portArg : (await startServer()).url;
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
    // ---------- 營地樂器：電腦鍵盤（Chrome 除錯協定的 Input.dispatchKeyEvent，跟真的鍵盤一樣進 window 的 keydown／keyup） ----------
    const VK = { Space: [32, ' '], Semicolon: [186, ';'], Slash: [191, '/'], ArrowLeft: [37, 'ArrowLeft'], ArrowRight: [39, 'ArrowRight'] };
    const vkOf = code => VK[code] || (/^Key[A-Z]$/.test(code) ? [code.charCodeAt(3), code.slice(3).toLowerCase()] : /^Digit\d$/.test(code) ? [48 + +code.slice(5), code.slice(5)] : [0, code]);
    /** 一個實體鍵按下去（o.repeat＝按著不放的重複、o.mod＝修飾鍵的位元：2＝Ctrl）或放開。 */
    const keyEv = (down, code, o = {}) => { const [vk, key] = vkOf(code); return send('Input.dispatchKeyEvent', { type: down ? 'rawKeyDown' : 'keyUp', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, autoRepeat: !!o.repeat, modifiers: o.mod || 0 }); };
    const keysDown = async codes => { for (const c of codes) await keyEv(true, c); };
    const keysUp = async codes => { for (const c of codes) await keyEv(false, c); };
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
            // 營地小屋與種花 S0：這一輪開營地、擺設落完時畫了多少（2D 沒有 view3d，不印）
            const m = await sampleNow();
            if (m) say('      開營地（地上 ' + n.items + ' 件）：draw call ' + m.calls + '｜三角形 ' + m.triangles);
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

    /**
     * 營地小屋與種花 S1（段名 hut）：存在小屋格子裡的舊擺設開營地時會搬走；擺在小屋裡（{ bag: 1, in: 'hut', … }）的不算在背包、也不在地上。
     * 3d 和 2d 兩輪各走一次。最後把小屋裡那一件收回背包、重開一次營地，後面的步驟看到的跟這一段之前一樣多件。
     */
    async function hutSteps() {
        const reopen = async () => { await run('__g34.nav.show("hub"); __g34.nav.show("camp")'); await sleep(1500); };
        let ids = null;
        await step('hut', '存在小屋格子 (18,4) 的擺設：開營地時搬走（game.evicted 有它、站在能擺的格子上、存檔是地上）', async () => {
            ids = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game;
                const cg = await import('/src/modules/grade34/campgrid.js');
                const list = g.items.map(t => t.id).sort();
                if (list.length < 2) return null;
                const s = cg.spotOfCell(g.map, 18, 4);
                Save.placeItem(list[0], s.u, s.v);
                Save.placeIndoor(list[1], 0.42, 0.58);
                return { a: list[0], b: list[1] };
            })()`);
            if (!ids) return '地上不到兩件，沒辦法測';
            await reopen();
            const r = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game;
                const cg = await import('/src/modules/grade34/campgrid.js');
                const ev = g.evicted, it = g.items.find(t => t.id === ${JSON.stringify(ids.a)});
                const occ = {}; for (const t of g.items) if (t.id !== ${JSON.stringify(ids.a)}) occ[t.c + ',' + t.r] = t.id;
                return { ev, it: it ? { c: it.c, r: it.r } : null, ok: it ? cg.placeable(g.map, it.c, it.r) && !occ[it.c + ',' + it.r] : false, where: Save.where(${JSON.stringify(ids.a)}), hut: g.map.places.hut ? g.map.places.hut.cells : null };
            })()`);
            note('搬了 ' + JSON.stringify(r.ev) + '；' + ids.a + ' 現在在 ' + JSON.stringify(r.it));
            if (!r.hut || r.hut.join() !== '16,2,6,6') return '地圖上沒有小屋（places.hut：' + JSON.stringify(r.hut) + '）';
            const e = (r.ev || []).find(x => x.id === ids.a);
            if (!e) return 'game.evicted 裡沒有 ' + ids.a + '：' + JSON.stringify(r.ev);
            if (e.to === 'bag') return ids.a + ' 被收進背包了（院子還有空位，應該搬到旁邊）';
            if (!r.it) return ids.a + ' 不在地上';
            if (!r.ok) return ids.a + ' 站在 (' + r.it.c + ',' + r.it.r + ')，那一格不能擺或跟別的疊在一起';
            if (r.it.c >= 16 && r.it.c <= 21 && r.it.r >= 1 && r.it.r <= 7) return ids.a + ' 還在小屋那一塊裡 (' + r.it.c + ',' + r.it.r + ')';
            if (r.where !== 'ground') return 'Save.where 是 ' + r.where;
        });
        await step('hut', '擺在小屋裡的一件（{bag:1,in:hut}）：不在 game.bag、不在地上；收回背包之後就在 game.bag', async () => {
            if (!ids) return '上一步沒有準備好';
            const r = await G(`({ bag: g.bag.slice(), onGround: g.items.some(t => t.id === ${JSON.stringify(ids.b)}), where: __g34.Save.where(${JSON.stringify(ids.b)}), spot: __g34.Save.spot(${JSON.stringify(ids.b)}) })`);
            note(ids.b + '：' + JSON.stringify(r.spot) + '；背包 ' + r.bag.length + ' 件');
            const why = [];
            if (r.where !== 'hut') why.push('Save.where 是 ' + r.where + '（要 hut）');
            if (r.bag.indexOf(ids.b) >= 0) why.push('背包裡有它（小屋裡的不該算在背包）');
            if (r.onGround) why.push('它在地上');
            await run('(__g34.Save.bagItem(' + JSON.stringify(ids.b) + '), true)');
            await reopen();
            const back = await G('g.bag.indexOf(' + JSON.stringify(ids.b) + ') >= 0');
            if (!back) why.push('收回背包之後 game.bag 裡還是沒有它');
            if (why.length) return why.join('；');
        });
        // S1 修正 2：舊存檔擺得好好的擺設剛好把新的站位圍死：開營地要把它搬開，
        // 不然 keepsReach 對每一格都是 false——佈置時搬到哪裡都說「路被擋住」、layout 報走不到。
        // 2026-12-28 修正 5：bedA 的站位改到側邊 (10,3)（原本 (7,4)、(8,4) 一件就圍死），現在要四周三件才圍得住，搬一件就通
        await step('hut', 'bedA 的站位四周三件把它圍死＋(18,4) 一件在小屋裡：開營地只搬三件裡的一件和小屋裡那件、都搬到旁邊、之後佈置搬到別的空格會成功', async () => {
            const two = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game;
                const cg = await import('/src/modules/grade34/campgrid.js');
                const list = g.items.map(t => t.id).sort();
                if (list.length < 5) return null;
                const s = g.map.places.bedA.stand, ring = [];
                for (const d of [[0, -1], [1, 0], [0, 1], [-1, 0]]) if (cg.placeable(g.map, s[0] + d[0], s[1] + d[1])) ring.push([s[0] + d[0], s[1] + d[1]]);
                if (ring.length !== 3) return { stand: s, ring };
                const b = cg.spotOfCell(g.map, 18, 4), occ = {};
                ring.forEach((p, i) => { const a = cg.spotOfCell(g.map, p[0], p[1]); Save.placeItem(list[i], a.u, a.v); occ[p.join()] = 'x' + i; });
                Save.placeItem(list[3], b.u, b.v);
                return { ring: list.slice(0, 3), cells: ring.map(p => p.join()), b: list[3], c: list[4], reach0: cg.keepsReach(g.map, occ, -9, -9) };
            })()`);
            if (!two) return '地上不到五件，沒辦法測';
            if (two.stand) return 'bedA 的站位 (' + two.stand + ') 四周能擺的不是三格：' + JSON.stringify(two.ring);
            if (two.reach0 !== false) return '（前提）只擺那三格時 keepsReach 是 ' + JSON.stringify(two.reach0) + '（要 false：三件要真的圍死站位）';
            await reopen();
            const r = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game;
                const cg = await import('/src/modules/grade34/campgrid.js');
                const occ = {};
                for (const t of g.items) occ[t.c + ',' + t.r] = t.id;
                for (const k of ['bottle', 'visitor']) if (g.fixed[k]) occ[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k;
                const at = id => { const t = g.items.find(x => x.id === id); return t ? { c: t.c, r: t.r, ok: cg.placeable(g.map, t.c, t.r) } : null; };
                const ring = ${JSON.stringify(two.ring)};
                return { ev: g.evicted, ring: ring.map(at), b: at(${JSON.stringify(two.b)}), reach: cg.keepsReach(g.map, occ, -9, -9), wr: ring.map(id => Save.where(id)), wb: Save.where(${JSON.stringify(two.b)}) };
            })()`);
            note('搬了 ' + JSON.stringify(r.ev) + '；圍住的三件在 ' + JSON.stringify(r.ring) + '、' + two.b + ' 在 ' + JSON.stringify(r.b));
            const why = [];
            const evR = (r.ev || []).filter(x => two.ring.indexOf(x.id) >= 0), evB = (r.ev || []).find(x => x.id === two.b);
            if (evR.length !== 1) why.push('圍住站位的三件搬了 ' + evR.length + ' 件（要剛好 1 件）：' + JSON.stringify(evR));
            if (!evB) why.push('game.evicted 裡沒有小屋裡的 ' + two.b);
            if (evR.some(x => x.to === 'bag') || (evB && evB.to === 'bag')) why.push('被收進背包了（院子還有空位，應該搬到旁邊）：' + JSON.stringify(r.ev));
            if ((r.ev || []).length > 3) why.push('搬太多件了（' + r.ev.length + '）：' + JSON.stringify(r.ev));
            two.ring.forEach((id, i) => {
                const t = r.ring[i], moved = evR.some(x => x.id === id), was = two.cells[i];
                if (!t || !t.ok) why.push(id + ' 現在在 ' + JSON.stringify(t));
                else if (moved && t.c + ',' + t.r === was) why.push(id + ' 記在搬過的清單裡，卻還在原本的 (' + was + ')');
                else if (!moved && t.c + ',' + t.r !== was) why.push(id + ' 沒有擋路卻從 (' + was + ') 搬到 (' + t.c + ',' + t.r + ')');
            });
            if (!r.b || !r.b.ok) why.push(two.b + ' 現在在 ' + JSON.stringify(r.b));
            if (r.wr.some(w => w !== 'ground') || r.wb !== 'ground') why.push('Save.where：' + r.wr.join('、') + '／' + r.wb);
            if (!r.reach) why.push('開營地之後還是有站位走不到');
            const cell = await call('freeCell', two.c);
            if (!cell) why.push('找不到一格可以放 ' + two.c + '（每一格都會把路擋住？）');
            else {
                const mv = await G('g.moveItem(' + JSON.stringify(two.c) + ', ' + cell.c + ', ' + cell.r + ')');
                note('把 ' + two.c + ' 搬到 (' + cell.c + ',' + cell.r + ')：' + JSON.stringify(mv));
                if (!mv || !mv.ok) why.push('佈置搬到空格 (' + cell.c + ',' + cell.r + ') 沒成功：' + JSON.stringify(mv));
            }
            if (why.length) return why.join('；');
        });
        // 營地小屋 S3 的小修 B：open()／refresh() 先 refreshFixed 再 syncItems。瓶子今天才出現、擺設剛好圍住瓶子的站位
        // （瓶子沒出現時從瓶子那一格繞得進去）：開「一次」營地就要搬開。順序反過來的話，搬家時還不知道瓶子在，要開第二次才會搬。
        await step('hut', 'B：前一次開營地沒有瓶子、這次瓶子出現，擺設把瓶子的站位圍住（沒瓶子時走得到）→ 開一次營地就搬開、站位走得到', async () => {
            const noBottle = await run(`(() => { const { Daily } = window.__g34, d = new Date(2026, 11, 26);
                for (let i = 0; i < 400; i++, d.setDate(d.getDate() + 1)) {
                    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
                    Daily.pretend(key);
                    if (!Daily.tasks().some(t => t.kind === 'bottle')) return key;
                }
                return ''; })()`);
            if (!noBottle) return '找不到沒有瓶子的一天';
            await reopen();
            if (await G('g.fixed.bottle')) return '換到沒有瓶子的一天，瓶子還在';
            const day = await call('dayWith', 'bottle');
            const set = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game;
                const cg = await import('/src/modules/grade34/campgrid.js');
                const p = g.map.places.bottle, s = p.stand, b = p.cells;
                const ring = [[s[0] - 1, s[1] - 1], [s[0], s[1] - 1], [s[0] + 1, s[1] - 1], [s[0] - 1, s[1]], [s[0] + 1, s[1]], [b[0] + 1, b[1]]].filter(q => cg.placeable(g.map, q[0], q[1]));
                const list = g.items.map(t => t.id).filter(id => id.indexOf('camp-') !== 0).sort();
                if (list.length < ring.length) return { why: '地上只有 ' + list.length + ' 件，圍不起來' };
                const ours = list.slice(0, ring.length), occ = {};
                for (const t of g.items) if (ours.indexOf(t.id) < 0) occ[t.c + ',' + t.r] = t.id;
                ring.forEach((q, i) => { occ[q[0] + ',' + q[1]] = ours[i]; });
                const home = { x: g.map.home.c + 0.5, y: g.map.home.r + 0.5 }, goal = { c: s[0], r: s[1] };
                const without = !!cg.findPath(g.map, occ, home, goal);
                const withB = Object.assign({}, occ); withB[b[0] + ',' + b[1]] = '@bottle';
                const blocked = !cg.findPath(g.map, withB, home, goal);
                if (!without || !blocked) return { why: '圍法不對（沒瓶子走得到 ' + without + '、有瓶子走不到 ' + blocked + '）：' + JSON.stringify(ring) };
                ring.forEach((q, i) => { const sp = cg.spotOfCell(g.map, q[0], q[1]); Save.placeItem(ours[i], sp.u, sp.v); });
                return { ours, ring };
            })()`);
            if (set.why) return set.why;
            await reopen();
            const r = await run(`(async () => {
                const g = __g34.screens.camp.game, cg = await import('/src/modules/grade34/campgrid.js');
                const p = g.map.places.bottle, occ = {};
                for (const t of g.items) occ[t.c + ',' + t.r] = t.id;
                if (g.fixed.bottle) occ[p.cells[0] + ',' + p.cells[1]] = '@bottle';
                return { bottle: g.fixed.bottle, ev: g.evicted, reach: !!cg.findPath(g.map, occ, { x: g.map.home.c + 0.5, y: g.map.home.r + 0.5 }, { c: p.stand[0], r: p.stand[1] }) };
            })()`);
            note('沒瓶子的一天 ' + noBottle + '、有瓶子的一天 ' + day + '；圍 ' + JSON.stringify(set.ring) + '；開一次搬了 ' + JSON.stringify(r.ev));
            const why = [];
            if (!r.bottle) why.push('瓶子沒有出現');
            if (!(r.ev || []).some(e => set.ours.indexOf(e.id) >= 0)) why.push('開一次營地沒有搬任何一件圍住的擺設：' + JSON.stringify(r.ev));
            if (!r.reach) why.push('開一次營地之後瓶子的站位還是走不到');
            if (why.length) return why.join('；');
        });
        // 80 件的上限算地上＋小屋裡：地上 79 件、小屋 1 件（或更多，湊滿 80），從背包拿出來要被擋下
        await step('hut', '地上加小屋裡剛好 80 件：從背包拿出來被擋下（80 件的上限有算小屋裡的）', async () => {
            await call('seed', true);
            await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
            note('放進去：' + await call('fillGround'));
            await run('__g34.screens.camp.refresh()');
            await sleep(500);
            const r = await run(`(() => {
                const { Save } = window.__g34, g = __g34.screens.camp.game;
                const ground = g.items.map(t => t.id).sort(), bag = g.bag.slice().sort();
                if (ground.length < 2 || bag.length < 2) return { why: '地上 ' + ground.length + ' 件、背包 ' + bag.length + ' 件，沒辦法測' };
                Save.placeIndoor(ground[0], 0.25, 0.5);
                let hut = 1;
                for (let i = 0; ground.length + hut - 1 < 80 && i < bag.length - 1; i++) { Save.placeIndoor(bag[i], 0.75, 0.5); hut++; }
                return { ground: ground.length - 1, hut, probe: bag[bag.length - 1] };
            })()`);
            if (r.why) return r.why;
            await reopen();
            const got = await G('({ took: g.takeOut(' + JSON.stringify(r.probe) + '), ground: g.items.length, inBag: g.bag.indexOf(' + JSON.stringify(r.probe) + ') >= 0, placed: __g34.Save.placedCount() })');
            note('地上 ' + r.ground + ' 件＋小屋 ' + r.hut + ' 件；拿 ' + r.probe + '：' + JSON.stringify(got));
            if (r.ground + r.hut !== 80) return '湊不到 80 件（地上 ' + r.ground + '＋小屋 ' + r.hut + '）';
            if (got.took || !got.inBag) return '地上 ' + r.ground + '＋小屋 ' + r.hut + '＝80，還是從背包拿出來了（80 件的上限沒算小屋裡的）：' + JSON.stringify(got);
            if (got.ground !== r.ground) return '地上的件數變了：' + got.ground;
        });
    }

    /**
     * 營地小屋與種花 S2（段名 hut，只在 3d、gl1 兩輪）：小屋畫出來了、合上時剛好多 2 個 draw call、材質會跟著彎、
     * 隊員走到小屋後面時小屋淡掉（走開放回去）、點小屋走到門口 (18,8)（S3 起會進去，進出另外在 hutEnterSteps）。?nohut 另外一輪（noHutRound）。
     */
    async function hutLookSteps() {
        if (!is3d()) return;
        const walkTo = async (c, r) => {
            await G('g.tapCell(' + c + ',' + r + ')');
            await sleep(80);
            await G('g.arrive()');
            return until(async () => (await call('heroDist', c, r)) < 0.8, 4000);
        };
        await step('hut', 'S2 小屋：world.hut 在、三個 mesh 的 frustumCulled 都是 false、材質走 kit（bent、編譯後有 uLogZ／uLogR）、合上時 interior 不畫', async () => {
            const b = await call('hutBend');
            if (!b) return 'world.hut 是 null（沒加 ?nohut 不該這樣）';
            note(JSON.stringify(b));
            const why = [];
            for (const k of Object.keys(b.culled)) if (b.culled[k] !== false) why.push(k + ' 的 frustumCulled 是 ' + b.culled[k]);
            if (b.bent !== true) why.push('world.hut.bent 是 ' + b.bent + '（有材質不是 kit 給的）');
            for (const k of Object.keys(b.uniforms)) if (!b.uniforms[k]) why.push(k + ' 的材質編譯後沒有 uLogZ／uLogR（不會跟著滾筒彎）');
            if (!b.closed.shell || !b.closed.lid || b.closed.interior) why.push('合上時看得到的：' + JSON.stringify(b.closed) + '（要 shell、lid 畫，interior 不畫）');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S2 小屋：合上時 draw call 剛好多 2（藏起來前後同一個工作裡比）、真的畫出像素、三角形 ≤ 2500', async () => {
            await walkTo(18, 9);
            const c = await call('hutCalls'), p = await call('hutPixels');
            if (!c || !p) return 'world.hut 是 null';
            round.hutNone = c.off;
            say('      draw call：有小屋 ' + c.on + '、藏起來 ' + c.off + '（差 ' + (c.on - c.off) + '）｜三角形 ' + JSON.stringify(c.info.triangles) + '｜小屋畫出 ' + p.px + ' 個像素（整張 ' + p.total + '）');
            const why = [];
            if (c.on - c.off !== 2) why.push('有小屋 ' + c.on + '、藏起來 ' + c.off + '（要剛好差 2）');
            if (!(c.info.triangles.total <= 2500)) why.push('三角形 ' + c.info.triangles.total + '（要 ≤ 2500）');
            if (!(p.px > 2000)) why.push('小屋只畫出 ' + p.px + ' 個像素（站在門口看，至少要 2000）');
            if (why.length) return why.join('；');
            if (SHOTS) await shotOf('hut-正面');
        });
        await step('hut', 'S2 小屋：隊員走到小屋後面 (19,1) → 小屋變淡（faded.hut < 0.9）；走回前面 → 放回 1', async () => {
            if (!(await walkTo(19, 1))) return '走不到 (19,1)（離 ' + (await call('heroDist', 19, 1)).toFixed(2) + ' 格）';
            const low = await untilG('g.world.faded.hut < 0.9 ? g.world.faded.hut : 0', 4000);
            if (SHOTS) await shotOf('hut-隊員在後面');
            if (!low) return '隊員在小屋後面，faded.hut 還是 ' + (await G('g.world.faded.hut')) + '（要 < 0.9）；fadeInfo.cover ' + JSON.stringify(await G('g.world.fadeInfo.cover'));
            if (!(await walkTo(18, 9))) return '走不回 (18,9)';
            const back = await untilG('g.world.faded.hut >= 0.999', 4000);
            note('在後面最淡 ' + low);
            if (!back) return '走回前面，faded.hut 停在 ' + (await G('g.world.faded.hut')) + '（要回到 1）';
        });
        // S3 改過：原本最後一句是「走到門口，open 要還是 0（S2 還不會打開）」；S3 起點小屋走到門口就會進去，進去的細節在 hutEnterSteps，
        // 這一步只留 pick 和走到門口兩件事，最後用 game.exitHut() 回到屋外（後面的遠鏡頭截圖要在屋外）
        await step('hut', 'S2 小屋：用手指點小屋 → pick 是 hut、隊員走到門口 (18,8)', async () => {
            await walkTo(12, 10);
            await sleep(600);           // 鏡頭跟過來
            let p = await G('g.center("hut")');
            // 窄螢幕（1024×768）站在 (12,10) 時小屋中心在畫面外：先走近一點（15,8，主路上）讓鏡頭跟過去再量，不放寬
            if (p && (p.x < 8 || p.y < 8 || p.x > (await G('innerWidth')) - 8 || p.y > (await G('innerHeight')) - 8)) {
                note('小屋中心 (' + Math.round(p.x) + ',' + Math.round(p.y) + ') 在畫面外，先走到 (15,8)');
                await walkTo(15, 8);
                await sleep(600);
                p = await G('g.center("hut")');
            }
            if (!p) return 'center(hut) 是 null';
            const id = await G('g.world.pick({ x: ' + p.x + ', y: ' + p.y + ' })');
            if (id !== 'hut') return 'pick 小屋中心 (' + Math.round(p.x) + ',' + Math.round(p.y) + ') 拿到 ' + JSON.stringify(id);
            await finger.tap(p);
            if (!(await untilG('g.hero.walking || g.hero.path > 0', 1500))) return '點了小屋，隊員沒有開始走';
            await G('g.arrive()');
            if (!(await until(async () => (await call('heroDist', 18, 8)) < 0.8, 4000))) return '沒有走到門口 (18,8)（離 ' + (await call('heroDist', 18, 8)).toFixed(2) + ' 格）';
            await G('(g.exitHut(), g.simulate(0.8), true)');
        });
        if (SHOTS) {
            await G('(g.world.setCam("far"), true)');
            await sleep(1200);
            await shotOf('hut-遠鏡頭');
            await G('(g.world.setCam("mid"), true)');
            await sleep(600);
        }
    }

    /**
     * 營地小屋與種花 S3（段名 hut，只在 3d、gl1 兩輪）：進出小屋。點小屋走到門口就進去（0.6 秒內 area＝hut、open 1、lid 不畫）、
     * 合上時室內的擺設真的不畫（看板、影子、模型、光暈）也點不到、打開時都出來、draw call（開著 +2、途中最多 +3）、
     * 主路經過門口不會進去、屋裡點屋外的地面先出去再走、走到門外那一格出來、門外推搖桿往上進去、屋裡走得到每一格空的、出不了牆、
     * 不踩擺設、進出 20 次、屋裡按佈置被擋、離開營地再回來／失焦／同步 refresh 不卡住。量時間一律用 game.simulate（固定 1/60 秒）。
     */
    async function hutEnterSteps() {
        if (!is3d()) return;
        const GQ = s => JSON.stringify(s);
        const out = async () => { await G('(g.exitHut(), g.simulate(0.8), true)'); };
        // S3 的小修 A：小屋左右的屋簷從 0.22 縮成 0.12，(15,6) 的告示板整塊露出來。隊員在家門口、在告示板前面時，
        // 告示板的板子上 5×3 個點用手指點都是 sign（不會被小屋搶走）；站在小屋門口那一個只記下來（鏡頭在告示板右邊，透視上本來就會被牆角擋一點）
        // 2026-12-27（S4、S5 那一輪的小事 A）：告示板再左移一格到 (14,6)、站 (14,7)；板子上的點跟著換到 14.x，
        // 小屋門口那一個改成要過（用遠鏡頭看：原本只記下來），並且先看地圖真的搬了（地圖改了、這裡沒改＝紅）
        await step('hut', 'A 告示板：在 (14,6)、站 (14,7)；隊員在家門口 (11,8)、告示板前面 (14,7)、小屋門口 (18,8)＋遠鏡頭時，板子上 15 個點都點得到 sign、沒有一點是 hut', async () => {
            await out();
            const sign = await G('g.map.places.sign && { cells: g.map.places.sign.cells, stand: g.map.places.sign.stand }');
            if (!sign || sign.cells.join() !== '14,6,1,1' || sign.stand.join() !== '14,7') return '地圖上的告示板是 ' + JSON.stringify(sign) + '（要 cells [14,6,1,1]、stand [14,7]）';
            const r = await G(`(() => {
                const res = {}, bx0 = g.map.places.sign.cells[0];
                for (const [n, x, y, cam] of [['家門口', 11.5, 8.5, 'mid'], ['告示板前面', bx0 + 0.5, 7.5, 'mid'], ['小屋門口遠鏡頭', 18.5, 8.5, 'far']]) {
                    g.world.setCam(cam); g.simulate(2.5);
                    g.placeHero(x, y); g.world.follow(null, null, { snap: true }); g.simulate(0.3);
                    const got = {};
                    for (const dx of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const by of [0.7, 0.92, 1.15]) {
                        const p = g.world.screenOfPoint(bx0 + dx, 6.56, by), id = p ? g.world.pick(p, ['fix', 'item']) : '畫面外';     // 不算隊員（站在告示板前面會擋住板子下緣）
                        got[id] = (got[id] || 0) + 1;
                    }
                    res[n] = got;
                }
                g.world.setCam('mid'); g.simulate(2.5);
                return res;
            })()`);
            note(JSON.stringify(r));
            const why = [];
            for (const n of ['家門口', '告示板前面', '小屋門口遠鏡頭']) if (r[n].sign !== 15) why.push(n + '：' + JSON.stringify(r[n]));
            if (SHOTS) {
                for (const [n, x, y, cam] of [['家門口', 11.5, 8.5, 'mid'], ['告示板前面', 14.5, 7.5, 'mid'], ['小屋門口遠鏡頭', 18.5, 8.5, 'far']]) {
                    await G('(g.world.setCam(' + JSON.stringify(cam) + '), g.simulate(2.5), g.placeHero(' + x + ',' + y + '), g.world.follow(null, null, { snap: true }), g.simulate(0.3), true)');
                    await sleep(400);
                    await shotOf('A告示板-' + n);
                }
                await G('(g.world.setCam("mid"), g.simulate(2.5), true)');
            }
            if (why.length) return why.join('；');
        });
        let inside = null;          // { id: { c, r } }：放進小屋的那幾件；lamp：亮著的那一盞
        await step('hut', 'S3 準備：四件放進小屋（兩件立體模型、一盞燈、一件看板），refresh 之後 game.indoor 有它們、在存的那一格', async () => {
            await out();
            const r = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game;
                const hp = await import('/src/modules/grade34/hutplan.js'), cg = await import('/src/modules/grade34/campgrid.js');
                const { ITEM_MODELS } = await import('/src/modules/grade34/itemacts.js');
                const hm = hp.makeHutMap(g.map), have = id => g.items.some(t => t.id === id) || g.bag.indexOf(id) >= 0;
                const all = g.items.map(t => t.id).concat(g.bag).filter(id => id.indexOf('camp-') !== 0 || id === 'camp-basket');
                const models = Object.keys(ITEM_MODELS).filter(have).slice(0, 2);
                const lamp = ['make-13', 'route-6'].filter(have)[0] || all.filter(id => !ITEM_MODELS[id] && models.indexOf(id) < 0)[0];
                const plain = all.filter(id => !ITEM_MODELS[id] && id !== lamp && models.indexOf(id) < 0)[0];
                const ids = models.concat([lamp, plain]).filter(Boolean);
                const cells = [[17, 3], [20, 3], [17, 5], [20, 5]], want = {};
                ids.forEach((id, i) => { const s = cg.spotOfCell(hm, cells[i][0], cells[i][1]); Save.placeIndoor(id, s.u, s.v); want[id] = { c: cells[i][0], r: cells[i][1] }; });
                __g34.screens.camp.refresh();
                return { want, lamp, models, indoor: g.indoor };
            })()`);
            note('放進小屋：' + JSON.stringify(r.want) + '；燈 ' + r.lamp + '；模型 ' + JSON.stringify(r.models));
            if (Object.keys(r.want).length < 4) return '湊不到四件（' + JSON.stringify(r.want) + '）';
            if (r.models.length < 2) return '立體模型的擺設不到兩件（' + JSON.stringify(r.models) + '）';
            const why = [];
            for (const id of Object.keys(r.want)) {
                const t = r.indoor.find(x => x.id === id);
                if (!t) why.push(id + ' 不在 game.indoor');
                else if (t.c !== r.want[id].c || t.r !== r.want[id].r) why.push(id + ' 在 (' + t.c + ',' + t.r + ')、存的是 (' + r.want[id].c + ',' + r.want[id].r + ')');
            }
            if (await G('g.items.some(t => ' + GQ(Object.keys(r.want)) + '.indexOf(t.id) >= 0)')) why.push('小屋裡的出現在 game.items（地上）');
            if (why.length) return why.join('；');
            inside = r.want; inside.__lamp = r.lamp;
        });
        const ids = () => Object.keys(inside || {}).filter(k => k !== '__lamp');
        const haloN = async () => { const h = await call('halo'); return h ? h.count : 0; };
        let halo0 = 0;
        await step('hut', 'S3 合上：室內的擺設看板、影子、模型都沒畫（讀矩陣和 visible）、pick 不到、亮著的燈不算光暈、draw call 照 S2 多 2', async () => {
            if (!inside) return '上一步沒有準備好';
            const lamp = inside.__lamp;
            await G('(g.world.itemLight(' + GQ(lamp) + ', false), g.simulate(0.1), true)');
            halo0 = await haloN();
            await G('(g.world.itemLight(' + GQ(lamp) + ', true), g.simulate(0.1), true)');
            const lit = await haloN();
            const d = await call('hutDrawn'), c = await call('hutCalls');
            const picks = await G('(' + GQ(ids()) + ').map(id => { const t = g.indoor.find(x => x.id === id); const p = t && g.world.screenOfPoint(t.c + 0.5, t.r + 0.55, 0.45); ' +
                'return [id, p ? g.world.pick(p, ["item"]) : "沒有螢幕座標", p ? g.world.pick(p) : null]; })');
            note('光暈 ' + halo0 + ' → 點亮室內的燈 ' + lit + '｜' + JSON.stringify(d) + '｜draw call ' + c.on + '/' + c.off + '｜pick ' + JSON.stringify(picks));
            const why = [];
            if (await G('g.area !== "yard" || g.world.hut.open !== 0')) why.push('不是在屋外、合上的（area ' + await G('g.area') + '、open ' + await G('g.world.hut.open') + '）');
            for (const id of ids()) {
                const x = d[id];
                if (!x) { why.push(id + ' 不在 world.hut.indoor'); continue; }
                if (x.board) why.push(id + ' 的看板還畫著');
                if (x.shadow) why.push(id + ' 的影子還畫著');
                if (x.model) why.push(id + ' 的模型還畫著');
            }
            if (lit !== halo0) why.push('室內的燈點亮之後光暈從 ' + halo0 + ' 變 ' + lit + '（合上時不該算它）');
            for (const p of picks) if (p[1] === p[0] || p[2] === p[0]) why.push('合上時點 ' + p[0] + ' 的位置 pick 拿到它');
            if (c.on - c.off !== 2) why.push('合上時 draw call 有小屋 ' + c.on + '、藏起來 ' + c.off + '（要差 2）');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S3 點小屋：走到門口 (18,8)、到了之後 0.6 秒內 area 是 hut、open 是 1、lid 不畫；鏡頭看小屋中間；室內的擺設都出來、點得到、在室內那一格', async () => {
            if (!inside) return '上一步沒有準備好';
            // 從小屋左下方、沒有擺設的一格出發（1024×768 時站在 (12,10) 小屋中間在畫面外）
            const from = await G('(() => { const occ = {}; for (const t of g.items) occ[t.c + "," + t.r] = 1; ' +
                'const s = [[15, 10], [16, 10], [14, 10], [15, 11], [17, 10], [13, 10], [12, 10]].find(q => !occ[q[0] + "," + q[1]]); ' +
                'if (s) { g.placeHero(s[0] + 0.5, s[1] + 0.5); g.world.follow(null, null, { snap: true }); } return s || null; })()');
            if (!from) return '小屋左下方找不到一格沒有擺設的地方出發';
            await sleep(400);
            const p = await G('g.center("hut")');
            if (!p) return 'center(hut) 是 null';
            if (p.x < 0 || p.y < 0 || p.x > WIDTH || p.y > HEIGHT) return '從 (' + from + ') 出發，小屋中間 (' + Math.round(p.x) + ',' + Math.round(p.y) + ') 在畫面外';
            await finger.tap(p);
            if (!(await untilG('g.hero.walking || g.hero.path > 0 || g.area === "hut"', 1500))) return '點了小屋，隊員沒有開始走';
            const r = await G(`(() => {
                let arrived = -1, area = -1, open = -1, lid = -1, firstShown = null, mid = null;
                const T = g.simulate(12, t => {
                    const h = g.hero, w = g.world;
                    if (arrived < 0 && Math.hypot(h.x - 18.5, h.y - 8.5) < 0.3) arrived = t;
                    if (area < 0 && g.area === 'hut') { area = t; if (arrived < 0) arrived = t; }
                    if (firstShown === null && w.hut.k > 0) firstShown = { k: w.hut.k, shown: w.hut.shown, drawn: __c.hutDrawn() };
                    if (mid === null && w.hut.k > 0.3 && w.hut.k < 0.7) mid = __c.hutCalls();
                    if (open < 0 && w.hut.open >= 0.999) open = t;
                    if (lid < 0 && !w.hut.lid.visible) lid = t;
                    return area >= 0 && open >= 0 && lid >= 0 && t > area + 1.2;
                });
                return { arrived, area, open, lid, T, firstShown, mid, wArea: g.world.area, cam: g.camera, hero: { x: g.hero.x, y: g.hero.y }, calls: __c.hutCalls(), drawn: __c.hutDrawn() };
            })()`);
            note(JSON.stringify({ arrived: r.arrived, area: r.area, open: r.open, lid: r.lid, cam: r.cam, hero: r.hero, mid: r.mid && (r.mid.on - r.mid.off), calls: r.calls.on - r.calls.off }));
            const why = [];
            if (r.area < 0) return '走了 ' + r.T.toFixed(1) + ' 秒還沒有進去（area 一直是 yard；隊員在 ' + JSON.stringify(r.hero) + '）';
            if (r.area - r.arrived > 0.6) why.push('走到門口 ' + r.arrived.toFixed(2) + ' 秒，' + r.area.toFixed(2) + ' 秒才進去');
            if (r.open < 0 || r.open - r.arrived > 0.6) why.push('open 到 1 是 ' + r.open + ' 秒（走到門口 ' + r.arrived.toFixed(2) + '）');
            if (r.lid < 0 || r.lid - r.arrived > 0.6) why.push('lid 不畫是 ' + r.lid + ' 秒（走到門口 ' + r.arrived.toFixed(2) + '）');
            if (r.wArea !== 'hut') why.push('world.area 是 ' + r.wArea);
            if (Math.hypot(r.cam.x - 19, r.cam.y - 5) > 0.3) why.push('鏡頭看的點是 (' + r.cam.x.toFixed(2) + ',' + r.cam.y.toFixed(2) + ')，不是小屋中間 (19,5)');
            if (!(r.hero.y < 8)) why.push('隊員沒有走進門裡（' + JSON.stringify(r.hero) + '）');
            if (!r.firstShown) why.push('打開途中沒量到第一幀');
            else for (const id of ids()) { const x = r.firstShown.drawn[id]; if (!x || !x.shadow || !(x.board || x.model)) why.push('打開的第一幀（k ' + r.firstShown.k.toFixed(3) + '）' + id + ' 還沒出來：' + JSON.stringify(x)); }
            if (!r.mid) why.push('打開途中沒量到 draw call');
            else if (r.mid.on - r.mid.off > 3) why.push('打開途中 draw call 多 ' + (r.mid.on - r.mid.off) + '（最多 3）');
            if (r.calls.on - r.calls.off !== 2) why.push('打開之後 draw call 多 ' + (r.calls.on - r.calls.off) + '（要跟合上一樣 2）');
            for (const id of ids()) { const x = r.drawn[id]; if (!x || !x.shadow || !(x.board || x.model)) why.push('打開之後 ' + id + ' 沒畫：' + JSON.stringify(x)); }
            const pos = await G('(' + GQ(ids()) + ').map(id => { const M = new g.world.THREE.Matrix4(); g.world.parts.items.matrixOf(id, M); const e = M.elements; ' +
                'const p = g.center(id); return [id, e[12], e[14], p ? g.world.pick(p, ["item"]) : null, (g.indoor.find(x => x.id === id) || {}).c, (g.indoor.find(x => x.id === id) || {}).r]; })');
            for (const q of pos) {
                const want = inside[q[0]];
                if (Math.abs(q[1] - (want.c + 0.5)) > 0.3 || Math.abs(q[2] - (want.r + 0.55)) > 0.3) why.push(q[0] + ' 畫在 (' + q[1].toFixed(2) + ',' + q[2].toFixed(2) + ')，不是 (' + want.c + ',' + want.r + ') 那一格');
                if (q[3] !== q[0]) why.push('打開之後點 ' + q[0] + ' 的中心 pick 拿到 ' + JSON.stringify(q[3]));
            }
            const lit = await haloN();
            if (lit !== halo0 + 1) why.push('打開之後光暈 ' + lit + '（要 ' + (halo0 + 1) + '：室內那盞亮著的燈要算進去）');
            if (await G('g.world.pick(g.center("hero")) !== "hero"')) why.push('屋裡點隊員 pick 不是 hero');
            if (SHOTS) await shotOf('hut-裡面');
            if (why.length) return why.join('；');
        });
        // S4 改過：原本是「按『佈置』被擋下（鏡頭不動）、背包拿出來被擋下」（S3 還不能在屋裡佈置）；S4 起屋裡可以佈置，
        // 改成「按『佈置』換成佈置（沒被擋）、背包拿出來放進小屋的空格（再收回去）」，其他照舊
        await step('hut', 'S3 屋裡：只點得到室內的擺設、門、隊員；靠近門的字牌是「出去」；按「佈置」可以佈置（S4）、背包拿出來放進小屋；world 的室內佈置鏡頭不能拖', async () => {
            if (await G('g.area') !== 'hut') await G('(g.enterHut(), g.simulate(0.8), true)');
            const r = await G(`(() => {
                const w = g.world, seen = {};
                const W = innerWidth, H = innerHeight;
                for (let y = 10; y < H; y += 24) for (let x = 10; x < W; x += 24) { const id = w.pick({ x, y }); if (id) seen[id] = (seen[id] || 0) + 1; }
                g.placeHero(18.5, 7.4); g.simulate(0.1);
                const nearDoor = g.near;
                const before = g.hutWalk.refused, cam = g.camera;
                g.decorate(true);
                const mode = g.mode, refused = g.hutWalk.refused - before;
                const bag = g.bag[0], took = bag ? g.takeOut(bag) : null;
                const tookAt = took ? { cell: g.cellOf(bag), where: __g34.Save.where(bag), indoor: g.indoor.some(t => t.id === bag) } : null;
                if (took) g.stow(bag);
                w.setCameraMode('decorate'); g.simulate(0.6);
                const decorCam = { mode: w.cameraMode, pan: w.panStart({ x: W / 2, y: H / 2 }), target: w.cameraTarget };
                w.edgeScroll(1, 1, 0.5);
                const afterEdge = w.cameraTarget;
                g.decorate(false);
                w.setCameraMode('walk'); g.simulate(0.6);
                return { seen, nearDoor, mode, refused, took, tookAt, bagLeft: bag ? g.bag.indexOf(bag) >= 0 : null, decorCam, afterEdge, area: g.area, camMode: w.cameraMode, cam };
            })()`);
            note(JSON.stringify(r));
            const why = [], allowed = ids().concat(['door', 'hero']);
            for (const id of Object.keys(r.seen)) if (allowed.indexOf(id) < 0) why.push('屋裡 pick 拿到 ' + id + '（' + r.seen[id] + ' 點）');
            if (!r.seen.door) why.push('整個畫面都點不到門');
            if (r.nearDoor !== 'door') why.push('站在門裡面，near 是 ' + JSON.stringify(r.nearDoor) + '（要 door）');
            if (r.mode !== 'decorate' || r.refused !== 0) why.push('屋裡按佈置（S4 起可以）：mode ' + r.mode + '、被擋 ' + r.refused + ' 次');
            if (r.took === null) why.push('背包是空的，沒測到屋裡從背包拿出來');
            else if (!r.took || !r.tookAt || r.tookAt.where !== 'hut' || !r.tookAt.indoor || !r.tookAt.cell || r.tookAt.cell.c < 16 || r.tookAt.cell.c > 21 || r.tookAt.cell.r < 2 || r.tookAt.cell.r > 7) why.push('屋裡從背包拿出來沒放進小屋：' + JSON.stringify({ took: r.took, at: r.tookAt }));
            else if (!r.bagLeft) why.push('拿出來再收回去之後不在背包裡');
            if (r.decorCam.mode !== 'decorate') why.push('world.setCameraMode(decorate) 在屋裡沒換過去');
            if (r.decorCam.pan) why.push('屋裡的佈置鏡頭 panStart 回 true（不能拖）');
            if (Math.hypot(r.afterEdge.x - r.decorCam.target.x, r.afterEdge.y - r.decorCam.target.y) > 1e-6) why.push('屋裡 edgeScroll 移動了鏡頭');
            if (Math.hypot(r.decorCam.target.x - 19, r.decorCam.target.y - 5) > 0.3) why.push('屋裡的佈置鏡頭看 (' + r.decorCam.target.x.toFixed(2) + ',' + r.decorCam.target.y.toFixed(2) + ')');
            if (r.area !== 'hut' || r.camMode !== 'walk') why.push('做完 area ' + r.area + '、鏡頭 ' + r.camMode);
            if (why.length) return why.join('；');
        });
        await step('hut', 'S3 屋裡走路：每一格空的都走得到、不踩到擺設、出不了牆（四面推搖桿）', async () => {
            if (await G('g.area') !== 'hut') await G('(g.enterHut(), g.simulate(0.8), true)');
            const r = await run(`(async () => {
                const g = __g34.screens.camp.game;
                const hp = await import('/src/modules/grade34/hutplan.js'), C = hp.HUT.cells;
                const items = {}; for (const t of g.indoor) items[t.c + ',' + t.r] = t.id;
                const inHut = (c, r) => (c >= C[0] && r >= C[1] && c < C[0] + C[2] && r < C[1] + C[3]) || (c === hp.HUT.out[0] && r === hp.HUT.out[1]);
                const bad = [], miss = [];
                let cells = 0;
                const watch = () => { const c = Math.floor(g.hero.x), r = Math.floor(g.hero.y); if (!inHut(c, r)) bad.push('走出小屋到 (' + c + ',' + r + ')'); if (items[c + ',' + r]) bad.push('踩到 ' + items[c + ',' + r]); return false; };
                for (let r = C[1]; r < C[1] + C[3]; r++) for (let c = C[0]; c < C[0] + C[2]; c++) {
                    if (items[c + ',' + r]) continue;
                    cells++;
                    g.tapCell(c, r);
                    g.simulate(8, t => { watch(); return t > 0.1 && !g.hero.walking && !g.hero.path; });
                    if (Math.hypot(g.hero.x - c - 0.5, g.hero.y - r - 0.5) > 0.35 || g.area !== 'hut') miss.push(c + ',' + r + (g.area !== 'hut' ? '（出去了）' : ''));
                }
                const push = (x, y, sx, sy) => { g.placeHero(x, y); g.steer(sx, sy); g.simulate(1.2, watch); g.steer(0, 0); return { x: g.hero.x, y: g.hero.y, area: g.area }; };
                const walls = { left: push(16.5, 4.5, -1, 0), right: push(21.5, 4.5, 1, 0), back: push(19.5, 2.5, 0, 1), front: push(16.5, 7.5, 0, -1) };
                return { cells, miss, bad: bad.slice(0, 6), walls };
            })()`);
            note('空格 ' + r.cells + '；牆 ' + JSON.stringify(r.walls));
            const why = [];
            if (r.cells < 30) why.push('室內空格只有 ' + r.cells);
            if (r.miss.length) why.push('走不到：' + r.miss.join(' '));
            if (r.bad.length) why.push(r.bad.join('；'));
            if (!(r.walls.left.x >= 16.15)) why.push('往左推出了牆：x ' + r.walls.left.x.toFixed(2));
            if (!(r.walls.right.x <= 21.85)) why.push('往右推出了牆：x ' + r.walls.right.x.toFixed(2));
            if (!(r.walls.back.y >= 2.15)) why.push('往後推出了牆：y ' + r.walls.back.y.toFixed(2));
            if (!(r.walls.front.y <= 7.85) || r.walls.front.area !== 'hut') why.push('在 (16,7) 往前推出了前牆：y ' + r.walls.front.y.toFixed(2) + '、area ' + r.walls.front.area);
            if (why.length) return why.join('；');
        });
        await step('hut', 'S3 屋裡用手指點屋外的地面：先走出去（area 變 yard），再走到那一點', async () => {
            if (await G('g.area') !== 'hut') await G('(g.enterHut(), g.simulate(0.8), true)');
            await G('(g.placeHero(19.5, 4.5), g.simulate(0.2), true)');
            const target = await run(`(async () => {
                const g = __g34.screens.camp.game, cg = await import('/src/modules/grade34/campgrid.js');
                const occ = {}; for (const t of g.items) occ[t.c + ',' + t.r] = t.id;
                for (const [c, r] of [[21, 9], [20, 9], [16, 9], [15, 9], [22, 8], [21, 8], [15, 8], [14, 8], [22, 6], [14, 5], [22, 4], [15, 4]]) {
                    if (cg.isBlocked(g.map, c, r, occ)) continue;
                    const p = g.world.screenOfPoint(c + 0.5, r + 0.5, 0);
                    if (!p || p.x < 40 || p.y < 40 || p.x > innerWidth - 40 || p.y > innerHeight - 40) continue;
                    if (g.world.pick(p)) continue;
                    return { c, r, p };
                }
                return null;
            })()`);
            if (!target) return '屋外找不到一格看得到、點下去是地面的格子';
            await finger.tap(target.p);
            await sleep(60);
            const r = await G(`(() => {
                let exitAt = -1, wantOut = g.hutWalk.wantOut;
                const T = g.simulate(10, t => { if (exitAt < 0 && g.area === 'yard') exitAt = t; return exitAt >= 0 && !g.hero.walking && !g.hero.path; });
                return { exitAt, T, wantOut, hero: { x: g.hero.x, y: g.hero.y }, area: g.area, open: g.world.hut.open };
            })()`);
            note('點 (' + target.c + ',' + target.r + ')：' + JSON.stringify(r));
            const why = [];
            if (r.exitAt < 0) why.push('一直沒有出去');
            if (Math.hypot(r.hero.x - target.c - 0.5, r.hero.y - target.r - 0.5) > 0.35) why.push('出去之後沒有走到 (' + target.c + ',' + target.r + ')，停在 ' + JSON.stringify(r.hero));
            if (r.area !== 'yard') why.push('最後 area 是 ' + r.area);
            if (r.open !== 0) why.push('出來之後小屋沒有合上（open ' + r.open + '）');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S3 走到門外那一格就出來；站在門外推搖桿往上就進去；往右推、往右上斜推不會進去', async () => {
            await G('(g.area === "hut" || g.enterHut(), g.placeHero(18.5, 7.5), g.simulate(0.8), true)');
            const r = await G(`(() => {
                g.steer(0, -1);
                let exitAt = -1;
                g.simulate(2, t => { if (exitAt < 0 && g.area === 'yard') exitAt = t; return exitAt >= 0 && t > exitAt + 0.1; });
                g.steer(0, 0); g.simulate(0.5);
                const outPos = { x: g.hero.x, y: g.hero.y, area: g.area };
                const side = {};
                for (const [n, sx, sy] of [['右', 1, 0], ['右上', 0.8, 0.6], ['左', -1, 0]]) {
                    g.placeHero(18.5, 8.5); g.steer(sx, sy);
                    let entered = false; g.simulate(0.5, () => { if (g.area === 'hut') entered = true; return entered; });
                    g.steer(0, 0); side[n] = entered;
                    if (entered) { g.exitHut(); g.simulate(0.6); }
                }
                g.placeHero(18.5, 8.6); g.steer(0, 1);
                let inAt = -1; g.simulate(1, t => { if (inAt < 0 && g.area === 'hut') inAt = t; return inAt >= 0 && t > inAt + 0.4; });
                g.steer(0, 0);
                return { exitAt, outPos, side, inAt, hero: { x: g.hero.x, y: g.hero.y }, area: g.area };
            })()`);
            note(JSON.stringify(r));
            const why = [];
            if (r.exitAt < 0) why.push('從門格往下走，一直沒有出來');
            if (r.outPos.area !== 'yard') why.push('出來之後 area 是 ' + r.outPos.area);
            for (const n of Object.keys(r.side)) if (r.side[n]) why.push('門外往' + n + '推就進去了');
            if (r.inAt < 0) why.push('站在門外推搖桿往上沒有進去');
            else if (!(r.hero.y < 8)) why.push('推搖桿往上進去之後沒有走進門裡（' + JSON.stringify(r.hero) + '）');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S3 主路：從 (16,8) 走到 (21,8)、反過來、推搖桿沿著路走，area 一直是 yard', async () => {
            await out();
            const r = await G(`(() => {
                const hits = [];
                const watch = n => () => { if (g.area !== 'yard') hits.push(n + ' (' + g.hero.x.toFixed(2) + ',' + g.hero.y.toFixed(2) + ')'); return false; };
                g.placeHero(16.5, 8.5); g.tapCell(21, 8); g.simulate(4, watch('16→21'));
                const end = { x: g.hero.x, y: g.hero.y };
                g.tapCell(16, 8); g.simulate(4, watch('21→16'));
                g.placeHero(15.5, 8.5); g.steer(1, 0); g.simulate(2, watch('搖桿往右')); g.steer(0, 0);
                g.placeHero(21.5, 8.5); g.steer(-1, -0.2); g.simulate(2, watch('搖桿往左下')); g.steer(0, 0);
                return { hits: hits.slice(0, 4), end };
            })()`);
            if (Math.hypot(r.end.x - 21.5, r.end.y - 8.5) > 0.35) return '從 (16,8) 沒走到 (21,8)：' + JSON.stringify(r.end);
            if (r.hits.length) return '經過門口就進去了：' + r.hits.join('；');
        });
        // 2026-12-28 進出小屋的四個修正（獨立檢查找到的）：進出途中打斷、搖桿往下出來、斜推不誤進、屋裡的地圖不多開格子
        await step('hut', '進出途中打斷 40 次（進門途中點門、出門途中點回去、連點；每 0.05 秒一個時間點）：每次停下來都站在當下地圖能走的格子、area／world.area／屋頂一致、problems 空', async () => {
            await out();
            const r = await G(`(() => {
                const fail = [], seen = {};
                const nudge = phase => { if (g.area === 'hut') { if (phase === 'in') g.tapThing('door'); else g.tapCell(19, 4); } else g.tapThing('hut'); };
                for (let i = 0; i < 40; i++) {
                    const phase = i < 20 ? 'in' : 'out', t0 = (i % 20 + 1) * 0.05;
                    if (phase === 'in') {
                        if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                        g.placeHero(18.5, 9.5 + (i % 2)); g.tapThing('hut');
                    } else {
                        if (g.area !== 'hut') { g.enterHut(); g.simulate(0.6); }
                        g.placeHero(18.5, 5.5 + (i % 2)); g.simulate(0.05); g.tapThing('door');
                    }
                    g.simulate(t0);
                    const at = g.area + ' (' + g.hero.x.toFixed(2) + ',' + g.hero.y.toFixed(2) + ')';
                    seen[at.split(' ')[0]] = (seen[at.split(' ')[0]] || 0) + 1;
                    nudge(phase);
                    if (i % 3 === 0) { g.simulate(0.05); nudge(phase); }      // 連點
                    g.simulate(8, () => !g.hero.walking && !g.hero.path && g.world.hut.k === g.world.hut.want);
                    const p = g.layout().problems, want = g.area === 'hut' ? 1 : 0;
                    const bad = [];
                    if (p.length) bad.push(p.join('、'));
                    if (g.world.area !== g.area) bad.push('world.area ' + g.world.area + '、game.area ' + g.area);
                    if (g.world.hut.want !== want || g.world.hut.k !== want) bad.push('屋頂 want ' + g.world.hut.want + '、k ' + g.world.hut.k.toFixed(2));
                    if (g.hero.walking || g.hero.path) bad.push('還在走');
                    if (bad.length) fail.push(i + '（' + phase + '、' + t0.toFixed(2) + ' 秒時在 ' + at + '）→ ' + g.area + ' (' + g.hero.x.toFixed(2) + ',' + g.hero.y.toFixed(2) + ')：' + bad.join('；'));
                }
                if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                return { fail: fail.slice(0, 5), n: fail.length, seen };
            })()`);
            note('打斷那一刻在哪一邊：' + JSON.stringify(r.seen));
            if (!(r.seen.hut > 0 && r.seen.yard > 0)) return '打斷的時間點只落在一邊（' + JSON.stringify(r.seen) + '），量不到換邊那一刻';
            if (r.n) return r.n + ' 次不一致：' + r.fail.join('；');
        });
        await step('hut', '搖桿往上推進門、馬上往下推＝出來（area yard、站在門外那一格以下）；往上推進門之後繼續推不會被彈出來；點小屋進門途中往下推也出來（兩種 dt）', async () => {
            await out();
            const r = await G(`(() => {
                const res = {};
                for (const dt of [1 / 60, 1 / 20]) {
                    const k = dt < 0.03 ? '60' : '20';
                    if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                    g.placeHero(18.5, 9.5); g.steer(0, 1);
                    let inAt = -1; g.simulate(2, t => { if (g.area === 'hut') inAt = t; return inAt >= 0; }, dt);
                    const atIn = { x: g.hero.x, y: g.hero.y };
                    g.steer(0, -1); g.simulate(1.5, null, dt); g.steer(0, 0); g.simulate(0.4, null, dt);
                    res['down' + k] = { inAt, atIn, area: g.area, wArea: g.world.area, y: g.hero.y, want: g.world.hut.want };
                    if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                    g.placeHero(18.5, 9.5); g.steer(0, 1);
                    let bounced = false, inAt2 = -1;
                    g.simulate(2.5, t => { if (g.area === 'hut' && inAt2 < 0) inAt2 = t; if (inAt2 >= 0 && g.area !== 'hut') bounced = true; return false; }, dt);
                    g.steer(0, 0); g.simulate(0.2, null, dt);
                    res['keep' + k] = { inAt2, bounced, area: g.area, y: g.hero.y };
                    if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                    g.placeHero(18.5, 9.5); g.tapThing('hut');
                    g.simulate(4, () => g.area === 'hut', dt);
                    g.steer(0, -1); g.simulate(1.2, null, dt); g.steer(0, 0); g.simulate(0.4, null, dt);
                    res['tap' + k] = { area: g.area, y: g.hero.y, problems: g.layout().problems };
                }
                if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                return res;
            })()`);
            note(JSON.stringify(r));
            const why = [];
            for (const k of ['60', '20']) {
                const d = r['down' + k], e = r['keep' + k], t = r['tap' + k];
                if (d.inAt < 0) why.push('dt 1/' + k + '：推搖桿往上沒進去');
                else if (d.area !== 'yard' || d.wArea !== 'yard' || d.want !== 0 || !(d.y > 8.5)) why.push('dt 1/' + k + '：進門之後往下推沒出來（' + JSON.stringify(d) + '）');
                if (e.inAt2 < 0 || e.bounced || e.area !== 'hut' || !(e.y < 8)) why.push('dt 1/' + k + '：往上推進門之後繼續推被彈出來或沒走進去（' + JSON.stringify(e) + '）');
                if (t.area !== 'yard' || !(t.y > 8.5) || t.problems.length) why.push('dt 1/' + k + '：點小屋進門途中往下推沒出來（' + JSON.stringify(t) + '）');
            }
            if (why.length) return why.join('；');
        });
        await step('hut', '搖桿斜推沿主路經過門口不會進去（每 5°：離水平 5°～70°、往左往右、從四個起點、dt 1/60 和 1/20，含 steer(0.6, 0.8)）；正上推會進去', async () => {
            await out();
            const r = await G(`(() => {
                const hits = [], ups = {};
                let runs = 0, passed = 0;
                const starts = [[15.5, 1], [16.5, 1], [21.5, -1], [20.5, -1]];
                for (const dt of [1 / 60, 1 / 20]) {
                    for (const [sx, dir] of starts) for (let deg = 5; deg <= 70; deg += 5) {
                        const a = deg * Math.PI / 180;
                        if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                        g.placeHero(sx, 8.5); g.steer(dir * Math.cos(a), Math.sin(a));
                        let hit = null, crossed = false;
                        g.simulate(3, () => { if (Math.abs(g.hero.x - 18.5) < 0.17 && Math.floor(g.hero.y) === 8) crossed = true; if (g.area === 'hut') hit = '(' + g.hero.x.toFixed(2) + ',' + g.hero.y.toFixed(2) + ')'; return !!hit; }, dt);
                        g.steer(0, 0); runs++; if (crossed) passed++;
                        if (hit) hits.push('從 ' + sx + ' 往' + (dir > 0 ? '右' : '左') + '上 ' + deg + '°、dt 1/' + Math.round(1 / dt) + ' 在 ' + hit + ' 進去了');
                    }
                    if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                    g.placeHero(15.5, 8.5); g.steer(0.6, 0.8);
                    let hit = false; g.simulate(3, () => (hit = g.area === 'hut'), dt); g.steer(0, 0); runs++;
                    if (hit) hits.push('steer(0.6, 0.8) 從 (15.5,8.5)、dt 1/' + Math.round(1 / dt) + ' 進去了');
                    for (const y0 of [8.5, 9.5]) {
                        if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                        g.placeHero(18.5, y0); g.steer(0, 1);
                        let at = -1; g.simulate(2, t => { if (g.area === 'hut') at = t; return at >= 0; }, dt); g.steer(0, 0);
                        ups[y0 + '@' + Math.round(1 / dt)] = at;
                    }
                }
                if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                return { hits: hits.slice(0, 6), n: hits.length, runs, passed, ups };
            })()`);
            note('斜推 ' + r.runs + ' 種、其中 ' + r.passed + ' 種真的滑過門口中間；正上推幾秒進去：' + JSON.stringify(r.ups));
            const why = [];
            if (r.n) why.push(r.n + ' 種斜推進去了：' + r.hits.join('；'));
            if (r.passed < 20) why.push('真的滑過門口中間的只有 ' + r.passed + ' 種，這一步量不到');
            for (const k of Object.keys(r.ups)) if (!(r.ups[k] >= 0 && r.ups[k] <= 1.2)) why.push('從 y ' + k + ' 正上推 ' + (r.ups[k] < 0 ? '沒有進去' : r.ups[k].toFixed(2) + ' 秒才進去'));
            if (why.length) return why.join('；');
        });
        // 2026-12-28 門口吸附：站在門外那一格但偏左右，正上推要自己滑到門的中線再進門；斜推沿主路照樣不能誤進（每 2.5° 再掃一次）
        await step('hut', '搖桿斜推沿主路經過門口不會進去（每 2.5°：離水平 5°～70°、往左往右、從四個起點、dt 1/60 和 1/20）', async () => {
            await out();
            const r = await G(`(() => {
                const hits = [];
                let runs = 0, passed = 0;
                const starts = [[15.5, 1], [16.5, 1], [21.5, -1], [20.5, -1]];
                for (const dt of [1 / 60, 1 / 20]) for (const [sx, dir] of starts) for (let deg = 5; deg <= 70 + 1e-9; deg += 2.5) {
                    const a = deg * Math.PI / 180;
                    if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                    g.placeHero(sx, 8.5); g.steer(dir * Math.cos(a), Math.sin(a));
                    let hit = null, crossed = false;
                    g.simulate(3, () => { if (Math.abs(g.hero.x - 18.5) < 0.17 && Math.floor(g.hero.y) === 8) crossed = true; if (g.area === 'hut') hit = '(' + g.hero.x.toFixed(2) + ',' + g.hero.y.toFixed(2) + ')'; return !!hit; }, dt);
                    g.steer(0, 0); runs++; if (crossed) passed++;
                    if (hit) hits.push('從 ' + sx + ' 往' + (dir > 0 ? '右' : '左') + '上 ' + deg + '°、dt 1/' + Math.round(1 / dt) + ' 在 ' + hit + ' 進去了');
                }
                if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                return { hits: hits.slice(0, 6), n: hits.length, runs, passed };
            })()`);
            say('      斜推 ' + r.runs + ' 種、其中 ' + r.passed + ' 種真的滑過門口中間、進去了 ' + r.n + ' 種');
            const why = [];
            if (r.n) why.push(r.n + ' 種斜推進去了：' + r.hits.join('；'));
            if (r.passed < 40) why.push('真的滑過門口中間的只有 ' + r.passed + ' 種，這一步量不到');
            if (why.length) return why.join('；');
        });
        await step('hut', '門口吸附：站在門外那一格、x 從 18.05 到 18.95（每 0.05）、正上推：1 秒內都進去（dt 1/60 和 1/20）；偏左右的真的先滑到中線', async () => {
            await out();
            const r = await G(`(() => {
                const bad = [], slow = [];
                let worst = 0, slid = 0;
                for (const dt of [1 / 60, 1 / 20]) for (let i = 1; i <= 19; i++) {
                    const x0 = 18 + i * 0.05;
                    if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                    g.placeHero(x0, 8.5); g.simulate(0.05); g.steer(0, 1);
                    let at = -1, xIn = null;
                    g.simulate(1, t => { if (g.area === 'hut') { at = t; return true; } xIn = g.hero.x; return false; }, dt);
                    g.steer(0, 0);
                    if (at < 0) bad.push(x0.toFixed(2) + '@1/' + Math.round(1 / dt) + '（停在 x ' + (xIn === null ? '-' : xIn.toFixed(2)) + '）');
                    else { if (at > worst) worst = at; if (Math.abs(x0 - 18.5) > 1 / 6) slid++; }
                }
                if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                return { bad, worst, slid };
            })()`);
            say('      38 種都試了：最慢 ' + r.worst.toFixed(2) + ' 秒進去｜偏到中間三分之一外面、滑過去才進去的 ' + r.slid + ' 種｜沒進去的：' + (r.bad.join('、') || '沒有'));
            if (r.bad.length) return '正上推 1 秒內沒進去：' + r.bad.join('、');
            if (r.slid < 20) return '偏左右滑過去才進去的只有 ' + r.slid + ' 種（這一步量不到吸附）';
        });
        await step('hut', '屋裡的地圖：能走的格子剛好是室內 36 格＋門外那一格（門外左右 (17,8)、(19,8) 和其他屋外的格子都走不到）；屋裡找不到去 (17,8)、(19,8) 的路；站在門外那一格往左右推過不去', async () => {
            await out();
            const r = await run(`(async () => {
                const g = __g34.screens.camp.game;
                const hp = await import('/src/modules/grade34/hutplan.js'), cg = await import('/src/modules/grade34/campgrid.js'), C = hp.HUT.cells;
                const inside = (c, r) => (c >= C[0] && r >= C[1] && c < C[0] + C[2] && r < C[1] + C[3]) || (c === hp.HUT.out[0] && r === hp.HUT.out[1]);
                g.placeHero(18.5, 8.6); g.steer(0, 1);
                let ok = false; g.simulate(2, () => (ok = g.area === 'hut'));
                g.steer(0, 0);
                if (!ok) return { err: '推搖桿進不去' };
                const m = g.curMap, extra = [], missing = [];
                for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
                    const walk = !cg.isBlocked(m, c, r, {});
                    if (walk && !inside(c, r)) extra.push(c + ',' + r);
                    if (!walk && inside(c, r)) missing.push(c + ',' + r);
                }
                const paths = {};
                for (const [c, r] of [[17, 8], [19, 8], [18, 9]]) paths[c + ',' + r] = !!cg.findPath(m, {}, { x: 18.5, y: 7.5 }, { c, r });
                const side = {};
                for (const [n, sx] of [['左', -1], ['右', 1]]) {
                    g.placeHero(18.5, 8.5); g.steer(sx, 0);
                    let out = null; g.simulate(1, () => { const c = Math.floor(g.hero.x), r = Math.floor(g.hero.y); if (g.area === 'hut' && !inside(c, r)) out = c + ',' + r; return !!out; });
                    g.steer(0, 0); side[n] = { out, area: g.area, x: g.hero.x };
                }
                if (g.area === 'hut') { g.exitHut(); g.simulate(0.6); }
                return { extra: extra.slice(0, 8), nExtra: extra.length, missing, paths, side, area: g.area };
            })()`);
            note(JSON.stringify(r));
            if (r.err) return r.err;
            const why = [];
            if (r.nExtra) why.push('屋裡的地圖多開了 ' + r.nExtra + ' 格：' + r.extra.join(' '));
            if (r.missing.length) why.push('室內走不到：' + r.missing.join(' '));
            for (const k of Object.keys(r.paths)) if (r.paths[k]) why.push('屋裡找得到去 (' + k + ') 的路');
            for (const n of Object.keys(r.side)) if (r.side[n].out) why.push('屋裡站在門外那一格往' + n + '推走到了 (' + r.side[n].out + ')');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S3 進出 20 次（點小屋進去、點門出來），每次都進得去出得來、errors 空', async () => {
            await out();
            const r = await G(`(() => {
                const fail = [];
                for (let i = 0; i < 20; i++) {
                    g.placeHero(12.5 + (i % 4), 8.5);
                    g.tapThing('hut');
                    let ok = false; g.simulate(8, () => (ok = g.area === 'hut' && g.world.hut.open >= 0.999 && !g.world.hut.lid.visible && !g.hero.walking));
                    if (!ok) { fail.push(i + ' 進不去（area ' + g.area + '）'); break; }
                    g.tapThing('door');
                    ok = false; g.simulate(8, () => (ok = g.area === 'yard' && g.world.hut.open === 0 && !g.hero.walking));
                    if (!ok) { fail.push(i + ' 出不來（area ' + g.area + '）'); break; }
                }
                return { fail, enters: g.hutWalk.enters, exits: g.hutWalk.exits, drawn: __c.hutDrawn() };
            })()`);
            note('進 ' + r.enters + ' 次、出 ' + r.exits + ' 次');
            if (r.fail.length) return r.fail.join('；');
            for (const id of ids()) { const x = r.drawn[id]; if (!x || x.board || x.shadow || x.model) return '出來之後 ' + id + ' 又畫著：' + JSON.stringify(x); }
        });
        await step('hut', 'S3 在屋裡離開營地再回來＝在屋外、小屋合上；失焦、同步 refresh 不卡住', async () => {
            await G('(g.enterHut(), g.simulate(0.8), true)');
            await run('window.dispatchEvent(new Event("blur")); true');
            await sleep(100);
            const a = await G('({ area: g.area, open: g.world.hut.open })');
            await run('__g34.screens.camp.refresh(); true');
            await sleep(200);
            const b = await G('({ area: g.area, open: g.world.hut.open, drawn: __c.hutDrawn(), indoor: g.indoor.length })');
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            await sleep(1200);
            const c = await G('({ area: g.area, wArea: g.world.area, open: g.world.hut.open, lid: g.world.hut.lid.visible, hero: { x: g.hero.x, y: g.hero.y }, cam: g.camera, drawn: __c.hutDrawn() })');
            note(JSON.stringify({ a, b: { area: b.area, open: b.open, indoor: b.indoor }, c: { area: c.area, open: c.open, hero: c.hero } }));
            const why = [];
            if (a.area !== 'hut') why.push('失焦之後 area 變成 ' + a.area);
            if (b.area !== 'hut' || b.open < 0.999) why.push('refresh 之後 area ' + b.area + '、open ' + b.open);
            for (const id of ids()) { const x = b.drawn[id]; if (!x || !x.shadow) why.push('refresh 之後屋裡的 ' + id + ' 不見了'); }
            if (c.area !== 'yard' || c.wArea !== 'yard') why.push('回到營地 area ' + c.area + '／' + c.wArea);
            if (c.open !== 0 || !c.lid) why.push('回到營地小屋沒合上（open ' + c.open + '、lid ' + c.lid + '）');
            if (Math.hypot(c.hero.x - 11.5, c.hero.y - 8.5) > 0.3) why.push('回到營地隊員不在家門口：' + JSON.stringify(c.hero));
            for (const id of ids()) { const x = c.drawn[id]; if (!x || x.board || x.shadow || x.model) why.push('回到營地 ' + id + ' 畫著：' + JSON.stringify(x)); }
            if (why.length) return why.join('；');
        });
    }

    /**
     * 營地小屋與種花 S4、S5（段名 hut，只在 3d、gl1 兩輪）：屋裡佈置（拿出來、拖、擋下、收、跨門、上限 24 件和總共 80 件、離開再回來）、
     * 牆和地板（五款各畫得不一樣、draw call／貼圖／shader 不變、存檔、重開還在、認不得的畫成預設、面板點得到），
     * 還有小事 C（小屋淡掉時真的透明、三角形沿 z 每 ≤0.5 切一段）。最後 seed(true) 重開一次，後面的 hutSteps 從乾淨的存檔開始。
     */
    async function hutDecorSteps() {
        if (!is3d()) return;
        const Q = s => JSON.stringify(s);
        const inHut = async () => { await G('(g.area === "hut" || g.enterHut(), g.simulate(0.8), true)'); };
        const outHut = async () => { await G('(g.area !== "hut" || g.exitHut(), g.simulate(0.8), true)'); };
        const reopen = async () => { await run('__g34.nav.show("hub"); __g34.nav.show("camp")'); await sleep(1500); };
        const scr = (c, r) => G('g.world.screenOfPoint(' + (c + 0.5) + ',' + (r + 0.5) + ', 0)');
        let took = [];
        await step('hut', 'S4 屋裡按「佈置」→ 背包拿出來：放在小屋的空格、存成 { bag: 1, in: hut, u, v }、game.indoor 有它、被選起來', async () => {
            await outHut();
            took = await G(`(() => {
                g.decorate(false);
                for (let i = 0; g.bag.length < 3 && i < 10; i++) { const t = g.items.filter(x => x.id.indexOf('camp-') !== 0)[0]; if (!t) break; g.stow(t.id); }
                return g.bag.slice(0, 3);
            })()`);
            if (took.length < 3) return '背包湊不到 3 件（' + Q(took) + '）';
            await inHut();
            const r = await G(`(() => {
                g.decorate(true); g.simulate(0.6);
                const id = ${Q(took[0])}, ok = g.takeOut(id);
                return { mode: g.mode, ok, cell: g.cellOf(id), spot: __g34.Save.spot(id), where: __g34.Save.where(id), indoor: g.indoor.some(t => t.id === id), selected: g.selected, inBag: g.bag.indexOf(id) >= 0 };
            })()`);
            note(JSON.stringify(r));
            const why = [];
            if (r.mode !== 'decorate') why.push('屋裡按佈置之後 mode 是 ' + r.mode);
            if (!r.ok || r.inBag) why.push('takeOut 回 ' + r.ok + '、還在背包 ' + r.inBag);
            if (!r.cell || r.cell.c < 16 || r.cell.c > 21 || r.cell.r < 2 || r.cell.r > 7 || (r.cell.c === 18 && r.cell.r === 7)) why.push('放在 ' + Q(r.cell) + '（要在小屋裡、不是門格）');
            if (!r.spot || r.spot.bag !== 1 || r.spot.in !== 'hut' || typeof r.spot.u !== 'number' || typeof r.spot.v !== 'number' || r.where !== 'hut') why.push('存檔是 ' + Q(r.spot) + '、where ' + r.where);
            if (!r.indoor) why.push('game.indoor 沒有它');
            if (r.selected !== took[0]) why.push('拿出來之後選起來的是 ' + r.selected);
            if (why.length) return why.join('；');
        });
        await step('hut', '2026-12-29 營地音效：背包放出來（落地那一下）、搬到另一格各叫一次 place（清單有檔＝新的檔）；放不下的（回 ok:false）不叫', async () => {
            if (took.length < 2) return { skip: '上一步沒湊到背包的擺設' };
            await inHut();
            const r = await G(`(() => {
                g.decorate(true); g.simulate(1.5);
                const id = ${Q(took[1])}, n0 = g.campSfx.place;
                const ok = g.takeOut(id); g.simulate(1.5);
                const n1 = g.campSfx, cur = g.cellOf(id);
                let to = null;
                for (const [c, r] of [[20, 6], [17, 6], [19, 4], [16, 6], [21, 6], [20, 3], [17, 3]]) if ((!cur || c !== cur.c || r !== cur.r) && g.indoorWhy(c, r, id) === '') { to = [c, r]; break; }
                const m = to ? g.moveItem(id, to[0], to[1]) : null;
                const n2 = g.campSfx;
                const bad = g.moveItem(id, 0, 0), n3 = g.campSfx;
                return { n0, ok, n1, to, m, n2, bad, n3 };
            })()`);
            note(JSON.stringify(r));
            const why = [];
            if (!r.ok) why.push('takeOut 回 false');
            if (r.n1.place !== r.n0 + 1 || r.n1.last !== 'place' || r.n1.lastFallback) why.push('從背包放出來之後 campSfx ' + JSON.stringify(r.n1) + '（place 要從 ' + r.n0 + ' 變 ' + (r.n0 + 1) + '）');
            if (!r.to || !r.m || !r.m.ok) why.push('搬到別格失敗 ' + JSON.stringify({ to: r.to, m: r.m }));
            else if (r.n2.place !== r.n1.place + 1) why.push('搬到別格沒叫 place：' + r.n1.place + ' → ' + r.n2.place);
            if (r.bad && r.bad.ok === false && r.n3.place !== r.n2.place) why.push('放不下（' + JSON.stringify(r.bad) + '）還叫了 place');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S4 屋裡用手指拖到另一格：存檔跟著換；拖到門格、牆外、會把門圍死的格子：放回原位、存檔不變', async () => {
            if (!took.length) return { skip: '上一步沒拿出來' };
            await inHut();
            const id = took[0];
            const free = await run(`(async () => {
                const g = __g34.screens.camp.game, hp = await import('/src/modules/grade34/hutplan.js');
                const cur = g.cellOf(${Q(id)});
                for (const [c, r] of [[20, 6], [17, 6], [19, 4], [16, 6], [21, 6]]) if ((c !== cur.c || r !== cur.r) && g.indoorWhy(c, r, ${Q(id)}) === '') return { c, r };
                return null;
            })()`);
            if (!free) return '屋裡找不到一格空的可以拖過去';
            const drag = async (c, r) => {
                await G('(g.placeHero(21.5, 2.5), g.simulate(0.2), true)');        // 隊員站在門格會擋住門邊那幾格的擺設（按下去點到的是她）
                const from = await G('g.center(' + Q(id) + ')'), to = await scr(c, r);
                if (!from || !to) return null;
                await finger.drag(from, to, 14, 30);
                await sleep(200);
                await G('(g.simulate(0.6), true)');
                return G('({ cell: g.cellOf(' + Q(id) + '), spot: __g34.Save.spot(' + Q(id) + '), why: g.hutDecor.last, bubble: g.bubble && g.bubble.text })');
            };
            const why = [];
            const a = await drag(free.c, free.r);
            note('拖到 ' + Q(free) + '：' + Q(a));
            if (!a) return '拖之前拿不到螢幕上的位置';
            if (!a.cell || a.cell.c !== free.c || a.cell.r !== free.r) why.push('拖到 ' + Q(free) + '，停在 ' + Q(a.cell));
            const at = a.spot;
            for (const [n, c, r] of [['門格', 18, 7], ['牆外', 14, 4]]) {
                const b = await drag(c, r);
                note(n + '：' + Q(b));
                if (!b) { why.push(n + '：拿不到螢幕上的位置'); continue; }
                if (!b.cell || b.cell.c !== free.c || b.cell.r !== free.r) why.push('拖到' + n + ' (' + c + ',' + r + ')，停在 ' + Q(b.cell) + '（要放回 ' + Q(free) + '）');
                if (Q(b.spot) !== Q(at)) why.push('拖到' + n + '，存檔變了：' + Q(b.spot));
            }
            // 圍門：(17,7)、(19,7) 各放一件，再把它拖到門的正上方 (18,6)
            const setup = await G(`(() => {
                const a = ${Q(took[1])}, b = ${Q(took[2])};
                const o = [g.takeOut(a), g.moveItem(a, 17, 7), g.takeOut(b), g.moveItem(b, 19, 7)];
                return { o, a: g.cellOf(a), b: g.cellOf(b), why: g.indoorWhy(18, 6, ${Q(id)}) };
            })()`);
            note('圍門準備：' + Q(setup));
            if (!setup.a || setup.a.c !== 17 || setup.a.r !== 7 || !setup.b || setup.b.c !== 19 || setup.b.r !== 7) why.push('圍門的兩件沒放到 (17,7)、(19,7)：' + Q(setup));
            else {
                if (setup.why !== 'path') why.push('indoorWhy(18,6) 是 ' + Q(setup.why) + '（要 path）');
                const c = await drag(18, 6);
                note('拖到 (18,6)：' + Q(c));
                if (!c || !c.cell || c.cell.c !== free.c || c.cell.r !== free.r) why.push('拖到會圍住門的 (18,6)，停在 ' + Q(c && c.cell));
                const api = await G('g.moveItem(' + Q(id) + ', 18, 6)');
                if (api.ok) why.push('game.moveItem 到 (18,6) 沒被擋下');
            }
            if (SHOTS) await shotOf('S4-屋裡佈置');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S4 屋裡收進背包：存檔回背包、game.indoor 沒有它、3D 裡不畫', async () => {
            if (!took.length) return { skip: '沒有拿出來的' };
            await inHut();
            const r = await G(`(() => {
                const ids = ${Q(took)}, out = {};
                for (const id of ids) { if (g.cellOf(id)) g.stow(id); out[id] = { where: __g34.Save.where(id), indoor: g.indoor.some(t => t.id === id), bag: g.bag.indexOf(id) >= 0, has: g.world.hasItem(id) }; }
                return out;
            })()`);
            note(Q(r));
            const why = [];
            for (const id of Object.keys(r)) { const x = r[id]; if (x.where !== 'bag' || x.indoor || !x.bag || x.has) why.push(id + '：' + Q(x)); }
            if (why.length) return why.join('；');
        });
        await step('hut', 'S4 跨門：屋外的擺設拖到小屋上 → 搬進小屋（where＝hut），屋頂打開時那一件不被泡泡蓋住、合上後才說「放進小屋了」；屋裡的拖到門外 → 搬到外面（where＝ground），件數不變', async () => {
            await outHut();
            // 修正 3（2026-12-28）：挑畫面裡、按下去點得到的那一件（以前挑第一件，1024×768 上它偶爾在畫面外，拖不起來、後面一步跟著沒有第二件可挑）；都沒有才用第一件
            const pick = await G(`(() => { g.decorate(true); g.simulate(0.6); const l = g.items.filter(x => x.id.indexOf('camp-') !== 0);
                for (const t of l) { const p = g.center(t.id); if (p && p.x > innerWidth * 0.15 && p.x < innerWidth * 0.85 && p.y > innerHeight * 0.15 && p.y < innerHeight * 0.85 && g.pick(p.x, p.y) === t.id) return t.id; }
                return l[0] ? l[0].id : null; })()`);
            if (!pick) return '地上沒有可以搬的擺設';
            const n0 = await G('g.items.length + g.indoor.length + g.bag.length');
            const from = await G('g.center(' + Q(pick) + ')'), hut = await G('g.center("hut")');
            if (!from || !hut) return '拿不到螢幕上的位置（擺設 ' + Q(from) + '、小屋 ' + Q(hut) + '）';
            const peeks0 = await G('g.world.hut.peeks'), bounced0 = await G('g.hutDecor.bounced');
            await finger.drag(from, hut, 16, 30);
            // 2026-12-28：搬進去＝屋頂打開 1.2 秒、那一件在裡面彈一下再合上。（原本這裡 0.6 秒後就查「小屋合著、它不畫」，現在 0.6 秒時屋頂還開著，改成等合上再查）
            if (SHOTS) { await sleep(450); await shotOf('S4-搬進小屋-屋頂打開'); }
            // 2026-12-28：屋頂打開的那段時間，每 0.05 秒看那一件在螢幕上的位置有沒有被泡泡的框蓋住（各留 30 像素；泡泡的框照 bubbleAt 的錨點，
            // 大小是 campscreen3d 的 BUBBLE_W 0.6 × BUBBLE_H 0.22）。原本「『沙漏』放進小屋了。」一放手就冒出來，正好蓋住屋內
            const watch = sec => G(`(() => {
                const W = innerWidth, H = innerHeight, out = { open: 0, seen: 0, bubble: 0, hit: 0, ex: null };
                for (let i = 0, n = Math.round(${sec} / 0.05); i < n; i++) {
                    g.simulate(0.05);
                    if (!(g.world.hut.k > 0)) continue;
                    out.open++;
                    const p = g.center(${Q(pick)}), b = g.bubble;
                    if (p && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H) out.seen++; else continue;
                    if (!b) continue;
                    out.bubble++;
                    const at = g.bubbleAt, x0 = at.u * W, x1 = (at.u + 0.6) * W, y0 = (1 - at.v - 0.22) * H, y1 = (1 - at.v) * H;
                    if (p.x >= x0 - 30 && p.x <= x1 + 30 && p.y >= y0 - 30 && p.y <= y1 + 30) { out.hit++; if (!out.ex) out.ex = { p: [Math.round(p.x), Math.round(p.y)], box: [x0, y0, x1, y1].map(Math.round), text: b.text }; }
                }
                return out; })()`);
            const cover = await watch(SHOTS ? 0.3 : 0.6);
            const a = await G('({ where: __g34.Save.where(' + Q(pick) + '), indoor: g.indoor.find(t => t.id === ' + Q(pick) + ') || null, ground: g.items.some(t => t.id === ' + Q(pick) + '), drawn: __c.hutDrawn()[' + Q(pick) + '] || null, last: g.hutDecor.last, k: g.world.hut.k, peeks: g.world.hut.peeks, bounced: g.hutDecor.bounced, area: g.area })');
            const cover2 = await watch(1.2);
            for (const k of ['open', 'seen', 'bubble', 'hit']) cover[k] += cover2[k];
            if (!cover.ex) cover.ex = cover2.ex;
            const a2 = await G('({ drawn: __c.hutDrawn()[' + Q(pick) + '] || null, k: g.world.hut.k, shown: g.world.hut.shown, area: g.area, bubble: g.bubble && g.bubble.text })');
            note('屋外 → 小屋：' + Q(a) + '｜1.8 秒後 ' + Q(a2) + '｜屋頂開著 ' + cover.open + ' 次取樣、那一件在畫面裡 ' + cover.seen + '、有泡泡 ' + cover.bubble + '、被泡泡蓋住 ' + cover.hit);
            const why = [];
            if (!(cover.seen >= 10)) why.push('屋頂開著的時候那一件在畫面裡的取樣只有 ' + cover.seen + ' 次（開著 ' + cover.open + ' 次），量不到');
            if (cover.hit) why.push('屋頂開著的時候，那一件被泡泡的框蓋住 ' + cover.hit + ' 次（例：' + Q(cover.ex) + '）');
            if (!a2.bubble || a2.bubble.indexOf('放進小屋了') < 0) why.push('屋頂合上之後沒有說「放進小屋了」（泡泡 ' + Q(a2.bubble) + '）');
            if (a.where !== 'hut' || !a.indoor || a.ground) why.push('拖到小屋上之後 ' + Q(a));
            if (a.peeks !== peeks0 + 1 || !(a.k > 0) || !a.drawn || !(a.drawn.board || a.drawn.model) || a.area !== 'yard') why.push('搬進去之後 0.6 秒：屋頂沒打開給她看或它沒畫出來（peeks ' + peeks0 + ' → ' + a.peeks + '、k ' + a.k + '、drawn ' + Q(a.drawn) + '、area ' + a.area + '）');
            if (!(a.bounced > bounced0)) why.push('屋頂打開了，那一件沒有彈一下（bounced ' + bounced0 + ' → ' + a.bounced + '）');
            if (a2.k !== 0 || a2.shown || (a2.drawn && (a2.drawn.board || a2.drawn.model)) || a2.area !== 'yard') why.push('搬進去 1.8 秒後屋頂沒合上、或它還畫著：' + Q(a2));
            // 屋裡的拖到門外那一格
            await inHut();
            await G('(g.decorate(true), g.simulate(0.6), true)');
            await G('(g.placeHero(21.5, 2.5), g.simulate(0.2), true)');
            // 門外那一排：(18,8) 的中心在 16:9 的室內佈置鏡頭裡是畫面外，拿 (18.5, 8.12)（前牆外面一點點、畫面裡看得到的那一條）
            const f2 = await G('g.center(' + Q(pick) + ')'), to = await G('g.world.screenOfPoint(18.5, 8.12, 0)');
            if (to && (to.y > (await G('innerHeight')) - 3 || to.y < 3)) why.push('門外那一排在室內佈置的鏡頭裡看不到（y ' + Math.round(to.y) + '）');
            let b = null;
            const probe = await G('({ view: [innerWidth, innerHeight], to: ' + Q(to) + ', toCell: ' + (to ? 'g.cellAt(' + to.x + ',' + to.y + ')' : 'null') + ', fromPick: ' + (f2 ? 'g.pick(' + f2.x + ',' + f2.y + ')' : 'null') + ', doorCell: g.world.screenOfPoint(18.5, 7.5, 0) })');
            note('屋裡往門外拖之前：' + Q(probe));
            if (!f2 || !to) why.push('屋裡拿不到螢幕上的位置（擺設 ' + Q(f2) + '、門外 ' + Q(to) + '）');
            else {
                await finger.drag(f2, to, 16, 30);
                await sleep(200);
                b = await G('(g.simulate(0.6), { where: __g34.Save.where(' + Q(pick) + '), cell: g.cellOf(' + Q(pick) + '), ground: g.items.some(t => t.id === ' + Q(pick) + '), indoor: g.indoor.some(t => t.id === ' + Q(pick) + '), area: g.area, last: g.hutDecor.last })');
                note('小屋 → 門外：' + Q(b));
                if (b.where !== 'ground' || !b.ground || b.indoor) why.push('拖到門外之後 ' + Q(b));
                else if (b.cell.c >= 16 && b.cell.c <= 21 && b.cell.r >= 1 && b.cell.r <= 7) why.push('搬到外面，可是在小屋那一塊 ' + Q(b.cell));
            }
            const n1 = await G('g.items.length + g.indoor.length + g.bag.length');
            if (n1 !== n0) why.push('件數從 ' + n0 + ' 變成 ' + n1);
            const c = await G('({ crossed: g.hutDecor.crossed, refused: g.hutDecor.refused })');
            if (!(c.crossed >= 2)) why.push('hutDecor.crossed 是 ' + c.crossed);
            if (why.length) return why.join('；');
        });
        // 2026-12-28：跨門只認手指下面的地面是小屋自己的 36 格。小屋旁邊（屋頂後面、牆邊）被屋子蓋住的格子照一般規則，不會被吸進去
        await step('hut', 'S4 拖到小屋旁邊被屋子蓋住的格子：空的就放在那一格（where ground）；放不下就退回原位、說為什麼，不會被吸進小屋', async () => {
            await outHut();
            // 拖的那一件挑畫面中間、按下去點得到的；另一件拿來佔住小屋旁邊的一格（＝放不下的那一格）
            const two = await G(`(() => { g.decorate(true); g.simulate(0.8);
                const all = g.items.filter(x => x.id.indexOf('camp-') !== 0);
                for (const t of all) { const p = g.center(t.id);
                    if (p && p.x > innerWidth * 0.2 && p.x < innerWidth * 0.8 && p.y > innerHeight * 0.2 && p.y < innerHeight * 0.8 && g.pick(p.x, p.y) === t.id) { const o = all.filter(x => x.id !== t.id)[0]; return { pick: t.id, other: o ? o.id : null }; } }
                return null; })()`);
            if (!two || !two.other) return '地上找不到兩件可以搬的擺設（' + Q(two) + '）';
            const pick = two.pick;
            const cand = await run(`(async () => {
                const g = __g34.screens.camp.game, cg = await import('/src/modules/grade34/campgrid.js'), occ = {};
                for (const t of g.items) if (t.id !== ${Q(pick)} && t.id !== ${Q(two.other)}) occ[t.c + ',' + t.r] = t.id;
                const out = [];
                for (let r = 0; r <= 9; r++) for (let c = 13; c <= 24; c++) {
                    if (c >= 16 && c <= 21 && r >= 2 && r <= 7) continue;
                    const p = g.world.screenOfPoint(c + 0.5, r + 0.5, 0);
                    // 離畫面邊 0.12 以內拖著會自己捲鏡頭（EDGE_SCROLL），放手的那一點就不是這一格了：只挑中間的
                    if (!p || p.x < innerWidth * 0.18 || p.y < innerHeight * 0.18 || p.x > innerWidth * 0.82 || p.y > innerHeight * 0.82) continue;
                    if (g.world.pick(p, ['fix']) !== 'hut') continue;
                    const cell = g.cellAt(p.x, p.y);
                    if (!cell || cell.c !== c || cell.r !== r) continue;
                    out.push({ c, r, p: { x: p.x, y: p.y }, why: cg.whyNot(g.map, occ, c, r) });
                }
                return out;
            })()`);
            note('小屋蓋住的格子：' + Q(cand.map(x => x.c + ',' + x.r + (x.why ? '(' + x.why + ')' : '') + '@' + Math.round(x.p.x) + ',' + Math.round(x.p.y))));
            let free = cand.filter(x => !x.why), full = cand.filter(x => x.why);
            const otherFrom = await run('__g34.Save.spot(' + Q(two.other) + ')');
            if (!full.length && free.length >= 2) {
                // 畫面中間被小屋蓋住的格子都空著：另一件搬過去佔住一格，那一格就是放不下的
                const blk = free[0], m = await G('g.moveItem(' + Q(two.other) + ', ' + blk.c + ', ' + blk.r + ')');
                if (!m || !m.ok) return '另一件搬不到 (' + blk.c + ',' + blk.r + ')：' + Q(m);
                full = [Object.assign({}, blk, { why: 'taken' })]; free = free.slice(1);
            }
            if (!full.length) return '找不到被小屋蓋住、又放不下的格子（' + Q(cand) + '），量不到「不會被吸進去」';
            const why = [], drop = async (x, label) => {
                const c0 = await G('g.cellOf(' + Q(pick) + ')'), from = await G('g.center(' + Q(pick) + ')'), k0 = await G('({ crossed: g.hutDecor.crossed, peeks: g.world.hut.peeks })');
                await finger.drag(from, x.p, 16, 30);
                await sleep(200);
                const a = await G('(g.simulate(0.6), { where: __g34.Save.where(' + Q(pick) + '), cell: g.cellOf(' + Q(pick) + '), bubble: g.bubble && g.bubble.text, crossed: g.hutDecor.crossed, peeks: g.world.hut.peeks, k: g.world.hut.k })');
                note(label + ' (' + x.c + ',' + x.r + ')：' + Q(a));
                if (a.where !== 'ground' || a.crossed !== k0.crossed || a.peeks !== k0.peeks || a.k !== 0) why.push(label + ' (' + x.c + ',' + x.r + ') 被吸進小屋了：' + Q(a));
                return { a, c0 };
            };
            // 放不下的那一格：退回原位、說為什麼
            const b = await drop(full[0], '放不下的');
            if (b.a.where === 'ground' && (!b.a.cell || b.a.cell.c !== b.c0.c || b.a.cell.r !== b.c0.r)) why.push('拖到放不下的 (' + full[0].c + ',' + full[0].r + ')，停在 ' + Q(b.a.cell) + '（要退回 ' + Q(b.c0) + '）');
            if (!b.a.bubble || /小屋/.test(b.a.bubble)) why.push('拖到放不下的那一格，隊員說「' + b.a.bubble + '」（要說為什麼放不下）');
            // 空的那一格：放在那一格
            if (free.length) {
                const a = await drop(free[0], '空的');
                if (!a.a.cell || a.a.cell.c !== free[0].c || a.a.cell.r !== free[0].r) why.push('拖到空的 (' + free[0].c + ',' + free[0].r + ')，停在 ' + Q(a.a.cell));
            } else say('      （小屋蓋住的格子這一輪沒有空的，只量了放不下的那一種）');
            say('      畫面中間被小屋蓋住的格子 ' + cand.length + ' 格（試了放不下的 ' + full[0].c + ',' + full[0].r + ' ' + full[0].why + '、空的 ' + (free.length ? free[0].c + ',' + free[0].r : '沒有') + '）');
            if (otherFrom && !otherFrom.bag && !otherFrom.in) await run('(() => { __g34.Save.placeItem(' + Q(two.other) + ', ' + otherFrom.u + ', ' + otherFrom.v + '); __g34.screens.camp.refresh(); return true; })()');
            await G('(g.decorate(false), true)');
            if (why.length) return why.join('；');
        });
        // 修正 3（2026-12-28）：「『○○』放進小屋了。」要等屋頂合上才說；還沒說就離開營地，那一句就不說了（回來不會突然冒出來）
        await step('hut', '修正 3 搬進小屋、屋頂還開著就離開營地：等著的那一句（hutDecor.note）清掉；回來之後 3 秒內都沒有說「放進小屋了」', async () => {
            await outHut();
            // 挑最後一件：搬進小屋再放回來的那一件會排到 g.items 最後面，挑第一件的話後面幾步（拖到一半同步…）挑到的就換了一件
            const pick = await G(`(() => { g.decorate(true); g.simulate(0.6); const l = g.items.filter(x => x.id.indexOf('camp-') !== 0), t = l[l.length - 1]; return t ? t.id : null; })()`);
            if (!pick) return '地上沒有可以搬的擺設';
            const spot0 = await run('__g34.Save.spot(' + Q(pick) + ')'), hero0 = await G('({ x: g.hero.x, y: g.hero.y })');      // 重開營地她會回到起點；做完放回原處，後面幾步照原本的鏡頭
            const why = [];
            try {
                const m = await G('(() => { const r = g.moveItem(' + Q(pick) + ', 18, 4); g.simulate(0.2); return { r, note: g.hutDecor.note, k: g.world.hut.k, where: __g34.Save.where(' + Q(pick) + ') }; })()');
                note('搬進去 0.2 秒：' + Q(m));
                if (m.where !== 'hut' || !m.note || m.note.indexOf('放進小屋了') < 0) return '搬進小屋之後沒有等著說的那一句（' + Q(m) + '），量不到';
                await run('__g34.nav.show("hub")');
                await sleep(300);
                await run('__g34.nav.show("camp")');
                await sleep(900);
                const back = await G('({ note: g.hutDecor.note, bubble: g.bubble && g.bubble.text })');
                const heard = await G('(() => { const out = []; for (let i = 0; i < 30; i++) { g.simulate(0.1); const b = g.bubble && g.bubble.text; if (b && b.indexOf("放進小屋了") >= 0 && out.indexOf(b) < 0) out.push(b); } return out; })()');
                note('回來：' + Q(back) + '｜3 秒內說了：' + Q(heard));
                if (back.note) why.push('離開營地再回來，等著的那一句還在（' + Q(back.note) + '）');
                if ((back.bubble && back.bubble.indexOf('放進小屋了') >= 0) || heard.length) why.push('回來之後說了「' + (heard[0] || back.bubble) + '」');
            } finally {
                await run('(() => { const S = __g34.Save; if (' + Q(spot0) + ' && !' + Q(spot0) + '.bag) S.placeItem(' + Q(pick) + ', ' + spot0.u + ', ' + spot0.v + '); __g34.screens.camp.refresh(); return true; })()');
                await G('(g.decorate(false), g.placeHero(' + hero0.x + ', ' + hero0.y + '), g.world.follow(null, null, { snap: true }), g.simulate(1.6), true)');
            }
            if (why.length) return why.join('；');
        });
        // 修正 3（2026-12-28）：只有小屋自己的 36 格才搬進屋。以前「前面那一排（r=8）也算小屋」這種改壞，logic-test 和這支都照過
        await step('hut', '修正 3 跨門的邊界：屋外佈置時用真的手指把擺設拖到小屋四周一圈的每一格（前面一排、左右兩排、後面一排）和屋頂上對到屋外格子的螢幕位置 → 都不進小屋；拖到 36 格裡的 6 格 → 進小屋', async () => {
            await outHut();
            // 挑最後一件：搬進小屋再放回來的那一件會排到 g.items 最後面，挑第一件的話後面幾步（拖到一半同步…）挑到的就換了一件
            const pick = await G(`(() => { g.decorate(true); g.simulate(0.6); const l = g.items.filter(x => x.id.indexOf('camp-') !== 0), t = l[l.length - 1]; return t ? t.id : null; })()`);
            if (!pick) return '地上沒有可以搬的擺設';
            const spot0 = await run('__g34.Save.spot(' + Q(pick) + ')'), hero0 = await G('({ x: g.hero.x, y: g.hero.y })');      // 拖的時候她會跑去頂著；做完放回原處，後面幾步照原本的鏡頭
            const ring = [];
            for (let c = 15; c <= 22; c++) { ring.push([c, 1]); ring.push([c, 8]); }
            for (let r = 2; r <= 7; r++) { ring.push([15, r]); ring.push([22, r]); }
            const inside = [[16, 7], [21, 7], [18, 4], [16, 2], [21, 2], [19, 5]];
            /** 先把那一件搬到 target 附近、看得到、點得到的一格，鏡頭釘在兩格中間，回 { from, to }（螢幕點）；對不到回字串。 */
            const setup = (tc, tr, tx, tz) => run(`(async () => {
                const g = __g34.screens.camp.game, w = g.world, cg = await import('/src/modules/grade34/campgrid.js'), id = ${Q(pick)};
                if (g.area !== 'yard') g.exitHut();
                g.simulate(1.6);             // 上一次搬進去的屋頂合上
                const t0 = g.items.find(t => t.id === id); if (!t0) return '那一件不在地上';
                const occ = {}; for (const t of g.items) if (t.id !== id) occ[t.c + ',' + t.r] = t.id;
                const ok = (c, r) => !cg.whyNot(g.map, occ, c, r) && !(c >= 15 && c <= 22 && r <= 8);
                const cand = [];
                for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) if (ok(c, r)) cand.push({ c, r, d: Math.hypot(c - ${tc}, r - ${tr}) });
                cand.sort((a, b) => a.d - b.d);
                const in18 = p => p && p.x > innerWidth * 0.18 && p.x < innerWidth * 0.82 && p.y > innerHeight * 0.18 && p.y < innerHeight * 0.82;
                for (const h of cand.slice(0, 12)) {
                    if (h.d < 1.5) continue;
                    if (t0.c !== h.c || t0.r !== h.r) { const m = g.moveItem(id, h.c, h.r); if (!m || !m.ok) continue; }
                    w.follow((h.c + 0.5 + ${tx}) / 2, (h.r + 0.5 + ${tz}) / 2, { snap: true });
                    g.simulate(0.3);
                    const from = g.center(id), to = w.screenOfPoint(${tx}, ${tz}, 0);
                    if (!in18(from) || !in18(to) || w.pick(from, ['item']) !== id) continue;
                    const cell = g.cellAt(to.x, to.y);
                    if (!cell || cell.c !== ${tc} || cell.r !== ${tr}) return 'cellAt 對不到 (' + ${tc} + ',' + ${tr} + ')：' + JSON.stringify(cell);
                    return { from, to, home: [h.c, h.r] };
                }
                return '找不到能同時看到那一件和 (' + ${tc} + ',' + ${tr} + ') 的擺法';
            })()`);
            const why = [], miss = [], outs = [], ins = [];
            const tryDrop = async (tc, tr, tx, tz, wantHut, label) => {
                const s = await setup(tc, tr, tx, tz);
                if (typeof s === 'string') { miss.push(label + ' ' + s); return; }
                const k0 = await G('({ crossed: g.hutDecor.crossed, peeks: g.world.hut.peeks })');
                await finger.drag(s.from, s.to, 14, 25);
                await sleep(150);
                const a = await G('(g.simulate(0.3), { where: __g34.Save.where(' + Q(pick) + '), crossed: g.hutDecor.crossed, peeks: g.world.hut.peeks })');
                const went = a.where === 'hut';
                (wantHut ? ins : outs).push(label);
                if (went !== wantHut) why.push(label + (wantHut ? ' 沒有進小屋' : ' 被搬進小屋了') + '（' + JSON.stringify(a) + '）');
                if (!wantHut && (a.crossed !== k0.crossed || a.peeks !== k0.peeks)) why.push(label + ' 跨門了（crossed ' + k0.crossed + '→' + a.crossed + '）');
                if (went) {           // 搬回屋外原本那一區（存檔＋refresh），下一格才拖得到
                    await run('(() => { const S = __g34.Save; S.placeItem(' + Q(pick) + ', ' + spot0.u + ', ' + spot0.v + '); __g34.screens.camp.refresh(); return true; })()');
                    await G('(g.decorate(true), g.simulate(1.6), true)');
                }
            };
            try {
                for (const [c, r] of ring) await tryDrop(c, r, c + 0.5, r + 0.5, false, '(' + c + ',' + r + ')');
                // 屋頂上、地面對到屋外格子的螢幕點（每一格挑一點，跟上面那一圈的格子中心不一樣：手指在屋頂的圖上）
                const roof = await G(`(() => { const w = g.world, out = {}; g.simulate(0.2);
                    for (let y = 0; y < innerHeight; y += 6) for (let x = 0; x < innerWidth; x += 6) {
                        if (w.pick({ x, y }, ['fix']) !== 'hut') continue;
                        const pt = w.pointAt({ x, y }); if (!pt) continue;
                        const c = Math.floor(pt.x), r = Math.floor(pt.y);
                        if (c >= 16 && c <= 21 && r >= 2 && r <= 7) continue;
                        const k = c + ',' + r; if (!out[k]) out[k] = { c, r, x: pt.x, z: pt.y };
                    }
                    return Object.keys(out).map(k => out[k]); })()`);
                for (const p of roof.slice(0, 10)) await tryDrop(p.c, p.r, p.x, p.z, false, '屋頂上 (' + p.c + ',' + p.r + ')');
                if (!roof.length) miss.push('屋頂上找不到對到屋外格子的點');
                for (const [c, r] of inside) await tryDrop(c, r, c + 0.5, r + 0.5, true, '小屋 (' + c + ',' + r + ')');
            } finally {
                await run('(() => { const S = __g34.Save; if (' + Q(spot0) + ' && !' + Q(spot0) + '.bag) S.placeItem(' + Q(pick) + ', ' + spot0.u + ', ' + spot0.v + '); __g34.screens.camp.refresh(); const w = __g34.screens.camp.game.world; w.follow(null, null, { snap: true }); return true; })()');
                await G('(g.decorate(false), g.placeHero(' + hero0.x + ', ' + hero0.y + '), g.world.follow(null, null, { snap: true }), g.simulate(0.3), true)');
            }
            say('      屋外 ' + outs.length + ' 個位置都沒進小屋（一圈 ' + ring.length + ' 格裡拖到的 ' + outs.filter(l => l[0] === '(').length + '、屋頂上 ' + outs.filter(l => l[0] === '屋').length + '）｜小屋裡 ' + ins.length + ' 格都進去｜對不到：' + (miss.join('；') || '沒有'));
            if (ins.length < inside.length) why.push('小屋裡只試到 ' + ins.length + ' 格');
            const front = outs.filter(l => l[0] === '(' && /,8\)$/.test(l)).length, sides = outs.filter(l => /^\((15|22),[2-7]\)$/.test(l)).length;
            if (front < 6) why.push('前面那一排（r=8）只試到 ' + front + ' 格');
            if (sides < 8) why.push('左右兩排（c=15、22）只試到 ' + sides + ' 格');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S4 屋外佈置時屋裡的擺設選不到也搬不動；屋裡的擺設平常點得到', async () => {
            await inHut();
            const id = await G(`(() => { g.decorate(true); const b = g.bag.filter(x => x.indexOf('camp-') !== 0)[0]; if (!b || !g.takeOut(b)) return null; g.decorate(false); return b; })()`);
            if (!id) return '背包沒有東西可以放進小屋';
            const tapIn = await G(`(() => { g.placeHero(21.5, 2.5); g.simulate(1); const p = g.center(${Q(id)}); return p ? g.world.pick(p) : null; })()`);
            await outHut();
            const r = await G(`(() => {
                g.decorate(true); g.simulate(0.6);
                const hut = g.center('hut'), got = hut ? g.world.pick(hut, ['item']) : 'no-hut';
                const mv = g.moveItem(${Q(id)}, 12, 11);
                return { got, mv, where: __g34.Save.where(${Q(id)}), sel: g.selected };
            })()`);
            note(Q({ tapIn, r }));
            await G('(g.decorate(false), true)');
            const why = [];
            if (tapIn !== id) why.push('屋裡平常點擺設的中心 pick 拿到 ' + Q(tapIn));
            if (r.got) why.push('屋外佈置時點小屋，pick(item) 拿到 ' + Q(r.got));
            if (r.mv && r.mv.ok) why.push('屋外佈置時 moveItem 屋裡的那一件成功了');
            if (r.where !== 'hut') why.push('屋裡那一件 where 變成 ' + r.where);
            await G('(g.area === "hut" || g.enterHut(), g.simulate(0.8), g.stow(' + Q(id) + '), true)');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S4 離開營地再回來、同步 refresh：屋裡的擺設都在原來的格子', async () => {
            await inHut();
            const put = await G(`(() => {
                g.decorate(true);
                const ids = g.bag.filter(x => x.indexOf('camp-') !== 0).slice(0, 2), cells = [[21, 2], [16, 7]];
                ids.forEach((id, i) => { g.takeOut(id); g.moveItem(id, cells[i][0], cells[i][1]); });
                g.decorate(false);
                return g.indoor.slice().sort((a, b) => a.id < b.id ? -1 : 1);
            })()`);
            await run('__g34.screens.camp.refresh(); true');
            await sleep(200);
            const a = await G('g.indoor.slice().sort((a, b) => a.id < b.id ? -1 : 1)');
            await reopen();
            const b = await G('g.indoor.slice().sort((a, b) => a.id < b.id ? -1 : 1)');
            note(Q({ put, a, b }));
            if (Q(a) !== Q(put)) return 'refresh 之後不一樣：' + Q(put) + ' → ' + Q(a);
            if (Q(b) !== Q(put)) return '離開再回來不一樣：' + Q(put) + ' → ' + Q(b);
        });
        // 2026-12-28：存檔裡屋裡的擺設把門圍住（舊版、別台、合併後會有）：開營地／refresh 時搬開，寫回存檔
        await step('hut', '屋裡的擺設把門圍住（存檔裡 (17,7)、(19,7)、(18,6)）：refresh 時搬開一件、每一格空的都從門走得到、寫回存檔；再 refresh、重開營地都不再搬', async () => {
            await outHut();
            const ids = await G(`(() => { g.decorate(false); for (let i = 0; g.bag.filter(x => x.indexOf('camp-') !== 0).length < 3 && i < 10; i++) { const t = g.items.filter(x => x.id.indexOf('camp-') !== 0)[0]; if (!t) break; g.stow(t.id); } return g.bag.filter(x => x.indexOf('camp-') !== 0).slice(0, 3); })()`);
            if (ids.length < 3) return '背包湊不到 3 件';
            const audit = `(async () => {
                const g = __g34.screens.camp.game, S = __g34.Save, hp = await import('/src/modules/grade34/hutplan.js'), cg = await import('/src/modules/grade34/campgrid.js');
                const hm = hp.makeHutMap(g.map), o = {}, dup = [];
                for (const f of g.indoor) { const s = S.spot(f.id), c = cg.cellOfSpot(hm, s.u, s.v), k = c.c + ',' + c.r; if (o[k]) dup.push(k); o[k] = f.id; }
                const seen = {}, q = [[18, 7]]; seen['18,7'] = 1;
                while (q.length) { const cur = q.pop(); for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = cur[0] + d[0], r = cur[1] + d[1], k = c + ',' + r; if (seen[k] || cg.isBlocked(hm, c, r, o)) continue; seen[k] = 1; q.push([c, r]); } }
                let lost = 0; for (let r = 2; r < 8; r++) for (let c = 16; c < 22; c++) if (!o[c + ',' + r] && !seen[c + ',' + r]) lost++;
                return { n: g.indoor.length, lost, dup, door: !!o['18,7'], moved: g.indoorMoved, bubble: g.bubble && g.bubble.text, shown: g.indoor.map(t => t.id + '@' + t.c + ',' + t.r).sort() };
            })()`;
            await run(`(async () => {
                const S = __g34.Save, g = __g34.screens.camp.game, hp = await import('/src/modules/grade34/hutplan.js'), cg = await import('/src/modules/grade34/campgrid.js'), hm = hp.makeHutMap(g.map);
                const ids = ${Q(ids)}, cells = [[17, 7], [19, 7], [18, 6]];
                ids.forEach((id, i) => { const s = cg.spotOfCell(hm, cells[i][0], cells[i][1]); S.placeIndoor(id, s.u, s.v); });
                __g34.screens.camp.refresh();
                return true;
            })()`);
            const a = await run(audit);
            await run('__g34.screens.camp.refresh(); true');
            const b = await run(audit);
            await reopen();
            const c = await run(audit);
            note(Q({ a, b, c }));
            const why = [];
            if (a.moved.length !== 1 || a.moved[0].to === 'bag') why.push('refresh 之後搬了 ' + Q(a.moved) + '（要剛好搬一件到旁邊）');
            if (a.lost || a.dup.length || a.door) why.push('搬完：走不到 ' + a.lost + ' 格、重複 ' + Q(a.dup) + '、門格有東西 ' + a.door + '、屋裡 ' + a.n + ' 件');
            if (a.moved.length === 1 && ids.indexOf(a.moved[0].id) < 0) why.push('搬的是 ' + Q(a.moved[0]) + '，不是圍門的那三件之一');
            if (!a.bubble || a.bubble.indexOf('搬到旁邊') < 0) why.push('搬了之後隊員說「' + a.bubble + '」');
            if (b.moved.length || c.moved.length) why.push('再 refresh／重開還在搬：' + Q(b.moved) + ' ' + Q(c.moved));
            if (Q(b.shown) !== Q(a.shown) || Q(c.shown) !== Q(a.shown)) why.push('之後屋裡的位置變了：' + Q(a.shown) + ' → ' + Q(b.shown) + ' → ' + Q(c.shown));
            await run('(() => { for (const id of ' + Q(ids) + ') __g34.Save.bagItem(id); __g34.screens.camp.refresh(); return true; })()');
            if (why.length) return why.join('；');
        });
        // 2026-12-28：同步 refresh 剛好在拖、舉在頭上、選著的時候進來：那一件存檔裡的位置被改了＝存檔贏、放掉；沒改就照常
        await step('hut', '拖到一半同步改了那一件（屋外、屋裡各三種：收進背包、搬到別格、搬到另一邊）：放掉拖的、頭上那一份收掉、照存檔畫、放手不再改存檔；選著的一樣放掉；沒改那一件的 refresh 照常拖', async () => {
            const why = [], log = [];
            const ctx = side => `const S = __g34.Save, g = __g34.screens.camp.game, hp = await import('/src/modules/grade34/hutplan.js'), cg = await import('/src/modules/grade34/campgrid.js'), hm = hp.makeHutMap(g.map);
                const occOf = (list, skip) => { const o = {}; for (const t of list) if (t.id !== skip) o[t.c + ',' + t.r] = t.id; return o; };
                const yardFree = skip => { const o = occOf(g.items, skip); for (const k of ['bottle', 'visitor']) if (g.fixed[k]) o[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k; return cg.nearestFree(g.map, 10, 12, null, (c, r) => !cg.whyNot(g.map, o, c, r) && !(g.cellOf(skip) && g.cellOf(skip).c === c && g.cellOf(skip).r === r)); };
                const hutFree = skip => { const o = occOf(g.indoor, skip); const me = g.cellOf(skip); return cg.nearestFree(hm, 21, 2, null, (c, r) => hp.indoorWhy(hm, o, c, r) === '' && !(me && me.c === c && me.r === r)); };`;
            const mutate = (side, kind, id) => run(`(async () => { ${ctx(side)}
                const id = ${Q(id)}, side = ${Q(side)}, kind = ${Q(kind)};
                let cell = null, to = '';
                if (kind === 'bag') { S.bagItem(id); to = 'bag'; }
                else if ((kind === 'cell') === (side === 'yard')) { cell = yardFree(id); const s = cg.spotOfCell(g.map, cell.c, cell.r); S.placeItem(id, s.u, s.v); to = 'ground'; }
                else { cell = hutFree(id); const s = cg.spotOfCell(hm, cell.c, cell.r); S.placeIndoor(id, s.u, s.v); to = 'hut'; }
                const c0 = g.syncCancels;
                __g34.screens.camp.refresh();
                return { to, cell, c0, drag: g.drag, sel: g.selected, carry: g.world.carryInfo.id, where: S.where(id), at: g.cellOf(id), inBag: g.bag.indexOf(id) >= 0, inHut: g.indoor.some(t => t.id === id), onGround: g.items.some(t => t.id === id) && !g.indoor.some(t => t.id === id), cancels: g.syncCancels };
            })()`);
            const restore = (side, id, spot) => run(`(() => { const S = __g34.Save, s = ${Q(spot)}; if (s.in === 'hut') S.placeIndoor(${Q(id)}, s.u, s.v); else S.placeItem(${Q(id)}, s.u, s.v); __g34.screens.camp.refresh(); return true; })()`);
            const judge = (label, m, after, kind) => {
                const want = kind === 'bag' ? 'bag' : m.to;
                const drawnOk = want === 'bag' ? m.inBag : want === 'hut' ? m.inHut : m.onGround;
                const cellOk = !m.cell || (m.at && m.at.c === m.cell.c && m.at.r === m.cell.r);
                if (m.drag || m.carry || m.sel || m.where !== want || !drawnOk || !cellOk || m.cancels !== m.c0 + 1) why.push(label + '：refresh 之後 ' + Q(m));
                if (after && (after.where !== want || (m.cell && (!after.at || after.at.c !== m.cell.c || after.at.r !== m.cell.r)))) why.push(label + '：放手之後存檔又被改了 ' + Q(after));
            };
            for (const side of ['yard', 'hut']) {
                if (side === 'yard') await outHut(); else await inHut();
                const id = await G(`(() => { g.decorate(true); g.simulate(0.6);
                    if (${Q(side)} === 'yard') { const t = g.items.filter(x => x.id.indexOf('camp-') !== 0)[0]; return t ? t.id : null; }
                    const b = g.bag.filter(x => x.indexOf('camp-') !== 0)[0]; if (!b || !g.takeOut(b)) return null;
                    // 放到屋裡中間一格、隊員站到角落（站在旁邊的話按下去點到的是她）
                    for (const [c, r] of [[19, 4], [18, 4], [19, 3], [17, 4], [18, 3], [20, 4]]) if (g.indoorWhy(c, r, b) === '') { g.moveItem(b, c, r); break; }
                    g.simulate(0.3); return b; })()`);
                if (!id) { why.push(side + '：找不到可以拖的擺設'); continue; }
                const spot = await run('__g34.Save.spot(' + Q(id) + ')');
                const heroAt = side === 'yard' ? null : '(21.5, 2.5)';
                const park = () => G('(g.decorate(true), ' + (heroAt ? 'g.placeHero' + heroAt + ', ' : '') + 'g.simulate(0.8), true)');       // 佈置的鏡頭要轉過去，太早按會按在別的地方
                for (const kind of ['bag', 'cell', 'side']) {
                    await park();
                    // 拖：按下去、移兩下（還沒放手）
                    const from = await G('g.center(' + Q(id) + ')');
                    if (!from) { why.push(side + ' ' + kind + '：拿不到螢幕上的位置'); continue; }
                    await finger.down(from); await sleep(40);
                    await finger.move({ x: from.x + 25, y: from.y + 10 }); await sleep(40);
                    await finger.move({ x: from.x + 50, y: from.y + 20 }); await sleep(60);
                    await G('(g.simulate(0.4), true)');       // 隊員跑過去、頂到頭上
                    const before = await G('({ drag: g.drag, carry: g.world.carryInfo.id })');
                    if (!before.drag || before.drag.id !== id) { why.push(side + ' ' + kind + '：按下去沒有拖起來 ' + Q(before)); await finger.up(from); continue; }
                    const m = await mutate(side, kind, id);
                    await finger.move({ x: from.x + 60, y: from.y + 30 }); await sleep(40);
                    await finger.up({ x: from.x + 60, y: from.y + 30 }); await sleep(100);
                    const after = await G('(g.simulate(0.5), { where: __g34.Save.where(' + Q(id) + '), at: g.cellOf(' + Q(id) + '), drag: g.drag })');
                    log.push(side + '/' + kind + '：' + (before.carry === id ? '頭上' : '手指') + '→' + m.to);
                    judge(side + ' 拖著 ' + kind, m, after, kind);
                    await restore(side, id, spot);
                    // 選著：真的手指點一下選起來，再同步改
                    await park();
                    const p = await G('g.center(' + Q(id) + ')');
                    if (p) {
                        await finger.tap(p); await sleep(100);
                        if ((await G('g.selected')) !== id) why.push(side + ' ' + kind + '：點一下沒選起來（' + (await G('g.selected')) + '）');
                        else judge(side + ' 選著 ' + kind, await mutate(side, kind, id), null, kind);
                        await restore(side, id, spot);
                    }
                }
                // 沒改那一件的 refresh：照常拖、放手放在新的格子（挑它旁邊、畫面中間的空格：離邊 0.12 以內拖著鏡頭會自己捲）
                await park();
                const from = await G('g.center(' + Q(id) + ')');
                const target = await run(`(async () => { ${ctx(side)}
                    const id = ${Q(id)}, me = g.cellOf(id), m = ${Q(side)} === 'yard' ? g.map : hm, o = occOf(${Q(side)} === 'yard' ? g.items : g.indoor, id);
                    const ok = (c, r) => ${Q(side)} === 'yard' ? !cg.whyNot(g.map, o, c, r) : hp.indoorWhy(hm, o, c, r) === '';
                    for (const [dc, dr] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [2, 0], [-2, 0]]) {
                        const c = me.c + dc, r = me.r + dr;
                        if (!ok(c, r) || (Math.floor(g.hero.x) === c && Math.floor(g.hero.y) === r)) continue;
                        const p = g.world.screenOfPoint(c + 0.5, r + 0.5, 0);
                        if (p && p.x > innerWidth * 0.18 && p.x < innerWidth * 0.82 && p.y > innerHeight * 0.18 && p.y < innerHeight * 0.82) return { c: { c, r }, p: { x: p.x, y: p.y } };
                    }
                    return null;
                })()`);
                if (!target) { why.push(side + '：它旁邊找不到畫面中間的空格'); continue; }
                await finger.down(from); await sleep(40);
                await finger.move({ x: (from.x + target.p.x) / 2, y: (from.y + target.p.y) / 2 }); await sleep(60);
                await run('(() => { __g34.Save.setHutStyle("dot", "rug"); __g34.screens.camp.refresh(); return true; })()');
                const mid = await G('({ drag: g.drag && g.drag.id, cancels: g.syncCancels })');
                await finger.move(target.p); await sleep(60);
                const p2 = await G('g.world.screenOfPoint(' + (target.c.c + 0.5) + ',' + (target.c.r + 0.5) + ', 0)');
                await finger.move(p2); await sleep(40);
                await finger.up(p2); await sleep(100);
                const end = await G('(g.simulate(0.5), { at: g.cellOf(' + Q(id) + '), where: __g34.Save.where(' + Q(id) + ') })');
                if (mid.drag !== id) why.push(side + '：沒改那一件的 refresh 把拖的放掉了 ' + Q(mid));
                if (!end.at || end.at.c !== target.c.c || end.at.r !== target.c.r) why.push(side + '：沒改那一件的 refresh 之後放手，停在 ' + Q(end.at) + '（要 ' + Q(target.c) + '）');
                await run('__g34.Save.setHutStyle("", ""); true');
                await restore(side, id, spot);
                if (side === 'hut') await G('(g.stow(' + Q(id) + '), true)');
                await G('(g.decorate(false), true)');
            }
            say('      ' + log.join('｜'));
            if (why.length) return why.join('；');
        });
        await step('hut', 'S5 牆和地板：五款牆、五款地板畫出來都不一樣；25 種組合都對；draw call、貼圖數、shader 數不變', async () => {
            await inHut();
            const r = await G(`(() => {
                const w = g.world, R = w.stage.renderer, W = ['plain', 'stripe', 'dot', 'check', 'leaf'], F = ['wood', 'tile', 'mat', 'stone', 'rug'];
                g.setHutStyle('plain', 'wood'); w.frame(0, { render: true });
                const tex0 = R.info.memory.textures, prog0 = R.info.programs.length, calls0 = __c.hutCalls().on, red0 = g.hutStyle.version, uuid0 = __c.hutTex().uuid;
                const walls = {}, floors = {};
                for (const id of W) { g.setHutStyle(id, 'wood'); w.frame(0, { render: true }); walls[id] = __c.hutTex().wall; }
                for (const id of F) { g.setHutStyle('plain', id); w.frame(0, { render: true }); floors[id] = __c.hutTex().floor; }
                const bad = [];
                for (const a of W) for (const b of F) {
                    g.setHutStyle(a, b); w.frame(0, { render: true });
                    const s = g.hutStyle, t = __c.hutTex();
                    if (s.drawn.wall !== a || s.drawn.floor !== b || s.save.wall !== a || s.save.floor !== b || __g34.Save.world().hut.wall !== a) bad.push(a + '/' + b + '：' + JSON.stringify(s));
                    if (t.wall.join() !== walls[a].join() || t.floor.join() !== floors[b].join()) bad.push(a + '/' + b + ' 畫出來跟單獨換的不一樣');
                }
                const dist = (x, y) => { let s = 0; for (let i = 0; i < x.length; i++) s += Math.abs(x[i] - y[i]); return s; };
                const same = [];
                for (const set of [walls, floors]) { const k = Object.keys(set); for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const d = dist(set[k[i]], set[k[j]]); if (d < 400) same.push(k[i] + '≈' + k[j] + '（差 ' + d + '）'); } }
                const t1 = __c.hutTex();
                return { tex0, tex1: R.info.memory.textures, prog0, prog1: R.info.programs.length, calls0, calls1: __c.hutCalls().on, redraws: g.hutStyle.version - red0, uuid: t1.uuid === uuid0, bad: bad.slice(0, 5), same };
            })()`);
            say('      draw call ' + r.calls0 + ' → ' + r.calls1 + '｜貼圖 ' + r.tex0 + ' → ' + r.tex1 + '｜shader ' + r.prog0 + ' → ' + r.prog1 + '｜真的重畫 ' + r.redraws + ' 次');
            const why = [];
            if (r.same.length) why.push('畫出來差不多：' + r.same.join('、'));
            if (r.bad.length) why.push(r.bad.join('；'));
            if (r.calls1 !== r.calls0) why.push('draw call ' + r.calls0 + ' → ' + r.calls1);
            if (r.tex1 > r.tex0) why.push('貼圖 ' + r.tex0 + ' → ' + r.tex1 + '（換款式不能多出貼圖）');
            if (r.prog1 !== r.prog0) why.push('shader ' + r.prog0 + ' → ' + r.prog1 + '（換款式不能重編）');
            if (!r.uuid) why.push('換款式之後貼圖換了一張（要同一張重畫）');
            if (!(r.redraws >= 30)) why.push('真的重畫只有 ' + r.redraws + ' 次');
            if (SHOTS) {
                const W = ['plain', 'stripe', 'dot', 'check', 'leaf'], F = ['wood', 'tile', 'mat', 'stone', 'rug'];
                await G('(g.decorate(false), g.placeHero(18.5, 7.5), g.simulate(0.4), true)');
                for (let i = 0; i < 5; i++) { await G('(g.setHutStyle(' + Q(W[i]) + ', ' + Q(F[i]) + '), g.simulate(0.1), true)'); await sleep(300); await shotOf('S5-' + W[i] + '-' + F[i]); }
            }
            if (why.length) return why.join('；');
        });
        await step('hut', 'S5 面板：屋裡佈置時才有「牆和地板」鈕；用手指點鈕 → 面板開、點「圓點」牆、「地毯」地板 → 存檔和小屋都換、那兩格是黃的', async () => {
            await outHut();
            const yard = await G('(g.decorate(true), g.simulate(0.3), g.hutStyleButton.active)');
            await G('(g.decorate(false), true)');
            await inHut();
            const walk = await G('(g.decorate(false), g.hutStyleButton.active)');
            const btn = await G('(g.decorate(true), g.simulate(0.6), g.setHutStyle("plain", "wood"), g.hutStyleButton)');
            const why = [];
            if (yard) why.push('屋外佈置時「牆和地板」鈕也出來了');
            if (walk) why.push('屋裡沒有佈置時鈕也出來了');
            if (!btn.active) return why.concat(['屋裡佈置時沒有「牆和地板」鈕']).join('；');
            await finger.tap(btn);
            await sleep(300);
            if (!(await untilG('g.sheets.hutStyle', 1500))) why.push('點了鈕面板沒開');
            const tiles = await G('g.hutStyleTiles');
            if (!tiles.wall.dot || !tiles.floor.rug) return why.concat(['面板上找不到圓點／地毯那一格：' + Q(Object.keys(tiles.wall)) + Q(Object.keys(tiles.floor))]).join('；');
            await finger.tap(tiles.wall.dot); await sleep(250);
            await finger.tap(tiles.floor.rug); await sleep(250);
            const r = await G('({ style: g.hutStyle, on: g.hutStyleTiles.on, save: __g34.Save.world().hut })');
            note(Q(r));
            if (r.style.save.wall !== 'dot' || r.style.save.floor !== 'rug') why.push('存檔是 ' + Q(r.style.save));
            if (r.style.drawn.wall !== 'dot' || r.style.drawn.floor !== 'rug') why.push('小屋畫的是 ' + Q(r.style.drawn));
            if (r.on.wall !== 'dot' || r.on.floor !== 'rug') why.push('黃的那兩格是 ' + Q(r.on));
            if (SHOTS) await shotOf('S5-面板');
            await G('(g.decorate(false), true)');
            const closed = await G('({ btn: g.hutStyleButton.active, sheet: g.sheets.hutStyle })');
            if (closed.btn || closed.sheet) why.push('不佈置了，鈕或面板還在：' + Q(closed));
            if (why.length) return why.join('；');
        });
        await step('hut', 'S5 重開營地款式還在；同步 refresh 換了款式畫面跟著換；存檔是認不得的款式：畫成預設、存檔不改寫、沒有錯', async () => {
            await inHut();
            await G('(g.setHutStyle("leaf", "stone"), true)');
            await reopen();
            const a = await G('g.hutStyle');
            await run('__g34.Save.setHutStyle("check", "tile"); __g34.screens.camp.refresh(); true');
            await sleep(200);
            const b = await G('g.hutStyle');
            await run('__g34.Save.setHutStyle("zz-new-9", "x_y"); __g34.screens.camp.refresh(); true');
            await sleep(200);
            const c = await G('g.hutStyle');
            await reopen();
            const d = await G('g.hutStyle');
            note(Q({ a, b, c, d }));
            const why = [];
            if (a.drawn.wall !== 'leaf' || a.drawn.floor !== 'stone') why.push('重開之後畫的是 ' + Q(a.drawn) + '（存的是 leaf／stone）');
            if (b.drawn.wall !== 'check' || b.drawn.floor !== 'tile') why.push('refresh 之後畫的是 ' + Q(b.drawn) + '（存的是 check／tile）');
            for (const [n, x] of [['refresh', c], ['重開', d]]) {
                if (x.drawn.wall !== 'plain' || x.drawn.floor !== 'wood') why.push('認不得的款式（' + n + '）畫成 ' + Q(x.drawn) + '（要預設 plain／wood）');
                if (x.save.wall !== 'zz-new-9' || x.save.floor !== 'x_y') why.push('認不得的款式（' + n + '）存檔被改寫成 ' + Q(x.save));
            }
            await run('__g34.Save.setHutStyle("", ""); true');
            if (why.length) return why.join('；');
        });
        await step('hut', 'S4 上限：屋裡已經 24 件時拿不進去（背包、跨門都一樣）；地上＋屋裡 80 件時屋裡也拿不出來', async () => {
            await call('seed', true);
            await reopen();
            const r = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game;
                const hp = await import('/src/modules/grade34/hutplan.js'), cg = await import('/src/modules/grade34/campgrid.js');
                const hm = hp.makeHutMap(g.map), occ = {};
                for (const t of g.indoor) occ[t.c + ',' + t.r] = t.id;
                const pool = g.bag.slice(), probe = pool.pop();
                let n = g.indoor.length;
                while (n < hp.INDOOR_MAX && pool.length) {
                    const cell = hp.indoorFree(hm, occ, hp.HUT.door[0], hp.HUT.door[1]);
                    if (!cell) break;
                    const id = pool.shift(); occ[cell.c + ',' + cell.r] = id;
                    const s = cg.spotOfCell(hm, cell.c, cell.r); Save.placeIndoor(id, s.u, s.v); n++;
                }
                __g34.screens.camp.refresh();
                return { indoor: g.indoor.length, ground: g.items.length, probe, max: hp.INDOOR_MAX };
            })()`);
            note(Q(r));
            if (r.max !== 24) return 'hutplan 的 INDOOR_MAX 是 ' + r.max + '（規格是 24）';
            if (r.indoor !== r.max) return '屋裡湊不到 ' + r.max + ' 件（' + r.indoor + '）';
            if (r.ground + r.indoor >= 80) return { skip: '地上 ' + r.ground + ' 件＋屋裡 ' + r.indoor + ' 件已經 80，分不出是哪個上限' };
            await inHut();
            const a = await G(`(() => { g.decorate(true); const ok = g.takeOut(${Q(r.probe)}); return { ok, inBag: g.bag.indexOf(${Q(r.probe)}) >= 0, indoor: g.indoor.length, bubble: g.bubble && g.bubble.text }; })()`);
            await outHut();
            const pick = await G('g.items.filter(t => t.id.indexOf("camp-") !== 0)[0]');
            const b = pick ? await G(`(() => { g.decorate(true); const m = g.moveItem(${Q(pick && pick.id)}, 18, 4); return { m, where: __g34.Save.where(${Q(pick && pick.id)}), indoor: g.indoor.length, bubble: g.bubble && g.bubble.text, refused: g.hutDecor.refused }; })()`) : null;
            // 2026-12-28：用真的手指拖到小屋的格子上（屋裡滿了）：退回原位、說小屋滿了、屋頂不打開
            let fd = null;
            const why0 = [];
            if (pick) {
                const full = await run('import("/src/modules/grade34/camphints.js").then(m => m.HUT_FULL)');
                // 挑一件在畫面中間、按下去點得到的（隊員擋住的不挑）
                const mover = await G(`(() => { g.decorate(true); g.simulate(0.8);
                    const mid = p => p && p.x > innerWidth * 0.2 && p.x < innerWidth * 0.8 && p.y > innerHeight * 0.2 && p.y < innerHeight * 0.8;
                    const all = g.items.filter(t => t.id.indexOf('camp-') !== 0);
                    for (const t of all) { const p = g.center(t.id); if (mid(p) && g.pick(p.x, p.y) === t.id) return { id: t.id, p }; }
                    // 畫面中間沒有點得到的：拿一件搬到小屋前面、畫面中間的空格
                    const t = all[0]; if (!t) return null;
                    for (let r = 9; r <= 13; r++) for (let c = 13; c <= 23; c++) {
                        const q = g.world.screenOfPoint(c + 0.5, r + 0.5, 0); if (!mid(q)) continue;
                        const m = g.moveItem(t.id, c, r); if (!m || !m.ok) continue;
                        g.simulate(0.3); const p = g.center(t.id); if (mid(p) && g.pick(p.x, p.y) === t.id) return { id: t.id, p, moved: [c, r] };
                    }
                    return null; })()`);
                if (!mover) why0.push('屋裡滿了的手指拖：地上找不到一件在畫面中間點得到的');
                else {
                const k0 = await G('({ refused: g.hutDecor.refused, peeks: g.world.hut.peeks, cell: g.cellOf(' + Q(mover.id) + ') })');
                const from = mover.p;
                await finger.down(from); await sleep(40);
                const to = await G('g.world.screenOfPoint(18.5, 4.5, 0)');
                await finger.move({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }); await sleep(60);
                k0.dragging = await G('g.drag && g.drag.id');
                const to2 = await G('g.world.screenOfPoint(18.5, 4.5, 0)');
                await finger.move(to2); await sleep(60);
                await finger.up(to2); await sleep(200);
                fd = await G('(g.simulate(0.6), { where: __g34.Save.where(' + Q(mover.id) + '), cell: g.cellOf(' + Q(mover.id) + '), indoor: g.indoor.length, bubble: g.bubble && g.bubble.text, refused: g.hutDecor.refused, peeks: g.world.hut.peeks, last: g.hutDecor.last })');
                fd.k0 = k0;
                fd.ok = k0.dragging === mover.id && fd.where === 'ground' && fd.indoor === r.max && fd.bubble === full && fd.refused === k0.refused + 1 && fd.last && fd.last.why === 'hutFull' && fd.peeks === k0.peeks && fd.cell && fd.cell.c === k0.cell.c && fd.cell.r === k0.cell.r;
                }
            }
            await G('(g.decorate(false), true)');
            note(Q({ a, b, fd }));
            const why = why0;
            if (fd && !fd.ok) why.push('屋裡滿了，手指拖到小屋的格子上：' + Q(fd) + '（拖之前 ' + Q(fd.k0) + '；要退回原位、說小屋滿了、屋頂不打開）');
            if (a.ok || !a.inBag || a.indoor !== r.max) why.push('屋裡 ' + r.max + ' 件時從背包拿出來沒被擋下：' + Q(a));
            if (!a.bubble) why.push('擋下的時候沒有說話');
            if (!b) why.push('地上沒有可以跨門的擺設');
            else if (b.m.ok || b.where !== 'ground' || b.indoor !== r.max) why.push('屋裡滿了，屋外的拖到小屋上還是進去了：' + Q(b));
            // 地上＋屋裡 80：收一件屋裡的、地上補到 80－23
            const c = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game, cg = await import('/src/modules/grade34/campgrid.js');
                Save.bagItem(g.indoor[0].id);
                __g34.screens.camp.refresh();
                const occ = {}; for (const t of g.items) occ[t.c + ',' + t.r] = t.id;
                for (const k of ['bottle', 'visitor']) if (g.fixed[k]) occ[g.map.places[k].cells[0] + ',' + g.map.places[k].cells[1]] = '@' + k;
                const bag = g.bag.filter(id => id !== ${Q(r.probe)});
                let n = g.items.length + g.indoor.length;
                for (const id of bag) {
                    if (n >= 80) break;
                    let cell = null;
                    for (let rr = 0; rr < g.map.rows && !cell; rr++) for (let cc = 0; cc < g.map.cols && !cell; cc++) if (!cg.whyNot(g.map, occ, cc, rr)) cell = { c: cc, r: rr };
                    if (!cell) break;
                    occ[cell.c + ',' + cell.r] = id;
                    const s = cg.spotOfCell(g.map, cell.c, cell.r); Save.placeItem(id, s.u, s.v); n++;
                }
                __g34.screens.camp.refresh();
                return { ground: g.items.length, indoor: g.indoor.length, placed: Save.placedCount() };
            })()`);
            await inHut();
            const d = await G(`(() => { g.decorate(true); const ok = g.takeOut(${Q(r.probe)}); return { ok, inBag: g.bag.indexOf(${Q(r.probe)}) >= 0, indoor: g.indoor.length, bubble: g.bubble && g.bubble.text }; })()`);
            await G('(g.decorate(false), true)');
            note(Q({ c, d }));
            if (c.ground + c.indoor !== 80 || c.indoor >= r.max) why.push('湊不到地上＋屋裡 80 件、屋裡少於 ' + r.max + '：' + Q(c));
            else if (d.ok || !d.inBag) why.push('地上 ' + c.ground + '＋屋裡 ' + c.indoor + '＝80，屋裡還是從背包拿出來了：' + Q(d));
            if (why.length) return why.join('；');
        });
        await step('hut', '小事 C：隊員走到小屋後面，小屋淡掉時真的透明（材質 transparent、opacity < 0.9，而且小屋畫到的地方有一大片顏色跟不透明時不一樣＝後面的東西透出來）', async () => {
            await outHut();
            const low = await G(`(() => { g.placeHero(19.5, 1.5); g.world.follow(null, null, { snap: true }); g.simulate(6); return g.world.faded.hut; })()`);       // 推 6 秒：淡到底、補間停了（還在補間時每一幀都會重設材質）
            const r = await call('hutSeeThrough');
            say('      淡到 ' + (low != null ? low.toFixed(2) : '-') + '｜材質 transparent ' + (r && r.transparent) + '、opacity ' + (r && r.opacity.toFixed(2)) + '｜小屋畫到的 ' + (r && r.hut) + ' 個像素裡，跟不透明時顏色不一樣的 ' + (r && r.through) + '｜隊員改到顏色的：淡掉時 ' + (r && r.hero) + '、不透明時 ' + (r && r.heroOpaque));
            if (SHOTS) await shotOf('C-小屋淡掉');
            await G('(g.placeHero(18.5, 9.5), g.world.follow(null, null, { snap: true }), g.simulate(3), true)');
            if (!r) return 'world.hut 是 null';
            const why = [];
            if (!(low < 0.9)) why.push('隊員在小屋後面，faded.hut 是 ' + low);
            if (!r.transparent || !(r.opacity < 0.9)) why.push('淡掉時材質 transparent ' + r.transparent + '、opacity ' + r.opacity + '（setFade 沒套到材質）');
            if (!r.held) why.push('量不透明那張時，world 的淡掉把材質改回去了（還在補間），量到的不算數');
            if (!(r.through >= 2000 && r.through >= 0.05 * r.hut)) why.push('小屋畫到的 ' + r.hut + ' 個像素裡，淡掉時跟不透明時顏色不一樣的只有 ' + r.through + '（要 ≥ 2000 而且 ≥ 5%，才算真的透出後面）');
            if (!(r.hero >= r.heroOpaque)) why.push('淡掉時隊員改到的像素（' + r.hero + '）比不透明時（' + r.heroOpaque + '）還少');
            if (why.length) return why.join('；');
        });
        await step('hut', '小事 C：小屋三個 mesh 的每一個三角形，邊沿 z 最長 ≤ 0.5（滾筒彎要切段）', async () => {
            const r = await call('hutZEdges');
            if (!r) return 'world.hut 是 null';
            say('      ' + Object.keys(r).map(k => k + ' ' + r[k].tris + ' 個三角形、最長 ' + r[k].max).join('｜'));
            const bad = Object.keys(r).filter(k => !(r[k].max <= 0.5 + 1e-6) || !(r[k].tris > 0));
            if (bad.length) return bad.map(k => k + ' 沿 z 最長 ' + r[k].max + '（' + r[k].tris + ' 個三角形）').join('；');
        });
        // 收尾：存檔清乾淨（後面的 hutSteps 用 g.items 挑兩件）
        await call('seed', true);
        await reopen();
        await outHut();
    }

    // 三塊花圃的站位（campmap.js 的 places.bedX.stand；2026-12-28 修正 5 從正前方 (7,4)、(18,12)、(6,7) 改到側邊）。
    // 「S7 花圃」那一步會先對一次地圖，不一樣就紅（這裡跟地圖各寫一份，免得地圖改了檢查還在量舊的地方）
    const BED_STANDS = { bedA: [10, 3], bedB: [15, 11], bedC: [9, 6] };
    const OLD_BED_STANDS = { bedA: [7, 4], bedB: [18, 12], bedC: [6, 7] };      // 修正 5 之前的正前方（變異檢查、「隊員蓋住格心」那一小項用）
    /**
     * 營地小屋與種花 S7（段名 garden，只在 3d、gl1 兩輪）：花圃和花畫出來了、draw call（種滿 ≤ 5、沒花剛好 1）、每一階每一種都有像素、
     * 五種開花的顏色真的不一樣、InstancedMesh 會跟著滾筒彎（跟一般 Mesh 比）、存檔改了 refresh 畫面跟著換（拔掉的不再畫）、
     * set 100 次不漏 geometry／texture、點花圃走到站位。擺滿 80 件＋小屋＋種滿的總量在 fullStep 之後（gardenFullStep）。
     */
    async function gardenSteps() {
        if (!is3d()) return;
        const walkTo = async (c, r) => {
            await G('g.tapCell(' + c + ',' + r + ')');
            await sleep(80);
            await G('g.arrive()');
            return until(async () => (await call('heroDist', c, r)) < 0.8, 4000);
        };
        await step('garden', 'S7 花圃：world.beds 在、world.flowers 在、三塊花圃是固定物（bedA／bedB／bedC）；站位跟這支的 BED_STANDS 一樣、在花圃側邊、面向花圃', async () => {
            const o = await G('({ beds: !!g.world.beds, flowers: !!g.world.flowers, fixed: ["bedA","bedB","bedC"].filter(id => !!g.world.fixed[id]), tri: g.world.beds ? g.world.beds.triangles : null, places: ["bedA","bedB","bedC"].map(id => ({ id, cells: g.map.places[id].cells, stand: g.map.places[id].stand, face: g.map.places[id].face })) })');
            note(JSON.stringify(o));
            // 修正 5：站位在花圃左邊或右邊那一欄、跟花圃的某一列同一列（不在正前方），面向花圃
            for (const p of o.places) {
                const s = p.stand, c = p.cells, want = BED_STANDS[p.id];
                if (s.join() !== want.join()) return p.id + ' 的站位是 (' + s + ')，這支的 BED_STANDS 寫 (' + want + ')';
                const side = s[0] === c[0] - 1 ? 'right' : s[0] === c[0] + c[2] ? 'left' : '';
                if (!side || s[1] < c[1] || s[1] >= c[1] + c[3]) return p.id + ' 的站位 (' + s + ') 不在花圃 ' + JSON.stringify(c) + ' 的側邊';
                if (p.face !== side) return p.id + ' 站在' + (side === 'left' ? '右' : '左') + '邊，面向 ' + p.face + '（要 ' + side + '）';
            }
            if (!o.beds) return 'world.beds 是 null';
            if (!o.flowers) return 'world.flowers 是 null（沒加 ?noflower 不該這樣）';
            if (o.fixed.length !== 3) return 'world.fixed 只有 ' + o.fixed.join('、');
            if (!(o.tri <= 400)) return '花圃三角形 ' + o.tri + '（要 ≤ 400）';
        });
        await step('garden', 'S7 花：沒有花時只多 1 個 draw call（花圃）；種滿 30 朵（五種三階段）時花＋花圃 ≤ 5、三角形 ≤ 3600', async () => {
            await call('seedGarden', 'empty');
            const e = await call('flowerCalls');
            await call('seedGarden', 'all');
            const a = await call('flowerCalls');
            say('      draw call：沒有花 ' + e.all + '／花圃也藏 ' + e.none + '（差 ' + (e.all - e.none) + '）；種滿 ' + a.all + '／花藏 ' + a.bedOnly + '／花圃也藏 ' + a.none + '（差 ' + (a.all - a.none) + '）｜'
                + '三角形 ' + JSON.stringify(a.info.triangles) + '｜數量 ' + JSON.stringify(a.info.count));
            const why = [];
            if (e.all - e.none !== 1) why.push('沒有花時花圃＋花多了 ' + (e.all - e.none) + ' 個 draw call（要剛好 1）');
            if (e.all !== e.bedOnly) why.push('沒有花時藏花還少了 ' + (e.all - e.bedOnly) + ' 個 draw call（數量 0 的不該畫）');
            if (!(a.all - a.none <= 5)) why.push('種滿時花＋花圃多了 ' + (a.all - a.none) + ' 個 draw call（要 ≤ 5）');
            if (a.info.plants !== 30) why.push('種滿只畫了 ' + a.info.plants + ' 朵');
            if (!(a.info.triangles.flowers <= 3600)) why.push('花的三角形 ' + a.info.triangles.flowers + '（要 ≤ 3600）');
            if (a.info.calls !== a.all - a.none) why.push('info.calls ' + a.info.calls + ' 跟量到的 ' + (a.all - a.none) + ' 不一樣');
            if (why.length) return why.join('；');
        });
        await step('garden', 'S7 花：只有小芽、只有花苞、只有開花三種存檔，每一種都真的畫出像素；種滿時花圃、莖、平開、杯形、花心各自都有像素', async () => {
            await walkTo(18, 9);
            await G('(g.world.setCam("far"), true)');
            await sleep(1200);
            const res = {}, why = [];
            for (const m of ['sprout', 'bud', 'bloom']) {
                await call('seedGarden', m);
                const p = await call('flowerPixels');
                res[m] = p;
                const flowerPx = p.stem + p.flat + p.cup + p.center;
                if (!(flowerPx > 200)) why.push(m + ' 只畫出 ' + flowerPx + ' 個像素');
                if (m === 'sprout' && (p.flat || p.cup || p.center)) why.push('只有小芽卻有花瓣或花心的像素：' + JSON.stringify(p));
                if (m === 'bud' && !(p.cup > 50)) why.push('只有花苞，杯形（花苞）只畫出 ' + p.cup + ' 個像素');
            }
            await call('seedGarden', 'all');
            const all = await call('flowerPixels');
            res.all = all;
            for (const k of ['bed', 'stem', 'flat', 'cup', 'center']) if (!(all[k] > 50)) why.push('種滿時 ' + k + ' 只畫出 ' + all[k] + ' 個像素');
            say('      像素（遠鏡頭）：' + Object.keys(res).map(k => k + ' ' + JSON.stringify(res[k])).join('｜'));
            if (SHOTS) await shotOf('garden-遠鏡頭種滿');
            await G('(g.world.setCam("mid"), true)');
            await sleep(600);
            if (why.length) return why.join('；');
        });
        await step('garden', 'S7 花：五種開花排一排，頭附近取樣的顏色兩兩都不一樣', async () => {
            await walkTo(BED_STANDS.bedA[0], BED_STANDS.bedA[1]);
            await G('(g.world.setCam("near"), true)');
            await sleep(1200);
            await call('seedGarden', 'row');
            const c = await call('flowerColors');
            if (!c || c.length !== 5) return '取樣到 ' + (c ? c.length : 0) + ' 朵（要 5）：' + JSON.stringify(c);
            say('      顏色：' + c.map(x => x.k + ' ' + JSON.stringify(x.rgb) + '（' + x.n + ' 點）').join('、'));
            const why = [];
            let min = 1e9, pair = '';
            for (const x of c) if (!x.rgb || x.n < 12) why.push(x.k + ' 頭附近只取到 ' + x.n + ' 個像素');
            for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
                if (!c[i].rgb || !c[j].rgb) continue;
                const d = Math.hypot(c[i].rgb[0] - c[j].rgb[0], c[i].rgb[1] - c[j].rgb[1], c[i].rgb[2] - c[j].rgb[2]);
                if (d < min) { min = d; pair = c[i].k + '／' + c[j].k; }
            }
            note('最接近的兩種 ' + pair + ' 差 ' + min.toFixed(1));
            if (min < 25) why.push('最接近的兩種 ' + pair + ' 顏色只差 ' + min.toFixed(1) + '（要 ≥ 25）');
            if (SHOTS) await shotOf('garden-五種開花');
            if (why.length) return why.join('；');
        });
        await step('garden', 'S7 花：材質走 kit（bent、編譯後有 uLogZ／uLogR）、frustumCulled 都是 false、InstancedMesh 跟一般 Mesh 同一個矩陣畫出來的位置一樣（遠鏡頭、種滿）', async () => {
            await call('seedGarden', 'all');
            await G('(g.world.setCam("far"), true)');
            await sleep(1200);
            const b = await call('flowerBend');
            if (!b) return 'world.flowers 是 null';
            say('      彎曲：' + JSON.stringify(b.parts) + '｜bent ' + b.bent + '｜uniforms ' + JSON.stringify(b.uniforms));
            const why = [];
            if (b.bent !== true) why.push('world.flowers.bent 是 ' + b.bent + '（有材質不是 kit 給的）');
            for (const k of Object.keys(b.culled)) if (b.culled[k] !== false) why.push(k + ' 的 frustumCulled 是 ' + b.culled[k]);
            for (const k of Object.keys(b.uniforms)) if (b.uniforms[k] !== true) why.push(k + ' 的材質編譯後沒有 uLogZ／uLogR');
            for (const k of Object.keys(b.parts)) {
                const p = b.parts[k];
                if (!(p.inst > 20)) why.push(k + ' 的 InstancedMesh 只畫出 ' + p.inst + ' 個像素');
                else if (p.diff > Math.max(8, p.inst * 0.05)) why.push(k + '：InstancedMesh ' + p.inst + '、一般 Mesh ' + p.mesh + ' 個像素，位置不一樣的 ' + p.diff + ' 個');
            }
            await G('(g.world.setCam("mid"), true)');
            await sleep(600);
            if (why.length) return why.join('；');
        });
        await step('garden', 'S7 花：存檔加一朵、長一階、拔掉（Save.pullFlower）之後 refresh，畫面跟著換；拔光 bedB 之後 bedB 的框裡沒有花的像素', async () => {
            await call('seedGarden', 'empty');
            const g0 = await G('g.world.flowers.info.count');
            await run(`(() => { const S = __g34.Save; S.setGarden({ seeds: {}, plots: { A0: { k: 'rose', at: Date.now(), g: 0 } }, ext: {} }); __g34.screens.camp.refresh(); return true; })()`);
            const g1 = await G('({ c: g.world.flowers.info.count, p: g.world.flowers.plants })');
            await run(`(() => { const S = __g34.Save, gd = S.garden(); gd.plots.A0 = { k: 'rose', at: Date.now() + 1, g: 2 }; S.setGarden(gd); __g34.screens.camp.refresh(); return true; })()`);
            const g2 = await G('({ c: g.world.flowers.info.count, p: g.world.flowers.plants })');
            const why = [];
            if (g0.stem !== 0) why.push('沒有花時莖還有 ' + g0.stem + ' 個');
            if (g1.c.stem !== 1 || g1.c.cup !== 0 || g1.p[0].g !== 0) why.push('加一朵小芽之後：' + JSON.stringify(g1));
            if (g2.c.stem !== 1 || g2.c.cup !== 2 || g2.c.center !== 1 || g2.p[0].g !== 2) why.push('長成玫瑰之後：' + JSON.stringify(g2) + '（要莖 1、杯形 2、花心 1）');
            await call('seedGarden', 'all');
            await walkTo(18, 9);
            await sleep(800);
            const before = await call('flowerPixelsIn', 'bedB');
            const pulled = await run(`(() => { const S = __g34.Save; let ok = 0; for (let i = 0; i < 10; i++) if (S.pullFlower('B' + i).ok) ok++; __g34.screens.camp.refresh(); return ok; })()`);
            const after = await call('flowerPixelsIn', 'bedB');
            const c3 = await G('({ c: g.world.flowers.info.count, n: g.world.flowers.plants.length, b: g.world.flowers.plants.filter(p => p.slot.charAt(0) === "B").length })');
            say('      加、長、拔：' + JSON.stringify({ g1: g1.c, g2: g2.c, before: before && before.px, pulled, after: after && after.px, c3 }));
            if (!before || !(before.px > 100)) why.push('拔之前 bedB 框裡只有 ' + (before ? before.px : '?') + ' 個花的像素（取樣位置不對）');
            if (pulled !== 10) why.push('pullFlower 成功 ' + pulled + ' 朵（要 10）');
            if (c3.n !== 20 || c3.b !== 0 || c3.c.stem !== 20) why.push('拔光 bedB 之後還剩：' + JSON.stringify(c3) + '（要 20 朵、bedB 0 朵、莖 20 個）');
            if (!after || after.px !== 0) why.push('拔光 bedB 之後 bedB 的框裡還有 ' + (after ? after.px : '?') + ' 個花的像素（舊的還畫著）');
            if (why.length) return why.join('；');
        });
        await step('garden', 'S7 花：set 100 次 renderer.info.memory 的 geometries、textures 不變', async () => {
            const m = await call('flowerMemory');
            if (!m) return 'world.flowers 是 null';
            say('      記憶體：前 ' + JSON.stringify(m.before) + '、後 ' + JSON.stringify(m.after));
            if (m.after.geometries > m.before.geometries || m.after.textures > m.before.textures) return 'set 100 次之後多了：' + JSON.stringify(m);
        });
        await step('garden', 'S7 花圃：用手指點 bedB、bedA、bedC → pick 是那一塊、隊員走到那一塊的站位', async () => {
            const stands = BED_STANDS;
            await call('seedGarden', 'all');
            // 平常的鏡頭（mid）：從 (18,9) 點 bedB；走到 bedC 的站位點 bedA；再從 bedA 的站位點 bedC（1024×768 的遠鏡頭也看不到整個營地，所以不用遠鏡頭）
            const from = { bedB: [18, 9], bedA: BED_STANDS.bedC };
            for (const id of ['bedB', 'bedA', 'bedC']) {
                if (from[id] && !(await walkTo(from[id][0], from[id][1]))) return '走不到 (' + from[id] + ')';
                await sleep(800);           // 鏡頭跟過來
                const p = await G('g.center(' + JSON.stringify(id) + ')');
                if (!p) return 'center(' + id + ') 是 null';
                if (p.x < 10 || p.y < 10 || p.x > WIDTH - 10 || p.y > HEIGHT - 10) return id + ' 的中心 (' + Math.round(p.x) + ',' + Math.round(p.y) + ') 不在畫面裡';
                const got = await G('g.world.pick({ x: ' + p.x + ', y: ' + p.y + ' })');
                if (got !== id) return 'pick ' + id + ' 的中心 (' + Math.round(p.x) + ',' + Math.round(p.y) + ') 拿到 ' + JSON.stringify(got);
                await finger.tap(p);
                if (!(await untilG('g.hero.walking || g.hero.path > 0', 1500))) return '點了 ' + id + '，隊員沒有開始走';
                await G('g.arrive()');
                const s = stands[id];
                if (!(await until(async () => (await call('heroDist', s[0], s[1])) < 0.8, 4000))) return '點了 ' + id + '，沒有走到 (' + s + ')（離 ' + (await call('heroDist', s[0], s[1])).toFixed(2) + ' 格）';
                await sleep(300);
                // S8 起：點到花圃中心＝點到那一格，走到了會開那一朵的卡（種滿）：關掉，下一塊的手指才不會點在暗底上
                await G('(g.decorate(false), true)');
            }
        });
        if (SHOTS) {
            await call('seedGarden', 'all');
            for (const id of ['bedA', 'bedB', 'bedC']) {
                await walkTo(BED_STANDS[id][0], BED_STANDS[id][1]);
                await G('(g.world.setCam("near"), true)');
                await sleep(1400);
                await shotOf('garden-' + id + '-近看');
            }
            await G('(g.world.setCam("mid"), true)');
            await sleep(600);
        }
    }
    // ---------- 營地小屋與種花 S8：種花、拔花、長大彈一下（3d、gl1 兩輪；段名 garden） ----------
    // 網頁裡的共用開頭：g、S（Save）、setG(plots, 袋子裡要剩幾顆)＝直接寫花的存檔再 refresh（種子記在一台假的裝置 s8check1：Σgot＝要剩的＋活著的花）、
    // cellOf(slot) → [c, r]、cellPx(slot)＝那一格附近「有花／花都藏起來」不一樣的像素（隊員不畫）
    const P8 = `const g = __g34.screens.camp.game, S = __g34.Save;
        const setG = (plots, free) => { let p = 0; for (const k in plots) if (plots[k] && !plots[k].x) p++; const got = free + p;
            S.setGarden({ seeds: got > 0 ? { s8check1: { got: got, n: 1, day: '', today: 0, prev: [] } } : {}, plots: plots, ext: {} }); __g34.screens.camp.refresh(); return S.seeds(); };
        const cellOf = slot => { const c = g.map.places['bed' + slot.charAt(0)].cells, i = +slot.slice(1); return [c[0] + i % c[2], c[1] + Math.floor(i / c[2])]; };
        const cellPx = slot => {
            const w = g.world, f = w.flowers, hr = w.hero.inner ? w.hero.inner.root : null, cr = cellOf(slot);
            if (!f) return null;
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            for (const dx of [0.1, 0.9]) for (const dz of [0.1, 0.9]) for (const h of [0.13, 0.9]) {
                const p = w.screenOfPoint(cr[0] + dx, cr[1] + dz, h);
                if (!p) return null;
                x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
            }
            const inside = (o, r) => { for (let q = o; q; q = q.parent) if (q === r) return true; return false; };
            const amb = w.ambient ? w.ambient.group : null, noHero = o => !(hr && inside(o, hr)) && !(amb && inside(o, amb));
            const s = __c.layerShots([noHero, o => noHero(o) && !inside(o, f.group)]), A = s.out[0], B = s.out[1], W = s.w, H = s.h, k = s.k;
            let n = 0;
            for (let y = Math.max(0, Math.floor(y0 * k)); y < Math.min(H, y1 * k); y++) for (let x = Math.max(0, Math.floor(x0 * k)); x < Math.min(W, x1 * k); x++) {
                const i = (y * W + x) * 4;
                if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24) n++;
            }
            return n;
        };`;
    const R8 = body => run('(async () => { ' + P8 + ' ' + body + ' })()');
    const S8_NO_SEED = '還沒有種子。過關會拿到種子，一天最多三包。';      // 2026-12-28 從「還沒有花種。過一關就會拿到一包花種。」改
    async function gardenS8Steps() {
        if (!is3d()) return;
        const walkTo = async (c, r) => {
            await G('g.tapCell(' + c + ',' + r + ')');
            await sleep(80);
            await G('g.arrive()');
            if (!(await until(async () => (await call('heroDist', c, r)) < 0.8, 4000))) return false;
            // 修正 3（2026-12-28）：到了之後鏡頭還在慢慢滑過去；等那一格在螢幕上 120 毫秒內動不到 0.5 像素才回（最多 3 秒）。
            // 以前 gl1 那一輪偶爾在鏡頭還沒停時量 slotCenter、再點下去，點到的已經是框（C0 開成「點一格來種花」）
            const at = () => G('(() => { const p = g.world.screenOfPoint(' + (c + 0.5) + ', ' + (r + 0.5) + ', 0); return p ? [p.x, p.y] : null; })()');
            let a = await at();
            for (let i = 0; i < 25; i++) { await sleep(120); const b = await at(); if (a && b && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.5) break; a = b; }
            return true;
        };
        /** 真的手指點一下 p，走一半就直接到（g.arrive），等面板。 */
        const tapAndArrive = async p => { await finger.tap(p); await sleep(80); await G('g.arrive()'); };
        /** 離 (c, r) 最近、現在空著放得下（＝走得到）的一格（這一輪地上的擺設每次不一樣）。 */
        const freeNear = (c, r) => R8(`const cg = await import('/src/modules/grade34/campgrid.js'), occ = {}; for (const t of g.items) occ[t.c + ',' + t.r] = t.id;
            let best = null; for (let y = 0; y < g.map.rows; y++) for (let x = 0; x < g.map.cols; x++) { if (cg.whyNot(g.map, occ, x, y)) continue; const d = Math.hypot(x - ${c}, y - ${r}); if (!best || d < best.d) best = { c: x, r: y, d }; } return best;`);
        const walkNear = async (c, r) => { const f = await freeNear(c, r); return f && (await walkTo(f.c, f.r)) ? f : null; };
        /** 螢幕上那一點 Pixi 打到的節點（往上 4 層的名字），面板的檢查失敗時看是誰接走了。 */
        const hitAt = p => run(`(() => { const ev = __g34.pixi.renderer.events, n0 = ev.rootBoundary.hitTest(${p.x}, ${p.y}); const out = []; for (let n = n0; n && out.length < 5; n = n.parent) out.push(n.label || n.name || '?'); return out.join('<'); })()`).catch(e => 'hitTest 失敗 ' + e.message);
        const onScreen = p => !!p && p.x > 4 && p.y > 4 && p.x < WIDTH - 4 && p.y < HEIGHT - 4;
        const closeG = async () => { await G('(g.decorate(false), true)'); await sleep(100); };
        const S8_KINDS = ['sunflower', 'tulip', 'cosmos', 'hibiscus', 'rose'];
        const NAME = { sunflower: '向日葵', tulip: '鬱金香', cosmos: '波斯菊', hibiscus: '扶桑花', rose: '玫瑰' };

        await step('garden', 'S8 種花：五種各種一格（真的手指點格子 → 選花面板 → 點那一種）：存檔是那一種、g=0、種子少一顆、面板關了、那一格多了花的像素、彈了一下', async () => {
            if ((await R8('return setG({}, 5);')) !== 5) return 'setG 之後袋子不是 5 顆';
            if (!(await walkTo(BED_STANDS.bedA[0], BED_STANDS.bedA[1]))) return '走不到 bedA 的站位 (' + BED_STANDS.bedA + ')';
            await sleep(900);
            const why = [], done = [];
            for (let i = 0; i < S8_KINDS.length; i++) {
                const kind = S8_KINDS[i];
                const slot = await G('(() => { for (let j = 0; j < 10; j++) { const s = "A" + j; if (g.garden.plants.some(p => p.slot === s)) continue; const p = g.slotCenter(s); if (p && g.slotAt(p.x, p.y) === s) return s; } return null; })()');
                if (!slot) { why.push('第 ' + (i + 1) + ' 種找不到點得到的空格'); break; }
                const p = await G('g.slotCenter(' + JSON.stringify(slot) + ')');
                const before = await R8('return cellPx(' + JSON.stringify(slot) + ');');
                const b0 = await G('g.garden.bounces');      // bounced 只留最近 60 個（S7 那幾步早就塞滿了），用總數比
                await tapAndArrive(p);
                if (!(await untilG('g.garden.which === "pick"', 3000))) { why.push('點 ' + slot + '（' + Math.round(p.x) + ',' + Math.round(p.y) + '）沒有開選花面板：' + JSON.stringify(await G('({ which: g.garden.which, last: g.garden.lastSlot, hint: g.garden.lastHint })'))); break; }
                const st = await G('g.garden');
                if (st.slot !== slot) why.push('點 ' + slot + '，面板記的是 ' + st.slot);
                if (st.seedsText !== '種子：' + (5 - i)) why.push('面板上寫「' + st.seedsText + '」（要「種子：' + (5 - i) + '」）');
                if (i === 0) await shotOf('S8-選花面板');
                const t = await G('g.gardenCenters().tiles[' + JSON.stringify(kind) + ']');
                if (!t) { why.push('面板上找不到 ' + kind + ' 那一顆'); break; }
                await finger.tap(t);
                if (!(await untilG('g.garden.which === null', 2000))) { why.push('點了 ' + kind + '，面板沒有關'); break; }
                await sleep(450);
                const after = await G('g.garden');
                const plot = after.plants.find(q => q.slot === slot);
                if (!plot || plot.k !== kind || plot.g !== 0) why.push(slot + ' 的存檔是 ' + JSON.stringify(plot) + '（要 ' + kind + '、g 0）');
                if (after.seeds !== 4 - i) why.push('種了 ' + (i + 1) + ' 朵，袋子剩 ' + after.seeds + '（要 ' + (4 - i) + '）');
                if (!(after.bounces === b0 + 1 && after.bounced[after.bounced.length - 1] === slot)) why.push(slot + ' 種下去沒有剛好彈它一下（彈了 ' + (after.bounces - b0) + ' 次、最後一個 ' + after.bounced[after.bounced.length - 1] + '）');
                const px = await R8('return cellPx(' + JSON.stringify(slot) + ');');
                if (!(px - before > 30)) why.push(slot + ' 種下去，那一格花的像素 ' + before + ' → ' + px + '（要多 30 以上）');
                done.push(slot + ' ' + kind + '（像素 ' + before + '→' + px + '）');
            }
            say('      種了：' + done.join('、'));
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 沒有種子：點空的一格 → 不開面板、隊員說怎麼拿種子、存檔不變', async () => {
            await R8('return setG({ A0: { k: "rose", at: Date.now(), g: 1 } }, 0);');
            const save0 = await run('JSON.stringify(__g34.Save.garden())');
            const p = await G('g.slotCenter("A1")');
            if (!onScreen(p)) return 'A1 不在畫面裡';
            const got = await G('g.slotAt(' + p.x + ',' + p.y + ')');
            if (got !== 'A1') return 'A1 的中心算成 ' + JSON.stringify(got);
            await tapAndArrive(p);
            await sleep(700);
            const st = await G('({ which: g.garden.which, hint: g.garden.lastHint, bubble: g.bubble ? g.bubble.text : null, seeds: g.garden.seeds })');
            await shotOf('S8-沒有種子');
            const save1 = await run('JSON.stringify(__g34.Save.garden())');
            const why = [];
            if (st.which !== null) why.push('沒有種子還開了面板（' + st.which + '）');
            if (st.hint !== S8_NO_SEED) why.push('隊員說的是「' + st.hint + '」');
            if (st.bubble !== S8_NO_SEED) why.push('泡泡上是 ' + JSON.stringify(st.bubble));
            if (save0 !== save1) why.push('存檔變了：' + save0 + ' → ' + save1);
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 一朵花的卡：名字、小芽／花苞／開花了、還要過幾關；小知識預設藏著（Daily.draft 關掉時），draft 才出現；點外面就關', async () => {
            await R8('return setG({ A0: { k: "tulip", at: Date.now(), g: 0 }, A1: { k: "sunflower", at: Date.now(), g: 1 }, A3: { k: "cosmos", at: Date.now(), g: 2 } }, 0);');
            const FACT = { tulip: '鬱金香的花晚上會合起來，白天再打開。', cosmos: '外圈一片一片像花瓣的，其實每一片都是一朵小花。', sunflower: '還是花苞的向日葵會跟著太陽轉，開花之後大多朝著東邊。' };
            const want = [
                { slot: 'A0', k: 'tulip', stage: '小芽', bloom: '再過 2 關就開花。', draft: false, shot: 'S8-卡-小芽' },
                { slot: 'A1', k: 'sunflower', stage: '花苞', bloom: '再過 1 關就開花。', draft: false },
                { slot: 'A3', k: 'cosmos', stage: '開花了', bloom: '已經長到最大了，會一直開著。', draft: true, shot: 'S8-卡-開花' },
                { slot: 'A0', k: 'tulip', stage: '小芽', bloom: '再過 2 關就開花。', draft: true }
            ];
            const why = [], draft0 = await run('__g34.Daily.draft');
            try {
                for (const w of want) {
                    await run('(__g34.Daily.draft = ' + w.draft + ', true)');
                    const p = await G('g.slotCenter(' + JSON.stringify(w.slot) + ')');
                    const sa = await G('g.slotAt(' + p.x + ',' + p.y + ')');
                    if (sa !== w.slot) { why.push(w.slot + ' 的中心算成 ' + JSON.stringify(sa)); continue; }
                    await tapAndArrive(p);
                    if (!(await untilG('g.garden.which === "card"', 3000))) { why.push('點 ' + w.slot + ' 沒有開卡（' + JSON.stringify(await G('g.garden.which')) + '）'); continue; }
                    const st = await G('g.garden');
                    if (st.slot !== w.slot || st.kind !== w.k) why.push('卡記的是 ' + st.slot + ' ' + st.kind);
                    if (st.name !== NAME[w.k]) why.push(w.slot + ' 名字「' + st.name + '」');
                    if (st.stage !== w.stage) why.push(w.slot + ' 階段「' + st.stage + '」（要「' + w.stage + '」）');
                    if (st.bloom !== w.bloom) why.push(w.slot + ' 寫「' + st.bloom + '」（要「' + w.bloom + '」）');
                    const factShown = st.fact === FACT[w.k];
                    if (w.draft !== factShown) why.push(w.slot + '（draft ' + w.draft + '）小知識' + (factShown ? '出現了' : '沒出現') + '：「' + st.fact + '」');
                    if (!w.draft && st.fact !== '') why.push(w.slot + ' 沒有 draft 時那一行是「' + st.fact + '」（2026-12-28 起要空白）');
                    if (w.shot) await shotOf(w.shot);
                    // 點外面（暗底）就關
                    const c = await G('g.gardenCenters()');
                    await finger.tap(c.outside);
                    if (!(await untilG('g.garden.which === null', 1500))) why.push('點卡外面（' + Math.round(c.outside.x) + ',' + Math.round(c.outside.y) + '）沒有關');
                    await sleep(150);
                }
            } finally { await run('(__g34.Daily.draft = ' + draft0 + ', true)'); }
            if (why.length) return why.join('；');
        });

        await step('garden', '2026-12-29 營地音效：種成功叫 plant、拔掉叫 pull（清單有檔就是新的檔，不是退回的木頭聲）；沒有種子種不下去＝不叫 plant', async () => {
            await R8('return setG({}, 2);');
            const n = await G('Object.assign({}, g.campSfx)');
            const ok = await G('g.plant("A0", "rose")');
            const a = await G('Object.assign({}, g.campSfx)');
            const pulled = await G('g.pull("A0")');
            const b = await G('Object.assign({}, g.campSfx)');
            await R8('return setG({}, 0);');
            const c0 = await G('g.campSfx.plant');
            const no = await G('g.plant("A1", "rose")');
            const c1 = await G('g.campSfx.plant');
            note(JSON.stringify({ n, a, b, ok, pulled, no, c0, c1 }));
            const why = [];
            if (ok !== true || a.last !== 'plant' || a.plant !== n.plant + 1 || a.lastFallback) why.push('種下去之後 campSfx 是 ' + JSON.stringify(a));
            if (pulled !== true || b.last !== 'pull' || b.pull !== n.pull + 1 || b.lastFallback) why.push('拔掉之後 campSfx 是 ' + JSON.stringify(b));
            if (no !== false || c1 !== c0) why.push('沒有種子還叫了 plant（' + c0 + ' → ' + c1 + '）');
            if (why.length) return why.join('；');
        });
        await step('garden', 'S8 拔花：要按兩次——按一次再按「不要」或 ✕ 什麼都不變；按兩次＝那一格沒有花、沒有花的像素、種子多一顆', async () => {
            await R8('return setG({ A2: { k: "rose", at: Date.now(), g: 2 } }, 0);');
            await sleep(500);
            const px0 = await R8('return cellPx("A2");');
            const save0 = await run('JSON.stringify(__g34.Save.garden())');
            const openCard = async () => {
                const p = await G('g.slotCenter("A2")');
                await tapAndArrive(p);
                return untilG('g.garden.which === "card"', 3000);
            };
            const why = [];
            // 1. 按一次 → 「不要」
            if (!(await openCard())) return 'A2 的卡沒有開';
            let c = await G('g.gardenCenters()');
            if (c.keep) why.push('還沒按「拔掉」，「不要」就出現了');
            await finger.tap(c.pull);
            await sleep(150);
            let st = await G('g.garden');
            if (!st.armed) why.push('按一次「拔掉」沒有進入確認');
            await shotOf('S8-拔掉確認');
            c = await G('g.gardenCenters()');
            if (!c.keep) why.push('按一次「拔掉」之後沒有「不要」');
            else { await finger.tap(c.keep); await sleep(150); }
            st = await G('g.garden');
            if (st.armed || st.which !== 'card') why.push('按「不要」之後：armed ' + st.armed + '、which ' + st.which + '（要不確認、卡還開著）');
            if ((await run('JSON.stringify(__g34.Save.garden())')) !== save0) why.push('按一次＋「不要」存檔就變了');
            // 2. 按一次 → ✕
            c = await G('g.gardenCenters()');
            await finger.tap(c.pull); await sleep(150);
            c = await G('g.gardenCenters()');
            await finger.tap(c.close);
            if (!(await untilG('g.garden.which === null', 1500))) why.push('按 ✕ 卡沒有關');
            if ((await run('JSON.stringify(__g34.Save.garden())')) !== save0) why.push('按一次＋✕ 存檔就變了');
            // 3. 再開：確認要從頭來（上一次按的那一下不算）
            if (!(await openCard())) return why.concat('第二次開 A2 的卡沒有開').join('；');
            st = await G('g.garden');
            if (st.armed) why.push('關掉再開，「拔掉」還在確認狀態（要從頭按兩次）');
            c = await G('g.gardenCenters()');
            await finger.tap(c.pull); await sleep(150);
            c = await G('g.gardenCenters()');
            await finger.tap(c.pull);
            if (!(await untilG('g.garden.which === null', 1500))) why.push('按兩次「拔掉」卡沒有關');
            await sleep(400);
            st = await G('g.garden');
            const px1 = await R8('return cellPx("A2");');
            if (st.plants.some(p => p.slot === 'A2')) why.push('按兩次之後 A2 還有花：' + JSON.stringify(st.plants));
            if (st.seeds !== 1) why.push('拔掉之後袋子 ' + st.seeds + ' 顆（要 1）');
            if (!(px0 > 50)) why.push('拔之前 A2 只有 ' + px0 + ' 個花的像素（取樣位置不對）');
            if (px1 !== 0) why.push('拔掉之後 A2 還有 ' + px1 + ' 個花的像素');
            say('      拔：像素 ' + px0 + ' → ' + px1 + '、袋子 ' + st.seeds);
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 三十格：每一格的土面中心點下去算到它自己（隊員站在站位上也一樣——2026-12-28 修正 3 起格心區比花頭、隊員優先；被擺設擋住的另外列）；空的格子真的手指點下去，選花面板記的是那一格；種滿時點花頭算到那一朵（花頭落在別格的格心區、或被隊員擋住的另外列）', async () => {
            await R8('return setG({}, 3);');
            const stands = BED_STANDS, why = [], hidden = [], fingered = [];
            for (const bed of ['bedA', 'bedB', 'bedC']) {
                if (!(await walkTo(stands[bed][0], stands[bed][1]))) { why.push('走不到 ' + bed + ' 的站位'); continue; }
                await sleep(900);
                for (let i = 0; i < 10; i++) {
                    const slot = bed.charAt(3) + i;
                    const p = await G('g.slotCenter(' + JSON.stringify(slot) + ')');
                    if (!onScreen(p)) { why.push(slot + ' 不在畫面裡'); continue; }
                    const r = await G('({ got: g.slotAt(' + p.x + ',' + p.y + '), pick: g.pick(' + p.x + ',' + p.y + ') })');
                    if (r.got === slot) {
                        await tapAndArrive(p);
                        if (!(await untilG('g.garden.which === "pick"', 3000))) { why.push('手指點 ' + slot + ' 沒有開選花面板'); continue; }
                        const at = await G('g.garden.slot');
                        if (at !== slot) why.push('手指點 ' + slot + '，面板記的是 ' + at);
                        const c = await G('g.gardenCenters()');
                        await finger.tap(c.outside);
                        if (!(await untilG('g.garden.which === null', 1500))) { why.push('點外面沒有關'); await closeG(); }
                        fingered.push(slot);
                    } else if (r.pick === 'hero') why.push(slot + ' 被隊員擋住（' + bed + ' 的站位，算成 ' + JSON.stringify(r.got) + '）');      // 2026-12-28 起不能再有
                    else if (r.pick && !/^bed/.test(r.pick)) hidden.push(slot + '（' + r.pick + ' 擋住）');      // 前面站著一件擺設：點到的是那一件（前面的先）
                    else why.push(slot + ' 的中心算成 ' + JSON.stringify(r.got) + '（pick ' + JSON.stringify(r.pick) + '）');
                }
            }
            // 最遠的那一塊：站在 bedC 的站位看 bedA（只算，不點）
            const far = [];
            const cs = BED_STANDS.bedC, csTxt = '從 bedC 的站位 (' + cs + ') 看，';
            if (await walkTo(cs[0], cs[1])) {
                await sleep(900);
                for (let i = 0; i < 10; i++) {
                    const slot = 'A' + i, p = await G('g.slotCenter(' + JSON.stringify(slot) + ')');
                    if (!onScreen(p)) { far.push(slot + ' 不在畫面'); continue; }
                    const r = await G('({ got: g.slotAt(' + p.x + ',' + p.y + '), pick: g.pick(' + p.x + ',' + p.y + ') })');
                    if (r.got === slot) continue;
                    if (r.pick === 'hero') why.push(csTxt + slot + ' 被隊員擋住（算成 ' + JSON.stringify(r.got) + '）');
                    else if (r.pick && !/^bed/.test(r.pick)) far.push(slot + '（' + r.pick + ' 擋住）');
                    else why.push(csTxt + slot + ' 算成 ' + JSON.stringify(r.got) + '（pick ' + JSON.stringify(r.pick) + '）');
                }
            } else why.push('走不到 bedC 的站位 (' + cs + ')');
            // 種滿：點每一朵花頭（莖頂往上一點）要算到那一朵
            await call('seedGarden', 'all');
            const heads = [];
            for (const bed of ['bedA', 'bedB', 'bedC']) {
                if (!(await walkTo(stands[bed][0], stands[bed][1]))) continue;
                await sleep(900);
                const res = await R8(`const out = []; for (let i = 0; i < 10; i++) { const slot = '${bed.charAt(3)}' + i, cr = cellOf(slot), pl = g.garden.plants.find(q => q.slot === slot);
                    const p = g.world.screenOfPoint(cr[0] + 0.5, cr[1] + 0.5, 0.13 + (pl.g === 0 ? 0.24 : 0.6));
                    const got = p ? g.slotAt(p.x, p.y) : 'offscreen', core = p ? g.coreAt(p.x, p.y) : null, w = got && got !== slot && got.length === 2 && got !== core ? g.garden.plants.find(q => q.slot === got) : null;
                    let geo = null;
                    if (w) { const wc = cellOf(got), ws = g.world.screenOfPoint(wc[0] + 0.5, wc[1] + 0.5, 0.13), wt = g.world.screenOfPoint(wc[0] + 0.5, wc[1] + 0.5, 0.13 + [0.3, 0.72, 0.72][w.g]), we = g.world.screenOfPoint(wc[0] + 0.72, wc[1] + 0.5, 0.13 + [0.3, 0.72, 0.72][w.g]), os = g.world.screenOfPoint(cr[0] + 0.5, cr[1] + 0.5, 0.13);
                        geo = { tap: [p.x, p.y].map(Math.round), mySoil: [os.x, os.y].map(Math.round), winSoil: [ws.x, ws.y].map(Math.round), winTop: [wt.x, wt.y].map(Math.round), r: Math.round(Math.hypot(we.x - wt.x, we.y - wt.y)) }; }
                    out.push({ slot, g: pl.g, got, core, pick: p ? g.pick(p.x, p.y) : null, geo }); } return out;`);
                for (const r of res) {
                    if (r.got === r.slot) continue;
                    // 修正 3（2026-12-28）：花頭剛好蓋在後一排的格心區上＝點到的是後一排那一格（格心區比花頭優先）；花頭其他地方和莖還點得到它（下面「修正 3」那一步量）
                    if (r.core && r.got === r.core) { heads.push(r.slot + '（花頭在 ' + r.got + ' 的格心區）'); continue; }
                    // 修正 3：隊員蓋在花頭上、那一點又不在任何格心區＝點到的是她（畫面上看到的也是她）；那朵花靠自己的格心區和沒被擋住的地方點得到（「修正 3 每一朵花都還點得到」量）
                    if (r.pick === 'hero' && r.got === undefined && !r.core) { heads.push(r.slot + '（隊員擋住）'); continue; }
                    if (r.pick === 'hero') { why.push('點 ' + r.slot + ' 的花頭被隊員擋住（算成 ' + JSON.stringify(r.got) + '）'); continue; }
                    if (r.pick && !/^bed/.test(r.pick)) { heads.push(r.slot + '（' + r.pick + ' 擋住）'); continue; }
                    // 前一排那一朵（根在螢幕上比較下面）長得高，花頭剛好蓋在這一朵的頭上：點到的是前面那一朵（畫面上看到的也是它）
                    if (r.geo && r.geo.winSoil[1] > r.geo.mySoil[1] + 5 && Math.hypot(r.geo.tap[0] - r.geo.winTop[0], r.geo.tap[1] - r.geo.winTop[1]) <= r.geo.r) { heads.push(r.slot + '（前面的 ' + r.got + ' 蓋住）'); continue; }
                    why.push('點 ' + r.slot + '（g ' + r.g + '）的花頭算成 ' + JSON.stringify(r.got) + '（pick ' + JSON.stringify(r.pick) + '）' + (r.geo ? JSON.stringify(r.geo) : ''));
                }
            }
            say('      手指點過 ' + fingered.length + ' 格｜被擺設擋住（站在那一塊的站位時）：' + (hidden.join('、') || '沒有') + '｜從 bedC 的站位看 bedA：' + (far.join('、') || '全部算對') + '｜種滿點花頭：' + (heads.join('、') || '全部算對'));
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 隊員站在那一塊的站位：三塊 × 十格，真的手指點每一格土面的中心，都開到那一格（空的開選花、種了開卡；擋在前面的擺設先收起來、做完放回去）；站位在側邊，隊員一格都不蓋到；她站在舊的正前方時蓋住的那一格中心照樣算格子（格心優先）', async () => {
            const stands = BED_STANDS, why = [], moved = [], heroOver = [];
            let opened = 0;
            try {
                for (const planted of [false, true]) {
                    // 種了的那一輪：每一格都種小芽（g 0，矮，不會蓋到後面那一格的土面中心）
                    if (planted) await R8('const p = {}; for (const b of "ABC") for (let i = 0; i < 10; i++) p[b + i] = { k: "tulip", at: Date.now(), g: 0 }; return setG(p, 3);');
                    else await R8('return setG({}, 3);');
                    for (const bed of ['bedA', 'bedB', 'bedC']) {
                        if (!(await walkTo(stands[bed][0], stands[bed][1]))) { why.push('走不到 ' + bed + ' 的站位'); continue; }
                        await sleep(700);
                        for (let i = 0; i < 10; i++) {
                            const slot = bed.charAt(3) + i;
                            let p = await G('g.slotCenter(' + JSON.stringify(slot) + ')');
                            if (!onScreen(p)) { why.push(slot + ' 不在畫面裡'); continue; }
                            let pk = await G('g.pick(' + p.x + ',' + p.y + ')');
                            if (pk && pk !== 'hero' && !/^bed/.test(pk) && (await G('!!g.items.find(t => t.id === ' + JSON.stringify(pk) + ')'))) {
                                const s = await run('__g34.Save.spot(' + JSON.stringify(pk) + ')');
                                await G('(g.stow(' + JSON.stringify(pk) + '), g.simulate(0.2), true)');
                                moved.push({ id: pk, s });
                                pk = await G('g.pick(' + p.x + ',' + p.y + ')');
                            }
                            if (pk === 'hero') heroOver.push(slot);
                            if (SHOTS && pk === 'hero') await shotOf('S8-隊員蓋住-' + slot + (planted ? '-種了' : '-空的') + '-點之前');
                            await finger.tap(p);
                            await sleep(80);
                            await G('g.arrive()');
                            const want = planted ? 'card' : 'pick';
                            if (!(await untilG('g.garden.which === ' + JSON.stringify(want), 2500))) { why.push((planted ? '種了：' : '空的：') + '手指點 ' + slot + '（pick ' + pk + '）沒有開' + (planted ? '卡' : '選花面板') + '：' + JSON.stringify(await G('({ which: g.garden.which, last: g.garden.lastSlot, bubble: g.bubble ? g.bubble.text : null })'))); continue; }
                            const at = await G('g.garden.slot');
                            if (at !== slot) why.push('手指點 ' + slot + '，開的是 ' + at);
                            else opened++;
                            if (SHOTS && pk === 'hero') { await sleep(400); await shotOf('S8-隊員蓋住-' + slot + (planted ? '-種了' : '-空的') + '-開了'); }
                            const c = await G('g.gardenCenters()');
                            await finger.tap(c.outside);
                            if (!(await untilG('g.garden.which === null', 1500))) { why.push('點外面沒有關'); await closeG(); }
                        }
                    }
                }
            } finally {
                if (moved.length) await run('(() => { const S = __g34.Save; for (const m of ' + JSON.stringify(moved) + ') if (m.s && !m.s.bag) S.placeItem(m.id, m.s.u, m.s.v); __g34.screens.camp.refresh(); return true; })()');
            }
            say('      開對 ' + opened + '／60 格（空的 30、種了 30）｜隊員蓋在格子中心上的：' + (heroOver.join('、') || '沒有') + '｜先收起來的擺設：' + (moved.map(m => m.id).join('、') || '沒有'));
            // 修正 5（2026-12-28）：站位改到側邊之後隊員不能再蓋到任何一格的中心（以前反過來要求「至少蓋到一格」，那是為了量到格心優先）。
            // 格心優先蓋在隊員身上的那條路改成另外量：把她放在舊的正前方（不是站位，鏡頭跟著她），前排中間那一格的中心 pick 是她、算出來的還是那一格
            if (heroOver.length) why.push('隊員站在側邊的站位還是蓋到格子中心：' + heroOver.join('、'));
            // 舊的正前方那三格現在可以擺東西：上面剛好有擺設就先收起來、量完放回去；量完隊員放回 bedC 的站位（不留在擋路的格子上）
            const legacy = await G(`(() => { const S = __g34.Save, olds = ${JSON.stringify(OLD_BED_STANDS)}, back = [], out = [];
                for (const id of Object.keys(olds)) for (const t of g.items) if (t.c === olds[id][0] && t.r === olds[id][1]) { back.push({ id: t.id, s: S.spot(t.id) }); g.stow(t.id); }
                g.simulate(0.2);
                for (const id of ['bedA', 'bedB', 'bedC']) { const o = olds[id], s = id.charAt(3) + '7';
                    g.placeHero(o[0] + 0.5, o[1] + 0.5); g.simulate(2.5); const p = g.slotCenter(s);
                    out.push({ s, focus: g.bedFocus.bed, pick: p ? g.pick(p.x, p.y) : null, got: p ? g.slotAt(p.x, p.y) : null }); }
                const cs = ${JSON.stringify(BED_STANDS.bedC)};
                g.placeHero(cs[0] + 0.5, cs[1] + 0.5);
                for (const b of back) if (b.s && !b.s.bag) S.placeItem(b.id, b.s.u, b.s.v);
                if (back.length) __g34.screens.camp.refresh();
                g.simulate(0.3);
                return out; })()`);
            for (const q of legacy) {
                if (q.focus) why.push('隊員在舊的正前方（不是站位）時鏡頭還對著 ' + q.focus);
                if (q.pick !== 'hero') why.push('（前提）隊員站在舊的正前方時 ' + q.s + ' 的中心 pick 是 ' + JSON.stringify(q.pick) + '（要是隊員，才量得到格心優先）');
                else if (q.got !== q.s) why.push('隊員蓋在 ' + q.s + ' 的中心上，算出來是 ' + JSON.stringify(q.got) + '（格心優先要是 ' + q.s + '）');
            }
            note('舊站位蓋格心：' + JSON.stringify(legacy));
            if (why.length) return why.join('；');
        });

        // ---------- 修正 3（2026-12-28）：格心區比花頭、隊員優先 ----------
        // 以前前排開了花或花苞、後排空著時，後排的土面中心在畫面上被前排的花頭蓋住，點了開成前排那朵花（後排每格的土面只有約六成點得到自己）；
        // 隊員站在站位時點她的頭也有一半會開到後排。規則：射線打在土面的那一點離某一格中心 ≤ slotCore（0.3 格）＝那一格；
        // 其他地方照畫面上最上面的東西（花頭→那朵花、隊員→隊員）。
        const S8_KIND5 = ['sunflower', 'tulip', 'cosmos', 'hibiscus', 'rose'];
        /** 前排的種法：empty 全空、full 三十格都開花、frontBloom 前排開花後排空、frontBud 前排花苞後排空、rand0..9 每一格隨機（空或五種×三階段，固定的亂數種子）。 */
        const comboPlots = name => {
            const p = {}, now = Date.now();
            let seed = name.indexOf('rand') === 0 ? 9973 * (1 + +name.slice(4)) : 1;
            const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
            for (const b of 'ABC') for (let i = 0; i < 10; i++) {
                const k = S8_KIND5[i % 5];
                if (name === 'full') p[b + i] = { k, at: now, g: 2 };
                else if (name === 'frontBloom' && i >= 5) p[b + i] = { k, at: now, g: 2 };
                else if (name === 'frontBud' && i >= 5) p[b + i] = { k, at: now, g: 1 };
                else if (name.indexOf('rand') === 0) { const v = Math.floor(rnd() * 16); if (v < 15) p[b + i] = { k: S8_KIND5[v % 5], at: now, g: Math.floor(v / 5) }; }
            }
            return p;
        };
        const COMBOS = ['empty', 'full', 'frontBloom', 'frontBud'].concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => 'rand' + i));
        const BED_STAND = BED_STANDS;
        /** 那一塊站位前後會擋住格子中心的擺設先收起來（記在 moved，做完放回去）。 */
        const clearBedItems = async (bed, moved) => {
            for (let i = 0; i < 10; i++) {
                const slot = bed.charAt(3) + i, p = await G('g.slotCenter(' + JSON.stringify(slot) + ')');
                if (!onScreen(p)) continue;
                const pk = await G('g.pick(' + p.x + ',' + p.y + ')');
                if (pk && pk !== 'hero' && !/^bed/.test(pk) && (await G('!!g.items.find(t => t.id === ' + JSON.stringify(pk) + ')'))) {
                    moved.push({ id: pk, s: await run('__g34.Save.spot(' + JSON.stringify(pk) + ')') });
                    await G('(g.stow(' + JSON.stringify(pk) + '), g.simulate(0.2), true)');
                    i--;            // 同一格再看一次（後面可能還有一件）
                }
            }
        };
        const putBack = async moved => { if (moved.length) await run('(() => { const S = __g34.Save; for (const m of ' + JSON.stringify(moved) + ') if (m.s && !m.s.bag) S.placeItem(m.id, m.s.u, m.s.v); __g34.screens.camp.refresh(); return true; })()'); };

        await step('garden', '修正 3 格心優先：三塊 × 十格 × 14 種前排的種法（全空、全開花、前排開花後排空、前排花苞後排空、隨機 10 種），隊員站在站位，真的手指點每一格土面中心都開到那一格（空的→選花、有花→那朵花的卡）', async () => {
            const why = [], moved = [];
            let opened = 0, total = 0;
            try {
                for (const combo of COMBOS) {
                    const plots = comboPlots(combo);
                    await R8('return setG(' + JSON.stringify(plots) + ', 9);');
                    for (const bed of ['bedA', 'bedB', 'bedC']) {
                        const st = BED_STAND[bed];
                        if (!(await walkTo(st[0], st[1]))) { why.push(combo + '：走不到 ' + bed + ' 的站位'); continue; }
                        await sleep(700);           // 鏡頭跟過來、停穩（格子中心的螢幕位置要在點之前算）
                        if (combo === COMBOS[0]) await clearBedItems(bed, moved);
                        for (let i = 0; i < 10; i++) {
                            const slot = bed.charAt(3) + i, want = plots[slot] ? 'card' : 'pick';
                            const p = await G('g.slotCenter(' + JSON.stringify(slot) + ')');
                            total++;
                            if (!onScreen(p)) { why.push(combo + ' ' + slot + ' 不在畫面裡'); continue; }
                            const sa = await G('g.slotAt(' + p.x + ',' + p.y + ')');
                            if (sa !== slot) { why.push(combo + ' ' + slot + ' 的中心算成 ' + JSON.stringify(sa) + '（pick ' + JSON.stringify(await G('g.pick(' + p.x + ',' + p.y + ')')) + '）'); continue; }
                            await finger.tap(p);
                            await sleep(40);
                            await G('g.arrive()');
                            if (!(await untilG('g.garden.which === ' + JSON.stringify(want), 2000))) { why.push(combo + ' 手指點 ' + slot + ' 沒有開' + (want === 'card' ? '卡' : '選花面板') + '（' + JSON.stringify(await G('({ which: g.garden.which, last: g.garden.lastSlot })')) + '）'); await closeG(); continue; }
                            const at = await G('g.garden.slot');
                            if (at !== slot) why.push(combo + ' 手指點 ' + slot + '，開的是 ' + at); else opened++;
                            await closeG();
                        }
                    }
                    if (why.length > 12) break;
                }
                // 佈置模式不變：點後排的格心（前排開著花）＝說不能搬、不開面板
                await R8('return setG(' + JSON.stringify(comboPlots('frontBloom')) + ', 9);');
                if (!(await walkTo(BED_STANDS.bedA[0], BED_STANDS.bedA[1]))) why.push('佈置：走不到 bedA 的站位');
                else {
                    await sleep(400);
                    await G('g.decorate(true)'); await sleep(900);
                    const p = await G('g.slotCenter("A2")'), f0 = await G('g.fixedTaps');
                    await finger.tap(p); await sleep(300);
                    const d = await G('({ which: g.garden.which, fixed: g.fixedTaps, bubble: g.bubble ? g.bubble.text : null })');
                    await G('g.decorate(false)'); await sleep(300);
                    if (d.which !== null) why.push('佈置模式點 A2 的格心開了面板 ' + d.which);
                    if (d.fixed !== f0 + 1) why.push('佈置模式點 A2 的格心沒有說「不能搬」（fixedTaps ' + f0 + '→' + d.fixed + '、泡泡 ' + JSON.stringify(d.bubble) + '）');
                }
            } finally { await putBack(moved); }
            say('      開對 ' + opened + '／' + total + ' 格（' + COMBOS.length + ' 種種法 × 30）｜先收起來的擺設：' + (moved.map(m => m.id).join('、') || '沒有'));
            if (why.length) return why.join('；');
        });

        await step('garden', '修正 3 每一朵花都還點得到：種滿開花、種滿花苞，隊員站在站位，每一朵在螢幕上「莖＋花頭」的範圍裡算到它自己的 ≥ 900 平方像素而且 ≥ 35%', async () => {
            const why = [], rows = [], moved = [];
            let minArea = 1e9, minFrac = 1, minAt = '';
            try {
                for (const g0 of [2, 1]) {
                    const plots = {}; for (const b of 'ABC') for (let i = 0; i < 10; i++) plots[b + i] = { k: S8_KIND5[i % 5], at: Date.now(), g: g0 };
                    await R8('return setG(' + JSON.stringify(plots) + ', 0);');
                    for (const bed of ['bedA', 'bedB', 'bedC']) {
                        const st = BED_STAND[bed];
                        if (!(await walkTo(st[0], st[1]))) { why.push('走不到 ' + bed + ' 的站位'); continue; }
                        await sleep(600);
                        await clearBedItems(bed, moved);
                        const res = await R8(`const b = '${bed.charAt(3)}', TOP = [0.3, 0.72, 0.72], w = g.world, pc = g.map.places['bed' + b].cells, per = {}, caps = [];
                            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
                            for (const cx of [pc[0], pc[0] + pc[2]]) for (const cz of [pc[1], pc[1] + pc[3]]) for (const h of [0, 1]) { const p = w.screenOfPoint(cx, cz, h); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
                            for (let i = 0; i < 10; i++) { const s = b + i, cr = cellOf(s), pl = g.garden.plants.find(q => q.slot === s);
                                const a = w.screenOfPoint(cr[0] + 0.5, cr[1] + 0.5, 0.18), t = w.screenOfPoint(cr[0] + 0.5, cr[1] + 0.5, 0.13 + TOP[pl.g]), e = w.screenOfPoint(cr[0] + 0.72, cr[1] + 0.5, 0.13 + TOP[pl.g]);
                                caps.push({ s, a, t, r: Math.hypot(e.x - t.x, e.y - t.y) }); per[s] = { cap: 0, ok: 0 }; }
                            const seg = (p, a, q) => { const dx = q.x - a.x, dy = q.y - a.y, L = dx * dx + dy * dy, u = L > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0; return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy); };
                            const STEP = 3;
                            for (let y = Math.max(0, y0); y < Math.min(innerHeight, y1); y += STEP) for (let x = Math.max(0, x0); x < Math.min(innerWidth, x1); x += STEP) {
                                let got;
                                for (const c of caps) { if (Math.min(Math.hypot(x - c.t.x, y - c.t.y), seg({ x, y }, c.a, c.t) + c.r * 0.55) > c.r) continue;
                                    if (got === undefined) got = g.slotAt(x, y) || null;
                                    per[c.s].cap += STEP * STEP; if (got === c.s) per[c.s].ok += STEP * STEP; }
                            }
                            return per;`);
                        for (const s in res) {
                            const r = res[s], frac = r.cap ? r.ok / r.cap : 0;
                            if (r.ok < minArea) { minArea = r.ok; minAt = s + '（' + (g0 === 2 ? '開花' : '花苞') + '）'; }
                            if (frac < minFrac) minFrac = frac;
                            if (r.ok < 900 || frac < 0.35) why.push((g0 === 2 ? '開花' : '花苞') + ' ' + s + ' 點得到自己的只有 ' + r.ok + ' 平方像素（範圍 ' + r.cap + '，' + Math.round(frac * 100) + '%）');
                        }
                        rows.push(bed + (g0 === 2 ? '開花' : '花苞') + ' ' + Object.keys(res).map(s => s + ' ' + res[s].ok + '/' + res[s].cap).join(' '));
                    }
                }
            } finally { await putBack(moved); }
            say('      每一朵算到自己最少 ' + minArea + ' 平方像素（' + minAt + '）、最少 ' + Math.round(minFrac * 100) + '%');
            note(rows.join('｜'));
            if (why.length) return why.join('；');
        });

        await step('garden', '修正 3 隊員站在站位：她身上（只畫她的像素，每 3 像素取一點、pick 是她的）不在任何格心區的點都算點到她；印她身上算她的比例（改之前約四成）', async () => {
            const why = [], rows = [];
            let n = 0, hero = 0, outN = 0, outHero = 0;
            for (const combo of ['frontBloom', 'empty', 'full', 'frontBud']) {
                await R8('return setG(' + JSON.stringify(comboPlots(combo)) + ', 0);');
                for (const bed of ['bedA', 'bedB', 'bedC']) {
                    const st = BED_STAND[bed];
                    if (!(await walkTo(st[0], st[1]))) { why.push('走不到 ' + bed + ' 的站位'); continue; }
                    await sleep(500);
                    const r = await R8(`const w = g.world, hr = w.hero.inner.root, inside = o => { for (let p = o; p; p = p.parent) if (p === hr) return true; return false; };
                        const sh = __c.layerShots([() => false, o => inside(o) && o.renderOrder >= 0]), A = sh.out[0], B = sh.out[1], W = sh.w, H = sh.h, k = sh.k;
                        let n = 0, hero = 0, outN = 0, outHero = 0; const bad = [];
                        for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) { const i = (y * W + x) * 4;
                            if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) + Math.abs(A[i + 3] - B[i + 3]) <= 40) continue;
                            const gx = x / k, gy = y / k; if (g.pick(gx, gy) !== 'hero') continue;
                            n++; const got = g.slotAt(gx, gy), core = g.coreAt(gx, gy);
                            if (got === undefined) hero++;
                            if (!core) { outN++; if (got === undefined) outHero++; else if (bad.length < 3) bad.push([Math.round(gx), Math.round(gy), got]); }
                            else if (got !== core && bad.length < 3) bad.push([Math.round(gx), Math.round(gy), got, 'core ' + core]);
                        }
                        return { n, hero, outN, outHero, bad };`);
                    n += r.n; hero += r.hero; outN += r.outN; outHero += r.outHero;
                    rows.push(combo + ' ' + bed + ' ' + r.hero + '/' + r.n);
                    if (r.n < 100) why.push(combo + ' ' + bed + '：她身上只取到 ' + r.n + ' 點');
                    if (r.outHero !== r.outN || r.bad.length) why.push(combo + ' ' + bed + '：格心區外 ' + r.outN + ' 點有 ' + r.outHero + ' 點算她；不對的例子（螢幕 x、y、算成、在哪一格的格心區）' + JSON.stringify(r.bad));
                }
            }
            const ratio = n ? hero / n : 0;
            say('      她身上 ' + n + ' 點，算她的 ' + hero + '（' + Math.round(ratio * 100) + '%；格心區外 ' + outHero + '／' + outN + '）');
            note(rows.join('｜'));
            if (!(ratio >= 0.6)) why.push('她身上算她的只有 ' + Math.round(ratio * 100) + '%（要 ≥ 60%）');
            if (why.length) return why.join('；');
        });

        // ---------- 修正 5（2026-12-28）：站位在花圃側邊、站到了鏡頭對準花圃中心 ----------
        // 量法：完整畫一張，再把那一朵的 instance（莖＋花頭，或只有花頭）縮成 0 畫一張，兩張不一樣的像素＝畫面上看得到的那一朵
        // （被隊員、別的花、擺設擋住的部分本來就不在裡面）；每 2 個 CSS 像素取一點，問 g.slotAt（跟手指點下去同一條路）開到哪一格。
        // 修正 3 那一步量的是幾何範圍（莖＋花頭的膠囊，被擋住的也算進去），這一步量的是真的看得到的。小東西（蝴蝶、落葉、小鳥）不畫。
        // 回 { 格子: { g, vis 看得到幾點, ok 開到自己幾點, hero 點到隊員幾點, other { 開到哪: 幾點 }, pts（head 時：開到自己的點） } }
        const visibleTaps = (bed, head) => R8(`const b = '${bed.charAt(3)}', head = ${head ? 'true' : 'false'}, w = g.world, f = w.flowers, T = w.THREE, cv = w.stage.canvas, out = {};
            if (!f) return null;
            const amb = w.ambient ? w.ambient.group : null, inside = (o, r) => { for (let q = o; q; q = q.parent) if (q === r) return true; return false; };
            const hr = w.hero && w.hero.inner ? w.hero.inner.root : null;
            const list = [], keep = [];
            w.scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { list.push(o); keep.push(o.layers.mask); } });
            const Z = new T.Matrix4().makeScale(0, 0, 0), M = new T.Matrix4();
            const grab = () => { const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, t.width, t.height).data; };
            try {
                list.forEach(o => o.layers.set(amb && inside(o, amb) ? 1 : 0));
                w.frame(0, { render: true });
                const A = grab(), W = cv.width, H = cv.height, k = W / innerWidth, S = Math.max(1, Math.round(2 * k));
                for (let i = 0; i < 10; i++) {
                    const s = b + i, ix = f.indexOf(s);
                    if (!ix) continue;
                    const saved = [], put = (m, j) => { if (!(j >= 0)) return; m.getMatrixAt(j, M); saved.push([m, j, M.clone()]); m.setMatrixAt(j, Z); m.instanceMatrix.needsUpdate = true; };
                    if (!head) put(f.meshes.stem, ix.stem);
                    ix.flat.forEach(j => put(f.meshes.flat, j)); ix.cup.forEach(j => put(f.meshes.cup, j)); put(f.meshes.center, ix.center);
                    w.stage.render(w.camera);
                    const B = grab();
                    // head 時另外把隊員藏起來再比一次（藏著的完整花頭 A2−B2）：完整花頭裡看不到的點＝被隊員蓋住（藏的只有隊員，所以差別只會是她）
                    let A2 = null, B2 = null;
                    if (head && hr) { const v0 = hr.visible; hr.visible = false; w.stage.render(w.camera); B2 = grab(); hr.visible = v0; }
                    saved.forEach(q => { q[0].setMatrixAt(q[1], q[2]); q[0].instanceMatrix.needsUpdate = true; });
                    if (B2) { const v0 = hr.visible; hr.visible = false; w.stage.render(w.camera); A2 = grab(); hr.visible = v0; }
                    const r = { g: ix.g, vis: 0, ok: 0, hero: 0, other: {}, pts: [], full: 0, blocked: 0 };
                    const dif = (P, Q, q) => Math.abs(P[q] - Q[q]) + Math.abs(P[q + 1] - Q[q + 1]) + Math.abs(P[q + 2] - Q[q + 2]) > 24;
                    for (let y = 0; y < H; y += S) for (let x = 0; x < W; x += S) {
                        const q = (y * W + x) * 4;
                        if (A2 && dif(A2, B2, q)) { r.full++; if (!dif(A, B, q)) r.blocked++; }
                        if (!dif(A, B, q)) continue;
                        const gx = x / k, gy = y / k, got = g.slotAt(gx, gy);
                        r.vis++;
                        if (got === s) { r.ok++; if (head) r.pts.push([gx, gy]); }
                        else if (got === undefined && g.pick(gx, gy) === 'hero') r.hero++;
                        else { const key = got === undefined ? 'pick:' + g.pick(gx, gy) : String(got); r.other[key] = (r.other[key] || 0) + 1; }
                    }
                    if (!head) { delete r.pts; delete r.full; delete r.blocked; }
                    out[s] = r;
                }
            } finally { list.forEach((o, i) => { o.layers.mask = keep[i]; }); w.frame(0, { render: true }); }
            return out;`);
        /** 三十格都種、同一階段；kind 'mix'＝五種輪流（A0 向日葵、A1 鬱金香…），其他＝全部那一種 */
        const fullPlots = (g0, kind) => { const p = {}; for (const b of 'ABC') for (let i = 0; i < 10; i++) p[b + i] = { k: kind && kind !== 'mix' ? kind : S8_KIND5[i % 5], at: Date.now(), g: g0 }; return p; };
        const VIS_MIN = 10;         // 看得到的點少於這個（每點 2×2 CSS 像素）＝等於看不到
        const VIS_FRAC = 0.4;       // 看得到的部分點下去開到自己的比例下限（修正 5 的目標）
        const HEAD_BLOCK_MAX = 0;   // 前排中間那一朵的花頭被隊員蓋住的比例上限（側邊站位量到 0；站在正前方時是大半朵）
        /** 鏡頭現在看的點、那一塊花圃中心夾在地圖邊以內的點（world3d 的 CAM_MARGIN 是 3）、兩個差多遠 */
        const focusInfo = bed => G(`(() => { const c = g.camera, f = g.bedFocus, p = ${bed ? 'g.map.places[' + JSON.stringify(bed) + '].cells' : 'null'}, h = g.hero;
            const fit = (v, n) => Math.max(3, Math.min(n - 3, v)), cx = p ? fit(p[0] + p[2] / 2, g.map.cols) : null, cy = p ? fit(p[1] + p[3] / 2, g.map.rows) : null, hx = fit(h.x, g.map.cols), hy = fit(h.y, g.map.rows);
            return { bed: f.bed, count: f.count, cam: [c.x, c.y], mode: c.mode, toBed: p ? Math.hypot(c.x - cx, c.y - cy) : null, toHero: Math.hypot(c.x - hx, c.y - hy), hero: [h.x, h.y], walking: h.walking || h.path > 0, facing: h.facing }; })()`);
        /** 花圃四周兩格以內的擺設先收起來（記在 moved，做完 putBack 放回去）：這兩步量的是花跟隊員、花跟花，
         *  前面站著一件擺設時點到的是那一件（點擊的框補到 minItemBox，比畫出來的大），那是另一件事（S8 三十格那一步另外列「被擺設擋住」） */
        const clearNearBed = async (bed, moved) => {
            const got = await G(`(() => { const S = __g34.Save, c = g.map.places[${JSON.stringify(bed)}].cells, out = [];
                for (const t of g.items.slice()) if (t.c >= c[0] - 2 && t.c < c[0] + c[2] + 2 && t.r >= c[1] - 2 && t.r < c[1] + c[3] + 2) { out.push({ id: t.id, s: S.spot(t.id) }); g.stow(t.id); }
                g.simulate(0.2); return out; })()`);
            for (const m of got) moved.push(m);
        };
        /** 等鏡頭停下來（120 毫秒內動不到 0.002 格，最多 ms 毫秒） */
        const camSettle = async (ms = 3000) => {
            let a = await G('[g.camera.x, g.camera.y]');
            for (let t = 0; t < ms; t += 120) { await sleep(120); const b = await G('[g.camera.x, g.camera.y]'); if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.002) return true; a = b; }
            return false;
        };

        await step('garden', '修正 5 鏡頭：點花圃走到側邊的站位，走的時候跟著隊員、到了面向花圃、鏡頭慢慢對準那一塊的中心；選花面板開著照樣對著；走開、換佈置、離開營地＝馬上回去跟隊員；佈置收起來還站在站位＝再對準', async () => {
            const why = [], log = [];
            await R8('return setG({}, 3);');
            // 走開去的那一格：離三塊花圃都遠、上面沒有擺設的空草地
            const away0 = await G('(() => { for (const [c, r] of [[12, 9], [12, 10], [13, 9], [11, 9], [13, 10], [12, 8]]) if (!g.items.some(t => t.c === c && t.r === r)) return [c, r]; return null; })()');
            if (!away0) return '找不到一格空草地可以走開去';
            const [ac, ar] = away0;
            for (const bed of ['bedA', 'bedB', 'bedC']) {
                const st = BED_STANDS[bed], face = await G('g.map.places[' + JSON.stringify(bed) + '].face');
                // 先走到離站位遠一點的空地（鏡頭跟著隊員），再點花圃的中心
                // （花圃的正中間剛好在兩列中間的框上，點框不會走過去，所以點後排中間那一格）
                await G('g.placeHero(' + (ac + 0.5) + ', ' + (ar + 0.5) + ')'); await G('g.simulate(2.5)'); await camSettle();
                const slot = bed.charAt(3) + '2', p = await G('g.slotCenter(' + JSON.stringify(slot) + ')');
                if (onScreen(p) && (await G('g.slotAt(' + p.x + ',' + p.y + ')')) === slot) await finger.tap(p);
                else { note(bed + '：' + slot + ' 在畫面上點不到（' + JSON.stringify(p) + '），改用 tapSlot'); await G('g.tapSlot(' + JSON.stringify(slot) + ')'); }
                await sleep(60);
                const mid = await focusInfo(bed);
                if (mid.bed) why.push(bed + '：還在走（' + JSON.stringify(mid.hero) + '）鏡頭就對著 ' + mid.bed);
                await G('g.arrive()');
                if (!(await until(async () => (await call('heroDist', st[0], st[1])) < 0.05, 4000))) { why.push(bed + '：沒有走到站位 (' + st + ')'); await closeG(); continue; }
                await camSettle();
                const at = await focusInfo(bed);
                log.push(bed + ' 到了：鏡頭 ' + at.cam.map(v => v.toFixed(2)) + '、離花圃中心 ' + at.toBed.toFixed(3) + '、面向 ' + at.facing);
                if (at.bed !== bed) why.push(bed + '：站到站位之後 bedFocus 是 ' + JSON.stringify(at.bed));
                if (!(at.toBed <= 0.05)) why.push(bed + '：站到站位之後鏡頭離花圃中心 ' + at.toBed.toFixed(2) + ' 格（要 ≤ 0.05）');
                if (at.facing !== face) why.push(bed + '：到了面向 ' + at.facing + '（要 ' + face + '）');
                // 點中心開了面板（空的、袋子有種子＝選花）：面板開著鏡頭照樣對著花圃
                const pn = await G('g.garden.which');
                if (pn) { await G('g.simulate(1)'); const q = await focusInfo(bed); if (q.bed !== bed || !(q.toBed <= 0.05)) why.push(bed + '：面板（' + pn + '）開著時鏡頭沒有對著花圃：' + JSON.stringify(q)); await closeG(); }
                // 走開：一開始走鏡頭就不再對著花圃，走到了跟著隊員
                await G('g.tapCell(' + ac + ', ' + ar + ')');
                await G('g.simulate(0.05)');
                const go = await focusInfo(bed);
                if (go.bed) why.push(bed + '：開始走開了鏡頭還對著 ' + go.bed);
                await G('g.arrive()');
                await until(async () => (await call('heroDist', ac, ar)) < 0.05, 4000);
                await camSettle();
                const away = await focusInfo(bed);
                log.push(bed + ' 走開：離隊員 ' + away.toHero.toFixed(3));
                if (away.bed || !(away.toHero <= 0.05)) why.push(bed + '：走開之後鏡頭沒有回去跟隊員：' + JSON.stringify(away));
            }
            // 佈置：站在 bedA 的站位換佈置＝鏡頭不對著花圃；收起來還站在那裡＝再對準
            const sa = BED_STANDS.bedA;
            await G('g.placeHero(' + (sa[0] + 0.5) + ', ' + (sa[1] + 0.5) + ')'); await G('g.simulate(2.5)');
            const s0 = await focusInfo('bedA');
            if (s0.bed !== 'bedA') why.push('（前提）放到 bedA 的站位、停著，bedFocus 是 ' + JSON.stringify(s0.bed));
            await G('g.decorate(true)'); await G('g.simulate(0.1)');
            const dec = await focusInfo('bedA');
            if (dec.bed) why.push('換佈置之後 bedFocus 還是 ' + dec.bed);
            await G('g.decorate(false)'); await G('g.simulate(2.5)');
            const back = await focusInfo('bedA');
            if (back.bed !== 'bedA' || !(back.toBed <= 0.05)) why.push('佈置收起來、還站在 bedA 的站位，鏡頭沒有再對準：' + JSON.stringify(back));
            // 離開營地：營地關掉的那一刻就放掉；回來的時候隊員不在站位＝跟著隊員
            await run('__g34.nav.show("hub")'); await sleep(300);
            const off = await G('g.bedFocus.bed');
            if (off) why.push('離開營地之後 bedFocus 還是 ' + off);
            await run('__g34.nav.show("camp")'); await sleep(1500);
            await G('g.simulate(2.5)');
            const re = await focusInfo(null);
            const reAt = await G('(() => { const h = g.hero; for (const id of ["bedA","bedB","bedC"]) { const s = g.map.places[id].stand; if (Math.abs(h.x - s[0] - 0.5) < 0.05 && Math.abs(h.y - s[1] - 0.5) < 0.05) return id; } return null; })()');
            log.push('回到營地：隊員 ' + re.hero.map(v => v.toFixed(2)) + '、在站位 ' + reAt + '、bedFocus ' + re.bed);
            if (re.bed !== reAt) why.push('回到營地：隊員在 ' + JSON.stringify(reAt) + ' 的站位，bedFocus 卻是 ' + JSON.stringify(re.bed));
            if (!reAt && !(re.toHero <= 0.05)) why.push('回到營地：鏡頭離隊員 ' + re.toHero.toFixed(2) + ' 格');
            say('      ' + log.join('｜'));
            if (why.length) return why.join('；');
        });

        await step('garden', '修正 5 每一朵花看得到的部分：種滿（五種輪流、全部向日葵）× 開花、花苞，隊員站在那一塊的站位、鏡頭停好，每一朵畫面上看得到的像素（那一朵縮成 0 跟完整畫面比）點下去開到自己的 ≥ 40%、沒有一朵看不到', async () => {
            const why = [], rows = [], moved = [];
            let worst = null;
            try {
                for (const kind of ['mix', 'sunflower']) for (const g0 of [2, 1]) {
                    await R8('return setG(' + JSON.stringify(fullPlots(g0, kind)) + ', 0);');
                    const stage = (kind === 'mix' ? '五種' : '向日葵') + (g0 === 2 ? '開花' : '花苞');
                    for (const bed of ['bedA', 'bedB', 'bedC']) {
                        const st = BED_STANDS[bed];
                        if (!(await walkTo(st[0], st[1]))) { why.push('走不到 ' + bed + ' 的站位'); continue; }
                        await camSettle();
                        await clearNearBed(bed, moved);
                        const res = await visibleTaps(bed, false);
                        if (!res) { why.push('world.flowers 是 null'); continue; }
                        const parts = [];
                        for (let i = 0; i < 10; i++) {
                            const s = bed.charAt(3) + i, r = res[s];
                            if (!r) { why.push(stage + ' ' + s + ' 不在花的清單裡'); continue; }
                            const frac = r.vis ? r.ok / r.vis : 0;
                            if (!worst || frac < worst.frac) worst = { s, stage, frac, r };
                            parts.push(s + ' ' + Math.round(frac * 100) + '%（' + r.ok + '/' + r.vis + (r.hero ? '，隊員 ' + r.hero : '') + '）');
                            if (!(r.vis >= VIS_MIN)) why.push(stage + ' ' + s + ' 畫面上看得到的只有 ' + r.vis + ' 點');
                            else if (!(frac >= VIS_FRAC)) why.push(stage + ' ' + s + ' 看得到的 ' + r.vis + ' 點裡只有 ' + r.ok + ' 點開到自己（' + Math.round(frac * 100) + '%；其他 ' + JSON.stringify(r.other) + (r.hero ? '、隊員 ' + r.hero : '') + '）');
                        }
                        rows.push(stage + ' ' + bed + '：' + parts.join(' '));
                    }
                }
            } finally { await putBack(moved); }
            if (worst) say('      看得到的部分開到自己：最少 ' + Math.round(worst.frac * 100) + '%（' + worst.stage + ' ' + worst.s + '：' + worst.r.ok + '/' + worst.r.vis + ' 點，其他 ' + JSON.stringify(worst.r.other) + (worst.r.hero ? '、隊員 ' + worst.r.hero : '') + '）');
            note(rows.join('｜'));
            if (why.length) return why.join('；');
        });

        await step('garden', '修正 5 隊員在站位：前排中間那一格（A7、B7、C7）開花、花苞時，花頭沒有一點被隊員蓋住（把她藏起來比）、畫面上看得到的花頭沒有一點是隊員、點下去開到自己的 ≥ 40%；真的手指點花頭看得到的那一塊中間，開的是那一朵的卡', async () => {
            const why = [], rows = [], moved = [];
            try {
                for (const g0 of [2, 1]) {
                    await R8('return setG(' + JSON.stringify(fullPlots(g0, 'mix')) + ', 0);');
                    const stage = g0 === 2 ? '開花' : '花苞';
                    for (const bed of ['bedA', 'bedB', 'bedC']) {
                        const st = BED_STANDS[bed], s = bed.charAt(3) + '7';
                        if (!(await walkTo(st[0], st[1]))) { why.push('走不到 ' + bed + ' 的站位'); continue; }
                        await camSettle();
                        await clearNearBed(bed, moved);
                        const res = await visibleTaps(bed, true), r = res && res[s];
                        if (!r) { why.push(stage + ' ' + s + ' 量不到'); continue; }
                        const frac = r.vis ? r.ok / r.vis : 0;
                        const blockFrac = r.full ? r.blocked / r.full : 1;
                        rows.push(stage + ' ' + s + ' 花頭 ' + Math.round(frac * 100) + '%（' + r.ok + '/' + r.vis + (r.hero ? '，隊員 ' + r.hero : '') + '）、被隊員蓋住 ' + r.blocked + '/' + r.full);
                        // 隊員蓋住花頭的比例：把她藏起來時整朵花頭的點，有她的時候看不到的（站在正前方時是整朵、側邊應該是 0）
                        if (!(r.full >= VIS_MIN)) why.push(stage + ' ' + s + ' 的花頭（隊員藏起來）只有 ' + r.full + ' 點');
                        else if (!(blockFrac <= HEAD_BLOCK_MAX)) why.push(stage + ' ' + s + ' 的花頭有 ' + r.blocked + '/' + r.full + ' 點被隊員蓋住（' + Math.round(blockFrac * 100) + '%，要 ≤ ' + Math.round(HEAD_BLOCK_MAX * 100) + '%）');
                        if (!(r.vis >= VIS_MIN)) { why.push(stage + ' ' + s + ' 的花頭畫面上只看得到 ' + r.vis + ' 點'); continue; }
                        if (r.hero) why.push(stage + ' ' + s + ' 的花頭有 ' + r.hero + ' 點點下去是隊員');
                        if (!(frac >= VIS_FRAC)) why.push(stage + ' ' + s + ' 的花頭看得到 ' + r.vis + ' 點，開到自己的只有 ' + r.ok + '（' + Math.round(frac * 100) + '%；其他 ' + JSON.stringify(r.other) + '）');
                        if (!r.pts.length) continue;
                        let cx = 0, cy = 0;
                        for (const p of r.pts) { cx += p[0]; cy += p[1]; }
                        cx /= r.pts.length; cy /= r.pts.length;
                        let best = r.pts[0];
                        for (const p of r.pts) if (Math.hypot(p[0] - cx, p[1] - cy) < Math.hypot(best[0] - cx, best[1] - cy)) best = p;
                        await tapAndArrive({ x: best[0], y: best[1] });
                        if (!(await untilG('g.garden.which === "card"', 2500))) { why.push(stage + ' 手指點 ' + s + ' 的花頭 (' + best.map(Math.round) + ') 沒有開卡（' + JSON.stringify(await G('({ which: g.garden.which, last: g.garden.lastSlot, hint: g.garden.lastHint })')) + '）'); await closeG(); continue; }
                        const at = await G('g.garden.slot');
                        if (at !== s) why.push(stage + ' 手指點 ' + s + ' 的花頭，開的是 ' + at);
                        await closeG();
                    }
                }
            } finally { await putBack(moved); }
            say('      ' + rows.join('｜'));
            if (why.length) return why.join('；');
        });

        await step('garden', '修正 5 整塊花圃都在畫面裡：隊員站在那一塊的站位、鏡頭停好，十格的土面中心和開花的向日葵花頭頂（最高的那一種）都在畫面裡（離最遠那一欄的花頭頂也是；1024×768 那一輪是重點）', async () => {
            const why = [], rows = [];
            await R8('return setG(' + JSON.stringify(fullPlots(2, 'sunflower')) + ', 0);');
            for (const bed of ['bedA', 'bedB', 'bedC']) {
                const st = BED_STANDS[bed];
                if (!(await walkTo(st[0], st[1]))) { why.push('走不到 ' + bed + ' 的站位'); continue; }
                await camSettle();
                const r = await R8(`const b = '${bed.charAt(3)}', w = g.world, out = [];
                    for (let i = 0; i < 10; i++) { const s = b + i, cr = cellOf(s), soil = w.screenOfPoint(cr[0] + 0.5, cr[1] + 0.5, 0.13), top = w.screenOfPoint(cr[0] + 0.5, cr[1] + 0.5, 0.13 + 0.72 + 0.22);
                        out.push({ s, soil: soil ? [Math.round(soil.x), Math.round(soil.y)] : null, top: top ? [Math.round(top.x), Math.round(top.y)] : null }); }
                    return { out, view: [innerWidth, innerHeight] };`);
                const far = st[0] < (await G('g.map.places[' + JSON.stringify(bed) + '].cells[0]')) ? 4 : 0;     // 站在左邊＝最遠是第 4 欄，站在右邊＝第 0 欄
                const farTops = [];
                for (const q of r.out) {
                    const pS = q.soil ? { x: q.soil[0], y: q.soil[1] } : null, pT = q.top ? { x: q.top[0], y: q.top[1] } : null;
                    if (!onScreen(pS)) why.push(bed + ' ' + q.s + ' 的土面中心 ' + JSON.stringify(q.soil) + ' 不在畫面（' + r.view + '）');
                    if (!onScreen(pT)) why.push(bed + ' ' + q.s + ' 的花頭頂 ' + JSON.stringify(q.top) + ' 不在畫面（' + r.view + '）');
                    if (+q.s.slice(1) % 5 === far) farTops.push(q.s + ' ' + JSON.stringify(q.top));
                }
                rows.push(bed + ' 最遠那一欄：' + farTops.join('、'));
            }
            say('      ' + rows.join('｜'));
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 點框、走一半改主意、佈置模式、屋裡：框＝只說「點一格來種花」不開面板；走一半點別處＝不開；佈置＝說不能搬、不開；屋裡點不到花圃', async () => {
            const why = [];
            await R8('return setG({}, 2);');
            // 框：bedA 左前角的木框（土面的 (5.06, 3.94)）
            if (!(await walkTo(BED_STANDS.bedA[0], BED_STANDS.bedA[1]))) return '走不到 bedA 的站位 (' + BED_STANDS.bedA + ')';
            await sleep(900);
            const fp = await G('g.world.screenOfPoint(5.07, 3.93, 0.19)');
            const fr = await G('({ got: g.slotAt(' + fp.x + ',' + fp.y + '), pick: g.pick(' + fp.x + ',' + fp.y + ') })');
            if (fr.pick !== 'bedA' || fr.got !== null) why.push('bedA 的框算成 ' + JSON.stringify(fr) + '（要 pick bedA、格子 null）');
            else {
                await tapAndArrive(fp);
                await sleep(500);
                const st = await G('({ which: g.garden.which, hint: g.garden.lastHint })');
                if (st.which !== null) why.push('點框開了面板 ' + st.which);
                if (st.hint !== '點一格來種花。（種子：2）') why.push('點框隊員說「' + st.hint + '」');
            }
            // 走一半：點 A2（走過去的路上）再點別的地方
            const far9 = await walkNear(13, 9);
            if (!far9) why.push('走不到 (13,9) 附近');
            await sleep(600);
            await G('g.tapSlot("A2")');
            await G('g.simulate(0.3)');
            if (!(await G('g.hero.walking || g.hero.path > 0'))) why.push('tapSlot(A2) 之後隊員沒有開始走');
            const away = await freeNear(far9 ? far9.c + 2 : 15, far9 ? far9.r : 9);
            await G('g.tapCell(' + away.c + ',' + away.r + ')');
            await G('g.arrive()');
            await G('g.simulate(1.5)');
            if ((await G('g.garden.which')) !== null) why.push('走一半改點別處，到了還是開了面板');
            // 佈置：點 bedA 的中心＝晃一下、說不能搬
            if (!(await walkTo(BED_STANDS.bedA[0], BED_STANDS.bedA[1]))) why.push('走不到 bedA 的站位 (' + BED_STANDS.bedA + ')');
            await sleep(800);
            await G('(g.decorate(true), true)');
            await sleep(500);
            const t0 = await G('g.fixedTaps'), bp = await G('g.slotCenter("A2")');
            await finger.tap(bp);
            await sleep(300);
            const dz = await G('({ taps: g.fixedTaps, which: g.garden.which, bubble: g.bubble ? g.bubble.text : null })');
            await G('(g.decorate(false), true)');
            if (dz.taps !== t0 + 1) why.push('佈置模式點花圃，fixedTaps ' + t0 + ' → ' + dz.taps);
            if (dz.which !== null) why.push('佈置模式點花圃開了面板');
            if (dz.bubble !== '這個不能搬喔，能搬的是帶回來的東西。') why.push('佈置模式點花圃泡泡是 ' + JSON.stringify(dz.bubble));
            // 屋裡：花圃點不到
            const inHut = await G('g.enterHut()');
            if (inHut) {
                await sleep(1200);
                const taps0 = await G('g.garden.taps');
                const pts = await G('["B0","B2","B4","A2","C2"].map(s => ({ s, p: g.slotCenter(s) }))');
                for (const q of pts) {
                    if (!onScreen(q.p)) continue;
                    const r = await G('({ got: g.slotAt(' + q.p.x + ',' + q.p.y + '), pick: g.pick(' + q.p.x + ',' + q.p.y + ') })');
                    if (r.got !== undefined || (r.pick && /^bed/.test(r.pick))) why.push('屋裡點 ' + q.s + ' 算成 ' + JSON.stringify(r));
                }
                const p0 = pts.find(q => onScreen(q.p));
                if (p0) { await finger.tap(p0.p); await sleep(300); }
                if ((await G('g.garden.taps')) !== taps0) why.push('屋裡點了花圃的位置，garden.taps 變了');
                await G('g.exitHut()');
                await sleep(1200);
            } else say('      （沒有小屋，屋裡那一段跳過）');
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 面板開著：後面的營地點不到；點面板裡的空白不關；換佈置、開背包、離開營地都會收掉；失焦取消拔掉的確認；同步改了存檔，選花／卡跟著關', async () => {
            const why = [];
            await R8('return setG({ A0: { k: "rose", at: Date.now(), g: 1 } }, 3);');
            if (!(await walkTo(BED_STANDS.bedA[0], BED_STANDS.bedA[1]))) return '走不到 bedA 的站位 (' + BED_STANDS.bedA + ')';
            await sleep(800);
            const openSlot = async (slot, which) => { await G('g.tapSlot(' + JSON.stringify(slot) + ')'); await sleep(60); await G('g.arrive()'); return untilG('g.garden.which === ' + JSON.stringify(which), 3000); };
            if (!(await openSlot('A3', 'pick'))) return 'A3 的選花面板沒有開';
            // 點面板裡的空白：不關、隊員不動
            let c = await G('g.gardenCenters()');
            const h0 = await G(HERO);
            // 面板左邊的留白（花的那一排從面板寬的 4% 開始、每一顆還帶一圈影子，影子也算那一顆）
            // 找一點真的只打到面板本身的（幾個候選：左邊留白、下面留白、標題和花中間）
            const pw = c.panel.x1 - c.panel.x0, ph = c.panel.y1 - c.panel.y0;
            let blank = null, hit = '';
            for (const [fx, fy] of [[0.01, 0.5], [0.5, 0.975], [0.3, 0.975], [0.5, 0.215], [0.006, 0.7]]) {
                const q = { x: c.panel.x0 + pw * fx, y: c.panel.y0 + ph * fy };
                hit = await hitAt(q);
                blank = q;
                if (/^(hit<)?Panel<GardenPick/.test(hit)) break;
            }
            if (!/^(hit<)?Panel<GardenPick/.test(hit)) why.push('面板左邊留白那一點打到的是 ' + hit + '（不是面板本身，這一步量錯地方了）');
            await finger.tap(blank);
            await sleep(300);
            if ((await G('g.garden.which')) !== 'pick') why.push('點面板裡的空白（' + Math.round(blank.x) + ',' + Math.round(blank.y) + '，打到 ' + hit + '），面板關了');
            // 點暗底：面板關、隊員不會走過去、也不會點到後面的東西
            const taps0 = await G('g.garden.taps');
            await finger.tap(c.outside);
            await sleep(400);
            const h1 = await G(HERO), after = await G('({ which: g.garden.which, taps: g.garden.taps, walking: g.hero.walking, path: g.hero.path })');
            if (after.which !== null) why.push('點暗底沒有關');
            if (after.walking || after.path || Math.hypot(h1.x - h0.x, h1.y - h0.y) > 0.05) why.push('點暗底，後面的隊員走了');
            if (after.taps !== taps0) why.push('點暗底，後面的花圃也被點到了');
            // 換佈置
            if (!(await openSlot('A3', 'pick'))) why.push('A3 第二次沒開');
            await G('(g.decorate(true), true)');
            if ((await G('g.garden.which')) !== null) why.push('按「佈置」之後選花面板還開著');
            await G('(g.decorate(false), true)');
            // 開背包
            if (!(await openSlot('A3', 'pick'))) why.push('A3 第三次沒開');
            await G('g.openBag()');
            const sb = await G('({ which: g.garden.which, bag: g.sheets.bag })');
            if (sb.which !== null || !sb.bag) why.push('開背包之後：' + JSON.stringify(sb));
            await run('__g34.screens.camp.open()');
            await sleep(400);
            if (!(await walkTo(BED_STANDS.bedA[0], BED_STANDS.bedA[1]))) why.push('走不到 bedA 的站位 (' + BED_STANDS.bedA + ')');
            await sleep(600);
            // 失焦：拔掉的確認取消、卡還開著
            if (!(await openSlot('A0', 'card'))) why.push('A0 的卡沒開');
            c = await G('g.gardenCenters()');
            await finger.tap(c.pull); await sleep(150);
            if (!(await G('g.garden.armed'))) why.push('按一次「拔掉」沒有確認');
            await run('(window.dispatchEvent(new Event("blur")), true)');
            await sleep(100);
            const sl = await G('({ which: g.garden.which, armed: g.garden.armed })');
            if (sl.which !== 'card' || sl.armed) why.push('失焦之後：' + JSON.stringify(sl) + '（要卡開著、不在確認）');
            // 同步改了存檔：那一朵被拔掉 → 卡關掉
            await run('(() => { __g34.Save.pullFlower("A0"); __g34.screens.camp.refresh(); return true; })()');
            if ((await G('g.garden.which')) !== null) why.push('那一朵被（別台）拔掉、refresh 之後卡還開著');
            // 選花開著時那一格被（別台）種了 → 關掉
            if (!(await openSlot('A3', 'pick'))) why.push('A3 第四次沒開');
            await run('(() => { __g34.Save.plantFlower("A3", "tulip"); __g34.screens.camp.refresh(); return true; })()');
            if ((await G('g.garden.which')) !== null) why.push('那一格被（別台）種了、refresh 之後選花面板還開著');
            // 離開營地
            if (!(await openSlot('A4', 'pick'))) why.push('A4 沒開');
            await run('__g34.nav.show("hub")');
            await sleep(300);
            await run('__g34.nav.show("camp")');
            await sleep(500);
            if ((await G('g.garden.which')) !== null) why.push('離開營地再回來，面板還開著');
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 面板的大小：選花和卡都整個在畫面裡、上緣在最上面那排鈕下面', async () => {
            const why = [];
            await R8('return setG({ A0: { k: "hibiscus", at: Date.now(), g: 2 } }, 3);');
            if (!(await walkTo(BED_STANDS.bedA[0], BED_STANDS.bedA[1]))) return '走不到 bedA 的站位 (' + BED_STANDS.bedA + ')';
            await sleep(600);
            for (const [slot, which] of [['A3', 'pick'], ['A0', 'card']]) {
                await G('g.tapSlot(' + JSON.stringify(slot) + ')'); await sleep(60); await G('g.arrive()');
                if (!(await untilG('g.garden.which === ' + JSON.stringify(which), 3000))) { why.push(which + ' 沒開'); continue; }
                await sleep(300);
                const c = await G('g.gardenCenters()'), b = c.panel;
                say('      ' + which + ' 面板 (' + [b.x0, b.y0, b.x1, b.y1].map(Math.round).join(',') + ')，上面那排鈕的下緣 ' + Math.round(c.topRow) + '（畫面 ' + WIDTH + '×' + HEIGHT + '）');
                if (b.x0 < 0 || b.y0 < 0 || b.x1 > WIDTH || b.y1 > HEIGHT) why.push(which + ' 面板超出畫面');
                if (b.y0 < c.topRow + 2) why.push(which + ' 面板的上緣 ' + Math.round(b.y0) + ' 蓋到上面那排鈕（下緣 ' + Math.round(c.topRow) + '）');
                await shotOf('S8-面板大小-' + which);
                await closeG();
            }
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 認不得的種類（存檔裡 k 是 constructor／toString／__proto__）：畫成固定的預設樣子（跟向日葵同色，不是白的）、卡上寫「花」、小知識不出現、照樣拔得掉', async () => {
            const why = [];
            await R8('return setG({ B0: { k: "sunflower", at: 1, g: 2 }, B1: { k: "constructor", at: 1, g: 2 }, B2: { k: "toString", at: 1, g: 2 }, B3: { k: "__proto__", at: 1, g: 1 } }, 0);');
            const st = await G(`(() => { const f = g.world.flowers, col = (m, i) => { const a = m.instanceColor.array; return [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]].map(v => Math.round(v * 1000) / 1000); };
                const out = { saved: Object.keys(__g34.Save.garden().plots).sort(), plants: f.plants.map(p => p.slot + ':' + p.k + ':' + p.g), col: {} };
                for (const s of ['B0', 'B1', 'B2']) { const ix = f.indexOf(s); out.col[s] = ix && ix.flat.length ? col(f.meshes.flat, ix.flat[0]) : null; }
                const b3 = f.indexOf('B3'); out.col.B3 = b3 && b3.cup.length ? col(f.meshes.cup, b3.cup[0]) : null; return out; })()`);
            say('      存檔 ' + st.saved.join('、') + '｜畫的 ' + st.plants.join('、') + '｜平開第一層的顏色 ' + JSON.stringify(st.col));
            const white = c => c && c[0] > 0.95 && c[1] > 0.95 && c[2] > 0.95;
            // 存檔那一層（savemerge.cleanGarden）自己會丟掉一些（2026-12-28 量到：toString 被丟、constructor 和 __proto__ 留著）；留下來的才測
            if (st.saved.indexOf('B0') < 0 || st.saved.indexOf('B1') < 0 || st.saved.indexOf('B3') < 0) why.push('存檔沒留住 B0／B1（constructor）／B3（__proto__）（' + st.saved.join('、') + '），這一步沒測到東西');
            if (st.saved.indexOf('B2') < 0) say('      （存檔丟掉了 B2 的 toString，畫面上也沒有：' + (st.plants.some(p => p.indexOf('B2:') === 0) ? '還畫著！' : '對') + '）');
            if (st.saved.indexOf('B2') < 0 && st.plants.some(p => p.indexOf('B2:') === 0)) why.push('存檔沒有 B2，畫面上還畫著');
            for (const s of ['B1', 'B2'].filter(x => st.saved.indexOf(x) >= 0)) {
                if (!st.col[s]) why.push(s + ' 沒有畫平開的花瓣（預設樣子是平開）');
                else if (white(st.col[s])) why.push(s + ' 畫成白色');
                else if (JSON.stringify(st.col[s]) !== JSON.stringify(st.col.B0)) why.push(s + ' 的顏色 ' + JSON.stringify(st.col[s]) + ' 跟預設（向日葵 ' + JSON.stringify(st.col.B0) + '）不一樣');
            }
            if (!st.col.B3 || white(st.col.B3)) why.push('B3（__proto__ 的花苞）顏色 ' + JSON.stringify(st.col.B3));
            // 卡和拔
            const draft0 = await run('__g34.Daily.draft');
            await run('(__g34.Daily.draft = true, true)');
            try {
                await G('g.tapSlot("B1")'); await sleep(60); await G('g.arrive()');
                if (!(await untilG('g.garden.which === "card"', 3000))) why.push('點 B1 沒開卡');
                else {
                    const c = await G('g.garden');
                    if (c.name !== '花') why.push('認不得的種類卡上名字是「' + c.name + '」（要「花」）');
                    if (c.fact !== '') why.push('認不得的種類（draft 開著）小知識那一行是「' + c.fact + '」（2026-12-28 起不出現＝空白）');
                    if (c.stage !== '開花了') why.push('階段「' + c.stage + '」');
                    let cc = await G('g.gardenCenters()');
                    await finger.tap(cc.pull); await sleep(150);
                    cc = await G('g.gardenCenters()');
                    await finger.tap(cc.pull);
                    await untilG('g.garden.which === null', 1500);
                    await sleep(200);
                    const left = await run('Object.keys(__g34.Save.garden().plots).filter(k => !__g34.Save.garden().plots[k].x).sort().join()');
                    const wantLeft = st.saved.filter(x => x !== 'B1').join();
                    if (left !== wantLeft) why.push('拔掉 B1 之後存檔剩 ' + left + '（要 ' + wantLeft + '）');
                    if (await G('g.world.flowers.plants.some(p => p.slot === "B1")')) why.push('拔掉 B1 之後畫面上還有');
                }
            } finally { await run('(__g34.Daily.draft = ' + draft0 + ', true)'); }
            if (why.length) return why.join('；');
        });

        await step('garden', 'S8 花站在土上：三塊花圃各取最左、中間、最右三格，莖底在螢幕上的位置跟那一格中心在土面（高 0.13）的投影差 ≤ 0.25 格', async () => {
            await call('seedGarden', 'all');
            const stands = BED_STANDS, why = [], worst = [];
            for (const bed of ['bedA', 'bedB', 'bedC']) {
                if (!(await walkTo(stands[bed][0], stands[bed][1]))) { why.push('走不到 ' + bed + ' 的站位'); continue; }
                await sleep(900);
                const res = await R8(`const f = g.world.flowers, m = f.meshes.stem, a = m.instanceMatrix.array, W = m.matrixWorld.elements, out = [];
                    for (const i of [0, 2, 4]) { const slot = '${bed.charAt(3)}' + i, cr = cellOf(slot), ix = f.indexOf(slot);
                        if (!ix) { out.push({ slot, err: 'no plant' }); continue; }
                        const o = ix.stem * 16, lx = a[o + 12], ly = a[o + 13], lz = a[o + 14];
                        const x = W[0] * lx + W[4] * ly + W[8] * lz + W[12], y = W[1] * lx + W[5] * ly + W[9] * lz + W[13], z = W[2] * lx + W[6] * ly + W[10] * lz + W[14];
                        const base = g.world.screenOfPoint(x, z, y), want = g.world.screenOfPoint(cr[0] + 0.5, cr[1] + 0.5, 0.13);
                        const l = g.world.screenOfPoint(cr[0], cr[1] + 0.5, 0.13), r = g.world.screenOfPoint(cr[0] + 1, cr[1] + 0.5, 0.13);
                        if (!base || !want || !l || !r) { out.push({ slot, err: 'offscreen' }); continue; }
                        const cell = Math.hypot(r.x - l.x, r.y - l.y);
                        out.push({ slot, off: Math.round(Math.hypot(base.x - want.x, base.y - want.y) / cell * 1000) / 1000, h: Math.round(y * 1000) / 1000 }); }
                    return out;`);
                for (const q of res) {
                    if (q.err) { why.push(q.slot + '：' + q.err); continue; }
                    worst.push(q.slot + ' ' + q.off + '（莖底高 ' + q.h + '）');
                    if (!(q.off <= 0.25)) why.push(q.slot + ' 的莖底離土面上那一格中心 ' + q.off + ' 格（莖底高 ' + q.h + '）');
                }
            }
            say('      莖底離那一格土面中心（格）：' + worst.join('、'));
            if (why.length) return why.join('；');
        });

        // 長大彈一下：一定放在最後（要重新整理整頁，假裝「第一次開營地」）
        await step('garden', 'S8 長大彈一下：重新整理後第一次開營地不彈；過一關（Save.record）回營地只有長大的彈；refresh 改存檔長一階也彈那一朵', async () => {
            const why = [];
            await R8('return setG({ A0: { k: "rose", at: Date.now(), g: 0 }, A1: { k: "tulip", at: Date.now(), g: 1 }, A2: { k: "cosmos", at: Date.now(), g: 2 } }, 0);');
            await run('location.reload()').catch(() => null);
            await sleep(500);
            if (!(await until(() => run('!!(window.__c && __c.ready())').catch(() => false), 60000, 200))) return '重新整理之後一直沒好';
            if (!(await run('__c.rafRuns()'))) await run('__c.drive()');
            await run('__g34.nav.show("camp")');
            await sleep(800);
            round.seen = await run('__g34.errors.length');       // 新的一頁 errors 從 0 數
            const first = await G('({ bounced: g.garden.bounced, seen: g.garden.seen, plants: g.world.flowers ? g.world.flowers.plants.length : -1 })');
            if (first.bounced.length) why.push('重新整理後第一次開營地就彈了：' + JSON.stringify(first.bounced));
            if (first.plants !== 3) why.push('第一次開營地畫了 ' + first.plants + ' 朵（要 3）');
            // 過一關：Save.record 的 hook（daily.js）送種子、每朵沒開的長一階
            const rec = await run(`(async () => { const { GAMES } = await import('/src/modules/grade34/games.js'); const r = __g34.Save.record(GAMES[0].id, 0, 3); return r.gift || null; })()`);
            await run('__g34.nav.show("hub")'); await sleep(200); await run('__g34.nav.show("camp")'); await sleep(600);
            const second = await G('({ bounced: g.garden.bounced, plants: g.garden.plants.map(p => p.slot + p.g) })');
            const sorted = second.bounced.slice().sort().join(',');
            if (sorted !== 'A0,A1') why.push('過一關（gift ' + JSON.stringify(rec) + '）回營地彈的是 ' + JSON.stringify(second.bounced) + '（要 A0、A1：A2 本來就開了）；花 ' + JSON.stringify(second.plants));
            // refresh：存檔裡 A0 再長一階
            await run(`(() => { const S = __g34.Save, gd = JSON.parse(JSON.stringify(S.garden())); gd.plots.A0 = Object.assign({}, gd.plots.A0, { g: 2, at: gd.plots.A0.at + 1 }); S.setGarden(gd); __g34.screens.camp.refresh(); return true; })()`);
            const third = await G('g.garden.bounced');
            if (third.slice(second.bounced.length).join(',') !== 'A0') why.push('refresh 讓 A0 長一階，多彈的是 ' + JSON.stringify(third.slice(second.bounced.length)));
            // 沒有變的 refresh 不彈
            await run('__g34.screens.camp.refresh()');
            const fourth = await G('g.garden.bounced');
            if (fourth.length !== third.length) why.push('什麼都沒變的 refresh 又彈了 ' + JSON.stringify(fourth.slice(third.length)));
            say('      彈：第一次開 ' + JSON.stringify(first.bounced) + '｜過一關 ' + JSON.stringify(second.bounced) + '（gift ' + JSON.stringify(rec) + '）｜refresh 長一階 ' + JSON.stringify(third.slice(second.bounced.length)));
            // 回到這一輪原本的樣子（dayWith 是記憶體裡的，重新整理就沒了）
            await call('dayWith', 'bottle');
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            await sleep(800);
            if (why.length) return why.join('；');
        });
    }
    /** S8：80 件＋小屋＋種滿 30 朵、花圃的卡開著時畫了幾個 draw call。 */
    async function gardenS8FullStep() {
        if (!is3d()) return;
        await step('garden', 'S8 全部＋卡開著：80 件＋小屋＋種滿 30 朵、一朵花的卡開著：draw call ≤ 120（只印，跟上一步比）', async () => {
            await call('seedGarden', 'all');
            // 先走到 bedA 的站位（地上 80 件，路長；一段一段 arrive 到站位才算），再點 A0
            const sa = BED_STANDS.bedA;
            for (let i = 0; i < 6 && (await call('heroDist', sa[0], sa[1])) >= 0.8; i++) { await G('g.tapCell(' + sa[0] + ', ' + sa[1] + ')'); await sleep(80); await G('g.arrive()'); await sleep(300); }
            await G('g.tapSlot("A0")'); await sleep(60); await G('g.arrive()');
            if (!(await untilG('g.garden.which === "card"', 4000))) return 'A0 的卡沒開（' + JSON.stringify(await G('({ which: g.garden.which, hint: g.garden.lastHint })')) + '）';
            await sleep(1200);
            const m = await sampleNow();
            const n = await G('g.items.length');
            say('      地上 ' + n + ' 件＋小屋＋花 30 朵＋卡開著：draw call ' + m.calls + '｜三角形 ' + m.triangles);
            await shotOf('S8-全部加卡');
            await G('(g.decorate(false), true)');
            if (m.calls > 120) return 'draw call ' + m.calls + ' 超過 120';
        });
    }
    /** 營地小屋與種花 S7：fullStep 之後（地上 80 件、七件立體、三盞燈、小屋）再種滿 30 朵，量整個營地的 draw call 和三角形。 */
    /** garden 段自己準備「擺滿」：前面的 full 段沒跑（`--only garden`）時，照 fullStep 的做法擺到 80 件、三盞燈、七件立體（full 段跑過就什麼都不做）。 */
    async function gardenPrepFull() {
        if ((await G('g.items.length')) >= 60) return;
        await call('seed', true);
        await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
        await call('fillGround');
        await run('__g34.screens.camp.refresh()');
        const { ITEM_MODELS } = await run('import("/src/modules/grade34/itemacts.js").then(m => ({ ITEM_MODELS: m.ITEM_MODELS }))');
        const lamps = ['make-13', 'route-6', 'glyph-16'], want = lamps.concat(Object.keys(ITEM_MODELS));
        for (const id of want) {
            if (await G('g.cellOf(' + JSON.stringify(id) + ')')) continue;
            const victim = await G('g.items.map(t => t.id).find(x => ' + JSON.stringify(want) + '.indexOf(x) < 0 && x.indexOf("camp-") !== 0)');
            if (victim) await G('g.stow(' + JSON.stringify(victim) + ')');
            await G('g.takeOut(' + JSON.stringify(id) + ')');
        }
        for (const id of lamps) await G('g.world.itemLight(' + JSON.stringify(id) + ', true)');
        await sleep(1500);
    }
    async function gardenFullStep() {
        if (!is3d()) return;
        await step('garden', 'S7 全部：80 件（含 7 件立體，一定有直立鋼琴、單簧管）＋小屋＋種滿 30 朵：draw call ≤ 100（超過 120 算不過）', async () => {
            await gardenPrepFull();
            await call('seedGarden', 'all');
            await sleep(1500);
            // 營地樂器 S5：這兩件不在地上、或沒畫出來就不算量到最壞的
            const inst = await G('["camp-piano", "camp-clarinet"].filter(id => { const r = g.world.models && g.world.models.groupOf(id); return !(g.cellOf(id) && r && r.visible); })');
            if (inst.length) return inst.join('、') + ' 不在地上或沒畫成立體模型';
            const n = await G('g.items.length');
            const m = await sampleNow();
            const fc = await call('flowerCalls');
            say('      地上 ' + n + ' 件＋小屋＋花 ' + (fc.info ? fc.info.plants : 0) + ' 朵｜draw call ' + m.calls + '（花和花圃 ' + (fc.all - fc.none) + '）｜三角形 ' + m.triangles + '（花和花圃 ' + (fc.info ? fc.info.triangles.total : '?') + '）');
            if (m.triangles > 100000) say('      ⚠ 三角形 ' + m.triangles + ' 超過 10 萬（警告線）');
            if (m.calls > 100) say('      ⚠ draw call ' + m.calls + ' 超過 100（警告線）');
            if (n < 60) return '只擺上去 ' + n + ' 件';
            if (m.calls > 120) return 'draw call ' + m.calls + ' 超過 120';
            if (SHOTS) {
                await G('(g.world.setCam("far"), true)');
                await sleep(1200);
                await shotOf('garden-全部遠鏡頭');
                await G('(g.world.setCam("mid"), true)');
                await sleep(1500);          // 鏡頭回到平常的位置再交給 step 看 layout（遠鏡頭下擺設畫得太小，版面檢查會紅）
            }
        });
    }
    /** 營地天空與森林 N1（段名 sky）：滿載時站在樹最密的地方（(26.5, 1.5)，東北角的小路），近、中鏡頭各量一次。淡出的樹每棵都多 draw call，擺滿的最壞值看不到這一塊。 */
    async function skyDenseStep() {
        if (!is3d()) return;
        const DENSE_BASE = { near: 119, mid: 115 };      // N1 改畫面之前量的（2026-12-30；近鏡頭淡出 5 棵、中鏡頭 4 棵）
        await step('sky', 'N1 站在樹最密的地方（滿載：80 件＋小屋＋30 朵花，隊員在 (26.5, 1.5)）：近、中鏡頭 draw call ≤ 120、而且比 N1 之前少', async () => {
            await gardenPrepFull();
            await call('seedGarden', 'all');
            await sleep(1500);
            const was = await G('({ x: g.hero.x, y: g.hero.y, cam: g.world.camName })');
            const out = {}, why = [];
            for (const cam of ['near', 'mid']) {
                await G('(g.placeHero(26.5, 1.5), g.world.setCam(' + JSON.stringify(cam) + '), g.world.follow(null, null, { snap: true }), true)');
                await sleep(300);
                await G('(g.simulate(2), true)');
                await sleep(1200);
                let calls = 0, faded = 0, tri = 0;
                for (let i = 0; i < 6; i++) { const m = await sampleNow(), f = await G('Object.keys(g.world.faded.trees).length'); if (m.calls > calls) calls = m.calls; if (m.triangles > tri) tri = m.triangles; if (f > faded) faded = f; await sleep(120); }
                out[cam] = { calls, faded, tri };
                say('      ' + (cam === 'near' ? '近' : '中') + '鏡頭：draw call ' + calls + '｜淡出 ' + faded + ' 棵｜三角形 ' + tri);
                await shotOf('sky-樹最密的地方-' + cam);
                if (calls > 120) why.push(cam + ' draw call ' + calls + ' 超過 120');
                if (calls >= DENSE_BASE[cam]) why.push(cam + ' draw call ' + calls + '，沒有比 N1 之前（' + DENSE_BASE[cam] + '）少');
            }
            round.dense = out;
            await G('(g.placeHero(' + was.x + ', ' + was.y + '), g.world.setCam("mid"), g.world.follow(null, null, { snap: true }), true)');
            await sleep(1200);
            if (why.length) return why.join('；');
        });
    }
    /** 營地天空與森林 N1：天空、遠山、大冠鷲（3d、gl1 兩輪；1600×900 和 1024×768）。 */
    async function skySteps() {
        if (!is3d()) return;
        const SPOTS = [['家門口', 11.5, 9.5, 0.3], ['北邊', 14.5, 1.5, 0.5], ['西邊', 1.5, 8.5, 0.5], ['沙灘', 13.5, 15.5, 0.5]];
        const SIZES = [[1600, 900], [1024, 768]];
        const size = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await until(() => run('innerWidth === ' + w + ' && innerHeight === ' + h), 3000); await sleep(400); };
        const at0 = await G('({ x: g.hero.x, y: g.hero.y })');       // 量完站回原本的地方（擺滿時家門口那幾格都有東西）
        const home = async () => { await call('skyStand', at0.x, at0.y, 'mid', 1.5); await sleep(300); };
        await step('sky', 'N1 天空：五個 mesh 以內、1,500 個三角形以內、每幀 ≤ 0.05 毫秒（只印）；滿載三角形 ≤ 75,000', async () => {
            await gardenPrepFull();
            await call('seedGarden', 'all');
            await home();
            await sleep(1500);
            const i = await G('g.world.sky && g.world.sky.info'), m = await sampleNow();
            if (!i) return 'world.sky 是 null（沒加 ?nosky 不該這樣）';
            const hut = await G('(() => { const w = g.world, on = w.sky.info.meshes; w.frame(0, { render: true }); const a = g.view3d.calls; w.sky.group.traverse(o => o.isMesh && o.layers.set(1)); w.frame(0, { render: true }); const b = g.view3d.calls; w.sky.group.traverse(o => o.isMesh && o.layers.set(0)); return a - b; })()');
            say('      天空 ' + i.meshes + ' 個 mesh（畫出來多 ' + hut + ' 個 draw call）、' + i.triangles + ' 個三角形（大冠鷲 ' + i.eagle + '）｜每幀 sky ' + m.steps.sky.toFixed(3) + ' 毫秒、整體 ' + m.avgMs.toFixed(2) + '｜滿載三角形 ' + m.triangles + '、draw call ' + m.calls);
            const why = [];
            if (!(i.meshes <= 5 && hut === i.meshes)) why.push('天空 ' + i.meshes + ' 個 mesh、多 ' + hut + ' 個 draw call（要 ≤ 5、兩個一樣）');
            if (i.triangles > 1500) why.push('天空 ' + i.triangles + ' 個三角形');
            if (m.triangles > 75000) why.push('滿載三角形 ' + m.triangles + ' 超過 75,000');
            if (why.length) return why.join('；');
        });
        await step('sky', 'N1 四個地方、中鏡頭、兩種螢幕：畫面最上面 5% 是天空或遠山的 ≥ 一半（家門口 ≥ 三成）', async () => {
            const why = [];
            for (const [w, h] of SIZES) {
                await size(w, h);
                const line = [];
                for (const [name, x, y, min] of SPOTS) {
                    await call('skyStand', x, y, 'mid', 1.5);
                    const k = await call('skyTop');
                    line.push(name + ' ' + (k * 100).toFixed(0) + '%');
                    if (!(k >= min)) why.push(w + '×' + h + ' ' + name + ' 只有 ' + (k * 100).toFixed(1) + '%（要 ≥ ' + min * 100 + '%）');
                }
                say('      ' + w + '×' + h + '：' + line.join('、'));
            }
            await size(WIDTH, HEIGHT); await home();
            if (why.length) return why.join('；');
        });
        if (SHOTS) for (const [name, x, y] of SPOTS) for (const cam of ['near', 'mid', 'far']) { await call('skyStand', x, y, cam, 1.5); await sleep(400); await shotOf('sky-' + name + '-' + cam); }
        await step('sky', 'N1 走到最西、最東、最南、最北，近中遠鏡頭、三種螢幕（含很寬的手機）：沒有露出底下的深藍，天空那一組自己就蓋得滿', async () => {
            const why = [];
            let n = 0;
            for (const [w, h] of SIZES.concat([[1950, 900]])) {
                await size(w, h);
                for (const [name, x, y] of [['最西', 1.5, 8.5], ['最東', 26.5, 8.5], ['最南', 13.5, 15.5], ['最北', 14.5, 1.5], ['東北角', 26.5, 1.5]]) for (const cam of ['near', 'mid', 'far']) {
                    await call('skyStand', x, y, cam, 1.2);
                    const o = await call('skyHoles');
                    n++;
                    if (o.full.clear || o.full.navy > w * h * 0.0005 || !o.only || o.only.clear) why.push(w + '×' + h + ' ' + name + ' ' + cam + '：' + JSON.stringify(o));
                }
            }
            await size(WIDTH, HEIGHT); await home();
            say('      看了 ' + n + ' 個畫面');
            if (why.length) return why.join('；');
        });
        await step('sky', 'N1 進屋、開佈置：天空整組關掉、底和霧跟著換；出來又開', async () => {
            const look = () => G('({ on: g.world.sky.info.visible, eagle: g.world.sky.info.eagleOn, bg: g.world.scene.background ? g.world.scene.background.getHexString() : null, fog: g.world.scene.fog ? g.world.scene.fog.near : null })');
            const seen = {}, why = [];
            await home(); seen.yard = await look();
            await G('(g.decorate(true), g.simulate(1), true)'); seen.decor = await look();
            await G('(g.decorate(false), g.simulate(1), true)'); seen.back = await look();
            await G('(g.enterHut(), g.simulate(1), true)'); seen.hut = await look();
            await G('(g.exitHut(), g.simulate(1), true)'); seen.out = await look();
            await home();
            say('      ' + JSON.stringify(seen));
            for (const k of ['yard', 'back', 'out']) if (!seen[k].on || !seen[k].eagle || seen[k].bg !== 'bfe8ff' || (seen[k].fog !== null && seen[k].fog > 30)) why.push(k + '：' + JSON.stringify(seen[k]));
            for (const k of ['decor', 'hut']) if (seen[k].on || seen[k].eagle || (seen[k].fog !== null && seen[k].fog < 500)) why.push(k + '：' + JSON.stringify(seen[k]));
            if (seen.hut.bg !== null) why.push('屋裡的底變成 ' + seen.hut.bg + '（要維持原本的）');
            if (why.length) return why.join('；');
        });
        await step('sky', 'N1 大冠鷲盤旋一圈：四個地方 × 近中鏡頭 × 兩種螢幕，中心在按鈕列下面、地平線上面；中鏡頭至少四成時間沒被擋住；遠鏡頭收起來', async () => {
            const why = [];
            for (const [w, h] of SIZES) {
                await size(w, h);
                for (const cam of ['mid', 'near']) {
                    const line = [];
                    for (const [name, x, y] of SPOTS) {
                        await call('skyStand', x, y, cam, 1.5);
                        const r = await call('eagleRun');
                        if (!r) { why.push(name + ' ' + cam + '：大冠鷲沒在畫'); continue; }
                        line.push(name + ' 看得到 ' + Math.round(r.seen * 100) + '%、高 ' + (r.vMin * 100).toFixed(1) + '～' + (r.vMax * 100).toFixed(1) + '%');
                        if (!(r.vMin > 0.13 && r.vMax < r.horizon)) why.push(w + '×' + h + ' ' + name + ' ' + cam + ' 中心在 ' + r.vMin.toFixed(3) + '～' + r.vMax.toFixed(3) + '（要在 0.13～地平線 ' + r.horizon.toFixed(3) + ' 之間）');
                        if (!(r.uMin > 0 && r.uMax < 1)) why.push(w + '×' + h + ' ' + name + ' ' + cam + ' 飛出畫面左右：' + r.uMin.toFixed(2) + '～' + r.uMax.toFixed(2));
                        if (cam === 'mid' && r.seen < 0.4) why.push(w + '×' + h + ' ' + name + ' 只有 ' + Math.round(r.seen * 100) + '% 時間看得到');
                    }
                    say('      ' + w + '×' + h + ' ' + (cam === 'mid' ? '中' : '近') + '鏡頭：' + line.join('｜'));
                }
            }
            await size(WIDTH, HEIGHT);
            await call('skyStand', 11.5, 9.5, 'far', 1.5);
            const far = await G('g.world.sky.info');
            if (!far.visible || far.eagleOn) why.push('遠鏡頭：' + JSON.stringify(far));
            await home();
            if (why.length) return why.join('；');
        });
        await step('sky', 'N1 提示用的東西不吃霧：燈的光圈、地上的標記、天空、拖著的擺設的材質 fog 都是關的；營地有霧、一般的東西照樣吃霧', async () => {
            const o = await G(`(() => {
                const w = g.world, seen = {}, take = (k, m) => { const a = seen[k] = seen[k] || { n: 0, bad: 0 }; a.n++; if (m.fog !== false) a.bad++; };
                const all = (k, root) => root.traverse(o => { if (o.isMesh) take(k, o.material); });
                const M = w.parts.marks;
                try { for (const ok of [true, false]) { M.decor({ focus: { c: 12, r: 9 }, cell: { c: 12, r: 9, ok }, selected: { c: 12, r: 9 } }); all('marks', M.group); } } finally { M.decor({}); }
                all('sky', w.sky.group);
                w.scene.traverse(o => { if (o.name === 'itemHalo') take('halo', o.material); if (/^dragItem/.test(o.name)) take('drag', o.material); });
                all('sign', w.parts.places.things.sign);
                return { seen, fog: !!w.scene.fog };
            })()`);
            say('      ' + Object.keys(o.seen).map(k => k + ' ' + o.seen[k].n + ' 個（吃霧 ' + o.seen[k].bad + '）').join('、'));
            const why = [];
            for (const [k, min] of [['halo', 1], ['marks', 8], ['sky', 5], ['drag', 2]]) { const a = o.seen[k]; if (!a || a.n < min) why.push(k + ' 只找到 ' + (a ? a.n : 0) + ' 個材質（要 ≥ ' + min + '）'); else if (a.bad) why.push(k + ' 有 ' + a.bad + ' 個會吃霧'); }
            if (!o.fog) why.push('沒加 ?nofog，scene.fog 卻是 null');
            if (!o.seen.sign || o.seen.sign.bad !== o.seen.sign.n) why.push('告示板應該要吃霧（對照用）');
            if (why.length) return why.join('；');
        });
        await step('sky', 'N1 家長設定「會動的背景」關掉：雲和大冠鷲停住、還在畫面上；打開又動', async () => {
            const o = await run(`(async () => {
                const { AppSettings } = await import('/src/core/settings.js'), g = __g34.screens.camp.game, was = AppSettings.ambientEnabled;
                const t = () => { const i = g.world.sky.info; return [i.cloudT, i.eagleT]; }, move = () => { const a = t(); g.simulate(1); const b = t(); return b[0] - a[0] + b[1] - a[1]; };
                try { AppSettings.ambientEnabled = true; const on = move(); AppSettings.ambientEnabled = false; const off = move(), i = g.world.sky.info; const shown = i.visible && i.eagleOn; AppSettings.ambientEnabled = true; return { on, off, shown, again: move() }; }
                finally { AppSettings.ambientEnabled = was; }
            })()`);
            if (!(o.on > 1.5 && o.off === 0 && o.shown && o.again > 1.5)) return JSON.stringify(o);
        });
    }
    /** 固定物合併 N2（段名 merge）：真的手指點五個固定物 → 走到站位、做它自己的事。擺滿之前走。 */
    async function mergeTapStep() {
        if (!is3d()) return;
        const FIVE = [      // 隊員先站哪裡（離它幾格、在畫面裡、走得過去的地方）、到了之後怎麼知道有做它的事
            ['sign', 11.5, 9.5, () => untilG('g.sheets.today', 3000)],
            ['fire', 10.5, 9.5, () => untilG('g.sheets.fire', 3000)],
            ['plant', 7.5, 8.5, () => untilG('g.bubble && /小盆栽/.test(g.bubble.title)', 3000)],
            ['tent', 10.5, 9.5, () => until(async () => (await call('state')).current === 'dressup', 3000)],
            ['ruins', 22.5, 6.5, () => until(async () => (await call('state')).current === 'build', 3000)]
        ];
        // near＝中心沒畫到它時，可以改點它的框裡最近的有畫到的一點。只給盆栽用（見下面）；別的四樣一律點正中央，沒畫到就讓這一步紅
        const TAP_AT = (id, near) => '(() => { const w = g.world, c = g.center("' + id + '"), b = w.boxOf("' + id + '"); if (!c || !b) return c;'
            + ' const drawn = q => { const i = w.pickInfo(q), m = i && i.candidates.find(o => o.id === "' + id + '"); return !!m && m.pixel !== null; };'
            + ' if (' + (near ? 'false' : 'true') + ' || drawn(c)) return { x: c.x, y: c.y, moved: 0 }; let best = null, far = Infinity;'
            + ' for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const q = w.stage.globalOf(b.x0 + (b.x1 - b.x0) * i / 12, b.y0 + (b.y1 - b.y0) * j / 12), d = Math.hypot(q.x - c.x, q.y - c.y); if (d < far && drawn(q)) { far = d; best = { x: q.x, y: q.y, moved: Math.round(d) }; } }'
            + ' return best || { x: c.x, y: c.y, moved: 0 }; })()';
        await step('merge', 'N2 真的手指點五個固定物（告示板、營火、盆栽、帳篷、石頭迷宮）：點到的是它、隊員走到它的站位、做它自己的事', async () => {
            const why = [], shifted = [];
            for (const [id, x, y, done] of FIVE) {
                await run('__g34.screens.camp.open()');
                await call('skyStand', x, y, 'mid', 1.5);
                if (id === 'plant') await G('g.world.setFixedIcon("plant", "🌿")');     // 固定用最難點的那一階，單獨跑和整份跑才測到一樣的東西
                await sleep(200);
                // 盆栽是表情符號，長到 🌿 那一階中心剛好是葉子中間的空隙（合併之前就這樣）：中心沒畫到它，才在它的框裡找最近的有畫到的一點；畫到了卻點到別的照樣算錯。
                // 這條退路只給盆栽：別的四樣中心沒畫到就是壞了。有沒有挪、挪幾個像素每次都印出來
                const p = await G(TAP_AT(id, id === 'plant')), got = p && await G('g.pick(' + p.x + ',' + p.y + ')'), stand = await G('g.map.places[' + JSON.stringify(id) + '].stand');
                if (p && p.moved) shifted.push(id + ' 挪 ' + p.moved + ' 像素');
                if (got !== id) { why.push(id + '：點它拿到 ' + got); continue; }
                await finger.tap(p);
                if (!(await untilG('g.hero.walking || g.hero.path > 0', 1500))) { why.push(id + '：點了沒有開始走'); continue; }
                await G('g.arrive()');
                if (!(await until(async () => (await call('heroDist', stand[0], stand[1])) < 0.8, 3000))) why.push(id + '：沒走到站位 ' + stand);
                if (!(await done())) why.push(id + '：走到了，沒有做它的事');
                if ((await run('__g34.nav.current')) !== 'camp') { await run('__g34.nav.show("camp")'); await sleep(900); }
            }
            await G('g.world.setFixedIcon("plant", g.fixed.plant.info.icon)');
            await run('__g34.screens.camp.open()');
            say('      沒有點正中央的：' + (shifted.join('、') || '沒有') + '（只有盆栽可以挪）');
            if (why.length) return why.join('；');
        });
    }
    /** 固定物合併 N2（段名 merge）：滿載省了多少、隊員在後面時只有那一樣變淡、營火的火照樣會動。 */
    async function mergeSteps() {
        if (!is3d()) return;
        const N1_FULL = 104, SAVE = 20;         // 104＝N1 做完、N2 之前量的（2026-12-30，1600×900；同一個站位、同一份滿載的存檔）
        const at0 = await G('({ x: g.hero.x, y: g.hero.y })'), home = async () => { await call('skyStand', at0.x, at0.y, 'mid', 1.5); await sleep(300); };
        await step('merge', 'N2 滿載（80 件＋小屋＋30 朵花）draw call ≤ ' + (N1_FULL - SAVE) + '（N1 是 ' + N1_FULL + '，要少 ' + SAVE + ' 個以上）；三樣畫出來的 draw call ≤ 13', async () => {
            await gardenPrepFull();
            await call('seedGarden', 'all');
            await home();
            await sleep(1500);
            let calls = 0, tri = 0;
            for (let i = 0; i < 6; i++) { const m = await sampleNow(); calls = Math.max(calls, m.calls); tri = Math.max(tri, m.triangles); await sleep(150); }
            const n = await G('g.items.length'), flowers = await G('g.world.flowers && g.world.flowers.info.plants');
            // 同一刻把三樣藏起來再畫一次：差的就是它們真的用掉幾個 draw call
            const three = await G('(() => { const w = g.world, T = w.parts.places.things, ids = ["sign", "fire", "ruins"], on = () => { w.frame(0, { render: true }); return g.view3d.calls; }, a = on(); try { ids.forEach(k => { T[k].visible = false; }); return a - on(); } finally { ids.forEach(k => { T[k].visible = true; }); } })()');
            say('      地上 ' + n + ' 件、花 ' + flowers + ' 朵：draw call 最多 ' + calls + '（比 N1 少 ' + (N1_FULL - calls) + '）｜三角形 ' + tri + '｜告示板＋營火＋遺跡 ' + three + ' 個 draw call');
            const why = [];
            if (n < 60 || flowers !== 30) why.push('沒有擺滿：' + n + ' 件、' + flowers + ' 朵花');
            if (!(calls > 0 && calls <= N1_FULL - SAVE)) why.push('滿載 draw call ' + calls + '，沒有比 N1 少 ' + SAVE + ' 個以上');
            if (!(three > 0 && three <= 13)) why.push('三樣用了 ' + three + ' 個 draw call');
            if (why.length) return why.join('；');
        });
        await step('merge', 'N2 隊員走到帳篷、告示板、石頭迷宮後面：只有那一樣變淡（每一個不是影子的零件都淡、別樣的零件不動）；走開 → 放回去', async () => {
            const look = () => G(`(() => { const T = g.world.parts.places.things, out = { faded: {}, mats: {} };
                for (const id of Object.keys(T)) { const l = []; T[id].traverse(o => { if (o.isMesh && o.visible && o.material.depthWrite) l.push(o.material.transparent ? Math.round(o.material.opacity * 1000) / 1000 : 1); }); out.mats[id] = l; }
                for (const id of ['tent', 'sign', 'ruins']) out.faded[id] = g.world.faded[id];
                return out; })()`);
            const why = [], line = [];
            for (const [id, x, y] of [['tent', 12.5, 4.5], ['sign', 14.5, 5.5], ['ruins', 24.5, 1.5]]) {
                await call('skyStand', x, y, 'mid', 3);
                const a = await look();
                line.push(id + ' ' + a.faded[id] + '［' + a.mats[id].join(' ') + '］');
                if (!(a.faded[id] < 0.9)) why.push('隊員在 ' + id + ' 後面，faded 還是 ' + a.faded[id]);
                if (!a.mats[id].length || a.mats[id].some(o => !(o < 0.9))) why.push(id + ' 有零件沒變淡：' + a.mats[id]);
                for (const k of Object.keys(a.mats)) if (k !== id && !(a.faded[k] < 0.999) && a.mats[k].some(o => o !== 1)) why.push(id + ' 變淡時 ' + k + ' 的零件也變了：' + a.mats[k]);
                await call('skyStand', 13.5, 12.5, 'mid', 3);
                const b = await look();
                if (Object.keys(b.mats).some(k => b.mats[k].some(o => o !== 1))) why.push('走開之後沒放回去：' + JSON.stringify(b.mats));
            }
            say('      ' + line.join('｜'));
            await home();
            if (why.length) return why.join('；');
        });
        await step('merge', 'N2 營火：火焰照樣會動（同一個鏡頭隔 0.2 秒各畫一張，火的像素有變、石頭和木柴沒變）', async () => {
            await call('skyStand', 11.5, 9.5, 'near', 4);
            const o = await run(`(() => {
                const g = __g34.screens.camp.game, fire = g.world.parts.places.things.fire, flame = fire.children.find(k => k.isGroup);
                const under = (o, root) => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };
                const preds = [o => under(o, flame), o => under(o, fire) && !under(o, flame), () => false];
                const a = __c.layerShots(preds).out; g.simulate(0.2); const b = __c.layerShots(preds).out;
                const diff = (p, q) => { let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 24) n++; return n; };
                return { flame: diff(a[0], a[2]), still: diff(a[1], a[2]), flameMoved: diff(a[0], b[0]), stillMoved: diff(a[1], b[1]) };
            })()`);
            say('      火焰 ' + o.flame + ' 個像素、0.2 秒後變了 ' + o.flameMoved + '｜石頭、木柴、影子 ' + o.still + ' 個像素、變了 ' + o.stillMoved);
            await home();
            if (!(o.flame > 500 && o.still > 500)) return '火或石頭沒有畫出來：' + JSON.stringify(o);
            if (!(o.flameMoved > 100)) return '火沒有動：' + JSON.stringify(o);
            if (o.stillMoved > 100) return '石頭、木柴跟著動了（或鏡頭還在動）：' + JSON.stringify(o);
        });
    }
    /** 可以點的動植物 N3（段名 nature）：八種各自的格子和站位從 naturerules 拿；隊員先站的地方離牠兩三格、牠在畫面裡。 */
    const NATURE_FROM = { 'nat-aroid': [4.5, 3.5], 'nat-fungi': [2.5, 5.5], 'nat-fern': [2.5, 7.5], 'nat-treefern': [2.5, 10.5], 'nat-goldenrain': [24.5, 10.5], 'nat-snail': [3.5, 3.5], 'nat-spider': [23.5, 12.5], 'nat-dragonfly': [2.5, 8.5] };
    const natureRules = () => run('import("/src/modules/grade34/naturerules.js").then(m => m.FIXED_NATURE)');
    /** 畫面上現在看得到的每一個字（Pixi 的文字節點，一路到最上層都看得見的），空白和換行拿掉接成一串。 */
    const screenText = () => run('(() => { const out = []; const walk = n => { if (!n || n.visible === false || n.renderable === false || n.alpha === 0) return; if (typeof n.text === "string") out.push(n.text); (n.children || []).forEach(walk); }; walk(__g34.pixi.stage); return out.join("|").replace(/\\s+/g, ""); })()');
    /** 動植物資料裡會變成字的那幾格（空白拿掉）：bubble＝泡泡上的（事實、安全提醒；NATURE_CHECKED 的日期管的是這兩樣），book＝圖鑑才會用到的（問的話、住哪裡、吃什麼、什麼時候；還沒審，現在哪裡都不能出現）。 */
    const natureWords = async () => {
        const o = await run('Promise.all([import("/src/modules/grade34/naturedata.js"), import("/src/modules/grade34/camphints.js")]).then(([d, h]) => ({ N: d.NATURE, C: d.NATURE_CHECKED, wait: h.NATURE_WAIT, book: h.NATURE_BOOK_ON }))');
        const strip = t => t.replace(/\s+/g, ''), ids = Object.keys(o.N), pick = (id, l) => l.filter(Boolean).map(t => ({ id, t: strip(t) }));
        o.bubble = [].concat(...ids.map(id => pick(id, [o.N[id][2], o.N[id][5].care])));
        o.books = [].concat(...ids.map(id => pick(id, [o.N[id][3], o.N[id][5].home, o.N[id][5].eats, o.N[id][5].when])));
        /** 現在畫面上點的是 id、那兩樣可以顯示（shown）時，哪些字不能出現：圖鑑的全部，加上不是牠的、或還不能顯示的泡泡字。 */
        o.secret = (id, shown) => o.books.concat(o.bubble.filter(w => !(shown && w.id === id))).map(w => w.t);
        return o;
    };
    /** 把這幾種的審稿日期在「這個網頁的記憶體裡」換掉（模組匯出的是同一個物件；跟 logic-test 對 FLOWER_CHECKED 的做法一樣）。硬碟上的檔不動、重新整理就沒了，不是 App 的開關。用完要用原本的日期放回去。 */
    const setChecked = dates => run('import("/src/modules/grade34/naturedata.js").then(m => (Object.assign(m.NATURE_CHECKED, ' + JSON.stringify(dates) + '), true))');
    /** 那五格上原本的樹有沒有畫：那一格正中間 0.2 格以內有沒有不透明、看得見的 InstancedMesh 的一片。 */
    const treesAt = () => G(`(() => { const out = {}, T = g.world.THREE, m = new T.Matrix4(); for (const k of ["2,1", "0,4", "0,6", "0,9", "27,9"]) { const c = k.split(",").map(Number); let n = 0;
        g.world.scene.traverse(o => { if (!o.isInstancedMesh || o.material.transparent || o.name.indexOf("nature") === 0) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const e = m.elements; if (Math.hypot(e[12] - c[0] - 0.5, e[14] - c[1] - 0.5) < 0.2 && e[0] * e[0] + e[1] * e[1] + e[2] * e[2] > 1e-4) n++; } }); out[k] = n; } return out; })()`);
    async function natureTapSteps() {
        if (!is3d()) return;
        if (!wanted('nature')) return;
        const RULES = await natureRules(), J = JSON.stringify;
        // 這一段把隊員帶到很多地方；做完放回原本的位置和鏡頭，後面的步驟看到的才跟沒有這一段時一樣（佈置時鏡頭看著隊員，隊員在哪會影響後面拖擺設的起點）
        const at0 = await G('({ x: g.hero.x, y: g.hero.y, cam: g.world.camName, fov: g.world.camera.fov })');
        /** 泡泡收掉、隊員放到那裡、鏡頭到位。 */
        const stand = async (p, cam = 'mid') => { await run('__g34.screens.camp.open()'); await G('(g.tapCell(11, 8), true)'); await call('skyStand', p[0], p[1], cam, 1.5); await sleep(200); };
        await step('nature', 'N3 真的手指點八種：點到的是牠、隊員走到牠左右旁邊、牠動一下、泡泡是名字和那一句、記成看過', async () => {
            const why = [], line = [];
            if ((await G('g.nature.ids.length')) !== 8) return '營地上的動植物是 ' + J(await G('g.nature.ids'));
            for (const f of RULES) {
                await stand(NATURE_FROM[f.id]);
                const p = await G('g.center(' + J(f.id) + ')'), got = p && await G('({ nat: g.natureAt(' + p.x + ',' + p.y + '), other: g.pick(' + p.x + ',' + p.y + '), taps: g.nature.taps, seen: __g34.Save.seen(' + J(f.id) + ') })');
                if (!p || got.nat !== f.id || got.other) { why.push(f.id + '：點正中央拿到 ' + J(got)); continue; }
                if (got.seen) why.push(f.id + '：還沒點就已經是看過了');
                await run('import("/src/core/audio.js").then(({ VoiceService: V }) => { if (!V.__n3) { V.__n3 = V.playEffect; V.playEffect = function (n, r) { (window.__n3sfx = window.__n3sfx || []).push([n, r]); return V.__n3.apply(this, arguments); }; } window.__n3sfx = []; return true; })');
                await finger.tap(p);
                if (!(await untilG('g.hero.walking || g.hero.path > 0', 1500))) { why.push(f.id + '：點了沒有開始走'); continue; }
                await G('g.arrive()');
                if (!(await untilG('g.nature.taps === ' + (got.taps + 1), 3000))) { why.push(f.id + '：走到了，牠沒有反應'); continue; }
                const o = await run('Promise.all([import("/src/modules/grade34/naturedata.js"), import("/src/modules/grade34/camphints.js")]).then(([d, h]) => { const g = __g34.screens.camp.game, r = d.NATURE[' + J(f.id) + ']; return { last: g.nature.last, stood: g.nature.stood, acting: g.nature.acting, bubble: g.bubble && { title: g.bubble.title, text: g.bubble.text, action: g.bubble.action && g.bubble.action.caption }, name: r[0], want: r[2] + r[5].care, book: h.NATURE_BOOK_ON ? h.NATURE_BOOK : null, seen: __g34.Save.seen(' + J(f.id) + '), x: g.hero.x, y: g.hero.y }; })');
                if (o.last !== f.id || !o.acting.includes(f.id)) why.push(f.id + '：動的是 ' + o.last + '／' + o.acting);
                if (!o.stood || !f.beside.some(s => Math.hypot(o.x - s[0] - 0.5, o.y - s[1] - 0.5) < 0.35)) why.push(f.id + '：隊員站在 (' + o.x.toFixed(1) + ', ' + o.y.toFixed(1) + ')，要在 ' + J(f.beside));
                if (!o.bubble || o.bubble.title !== o.name || o.bubble.text !== o.want || (o.bubble.action || null) !== o.book) why.push(f.id + '：泡泡是 ' + J(o.bubble));
                if (!o.seen) why.push(f.id + '：沒有記成看過');
                const heard = await run('window.__n3sfx || []'); if (!heard.some(h => h[0] === f.sfx[0] && h[1] === f.sfx[1])) why.push(f.id + '：沒有出牠的聲音（出了 ' + J(heard) + '）');
                await sleep(300);
                await shotOf('nature-點-' + f.id);
                line.push(f.id.slice(4) + ' (' + o.stood.c + ',' + o.stood.r + ')');
            }
            await run('import("/src/core/audio.js").then(({ VoiceService: V }) => { if (V.__n3) { V.playEffect = V.__n3; delete V.__n3; } return true; })');
            say('      走到：' + line.join('、'));
            if (why.length) return why.join('；');
        });
        await step('nature', 'N3 審稿：八種各試「沒審過／審過」×「一般／草稿模式」——審過或草稿就看得到牠的事實和安全提醒、沒審過只說「等大人看過就會出現」；圖鑑的欄位怎樣都不出現', async () => {
            const why = [], W = await natureWords(), was = await run('__g34.Daily.draft'), strip = t => t.replace(/\s+/g, '');
            let looked = 0;
            try {
                for (const f of RULES) for (const date of ['', '2026-12-31']) for (const draft of [false, true]) {
                    const shown = !!date || draft, what = f.id + (date ? '（審過' : '（沒審過') + (draft ? '、草稿模式）' : '）'), r = W.N[f.id], said = shown ? r[2] + r[5].care : W.wait;
                    await setChecked({ [f.id]: date });
                    await run('(__g34.Daily.draft = ' + draft + ', true)');
                    await stand(NATURE_FROM[f.id]);
                    await G('(g.tapNature(' + J(f.id) + '), g.arrive(), true)');
                    if (!(await untilG('g.bubble && g.bubble.title === ' + J(r[0]), 2000))) { why.push(what + '：沒有泡泡'); continue; }
                    await sleep(120);
                    const text = await screenText(), b = await G('g.bubble.text'), leak = W.secret(f.id, shown).filter(t => text.includes(t));
                    looked++;
                    if (b !== said || !text.includes(strip(said))) why.push(what + '：泡泡是「' + b + '」，要「' + said + '」（畫面上' + (text.includes(strip(said)) ? '有' : '沒有') + '）');
                    if (leak.length) why.push(what + '：畫面上有 ' + J(leak));
                }
            } finally { await setChecked(W.C); await run('(__g34.Daily.draft = ' + J(was) + ', true)'); }
            say('      看了 ' + looked + ' 個泡泡；泡泡的字 ' + W.bubble.length + ' 句、圖鑑的字 ' + W.books.length + ' 句');
            if (looked !== RULES.length * 4) why.push('只看到 ' + looked + ' 個泡泡');
            if (why.length) return why.join('；');
        });
        await step('nature', 'N3 動植物的泡泡沒有「看圖鑑」鈕（八種、審過和沒審過都一樣；N4 把 NATURE_BOOK_ON 打開之後就要有）；擺設的泡泡照舊有', async () => {
            const why = [], on = await run('import("/src/modules/grade34/camphints.js").then(h => h.NATURE_BOOK_ON)'), was = await run('__g34.Daily.draft'), dates = (await natureWords()).C;
            const shown = async () => ({ text: (await screenText()).includes('看圖鑑'), action: await G('!!(g.bubble && g.bubble.action)') });
            try {
                for (const f of RULES) for (const [date, draft] of [['', false], ['', true], ['2026-12-31', false]]) {
                    await setChecked({ [f.id]: date });
                    await run('(__g34.Daily.draft = ' + draft + ', true)');
                    await stand(NATURE_FROM[f.id]);
                    await G('(g.tapNature(' + J(f.id) + '), g.arrive(), true)');
                    if (!(await untilG('g.nature.last === ' + J(f.id) + ' && !!g.bubble', 2000))) { why.push(f.id + '：沒有泡泡'); continue; }
                    await sleep(120);
                    const o = await shown();
                    if (o.text !== on || o.action !== on) why.push(f.id + (date ? '（審過）' : draft ? '（草稿）' : '（沒審過）') + '：鈕 ' + J(o) + '，要 ' + on);
                }
            } finally { await setChecked(dates); await run('(__g34.Daily.draft = ' + was + ', true)'); }
            const item = await G('(g.items.find(t => t.id.indexOf("camp-") !== 0) || {}).id');
            await stand([11.5, 9.5]);
            await G('(g.tapThing(' + J(item) + '), g.arrive(), true)');
            await untilG('!!g.bubble', 2000); await sleep(120);
            const o = await shown();
            if (!o.text || !o.action) why.push('擺設 ' + item + ' 的泡泡：' + J(o) + '，要有「看圖鑑」');
            say('      八種都' + (on ? '有' : '沒有') + '「看圖鑑」；擺設 ' + item + ' 有');
            if (why.length) return why.join('；');
        });
        await step('nature', 'N3 牠前面擺一件擺設：兩個疊在一起的地方點下去還是擺設；四周擺滿走不到：點了原地照樣有反應', async () => {
            const why = [], ids = await G('g.items.map(t => t.id).filter(id => id.indexOf("camp-") !== 0).slice(0, 2)');
            if (ids.length < 2) return '地上沒有兩件可以搬的擺設';
            const home = await G('[g.cellOf(' + J(ids[0]) + '), g.cellOf(' + J(ids[1]) + ')]');
            const m0 = await G('g.moveItem(' + J(ids[0]) + ', 22, 12)');
            await stand([20.5, 12.5], 'near');
            await sleep(600);
            const p = await G(`(() => { const w = g.world, b = w.boxOf(${J(ids[0])}); let best = null, n = 0, far = Infinity; const mid = w.stage.globalOf((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2); for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) { const q = w.stage.globalOf(b.x0 + (b.x1 - b.x0) * i / 24, b.y0 + (b.y1 - b.y0) * j / 24); if (g.natureAt(q.x, q.y) !== 'nat-spider') continue; n++; if (g.pick(q.x, q.y) !== ${J(ids[0])}) return { bad: g.pick(q.x, q.y), x: q.x, y: q.y }; const d = Math.hypot(q.x - mid.x, q.y - mid.y); if (d < far) { far = d; best = { x: q.x, y: q.y }; } } return best && Object.assign(best, { n }); })()`);
            if (!p) why.push('擺設在 ' + J(m0) + '，跟蜘蛛沒有疊到（這一步沒測到）');
            else if (p.bad !== undefined) why.push('擺設的框裡、跟蜘蛛疊到的一點拿到 ' + p.bad);
            else {
                const t0 = await G('g.nature.taps'), name = await G('g.world && __g34.Finds.findById(' + J(ids[0]) + ').name');
                await finger.tap(p); await sleep(150); await G('g.arrive()'); await sleep(400);
                const o = await G('({ taps: g.nature.taps, title: g.bubble && g.bubble.title })');
                if (o.taps !== t0 || o.title !== name) why.push('疊到的地方點下去：泡泡是 ' + o.title + '（要 ' + name + '）、動植物多反應了 ' + (o.taps - t0) + ' 次');
                say('      疊到的取樣點 ' + p.n + ' 個，都拿到擺設');
            }
            await G('(g.moveItem(' + J(ids[0]) + ', ' + home[0].c + ', ' + home[0].r + '), true)');
            // 倒木和香菇只有 (1,4) 一格站得到，擺一件就走不到了
            const m1 = await G('g.moveItem(' + J(ids[1]) + ', 1, 4)');
            await stand([2.5, 5.5]);
            const b0 = await G('({ taps: g.nature.taps, x: g.hero.x, y: g.hero.y, at: g.cellOf(' + J(ids[1]) + ') })');
            if (!b0.at || b0.at.c !== 1 || b0.at.r !== 4) why.push('擺設沒有放到 (1,4)：' + J(m1));
            const q = await G(`(() => { const w = g.world, b = w.boxOf('nat-fungi'); let best = null, far = Infinity, c = g.center('nat-fungi'); for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) { const q = w.stage.globalOf(b.x0 + (b.x1 - b.x0) * i / 24, b.y0 + (b.y1 - b.y0) * j / 24), d = Math.hypot(q.x - c.x, q.y - c.y); if (d < far && g.natureAt(q.x, q.y) === 'nat-fungi' && !g.pick(q.x, q.y)) { far = d; best = { x: q.x, y: q.y }; } } return best; })()`);
            if (!q) why.push('倒木旁邊擺了東西之後，沒有一點點得到倒木');
            else {
                await finger.tap(q); await sleep(400);
                const o = await G('({ taps: g.nature.taps, stood: g.nature.stood, x: g.hero.x, y: g.hero.y, title: g.bubble && g.bubble.title })');
                if (o.taps !== b0.taps + 1 || o.stood !== null || o.title !== '倒木和香菇' || Math.hypot(o.x - b0.x, o.y - b0.y) > 0.05) why.push('走不到時點了：' + J(o));
            }
            await G('(g.moveItem(' + J(ids[1]) + ', ' + home[1].c + ', ' + home[1].r + '), true)');
            if (why.length) return why.join('；');
        });
        await step('nature', 'N3 佈置模式、小屋裡面：同一個位置點不到牠；「會動的背景」關掉：平常的小動作停住、點了照樣動', async () => {
            const why = [];
            for (const f of RULES) {
                await stand(NATURE_FROM[f.id]);
                await G('(g.decorate(true), true)'); await sleep(700);
                const p = await G('g.center(' + J(f.id) + ')'), t0 = await G('g.nature.taps');
                if (p && await G('g.natureAt(' + p.x + ',' + p.y + ')')) why.push('佈置時點得到 ' + f.id);
                if (p && p.x > 20 && p.y > 140 && p.x < WIDTH - 20 && p.y < HEIGHT - 20) { await finger.tap(p); await sleep(150); await G('g.arrive()'); if ((await G('g.nature.taps')) !== t0) why.push('佈置時手指點 ' + f.id + ' 有反應'); }
                await G('(g.decorate(false), true)');
            }
            await G('(g.enterHut(), true)'); await sleep(900);
            for (const f of RULES) { const p = await G('g.center(' + J(f.id) + ')'); if (p && await G('g.natureAt(' + p.x + ',' + p.y + ')')) why.push('屋裡點得到 ' + f.id); if (await G('g.tapNature(' + J(f.id) + ')')) why.push('屋裡 tapNature 有反應：' + f.id); }
            await G('(g.exitHut(), true)'); await sleep(700);
            const SET = 'import("/src/core/settings.js").then(m => { m.AppSettings.ambientEnabled = ';
            const clock = () => G('g.world.nature.info.clock');
            await run(SET + 'false; return true; })');
            await sleep(200);
            const c0 = await clock(); await G('(g.simulate(1), true)'); const c1 = await clock();
            const act = await G('(() => { const n = g.world.nature, v = n.vertices("nat-snail"), a = Array.from(v.array.slice(v.start * 3, (v.start + v.count) * 3)); n.act("nat-snail"); g.simulate(0.6); let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - v.array[v.start * 3 + i])); return d; })()');
            await run(SET + 'true; return true; })');
            await sleep(200);
            await G('(g.simulate(1), true)'); const c2 = await clock();
            if (c1 !== c0) why.push('關掉之後還在動（' + (c1 - c0).toFixed(2) + ' 秒）');
            if (!(act > 0.05)) why.push('關掉之後點蝸牛沒有動（' + act + '）');
            if (!(c2 > c1 + 0.9)) why.push('打開之後沒有繼續動');
            if (why.length) return why.join('；');
        });
        await step('nature', 'N3 隊員站在牠旁邊：牠沒把隊員蓋掉一半以上（近、中鏡頭）；隊員也沒擋住牠的正中央', async () => {
            const why = [], line = [];
            for (const f of RULES) for (const cam of ['near', 'mid']) {
                const s = f.beside[0];
                await stand([s[0] + 0.5, s[1] + 0.5], cam);
                const o = await run(`(() => { const g = __g34.screens.camp.game, w = g.world, nat = w.nature.group, hr = w.hero.inner.root, under = (o, a) => { for (let p = o; p; p = p.parent) if (p === a) return true; return false; };
                    const hero = o => under(o, hr) && o.renderOrder >= 0, s = __c.layerShots([() => false, hero, () => true, o => !under(o, nat)]).out, d = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]);
                    let body = 0, hid = 0; for (let i = 0; i < s[0].length; i += 4) if (d(s[1], s[0], i) > 40) { body++; if (d(s[2], s[3], i) > 40) hid++; }
                    const c = g.center(${J(f.id)}); return { body, hid, at: c && g.pick(c.x, c.y) }; })()`);
                const k = o.hid / Math.max(1, o.body);
                if (o.body < 1500) why.push(f.id + ' ' + cam + '：隊員只有 ' + o.body + ' 個像素（沒量到）');
                if (k > 0.5) why.push(f.id + ' ' + cam + '：隊員被蓋掉 ' + Math.round(k * 100) + '%');
                if (o.at === 'hero') why.push(f.id + ' ' + cam + '：隊員擋在牠正中央前面');
                line.push(f.id.slice(4) + ' ' + (cam === 'near' ? '近' : '中') + ' ' + Math.round(k * 100) + '%');
                if (cam === 'mid') await shotOf('nature-旁邊-' + f.id);
            }
            say('      隊員被蓋掉：' + line.join('、'));
            if (why.length) return why.join('；');
        });
        await step('nature', 'N3 隊員走到筆筒樹、台灣欒樹後面和旁邊每一個站得上去的格子：看得到的隊員 ≥ 50%（跟把動植物藏起來比；近、中鏡頭）；變淡時照樣點得到、走開就放回去', async () => {
            const why = [], line = [];
            const cells = await run(`import("/src/modules/grade34/campgrid.js").then(cg => { const m = __g34.screens.camp.game.map, out = []; for (const [id, c, r] of [["nat-treefern", 0, 9], ["nat-goldenrain", 27, 9]]) { const add = (cc, rr) => { if (!cg.isBlocked(m, cc, rr, {})) out.push({ id, c: cc, r: rr }); }; add(c - 1, r); add(c + 1, r); for (const dr of [1, 2, 3]) for (const dc of [-2, -1, 0, 1, 2]) add(c + dc, r - dr); } return out; })`);
            for (const id of ['nat-treefern', 'nat-goldenrain']) if (cells.filter(k => k.id === id).length < 5) why.push(id + ' 旁邊站得上去的格子只有 ' + J(cells));
            if (!cells.some(k => k.c === 27 && k.r === 8)) why.push('沒有量到 (27,8)');
            for (const k of cells) for (const cam of ['near', 'mid']) {
                await stand([k.c + 0.5, k.r + 0.5], cam);
                // 只畫隊員的那張描出隊員的樣子；同一個像素「有隊員」跟「沒有隊員」差多少＝那裡看得到多少隊員，再跟動植物藏起來時比。
                //   seen＝看得出有隊員的像素剩幾成（驗收用的算法）；strong＝那個差剩幾成（整個不透明＝0、透明度 0.45 蓋滿約 0.55，樹冠疊兩層的地方再少一點，所以要 0.4）
                const o = await run(`(() => { const g = __g34.screens.camp.game, w = g.world, nat = w.nature.group, hr = w.hero.inner.root, under = (o, a) => { for (let p = o; p; p = p.parent) if (p === a) return true; return false; };
                    const N = o => under(o, nat), H = o => under(o, hr), body = o => H(o) && o.renderOrder >= 0, s = __c.layerShots([() => false, body, () => true, o => !H(o), o => !N(o), o => !N(o) && !H(o)]).out;
                    const d = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); let n = 0, all = 0, sum = 0, sum0 = 0;
                    for (let i = 0; i < s[0].length; i += 4) { if (d(s[1], s[0], i) <= 12 && s[1][i + 3] === s[0][i + 3]) continue; const b = d(s[4], s[5], i), a = d(s[2], s[3], i); if (b <= 12) continue; n++; if (a > 12) all++; sum0 += b; sum += Math.min(a, b); }
                    return { n, seen: all / Math.max(1, n), strong: sum / Math.max(1, sum0), a: w.faded.nature[${J(k.id)}] }; })()`), at = k.id.slice(4) + ' (' + k.c + ',' + k.r + ') ' + (cam === 'near' ? '近' : '中');
                if (o.n < 1500) why.push(at + '：隊員只有 ' + o.n + ' 個像素（沒量到）');
                if (!(o.seen >= 0.5)) why.push(at + '：隊員只看得到 ' + Math.round(o.seen * 100) + '%');
                if (!(o.strong >= 0.4)) why.push(at + '：隊員的顏色只透出 ' + Math.round(o.strong * 100) + '%（變得不夠淡）');
                line.push(at + ' ' + Math.round(o.seen * 100) + '%／' + Math.round(o.strong * 100) + '%' + (o.a < 1 ? '〔淡 ' + o.a + '〕' : ''));
                if (k.c === 27 && k.r === 8) await shotOf('nature-欒樹後面-' + cam);
            }
            say('      看得到幾成／顏色透出幾成：' + line.join('、'));
            // 變淡的那一下多幾個 draw call；變淡時點得到（跟沒變淡時一樣）；走開放回去、draw call 也放回去
            for (const cam of ['near', 'mid']) {
                await stand([27.5, 8.5], cam);
                const c = await G('(() => { const w = g.world, n = w.nature.group, on = () => { w.frame(0, { render: true }); return g.view3d.calls; }, all = on(); try { n.visible = false; return { all, own: all - on(), a: w.faded.nature["nat-goldenrain"], trees: Object.keys(w.faded.trees).length }; } finally { n.visible = true; } })()');
                say('      隊員站 (27,8) ' + (cam === 'near' ? '近' : '中') + '鏡頭：draw call ' + c.all + '，動植物 ' + c.own + ' 個（平常 3 個）、欒樹透明度 ' + c.a + '、另外淡出 ' + c.trees + ' 棵樹');
                if (!(c.a < 0.5)) why.push('隊員在 (27,8) ' + cam + '，欒樹沒有變淡（' + c.a + '）');
                if (!(c.own <= 4) || !(c.all <= 120)) why.push('變淡時 draw call ' + J(c));
            }
            const p = await G(`(() => { const w = g.world, b = w.boxOf('nat-goldenrain'), c = g.center('nat-goldenrain'); let best = null, far = Infinity; for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) { const q = w.stage.globalOf(b.x0 + (b.x1 - b.x0) * i / 24, b.y0 + (b.y1 - b.y0) * j / 24), d = Math.hypot(q.x - c.x, q.y - c.y); if (d < far && g.natureAt(q.x, q.y) === 'nat-goldenrain' && !g.pick(q.x, q.y)) { far = d; best = { x: q.x, y: q.y }; } } return best; })()`), t0 = await G('g.nature.taps');
            if (!p) why.push('變淡時沒有一點點得到欒樹');
            else { await finger.tap(p); await sleep(150); await G('g.arrive()'); if (!(await untilG('g.nature.taps === ' + (t0 + 1) + ' && g.nature.last === "nat-goldenrain"', 3000))) why.push('變淡時點欒樹沒有反應'); }
            await stand([20.5, 9.5]);
            const back = await G('({ a: g.world.faded.nature, n: g.world.nature.info.calls })');
            if (Object.values(back.a).some(a => a !== 1) || back.n !== 3) why.push('走開之後沒有放回去：' + J(back));
            if (why.length) return why.join('；');
        });
        await step('nature', 'N3 world 收掉（dispose）、建到一半壞掉收拾：兩條路都有叫動植物自己的 dispose（點擊用的方塊、影子那一批也放掉）', async () => {
            // 真的叫 createWorld3d 另外建一個（不碰現在開著的營地）：一次建好再收、一次讓後面的隊員建不起來。看動植物自己的東西有沒有放掉。
            // stage3d 收掉時會把還在場景裡的 geometry 和材質都放掉，所以光看畫得出來的那三個分不出 nature.dispose() 有沒有叫；沒進場景的點擊方塊（natureHits）和 InstancedMesh 自己的 dispose（natureShadows#）只有它會放
            const o = await run(`(async () => { const g = __g34.screens.camp.game, T = g.world.THREE, { createWorld3d } = await import("/src/modules/grade34/camp3d/world3d.js"), P = T.BufferGeometry.prototype, was = P.dispose, I = T.InstancedMesh.prototype, wasI = I.dispose, out = {}; let gone = [];
                P.dispose = function () { if (this.name && this.name.indexOf('nature') === 0) gone.push(this.name); return was.apply(this, arguments); };
                I.dispose = function () { if (this.name.indexOf('nature') === 0) gone.push(this.name + '#'); return wasI.apply(this, arguments); };
                try {
                    const w = createWorld3d({ map: g.map, pixi: __g34.nav.pixi || __g34.pixi, report: m => { out.report = String(m).slice(0, 120); } });
                    out.built = !!w.nature; w.dispose(); out.closed = gone; gone = [];
                    try { createWorld3d({ map: g.map, pixi: __g34.nav.pixi || __g34.pixi, report: () => null, get look() { throw new Error('故意建不起隊員'); } }); out.threw = ''; } catch (e) { out.threw = e.message; }
                    out.half = gone;
                } finally { P.dispose = was; I.dispose = wasI; }
                return out; })()`), WANT = ['natureAnimals', 'natureHits', 'naturePlants', 'natureShadows', 'natureShadows#'], same = a => J(Array.from(new Set(a)).sort()) === J(WANT);
            say('      ' + J(o));
            const why = [];
            if (!o.built || o.report) why.push('另外建的那一個不對：' + J(o));
            if (!same(o.closed)) why.push('world.dispose() 沒有釋放動植物：' + J(o.closed));
            if (o.threw !== '故意建不起隊員') why.push('沒有測到建到一半壞掉：' + o.threw);
            if (!same(o.half)) why.push('建到一半壞掉時沒有釋放動植物：' + J(o.half));
            if (why.length) return why.join('；');
        });
        await step('nature', 'N3 開關營地 20 次：geometry、texture 沒有一直變多；動植物每幀 ≤ 0.4 毫秒', async () => {
            const mem = () => G('(() => { const m = g.world.stage.renderer.info.memory; return { g: m.geometries, t: m.textures }; })()'), flip = async () => { await run('__g34.nav.show("hub")'); await sleep(60); await run('__g34.nav.show("camp")'); await sleep(120); };
            await stand([11.5, 9.5]);
            for (let i = 0; i < 2; i++) await flip();
            await sleep(500);
            const a = await mem();
            for (let i = 0; i < 20; i++) await flip();
            await sleep(500);
            const b = await mem(), ms = await G('(() => { const w = g.world; for (let i = 0; i < 240; i++) w.frame(1 / 60, { render: false }); return w.frameInfo.steps.nature; })()');
            say('      geometry ' + a.g + ' → ' + b.g + '、texture ' + a.t + ' → ' + b.t + '｜每幀 ' + (ms === undefined ? '?' : ms.toFixed(3)) + ' 毫秒（最近 120 幀平均）');
            if (b.g > a.g || b.t > a.t) return '開關 20 次之後變多了：' + J({ a, b });
            if (!(ms <= 0.4)) return '每幀 ' + ms + ' 毫秒，超過 0.4';
        });
        await stand([at0.x, at0.y], at0.cam || 'mid');
        // 視角也要一模一樣：拉到「近」再回來，camera3d 差不到 0.01 度就不再更新（留在 28.007 之類），畫面看不出來，
        // 但 acts 那一步照螢幕座標挑拖去哪一格，(8,7) 剛好在線上（0.62），差這一點就換一格拖
        await G('(g.world.camera.fov = ' + at0.fov + ', g.world.camera.updateProjectionMatrix(), true)');
        await run('__g34.screens.camp.open()');
    }
    /** 可以點的動植物 N3：滿載時多幾個 draw call（N2 做完是 79～80，要多 3 個以內）。 */
    async function natureFullStep() {
        if (!is3d()) return;
        const N2_FULL = 80, MORE = 3; const at0 = await G('({ x: g.hero.x, y: g.hero.y })');      // 站在原本站得住的地方量（固定一格的話，擺滿時那一格可能有擺設）
        await step('nature', 'N3 滿載（80 件＋小屋＋30 朵花）：draw call ≤ ' + (N2_FULL + MORE) + '（N2 是 79～80，多 ' + MORE + ' 個以內）、動植物自己用 3 個', async () => {
            await gardenPrepFull();
            await call('seedGarden', 'all');
            await call('skyStand', at0.x, at0.y, 'mid', 1.5);
            await sleep(1500);
            let calls = 0, tri = 0;
            for (let i = 0; i < 6; i++) { const m = await sampleNow(); calls = Math.max(calls, m.calls); tri = Math.max(tri, m.triangles); await sleep(150); }
            const own = await G('(() => { const w = g.world, n = w.nature.group, on = () => { w.frame(0, { render: true }); return { c: g.view3d.calls, t: g.view3d.triangles }; }, a = on(); try { n.visible = false; const b = on(); return { c: a.c - b.c, t: a.t - b.t }; } finally { n.visible = true; } })()');
            const n = await G('g.items.length'), flowers = await G('g.world.flowers && g.world.flowers.info.plants');
            say('      地上 ' + n + ' 件、花 ' + flowers + ' 朵：draw call 最多 ' + calls + '｜三角形 ' + tri + '｜動植物 ' + own.c + ' 個 draw call、' + own.t + ' 個三角形');
            const why = [];
            if (n < 60 || flowers !== 30) why.push('沒有擺滿：' + n + ' 件、' + flowers + ' 朵花');
            if (!(calls > 0 && calls <= N2_FULL + MORE)) why.push('滿載 draw call ' + calls);
            if (!(own.c > 0 && own.c <= MORE)) why.push('動植物用了 ' + own.c + ' 個 draw call');
            if (why.length) return why.join('；');
        });
    }
    /** N3：?nonature 一輪——不建動植物，那五格照舊畫原本的樹，點那裡是走過去。 */
    async function noNatureRound() {
        if (!(await openRound('nonature', '?debug&nonature', '不要動植物（?nonature）'))) return;
        await step('boot', '開機：renderer 是 3d、world.nature 是 null、場景裡沒有 nature、那五格畫著原本的樹、errors 空', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            if (await G('g.world.nature !== null || !!g.world.scene.getObjectByName("nature")')) return '?nonature 時還有動植物';
            const t = await treesAt();
            if (Object.keys(t).some(k => !t[k])) return '有格子是空的：' + JSON.stringify(t);
        }, { always: true });
        if (seenRounds[seenRounds.length - 1].fail) return;
        await seedAndOpen();
        await step('nature', '?nonature：手指點那八格都不會跳出動植物、沒有記成看過、errors 空', async () => {
            const why = [];
            for (const f of await natureRules()) {
                await run('__g34.screens.camp.open()'); await G('(g.tapCell(11, 8), true)');
                await call('skyStand', NATURE_FROM[f.id][0], NATURE_FROM[f.id][1], 'mid', 1.5);
                const p = await G('g.world.screenOfPoint(' + (f.cell[0] + 0.5) + ', ' + (f.cell[1] + 0.5) + ', 0.5)');
                if (!p) { why.push(f.id + ' 那一格不在畫面裡'); continue; }
                await finger.tap(p); await sleep(120); await G('g.arrive()'); await sleep(120);
                const o = await G('({ at: g.natureAt(' + p.x + ',' + p.y + '), tap: g.tapNature(' + JSON.stringify(f.id) + '), taps: g.nature.taps, n: g.nature.ids.length, seen: __g34.Save.seen(' + JSON.stringify(f.id) + ') })');
                if (o.at || o.tap || o.taps || o.n || o.seen) why.push(f.id + '：' + JSON.stringify(o));
            }
            const m = await sampleNow();
            say('      ?nonature：draw call ' + m.calls + '、三角形 ' + m.triangles);
            if (why.length) return why.join('；');
        });
    }
    /** N3：動植物建到一半丟例外（nature3d.js 換成一建就壞的那一份，硬碟上的檔不動）——報一筆、營地照開、那五格畫回原本的樹。跟著 nonature 那一輪走。 */
    async function natureBadRound() {
        const src = await (await fetch(site + PATH + 'camp3d/nature3d.js')).text();
        const body = src.replace("group.name = 'nature';", "throw new Error('故意壞掉的動植物');");
        fetchSwap = { tail: '/camp3d/nature3d.js', body, hits: 0 };
        await send('Network.setCacheDisabled', { cacheDisabled: true });
        await send('Fetch.enable', { patterns: [{ urlPattern: '*nature3d.js*' }] });
        try {
            if (!(await openRound('naturebad', '?debug', '動植物建到一半壞掉'))) return;
            await step('boot', '開機：renderer 是 3d、剛好報一筆 nature、world.nature 是 null、那五格畫著原本的樹', async () => {
                const s = await call('state'), errs = await run('__g34.errors.map(e => String(e).split("\\n")[0])'), t = await treesAt();
                await swallowErrors();
                say('      換掉的 nature3d.js 回了 ' + fetchSwap.hits + ' 次｜errors：' + JSON.stringify(errs));
                if (body === src || !fetchSwap.hits) return '沒有換到 nature3d.js（這一輪沒測到）';
                if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
                if (errs.length !== 1 || !/故意壞掉的動植物/.test(errs[0])) return '要剛好一筆：' + JSON.stringify(errs);
                if (await G('g.world.nature !== null')) return 'world.nature 不是 null';
                if (Object.keys(t).some(k => !t[k])) return '有格子是空的：' + JSON.stringify(t);
            }, { always: true });
        } finally {
            fetchSwap = null;
            await send('Fetch.disable').catch(() => null);
            await send('Network.setCacheDisabled', { cacheDisabled: false }).catch(() => null);
        }
    }
    /** N3：一般網址（沒有 ?debug、沒有 ?draft，小孩開的就是這一種）——真的點八種，走兩遍。跟著 nonature 那一輪走，WebGL 2、WebGL 1 各一次。
     *  第一遍照檔案裡真的日期：審過的看得到事實和安全提醒，沒審過的只說等大人看過。第二遍把八種的日期在網頁的記憶體裡全部拿掉（setChecked）：
     *  走的是同一個 App、同一段程式、同一根手指，只有日期不一樣，所以八種都審過了之後「沒審過的字不會漏出來」還是有東西守著。圖鑑的欄位兩遍都不能出現。
     *  Daily.draft 是網址決定的，這裡不碰它；看得到的 Pixi 文字、整個 DOM（文字、標題、每個屬性）、打開圖鑑那一頁（泡泡上的「看圖鑑」鈕先不顯示，直接叫 nav.show）都掃。 */
    async function naturePlainRound(name, query) {
        if (!(await openRound(name, query, '一般網址，沒有 ?debug／?draft'))) return;
        await step('nature', '一般網址真的點八種，走兩遍（真的日期／日期全拿掉）：審過的說事實和安全提醒，沒審過的只說「等大人看過就會出現」；畫面、DOM、圖鑑都找不到不該出現的字', async () => {
            const J = JSON.stringify, why = [], RULES = await natureRules(), strip = t => t.replace(/\s+/g, ''), W = await natureWords();
            const env = await run('({ search: location.search, draft: __g34.Daily.draft })');
            if (/debug|draft/.test(env.search) || env.draft) return '這一輪不是一般網址：' + J(env);
            await run('__g34.nav.show("camp")'); await sleep(1500);
            const s = await call('state');
            if (s.renderer !== '3d' || (name === 'natplain1' && s.webgl2 !== false)) return 'renderer ' + s.renderer + '、webgl2 ' + s.webgl2;
            const dom = () => run('document.title + "|" + document.documentElement.textContent + "|" + Array.from(document.querySelectorAll("*")).map(e => Array.from(e.attributes).map(a => a.value).join(" ")).join(" ")').then(strip);
            const leaks = async secret => { const t = (await screenText()) + '|' + (await dom()); return secret.filter(q => t.includes(q)); };
            let clicked = 0;
            say('      ' + J(env) + '｜webgl2 ' + s.webgl2);
            try {
                for (const blank of [false, true]) {
                    const dates = {}, counts = []; for (const id of Object.keys(W.N)) dates[id] = blank ? '' : W.C[id];
                    await setChecked(dates);
                    say('      ' + (blank ? '第二遍，日期全部拿掉：' : '第一遍，照檔案裡的日期：'));
                    for (const f of RULES) {
                        const shown = !!dates[f.id], what = f.id + (blank ? '（拿掉日期）' : shown ? '（審過）' : '（沒審過）'), r = W.N[f.id], want = shown ? r[2] + r[5].care : W.wait;
                        await run('(__g34.nav.show("camp"), __g34.screens.camp.open(), true)'); await sleep(200);
                        await G('(g.tapCell(11, 8), true)'); await call('skyStand', NATURE_FROM[f.id][0], NATURE_FROM[f.id][1], 'mid', 1.5); await sleep(200);
                        const p = await G('g.center(' + J(f.id) + ')'), taps = await G('g.nature.taps');
                        if (!p) { why.push(what + '：不在畫面裡'); continue; }
                        await finger.tap(p); await sleep(150); await G('g.arrive()');
                        if (!(await untilG('g.nature.taps === ' + (taps + 1) + ' && g.nature.last === ' + J(f.id) + ' && !!g.bubble', 3000))) { why.push(what + '：點了沒有反應'); continue; }
                        await sleep(300);
                        clicked++;
                        const b = await G('({ title: g.bubble.title, text: g.bubble.text })'), text = await screenText();
                        say('        ' + f.id + '｜' + b.title + '｜' + b.text);
                        if (b.title !== r[0] || b.text !== want) why.push(what + '：泡泡是 ' + J(b));
                        if (!text.includes(strip(r[0])) || !text.includes(strip(want))) why.push(what + '：畫面上找不到「' + want + '」（掃字法沒有用？）');
                        const secret = W.secret(f.id, shown), l1 = await leaks(secret); if (l1.length) why.push(what + '：漏出 ' + J(l1));
                        counts.push(secret.length);
                        if (text.includes('看圖鑑') !== W.book) why.push(what + '：泡泡上' + (W.book ? '沒有' : '有') + '「看圖鑑」鈕');
                        await shotOf(name + (blank ? '-沒審過-' : '-') + f.id);
                        await run('(__g34.nav.show("book", { find: ' + J(f.id) + ' }), true)'); await sleep(400);
                        const l2 = await leaks(W.secret(f.id, false)); if (l2.length) why.push(what + ' 看圖鑑：漏出 ' + J(l2));      // 圖鑑還沒有動植物，審過的事實也不該在那裡
                    }
                    say('      每一種比對 ' + Math.min(...counts) + '～' + Math.max(...counts) + ' 句不該出現的字');
                }
            } finally { await setChecked(W.C); }
            await run('__g34.nav.show("camp")'); await sleep(200);
            if (clicked !== RULES.length * 2) why.push('兩遍一共只點到 ' + clicked + ' 種');
            if (why.length) return why.join('；');
        }, { always: true });
    }
    /** 營地天空與森林 N1：?nofog 一輪——scene.fog 是 null，天空照畫。 */
    async function noFogRound() {
        if (!(await openRound('nofog', '?debug&nofog', '不要霧（?nofog）'))) return;
        await step('boot', '開機：renderer 是 3d、scene.fog 是 null、天空照畫、走幾步還是 null', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            const fog = () => G('g.world.scene.fog === null');
            if (!(await fog())) return '?nofog 時 scene.fog 不是 null';
            await call('skyStand', 11.5, 9.5, 'mid', 1);
            if (!(await fog())) return '走了一秒之後 scene.fog 又有了';
            if (!(await G('!!g.world.sky && g.world.sky.info.visible'))) return '天空沒有畫';
        }, { always: true });
    }
    /** 營地天空與森林 N1：?nosky 一輪——不建天空和大冠鷲、屋外的底是純色、其他照常。 */
    async function noSkyRound() {
        if (!(await openRound('nosky', '?debug&nosky', '不要天空（?nosky）'))) return;
        await step('boot', '開機：renderer 是 3d、world.sky 是 null、場景裡沒有 sky、底是純色 #BFE8FF、沒有露出深藍、errors 空', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            await sleep(500);
            if (await G('g.world.sky !== null')) return '?nosky 時 world.sky 不是 null';
            if (await G('!!g.world.scene.getObjectByName("sky")')) return '?nosky 時場景裡還有叫 sky 的東西';
            const bg = await G('g.world.scene.background ? g.world.scene.background.getHexString() : null');
            if (bg !== 'bfe8ff') return '底是 ' + bg + '（要 bfe8ff）';
            const o = await call('skyHoles');
            if (o.full.clear) return '有 ' + o.full.clear + ' 個像素沒蓋滿';
        }, { always: true });
        if (seenRounds[seenRounds.length - 1].fail === 0) {
            await seedAndOpen();
            await step('sky', '?nosky：進出小屋、開關佈置都正常、errors 空；屋裡的底是原本的', async () => {
                const bg = () => G('g.world.scene.background ? g.world.scene.background.getHexString() : null');
                await G('(g.enterHut(), g.simulate(1), true)'); const hut = await bg();
                await G('(g.exitHut(), g.simulate(1), true)'); await G('(g.decorate(true), g.simulate(1), true)'); const decor = await bg();
                await G('(g.decorate(false), g.simulate(1), true)'); const yard = await bg(), m = await sampleNow();
                say('      ?nosky：draw call ' + m.calls + '、三角形 ' + m.triangles + '｜底：屋裡 ' + hut + '、佈置 ' + decor + '、屋外 ' + yard);
                if (hut !== null || decor !== 'bfe8ff' || yard !== 'bfe8ff') return '底：屋裡 ' + hut + '、佈置 ' + decor + '、屋外 ' + yard;
            });
        }
    }
    /** N1：天空建到一半丟例外（sky3d.js 用 Fetch 換成一建就壞的那一份，硬碟上的檔不動）——報一筆、營地照開、走跟 ?nosky 一樣的純色。跟著 nosky 那一輪走。 */
    async function skyBadRound() {
        const src = await (await fetch(site + PATH + 'camp3d/sky3d.js')).text();
        const body = src.replace("group.name = 'sky';", "throw new Error('故意壞掉的天空');");
        fetchSwap = { tail: '/camp3d/sky3d.js', body, hits: 0 };
        await send('Network.setCacheDisabled', { cacheDisabled: true });
        await send('Fetch.enable', { patterns: [{ urlPattern: '*sky3d.js*' }] });
        try {
            if (!(await openRound('skybad', '?debug', '天空建到一半壞掉'))) return;
            await step('boot', '開機：renderer 是 3d、剛好報一筆 sky、world.sky 是 null、底是純色', async () => {
                const s = await call('state'), errs = await run('__g34.errors.map(e => String(e).split("\\n")[0])');
                await swallowErrors();
                const bg = await G('g.world.scene.background ? g.world.scene.background.getHexString() : null');
                say('      換掉的 sky3d.js 回了 ' + fetchSwap.hits + ' 次｜errors：' + JSON.stringify(errs));
                if (body === src || !fetchSwap.hits) return '沒有換到 sky3d.js（這一輪沒測到）';
                if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
                if (errs.length !== 1 || !/故意壞掉的天空/.test(errs[0])) return '要剛好一筆：' + JSON.stringify(errs);
                if (await G('g.world.sky !== null') || bg !== 'bfe8ff') return 'sky 或底不對：' + bg;
            }, { always: true });
        } finally {
            fetchSwap = null;
            await send('Fetch.disable').catch(() => null);
            await send('Network.setCacheDisabled', { cacheDisabled: false }).catch(() => null);
        }
    }
    /** 營地小屋與種花 S7：?noflower 一輪——不建花（world.flowers 是 null），花圃照樣畫；draw call 跟 3d 那一輪剛開營地（沒有花）時一樣，種滿也不變。 */
    async function noFlowerRound() {
        if (!(await openRound('noflower', '?debug&noflower', '不要花（?noflower）'))) return;
        await step('boot', '開機：renderer 是 3d、world.flowers 是 null、花圃（world.beds）還在、三塊花圃還是固定物', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            if (await G('g.world.flowers !== null')) return '?noflower 時 world.flowers 不是 null';
            if (await G('!!g.world.scene.getObjectByName("flowers")')) return '?noflower 時場景裡還有叫 flowers 的東西';
            if (!(await G('!!g.world.beds && !!g.world.scene.getObjectByName("flowerBeds")'))) return '?noflower 時花圃不見了（花圃要照樣畫）';
            if (!(await G('["bedA","bedB","bedC"].every(id => !!g.world.fixed[id])'))) return '?noflower 時花圃不是固定物了';
        }, { always: true });
        if (seenRounds[seenRounds.length - 1].fail === 0) {
            await seedAndOpen();
            await step('garden', '?noflower：剛開營地的 draw call 跟 3d 那一輪同一個時間點一樣；種滿 30 朵、refresh 之後也一樣、errors 空', async () => {
                const n = await call('callsStable');
                const base = seenRounds.find(r => r.name === '3d');
                await call('seedGarden', 'all');
                await sleep(300);
                const m = await call('callsStable');
                say('      draw call：?noflower 剛開 ' + n + '、種滿 ' + m + '（3d 那一輪剛開營地時 ' + (base && base.flowerFresh !== undefined ? base.flowerFresh : '?') + '）');
                if (m !== n) return '?noflower 種滿之後 draw call 從 ' + n + ' 變成 ' + m;
                if (!base || base.flowerFresh === undefined) return { skip: '沒有 3d 那一輪的基準' };
                if (n !== base.flowerFresh) return 'draw call ?noflower ' + n + '、3d 那一輪 ' + base.flowerFresh;
            });
            // S9（2026-12-28）：沒有花可以停——存檔種滿了開花，蝴蝶照樣不停、小東西照常跑、errors 空
            await step('ambient', '?noflower：存檔種滿也沒有花頂給蝴蝶，推 30 秒一次都不停、errors 空', async () => {
                const o = await G('(() => { const a = g.world.ambient; if (!a) return null; const v = a.perch.visits; let going = 0; for (let i = 0; i < 900; i++) { g.world.frame(1 / 30, { render: false }); going += a.perch.list.length; } return { visits: a.perch.visits - v, going, perches: a.perch.perches }; })()');
                say('      ' + JSON.stringify(o));
                if (!o) return 'world.ambient 是 null';
                if (o.visits || o.going || o.perches) return '?noflower 時蝴蝶還是去停花：' + JSON.stringify(o);
            });
        }
    }

    /** 營地小屋 S2：?nohut 一輪——不建小屋、draw call 跟 3d 那一輪把小屋藏起來時一樣、errors 空。 */
    async function noHutRound() {
        if (!(await openRound('nohut', '?debug&nohut', '不要小屋（?nohut）'))) return;
        await step('boot', '開機：renderer 是 3d、world.hut 是 null、場景裡沒有小屋', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            if (await G('g.world.hut !== null')) return '?nohut 時 world.hut 不是 null';
            if (await G('!!g.world.scene.getObjectByName("hut")')) return '?nohut 時場景裡還有叫 hut 的東西';
            if (await G('!!g.world.fixed.hut')) return '?nohut 時 world.fixed 還有 hut';
        }, { always: true });
        if (seenRounds[seenRounds.length - 1].fail === 0) {
            await seedAndOpen();
            await step('hut', '?nohut：剛開營地的 draw call 跟 3d 那一輪同一個時間點把小屋藏起來時一樣', async () => {
                const n = await call('callsStable');
                const base = seenRounds.find(r => r.name === '3d');
                if (!base || base.hutFresh === undefined) return { skip: '沒有 3d 那一輪的基準' };
                say('      draw call：?nohut ' + n + '（3d 那一輪剛開營地、把小屋藏起來時 ' + base.hutFresh + '）');
                if (n !== base.hutFresh) return 'draw call ?nohut ' + n + '、3d 藏起小屋時 ' + base.hutFresh;
            });
            // S9（2026-12-28）：沒有小屋時高度表只有帳篷、樹這些（沒有煙囪那麼高），小鳥照樣飛、errors 空
            await step('ambient', '?nohut：ambient 的高度表沒有小屋（最高 < 2.9）、隊員在小屋那一角放三趟小鳥、errors 空', async () => {
                const o = await G('(() => { const a = g.world.ambient; if (!a) return null; g.world.hero.place(14.5, 4.5, 0); g.world.follow(null); let n = 0, low = 0; for (let k = 0; k < 3; k++) { a.burst("birds"); for (let i = 0; i < 360; i++) { g.world.frame(1 / 30, { render: false }); for (const p of a.positions("bird")) { n++; if (!(p.y >= 1.3)) low++; } } } return { maxH: a.solids ? +a.solids.maxH.toFixed(2) : null, n, low }; })()');
                say('      ' + JSON.stringify(o));
                if (!o) return 'world.ambient 是 null';
                if (o.maxH === null || !(o.maxH < 2.9)) return '?nohut 時高度表最高 ' + o.maxH + '（沒有小屋該 < 2.9、而且有帳篷和樹）';
                if (!(o.n > 100) || o.low) return '小鳥：' + JSON.stringify(o);
            });
            // 營地小屋 S3：沒有小屋可以畫時，點小屋那一塊、門外推搖桿往上都不會進去、不出錯
            await step('hut', '?nohut：點小屋的位置（手指點那一塊、tapThing）、門外推搖桿往上 → 走到門口、area 一直是 yard、errors 空', async () => {
                const p = await G('g.world.screenOfPoint(19, 5, 1)');
                if (p) await finger.tap(p);
                await sleep(200);
                const r = await G(`(() => {
                    const ok = g.tapThing('hut');
                    let entered = false;
                    g.simulate(8, () => { if (g.area !== 'yard') entered = true; return !g.hero.walking && !g.hero.path; });
                    const at = { x: g.hero.x, y: g.hero.y };
                    g.steer(0, 1); g.simulate(1, () => { if (g.area !== 'yard') entered = true; return false; }); g.steer(0, 0);
                    return { ok, at, entered, area: g.area, enter: g.enterHut() };
                })()`);
                note(JSON.stringify(r));
                if (!r.ok) return 'tapThing(hut) 回 false';
                if (Math.hypot(r.at.x - 18.5, r.at.y - 8.5) > 0.35) return '沒有走到門口：' + JSON.stringify(r.at);
                if (r.entered || r.area !== 'yard' || r.enter) return '?nohut 時進去了：' + JSON.stringify(r);
            });
        }
    }

    // 有點名輪（3d,2d,nogl）就只走那幾輪；只點段名（fingers…）就每一輪都進去、只跑那一段
    const runs = n => !ONLY || !ONLY.some(g => ['3d', '2d', 'nogl', 'gl1', 'noambient', 'nomodel', 'nohut', 'noflower', 'nosky', 'nofog', 'nonature', 'toon0', 'gl1all', 'toonbad', 'music', 'piano', 'song', 'clarinet', 'sandbox'].includes(g)) || ONLY.includes(n);
    // ---------- 會動的小東西（S4）：3d 和 gl1 兩輪各走一次；?noambient 另外一輪 ----------
    async function ambientStep() {
        await step('ambient', '小東西：6 個 draw call、蝴蝶會動、連跑 60 秒不壞、三角形和每幀毫秒在預算裡', async () => {
            const o = await call('ambientCheck');
            if (!o.has) return 'world.ambient 是 null（沒加 ?noambient 不該這樣）';
            const why = [];
            if (o.calls !== 6) why.push('info.calls ' + o.calls + '（要 6）');
            if (o.movedPerch.perches || o.movedPerch.frames) why.push('量蝴蝶會不會動的那 2 秒有開的花（花頂 ' + o.movedPerch.perches + ' 個、0 號往花飛或停著 ' + o.movedPerch.frames + ' 幀）——這一步要在種花之前走，不然停著不動不算壞');
            else if (!(o.moved > 0.05) || o.movedFrames < 110) why.push('蝴蝶 0 號 2 秒內畫出來的路徑只有 ' + o.moved.toFixed(3) + ' 格、120 幀裡有在變的 ' + o.movedFrames + ' 幀（要 > 0.05、≥ 110）');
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
            say('      蝴蝶 2 秒路徑 ' + o.moved.toFixed(2) + ' 格（有在變 ' + o.movedFrames + '/120 幀）｜60 秒最多 ' + JSON.stringify(o.soak.max) + '｜火星離營火最遠 ' + o.soak.fireD.spark.toFixed(2) + '、煙 ' + o.soak.fireD.smoke.toFixed(2) + '｜ambient.update ' + o.stepMs.toFixed(3) + ' ms（中位數；最近 120 幀平均 ' + o.stepAvg.toFixed(3) + '、最慢一批 ' + o.stepMsMax.toFixed(3) + '）｜三角形 ' + o.triangles);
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
        // ---- 營地小屋與種花 S9（2026-12-28）：小鳥、落葉不穿過小屋；蝴蝶停在開了的花上 ----
        await step('ambient', 'S9 小屋附近 9 個站位各 90 秒：小鳥、掉落中的葉子、蝴蝶沒有一點在小屋實體裡（射線量屋頂）、也不在帳篷／石頭迷宮／告示板裡', async () => {
            const o = await call('ambientHut');
            if (!o) return 'world.ambient 或 world.hut 是 null';
            say('      小鳥 ' + o.bird + ' 點（小屋上空 ' + o.birdNear + '）、葉子 ' + o.leaf + '（小屋附近 ' + o.leafNear + '）、蝴蝶 ' + o.butter + '（小屋附近 ' + o.butterNear + '）｜在小屋裡：小鳥 ' + o.birdIn + '、葉子 ' + o.leafIn + '、蝴蝶 ' + o.butterIn +
                '｜在帳篷等裡：' + o.birdOther + '、' + o.leafOther + '、' + o.butterOther + '｜小鳥爬升 ' + o.lifted + ' 幀｜高度表最高 ' + o.maxH);
            const why = [];
            if (o.birdNear < 300 || o.leafNear < 200) why.push('小屋附近的樣本太少（小鳥 ' + o.birdNear + '、葉子 ' + o.leafNear + '），量不出來');
            if (o.birdIn || o.leafIn || o.butterIn) why.push('在小屋實體裡：小鳥 ' + o.birdIn + '、葉子 ' + o.leafIn + '、蝴蝶 ' + o.butterIn + '（例：' + o.ex.join('；') + '）');
            if (o.birdOther || o.leafOther || o.butterOther) why.push('在帳篷／石頭迷宮／告示板裡：' + o.birdOther + '、' + o.leafOther + '、' + o.butterOther + '（例：' + o.ex.join('；') + '）');
            if (!(o.maxH > 2.9)) why.push('ambient 的高度表最高 ' + o.maxH + '（小屋煙囪頂約 3.08，沒交進去？）');
            if (why.length) return why.join('；');
        });
        const garden0 = await run('JSON.stringify(__g34.Save.garden())'), hero0 = await G('({ x: g.hero.x, y: g.hero.y })');
        await step('ambient', 'S9 蝴蝶停花：bedA 五朵開了、隊員在 4 格外，120 秒內至少停一次；停著時離花頂的平面距離 < 0.15、跟著花搖', async () => {
            const o = await call('ambientPerch', 'row', 120);
            if (!o) return 'world.ambient 是 null';
            say('      停了 ' + o.visits + ' 次（停著 ' + o.sitF + ' 幀、往花飛 ' + (o.going - o.sitF) + ' 幀）｜離花頂最多 ' + o.maxD + '｜不在現在的花頂上 ' + o.off + ' 幀｜花頂 ' + o.perches + ' 個｜飛起來的原因 ' + JSON.stringify(o.leaves));
            if (!o.same) return 'seedGarden 之後 world.ambient 換了一個（refresh 把小東西重建了？）';
            if (o.perches !== 5) return 'ambient 拿到的開了的花頂是 ' + o.perches + ' 個（要 5）';
            if (!(o.visits >= 1 && o.sitF > 30)) return '120 秒只停了 ' + o.visits + ' 次（' + o.sitF + ' 幀）';
            if (o.far) return o.far + ' 幀停著時離花頂 ≥ 0.15（最多 ' + o.maxD + '）';
            if (o.off) return o.off + ' 幀停著時不在現在的花頂上（沒跟著搖）';
        });
        await step('ambient', 'S9 停著的蝴蝶：隊員走到旁邊 → 飛開（SCARE 照舊）', async () => {
            const o = await call('ambientPerchPoke', 'scare');
            say('      ' + JSON.stringify(o));
            if (!o.sat) return '120 秒內沒有一隻停在花上';
            if (!(o.scared >= 1) || o.stillOn || !(o.gain >= 0.9)) return '沒有飛開：' + JSON.stringify(o);      // 旁邊別朵上停著的也會一起被嚇走，所以是 ≥ 1
        });
        await step('ambient', 'S9 拔掉蝴蝶停著的那一朵（改存檔＋refresh）：馬上飛起來、之後 2 秒沒有一隻還停在那一格、0.33 秒後原本那一隻不再記著那一格（看蝴蝶自己的狀態，不看距離）', async () => {
            const o = await call('ambientPerchPoke', 'pull');
            say('      ' + JSON.stringify(o));
            if (!o.sat) return '120 秒內沒有一隻停在花上';
            if (o.planted) return '拔掉之後 world.flowers 還有 ' + o.sat;
            if (o.gone !== 1 || o.onIt || o.stuck) return '拔掉之後：' + JSON.stringify(o);
        });
        await step('ambient', 'S9 只有花苞（30 格都是花苞）120 秒：一次都不停、也不往花飛', async () => {
            const o = await call('ambientPerch', 'bud', 120);
            say('      停了 ' + o.visits + ' 次、往花飛 ' + o.going + ' 幀、花頂 ' + o.perches + ' 個');
            if (o.visits || o.going || o.perches) return '只有花苞時停了 ' + o.visits + ' 次、往花飛 ' + o.going + ' 幀（花頂 ' + o.perches + ' 個）';
        });
        await step('ambient', 'S9 停花之後 draw call 還是 6 種小東西（沒有多畫）', async () => {
            await call('seedGarden', 'row');
            const o = await call('ambientCheck'), c = await call('ambientCalls');
            say('      info.calls ' + o.calls + '｜draw call 有小東西 ' + c.with + '、藏起來 ' + c.without + '（3d 那一輪開頭藏起來時 ' + round.without + '）');
            if (o.calls !== 6) return 'info.calls ' + o.calls + '（要 6）';
            if (c.with - c.without > 6) return '小東西多畫了：' + (c.with - c.without) + ' 個 draw call';
        });
        await step('ambient', 'S9 停著的蝴蝶看得出來：五種花各停一次，一般鏡頭下蝴蝶中心離花心 ≥ 10 像素、在花心上面、翅膀張開 ≥ 36 像素寬（1600×900；畫面矮的照高度等比例，1024×768 是 30.7；沒放大時約 28）、跟花瓣和花心的色差 ≥ 45', async () => {
            const why = [], rows = [];
            // 修正 3（2026-12-28）：鏡頭照畫面的高度取景，同一隻蝴蝶在 1024×768 上量到的寬是 1600×900 的 0.86 倍（33.7～35.8 對 39.3～41.7）。
            // 門檻照高度等比例縮；比 900 高的畫面不加嚴、1600×900 還是 36
            const wingMin = 36 * Math.min(1, (await run('innerHeight')) / 900);
            for (const kind of ['sunflower', 'tulip', 'cosmos', 'hibiscus', 'rose']) {
                const o = await call('ambientPerchLook', kind);
                if (!o || !o.s) { why.push(kind + '：180 秒內沒有一隻停穩'); continue; }
                rows.push(kind + ' ' + o.i + '號 離花心 ' + o.px + 'px（往上 ' + o.up + '）寬 ' + o.width + 'px ×' + o.scale + ' 色差 ' + o.gap + '（等 ' + o.waited + ' 秒）');
                if (!(o.px >= 10)) why.push(kind + ' 離花心只有 ' + o.px + ' 像素');
                if (!(o.up >= 4)) why.push(kind + ' 沒有停在花心上面（往上 ' + o.up + ' 像素）');
                if (!(o.width >= wingMin)) why.push(kind + ' 翅膀只有 ' + o.width + ' 像素寬（要 ≥ ' + wingMin.toFixed(1) + '）');
                if (!(o.gap >= 45)) why.push(kind + ' 色差 ' + o.gap);
                if (SHOTS) {
                    await run('(__g34.screens.camp.game.world.frame(0, { render: true }), true)');
                    const vw = await run('innerWidth'), vh = await run('innerHeight');
                    for (const [size, scale, tag] of [[320, 1, '一般'], [160, 3, '放大三倍']]) {
                        const x = Math.max(0, Math.min(vw - size, o.s.x - size / 2)), y = Math.max(0, Math.min(vh - size, o.s.y - size / 2));
                        const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: size, height: size, scale } }).catch(() => null);
                        if (shot) { const f = join(SHOTS, String(++shotNo).padStart(3, '0') + '-' + round.name + '-S9-停花-' + kind + '-' + tag + '.png'); writeFileSync(f, Buffer.from(shot.data, 'base64')); say('      ' + f); }
                    }
                }
            }
            await run('(() => { const w = __g34.screens.camp.game.world; w.hero.place(11.5, 8.5, 0); w.follow(null, null, { snap: true }); return true; })()');
            say('      ' + rows.join('｜'));
            if (why.length) return why.join('；');
        });
        if (SHOTS) await step('ambient', 'S9 截圖：蝴蝶停在花上、小鳥飛過小屋、葉子在小屋旁邊（放大）', async () => {
            const clip = async (label, p, size, scale) => {
                if (!p || !p.s) { say('      ' + label + '：沒擺出來 ' + JSON.stringify(p)); return; }
                await run('(__g34.screens.camp.game.world.frame(0, { render: true }), true)');
                const vw = await run('innerWidth'), vh = await run('innerHeight');
                const x = Math.max(0, Math.min(vw - size, p.s.x - size / 2)), y = Math.max(0, Math.min(vh - size, p.s.y - size / 2));
                const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: size, height: size, scale } }).catch(() => null);
                if (shot) { const f = join(SHOTS, String(++shotNo).padStart(3, '0') + '-' + round.name + '-S9-' + label + '.png'); writeFileSync(f, Buffer.from(shot.data, 'base64')); say('      ' + f + ' ' + JSON.stringify(p)); }
            };
            await clip('蝴蝶停在花上', await call('ambientPose', 'perch'), 240, 3);
            await clip('小鳥飛過小屋', await call('ambientPose', 'bird'), 560, 1.2);
            await clip('葉子在小屋旁邊', await call('ambientPose', 'leaf'), 520, 1.2);
        });
        await run(`(() => { __g34.Save.setGarden(${garden0}); __g34.screens.camp.refresh(); const w = __g34.screens.camp.game.world; w.hero.place(${hero0.x}, ${hero0.y}, 0); w.follow(null); return true; })()`);
    }

    async function noAmbientRound() {
        if (!(await openRound('noambient', '?debug&noambient', '不要小東西（?noambient）'))) return;
        await step('boot', '開機：renderer 是 3d、world.ambient 是 null', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            if (await G('g.world.ambient !== null')) return '?noambient 時 world.ambient 不是 null';
        }, { always: true });
        if (seenRounds[seenRounds.length - 1].fail === 0) {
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
        if (seenRounds[seenRounds.length - 1].fail === 0) {
            await seedAndOpen();
            // 營地小屋 S2：剛開營地、隊員還在家、小屋藏起來時畫幾個 draw call（?nohut 那一輪拿同一個時間點比）
            if (wanted('hut')) { const hc = await call('hutCalls').catch(() => null); if (hc) round.hutFresh = hc.off; }
            if (wanted('garden')) round.flowerFresh = await call('callsStable').catch(() => undefined);      // S7：同一個時間點（沒有花、花圃在），?noflower 那一輪拿來比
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
            await mergeTapStep();       // 固定物合併 N2：手指點五個固定物（擺滿之前，前面沒有擺設擋著）
            await natureTapSteps();     // 可以點的動植物 N3（擺滿之前）
            await carrySteps();
            await navSteps();
            await actsSteps();
            if (lateCarry) await lateCarry();
            await modelsSteps();
            await hutLookSteps();
            await hutEnterSteps();      // 營地小屋 S3：進出小屋
            await hutDecorSteps();      // 營地小屋 S4、S5：屋裡佈置、牆和地板；小事 C
            await hutSteps();
            await gardenSteps();
            await gardenS8Steps();      // 營地小屋與種花 S8：種花、拔花、長大彈一下
            await fullStep();
            await gardenFullStep();
            await gardenS8FullStep();
            await skyDenseStep();       // 營地天空與森林 N1
            await skySteps();
            await mergeSteps();         // 固定物合併 N2（在 sky 段後面：一樣要擺滿的營地）
            await natureFullStep();     // 可以點的動植物 N3：滿載多幾個 draw call
            await playsSteps();         // 營地樂器 S5
        } else {
            say('  （開機那一步沒過，這一輪後面不走）');
        }
        const fresh = [...new Set(failedLoads)].filter(f => !/favicon/.test(f));
        for (const f of fresh) say('  ⚠ 抓不到的檔（沒算進不過）：' + f);
    }
    if (runs('3d')) await round3d('3d', '?debug', '3D');

    /**
     * 營地小屋與種花 S10（段名 hut、garden；只在 2d、nogl 兩輪）：2D 營地畫出小屋、三塊花圃和花（位置照 map.places／bedLayout）、
     * 花跟著存檔換、真的手指點小屋和花圃（走到站位、說那一句、沒進去、沒開面板）、小屋裡的擺設不畫不列進背包但算進 80 件。
     * 像素是同一個工作裡畫兩次（那一樣在、藏起來）比，只看那幾格的框，所以也驗了位置。
     */
    async function s10Steps() {
        if (is3d()) return;
        const reopen2d = async () => { await run('__g34.nav.show("hub"); __g34.nav.show("camp")'); await sleep(900); };
        await run(`(() => {
            const game = () => __g34.screens.camp.game;
            const snap = boxes => {
                const app = __g34.pixi, R = app.renderer, cv = R.canvas || app.canvas;
                R.render(app.stage);
                const k = cv.width / innerWidth, c2 = document.createElement('canvas');
                c2.width = cv.width; c2.height = cv.height;
                const ctx = c2.getContext('2d');
                ctx.drawImage(cv, 0, 0);
                return boxes.map(b => {
                    const x = Math.max(0, Math.round(b.x0 * k)), y = Math.max(0, Math.round(b.y0 * k));
                    const w = Math.max(1, Math.min(cv.width, Math.round(b.x1 * k)) - x), h = Math.max(1, Math.min(cv.height, Math.round(b.y1 * k)) - y);
                    return { w, h, d: ctx.getImageData(x, y, w, h).data };
                });
            };
            window.__s10 = {
                /** 藏起 ids 前後各畫一次，每個框回：有變的像素比例、個數、有變的像素裡「不是綠色」那些的平均顏色（藏起來之前的）。 */
                diff(ids, boxes) {
                    const g = game(), nodes = ids.map(id => g.nodeOf(id)).filter(n => !!n), was = nodes.map(n => n.visible);
                    const a = snap(boxes);
                    nodes.forEach(n => { n.visible = false; });
                    let b;
                    try { b = snap(boxes); } finally { nodes.forEach((n, i) => { n.visible = was[i]; }); }
                    return boxes.map((box, i) => {
                        const A = a[i].d, B = b[i].d;
                        let n = 0, cn = 0, sr = 0, sg = 0, sb = 0;
                        for (let p = 0; p < A.length; p += 4) {
                            if (Math.abs(A[p] - B[p]) + Math.abs(A[p + 1] - B[p + 1]) + Math.abs(A[p + 2] - B[p + 2]) <= 40) continue;
                            n++;
                            if (A[p + 1] > A[p] && A[p + 1] > A[p + 2]) continue;
                            cn++; sr += A[p]; sg += A[p + 1]; sb += A[p + 2];
                        }
                        return { frac: n / (a[i].w * a[i].h), n, cn, mean: cn ? [sr / cn, sg / cn, sb / cn] : null, found: nodes.length };
                    });
                },
                box(c, r, shrink) { const b = game().cellBox(c, r), sx = (b.x1 - b.x0) * shrink, sy = (b.y1 - b.y0) * shrink; return { x0: b.x0 + sx, y0: b.y0 + sy, x1: b.x1 - sx, y1: b.y1 - sy }; },
                /** 一朵花的框：那一格往上多 0.75 格（開花的頭會伸出格子上緣）。 */
                flowerBox(c, r) { const b = game().cellBox(c, r), h = b.y1 - b.y0, w = b.x1 - b.x0; return { x0: b.x0 + w * 0.04, y0: b.y0 - h * 0.75, x1: b.x1 - w * 0.04, y1: b.y1 }; },
                /** 種滿 30 格：第 i 格＝五種花的第 i%5 種、第 floor(i/5)%3 階（五種三階段各兩朵）。 */
                async fullGarden() {
                    const G = await import('/src/modules/grade34/garden.js'), { Save } = window.__g34, plots = {}, now = Date.now();
                    G.ALL_SLOTS.forEach((s, i) => { plots[s] = { k: G.FLOWERS[i % 5].id, at: now - 1000 + i, g: Math.floor(i / 5) % 3 }; });
                    Save.setGarden({ seeds: {}, plots, ext: {} });
                    return G.plantsOf(Save.garden()).length;
                }
            };
            return true;
        })()`);
        const HUT_SAY = await run(`import('/src/modules/grade34/camphints.js').then(m => [m.HUT_2D, m.GARDEN_2D])`);
        await step('hut', 'S10 2D 小屋：有節點、四個角落格真的畫出像素（藏起來前後比）、左右旁邊那一格沒有', async () => {
            await run('__g34.screens.camp.open()');
            const hut = await G('g.map.places.hut.cells');
            await G('g.lookAt(' + (hut[0] + hut[2] / 2) + ',' + (hut[1] + hut[3] / 2) + ')');
            await sleep(150);
            const cells = [[hut[0], hut[1]], [hut[0] + hut[2] - 1, hut[1]], [hut[0], hut[1] + hut[3] - 1], [hut[0] + hut[2] - 1, hut[1] + hut[3] - 1]];
            const outs = [[hut[0] - 1, hut[1] + 3], [hut[0] + hut[2], hut[1] + 3]];
            const r = await run('(() => { const boxes = ' + JSON.stringify(cells.concat(outs)) + '.map(q => __s10.box(q[0], q[1], 0.2)); return { has: __g34.screens.camp.game.garden2d.hut, d: __s10.diff(["hut"], boxes) }; })()');
            await G('g.lookAt(null)');
            say('      小屋四角 ' + r.d.slice(0, 4).map(x => x.frac.toFixed(2)).join('、') + '｜左右旁邊 ' + r.d.slice(4).map(x => x.frac.toFixed(2)).join('、'));
            const why = [];
            if (!r.has || !r.d[0].found) why.push('沒有小屋的節點');
            r.d.slice(0, 4).forEach((x, i) => { if (!(x.frac >= 0.5)) why.push('小屋那一格 (' + cells[i] + ') 藏起來前後只差 ' + x.frac.toFixed(2) + '（要 ≥ 0.5）'); });
            r.d.slice(4).forEach((x, i) => { if (!(x.frac <= 0.1)) why.push('小屋旁邊那一格 (' + outs[i] + ') 藏起來前後差了 ' + x.frac.toFixed(2) + '（小屋畫歪了？要 ≤ 0.1）'); });
            if (why.length) return why.join('；');
        });
        await step('garden', 'S10 2D 花圃：三塊都有節點、每塊左上和右下那一格真的畫出土（藏起來前後比）、左右旁邊那一格沒有', async () => {
            await run('__g34.screens.camp.open()');
            const beds = await G('Object.keys(g.map.places).filter(id => g.map.places[id].bed).sort().map(id => ({ id, cells: g.map.places[id].cells }))');
            const why = [], line = [];
            if (beds.length !== 3) why.push('地圖上的花圃有 ' + beds.length + ' 塊');
            const has = await G('g.garden2d.beds');
            for (const b of beds) {
                const c = b.cells;
                if (has.indexOf(b.id) < 0) { why.push(b.id + ' 沒有節點'); continue; }
                await G('g.lookAt(' + (c[0] + c[2] / 2) + ',' + (c[1] + c[3] / 2) + ')');
                await sleep(120);
                const cells = [[c[0], c[1]], [c[0] + c[2] - 1, c[1] + c[3] - 1]], outs = [[c[0] - 1, c[1] + c[3] - 1], [c[0] + c[2], c[1] + c[3] - 1]];
                const d = await run('__s10.diff([' + JSON.stringify(b.id) + '], ' + JSON.stringify(cells.concat(outs)) + '.map(q => __s10.box(q[0], q[1], 0.2)))');
                line.push(b.id + ' ' + d.map(x => x.frac.toFixed(2)).join('/'));
                d.slice(0, 2).forEach((x, i) => { if (!(x.frac >= 0.5)) why.push(b.id + ' 的 (' + cells[i] + ') 只差 ' + x.frac.toFixed(2) + '（要 ≥ 0.5）'); });
                d.slice(2).forEach((x, i) => { if (!(x.frac <= 0.1)) why.push(b.id + ' 旁邊的 (' + outs[i] + ') 差了 ' + x.frac.toFixed(2) + '（花圃畫歪了？要 ≤ 0.1）'); });
            }
            await G('g.lookAt(null)');
            say('      ' + line.join('｜') + '（左上、右下、左邊外面、右邊外面）');
            if (why.length) return why.join('；');
        });
        // 每一朵花：藏起那一朵前後比；回 { 格子: { n, mean } }
        const flowerPixels = async () => {
            const lay = await run(`import('/src/modules/grade34/garden.js').then(G => { const g = __g34.screens.camp.game, L = G.bedLayout(g.map.places); return L.slots.map(s => ({ s, cell: L.cellOfSlot(s), bed: G.bedOf(s) })); })`);
            const out = {};
            for (const bed of ['bedA', 'bedB', 'bedC']) {
                const c = await G('g.map.places.' + bed + '.cells');
                await G('g.lookAt(' + (c[0] + c[2] / 2) + ',' + (c[1] + c[3] / 2) + ')');
                await sleep(100);
                const mine = lay.filter(x => x.bed === bed);
                for (const x of mine) {
                    const d = await run('__s10.diff([' + JSON.stringify(x.s) + '], [__s10.flowerBox(' + x.cell[0] + ',' + x.cell[1] + ')])');
                    out[x.s] = d[0];
                }
            }
            await G('g.lookAt(null)');
            return out;
        };
        const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        await step('garden', 'S10 2D 花：種滿 30 格（五種、三階段各兩朵）→ 每一朵都畫出像素、小芽 < 花苞 < 開花、五種開花的顏色分得出來、最接近自己那種花的顏色', async () => {
            const n = await run('__s10.fullGarden()');
            await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
            const shown = await G('g.garden2d.plants');
            const why = [];
            if (n !== 30 || shown.length !== 30) why.push('存檔裡活著的 ' + n + ' 朵、畫著的 ' + shown.length + ' 朵（都要 30）');
            const px = await flowerPixels();
            const kinds = await run(`import('/src/modules/grade34/garden.js').then(G => G.FLOWERS.map(f => ({ id: f.id, color: [1, 3, 5].map(i => parseInt(f.colors[0].slice(i, i + 2), 16)) })))`);
            const by = {};
            for (const p of shown) {
                const d = px[p.slot];
                if (!d || !(d.n > 30)) why.push(p.slot + '（' + p.k + ' 第 ' + p.g + ' 階）沒有畫出像素（' + (d ? d.n : '沒量到') + '）');
                const key = p.k + ':' + p.g;
                (by[key] = by[key] || []).push(d || { n: 0, cn: 0 });
            }
            const avg = (k, g, f) => { const l = by[k + ':' + g] || []; return l.length ? l.reduce((s, d) => s + f(d), 0) / l.length : 0; };
            const blooms = [];
            for (const f of kinds) {
                const a = [0, 1, 2].map(g => avg(f.id, g, d => d.n));
                if (!(a[0] < a[1] && a[1] < a[2])) why.push(f.id + ' 的像素數 小芽 ' + a[0].toFixed(0) + '、花苞 ' + a[1].toFixed(0) + '、開花 ' + a[2].toFixed(0) + '（要越長越多）');
                const l = (by[f.id + ':2'] || []).filter(d => d.mean);
                if (!l.length) { why.push(f.id + ' 開花沒有不是綠色的像素'); continue; }
                const mean = [0, 1, 2].map(i => l.reduce((s, d) => s + d.mean[i], 0) / l.length);
                blooms.push({ id: f.id, mean });
                const near = kinds.slice().sort((x, y) => dist(mean, x.color) - dist(mean, y.color))[0].id;
                if (near !== f.id) why.push(f.id + ' 開花的平均顏色 ' + mean.map(v => v.toFixed(0)).join(',') + ' 最接近的是 ' + near);
            }
            let least = 999, pair = '';
            for (let i = 0; i < blooms.length; i++) for (let j = i + 1; j < blooms.length; j++) { const d = dist(blooms[i].mean, blooms[j].mean); if (d < least) { least = d; pair = blooms[i].id + '／' + blooms[j].id; } }
            if (blooms.length === 5 && !(least >= 25)) why.push('開花的顏色最接近的兩種 ' + pair + ' 只差 ' + least.toFixed(1) + '（要 ≥ 25）');
            say('      像素（小芽／花苞／開花）：' + kinds.map(f => f.id + ' ' + [0, 1, 2].map(g => avg(f.id, g, d => d.n).toFixed(0)).join('/')).join('、') + '｜開花顏色 ' + blooms.map(b => b.id + ' (' + b.mean.map(v => v.toFixed(0)).join(',') + ')').join(' ') + '｜最近的一對 ' + pair + ' 差 ' + least.toFixed(1));
            if (why.length) return why.join('；');
        });
        await step('garden', 'S10 2D 花跟著存檔：拔掉 C9、A0 長一階、refresh → C9 不見、A0 變大；再種回 C9、refresh → C9 又有', async () => {
            const before = await flowerPixels();
            const ch = await run(`(async () => {
                const { Save } = window.__g34, w = Save.garden(), p = JSON.parse(JSON.stringify(w.plots)), now = Date.now();
                const a0 = p.A0;
                p.C9 = { at: now + 5, x: 1 };
                p.A0 = { k: a0.k, at: a0.at, g: (a0.g | 0) + 1 };
                Save.setGarden({ seeds: w.seeds, plots: p, ext: w.ext || {} });
                return { a0: a0.g | 0 };
            })()`);
            await run('__g34.screens.camp.refresh()');
            const mid = await G('g.garden2d.plants');
            const px = await flowerPixels();
            const why = [];
            const a0 = mid.find(p => p.slot === 'A0');
            if (mid.some(p => p.slot === 'C9')) why.push('拔掉之後 C9 還畫著');
            if (mid.length !== 29) why.push('拔掉一朵之後畫著 ' + mid.length + ' 朵（要 29）');
            if (!a0 || a0.g !== ch.a0 + 1) why.push('A0 的階段 ' + JSON.stringify(a0) + '（要 ' + (ch.a0 + 1) + '）');
            if (px.C9 && px.C9.n > 0) why.push('拔掉之後 C9 那裡還有 ' + px.C9.n + ' 個花的像素');
            if (!(px.A0.n > before.A0.n + 20)) why.push('A0 長一階之後像素 ' + before.A0.n + ' → ' + px.A0.n + '（要變多）');
            await run(`(() => { const { Save } = window.__g34, w = Save.garden(), p = JSON.parse(JSON.stringify(w.plots)); p.C9 = { k: 'rose', at: Date.now() + 50, g: 0 }; Save.setGarden({ seeds: w.seeds, plots: p, ext: w.ext || {} }); return true; })()`);
            await run('__g34.screens.camp.refresh()');
            const after = await G('g.garden2d.plants');
            const px2 = await flowerPixels();
            const c9 = after.find(p => p.slot === 'C9');
            if (!c9 || c9.k !== 'rose' || c9.g !== 0) why.push('種回去之後 C9 是 ' + JSON.stringify(c9));
            if (!(px2.C9 && px2.C9.n > 30)) why.push('種回去之後 C9 沒有像素（' + (px2.C9 ? px2.C9.n : '沒量到') + '）');
            say('      A0 像素 ' + before.A0.n + ' → ' + px.A0.n + '｜C9 ' + before.C9.n + ' → 拔掉 ' + (px.C9 ? px.C9.n : '-') + ' → 種回 ' + (px2.C9 ? px2.C9.n : '-'));
            if (why.length) return why.join('；');
        });
        // 真的手指：鏡頭先停在那一樣上面（lookAt，隊員走的時候鏡頭不動），點它在螢幕上的中心
        const tapFixed = async (id, look) => {
            await run('__g34.screens.camp.open()');
            await G('g.lookAt(' + look[0] + ',' + look[1] + ')');
            await sleep(200);
            const p = await G('g.center(' + JSON.stringify(id) + ')');
            const before = await G('({ hut: g.garden2d.hutTaps, bed: g.garden2d.bedTaps })');
            if (!p || p.x < 0 || p.y < 0 || p.x > WIDTH || p.y > HEIGHT) return { why: id + ' 在螢幕外：' + JSON.stringify(p) };
            await finger.tap(p);
            return { p, before };
        };
        await step('hut', 'S10 2D 用手指點小屋 → 隊員走到門外 (18,8)、說那一句、沒進去（還在營地、2D、沒開面板）', async () => {
            const hut = await G('g.map.places.hut');
            const t = await tapFixed('hut', [hut.cells[0] + hut.cells[2] / 2, hut.cells[1] + hut.cells[3] / 2]);
            if (t.why) return t.why;
            const ok = await until(async () => (await call('heroDist', hut.stand[0], hut.stand[1])) < 0.3 && !(await G('g.hero.walking')), 10000);
            const r = await G('({ bubble: g.bubble, taps: g.garden2d.hutTaps, sheets: g.sheets, mode: g.mode, renderer: g.renderer })');
            const s = await call('state');
            await G('g.lookAt(null)');
            note('點在 ' + JSON.stringify(t.p) + '；' + JSON.stringify(r));
            const why = [];
            if (!ok) why.push('沒有走到 (' + hut.stand + ')，離 ' + (await call('heroDist', hut.stand[0], hut.stand[1])).toFixed(2) + ' 格');
            if (r.taps !== t.before.hut + 1) why.push('小屋的反應 ' + t.before.hut + ' → ' + r.taps + '（要 +1）');
            if (!r.bubble || r.bubble.text !== HUT_SAY[0]) why.push('泡泡是 ' + JSON.stringify(r.bubble) + '（要「' + HUT_SAY[0] + '」）');
            if (s.current !== 'camp' || s.renderer !== '2d') why.push('點了之後畫面 ' + s.current + '、renderer ' + s.renderer);
            if (Object.keys(r.sheets).some(k => r.sheets[k])) why.push('開了面板：' + JSON.stringify(r.sheets));
            if (why.length) return why.join('；');
        });
        await step('garden', 'S10 2D 用手指點三塊花圃 → 各走到站位、說那一句、沒有面板（只看不種）', async () => {
            const beds = await G('Object.keys(g.map.places).filter(id => g.map.places[id].bed).sort().map(id => ({ id, cells: g.map.places[id].cells, stand: g.map.places[id].stand }))');
            const why = [], line = [];
            for (const b of beds) {
                const t = await tapFixed(b.id, [b.cells[0] + b.cells[2] / 2, b.cells[1] + b.cells[3] / 2]);
                if (t.why) { why.push(t.why); continue; }
                const ok = await until(async () => (await call('heroDist', b.stand[0], b.stand[1])) < 0.3 && !(await G('g.hero.walking')), 12000);
                const r = await G('({ bubble: g.bubble, taps: g.garden2d.bedTaps, sheets: g.sheets })');
                line.push(b.id + ' ' + (ok ? '到了' : '沒到'));
                if (!ok) why.push(b.id + '：沒有走到站位 (' + b.stand + ')，離 ' + (await call('heroDist', b.stand[0], b.stand[1])).toFixed(2) + ' 格');
                if (r.taps !== t.before.bed + 1) why.push(b.id + '：花圃的反應 ' + t.before.bed + ' → ' + r.taps + '（要 +1）');
                if (!r.bubble || r.bubble.text !== HUT_SAY[1]) why.push(b.id + '：泡泡是 ' + JSON.stringify(r.bubble));
                if (Object.keys(r.sheets).some(k => r.sheets[k])) why.push(b.id + '：開了面板 ' + JSON.stringify(r.sheets));
            }
            await G('g.lookAt(null)');
            note(line.join('、'));
            if (why.length) return why.join('；');
        });
        await step('fixed', 'S10 2D 告示板照地圖（現在 (14,6)、站 (14,7)）：畫在那一格上方、用手指點它 → 走到站位、今天的事面板開', async () => {
            const sg = await G('g.map.places.sign');
            const t = await tapFixed('sign', [sg.cells[0] + 0.5, sg.cells[1]]);
            if (t.why) return t.why;
            const box = await G('g.cellBox(' + sg.cells[0] + ',' + sg.cells[1] + ')');
            const ok = await until(async () => (await call('heroDist', sg.stand[0], sg.stand[1])) < 0.3 && (await G('g.sheets.today')), 10000);
            await G('g.lookAt(null)');
            note('告示板 ' + sg.cells + '、站 ' + sg.stand + '；點在 ' + JSON.stringify(t.p) + '，那一格 ' + JSON.stringify(box));
            await run('__g34.screens.camp.open()');
            const why = [];
            if (Math.abs(t.p.x - (box.x0 + box.x1) / 2) > (box.x1 - box.x0) * 0.25) why.push('告示板畫在 x ' + t.p.x.toFixed(0) + '，那一格的中間是 ' + ((box.x0 + box.x1) / 2).toFixed(0));
            if (!(t.p.y < box.y1)) why.push('告示板的中心在那一格下面');
            if (!ok) why.push('沒有走到站位 (' + sg.stand + ') 或面板沒開');
            if (why.length) return why.join('；');
        });
        await step('garden', 'S10 2D 佈置模式點小屋、花圃（不是拖）→ 彈一下說不能搬（固定物的規矩），不走過去', async () => {
            const why = [];
            for (const id of ['hut', 'bedB']) {
                await run('__g34.screens.camp.open()');
                await G('g.decorate(true)');
                const pl = await G('g.map.places.' + id + '.cells');
                await G('g.lookAt(' + (pl[0] + pl[2] / 2) + ',' + (pl[1] + pl[3] / 2) + ')');
                await sleep(150);
                const p = await G('g.center(' + JSON.stringify(id) + ')'), n0 = await G('g.fixedTaps'), h0 = await G(HERO);
                await finger.tap(p);
                await sleep(200);
                const r = await G('({ n: g.fixedTaps, bubble: g.bubble, mode: g.mode })'), h1 = await G(HERO);
                if (r.n !== n0 + 1) why.push(id + '：fixedTaps ' + n0 + ' → ' + r.n);
                if (!r.bubble || !/不能搬/.test(r.bubble.text)) why.push(id + '：泡泡是 ' + JSON.stringify(r.bubble));
                if (h0.x !== h1.x || h0.y !== h1.y) why.push(id + '：隊員動了');
                await G('g.decorate(false)');
            }
            if (why.length) return why.join('；');
        });
        await step('hut', 'S10 2D 擺設不能放到小屋、花圃上：每一格 moveItem 都是 ground；用手指拖一件到小屋中間 → 滑回原位、說「那裡不能放東西。」', async () => {
            await run('__g34.screens.camp.open()');
            const r = await run(`(() => {
                const g = __g34.screens.camp.game, P = g.map.places, it = g.items.filter(t => t.id.indexOf('camp-') !== 0)[0];
                if (!it) return { why: '地上沒有擺設' };
                const bad = [];
                let n = 0;
                Object.keys(P).filter(id => P[id].hut || P[id].bed).forEach(id => { const c = P[id].cells;
                    for (let y = c[1]; y < c[1] + c[3]; y++) for (let x = c[0]; x < c[0] + c[2]; x++) { n++; const m = g.moveItem(it.id, x, y); if (m.ok || m.why !== 'ground') bad.push(id + '(' + x + ',' + y + ')=' + JSON.stringify(m)); } });
                return { id: it.id, n, bad, at: g.cellOf(it.id) };
            })()`);
            if (r.why) return r.why;
            // 用手指拖：先把那一件搬到小屋左下外面的空格，鏡頭停在那一帶，再拖到小屋中間那一格
            const hut = await G('g.map.places.hut.cells');
            const near = await run(`(() => { const g = __g34.screens.camp.game; for (const q of [[${hut[0] - 1},${hut[1] + hut[3]}],[${hut[0] - 2},${hut[1] + hut[3]}],[${hut[0] - 1},${hut[1] + hut[3] + 1}],[${hut[0] - 3},${hut[1] + hut[3] + 1}]]) { if (g.moveItem(${JSON.stringify(r.id)}, q[0], q[1]).ok) return q; } return null; })()`);
            if (!near) return '小屋旁邊找不到空格放那一件';
            await G('g.decorate(true)');
            await G('g.lookAt(' + (hut[0] + 1) + ',' + (hut[1] + hut[3] / 2) + ')');
            await sleep(200);
            // 修正 3（2026-12-28）：搬過去之後那一件和鏡頭還在滑，偶爾 0.2 秒時量到的還是畫面外的舊位置（量到 x −77、拖空）。等它在螢幕上停住（最多 2 秒）
            let from = await G('g.center(' + JSON.stringify(r.id) + ')');
            for (let i = 0; i < 20; i++) { await sleep(100); const f2 = await G('g.center(' + JSON.stringify(r.id) + ')'); const still = from && f2 && Math.abs(from.x - f2.x) + Math.abs(from.y - f2.y) < 0.5; from = f2; if (still) break; }
            const tb = await G('g.cellBox(' + (hut[0] + 2) + ',' + (hut[1] + 2) + ')'), to = { x: (tb.x0 + tb.x1) / 2, y: (tb.y0 + tb.y1) / 2 };
            await finger.drag(from, to, 14, 30);
            await sleep(300);
            const after = await G('({ at: g.cellOf(' + JSON.stringify(r.id) + '), bubble: g.bubble })');
            await G('g.decorate(false)');
            await G('g.lookAt(null)');
            note('一件 ' + r.id + ' 試了 ' + r.n + ' 格；拖 ' + JSON.stringify(from) + ' → ' + JSON.stringify(to) + '，之後 ' + JSON.stringify(after));
            const why = [];
            if (r.n !== 36 + 30) why.push('小屋＋花圃共 ' + r.n + ' 格（要 66）');
            if (r.bad.length) why.push('這些格子沒擋下：' + r.bad.slice(0, 6).join('、'));
            if (!after.at || after.at.c !== near[0] || after.at.r !== near[1]) why.push('拖到小屋上之後那一件在 ' + JSON.stringify(after.at) + '（要滑回 ' + near + '）');
            if (!after.bubble || after.bubble.text !== '那裡不能放東西。') why.push('泡泡是 ' + JSON.stringify(after.bubble));
            if (why.length) return why.join('；');
        });
        await step('hut', 'S10 2D 小屋裡 5 件：地上沒有、不畫、背包不列（底下那一行說小屋裡有 5 件）、placedCount 算進去、湊滿 80 件時第 81 件拿不出來', async () => {
            await call('seed', true);
            await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
            note('放進去：' + await call('fillGround'));
            await run('__g34.screens.camp.refresh()');
            await sleep(400);
            const set = await run(`(async () => {
                const { Save } = window.__g34, g = __g34.screens.camp.game, hp = await import('/src/modules/grade34/hutplan.js');
                const ground = g.items.map(t => t.id).filter(id => id.indexOf('camp-') !== 0).sort(), bag = g.bag.slice().sort();
                if (ground.length < 6 || bag.length < 1) return { why: '地上 ' + ground.length + ' 件、背包 ' + bag.length + ' 件，沒辦法測' };
                const five = ground.slice(0, 5), Y = hp.HUT_YARD;
                five.forEach((id, i) => Save.placeIndoor(id, (i + 0.5) / Y.cols, 2.5 / Y.rows));
                return { five, probe: bag[0], total: Save.placedCount() };
            })()`);
            if (set.why) return set.why;
            await reopen2d();
            const r = await run(`(() => {
                const { Save } = window.__g34, g = __g34.screens.camp.game, five = ${JSON.stringify(set.five)};
                const field = g.nodeOf('hut').parent;
                const drawn = five.filter(id => field.children.some(n => n.label === 'Item_' + id || n.name === 'Item_' + id));
                return { where: five.map(id => Save.where(id)), onGround: five.filter(id => g.items.some(t => t.id === id)), inBag: five.filter(id => g.bag.indexOf(id) >= 0), drawn, placed: Save.placedCount(), ground: g.items.length };
            })()`);
            await G('g.openBag()');
            await sleep(200);
            const bagView = await run(`(() => { const g = __g34.screens.camp.game, v = g.garden2d; return { note: v.bagNote, all: v.bagTiles.length, tiles: ${JSON.stringify(set.five)}.filter(id => v.bagTiles.indexOf(id) >= 0), inHut: v.inHut, open: g.sheets.bag }; })()`);
            const took = await G('g.takeOut(' + JSON.stringify(set.probe) + ')');
            const after = await G('({ ground: g.items.length, placed: __g34.Save.placedCount(), inBag: g.bag.indexOf(' + JSON.stringify(set.probe) + ') >= 0, note: g.garden2d.bagNote })');
            await run('__g34.screens.camp.open()');
            note(JSON.stringify(r) + '｜背包 ' + JSON.stringify(bagView) + '｜拿第 81 件 ' + took + ' ' + JSON.stringify(after));
            const why = [];
            if (r.where.some(w => w !== 'hut')) why.push('Save.where：' + r.where.join(','));
            if (r.onGround.length) why.push('地上有小屋裡的：' + r.onGround.join(','));
            if (r.drawn.length) why.push('畫面上畫著小屋裡的：' + r.drawn.join(','));
            if (r.inBag.length) why.push('背包列著小屋裡的：' + r.inBag.join(','));
            if (!bagView.open || bagView.all < 1) why.push('背包面板沒開或一格都沒有：' + JSON.stringify(bagView));
            if (bagView.tiles.length) why.push('背包面板有小屋裡的格子：' + bagView.tiles.join(','));
            if (bagView.inHut !== 5 || bagView.note.indexOf('5 件放在小屋裡') < 0) why.push('背包底下那一行是「' + bagView.note + '」（要說小屋裡有 5 件）');
            if (r.placed !== 80 || r.ground !== 75) why.push('placedCount ' + r.placed + '、地上 ' + r.ground + '（要 80、75：小屋裡的 5 件要算進 80）');
            if (took || !after.inBag || after.ground !== 75 || after.placed !== 80) why.push('地上 75＋小屋 5＝80，第 81 件還是拿出來了：' + took + ' ' + JSON.stringify(after));
            if (why.length) return why.join('；');
        });
        if (SHOTS) {
            await step('garden', 'S10 2D 截圖：整個營地（種滿花、有小屋；縮小到整張地圖放得下）', async () => {
                await run('__s10.fullGarden()');
                await run('__g34.screens.camp.refresh(); __g34.screens.camp.open()');
                const map = await G('({ w: g.map.w, h: g.map.h })');
                // 把 World 縮小到整張地圖放得下：鏡頭停在地圖中間（lookAt 會被 clampCamera 夾住，所以這裡直接改 World 的位置和縮放，截完放回去）
                await run(`(() => { const g = __g34.screens.camp.game, world = g.nodeOf('hut').parent.parent, v = g.camera.view, k = Math.min(v.w / ${map.w}, v.h / ${map.h});
                    g.lookAt(${map.w / 200}, ${map.h / 160});
                    window.__s10.world = { node: world, sx: world.scale.x, sy: world.scale.y };
                    const ground = world.children.find(n => n.label === 'Ground');
                    // World 的錨點在左下、pivot 在左上（camp2d 的 applyCamera：setPos(v.w/2 − cam.x, v.h/2 + cam.y)，y 往上）；每幀在 runtime 之後、畫圖之前蓋回去
                    const tick = () => { world.setScale(k); world.setPos((v.w - ${map.w} * k) / 2, (v.h + ${map.h} * k) / 2); if (ground) ground.children.forEach(s => { s.visible = true; }); };
                    window.__s10.tick = tick; __g34.pixi.ticker.add(tick, null, -10); tick(); return k; })()`);
                await sleep(400);
                await shotOf('S10-整個營地');
                await run(`(() => { const s = window.__s10, g = __g34.screens.camp.game; __g34.pixi.ticker.remove(s.tick); s.world.node.setScale(1); g.lookAt(null); __g34.screens.camp.open(); return true; })()`);
            }, { layout: false });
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
            if (seenRounds[seenRounds.length - 1].fail === 0) {
                await seedAndOpen();
                await commonSteps()();
                await hutSteps();
                await s10Steps();      // 營地小屋與種花 S10：2D 畫小屋、花圃、花
                await playsSteps();    // 營地樂器 S5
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
            if (seenRounds[seenRounds.length - 1].fail === 0) {
                await seedAndOpen();
                await step('fixed', '告示板走得到、今天的事面板會開', async () => {
                    if (!(await goThing('sign'))) return 'tapThing(sign) 回 false';
                    if (!(await untilG('g.sheets.today', 3000))) return '今天的事的面板沒有開';
                    await run('__g34.screens.camp.open()');
                });
                await s10Steps();      // 營地小屋與種花 S10：退回的 2D 也要畫小屋、花圃、花
                await playsSteps();    // 營地樂器 S5
            }
        }
    }

    // ---------- 第四輪：強制 WebGL 1 ----------
    if (runs('gl1')) await round3d('gl1', '?debug&webgl1', '強制 WebGL 1（?webgl1）');
    if (runs('noambient')) await noAmbientRound();
    if (runs('nomodel')) await noModelRound();
    if (runs('nohut')) await noHutRound();
    if (runs('noflower')) await noFlowerRound();
    if (runs('nosky')) { await noSkyRound(); await skyBadRound(); }
    if (runs('nofog')) await noFogRound();
    if (runs('nonature')) { await noNatureRound(); await natureBadRound(); await naturePlainRound('natplain', ''); await naturePlainRound('natplain1', '?webgl1'); }
    await toonRounds();
    if (!ONLY || ONLY.includes('music')) await musicRound();       // 營地樂器 S1：試聽頁（只點別的段名的時候不走）
    if (!ONLY || ONLY.includes('piano')) await pianoRound();       // 營地樂器 S3：鋼琴（只點別的段名的時候不走）
    if (!ONLY || ONLY.includes('piano') || ONLY.includes('song')) await songRound();    // 音樂遊戲 M3：鋼琴曲子模式（--only piano 也會走）
    if (!ONLY || ONLY.includes('clarinet')) await clarinetRound(); // 營地樂器 S4：單簧管（只點別的段名的時候不走）
    if (!ONLY || ONLY.includes('sandbox')) await sandboxRound();   // 擺設測試模式 ?sandbox（只點別的段名的時候不走）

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
            if (seenRounds[seenRounds.length - 1].fail === 0) await heroSteps(false);
        }
        if (runs('gl1all') && (await openRound('gl1all', '?debug&webgl1&toon=all', '整個營地卡通明暗＋WebGL 1（?webgl1&toon=all）'))) {
            await step('boot', '開機：renderer 是 3d、真的是 WebGL 1、errors 空', async () => {
                const s = await call('state');
                if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer + '（fallback：' + s.fallback + '）';
                if (s.webgl2 !== false) return 'view3d.webgl2 是 ' + s.webgl2;
            }, { always: true });
            if (seenRounds[seenRounds.length - 1].fail === 0) {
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
        await step('acts', '放進存檔（有互動的關卡都有星）、開營地、那幾件（14 件）全在地上、idle 和燈都開好', async () => {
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
            let heroBack = null;
            try {
                await run('(__g34.screens.camp.game.world.idleOn = false, true)');
                // 修正 3（2026-12-28）：以前隊員走到燈旁邊時站哪一邊看上一步停在哪，站在南邊（畫面上在燈前面）就整個蓋住量測框、暗／亮比 0.92 時好時壞。
                // 現在固定把她放在燈的正南邊（最壞的情況），量的那一幀 look 會把她（和小東西）藏起來，所以結果跟她站哪無關
                // 燈的南邊那一格可能擺著東西，量完就把她放回走到燈旁邊時站的地方（不然步驟結尾的版面檢查會說她站在擋路的格子裡）
                const south = await G('(() => { const t = g.items.find(x => x.id === ' + Q(id) + '); if (!t) return null; const back = { x: g.hero.x, y: g.hero.y };'
                    + ' g.placeHero(t.c + 0.5, t.r + 1.25); g.simulate(0.4);'
                    + ' return { at: [t.c + 0.5, t.r + 1.25], back }; })()');
                if (!south) return '燈不在地上';
                heroBack = south.back;
                note('隊員站在燈的正南邊 ' + Q(south.at) + '（量完放回 ' + Q([+south.back.x.toFixed(2), +south.back.y.toFixed(2)]) + '）');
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
            } finally {
                await run('(__g34.screens.camp.game.world.idleOn = true, true)');
                if (heroBack) await G('(g.placeHero(' + heroBack.x + ', ' + heroBack.y + '), g.simulate(0.2), true)');
            }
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

    // ----- 營地樂器 S5（段名 plays）：點直立鋼琴、單簧管（和過關帶回來的「鋼琴」）開演奏畫面。3d、gl1、2d、nogl、nomodel 都走 -----
    async function playsSteps() {
        const Q = x => JSON.stringify(x), D3 = is3d() || round.name === 'nomodel', want = D3 ? '3d' : '2d';
        const INST = [['camp-piano', 'piano'], ['camp-clarinet', 'clarinet']];
        /** 把鏡頭移到那一件附近（3D：隊員站在離它兩三格的空格；2D：鏡頭直接看它），回它在螢幕上的位置。 */
        const aim = async id => {
            if (D3) {
                await G('(async () => { const cg = await import("/src/modules/grade34/campgrid.js"); const t = g.items.find(x => x.id === ' + Q(id) + ') || g.indoor.find(x => x.id === ' + Q(id) + '); if (g.area === "hut") return true; const occ = {};'
                    + ' for (const x of g.items) occ[x.c + "," + x.r] = x.id;'
                    + ' for (const [dc, dr] of [[3, 0], [-3, 0], [2, 1], [-2, 1], [2, -1], [-2, -1], [3, -1], [0, -3], [0, 3]]) { const c = t.c + dc, r = t.r + dr; if (!cg.whyNot(g.map, occ, c, r)) { g.placeHero(c + 0.5, r + 0.5); g.world.follow(null, null, { snap: true }); g.simulate(0.5); return true; } } return false; })()');
            } else { await G('(() => { const t = g.items.find(x => x.id === ' + Q(id) + '); g.lookAt(t.c + 0.5, t.r + 0.5); return true; })()'); }
            await sleep(250);
            return G('g.center(' + Q(id) + ')');
        };
        /** 真的手指點那一件 → 自己走過去（不叫 arrive）→ 開了那個畫面 → 真的手指點「‹ 返回」→ 回營地。回字串＝哪裡不對。 */
        const tapAndBack = async (id, screen, shotName) => {
            const p = await aim(id);
            if (!p || p.x < 5 || p.y < 5 || p.x > WIDTH - 5 || p.y > HEIGHT - 5) return id + ' 不在畫面裡：' + JSON.stringify(p);
            const h0 = await G(HERO), b0 = await G('g.bubble && g.bubble.title');
            const hit = D3 ? await G('g.world.pickInfo(' + Q(p) + ')') : null;
            await finger.tap(p);
            await sleep(250);
            const after = await G('({ area: g.area, mode: g.mode, hero: ' + HERO + ' })');
            if (!(await until(() => run('__g34.nav.current === ' + Q(screen)), 12000))) return '點 ' + id + ' 之後沒有開 ' + screen + '（現在在 ' + (await run('__g34.nav.current')) + '，泡泡 ' + JSON.stringify(await G('g.bubble')) + '；點在 ' + JSON.stringify(p) + '，那一點 ' + JSON.stringify(hit) + '，0.25 秒後 ' + JSON.stringify(after) + '，現在 ' + JSON.stringify(await G('({ area: g.area, hero: ' + HERO + ' })')) + '）';
            const h1 = await G(HERO), at = await G('(() => { const t = g.items.find(x => x.id === ' + Q(id) + ') || (g.indoor || []).find(x => x.id === ' + Q(id) + '); return { c: t.c, r: t.r }; })()');     // 2D 的 items 帶著節點，整個拿出來會繞圈
            const why = [], far = Math.hypot(h1.x - (at.c + 0.5), h1.y - (at.r + 0.5));
            if (far > 1.8) why.push('開畫面時隊員離 ' + id + ' ' + far.toFixed(1) + ' 格（要走到旁邊）');
            const b1 = await G('g.bubble && g.bubble.title'), name = await run('__g34.Finds.findById(' + Q(id) + ').name');
            if (b1 === name && b0 !== name) why.push('冒了「' + name + '」那一句（可以彈的不該冒）');
            await sleep(500);
            const lay = await run('__g34.screens[' + Q(screen) + '].game.layout().problems');
            if (lay.length) why.push(screen + ' 版面：' + lay.join('、'));
            if (shotName) await shotOf(shotName);
            const back = await run('__g34.screens[' + Q(screen) + '].game.buttonCenter("Back")');
            if (!back) return '找不到返回鈕';
            await finger.tap(back);
            if (!(await until(() => run('__g34.nav.current === "camp"'), 4000))) return screen + ' 按返回沒有回營地';
            await sleep(900);
            const s = await call('state');
            if (s.renderer !== want) why.push('回營地之後 renderer 是 ' + s.renderer + '（要 ' + want + '）');
            // 2026-12-30 收尾：彈完回來站在那一件旁邊（走過去時停的那個位置），不是家門口；在小屋裡就還在小屋裡（屋頂開著）
            const h2 = await G(HERO), far2 = Math.hypot(h2.x - (at.c + 0.5), h2.y - (at.r + 0.5)), area2 = await G('g.area');
            if (Math.hypot(h2.x - h1.x, h2.y - h1.y) > 0.05 || far2 > 1.8) why.push('回來之後隊員在 (' + h2.x.toFixed(2) + ',' + h2.y.toFixed(2) + ')，離它 ' + far2.toFixed(1) + ' 格；開畫面時在 (' + h1.x.toFixed(2) + ',' + h1.y.toFixed(2) + ')');
            if (area2 !== after.area) why.push('回來之後 area 是 ' + area2 + '（去之前是 ' + after.area + '）');
            if (after.area === 'hut') {
                const hut = await G('({ world: g.world.area, shown: !!(g.world.hut && g.world.hut.shown), wasIn: g.hutWalk.wasIn })');
                if (hut.world !== 'hut' || !hut.shown || !hut.wasIn) why.push('回到小屋裡的狀態不對：' + JSON.stringify(hut));
            }
            note(id + '：隊員 (' + h0.x.toFixed(1) + ',' + h0.y.toFixed(1) + ') → (' + h1.x.toFixed(1) + ',' + h1.y.toFixed(1) + ')，離它 ' + far.toFixed(2) + ' 格 → ' + screen + ' → 回營地');
            return why.length ? id + '：' + why.join('；') : '';
        };
        await step('plays', '全新存檔開營地：地上（或背包）有直立鋼琴、單簧管' + (is3d() ? '，在 world.models.ids 裡' : ''), async () => {
            await run('(__g34.Save.reset(), __g34.nav.show("hub"), __g34.nav.show("camp"), true)');
            if (!(await untilG('g.items.length > 0', 5000))) return '開了營地、地上還是沒有擺設';
            await sleep(2000);
            const r = await run('import("/src/modules/grade34/finds.js").then(F => { const g = __g34.screens.camp.game; return ' + Q(INST.map(x => x[0])) + '.map(id => ({ id, at: g.cellOf(id), want: F.STARTER_CELLS[id], bag: g.bag.indexOf(id) >= 0, at0: __g34.Save.spot(id) })); })');
            say('      ' + r.map(x => x.id + (x.bag ? ' 在背包' : x.at ? ' 在 (' + x.at.c + ',' + x.at.r + ')' : ' 沒有')).join('、'));
            const why = [];
            for (const x of r) {
                if (!x.at && !x.bag) why.push(x.id + ' 不在地上也不在背包');
                else if (x.at && (x.at.c !== x.want[0] || x.at.r !== x.want[1])) why.push(x.id + ' 在 (' + x.at.c + ',' + x.at.r + ')，約定的是 (' + x.want + ')');
                if (x.at0 && x.at0.at) why.push(x.id + ' 自動送的時間不是 0：' + JSON.stringify(x.at0));
            }
            const hello = await G('g.bubble && g.bubble.text');
            if (!hello || hello.indexOf('樂器點一下就能彈。') < 0) why.push('歡迎詞沒有講到樂器可以彈：' + JSON.stringify(hello));
            if (is3d()) { const m = await G('g.world.models ? g.world.models.ids : []'); for (const x of r) if (x.at && m.indexOf(x.id) < 0) why.push(x.id + ' 不在 world.models.ids'); }
            if (round.name === 'nomodel') for (const x of r) { const st = await call('modelState', x.id); if (st.model || !(st.boardScale > 0.1)) why.push(x.id + ' 不是看板：' + JSON.stringify(st)); }
            if (why.length) return why.join('；');
        });
        for (const [id, screen] of INST) await step('plays', '真的手指點 ' + id + ' → 自己走到旁邊 → 開 ' + screen + ' → 點返回 → 回營地（renderer ' + want + '）', async () => (await tapAndBack(id, screen, 'S5-開了-' + screen)) || undefined);
        await step('plays', '彈完回來站在鋼琴旁邊，再點一次還開得起來、返回還是站在旁邊', async () => (await tapAndBack('camp-piano', 'piano', '')) || undefined);
        await step('plays', '彈的時候那一件被收走：返回站在家門口；從別的入口回營地也是家門口', async () => {
            const why = [], home = await G('({ x: g.map.home.c + 0.5, y: g.map.home.r + 0.5 })');
            const atHome = async what => { const h = await G(HERO); if (Math.hypot(h.x - home.x, h.y - home.y) > 0.05 || (D3 && (await G('g.area')) !== 'yard')) why.push(what + '：隊員在 ' + JSON.stringify(h) + '，家門口是 ' + JSON.stringify(home)); };
            const back = async () => { await sleep(300); await finger.tap(await run('__g34.screens.piano.game.buttonCenter("Back")')); return until(() => run('__g34.nav.current === "camp"'), 4000); };
            const play = async () => { await run('(__g34.nav.show("hub"), __g34.nav.show("camp"), true)'); await atHome('從大廳回營地'); await G('g.tapThing("camp-piano")'); return until(() => run('__g34.nav.current === "piano"'), 12000); };
            if (!(await play())) return '沒有開鋼琴';
            await run('(__g34.Save.bagItem("camp-piano"), true)');
            if (!(await back())) return '返回沒有回營地';
            await atHome('彈的時候鋼琴被收進背包');
            if (!(await G('g.takeOut("camp-piano")'))) return '鋼琴從背包拿不出來';
            await sleep(1200);
            await G('g.moveItem("camp-piano", 8, 10)');         // 拿出來會放在隊員腳邊，搬回約定的那一格（後面幾步要走一段路才到）
            // 彈完走別的路：從樂器畫面直接去大廳、再回營地，不能用到舊的位置
            if (!(await play())) return '第二次沒有開鋼琴';
            await run('(__g34.nav.show("hub"), __g34.nav.show("camp"), true)');
            await atHome('從演奏畫面去大廳再回營地');
            await sleep(500);
            if (why.length) return why.join('；');
        });
        await step('plays', '走去鋼琴、帳篷的路上開背包：走到了也不換畫面，背包還開著', async () => {
            const why = [];
            for (const id of ['camp-piano', 'tent']) {
                await run('(__g34.screens.camp.open(), true)');
                // 先走遠一點再點，不然背包還沒開就到了
                await G('g.tapCell(' + (id === 'tent' ? '10, 13' : '14, 12') + ')');
                await until(() => G('g.hero.walking'), 2000, 20);
                await until(() => G('!g.hero.walking'), 8000);
                const h0 = await G(HERO);
                await run('(() => { const g = __g34.screens.camp.game; g.tapThing(' + Q(id) + '); return true; })()');
                await until(() => G('g.hero.walking'), 2000, 20);
                const mid = await G('({ walking: g.hero.walking, bag: (g.openBag(), g.sheets.bag) })');
                if (!mid.walking || !mid.bag) { why.push(id + '：開背包時沒有在走 ' + JSON.stringify(mid)); continue; }
                await until(() => G('!g.hero.walking'), 12000);
                await sleep(400);
                const cur = await run('__g34.nav.current'), h1 = await G(HERO), bag = await G('g.sheets.bag');
                if (cur !== 'camp' || !bag) why.push(id + '：走到之後在 ' + cur + '、背包' + (bag ? '開著' : '關了'));
                if (Math.hypot(h1.x - h0.x, h1.y - h0.y) < 1) why.push(id + '：沒有真的走過去');
            }
            await run('(__g34.screens.camp.open(), true)');
            if (why.length) return why.join('；');
        });
        await step('plays', '佈置模式點直立鋼琴、單簧管：不開演奏畫面', async () => {
            const why = [];
            for (const [id] of INST) {
                await aim(id);
                await G('(g.decorate(true), true)');
                await sleep(D3 ? 1600 : 300);
                const p = await G('g.center(' + Q(id) + ')');
                await finger.tap(p);
                await sleep(1500);
                const s = await run('({ cur: __g34.nav.current, mode: __g34.screens.camp.game.mode })');
                if (s.cur !== 'camp' || s.mode !== 'decorate') why.push(id + '：' + JSON.stringify(s));
                await G('(g.decorate(false), true)');
                await sleep(D3 ? 1000 : 200);
            }
            if (why.length) return why.join('；');
        });
        if (is3d()) await step('plays', '搬進小屋、進小屋用手指點直立鋼琴、單簧管 → 開得了，返回還是 3d；再搬回外面', async () => {
            const why = [];
            await G('(g.exitHut(), g.simulate(0.5), true)');
            const cells = { 'camp-piano': [17, 4], 'camp-clarinet': [20, 4] };
            for (const [id] of INST) {
                await G('(g.decorate(true), true)');
                const m = await G('g.moveItem(' + Q(id) + ', ' + cells[id] + ')');
                await G('(g.simulate(0.8), g.decorate(false), true)');
                if ((await run('__g34.Save.where(' + Q(id) + ')')) !== 'hut') why.push(id + ' 沒有搬進小屋：' + JSON.stringify(m));
            }
            if (why.length) return why.join('；');
            for (const [id, screen] of INST) {
                await G('(g.area === "hut" || g.enterHut(), g.simulate(1.5), true)');
                await sleep(600);
                // 剛搬進小屋的那一句（「…放進小屋了」）浮在屋子上面，第一下會點在泡泡上（點泡泡＝收掉它，本來就這樣）：等它自己收掉再點
                note('進屋時的泡泡：' + JSON.stringify(await G('g.bubble')));
                if (!(await until(() => G('!g.bubble'), 12000))) return '進小屋 12 秒了，泡泡還沒收掉';
                const w = await tapAndBack(id, screen, '');
                if (w) why.push('小屋裡 ' + w);
                await shotOf('S5-小屋彈完回來-' + screen);
                // 人還在屋裡，不用重新進屋，馬上再點一次就開得起來
                const w2 = await tapAndBack(id, screen, '');
                if (w2) why.push('小屋裡再點一次 ' + w2);
            }
            // 彈完回來之後走得出去（跟自己走進來的狀態一樣）
            await G('g.tapCell(18, 10)');
            if (!(await until(() => G('g.area === "yard"'), 8000))) why.push('彈完回來之後走不出小屋：' + JSON.stringify(await G('({ area: g.area, walk: g.hutWalk, hero: ' + HERO + ' })')));
            await G('(g.exitHut(), g.simulate(0.8), true)');
            for (const [id] of INST) await G('(g.stow(' + Q(id) + '), g.takeOut(' + Q(id) + '), true)');
            await G('g.simulate(1)');
            if (why.length) return why.join('；');
        });
        await step('plays', '過關帶回來的「鋼琴」（sudoku-6）點了也開鋼琴、算看過（圖鑑的紅點會消）', async () => {
            await run('(__g34.Save.record("sudoku", 5, 3), __g34.nav.show("hub"), __g34.nav.show("camp"), true)');
            await sleep(2000);
            await G('g.cellOf("sudoku-6") || g.takeOut("sudoku-6")');
            await sleep(800);
            if (!(await G('!!g.cellOf("sudoku-6")'))) return 'sudoku-6 不在地上';
            const seen0 = await run('!!__g34.Save.seen("sudoku-6")');
            const w = await tapAndBack('sudoku-6', 'piano', '');
            if (w) return w;
            if (seen0 || !(await run('!!__g34.Save.seen("sudoku-6")'))) return 'Save.seen：點之前 ' + seen0 + '、點之後 false';
        });
        if (SHOTS) await step('plays', '截圖：直立鋼琴、單簧管近看，和背包裡的圖示', async () => {
            await G('(' + (D3 ? 'g.placeHero(9.5, 12.5), g.world.setCam("near"), g.world.follow(null, null, { snap: true }), g.simulate(1.5)' : 'g.lookAt(9.5, 10.5)') + ', true)');
            await sleep(700);
            await shotOf('S5-近看兩件');
            for (const [id] of INST) await G('g.stow(' + Q(id) + ')');
            await run('__g34.screens.camp.open()'); await G('g.openBag()'); await sleep(500);
            await shotOf('S5-背包');
            await run('__g34.screens.camp.open()');
            for (const [id] of INST) await G('g.takeOut(' + Q(id) + ')');
            if (D3) await G('(g.world.setCam("mid"), g.simulate(1.5), true)');
            await sleep(1500);
        }, { layout: false });
    }

    // ----- S3b：七件立體擺設（models3d.js；itemacts.js 的 ITEM_MODELS）：3d、gl1 兩輪都走 -----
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

        await step('models', '放進存檔、開營地、七件立體擺設在地上：world.models.ids 有它、看板縮成 0（hidden 是 false）、站在地上、每件 ≤ 800 個三角形', async () => {
            list = await call('modelsSeed');
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            if (!(await untilG('g.items.length > 0', 5000))) return '開了營地、地上還是沒有擺設';
            await sleep(2000);
            const got = await call('takeOutAll', ids());
            if (got.length !== list.length) return '只有 ' + got.length + ' 件在地上，缺：' + ids().filter(i => !got.includes(i)).join(',');
            const row = await call('spreadModels', ids());
            if (!row) return '找不到可以把七件排成兩排的地方';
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
        await step('models', '真的手指點野餐籃、香菇、紙箱、燈籠、氣球：走到 → 泡泡是那一件的名字（燈籠會亮暗、氣球會升起）；點直立鋼琴、單簧管：走到 → 開演奏畫面，返回還是 3d', async () => {
            const bad = [];
            for (const a of list) {
                await run('__g34.screens.camp.open()');
                await standBy(a.id);
                const c = await G('g.center(' + Q(a.id) + ')');
                const s0 = await ms(a.id);
                await finger.tap(c);
                await sleep(120);
                const play = await run('import("/src/modules/grade34/itemacts.js").then(m => m.ITEM_PLAYS[' + Q(a.id) + '] || "")');
                if (play) {          // 營地樂器 S5：可以彈的不冒泡泡，直接開演奏畫面
                    await run('(() => { if (__g34.nav.current === "camp") __g34.screens.camp.game.arrive(); return true; })()');
                    if (!(await until(() => run('__g34.nav.current === ' + Q(play)), 3000))) { bad.push(a.id + ' 沒有開 ' + play + '（現在在 ' + (await run('__g34.nav.current')) + '）'); continue; }
                    await run('__g34.nav.show("camp")'); await sleep(900);
                    if ((await call('state')).renderer !== '3d') bad.push('從 ' + play + ' 回來 renderer 不是 3d');
                    continue;
                }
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
        await step('models', '佈置模式：七件跟著輕輕搖（繞底邊）、拖著跟手指飄（畫在最上面、不佔拖著的那兩格）、放進別格', async () => {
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
        await step('models', '浮著的立體擺設真的畫在最上面（像素，不只看 top 旗標）：七件各自拖著經過隊員正後面——隊員蓋在它前面的那些像素，它自己的顏色照樣畫出來（被擋住的 ≤ 3%）', async () => {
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
        await step('models', '同一幀兩件立體的都浮著：隊員站在其中一件正前面，兩件都畫在最上面（七件輪流，每件各跟隔壁那一件一起浮）、沒有東西浮著時 top 都是 false', async () => {
            await run('__g34.screens.camp.open()');
            const bad = [], rows = [];
            for (let n = 0; n < list.length; n++) {
                const a = list[n];
                const at = await G('g.cellOf(' + Q(a.id) + ')');
                // 「隔壁那一件」＝現在格子離它最近的另一件（2026-12-28 修正 5：前面幾步會把擺設搬來搬去，排在清單下一件的不一定在旁邊——
                // 1024×768 上曾經離 5 格、在畫面外，畫不出來不是因為沒浮在最上面）
                let b = null, bd = 1e9;
                for (const o of list) {
                    if (o === a) continue;
                    const oc = await G('g.cellOf(' + Q(o.id) + ')');
                    const od = oc ? Math.hypot(oc.c - at.c, oc.r - at.r) : 1e9;
                    if (od < bd) { b = o; bd = od; }
                }
                if (!b) b = list[n + 1 < list.length ? n + 1 : n - 1];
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
        await step('models', '點擊的框包住模型畫出來的每一處：七件各自只畫模型，每個畫到的像素都在框裡（1 像素以內）——含紙箱打開的蓋子最外緣；最左、最右、最上、最下的點 pick 拿得到它', async () => {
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
    /** ?nomodel：七件照舊是看板（world.models 是 null）、點得到、版面沒問題。 */
    async function noModelRound() {
        if (!(await openRound('nomodel', '?debug&nomodel', '立體擺設照舊用看板（?nomodel）'))) return;
        await step('boot', '開機：renderer 是 3d、world.models 是 null', async () => {
            const s = await call('state');
            if (s.renderer !== '3d') return 'renderer 是 ' + s.renderer;
            if (await G('g.world.models !== null')) return '?nomodel 時 world.models 不是 null';
        }, { always: true });
        if (seenRounds[seenRounds.length - 1].fail !== 0) return;
        await step('models', '七件在地上、看板畫著（不是 0）、沒有模型；screenOf → pick 拿回同一件', async () => {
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
        await fullStep(true);       // 營地小屋與種花 S0：?nomodel 擺滿 80 件的 draw call、三角形（基準）
        await playsSteps();         // 營地樂器 S5：兩件是看板、照樣點得到、開得了
    }

    /** 全部過關：地上放到 80 件，draw call 還是 ≤ 120、layout 沒問題。 */
    async function fullStep(firstOnly) {
        await step('full', '擺滿 80 件：draw call ≤ 120、layout 空' + (firstOnly ? '（' + round.name + '）' : ''), async () => {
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
        if (firstOnly) return;      // ?nomodel 那一輪只量擺滿 80 件（營地小屋與種花 S0 的基準），燈和立體擺設那兩步不走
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
        await step('full', '擺滿 80 件、七件立體擺設都在地上（三盞燈亮著）：draw call ≤ 120、layout 空', async () => {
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

    // ---------- 營地樂器 S1：試聽頁（?show=soundlab；規格 docs/specs/2026-12-29-營地樂器.md 第 4 節 S1） ----------
    async function musicRound() {
        if (!(await openRound('music', '?debug&show=soundlab', '營地樂器的試聽頁（?show=soundlab）'))) return;
        const S = expr => run('(() => { const g = __g34.screens.soundlab.game; return ' + expr + '; })()');
        const lay = async () => { const p = await S('g.layout().problems'); return p.length ? '版面：' + p.join('；') : undefined; };
        await step('music', '試聽頁開得了：nav.current 是 soundlab、探針在聽、總線一條、版面沒問題', async () => {
            const s = await run('({ cur: __g34.nav.current, listening: __g34.screens.soundlab.game.listening, buses: __g34.screens.soundlab.game.buses, sound: __g34.screens.soundlab.game.sound })');
            say('      聲音：' + s.sound.state + '、' + s.sound.sampleRate + ' Hz、baseLatency ' + s.sound.text.base + '、outputLatency ' + s.sound.text.output);
            if (s.cur !== 'soundlab') return 'nav.current 是 ' + s.cur;
            if (!s.listening) return '探針沒有在聽 pointer 事件';
            if (s.buses !== 1) return '總線有 ' + s.buses + ' 條（要 1）';
            return lay();
        });
        await step('music', 'selfTest（OfflineAudioContext）：鋼琴 A4 440、單簧管譜上 A4 392／B4 440（±1%）、十個音峰值 < 1、鋼琴放開 1.5 秒 < −60 dB、單簧管 allOff 0.2 秒 < −60 dB', async () => {
            const r = await S('g.selfTest()');
            const f = (v, n) => typeof v === 'number' ? v.toFixed(n) : String(v);
            say('      鋼琴 A4 ' + f(r.pianoA4, 2) + ' Hz｜單簧管譜上 A4 ' + f(r.clarinetWrittenA4, 2) + ' Hz、譜上 B4 ' + f(r.clarinetWrittenB4, 2) + ' Hz｜十個音峰值 ' + f(r.tenNotePeak, 3)
                + '｜鋼琴按著 ' + f(r.pianoHeldPeakDb, 1) + ' dB、放開 1.5 秒後 ' + f(r.pianoTailDb, 1) + ' dB｜單簧管吹著 ' + f(r.clarinetHeldPeakDb, 1) + ' dB、allOff 0.2 秒後 ' + f(r.clarinetTailDb, 1) + ' dB');
            if (!r.ok) return r.problems.join('；');
        });
        await step('music', '試聽的鈕和 play()：用手指點鋼琴、和弦、琶音、單簧管、連奏、斷奏，起音次數會加、音高對、放開後聲部回到 0', async () => {
            const names = await S('Object.keys(g.layout().boxes)');
            const why = [];
            for (const name of ['Piano_C4', 'Chord', 'Arpeggio', 'Clarinet_Bb4', 'Legato', 'Staccato']) {
                if (names.indexOf(name) < 0) { why.push('沒有 ' + name + ' 這顆鈕'); continue; }
                await finger.tap(await S('g.center(' + JSON.stringify(name) + ')'), 40);
                await sleep(120);
            }
            const during = await S('g.voices');
            const p1 = await S('g.play("piano", 69)'), p2 = await S('g.play("clarinet", 71)');
            if (Math.abs(p1.freq - 440) > 0.01 || p2.sounding !== 69 || Math.abs(p2.freq - 440) > 0.01) why.push('play() 回的音高不對：' + JSON.stringify([p1, p2]));
            const zero = await until(() => S('g.voices === 0'), 8000, 200);       // 琶音是一顆一顆排的：等全部響完再數
            const left = await S('g.voices');
            const info = await S('({ a: g.voiceInfo.piano.attacks, b: g.voiceInfo.clarinet.attacks, f: g.voiceInfo.clarinet.lastFreq })');
            if (!(info.a >= 15)) why.push('鋼琴起音只有 ' + info.a + ' 次（C4 1＋和弦 3＋琶音 10＋play 1＝15）');
            if (!(info.b >= 3)) why.push('單簧管起音只有 ' + info.b + ' 次');
            if (Math.abs(info.f - 440) > 0.5) why.push('單簧管最後的頻率 ' + info.f + '（譜上 B4 該是 440）');
            say('      按鈕途中聲部 ' + during + '｜起音：鋼琴 ' + info.a + ' 次、單簧管 ' + info.b + ' 次｜之後聲部 ' + left + '｜context ' + (await S('g.sound.state')));
            if (!(during >= 1)) why.push('按了鈕聲部還是 ' + during);
            if (!zero) why.push('等了 8 秒聲部還有 ' + left);
            if (why.length) return why.join('；');
        });
        await step('music', '觸控探針：假的多根 pointer 事件（現在幾根、最多幾根、pointercancel、isPrimary 清掉卡住的、歸零、畫面關掉不再聽）', async () => {
            const r = await run(`(async () => {
                const g = __g34.screens.soundlab.game, c = __g34.pixi.canvas, box = c.getBoundingClientRect();
                const at = g.padCenter();
                const fire = (type, id, i, primary) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: !!primary, bubbles: true, cancelable: true,
                    clientX: box.left + at.x - 150 + i * 60, clientY: box.top + at.y + (i % 2) * 50 }));
                const out = {};
                g.resetProbe();
                for (let i = 0; i < 5; i++) fire('pointerdown', 101 + i, i, i === 0);
                fire('pointermove', 103, 2, false);
                out.five = [g.touches, g.maxTouches];
                fire('pointerup', 105, 4, false);
                fire('pointercancel', 104, 3, false);
                out.afterUpCancel = [g.touches, g.maxTouches, g.cancels];
                fire('pointerdown', 120, 0, true);
                out.primary = [g.touches, g.stale];
                fire('pointerup', 120, 0, true);
                out.zero = g.touches;
                g.resetProbe();
                out.reset = [g.touches, g.maxTouches, g.cancels];
                __g34.nav.show('hub');
                fire('pointerdown', 130, 0, true);
                out.closed = [g.touches, g.listening];
                fire('pointerup', 130, 0, true);
                __g34.nav.show('soundlab');
                out.reopened = g.listening;
                return out;
            })()`);
            say('      ' + JSON.stringify(r));
            const why = [];
            if (r.five.join() !== '5,5') why.push('五根按下去：現在／最多 ' + r.five.join('／'));
            if (r.afterUpCancel.join() !== '3,5,1') why.push('放開一根、取消一根：現在／最多／取消 ' + r.afterUpCancel.join('／') + '（要 3／5／1）');
            if (r.primary.join() !== '1,3') why.push('新的 isPrimary 手指：現在／清掉 ' + r.primary.join('／') + '（要 1／3）');
            if (r.zero !== 0) why.push('全部放開還有 ' + r.zero);
            if (r.reset.join() !== '0,0,0') why.push('歸零之後 ' + r.reset.join('／'));
            if (r.closed.join() !== '0,false') why.push('畫面關掉還在聽：' + r.closed.join('／'));
            if (!r.reopened) why.push('再打開沒有重新聽');
            if (why.length) return why.join('；');
            return lay();
        });
        await step('music', '開關試聽頁 20 次（每次都出聲）：聲部歸零、總線斷乾淨、errors 空', async () => {
            await run(`(() => {
                for (let i = 0; i < 20; i++) {
                    __g34.nav.show('soundlab');
                    const g = __g34.screens.soundlab.game;
                    g.play('piano', 60 + (i % 12)); g.play('clarinet', 67);
                    __g34.nav.show('hub');
                }
                return true;
            })()`);
            const voices = await S('g.voices');
            const gone = await until(() => S('g.buses === 0'), 3000, 100);
            const buses = await S('g.buses');
            await run('__g34.nav.show("soundlab")');
            const back = await S('({ buses: g.buses, voices: g.voices })');
            say('      關掉之後聲部 ' + voices + '、總線 ' + buses + '｜再打開：總線 ' + back.buses + '、聲部 ' + back.voices);
            if (voices !== 0) return '關掉之後聲部還有 ' + voices;
            if (!gone) return '總線還有 ' + buses + ' 條沒斷';
            if (back.buses !== 1 || back.voices !== 0) return '再打開之後 ' + JSON.stringify(back);
        });
        await step('music', '兩種大小（1600×900、1024×768）版面都沒問題：鈕在畫面裡、不疊、不壓到探針', async () => {
            const why = [];
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
                await sleep(300);
                await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
                await rafTwice();
                const p = await S('g.layout().problems');
                if (p.length) why.push(w + '×' + h + '：' + p.join('；'));
            }
            await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
            await sleep(300);
            await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
            if (why.length) return why.join('；');
        });
        // ----- 曲子試聽（2026-12-31；screens/songtrialui.js）：這一輪網址有 ?debug，草稿也列 -----
        const T = expr => run('(() => { const s = __g34.screens.soundlab.game.songs; return ' + expr + '; })()');
        /** 不靠 buildTune，直接從譜的字數有幾個要彈的音（休止、~、換氣、小節線不算）。 */
        const songFacts = () => run(`(async () => { const { SONGS } = await import('${PATH}music/songdata.js'); const { buildTune } = await import('${PATH}music/songs.js');
            return SONGS.slice().sort((a, b) => a.order - b.order).map(s => ({ id: s.id, clarinet: !!s.clarinet, bars: s.notes.split('|').length, built: buildTune(s).notes.length,
                notes: s.notes.split(/\\s+/).filter(x => x && !/^[|,R~]/.test(x)).length })); })()`);
        await step('music', '曲子試聽：草稿模式列出五首；真的手指點「曲子試聽」開、點 ✕ 關、再開；面板的版面沒問題', async () => {
            const list = await T('s && s.list'), facts = await songFacts();
            if (!list) return 'game.songs 是 null';
            const why = [];
            if (list.map(x => x.id).join() !== facts.map(x => x.id).join() || list.length !== 5) why.push('列的是 ' + list.map(x => x.id).join('、'));
            const checked = await run(`import('${PATH}music/songdata.js').then(m => Object.keys(m.SONG_CHECKED))`);
            for (const x of list) if (x.draft !== (checked.indexOf(x.id) < 0)) why.push(x.id + ' 的草稿標記是 ' + x.draft);
            list.forEach((x, i) => { if (x.measures !== facts[i].bars) why.push(x.id + ' 寫 ' + x.measures + ' 小節（譜上 ' + facts[i].bars + '）'); });
            for (const [name, want] of [['Open', true], ['Close', false], ['Open', true]]) {
                await finger.tap(await T('s.center("' + name + '")'));
                if (!(await until(() => T('s.isOpen === ' + want), 2000, 50))) why.push('點了 ' + name + '，面板 isOpen 不是 ' + want);
            }
            why.push(...(await T('s.layout().problems')));
            if (why.length) return why.join('；');
        });
        await step('music', '曲子試聽：真的等幾秒（不快轉）：手指點第一首的播放，音一個一個起、小節往前走、合成真的有起音；點「停」就停', async () => {
            const why = [], before = await S('g.voiceInfo.piano.attacks');
            await finger.tap(await T('s.center("Play0")'));
            if (!(await until(() => T('s.playing !== ""'), 2000, 50))) return '點了播放沒在播';
            const seen = [];
            const t0 = Date.now();
            while (Date.now() - t0 < 6000) { const m = await T('s.measure'); if (seen[seen.length - 1] !== m) seen.push(m); await sleep(100); }
            const now = await T('({ n: s.notes, log: s.log, plan: s.plan, text: s.measureText, state: __g34.screens.soundlab.game.sound.state })');
            const attacks = (await S('g.voiceInfo.piano.attacks')) - before;
            say('      6 秒：起 ' + now.n + ' 個音、合成起音 ' + attacks + ' 次、小節 ' + seen.join('→') + '｜「' + now.text + '」｜context ' + now.state);
            if (!(now.n >= 5)) why.push('6 秒只起了 ' + now.n + ' 個音');
            if (!(attacks >= now.n)) why.push('合成只起音 ' + attacks + ' 次');
            if (seen.length < 3 || seen.some((m, i) => i && m !== seen[i - 1] + 1)) why.push('小節沒有一小節一小節走：' + seen.join('→'));
            const late = Math.max(...now.log.map((x, i) => Math.abs(x.ms - now.plan[i])));
            if (late > 150) why.push('有音差了 ' + Math.round(late) + ' 毫秒');
            await finger.tap(await T('s.center("Stop")'));
            if (!(await until(() => T('s.playing === ""'), 2000, 50))) why.push('點了停還在播');
            const n = await T('s.notes');
            if (!(await until(() => S('g.voices === 0'), 3000, 50))) why.push('停了 3 秒聲部還有 ' + (await S('g.voices')));
            await sleep(700);
            if ((await T('s.notes')) !== n) why.push('停了之後還在起音');
            if (why.length) return why.join('；');
        });
        await step('music', '曲子試聽：五首都從頭播到尾（快轉），起的音數＝譜上的音數＝buildTune＝合成起音；換速度每個音照比例；單簧管也播得完', async () => {
            const why = [], facts = await songFacts(), line = [];
            for (let i = 0; i < facts.length; i++) {
                const f = facts[i];
                const r = await run(`(() => { const g = __g34.screens.soundlab.game, s = g.songs, out = {}, a0 = g.voiceInfo.piano.attacks;
                    s.setTempo(100); s.setInstrument('piano'); s.play(${i}); s.advance(1e6);
                    out.id = s.selected; out.n = s.notes; out.total = s.total; out.done = s.finished; out.attacks = g.voiceInfo.piano.attacks - a0; out.base = s.plan;
                    out.speeds = [50, 60, 75, 90, 100].map(p => { const ok = s.setTempo(p); s.play(${i}); s.advance(1e6); return { p, ok, tempo: s.tempo, ms: s.log.map(x => x.ms) }; });
                    if (${f.clarinet}) { const c0 = g.voiceInfo.clarinet.attacks; s.setInstrument('clarinet'); s.play(${i}); s.advance(1e6); out.cl = { kind: s.instrument, n: s.notes, attacks: g.voiceInfo.clarinet.attacks - c0, done: s.finished }; s.setInstrument('piano'); }
                    return out; })()`);
                line.push(f.id.slice(5) + ' ' + r.n);
                if (r.id !== f.id || !r.done) why.push(f.id + '：播的是 ' + r.id + '、播完 ' + r.done);
                if (r.n !== f.notes || r.total !== f.notes || f.built !== f.notes || r.attacks !== f.notes) why.push(f.id + '：譜上 ' + f.notes + ' 個音，起了 ' + r.n + '、buildTune ' + f.built + '、合成起音 ' + r.attacks);
                for (const x of r.speeds) {
                    const off = x.ms.length === r.base.length ? Math.max(...x.ms.map((ms, k) => Math.abs(ms - r.base[k] * 100 / x.p))) : Infinity;
                    if (!x.ok || x.tempo !== x.p || off > 40) why.push(f.id + ' ' + x.p + '%：時間沒有照比例（最多差 ' + Math.round(off) + ' 毫秒）');
                }
                if (r.cl && (r.cl.kind !== 'clarinet' || !r.cl.done || r.cl.n !== f.notes || r.cl.attacks !== f.notes)) why.push(f.id + ' 單簧管：' + JSON.stringify(r.cl));
            }
            say('      音數：' + line.join('、'));
            if (why.length) return why.join('；');
        });
        await step('music', '曲子試聽：逐音比合成器真的收到的音（左邊的「播放」和右邊的「播哪一段」兩條路 × 五首 × 鋼琴和單簧管 × 五檔速度）：音高、順序、個數、力道、什麼時候起、響多久、在第幾小節', async () => {
            // 在合成器外面包一層記帳：起音記「合成器真的設了的頻率和峰值」，收音記時間。該是什麼由這裡自己從譜算，不看試聽自己的 log、plan。
            // 時鐘先停住（performance.now 固定），一次推一幀 16 毫秒，所以時間差最多就是一幀，不受這台電腦快慢影響
            const r = await run(`(async () => { const { SONGS } = await import('${PATH}music/songdata.js'); const { buildTune } = await import('${PATH}music/songs.js'); const { VOICES } = await import('${PATH}music/synth.js');
                const FRAME = 16, NEAR = FRAME + 1, QUIET = 0.05, nav = __g34.nav, real = Object.assign({}, VOICES), bad = []; let count = 0, plays = 0, clock = 0, ev = [];
                const wrap = kind => (ctx, out) => { const v = real[kind](ctx, out), on = v.noteOn, off = v.noteOff, all = v.allOff;
                    v.noteOn = function (tag) { const n = v.info.attacks; const x = on.apply(v, arguments); if (v.info.attacks > n) ev.push({ on: true, kind, tag, t: clock, hz: v.info.lastFreq, peak: v.info.peak }); return x; };
                    v.noteOff = function (tag) { ev.push({ kind, tag, t: clock }); return off.apply(v, arguments); };
                    v.allOff = function () { ev.push({ kind, tag: null, t: clock }); return all.apply(v, arguments); };
                    return v; };
                // 試聽頁打開的時候才建合成器，所以包好之後要離開再進來；做完一樣再進一次，換回沒有包的
                VOICES.piano = wrap('piano'); VOICES.clarinet = wrap('clarinet');
                nav.show('hub'); nav.show('soundlab');
                const g = __g34.screens.soundlab.game, s = g.songs;
                const songs = SONGS.slice().sort((a, b) => a.order - b.order);
                function one(i, kind, part, tempo, route) {
                    const song = songs[i], name = song.id + ' ' + kind + (part ? ' 第 ' + part + ' 段 ' : ' 整首 ') + tempo + '%（' + (route === 'play' ? '按播放' : '選段') + '）';
                    const notes = buildTune(song, { instrument: kind, part }).notes, beat = 60000 / song.bpm * 100 / tempo;
                    const want = notes.map(n => { const at = n.at[0] / n.at[1], end = at + n.beats[0] / n.beats[1]; return { sound: n.sound, measure: n.measure, on: at * beat, off: end * beat }; });
                    s.stop(); s.play(i); s.stop(); s.setInstrument(kind); s.setTempo(tempo);
                    ev = []; clock = 0;
                    const measures = [], look = () => { while (measures.length < ev.length) measures.push(s.measure); };
                    const other = kind === 'piano' ? 'clarinet' : 'piano', before = [g.voiceInfo[kind].attacks, g.voiceInfo[other].attacks];
                    const ok = route === 'play' ? s.play(i) : s.setPart(part);
                    look();
                    if (!ok || s.selected !== song.id || s.instrument !== kind || s.part !== part || s.tempo !== tempo) { bad.push(name + '：沒播對東西 ' + JSON.stringify([ok, s.selected, s.instrument, s.part, s.tempo])); return; }
                    const from = part ? song.parts[part - 1] : 1;
                    if (s.measure !== from) bad.push(name + '：開頭顯示第 ' + s.measure + ' 小節（要 ' + from + '）');
                    while (s.playing && clock < 600000) { clock += FRAME; s.advance(FRAME); look(); }
                    if (s.playing) bad.push(name + '：播不完');
                    const got = [];
                    ev.forEach((e, k) => { if (e.on) got.push({ e, k, m: measures[k] }); });
                    plays++; count += got.length;
                    if (got.length !== want.length || g.voiceInfo[kind].attacks - before[0] !== want.length) bad.push(name + '：合成器收到 ' + got.length + ' 個音（要 ' + want.length + '）');
                    if (g.voiceInfo[other].attacks !== before[1]) bad.push(name + '：另一種樂器也響了');
                    const wrong = [], ms = x => Math.round(x) + ' 毫秒';
                    want.forEach((w, k) => { const x = got[k]; if (!x) return; const no = '第 ' + (k + 1) + ' 個音', midi = 69 + 12 * Math.log2(x.e.hz / 440), next = got[k + 1];
                        if (!(Math.abs(midi - w.sound) <= 0.02)) return wrong.push(no + '收到 ' + midi.toFixed(2) + '（要 ' + w.sound + '）');
                        if (!(x.e.peak >= QUIET)) return wrong.push(no + '沒有聲音：峰值 ' + x.e.peak);
                        if (x.m !== w.measure) return wrong.push(no + '顯示第 ' + x.m + ' 小節（要 ' + w.measure + '）');
                        if (Math.abs(x.e.t - w.on) > NEAR) return wrong.push(no + '在 ' + ms(x.e.t) + '起（要 ' + ms(w.on) + '）');
                        const off = ev.slice(x.k + 1, next ? next.k : ev.length).filter(e => !e.on && e.kind === kind && (e.tag === null || e.tag === x.e.tag))[0];
                        // 單簧管緊接著下一個音時不先收：直接再起音，合成器自己斷一下，所以響到下一個音起為止
                        const joined = kind === 'clarinet' && want[k + 1] && want[k + 1].on - w.off < 0.5;
                        if (!off && !(joined && next)) return wrong.push(no + '沒有收掉');
                        const long = (off ? off.t : next.e.t) - x.e.t;
                        if (Math.abs(long - (w.off - w.on)) > NEAR) return wrong.push(no + '響了 ' + ms(long) + '（要 ' + ms(w.off - w.on) + '）');
                        if (off && joined) wrong.push(no + '後面緊接著下一個音，卻先收了一次'); });
                    if (wrong.length) bad.push(name + '：' + wrong.length + ' 個音不對，' + wrong[0]);
                }
                try {
                    s.open();
                    for (let i = 0; i < songs.length; i++) for (const kind of songs[i].clarinet ? ['piano', 'clarinet'] : ['piano']) for (const tempo of [100, 50, 60, 75, 90]) {
                        const at = performance.now();
                        performance.now = () => at;
                        try {
                            one(i, kind, 0, tempo, 'play');
                            for (let part = 0; part <= (songs[i].parts.length > 1 ? songs[i].parts.length : 0); part++) one(i, kind, part, tempo, 'part');
                            s.stop();
                        } finally { delete performance.now; }
                        await new Promise(done => setTimeout(done, 0));
                    }
                } finally {
                    s.stop();
                    Object.assign(VOICES, real);
                    nav.show('hub'); nav.show('soundlab');
                }
                s.open();
                return { bad, count, plays }; })()`);
            say('      播了 ' + r.plays + ' 次、逐音比了 ' + r.count + ' 個音');
            if (r.bad.length) return r.bad.length + ' 處：' + r.bad.slice(0, 4).join('；');
            if (!(r.count > 6900)) return '只比到 ' + r.count + ' 個音';
        });
        await step('music', '曲子試聽：開著時換一首，速度和樂器照舊；關掉再開回到 100%、鋼琴、整首', async () => {
            const why = [], look = () => T('[s.tempo, s.instrument, s.part, s.playing].join()');
            await T('(s.open(), s.setTempo(50), s.setInstrument("clarinet"), s.play(0), s.play(4), s.setPart(2))');
            const a = await look();
            if (a !== '50,clarinet,2,song-minuet') why.push('換一首之後是 ' + a);
            await finger.tap(await T('s.center("Close")'));
            await until(() => T('!s.isOpen'), 2000, 50);
            await finger.tap(await T('s.center("Open")'));
            await until(() => T('s.isOpen'), 2000, 50);
            const b = await look();
            if (b !== '100,piano,0,') why.push('關掉再開是 ' + b);
            await T('s.play(0)');
            const c = await T('({ n: s.total, plan: s.plan[1] })'), want = await run(`Promise.all([import('${PATH}music/songdata.js'), import('${PATH}music/songs.js')]).then(([d, m]) => { const x = d.SONGS.filter(s => s.id === 'song-joy')[0], t = m.buildTune(x); return { n: t.notes.length, ms: t.notes[1].at[0] / t.notes[1].at[1] * 60000 / x.bpm }; })`);
            if (c.n !== want.n || Math.abs(c.plan - want.ms) > 1) why.push('重開後播的不是原速整首：' + JSON.stringify([c, want]));
            await T('s.stop()');
            if (why.length) return why.join('；');
        });
        await step('music', '曲子試聽：關面板、切到背景、離開畫面都停得乾淨；再進來面板是關的', async () => {
            const why = [];
            const quiet = async label => {
                const n = await T('({ p: s.playing, n: s.notes })');
                if (n.p) why.push(label + '還在播 ' + n.p);
                if (!(await until(() => S('g.voices === 0'), 3000, 50))) why.push(label + '聲部還有 ' + (await S('g.voices')));
                await sleep(600);
                if ((await T('s.notes')) !== n.n) why.push(label + '還在起音');
            };
            const go = async kind => { await T('(s.open(), s.setTempo(100), s.setInstrument("' + kind + '"), s.play(0))'); await sleep(500); if (!(await T('s.playing'))) why.push('沒播起來'); };
            await go('piano');
            await finger.tap(await T('s.center("Close")'));
            await sleep(200);
            await quiet('關面板之後');
            await go('clarinet');
            await run(`(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
                document.dispatchEvent(new Event('visibilitychange')); return true; })()`);
            await quiet('切到背景之後');
            await run('(() => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); return true; })()');
            for (const kind of ['piano', 'clarinet']) {
                await go(kind);
                await run('__g34.nav.show("hub")');
                await quiet('離開畫面（' + kind + '）之後');
                await run('__g34.nav.show("soundlab")');
                if (await T('s.isOpen')) why.push('再進來面板還開著');
                if (await T('s.playing')) why.push('再進來還在播');
            }
            await T('s.setInstrument("piano")');
            if (why.length) return why.join('；');
        });
        await step('music', '曲子試聽：1600×900、1024×768 五首 × 兩種樂器 ×（整首、第 1 段），移調那兩行小字寫對，面板不疊、不超出，字都在自己的框裡、沒有小到 10 像素以下', async () => {
            const why = [], sizes = [];
            await T('s.open()');
            const says = await run(`Promise.all([import('${PATH}music/songdata.js'), import('${PATH}music/songs.js')]).then(([d, m]) => d.SONGS.slice().sort((a, b) => a.order - b.order).map(x => ({ moved: x.moved || '',
                lower: x.clarinet ? m.buildTune(x).notes[0].sound - m.buildTune(x, { instrument: 'clarinet' }).notes[0].sound : null })))`);
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
                await sleep(300);
                await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
                await rafTwice();
                let least = { px: Infinity };
                for (let k = 19; k >= 0; k--) {         // 每一首、每種樂器看兩次：只播第 1 段（小節那一行最長）、整首
                    const i = k >> 2, kind = k & 2 ? 'clarinet' : 'piano';
                    if (kind === 'clarinet' && says[i].lower === null) continue;
                    await T('(s.stop(), s.play(' + i + '), s.setInstrument("' + kind + '"), s.setPart(' + (k % 2) + '))');
                    const t = await T('({ a: s.movedText, b: s.clarinetText, i: s.instrument })');
                    if (t.i !== kind || t.a !== says[i].moved) why.push('第 ' + (i + 1) + ' 首 ' + kind + '：移調那一行是「' + t.a + '」');
                    if (kind === 'piano' ? t.b !== '' : t.b.indexOf('低 ' + says[i].lower + ' 個半音') < 0) why.push('第 ' + (i + 1) + ' 首 ' + kind + '：單簧管那一行是「' + t.b + '」');
                    await rafTwice();
                    for (const p of (await T('s.layout().problems')).concat(await S('g.layout().problems'))) why.push(w + '×' + h + ' 第 ' + (i + 1) + ' 首：' + p);
                    const r = await run(`(() => { const out = { bad: [], least: { px: Infinity } };
                        const walk = n => {
                            if (n.visible === false || n._active === false) return;
                            if (n._g && n._g.kind === 'text' && n._g.text) {
                                const t = n._g.obj.getBounds(), r = n.rect, a = n.toWorld(r.xMin, r.yMin), b = n.toWorld(r.xMax, r.yMax);
                                const px = n._g.obj.style.fontSize * Math.abs(n._g.obj.worldTransform.a);
                                if (px < out.least.px) out.least = { px, text: n._g.text };
                                const pad = px * 0.35 + 6;       // Pixi 的字框四周有 padding 和行高的空
                                if (t.x < Math.min(a.x, b.x) - pad || t.x + t.width > Math.max(a.x, b.x) + pad || t.y < Math.min(a.y, b.y) - pad || t.y + t.height > Math.max(a.y, b.y) + pad) out.bad.push(n._g.text.slice(0, 16));
                            }
                            for (const c of n.children || []) walk(c);
                        };
                        walk(__g34.screens.soundlab.children.filter(c => c.label === 'SongTrial')[0]);
                        return out; })()`);
                    if (r.bad.length) why.push(w + '×' + h + '：字跑出框 ' + r.bad.join('、'));
                    if (r.least.px < least.px) least = r.least;
                }
                sizes.push(w + '×' + h + ' 最小的字 ' + least.px.toFixed(1) + ' 像素（' + String(least.text).slice(0, 14) + '…）');
                if (least.px < 10) why.push(w + '×' + h + '：「' + least.text + '」只有 ' + least.px.toFixed(1) + ' 像素');
                if (SHOTS) { await T('(s.stop(), s.play(' + (w === 1024 ? 1 : 0) + '), s.setInstrument("clarinet"), true)'); await sleep(1500); }      // 給人看的：小的那張是字最長的西敏寺
                await shotOf('曲子試聽-' + w + 'x' + h);
                await T('s.stop()');
            }
            await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
            await sleep(300);
            await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
            await T('s.close()');
            say('      ' + sizes.join('｜'));
            if (why.length) return why.join('；');
        });
        await step('music', '「‹ 返回」回營地、離開後聲部和總線歸零、探針不再聽', async () => {
            await finger.tap(await S('g.center("Back")'));
            const ok = await until(() => run('__g34.nav.current === "camp"'), 3000, 100);
            if (!ok) return '點返回之後 nav.current 是 ' + (await run('__g34.nav.current'));
            await until(() => S('g.buses === 0'), 3000, 100);
            const s = await S('({ v: g.voices, b: g.buses, l: g.listening })');
            if (s.v || s.b || s.l) return '回營地之後 ' + JSON.stringify(s);
        }, { layout: false });
        if (!(await openRound('music', '?show=soundlab', '試聽頁：一般網址（沒有 ?debug、?draft）'))) return;
        await step('music', '一般網址：審過的曲子才列，一首都沒有就整塊不出現（沒有鈕、沒有面板），原本的版面沒問題', async () => {
            const s = await run(`(async () => { const { SONG_CHECKED } = await import('${PATH}music/songdata.js'); const sc = __g34.screens.soundlab, g = sc.game;
                return { cur: __g34.nav.current, checked: Object.keys(SONG_CHECKED), songs: g.songs && g.songs.list.map(x => x.id), names: Object.keys(g.layout().boxes), boxes: g.layout().boxes, problems: g.layout().problems,
                    nodes: sc.children.filter(c => /^SongTrial/.test(c.label)).length }; })()`);
            note('版面 ' + JSON.stringify(s.boxes));
            const why = s.problems.slice();
            if (s.cur !== 'soundlab') why.push('nav.current 是 ' + s.cur);
            if (s.checked.length) { if (!s.songs || s.songs.slice().sort().join() !== s.checked.slice().sort().join()) why.push('審過 ' + s.checked.join('、') + '，列的是 ' + s.songs); }
            else if (s.songs !== null || s.nodes || s.names.indexOf('SongTrial') >= 0) why.push('沒有審過的曲子，還是有曲子試聽：' + JSON.stringify([s.songs, s.nodes]));
            if (why.length) return why.join('；');
        });
    }

    // ---------- 營地樂器 S3：鋼琴（?show=piano；規格 docs/specs/2026-12-29-營地樂器.md 第 4 節 S3） ----------
    async function pianoRound() {
        if (!(await openRound('piano', '?debug&show=piano', '營地樂器的鋼琴（?show=piano）'))) return;
        const P = expr => run('(() => { const g = __g34.screens.piano.game; return ' + expr + '; })()');
        const lay = async () => { const p = await P('g.layout().problems'); return p.length ? '版面：' + p.join('；') : undefined; };
        const touch = (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: Math.round(p.x), y: Math.round(p.y), id: p.id === undefined ? i + 1 : p.id, radiusX: 6, radiusY: 6, force: 1 })) });
        const keyAt = midi => P('g.keyCenter(' + midi + ')');
        let realTouch = true;       // 無頭瀏覽器收不收得到 Input.dispatchTouchEvent（收不到就退回自己對畫布發 PointerEvent）
        const fire = (type, id, p, primary) => run(`(() => { const c = __g34.pixi.canvas, b = c.getBoundingClientRect();
            c.dispatchEvent(new PointerEvent(${JSON.stringify(type)}, { pointerId: ${id}, pointerType: 'touch', isPrimary: ${!!primary}, bubbles: true, cancelable: true, clientX: b.left + ${p.x}, clientY: b.top + ${p.y} })); return true; })()`);
        /** 多根手指同時按下去（points：[{ x, y }]）：真的觸控，或退回假的 PointerEvent。 */
        const fingersDown = async points => {
            if (realTouch) { await touch('touchStart', points); await sleep(60); return; }
            for (let i = 0; i < points.length; i++) await fire('pointerdown', 501 + i, points[i], i === 0);
        };
        const fingersMove = async points => {
            if (realTouch) { await touch('touchMove', points); await sleep(30); return; }
            for (let i = 0; i < points.length; i++) await fire('pointermove', 501 + i, points[i], i === 0);
        };
        const fingersUp = async n => {
            if (realTouch) { await touch('touchEnd', []); await sleep(60); return; }
            for (let i = 0; i < n; i++) await fire('pointerup', 501 + i, { x: 0, y: 0 }, i === 0);
        };
        const fingersCancel = async () => {
            if (realTouch) { await touch('touchCancel', []); await sleep(30); return; }
            await fire('pointercancel', 501, { x: 0, y: 0 }, true);
        };
        await step('piano', '鋼琴開得了：nav.current 是 piano、在聽手指、總線一條、15 個白鍵 C3～C5、白鍵下面的字、版面沒問題', async () => {
            const s = await run('({ cur: __g34.nav.current, st: __g34.screens.piano.game.state, bus: !!__g34.screens.piano.game.bus })');
            const l = await P('g.layout()');
            say('      範圍 ' + s.st.window.from + '～' + s.st.window.to + '｜白鍵寬 ' + l.whiteWidth.toFixed(1) + ' 設計單位｜字：' + s.st.labels.join(' '));
            if (s.cur !== 'piano') return 'nav.current 是 ' + s.cur;
            if (!s.st.listening) return '沒有在聽 pointer 事件';
            if (s.st.window.start !== 48 || s.st.window.end !== 72 || s.st.window.whites !== 15) return '範圍是 ' + JSON.stringify(s.st.window) + '（要 C3～C5、15 個白鍵）';
            if (s.st.labels.length !== 15 || s.st.labels[0] !== 'C3' || s.st.labels[1] !== 'D' || s.st.labels[7] !== 'C4' || s.st.labels[14] !== 'C5') return '白鍵的字：' + s.st.labels.join(' ');
            return lay();
        });
        await step('piano', '三根手指同時按（Input.dispatchTouchEvent）→ down 三個鍵、voice.info.voices＝3；點琴鍵不會觸發任何 Pixi 的點擊（琴鍵上 hitTest 是空的）', async () => {
            const pts = [await keyAt(60), await keyAt(64), await keyAt(67)];
            const taps0 = await P('g.state.pixiTaps');
            await fingersDown(pts);
            let s = await P('({ down: g.state.down.map(d => d.midi), v: g.voice.info.voices, downs: g.state.pad.downs })');
            if (s.downs === 0) {       // 收不到真的觸控：退回假的 PointerEvent 再試一次
                realTouch = false;
                say('      （無頭瀏覽器沒收到 Input.dispatchTouchEvent，改用自己發的 PointerEvent）');
                await fingersDown(pts);
                s = await P('({ down: g.state.down.map(d => d.midi), v: g.voice.info.voices, downs: g.state.pad.downs })');
            }
            await fingersUp(3);
            const after = await P('({ down: g.state.down.length, held: g.state.held.length, taps: g.state.pixiTaps })');
            const hits = await run(`(() => { const g = __g34.screens.piano.game, b = __g34.pixi.renderer.events.rootBoundary, out = [];
                for (const m of [48, 49, 60, 61, 66, 72]) { const c = g.keyCenter(m), t = b.hitTest(c.x, c.y); if (t) out.push(m + '：' + (t.label || (t.parent && t.parent.label) || '?')); }
                return out; })()`);
            say('      ' + (realTouch ? '真的觸控' : '假的 PointerEvent') + '：down ' + JSON.stringify(s.down) + '、voices ' + s.v + '｜放開後 down ' + after.down + '｜Pixi 點擊 ' + taps0 + '→' + after.taps);
            const why = [];
            if (s.down.slice().sort((a, b) => a - b).join() !== '60,64,67') why.push('down 是 ' + JSON.stringify(s.down) + '（要 60、64、67）');
            if (s.v !== 3) why.push('voices 是 ' + s.v + '（要 3）');
            if (after.down || after.held) why.push('放開之後還有 ' + JSON.stringify(after));
            if (after.taps !== taps0) why.push('按琴鍵觸發了 ' + (after.taps - taps0) + ' 次 Pixi 的點擊');
            if (hits.length) why.push('琴鍵上 Pixi 點得到東西：' + hits.join('、'));
            if (why.length) return why.join('；');
        });
        await step('piano', '一根手指滑過五個白鍵（C4→G4）→ 起音 5 次、放開 4 次；放開手指再放開一次', async () => {
            const pts = [];
            for (const m of [60, 62, 64, 65, 67]) pts.push(await keyAt(m));
            const c0 = await P('({ a: g.state.attacks, r: g.state.releases, va: g.voice.info.attacks })');
            await fingersDown([pts[0]]);
            for (let i = 1; i < pts.length; i++) {
                for (let k = 1; k <= 4; k++) await fingersMove([{ x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k / 4, y: pts[i].y }]);
            }
            const mid = await P('({ a: g.state.attacks, r: g.state.releases, va: g.voice.info.attacks, held: g.state.held, v: g.voice.info.voices })');
            await fingersUp(1);
            const end = await P('({ r: g.state.releases, held: g.state.held.length })');
            say('      起音 ' + (mid.a - c0.a) + '（合成器 ' + (mid.va - c0.va) + '）、放開 ' + (mid.r - c0.r) + '｜滑到最後按著 ' + JSON.stringify(mid.held) + '｜放開手指後放開 ' + (end.r - c0.r));
            const why = [];
            if (mid.a - c0.a !== 5 || mid.va - c0.va !== 5) why.push('起音 ' + (mid.a - c0.a) + '／合成器 ' + (mid.va - c0.va) + ' 次（要 5）');
            if (mid.r - c0.r !== 4) why.push('放開 ' + (mid.r - c0.r) + ' 次（要 4）');
            if (mid.held.join() !== '67') why.push('最後按著 ' + JSON.stringify(mid.held) + '（要 G4）');
            if (end.r - c0.r !== 5 || end.held) why.push('手指放開之後 ' + JSON.stringify(end));
            if (why.length) return why.join('；');
        });
        await step('piano', '兩根手指壓同一個鍵：只起音一次、只有一個聲部，最後一根放開才放開', async () => {
            const c = await keyAt(60);
            await until(() => P('g.voice.info.voices === 0'), 3000, 100);      // 前面幾步放開的音還在收尾（voices 連收尾的也算）
            const r = await run(`(() => { const g = __g34.screens.piano.game, a0 = g.voice.info.attacks, out = {};
                g.press('a', ${c.x}, ${c.y}); g.press('b', ${c.x + 4}, ${c.y + 4});
                out.two = { attacks: g.voice.info.attacks - a0, voices: g.voice.info.voices, held: g.state.held };
                g.release('a'); out.one = g.state.held.slice();
                g.release('b'); out.none = g.state.held.length;
                return out; })()`);
            say('      ' + JSON.stringify(r));
            if (r.two.attacks !== 1 || r.two.voices !== 1) return '兩根手指壓 C4：起音 ' + r.two.attacks + ' 次、聲部 ' + r.two.voices + '（都要 1）';
            if (r.one.join() !== '60') return '放開一根就不響了：' + JSON.stringify(r.one);
            if (r.none !== 0) return '兩根都放開還按著';
        });
        await step('piano', '按著 C4 按「八度 ▶」→ 那個音不變、沒有重新起音；之後新按的（原本 D4 的位置）高 12 個半音', async () => {
            const c4 = await keyAt(60), d4 = await keyAt(62);
            await fingersDown([c4]);
            const before = await P('({ held: g.state.held, a: g.voice.info.attacks, start: g.state.window.start })');
            await finger.tap(await P('g.buttonCenter("OctUp")'));
            await sleep(120);
            const mid = await P('({ held: g.state.held, a: g.voice.info.attacks, start: g.state.window.start, down: g.state.down.map(d => d.midi) })');
            let added = null;
            if (realTouch) { await touch('touchMove', [c4]); await touch('touchMove', [{ x: c4.x, y: c4.y, id: 1 }, { x: d4.x, y: d4.y, id: 2 }]); await sleep(60); }
            else await fire('pointerdown', 502, d4, false);
            added = await P('({ held: g.state.held, a: g.voice.info.attacks })');
            await fingersUp(2);
            if (!realTouch) await fire('pointerup', 502, d4, false);
            await run('__g34.screens.piano.game.releaseAll()');
            say('      之前 ' + JSON.stringify(before) + '｜按了八度 ▶ ' + JSON.stringify(mid) + '｜新按一根 ' + JSON.stringify(added));
            const why = [];
            if (mid.start !== 60) why.push('範圍起點是 ' + mid.start + '（要 C4）');
            if (mid.held.join() !== '60' || mid.down.join() !== '60') why.push('按著的音變了：' + JSON.stringify(mid));
            if (mid.a !== before.a) why.push('換八度時重新起音了（' + before.a + '→' + mid.a + '）');
            if (added.held.join() !== '60,74') why.push('新按的是 ' + JSON.stringify(added.held) + '（要 C4 還在、加上 D5＝74）');
            if (added.a !== before.a + 1) why.push('新按一根起音 ' + (added.a - before.a) + ' 次（要 1）');
            await run('__g34.screens.piano.game.setStart(48)');
            if (why.length) return why.join('；');
        });
        await step('piano', '點 88 鍵縮圖 → 範圍跳到最近的 C（G5→C6、E2→C2）；最高 C6～C8、最低 A0～A2', async () => {
            await finger.tap(await P('g.stripCenter(79)'));
            await sleep(120);
            const a = await P('g.state.window.start');
            await finger.tap(await P('g.stripCenter(40)'));
            await sleep(120);
            const b = await P('g.state.window.start');
            const ends = await run(`(() => { const g = __g34.screens.piano.game; g.setStart(84); const hi = g.state.window; g.setStart(21); const lo = g.state.window; g.setStart(48); return { hi: hi.from + '～' + hi.to, lo: lo.from + '～' + lo.to }; })()`);
            say('      點 G5 → ' + a + '、點 E2 → ' + b + '｜最高 ' + ends.hi + '、最低 ' + ends.lo);
            if (a !== 84) return '點縮圖上的 G5，起點是 ' + a + '（要 C6＝84）';
            if (b !== 36) return '點縮圖上的 E2，起點是 ' + b + '（要 C2＝36）';
            if (ends.hi !== 'C6～C8' || ends.lo !== 'A0～A2') return '兩頭的範圍 ' + JSON.stringify(ends);
            return lay();
        });
        await step('piano', 'pointercancel（touchCancel）→ 0.2 秒內 voices 0、down 空；window 失焦一樣；visibilitychange 變 hidden 一樣', async () => {
            const why = [];
            const pts = [await keyAt(60), await keyAt(64)];
            await fingersDown(pts);
            const held = await P('g.state.down.length');
            await fingersCancel();
            await sleep(200);
            const c = await P('({ v: g.voice.info.voices, d: g.state.down.length, h: g.state.held.length, cancels: g.state.pad.cancels })');
            if (held !== 2) why.push('取消之前按著 ' + held + ' 個（要 2）');
            if (c.v || c.d || c.h) why.push('pointercancel 之後 ' + JSON.stringify(c));
            const r = await run(`(async () => { const g = __g34.screens.piano.game, out = {};
                const at = m => g.keyCenter(m);
                g.press('x', at(60).x, at(60).y); g.press('y', at(67).x, at(67).y);
                out.beforeBlur = g.state.down.length;
                window.dispatchEvent(new Event('blur'));
                await new Promise(r => setTimeout(r, 200));
                out.blur = { v: g.voice.info.voices, d: g.state.down.length };
                g.press('x', at(62).x, at(62).y); g.press('y', at(65).x, at(65).y);
                out.beforeHidden = g.state.down.length;
                Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
                Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
                document.dispatchEvent(new Event('visibilitychange'));
                delete document.visibilityState; delete document.hidden;
                await new Promise(r => setTimeout(r, 200));
                out.hidden = { v: g.voice.info.voices, d: g.state.down.length, why: g.state.pad.lastAllOff, still: document.hidden };
                return out; })()`);
            say('      cancel ' + JSON.stringify(c) + '｜' + JSON.stringify(r));
            if (r.beforeBlur !== 2 || r.blur.v || r.blur.d) why.push('失焦：' + JSON.stringify(r.blur));
            if (r.beforeHidden !== 2 || r.hidden.v || r.hidden.d || r.hidden.why !== 'hidden') why.push('變 hidden：' + JSON.stringify(r.hidden));
            if (r.hidden.still) why.push('假的 hidden 沒有收回來');
            if (why.length) return why.join('；');
        });
        await step('piano', '最下面 4% 不接手指、琴鍵外面（八度那一列）的手指不出聲', async () => {
            const r = await run(`(() => { const g = __g34.screens.piano.game, s = __g34.screens.piano, a0 = g.state.attacks;
                const c = g.keyCenter(60), r = s.rect, bottom = s.toWorld(0, r.yMin + r.height * 0.02);
                g.press('p', c.x, bottom.y); const low = g.state.fingers.length; g.release('p');
                const up = g.buttonCenter('OctUp'); g.press('q', up.x, up.y); const btn = g.state.fingers.length; g.release('q');
                return { low, btn, attacks: g.state.attacks - a0 }; })()`);
            if (r.low || r.btn || r.attacks) return JSON.stringify(r);
        });
        await step('piano', '切音名 → 白鍵的字換成 Do Re Mi、prefs 裡是 solfege；重新整理之後還是那一種；認不得的值當預設、不寫回', async () => {
            await finger.tap(await P('g.buttonCenter("Names")'));
            await sleep(120);
            const s = await run('({ names: __g34.screens.piano.game.state.names, labels: __g34.screens.piano.game.state.labels, stored: localStorage.getItem("babyapp.g34.noteNames") })');
            await send('Page.navigate', { url: site + PATH + '?debug&show=piano' });
            await sleep(500);
            if (!(await until(() => run('!!(window.__c && __c.ready() && __g34.nav.current === "piano")').catch(() => false), 60000, 200))) return '重新整理之後一直沒好';
            if (!(await run('__c.rafRuns()'))) await run('__c.drive()');
            round.seen = 0;
            const r = await run('({ names: __g34.screens.piano.game.state.names, labels: __g34.screens.piano.game.state.labels, caption: __g34.screens.piano.game.state.names })');
            const bad = await run(`(() => { localStorage.setItem('babyapp.g34.noteNames', 'xyz'); __g34.nav.show('hub'); __g34.nav.show('piano');
                const g = __g34.screens.piano.game, out = { names: g.state.names, first: g.state.labels[0], stored: localStorage.getItem('babyapp.g34.noteNames') };
                localStorage.setItem('babyapp.g34.noteNames', 'solfege'); __g34.nav.show('hub'); __g34.nav.show('piano'); return out; })()`);
            say('      切了：' + s.names + '、' + s.labels.slice(0, 8).join(' ') + '、存的 ' + s.stored + '｜重新整理：' + r.names + '、' + r.labels[0] + '｜存 xyz：' + JSON.stringify(bad));
            const why = [];
            if (s.names !== 'solfege' || s.stored !== 'solfege') why.push('切了之後 ' + s.names + '／存的 ' + s.stored);
            if (s.labels[0] !== 'Do3' || s.labels[1] !== 'Re' || s.labels[7] !== 'Do4') why.push('字是 ' + s.labels.join(' '));
            if (r.names !== 'solfege' || r.labels[0] !== 'Do3') why.push('重新整理之後 ' + r.names + '、' + r.labels[0]);
            if (bad.names !== 'abc' || bad.first !== 'C3' || bad.stored !== 'xyz') why.push('認不得的值：' + JSON.stringify(bad));
            if (why.length) return why.join('；');
            return lay();
        });
        await step('piano', '三個鍵按著（Do Re Mi 的字、正在按那一行；截圖用）', async () => {
            const r = await run(`(() => { const g = __g34.screens.piano.game, at = m => g.keyCenter(m);
                g.press('s1', at(60).x, at(60).y); g.press('s2', at(64).x, at(64).y); g.press('s3', at(67).x, at(67).y); g.press('s4', at(70).x, at(70).y);
                return { held: g.state.held, text: g.state.pressedText }; })()`);
            await rafTwice(); await sleep(150);
            say('      ' + r.text);
            if (r.held.join() !== '60,64,67,70') return '按著 ' + JSON.stringify(r.held);
            if (r.text.indexOf('Do4') < 0 || r.text.indexOf('Si♭4') < 0) return '正在按那一行：' + r.text;
        });
        await step('piano', '說明面板打開（點「？」）：按著的先放開、版面沒問題、面板開著時琴鍵不收手指', async () => {
            await finger.tap(await P('g.buttonCenter("Help")'));
            await sleep(200);
            const r = await run(`(() => { const g = __g34.screens.piano.game, c = g.keyCenter(62); const before = g.state;
                g.press('h', c.x, c.y); const after = g.state.fingers.length; g.release('h');
                return { open: before.helpOpen, held: before.held.length, accepted: after }; })()`);
            await rafTwice();
            if (!r.open) return '「？」點了面板沒開';
            if (r.held) return '開面板之後還按著 ' + r.held + ' 個';
            if (r.accepted) return '面板開著時琴鍵還收手指';
            return lay();
        });
        await step('piano', '說明面板關掉（點 ✕）；切回 C D E', async () => {
            await finger.tap(await P('g.buttonCenter("HelpClose")'));
            await sleep(150);
            if (await P('g.state.helpOpen')) return '點 ✕ 面板沒關';
            await finger.tap(await P('g.buttonCenter("Names")'));
            await sleep(100);
            const n = await P('g.state.names');
            if (n !== 'abc') return '切回去是 ' + n;
        });
        await step('piano', '語音和音效兩個都關才靜音、畫面上出現那一行小字；開一個就沒事', async () => {
            const r = await run(`(async () => { const { AppSettings } = await import('/src/core/settings.js'); const g = __g34.screens.piano.game;
                const v0 = AppSettings.voiceEnabled, s0 = AppSettings.sfxEnabled, set = (k, val) => { if (AppSettings[k] !== val) AppSettings[k] = val; };
                set('voiceEnabled', false); set('sfxEnabled', true); const one = { muted: g.state.muted, shown: g.state.muteShown };
                set('sfxEnabled', false); const both = { muted: g.state.muted, shown: g.state.muteShown, bus: g.bus && g.bus.muted };
                set('voiceEnabled', v0); set('sfxEnabled', s0); const back = { muted: g.state.muted, shown: g.state.muteShown };
                return { one, both, back }; })()`);
            say('      ' + JSON.stringify(r));
            if (r.one.muted || r.one.shown) return '只關語音就靜音了：' + JSON.stringify(r.one);
            if (!r.both.muted || !r.both.shown || r.both.bus !== true) return '兩個都關：' + JSON.stringify(r.both);
            if (r.back.shown) return '設定回來之後小字還在';
        });
        // ----- 電腦鍵盤（測試用）：真的鍵盤事件 -----
        await step('piano', '鍵盤：沒按過鍵盤時畫面上沒有字母提示、鍵盤層在聽', async () => {
            const s = await P('({ hints: g.state.keyHints, kb: g.state.keyboard, keys: g.state.keys })');
            say('      ' + JSON.stringify(s));
            if (!s.kb.listening) return '鍵盤層沒在聽';
            if (s.kb.seen || s.hints.length) return '還沒按過鍵盤就有字母：' + JSON.stringify(s.hints);
        });
        await step('piano', '鍵盤：Z＝視窗第一個白鍵（C3）、按過之後琴鍵上有字母；放開就停', async () => {
            await until(() => P('g.voice.info.voices === 0'), 3000, 100);
            const a0 = await P('g.voice.info.attacks');
            await keyEv(true, 'KeyZ'); await sleep(60);
            const mid = await P('({ held: g.state.held, keys: g.state.keys, a: g.voice.info.attacks, f: g.voice.info.lastFreq, hints: g.state.keyHints, start: g.state.window.start })');
            await keyEv(false, 'KeyZ'); await sleep(60);
            const end = await P('({ held: g.state.held, keys: g.state.keys })');
            await rafTwice();
            say('      按著 ' + JSON.stringify(mid.held) + '、' + mid.keys + '、頻率 ' + mid.f.toFixed(2) + '｜字母 ' + mid.hints.join(' ') + '｜放開 ' + JSON.stringify(end));
            const why = [];
            if (mid.held.join() !== String(mid.start) || mid.keys.join() !== 'KeyZ') why.push('Z 按到 ' + JSON.stringify(mid.held) + '（要 ' + mid.start + '）');
            if (mid.a !== a0 + 1 || Math.abs(mid.f - 130.81) > 0.7) why.push('起音 ' + (mid.a - a0) + '、頻率 ' + mid.f);
            if (mid.hints.join(' ') !== 'Z S X D C V G B H N J M Q 2 W 3 E R 5 T 6 Y 7 U I') why.push('字母是 ' + mid.hints.join(' '));
            if (end.held.length || end.keys.length) why.push('放開之後 ' + JSON.stringify(end));
            if (why.length) return why.join('；');
            return lay();
        });
        await step('piano', '鍵盤：Z＋C＋B 三個音同時響；按住的 repeat 不會重新起音；Ctrl＋Z 不出聲', async () => {
            await until(() => P('g.voice.info.voices === 0'), 3000, 100);
            const a0 = await P('g.voice.info.attacks');
            await keysDown(['KeyZ', 'KeyC', 'KeyB']); await sleep(60);
            const three = await P('({ held: g.state.held, v: g.voice.info.voices, a: g.voice.info.attacks })');
            for (let i = 0; i < 5; i++) { await keyEv(true, 'KeyZ', { repeat: true }); await keyEv(true, 'KeyC', { repeat: true }); }
            await sleep(60);
            const rep = await P('({ held: g.state.held, a: g.voice.info.attacks, repeats: g.state.keyboard.stats.repeats })');
            await keysUp(['KeyZ', 'KeyC', 'KeyB']); await sleep(60);
            const up = await P('({ held: g.state.held, keys: g.state.keys })');
            await keyEv(true, 'KeyZ', { mod: 2 }); await sleep(40);
            const ctrl = await P('({ held: g.state.held, keys: g.state.keys })');
            await keyEv(false, 'KeyZ', { mod: 2 });
            say('      三個 ' + JSON.stringify(three) + '｜repeat 之後 ' + JSON.stringify(rep) + '｜放開 ' + JSON.stringify(up) + '｜Ctrl＋Z ' + JSON.stringify(ctrl));
            const why = [];
            if (three.held.join() !== '48,52,55' || three.v !== 3 || three.a !== a0 + 3) why.push('三個同時：' + JSON.stringify(three));
            if (rep.a !== three.a || rep.held.join() !== '48,52,55' || rep.repeats < 10) why.push('repeat：' + JSON.stringify(rep));
            if (up.held.length || up.keys.length) why.push('放開之後 ' + JSON.stringify(up));
            if (ctrl.held.length || ctrl.keys.length) why.push('Ctrl＋Z 出聲了');
            if (why.length) return why.join('；');
        });
        await step('piano', '鍵盤：Q 高一個八度（C4）；→ 換八度之後 Z 變成 C4、← 換回來', async () => {
            const r = {};
            await keyEv(true, 'KeyQ'); await sleep(40); r.q = await P('g.state.held.slice()'); await keyEv(false, 'KeyQ');
            await keyEv(true, 'ArrowRight'); await keyEv(false, 'ArrowRight'); await sleep(40);
            r.start = await P('g.state.window.start');
            await keyEv(true, 'KeyZ'); await sleep(40); r.z = await P('g.state.held.slice()'); await keyEv(false, 'KeyZ');
            r.hints = (await P('g.state.keyHints')).length;
            await keyEv(true, 'ArrowLeft'); await keyEv(false, 'ArrowLeft'); await sleep(40);
            r.back = await P('g.state.window.start');
            say('      ' + JSON.stringify(r));
            if (r.q.join() !== '60') return 'Q 按到 ' + JSON.stringify(r.q);
            if (r.start !== 60 || r.z.join() !== '60') return '換八度之後：' + JSON.stringify(r);
            if (r.back !== 48) return '← 之後起點 ' + r.back;
        });
        await step('piano', '鍵盤：A0 起點白鍵照順序（Z＝A0、X＝B0、C＝C1）、S＝A♯0、D 不出聲', async () => {
            await P('g.setStart(21)');
            const r = {};
            for (const c of ['KeyZ', 'KeyX', 'KeyC', 'KeyS', 'KeyD']) { await keyEv(true, c); await sleep(30); r[c] = await P('g.state.held.slice()'); await keyEv(false, c); await sleep(30); }
            await P('g.setStart(48)');
            say('      ' + JSON.stringify(r));
            if (r.KeyZ.join() !== '21' || r.KeyX.join() !== '23' || r.KeyC.join() !== '24' || r.KeyS.join() !== '22' || r.KeyD.length) return JSON.stringify(r);
        });
        await step('piano', '鍵盤和手指壓同一個鍵（C4）：只起音一次、一個聲部；放開其中一個還響、兩個都放開才停', async () => {
            await until(() => P('g.voice.info.voices === 0'), 3000, 100);
            const c = await keyAt(60);
            const a0 = await P('g.voice.info.attacks');
            await P(`g.press('kb1', ${c.x}, ${c.y})`);
            await keyEv(true, 'KeyQ'); await sleep(40);
            const two = await P('({ held: g.state.held, v: g.voice.info.voices, a: g.voice.info.attacks })');
            await P(`g.release('kb1')`);
            const one = await P('g.state.held.slice()');
            await keyEv(false, 'KeyQ'); await sleep(40);
            const none = await P('g.state.held.length');
            say('      ' + JSON.stringify({ two, one, none }));
            if (two.a !== a0 + 1 || two.v !== 1 || two.held.join() !== '60') return '一起壓：' + JSON.stringify(two);
            if (one.join() !== '60') return '放開手指就不響了';
            if (none) return '兩個都放開還按著';
        });
        await step('piano', '鍵盤：按著兩個鍵時 window 失焦 → 全部放開、0.2 秒內 voices 0', async () => {
            await keysDown(['KeyZ', 'KeyX']); await sleep(40);
            const before = await P('g.state.keys.length');
            await run('(window.dispatchEvent(new Event("blur")), true)');
            await sleep(200);
            const after = await P('({ keys: g.state.keys, held: g.state.held, v: g.voice.info.voices, why: g.state.keyboard.stats.lastAllOff })');
            await keysUp(['KeyZ', 'KeyX']);
            const late = await P('({ held: g.state.held, keys: g.state.keys })');
            say('      之前 ' + before + ' 個｜失焦 ' + JSON.stringify(after) + '｜晚到的放開 ' + JSON.stringify(late));
            if (before !== 2 || after.keys.length || after.held.length || after.v || after.why !== 'blur') return JSON.stringify(after);
            if (late.held.length || late.keys.length) return '晚到的放開：' + JSON.stringify(late);
        });
        await step('piano', '鍵盤：說明面板開著時按 Z 不出聲（空白鍵、字母照樣不捲頁）', async () => {
            await finger.tap(await P('g.buttonCenter("Help")'));
            await sleep(200);
            const a0 = await P('g.voice.info.attacks');
            await keyEv(true, 'KeyZ'); await sleep(40);
            const r = await P('({ open: g.state.helpOpen, held: g.state.held, keys: g.state.keys, a: g.voice.info.attacks })');
            await keyEv(false, 'KeyZ');
            await finger.tap(await P('g.buttonCenter("HelpClose")'));
            await sleep(150);
            say('      ' + JSON.stringify(r));
            if (!r.open) return '面板沒開';
            if (r.held.length || r.keys.length || r.a !== a0) return '面板開著還出聲：' + JSON.stringify(r);
            if (await P('g.state.helpOpen')) return '面板沒關';
        });
        await step('piano', '兩種大小（1600×900、1024×768）layout().problems 都是空的：鍵在畫面裡、不壓到上方列和按鈕、白鍵寬 ≥ 80 設計單位', async () => {
            const why = [];
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
                await sleep(300);
                await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
                await rafTwice();
                const l = await P('g.layout()');
                say('      ' + w + '×' + h + '：白鍵寬 ' + l.whiteWidth.toFixed(1) + ' 設計單位（板子 1 公分＝' + l.scale.toFixed(1) + '）');
                if (l.problems.length) why.push(w + '×' + h + '：' + l.problems.join('；'));
            }
            await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
            await sleep(300);
            await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
            if (why.length) return why.join('；');
        });
        await step('piano', '鍵盤：按著 Z、C、B、S 四個鍵（截圖用：字母提示、黃的鍵、正在按那一行）', async () => {
            await keysDown(['KeyZ', 'KeyC', 'KeyB', 'KeyS']); await sleep(60);
            await rafTwice(); await sleep(150);
            const r = await P('({ held: g.state.held, text: g.state.pressedText, p: g.layout().problems })');
            say('      ' + r.text);
            if (r.held.join() !== '48,49,52,55') return '按著 ' + JSON.stringify(r.held);
            if (r.p.length) return '版面：' + r.p.join('；');
        });
        await step('piano', '鍵盤：放開截圖用的四個鍵', async () => {
            await keysUp(['KeyZ', 'KeyC', 'KeyB', 'KeyS']); await sleep(60);
            const h = await P('g.state.held.length');
            if (h) return '還按著 ' + h;
        });
        await step('piano', '開關鋼琴 20 次（每次都按一個鍵）：聲部歸零、總線斷乾淨、不再聽手指', async () => {
            await run(`(() => { for (let i = 0; i < 20; i++) { __g34.nav.show('piano'); const g = __g34.screens.piano.game, c = g.keyCenter(60 + (i % 12));
                g.press('o', c.x, c.y); __g34.nav.show('hub'); } return true; })()`);
            const v = await P('({ v: g.voice.info.voices, l: g.state.listening, f: g.state.fingers.length })');
            const gone = await until(() => run('(async () => { const m = await import("/src/modules/grade34/screens/instrumentui.js"); return m.busCount() === 0; })()'), 3000, 100);
            await run('__g34.nav.show("piano")');
            if (v.v || v.l || v.f) return '關掉之後 ' + JSON.stringify(v);
            if (!gone) return '總線沒斷乾淨';
        });
        await step('piano', '「‹ 返回」回營地；離開後聲部歸零、不再聽手指', async () => {
            await finger.tap(await P('g.buttonCenter("Back")'));
            const ok = await until(() => run('__g34.nav.current === "camp"'), 3000, 100);
            if (!ok) return '點返回之後 nav.current 是 ' + (await run('__g34.nav.current'));
            const s = await P('({ v: g.voice.info.voices, l: g.state.listening })');
            if (s.v || s.l) return '回營地之後 ' + JSON.stringify(s);
        }, { layout: false });
    }

    // ---------- 音樂遊戲 M3：鋼琴曲子模式（規格 docs/specs/2026-12-31-音樂遊戲與收集獎勵.md 第 2 節、7.3；段名 song） ----------
    // 該是什麼：這裡自己從 buildTune 算。實際是什麼：從合成器收到的（外面包一層記帳）和畫面上真的畫的東西（琴鍵上亮的那一塊、落下的長條、看得到的字）看，
    // 不看曲子模式自己報的（game.songs 只拿來按鈕、等畫面）。
    // 時鐘：網頁的 performance.now 包一層，K.go(毫秒) 一次推一幀 16 毫秒（不畫圖，只叫每幀要做的事），所以時間差最多一幀，不受這台電腦快慢影響。
    async function songSize(w, h) {
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        await sleep(300);
        await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
        await rafTwice();
    }
    async function songRound() {
    const SONG_KIT = `(async () => {
        const [rt, D, S, Y, U, L] = await Promise.all(['/src/core/runtime.js', '${PATH}music/songdata.js', '${PATH}music/songs.js', '${PATH}music/synth.js', '${PATH}screens/instrumentui.js', '${PATH}music/layouts.js'].map(p => import(p)));
        const real = performance.now.bind(performance), scr = __g34.screens.piano, g = scr.game;
        let offset = 0, frozen = null;
        performance.now = () => (frozen === null ? real() + offset : frozen);
        const K = window.__sg = { SONGS: D.SONGS.slice().sort((a, b) => a.order - b.order), CHECKED: D.SONG_CHECKED, build: S.buildTune, parts: s => S.partsOf(s).length, black: L.isBlack, ev: [], buses: U.busCount };
        const makePiano = Y.VOICES.piano;
        Y.VOICES.piano = (ctx, out) => { const v = makePiano(ctx, out), on = v.noteOn, off = v.noteOff, all = v.allOff;
            v.noteOn = function (tag) { const n = v.info.attacks, x = on.apply(v, arguments); if (v.info.attacks > n) K.ev.push({ on: true, tag, t: performance.now(), hz: v.info.lastFreq, midi: Math.round((69 + 12 * Math.log2(v.info.lastFreq / 440)) * 100) / 100, peak: v.info.peak }); return x; };
            v.noteOff = function (tag) { K.ev.push({ tag, t: performance.now() }); return off.apply(v, arguments); };
            v.allOff = function () { K.ev.push({ tag: null, t: performance.now() }); return all.apply(v, arguments); };
            return v; };
        const freeze = fn => { frozen = real() + offset; try { return fn(); } finally { offset = frozen - real(); frozen = null; } };
        /** 在停住的時鐘裡做 fn；裡面用 K.go 推時間。 */
        K.still = fn => freeze(fn);
        K.go = ms => { for (let n = Math.round(ms / 16); n > 0; n--) { frozen += 16; rt.tick(0.016); } };
        K.ons = () => K.ev.filter(e => e.on);
        K.down = (midi, id) => { const c = g.keyCenter(midi); return c && g.press(id || 'k', c.x, c.y); };
        K.up = id => g.release(id || 'k');
        K.hit = midi => { K.down(midi); K.go(64); K.up(); K.go(64); };
        const shown = n => { for (; n; n = n.parent) if (n.visible === false || n._active === false || !(n.alpha > 0)) return false; return true; };
        const all = (n, out) => { out.push(n); for (const c of n.children || []) all(c, out); return out; };
        const box = n => { const b = n.getBounds(); return { x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height, cx: b.x + b.width / 2, w: b.width, h: b.height }; };
        /** 琴鍵上亮的是哪一塊：{ black, box }；沒亮是 null。 */
        K.lit = () => { const n = all(scr, []).filter(x => (x.label === 'LitWhite' || x.label === 'LitBlack') && shown(x)); return n.length === 1 ? { black: n[0].label === 'LitBlack', box: box(n[0]) } : n.length ? { many: n.length } : null; };
        /** 亮的是不是 midi 那個鍵（位置拿手指按那個鍵的地方來比）；null＝對。 */
        K.litWrong = midi => { const l = K.lit(), c = g.keyCenter(midi); if (!l || l.many) return '沒有剛好亮一個鍵'; return l.black === K.black(midi) && Math.abs(l.box.cx - c.x) < 2 && c.y > l.box.y0 && c.y < l.box.y1 ? null : '亮的不是 ' + midi; };
        K.bars = () => all(scr, []).filter(x => x.label === 'Bar' && shown(x)).map(box);
        K.texts = () => all(scr, []).filter(x => typeof x.text === 'string' && x.style && x.text && shown(x)).map(x => x.text);
        K.nodes = () => all(scr, []).filter(shown).map(x => x.label + (typeof x.text === 'string' ? '=' + x.text : '')).filter(x => !/^(Bar|LitWhite|LitBlack|LitLabel=.*)$/.test(x));
        /** 偏紅的點有幾個（真的畫出來的畫面）。 */
        K.red = () => { const r = __g34.pixi.renderer; const p = r.extract.pixels({ target: __g34.pixi.stage, frame: undefined }); let n = 0; const d = p.pixels || p; for (let i = 0; i < d.length; i += 4) if (d[i] > 170 && d[i + 1] < 110 && d[i + 2] < 120) n++; return n; };
        /** 字跑出自己的框、最小的字。 */
        K.fit = () => { const out = { bad: [], least: { px: 999 } };
            for (const n of all(scr, [])) if (n._g && n._g.kind === 'text' && n._g.text && shown(n)) { const t = n._g.obj.getBounds(), r = n.rect, a = n.toWorld(r.xMin, r.yMin), b = n.toWorld(r.xMax, r.yMax), px = n._g.obj.style.fontSize * Math.abs(n._g.obj.worldTransform.a), pad = px * 0.35 + 6;
                if (px < out.least.px) out.least = { px, text: n._g.text };
                if (t.x < Math.min(a.x, b.x) - pad || t.x + t.width > Math.max(a.x, b.x) + pad || t.y < Math.min(a.y, b.y) - pad || t.y + t.height > Math.max(a.y, b.y) + pad) out.bad.push(n._g.text.slice(0, 16)); }
            return out; };
        const s = g.songs, need = name => { if (!s.press(name)) throw new Error('按不到 ' + name); };
        K.need = need;
        /** 選這一首、開始彈（或先聽）；已經在曲子模式就先回自由彈。 */
        K.enter = (id, listen) => { if (g.state.mode === 'song') need('Free'); need('Pick'); const i = s.list.findIndex(x => x.id === id); need('Row' + i); need(listen ? 'ListenFirst' : 'Start'); };
        K.part = n => { for (let k = 0; k < 20 && s.part !== n; k++) need('Part'); if (s.part !== n) throw new Error('換不到第 ' + n + ' 段'); };
        K.tempo = v => { for (let k = 0; k < 9 && s.tempo !== v; k++) need(s.tempo < v ? 'TempoUp' : 'TempoDown'); if (s.tempo !== v) throw new Error('換不到 ' + v + '%'); };
        /** 照 buildTune 從頭彈到尾，再等面板出來。 */
        K.playAll = (id, part) => { for (const n of K.build(K.SONGS.find(x => x.id === id), { instrument: 'piano', part: part || 0 }).notes) K.hit(n.midi); K.go(1200); };
        /** 日期換成剛好 dates 這一份（{} ＝全部是草稿；只在這個網頁的記憶體裡），做完 fn 一定換回檔案裡的那一份。 */
        K.checked = async (dates, fn) => { const keep = Object.assign({}, K.CHECKED); Object.keys(K.CHECKED).forEach(k => { delete K.CHECKED[k]; }); Object.assign(K.CHECKED, dates); __g34.nav.show('hub'); __g34.nav.show('piano');
            try { return await fn(); } finally { Object.keys(K.CHECKED).forEach(k => { delete K.CHECKED[k]; }); Object.assign(K.CHECKED, keep); __g34.nav.show('hub'); __g34.nav.show('piano'); } };
        const factNode = () => all(scr, []).filter(x => x.label === 'OverFact')[0];
        /** 彈完面板上小事實那一行現在真的畫出來的字；看不到就是空的。 */
        K.factLine = () => { const n = factNode(); return n && shown(n) && n._g.obj.visible ? n._g.obj.text : ''; };
        /** 畫面上任何一個地方看得到的小事實（哪一首的都算）。 */
        K.facts = () => K.texts().filter(t => K.SONGS.some(x => x.fact && t.indexOf(x.fact) >= 0));
        /** 小事實真的畫出來的方框：有沒有超出它的框、面板，有沒有蓋到面板上別的字、鈕（容許 2 像素）。 */
        K.factFit = () => { const n = factNode(), panel = n.parent, bad = [], o = n._g.obj, T = b => ({ x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height }), t = T(o.getBounds());
            const frame = q => { const r = q.rect, a = q.toWorld(r.xMin, r.yMin), b = q.toWorld(r.xMax, r.yMax); return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) }; };
            const out = b => Math.max(b.x0 - t.x0, b.y0 - t.y0, t.x1 - b.x1, t.y1 - b.y1), hit = b => Math.min(t.x1, b.x1) - Math.max(t.x0, b.x0) > 2 && Math.min(t.y1, b.y1) - Math.max(t.y0, b.y0) > 2;
            if (!(t.x1 - t.x0 > 20 && t.y1 - t.y0 > 8)) bad.push('沒有畫出字');
            [['自己的框', n], ['面板', panel]].forEach(([name, q]) => { const by = out(frame(q)); if (by > 2) bad.push('超出' + name + ' ' + by.toFixed(1) + ' 像素'); });
            let near = 0;
            all(panel, []).forEach(x => { if (x === n || x === panel || !shown(x)) return;
                if (x._g && x._g.kind === 'text' && x._g.text) { near++; if (hit(T(x._g.obj.getBounds()))) bad.push('蓋到字「' + x._g.text + '」'); }
                if (x._listening && x.eventMode !== 'none') { near++; if (hit(frame(x))) bad.push('蓋到鈕 ' + x.label); } });
            if (near < 9) bad.push('面板上只找到 ' + near + ' 樣別的字和鈕（要 9 樣以上）');
            return { bad, px: o.style.fontSize * Math.abs(o.worldTransform.a), lines: Math.round((t.y1 - t.y0) / (o.style.lineHeight * Math.abs(o.worldTransform.d))) }; };
        K.seen = () => K.SONGS.filter(x => __g34.Save.seen(x.id)).map(x => x.id);
        /** 選曲單上那一列該寫什麼：沒有日期的後面寫（草稿）。 */
        K.title = x => x.title + (K.CHECKED[x.id] ? '' : '（草稿）');
        /** 亮著的鍵上寫的音名對不對；該是什麼從音高自己算（C＝0，每個八度 12 個），不問 App。null＝對。 */
        K.nameWrong = (midi, solfege) => { const want = (solfege ? 'Do Do♯ Re Mi♭ Mi Fa Fa♯ Sol Sol♯ La Si♭ Si' : 'C C♯ D E♭ E F F♯ G G♯ A B♭ B').split(' ')[midi % 12];
            const n = all(scr, []).filter(x => x.label === 'LitLabel' && shown(x)), c = g.keyCenter(midi); if (n.length !== 1) return '亮的鍵上有 ' + n.length + ' 個音名'; const b = box(n[0]);
            return n[0].text !== want ? '亮的鍵寫「' + n[0].text + '」（要 ' + want + '）' : Math.abs(b.cx - c.x) > 2 ? '音名不在那個鍵上' : null; };
        /** 擺設測試模式的標籤疊到什麼：琴鍵（畫出來的整塊鍵盤）、落下那一塊、點得到的、看得見的字。整個在開著的面板底下的看不到也點不到，不算。 */
        K.tagHits = () => { const t = __g34.sandbox.rect, W = innerWidth, H = innerHeight, hits = [], T = b => ({ x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height });
            const on = b => b.x1 > b.x0 && b.y1 > b.y0 && b.x0 < t.x1 && b.x1 > t.x0 && b.y0 < t.y1 && b.y1 > t.y0, nodes = all(scr, []), one = l => nodes.filter(x => x.label === l)[0];
            if (!t || !__g34.sandbox.label) return ['標籤不見了'];
            if (on(T(one('LitWhite').parent.getBounds()))) hits.push('琴鍵');
            if (shown(one('Fall')) && on(T(one('Fall').children[0].getBounds()))) hits.push('落下那一塊');
            const sheets = nodes.filter(x => x.label === 'Panel' && x.parent.parent === scr && shown(x)).map(x => ({ node: x, b: T(x.getBounds()) }));
            const under = (n, b) => sheets.some(p => { for (let q = n; q; q = q.parent) if (q === p.node.parent) return false; return b.x0 >= p.b.x0 && b.x1 <= p.b.x1 && b.y0 >= p.b.y0 && b.y1 <= p.b.y1; });
            for (const n of nodes) { if (!shown(n)) continue; const r = n.getBounds(), b = T(r);
                if (n._listening && n.eventMode !== 'none' && r.width < W * 0.9 && r.height < H * 0.9 && on(b) && !under(n, b)) hits.push('鈕 ' + n.label);
                if (n.style && typeof n.text === 'string' && n.text) { const d = r.height * 0.15, s = { x0: b.x0 + 6, y0: b.y0 + d, x1: b.x1 - 6, y1: b.y1 - d }; if (on(s) && !under(n, b)) hits.push('字 ' + n.text.slice(0, 12)); } }
            return hits; };
        K.tagAt = () => { const r = __g34.sandbox.rect; return [r.x0, r.y0, r.x1, r.y1].map(v => Math.round(v * 10) / 10).join(); };
        /** 標籤每 0.4 秒才重看一次位置：直接叫畫面的時鐘走半秒（一格最多 0.1 秒），不用真的等。 */
        K.tagTick = () => { const T = __g34.pixi.ticker, keep = T.lastTime; for (let i = 1; i <= 5; i++) T.update(keep + i * 100); T.lastTime = keep; };
        __g34.nav.show('hub'); __g34.nav.show('piano');      // 合成器要是包過的那一個
        return true; })()`;
    /** 一般網址、沒有審過的曲子時的鋼琴畫面：做曲子模式之前（2026-12-31 的那一份）量的，一個數字都不能變。 */
    const PIANO_PLAIN = {"1600x900":{"Bg":"-900,1800,2500,-900","Back":"16,67.5,208,9","Title":"240,67.5,992,9","Names":"1040,67.5,1376,9","Help":"1408,67.5,1584,9","HelpSheet（關）":"0,900,1600,0","Pressed":"16,121.5,880,76.5","MuteNote":"896,126,1584,72","OctDown":"16,211.5,184,130.5","OctUp":"1416,211.5,1584,130.5","Strip":"200,211.5,1400,130.5","Board":"16,900,1584,225","box Back":"16,9,208,67.5","box Names":"1040,9,1376,67.5","box Help":"1408,9,1584,67.5","box OctDown":"16,130.5,184,211.5","box OctUp":"1416,130.5,1584,211.5","box Strip":"200,130.5,1400,211.5","box Keys":"182.9,225,1417.1,861.4","white":82.3,"labels":"C3 D E F G A B C4 D E F G A B C5","children":12},
        "1024x768":{"Bg":"-665.1,1433.1,1689.1,-665.1","Back":"10.2,57.6,133.1,7.7","Title":"153.6,57.6,634.9,7.7","Names":"665.6,57.6,880.6,7.7","Help":"901.1,57.6,1013.8,7.7","HelpSheet（關）":"0,768,1024,0","Pressed":"10.2,103.7,563.2,65.3","MuteNote":"573.4,107.5,1013.8,61.4","OctDown":"10.2,180.5,117.8,111.4","OctUp":"906.2,180.5,1013.8,111.4","Strip":"128,180.5,896,111.4","Board":"10.2,768,1013.8,192","box Back":"10.2,7.7,133.1,57.6","box Names":"665.6,7.7,880.6,57.6","box Help":"901.1,7.7,1013.8,57.6","box OctDown":"10.2,111.4,117.8,180.5","box OctUp":"906.2,111.4,1013.8,180.5","box Strip":"128,111.4,896,180.5","box Keys":"10.2,205.6,1013.8,723","white":90.5,"labels":"C3 D E F G A B C4 D E F G A B C5","children":12}};
    const PIANO_NODES = `(() => { const s = __g34.screens.piano, r1 = v => Math.round(v * 10) / 10, out = {};
        for (const n of s.children) { if (!n.rect || !n.label) continue; const r = n.rect, a = n.toWorld(r.xMin, r.yMin), b = n.toWorld(r.xMax, r.yMax); out[n.label + (n._active === false ? '（關）' : '')] = [a.x, a.y, b.x, b.y].map(r1).join(); }
        const l = s.game.layout(); for (const k in l.boxes) { const b = l.boxes[k]; out['box ' + k] = [b.x0, b.y0, b.x1, b.y1].map(r1).join(); }
        out.white = r1(l.whiteWidth); out.labels = s.game.state.labels.join(' '); out.children = s.children.length; return out; })()`;
        if (!(await openRound('piano', '?debug&show=piano', '鋼琴曲子模式（草稿看得到）'))) return;
        await run(SONG_KIT);
        const P = expr => run('(() => { const g = __g34.screens.piano.game, s = g.songs, K = __sg; return ' + expr + '; })()');
        /** 在網頁裡一口氣做完（時鐘停住）；bad 裡有東西就是沒過。 */
        const inPage = body => run('(async () => { const g = __g34.screens.piano.game, s = g.songs, K = __sg, nav = __g34.nav, bad = [], out = {}; ' + body + '; return { bad, out }; })()');
        const verdict = r => { if (VERBOSE || Object.keys(r.out).length) say('      ' + JSON.stringify(r.out)); if (r.bad.length) return r.bad.length + ' 處：' + r.bad.slice(0, 4).join('；'); };
        const tapOn = async name => { const p = await P('g.buttonCenter(' + JSON.stringify(name) + ')'); if (!p) throw new Error('畫面上沒有 ' + name); await finger.tap(p); await sleep(120); };

        await step('song', '一打開還是自由彈、多一顆「選曲」；手指點開選曲面板：兩欄照易到難、曲名（草稿）、作曲家，點了一列才有「先聽一次」「開始彈」；✕ 關掉還是自由彈', async () => {
            const why = [], mode = await P('g.state.mode'), lay = await P('g.layout().problems');
            if (mode !== 'free') why.push('一打開是 ' + mode);
            why.push(...lay);
            await tapOn('Pick');
            const want = await P('K.SONGS.map(x => [K.title(x), x.composer])');
            const texts = await P('K.texts()');
            want.forEach(([t, c], i) => { const at = texts.indexOf(t); if (at < 0 || texts[at + 1] !== c || (i && at < texts.indexOf(want[i - 1][0]))) why.push('第 ' + (i + 1) + ' 列不是「' + t + '｜' + c + '」'); });
            if (texts.indexOf('♪') >= 0) why.push('沒彈過就有 ♪');
            if (texts.indexOf('開始彈') >= 0 || texts.indexOf('先聽一次') >= 0) why.push('還沒點一列就有兩顆鈕');
            await tapOn('Row1');
            const after = await P('K.texts()');
            if (after.indexOf('開始彈') < 0 || after.indexOf('先聽一次') < 0) why.push('點了一列沒有兩顆鈕');
            if (await P('(() => { const n = K.ev.length, c = g.keyCenter(60); g.press("z", c.x, c.y); g.release("z"); return K.ev.length > n; })()')) why.push('面板開著琴鍵還收手指');
            await tapOn('PickerClose');
            if ((await P('s.pickerOpen')) || (await P('g.state.mode')) !== 'free') why.push('✕ 關掉之後不是自由彈');
            say('      ' + want.map(x => x.join('｜')).join('、'));
            if (why.length) return why.join('；');
        });
        await step('song', '翻頁：假裝有 23 首 → 三頁、每頁 10 首；上一頁、下一頁到底就不能按', async () => verdict(await inPage(`
            const D = (await import('${PATH}music/songdata.js')).SONGS, n = D.length;
            for (let i = n; i < 23; i++) D.push(Object.assign({}, D[0], { id: 'song-fake-' + i, title: '假的 ' + i, order: 100 + i }));
            try { nav.show('hub'); nav.show('piano'); K.need('Pick');
                const names = D.map(K.title), rows = () => K.texts().filter(t => names.indexOf(t) >= 0).length;
                out.rows = [rows()]; if (s.press('Prev')) bad.push('第一頁還能往前');
                for (let k = 0; k < 2; k++) { K.need('Next'); out.rows.push(rows()); }
                if (s.press('Next')) bad.push('最後一頁還能往後');
                if (out.rows.join() !== '10,10,3') bad.push('每頁 ' + out.rows);
                if (K.texts().indexOf('3／3') < 0) bad.push('沒有寫第幾頁');
                bad.push(...g.layout().problems);
                K.need('Row2'); K.need('Start'); if (s.song !== 'song-fake-22') bad.push('第三頁第三列開的是 ' + s.song); K.need('Free');
            } finally { D.length = n; nav.show('hub'); nav.show('piano'); }`)));

        await step('song', '真的手指：選曲 → 開始彈 → 用真的觸控彈前六個音、電腦鍵盤彈第七個：合成器收到的就是 buildTune 的音、亮的鍵跟著換；←→ 不會換八度；「自由彈」回到原本的八度', async () => {
            const why = [];
            await P('g.setStart(60)');
            await tapOn('Pick'); await tapOn('Row0'); await tapOn('Start');
            const notes = await P('K.build(K.SONGS[0], { instrument: "piano" }).notes.map(n => n.midi)');
            const st = await P('({ mode: g.state.mode, start: g.state.window.start, want: K.SONGS[0].start, whites: g.state.window.whites })');
            if (st.mode !== 'song' || st.start !== st.want || st.whites !== 15) why.push(JSON.stringify(st));
            await P('(K.ev.length = 0, true)');
            const touch = (type, p) => send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: Math.round(p.x), y: Math.round(p.y), id: 1, radiusX: 6, radiusY: 6, force: 1 }] : [] });
            for (let i = 0; i < 6; i++) {
                await rafTwice();
                const w = await P('K.litWrong(' + notes[i] + ')');
                if (w) why.push('第 ' + (i + 1) + ' 個音：' + w);
                await touch('touchStart', await P('g.keyCenter(' + notes[i] + ')')); await sleep(60); await touch('touchEnd'); await sleep(120);
            }
            const code = await P('Object.keys(g.keymap.notes).filter(c => g.keymap.notes[c].midi === ' + notes[6] + ')[0]');
            await keyEv(true, 'ArrowRight'); await keyEv(false, 'ArrowRight');
            await keyEv(true, code); await sleep(60); await keyEv(false, code); await sleep(100);
            const got = await P('K.ons().map(e => e.midi)'), end = await P('({ i: s.index, start: g.state.window.start, p: g.layout().problems })');
            say('      要 ' + notes.slice(0, 7).join(' ') + '｜合成器收到 ' + got.join(' ') + '｜走到第 ' + end.i + ' 個');
            if (got.join() !== notes.slice(0, 7).join()) why.push('合成器收到 ' + got.join(' '));
            if (end.i !== 7) why.push('走到第 ' + end.i + ' 個（要 7）');
            if (end.start !== st.want) why.push('方向鍵把範圍換掉了');
            why.push(...end.p);
            await tapOn('Free');
            const free = await P('({ mode: g.state.mode, start: g.state.window.start, p: g.layout().problems, t: K.texts() })');
            if (free.mode !== 'free' || free.start !== 60 || free.p.length || free.t.indexOf('鋼琴') < 0) why.push('回自由彈之後 ' + JSON.stringify([free.mode, free.start, free.p]));
            await P('g.setStart(48)');
            if (why.length) return why.join('；');
        });
        await step('song', '五首都從頭彈到尾：每一個音，亮的鍵、落下的長條（跟鍵同一個 x、長度＝時值、黑鍵的窄一點、第一條停在線上）都照 buildTune；亮的鍵上寫對音名；彈完出現面板；草稿一首都不記', async () => verdict(await inPage(`
            let count = 0; out.unit = []; await K.checked({}, async () => {
            for (const song of K.SONGS) { K.enter(song.id); const notes = K.build(song, { instrument: 'piano' }).notes, at = n => n.at[0] / n.at[1], len = n => n.beats[0] / n.beats[1];
                K.still(() => { let line = null, unit = null, white = null;
                    if (g.layout().whiteWidth < 80) bad.push('白鍵寬 ' + g.layout().whiteWidth);
                    notes.forEach((n, i) => { K.go(i ? len(notes[i - 1]) * 60000 / song.bpm / 0.5 + 600 : 1500); const no = song.id + ' 第 ' + (i + 1) + ' 個音：'; count++;
                        const w = K.litWrong(n.midi) || K.nameWrong(n.midi); if (w) bad.push(no + w);
                        const bars = K.bars(), want = notes.filter((m, k) => k >= i && at(m) - at(n) < 4 - 1e-6);
                        if (bars.length !== want.length) bad.push(no + '落下 ' + bars.length + ' 條（要 ' + want.length + '）');
                        want.forEach((m, k) => { const b = bars[k], c = g.keyCenter(m.midi); if (!b) return;
                            if (Math.abs(b.cx - c.x) > 1.5) bad.push(no + '第 ' + (k + 1) + ' 條的 x 差 ' + (b.cx - c.x).toFixed(1));
                            if (!K.black(m.midi)) white = b.w; else if (white && b.w > white * 0.8) bad.push(no + '黑鍵的長條沒有比較窄');
                            if (line === null) line = b.y1;
                            const up = line - b.y1, beats = at(m) - at(n);
                            if (k === 0 ? Math.abs(up) > 1.5 : unit && Math.abs(up - beats * unit) > 2) bad.push(no + '第 ' + (k + 1) + ' 條離線 ' + up.toFixed(1) + '（要 ' + (beats * unit).toFixed(1) + '）');
                            if (!unit && beats > 0) unit = up / beats;
                            if (unit && beats + len(m) < 4 - 1e-6 && Math.abs(b.h + 5 - len(m) * unit) > 2) bad.push(no + '第 ' + (k + 1) + ' 條長 ' + b.h.toFixed(1) + '（時值要 ' + (len(m) * unit).toFixed(1) + '）'); });
                        const e0 = K.ons().length; K.hit(n.midi); const e = K.ons().slice(e0);
                        if (e.length !== 1 || Math.abs(e[0].midi - n.midi) > 0.02) bad.push(no + '按下去合成器收到 ' + e.map(x => x.midi)); });
                    const key = g.keyCenter(notes[0].midi); if (!(line < key.y)) bad.push('線不在琴鍵上面'); out.unit.push(Math.round(unit));
                    if (K.texts().indexOf('彈完了！') >= 0) bad.push('最後一個音當下面板就蓋上來了');
                    K.go(1200); });
                const t = K.texts(); for (const x of ['彈完了！', song.title, '再彈一次', '換一首', '回營地']) if (t.indexOf(x) < 0) bad.push(song.id + ' 彈完的面板沒有「' + x + '」');
                bad.push(...g.layout().problems);
                if (K.seen().length) bad.push(song.id + '：草稿記成彈完了 ' + K.seen());
                await new Promise(r => setTimeout(r, 0)); }
            K.need('Again'); if (s.index !== 0 || s.overOpen) bad.push('再彈一次沒有從頭');
            out.notes = count; K.need('Free'); })`)));
        await step('song', '彈錯 20 次：每次都有聲音、不往前，畫面上的東西和字一個都沒多、紅色的點沒變多；該彈的鍵輕輕亮一下就暗；再彈對照樣彈得完', async () => {
            await run('__sg.enter("song-chime")');
            await P('(s.hint === "notes" || K.need("Hint"), true)');
            const before = await run('__sg.still(() => { __sg.go(1500); return { nodes: __sg.nodes().join("|"), texts: __sg.texts(), red: __sg.red(), lit: !!__sg.lit() }; })');
            const r = await inPage(`
                const notes = K.build(K.SONGS.find(x => x.id === 'song-chime'), { instrument: 'piano' }).notes, first = notes[0].midi, others = g.keymap.notes;
                const wrong = Object.keys(others).map(c => others[c].midi).filter(m => m !== first);
                K.still(() => { for (let i = 0; i < 20; i++) { const m = wrong[i % wrong.length], n = K.ons().length; K.down(m); K.go(160);
                        const e = K.ons().slice(n); if (e.length !== 1 || Math.abs(e[0].midi - m) > 0.02) bad.push('彈錯沒有照樣出聲');
                        K.up(); K.go(16); const w = K.litWrong(first); if (w) bad.push('第 ' + (i + 1) + ' 次彈錯：' + w); if (s.index) bad.push('彈錯往前了');
                        if (i === 19) out.red = K.red();
                        K.go(32); out.flash = K.nodes();
                        K.go(1000); out.nodes = K.nodes().join('|'); if (i < 3 && K.lit()) bad.push('亮了一下沒有暗'); } })`);
            const why = r.bad.slice();
            if (before.lit) why.push('看音符那一檔，還沒彈錯就亮著');
            if (r.out.nodes !== before.nodes) { const a = before.nodes.split('|'), b = r.out.nodes.split('|'), odd = b.filter(x => a.indexOf(x) < 0).concat(a.filter(x => b.indexOf(x) < 0 && !/=[A-G]\d?$/.test(x)));
                if (odd.length || b.length > a.length) why.push('畫面上多了或少了：' + (odd.slice(0, 5).join('、') || '同樣名字的東西多了 ' + (b.length - a.length) + ' 個')); }        // 亮著的那個鍵，下緣原本的小字換成大的，所以音名可以少一個
            const more = r.out.flash.filter(x => before.nodes.split('|').indexOf(x) < 0);
            if (more.length) why.push('亮的時候多了：' + more.slice(0, 5).join('、'));
            if (r.out.red > before.red + 30) why.push('紅色的點 ' + before.red + ' → ' + r.out.red);
            await shotOf('彈錯之後');
            const end = await inPage(`K.still(() => K.playAll('song-chime')); const t = K.texts(); out.over = t.indexOf('彈完了！') >= 0; out.digits = t.filter(x => /[0-9０-９]/.test(x))`);
            say('      紅色的點 ' + before.red + '→' + r.out.red + '｜彈完之後畫面上有數字的字：' + end.out.digits.join('、'));
            if (!end.out.over) why.push('彈錯 20 次之後彈不完');
            const odd = end.out.digits.filter(x => before.texts.indexOf(x) < 0);
            if (odd.length) why.push('彈完的畫面上有數字：' + odd.join('、'));
            const rec = await P('[K.seen().join(), K.CHECKED["song-chime"] ? "song-chime" : ""]');
            if (rec[0] !== rec[1]) why.push('彈完之後記的是「' + rec[0] + '」（要「' + rec[1] + '」）');
            await run('(__g34.Save.reset(), true)');         // 審過的話剛剛記了一首，清掉：下一步要看「只先聽不記」
            await P('(K.need("Again"), K.need("Hint"), K.need("Free"), true)');
            if (why.length) return why.slice(0, 5).join('；');
        });
        await step('song', '看音符：平常不亮；6 秒沒彈對，那個鍵一直亮著（到 15 秒都亮），彈對才暗', async () => verdict(await inPage(`
            K.enter('song-minuet'); if (s.hint !== 'notes') K.need('Hint'); const m = K.build(K.SONGS.find(x => x.id === 'song-minuet'), { instrument: 'piano' }).notes[0].midi;
            K.still(() => { K.go(5800); if (K.lit()) bad.push('5.8 秒就亮了'); K.go(400); for (let t = 0; t < 9000; t += 320) { const w = K.litWrong(m); if (w) { bad.push((6.2 + t / 1000).toFixed(1) + ' 秒：' + w); break; } K.go(320); }
                K.hit(m); if (K.lit()) bad.push('彈對了還亮著'); if (s.index !== 1) bad.push('沒往前'); });
            K.need('Hint'); if (!K.still(() => { K.go(32); return K.lit(); })) bad.push('換回亮鍵沒亮'); K.need('Free')`)));
        await step('song', '滑過去不算（聲音照出）；同一個音連兩次要放開再按：按住不放、第二根手指再按、鍵盤 repeat 都不會多走一個', async () => verdict(await inPage(`
            const song = K.SONGS.find(x => { const n = K.build(x, { instrument: 'piano' }).notes; return n[0].midi === n[1].midi && !K.black(n[0].midi); }); out.song = song.id;
            K.enter(song.id); const n = K.build(song, { instrument: 'piano' }).notes, m = n[0].midi, near = g.keyCenter(m + 2) && !K.black(m + 2) ? m + 2 : m + 1;
            K.still(() => { K.go(1500); K.down(near); K.go(160); const c = g.keyCenter(m), k = K.ons().length; g.move('k', c.x, c.y); K.go(160);
                if (K.ons().length !== k + 1 || Math.abs(K.ons()[k].midi - m) > 0.02) bad.push('滑過去沒出聲'); if (s.index) bad.push('滑過去也算彈對'); K.up(); K.go(200);
                K.down(m); K.go(200); if (s.index !== 1) bad.push('按下去沒往前'); K.go(3000); g.move('k', c.x + 2, c.y); K.go(200); if (s.index !== 1) bad.push('按住不放又走了一個');
                K.down(m, 'k2'); K.go(200); K.up('k2'); K.go(200); if (s.index !== 1) bad.push('第二根手指壓同一個鍵也算');
                const code = Object.keys(g.keymap.notes).filter(x => g.keymap.notes[x].midi === m)[0]; g.key(code, true); K.go(100); g.key(code, true); K.go(100); g.key(code, false); K.go(100); if (s.index !== 1) bad.push('手指按著時鍵盤也算');
                K.up(); K.go(200); if (s.index !== 1) bad.push('放開就走了'); K.hit(m); if (s.index !== 2) bad.push('放開再按沒往前（' + s.index + '）'); });
            K.need('Free')`)));

        await step('song', '先聽一次：五首 × 五檔速度的整首、75% 的每一段，逐音比合成器收到的：音高、順序、個數、力道、什麼時候起、響多久；響的時候亮的鍵和第一條長條就是那個音；播完換小孩彈、不記', async () => {
            const r = await inPage(`let count = 0; const QUIET = 0.05, NEAR = 17;
                for (const song of K.SONGS) { K.enter(song.id);
                    const jobs = [100, 50, 60, 75, 90].map(t => [0, t]); for (let p = 1; p <= K.parts(song); p++) jobs.push([p, 75]);
                    for (const [part, tempo] of jobs) { const name = song.id + (part ? ' 第 ' + part + ' 段 ' : ' 整首 ') + tempo + '%：', notes = K.build(song, { instrument: 'piano', part }).notes, beat = 60000 / song.bpm * 100 / tempo;
                        K.part(part); K.tempo(tempo); const wrong = [];
                        K.still(() => { K.go(320); K.ev.length = 0; const t0 = performance.now(); K.need('Listen'); let seen = 0;
                            while (s.listening && performance.now() - t0 < 300000) { K.go(16); const on = K.ons(); if (on.length > seen) { seen = on.length; const n = notes[seen - 1]; if (n) { const w = K.litWrong(n.midi), b = K.bars()[0], c = g.keyCenter(n.midi); if (w) wrong.push('第 ' + seen + ' 個音 ' + w); if (!b || Math.abs(b.cx - c.x) > 1.5) wrong.push('第 ' + seen + ' 個音的長條不在鍵上面'); } } }
                            if (s.listening) wrong.push('播不完');
                            const on = K.ons(), first = on[0] ? on[0].t : 0; count += on.length;
                            if (on.length !== notes.length) wrong.push('收到 ' + on.length + ' 個音（要 ' + notes.length + '）');
                            if (!(first - t0 >= 0 && first - t0 < 2000)) wrong.push('等了 ' + Math.round(first - t0) + ' 毫秒才開始');
                            on.forEach((e, k) => { const n = notes[k]; if (!n) return; const no = '第 ' + (k + 1) + ' 個音', at = n.at[0] / n.at[1] * beat, long = n.beats[0] / n.beats[1] * beat;
                                if (Math.abs(e.midi - n.sound) > 0.02) wrong.push(no + '收到 ' + e.midi + '（要 ' + n.sound + '）');
                                if (!(e.peak >= QUIET)) wrong.push(no + '沒有聲音：峰值 ' + e.peak);
                                if (Math.abs(e.t - first - (at - notes[0].at[0] / notes[0].at[1] * beat)) > NEAR) wrong.push(no + '起的時間差 ' + Math.round(e.t - first - at));
                                const i = K.ev.indexOf(e), j = K.ev.findIndex((x, q) => q > i && !x.on && (x.tag === null || x.tag === e.tag));
                                if (j < 0) wrong.push(no + '沒有收'); else if (Math.abs(K.ev[j].t - e.t - long) > NEAR) wrong.push(no + '響了 ' + Math.round(K.ev[j].t - e.t) + ' 毫秒（要 ' + Math.round(long) + '）'); });
                            if (s.index) wrong.push('聽完走到第 ' + s.index + ' 個音'); K.go(1500); if (s.overOpen) wrong.push('聽完跳出彈完的面板'); });
                        if (wrong.length) bad.push(name + wrong.length + ' 處，' + wrong[0]);
                        await new Promise(q => setTimeout(q, 0)); } }
                K.tempo(75); K.need('Free'); out.count = count; if (K.seen().length) bad.push('只先聽也記了 ' + K.seen())`);
            if (!(r.out.count > 1300)) return '只比到 ' + r.out.count + ' 個音';
            return verdict(r);
        });
        await step('song', '先聽一次可以停：按「停」就收掉；按一個鍵也停、換小孩彈（按對的那一下就算）；真的時鐘跑 3 秒也有在播；切到背景會停；開說明會停', async () => {
            const why = [];
            await run('__sg.enter("song-joy", true)');
            await P('(K.ev.length = 0, true)');
            await sleep(3500);
            const live = await P('({ n: K.ons().length, l: s.listening })');
            if (live.n < 2 || !live.l) why.push('真的時鐘 3.5 秒：' + JSON.stringify(live));
            await shotOf('先聽一次');
            await tapOn('Listen');
            const r = await inPage(`const m = K.build(K.SONGS.find(x => x.id === 'song-joy'), { instrument: 'piano' }).notes[0].midi;
                const quiet = what => { const n = K.ons().filter(e => e.tag === 'song').length, last = K.ev.filter(e => e.tag === 'song' || e.tag === null).pop(); if (s.listening) bad.push(what + '：還在播'); if (last && last.on) bad.push(what + '：最後一個音沒收'); K.still(() => K.go(2000)); if (K.ons().filter(e => e.tag === 'song').length !== n) bad.push(what + '之後還在起音'); };
                quiet('按停');
                K.need('Listen'); K.still(() => { K.go(2500); K.down(m); }); if (s.index !== 1) bad.push('示範時按對的鍵沒算'); quiet('按鍵'); K.up();
                K.need('Listen'); K.still(() => K.go(2500)); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
                document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; delete document.hidden; quiet('切到背景')`);
            why.push(...r.bad);
            await P('(K.need("Listen"), true)'); await sleep(1200); await tapOn('Help');
            if (await P('s.listening')) why.push('開說明還在播');
            await tapOn('HelpClose'); await P('(K.need("Free"), true)');
            if (why.length) return why.join('；');
        });
        await step('song', '只彈一段：每一首每一段都彈得完、停下來、面板是「再彈這段／下一段／整首」；審過的也不記；整首（中間先聽過、換過速度、彈錯過）自己彈完才記，選曲單前面有 ♪；五檔速度彈完的面板一樣', async () => verdict(await inPage(`
            const dates = {}; K.SONGS.forEach(x => { dates[x.id] = '2026-12-31'; });
            if (K.seen().length) bad.push('一開始就記了 ' + K.seen());
            await K.checked(dates, async () => { let parts = 0;
                if (s.list.some(x => x.draft)) bad.push('有日期的還標草稿');
                for (const song of K.SONGS) { K.enter(song.id); const n = K.parts(song);
                    for (let p = 1; p <= n; p++) { if (p === 1) K.part(1); else if (s.part !== p) bad.push(song.id + ' 下一段是第 ' + s.part + ' 段'); K.still(() => K.playAll(song.id, p)); parts++; const t = K.texts();
                        for (const x of ['第 ' + p + ' 段彈完了！', '再彈這段', '下一段', '整首']) if (t.indexOf(x) < 0) bad.push(song.id + ' 第 ' + p + ' 段彈完沒有「' + x + '」');
                        if (t.indexOf('彈完了！') >= 0 || t.indexOf('回營地') >= 0) bad.push(song.id + ' 只彈一段卻是整首的面板');
                        if (p < n) K.need('PartNext'); else { if (s.press('PartNext')) bad.push('最後一段還有下一段'); K.need('Whole'); if (s.part !== 0) bad.push('按整首沒有換成整首'); } }
                    K.need('Listen'); K.still(() => { while (s.listening) K.go(16); K.go(1500); });
                    if (K.seen().length) bad.push(song.id + '：只彈了每一段、聽了一次，就記了 ' + K.seen());
                    if (s.press('Pick')) bad.push('曲子模式還看得到選曲'); K.need('Free'); }
                out.parts = parts; const overs = [];
                for (const [i, tempo] of [50, 60, 75, 90, 100].entries()) { const song = K.SONGS[i], notes = K.build(song, { instrument: 'piano' }).notes; K.enter(song.id); K.tempo(tempo);
                    K.still(() => { notes.forEach((x, k) => { if (k === notes.length - 1 && K.seen().indexOf(song.id) >= 0) bad.push('還沒彈完就記了'); if (k === 3) { K.hit(x.midi + 1); K.need('Listen'); K.go(2000); K.need('Listen'); K.need(tempo === 100 ? 'TempoDown' : 'TempoUp'); } K.hit(x.midi); }); K.go(1200); });
                    if (!__g34.Save.seen(song.id)) bad.push(song.id + '：審過的整首彈完沒有記'); if (K.seen().length !== i + 1) bad.push('記的是 ' + K.seen());
                    overs.push(K.texts().slice(-8).filter(x => x !== song.title && x !== song.fact && !/%|♪/.test(x)).join('|')); K.need('Another'); if (K.texts().filter(x => x === '♪').length !== i + 1) bad.push('選曲單的 ♪ 不是 ' + (i + 1) + ' 個'); K.need('Row' + i); K.need('Start'); K.need('Free'); }
                if (overs.some(x => x !== overs[0]) || overs[0].indexOf('彈完了！') < 0) bad.push('五檔速度的面板不一樣：' + overs.join('／'));
                K.need('Pick'); if (K.texts().some(x => x.indexOf('草稿') >= 0)) bad.push('審過的還寫草稿'); });
            out.seen = K.seen(); __g34.Save.reset(); if (K.seen().length) bad.push('清不掉')`)));
        await step('song', '速度和提示檔記在這台裝置：手指點 ＋、提示 → 存了、重新整理還在；認不得的值當 75%、亮鍵，不寫回去；到底的那一邊不能按；換速度從下一個音生效', async () => {
            const why = [], stored = () => run('[localStorage.getItem("babyapp.g34.songTempo"), localStorage.getItem("babyapp.g34.songHint")]');
            await run('(localStorage.removeItem("babyapp.g34.songTempo"), localStorage.removeItem("babyapp.g34.songHint"), __sg.enter("song-joy"), true)');
            const shown = () => P('({ t: K.texts().filter(x => /%$/.test(x)).join(), h: K.texts().filter(x => x === "亮鍵" || x === "看音符").join() })');
            const a = await shown();
            await tapOn('TempoUp'); await tapOn('Hint');
            const b = await shown(), bs = await stored();
            const r = await inPage(`K.tempo(100); if (s.press('TempoUp')) bad.push('100% 還能加'); K.tempo(50); if (s.press('TempoDown')) bad.push('50% 還能減');
                const beat = 60000 / K.SONGS[0].bpm; K.tempo(100); K.ev.length = 0; K.need('Listen'); K.still(() => { while (K.ons().length < 2) K.go(16); K.go(64); K.need('TempoDown'); K.need('TempoDown'); K.need('TempoDown'); K.need('TempoDown'); while (K.ons().length < 5) K.go(16); });
                const n = K.build(K.SONGS[0], { instrument: 'piano' }).notes, t = K.ons().map(e => e.t); [1, 1, 2, 2].forEach((x, k) => { const want = (n[k + 1].at[0] / n[k + 1].at[1] - n[k].at[0] / n[k].at[1]) * beat * x; if (Math.abs(t[k + 1] - t[k] - want) > 34) bad.push('第 ' + (k + 1) + ' 個音隔 ' + Math.round(t[k + 1] - t[k]) + '（要 ' + Math.round(want) + '）'); });
                K.need('Listen'); K.tempo(90)`);
            why.push(...r.bad);
            await send('Page.navigate', { url: site + PATH + '?debug&show=piano' });
            await sleep(500);
            if (!(await until(() => run('!!(window.__c && __c.ready() && __g34.nav.current === "piano")').catch(() => false), 60000, 200))) return '重新整理之後一直沒好';
            if (!(await run('__c.rafRuns()'))) await run('__c.drive()');
            round.seen = 0;
            await run(SONG_KIT);
            await run('__sg.enter("song-joy")');
            const c = await shown();
            await run('(__sg.need("Free"), localStorage.setItem("babyapp.g34.songTempo", "77"), localStorage.setItem("babyapp.g34.songHint", "xyz"), __g34.nav.show("hub"), __g34.nav.show("piano"), __sg.enter("song-joy"), true)');
            const d = await shown(), ds = await stored();
            await run('(__sg.need("Free"), localStorage.removeItem("babyapp.g34.songTempo"), localStorage.removeItem("babyapp.g34.songHint"), true)');
            say('      ' + JSON.stringify({ a, b, bs, c, d, ds }));
            if (a.t !== '75%' || a.h !== '亮鍵') why.push('預設 ' + JSON.stringify(a));
            if (b.t !== '90%' || b.h !== '看音符' || bs.join() !== '90,notes') why.push('換了之後 ' + JSON.stringify([b, bs]));
            if (c.t !== '90%' || c.h !== '看音符') why.push('重新整理之後 ' + JSON.stringify(c));
            if (d.t !== '75%' || d.h !== '亮鍵' || ds.join() !== '77,xyz') why.push('認不得的值 ' + JSON.stringify([d, ds]));
            if (why.length) return why.join('；');
        });
        await step('song', '兩種大小（1600×900、1024×768）：選曲面板、每一首的曲子畫面、彈到一半、彈完面板、一段的面板、靜音那一行：版面沒問題、白鍵 ≥ 80、字在框裡、沒有小到 10 像素以下', async () => {
            const why = [], sizes = [];
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await songSize(w, h);
                let least = { px: 999 };
                const look = async (what, shot) => {
                    await rafTwice();
                    const r = await P('({ p: g.layout().problems, f: K.fit(), white: g.layout().whiteWidth })');
                    if (r.f.least.px < least.px) least = r.f.least;
                    for (const p of r.p) why.push(w + '×' + h + ' ' + what + '：' + p);
                    if (r.f.bad.length) why.push(w + '×' + h + ' ' + what + '：字跑出框 ' + r.f.bad.join('、'));
                    if (r.white < 80) why.push(w + '×' + h + ' ' + what + '：白鍵 ' + r.white.toFixed(1));
                    if (shot) await shotOf('曲子-' + shot + '-' + w + 'x' + h);
                };
                await look('自由彈');
                await P('(K.need("Pick"), K.need("Row0"), true)'); await look('選曲面板', '選曲面板'); await P('(K.need("Start"), true)');
                for (const id of await P('K.SONGS.map(x => x.id)')) { await run('__sg.enter("' + id + '")'); await look(id); }
                const half = await P('(() => { K.enter("song-minuet"); K.still(() => { K.build(K.SONGS.find(x => x.id === "song-minuet"), { instrument: "piano" }).notes.slice(0, 9).forEach(n => K.hit(n.midi)); K.go(700); }); return s.index; })()');
                if (half !== 9) why.push('彈到一半走到 ' + half);
                await look('彈到一半', '彈到一半');
                await run(`import('/src/core/settings.js').then(m => { window.__sgKeep = [m.AppSettings.voiceEnabled, m.AppSettings.sfxEnabled]; m.AppSettings.voiceEnabled = false; m.AppSettings.sfxEnabled = false; return true; })`);
                if (!(await P('g.state.muteShown'))) why.push('兩個聲音都關沒有那一行小字');
                await look('靜音');
                await run(`import('/src/core/settings.js').then(m => { m.AppSettings.voiceEnabled = __sgKeep[0]; m.AppSettings.sfxEnabled = __sgKeep[1]; return true; })`);
                await run('(__sg.enter("song-minuet"), __sg.still(() => __sg.playAll("song-minuet")), true)'); await look('彈完面板', '彈完面板');
                await run('(__sg.need("Again"), __sg.part(1), __sg.still(() => __sg.playAll("song-minuet", 1)), true)'); await look('一段的面板', '一段彈完');
                await run('(__sg.need("Whole"), __sg.need("Free"), true)');
                sizes.push(w + '×' + h + ' 最小的字 ' + least.px.toFixed(1) + '（' + String(least.text).slice(0, 12) + '）');
                if (least.px < 10) why.push(w + '×' + h + '：「' + least.text + '」只有 ' + least.px.toFixed(1) + ' 像素');
            }
            await songSize(WIDTH, HEIGHT);
            say('      ' + sizes.join('｜'));
            if (why.length) return why.slice(0, 6).join('；');
        });
        await step('song', '給標籤看的框（tagHints）：琴鍵、落下那一塊，平常兩種大小和觸控直拿 768×1024（畫面轉 90°），每個框都是左 < 右、上 < 下，跟畫面上那一塊對得上', async () => {
            const why = [], lines = [];
            const look = async (at, turned) => {
                await rafTwice();
                const r = await run(`(async () => { const ui = await import('/src/core/ui.js'), scr = __g34.screens.piano, find = l => { let hit = null; (function walk(n) { if (n.label === l && !hit) hit = n; (n.children || []).forEach(walk); })(scr); return hit; };
                    const T = b => [b.x, b.y, b.x + b.width, b.y + b.height], h = scr.tagHints(), w = scr.game.state.window, at = [];
                    for (let m = w.start; m <= w.end; m++) { const c = scr.game.keyCenter(m); at.push([c.x, c.y]); }
                    return { at, turned: !!ui.env.turned, blocks: h.blocks.map(b => [b.x0, b.y0, b.x1, b.y1]), keys: T(find('LitWhite').parent.getBounds()), fall: T(find('Fall').children[0].getBounds()) }; })()`);
                lines.push(at + ' ' + r.blocks.map(b => b.map(Math.round).join(',')).join('｜'));
                if (r.turned !== turned) why.push(at + '：畫面' + (r.turned ? '轉了' : '沒有轉') + ' 90°');
                if (r.blocks.length !== 2) { why.push(at + '：有 ' + r.blocks.length + ' 個框（要 2）'); return; }
                r.blocks.forEach((b, i) => {
                    const name = i ? '落下那一塊' : '琴鍵';
                    if (!(b[0] < b[2] && b[1] < b[3])) why.push(at + ' ' + name + '：框是顛倒的 ' + b.map(Math.round));
                    // 落下那一塊跟畫出來的底板逐邊比；琴鍵那一層還畫了外框，所以看框在它裡面、每一個鍵的中心都在框裡
                    if (i && b.some((v, k) => Math.abs(v - r.fall[k]) > 2)) why.push(at + ' ' + name + '：框 ' + b.map(Math.round) + '，畫面上是 ' + r.fall.map(Math.round));
                    if (!i && (b[0] < r.keys[0] - 1 || b[1] < r.keys[1] - 1 || b[2] > r.keys[2] + 1 || b[3] > r.keys[3] + 1 || r.at.some(p => p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]))) why.push(at + ' ' + name + '：框 ' + b.map(Math.round) + ' 跟畫面上的琴鍵對不上（那一層是 ' + r.keys.map(Math.round) + '）');
                });
            };
            await inPage('K.enter("song-joy")');
            for (const [w, h] of [[1600, 900], [1024, 768]]) { await songSize(w, h); await look(w + '×' + h, false); }
            await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
            try { await songSize(768, 1024); await look('768×1024 直拿', true); }
            finally { await send('Emulation.setTouchEmulationEnabled', { enabled: false }).catch(() => null); await songSize(WIDTH, HEIGHT); await inPage('K.need("Free")'); }
            lines.forEach(x => say('      ' + x));
            if (why.length) return why.join('；');
        });
        await step('song', '亮著的鍵上的音名就是那個鍵：歡樂頌、驚愕、小步舞曲（後兩首有黑鍵）每一個音，C D E 和 Do Re Mi 兩種寫法、兩種大小', async () => {
            const why = [];
            let count = 0, black = 0;
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await songSize(w, h);
                for (const solfege of [false, true]) {
                    if (solfege) await tapOn('Names');
                    const r = await inPage(`out.n = 0; out.black = 0; for (const id of ['song-joy', 'song-surprise', 'song-minuet']) { K.enter(id); if (s.hint !== 'keys') K.need('Hint');
                        K.still(() => K.build(K.SONGS.find(x => x.id === id), { instrument: 'piano' }).notes.forEach((x, i) => { K.go(400); const e = K.litWrong(x.midi) || K.nameWrong(x.midi, ${solfege}); if (e) bad.push(id + ' 第 ' + (i + 1) + ' 個音：' + e); out.n++; if (K.black(x.midi)) out.black++; K.hit(x.midi); })); K.enter(id); K.need('Free'); }`);
                    count += r.out.n; black += r.out.black;
                    why.push(...r.bad.map(x => w + '×' + h + (solfege ? ' Do Re Mi ' : ' C D E ') + x));
                    if (solfege) await tapOn('Names');
                }
            }
            await songSize(WIDTH, HEIGHT);
            say('      看了 ' + count + ' 個（黑鍵 ' + black + ' 個）');
            if (!black) why.push('沒有看到黑鍵');
            if (why.length) return why.length + ' 處：' + why.slice(0, 4).join('；');
        });
        await step('song', '兩個聲音設定都關、整個沒有 Web Audio：一樣彈得完、先聽一次照走（長條照落、鍵照亮），沒有錯誤', async () => verdict(await inPage(`
            const { AppSettings } = await import('/src/core/settings.js'), { VoiceService } = await import('/src/core/audio.js'), v = AppSettings.voiceEnabled, f = AppSettings.sfxEnabled, id = 'song-surprise', first = K.build(K.SONGS.find(x => x.id === id), { instrument: 'piano' }).notes[0].midi;
            const go = what => { K.enter(id, true); K.still(() => { K.go(1200); const w = K.litWrong(first); if (w || !s.listening) bad.push(what + ' 先聽：' + w); let n = 0; while (s.listening && n++ < 20000) K.go(16); if (s.listening) bad.push(what + ' 播不完'); K.playAll(id); }); if (K.texts().indexOf('彈完了！') < 0) bad.push(what + '：彈不完'); K.need('Again'); K.need('Free'); };
            AppSettings.voiceEnabled = false; AppSettings.sfxEnabled = false; try { go('兩個都關'); } finally { AppSettings.voiceEnabled = v; AppSettings.sfxEnabled = f; }
            Object.defineProperty(VoiceService, 'context', { configurable: true, get: () => null });
            if (VoiceService.context) { bad.push('假裝不了沒有 Web Audio'); return { bad, out }; }
            try { nav.show('hub'); nav.show('piano'); if (g.bus && g.bus.ctx) bad.push('還是有 context'); const n = K.ev.length; go('沒有 Web Audio'); if (K.ev.length !== n) bad.push('沒有 Web Audio 還建了聲部'); } finally { window.__sgCtx && 0; delete VoiceService.context; }
            nav.show('hub'); nav.show('piano')`)));
        await step('song', '離開：示範播到一半離開，馬上不再起音、聲部 0、1 秒內總線 0；再進來是自由彈、沒有面板；開關 20 次一樣', async () => {
            const r = await inPage(`K.enter('song-joy', true); K.still(() => K.go(2500)); if (!s.listening) bad.push('沒在播'); nav.show('hub'); const n = K.ons().length, last = K.ev[K.ev.length - 1];
                if (!last || last.on) bad.push('離開的時候最後一個音沒收'); if (g.voice.info.voices) bad.push('離開之後聲部 ' + g.voice.info.voices);
                await new Promise(q => setTimeout(q, 1000)); if (K.buses() !== 0) bad.push('離開 1 秒後總線 ' + K.buses()); K.still(() => K.go(1000)); if (K.ons().length !== n) bad.push('離開之後還在起音');
                nav.show('piano'); if (g.state.mode !== 'free' || s.pickerOpen || s.overOpen) bad.push('再進來不是自由彈'); bad.push(...g.layout().problems);
                for (let i = 0; i < 20; i++) { K.enter(K.SONGS[i % 5].id, i % 2 === 0); K.still(() => { K.go(1200); K.down(60); }); nav.show('hub'); nav.show('piano'); }
                nav.show('hub'); await new Promise(q => setTimeout(q, 1000)); out.buses = K.buses(); if (out.buses || g.voice.info.voices) bad.push('20 次之後總線 ' + out.buses + '、聲部 ' + g.voice.info.voices); nav.show('piano')`);
            return verdict(r);
        });
        await step('song', '說明面板第一條換成「平常是自由彈奏。按『選曲』…」；單簧管的說明沒變', async () => {
            const t = await run(`(async () => { const m = await import('${PATH}screens/instrumentui.js'); __g34.nav.show('clarinet'); const all = (n, out) => { if (typeof n.text === 'string') out.push(n.text); (n.children || []).forEach(c => all(c, out)); return out; };
                const c = all(__g34.screens.clarinet, []).join(' '); __g34.nav.show('piano'); return { piano: all(__g34.screens.piano, []).join(' '), clarinet: c, plain: m.HELP.common[0] }; })()`);
            const line = '平常是自由彈奏。按「選曲」可以照著曲子彈，會等你彈對才往下，沒有分數、彈錯也沒關係。';
            if (t.piano.indexOf(line) < 0 || t.piano.indexOf(t.plain) >= 0) return '鋼琴的第一條不對';
            if (t.clarinet.indexOf(line) >= 0 || t.clarinet.indexOf(t.plain) < 0) return '單簧管的說明變了';
        });
        await step('song', '從營地點鋼琴進去、彈完一首、手指點「回營地」：站回那架鋼琴旁邊，總線 0', async () => {
            await run('(__g34.Save.reset(), __g34.nav.show("hub"), __g34.nav.show("camp"), true)');
            if (!(await untilG('g.items.length > 0', 5000))) return '營地沒有擺設';
            await sleep(1800);
            await G('g.tapThing("camp-piano")');
            if (!(await until(() => run('__g34.nav.current === "piano"'), 15000))) return '走不到鋼琴';
            const h1 = await G(HERO);
            await run('(__sg.enter("song-joy"), __sg.still(() => __sg.playAll("song-joy")), true)');
            await tapOn('ToCamp');
            if (!(await until(() => run('__g34.nav.current === "camp"'), 4000))) return '沒有回營地';
            await sleep(900);
            const h2 = await G(HERO), at = await G('(() => { const t = g.items.find(x => x.id === "camp-piano"); return { x: t.c + 0.5, y: t.r + 0.5 }; })()'), far = Math.hypot(h2.x - at.x, h2.y - at.y);
            say('      離鋼琴 ' + far.toFixed(2) + ' 格');
            if (far > 1.8 || Math.hypot(h1.x - h2.x, h1.y - h2.y) > 0.05) return '回來之後離鋼琴 ' + far.toFixed(1) + ' 格（進去時 ' + JSON.stringify(h1) + '，回來 ' + JSON.stringify(h2) + '）';
            if (!(await until(() => run('__sg.buses() === 0'), 2000, 50))) return '總線沒斷乾淨';
        }, { layout: false });

        // ----- 別的網址 -----
        if (!(await openRound('piano', '?draft&show=piano', '鋼琴曲子模式：?draft'))) return;
        await run(SONG_KIT);
        await step('song', '?draft：五首都列；沒有日期的寫草稿、整首彈完不記，有日期的不寫、彈完才記（先全部當草稿走一遍，再照檔案裡現在的日期走一遍）', async () => verdict(await inPage(`
            const pass = what => { __g34.Save.reset(); if (s.list.length !== K.SONGS.length || s.list.some(x => x.draft !== !K.CHECKED[x.id])) bad.push(what + '列的是 ' + JSON.stringify(s.list));
            for (const song of K.SONGS) { K.enter(song.id); K.still(() => K.playAll(song.id)); if (K.texts().indexOf('彈完了！') < 0) bad.push(song.id + ' 彈不完'); if (__g34.Save.seen(song.id) !== !!K.CHECKED[song.id]) bad.push(what + song.id + (K.CHECKED[song.id] ? '：審過的沒記' : '：沒審過的記了')); K.need('Again'); K.need('Free'); }
                return K.seen(); };
            out.none = await K.checked({}, async () => pass('全部當草稿：')); out.real = pass('照檔案：')`)));
        await step('song', '小事實，只靠 ?draft 看得到的曲子：每一首各拿掉自己的日期（別首都有），整首彈完那一行是空的；日期放回去再彈完就有', async () => verdict(await inPage(`
            const dates = {}; K.SONGS.forEach(x => { dates[x.id] = '2026-12-31'; }); out.lines = 0;
            for (const song of K.SONGS) for (const has of [false, true]) { const d = Object.assign({}, dates); if (!has) delete d[song.id];
                await K.checked(d, async () => { K.enter(song.id); K.still(() => K.playAll(song.id)); const no = song.id + (has ? '（有日期）：' : '（沒有日期）：'); out.lines++;
                    if (K.texts().indexOf('彈完了！') < 0) bad.push(no + '彈不完');
                    if (has ? !song.fact || K.factLine() !== song.fact : K.factLine() !== '' || K.facts().length) bad.push(no + '那一行是「' + K.factLine() + '」'); K.need('Again'); K.need('Free'); }); }
            __g34.Save.reset()`)));
        // 一般網址走兩頁：一首都沒審過、有審過的。檔案裡現在是哪一種就直接開，另一種把 songdata.js 的日期用 Fetch 換掉再開（硬碟上的檔不動），
        // 所以不管日期填了幾首，兩頁都真的走得到，而且都是「一開機就是那樣」。
        const songSrc = await (await fetch(site + PATH + 'music/songdata.js')).text(), DATES = /export const SONG_CHECKED = \{[^}]*\};/;
        const realDates = (await import('data:text/javascript;base64,' + Buffer.from(songSrc, 'utf8').toString('base64'))).SONG_CHECKED;
        const openPlain = async (dates, label) => {
            if (!dates) return openRound('piano', '?show=piano', label + '，檔案裡就是這樣');
            if (!DATES.test(songSrc)) throw new Error('songdata.js 裡找不到 SONG_CHECKED 那一行');
            fetchSwap = { tail: '/music/songdata.js', body: songSrc.replace(DATES, 'export const SONG_CHECKED = ' + JSON.stringify(dates) + ';'), hits: 0 };
            await send('Network.setCacheDisabled', { cacheDisabled: true });
            await send('Fetch.enable', { patterns: [{ urlPattern: '*songdata.js*' }] });
            try {
                const ok = await openRound('piano', '?show=piano', label + '，日期是開頁時換掉的');
                if (ok && !fetchSwap.hits) throw new Error('沒有換到 songdata.js');
                return ok;
            } finally {
                fetchSwap = null;
                await send('Fetch.disable').catch(() => null);
                await send('Network.setCacheDisabled', { cacheDisabled: false }).catch(() => null);
            }
        };
        if (!(await openPlain(Object.keys(realDates).length ? {} : null, '鋼琴：一般網址（沒有審過的曲子）'))) return;
        await step('song', '一般網址、沒有審過的曲子：沒有「選曲」、沒有曲子的東西、說明是原本那一句；1600×900、1024×768 的版面跟做曲子模式之前逐個數字一樣', async () => {
            const why = [];
            await run(SONG_KIT);
            if (await P('Object.keys(K.CHECKED).length')) return '這一頁不該有審過的曲子';
            const s = await P('({ list: s.list, pick: g.buttonCenter("Pick"), t: K.texts(), help: (() => { const all = (n, o) => { if (typeof n.text === "string") o.push(n.text); (n.children || []).forEach(c => all(c, o)); return o; }; return all(__g34.screens.piano, []).join(" "); })() })');
            if (s.list.length) why.push('列了 ' + JSON.stringify(s.list));
            if (s.pick || s.t.indexOf('選曲') >= 0 || s.help.indexOf('選曲') >= 0) why.push('有「選曲」');
            if (s.help.indexOf('這是自由彈奏，沒有分數，也不用照著彈。') < 0) why.push('說明第一條變了');
            const got = {};
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await songSize(w, h);
                const now = got[w + 'x' + h] = await run(PIANO_NODES), want = PIANO_PLAIN[w + 'x' + h] || {};
                for (const k of new Set(Object.keys(now).concat(Object.keys(want)))) if (now[k] !== want[k]) why.push(w + '×' + h + ' ' + k + '：' + now[k] + '（原本 ' + want[k] + '）');
                await shotOf('一般網址-' + w + 'x' + h);
            }
            await songSize(WIDTH, HEIGHT);
            note('PIANO_PLAIN ' + JSON.stringify(got));
            say('      比了 ' + Object.keys(got['1600x900']).length + ' 樣 × 兩種大小');
            if (why.length) return why.slice(0, 6).join('；');
        });
        await step('song', '一般網址、只有一首審過（日期只在網頁的記憶體裡）：只列那一首、不寫草稿、整首彈完就記；日期拿掉又整個不見', async () => verdict(await inPage(`
            const id = 'song-twinkle'; await K.checked({ [id]: '2026-12-31' }, async () => { if (s.list.map(x => x.id).join() !== id) bad.push('列的是 ' + JSON.stringify(s.list)); K.need('Pick'); const t = K.texts(); if (t.some(x => x.indexOf('草稿') >= 0)) bad.push('寫了草稿');
                K.SONGS.filter(x => x.id !== id).forEach(x => { if (t.some(y => y.indexOf(x.title) >= 0)) bad.push('看得到沒審過的 ' + x.title); });
                K.enter(id); K.still(() => K.playAll(id)); if (K.seen().join() !== id) bad.push('彈完記的是 ' + K.seen()); });
            if (s.list.length || g.buttonCenter('Pick')) bad.push('日期拿掉之後還有選曲'); __g34.Save.reset()`)));
        if (!(await openPlain(Object.keys(realDates).length ? null : { 'song-joy': '2026-12-31', 'song-minuet': '2026-12-31' }, '鋼琴：一般網址（有審過的曲子）'))) return;
        await step('song', '一般網址、有審過的曲子：多一顆「選曲」、標題讓出右邊，其他每一樣的位置跟做曲子模式之前逐個數字一樣（1600×900、1024×768）', async () => {
            const why = [], MORE = ['Pick', 'Free（關）', 'SongTools（關）', 'SongPicker（關）', 'SongOver（關）', 'box Pick'];
            await run(SONG_KIT);
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await songSize(w, h);
                const now = await run(PIANO_NODES), want = PIANO_PLAIN[w + 'x' + h], at = w + '×' + h + ' ';
                for (const k of MORE) if (!(k in now)) why.push(at + '沒有 ' + k);
                for (const k of new Set(Object.keys(now).concat(Object.keys(want)))) if (MORE.indexOf(k) < 0 && k !== 'Title' && k !== 'children' && now[k] !== want[k]) why.push(at + k + '：' + now[k] + '（原本 ' + want[k] + '）');
                // 標題：左邊、上下一樣，右邊縮到「選曲」左邊（只有這個數字和多出來的東西不一樣）
                const a = now.Title.split(',').map(Number), b = want.Title.split(',').map(Number), pick = Number((now.Pick || '').split(',')[0]);
                if (a[0] !== b[0] || a[1] !== b[1] || a[3] !== b[3] || !(a[2] <= pick) || !(a[2] > a[0])) why.push(at + '標題 ' + now.Title + '（原本 ' + want.Title + '，選曲從 ' + pick + ' 開始）');
                if (now.children !== want.children + MORE.length - 1) why.push(at + '畫面底下有 ' + now.children + ' 樣（原本 ' + want.children + '，多的只能是 ' + (MORE.length - 1) + ' 樣）');
                why.push(...(await P('g.layout().problems')));
            }
            await songSize(WIDTH, HEIGHT);
            if (why.length) return why.slice(0, 6).join('；');
        });
        await step('song', '一般網址、有審過的曲子：只列審過的、不寫草稿、看不到沒審過的；審過的每一首：只先聽、只彈一段都不記，整首彈完才記', async () => verdict(await inPage(`
            const ok = K.SONGS.filter(x => K.CHECKED[x.id]); out.checked = ok.map(x => x.id); if (!ok.length) bad.push('這一頁該有審過的曲子');
            if (s.list.map(x => x.id).join() !== out.checked.join()) bad.push('列的是 ' + JSON.stringify(s.list));
            K.need('Pick'); const t = K.texts(); if (t.some(x => x.indexOf('草稿') >= 0)) bad.push('寫了草稿'); ok.forEach(x => { if (t.indexOf(x.title) < 0) bad.push('看不到 ' + x.title); });
            K.SONGS.filter(x => !K.CHECKED[x.id]).forEach(x => { if (t.some(y => y.indexOf(x.title) >= 0)) bad.push('看得到沒審過的 ' + x.title); });
            ok.forEach((x, i) => { K.enter(x.id, true); K.still(() => { while (s.listening) K.go(16); }); K.part(1); K.still(() => K.playAll(x.id, 1)); if (K.seen().length !== i) bad.push(x.id + '：只先聽、只彈一段就記了');
                K.need('Whole'); K.still(() => K.playAll(x.id)); if (K.seen().length !== i + 1 || !__g34.Save.seen(x.id)) bad.push(x.id + '：整首彈完記的是 ' + K.seen()); K.need('Again'); K.need('Free'); });
            __g34.Save.reset()`)));
        await step('song', '小事實，一般網址、審過的每一首：每一段彈完那一行是空的；整首自己彈完就是那一首的 fact，一字不差、只出現一次；接著先聽一次聽完，哪裡都沒有', async () => verdict(await inPage(`
            const dates = {}; K.SONGS.forEach(x => { dates[x.id] = '2026-12-31'; }); out.seen = 0; out.parts = 0;
            await K.checked(dates, async () => { for (const song of K.SONGS) { const no = song.id + '：', n = K.parts(song); K.enter(song.id); K.part(1);
                if (typeof song.fact !== 'string' || !song.fact) bad.push(no + '資料裡沒有 fact');
                for (let p = 1; p <= n; p++) { K.still(() => K.playAll(song.id, p)); out.parts++; if (K.texts().indexOf('第 ' + p + ' 段彈完了！') < 0) bad.push(no + '第 ' + p + ' 段彈不完');
                    if (K.factLine() !== '' || K.facts().length) bad.push(no + '只彈第 ' + p + ' 段，那一行是「' + K.factLine() + '」'); K.need(p < n ? 'PartNext' : 'Whole'); }
                K.still(() => K.playAll(song.id)); if (K.texts().indexOf('彈完了！') < 0) bad.push(no + '整首彈不完');
                if (K.factLine() !== song.fact) bad.push(no + '那一行是「' + K.factLine() + '」（要「' + song.fact + '」）'); else out.seen++;
                if (K.facts().length !== 1) bad.push(no + '畫面上有 ' + K.facts().length + ' 句小事實');
                K.enter(song.id, true); if (!s.listening) bad.push(no + '沒在播'); K.still(() => { let k = 0; while (s.listening && k++ < 20000) K.go(16); K.go(1500); });
                if (s.listening) bad.push(no + '播不完'); if (s.overOpen || K.factLine() !== '' || K.facts().length) bad.push(no + '只先聽一次，出現「' + (K.factLine() || K.facts().join()) + '」');
                K.need('Free'); await new Promise(r => setTimeout(r, 0)); } });
            __g34.Save.reset()`)));
        await step('song', '小事實放得下：五首 × 1600×900、1024×768 的彈完面板，真的畫出來的字不超出自己的框和面板、不蓋到別的字和鈕、不小於 10 像素', async () => {
            const why = [], lines = [];
            // 日期五首都有，拿著不放（中間要換大小、拍照），最後一定換回去
            await run(`(() => { const d = {}; __sg.SONGS.forEach(x => { d[x.id] = '2026-12-31'; }); window.__sgWait = __sg.checked(d, () => new Promise(r => { window.__sgDone = r; })); return true; })()`);
            try {
                for (const [w, h] of [[1600, 900], [1024, 768]]) {
                    await songSize(w, h);
                    for (const id of await P('K.SONGS.map(x => x.id)')) {
                        await run('(__sg.enter("' + id + '"), __sg.still(() => __sg.playAll("' + id + '")), true)');
                        await rafTwice();
                        const r = await P('({ f: K.factFit(), p: g.layout().problems, line: K.factLine(), want: K.SONGS.find(x => x.id === "' + id + '").fact })'), at = w + '×' + h + ' ' + id + '：';
                        lines.push(at + r.f.px.toFixed(1) + ' 像素 ' + r.f.lines + ' 行');
                        if (!r.want || r.line !== r.want) why.push(at + '那一行是「' + r.line + '」');
                        why.push(...r.f.bad.concat(r.p).map(x => at + x));
                        if (!(r.f.px >= 10)) why.push(at + '字只有 ' + r.f.px.toFixed(1) + ' 像素');
                        await shotOf('小事實-' + id + '-' + w + 'x' + h);
                        await P('(K.need("Again"), K.need("Free"), true)');
                    }
                }
            } finally {
                await run('(__sgDone(), __sgWait.then(() => { __g34.Save.reset(); return true; }))');
                await songSize(WIDTH, HEIGHT);
            }
            say('      ' + lines.join('｜'));
            if (why.length) return why.length + ' 處：' + why.slice(0, 6).join('；');
        });
        if (!(await openRound('piano', '?debug&sandbox&show=piano', '鋼琴曲子模式：?sandbox'))) return;
        await run(SONG_KIT);
        await step('song', '?sandbox：整首彈完、換速度，localStorage 一個字都沒變', async () => verdict(await inPage(`
            const id = 'song-joy', dump = () => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])), before = dump();
            await K.checked({ [id]: '2026-12-31' }, async () => { K.enter(id); K.tempo(90); K.need('Hint'); K.still(() => K.playAll(id)); if (!__g34.Save.seen(id)) bad.push('sandbox 裡沒有記'); });
            if (dump() !== before) bad.push('localStorage 變了')`)));
        // 標籤放在 song 段：這裡才有推時鐘、照譜彈的工具；sandbox 輪只看每個畫面剛打開的樣子
        await step('song', '?sandbox 的標籤：自由彈、選曲面板、曲子開頭、彈到一半、先聽中、彈完面板、換一首、一段彈完，都不壓到琴鍵、落下那一塊、鈕、字；靜音那一行出現時也是，只有彈到一半和彈完面板真的沒有空位、可以壓到字（1600×900、1024×768）', async () => {
            const why = [], lines = [];
            const minuet = 'K.enter("song-minuet")', half = 'K.still(() => { K.build(K.SONGS.find(x => x.id === "song-minuet"), { instrument: "piano" }).notes.slice(0, 9).forEach(n => K.hit(n.midi)); K.go(700); })';
            const muted = on => run(`import('/src/core/settings.js').then(m => { m.AppSettings.voiceEnabled = ${!on}; m.AppSettings.sfxEnabled = ${!on}; return true; })`);
            // [狀態, 怎麼到, 靜音嗎, 放不下（真的沒有空位：只准壓到字，不准壓琴鍵、落下那一塊、鈕）]
            const states = [['自由彈', '0'], ['自由彈＋靜音', '0', true], ['選曲面板', 'K.need("Pick")'], ['選曲面板＋靜音', '0', true], ['選了一列', 'K.need("Row0")'],
                ['曲子開頭', '(K.need("Start"), K.need("Free"), ' + minuet + ')'], ['彈到一半', half], ['彈到一半＋靜音', '0', true, true], ['先聽中', '(K.need("Listen"), K.still(() => K.go(2500)), s.listening || (() => { throw new Error("沒在播"); })())'],
                ['彈完面板', '(K.need("Listen"), K.enter("song-minuet"), K.still(() => K.playAll("song-minuet")), s.overOpen || (() => { throw new Error("面板沒出來"); })())'], ['彈完面板＋靜音', '0', true, true],
                ['換一首', 'K.need("Another")'], ['換一首＋靜音', '0', true], ['一段彈完', '(K.need("Row0"), K.need("Start"), K.part(1), K.still(() => K.playAll("song-joy", 1)), s.overOpen || (() => { throw new Error("面板沒出來"); })())']];
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await songSize(w, h);
                for (const [name, go, mute, full] of states) {
                    await P('(' + go + ', true)');
                    if (mute) await muted(true);
                    await rafTwice(); await P('(K.tagTick(), true)');
                    const r = await P('({ hits: K.tagHits(), at: K.tagAt(), spot: __g34.sandboxSpot(), font: __g34.sandbox.font, mute: g.state.muteShown })'), at = w + '×' + h + ' ' + name;
                    if (r.mute !== !!mute) why.push(at + '：靜音那一行 ' + r.mute);
                    if (r.font < 20) why.push(at + '：標籤的字只有 ' + r.font);
                    const bad = full ? r.hits.filter(x => x.indexOf('字 ') !== 0) : r.hits;
                    if (bad.length) why.push(at + '：標籤（' + r.at + '）壓到 ' + bad.join('、'));
                    if (full) lines.push(at + '：沒有空位，壓到 ' + (r.hits.join('、') || '沒有'));
                    if (w === WIDTH) await shotOf('標籤-' + name + '-' + w + 'x' + h);
                    if (mute) await muted(false);
                }
                await P('(K.need("Whole"), K.need("Free"), true)');
            }
            await songSize(WIDTH, HEIGHT);
            lines.forEach(x => say('      ' + x));
            if (why.length) return why.slice(0, 6).join('；');
        });
        await step('song', '?sandbox 的標籤：驚愕、小步舞曲從頭彈到尾，每個音按著和放開之後都看，標籤一直在同一個位置、不壓到東西（1600×900、1024×768）', async () => {
            const why = [];
            for (const [w, h] of [[1600, 900], [1024, 768]]) {
                await songSize(w, h);
                const r = await inPage(`out.at = {}; for (const id of ['song-surprise', 'song-minuet']) { K.enter(id); const seen = {}; let n = 0;
                    const look = no => { K.tagTick(); const at = K.tagAt(); n++; if (!seen[at]) { seen[at] = no; const x = K.tagHits(); if (x.length) bad.push(id + ' 第 ' + no + ' 個音：標籤（' + at + '）壓到 ' + x.join('、')); } };
                    K.still(() => { K.go(1500); look(0); K.build(K.SONGS.find(x => x.id === id), { instrument: 'piano' }).notes.forEach((x, i, l) => { K.down(x.midi); K.go(64); look(i + 1); K.up(); if (i < l.length - 1) { K.go(400); look(i + 1); } }); });
                    out.at[id] = Object.keys(seen); out[id] = n; if (out.at[id].length !== 1) bad.push(id + '：標籤換了 ' + out.at[id].length + ' 個位置：' + JSON.stringify(seen)); K.need('Free'); }`);
                say('      ' + w + '×' + h + ' ' + JSON.stringify(r.out));
                why.push(...r.bad.map(x => w + '×' + h + ' ' + x));
            }
            await songSize(WIDTH, HEIGHT);
            if (why.length) return why.slice(0, 5).join('；');
        });
    }

    // ---------- 營地樂器 S4：單簧管（?show=clarinet；規格 docs/specs/2026-12-29-營地樂器.md 第 4 節 S4、「直式版面」） ----------
    // 2026-12-30 改直式之後，這一輪主要用「觸控裝置直拿」跑：開頁前打開觸控模擬（maxTouchPoints 5）、視窗 768×1024（core 會把根轉 90°，
    // 單簧管的 Frame 再轉回來）；中間幾步換別的大小、關掉觸控模擬看桌機和橫的。--size 對這一輪沒有作用。
    // 「桌機」那幾步要 navigator.maxTouchPoints＝0，但這台的無頭 Chrome 關掉觸控模擬之後原生就回 10，所以這一輪開頁前另外注入一小段腳本：
    // window.__g34TouchPoints 是數字就回它、不是就回原生的值（開觸控＝5、桌機＝0，執行中改這個值就好，core 每次 resize 都重讀）。
    // 這一輪結束（不管過不過、中途丟例外）一定把觸控模擬關掉、拿掉注入的腳本和那個值、視窗換回 --size，不影響後面的輪（後面的輪會重新開頁）。
    async function clarinetRound() {
        const CLAR_PORTRAIT = [768, 1024];
        let clarTouchScript = null;         // 注入的腳本（蓋掉 navigator.maxTouchPoints）的 identifier
        const clarViewport = async (w, h) => {
            await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
            await sleep(300);
            await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)').catch(() => null);
            await rafTwice(); await sleep(60); await rafTwice();
        };
        /** 觸控裝置（true）／桌機（false）。 */
        const clarTouch = async on => {
            await send('Emulation.setTouchEmulationEnabled', on ? { enabled: true, maxTouchPoints: 5 } : { enabled: false }).catch(() => null);
            await run('(window.__g34TouchPoints = ' + (on ? 5 : 0) + ', true)').catch(() => null);
        };
        clarTouchScript = (await send('Page.addScriptToEvaluateOnNewDocument', { source: '(() => { const d = Object.getOwnPropertyDescriptor(Navigator.prototype, "maxTouchPoints"); window.__g34TouchPoints = 5; '
            + 'Object.defineProperty(Navigator.prototype, "maxTouchPoints", { configurable: true, get() { const v = window.__g34TouchPoints; return typeof v === "number" ? v : (d && d.get ? d.get.call(this) : 0); } }); })();' })).identifier;
        await clarTouch(true);
        await send('Emulation.setDeviceMetricsOverride', { width: CLAR_PORTRAIT[0], height: CLAR_PORTRAIT[1], deviceScaleFactor: 1, mobile: false });
        try {
            await clarinetBody();
        } finally {
            await clarTouch(false);
            if (clarTouchScript) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clarTouchScript }).catch(() => null);
            clarTouchScript = null;
            await run('(delete window.__g34TouchPoints, true)').catch(() => null);
            await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
            await sleep(200);
            await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)').catch(() => null);
        }
    // 這一輪的步驟（包在 clarinetRound 裡，才看得到上面那幾個常數）
    async function clarinetBody() {
        if (!(await openRound('clarinet', '?debug&show=clarinet', '營地樂器的單簧管（?show=clarinet，觸控裝置直拿 768×1024）'))) return;
        const C = expr => run('(() => { const g = __g34.screens.clarinet.game; return ' + expr + '; })()');
        const lay = async () => { const p = await C('g.layout().problems'); return p.length ? '版面：' + p.join('；') : undefined; };
        // 真的多點觸控（Chrome 除錯協定）：pts 記著現在按著的每一根（touchStart／touchMove 要帶全部的點；放開某一根對那個點送 touchEnd）
        const pts = new Map();
        const tp = (id, p) => ({ x: Math.round(p.x), y: Math.round(p.y), id, radiusX: 6, radiusY: 6, force: 1 });
        const all = () => Array.from(pts.entries()).map(([id, p]) => tp(id, p));
        const tDown = async (id, p) => { pts.set(id, p); await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: all() }); };
        const tMove = async (id, p) => { pts.set(id, p); await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: all() }); };
        const tUp = async id => { const p = pts.get(id); pts.delete(id); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: p ? [tp(id, p)] : [] }); };
        const tAllUp = async () => { pts.clear(); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
        const tCancel = async () => { pts.clear(); await send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); };
        const quietAll = async () => { await C('g.releaseAll()'); await until(() => C('g.voice.info.voices === 0 && g.state.fingers.length === 0'), 2000, 50); };

        // ----- 九根手指一起換的那幾步共用：這一次的「輸入」合不合規格寫的前提 -----
        // 前提只看輸入的時間，不看 App 換了幾次音：手指全部動了、第一個到最後一個 ≤ 60 毫秒、相鄰 < 40 毫秒。
        // 數字照規格寫死在這裡，不從 App 的設定讀（App 被改壞時前提不能跟著變）。不成立的那一次不算、補跑，湊不滿有效次數算紅。
        const SPREAD_MAX = 60, GAP_MAX = 40, SETTLE_MIN = 40, NINE = 9;
        /** times：每一根手指動的時間（毫秒）。回 ''＝前提成立，不然是原因。 */
        const premise = (times, want = NINE) => {
            if (times.length !== want) return '動了 ' + times.length + ' 根（要 ' + want + '）';
            const t = times.slice().sort((a, b) => a - b), spread = t[t.length - 1] - t[0], gap = Math.max(...t.slice(1).map((x, i) => x - t[i]));
            if (spread > SPREAD_MAX) return '第一根到最後一根 ' + spread.toFixed(1) + ' 毫秒（要 ≤ ' + SPREAD_MAX + '）';
            if (!(gap < GAP_MAX)) return '相鄰兩根隔了 ' + gap.toFixed(1) + ' 毫秒（要 < ' + GAP_MAX + '）';
            return '';
        };
        /** 湊有效次數的帳：need 次有效、最多試 max 次。 */
        const newBook = (name, need, max) => ({ name, need, max, tried: 0, valid: 0, invalid: [] });
        /** 記一次；回 true＝前提成立（這一次要判）。 */
        const tally = (book, reason) => { book.tried++; if (reason) { book.invalid.push('第 ' + book.tried + ' 次 ' + reason); return false; } book.valid++; return true; };
        const openBook = book => book.valid < book.need && book.tried < book.max;
        const bookText = book => book.name + '：有效 ' + book.valid + '/' + book.need + '，試了 ' + book.tried + ' 次、無效 ' + book.invalid.length + ' 次' + (book.invalid.length ? '（' + book.invalid.join('；') + '）' : '');
        const bookWhy = book => (book.valid < book.need && book.tried >= book.max ? ['沒驗到：' + book.name + ' 試了 ' + book.tried + ' 次只有 ' + book.valid + ' 次前提成立（要 ' + book.need + '）'] : []);
        // 網頁收到的每一個手指事件：[種類, 哪一根, 事件自己的時間, 網頁處理到的時間]；和主執行緒被故意卡住的時段
        await run(`(() => { const X = window.__cl = { ev: [], busy: [] };
            for (const t of ['pointerdown', 'pointermove', 'pointerup']) window.addEventListener(t, e => X.ev.push([t.slice(7), e.pointerId, e.timeStamp, performance.now()]), true);
            X.block = ms => { const t = performance.now(); while (performance.now() - t < ms) { /* 忙等 */ } X.busy.push([t, performance.now()]); return true; }; return true; })()`);
        const mark = () => C('({ name: g.state.name, tone: g.voice.info.tone, c: g.state.settle.changes, a: g.state.attacks, va: g.voice.info.attacks, holds: g.state.settle.stall.holds, n: __cl.ev.length, b: __cl.busy.length })');
        /** 從 mark() 之後發生了什麼。 */
        const since = m => C(`(() => { const s = g.state, k = s.settle.changes - ${m.c}, v = g.voice.info; return { name: s.name, k, a: s.attacks - ${m.a}, va: v.attacks - ${m.va}, f: v.lastFreq, tone: v.tone, clock: s.settle.clock,
            holds: s.settle.stall.holds - ${m.holds}, log: k > 0 ? s.settle.log.slice(-k) : [], ev: __cl.ev.slice(${m.n}), busy: __cl.busy.slice(${m.b}) }; })()`);
        const evTimes = r => { const by = {}; r.ev.forEach(e => { by[e[1]] = e[2]; }); return r.ev.length === Object.keys(by).length ? r.ev.map(e => e[2]) : r.ev.map(e => e[2]).concat(NaN); };
        /** 紅的時候印：每根手指的事件時間→處理時間、每次換音的時間（都從第一根手指的事件時間算起）。 */
        const evidence = r => { const E = r.ev.length ? Math.min(...r.ev.map(e => e[2])) : 0, P = r.ev.length ? Math.min(...r.ev.map(e => e[3])) : 0;
            // 事件的時鐘跟處理的時鐘差太多（防呆那一步故意弄的）就各自從自己的第一根算起
            const T = Math.abs(P - E) > 2000 ? P : E, n = x => (x - T).toFixed(0), m = x => (x - E).toFixed(0);
            return '【手指（事件→處理，毫秒）' + r.ev.map(e => e[0] + '#' + e[1] + ' ' + m(e[2]) + '→' + n(e[3])).join('、') + '｜換音 ' + (r.log.map(e => e.from + '→' + e.to + ' 在 ' + n(e.at) + '（等 ' + e.waited + '）').join('、') || '沒有')
                + '｜多等 ' + r.holds + ' 次' + (r.busy.length ? '｜卡住 ' + r.busy.map(b => n(b[0]) + '～' + n(b[1])).join('、') : '') + '】'; };
        /** 有效的那一次對不對：剛好換一次、從 from 到 to、沒有重新起音、不早於 40 毫秒。回原因的陣列。 */
        const wrongs = (r, from, to) => {
            const bad = [], last = r.log[r.log.length - 1];
            if (r.name !== to || !r.tone) bad.push('換完是 ' + r.name + (r.tone ? '' : '（沒有音高）'));
            if (r.k !== 1) bad.push('換了 ' + r.k + ' 次音（要 1）');
            else if (last.from !== from || last.to !== to) bad.push('換音是 ' + last.from + '→' + last.to + '（要 ' + from + '→' + to + '）');
            else if (last.waited < SETTLE_MIN - 1) bad.push('只等了 ' + last.waited + ' 毫秒（早於 ' + SETTLE_MIN + '）');
            // waited 照 App 等手指的時鐘算（可能是事件的時間）；所以另外自己量：最後一根處理到之後也不能早於 40 毫秒
            else if (last.at - Math.max(...r.ev.map(e => e[3])) < SETTLE_MIN - 1) bad.push('最後一根處理到之後 ' + (last.at - Math.max(...r.ev.map(e => e[3]))).toFixed(0) + ' 毫秒就換（早於 ' + SETTLE_MIN + '）');
            if (r.a || r.va) bad.push('重新起音了 ' + r.a + ' 次（合成器 ' + r.va + ' 次）');
            return bad.length ? [bad.join('、') + evidence(r)] : [];
        };
        const shuffled = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = list[i]; list[i] = list[j]; list[j] = x; } return list; };
        const SEVEN = ['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'RP_E'];
        /** 九根手指的位置（真的觸控）；ready()＝全部放開、擺好 B♭4 吹著；acts(true)＝到 B4 的九個動作、acts(false)＝回 B♭4（亂序，還沒送）。 */
        async function nineFingers() {
            const at = {};
            for (const id of ['A'].concat(SEVEN)) at[id] = await C('g.zoneCenter(' + JSON.stringify(id) + ')');
            at.thumbR = await C('g.thumbCenter("REG")'); at.thumbTR = await C('g.thumbCenter("T+REG")'); at.blow = await C('g.blowCenter()');
            return {
                async ready() {
                    if (pts.size) await tAllUp();
                    await quietAll();
                    await tDown(1, at.thumbR); await tDown(2, at.A); await sleep(80); await tDown(3, at.blow); await sleep(250);
                    const m = await mark();
                    return m.name === 'B♭4' && m.tone ? '' : '一開始不是在吹 B♭4：' + JSON.stringify(m);
                },
                acts: down => shuffled([[down ? 'A 放開' : 'A 按下', down ? () => tUp(2) : () => tDown(2, at.A)], ['拇指', () => tMove(1, down ? at.thumbTR : at.thumbR)]]
                    .concat(SEVEN.map((id, i) => [id, down ? () => tDown(10 + i, at[id]) : () => tUp(10 + i)])))
            };
        }

        await step('clarinet', '單簧管開得了：nav.current 是 clarinet、在聽手指、總線一條、沒按任何鍵＝G4（實際 F4）、版面沒問題', async () => {
            const s = await run('({ cur: __g34.nav.current, st: __g34.screens.clarinet.game.state, bus: !!__g34.screens.clarinet.game.bus, cfg: __g34.screens.clarinet.game.settleConfig })');
            const l = await C('g.layout()');
            await rafTwice(); await sleep(100);
            const shown = await C('g.state.shown');
            say('      板子 1 公分＝' + l.scale.toFixed(1) + ' 設計單位｜等手指 ' + s.cfg.quiet + '／' + s.cfg.max + ' 毫秒｜顯示 ' + JSON.stringify(shown));
            if (s.cur !== 'clarinet') return 'nav.current 是 ' + s.cur;
            if (!s.st.listening) return '沒有在聽 pointer 事件';
            if (!s.bus) return '沒有總線';
            if (s.st.name !== 'G4' || s.st.real !== '實際音高 F4' || shown.big !== 'G4') return '沒按任何鍵時顯示 ' + JSON.stringify([s.st.name, s.st.real, shown]);
            if (s.st.breath || s.st.tone) return '還沒吹就在出聲';
            return lay();
        });
        await step('clarinet', '直拿不被轉成橫的：ui.env.turned 為真、mode 是 portrait、板子在畫布上是正的、返回鈕在畫布上方 10% 內', async () => {
            const o = await C('({ o: g.orientation, back: g.buttonCenter("Back"), h: innerHeight, w: innerWidth, tp: navigator.maxTouchPoints })');
            say('      ' + JSON.stringify(o));
            const why = [];
            if (o.tp <= 0) why.push('maxTouchPoints 是 ' + o.tp + '（觸控模擬沒生效）');
            if (!o.o.turned) why.push('ui.env.turned 不是真的');
            if (o.o.mode !== 'portrait') why.push('mode 是 ' + o.o.mode);
            if (!o.o.upright) why.push('板子在畫布上不是正的');
            if (!(o.back.y < o.h * 0.1)) why.push('返回鈕在 y ' + Math.round(o.back.y) + '（要在上方 10%：< ' + Math.round(o.h * 0.1) + '）');
            if (why.length) return why.join('；');
        });
        await step('clarinet', '24 區＋長條三段＋出聲：真的觸控按每個中心，收到的就是自己', async () => {
            await quietAll();
            const ids = await C('Object.keys(g.keymap).map(k => g.keymap[k]).filter(id => id !== "T" && id !== "REG" && id !== "BLOW")');
            const pts = [];
            for (const id of ids) pts.push([id, await C('g.zoneCenter(' + JSON.stringify(id) + ')')]);
            for (const [name, seg] of [['T', 0], ['T+REG', 1], ['REG', 2]]) pts.push(['THUMB:' + seg, await C('g.thumbCenter(' + JSON.stringify(name) + ')')]);
            pts.push(['BLOW', await C('g.blowCenter()')]);
            const bad = [];
            for (const [want, p] of pts) {
                await tDown(40, p); await sleep(20);
                const got = await C('g.state.fingers.filter(f => f.type === "touch").map(f => f.zone)');
                await tUp(40); await sleep(20);
                if (got.length !== 1 || got[0] !== want) bad.push(want + '→' + JSON.stringify(got));
            }
            await quietAll();
            say('      ' + pts.length + ' 個點');
            if (pts.length !== 22 + 3 + 1) return '點數 ' + pts.length + '（要 22 區＋長條三段＋出聲＝26）';
            if (bad.length) return bad.join('、');
        });
        await step('clarinet', '33 個基本指法（E3～C6）逐一擺好再按出聲：譜上的音對、畫面寫的對、實際頻率是譜上低兩個半音（±0.5%）', async () => {
            const r = await run(`(async () => {
                const { BASIC } = await import('/src/modules/grade34/music/clarinetdata.js');
                const { noteName, midiToFreq } = await import('/src/modules/grade34/music/notes.js');
                const g = __g34.screens.clarinet.game, wait = ms => new Promise(r => setTimeout(r, ms)), bad = [], seen = [];
                for (const e of BASIC) {
                    g.finger(e.ids, false); await wait(60);
                    g.finger(e.ids, true); await wait(110);
                    const s = g.state, v = g.voice.info, want = midiToFreq(e.midi - 2);
                    seen.push(s.name);
                    if (!s.note || s.note.midi !== e.midi) bad.push(e.note + '：查到 ' + (s.note ? s.note.midi : null));
                    else if (s.name !== noteName(e.midi, 'abc', true)) bad.push(e.note + '：畫面寫 ' + s.name);
                    else if (s.real !== '實際音高 ' + noteName(e.midi - 2, 'abc', true)) bad.push(e.note + '：實際音高寫 ' + s.real);
                    else if (!s.breath || !v.tone || Math.abs(v.lastFreq / want - 1) > 0.005) bad.push(e.note + '：頻率 ' + v.lastFreq.toFixed(2) + '（要 ' + want.toFixed(2) + '）、tone ' + v.tone);
                    g.finger(e.ids, false); await wait(20);
                }
                g.releaseAll();
                return { n: BASIC.length, bad, seen };
            })()`);
            say('      ' + r.n + ' 個：' + r.seen.join(' '));
            if (r.n !== 33) return '基本指法有 ' + r.n + ' 個（要 33）';
            if (r.bad.length) return r.bad.join('；');
        });
        await step('clarinet', '左右小指：E3／F3／F♯3 用左、右、兩邊都按都是同一個音；C♯4 只認左小指 C♯、G♯3 只認右小指 G♯', async () => {
            const r = await run(`(() => {
                const g = __g34.screens.clarinet.game, n = ids => { g.finger(ids, false); const s = g.state; return s.note ? s.note.name : null; }, out = {};
                const low = 'T L1 L2 L3 R1 R2 R3 ';
                out.E = [n(low + 'LP_E'), n(low + 'RP_E'), n(low + 'LP_E RP_E')];
                out.F = [n(low + 'LP_F'), n(low + 'RP_F'), n(low + 'LP_F RP_F')];
                out.Fs = [n(low + 'LP_FS'), n(low + 'RP_FS'), n(low + 'LP_FS RP_FS')];
                out.Cs = [n('T L1 L2 L3 LP_CS'), n('T L1 L2 L3 RP_GS')];
                out.Gs = [n(low + 'RP_GS'), n(low + 'LP_CS')];
                g.releaseAll();
                return out; })()`);
            say('      ' + JSON.stringify(r));
            const why = [];
            if (r.E.join() !== 'E3,E3,E3') why.push('E3：' + r.E.join('／'));
            if (r.F.join() !== 'F3,F3,F3') why.push('F3：' + r.F.join('／'));
            if (r.Fs.join() !== 'F♯3,F♯3,F♯3') why.push('F♯3：' + r.Fs.join('／'));
            if (r.Cs[0] !== 'C♯4' || r.Cs[1] === 'C♯4') why.push('C♯4：' + r.Cs.join('／'));
            if (r.Gs[0] !== 'G♯3' || r.Gs[1] === 'G♯3') why.push('G♯3：' + r.Gs.join('／'));
            if (why.length) return why.join('；');
        });
        await step('clarinet', '真的觸控點一下出聲（手指擺好 D4）→ 起音加一、放開就停；點控制不會觸發任何 Pixi 的點擊（每一區的中心 hitTest 是空的）', async () => {
            await quietAll();
            await C('g.finger("T L1 L2", false)');
            await sleep(80);
            const b = await C('g.blowCenter()');
            const before = await C('({ a: g.state.attacks, va: g.voice.info.attacks, taps: g.state.pixiTaps })');
            await tDown(9, b);
            await sleep(60);
            const mid = await C('({ a: g.state.attacks, va: g.voice.info.attacks, breath: g.state.breath, tone: g.voice.info.tone, f: g.voice.info.lastFreq, downs: g.state.pad.downs })');
            await tUp(9);
            await sleep(80);
            const after = await C('({ breath: g.state.breath, v: g.voice.info.voices, taps: g.state.pixiTaps, stops: g.state.stops })');
            const hits = await run(`(() => { const g = __g34.screens.clarinet.game, b = __g34.pixi.renderer.events.rootBoundary, out = [];
                const ids = ['T', 'L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'A', 'GS', 'LP_E', 'LP_F', 'LP_FS', 'LP_CS', 'RP_E', 'RP_F', 'RP_FS', 'RP_GS', 'L_EBS', 'R_BFS', 'SK1', 'SK2', 'SK3', 'SK4'];
                const at = ids.map(id => [id, id === 'T' ? g.thumbCenter('T') : g.zoneCenter(id)]).concat([['REG', g.thumbCenter('REG')], ['BLOW', g.blowCenter()]]);
                for (const [id, c] of at) { const t = b.hitTest(c.x, c.y); if (t) out.push(id + '：' + (t.label || (t.parent && t.parent.label) || '?')); }
                return out; })()`);
            await C('g.releaseAll()');
            say('      點一下：起音 ' + before.a + '→' + mid.a + '（合成器 ' + before.va + '→' + mid.va + '）、吹著 ' + mid.breath + '、頻率 ' + mid.f.toFixed(2) + '｜放開後吹著 ' + after.breath + '、voices ' + after.v + '｜Pixi 點擊 ' + before.taps + '→' + after.taps);
            const why = [];
            if (mid.downs === 0) why.push('無頭瀏覽器沒收到 Input.dispatchTouchEvent');
            if (mid.a !== before.a + 1 || mid.va !== before.va + 1) why.push('起音沒有加一：' + JSON.stringify([before, mid]));
            if (!mid.breath || !mid.tone || Math.abs(mid.f - 261.63) > 1.5) why.push('點下去沒有吹出 D4（實際 C4）：' + JSON.stringify(mid));
            if (after.breath || after.v) why.push('放開之後還在吹：' + JSON.stringify(after));
            if (after.taps !== before.taps) why.push('按出聲觸發了 ' + (after.taps - before.taps) + ' 次 Pixi 的點擊');
            if (hits.length) why.push('控制上 Pixi 點得到東西：' + hits.join('、'));
            if (why.length) return why.join('；');
        });
        await step('clarinet', '沒按出聲：擺好按法也不出聲，但畫面照樣寫是什麼音（先擺好手再吹）', async () => {
            await quietAll();
            const r = await run(`(async () => { const g = __g34.screens.clarinet.game, a0 = g.voice.info.attacks;
                g.finger('T L1 L2 L3 R1 R2 R3 REG', false); await new Promise(r => setTimeout(r, 120));
                const s = g.state; return { name: s.name, real: s.real, breath: s.breath, v: g.voice.info.voices, tone: g.voice.info.tone, attacks: g.voice.info.attacks - a0 }; })()`);
            await rafTwice(); await sleep(80);
            const shown = await C('g.state.shown');
            await C('g.releaseAll()');
            say('      ' + JSON.stringify(r) + '｜畫面 ' + JSON.stringify(shown));
            if (r.name !== 'D5' || shown.big !== 'D5' || r.real !== '實際音高 C5') return '畫面沒寫 D5：' + JSON.stringify([r, shown]);
            if (r.breath || r.v || r.tone || r.attacks) return '沒吹卻出聲了：' + JSON.stringify(r);
        });
        await step('clarinet', '喉音 B♭4 → 中音 B4（真的觸控）：九根手指 60 毫秒內亂序落下 → 只換一次、換到 B4、沒有重新起音', async () => {
            const nine = await nineFingers(), book = newBook('九根落下', 1, 10), why = [];
            while (openBook(book) && !why.length) {
                const start = await nine.ready();
                if (start) { why.push(start); break; }
                const before = await mark(), acts = nine.acts(true), t0 = Date.now();
                // 九個事件一次送出、不一個一個等回覆（一個一個等，光是來回就要 30 毫秒以上一個）
                await Promise.all(acts.map(a => a[1]()));
                const sent = Date.now() - t0;
                await sleep(250);
                const r = await since(before);
                if (!tally(book, premise(evTimes(r)))) continue;
                say('      順序 ' + acts.map(a => a[0]).join(' ') + '｜送出花 ' + sent + ' 毫秒｜' + before.name + ' → ' + r.name + '｜換音 ' + r.k + ' 次｜重新起音 ' + r.a + ' 次' + evidence(r));
                why.push(...wrongs(r, 'B♭4', 'B4'));
                if (Math.abs(r.f - 440) > 2.2) why.push('實際頻率 ' + r.f.toFixed(1) + '（要 A4 440）');
            }
            await tAllUp();
            await sleep(60);
            say('      ' + bookText(book));
            why.push(...bookWhy(book));
            if (why.length) return why.join('；');
        });
        // 看不見的手指隨機亂序的次數（平常 10 次；要多試幾次時改這裡）
        const VIRTUAL_TRIALS = 10, VIRTUAL_MAX = 30, VIRTUAL_ALL_MS = 2000;       // 有效的要幾次、最多試幾次、等全部手指動完最多等幾毫秒
        await step('clarinet', '喉音 B♭4 → 中音 B4（看不見的手指，照時間表 60 毫秒內亂序，' + VIRTUAL_TRIALS + ' 次）→ 每次只換一次、中間不冒別的音、不早於 40 毫秒、沒有重新起音', async () => {
            await quietAll();
            const r = await run(`(async () => {
                const g = __g34.screens.clarinet.game, wait = ms => new Promise(r => setTimeout(r, ms)), bad = [], waited = [], premise = ${premise.toString().replace(/SPREAD_MAX/g, SPREAD_MAX).replace(/GAP_MAX/g, GAP_MAX).replace(/NINE/g, NINE)};
                const book = { tried: 0, valid: 0, invalid: [] };
                for (let n = 1; book.valid < ${VIRTUAL_TRIALS} && book.tried < ${VIRTUAL_MAX}; n++) {
                    g.releaseAll(); await wait(30);
                    g.finger('REG A', true); await wait(150);
                    const b = { name: g.state.name, a: g.voice.info.attacks, c: g.state.settle.changes, logN: g.state.settle.log.length };
                    const tr = g.thumbCenter('T+REG'), acts = [() => g.release('k:A'), () => g.move('k:THUMB', tr.x, tr.y)];
                    for (const id of ['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'LP_E']) acts.push(() => { const c = g.zoneCenter(id); g.press('k:' + id, c.x, c.y); });
                    const at = acts.map(() => Math.random() * 60).sort((x, y) => x - y);
                    const order = acts.map((f, i) => i).sort(() => Math.random() - 0.5);
                    // 記每一根實際在第幾毫秒動（電腦忙的時候 setTimeout 會擠在一起、中間空一段，那樣本來就該換兩次）
                    const T0 = performance.now(), ran = [], timers = order.map((k, i) => setTimeout(() => { ran.push(performance.now()); acts[k](); }, at[i]));
                    while (ran.length < acts.length && performance.now() - T0 < ${VIRTUAL_ALL_MS}) await wait(5);
                    timers.forEach(clearTimeout);
                    await wait(260);
                    const s = g.state, log = s.settle.log, changes = s.settle.changes - b.c, last = log[log.length - 1];
                    const fresh = log.slice(-Math.max(1, changes)), off = premise(ran);
                    book.tried++;
                    if (off) { book.invalid.push('第 ' + n + ' 次 ' + off); continue; }
                    book.valid++;
                    const was = bad.length;
                    if (b.name !== 'B♭4') bad.push(n + '：一開始是 ' + b.name);
                    else if (s.name !== 'B4' || Math.abs(g.voice.info.lastFreq - 440) > 2.2) bad.push(n + '：換完是 ' + s.name);
                    else if (changes !== 1) bad.push(n + '：換了 ' + changes + ' 次 ' + JSON.stringify(fresh));
                    else if (!last || last.from !== 'B♭4' || last.to !== 'B4') bad.push(n + '：最後一次是 ' + JSON.stringify(last));
                    else if (g.voice.info.attacks !== b.a) bad.push(n + '：重新起音了');
                    else if (last.waited < ${SETTLE_MIN} - 1) bad.push(n + '：只等了 ' + last.waited + ' 毫秒就換（早於 ${SETTLE_MIN}）');
                    if (bad.length > was) bad[bad.length - 1] += '【手指在 ' + ran.map(x => Math.round(x - T0)).join('、') + ' 毫秒動｜換音在 ' + fresh.map(e => Math.round(e.at - T0)).join('、') + '】';
                    if (last) waited.push(last.waited);
                }
                g.releaseAll();
                return { bad, waited, book }; })()`);
            const book = Object.assign(newBook('看不見的手指', VIRTUAL_TRIALS, VIRTUAL_MAX), r.book), w = r.waited.slice().sort((a, b) => a - b);
            say('      ' + bookText(book) + '｜等了 最小 ' + w[0] + '、中位 ' + w[w.length >> 1] + '、最大 ' + w[w.length - 1] + ' 毫秒');
            const why = r.bad.slice(0, 5).concat(r.bad.length > 5 ? ['…（共 ' + r.bad.length + ' 次）'] : [], bookWhy(book));
            if (why.length) return why.join('；');
        });
        // 換音等多久（真的觸控）：設計是安靜 40 毫秒就換、最多 90；只靠 setTimeout 的話，無頭 Chrome 在除錯協定的觸控之後 setTimeout 要約 100 毫秒才跑
        const LATENCY_TRIALS = 20, LATENCY_MAX = 40;        // 九根手指落下、放開各要幾次有效、各最多試幾次
        const stats = list => { const w = list.slice().sort((a, b) => a - b); return { min: w[0], med: w[w.length >> 1], max: w[w.length - 1], n: w.length }; };
        const statText = s => '最小 ' + s.min + '、中位 ' + s.med + '、最大 ' + s.max + ' 毫秒（' + s.n + ' 次）';
        await step('clarinet', '換音等多久（真的觸控）：一根手指（D4 ↔ C4）中位 ≤ 80 毫秒、不早於 40；九根手指（B♭4 ↔ B4）中位 ≤ 120 毫秒；每次只換一次、中間不冒別的音', async () => {
            await quietAll();
            const why = [];
            const at = {};
            for (const id of ['L1', 'L2', 'L3']) at[id] = await C('g.zoneCenter(' + JSON.stringify(id) + ')');
            at.thumbT = await C('g.thumbCenter("T")'); at.blow = await C('g.blowCenter()');
            /** 做一次手指變化，回這一次等了多久（只能剛好換一次、從 from 到 to）。book 給了＝九根手指：前提不成立的不算（回 null）。 */
            async function measure(act, from, to, label, book) {
                const b = await mark();
                await act();
                await sleep(220);
                const r = await since(b);
                if (book && !tally(book, premise(evTimes(r)))) return null;
                const bad = wrongs(r, from, to).map(x => label + '：' + x);
                why.push(...bad);
                return bad.length ? null : r.log[0].waited;
            }
            // 一根手指：拇指 T、L1、L2 按著吹（D4），L3 按下＝C4、放開＝D4
            await tDown(1, at.thumbT); await tDown(2, at.L1); await tDown(3, at.L2); await sleep(60); await tDown(4, at.blow); await sleep(200);
            const one = [];
            const start1 = await C('({ name: g.state.name, tone: g.voice.info.tone })');
            if (start1.name !== 'D4' || !start1.tone) why.push('一根手指一開始不是在吹 D4：' + JSON.stringify(start1));
            else for (let n = 0; n < LATENCY_TRIALS && why.length < 5; n++) {
                const a = await measure(() => tDown(5, at.L3), 'D4', 'C4', '按 L3 第 ' + (n + 1) + ' 次');
                if (a !== null) one.push(a);
                const b = await measure(() => tUp(5), 'C4', 'D4', '放 L3 第 ' + (n + 1) + ' 次');
                if (b !== null) one.push(b);
            }
            await tAllUp(); await sleep(80); await quietAll();
            // 九根手指：B♭4（拇指在 R、A 按著）→ B4（A 放開、拇指滑到 T+R、七根落下），一次送出；再一次送出變回來
            const nf = await nineFingers(), nine = [], downs = newBook('九根落下', LATENCY_TRIALS, LATENCY_MAX), ups = newBook('九根放開', LATENCY_TRIALS, LATENCY_MAX);
            const start9 = await nf.ready();
            if (start9) why.push('九根手指' + start9);
            else while ((openBook(downs) || openBook(ups)) && downs.tried < LATENCY_MAX && ups.tried < LATENCY_MAX && why.length < 5) {
                const a = await measure(() => Promise.all(nf.acts(true).map(x => x[1]())), 'B♭4', 'B4', '九根落下第 ' + (downs.tried + 1) + ' 次', downs);
                if (a !== null) nine.push(a);
                const b = await measure(() => Promise.all(nf.acts(false).map(x => x[1]())), 'B4', 'B♭4', '九根放開第 ' + (ups.tried + 1) + ' 次', ups);
                if (b !== null) nine.push(b);
            }
            why.push(...bookWhy(downs), ...bookWhy(ups));
            await tAllUp(); await sleep(80); await quietAll();
            const s1 = one.length ? stats(one) : null, s9 = nine.length ? stats(nine) : null;
            say('      一根手指：' + (s1 ? statText(s1) : '沒量到') + '｜九根手指：' + (s9 ? statText(s9) : '沒量到'));
            say('      ' + bookText(downs) + '｜' + bookText(ups));
            if (!s1 || s1.med > 80) why.push('一根手指換音中位等了 ' + (s1 ? s1.med : '?') + ' 毫秒（要 ≤ 80；只靠 setTimeout 時約 100）');
            if (!s9 || s9.med > 120) why.push('九根手指換音中位等了 ' + (s9 ? s9.med : '?') + ' 毫秒（要 ≤ 120）');
            if (why.length) return why.slice(0, 6).join('；');
        });
        // 主執行緒卡住（2026-12-31）：先送四根、讓網頁忙等 100 毫秒、忙等期間送另外五根。手指自己是 60 毫秒內到齊的，所以只能換一次。
        // 忙等要用另一個 Runtime.evaluate 不等它回就接著送手指；用頁面裡的 setTimeout 排忙等卡不到。
        const STALL_MS = 100, STALL_TRIALS = 8, STALL_MAX = 24, STALL_LATE = 120;      // 卡多久、落下和放開各要幾次有效、各最多試幾次、最後一根處理到之後最多多久要換
        await step('clarinet', '主執行緒卡 ' + STALL_MS + ' 毫秒（真的觸控，B♭4 ↔ B4，落下、放開各 ' + STALL_TRIALS + ' 次）→ 手指自己 60 毫秒內到齊就只換一次、中間不冒別的音、沒有重新起音，也不會一直不換', async () => {
            const nf = await nineFingers(), why = [], late = [], books = [newBook('落下', STALL_TRIALS, STALL_MAX), newBook('放開', STALL_TRIALS, STALL_MAX)];
            const start = await nf.ready();
            if (start) return start;
            while (books.some(openBook) && books.every(b => b.tried < b.max) && why.length < 3) for (const down of [true, false]) {
                const book = books[down ? 0 : 1], b = await mark(), acts = nf.acts(down);
                await Promise.all(acts.slice(0, 4).map(a => a[1]()));
                const busy = send('Runtime.evaluate', { expression: '__cl.block(' + STALL_MS + ')' });
                await Promise.all(acts.slice(4).map(a => a[1]()));
                await busy;
                await sleep(260);
                const r = await since(b), z = r.busy[0];
                // 除了手指的前提，也要真的卡到：有手指的事件發生在忙等結束之前、忙等結束之後才輪到網頁處理
                const off = premise(evTimes(r)) || (!z || z[1] - z[0] < STALL_MS ? '沒有卡住' : !r.ev.some(e => e[2] < z[1] && e[3] >= z[1]) ? '卡住的時候沒有手指在排隊' : '');
                if (!tally(book, off)) continue;
                const bad = wrongs(r, down ? 'B♭4' : 'B4', down ? 'B4' : 'B♭4');
                if (!bad.length) { const wait = r.log[0].at - Math.max(...r.ev.map(e => e[3])); late.push(wait); if (wait > STALL_LATE) bad.push('最後一根處理到之後過了 ' + wait.toFixed(0) + ' 毫秒才換（要 ≤ ' + STALL_LATE + '）' + evidence(r)); }
                why.push(...bad.map(x => book.name + '第 ' + book.tried + ' 次：' + x));
            }
            await tAllUp(); await sleep(80); await quietAll();
            say('      ' + books.map(bookText).join('｜') + (late.length ? '｜最後一根處理到之後多久換：' + statText(stats(late.map(Math.round))) : ''));
            why.push(...books.flatMap(bookWhy));
            if (why.length) return why.join('；');
        });
        // 一直卡著（2027-01-01）：忙等 50 毫秒一次接一次，中間只讓事件迴圈轉一圈。App 看到「剛卡過」會多等，但同一串最多 2 次；沒有這個上限的話會等到不卡了才換。
        // 數字寫死在這裡、不從 App 讀。正常＝第三次看到就換，最慢 3 ×（JAM_LONG ＋ JAM_BREAK）＝240 毫秒，所以 JAM_LATE 是 250；一次忙等被系統拖得更長就是前提不成立。
        const JAM_MS = 50, JAM_SHORT = 45, JAM_LONG = 65, JAM_BREAK = 15;       // 忙等一次幾毫秒；量到的每一次要在 45～65 之間、兩次中間最多空 15
        const JAM_AFTER = 600, JAM_LATE = 250, JAM_TRIALS = 6, JAM_MAX = 18;    // 手指處理到之後至少再卡多久、最慢多久要換、落下和放開各要幾次有效、各最多試幾次
        await step('clarinet', '一直卡著（忙等 ' + JAM_MS + ' 毫秒一次接一次，真的觸控，D4 ↔ C4，落下、放開各 ' + JAM_TRIALS + ' 次）→ 多等有上限：處理到之後 ' + JAM_LATE + ' 毫秒內一定換、不早於 40、只換一次、沒有重新起音', async () => {
            // 從現在卡到「第 n 個以後的手指事件處理到之後 after 毫秒」；一直沒有手指來的話 3 秒就停
            await run(`(__cl.jam = (n, after) => new Promise(done => { const c = new MessageChannel(), t0 = performance.now();
                c.port1.onmessage = () => { const e = __cl.ev[n], t = performance.now(); if (e ? t - e[3] >= after : t - t0 > 3000) { c.port1.close(); done(true); return; } __cl.block(${JAM_MS}); c.port2.postMessage(0); };
                c.port2.postMessage(0); }), true)`);
            /** 前提：剛好一個手指事件，而且從它發生之前到處理到之後 JAM_AFTER 毫秒一直卡著。只看輸入和卡頓，不看 App 換了幾次音。 */
            const jamOff = r => {
                if (r.ev.length !== 1) return '手指事件 ' + r.ev.length + ' 個（要 1）';
                const [, , sent, seen] = r.ev[0], end = seen + JAM_AFTER, z = r.busy.filter(b => b[0] < end);
                if (!z.length || z[0][0] > sent) return '手指送出的時候還沒開始卡';
                if (z[z.length - 1][1] < end) return '處理到之後只卡了 ' + (z[z.length - 1][1] - seen).toFixed(0) + ' 毫秒（要 ' + JAM_AFTER + '）';
                const long = z.map(b => b[1] - b[0]), gaps = z.slice(1).map((b, i) => b[0] - z[i][1]);
                if (Math.min(...long) < JAM_SHORT || Math.max(...long) > JAM_LONG) return '一次忙等 ' + Math.min(...long).toFixed(0) + '～' + Math.max(...long).toFixed(0) + ' 毫秒（要 ' + JAM_SHORT + '～' + JAM_LONG + '）';
                breaks.push(Math.max(...gaps));
                if (Math.max(...gaps) > JAM_BREAK) return '忙等中斷了 ' + Math.max(...gaps).toFixed(1) + ' 毫秒（要 ≤ ' + JAM_BREAK + '）';
                return '';
            };
            await quietAll();
            const at = { T: await C('g.thumbCenter("T")'), L1: await C('g.zoneCenter("L1")'), L2: await C('g.zoneCenter("L2")'), L3: await C('g.zoneCenter("L3")'), blow: await C('g.blowCenter()') };
            const why = [], late = [], breaks = [], books = [newBook('落下', JAM_TRIALS, JAM_MAX), newBook('放開', JAM_TRIALS, JAM_MAX)];
            await tDown(1, at.T); await tDown(2, at.L1); await tDown(3, at.L2); await sleep(60); await tDown(4, at.blow); await sleep(200);
            const start = await mark();
            if (start.name !== 'D4' || !start.tone) why.push('一開始不是在吹 D4：' + JSON.stringify(start));
            while (books.some(openBook) && books.every(b => b.tried < b.max) && why.length < 3) for (const down of [true, false]) {
                const book = books[down ? 0 : 1], b = await mark();
                const jam = run('__cl.jam(' + b.n + ', ' + JAM_AFTER + ')');
                await sleep(120 + (book.tried * 9) % JAM_MS);       // 先卡起來再送；每次錯開一點，手指才不會老是落在忙等的同一個地方
                await Promise.all([down ? tDown(5, at.L3) : tUp(5), jam]);
                await sleep(150);
                const r = await since(b);
                if (!tally(book, jamOff(r))) continue;
                const bad = wrongs(r, down ? 'D4' : 'C4', down ? 'C4' : 'D4');
                if (r.k === 1) { const wait = r.log[0].at - r.ev[0][3]; late.push(wait); if (wait > JAM_LATE) bad.push('太久才換：處理到之後過了 ' + wait.toFixed(0) + ' 毫秒（要 ≤ ' + JAM_LATE + '，多等要有上限）' + evidence(r)); }
                why.push(...bad.map(x => book.name + '第 ' + book.tried + ' 次：' + x));
            }
            await tAllUp(); await sleep(80); await quietAll();
            say('      ' + books.map(bookText).join('｜') + (late.length ? '｜處理到之後多久換：' + statText(stats(late.map(Math.round))) : '') + (breaks.length ? '｜忙等中間最多空 ' + Math.max(...breaks).toFixed(1) + ' 毫秒' : ''));
            why.push(...books.flatMap(bookWhy));
            if (why.length) return why.join('；');
        });
        // 防呆：事件的 timeStamp 不是 performance.now() 那種時鐘（舊版 Safari 可能從 1970 年算起）＝整個退回用現在的時間。
        // 真的觸控，只把 Event.prototype.timeStamp 換掉。這時候 App 用的是「處理到的時間」，所以這一步的前提也看處理到的時間。
        await step('clarinet', '事件的時鐘跟 performance.now() 不一樣（從 1970 年算起、早 5 秒、晚 5 秒；真的觸控）→ 退回用現在的時間：照樣只換一次、不早於 40 毫秒、不多等，跟看不見的手指混用也換得了', async () => {
            const nf = await nineFingers(), why = [], lines = [];
            const l3 = await C('g.zoneCenter("L3")'), at = { T: await C('g.thumbCenter("T")'), L1: await C('g.zoneCenter("L1")'), L2: await C('g.zoneCenter("L2")'), blow: await C('g.blowCenter()') };
            await run('(window.__clStamp = Object.getOwnPropertyDescriptor(Event.prototype, "timeStamp"), true)');
            try {
                for (const [label, add] of [['從 1970 年算起', 'performance.timeOrigin'], ['早 5 秒', '-5000'], ['晚 5 秒', '5000']]) {
                    await run('(Object.defineProperty(Event.prototype, "timeStamp", { configurable: true, get() { return __clStamp.get.call(this) + (' + add + '); } }), true)');
                    const books = [newBook(label + '落下', 2, 10), newBook(label + '放開', 2, 10)], start = await nf.ready();
                    if (start) { why.push(label + '：' + start); continue; }
                    while (books.some(openBook) && books.every(b => b.tried < b.max) && why.length < 3) for (const down of [true, false]) {
                        const book = books[down ? 0 : 1], b = await mark();
                        await Promise.all(nf.acts(down).map(a => a[1]()));
                        await sleep(220);
                        const r = await since(b);
                        if (!tally(book, premise(evTimes(r).map((t, i) => (isNaN(t) ? t : r.ev[i][3]))))) continue;
                        const bad = wrongs(r, down ? 'B♭4' : 'B4', down ? 'B4' : 'B♭4');
                        if (r.clock !== 'now') bad.push('等手指的時鐘是 ' + r.clock + '（要 now）');
                        if (r.log.some(e => Math.abs(e.t - e.at) > 2)) bad.push('等手指的時間不是現在的時間：' + JSON.stringify(r.log));
                        if (r.holds) bad.push('多等了 ' + r.holds + ' 次');
                        why.push(...bad.map(x => book.name + '第 ' + book.tried + ' 次：' + x));
                    }
                    await tAllUp(); await sleep(60); await quietAll();
                    // 混用：真的手指吹 D4，看不見的手指按 L3 → C4，再放開 → D4
                    await tDown(1, at.T); await tDown(2, at.L1); await tDown(3, at.L2); await tDown(4, at.blow); await sleep(200);
                    const seen = [await C('g.state.name')];
                    await C('g.press("mix", ' + l3.x + ', ' + l3.y + ')'); await sleep(200); seen.push(await C('g.voice.info.lastFreq.toFixed(1)'));
                    await C('g.release("mix")'); await sleep(200); seen.push(await C('g.voice.info.lastFreq.toFixed(1)'));
                    if (seen.join() !== 'D4,233.1,261.6') why.push(label + '混用看不見的手指：' + seen.join(' → ') + '（要 D4 → 233.1 → 261.6）');
                    await tAllUp(); await sleep(60); await quietAll();
                    lines.push(books.map(bookText).join('｜'));
                    why.push(...books.flatMap(bookWhy));
                }
            } finally {
                await run('(Object.defineProperty(Event.prototype, "timeStamp", __clStamp), delete window.__clStamp, true)');
            }
            lines.forEach(x => say('      ' + x));
            if (why.length) return why.slice(0, 6).join('；');
            // 換回來之後又用事件時間
            const start = await nf.ready(), clock = await C('g.state.settle.clock');
            await tAllUp(); await sleep(60); await quietAll();
            if (start) return start;
            if (clock !== 'event') return '時鐘正常的時候沒有用事件自己的時間（' + clock + '）';
        });
        await step('clarinet', '認不得的指法（T＋L2）：只有氣聲（tone false、air > 0）、畫面寫「？」和「最接近：…」；連奏中變認不得再變回來＝淡成氣聲再滑回來、不重新起音', async () => {
            await quietAll();
            const r = await run(`(async () => {
                const g = __g34.screens.clarinet.game, wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
                g.finger('T L2', true); await wait(150);
                out.alone = { tone: g.voice.info.tone, air: g.voice.info.air, hint: g.state.hint, name: g.state.name, note: g.state.note, breath: g.state.breath };
                g.finger('T L1 L2', undefined); await wait(150);
                const a0 = g.voice.info.attacks;
                out.known = { name: g.state.name, tone: g.voice.info.tone };
                g.finger('T L2', undefined); await wait(150);
                out.mid = { tone: g.voice.info.tone, air: g.voice.info.air, hint: g.state.hint };
                g.finger('T L1 L2', undefined); await wait(150);
                out.back = { name: g.state.name, tone: g.voice.info.tone, attacks: g.voice.info.attacks - a0 };
                g.finger('T L2', false);
                return out; })()`);
            await rafTwice(); await sleep(80);
            const shown = await C('g.state.shown');
            say('      ' + JSON.stringify(r.alone) + '｜畫面 ' + JSON.stringify(shown) + '｜連奏 ' + JSON.stringify([r.known, r.mid, r.back]));
            const why = [];
            if (r.alone.tone !== false || !(r.alone.air > 0) || !r.alone.breath) why.push('認不得時：' + JSON.stringify(r.alone));
            if (!r.alone.hint || r.alone.hint.indexOf('最接近') !== 0 || r.alone.note !== null || r.alone.name !== '？') why.push('提示：' + JSON.stringify(r.alone));
            if (shown.big !== '？' || !shown.hint) why.push('畫面：' + JSON.stringify(shown));
            if (r.known.name !== 'D4' || !r.known.tone) why.push('換成 D4 沒有音：' + JSON.stringify(r.known));
            if (r.mid.tone !== false || !(r.mid.air > 0) || !r.mid.hint) why.push('連奏中變認不得：' + JSON.stringify(r.mid));
            if (!r.back.tone || r.back.attacks !== 0) why.push('變回來：' + JSON.stringify(r.back));
            if (why.length) return why.join('；');
        });
        await step('clarinet', '認不得的指法帶提示（截圖用：T＋L2 按著出聲）', async () => {
            await C('g.finger("T L2", true)');
            await sleep(150); await rafTwice(); await sleep(100);
            const s = await C('g.state');
            if (s.known || !s.breath) return '狀態：' + JSON.stringify({ known: s.known, breath: s.breath });
            return lay();
        });
        await step('clarinet', '左拇指在長條上由 T 那一頭滑到 R 那一頭（直式是往下滑；真的觸控）→ 按著的依序是 {T}、{T,REG}、{REG}', async () => {
            await quietAll();
            const a = await C('g.thumbCenter("T")'), b = await C('g.thumbCenter("T+REG")'), c = await C('g.thumbCenter("REG")');
            const seq = [];
            await tDown(1, a); await sleep(30);
            seq.push(await C('g.state.pressed.slice().sort().join("+")'));
            for (let k = 1; k <= 4; k++) await tMove(1, { x: a.x + (b.x - a.x) * k / 4, y: a.y + (b.y - a.y) * k / 4 });
            await sleep(30);
            seq.push(await C('g.state.pressed.slice().sort().join("+")'));
            for (let k = 1; k <= 4; k++) await tMove(1, { x: b.x + (c.x - b.x) * k / 4, y: b.y + (c.y - b.y) * k / 4 });
            await sleep(30);
            seq.push(await C('g.state.pressed.slice().sort().join("+")'));
            const thumb = await C('g.state.thumb');
            await tAllUp(); await sleep(40);
            const left = await C('g.state.pressed.length');
            say('      ' + seq.join(' → ') + '｜長條 ' + JSON.stringify(thumb) + '｜放開後 ' + left);
            if (seq.join(' → ') !== 'T → REG+T → REG') return '按著的依序是 ' + seq.join(' → ');
            if (left) return '放開後還按著 ' + left;
        });
        await step('clarinet', '出聲黏住（真的觸控）：從出聲開始的手指滑出圓圈、滑到左上角還在吹；別的手指滑不進出聲', async () => {
            await quietAll();
            await C('g.finger("T L1", false)');
            const b = await C('g.blowCenter()'), far = await C('g.blankPoint()'), l3 = await C('g.zoneCenter("R3")');
            await tDown(5, b); await sleep(60);
            const on = await C('g.state.breath');
            for (let k = 1; k <= 6; k++) await tMove(5, { x: b.x + (far.x - b.x) * k / 6, y: b.y + (far.y - b.y) * k / 6 });
            await sleep(60);
            const still = await C('({ breath: g.state.breath, tone: g.voice.info.tone, fingers: g.state.fingers.map(f => f.zone) })');
            await tUp(5); await sleep(60);
            const off = await C('({ breath: g.state.breath, v: g.voice.info.voices })');
            // 從 R3 滑進出聲的手指不算在吹
            await tDown(6, l3); await sleep(30);
            for (let k = 1; k <= 6; k++) await tMove(6, { x: l3.x + (b.x - l3.x) * k / 6, y: l3.y + (b.y - l3.y) * k / 6 });
            await sleep(60);
            const slid = await C('({ breath: g.state.breath, zone: g.state.fingers.filter(f => f.type === "touch").map(f => f.zone) })');
            await tAllUp(); await sleep(40);
            await C('g.releaseAll()');
            say('      按下 ' + on + '｜滑出去 ' + JSON.stringify(still) + '｜放開 ' + JSON.stringify(off) + '｜從 R3 滑進來 ' + JSON.stringify(slid));
            const why = [];
            if (!on || !still.breath || !still.tone) why.push('滑出圓圈就不吹了：' + JSON.stringify(still));
            if (off.breath || off.v) why.push('放開還在吹：' + JSON.stringify(off));
            if (slid.breath) why.push('從 R3 滑進出聲也算在吹了');
            if (why.length) return why.join('；');
        });
        await step('clarinet', '兩根手指壓同一個孔（L1）：只算按著一次，兩根都放開才算放開', async () => {
            await quietAll();
            const r = await run(`(() => { const g = __g34.screens.clarinet.game, c = g.zoneCenter('L1'), out = {}, t0 = performance.now();
                g.press('a', c.x, c.y); out.one = g.state.pressed.slice();
                g.press('b', c.x + 5, c.y + 5); out.two = g.state.pressed.slice(); out.moves = g.state.settle.moves.filter(m => m.t >= t0).length;
                g.release('a'); out.left = g.state.pressed.slice();
                g.release('b'); out.none = g.state.pressed.slice();
                return out; })()`);
            say('      ' + JSON.stringify(r));
            if (r.one.join() !== 'L1' || r.two.join() !== 'L1' || r.moves !== 1) return '兩根手指：' + JSON.stringify(r);
            if (r.left.join() !== 'L1') return '放開一根就不算按著了：' + JSON.stringify(r.left);
            if (r.none.length) return '兩根都放開還按著：' + JSON.stringify(r.none);
        });
        await step('clarinet', 'touchCancel → 0.2 秒內全部放開、沒聲音；window 失焦一樣；visibilitychange 變 hidden 一樣', async () => {
            await quietAll();
            const why = [];
            const b = await C('g.blowCenter()'), l1 = await C('g.zoneCenter("L1")'), t = await C('g.thumbCenter("T")');
            await tDown(1, t); await tDown(2, l1); await sleep(60); await tDown(3, b); await sleep(150);
            const held = await C('({ f: g.state.fingers.length, breath: g.state.breath, tone: g.voice.info.tone })');
            await tCancel(); await sleep(200);
            const c = await C('({ v: g.voice.info.voices, f: g.state.fingers.length, p: g.state.pressed.length, breath: g.state.breath, cancels: g.state.pad.cancels })');
            if (held.f !== 3 || !held.breath || !held.tone) why.push('取消之前：' + JSON.stringify(held));
            if (c.v || c.f || c.p || c.breath) why.push('touchCancel 之後 ' + JSON.stringify(c));
            const r = await run(`(async () => { const g = __g34.screens.clarinet.game, out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
                g.finger('T L1 L2', true); await wait(120);
                out.beforeBlur = { breath: g.state.breath, f: g.state.fingers.length };
                window.dispatchEvent(new Event('blur')); await wait(200);
                out.blur = { v: g.voice.info.voices, f: g.state.fingers.length, breath: g.state.breath };
                g.finger('T L1 L2', true); await wait(120);
                out.beforeHidden = { breath: g.state.breath, f: g.state.fingers.length };
                Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
                Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
                document.dispatchEvent(new Event('visibilitychange'));
                delete document.visibilityState; delete document.hidden;
                await wait(200);
                out.hidden = { v: g.voice.info.voices, f: g.state.fingers.length, breath: g.state.breath, why: g.state.pad.lastAllOff, still: document.hidden };
                return out; })()`);
            say('      cancel ' + JSON.stringify(c) + '｜' + JSON.stringify(r));
            if (!r.beforeBlur.breath || r.blur.v || r.blur.f || r.blur.breath) why.push('失焦：' + JSON.stringify(r));
            if (!r.beforeHidden.breath || r.hidden.v || r.hidden.f || r.hidden.breath || r.hidden.why !== 'hidden') why.push('變 hidden：' + JSON.stringify(r.hidden));
            if (r.hidden.still) why.push('假的 hidden 沒有收回來');
            if (why.length) return why.join('；');
        });
        await step('clarinet', '只有一根手指收到 pointercancel（真的觸控按著四根）→ 全部放開、聲音停（不是只放開那一根）', async () => {
            await quietAll();
            const b = await C('g.blowCenter()'), l1 = await C('g.zoneCenter("L1")'), l2 = await C('g.zoneCenter("L2")'), t = await C('g.thumbCenter("T")');
            await tDown(1, t); await tDown(2, l1); await tDown(3, l2); await sleep(60); await tDown(4, b); await sleep(150);
            const held = await C('({ f: g.state.fingers.filter(f => f.type === "touch").map(f => ({ id: f.id, zone: f.zone })), breath: g.state.breath, tone: g.voice.info.tone, cancels: g.state.pad.cancels })');
            const victim = held.f.filter(f => f.zone === 'L1')[0];
            let after = null;
            if (victim) {
                after = await run(`(async () => { const g = __g34.screens.clarinet.game;
                    window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: ${victim.id}, pointerType: 'touch', isPrimary: false, bubbles: true }));
                    await new Promise(r => setTimeout(r, 200));
                    return { f: g.state.fingers.length, p: g.state.pressed.length, breath: g.state.breath, v: g.voice.info.voices, tone: g.voice.info.tone, why: g.state.pad.lastAllOff, cancels: g.state.pad.cancels }; })()`);
            }
            await tAllUp(); await sleep(60); await quietAll();
            say('      按著 ' + JSON.stringify(held) + '｜對 L1 那一根發 pointercancel 之後 ' + JSON.stringify(after));
            if (held.f.length !== 4 || !held.breath || !held.tone) return '取消之前：' + JSON.stringify(held);
            if (!victim) return '找不到按在 L1 的那一根';
            if (after.f || after.p || after.breath || after.v || after.tone) return '只取消一根之後還有 ' + JSON.stringify(after);
            if (after.why !== 'cancel' || after.cancels !== held.cancels + 1) return '不是 pointercancel 放開的：' + JSON.stringify(after);
        });
        await step('clarinet', '認不得時提示的方向：多按一個鍵寫「多按了 ○○」、少按一個鍵寫「少按了 ○○」，鍵名對', async () => {
            await quietAll();
            const r = await run(`(async () => {
                const { keyName } = await import('/src/modules/grade34/music/clarinetdata.js');
                const g = __g34.screens.clarinet.game, out = {};
                g.finger('T L1 L2 L3 SK1', false); out.extra = { hint: g.state.hint, known: g.state.known };
                g.finger('T L1 L3', false); out.missing = { hint: g.state.hint, known: g.state.known };
                out.wantExtra = 'C4（多按了 ' + keyName('SK1') + '）';
                out.wantMissing = 'C4（少按了 ' + keyName('L2') + '）';
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                out.shown = g.state.shown.hint;
                g.releaseAll();
                return out; })()`);
            say('      多按：' + r.extra.hint + '｜少按：' + r.missing.hint);
            const why = [];
            if (r.extra.known || r.extra.hint.indexOf('最接近：' + r.wantExtra) !== 0) why.push('多按一個鍵（T L1 L2 L3 ＋側鍵 1）提示是「' + r.extra.hint + '」（要以「最接近：' + r.wantExtra + '」開頭）');
            if (r.missing.known || r.missing.hint.indexOf('最接近：' + r.wantMissing) !== 0) why.push('少按一個鍵（T L1 L3）提示是「' + r.missing.hint + '」（要以「最接近：' + r.wantMissing + '」開頭）');
            if (r.shown !== r.missing.hint) why.push('畫面上的提示是「' + r.shown + '」');
            if (why.length) return why.join('；');
        });
        await step('clarinet', '靠容錯才認得的按法（T L1 L2 L3 ＋右小指 G♯、A ＋R1 R2 R3）寫「指法未核對」；基本指法（D4、C4）不寫', async () => {
            await quietAll();
            const r = await run(`(async () => {
                const g = __g34.screens.clarinet.game, raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), out = [];
                for (const ids of ['T L1 L2 L3 RP_GS', 'A R1 R2 R3', 'T L1 L2', 'T L1 L2 L3']) {
                    g.finger(ids, false); await raf();
                    const s = g.state; out.push({ ids, name: s.name, rules: s.note ? s.note.rules : null, hint: s.hint, shown: s.shown.hint });
                }
                g.releaseAll();
                return out; })()`);
            say('      ' + r.map(x => x.ids + '＝' + x.name + '（' + (x.rules || []).join(',') + '）「' + x.hint + '」').join('｜'));
            const why = [];
            for (const x of r.slice(0, 2)) if (!x.rules || !x.rules.length || x.hint !== '指法未核對' || x.shown !== '指法未核對') why.push(x.ids + '：' + JSON.stringify(x));
            for (const x of r.slice(2)) if (x.hint || x.shown) why.push(x.ids + ' 是基本指法卻寫「' + (x.hint || x.shown) + '」');
            if (why.length) return why.join('；');
        });
        await step('clarinet', '最下面 4% 按下去（真的觸控，吹嘴的正下方、裝置下緣）：不收（ignored 加一）、沒有手指、沒有聲音', async () => {
            await quietAll();
            const p = await run(`(() => { const g = __g34.screens.clarinet.game, w = g.edgePoint(7.2, 0.02);
                return { x: w.x, y: w.y, ignored: g.state.pad.ignored, a: g.voice.info.attacks }; })()`);
            await tDown(7, p); await sleep(80);
            const mid = await C('({ f: g.state.fingers.length, breath: g.state.breath, v: g.voice.info.voices, a: g.voice.info.attacks, ignored: g.state.pad.ignored })');
            await tUp(7); await sleep(40);
            say('      點在 ' + Math.round(p.x) + ',' + Math.round(p.y) + '｜' + JSON.stringify(mid) + '（之前 ignored ' + p.ignored + '）');
            if (mid.ignored !== p.ignored + 1) return 'ignored ' + p.ignored + '→' + mid.ignored + '（要加一）';
            if (mid.f || mid.breath || mid.v || mid.a !== p.a) return '最下面 4% 的手指被收了：' + JSON.stringify(mid);
        });
        await step('clarinet', '最下面 4% 不接手指、區外和上方列的手指不做任何事', async () => {
            const r = await run(`(() => { const g = __g34.screens.clarinet.game;
                const bottom = g.edgePoint(12.4, 0.02);
                g.press('p', bottom.x, bottom.y); const low = g.state.fingers.length; g.release('p');
                const out = g.blankPoint(); g.press('q', out.x, out.y); const blank = g.state.fingers.length; g.release('q');
                const n = g.buttonCenter('Names'); g.press('r', n.x, n.y); const btn = g.state.fingers.length; g.release('r');
                return { low, blank, btn, breath: g.state.breath, pressed: g.state.pressed.length }; })()`);
            if (r.low || r.blank || r.btn || r.breath || r.pressed) return JSON.stringify(r);
        });
        await step('clarinet', '按著 C4 出聲（截圖用：拇指 T、左手三孔填色、大字 C4）', async () => {
            await quietAll();
            const r = await run(`(async () => { const g = __g34.screens.clarinet.game; g.finger('T L1 L2 L3', true); await new Promise(r => setTimeout(r, 150)); const s = g.state; return { name: s.name, real: s.real, breath: s.breath, tone: g.voice.info.tone }; })()`);
            await rafTwice(); await sleep(100);
            if (r.name !== 'C4' || !r.breath || !r.tone) return JSON.stringify(r);
            return lay();
        });
        await step('clarinet', '按著 C5 出聲（截圖用：孔填色、大字 C5、實際音高 B♭4、五線譜上有音）', async () => {
            await quietAll();
            const r = await run(`(async () => { const g = __g34.screens.clarinet.game; g.finger('T L1 L2 L3 R1 R2 R3 LP_F REG', true); await new Promise(r => setTimeout(r, 150)); const s = g.state; return { name: s.name, real: s.real, breath: s.breath, tone: g.voice.info.tone }; })()`);
            await rafTwice(); await sleep(100);
            const shown = await C('g.state.shown');
            say('      ' + JSON.stringify(r) + '｜畫面 ' + JSON.stringify(shown));
            if (r.name !== 'C5' || shown.big !== 'C5' || r.real !== '實際音高 B♭4' || !r.breath || !r.tone) return JSON.stringify([r, shown]);
            return lay();
        });
        await step('clarinet', '切音名 → 大字和小指鍵的字換成 Do Re Mi、prefs 裡是 solfege；切回 C D E', async () => {
            await finger.tap(await C('g.buttonCenter("Names")'));
            await sleep(120); await rafTwice(); await sleep(60);
            const s = await run('({ st: __g34.screens.clarinet.game.state, stored: localStorage.getItem("babyapp.g34.noteNames") })');
            await finger.tap(await C('g.buttonCenter("Names")'));
            await sleep(120); await rafTwice(); await sleep(60);
            const back = await C('({ names: g.state.names, big: g.state.shown.big, e: g.state.keyWords.LP_E })');
            await quietAll();
            say('      ' + s.st.names + '：' + s.st.shown.big + '、' + s.st.real + '、左小指 E/B 寫 ' + s.st.keyWords.LP_E + '、A 鍵寫 ' + s.st.keyWords.A + '｜切回 ' + JSON.stringify(back));
            const why = [];
            if (s.st.names !== 'solfege' || s.stored !== 'solfege') why.push('切了之後 ' + s.st.names + '／存的 ' + s.stored);
            if (s.st.shown.big !== 'Do5' || s.st.real !== '實際音高 Si♭4' || s.st.keyWords.LP_E !== 'Mi/Si' || s.st.keyWords.A !== 'La') why.push('字是 ' + JSON.stringify([s.st.shown.big, s.st.real, s.st.keyWords]));
            if (back.names !== 'abc' || back.big !== 'C5' || back.e !== 'E/B') why.push('切回去：' + JSON.stringify(back));
            if (why.length) return why.join('；');
            return lay();
        });
        await step('clarinet', '說明面板打開（點「？」）：有單簧管那一條、按著的先放開、版面沒問題、面板開著時不收手指', async () => {
            await C('g.finger("T L1 L2", true)');
            await sleep(100);
            await finger.tap(await C('g.buttonCenter("Help")'));
            await sleep(200);
            const text = await run('(async () => { const m = await import("/src/modules/grade34/screens/instrumentui.js"); return m.helpLines("clarinet"); })()');
            const r = await run(`(() => { const g = __g34.screens.clarinet.game, c = g.zoneCenter('L1'); const before = g.state;
                g.press('h', c.x, c.y); const after = g.state.fingers.length; g.release('h');
                return { open: before.helpOpen, fingers: before.fingers.length, breath: before.breath, v: g.voice.info.voices, accepted: after }; })()`);
            await rafTwice(); await sleep(80);
            say('      ' + JSON.stringify(r) + '｜說明 ' + text.length + ' 條');
            if (!r.open) return '「？」點了面板沒開';
            if (r.fingers || r.breath || r.v) return '開面板之後還按著：' + JSON.stringify(r);
            if (r.accepted) return '面板開著時還收手指';
            if (!text.some(t => t.indexOf('貝姆式') >= 0) || !text.some(t => t.indexOf('拇指') >= 0 && t.indexOf('三段') >= 0)) return '說明裡沒有單簧管那幾條';
            return lay();
        });
        await step('clarinet', '說明面板關掉（點 ✕）', async () => {
            await finger.tap(await C('g.buttonCenter("HelpClose")'));
            await sleep(150);
            if (await C('g.state.helpOpen')) return '點 ✕ 面板沒關';
        });
        await step('clarinet', '語音和音效兩個都關才靜音、上方列出現那一行小字；開一個就沒事', async () => {
            const r = await run(`(async () => { const { AppSettings } = await import('/src/core/settings.js'); const g = __g34.screens.clarinet.game;
                const v0 = AppSettings.voiceEnabled, s0 = AppSettings.sfxEnabled, set = (k, val) => { if (AppSettings[k] !== val) AppSettings[k] = val; };
                set('voiceEnabled', false); set('sfxEnabled', true); const one = { muted: g.state.muted, shown: g.state.muteShown };
                set('sfxEnabled', false); const both = { muted: g.state.muted, shown: g.state.muteShown, bus: g.bus && g.bus.muted, problems: g.layout().problems };
                set('voiceEnabled', v0); set('sfxEnabled', s0); const back = { muted: g.state.muted, shown: g.state.muteShown };
                return { one, both, back }; })()`);
            say('      ' + JSON.stringify(r));
            if (r.one.muted || r.one.shown) return '只關語音就靜音了：' + JSON.stringify(r.one);
            if (!r.both.muted || !r.both.shown || r.both.bus !== true) return '兩個都關：' + JSON.stringify(r.both);
            if (r.both.problems.length) return '靜音小字出現時版面：' + r.both.problems.join('；');
            if (r.back.shown) return '設定回來之後小字還在';
        });
        // ----- 孔旁邊的手指字、電腦鍵盤（測試用：真的鍵盤事件） -----
        await step('clarinet', '手指字：六個孔旁邊寫食／中／無名、小指兩組有「左小指」「右小指」、拇指和出聲有「左拇指」「右拇指」、兩半邊有「左手」「右手」；沒按過鍵盤沒有字母', async () => {
            await quietAll();
            await rafTwice();
            const s = await C('({ f: g.state.fingerLabels, cap: g.state.captions, hints: g.state.keyHints, kb: g.state.keyboard })');
            say('      ' + JSON.stringify(s.f) + '｜' + s.cap.join(' '));
            const why = [];
            const want = { L1: '食', L2: '中', L3: '無名', R1: '食', R2: '中', R3: '無名' };
            for (const id in want) if (s.f[id] !== want[id]) why.push(id + ' 寫「' + s.f[id] + '」（要「' + want[id] + '」）');
            for (const w of ['左手', '右手', '左小指', '右小指', '左拇指', '右拇指']) if (s.cap.filter(c => c === w).length !== 1) why.push('「' + w + '」有 ' + s.cap.filter(c => c === w).length + ' 個');
            if (!s.kb.listening) why.push('鍵盤層沒在聽');
            if (s.kb.seen || Object.keys(s.hints).length) why.push('還沒按過鍵盤就有字母：' + JSON.stringify(s.hints));
            if (why.length) return why.join('；');
            return lay();
        });
        const freqOf = midi => 440 * Math.pow(2, (midi - 69) / 12);
        await step('clarinet', '鍵盤：C＋F＋D＋S＋空白鍵＝譜上 C4（實際 B♭3）；放開 S 變 D4 是滑過去、不重新起音；放開空白鍵就停', async () => {
            await quietAll();
            const a0 = await C('({ a: g.state.attacks, gl: g.state.glides })');
            await keysDown(['KeyC', 'KeyF', 'KeyD', 'KeyS']); await sleep(120);
            await keyEv(true, 'Space'); await sleep(150);
            const c4 = await C('({ name: g.state.name, sm: g.state.soundingMidi, f: g.voice.info.lastFreq, tone: g.voice.info.tone, a: g.state.attacks, keys: g.state.keys, pressed: g.state.pressed, hints: g.state.keyHints })');
            await keyEv(false, 'KeyS'); await sleep(150);
            const d4 = await C('({ name: g.state.name, sm: g.state.soundingMidi, f: g.voice.info.lastFreq, a: g.state.attacks, gl: g.state.glides })');
            await keyEv(false, 'Space'); await sleep(120);
            const off = await C('({ breath: g.state.breath, tone: g.voice.info.tone })');
            await keysUp(['KeyC', 'KeyF', 'KeyD']); await sleep(60);
            await rafTwice();
            say('      C4 ' + JSON.stringify({ name: c4.name, f: c4.f.toFixed(2), keys: c4.keys }) + '｜D4 ' + JSON.stringify({ name: d4.name, f: d4.f.toFixed(2), glides: d4.gl - a0.gl }) + '｜字母 ' + JSON.stringify(c4.hints));
            const why = [];
            if (c4.sm !== 60 || !c4.tone || Math.abs(c4.f / freqOf(58) - 1) > 0.005 || c4.a !== a0.a + 1) why.push('C4：' + JSON.stringify(c4));
            if (c4.pressed.slice().sort().join() !== 'L1,L2,L3,T') why.push('按著的是 ' + c4.pressed.join(','));
            if (d4.sm !== 62 || Math.abs(d4.f / freqOf(60) - 1) > 0.005 || d4.a !== c4.a || d4.gl < a0.gl + 1) why.push('D4：' + JSON.stringify(d4));
            if (off.breath || off.tone) why.push('放開空白鍵還在吹');
            if (c4.hints.BLOW !== '空白鍵' || c4.hints.L1 !== 'F' || c4.hints['THUMB:1'] !== 'C+V' || c4.hints.RP_E !== '/' || Object.keys(c4.hints).length !== 26) why.push('字母：' + JSON.stringify(c4.hints));
            if (why.length) return why.join('；');
            return lay();
        });
        await step('clarinet', '鍵盤：只按空白鍵＝G4；R＋V＋空白鍵＝B♭4；放開全停', async () => {
            await quietAll();
            await keyEv(true, 'Space'); await sleep(150);
            const g4 = await C('({ sm: g.state.soundingMidi, f: g.voice.info.lastFreq })');
            await keyEv(false, 'Space'); await sleep(100);
            await keysDown(['KeyR', 'KeyV']); await sleep(120);
            await keyEv(true, 'Space'); await sleep(150);
            const bb = await C('({ sm: g.state.soundingMidi, f: g.voice.info.lastFreq, thumb: g.state.thumb })');
            await keyEv(false, 'Space'); await keysUp(['KeyR', 'KeyV']); await sleep(120);
            const end = await C('({ breath: g.state.breath, keys: g.state.keys, pressed: g.state.pressed })');
            say('      G4 ' + JSON.stringify(g4) + '｜B♭4 ' + JSON.stringify(bb) + '｜放開 ' + JSON.stringify(end));
            const why = [];
            if (g4.sm !== 67 || Math.abs(g4.f / freqOf(65) - 1) > 0.005) why.push('只按空白鍵：' + JSON.stringify(g4));
            if (bb.sm !== 70 || Math.abs(bb.f / freqOf(68) - 1) > 0.005) why.push('R＋V：' + JSON.stringify(bb));
            if (end.breath || end.keys.length || end.pressed.length) why.push('放開之後 ' + JSON.stringify(end));
            if (why.length) return why.join('；');
        });
        await step('clarinet', '鍵盤和手指混用：手指按 L1、鍵盤按 C D S＋空白鍵 → 一樣是 C4', async () => {
            await quietAll();
            const l1 = await C('g.zoneCenter("L1")');
            await C(`g.press('mix', ${l1.x}, ${l1.y})`);
            await keysDown(['KeyC', 'KeyD', 'KeyS']); await sleep(120);
            await keyEv(true, 'Space'); await sleep(150);
            const r = await C('({ sm: g.state.soundingMidi, f: g.voice.info.lastFreq, pressed: g.state.pressed, fingers: g.state.fingers.length, keys: g.state.keys })');
            await keyEv(false, 'Space'); await keysUp(['KeyC', 'KeyD', 'KeyS']);
            await C(`g.release('mix')`); await sleep(100);
            const end = await C('({ breath: g.state.breath, pressed: g.state.pressed })');
            say('      ' + JSON.stringify(r));
            if (r.sm !== 60 || Math.abs(r.f / freqOf(58) - 1) > 0.005 || r.fingers !== 1) return '混用：' + JSON.stringify(r);
            if (end.breath || end.pressed.length) return '放開之後 ' + JSON.stringify(end);
        });
        await step('clarinet', '鍵盤：吹著的時候 window 失焦 → 全部放開、沒聲音；說明面板開著時按空白鍵不出聲', async () => {
            await quietAll();
            await keysDown(['KeyC', 'KeyF']); await keyEv(true, 'Space'); await sleep(150);
            const before = await C('({ breath: g.state.breath, keys: g.state.keys.length })');
            await run('(window.dispatchEvent(new Event("blur")), true)');
            await sleep(200);
            const after = await C('({ breath: g.state.breath, keys: g.state.keys, pressed: g.state.pressed, v: g.voice.info.voices, why: g.state.keyboard.stats.lastAllOff })');
            await keyEv(false, 'Space'); await keysUp(['KeyC', 'KeyF']);
            const late = await C('({ pressed: g.state.pressed, keys: g.state.keys, breath: g.state.breath })');
            await finger.tap(await C('g.buttonCenter("Help")'));
            await sleep(200);
            const a0 = await C('g.state.attacks');
            await keyEv(true, 'Space'); await sleep(150);
            const help = await C('({ open: g.state.helpOpen, breath: g.state.breath, a: g.state.attacks, keys: g.state.keys })');
            await keyEv(false, 'Space');
            await finger.tap(await C('g.buttonCenter("HelpClose")'));
            await sleep(150);
            say('      之前 ' + JSON.stringify(before) + '｜失焦 ' + JSON.stringify(after) + '｜晚到的放開 ' + JSON.stringify(late) + '｜面板開著 ' + JSON.stringify(help));
            const why = [];
            if (!before.breath || before.keys !== 3) why.push('失焦之前：' + JSON.stringify(before));
            if (after.breath || after.keys.length || after.pressed.length || after.v || after.why !== 'blur') why.push('失焦之後：' + JSON.stringify(after));
            if (late.pressed.length || late.keys.length || late.breath) why.push('晚到的放開：' + JSON.stringify(late));
            if (!help.open || help.breath || help.a !== a0 || help.keys.length) why.push('面板開著：' + JSON.stringify(help));
            if (await C('g.state.helpOpen')) why.push('面板沒關');
            if (why.length) return why.join('；');
        });
        await step('clarinet', '鍵盤：按著 C F D S＋空白鍵（截圖用：字母提示、孔填色、C4）', async () => {
            await quietAll();
            await keysDown(['KeyC', 'KeyF', 'KeyD', 'KeyS']); await sleep(100);
            await keyEv(true, 'Space'); await sleep(150);
            await rafTwice(); await sleep(150);
            const r = await C('({ name: g.state.name, p: g.layout().problems })');
            if (r.name !== 'C4') return '寫的是 ' + r.name;
            if (r.p.length) return '版面：' + r.p.join('；');
        });
        await step('clarinet', '鍵盤：放開截圖用的鍵', async () => {
            await keyEv(false, 'Space'); await keysUp(['KeyC', 'KeyF', 'KeyD', 'KeyS']); await sleep(100);
            const r = await C('({ keys: g.state.keys, breath: g.state.breath })');
            if (r.keys.length || r.breath) return JSON.stringify(r);
        });
        // ----- 方向與大小（2026-12-30 直式）：每一步結束時畫面停在那個樣子（--shots 的截圖是那個樣子），下一步再換 -----
        const layText = l => '板子 1 公分＝' + l.scale.toFixed(1) + ' 設計單位、mode ' + l.mode;
        await step('clarinet', '觸控直拿三種大小（768×1024、810×1080、834×1194）：mode 是 portrait、板子是正的、layout().problems 都是空的', async () => {
            const why = [];
            for (const [w, h] of [[768, 1024], [810, 1080], [834, 1194]]) {
                await clarViewport(w, h);
                const l = await C('g.layout()'), o = await C('g.orientation');
                const hole = l.boxes.Zone_L1, side = l.boxes.Zone_SK1;
                say('      ' + w + '×' + h + '：' + layText(l) + '｜L1 觸控 ' + Math.round(hole.x1 - hole.x0) + ' 像素寬、SK1 ' + Math.round(side.x1 - side.x0) + '×' + Math.round(side.y1 - side.y0));
                if (!o.turned || o.mode !== 'portrait' || !o.upright) why.push(w + '×' + h + '：' + JSON.stringify(o));
                if (l.problems.length) why.push(w + '×' + h + '：' + l.problems.join('；'));
            }
            await clarViewport(CLAR_PORTRAIT[0], CLAR_PORTRAIT[1]);
            if (why.length) return why.join('；');
        });
        await step('clarinet', '桌機直的視窗（關觸控模擬、768×1024）：不轉根、照樣是直式、板子是正的、沒有「轉成直的」、layout().problems 是空的', async () => {
            await clarTouch(false);
            await clarViewport(CLAR_PORTRAIT[0], CLAR_PORTRAIT[1]);
            const l = await C('g.layout()'), o = await C('g.orientation'), tp = await run('navigator.maxTouchPoints');
            say('      ' + layText(l) + '｜' + JSON.stringify(o) + '｜maxTouchPoints ' + tp);
            const why = [];
            if (o.turned || o.mode !== 'portrait' || !o.upright) why.push(JSON.stringify(o));
            if (l.boxes.TurnNote) why.push('桌機也出現「轉成直的」');
            if (l.problems.length) why.push(l.problems.join('；'));
            if (why.length) return why.join('；');
        });
        await step('clarinet', '觸控橫拿 1024×768（截圖用）：mode 是 landscape、板子縮小置中、「轉成直的」那一行看得到、真的觸控按 L1 收到 L1', async () => {
            await clarTouch(true);
            await clarViewport(1024, 768);
            await quietAll();
            const l = await C('g.layout()'), o = await C('g.orientation'), c = await C('g.zoneCenter("L1")');
            await tDown(41, c); await sleep(40);
            const got = await C('g.state.fingers.filter(f => f.type === "touch").map(f => f.zone)');
            await tUp(41); await sleep(40);
            say('      ' + layText(l) + '｜' + JSON.stringify(o) + '｜按 L1 收到 ' + JSON.stringify(got));
            const why = [];
            if (o.turned || o.mode !== 'landscape' || !o.upright) why.push(JSON.stringify(o));
            if (!l.boxes.TurnNote) why.push('沒有「轉成直的」那一行');
            if (got.join() !== 'L1') why.push('按 L1 收到 ' + JSON.stringify(got));
            if (l.problems.length) why.push(l.problems.join('；'));
            if (why.length) return why.join('；');
        });
        await step('clarinet', '桌機橫的 1600×900（截圖用：按著 C F D S＋空白鍵＝C4、字母提示）：沒有「轉成直的」、layout().problems 是空的', async () => {
            await clarTouch(false);
            await clarViewport(1600, 900);
            await quietAll();
            await keysDown(['KeyC', 'KeyF', 'KeyD', 'KeyS']); await sleep(100);
            await keyEv(true, 'Space'); await sleep(150);
            await rafTwice(); await sleep(150);
            const l = await C('g.layout()'), o = await C('g.orientation'), r = await C('({ sm: g.state.soundingMidi, name: g.state.name, hints: Object.keys(g.state.keyHints).length })');
            say('      ' + layText(l) + '｜' + JSON.stringify(o) + '｜' + JSON.stringify(r));
            const why = [];
            if (o.turned || o.mode !== 'landscape' || !o.upright) why.push(JSON.stringify(o));
            if (l.boxes.TurnNote) why.push('桌機出現「轉成直的」');
            if (r.sm !== 60 || r.name !== 'C4') why.push('鍵盤 C F D S＋空白鍵是 ' + JSON.stringify(r));
            if (l.problems.length) why.push(l.problems.join('；'));
            if (why.length) return why.join('；');
        });
        await step('clarinet', '桌機橫的：放開截圖用的鍵', async () => {
            await keyEv(false, 'Space'); await keysUp(['KeyC', 'KeyF', 'KeyD', 'KeyS']); await sleep(100);
            const r = await C('({ keys: g.state.keys, breath: g.state.breath })');
            if (r.keys.length || r.breath) return JSON.stringify(r);
        });
        await step('clarinet', '觸控直拿按著四根手指（拇指 T、L1、L2、出聲）時把視窗換成橫的 → 全部放開、沒聲音、Frame 換了方向；再換回直的', async () => {
            await clarTouch(true);
            await clarViewport(CLAR_PORTRAIT[0], CLAR_PORTRAIT[1]);
            await quietAll();
            const t = await C('g.thumbCenter("T")'), l1 = await C('g.zoneCenter("L1")'), l2 = await C('g.zoneCenter("L2")'), b = await C('g.blowCenter()');
            await tDown(1, t); await tDown(2, l1); await tDown(3, l2); await sleep(60); await tDown(4, b); await sleep(200);
            const held = await C('({ f: g.state.fingers.length, breath: g.state.breath, tone: g.voice.info.tone, name: g.state.name, o: g.orientation })');
            await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false });
            await sleep(300);
            await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
            await rafTwice(); await sleep(250);
            const after = await C('({ f: g.state.fingers.length, p: g.state.pressed.length, breath: g.state.breath, v: g.voice.info.voices, tone: g.voice.info.tone, why: g.state.pad.lastAllOff, o: g.orientation, keys: g.state.keys.length })');
            await tAllUp(); await sleep(60);
            await clarViewport(CLAR_PORTRAIT[0], CLAR_PORTRAIT[1]);
            await quietAll();
            const back = await C('({ o: g.orientation, p: g.layout().problems })');
            say('      按著 ' + JSON.stringify(held) + '｜換成橫的之後 ' + JSON.stringify(after) + '｜換回直的 ' + JSON.stringify(back.o));
            const why = [];
            if (held.f !== 4 || !held.breath || !held.tone || held.name !== 'D4' || held.o.mode !== 'portrait') why.push('換之前：' + JSON.stringify(held));
            if (after.f || after.p || after.breath || after.v || after.tone || after.keys) why.push('換成橫的之後還有 ' + JSON.stringify(after));
            if (after.why !== 'orientation') why.push('不是換方向放開的：' + after.why);
            if (after.o.turned || after.o.mode !== 'landscape' || after.o.reframes <= held.o.reframes) why.push('Frame 沒換方向：' + JSON.stringify(after.o));
            if (!back.o.turned || back.o.mode !== 'portrait' || !back.o.upright || back.p.length) why.push('換回直的：' + JSON.stringify(back));
            if (why.length) return why.join('；');
        });
        await step('clarinet', '開關單簧管 20 次（每次都吹一下）：聲部歸零、總線斷乾淨、不再聽手指', async () => {
            await run(`(() => { for (let i = 0; i < 20; i++) { __g34.nav.show('clarinet'); const g = __g34.screens.clarinet.game;
                g.finger('T L1', true); __g34.nav.show('hub'); } return true; })()`);
            const v = await C('({ v: g.voice.info.voices, l: g.state.listening, f: g.state.fingers.length, breath: g.state.breath })');
            const gone = await until(() => run('(async () => { const m = await import("/src/modules/grade34/screens/instrumentui.js"); return m.busCount() === 0; })()'), 3000, 100);
            await run('__g34.nav.show("clarinet")');
            const back = await C('({ name: g.state.name, f: g.state.fingers.length, breath: g.state.breath, l: g.state.listening })');
            if (v.v || v.l || v.f || v.breath) return '關掉之後 ' + JSON.stringify(v);
            if (!gone) return '總線沒斷乾淨';
            if (back.name !== 'G4' || back.f || back.breath || !back.l) return '再打開 ' + JSON.stringify(back);
        });
        await step('clarinet', '「‹ 返回」回營地；離開後聲部歸零、不再聽手指', async () => {
            await finger.tap(await C('g.buttonCenter("Back")'));
            const ok = await until(() => run('__g34.nav.current === "camp"'), 3000, 100);
            if (!ok) return '點返回之後 nav.current 是 ' + (await run('__g34.nav.current'));
            const s = await C('({ v: g.voice.info.voices, l: g.state.listening })');
            if (s.v || s.l) return '回營地之後 ' + JSON.stringify(s);
        }, { layout: false });
    }
    }

    // ---------- 擺設測試模式（?sandbox，2026-12-30）：在裡面做的事都不能留下來 ----------
    // 這一輪要在「真實存檔已經開了同步」的情況下驗（sandbox 照樣啟動同步的話才看得出來），而別的輪的伺服器是 --no-sync，
    // 所以這一輪自己另外開一個帶同步假後端的本機伺服器，資料放這一輪自己的暫存資料夾，走完就關掉、刪掉。
    async function sandboxRound() {
        const syncDir = mkdtempSync(join(tmpdir(), 'g34-sandbox-sync-'));
        const before = site;
        let server = null;
        try {
            server = await startServer(syncDir);
            site = server.url;
            await sandboxSteps(syncDir);
        } finally {
            site = before;
            if (server) server.stop();
            for (let i = 0; i < 20 && existsSync(syncDir); i++) {
                try { rmSync(syncDir, { recursive: true, force: true }); } catch (e) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); }
            }
        }
    }

    async function sandboxSteps(syncDir) {
        if (!(await openRound('sandbox', '?debug', '擺設測試模式（?debug＋同步開著 → ?debug&sandbox → ?debug）'))) return;
        // IndexedDB（檔案櫃 babyapp、同步自己的 babyapp-sync）每個 store 的內容雜湊：Blob、二進位照位元組算，物件照鍵排序
        const IDBSNAP = `(async () => {
            const hex = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
            const enc = async v => {
                if (v instanceof Blob) return 'blob:' + await hex(await v.arrayBuffer());
                if (v instanceof ArrayBuffer) return 'ab:' + await hex(v);
                if (ArrayBuffer.isView(v)) return 'view:' + await hex(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
                if (v && typeof v === 'object') {
                    const parts = [];
                    for (const k of Object.keys(v).sort()) parts.push(JSON.stringify(k) + ':' + await enc(v[k]));
                    return (Array.isArray(v) ? '[' : '{') + parts.join(',') + '}';
                }
                return JSON.stringify(v);
            };
            const names = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).filter(n => n === 'babyapp' || n === 'babyapp-sync').sort() : [];
            const out = {};
            for (const name of names) {
                const db = await new Promise((ok, no) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
                out[name] = {};
                for (const store of [...db.objectStoreNames].sort()) {
                    const rows = await new Promise((ok, no) => {
                        const rq = db.transaction(store, 'readonly').objectStore(store).openCursor();
                        const got = [];
                        rq.onsuccess = () => { const c = rq.result; if (c) { got.push([c.key, c.value]); c.continue(); } else ok(got); };
                        rq.onerror = () => no(rq.error);
                    });
                    const parts = [];
                    for (const [k, v] of rows) parts.push(JSON.stringify(k) + '=' + await enc(v));
                    out[name][store] = rows.length + ':' + await hex(new TextEncoder().encode(parts.join('\\n')));
                }
                db.close();
            }
            return out;
        })()`;
        // 網頁裡：localStorage 的每一個鍵、檔案櫃那一份進度、有哪些 IndexedDB、每個 store 的雜湊（直接讀 localStorage，不經過 prefs，sandbox 時看到的是真的那一份）
        const SNAP = `(async () => {
            const ls = {};
            for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
            let file = null;
            try { const b = await __g34.Store.read('g34/progress.json'); file = b ? await b.text() : null; } catch (e) { file = 'ERR ' + e.message; }
            const dbs = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).sort() : null;
            const idb = await ${IDBSNAP};
            return { ls, file, dbs, idb };
        })()`;
        const CAMP = `(() => { const g = __g34.screens.camp.game;
            return { items: g.items.slice().sort((a, b) => (a.id < b.id ? -1 : 1)), bag: g.bag.slice().sort(), indoor: g.indoor.map(t => t.id).sort(),
                plants: JSON.stringify(g.garden.plants), seeds: g.garden.seeds, hut: g.hutStyle.save, look: JSON.stringify(__g34.Save.look()) }; })()`;
        const diffKeys = (a, b) => {
            const out = [];
            for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) if (a[k] !== b[k]) out.push(k + (k in a ? '' : '（多出來）') + (k in b ? '' : '（不見了）'));
            return out;
        };
        /** IndexedDB 雜湊的差：哪個資料庫的哪個 store 不一樣（only＝只比這幾個資料庫）。 */
        const diffIdb = (a, b, only) => {
            const out = [];
            for (const db of new Set(Object.keys(a).concat(Object.keys(b)))) {
                if (only && only.indexOf(db) < 0) continue;
                const x = a[db] || {}, y = b[db] || {};
                for (const s of new Set(Object.keys(x).concat(Object.keys(y)))) if (x[s] !== y[s]) out.push(db + '/' + s);
            }
            return out;
        };
        /** 同步假後端資料夾：每個檔的路徑、大小、修改時間、內容雜湊（排好序的一串字）。 */
        const dirDigest = dir => {
            const out = [];
            const walk = d => {
                for (const e of readdirSync(d, { withFileTypes: true })) {
                    const p = join(d, e.name);
                    if (e.isDirectory()) { walk(p); continue; }
                    const st = statSync(p);
                    out.push(p.slice(dir.length) + ' ' + st.size + ' ' + Math.round(st.mtimeMs) + ' ' + createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16));
                }
            };
            walk(dir);
            return out.sort();
        };
        const diffLines = (a, b) => {
            const A = new Set(a), B = new Set(b);
            return b.filter(x => !A.has(x)).map(x => '新增或改了 ' + x.split(' ')[0]).concat(a.filter(x => !B.has(x)).map(x => '不見或改了 ' + x.split(' ')[0]));
        };
        const reboot = async query => {
            await send('Page.navigate', { url: site + PATH + query });
            await sleep(500);
            const ok = await until(() => run('!!(window.__c && __c.ready())').catch(() => false), 90000, 200);
            if (!ok) return false;
            if (!(await run('__c.rafRuns()'))) await run('__c.drive()');
            round.seen = 0;
            await until(() => G('g.items.length > 0'), 8000, 100);
            await sleep(2500);          // 開營地那一下會寫的（落下、搬家、檔案櫃）都寫完
            return true;
        };
        const apiCalls = () => [...urls.values()].filter(u => u.indexOf('/api/') >= 0).length;
        /** 標籤本身看不看得到（不靠 boot.js 自己的 label：從節點自己一路查到最上層）。回沒過的原因（空陣列＝好）。 */
        const tagProblems = () => run(`(() => {
            const t = __g34.sandbox.node, W = innerWidth, H = innerHeight, why = [];
            if (!t) return ['沒有標籤'];
            for (let n = t; n; n = n.parent) {
                const name = n.label || n.constructor.name;
                if (n.visible === false) why.push(name + ' visible=false');
                if (n.renderable === false) why.push(name + ' renderable=false');
                if (n._active === false) why.push(name + ' 關著');
                if (!(n.alpha > 0)) why.push(name + ' alpha=' + n.alpha);
            }
            if (!t.activeInHierarchy) why.push('activeInHierarchy 是 false');
            let txt = null;
            const find = n => { if (txt) return; if (n._g && n._g.kind === 'text') { txt = n; return; } for (const c of n.children || []) find(c); };
            find(t);
            if (!txt || !txt._g.text || txt._g.text.indexOf('測試模式') < 0) why.push('標籤沒有字：' + (txt ? txt._g.text : '沒有文字節點'));
            const b = t.getBounds();
            if (!(b.width > 1 && b.height > 1)) why.push('標籤的框沒有大小');
            if (b.x < -0.5 || b.y < -0.5 || b.x + b.width > W + 0.5 || b.y + b.height > H + 0.5) why.push('標籤跑出畫面：' + Math.round(b.x) + ',' + Math.round(b.y) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
            if (b.y + b.height > H * 0.96) why.push('標籤壓到最下面 4%');
            const font = __g34.sandbox.font;
            if (!(font >= 20)) why.push('字只有 ' + font + ' 像素（要 20 以上）');
            return why;
        })()`);
        /** 標籤跟哪些點得到的 Pixi 東西、哪些看得見的字疊在一起（整個畫面那麼大的不算：那是接空白處的）。 */
        const tagOverlaps = () => run(`(() => {
            const t = __g34.sandbox.rect, W = innerWidth, H = innerHeight, hits = [];
            if (!t) return ['沒有標籤'];
            const touch = b => b.width > 0 && b.height > 0 && b.x < t.x1 && b.x + b.width > t.x0 && b.y < t.y1 && b.y + b.height > t.y0;
            const walk = n => {
                if (!n || n.visible === false || n.renderable === false || n._active === false || n.alpha === 0) return;
                if (n._listening && n.eventMode !== 'none' && n.label !== 'SandboxTag') {
                    const b = n.getBounds();
                    if (b.width < W * 0.9 && b.height < H * 0.9 && touch(b)) hits.push(n.label);
                }
                if (n.style && typeof n.text === 'string' && n.text !== '') {      // 任何 Pixi 文字；框是整行，算字的墨的範圍（跟 boot.js 同一個算法）
                    const b = n.getBounds(), dy = b.height * 0.15;
                    if (touch({ x: b.x + 6, y: b.y + dy, width: b.width - 12, height: b.height - 2 * dy })) hits.push('字「' + n.text.slice(0, 12) + '」');
                }
                for (const c of n.children || []) walk(c);
            };
            walk(__g34.screens[__g34.nav.current]);
            return hits;
        })()`);

        let normal = null, camp0 = null, srv0 = null;
        await step('sandbox', '正常模式：記一批過關、開營地、種一朵花、設生字、開同步（建一個家庭並傳上去），拍下 localStorage／檔案櫃／IndexedDB／伺服器資料夾／營地的樣子', async () => {
            await call('seed', false);
            await run('__g34.nav.show("hub"); __g34.nav.show("camp")');
            if (!(await untilG('g.items.length > 0', 5000))) return '營地上沒有擺設';
            const planted = await G('g.garden.seeds > 0 ? g.plant("A0", "tulip") : false');
            note('種花：' + planted);
            await run('__g34.nav.show("words"); __g34.screens.words.game.setWords("原本 字"); __g34.nav.show("camp")');
            // 開同步：照同步頁的做法（Sync.draft → Sync.enable），再跑到好
            const en = await run('(async () => { const c = await __g34.Sync.draft(); return __g34.Sync.enable(c); })()');
            if (!en || !en.ok) return '開同步沒成功：' + JSON.stringify(en);
            // 重開一次正常模式，讓開機那一下會寫的都寫完，拍下的才是「穩定的」那一份
            if (!(await reboot('?debug'))) return '重開正常模式之後營地沒好';
            // 等同步真的停下來：開機延遲 3 秒、存檔延遲 5 秒的那幾輪都跑完，同步自己的 IndexedDB 連兩次一樣才算
            let prevIdb = null;
            for (let i = 0; i < 5; i++) {
                await run('__g34.Sync.run()');
                await until(() => run('__g34.Sync.state === "ok" && !__g34.Sync.busy && __g34.Sync.pending === 0'), 20000, 200);
                await sleep(6500);
                const cur = await run(IDBSNAP);
                if (prevIdb && !diffIdb(prevIdb, cur).length) break;
                prevIdb = cur;
            }
            const st = await run('({ on: __g34.Sync.on, state: __g34.Sync.state, pending: __g34.Sync.pending, busy: __g34.Sync.busy })');
            if (!st.on || st.state !== 'ok' || st.pending || st.busy) return '同步沒有穩定下來：' + JSON.stringify(st);
            normal = await run(SNAP);
            camp0 = await run(CAMP);
            srv0 = dirDigest(syncDir);
            if (await run('__g34.sandbox.on')) return '沒帶參數 __g34.sandbox.on 是 true';
            if (await run('__g34.sandbox.label')) return '沒帶參數也有標籤';
            if (!normal.file) return '檔案櫃裡沒有 g34/progress.json（正常模式應該寫）';
            if (!normal.idb.babyapp || !normal.idb['babyapp-sync']) return 'IndexedDB 少了 babyapp 或 babyapp-sync：' + JSON.stringify(Object.keys(normal.idb));
            if (srv0.length < 2) return '同步假後端的資料夾裡只有 ' + srv0.length + ' 個檔（同步沒有真的傳上去）';
            if (normal.ls['babyapp.g34.words'] !== '原本 字') return '正常模式的生字沒有存進 localStorage：' + normal.ls['babyapp.g34.words'];
            say('      正常：localStorage ' + Object.keys(normal.ls).length + ' 個鍵、地上 ' + camp0.items.length + ' 件、背包 ' + camp0.bag.length + '、花 ' + camp0.plants + '、種子 ' + camp0.seeds + '、同步 ' + st.state + '、伺服器資料夾 ' + srv0.length + ' 個檔');
            if (await run('__g34.sandbox.writes.count') !== 0) return '沒帶參數也算了擋下的寫入';
        });
        if (!normal) return;

        /** 真的那一份有沒有被動到：localStorage、檔案櫃、IndexedDB（含同步自己的）、伺服器資料夾、/api/ 請求。 */
        const untouched = async (api0, label) => {
            const why = [];
            const now = await run(SNAP);
            const d = diffKeys(normal.ls, now.ls);
            if (d.length) why.push(label + ' localStorage 變了：' + d.join('、'));
            if (now.file !== normal.file) why.push(label + ' 檔案櫃的 g34/progress.json 變了');
            if (JSON.stringify(now.dbs) !== JSON.stringify(normal.dbs)) why.push(label + ' IndexedDB 變了：' + JSON.stringify(normal.dbs) + ' → ' + JSON.stringify(now.dbs));
            const di = diffIdb(normal.idb, now.idb);
            if (di.length) why.push(label + ' IndexedDB 內容變了：' + di.join('、'));
            const ds = diffLines(srv0, dirDigest(syncDir));
            if (ds.length) why.push(label + ' 同步伺服器的資料夾變了：' + ds.slice(0, 4).join('、'));
            const calls = apiCalls() - api0;
            if (calls) why.push(label + ' 打了 ' + calls + ' 次 /api/');
            return why;
        };

        let api0 = 0;
        await step('sandbox', '進 ?debug&sandbox：on、標籤在（一路到最上層都看得見）、擺設全部算拿到、原本地上的都還在原來的格子', async () => {
            api0 = apiCalls();
            if (!(await reboot('?debug&sandbox'))) return '?sandbox 開不起來';
            const s = await run(`(async () => { const F = await import('/src/modules/grade34/finds.js');
                return { on: __g34.sandbox.on, label: __g34.sandbox.label, rect: __g34.sandbox.rect, owned: __g34.sandbox.owned,
                    all: F.FINDS.filter(f => f.kind === 'deco').length + F.STARTERS.length, finds: F.ownedFinds(() => 0).length, total: F.FINDS.length,
                    unlocked: __g34.Save.unlocked('route', 20), cleared: __g34.Save.cleared('glyph') }; })()`);
            const c = await run(CAMP);
            say('      ' + JSON.stringify({ owned: s.owned, all: s.all, finds: s.finds + '/' + s.total, rect: s.rect, ground: c.items.length, bag: c.bag.length }));
            const why = [];
            if (!s.on) why.push('__g34.sandbox.on 不是 true');
            if (!s.label) why.push('沒有標籤');
            why.push(...(await tagProblems()));
            if (s.owned !== s.all) why.push('擁有的擺設 ' + s.owned + '（要 ' + s.all + '）');
            if (s.finds !== s.total) why.push('發現 ' + s.finds + '/' + s.total);
            if (!s.unlocked || s.cleared < 99) why.push('關卡沒有全開（unlocked ' + s.unlocked + '、cleared ' + s.cleared + '）');
            const here = {};
            for (const t of c.items) here[t.id] = t.c + ',' + t.r;
            const moved = camp0.items.filter(t => here[t.id] !== t.c + ',' + t.r).map(t => t.id);
            if (moved.length) why.push('原本地上的有 ' + moved.length + ' 件不在原來的格子：' + moved.slice(0, 5).join('、'));
            if (c.items.length + c.bag.length + c.indoor.length !== s.all) why.push('地上 ' + c.items.length + '＋背包 ' + c.bag.length + '＋小屋 ' + c.indoor.length + ' ≠ ' + s.all);
            const over = await tagOverlaps();
            if (over.length) why.push('標籤疊到點得到的東西或字：' + over.join('、'));
            if (why.length) return why.join('；');
        });
        await step('sandbox', '在 sandbox 裡：佈置拿一件擺到地上、放一件進小屋、換牆和地板、拔花又種花、換衣服、過一關、改生字；真的那一份（含同步）一個字都沒動', async () => {
            const why = [];
            await G('g.decorate(true)');
            await G('g.openBag()');
            await sleep(300);
            const overBag = await tagOverlaps();
            if (overBag.length) why.push('背包開著時標籤疊到：' + overBag.join('、'));
            const bag = await G('g.bag');
            if (bag.length < 2) return '背包裡不到兩件（' + bag.length + '）';
            const outId = bag[0];
            const out = await G('g.takeOut(' + JSON.stringify(outId) + ')');
            if (!out || (await run('__g34.Save.where(' + JSON.stringify(outId) + ')')) !== 'ground') why.push('從背包拿出來沒有到地上（' + out + '）');
            await G('g.decorate(false)');
            await G('g.enterHut()');
            await sleep(400);
            const hutId = (await G('g.bag'))[0];
            const inside = await G('g.takeOut(' + JSON.stringify(hutId) + ')');
            if (!inside || (await run('__g34.Save.where(' + JSON.stringify(hutId) + ')')) !== 'hut') why.push('放進小屋沒有成功（' + inside + '、' + (await run('__g34.Save.where(' + JSON.stringify(hutId) + ')')) + '）');
            const overHut = await tagOverlaps();
            if (overHut.length) why.push('小屋裡標籤疊到：' + overHut.join('、'));
            await G('g.setHutStyle(' + JSON.stringify('') + ', ' + JSON.stringify('') + ')');
            const styles = await run(`(async () => { const h = await import('/src/modules/grade34/hutplan.js'); return { w: h.HUT_WALLS.map(x => x.id), f: h.HUT_FLOORS.map(x => x.id) }; })()`);
            await G('g.setHutStyle(' + JSON.stringify(styles.w[styles.w.length - 1]) + ', ' + JSON.stringify(styles.f[styles.f.length - 1]) + ')');
            await G('g.exitHut()');
            await sleep(300);
            const pulled = await G('g.pull("A0")');
            const replant = await G('g.plant("A1", "rose")');
            if (!replant) why.push('種花沒有成功（拔 ' + pulled + '）');
            await run(`(async () => { const W = await import('/src/modules/grade34/avatar/wardrobe.js'); const look = Object.assign({}, W.DEFAULT_LOOK, __g34.Save.look() || {});
                const other = W.WARDROBE.top.find(i => i.id !== look.top); __g34.nav.show('dressup'); __g34.screens.dressup.game.pick('top', other.id); __g34.nav.show('camp'); return other.id; })()`);
            await run('__g34.Save.record("route", 3, 3)');
            if ((await run('__g34.Save.stars("route", 3)')) !== 3) why.push('過關沒有記在記憶體裡');
            await run('__g34.nav.show("words"); __g34.screens.words.game && __g34.screens.words.game.setWords && __g34.screens.words.game.setWords("測試 字"); __g34.nav.show("camp")');
            const w = await run('__g34.sandbox.writes');
            say('      擋下 ' + w.count + ' 次寫入：' + w.keys.join('、'));
            if (!(w.count > 0)) why.push('一次寫入都沒擋下（應該有）');
            for (const k of ['babyapp.g34.world', 'babyapp.g34.progress', 'babyapp.g34.avatar']) if (w.keys.indexOf(k) < 0) why.push('沒擋到 ' + k);
            // 等過同步的開機延遲（3 秒）和存檔延遲（5 秒），sandbox 要是偷偷開了同步，這時候早就打 API、改 IndexedDB 了
            await sleep(6500);
            why.push(...(await untouched(api0, 'sandbox 裡')));
            if (why.length) return why.join('；');
        });
        await step('sandbox', 'sandbox 裡別的畫面（含鋼琴、單簧管、試聽頁）也有標籤、不疊到點得到的東西和字；同步頁說不同步、沒有鈕', async () => {
            const why = [];
            const where = [];
            for (const [name, arg] of [['hub'], ['map', 'make'], ['book'], ['dressup'], ['words'], ['build'], ['make', 0], ['route', 0], ['sync'], ['piano'], ['clarinet'], ['soundlab']]) {
                const shown = await run('__g34.nav.show(' + JSON.stringify(name) + (arg === undefined ? '' : ', ' + JSON.stringify(arg)) + ')');
                if (!shown) { why.push(name + ' 開不了'); continue; }
                await sleep(900);
                if (!(await run('__g34.sandbox.label'))) why.push(name + ' 沒有標籤');
                for (const p of await tagProblems()) why.push(name + '：' + p);
                const over = await tagOverlaps();
                if (over.length) why.push(name + '：標籤疊到 ' + over.join('、'));
                where.push(name + '＝' + (await run('__g34.sandboxSpot()')));
            }
            say('      標籤的位置（0 左下、1 右下、2 上面正中間、3 下面正中間）：' + where.join('、'));
            const s = await run('(() => { const g = __g34.screens.sync.game; return { text: g.statusText, on: Object.keys(g.buttons).filter(k => g.buttons[k].activeInHierarchy) }; })()');
            if (s.text.indexOf('測試模式') < 0) why.push('同步頁的字：' + s.text);
            if (s.on.length) why.push('同步頁還有鈕：' + s.on.join('、'));
            await run('__g34.nav.show("camp")');
            await sleep(300);
            const calls = apiCalls() - api0;
            if (calls) why.push('逛完這些畫面打了 ' + calls + ' 次 /api/');
            if (why.length) return why.join('；');
        });
        await step('sandbox', '單簧管的標籤：觸控直拿 768×1024、1600×900、1024×768，都不壓到任何一個孔、鍵、出聲（這些不是 Pixi 的鈕）、上方列的鈕和字', async () => {
            const why = [], lines = [];
            /** 標籤底下有哪些孔和鍵：在板子上每 0.1 公分撒一點自己算，不看 App 給標籤的那一份框。 */
            const zonesUnder = () => run(`(async () => { const L = await import('${PATH}music/layouts.js'), g = __g34.screens.clarinet.game, t = __g34.sandbox.rect, hits = {};
                const o = g.boardPoint(0, 0), a = g.boardPoint(1, 0), b = g.boardPoint(0, 1);
                for (let x = 0; x <= L.CLARINET_BOARD.w; x += 0.1) for (let y = 0; y <= L.CLARINET_BOARD.h; y += 0.1) {
                    const sx = o.x + (a.x - o.x) * x + (b.x - o.x) * y, sy = o.y + (a.y - o.y) * x + (b.y - o.y) * y;
                    if (sx < t.x0 || sx > t.x1 || sy < t.y0 || sy > t.y1) continue;
                    for (const z of L.CLARINET_ZONES) if (L.zoneContains(z, x, y)) hits[z.id] = true;
                }
                return Object.keys(hits); })()`);
            const size = async (w, h, touch) => {
                await send('Emulation.setTouchEmulationEnabled', touch ? { enabled: true, maxTouchPoints: 5 } : { enabled: false }).catch(() => null);
                await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
                await sleep(300);
                await run('(__g34.pixi.renderer.resize(innerWidth, innerHeight), true)');
            };
            try {
                await run('__g34.nav.show("clarinet")');
                for (const [w, h] of [[768, 1024], [1600, 900], [1024, 768]]) {
                    await size(w, h, h > w);
                    await sleep(900);
                    const at = w + '×' + h + '：', o = await run('__g34.screens.clarinet.game.orientation'), zones = await zonesUnder(), over = await tagOverlaps();
                    if (o.turned !== h > w) why.push(at + '畫面' + (o.turned ? '轉了' : '沒有轉') + ' 90°');
                    if (!(await run('__g34.sandbox.label'))) why.push(at + '沒有標籤');
                    if (zones.length) why.push(at + '標籤壓到 ' + zones.join('、'));
                    if (over.length) why.push(at + '標籤疊到 ' + over.join('、'));
                    lines.push(at + '第 ' + (await run('__g34.sandboxSpot()')) + ' 個位置 ' + JSON.stringify(await run('(r => [r.x0, r.y0, r.x1, r.y1].map(Math.round))(__g34.sandbox.rect)')) + '、字 ' + (await run('__g34.sandbox.font')) + ' 像素');
                    await shotOf('單簧管標籤-' + w + 'x' + h);
                }
            } finally {
                await size(WIDTH, HEIGHT, false);
                await run('__g34.nav.show("camp")');
                await sleep(300);
            }
            lines.forEach(x => say('      ' + x));
            if (why.length) return why.join('；');
        });
        await step('sandbox', '?debug&sandbox&camp2d：2D 營地也有標籤、擺設全有、不疊到點得到的東西和字', async () => {
            if (!(await reboot('?debug&sandbox&camp2d'))) return '2D 開不起來';
            const s = await run(`(async () => { const F = await import('/src/modules/grade34/finds.js');
                return { on: __g34.sandbox.on, label: __g34.sandbox.label, owned: __g34.sandbox.owned, all: F.FINDS.filter(f => f.kind === 'deco').length + F.STARTERS.length, r: __g34.screens.camp.game.renderer }; })()`);
            const why = [];
            if (s.r !== '2d') why.push('renderer 是 ' + s.r);
            if (!s.on || !s.label) why.push('on ' + s.on + '、標籤 ' + s.label);
            if (s.owned !== s.all) why.push('擁有 ' + s.owned + '（要 ' + s.all + '）');
            why.push(...(await tagProblems()));
            const over = await tagOverlaps();
            if (over.length) why.push('標籤疊到：' + over.join('、'));
            if (why.length) return why.join('；');
        });
        await step('sandbox', '在 sandbox 裡把生字設了再清空、Save.reset()（都走 prefs.remove）：真的那一份一個字都沒動', async () => {
            const why = [];
            await run('__g34.nav.show("words"); __g34.screens.words.game.setWords("暫時 字"); __g34.screens.words.game.setWords(""); __g34.nav.show("hub")');
            await run('__g34.Save.reset()');
            if ((await run('__g34.Save.stars("route", 3)')) !== 0) why.push('Save.reset() 之後記憶體裡還有星星');
            const w = await run('__g34.sandbox.writes');
            for (const k of ['babyapp.g34.words', 'babyapp.g34.world', 'babyapp.g34.progress']) if (w.keys.indexOf(k) < 0) why.push('沒擋到 ' + k);
            why.push(...(await untouched(api0, 'remove 之後')));
            if (why.length) return why.join('；');
        }, { layout: false });
        await step('sandbox', '拿掉參數重新整理：localStorage 逐鍵一樣、檔案櫃一樣、營地跟一開始一樣、沒有標籤、on 是 false；同步照常', async () => {
            if (!(await reboot('?debug'))) return '回正常模式之後營地沒好';
            const after = await run(SNAP), c = await run(CAMP);
            const why = [];
            const d = diffKeys(normal.ls, after.ls);
            if (d.length) why.push('localStorage 不一樣：' + d.join('、'));
            if (after.file !== normal.file) why.push('檔案櫃的 g34/progress.json 不一樣');
            if (JSON.stringify(after.dbs) !== JSON.stringify(normal.dbs)) why.push('IndexedDB 不一樣');
            const di = diffIdb(normal.idb, after.idb, ['babyapp']);       // 同步自己的 babyapp-sync 會因為又同步了一次而變，這裡只比檔案櫃
            if (di.length) why.push('檔案櫃的 IndexedDB 內容不一樣：' + di.join('、'));
            for (const k of Object.keys(camp0)) if (JSON.stringify(camp0[k]) !== JSON.stringify(c[k])) why.push('營地的 ' + k + ' 不一樣');
            if (await run('__g34.sandbox.on')) why.push('on 還是 true');
            if (await run('__g34.sandbox.label')) why.push('還有標籤');
            if ((await run('__g34.Save.stars("route", 3)')) !== 0) why.push('sandbox 裡過的那一關留下來了');
            const sync = await run('(async () => { const r = await __g34.Sync.run(); return { on: __g34.Sync.on, state: __g34.Sync.state }; })()');
            if (!sync.on || sync.state !== 'ok') why.push('拿掉參數之後同步不正常：' + JSON.stringify(sync));
            const errs = await run('__g34.errors.length');
            if (errs) why.push('errors 有 ' + errs + ' 筆');
            if (why.length) return why.join('；');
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
