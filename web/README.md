# BabyApp 網頁版（PixiJS）

整個 App 就是這個資料夾：用 PixiJS 8 寫的靜態網站，放在瀏覽器裡跑。不用裝、不用 Mac、不用 Xcode，iPad 用 Safari 打開網址就能玩，
「加入主畫面」之後是全螢幕。（這個 App 原本是 Unity 做的，2026-12-03 起只留這一份；Unity 的最後一版在 git 的 `unity-final` 標籤。
程式註解與下面的對照表裡提到的 `XxxScreen.cs`、Builder、`CreateXxx` 都是指那個舊版。）

## 怎麼跑

```
python tools/web-serve.py           # 開本機伺服器，預設 http://localhost:8137
python tools/web-manifest.py        # 加了圖或聲音、改了 tools/CardManifest.csv 之後：重寫素材清單，講哪裡沒接上
```

同一個 Wi-Fi 底下的平板開 `http://<這台電腦的區網 IP>:8137`（伺服器啟動時會印出來）。
網址後面加 `?debug` 會把錯誤訊息顯示在畫面底下。

沒有建置步驟：`web/` 底下就是一個靜態網站（`index.html` ＋ ES modules ＋ `vendor/pixi.min.mjs`），
整個資料夾丟到任何靜態主機都能跑。圖與聲音在 `web/assets/`，這是素材唯一的一份，進版控；
裡面的 `manifest.json` 是 `tools/web-manifest.py` 寫的（哪張卡用哪張圖、哪個聲音，全照檔名接），不要手改。
檔名規則在那支工具開頭的說明與專案根目錄的 README。

## 放到網路上（Cloudflare Pages，2026-12-03）

家裡 Wi-Fi 以外也要能玩、或要 HTTPS（麥克風、離線都要它）時用。現在已經放了一份在 Cloudflare Pages（免費方案）：

```
tools\web-deploy.cmd            # 重寫素材清單 → 打包到 Builds/web-site/ → 上傳。改版之後跑這一行就好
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
- **更新之後平板有時候要「開兩次」才會換成新版**（見下面「離線」）：打開時在背景下載有變的檔；人還在首頁的話裝好就直接換（開一次就是新的），已經進了別的畫面就等下一次打開才換。

## 結構

```
web/
  index.html            入口
  app.webmanifest       加入主畫面用
  sw.js                 離線用的 Service Worker（這裡的是樣板，清單是空的；打包時才填，見「離線」）
  _headers              給 Cloudflare 的回應標頭（請搜尋引擎不要收錄）
  vendor/pixi.min.mjs   PixiJS 8.23（MIT），直接放檔案，不靠 npm
  assets/               圖、聲音（素材唯一的一份），與 tools/web-manifest.py 寫的 manifest.json（素材清單）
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
      mascot.js         小熊（Mascot ＋ DraggableWidget）：一片一片疊的，會眨眼、講話動嘴、沒事看旁邊和歪頭
      mascotrig.js      小熊每一片在哪、每個表情怎麼擺（手轉幾度、在哪一層…）、關節、身上有名字的點（tools/bear-rig.py 產生的，不要手改）
      fur.js            小熊的毛色（在 canvas 上只換「毛」的像素）
      cast.js           「一個位置輪流站不同的人」共用的純函式（幼稚園的同學：一天的流程和首頁幼稚園那一頁都用）
      veil.js           幕：換畫面時蓋在最上面的一片顏色（app.veil；首頁拉近的後半段蓋上、新畫面的圖好了才掀開）
      ambient.js        會動的背景（AmbientBackground ＋ 各畫面飄浮物的範圍）
      store.js          這台裝置上的檔案櫃（IndexedDB）：家人照片與所有錄音，相當於 persistentDataPath
      family.js         FamilyLibrary（家人相片卡的 8 個槽位，組成一個 Deck）
      recorder.js       Recorder（VoiceRecorder ＋ WavFile：麥克風 → 22050 Hz 單聲道 WAV）＋ RecordingStore
      custom.js         CustomSounds：自己錄的聲音放哪、怎麼蓋掉內建的（audio.js 播之前都先問它）
      backup.js         Backup：把照片與錄音包成一個 zip 交給家長、再選回來
      recordbutton.js   RecordButton（按住錄、放開存的那顆鈕）
      photo.js          PhotoPicker（瀏覽器的選檔視窗 → 縮到長邊 1024 的 JPEG）
      offline.js        註冊 sw.js、在背景把還沒存的檔抓下來、開機時換新版
      layoutcheck.js    給 ?debug 的版面檢查（幾個玩法共用）
      skel2d.js         2D 骨架＋圖片網格變形的數學核心（純 JS、不 import 任何東西；正本在另一個專案，這邊只抄不改，見下面「寫在兩個地方」）
      skelmesh.js       接 Pixi 的那一層：skelImage(…) 一張底固定、越上面彎越多的圖（用法跟 ui.image 一樣；核心 v3.2 的夾角、錯誤怎麼接見下面「寫在兩個地方」）
      bend.js           盆栽和樹怎麼搖（用 skelmesh.js；首頁和一天的流程共用，資料的 bend）
      sync.js、synccrypto.js  雲端同步（見下面）
    shell/              每個年齡組共用的畫面：home（首頁的場景）、settings、help、family、studio（錄音室）、sync
    modules/
      index.js          有哪幾個年齡組、每一組要交出哪些東西、誰可以引用誰（**先看這一支**）
      age2-4/           2～4 歲：
        index.js        這一組有哪些畫面、首頁的房間、自由玩的畫面、錄音室多的那一頁、難度檔
        screens/        一個玩法一個檔，檔名就是畫面的名字；每個檔 export create(parent, app)
        caredata.js       照顧小熊的四個情境（看醫生、看牙醫、剪頭髮、洗澡）：每樣工具碰哪裡、怎麼動、說什麼
        routines.js       「一天的流程」（上幼稚園）：哪幾個地點、每個地點哪些東西點了做什麼、說什麼
        measures.js       數數用的量詞：哪張卡是「隻」哪張是「顆」（聲音檔 num_{數字}_{代號}，沒有檔就只念數字）
        sortsets.js       「分類」用哪幾組卡當類別、哪幾張不出（現在只有動物／水果，番茄不出）
        listendata.js     「聽小熊說」的題目：用哪幾組卡、台詞怎麼接、幾步（現在只有「給」、水果、一步／兩步）
        shopdata.js       水果店的資料：上架哪一組卡、架上幾格、每格幾顆、一輪出哪些單子、台詞怎麼接（畫面是 modules/age2-4/screens/shop.js）
        homerooms.js      首頁每一間（客廳、遊戲間、戶外六頁）的資料：每一間有哪些東西、點了怎樣（通到哪個畫面或哪一間）、回來時的小事件
        routinerig.js     剪紙場景每一片的圖在哪、多大、影子、其他狀態（tools/paper-scenes.py 產生的，不要手改）
        songbook.js       兒歌的音符表（對拍子用；要跟 assets/audio/songs/ 的旋律檔對得上）
        agelevels.js    2～3 歲／3～4 歲兩檔，與每個玩法難度的鍵
        classmates.js   錄音室「同學的名字」那一頁有哪些列
        其他            machinerig、site*（工地）、gameplan、memorydata、patterndata、sequencedata（排一排的故事）、feelingsdata（心情）、wolfdata
      grade34/          三、四年級「小熊探險隊」：自己開機、有自己的首頁（看它自己的 README.md）
```

`main.js` 用動態 import 載 `shell/` 的畫面和**選到的那一組**的畫面（`modules/{組}/screens/`；別的組不會載）：檔案不在就當成「還沒做」，首頁場景裡那樣東西點了只會彈一下。

## 版面系統對照表（uGUI → `core/ui.js`）

`core/ui.js` 是照 Unity 的 uGUI 做的（錨點、pivot、畫布單位），當初是為了讓 Unity 版的畫面可以幾乎照抄過來。
現在 Unity 版不在了，但畫面程式的註解還是用那一套名字（「對應 Unity 的 XxxScreen」），這張表留著當 `ui.js` 的速查：
左邊是 uGUI 的講法，右邊是這裡怎麼寫。

| uGUI（舊 Unity 版） | 這裡 |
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

要記得的事（多半是跟 uGUI 的習慣不一樣的地方）：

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

- **`ambient.js` 的 `matchAlpha()`** 是把舊 Unity 版（Linear 色彩空間）調好的透明度換算成瀏覽器裡看起來一樣深淺的值：
  同一個透明度的白疊在夜間背景上，Unity 看起來亮三倍。背景的色塊與漣漪的數字是那時候定的，所以還經過這一層。
- **瀏覽器分頁不在前面時整個會停**（`requestAnimationFrame` 不跑）：動畫、協程、長按都不動，回來才繼續。
- **存在裝置上的檔用 `local:名字#版本` 這種路徑指**（`Store.local(name)` 給的），跟一般素材走同一條路：`assets.js` 載圖、
  `audio.js` 載聲音時看到 `local:` 開頭就去 `store.js` 拿。`#` 後面的版本每存一次就換，所以重拍、重錄之後各處的快取不會拿到舊的。
  存、刪都是非同步的（IndexedDB），「有沒有」是同步的（開機時讀進來一份名單）。
- **麥克風是「等一下才知道拿不拿得到」的**：`Recorder.start()` 回 Promise，錄音鈕要等它成功才變紅。第一次按會跳出權限詢問，
  那一次不會錄。每次錄完就把麥克風關掉，不一直佔著。

## 家人相片卡與錄音（2026-12-03）

照片、家長錄的稱呼、小孩在卡片上錄的聲音，全部存在**這台裝置的這個瀏覽器裡**（IndexedDB，`core/store.js`），
不會上傳、不需要帳號。換平板、清掉瀏覽器資料就沒了；iPad 上「Safari 裡開的」跟「加到主畫面開的」照文章說是兩份分開的資料（我們沒有在實機上驗過），所以說明頁（設定頁右上的「？」）寫的是「建議先加到主畫面再放照片和錄音」。

- 入口：設定頁右下「家人卡」→ 8 格；選主題頁最後多一格「家人」（至少一格可玩才出現）；卡片頁左下角的錄音鈕；
  設定頁左下「錄音室」（每一段聲音都可以換成自己錄的，備份、還原、全部清除也在裡面）。
- **每一段聲音都可以自己錄（2026-12-04）**：有錄就用錄的，沒錄用內建的。卡片的名字存成 `recordings/{cardId}_{zh|en}.wav`，
  `Card.localizedVoice` 會先看它；其他的（叫聲、小熊的話、歌名、配件名稱、介面音效）存成 `custom/` ＋素材路徑，
  `audio.js` 載聲音之前一律先問 `CustomSounds.resolve(path)`。所以畫面照常用素材路徑播就好，不用管有沒有人錄過。
  拿叫聲用 `deck.soundFor(card)`（本來沒有叫聲的卡錄了之後會有），不要直接讀 `card.sound`。
- **備份檔是一般的 zip**（不壓縮），裡面的路徑就是檔案櫃裡的名字，另外一個 `babyapp.json` 記每個檔的類型。
  還原只收 `family/`、`recordings/`、`custom/` 底下的檔，同名蓋掉、其他不動，完成後整頁重新整理。
  「交出去」（下載或分享）一定要在點擊的當下做，而包起來要時間，所以**畫面一打開就先偷偷包好**（`Backup.prepare()`），
  家長按下去時 `Backup.run()` 當場交出去＝按一下就好（2026-12-05；之前是第一下包、第二下存）。還沒包好就按了，
  包完之後看 `navigator.userActivation` 還認不認那一下點擊，認就直接交，不認才退成「鈕變黃、再按一次」。
  檔案櫃一有變動（`Store.onChanged`），包好的那一份就作廢。
- **多久沒備份**：`Backup.status` 回 `{ files, at, needed }`，靠兩個時間（`babyapp.backup.at` 上次交出備份檔、
  `babyapp.backup.changed` 上次有照片或錄音存進來）；刪東西不算、還原進來的也不算。設定頁面板裡那一長條「備份」鈕
  照它顯示（有新的還沒備份就變黃），按一下一樣是直接備份；這台上沒有照片也沒有錄音時那一條不出現。
  **雲端同步沒有做**：2026-12-05 討論過 Google 雲端硬碟與「家庭代碼＋Cloudflare」兩條路，使用者選了先不上雲端。
- **錄音鈕只在 HTTPS（或 localhost）才出現**。區網的 `http://192.168…` 上錄音鈕整顆藏起來：固定四格（爸爸、媽媽、阿公、阿嬤）
  選了照片還是能玩（用內建的稱呼），自訂四格因為一定要錄音所以玩不了。
- 選照片用瀏覽器自己的選檔視窗（平板上會出現「照片圖庫／拍照／選擇檔案」），不用任何權限；
  照片縮到長邊 1024、存成 JPEG（一張一兩百 KB），原圖不留。
- 錄音：最多 4 秒，不到 0.15 秒當成誤觸；存成 22050 Hz 單聲道 16-bit WAV。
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
  **例外（2026-12-14）：開的時候還在首頁、還沒進過任何畫面，新版一裝好就直接叫它接手、重新整理**（`offline.js` 的 `watchForUpdate`；「可不可以換」是 `main.js` 傳給 `Offline.start` 的函式）。
  因為「等下次」的那一整次是舊程式在跑，而沒存到這台的圖是當場上網抓的新圖——小熊重畫之後很久沒開的裝置上，舊程式拿新圖去擺，小熊會變形。
  剛上傳完的頭幾秒就打開的話可能要開第三次：2026-12-03 上傳後約十秒去開，第一次瀏覽器沒有發現新版，第二次才開始下載，第三次才換（猜是 Cloudflare 那邊還沒換好，沒有查證）。
- **本機開發不開**：`http://localhost:8137` 不會註冊 Service Worker（以前註冊過的也會順手拆掉），改了程式重新整理就是新的。
  要在本機測離線：`python tools/web-pack.py`，再 `python tools/web-serve.py 8138 Builds/web-site`，開 `http://localhost:8138/?sw`
  （網址沒有 `?sw` 的話它會把自己拆掉）。2026-12-03 這樣驗過：450 個檔存齊 → 關掉伺服器 → 重新整理照樣開得起來、圖與聲音都拿得到；
  改一個檔重新打包 → 第一次開還是舊的、新版在等 → 第二次開自動重新整理成新的，快取裡仍然是 450 筆。
- **Cloudflare 會轉址（2026-12-26 修的坑）**：Pages 把任何一層的 `xxx/index.html` 308 轉到 `xxx/`、把 `xxx/yyy.html` 308 轉到 `xxx/yyy`
  （官方文件「Serving Pages → Route matching」）。以前 `sw.js` 一律不收轉址過的回應，三四年級模組進來之後清單裡多了
  `src/modules/grade34/index.html` 和 `proto3d/` 的幾個 `.html`，安裝時這幾個抓不到＝核心沒抓齊＝**新版永遠裝不起來**（舊裝置停在舊版）。現在：
  - 任何一層的 `index.html` 都直接抓資料夾的網址（`xxx/`），兩邊的伺服器都不轉址；其他 `.html` 照原路徑抓，
    **只收「同一個網站、轉到不帶 `.html` 的同一個網址」那一種轉址**，轉到別的地方照舊不收（整個安裝失敗，下次再裝）。
  - 不管有沒有轉址，存進快取、交給網頁的都是照內容重新做的一個乾淨的回應：瀏覽器規定轉址過的回應不能拿來回答「開網頁」，
    存進快取也帶著那個記號，離線時一樣會開不起來。內容的指紋照樣要對得上清單（擋住轉到錯誤頁、別的檔）。
  - 網址列上的 `xxx/`（資料夾）和 `xxx/yyy`（不帶副檔名）離線時也認得，對到清單裡的 `xxx/index.html`、`xxx/yyy.html`。
    沒有斜線的資料夾網址（`/src/modules/grade34`）不認，離線時打不開，要帶斜線。
  - `src/modules/grade34/proto3d/` 是開發時看 3D 零件的試看頁，**不進離線清單**（`tools/web-pack.py` 的 `NOT_CACHED_FOLDERS`；照樣上傳、線上打得開）。
  - 三四年級模組單獨開（`/src/modules/grade34/`）自己不註冊 Service Worker（從整個 App 換過去的話是 `main.js` 幫它開），但它在同一個網站底下：從首頁開過、存好之後，它也能離線開。
  - 驗法：用一支照上面規則轉址的小伺服器送 `Builds/web-site`，舊的 `sw.js` 60 秒還裝不起來；新的一秒內就接手、檔存齊、關掉伺服器之後
    `/?sw` 和 `/src/modules/grade34/` 都開得起來。
- 一個本機才會遇到的坑：Python 的伺服器只用「檔案的修改時間」判斷有沒有變，打包又會保留原本的修改時間，
  所以瀏覽器的 HTTP 快取可能拿舊內容充數。`sw.js` 抓檔一律跳過 HTTP 快取（`cache: 'reload'`）就是為了這個。
- 區網的 `http://192.168…` 沒有離線（瀏覽器不給 Service Worker）。

## 雲端同步（2026-12-14 上線）

家人照片和錄音可以在幾台平板之間自動同步：第一台開啟同步拿到一組 26 個字的家庭代碼，別台輸入同一組就拿到同一份。
不綁帳號；東西在裝置上用代碼加密之後才傳出去，伺服器看不到內容也看不到檔名。**代碼弄丟沒有人能救**，所以 zip 備份照樣留著。

- **三支程式**：`src/core/synccrypto.js`（代碼格式、金鑰、加解密；純函式，Node 也能跑）、`src/core/sync.js`（同步引擎）、
  `src/shell/sync.js`（給大人的頁，從設定頁那一條「雲端同步」進）。後端是 `_worker.js`（只處理 `/api/sync/v1/*`）＋ `_routes.json`。
- **代碼變成四把鑰匙**（HKDF-SHA-256，用 HMAC 自己做，iPadOS 14 沒有內建的也能跑）：家庭編號（網址上的 `fid`）、
  給伺服器看的憑證（伺服器只存它的雜湊）、加密內容的金鑰、把檔名變成亂碼的金鑰。後兩把不會離開裝置。
- **雲端上長這樣**：`fam/{fid}/head`（憑證的雜湊）、`fam/{fid}/manifest`（加密的清單：每個檔現在是哪一版、或是墓碑）、
  `fam/{fid}/o/{檔名的雜湊}/{版本}`（加密的檔，檔頭和內容包在一起）。寫清單要帶上次看到的版本（If-Match），被別台搶先就重讀再來。
- **引擎怎麼決定誰傳給誰**：自己一個 IndexedDB（`babyapp-sync`）記每個檔「上次同步到哪一版」和「之後這台有沒有改過」。
  只有這台改過 → 傳上去；只有雲端變了 → 抓下來；兩邊都變 → 比較晚改的那個贏。**本機沒有那個檔不等於刪掉了**，
  只有這台真的刪過（`Store.remove`）才會傳出墓碑；墓碑留 90 天。傳到一半斷線，下次接著傳、不重傳已經上去的。
  傳了但清單沒寫到的孤兒一天清一次（超過 24 小時的才清）。
- **什麼時候同步**：開機後 3 秒、存了東西後 5 秒、切回前景、開著時每 10 分鐘；失敗就 30 秒、1 分、2 分、5 分、15 分慢慢重試。
  別台傳來的只在首頁、設定、同步、說明這幾頁才換進來（家人卡和錄音室不算：大人正在那裡改東西，那兩頁也不會自己重畫）。
  拉到一半這台又存了同一個檔的話，那一筆不套，下一輪照「兩邊都改了」重新比。
- **換家庭、關掉、刪雲端**都先 `halt()`：停計時器、用 AbortController 斷掉路上的請求、等正在跑的那一輪收掉，做完再 `resume()`。
  少了這一步，舊的那一輪會拿著新的金鑰繼續跑。
- **寫檔案櫃的程式不用管同步**：照常 `Store.write／remove`。只有同步自己寫進來的會帶 `{ from: 'sync' }`（備份的「有新東西」靠它不誤判）。
- **本機測**：`python tools/web-serve.py` 內建假後端（同一套 API，資料在 `Builds/sync-fake/`，刪掉那個資料夾就是全新的；
  `--sync-family-mb 0.2` 可以把上限調小來測「雲端滿了」，`--no-sync` 關掉後端）。兩台裝置用同一個瀏覽器開
  `http://localhost:8137/?debug` 和 `http://127.0.0.1:8137/?debug`。`node tools/sync-test.mjs` 跑加密和後端的測試（不連網）。
  Console：`__babyapp.sync.state／pending／run()／audit()`；`audit()` 會把雲端每個檔抓下來解開、對清單，`problems` 要是空的。
  `debug.breakAfter(n)` 是「再 n 個請求之後假裝斷網」，`debug.breakAfter(null)` 恢復。網址加 `&nostore` 假裝檔案櫃開不起來。
- **上線了（2026-12-14）**：使用者在 Cloudflare 後台開了 R2、建了一個不公開的儲存桶、在 Pages 專案的 Bindings 加了
  R2 綁定，變數名稱 `SYNC_BUCKET`（步驟在 `docs/specs/2026-12-13-家庭代碼雲端同步.md` 的 6.2；綁定要重新部署才生效）。
  儲存桶的名稱不寫進 repo。綁定不見的話線上的 `/api/` 回 503，同步頁會說連不上，其他功能照常。
  `tools\web-deploy.cmd` 照舊：wrangler 會自己把 `_worker.js` 編進去，`_routes.json` 有效。
  對線上測：`node tools/sync-test.mjs --api 線上網址`（會建一個家庭再刪掉；一天只能新建 5 個，UTC 換日重置）。
- **沒驗過的**：任何實機、iPad 上加密大量檔案的速度、線上 Service Worker 開著時的同步（內建瀏覽器在線上註冊不了 Service Worker）。

## 寫在兩個地方、要一起改的東西

| 這裡 | 跟哪裡要對得上 | 沒對上會怎樣 |
|---|---|---|
| `modules/age2-4/songbook.js`（音符表） | `assets/audio/songs/melody_{id}.wav`（旋律檔） | 小熊的拍子、冒出來的音符跟旋律錯開。**旋律檔現在沒有工具做**（見下面「還沒做的」） |
| `core/data.js` 的 `Prompts`（哪句台詞叫什麼） | `tools/prompts.csv` 與 `assets/audio/prompts/` 的檔名 | 新台詞念不出來 |
| `core/strings.js` 的 `song_{id}`、`outfit_{id}` 等 | `songbook.js`、`data.js` 的 `Outfit.all` 裡的代號 | 格子上的名字是空的 |
| `core/data.js` 的 `Outfit.all`（配件戴在哪） | `assets/outfits/outfit_{id}.png`（配件置中、填滿 512 畫布）與小熊的頭的位置（`tools/paper-scenes/bear.js`） | 配件戴歪。改了任何一邊，看 `python tools/bear-rig.py` 畫的 `Builds/mascot-check/wear.png` |
| `core/fur.js` 的 `FUR`（毛的顏色）與門檻 | `tools/paper-scenes/bear.js` 的 `BEAR_COLORS` | 換毛色後留黃邊、或把肚子和腮紅也染掉。改了小熊的顏色要重量 |
| `core/mascotrig.js` 與 `assets/mascot/rig_*.png`、`mascot_*.png`（小熊的 24 片＋五張整張的） | `tools/paper-scenes/bear.js`（小熊怎麼畫） | 這些是 `python tools/bear-rig.py` 一起寫出來的，**不用手動對**；改了 `bear.js` 沒重跑，App 裡的小熊還是舊的。工具印「寫好了」才算好 |
| `modules/age2-4/screens/blocks.js` 的 `BLOCKS`（積木的顏色、圖案）、`B`、`TOPPLE_AT` | `tools/paper-scenes/props-home.js` 的 `BLOCK_COLORS`／`blockPile`（遊戲間的入口圖）、`modules/age2-4/routinerig.js` 的 `home.nook`（`slots[0]` 矮木台、`bear`；`shots.js` 的 `home.nook`） | 入口的積木跟進去之後的顏色不一樣；木台太高的話疊到第五塊會出畫面、道會撞到小熊（`app.screens.blocks.tower.layout().problems` 會講） |
| `modules/age2-4/screens/wolf.js` 的 `WOLF_MOUTH`（狼的嘴在圖的哪裡）、`FALLBACK` | `tools/paper-scenes/friends.js` 的 `GUESTS`（狼的畫法）、`modules/age2-4/routinerig.js` 的 `wolf.meadow`（`shots.js` 的 `wolf.meadow`） | 水果飛到狼的臉頰或下巴，不是嘴；位置表不見時的保底版面跟真的不一樣（`app.screens.wolf.game.layout().problems` 會講狼、踏石、小熊、盤子有沒有出界或擋到） |
| `core/skel2d.js`（骨架＋網格變形的核心） | **正本**：PaperRogue 那個專案的 `src/skel2d.js`（2026-12-24 換成最終版 v3.2，sha256 `a008dd336c94b6216e21ad628d21489c84e2ff8b34a70c08e4e5246930c51347`；`tools/skel2d.sha256` 記同一個數） | 這邊**只抄不改**，一個位元組都不動；要改寫在正本那邊，驗過之後整個檔覆蓋過來，用 sha256 跟正本比對（`sha256sum` 兩邊一樣才算抄對）。對外的介面（`makeSkeleton`／`gridForPart`／`autoWeights`／`skin`）不變，但預設值可能變，所以 `core/skelmesh.js` 呼叫時 `style`、`inner`、`ramp`、`maxBend`、`band` 一律明寫、不靠預設。核心的自我檢查一起抄過來了：`node tools/skel2d-check.mjs`（只讀、只印結果；會自己找 `web/src/core/skel2d.js`，最後一項拿 `tools/skel2d.sha256` 對核心的雜湊，換核心時三個檔一起換；機器忙的時候要跑好幾分鐘，裡面有一項計時的檢查在很忙時偶爾會失敗，再跑一次）。v3.2 跟之前那份不一樣、接層要配合的：平滑式預設就是保證不翻面，每道關節自動夾在「安全彎角」以內（片子越寬越小，`node.skel.limits` 查得到；盆栽約 14°、開花的盆栽一樣、花約 5.6°，首頁實際只用到 0.96°～2.2°，都夾不到，所以 `ramp` 照預設 `smooth`）；帶寬要給在 `gridForPart` 的 `band`（整張網格一個數）、`joints` 給數字陣列——舊寫法把帶寬寫在每道關節上、`gridForPart` 的 `band` 沒給，帶寬就落回 0.9×圖寬、相鄰兩道關節的帶子疊在一起而丟錯；`autoWeights` 沒給帶寬時用的是 `gridForPart` 記下的那個，接層照樣把 `core.band` 明寫傳進去；`gridForPart` 的 `band` 拿掉不會丟錯、只會安靜換成另一種形狀，所以不可以拿掉；選項打錯字會丟錯；`skin` 之前一定要先 `update`；姿勢不是有限數字會在寫頂點之前丟錯。接層的處理：建網格丟錯＝退回整張圖、`node.skel.failed` 是原因、console 印一次；每一格 `skin` 丟錯＝沿用上一格的頂點、`node.skel.errors` 加一（`lastError` 是訊息）、console 只印第一次。首頁的 `__babyapp.app.screens.home.room.bends` 也列 `errors`、`limits`。**還沒在真的 iPad 上試過** |
| `core/family.js` 的槽位代號 | `assets/audio/prompts/family_{id}{,_en}.wav` | 固定四格沒有預設稱呼 |
| `modules/age2-4/caredata.js` 每樣工具的 `tip`（`CareSpots` 是從 `mascotrig.js` 的 `spots` 挑的，不用對） | `tools/draw-care.py` 畫出來的工具圖 `assets/care/care_{id}.png` | 工具碰不到該碰的地方。改了工具的畫法要重量 |
| `modules/age2-4/measures.js` 的量詞代號 | `tools/prompts.csv` 的 `num_{數字}_{代號}` 與 `assets/audio/prompts/num_{數字}_{代號}.wav` | 數數只念數字、不帶量詞（不會壞） |
| `modules/age2-4/routines.js` 每個地點 `things` 的名字、`pieces`／`alts` 的名字 | `tools/paper-scenes/shots.js` 同一個地點的 `things`（`id`、`alts`），經過 `python tools/paper-scenes.py` 變成 `modules/age2-4/routinerig.js` 與 `assets/routines/routine_{流程}_{地點}_{東西}[_{狀態}].webp` | 資料裡有、圖裡沒有：那樣東西不會出現（除錯物件的 `skipped`）；圖裡有、資料裡沒有：站在那裡、點了只彈一下（`missing`）。改了 `shots.js` 要重跑工具再跑 `web-manifest.py` |
| `modules/age2-4/routines.js` 的台詞（`hi`、`line`、`lines`、`fallLine`；畫面會在前面加 `routine_{流程}_`） | `tools/prompts.csv` 與 `assets/audio/prompts/routine_{流程}_*.wav` | 東西動了但小熊沒說話 |
| `modules/age2-4/caredata.js` 的台詞代號 `care_*` | `tools/prompts.csv` 與 `assets/audio/prompts/` | 小熊做了動作但沒說話 |
| `modules/age2-4/screens/sort.js` 最上面的 `BASKET`（籃口在哪、收進去的卡站哪、圓章貼哪；都是籃子圖的比例） | `tools/draw-sort.py` 開頭那幾個常數（`MOUTH_Y`、`MOUTH_RX`…），與它畫的 `assets/ui/sort_basket_{back,front}.png` | 卡飛不進籃口、收進去的卡整張露在外面或整張被蓋住、圓章跑出籃身 |
| `modules/age2-4/sortsets.js` 的 `SORT_SETS` 裡每一組卡的代號 | `tools/prompts.csv` 的 `sort_is_{deckId}` 與 `assets/audio/prompts/sort_is_{deckId}{,_en}.wav` | 放進籃子只念卡名，沒有「是水果！」那一句 |
| `modules/age2-4/listendata.js` 的 `ListenActs` 每個動作 `say` 裡的台詞代號（`listen_give`／`listen_first`／`listen_then`）、`ListenSets` 的 `taskLine`／`roundLine` | `tools/prompts.csv` 與 `assets/audio/prompts/{代號}{,_en}.wav` | 小熊只念東西的名字，沒有「給我」「先給我」「再給我」（沒有檔的那一段會自己跳過，不會出錯） |
| `modules/age2-4/homerooms.js` 的 `HomeRooms`（每個房間的哪樣東西通到哪個畫面、哪一間） | `modules/age2-4/routinerig.js` 的 `home.{房間}`（那樣東西的圖和位置，`python tools/paper-scenes.py home 房間` 產生）、`tools/paper-scenes/shots.js` 的 `home`、`modules/age2-4/index.js` 的 `screens`（`go` 寫的畫面要在裡面）、`CareScenes`／`Routines`（`arg` 寫的情境要存在） | 東西站在場景上但點了只彈一下，或資料寫了但場景上沒有（`app.screens.home.room.missing` 會列出來）；回家鈕回到客廳而不是出發的那一間（`findEntrance` 找不到） |
| `modules/age2-4/screens/deckpick.js` 的書櫃（每層幾本、書多大） | `modules/age2-4/routinerig.js` 的 `home.library`（三層架子空著的那一塊 `slots`、小熊的框；`python tools/paper-scenes.py home library`）、`tools/CardManifest.csv` 有幾組卡 | 書排到架子外面、撞到小熊或回家鈕（`app.screens.deckpick.shelf.layout().problems`）；卡片組多到一本小於 150 單位就要換四層的書櫃 |
| `modules/age2-4/index.js` 的 `freePlay.zones` | 各畫面的版面（格子、小熊在哪） | 雲和星星跑到格子後面點不到 |
| `modules/age2-4/routinerig.js` 的 `care`（小熊的框 `bear`、櫃子四格 `slots`） | `tools/paper-scenes/shots.js` 的 `care`、`props-care.js` 的櫃子 | 工具沒有落在櫃子的格子裡、小熊沒站在墊子上。改了房間要重跑 `python tools/paper-scenes.py care` |
| `modules/age2-4/machinerig.js`（工地三台機械每一片的圖、位置、關節；`python tools/machine-rig.py` 產生，不要手改） | `tools/paper-scenes/machines.js`（畫法、每一片怎麼拆、關節能動多少）、`modules/age2-4/sitekit.js`（照位置表把一台組起來）、`web/assets/site/mach_*.png` | 機械的某一片歪掉、脫臼、露縫；要改樣子和關節範圍改 `machines.js` 再重跑工具，之後跑 `web-manifest.py` |
| `modules/age2-4/sitedigger.js`／`sitedozer.js`／`sitecrane.js` 最上面的常數（土堆、砂石車、箱子在場地的哪裡，單位 S） | `modules/age2-4/routinerig.js` 的 `site.*`（`slots[0]` 地面線、`bear` 小熊的框；`python tools/paper-scenes.py site`）、`machinerig.js` 裡那一台的大小和手臂長度 | 鏟斗搆不到土堆或車斗、吊鉤升不到箱子上面、機械浮在地面線上面；每一台的 `layout().problems` 會講 |

**背景的泡泡**（2026-12-03，使用者要「可以戳破的感覺」）：八顆大小不一的泡泡從底下慢慢飄上去，戳到就破掉、濺出一圈小水珠與一圈往外擴的圓，
聲音是同一聲「噗」變音高（小泡泡高、大泡泡低），過一兩秒底下再冒一顆。只在自由玩的畫面、在所有畫面的後面（飄到格子後面就看不到也戳不到）、
不計數不給獎勵。數量、大小、速度、水花都是 `core/ambient.js` 最上面「泡泡」那一段的常數。`zones`（登記在 `modules/age2-4/index.js`）每個畫面三格裡中間那一格是舊版那顆固定泡泡的範圍，現在沒有用到。

## 怎麼檢查

`node tools/web-check.mjs` 自動走一遍（每個畫面、每個入口、書櫃每一組、流程每一站、大人那幾頁；改共用的程式之前先 `--save 檔.json`，改完 `--against 檔.json` 比對，用法寫在那支檔開頭）。
要自己看的時候：網址加 `?debug` 之後，瀏覽器的 Console 裡有 `window.__babyapp`：
`errors` 是到目前為止所有沒接住的錯誤（正常是空的），`app.current` 是現在的畫面，`app.show('find')` 直接跳到某個畫面（網址加 `?show=find` 是開機後自動跳，平板上沒有 Console 時用），
`app.screens` 是每個畫面的根 Node（`node.nodes` 子物件、`node.label` 名字、`node.toWorld(0, 0)` 在頁面上的位置），
`app.ambient.info` 是背景那一層的狀態。2026-12-03 用這些從首頁真的點進每個畫面、把點得到的東西各點兩下、長按回首頁，
每個畫面都沒有錯誤；那是當場在瀏覽器裡打的指令，沒有留成檔案。

用程式測要注意：**測試用的瀏覽器視窗不在最前面時 `requestAnimationFrame` 完全不跑**（截圖的那一下才動幾幀），
長按、錄音鈕、協程都會卡住不動，看起來像壞掉。那時自己推時鐘：`setInterval(() => __babyapp.app.pixi.ticker.update(performance.now()), 16)`。
麥克風與選檔視窗程式按不了：錄音用假的 `getUserMedia`（振盪器接 `createMediaStreamDestination`）、
選照片用 `DataTransfer` 把檔塞進那個 `<input type=file>` 再發 `change`。

給大人看的說明（`shell/help.js`，設定頁右上的「？」）：第一次長按首頁的齒輪會先到說明頁一次，之後直接進設定。
要再測「第一次」，先 `localStorage.removeItem('babyapp.help.seen')` 再真的長按齒輪（`app.show('settings')` 直接跳不會自動開）。
設定頁「加到主畫面」那一條只在 `navigator.standalone === false` 時出現，電腦上用
`Object.defineProperty(navigator, 'standalone', { value: false, configurable: true })` 之後重新進設定頁來看。

聽小熊說（`modules/age2-4/screens/listen.js`，2026-12-10）：除錯物件是 `app.screens.listen.game`（**不是 `.listen`**——那是 Node 接事件的方法）。
`game.give(cardId)` 走跟點一下一樣的路；`game.targets` 是這一題要的幾樣、`game.expected` 是現在這一步要的、`game.phase` 要等到 `'waiting'` 而且 `game.busy === false` 才收東西（小熊念題目時不收）。
要看小熊「想念什麼」看 `game.lastScript`（台詞鍵、卡的 id、`'pause'`；聲音檔還沒做也看得到），`game.lastLine` 是實際送去播的檔。
拖曳要自己發事件：對 canvas 發 `pointerdown`（座標用 `game.itemCenter(cardId)`）、對 `window` 發幾個 `pointermove` 和一個 `pointerup`（終點用 `game.bearCenter()` 或 `game.emptyCenter()`）。
版面看 `game.layout().problems`（要是空的；1600×900 和 1024×768 都要看，改了視窗大小先 `renderer.resize`）。要回到預設一步：`localStorage.removeItem('babyapp.listen.steps')`。

小熊的拆片動畫（`core/mascot.js`，2026-12-06）：每一隻小熊的節點上有 `puppet`，看得到現在的狀態——
`puppet.pose` 現在的表情、`puppet.lively` 這個畫面會不會做小動作（照那一組 `index.js` 的 `freePlay`）、`puppet.blink.count` 眨了幾次、
`puppet.fidget.count` 做了幾次小動作、`puppet.mouth.frame` 嘴在哪一格（0 閉、1 小開、2 大開）、`puppet.parts` 每一片的 Node、
`puppet.joints` 每一節現在在哪（`armL`／`armR` 手轉幾度——逆時針為正，所以畫面左邊那隻往外抬是負的；`rot` 頭、`drop` 整隻往下移多少、`ear`）、
`puppet.wave.count` 揮了幾次手、`puppet.ear.count` 抖了幾次耳朵、`puppet.rigVersion`（要是 2）。`puppet.sitting` 是不是坐著。試動作：`小熊.wave('r', 3)`、`小熊.react('think', 3)`、`小熊.sit()`／`小熊.sit(false)`。
小熊的節點名字叫 `Mascot`，每個有小熊的畫面都掛在 `畫面.mascot`（例如 `app.screens.home.mascot`；首頁的小熊在場景裡面，不是畫面直接的子物件。注意 `nodes` 只列直接的子物件，要找包在裡面的得一層一層往下找）。
要測動嘴，聲音得先解鎖（用工具真的點一下），然後看 `VoiceService.mouthLevel`（0～1；叫聲、音效、兒歌旋律播的時候是 0）。
眨眼和小動作隔好幾秒才一次，不想等就自己推時鐘推快一點（每次 `ticker.update(t)` 把 t 加 1/60 秒的毫秒數，連推幾千次）。
每一片對不對不用在 App 裡看：`python tools/bear-rig.py` 自己會把每個表情疊回去跟整隻直接畫的比，對照圖在 `Builds/mascot-check/`（`wear.png` 是每樣配件戴起來的樣子）。小熊身上有名字的點問 `小熊節點.point('mouth')`（`mascotrig.js` 的 `spots`）。

數數（`modules/age2-4/screens/count.js`）：除錯物件是 `app.screens.count.counting`——`card`、`deckId`、`food`（是不是吃的：只有水果才說好好吃）、`total`、`done`、`lastScript`（最後一次送去念的那一串）、`tap(i)` 走跟點一下一樣的路。

工地（`modules/age2-4/screens/site.js`，2026-12-14 重做）：`app.show('site', 'digger'|'dozer'|'crane')`（要從別的畫面過來才會換機械），除錯物件是 `app.screens.site.site`——
`machine`／`ready`／`phase`（idle／manual／auto／back）／`auto`／`pointer`、`state`（那一台自己的狀態）、`taps`／`drags`／`ignoredTaps`、`spots`（有名字的位置）、`layout().problems`。
不用發事件就能試：`site.tap()`（點一下＝自己做一輪）、`site.press(x, y)`／`drag(x, y)`／`release()`（場地座標的看不見的手指，單位 S，原點是畫面中間的地面線）。
要發真的手指：`site.point(x, y)` 或 `site.center('heap')` 拿螢幕座標，對 `app.pixi.canvas` 發 `pointerdown` → 幾個 `pointermove` → `pointerup`（三種都發在 canvas 上、同一個 `pointerId`、`bubbles: true`）；
點一下是 down＋up 在同一點、中間不發 move。視窗不在最前面時記得自己推時鐘，不然機械不會動、也追不到手指。

上幼稚園（`modules/age2-4/screens/routine.js`，2026-12-07）：`app.show('routine', 'kindergarten')` 進去（要從別的畫面過來），除錯物件是 `app.screens.routine.routine`——
`placeId`／`placeIndex`／`places` 現在在哪個地點、`transitioning` 是不是正在換地點（換的時候點東西、按箭頭都不算）、`go(n)` 直接跳到第 n 個地點、
`things` 場景上有哪些東西、`missing` 圖裡有但資料沒寫的、`skipped` 資料有但圖沒有的（兩個正常都是空的）、
`busy` 正在動的、`steps` 有幾步的東西走到第幾步、`alts` 現在換成哪張圖、`toys` 積木疊了幾塊這種狀態、`taps`、`lastLine`、`lastSound`、`talking`。
`layout()` 回四個陣列（東西跑出畫面的、點擊範圍小於 160 的、壓到三顆鈕的、點擊範圍互相蓋太多的），都是空的才對；改了場景或換了視窗比例都要再叫一次，
至少量 1600×900 和 1024×768（4:3 左右會被裁掉），再量一個比 16:9 寬的手機比例（例如 800×388：場景照高放滿、兩邊是鏡像，上下不能被裁）。`poses()` 列出沒回到原位的東西（動作做完應該是空的）。
`testAct('bear', 'hop', { … })` 不管資料怎麼寫，直接叫某樣東西做某個動作——資料裡還沒用到的動作（visit、feed、eat、dim、cycle）用它試。
場景上的東西是在**按下去**的那一刻反應（不是放開），所以對 canvas 發一個 `pointerdown` 就夠。
**用工具改視窗大小之後畫布不會自己跟著變**（Pixi 的 resize 等 `requestAnimationFrame`，而測試的視窗不在前面時它不跑）：
先叫 `__babyapp.app.pixi.renderer.resize(innerWidth, innerHeight)` 再量，不然量到的是舊尺寸。
圖對不對不用在瀏覽器裡看：`python tools/paper-scenes.py kindergarten` 自己會把每一片疊回去跟整張圖比，對照圖在 `Builds/paper-check/`。

## 還沒做、還沒驗的

- **以前靠 Unity 做的幾樣東西現在沒有工具**：兒歌旋律的合成、介面音效的合成、程式畫的圖（圖示、色球、形狀、配件、背景的雲與泡泡）、
  把叫聲調成一樣大聲並剪成開頭 2.6 秒、每個畫面點一輪的自動檢查。做好的檔都在 `assets/` 裡照常用，要做新的得先用 Python 重寫（清單在根目錄的 CLAUDE.md）。
- 選照片後沒有裁切畫面；家人卡不進找一找／配對。
- **沒在實機上跑過**：iPad 的 Safari、Android 的 Chrome、直拿時轉 90 度、瀏海的安全區，都只在電腦的瀏覽器裡看過。
  2026-12-03 新加的三樣尤其要在 iPad 上試：
  - 真的麥克風（權限詢問、錄出來的聲音、iPad 的 `MediaRecorder` 錄的是 mp4，轉 WAV 那一步只在電腦的 Chrome 上驗過）；
  - 真的選照片（iPhone／iPad 的 HEIC 照片、直拍的照片有沒有轉正）；
  - 離線：iPad 給一個網站的儲存空間上限（43 MB 放不放得下）、加到主畫面之後斷網開不開得起來、放很久之後資料還在不在。
