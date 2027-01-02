// 2～4 歲這一組。這裡只把這一組有什麼交出去（每一欄的意思看 modules/index.js），畫面在 screens/，其他是它們的資料。
// 組裡面 2～3 歲／3～4 歲兩檔難度是同一批畫面，見 agelevels.js。
import { AgeBands, AgePresets, ageBand, applyAge } from './agelevels.js';
import { ClassmatesTab } from './classmates.js';
import { HomeRooms, HomeEvents } from './homerooms.js';
import { RoutineRig } from './routinerig.js';
import { DollRig } from './dollrig.js';

export const group = {
    id: 'age2-4',

    // 新玩法：screens/ 加一個檔、這裡加一個名字、homerooms.js 某一間加一樣東西當入口。
    // 還沒寫的畫面就是檔案不在，首頁那樣東西點了只會彈一下
    screens: [
        'deckpick', 'deck', 'touch', 'find', 'count', 'match', 'puzzle', 'sort', 'listen',
        'paint', 'feed', 'dress', 'site', 'song', 'care', 'routine', 'shop', 'blocks', 'wolf', 'memory', 'pattern', 'sequence'
    ],
    screenUrl: name => new URL('./screens/' + name + '.js', import.meta.url).href,

    home: { rooms: HomeRooms, events: HomeEvents, rig: RoutineRig.home || {} },
    dolls: DollRig,

    // 自由玩的畫面。有題目的（找一找、配對、數數…）不要列。新的自由玩畫面在 zones 加一行，照那個畫面的空位量
    freePlay: {
        zones: {
            // 摸一摸：六格的左右兩條
            touch: [null, [0.04, 0.36, 0.075, 0.86], [0.92, 0.30, 0.96, 0.72]],
            // 餵小熊：盤子右邊那一欄的最下面（上面是家、輪流的鈕和兩個頭像）
            feed: [null, null, [0.90, 0.08, 0.94, 0.14]],
            // 換裝：雲在配件格的下面（格子上面現在是三顆分頁鈕），星星在分頁鈕跟格子中間那一條
            dress: [[0.60, 0.085, 0.90, 0.095], null, [0.54, 0.745, 0.80, 0.775]],
            // 兒歌：小熊的左右兩邊
            song: [[0.06, 0.90, 0.22, 0.92], [0.06, 0.58, 0.20, 0.74], [0.78, 0.56, 0.84, 0.72]]
        },
        // 整個畫面被自己的場景蓋住的：照顧小熊（每個情境有自己的房間）、工地（每台機械一個場景）、疊積木
        covered: ['care', 'site', 'blocks']
    },

    studioTabs: [ClassmatesTab],

    levels: {
        bands: AgeBands.map(id => ({ id, label: 'age_' + id })),
        band: ageBand,
        apply: applyAge,
        presets: AgePresets      // 給 ?debug 看的
    }
};
