// 格子營地的地面和佈景（樹、石頭、帳篷…），全部是程式用 canvas 畫的，不用任何圖檔。規格 docs/specs/2026-12-24-格子營地.md 第 3 節。
// 地面一塊 8×8 格畫成一張貼圖，只畫看得到的，其他的一幀補一塊。同一格每次畫出來都一樣（靠 hash2）。
// 不能用 ctx.filter（舊 iPad 沒有）；柔邊靠「外圈一層邊的顏色、裡面本體」畫兩次。
import { Sprite, Texture } from '../../../../vendor/pixi.min.mjs';
import { hash2, chunksInView } from '../campgrid.js';

const CHUNK = { cols: 8, rows: 8 };
const COLORS = {
    grass: '#9ED37F', grassDark: '#86C26C', grassLight: '#B4DF93', tuft: '#6FAE5A',
    dirt: '#E2C08D', dirtEdge: '#BFA06A', pebble: '#C9A777',
    sand: '#F3E2B3', sandEdge: '#DCCB97', shell: '#FBF4DC',
    water: '#7CC8E0', waterEdge: '#E8F7FA', waterDark: '#5FB2D3',
    stone: '#C9C4B8', stoneEdge: '#A9A496', seam: '#B3AE9F'
};
const ORDER = ['sand', 'water', 'dirt', 'stone'];
const FLOWERS = ['#FF8FA3', '#FFD166', '#FFFFFF', '#C8A2FF'];

function drawChunk(map, ci, cj) {
    const TW = map.tile.w, TH = map.tile.h, c0 = ci * CHUNK.cols, r0 = cj * CHUNK.rows;
    const canvas = document.createElement('canvas');
    canvas.width = CHUNK.cols * TW; canvas.height = CHUNK.rows * TH;
    const ctx = canvas.getContext('2d');
    ctx.translate(-c0 * TW, -r0 * TH);
    const at = (c, r) => (r >= 0 && r < map.rows && c >= 0 && c < map.cols ? map.ground[r][c] : map.ground[Math.max(0, Math.min(map.rows - 1, r))][Math.max(0, Math.min(map.cols - 1, c))]);
    const each = fn => { for (let r = r0 - 1; r <= r0 + CHUNK.rows; r++) for (let c = c0 - 1; c <= c0 + CHUNK.cols; c++) fn(c, r, c * TW + TW / 2, r * TH + TH / 2); };
    const oval = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };

    // 草地：底色＋很大很淡的深淺暈染
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(c0 * TW, r0 * TH, canvas.width, canvas.height);
    each((c, r, x, y) => {
        const h = hash2(c, r, 1);
        if (h > 0.55) return;
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = h < 0.28 ? COLORS.grassDark : COLORS.grassLight;
        oval(x + (hash2(c, r, 2) - 0.5) * 60, y + (hash2(c, r, 3) - 0.5) * 50, 90 + h * 120, 60 + h * 80);
        ctx.globalAlpha = 1;
    });
    // 其他地形：一格一個圓、跟同地形的鄰格連起來，邊緣就是圓的、不規則的
    const blob = (kind, grow) => each((c, r, x, y) => {
        if (at(c, r) !== kind) return;
        const j = (hash2(c, r, 4) - 0.5) * 10;
        oval(x, y, TW * 0.56 + j + grow, TH * 0.57 - j * 0.5 + grow);
        const right = at(c + 1, r) === kind, down = at(c, r + 1) === kind;
        if (right) ctx.fillRect(x, y - TH * 0.5 - grow, TW, TH + grow * 2);
        if (down) ctx.fillRect(x - TW * 0.5 - grow, y, TW + grow * 2, TH);
        if (right && down && at(c + 1, r + 1) === kind) ctx.fillRect(x, y, TW, TH);
    });
    for (const kind of ORDER) {
        ctx.fillStyle = COLORS[kind + 'Edge'];
        blob(kind, 9);
        ctx.fillStyle = COLORS[kind];
        blob(kind, 0);
    }
    // 零碎的小東西
    each((c, r, x, y) => {
        const kind = at(c, r), n = k => hash2(c, r, 10 + k);
        if (kind === 'grass') {
            ctx.strokeStyle = COLORS.tuft; ctx.lineWidth = 3; ctx.lineCap = 'round';
            for (let k = 0; k < 2; k++) {
                if (n(k) < 0.35) continue;
                const tx = x + (n(k + 2) - 0.5) * TW * 0.8, ty = y + (n(k + 4) - 0.5) * TH * 0.7;
                ctx.beginPath(); ctx.moveTo(tx - 7, ty - 9); ctx.lineTo(tx, ty); ctx.lineTo(tx + 7, ty - 9); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 12); ctx.stroke();
            }
            if (map.flowers[c + ',' + r] || n(8) > 0.93) {
                const count = map.flowers[c + ',' + r] ? 4 : 1;
                for (let k = 0; k < count; k++) {
                    const fx = x + (hash2(c, r, 20 + k) - 0.5) * TW * 0.8, fy = y + (hash2(c, r, 30 + k) - 0.5) * TH * 0.7;
                    ctx.fillStyle = FLOWERS[Math.floor(hash2(c, r, 40 + k) * FLOWERS.length)];
                    for (let a = 0; a < 5; a++) oval(fx + Math.cos(a * 1.257) * 6, fy + Math.sin(a * 1.257) * 6, 4.5, 4.5);
                    ctx.fillStyle = '#F2B63C'; oval(fx, fy, 3.5, 3.5);
                }
            }
        } else if (kind === 'dirt' || kind === 'sand') {
            ctx.fillStyle = kind === 'dirt' ? COLORS.pebble : COLORS.shell;
            for (let k = 0; k < 3; k++) if (n(k) > 0.45) oval(x + (n(k + 3) - 0.5) * TW * 0.8, y + (n(k + 6) - 0.5) * TH * 0.7, 4 + n(k) * 4, 3 + n(k) * 2);
        } else if (kind === 'water') {
            ctx.strokeStyle = COLORS.waterEdge; ctx.globalAlpha = 0.55; ctx.lineWidth = 3; ctx.lineCap = 'round';
            if (n(0) > 0.4) { const wx = x + (n(1) - 0.5) * 50, wy = y + (n(2) - 0.5) * 40; ctx.beginPath(); ctx.arc(wx, wy + 20, 26, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); }
            ctx.globalAlpha = 0.25; ctx.fillStyle = COLORS.waterDark;
            if (n(3) > 0.5) oval(x + (n(4) - 0.5) * 40, y + (n(5) - 0.5) * 30, 34, 14);
            ctx.globalAlpha = 1;
        } else if (kind === 'stone') {
            ctx.strokeStyle = COLORS.seam; ctx.lineWidth = 3; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x - TW * 0.42, y + TH * 0.5); ctx.lineTo(x + TW * 0.42, y + TH * 0.5);
            const off = (r % 2) * TW * 0.5 - TW * 0.25;
            ctx.moveTo(x + off, y - TH * 0.4); ctx.lineTo(x + off, y + TH * 0.4); ctx.stroke();
        }
    });
    return canvas;
}

export function createGround(ui, parent, map) {
    const node = ui.child('Ground', parent);
    node.setAnchors(0, 0, 0, 0); node.setPivot(0, 1); node.setSizeDelta(map.w, map.h); node.setPos(0, map.h);
    const cols = Math.ceil(map.cols / CHUNK.cols), rows = Math.ceil(map.rows / CHUNK.rows), total = cols * rows;
    const sprites = {};
    let built = 0;
    function build(i, j) {
        const sprite = new Sprite(Texture.from(drawChunk(map, i, j)));
        sprite.position.set(i * CHUNK.cols * map.tile.w, j * CHUNK.rows * map.tile.h);
        node.addChild(sprite);
        sprites[i + ',' + j] = sprite;
        built++;
    }
    return {
        node,
        get progress() { return { built, total }; },
        /** 每幀叫一次：看得到的先畫（一次畫完畫面裡缺的那幾塊最多 budget 塊），其他的慢慢補；不在畫面裡的藏起來。 */
        update(cam, view, budget = 1) {
            const seen = {};
            for (const ch of chunksInView(cam, view, CHUNK, map)) {
                const k = ch.i + ',' + ch.j;
                seen[k] = 1;
                if (!sprites[k] && budget > 0) { build(ch.i, ch.j); budget--; }
            }
            if (budget > 0 && built < total) {
                for (let j = 0; j < rows && budget > 0; j++) for (let i = 0; i < cols && budget > 0; i++) if (!sprites[i + ',' + j]) { build(i, j); budget--; }
            }
            let missing = 0;
            for (const k of Object.keys(seen)) if (!sprites[k]) missing++;
            for (const k of Object.keys(sprites)) sprites[k].visible = !!seen[k];
            return missing;
        }
    };
}

// ----- 佈景：樹、灌木、石頭、帳篷、告示板、石頭迷宮 -----
// 每一種畫一次存成貼圖。回 { canvas, w, h, foot }：foot＝圖的最下面往上多少是「腳底」（影子的中心）。
const SPECS = {
    tree: { w: 220, h: 290, foot: 22, hit: [130, 230] },
    bush: { w: 140, h: 110, foot: 16, hit: [120, 90] },
    rock: { w: 140, h: 110, foot: 16, hit: [120, 90] },
    tent: { w: 360, h: 290, foot: 24, hit: [320, 230] },
    sign: { w: 130, h: 170, foot: 16, hit: [120, 160] },
    ruins: { w: 340, h: 250, foot: 26, hit: [310, 200] },
    // 營地小屋與種花 S10：合上的小屋（2D 只看、不進去）。佔 6×6 格＝600×480；腳底在前牆那條線上，屋頂往後蓋到後牆、煙囪再高一點。
    hut: { w: 640, h: 590, foot: 20, hit: [600, 500] }
};
const TREE_GREENS = [['#5FAE5B', '#4A9950', '#7CC46C'], ['#6DB85A', '#559F48', '#8CCB6E'], ['#58A871', '#458F5F', '#77C08A']];
const cache = {};
function drawProp(kind, variant) {
    const spec = SPECS[kind], canvas = document.createElement('canvas');
    canvas.width = spec.w; canvas.height = spec.h;
    const ctx = canvas.getContext('2d'), cx = spec.w / 2, base = spec.h - spec.foot;
    const oval = (x, y, rx, ry, color, alpha) => { ctx.globalAlpha = alpha === undefined ? 1 : alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; };
    const poly = (pts, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); };
    oval(cx, base, spec.w * 0.36, spec.foot * 0.8, '#1b2540', 0.2);
    if (kind === 'tree') {
        const g = TREE_GREENS[variant % 3], tall = variant === 1 ? 14 : 0;
        ctx.fillStyle = '#9A6B43'; ctx.fillRect(cx - 15, base - 96, 30, 96);
        ctx.fillStyle = '#7F5534'; ctx.fillRect(cx + 4, base - 96, 11, 96);
        oval(cx, base - 150 - tall, 92, 80, g[1]);
        oval(cx - 44, base - 132, 58, 52, g[1]);
        oval(cx + 46, base - 134, 58, 52, g[1]);
        oval(cx - 6, base - 168 - tall, 84, 70, g[0]);
        oval(cx - 46, base - 148, 50, 44, g[0]);
        oval(cx + 42, base - 152, 50, 44, g[0]);
        oval(cx - 26, base - 192 - tall, 44, 32, g[2]);
        if (variant === 2) { oval(cx - 50, base - 150, 9, 9, '#F26D6D'); oval(cx + 34, base - 176, 9, 9, '#F26D6D'); oval(cx + 6, base - 128, 9, 9, '#F26D6D'); }
    } else if (kind === 'bush') {
        const g = TREE_GREENS[variant % 3];
        oval(cx - 32, base - 34, 36, 32, g[1]); oval(cx + 32, base - 34, 36, 32, g[1]); oval(cx, base - 48, 44, 40, g[0]); oval(cx - 12, base - 62, 22, 16, g[2]);
        if (variant === 1) { oval(cx - 30, base - 42, 6, 6, '#FFD166'); oval(cx + 24, base - 54, 6, 6, '#FFD166'); }
    } else if (kind === 'rock') {
        oval(cx, base - 34, 56, 38, '#A7A397'); oval(cx - 10, base - 44, 46, 30, '#C4C0B4'); oval(cx - 22, base - 54, 20, 11, '#DAD7CD');
        if (variant) oval(cx + 40, base - 16, 22, 15, '#B6B2A6');
    } else if (kind === 'tent') {
        poly([cx - 160, base, cx - 18, base - 235, cx + 18, base - 235, cx + 160, base], '#F2E6C9');
        poly([cx + 18, base - 235, cx + 160, base, cx + 58, base], '#DCCDA6');
        poly([cx - 46, base, cx, base - 150, cx + 46, base], '#6F5B45');
        poly([cx - 46, base, cx, base - 150, cx - 6, base], '#8B745A');
        ctx.strokeStyle = '#9A6B43'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - 30, base - 262); ctx.lineTo(cx + 12, base - 222); ctx.moveTo(cx + 30, base - 262); ctx.lineTo(cx - 12, base - 222); ctx.stroke();
        poly([cx - 6, base - 262, cx + 44, base - 250, cx - 6, base - 236], '#FF7A6B');
    } else if (kind === 'sign') {
        ctx.fillStyle = '#9A6B43'; ctx.fillRect(cx - 8, base - 120, 16, 120);
        ctx.fillStyle = '#C99A62'; ctx.fillRect(cx - 54, base - 150, 108, 70);
        ctx.fillStyle = '#B48550'; ctx.fillRect(cx - 54, base - 92, 108, 12);
        ctx.fillStyle = '#FFF3D6';
        ctx.fillRect(cx - 40, base - 138, 34, 40); ctx.fillRect(cx + 4, base - 138, 34, 22); ctx.fillRect(cx + 4, base - 110, 34, 12);
    } else if (kind === 'ruins') {
        const block = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(cx + x, base - y - h, w, h); ctx.fillStyle = 'rgba(27,37,64,0.14)'; ctx.fillRect(cx + x, base - y - 10, w, 10); };
        for (let i = 0; i < 5; i++) block(-150 + i * 62, 150, 54, 46, i % 2 ? '#BDB8AA' : '#CFCABD');
        block(-150, 96, 54, 50, '#C9C4B8'); block(98, 96, 54, 50, '#BDB8AA');
        block(-150, 40, 54, 52, '#BDB8AA'); block(98, 40, 54, 52, '#CFCABD');
        block(-150, 0, 100, 38, '#CFCABD'); block(52, 0, 100, 38, '#C9C4B8');
        block(-70, 60, 46, 60, '#D8D3C6'); block(26, 60, 46, 60, '#C4BFB2');
        oval(cx, base - 72, 12, 12, '#FFD166');
    } else if (kind === 'hut') {
        // 斜著往下看的小木屋：前面一面木牆（門在 c18 那一格、兩扇窗），上面是紅屋頂的前後兩片（屋脊左右走）、後面那片上一根煙囪。
        // 地圖上一格 100×80：腳底（base）在前牆那條線往上 0.12 格（camp2d 的 addFixed），所以前牆的底＝base＋10；後牆＝前牆往上 6 格＝480。
        // 門的中心＝c18.5，小屋中心＝c19，所以門在 cx−50；窗在 c16.5、c20.5。
        const front = base + 10, back = front - 480, wallTop = front - 170, ridge = back + 150;
        const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
        const round = (x, y, w, h, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); ctx.fill(); };
        // 前牆（木板）
        rect(cx - 296, wallTop, 592, front - wallTop, '#C99A62');
        ctx.fillStyle = '#B48550';
        for (let y = wallTop + 34; y < front; y += 34) ctx.fillRect(cx - 296, y, 592, 5);
        rect(cx - 296, front - 14, 592, 14, '#9A6B43');
        rect(cx - 296, wallTop, 18, front - wallTop, '#9A6B43'); rect(cx + 278, wallTop, 18, front - wallTop, '#9A6B43');
        // 窗
        for (const wx of [cx - 250, cx + 150]) {
            round(wx - 44, wallTop + 44, 88, 72, 10, '#FFF3D6');
            rect(wx - 34, wallTop + 54, 68, 52, '#9FD8EA');
            rect(wx - 3, wallTop + 54, 6, 52, '#FFF3D6'); rect(wx - 34, wallTop + 77, 68, 6, '#FFF3D6');
            rect(wx - 52, wallTop + 116, 104, 12, '#9A6B43');
        }
        // 門（上面圓的）＋門前的石階
        round(cx - 92, front - 138, 84, 138, 40, '#7F5534');
        round(cx - 84, front - 128, 68, 128, 34, '#6F4A2E');
        oval(cx - 26, front - 64, 7, 7, '#FFD166');
        round(cx - 104, front - 6, 108, 16, 6, '#CFCABD');
        // 屋頂：後面那片（暗一點）、前面那片（亮一點），屋簷比牆多出 14
        poly([cx - 300, back, cx + 300, back, cx + 310, ridge, cx - 310, ridge], '#C94C48');
        poly([cx - 310, ridge, cx + 310, ridge, cx + 310, wallTop + 18, cx - 310, wallTop + 18], '#E8605A');
        ctx.fillStyle = 'rgba(27,37,64,0.12)';
        for (let y = ridge + 44; y < wallTop + 10; y += 44) ctx.fillRect(cx - 310, y, 620, 6);
        for (let y = back + 38; y < ridge - 6; y += 38) ctx.fillRect(cx - 300, y, 600, 5);
        rect(cx - 310, ridge - 6, 620, 12, '#F58A7E');                    // 屋脊
        rect(cx - 310, wallTop + 10, 620, 10, '#B8403D');                  // 屋簷的邊
        // 煙囪（後面那片上）
        rect(cx + 120, back - 34, 56, 96, '#A9A496');
        rect(cx + 112, back - 46, 72, 16, '#C9C4B8');
    }
    return canvas;
}
/** 一件佈景：Node 的底邊中間＝腳底。node.fade(a)＝慢慢變到這個透明度（擋住隊員時用）。 */
export function propNode(ui, name, parent, kind, variant = 0) {
    const spec = SPECS[kind], k = kind + ':' + variant;
    if (!cache[k]) cache[k] = Texture.from(drawProp(kind, variant));
    const node = ui.child(name, parent);
    const sprite = new Sprite(cache[k]);
    sprite.anchor.set(0.5, 1);
    node.addChild(sprite);
    node.layoutFn = n => sprite.position.set((0.5 - n.pivotUV.x) * n._w, n.pivotUV.y * n._h + spec.foot);
    node.hitSize = spec.hit;
    let want = 1;
    node.fade = a => { want = a; };
    node.onUpdate(dt => { if (Math.abs(sprite.alpha - want) > 0.01) sprite.alpha += (want - sprite.alpha) * Math.min(1, dt * 8); });
    return node;
}
