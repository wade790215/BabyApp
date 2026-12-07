// 出去玩：首頁最後一格進來的選單——「一天的流程」的每個流程各一格（core/routines.js 加一筆這裡就多一格；
// 現在只有上幼稚園，所以這一頁只有一格）。這一頁怎麼蓋在 core/folders.js；流程的回家鈕（長按）回這一頁。
import { createFolderScreen } from '../core/folders.js';

export function create(parent, app) {
    return createFolderScreen(parent, app, 'outing', 'OutingScreen');
}
