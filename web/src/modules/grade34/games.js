// 這個模組有哪幾個遊戲。加一個遊戲：這裡加一筆、screens 或 games 底下加畫面、index.js 的 SCREENS 加一行。
import { T } from './theme.js';
import { MAKE_LEVELS } from './games/makelogic.js';
import { GLYPH_LEVELS } from './games/glyphdata.js';
import { ROUTE_LEVELS } from './games/routelogic.js';
import { MEASURE_LEVELS } from './games/measurelogic.js';
import { SUDOKU_LEVELS } from './games/sudokulogic.js';
import { SCALE_LEVELS } from './games/scalelogic.js';
import { CUBES_LEVELS } from './games/cubeslogic.js';
import { SPEAK_LEVELS } from './games/speaklogic.js';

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
    },
    {
        id: 'speak', title: '說說看', subject: '英語', color: T.lime,
        blurb: '生活裡真的會講的英文短句：先聽，再開口說。',
        note: '先聽一次，再按「我來說」。綠色的字是平板聽到的，橘色的再唸清楚一點',
        levels: SPEAK_LEVELS
    },
    // 下面三個是課本以外的：推理和空間
    {
        id: 'sudoku', title: '數獨塔', subject: '推理', color: T.rose,
        blurb: '每一排、每一列、每一宮的數字都不能重複。',
        note: '1～6 關：4×4　7～12 關：6×6　放錯和提示越少，星星越多',
        levels: SUDOKU_LEVELS
    },
    {
        id: 'scale', title: '天平島', subject: '推理', color: T.orange,
        blurb: '天平兩邊一樣重。換一換、拿掉一樣的，推出誰多重。',
        note: '不用算式也能解：換、拿掉一樣的、平分',
        levels: SCALE_LEVELS
    },
    {
        id: 'cubes', title: '積木山', subject: '空間', color: T.teal,
        blurb: '數積木，想像從上面、前面、右邊看的樣子。',
        note: '被擋住的積木也要算；後面那一排不會比前面矮',
        levels: CUBES_LEVELS
    }
];

export function gameById(id) {
    return GAMES.find(g => g.id === id) || GAMES[0];
}
