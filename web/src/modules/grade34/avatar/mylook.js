// 「我的探險隊員」現在的造型：從存檔讀出來、補齊，還鎖著的東西換回預設（關卡進度被清掉、或用 ?unlock 試穿過的時候才會遇到）。
import { Save } from '../save.js';
import { SLOTS, DEFAULT_LOOK, cleanLook, findItem, isUnlocked } from './wardrobe.js';

// 不 import games.js：theme.js 會用到這一支，而 games.js 又 import theme.js，繞一圈會壞
export const clearedLevels = game => Save.cleared(game);

export function myLook() {
    const look = cleanLook(Save.look());
    for (const slot of SLOTS) {
        if (!isUnlocked(findItem(slot.id, look[slot.id]), clearedLevels)) look[slot.id] = DEFAULT_LOOK[slot.id];
    }
    return look;
}
