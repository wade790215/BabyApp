// 小熊的家：從客廳的門後面那一頁（more）進來的選單——餵牠吃東西、照顧牠（看醫生、看牙醫、剪頭髮、洗澡；
// 清單在 core/caredata.js，那裡加一個情境這裡就多一格）。
// 2026-12-08 首頁分層之後，上幼稚園搬到「出去玩」（screens/outing.js），這一頁現在是五格。
// 裡面有什麼、這一頁怎麼蓋都在 core/folders.js（三個資料夾共用）。
import { createFolderScreen } from '../core/folders.js';

export function create(parent, app) {
    return createFolderScreen(parent, app, 'bearhome', 'BearHomeScreen');
}
