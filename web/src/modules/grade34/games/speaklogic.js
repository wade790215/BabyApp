// 說說看（英語跟讀）的句子和比對。純函式，不 import 任何東西，Node 可以直接測。
// 句子是生活裡真的會講的口語短句（小孩之間、在家、在學校），不是課本的完整句。自己寫的，不抄課本。
// 比對：把「應該唸的」和「聽到的」都拆成小寫的字，縮寫攤開（I'm → i am），照順序對（最長共同子序列），
// 回每一個字有沒有被聽到。只能說到「哪個字沒聽到」，說不到音節——那要另外的發音評分服務。

export const SPEAK_PASS = 0.8;      // 聽到幾成的字算過
export const SPEAK_SKIP_AFTER = 3;  // 同一句試幾次之後可以先跳過

const EXPAND = {
    "i'm": 'i am', "you're": 'you are', "we're": 'we are', "they're": 'they are', "it's": 'it is', "that's": 'that is',
    "what's": 'what is', "where's": 'where is', "how's": 'how is', "let's": 'let us', "don't": 'do not', "can't": 'can not',
    "cannot": 'can not', "isn't": 'is not', "i'll": 'i will', "i'd": 'i would', "there's": 'there is', "here's": 'here is',
    "gonna": 'going to', "wanna": 'want to', "ok": 'okay', "you'll": 'you will', "we'll": 'we will', "he's": 'he is', "she's": 'she is',
    "we're": 'we are', "didn't": 'did not', "won't": 'will not'
};
// 聽起來一樣的字當成同一個（語音辨識在短句裡常常挑錯：Me too 聽成 me two、Hi 聽成 high）
const SAME_SOUND = {
    two: 'too', to: 'too', high: 'hi', know: 'no', hear: 'here', write: 'right', sea: 'see', buy: 'bye', by: 'bye', four: 'for',
    whoa: 'wow', mum: 'mom', son: 'sun', wait: 'weight', there: 'their', "they're": 'their', your: 'you are'
};

/** 一段話拆成比對用的字（小寫、沒有標點、縮寫攤開）。 */
export function tokens(text) {
    const out = [];
    for (const raw of String(text).toLowerCase().replace(/[’‘`]/g, "'").split(/[^a-z0-9']+/)) {
        const word = raw.replace(/^'+|'+$/g, '');
        if (!word) continue;
        // your 和 you're 聽起來一樣：兩個都攤成 you are
        const spread = word === 'your' ? 'you are' : EXPAND[word] || word;
        for (const t of spread.split(' ')) out.push(SAME_SOUND[t] || t);
    }
    return out;
}

/** 畫面上要一個一個顯示的字（保留大小寫和標點）。 */
export function displayWords(sentence) {
    return sentence.split(/\s+/).filter(Boolean);
}

/**
 * 比對。回 { words: [{ text, ok }], score（0～1，聽到幾成的字）, pass }。
 * 一個畫面上的字攤開成好幾個小字的（I'm），要每一個都聽到才算。
 */
export function compare(sentence, heard) {
    const shown = displayWords(sentence);
    const groups = shown.map(w => tokens(w));
    const want = [], owner = [];
    groups.forEach((g, i) => g.forEach(t => { want.push(t); owner.push(i); }));
    const got = tokens(heard);
    // 最長共同子序列
    const n = want.length, m = got.length;
    const table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
        table[i][j] = want[i] === got[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
    const hit = new Array(n).fill(false);
    for (let i = 0, j = 0; i < n && j < m;) {
        if (want[i] === got[j]) { hit[i] = true; i++; j++; }
        else if (table[i + 1][j] >= table[i][j + 1]) i++;
        else j++;
    }
    const words = shown.map((text, i) => ({ text, ok: groups[i].length > 0 && owner.every((o, k) => o !== i || hit[k]) }));
    const real = words.filter((w, i) => groups[i].length > 0);
    const score = real.length ? real.filter(w => w.ok).length / real.length : 0;
    return { words, score, pass: score >= SPEAK_PASS };
}

/** 好幾個辨識結果裡挑最像的。 */
export function bestMatch(sentence, alternatives) {
    let best = compare(sentence, '');
    best.heard = '';
    for (const heard of alternatives) {
        const c = compare(sentence, heard);
        if (c.score > best.score || !best.heard) { best = c; best.heard = heard; }
    }
    return best;
}

export const SPEAK_LEVELS = [
    { title: '打招呼', items: [['Hi! What\'s up?', '嗨！最近怎樣？'], ['How\'s it going?', '最近好嗎？'], ['Good morning!', '早安！'], ['Long time no see!', '好久不見！'], ['See you later!', '待會見！']] },
    { title: '謝謝和對不起', items: [['Thank you so much!', '太謝謝你了！'], ['You\'re welcome.', '不客氣。'], ['Excuse me.', '不好意思，借過／請問一下。'], ['I\'m so sorry.', '真的很對不起。'], ['No problem!', '沒問題！']] },
    { title: '肚子餓了', items: [['I\'m hungry.', '我餓了。'], ['What\'s for dinner?', '晚餐吃什麼？'], ['This is yummy!', '這個好好吃！'], ['Can I have some water?', '可以給我一點水嗎？'], ['I\'m so full.', '我好飽。']] },
    { title: '在學校', items: [['I don\'t get it.', '我聽不懂。'], ['Can you help me?', '你可以幫我嗎？'], ['I\'m done!', '我做完了！'], ['Wait for me!', '等我一下！'], ['Can I go to the bathroom?', '我可以去上廁所嗎？']] },
    { title: '一起玩', items: [['Let\'s play!', '來玩吧！'], ['It\'s my turn.', '換我了。'], ['Your turn!', '換你！'], ['That\'s not fair!', '這樣不公平！'], ['One more time!', '再一次！']] },
    { title: '我的感覺', items: [['I\'m so tired.', '我好累。'], ['I\'m bored.', '我好無聊。'], ['That\'s so cool!', '那個好酷！'], ['I\'m a little scared.', '我有一點怕。'], ['I feel great!', '我覺得超棒！']] },
    { title: '在家裡', items: [['I\'m home!', '我回來了！'], ['Where\'s my bag?', '我的包包在哪裡？'], ['I can\'t find it.', '我找不到。'], ['Give me a second.', '等我一下下。'], ['Time for bed.', '該睡覺了。']] },
    { title: '買東西', items: [['How much is it?', '這個多少錢？'], ['I want this one.', '我要這一個。'], ['Can I try it?', '我可以試試看嗎？'], ['That\'s too much.', '太貴了／太多了。'], ['Here you go.', '給你。']] },
    { title: '聊聊天', items: [['What are you doing?', '你在做什麼？'], ['Guess what!', '你猜怎麼了！'], ['Are you kidding?', '你在開玩笑嗎？'], ['I think so.', '我覺得是。'], ['Me too!', '我也是！']] },
    { title: '出門去', items: [['Let\'s go!', '走吧！'], ['Hurry up!', '快一點！'], ['Are we there yet?', '到了沒？'], ['I think we\'re lost.', '我覺得我們迷路了。'], ['Watch out!', '小心！']] },
    // 11 以後：照 docs/research/2026-12-24-英文生活口語短句.md 的建議加的（用途廣的先）
    { title: '可以嗎', items: [['Can I try?', '我可以試試看嗎？'], ['Can I join you?', '我可以跟你們一起嗎？'], ['Please share.', '分我一點嘛／一起用嘛。'], ['Not now.', '現在不要。'], ['Maybe later.', '晚一點再說。']] },
    { title: '好驚訝', items: [['No way!', '不會吧！'], ['Really?', '真的嗎？'], ['That\'s crazy!', '太誇張了！'], ['Oh my gosh!', '我的天啊！'], ['I can\'t believe it!', '我不敢相信！']] },
    { title: '你好棒', items: [['Good job!', '做得好！'], ['Nice shot!', '好球！'], ['I like it.', '我喜歡。'], ['That\'s awesome!', '太厲害了！'], ['You\'re great at this.', '你這個好強。']] },
    { title: '讓我想想', items: [['Let me think.', '讓我想一下。'], ['I\'m not sure.', '我不確定。'], ['I forgot.', '我忘了。'], ['I don\'t know.', '我不知道。'], ['Let\'s see.', '我看看喔。']] },
    { title: '吵架與和好', items: [['That\'s mine!', '那是我的！'], ['Stop it!', '不要這樣！'], ['Are you mad at me?', '你在生我的氣嗎？'], ['It\'s okay.', '沒關係。'], ['Let\'s be friends.', '我們和好吧。']] },
    { title: '安慰朋友', items: [['Are you okay?', '你還好嗎？'], ['Don\'t cry.', '不要哭。'], ['It\'s not your fault.', '不是你的錯。'], ['Cheer up!', '打起精神！'], ['You\'ll be fine.', '你會沒事的。']] },
    { title: '早上起床', items: [['I\'m still sleepy.', '我還好睏。'], ['Five more minutes!', '再五分鐘！'], ['What\'s for breakfast?', '早餐吃什麼？'], ['I\'m ready.', '我好了。'], ['I\'m late!', '我遲到了！']] },
    { title: '不舒服', items: [['I don\'t feel good.', '我不太舒服。'], ['My head hurts.', '我頭痛。'], ['It hurts here.', '這裡痛。'], ['I have a cold.', '我感冒了。'], ['I feel better.', '我好多了。']] },
    { title: '今天天氣', items: [['It\'s so hot.', '好熱。'], ['It\'s raining.', '下雨了。'], ['I\'m cold.', '我好冷。'], ['What a nice day!', '今天天氣真好！'], ['It\'s really windy.', '風好大。']] },
    { title: '掰掰', items: [['See you tomorrow.', '明天見。'], ['Take care.', '保重／路上小心。'], ['Have fun!', '玩得開心！'], ['Talk to you later.', '晚點聊。'], ['Bye for now.', '先掰囉。']] }
].map(level => ({ title: level.title, items: level.items.map(([en, zh]) => ({ en, zh })) }));

/** 星星：沒有跳過、沒唸過的次數 2 次以內 3 顆；沒有跳過 2 顆；有跳過 1 顆。 */
export function speakStars(misses, skips) {
    return skips > 0 ? 1 : misses <= 2 ? 3 : 2;
}
