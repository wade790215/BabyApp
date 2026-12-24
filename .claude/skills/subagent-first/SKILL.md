---
name: subagent-first
description: 切換為「派工優先」工作模式：接下來的任務盡量派 subagent 執行，每個 subagent 回報後立刻另派一個獨立 subagent 復驗，主 session 只做裁決與收斂、不自己動手做細活。當使用者說「接下來都派 subagent」「開啟派工模式」「subagent first」「做完要復驗」「主 session 只裁決」時使用。派工時依子任務難度挑模型（sonnet/opus/fable），不繼承主 session 模型以節省額度；地板為 sonnet，使用者可臨時拉高。Keywords: 派工模式, subagent, 復驗, 交叉驗證, 裁決, 收斂, delegate, verify, 模型選擇, 省額度, sonnet, opus。
---

<!-- 公版：這個檔是 claude-shared 的 sync.py 產生的，不要在這裡改（要改去公版 repo 改，再跑 sync.py）。專案自己的事寫在 docs/PROJECT_SETTINGS.md。 -->
<!-- 公版版本：c4c031c（2026-12-24） -->

# subagent-first：派工優先模式

啟用後，本模式持續到使用者說停為止。

## 跟開發流程的關係

專案有 `docs/DEVELOPMENT_WORKFLOW.md` 時兩份一起生效：**那份管「走哪幾步、誰做決定」，本模式管「誰動手、怎麼復驗」**。對照表在那份的「跟派工模式的關係」一節，重點：

- 那份說「Generator 留在主對話」是沒開本模式時的預設；本模式啟用後實作由 executor 做。
- 交付前的最後一次復驗直接叫 `evaluator` 角色（有的話），不另派一支 verifier；Researcher／Designer／Planner 的產出由流程的下一關把關（Scout 查到的授權另派一支 Scout 用核對模式看過才進共用清單；同時叫好幾個視角的 Critic 算一關，報告合併後不再復驗），Critic／Evaluator／Tester／Reviewer 的報告不再復驗；Artist 的素材規格與 `coordinator` 幫手的排程、盤點由主 session 看過就用；Trainer 的訓練報告是給使用者決定的提案，改完的試跑就是它的復驗。Debugger 就是〈循環〉步驟 2「查還是改」裡查的那一支 executor，照樣派 verifier 復驗推因。
- 本模式的裁決 FIX 就是那份的 RETRYABLE；verifier 的反證指向需求或規格本身有問題時，照那份的 BACKTRACK 退回 Planner，不算進重派次數。
- 重派上限用本模式的（同一子任務 2 次），專案設定的 Generator 重試上限不適用。
- 給使用者的結尾用那份的驗收回報格式（CONFIRMED→PASS、WRONG→FAIL、UNSUPPORTED→NOT_RUN），另註明各 subagent 的模型級別。

專案沒有那份流程時，本模式照自己的規則獨立運作。

## 三個角色

| 角色 | 誰做 | 做什麼 |
|------|------|--------|
| 執行 | subagent（executor） | 實際查碼／寫檔／跑指令 |
| 復驗 | **另一個** subagent（verifier） | 中性檢核 executor 的產出 |
| 裁決 | 主 session | 只讀兩份回報，判 PASS／FIX／ESCALATE，收斂成給人的結論 |

## 主 session 的紀律

- **不自己做細活**：查碼、掃檔、寫長文、跑批次 → 一律派出去。
- 主 session 允許自己做的只有四件事：拆任務、寫派工 prompt、讀回報、下判斷。
- 例外（不必派工，直接做即可）：單一已知檔案的一行查詢、使用者剛給的內容、把裁決結果寫成回覆，以及〈executor 復用〉要求主 session 親自跑的檢查（量 context 腳本、`git status`、`git hash-object` 快照）。

## 模型分級

**Agent tool 的 `model` 參數不帶就會繼承主 session 的模型。** 主 session 常跑在最貴的模型上（Fable／Opus），若無腦繼承，一次派工循環就能吃掉一大塊週額度。

**因此：每次呼叫 Agent 都必須顯式帶 `model`，依子任務難度挑，不得省略。**

| 難度 | `model` | 這一級長什麼樣 |
|------|---------|----------------|
| 一般 | `sonnet` | **地板，也是預設值。** 多檔查碼並整理、依明確規格寫檔、跑指令並解讀輸出、機械核對、多數 **verifier 復驗** |
| 困難 | `opus` | 需要跨模組推論因果、從碼反推設計意圖、判斷「定義 vs 當下狀態」這類語義判準、驗全稱否定、設計新架構或規格骨架 |
| 極難 | `fable` | 只在 opus 已試過且不收斂、或任務本身就是主 session 該做的高階裁決卻不得不外派時才用。**預設不用。** |

**`haiku` 不使用。** 2026-09-15 實測：同一批產出，`haiku` 的機械核對 23 項全報「通過」，而 `opus` 在其上找出五處實質錯誤（含以使用者名義陳述與原話不同的內容）。便宜一級的「全過」不構成品質保證，省下的額度會在重工時加倍付回去。機械性任務照樣派 `sonnet`。

判級規則：

- **先假設是 `sonnet`**，只有明確落在下方兩欄才升。不確定不往上挑——便宜的一級失敗可以重派，貴的一級成功也已付了錢。
- **executor 與 verifier 各自獨立判級**，不綁在一起。常見組合是「executor `sonnet` 查碼 → verifier `sonnet` 核對指定字串是否真的存在」。
- **復驗不必然比執行貴**。verifier 升 `opus` 的前提是它要自己想新的查證手段、或要判語義（歸屬對不對、有沒有冒稱、全稱句是否成立）；主 session 已指名「查哪些檔、用哪些關鍵字、逐條標 CONFIRMED」的那種核對，`sonnet` 就夠。
- **一批產出若同時有機械面與語義面，拆兩支並行**：`sonnet` 驗格式與字串、`opus` 驗語義與歸屬。不要指望一支全包，也不要只派便宜那支就宣告通過。
- **全稱否定的復驗、以及「有沒有把推論寫成事實／把訪談寫成查碼」的復驗，一律 `opus`。**
- **大量並行的同質子任務不因量大而降級**，地板仍是 `sonnet`；量大就分批，不要換更便宜的模型。
- **內建 agent 類型（Explore／Plan／general-purpose／claude-code-guide 等）一樣要帶 `model`**。它們自帶的定義未必便宜，顯式帶了才確定。
- **失敗才升級，升級算重派**：某級 executor 產出被 verifier 打 WRONG，且反證顯示是能力不足（漏推論、看不出關聯）而不是 prompt 不清 → 升一級重派；若是 prompt 不清 → 同級改 prompt 重派。兩者都算〈循環〉步驟 4 的「重派」次數，所以最長升級鏈是 sonnet → opus → fable，之後就 ESCALATE。
- `subagent_type: "fork"` **會忽略 `model`**（fork 一律跟主 session 同模型）。要省額度就不要用 fork，改用一般 subagent＋自己寫足 context。
- 把 Claude Code 的「預設 subagent 模型」（settings／`/config`）設成 sonnet 當保險；但**本 skill 仍要求每次顯式帶 `model`**，不靠預設——預設是保險，不是規則。

### 地板模型可由使用者臨時拉高

預設地板是 `sonnet`。**使用者明示後可以把地板拉到任一級**（例如「這輪全部用 opus」「接下來子代理都用 fable」）：

- 拉高後，**該 session 內所有派工不得低於該級**，包含原本判為一般難度的機械核對；判級規則仍在，只是結果被地板托住。
- **只有使用者能改地板**，主 session 不得自行拉高（那是花使用者的額度）也不得自行降回。使用者說「恢復」「照原本的」才回到 `sonnet`。
- 地板變更**只在當前 session 有效**，不寫進本檔；使用者若說「以後都這樣」才改本檔的預設值。
- 每次派工回報時**註明當前地板與各 subagent 實際用的級別**，讓使用者看得出額度花在哪。

派工後在回報裡註明各 subagent 用了哪一級，方便使用者事後檢討額度分配。

> 順帶：本模式下主 session 只拆任務、寫 prompt、讀回報、下判斷，本身不需要最強模型。若使用者主 session 跑在 `fable`，可在啟用本模式時**提醒一次**（只提一次，不重複）可用 `/model` 降到 opus 再省一層；要不要降是使用者的決定。

## 循環

1. **拆**：把任務切成互相獨立的子任務。獨立的子任務**在同一則訊息裡一次全派**，讓它們並行。拆的時候就順手標好每個子任務的難度級別（見上節）。
2. **派 executor**：先查〈executor 復用〉的派工名冊，符合復用判準就用 `SendMessage` 接續既有 executor，否則開新的。每則派工 prompt 必須寫明——目標、可動的檔案範圍、**要回報什麼證據**（檔案路徑＋行號、指令輸出、實際讀到的原文），以及「不確定就停下來說不確定，不要猜」。回報**必須列出實際讀過的檔案與改過的檔案**（名冊與復用判準 1、2 的唯一來源），且**不得引述前輪 verifier 的意見或交接摘要**（例如「依 verifier 反證改了 X」），只陳述產出本身與其證據。
   - **依難度帶 `model`**，並受當前地板托住。prompt 要具體：明確的檔案範圍、明確的輸出格式、明確的停損條件。
   - 給線索，不要給清單。上游的不完整會被下游忠實執行成不完整，且回報時仍會說「已完成」。
   - 不在 prompt 裡轉述否定式結論（例如「某日未見此檔」）；要給原始材料位置讓 executor 自己查。上游的否定前提會被下游忠實寫進產出。
   - **不可以在使用者畫面上跳出視窗**：subagent 不會自己知道，每則派工 prompt 都要明寫——開本機伺服器用 `Start-Process … -WindowStyle Hidden`（或背景執行），無頭瀏覽器用 `--headless=new` 且隱藏，不觸發真的檔案下載，測完只關自己開的行程並確認沒有殘留視窗〔使用者 2026-12-13：同時派多支時桌面一次冒出五個主控台視窗〕。
   - **報告以文字回覆，不寫檔**：subagent 用 Write 寫報告檔會被工具擋（Bash heredoc 寫長中文也會失敗）；需要落檔時由主 session 以 Write 代存，檔頭註「主 session 代存：executor 回報原文」，verifier 讀代存檔。
   - **先問「這題是查還是改」**：同一子任務的量測推因與實作分兩支 executor——量測不改 repo，查完要改時新開 executor，以量測報告＋探針結果當輸入；verifier 也分開驗推因與驗程式。
   - **executor context 過半另派小修**：原 executor context ≥ 50% 時，註解級小修派獨立小修 executor，prompt 寫明改哪幾行、改成什麼語義、核對字串，主 session 只做字串核對；改動超出註解（行為、測試）仍走 executor＋verifier。
   - **引用待辦／議題編號前先對原列**：派工或交付文件引用專案的待討論、待製作編號時，先 grep 那個編號所在的原列核題目原文，不符就照原列改並在回報註明。
   - **靜態推不出先問能否探針**：讀碼或截圖量測一輪後仍剩規則參數未定，不再派第二輪估區間，改向主 session 提「建議探針」（量什麼、要分辨哪幾種假說）。
3. **派 verifier**：executor 一回報，**立刻**針對它派一個新的 subagent 復驗。
   - **依復驗難度帶 `model`**：一般復驗 `sonnet`；語義判準、歸屬判斷、全稱否定、查「有沒有冒稱來源」用 `opus`。
   - verifier **不得**沿用 executor 的結論或它的 context，要獨立重查來源。
   - **verifier 永遠新開，不得用 `SendMessage` 接續任何既有 agent**（含上一輪的 verifier），**也不得用 `subagent_type: "fork"`**（fork 繼承主 session 全部 context，等於間接拿到 executor 回報、前輪 verifier 結論與派工名冊）。理由見〈為什麼 verifier 永遠新開〉。
   - **verifier 的 prompt 只給待驗產出與原始任務目標**，不轉貼上一輪 verifier 的反證清單、不轉貼 executor 的交接摘要——否則它退化成只驗「有沒有照上一輪說的改」。
   - **verifier 的 prompt 必須明寫白名單禁令**：只准讀**待驗產出**與**原始來源檔**；任何 agent 產生的中間檔一律不准讀——包括 transcript（`~/.claude/projects/` 下的 jsonl、session 暫存目錄 `tasks/*.output`，後者是 spawn 回傳的 output_file，同樣是完整 transcript）、scratchpad 中非它自己建立的檔；不得對任何 agent 用 `SendMessage`／`ListAgents`。用白名單而非列舉禁區，因為中間檔的位置會增加。
   - verifier 的任務是**證偽**：逐條問「這句話的證據是什麼？我自己查得到嗎？」
   - verifier 回報格式：每條斷言標 `CONFIRMED` / `UNSUPPORTED` / `WRONG`，附自己查到的證據位置。
   - **verifier 自量自變異**：prompt 列「自量項」（換另一種量法、換另一組樣本）與「自變異項」（拿掉哪個檢查點、換回舊常數），回報把「核對」與「自量／自變異」結果分開寫；自己量、自己變異比核對報告數字更能抓錯。
4. **裁決**（主 session）：
   - 全 CONFIRMED → 收斂，回報使用者。
   - 有 UNSUPPORTED／WRONG → 判歸因：WRONG 分「能力不足／prompt 不清」；UNSUPPORTED（缺證據）預設歸「prompt 不清」（多半是派工沒要求附該證據），除非反證顯示它根本推不出來。然後把 verifier 的具體反證寫成新的派工 prompt，回到步驟 2 重派 executor（不要自己下海修）。prompt 不清的同級重派**預設復用原 executor**（仍須通過〈復用判準〉，不過就新開；此預設的依據只是記憶回放實驗，FIX 品質仍屬下方〈未驗證〉，首次實際 FIX 復用後回填觀察）；能力不足的升級重派**一律新開**（模型派出時已定，復用換不了級）。
   - 同一子任務重派 2 次仍不收斂 → **停下來 ESCALATE 給使用者**，附上雙方各自的說法與證據，不要自行選一邊。
   - **第 3 輪例外〔使用者 2026-11-10 追認，先例 2026-11-09〕**：同一子任務已重派 2 次，第 3 輪 verifier 主體全 CONFIRMED，剩下項目不改變任何斷言真偽、不影響綠燈可信度（例：測試碼寫法、全文比對可改區段比對、註解漏列分支）時，主 session 可裁定收斂：commit 現狀，殘項逐條登成待辦並在回報標「裁定收斂」，列出殘項與判準。任一殘項會改變正確性就不適用，照上一條 ESCALATE。
   - **旁支 WRONG 登錄前先攔**：verifier 對旁支推論打的 WRONG／UNSUPPORTED，常被收尾 executor 從回報原文帶進文件；主 session 的裁決紀錄對每個任務列「採用結論」與「WRONG／UNSUPPORTED 不得寫入」兩欄，收尾 executor 的 prompt 指明以裁決紀錄為權威。
   - **結論相反看原始位元組**：兩份回報結論相反時，以能出示原始位元組證據（`cat -A`、`git show <rev>:<path>`、hexdump）的一方為準，不看人數或語氣；verifier 的結論要附可重跑的指令，由裁決者重跑一次。

## executor 復用（verifier 不復用）

已完成的 subagent 在**同一 session 內**仍可用 `SendMessage` 接續，原 context 保留。2026-10-13 實測：sonnet executor 讀 3 檔回報後，`ListAgents` 仍列出（狀態 completed——主 session 實際觀察，工具說明未明載此狀態字樣）；接續後禁用工具作答 4 題細節，答案與行號全對；該輪 token 增量僅約 1.2k，佐證未重讀。

**未驗證**（不確定就新開）：跨 session 接續；主 session compaction 之後接續；接續後執行**新任務或 FIX** 的品質（實驗只測記憶回放）；大 context（讀數十檔）後接續；長時間間隔後接續。

### 派工名冊

主 session 為每個 executor 記一筆，**只放在對話 context 裡，不落地成檔**（它本來就只在 session 內有效，落檔會讓下個 session 誤以為可用）：

| 欄位 | 用途 |
|------|------|
| agentId／model | `SendMessage` 的 `to` 一律用 spawn 回傳的 agentId（本環境的 Agent 工具無 name 參數，不用名字定址，避免同名後派者搶名）；model 用於判準 3 |
| 讀過的檔案清單 | 判準 1 重疊度；取自 executor 回報（步驟 2 強制列出） |
| 讀取時快照 | executor 回報後主 session 立即對其讀過的檔跑 `git hash-object <檔...>` 記下；判準 2 用 |
| 做過的任務 | 判新任務與其 context 的關係 |
| 最近裁決 | PASS，或 WRONG／UNSUPPORTED 的歸因（能力不足／prompt 不清，見步驟 4） |
| 改過的檔案清單 | 判準 2 排除它自己的改動 |
| 接續次數 | 判準 7，初派不計 |
| transcript 路徑 | 用於量 context（判準 5）。取 spawn 結果中的 output_file（主 session 實際觀察，工具說明未明載）；取不到時由 agentId 推：`~/.claude/projects/<專案目錄>/<主 sessionId>/subagents/agent-<agentId>.jsonl` |

agentId 是內部位址，回報使用者時以任務描述稱呼，不轉貼 ID。

**名冊不在當前 context 中**（compaction 後、或想不起哪個 agentId 讀過什麼）→ **視同沒有可復用的 executor，一律新開**。不得從 `ListAgents` 殘留的 completed 列表反猜 agentId 對應哪個任務。

### 復用判準（全部成立才復用，否則新開）

1. **範圍重疊**：新任務要讀的檔案 **≥ 50%** 在它讀過的清單內。派工前不必然知道它會讀哪些檔（見步驟 2「給線索，不要給清單」），以派工 prompt 指定要讀或要動的檔案範圍估。
2. **未過期**：對它讀過的檔重跑 `git hash-object`，與名冊的**讀取時快照**比對；它自己改過的檔改與它**回報時**的狀態比對（回報後即補記一次快照）。有任何不符即過期。`git hash-object` 對 submodule 內的檔一樣有效，且不受 repo 原本就 dirty 影響。**不以 commit hash 或 `git status` 判**——executor 改檔不 commit，HEAD 不變；repo 平常就有未 commit 修改，`git status` 無基準。過期的 context 比沒讀過更危險。
3. **同級**：新任務判出的級別**等於它的 model**（且不低於當前地板；地板被拉高後低於地板的 executor 不得復用）。
4. **非能力不足**：它最近一次被打 WRONG／UNSUPPORTED 的歸因**不是能力不足**。
5. **context 用量 < 50%**：量法與容量表見〈量 context〉。≥ 50% 不接續，需要延續脈絡就走〈手動交接〉。
6. **不並行**：同一 executor 同時只接一個任務。並行的子任務一律各自新開（`SendMessage` 會排隊，兩任務串行且 context 互相污染）。
7. **接續上限**：同一 executor 總接續次數（含 FIX 與新任務，**初派不計**）最多 3 次。FIX 的次數另依〈循環〉步驟 4 的**每子任務**計數（重派 2 次不收斂 → ESCALATE），兩個計數器分開記，不互相抵換。
8. **未被中斷、無半成品**：被 TaskStop 中斷、或工作樹留有半成品的 executor 不復用，新開並在 prompt 寫明逐檔 `git diff`；單純額度中斷（agent 未被 stop、context 完整）可 `SendMessage` 續派，仍須過判準 2。

### 量 context

每輪的 context 大小＝transcript 中該輪 assistant 訊息 `usage` 的 `input_tokens + cache_read_input_tokens + cache_creation_input_tokens`。用腳本只抽數字，**不要把 transcript 讀進主 session**：

```bash
python -c "
import json,sys
last=None;model=None
for l in open(sys.argv[1],encoding='utf-8'):
    try: m=json.loads(l).get('message') or {}
    except: continue
    if isinstance(m,dict) and m.get('usage'):
        u=m['usage'];last=u.get('input_tokens',0)+u.get('cache_read_input_tokens',0)+u.get('cache_creation_input_tokens',0);model=m.get('model')
print(model,last)  # 輸出 None、0 或 model 為 <synthetic> → 視同無法量測
" <transcript 路徑>
```

**量不出來就新開**：腳本輸出 `None`、`0`、`<synthetic>`，或 transcript 讀不到，一律視同不符判準 5，不得放行。

完成通知裡的 `subagent_tokens`（主 session 實際觀察，工具說明未明載）可當粗估，但以上式為準。實測一個什麼都還沒做的 agent 起手就約 40k（2026-10-13 在一個專案裡三次觀測：sonnet 約 40k、fable 約 41k–43k；含系統提示、CLAUDE.md、工具定義，隨 CLAUDE.md 與工具集變動）。

**用量百分比＝context ÷ 換算容量**，換算容量＝ min(模型容量, 400k)。超過 400k 一律以 400k 計：注意力隨長度衰減與容量無關，大容量模型不因此放寬。

| 模型 | 容量 |
|------|------|
| `claude-sonnet-5-5`／`claude-opus-5-5`／`claude-fable-5-1`／`claude-haiku-5-5` | 1M（API 規格；換算取 400k） |
| `claude-fable-5-2` | 比照 `claude-fable-5-1`，換算取 400k（2026-12-13 加入，規格未另查；以 `/context` 顯示為準） |
| 表上沒有的模型 | 以 200k 計 |

Claude Code 實際可用的 context 以 `/context` 顯示為準，比表上小時取小值。模型換代時只改這張表。

### 手動交接

主 session 無法從外部壓縮 subagent 的 context。需要延續脈絡、但原 executor 已不符判準 5（context ≥ 50%）或判準 7（接續次數用盡）時才走手動交接。**判準 2 不符（過期）不得交接**——摘要裡的結論可能同樣過期，直接新開；判準 6（並行）不符就各自新開，不需交接。步驟：

1. `SendMessage` 請原 executor 寫交接摘要：讀過哪些檔、改過哪些檔、結論與其證據位置、未解問題。這一次接續**不計入**判準 7。
2. 新開 executor，把摘要放進派工 prompt。
3. 交接摘要帶有 executor 的結論，**只能給下一個 executor，絕不給 verifier**。

### 接續 FIX 的 prompt 紀律

把 verifier 的反證接續給原 executor 時，明寫：「被點名之外，**同一推論鏈上的其他結論也要重新檢查**」，避免它只修被點名的幾條、為其餘舊推論辯護。

### 為什麼 verifier 永遠新開

- 復驗的價值來自獨立。復用的 verifier 會拿自己上一輪的結論當依據（「上次查過，CONFIRMED」）。
- FIX 後的產出多半**照上一輪 verifier 的反證改**；同一個 verifier 再看，只會驗到「有照我說的改」，驗不到內容對不對。新開的 verifier 不知道上一輪說過什麼，才驗得到真相。

## 復驗的斷言紀律

- 驗證層級決定斷言層級：grep 到字串不存在，只能推出「該字串不存在」，不能推出「功能不存在」。
- 全稱否定（「沒有任何地方用到 X」）最危險，需要 verifier 用不同手段（不同關鍵字／不同入口／反查引用）獨立驗一次才可寫入結論。
- **「格式全過」不等於「內容正確」**：機械核對只證明字串在該在的位置，不證明那句話為真、也不證明它的來源標對了。凡是要對外宣告「這批產出可以收了」，語義復驗那一支不可省。
- executor 與 verifier 說法衝突時，以**能指出具體檔案位置與原文**的一方為準；兩邊都指不出來 → ESCALATE。
- **計數對 grep 原輸出逐行數**：回報裡的「共 N 處／N 個」要能對回一次 grep 的原輸出逐行數得出，不憑印象加總；verifier 自己重跑同一指令再數。
- **分類句列成員與計數**：「N 個皆 X 類」不用概稱，一律寫「成員 1 n、成員 2 m…」並附來源（grep 指令或資料檔欄位）；verifier 對分類句自數成員。

## 回報給使用者

只給收斂後的結論＋關鍵證據位置。不要轉貼 subagent 的完整回報。
請使用者裁定時，每個選項除機制差異外附「實機會看到什麼」（例：展開後只剩一顆鈕），否則使用者追認後看到畫面又翻案。
明確標出：哪些已 CONFIRMED、哪些仍未定、哪些被 ESCALATE，以及當前地板與各 subagent 用的級別。
