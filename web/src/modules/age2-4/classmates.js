// 錄音室（shell/studio.js）裡 2～4 歲自己多出來的一頁：「同學的名字」。那一頁怎麼排、怎麼錄是錄音室的事，這裡只說有哪些列。
import * as assets from '../../core/assets.js';
import { AppSettings } from '../../core/settings.js';
import { Strings } from '../../core/strings.js';
import { promptPath } from '../../core/data.js';
import { Colors } from '../../core/ui.js';
import { Routines } from './routines.js';

// 「同學的名字」那一頁（2026-12-13）：幼稚園每個同學的名字（台詞清單裡 classmate_{誰}）＋小熊跟同學打招呼的那幾句
// （routine_{情境}_friend_*），家長在同一頁就能把「米米」「你好！」都換成自己的聲音。清單裡還沒有這些檔的時候這個分頁不出現。
// CLASSMATES 只管排的順序（沒列到的排在後面）；每一列寫「動物　內建的名字」，改錄之後還認得出是哪一隻。
const CLASSMATE = 'classmate_', FRIEND_LINE = /^routine_[a-z0-9]+_friend_/;
const CLASSMATES = ['rabbit', 'cat', 'pig', 'monkey', 'dog', 'koala', 'frog', 'penguin', 'lion', 'hippo', 'raccoon', 'deer', 'fox', 'cow', 'squirrel'];
const inClassmatesTab = name => name.startsWith(CLASSMATE) || FRIEND_LINE.test(name);

/**
 * 同學的名字（照 CLASSMATES 的順序），後面接小熊跟同學打招呼的那幾句。
 * **內建的語音還沒做也列得出來**（2026-12-13 使用者要錄音室先加上去）：清單裡沒有那個檔的，鑰匙用它該在的路徑（promptPath），
 * 沒有內建的那一段可以試聽（builtin 是 null），錄了之後 Prompts.named 就找得到、小熊會用。
 * 打招呼的那幾句是從流程的資料找的：有 lead 的東西的 line（畫面不寫死是哪幾句）。
 */
function classmateItems(pathItem) {
    const manifest = assets.getManifest() || {};
    const paths = manifest.prompts || {}, texts = manifest.promptText || {};
    const suffix = AppSettings.isEnglish ? '_en' : '';
    const row = (name, label, color) => pathItem(label, color, paths[name] || promptPath(name), paths[name] || null);
    const text = (name, key) => texts[name] || (Strings.get(key) === key ? null : Strings.get(key));

    const kinds = [...CLASSMATES];
    for (const name of Object.keys(paths)) {           // 清單裡有、排序表沒列到的（之後多畫的同學）排在後面
        if (!name.startsWith(CLASSMATE) || name.endsWith('_en')) continue;
        const kind = name.slice(CLASSMATE.length);
        if (!kinds.includes(kind)) kinds.push(kind);
    }
    const names = kinds.map(kind => {
        const name = CLASSMATE + kind + suffix;
        const animal = text('', 'classmate_kind_' + kind), given = text(name, 'classmate_name_' + kind) || kind;
        return row(name, animal ? Strings.format('studio_classmate', animal, given) : given, Colors.Rose);   // 沒有這種動物的字就只寫名字
    });

    const lineNames = [];
    for (const routine of Routines) {
        for (const place of routine.places || []) {
            for (const data of Object.values(place.things || {})) {
                if (!data || !data.lead || !data.line) continue;
                const name = 'routine_' + routine.id + '_' + data.line;
                if (!lineNames.some(l => l.name === name)) lineNames.push({ name, line: data.line });
            }
        }
    }
    for (const name of Object.keys(paths)) {           // 清單裡符合那個名字規則、資料沒用到的也列（保險）
        if (name.endsWith('_en') || !FRIEND_LINE.test(name) || lineNames.some(l => l.name === name)) continue;
        lineNames.push({ name, line: name.replace(FRIEND_LINE, 'friend_') });
    }
    const lines = lineNames.map(l => row(l.name + suffix, text(l.name + suffix, 'studio_line_' + l.line) || l.name, Colors.CoverYellow));
    return [...names, ...lines];
}

export const ClassmatesTab = { id: 'classmates', owns: inClassmatesTab, items: classmateItems };
