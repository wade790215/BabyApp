// 三、四年級模組對外的樣子：有哪些畫面、從哪一個開始。
// 每個畫面是 create(parent, nav) → Node，Node 上有 open(arg)；nav.show(名字, 參數) 換畫面。
// 這個模組只 import core（ui、runtime、audio、assets、settings），不碰 screens/ 和別的模組。
// 跟整個 App 接在一起的地方是 boot.js（modules/index.js 的 STANDALONE），畫面不用知道。
import { create as camp } from './screens/camp.js';
import { create as book } from './screens/book.js';
import { create as build } from './screens/build.js';
import { create as hub } from './screens/hub.js';
import { create as map } from './screens/map.js';
import { create as make } from './games/make.js';
import { create as glyph } from './games/glyph.js';
import { create as route } from './games/route.js';
import { create as measure } from './games/measure.js';
import { create as sudoku } from './games/sudoku.js';
import { create as scale } from './games/scale.js';
import { create as cubes } from './games/cubes.js';
import { create as speak } from './games/speak.js';
import { create as sync } from './screens/sync.js';
import { create as words } from './screens/words.js';
import { create as dressup } from './screens/dressup.js';
import { create as soundlab } from './screens/soundlab.js';     // 營地樂器 S1 的試聽頁：只有 ?show=soundlab 進得去
import { create as piano } from './screens/piano.js';           // 營地樂器 S3 的鋼琴：點營地的直立鋼琴（或 ?show=piano）；itemacts.js 的 ITEM_PLAYS
import { create as clarinet } from './screens/clarinet.js';     // 營地樂器 S4 的單簧管：點營地的單簧管（或 ?show=clarinet）
import { GAMES } from './games.js';
import { Daily } from './daily.js';
import { prefs } from '../../core/settings.js';

// 每天的事要知道有哪些島、每一關叫什麼、這週有沒有生字（daily.js 自己不能 import games.js，會繞一圈）
Daily.setup(GAMES, { hasWords: () => prefs.getString('babyapp.g34.words', '').trim().length > 0 });

export const MODULE = {
    id: 'grade34',
    title: '三、四年級',
    start: 'camp',
    screens: { camp, hub, map, book, build, make, measure, glyph, route, speak, sudoku, scale, cubes, words, dressup, sync, soundlab, piano, clarinet }
};
