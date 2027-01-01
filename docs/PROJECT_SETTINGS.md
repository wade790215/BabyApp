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

## 會寫檔的工具、對外的動作、不該進版控的東西

- **會寫檔的工具**（planner 不跑；evaluator 只能跑上面寫明的 `web-manifest.py`）：`tools/web-manifest.py`、`tools/web-pack.py`、`tools/make-voices-azure.py`、`tools/make-voices-gemini.py`、`tools/bear-rig.py`、`tools/machine-rig.py`、`tools/doll-rig.py`、`tools/paper-scenes.py`、`tools/draw-*.py`。要知道素材狀況就直接讀 `web/assets/manifest.json`。**`tools/web-serve.py` 平常不寫檔，但有人打雲端同步的 API（`/api/sync/v1/…`）時會寫 `Builds/sync-fake/`**（假後端的資料：加密過的東西，路徑就是線上 R2 的 key；`--sync-dir` 可以換地方、`--no-sync` 整個不開；`Builds/` 不進版控）。
- **對外的動作**（要使用者同意）：`tools\web-deploy.cmd`（上傳到 Cloudflare Pages——要放上網路才算交付的改動，使用者沒說要放就先問）、`git push`、會花額度的語音／圖片 API。線上網址不寫進任何檔案或 commit 訊息。
- **不該進版控的東西**：`tools/azure.key`、`tools/gemini.key`、`tools/cloudflare-project.txt`、`.claude/launch.json`、`.claude/settings.local.json`，以及任何檔案或 commit 訊息裡的線上網址（`pages.dev`）。

## 這份設定的來歷

- 2026-11-05 第一次用完整的驗收回報格式試跑（「驗收本輪 6 筆 commit」：21 項條件 18 PASS、1 NOT_RUN、2 項升級，抓出一筆 commit message 沒說明的夾帶改動）。
- 2026-12-03 專案改成只有網頁版：驗收命令從 Unity 的選單與 Console 換成瀏覽器 `?debug` 的 `window.__babyapp.errors` ＋ `tools/web-manifest.py`／`web-pack.py` 的輸出。
- 2026-12-11 流程和三個角色抽成公版（跟別的專案共用），BabyApp 自己的事集中到這一份。知識庫流程沒有啟用（專案沒有知識庫）。
