// 營地 3D 的「世界」：把 camp3d/ 底下的零件（舞台、地面、樹石、固定物、隊員、擺設看板、地上的標記、鏡頭、點地面的數學）組起來。
// 畫面那一支（screens/campscreen3d.js）唯一碰得到的 3D 入口；存檔、每天的事、面板、聲音都不在這裡——這裡只負責「畫出來」和「手指點到哪」。
// 規格 docs/specs/2026-12-25-營地3D.md 第 2.2 節（介面以這支檔為準，跟規格不一樣、多出來的地方在下面標「規格沒有」）。
//
// 座標（跟原型一樣）：一格＝1 單位；地圖的 (c, r) 那一格的中心是 x = c+0.5、z = r+0.5；y 往上。
// 「格子單位小數 { x, y }」＝ 3D 的 (x, z)（y 就是地圖的列方向，往下＝往鏡頭這邊）。
// 手指的座標一律是 Pixi 的 global（e.global）；直拿平板時的 90 度由 stage.viewOf／globalOf 處理，這裡不用管。
//
// ---------------- 成員 ----------------
// createWorld3d({ map, pixi, report, look, def }) → world      建不起 WebGL 會丟錯（stage3d 丟的，原樣往外傳），呼叫的人接住退回 2D
//   map＝parseMap(CAMP_MAP) 的結果；pixi＝Pixi 的 Application；report(訊息)＝每幀出錯時叫（同一個錯只報一次）；
//   look＝隊員一開始的造型（可省）；def＝原始地圖資料（可省，預設 CAMP_MAP；地面和樹要用）【規格沒有 look、def】
//   舞台建好之後別的地方丟錯（例如建隊員時）：已經建的全部收掉（3D 畫布拿出 DOM、Pixi 背景回不透明）再把錯往外丟
// world.attach() / detach()        轉給 stage：顯示／收起 3D 畫布（Pixi 背景跟著透明／不透明）。離開營地時東西都留著，只是不畫
// world.active                      stage 是不是 attach 著【規格沒有】
// world.frame(dt, opts)             每幀叫一次：對齊大小、鏡頭、隊員姿勢、擺設、標記、固定物、遮擋、拖著的那一件、畫。
//                                   opts.render === false＝只更新不畫（測試推時間用）【opts 規格沒有】
//                                   每一段各自包 try/catch（一段壞了別段照跑、照樣畫），錯了走 report、同一個錯只報一次；畫圖的 try/catch 在 stage.render 裡
// ---- 隊員 ----
// world.hero.set(x, y, angle, moved)   畫面每幀把走路規則算出來的結果交進來：位置（格子單位小數）、面向角度（弧度，atan2(vx, vz)，0＝朝鏡頭）、
//                                       這一幀走了幾格。world 自己把 moved 累成走路的相位、決定 moving（走路動畫的份量），轉身走最短的那一邊、慢慢轉
// world.hero.place(x, y, angle)        直接站過去、直接轉好（不慢慢轉；開場、傳送用）【規格沒有】
// world.hero.play(name, opts) → 秒     轉給 hero3d（cheer、wave、nod、think、sad、surprised、dance、spin、putdown；認不得的回 0）
// world.hero.stop()                    轉給 hero3d：停掉正在播的動作（補間回原本的樣子）【規格沒有】
// world.hero.setLook(look, opts) → 這次重做了哪幾部分   轉給 hero3d（opts.spin＝換完轉一圈）
// world.hero.x / y / angle / face / moving / busy / height / inner（hero3d 回的那個物件）【除了 set／play／setLook 都是規格沒有】
// ---- 擺設（items3d 看板；id 是 find.id，不能用 '#' 開頭——'#plant'、'#visitor' 是保留給盆栽和訪客的） ----
// world.addItem(id, icon, c, r, { drop, onLand, size, model }) → bool    站在 (c+0.5, r+ITEM_Z)；drop ≥ 0＝延遲幾秒從上面落下，落地叫 onLand(id)
//                                       model＝立體模型的名字（S3b，models3d.js 的 MODEL_KINDS；itemacts.js 的 ITEM_MODELS）：那一件畫成立體小模型、看板不畫
//                                       （落下、彈、晃、搖、idle、act、燈、影子、浮起來、頂在頭上、點擊都照常）。網址 ?nomodel 不建模型、全部用看板；
//                                       模型建不起來（丟錯）那一件退回看板、errors 報一次
//                                       還在等著落下（看不到）的點不到；落下中的框跟著它現在的高度。id 用 '#' 開頭會走 report 報錯、回 false
//                                       下面那幾個（removeItem、hasItem、placeItem、liftItem）收到 '#' 開頭的 id 安靜地什麼都不做／回 false
// world.removeItem(id); world.hasItem(id)【hasItem 規格沒有】
// world.itemIds → [id…]                地上擺設的 id（照加進來的順序；不含盆栽、訪客）【規格沒有】
// world.placeItem(id, c, r)            搬到某一格（拖的時候每一格叫一次也可以）
// world.liftItem(id, h)                浮起來 h 單位（拖的時候 0.6；0＝放下）。浮著的那一件另外畫一份在最上面（帳篷、樹、隊員都擋不住它），
//                                       items3d 裡原本那一份浮著的期間藏起來（落到底才放回去）；最多 2 件同時這樣（兩根手指），第三件以後照原本的畫法
// world.cancelDrag()                   收尾：浮著的擺設全部放下（lift 歸零）、收掉 marks.decor。切模式、離開畫面時叫（不會把擺設搬回原本那一格，那是畫面的事）【規格沒有】
// world.dragging → [id…]               現在浮著（lift > 0）的擺設；dispose() 之後是空陣列【規格沒有】
// world.carry(id | null, { snap })     S2 舉在頭上搬：隊員兩手舉起（hero3d.setCarry）；她離那一件（在手指那一格）CARRY_GRAB 格以內，拖著的那一份畫在她頭頂上，
//                                       遠了（離開 CARRY_LET）就在手指那一格。null＝放手：頭上那一件拋回自己的位置。snap＝馬上收好。
//                                       removeItem、addItem 同一個 id、cancelDrag、dispose 都會清掉。只影響「畫在哪」：點擊、框、matrixOf 照舊是手指那一格
// world.carryInfo → { id, k, want, held }   除錯：k＝0 在手指那一格～1 在頭上
// world.bounce(id) / shake(id)         擺設、盆栽、訪客走 items3d；帳篷、告示板、營火、瓶子、石頭迷宮整組彈一下／晃一下（以自己的中心為支點）；'hero' 點頭
// world.itemAct(id, kind, onEvent) → bool / itemIdle(id, kind) / itemLight(id, on) / itemState(id) / idleOn【S3a 擺設互動，轉給 items3d；kind 見 items3d.js 檔頭、哪一件做什麼在 itemacts.js；world 不出聲】
// world.wobble(on, exceptId)           佈置模式：地上的擺設輕輕搖（盆栽、訪客不搖——它們放在另一份 items3d 裡）
// ---- 固定物（id：tent、sign、fire、plant、bottle、visitor、ruins；位置照 campmap.js 的 places） ----
// world.setFixedActive(id, on)         瓶子、訪客出現／不見（其他的也可以藏，但平常不用）。訪客一開始是不見的、瓶子也是
// world.setFixedIcon(id, icon)         盆栽那一階的圖示、訪客是誰（表情符號）
// world.fixed → { id: { active, x, z, foot, icon } }   除錯用【規格沒有】
// world.sizeOf(id) → { w, h, d } | null   那一樣在世界裡的大小（格子單位：寬、高、進深），給畫面算腳下亮圈多大。
//                                       固定物照點得到的那個方塊；擺設、盆栽那一階、訪客照看板（d 是 0.2）；'hero' 照隊員【規格沒有】
// ---- 鏡頭 ----
// world.follow(x, y, { lead, snap })   平常鏡頭自己跟著隊員（不用每幀叫）。給 (x, y)＝改看那一點（一直到 follow(null)）；
//                                       follow(null)＝回去跟隊員；snap: true＝馬上跳過去不慢慢滑；lead＝往走路的方向多看幾格（預設 LEAD）
// world.setCameraMode('walk'|'decorate')   0.4 秒滑到佈置的俯視鏡頭（camera3d.js 的 DECOR_CAM）／滑回平常的，回來之後接著跟隊員。
//                                       怎麼連點、切到一半又切都一樣：'walk' 最後一定回到進佈置之前的那組平常鏡頭（近中遠、調過的 radius），'decorate' 一定到佈置那組
// world.cameraMode【規格沒有】
// world.panStart(global) / panMove(global) / panEnd()   佈置時抓著地面拖：按下去那一點的地面一直留在手指下面（panEnd 規格沒有，不叫也沒關係）
// world.edgeScroll(ex, ey, dt)         鏡頭往 (ex, ey) 捲：ex > 0 往右、ey > 0 往畫面上方；各是 -1～1，每秒 EDGE_SPEED 格
// world.edgeOf(global, margin) → { x, y }   手指離畫面邊 margin（預設 0.12）以內時該往哪捲（-1、0、1；直拿也對）【規格沒有】
// world.cameraTarget → { x, y }        鏡頭現在看的那一點（格子單位小數）
// world.setCam('near'|'mid'|'far')     選近中遠。**畫面要換近中遠一律叫這個**（world.rig.setCam 也被換成這個，叫哪個都一樣）：
//                                       使用者選的隨時記得住——平常模式慢慢換過去（正在從佈置滑回來的話改成滑到新選的）；
//                                       佈置模式（含正在滑過去）裡叫：佈置的鏡頭不動，回平常模式時用新選的【規格沒有】
// world.camName → 'near'|'mid'|'far'|null   現在選的那一組（佈置中是回去要用的那組；被調整面板改過、對不上回 null）【規格沒有】
// world.rig                            camera3d 的 rig（tune／want／target、setCam(近中遠)＝world.setCam）；除錯和調整面板用【規格沒有】
// ---- 標記 ----（world.marks 是一個物件，不是函式）
// world.marks.near(x, y, rx, ry) / near(null)    靠近的東西腳下會呼吸的黃圈（中心、半徑都是格子單位）
// world.marks.decor({ focus, cell, selected })   佈置的格線、綠格紅格（cell.ok）、選起來的黃圈（都是 {c, r}；null＝不畫）
// world.marks.inner                    marks3d 回的那個物件（除錯）【規格沒有】
// ---- 手指 ----
// world.pointAt(global, h) → { x, y } | null 手指下面的地面（格子單位小數；射線跟滾筒求交點，精確；h＝打離地 h 高的那一層，S8 花圃的土面用）；
//                                             沒打到地面（天空、彎得太後面）、或手指在 3D 畫布外面回 null
// world.cellAt(global) → { c, r } | null     在地圖裡才回（手指在畫布外面回 null）
// world.pick(global, kinds) → id | null       手指下面最前面的那一樣；kinds 是 ['item','fix','hero'] 的子集（省略＝全部）。樹和石頭不算
//                                              擺設回 find.id、固定物回 'tent' 等、隊員回 'hero'。
//                                              kinds 另外認 'nature'（N3 可以點的動植物，回 'nat-…'）：要明講才算，省略 kinds 不含牠們；佈置模式、屋裡點不到
//                                              規則：先看螢幕框（擺設、盆栽、訪客的框補過 setMinItemBox）裡有誰；
//                                              1. 手指那一點（和它那個像素裡的 4 個取樣點）真的畫著誰（射線打到它的形狀、擺設看表情符號的不透明處，不放寬）：
//                                                 挑打到的裡面離鏡頭最近的那一個（＝跟畫出來的前後一致）
//                                              2. 誰都沒畫在那一點（點在空白處）才放寬：手指旁邊 1、2 像素各一圈射線，先打到的那一圈裡打到最多條的；
//                                                 還是沒有，挑框裡中心離鏡頭最近的
// world.screenOf(id) → { x, y } | null        那一樣東西中心的 Pixi global（擺設、固定物、'hero' 都可以；不見的、在鏡頭後面的回 null）
// world.screenOfPoint(x, y, h) → { x, y } | null   地上 (x, y) 高 h 的那一點的 Pixi global【規格沒有】
// world.boxOf(id) → { x0, y0, x1, y1, x, y, w, h, depth, drawn }   那一樣在 3D 畫布座標（沒轉的邏輯像素）上的框，pick 先用它挑候選；
//                                                  depth 越大越前面（＝負的「中心到鏡頭的距離」）。擺設、盆栽、訪客的 x0～y1（＝x、y、w、h）是補過 setMinItemBox 的，
//                                                  drawn: { x0, y0, x1, y1, x, y, w, h } 是沒補、照畫出來的大小的框（其他東西兩個一樣）【規格沒有】
// world.setMinItemBox(px)                    擺設、盆栽那一階、訪客挑候選用的框寬高各至少 px（Pixi global 的像素，以中心往外補；預設 0＝不補）。
//                                             只影響 pick 的候選、「點在空白處找最近的」那一步和 boxOf 的框；不影響畫出來的大小、也不影響「那一點真的畫著誰」【規格沒有】
// world.minItemBox                           現在補到多少【規格沒有】
// world.pickInfo(global, kinds) → { pick, candidates: [{ id, center, pixel, ring, depth }] }   除錯：pick 那一點每個候選打到的距離【規格沒有】
// ---- 其他 ----
// world.faded → { tent: 透明度, sign, ruins, thin: { tent: 旗桿旗子自己的透明度 }, trees: { 第幾棵: 透明度 }, nature: { 筆筒樹、台灣欒樹: 透明度 } }   遮擋：隊員走到帳篷、告示板、石頭迷宮後面、被樹擋住時那一樣變半透明（0.45）；
//                                       樹看「畫面上」樹冠和樹幹蓋住隊員的框多少（而且樹冠最前面不在隊員後面），蓋最多的先挑，最多同時 TREE_SLOTS（5）棵【規格沒有】；
//                                       動植物裡跟樹一樣高的兩種（N3）用同一把尺、同一個透明度，不佔那 5 棵的位子（變淡的那一下多 1 個 draw call）
//                                       帳篷、告示板、石頭迷宮：隊員的螢幕框裡 8×10 條射線打那樣東西真的形狀（比隊員的中心近才算），蓋住的比例平滑 0.25 秒，
//                                       超過 15% 變半透明、降到 10% 以下才放回去（換過一次至少隔 0.4 秒才再換）；隊員、鏡頭、那樣東西都沒動就不重算，最多每 0.1 秒算一次；
//                                       整組 mesh（旗桿、旗子也是）一起變；
//                                       另外，很細的零件（props3d 標了 userData.thin：帳篷的旗桿、旗子）蓋住的比例到不了門檻、卻會穿過臉，
//                                       所以單獨看它在螢幕上的形狀有沒有碰到隊員頭的輪廓（頭那一節每個 mesh 的外接球投影成的圓，外面再留 0.02 格；
//                                       走路時頭的圓往前拉 0.08 秒的路一起比；比頭的中心近才算）：碰到就馬上只有那幾片變淡（0.3），整樣東西不動；
//                                       離開頭的輪廓 0.5 格以外連續 0.5 秒、而且離上次換至少 0.4 秒才放回去。隊員、鏡頭、帳篷有動才量（很近就每幀量）【規格沒有】
// world.fadeInfo → { cover: { tent, sign, ruins }, level: { 平滑過的 }, thin: { tent: { near, far, hide, gap, behind, ppu, lead } }, runs, thinRuns, frames, totalMs, maxMs }
//                                       除錯：固定物遮擋最近一次量到的比例、細零件碰不碰到頭（gap＝最近一次量到離頭的輪廓幾格、behind＝幾片在頭後面、
//                                       ppu＝頭那裡一格幾像素、lead＝往前拉了幾像素）、重算幾次（細零件另外算 thinRuns）、遮擋那一段花的時間；
//                                       world.resetFadeInfo() 把次數和時間歸零【規格沒有】
// world.frameInfo → { frames, avgMs, maxMs, steps: { sync, camera, hero, … 每段平均毫秒 }, renderMs }  最近 120 幀、不含畫圖的 JS 時間（S0）
// world.info → stage.info 再加 { items, heroMeshes, mode, fallback: null }
// world.stage / camera / scene / THREE  除錯用【規格沒有】
// world.parts → { items, deco, props, places, marks, hero, bottle, ground }   除錯、自動檢查用：裡面的零件（不要拿來改東西）【規格沒有】
// world.ambient → null | { info, burst(kind), positions(kind), update, group, dispose }   會動的小東西（S4）；?noambient 時是 null
//                                      S9：地圖是 softBeds(map)；開營地時把小屋／帳篷／樹的模型量成高度表交給它（setSolids），每幀交開了的花頂（setPerches）
// world.models → null | { ids, info, kindOf(id), groupOf(id) }   立體擺設（S3b）；?nomodel 時是 null。info＝{ count, calls, triangles, per }【規格沒有】
// world.flags → { nohut, noflower }   營地小屋與種花（2026-12-27 S0）：網址 ?nohut／?noflower 有沒有帶（S2 起 ?nohut 不建小屋、S7 起 ?noflower 不建花）
// world.hut → null | { open, fade, bent, info, style, setOpen(k), setStyle(wall, floor), group, shell, lid, interior,
//                      want, k, enters, exits, shown, indoor }   後面那幾個是 S3 加的（進出的目標、進度、次數、室內的擺設放出來了沒、有哪幾件）
// world.area → 'yard' | 'hut'          營地小屋 S3：現在在屋外還是屋裡（畫面叫 enterHut／exitHut 換）
// world.enterHut({ snap }) / world.exitHut({ snap })   營地小屋 S3：進屋（鏡頭 HUT_CAM_TIME 秒滑到 ROOM_CAM 看小屋中間、屋頂 HUT_LID_TIME 秒淡掉、
//                                      室內的擺設打開的第一幀放出來）／出來（反過來；合上那一刻室內的擺設收起來）。在屋裡時：鏡頭不跟人、不能拖、不能捲；
//                                      pick 只點得到室內的擺設、'door'（門）、'hero'；setCam 改的是出來時用的那組；setCameraMode('decorate') 用 ROOM_DECOR_CAM
// world.addItem(..., { hut: true })    營地小屋 S3：室內的擺設（站在室內地板高度；小屋合上時看板、影子、光暈、模型都不畫、點不到）
// world.setGarden(garden)               花（S7，flowers3d.js）：畫面在開營地、refresh 時把 Save.garden() 交進來（world 不 import save.js）
// world.flowers → null | { info, plants, bounced, bent, perches(), bounce(slot), setVisible(on), set(plants), indexOf(slot), group, meshes }
//                                      ?noflower 或建不起來時是 null；花圃（world.beds）照樣畫。bedA／bedB／bedC 是固定物：點了走到那一塊的站位
//                                      營地小屋（S2，hut3d.js）；?nohut 或建不起來時是 null。'hut' 也是固定物（FIXED_IDS／FADES）：點得到（走到門口 (18,8)）、
//                                      擋住隊員時淡掉（跟帳篷同一套量法，透明度交給 hut3d 套）。info＝{ triangles, visible, calls, open, fade }
// world.sky → null | { info, eagle, eagleScreen(), setEagle(秒), move }   天空、遠山、遠林、大冠鷲（N1，sky3d.js；5 個 draw call、不能點）；?nosky 或建不起來時是 null，屋外只剩純色的底。
//                                      屋裡、佈置鏡頭整組關掉（滑過去的那半秒還開著）。家長設定「會動的背景」關掉＝雲和大冠鷲停住。淡霧看下面的 FOG、網址 ?nofog
// world.nature → null | { ids, info, act(id), boxes(id), vertices(id), group }   可以點的動植物（N3，nature3d.js；3 個 draw call）；?nonature 或建不起來時是 null，
//                                      那幾格照原本畫樹。家長設定「會動的背景」關掉＝平常的小動作停住（被點還是會動）。screenOf／boxOf 也認牠們的 id
// world.dispose()                      自己建的全部放掉（連舞台），之後不能再用
import { createStage3d } from './stage3d.js';
import { LOG, LOG_MAX, bendPoint } from './bend.js';
import { createGround } from './ground3d.js';
import { createProps, createPlaces, blobShadow, mergeTreeParts } from './props3d.js';
import { createSky3d, SKY_COLORS } from './sky3d.js';
import { createNature3d } from './nature3d.js';
import { natureSkips } from '../naturerules.js';
import { CAMS, DECOR_CAM, ROOM_CAM, ROOM_DECOR_CAM, HUT_CAM_TIME, createCameraRig } from './camera3d.js';
import { createItems3d, LIGHT_DIM } from './items3d.js';
import { createModels3d } from './models3d.js';
import { createMarks3d } from './marks3d.js';
import { createAmbient3d, addTris, solidField } from './ambient3d.js';
import { softBeds } from '../campgrid.js';
import { createHut, HUT_FLOOR } from './hut3d.js';
import { createBeds, createFlowers } from './flowers3d.js';
import { FLOWERS, bedLayout, plantsOf } from '../garden.js';
import { createHero } from './hero3d.js';
import { groundFromRay, groundFromRayAt, pickBoxes, clampTarget } from './pick3d.js';
import { CAMP_MAP } from '../campmap.js';
import { AppSettings } from '../../../core/settings.js';

const ITEM_Z = 0.55;            // 擺設站在格子裡多下面（0＝上緣、1＝下緣；2D 是 0.72，3D 的看板往後仰，0.55 看起來就在格子中間）
const ITEM_SIZE = 0.9;          // 擺設看板多大（格）
const ITEM_HIT_W = 0.84;        // 點得到的範圍：看板寬的幾成（items3d 的字是格子的 0.74，留一點寬鬆）
const ITEM_HIT_Y = [0.08, 0.9]; // 點得到的範圍：看板高的哪一段（從底邊算）
const ITEM_TILT = 0.3;          // items3d 的看板往後仰幾弧度（只在讀不到矩陣時用）
const PLANT_SIZE = 0.72, PLANT_LIFT = 0.2;      // 盆栽那一階的看板：多大、從多高開始（盆子的口）
const VISITOR_SIZE = 1.1;       // 訪客的看板（2D 是擺設的 1.25 倍）
const VISITOR_HOP = 3.2;        // 訪客每幾秒彈一下（2D 是一直輕輕搖，items3d 沒有單件搖，改成偶爾彈一下）
const HERO_W = 0.62;            // 隊員點得到的框多寬（格）
const LEAD = 0.6;               // 鏡頭往走路的方向多看幾格
const CAM_MARGIN = 3;           // 鏡頭看的點離地圖邊至少幾格
const MODE_TIME = 0.4;          // 平常↔佈置的鏡頭滑多久
// 淡霧（N1）：從鏡頭離隊員的距離 +near 格開始變淡、+far 格完全變成 color。on: false＝整個不要（跟網址 ?nofog 一樣）
// far 方案寫 14：站在沙灘時最北邊的樹剛好整棵變成霧色，疊在遠山前面像白色的破洞，所以拉遠到 26（最遠的樹大約淡一半）
const FOG = { on: true, near: 3, far: 26, color: 0xDDF2FF };
const FOG_OFF = 1000;            // 屋裡、佈置時把霧推到這麼遠＝沒有霧
const HUT_LID_TIME = 0.35;      // 營地小屋 S3：進出時屋頂（＋前牆）淡掉／淡回來多久（鏡頭另外照 camera3d 的 HUT_CAM_TIME 滑）
const DOOR_BOX = { w: 1.2, h: 1.7, d: 0.5 };      // 營地小屋 S3：在屋裡時「門」點得到的框（中心在門外那一格 stand 的 x、前牆的 z）
const EDGE_SPEED = 7;           // 佈置時靠邊捲動，每秒幾格
const FADE_TO = 0.45;           // 擋住隊員時變多透明
const FADE_EASE = 10;
const TREE_SLOTS = 5;           // 最多同時幾棵樹變半透明（每棵多 1 個 draw call；N1 之前是 4 個，一棵的零件合成一個 mesh 了）
const TREE_NEAR = 4;            // 只看隊員前面幾格以內的樹（後面的只看樹冠伸得到的那一兩格）
const TREE_MIN = 0.02;          // 樹在螢幕上蓋住隊員的框多少（比例）才算擋住；已經半透明的降到 TREE_KEEP 才放回去（不閃）
const TREE_KEEP = 0.008;
const TREE_DEPTH = 0.3;         // 樹冠最前面離鏡頭比隊員的中心近多少以內都算「畫在隊員前面或差不多」
// 固定物（帳篷、告示板、石頭迷宮）的遮擋：隊員的螢幕框裡 FIX_COLS×FIX_ROWS 條射線，打那樣東西真的形狀（跟 pick 同一套、頂點照彎曲算過），
// 打到的地方比隊員的中心離鏡頭近才算擋住；擋住（平滑過的）超過 FIX_ON 變半透明，已經半透明的降到 FIX_OFF 以下才放回去（不閃）
const FIX_COLS = 8, FIX_ROWS = 10;
const FIX_ON = 0.15, FIX_OFF = 0.1;
const FIX_EVERY = 0.1;          // 最多每幾秒重算一次（隊員、鏡頭、那樣東西都沒動就不算）
const FIX_DEPTH = 0.05;         // 打到的點要比隊員的中心近多少才算在前面
const FIX_SMOOTH = 0.25;        // 量到的比例平滑幾秒再拿去比門檻：取樣格子跟著隊員走，站在邊上時一整欄一下進一下出，會在兩個門檻兩邊跳
const FIX_HOLD = 0.4;           // 換過一次（變透明／放回去）之後至少隔幾秒才能再換
// 很細的零件（props3d 標了 userData.thin：帳篷的旗桿、旗子）：整樣東西蓋住隊員的比例很小、到不了 FIX_ON，可是會直直穿過臉，
// 所以另外看：它在螢幕上的形狀（每一片本地方塊 8 個角投影的凸包）有沒有碰到頭的輪廓（頭那一節每一個看得到的 mesh 的外接球投影成的圓），
// 而且比頭的中心近：碰到就只把那幾片變淡（整樣東西不動）。走路的時候頭的圓沿著走的方向往前拉 THIN_LEAD 秒的路（拉成一條膠囊）一起比，
// 才來得及在碰到之前淡下來；站著不動就只看現在碰不碰到。隊員、鏡頭、帳篷有動就每幀量（便宜：十幾個點的投影），沒動不量。
// 「要變淡」碰到就變、不等；「放回去」要離開頭的輪廓 THIN_OFF 格以外（往前拉的那一段也算）、而且離上次換至少 FIX_HOLD 秒（不閃）
const THIN_LEAD = 0.08;         // 走路時頭的圓往前拉幾秒的路（變淡要兩三幀才淡過一半，這樣碰到的時候已經淡下來）
const THIN_ON = 0.02;           // 頭的輪廓外面再留幾格才算碰到（輪廓用外接球，本來就比畫出來的大，只留一點點）
const THIN_OFF = 0.5;           // 已經淡了：要離開頭的輪廓幾格以外、
const THIN_CLEAR = 0.5;         // 而且一直離開這麼多秒才放回去（轉身、走路時頭髮辮子會甩，輪廓一下大一下小；在門檻附近小幅來回才不會一直換）
const THIN_PAD = 1.5;           // 再多留幾個像素（投影、取整的誤差）
const THIN_TO = 0.3;            // 細零件變多淡（比整樣東西的 FADE_TO 再淡一點：它很細，淡一點才不會像一條線劃過臉）
const THIN_DOWN = 30;           // 變淡的快慢（60fps 一幀就到 0.72、兩幀 0.56；放回去照 FADE_EASE 慢慢來）
const THIN_DEPTH = 0.05;        // 細零件的中心要比頭的中心離鏡頭近多少才算在前面
const THIN_MOVE = 0.02;         // 頭那一節的位置（跳起來、整個人移動）差超過幾格就重量；只轉不移的（點頭、原地轉身）和呼吸的小晃動不算，靠外接球留的餘裕蓋住
// 離得遠的時候不用每幀量：上次量到離 gap 格，頭最快每秒 THIN_VMAX 格（隊員走路最快 3.6）、轉身甩頭髮一下最多差 THIN_SWING 格，
// 所以 (gap − THIN_SWING − THIN_ON) / THIN_VMAX 秒內不可能碰到，最多隔 FIX_EVERY 秒再量；很近的時候每幀量；已經淡了就每 FIX_EVERY 秒量一次（只是在等它離開）
const THIN_VMAX = 4, THIN_SWING = 0.6;
const TURN_EASE = 12;           // 轉身的快慢
const STRIDE = 5.2;             // 走一格，走路的相位走多少（跟原型一樣）
const BOUNCE_TIME = 0.3;
const DRAG_SHOW = 0.02;         // 浮起來超過這麼高，就另外畫一份在最上面
const DRAG_SLOTS = 2;           // 最多同時幾件這樣畫（兩根手指）
// S2 舉在頭上搬：隊員離拖著的那一件（它現在在手指那一格）CARRY_GRAB 格以內，就頂到她頭上；已經頂著的要離開 CARRY_LET 格以外才放回手指那裡
// （遲滯：手指在相鄰兩格之間來回時不會一下頭上一下手指）。CARRY_GRAB = 0＝退路：永遠不往頭上收，擺設照原本跟著手指飄（她還是會舉手跑過去）
const CARRY_GRAB = 1.6, CARRY_LET = 2.2;
const CARRY_RATE = 8;           // k 追 want 的快慢（每秒）
const CARRY_DROP = 10;          // 放手之後 k 歸零的快慢（每秒）
const CARRY_ABOVE = 0.08;       // 頂在頭頂上方多高
const CARRY_SCALE = 0.8;        // 頂在頭上時縮成幾倍
const CARRY_ARC = 0.3;          // 放下時多往上拋多高（拋物線）
// 表情符號怎麼畫在一格裡：跟 items3d.js 的 paint／writeUV 同一組數字（點擊看不透明處、拖著的那一份都要畫得一模一樣）
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const CELL = 96, CELL_PAD = 1.5;

// 固定物點得到的框（3D 的長寬高，格）；中心 x、z 照 places 的格子（帳篷照 props3d 擺的位置）
const FIXED_BOX = {
    tent: { w: 2.4, h: 2.75, d: 2.2 },
    sign: { w: 1.0, h: 1.3, d: 0.4 },
    fire: { w: 1.0, h: 0.85, d: 1.0 },
    plant: { w: 0.8, h: 1.0, d: 0.55 },
    bottle: { w: 0.62, h: 0.85, d: 0.5 },
    visitor: { w: VISITOR_SIZE, h: VISITOR_SIZE, d: 0.4 },
    ruins: { w: 3.0, h: 1.55, d: 2.0 },
    hut: { w: 6.3, h: 2.7, d: 6.7 },                // 營地小屋（S2）：牆 6×6 格、屋簷前後多伸 0.35（左右 0.12，S3 縮的）、屋脊 2.65（煙囪比它高的那一截不算）
    bedA: { w: 5, h: 0.3, d: 2 }, bedB: { w: 5, h: 0.3, d: 2 }, bedC: { w: 5, h: 0.3, d: 2 }     // 花圃（S7）：只算木框和土那麼高（花不算），後面那一格的地面才點得到
};
const FIXED_IDS = ['tent', 'sign', 'fire', 'plant', 'bottle', 'visitor', 'ruins', 'hut', 'bedA', 'bedB', 'bedC'];
const FADES = ['tent', 'sign', 'ruins', 'hut'];    // 高的、會擋住隊員的那幾樣（小屋的透明度交給 hut3d 自己套：fades.hut.apply）
const RESERVED = { plant: '#plant', visitor: '#visitor' };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
function turnTo(from, to, k) {
    let d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return from + d * k;
}
const wrapAngle = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const camCopy = c => ({ dist: c.dist, pitch: c.pitch, fov: c.fov, up: c.up, radius: c.radius });
// ---- 平面上的距離（細零件的遮擋用；點都是 { x, y }） ----
function pointSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    let t = L > 0 ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = px - ax - dx * t, ey = py - ay - dy * t;
    return Math.sqrt(ex * ex + ey * ey);
}
const cross3 = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
function segSeg(ax, ay, bx, by, cx, cy, dx, dy) {
    const d1 = cross3(cx, cy, dx, dy, ax, ay), d2 = cross3(cx, cy, dx, dy, bx, by), d3 = cross3(ax, ay, bx, by, cx, cy), d4 = cross3(ax, ay, bx, by, dx, dy);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
    return Math.min(pointSeg(ax, ay, cx, cy, dx, dy), pointSeg(bx, by, cx, cy, dx, dy), pointSeg(cx, cy, ax, ay, bx, by), pointSeg(dx, dy, ax, ay, bx, by));
}
/** 幾個點的凸包（照順序繞一圈），寫進 out 回傳。 */
function convexHull(pts, out) {
    const p = pts.slice().sort((a, b) => (a.x - b.x) || (a.y - b.y));
    out.length = 0;
    for (let pass = 0; pass < 2; pass++) {
        const start = out.length;
        for (let i = 0; i < p.length; i++) {
            const q = pass ? p[p.length - 1 - i] : p[i];
            while (out.length >= start + 2 && cross3(out[out.length - 2].x, out[out.length - 2].y, out[out.length - 1].x, out[out.length - 1].y, q.x, q.y) <= 0) out.pop();
            out.push(q);
        }
        out.pop();
    }
    return out;
}
/** 線段 a→b（頭的中心現在→往前拉之後）到凸多邊形的距離（碰到或在裡面＝0）。 */
function capsuleToPoly(ax, ay, bx, by, h) {
    const n = h.length;
    if (!n) return Infinity;
    if (n === 1) return pointSeg(h[0].x, h[0].y, ax, ay, bx, by);
    if (n >= 3) {
        let inA = true, inB = true;
        for (let i = 0; i < n; i++) {
            const p = h[i], q = h[(i + 1) % n];
            if (cross3(p.x, p.y, q.x, q.y, ax, ay) < 0) inA = false;
            if (cross3(p.x, p.y, q.x, q.y, bx, by) < 0) inB = false;
        }
        if (inA || inB) return 0;
    }
    let d = Infinity;
    for (let i = 0; i < n; i++) {
        const p = h[i], q = h[(i + 1) % n];
        const e = segSeg(ax, ay, bx, by, p.x, p.y, q.x, q.y);
        if (e < d) d = e;
        if (n === 2) break;
    }
    return d;
}

/** 一格裡畫一個表情符號（跟 items3d 一樣的字級、位置）。 */
function paintEmoji(g, icon, x, y) {
    g.clearRect(x, y, CELL, CELL);
    g.font = Math.round(CELL * 0.74) + 'px ' + EMOJI_FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#000';
    g.fillText(icon || '❔', x + CELL / 2, y + CELL * 0.54);
}

export function createWorld3d(opts) {
    const map = opts.map, pixi = opts.pixi, def = opts.def || CAMP_MAP;
    const reported = {};
    function fail(e, where) {
        const msg = '3D 世界（' + where + '）壞了：' + String((e && (e.stack || e.message)) || e);
        const key = where + '|' + String((e && e.message) || e);
        if (reported[key]) return;
        reported[key] = true;
        if (opts.report) opts.report(msg); else console.error(msg);
    }

    // 營地小屋與種花（S0）：查問題用的退路旗子，先只記下來（S2 小屋、S7 花才會照它不建）。opts.hut／opts.flower === false 等於帶了網址參數
    const search = String(window.location.search);
    const flags = { nohut: opts.hut === false || /[?&]nohut(&|=|$)/.test(search), noflower: opts.flower === false || /[?&]noflower(&|=|$)/.test(search),
        nosky: opts.sky === false || /[?&]nosky(&|=|$)/.test(search), nonature: opts.nature === false || /[?&]nonature(&|=|$)/.test(search), nofog: !FOG.on || opts.fog === false || /[?&]nofog(&|=|$)/.test(search) };
    const stage = createStage3d({ pixi, report: opts.report });        // 建不起來會丟錯，原樣往外傳
    const built = [];               // 已經建好的零件（建到一半丟錯時要收掉的）
    try {
        return build();
    } catch (e) {
        for (let i = built.length - 1; i >= 0; i--) { try { built[i](); } catch (e2) { /* 已經壞了 */ } }
        try { stage.dispose(); } catch (e3) { /* 已經壞了 */ }
        throw e;
    }

    function build() {
    const kit = stage.kit, THREE = kit.THREE, scene = stage.scene;
    let disposed = false;
    const own = [];                // 自己建的 geometry／material／texture（dispose 用）
    const keep = x => { own.push(x); return x; };
    built.push(() => { for (const x of own) x.dispose(); own.length = 0; });

    // ---------- 鏡頭 ----------
    const camera = new THREE.PerspectiveCamera(CAMS.mid.fov, 1, 0.5, 200);
    const rig = createCameraRig(camera);
    const rawSetCam = rig.setCam;   // rig.setCam 下面換成 world.setCam（佈置中、滑動中叫也不會被丟掉）
    const WALK_CAM = { dist: rig.want.dist, pitch: rig.want.pitch, fov: rig.want.fov, up: rig.want.up, radius: rig.tune.radius };
    const cam = {
        mode: 'walk',
        goal: null,                // follow(x, y) 給的點；null＝跟隊員
        lead: LEAD,
        tween: null,               // { t, from, to }
        back: null,                // 進佈置之前的平常鏡頭（回來用）
        pan: null,                 // { x, z }：按下去那一點的地面
        area: 'yard',              // 營地小屋 S3：'yard'｜'hut'（在屋裡時鏡頭固定看小屋中間、用 ROOM_CAM／ROOM_DECOR_CAM）
        yard: null                 // 營地小屋 S3：進屋之前的平常鏡頭（出來時滑回這一組；在屋裡選近中遠改的是它）
    };
    let view = { w: 1, h: 1 };
    function prepCamera() {
        const s = stage.sync();
        view = { w: s.w || 1, h: s.h || 1 };
        const aspect = view.w / view.h;
        if (Math.abs(camera.aspect - aspect) > 1e-6) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
        camera.updateMatrixWorld(true);
    }
    function setTarget(x, z) {                     // 直接把鏡頭看的點放到 (x, z)（夾在地圖裡），擺好 camera
        const t = clampTarget(x, z, map, CAM_MARGIN);
        rig.snap(t.x, t.z);
        camera.updateMatrixWorld(true);
    }

    // ---------- 世界 ----------
    const ground = createGround(map, def);
    built.push(() => ground.dispose());
    scene.add(ground.group);
    // 可以點的動植物（2026-12-31 N3）：先建牠們、再建樹——建好了，那幾格原本的樹才不畫；?nonature 或建壞了，樹照原本畫（那一格走不過去，不能空著）
    let nature = null;
    if (!flags.nonature) {
        try {
            nature = createNature3d(kit);
            scene.add(nature.group);
            built.push(() => { if (nature) nature.dispose(); });
        } catch (e) { fail(e, 'nature'); nature = null; }
    }
    const props = createProps(map, def, { skip: nature ? natureSkips() : null });
    built.push(() => props.dispose());
    scene.add(props.group);
    const places = createPlaces(map);
    built.push(() => places.dispose());
    scene.add(places.group);
    const items = createItems3d(kit, { capacity: 96 });
    built.push(() => items.dispose());
    scene.add(items.group);
    // 盆栽那一階和訪客放在另一份 items3d：wobble 只能排除一件，放在這裡就永遠不搖（多 2 個 draw call）
    const deco = createItems3d(kit, { capacity: 4, atlas: 2 * CELL, cell: CELL });
    built.push(() => deco.dispose());
    scene.add(deco.group);
    // S3b 立體擺設：網址 ?nomodel（或 opts.models === false）就不建，addItem 給的 model 一律不理、照舊畫看板
    let models = null;
    if (opts.models !== false && !/[?&]nomodel(&|=|$)/.test(String(window.location.search))) {
        try {
            models = createModels3d(kit);
            scene.add(models.group);
            built.push(() => { if (models) models.dispose(); });
        } catch (e) { fail(e, 'models'); models = null; }
    }
    const isModel = id => !!models && models.has(id);
    const marks = createMarks3d(kit);
    built.push(() => marks.dispose());
    scene.add(marks.group);
    // 會動的小東西（蝴蝶、火星、落葉…）：純裝飾；網址加 ?noambient 或 opts.ambient === false 就不建。建不起來報錯、世界照樣開
    let ambient = null;
    const ambCtx = { hero: { x: 0, y: 0 }, cam: { x: 0, y: 0 } };
    if (opts.ambient !== false && !/[?&]noambient(&|=|$)/.test(String(window.location.search))) {
        try {
            ambient = createAmbient3d(kit, softBeds(map), { trees: props.trees });     // S9：花圃不算擋路（蝴蝶飛得過去、停得到花）
            scene.add(ambient.group);
            built.push(() => { if (ambient) ambient.dispose(); });
        } catch (e) { fail(e, 'ambient'); ambient = null; }
    }

    // 天空和遠景（2026-12-30 N1）：純裝飾、不能點。網址 ?nosky（或 opts.sky === false）不建，屋外只剩純色的底；建的時候壞了也一樣，報一筆、世界照開
    let sky = null, skyMove = true;
    const skyColor = new THREE.Color(SKY_COLORS.top), skyTell = { target: rig.target, tune: rig.tune, show: false, move: true };
    if (!flags.nosky) {
        try {
            sky = createSky3d(kit, { cols: map.cols });
            scene.add(sky.group);
            built.push(() => { if (sky) sky.dispose(); });
        } catch (e) { fail(e, 'sky'); sky = null; }
    }
    const readMove = () => { skyMove = AppSettings.ambientEnabled; };         // 家長設定「會動的背景」：關掉＝雲和大冠鷲停住，不消失；動植物平常的小動作也停
    readMove();
    built.push(AppSettings.onChanged(readMove));
    // 淡霧：遠處的樹淡一點。不要的話 FOG.on 改 false，或網址 ?nofog
    if (!flags.nofog) scene.fog = new THREE.Fog(FOG.color, FOG_OFF, FOG_OFF * 2);
    /** 屋外（不是佈置、不在屋裡，或正在滑過去的那半秒）：天空打開、底是天空色、霧照鏡頭距離；其他時候整組關掉、霧推到很遠（不設 null，免得材質重編頓一下）。 */
    function updateSky(dt) {
        const walk = cam.area === 'yard' && cam.mode === 'walk', out = walk || !!cam.tween;
        const bg = cam.area === 'yard' || cam.tween ? skyColor : null;
        if (scene.background !== bg) scene.background = bg;
        if (scene.fog) { scene.fog.near = walk ? rig.tune.dist + FOG.near : FOG_OFF; scene.fog.far = walk ? rig.tune.dist + FOG.far : FOG_OFF * 2; }
        if (!sky) return;
        skyTell.show = out; skyTell.move = skyMove;
        sky.update(dt, skyTell);
    }

    // 瓶子：props3d 沒有，用幾個基本形狀組（材質一律走 kit，才會跟著彎）
    const bottle = new THREE.Group();
    const bottleArt = new THREE.Group();
    bottle.add(bottleArt);
    (function buildBottle() {
        const glass = keep(kit.lambert(0x9fe3d2, { transparent: true, opacity: 0.86 }));
        const paper = keep(kit.lambert(0xfff3d6)), cork = keep(kit.lambert(0xb98552));
        const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(keep(geo), mat); m.position.set(x, y, z); m.frustumCulled = false; bottleArt.add(m); return m; };
        add(new THREE.BoxGeometry(0.13, 0.22, 0.06), paper, 0, 0.23, 0);                 // 裡面捲起來的信
        add(new THREE.CylinderGeometry(0.16, 0.17, 0.34, 14), glass, 0, 0.2, 0);          // 瓶身
        const sh = add(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 0.37, 0);
        sh.scale.set(1, 0.55, 1);
        add(new THREE.CylinderGeometry(0.065, 0.07, 0.16, 10), glass, 0, 0.5, 0);         // 瓶頸
        add(new THREE.CylinderGeometry(0.075, 0.07, 0.08, 10), cork, 0, 0.6, 0);          // 軟木塞
        const sd = blobShadow(0.28, 0.16);
        keep(sd.geometry); keep(sd.material);
        sd.frustumCulled = false;
        bottle.add(sd);
    })();
    scene.add(bottle);

    // 固定物的位置
    const fixed = {};
    for (const id of FIXED_IDS) {
        const p = map.places[id];
        if (!p) continue;
        const cl = p.cells;
        fixed[id] = { id, place: p, x: cl[0] + cl[2] / 2, z: cl[1] + cl[3] / 2, foot: cl[1] + cl[3] - 0.12, active: !p.optional, icon: null, group: null, bounce: -1, shake: -1 };
    }
    const things = places.things;
    for (const id of ['tent', 'sign', 'fire', 'plant', 'ruins']) if (fixed[id] && things[id]) fixed[id].group = things[id];
    if (fixed.tent && things.tent) { fixed.tent.x = things.tent.position.x; fixed.tent.z = things.tent.position.z; }
    // 石頭迷宮的 Group 原點在格子的左後角：包一層原點在中心的，彈一下、晃一下才會以中心為支點
    if (fixed.ruins && things.ruins && things.ruins.parent) {
        const r = things.ruins, pivot = new THREE.Group();
        pivot.name = 'ruinsPivot';
        pivot.position.set(fixed.ruins.x, 0, fixed.ruins.z);
        r.parent.add(pivot);
        r.position.set(r.position.x - fixed.ruins.x, r.position.y, r.position.z - fixed.ruins.z);
        pivot.add(r);
        fixed.ruins.group = pivot;
    }
    // 營地小屋（S2，hut3d.js）：Group 的原點就在地面中心，彈一下、晃一下直接用。?nohut（或 opts.hut === false）不建，
    // fixed 裡也拿掉（點不到、不量遮擋）。建不起來報錯、世界照樣開（跟 ambient 一樣）
    let hut = null;
    if (fixed.hut && !flags.nohut) {
        try {
            hut = createHut(THREE, kit, map);
            scene.add(hut.group);
            built.push(() => { if (hut) hut.dispose(); });
            fixed.hut.group = hut.group;
        } catch (e) { fail(e, 'hut'); hut = null; }
    }
    if (!hut) delete fixed.hut;
    // S9：小鳥、落葉不穿過高的東西——照小屋（shell＋lid）、帳篷、告示板、營火、盆栽、石頭迷宮、每一棵樹真的模型量一張高度表交給 ambient（不另外寫高度數字）
    if (ambient) {
        try {
            scene.updateMatrixWorld(true);
            const tris = [];
            const addObj = o => o.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry) addTris(tris, m.geometry, m.matrixWorld.elements); });
            if (hut) { addTris(tris, hut.shell.geometry, hut.shell.matrixWorld.elements); addTris(tris, hut.lid.geometry, hut.lid.matrixWorld.elements); }
            for (const id of ['tent', 'sign', 'fire', 'plant', 'ruins']) if (things[id]) addObj(things[id]);
            if (props.treeParts) for (let i = 0; i < props.trees.length; i++) for (const p of props.treeParts(i)) addTris(tris, p.geometry, p.matrix.elements);
            if (nature) { const p = nature.group.getObjectByName('naturePlants'); if (p) addTris(tris, p.geometry, p.matrixWorld.elements); }       // 筆筒樹、台灣欒樹跟樹一樣高
            ambient.setSolids(solidField(tris));
        } catch (e) { fail(e, 'ambient'); }
    }
    // 營地小屋 S3：進出。k＝打開的進度（0 合上～1 打開），每幀往 want 走 HUT_LID_TIME 秒；k > 0 時室內的擺設放出來（打開的第一幀就出來），
    // 回到 0 才收起來（items3d.setStash：看板、影子、光暈、idle；models3d.setHidden）。area 在 cam.area（鏡頭、點擊、遮擋都看它）。
    const hutK = { k: 0, want: 0, shown: false, enters: 0, exits: 0, peek: 0, peeks: 0 };      // peek：在屋外暫時打開屋頂還剩幾秒（2026-12-28 擺設跨門搬進去時給她看）
    const indoor = new Set();       // 室內的擺設（addItem 給 o.hut）
    const hutFront = map.places.hut ? map.places.hut.cells[1] + map.places.hut.cells[3] : Infinity;      // 前牆在哪（z）
    const hutCenter = fixed.hut ? { x: fixed.hut.x, z: fixed.hut.z } : null;
    const doorAt = fixed.hut ? { x: fixed.hut.place.stand[0] + 0.5, z: fixed.hut.place.cells[1] + fixed.hut.place.cells[3] } : null;
    function stashIndoor(id) {
        const on = !hutK.shown;
        items.setStash(id, on);
        if (models) models.setHidden(id, on);
    }
    function stepHut(dt) {
        if (!hut) return;
        if (hutK.peek > 0) { hutK.peek -= dt; if (hutK.peek <= 0) { hutK.peek = 0; if (cam.area !== 'hut') hutK.want = 0; } }
        if (hutK.k !== hutK.want) {
            const s = dt / HUT_LID_TIME;
            hutK.k = hutK.want > hutK.k ? Math.min(hutK.want, hutK.k + s) : Math.max(hutK.want, hutK.k - s);
            hut.setOpen(ease(hutK.k));
        }
        const shown = hutK.k > 0;
        if (shown !== hutK.shown) { hutK.shown = shown; indoor.forEach(stashIndoor); }
    }
    /** 鏡頭滑到 to（time 秒），看的點從現在滑到 (x1, z1)。 */
    function hutTween(to, x1, z1, toWalk, snap) {
        const from = { dist: rig.tune.dist, pitch: rig.tune.pitch, fov: rig.tune.fov, up: rig.tune.up, radius: rig.tune.radius };
        cam.tween = { t: snap ? HUT_CAM_TIME : 0, time: HUT_CAM_TIME, from, to: camCopy(to), toWalk, at: { x0: rig.target.x, z0: rig.target.z, x1, z1 } };
        if (snap) updateCamera(0);
    }
    /** 現在選的平常鏡頭（近中遠那一組）：佈置中是 cam.back、正在滑回平常的話是那一趟的終點、不然是 want。 */
    function walkCamNow() {
        if (cam.mode === 'decorate' && cam.back) return camCopy(cam.back);
        if (cam.tween && cam.tween.toWalk) return camCopy(cam.tween.to);
        return { dist: rig.want.dist, pitch: rig.want.pitch, fov: rig.want.fov, up: rig.want.up, radius: rig.tune.radius };
    }
    function enterHut(o) {
        if (!hut || disposed) return false;
        const snap = !!(o && o.snap);
        if (cam.area !== 'hut') {
            cam.yard = walkCamNow();
            cam.area = 'hut';
            cam.pan = null;
            hutK.enters++;
            hutTween(cam.mode === 'decorate' ? ROOM_DECOR_CAM : ROOM_CAM, hutCenter.x, hutCenter.z, false, snap);
        }
        hutK.want = 1; hutK.peek = 0;
        if (snap) { hutK.k = 1; hut.setOpen(1); stepHut(0); }
        return true;
    }
    /** 屋外暫時打開屋頂 sec 秒再合上（鏡頭不動、area 不變；室內的擺設跟著屋頂放出來、收回去）。在屋裡、沒有小屋回 false。 */
    function peekHut(sec) {
        if (!hut || disposed || cam.area === 'hut') return false;
        hutK.want = 1; hutK.peek = Math.max(hutK.peek, sec); hutK.peeks++;
        return true;
    }
    function exitHut(o) {
        if (disposed) return false;
        const snap = !!(o && o.snap);
        if (cam.area === 'hut') {
            cam.area = 'yard';
            hutK.exits++;
            const back = cam.yard || WALK_CAM, t = clampTarget(hs.x, hs.y, map, CAM_MARGIN);
            if (cam.mode === 'decorate') { cam.back = back; hutTween(DECOR_CAM, t.x, t.z, false, snap); }
            else hutTween(back, t.x, t.z, true, snap);
            cam.yard = null;
        }
        hutK.want = 0; hutK.peek = 0;
        if (snap && hut) { hutK.k = 0; hut.setOpen(0); stepHut(0); }
        return true;
    }
    /** 射線打一個沒彎的立方體（門的框用）：回 t，打不到 Infinity。 */
    function rayAabb(o, d, x0, y0, z0, x1, y1, z1) {
        let lo = -Infinity, hi = Infinity;
        const a = [o.x, o.y, o.z], v = [d.x, d.y, d.z], mn = [x0, y0, z0], mx = [x1, y1, z1];
        for (let i = 0; i < 3; i++) {
            if (Math.abs(v[i]) < 1e-12) { if (a[i] < mn[i] || a[i] > mx[i]) return Infinity; continue; }
            let t1 = (mn[i] - a[i]) / v[i], t2 = (mx[i] - a[i]) / v[i];
            if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
            if (t1 > lo) lo = t1;
            if (t2 < hi) hi = t2;
        }
        return hi >= lo && hi > 0 ? Math.max(lo, 0) : Infinity;
    }
    // 花圃和花（S7，flowers3d.js）：花圃（土和木框）一直畫（+1 draw call），點花圃＝走到那一塊的站位（fixed 的 group 是一份沒加進 scene 的方塊，
    // 只給點擊的射線用）；花另外一組（最多 +4）。?noflower（或 opts.flower === false）只是不建花，花圃照樣畫、照樣點得到
    let beds = null, flowers = null, gardenPlants = [];
    const bedLay = bedLayout(map.places);
    if (bedLay.slots.length) {
        try {
            beds = createBeds(THREE, kit, bedLay);
            scene.add(beds.group);
            built.push(() => { if (beds) beds.dispose(); });
            for (const id of Object.keys(beds.picks)) if (fixed[id]) fixed[id].group = beds.picks[id];
        } catch (e) { fail(e, 'beds'); beds = null; }
    }
    if (beds && !flags.noflower) {
        try {
            flowers = createFlowers(THREE, kit, bedLay, { beds, flowers: FLOWERS });
            scene.add(flowers.group);
            built.push(() => { if (flowers) flowers.dispose(); });
        } catch (e) { fail(e, 'flowers'); flowers = null; }
    }
    for (const id of ['bedA', 'bedB', 'bedC']) if (fixed[id] && !fixed[id].group) delete fixed[id];
    if (fixed.bottle) { fixed.bottle.group = bottle; bottle.position.set(fixed.bottle.x, 0, fixed.bottle.z); }
    bottle.visible = !!(fixed.bottle && fixed.bottle.active);
    // 盆栽：藏起盆子上面的莖和兩片葉子，換成一張表情符號看板
    if (things.plant) {
        things.plant.children.forEach(m => {
            const g = m.geometry, t = g && g.type;
            if (t === 'SphereGeometry' || (t === 'CylinderGeometry' && g.parameters.radiusTop < 0.05)) m.visible = false;
        });
    }
    function plantIcon(icon) {
        const f = fixed.plant;
        if (!f) return;
        f.icon = icon || f.icon || '🌰';
        if (deco.has(RESERVED.plant)) { deco.setIcon(RESERVED.plant, f.icon); return; }
        deco.add(RESERVED.plant, f.icon, f.x, f.z + 0.02, { size: PLANT_SIZE });
        deco.lift(RESERVED.plant, PLANT_LIFT);
        deco.update(1, 0);          // 浮起來是慢慢追的，一開始直接放到盆子上（這一份只有盆栽和訪客）
    }
    plantIcon('🌰');
    function visitorShow(on) {
        const f = fixed.visitor;
        if (!f) return;
        f.active = !!on;
        if (on && !deco.has(RESERVED.visitor)) deco.add(RESERVED.visitor, f.icon || '🐢', f.x, f.z + 0.1, { size: VISITOR_SIZE });
        else if (!on && deco.has(RESERVED.visitor)) deco.remove(RESERVED.visitor);
    }
    const storeOf = id => (id === RESERVED.plant || id === RESERVED.visitor ? deco : items);

    // 遮擋要變透明的那幾樣：材質換成自己的一份（clone 不會帶 onBeforeCompile，自己接回去，才會跟著彎）
    const fades = {};
    for (const id of FADES) {
        const g = fixed[id] && fixed[id].group;
        if (!g) continue;
        if (id === 'hut') {
            // 小屋：材質不換（hut3d 自己有 shell、lid 兩份），透明度交給 hut.setFade（屋頂還要跟「打開」取比較淡的那個）
            g.updateWorldMatrix(true, true);
            const bound = new THREE.Box3().setFromObject(g).expandByScalar(0.2);
            fades.hut = { mats: [], apply: a => hut.setFade(a), thin: null, alpha: 1, want: 1, see: false, bound, cover: 0, level: 0, hide: false, since: FIX_HOLD };
            continue;
        }
        // 細零件（userData.thin）的材質另外一份（就算跟別片共用同一個材質也分開複製），才能只把它們變淡
        const swap = new Map(), swapThin = new Map(), mats = [], thinMats = [], thinMeshes = [];
        const old = new Set();
        g.traverse(o => {
            if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
            const m = o.material;
            if (m.transparent || m.depthWrite === false) return;        // 影子本來就是半透明的，不動
            const thin = !!(o.userData && o.userData.thin), map = thin ? swapThin : swap;
            let c = map.get(m);
            if (!c) {
                c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; keep(c); map.set(m, c); (thin ? thinMats : mats).push(c);
                // 兩面都畫的半透明材質 three 會分兩次畫（多一個 draw call）；旗子是一片平的，不會自己擋自己，一次畫完就好
                if (thin) c.forceSinglePass = true;
            }
            o.material = c;
            old.add(m);
            if (thin) thinMeshes.push(o);
        });
        old.forEach(m => m.dispose());
        // 整樣東西的範圍（平的世界座標，含彈一下放大的餘量）：先拿它投影的框跟隊員的框比，沒重疊就不打射線
        g.updateWorldMatrix(true, true);
        const bound = new THREE.Box3().setFromObject(g).expandByScalar(0.2);
        // 每一片細零件本地方塊的 8 個角（每次量的時候照它現在的矩陣換到世界、投影成凸包）
        const thinCorners = thinMeshes.map(o => {
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            const b = o.geometry.boundingBox, out = [];
            for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
                if (!out.some(p => p.x === x && p.y === y && p.z === z)) out.push(new THREE.Vector3(x, y, z));      // 扁的（旗子）只剩 4 個
            }
            return out;
        });
        const thin = thinMeshes.length ? { mats: thinMats, meshes: thinMeshes, corners: thinCorners, alpha: 1, want: 1, near: false, far: false, hide: false, since: FIX_HOLD, clear: 0 } : null;
        fades[id] = { mats, thin, alpha: 1, want: 1, see: false, bound, cover: 0, level: 0, hide: false, since: FIX_HOLD };
    }
    function applyAlpha(list, a) {
        const see = a < 0.999;
        for (const m of list) {
            m.opacity = see ? a : 1;
            if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
        }
    }
    /** 整樣東西的透明度；細零件跟著取「整樣」和「它自己」比較淡的那個。 */
    function setAlpha(f, a) {
        f.alpha = a;
        if (f.apply) f.apply(a);
        applyAlpha(f.mats, a);
        f.see = a < 0.999;
        if (f.thin) applyAlpha(f.thin.mats, Math.min(a, f.thin.alpha));
    }
    function setThinAlpha(f, a) {
        f.thin.alpha = a;
        applyAlpha(f.thin.mats, Math.min(f.alpha, a));
    }

    // 樹的遮擋：擋住隊員的那一兩棵從整批（InstancedMesh）裡藏起來，換成單獨的半透明 mesh（材質走 kit，才會跟著彎）
    const treeSlots = [];
    for (let s = 0; s < TREE_SLOTS; s++) {
        const grp = new THREE.Group();
        grp.name = 'treeFade' + s;
        grp.visible = false;
        // 一棵只用一個 mesh（2026-12-30 N1；以前樹幹和三片樹冠各一個，五棵同時淡出就多 20 個 draw call）
        const m = new THREE.Mesh(undefined, keep(kit.lambert(0xffffff, { vertexColors: true, transparent: true, opacity: 1 })));
        m.matrixAutoUpdate = false;
        m.frustumCulled = false;
        grp.add(m);
        scene.add(grp);
        treeSlots.push({ grp, mesh: m, tree: -1, alpha: 1, want: 1 });
    }
    const treeGeos = {};           // 第幾棵 → 合成好的 geometry（第一次淡出時才合，留著重用）
    const treeGeo = i => treeGeos[i] || (treeGeos[i] = keep(mergeTreeParts(props.treeParts(i))));
    const treeList = props.trees || [];
    // N3 筆筒樹、台灣欒樹跟樹一樣高：同一把尺（treeCover、TREE_MIN…）、一樣的透明度和快慢，不佔上面那幾個位子；換成半透明的 mesh 是 nature3d 自己做
    const bigs = nature ? nature.talls.map(t => ({ t, alpha: 1, want: 1 })) : [];

    // ---------- 隊員 ----------
    // 卡通明暗（S1a）：補丁打不上（three 換版找不到原文）報一筆；隊員的卡通 shader 編不過就自動退回原本的 Lambert、再報一筆
    if (kit.onToonProblem) built.push(kit.onToonProblem(msg => { if (!disposed) fail(new Error(msg), 'toon'); }));
    const hero = createHero(kit, opts.look);
    built.push(stage.onShaderError(info => {
        if (disposed || !hero.debug.toon || String(info.fragmentSource || '').indexOf('uToonMix') < 0) return;
        hero.setToon(false);
        fail(new Error('卡通明暗的 shader 編不過，隊員退回原本的 Lambert（?toon=0 是原本的樣子）'), 'toon');
    }));
    built.push(() => hero.dispose());
    scene.add(hero.root);
    const hs = { x: map.home.c + 0.5, y: map.home.r + 0.5, angle: 0, face: 0, moved: 0, moving: 0, phase: 0, t: 0, speed: 0 };     // speed＝這一幀走的速度（格／秒），細零件的遮擋往前看用

    // ---------- 拖著的那一件：另外畫一份在最上面（不寫深度、不比深度、最後畫），items3d 裡原本那一份藏起來 ----------
    // 最多 DRAG_SLOTS 件同時這樣畫（兩根手指）；第三件以後照原本的畫法（會被前面的東西擋住）
    const dragGeo = keep(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0));
    (function insetUV() {           // 跟 items3d 的 writeUV 一樣往內縮 1.5 像素
        const uv = dragGeo.attributes.uv, k = (CELL - 2 * CELL_PAD) / CELL, o = CELL_PAD / CELL;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, o + uv.getX(i) * k, o + uv.getY(i) * k);
        uv.needsUpdate = true;
    })();
    const dragSlots = [];
    for (let s = 0; s < DRAG_SLOTS; s++) {
        const cv = document.createElement('canvas');
        cv.width = cv.height = CELL;
        const tex = keep(new THREE.CanvasTexture(cv));
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.colorSpace = THREE.SRGBColorSpace;
        const mesh = new THREE.Mesh(dragGeo, keep(kit.basic(0xffffff, { fog: false, map: tex, alphaTest: 0.5, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false })));
        mesh.matrixAutoUpdate = false;
        mesh.frustumCulled = false;
        mesh.renderOrder = 1000 + s;
        mesh.visible = false;
        mesh.name = 'dragItem' + s;
        scene.add(mesh);
        dragSlots.push({ canvas: cv, tex, mesh, id: null, icon: null });
    }
    /** 那一格收起來：items3d 裡藏著的那一份放回來。 */
    function dragFree(slot) {
        if (slot.id !== null && items.has(slot.id)) items.setVisible(slot.id, true);
        slot.id = null;
        slot.mesh.visible = false;
    }
    const lifted = new Set();       // liftItem 給過 h > 0、還沒放下的
    const iconOf = {};              // 擺設 id → 表情符號（拖的那一份、點擊看不透明處要用）
    // S2 舉在頭上搬：id＝現在要舉的（carry(null) 之後是 null）；held＝畫在頭上（k > 0）的那一件，放手之後還要飛回去，k 歸零才清；
    // want＝1 頂在頭上、0 在手指那一格；k＝兩者之間（0～1）
    const carry = { id: null, held: null, k: 0, want: 0, hands: false };
    const CP = new THREE.Vector3(), CQ = new THREE.Quaternion(), CS = new THREE.Vector3(), CM = new THREE.Matrix4();
    /** 開始／結束舉著（world.carry 和收尾共用）。snap＝馬上收好（不飛回去、隊員的手馬上放下）。 */
    function setCarry(id, snap) {
        if (id !== null && !items.has(id)) id = null;
        if (id !== null) {
            if (carry.held !== null && carry.held !== id) carryClear();       // 換一件：舊的那件直接回去
            carry.id = id; carry.held = id;
            // 手不在這裡舉：擺設真的頂到頭上（want = 1）才舉，見 updateCarry（走不到、被手指甩開時擺設在手指那裡，她的手是放下的）
            return;
        }
        carry.id = null; carry.want = 0; carry.hands = false;
        hero.setCarry(false, !!snap);
        if (snap) carryClear();
    }
    /** 頭上那一件放回自己的位置（光暈也回去），k 歸零。 */
    function carryClear() {
        const id = carry.held;
        carry.held = null; carry.k = 0; carry.want = 0;
        if (carry.hands) { carry.hands = false; hero.setCarry(false); }
        if (id !== null && items.has(id) && itemMatrix(id, CM)) items.haloAt(id, CM);
    }

    // ---------- 投影 ----------
    const V = new THREE.Vector3(), O = new THREE.Vector3(), D = new THREE.Vector3();
    const M4 = new THREE.Matrix4(), P3 = new THREE.Vector3();
    /** 平的世界座標 → 3D 畫布座標（邏輯像素）；在鏡頭後面回 null。 */
    function toView(x, y, z) {
        bendPoint(x, y, z, V).project(camera);
        if (V.z > 1 || V.z < -1) return null;
        return { x: (V.x + 1) / 2 * view.w, y: (1 - V.y) / 2 * view.h };
    }
    /** 平的世界座標的一點彎過之後離鏡頭多遠；越大越後面。 */
    function camDist(x, y, z) {
        bendPoint(x, y, z, V);
        return V.distanceTo(camera.position);
    }
    function boxFromPoints(pts, depth) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0;
        for (const p of pts) {
            const s = toView(p[0], p[1], p[2]);
            if (!s) continue;
            n++;
            if (s.x < x0) x0 = s.x; if (s.x > x1) x1 = s.x;
            if (s.y < y0) y0 = s.y; if (s.y > y1) y1 = s.y;
        }
        return n ? { x0, y0, x1, y1, depth } : null;
    }
    /** 一個立著的方塊（中心 x、z，長寬高）的 8 個角投影成的框；depth＝負的「中心到鏡頭的距離」。 */
    function solidBox(x, z, w, h, d) {
        const pts = [];
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, h]) pts.push([x + sx * w / 2, y, z + sz * d / 2]);
        return boxFromPoints(pts, -camDist(x, h / 2, z));
    }
    /** 擺設那一件現在的矩陣（含落下、浮起、彈、晃、搖；拖著時藏起來的那一份照樣算）。還在等著落下（縮成 0）、找不到的回 null。
     *  直接問 items3d 的 matrixOf（照 id 記的，同一格有兩件也不會認錯）。 */
    function itemMatrix(id, out) {
        const store = storeOf(id);
        if (!store.matrixOf(id, out)) return null;
        const e = out.elements;
        if (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] < 1e-8) return null;        // 還在等著落下：縮成 0、看不到
        return out;
    }
    /** 看板上的一點（本地座標：x -0.5～0.5、y 0～1）→ 平的世界座標，寫進 out。 */
    function boardPoint(m, lx, ly, out) { return out.set(lx, ly, 0).applyMatrix4(m); }
    /** 擺設的看板（往後仰）上「畫著表情符號的那一塊」的四個角（看板四周是透明的留白，算進去的話前排會把後排整個蓋住）。 */
    function itemBox(id) {
        const m = itemMatrix(id, M4);
        if (m && isModel(id)) {             // S3b：立體的照模型的外框（手指那一格的姿勢，跟看板一樣不跟著頂到頭上）
            const pts = models.boxPoints(id, items.poseOf(id));
            if (!pts) return null;
            let cx = 0, cy = 0, cz = 0;
            for (const q of pts) { cx += q[0] / 8; cy += q[1] / 8; cz += q[2] / 8; }
            return boxFromPoints(pts, -camDist(cx, cy, cz));
        }
        if (m) {
            const hw = ITEM_HIT_W / 2, pts = [];
            for (const ly of ITEM_HIT_Y) for (const lx of [-hw, hw]) { boardPoint(m, lx, ly, P3); pts.push([P3.x, P3.y, P3.z]); }
            boardPoint(m, 0, 0.5, P3);
            return boxFromPoints(pts, -camDist(P3.x, P3.y, P3.z));
        }
        // 讀不到矩陣：還在等著落下的點不到；其他（不該發生）照 box 估
        const store = storeOf(id), b = store.box(id);
        if (!b || (store === items && pending.has(id))) return null;
        const ct = Math.cos(ITEM_TILT), st = Math.sin(ITEM_TILT);
        const hw = b.w * ITEM_HIT_W / 2, y0 = ITEM_HIT_Y[0] * b.h, y1 = ITEM_HIT_Y[1] * b.h;
        return boxFromPoints([[b.x - hw, b.lift + y0 * ct, b.z - y0 * st], [b.x + hw, b.lift + y0 * ct, b.z - y0 * st],
            [b.x - hw, b.lift + y1 * ct, b.z - y1 * st], [b.x + hw, b.lift + y1 * ct, b.z - y1 * st]], -camDist(b.x, b.lift + b.h / 2, b.z));
    }
    let minBox = 0;                 // setMinItemBox：擺設、盆栽、訪客挑候選用的框至少多大（3D 畫布的邏輯像素＝Pixi global 的像素）
    /** 框補到寬高各至少 minBox（以中心往外補；grow === false 不補）；原本照畫出來的大小的框放在 drawn。同一個框叫兩次不會補兩次。 */
    function padBox(b, grow) {
        if (!b || b.drawn) return b;
        const drawn = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 };
        b.drawn = drawn;
        if (minBox > 0 && grow !== false) {
            const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, hw = Math.max(drawn.w, minBox) / 2, hh = Math.max(drawn.h, minBox) / 2;
            b.x0 = cx - hw; b.x1 = cx + hw; b.y0 = cy - hh; b.y1 = cy + hh;
        }
        b.x = b.x0; b.y = b.y0; b.w = b.x1 - b.x0; b.h = b.y1 - b.y0;
        return b;
    }
    function heroBox() {
        return solidBox(hs.x, hs.y, HERO_W, hero.height || 1.25, 0.4);
    }
    function fixedBox(id) {
        const f = fixed[id];
        if (!f || !f.active) return null;
        if (id === 'visitor') return padBox(itemBox(RESERVED.visitor));
        const s = FIXED_BOX[id], b = solidBox(f.x, f.z, s.w, s.h, s.d);
        return id === 'plant' ? padBox(b) : b;
    }
    /** 可以點的動植物（N3）：點得到的方塊投影成的框（補到最小尺寸）；沒建、不認得的回 null。grown＝畫出來比最小尺寸小、有補過。 */
    function natureBox(id) {
        const list = nature ? nature.boxes(id) : [];
        if (!list.length) return null;
        const pts = [], m = list[0];
        for (const q of list) for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [-1, 1]) pts.push([q.x + sx * q.w / 2, q.y + y * q.h / 2, q.z + sz * q.d / 2]);
        const b = padBox(boxFromPoints(pts, -camDist(m.x, m.y, m.z)));
        if (b) b.grown = b.w > b.drawn.w + 0.5 || b.h > b.drawn.h + 0.5;
        return b;
    }
    /** 營地小屋 S3：在屋裡時「門」的框（屋子合上、在屋外、沒有小屋時 null）。 */
    function doorBox() {
        return cam.area === 'hut' && doorAt ? solidBox(doorAt.x, doorAt.z, DOOR_BOX.w, DOOR_BOX.h, DOOR_BOX.d) : null;
    }
    /** 營地小屋 S3：這一件擺設現在點不點得到——在屋裡只有室內的、在屋外只有戶外的（合上時室內的本來就收起來了）。 */
    const itemPickable = id => (cam.area === 'hut' ? indoor.has(id) : !indoor.has(id));
    const isNature = id => !!(nature && nature.picks(id));
    function boxOf(id) {
        if (id === 'hero') return padBox(heroBox(), false);
        if (id === 'door') return padBox(doorBox(), false);
        if (isNature(id)) return natureBox(id);
        if (indoor.has(id) && items.stashed(id)) return null;      // 收在合上的小屋裡：螢幕上沒有它
        if (fixed[id]) return padBox(fixedBox(id), false);       // 盆栽、訪客在 fixedBox 裡已經補過
        if (typeof id === 'string' && id.charAt(0) === '#') return null;
        return padBox(itemBox(id));
    }
    const natureOpen = () => cam.area === 'yard' && cam.mode === 'walk';
    function ray(global) {
        prepCamera();
        const v = stage.viewOf(global);
        const nx = v.x / v.w * 2 - 1, ny = -(v.y / v.h * 2 - 1);
        O.setFromMatrixPosition(camera.matrixWorld);
        D.set(nx, ny, 0.5).unproject(camera).sub(O).normalize();
        return { v, origin: O, dir: D };
    }
    const outside = v => !(v.x >= 0 && v.y >= 0 && v.x <= v.w && v.y <= v.h);

    // ---------- 點擊：射線打形狀（跟畫出來的前後一致） ----------
    const TA = new THREE.Vector3(), TB = new THREE.Vector3(), TC = new THREE.Vector3();
    const E1 = new THREE.Vector3(), E2 = new THREE.Vector3(), PV = new THREE.Vector3(), TV = new THREE.Vector3(), QV = new THREE.Vector3();
    const triHit = { t: Infinity, u: 0, v: 0 };
    /** 射線打三角形（兩面都算）；打到回 true，t、u、v 寫進 triHit。 */
    function rayTri(o, d, a, b, c) {
        E1.subVectors(b, a); E2.subVectors(c, a);
        PV.crossVectors(d, E2);
        const det = E1.dot(PV);
        if (Math.abs(det) < 1e-12) return false;
        const inv = 1 / det;
        TV.subVectors(o, a);
        const u = TV.dot(PV) * inv;
        if (u < 0 || u > 1) return false;
        QV.crossVectors(TV, E1);
        const v = d.dot(QV) * inv;
        if (v < 0 || u + v > 1) return false;
        const t = E2.dot(QV) * inv;
        if (!(t > 0)) return false;
        triHit.t = t; triHit.u = u; triHit.v = v;
        return true;
    }
    let bentBuf = new Float32Array(3 * 1024);
    /** 射線打一整組 mesh（看得到的、不透明的；頂點照 matrixWorld 再彎過）。dirs 是好幾條同一個起點 o 的射線方向，
     *  回每一條最近的 t（沒打到是 Infinity）。頂點每個 mesh 只彎一次。 */
    function rayMeshes(root, o, dirs) {
        root.updateWorldMatrix(true, true);
        const best = dirs.map(() => Infinity);
        root.traverseVisible(m => {
            if (!m.isMesh || m.isInstancedMesh || !m.material || Array.isArray(m.material) || m.material.depthWrite === false) return;
            const pos = m.geometry && m.geometry.attributes.position;
            if (!pos) return;
            if (bentBuf.length < pos.count * 3) bentBuf = new Float32Array(pos.count * 3);
            for (let i = 0; i < pos.count; i++) {
                V.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
                bendPoint(V.x, V.y, V.z, V);
                bentBuf[i * 3] = V.x; bentBuf[i * 3 + 1] = V.y; bentBuf[i * 3 + 2] = V.z;
            }
            const idx = m.geometry.index, n = idx ? idx.count : pos.count;
            for (let k = 0; k + 2 < n; k += 3) {
                const i0 = idx ? idx.getX(k) : k, i1 = idx ? idx.getX(k + 1) : k + 1, i2 = idx ? idx.getX(k + 2) : k + 2;
                TA.fromArray(bentBuf, i0 * 3); TB.fromArray(bentBuf, i1 * 3); TC.fromArray(bentBuf, i2 * 3);
                for (let j = 0; j < dirs.length; j++) if (rayTri(o, dirs[j], TA, TB, TC) && triHit.t < best[j]) best[j] = triHit.t;
            }
        });
        return best;
    }
    // 表情符號的不透明處（點擊用）：每個表情符號畫一次、記下 alpha
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = maskCanvas.height = CELL;
    const maskG = maskCanvas.getContext('2d', { willReadFrequently: true });
    const masks = new Map();
    function maskOf(icon) {
        let m = masks.get(icon);
        if (m) return m;
        if (masks.size > 160) masks.clear();
        paintEmoji(maskG, icon, 0, 0);
        const data = maskG.getImageData(0, 0, CELL, CELL).data;
        m = new Uint8Array(CELL * CELL);
        for (let i = 0; i < m.length; i++) m[i] = data[i * 4 + 3];
        masks.set(icon, m);
        return m;
    }
    /** 看板本地 (lx 0～1 左到右、ly 0～1 下到上) 那一點有沒有畫著東西（不放寬；放寬是在螢幕上多打幾條射線，見 pick）。 */
    function opaqueAt(icon, lx, ly) {
        const m = maskOf(icon), k = CELL - 2 * CELL_PAD;
        const px = Math.floor(CELL_PAD + lx * k), py = Math.floor(CELL - CELL_PAD - ly * k);
        return px >= 0 && py >= 0 && px < CELL && py < CELL && m[py * CELL + px] > 127;
    }
    const BL = new THREE.Vector3(), BR = new THREE.Vector3(), TR = new THREE.Vector3(), TL = new THREE.Vector3();
    /** 射線打擺設（盆栽那一階、訪客也是）的看板，而且打在表情符號畫著的地方；回每一條射線的 t（沒打到 Infinity）。 */
    function rayBoard(id, icon, o, dirs) {
        const out = dirs.map(() => Infinity);
        const m = itemMatrix(id, M4);
        if (!m) return out;
        const bent = (lx, ly, p) => { boardPoint(m, lx, ly, p); return bendPoint(p.x, p.y, p.z, p); };
        bent(-0.5, 0, BL); bent(0.5, 0, BR); bent(0.5, 1, TR); bent(-0.5, 1, TL);
        for (let j = 0; j < dirs.length; j++) {
            let lx, ly;
            if (rayTri(o, dirs[j], BL, BR, TR)) { lx = triHit.u + triHit.v; ly = triHit.v; }
            else if (rayTri(o, dirs[j], BL, TR, TL)) { lx = triHit.u; ly = triHit.u + triHit.v; }
            else continue;
            if (opaqueAt(icon, lx, ly)) out[j] = triHit.t;
        }
        return out;
    }
    /** 射線打到那一樣的「形狀」的距離，每一條一個（打不到 Infinity）。 */
    function shapeHits(id, o, dirs) {
        if (id === 'hero') return rayMeshes(hero.root, o, dirs);
        if (id === 'door') {        // 營地小屋 S3：門（屋裡時）打一個方塊就好（門框細，打形狀會很難點）；排在最後（+1000）：隊員站在門口時點隊員還是隊員
            const b = DOOR_BOX, x = doorAt.x, z = doorAt.z;
            return dirs.map(d => rayAabb(o, d, x - b.w / 2, 0, z - b.d / 2, x + b.w / 2, b.h, z + b.d / 2) + 1000);
        }
        if (fixed[id]) {
            const f = fixed[id];
            if (id === 'visitor') return rayBoard(RESERVED.visitor, f.icon || '🐢', o, dirs);
            const t = f.group ? rayMeshes(f.group, o, dirs) : dirs.map(() => Infinity);
            if (id === 'plant') { const b = rayBoard(RESERVED.plant, f.icon || '🌰', o, dirs); for (let j = 0; j < t.length; j++) t[j] = Math.min(t[j], b[j]); }
            if (fades[id] && fades[id].alpha < 0.9) for (let j = 0; j < t.length; j++) t[j] += 1000;      // 變半透明的：後面看得到的東西優先
            return t;
        }
        if (isNature(id)) return rayMeshes(nature.picks(id), o, dirs);        // N3：打牠那幾個沒畫出來的方塊
        if (isModel(id)) return rayMeshes(models.groupOf(id), o, dirs);       // S3b：立體的打模型本身
        return rayBoard(id, iconOf[id], o, dirs);
    }
    // 一個像素裡的四個取樣點（跟 4x 反鋸齒同一種排法）：畫面上那一個像素只要蓋到一點點就算「畫著」
    const SUBPIX = [[0, 0], [-0.125, -0.375], [0.375, -0.125], [-0.375, 0.125], [0.125, 0.375]];
    // 放寬：手指旁邊 1、2 像素各一圈 8 條（點在空白處時找「離手指最近、畫著的」那一個）
    const RINGS = [1, 2].map(r => { const out = []; for (let k = 0; k < 8; k++) out.push([Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r]); return out; });
    /** view 座標 (vx, vy) 旁邊幾個偏移的射線方向（起點都是鏡頭）。 */
    function dirsAt(vx, vy, offs) {
        return offs.map(p => {
            const nx = (vx + p[0]) / view.w * 2 - 1, ny = -((vy + p[1]) / view.h * 2 - 1);
            return new THREE.Vector3(nx, ny, 0.5).unproject(camera).sub(O).normalize();
        });
    }
    /** 一組射線裡，每一條打到的最前面那一個；回 { id: 幾條 }，再挑條數最多的（一樣多挑比較前面的）。中心那一條（第 0 條）打到的優先。 */
    function hitOwner(ids, o, dirs, centerFirst) {
        const front = dirs.map(() => ({ id: null, t: Infinity }));
        for (const id of ids) {
            const ts = shapeHits(id, o, dirs);
            for (let j = 0; j < ts.length; j++) if (ts[j] < front[j].t) front[j] = { id, t: ts[j] };
        }
        if (centerFirst && front[0].id !== null) return front[0].id;
        const count = {}, nearT = {};
        let best = null;
        for (const f of front) {
            if (f.id === null) continue;
            count[f.id] = (count[f.id] || 0) + 1;
            nearT[f.id] = Math.min(nearT[f.id] === undefined ? Infinity : nearT[f.id], f.t);
        }
        for (const id of Object.keys(count)) if (best === null || count[id] > count[best] || (count[id] === count[best] && nearT[id] < nearT[best])) best = id;
        return best;
    }

    // ---------- 每一幀 ----------
    let clock = 0, visitorClock = 0;
    function updateCamera(dt) {
        let at = null;              // 營地小屋 S3：進出的那一趟連看的點一起滑（tw.at），這一幀不另外跟人
        if (cam.tween) {
            const tw = cam.tween, T = tw.time || MODE_TIME;
            tw.t = Math.min(T, tw.t + dt);
            const k = ease(tw.t / T), end = tw.t >= T;
            for (const key of ['dist', 'pitch', 'fov', 'up']) { rig.tune[key] = rig.want[key] = end ? tw.to[key] : lerp(tw.from[key], tw.to[key], k); }
            rig.tune.radius = end ? tw.to.radius : lerp(tw.from.radius, tw.to.radius, k);
            if (tw.at) at = { x: end ? tw.at.x1 : lerp(tw.at.x0, tw.at.x1, k), z: end ? tw.at.z1 : lerp(tw.at.z0, tw.at.z1, k) };
            if (end) cam.tween = null;
        }
        if (at) {
            rig.target.x = at.x; rig.target.z = at.z;
            rig.follow(at.x, at.z, dt);
        } else if (cam.area === 'hut' && hutCenter) {
            rig.follow(hutCenter.x, hutCenter.z, dt);          // 在屋裡：固定看小屋中間（平常、佈置都一樣，不能拖）
        } else if (cam.mode === 'walk') {
            let gx, gz;
            if (cam.goal) { gx = cam.goal.x; gz = cam.goal.z; }
            else { const lead = cam.lead * hs.moving; gx = hs.x + Math.sin(hs.face) * lead; gz = hs.y + Math.cos(hs.face) * lead; }
            const t = clampTarget(gx, gz, map, CAM_MARGIN);
            rig.follow(t.x, t.z, dt);
        } else {
            rig.follow(rig.target.x, rig.target.z, dt);      // 佈置時不跟人：原地，只讓 tune 和 LOG 擺好
        }
    }
    function updateHero(dt) {
        hs.t += dt;
        const walking = hs.moved > 1e-5;
        hs.speed = walking && dt > 0 ? hs.moved / dt : 0;
        if (walking) hs.phase += hs.moved * STRIDE;
        hs.moving += ((walking ? 1 : 0) - hs.moving) * Math.min(1, dt * 12);
        if (!walking && hs.moving < 0.05) hs.phase += (Math.round(hs.phase / Math.PI) * Math.PI - hs.phase) * Math.min(1, dt * 10);
        hs.moved = 0;
        const faceWas = hs.face;
        hs.face = wrapAngle(turnTo(hs.face, hs.angle, Math.min(1, dt * TURN_EASE)));
        hero.root.position.set(hs.x, 0, hs.y);
        hero.root.rotation.y = hs.face;
        // turn＝這一幀轉身多快（弧度／秒），hero3d 拿去讓身體往內側傾、頭稍慢（S1c）
        hero.update(dt, { moving: hs.moving, phase: hs.phase, turn: dt > 0 ? wrapAngle(hs.face - faceWas) / dt : 0 });
    }
    function updateFixed(dt) {
        places.update(clock);
        bottleArt.rotation.z = Math.sin(clock * 1.6) * 0.12;
        if (fixed.visitor && fixed.visitor.active) {
            visitorClock += dt;
            if (visitorClock > VISITOR_HOP) { visitorClock = 0; deco.bounce(RESERVED.visitor); }
        }
        for (const id of FIXED_IDS) {
            const f = fixed[id];
            if (!f || !f.group || (f.bounce < 0 && f.shake < 0)) continue;
            let s = 1, rz = 0;
            if (f.bounce >= 0) { f.bounce += dt; const p = f.bounce / BOUNCE_TIME; if (p >= 1) f.bounce = -1; else s = 1 + Math.sin(p * Math.PI) * 0.12; }
            if (f.shake >= 0) { f.shake += dt; const p = f.shake / 0.42; if (p >= 1) f.shake = -1; else rz = Math.sin(p * 26) * 0.08 * (1 - p); }
            f.group.scale.set(s, s, s);
            f.group.rotation.z = rz;
        }
    }
    // 固定物的遮擋：射線方向、隊員中心沿每一條的距離（重複用，不每次 new）
    const FIX_N = FIX_COLS * FIX_ROWS;
    const fixDirs = [], fixHeroT = new Float64Array(FIX_N), HC = new THREE.Vector3();
    for (let i = 0; i < FIX_N; i++) fixDirs.push(new THREE.Vector3());
    const fixState = { clock: FIX_EVERY, sig: [], tmp: [], runs: 0, frames: 0, totalMs: 0, maxMs: 0 };
    /** 會影響遮擋的那些數字（隊員、鏡頭、滾筒、每一樣的開關和彈一下）；跟上一次算的時候一樣就回 false。 */
    function fixChanged() {
        const s = fixState.tmp, pm = camera.projectionMatrix.elements, e = camera.matrixWorld.elements;
        let n = 0;
        s[n++] = hs.x; s[n++] = hs.y; s[n++] = hero.height || 0; s[n++] = LOG.z.value; s[n++] = LOG.r.value;
        s[n++] = view.w; s[n++] = view.h; s[n++] = pm[0]; s[n++] = pm[5];
        for (let i = 0; i < 16; i++) s[n++] = e[i];
        for (const id of FADES) {
            const fx = fixed[id], g = fx && fx.group;
            if (g) { s[n++] = fx.active ? 1 : 0; s[n++] = g.visible ? 1 : 0; s[n++] = g.scale.x; s[n++] = g.rotation.z; }
        }
        s.length = n;
        const old = fixState.sig;
        let same = old.length === n;
        for (let i = 0; same && i < n; i++) if (Math.abs(old[i] - s[i]) > 1e-6) same = false;
        if (same) return false;
        fixState.tmp = old; fixState.sig = s;
        return true;
    }
    // ---- 細零件（旗桿、旗子）擋不擋到頭 ----
    // 頭的輪廓：hero3d 裡叫 'head' 的那一節底下每一個看得到的 mesh（臉和頭髮、辮子、帽子）的外接球，投影成螢幕上的圓
    // （外接球比畫出來的形狀大一點，所以只要圓沒碰到，細零件就一定沒有蓋到頭；辮子是自己的小球，不會把整個頭撐寬）
    let headNode = null;
    const headCircles = [];                 // [{ x, y, r }]（重複用）
    const head = { n: 0, dist: 0, ppu: 0, lx: 0, ly: 0, x: 0, y: 0, z: 0 };
    const CR = new THREE.Vector3(), HP = new THREE.Vector3();
    /** 彎過的座標 v（會被改掉）投影到 3D 畫布座標，寫進 out；在鏡頭後面回 false。 */
    function projBent(v, out) {
        v.project(camera);
        if (v.z > 1 || v.z < -1) return false;
        out.x = (v.x + 1) / 2 * view.w; out.y = (1 - v.y) / 2 * view.h;
        return true;
    }
    const PJ = { x: 0, y: 0 }, PJ2 = { x: 0, y: 0 };
    function findHead() {
        if (!headNode || !headNode.parent) headNode = hero.root.getObjectByName('head') || null;
        return headNode;
    }
    /** 只更新看得到的那幾節的矩陣（藏起來的辮子、別的表情的眼睛嘴巴不用算）。 */
    function refreshVisible(o) {
        if (o.matrixAutoUpdate) o.updateMatrix();
        o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
        const ch = o.children;
        for (let i = 0; i < ch.length; i++) if (ch[i].visible) refreshVisible(ch[i]);
    }
    let lookVer = 0;                        // world.hero.setLook 叫過幾次（換造型＝頭的零件會變，要重量）
    /** 算頭的輪廓（headCircles）、頭的中心離鏡頭多遠、頭那裡一格幾像素（ppu）、走路時往前拉的那一段（lx, ly 像素）。 */
    function measureHead() {
        head.n = 0;
        if (!findHead()) return false;
        headNode.parent.updateWorldMatrix(true, false);
        refreshVisible(headNode);
        const e = camera.matrixWorld.elements;
        CR.set(e[0], e[1], e[2]).normalize();                   // 鏡頭的右邊（彎過的空間）
        let big = -1, bigR = 0;
        headNode.traverseVisible(o => {
            if (!o.isMesh || !o.geometry) return;
            const g = o.geometry;
            if (!g.boundingSphere) g.computeBoundingSphere();
            const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
            P3.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
            bendPoint(P3.x, P3.y, P3.z, HP);
            V.copy(HP);
            if (!projBent(V, PJ)) return;
            V.copy(HP).addScaledVector(CR, r);
            if (!projBent(V, PJ2)) return;
            const ddx = PJ2.x - PJ.x, ddy = PJ2.y - PJ.y, rpx = Math.sqrt(ddx * ddx + ddy * ddy);
            let c = headCircles[head.n];
            if (!c) c = headCircles[head.n] = { x: 0, y: 0, r: 0 };
            // 球不在畫面正中間時投影出來是比較長的橢圓：半徑多算 8%
            c.x = PJ.x; c.y = PJ.y; c.r = rpx * 1.08;
            if (r > bigR) { bigR = r; big = head.n; head.ppu = rpx / r; head.x = P3.x; head.y = P3.y; head.z = P3.z; }
            head.n++;
        });
        if (big < 0) return false;
        head.dist = camDist(head.x, head.y, head.z);
        head.lx = 0; head.ly = 0;
        if (hs.speed > 1e-3) {                                  // 走路：頭的中心往走的方向拉 THIN_LEAD 秒的路
            const L = hs.speed * THIN_LEAD;
            bendPoint(head.x + Math.sin(hs.angle) * L, head.y, head.z + Math.cos(hs.angle) * L, V);
            if (projBent(V, PJ2)) { const c = headCircles[big]; head.lx = PJ2.x - c.x; head.ly = PJ2.y - c.y; }
        }
        return true;
    }
    const HULL_IN = [], HULL_OUT = [];
    /** 細零件有沒有碰到頭：near＝頭的輪廓（走路時拉成膠囊）外面 THIN_ON 格以內碰到、而且比頭的中心近；
     *  far＝THIN_OFF 格以內（放回去用；不看前後——頭和細零件離鏡頭差不多遠的時候前後會一下一下換，淡了就等它真的離開再放回去）。 */
    function measureThin(t) {
        t.near = false; t.far = false; t.gap = Infinity; t.behind = 0;
        const onPx = THIN_ON * head.ppu + THIN_PAD, offPx = THIN_OFF * head.ppu + THIN_PAD;
        const skipPx = Math.max(THIN_OFF, THIN_SWING + THIN_ON + THIN_VMAX * FIX_EVERY) * head.ppu + THIN_PAD;
        for (let k = 0; k < t.meshes.length; k++) {
            const m = t.meshes[k];
            if (!m.visible) continue;
            const cs = t.corners[k];
            const nc = cs.length;
            let ok = true, sx = 0, sy = 0, sz = 0;
            HULL_IN.length = nc;
            for (let i = 0; i < nc; i++) {
                P3.copy(cs[i]).applyMatrix4(m.matrixWorld);
                sx += P3.x; sy += P3.y; sz += P3.z;
                bendPoint(P3.x, P3.y, P3.z, V);
                if (!HULL_IN[i]) HULL_IN[i] = { x: 0, y: 0 };
                if (!projBent(V, HULL_IN[i])) { ok = false; break; }
            }
            if (!ok) continue;
            const front = camDist(sx / nc, sy / nc, sz / nc) <= head.dist - THIN_DEPTH;       // 比頭的中心近才算在前面
            if (!front) t.behind++;
            const hull = convexHull(HULL_IN, HULL_OUT);
            let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
            for (let i = 0; i < hull.length; i++) { const p = hull[i]; if (p.x < bx0) bx0 = p.x; if (p.x > bx1) bx1 = p.x; if (p.y < by0) by0 = p.y; if (p.y > by1) by1 = p.y; }
            for (let i = 0; i < head.n; i++) {
                const c = headCircles[i], reach = c.r + skipPx;
                // 先用框粗看：膠囊（頭的圓拉長）再往外 skipPx 都碰不到細零件的框，就不用細算（離得比「放回去」和「下次再量」要的距離都遠）
                if (Math.min(c.x, c.x + head.lx) - reach > bx1 || Math.max(c.x, c.x + head.lx) + reach < bx0 ||
                    Math.min(c.y, c.y + head.ly) - reach > by1 || Math.max(c.y, c.y + head.ly) + reach < by0) continue;
                const gap = capsuleToPoly(c.x, c.y, c.x + head.lx, c.y + head.ly, hull) - c.r;
                if (gap / head.ppu < t.gap) t.gap = gap / head.ppu;
                if (gap <= onPx && front) t.near = true;
                if (gap <= offPx) t.far = true;
            }
            if (t.near) return;
        }
    }
    // 細零件每幀要不要重量：隊員（位置、方向、速度、造型、頭的位置）、鏡頭、帳篷有動才量
    const thinState = { sig: [], tmp: [], runs: 0, hx: NaN, hy: NaN, hz: NaN, wait: 0 };
    function thinChanged() {
        const s = thinState.tmp, pm = camera.projectionMatrix.elements, e = camera.matrixWorld.elements;
        let n = 0;
        s[n++] = hs.x; s[n++] = hs.y; s[n++] = hs.angle; s[n++] = hs.speed; s[n++] = LOG.z.value; s[n++] = LOG.r.value;
        s[n++] = view.w; s[n++] = view.h; s[n++] = pm[0]; s[n++] = pm[5]; s[n++] = lookVer;
        for (let i = 0; i < 16; i++) s[n++] = e[i];
        for (const id of FADES) {
            const fx = fixed[id], g = fx && fx.group;
            if (g && fades[id] && fades[id].thin) { s[n++] = fx.active ? 1 : 0; s[n++] = g.visible ? 1 : 0; s[n++] = g.scale.x; s[n++] = g.rotation.z; }
        }
        s.length = n;
        // 頭的位置動了（跳起來）：超過 THIN_MOVE 才算（呼吸的小晃動不算）；用上一幀畫的時候算好的矩陣就夠了（晚一幀發現沒關係）
        const hm = headNode.matrixWorld.elements;
        const moved = !(Math.abs(hm[12] - thinState.hx) <= THIN_MOVE && Math.abs(hm[13] - thinState.hy) <= THIN_MOVE && Math.abs(hm[14] - thinState.hz) <= THIN_MOVE);
        const old = thinState.sig;
        let same = !moved && old.length === n;
        for (let i = 0; same && i < n; i++) if (Math.abs(old[i] - s[i]) > 1e-6) same = false;
        if (same) return false;
        thinState.tmp = old; thinState.sig = s;
        thinState.hx = hm[12]; thinState.hy = hm[13]; thinState.hz = hm[14];
        return true;
    }
    /** 隊員在不在那樣東西附近（它後面 8 格以內、旁邊 3 格以內）：再遠細零件不可能畫在頭上，不用量。 */
    function thinClose(f, fx) {
        const bd = f.bound;
        return fx.active && fx.group && fx.group.visible && hs.y <= bd.max.z + 0.3 && hs.y >= bd.min.z - 8 && hs.x >= bd.min.x - 3 && hs.x <= bd.max.x + 3;
    }
    /** 每幀：隊員在帳篷附近而且有東西動了，才重量細零件碰不碰到頭。 */
    function updateThin(dt) {
        thinState.wait -= dt;
        let any = false;
        for (const id of Object.keys(fades)) {
            const f = fades[id], t = f.thin;
            if (!t) continue;
            if (!thinClose(f, fixed[id])) { t.near = false; t.far = false; continue; }
            any = true;
        }
        if (!any) { thinState.sig.length = 0; thinState.wait = 0; return; }
        if (thinState.wait > 0 || !findHead() || !thinChanged()) return;
        thinState.runs++;
        const ok = measureHead();
        let gap = Infinity, hidden = false;
        for (const id of Object.keys(fades)) {
            const f = fades[id], fx = fixed[id], t = f.thin;
            if (!t || !thinClose(f, fx)) continue;
            if (!ok) { t.near = false; t.far = false; continue; }
            for (const m of t.meshes) m.updateWorldMatrix(true, false);     // 彈一下、晃一下會動到它
            measureThin(t);
            if (t.gap < gap) gap = t.gap;
            if (t.hide) hidden = true;
        }
        // 已經淡了：只是在等它離開好放回去，晚一點知道沒關係，隔 FIX_EVERY 秒量一次就好
        thinState.wait = !ok ? 0 : hidden ? FIX_EVERY : clamp((gap - THIN_SWING - THIN_ON) / THIN_VMAX, 0, FIX_EVERY);
    }
    /** 每一樣固定物在螢幕上蓋住隊員的框多少（隊員框裡 FIX_COLS×FIX_ROWS 條射線，打到它的形狀、而且比隊員的中心近的有幾成）。
     *  細零件不在這裡：它們每幀自己量（updateThin）。 */
    function measureFixed() {
        const hb = heroBox();
        let ready = false;
        for (const id of Object.keys(fades)) {
            const f = fades[id], fx = fixed[id];
            f.cover = 0;
            if (!hb || !fx.active || !fx.group || !fx.group.visible) continue;
            const bd = f.bound;
            if (bd.max.z < hs.y - 0.3) continue;                       // 整樣都在隊員後面
            if (id === 'hut' && hs.y >= hutFront) continue;            // 站在小屋前牆外面：只有屋簷、門檻蓋到一點點，不要整棟變透明
            const pts = [];
            for (const x of [bd.min.x, bd.max.x]) for (const y of [bd.min.y, bd.max.y]) for (const z of [bd.min.z, bd.max.z]) pts.push([x, y, z]);
            const sb = boxFromPoints(pts, 0);
            if (!sb || sb.x1 + 4 < hb.x0 || sb.x0 - 4 > hb.x1 || sb.y1 + 4 < hb.y0 || sb.y0 - 4 > hb.y1) continue;
            if (!ready) {
                ready = true;
                O.setFromMatrixPosition(camera.matrixWorld);
                bendPoint(hs.x, (hero.height || 1.25) / 2, hs.y, HC).sub(O);
                for (let j = 0; j < FIX_ROWS; j++) for (let i = 0; i < FIX_COLS; i++) {
                    const n = j * FIX_COLS + i;
                    const vx = hb.x0 + (hb.x1 - hb.x0) * (i + 0.5) / FIX_COLS, vy = hb.y0 + (hb.y1 - hb.y0) * (j + 0.5) / FIX_ROWS;
                    fixDirs[n].set(vx / view.w * 2 - 1, -(vy / view.h * 2 - 1), 0.5).unproject(camera).sub(O).normalize();
                    fixHeroT[n] = HC.dot(fixDirs[n]);
                }
            }
            const ts = rayMeshes(fx.group, O, fixDirs);
            let n = 0;
            for (let j = 0; j < FIX_N; j++) if (ts[j] < fixHeroT[j] - FIX_DEPTH) n++;
            f.cover = n / FIX_N;
        }
    }
    function updateFades(dt) {
        const t0 = performance.now();
        fixState.clock += dt;
        if (fixState.clock >= FIX_EVERY && fixChanged()) {
            fixState.clock = 0;
            measureFixed();
            fixState.runs++;
        }
        updateThin(dt);
        const k = 1 - Math.exp(-dt * FADE_EASE), ks = 1 - Math.exp(-dt / FIX_SMOOTH);
        for (const id of Object.keys(fades)) {
            const f = fades[id], fx = fixed[id];
            f.since += dt;
            if (!fx.active || (id === 'hut' && cam.area === 'hut')) { f.cover = 0; f.level = 0; f.hide = false; }      // 營地小屋 S3：在屋裡時小屋不因為擋到隊員淡掉
            else {
                f.level += (f.cover - f.level) * ks;
                const next = f.hide ? f.level >= FIX_OFF : f.level > FIX_ON;
                if (next !== f.hide && f.since >= FIX_HOLD) { f.hide = next; f.since = 0; }
            }
            f.want = f.hide ? FADE_TO : 1;
            if (Math.abs(f.alpha - f.want) > 1e-3) setAlpha(f, lerp(f.alpha, f.want, k));
            else if (f.alpha !== f.want) setAlpha(f, f.want);
            const t = f.thin;
            if (!t) continue;
            t.since += dt;
            t.clear = t.far ? 0 : t.clear + dt;
            if (!fx.active) { t.near = false; t.far = false; t.hide = false; }
            else if (!t.hide) { if (t.near) { t.hide = true; t.since = 0; } }              // 要變淡：碰到就變，不等
            else if (t.clear >= THIN_CLEAR && t.since >= FIX_HOLD) { t.hide = false; t.since = 0; }      // 放回去：離開夠遠夠久、而且離上次換至少 FIX_HOLD 秒
            t.want = t.hide ? THIN_TO : 1;
            const kt = t.want < t.alpha ? 1 - Math.exp(-dt * THIN_DOWN) : k;
            if (Math.abs(t.alpha - t.want) > 1e-3) setThinAlpha(f, lerp(t.alpha, t.want, kt));
            else if (t.alpha !== t.want) setThinAlpha(f, t.want);
        }
        const ms = performance.now() - t0;
        fixState.frames++; fixState.totalMs += ms; if (ms > fixState.maxMs) fixState.maxMs = ms;
    }
    // 一棵樹在螢幕上的樣子：樹冠當成一個橢圓（中心、橫的半徑、直的半徑），樹幹一個長方形；照 props3d 畫的大小估（動植物那兩棵自己帶 cy、rv、tw）
    function treeShape(t) {
        const k = t.k, cy = t.cy || (t.pine ? 1.36 * k : 1.3 * k), rh = t.r, rv = t.rv || (t.pine ? 0.9 * k : 0.82 * k);
        const c = toView(t.x, cy, t.z), sx = toView(t.x + rh, cy, t.z), sy = toView(t.x, cy + rv, t.z);
        const base = toView(t.x, 0, t.z), tw = toView(t.x + (t.tw || 0.15 * k), 0, t.z);
        if (!c || !sx || !sy || !base || !tw) return null;
        return { cx: c.x, cy: c.y, rx: Math.abs(sx.x - c.x), ry: Math.abs(c.y - sy.y), tx0: base.x - Math.abs(tw.x - base.x), tx1: base.x + Math.abs(tw.x - base.x), ty0: c.y, ty1: base.y,
            near: camDist(t.x, cy, t.z) - Math.max(rh, rv) };
    }
    /** 那棵樹在螢幕上蓋住隊員框的比例（隊員框裡 8×10 個點，落在樹冠橢圓或樹幹裡的有幾成）；樹畫在隊員後面的回 0。 */
    function treeCover(t, hb, heroNear) {
        const sh = treeShape(t);
        if (!sh || sh.near > heroNear + TREE_DEPTH) return 0;
        // 樹冠＋樹幹合起來的框跟隊員的框沒有重疊就不用細算
        const x0 = Math.min(sh.cx - sh.rx, sh.tx0), x1 = Math.max(sh.cx + sh.rx, sh.tx1), y0 = sh.cy - sh.ry, y1 = Math.max(sh.cy + sh.ry, sh.ty1);
        if (x1 < hb.x0 || x0 > hb.x1 || y1 < hb.y0 || y0 > hb.y1) return 0;
        let n = 0;
        for (let j = 0; j < 10; j++) for (let i = 0; i < 8; i++) {
            const x = hb.x0 + (hb.x1 - hb.x0) * (i + 0.5) / 8, y = hb.y0 + (hb.y1 - hb.y0) * (j + 0.5) / 10;
            const ex = (x - sh.cx) / (sh.rx || 1), ey = (y - sh.cy) / (sh.ry || 1);
            if (ex * ex + ey * ey <= 1 || (x >= sh.tx0 && x <= sh.tx1 && y >= sh.ty0 && y <= sh.ty1)) n++;
        }
        return n / 80;
    }
    function slotTake(slot, i) {
        slot.tree = i; slot.alpha = 1;
        slot.mesh.geometry = treeGeo(i);
        slot.mesh.material.opacity = 1;
        slot.grp.visible = true;
        props.hideTree(i, true);
    }
    function slotFree(slot) {
        if (slot.tree >= 0) props.hideTree(slot.tree, false);
        slot.tree = -1; slot.alpha = 1; slot.want = 1;
        slot.grp.visible = false;
    }
    /** 隊員旁邊這一棵要不要量（太遠的不用投影）。 */
    const treeNear = t => !(t.z - hs.y > TREE_NEAR || hs.y - t.z > t.r + 0.6 || Math.abs(t.x - hs.x) > t.r + 1.5);
    function updateBigs(dt) {
        const k = 1 - Math.exp(-dt * FADE_EASE);
        for (const b of bigs) {
            let cover = 0;
            if (treeNear(b.t)) { const hb = heroBox(); if (hb) cover = treeCover(b.t, hb, camDist(hs.x, (hero.height || 1.25) / 2, hs.y)); }
            b.want = cover > (b.want < 1 ? TREE_KEEP : TREE_MIN) ? FADE_TO : 1;
            if (b.alpha === b.want) continue;
            b.alpha = Math.abs(b.alpha - b.want) > 1e-3 ? lerp(b.alpha, b.want, k) : b.want;
            if (b.want === 1 && b.alpha > 0.995) b.alpha = 1;
            nature.fade(b.t.id, b.alpha);
        }
    }
    function updateTrees(dt) {
        if (nature) updateBigs(dt);
        if (!treeList.length || !props.treeParts) return;
        // 挑「畫面上蓋住隊員最多」的那幾棵：樹冠的橢圓跟隊員的框重疊多少，而且樹冠最前面不比隊員後面（彎過之後離鏡頭的距離）
        const hb = heroBox();
        const want = [];
        if (hb) {
            const hh = hero.height || 1.25, heroNear = camDist(hs.x, hh / 2, hs.y);
            for (let i = 0; i < treeList.length; i++) {
                const t = treeList[i];
                if (!treeNear(t)) continue;
                const cover = treeCover(t, hb, heroNear);
                const keepIt = treeSlots.some(s => s.tree === i && s.want < 1);
                if (cover > TREE_MIN || (keepIt && cover > TREE_KEEP)) want.push({ i, d: cover });
            }
            want.sort((a, b) => b.d - a.d);
            if (want.length > TREE_SLOTS) want.length = TREE_SLOTS;
        }
        const wanted = {};
        for (const w of want) wanted[w.i] = true;
        for (const s of treeSlots) s.want = (s.tree >= 0 && wanted[s.tree]) ? FADE_TO : 1;
        for (const w of want) {
            if (treeSlots.some(s => s.tree === w.i)) continue;
            const free = treeSlots.find(s => s.tree < 0);
            if (!free) break;
            slotTake(free, w.i);
            free.want = FADE_TO;
        }
        const k = 1 - Math.exp(-dt * FADE_EASE);
        for (const s of treeSlots) {
            if (s.tree < 0) continue;
            s.alpha = Math.abs(s.alpha - s.want) > 1e-3 ? lerp(s.alpha, s.want, k) : s.want;
            if (s.want === 1 && s.alpha > 0.995) { slotFree(s); continue; }
            s.mesh.material.opacity = s.alpha;
        }
    }
    // 頂在頭上的那一件（k > 0.01）就算已經放手、lift 落到底了也當成浮著：不然放手時會從頭上啪一下跳回格子
    const floating = id => { const b = items.box(id); return !!b && (b.lift > DRAG_SHOW || (id === carry.held && carry.k > 0.01)); };
    /** S2：k 追 want（隊員離那一件夠近＝1）；放手之後 k 歸零才把 held 清掉。 */
    function updateCarry(dt) {
        if (carry.held === null) return;
        if (!items.has(carry.held)) { carry.id = null; hero.setCarry(false); carryClear(); return; }
        if (carry.id !== null) {
            const b = items.box(carry.id), d = Math.hypot(hs.x - b.x, hs.y - b.z);
            carry.want = CARRY_GRAB > 0 && (d < CARRY_GRAB || (carry.want === 1 && d < CARRY_LET)) ? 1 : 0;
            // 手跟著 want（遲滯已經在上面的門檻裡）：頂得到才舉，擺設掉回手指那裡就放下，追上了再舉
            if ((carry.want === 1) !== carry.hands) { carry.hands = carry.want === 1; hero.setCarry(carry.hands); }
            const dk = carry.want - carry.k, mx = CARRY_RATE * dt;
            carry.k = Math.abs(dk) <= mx ? carry.want : carry.k + (dk > 0 ? mx : -mx);
        } else {
            carry.k = Math.max(0, carry.k - CARRY_DROP * dt);
            if (carry.k <= 0.01) carryClear();
        }
    }
    /** 頂在頭上那一件這一幀的矩陣：自己的矩陣（手指那一格、浮著、含動作）拆開，位置往隊員頭頂混 k、縮一點，旋轉照抄；寫進 CM 回 CM。 */
    function carryMatrix(m) {
        const k = carry.k;
        m.decompose(CP, CQ, CS);
        const hy = hero.headTop() + hero.debug.st.bodyY + CARRY_ABOVE;
        CP.x += (hs.x - CP.x) * k; CP.y += (hy - CP.y) * k; CP.z += (hs.y - CP.z) * k;
        if (carry.want === 0) CP.y += CARRY_ARC * Math.sin(Math.PI * (1 - k));
        CS.multiplyScalar(1 + (CARRY_SCALE - 1) * k);
        return CM.compose(CP, CQ, CS);
    }
    function updateDrag(dt) {
        updateCarry(dt || 0);
        // 浮起來的（還浮著的、正在放下但還沒落到底的）另外畫一份在最上面，原本那一份藏起來；落到底之後放回去。
        // 已經在畫的那幾件先留著（不會因為又有新的浮起來就換掉），空出來的格子給頂在頭上的、再來是最近 liftItem 的
        // 立體的（S3b）不佔這兩格：模型自己畫在最上面（updateModels）
        const slotable = id => floating(id) && !isModel(id);
        const want = [];
        for (const s of dragSlots) if (s.id !== null && slotable(s.id)) want.push(s.id);
        if (carry.held !== null && want.length < DRAG_SLOTS && want.indexOf(carry.held) < 0 && slotable(carry.held)) want.push(carry.held);
        const list = Array.from(lifted);
        for (let i = list.length - 1; i >= 0 && want.length < DRAG_SLOTS; i--) if (want.indexOf(list[i]) < 0 && slotable(list[i])) want.push(list[i]);
        for (const s of dragSlots) if (s.id !== null && want.indexOf(s.id) < 0) dragFree(s);
        for (const id of want) {
            let slot = null;
            for (const s of dragSlots) if (s.id === id) slot = s;
            if (!slot) for (const s of dragSlots) if (!slot && s.id === null) slot = s;
            if (!slot) continue;
            let m = itemMatrix(id, M4);
            if (!m) { dragFree(slot); continue; }
            if (id === carry.held && carry.k > 0) { m = carryMatrix(m); items.haloAt(id, m); }      // 頂在頭上：光暈也跟過去
            const icon = iconOf[id] || '❔';
            if (slot.id !== id || slot.icon !== icon) {
                if (slot.icon !== icon) { paintEmoji(slot.canvas.getContext('2d'), icon, 0, 0); slot.tex.needsUpdate = true; slot.icon = icon; }
                slot.id = id;
                items.setVisible(id, false);
            }
            slot.mesh.matrix.copy(m);
            slot.mesh.matrixWorldNeedsUpdate = true;
            slot.mesh.visible = true;
            const st = items.stateOf(id), dim = !!st && st.light === false;       // 暗著的燈拖起來也是暗的（S3a）
            slot.mesh.material.color.setRGB(dim ? LIGHT_DIM[0] : 1, dim ? LIGHT_DIM[1] : 1, dim ? LIGHT_DIM[2] : 1);
        }
    }
    // S3b：立體擺設每一幀照 items3d 算好的姿勢擺；浮著的畫在最上面，頂在頭上的照 carryMatrix 同一種混法搬到隊員頭頂
    const carryOver = { x: 0, y: 0, z: 0, s: 1 };
    function updateModels() {
        if (!models) return;
        for (const id of models.ids) {
            const p = items.poseOf(id);
            if (!p) continue;
            p.top = floating(id);
            let over = null;
            if (id === carry.held && carry.k > 0) {
                const k = carry.k, hy = hero.headTop() + hero.debug.st.bodyY + CARRY_ABOVE;
                carryOver.x = p.x + (hs.x - p.x) * k; carryOver.y = p.y + (hy - p.y) * k; carryOver.z = p.z + (hs.y - p.z) * k;
                if (carry.want === 0) carryOver.y += CARRY_ARC * Math.sin(Math.PI * (1 - k));
                carryOver.s = 1 + (CARRY_SCALE - 1) * k;
                over = carryOver;
                const m = itemMatrix(id, M4);
                if (m) items.haloAt(id, carryMatrix(m));                // 光暈也跟到頭上（跟看板那一份一樣）
            }
            models.pose(id, p, over);
        }
    }
    /** 某一件拿掉、換圖的時候：佔著的那一格收起來。 */
    function dragDrop(id) { for (const s of dragSlots) if (s.id === id) dragFree(s); }
    const steps = [
        ['camera', dt => { updateCamera(dt); camera.updateMatrixWorld(true); }],
        ['sky', updateSky],
        ['hero', updateHero],
        ['items', dt => { items.update(dt, clock); deco.update(dt, clock); }],
        ['marks', () => marks.update(clock)],
        ['ambient', dt => {
            if (!ambient) return;
            ambCtx.hero.x = hs.x; ambCtx.hero.y = hs.y; ambCtx.cam.x = rig.target.x; ambCtx.cam.y = rig.target.z;
            ambient.setPerches(flowers ? flowers.perches(true) : null);         // S9：開了的花頂（現在搖到、彈到哪），拔掉、長大馬上就知道
            ambient.update(dt, clock, ambCtx);
        }],
        ['fixed', updateFixed],
        ['hut', dt => { stepHut(dt); if (hut) hut.update(dt); }],
        ['flowers', dt => { if (flowers) flowers.update(dt); }],
        ['nature', dt => { if (nature) nature.update(dt, skyMove); }],
        ['fades', updateFades],
        ['trees', updateTrees],
        ['drag', updateDrag],
        ['models', updateModels]
    ];
    // 每幀量時間：最近 FRAME_KEEP 幀的環形陣列，開機就配好，每幀不配置物件；算平均和最大值在讀 frameInfo 的時候才做
    const FRAME_KEEP = 120;
    const stepNames = ['sync'].concat(steps.map(s => s[0]));
    const stepMs = stepNames.map(() => new Float64Array(FRAME_KEEP));
    const jsMs = new Float64Array(FRAME_KEEP);          // 一幀裡 sync＋所有 steps 的 JS 時間（不含畫圖）
    const drawMs = new Float64Array(FRAME_KEEP);        // renderer.render 自己
    let frameN = 0;                                     // 累計幀數；寫入位置是 frameN % FRAME_KEEP
    function frame(dt, o) {
        if (disposed) return;
        dt = clamp(+dt || 0, 0, 0.1);
        clock += dt;
        const at = frameN % FRAME_KEEP;
        const t0 = performance.now();
        let t = t0;
        try { prepCamera(); } catch (e) { fail(e, 'sync'); }
        let t2 = performance.now(); stepMs[0][at] = t2 - t; t = t2;
        for (let i = 0; i < steps.length; i++) {
            try { steps[i][1](dt); } catch (e) { fail(e, steps[i][0]); }
            t2 = performance.now(); stepMs[i + 1][at] = t2 - t; t = t2;
        }
        jsMs[at] = t - t0;
        drawMs[at] = 0;
        if (!o || o.render !== false) { stage.render(camera); drawMs[at] = stage.renderMs; }
        frameN++;
    }

    // ---------- 對外 ----------
    // '#' 開頭的 id 是保留給盆栽、訪客的：addItem 收到要報錯（報的是叫的那個函式的名字）；其他的安靜地什麼都不做／回 false
    const reservedId = id => typeof id === 'string' && id.charAt(0) === '#';
    const checkItemId = (id, where) => {
        if (reservedId(id)) { fail(new Error('擺設的 id 不能用 # 開頭：' + id), where || 'addItem'); return false; }
        return true;
    };
    const itemIds = new Set();      // 擺設的 id 另外記一份（items3d 沒有列舉的方法；保留的 '#' 開頭不算）
    const pending = new Set();      // 還沒落地的（落下中、等著落下）
    const world = {
        THREE, stage, scene, camera, rig,
        parts: { items, deco, props, places, marks, hero, bottle, ground },
        /** ?nohut／?noflower 有沒有帶（S0：只記、不做事） */
        flags,
        /** 營地小屋 S3：'yard'｜'hut'。畫面（campscreen3d）決定什麼時候進出，這裡只管鏡頭、屋頂、室內的擺設藏不藏、點得到誰。 */
        get area() { return cam.area; },
        /** 進屋：鏡頭 HUT_CAM_TIME 秒滑到 ROOM_CAM（佈置中是 ROOM_DECOR_CAM）看小屋中間、屋頂 HUT_LID_TIME 秒淡掉。{ snap: true }＝馬上到位。沒有小屋回 false。 */
        enterHut: o => enterHut(o),
        /** 出來：鏡頭滑回進屋前選的那組、看隊員；屋頂淡回來，合上的那一刻室內的擺設收起來。{ snap: true }＝馬上到位。 */
        exitHut: o => exitHut(o),
        /** 屋外暫時打開屋頂 sec 秒（擺設跨門搬進去時給她看一眼，2026-12-28）。在屋裡、沒有小屋回 false。 */
        peekHut: sec => peekHut(sec),
        /** 營地小屋（S2）：除錯、自動檢查用；?nohut 或建不起來時是 null。setOpen 現在只給除錯叫（進出小屋是 S3）。 */
        get hut() {
            if (disposed || !hut) return null;
            return {
                get open() { return hut.open; },
                get fade() { return hut.fade; },
                get bent() { return hut.bent; },
                get info() { return hut.info; },
                get style() { return hut.style; },
                /** S3：打開的目標（0／1）、進度（沒 ease 過的）、進出幾次、室內的擺設現在放出來了沒、室內有哪幾件 */
                get want() { return hutK.want; },
                get k() { return hutK.k; },
                get enters() { return hutK.enters; },
                get exits() { return hutK.exits; },
                get shown() { return hutK.shown; },
                get peek() { return hutK.peek; },
                get peeks() { return hutK.peeks; },
                get indoor() { return Array.from(indoor); },
                setOpen: k => hut.setOpen(k),
                setStyle: (wall, floor) => hut.setStyle(wall, floor),
                group: hut.group, shell: hut.shell, lid: hut.lid, interior: hut.interior
            };
        },
        /** 花的存檔換了（開營地、refresh、S8 種／拔之後）：照 garden.js 的 plantsOf 換掉畫面上的花。world 不讀存檔，畫面把 Save.garden() 交進來。 */
        setGarden(garden) {
            if (disposed) return;
            gardenPlants = plantsOf(garden);
            if (flowers) flowers.set(gardenPlants);
        },
        /** 花（S7）：除錯、自動檢查用；?noflower 或建不起來時是 null（花圃還在，看 world.beds）。bounce(slot) 給 S8、perches() 給 S9。 */
        get flowers() {
            if (disposed || !flowers) return null;
            return {
                get info() { return flowers.info; },
                get plants() { return flowers.plants; },
                get bounced() { return flowers.bounced; },
                get bent() { return flowers.bent; },
                perches: live => flowers.perches(live),
                bounce: slot => flowers.bounce(slot),
                setVisible: on => flowers.setVisible(on),
                set: plants => flowers.set(plants),
                indexOf: slot => flowers.indexOf(slot),
                group: flowers.group, meshes: flowers.meshes
            };
        },
        /** 花圃（S7）：{ group, mesh, picks, rects, triangles, bent }；建不起來時是 null。 */
        get beds() {
            if (disposed || !beds) return null;
            return { group: beds.group, mesh: beds.mesh, picks: beds.picks, rects: beds.rects, triangles: beds.triangles, get bent() { return beds.bent; }, plants: gardenPlants.length };
        },
        attach() { if (!disposed) { stage.attach(); prepCamera(); } },
        detach() { stage.detach(); },
        get active() { return stage.active; },
        /** 會動的小東西（ambient3d）；?noambient 或建不起來時是 null。 */
        get ambient() { return disposed ? null : ambient; },
        frame,
        /** 最近 120 幀（沒那麼多就有幾幀算幾幀）的 JS 時間：avgMs／maxMs 是不含畫圖的整幀，steps 是每一段的平均，renderMs 是畫圖的平均。headless 的畫圖（swiftshader）沒有參考價值。 */
        get frameInfo() {
            const n = Math.min(frameN, FRAME_KEEP);
            const mean = a => { let sum = 0; for (let i = 0; i < n; i++) sum += a[i]; return n ? sum / n : 0; };
            let max = 0; for (let i = 0; i < n; i++) if (jsMs[i] > max) max = jsMs[i];
            const out = {};
            for (let i = 0; i < stepNames.length; i++) out[stepNames[i]] = mean(stepMs[i]);
            return { frames: frameN, avgMs: mean(jsMs), maxMs: max, steps: out, renderMs: mean(drawMs) };
        },
        hero: {
            set(x, y, angle, moved) {
                if (Number.isFinite(x)) hs.x = x;
                if (Number.isFinite(y)) hs.y = y;
                if (Number.isFinite(angle)) hs.angle = wrapAngle(angle);
                if (moved > 0) hs.moved += moved;
            },
            place(x, y, angle) {
                hs.x = x; hs.y = y;
                if (Number.isFinite(angle)) hs.angle = hs.face = wrapAngle(angle);
                hs.moved = 0; hs.moving = 0; hs.speed = 0; thinState.wait = 0;
                hero.root.position.set(hs.x, 0, hs.y);
                hero.root.rotation.y = hs.face;
            },
            play(name, o) { return hero.play(name, o); },
            stop() { hero.stop(); },
            setLook(look, o) { lookVer++; thinState.wait = 0; return hero.setLook(look, o); },
            get x() { return hs.x; },
            get y() { return hs.y; },
            get angle() { return hs.angle; },
            get face() { return hs.face; },
            get moving() { return hs.moving; },
            get busy() { return hero.busy; },
            get height() { return hero.height; },
            inner: hero
        },
        addItem(id, icon, c, r, o) {
            if (!checkItemId(id, 'addItem')) return false;
            o = o || {};
            if (carry.held === id || carry.id === id) setCarry(null, true);      // 重加：頭上那一份也不算了
            dragDrop(id);                   // 同一個 id 重加：items3d 會換一件新的，藏著的那一份不算了
            const drop = o.drop === undefined ? -1 : o.drop, onLand = o.onLand;
            const land = drop >= 0 ? (x => { pending.delete(id); if (onLand) onLand(x); }) : onLand;
            if (models) models.remove(id);   // 同一個 id 重加：舊的模型不算了
            const ok = items.add(id, icon, c + 0.5, r + ITEM_Z, { size: o.size || ITEM_SIZE, drop, onLand: land, floor: o.hut ? HUT_FLOOR : 0 });
            if (ok && o.model && models) {
                // S3b：建模型；建不起來（丟錯）這一件退回看板、報一次（同一個錯只報一次）
                let made = false;
                try { made = models.add(id, o.model); } catch (e) { fail(e, 'models'); try { models.remove(id); } catch (e2) { /* 已經壞了 */ } made = false; }
                if (made) { items.setModel(id, true); models.pose(id, items.poseOf(id), null); }
            }
            if (ok) {
                itemIds.delete(id); itemIds.add(id);
                iconOf[id] = icon;
                if (drop >= 0) pending.add(id); else pending.delete(id);
                lifted.delete(id);
                // 營地小屋 S3：o.hut＝室內的擺設（小屋合上時收起來：看板、影子、光暈、模型都不畫、點不到）
                if (o.hut) { indoor.add(id); stashIndoor(id); } else indoor.delete(id);
            } else indoor.delete(id);
            return ok;
        },
        removeItem(id) {
            if (reservedId(id) || disposed) return;
            if (carry.held === id || carry.id === id) setCarry(null, true);
            dragDrop(id);
            if (models) models.remove(id);
            items.remove(id);
            itemIds.delete(id); pending.delete(id); lifted.delete(id); delete iconOf[id]; indoor.delete(id);
        },
        hasItem(id) { return !reservedId(id) && !disposed && items.has(id); },
        get itemIds() { return disposed ? [] : Array.from(itemIds); },
        placeItem(id, c, r) { if (!reservedId(id) && !disposed) items.move(id, c + 0.5, r + ITEM_Z); },
        liftItem(id, h) {
            if (reservedId(id) || disposed) return;
            items.lift(id, h || 0);
            if (h > 0 && items.has(id)) { lifted.delete(id); lifted.add(id); } else lifted.delete(id);
        },
        cancelDrag() {
            if (disposed) return;
            setCarry(null, true);
            lifted.forEach(id => items.lift(id, 0));
            lifted.clear();
            marks.decor({});
        },
        get dragging() { return disposed ? [] : Array.from(lifted); },
        /** S2 舉在頭上搬：id＝開始舉那一件（隊員兩手舉起；離它 CARRY_GRAB 格以內就頂到頭上，遠了它跟著手指那一格）；
         *  null＝放手（頭上那一件拋回自己的位置、手放下）。opts.snap＝馬上收好不演（離開畫面用）。 */
        carry(id, o) {
            if (disposed) return;
            setCarry(reservedId(id) || id === undefined ? null : id, !!(o && o.snap));
        },
        /** { id, k, want }：id＝正在舉的（放手後馬上 null）；k＝0 在手指那一格～1 在頭上；want＝現在要去哪（1 頭上）。held＝還畫在頭上的那一件（放手後 k 歸零才清）。 */
        get carryInfo() { return { id: carry.id, k: carry.k, want: carry.want, held: carry.held, hands: carry.hands }; },
        /** 除錯（自動檢查用）：頭上那一份最低點的 y（bottom）和隊員（含帽子）最高點的 y（head）；沒頂著、量不到回 null */
        get carryHeight() {
            if (disposed || carry.held === null || carry.k <= 0.01) return null;
            let bottom = null;
            if (models && isModel(carry.held)) {
                const gr = models.groupOf(carry.held);
                if (gr) { gr.updateWorldMatrix(true, true); bottom = new THREE.Box3().setFromObject(gr).min.y; }
            } else for (const sl of dragSlots) if (sl.id === carry.held) bottom = sl.mesh.matrix.elements[13];
            if (bottom === null) return null;
            hero.root.updateMatrixWorld(true);
            return { bottom, head: new THREE.Box3().setFromObject(hero.root).max.y };
        },
        bounce(id) {
            if (id === 'hero') { hero.play('nod'); return; }
            if (RESERVED[id]) { deco.bounce(RESERVED[id]); return; }
            if (fixed[id]) { fixed[id].bounce = 0; return; }
            items.bounce(id);
        },
        shake(id) {
            if (id === 'hero') { hero.play('sad'); return; }
            if (RESERVED[id]) { deco.shake(RESERVED[id]); return; }
            if (fixed[id]) { fixed[id].shake = 0; return; }
            items.shake(id);
        },
        wobble(on, exceptId) {
            items.wobble(on, exceptId);
        },
        // ---- 擺設互動（S3a，轉給 items3d；world 不出聲，聲音由畫面那一支照 itemacts.js 的 sfx 叫） ----
        /** 擺設那一件做一件事（kind 見 items3d 檔頭）；回有沒有開始。onEvent('land')：火箭落地。 */
        itemAct(id, kind, onEvent) { return !reservedId(id) && !disposed && items.act(id, kind, onEvent); },
        /** 平常自己動（null＝不動）。 */
        itemIdle(id, kind) { if (!reservedId(id) && !disposed) items.setIdle(id, kind); },
        /** 燈亮（true）／暗（false）。 */
        itemLight(id, on) { if (!reservedId(id) && !disposed) items.setLight(id, on); },
        /** { idle, act, light, flipped }；沒有這一件回 null。 */
        itemState(id) { return reservedId(id) || disposed ? null : items.stateOf(id); },
        /** 所有擺設 idle 的總開關（自動檢查要站著不動時關掉）。 */
        get idleOn() { return items.idleOn; },
        set idleOn(v) { items.idleOn = v; },
        setFixedActive(id, on) {
            const f = fixed[id];
            if (!f) return;
            if (id === 'visitor') { visitorShow(on); return; }
            f.active = !!on;
            if (id === 'plant') { if (deco.has(RESERVED.plant) !== !!on) { if (on) plantIcon(f.icon); else deco.remove(RESERVED.plant); } }
            if (f.group) f.group.visible = !!on;
        },
        setFixedIcon(id, icon) {
            const f = fixed[id];
            if (!f || !icon) return;
            if (id === 'plant') { if (f.active) plantIcon(icon); else f.icon = icon; return; }
            if (id === 'visitor') { f.icon = icon; if (deco.has(RESERVED.visitor)) deco.setIcon(RESERVED.visitor, icon); }
        },
        get fixed() {
            const out = {};
            for (const id of Object.keys(fixed)) out[id] = { active: fixed[id].active, x: fixed[id].x, z: fixed[id].z, foot: fixed[id].foot, icon: fixed[id].icon };
            return out;
        },
        sizeOf(id) {
            if (id === 'hero') return { w: HERO_W, h: hero.height || 1.25, d: 0.4 };
            if (fixed[id]) { const s = FIXED_BOX[id]; return { w: s.w, h: s.h, d: s.d }; }
            if (typeof id === 'string' && id.charAt(0) === '#') return null;
            const b = items.box(id);
            if (b && isModel(id)) return models.sizeOf(id, b.w);          // S3b：立體的照模型的外框
            return b ? { w: b.w, h: b.h, d: 0.2 } : null;
        },
        // ---- 鏡頭 ----
        follow(x, y, o) {
            o = o || {};
            if (o.lead !== undefined) cam.lead = +o.lead || 0;
            cam.goal = (x === null || x === undefined) ? null : { x, z: y };
            if (o.snap) {
                prepCamera();
                const gx = cam.goal ? cam.goal.x : hs.x, gz = cam.goal ? cam.goal.z : hs.y;
                if (cam.area === 'hut' && hutCenter) setTarget(hutCenter.x, hutCenter.z);       // 營地小屋 S3：在屋裡一律看小屋中間
                else setTarget(gx, gz);
            }
        },
        /** 近／中／遠（'near'|'mid'|'far'）。畫面一律叫這個（rig.setCam 也被換成這個）：使用者選的隨時記得住——
         *  平常模式：慢慢換過去（正在從佈置滑回來的話，改成滑到新選的那組）；佈置模式（含正在滑過去）：佈置的鏡頭不動，回平常時用新選的。 */
        setCam(name) {
            const c = CAMS[name];
            if (!c || disposed) return;
            const pick = r => ({ dist: c.dist, pitch: c.pitch, fov: c.fov, up: c.up, radius: r });
            if (cam.area === 'hut') { cam.yard = pick(cam.yard ? cam.yard.radius : WALK_CAM.radius); return; }      // 營地小屋 S3：屋裡的鏡頭不動，出來時用新選的
            if (cam.mode === 'decorate') { cam.back = pick(cam.back ? cam.back.radius : WALK_CAM.radius); return; }
            if (cam.tween && cam.tween.toWalk) {
                const from = { dist: rig.tune.dist, pitch: rig.tune.pitch, fov: rig.tune.fov, up: rig.tune.up, radius: rig.tune.radius };
                cam.tween = { t: 0, from, to: pick(cam.tween.to.radius), toWalk: true };
                return;
            }
            rawSetCam(name);
        },
        get camName() { return camName(); },
        setCameraMode(mode) {
            mode = mode === 'decorate' ? 'decorate' : 'walk';
            if (mode === cam.mode) return;
            const from = { dist: rig.tune.dist, pitch: rig.tune.pitch, fov: rig.tune.fov, up: rig.tune.up, radius: rig.tune.radius };
            let to;
            if (cam.area === 'hut') {
                // 營地小屋 S3：屋裡的兩組（S4 的室內佈置才會叫到 decorate）；固定看小屋中間、不能拖、不能捲。進屋前的平常鏡頭留在 cam.yard
                cam.pan = null;
                cam.tween = { t: 0, from, to: camCopy(mode === 'decorate' ? ROOM_DECOR_CAM : ROOM_CAM), toWalk: false };
                cam.mode = mode;
                return;
            }
            if (mode === 'decorate') {
                // 回去要用的平常鏡頭：正在滑回平常的話，是那一趟的終點（want 這時候正被補間改著，不能抄）；不然是現在選的那組
                if (cam.tween && cam.tween.toWalk) cam.back = camCopy(cam.tween.to);
                else cam.back = { dist: rig.want.dist, pitch: rig.want.pitch, fov: rig.want.fov, up: rig.want.up, radius: rig.tune.radius };
                to = DECOR_CAM;
            } else {
                to = cam.back || WALK_CAM;
                cam.pan = null;
            }
            cam.tween = { t: 0, from, to: camCopy(to), toWalk: mode === 'walk' };
            cam.mode = mode;
        },
        get cameraMode() { return cam.mode; },
        panStart(global) {
            if (cam.area === 'hut') { cam.pan = null; return false; }       // 營地小屋 S3：屋裡不能拖鏡頭
            const p = world.pointAt(global);
            cam.pan = p ? { x: p.x, z: p.y } : null;
            return !!cam.pan;
        },
        panMove(global) {
            if (!cam.pan) return false;
            const p = world.pointAt(global);
            if (!p) return false;
            // 鏡頭和滾筒的中心都跟著看的點平移，所以手指下面的地面也平移一樣多：差多少就搬多少
            setTarget(rig.target.x + cam.pan.x - p.x, rig.target.z + cam.pan.z - p.y);
            return true;
        },
        panEnd() { cam.pan = null; },
        edgeScroll(ex, ey, dt) {
            if ((!ex && !ey) || cam.area === 'hut') return;         // 營地小屋 S3：屋裡不邊緣捲動
            prepCamera();
            setTarget(rig.target.x + clamp(ex, -1, 1) * EDGE_SPEED * dt, rig.target.z - clamp(ey, -1, 1) * EDGE_SPEED * dt);
        },
        edgeOf(global, margin) {
            const m = margin === undefined ? 0.12 : margin, v = stage.viewOf(global), u = v.x / v.w, w = v.y / v.h;
            return { x: u < m ? -1 : u > 1 - m ? 1 : 0, y: w < m ? 1 : w > 1 - m ? -1 : 0 };
        },
        get cameraTarget() { return { x: rig.target.x, y: rig.target.z }; },
        // ---- 標記 ----
        marks: {
            near(x, y, rx, ry) { if (x === null || x === undefined) marks.near(null); else marks.near(x, y, rx, ry); },
            decor(o) { marks.decor(o || {}); },
            inner: marks
        },
        // ---- 手指 ----
        pointAt(global, h) {        // h（S8）：打離地 h 高的那一層（花圃的土面 SOIL_Y）；省略＝地面
            if (!global) return null;
            const r = ray(global);
            if (outside(r.v)) return null;
            const hit = groundFromRayAt(r.origin, r.dir, h || 0, LOG.z.value, LOG.r.value, LOG_MAX);
            return hit ? { x: hit.x, y: hit.z } : null;
        },
        cellAt(global) {
            const p = world.pointAt(global);
            if (!p) return null;
            const c = Math.floor(p.x), r = Math.floor(p.y);
            return c >= 0 && r >= 0 && c < map.cols && r < map.rows ? { c, r } : null;
        },
        pick(global, kinds) {
            if (!global) return null;
            const r = ray(global), v = r.v;
            if (outside(v)) return null;
            const want = kinds || ['item', 'fix', 'hero'], boxes = [];
            const has = k => want.indexOf(k) >= 0;
            const inBox = b => v.x >= b.x0 && v.x <= b.x1 && v.y >= b.y0 && v.y <= b.y1;
            // 營地小屋 S3：在屋裡只點得到室內的擺設、門、隊員；在屋外室內的擺設點不到（itemPickable）
            if (has('item')) itemIds.forEach(id => { if (!itemPickable(id)) return; const b = padBox(itemBox(id)); if (b && inBox(b)) { b.id = id; boxes.push(b); } });
            if (has('fix') && cam.area !== 'hut') for (const id of FIXED_IDS) { const b = fixedBox(id); if (b && inBox(b)) { b.id = id; boxes.push(b); } }
            if (has('fix') && cam.area === 'hut') { const b = doorBox(); if (b && inBox(b)) { b.id = 'door'; boxes.push(b); } }
            if (has('hero')) { const b = heroBox(); if (b && inBox(b)) { b.id = 'hero'; boxes.push(b); } }
            // N3 動植物：要明講 'nature' 才算；佈置模式、屋裡一律點不到
            if (has('nature') && nature && natureOpen()) for (const id of nature.ids) { const b = natureBox(id); if (b && inBox(b)) { b.id = id; boxes.push(b); } }
            if (!boxes.length) return null;
            // 1. 手指那一點真的畫著誰（表情符號不放寬）：打到形狀的裡面挑最近的＝跟畫出來的前後一致
            // 2. 誰都沒畫在那一點（點在空白處）：表情符號放寬 2 像素再打一次，還是沒有就挑框（補過最小尺寸的）裡中心離鏡頭最近的
            //    「那一點」＝手指那一點和它那一個像素裡的四個取樣點（反鋸齒的邊緣像素兩邊都畫到一點，跟畫出來的一致）
            // 2. 誰都沒畫在那一點（點在空白處）：旁邊 1 像素、2 像素各一圈，先打到的那一圈裡最多條打到的（放寬）；
            //    還是沒有就挑框（補過最小尺寸的）裡中心離鏡頭最近的
            const ids = boxes.map(b => b.id);
            const hit = hitOwner(ids, r.origin, dirsAt(v.x, v.y, SUBPIX), true);
            if (hit !== null) return hit;
            for (const ring of RINGS) { const h = hitOwner(ids, r.origin, dirsAt(v.x, v.y, ring), false); if (h !== null) return h; }
            // 動植物只有小到補過框的才放寬到整個框；筆筒樹那種大的，框裡空的地方是後面的地，要走得過去
            return pickBoxes(boxes.filter(b => !isNature(b.id) || b.grown), v.x, v.y);
        },
        /** 除錯：pick 那一點的候選和每一個打到的距離（center＝手指那一點、pixel＝那個像素裡的取樣點、ring＝旁邊兩圈；沒打到是 null）。 */
        pickInfo(global, kinds) {
            if (!global) return null;
            const r = ray(global), v = r.v;
            if (outside(v)) return null;
            const want = kinds || ['item', 'fix', 'hero'], out = [];
            const all = [];
            if (want.indexOf('item') >= 0) itemIds.forEach(id => all.push([id, padBox(itemBox(id))]));
            if (want.indexOf('fix') >= 0) for (const id of FIXED_IDS) all.push([id, fixedBox(id)]);
            if (want.indexOf('hero') >= 0) all.push(['hero', heroBox()]);
            if (want.indexOf('nature') >= 0 && nature && natureOpen()) for (const id of nature.ids) all.push([id, natureBox(id)]);
            const fin = t => (t < Infinity ? Math.round(t * 1000) / 1000 : null);
            for (const [id, b] of all) {
                if (!b || v.x < b.x0 || v.x > b.x1 || v.y < b.y0 || v.y > b.y1) continue;
                const sub = shapeHits(id, r.origin, dirsAt(v.x, v.y, SUBPIX)), ring = shapeHits(id, r.origin, dirsAt(v.x, v.y, RINGS[0].concat(RINGS[1])));
                out.push({ id, center: fin(sub[0]), pixel: fin(Math.min.apply(null, sub)), ring: fin(Math.min.apply(null, ring)), depth: b.depth });
            }
            return { pick: world.pick(global, kinds), candidates: out };
        },
        screenOf(id) {
            prepCamera();
            const b = boxOf(id);
            if (!b) return null;
            return stage.globalOf((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
        },
        screenOfPoint(x, y, h) {
            prepCamera();
            const s = toView(x, h || 0, y);
            return s ? stage.globalOf(s.x, s.y) : null;
        },
        boxOf(id) { prepCamera(); return boxOf(id); },
        /** 擺設、盆栽那一階、訪客挑候選用的框寬高各至少 px（Pixi global 的像素；0＝不補）。只影響 pick 和 boxOf，不影響畫出來的大小。 */
        setMinItemBox(px) { minBox = Math.max(0, +px || 0); },
        get minItemBox() { return minBox; },
        get faded() {
            const out = {};
            for (const id of Object.keys(fades)) out[id] = Math.round(fades[id].alpha * 1000) / 1000;
            out.thin = {};          // 細零件（帳篷的旗桿和旗子）自己的透明度（畫出來是取它和整樣東西比較淡的那個）
            for (const id of Object.keys(fades)) if (fades[id].thin) out.thin[id] = Math.round(fades[id].thin.alpha * 1000) / 1000;
            out.trees = {};
            for (const s of treeSlots) if (s.tree >= 0) out.trees[s.tree] = Math.round(s.alpha * 1000) / 1000;
            out.nature = {};        // N3：筆筒樹、台灣欒樹
            for (const b of bigs) out.nature[b.t.id] = Math.round(b.alpha * 1000) / 1000;
            return out;
        },
        /** 除錯：固定物遮擋最近一次量到的蓋住比例（cover）、平滑過拿去比門檻的（level）、重算了幾次；遮擋那一段跑了幾幀、一共和最久一幀花幾毫秒（resetFadeInfo() 歸零）。 */
        get fadeInfo() {
            const cover = {}, level = {};
            const thin = {};
            for (const id of Object.keys(fades)) {
                const f = fades[id];
                cover[id] = Math.round(f.cover * 1000) / 1000; level[id] = Math.round(f.level * 1000) / 1000;
                if (f.thin) thin[id] = { near: f.thin.near, far: f.thin.far, hide: f.thin.hide, gap: Math.round(f.thin.gap * 1000) / 1000, behind: f.thin.behind, ppu: Math.round(head.ppu * 10) / 10, lead: Math.round(Math.hypot(head.lx, head.ly)) };
            }
            return { cover, level, thin, runs: fixState.runs, thinRuns: thinState.runs, frames: fixState.frames, totalMs: fixState.totalMs, maxMs: fixState.maxMs };
        },
        resetFadeInfo() { fixState.runs = 0; fixState.frames = 0; fixState.totalMs = 0; fixState.maxMs = 0; thinState.runs = 0; },
        get info() {
            let heroMeshes = 0;
            hero.root.traverse(o => { if (o.isMesh && o.visible) heroMeshes++; });
            return Object.assign({}, stage.info, { items: items.info, heroMeshes, mode: cam.mode, fallback: null, models: models ? models.info : null });
        },
        /** 天空和遠景（N1）；?nosky、建不起來、dispose 之後是 null。info：{ meshes, triangles, eagle, visible, eagleOn }；eagleScreen() 大冠鷲在畫面哪裡；除錯、自動檢查用。 */
        get sky() {
            if (disposed || !sky) return null;
            const k = sky;
            return { group: k.group, eagle: k.eagle, get info() { return k.info; }, eagleScreen: () => k.eagleScreen(), setEagle: t => k.setEagle(t), get move() { return skyMove; } };
        },
        /** 可以點的動植物（N3，nature3d.js）；?nonature、建不起來、dispose 之後是 null。act(id)＝做一次被點的小動作（不出聲、不記）。 */
        get nature() {
            if (disposed || !nature) return null;
            const n = nature;
            return { group: n.group, get ids() { return n.ids; }, get info() { return n.info; }, act: id => n.act(id), boxes: id => n.boxes(id), vertices: id => n.vertices(id) };
        },
        /** 立體擺設（S3b）；?nomodel、建不起來、dispose 之後是 null。 */
        get models() {
            if (disposed || !models) return null;
            const m = models;
            return { get ids() { return m.ids; }, get info() { return m.info; }, kindOf: id => m.kindOf(id), groupOf: id => m.groupOf(id) };
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            stage.detach();
            try {
                for (const s of dragSlots) { s.id = null; s.mesh.visible = false; }
                carry.id = carry.held = null; carry.k = carry.want = 0; carry.hands = false;
                lifted.clear(); pending.clear(); itemIds.clear();
                for (const s of treeSlots) slotFree(s);
                hero.dispose();
                items.dispose();
                if (models) { models.dispose(); models = null; }
                deco.dispose();
                marks.dispose();
                if (ambient) { ambient.dispose(); ambient = null; }
                if (sky) { sky.dispose(); sky = null; }
                if (nature) { nature.dispose(); nature = null; }
                AppSettings.offChanged(readMove);
                scene.background = null;
                ground.dispose();
                props.dispose();
                places.dispose();
                for (const x of own) x.dispose();
                own.length = 0;
            } catch (e) { fail(e, 'dispose'); }
            stage.dispose();
        }
    };

    rig.setCam = name => world.setCam(name);
    /** 現在選的是近中遠的哪一組（照 cam.back／want 的數值對回去；都對不上回 null）。 */
    function camName() {
        const c = cam.area === 'hut' ? cam.yard : cam.mode === 'decorate' ? cam.back : (cam.tween && cam.tween.toWalk ? cam.tween.to : rig.want);
        if (!c) return null;
        const near = (a, b) => Math.abs(a - b) < 1e-6;
        for (const k of Object.keys(CAMS)) if (near(CAMS[k].dist, c.dist) && near(CAMS[k].pitch, c.pitch) && near(CAMS[k].fov, c.fov) && near(CAMS[k].up, c.up)) return k;
        return null;
    }
    // 一開始：鏡頭直接看著隊員
    world.hero.place(hs.x, hs.y, 0);
    prepCamera();
    setTarget(hs.x, hs.y);
    return world;
    }
}
