# ALBO Spots — GitHub Issues 專案管理與發佈閘門手冊

本專案以 **GitHub Issues + Milestones + Labels** 作為全團隊（人類主管 + 9 大專職 Agent）的唯一任務真相來源（Single Source of Truth）。

---

## 一、首次環境設定（只需做一次）

本機目前尚未偵測到 GitHub CLI（`gh`）。完成以下兩步即可讓所有 Agent 直接查詢、開單與核對發佈閘門：

```bash
# 1. 安裝 GitHub CLI（macOS Homebrew）
brew install gh

# 2. 登入你的 GitHub 帳號（選擇 HTTPS 與瀏覽器登入）
gh auth login

# 3. 執行初始化腳本，一次建好所有標準標籤與前兩個版本 Milestone
bash scripts/setup-github-governance.sh

# （選用）若想把目前體檢發現的 6 個已知問題一併建進 GitHub Issues：
bash scripts/setup-github-governance.sh --seed-issues
```

---

## 二、標準標籤體系（Labels）

### 1. 優先級與發佈閘門（必選其一）
- `P0-critical`（紅）：致命缺陷或資安/成本外洩 → **立即中止發佈，優先修復**
- `P1-high`（橘）：核心功能異常 → **強制綁定下個版本 Milestone，未歸零禁止發佈**
- `P2-medium`（黃）：體驗不佳但可用 → 主管排程決定納入哪一版
- `P3-low`（灰藍）：文案與細節優化 → Backlog

### 2. 專業領域標籤
- `bug`：系統異常與回歸缺陷
- `feature`：新功能與體驗優化
- `product-research`：競品實機觀察與文件情報搜集
- `ux`：行動端 UI/UX 設計與人因工程
- `ai-eval`：Gemini 辨識準確率、幻覺與 Prompt 評測
- `security-finops`：資安、RLS 權限、API 防濫用與成本控管
- `devops`：資料庫 Migration、環境變數、Build 與維運

### 3. 流程狀態標籤
- `needs-triage`：新開單，待總控主管分級與指定 Milestone
- `ready-for-dev`：規格已定案，工程單位可接手
- `in-progress`：開發/修復進行中
- `qa-verified`：品管已獨立驗收通過
- `release-blocker`：明確標示為本版發佈阻斷項

---

## 三、如何確保「發現 Bug → 下一次發佈前必定改進」？

1. **任何時刻發現 Bug**：立刻到 GitHub 用 **「🐛 Bug 回報」** 表單開單（或由 QA/工程 Agent 使用 `gh issue create` 建立）。
2. **總控主管分級**：判定為 `P0-critical` 或 `P1-high` 時，強制加上 `release-blocker` 並指派至「下一個發佈 Milestone」（例如 `v0.1.1`）。
3. **發佈前強制查詢指令（QA Release Gate 必跑）**：
   ```bash
   # 檢查目標 Milestone 中是否還有未關閉的 P0 / P1 / release-blocker
   gh issue list --milestone "v0.1.1" --state open --label "release-blocker"
   gh issue list --milestone "v0.1.1" --state open --label "P0-critical"
   gh issue list --milestone "v0.1.1" --state open --label "P1-high"
   ```
   - 只要任一指令回傳**非空清單**，QA 必須亮 **🔴 紅燈禁止發佈**。
   - 唯有全部清零、回歸測試全綠、且產出「主管版修改 Log」並獲**人類主管明確核准**後，才能執行 `git push` 與發佈。
