// 營地的 HUD 和面板（2D 營地、3D 營地共用）：講話的泡泡、左上的標題、右上的鈕（出發、圖鑑、背包、佈置）、
// 靠近東西時畫面下面的字牌、搖桿的圓圈、背包、三選一（瓶中信、考考你）、告示板、營火。
// 內容是從 camp2d.js 照抄出來的（樣子、字、位置、行為都沒改）；只是把「畫面那邊才知道的事」改成走 host。
// 這時候 camp2d.js 還沒改成用它，只有新的 3D 營地畫面（campscreen3d.js）要用。
//
// createCampPanels(screen, nav, host) → panels
//   screen：ui.screen 的根。面板節點都建在它底下（建的順序＝前後順序：字牌、搖桿圈、泡泡、右上的鈕、四張面板由後往前）。
//           觸控層（接手指的那片 ui.stretch）請畫面自己在呼叫這個函式「之前」建好，字牌和搖桿圈才會蓋在它上面（字牌不接點擊）。
//   nav：{ show(name, arg) }，按「出發」「圖鑑」、看圖鑑、去遊戲時用。
//   host：畫面那一邊幫忙的事（欄位都要有）：
//     takeOut(find) → boolean   背包裡點了一樣東西時叫：畫面把它放回地上；成功回 true（面板會重畫），
//                               失敗（地上滿了、沒空位）回 false，並自己叫 panels.bagNote(原因)。
//                               畫面那邊放好之後要自己叫 panels.refreshBag()。
//     tendPlant()               告示板上點「澆花」那一件（Daily.begin 回 panel 'care'）時叫：畫面讓隊員走到盆栽澆水。
//     refreshFixed()            瓶中信答對之後叫（Daily.readBottle 之後）：畫面重新對一次瓶子、訪客、盆栽有沒有出現、長到哪一階。
//     mode() → 'walk'|'decorate'   現在的模式（按「佈置」鈕時決定下一個模式用）。
//     setMode(next)             按「佈置」鈕時叫：畫面做它那一半（停下走路、放掉搖桿、清掉選到的、鏡頭…），
//                               最後要叫 panels.setMode(next) 讓按鈕的字、顯示、說明的泡泡換掉。
//     （營地小屋 S5，可以不給：2D 沒有）area() → 'yard'|'hut'、hutStyle() → { wall, floor }、setHutStyle(wall, floor)：
//                               室內佈置時圖鑑的位置換成「牆和地板」，開 openHutStyle() 那張面板（五款牆、五款地板）。
//
// 回傳的成員（panels）：
//   say(options)／hush()        講話的泡泡。options：{ title, text, action: { caption, fn }, seconds }；hush 收起來。
//   lastSay                     最近一次 say 的 options（除錯用）；bubble＝泡泡的節點（看 .active）
//   chip(text|null)             靠近時的字牌：給字就顯示、null 就藏（每幀叫也可以，字沒變不重設）；chipActive 現在有沒有顯示
//   stick.show(global) → { x, y, r, scale }   搖桿圈出現在手指按下的地方；r＝半徑（單位是螢幕像素）、
//                               scale＝螢幕像素 ÷ 畫面（設計）座標（800×450 的視窗量到 { r: 47.5, scale: 0.5 }，1600×900 是 { r: 95, scale: 1 }）
//   stick.knob(dx, dy)          搖桿頭移到離圓心 (dx, dy) 的地方；dx、dy 吃的是螢幕像素（呼叫的人先夾在 r 以內）
//   stick.hide()
//   buttons                     { go, book, bag, deco, bookDot, titleText }（節點；佈置時拖到 bag 上要 setFace／containsWorld 用）
//   setMode(mode)               按鈕的字、顯示、說明的泡泡（見 host.setMode）
//   openBag()／renderBag()／refreshBag()／bagged()／bagNote(text)
//   ask(options)／asking／answer(right)    三選一（options：{ title, text, choices, answer, fact, onRight }）
//   openToday()／todayCards／startTask(task)   告示板
//   openFire()／fireCards       營火
//   openBottle()／openQuiz(id)  瓶中信、考考你（走 ask）
//   refreshDot()                圖鑑鈕上「有沒看過的新東西」的黃點
//   sheets                      { bag, ask, today, fire }（theme.sheet 回的物件，有 .open／.show()／.hide()）
//   anyOpen()／hideAll()
//
// 用這支的畫面自己要做的事（panels 不會幫忙；括號裡是 camp2d.js 現在的行號，照抄的樣子在那裡看）：
//  1. 字牌的字畫面自己組：'點一下：' + 名字。擺設用 find.name、訪客而且今天有來用 Daily.visitor().who.name、
//     其他固定物用那個地點的 label（230）。
//  2. 字牌藏不藏每幀自己決定：沒有靠近的東西、不在 walk 模式、或 panels.anyOpen() 時給 chip(null)（276-278）。
//  3. 推搖桿的每一幀要 panels.hush()（237）；點擊、走去固定物、開始拖擺設的時候也先 hush()（345、736、351）。
//  4. 鍵盤：panels.anyOpen() 時不理（178，那一行也先看畫面有沒有在顯示）。
//     （camp2d 只有鍵盤這裡擋面板；搖桿和點擊靠面板蓋住整個畫面、手指碰不到下面那層，不是程式去擋的。）
//  5. host.setMode(next) 要自己做：停下走路、放掉搖桿並且叫 panels.stick.hide()（panels.setMode 不會幫忙藏圈圈）、
//     鍵盤的按鍵歸零、清掉選到的和拖到一半的，最後叫 panels.setMode(next)（430-442）。
//  6. 畫面的 open()：先叫自己的 setMode('walk')（「完成 ✓」才會變回「佈置」，813），再 panels.hideAll()、
//     panels.refreshBag()、panels.refreshDot()，最後是歡迎詞或 announce，沒有就 panels.hush()（819-832）。
//  7. 畫面的 refresh()（存檔因為同步變了）要叫 panels.refreshBag()、panels.refreshDot()（805）。
//  8. 佈置時把擺設拖到「背包」鈕上：畫面自己用 panels.buttons.bag.containsWorld(e.global) 判斷，
//     反白是 setFace(over ? T.yellow : T.panel, over ? T.dark : T.ink)；放手時和 onDisable 時要還原成
//     setFace(T.panel, T.ink)；手指在背包上時不做往上（畫面頂端、背包那一邊）的邊緣自動捲動（315-319、325、840）。
//  9. 收進背包（stow）之後要 panels.refreshBag()，再 say 那句「收進背包了」（493-498）。
//     點擺設（tellItem）要 Save.markSeen、panels.refreshDot()、say 一個帶「看圖鑑 ›」的泡泡（453-456）。
// 10. 訪客泡泡的 action 叫 panels.startTask(v.task)（790）；告示板、營火、瓶子三個固定物各自先
//     VoiceService.playPage() 再開對應的面板：openToday／openFire／openBottle（742、748、780）。
// 11. 留在畫面的字串要自己從 camp2d.js 搬：GREETINGS（40）、WHY（39）、歡迎詞（831）、announce（809-811）、
//     收進背包那句（498）、盆栽那幾句（759-763）。
// 12. 除錯物件自己拼：game.bubble = panels.bubble.active ? panels.lastSay : null；game.sheets 從 panels.sheets[k].open 來；
//     startTask(kind) 要自己先用 Daily.tasks() 找到那件 task 再叫 panels.startTask(task)（857-859、882）。
// 13. host 要用包一層的寫法（takeOut: f => takeOut(f)）：那些函式常常是後面才宣告的 const，
//     直接寫 { takeOut, tendPlant } 在建立當下就會丟 ReferenceError。panels 不檢查 host 齊不齊，
//     少了欄位要等按下去才壞。
// 14. 觸控層（整片接手指的節點）要在呼叫 createCampPanels「之前」建，字牌和搖桿圈蓋在它上面但不接點擊。
//     （camp2d 是建在字牌後面的，所以現成的程式不能照抄這一點。）
import * as ui from '../../../core/ui.js';
import { VoiceService } from '../../../core/audio.js';
import { T, button, sheet, shake } from '../theme.js';
import { Save } from '../save.js';
import { Daily } from '../daily.js';
import { findById, ownedFinds, ownedDeco, factVisible, diary } from '../finds.js';
import { decorateHint, bagHint, HUT_STYLE_BUTTON, HUT_STYLE_WALL, HUT_STYLE_FLOOR } from '../camphints.js';
import { HUT_WALLS, HUT_FLOORS, hutStyleOf } from '../hutplan.js';
import { drawSwatch } from '../camp3d/hut3d.js';
import { Sprite, Texture } from '../../../../vendor/pixi.min.mjs';
import { paintedNode } from '../avatar/painted.js';
import { myLook } from '../avatar/mylook.js';
import { iconNode } from '../avatar/itemart.js';

const STICK_RADIUS = 95;     // 搖桿的半徑（畫面座標）
const BAG_PAGE = 8;

const shuffled = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

export function createCampPanels(screen, nav, host) {
    // ----- 靠近一樣東西時，畫面下面中間寫它的名字（放在地圖上會蓋到隊員） -----
    const chipNode = ui.rounded('NearChip', screen, T.bg, 0.86, 24);
    ui.anchor(chipNode, [0.36, 0.025], [0.64, 0.095]);
    const chipText = ui.text('Text', chipNode, '', 30, T.yellow, { bestFit: [14, 30] });
    ui.inset(chipText, 6);
    chipNode.setActive(false);
    let chipShown = null;
    function chip(text) {
        if (text == null) { chipShown = null; chipNode.setActive(false); return; }
        if (text !== chipShown) { chipShown = text; chipText.setText(text); }
        chipNode.setActive(true);
    }

    // ----- 搖桿的圓圈 -----
    const pad = ui.circle('Stick', screen, 0xFFFFFF, 0.22);
    pad.setAnchors(0, 0, 0, 0); pad.setPivot(0.5, 0.5); pad.setSizeDelta(STICK_RADIUS * 2, STICK_RADIUS * 2);
    const knobNode = ui.circle('Knob', pad, 0xFFFFFF, 0.7);
    knobNode.setAnchors(0.5, 0.5, 0.5, 0.5); knobNode.setPivot(0.5, 0.5); knobNode.setSizeDelta(STICK_RADIUS * 0.8, STICK_RADIUS * 0.8);
    pad.setActive(false);
    const pxScale = global => {      // 螢幕 1 像素＝畫面座標幾個單位
        const p = screen.fromWorld(global), a = screen.fromWorld({ x: global.x + 100, y: global.y });
        return Math.abs(a.x - p.x) / 100 || 1;
    };
    let stickScale = 1;
    const stick = {
        show(global) {
            const p = screen.fromWorld(global), r = screen.rect, scale = pxScale(global);
            stickScale = 1 / scale;
            pad.setPos(p.x - r.xMin, p.y - r.yMin);
            knobNode.setPos(0, 0);
            pad.setActive(true);
            return { x: global.x, y: global.y, r: STICK_RADIUS / scale, scale: 1 / scale };
        },
        knob(dx, dy) { knobNode.setPos(dx / stickScale, -dy / stickScale); },
        hide() { pad.setActive(false); }
    };

    // ----- 講話的泡泡（畫面上面中間） -----
    const bubble = ui.rounded('Bubble', screen, T.bg, 0.93, 34);
    ui.anchor(bubble, [0.2, 0.635], [0.8, 0.855]);
    ui.addShadow(bubble, 6);
    bubble.setRaycast(true);
    const bubbleTitle = ui.text('Title', bubble, '', 38, T.yellow, { bestFit: [16, 38], align: 'left' });
    ui.anchor(bubbleTitle, [0.04, 0.68], [0.7, 0.96]);
    const bubbleText = ui.text('Text', bubble, '', 34, T.ink, { bestFit: [15, 34], wrap: true, align: 'left' });
    ui.anchor(bubbleText, [0.04, 0.06], [0.96, 0.7]);
    const bubbleAction = button('Action', bubble, '', T.yellow, { fontSize: 28, radius: 18 });
    ui.anchor(bubbleAction, [0.72, 0.7], [0.97, 0.95]);
    let bubbleTimer = null, bubbleFn = null, lastSay = null;
    bubbleAction.onPress(() => { const fn = bubbleFn; hush(); if (fn) fn(); });
    bubble.onTap(() => hush());
    function say(options) {
        lastSay = options;
        bubbleTitle.setText(options.title || '');
        bubbleText.setText(options.text || '');
        ui.anchor(bubbleText, [0.04, 0.06], [0.96, options.title || options.action ? 0.7 : 0.94]);
        bubbleAction.setActive(!!options.action);
        if (options.action) bubbleAction.setCaption(options.action.caption);
        bubbleFn = options.action ? options.action.fn : null;
        // 佈置時泡泡不擋手指（它蓋在帳篷上，點下去要照樣給固定物回饋、拖擺設拖畫面也不能被泡泡吃掉）；有按鈕的泡泡和平常照舊
        bubble.setInteractable(!(host.mode() === 'decorate' && !options.action));
        bubble.setActive(true);
        if (bubbleTimer) screen.stop(bubbleTimer);
        bubbleTimer = screen.start(function* () { yield options.seconds || 9; bubble.setActive(false); });
    }
    function hush() {
        if (bubbleTimer) screen.stop(bubbleTimer);
        bubbleTimer = null;
        bubble.setActive(false);
    }
    bubble.setActive(false);

    // ----- 右上的鈕 -----
    const titleBar = ui.rounded('TitleBar', screen, T.bg, 0.86, 30);
    ui.anchor(titleBar, [0.02, 0.875], [0.27, 0.975]);
    const titleText = ui.text('Title', titleBar, '探險隊營地', 44, T.ink, { bestFit: [18, 44] });
    ui.inset(titleText, 8);
    const go = button('Go', screen, '出發 ›', T.yellow, { fontSize: 42 });
    ui.anchor(go, [0.8, 0.87], [0.975, 0.975]);
    go.onPress(() => { VoiceService.playPage(); nav.show('hub'); });
    const bookButton = button('Book', screen, '圖鑑', T.panel, { fontSize: 38, textColor: T.ink });
    ui.anchor(bookButton, [0.64, 0.87], [0.785, 0.975]);
    bookButton.onPress(() => { VoiceService.playPage(); nav.show('book'); });
    const bookDot = ui.circle('Dot', bookButton, T.yellow);
    ui.place(bookDot, [1, 1], [1, 1], [-10, -10], [26, 26]);
    const bagButton = button('Bag', screen, '背包', T.panel, { fontSize: 38, textColor: T.ink });
    ui.anchor(bagButton, [0.48, 0.87], [0.625, 0.975]);
    bagButton.onPress(() => openBag());
    const decoButton = button('Decorate', screen, '佈置', T.panel, { fontSize: 38, textColor: T.ink });
    ui.anchor(decoButton, [0.32, 0.87], [0.465, 0.975]);
    decoButton.onPress(() => { VoiceService.playPage(); host.setMode(host.mode() === 'decorate' ? 'walk' : 'decorate'); });
    // 營地小屋 S5：室內佈置時，圖鑑那個位置換成「牆和地板」（host.area() === 'hut' 才出現；2D 沒有 host.area，永遠不出現）
    const styleButton = button('HutStyle', screen, HUT_STYLE_BUTTON, T.panel, { fontSize: 34, textColor: T.ink });
    ui.anchor(styleButton, [0.64, 0.87], [0.785, 0.975]);
    styleButton.onPress(() => { VoiceService.playPage(); openHutStyle(); });
    styleButton.setActive(false);
    const inHut = () => typeof host.area === 'function' && host.area() === 'hut';

    /** 按鈕的字、顯示、說明的泡泡（畫面自己的那一半在 host.setMode 裡做）。 */
    function setMode(next) {
        const on = next === 'decorate';
        hush();
        decoButton.setCaption(on ? '完成 ✓' : '佈置');
        decoButton.setFace(on ? T.yellow : T.panel, on ? T.dark : T.ink);
        go.setActive(!on); bookButton.setActive(!on);
        styleButton.setActive(on && inHut());
        if (!on && styleSheet.open) styleSheet.hide();
        titleText.setText(on ? '佈置中' : '探險隊營地');
        chip(null);
        if (on) say({ text: decorateHint(groundCount(), bagged().length), seconds: 8 });
    }

    const refreshDot = () => bookDot.setActive(ownedFinds((g, l) => Save.stars(g, l)).some(f => !Save.seen(f.id)));

    // ----- 背包 -----
    const bagSheet = sheet(screen, 'BagSheet', [0.16, 0.2], [0.84, 0.82]);
    const bagTitle = ui.text('Title', bagSheet.panel, '背包', 44, T.ink, { bestFit: [18, 44], align: 'left' });
    ui.anchor(bagTitle, [0.05, 0.82], [0.8, 0.96]);
    const bagGrid = ui.child('Grid', bagSheet.panel);
    ui.anchor(bagGrid, [0.05, 0.2], [0.95, 0.8]);
    ui.centeredRows(bagGrid, 2, 14, 30, 190);
    const bagNoteText = ui.text('Note', bagSheet.panel, '', 28, T.dim, { bestFit: [13, 28] });
    ui.anchor(bagNoteText, [0.2, 0.04], [0.8, 0.17]);
    const bagPrev = button('Prev', bagSheet.panel, '‹', T.panelLight, { textColor: T.ink, fontSize: 44 });
    ui.anchor(bagPrev, [0.05, 0.04], [0.17, 0.17]);
    const bagNext = button('Next', bagSheet.panel, '›', T.panelLight, { textColor: T.ink, fontSize: 44 });
    ui.anchor(bagNext, [0.83, 0.04], [0.95, 0.17]);
    let bagPage = 0, bagTiles = [];
    const bagged = () => ownedDeco((g, l) => Save.stars(g, l)).filter(f => Save.where(f.id) === 'bag');      // 小屋裡的也帶 bag: 1，所以一律問 where（營地小屋與種花 S1）
    /** 地上現在有幾件擺設（畫面給；沒給就當作有，講舊的那句）。 */
    const groundCount = () => (typeof host.groundCount === 'function' ? host.groundCount() : 1);
    function refreshBag() {
        const n = bagged().length;
        bagButton.setCaption(n ? '背包 ' + n : '背包');
    }
    function renderBag() {
        for (const t of bagTiles) t.remove();
        const list = bagged(), pages = Math.max(1, Math.ceil(list.length / BAG_PAGE));
        bagPage = Math.max(0, Math.min(pages - 1, bagPage));
        bagTiles = list.slice(bagPage * BAG_PAGE, bagPage * BAG_PAGE + BAG_PAGE).map(find => {
            const tile = ui.rounded('Bag_' + find.id, bagGrid, T.panelLight, 1, 26);
            ui.size(tile, 180, 180);
            ui.addPulse(tile, 1.05, 0.2);
            const icon = iconNode(ui, 'Icon', tile, find.icon, { shadow: false });
            ui.anchor(icon, [0.15, 0.24], [0.85, 0.96]);
            const name = ui.text('Name', tile, find.name, 24, T.ink, { bestFit: [11, 24] });
            ui.anchor(name, [0.04, 0.03], [0.96, 0.24]);
            tile.onTap(() => { tile.pulse.play(); VoiceService.playPage(); if (host.takeOut(find)) renderBag(); });
            tile.findId = find.id;
            return tile;
        });
        bagPrev.setActive(pages > 1);
        bagNext.setActive(pages > 1);
        bagNoteText.setText(bagHint(groundCount(), list.length, !!host.area && host.area() === 'hut'));
    }
    bagPrev.onPress(() => { bagPage--; renderBag(); });
    bagNext.onPress(() => { bagPage++; renderBag(); });
    function openBag() { hush(); bagPage = 0; renderBag(); bagSheet.show(); }

    // ----- 營地小屋 S5：牆和地板（host.hutStyle() → { wall, floor }、host.setHutStyle(wall, floor)；一開始五款都能選） -----
    const styleSheet = sheet(screen, 'HutStyleSheet', [0.12, 0.12], [0.88, 0.88]);
    const styleTitle = ui.text('Title', styleSheet.panel, HUT_STYLE_BUTTON, 44, T.ink, { bestFit: [18, 44], align: 'left' });
    ui.anchor(styleTitle, [0.05, 0.86], [0.8, 0.97]);
    const styleTiles = { wall: [], floor: [] };
    /** 一張小樣：canvas 畫好（hut3d 的 drawSwatch，跟屋裡同一支畫法）包成 Sprite，跟著格子的大小縮放。 */
    function swatchNode(parent, kind, id) {
        const cv = document.createElement('canvas');
        cv.width = 128; cv.height = 128;
        const ctx = cv.getContext('2d');
        ctx.scale(0.5, 0.5);
        drawSwatch(ctx, kind, id);
        const node = ui.child('Swatch', parent);
        const sprite = new Sprite(Texture.from(cv));
        node.addChild(sprite);
        node.layoutFn = n => { sprite.width = n._w; sprite.height = n._h; sprite.position.set(-n.pivotUV.x * n._w, (n.pivotUV.y - 1) * n._h); };
        return node;
    }
    for (const [kind, list, y0, y1, label] of [['wall', HUT_WALLS, 0.46, 0.84, HUT_STYLE_WALL], ['floor', HUT_FLOORS, 0.05, 0.43, HUT_STYLE_FLOOR]]) {
        const cap = ui.text('Label_' + kind, styleSheet.panel, label, 34, T.dim, { bestFit: [14, 34], align: 'left' });
        ui.anchor(cap, [0.04, y0], [0.14, y1]);
        list.forEach((s, i) => {
            const x0 = 0.15 + i * 0.165;
            const tile = ui.rounded('Style_' + kind + '_' + s.id, styleSheet.panel, T.panelLight, 1, 22);
            ui.anchor(tile, [x0, y0], [x0 + 0.15, y1]);
            ui.addPulse(tile, 1.05, 0.2);
            const sw = swatchNode(tile, kind, s.id);
            ui.anchor(sw, [0.1, 0.27], [0.9, 0.93]);
            const name = ui.text('Name', tile, s.name, 26, T.ink, { bestFit: [11, 26] });
            ui.anchor(name, [0.04, 0.03], [0.96, 0.25]);
            tile.onTap(() => {
                tile.pulse.play();
                VoiceService.playTap();
                const cur = currentStyle();
                if (kind === 'wall') host.setHutStyle(s.id, cur.floor); else host.setHutStyle(cur.wall, s.id);
                markStyle();
            });
            tile.styleId = s.id; tile.nameNode = name;
            styleTiles[kind].push(tile);
        });
    }
    const currentStyle = () => hutStyleOf(typeof host.hutStyle === 'function' ? host.hutStyle() : null);
    /** 選到的那一款格子是黃的。 */
    function markStyle() {
        const cur = currentStyle();
        for (const kind of ['wall', 'floor']) for (const t of styleTiles[kind]) { const on = t.styleId === cur[kind]; t.setColor(on ? T.yellow : T.panelLight); t.nameNode.setColor(on ? T.dark : T.ink); }
    }
    function openHutStyle() {
        if (typeof host.setHutStyle !== 'function') return;
        hush(); markStyle(); styleSheet.show();
    }

    // ----- 一題三選一的面板（瓶中信、考考你共用） -----
    const askSheet = sheet(screen, 'AskSheet', [0.17, 0.12], [0.83, 0.88]);
    const askTitle = ui.text('Title', askSheet.panel, '', 40, T.yellow, { bestFit: [16, 40], align: 'left' });
    ui.anchor(askTitle, [0.05, 0.85], [0.82, 0.97]);
    const askText = ui.text('Text', askSheet.panel, '', 42, T.ink, { bestFit: [18, 42], wrap: true });
    ui.anchor(askText, [0.06, 0.5], [0.94, 0.84]);
    const askChoices = ui.child('Choices', askSheet.panel);
    ui.anchor(askChoices, [0.05, 0.25], [0.95, 0.48]);
    ui.evenStrip(askChoices, true, 14, 30);
    const askFact = ui.text('Fact', askSheet.panel, '', 34, T.mint, { bestFit: [15, 34], wrap: true });
    ui.anchor(askFact, [0.06, 0.04], [0.94, 0.24]);
    let askNodes = [], asking = null;
    function ask(options) {
        asking = { options, solved: false, wrong: 0 };
        hush();
        askTitle.setText(options.title);
        askText.setText(options.text);
        askFact.setText('');
        for (const n of askNodes) n.remove();
        askNodes = shuffled(options.choices.map((c, i) => ({ c, right: i === options.answer }))).map((choice, i) => {
            const b = button('Choice' + i, askChoices, choice.c, T.panelLight, { textColor: T.ink, fontSize: 36 });
            ui.size(b, 300, 130);
            b.right = choice.right;
            b.onPress(() => {
                if (asking.solved) return;
                if (!choice.right) { asking.wrong++; shake(b); b.setDisabled(true); VoiceService.playBloop(0.7); askFact.setColor(T.dim); askFact.setText('再想想看，換一個。'); return; }
                asking.solved = true;
                b.setFace(T.mint, T.dark);
                VoiceService.playCorrect();
                askFact.setColor(T.mint);
                askFact.setText(options.fact || '答對了！');
                if (options.onRight) options.onRight();
            });
            return b;
        });
        askSheet.show();
    }

    // ----- 告示板：今天島上的事 -----
    const todaySheet = sheet(screen, 'TodaySheet', [0.08, 0.14], [0.92, 0.86]);
    const todayTitle = ui.text('Title', todaySheet.panel, '今天島上的事', 46, T.ink, { bestFit: [18, 46], align: 'left' });
    ui.anchor(todayTitle, [0.04, 0.84], [0.8, 0.97]);
    const todayCardsNode = ui.child('Cards', todaySheet.panel);
    ui.anchor(todayCardsNode, [0.03, 0.14], [0.97, 0.83]);
    const todayNote = ui.text('Note', todaySheet.panel, '想做哪一件都可以，不做也沒關係；沒做的不會不見。', 26, T.dim, { bestFit: [12, 26] });
    ui.anchor(todayNote, [0.04, 0.02], [0.96, 0.13]);
    let todayNodes = [];
    function startTask(task) {
        todaySheet.hide();
        const r = Daily.begin(task);
        if (r.show) { VoiceService.playPage(); nav.show(r.show[0], r.show[1]); return; }
        if (r.panel === 'bottle') openBottle();
        else if (r.panel === 'quizme') openQuiz(r.param);
        else if (r.panel === 'care') host.tendPlant();
    }
    function openToday() {
        hush();
        for (const n of todayNodes) n.remove();
        const tasks = Daily.tasks();
        todayNodes = tasks.map((task, i) => {
            const w = 1 / Math.max(3, tasks.length);
            const card = ui.rounded('Task_' + task.kind, todayCardsNode, T.panelLight, 1, 32);
            ui.anchor(card, [i * w + 0.012, 0], [(i + 1) * w - 0.012, 1]);
            const title = ui.text('Title', card, task.title, 38, T.yellow, { bestFit: [16, 38], wrap: true });
            ui.anchor(title, [0.06, 0.72], [0.94, 0.96]);
            const text = ui.text('Say', card, task.say, 30, T.ink, { bestFit: [14, 30], wrap: true });
            ui.anchor(text, [0.07, 0.3], [0.93, 0.72]);
            const b = button('Do', card, task.done ? '✓ 做過了，再一次' : '去看看 ›', task.done ? T.panel : T.yellow, { fontSize: 30, textColor: task.done ? T.ink : T.dark });
            ui.anchor(b, [0.1, 0.06], [0.9, 0.25]);
            b.onPress(() => startTask(task));
            card.task = task;
            return card;
        });
        todayNote.setText(tasks.length ? '想做哪一件都可以，不做也沒關係；沒做的不會不見。' : '今天島上很安靜。去挑一座島闖關吧！');
        todaySheet.show();
    }
    function openBottle() {
        const b = Daily.bottle();
        if (!b) { say({ text: '瓶子裡的信都讀完了。', seconds: 4 }); return; }
        ask({
            title: '瓶中信　第 ' + (b.index + 1) + ' 封', text: b.letter.text, choices: b.letter.choices, answer: 0,
            fact: b.showFact ? b.letter.fact : '答對了！',
            onRight: () => { Daily.readBottle(); host.refreshFixed(); }
        });
    }
    function openQuiz(id) {
        const find = findById(id);
        if (!find || !find.quiz) return;
        ask({
            title: '考考你：' + find.name, text: find.quiz.q, choices: find.quiz.choices, answer: find.quiz.a,
            fact: factVisible(find, Daily.draft) ? find.fact : '答對了！',
            onRight: () => Daily.note('quizme', id)
        });
    }

    // ----- 營火：給大人接話 -----
    const fireSheet = sheet(screen, 'FireSheet', [0.1, 0.14], [0.9, 0.86]);
    const fireTitle = ui.text('Title', fireSheet.panel, '營火邊聊聊（給大人）', 44, T.ink, { bestFit: [18, 44], align: 'left' });
    ui.anchor(fireTitle, [0.04, 0.84], [0.8, 0.97]);
    const fireCardsNode = ui.child('Cards', fireSheet.panel);
    ui.anchor(fireCardsNode, [0.03, 0.2], [0.97, 0.83]);
    const fireNote = ui.text('Note', fireSheet.panel, '', 26, T.dim, { bestFit: [12, 26], align: 'left' });
    ui.anchor(fireNote, [0.04, 0.03], [0.7, 0.17]);
    const fireMore = button('More', fireSheet.panel, '換一批', T.panelLight, { textColor: T.ink, fontSize: 32 });
    ui.anchor(fireMore, [0.74, 0.04], [0.96, 0.17]);
    let fireNodes = [], fireOffset = 0;
    function fireList() {
        const d = diary((g, l) => Save.stars(g, l), (g, l) => Save.at(g, l));
        return d.dated.concat(d.old).map(e => e.find);
    }
    function renderFire() {
        for (const n of fireNodes) n.remove();
        const all = fireList();
        if (fireOffset >= all.length) fireOffset = 0;
        const list = all.slice(fireOffset, fireOffset + 3);
        fireNodes = list.map((find, i) => {
            const card = ui.rounded('Talk_' + find.id, fireCardsNode, T.panelLight, 1, 32);
            ui.anchor(card, [i / 3 + 0.012, 0], [(i + 1) / 3 - 0.012, 1]);
            const icon = find.kind === 'wear' ? paintedNode(ui, 'Icon', card, Object.assign({}, myLook(), { [find.wear.slot]: find.wear.id }), { still: true }) : iconNode(ui, 'Icon', card, find.icon, { shadow: false });
            ui.anchor(icon, [0.3, 0.62], [0.7, 0.97]);
            const got = ui.text('Got', card, '她帶回了「' + find.name + '」', 30, T.yellow, { bestFit: [13, 30], wrap: true });
            ui.anchor(got, [0.06, 0.44], [0.94, 0.62]);
            const q = ui.text('Ask', card, find.ask, 32, T.ink, { bestFit: [14, 32], wrap: true });
            ui.anchor(q, [0.07, 0.05], [0.93, 0.44]);
            card.findId = find.id;
            return card;
        });
        fireMore.setActive(all.length > 3);
        fireNote.setText(all.length ? '問她怎麼想的、哪裡最難，不用問對不對。' : '她還沒帶東西回來。等她闖過一關，這裡會有可以聊的話。');
    }
    fireMore.onPress(() => { fireOffset += 3; renderFire(); });
    function openFire() { hush(); fireOffset = 0; renderFire(); fireSheet.show(); }

    const sheets = { bag: bagSheet, ask: askSheet, today: todaySheet, fire: fireSheet, hutStyle: styleSheet };
    const anyOpen = () => bagSheet.open || askSheet.open || todaySheet.open || fireSheet.open || styleSheet.open;

    return {
        say, hush, chip, stick, setMode,
        get lastSay() { return lastSay; },
        get bubble() { return bubble; },
        get chipActive() { return chipNode.active; },
        /** 點在字牌上了沒有（字牌自己不接手指，拖著走經過它不會斷；畫面在「點一下」時問）。 */
        chipHit: global => chipNode.active && chipNode.containsWorld(global),
        buttons: { go, book: bookButton, bag: bagButton, deco: decoButton, bookDot, titleText, hutStyle: styleButton },
        openHutStyle, styleTiles, markStyle,      // 營地小屋 S5（styleTiles／markStyle 給測試）
        /** 營地小屋 S5：室內佈置時才有「牆和地板」那顆（進出小屋、換模式時畫面叫一次）。 */
        refreshStyleButton() { styleButton.setActive(host.mode() === 'decorate' && inHut()); if (!styleButton.active && styleSheet.open) styleSheet.hide(); },
        openBag, renderBag, refreshBag, bagged,
        bagNote(text) { bagNoteText.setText(text); },
        ask,
        get asking() { return asking ? { title: asking.options.title, text: asking.options.text, solved: asking.solved, wrong: asking.wrong, fact: asking.options.fact } : null; },
        answer(right) { const n = askNodes.find(b => !!b.right === !!right && b.alpha > 0.5); if (n) n.emit('pointertap', { stopPropagation() {} }); return !!n; },
        openToday, startTask,
        get todayCards() { return todayNodes.map(n => n.task); },
        openFire,
        get fireCards() { return fireNodes.map(n => n.findId); },
        openBottle, openQuiz, refreshDot,
        sheets, anyOpen,
        hideAll() { for (const k in sheets) sheets[k].hide(); }
    };
}
