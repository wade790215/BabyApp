// 「這週的生字」：大人自己輸入的字和詞。純函式，不 import 任何東西，Node 可以直接測。
//
// 輸入的寫法：一行一個，「字 詞 意思」用空白隔開，意思可以不寫。
//   晴 晴天 沒有雲、出太陽
//   清 清水
//   蝴蝶            ← 只寫一個詞＝考第一個字
// 題目是把詞裡那個字換成空格，從四個字裡選對的（自己輸入的字拆不出部件，所以是選字不是拼字）。
// 干擾的字：先挑內建字表裡跟答案共用部件的（長得像的），再挑這週別的字，還不夠才隨便挑。

export const WEEK_MAX = 20;       // 最多收幾個
export const WEEK_CHOICES = 4;

const isHan = ch => /\p{Script=Han}/u.test(ch);

/** 把輸入的文字變成題目。回傳 { items: [{ ch, word, hint }], problems: [哪一行為什麼不收] }。 */
export function parseWords(text) {
    const items = [], problems = [];
    const seen = new Set();
    const lines = String(text || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const tokens = line.split(/[\s,，、:：]+/).filter(Boolean);
        let ch, word, hint = '';
        const first = Array.from(tokens[0]);
        if (first.length === 1) {
            ch = first[0];
            word = tokens[1] || '';
            hint = tokens.slice(2).join(' ');
        } else {
            ch = first[0];
            word = tokens[0];
            hint = tokens.slice(1).join(' ');
        }
        const where = '第 ' + (i + 1) + ' 行';
        if (!isHan(ch)) { problems.push(where + '：「' + ch + '」不是國字'); continue; }
        if (!word) { problems.push(where + '：「' + ch + '」後面要寫一個有這個字的詞'); continue; }
        if (!word.includes(ch)) { problems.push(where + '：「' + word + '」裡面沒有「' + ch + '」'); continue; }
        if (Array.from(word).length < 2) { problems.push(where + '：詞至少要兩個字'); continue; }
        if (seen.has(ch + word)) continue;
        if (items.length >= WEEK_MAX) { problems.push('最多 ' + WEEK_MAX + ' 個，後面的沒有收'); break; }
        seen.add(ch + word);
        items.push({ ch, word, hint: hint.includes(ch) ? '' : hint });
    }
    return { items, problems };
}

/** 詞裡的那個字換成空格。 */
export function blanked(item) {
    return item.word.split(item.ch).join('＿');
}

/**
 * 出一題。items 是這週全部的字；table 是內建的字表（[{ ch, parts }]，拿來找長得像的字）。
 * 回傳 { clue, hint, answer, choices }，choices 洗過、一定有答案、不重複，而且別的選項填進去不會也對。
 */
export function buildQuestion(item, items, table, random = Math.random) {
    const shuffle = list => {
        const out = list.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            const t = out[i]; out[i] = out[j]; out[j] = t;
        }
        return out;
    };
    const taken = new Set(Array.from(item.word));   // 詞裡已經有的字不拿來當選項
    const picks = [];
    const add = ch => {
        if (picks.length >= WEEK_CHOICES - 1 || taken.has(ch)) return;
        taken.add(ch);
        picks.push(ch);
    };
    const own = table.find(t => t.ch === item.ch);
    if (own) {
        for (const t of shuffle(table.filter(t => t.ch !== item.ch && t.parts.some(p => own.parts.includes(p))))) add(t.ch);
    }
    for (const other of shuffle(items)) add(other.ch);
    for (const t of shuffle(table)) add(t.ch);
    return { clue: blanked(item), hint: item.hint, answer: item.ch, choices: shuffle(picks.concat(item.ch)) };
}

export function weekStars(slips) {
    return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}
