# 3D 營地原型（動森式的視角）

2026-12-25 做的，用來決定三、四年級的營地要不要改走 3D。**獨立一頁，不接任何現有功能**；不存檔、沒有聲音、點東西只會走到旁邊。放在 `web/proto/` 是因為兩支打包工具（`web-pack.py`、`grade34-pack.py`）都不收這個資料夾，所以不會跟著上線。

## 怎麼開

```
python tools/web-serve.py     # 然後開 http://localhost:8137/proto/camp3d/
```

iPad 開 `http://電腦的區網 IP:8137/proto/camp3d/?debug`（同一個 Wi-Fi）。左上角會寫每秒幾張、WebGL 幾、畫質第幾檔。

- 按著拖＝走路（推到底是跑），點一下＝自己繞路走過去；電腦上方向鍵或 WASD。
- 右上角（或 V 鍵）換鏡頭：平常、低一點、從上面、靠近看（看人物細節用）。角度固定，不會轉。
- 網址可以加：`?view=low`、`?radius=20`（數字越小地面越彎）、`?gl1`（假裝是沒有 WebGL 2 的舊 iPad）、`?still`（不自己跑，測試用）。
- 除錯：`__camp3d.errors` 要是空的；`state`、`step(秒)`、`draw()`、`goTo(x, z)`、`toScreen(x, z)`、`setView(id)`、`setQuality(0～3)`。

## 哪支檔做什麼

| 檔 | 內容 |
|---|---|
| `bend.js` | 地面怎麼彎：資料、走路、影子都是平的，最後畫的時候才捲到圓筒上。手指點哪裡也在這裡反推 |
| `ground.js` | 草、泥土、石板、沙、海（全部是著色器畫的，沒有圖檔） |
| `props.js`、`shapes.js` | 樹、帳篷、告示板…用球和圓筒拼的；同一塊的樹黏成一個網格 |
| `person.js` | 3D 隊員：照營地的插畫隊員（`art/girl_a.jpg`）捏的，每個關節（手肘、膝蓋、腳踝、辮子）怎麼動也在這裡。顏色在最上面 |
| `face.js` | 臉。眼睛、眉毛、腮紅、嘴巴是畫在一張小圖上再貼到頭上，換表情就是換圖 |
| `sculpt.js` | 捏形狀的工具：一圈一圈疊（身體、衣服、鞋子）、沿著線掃（髮束、辮子、背帶、手指） |
| `main.js` | 鏡頭、走路、手指、跑不動時自己降畫質；可以調的數字在最上面 |

地圖和走路的規則**直接用現在營地的** `campmap.js`、`campgrid.js`（只讀，沒有改）。

## 為什麼是 Three.js r162，不是最新版

r163 起只支援 WebGL 2（[Three.js 的升級說明](https://github.com/mrdoob/three.js/wiki/Migration-Guide)），而 iPad 的 Safari 到 15 才預設有 WebGL 2（[caniuse](https://caniuse.com/webgl2)）。家裡 iPad 的版本還不知道，r162 是最後一個兩種都能跑的版本。確定是 iPadOS 15 以上的話可以換新版。
