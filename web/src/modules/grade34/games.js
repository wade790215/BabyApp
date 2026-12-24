// 這個模組有哪幾個遊戲。加一個遊戲：這裡加一筆、screens 或 games 底下加畫面、index.js 的 SCREENS 加一行。
import { T } from './theme.js';
import { MAKE_LEVELS } from './games/makelogic.js';
import { GLYPH_LEVELS } from './games/glyphdata.js';
import { ROUTE_LEVELS } from './games/routelogic.js';
import { MEASURE_LEVELS } from './games/measurelogic.js';

export const GAMES = [
    {
        id: 'make', title: '數字火山', subject: '數學', color: T.coral,
        blurb: '挑兩個數算一算，把全部的數字湊成目標數。',
        note: '1～9 關：加減、乘法、整除（三年級）　10～18 關：連除、四則混合（四年級）',
        levels: MAKE_LEVELS
    },
    {
        id: 'measure', title: '測量港', subject: '數學', color: T.lilac,
        blurb: '分數、小數、時間、長度和面積，一題一題闖。',
        note: '1～9 關：分數、小數、時間、單位（三年級）　10～19 關：概數、等值分數、周長面積、長條圖（四年級）',
        levels: MEASURE_LEVELS
    },
    {
        id: 'glyph', title: '文字森林', subject: '國語', color: T.mint,
        blurb: '把兩個部件拼成一個字，填進詞語裡。',
        note: '同一家的字長得像，要看清楚題目的詞',
        levels: GLYPH_LEVELS
    },
    {
        id: 'route', title: '機關迷宮', subject: '邏輯', color: T.sky,
        blurb: '先把指令排好，再讓小熊照著走到蜂蜜罐。後面小熊會跳過洞、撿鑰匙開門，還會自己看路。',
        note: '指令用得越少，星星越多',
        levels: ROUTE_LEVELS
    }
];

export function gameById(id) {
    return GAMES.find(g => g.id === id) || GAMES[0];
}
