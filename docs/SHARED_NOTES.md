# 共用清單：好用的資源、素材、做法，和踩過的坑

<!-- 公版：這個檔是 claude-shared 的 sync.py 產生的，不要在這裡改（要改去公版 repo 改，再跑 sync.py）。專案自己的事寫在 docs/PROJECT_SETTINGS.md。 -->
<!-- 公版版本：d402392（2026-12-28） -->

> 每個專案查到、試過、踩過的，記在這一份，所有接了公版的專案都看得到。
> 什麼時候要記、記完要做什麼，見 `docs/DEVELOPMENT_WORKFLOW.md` 的「共用清單」一節。
> **只在公版 repo 改這個檔**（專案裡的是複製品），改完 commit、跑 `sync.py`。
> **這份會跟著專案進到公開的 repo**：不寫金鑰、密碼、帳號、信箱、私人網址、本機路徑。要提到金鑰就只寫「放在專案不進版控的檔」。
> 這份和角色的失誤紀錄（`docs/ROLE_FEEDBACK.md`）是公版裡僅有的兩個可以寫專案名字的檔。

找資源、找素材、要用一種沒用過的做法之前，先看這裡有沒有；有就照著用，發現寫的已經過時就順手改掉。

每一條的名稱後面用括號寫日期（查到或踩到的那天）。條款、價格、數量這類會變的事，離那個日期久了要重查。

## 資源

工具、函式庫、服務、資料來源、參考文件。每條寫：**名稱**、用途、來源（網址）、授權或費用、哪個專案用過、注意的事。

### 找素材的來源站

找素材時先從這幾個站查起，但不要只查這幾個；找到新的好來源就加進來。「能不能自動讀取」是指 agent 抓不抓得到頁面——抓不到的要人自己打開看。

- **itch.io 的素材區**（2026-12-24）
  - 有什麼：個人作者放的遊戲素材，圖、特效、動作、聲音都有，免費和自訂價格的很多。
  - 來源：https://itch.io/game-assets
  - 授權：每一頁各自寫，沒有統一的；有些作者只在說明文字裡寫一句，要整頁讀。
  - 能不能自動讀取：可以。
  - 哪個專案用過：PaperRogue（找特效、找動作時查過）。
- **Kenney**（2026-12-24）
  - 有什麼：大量的 2D／3D 遊戲素材包，風格乾淨統一。
  - 來源：https://kenney.nl/assets
  - 授權：CC0（使用者 2026-12-24 親自看過其中兩包的官方頁；別的包要用時各自看）。
  - 能不能自動讀取：**不行**，官方站擋自動讀取，要人自己打開看。
  - 哪個專案用過：PaperRogue（只查過）。
- **OpenGameArt**（2026-12-24）
  - 有什麼：社群上傳的遊戲素材，歷史久、量大。
  - 來源：https://opengameart.org
  - 授權：每一件各自標，同一頁可能列好幾種授權，要看清楚是哪一個檔。
  - 能不能自動讀取：**不行**，試過的頁面都被擋，要人自己打開看。
  - 哪個專案用過：PaperRogue（只查過）。
- **Fab**（2026-12-24）
  - 有什麼：付費和免費的素材市集，圖、特效、模型、聲音。
  - 來源：https://www.fab.com
  - 授權：商品頁只寫摘要，完整條款通常在下載包裡，買之前看不到全文。
  - 能不能自動讀取：商品頁可以。
  - 哪個專案用過：PaperRogue（只查過）。
- **ambientCG**（2026-12-24）
  - 有什麼：立體材質用的整套貼圖（顏色、法線、粗糙度），紙、紙板、木頭、布、金屬等。
  - 來源：https://ambientcg.com
  - 授權：全站 CC0 1.0，不用標示、可商用、可以把原檔放進產品。授權頁 https://docs.ambientcg.com/license 由兩個 agent 各自打開看過。
  - 能不能自動讀取：單一素材的頁面和授權頁可以；**分類清單頁讀不到**，要人自己看縮圖挑。
  - 哪個專案用過：PaperRogue（只查過）。
- **Poly Haven**（2026-12-24）
  - 有什麼：貼圖、3D 模型、環境光圖。
  - 來源：https://polyhaven.com
  - 授權：全站 CC0，不用標示。授權頁 https://polyhaven.com/license 由兩個 agent 各自打開看過。
  - 能不能自動讀取：授權頁和單一素材頁可以；**素材清單讀不到**，要人自己進站搜尋。使用者 2026-12-24 進站搜尋過，有紙類的貼圖（是哪幾件沒有記下來）。
  - 哪個專案用過：PaperRogue（只查過）。
- **TextureCan**（2026-12-24）
  - 有什麼：立體材質用的貼圖，頁面會寫明能不能無縫拼接。
  - 來源：https://www.texturecan.com
  - 授權：全站 CC0 1.0，不用標示、可商用。條款頁 https://texturecan.com/terms/ 由一個 agent 打開看過（第一個沒找到這一頁）。
  - 能不能自動讀取：可以。
  - 哪個專案用過：PaperRogue（只查過）。
- **Quaternius、KayKit**（2026-12-23）：兩位作者自己的站，主要是 3D 模型和骨架動作，多半 CC0 但要逐包看。網址和細節見下面「素材」一節。能自動讀取。

## 素材

圖、聲音、字型、動作資料、模型這類可以放進產品的東西，和**查過不能用的**（免得別的專案再查一次）。每條寫：**名稱**、用途、來源（網址）、授權、哪個專案用過、注意的事。

### 可以用

- **KayKit Character Animations**（2026-12-23）
  - 用途：人形角色的骨架動作（FBX／GLTF），當動作的依據。
  - 來源：https://kaylousberg.com/game-assets/character-animations （itch：https://kaylousberg.itch.io/kaykit-character-animations ）
  - 授權：CC0，可商用、不用標示。作者請求不要轉賣沒改過的原檔。
  - 哪個專案用過：PaperRogue（查過條款、列為動作依據；條款頁由另一個 agent 獨立打開核對過）。
  - 注意：官網寫 133 個、itch 寫 161 個動作；頁面沒列動作清單，有沒有某個特定動作要下載才知道。
- **Quaternius Universal Animation Library**（2026-12-23）
  - 用途：同上，人形角色的骨架動作。
  - 來源：https://quaternius.com/packs/universalanimationlibrary.html
  - 授權：CC0。免費的 Standard 版 45 個動作；Pro、Source 版要付費。
  - 哪個專案用過：PaperRogue（同上，查過條款）。
  - 注意：同一個作者的其他包有些不是 CC0（不准原樣轉賣），要逐包看。

- **Kronbits 1000 Particles pack**（2026-12-24）
  - 用途：2D 粒子貼圖（煙、塵這類），當粒子或貼片的貼圖。
  - 來源：https://kronbits.itch.io/particle-pack
  - 授權：CC0；同一頁寫「They are under CC0 license.」「no credit needed」，個人與商用都可。核對狀態：作者頁由兩個 agent 各自打開看過。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：免費（自訂價格可填 0）。1000 張、每張 512×512，一個壓縮檔約 92 MB；帶透明的 PNG 是從預覽圖的說明推的，頁面沒有規格欄。是單張不是序列圖。裡面有哪些種類、畫法合不合要下載看圖才知道。頁面標沒有用生成式 AI。
- **Brackeys VFX Bundle**（2026-12-24）
  - 用途：粒子貼圖、序列圖的合集。
  - 來源：https://brackeysgames.itch.io/brackeys-vfx-bundle
  - 授權：CC0；同一頁寫「released under a Creative Commons Zero」，不用標示。核對狀態：作者頁由兩個 agent 各自打開看過。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：免費，約 26 MB。**是別人作品重新打包的合集**（Picster、Kenney、Thomas Iché、CodeManu），頁面請使用者去看原作者；各部分原本的授權沒有分開核對過，要放進販售的產品前回原作者頁查。張數與格式頁面沒寫，要下載才知道。頁面標沒有用生成式 AI。

- **ambientCG 的紙和紙板材質：Paper 001、Paper 002、Cardboard 001、Cardboard 002**（2026-12-24）
  - 用途：紙張、牛皮紙、紙板的材質貼圖；疊在 2D 圖上做紙的質感時只用其中的顏色圖。
  - 來源：https://ambientcg.com/view?id=Paper001 、https://ambientcg.com/view?id=Paper002 、https://ambientcg.com/view?id=Cardboard001 、https://ambientcg.com/view?id=Cardboard002
  - 授權：CC0 1.0（全站）；授權頁寫「All ambientCG assets are provided under the Creative Commons CC0 1.0 Universal License.」核對狀態：授權頁和四個素材頁由兩個 agent 各自打開看過。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：免費。Paper 002 只有 JPG，其餘 JPG 和 PNG 都有；1K 起跳（Paper 到 4K、Cardboard 到 8K），網頁用的話拿 1K 或 2K 的 JPG。頁面沒有寫能不能無縫拼接，只有一個 Tiling Preview 分頁。**使用者 2026-12-24 親自看過紙類和紙板類的清單，說有合用的**；是哪幾個編號、能不能無縫拼接沒有記下來，要用時再看一次。
- **TextureCan 的 Paper 0012（撕邊紙板）**（2026-12-24）
  - 用途：有撕邊的紙板貼圖。同站還有摺痕、皺紙的幾張（Paper 0004、0005、0024，沒打開過）。
  - 來源：https://www.texturecan.com/details/138/
  - 授權：CC0 1.0（全站）；條款頁 https://texturecan.com/terms/ 寫「No credit or attribution is required」，可商用。核對狀態：條款頁只有一個 agent 打開看過。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：頁面寫明「seamless and tileable」，1K／2K／4K；檔案格式頁面沒寫。**使用者 2026-12-24 親自看過圖，說合用。**

- **Kenney Particle Pack、Kenney Smoke Particles**（2026-12-24）
  - 用途：粒子、光暈、煙、爆炸、閃光的單張貼圖。
  - 來源：https://kenney.nl/assets/particle-pack 、https://kenney.nl/assets/smoke-particles
  - 授權：CC0。核對狀態：**使用者 2026-12-24 親自打開官方頁看過，兩包都是 CC0**（官方站擋自動讀取，agent 讀不到）。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：一包幾張、單張尺寸沒有記下來。別人轉包的 repo 寫 80 張，不確定等於官方完整包。
- **CodeManu 的 Free VFX asset pack（OpenGameArt）**（2026-12-24）
  - 用途：特效的序列圖。
  - 來源：https://opengameart.org/content/free-vfx-asset-pack
  - 授權：CC0。核對狀態：**使用者 2026-12-24 親自打開看過授權欄**（這個站擋自動讀取）。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：內容、格式、張數沒有記下來。
- **plaggy 的 CC0 PBR paper textures（OpenGameArt）**（2026-12-24）
  - 用途：紙張的材質貼圖。
  - 來源：https://opengameart.org/content/cc0-pbr-paper-textures
  - 授權：CC0。核對狀態：**使用者 2026-12-24 親自打開看過授權欄**，也說有合用的。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：格式、尺寸、能不能無縫拼接沒有記下來。

### 有條件

- **Mixamo**（2026-12-23）
  - 用途：人形角色的骨架動作，線上套到自己的模型再下載。
  - 來源：https://www.mixamo.com
  - 授權：可以做進產品，不能散布原始檔；「從動作抽出來的數值」算不算，條款沒寫。
  - 哪個專案用過：PaperRogue（只當形狀參考，不照抄數值）。
  - 注意：three.js 官方範例裡的 Soldier.glb、Xbot.glb 是 Mixamo 的，一樣只當參考。
- **CMU 動作捕捉資料**（2026-12-23）
  - 用途：真人動作捕捉的骨架動作資料。
  - 來源：https://github.com/meshula/cmu-mocap （BVH 轉檔）
  - 授權：轉檔 repo 的說明引原單位「研究與商業專案都可用」，但原單位的網站當天連不上，只有這一個入口，沒有第二個來源核對。
  - 哪個專案用過：PaperRogue（只查過，沒用）。

- **PVFX Foundry（453 Free Pixel-Art VFX）**（2026-12-24）
  - 用途：像素風的特效序列圖（煙、火花等 453 個效果，2640 張透明 PNG 加時序的 JSON）。
  - 來源：https://nerijs.itch.io/pvfx-foundry-thirteen （網址寫 thirteen，頁面標題是 453 Free Pixel-Art VFX，兩個對不上，可能改過名）
  - 授權：頁面寫「CC0 1.0 Public Domain」「No attribution is required.」，商用可。核對狀態：作者頁由兩個 agent 各自打開看過。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：放在有條件是因為兩件事：是像素風，不是像素風的專案多半不合；頁面標「AI Assisted」（作者說圖是參數化程式畫的、不是擴散模型生成，程式由 AI 協助寫），上架的平台對 AI 內容有規定的話要自己對。免費，約 50 MB。
- **Paper Cutout Action VFX Vol. 1**（2026-12-24）
  - 用途：剪紙風的特效序列動畫，32 個（8 種效果各 4 種變化，每個 24 格；有紙片爆開、撕紙煙團、打擊星、碎片噴出這類）。
  - 來源：https://www.fab.com/listings/839b4eef-f79f-42f5-9b03-5bb5e0d71b5d
  - 授權：不是 CC0。商品頁寫「Royalty-free for commercial and personal projects, with no attribution required」「No resale or redistribution as an asset pack」。核對狀態：商品頁由兩個 agent 各自打開看過；**完整條款在下載包裡，沒核對到**，能不能跟著網頁版產品一起散布要買了看條款才知道。
  - 哪個專案用過：PaperRogue，只查過、還沒用。
  - 注意：付費（2026-12-24 看到的標價約 99 新台幣，未含稅）。每格 768×768，有 PNG 序列和 5×5 的圖集（3840×3840）。畫法只看過文字描述，要看圖才知道。

### 查過不能用

沒有留網址的，要用之前照名稱重查。日期是 2026-12-23 的三條是 PaperRogue 找骨架動作來源時查的。

- **Bandai Namco Research Motion Dataset**（2026-12-23）：動作捕捉資料。CC BY-NC，不能商用。
- **Ubisoft LaFAN1**（2026-12-23）：動作捕捉資料。CC BY-NC-ND，不能商用、不能改作。
- **Impact FX（RagnaPixel）、OpenGameArt 上的 2DFX Impact spritesheets**（2026-12-24）：打擊特效序列圖。這兩個**不是確定不能用，是沒查成**——搜尋摘要說是要標示作者的授權（CC BY），但頁面沒打開或被擋；記在這裡是免得下次當成沒人看過。
- **Meshy 的紙板貼圖、AITextured 的 Folded Paper**（2026-12-24）：紙類貼圖。**沒查成**，只看到搜尋摘要；摘要說第一個是 CC0、第二個是自家的授權（不是 CC0）。
- **Spine 官方執行庫**（2026-12-23）：2D 骨架動畫的播放程式庫。要求自己持有編輯器授權才能用。

## 做法

試過、確定有用的做事方式（流程、技巧、寫法）。每條寫：**做法**、用在什麼時候、為什麼有用、哪個專案用過。已經寫成公版規則的不用再記在這裡。

- **找不到合風格的現成特效包時，拿中性的白色粒子貼圖在程式裡染色、疊材質**（2026-12-24）
  - 用在：專案有特定畫風（紙片、手繪），而免費可商用的特效包幾乎都是像素風或寫實風的時候。
  - 為什麼：2026-12-24 找過一輪，沒有免費、CC0、又明確是紙片風的序列圖包；專案自己有生圖流程的話，碎片這類有形狀的東西自己做通常比找的合。**這條是找的時候的判斷，還沒實際做過**，做過的專案請回來改這一條。
  - 哪個專案用過：PaperRogue（只是判斷，還沒做）。
- **大的方向性提案，同時叫幾個不同視角的質疑者各看一遍**（2026-12-24）
  - 用在：定錯了要重做一大塊、同時牽涉玩法、畫面、實作的提案。
  - 為什麼：第一次用（三個視角：風格、使用者、實作與成本）的結果——三份共 31 條，只有兩三件事重疊；最要緊的一條是兩個視角各自獨立撞到的；硬限制的問題只有實作視角抓到；提案人回應後 26 條接受、5 條部分接受，建議的範圍大幅縮小。代價是三支用最貴一級的模型各跑四到八分鐘，加上提案人回應一輪。只有一次的結果，還不能說每次都值得。
  - 注意：提案拿現有的圖當基準時，要先確認那張圖在實際畫面上真的有在用。
  - 哪個專案用過：PaperRogue。
- **授權條款查完，另開一個 agent 獨立打開條款頁核對**（2026-12-23）
  - 用在：要決定一份素材或資料「能不能商用」的時候。
  - 為什麼：查的那一個容易照搜尋結果的摘要寫，或把別的版本的條款當成這一版的；第二個只拿到網址和結論、自己打開看，抓得到這種錯。連不上的頁面要寫「沒核對到」，不要當成核對過。
  - 哪個專案用過：PaperRogue。

## 坑

踩過的問題。每條寫：**狀況**（看到什麼）、原因、怎麼解、哪個專案踩到。

- **在 Windows 上跑指令，使用者的畫面會跳出視窗**（2026-12-13）
  - 狀況：開本機伺服器、開無頭瀏覽器、跑背景程式時，使用者正在用的畫面跳出終端機或瀏覽器視窗；子代理更常發生。
  - 原因：預設的啟動方式會開新視窗；子代理看不到主對話知道的規矩。
  - 怎麼解：伺服器用 `Start-Process … -WindowStyle Hidden` 或背景執行；無頭瀏覽器用 `--headless=new`；不要觸發真的檔案下載。**派工的提示裡要明寫這一條**，子代理不會自己知道。
  - 哪個專案踩到：PaperRogue。
- **改完角色定義馬上試跑，跑的還是舊定義**（2026-12-28）
  - 狀況：同步了新的 `.claude/agents/{角色}.md`，在同一個對話裡叫那個角色，行為完全沒變，看起來像新規則沒用。
  - 原因：那個對話用的還是先前載入的 agent 定義（從那次的執行紀錄查到，裡面沒有新加的字）；同一個對話裡改叫 skill 那一份（`/角色名`）就是新的。
  - 怎麼解：改完用 skill 那一份試跑，或開新的對話再試。判斷有沒有效之前，先確認跑的是新定義。
  - 哪個專案踩到：BabyApp。
