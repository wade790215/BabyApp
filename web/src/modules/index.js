// 有哪幾個年齡組。每一組是 modules/{組}/ 一個資料夾，**選到哪一組才載入那一組**（main.js 開機時叫 loadGroup），其他組的程式不會被抓、不會跑。
//
// 規則只有一條：組裡的程式只能用 core/（和 vendor/ 的 Pixi），不能引用別的組，也不能引用 shell/；core/ 和 shell/ 不能引用任何一組。
// shell/ 要用到組裡的東西（首頁有哪些房間、錄音室多一頁、難度分幾檔），一律從 app.group 拿——就是那一組 index.js 的 group。
// python tools/web-manifest.py 每次會順便檢查這條規則。
//
// 每一組的 index.js 要 export 一個 group：
//   id           跟資料夾同名
//   screens      這一組有哪些畫面（照這個順序建；名字不能跟 shell/ 的撞到）
//   screenUrl    (名字) → 那個畫面的檔的網址。每個檔 export create(parent, app)
//   home         首頁的場景：{ rooms, events, rig }（寫法看 modules/age2-4/homerooms.js；第一間是開機的那一間）
//   dolls        場景裡角色的骨架表（tools/doll-rig.py 產生，寫法看 core/doll.js）。沒有就不寫，首頁的角色用整張圖
//   freePlay     哪些畫面是自由玩的：{ zones, covered }（寫法看 core/ambient.js 的 registerFreePlay）。沒有就不寫
//   studioTabs   錄音室多出來的分類（寫法看 shell/studio.js）。沒有就不寫
//   levels       組裡面再分的難度檔，設定頁「年齡」那一列：{ bands: [{ id, label 字串鍵 }], band(), apply(id) }。沒有就不寫，那一列不出現
//
// 加一組：開一個資料夾、寫 index.js，下面 GROUPS 加一行。
import { prefs } from '../core/settings.js';

export const GROUP_KEY = 'babyapp.group';
export const DEFAULT_GROUP = 'age2-4';

export const GROUPS = {
    'age2-4': () => import('./age2-4/index.js')
};

const known = id => Object.prototype.hasOwnProperty.call(GROUPS, id);

/** 這台選的是哪一組：網址的 ?group=（只看這一次、不記，給還沒有入口的新組試用）→ 記在這台的 → 2～4 歲。認不得的當 2～4 歲，不寫回去。 */
export function chosenGroup() {
    const wanted = new URLSearchParams(location.search).get('group');
    if (wanted && known(wanted)) return wanted;
    const saved = prefs.getString(GROUP_KEY, DEFAULT_GROUP);
    return known(saved) ? saved : DEFAULT_GROUP;
}

/** 換一組：記下來、整頁重新開（畫面都是開機時建好的，不在開著的時候抽換）。認不得的不動，回 false。 */
export function chooseGroup(id) {
    if (!known(id)) return false;
    prefs.set(GROUP_KEY, id);
    location.reload();
    return true;
}

/** 載入選到的那一組，回它的 group。沒連上再要一次（少了這一組什麼都開不了）；還是不行就讓開機說開不起來。 */
export async function loadGroup() {
    const load = GROUPS[chosenGroup()];
    return (await load().catch(load)).group;
}
