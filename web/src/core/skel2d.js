// skel2d.js —— 不綁畫圖引擎的 2D 骨架＋圖片網格變形核心（純 JS、不載入任何別的模組；給 PaperRogue 的 three.js 版和另一個 PixiJS 8 專案共用）。
//
// 這支檔只做數學：骨頭的 2D 仿射矩陣、把一片圖切成網格、自動算權重、把網格照骨頭變形、取樣關鍵格表。
// 它不建任何畫圖物件，也不碰亂數、時鐘、網頁環境：同樣的輸入永遠得到同樣的輸出，逐格比對才比得起來。
//
// ===== 座標慣例 =====
// - 骨架空間：x 往右、y 往上、角度逆時針為正（弧度）。長度單位＝「圖上 1 px × k」（k 是呼叫端給的「1 px 是幾單位」，紙偶的 S.k×s）。
// - 網格的 rest 頂點用「靜止姿勢時在骨架空間的位置」來寫（gridForPart 的 at＝鏈第一根骨頭靜止時的世界位置），
//   但變形時是用 蒙皮矩陣 K＝現在的矩陣·靜止矩陣⁻¹ 去搬：等於每個頂點記在「它那條鏈的骨頭的靜止座標系」裡。
//   所以鏈的第一根骨頭被搬到哪（例如紙偶轉到背面、每個關節換成另一組 x），整片網格跟著平移，形狀不變；不會留在根座標的舊位置。
//   靜止姿勢＝makeSkeleton 建的時候那組值（或之後呼叫 setBind 那一刻的姿勢）。
// - UV：0–1、左上原點、v 往下（跟圖的 px 同方向：u＝px_x／圖寬、v＝px_y／圖高）。
// - 骨頭的本地矩陣＝平移(x, y)·旋轉(rot)·縮放(sx, sy)，跟 three.js 的 Object3D（position、rotation.z、scale）同一個順序；
//   世界矩陣＝父的世界矩陣·本地矩陣，整個仿射一起乘，不拆回平移／旋轉／縮放。所以父層不等比縮放時，子層會被斜切，跟巢狀群組一模一樣。
// - 骨頭的方向＝它的本地 y 軸（手腳往下垂，站好時本地 y 軸沿著肢體）。拉長有兩種，分清楚：
//   (a) sx／sy：一般的本地縮放，會傳給子骨頭（跟巢狀群組一樣）。父 sy＝1.3 時子骨頭的位置也乘 1.3、子骨頭彎 90° 時會被斜切成「變寬 1.3 倍、長度不變」。
//   (b) stretch：只把「這一節」沿自己的方向拉長。這一節的頂點沿本地 y 乘 stretch，子骨頭的起點（關節）跟著移到拉長後的端點
//       （子骨頭本地位置的 y 乘 stretch），但縮放、斜切都不傳下去：子骨頭彎 90° 時寬度、長度都不變。走路時腿拉長要用這個。
//   sk.world 是「不含自己 stretch」的那個矩陣（子骨頭接在它上面）；蒙皮用的是 world·S(1, stretch)。
// - 2D 仿射用 6 個數 [a, b, c, d, tx, ty]：x' = a·x + c·y + tx、y' = b·x + d·y + ty（跟 canvas 的 setTransform 同一個順序）。
//
// ===== 核心不管的事（接畫面的那一層要自己做） =====
// - 零件與零件之間誰蓋誰（畫的先後、z）：核心只保證「同一片網格裡」三角形的順序；片與片的先後由接層每格決定（翻面、轉身時會變）。
// - 法線：核心不輸出法線。接 three.js 時要自己給一個朝紙面外的法線（例如每點 (0, 0, 1)，建一次就好；網格都在同一個平面上）。
// - 交給畫圖引擎的頂點陣列要另外配一份給 skin 寫（new Float32Array(mesh.n * 2 或 3)，初值可以從 mesh.rest 抄），不可以把 mesh.rest 本身交出去：
//   有的引擎（例如 PixiJS 的 MeshSimple、three 的 BufferAttribute）會直接用你傳的那個陣列，skin 一寫就把靜止姿勢蓋掉，下一格就全錯了。
//
// ===== 限制（做不到的地方，和那時候會怎樣） =====
// - 關節角有上限 maxBend（autoWeights 預設 170°）：超過就停在上限（連續、不翻面），不支援真的彎到 ±180° 以上。sk.bendLimit(name) 查現在實際的上限。
// - 摺痕 tuck：下一節的本地位置被改（δ_o）時，上一節靠關節那一段會被剪切、攤開那個位移。大角度時這個剪切會把靠內側的欄推到隔壁欄另一邊
//   （量過：橫向位移＝半寬的一半時 157.5° 起翻面），沒有在網格裡修好，改成自動降低那一節的彎曲上限：175° − 50°×(橫向位移／較窄那側的半寬)
//   − 3°×(縱向位移／護欄寬)（位移 0 時是 175°，不影響預設的 170°）。檢查檔量過的範圍：橫向 ±半寬的一半、縱向 ±護欄寬、−170°～170°（含大腿 stretch、
//   小腿 sy 的亂數組合），不翻面。超出時（例如橫向位移比半寬還大）不保證不翻面，但輸出有定義：不會 NaN、不出尖刺。
//   平滑式沒有這個自動上限（沒量到需要）。
// - 平滑式預設（inner:'tuck'）內側越過分界的點收到分界上（不翻面、不伸進相鄰一節），代價是：
//   (1) 相鄰兩個關節往同一邊彎、兩條分界在片子裡相交時（寬的披風每節都彎 45° 就會），中間那一節的內側收成一點，那幾列比線性混矩陣窄（量過最多少 0.11 倍寬）：
//       這時候內側本來就不存在，不收就只能伸進相鄰一節。
//   (2) 每點成本約摺痕的 1.4～1.8 倍（4 節披風比腿貴，因為每一點要多看相鄰兩個關節）。
//   要舊的整列一起轉（寬度不變、內側會穿過去）用 inner:'fold'；上一輪的「夾到相鄰兩列的交點」留成 inner:'clamp'（135° 時關節列只剩 0.71、比線性混矩陣窄，不建議用）。
//   smoothSafeBend／smoothBendLimit 回「完全不用收內側」的最大角度，在那以內 tuck 跟 fold 輸出一樣。
// - 骨鏈要一根接一根真的父子相連，零件的直向要跟骨頭方向差不到 45°（不然 autoWeights 丟錯）。零件斜放（直向跟骨頭差 45° 以內）時，
//   摺線、分界照零件的直向擺（檢查檔量過斜 2～45° × −170°～170° 不翻面）。
// - 鏈上骨頭（第 1 根到倒數第 2 根）在靜止姿勢的世界矩陣要是等比縮放（可以鏡像、可以整體放大縮小；sx≠sy 或斜切的靜止姿勢 autoWeights 丟錯）：
//   不等比的靜止空間裡「角平分線」「列」都不是直的，tuck 沒辦法保證不翻（量過 1.5／0.7 時 −0.46～−0.92），所以直接擋掉。
// - 姿勢時上一節的 sx≠sy（不等比、會傳下去造成 D 有斜切）：混角度照算、不會 NaN；檢查檔量過下一節 sx 0.7～1.3、sy 0.7～1.3、上一節 stretch 0.85～1.3 不翻面，
//   更極端的沒驗過。
// - 姿勢時下一節是鏡像（sx 或 sy 的正負跟靜止時相反）：那一對骨頭不混也不收內側，權重 ≤ 0.5 的點（含摺線那一列）完全跟上一節、> 0.5 的完全跟下一節，
//   接縫那一排三角形會被拉長或翻過去（下一節本身就是反過來的，一定有一排要翻）。上一節那邊不翻、沒有尖刺、角度過 0° 不跳；
//   但 sx／sy 從正變負的那一瞬間，關節附近會從「混角度」跳到「硬切」。inner:'clamp' 沒有這個處理。
// - 縮放正好是 0：輸出是「沒縮的輸出 × 縮放」的極限（壓成一條線），外框跟著；不會跳。
// - 多節的鏈（3 節以上）：每一列整列歸同一對（照那一列第一個點判）。沒有用 gridForPart 切的網格（自己給 rest、沒有 rowS／cols）
//   退回每點自己判，整組不是軸對齊時中間那一節的正中間那一列可能被拆開（會翻面）。

// ===== 怎麼接 three.js =====
// - 位置：skin(mesh, sk, geometry.attributes.position.array, 3) 直接寫進 three 的頂點陣列（stride 3，z 不碰，建的時候自己填好），之後設 needsUpdate。
// - UV：three 的 CanvasTexture 是 flipY（v＝1 是圖的最上面），建 uv 屬性時要換成 1−v；核心的 uv 不改。
// - 外框：skin 的最後一個參數給一個長度 4 的陣列，寫回 geometry.boundingBox 的 min.x/min.y/max.x/max.y（z 自己填），穿模修正量左右寬才會對。
// - 三角形的順序就是誰蓋誰（index 裡越後面越晚畫）；疊在一起的同一片要靠這個，不要靠深度。
//   摺痕預設 inner:'tuck'（內側收攏、不翻面）；改用 inner:'fold' 時內側三角形會翻過去疊在一起，材質要雙面，而且翻面的會被打成背光（變暗）。
//
// ===== 怎麼接 PixiJS 8 =====
// - MeshSimple 的 vertices／uvs／indices 吃 Float32Array（每點 2 個數）／Float32Array／Uint32Array，跟這裡的 rest／uv／index 一樣。
//   每格 skin(mesh, sk, meshSimple.vertices, 2)，再讓它上傳（autoUpdate 或自己呼叫 buffer 的 update）。
// - y 軸：PixiJS 是 y 往下。接層把容器 scale.y 設成 −1（最省事），或寫完之後自己把 y 取負。翻了 y 之後三角形的繞向跟著反，
//   所以網格不能剔背面（PixiJS 的 cullMode 要是 none）。
// - 圖集：uv 是「整張圖的 px ÷ 圖的大小」；如果 PixiJS 的貼圖是圖集裡的一格，接層自己換算那一格的偏移和大小。
//
// ===== 最小的使用範例 =====
//   const sk = makeSkeleton({ bones: [
//     { name: 'hip', parent: null, x: 0, y: 10 },
//     { name: 'knee', parent: 'hip', x: 0, y: -6 } ] });             // 膝蓋在髖下面 6 單位
//   const leg = gridForPart({ r: [467, 735, 120, 217], p: [512, 742], k: 0.05 },
//     { img: [1024, 1024], joints: [{ y: 862 }], at: [0, 10] });    // 軸放在髖；膝蓋那一道在圖上 y＝862（＝742 + 6／0.05）
//   autoWeights(leg, ['hip', 'knee'], { sk, style: 'crease' });
//   const pos = new Float32Array(leg.n * 2), box = new Float32Array(4);
//   // 每一格：
//   sk.set('knee', { rot: 1.2 }); sk.update(); skin(leg, sk, pos, 2, 0, box);
//
// ===== 不配置記憶體的熱路徑 =====
// update、skin（含裡面的 setupPairs、skinCrease、skinSmooth、smoothColumns、nbClamp、skinEnvelope）、sk.pointOf、sampleKeys、sampleCycle 裡面不建陣列、物件、閉包；
// 需要的暫存在建骨架／算權重的時候就配好。浮點數不直接當參數傳給沒被展開的小函式（V8 會裝箱），改放在模組裡的暫存陣列。
// set(name, props) 的 props 是呼叫端給的物件，要省就重用同一個，或直接改 sk.bone(name) 拿到的骨頭欄位。

const TAU = Math.PI * 2;
const MIN_ROW_GAP = 0.5;                          // gridForPart：一定要有的列（關節、護欄）彼此至少隔幾 px
const DEFAULT_MAX_BEND = 170 * Math.PI / 180;      // autoWeights 預設的彎曲上限
const OFF_LIM0 = 175 * Math.PI / 180, OFF_LIMN = 50 * Math.PI / 180, OFF_LIMA = 3 * Math.PI / 180;      // offsetBendLimit 的係數
// 每一對骨頭每格在 mesh.segS 裡的暫存（skin 裡每一格重算），一對佔 SEGF 個數；各欄位的位置：
const S_JX = 0, S_JY = 1;                // 靜止時的關節點 J
const S_DSX = 2, S_DSY = 3;              // δ_S：上一節的 stretch 把關節推出去的量
const S_DOX = 4, S_DOY = 5;              // δ_o：其他原因的關節位移（例如下一節的本地位置被改）
const S_PHI = 6;                         // 關節角 φ（靜止空間裡量的）
const S_P00 = 7, S_P01 = 8, S_P10 = 9, S_P11 = 10;      // 下一節的伸縮 P（2×2）
const S_MITER = 11;                      // 摺痕外角的尖角倍數
const S_K0 = 12;                         // 12–17：K0（上一節不含這一格 stretch 變化的蒙皮矩陣）
const S_M00 = 18, S_M01 = 19, S_M10 = 20, S_M11 = 21;   // MS（上一節這一格的 stretch）的 2×2
const S_KP = 22, S_KC = 23;              // 內側收攏：上一節、下一節「落在分界上」的直線斜率
const S_LP = 24, S_LC = 25;              // 內側收攏：落上去之後每單位 |p| 離關節多遠（S_LP＝0 表示這一格不收）
const S_DX = 26, S_DY = 27;              // 內側收攏：分界方向 d
const S_G = 28;                          // 28–33：G＝這一對的靜止空間 → 鏈上第一對的靜止空間（平滑式內側不翻面時，在不會縮成 0 的同一個空間裡比較相鄰兩列）
const S_LO = 34;                         // 摺痕：δ_o 在上一節靠關節那一段攤開的長度（0＝δ_o 是 0，不攤）
const S_SIG = 35;                        // 平滑式內側：下一節那一半在分界的哪一邊（±1；0＝這一格不收）
const S_MIR = 36;                        // 1＝下一節這一格是鏡像（見 setupPairs）
const S_CPHI = 37, S_SPHI = 38;          // cos φ、sin φ
const S_GD = 39;                         // 摺痕：這個關節的護欄寬（單位）
const S_H = 40;                          // 40–45：H＝D·F（這一對的靜止空間 → 上一對的靜止空間；平滑式跨對收內側用）
const S_HI = 46;                         // 46–51：H⁻¹（下一節縮成 0 時反不回來：S_HV＝0）
const S_HV = 52;
const SEGF = 53;
const BB = new Float64Array(4), NB = new Float64Array(3), NI = new Float64Array(8);   // NI：傳給 nbClamp 的浮點數（直接當參數傳，V8 沒展開那個函式時每次會裝箱）          // 頂點迴圈算出來的外框（模組載入時配一次）
// 6 個數的仿射相乘：out[o..o+5] ← A[a..]·Bm[b..]（out 可以是 A、Bm 以外的同一個陣列的別的位置）
function mul6(out, o, A, a, Bm, b) {
  const a0 = A[a], a1 = A[a + 1], a2 = A[a + 2], a3 = A[a + 3], a4 = A[a + 4], a5 = A[a + 5];
  const b0 = Bm[b], b1 = Bm[b + 1], b2 = Bm[b + 2], b3 = Bm[b + 3], b4 = Bm[b + 4], b5 = Bm[b + 5];
  out[o] = a0 * b0 + a2 * b1; out[o + 1] = a1 * b0 + a3 * b1; out[o + 2] = a0 * b2 + a2 * b3; out[o + 3] = a1 * b2 + a3 * b3;
  out[o + 4] = a0 * b4 + a2 * b5 + a4; out[o + 5] = a1 * b4 + a3 * b5 + a5;
}
// 平滑式內側不翻面（inner:'tuck'）用：第 k 點那一列在世界座標裡是一條直線 A＋q·B（q＝橫向離軸多遠，跟 mesh.ps 的 p 同一個量），寫進 L[lo..lo+3]＝Ax, Ay, Bx, By。
//   列上的點＝K0·(J＋δ_S＋t·δ_o＋R(tφ)·((1−t)·MS＋t·P)·(q·n＋s·a))，跟 skin 混角度的式子一樣（t＝0、1 時剛好是上一節、下一節自己的矩陣）。
//   比較相鄰兩列用的是 G 空間（鏈上第一對的靜止空間，見 S_G），不是世界座標：根骨頭縮成 0 時世界座標裡兩列疊成一條線、交點算不出來，G 空間不會。
const LN = new Float64Array(12), EC = new Float64Array(9);              // 模組載入時配一次：直線的暫存、cos／sin 的小快取（3 格）
let ecNext = 0;
EC[0] = EC[3] = EC[6] = NaN;                                            // 快取一開始是空的（NaN 跟任何角度都不相等）
function envLine(mesh, S, k, L, lo) {
  const sg = mesh.seg[k], o = sg * SEGF, t = mesh.w[k * 2 + 1] * 1, ax = mesh.segA[sg * 2], ay = mesh.segA[sg * 2 + 1], nx = -ay, ny = ax;
  const sv = mesh.ps[k * 2 + 1], an = t * S[o + S_PHI];
  let c, s;
  if (EC[0] === an) { c = EC[1]; s = EC[2]; } else if (EC[3] === an) { c = EC[4]; s = EC[5]; } else if (EC[6] === an) { c = EC[7]; s = EC[8]; }
  else { c = Math.cos(an); s = Math.sin(an); const e = ecNext * 3; EC[e] = an; EC[e + 1] = c; EC[e + 2] = s; ecNext = ecNext === 2 ? 0 : ecNext + 1; }
  const u = 1 - t;
  const m00 = u * S[o + S_M00] + t * S[o + S_P00], m01 = u * S[o + S_M01] + t * S[o + S_P01], m10 = u * S[o + S_M10] + t * S[o + S_P10], m11 = u * S[o + S_M11] + t * S[o + S_P11];
  const qx = (m00 * ax + m01 * ay) * sv, qy = (m10 * ax + m11 * ay) * sv;
  const bx = S[o + S_JX] + S[o + S_DSX] + t * S[o + S_DOX] + c * qx - s * qy, by = S[o + S_JY] + S[o + S_DSY] + t * S[o + S_DOY] + s * qx + c * qy;
  const n2x = m00 * nx + m01 * ny, n2y = m10 * nx + m11 * ny, dx = c * n2x - s * n2y, dy = s * n2x + c * n2y, G = o + S_G;
  L[lo] = S[G] * bx + S[G + 2] * by + S[G + 4]; L[lo + 1] = S[G + 1] * bx + S[G + 3] * by + S[G + 5];
  L[lo + 2] = S[G] * dx + S[G + 2] * dy; L[lo + 3] = S[G + 1] * dx + S[G + 3] * dy;
  if (lo === 0) { L[8] = bx; L[9] = by; L[10] = dx; L[11] = dy; }       // 自己那一列另外留這一對靜止空間裡的直線，最後套 K0 輸出
}
// 自己這一列（L[0..3]）跟相鄰一列（L[4..7]）在 q＝p* 交叉：|q| 超過 |p*|（同一邊）的點，兩列的先後已經顛倒，夾回 p*（落在兩列的交點上）。
function envClamp(q, L) {
  const ex = L[4] - L[0], ey = L[5] - L[1], cr = L[2] * L[7] - L[3] * L[6];
  const nb = L[2] * L[2] + L[3] * L[3], nb2 = L[6] * L[6] + L[7] * L[7];
  if (!(cr * cr > 1e-18 * nb * nb2)) return q;                          // 兩列平行（同一根骨頭、或還沒彎）：不會交叉
  const ps = (ex * L[7] - ey * L[6]) / cr;
  return ps > 0 ? (q > ps ? ps : q) : (q < ps ? ps : q);
}
function noBone(name) { throw new Error('skel2d: 沒有這根骨頭：' + name); }
function outIsRest() { throw new Error('skel2d: skin 的 out 不可以是 mesh.rest 本身（會把靜止姿勢蓋掉）：另外配一個 Float32Array(mesh.n × stride) 給它寫'); }
function outTooShort(len, need) { throw new Error('skel2d: skin 的 out 太短：長度 ' + len + '，至少要 ' + need + '（offset＋(n−1)×stride＋2）'); }

// ---------- 2D 仿射（6 個數）：只在建的時候用的小工具；熱路徑裡是手展開的 ----------
// out ← m 的反矩陣；退化（det≈0，例如縮放 0）時回 false、out 填單位矩陣，呼叫端決定怎麼辦。
function inv(out, o, m, om) {
  const a = m[om], b = m[om + 1], c = m[om + 2], d = m[om + 3], x = m[om + 4], y = m[om + 5];
  const det = a * d - b * c;
  if (!(Math.abs(det) > 1e-12)) { out[o] = 1; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 1; out[o + 4] = 0; out[o + 5] = 0; return false; }
  const ia = d / det, ib = -b / det, ic = -c / det, id = a / det;
  out[o] = ia; out[o + 1] = ib; out[o + 2] = ic; out[o + 3] = id;
  out[o + 4] = -(ia * x + ic * y); out[o + 5] = -(ib * x + id * y);
  return true;
}

// 骨頭實際用的角度：rot 相對於靜止角度的變化夾在 ±maxBend 以內（maxBend 預設 Infinity＝不夾；autoWeights 會替骨鏈上第 2 根以後的骨頭設上限）。
//   B.rot 本身不改（呼叫端寫的值留著），只有算矩陣、蒙皮時用夾過的。
//   摺痕 tuck 的網格另外會把「這根骨頭的本地位置被改」算進去：偏離靜止位置越多，上限越低（見 offsetBendLimit；偏移 0 時不起作用）。
function effRot(B) {
  const r = B.rot * 1, r0 = B.rot0 * 1, d = r - r0;
  let mb = B.maxBend * 1;
  const F = B.off;
  if (F[0] > 0) {                                                        // 見 offsetBendLimit（這裡手展開：呼叫一個回傳浮點數的函式，V8 沒展開時每次會裝箱）
    const dx = B.x * 1 - B.x0 * 1, dy = B.y * 1 - B.y0 * 1;
    let dn = dy * F[2] - dx * F[3], da = dx * F[2] + dy * F[3];
    if (dn < 0) dn = -dn; if (da < 0) da = -da;
    let lim = OFF_LIM0 - OFF_LIMN * dn / F[0] - OFF_LIMA * da / F[1];
    if (lim < 0) lim = 0;
    if (lim < mb) mb = lim;
  }
  return d > mb ? r0 + mb : d < -mb ? r0 - mb : r;
}
// 下一節的本地位置偏離靜止（例如動作表改了膝蓋的 x、y）時，摺痕 tuck 的上一節靠內側那幾欄在大角度會被 δ_o 的剪切推到相鄰一欄另一邊（量過：
//   偏移橫向＝半寬的一半時從 157.5° 起翻面，橫向 0.2 倍半寬時 171°；縱向的影響小，護欄寬那麼多約 1°）。沒有在網格裡修好，改成自動降低這一節的彎曲上限：
//   上限＝175° − 50°×(橫向偏移／關節處較窄那一側的半寬) − 3°×(縱向偏移／護欄寬)，偏移 0 時是 175°（比預設的 170° 鬆，所以完全不影響）。
//   量測點：橫向 0.5、縱向 1 → 147°（實際 157.5° 才翻）。偏移是骨頭的本地座標（x−x0, y−y0），換算成網格單位用的是 autoWeights 記下的比例。
//   effRot 裡手展開了同一個算式；這個函式給 sk.bendLimit 用。
function offsetBendLimit(B) {
  const F = B.off, dx = B.x * 1 - B.x0 * 1, dy = B.y * 1 - B.y0 * 1, ax = F[2], ay = F[3];
  let dn = dy * ax - dx * ay, da = dx * ax + dy * ay;
  if (dn < 0) dn = -dn; if (da < 0) da = -da;
  const lim = OFF_LIM0 - OFF_LIMN * dn / F[0] - OFF_LIMA * da / F[1];
  return lim > 0 ? lim : 0;
}

// ================= 骨架 =================
// def.bones＝[{ name, parent, x, y, rot?, sx?, sy?, stretch? }]：x、y 是相對於父骨頭（父的本地座標），跟巢狀群組的 position 一樣；parent 寫名字、沒有寫 null。
//   stretch 見檔頭的「拉長有兩種」：只拉長這一節、不傳給子骨頭（預設 1）。
// 寫的順序不限，這裡會排成「父一定在子前面」，update 才能從頭算到尾一趟算完。
// 建的時候那組值就是靜止（bind）姿勢：網格的 rest 頂點要對著這個姿勢擺。
//
// 回傳的 sk：
//   sk.bones[i]       ＝{ name, parent（索引，−1＝沒有）, x, y, rot, sx, sy, stretch, 以及後面加 0 的靜止值 x0 … stretch0 }
//   sk.index(name)    ＝索引（沒有這根回 −1）
//   sk.bone(name)     ＝骨頭物件：熱路徑可以直接改它的 x／y／rot／sx／sy／stretch，比 set 少一次查表
//   sk.set(name, p)   ＝p 裡有寫的欄位（rot、x、y、sx、sy、stretch）才改
//   sk.reset()        ＝全部回到靜止姿勢
//   sk.update()       ＝算世界矩陣 world、蒙皮矩陣 skinM（＝world·S(1, stretch)·bind⁻¹，把靜止的點搬到現在的位置）；skin 之前要先呼叫
//   sk.world／sk.bind／sk.invBind／sk.skinM ＝Float64Array(骨頭數×6)，第 i 根在 [i*6, i*6+6)
//     world＝子骨頭接上去的那個矩陣（不含自己的 stretch）；bind＝靜止時的 world·S(1, stretch)（蒙皮用的那個座標系）
//   sk.worldOf(name, out)／sk.bindOf(name, out) ＝把那根的 6 個數抄進 out（長度 ≥ 6），回 out
//   sk.setBind()      ＝把現在的姿勢當成新的靜止姿勢（已經算好的網格權重照舊，rest 頂點不會跟著搬）
export function makeSkeleton(def) {
  const src = (def && def.bones) || [];
  if (!Array.isArray(src)) throw new Error('skel2d: makeSkeleton 的 bones 要是陣列');
  const byName = Object.create(null);
  for (const b of src) {
    if (!b || typeof b.name !== 'string' || !b.name) throw new Error('skel2d: 骨頭要有名字（非空字串）');
    if (byName[b.name]) throw new Error('skel2d: 骨頭名字重複：' + b.name);
    // 數值欄位：沒寫（undefined／null）用預設；寫了就一定要是有限的數字（字串、NaN、Infinity 都丟錯；maxBend 可以是 Infinity）
    for (const f of ['x', 'y', 'rot', 'sx', 'sy', 'stretch', 'maxBend']) {
      const v = b[f];
      if (v == null) continue;
      if (typeof v !== 'number' || Number.isNaN(v) || (f !== 'maxBend' && !Number.isFinite(v))) throw new Error('skel2d: 骨頭 ' + b.name + ' 的 ' + f + ' 要是數字（現在是 ' + (typeof v === 'string' ? '字串 "' + v + '"' : String(v)) + '）');
    }
    if (b.parent === '') throw new Error('skel2d: 骨頭 ' + b.name + ' 的父骨頭名字是空字串（沒有父骨頭請寫 null 或不寫）');
    if (b.parent != null && typeof b.parent !== 'string') throw new Error('skel2d: 骨頭 ' + b.name + ' 的 parent 要寫父骨頭的名字（字串）或 null');
    byName[b.name] = b;
  }
  // 排順序：深度優先把父放前面；順便抓「父不存在」和「繞成一圈」
  const order = [], state = Object.create(null);
  const visit = (b) => {
    if (state[b.name] === 2) return;
    if (state[b.name] === 1) throw new Error('skel2d: 骨頭的父子繞成一圈：' + b.name);
    state[b.name] = 1;
    if (b.parent != null) {
      const p = byName[b.parent];
      if (!p) throw new Error('skel2d: 找不到父骨頭 ' + b.parent + '（' + b.name + '）');
      visit(p);
    }
    state[b.name] = 2; order.push(b);
  };
  for (const b of src) visit(b);

  const n = order.length, idx = Object.create(null);
  order.forEach((b, i) => { idx[b.name] = i; });
  const bones = order.map((b) => {
    const x = +b.x || 0, y = +b.y || 0, rot = +b.rot || 0, sx = b.sx == null ? 1 : +b.sx, sy = b.sy == null ? 1 : +b.sy, stretch = b.stretch == null ? 1 : +b.stretch;
    const maxBend = b.maxBend == null ? Infinity : +b.maxBend;
    if (!(maxBend >= 0)) throw new Error('skel2d: maxBend 要是 ≥ 0 的弧度（' + b.name + '）');
    return { name: b.name, parent: b.parent == null ? -1 : idx[b.parent], x, y, rot, sx, sy, stretch, x0: x, y0: y, rot0: rot, sx0: sx, sy0: sy, stretch0: stretch, maxBend, off: new Float64Array(4) };   // off＝[半寬, 護欄寬, 方向 x, 方向 y]（offsetBendLimit 用，0＝不用）
  });
  const world = new Float64Array(n * 6), bind = new Float64Array(n * 6), invBind = new Float64Array(n * 6), skinM = new Float64Array(n * 6);
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = bones[i].parent;

  function update() {
    for (let i = 0; i < n; i++) {
      const B = bones[i], o = i * 6, r = effRot(B), cs = Math.cos(r), sn = Math.sin(r);
      const p = parent[i];
      // 本地＝T·R·S；父有 stretch 時，子骨頭的起點沿父的 y 軸跟著移到拉長後的位置（只動位置，不把縮放傳下來）
      const la = cs * B.sx, lb = sn * B.sx, lc = -sn * B.sy, ld = cs * B.sy, lx = B.x, ly = p < 0 ? B.y : B.y * bones[p].stretch;
      if (p < 0) { world[o] = la; world[o + 1] = lb; world[o + 2] = lc; world[o + 3] = ld; world[o + 4] = lx; world[o + 5] = ly; }
      else {
        const q = p * 6, a1 = world[q], b1 = world[q + 1], c1 = world[q + 2], d1 = world[q + 3];
        world[o] = a1 * la + c1 * lb; world[o + 1] = b1 * la + d1 * lb;
        world[o + 2] = a1 * lc + c1 * ld; world[o + 3] = b1 * lc + d1 * ld;
        world[o + 4] = a1 * lx + c1 * ly + world[q + 4]; world[o + 5] = b1 * lx + d1 * ly + world[q + 5];
      }
      // 蒙皮矩陣＝world·S(1, stretch)·invBind（這一節自己的頂點才沿自己的 y 拉長）
      const a2 = invBind[o], b2 = invBind[o + 1], c2 = invBind[o + 2], d2 = invBind[o + 3], x2 = invBind[o + 4], y2 = invBind[o + 5];
      const st = B.stretch, wa = world[o], wb = world[o + 1], wc = world[o + 2] * st, wd = world[o + 3] * st;
      skinM[o] = wa * a2 + wc * b2; skinM[o + 1] = wb * a2 + wd * b2;
      skinM[o + 2] = wa * c2 + wc * d2; skinM[o + 3] = wb * c2 + wd * d2;
      skinM[o + 4] = wa * x2 + wc * y2 + world[o + 4]; skinM[o + 5] = wb * x2 + wd * y2 + world[o + 5];
    }
  }
  function setBind() {
    for (let i = 0; i < n * 6; i += 6) { invBind[i] = 1; invBind[i + 1] = 0; invBind[i + 2] = 0; invBind[i + 3] = 1; invBind[i + 4] = 0; invBind[i + 5] = 0; }
    for (const B of bones) { B.x0 = B.x; B.y0 = B.y; B.rot0 = B.rot; B.sx0 = B.sx; B.sy0 = B.sy; B.stretch0 = B.stretch; }      // 先記靜止值：update 的彎曲上限是相對於它算的
    update();
    bind.set(skinM);                                                     // invBind 先放單位矩陣，這時 skinM＝world·S(1, stretch)
    for (let i = 0; i < n; i++) if (!inv(invBind, i * 6, bind, i * 6)) throw new Error('skel2d: 靜止姿勢的矩陣不能反算（縮放是 0？）：' + bones[i].name);
    update();
  }
  const index = (name) => (name in idx ? idx[name] : -1);
  const bone = (name) => { const i = index(name); if (i < 0) throw new Error('skel2d: 沒有這根骨頭：' + name); return bones[i]; };
  function set(name, p) {
    const B = bone(name);
    if (p.rot !== undefined) B.rot = p.rot;
    if (p.x !== undefined) B.x = p.x;
    if (p.y !== undefined) B.y = p.y;
    if (p.sx !== undefined) B.sx = p.sx;
    if (p.sy !== undefined) B.sy = p.sy;
    if (p.stretch !== undefined) B.stretch = p.stretch;
  }
  function reset() { for (const B of bones) { B.x = B.x0; B.y = B.y0; B.rot = B.rot0; B.sx = B.sx0; B.sy = B.sy0; B.stretch = B.stretch0; } }
  const copy6 = (arr, name, out) => { bone(name); const o = idx[name] * 6; for (let k = 0; k < 6; k++) out[k] = arr[o + k]; return out; };
  // 骨頭本地座標（靜止座標系：x 往右、y 沿骨頭的本地 y；跟這根骨頭蒙皮的網格同一個座標系，含這一節的 stretch）裡的一點 → 現在的世界座標。
  //   name 可以給名字或索引（熱路徑用索引省一次查表）。寫進 out[o]、out[o+1]，回 out。不配置記憶體；update() 要先呼叫過。
  function pointOf(name, x, y, out, o = 0) {
    const i = typeof name === 'number' ? name : index(name);
    if (!(i >= 0 && i < n)) noBone(name);
    const q = i * 6, st = bones[i].stretch * 1, ly = y * st;
    out[o] = world[q] * x + world[q + 2] * ly + world[q + 4]; out[o + 1] = world[q + 1] * x + world[q + 3] * ly + world[q + 5];
    return out;
  }

  // 這根骨頭現在實際的彎曲上限（弧度）：min(maxBend, 本地位置被改時自動降低的上限)（後者見 offsetBendLimit；只有摺痕 tuck 的網格會設）
  function bendLimit(name) {
    const i = typeof name === 'number' ? name : index(name);
    if (!(i >= 0 && i < n)) noBone(name);
    const B = bones[i], m = B.maxBend * 1;
    if (!(B.off[0] > 0)) return m;
    const l = offsetBendLimit(B);
    return l < m ? l : m;
  }
  const sk = { n, bones, parent, world, bind, invBind, skinM, index, bone, set, reset, update, setBind, pointOf, bendLimit,
    worldOf: (name, out) => copy6(world, name, out), bindOf: (name, out) => copy6(bind, name, out) };
  setBind();
  return sk;
}

// ================= 切網格 =================
// part＝{ r: [x, y, w, h]（圖上的框，px）, p: [x, y]（軸，px）, k（1 px 幾單位）, rot?（在紙面上轉，弧度；跟紙偶 parts 的 rot 一樣） }
// opts：
//   img: [寬, 高]    圖的大小（px），預設 [1024, 1024]；UV＝px ÷ 這個
//   pad              框往外多取幾 px（紙偶的 PAD＝12：零件外面那一圈深線）；不會超出整張圖（夾在 0～圖寬／圖高），所以 UV 一定在 0–1
//   at: [x, y]       軸在骨架空間的位置（＝這片那條鏈第一根骨頭在靜止時的世界位置）；rest 頂點就是「本地座標＋at」
//   cols             橫向切幾格（預設 3 → 每列 4 個點）
//   rows             關節以外的每一段大約切幾格（預設 2；實際照長度算，最長的一格不超過「整片高 ÷ ((關節數+1)×rows)」）
//   joints           關節在圖上的 y（px），可以寫數字或 { y, style?, guard?, band?, rows? }；骨頭方向假設是沿圖的直向（手腳、披風都是；autoWeights 會檢查，差超過 45° 丟錯）。
//                    關節要在框裡（含 pad），不然丟錯。關節那一列永遠保留；摺痕一定有「關節列＋上下護欄各一列」（關節貼著框邊時護欄那一列可以伸出框外一點）。
//   style            'crease'（摺痕：摺線一列＋上下護欄各一列）或 'smooth'（平滑：關節帶裡多切幾列）；預設 'crease'
//   guard            摺痕的護欄離摺線幾 px（預設 6；至少 0.5（MIN_ROW_GAP），跟相鄰關節頂多各佔一半距離；放不下就丟錯）
//   band             平滑的帶寬（px，預設 0.9×片寬）。帶子是以關節為中心的 [−band/2, band/2]，所以夾到「相鄰兩個關節的距離」以內
//                    ＝每邊最多伸到半節，相鄰兩條帶子頂多碰到、不會疊在一起（疊了就會有點同時被 3 根骨頭拉）。autoWeights 也照骨頭的距離再夾一次。
//   bandRows         平滑帶裡切幾格（預設 4，至少 2；給奇數會自動加 1 變偶數，帶子正中間才剛好有一列落在關節上）
//   列跟列至少隔 0.5px：框的上下邊、平滑帶裡的其他列離「一定要有的列」太近就丟掉；摺痕的護欄之間不放別的列。
// 回傳 mesh：{ n, rest: Float32Array(n*2), uv: Float32Array(n*2), index: Uint32Array, tris, cols, rowCount, rowY（每列在圖上的 y）,
//   k, style, guard（單位）, guards（每個關節各自的護欄，單位，照 y 由小到大）, band（單位）, at, axis（圖的直向往下在骨架空間的方向） }；頂點一列一列排（圖的上面先、每列左到右），三角形是逆時針（y 往上看）。
//   權重要再呼叫 autoWeights 補上。
export function gridForPart(part, opts = {}) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!part || !Array.isArray(part.r) || part.r.length < 4 || !part.r.slice(0, 4).every(num)) throw new Error('skel2d: gridForPart 的 part.r 要是 [x, y, 寬, 高] 四個數字');
  if (!Array.isArray(part.p) || part.p.length < 2 || !num(part.p[0]) || !num(part.p[1])) throw new Error('skel2d: gridForPart 的 part.p（軸）要是 [x, y] 兩個數字');
  const [rx, ry, rw, rh] = part.r, [px, py] = part.p;
  if (!(rw > 0) || !(rh > 0)) throw new Error('skel2d: gridForPart 的框寬高要大於 0（現在 ' + rw + '×' + rh + '）');
  const k = part.k != null ? part.k : opts.k;
  if (!(k > 0) || !Number.isFinite(k)) throw new Error('skel2d: gridForPart 要給 k（1 px 是幾單位，> 0 的數字）');
  const img = opts.img || part.img || [1024, 1024], W = img[0], H = img[1];
  if (!(W > 0) || !(H > 0) || !Number.isFinite(W) || !Number.isFinite(H)) throw new Error('skel2d: gridForPart 的 img（圖的寬高）要是兩個 > 0 的數字');
  const posInt = (v, nm) => { if (v == null) return; if (!(Number.isInteger(v) && v >= 1)) throw new Error('skel2d: gridForPart 的 ' + nm + ' 要是正整數（現在是 ' + v + '）'); };
  posInt(opts.cols, 'cols'); posInt(opts.rows, 'rows');
  if (opts.pad != null && !(num(opts.pad) && opts.pad >= 0)) throw new Error('skel2d: gridForPart 的 pad 要是 ≥ 0 的數字');
  // 框往外多取 pad，但不超出整張圖：UV 一定在 0–1（超出圖的地方本來就沒有畫，夾住 UV 只會把邊上那一排像素拉長）
  const pad = opts.pad || 0, x0 = Math.max(0, rx - pad), x1 = Math.min(W, rx + rw + pad);
  let y0 = Math.max(0, ry - pad), y1 = Math.min(H, ry + rh + pad);
  if (!(x1 > x0) || !(y1 > y0)) throw new Error('skel2d: gridForPart 的框（含 pad）跟整張圖（' + W + '×' + H + '）沒有重疊，或夾進圖裡之後寬或高是 0：框 [' + rx + ', ' + ry + ', ' + rw + ', ' + rh + ']');
  const cols = opts.cols || 3, segRows = opts.rows || 2;
  const style = opts.style || 'crease';
  if (style !== 'crease' && style !== 'smooth') throw new Error("skel2d: style 只能是 'crease' 或 'smooth'");
  if (opts.at != null && !(Array.isArray(opts.at) && num(opts.at[0]) && num(opts.at[1]))) throw new Error('skel2d: gridForPart 的 at 要是 [x, y] 兩個數字');
  if (part.rot != null && !num(part.rot)) throw new Error('skel2d: gridForPart 的 part.rot 要是數字（弧度）');
  const at = opts.at || [0, 0], rot = part.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
  const js = (opts.joints || []).map((j) => (typeof j === 'number' ? { y: j } : j)).sort((a, b) => a.y - b.y);
  for (const j of js) if (!j || !num(j.y)) throw new Error('skel2d: gridForPart 的 joints 要是數字或 { y: 數字 }');
  for (let i = 1; i < js.length; i++) if (js[i].y - js[i - 1].y < MIN_ROW_GAP) throw new Error('skel2d: 第 ' + i + ' 個關節（y＝' + js[i - 1].y + '）和第 ' + (i + 1) + ' 個關節（y＝' + js[i].y + '）隔不到 ' + MIN_ROW_GAP + 'px（照 y 由小到大數）');
  const guardPx = opts.guard != null ? opts.guard : 6;
  let bandPx = opts.band != null ? opts.band : 0.9 * (x1 - x0);
  for (let i = 1; i < js.length; i++) bandPx = Math.min(bandPx, js[i].y - js[i - 1].y);
  const evenRows = (r) => { r = Math.max(2, Math.round(r) || 4); return r % 2 ? r + 1 : r; };      // 平滑帶的格數一定是偶數：正中間才有一列落在關節上
  const bandRows = evenRows(opts.bandRows || 4);

  // 「一定要有的列」（關節列、摺痕的上下護欄列：永遠保留、彼此至少隔 MIN_ROW_GAP）和「可有可無的列」（框的上下邊、平滑帶裡其他列：
  //   離一定要有的列太近就丟掉），以及「不再細切的區間」（摺痕的護欄之間、平滑帶裡）；其他的段照長度細切
  const must = [], opt = [y0, y1], locked = [], guards = [];
  for (let i = 0; i < js.length; i++) {
    const j = js[i], st = j.style || style;
    if (!(j.y >= y0 && j.y <= y1)) throw new Error('skel2d: 關節的 y（' + j.y + '）在零件的框外面（' + y0 + '～' + y1 + '）');
    if (st === 'crease') {
      // 護欄：至少 MIN_ROW_GAP；跟相鄰關節頂多各佔一半；不超出整張圖
      let g = Math.max(j.guard != null ? j.guard : guardPx, MIN_ROW_GAP);
      if (i > 0) g = Math.min(g, (j.y - js[i - 1].y) / 2);
      if (i < js.length - 1) g = Math.min(g, (js[i + 1].y - j.y) / 2);
      g = Math.min(g, j.y, H - j.y);
      if (!(g >= MIN_ROW_GAP - 1e-9)) {
        const who = (i > 0 && (j.y - js[i - 1].y) / 2 < MIN_ROW_GAP) ? '和第 ' + i + ' 個關節（y＝' + js[i - 1].y + '）' : (i < js.length - 1 && (js[i + 1].y - j.y) / 2 < MIN_ROW_GAP) ? '和第 ' + (i + 2) + ' 個關節（y＝' + js[i + 1].y + '）' : '離圖的上下邊';
        throw new Error('skel2d: 第 ' + (i + 1) + ' 個關節（y＝' + j.y + '）' + who + '太近，放不下摺痕的上下護欄（至少各 ' + MIN_ROW_GAP + 'px）');
      }
      must.push(j.y - g, j.y, j.y + g); locked.push([j.y - g, j.y + g]); guards.push(g * k);
      y0 = Math.min(y0, j.y - g); y1 = Math.max(y1, j.y + g);              // 關節貼著框邊時，護欄那一列可以伸出框外一點
    } else {
      const b = Math.min(j.band != null ? j.band : bandPx, bandPx), r = j.rows ? evenRows(j.rows) : bandRows;
      for (let q = 0; q <= r; q++) (q * 2 === r ? must : opt).push(j.y - b / 2 + (b * q) / r);
      locked.push([j.y - b / 2, j.y + b / 2]); guards.push(Math.max(guardPx, MIN_ROW_GAP) * k);
    }
  }
  must.sort((a, b) => a - b);
  for (let i = 1; i < must.length; i++) if (must[i] - must[i - 1] < MIN_ROW_GAP - 1e-9) {
    const near2 = (y) => js.reduce((b, j, q) => (Math.abs(j.y - y) < Math.abs(js[b].y - y) ? q : b), 0);
    const ja = near2(must[i - 1]), jb = near2(must[i]);
    throw new Error('skel2d: 關節彼此太近：第 ' + (ja + 1) + ' 個關節（y＝' + js[ja].y + '）' + (ja !== jb ? '和第 ' + (jb + 1) + ' 個關節（y＝' + js[jb].y + '）' : '') + '的列（關節列、護欄列）隔不到 ' + MIN_ROW_GAP + 'px');
  }
  const near = (y, arr) => arr.some((m) => Math.abs(m - y) < MIN_ROW_GAP);
  const kept = [];
  const inCrease = (y) => locked.some(([l0, l1], i) => (js[i].style || style) === 'crease' && y > l0 && y < l1);      // 摺痕的護欄之間不放別的列
  for (const y of opt.sort((a, b) => a - b)) if (y >= y0 && y <= y1 && !near(y, must) && !near(y, kept) && !inCrease(y)) kept.push(y);
  const ys = must.concat(kept).sort((a, b) => a - b);
  const maxLen = (ys[ys.length - 1] - ys[0]) / ((js.length + 1) * segRows);
  const rowY = [ys[0]];
  for (let i = 1; i < ys.length; i++) {
    const a = ys[i - 1], b = ys[i], mid = (a + b) / 2;
    const inLock = locked.some(([l0, l1]) => mid > l0 && mid < l1);
    const m = inLock ? 1 : Math.max(1, Math.ceil((b - a) / maxLen - 1e-9));
    for (let s = 1; s <= m; s++) rowY.push(a + ((b - a) * s) / m);
  }

  const rowCount = rowY.length, nx = cols + 1, n = rowCount * nx;
  const rest = new Float32Array(n * 2), uv = new Float32Array(n * 2);
  for (let r = 0; r < rowCount; r++) {
    for (let c = 0; c < nx; c++) {
      const i = r * nx + c, ix = x0 + ((x1 - x0) * c) / cols, iy = rowY[r];
      const lx = (ix - px) * k, ly = -(iy - py) * k;                  // 圖的 y 往下、骨架的 y 往上
      rest[i * 2] = cr * lx - sr * ly + at[0]; rest[i * 2 + 1] = sr * lx + cr * ly + at[1];
      uv[i * 2] = Math.min(1, Math.max(0, ix / W)); uv[i * 2 + 1] = Math.min(1, Math.max(0, iy / H));
    }
  }
  const tris = (rowCount - 1) * cols * 2, index = new Uint32Array(tris * 3);
  let t = 0;
  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const i0 = r * nx + c, i1 = i0 + 1, i2 = i0 + nx, i3 = i2 + 1;
      index[t++] = i0; index[t++] = i2; index[t++] = i1;                // 逆時針（y 往上看）
      index[t++] = i1; index[t++] = i2; index[t++] = i3;
    }
  }
  // rowS：每一列沿零件直向（axis）離軸多遠（單位，Float64 不經過 Float32 的 rest）。autoWeights 看到它（＝這是 gridForPart 切的、一列一列排好的網格）才「整列一起」判歸哪一對。
  const rowS = Float64Array.from(rowY, (y) => (y - py) * k);
  return { n, rest, uv, index, tris, cols, rowCount, rowY: Float32Array.from(rowY), rowS, k, style, guard: Math.max(guardPx, MIN_ROW_GAP) * k, guards, band: bandPx * k,
    at: [at[0], at[1]], axis: [sr, -cr] };
}

// ================= 自動權重 =================
// chain＝骨鏈（骨頭名字，從根往末端，例如 ['legN', 'kneeN']；披風 ['cape0', …, 'cape3']；只有一根＝整片硬的跟著它）。
// opts：{ sk（必填：用它的靜止姿勢量關節位置）, style?, guard?（單位）, band?（單位）, miterLimit?（預設 1.4）,
//         inner?（內側：摺痕 'tuck' 預設／'fold'；平滑 'tuck' 預設／'fold'／'clamp'；其他值丟錯）,
//         maxBend?（弧度，預設 170°；Infinity＝不夾）, clampBand?（預設 true；只給檢查用才關）, normalize?（預設 true；只給檢查用才關）, mirrorFix?（預設 true；只給檢查用才關）,
//         rowWise?（預設 true；只給檢查用才關） }
//   丟錯：骨鏈不是一根接一根真的父子相連；零件的直向（gridForPart 記的 axis）跟某一節骨頭方向差超過 45°；
//     鏈上骨頭在靜止姿勢的世界矩陣不是等比縮放（見檔頭「限制」）；inner 不是上面列的值。
//   零件的直向跟骨頭方向不一樣（45° 以內）時，摺線、分界、內側收攏都照零件的直向（mesh.axis）擺；關節位置還是照骨頭。
//   maxBend：把鏈上第 2 根以後的骨頭的 maxBend 設成 min(原本的, 這個)——會改到骨架（sk.bones[i].maxBend），掛在這些骨頭下面的東西也一起停在上限。
//     同一條骨頭被好幾片網格用時取最小的；要放寬得自己改 sk.bone(name).maxBend。
//   沒寫的 style／guard／band 用 gridForPart 記在 mesh 上的。平滑的 band 會夾到相鄰兩個關節的距離以內（每邊最多半節），理由同 gridForPart。
//   inner：摺痕彎下去時，內側那半邊兩節會互相壓過去。
//     'tuck'（預設）：每一節內側越過「摺線」（彎下去之後兩節的角平分線）的點，沿自己那一欄（沿骨頭方向）滑回摺線上，
//       內側變成相框那種斜角接縫（內角在 半寬／cos(φ/2) 處）；彎得太大、摺線超出這一節的盡頭時，就收到那一欄的盡頭為止。
//       三角形只會被壓扁（面積→0），不會翻面（見 skin 的說明）。選它當預設是因為會打光的引擎裡翻面的三角形變暗，
//       而且兩片疊在同一個平面上可能閃；代價是內側被收起來的那一塊貼圖沿骨頭方向擠扁（本來就是會被藏起來的地方）。
//       要用 gridForPart 切的網格（要知道哪些點在同一欄）。
//     'fold'：照真的摺紙，內側三角形翻過去疊在一起（要雙面材質；疊的順序看 index）。
//     平滑式：'tuck'（預設）＝內側越過分界的點繞轉軸轉回分界上，不翻面、不伸進相鄰一節、寬度不比線性混矩陣窄（見 skin 的說明）；
//       'fold'＝舊行為（整列一起轉，內側會穿過去翻面）；'clamp'＝上一輪的做法（每一列夾到跟相鄰兩列的交點以內；關節處只剩 0.71 寬、慢，留著比較用）。
// 做法：
//   1. 每個關節（鏈上第 1 根以後的骨頭的起點）J_i，方向 a_i＝J_{i−1}→J_i。每個頂點量 d＝(v−J_i)·a_i：在關節前面是負的、後面是正的。
//   2. 過渡 s_i(d)：摺痕＝在 [−guard, guard] 裡線性從 0 到 1（護欄那兩列剛好 0、1，摺線那列 0.5）；平滑＝在 [−band/2, band/2] 裡 smoothstep。
//   3. 第 j 根骨頭的「歸屬」h_j＝s_j·(1−s_{j+1})（s_0＝1、最後再補一個 0）。帶子沒疊在一起時，任何一點最多兩根是非 0、加起來剛好 1。
//   4. 挑加起來最大的「相鄰兩根」，正規化成和為 1：每點最多 2 根骨頭，而且一定是鏈上相鄰的（skin 混角度要這樣）。
//      中間那幾節的純頂點前後兩對分數一樣，判給關節比較近的那一對（每一對都要有「上一節那邊」的點，內側收攏才收得到）。
//      3 節以上、網格是 gridForPart 切的：整列照那一列第一個點的判法一起判，不然整組斜放時正中間那一列離兩個關節一樣遠，
//      Float32 的捨入會把同一列拆給兩對（量過會翻面）。軸對齊時跟以前逐點判的結果一樣；2 節鏈只有一對，不受影響。
//      帶子疊在一起（band 比節長、又關了 clampBand）時，原始的 h 加起來不是 1，就靠這一步。
//   5. 三角形照「沿鏈走了多遠」重排：鏈上越後面的越晚畫，摺過去疊在一起時下一節蓋在上一節上面（不靠深度）。
// 寫回 mesh：b0, b1（Uint16Array，骨頭索引）、w（Float32Array(n*2)：[w0, w1]…）、seg（Uint8Array：第幾對）、side（Int8Array：在骨頭的哪一側，摺痕的尖角用）、
//   segB（Uint16Array：每一對的兩根骨頭）、segA（每一對的直向）、segG（護欄寬）、segH（關節兩側最遠的點離軸多遠）、crease、miterLimit、inner；index 重排。回 mesh。
//   摺痕 tuck 也會寫骨頭的 off（本地位置被改時自動降低彎曲上限用，見 offsetBendLimit）。
export function autoWeights(mesh, chain, opts = {}) {
  const sk = opts.sk;
  if (!sk || !sk.bind) throw new Error('skel2d: autoWeights 要給 opts.sk');
  if (!chain || !chain.length) throw new Error('skel2d: 骨鏈是空的');
  const bi = chain.map((c) => { const i = typeof c === 'number' ? c : sk.index(c); if (i < 0 || i >= sk.n) throw new Error('skel2d: 骨鏈裡沒有這根骨頭：' + c); return i; });
  const K = bi.length, style = opts.style || mesh.style || 'crease', crease = style === 'crease';
  if (style !== 'crease' && style !== 'smooth') throw new Error("skel2d: style 只能是 'crease' 或 'smooth'");
  for (let i = 1; i < K; i++) if (sk.parent[bi[i]] !== bi[i - 1]) throw new Error('skel2d: 骨鏈要一根接一根真的父子相連：' + sk.bones[bi[i]].name + ' 的父骨頭不是 ' + sk.bones[bi[i - 1]].name);
  const inner = opts.inner || 'tuck';
  if (crease ? inner !== 'tuck' && inner !== 'fold' : inner !== 'tuck' && inner !== 'fold' && inner !== 'clamp') throw new Error(crease ? "skel2d: 摺痕的 inner 只能是 'tuck' 或 'fold'" : "skel2d: 平滑的 inner 只能是 'tuck'、'fold' 或 'clamp'");
  // 每個關節的護欄（單位）：opts.guard 蓋過全部；沒寫就用 gridForPart 記的每個關節各自的（照圖上由上往下＝鏈上由根往末端對）
  const guardOf = (i) => opts.guard != null ? opts.guard : mesh.guards && mesh.guards[i - 1] != null ? mesh.guards[i - 1] : mesh.guard != null ? mesh.guard : 0.5;
  let band = opts.band != null ? opts.band : mesh.band != null ? mesh.band : 1;
  // 靜止時每一對的上一節（子骨頭接在它上面的那個矩陣 W_p0）一定要是等比縮放（可以鏡像）：不等比的話子骨頭轉的時候在靜止空間裡是「轉＋斜切」，
  //   混角度拆不出一個乾淨的關節角（量過：根骨頭靜止 1.5／0.7 時兩節腿翻面 −0.46～−0.92）。不等比要放在 stretch 或姿勢裡（姿勢時的不等比沒關係）。
  for (let i = 0; i < K - 1; i++) {
    const o = bi[i] * 6, st0 = sk.bones[bi[i]].stretch0 * 1, a = sk.bind[o], b = sk.bind[o + 1], c = sk.bind[o + 2] / st0, d = sk.bind[o + 3] / st0;
    const n1 = a * a + b * b, n2 = c * c + d * d, dot = a * c + b * d, tol = 1e-6 * (n1 + n2);
    if (!(Math.abs(n1 - n2) <= tol && Math.abs(dot) <= tol)) throw new Error('skel2d: ' + sk.bones[bi[i]].name + ' 在靜止姿勢的世界矩陣不是等比縮放（兩個方向 ' + Math.sqrt(n1).toFixed(3) + '／' + Math.sqrt(n2).toFixed(3) + ' 倍' + (Math.abs(dot) > tol ? '、有斜切' : '') + '）：掛在它下面的關節彎起來會被斜切，混角度算不準。請把不等比縮放放在 stretch 或姿勢裡，不要放在靜止姿勢');
  }
  // 關節位置、方向（靜止姿勢）。方向：gridForPart 切的網格用零件的直向（mesh.axis：列垂直於它、欄沿著它），所以零件跟骨頭斜一點也是「整列一起」；
  //   不是 gridForPart 的網格才用骨頭方向 J_{i−1}→J_i。
  const jx = new Float64Array(K), jy = new Float64Array(K), ax = new Float64Array(K), ay = new Float64Array(K);
  for (let i = 0; i < K; i++) { jx[i] = sk.bind[bi[i] * 6 + 4]; jy[i] = sk.bind[bi[i] * 6 + 5]; }
  const useAxis = !!(mesh.axis && K > 1);
  let lx = 0, ly = -1;                                                   // 兩個關節疊在一起時沿用上一段的方向（第一段沒有就當往下）
  for (let i = 1; i < K; i++) {
    const dx = jx[i] - jx[i - 1], dy = jy[i] - jy[i - 1], L = Math.hypot(dx, dy);
    if (L > 1e-9) { lx = dx / L; ly = dy / L; }
    // 零件的直向（圖的 y 往下）要跟骨頭方向差不多：差太多時關節那一道已經不是橫切過零件
    if (mesh.axis) {
      const c = lx * mesh.axis[0] + ly * mesh.axis[1];
      if (!(c >= Math.cos(Math.PI / 4))) throw new Error('skel2d: 零件的直向跟骨頭方向差 ' + (Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI).toFixed(0) + '°（上限 45°）：' + sk.bones[bi[i - 1]].name + '→' + sk.bones[bi[i]].name + '；零件的 rot 或骨頭位置是不是寫錯了');
    }
    ax[i] = useAxis ? mesh.axis[0] : lx; ay[i] = useAxis ? mesh.axis[1] : ly;
  }
  const at0 = mesh.at || [0, 0], sJ = new Float64Array(K);               // 關節沿直向離軸多遠
  for (let i = 0; i < K; i++) sJ[i] = (jx[i] - at0[0]) * (useAxis ? mesh.axis[0] : 0) + (jy[i] - at0[1]) * (useAxis ? mesh.axis[1] : 0);
  if (useAxis) for (let i = 2; i < K; i++) if (!(sJ[i] - sJ[i - 1] > 1e-9)) throw new Error('skel2d: 沿零件的直向，關節 ' + sk.bones[bi[i]].name + ' 沒有在 ' + sk.bones[bi[i - 1]].name + ' 的後面（骨頭方向跟零件差太多？）');
  if (opts.clampBand !== false) for (let i = 2; i < K; i++) band = Math.min(band, Math.hypot(jx[i] - jx[i - 1], jy[i] - jy[i - 1]));
  if (!(band > 1e-9)) band = 1e-9;
  const gdA = new Float64Array(K);
  for (let i = 1; i < K; i++) { const g = guardOf(i); gdA[i] = g > 1e-9 ? g : 1e-9; }

  const n = mesh.n, rest = mesh.rest;
  const b0 = new Uint16Array(n), b1 = new Uint16Array(n), w = new Float32Array(n * 2), seg = new Uint8Array(n), side = new Int8Array(n), prog = new Float64Array(n);
  const ps = new Float32Array(n * 2);                                    // 每點相對於它那一對的關節：橫向 p（沿法線 n）、縱向 s（沿方向 a），內側收攏用
  const cap2 = new Float32Array(n * 2);                                  // 內側收攏最多滑到哪：這一欄在這一對裡，上一節的盡頭 s（≤0）、下一節的盡頭 s（≥0）
  const s = new Float64Array(K + 1), h = new Float64Array(K), dd = new Float64Array(K + 1);
  // 過渡 s_i、歸屬 h_j（見上面「做法」2、3），回「挑哪一對」j（含中間那幾節平手時的判法）
  const trans = () => {
    s[0] = 1; s[K] = 0; let P = 0;
    for (let i = 1; i < K; i++) {
      const d = dd[i];
      let t;
      // 護欄那兩列要剛好 0、1：rest 是 Float32，護欄很窄（例如 0.5px）時 d 會差一點點，在護欄的萬分之一以內就當剛好在護欄上
      if (crease) { const g = gdA[i], tol = g * 1e-4 + 1e-6; t = d >= g - tol ? 1 : d <= -g + tol ? 0 : 0.5 + d / (2 * g); }
      else { const u = Math.min(1, Math.max(0, d / band + 0.5)); t = u * u * (3 - 2 * u); }
      s[i] = t; P += t;
    }
    for (let j = 0; j < K; j++) h[j] = s[j] * (1 - s[j + 1]);
    return P;
  };
  const pick = () => {
    let j = 0;
    if (K > 1) { let best = -1; for (let q = 0; q < K - 1; q++) { const sc = h[q] + h[q + 1]; if (sc > best + 1e-12) { best = sc; j = q; } } }
    // 中間那幾節的純頂點（完全跟著第 m 根）前後兩對 (m−1, m)、(m, m+1) 分數一樣：判給關節比較近的那一對。
    //   不這樣的話平手全判給前一對，後一對就沒有「上一節那邊」的點，它的內側收攏沒有東西可收（量過會翻面）。
    const sum = h[j] + (K > 1 ? h[j + 1] : 0), w0n = sum > 1e-12 ? h[j] / sum : 1, w1n = sum > 1e-12 ? h[j + 1] / sum : 0;
    if (K > 1 && !(w1n < 1e-6) && w0n < 1e-6 && j + 2 < K && -dd[j + 2] < dd[j + 1]) j = j + 1;
    return j;
  };
  // 「整列一起」：gridForPart 切的網格（有 rowS 的），每一列照「那一列第一個點」的判法決定歸哪一對，同一列的點一定同一對。
  //   每點各自判的話，中間那節正中間那一列到前後兩個關節剛好一樣遠，整組斜放時 Float32 的捨入會把同一列拆給兩對（量過會翻面）。
  //   用第一個點（而不是 Float64 的列位置 rowS）是為了軸對齊的網格輸出跟以前逐位元相同：以前每點判，軸對齊時同一列的點判法都一樣，
  //   剛好一樣遠的那幾列靠捨入落在哪一對，用 rowS 重判會換邊（量過披風摺痕彎 30° 差 9 單位）。
  const nxC = mesh.cols ? mesh.cols + 1 : 0;
  const rowWise = opts.rowWise !== false && useAxis && K > 2 && mesh.rowS && nxC && mesh.rowCount * nxC === n;
  let rowJ = null;
  if (rowWise) {
    rowJ = new Int32Array(mesh.rowCount);
    for (let r = 0; r < mesh.rowCount; r++) {
      const v = r * nxC, x = rest[v * 2], y = rest[v * 2 + 1];
      for (let i = 1; i < K; i++) dd[i] = (x - jx[i]) * ax[i] + (y - jy[i]) * ay[i];
      trans(); rowJ[r] = pick();
    }
  }
  for (let v = 0; v < n; v++) {
    const x = rest[v * 2], y = rest[v * 2 + 1];
    for (let i = 1; i < K; i++) dd[i] = (x - jx[i]) * ax[i] + (y - jy[i]) * ay[i];
    prog[v] = trans();
    const j = rowJ ? rowJ[(v / nxC) | 0] : pick();
    let w0 = h[j], w1 = K > 1 ? h[j + 1] : 0;
    if (opts.normalize !== false) { const sum = w0 + w1; if (sum > 1e-12) { w0 /= sum; w1 /= sum; } else { w0 = 1; w1 = 0; } }
    // 很接近 0、1 的直接放成 0、1：Float32 存起來會變成 0.99999994 之類，skin 就不會走「完全跟著下一根」那條路（tuck 的上限也會選錯）
    if (w1 < 1e-6) { w0 += w1; w1 = 0; } else if (w0 < 1e-6) { w1 += w0; w0 = 0; }
    b0[v] = bi[j]; b1[v] = K > 1 ? bi[j + 1] : bi[j]; w[v * 2] = w0; w[v * 2 + 1] = w1; seg[v] = j;
    if (K > 1) {
      // 在骨頭的哪一側：法線 n＝a 轉 +90°（(−a_y, a_x)）。關節逆時針彎（φ>0）時下一節甩向 +n 那一側，所以 side·φ<0 的是外側
      const q = j + 1, pn = -(x - jx[q]) * ay[q] + (y - jy[q]) * ax[q];
      side[v] = pn > 1e-9 ? 1 : pn < -1e-9 ? -1 : 0;
      ps[v * 2] = pn; ps[v * 2 + 1] = (x - jx[q]) * ax[q] + (y - jy[q]) * ay[q];
    }
  }
  // 每一欄的盡頭：上一節（w1＝0）那幾點最小的 s、下一節（w1＝1）那幾點最大的 s。不是 gridForPart 切的網格（不知道哪些點同一欄）就用自己的 s
  const nx = nxC, ends = new Map();
  const keyOf = (v, child) => (v % nx) * 4096 + seg[v] * 2 + (child ? 1 : 0);
  for (let v = 0; v < n && nx; v++) {
    const t = w[v * 2 + 1], sv = ps[v * 2 + 1];
    if (t > 0 && t < 1) continue;
    const k = keyOf(v, t >= 1), e = ends.get(k);
    ends.set(k, e === undefined ? sv : t >= 1 ? Math.max(e, sv) : Math.min(e, sv));
  }
  for (let v = 0; v < n; v++) {
    const sv = ps[v * 2 + 1], eP = nx ? ends.get(keyOf(v, false)) : undefined, eC = nx ? ends.get(keyOf(v, true)) : undefined;
    cap2[v * 2] = eP === undefined ? Math.min(0, sv) : eP; cap2[v * 2 + 1] = eC === undefined ? Math.max(0, sv) : eC;
  }
  // 三角形照沿鏈的位置排（穩定排序：同一段裡保留原本一列一列的順序）
  const T = mesh.index.length / 3, order = Array.from({ length: T }, (_, i) => i), key = new Float64Array(T);
  for (let t = 0; t < T; t++) key[t] = (prog[mesh.index[t * 3]] + prog[mesh.index[t * 3 + 1]] + prog[mesh.index[t * 3 + 2]]) / 3;
  order.sort((a, b2) => key[a] - key[b2] || a - b2);
  const idx2 = new Uint32Array(mesh.index.length);
  order.forEach((t, o) => { idx2[o * 3] = mesh.index[t * 3]; idx2[o * 3 + 1] = mesh.index[t * 3 + 1]; idx2[o * 3 + 2] = mesh.index[t * 3 + 2]; });
  mesh.index.set(idx2);

  const nseg = Math.max(1, K - 1), segB = new Uint16Array(nseg * 2), segA = new Float64Array(nseg * 2), segG = new Float64Array(nseg), segH = new Float64Array(nseg * 2);
  for (let j = 0; j < nseg; j++) {
    segB[j * 2] = bi[j]; segB[j * 2 + 1] = K > 1 ? bi[j + 1] : bi[j];
    segA[j * 2] = K > 1 ? ax[j + 1] : 0; segA[j * 2 + 1] = K > 1 ? ay[j + 1] : -1; segG[j] = K > 1 ? gdA[j + 1] : 0;
    // 這個關節兩側最遠的點離軸多遠（+n 那一側、−n 那一側；smoothBendLimit 用）
    if (K > 1) for (let v = 0; v < n; v++) { const pn = -(rest[v * 2] - jx[j + 1]) * ay[j + 1] + (rest[v * 2 + 1] - jy[j + 1]) * ax[j + 1]; if (pn > segH[j * 2]) segH[j * 2] = pn; if (-pn > segH[j * 2 + 1]) segH[j * 2 + 1] = -pn; }
  }
  // 彎曲上限：鏈上第 2 根以後的骨頭，rot 相對於靜止的變化夾在 ±maxBend（寫進骨架，所以掛在這些骨頭下面的東西也一起停住）
  const maxBend = opts.maxBend != null ? +opts.maxBend : DEFAULT_MAX_BEND;
  if (!(maxBend >= 0)) throw new Error('skel2d: maxBend 要是 ≥ 0 的弧度（Infinity＝不夾）');
  for (let i = 1; i < K; i++) { const B = sk.bones[bi[i]]; if (maxBend < B.maxBend) B.maxBend = maxBend; }
  // 摺痕 tuck：本地位置被改時自動降低上限（見 offsetBendLimit）。記下「骨頭方向在上一根骨頭本地座標裡」的單位向量、半寬和護欄寬（換成本地單位）。
  //   同一根骨頭給好幾片網格用時，半寬、護欄取小的（上限比較低）。
  if (crease && inner === 'tuck') for (let i = 1; i < K; i++) {
    const B = sk.bones[bi[i]], op = bi[i - 1] * 6, IB = sk.invBind;
    const lx = IB[op] * ax[i] + IB[op + 2] * ay[i], ly = IB[op + 1] * ax[i] + IB[op + 3] * ay[i], ls = Math.sqrt(lx * lx + ly * ly);
    const H = Math.min(segH[(i - 1) * 2], segH[(i - 1) * 2 + 1]) * ls, G = gdA[i] * ls;
    if (!(ls > 1e-12) || !(H > 0)) continue;
    if (!(B.off[0] > 0) || H < B.off[0]) { B.off[0] = H; B.off[2] = lx / ls; B.off[3] = ly / ls; }
    if (!(B.off[1] > 0) || G < B.off[1]) B.off[1] = G;
  }
  Object.assign(mesh, { chain: bi, b0, b1, w, seg, side, ps, cap2, segB, segA, segG, segH, segS: new Float64Array(nseg * SEGF), scr: new Float64Array(36), crease,
    tuck: crease && inner === 'tuck', envelope: !crease && inner === 'clamp', smoothTuck: !crease && inner === 'tuck', inner,
    kv: !crease && inner === 'tuck' && nxC && mesh.rowCount * nxC === n ? new Float64Array(n * 4) : null, kf: !crease && inner === 'tuck' && nxC && mesh.rowCount * nxC === n ? new Int8Array(n) : null,
    guardU: gdA.length > 1 ? Math.max(...gdA.subarray(1)) : 0, mirrorFix: opts.mirrorFix !== false,
    miterLimit: opts.miterLimit != null ? opts.miterLimit : 1.4, weightStyle: style, bandU: band });
  return mesh;
}

// 平滑式「不需要任何內側處理」的最大彎角（弧度）：帶寬 band、內側半寬 halfWidth（同一個單位）。
//   平滑式每一列繞關節轉 t(s)·φ（t 是帶子裡的 smoothstep）。只有轉、沒有伸縮時，內側的點 (p, s) 轉完之後越過分界（角平分線）的條件是
//   φ·(½ − t(s)) > atan(|s|／p)；最危險的是 p＝半寬那一欄。所以上限＝min over 0 < v ≤ ½ 的 atan(v·band／halfWidth)／(1.5v − 2v³)（v＝|s|／band）。
//   v→0 時是 band／(1.5·halfWidth)（「帶長÷彎角＝中心線曲率半徑，小於半寬就穿過去」那個式子，smoothstep 中間的斜率是 1.5／band）；
//   v＝½ 時是 2·atan(band／2／halfWidth)（帶子兩頭的內角碰在一起）。比這個角度小的時候 inner:'tuck' 跟 inner:'fold' 的輸出一樣。
//   有伸縮（stretch、sx／sy）時不保證；這是給接畫面的人設關節上限的參考，不是硬上限。
export function smoothSafeBend(band, halfWidth) {
  if (!(halfWidth > 0)) return Math.PI;
  if (!(band > 0)) return 0;
  const f = (v) => Math.atan(v * band / halfWidth) / (1.5 * v - 2 * v * v * v);
  let best = f(0.5), bv = 0.5;
  for (let k = 1; k < 400; k++) { const v = (k / 400) * 0.5, y = f(v); if (y < best) { best = y; bv = v; } }
  let lo = Math.max(1e-9, bv - 0.5 / 400), hi = Math.min(0.5, bv + 0.5 / 400);
  for (let it = 0; it < 60; it++) { const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618; if (f(m1) < f(m2)) hi = m2; else lo = m1; }
  best = Math.min(best, f((lo + hi) / 2), band / (1.5 * halfWidth));
  return Math.min(best, Math.PI);
}
// 同上，直接用 autoWeights 算過的網格：第 j 個關節（0 起算，鏈上第 j+1 根骨頭的起點）、往哪個方向彎（sign＞0：逆時針、＜0：順時針、0：兩個方向取小的）。
//   摺痕式回 0（一彎就有內側收攏）；只有一根骨頭回 π。
export function smoothBendLimit(mesh, j = 0, sign = 0) {
  if (!mesh || !mesh.segH) throw new Error('skel2d: smoothBendLimit 要給 autoWeights 算過的網格');
  const nseg = mesh.segB.length >> 1;
  if (!(j >= 0 && j < nseg)) throw new Error('skel2d: smoothBendLimit 的關節編號超出範圍（0～' + (nseg - 1) + '）');
  if (mesh.segB[j * 2] === mesh.segB[j * 2 + 1]) return Math.PI;
  if (mesh.crease) return 0;
  const lp = smoothSafeBend(mesh.bandU, mesh.segH[j * 2]), ln = smoothSafeBend(mesh.bandU, mesh.segH[j * 2 + 1]);
  return sign > 0 ? lp : sign < 0 ? ln : Math.min(lp, ln);
}

// ================= 蒙皮（變形） =================
// skin(mesh, sk, out, stride = 2, offset = 0, bbox?)：把變形後的頂點寫進 out（out[offset + i*stride] 是第 i 點的 x、下一個是 y；stride 3 時第三個數不碰）。
// bbox 有給就寫 [minX, minY, maxX, maxY]。回 out。sk.update() 要先呼叫過。
// out 至少要 offset＋(n−1)×stride＋2 長，不夠就丟錯（不會默默只寫一部分）。out 不可以是 mesh.rest 本身（見檔頭「交給畫圖引擎」）。
// out、bbox 請一直用同一種型別的陣列（建議都是 Float32Array）：混著給一般陣列，V8 存數字時會改走通用的路，每格配置記憶體（量過）。
//
// 為什麼不用「線性混矩陣」：兩根骨頭的矩陣照權重相加，關節彎 θ 時權重 0.5 那一列會被拉向兩個方向的中間，寬度只剩 cos(θ/2)，
//   135° 時只剩 38%（細腰）。這裡改成「混角度」：
//   一對骨頭 (p, c)：先拿 p「不含這一格 stretch 變化」的蒙皮矩陣 K0（＝p 的 world·S(1, 靜止時的 stretch)·bind⁻¹），
//   在 K0 的空間裡（＝p 靜止時的座標系，只是跟著 p 轉、搬）看：
//     - p 自己的頂點：MS＝K0⁻¹·K_p（就是 p 這一格的 stretch，沿 p 的方向拉長；沒拉長時是單位矩陣）；
//     - c 的頂點：D＝K0⁻¹·K_c（實際上 MS、D 都用靜止矩陣和本地值直接組，不去反算 K0：根骨頭縮放正好是 0 時 K0 反不回來，這樣還是算得出極限），以 c 的靜止關節點 J 為中心拆成「位移、旋轉 φ、伸縮 P（對稱矩陣）」：D(v)＝J + δ_S + δ_o + R(φ)·P·(v−J)；
//       δ_S＝p 的 stretch 把關節推出去的量（MS(J)−J），δ_o＝其他原因（例如 c 的本地位置被改）。
//   權重 t 的點：J + δ_S + t·δ_o + R(tφ)·((1−t)·MS + t·P)·(v−J)，再套 K0（摺痕的 δ_o 另外攤，見下面「δ_o 的攤法」）。
//   t＝0 剛好等於 K_p·v、t＝1 剛好等於 K_c·v；中間是真的轉過去，橫切面的寬度不變。
//   把 p 的 stretch 拆出來是為了讓「轉」只剩真的關節角：不拆的話 stretch 會混進 φ 和 P，摺痕內側收攏的直線就算歪了（量過會翻面）。
//   φ 用骨頭本地角度的變化去對齊 2π（上一節靜止時是鏡像的話，本地角度在靜止空間裡是反著轉的，先乘 −1）。
//   關節角有上限：autoWeights 替鏈上第 2 根以後的骨頭設 maxBend（預設 170°），sk.update 把 rot 相對靜止的變化夾在 ±maxBend，
//   所以 φ 不會到 ±180°（那裡摺線的方向、尖角、內側收攏都會突然換邊：量過 179°→180° 一步跳 7～8 單位）。超過上限就停在上限。
// 摺痕的尖角：摺線那列轉一半，外側自然是圓的；真的摺紙外角會推到 1/cos(φ/2) 倍（135° 時 2.6 倍，像一根刺），
//   所以外側推 min(1/cos(φ/2), miterLimit) 倍，像畫線的 miterLimit。
// 摺痕的內側（inner:'tuck'，預設）：彎下去之後兩節的分界是內側那個角的角平分線（過關節）。每一節在自己的靜止座標裡
//   （以關節為原點，p＝橫向離軸多遠、s＝沿骨頭）都有一條直線 s＝k·p 會剛好落在分界上（k 把那一節自己的 stretch／縮放算進去；
//   兩節都只有轉的話就是 ∓|p|·tan(|φ|/2)）。越過這條線（在它和關節之間）的點沿自己那一欄滑回線上（只改 s、不改 p）；
//   線如果在那一欄的盡頭外面，整欄就收到「線和盡頭那一列的交點」（彎很大時內側整塊收成一點）。
//   摺線那一列（權重在 0、1 之間）的內側點直接放在分界上，離關節的距離照權重混「兩邊同一欄滑上來的點」的距離（φ→0 時剛好接上沒收攏時的寬度，
//   下一節 sx≠1 時過直線不會跳），也不超過兩邊盡頭的交點。
//   為什麼不會翻面：s' ＝ min(s, 上限(p)) 這種對映在同一欄裡保持先後（只會疊在一起、不會交錯），
//   而網格的每個三角形都有兩個點在同一欄，它的有號面積正比於「這兩點的 s 差 × 第三點跟這一欄的 p 差」，兩個都不會變號；
//   整欄收成一點的那幾欄，p 都收到交點（比沒收的欄更靠外側、或剛好一樣），所以也不變號。
//   最後套的 K0＝world_p·world_p(靜止)⁻¹：行列式的正負＝「現在是不是鏡像」跟「靜止時是不是鏡像」一不一樣。一樣（包括靜止時就鏡像、現在也鏡像）時是正的；
//   不一樣（例如轉身時把根骨頭 sx 設成 −1）時整片一起翻過來——所有三角形一起變號，那是整片鏡像，不是摺壞。
//   摺線那一列的內側點還要不越過上下護欄那一列同一欄的點：下一節 sx≠1 時兩節的伸縮不一樣，只照權重混距離的話，摺線列的點會被推到護欄列外面
//   （量過：小腿 sx 0.7、轉 30° 時面積比 −0.16）。條件是「落在分界上的那個 p′ ≤ max(|p|, 護欄寬／k)」，換成距離夾住；小角度時 護欄寬／k 很大，不起作用。
//   φ＝0 時什麼都不動。檢查檔量過（都是 −170°→170°）：只轉、加上一節 stretch 0.85～1.3、下一節 sx 0.7～1.3（每 0.5°）、sy 0.7～1.3、
//   下一節的本地位置偏移（範圍見檔頭「限制」）、3／4／5 節鏈整組斜 0～45°、零件斜放，都沒有翻面；下一節鏡像見檔頭「限制」。
//   D 裡有斜切（例如上一節的 sx≠sy 又傳下去）的極端情況沒有驗過。
//   inner:'fold' 時內側不處理：三角形會翻過去疊在一起，跟摺紙一樣，誰蓋誰看 index 的順序。
// δ_o 的攤法（只有摺痕）：摺線那一列和下一節整個平移 δ_o，上一節靠關節那一段從 δ_o 漸漸減到 0（剪切），不塞在護欄那幾 px 裡（塞進去會翻面）。
//   所以下一節的本地位置被改時，上一節靠關節那一段（長度見 S_LO 的說明，最多到那一欄上一節的盡頭）會跟著歪一點；δ_o＝0 時完全不動。
// 平滑式的內側（inner:'tuck'，預設）：每一列是一條直線（整列一起繞轉軸轉 tφ），彎得比「帶寬÷半寬」大時內側那幾列會互相穿過去
//   （量過：腿 60°、披風 24° 起翻面）。原理（極座標）：只轉不伸縮時，內側的點繞轉軸轉的角度 θ 沿著「離轉軸同樣遠的一圈」走過去要單調，
//   不單調的地方就是摺過頭了。分界（內側那個角的角平分線）把平面分成上一節那一半和下一節那一半：
//   (1) 每個點照舊算出整列一起轉的位置；上一節那邊（s ≤ 0）的點跑到分界的下一節那一側、或下一節那邊的點跑到上一節那一側時，
//       繞轉軸轉回分界上（離轉軸的距離不變）。同一圈上的角度變成 min(θ, 分界的角度)，還是單調的，所以不會翻面；而且只往分界收、不往裡縮，
//       所以每一列的寬度不比線性混矩陣窄（線性混矩陣把整列往中間拉，那一列會整列縮短）、關節那一列剛好在分界上（寬度 1.0）。
//       內側收到分界上像相框的斜角接縫：內側收成一個點或一小段，外側照樣攤開，不會伸進相鄰一節。
//   (2) 同一欄裡相鄰兩列可能一個收到分界上、一個還在分界外面一點（離散的格子，量過腿 −157° 起），中間的三角形就翻了。
//       所以有收過的網格再沿每一欄從遠到近走一趟：離分界的角度不超過比它遠的那一點（見 smoothColumns），min／max 是連續的，不會跳。
//   (3) 多節鏈：中間那一節靠另一頭的那一半歸另一對，但它也可能越過這一對的分界：每個點也拿去跟相鄰那一對的分界比（換到那一對的空間，見 nbClamp），
//       越過就轉回那條分界上；兩個關節往同一邊彎、兩條分界在片子裡相交時，夾在中間的點收到交點（中間那一節的內側本來就不存在）。
//   比 smoothSafeBend 算的角度小的時候什麼都不收，輸出跟 inner:'fold' 完全一樣；超過時才開始收，收的量從 0 連續長出來。
//   成本：每點多一次叉積（越過時多一次開根號）；量過約摺痕的 1.4～1.8 倍。
//   inner:'fold'＝舊行為（不收，內側會穿過去翻面）；inner:'clamp'＝上一輪的「每個點沿自己那一列夾到跟上下相鄰兩列的交點以內」
//   （不翻面但關節處內側收得太多：135° 時 0.71，比線性混矩陣的 0.74 還窄；而且慢 5～10 倍）。
//   姿勢時下一節鏡像的那一對：不混、不收，見檔頭「限制」。
//
// 每一對骨頭在 mesh.segS 裡的暫存（SEGF 個數）：各欄位的位置見檔案前面的 S_JX … S_LO 常數。
export function skin(mesh, sk, out, stride = 2, offset = 0, bbox) {
  const n = mesh.n;
  if (out === mesh.rest) outIsRest();
  if (!(out.length >= offset + (n - 1) * stride + 2)) outTooShort(out.length, offset + (n - 1) * stride + 2);
  setupPairs(mesh, sk);
  if (mesh.crease) skinCrease(mesh, sk, out, stride, offset);
  else if (mesh.envelope === true && mesh.segB[0] !== mesh.segB[1]) skinEnvelope(mesh, out, stride, offset);
  else skinSmooth(mesh, sk, out, stride, offset, mesh.smoothTuck === true);
  if (bbox) { bbox[0] = BB[0]; bbox[1] = BB[1]; bbox[2] = BB[2]; bbox[3] = BB[3]; }
  return out;
}

// 每一對骨頭這一格的暫存（寫進 mesh.segS，各欄位見檔案前面的 S_JX … 常數）。skin 的第一步。
function setupPairs(mesh, sk) {
  const K = sk.skinM, B = sk.bind, Wd = sk.world, IB = sk.invBind, bones = sk.bones;
  // 熱路徑裡不用 Math.hypot：V8 不會把它展開，每次呼叫都把參數裝箱（量過會每格配置）。
  // ×1：先轉成純浮點數。直接用物件欄位的值，V8 最佳化後在「? :」裡會把它留成要裝箱的值，每格配置一個數字（量過：每格 16 bytes）
  const segB = mesh.segB, segA = mesh.segA, segG = mesh.segG, S = mesh.segS, X6 = mesh.scr, nseg = segB.length >> 1, limit = mesh.miterLimit * 1, mirrorFix = mesh.mirrorFix === true;
  let g0 = 1, g1 = 0, g2 = 0, g3 = 1, g4 = 0, g5 = 0;                   // G（見 S_G）：第一對是單位矩陣，之後每一對＝上一對的 G·D·F
  for (let j = 0; j < nseg; j++) {
    const p = segB[j * 2], c = segB[j * 2 + 1], o = j * SEGF, op = p * 6, oc = c * 6;
    S[o + S_G] = g0; S[o + S_G + 1] = g1; S[o + S_G + 2] = g2; S[o + S_G + 3] = g3; S[o + S_G + 4] = g4; S[o + S_G + 5] = g5;
    const Jx = B[oc + 4], Jy = B[oc + 5], ax = segA[j * 2], ay = segA[j * 2 + 1];
    S[o + S_JX] = Jx; S[o + S_JY] = Jy; S[o + S_GD] = segG ? segG[j] * 1 : 0;
    // K0＝world_p·S(1, stretch0)·invBind_p
    const BP = bones[p], st0 = BP.stretch0 * 1;
    const wa = Wd[op], wb = Wd[op + 1], wc = Wd[op + 2] * st0, wdd = Wd[op + 3] * st0, wx = Wd[op + 4], wy = Wd[op + 5];
    const ia2 = IB[op], ib2 = IB[op + 1], ic2 = IB[op + 2], id2 = IB[op + 3], ix2 = IB[op + 4], iy2 = IB[op + 5];
    S[o + S_K0] = wa * ia2 + wc * ib2; S[o + S_K0 + 1] = wb * ia2 + wdd * ib2; S[o + S_K0 + 2] = wa * ic2 + wc * id2; S[o + S_K0 + 3] = wb * ic2 + wdd * id2;
    S[o + S_K0 + 4] = wa * ix2 + wc * iy2 + wx; S[o + S_K0 + 5] = wb * ix2 + wdd * iy2 + wy;
    if (p === c) {                                                       // 只有一根：不混，整片跟著它
      for (let q = S_DSX; q < S_K0; q++) S[o + q] = 0;
      S[o + S_P00] = 1; S[o + S_P11] = 1; S[o + S_MITER] = 1;
      for (let q = 0; q < 6; q++) S[o + S_K0 + q] = K[op + q];
      S[o + S_M00] = 1; S[o + S_M01] = 0; S[o + S_M10] = 0; S[o + S_M11] = 1;
      for (let q = S_KP; q < SEGF; q++) S[o + q] = 0;
      S[o + S_CPHI] = 1;
      continue;
    }
    // MS＝K0⁻¹·K_p 和 D＝K0⁻¹·K_c 都不去反算「現在的」矩陣（縮放是 0 時反不回來），改用靜止矩陣和本地值直接組：
    //   MS＝bind_p·S(1, stretch/stretch0)·invBind_p；D＝W_p0·L_c·S(1, stretch_c)·invBind_c，W_p0＝bind_p·S(1, 1/stretch0)、L_c＝c 現在的本地矩陣（關節位置照 p 的 stretch 推出去）
    const ba = B[op], bb = B[op + 1], bc = B[op + 2], bd = B[op + 3], rr = BP.stretch * 1 / st0;
    X6[0] = ba; X6[1] = bb; X6[2] = bc * rr; X6[3] = bd * rr; X6[4] = B[op + 4]; X6[5] = B[op + 5];
    mul6(X6, 6, X6, 0, IB, op);
    const CB = bones[c], rc = effRot(CB), csc = Math.cos(rc), snc = Math.sin(rc), csx = CB.sx * 1, csy = CB.sy * CB.stretch;
    X6[12] = ba; X6[13] = bb; X6[14] = bc / st0; X6[15] = bd / st0; X6[16] = B[op + 4]; X6[17] = B[op + 5];
    X6[18] = csc * csx; X6[19] = snc * csx; X6[20] = -snc * csy; X6[21] = csc * csy; X6[22] = CB.x * 1; X6[23] = CB.y * BP.stretch;
    mul6(X6, 24, X6, 12, X6, 18);
    mul6(X6, 30, X6, 24, IB, oc);
    const ma = X6[6], mb = X6[7], mc = X6[8], md = X6[9], mx = X6[10], my = X6[11];
    S[o + S_M00] = ma; S[o + S_M01] = mc; S[o + S_M10] = mb; S[o + S_M11] = md;     // 存成 [m00 m01; m10 m11]
    const dSx = ma * Jx + mc * Jy + mx - Jx, dSy = mb * Jx + md * Jy + my - Jy;
    S[o + S_DSX] = dSx; S[o + S_DSY] = dSy;
    const Da = X6[30], Db = X6[31], Dc = X6[32], Dd = X6[33], Dx = X6[34], Dy = X6[35];
    {
      // 下一對的 G＝G·D·F，F＝bind_c·S(1, stretch0_c／stretch_c)·invBind_c（把 c 這一格的 stretch 拿掉：下一對的靜止空間不含它）
      const rf = CB.stretch * 1 !== 0 ? CB.stretch0 / CB.stretch : 1;
      X6[0] = B[oc]; X6[1] = B[oc + 1]; X6[2] = B[oc + 2] * rf; X6[3] = B[oc + 3] * rf; X6[4] = B[oc + 4]; X6[5] = B[oc + 5];
      mul6(X6, 12, X6, 0, IB, oc);                                      // F
      mul6(X6, 18, X6, 30, X6, 12);                                     // D·F
      const h0 = X6[18], h1 = X6[19], h2 = X6[20], h3 = X6[21], h4 = X6[22], h5 = X6[23];
      for (let q = 0; q < 6; q++) S[o + S_H + q] = X6[18 + q];
      S[o + S_HV] = inv(S, o + S_HI, X6, 18) ? 1 : 0;
      const n0 = g0 * h0 + g2 * h1, n1 = g1 * h0 + g3 * h1, n2 = g0 * h2 + g2 * h3, n3 = g1 * h2 + g3 * h3;
      g4 = g0 * h4 + g2 * h5 + g4; g5 = g1 * h4 + g3 * h5 + g5; g0 = n0; g1 = n1; g2 = n2; g3 = n3;
    }
    S[o + S_DOX] = Da * Jx + Dc * Jy + Dx - Jx - dSx; S[o + S_DOY] = Db * Jx + Dd * Jy + Dy - Jy - dSy;
    const nx = -ay, ny = ax;
    // 旋轉：2×2 的極分解 A＝R(φ)·P。φ 用「c 的本地角度變化」去對齊 2π；W_p0 是鏡像（行列式 < 0）時，本地角度在靜止空間裡是反方向轉的，要乘 −1
    const sgnB = mirrorFix && (ba * bd - bb * bc) * st0 < 0 ? -1 : 1;
    const hint = sgnB * (rc - CB.rot0 * 1);
    // 下一節這一格是鏡像（D 的行列式 < 0：c 的縮放正負跟靜止時相反）：極分解的旋轉部分沒有定義（atan2 吃到兩個接近 0 的數，角度亂跳、出尖刺）。
    //   改成先把 D 乘上一個鏡射 M（沿骨頭方向 a 的鏡射、或沿法線 n 的鏡射，挑轉角比較接近 c 本地角度變化的那個）再拆角度，P＝R(−φ)·D 照算（含鏡像）。
    //   這一對不做尖角、不做內側收攏（內外側在鏡像之後對調了）：見檔頭「限制」。
    const mir = Da * Dd - Db * Dc < 0;
    let phi;
    if (!mir) { phi = Math.atan2(Db - Dc, Da + Dd); phi += TAU * Math.round((hint - phi) / TAU); }
    else {
      let ex = nx, ey = ny, best = 0;
      for (let m = 0; m < 2; m++) {
        const Dex = Da * ex + Dc * ey, Dey = Db * ex + Dd * ey;       // D·e；D·M＝D − 2(D·e)eᵀ
        const ea = Da - 2 * Dex * ex, eb = Db - 2 * Dey * ex, ec = Dc - 2 * Dex * ey, ed = Dd - 2 * Dey * ey;
        let f = Math.atan2(eb - ec, ea + ed); f += TAU * Math.round((hint - f) / TAU);
        if (m === 0 || Math.abs(f - hint) < Math.abs(best - hint)) best = f;
        ex = ax; ey = ay;
      }
      phi = best;
    }
    const cs = Math.cos(phi), sn = Math.sin(phi);
    S[o + S_PHI] = phi; S[o + S_CPHI] = cs; S[o + S_SPHI] = sn; S[o + S_MIR] = mir ? 1 : 0;
    const P00 = cs * Da + sn * Db, P01 = cs * Dc + sn * Dd, P10 = -sn * Da + cs * Db, P11 = -sn * Dc + cs * Dd;      // P＝R(−φ)·A
    S[o + S_P00] = P00; S[o + S_P01] = P01; S[o + S_P10] = P10; S[o + S_P11] = P11;
    const ch = Math.cos(phi / 2);
    S[o + S_MITER] = mir ? 1 : ch > 1e-9 ? Math.min(1 / ch, limit) : limit;       // 尖角倍數 min(1/cos(φ/2), limit)
    // 內側收攏用：分界（內側那個角的角平分線）的方向 d，以及兩節各自「靜止座標裡哪一條直線會落在分界上」：s＝kP·p（上一節）、s＝kC·p（下一節），
    //   落上去之後離關節多遠＝|p|·LP／|p|·LC。上一節看的是 MS·(p n + s a)，下一節看的是 R(φ)·P·(p n + s a)，所以兩邊各自的伸縮都算進去了。
    const Mnx = ma * nx + mc * ny, Mny = mb * nx + md * ny, Max = ma * ax + mc * ay, May = mb * ax + md * ay;      // MS·n、MS·a
    const Pnx = P00 * nx + P01 * ny, Pny = P10 * nx + P11 * ny, Pax = P00 * ax + P01 * ay, Pay = P10 * ax + P11 * ay;      // P·n、P·a
    const cax = cs * Pax - sn * Pay, cay = sn * Pax + cs * Pay, lc = Math.sqrt(cax * cax + cay * cay), lm = Math.sqrt(Max * Max + May * May);
    const cux = lc > 1e-12 ? cax / lc : 0, cuy = lc > 1e-12 ? cay / lc : 0;
    let dx = cux - (lm > 1e-12 ? Max / lm : 0), dy = cuy - (lm > 1e-12 ? May / lm : 0);
    const dl = Math.sqrt(dx * dx + dy * dy);
    for (let q = S_KP; q < S_G; q++) S[o + q] = 0;
    S[o + S_SIG] = 0;
    if (dl > 1e-9 && !mir) {
      dx /= dl; dy /= dl;
      S[o + S_DX] = dx; S[o + S_DY] = dy;
      // 平滑式內側：下一節那一半在分界的哪一邊（d × 下一節的方向 的正負；0＝這一格不收）
      const sg = dx * cuy - dy * cux;
      S[o + S_SIG] = sg > 1e-9 ? 1 : sg < -1e-9 ? -1 : 0;
      const gx = cs * dx + sn * dy, gy = -sn * dx + cs * dy;          // R(−φ)·d：下一節轉回去之前的座標裡的分界方向
      const cPa = dx * May - dy * Max, cCa = gx * Pay - gy * Pax;
      if (Math.abs(cPa) > 1e-12 && Math.abs(cCa) > 1e-12) {
        const kP = -(dx * Mny - dy * Mnx) / cPa, kC = -(gx * Pny - gy * Pnx) / cCa;
        const lx = Mnx + kP * Max, ly = Mny + kP * May, mx2 = Pnx + kC * Pax, my2 = Pny + kC * Pay;
        S[o + S_KP] = kP; S[o + S_KC] = kC; S[o + S_LP] = Math.sqrt(lx * lx + ly * ly); S[o + S_LC] = Math.sqrt(mx2 * mx2 + my2 * my2);
      }
    }
    // δ_o（例如下一節的本地位置被改）的攤法（只有摺痕）：摺線那一列和下一節整個平移 δ_o，上一節靠關節那一段從 δ_o 漸漸減到 0（剪切），
    //   不在護欄那一小段裡硬塞（護欄只有幾 px，δ_o 沿骨頭方向的分量一超過它，三角形就翻面）。
    //   攤開的長度 LO＝2·(|δ_o·a|＋|kP|·|δ_o·n|)＋護欄寬：剪切的行列式＝1＋(δ_o 沿梯度的分量)／LO ≥ 1/2，不會翻面；每個點再夾到它那一欄上一節的盡頭（見 skinCrease）。
    const dOx = S[o + S_DOX], dOy = S[o + S_DOY], dOa = dOx * ax + dOy * ay, dOn = dOx * nx + dOy * ny;
    S[o + S_LO] = dOx * dOx + dOy * dOy > 1e-24 ? 2 * ((dOa < 0 ? -dOa : dOa) + Math.abs(S[o + S_KP]) * (dOn < 0 ? -dOn : dOn)) + mesh.guardU * 1 : 0;
  }
}

// 摺痕的頂點迴圈（inner:'tuck'／'fold'）。外框寫進 BB。
function skinCrease(mesh, sk, out, stride, offset) {
  const K = sk.skinM, S = mesh.segS, segA = mesh.segA, n = mesh.n;
  const rest = mesh.rest, w = mesh.w, seg = mesh.seg, side = mesh.side, b1 = mesh.b1, tuck = mesh.tuck === true, ps = mesh.ps, cap2 = mesh.cap2;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  // cos／sin 很貴（量過一次約 40 ns，比一個頂點其他的計算加起來還多）。同一列的點權重一樣（摺痕全是 0.5、平滑是一列一個值），記住上一次的就好
  let lastT = -1, lastO = -1, tc = 1, ts = 0;
  for (let i = 0; i < n; i++) {
    let x = rest[i * 2], y = rest[i * 2 + 1];
    const o = seg[i] * SEGF, sa = seg[i] * 2, ax = segA[sa], ay = segA[sa + 1], phi = S[o + S_PHI];
    let t = w[i * 2 + 1];
    if (t > 0 && t < 1 && S[o + S_MIR] !== 0) t = t > 0.5 ? 1 : 0;      // 下一節鏡像：不混，硬切（見檔頭「限制」）
    const sgn = side[i], inner = tuck && sgn * phi > 0 && S[o + S_LP] > 0;
    let X, Y;
    if (t >= 1) {                                                        // 完全跟著下一根
      if (inner) {                                                       // 內側：在它自己轉之前的座標裡，越過分界的沿這一欄滑回來
        const pv = ps[i * 2], sv = ps[i * 2 + 1], end = cap2[i * 2 + 1], kC = S[o + S_KC], sl = kC * pv;
        if (sl >= end) { const ds = end - sv, dp = end / kC - pv; x += ax * ds - ay * dp; y += ay * ds + ax * dp; }      // 分界在盡頭外：整欄收到交點
        else if (sv < sl) { const ds = sl - sv; x += ax * ds; y += ay * ds; }                                          // 越過分界：沿這一欄滑回來
      }
      const oc = b1[i] * 6;
      X = K[oc] * x + K[oc + 2] * y + K[oc + 4]; Y = K[oc + 1] * x + K[oc + 3] * y + K[oc + 5];
    } else {
      const ux = x - S[o + S_JX], uy = y - S[o + S_JY];
      let rx, ry;
      if (t <= 0) {                                                      // 完全跟著上一根：MS·u（p 自己的 stretch）
        let vx = ux, vy = uy;
        if (inner) {                                                     // 內側：越過分界的沿這一欄滑回來（靜止座標裡算）
          const pv = ps[i * 2], sv = ps[i * 2 + 1], end = cap2[i * 2], kP = S[o + S_KP], sl = kP * pv;
          if (sl <= end) { const ds = end - sv, dp = end / kP - pv; vx += ax * ds - ay * dp; vy += ay * ds + ax * dp; }
          else if (sv > sl) { const ds = sl - sv; vx += ax * ds; vy += ay * ds; }
        }
        rx = S[o + S_M00] * vx + S[o + S_M01] * vy + S[o + S_DSX]; ry = S[o + S_M10] * vx + S[o + S_M11] * vy + S[o + S_DSY];
        const LO = S[o + S_LO];
        if (LO > 0) {                                                    // δ_o 從關節往上攤開：r＝1＋(到「落在分界上的那條線」的距離)／LO，夾在 0–1
          const pv = ps[i * 2], sv2 = (vx - ux) * ax + (vy - uy) * ay + ps[i * 2 + 1], pv2 = pv + (vy - uy) * ax - (vx - ux) * ay;
          const lim = -cap2[i * 2], L = LO < lim ? LO : lim > 1e-9 ? lim : 1e-9;
          const ref = inner ? S[o + S_KP] * pv2 : 0, r = 1 + (sv2 - (ref < 0 ? ref : 0)) / L;
          const rr = r < 0 ? 0 : r > 1 ? 1 : r;
          rx += rr * S[o + S_DOX]; ry += rr * S[o + S_DOY];
        }
      } else {                                                           // 摺線那幾列：混角度
        if (inner) {
          // 內側：直接放在分界上。離關節的距離 λ 照權重混「兩邊同一欄滑上來的點」的距離（φ→0 時剛好接上沒收攏時的混合寬度，下一節 sx≠1 時過直線不跳），
          //   再夾到兩個上限以內：
          //   (1) 兩邊盡頭的交點（cP、cC）；
          //   (2) 不越過上下護欄那一列在同一欄的點（不然夾在中間的三角形翻面）：在下一節自己的座標裡，摺線列的點落在分界線上的 (p′, kC·p′)，
          //       跟護欄列 (|p|, g)、(相鄰欄) 組成的三角形不翻面的條件是 p′ ≤ max(|p|, g／kC)（護欄點還沒收上來時看 g／kC，收上來了看 |p|），
          //       換成距離就是 λ ≤ LC·max(|p|, g／kC)；上一節那邊同理（LP、kP）。小角度時 g／k 很大，這一條不起作用，所以過直線不跳。
          const pv = ps[i * 2], ap = pv < 0 ? -pv : pv, kP = S[o + S_KP], kC = S[o + S_KC], LP = S[o + S_LP], LC = S[o + S_LC];
          let lam = ap * (LP + t * (LC - LP));
          const lp = (cap2[i * 2] / kP) * LP, lc2 = (cap2[i * 2 + 1] / kC) * LC, cP = lp < 0 ? -lp : lp, cC = lc2 < 0 ? -lc2 : lc2;
          if (cP < lam) lam = cP;
          if (cC < lam) lam = cC;
          const g = S[o + S_GD], akP = kP < 0 ? -kP : kP, akC = kC < 0 ? -kC : kC;
          if (akP > 1e-12) { const q = g / akP, b = LP * (ap > q ? ap : q); if (b < lam) lam = b; }
          if (akC > 1e-12) { const q = g / akC, b = LC * (ap > q ? ap : q); if (b < lam) lam = b; }
          rx = lam * S[o + S_DX]; ry = lam * S[o + S_DY];
        } else {
          const mx = S[o + S_M00] * ux + S[o + S_M01] * uy, my = S[o + S_M10] * ux + S[o + S_M11] * uy;
          const px = S[o + S_P00] * ux + S[o + S_P01] * uy, py = S[o + S_P10] * ux + S[o + S_P11] * uy;
          const qx = mx + t * (px - mx), qy = my + t * (py - my);
          if (t !== lastT || o !== lastO) { const a = t * phi; tc = Math.cos(a); ts = Math.sin(a); lastT = t; lastO = o; }
          rx = tc * qx - ts * qy; ry = ts * qx + tc * qy;
        }
        if (sgn * phi < 0) {                                             // 外側：推成尖角（摺線那列推滿、往護欄遞減到 1）
          const g = 1 + (S[o + S_MITER] - 1) * (1 - Math.abs(2 * t - 1));
          rx *= g; ry *= g;
        }
        rx += S[o + S_DSX] + S[o + S_DOX]; ry += S[o + S_DSY] + S[o + S_DOY];      // 摺線那一列整個跟著 δ_o（上一節那邊攤開，見 S_LO）
      }
      x = S[o + S_JX] + rx; y = S[o + S_JY] + ry;
      X = S[o + S_K0] * x + S[o + S_K0 + 2] * y + S[o + S_K0 + 4]; Y = S[o + S_K0 + 1] * x + S[o + S_K0 + 3] * y + S[o + S_K0 + 5];
    }
    const at = offset + i * stride;
    out[at] = X; out[at + 1] = Y;
    if (X < minX) minX = X; if (X > maxX) maxX = X;
    if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
  }
  BB[0] = minX; BB[1] = minY; BB[2] = maxX; BB[3] = maxY;
}

// 平滑式的頂點迴圈。clampOn＝false 是 inner:'fold'（每一列整列一起轉，不處理內側）；true 是 inner:'tuck'（預設，見 skin 的說明「平滑式的內側」）。
function skinSmooth(mesh, sk, out, stride, offset, clampOn) {
  const K = sk.skinM, S = mesh.segS, n = mesh.n, nseg = mesh.segB.length >> 1, segA = mesh.segA;
  const rest = mesh.rest, w = mesh.w, seg = mesh.seg, side = mesh.side, b1 = mesh.b1, ps = mesh.ps, kv = mesh.kv, kf = mesh.kf;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let lastT = -1, lastO = -1, tc = 1, ts = 0, any = false;
  for (let i = 0; i < n; i++) {
    let x = rest[i * 2], y = rest[i * 2 + 1];
    if (kf) kf[i] = 0;
    const xr = x, yr = y, j = seg[i], o = j * SEGF, phi = S[o + S_PHI], sig = S[o + S_SIG];
    let t = w[i * 2 + 1];
    if (t > 0 && t < 1 && S[o + S_MIR] !== 0) t = t > 0.5 ? 1 : 0;      // 下一節鏡像：不混，硬切（見檔頭「限制」）
    const inner = clampOn && side[i] * phi > 0 && sig !== 0;
    let X, Y, oo = o;
    if (t >= 1 && !inner && !clampOn) {                                  // 完全跟著下一根（inner:'fold'）
      const oc = b1[i] * 6;
      X = K[oc] * x + K[oc + 2] * y + K[oc + 4]; Y = K[oc + 1] * x + K[oc + 3] * y + K[oc + 5];
    } else {
      const ux = x - S[o + S_JX], uy = y - S[o + S_JY];
      let rx, ry, ox, oy;                                                // r＝轉過的部分（相對於轉軸），o＝轉軸離關節的位移
      if (t <= 0) {                                                      // 完全跟著上一根：MS·u
        rx = S[o + S_M00] * ux + S[o + S_M01] * uy; ry = S[o + S_M10] * ux + S[o + S_M11] * uy;
        ox = S[o + S_DSX]; oy = S[o + S_DSY];
      } else if (t >= 1) {                                               // 完全跟著下一根：R(φ)·P·u（跟 K_c·v 是同一個點，這裡要拆開才收得了）
        const px = S[o + S_P00] * ux + S[o + S_P01] * uy, py = S[o + S_P10] * ux + S[o + S_P11] * uy, c = S[o + S_CPHI], s = S[o + S_SPHI];
        rx = c * px - s * py; ry = s * px + c * py;
        ox = S[o + S_DSX] + S[o + S_DOX]; oy = S[o + S_DSY] + S[o + S_DOY];
      } else {                                                           // 帶子裡：混角度
        const mx = S[o + S_M00] * ux + S[o + S_M01] * uy, my = S[o + S_M10] * ux + S[o + S_M11] * uy;
        const px = S[o + S_P00] * ux + S[o + S_P01] * uy, py = S[o + S_P10] * ux + S[o + S_P11] * uy;
        const qx = mx + t * (px - mx), qy = my + t * (py - my);
        if (t !== lastT || o !== lastO) { const a = t * phi; tc = Math.cos(a); ts = Math.sin(a); lastT = t; lastO = o; }
        rx = tc * qx - ts * qy; ry = ts * qx + tc * qy;
        ox = S[o + S_DSX] + t * S[o + S_DOX]; oy = S[o + S_DSY] + t * S[o + S_DOY];
      }
      if (inner) {
        // 越過分界（內側那個角的角平分線，過轉軸）的點，繞轉軸轉回分界上（離轉軸的距離不變）。上一節那邊（s ≤ 0）的點不可以跑到下一節那一半，反之亦然。
        const dx = S[o + S_DX], dy = S[o + S_DY], cr = (dx * ry - dy * rx) * sig, par = ps[i * 2 + 1] <= 0;
        if (par ? cr > 0 : cr < 0) { const L = Math.sqrt(rx * rx + ry * ry); rx = L * dx; ry = L * dy; any = true; }
        if (kf) { kf[i] = par ? 2 : 1; const q = i * 4; kv[q] = S[o + S_JX] + ox; kv[q + 1] = S[o + S_JY] + oy; kv[q + 2] = rx; kv[q + 3] = ry; }
      }
      x = S[o + S_JX] + (rx + ox); y = S[o + S_JY] + (ry + oy);
      // 多節鏈：相鄰關節的分界也要守（中間那一節靠另一頭的那一半歸另一對，但它也可能越過這一對的分界）
      if (clampOn && nseg > 1) {
        const sa = j * 2;
        const ax = segA[sa], ay = segA[sa + 1];
        NI[0] = x; NI[1] = y; NI[2] = xr; NI[3] = yr; NI[4] = ax; NI[5] = ay; NI[6] = ox; NI[7] = oy;
        if ((j + 1 < nseg && nbClamp(S, o, o + SEGF, true, inner))
          || (j > 0 && nbClamp(S, o, o - SEGF, false, inner))) { x = NB[0]; y = NB[1]; oo = NB[2]; if (kf) kf[i] = 3; any = true; }
      }
      X = S[oo + S_K0] * x + S[oo + S_K0 + 2] * y + S[oo + S_K0 + 4]; Y = S[oo + S_K0 + 1] * x + S[oo + S_K0 + 3] * y + S[oo + S_K0 + 5];
    }
    const at = offset + i * stride;
    out[at] = X; out[at + 1] = Y;
    if (X < minX) minX = X; if (X > maxX) maxX = X;
    if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
  }
  BB[0] = minX; BB[1] = minY; BB[2] = maxX; BB[3] = maxY;
  if (any && kf) smoothColumns(mesh, out, stride, offset);
}
// 平滑式內側的第二步（這一格有點被收過才做）：同一欄裡，離關節越遠的點要越「靠自己那一節」。
//   只看每個點自己收過之後的位置的話，相鄰兩列可能一個收到分界上、一個還在分界外面一點（量過：腿 −157° 起、
//   小腿那邊靠軸的一欄，下面那列先收上去、上面那列還沒），中間的三角形就翻了。
//   所以每一欄沿著「從遠到近」走：下一節那邊每個點離分界的角度（τ＝tan(角度/2)，往下一節那一半為正）不超過比它遠的那一點的；
//   上一節那邊反過來（不小於）。取 min／max 是連續的，所以不會跳。改過的點繞自己的轉軸轉到那個角度（離轉軸的距離不變）。
function smoothColumns(mesh, out, stride, offset) {
  const S = mesh.segS, seg = mesh.seg, kv = mesh.kv, kf = mesh.kf, nx = mesh.cols + 1, rows = mesh.rowCount | 0;
  for (let c = 0; c < nx; c++) {
    for (let pass = 0; pass < 2; pass++) {                              // 0：下一節那邊，從下往上；1：上一節那邊，從上往下
      const code = pass === 0 ? 1 : 2;
      let run = pass === 0 ? Infinity : -Infinity, lastSeg = -1;
      for (let k = 0; k < rows; k++) {
        const r = pass === 0 ? rows - 1 - k : k, i = r * nx + c;
        if (kf[i] !== code) { run = pass === 0 ? Infinity : -Infinity; continue; }
        const o = seg[i] * SEGF;
        if (seg[i] !== lastSeg) { lastSeg = seg[i]; run = pass === 0 ? Infinity : -Infinity; }
        const q = i * 4, wx = kv[q + 2], wy = kv[q + 3], dx = S[o + S_DX], dy = S[o + S_DY], sig = S[o + S_SIG];
        const L = Math.sqrt(wx * wx + wy * wy), den = L + dx * wx + dy * wy;
        if (!(L > 1e-12) || !(den > 1e-12 * L)) continue;
        const tau = (dx * wy - dy * wx) * sig / den;
        if (pass === 0 ? tau <= run : tau >= run) { run = tau; continue; }
        const t2 = run * run, cc = (1 - t2) / (1 + t2), ss = 2 * run / (1 + t2) * sig;
        const nxv = L * (cc * dx - ss * dy), nyv = L * (cc * dy + ss * dx);
        const x = kv[q] + nxv, y = kv[q + 1] + nyv, at = offset + i * stride;
        out[at] = S[o + S_K0] * x + S[o + S_K0 + 2] * y + S[o + S_K0 + 4]; out[at + 1] = S[o + S_K0 + 1] * x + S[o + S_K0 + 3] * y + S[o + S_K0 + 5];
      }
    }
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0, n = mesh.n; i < n; i++) {
    const X = out[offset + i * stride], Y = out[offset + i * stride + 1];
    if (X < minX) minX = X; if (X > maxX) maxX = X;
    if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
  }
  BB[0] = minX; BB[1] = minY; BB[2] = maxX; BB[3] = maxY;
}
// 平滑式跨對收內側：靜止空間 o 裡的點 (x, y)（rest 是 (xr, yr)）換到相鄰那一對 oN 的靜止空間，越過 oN 的分界就繞它的轉軸轉回分界上。
//   toNext＝true：oN 是下一對，這一點在它的上一節那邊（用 H⁻¹ 換過去）；false：oN 是上一對，這一點在它的下一節那邊（用 oN 的 H 換過去）。
//   收到 oN 的分界上之後如果反過來越過自己這一對的分界（兩個關節的內側收攏區疊在一起），就放在兩條分界的交點（內側收成一點）。
//   兩對共用的那一節：oN 是上一對時是這一對的上一節、oN 是下一對時是這一對的下一節，收過去的點要留在自己分界的那一邊。
//   有收的話寫 NB＝[x, y, oN] 回 true。輸入放在 NI＝[x, y, 靜止 x, 靜止 y, 骨頭方向 ax, ay, 轉軸位移 ox, oy]；ownInner＝在自己那一對的內側。
function nbClamp(S, o, oN, toNext, ownInner) {
  const ownParent = !toNext, x = NI[0], y = NI[1], xr = NI[2], yr = NI[3], ax = NI[4], ay = NI[5], ox = NI[6], oy = NI[7];
  const phiN = S[oN + S_PHI], sigN = S[oN + S_SIG];
  if (sigN === 0) return false;
  const JxN = S[oN + S_JX], JyN = S[oN + S_JY], pN = -(xr - JxN) * ay + (yr - JyN) * ax;
  if (!(pN * phiN > 1e-9)) return false;                                // 不在那個關節的內側
  let h, Ox, Oy;
  if (toNext) { if (S[o + S_HV] !== 1) return false; h = o + S_HI; Ox = S[oN + S_DSX]; Oy = S[oN + S_DSY]; }
  else { h = oN + S_H; Ox = S[oN + S_DSX] + S[oN + S_DOX]; Oy = S[oN + S_DSY] + S[oN + S_DOY]; }
  const m0 = S[h], m1 = S[h + 1], m2 = S[h + 2], m3 = S[h + 3], m4 = S[h + 4], m5 = S[h + 5];
  const qx = m0 * x + m2 * y + m4, qy = m1 * x + m3 * y + m5;
  const wx = qx - JxN - Ox, wy = qy - JyN - Oy, dx = S[oN + S_DX], dy = S[oN + S_DY], cr = (dx * wy - dy * wx) * sigN;
  if (toNext ? !(cr > 0) : !(cr < 0)) return false;
  const L = Math.sqrt(wx * wx + wy * wy), Pnx = JxN + Ox, Pny = JyN + Oy;
  let X = Pnx + L * dx, Y = Pny + L * dy;
  if (ownInner) {
    // 自己那一對的分界（轉軸 P、方向 d、「對的那一邊」的參考方向 r），換到 oN 的空間
    const Px = S[o + S_JX] + ox, Py = S[o + S_JY] + oy, d0x = S[o + S_DX], d0y = S[o + S_DY];
    let rx, ry;
    if (ownParent) { rx = -(S[o + S_M00] * ax + S[o + S_M01] * ay); ry = -(S[o + S_M10] * ax + S[o + S_M11] * ay); }
    else { const pax = S[o + S_P00] * ax + S[o + S_P01] * ay, pay = S[o + S_P10] * ax + S[o + S_P11] * ay, c = S[o + S_CPHI], s = S[o + S_SPHI]; rx = c * pax - s * pay; ry = s * pax + c * pay; }
    const P2x = m0 * Px + m2 * Py + m4, P2y = m1 * Px + m3 * Py + m5, e0x = m0 * d0x + m2 * d0y, e0y = m1 * d0x + m3 * d0y, r2x = m0 * rx + m2 * ry, r2y = m1 * rx + m3 * ry;
    const sRef = e0x * r2y - e0y * r2x, sQ = e0x * (Y - P2y) - e0y * (X - P2x);
    if (sRef * sQ < 0) {                                                 // 越過自己的分界：放在兩條分界的交點
      const den = e0x * dy - e0y * dx;
      if (den * den > 1e-18 * (e0x * e0x + e0y * e0y)) { const mu = ((Pnx - P2x) * dy - (Pny - P2y) * dx) / den; X = P2x + mu * e0x; Y = P2y + mu * e0y; }
    }
  }
  NB[0] = X; NB[1] = Y; NB[2] = oN;
  return true;
}

// 平滑式 inner:'clamp'（上一輪的做法，留成選項）：每個點沿自己那一列夾到跟上下兩列的交點以內。
function skinEnvelope(mesh, out, stride, offset) {
  const S = mesh.segS, seg = mesh.seg, ps = mesh.ps, n = mesh.n, gnx = mesh.cols + 1, grc = mesh.rowCount | 0;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    envLine(mesh, S, i, LN, 0);
    let q = ps[i * 2];
    const r = (i / gnx) | 0;
    if (r > 0) { envLine(mesh, S, i - gnx, LN, 4); q = envClamp(q, LN); }
    if (r < grc - 1) { envLine(mesh, S, i + gnx, LN, 4); q = envClamp(q, LN); }
    const lx = LN[8] + q * LN[10], ly = LN[9] + q * LN[11], k0 = seg[i] * SEGF + S_K0;
    const X = S[k0] * lx + S[k0 + 2] * ly + S[k0 + 4], Y = S[k0 + 1] * lx + S[k0 + 3] * ly + S[k0 + 5], at = offset + i * stride;
    out[at] = X; out[at + 1] = Y;
    if (X < minX) minX = X; if (X > maxX) maxX = X;
    if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
  }
  BB[0] = minX; BB[1] = minY; BB[2] = maxX; BB[3] = maxY;
}

// ================= 動作資料 =================
// 關鍵格表 table＝{ T: [t0, t1, …]（遞增的時間或進度）, E: [每一段的緩動], rows: [[骨頭名, 屬性, v0, v1, …], …], add?: true }
//   跟 rogue.js 的 SWING_M／keyAt 同一個形狀與算法，只是第一欄從通道編號換成「骨頭名＋屬性」（rot、x、y、sx、sy、stretch）。
//   緩動 E[i]：1＝先慢後快（u²）、2＝先快後慢、3＝等速、其他（含沒寫）＝smoothstep。t 超出範圍就停在頭尾的值。
// sampleKeys(table, t, out, w = 1)：out 是骨架（makeSkeleton 回的）。
//   一般（覆蓋）：骨頭的值往表值拉 w（w＝1 直接蓋掉；0.5＝跟現在的值各半）；table.add＝true（疊加）：骨頭的值加上 表值×w。
//   表上寫了骨架沒有的骨頭會略過（同一張表可以給長得不一樣的角色用），屬性名寫錯也略過。
export function sampleKeys(table, t, out, w = 1) {
  const T = table.T, E = table.E || [], rows = table.rows, add = !!table.add, nT = T.length;
  let i = 0;
  while (i < nT - 2 && t > T[i + 1]) i++;
  const span = T[i + 1] - T[i];
  let u = span > 0 ? (t - T[i]) / span : 1;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  const e = E[i];
  u = e === 1 ? u * u : e === 2 ? 1 - (1 - u) * (1 - u) : e === 3 ? u : u * u * (3 - 2 * u);
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r], bi = out.index(row[0]);
    if (bi < 0) continue;
    const v = nT === 1 ? row[2] : row[i + 2] + (row[i + 3] - row[i + 2]) * u, B = out.bones[bi];
    switch (row[1]) {
      case 'rot': B.rot = add ? B.rot + v * w : B.rot + (v - B.rot) * w; break;
      case 'x': B.x = add ? B.x + v * w : B.x + (v - B.x) * w; break;
      case 'y': B.y = add ? B.y + v * w : B.y + (v - B.y) * w; break;
      case 'sx': B.sx = add ? B.sx + v * w : B.sx + (v - B.sx) * w; break;
      case 'sy': B.sy = add ? B.sy + v * w : B.sy + (v - B.sy) * w; break;
      case 'stretch': B.stretch = add ? B.stretch + v * w : B.stretch + (v - B.stretch) * w; break;
    }
  }
}
// 循環表（例如走路一圈 32 格）：u 是一圈裡的進度（0–1，超出會繞回來），Catmull-Rom 取樣、頭尾相接。跟 gait.js 的 tab() 同一個算法。
export function sampleCycle(T, u) {
  const n = T.length, x = (u - Math.floor(u)) * n, i = Math.floor(x), t = x - i;
  const p0 = T[(i - 1 + n) % n], p1 = T[i % n], p2 = T[(i + 1) % n], p3 = T[(i + 2) % n];
  return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
}
