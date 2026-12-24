// 每座島的小故事：四段，過了那座島 1/4、2/4、3/4、全部的關卡各揭開一段（地圖上的霧跟著散）。
// **故事是編的**，跟圖鑑裡的「事實」分開放、分開標。前三段只有線索，第四段揭曉一位友善的島民——牠之後會來營地當訪客。
// 純資料＋純函式，不 import 任何東西。每段 34 字內。
export const STORY_LIMIT = 34;

export const STORIES = {
    make: {
        lines: ['火山腳下有一排好大的腳印，一直走進冒煙的地方。', '腳印旁邊的石頭摸起來溫溫的，地底下好像很熱。', '霧散開一點了：溫泉邊有一個圓圓硬硬的殼在動。', '原來是一隻老烏龜在泡溫泉！牠說：謝謝你來看我。'],
        who: { name: '老烏龜', icon: '🐢', hello: '我泡完溫泉了，帶了兩題來考考你。' }
    },
    measure: {
        lines: ['港口的木樁上，每天早上都多一道新的刻痕。', '刻痕旁邊有溼溼的羽毛，還有一小截鉛筆。', '霧散開一點了：有個白白的影子在量潮水的高度。', '原來是海鷗船長！牠每天都把潮水的高低記下來。'],
        who: { name: '海鷗船長', icon: '🕊️', hello: '今天的潮水我量好了，換你量量看。' }
    },
    glyph: {
        lines: ['森林的樹皮上，有人用小小的字寫了半首詩。', '每走幾步就多一個字，可是有些字少了一半。', '霧散開一點了：樹洞裡有一雙圓圓的大眼睛。', '原來是貓頭鷹老師！牠在等人幫牠把字拼完整。'],
        who: { name: '貓頭鷹老師', icon: '🦉', hello: '我的詩還少幾個字，幫我拼拼看。' }
    },
    route: {
        lines: ['迷宮的地上有一條細細的線，不知道通到哪裡。', '沿著線走，牆上的齒輪會自己喀啦喀啦地轉。', '霧散開一點了：轉角有兩顆小燈一閃一閃的。', '原來是守迷宮的小機器人！牠一直在等人來排指令。'],
        who: { name: '小機器人', icon: '🤖', hello: '嗶嗶！我卡住了，幫我排兩段指令好嗎？' }
    },
    speak: {
        lines: ['島上的樹林裡，常常傳來一聲「Hello!」。', '可是每次回頭看，都只有搖來搖去的樹葉。', '霧散開一點了：樹枝上有一小團彩色的東西。', '原來是愛說話的鸚鵡！牠想找人一起練英文。'],
        who: { name: '彩色鸚鵡', icon: '🦜', hello: 'Hello! 跟我一起說兩句好嗎？' }
    },
    sudoku: {
        lines: ['高塔每一層的窗戶，晚上亮的位置都不一樣。', '把亮的窗戶畫下來，每一排剛好都不重複。', '霧散開一點了：塔頂有一條尾巴晃了一下。', '原來是住在塔頂的貓！每天晚上都是牠在點燈。'],
        who: { name: '塔頂的貓', icon: '🐈', hello: '喵，今晚的燈怎麼點，幫我想兩格。' }
    },
    scale: {
        lines: ['天平島的市場裡，每個攤子上都有一小堆果殼。', '果殼排得整整齊齊，左邊三個，右邊也是三個。', '霧散開一點了：秤盤上有一條毛茸茸的尾巴。', '原來是松鼠老闆！牠賣東西一定兩邊秤得一樣重。'],
        who: { name: '松鼠老闆', icon: '🐿️', hello: '幫我秤兩樣東西，看看誰比較重。' }
    },
    cubes: {
        lines: ['積木山的山腳，有一個剛挖好的方方的洞。', '洞口旁邊的土堆，疊得像一階一階的樓梯。', '霧散開一點了：洞裡有人戴著一頂小小的安全帽。', '原來是蓋房子的河狸！整座積木山都是牠疊的。'],
        who: { name: '河狸師傅', icon: '🦫', hello: '我疊了兩堆積木，你數數看有幾塊。' }
    }
};
// 河狸的表情符號比較新，舊平板畫不出來，換成松鼠以外的老符號
STORIES.cubes.who.icon = '🐻';
STORIES.cubes.who.name = '棕熊師傅';
STORIES.cubes.lines[3] = '原來是蓋房子的棕熊師傅！整座積木山都是牠疊的。';

/** 這座島的四個揭露點：過了幾關（連續）會揭開第 1～4 段。count＝那座島有幾關。 */
export function revealPoints(count) {
    const pts = [];
    for (let k = 1; k <= 4; k++) pts.push(Math.max(k, Math.min(count, Math.round(count * k / 4))));
    return pts;
}
/** 過了 cleared 關，揭開了幾段（0～4）。 */
export function revealed(count, cleared) {
    return revealPoints(count).filter(p => cleared >= p).length;
}
/** 從 before 關到 after 關，是不是剛好多揭開了一段。 */
export const justRevealed = (count, before, after) => revealed(count, after) > revealed(count, before);
/** 故事全揭開了（島民會來營地）。 */
export const storyDone = (count, cleared) => revealed(count, cleared) >= 4;
