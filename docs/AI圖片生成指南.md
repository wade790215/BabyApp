# AI 圖片生成指南

這份文件是給「我會認東西」這支 App 產素材用的。照著做，36 張卡片圖會長得像同一套教具，而不是 36 種風格拼起來。

---

## 1. 最重要的三件事

1. **檔名就是接線的鑰匙。** 檔名必須完全等於下面表格的卡片代號，例如 `animal_dog.png`。程式靠檔名自動接圖，名字錯一個字母就接不上。
2. **風格段落每次都要貼。** 下面那段英文提示詞不要改，只換 `[SUBJECT]`。這是 36 張圖看起來像一套的唯一原因。
3. **同一個對話連續生完一個主題。** 圖片模型會參考前文，同一串對話裡生出來的風格最接近。換主題（動物 → 水果）時再開新對話。

---

## 2. 風格段落（固定不要改）

把 `[SUBJECT]` 換成表格裡的 Subject，整段貼給圖片模型：

```
Flat hand-cut paper style illustration of [SUBJECT], like a Montessori toddler app
(Pok Pok Playroom style). Single subject, centered, whole body visible, filling most
of the frame. Solid flat color fills, NO outlines at all, no gradients, no shading,
no shadow, no texture. Slightly irregular hand-drawn silhouette, organic not
geometric. Simple limited palette of a few flat saturated colors, dark slate #424c61
for eyes, nose and tiny details. Plain pure white background, no text, square 1:1,
1024x1024.
```

同一個對話裡的第二張起只要貼短句：

```
Same style exactly (flat hand-cut paper, solid fills, NO outlines, no shading,
no texture, plain white background, square). Subject: [SUBJECT], whole body
visible, filling most of the frame.
```

（2026-11-12 之前的舊版是「Flat vector illustration… thick bold black outlines, bold saturated primary colors, simple flat shading… sturdy toy-block style」，2026-11-17 起專案裡已經沒有那一版的圖了。）

**規格**：1024×1024 正方形、PNG、白底（透明底更好）。

### 為什麼這樣寫

- **單一主體、置中、佔滿畫面** — 2～3 歲的視覺注意力很窄，畫面裡多一隻蝴蝶他就會指蝴蝶而不是狗。
- **無框線、平塗色塊、手撕紙的不規則邊** — 2026-11-12 定案改成 Pok Pok Playroom 那種「安靜不花俏」的畫風（研究在 docs/research/2026-11-12-PokPok風格.md）：沒有外框線、沒有漸層陰影、顏色飽和但只用幾個。圖本身還是乾淨的單一主體，不要讓狗戴安全帽——主題在介面上，不在圖裡。
- **輪廓清楚** — 在平板上離遠一點也認得出來。
- **白底 / 透明底** — 卡片底板是白色圓角卡，白底才不會出現一個灰色方塊。
- **不要文字** — 圖上的英文字會干擾中文名稱，而且 AI 生成的文字幾乎都是亂碼。
- **不要擬人化**（不要讓動物穿衣服、站起來） — 這一版的目的是認得「真實世界的狗」。

---

## 3. 卡片清單（36 張）

### 動物 — 存到 `web/assets/cards/`

| 檔名 | 中文名 | Subject |
|---|---|---|
| `animal_dog.png` | 狗狗 | a friendly brown puppy, sitting, tail up |
| `animal_cat.png` | 貓咪 | a cute orange tabby cat, sitting, tail curled |
| `animal_rabbit.png` | 兔子 | a white rabbit with long ears, sitting |
| `animal_elephant.png` | 大象 | a grey elephant with a raised trunk, standing side view |
| `animal_lion.png` | 獅子 | a golden lion with a full mane, sitting, gentle face |
| `animal_monkey.png` | 猴子 | a brown monkey sitting, holding its tail |
| `animal_bear.png` | 熊 | a round brown bear, sitting, front view |
| `animal_pig.png` | 豬 | a pink pig standing side view, curly tail |
| `animal_duck.png` | 鴨子 | a yellow duck standing side view, orange beak |
| `animal_fish.png` | 魚 | a single orange fish, side view, simple fins |
| `animal_bird.png` | 小鳥 | a small blue bird perched, side view |
| `animal_cow.png` | 牛 | a white cow with black patches, standing side view |

### 水果 — 存到 `web/assets/cards/`

| 檔名 | 中文名 | Subject |
|---|---|---|
| `fruit_apple.png` | 蘋果 | one red apple with a green leaf |
| `fruit_banana.png` | 香蕉 | a bunch of three yellow bananas |
| `fruit_orange.png` | 橘子 | one whole orange with a green leaf |
| `fruit_grape.png` | 葡萄 | a cluster of purple grapes with a green leaf |
| `fruit_strawberry.png` | 草莓 | one red strawberry with green leaves on top |
| `fruit_watermelon.png` | 西瓜 | one triangular slice of watermelon, red flesh and green rind |
| `fruit_pineapple.png` | 鳳梨 | one whole pineapple with spiky green leaves |
| `fruit_pear.png` | 梨子 | one yellow-green pear with a small leaf |
| `fruit_peach.png` | 桃子 | one pink peach with a green leaf |
| `fruit_mango.png` | 芒果 | one yellow-orange mango with a green leaf |
| `fruit_lemon.png` | 檸檬 | one bright yellow lemon with a green leaf |
| `fruit_tomato.png` | 番茄 | one red tomato with a green stem on top |

### 交通工具 — 存到 `web/assets/cards/`

| 檔名 | 中文名 | Subject |
|---|---|---|
| `vehicle_car.png` | 汽車 | a small red car, side view |
| `vehicle_bus.png` | 公車 | a yellow city bus, side view |
| `vehicle_truck.png` | 卡車 | a blue cargo truck, side view |
| `vehicle_train.png` | 火車 | a green steam train locomotive, side view |
| `vehicle_airplane.png` | 飛機 | a white passenger airplane, side view, wings visible |
| `vehicle_boat.png` | 船 | a small wooden boat with a white sail, side view |
| `vehicle_bicycle.png` | 腳踏車 | a blue bicycle, side view |
| `vehicle_motorcycle.png` | 機車 | a red scooter, side view |
| `vehicle_firetruck.png` | 消防車 | a red fire engine with a ladder on top, side view |
| `vehicle_ambulance.png` | 救護車 | a cream-white ambulance (body color warm cream #f3eedf, not pure white) with a red cross on the side and light blue windows, side view |
| `vehicle_police.png` | 警車 | a police car, cream-white body (warm cream #f3eedf, not pure white) with a blue stripe along the side, a small blue light on the roof and light blue windows, side view |
| `vehicle_excavator.png` | 挖土機 | a yellow excavator with its arm lowered, side view |

白色的車身一定要寫成米白（`cream-white … not pure white`）：純白主體在白底上去背時會整塊被淹掉。

### 工程車（8 張）— 存到 `web/assets/cards/`

2026-11-16 用這些 Subject 生的，黃橘色系為主、每台顏色錯開好分辨。

| 檔名 | 中文名 | Subject |
|---|---|---|
| `construction_excavator.png` | 挖土機 | a yellow excavator with a digging arm and bucket on tracks, side view |
| `construction_bulldozer.png` | 推土機 | an orange bulldozer with a big flat blade in front, on tracks, light blue window, side view |
| `construction_crane.png` | 吊車 | a yellow mobile crane truck with a long raised boom and a hook hanging from it, light blue window, side view |
| `construction_mixer.png` | 水泥攪拌車 | a cement mixer truck with an orange cab and a big tilted light-grey mixing drum with two orange stripes, light blue window, side view |
| `construction_dump.png` | 砂石車 | a dump truck with a green cab and a yellow open-top tipping box filled with a heap of brown gravel, light blue window, side view |
| `construction_roller.png` | 壓路機 | a yellow road roller with one huge dark slate roller drum in front and a big wheel at the back, small cab with light blue window, side view |
| `construction_forklift.png` | 堆高機 | an orange forklift with a tall mast and two forks in front lifting one brown wooden crate, open cab with a roof frame, side view |
| `construction_loader.png` | 鏟裝機 | a yellow wheel loader with four big round wheels (no tracks) and a wide scoop bucket raised in front on two arms, cab with light blue window, side view |

### 主題封面（4 張，可選）

選主題頁每一格上的圖。不做的話程式會自動拿該主題的第一張卡當封面，所以可以先跳過。（形狀的封面是程式畫的；顏色、生活用品、身體沒有封面檔，用第一張卡。）

存到 `web/assets/covers/`。四張用同一個對話，第一句是風格段落，把 `Single subject, centered, whole body visible` 換成 `A small group, centered, all three fully visible`（2026-11-17 實際用的）：

| 檔名 | Subject |
|---|---|
| `cover_animals.png` | a small group of three animals sitting side by side, all facing the viewer: a brown dog, an orange tabby cat and a cream-white rabbit (warm cream #f3eedf, not pure white) with pink inner ears |
| `cover_fruits.png` | a small group of three fruits close together: a red apple with a green leaf, a yellow banana and a bunch of purple grapes |
| `cover_vehicles.png` | a small group of three vehicles close together: a red car and a yellow bus side by side at the bottom, both in side view with light blue windows, and a blue airplane flying above them |
| `cover_construction.png` | a small group of three construction vehicles close together, all in side view with light blue windows: a yellow excavator with a raised digging arm at the back, an orange bulldozer and a dump truck with a green cab and a yellow tipping box in front |

> 封面去背加 `--holes`（`python tools/knockout-white.py --holes cover_*.png`），主體之間的小白縫才會透。

### 生活用品（10 張）— 存到 `web/assets/cards/`

比獅子更貼近 2 歲半的每一天。CSV 已經加好、名稱語音已經合成，**只缺圖**；整組還沒圖之前這個主題會自動藏起來，不會出現純文字卡。

| 檔名 | 中文名 | Subject |
|---|---|---|
| `daily_cup.png` | 杯子 | a small sippy cup for a toddler, light blue with two handles and a darker blue lid, front view |
| `daily_spoon.png` | 湯匙 | a short chunky toddler spoon with a green handle and a light grey spoon head, standing upright |
| `daily_bowl.png` | 碗 | a round yellow bowl, slight top-down view, empty, darker yellow inside |
| `daily_shoes.png` | 鞋子 | a pair of small red toddler sneakers with cream soles and cream straps, side by side |
| `daily_hat.png` | 帽子 | a soft yellow bucket hat with an orange band, front view |
| `daily_toothbrush.png` | 牙刷 | a chunky toddler toothbrush with a pink handle and light blue bristles, standing upright |
| `daily_toilet.png` | 馬桶 | a simple toilet with the lid up, cream-white body (warm cream #f3eedf, not pure white), light blue seat and light blue water inside, front three-quarter view |
| `daily_bed.png` | 床 | a small wooden toddler bed with a blue blanket and a cream pillow (warm cream #f3eedf, not pure white), side view |
| `daily_chair.png` | 椅子 | a small wooden toddler chair with a red seat cushion, front three-quarter view |
| `daily_ball.png` | 球 | a simple round toy ball with just three wide horizontal bands: red on top, yellow in the middle, blue at the bottom. Very simple, no dots, no stitches, no small marks, no extra lines |

（2026-11-17 換成 Pok Pok 風時實際用的句子。球原本寫「red and blue stripes」，畫出來是一團纏在一起的條紋，像毛線球，改成三條橫帶才乾淨。椅子和床去背要加 `--holes`，不然椅背與床欄的縫會留白。）

### 身體（8 張）— 存到 `web/assets/cards/`

> **2026-12-11 起這八張不再用生圖**：小熊整隻重畫成程式畫的（大頭、圓點眼睛、沒有蜂蜜罐），身體卡是同一支工具 `python tools/bear-rig.py` 擺姿勢畫出來的（`tools/paper-scenes/bear-rig.js` 的 `BODY_CARDS`），要改姿勢改那裡再重跑。下面的 prompt 是舊小熊那一版的紀錄。

配合找一找「鼻子在哪裡？」。這組畫的是**蜂蜜小熊指著自己的那個部位**（單獨畫一個鼻子、一隻耳朵，小孩認不出來）。八張用同一個對話連續生，角色才會一致。

第一句貼角色設定＋第一張的動作（2026-11-17 實際用的）：

```
Character: a chubby golden-yellow honey bear cub, very round body and head, small round
ears with cream inner ears, round dark eyes, cream muzzle with a dark slate nose and a
tiny smile, soft cream belly patch, no clothes, not holding anything. Style: flat hand-cut
paper illustration like a Montessori toddler app (Pok Pok Playroom style). Solid flat color
fills, NO outlines at all, no gradients, no shading, no shadow, no texture. Slightly
irregular hand-drawn silhouette, organic not geometric. Limited palette: sunny yellow
#f9d44c body, cream belly and muzzle, dark slate #424c61 for eyes, nose and tiny details.
Arms and paws that overlap the body or head are a slightly darker honey yellow (#e9b93a)
so they stay readable without outlines. Plain pure white background, no text, no arrows,
square 1:1, 1024x1024. Keep this exact character in every image. First image: the honey
bear cub touching its own nose with one paw, front view, standing, whole body visible,
filling most of the frame.
```

「手臂用深一階的黃」那句不能省：這個風格沒有框線，黃色的手疊在黃色的臉上會整個不見。

第二張起貼短句，只換動作：

```
Generate the next image. Same character, same style exactly (flat hand-cut paper, solid
fills, NO outlines, no shading, no texture, plain white background, square, darker
honey-yellow arms). Now: the honey bear cub [動作], front view, standing, whole body
visible, filling most of the frame.
```

| 檔名 | 中文名 | 動作 |
|---|---|---|
| `body_nose.png` | 鼻子 | touching its own nose with one paw |
| `body_eyes.png` | 眼睛 | pointing at its own eyes with both paws, one paw beside each eye, eyes big and wide open |
| `body_mouth.png` | 嘴巴 | with its mouth wide open in a big happy smile showing a pink tongue, one paw pointing at its mouth |
| `body_ears.png` | 耳朵 | holding both of its round ears with its paws, arms raised, one paw on each ear |
| `body_hands.png` | 手 | holding both paws up beside its shoulders, open palms facing the viewer, showing big cream paw pads on both palms |
| `body_feet.png` | 腳 | sitting on the ground with both legs stretched out toward the viewer, showing two big round feet with cream foot pads, both paws reaching down to touch its feet（這張不要寫 standing） |
| `body_hair.png` | 頭髮 | with a fluffy tuft of brown hair (warm brown #a8672e) on top of its head between the ears, one paw raised touching the hair |
| `body_tummy.png` | 肚子 | patting its big round cream tummy with both paws, one paw on each side of the tummy, a small dark slate belly button in the middle, happy smile |

去背用一般的 `knockout-white.py`，**不要加 `--holes`**。

### 首頁功能格的小圖（7 張，可選）

首頁七格目前是程式畫的深色剪影（卡片、腳掌、放大鏡、三顆圓、配對、拼圖片、顏料點），夠用但偏抽象。
想換成有「小熊在做這件事」的彩色小圖，存到 `web/assets/ui/`，**檔名** `tile_cards.png`、`tile_touch.png`、`tile_find.png`、`tile_count.png`、`tile_match.png`、`tile_puzzle.png`、`tile_paint.png`，透明底、正方形。有檔程式就直接用、不染色；沒有就用剪影。放好後跑 `python tools/web-manifest.py`。

| 檔名 | Subject |
|---|---|
| `tile_cards.png` | the honey bear mascot holding up a flashcard with a puppy on it |
| `tile_touch.png` | the honey bear mascot gently patting a small puppy on the head |
| `tile_find.png` | the honey bear mascot looking through a big magnifying glass |
| `tile_count.png` | three red apples in a row |
| `tile_match.png` | two identical yellow ducks side by side |
| `tile_puzzle.png` | the honey bear mascot holding one big colourful jigsaw puzzle piece |
| `tile_paint.png` | the honey bear mascot holding a paintbrush with colourful paint splashes |

> 小熊的長相要跟 3.5 節一致，貼 prompt 時把那段「蜂蜜小熊」的描述也帶進去。

---

### 先從哪張開始

77 張卡都已經有圖了（Pok Pok 風、無框線）。想替換哪張就生哪張，同名覆蓋即可；要補新的一組就整組用同一個對話、同一段風格生齊再放進去，不要一組裡兩種風格。

## 3.5 吉祥物：蜂蜜小熊（5 張）

> **2026-12-11 起小熊不再用生圖**：整隻是 `tools/paper-scenes/bear.js` 用程式畫的，`python tools/bear-rig.py` 寫出 `web/assets/mascot/` 的每一張（五張整張的＋24 片），要改樣子改 `bear.js` 再重跑。新的樣子是大頭、圓點眼睛、腮紅、**沒有蜂蜜罐**。下面的 prompt 是舊小熊那一版的紀錄；之後別的圖要畫到小熊（例如入口小圖），描述要照新的樣子寫，不要再帶蜂蜜罐。

每個畫面角落都有牠，會換表情、會跳。存到 `web/assets/mascot/`，缺的表情會自動退回待機圖，所以可以先只生 `mascot_idle.png`。

小熊維尼是迪士尼的設計，不要直接畫一樣的；我們要的是那個**氣質**：圓、黃、慢、暖、愛蜂蜜。**不要紅色上衣**，那是最容易被認成維尼的特徵。

五張用同一個對話連續生，先貼這段當角色設定：

```
Character sheet reference: a chubby golden-yellow honey bear cub, very round body and
head, small round ears, big friendly black eyes, tiny smile, soft cream belly patch,
no clothes, holding a small blue honey pot. Style: flat hand-cut paper illustration like a
Montessori toddler app (Pok Pok Playroom style). Solid flat color fills, NO outlines at all,
no gradients, no shading, no shadow, no texture. Slightly irregular hand-drawn silhouette,
organic not geometric. Limited palette: sunny yellow #fdea69 body, cream belly, sky blue
#29a1dd honey pot, dark slate #424c61 for eyes, nose and tiny details. Plain pure white
background, no text, square 1:1, 1024x1024. Keep this exact character in every image.
```

然後每一張只換動作：

| 檔名 | 動作 |
|---|---|
| `mascot_idle.png` | standing, relaxed, looking at the viewer, gentle smile, hugging the honey pot |
| `mascot_happy.png` | jumping with both arms up, eyes closed in a big happy smile, honey pot on the ground beside |
| `mascot_surprised.png` | eyes wide open, mouth a small "o", one paw raised, leaning back slightly |
| `mascot_think.png` | one paw on chin, looking up to the side, thinking, a small question mark floating above |
| `mascot_sleep.png` | sitting, eyes closed, head tilted, a small "z" above, hugging the honey pot |

**規格**：1024×1024、PNG。生成時用純白底就好，存進專案後跑一次去背：

```bash
python tools/knockout-white.py web/assets/mascot/mascot_*.png
```

它從四邊往內把白色淹掉、邊緣做半透明，不會動到圖中間的白色（眼睛反光、肚子）。卡片圖也可以用同一支去白底。

**現況**：五張 2026-11-13 用上面這段（Pok Pok 風、無框線）在 Gemini 重生、去背、放進 `web/assets/mascot/`；之後每張只貼「Same character and same style exactly (…). Pose: …」。「思考」那張寫 question mark 第一次回空的，改寫成 head tilted, looking up as if wondering 就過了（它還是自己加了問號）。想重生某一張，同名覆蓋再跑去背即可。

## 3.6 介面圖示（可選）

按鈕上的房子、麥克風、橡皮擦、圖片、齒輪、放大鏡、數數、播放目前是程式畫的白色剪影，風格一致、夠用。想換成手繪感的話，存到 `web/assets/ui/`，檔名 `icon_house.png`、`icon_mic.png`、`icon_eraser.png`、`icon_picture.png`、`icon_gear.png`、`icon_magnifier.png`、`icon_count.png`、`icon_play.png`、`icon_arrow.png`（朝右），**白色剪影、透明底、256×256**，程式會用深色把它染上去。

## 4. 生完圖之後

1. 去白底：`python tools/knockout-white.py 圖.png`（先在副本上做，看過結果再放進專案）。
2. 把檔案存到上面指定的資料夾，**檔名照表格**（一律小寫）。所有主題的卡片圖都放同一個資料夾 `web/assets/cards/`。
3. 跑 `python tools/web-manifest.py`。它會重寫素材清單，並且講哪裡沒接上：缺圖、檔名打錯對不上任何一張卡（會猜「是不是要叫 xxx」）。
4. `python tools/web-serve.py`，開 `http://localhost:8137` 試玩（已經開著就重新整理）。

同一組裡只有幾張缺圖時，那幾張會直接從 App 消失（有圖的優先）；整組都沒有圖才會退回純文字卡。

---

## 5. 想加新卡片或新主題

編輯 `tools/CardManifest.csv`（用 Excel 或記事本都可以，存成 UTF-8）：

```
deckId,deckName,deckNameEn,sortOrder,themeColor,cardId,cardName,cardNameEn
animals,動物,Animals,0,#FFD166,animal_sheep,綿羊,Sheep
```

- `deckId` 一樣就是加到同一個主題；填新的 `deckId` 就會在選主題頁多一格。
- `sortOrder` 決定主題的順序，數字小的在前面。
- `themeColor` 是該主題的顏色，同一個 `deckId` 的每一行都填一樣的值。
- 名稱裡不能有逗號（後面的欄位會錯位）。

存檔後：丟圖（`web/assets/cards/{cardId}.png`）、做名稱語音（`python tools/make-voices-azure.py --cards --only {cardId}`）、跑 `python tools/web-manifest.py`。不用改任何程式。
