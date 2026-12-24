// 年齡開關（2026-12-23）：設定頁的「2～3 歲／3～4 歲」。
//
// 做法（規格 docs/specs/2026-12-23-三到四歲擴充.md 第 3 節的 C）：切下去的那一下，把下面表裡每個玩法的鍵
// 一次寫成那一檔的值；之後大人在玩法裡按住難度鈕照常可以單獨換——**真正決定難度的永遠是各玩法自己的鍵**，
// 這裡只是一次幫忙設好。再切一次年齡會蓋掉個別調過的值（說明頁有寫）。
// 某個鍵從來沒寫過（以後新加的玩法）就照目前的年齡給預設：玩法讀鍵一律走 readLevel。
// 2～3 歲那一檔＝原本的預設，一個都不改。這裡什麼都不記小孩做了什麼，只記大人選的年齡。

import { prefs } from '../../core/settings.js';
import { LISTEN_STEPS_KEY } from './listendata.js';
import { SHOP_KINDS_KEY } from './shopdata.js';

export const AGE_KEY = 'babyapp.age';
export const AgeBands = ['toddler', 'preschool'];

// 各玩法的鍵（聽小熊說、水果店的鍵在各自的資料檔；分類的鍵在 sortsets.js——那支會 import 這裡，
// 所以這裡寫字串、不反過來 import，免得兩支互相 import）
export const COUNT_MAX_KEY = 'babyapp.count.max';
export const FIND_CHOICES_KEY = 'babyapp.find.choices';
export const MATCH_MODE_KEY = 'babyapp.match.mode';
export const PUZZLE_PIECES_KEY = 'babyapp.puzzle.pieces';
export const SORT_SET_AGE_KEY = 'babyapp.sort.set';
export const MEMORY_PAIRS_KEY = 'babyapp.memory.pairs';
export const PATTERN_LEVEL_KEY = 'babyapp.pattern.level';
export const SEQUENCE_STEPS_KEY = 'babyapp.sequence.steps';
export const FEELINGS_LEVEL_KEY = 'babyapp.feelings.level';

/** 每一檔每個鍵的值。2～3 歲＝原本的預設。 */
export const AgePresets = {
    toddler: {
        [COUNT_MAX_KEY]: 5,
        [FIND_CHOICES_KEY]: 2,
        [MATCH_MODE_KEY]: 'same',
        [LISTEN_STEPS_KEY]: 1,
        [SHOP_KINDS_KEY]: 2,
        [SORT_SET_AGE_KEY]: 'animals_fruits',
        [PUZZLE_PIECES_KEY]: 4,
        [MEMORY_PAIRS_KEY]: 4,
        [PATTERN_LEVEL_KEY]: 1,
        [SEQUENCE_STEPS_KEY]: 2,
        [FEELINGS_LEVEL_KEY]: 1
    },
    preschool: {
        [COUNT_MAX_KEY]: 10,
        [FIND_CHOICES_KEY]: 3,
        [MATCH_MODE_KEY]: 'shadow',
        [LISTEN_STEPS_KEY]: 2,
        [SHOP_KINDS_KEY]: 2,
        [SORT_SET_AGE_KEY]: 'animals_fruits_vehicles',
        [PUZZLE_PIECES_KEY]: 6,
        [MEMORY_PAIRS_KEY]: 4,
        [PATTERN_LEVEL_KEY]: 2,
        [SEQUENCE_STEPS_KEY]: 3,
        [FEELINGS_LEVEL_KEY]: 2
    }
};

/** 現在是哪一檔；認不得的值當 2～3 歲，而且不寫回去。 */
export function ageBand() {
    const saved = prefs.getString(AGE_KEY, '');
    return AgeBands.indexOf(saved) >= 0 ? saved : 'toddler';
}

/** 現在那一檔表裡這個鍵的值；表裡沒有就回 fallback。 */
export function ageDefault(key, fallback) {
    const table = AgePresets[ageBand()];
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : fallback;
}

/** 切到某一檔：記下年齡，再把那一檔表裡每一個鍵寫進去。認不得的檔不動，回 false。 */
export function applyAge(band) {
    if (AgeBands.indexOf(band) < 0) return false;
    prefs.set(AGE_KEY, band);
    const table = AgePresets[band];
    for (const key of Object.keys(table)) prefs.set(key, table[key]);
    return true;
}

/**
 * 玩法讀自己的難度鍵：鍵裡的值在 allowed 裡就用；不在（沒寫過、被亂改、這台現在沒有那一檔）就用
 * 目前年齡的預設；那個也不在 allowed 裡就用 fallback。**永遠不寫回去。**
 * kind 'int' 讀數字、'string' 讀字串。
 */
export function readLevel(key, allowed, fallback, kind) {
    const isInt = kind !== 'string';
    if (prefs.has(key)) {
        const saved = isInt ? prefs.getInt(key, NaN) : prefs.getString(key, '');
        if (allowed.indexOf(saved) >= 0) return saved;
    }
    const preset = ageDefault(key, undefined);
    if (preset !== undefined && allowed.indexOf(preset) >= 0) return preset;
    return fallback;
}

/** 大人在玩法裡按住鈕換了一檔：記下來（只有難度鈕會叫）。 */
export function saveLevel(key, value) {
    prefs.set(key, value);
}
