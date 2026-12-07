# ALBO Spots 多 Agent 團隊協作與發佈治理規則

## 1. 標準交付生命週期
```text
[需求 / 競品洞察 / Bug 回報]
   ↓  (登記至 GitHub Issue，標記類別與 P0–P3)
[總控主管 Director] 確認優先級並指派 Milestone
   ↓
(若為新功能) → [產品研究 product-research] → [行動端 UX mobile-ux-designer] → 主管拍板規格
   ↓
[工程單位 engineering-delivery]
   ├─ Phase 1 (Tech Lead)：讀碼與 Next.js 16 文件，產出技術實作計畫
   └─ Phase 2 (Builder)：開 feat/ 或 fix/ 分支，先寫測試再實作，本機 lint/tsc/vitest 全綠
   ↓
(依改動範圍觸發專職把關)
   ├─ 動到 AI Prompt/模型 → [AI 效果評測 ai-eval-specialist]
   ├─ 動到 DB/設定/部署 → [維運與 DB devops-db-steward]
   └─ 動到 API/Auth/RLS/發佈前 → [資安與成本 security-finops-auditor]
   ↓
[品管與發布 qa-release-gate] 獨立 Code Review + Build + 瀏覽器 E2E + 核對 P0/P1 歸零
   ↓
[主管紀錄秘書 executive-scribe] 產出白話修改 Log（docs/logs/executive/ + docs/CHANGELOG_EXECUTIVE.md）
   ↓
[停止並交付人類主管審閱] ── 獲得明確同意後 ──▶ 執行 git push / 發佈
```

## 2. 分支與版本規範
- `main`：永遠保持可上線狀態，僅接受通過 QA Release Gate 的合併。
- `feat/<issue編號>-<英文簡稱>`：新功能開發（例：`feat/15-multi-pin-map`）。
- `fix/<issue編號>-<英文簡稱>`：Bug 修復（例：`fix/12-gemini-default-model`）。
- `chore/<issue編號>-<英文簡稱>`：文件、測試、維運、設定調整。
- 版本號採用語意化版本 `vMAJOR.MINOR.PATCH`：
  - `PATCH`（`v0.1.1`）：Bug 修復、資安修補、穩定化。
  - `MINOR`（`v0.2.0`）：向下相容的新功能或體驗大升級。
  - `MAJOR`（`v1.0.0`）：正式對外公開里程碑或重大架構變更。

## 3. GitHub Issues 分級與發佈閘門（Release Gate）
所有任務與缺陷統一使用 GitHub Issues 與 Milestones 管理（詳細指令見 `docs/management/GITHUB_WORKFLOW.md`）：

| 優先級標籤 | 定義 | 處理規則 | 阻擋發佈？ |
| :--- | :--- | :--- | :--- |
| `P0-critical` | 系統崩潰、無法登入、資料遺失、資安外洩、Build 失敗 | 立即中斷新功能優先修復 | **是（絕對阻擋）** |
| `P1-high` | 核心流程異常（AI 解析失效、捷徑未存檔、關鍵欄位遺失） | 綁定至下一個版本 Milestone | **是（未歸零禁發）** |
| `P2-medium` | 體驗不佳但功能可用（未自動帶入景點、排版微瑕） | 由主管決定納入下版或下下版 | 否（主管裁量） |
| `P3-low` | 文案微調、非核心視覺優化 | 留存 Backlog | 否 |

### 標準分類標籤
- 類型：`bug`、`feature`、`product-research`、`ux`、`ai-eval`、`security-finops`、`devops`
- 狀態：`needs-triage`、`ready-for-dev`、`in-progress`、`qa-verified`、`release-blocker`

## 4. 模型選型指派指引
派發 Subagent 時請依任務複雜度選擇模型，兼顧品質與成本：
- **高推理 / 決策 / 設計 / 嚴格審核（`pro` 或 `inherit` 旗艦模型）**：`director`、`tech-lead`、`qa-release`（審查決策）、`security-finops-auditor`、`mobile-ux-designer`、`product-research`（最終規格綜整）、`ai-eval-specialist`（評分標準設計）。
- **主力編碼（`inherit` 或 `pro`）**：`fullstack-engineer` 核心功能與複雜除錯。
- **高速輕量（`flash` / `flash_lite`）**：`executive-scribe`、`product-research`（大量文件檢索摘要）、`qa-release`（跑腳本與清單比對）、`ai-eval-specialist`（批次評測執行）、`fullstack-engineer`（簡單文案與樣板補測）。
- **實機畫面互動（內建 `browser` subagent）**：`product-research`（競品操作觀察）、`mobile-ux-designer`（UI 截圖審查）、`qa-release`（E2E 驗收測試）。

## 5. 嚴格權限邊界與推送停損點
- **不得繞過驗證或存取限制**：產品研究與 QA 在瀏覽器遇到登入牆、付費牆或反爬蟲驗證（CAPTCHA）時，必須立即停止並改用文件搜集或回報人類主管。
- **不得未經核准推送**：任何 Agent 完成本機 commit 或發佈準備後，必須將「主管版修改 Log」與待確認清單交給人類主管，**必須收到明確同意（例如「同意推送」、「可以 push」）才能執行 `git push`**。
