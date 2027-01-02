// 小孩的畫（2027-01-02）：畫畫頁離開的時候存一張，首頁客廳的畫框拿出來掛。
// 只留最近 KEEP 張，放在這台裝置的檔案櫃 drawings/（不進備份的 zip、也不進雲端同步：那兩邊只認 family/、recordings/、custom/）。
// 沒有分數、不計數；存不了（無痕模式之類）就當作沒有，畫框照原本的樣子。
import { Store } from './store.js';

const FOLDER = 'drawings/';
const KEEP = 3;

let fresh = false;
let chain = Promise.resolve();      // 一張一張存，不要兩張同時寫

/** 名字是存的時間，照字排就是照先後；新的在前面。 */
const names = () => Store.names(FOLDER).sort().reverse();

export const Gallery = {
    KEEP,

    /** 每一張的路徑（給 ui.image 用），新的在前面。 */
    get paths() { return names().slice(0, KEEP).map(name => Store.local(name)); },

    /** 有一張剛畫好、還沒在牆上亮相過的。 */
    get fresh() { return fresh && names().length > 0; },
    seen() { fresh = false; },

    /** 新的一張畫用的名字。同一張畫接著畫就用同一個名字再存一次（蓋掉），不會一張畫佔好幾格。 */
    newName() { return FOLDER + String(Date.now()).padStart(15, '0') + '.jpg'; },

    /** 存一張（canvas）。存好回 true。 */
    save(name, canvas) {
        const blob = new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
        const job = chain.then(async () => {
            const data = await blob;
            if (!data || !Store.available) return false;
            await Store.write(name, data);
            fresh = true;
            for (const old of names().slice(KEEP)) await Store.remove(old);
            return true;
        }).catch(e => {
            console.warn('[BabyApp] 畫存不起來：', e && e.message ? e.message : e);
            return false;
        });
        chain = job;
        return job;
    },

    /** 有畫存進來或被刪掉的時候叫 fn()。 */
    onChanged(fn) { Store.onChanged(name => { if (name.startsWith(FOLDER)) fn(); }); }
};
