// 營地小屋的家具：把 Kenney Furniture Kit（CC0）的 OBJ 轉成頂點資料。純 Node，不用任何套件。
//   node tools/furniture-build.mjs           重做 web/src/modules/grade34/camp3d/furnituredata.js，印每一件的大小
//   node tools/furniture-build.mjs --check   只重算、不寫檔；跟現有的檔不一樣就回結束碼 1
// 來源在 tools/furniture-kit/（只有用到的 13 件 OBJ＋MTL 和授權檔，只有工具用、不在網站裡；出處寫在 docs/素材授權.md）。
// 流程：讀檔 → 各自置中貼地 → 轉 180°（原本正面朝 −z，營地的鏡頭在 +z）→ 疊上附加的書 → 縮放 →
//       丟掉面積為零的三角形 → 座標取千分之一格的整數、合併同點 → 照顏色名字分組。
// 只存顏色的名字；真的顏色、法線在 camp3d/furniture3d.js（改顏色不用重轉）。規格 docs/specs/2026-12-30-營地小屋家具.md 2.5。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.join(here, 'furniture-kit');
const OUT = path.join(here, '..', 'web', 'src', 'modules', 'grade34', 'camp3d', 'furnituredata.js');
const UNIT = 1000;              // 1 格＝1000
const MAX_RATIO = 1.35;         // 三軸倍率最多差幾倍（再多就看得出來被壓扁）

// 每一件：parts＝[OBJ, 往右, 往上, 往前]（kit 單位，轉過 180° 之後的方向，沒寫＝0）；scale＝寬、高、深的倍率（kit 單位 → 格）；
// split＝哪些顏色獨立成另一個部分（立燈的燈罩要自己亮暗）
const FURNITURE = {
    bed: { parts: [['bedSingle']], scale: [0.876, 0.907, 0.711] },
    nightstand: { parts: [['cabinetBedDrawer']], scale: [1.7, 1.7, 1.7] },
    sofa: { parts: [['loungeSofa']], scale: [0.816, 1, 1.02] },
    armchair: { parts: [['loungeChair']], scale: [1.15, 1.15, 1.15] },
    shelf: { parts: [['bookcaseOpenLow'], ['books', -0.08, 0.13, 0], ['books', 0.07, 0.37, 0]], scale: [1.6, 1.6, 1.6] },
    desk: { parts: [['desk'], ['books', 0.22, 0.384, -0.05]], scale: [1.09, 1.35, 1.25] },
    chair: { parts: [['chairCushion']], scale: [1.6, 1.6, 1.6] },
    table: { parts: [['tableCoffeeSquare']], scale: [1.6, 1.6, 1.6] },
    lamp: { parts: [['lampRoundFloor']], scale: [1.6, 1.2, 1.6], split: ['lamp'] },
    cactus: { parts: [['plantSmall2']], scale: [4.5, 4.5, 4.5] },
    coat: { parts: [['coatRackStanding']], scale: [1.35, 1.35, 1.35] },
    tv: { parts: [['televisionVintage']], scale: [1.6, 1.6, 1.6] }
};

const cross = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};

/** 讀一個 OBJ：[{ p: 三個點, m: 材質名字 }]。只認這包有的寫法（三角形、純色），別的就停下來講。 */
function load(name) {
    const lines = ext => fs.readFileSync(path.join(KIT, name + ext), 'utf8').split(/\r?\n/).map(l => l.trim().split(/\s+/));
    const known = new Set(lines('.mtl').filter(w => w[0] === 'newmtl').map(w => w[1]));
    const v = [], vn = [], tris = [];
    let mat = null;
    for (const w of lines('.obj')) {
        if (w[0] === 'v' || w[0] === 'vn') {
            const n = w.slice(1, 4).map(Number);
            if (n.length !== 3 || !n.every(Number.isFinite)) throw new Error(name + '.obj：看不懂的座標「' + w.join(' ') + '」');
            (w[0] === 'v' ? v : vn).push(n);
        } else if (w[0] === 'usemtl') {
            mat = w[1];
            if (!known.has(mat)) throw new Error(name + '：.mtl 裡沒有材質 ' + mat);
        } else if (w[0] === 'f') {
            if (w.length !== 4) throw new Error(name + '.obj：不是三角形的面');
            const c = w.slice(1).map(s => s.split('/').map(Number)), p = c.map(i => v[i[0] - 1]), n = c.map(i => vn[i[2] - 1]);
            if (!mat || p.some(q => !q) || n.some(q => !q)) throw new Error(name + '.obj：面指到不存在的點或沒有材質');
            // 法線不存、執行時照三角形的繞向算，所以繞向一定要跟檔案裡的法線同一邊
            const g = cross(p[0], p[1], p[2]), L = Math.hypot(...g);
            if (L > 1e-9 && n.some(q => (q[0] * g[0] + q[1] * g[1] + q[2] * g[2]) / L < -0.01)) throw new Error(name + '.obj：有三角形的繞向跟法線相反');
            tris.push({ p, m: mat });
        }
    }
    return tris;
}

/** 底面中心搬到原點，再繞 y 轉 180°。 */
function centred(tris) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const t of tris) for (const q of t.p) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); }
    const cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
    return tris.map(t => ({ m: t.m, p: t.p.map(q => [cx - q[0], q[1] - lo[1], cz - q[2]]) }));
}

function build(kind) {
    const { parts, scale, split } = FURNITURE[kind];
    if (Math.max(...scale) / Math.min(...scale) > MAX_RATIO) throw new Error(kind + '：三軸倍率差超過 ' + MAX_RATIO + ' 倍');
    const v = [], seen = new Map(), f = {}, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    let count = 0, dropped = 0;
    for (const [obj, x = 0, y = 0, z = 0] of parts) {
        for (const t of centred(load(obj))) {
            // + 0 把 -0 變成 0
            const q = t.p.map(p => [Math.round((p[0] + x) * scale[0] * UNIT) + 0, Math.round((p[1] + y) * scale[1] * UNIT) + 0, Math.round((p[2] + z) * scale[2] * UNIT) + 0]);
            // 取整數之後才量面積：原本就是零的、取完整數變成零的，一起丟（留著算法線會是 NaN）
            if (Math.hypot(...cross(q[0], q[1], q[2])) === 0) { dropped++; continue; }
            const ids = q.map(p => {
                const key = p.join();
                if (!seen.has(key)) {
                    seen.set(key, v.length / 3);
                    v.push(...p);
                    for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
                }
                return seen.get(key);
            });
            (f[t.m] = f[t.m] || []).push(...ids);
            count++;
        }
    }
    for (const c of split || []) if (!f[c]) throw new Error(kind + '：沒有要獨立出來的顏色 ' + c);
    return { data: split ? { v, f, split } : { v, f }, count, dropped, size: hi.map((h, k) => (h - lo[k]) / UNIT) };
}

const built = Object.keys(FURNITURE).map(kind => ({ kind, ...build(kind) }));
const text = '// 工具產生的，不要手改：node tools/furniture-build.mjs（要改大小、疊的書改那支工具；要改顏色改 furniture3d.js）。\n'
    + '// 形狀來自 Kenney Furniture Kit 2.0（CC0，www.kenney.nl），出處和改了什麼見 docs/素材授權.md。\n'
    + '// v＝點的座標（x, y, z…，1000＝1 格，原點在底面中心、正面朝 +z）；f＝{ 顏色名字: 三角形的點編號 }；split＝自己一個部分的顏色。\n'
    + 'export const FURNITURE_DATA = {\n'
    + built.map(b => '    ' + b.kind + ': ' + JSON.stringify(b.data)).join(',\n')
    + '\n};\n';

if (process.argv.includes('--check')) {
    const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : null;
    if (now === text) console.log('furnituredata.js 跟重算的一樣。');
    else {
        console.error(now === null ? '還沒有 furnituredata.js' : 'furnituredata.js 跟重算的不一樣（手改過，或來源、設定改了沒重跑）', '→ node tools/furniture-build.mjs');
        process.exitCode = 1;
    }
} else {
    fs.writeFileSync(OUT, text);
    for (const b of built) {
        console.log(b.kind.padEnd(11) + String(b.count).padStart(4) + ' 個三角形（丟掉 ' + b.dropped + ' 個面積是零的）　' + b.size.map(n => n.toFixed(2)).join('×') + '　' + Object.keys(b.data.f).join('、'));
    }
    console.log('一共 ' + built.reduce((n, b) => n + b.count, 0) + ' 個三角形，' + (Buffer.byteLength(text) / 1024).toFixed(1) + ' KB');
}
