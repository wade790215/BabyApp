// 動動腦：首頁第三格進來的選單——找一找、數數、配對、拼圖、分類（有題目的那幾個玩法）。
// 裡面有什麼、這一頁怎麼蓋都在 core/folders.js；這幾個玩法的回家鈕（長按）回這一頁，這一頁的回首頁。
import { createFolderScreen } from '../core/folders.js';

export function create(parent, app) {
    return createFolderScreen(parent, app, 'brain', 'BrainScreen');
}
