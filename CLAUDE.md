# BabyApp — 給 2～3 歲小孩的認知學習 App（網頁版，PixiJS）

每次開新對話先讀這份，不用重講架構。程式怎麼寫、版面系統怎麼用看 [web/README.md](web/README.md)。開發流程與驗收回報格式見 [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md)。

## 一句話

用 PixiJS 8 寫的網頁 App，在瀏覽器裡跑（iPad 的 Safari 開網址、加到主畫面就像裝好的 App），橫向。首頁十一格（4×3，第三排三格、剩下的位置站著小熊，**首頁滿了**）：卡片（進去再選主題）、摸一摸、找一找、數數、配對、拼圖、畫畫、餵小熊、換裝、工地、兒歌（新玩法一律接在最後，不動前面幾格的位置；再加之前要先把首頁分層）；角落長按「設」進家長設定。風格「軟圓淡色」（淡粉彩背景、白邊圓角方塊、柔和陰影、圓形圖示按鈕、蜂蜜小熊吉祥物）。中英文可切換。

**這個專案原本是 Unity 做的，2026-12-03 使用者決定只留網頁版、版控裡不再放 Unity。** Unity 專案的最後一版在 git 的 `unity-final` 標籤（`git show unity-final:路徑` 看得到任何一個舊檔）。硬碟上的 Unity 資料夾（`Assets/`、`Packages/`、`ProjectSettings/`、`Library/`…）與這個專案的 UnityMCP 連線也在同一天刪掉了（使用者說都可以刪）——素材唯一的一份現在在 `web/assets/`，**不要再建 `Assets/`、不要找 Unity 的選單或 MCP 工具**。`docs/research/`、`docs/specs/` 與程式註解裡提到的 `XxxScreen.cs`、`BabyAppSceneBuilder`、「選單 2／3」都是指那個舊版，當歷史看。

## 鐵律

- **沒有分數、計時、關卡、答錯懲罰**。2～3 歲只要「我按下去，世界有反應」。選錯不是錯：那張淡掉、對的亮起來、小熊說「在這裡！」。
- **按鈕用圖示不用字**（小孩不認字）。卡片／格子上的名稱預設藏著，設定「顯示文字」才出現（`AppSettings.showLabels`、`ui.labelToggle`）。
- **沒有建置步驟、沒有 npm**。`web/` 底下就是整個網站（`index.html` ＋ ES modules ＋ 直接放進來的 `vendor/pixi.min.mjs`，8.23.0，MIT）。不要「順手」加打包工具或套件管理——那是要先跟使用者講的決定。
- **素材靠檔名接線，改了素材要跑 `python tools/web-manifest.py`**。它照 `web/assets/` 現在有的檔與 `tools/CardManifest.csv` 重寫 `web/assets/manifest.json`（網頁版只認這份清單），並且講哪裡沒接上：缺圖、缺名稱語音、檔名對不上任何一張卡（會猜「是不是要叫 xxx」）、同名兩個檔、台詞清單上有但沒聲音檔的。**「沒有發現沒接上的東西」才算好**。檔名一律小寫：
  - `web/assets/cards/{cardId}.png` 圖（八組的卡全放同一個資料夾）、`web/assets/covers/cover_{deckId}.png` 封面
  - `web/assets/audio/cards/{cardId}.wav` 中文名、`{cardId}_en.wav` 英文名、`{cardId}_sound.*` 叫聲、`{deckId}_sound.*` 整組共用叫聲
  - `web/assets/audio/prompts/` 小熊台詞、歌名、配件名稱；`audio/sfx/` 介面音效；`audio/songs/melody_{id}.wav` 兒歌旋律
  - `web/assets/{mascot,ui,songs,site,outfits,ambient}/` 其他的圖，程式用檔名去拿
- **卡片內容在 `tools/CardManifest.csv`**（8 欄：deckId,deckName,deckNameEn,sortOrder,themeColor,cardId,cardName,cardNameEn）。加卡、加主題只改 CSV、丟素材、跑 `web-manifest.py`，程式不用改。名稱裡不能有逗號（後面的欄位會錯位，工具會講）。
- **同一組只有幾張缺圖時，那幾張會直接從 App 消失**（有圖的優先）；整組沒圖才退回純文字卡。
- **版面全部用錨點百分比**，不用固定像素。`web/src/core/ui.js` 是照 uGUI 做的版面系統（錨點、pivot、`ui.evenStrip`（一條線平均排、太寬太高整條縮、子物件開關會自動重排）、`ui.responsiveGrid`（正方形格子自動排）、`ui.centeredRows`（指定幾排、每排自己置中；兒歌頁九個排兩排是上五下四））。畫布基準 1600×900。文字的 Best Fit 寬高都看，不會撐出框。格子標籤 `ui.tileLabel` 的框高是格子邊長的 18%，小格子要傳小的字級上限（首頁傳 40、換裝的配件格 34、兒歌 30）。
- **新畫面要接三處**：`web/src/screens/xxx.js`（export `create(parent, app)`）、`web/src/main.js` 的 `SCREEN_NAMES`、首頁 `screens/home.js` 的 `tiles`（或選主題頁）。回首頁的鈕用 `ui.homeButton`（長按）。少一處就是「有程式但進不去」。**長按鈕（`ui.holdButton`）沒按夠久就放開會整顆晃一下**（2026-12-05，給大人的提示：這顆要按住；沒有字、不出聲、最多 1.2 秒晃一次；每一顆長按鈕都有，包括畫畫的「擦」和家人卡的刪除），所以不要另外去轉長按鈕。
- **背景是會動的一層**（`core/ambient.js`，在所有畫面的後面）：四個很慢的大色塊每個畫面都有；雲、星星兩個可以點的飄浮物、一群往上飄可以戳破的泡泡（八顆）、「點空白處冒漣漪」只在**自由玩的畫面**（`ZONES` 裡有列的：首頁、摸一摸、餵小熊、換裝、兒歌）；有題目的畫面（找一找、配對、數數、拼圖、卡片）以及選主題、畫畫、工地、設定、家人卡沒有列，那一層就不接點擊、色塊放慢變淡（研究說有題目的畫面上多餘的動態會分心）。**新畫面如果是自由玩的，在 `ZONES` 加一行、給雲和星星各一塊空位**（安全區的比例；飄浮物走到格子或小熊的框後面就點不到，所以要照那個畫面的錨點找空位，改了版面要重量）；有題目的畫面不要列。家長設定的「會動的背景」關掉＝整層收起來。點了有反應的東西只給一個小動作和一聲「噗」，**不計數、不給獎勵、不存任何東西**。泡泡的數量、大小、速度、水花是 `ambient.js` 最上面「泡泡」那一段的常數（等使用者看過再調）。規格在 `docs/specs/2026-11-23-動態背景.md`，研究在 `docs/research/2026-11-23-動態背景與互動元素.md`。
- 介面文字走 `Strings.get(key)` ＋ `ui.localize`（`core/strings.js`，中英各一）；小熊台詞走 `Prompts`（`core/data.js`；清單在 `tools/prompts.csv` → `python tools/make-voices-azure.py --prompts` → `web-manifest.py`）；設定走 `AppSettings`（`core/settings.js`，存 localStorage）。
- **彈出面板**（畫畫頁的色盤／選圖牆）開著時蓋住整個畫面，點面板旁邊暗掉的地方就關（`ui.dismissArea`：一片透明的鈕，是面板的兄弟、排在面板前面；不要把點擊直接掛在暗底上，面板是暗底的子物件，點面板裡的空白會冒泡上來把面板誤關）。以後新的彈出面板照這個做。
- **`onEnable` 的順序是子物件先、父物件後**，所以畫面的 `onEnable` 裡可以直接叫小熊 `mascot.react(…)`。
- **Node 上的名字不要撞到 Pixi 的**：`ui.Node` 繼承 Pixi 的 `Container`，`setSize`、`_sx`、`_sy` 都是 Pixi 自己在用的（撞過，整個畫面被拉成斜的）。接事件用 `node.onTap / onDown / listen`，不要直接 `node.on('pointertap', …)`。其他寫程式要知道的事在 web/README.md 的「要記得的事」。
- 角色分工：**新功能動手前先叫 `researcher`（sonnet，唯讀、可上網）**查熱門幼兒 App 怎麼做這類功能，報告存 `docs/research/<日期>-<主題>.md`，拿去跟使用者討論、由使用者決定做不做、怎麼做；定案後叫 `planner`（opus，唯讀）出方案、實作完叫 `evaluator`（sonnet，唯讀）獨立驗收，**Generator 一律留在主對話自己做**——改程式最需要完整上下文，交接成本高。小任務（改一兩行、修錯字）不要叫，直接做完比較快。
- **同一組角色放了兩份定義，因為兩個環境吃的不一樣**：`.claude/skills/{researcher,planner,evaluator}/SKILL.md`（`context: fork` 的 skill，桌面 App Code tab 用這個）與 `.claude/agents/{researcher,planner,evaluator}.md`（`claude` CLI 終端機用這個）。桌面 App 對 `.claude/agents/` 的支援不穩定（有時找不到 Agent type、過幾分鐘又有了），所以兩邊都放、兩份內容要一起改；叫不到 agent 就改用 skill（`/researcher`）。
- **「唯讀」只擋得住一半**：兩種定義都保留 `Bash`（要跑 git／grep），而 Bash 本身能寫檔，所以唯讀是靠角色指引約束，不是工具層強制。`Edit`／`Write` 是真的擋掉了。
- **每次交付結尾用 DEVELOPMENT_WORKFLOW.md 的驗收回報格式。**「沒有錯誤」要拿瀏覽器裡 `window.__babyapp.errors` 的實際輸出（或工具的實際輸出）當證據才能寫 PASS，拿不到就寫 NOT_RUN；「畫面長這樣」「聲音聽起來對」「動起來順不順」永遠是 NOT_RUN。

## 怎麼跑、怎麼檢查

```
python tools/web-manifest.py   # 改了素材、CSV、台詞之後：重寫素材清單，講哪裡沒接上
python tools/web-serve.py      # http://localhost:8137（同一個 Wi-Fi 的平板開這台電腦的區網 IP）
tools\web-deploy.cmd           # 重寫清單 → 打包到 Builds/web-site/ → 上傳到 Cloudflare Pages
```

- **沒有一鍵的自動檢查**（以前 Unity 版有「每個畫面點一輪」，跟著 Unity 一起拿掉了，網頁版還沒有做對應的）。網址加 `?debug`，Console 的 `window.__babyapp.errors` 要是空的；`__babyapp.app.show('find')` 直接跳畫面，`app.screens` 是每個畫面的根 Node，`app.ambient.info` 是背景的狀態。改完程式至少要：開機 → 走過改到的畫面 → 看 `errors`。
- 用 Claude 的內建瀏覽器驗（`.claude/launch.json` 的 `babyapp-web`；那個檔不進版控）要注意：(1) **瀏覽器面板沒顯示時 `requestAnimationFrame` 不跑**，畫面整個停住、截圖還會變成放大兩倍——先把面板叫出來；(2) 工具的拖曳（`left_click_drag`）網頁收不到，要自己對 canvas 發 `PointerEvent`（對一個格子發 pointerdown＋pointerup 就是真的點下去，會換畫面）；(3) **程式發的事件不算「使用者碰過」，聲音不會解鎖**，要測聲音得用工具真的點一下；(4) **Claude 的視窗不在最前面時（使用者在別台裝置上跟）連叫出面板也沒用，`requestAnimationFrame` 只有截圖那一下才跑**，長按、錄音鈕、協程全部卡住——自己推時鐘：`setInterval(() => __babyapp.app.pixi.ticker.update(performance.now()), 16)`；(5) 麥克風與選檔視窗程式按不了，用假的 `getUserMedia` 與 `DataTransfer` 塞檔（寫在 web/README.md 的「怎麼檢查」）。
- 2026-12-03 驗過的：從首頁真的點進每個畫面、每樣點得到的東西點兩下、長按回首頁，`errors` 都是空的；兒歌的旋律解得開、`songTime` 在走、音符會冒；背景的飄浮物點了有反應、空白處冒漣漪、有題目的畫面不接點擊、設定關掉就整層收起來；家人卡、錄音、離線用假的麥克風訊號與假照片驗過流程；線上那份 450/450 存齊、第二次開沒有任何檔走網路。**沒驗過的**：任何實機（iPad Safari、Android Chrome）、直拿轉 90 度、瀏海安全區、聲音實際聽起來對不對、記憶體上限（圖超過約 96 MB 會丟掉沒在用的）在舊平板上夠不夠、**真的麥克風與真的選照片（iPad 的錄音格式、HEIC、直拍照片轉正）、iPad 的離線（儲存上限放不放得下 43 MB、加到主畫面後斷網開不開得起來、放久了資料會不會被 Safari 清掉）**。

## 線上那一份（Cloudflare Pages）

- 改版之後跑 `tools\web-deploy.cmd`，網址是 `https://<專案名稱>.pages.dev`，專案名稱在 `tools/cloudflare-project.txt`（不進版控）。**網址不要寫進 repo 的任何檔案或 commit 訊息**：那個網站沒有鎖，網址不好猜是唯一的遮蔽，而且放上去＝散佈素材（「發佈前要處理」的項目都還沒處理，只給家人用）。
- 三個坑：**上傳不能從 Python 叫**——這台的 python 是 Microsoft Store 版，它和它的子行程看到的 `%APPDATA%` 是隔離的另一份，wrangler 會說沒登入；建專案要 `--force`；`pages deploy` 要給 `--branch main`。登入過期怎麼辦寫在 web/README.md 的「放到網路上」。
- 只用了 Pages 的靜態檔案代管（Direct Upload）與 `_headers`；沒有用 Functions、自訂網域、資料庫。
- 線上是 HTTPS，麥克風與 Service Worker 在那裡才有。**改版後平板要開兩次才換成新版**（新版先在背景裝好等著、下次開機才接手並重新整理，不在玩到一半時換；剛上傳完幾秒內就開的話可能要第三次）。本機的 `localhost:8137` 不註冊 Service Worker；測離線用 `python tools/web-serve.py 8138 Builds/web-site` 開 `?sw`（launch.json 的 `babyapp-web-packed`）。

## 程式地圖（web/src）

- `main.js`：開機、載素材清單、建十七個畫面、切畫面（`app.show(name)`）。畫面用動態 import 載，檔案不在就當成還沒做（首頁那格點了只會彈一下）。
- `core/`：`ui.js`（版面系統與積木，最重要的一支）、`runtime.js`（每幀迴圈、協程）、`settings.js`（`AppSettings`：音效／語音／背景色／語言／顯示文字／會動的背景；**沒有背景音樂**，2026-11-13 整個拿掉，Pok Pok 也不放配樂；兒歌頁的歌是小孩點了才有的）、`strings.js`、`assets.js`（清單、圖要用才載、有上限）、`audio.js`（`VoiceService`：語音／音效／兒歌三軌。兒歌自己一軌是因為語音軌隨時會被下一句換掉；畫面對拍子一律用 `songTime`、不要自己累加時間。兒歌平常不看開關，只有語音跟音效**兩個都關**才靜音。`playSequence` 串播：語音一定念完、叫聲用 `VoiceService.sound(path)` 包才砍到 2.5 秒；畫面換題前 `yield* VoiceService.waitForSpeech(0.5)` 等小熊講完，不猜秒數；`playCorrect` 一回合只響一次）、`data.js`（`DeckLibrary`／`Deck`／`Card`、`ColorPalette`、`Prompts`、`Outfit`、`UsageStats`）、`mascot.js`（小熊：表情、呼吸、跳、嚼、跟拍子；可拖、點一下有反應；頭上與臉上的配件照 `Outfit` 自動擺，全 App 每隻小熊都戴同一套——成立的前提是五張表情圖的頭都在同一個位置）、`songbook.js`（兒歌的音符表，對拍子用）、`ambient.js`（會動的背景）、`store.js`（裝置上的檔案櫃，IndexedDB）、`family.js`、`recorder.js`、`recordbutton.js`、`photo.js`、`offline.js`。
- `screens/`（一個畫面一個檔）：
  - 導覽：`home`（十一格；小熊在右下角，因為 4×3 之後 iPad 上左上角會被格子佔掉）、`deckpick`（選主題，每組一格封面；至少一格家人卡可玩時最後多一格「家人」）、`settings`（四個開關、語言、六種背景色、一長條備份鈕、錄音室入口、家人卡入口、離線存了幾個檔的一行小字；右上角一顆「？」開說明頁；在 iPad 的 Safari 分頁裡開（`navigator.standalone === false`，只看這個、不讀 User-Agent）時離線那行的位置換成一條淡黃的「加到主畫面」，點了也是開說明頁）、`help`（給大人看的說明，2026-12-05：一行特色＋六張卡——要按住的鈕、加到主畫面、家人卡、錄音室、設定的開關、備份；只有字和現有圖示。**第一次長按齒輪進設定時會先到這一頁一次**，是首頁齒輪觸發的那一刻決定的（`AppSettings.helpSeen`，鑰匙 `babyapp.help.seen`，一打開說明頁就記下來），不是在設定頁的 `onEnable` 裡切——畫面開到一半再切畫面，剩下的 `onEnable` 會掛在已經關掉的畫面上；用 `app.show('settings')` 直接跳不會自動開。`SCREEN_NAMES` 裡 `help`、`family`、`studio` 要排在 `settings` 前面，設定頁建的時候用 `app.has(…)` 決定入口出不出現。說明文字裡中文夾英文的地方用 ` `，用一般空白的話折行會把後面整串中文推到下一行。**小孩那邊不做教學**，這是定案。研究 `docs/research/2026-12-05-新手導引.md`）、`family`（家長編輯家人卡，8 格 4×2，從設定頁進、關閉回設定頁）、`studio`（錄音室，見下面「自己錄的聲音」）。
  - `deck`（卡片）：新主題前 3 張蓋「？」，之後直接看；滑到底自動接下一組；拖曳或隨手一甩換卡；左下錄音鈕（按住錄、放開存，之後那張卡播他的聲音，中英各一份）；自動播放是給家長用的。
  - `touch`（摸一摸）：6 格點誰誰叫，點小熊換頁。
  - `find`（找一找）：兩選一，名稱或叫聲出題；**叫聲題只在兩張圖的聲音不一樣時才出**（水果整組共用一個聲音、水泥攪拌車與壓路機共用引擎聲，那種一律念名稱；「一不一樣」比的是檔案內容——清單裡的 `sameSound`，因為剪過的叫聲每個都是 2.6 秒）。
  - `count`（數數）：點一個念一個數，東西飛進小熊嘴裡咔滋。`match`（配對）：左一張樣子、右三張選一樣的。`puzzle`（拼圖）：寬鬆吸附（半片以內就吸進去）、放錯滑回托盤，底下淡淡完整圖，板子固定正方形。**片數與主題是小孩自己選的**（2026-12-03）：家的下面兩顆圓鈕，「幾片」（鈕上畫著現在的切法；2、4、6、9、16，預設 4，不會自己變難）與「主題」（全部＝每題隨機一組、每個卡片組各一格、有家人照片時多一格家人；顏色卡不出），各開一面板子，點一個就關、馬上換題，選了什麼記在這台裝置上（`babyapp.puzzle.pieces`／`.theme`）。**拼圖的圖不是卡片圖直接切**：去背的卡片四周是空的，切到 9／16 片時角落那幾片是空白，所以先把卡片畫在一張程式畫的風景上（`drawScene`：太陽、雲、氣球、小山、樹、花，顏色照主題色調；東西是照 4×4 每一格都有得對去擺的，改位置要重看 16 片），家人照片置中裁成正方形直接用。**每一片是有凸有凹的拼圖形狀**（2026-12-04）：凹凸每一題隨機產生、最外圈是平的，每片各畫成一張小圖（canvas 照形狀剪、描白邊、帶影子；`makeEdge`／`pieceOutline`／`pieceTexture`），抓得到的範圍與吸附還是看那一格的方框。耳朵讓每片要佔的地方變大，所以**還沒拼的片不再排在底下一條，而是散在板子的左邊、右邊、下面三塊空位**（`restSpots`：避開小熊與右上三顆鈕——那兩個高度是寫死的常數 `MASCOT_BOTTOM`／`BUTTONS_BOTTOM`，動了小熊或按鈕的位置要跟著改；自動找放得下所有片的最大縮放，位置每題隨機）。
  - `paint`（畫畫）：24 色色盤、三種粗細、選底圖；色盤與選圖牆點旁邊暗處就關；長按「擦」清掉。
  - `feed`（餵小熊）：左邊大小熊、右邊三盤水果，點一下或拖到小熊身上就吃掉，只有一步；吃 5 口說「我吃飽了」再重新上三盤；食物只從水果那組來。規格 `docs/specs/2026-11-16-餵小熊.md`。
  - `dress`（換裝＝紙娃娃）：左邊大小熊、右邊一頁最多六格（3×2），格子上面三顆圓鈕換頁（2026-12-05；鈕上畫的就是那一頁的東西，沒有字，每次進來從第一頁開始）：**頭頂**六樣（帽子、皇冠、蝴蝶結、小花、兔耳朵、牛仔帽）、**臉和鼻子**五樣（眼鏡、太陽眼鏡、愛心眼鏡＝臉；紅鼻子、鬍子＝鼻子）、**毛色**五種（蜂蜜、可可、粉紅、薄荷、紫，每格一隻那個顏色的小熊）。三個部位（`Outfit.SLOTS`：head／face／nose）各戴一樣，所以眼鏡跟紅鼻子可以一起戴；**沒有脖子這個部位**（think 那張圖的手托在下巴，領結會畫在手前面）。點一下飛到頭上戴好、念名稱＋「好好看」，再點脫掉，點同部位另一個就換；**按下去當下就存造型，飛行只是演的**；要飛回的格子在沒開著的那一頁時改成飛進那一頁的分頁鈕。戴在哪由 `data.js` 的 `Outfit.all` 決定（新的一律接在後面）；**配件整張圖要留在小熊圖的範圍裡**（小熊貼著螢幕邊時高出去的會被切掉）。加一樣配件要動：`Outfit.all`、`web/assets/outfits/outfit_{id}.png`（配件置中、填滿 512 畫布；2026-12-05 之後新加的用 `python tools/draw-outfits.py` 畫，**白色、很淡的顏色不要用**——格子是奶油色、背景是淡色、這個風格沒有框線，廚師帽就是這樣被換成牛仔帽的）、`Strings` 的 `outfit_{id}`、`tools/prompts.csv`；一頁超過六格之前要先想怎麼分頁（`PAGES`）。**毛色**（`core/fur.js`）：點了全 App 每一隻小熊都換、記在這台裝置（`babyapp.fur`），只念「好好看」、不念顏色名稱。別的顏色不是另外畫的圖：小熊圖載進來之後在 canvas 上只把「毛」的像素換掉（奶油色的肚子和嘴、眼睛、蜂蜜罐不動），走 `assets.js` 的「加工過的圖」（路徑寫成 `~fur=pink~mascot/mascot_idle.png`，快取與上限照舊）；同時常駐的只有現在這個毛色的十張。**認毛的門檻是照現在這五張圖的顏色訂的（毛 ≈ #f8d144），換了小熊圖要重量**；不給藍色（跟罐子糊在一起）也不給白色（跟肚子糊在一起）。身體卡那組卡片上的小熊不會跟著換色。規格 `docs/specs/2026-11-17-紙娃娃頭上配件.md`（第一版）、`docs/specs/2026-12-05-換裝配件與毛色.md`，研究 `docs/research/2026-12-04-吉祥物與服裝選擇.md`。
  - `site`（工地）：三台工程車各佔一條區域，手指一按那台車就把一個動作做完——推土機把土推進土山再倒車、吊車把箱子吊到另一邊（再點吊回來）、挖土機伸出手臂挖一鏟土倒到旁邊的土堆。純沙盒，沒有順序也沒有結尾；動作中再點同一台會被忽略，三台可以同時動。推土機與吊車是卡片那張整張圖，只能整台動；**挖土機切成一層一層**（履帶不動，車身、大臂、小臂、鏟斗各一層，三節各自繞自己的關節轉，三支油壓缸跟著伸縮；大臂畫在車身後面、小臂與鏟斗畫在車身前面）。那八張圖是 `python tools/site-digger-layers.py` 從卡片圖 `web/assets/cards/construction_excavator.png` 切出來的；**關節、插銷、鏟斗口的位置是一組從 1024 的圖上量的像素，`screens/site.js` 和那支工具裡各有一份，要一起改**，換了挖土機的圖兩邊都要重量。區域裡的位置以「S＝區域的高＝車子邊長」為單位，地面線＝0.15 S。規格 `docs/specs/2026-11-18-工地.md`，研究 `docs/research/2026-11-18-操控工程車.md`。
  - `song`（兒歌）：上面一隻大小熊、下面兩排歌，每格一張圖。點一格 → 小熊念歌名 → 旋律響起，小熊每一拍壓一下身體、左右歪頭、每小節第一拍跳，每個音冒一個音符往上飄。**只有旋律，沒有人聲也沒有歌詞**（中文詞的版權查不到；旋律出處在 `docs/素材授權.md`）。一首播完就停、不自動接下一首；播放中再點同一首不重播只給反應，點另一首就換。九首：小星星 twinkle、王老先生有塊地 farm、兩隻老虎 tigers、划小船 boat、瑪莉有隻小綿羊 lamb、倫敦鐵橋垮下來 bridge、小蜘蛛 spider、生日快樂 birthday、公車輪子轉呀轉 bus。**兩排最多十首**，第十一首要先想版面。歌的清單、順序、音符都在 `core/songbook.js`（寫法：`D4 D4 A4 A4 | B4 B4 A4/2`，`|` 是小節線、`/` 後面是拍數、`R` 休止符；弱起拍的歌第一小節照樣寫滿、前面用休止符墊，再用 `skip` 說開頭幾個整拍不在旋律檔裡）。**音符表跟旋律檔要對得上**，只改一邊拍子會跟聲音錯開——而旋律檔現在沒有工具做（見下面「跟著 Unity 一起拿掉的工具」）。規格 `docs/specs/2026-11-18-兒歌.md`，研究 `docs/research/2026-11-18-兒歌.md`。
- **自己錄的聲音（2026-12-04）**：App 裡每一段聲音都可以換成家長／小孩自己錄的，規則只有一條——**有錄就用錄的，沒錄用內建的**。
  - 兩種存法，都在檔案櫃（`core/store.js`）：**卡片的名字**是 `recordings/{cardId}_{zh|en}.wav`（卡片頁左下的錄音鈕與錄音室都寫這裡），`Card.localizedVoice` 會先看它，所以**每個畫面都自動用錄的**（要內建的那一份用 `card.builtinVoice`）；**其他所有聲音**（叫聲、小熊的話、歌名、配件名稱、介面音效）是 `custom/` ＋素材路徑，由 `core/custom.js` 的 `CustomSounds.resolve(path)` 在播放那一層（`audio.js` 的 `load`）統一換掉——**畫面不用知道這件事，新畫面照常用素材路徑播就會自動套用**。
  - 本來沒有叫聲的卡（兔子、每一種水果）錄了之後就有自己的：`Deck.soundFor(card)` 會回那把鑰匙（`audio/cards/{id}_sound.wav`）。**畫面要拿叫聲一律用 `deck.soundFor(card)`，不要直接讀 `card.sound`**。`sameSound` 在有覆蓋時改比實際會播的檔。
  - `screens/studio.js`（錄音室，設定頁左下進）：五個分類（卡片名稱、叫聲、小熊的話、歌名與配件、音效），一頁十列、底下翻頁；每列：試聽、按住錄、橡皮擦還原，有錄的那列是黃的。中英文各一份，列的與錄的是 App 目前的語言。小熊的話每一列顯示的句子來自 `tools/prompts.csv`（`web-manifest.py` 帶進清單的 `promptText`）。錄音室錄的會先剪掉頭尾空白、太小聲的放大（`Recorder.stop({ tidy: true })`；卡片頁與家人卡照原樣存）。試聽用 `VoiceService.audition`（不看語音／音效開關）。
  - 底下三顆：**備份**（`core/backup.js`：把 `family/`、`recordings/`、`custom/` 包成一個不壓縮的 zip，**按一下就交出去**（2026-12-05）——交出去那一步一定要在點擊的當下，所以畫面一打開就先偷偷包好 `Backup.prepare()`、按下去時 `Backup.run()` 當場交；來不及包好又過了瀏覽器認點擊的時間才會退成「鈕變黃、再按一次」；加到主畫面的 App 走系統的分享選單、瀏覽器分頁是下載）、**還原**（選那個 zip，同名蓋掉、其他不動，完成後整頁重新整理）、**全部清除**（要按兩次；只清錄音，不動家人卡的照片與稱呼）。原本設定頁的「清除錄音」搬到這裡了。
  - **設定頁面板裡有一長條「備份」鈕**（2026-12-05）：寫著照片和錄音備份過了沒、上次是幾天前，有新的還沒備份就變黃（`Backup.status`；刪東西、還原進來的不算新的），按一下直接備份，不用進錄音室；這台上沒有照片也沒有錄音時不出現。**雲端同步沒有做**：討論過 Google 雲端硬碟與「家庭代碼＋Cloudflare」，使用者選了先不上雲端（照片和錄音繼續只留在平板上），不要自己加。
  - 兒歌旋律沒有開放錄（要跟拍子對齊）。
- **家人相片卡、錄音、離線**：照片與所有錄音存在平板本機的瀏覽器裡（IndexedDB，用 `local:名字#版本` 這種路徑跟一般素材走同一條路），不用帳號、不上傳。8 個槽位：前四格固定（爸爸、媽媽、阿公、阿嬤，有內建稱呼語音 `audio/prompts/family_*`），後四格自訂、一定要錄音才能玩。家人卡只出現在選主題頁與拼圖的主題面板，不進找一找／配對。錄音鈕只在 HTTPS／localhost 才出現（區網 `http://` 拿不到麥克風）。離線是 `web/sw.js`（樣板，清單是空的）＋ `tools/web-pack.py` 打包時填進每個檔的指紋：安裝只抓核心，其他的背景慢慢存。細節在 web/README.md。舊的規格 `docs/specs/2026-11-05-家人相片卡.md` 講的是 Unity 版（NativeGallery），網頁版不適用的部分直接略過。
- 幾個刻意的做法：字體用系統的黑體；直拿平板時整個畫面轉 90 度；圓角底圖與圓形是 Pixi 當場畫的；畫畫的筆畫是 canvas 畫的圓頭線。

## 跟著 Unity 一起拿掉的工具（現在沒有替代品）

以前這些是 Unity Editor 裡的程式，產出的檔都還在 `web/assets/` 裡照常用，但**要再做新的就沒有工具了**，需要時得先用 Python 重寫一支（舊的 C# 在 `unity-final` 標籤的 `Assets/BabyApp/Scripts/Editor/` 可以參考）：

- **兒歌的旋律合成**（`BabyAppSongSynth`：照音符表合成木琴音色的單音旋律，22050 Hz 單聲道、整首 -20 LUFS、開頭留 0.10 秒）。沒有它就不能加歌、改音符。
- **介面音效合成**（`BabyAppSfxGenerator`：六個木頭聲 `sfx_{tap,page,door,correct,chew,bloop}`）。要換成實物錄音就丟同名的檔。
- **程式畫的圖**（`BabyAppUiSprites`：介面圖示 `icon_*`、顏色卡的色球、形狀卡的色塊、原本六樣配件、背景的色塊與雲／泡泡／星星、工地的土堆／木箱／吊鉤、幾張兒歌的圖）。要改樣子得另外畫或重寫。**配件已經有替代品**：`tools/draw-outfits.py`（純 Python，用「到邊緣的距離」畫圓、圓角方塊、多邊形這些平塗色塊，自己寫 PNG；只管 2026-12-05 之後新加的配件，不會動原本六張），要畫別種圖可以拿它當底。
- **把叫聲音量調成一致**（`BabyAppSoundLevel`：量響度（BS.1770 的 K 加權＋閘門，**不是 RMS**——同樣的 RMS，低沉的引擎聲聽起來比鳥叫小聲很多）、調到 -19 LUFS、只留開頭 2.6 秒、存成單聲道 16-bit `.wav`）與**從長錄音裡剪出最大聲的 2.6 秒**（以前借 Unity 解碼；這台沒有 ffmpeg）。丟新叫聲之前要先有這兩樣的替代品，不然會忽大忽小、或開頭是靜音。
- **自動檢查：每個畫面點一輪**（`BabyAppSmokeTest`）。網頁版只有手動用 `?debug` 看 `errors`。
- **素材檢查**（`BabyAppAssetCheck`）只有一部分搬進 `tools/web-manifest.py`（缺圖、缺語音、檔名打錯、同名兩個檔、缺台詞檔）；**沒搬的**：叫聲開頭 2.5 秒太小聲、叫聲彼此差超過 1.5 dB、語音檔幾乎是空的、旋律檔跟音符表對不對得上。

## 素材現況

- 主題 8 組共 77 張卡，全部有圖、有中英文名稱語音：動物 12、水果 12、交通工具 11、工程車 8、顏色 8（程式畫的色球；卡片頁上是整張卡填滿那個顏色）、生活用品 10、身體 8（小熊指著該部位）、形狀 8（程式畫的平塗色塊）。封面只有動物、水果、交通工具、工程車四張。已知問題：`cards/color_red.png` 只在角落有一段紅色的弧，選主題頁「顏色」那格的封面怪怪的。
- **圖是 Pok Pok 風（平塗色塊、無框線、無陰影，見 `docs/research/2026-11-12-PokPok風格.md` 第 9 節）**，Gemini 生成並去背。之後要補圖一樣整組換齊才放進 `web/assets/`，不要一組裡兩種風格。Subject 與角色設定在 `docs/AI圖片生成指南.md`；身體卡在無框線風格下黃手疊在黃臉上會看不見，所以指定「疊在身上的手臂用深一階的蜂蜜黃 #e9b93a」。
- 叫聲：30 個來自 Wikimedia Commons（出處在 `docs/素材授權.md`），全部是單聲道 `.wav`、調到 -19 LUFS（跟名稱語音差不多大聲）。卡車＝柴油引擎、消防車＝消防鐘。工程車六台有各自的聲音，水泥攪拌車與壓路機共用柴油引擎聲（跟卡車是同一段，檔案內容一模一樣，找一找才認得出是同一個聲音）；水果整組共用一個聲音；兔子沒叫聲。**App 只播叫聲的前 2.5 秒**，所以最有特色的那段一定要在檔案開頭。吊車是很低的轟隆聲，在沒有低音的平板喇叭上可能偏小聲——量法的極限，要改只能換錄音。**Commons 下載的 `.ogg` 可能帶一條 Ogg Skeleton 軌**（`file 檔.ogg` 顯示 `Skeleton v4.0`），以前 Unity 解不出來；瀏覽器解不解得出來沒試過，保險起見用 `python tools/ogg-strip-skeleton.py 來源.ogg 輸出.ogg` 拿掉。**從 Wikimedia 下載檔案**：`upload.wikimedia.org` 會用 HTTP 429 擋掉沒有在 User-Agent 留聯絡方式的程式；Claude 不能自己把使用者的信箱放進請求，所以要請使用者自己在終端機設 `$env:UA_CONTACT` 再跑下載腳本，或請使用者用瀏覽器下載後放進 `tools/gemini-incoming/`。
- 名稱語音與小熊台詞（**Azure AI Speech**）：**中文 `zh-TW-HsiaoYuNeural`（曉雨，真正的台灣聲音）、語速 -5%、音高 +12%、沒有情緒風格**；英文 `en-US-AnaNeural`（Ana，美國小女孩的聲音）、語速 -5%、音高 +0%、沒有情緒風格（2026-12-04 換的：之前是曉曉 multilingual 包 `en-US` 加 cheerful 1.5，使用者說拼圖、餵小熊、換裝、兒歌那些感嘆句「發音或語氣怪」，聽了五種試聽 `tools/azure-trial/english/` 之後選了 Ana；113 個英文檔整批重做過）。中文的來龍去脈：使用者要「再高亢、開心、活潑一點」，先選了曉曉 cheerful 包 `zh-TW`，實際聽了之後說「想要台灣腔」——**multilingual 聲音包 zh-TW 只是換用字讀音，腔調還是大陸的，使用者聽得出來，不要再拿它當台灣腔**。台灣語系的聲音只有曉雨、曉臻、雲哲（男聲），都沒有情緒風格；`zh-TW-HsiaoChen:DragonLatestNeural` 是唯一會講英文的台灣聲音。四種台灣聲音的試聽檔在 `tools/azure-trial/taiwan/`（T1 曉雨 +12%＝現行、T2 曉雨 +20%、T3 曉臻 +12%、T4 曉臻新一代含英文），等使用者聽完決定要不要換。**現行這一套就是工具的預設值**：`python tools/make-voices-azure.py --cards --prompts`（`--only shape_` 只做某個前綴、`--lang zh`／`en` 只做一種語言、`--trial` 試聽），寫到 `web/assets/audio/{cards,prompts}/`，**會蓋掉同名檔**；平常不要帶 `--voice`／`--pitch`／`--style`。金鑰放 `tools/azure.key`（已 gitignore；不要印出來）；資源是 Free F0 層，商用授權不明，**發佈前改 S0 重跑一次整批**。台詞清單 `tools/prompts.csv`，有逗號的句子要加引號。
- 吉祥物：五張蜂蜜小熊（`web/assets/mascot/`），五張表情圖的頭要在同一個位置（配件才戴得準）。
- 去白底：`python tools/knockout-white.py 圖.png ...`（純 Python，從四邊淹白、邊緣半透明）。主體包住的白洞加 `--holes`（只給「純白一定是背景」的圖用，有白色反光或白肚子的圖不要加）。**卡片圖放到白色以外的底上，被主體包住的白洞會露出來**：挖土機、推土機、吊車三張已經用 `--holes` 挖過，其他五張工程車還沒，要拿到別的底色上用之前先挖。白色主體生圖時要寫 `cream-white body (warm cream #f3eedf, not pure white)`，不然去背會把車身一起淹掉。
- 兒歌：`audio/songs/melody_{id}.wav` 九首（程式合成的木琴單音旋律，每首 25～37 秒），圖在 `web/assets/songs/`，歌名語音 `audio/prompts/song_{id}{,_en}.wav`。驗過「旋律檔跟音符表一致」（九首 499 個音的音高與起音時間），但音符表本身是不是那首歌要用耳朵聽（王老先生中段、小蜘蛛的長音接弱起最沒把握）。
- `web/assets/ui/` 裡的 `roundrect.png`、`circle.png` 是 Unity 版留下來的，網頁版自己畫圓角與圓，沒有用到。
- 發佈前要處理：The Wheels on the Bus 的旋律版權（見 `docs/素材授權.md`，確認不了就把那首拿掉）、CC BY 與 CC BY-SA 標註（挖土機、推土機等幾個叫聲是 BY-SA，剪過的檔要註明有改動）、Azure 語音用 S0 重跑、隱私說明誠實寫（家人照片與錄音是兒童相關內容，只存本機）。線上那一份在這些處理完之前只給家人用。

## 用 Gemini 批次生圖（用使用者的 Chrome，不用內建瀏覽器）

**走 Claude in Chrome（`mcp__claude-in-chrome__*`），不要走內建瀏覽器。** 內建瀏覽器的路全試過了，都死（每個下載跳一次「另存新檔」、沒有檔案權限、剪貼簿被拒、圖沒有公開 URL）。使用者的 Chrome 則零點擊：網頁觸發的下載直接落地、檔名照 `a.download`。

流程：`list_connected_browsers` 先認清哪台是**這台電腦**（`onThisComputer: true`；使用者另一台電腦的 Chrome 也會連著，選錯檔案會存到那台去）→ `select_browser` → `tabs_context_mcp` → 開 gemini.google.com/app →「+」→「建立圖像」→ 貼 prompt → Enter。生好的圖在頁面上是 `blob:` 的 `<img>`，用 javascript_tool 畫到 canvas → `toBlob` → `<a download="animal_dog.png">`，檔案落在那個 Chrome 設定檔的下載資料夾（Profile 1 是桌面），再 `mv` 進 `tools/gemini-incoming/`（gitignored）→ `python tools/knockout-white.py` 在副本上去背 → cp 進 `web/assets/cards/` → 跑 `python tools/web-manifest.py`。

**節奏（會咬人）**：一張 ~40～65 秒。**圖還沒出現就送下一句，前一句的回覆會變成空的**，之後那個對話就壞了；所以每送一句就輪詢 `img` 數量（naturalWidth ≥ 512、排除 gstatic）確認多了一張才送下一句，一句最多等 ~2 分鐘，沒圖就重送同一句一次。輪詢放在頁面 JS 裡等，**單次 `javascript_tool` 超過 45 秒會 CDP 逾時**，所以一次最多等 38 秒、多叫幾次。每一組卡用**新對話**，第一句貼完整風格段落 + 主體，之後只貼「Same style exactly (flat hand-cut paper, solid fills, NO outlines, …). Subject: …」。**模式要是「4 Hydrogen」**：額度用完後 Gemini 會自己切到「3.5 Flash-Lite」，隔天也不會切回來，Flash-Lite 畫出來是另一套。一次 browser_batch 最多 25 個動作；視窗窄時用 `find` 拿 ref 而不是座標。**額度**每天不一樣（15～30 張），回「I can create more images as soon as your limit resets」＝今天沒了。**下載會被 Chrome 鎖**：同一個分頁連續用 JS 觸發幾次下載後，Chrome 會整個分頁靜默擋掉（`a.click()` 照樣回成功、檔案不落地）；被鎖的分頁救不回來，要開新分頁重新載入同一個對話。避開的做法是讓下載發生在真的點擊裡：先 `toBlob` 把圖備好、掛一個一次性的 `pointerdown` 監聽在裡面 `a.click()`，再用 `computer` 點一下輸入框。輸入框的位置每次用 JS 量，不要用寫死的座標（點到圖片會打開圖片編輯器，之後打的字全進了編輯器）；送出後要驗 `user-query` 的數量有加一。分頁在背景時 `screenshot` 會 CDP 逾時，改用 JS 讀 DOM。

`tools/gen-images.py`（Gemini API 版）是更早的東西，裡面的風格段落還是舊的粗框線風格，要用之前得先改成現在的風格。

## 待辦 / 想法

- **在 iPad 上實測**（最優先，全部只在電腦的瀏覽器裡驗過）：麥克風、選照片、離線、直拿、瀏海、效能（四個半透明大色塊＋八顆泡泡的 overdraw）；Safari 分頁裡設定頁有沒有出現「加到主畫面」那一條、從主畫面開之後有沒有消失；**先在 Safari 放的照片和錄音，加到主畫面之後看不看得到**（文章說兩邊的儲存是分開的，沒實測，說明頁目前寫成「建議先加好再放」）；長按提示晃的幅度會不會太明顯、小孩會不會覺得好玩一直敲。
- **補回跟著 Unity 拿掉的工具**（見上面那一節），照需要的順序：要加歌 → 旋律合成；要丟新叫聲 → 音量與剪輯；想要改完程式能一鍵檢查 → 每個畫面點一輪。
- **首頁滿了**：十一格（4×3），第 12 格在 iPad 上會撞到小熊。再加任何玩法之前要先想首頁怎麼分層（`docs/research/2026-11-16-入口到學習內容總覽.md` 裡的「房間」做法）。
- 拼圖第二階段：整張場景的圖（好幾台車在同一張風景裡，要另外生圖）、16 片在平板上每片大概 1.5 公分會不會太小要實機看。
- 紙娃娃第二階段：別的動物（每隻五張表情圖、頭要跟小熊對齊）、身體的衣服（五張小熊圖姿勢都不同，要每個姿勢各畫一套或重畫成分層的小熊）、配件換成 AI 畫的圖、全部脫掉的按鈕。等使用者與小孩看過再調的：十一樣配件戴起來的位置（尤其 think、sleep 兩個表情，surprised 張開的嘴配鬍子）、五種毛色的色碼、深色毛（可可）外圍那一圈去背留下的淡邊要不要處理、iPad 上換毛色算圖會不會頓一下。
- 工地第二階段：挖土機整個上半身轉向（側面圖做不到）、其他五台車（壓路機用整張圖就做得到；砂石車、鏟裝機、堆高機要分層）、「蓋好了」的收尾、倒車嗶嗶這類專屬音效。吊車圖上本來就畫了一個鉤子，箱子只能從它底下再垂一條繩去吊，只吊得起約 0.11 S，要重畫才解得掉。
- 兒歌第二階段：伴奏（每小節一個低音）、更多歌（旋律確認是公有領域的才加；只剩一格。The Wheels on the Bus 是使用者指定要加的，旋律的版權列在發佈前要處理）、家長錄歌聲、王老先生唱到哪隻動物就跳出那張卡。等使用者聽過再定的預設：點歌先念歌名、播完不接下一首、再點同一首不重播、兩隻老虎的英文名用 "Are You Sleeping"。
- 會動的背景：等使用者看過再調泡泡的數量、大小、速度；還沒做的有每個畫面自己主題的小場景、跟著系統的「減少動態」設定、三種飄浮物各自的聲音。
- 餵小熊第二階段：非水果的食物、小熊張大嘴／摸肚子的新圖、不喜歡吃的反應。
- 自己錄的聲音第二階段：在 iPad 上實測（錄出來的音量與剪頭尾的門檻、主畫面 App 的分享選單存得了備份檔嗎、存好之後設定頁那一條會不會變回「備份過了」（要分享選單有回報才會）、從「檔案」選得回來嗎）、錄音室可以直接切語言不用回設定、備份順便帶設定與造型。
- 家人相片卡第二階段：家人卡進找一找／配對（拼圖已經有了，2026-12-03）、自訂槽打字取名、超過 8 格；選完照片有一秒左右沒反應、錄音鈕按下去零點幾秒後才變紅，可以補個過場。
- 還在等使用者回的：台灣聲音 T1～T4 要不要換、產圖要走哪條路（Gemini 網頁／API 金鑰／別家）。

## 語言

對使用者一律繁體中文、口語一點；程式註解繁中；識別字英文。
