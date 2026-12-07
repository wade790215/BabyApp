# 剪紙風場景的畫圖工具（互動情境用）

「上幼稚園」這類互動情境的每一個地點，是一張鋪滿畫面的剪紙場景。這裡的程式在瀏覽器裡把場景畫出來、
拆成一片一片、存成檔，App 再照位置表擺回去。**這些程式不會進網站**，網站只吃它產生的圖和位置表。

```
python tools/paper-scenes.py kindergarten                    # 重畫這個情境的每一個地點
python tools/paper-scenes.py kindergarten gate class         # 只畫這幾個
python tools/web-manifest.py                                 # 畫完一定要跑，重寫素材清單
```

它會開瀏覽器畫（要 Chrome、Edge 或 Firefox；Safari 存不出 WebP），每個地點自己檢查，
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
| `web/src/core/routinerig.js` | 位置表（**工具產生的，不要手改**） |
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
- 整張圖要在左右 0.15～0.85 之間（4:3 的平板兩邊各裁掉 0.125）。
- 不能進三個角：右上（回家鈕）、右下（下一個）、左下（上一個）。
- 任兩樣的點擊範圍重疊不能超過小的那個的 25%；每一樣的正中間不能被前面的蓋住。

## 檔案

| 檔 | 誰寫的 | 內容 |
|---|---|---|
| `LICENSE-papercraft.txt`、`lib/*.js` | 第三方（papercraft，MIT），**原封不動** | 紙的質感、紙卡、動態、聲音 |
| `harness-2d.js` | 第三方，**我們改過**（見下面） | 鏡頭、地面、紙卡、影子怎麼畫 |
| `props.js` | 自己寫 | 每一樣東西怎麼畫（房子、樹、角色、教室的牆、積木、齒輪…） |
| `world-school.js`、`world-indoor.js` | 自己寫 | 兩個世界：幼稚園外面、教室裡面（地面怎麼印、固定擺哪些東西） |
| `shots.js` | 自己寫 | 每個情境的每個地點：哪個世界、鏡頭、哪幾樣可以點 |
| `shoot.html`、`shoot.js` | 自己寫 | 把一個地點畫出來、拆開、檢查、存檔 |
| `../paper-scenes.py` | 自己寫 | 本機的小伺服器：接圖、接位置表、印報告 |

## 加一個地點

1. `shots.js` 在那個情境底下加一筆（照「四個空白＋名字: {」的寫法，工具是照這個找地點的）。
   `things` 的 `id` 就是 `web/src/core/routines.js` 裡的名字。
2. 要新的紙卡就在 `props.js` 加（開頭有三條畫的時候要記得的事）；要新的世界就寫一支 `world-{名字}.js`，
   `export const harness`（顏色、光）、可以有 `export const view`、`export function build(H, shot, put)`。
3. 跑工具，看報告和 `Builds/paper-check/` 的對照圖，調到「都過了」。
4. `routines.js` 加那個地點每樣東西點了怎樣，`tools/prompts.csv` 加台詞。

室內的世界要注意：光的 z 要很小（影子橫著倒）。影子是先全部畫在地上、牆再蓋上去的，
往後倒的影子單獨輸出之後會疊在牆上。掛在牆上、板子上的東西用 `float: true`（沒有影子）。

## harness-2d.js 改了什麼（換新版底座的時候要重做）

- import 的路徑改成 `./lib/…`。
- 第 61 行：沒有指定大小時，畫布的 DPR 上限從 2 改成 1.5。
- 走路的速度可以用 `walk.speed` 給（原本寫死 7）。
- `render(pass)`：`pass = { ground: false（不畫地面，畫布清成透明）, shadow(p) / card(p)（這張卡的影子／卡片要不要畫）,
  vignette: false（不畫四周的暗角） }`。不給 `pass` 就是原本的畫法。拆片輸出就是靠它。
- `H` 多露出 `render`、`pieces`、`canvas`。
