// 營地小屋與種花 S8：花圃的兩張面板（只有 3D 營地用；什麼時候開、種和拔真的存檔是畫面 campscreen3d.js 做的）。
//   選花（openPick）：空的那一格＋袋子裡有種子時開。上面「種什麼花？」和「種子：N」，下面五種花各一顆大鈕（圖＋名字），點一顆＝host.plant(slot, kind)。
//   一朵花（openCard）：已經種了的那一格。名字、長到哪（小芽／花苞／開花了）、還要過幾關開花；小知識只在 flowerVisible（大人看過或 ?draft）時顯示。
//     「拔掉」要按兩次（第一次鈕上的字變成「再按一次就拔掉」、旁邊出「不要」；跟同步頁「關掉同步」同一種做法），第二次＝host.pull(slot)。
// 兩張都是 theme.js 的 sheet：暗底蓋住整個營地（手指點不到後面），點暗的地方或 ✕ 就關；關掉時拔掉的確認一起取消。
// 面板的上緣停在 0.84（營地最上面那一排鈕從 0.87 開始），不蓋住那一排。
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T, button, sheet } from '../theme.js';
import { iconNode } from '../avatar/itemart.js';
import { FLOWERS, STAGES, flowerById, flowerVisible } from '../garden.js';
import { GARDEN_PICK_TITLE, GARDEN_PULL, GARDEN_PULL_AGAIN, GARDEN_KEEP, GARDEN_FACT_LATER, gardenSeedLine, gardenStageName, gardenBloomNote } from '../camphints.js';

/** host：{ plant(slot, kind), pull(slot) }。回 { open, state, openPick, openCard, setSeeds, hideAll, disarm, centers }。 */
export function createGardenPanel(screen, host) {
    let slot = null, kind = null, armed = false;
    const center = node => { if (!node || !node.activeInHierarchy) return null; const r = node.rect, p = node.toWorld(r.centerX, r.centerY); return { x: p.x, y: p.y }; };

    // ----- 選花 -----
    const pick = sheet(screen, 'GardenPick', [0.1, 0.17], [0.9, 0.84]);
    const pickTitle = ui.text('Title', pick.panel, GARDEN_PICK_TITLE, 46, T.ink, { bestFit: [18, 46], align: 'left' });
    ui.anchor(pickTitle, [0.05, 0.8], [0.5, 0.96]);
    const pickSeeds = ui.text('Seeds', pick.panel, '', 38, T.yellow, { bestFit: [16, 38], align: 'right' });
    ui.anchor(pickSeeds, [0.5, 0.8], [0.88, 0.96]);
    const row = ui.child('Row', pick.panel);
    ui.anchor(row, [0.04, 0.08], [0.96, 0.76]);
    const tiles = {};
    FLOWERS.forEach((f, i) => {
        const n = FLOWERS.length;
        const tile = ui.rounded('Flower_' + f.id, row, T.panelLight, 1, 30);
        ui.anchor(tile, [i / n + 0.01, 0], [(i + 1) / n - 0.01, 1]);
        ui.addShadow(tile, 6);
        ui.addPulse(tile, 1.05, 0.2);
        const icon = iconNode(ui, 'Icon', tile, f.icon, { shadow: false });
        ui.anchor(icon, [0.16, 0.32], [0.84, 0.9]);      // 4:3 上格子比較窄：圖（照短邊放）不要伸出格子
        const name = ui.text('Name', tile, f.name, 40, T.ink, { bestFit: [16, 40] });
        ui.anchor(name, [0.04, 0.05], [0.96, 0.28]);
        tile.onTap(() => {
            if (!pick.open || slot === null) return;
            tile.pulse.play();
            host.plant(slot, f.id);
        });
        tiles[f.id] = tile;
    });
    pick.onHide(() => { if (!card.open) { slot = null; kind = null; } });
    // ----- 一朵花 -----
    const card = sheet(screen, 'GardenCard', [0.2, 0.17], [0.8, 0.84]);
    const cardIcon = ui.child('Icon', card.panel);
    let cardGlyph = null;
    ui.anchor(cardIcon, [0.05, 0.52], [0.3, 0.95]);
    const cardName = ui.text('Name', card.panel, '', 52, T.ink, { bestFit: [20, 52], align: 'left' });
    ui.anchor(cardName, [0.33, 0.8], [0.84, 0.96]);
    const cardStage = ui.text('Stage', card.panel, '', 40, T.yellow, { bestFit: [16, 40], align: 'left' });
    ui.anchor(cardStage, [0.33, 0.67], [0.95, 0.8]);
    const cardBloom = ui.text('Bloom', card.panel, '', 34, T.ink, { bestFit: [14, 34], align: 'left' });
    ui.anchor(cardBloom, [0.33, 0.54], [0.95, 0.67]);
    const cardFact = ui.text('Fact', card.panel, '', 32, T.dim, { bestFit: [14, 32], wrap: true });
    ui.anchor(cardFact, [0.06, 0.23], [0.94, 0.5]);
    const pull = button('Pull', card.panel, GARDEN_PULL, T.coral, { fontSize: 38 });
    ui.anchor(pull, [0.06, 0.04], [0.48, 0.19]);
    const keep = button('Keep', card.panel, GARDEN_KEEP, T.panelLight, { textColor: T.ink, fontSize: 38 });
    ui.anchor(keep, [0.56, 0.04], [0.94, 0.19]);
    const disarm = () => { armed = false; pull.setCaption(GARDEN_PULL); keep.setActive(false); };
    pull.onPress(() => {
        if (!card.open || slot === null) return;
        if (!armed) { armed = true; pull.setCaption(GARDEN_PULL_AGAIN); keep.setActive(true); VoiceService.playBloop(0.9); return; }
        disarm();
        host.pull(slot);
    });
    keep.onPress(() => disarm());
    card.onHide(() => { disarm(); if (!pick.open) { slot = null; kind = null; } });
    disarm();

    function fillCard(plot, draft) {
        const f = flowerById(plot.k) || { id: '', name: '花', icon: '🌼', fact: '' };     // 認不得的種類（存檔被改過、以後的新種類）：通用的名字和圖，照樣可以拔
        const g = Math.max(0, Math.min(STAGES - 1, Math.floor(Number(plot.g)) || 0));
        if (cardGlyph) cardGlyph.remove();
        cardGlyph = iconNode(ui, 'Glyph', cardIcon, g === 0 ? '🌱' : f.icon, { shadow: false });
        ui.stretch(cardGlyph);
        cardName.setText(f.name);
        cardStage.setText(gardenStageName(g));
        cardBloom.setText(gardenBloomNote(g, STAGES));
        cardFact.setText(flowerVisible(f.id, draft) ? f.fact : GARDEN_FACT_LATER);
        return { name: f.name, g };
    }

    const api = {
        get open() { return pick.open || card.open; },
        /** 除錯：{ which: 'pick'|'card'|null, slot, kind, armed, seedsText, name, stage, bloom, fact }。 */
        get state() {
            const which = pick.open ? 'pick' : card.open ? 'card' : null;
            return { which, slot, kind, armed, seedsText: pickSeeds.text, name: cardName.text, stage: cardStage.text, bloom: cardBloom.text, fact: cardFact.text };
        },
        openPick(at, seeds) {
            card.hide();
            slot = at; kind = null;
            pickSeeds.setText(gardenSeedLine(seeds));
            pick.show();
            VoiceService.playPage();
        },
        /** keepArm：同步進來重畫同一朵時不取消拔掉的確認（平常開一朵都是從沒確認開始）。 */
        openCard(at, plot, draft, keepArm) {
            pick.hide();
            const wasArmed = armed && keepArm && slot === at;
            slot = at; kind = plot.k;
            fillCard(plot, draft);
            if (!wasArmed) disarm();
            if (!card.open) { card.show(); VoiceService.playPage(); }
        },
        setSeeds(n) { pickSeeds.setText(gardenSeedLine(n)); },
        hideAll() { pick.hide(); card.hide(); slot = null; kind = null; },
        disarm,
        /** 除錯：面板上各個鈕的中心（Pixi global，測試發手指事件用）；沒開的回 null。outside＝暗底上、面板外面的一點。 */
        centers() {
            const out = { close: null, pull: null, keep: null, tiles: {}, outside: null };
            const sh = pick.open ? pick : card.open ? card : null;
            if (!sh) return out;
            const r = sh.panel.rect;
            out.close = center(sh.panel.children.find(c => c.name === 'Close'));
            if (sh === pick) for (const id of Object.keys(tiles)) out.tiles[id] = center(tiles[id]);
            else { out.pull = center(pull); out.keep = center(keep); }
            const a = sh.panel.toWorld(r.xMin, r.yMin), b = sh.panel.toWorld(r.xMax, r.yMax);
            out.panel = { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
            out.outside = { x: out.panel.x0 / 2, y: (out.panel.y0 + out.panel.y1) / 2 };
            return out;
        }
    };
    return api;
}
