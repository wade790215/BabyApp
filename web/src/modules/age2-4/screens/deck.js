// 卡片畫面：一次只看一張卡。進一個新主題的前幾張被「？」蓋著，點開才看得到、才有聲音；
// 同一組看熟了（開過幾張）之後蓋子就不再出現，換卡直接看圖聽聲音。
// 再點就是彈跳反應加重播。拖著卡片甩出去或按箭頭換卡；滑過這組最後一張會自動接到下一個主題。
// 「播放」是給家長用的自動翻頁。刻意沒有計時、沒有分數、沒有答錯。
// 對應 Unity 的 DeckScreen ＋ CardView ＋ CardDoor ＋ DraggableCard ＋ Builder 的 CreateDeckScreen / CreateCardPanel / CreateCover。
// 左下角的錄音鈕只有在 HTTPS 的網址上才會出現（瀏覽器的麥克風要 HTTPS 才給）；錄的聲音存在這台裝置上，
// 之後這張卡就先播錄音、不播內建的名稱語音。
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import { AppSettings } from '../../../core/settings.js';
import { VoiceService } from '../../../core/audio.js';
import { DeckLibrary, ColorPalette, UsageStats } from '../../../core/data.js';
import { createMascot, Pose } from '../../../core/mascot.js';
import { RecordingStore } from '../../../core/recorder.js';
import { recordButton } from '../../../core/recordbutton.js';

const C = ui.Colors;

const AUTOPLAY_PAUSE_SECONDS = 1.5; // 自動播放時，聲音播完後再停幾秒才翻頁
const COVERED_CARDS_PER_DECK = 3;   // 同一組打開幾張蓋子之後，後面的卡就不再蓋
const CHAIN_DECKS = true;           // 滑到最後一張再往後翻，自動接下一個主題
const YOUR_TURN_SECONDS = 2.2;      // 名字念完之後小熊托著臉安靜聽這麼久：留一個讓小孩跟著說的空檔（2026-12-13；不做語音辨識、不判斷有沒有說）
const AUTOPLAY_OFF = 0x7ED9A8;
const AUTOPLAY_ON = 0xFF9F68;

// ---------- 蓋子（CardDoor）----------

function createDoor(parent) {
    const cover = ui.rounded('Cover', parent, C.CoverYellow);
    ui.inset(cover, ui.BORDER);
    cover.setInteractable(false); // 點擊穿過去給卡片，由畫面決定要不要開蓋子
    const mark = ui.text('Mark', cover, '？', 260, C.Ink, { bestFit: [80, 260] });
    ui.anchor(mark, [0.2, 0.2], [0.8, 0.8]);

    const OPEN_SECONDS = 0.45, NUDGE_EVERY = 6;
    let closed = false, idle = 0, running = null;
    const door = {
        node: cover,
        get isClosed() { return closed; },
        /** 蓋子完全消失、圖已經整個露出來時叫。 */
        opened: null,
        close() {
            cover.stopAll();
            running = null;
            cover.setActive(true);
            cover.setScale(1);
            cover.alpha = 1;
            closed = true;
            idle = 0;
        },
        open() {
            if (!closed) return;
            closed = false;
            cover.stopAll();
            running = cover.start(function* () {
                let t = 0;
                while (t < OPEN_SECONDS) {
                    t += rt.time.dt;
                    const p = rt.clamp01(t / OPEN_SECONDS);
                    // 不先放大，平順地縮一點點同時淡出，像紙蓋被輕輕拿開
                    cover.setScale(rt.lerp(1, 0.9, rt.smoothStep(p)));
                    cover.alpha = 1 - p * p;
                    yield;
                }
                running = null;
                // 先通知再關掉自己
                if (door.opened) door.opened();
                cover.setActive(false);
            });
        },
        /** 直接拿掉蓋子，不播動畫也不通知（這張卡一開始就不蓋）。 */
        dismiss() {
            cover.stopAll();
            running = null;
            closed = false;
            cover.setActive(false);
        }
    };
    // 蓋著時隔一陣子才很輕地晃一下，暗示「這裡可以點」，不催
    cover.onUpdate(dt => {
        if (!closed) return;
        idle += dt;
        if (idle < NUDGE_EVERY) return;
        idle = 0;
        cover.start(function* () {
            const duration = 0.6;
            let t = 0;
            while (t < duration && closed) {
                t += rt.time.dt;
                const p = rt.clamp01(t / duration);
                cover.setScale(1 + 0.025 * Math.sin(p * Math.PI));
                yield;
            }
            if (closed) cover.setScale(1);
        });
    });
    return door;
}

// ---------- 畫面 ----------

export function create(parent, app) {
    const screen = ui.screen('DeckScreen', parent);

    // 外層 CardHolder 負責被拖著走，裡層 CardPanel 負責彈跳，兩個動畫動不同的物件才不會互相蓋掉。
    // 高度跟著螢幕走，寬度固定 900；在最窄的 4:3 平板上兩邊還留得下箭頭
    const holder = ui.child('CardHolder', screen);
    holder.setAnchors(0.5, 0.1, 0.5, 0.93);
    holder.setSizeDelta(900, 0);
    holder.setPos(0, 0);

    const { root: panel, fill } = ui.tile('CardPanel', holder, 0, 0, 0xFFFFFF);
    ui.inset(panel, 0);
    ui.addTapReaction(panel);

    const image = ui.image('CardImage', panel, null, { preserveAspect: true, maxSize: 1024 });
    ui.anchor(image, [0.08, 0.3], [0.92, 0.96]);
    const label = ui.text('NameLabel', panel, '', 130, C.Ink, { bestFit: [40, 130] });
    ui.anchor(label, [0.05, 0.03], [0.95, 0.28]);
    // 蓋子最後建，才會畫在圖的上面
    const door = createDoor(panel);

    const previous = ui.arrowButton('PreviousButton', screen, true);
    const next = ui.arrowButton('NextButton', screen, false);
    const { button: homeButton, face: homeFace } = ui.homeButton(screen);
    const autoplayBase = ui.roundButtonBase('AutoplayButton', screen, C.Mint, [0, 0], [250, 100], 120);
    ui.addIcon(autoplayBase.button, 'play', 0.5);
    const record = recordButton(screen, [0, 0], [100, 100], 150).button;
    const mascot = createMascot(screen, [0, 1], [130, -100], 190);
    const themedAccents = [previous.face, next.face, homeFace];

    let cards = [];
    let deck = null;
    let index = 0;
    let reveals = 0;
    let autoplay = null;
    let delayedPlay = null;
    let card = null;

    // ----- CardView -----

    const refreshName = () => { if (card) label.setText(card.localizedName); };
    ui.bindSettings(panel, refreshName);

    function bind(newCard, covered) {
        card = newCard;
        panel.reaction.reset();
        // 顏色卡：整張卡填滿那個顏色、不放色球，名稱移到正中間；深色底換白字
        const cardColor = ColorPalette.tryGet(card.id);
        const isColorCard = cardColor !== null;
        const hasImage = card.hasImage && !isColorCard;
        fill.setColor(isColorCard ? cardColor : 0xFFFFFF);
        label.setColor(isColorCard && ColorPalette.isDark(cardColor) ? 0xFFFFFF : C.Ink);
        image.setImage(hasImage ? card.image : null, 1024);
        image.setEnabled(hasImage);
        refreshName();
        // 還沒生圖的卡片讓名稱佔住整張卡，看起來才像一張卡而不是壞掉的畫面
        if (hasImage) ui.anchor(label, [0.05, 0.03], [0.95, 0.28]);
        else ui.anchor(label, [0.1, 0.3], [0.9, 0.7]);

        if (covered) {
            // 每張卡都從蓋著開始，名稱也藏著，打開才一起出現
            door.close();
            label.setEnabled(false);
        } else {
            door.dismiss();
            label.setEnabled(true);
        }
    }

    function reveal() {
        if (!door.isClosed) return;
        door.open();
        VoiceService.playDoor();
    }

    door.opened = () => {
        label.setEnabled(true);
        reveals++;
        mascot.react(Pose.Surprised, 1.2);
        playCurrentCard();
    };

    // ----- DraggableCard -----

    const SWIPE_THRESHOLD = 160, SWIPE_FRACTION = 0.25, FLICK_SPEED = 900;
    const FLY_DISTANCE = 1400, FLY_SECONDS = 0.22, SLIDE_IN_SECONDS = 0.28, SPRING_BACK_SECONDS = 0.25;
    const TILT_PER_UNIT = 0.02;
    const home = { x: 0, y: 0 };
    let animating = false, dragging = false;
    let pointerStart = { x: 0, y: 0 }, offset = { x: 0, y: 0 };
    let velocityX = 0, lastDragTime = 0;

    function* animate(toX, toY, toRot, seconds, easeOut) {
        const fromX = holder.posX, fromY = holder.posY, fromRot = holder.rot;
        let t = 0;
        while (t < seconds) {
            t += rt.time.dt;
            const p = rt.clamp01(t / seconds);
            const eased = easeOut ? 1 - Math.pow(1 - p, 3) : p * p;
            holder.setPos(rt.lerpUnclamped(fromX, toX, eased), rt.lerpUnclamped(fromY, toY, eased));
            holder.setRot(rt.lerpUnclamped(fromRot, toRot, eased));
            yield;
        }
        holder.setPos(toX, toY);
        holder.setRot(toRot);
    }

    function* flipRoutine(direction) {
        animating = true;
        VoiceService.stopVoice(); // 卡片開始飛出去的那一刻聲音就停
        // 飛出去：越飛越斜
        yield* animate(home.x + direction * FLY_DISTANCE, home.y, -direction * 18, FLY_SECONDS, false);
        if (direction < 0) advanceNext();
        else advancePrevious();
        // 新卡從另一邊進來
        holder.setPos(home.x - direction * FLY_DISTANCE * 0.5, home.y);
        holder.setRot(direction * 8);
        yield* animate(home.x, home.y, 0, SLIDE_IN_SECONDS, true);
        animating = false;
    }

    function* springBack() {
        animating = true;
        yield* animate(home.x, home.y, 0, SPRING_BACK_SECONDS, true);
        animating = false;
    }

    /** 用按鈕換卡：-1 往左飛（下一張），+1 往右飛（上一張）。 */
    function flip(direction) {
        if (cards.length === 0 || animating || dragging) return;
        holder.start(flipRoutine(direction < 0 ? -1 : 1));
    }

    ui.draggable(panel, {
        onBegin(e) {
            if (animating) return;
            pointerStart = screen.fromWorld(e.global);
            dragging = true;
            offset = { x: 0, y: 0 };
            velocityX = 0;
            lastDragTime = rt.time.now;
        },
        onDrag(e) {
            if (!dragging) return;
            const local = screen.fromWorld(e.global);
            const previousX = offset.x;
            offset = { x: local.x - pointerStart.x, y: local.y - pointerStart.y };
            // 平滑一下的橫向速度，放手時拿來判斷是不是「甩」
            const now = rt.time.now;
            const dt = Math.max(now - lastDragTime, 1e-4);
            velocityX = rt.lerp(velocityX, (offset.x - previousX) / dt, 0.5);
            lastDragTime = now;
            // 橫向跟手、縱向只跟一點點，重點是左右滑（小小孩常常斜著拖，縱向不算）
            holder.setPos(home.x + offset.x, home.y + offset.y * 0.15);
            holder.setRot(-offset.x * TILT_PER_UNIT);
        },
        onEnd() {
            if (!dragging) return;
            dragging = false;
            // 放手太久之後速度不算（停著想了一下才放開）
            if (rt.time.now - lastDragTime > 0.1) velocityX = 0;
            const threshold = Math.min(SWIPE_THRESHOLD, holder.w * SWIPE_FRACTION);
            const farEnough = Math.abs(offset.x) > threshold;
            const flicked = Math.abs(velocityX) > FLICK_SPEED && Math.abs(offset.x) > 40 &&
                Math.sign(velocityX) === Math.sign(offset.x);
            stopAutoplay();
            if ((farEnough || flicked) && offset.x < 0) holder.start(flipRoutine(-1));
            else if (farEnough || flicked) holder.start(flipRoutine(1));
            else holder.start(springBack());
        },
        onTap() {
            onCardTapped();
        }
    });

    holder.onDisable(() => {
        animating = false;
        dragging = false;
        holder.setPos(home.x, home.y);
        holder.setRot(0);
    });

    // ----- DeckScreen -----

    function open(newDeck, startAtEnd = false) {
        deck = newDeck;
        cards = deck.playableCards();
        reveals = 0; // 新主題：蓋子重新出現
        // 背景跟著設定走，主題色只打在按鈕上，每個主題一眼就不一樣又不會糊成一片
        for (const accent of themedAccents) accent.setColor(deck.themeColor);
        if (cards.length === 0) {
            index = 0;
            console.warn('[BabyApp] 卡片組「' + deck.name + '」沒有可用的卡片。');
            return;
        }
        index = startAtEnd ? cards.length - 1 : 0;
        show();
    }

    function advanceNext() {
        if (cards.length === 0) return;
        VoiceService.playPage();
        if (index + 1 >= cards.length && CHAIN_DECKS && tryOpenNeighbourDeck(1)) return;
        index = (index + 1) % cards.length;
        show();
    }

    function advancePrevious() {
        if (cards.length === 0) return;
        VoiceService.playPage();
        if (index === 0 && CHAIN_DECKS && tryOpenNeighbourDeck(-1)) return;
        index = (index - 1 + cards.length) % cards.length;
        show();
    }

    /** 翻過頭就接到隔壁的主題。只有一個主題時回 false，照舊繞圈。 */
    function tryOpenNeighbourDeck(step) {
        const decks = DeckLibrary.all;
        if (!deck || decks.length < 2) return false;
        const at = decks.indexOf(deck);
        if (at < 0) return false;
        // 往回翻是從上一組的最後一張接起
        open(decks[(at + step + decks.length) % decks.length], step < 0);
        mascot.react(Pose.Happy, 1.0);
        return true;
    }

    /** 把目前這張卡放上來。前幾張蓋著，聲音要等他自己把蓋子打開；看熟了之後直接露出來，等卡片滑進來就自己播。 */
    function show() {
        VoiceService.stopVoice();
        stopYourTurn();
        if (delayedPlay) { screen.stop(delayedPlay); delayedPlay = null; }
        const current = cards[index];
        const covered = reveals < COVERED_CARDS_PER_DECK;
        bind(current, covered);
        UsageStats.cardViewed(current.id);
        // 這張跟前後兩張的聲音、圖先抓好，翻過去不用等
        for (const offsetIndex of [0, 1, -1]) {
            const c = cards[(index + offsetIndex + cards.length) % cards.length];
            VoiceService.preload(deck.soundFor(c), c.localizedVoice);
        }
        if (!covered) {
            delayedPlay = screen.start(function* () {
                yield 0.15;
                while (animating) yield;
                delayedPlay = null;
                playCurrentCard();
            });
        }
    }

    function onCardTapped() {
        if (cards.length === 0 || animating) return;
        stopAutoplay();
        if (door.isClosed) {
            reveal();
            return;
        }
        panel.reaction.play();
        mascot.react(Pose.Happy, 1.0);
        playCurrentCard();
    }

    let yourTurn = null;   // 念完之後「換你說」的那個空檔
    let lastYourTurn = null;   // 給 ?debug 看：上一次留空檔是哪一張卡
    screen.yourTurn = { get last() { return lastYourTurn; }, get pending() { return !!yourTurn; } };
    function stopYourTurn() {
        if (yourTurn) screen.stop(yourTurn);
        yourTurn = null;
    }

    function playCurrentCard() {
        if (cards.length === 0) return;
        const current = cards[index];
        stopYourTurn();
        if (!autoplay) {
            yourTurn = screen.start(function* () {
                yield 0.3;                                  // 等這一張的聲音真的開始
                yield* VoiceService.waitForSpeech(0.15);
                yourTurn = null;
                if (autoplay || cards[index] !== current || animating) return;
                mascot.react(Pose.Think, YOUR_TURN_SECONDS, false);
                lastYourTurn = current.id;
            });
        }
        // 有自己錄的就用自己錄的，沒有才用內建語音（localizedVoice 自己會看）
        const voice = current.localizedVoice;
        // 卡片自己沒有叫聲就用這組共用的（水果全部都是咬一口的咔滋）
        VoiceService.playCard(deck ? deck.soundFor(current) : current.sound, voice);
    }

    // ----- 錄音 -----

    let recordingFor = null; // 按下錄音鈕時是哪一張卡
    record.started = () => {
        // 開始錄音時先讓喇叭安靜，免得把 App 自己的聲音錄進去
        stopAutoplay();
        VoiceService.stopVoice();
        recordingFor = cards.length > 0 ? cards[index] : null;
    };
    record.recorded = blob => {
        const target = recordingFor;
        recordingFor = null;
        if (!target) return;
        RecordingStore.save(target.id, blob).then(() => {
            UsageStats.recordingMade();
            if (!screen.activeInHierarchy || cards[index] !== target) return;
            mascot.react(Pose.Happy, 1.4);
            // 錄完馬上播一次：蓋著的話順便打開，本來就開著就直接重播
            if (door.isClosed) reveal();
            else playCurrentCard();
        }).catch(e => console.warn('[BabyApp] 錄音存不起來：', e && e.message ? e.message : e));
    };

    // ----- 自動播放（給家長用）-----

    function stopAutoplay() {
        if (!autoplay) return;
        screen.stop(autoplay);
        autoplay = null;
        autoplayBase.face.setColor(AUTOPLAY_OFF);
    }

    /** 每張：掀開（如果蓋著）→ 等聲音播完 → 停一下 → 翻下一張。聲音長短不一，不用猜秒數。 */
    function* autoplayRoutine() {
        while (cards.length > 0) {
            if (door.isClosed) {
                yield 0.8;
                reveal(); // 蓋子開完會播聲音
                yield 0.5;
            } else {
                // 沒蓋著的卡是滑進來後自己播的，等它開始
                yield 0.3;
            }
            let waited = 0;
            while (VoiceService.isSpeaking && waited < 8) {
                waited += rt.time.dt;
                yield;
            }
            yield AUTOPLAY_PAUSE_SECONDS;
            flip(-1);
            // 等卡片飛完、新卡滑進來
            yield 0.1;
            while (animating) yield;
        }
        autoplay = null;
    }

    previous.button.onTap(() => { stopAutoplay(); flip(1); });
    next.button.onTap(() => { stopAutoplay(); flip(-1); });
    autoplayBase.button.onTap(() => {
        if (autoplay) {
            stopAutoplay();
            return;
        }
        VoiceService.playTap();
        autoplayBase.face.setColor(AUTOPLAY_ON);
        autoplay = screen.start(autoplayRoutine());
    });
    homeButton.onTriggered(() => app.back(app.has('deckpick') ? 'deckpick' : 'home'));   // 回書櫃：那本書會從中間飛回架子上

    screen.onDisable(() => {
        autoplay = null;
        autoplayBase.face.setColor(AUTOPLAY_OFF);
        delayedPlay = null;
        VoiceService.stopVoice();
    });
    // 語言切換後名稱語音也換，重新抓一次
    AppSettings.onChanged(() => { if (screen.activeInHierarchy && card) refreshName(); });

    /** 打開一組卡片（main.js 的 app.openDeck 會叫）。 */
    screen.open = d => open(d, false);
    Object.defineProperty(screen, 'deckId', { get() { return deck ? deck.id : null; } });   // 現在是哪一組（書櫃要知道哪一本飛回架子）
    return screen;
}
