// 門後面那一頁（2026-12-14 場景式首頁）：客廳的門點進來的選單——動動腦、小熊的家、出去玩、工地。
// 裡面有什麼、這一頁怎麼蓋都在 core/folders.js（Folders.more）；這一頁的家（長按）回客廳。
// 第二階段有了隔壁的房間之後，這一頁和資料夾會一起拿掉。
import { createFolderScreen } from '../core/folders.js';

export function create(parent, app) {
    return createFolderScreen(parent, app, 'more', 'MoreScreen');
}
