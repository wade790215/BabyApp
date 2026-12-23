// 摸一摸會叫：整頁 6 格，點誰誰叫（叫聲 → 名稱）、跳一下。
// 不出題、不換頁、不等誰，最適合 2 歲半的「我按下去，世界有反應」。
// 一次都從同一組挑（動物一頁、車子一頁），點小熊換一頁。
// 對應 Unity 的 TouchScreen ＋ Builder 的 CreateTouchScreen。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, UsageStats } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';

const ITEMS_PER_PAGE = 6;

export function create(parent, app) {
    const screen = ui.screen('TouchScreen', parent);

    // 六格正方形自動排 3×2，底下留一條給小熊
    const field = ui.child('Field', screen);
    ui.anchor(field, [0.05, 0.24], [0.95, 0.96]);
    ui.responsiveGrid(field);

    const { button: home } = ui.homeButton(screen);
    home.onTriggered(() => app.goHome());
    const mascot = createMascot(screen, [0.5, 0], [0, 100], 190);

    let items = [];
    let page = [];   // { card, sound }
    let decks = [];
    let deckCursor = -1;

    /** 只收有叫聲可以放的組：卡片自己有聲音，或整組有共用聲音。 */
    function buildDeckList() {
        decks = [];
        for (const deck of DeckLibrary.all) {
            if (deck.id === 'colors') continue;
            let usable = 0;
            for (const card of deck.cards) {
                if (card && card.hasImage && deck.soundFor(card)) usable++;
            }
            if (usable >= 2) decks.push(deck);
        }
        // 沒有任何叫聲的話退回有圖就好，至少還能聽名稱
        if (decks.length === 0) {
            for (const deck of DeckLibrary.all) {
                if (deck.id !== 'colors' && !deck.isArtPending()) decks.push(deck);
            }
        }
    }

    function clearItems() {
        for (const item of items) item.remove();
        items = [];
    }

    function nextPage() {
        if (decks.length === 0) return;
        deckCursor = (deckCursor + 1) % decks.length;
        const deck = decks[deckCursor];

        const pool = [];
        for (const card of deck.cards) {
            if (!card || !card.hasImage) continue;
            pool.push({ card, sound: deck.soundFor(card) });
        }
        rt.shuffle(pool);
        page = pool.slice(0, ITEMS_PER_PAGE);

        clearItems();
        page.forEach((entry, index) => {
            const { root: cell } = ui.tile('Item', field, 300, 300, 0xFFFFFF);
            ui.addPulse(cell);
            const thumb = ui.image('Thumb', cell, entry.card.image, { preserveAspect: true, maxSize: 512 });
            ui.inset(thumb, 24);
            cell.onTap(() => onItemTapped(index));
            items.push(cell);
            // 先把這一頁的聲音抓好，第一次點就不用等
            VoiceService.preload(entry.sound, entry.card.localizedVoice);
        });

        VoiceService.playPage();
        mascot.react(Pose.Happy, 1.0);
    }

    function* wiggle(node) {
        const duration = 0.6;
        let t = 0;
        while (t < duration) {
            t += rt.time.dt;
            const p = rt.clamp01(t / duration);
            node.setRot(Math.sin(p * Math.PI * 3) * 4 * (1 - p));
            yield;
        }
        node.setRot(0);
    }

    function onItemTapped(index) {
        if (index < 0 || index >= page.length) return;
        const entry = page[index];
        const item = items[index];
        item.pulse.play();
        item.start(wiggle(item));
        VoiceService.playCard(entry.sound, entry.card.localizedVoice);
        mascot.react(Pose.Surprised, 0.9, false);
        UsageStats.cardViewed(entry.card.id);
    }

    mascot.onTapped(nextPage);
    screen.onEnable(() => {
        buildDeckList();
        nextPage();
    });
    screen.onDisable(() => {
        clearItems();
        VoiceService.stopVoice();
    });

    return screen;
}
