// 探險隊員的更衣室：背景是一間水彩的閣樓，左邊站著大的隊員（會動），右邊上面一排分類、下面是那一類的每一樣——每一格是隊員穿上它的樣子。
// 點一格就換上（轉一圈）；鎖著的那一格是暗的，點了講怎麼開。左下一排動作鈕，點了隊員做那個動作（純好玩）。
// 有哪些東西、怎麼解鎖在 avatar/wardrobe.js，怎麼切圖、怎麼動在 avatar/painted.js。造型存在 Save（babyapp.g34.avatar）。
import * as ui from '../../../core/ui.js';
import { Graphics } from '../../../../vendor/pixi.min.mjs';
import { VoiceService } from '../../../core/audio.js';
import { T, background, backdrop, button, header, toast } from '../theme.js';
import { paintedNode } from '../avatar/painted.js';
import { SLOTS, WARDROBE, isUnlocked, unlockHint } from '../avatar/wardrobe.js';
import { myLook, clearedLevels } from '../avatar/mylook.js';
import { GAMES, gameById } from '../games.js';
import { Save } from '../save.js';

// 格子裡的小圖拉近到那一類在身上的位置：[從腳底往上算，露出身高的哪一段]
const CLOSEUP = { hair: [0.6, 1.02], hairColor: [0.6, 1.02], skin: [0.6, 1.02], hat: [0.62, 1.04], top: [0.38, 0.8], bottom: [0.24, 0.66], shoes: [-0.02, 0.36] };

const ACTIONS = [['cheer', '歡呼'], ['wave', '揮手'], ['dance', '跳舞'], ['think', '想一想'], ['walk', '走路'], ['surprise', '嚇一跳']];

export function create(parent, nav) {
    const screen = ui.screen('G34Dressup', parent);
    background(screen, 0xEFE3CB);
    backdrop(screen, 'room.jpg');
    const bar = ui.rounded('TopBar', screen, T.panel, 0.92, 30);      // 標題後面墊一條深色的，字在淡色的牆上才看得到
    ui.anchor(bar, [0.17, 0.885], [0.98, 0.975]);
    const head = header(screen, () => nav.show('camp'));

    // ----- 左邊：隊員（站在閣樓的地板上） -----
    const hero = paintedNode(ui, 'Hero', screen, myLook());
    ui.anchor(hero, [0.03, 0.2], [0.36, 0.84]);
    hero.setRaycast(true);
    hero.onTap(() => { hero.avatar.play('cheer'); VoiceService.playBloop(1.3); });

    ACTIONS.forEach(([id, caption], i) => {
        const col = i % 3, row = Math.floor(i / 3);
        const b = button('Act_' + id, screen, caption, T.panelLight, { textColor: T.ink, fontSize: 30, radius: 18 });
        ui.anchor(b, [0.03 + col * 0.113, 0.105 - row * 0.085], [0.134 + col * 0.113, 0.175 - row * 0.085]);
        b.onPress(() => hero.avatar.play(id));
    });

    // ----- 右邊：分類和格子 -----
    const tabs = ui.child('Tabs', screen);
    ui.anchor(tabs, [0.38, 0.72], [0.98, 0.86]);
    ui.evenStrip(tabs, true, 8, 10);
    const grid = ui.child('Grid', screen);
    ui.anchor(grid, [0.38, 0.15], [0.98, 0.71]);
    ui.centeredRows(grid, 2, 12, 24, 240);
    const tip = toast(screen, [0.38, 0.03], [0.98, 0.14]);

    const state = { slot: 'hair', look: myLook() };
    let tabNodes = [], tiles = [];

    const cleared = clearedLevels;
    const gameTitle = id => gameById(id).title;

    function renderTabs() {
        for (const t of tabNodes) t.remove();
        tabNodes = SLOTS.map(slot => {
            const on = slot.id === state.slot;
            const b = button('Tab_' + slot.id, tabs, slot.title, on ? T.yellow : T.panelLight, { textColor: on ? T.dark : T.ink, fontSize: 30, radius: 20 });
            ui.size(b, 104, 84);
            b.onPress(() => { state.slot = slot.id; renderTabs(); renderGrid(); });
            return b;
        });
    }

    function wear(item, open) {
        if (!open) {
            VoiceService.playBloop(0.7);
            tip.say(unlockHint(item, gameTitle) + '。', T.dark, 3.5);
            return;
        }
        if (state.look[state.slot] === item.id) { hero.avatar.play('nod'); return; }
        VoiceService.playPage();
        state.look[state.slot] = item.id;
        Save.setLook(state.look);
        hero.avatar.setLook(state.look, { spin: true });
        tip.hush();
        renderGrid();
    }

    function renderGrid() {
        for (const t of tiles) t.remove();
        tiles = WARDROBE[state.slot].map(item => {
            const open = isUnlocked(item, cleared);
            const on = state.look[state.slot] === item.id;
            const tile = ui.rounded('Item_' + item.id, grid, on ? T.yellow : T.panel, 1, 28);
            ui.size(tile, 200, 200);
            if (open) ui.addShadow(tile, 6);
            ui.addPulse(tile, 1.05, 0.2);
            // 格子裡是隊員穿上這一樣的樣子（不會動的小圖），拉近到那一類在身上的位置；超出小窗的裁掉
            const clip = ui.child('Clip', tile);
            ui.anchor(clip, [0.06, item.name ? 0.2 : 0.06], [0.94, 0.95]);
            const window = new Graphics();
            clip.addChild(window);
            clip.mask = window;
            clip.layoutFn = n => window.clear().roundRect(-n.pivotUV.x * n._w, -(1 - n.pivotUV.y) * n._h, n._w, n._h, 18).fill(0xffffff);
            const [from, to] = CLOSEUP[state.slot], zoom = 1 / (to - from);
            const preview = paintedNode(ui, 'Preview', clip, Object.assign({}, state.look, { [state.slot]: item.id }), { still: true });
            ui.anchor(preview, [0.5 - 0.4 * zoom, -from * zoom], [0.5 + 0.4 * zoom, (1 - from) * zoom]);
            if (item.name) {
                const name = ui.text('Name', tile, item.name, 24, on ? T.dark : T.ink, { bestFit: [11, 24] });
                ui.anchor(name, [0.04, 0.02], [0.96, 0.2]);
            }
            if (!open) {
                tile.alpha = 0.45;
                const lock = ui.rounded('Lock', tile, T.dark, 0.85, 14);
                ui.anchor(lock, [0.18, 0.42], [0.82, 0.62]);
                const lockText = ui.text('Text', lock, '還沒打開', 22, T.yellow, { bestFit: [10, 22] });
                ui.inset(lockText, 4);
            }
            tile.onTap(() => { tile.pulse.play(); wear(item, open); });
            tile.itemId = item.id;
            tile.locked = !open;
            return tile;
        });
    }

    screen.open = () => {
        state.look = myLook();
        hero.avatar.setLook(state.look);
        hero.avatar.play('wave');
        head.title.setText('我的探險隊員');
        let open = 0, all = 0;
        for (const slot of SLOTS) for (const item of WARDROBE[slot.id]) { all++; if (isUnlocked(item, cleared)) open++; }
        head.info.setText(open + ' / ' + all + ' 件');
        tip.hush();
        renderTabs();
        renderGrid();
        if (open < all) tip.say('暗暗的那幾件，要到 ' + GAMES.map(g => g.title).join('、') + ' 闖關才會打開。', T.dark, 5);
    };

    // 除錯：state、hero（avatar 物件）、pick(分類, id) 走跟手指一樣的路、tiles
    screen.game = {
        state,
        get hero() { return hero.avatar; },
        get tiles() { return tiles; },
        showSlot(id) { state.slot = id; renderTabs(); renderGrid(); },
        pick(slot, id) {
            state.slot = slot; renderTabs(); renderGrid();
            const item = WARDROBE[slot].find(i => i.id === id);
            if (item) wear(item, isUnlocked(item, cleared));
            return !!item;
        }
    };
    return screen;
}
