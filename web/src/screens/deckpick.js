// 選主題：首頁按「卡片」之後進來，每個卡片組一格（封面圖＋主題色），排成正方形格子。
// 對應 Unity 的 DeckPickScreen ＋ DeckButton ＋ Builder 的 CreateDeckPickScreen / BuildDeckButtonPrefab。
import * as ui from '../core/ui.js';
import { VoiceService } from '../core/audio.js';
import { DeckLibrary } from '../core/data.js';
import { FamilyLibrary } from '../core/family.js';
import { createMascot, Pose } from '../core/mascot.js';

function deckButton(parent, deck, onChosen) {
    const { root } = ui.tile('DeckButton_' + deck.id, parent, 400, 400, deck.themeColor);
    root.setRaycast(true);
    ui.addPulse(root);

    // 沒有專門封面圖時，就用這組的第一張卡片當封面
    let coverPath = deck.cover;
    if (!coverPath) {
        const playable = deck.playableCards();
        if (playable.length > 0) coverPath = playable[0].image;
    }
    const cover = ui.image('Cover', root, coverPath, { preserveAspect: true, maxSize: 512 });
    ui.anchor(cover, [0.14, 0.3], [0.86, 0.92]);

    const { label, group } = ui.tileLabel(root, deck.localizedName);
    ui.bindSettings(label, () => label.setText(deck.localizedName));
    ui.labelToggle(root, group, cover, [0.14, 0.3], [0.86, 0.92], [0.1, 0.1], [0.9, 0.9]);

    root.onTap(() => {
        root.pulse.play();
        VoiceService.playTap();
        onChosen(deck);
    });
    return root;
}

export function create(parent, app) {
    const screen = ui.screen('DeckPickScreen', parent);

    const grid = ui.child('DeckGrid', screen);
    ui.anchor(grid, [0.06, 0.05], [0.94, 0.9]);
    ui.responsiveGrid(grid);

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());
    const mascot = createMascot(screen, [0, 1], [130, -100], 190);

    const chosen = d => {
        mascot.react(Pose.Happy, 0.8);
        app.openDeck(d);
    };
    let built = false;
    let familyTile = null;
    let familyVersion = -1;
    screen.onEnable(() => {
        if (!built) {
            built = true;
            for (const deck of DeckLibrary.all) deckButton(grid, deck, chosen);
        }
        // 家人卡不在 DeckLibrary 裡，永遠排最後；家長改過照片或錄音就把那一格重做（封面是第一張可玩的照片）
        if (familyVersion === FamilyLibrary.version) return;
        familyVersion = FamilyLibrary.version;
        if (familyTile) {
            familyTile.remove();
            familyTile = null;
        }
        const family = FamilyLibrary.deck;
        if (family) familyTile = deckButton(grid, family, chosen);
    });

    return screen;
}
