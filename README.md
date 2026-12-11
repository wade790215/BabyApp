# 我會認東西（BabyApp）

給 2～3 歲小孩的認知學習 App，在瀏覽器裡跑：iPad 用 Safari 打開網址就能玩，「加入主畫面」之後是全螢幕、沒有網路也能玩。
用 PixiJS 8 寫的，沒有建置步驟。

- 八個主題：動物、水果、交通工具、工程車、顏色、生活用品、身體、形狀，共 77 張卡，每張有圖、中英文名稱語音，多數有叫聲
- 十一種玩法：看卡片、摸一摸會叫、找一找、數數、配對、拼圖、畫畫、餵小熊、換裝、工地、兒歌——沒有計時、沒有分數、沒有答錯
- 家人相片卡與錄音：照片與聲音只存在那台平板的瀏覽器裡，不用帳號、不上傳
- 每一段聲音（卡片名稱、叫聲、小熊的話、歌名、音效）都可以在家長設定的「錄音室」換成自己錄的；可以備份成一個檔、換平板時還原
- 中英文可切換；按鈕都是圖示（小孩不認字），文字要在家長設定打開才出現

> 這個專案原本是 Unity 做的，2026-12-03 起只留網頁版。Unity 專案的最後一版在 git 的 `unity-final` 標籤。

## 怎麼跑

需要 Python 3（只用標準庫）。

```
python tools/web-serve.py      # 開本機伺服器，http://localhost:8137
```

同一個 Wi-Fi 底下的平板開 `http://<這台電腦的區網 IP>:8137`（伺服器啟動時會印出來）。網址後面加 `?debug` 會把錯誤訊息顯示在畫面底下。

## 日常流程

```
改程式                → 重新整理瀏覽器就是新的
加圖、加聲音、改卡片   → python tools/web-manifest.py   （重寫素材清單，順便講哪裡沒接上）
放到網路上            → tools\web-deploy.cmd           （打包、上傳到 Cloudflare Pages）
```

素材靠**檔名**接線，所以檔名一定要跟卡片代號一樣（一律小寫）：

| 東西 | 放哪裡 |
|---|---|
| 卡片的圖 | `web/assets/cards/{cardId}.png` |
| 主題的封面 | `web/assets/covers/cover_{deckId}.png` |
| 卡片的中文／英文名稱 | `web/assets/audio/cards/{cardId}.wav`、`{cardId}_en.wav` |
| 卡片的叫聲 | `web/assets/audio/cards/{cardId}_sound.wav`（整組共用的叫 `{deckId}_sound.wav`） |
| 小熊台詞、歌名、配件名稱 | `web/assets/audio/prompts/`（清單在 `tools/prompts.csv`） |

要加卡片或主題：改 `tools/CardManifest.csv`（deckId, deckName, deckNameEn, sortOrder, themeColor, cardId, cardName, cardNameEn），丟圖和聲音，跑 `python tools/web-manifest.py`。程式不用改。
名稱語音中文用 `python tools/make-voices-gemini.py --cards --only <前綴>`（做到暫存區，再加 `--apply` 搬進去）、英文用 `python tools/make-voices-azure.py --cards --only <前綴>` 做（各要一把金鑰，怎麼放寫在兩支工具開頭的說明；其他做法見 [docs/語音素材指南.md](docs/語音素材指南.md)）；圖怎麼生見 [docs/AI圖片生成指南.md](docs/AI圖片生成指南.md)。

## 資料夾

```
web/                  整個網站（index.html、src/ 程式、vendor/ PixiJS、assets/ 圖與聲音）
  README.md           程式怎麼寫：結構、版面系統、家人卡與錄音、離線、怎麼檢查
tools/
  CardManifest.csv    卡片內容清單 ← 要加卡片就改這個
  prompts.csv         小熊台詞清單
  web-manifest.py     照 web/assets/ 重寫素材清單，講哪裡沒接上
  web-serve.py        本機伺服器
  web-pack.py         打包成 Builds/web-site/（填離線清單）
  web-deploy.cmd      打包＋上傳到 Cloudflare Pages
  make-voices-gemini.py  用 Gemini 語音做中文的名稱與台詞
  make-voices-azure.py   用 Azure 語音做英文的名稱與台詞
  knockout-white.py      去白底
  site-digger-layers.py  把挖土機的卡片圖切成工地用的八層
  ogg-strip-skeleton.py、fetch-commons-sounds.py、gen-images.py   處理叫聲與生圖的小工具
docs/
  DEVELOPMENT_WORKFLOW.md   開發流程與驗收回報格式（公版，跟別的專案共用，不要在這裡改）
  PROJECT_SETTINGS.md       這個專案的流程設定（怎麼驗收、硬限制、研究對象）
  素材授權.md               每樣素材的出處，與發佈前要處理的事
  AI圖片生成指南.md、語音素材指南.md
  research/、specs/         每個功能動手前的研究與規格（多半寫於 Unity 版的時候）
CLAUDE.md             給 AI 助手看的專案指引：鐵律、程式地圖、素材現況、待辦
```

## 幾個刻意的設計決定

- **沒有分數、計時、關卡、答錯懲罰**。選錯不是錯：錯的淡掉、對的亮起來、小熊說「在這裡！」然後換題。
- **回首頁要長按**。小孩亂點不會跳離現在的畫面。
- **永遠是橫的**。直拿平板時整個畫面轉 90 度。
- **缺素材的卡會被跳過**，所以素材可以慢慢補，中途不會出現空白卡。
- **背景會動但很安靜**：自由玩的畫面有雲、星星、可以戳破的泡泡；有題目的畫面背景不接點擊。點了只有一個小動作和一聲「噗」，不計數、不給獎勵。

## 素材授權

卡片圖是 AI 生成的，叫聲來自 Wikimedia Commons（CC BY／BY-SA／公有領域），語音是 Azure 合成的，兒歌旋律是程式合成的。
出處與**發佈前要處理的事**在 [docs/素材授權.md](docs/素材授權.md)——那些處理完之前，放在網路上的那一份只給自己家裡的人用。
PixiJS 是 MIT 授權（`web/vendor/PIXI-LICENSE.txt`）。
