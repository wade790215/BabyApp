# 剪紙風場景的畫圖工具（互動情境用）

「上幼稚園」這類互動情境的每一個地點，是一張鋪滿畫面的剪紙場景。這裡的程式在瀏覽器裡把場景畫出來、
拆成一片一片、存成檔，App 再照位置表擺回去。**這些程式不會進網站**，網站只吃它產生的圖和位置表。

```
python tools/paper-scenes.py kindergarten                    # 重畫這個情境的每一個地點
python tools/paper-scenes.py kindergarten gate class         # 只畫這幾個
python tools/web-manifest.py                                 # 畫完一定要跑，重寫素材清單
```

它會在背景用看不到視窗的瀏覽器畫（自己找 Chrome，沒有就 Edge；`tools/quiet_browser.py`，畫完會把自己開的那個行程關掉，不會在你的瀏覽器跳分頁。加 `--show` 才用預設瀏覽器開一個看得到的分頁——那時要 Chrome、Edge 或 Firefox；Safari 存不出 WebP），每個地點自己檢查，
**每個地點都印「都過了」才算好**（沒過的那個地點位置表不會更新，結束碼不是 0）。
用 Claude 的內建瀏覽器畫的話：`python tools/paper-scenes.py --serve` 只開伺服器（`.claude/launch.json` 的
`paper-scenes`），自己開 `http://localhost:8139/shoot.html?routine=kindergarten&places=gate`；
網址加 `&look` 是只看不存（調位置用）。這一頁不靠 `requestAnimationFrame`，分頁在背景也畫得完。

## 一個地點輸出什麼

| 檔 | 內容 |
|---|---|
| `web/assets/routines/routine_{情境}_{地點}_bg.webp` | 背景：地面＋不能點的東西和它們的影子，2048×1152 |
| `…_{東西}.webp` | 每一樣可以點的東西，去背 |
| `…_{東西}_shadow.webp` | 它在地上的影子（一半大；不落地的東西沒有） |
| `…_{東西}_{樣子}.webp` | 同一樣東西的其他樣子（難過的臉、掛著書包、單獨一塊積木…） |
| `web/src/modules/age2-4/routinerig.js` | 位置表（**工具產生的，不要手改**） |
| `Builds/paper-check/{情境}_{地點}.png` | 對照圖：擺回去的樣子＋每一樣點得到的範圍（紅框）＋安全區（藍虛線） |

位置表一筆長這樣（都是 16:9 畫面的比例，0～1）：

```
{ id, art, u, v, w, h, order, shadow: { art, u, v, w, h }, alts: { 樣子: { art, u, v, w, h } } }
```

`u`、`v`＝那張圖**底邊的中點**（`v` 從下往上算）；`w`、`h`＝佔畫面的寬、高；`order` 越大越前面。
地點那一層還有 `bg`（背景的檔名）和 `tilt`（立著的紙卡在畫面上被壓扁成幾倍高＝cos(鏡頭俯角)；
會轉的東西像齒輪，App 要先還原成正的再轉）。

位置不是算投影算出來的：每一樣東西單獨畫在透明的畫布上，有顏色的範圍就是它的框，
所以跟整張場景一定對得上。

## 自動檢查什麼

- 照位置擺回去跟整張場景比，每一樣的範圍裡平均差不能超過 12（被不能點的東西擋到、或它擋到別的就會超過）。
- 圖的最短邊至少 110 個版面單位（App 的畫布是 1600×900 單位；點擊範圍 App 會補到 160）。
- 大人有兩隻：`props.dad()`（上幼稚園只有他）和 `props.mom()`（2026-12-13 加的；去公園、去博物館、玩滑步車兩個都在）。一站已經七八樣東西的時候再塞一隻大人很擠，位置是照檢查的規則（安全區、三個角、重疊 25%）一站一站找出來的，動其中一樣之前先用 `?look&move=` 試。
- 整張圖要在左右 0.15～0.85 之間（4:3 的平板兩邊各裁掉 0.125）。比 16:9 寬的手機不裁上下，App 會在兩邊各接一張鏡像的背景，所以背景貼著左右邊的東西會被照出對稱的另一半。
- 不能進三個角：右上（回家鈕）、右下（下一個）、左下（上一個）。
- 任兩樣的點擊範圍重疊不能超過小的那個的 25%；每一樣的正中間不能被前面的蓋住。

## 檔案

| 檔 | 誰寫的 | 內容 |
|---|---|---|
| `LICENSE-papercraft.txt`、`lib/*.js` | 第三方（papercraft，MIT），**原封不動** | 紙的質感、紙卡、動態、聲音 |
| `harness-2d.js` | 第三方，**我們改過**（見下面） | 鏡頭、地面、紙卡、影子怎麼畫 |
| `props.js` | 自己寫 | 每一樣東西怎麼畫（房子、樹、角色、教室的牆、積木、齒輪…） |
| `bear.js` | 自己寫 | 小熊怎麼畫。**App 的小熊（`python tools/bear-rig.py`）和場景裡的紙小熊共用這一份**，改了兩支工具都要重跑 |
| `props-day.js` | 自己寫 | 上幼稚園第二批的東西（圈圈、平衡木、角錐、沙堡、水桶、鏟子、兔子、羊、雞、吃的、小木屋、小床、立燈、小夜燈、窗簾、點心桌和桌上的東西） |
| `world-school.js`、`world-indoor.js` | 自己寫 | 兩個世界：幼稚園外面、教室裡面（地面怎麼印、固定擺哪些東西） |
| `world-park.js` | 自己寫 | 公園的世界（2026-12-12）：一大片草地、一條彎的步道、池塘 `POND`、野餐墊 `BLANKET`、噴水池的石板地 `PLAZA`，後面是 `backdrop({ near: true })` 和幾棵樹（`omit: ['tree6']` 可以拿掉某一棵）。原本三個地點是同一個世界、三個鏡頭（x ≈ -22／0／22）；2026-12-13 多一站遊戲場在最東邊（x ≈ 66，沙坑 `PIT` 印在地上，遊具——瞭望塔、管狀溜滑梯、山丘和寬滑梯——在 `props-park.js`，大小是 `MOUND`／`TOWER`／`TUBE`）。滑步車的最後一站也用這個世界 |
| `world-street.js` | 自己寫 | 玩滑步車的街道（2026-12-13）：`shots.js` 的 `block` 決定是哪一種街區——`home` 家門口（後面一棟房子）、`walk` 人行道（後面一排矮籬笆和樹）、`cross` 路口（中間一條橫的馬路、斑馬線、停止線）。每個街區是自己的一小塊，不是連在一起的一條街。第四個地點（公園）用 `world-park.js` |
| `props-street.js` | 自己寫 | 滑步車的東西：房子、門（兩個樣子）、放安全帽的凳子（兩個樣子）、停著的滑步車（側面）、蝴蝶、行人的紅綠燈（兩個樣子）、小汽車、公園的長椅（兩個樣子）、水壺。小熊騎在車上、戴安全帽的樣子在 `bear.js`（`drawBikeFront`／`drawBikeHelmet`），顏色共用 `props.js` 的 `BIKE` |
| `world-museum.js` | 自己寫 | 博物館（恐龍館）裡面的世界（2026-12-13）：一片地板、後面一面牆，三個房間共用——`shots.js` 的 `room`（`lobby` 入口／`hall` 恐龍廳／`lab` 發現室）決定地板（這支的 `FLOORS`：顏色、地毯 `rug`、格子地板 `checker`、木地板 `planks`、沙地 `island`、地上的腳印 `prints`、牆在多後面 `wallZ`）和牆上有什麼（`props-museum.js` 的 `wall(room)`，高度是 `WALLS[room].h`）。室內，鏡頭不壓低；入口和恐龍廳是挑高的大廳（2026-12-13 重畫），鏡頭拉遠、對著比較後面的地方，牆才看得到上面的飾帶 |
| `props-museum.js` | 自己寫 | 博物館的東西：售票亭、紀念品攤和小恐龍玩具、海報、腳印地墊；大骨架、吊著的翼龍、展示櫃（兩個樣子）、恐龍蛋（三個樣子）、絨繩；挖化石的沙盤（三個樣子）、拼骨頭的板子（四個樣子）、探險帽架、放大鏡、小隧道；三個房間的牆。骨架沒有底座、翼龍只用一條線吊，都是為了不圍出洞（洞會被填成白紙） |
| `props-park.js` | 自己寫 | 公園的東西：鴨子、飼料杯、烏龜（兩個樣子）、青蛙、荷葉和荷花、魚、風箏（畫在半空）、泡泡水、小狗、噴水池、兩隻小鳥 |
| `outdoor.js` | 自己寫 | 戶外的地點共用的：草地／院子／天空／小山的顏色 `FLAT`、最後面那片天空和小山 `backdrop()`、鏡頭 `OUTDOOR_VIEW`。之後的公園、滑步車也用這一份 |
| `friends.js` | 自己寫 | 兔子、貓、大象老師怎麼畫（2026-12-12）：跟小熊同一套——頭形、身體、手腳、眼睛、腮紅、姿勢都用 `bear.js` 的，每隻只換顏色、耳朵、鼻口、衣服。**不改 `bear.js` 的畫法**（那邊只多了幾個 `export`） |
| `world-town.js`、`props-town.js` | 自己寫 | 首頁的戶外六頁（2026-12-14）：`block` 決定是哪一頁（`front`／`school`／`shops`／`park`／`museum`／`site`）；小店（含水果店）、博物館、公園的入口 |
| `props-shop.js` | 自己寫 | 水果店店裡的東西（2026-12-15）：六格的架子 `fruitStand()`（`standCells` 是六格在圖上的比例：左上、右上、左中、右中、左下、右下）、放籃子的小木台 `basketStep()`。房間借照顧小熊那一套（`world-room.js`），顏色和牆上掛的在 `props-care.js` 的 `ROOMS.fruit`／`DECOR.fruit`——**牆的顏色要跟 `props-town.js` 的 `SHOPS.fruit.wall` 一樣**。`python tools/paper-scenes.py shop fruit`，位置表寫到 `RoutineRig.shop.fruit`（只有背景和 `slots`、`bear`，沒有能點的片；水果和籃子是 App 自己放的） |
| `machines.js` | 自己寫 | 工地三台機械、砂石車、土堆、箱子怎麼畫、怎麼拆成一片一片、關節在哪、能動多少（2026-12-14）。**App 裡的機械（`python tools/machine-rig.py`）和場景裡停著的紙卡機械共用這一份** |
| `machine-rig.html`、`machine-rig.js`、`../machine-rig.py` | 自己寫 | 把 `machines.js` 的每一片畫成圖、量位置、自己檢查、寫 `web/assets/site/mach_*.png` 和 `web/src/modules/age2-4/machinerig.js`（見下面「工地的機械」） |
| `world-site.js`、`props-site.js` | 自己寫 | 工地的世界（泥土地、輪胎痕、後面的天空小山）和東西：停著的三台機械、工務所、圍欄、角錐、土堆、水管、機械站的那條土埂 `groundRow` |
| `shots.js` | 自己寫 | 每個情境的每個地點：哪個世界、鏡頭、哪幾樣可以點 |
| `shoot.html`、`shoot.js` | 自己寫 | 把一個地點畫出來、拆開、檢查、存檔 |
| `../paper-scenes.py` | 自己寫 | 本機的小伺服器：接圖、接位置表、印報告 |

## 加一個地點

1. `shots.js` 在那個情境底下加一筆（照「四個空白＋名字: {」的寫法，工具是照這個找地點的）。
   `things` 的 `id` 就是 `web/src/modules/age2-4/routines.js` 裡的名字。
2. 要新的紙卡就在 `props.js` 加（開頭有三條畫的時候要記得的事）；要新的世界就寫一支 `world-{名字}.js`，
   `export const harness`（顏色、光）、可以有 `export const view`、`export function build(H, shot, put)`。
3. 跑工具，看報告和 `Builds/paper-check/` 的對照圖，調到「都過了」。
4. `routines.js` 加那個地點每樣東西點了怎樣，`tools/prompts.csv` 加台詞。

戶外的世界（`world-school.js`）一個地點可以再給：`omit` 裡寫 `'fence'`（不要大門兩邊那排籬笆：鏡頭在院子裡面的地點）、`'edge'`（不要下面兩個角的大樹）、
`'tree5'`（不要第 5 棵樹，照 `TREES` 從 0 數；樹擋到可以點的東西時用）；`patches: [[中心 x, 中心 z, 寬, 深]]` 是這個地點自己的一塊草地；
東西的 `r` 是它周圍多大不要長草叢小花。任何地點都可以給 `look`（蓋在情境的 `look` 上面；鏡頭特別近的把 `printQ` 調高）。

幾種踩過的畫法：

- **平放在地上的東西**（呼拉圈）：其實是立著的卡，畫成扁的橢圓，擺的時候 `float: true`（沒有影子）；圈圈中間用印的填成地面的顏色（洞會被填成白紙）。
- **放在桌上的東西**（點心）：桌子是背景；桌上每樣東西畫在桌面高度以上（`props-day.js` 的 `TABLE_TOP`），`float: true`，z 比桌子大一點點。
- **掛在窗前的窗簾**：`float: true` 的卡畫在牆上那扇窗的高度，z 在牆前面一點點；拉開／拉上是兩張圖（`alts.on`）。
- **矮的東西要畫大**：可以點的東西最短邊要 110 個版面單位，鏡頭 `across: 21` 時大約是 1.5 寬、1.9 高，所以角錐、沙堆、紅蘿蔔都畫得比實際大。
- 一張卡裡每一塊都要碰到：小夜燈的星星尖角碰不到底座，底座整個被丟掉過（加一根小柱子接起來）。
- 溜滑梯的小屋被柱子、平台、屋頂圍成一個洞，平塗的畫法下是一塊白紙，所以裡面先鋪一塊淡色。

室內的世界要注意：光的 z 要很小（影子橫著倒）。影子是先全部畫在地上、牆再蓋上去的，
往後倒的影子單獨輸出之後會疊在牆上。掛在牆上、板子上的東西用 `float: true`（沒有影子）。

## harness-2d.js 改了什麼（換新版底座的時候要重做）

- import 的路徑改成 `./lib/…`。
- 第 61 行：沒有指定大小時，畫布的 DPR 上限從 2 改成 1.5。
- 走路的速度可以用 `walk.speed` 給（原本寫死 7）。
- `render(pass)`：`pass = { ground: false（不畫地面，畫布清成透明）, shadow(p) / card(p)（這張卡的影子／卡片要不要畫）,
  vignette: false（不畫四周的暗角） }`。不給 `pass` 就是原本的畫法。拆片輸出就是靠它。
- `H` 多露出 `render`、`pieces`、`canvas`。

## 畫法（style）

同一個場景可以用四種畫法畫，寫在 `shots.js` 那個情境的 `style`（沒寫就是 `paper`），定義在 `shoot.js` 最上面的 `STYLES`：

| 名字 | 樣子 |
|---|---|
| `paper` | 原本的剪紙：牛皮紙的顆粒、紙邊的厚度、每一塊顏色的亮邊和短影子、前後景模糊、四周暗角 |
| `soft` | 往 App 靠的平塗（**照顧小熊的房間用這個**；上幼稚園 2026-12-12 以前也是）：沒有顆粒、沒有模糊和暗角、顏色調亮調淡、影子只剩腳下一小團、角落不擺糊糊的大東西 |
| `sticker` | `soft` 再加每一片外面一圈白邊 |
| `flat` | 更乾淨的平塗（**出去玩用這個**，2026-12-12 使用者看對照圖定的）：地上只有幾塊乾淨的顏色（不撒草和花、不擺草叢小花石頭、鏡頭前面不擺樹）、每一片沒有短影子、腳下只有一小團淡影、戶外最後面一片天空和小山；室內的地板是一個顏色加很淡的接縫 |

一種畫法是三組設定：`harness`（色調 `grade`、影子顏色、`look`）、`view`（模糊）、`props`（每一片的紙層效果，`props.js` 的 `setStyle`）。
`look` 是我們在 `harness-2d.js` 加的選項（預設值＝原本的樣子）：`paper` 紙張顆粒、`tooth` 紙紋、`rim` 紙邊、`base` 底部的暗、`shade` 背光變暗、
`shadow`／`contact` 地上影子的深淺、`vignette` 暗角、`washes` 地面的水彩斑、`outline` 白邊、`groundQ` 地面印多細、`plain`（世界檔用它決定要不要擺角落的大東西）、`clean`（`flat` 才有；世界檔看到它就只印乾淨的色塊）。

**鏡頭的角度不寫在畫法裡**（畫法的 `view` 最後才蓋上去，只放模糊）：合併的順序是 預設 ← 世界 ← 情境（`Shots[情境].view`）← 地點 ← 畫法。
戶外的地點在自己的 `view` 裡攤開 `outdoor.js` 的 `OUTDOOR_VIEW`（pitch 30：鏡頭壓低，才看得到後面的教室和天空）；室內維持 40。
鏡頭壓低之後，前後差一樣多的兩樣東西在畫面上的上下距離只剩七成左右，所以東西要分前後排、x 錯開，不能只靠一前一後分開。

**調位置不用一直改檔**：開 `shoot.html?routine=…&places=…&look`（只畫不存），網址再加 `&at=x:z`（鏡頭對著哪）、`&move=id:x:z,id:x:z`（把幾樣東西換位置）、
`&pitch=`／`&across=`／`&focus=`，看 `window.__shoot.problems`，調好了再寫回 `shots.js`。這些參數只在 `?look` 有效。

**沒過就不存**（2026-12-12）：一個地點的檢查沒過，那個地點的圖和位置表都不會動（只更新對照圖），所以調到一半跑失敗，App 的素材還是前後一致的舊版。

地點自己的色調：`harness` 只在 `paper` 畫法用；平塗的畫法用 `tint`（接在那個畫法的 `grade` 後面的 canvas filter，放學的下午暖色就是它）。

試別的畫法不用改檔：開 `python tools/paper-scenes.py --serve`，瀏覽器開
`http://localhost:8139/shoot.html?routine=kindergarten&places=class&look&style=sticker`（`look`＝只看不存）。

## 首頁的客廳（routine＝home）

`python tools/paper-scenes.py home living`。這張是 App 的首頁（`web/src/shell/home.js`）：App 那隻會動的小熊站在客廳中間，
六件家具是玩法的入口，另外五樣小東西點了會變。點了怎樣寫在 `web/src/modules/age2-4/homerooms.js`，這裡只管畫和擺。

- **世界是 `world-home.js`**（木地板＋一塊橢圓的地毯＋一面牆），家具和牆上的東西都在 **`props-home.js`**。
- **`bear`**：跟照顧小熊的房間一樣，是 App 的小熊站的框（正方形；牠的腳在框底往上 9.6% 的地方），原樣寫進位置表。
  畫面拿「底邊比小熊的腳高不高」決定每一片疊在牠後面還是前面，所以靠牆的那一排 z 要比小熊小、地板上那一排要比牠大。
- **`things` 是可以點的**（入口和小東西都是），照一般的規則檢查：夠不夠大、在不在安全區、有沒有壓到三個角、點擊範圍重疊多少。
  右上角是齒輪；左下、右下是換房間的箭頭（那一間沒有箭頭的角可以用：place 寫 `corners: ['top-right', …]` 就只檢查列出來的角，不寫是三個角都檢查）。
- **`extra`**（立燈、單人沙發）畫進背景、不能點、不檢查；它們在安全區外面，4:3 的平板上看不到，比 16:9 寬的手機上會跟鏡像一起各出現兩個。
- 牆上掛的東西（門、窗、鐘、畫框）用 `float: true`，圖裡自己畫在該有的高度。
- 之後加房間：`shots.js` 的 `home` 底下再加一筆、`homerooms.js` 的 `HomeRooms` 加一筆。

**現在 `home` 底下有九筆**（2026-12-14 第二階段；戶外同一天從一條街 → 兩景 → 六頁）：

（2026-12-15：`school` 那一頁多了老師和三個同學的位置——thing 寫 `cast: [kinds]`、`make: (k) => props.friend(k, { k: TOWN.pal })`，跟一天的流程的同學同一種寫法；`shops` 那一頁的水果店不再是 `still`。）

- **`living` 客廳、`playroom` 遊戲間**：同一個世界 `world-home.js`，place 的 **`palette`** 決定牆、踢腳板、地毯的顏色（`props-home.js` 的 `PALETTES`；不寫是客廳的）。遊戲間的東西（浴室的門、算盤、牆上的圖卡、餐櫃、放大鏡、拼圖、籃子、小桌子）也在 `props-home.js`。
- **戶外六頁 `front`（家門口）、`school`（幼稚園）、`shops`（商店街）、`park`（公園）、`museum`（博物館）、`site`（工地）**：世界都是 **`world-town.js`**，place 的 **`block`** 決定是哪一頁（`BLOCKS`；不認得的會丟錯）。每一頁從後往前是同一個排法——天空和小山、幾棵樹、主角站的那一條線（`ROW`）、人行道（`PLAZA`，小熊站在這裡）、路緣、一條橫的馬路（`ROADWAY`；鏡頭拉近之後只在最下面露出一條邊）——所以在 App 裡換頁像沿著同一條路走。不一樣的只有：家門口有斑馬線，公園、博物館的人行道往後接一小段到門口（`walk`），工地整片是泥土地（`dirt`）。顏色從 `world-street.js` 拿，跟玩滑步車的街同一套。
  - 鏡頭、小熊的框、每一頁主角放大多少都在 `shots.js` 的 **`TOWN`**（`at: [0, -3]`、`across: 24`、工地 28；每一頁只有一個主角，小熊大約是房子的三分之一高）。主角是現成的畫法：`street.house(s)`＋`street.door({ s, inside })`、`props.school(s)`、`town.shop('doctor'|'dentist'|'hair'|'fruit', s)`、`town.park(s)`、`town.museum(s)`、`site.excavator(s)`／`bulldozer(s)`／`crane(s)`（**`props-site.js` 叫 `machines.js` 把整台照停著的姿勢畫成一張紙卡**——跟 App 裡拿來操作的是同一份畫法）。
  - 每一頁的左下、右下是換頁的箭頭、右上是齒輪：東西不要放到那三個角（2026-12-15 起六頁接成一圈，每一頁左右都有箭頭，都用預設＝三個角都查）。前排的小東西（貓、滑步車、小狗、小鳥、小恐龍）要顧到安全區 0.15～0.85。
  - **每一頁的小東西和雲（2026-12-15）**：點了好玩的小東西照一般的 `things` 寫；飄在空中的（蝴蝶、幼稚園的氣球、風箏、風車的頭）用 `float: true`、圖自己畫在該有的高度。`CLOUD(seed, x, at)` 是每一頁天上那朵自己飄的雲（`still`、`float`）：**排在建築前面（`z: 1`）、畫在高的地方**——排在後面（z 很遠）會被樹和屋頂擋到，擺回去跟整張圖對不上；x 和 at 要挑一塊空的天空。新的畫法在 `props-town.js`：`balloons(seed, s, lift)`（`lift > 0`＝飄著的，沒有沙包）、`pinwheel()`＋`pinwheelStick()`（頭會轉所以單獨一片，桿子是 `extra`）、`cloud()`。**一張卡裡每一塊要真的疊到**：只碰到一個點（四片風車葉片在正中間）、或線只伸到兩顆氣球中間的縫，都不算連在一起，只會留下最大的那一塊（`cones(2)` 兩顆分開的三角錐也只剩一顆，所以首頁用 `cones(1, 1.9)`）。
  - 加一頁：`BLOCKS` 加一種、`shots.js` 的 `home` 加一筆、`homerooms.js` 加一筆並把兩邊鄰居的 `arrows` 接上。**拿掉一頁**：先從 `shots.js` 拿掉，再跑 `python tools/paper-scenes.py home --forget 地點`（把位置表那一筆拿掉、圖刪掉；工具不會自己清）。
- **`nook` 疊積木的那一角**（2026-12-15）：`web/src/modules/age2-4/screens/blocks.js` 的背景，沒有可以點的片。就是遊戲間的一角（`palette: 'playroom'`）：左半邊一塊矮木台是 `marks` 畫進背景的（`home.playBoard`，位置表的 `slots[0]`＝整塊木台，積木站在它的上緣 `v + h`），小熊的框在右邊，右上角是回家鈕。**木台上面那一整片牆要是素的**（積木會疊到畫面的八成高）。木台的上緣要在 v 0.19 以下，不然疊到第五塊會出畫面（畫面的 `tower.layout().problems` 會講）。遊戲間的入口是 `home.blockPile()`（三塊積木要互相疊到一點，不然只留最大的那一塊）；顏色 `BLOCK_COLORS` 跟 `blocks.js` 的 `BLOCKS` 是同一套。
- **`library` 書房**：選主題頁（`web/src/modules/age2-4/screens/deckpick.js`）的背景，沒有可以點的片。一整面三層的大書櫃是 `marks` 畫進背景的（`props-home.js` 的 `bigShelf`），`cells`（`bigShelfCells`）是三層空著的那一塊，工具算成位置表的 `slots`——書是 App 照卡片組排上去的，所以加一組卡不用重畫。鏡頭很近（`across: 14`、`at` 往牆後面移），書櫃才從地板一路到畫面頂端。

## 小熊問時間（routine＝wolf）

`python tools/paper-scenes.py wolf`：一張背景＋一隻狼（2026-12-16），給 `web/src/modules/age2-4/screens/wolf.js`。`shots.js` 的 `wolf.meadow`：

- 世界是公園（`world: 'park'`）最東邊的草地，**`omit: ['path']`＝不要步道和上面的踏石**（App 自己畫踏石，背景再有一排會搞混；`world-park.js` 2026-12-16 加的，公園原本的四個地點沒有寫 omit，不受影響，也不要順手重畫它們）。`corners: ['top-right']`：只有回家鈕。
- `things` 只有 `wolf`（`props.friend('wolf')`），`alts` 四張：`talk`（嘴張開）、`wave`（揮手）、`yum`（笑眼張嘴）、`chew`（笑眼小嘴）——講話、吃東西時 App 換著用。姿勢是 `PAPER_POSES.stand` 換眼睛和嘴（`shots.js` 的 `WOLF_POSE`）。
- 狼是 `friends.js` 的 **`GUESTS`** 表（跟 `CLASSMATES` 同一套零件、`drawFriend`／`classmateInks` 都能用，只是不進 `CLASSMATE_IDS`：不會被挑進幼稚園的同學池、不會出現在錄音室）；多了一個零件 `bowtie`（領結）。
- `marks` 的 `plate` 是一盤水果（`day.fruitPlate`），位置寫進位置表的 `slots[0]`：吃東西時 App 的水果從這裡冒出來。要放在起點和狼中間、後面一點——小熊走到終點時會站在狼的左邊，盤子放那裡會被牠擋住。
- `bear` 是 App 的小熊站的框＝起點。**是對著一隻紙小熊量的**：在 `extra` 暫時放 `props.bear()`（x 73.6、z -6.4，跟狼同一條深度線）畫一次，量它的腳底和頭頂，框的高＝紙小熊的高 ÷ 0.748（App 的小熊在正方形裡佔那麼高）、腳底在框底往上 9.57%；量完把那隻紙小熊拿掉再畫。挪了狼或改了鏡頭要重量，不然 App 的小熊會跟狼不一樣大、腳不在同一條線上。

## 工地（routine＝site）和工地的機械

`python tools/paper-scenes.py site`：三張背景（`digger`、`dozer`、`crane`），給 `web/src/modules/age2-4/screens/site.js` 當場景。**沒有可以點的片**（`things: []`）——
機械、土、箱子都是 App 自己照 `machinerig.js` 組的，不是紙卡。

- `marks` 的 `ground`（`props-site.js` 的 `groundRow`）是機械站的那條線：它在畫面上的位置算成位置表的 `slots[0]`，`v` 就是地面線的高度，畫面拿它放場地的原點。
- `bear` 是 App 的小熊站的框，原樣寫進位置表。
- 工務所、圍欄、角錐、水管都是 `extra`（佈景）。機械會在畫面中間左右動，所以中間那一帶不要放高的東西。

`python tools/machine-rig.py`：畫機械本身（跟 `bear-rig.py` 同一種做法，8142 埠，預設在背景跑；`--look` 只畫對照圖不寫檔、`--show` 開看得到的分頁、`--serve` 只開伺服器）。

- 一台機械在 `machines.js` 是一筆資料：`joints`（`hinge` 繞一個點轉、`slide` 沿一個方向滑、`spin` 輪子）、`parts`（每一片怎麼畫、掛在哪一串關節下面 `chain`；`strut` 是兩個點中間自己拉長的油壓缸，兩頭各跟著自己的關節；`slot` 是留給 App 放東西的位置）、`points`（鏟斗口、吊臂尖這種有名字的點）。
- 工具把每一片各畫成一張圖、量它的框，寫 27 張 `mach_*.png` 和位置表；自己檢查「幾個姿勢疊回去跟整台直接畫的差多少、每一片有沒有碰到畫布的邊」，印「寫好了」才算好。對照圖在 `Builds/machine-check/`。
- 在背景畫的圖每次位元組可能不一樣，沒改到的不要順手重跑；跑完要跑 `python tools/web-manifest.py`。
- 改了 `machines.js` 而且動到停著的樣子，`python tools/paper-scenes.py home site` 也要重畫（那三台紙卡是同一份畫法）。

**`piece(draw, w, h, name, res)` 的 `w` 是整張卡的寬**（畫布是 ±w/2），不是半寬——2026-12-14 寫 `props-site.js` 的時候傳成半寬，機械左右各被切掉一截。

## 照顧小熊的房間（routine＝care）

`python tools/paper-scenes.py care [doctor dentist hair bath]`。這四張不是「一天的流程」，是 `web/src/modules/age2-4/screens/care.js` 的背景：
App 那隻大小熊站在裡面，工具放在場景裡的櫃子上。跟幼稚園不一樣的地方：

- **鏡頭很近**（`view: { across: 12 }`）：家具是照 App 小熊的大小畫的（牠站起來大約 4.8 個單位）。所以 `shots.js` 的 `care` 有
  `look: { printQ: 170, groundQ: 110 }`——`printQ` 是我們在 `harness-2d.js` 加的：紙卡最細印到每單位幾個像素（原本上限約 50，鏡頭近了會糊）。
  情境那一層的 `look` 會蓋在畫法（`STYLES`）的 `look` 上面。
- **世界是 `world-room.js`**（一片地板＋一面牆，四間共用）；顏色、牆上掛什麼、櫃子、小熊後面的家具都在 **`props-care.js`**（`ROOMS`、`DECOR`）。
- **`bear`**：App 的小熊站的框（[左, 下, 右, 上]，16:9 場景的比例，要是正方形），原樣寫進位置表；對照圖上是綠色的大框，裡面淡綠的小框是小熊的身體。
- **`marks`**：畫進背景、但要知道在哪的東西。現在只有放工具的櫃子：`cells` 是它每一格佔那張圖的哪裡，工具算出每一格在畫面上的位置，
  寫進位置表的 `slots`（對照圖上的綠框）。
- **`things` 在這裡不是拿來點的**，是「疊在小熊前面的片」（浴缸的前半）：要寫 `still: true`，工具就不檢查它夠不夠大、在不在安全區、有沒有重疊。
- **`rug`**：小熊腳下那塊墊子 [x, z, 寬, 深]。
- 小熊的框和櫃子要在安全區（左右 0.15～0.85，對照圖的藍色虛線）；右上角的虛線框是回家鈕（4:3 的平板上它會往左移到 0.79～0.86 那一帶），牆上的東西不要掛到那裡。
- 畫紙卡的時候：一張卡裡被圍起來的洞會被填成白紙（診療床兩隻腳中間不能加橫桿、牙醫燈的桿子要貼著扶手）；
  用 `many()` 併起來的圓和多邊形重疊的地方會被挖空（繞向不一樣），印上去的小圖案（愛心、水滴）要一塊一塊分開填。

`harness-2d.js` 這次多改的：`look.printQ`（上面那個）。`shoot.js` 多的：情境的 `look`、`marks`、`bear`、`still`、`extra` 可以 `float`。
