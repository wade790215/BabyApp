# BabyApp 網頁版（PixiJS）

Unity 那份 App 用 PixiJS 8 重寫的一份，放在瀏覽器裡跑：不用裝、不用 Mac、不用 Xcode，iPad 用 Safari 打開網址就能玩，
「加入主畫面」之後是全螢幕。Unity 那份沒有動，兩邊各自獨立；素材只有一份，在 Unity 專案裡，網頁版用工具同步過來。

## 怎麼跑

```
python tools/web-sync-assets.py     # 把 Unity 的圖和聲音同步到 web/assets/（改了素材或 CSV 之後再跑一次）
python tools/web-serve.py           # 開本機伺服器，預設 http://localhost:8137
```

同一個 Wi-Fi 底下的平板開 `http://<這台電腦的區網 IP>:8137`（伺服器啟動時會印出來）。
網址後面加 `?debug` 會把錯誤訊息顯示在畫面底下。

沒有建置步驟：`web/` 底下就是一個靜態網站（`index.html` ＋ ES modules ＋ `vendor/pixi.min.mjs`），
整個資料夾丟到任何靜態主機都能跑。`web/assets/` 是同步出來的，不進版控。

## 放到網路上（Cloudflare Pages，2026-12-03）

家裡 Wi-Fi 以外也要能玩、或要 HTTPS（麥克風、離線都要它）時用。現在已經放了一份在 Cloudflare Pages（免費方案）：

```
tools\web-deploy.cmd            # 同步素材 → 打包到 Builds/web-site/ → 上傳。改版之後跑這一行就好
tools\web-deploy.cmd --no-sync  # 不重新同步素材
```

- **網址是 `https://<專案名稱>.pages.dev`，專案名稱在 `tools/cloudflare-project.txt`（不進版控）**。這個網站沒有鎖，
  知道網址的人都打得開、抓得到裡面的圖和聲音；網址不好猜是唯一的遮蔽，所以不要把它寫進會公開的地方（包括這個 repo 的文件）。
  `web/_headers` 與 `index.html` 的 meta 請搜尋引擎不要收錄，那只是「請不要」。
- **放上去＝散佈素材**。`docs/素材授權.md` 的「發佈前要處理」還沒處理完之前，網址只給自己家裡的人。
- 只打包不上傳：`python tools/web-pack.py`（輸出 `Builds/web-site/`，不含這份 README）。
- 上傳靠 Cloudflare 的 `wrangler`（`npx` 臨時抓，不裝進專案）。這台電腦登入過一次，過期了再登：先在瀏覽器把 Cloudflare 登入好，
  再跑 `npx wrangler login --scopes account:read user:read pages:write`——它開的授權頁**只等 2 分鐘**，來不及就逾時。
  權限只要這三個；不加 `--scopes` 的話它會要一大包（連帳單都能改）。
- 三個踩過的坑：
  1. **上傳那一步不能從 Python 叫**。這台的 python 是 Microsoft Store 版，它和它叫起來的程式看到的 `%APPDATA%` 是另一份隔離的，
     `wrangler` 在那裡找不到登入資料，只會說「You are not authenticated」。所以上傳寫成 `.cmd`，Python 只負責打包。
  2. `wrangler pages project create` 在新版（4.170）會被轉去「Workers 的新版 Pages」然後失敗；建傳統的 Pages 專案要加 `--force`
     （只有建專案那一次，之後的 `pages deploy` 不用）。
  3. `pages deploy` 不給 `--branch main` 的話會拿 git 現在的分支（`develop`）當成預覽版，正式網址不會更新；
     它還會把 git 最新一筆 commit 的訊息附上去，所以指令裡給了固定的 `--commit-message deploy`。
- **更新之後平板要「開兩次」才會換成新版**（見下面「離線」）：第一次打開時在背景下載有變的檔，第二次打開才換過去。

## 結構

```
web/
  index.html            入口
  app.webmanifest       加入主畫面用
  sw.js                 離線用的 Service Worker（這裡的是樣板，清單是空的；打包時才填，見「離線」）
  _headers              給 Cloudflare 的回應標頭（請搜尋引擎不要收錄）
  vendor/pixi.min.mjs   PixiJS 8.23（MIT），直接放檔案，不靠 npm
  assets/               tools/web-sync-assets.py 產生：圖、聲音、manifest.json（卡片清單）
  src/
    main.js             ＝ AppRoot ＋ BuildScene：開機、載素材、建畫面、切畫面
    core/
      ui.js             版面系統與積木（最重要的一支，見下）
      runtime.js        每幀迴圈、協程、Mathf 那些小函式
      settings.js       AppSettings ＋ PlayerPrefs（存在 localStorage）
      strings.js        Strings（介面文字中英對照）
      assets.js         manifest、圖（要用才載、有上限）、聲音檔的路徑
      audio.js          VoiceService（語音／音效／兒歌三軌，Web Audio）
      data.js           DeckLibrary / Deck / Card、ColorPalette、Prompts、Outfit、UsageStats
      mascot.js         小熊（Mascot ＋ DraggableWidget）
      songbook.js       兒歌的音符表（照抄 SongBook.cs，對拍子用）
      ambient.js        會動的背景（AmbientBackground ＋ 各畫面飄浮物的範圍）
      store.js          這台裝置上的檔案櫃（IndexedDB）：家人照片與所有錄音，相當於 persistentDataPath
      family.js         FamilyLibrary（家人相片卡的 8 個槽位，組成一個 Deck）
      recorder.js       Recorder（VoiceRecorder ＋ WavFile：麥克風 → 22050 Hz 單聲道 WAV）＋ RecordingStore
      recordbutton.js   RecordButton（按住錄、放開存的那顆鈕）
      photo.js          PhotoPicker（瀏覽器的選檔視窗 → 縮到長邊 1024 的 JPEG）
      offline.js        註冊 sw.js、在背景把還沒存的檔抓下來、開機時換新版
    screens/            一個畫面一個檔，檔名就是畫面的名字；每個檔 export create(parent, app)
```

`main.js` 用動態 import 載 `screens/*.js`：檔案不在就當成「還沒做」，首頁那一格點了只會彈一下。

## 從 Unity 搬畫面過來的對照

搬一個畫面要看兩個地方：`Scripts/Runtime/UI/XxxScreen.cs`（行為）與 `BabyAppSceneBuilder.cs` 的 `CreateXxxScreen`（版面）。
`core/ui.js` 的目的就是讓這兩份可以幾乎照抄：

| Unity | 網頁版 |
|---|---|
| GameObject ＋ RectTransform | `ui.Node`（`ui.child(name, parent)`） |
| 座標、角度 | 一樣：x 往右、y 往上、角度逆時針為正、單位是畫布單位（基準 1600×900，match 0.5） |
| `Anchor / Stretch / Inset / Size / Place` | `ui.anchor / stretch / inset / size / place`（向量寫成 `[x, y]`） |
| `rt.anchoredPosition = v` | `node.setPos(x, y)`，讀用 `node.posX / posY` |
| `rt.sizeDelta = v` | `node.setSizeDelta(w, h)`（不是 `setSize`，那是 Pixi 自己的方法） |
| `rt.anchorMin/Max`、`offsetMin/Max` | `node.setAnchors(minX, minY, maxX, maxY)`、`node.setOffsets(left, bottom, right, top)` |
| `rt.rect.width / height` | `node.w / node.h`（`node.rect` 有 xMin…） |
| `localScale`、`localEulerAngles.z` | `node.setScale(sx, sy)`、`node.setRot(度)` |
| `SetActive` / `activeInHierarchy` | `node.setActive(b)` / `node.activeInHierarchy` |
| `OnEnable / OnDisable / Update` | `node.onEnable(fn) / onDisable(fn) / onUpdate(dt => …)` |
| `StartCoroutine(IEnumerator)` | `node.start(function* () { … })`；`yield;` 下一幀、`yield 0.5;` 等 0.5 秒、`yield* other()` |
| `Time.unscaledDeltaTime` | `rt.time.dt` |
| `Image`（圖） | `ui.image(name, parent, 路徑, { tint, alpha, preserveAspect, maxSize })`，換圖 `node.setImage(路徑, maxSize)` |
| `Image`（圓角底圖／圓／純色） | `ui.rounded / ui.circle / ui.solid(name, parent, 顏色, alpha)`，陰影 `ui.addShadow(node)` |
| `Image.Type.Filled` Radial360 | `ui.pie(...)` ＋ `node.setFill(0～1)` |
| `image.color` | `node.setColor(0xRRGGBB, alpha)`、只改透明度 `node.setGAlpha(a)` |
| `image.enabled` | `node.setEnabled(b)`（只藏自己的圖，不藏子物件） |
| `CanvasGroup.alpha` / `blocksRaycasts` | `node.alpha`（Pixi 的）/ `node.setInteractable(b)` |
| `raycastTarget = true` | `node.setRaycast(true)`（會擋住後面的東西） |
| `Button.onClick` | `node.onTap(fn)` |
| `IPointerDown / IDrag…` | `node.onDown(fn)`、`ui.draggable(node, { onDown, onBegin, onDrag, onEnd, onTap })` |
| `Text`、Best Fit | `ui.text(name, parent, 字, 字級, 顏色, { bestFit: [min, max], wrap, align })`、`node.setText(s)` |
| `Strings.Get` ＋ `LocalizedText` | `Strings.get(key)`、`ui.localize(node, key)` |
| `AppSettings.Changed` 訂閱 | `ui.bindSettings(node, apply)` |
| `CreateTile / CreateTileLabel / AddLabelToggle` | `ui.tile / ui.tileLabel / ui.labelToggle` |
| `CreateRoundButton / CreateHoldButton / CreateHomeButton` | `ui.roundButton / ui.holdButton / ui.homeButton`（長按鈕用 `button.onTriggered(fn)`） |
| `CreateColorButton`（色球） | `ui.colorButton(name, parent, 顏色, 錨點)` → `{ button, ring, face }` |
| `RectMask2D` | `ui.clip(node)`（超出 node 的子物件切掉） |
| `ResponsiveGrid / EvenStrip / CenteredRows` | `ui.responsiveGrid(node) / ui.evenStrip(node, 橫的?) / ui.centeredRows(node, 幾排)` |
| `Pulse` / `TapReaction` | `ui.addPulse(node)` → `node.pulse.play()`；`ui.addTapReaction(node)` → `node.reaction.play()` |
| `Destroy(go)` | `node.remove()` |
| `transform.SetAsLastSibling()` | `node.toFront()` |
| 世界座標互換 | `node.toWorld(x, y)`、`node.fromWorld(global)`、`ui.convert(from, x, y, to)` |
| `VoiceService.Instance.PlaySequence(a, Sound(b))` | `VoiceService.playSequence(a, VoiceService.sound(b))`（一段聲音＝素材路徑） |
| `yield return VoiceService.WaitForSpeech(0.5f)` | `yield* VoiceService.waitForSpeech(0.5)` |
| `PromptLibrary.Instance.Correct` | `Prompts.correct`（`Prompts.whereIs(name)`、`Prompts.number(n)`） |
| `card.image / LocalizedVoice / sound` | `card.image / localizedVoice / sound`（都是路徑），`deck.soundFor(card)` |
| `Mascot.React(Pose.Happy, 1f)` | `mascot.react(Pose.Happy, 1)`（`createMascot(parent, [ax, ay], [x, y], size)`） |
| `CreateRecordButton` ＋ `RecordButton.Started / Recorded` | `recordButton(parent, 錨點, 位置, 大小)` → `button.started = fn`、`button.recorded = blob => …` |
| `FamilyLibrary.Instance.Photo(i) / Voice(i)`（Sprite／AudioClip） | `FamilyLibrary.photo(i) / voice(i)`（`local:` 開頭的路徑，直接給 `ui.image`、`VoiceService` 用） |
| `RecordingStore.TryGet / Save / DeleteAll` | `RecordingStore.tryGet(id)`（路徑或 null）、`save(id, blob)`、`deleteAll()`——存與刪是非同步的（回 Promise） |
| `PhotoPicker.Pick(callback)` | `PhotoPicker.pick()` → `Promise<Blob\|null>`，**一定要在點擊的當下叫**（瀏覽器才准開選檔視窗） |

幾件跟 Unity 不一樣、要記得的事：

- **Node 上的名字不要撞到 Pixi 的**。`Node` 繼承 Pixi 的 `Container`，`setSize`、`_sx`、`_sy` 都是 Pixi 自己在用的
  （第一版撞過，整個畫面被拉成斜的）。自己加欄位、方法之前先查一下。
- **接事件的 Node 要是 `eventMode = 'static'`**：Pixi 只把冒泡上來的事件交給 static 的物件。用 `node.onTap / onDown / listen`
  就會設好，不要直接 `node.on('pointertap', …)`。
- **圖是非同步載的**。`setImage` 馬上回來，圖晚一點才出現；要等載好（例如要知道圖多大來切拼圖）就 `await` 它回傳的 Promise。
  卡片圖預設縮到最長邊 512，大卡片給 `maxSize: 1024`。沒有任何開著的畫面在用的圖，超過上限會被丟掉，畫面再打開時自己載回來。
- **聲音要先有人碰過畫面才出得來**（瀏覽器的規定）。第一次點擊時會解鎖，不用特別處理；進畫面時 `VoiceService.preload(…)` 先抓，第一次點才不會慢半拍。
- **onEnable 的順序是子物件先、父物件後**（Unity 是父物件先）。所以畫面的 `onEnable` 裡叫 `mascot.react(…)` 不會被小熊自己的 onEnable 蓋掉。
- **Best Fit 寬高都看**。Unity 的 Best Fit 只為寬度縮字，這裡字不會撐出框。
- 直的拿平板時整個畫面會轉 90 度，永遠是橫的（Unity 那邊是鎖橫向）。

- **半透明的深淺跟 Unity 不一樣**。Unity 專案是 Linear 色彩空間，瀏覽器不是；同一個透明度的白疊在夜間背景上，
  Unity 看起來亮三倍。背景的色塊與漣漪用 `ambient.js` 的 `matchAlpha()` 換算過，其他地方差得不多就沒管。
- **瀏覽器分頁不在前面時整個會停**（`requestAnimationFrame` 不跑）：動畫、協程、長按都不動，回來才繼續。
- **存在裝置上的檔用 `local:名字#版本` 這種路徑指**（`Store.local(name)` 給的），跟一般素材走同一條路：`assets.js` 載圖、
  `audio.js` 載聲音時看到 `local:` 開頭就去 `store.js` 拿。`#` 後面的版本每存一次就換，所以重拍、重錄之後各處的快取不會拿到舊的。
  存、刪都是非同步的（IndexedDB），「有沒有」是同步的（開機時讀進來一份名單）。
- **麥克風是「等一下才知道拿不拿得到」的**：`Recorder.start()` 回 Promise，錄音鈕要等它成功才變紅。第一次按會跳出權限詢問，
  那一次不會錄。每次錄完就把麥克風關掉，不一直佔著。

## 家人相片卡與錄音（2026-12-03）

照片、家長錄的稱呼、小孩在卡片上錄的聲音，全部存在**這台裝置的這個瀏覽器裡**（IndexedDB，`core/store.js`），
不會上傳、不需要帳號。換平板、清掉瀏覽器資料就沒了；iPad 上「Safari 裡開的」跟「加到主畫面開的」是兩份分開的資料。

- 入口跟 Unity 一樣：設定頁右下「家人卡」→ 8 格；選主題頁最後多一格「家人」（至少一格可玩才出現）；卡片頁左下角的錄音鈕；
  設定頁左下「清除錄音」（只清小孩在卡片上錄的，不動家人卡）。
- **錄音鈕只在 HTTPS（或 localhost）才出現**。區網的 `http://192.168…` 上錄音鈕整顆藏起來：固定四格（爸爸、媽媽、阿公、阿嬤）
  選了照片還是能玩（用內建的稱呼），自訂四格因為一定要錄音所以玩不了。
- 選照片用瀏覽器自己的選檔視窗（平板上會出現「照片圖庫／拍照／選擇檔案」），不用任何權限；
  照片縮到長邊 1024、存成 JPEG（一張一兩百 KB），原圖不留。
- 錄音：最多 4 秒，不到 0.15 秒當成誤觸；存成 22050 Hz 單聲道 16-bit WAV（跟 Unity 一樣）。
- 瀏覽器在空間不夠時可以自己把這些資料清掉；第一次存東西時會請它不要（`navigator.storage.persist()`），但它不一定答應。
  **iPad 的 Safari 對「沒加到主畫面、又很久沒開」的網站會清資料**，所以要長期用請加到主畫面。

## 離線（Service Worker，2026-12-03）

放在 Cloudflare 的那一份會把整個網站（約 450 個檔、43 MB）存到平板上，之後沒有網路也能玩。

- **怎麼知道存好了**：設定頁背景色那一排下面有一行小字，「正在存到這台平板上（123／450）」變成「已經存在這台平板上，沒有網路也能玩」就是好了。
  第一次打開之後大約要一兩分鐘（開著 App 就會在背景慢慢存，一次兩個檔，不跟小孩正在用的圖搶網路）；中途關掉下次會接著存。
- **做法**（`web/sw.js` ＋ `src/core/offline.js`）：`tools/web-pack.py` 打包時把每個檔的路徑與內容指紋（SHA-1 前 12 碼）寫進輸出的 `sw.js`。
  快取裡每一筆叫「路徑?h=指紋」；安裝時只抓核心（網頁、程式、素材清單），其他的用到時或背景補抓時才存；抓到的內容指紋對不上清單就不存。
- **改版**：任何檔變了 `sw.js` 就變，平板下次打開時在背景把有變的檔抓好、新版先等著；**再下一次打開**，開機的最前面發現有新版在等，
  叫它接手並自己重新整理一次。所以改版後要開兩次才看得到新的，而且只重抓有變的檔。這樣做是為了不在玩到一半時把程式換掉（新舊混在一起會壞）。
  剛上傳完的頭幾秒就打開的話可能要開第三次：2026-12-03 上傳後約十秒去開，第一次瀏覽器沒有發現新版，第二次才開始下載，第三次才換（猜是 Cloudflare 那邊還沒換好，沒有查證）。
- **本機開發不開**：`http://localhost:8137` 不會註冊 Service Worker（以前註冊過的也會順手拆掉），改了程式重新整理就是新的。
  要在本機測離線：`python tools/web-pack.py --no-sync`，再 `python tools/web-serve.py 8138 Builds/web-site`，開 `http://localhost:8138/?sw`
  （網址沒有 `?sw` 的話它會把自己拆掉）。2026-12-03 這樣驗過：450 個檔存齊 → 關掉伺服器 → 重新整理照樣開得起來、圖與聲音都拿得到；
  改一個檔重新打包 → 第一次開還是舊的、新版在等 → 第二次開自動重新整理成新的，快取裡仍然是 450 筆。
- 一個本機才會遇到的坑：Python 的伺服器只用「檔案的修改時間」判斷有沒有變，打包又會保留原本的修改時間，
  所以瀏覽器的 HTTP 快取可能拿舊內容充數。`sw.js` 抓檔一律跳過 HTTP 快取（`cache: 'reload'`）就是為了這個。
- 區網的 `http://192.168…` 沒有離線（瀏覽器不給 Service Worker）。

## 兩邊各有一份、要一起改的東西

圖、聲音、卡片清單只有 Unity 那一份（跑 `python tools/web-sync-assets.py` 就同步過來）。下面這些是「寫在程式裡」的，
Unity 改了，網頁版要跟著手動改：

| Unity | 網頁版 | 沒跟著改會怎樣 |
|---|---|---|
| `Strings.cs` | `core/strings.js` | 介面文字不一樣 |
| `SongBook.cs`（音符表） | `core/songbook.js` | 小熊的拍子、冒出來的音符跟旋律錯開（旋律檔是 Unity 合成的，同步過來的是新的） |
| `Outfit.All`（配件戴在哪） | `core/data.js` 的 `Outfit.all` | 配件戴歪 |
| `ColorPalette`、畫畫的 24 色 | `core/data.js` | 顏色卡、色盤顏色不一樣 |
| `PromptLibrary`（哪句台詞叫什麼） | `core/data.js` 的 `Prompts` | 新台詞念不出來 |
| `FamilyLibrary` 的槽位代號、稱呼、主題色 | `core/family.js` | 家人卡的名字或預設稱呼語音對不上 |
| Builder 的 `CreateAmbientZones` | `core/ambient.js` 的 `ZONES` | 雲和星星跑到格子後面點不到（中間那一欄是泡泡的範圍，網頁版不用了，見下面） |
| `SiteScreen` 裡挖土機的關節、插銷（1024 圖上的像素） | `screens/site.js` 同一組 | 換了挖土機的圖手臂會脫臼 |
| 各畫面的版面（Builder 的 `CreateXxxScreen`）與行為（`XxxScreen.cs`） | `screens/xxx.js` | 兩邊長得、玩起來不一樣 |

**背景的泡泡兩邊不一樣（2026-12-03，使用者要「可以戳破的感覺」，只改了網頁版）**：Unity 是一顆泡泡待在固定的範圍裡、點了淡掉、兩秒後長回來；
網頁版是八顆大小不一的泡泡從底下慢慢飄上去，戳到就破掉、濺出一圈小水珠與一圈往外擴的圓，聲音是同一聲「噗」變音高（小泡泡高、大泡泡低），
過一兩秒底下再冒一顆。一樣只在自由玩的畫面、一樣在所有畫面的後面（飄到格子後面就看不到也戳不到）、一樣不計數不給獎勵。
數量、大小、速度、水花都是 `core/ambient.js` 最上面「泡泡」那一段的常數。Unity 要跟上的話是另一件工作（`AmbientBackground` ＋ 重建場景 ＋ 自動檢查的 `PokeAmbient`）。

## 怎麼檢查

沒有像 Unity 那樣一鍵的自動檢查。網址加 `?debug` 之後，瀏覽器的 Console 裡有 `window.__babyapp`：
`errors` 是到目前為止所有沒接住的錯誤（正常是空的），`app.current` 是現在的畫面，`app.show('find')` 直接跳到某個畫面，
`app.screens` 是每個畫面的根 Node（`node.nodes` 子物件、`node.label` 名字、`node.toWorld(0, 0)` 在頁面上的位置），
`app.ambient.info` 是背景那一層的狀態。2026-12-03 用這些從首頁真的點進每個畫面、把點得到的東西各點兩下、長按回首頁，
十四個畫面都沒有錯誤；那是當場在瀏覽器裡打的指令，沒有留成檔案。

用程式測要注意：**測試用的瀏覽器視窗不在最前面時 `requestAnimationFrame` 完全不跑**（截圖的那一下才動幾幀），
長按、錄音鈕、協程都會卡住不動，看起來像壞掉。那時自己推時鐘：`setInterval(() => __babyapp.app.pixi.ticker.update(performance.now()), 16)`。
麥克風與選檔視窗程式按不了：錄音用假的 `getUserMedia`（振盪器接 `createMediaStreamDestination`）、
選照片用 `DataTransfer` 把檔塞進那個 `<input type=file>` 再發 `change`。

## 還沒做、還沒驗的

- 十五個畫面（Unity 的全部）都搬了。Unity 有而這裡沒有的只剩細節：選照片後沒有裁切畫面（Unity 也沒有）、家人卡不進找一找／配對（Unity 也沒有）。
- **沒在實機上跑過**：iPad 的 Safari、Android 的 Chrome、直拿時轉 90 度、瀏海的安全區，都只在電腦的瀏覽器裡看過。
  2026-12-03 新加的三樣尤其要在 iPad 上試：
  - 真的麥克風（權限詢問、錄出來的聲音、iPad 的 `MediaRecorder` 錄的是 mp4，轉 WAV 那一步只在電腦的 Chrome 上驗過）；
  - 真的選照片（iPhone／iPad 的 HEIC 照片、直拍的照片有沒有轉正）；
  - 離線：iPad 給一個網站的儲存空間上限（43 MB 放不放得下）、加到主畫面之後斷網開不開得起來、放很久之後資料還在不在。
