// 營地樂器的電腦鍵盤層（2026-12-29，規格 docs/specs/2026-12-29-營地樂器.md「鍵盤（測試用）」）：給大人在電腦上試，iPad 上的手指完全不受影響。
// 不 import 任何東西：上半段是純資料／純函式（哪個 event.code 對哪個音、哪個控制；Node 測得到），下半段是接 window 的 keydown／keyup。
//
//   const kb = createKeyboard({
//       resolve(code)          這個鍵現在對到什麼（任何值；null／undefined＝沒對應：不處理、不 preventDefault）
//       enabled()              現在收不收（說明面板開著＝false：照樣 preventDefault，但不出聲）。可省略＝都收
//       onDown(code, target)   按下去（同一個鍵按著不放的 repeat 不會再來）；回傳的東西放開時原樣交回
//       onUp(code, data)       放開
//       onAllOff(reason, list) 全部放開（'blur'／'hidden'／'pagehide'／'stop'／'manual'）；list＝[{ code, data }]，畫面自己收聲
//       onFirst()              第一次收到有對應的實體鍵（或 kb.key 模擬的鍵）：畫面這時才把鍵盤字母畫出來
//   });
//   kb.start()／kb.stop()（stop＝不聽並全部放開）、kb.releaseAll(reason)、kb.clear()（不回呼，只忘掉按著的；別的路已經收過聲時用）
//   kb.keys（Map：code → data）、kb.held（現在按著的 code）、kb.seen、kb.key(code, down) 模擬一個鍵（走同一條路）
// 用 event.code（實體鍵的位置），所以不受輸入法、大小寫影響；有 Ctrl／Alt／Meta 時不處理（瀏覽器的快速鍵照常）。

// ───────────────────────── 純資料 ─────────────────────────

/** 鋼琴：露出的 15 個白鍵依序對這 15 個鍵（下面那個八度 Z～M、上面那個八度 Q～U、最高的 I）。 */
export const PIANO_WHITE_CODES = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI'];
/** 鋼琴：第 i 個白鍵和第 i+1 個白鍵中間（有黑鍵才出聲）。C 起點時 F、K、4、8 那幾格沒有黑鍵。 */
export const PIANO_GAP_CODES = ['KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];
/** 鋼琴：方向鍵換八度（等同按八度鈕）。 */
export const PIANO_OCTAVE_CODES = { ArrowLeft: -1, ArrowRight: 1 };

/**
 * 鋼琴這一個範圍的對照：whites＝露出的白鍵（MIDI，由低到高）。回 { code: midi }。
 * 黑鍵照實際位置：兩個白鍵差 2 個半音，中間那個黑鍵才有鍵；不出聲的字母不在表裡。
 */
export function pianoKeymap(whites) {
    const map = {};
    for (let i = 0; i < whites.length && i < PIANO_WHITE_CODES.length; i++) {
        map[PIANO_WHITE_CODES[i]] = whites[i];
        if (i + 1 < whites.length && i < PIANO_GAP_CODES.length && whites[i + 1] - whites[i] === 2) map[PIANO_GAP_CODES[i]] = whites[i] + 1;
    }
    return map;
}

/**
 * 單簧管：照手指（不是照畫面位置）。值是 clarinetdata 的控制名（T、REG 是左拇指長條的兩個鍵）＋'BLOW'（出聲）。
 * 小指 2×2 是照橫式版面（2026-12-29）的位置排的；2026-12-30 畫面改直式後對照一個鍵都沒改（照手指），
 * 現在 Q W／P O 是靠管子那一欄（Q、P 在上）、A Z／; / 是外欄，位置見 layouts.js。
 */
export const CLARINET_KEYMAP = {
    Space: 'BLOW',
    KeyF: 'L1', KeyD: 'L2', KeyS: 'L3',
    KeyJ: 'R1', KeyK: 'R2', KeyL: 'R3',
    KeyC: 'T', KeyV: 'REG',
    KeyR: 'A', KeyE: 'GS',
    KeyX: 'L_EBS', KeyM: 'R_BFS',
    KeyQ: 'LP_CS', KeyW: 'LP_FS', KeyA: 'LP_E', KeyZ: 'LP_F',
    KeyP: 'RP_GS', KeyO: 'RP_FS', Slash: 'RP_E', Semicolon: 'RP_F',
    Digit7: 'SK1', Digit8: 'SK2', Digit9: 'SK3', Digit0: 'SK4'
};

const NAMED = { Space: '空白鍵', Semicolon: ';', Slash: '/', ArrowLeft: '←', ArrowRight: '→' };
/** 畫在琴鍵／孔上的字：KeyZ→Z、Digit2→2、Semicolon→;、Space→空白鍵。 */
export function keyLabel(code) {
    if (NAMED[code]) return NAMED[code];
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    return code;
}

/** 反查：值 → 鍵（第一個）。 */
export function codeOf(map, value) {
    for (const code in map) if (map[code] === value) return code;
    return null;
}

// ───────────────────────── 接 window ─────────────────────────

export function createKeyboard(o) {
    const keys = new Map();
    let listening = false, seen = false;
    const stats = { downs: 0, ups: 0, repeats: 0, ignored: 0, allOffs: 0, lastAllOff: '' };

    function press(code, repeat) {
        const target = o.resolve(code);
        if (target === null || target === undefined) return false;
        if (!seen) { seen = true; if (o.onFirst) o.onFirst(); }
        if (repeat) { stats.repeats++; return true; }
        if (keys.has(code)) return true;                // 漏了 repeat 旗子的重複按下：照舊只算一次
        if (o.enabled && !o.enabled()) { stats.ignored++; return true; }
        stats.downs++;
        const data = o.onDown(code, target);
        keys.set(code, data === undefined ? null : data);
        return true;
    }
    function lift(code) {
        if (!keys.has(code)) return o.resolve(code) !== null && o.resolve(code) !== undefined;
        const data = keys.get(code);
        keys.delete(code);
        stats.ups++;
        if (o.onUp) o.onUp(code, data);
        return true;
    }
    function releaseAll(reason) {
        const list = [];
        keys.forEach((data, code) => list.push({ code, data }));
        keys.clear();
        stats.allOffs++;
        stats.lastAllOff = reason || 'manual';
        if (o.onAllOff) o.onAllOff(reason || 'manual', list);
        return list.length;
    }

    const modded = e => e.ctrlKey || e.altKey || e.metaKey;
    const onKeyDown = e => {
        if (modded(e)) return;
        if (press(e.code, !!e.repeat)) e.preventDefault();
    };
    const onKeyUp = e => {
        if (lift(e.code)) e.preventDefault();
    };
    const onBlur = () => { releaseAll('blur'); };
    const onVisibility = () => { if (document.hidden || document.visibilityState === 'hidden') releaseAll('hidden'); };
    const onPageHide = () => { releaseAll('pagehide'); };

    function listen(on) {
        if (on === listening) return;
        listening = on;
        const method = on ? 'addEventListener' : 'removeEventListener';
        window[method]('keydown', onKeyDown);
        window[method]('keyup', onKeyUp);
        window[method]('blur', onBlur);
        window[method]('pagehide', onPageHide);
        document[method]('visibilitychange', onVisibility);
    }

    return {
        start() { listen(true); },
        stop() { listen(false); if (keys.size) releaseAll('stop'); },
        releaseAll(reason) { return releaseAll(reason || 'manual'); },
        clear() { keys.clear(); },
        get keys() { return keys; },
        get held() { return Array.from(keys.keys()); },
        get seen() { return seen; },
        get listening() { return listening; },
        stats,
        /** 模擬一個鍵（沒有 repeat、沒有修飾鍵），走跟真鍵盤同一條路；回 true＝有對應。 */
        key(code, down) { return down ? press(code, false) : lift(code); }
    };
}
