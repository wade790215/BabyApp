// 文字森林（部件拼字）的字。純資料，不 import 任何東西，Node 可以直接測（test/logic-test.mjs）。
//
// 一關幾個字；每個字是兩個部件拼起來的（parts，順序不重要），題目是一個缺了那個字的詞（clue，＿是空格）加一句意思（hint）。
// 同一關裡故意放共用部件的字（「青」家族：清晴請情睛）——課綱第二學習階段的方向是「利用共同部件擴充識字量」，
// 而且這樣才要讀題目：五個字都有「青」，是哪一個要看詞。
// extra 是多放進去、這一關用不到的部件。
// 字是自己挑的常用字，沒有照任何一家課本的生字表；同一關裡不能有兩個字用同一對部件（測試會驗）。

export const GLYPH_LEVELS = [
    {
        title: '左右好朋友', items: [
            { ch: '明', parts: ['日', '月'], clue: '＿天', hint: '今天的下一天' },
            { ch: '好', parts: ['女', '子'], clue: '你＿', hint: '見面打招呼說的話' },
            { ch: '林', parts: ['木', '木'], clue: '樹＿', hint: '長了很多樹的地方' }
        ]
    },
    {
        title: '上下疊起來', items: [
            { ch: '男', parts: ['田', '力'], clue: '＿生', hint: '班上除了女生，還有……' },
            { ch: '尖', parts: ['小', '大'], clue: '筆＿', hint: '鉛筆最前面細細的地方' },
            { ch: '早', parts: ['日', '十'], clue: '＿安', hint: '剛起床見面說的話' },
            { ch: '岩', parts: ['山', '石'], clue: '＿石', hint: '山上又大又硬的石頭' }
        ]
    },
    {
        title: '「也」的一家', items: [
            { ch: '他', parts: ['亻', '也'], clue: '其＿', hint: '另外的、別的' },
            { ch: '她', parts: ['女', '也'], clue: '＿是我姐姐', hint: '說到一位女生' },
            { ch: '地', parts: ['土', '也'], clue: '土＿', hint: '腳下踩的' },
            { ch: '池', parts: ['氵', '也'], clue: '水＿', hint: '裝著水、可以養魚的地方' }
        ]
    },
    {
        title: '「青」的一家', items: [
            { ch: '清', parts: ['氵', '青'], clue: '＿水', hint: '很乾淨的水' },
            { ch: '晴', parts: ['日', '青'], clue: '＿天', hint: '出太陽的好天氣' },
            { ch: '請', parts: ['言', '青'], clue: '＿坐', hint: '有禮貌地叫客人坐下' },
            { ch: '情', parts: ['忄', '青'], clue: '心＿', hint: '開心、難過，都是你的……' },
            { ch: '睛', parts: ['目', '青'], clue: '眼＿', hint: '用來看東西的' }
        ]
    },
    {
        title: '「包」的一家', items: [
            { ch: '跑', parts: ['足', '包'], clue: '＿步', hint: '用腳很快地往前' },
            { ch: '抱', parts: ['扌', '包'], clue: '擁＿', hint: '張開手把人圈起來' },
            { ch: '泡', parts: ['氵', '包'], clue: '＿＿', hint: '肥皂水吹出來的，同一個字說兩次' },
            { ch: '飽', parts: ['飠', '包'], clue: '吃＿', hint: '肚子裝滿了' },
            { ch: '炮', parts: ['火', '包'], clue: '鞭＿', hint: '過年放的，劈哩啪啦' }
        ]
    },
    {
        title: '「馬」的一家', extra: ['木', '日'], items: [
            { ch: '媽', parts: ['女', '馬'], clue: '＿＿', hint: '爸爸的太太，同一個字說兩次' },
            { ch: '嗎', parts: ['口', '馬'], clue: '好＿？', hint: '放在問句最後面的字' },
            { ch: '碼', parts: ['石', '馬'], clue: '號＿', hint: '電話有一串這個' },
            { ch: '螞', parts: ['虫', '馬'], clue: '＿蟻', hint: '排隊搬食物的小昆蟲' }
        ]
    },
    {
        title: '「寺」的一家', extra: ['氵', '口'], items: [
            { ch: '時', parts: ['日', '寺'], clue: '＿間', hint: '幾點幾分' },
            { ch: '詩', parts: ['言', '寺'], clue: '唐＿', hint: '「床前明月光」是一首……' },
            { ch: '待', parts: ['彳', '寺'], clue: '等＿', hint: '還沒來，先等一等' },
            { ch: '持', parts: ['扌', '寺'], clue: '堅＿', hint: '不放棄，一直做下去' }
        ]
    },
    {
        title: '「立」的一家', extra: ['木'], items: [
            { ch: '位', parts: ['亻', '立'], clue: '座＿', hint: '教室裡你坐的地方' },
            { ch: '泣', parts: ['氵', '立'], clue: '哭＿', hint: '流眼淚' },
            { ch: '粒', parts: ['米', '立'], clue: '米＿', hint: '一顆一顆的飯' },
            { ch: '拉', parts: ['扌', '立'], clue: '＿門', hint: '把門往自己這邊開' },
            { ch: '音', parts: ['立', '日'], clue: '聲＿', hint: '耳朵聽到的' }
        ]
    },
    {
        title: '心在下面', extra: ['口'], items: [
            { ch: '想', parts: ['相', '心'], clue: '＿念', hint: '很久沒見，心裡一直記著' },
            { ch: '思', parts: ['田', '心'], clue: '＿考', hint: '動腦筋' },
            { ch: '忘', parts: ['亡', '心'], clue: '＿記', hint: '不記得了' },
            { ch: '意', parts: ['音', '心'], clue: '＿思', hint: '這句話在說什麼' },
            { ch: '念', parts: ['今', '心'], clue: '＿書', hint: '把書上的字讀出來' }
        ]
    },
    {
        title: '說話的字', extra: ['氵', '日'], items: [
            { ch: '語', parts: ['言', '吾'], clue: '國＿', hint: '學校的一門課' },
            { ch: '說', parts: ['言', '兌'], clue: '＿話', hint: '開口講' },
            { ch: '話', parts: ['言', '舌'], clue: '電＿', hint: '拿起來可以跟遠方的人講' },
            { ch: '記', parts: ['言', '己'], clue: '日＿', hint: '每天寫下發生的事' },
            { ch: '計', parts: ['言', '十'], clue: '＿算', hint: '加減乘除' },
            { ch: '信', parts: ['亻', '言'], clue: '相＿', hint: '覺得是真的' }
        ]
    },
    {
        title: '天氣和花草', extra: ['心', '木'], items: [
            { ch: '雲', parts: ['雨', '云'], clue: '白＿', hint: '天上一朵一朵的' },
            { ch: '霜', parts: ['雨', '相'], clue: '＿淇淋', hint: '冰冰甜甜、會融化的點心' },
            { ch: '露', parts: ['雨', '路'], clue: '＿水', hint: '清晨葉子上的小水珠' },
            { ch: '花', parts: ['艹', '化'], clue: '開＿', hint: '春天植物會……' },
            { ch: '草', parts: ['艹', '早'], clue: '小＿', hint: '地上綠綠的' }
        ]
    },
    {
        title: '「門」的一家', extra: ['木'], items: [
            { ch: '問', parts: ['門', '口'], clue: '＿題', hint: '不懂的時候可以舉手發……' },
            { ch: '間', parts: ['門', '日'], clue: '房＿', hint: '家裡一格一格、可以住人的地方' },
            { ch: '們', parts: ['亻', '門'], clue: '我＿', hint: '我和你和他，合起來' },
            { ch: '聞', parts: ['門', '耳'], clue: '新＿', hint: '電視上報導今天發生的事' },
            { ch: '閃', parts: ['門', '人'], clue: '＿電', hint: '打雷之前天空亮一下' }
        ]
    },
    {
        title: '「方」的一家', extra: ['日'], items: [
            { ch: '放', parts: ['方', '攵'], clue: '＿學', hint: '下課回家' },
            { ch: '房', parts: ['戶', '方'], clue: '廚＿', hint: '煮飯的地方' },
            { ch: '訪', parts: ['言', '方'], clue: '拜＿', hint: '到別人家裡看看他' },
            { ch: '防', parts: ['阝', '方'], clue: '預＿', hint: '事情還沒發生就先準備好' },
            { ch: '芳', parts: ['艹', '方'], clue: '＿香', hint: '花的味道' }
        ]
    },
    {
        title: '「巴」的一家', extra: ['木'], items: [
            { ch: '把', parts: ['扌', '巴'], clue: '一＿雨傘', hint: '數雨傘的時候用的字' },
            { ch: '爸', parts: ['父', '巴'], clue: '＿＿', hint: '媽媽的先生，同一個字說兩次' },
            { ch: '吧', parts: ['口', '巴'], clue: '走＿', hint: '「我們出發……」最後那個字' },
            { ch: '爬', parts: ['爪', '巴'], clue: '＿山', hint: '用手和腳往高的地方去' },
            { ch: '肥', parts: ['月', '巴'], clue: '＿皂', hint: '洗手的時候搓出泡泡的東西' }
        ]
    },
    {
        title: '「工」的一家', extra: ['口'], items: [
            { ch: '江', parts: ['氵', '工'], clue: '長＿', hint: '一條很大很長的河' },
            { ch: '紅', parts: ['糹', '工'], clue: '＿色', hint: '蘋果和番茄的顏色' },
            { ch: '空', parts: ['穴', '工'], clue: '天＿', hint: '抬頭看到的一大片' },
            { ch: '功', parts: ['工', '力'], clue: '＿課', hint: '放學回家要寫的' },
            { ch: '攻', parts: ['工', '攵'], clue: '＿擊', hint: '打球的時候，防守的相反' }
        ]
    },
    {
        title: '「交」的一家', extra: ['日'], items: [
            { ch: '校', parts: ['木', '交'], clue: '學＿', hint: '每天上課的地方' },
            { ch: '較', parts: ['車', '交'], clue: '比＿', hint: '看看哪一個多、哪一個少' },
            { ch: '餃', parts: ['飠', '交'], clue: '水＿', hint: '皮包著餡、用水煮的' },
            { ch: '咬', parts: ['口', '交'], clue: '＿一口', hint: '用牙齒' },
            { ch: '郊', parts: ['交', '阝'], clue: '＿遊', hint: '全班一起到戶外走走' }
        ]
    },
    {
        title: '「可」和「各」', extra: ['日'], items: [
            { ch: '河', parts: ['氵', '可'], clue: '小＿', hint: '水一直流的地方' },
            { ch: '何', parts: ['亻', '可'], clue: '如＿', hint: '怎麼樣' },
            { ch: '奇', parts: ['大', '可'], clue: '＿怪', hint: '跟平常不一樣，讓人想不通' },
            { ch: '路', parts: ['足', '各'], clue: '馬＿', hint: '車子走的地方' },
            { ch: '客', parts: ['宀', '各'], clue: '＿人', hint: '到家裡來玩的人' },
            { ch: '格', parts: ['木', '各'], clue: '＿子', hint: '作業簿上一個一個的方框' }
        ]
    },
    {
        title: '「分」的一家', extra: ['口', '土'], items: [
            { ch: '份', parts: ['亻', '分'], clue: '一＿禮物', hint: '數禮物的時候用的字' },
            { ch: '粉', parts: ['米', '分'], clue: '麵＿', hint: '做麵包、做饅頭要用的' },
            { ch: '紛', parts: ['糹', '分'], clue: '繽＿', hint: '顏色很多、很熱鬧' },
            { ch: '盼', parts: ['目', '分'], clue: '＿望', hint: '很希望、一直等著' },
            { ch: '芬', parts: ['艹', '分'], clue: '＿芳', hint: '香香的' }
        ]
    },
    {
        title: '「果」和「反」', extra: ['氵'], items: [
            { ch: '課', parts: ['言', '果'], clue: '上＿', hint: '在教室裡聽老師教' },
            { ch: '棵', parts: ['木', '果'], clue: '一＿樹', hint: '數樹的時候用的字' },
            { ch: '顆', parts: ['果', '頁'], clue: '一＿星星', hint: '數圓圓小小的東西用的字' },
            { ch: '飯', parts: ['飠', '反'], clue: '吃＿', hint: '肚子餓了要……' },
            { ch: '板', parts: ['木', '反'], clue: '黑＿', hint: '老師寫字的地方' },
            { ch: '返', parts: ['辶', '反'], clue: '＿回', hint: '回到原來的地方' }
        ]
    },
    {
        title: '大挑戰', extra: ['月', '田', '土'], items: [
            { ch: '休', parts: ['亻', '木'], clue: '＿息', hint: '累了停下來' },
            { ch: '秋', parts: ['禾', '火'], clue: '＿天', hint: '夏天後面的季節' },
            { ch: '和', parts: ['禾', '口'], clue: '＿平', hint: '沒有戰爭' },
            { ch: '星', parts: ['日', '生'], clue: '＿＿', hint: '晚上天空一閃一閃的，同一個字說兩次' },
            { ch: '姓', parts: ['女', '生'], clue: '＿名', hint: '你叫什麼' },
            { ch: '鳴', parts: ['口', '鳥'], clue: '鳥＿', hint: '小鳥的叫聲' }
        ]
    }
];

/** 兩個部件是不是 item 的那一對（順序不重要）。 */
export function sameParts(item, a, b) {
    return (item.parts[0] === a && item.parts[1] === b) || (item.parts[0] === b && item.parts[1] === a);
}

/** 把缺字的詞填好（＿全部換成那個字）。 */
export function filled(item) {
    return item.clue.split('＿').join(item.ch);
}

/** 星星：一次都沒拼錯、也沒用提示 3 顆；錯或提示加起來兩次以內 2 顆；其他 1 顆。 */
export function glyphStars(slips) {
    return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}
