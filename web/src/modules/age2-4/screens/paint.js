// 畫畫：一張淡淡的卡片圖墊在底下，上面隨便塗。
// 右欄：目前顏色（點開一面 24 色的色盤）、三種粗細、選圖牆、長按才會擦掉的按鈕。
// 沒有「塗出線外」這回事，2～3 歲要的是顏色跟著手指跑。
// 對應 Unity 的 PaintScreen ＋ PaintCanvas ＋ PictureCell ＋ Builder 的 CreatePaintScreen / CreateColorPicker / CreatePicturePicker。
// 畫布是一張看不見的 <canvas>，用圓頭的粗線畫（Unity 那邊是一顆一顆蓋圓章），再當成貼圖貼上來。
import { Texture } from '../../../../vendor/pixi.min.mjs';
import * as ui from '../../../core/ui.js';
import * as rt from '../../../core/runtime.js';
import * as assets from '../../../core/assets.js';
import { AppSettings, Backgrounds } from '../../../core/settings.js';
import { Strings } from '../../../core/strings.js';
import { VoiceService } from '../../../core/audio.js';
import { Gallery } from '../../../core/gallery.js';
import { DeckLibrary, PaintPalette } from '../../../core/data.js';

const C = ui.Colors;
const BRUSH_SIZES = [12, 26, 44]; // 三種筆刷半徑（畫布單位）：細、中、粗
const DIM = 0x33334D;
const BACKDROP_ALPHA = 0.22;
const KEEP_AFTER = 300;      // 畫了這麼長（畫布單位）才算一張畫、會掛到小熊家；手指碰一下不算
const KEEP_WIDTH = 900;      // 存起來的那張多寬
const css = color => '#' + color.toString(16).padStart(6, '0');

// ---------- 畫布（PaintCanvas）----------

function createPaintCanvas(parent) {
    const node = ui.image('PaintCanvas', parent, null);
    ui.inset(node, ui.BORDER);

    let el = null, ctx = null, texture = null;
    let color = PaintPalette[0], radius = BRUSH_SIZES[1];
    let last = null, dirty = false;
    let inked = 0, saved = 0;    // 這一張畫了多長、上次存的時候畫了多長

    function ensure() {
        if (el) return true;
        // 畫布像素跟版面單位 1:1，在不同解析度的平板上由整個畫面自己縮放
        const w = Math.max(8, Math.round(node.w)), h = Math.max(8, Math.round(node.h));
        if (w <= 8 || h <= 8) return false;
        el = document.createElement('canvas');
        el.width = w;
        el.height = h;
        ctx = el.getContext('2d');
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        texture = Texture.from(el, true);
        node.setTexture(texture);
        return true;
    }

    /** 手指的位置換成畫布的像素（畫布的 y 往下）。 */
    function toCanvas(e) {
        const local = node.fromWorld(e.global);
        return { x: (local.x / node.w + 0.5) * el.width, y: (0.5 - local.y / node.h) * el.height };
    }

    function stroke(from, to) {
        ctx.strokeStyle = ctx.fillStyle = css(color);
        if (from.x === to.x && from.y === to.y) {
            ctx.beginPath();
            ctx.arc(to.x, to.y, radius, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.lineWidth = radius * 2;
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);
            ctx.stroke();
        }
        inked += Math.hypot(to.x - from.x, to.y - from.y) + 2;
        dirty = true;
    }

    // 門檻給 0：手指一動就開始畫，不用先拖過一小段
    ui.draggable(node, {
        onDown(e) {
            if (!ensure()) return;
            last = toCanvas(e);
            stroke(last, last);
        },
        onDrag(e) {
            if (!el) return;
            const p = toCanvas(e);
            stroke(last || p, p);
            last = p;
        },
        onEnd() { last = null; },
        onTap() { last = null; }
    }, 0);

    // 一幀最多更新一次貼圖，連續塗也不會卡
    node.onUpdate(() => {
        if (!dirty) return;
        texture.source.update();
        dirty = false;
    });

    return {
        node,
        setColor(c) { color = c; },
        setBrushRadius(r) { radius = Math.max(2, r); },
        /** 整張擦乾淨（變回透明）。 */
        clear() {
            if (!ensure()) return;
            ctx.clearRect(0, 0, el.width, el.height);
            texture.source.update();
            dirty = false;
            last = null;
            inked = saved = 0;
        },
        get inked() { return inked; },
        get size() { return { w: el.width, h: el.height }; },
        /** 上次存過之後又畫了東西，而且畫得夠多。 */
        get worthKeeping() { return !!el && inked >= KEEP_AFTER && inked > saved; },
        markSaved() { saved = inked; },
        /** 白紙＋淡淡的底圖＋小孩畫的，合成一張。picture＝{ source, x, y, w, h, alpha }（畫布像素），沒有底圖是 null。 */
        compose(picture) {
            const k = Math.min(1, KEEP_WIDTH / el.width), out = document.createElement('canvas');
            out.width = Math.round(el.width * k);
            out.height = Math.round(el.height * k);
            const c = out.getContext('2d');
            c.fillStyle = '#FFFFFF';
            c.fillRect(0, 0, out.width, out.height);
            c.scale(k, k);
            if (picture) {
                c.globalAlpha = picture.alpha;
                c.drawImage(picture.source, picture.x, picture.y, picture.w, picture.h);
                c.globalAlpha = 1;
            }
            c.drawImage(el, 0, 0);
            return out;
        }
    };
}

// ---------- 畫面 ----------

export function create(parent, app) {
    const screen = ui.screen('PaintScreen', parent);
    const center = [0.5, 0.5];

    // 畫板貼邊留白：右邊留給一欄按鈕
    const { root: board } = ui.tile('Board', screen, 0, 0, 0xFFFFFF);
    ui.anchor(board, [0, 0], [1, 1], [40, 40], [-210, -40]);

    const backdrop = ui.image('Backdrop', board, null, { alpha: BACKDROP_ALPHA, preserveAspect: true, maxSize: 1024 });
    ui.anchor(backdrop, [0.1, 0.08], [0.9, 0.92]);

    const canvas = createPaintCanvas(board);

    // 右欄由上到下：家、目前顏色、三種粗細、圖、擦。
    // 平均分配：高螢幕拉開間距，矮螢幕整欄等比縮小，永遠不重疊。
    const column = ui.child('RightColumn', screen);
    column.setAnchors(1, 0, 1, 1);
    column.setPivot(1, 0.5);
    column.setSizeDelta(170, -30);
    column.setPos(-15, 0);
    ui.evenStrip(column, false, 12, 70);

    const { button: home } = ui.holdButton('HomeButton', column, 'house', C.Mint, center, [0, 0], 150);
    home.onTriggered(() => app.goHome());

    // 顯示目前顏色的圓鈕，點開色盤
    const colorBase = ui.roundButtonBase('ColorButton', column, PaintPalette[0], center, [0, 0], 136);

    const sizeButtons = [], sizeRings = [];
    BRUSH_SIZES.forEach((radius, i) => {
        const { button, ring } = ui.colorButton('Size' + i, column, 0xFFFFFF, center);
        const dot = ui.circle('Dot', button, C.Ink);
        const size = rt.clamp(radius * 1.4, 14, 64);
        ui.place(dot, center, center, [0, 0], [size, size]);
        button.onTap(() => { button.pulse.play(); selectSize(i, false); });
        sizeButtons.push(button);
        sizeRings.push(ring);
    });

    const pick = ui.roundButton('PickButton', column, 'picture', C.Mint, center, [0, 0], 120);
    const { button: clear } = ui.holdButton('ClearButton', column, 'eraser', C.Peach, center, [0, 0], 130);
    clear.onTriggered(() => {
        canvas.clear();
        keepName = null;
        VoiceService.playPage();
    });

    // ----- 色盤：暗掉的底、白色面板、裡面一格一格的顏色圓鈕，8 顆一排 -----

    const colorPicker = ui.solid('ColorPicker', screen, DIM, 0.5);
    ui.stretch(colorPicker);
    ui.dismissArea(colorPicker).onTap(dismissPopups);
    const { root: colorPanel } = ui.tile('Panel', colorPicker, 0, 0, 0xFFFFFF);
    ui.anchor(colorPanel, [0.08, 0.12], [0.92, 0.88]);
    colorPanel.setRaycast(true); // 點面板裡的空白不會穿過去把面板關掉
    const colorGrid = ui.child('Grid', colorPanel);
    ui.inset(colorGrid, ui.BORDER + 12);
    const colorHolder = ui.child('Cells', colorGrid);
    ui.place(colorHolder, center, center, [0, 0], [0, 0]);

    const COLS = 8, CELL = 124, GAP = 14;
    const colorRows = Math.ceil(PaintPalette.length / COLS);
    const gridW = COLS * CELL + (COLS - 1) * GAP, gridH = colorRows * CELL + (colorRows - 1) * GAP;
    const colorRings = [];
    PaintPalette.forEach((paletteColor, i) => {
        const col = i % COLS, row = Math.floor(i / COLS);
        // 白色的面用一點點灰，不然在白邊裡看不見
        const face = paletteColor === 0xFFFFFF ? 0xF2F2F2 : paletteColor;
        const { button, ring } = ui.colorButton('Color' + i, colorHolder, face, center,
            [-gridW / 2 + CELL / 2 + col * (CELL + GAP), gridH / 2 - CELL / 2 - row * (CELL + GAP)]);
        button.onTap(() => { button.pulse.play(); selectColor(i, false); });
        colorRings.push(ring);
    });
    // 面板窄的時候整面色盤等比縮小（Unity 那邊是固定大小，窄螢幕會超出面板）
    colorGrid.onUpdate(() => {
        const k = Math.min(1, colorGrid.w / gridW, colorGrid.h / gridH);
        if (Math.abs(colorHolder.scaleX - k) > 0.001) colorHolder.setScale(k);
    });
    colorPicker.setActive(false);

    // ----- 選圖牆：暗掉的底、白色面板、裡面一個直向捲動的格子牆 -----

    const picturePicker = ui.solid('PicturePicker', screen, DIM, 0.5);
    ui.stretch(picturePicker);
    ui.dismissArea(picturePicker).onTap(dismissPopups);
    const { root: picturePanel } = ui.tile('Panel', picturePicker, 0, 0, 0xFFFFFF);
    ui.anchor(picturePanel, [0, 0], [1, 1], [90, 70], [-90, -70]);
    picturePanel.setRaycast(true);
    const viewport = ui.child('Viewport', picturePanel);
    ui.inset(viewport, ui.BORDER);
    ui.clip(viewport);
    const content = ui.child('Content', viewport);
    content.setAnchors(0, 1, 1, 1);
    content.setPivot(0.5, 1);
    picturePicker.setActive(false);

    const PCELL = 200, PGAP = 24, PPAD = 24;
    let cells = [];
    let scrollY = 0, contentHeight = 0, laidOutFor = -1;

    const maxScroll = () => Math.max(0, contentHeight - viewport.h);
    function setScroll(y) {
        scrollY = rt.clamp(y, 0, maxScroll());
        content.setPos(0, scrollY);
    }

    function layoutCells() {
        const width = viewport.w;
        laidOutFor = width;
        const cols = Math.max(1, Math.floor((width - PPAD * 2 + PGAP) / (PCELL + PGAP)));
        const rows = Math.ceil(cells.length / cols);
        contentHeight = PPAD * 2 + rows * PCELL + Math.max(0, rows - 1) * PGAP;
        content.setSizeDelta(0, contentHeight);
        cells.forEach((cell, i) => {
            const col = i % cols, row = Math.floor(i / cols);
            // 最後一排也照格子排，整面置中
            cell.setPos((col - (cols - 1) / 2) * (PCELL + PGAP), -(PPAD + PCELL / 2 + row * (PCELL + PGAP)));
        });
        setScroll(scrollY);
    }

    /** 拖著牆上下捲；沒拖就是點（選那一格）。 */
    function scrollHandlers(onTap) {
        let startY = 0, startScroll = 0;
        return {
            onBegin(e) {
                startY = viewport.fromWorld(e.global).y;
                startScroll = scrollY;
            },
            onDrag(e) {
                setScroll(startScroll + (viewport.fromWorld(e.global).y - startY));
            },
            onTap() { if (onTap) onTap(); }
        };
    }

    function spawnCell(path, textKey, onChosen) {
        const { root: cell } = ui.tile('Cell', content, PCELL, PCELL, Backgrounds[0].color);
        ui.place(cell, [0.5, 1], [0.5, 1], [0, 0], [PCELL, PCELL]);
        ui.addPulse(cell);
        if (path) {
            const thumb = ui.image('Thumb', cell, path, { preserveAspect: true, maxSize: 256 });
            ui.inset(thumb, 22);
        }
        if (textKey) {
            const label = ui.text('Label', cell, Strings.get(textKey), 72, C.Ink, { bestFit: [24, 72] });
            ui.inset(label, 22);
            ui.localize(label, textKey);
        }
        ui.draggable(cell, scrollHandlers(() => { cell.pulse.play(); onChosen(); }));
        cells.push(cell);
    }

    let pictures = null;
    function buildPicker() {
        if (cells.length > 0) return;
        // 第一格永遠是空白
        spawnCell(null, 'blank', () => setPicture(null, false));
        for (const path of pictures) spawnCell(path, null, () => setPicture(path, false));
        layoutCells();
    }

    ui.draggable(viewport, scrollHandlers(null));
    viewport.onUpdate(() => {
        if (cells.length > 0 && Math.abs(viewport.w - laidOutFor) > 0.5) layoutCells();
    });
    // 桌機用滑鼠滾輪也能捲
    const onWheel = e => {
        if (!picturePicker.activeInHierarchy) return;
        setScroll(scrollY + e.deltaY / ui.env.scale);
    };
    picturePicker.onEnable(() => window.addEventListener('wheel', onWheel, { passive: true }));
    picturePicker.onDisable(() => window.removeEventListener('wheel', onWheel));

    // ----- 狀態 -----

    let hasPicture = false, backdropPath = null;
    let selectedColor = -1, selectedSize = -1;

    function closePopups() {
        colorPicker.setActive(false);
        picturePicker.setActive(false);
    }
    function openPopup(popup) {
        closePopups();
        if (popup === picturePicker) buildPicker();
        popup.setActive(true);
        VoiceService.playTap();
    }
    function dismissPopups() {
        closePopups();
        VoiceService.playTap();
    }
    pick.onTap(() => { pick.pulse.play(); openPopup(picturePicker); });
    colorBase.button.onTap(() => { colorBase.button.pulse.play(); openPopup(colorPicker); });

    let keepName = null;      // 這一張畫存起來的名字（接著畫就蓋掉同一張；擦掉、換底圖之後是新的一張）

    /** 底圖在畫布上的哪裡（跟畫面上看到的一樣：等比放進框裡）。 */
    function backdropOnCanvas(size) {
        if (!backdropPath) return null;
        const tex = assets.textureNow(backdropPath, 1024), source = tex && tex.source && tex.source.resource;
        if (!source) return null;
        const r = backdrop.rect, a = ui.convert(backdrop, r.centerX, r.centerY, canvas.node);
        const k = Math.min(r.width / source.width, r.height / source.height);
        const sx = size.w / canvas.node.w, sy = size.h / canvas.node.h, w = source.width * k * sx, h = source.height * k * sy;
        return { source, w, h, x: (a.x / canvas.node.w + 0.5) * size.w - w / 2, y: (0.5 - a.y / canvas.node.h) * size.h - h / 2, alpha: BACKDROP_ALPHA };
    }

    /** 畫得夠多就存起來，掛到小熊家客廳的畫框（core/gallery.js）。離開這一頁、換底圖、App 被切到背景時叫。 */
    function keep() {
        if (!canvas.worthKeeping) return;
        try {
            if (!keepName) keepName = Gallery.newName();
            const picture = canvas.compose(backdropOnCanvas(canvas.size));
            canvas.markSaved();
            Gallery.save(keepName, picture);
        } catch (e) {
            console.warn('[BabyApp] 畫存不起來：', e && e.message ? e.message : e);
        }
    }

    /** 換底圖並擦乾淨；path 是 null 就是空白畫布。 */
    function setPicture(path, silent) {
        keep();
        keepName = null;
        canvas.clear();
        backdropPath = path;
        backdrop.setImage(path, 1024);
        backdrop.setEnabled(!!path);
        hasPicture = true;
        closePopups();
        if (!silent) VoiceService.playPage();
    }

    const showRing = (rings, selected) => rings.forEach((ring, i) => ring.setEnabled(i === selected));

    function selectColor(index, silent) {
        index = rt.clamp(index, 0, PaintPalette.length - 1);
        selectedColor = index;
        canvas.setColor(PaintPalette[index]);
        colorBase.face.setColor(PaintPalette[index]);
        showRing(colorRings, index);
        closePopups();
        if (!silent) VoiceService.playTap();
    }

    function selectSize(index, silent) {
        index = rt.clamp(index, 0, BRUSH_SIZES.length - 1);
        selectedSize = index;
        canvas.setBrushRadius(BRUSH_SIZES[index]);
        if (!silent) VoiceService.playTap();
        showRing(sizeRings, index);
    }

    screen.onEnable(() => {
        if (!pictures) {
            pictures = [];
            for (const deck of DeckLibrary.all) {
                for (const card of deck.cards) {
                    if (card && card.hasImage) pictures.push(card.image);
                }
            }
        }
        closePopups();
        if (selectedColor < 0) selectColor(0, true);
        if (selectedSize < 0) selectSize(1, true);
        // 第一次進來先墊第一張圖，之後保留上次選的
        if (!hasPicture && pictures.length > 0) {
            backdropPath = pictures[0];
            backdrop.setImage(pictures[0], 1024);
            hasPicture = true;
        }
    });

    screen.onDisable(keep);
    document.addEventListener('visibilitychange', () => { if (document.hidden && screen.activeInHierarchy) keep(); });
    screen.painting = { get inked() { return canvas.inked; }, keep, canvas: canvas.node };   // 除錯用

    return screen;
}
