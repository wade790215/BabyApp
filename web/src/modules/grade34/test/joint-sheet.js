// 檢查隊員關節用的對照圖（只有除錯用，App 不會載它）。
// 用法：開 index.html?debug&unlock&show=dressup，在 Console 打
//   const { sheet, JOINT_SHOTS } = await import('/src/modules/grade34/test/joint-sheet.js');
//   await sheet(JOINT_SHOTS.elbow);            // 或 shoulder／leg／head，或自己給一串 [造型, 釘住的角度]
// 它把更衣室那一隻隊員換造型、把關節釘在指定的角度（painted.js 的 debug.state.hold），一格一格畫成一張大圖蓋在畫面上。
// crop＝每一格框住隊員的哪一塊 [左, 上, 右, 下]（隊員自己的座標：腳底中間是 0,0，往上是負的，整隻高 356）。
//   await sheet(film('wave', { top: 'stripe' }), { cols: 4 });   // 真的播動作、切成幾格（film 也從這支檔 import）
// 釘的角度：armL／armR＝[舉起來（弧度，0.3＝原圖垂著的樣子）, 手肘彎]；legL／legR＝[往外張, 抬起來 0～1]；head、lean＝弧度。
import { Container } from '../../../../vendor/pixi.min.mjs';

const BASE = { hair: 'bob', hat: 'none', bottom: 'skirt', shoes: 'sneaker' };
const look = more => Object.assign({}, BASE, more);
const TOPS = ['tee', 'stripe', 'vest', 'star', 'volcano', 'hoodie', 'forest', 'maze'];

export const JOINT_SHOTS = {
    // 手肘：每件上衣，左手彎 0.9、右手彎 1.6
    elbow: { cols: 2, crop: [-185, -285, 185, -140], shots: TOPS.map(top => [look({ top }), { armL: [0.5, 0.9], armR: [0.9, 1.6] }]) },
    // 肩膀：每件上衣，左手平舉、右手舉到頂
    shoulder: { cols: 4, crop: [-200, -395, 200, -185], shots: TOPS.map(top => [look({ top }), { armL: [1.6, 0], armR: [2.7, 0] }]) },
    // 揮手的三格（擺到最外、中間、最裡）：數字要跟 painted.js 的 ACTIONS.wave 一樣
    wave: { cols: 6, crop: [-120, -400, 200, -150], shots: ['tee', 'stripe', 'hoodie', 'vest'].flatMap(top => [-1, 0, 1].map(s => [look({ top }), { armR: [1.72 + s * 0.05, 1.12 + s * 0.42], armL: [0.22, 0.12], head: 0.07, lean: 0.03 }])) },
    // 腿：四種下身 × 抬腿、張開
    leg: {
        cols: 4, crop: [-110, -160, 110, 12], shots: ['skirt', 'denim', 'shorts', 'green'].flatMap(bottom => [
            [look({ top: 'tee', bottom }), { legL: [0, 0.85], legR: [0, 0] }],
            [look({ top: 'tee', bottom }), { legL: [0.2, 0.4], legR: [0.2, 0.4] }]
        ])
    },
    // 頭和身體：三種髮型 × 歪頭、彎腰
    head: {
        cols: 3, crop: [-140, -385, 140, -150], shots: ['braids', 'bob', 'long'].flatMap(hair => [
            [look({ top: 'stripe', hair }), { head: 0.12, lean: 0 }],
            [look({ top: 'stripe', hair }), { head: -0.1, lean: 0.08 }]
        ])
    }
};

/** 一個動作的連續幾格：film('wave', { top: 'stripe' }, 0.2, 1.2, 8) ＝ 0.2 秒到 1.2 秒切 8 格，拿去給 sheet。 */
export const film = (action, wear = {}, from = 0.1, to = 1.2, frames = 8) =>
    Array.from({ length: frames }, (_, i) => [look(wear), { play: action, at: from + (to - from) * i / (frames - 1) }]);

function findAvatar(node) {
    if (node.avatar) return node.avatar;
    for (const child of node.children || []) { const found = findAvatar(child); if (found) return found; }
    return null;
}

export async function sheet(set, options = {}) {
    const g34 = window.__g34, avatar = findAvatar(g34.pixi.stage);
    const shots = set.shots || set, cols = options.cols || set.cols || 4, crop = options.crop || set.crop || [-230, -400, 230, 20], res = options.res || 4;
    let box = document.getElementById('joint-sheet');
    if (!box) { box = document.createElement('div'); box.id = 'joint-sheet'; document.body.appendChild(box); }
    box.style.cssText = 'position:fixed;inset:0;background:#e9dcc4;z-index:99;overflow:hidden';
    box.onclick = () => box.remove();
    box.innerHTML = '';
    const tiles = [];
    let cw = 0, ch = 0;
    for (const [wear, hold] of shots) {
        await avatar.setLook(wear);
        await new Promise(r => setTimeout(r, 400));
        avatar.play('idle');
        avatar.debug.state.hold = null;
        for (let i = 0; i < 60; i++) avatar.update(0.03);
        if (hold.play) {
            // 真的播那個動作、走到第 at 秒那一格（看連動、先後這種要動起來才有的東西）
            avatar.play(hold.play);
            for (let t = 0; t < hold.at; t += 1 / 60) avatar.update(1 / 60);
        } else {
            avatar.debug.state.hold = hold;
            for (let i = 0; i < 60; i++) avatar.update(0.03);
        }
        // 先把隊員放大到 1:1、搬到原點再畫，畫完放回去
        const keep = { x: avatar.view.x, y: avatar.view.y, sx: avatar.view.scale.x, sy: avatar.view.scale.y, parent: avatar.view.parent, index: avatar.view.parent.getChildIndex(avatar.view) };
        const holder = new Container();
        holder.addChild(avatar.view);
        avatar.view.position.set(0, 0);
        avatar.view.scale.set(1);
        const bounds = holder.getLocalBounds();
        const full = g34.pixi.renderer.extract.canvas({ target: holder, resolution: res, clearColor: '#e9dcc4' });
        keep.parent.addChildAt(avatar.view, keep.index);
        avatar.view.position.set(keep.x, keep.y);
        avatar.view.scale.set(keep.sx, keep.sy);
        const tile = document.createElement('canvas'), k = full.width / bounds.width;
        tile.width = Math.round((crop[2] - crop[0]) * k);
        tile.height = Math.round((crop[3] - crop[1]) * k);
        tile.getContext('2d').drawImage(full, Math.round((bounds.minX - crop[0]) * k), Math.round((bounds.minY - crop[1]) * k));
        tiles.push(tile);
        cw = Math.max(cw, tile.width);
        ch = Math.max(ch, tile.height);
    }
    avatar.debug.state.hold = null;
    const big = document.createElement('canvas'), g = big.getContext('2d');
    big.width = cw * cols;
    big.height = ch * Math.ceil(tiles.length / cols);
    g.fillStyle = '#e9dcc4';
    g.fillRect(0, 0, big.width, big.height);
    tiles.forEach((tile, i) => g.drawImage(tile, (i % cols) * cw + (cw - tile.width) / 2, Math.floor(i / cols) * ch + (ch - tile.height)));
    const k = Math.min(innerWidth / big.width, innerHeight / big.height);
    big.style.cssText = 'width:' + Math.floor(big.width * k) + 'px;height:' + Math.floor(big.height * k) + 'px';
    box.appendChild(big);
    return g34.errors.slice();
}
