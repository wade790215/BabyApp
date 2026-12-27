# 三、四年級模組（小熊探險隊）

給國小三、四年級的八個闖關小遊戲，首頁是一座可以佈置的營地。跟幼兒模組是同一家（同一隻小熊、平塗無框線圓角、同一套木頭音效），但顏色深、畫面上有字、有關卡和星星。**幼兒模組「沒有分數、關卡」的鐵律不管這裡**；這裡自己的規矩寫在下面。

## 怎麼跑

```
python tools/web-serve.py            # 然後開 http://localhost:8137/src/modules/grade34/
node web/src/modules/grade34/test/logic-test.mjs   # 規則、出題、關卡資料；最後一行要是「全部通過」
node tools/g34-camp-check.mjs        # 自動走一遍營地（3D、2D、退回 2D、強制 WebGL 1 四輪）；印「都過了。」才算好
```

網址可以加：`?debug`（錯誤顯示在畫面下面，Console 看 `__g34.errors`）、`?unlock`（每一關都開）、`?draft`（還沒有大人看過的事實也顯示）、`?day=2026-12-30`（假裝今天是那一天）、`?show=make&level=3`（直接跳到某個遊戲的某一關；也可以 `?show=camp`／`hub`／`book`／`build`；`make`／`measure`／`glyph`／`route`／`speak`／`sudoku`／`scale`／`cubes`）。

core 還沒有「選年齡 → 載入那一組」，所以這裡先自己帶一個入口（`index.html` ＋ `boot.js`）。接上 core 之後這兩支就不用了。

## 八個遊戲

| 遊戲 | 檔 | 玩法 | 星星看什麼 |
|---|---|---|---|
| 數字火山（數學） | `games/make.js`、`makelogic.js` | 點一個數 → 點運算 → 點另一個數，兩個合成一個；全部用完等於目標。一關三題、18 關（1～9 三年級：加減、九九乘法、連乘、二位數乘一位數、整除、乘除互逆；10～18 四年級：連除、乘除混合、四則混合） | 用了幾次提示（0 次三顆） |
| 文字森林（國語） | `games/glyph.js`、`glyphdata.js` | 看缺了字的詞和意思，點兩個部件拼出那個字。20 關（一百個字），多半是「同一家的字」（青：清晴請情睛） | 拼錯＋提示的次數 |
| 機關迷宮（邏輯） | `games/route.js`、`routelogic.js` | 先排好指令（前進、左轉、右轉；之後有「做幾次」和「整段重複」；第 16 關起有「跳」、洞、鑰匙和門；第 26 關起有「走到底」「有牆左轉／右轉」）再出發。33 關 | 用了幾塊指令，跟最少的比 |
| 說說看（英語） | `games/speak.js`、`speaklogic.js` | 生活口語短句跟讀：平板唸（speechSynthesis）、她說（SpeechRecognition），聽到的字變綠、沒聽到的變橘；沒有語音辨識的平板改成自己按「我唸了」。一關 5 句，20 關 | 沒唸過幾次、跳過幾句 |
| 數獨塔（推理） | `games/sudoku.js`、`sudokulogic.js` | 4×4（1～6 關）和 6×6（7～12 關）的小數獨，題目當場產生、答案保證只有一種。12 關 | 放錯和按提示一共幾次 |
| 天平島（推理） | `games/scale.js`、`scalelogic.js`、共用版面 `quiz.js` | 天平兩邊一樣重：換、拿掉一樣的、平分、接力、砝碼、和與差。一關 5 題，10 關 | 答錯幾次 |
| 積木山（空間） | `games/cubes.js`、`cubeslogic.js`、共用版面 `quiz.js` | 數積木（被擋住的也算）、從上面／前面／右邊看、補成大方塊。一關 5 題，10 關 | 答錯幾次 |
| 測量港（數學） | `games/measure.js`、`measurelogic.js` | 一題一題出：四選一，或用數字鍵填算式的空格。分數、小數、時間、單位（三年級 1～9 關）、概數、等值分數、周長面積、24 時制、四則順序、長條圖（四年級 10～19 關）；範圍照教育部學習扶助的基本學習內容（單位只大換小、三年級時間不跨小時），一關 6 題。單元對著均一的小節排（`docs/research/2026-12-24-均一三四年級數學題型.md`），題目自己出 | 答錯和提示的次數；同一題錯兩次會亮答案 |

另外有**這週的生字**（`screens/words.js`、`games/weekwords.js`，首頁右下角進）：大人一行一個打「字 詞 意思」（意思可以不寫；只寫一個詞＝考第一個字；最多 20 個），小孩看缺字的詞、從四個字裡選對的。干擾的字先挑內建字表裡共用部件的。自己輸入的字拆不出部件，所以是選字不是拼字；不記星星、不算進總數。字存在這台裝置（`babyapp.g34.words`，存的是打進去的原文）。輸入框是蓋在畫布上的網頁元素（畫布裡叫不出注音輸入法）。除錯 `__g34.screens.words.game`（`setWords(文字)`、`start()`、`pick(字)`、`answer()`）。

## 探險隊員（人形角色、換裝）

她自己的探險隊員：站在營地上（點帳篷進更衣室；「出發」那一頁左下角也有）、每個遊戲過關時在面板旁邊慶祝、更衣室裡換造型。使用者要手繪動畫電影那種質感，所以**隊員是 Gemini 產的「整隻站好」的插畫，在瀏覽器裡去背、切成片，接到一副骨架上**（2026-12-23；之前程式畫色塊的那一版拿掉了，在 git 之外沒有留）。

- 圖在 `art/`（原圖 JPG）。提示詞和產圖工具在 `tools/grade34-art/gen-trial.py`（原圖另一份在 `tools/grade34-art/trial/`；**產圖花額度，每一批先問使用者**）。第一張 `girl_a.jpg` 是角色定稿，其他每一張都拿它當參考、要求「同一個人、同一個姿勢、同一個位置」，所以關節共用一份。
- **產圖要照這個寫法才切得乾淨**：換髮型的圖穿素色淡藍 T 恤；換上衣的圖頭髮盤成包子頭、下身穿同一件珊瑚色裙子；換下身的圖包子頭＋很短的 T 恤（整個褲頭露出來）；帽子的圖頭髮全部塞進帽子裡（一張圖可以同時給一頂帽子和一件上衣）。提示詞不指名任何作品或角色。
- `avatar/cutout.js`：去背（從四邊淹掉純白）、照多邊形切片、把混進來的別件東西照顏色擦掉、把一列像素往上拉長（大腿被裙子蓋住的那一截）、**調色**（`tintPart`：落在「描邊色 → 原本的顏色」那條線附近的像素，改放到「描邊色 → 新顏色」的線上，所以亮面、暗面、邊緣都跟著變，描邊不變）。
- `avatar/paintedspec.js`：關節在哪、每張圖怎麼切（`topLook`／`bottomLook`／`hairLook`／`hatLook`）、每一樣從哪一份切法來（`SOURCES`，id 要跟衣櫃對得上，測試會對）。
- `avatar/painted.js`：骨架和動作（待機、歡呼、揮手、點頭、想一想、難過、嚇一跳、走路、跳舞、換裝轉圈，加眨眼）。後到前：腿 → 上臂 → 下身 → 脖子（一塊膚色）→ 上衣 → 頭 → 帽子 → 前臂。上臂在身體後面、**繞著腋下轉**（不是繞肩膀頂：繞腋下的話，手怎麼舉，下緣都從腋下出去、上緣從肩角出去），手肘在手臂的正中間、兩頭各留一個半圓；前臂在最前面（每幀算位置）；身體和手臂沿著原圖腋下那條線切開（`paintedspec.js` 的 `SEAMS`，八張圖各自量的，線兩片都留著）；眨眼、笑瞇眼、張嘴是用臉的顏色蓋掉再畫一筆。`paintedNode(ui, 名字, parent, 造型, { still })` 包成版面的 Node。
- `avatar/wardrobe.js`（純資料）：七個分類 36 樣——髮型 3、髮色 8、膚色 5、上衣 8、下身 4、鞋 3、帽子 5。**髮色、膚色是程式調的**（第一個是插畫上本來的顏色）。**每座島兩件主題裝備（帽子、上衣），那座島過了第 2、4 關各開一件，只看有沒有過關、不看星星**；其他一開始就有。沒有抽獎、沒有錢。
- `avatar/mylook.js`：現在的造型（存檔認不得的、還鎖著的換回預設）。造型存在 `babyapp.g34.avatar`；舊版存的 id 認不得的那幾類會自己回到預設。
- `screens/dressup.js`：更衣室。背景是水彩的閣樓（`theme.js` 的 `backdrop`，首頁的營地也是），左邊大的隊員，右邊一排分類、下面的格子是隊員穿上那一樣的近照（照分類拉近到頭、上身、下身或腳）。除錯 `__g34.screens.dressup.game`（`state`、`hero`、`tiles`、`showSlot(分類)`、`pick(分類, id)`）。
- **加一樣**：產圖（照上面的寫法）→ 放進 `art/` → `paintedspec.js` 的 `SOURCES` 加一筆（下襬 `hem`、寬袖 `wide`、腋下那條線 `seam`、手臂一半寬 `armR`、帽子的框要對著圖調；量法：在瀏覽器裡把那張圖畫到 canvas，看 y=420～640 每一列手臂和身體各從哪到哪）→ `wardrobe.js` 加一筆 → 跑測試。
- **關節怎麼檢查、每一輪調了什麼**：`docs/specs/2026-12-24-三四年級隊員關節調整紀錄.md`；對照圖工具是 `test/joint-sheet.js`（用法寫在檔頭）。手肘彎起來時外側那段圓角的描邊是骨架補畫的（`painted.js` 的 `arm.rim`）；下身那一片在兩條腿那一段只切到下襬（`bottomLook` 的 `hem`，加下身時要量）。
- 已知的破綻：手肘彎起來時長袖的條紋接不齊（歡呼是直直舉、看不到）；手平舉時肩角比手臂上緣高一點；長直髮背後那一層沒有（舉手時肩膀後面是空的）；換髮型時臉會有一點點不一樣（每個髮型是一張獨立的圖）；深膚色時領口邊緣有一點淡邊；橘色火山衣的下襬邊緣不太齊。
- 還沒做：手上拿的、背後的東西（舊版有，插畫版拿掉了）；眼睛顏色；會擺的頭髮和裙子；**現在每次開畫面當場切圖**（更衣室第一次點開一個分類會頓一下，之後要改成先切好存成 PNG）；iPad 上沒試過。

## 營地、圖鑑、每天的事（2026-12-24）

研究 `docs/research/2026-12-24-三四年級好奇心與學習動機.md`，規格 `docs/specs/2026-12-24-探險隊營地與學習動機.md`（最後一節記了實作跟方案不一樣的地方），**內容對照表 `docs/specs/2026-12-24-探險隊內容對照表.md`（給大人看過用）**。

一條線：開機在**營地** → 「出發」挑島（原本的首頁 `hub`）→ 過關 → **每一關第一次過都帶回一樣「發現」** → 回營地它從上面落下來，可以按著搬 → 點它，隊員走過去、冒出一句事實 → 圖鑑裡有它的卡，翻面是給大人問的一句話。

- **沒有錢、沒有商店、沒有總數。** 拿到什麼只看「第一次過了哪一關」，而且是從星星算出來的（`finds.js` 的 `ownedFinds`），存檔裡沒有地方記「拿了幾個」，重玩、刷三星、每天的事都不會多拿。改這一塊的時候守住這一條。
- **發現**（`finds.js` 純函式、`finddata.js` 純資料；新存檔送的三件基本擺設另外放在 `STARTERS`，見營地那一節）：142 關一關一筆——136 件擺設＋6 件衣服（就是衣櫃裡要解鎖的那 6 件，測試會對）。每筆：名字、圖（一個表情符號）、一句事實、一句給大人問的話、可以不寫的「考考你」。**事實是草稿，大人看過一座島，在 `finddata.js` 最下面的 `CHECKED` 填日期，那座島的事實才會出現**；沒填的照樣帶得回來，只是那一句不顯示。加一關的時候 `finddata.js` 那座島也要加一列，不然測試不過。
- **營地**（2026-12-24 改成格子地圖，規格 `docs/specs/2026-12-24-格子營地.md`；**2026-12-25 起預設畫成 3D**，見下一節「營地 3D」。**下面講的規則——格子、走路、擺設、背包、每天的事、存檔——兩種畫法一樣**，只有「怎麼畫」不同；`screens/camp.js` 現在只是選擇器）：一張 28×20 格（一格 100×80）、比畫面大的地圖，鏡頭跟著隊員。地圖是 `campmap.js` 的幾行字（`.` 草、`=` 土、`~` 水、`T` 樹…，固定物在 `places`）；走路、尋路、吸格子、能不能擺都是 `campgrid.js` 的純函式（Node 測得到）；2D 版的地面和樹、石頭、帳篷、告示板、石頭迷宮是 `screens/campground.js` 用 canvas 當場畫的（不用圖檔；地面 8×8 格一塊）；3D 版是 `camp3d/` 底下用 Three.js 組的。**平常**：按著拖＝搖桿（方向鍵／WASD 也行）、點空地＝繞路走過去、點一樣東西＝走到旁邊再互動；靠近東西腳下亮一圈、畫面下面寫名字（空白鍵／Enter 也能互動）；往上走是背面、往左會翻面（`painted.js` 的 `setFacing`，背面是把臉換成髮色的零成本做法，`?noback` 關掉）；被樹或帳篷擋住時那一樣變半透明。**按「佈置」**：拖擺設吸格子（綠＝可以放、紅＝不行：有東西、不是草地、會擋住去固定物的路），拖到「背包」上＝收起來，拖空地＝移鏡頭，點一件再點一格也能搬。擺設一件佔一格、會擋路，地上最多 80 件。位置還是存在 `Save` 的 world.camp（存檔沒升版：(u,v) 現在是院子那一塊 `yard` 裡的比例，舊位置自動吸到最近的空格、只顯示不寫回）。固定的東西：帳篷（更衣室）、告示板（今天的事）、營火（給大人）、盆栽、瓶子、訪客、右上的石頭迷宮（自己出一關）。`campmodel.js` 是舊版一張圖的營地用的，現在只有測試在用。
- **網址怎麼選畫法**：預設 3D；加 `?camp2d` 用舊的 2D；three 的檔載到了、但 3D 建不起來（沒有 WebGL、建 WebGL 或建隊員這些過程丟錯）會自動退回 2D（console 有一行警告，`game.fallback` 寫原因）；加 `?nogl` 是假裝建不起來，用來測退回那條路。**three 的檔本身載不到（網路斷了、檔不見）不會退回 2D**：`index.js` → `screens/camp.js` → `campscreen3d.js` → `camp3d/world3d.js` → `stage3d.js`／`bend.js` → `vendor/three.module.min.js` 全是靜態 import，那個檔載不到整個模組就開不起來（`boot.js` 的 `boot()` 根本沒跑，`#fatal` 也不會出，畫面停在載入的圓點）；連 `?camp2d` 也一樣，因為 `camp.js` 兩支都是靜態 import。前三種情況（3D、`?camp2d`、退回 2D）`game.renderer` 分別是 `'3d'`、`'2d'`（`fallback` 是 `null`）、`'2d'`（`fallback` 有字）；three 載不到的時候根本沒有 `game`。
- **新存檔先送三件基本擺設**（2026-12-26；使用者在 iPad 上以為「佈置壞了」：全新存檔地上 0 件、背包 0 件，佈置模式裡看得到的帳篷、營火、告示板都是固定物，拖了只會移鏡頭）：野餐籃 🧺 `camp-basket`、小野花 🌼 `camp-flower`、登山靴 🥾 `camp-boots`（`finds.js` 的 `STARTERS`；不屬於任何一關，所以**不在 `FINDS` 裡**：圖鑑、日記、考考你、「拿了幾件」都不算它們，每過一關還是一定帶回一件新的，總數還是 142 筆）。**第一次進營地就擺在地上**（`STARTER_CELLS`：帳篷前面三個格子 (10,9)、(12,10)、(14,9)，不擋家和固定物之間的路），不落下、不 announce，歡迎詞多一句「地上先放了幾樣小東西」。**舊存檔也會補**：存檔裡還沒有這三件的位置就補，怎麼補是 `starterplan.js` 的 `planStarters`（純函式，3D、2D 兩個畫面共用，不要各寫一份）：挑格子的規則是 `campgrid.js` 的 `starterCell`（想放的格子被佔了、放了會把路堵住，就換最近的、放得下的一格；整個院子都滿了或地上已經 80 件就進背包），已經有位置的（地上或背包）一件都不動、不重複送（位置和背包內容不變，測試對過；但舊格式缺時間欄位的資料，在補送時會被整份重寫、補上 `at: 0`）。**自動送出的位置時間記成 0**（`Save.placeItem／bagItem(id, …, { auto: true })`，時間戳規則在 `savemerge.js` 的 `spotStamp`）：多台裝置合併時，任何一台上「人真的動過」（搬過、收過）的安排時間都大於 0，所以永遠贏過自動送的；兩邊都只是自動送時結果跟合併順序無關。`resolveItems` 的 entry 帶 `auto: true`（基本擺設而且時間是 0）時，同樣時間的位置衝突讓位的是它，不會把別的擺設擠離原本那一格。補完的提示：沒有新帶回的東西時冒一句「營地多了…」（`camphints.js` 的 `starterNote`；三件不都在約定的格子就不說「放在帳篷前面」，全進背包叫人按「背包」拿出來）；同一次開機也有新帶回的東西時，「帶回來了」那句後面接一小句 `starterAlso`；全新存檔的歡迎詞後面接 `welcomeExtra`。**可以搬、可以收進背包，但不會消失**（收進背包以後不會再被送一次）。點它們說的是 `finds.js` 裡寫好的一句常識，不進圖鑑、沒有「看圖鑑」的鈕、不算「看過」。`ownedDeco(stars)`＝基本款＋過關帶回的擺設，營地（3D、2D、背包）一律用它，不要再用 `ownedFinds().filter(deco)`。除錯可以把 `STARTERS.length = 0` 再 `Save.reset()` 看「什麼都沒有」的畫面（測試用）。
- **營地上叫人去佈置的那幾句，看地上和背包有沒有東西**（`camphints.js` 純函式，3D、2D、面板共用，測試在 logic-test 的「營地的提示字」）：`decorateHint`（按「佈置」）、`bagHint`（背包底下那行）、`greetings`（點隊員第三句）。地上有東西＝舊的那句；地上沒有、背包有＝叫人去背包拿；兩邊都沒有＝「還沒有東西可以擺。按「出發」過一關，就會帶一件回來。」。因為有基本擺設，**兩邊都沒有**在正常情況下不會發生（三件不會消失），這一支是保險；實際會看到的是「地上沒有、背包有」。
- **佈置模式點到固定物**（帳篷、告示板、營火、盆栽、石頭迷宮、瓶子、訪客）：點一下（不是拖）＝那樣東西彈一下、小熊講「這個不能搬喔，能搬的是帶回來的東西。」；**拖它還是移鏡頭**（`onBegin` 沒變）。已經點起一件擺設要搬時不做這個（那一下是「放到那一格」）。3D、2D 都有；除錯 `game.fixedTaps`。**泡泡不擋手指**：佈置模式下（沒有按鈕的）泡泡用 `setInteractable(false)`，手指直接穿過去，所以按「佈置」剛冒出的提示、剛給完回饋的泡泡（都蓋在帳篷上）都不會吃掉下一下，連點固定物每一下都有回饋，拖擺設、拖畫面也照常；非佈置模式泡泡照舊（點了收掉、有按鈕的泡泡按鈕按得下去）。注意：只關 `setRaycast(false)` 不夠（泡泡自己 `onTap` 設了 static，Pixi 還是會點到它），要用 `setInteractable`。**已經點起一件擺設（等著點一格放下）時點在固定物看得到的形狀上**：不搬（射線會穿過帳篷打到後面那一格地面），那件晃一下、說「那裡不能放東西。」、維持選取。
- **圖** `avatar/itemart.js`：2D 版的擺設是表情符號加一團影子（不花產圖額度）。要換成手繪圖集，改這一支裡面就好。3D 版的擺設不用這支（見「營地 3D」）。
- **圖鑑** `screens/book.js`：八座島各一頁＋探險日記。每頁只多露一張剪影（下一個帶得回來的），不寫一共幾張。
- **營火**（給大人）：最近帶回來的三樣，各一句可以問的話。沒有任何數字。
- **每天的事**（`today.js` 純函式怎麼挑、`daily.js` 接存檔）：每天照日期固定挑三件（出發、營地、想一想各一件）：推薦的一關、再試一次、訪客、說一句英文、瓶中信、照顧盆栽、考考你、這週的生字。**不是登入獎勵**：沒有連續天數、不會過期、做了不給擺設；瓶中信和盆栽是排隊的（`queue`），沒來不會跳過也不會枯。要出門的那幾件會記成任務（`Daily.mission`），過關面板出來時對得上就打勾、「地圖」鈕變「回營地」。
- **島的故事** `story.js`：每座島四段（編的，跟事實分開標），過了 1/4、2/4、3/4、全部各揭一段；地圖上面有「島上的秘密」和霧。揭完的島民會變成每天的事裡的訪客。
- **跟自己比**：過關面板只在「第一次過」或「比上次多星星」時多一行（`finds.js` 的 `progressLine`），退步不講。每關多記第一次過關的時間（`at`），日記用。
- **自己出一關** `screens/build.js`：6×4 格放牆、起點、蜂蜜罐，檢查走不走得到（6 塊以內），再給別人玩（不記星星、只存這台）。
- **存檔升到第二版**（`savemerge.js` 開頭寫了每個欄位怎麼合併）：`progress` 每關多 `at`；多一包 `world: { camp, seen, days, queue }`，這台存在 `babyapp.g34.world`，同步還是同一個檔 `g34/progress.json`。舊檔自動當成空的 world。**還在跑舊版程式的裝置同步時會把 world 洗掉**，新版那台會再寫回去；所以改版後兩台都要開一次拿到新版。
- 除錯：`__g34.screens.camp.game`（2D、3D 同一組名字；3D 多的看「營地 3D」那一節；`items`、`hero`、`bubble`、`bag`、`sheets`、`today`、`fixed`、`camera`、`near`、`mode`／`decorate(on)`、`tapCell(c,r)`、`tapThing(id)`、`arrive()`（直接走到終點）、`steer(x,y)`、`cellOf(id)`、`moveItem(id,c,r)`（回 `{ ok, why }`）、`center(id)`、`ground`、`stow(id)`／`takeOut(id)`、`openToday()`／`openFire()`／`openBag()`、`startTask(kind)`、`asking`／`answer(對不對)`、`layout().problems`）、`__g34.screens.book.game`（`cards`、`rows`、`story`、`open(id)`、`flip()`、`showTab(id)`）、`__g34.screens.build.game`、`__g34.Daily`（`key`、`tasks()`、`pretend(日期)`、`bottle()`、`plant()`、`visitor()`）、`__g34.Finds`、`__g34.screens.map.debug.secret`。
- 2026-12-24 在電腦的瀏覽器驗過（`__g34.errors` 都是空的）：空的存檔開機在營地；記一關 → 過關面板多一行 → 回營地東西落下來；搬了存得住；點東西隊員走過去冒事實；背包；告示板三件；考考你答錯再答對；瓶中信同一天再開是同一封；盆栽一天長一階；訪客的兩題不記星星；圖鑑的卡、剪影、翻面、日記；地圖的霧；出題檢查和試玩。**沒驗過的**：任何實機（拖起來順不順、手機上點不點得到、表情符號在 iPad 上的樣子）、兩台真的同步營地的位置、好不好看。

## 營地 3D（2026-12-25）

使用者玩了格子營地說「這個不是 3D」，要動物森友會那種視角和運鏡。研究 `docs/research/2026-12-25-動森式視角與運鏡.md`，使用者選了 A（真 3D、人物和物件用程式組）。規格 `docs/specs/2026-12-25-營地3D.md`（最後一節記了實作跟方案不一樣的地方）。**現在營地預設就是 3D**；`?camp2d` 回舊的 2D；three 載到了但建不起 WebGL、或建 3D 的過程丟錯，會自己退回 2D；**three 的檔載不進來不會退回**（怎麼選看上面營地那一節的「網址怎麼選畫法」，原因看下面「要記得的事」）。

### 檔案

- `screens/camp.js`：選擇器（約 26 行），決定建 3D 還是 2D。
- `screens/campscreen3d.js`：3D 營地的畫面。規則（擺設怎麼排、能不能放、每天的事、固定物各自做什麼、存檔）照 2D 抄，只把「畫出來、點到哪、鏡頭、遮擋」換成呼叫 `world3d`，走路換成 `walker.js`。除錯物件名字跟 2D 一樣。
- `screens/camp2d.js`：舊的 2D 營地（原本的 `camp.js` 改名，留著給 `?camp2d` 和退回用）。它**還沒有改成用** `camppanels.js`，所以面板那一塊現在有兩份程式（抄的）。
- `screens/camppanels.js`：HUD 和面板（泡泡、右上的鈕、字牌、搖桿圈、背包、三選一、告示板、營火）。檔頭寫了「畫面自己要做的 14 件事」，改的時候先看。
- `camp3d/`（一支一件事）：
  - `stage3d.js`：Three 的畫布和生命週期（建、顯示／收起、對齊視窗大小、直拿時跟著轉 90 度、context 被收走、像素比）。
  - `world3d.js`：把下面全部組起來，是畫面唯一碰得到的 3D 入口。檔頭有整份成員表。
  - `bend.js`：滾筒的共用處（所有材質、`LOG`、`bendPoint`、`lambert`／`basic`）。
  - `camera3d.js`：近／中／遠三段鏡頭、佈置用的俯視鏡頭 `DECOR_CAM`。
  - `ground3d.js`：地面和海，整張地圖畫成一張圖貼在切細的平面上。
  - `props3d.js`：樹、灌木、石頭，和固定的帳篷、告示板、營火、盆栽、石頭迷宮。
  - `hero3d.js`：探險隊員，用球、膠囊、圓柱、圓錐這些基本形狀組的（不是插畫）；動作、表情、換造型。
  - `herolooks.js`：衣櫃每一樣在 3D 裡用什麼形狀和顏色（純資料，衣櫃多一樣、這裡沒對上會講）。
  - `items3d.js`：擺設。除了加、拿、落下、彈、晃，對外有四個 2026-12-25 加的（只加不改，不叫就跟原本一模一樣，給 `world3d` 用）：`indexOf(id)`（那一件現在是 InstancedMesh 的第幾個；拿掉別件時最後一件會搬過來，所以每次要用再問）、`matrixOf(id, out)`（那一件現在的矩陣，含落下、浮起、彈、晃、搖，藏起來的照樣回沒藏的樣子）、`setVisible(id, on)`（看板縮成 0 藏起來、影子照畫）、`hidden(id)`（現在是不是藏著）。
  - `itemacts.js`（2026-12-26 S3a，純資料）：15 件擺設各自「平常怎麼動（idle）、點了做什麼（tap）、出什麼聲音（sfx）、會不會亮暗（light）」，`ITEM_ACTS = { 發現的id: { icon, idle, tap, sfx, light, land } }`；S3b 換成立體的那兩筆多了 `model` 欄位；不在這張表上的野餐籃、香菇、紙箱（沒有 tap）另外寫在 `ITEM_MODELS`，五件以 `ITEM_MODELS` 為準（見 `models3d.js`）。`items3d.js` 為此多了（只加不改，沒人叫就跟原本一模一樣）：`setIdle(id, kind)`、`act(id, kind, onEvent)`、`setLight(id, on)`、`stateOf(id)`（`{ idle, act, light, flipped }`）、`idleOn`（總開關；佈置模式本來就不 idle）。動作的位移都折進 `write()`，結果寫回 `it.m`，所以點擊的框、拖起來的那一份、`matrixOf` 都跟著動；燈暗＝看板的 `instanceColor` 變 `LIGHT_DIM`，亮著的燈在後面多一片光暈（一個 `InstancedMesh`，最多 8 盞，沒有燈亮時 `visible = false`，不花 draw call；最多 +1）。**world 不出聲**，聲音由 `campscreen3d.js` 照 `sfx` 叫 `VoiceService.playEffect(名字, 音高)`（`[名字, 音高（或一串輪流用）, 響幾聲, 每聲隔幾秒]`；只能用現有六個木頭聲）。互動的狀態只在記憶體（燈離開營地就回到亮、沙漏回原樣），存檔格式沒動。`world3d` 對外：`itemAct`、`itemIdle`、`itemLight`、`itemState`、`idleOn`；畫面：`game.itemState(id)`、`game.tryAct(id)`（不走路，直接做）。2D 版（`camp2d.js`）沒動。試看頁：`proto3d/world.html` 的「互動擺設」「全部做 tap」「idle 開關」、`proto3d/items.html` 每一種 tap 一顆鈕。
  - `models3d.js`（2026-12-27 S3b）：五件擺設改成立體的——野餐籃 `camp-basket`、香菇 `glyph-3`、紙箱 `cubes-2`、燈籠 `glyph-16`、氣球 `scale-3`（哪一件用哪個模型在 `itemacts.js` 的 `ITEM_MODELS`；`ITEM_ACTS` 有的那兩筆也寫了 `model`）。全部是程式組的低多邊形（不載模型檔、不加程式庫、不 import three，THREE 和材質從 kit 拿，所以跟著滾筒彎、`?toon=all` 是卡通明暗），每件合成一兩個 mesh（頂點色、共用一個材質；燈籠的紙燈、氣球的繩子和氣球另外一個 mesh），三角形 72～514（上限 800），五件一共 8 個 draw call。**動作還是 items3d 算的**：`items3d.setModel(id, true)` 之後那一件的看板縮成 0（影子、`matrixOf`、點擊的框照舊算），每幀 `poseOf(id)` 交出位置、繞底邊的 `rz`、繞某一高度的 `rc`、縮放、往上飄的 `oy`、燈、浮著，`world3d` 的 `models` 那一步交給 `models3d.pose`；燈籠的晃是整個燈籠繞橫桿尖轉（木架不動），氣球升起只有氣球往上、繩子伸長、木樁留在地上，暗著的燈籠乘 `LIGHT_DIM`、亮著的紙燈自己發一點暖光（光暈還是 items3d 那一片）。拖著、頂在頭上的不佔 drag slot：模型換到透明那一輪、`renderOrder` 990，每一幀第一個畫到的那一片先 `renderer.state.buffers.depth.setMask(true)` 再 `clearDepth()`（three r162 的 `clearDepth()` 不會先打開深度寫入，而前面最後畫的都是 `depthWrite:false`，不先打開的話清除等於沒做）——所以畫在最上面，浮著的幾件共用清完之後的深度（模型自己、兩件之間的前後照常比深度；兩件都在隊員、帳篷前面）；沒有東西浮著時什麼都不做。點擊：候選框照模型靜止時真的畫出來的範圍（`modelBounds`，不是手寫的 w／h／d；紙箱打開的蓋子、燈籠的木架底座都在裡面），那一點有沒有真的畫著照模型的三角形（`rayMeshes`）。已知限制：燈籠和氣球最頂端一小塊點了會算到後面那一格的擺設；影子還是看板那一份橢圓。**`?nomodel`** 整個不建（五件照舊是看板）；建模型出錯那一件退回看板、進 `__g34.errors` 一次（`fail('models')`）。存檔、背包、圖鑑、提示泡泡、2D 版都還是表情符號。試看頁 `proto3d/models.html`（後排立體、前排看板，鏡頭繞著轉）、`proto3d/world.html` 的「立體擺設」鈕。
  - `marks3d.js`：腳下會呼吸的黃圈、佈置時的格線、綠格紅格、選起來的黃圈。
  - `ambient3d.js`（2026-12-26 S4）：會動的小東西——蝴蝶 5（上下兩對翅膀加身體、約 21 像素；走近 0.9 格會往沒東西的方向飛開，路徑一律不穿樹、石頭、帳篷、營火這些固定物和水）、營火的火星（8，池 16，約 10 像素，點營火時 `burst('fire')` 多噴 8 顆）和煙 3、落葉 4（黃橘淺褐，只落在鏡頭看的點附近、院子裡看得到的草地上，從半空由小長大）、水面波紋 5（每一個的最大半徑照離岸距離算，整圈都在水上）、偶爾飛過的一對白色小鳥（跟著鏡頭走，在畫面下方草地上空約 7 秒，不壓上面的按鈕列和提示面板）。純函式還有 `nearSolid`、`solidDist`、`segmentClear`、`segmentOut`（起點在固定物 0.45 格的邊界帶裡時，路上不比起點更貼近固定物就算通；起點離固定物不到 0.1 一律不通）、`fleeTarget`（被隊員嚇到往哪飛：先試離隊員多 1 格以上的點，每 5 度轉一格、2.5～1.1 格五種距離，再不行才放寬）、`blockersOf`、`hiddenAt`、`waterClearance`。純裝飾：不能點、不進點擊和遮擋、什麼都不存。每一種一個 `InstancedMesh`、材質走 `kit.basic`（跟著滾筒彎）、`frustumCulled = false`。載入時不碰 DOM／WebGL、不 import three（用 `kit.THREE`），所以 `?camp2d` 時被 import 也沒事、Node 能直接測純函式 `ambientSpots(map)`、`pickTarget(rng, around, map)`。`world.ambient`＝`{ info, burst(kind), positions(kind), update, group, dispose }`；**網址加 `?noambient` 就不建**（`world.ambient === null`）。每一種的數量、速度是檔案最上面和各段開頭的常數，都是起始值。
  - `pick3d.js`：手指點到哪的數學（純函式）。
  - `walker.js`：走路、尋路、搖桿、靠近誰（純函式，只用 `campgrid.js`）。
- `proto3d/`（試看頁，不接存檔，開 `http://localhost:8142/src/modules/grade34/proto3d/…`）：
  - `index.html`：最早的原型（`proto3d.js` 一支檔）：彎下去的地面、跟著人的鏡頭、程式組的樹和隊員、搖桿／點地面走，右上「調整」可以當場拉鏡頭距離、角度、視野、地面多彎、走路速度。除錯 `__p3d`。
  - `hero.html`：3D 隊員。換衣櫃裡的每一樣、播每個動作、走路、全部排出來對照。除錯 `__hero`。
  - `items.html`：擺設看板。草地上 80 件表情符號，有鈕可以試落下、彈、晃、搖、浮起來、拿掉一半再加回來。
  - `models.html`（S3b）：五件立體擺設（後排）和同樣五件的看板（前排）並排，鏡頭繞著轉；鈕試燈籠亮暗、氣球升起、彈一下、idle、佈置搖搖、浮起來。網址加 `?toon=all` 卡通明暗、`?still` 鏡頭不轉。除錯 `__models`（`yaw`、`spin`、`advance(秒)`）。
  - `marks.html`：地上的各種標記，可以切鏡頭。除錯 `__marks`。
  - `world.html`：整個 3D 世界。自己建一張最小的 Pixi 畫布接手指，不靠正式畫面，鈕可以試擺設、佈置、訪客、瓶子、盆栽、造型、動作。除錯 `__w`。

### 怎麼運作

- **兩張畫布疊起來**：Three 的畫布墊在下面、Pixi 的畫布變透明蓋在上面（只有營地畫面開著時透明）。**手指全部由 Pixi 接**（Three 那張 `pointer-events: none`），HUD、面板、泡泡、搖桿都還是 Pixi。畫面每幀由 Pixi 的 ticker 帶（`world.frame(dt)`），畫面關著就不畫。
- **滾筒世界**：地面和所有東西的頂點 shader 多一段，繞一根橫的軸彎下去（越遠越往下彎），營地才有「在一顆小星球上」的感覺。半徑和中心由鏡頭每幀寫進 `LOG`。
- **座標**：一格＝1 單位；格子 (c, r) 的中心是 `x = c + 0.5`、`z = r + 0.5`（列往下＝往鏡頭這邊）；`y` 往上。「格子單位小數 `{ x, y }`」就是 3D 的 `(x, z)`。手指的座標一律是 Pixi 的 `global`；直拿平板時 Pixi 整個轉了 90 度，Three 的畫布用 CSS 跟著轉，換算在 `stage3d.js` 的 `globalToView`／`viewToGlobal`，其他地方不用管。
- **點地面**：不是找最近的格子中心，而是把手指的射線跟滾筒求交點再反算回平的座標（`pick3d.js` 的 `groundFromRay`），所以拿得到小數位置。點東西（`world.pick`）一句話：先用螢幕上的框挑候選，手指那一點真的畫著誰就挑誰（好幾個就挑離鏡頭最近的）；點在空白處才放寬到手指旁邊，還是沒有才挑框裡中心離鏡頭最近的。樹和石頭不算。`world.pickInfo(global, kinds)` 回每個候選是怎麼打到的，除錯用。
- **擺設點得到的框至少 80 個設計單位**：3D 離鏡頭遠的擺設畫出來很小，所以畫面（`campscreen3d.js` 的 `MIN_ITEM_BOX`＝80）把它換成 Pixi global 的像素（`unitsPerPx`，畫面大小變了就重給），交給 `world.setMinItemBox`，world 以每一件的中心往外把「挑候選」用的框補到至少那麼大。只影響挑候選、「點在空白處找最近的」和 `boxOf` 的框；不影響畫出來的大小，也不影響「手指那一點真的畫著誰」。`boxOf(id).drawn` 是沒補過、照畫出來大小的框（`layout()` 兩個都量）。
- **拖著的擺設畫在最上面**：浮起來（`liftItem`）的那一件另外畫一份（`world3d` 的 `dragSlots`，mesh 叫 `dragItem0`／`dragItem1`），帳篷、樹、隊員都擋不住它；`items3d` 裡原本那一份用 `setVisible(id, false)` 藏起來，落到底才放回去。最多同時兩件（兩根手指），第三件以後照原本的畫法（同一幀一起浮起三件時，畫在最上面的是最後浮起的那兩件）。`world.dragging` 是現在浮著的 id；`world.cancelDrag()` 把浮著的全部放下、收掉格線（切模式、離開畫面時叫，不會把擺設搬回原本那一格，那是畫面的事）。
- **近中遠一律叫 `world.setCam`**（`rig.setCam` 被換成它）：平常模式慢慢換過去；佈置模式（含正在滑過去）裡叫，佈置的鏡頭不動，回平常時才用新選的。`world.camName` 是現在選的那一組（佈置中是回去要用的；被調整面板改過、對不上就是 `null`）。
- **泡泡跟著隊員頭頂**（`campscreen3d.js` 的 `placeBubble`；`camppanels` 的泡泡原本固定在上面中間）：平常每幀照隊員頭頂挪位置，候選三個——頭上（優先）、左上、右上。頭上那個蓋到出現著的固定物（帳篷、告示板…）的螢幕框超過 `BUBBLE_COVER`（三成）時，改挑三個裡蓋得最少的。換位置有遲滯，免得走過一排東西時左右閃：新位置要比現在的少蓋 `BUBBLE_HYST`（0.1）以上才換，而且換過之後至少停 `BUBBLE_DWELL`（0.8 秒）才能再換；新的一句剛冒出來不看這兩個，直接挑最好的。位置夾在畫面裡、右上的鈕下面（`BUBBLE_TOP`）、字牌上面（`BUBBLE_LOW`）。佈置時鏡頭不跟著隊員，泡泡放回上面中間。除錯 `game.bubbleAt`。
- **從背包拿出來**（`takeOut`）：3D 比 2D 多挑兩條——不放在隊員腳下那一格（放了會變成隊員站在擋路的格子裡）、不放在會把路堵住的格（跟拖過去放的「放在那裡會把路擋住」同一條）。2D 兩條都沒有，從背包一直拿東西出來有機會把路堵死，那是 2D 留著的毛病。
- **拖擺設到「背包」鈕上時，鏡頭不往背包那一邊捲**（背包在畫面頂端，頂端那一邊的捲動被壓掉）。這一條 2D 也是這樣（`camp2d.js` 的 `!over`），3D 照抄，不是差異。
- **擺設**是表情符號畫成一張圖集，每一件是立在地上的小看板（往後仰一點），全部一個 `InstancedMesh`，加影子總共 2 次 draw call；盆栽那一階和訪客放在另一份 `items3d`（所以佈置時擺設搖、它們不搖）。
- **隊員**是 `hero3d.js` 用基本形狀組的：每一節（會一起動的那一塊）所有顏色的形狀合併成一個 mesh、用頂點顏色上色。動作有 cheer、wave、nod、think、sad、surprised、dance、spin。**不是**更衣室那種手繪插畫——兩邊現在長得不一樣（規格第 5 節，第一版只有營地用 3D 隊員）。
- **佈置模式**鏡頭滑到比較俯視、比較不彎的角度（0.4 秒），格子比較方正好瞄；按「完成」滑回來。拖空地是「抓著地面拖」；手指靠近畫面邊緣鏡頭自己捲。
- **被擋住時**：隊員走到帳篷、告示板、石頭迷宮這些固定物後面、在畫面上被它蓋住，那一樣就變半透明；樹也一樣，看的是樹冠和樹幹在畫面上有沒有蓋住隊員（蓋住最多的先挑），同時變半透明的樹最多 5 棵（`world3d.js` 的 `TREE_SLOTS`）。帳篷的旗桿和旗子很細，蓋住隊員的比例到不了門檻、卻會穿過臉，所以另外看：它們（`props3d.js` 標了 `userData.thin`）在畫面上的形狀碰到隊員頭的輪廓（頭那一節每個零件的外接球投影成的圓，外面再留 0.02 格；走路時頭往前多算 0.08 秒的路，才來得及先淡）、而且在頭前面時，馬上只有那兩片變淡（0.3），帳篷本身不動；要離開頭的輪廓 0.5 格以外連續 0.5 秒、而且離上次換至少 0.4 秒才放回去（`world3d.js` 的 `THIN_*`；`world.faded.thin`、`world.fadeInfo.thin`）。灌木和石頭不會（見最下面「已知還沒處理的」）。

### 除錯（3D 多的）

`__g34.screens.camp.game`（名字跟 2D 一樣）多了：`renderer`（`'3d'` 或 `'2d'`）、`fallback`（退回 2D 的原因，沒退回是 `null`）、`view3d`（`world.info`：`calls`、`triangles`、`textures`、`dpr`、`w`、`h`、`lost`、`webgl2`、`items`、`heroMeshes`、`mode`）、`world`（整個 world3d）、`pick(x, y)`、`cellAt(x, y)`（都吃 Pixi global）；`center(id)` 回那樣東西在螢幕上的中心，給測試發手指事件用；`ground` 在 3D 回 `null`。`camera` 是 `{ x, y, mode, view }`（鏡頭看的格子）。另外多了：`minItemBox`（最近一次交給 `world.setMinItemBox` 的像素，0＝還沒給過）、`bubbleAt`（泡泡現在放哪：`spot`＝head／left／right／top、`u`、`v`、蓋到固定物的比例 `cover`、這一句裡換過幾次位置 `switches`）、`lost`（3D context 被收走：`lost`、連續幾秒 `seconds`、重新整理的鈕有沒有出來 `button`、出來過幾次 `shown`、鈕的中心 `center`）、`reloadNow()`（那顆鈕按下去叫的，測試可以換掉，不然真的重新整理）。
`layout().problems` 跟 2D 查的（擺設在不能擺的格子、兩件在同一格、走不到固定物、隊員站在擋路的格子裡）一樣，另外 3D 多查五件：清單上有、3D 裡沒有的擺設；平常鏡頭下隊員身邊 3 格內的擺設，螢幕上點得到的框（補過的那個）最短邊不到 80；同一批擺設畫出來的框最短邊不到 60；draw call 超過 120；WebGL context 被收走。2D 查的「擺設點擊框的常數小於 110」3D 沒有（改成上面量到的實際大小）。
**小東西（S4）**：`world.ambient.info`＝`{ calls: 6, counts, sparks, smoke, leaves, ripples, birds, triangles, butterflies: [{x,y,z}] }`；`world.ambient.positions('butterfly'|'spark'|'smoke'|'leaf'|'ripple'|'bird')` 是這一幀畫出來的每個的世界座標，可以丟給 `world.screenOfPoint(x, z, y)` 確認真的在畫面裡；`burst('fire')` 多噴火星、`burst('birds')` 馬上放一對小鳥、`debugPlace(i, x, z)` 把第 i 隻蝴蝶直接放到某處（檢查用）；`frameInfo.steps.ambient` 是它每幀的毫秒（約 0.01）。**three 不畫「數量是 0」的 InstancedMesh**，所以小鳥不在的時候實際只多 5 個 draw call，全都有東西才是 6；煙和波紋的材質是透明的，一定要 `FrontSide`（three 會把「透明＋雙面」拆成兩次畫，等於多 2 個 draw call）。
`world` 的除錯用成員：`world.rig`（可以調鏡頭：`tune`、`setCam('near'|'mid'|'far')`）、`world.parts`（裡面的零件 `items`、`deco`、`props`、`places`、`marks`、`hero`、`bottle`、`ground`，只看不要拿來改）、`world.pickInfo`、`world.dragging`、`world.sizeOf(id)`（那一樣在世界裡的大小，格子單位，畫面拿來算腳下亮圈多大）、`world.faded`（現在每一樣擋住隊員時的透明度）、`world.fadeInfo`／`world.resetFadeInfo()`（固定物的遮擋量到蓋住幾成、算了幾次、花多久）。網址加 `?dpr=2`：像素比固定用 2（不加是 `min(裝置比, 1.5)`）。
**量測（S0，2026-12-26）**：`world.frameInfo`＝`{ frames, avgMs, maxMs, steps: { sync, camera, hero, items, marks, fixed, fades, trees, drag: 每段平均毫秒 }, renderMs }`，最近 120 幀、`avgMs`／`maxMs` 是不含畫圖的整幀 JS，`renderMs` 是 `renderer.render` 自己（headless 用 swiftshader，沒有參考價值）；環形陣列開機就配好，每幀不配置物件。`view3d.calls`／`triangles` 是最近一次畫圖的 draw call 和三角形數。
**shader 錯誤**：three 預設只 `console.error`，headless 看不到；`stage3d.js` 掛了 `renderer.debug.onShaderError`，編不過會報進 `__g34.errors`（「shader 編不過｜program：…｜vertex：…｜fragment：…」，各取前 300 字）。掛了之後 three 自己不再印，所以一定要走 `report`。`stage.onShaderError(fn)` 給別的零件掛退回用（`fn(info)`，`info` 有 `program`、`vertex`、`fragment` 的 log 和 `fragmentSource`、`vertexSource`；回傳取消用的函式）。**網址加 `?webgl1`**：stage 自己建 `getContext('webgl')` 交給 three，強制 WebGL 1（`view3d.webgl2 === false`）；建不起來就丟錯、一樣退回 2D。不帶 `?webgl1` 時跟以前一模一樣。
**隊員的卡通明暗、臉、動作（S1，2026-12-26）**：隊員的材質是 Lambert 打了補丁（`bend.js` 的 `toonPatch`：只換 `lights_lambert_pars_fragment` 裡直射光那兩行，切成亮、暗兩階、暗面偏淡紫；共用 uniform `TOON = { mix, edge, soft, shade, amt }`）。**網址 `?toon=0`＝隊員照原本的明暗，`?toon=all`＝整個營地的 `kit.lambert` 都換成卡通**，預設只有隊員。對照的兩行在 ShaderChunk 裡找不到就不打、報錯（`onToonProblem` 的每個監聽同一個原因各收一次；還沒人聽時先排著、console.warn 一次，下一個掛上來的一掛上就補收——`?toon=all` 時營地的 `lambert()` 比 world 掛監聽早也會進 `errors`，每建一次營地一筆）；shader 編不過（出錯的原始碼帶 `uToonMix`）world3d 會叫 `hero.setToon(false)` 退回 Lambert 並報錯。改了補丁內容要 `TOON_SRC.version++` 才會重編（`customProgramCacheKey` 帶版本）。`untoon`／再 `toonPatch` 每切一次給材質一個沒用過的 `userData.toonGen`，也進快取鍵：r162 切回用過的鍵時不會重叫 `onBeforeCompile`、uniform 表會是上一種的（卡通 → Lambert → 卡通，第二次的表裡沒有 `uToon*`，畫出來等於 Lambert）。`toon(color, extra)`＝`toonPatch(lambert(color, extra))`。跟 `bend()` 疊在一起時認得具名的 `bendCompile`；材質換別的 `onBeforeCompile` 就不能 `toonPatch`（會報錯）。臉：眉毛四組（`soft`／`up`／`sad`／`focus`，同時只開一個，`hero.setFace(eyes, mouth, brows)`；**戴帽子時大多被帽簷蓋住**：羽毛帽、探險帽從任何角度都看不到，登山頭盔、棒球帽在營地鏡頭下幾乎看不到，不戴帽時約 20～34 像素——已知限制，這次不改造型）、睫毛（open、wide 每隻外上角兩根 `CapsuleGeometry(0.005, 0.025, 1, 4)`，合進眼睛的 mesh）、亮點、下面的月牙、腮紅（寬度 ×1.2、顏色混合 0.45 → 0.6，位置沒動）；五種眼睛（open、wide、happy、closed、sad）都掛在 `eyeRig` 下面，待機看旁邊是 `eyeRig.rotation.y`。動作：手擺和頭歪有彈簧（走得夠快時照原本的擺、慢下來才換彈簧）、落地壓扁（`debug.st.counts.lands`）、走路每一步伸縮（著地 +0.025、最高點 −0.015，`locomotion` 的 `p.bounce` 不經過 `st.sq` 的低通）、急轉往內傾（`hero.update` 的 `state.turn`，world3d 的 `updateHero` 傳）。除錯：`game.hero.avatar.debug.toon`、`.mats`、`.faceMeshes.brows`、`.nodes.eyeRig`、`.st.spring`；試看頁 `proto3d/hero.html` 有「明暗：卡通／原本」「交界 ±」「暗面 ±」「急轉」。

**舉在頭上搬（S2，2026-12-27）**：佈置模式拖一件擺設時，隊員用較快的 `CARRY_SPEED`（5.4 格／秒，平常 3.6）跑到手指那一格旁邊（兩手**不是一開始就舉**，擺設真的頂到頭上才舉，見下面）（`standFor`：四個鄰格裡路最短的；手指換了格、隔 0.2 秒遊戲時間才重算），離那一件 `CARRY_GRAB`（1.6 格）以內就把拖著的那一份畫在她頭頂上（縮 0.8 倍、頭頂上方 0.08），離開 `CARRY_LET`（2.2 格，遲滯）以外才回到手指那一格。**手只在擺設真的頂在頭上時才舉**（`world3d` 的 `carry.hands` 跟著 `want`，同一組遲滯）：擺設掉回手指那一格（手指拖得比她跑得快、或走不到）時手跟著放下，追上了再舉起來，不抖動；放手照原本的規矩落格（放下＝`putdown` 動作 0.45 秒、頭上那份拋一小段弧回格子；放不下＝飛回原位、她停下來 `think`；拖進背包＝收起來），她如果踩在擺設原本的格子上就走開。**只改「畫在哪」**：點擊的框、`matrixOf`、`cellOf`、存檔都還是手指那一格。**走不到只在真的沒路時**（`standFor` 回 null）：她不動、手放下，擺設照樣跟著手指、放得下；用擺設把她圍起來**不算**走不到（她會穿過擺設走過去）。手指拖得比她跑得快時擺設會回到手指那裡、頭上空掉，等她追上才又頂上去。頭上那一份在佈置的俯視鏡頭下比她整個人還寬；戴羽毛帽走路時頭上那份離帽子的間距幾乎貼著（`CARRY_ABOVE` 0.08）。拖到一半按「完成」、視窗失焦或切到別的分頁（`visibilitychange` 變 hidden；安靜地放回原位、不出聲不跳字）、離開營地（照原本的規矩落在手指那一格），手都會放下、頭上不會留東西。`hero3d`：`setCarry(on, snap)`（`st.carry` 每秒 10 追 0／1；姿勢 `CARRY_POSE` 混在走路之後、動作之前，頂著的時候不起小動作、手的彈簧不接手；開始舉時正在做的動作收掉，不然揮手之類的會蓋過舉著的姿勢）、新動作 `putdown`（`HERO_ACTIONS` 多一個）；`world3d`：`world.carry(id|null, { snap })`、`world.carryInfo`＝`{ id, k, want, held, hands }`（k＝0 手指那格～1 頭上；`hands`＝手現在是不是舉著；放手後 `id` 馬上是 null，`held` 等 k 歸零才清）、`world.carryHeight`（除錯：頭上那份最低點和她含帽子最高點的 y）；`items3d`（只加不改）：`haloAt(id, m)`，亮著的燈頂在頭上時光暈跟過去。不多 draw call（頭上那份就是原本拖起來的那一份）。除錯：`game.carry`（`carryInfo` 加 `speed`、`goals` 算過幾次站位）、`game.drag.goal`、`game.hero.to`、`game.noReach = true`（假裝走不到）、`game.simulate(秒, each)`（固定 dt 推畫面、不畫圖）、`game.placeHero(x, y)`、`game.bagCenter`；試看頁 `proto3d/hero.html` 有「舉起來」「放下」（頭上頂一個小箱子）。數字都是 `world3d.js`、`campscreen3d.js` 最上面的常數，起始值。

### 怎麼檢查

- `node tools/g34-camp-check.mjs`：在背景用看不到視窗的瀏覽器自動走一遍營地，每一步之後看 `__g34.errors` 和 `game.layout().problems`，最後印「都過了。」（結束碼 0；有一項不過就列出來、結束碼 1）。自己開本機伺服器和用完就丟的 Chrome／Edge，走完只關自己開的；要 Node 22 以上。手指是真的滑鼠事件（Pixi 收得到），座標用 `game.center`。
- 選項：`--port N`（用已經開著的伺服器）、`--size 1024x768`（螢幕大小，預設 1600x900）、`--only 3d,2d,nogl,gl1,noambient,nomodel` 或 `--only boot,fixed,panels,decorate,fingers,carry,nav,models,full`（只走這幾段；開機和放進存檔那兩步一定走）、`--shots 資料夾`（每一步存截圖）、`--verbose`、`--inject renderer|errors|panel|shader`（自我測試：故意搞壞一處，看這支會不會紅；`shader` 是塞一個寫錯的 shader 材質進 3D 場景，要被 `__g34.errors` 抓到）。
- **四輪**：`3d`（`?debug`）**先確認營地真的是 3D**（`renderer === '3d'`、沒有 fallback、畫布顯示、Pixi 背景 alpha 是 0、draw call 在 1～120），不是就整輪算失敗——退回 2D 不能算過；然後走固定物、面板、佈置、真的手指（點地面、搖桿、拖擺設、每件擺設 `pick` 拿回同一件）、去出發頁和圖鑑再回來、擺滿 80 件。`2d`（`?debug&camp2d`）：renderer 要是 2d、沒有 3D 畫布，走兩邊共有的那些步驟。`nogl`（`?debug&nogl`）：要退回 2D、`fallback` 有寫原因、errors 空、告示板走得到。`gl1`（`?debug&webgl1`）：強制 WebGL 1，`renderer` 要是 3d、`view3d.webgl2` 要是 false、errors 空，走跟 3d 那一輪一樣的步驟。每一輪最後印「畫了多少」（draw call 最大值、三角形最大值、擺滿 80 件時的 `frameInfo.avgMs`），`full` 那一步另外印每一段的平均；三角形超過 10 萬、avgMs 超過 4 毫秒只標警告、不算失敗。（**註**：avgMs 這類每幀毫秒是電腦不忙時在無頭瀏覽器量的；電腦忙的時候量到過 1.3～2.6，沒有參考價值，只看趨勢別當門檻。）
- **第五輪 `noambient`**（`?debug&noambient`）：`world.ambient` 要是 null、draw call 跟「3d 那一輪把小東西藏起來」時差不多。`3d` 和 `gl1` 兩輪各有一段 `ambient`：6 個 mesh、蝴蝶 0 號 2 秒內有動、蝴蝶被放到帳篷、營火、告示板旁邊和固定物邊界帶（離固定物 0.35～0.449）的各種位置，隊員從隨機角度貼臉 200 次，每次 1 秒後都往外多飛 0.9 格以上、路上不貼進固定物 0.15 以內（對照隊員在遠處時只是慢慢飄）、六種都真的畫出像素（畫一次、藏起那一種再畫一次、比像素差；鏡頭移到營火、花、海邊各看幾秒）、點營火走到之後火星真的變多、落葉在營地中央和角落都畫得出來、躺的地方都是院子裡的草地、蝴蝶 5 分鐘不進不能走的格子、波紋整圈在水格上、小鳥不壓按鈕列和提示面板、連推 60 秒（3600 幀）沒有 NaN、數量不超過上限、火星和煙離營火中心最遠不超過 0.8 格、`ambient.update` 每幀毫秒的中位數 ≤ 0.5（直接量那個函式 15 批、取中位數，一次尖峰不會紅；`steps.ambient` 是最近 120 幀的平均，只印不判）。**檢查不看牆上時鐘**：每件 `tryAct` 用 `actSim`（自己用固定 1/60 秒推進世界，量遊戲時間，2.5 秒內要結束）；開機等待改成網路還有動靜就繼續等（連續 30 秒沒動靜或總共 3 分鐘才算沒好）。
- **舉在頭上搬（S2）**：`3d`、`gl1` 兩輪各有一段 `carry`（真的滑鼠事件按住拖；量「幾秒內」時把 Pixi 的時鐘停掉、只用 `game.simulate` 推）：拖到離隊員約 4 格的那一格（0.8 秒上下頂上；起點＝手指那一格中心到她腳下的距離，獨立量到 4.28 格 0.63 秒、8.5 格 1.5～1.9 秒）→兩秒內走近、頂到頭上（k > 0.9、`st.carry` > 0.9、`armL.up` > 2.0，站定之後手往前的角度不擺）、放手落在那一格、`carry.id` 馬上 null、0.5 秒內 k < 0.05、本體不再藏、`putdown` 播了、2 秒後手放下；壓在別的擺設上→回原位、`think`；拖進背包→收起來、頭上清掉；拖到一半按完成／`blur`／切到別的分頁（`visibilitychange`）／去 hub 再回來→沒有東西浮著、手放下、速度換回來；`noReach`→她不動、k 一直是 0、手一直放下（`st.carry` ≤ 0.1）、擺設跟著手指兩格、放得下。**S2 修正後多的五步**：①手指一下甩到離她 4 格以上→手放下（want 掉到 0 之後 0.3 秒起 `st.carry` < 0.1）、追上才舉起，一次放下一次舉起、手和 `want` 沒有一幀不一致；②抓／放的門檻遲滯：隊員站著不動，手指在離她 1.0 格和 2.0 格（在 1.6 和 2.2 之間）來回拖，`want` 翻轉 0 次；③頭上那份最低點高於她含帽子的最高點（`world.carryHeight`）、亮著的燈（`make-13`、`glyph-16`；這一步等 acts 把 15 件放到地上之後才走）光暈在她頭上（水平 0.45 格以內）；④放手後她站在那一格（放得下）或站在擺設原位（放不下、飛回原位）→ 2.5 秒內讓開、`layout().problems` 沒有「隊員站在擋路的格子裡」；⑤上面的 `blur` 那一步多一個切到別的分頁。**兩個時好時壞的步驟改成穩定的量法**：「亮一盞燈 draw call 多 1」改在同一個工作裡把小東西（`ambient.group`）藏起來畫一幀再數（`callsStable`），不受小鳥、蝴蝶、漣漪剛好出現或消失影響；「走路時氣球上下飄」改用 `game.simulate` 的模擬時間量 2.6 秒（`bobRange`），不再靠牆上時鐘的 40 毫秒取樣。帶 `--shots` 時多一步截圖（頂著走、放下、紅格想一下、走不到）。`--only` 段名多了 `carry`。
- **立體擺設（S3b）**：`3d`、`gl1` 兩輪各有一段 `models`（量時間一律 `game.simulate`／`actSim`）：放進存檔、五件從背包拿出來、排成一排（同一列隔一格，鏡頭看過去不互相擋），每件在 `world.models.ids`、`hidden` 是 false 但看板縮成 0、模型站在地上（最低點離地 < 0.02）、在那一格中間、三角形 ≤ 800；隊員站旁邊時 `screenOf` → `pick` 拿回同一件、畫出來的框面積不小於同位置看板的 75%、點擊的框補到 `minItemBox`、`layout()` 沒問題；真的手指點五件→泡泡是那一件的名字、燈籠亮暗有換、氣球升起；燈籠暗了不發光、顏色乘 `LIGHT_DIM`、像素真的變暗、亮著有光暈、idle 時吊點那一層在晃而木架不轉；氣球升起只有氣球往上（繩子伸長、木樁不動）、做完回原位；佈置時五件會搖、拖到離隊員遠的格子（擺設跟著手指）時畫在最上面、`dragItem0／1` 都不可見、看板沒冒出來、放手落在那一格；頂在頭上時整個模型在頭頂上面、在她正上方、縮成 0.8 倍、不佔 drag slot，放下 3 秒後站回地上；收進背包模型跟著收、拿出來是新的一件。擺滿那一步多一步「80 件裡有五件立體的、三盞燈亮著」，印 draw call、三角形、`models` 那一段的毫秒。`gl1all` 多一步：立體擺設的材質也是卡通的。**第六輪 `nomodel`**（`?debug&nomodel`）：`world.models` 是 null、五件看板畫著、點得到。`--only` 輪名多 `nomodel`、段名多 `models`。
- **隊員（S1）**：`3d`、`gl1` 兩輪各有一段 `hero`：卡通打上了、眉毛四種只開一種、sad／think／surprised／眨眼（closed）／歡呼（happy）的眉毛（closed、happy 都只開 soft，happy 的 soft 高 0.01）、眉毛 +1 mesh、look 時 eyeRig 有轉、cheer 落地、squash 在 [−0.02, 0.07]、卡通真的在畫（renderer 給兩個材質的 uniform 表裡有 5 個 `uToon*`、`TOON.mix` 1→0 像素真的變；`setToon(false)`→`setToon(true)` 之後再量一次）、cheer 落地那幾幀 squash 真的多壓 ≥ 0.02、穩定走路的 squash 擺幅（約 −0.015～+0.025）、停下來不跳、squash 在 [−0.02, 0.07]、左右急轉各一次往內側傾 `|lean.z| ≤ 0.08` 而且對稱、停步多擺一下、沒有 NaN、衣櫃 36 樣一樣一樣換、兩個自我測試（對照字串改掉 → 報一筆、退回；補丁裡多一個錯字 → shader 錯誤、自動退回、營地照樣畫；改回來之後都要 uniform 在、mix 有效）。另外三小輪：`toon0`（`?debug&toon=0`）、`gl1all`（`?debug&webgl1&toon=all`：場景裡的卡通材質不只隊員、hero 段、擺滿 80 件）、`toonbad`（`?debug&toon=all`＋用 Fetch 換掉的 bend.js（對照字串改壞）：開機「找不到」剛好進 `errors` 一筆、再建兩次 world 每次一筆）。`--only` 的輪名多了 `toon0`、`gl1all`、`toonbad`，段名多了 `hero`。
- **已知限制（獨立檢查找到、這次沒改，2026-12-26）**：
  - 落葉：只挑鏡頭看的點附近、院子裡的草地，所以隊員走到海邊（鏡頭 z 約 15 以上）沒有落葉；落葉和蝴蝶會出現在擺設上方（擺設不算障礙），比例跟擺設數量有關：地上 9 件時落葉約 4～5%、蝴蝶約 3～4%，擺滿 80 件時兩者都約 16～17%；落葉的落點會避開樹和固定物。
  - 小鳥：平常鏡頭跟著隊員時，泡泡蓋住小鳥、小鳥從隊員前面飛過都不會發生（隊員在畫面約 58% 高、小鳥在 63.5～69.6%）；只有隊員不在平常的畫面位置時才可能。
  - 隊員：`setToon` 每切換一次會多留兩支 shader 程式到材質被丟掉為止（正式使用只有出錯時切一次）；檢查裡轉身的「左右對稱」只驗得到上限對稱、驗不到係數；`?toon=all` 下「先排著等監聽」那條路實際上靠隊員那一筆回報。
  - 擺設互動：擺得很密時，會自己晃的擺設偶爾會讓點擊選到隔壁那件。
- 純函式（走路、點地面的數學）在 `node web/src/modules/grade34/test/logic-test.mjs` 最後的「營地 3D 的數學」那一段。
- 它看不到好不好看、運鏡順不順、拖起來的手感，也不是 iPad。

### 要記得的事（改這一塊之前）

- **Pixi 要用 `backgroundAlpha: 0` 建，建好馬上調回 1**（`boot.js`）：Pixi 8 只在建立的那一刻看 alpha 決定 context 要不要帶透明，之後才改就透不過去。`boot.js` 也要給 `nav.pixi`（3D 舞台要用）和 `window.__g34.report`。
- **進 3D 時 Pixi 的背景色要先設黑、再把 alpha 設 0**（`stage3d.js` 的 `attach`）：Pixi 清畫面是沒預乘的 (顏色, alpha 0)，瀏覽器合成時會把顏色加在底下的 3D 上，整個變亮。順序也不能反——設顏色的 setter 會把 alpha 重設成 1。離開時（`detach`）顏色和 alpha 都還原。
- **所有 3D 物件都要 `frustumCulled = false`**：彎過之後的位置跟原本的不一樣，不能照原本的位置判斷看不看得到。新加的 mesh 也要設（`ground3d`、`props3d`、`items3d`、`marks3d`、`hero3d`、`world3d` 都有）。地圖變大就要重新想這件事。
- **所有材質都要走 `bend.js`**（`kit.lambert`／`kit.basic`，不要自己 `new` 材質），不然那一樣不會跟著彎、會浮在半空。`clone()` 材質不會帶 `onBeforeCompile`，要自己接回去（遮擋變半透明就是這樣做的）；再接一層 shader 要像 `items3d` 那樣把 `bend` 設的那個包起來，不要蓋掉。
- **舊 iPad（iPadOS 14）只有 WebGL 1**：所以用 r162（最後一版還支援 WebGL 1 的）、只用核心檔；自己插進 shader 的幾行要用 WebGL 1 也有的寫法（`attribute`，不能用 `texture()`、`in`／`out`）；不是 2 的次方的貼圖不能做 mipmap。這幾支檔的 JS 也要避開那台不能用的新語法（`?.`、`??`、`#私有欄位`、頂層 `await`、`Array.at`、`structuredClone`、`crypto.randomUUID`；清單原本寫在專案根的雲端同步那一條）。**沒在 iPadOS 14 實機試過。**
- **onUpdate 裡丟的錯進不了 `__g34.errors`**（`core/runtime.js` 只 `console.error`）：所以 `world3d.frame` 每一段自己包 try/catch、走 `window.__g34.report`，`stage3d.render` 也是。新加每幀的東西照這個做，不然 headless 會說沒錯誤、畫面其實是黑的。
- **`world3d` 靠 `items3d` 的方法拿擺設現在的矩陣**，不碰它的內部結構：`world3d.js` 的 `itemMatrix(id, out)` 問 `items3d` 的 `matrixOf(id, out)`（照 id 記的，同一格有兩件也不會認錯），算點擊的框、點到哪、拖著的那一份都用它；拖著時藏原本那份用 `setVisible`。`items3d` 改矩陣怎麼記要跟著看 `matrixOf`／`setVisible`。表情符號怎麼畫在一格裡還是有兩份（`items3d`、`world3d`），要一起改。
- **2D 和 3D 只能建一個**：兩邊都會在 `window` 掛鍵盤監聽，一起建會打架。選擇器是先試建 3D、丟錯才建 2D，所以 `campscreen3d` 在掛任何監聽、建任何 Pixi 節點之前先建 world。`camp.js` 是靜態 import 兩支，所以 `?camp2d` 時 three 的檔照樣會載進來，只是不建。
- **一次只會有一個舞台**：`detach()` 會把 Pixi 背景調回不透明，兩個同時存在的話一個收起來會蓋住另一個。
- **手指的座標一律走 `stage.viewOf`／`globalOf`**，不要直接拿 `e.global` 去對 3D 畫布——直拿平板時差 90 度，而且只能在有觸控的裝置上驗。
- **WebGL context 被系統收走**：`stage.lost` 是 true 時不畫（`stage3d.js` 的 `render` 直接 return），整塊 3D 畫布被瀏覽器清掉，畫面上只剩底色和 Pixi 這邊的 HUD、面板。收走超過 `LOST_WAIT`（3 秒）還沒回來，畫面中間出一顆大的「↻」圓鈕，按了就 `location.reload()`（不自動重新整理，小孩玩到一半會嚇到）；context 回來鈕就收掉。回來時 three 會從 CPU 那一份重新上傳貼圖，所以地面和圖集的 canvas 不能在上傳之後丟掉。
- **three 的檔載不到不會退回 2D**：`camp.js`、`campscreen3d.js`、`world3d.js`、`stage3d.js`、`bend.js` 對 three 都是靜態 import（`create` 要同步回畫面，沒辦法改成載到才 import），所以選擇器的退回只接得住「載到了、建的時候丟錯」。要改成載不到也能退回，得把 3D 那一串改成動態 import，`create` 就不能同步回畫面了，那是要先想過的改動。
- **離開營地時 3D 的東西留著不放**（只是 `display: none`、不畫），回來比較快；`stage.release()` 做好了但沒有人叫。舊 iPad 記憶體不夠再改。
- 擺設的 id 不能用 `#` 開頭（`#plant`、`#visitor` 保留給盆栽和訪客）。

### 沒驗過的

任何實機（iPad Safari、手機）；真的觸控（只用模擬的滑鼠事件驗過，沒有真的手指，也沒有兩根手指一起拖）；iPad 上的效能（開發時在電腦的無頭瀏覽器量過，場景大約 8.9 萬個三角形，沒在實機量過；兩個 WebGL context 的記憶體也沒量）；直拿平板時 3D 跟 HUD 對不對得上、直拿時的點和拖；好不好看、運鏡順不順、佈置時拖起來的手感、隊員的樣子跟更衣室的手繪插畫差多少。`g34-camp-check` 只能證明沒有錯誤、規則走得通。

### 已知還沒處理的

驗收時看到、還沒修的：

- 灌木和石頭擋住隊員時不會變半透明（只有帳篷、告示板、石頭迷宮和樹會）。
- 3D 隊員穿短褲配短上衣走路時，上衣前面會冒出一小條褲子的顏色。
- 泡泡在帳篷前面還是會蓋住帳篷的上半部（頭上、左上、右上三個位置都蓋到時，只是挑蓋得最少的）。
- 2D 營地從背包一直拿東西出來會把路堵死（3D 不會，見上面「從背包拿出來」）。
- 拖擺設到畫面上半部時，浮起來的那一件是畫在 3D 那一層的最上面，但 HUD 在它上面，所以可能躲在右上那幾顆鈕後面。

## 這個模組自己的規矩

- **試錯不扣東西**：復原、重來、再出發都不扣星；撞牆、拼錯沒有紅叉和錯誤音，只講一句為什麼。
- **星星不看速度**，沒有計時。只看提示次數／拼錯次數／指令精不精簡。
- **只鎖到前一關**：前一關過了（一顆星也算）下一關就開。
- **提示分兩層**（數字火山）：第一次只說看哪兩個數，再按才說怎麼算。
- **題目自己出、對著課綱的單元**，不抄任何課本的題目和課文（課本有版權）。每一關帶 `grade`、`topic`。研究在 `docs/research/2026-12-23-台灣國小教材來源.md`。
- 三年級的關卡沒有括號（靠「先算哪兩個」），乘除都在九九範圍裡。

## 結構和跟 core 的關係

```
index.js        MODULE = { id, title, start, screens }   ← core 之後接這個
boot.js         暫時的入口（照 src/main.js 的開機做的最小版）
theme.js        顏色和共用積木（按鈕、標題列、提示字、過關面板、星星）
save.js         進度（prefs 的 babyapp.g34.progress）
games.js        八個遊戲的登錄（名字、顏色、關卡表）
screens/        camp（營地＝首頁；選擇器，實際的是 campscreen3d／camp2d，面板在 camppanels）、hub（「出發」：每個遊戲一張卡）、map（關卡地圖）、book（圖鑑）、build（自己出一關迷宮）、dressup、words、sync
games/          八個遊戲的畫面＋各自不碰畫面的規則檔
camp3d/         營地的 3D 版（Three.js；見「營地 3D」）
proto3d/        3D 各零件的試看頁
finds.js finddata.js story.js letters.js today.js daily.js campmap.js campgrid.js campmodel.js   營地那一邊的內容和規則（見「營地」那一節）
test/           Node 測試
```

- **只 import core**（營地 3D 另外用 `web/vendor/three.module.min.js`，r162，MIT，授權檔在旁邊；678 KB）：`ui`、`runtime`、`audio`、`assets`、`settings`（`prefs`）、`store`（只有 boot）。沒有碰 `screens/`、沒有改 core 任何一行。
- 畫面的樣子：`create(parent, nav)` 回一個 `ui.screen`，上面有 `open(arg)`；換畫面叫 `nav.show(名字, 參數)`。跟幼兒那邊的 `create(parent, app)`／`app.show` 幾乎一樣，接的時候 `nav` 換成 core 給的東西就好。
- 小熊現在用現成的整張圖（`mascot_happy`）；迷宮裡的小熊是程式畫的一顆頭。等 core 整理好會動的小熊再換。
- 每個遊戲畫面有除錯物件 `screen.game`（`__g34.screens.make.game` 等）：`state`、走跟手指一樣的路的函式（`tapTile`／`tapOp`／`autoSolve`、`tapPart`／`autoPick`、`add`／`tapSlot`／`setLoop`／`go`）。

## 加東西

- 加一關：改 `makelogic.js` 的 `MAKE_LEVELS`／`glyphdata.js` 的 `GLYPH_LEVELS`／`routelogic.js` 的 `ROUTE_LEVELS`／`measurelogic.js` 的 `MEASURE_LEVELS`（一關是一個出題函式），跑測試（排路線的 `par` 要等於窮舉出來的最少塊數，測試會對）。
- 加一個遊戲：`games.js` 加一筆、`games/` 加畫面、`index.js` 的 `screens` 加一行。

## 還沒做、等決定的

- **字表沒有對過官方的年級字表**：文字森林的字是我照「三、四年級大概學過」挑的，題目的詞和意思也是我寫的，要大人看過一遍。
- **部件字元在 iPad 上畫不畫得出來沒試過**（亻氵扌艹忄飠彳這幾個；電腦的瀏覽器看得到）。畫不出來的話要換成圖。
- 「這週的生字」的輸入框沒有在 iPad 上試過（注音輸入、鍵盤彈出來會不會擋住按鈕）；沒有擋小孩自己進去改。
- 沒有聲音的題目朗讀、沒有新音效（都是現成的六個木頭聲）。
- 沒有在任何實機上看過；直拿、手機大小沒調過。
- 課綱條目的編碼是二手整理來的，沒有對過官方 PDF 原文，所以程式裡只寫單元名稱、沒寫條目編碼。

## 進度存在哪、怎麼同步（2026-12-24）

- 這台的進度以 localStorage 為準（`save.js`，鑰匙 `babyapp.g34.progress`、造型 `babyapp.g34.avatar`）。
- 另外抄一份到檔案櫃的 `g34/progress.json`，給雲端同步帶走（`core/sync.js` 的 `FOLDERS` 多了 `g34/`——這是這個模組唯一動到 core 的地方，使用者同意的）。家庭代碼跟 2～4 歲那邊是同一套，綁同一個儲存桶的話可以用同一組。
- 別台的檔進來是**合併**不是蓋掉（`savemerge.js`：每一關星星取多的、次數取多的、造型用比較晚改的），合完跟檔不一樣再寫回去。所以兩台各玩各的不會互蓋，誰先同步結果都一樣。
- 首頁下面的「同步」進 `screens/sync.js`（給大人）：開啟同步、輸入代碼、現在同步、看代碼、關掉；還有匯出／匯入（一段 `G34:` 開頭的文字，匯入也是合併）。
- 打包會帶 `_worker.js` 和 `_routes.json`。**線上那個專案要在 Cloudflare 後台綁 R2 儲存桶（名稱 `SYNC_BUCKET`）同步才會動**；沒綁的話同步頁會說連不上伺服器，其他照常，匯出匯入也能用。
- 本機試：`python tools/web-serve.py 8142`（不要加 `--no-sync`），兩台裝置＝同一個瀏覽器開 `localhost:8142` 和 `127.0.0.1:8142`。除錯 `__g34.Sync`、`__g34.Store`、`__g34.Save.bundle()`、`__g34.screens.sync.game`。
- 沒記的：一關玩到一半的狀態、答錯了哪些題、錄音。
