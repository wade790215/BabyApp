// 三、四年級模組的樣子和共用的小積木。
// 跟幼兒那邊是同一家（平塗色塊、沒有框線、圓角、同一套木頭音效），但顏色深、畫面上有字、按鈕一點就算（不用長按）。
// 只用 core（ui、runtime、audio），不碰別的模組。
import * as ui from '../../core/ui.js';
import * as rt from '../../core/runtime.js';
import { Sprite, Texture, Assets, CanvasTextMetrics } from '../../../vendor/pixi.min.mjs';
import { VoiceService } from '../../core/audio.js';
import { paintedNode } from './avatar/painted.js';
import { myLook } from './avatar/mylook.js';
import { Save } from './save.js';
import { Daily } from './daily.js';

// ----- 中文折行（避頭尾） -----
// Pixi 的折行是一個字一個字斷，會把「。」「；」斷到下一行開頭、「『」留在行尾、數字從中間切開。
// 這裡改掉它問「這兩個字中間能不能斷」的那一支；只有載入這個年齡組的時候才會換（一次只載一組）。
const NO_START = '，。、；：？！）」』》】〉…～％·,.;:?!)]}%”’';
const NO_END = '（「『《【〈([{“‘＋';
const JOIN = /[0-9A-Za-z.'’\-]/;
const NBSP = '\u00a0';
CanvasTextMetrics.canBreakChars = (char, next) => {
    if (!next) return true;
    if (char === NBSP || next === NBSP) return false;
    if (NO_START.indexOf(next) >= 0 || NO_END.indexOf(char) >= 0) return false;
    return !(JOIN.test(char) && JOIN.test(next));
};
/** 數字和後面的單位不要拆成兩行（「0.9 公尺」）：中間的空白換成不換行的。題目和提示要折行的那幾行用。 */
export const keepUnits = s => String(s).replace(/([0-9]) (?=[\u3400-\u9fff])/g, '$1' + NBSP);

// 過關面板要回營地時用（boot.js 開機時塞進來；面板建的時候還沒有 nav）
let navRef = null;
export function bindNav(nav) { navRef = nav; }

export const T = {
    bg: 0x1B2540,          // 整個畫面的底：深藍
    panel: 0x2A3760,       // 面板
    panelLight: 0x3B4C80,  // 面板上的次要色塊、一般按鈕
    dark: 0x141B30,        // 亮色按鈕上的字、牆
    ink: 0xFFFFFF,
    dim: 0xA9B4D6,         // 次要的字
    yellow: 0xFFD166,      // 重點、星星
    coral: 0xFF7B6B,       // 數字火山
    mint: 0x5ED6A8,        // 文字森林、「對了」
    sky: 0x6FCBFF,         // 機關迷宮
    lilac: 0xC3A6FF,       // 測量港
    cream: 0xFFF3D6,       // 數字牌、部件牌
    honey: 0xF8D144,       // 小熊的毛色
    rose: 0xFF9EC4,        // 數獨塔
    orange: 0xFFA94D,      // 天平島
    teal: 0x58D8D0,        // 積木山
    lime: 0xB8E06A         // 說說看
};

/** 蓋滿整個螢幕的底色（畫面是貼在安全區裡的，所以往外多鋪一大圈）。 */
export function background(screen, color = T.bg) {
    const bg = ui.solid('Bg', screen, color);
    bg.setAnchors(0, 0, 1, 1);
    bg.setOffsets(-900, -900, 900, 900);
    return bg;
}

/** 鋪滿整個畫面的一張背景畫（art/ 底下的檔名）：照畫面放滿、多的裁掉。圖還沒載好時看到的是後面的底色。 */
export function backdrop(screen, file) {
    const node = ui.child('Backdrop', screen);
    ui.stretch(node);
    const picture = new Sprite(Texture.EMPTY);
    picture.anchor.set(0.5);
    node.addChild(picture);
    const fit = () => {
        if (picture.texture === Texture.EMPTY) return;
        picture.scale.set(Math.max(node._w / picture.texture.width, node._h / picture.texture.height));
        picture.position.set((0.5 - node.pivotUV.x) * node._w, (node.pivotUV.y - 0.5) * node._h);
    };
    node.layoutFn = fit;
    Assets.load(new URL('./art/' + file, import.meta.url).href).then(texture => { picture.texture = texture; fit(); });
    return node;
}

/**
 * 一點就算的長方形按鈕。回傳按鈕的 Node：onPress(fn)、setCaption(字)、setDisabled(bool)、setFace(顏色)。
 * 位置自己用 ui.anchor 放。
 */
export function button(name, parent, caption, color = T.yellow, options = {}) {
    const node = ui.rounded(name, parent, color, 1, options.radius || 28);
    ui.addShadow(node, 6);
    ui.addPulse(node, 1.06, 0.22);
    const size = options.fontSize || 40;
    const text = ui.text('Caption', node, caption, size, options.textColor || T.dark, { bestFit: [14, size] });
    ui.inset(text, 10);
    let enabled = true, handler = null;
    node.onTap(() => {
        if (!enabled) return;
        node.pulse.play();
        if (!options.quiet) VoiceService.playTap();
        if (handler) handler();
    });
    node.onPress = fn => { handler = fn; return node; };
    node.setCaption = s => { text.setText(s); return node; };
    node.setDisabled = off => { enabled = !off; node.alpha = off ? 0.35 : 1; return node; };
    node.setFace = (face, ink) => { node.setColor(face); if (ink !== undefined) text.setColor(ink); return node; };
    node.caption = text;
    return node;
}

/** 每個畫面最上面那一條：左邊返回、中間標題、右邊一小段資訊。 */
export function header(screen, onBack) {
    const back = button('Back', screen, '‹ 返回', T.panelLight, { fontSize: 36, textColor: T.ink });
    ui.anchor(back, [0.02, 0.89], [0.14, 0.975]);
    back.onPress(onBack);
    const title = ui.text('Title', screen, '', 48, T.ink, { bestFit: [20, 48] });
    ui.anchor(title, [0.18, 0.88], [0.8, 0.985]);
    const info = ui.text('Info', screen, '', 36, T.yellow, { bestFit: [16, 36], align: 'right' });
    ui.anchor(info, [0.8, 0.89], [0.98, 0.975]);
    return { back, title, info };
}

export function starText(n, of = 3) {
    return '★'.repeat(n) + '☆'.repeat(Math.max(0, of - n));
}

/** 一行會自己淡掉的話。node.say(字, 顏色, 幾秒)、node.hush()。 */
export function toast(parent, min, max) {
    const node = ui.text('Toast', parent, '', 38, T.yellow, { bestFit: [16, 38], wrap: true });
    ui.anchor(node, min, max);
    node.alpha = 0;
    let routine = null;
    node.say = (message, color = T.yellow, seconds = 2.4) => {
        node.setText(keepUnits(message));
        node.setColor(color);
        node.alpha = 1;
        if (routine) node.stop(routine);
        routine = node.start(function* () {
            yield seconds;
            let t = 0;
            while (t < 0.4) { t += rt.time.dt; node.alpha = 1 - t / 0.4; yield; }
            node.alpha = 0;
        });
    };
    node.hush = () => { if (routine) node.stop(routine); routine = null; node.alpha = 0; };
    return node;
}

/** 左右晃一下（拼錯、不能算的時候）。 */
export function shake(node) {
    node.start(function* () {
        let t = 0;
        const x = node.posX;
        while (t < 0.35) {
            t += rt.time.dt;
            const p = t / 0.35;
            node.setPos(x + Math.sin(p * Math.PI * 5) * 12 * (1 - p), node.posY);
            yield;
        }
        node.setPos(x, node.posY);
    });
}

/** 過關時從中間噴出一圈星星。parent 通常是畫面。 */
export function celebrate(parent, at = [0.5, 0.55]) {
    const colors = [T.yellow, T.coral, T.mint, T.sky, T.ink];
    // 噴到一半就離開這一頁的話協程會停，星星要自己收掉，不然回來的時候還停在半空中
    if (!parent.sparks) {
        parent.sparks = new Set();
        parent.onDisable(() => { for (const s of parent.sparks) s.remove(); parent.sparks.clear(); });
    }
    for (let i = 0; i < 16; i++) {
        const star = ui.text('Spark', parent, '★', 54, colors[i % colors.length]);
        ui.place(star, at, at, [0, 0], [80, 80]);
        parent.sparks.add(star);
        const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
        const reach = 260 + Math.random() * 220;
        parent.start(function* () {
            let t = 0;
            const life = 0.8 + Math.random() * 0.3;
            while (t < life) {
                t += rt.time.dt;
                const p = rt.clamp01(t / life), ease = 1 - (1 - p) * (1 - p);
                star.setPos(Math.cos(angle) * reach * ease, Math.sin(angle) * reach * ease - 160 * p * p);
                star.setRot(p * 240);
                star.alpha = 1 - p * p;
                yield;
            }
            parent.sparks.delete(star);
            star.remove();
        });
    }
}

/**
 * 過關的面板（蓋住整個畫面）。show({ title, stars, detail, onMap, onRetry, onNext, mapCaption })；onNext 沒給就沒有「下一關」。
 * 星星一顆一顆亮。
 * 2026-12-24：面板自己去拿剛剛那一次 Save.record 的結果（Save.takeRecord），多寫一行「第一次過這關！」「上次 ★★ → 這次 ★★★」
 * 「帶回了『浮石』」「島上的霧散開了一點」（只在變好的時候有字，退步不講），點那一行回營地；
 * 這一關是「今天的事」派的任務的話，「地圖」鈕變成「回營地」。只出兩題的短任務（訪客、說一句）show 時帶 short: true、game、level。
 */
export function resultPanel(screen) {
    const overlay = ui.stretch(ui.child('Result', screen));
    const dim = ui.solid('Dim', overlay, 0x000000, 0.62);
    dim.setAnchors(0, 0, 1, 1);
    dim.setOffsets(-900, -900, 900, 900);
    dim.setRaycast(true);
    const panel = ui.rounded('Panel', overlay, T.panel, 1, 48);
    ui.anchor(panel, [0.24, 0.16], [0.76, 0.84]);
    ui.addShadow(panel, 10);
    // 她的探險隊員站在面板左邊，跟著慶祝
    const hero = paintedNode(ui, 'Hero', overlay, myLook());
    ui.anchor(hero, [0.05, 0.16], [0.25, 0.62]);
    const title = ui.text('Title', panel, '', 64, T.ink, { bestFit: [24, 64] });
    ui.anchor(title, [0.06, 0.8], [0.94, 0.96]);
    const stars = ui.text('Stars', panel, '', 120, T.yellow, { bestFit: [40, 120] });
    ui.anchor(stars, [0.06, 0.56], [0.94, 0.8]);
    const detail = ui.text('Detail', panel, '', 34, T.dim, { bestFit: [15, 34], wrap: true });
    ui.anchor(detail, [0.08, 0.41], [0.92, 0.56]);
    // 多的那一行：平常藏著
    const note = ui.rounded('Note', panel, T.panelLight, 1, 24);
    ui.anchor(note, [0.08, 0.25], [0.92, 0.4]);
    ui.addPulse(note, 1.03, 0.2);
    const noteText = ui.text('Text', note, '', 32, T.yellow, { bestFit: [14, 32], wrap: true });
    ui.inset(noteText, 10);
    note.onTap(() => { note.pulse.play(); if (navRef) { overlay.setActive(false); VoiceService.playPage(); navRef.show('camp'); } });
    const toMap = button('ToMap', panel, '地圖', T.panelLight, { textColor: T.ink });
    ui.anchor(toMap, [0.06, 0.06], [0.32, 0.22]);
    const retry = button('Retry', panel, '再玩一次', T.panelLight, { textColor: T.ink });
    ui.anchor(retry, [0.36, 0.06], [0.64, 0.22]);
    const next = button('Next', panel, '下一關 ›', T.yellow);
    ui.anchor(next, [0.68, 0.06], [0.94, 0.22]);
    let handlers = {}, toCamp = false, last = null;
    toMap.onPress(() => { overlay.setActive(false); if (toCamp && navRef) navRef.show('camp'); else if (handlers.onMap) handlers.onMap(); });
    retry.onPress(() => { overlay.setActive(false); if (handlers.onRetry) handlers.onRetry(); });
    next.onPress(() => { overlay.setActive(false); if (handlers.onNext) handlers.onNext(); });
    overlay.setActive(false);
    return {
        node: overlay,
        get open() { return overlay.active; },
        /** 除錯：這一次面板多寫了什麼 { lines, find, fog, toCamp } */
        get last() { return last; },
        hide() { overlay.setActive(false); },
        show(options) {
            handlers = options;
            const rec = Save.takeRecord();
            const notes = Daily.resultNotes(rec);
            toCamp = options.short ? Daily.finish(options.game, options.level) : rec ? Daily.finish(rec.game, rec.level) : false;
            last = { lines: notes.lines, find: notes.find ? notes.find.id : '', fog: notes.fog, toCamp };
            title.setText(options.title || '過關！');
            detail.setText(options.detail || '');
            note.setActive(notes.lines.length > 0);
            noteText.setText(notes.lines.join('　') + (navRef && notes.find && notes.find.kind === 'deco' ? '　回營地看看 ›' : ''));
            next.setActive(!!options.onNext);
            toMap.setCaption(toCamp ? '回營地' : options.mapCaption || '地圖');
            stars.setText(options.short ? '' : starText(0));
            overlay.setActive(true);
            overlay.toFront();
            hero.avatar.setLook(myLook());
            hero.avatar.play(options.stars >= 3 ? 'dance' : options.stars === 2 ? 'cheer' : 'wave');
            if (options.short) return;
            overlay.start(function* () {
                for (let i = 1; i <= options.stars; i++) {
                    yield 0.32;
                    stars.setText(starText(i));
                    VoiceService.playBloop(0.9 + i * 0.18);
                }
            });
        }
    };
}

/**
 * 蓋住整個畫面的一張面板（營地的告示板、營火、圖鑑的大卡都用它）：暗底＋中間一塊，點旁邊暗掉的地方就關。
 * 回 { node, panel, show(), hide(), open, onHide(fn) }；東西放在 panel 裡。
 */
export function sheet(screen, name, min = [0.14, 0.12], max = [0.86, 0.88], color = T.panel) {
    const overlay = ui.stretch(ui.child(name, screen));
    const dim = ui.solid('Dim', overlay, 0x000000, 0.6);
    dim.setAnchors(0, 0, 1, 1);
    dim.setOffsets(-900, -900, 900, 900);
    const panel = ui.rounded('Panel', overlay, color, 1, 44);
    ui.anchor(panel, min, max);
    ui.addShadow(panel, 10);
    panel.setRaycast(true);      // 點面板裡的空白不會關
    let hidden = null;
    const api = {
        node: overlay, panel,
        get open() { return overlay.active; },
        show() { overlay.setActive(true); overlay.toFront(); },
        hide() { if (!overlay.active) return; overlay.setActive(false); if (hidden) hidden(); },
        onHide(fn) { hidden = fn; }
    };
    dim.onTap(() => api.hide());
    const close = button('Close', panel, '✕', T.panelLight, { textColor: T.ink, fontSize: 34, radius: 20 });
    ui.place(close, [1, 1], [1, 1], [-52, -52], [76, 76]);
    close.onPress(() => api.hide());
    overlay.setActive(false);
    return api;
}
