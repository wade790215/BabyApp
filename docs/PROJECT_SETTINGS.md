# BabyApp 的流程設定

> 流程本身是公版的（`docs/DEVELOPMENT_WORKFLOW.md`，跟別的專案共用，不要在這裡改）；**這一份是 BabyApp 自己的**，researcher／planner／evaluator 開工前都會讀。

## 基本設定

| 設定 | BabyApp 的值 |
|---|---|
| 專案入口／主要指引 | `CLAUDE.md`（每次對話自動載入；鐵律、怎麼跑、程式地圖、素材現況） |
| 專案技術與修改規則 | `CLAUDE.md` 的「鐵律」一節；程式怎麼寫在 `web/README.md` |
| 知識來源與搜尋順序 | `CLAUDE.md` → `README.md` 與 `docs/`（素材授權、語音素材指南、AI圖片生成指南）→ `web/README.md` → 程式碼本身（`web/src`）與 `tools/CardManifest.csv` → 外部資料／模型一般知識。沒有獨立知識庫。 |
| 研究報告落點 | `docs/research/<日期>-<主題>.md`；討論結論（採用哪個選項、為什麼不採用其他的）補寫在同一份報告最後的「決定」一節。 |
| 規格／計畫落點 | 小任務：直接在對話裡列出方案與驗收條件再動手。大任務（跨多個畫面、改資料格式、整批素材）：寫到 `docs/specs/<日期>-<主題>.md`，做完後把結論併回 `CLAUDE.md`／`web/README.md`，規格檔留作紀錄。 |
| 實作或文件產出落點 | 程式：`web/src/{core,shell,modules/年齡組}`（誰可以引用誰看 `web/src/modules/index.js`）；素材：`web/assets/`（唯一的一份，進版控；`manifest.json` 只由 `tools/web-manifest.py` 寫）；卡片內容：`tools/CardManifest.csv`；工具腳本：`tools/`；文件：`docs/`。 |
| 等使用者決定的事記在哪 | `docs/等使用者決定.md` |
| 需要人工處理的阻塞事項 | 直接在對話裡問使用者；下載檔案、刪除檔案、用使用者的帳號操作網站（Gemini 等）一律先問。 |
| Generator 重試上限 | 3 |
| Planner 回退上限 | 2 |

這是一個人的專案：小任務由同一個對話依序扮演各個角色，大任務（跨多個畫面的新功能、改資料格式、整批素材）才把 Planner 與 Evaluator 獨立出去。

## 驗收

- **Claude 自己驗到「開得起來、走過改到的畫面沒有錯誤」**：`python tools/web-serve.py`（或內建瀏覽器的 `babyapp-web`）開 `http://localhost:8137/?debug`，真的點進改到的畫面（不是只呼叫 `app.show`）、把點得到的東西點過，再讀 `window.__babyapp.errors`——要是空陣列。它只證明「走過的地方沒有丟錯誤」，走了哪些畫面、點了什麼要寫清楚。用內建瀏覽器驗的幾個坑寫在 `CLAUDE.md` 的「怎麼跑、怎麼檢查」。
- **改了素材、`tools/CardManifest.csv` 或 `tools/prompts.csv`**：`python tools/web-manifest.py` 的輸出要是「沒有發現沒接上的東西」。沒跑的話網頁版看到的還是舊清單。
- **要上線的**：`python tools/web-pack.py` 的輸出（幾個檔、離線清單幾個）。
- Claude 還驗得到：檔案存在、尺寸正確、去背正確；「畫面上有哪些東西、在哪裡」（讀 `app.screens` 的 Node 與各畫面的除錯物件，例如 `layout().problems`）。
- **只有人能驗的**（永遠 NOT_RUN，要寫成「在哪一頁、按什麼、應該看到／聽到什麼」）：畫面長這樣、聲音聽起來對、動起來順不順；實機（iPad、Android）上的行為沒有實機就是 NOT_RUN。
- **Evaluator 可以跑的命令**：`git`、`grep`、`node --check`（寫法見下面「語法檢查」）、唯讀的 `node -e`／`python -B` 小腳本（產生 `tools/__pycache__` 的話刪掉）。`python tools/web-manifest.py` 可以跑——它會重寫 `web/assets/manifest.json`，素材沒變的話內容不會變；跑完用 `git status --porcelain web/assets/manifest.json` 確認，有變就照實回報（代表實作者改了素材卻沒跑它）。**雲端同步的測試也可以跑**：`node tools/sync-test.mjs`（`crypto` 加密和家庭代碼、`--worker` 後端那支 `web/_worker.js` 配記憶體裡的假 R2；兩組都不寫任何檔、不連網路），最後一行要是「全部通過」。`node tools/sync-test.mjs --api http://localhost:埠` 是對本機的假後端跑同一套 API 測試——它會讓那支 `web-serve.py` 在假後端的資料夾裡寫檔（測試自己建的家庭跑完會刪掉，只留下當天的計數），所以只有實作者已經把假後端開在一個測試用的資料夾時才跑；**不要對線上的網址跑**（那要使用者同意，而且會用掉當天建立家庭的次數）。
- **三四年級（`grade34`）的測試**（純 Node，不寫檔、不連網，Evaluator 可以跑；三支的結束碼都要是 0）：
  - `node web/src/modules/grade34/test/logic-test.mjs`：遊戲規則和存檔的邏輯；最後一行要是「全部通過（…項）」。
  - `node web/src/modules/grade34/test/song-test.mjs`：音樂遊戲的曲譜、播放、跟彈規則；最後一行要是「全部通過（…項）」。
  - `node tools/song-check.mjs`：每首曲子跟 `tools/songs/` 的第二份逐音比；最後一行要是「沒有問題（…首）」、沒有打 ✗ 的（「提醒：」開頭的不算錯）。
- **三四年級的營地檢查**：`node tools/g34-camp-check.mjs` 最後印「都過了。」、結束碼 0（走哪些寫在那支檔開頭；整份約 35 分鐘，`--only 段名` 只走幾段，`--size 1024x768` 換螢幕，`--shots` 只能給相對路徑）。它會開看不到視窗的瀏覽器、自己開本機伺服器，在它自己那一份的 `Builds/` 放暫存檔。**Evaluator 可以跑**（2027-01-01 使用者同意），條件：在乾淨的副本上跑（它用的是自己所在那一份的 `web/`，不是專案資料夾的），不要在專案資料夾裡跑；一次只開一個瀏覽器，上一個結束才開下一個；只停自己開的行程；副本和記錄放暫存資料夾，回報裡寫出放在哪、多大。實作者一樣可以跑、附上輸出。
- **自動走一遍**：`node tools/web-check.mjs` 最後印「都過了。」（走哪些寫在那支檔開頭）；改共用的程式要先 `--save`、改完 `--against` 比對。它會開本機伺服器和看不到視窗的瀏覽器、在 `Builds/` 放暫存檔，所以 Evaluator 不跑，由實作者跑、附上輸出。
- **語法檢查**：`node --check --input-type=module - < web/src/…/檔.js`（用 Bash）。**不要寫 `node --check 檔.js`**：這個專案的檔是 ES module，那樣寫語法錯了也回 0、什麼都不印（2026-12-23 發現的；在那之前的「node --check 全過」都不算數）。
- **新東西要接幾處**：新畫面三處——`web/src/modules/age2-4/screens/xxx.js`（export `create(parent, app)`）、`web/src/modules/age2-4/index.js` 的 `screens`、入口（首頁某一個房間的場景裡的一樣東西：`web/src/modules/age2-4/homerooms.js` 那一間的 `things` 加一筆 `go`，圖要用 `python tools/paper-scenes.py home 房間` 畫；卡片類的是選主題頁的書櫃，自動多一本書。**沒有格子選單頁了**，2026-12-14 拿掉的）。回家鈕叫 `app.goHome()`。少一處就是「有程式但進不去」。自由玩的畫面還要在同一支 `index.js` 的 `freePlay` 加一行。
- 檔案事實的例子：某張卡有沒有圖，查 `web/assets/manifest.json` 裡那張卡的 `image` 是不是 `null`。

### 試用與診斷怎麼跑（Tester、Debugger）

**開起來**：在背景跑 `python tools/web-serve.py 8150 --no-sync`（埠自己挑沒人用的；8137 常常是使用者自己開著的，8139、8141～8143 是畫圖工具的），開 `http://localhost:8150/?debug`。`--no-sync` 就完全不寫檔；要試雲端同步才拿掉，並加 `--sync-dir <暫存資料夾>`。測完只關自己開的。

**看畫面和錯誤**（三種，挑手上有的；都用全新的瀏覽器設定檔，才是「第一次用」的樣子）：

| 方式 | 怎麼做 | 看得到什麼 |
|---|---|---|
| 內建瀏覽器 | `.claude/launch.json` 的 `babyapp-web`（只在使用者的電腦上有），或直接開上面的網址 | 能點、能截圖、能讀 Console。幾個坑（面板要顯示、拖曳要自己發事件…）在 `CLAUDE.md`「怎麼跑、怎麼檢查」 |
| Playwright（環境裡已經有才用，雲端容器有；**不要為了它在專案裡裝套件**） | 腳本放系統暫存區：`page.goto` → 等約 6 秒 → `page.mouse.click`／按住 → `page.screenshot`、`page.evaluate(() => __babyapp.errors)` | 能照順序操作。2026-12-25 在雲端容器試過：客廳點書櫃進選主題頁、長按家回首頁都會動 |
| 只要一張圖 | `chrome --headless=new --user-data-dir=<暫存資料夾> --window-size=1600,900 --virtual-time-budget=15000 --screenshot=<暫存>/a.png "http://localhost:8150/?debug&show=find"`（容器裡要多 `--no-sandbox`） | 某個畫面剛打開的樣子，不能操作。在雲端容器試過；使用者的 Windows 上還沒試過（待確認） |

- **錯誤清單**是 `window.__babyapp.errors`，要是 `[]`；加了 `?debug`，錯誤也會印在畫面底下。版面用各畫面的 `layout().problems`（物件叫什麼查 `web/README.md`「怎麼檢查」，例如首頁是 `__babyapp.app.screens.home.room`）。
- **至少兩種大小**：1600×900 和 1024×768（iPad 的 4:3）。改到場景或首頁再加一個手機比例 844×390。
- **Tester 的走法**：從客廳開始，不要用 `?show=` 跳（那是給截圖和診斷用的）。扮的是**不認字的 2～4 歲小孩**：只看圖、亂點、連點、點到一半跑掉、放著不動。要找座標時 `home.room.center('bookshelf')` 會回那樣東西在螢幕上的位置，入口有哪些看 `home.room.entrances`。回家鈕要**長按**，點一下只會晃，這是故意的。另外扮一次**家長**：長按齒輪 → 說明 → 設定 → 錄音室／家人卡。
- **回到第一次用的狀態**：換一個新的設定檔，或清掉這個網址的 localStorage（`babyapp.*`）和 IndexedDB（`babyapp`、`babyapp-sync`）。只清自己開的測試瀏覽器，不要動使用者平常用的那一個——裡面可能有家人照片和錄音。
- **Debugger 可以跑**：上面「Evaluator 可以跑的命令」全部，加上 `node tools/doll-test.mjs`、`node tools/skel2d-check.mjs`（都只讀；後者可能要好幾分鐘），以及 `node tools/web-check.mjs --only rooms`（或 `books`、`routines`、`grownups`）——它只在 `Builds/` 放暫存檔和出錯當下的截圖（`Builds/web-check-shots/`）。**一次跑一段**：2026-12-25 四段同時跑，`grownups` 假失敗了一次，單獨跑就過。
- **縮小範圍用的網址參數**：`?noskel` 關掉盆栽、花、樹的骨架動畫；`?debug&nostore` 假裝裝置的檔案櫃打不開；`?sw` 測離線（要先打包，見 `web/README.md`「離線」）。
- **在電腦上試不出來的**：iPad 的 Safari、真的麥克風和選照片、離線能放多久、記憶體。遇到「只有平板上會」的 bug，要使用者照著步驟試，問設定頁右下角的版本號。

## 硬限制（不是可取捨的方案）

完整的在 `CLAUDE.md` 的「鐵律」；planner 最容易踩到的：

- **沒有分數、計時、關卡、答錯懲罰。** 選錯不是錯：那張淡掉、對的亮起來、小熊說「在這裡！」。目標 2～4 歲（2026-12-23 改），**每個玩法最簡單的那一檔要過「2～3 歲」這一關**，難一點的那一檔給 3～4 歲；每個動作 100ms 內要有反應。
- **按鈕用圖示不用字**，小孩不認字。文字只給家長看。
- **沒有建置步驟、沒有 npm**：`web/` 就是整個網站（ES modules ＋ 直接放進來的 PixiJS）。不要提議加打包工具、框架或套件；真的需要時列成要使用者裁決的事項。
- **素材靠檔名接線**，都在 `web/assets/`；卡片內容只改 `tools/CardManifest.csv`。改了素材或清單要跑 `python tools/web-manifest.py`，方案裡要寫明。
- **版面用錨點百分比**，不用固定像素（`web/src/core/ui.js` 的 `anchor`、`evenStrip`、`responsiveGrid`、`centeredRows`）。先讀 `web/README.md` 的對照表與「要記得的事」。
- 介面文字走 `Strings.get(key)`（`core/strings.js`，中英各一），小熊台詞走 `Prompts`（`core/data.js`；加進 `tools/prompts.csv`（中英各一列）再做語音：`python tools/make-voices-gemini.py --prompts --only <前綴>`（中英文一起，先到暫存區）再同一行加 `--apply`，再跑 `web-manifest.py`）。
- **有幾樣東西現在沒有工具做**（兒歌旋律、介面音效、一部分程式畫的圖、叫聲的音量與剪輯——以前是 Unity 做的，見 `CLAUDE.md`「跟著 Unity 一起拿掉的工具」）。方案如果需要其中一樣，要把「先重寫那支工具」列成步驟。
- 程式風格：繁中註解、英文識別字、一個畫面一個檔。改共用模組（尤其 `ui.js`、`VoiceService`、`Prompts`、`AppSettings`、`Strings`）或資料格式（CSV 欄位、`manifest.json` 的結構、存在裝置上的設定／照片／錄音）要列出相依方。

查證 API：不要憑記憶寫 PixiJS 8 的 API（v7 以前的寫法很多已經不能用）。這個專案幾乎不直接碰 Pixi，畫面都是用 `web/src/core/ui.js` 的積木寫的——先在 `ui.js` 裡找有沒有現成的，真的要用 Pixi 的東西就到 `web/vendor/pixi.min.mjs` 裡 grep 確認名字存在。瀏覽器的 API（Web Audio、IndexedDB、MediaRecorder、Service Worker）在 iPad 的 Safari 上行為常常不一樣，沒把握的列成風險。

## 研究

- **目標使用者**：**2～4 歲**（2026-12-23 從 2～3 歲放寬），只看這個年齡層真的在用的 App；每個玩法最簡單的那一檔還是要給 2～3 歲。
- **優先參考的產品**（依題目挑相關的 4～6 個，不限於此）：
  - 語言／認知：Lingumi、Lingokids、Khan Academy Kids、Duolingo ABC、Endless Alphabet／Endless Reader、Monkey Preschool 系列
  - 開放式遊玩：Sago Mini World、Toca Boca（Toca Kitchen／Toca Life）、Pok Pok Playroom、Dr. Panda
  - 教育機構／公共：PBS Kids Games、Sesame Street、Montessori Preschool（Edoki）、Busy Shapes
  - 台灣／中文圈常見：巧連智、Papumba、寶寶巴士（BabyBus）、小伴龍
- **反面教材**：台灣／中文圈那一組要區分「熱門」與「設計好」——寶寶巴士的廣告與誘導式設計是反面教材，可以列出來當「不要這樣做」。跟鐵律衝突的做法（分數、計時、關卡、答錯懲罰、誘導付費）照樣列，標「不採用（違反鐵律）」。
- **每個產品另外要查的**：
  - 按下去發生什麼：第一次觸碰的回饋、連續亂按的回饋、放著不動多久會有提示
  - 怎麼出題、怎麼處理「選錯」（有沒有錯誤音、紅叉、重來、還是直接引導到對的）
  - 進度與獎勵：有沒有貼紙、星星、關卡、計時；如果有，是給小孩還是給家長看
  - 畫面：一頁幾個可按的東西、按鈕是圖示還是字、有沒有角色帶領、字幕
  - 聲音：旁白語氣、音效密度、背景音樂有無
  - 家長端：設定藏在哪、怎麼防誤觸、有沒有使用統計
  - 這個功能在該 App 裡是免費還是付費牆後面
- **來源**：官方網站／App Store 與 Google Play 的說明與截圖 → 有實際操作描述的評測（Common Sense Media、Educational App Store、家長部落格的逐步描述）→ 影片的文字說明 → 新聞。
- **專家依據去哪裡找**：題目碰到「幾歲適合」「多久一次」「選錯要不要糾正」這類問題，查 AAP（美國兒科學會）、Zero to Three、Common Sense Media 的建議，附來源。
- 呼叫 researcher 時給它：功能一句話、目標年齡、BabyApp 已有的相關東西、已知限制。小孩的個人狀況不要寫進提示（會跟著搜尋送出去）。

## 企劃與質疑

**產品類型**：給 2～4 歲小孩、大人在旁邊的認知學習／自由玩的網頁 App。不是關卡遊戲，也沒有數值平衡要做：Designer 的「數值表」在這裡是**難度檔位、幾個東西、等幾秒、多大**，「驗算」是「最小的小孩一個人點，走不走得完」。

**使用者定過的事**（提案不能繞過去；硬限制那一節的也算）：

- 每個玩法最簡單的那一檔給 2～3 歲；3～4 歲是同一個玩法難一點的那一檔，不是另一套規則，一樣沒有星星、貼紙。
- **沒有格子選單**：入口是首頁某個場景裡的一樣東西。遊戲間九個入口已經滿了，提案要寫放哪一間、還是要多一間。
- 沒有背景音樂；有題目的畫面不放會分心的動態。
- 整個 App 只有一隻小熊；選錯時小熊說「在這裡！」，不說「不對」。出去玩那幾個流程的台詞是小熊講牠自己怎麼做，不叫小孩「不可以」。
- 不存、不計小孩的表現給小孩看。照片和錄音預設只留在裝置上，不用帳號。
- 年齡和難度的提案先看 `docs/specs/2026-12-23-三到四歲擴充.md`；做到一半和還沒定的看 `CLAUDE.md`「待辦／想法」和 `docs/等使用者決定.md`。

**用語**：小熊、客廳／遊戲間／臥室、家門口／幼稚園／商店街／公園／博物館／工地；玩法用畫面上的名字（找一找、聽小熊說…），不用 level、關、得分這些字。寫給小孩聽的句子要短、口語、台灣講法。

**提案放哪**：`docs/design/<日期>-<主題>.md`，討論檔同一個資料夾（公版的預設，2026-12-26 使用者說沒意見；這個資料夾還沒有，第一次寫的時候再建）。

**提案另外要有的章節**（照這個專案以前的規格歸納的）：

1. **小孩會看到什麼**：從哪一間、點哪樣東西進去，到怎麼離開，照順序講一遍。
2. **鐵律對照**：一條一條講怎麼符合。
3. **亂按和不按**：連點、點錯、放著不動時各發生什麼，多久給提示。
4. **2～3 歲與 3～4 歲**：兩檔各是什麼；只有一檔就寫為什麼。
5. **新圖和新台詞**：各幾張、幾句（中英各算一句），哪些要花額度。台詞清單加了、聲音還沒做之前不能上線（`web-pack.py` 會停）。
6. **等使用者和小孩看過再調的**：只有人試過才知道的，列成清單。

**Critic 另外要查的**：

- 拿掉所有的字，不認字的小孩還知道要做什麼嗎？
- 最小的那一檔，兩歲多的小孩手指點得到、拖得動嗎？（場景裡能點的東西，點擊範圍至少 160 單位）
- 有沒有換個名字的分數、計時或懲罰（倒數、集滿、「再試一次」、失望的表情或聲音）？
- 做對之後會不會太吵、太多慶祝，或反過來按了 100ms 內沒反應？
- 說「小孩會學到」的，有沒有來源？研究報告裡沒有證據的就不要寫成事實。
- 有沒有悄悄用到現在沒工具做的東西（兒歌旋律、介面音效、叫聲剪輯和調音量）？
- 新語音要幾天？Gemini 語音一天 100 個請求（`CLAUDE.md`「素材現況」；額度會變，要用時再確認）。
- 會讓舊 iPad 變慢嗎？（多一張 2048 的背景、多一批常駐的圖）

**沒有依據、還沒定的**：會不會正式公開或上架、收不收費（待確認）。提案不要自己假設，碰到就列進「要使用者決定的事」。

## 素材

**風格**：平塗色塊、沒有框線、沒有漸層和陰影，邊緣像手剪的紙。各類拿一件現有的當基準：

| 類別 | 風格基準 | 用什麼做 | 格式、尺寸 | 放哪、檔名 |
|---|---|---|---|---|
| 卡片圖（動物、水果、車、用品） | `web/assets/cards/animal_dog.png` | Gemini（提示詞固定用 `docs/AI圖片生成指南.md` 第 2 節）→ `tools/knockout-white.py` 去白底 | PNG 透明底，1024×1024；現有最大約 360 KB | `web/assets/cards/{cardId}.png` |
| 卡片圖（顏色、身體、字母） | `color_red.png`、`body_ears.png`、`abc_n.png` | `tools/draw-colors.py`、`tools/bear-rig.py`、`tools/draw-abc.py` | PNG，512 或 1024 正方形 | 同上 |
| 封面 | `web/assets/covers/cover_animals.png` | 同卡片圖 | PNG，多半 1024×1024 | `web/assets/covers/cover_{deckId}.png`（可以沒有） |
| 小熊、同學、機械 | `web/assets/mascot/mascot_idle.png` | `tools/bear-rig.py`、`tools/doll-rig.py`、`tools/machine-rig.py` | 工具決定 | `web/assets/{mascot,dolls,site}/` |
| 場景（首頁、出去玩、照顧小熊） | `web/assets/routines/routine_home_living_bg.webp` | `tools/paper-scenes.py`，新地點用 `shots.js` 的 `style: 'flat'` | WebP；背景 2048×1152 | `web/assets/routines/routine_{流程}_{地點}_*.webp` |
| 配件、照顧小熊的工具、入口小圖 | `web/assets/outfits/outfit_cowboy.png`、`web/assets/care/care_syringe.png` | `tools/draw-outfits.py`、`draw-care.py`、`draw-sort.py`、`draw-listen.py` | PNG 透明底，512×512，置中 | `web/assets/{outfits,care,ui}/` |
| 介面圖示 | `web/assets/ui/icon_house.png` | 大部分沒有工具了，要另外畫 | PNG，白色剪影、透明底、256×256 | `web/assets/ui/icon_*.png` |
| 卡名、小熊台詞 | `web/assets/audio/cards/animal_dog.wav` | `tools/make-voices-gemini.py`（中英文都是 Zephyr；大野狼是 Umbriel） | WAV 24 kHz 單聲道 16-bit，-20 LUFS | `web/assets/audio/cards/{cardId}{,_en}.wav`、`audio/prompts/{代號}{,_en}.wav` |
| 叫聲 | `web/assets/audio/cards/animal_duck_sound.wav` | 找錄音，剪輯和調音量目前沒有工具 | WAV 單聲道 16-bit，-19 LUFS，只播前 2.5 秒 | `web/assets/audio/cards/{cardId}_sound.wav` |
| 介面音效、兒歌旋律 | `web/assets/audio/sfx/sfx_tap.wav` | 沒有工具了 | WAV 22050 Hz 單聲道 16-bit | `web/assets/audio/{sfx,songs}/` |

**規矩**：

- 檔名一律小寫，跟代號完全一樣；同一個名字不要放兩種副檔名。
- **一組裡不混兩種畫法**：補圖要整組一致才放進 `web/assets/`。
- 白色和很淡的顏色不要當主色（介面圖示除外，程式會染色；背景是淡色，又沒有框線，會看不見）；白色的東西畫成暖奶油色 `#f3eedf`。小熊和眼睛的顏色照 `tools/paper-scenes/bear.js` 的 `BEAR_COLORS`。
- 卡片圖只有一個主體，置中、佔滿、沒有字，動物不穿衣服不站起來。身體卡和字母卡例外。
- 工具產生的檔（`mascot/`、`dolls/`、`site/mach_*`、`routines/`、`*rig.js`）**不手改、不單獨換一張**；沒改到的也不要順手重畫。
- 台詞先加進 `tools/prompts.csv`（中英各一列，句子有逗號要加引號）。語氣描述整批一模一樣，不要為了一句去改。
- 單檔大小不訂上限（2026-12-26 使用者說沒意見）；上表是現有的樣子。`web/assets/` 現在約 83 MB，新素材會算進離線要存的量。

**哪個說明是舊的**（照上表和工具本身為準）：`docs/AI圖片生成指南.md` 第 5 節寫用 Azure 做卡名語音；`tools/make-voices-gemini.py` 開頭寫英文還是 Azure；`CLAUDE.md` 說 `tools/gen-images.py` 整支還是舊的粗框線畫法，其實 `card` 已經換成現在的，只有 `tile`（入口圖）還是舊的，不要用。

**花錢和下載**：Gemini 產圖、做語音都會用額度，每一批先問使用者；外面的素材先寫清楚來源和授權，由使用者決定要不要下載。產圖以後走 Gemini 網頁還是 API：待確認（`docs/等使用者決定.md` 第 12 條）。

**授權**：每一件外來的或 AI 生成的都要記進 `docs/素材授權.md`。現在用到的外來素材只有 CC0、公有領域、CC BY、CC BY-SA（後兩種要標作者、改過要註明）；別種授權先問使用者。不放現有的角色、商標；歌詞的版權查不到，也不放。已知漏記：ABC 字母卡的公牛、女王（Gemini 生成，原圖在 `tools/abc-art/`）還沒寫進那份。

**做好之後要接的**：跑 `python tools/web-manifest.py`，要印「沒有發現沒接上的東西」。新卡加 `tools/CardManifest.csv`；配件、場景、台詞還要接哪些地方，查 `web/README.md`「寫在兩個地方、要一起改的東西」。

**不進版控的**：`tools/gemini-incoming/`、`tools/gemini-out/`、`tools/gemini-trial/`、`tools/azure-trial/`（原始檔、暫存、試聽），`Builds/` 的對照圖，授權不明的任何東西。

**會寫檔、唯讀角色不能跑的**（除了下面那一節列的）：`tools/gen-images.py`、`tools/knockout-white.py`（直接蓋掉原檔）、`tools/fetch-commons-sounds.py`（還會連外下載）、`tools/ogg-strip-skeleton.py`。

**素材規格放哪**：`docs/assets/<日期>-<主題>.md`（公版的預設，2026-12-26 使用者說沒意見；這個資料夾還沒有，第一次寫的時候再建）。

## 審查

Reviewer 可以跑的命令跟 Evaluator 一樣，再加 `node tools/doll-test.mjs`。除了通用的，**另外要查這個專案特別容易出事的地方**：

1. **安靜地不見**：這個專案很多錯不會丟錯誤。圖沒接上，那張卡直接消失；語音沒接上，小熊只動不說；畫面少接一處，就是「有程式但進不去」。改到素材、台詞、畫面、房間的，接線一處一處對。
2. **寫在兩個地方的東西**：`web/README.md` 那張表逐列看，這次改了哪一邊、另一邊有沒有跟著改（音符表和旋律檔、工具圖和 `tip`、`shots.js` 和 `homerooms.js`…）。工具產生的檔有沒有被手改。
3. **三層的界線**：年齡組只能用 `core/`；`core/` 和 `shell/` 不能引用任何一組。`web-manifest.py` 會擋一般的 import。
4. **已經在別人平板上的資料**：線上有人在用，改了就回不了頭。
   - 設定是 localStorage 的 `babyapp.*`：改名、改值的意思，舊值讀進來會怎樣？壞掉的值有沒有退路？
   - 照片和錄音在 IndexedDB `babyapp`（版本 1），路徑開頭是 `family/`、`recordings/`、`custom/`：改路徑或卡片代號，舊錄音就對不上了。備份檔也用同一組路徑，舊備份要還原得回來。
   - 雲端同步的格式：`web/_worker.js`、`tools/web-serve.py` 的假後端、`tools/sync-test.mjs` 三個要一起改；新舊版會同時存在。本機沒有那個檔**不等於**刪掉了，只有真的刪過才能傳出刪除。
5. **新舊版混在一起**：平板可能跑著舊程式、抓到新的圖。改了既有檔名的圖的尺寸或排法，舊程式拿到會不會變形（小熊重畫時發生過）？
6. **計時和離開畫面**：協程、計時器、飛到一半的東西，離開畫面、連點、拖到一半失焦時有沒有收掉？換題有沒有等小熊講完（`VoiceService.waitForSpeech`），還是猜秒數？
7. **聲音**：叫聲要用 `deck.soundFor(card)`，不直接讀 `card.sound`，不然自己錄的不會播。中文、英文兩種語言都要有。
8. **現成的積木和 Pixi 的坑**：點擊用 `node.onTap`／`onDown`／`listen`，不直接 `node.on('pointertap', …)`；`ui.Node` 上的名字不能撞到 Pixi 的（`setSize`、`_sx`、`_sy`）；彈出面板用 `ui.dismissArea`；回首頁用 `app.goHome()`；版面用錨點，不寫死像素。
9. **舊 iPad**：用到的瀏覽器功能 iPadOS 14 的 Safari 有沒有？麥克風和離線只有 HTTPS 才有。每一格有沒有在配置新物件？圖的快取約 96 MB，常駐的圖不算在內，多了一張大的常駐圖要講。
10. **只抄不改的檔**：`web/src/core/skel2d.js` 的正本在別的專案，一個位元組都不能動（`tools/skel2d.sha256` 比對）；`docs/DEVELOPMENT_WORKFLOW.md`、`docs/SHARED_NOTES.md`、`docs/ROLE_FEEDBACK.md`、`.claude/agents/`、`.claude/skills/` 是公版同步來的。
11. **隱私和外洩**（repo 是公開的）：金鑰、線上網址（`pages.dev`）、儲存桶名稱、家庭代碼、小孩或家人的個人資料，有沒有進到程式、文件、commit 訊息？`.gitignore` 沒有列 `.claude/launch.json` 和 `.claude/settings.local.json`，要自己看有沒有混進來。新加的對外連線送出了什麼？
12. **鐵律**：有沒有分數、計時、懲罰、按鈕上只有字；有沒有偷偷多了 npm、打包工具、外部程式庫。

## 會寫檔的工具、對外的動作、不該進版控的東西

- **會寫檔的工具**（planner 不跑；evaluator 只能跑上面寫明的 `web-manifest.py`）：`tools/web-manifest.py`、`tools/web-pack.py`、`tools/make-voices-azure.py`、`tools/make-voices-gemini.py`、`tools/bear-rig.py`、`tools/machine-rig.py`、`tools/doll-rig.py`、`tools/paper-scenes.py`、`tools/draw-*.py`。要知道素材狀況就直接讀 `web/assets/manifest.json`。**`tools/web-serve.py` 平常不寫檔，但有人打雲端同步的 API（`/api/sync/v1/…`）時會寫 `Builds/sync-fake/`**（假後端的資料：加密過的東西，路徑就是線上 R2 的 key；`--sync-dir` 可以換地方、`--no-sync` 整個不開；`Builds/` 不進版控）。
- **對外的動作**（要使用者同意）：`tools\web-deploy.cmd`（上傳到 Cloudflare Pages——要放上網路才算交付的改動，使用者沒說要放就先問）、`git push`、會花額度的語音／圖片 API。線上網址不寫進任何檔案或 commit 訊息。
- **不該進版控的東西**：`tools/azure.key`、`tools/gemini.key`、`tools/cloudflare-project.txt`、`.claude/launch.json`、`.claude/settings.local.json`，以及任何檔案或 commit 訊息裡的線上網址（`pages.dev`）。

## 這份設定的來歷

- 2026-11-05 第一次用完整的驗收回報格式試跑（「驗收本輪 6 筆 commit」：21 項條件 18 PASS、1 NOT_RUN、2 項升級，抓出一筆 commit message 沒說明的夾帶改動）。
- 2026-12-03 專案改成只有網頁版：驗收命令從 Unity 的選單與 Console 換成瀏覽器 `?debug` 的 `window.__babyapp.errors` ＋ `tools/web-manifest.py`／`web-pack.py` 的輸出。
- 2026-12-11 流程和三個角色抽成公版（跟別的專案共用），BabyApp 自己的事集中到這一份。知識庫流程沒有啟用（專案沒有知識庫）。
- 2026-12-25 照公版範本補上「企劃與質疑」「素材」「審查」三節和「試用與診斷怎麼跑」；沒有依據的標「（待確認）」。
