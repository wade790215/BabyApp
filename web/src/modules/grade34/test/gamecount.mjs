// 每座島有幾關（給測試對「每一關剛好一筆發現」用）。games.js 會 import theme.js（要瀏覽器），所以這裡直接讀各自的關卡表。
import { MAKE_LEVELS } from '../games/makelogic.js';
import { GLYPH_LEVELS } from '../games/glyphdata.js';
import { ROUTE_LEVELS } from '../games/routelogic.js';
import { MEASURE_LEVELS } from '../games/measurelogic.js';
import { SUDOKU_LEVELS } from '../games/sudokulogic.js';
import { SCALE_LEVELS } from '../games/scalelogic.js';
import { CUBES_LEVELS } from '../games/cubeslogic.js';
import { SPEAK_LEVELS } from '../games/speaklogic.js';

export const GAMES_COUNT = {
    make: MAKE_LEVELS.length, measure: MEASURE_LEVELS.length, glyph: GLYPH_LEVELS.length, route: ROUTE_LEVELS.length,
    speak: SPEAK_LEVELS.length, sudoku: SUDOKU_LEVELS.length, scale: SCALE_LEVELS.length, cubes: CUBES_LEVELS.length
};
