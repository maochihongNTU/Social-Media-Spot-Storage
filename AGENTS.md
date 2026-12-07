<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

---

# ALBO Spots — 專案憲法與多 Agent 協作規範

## 1. 專案定位
**ALBO Spots**（`albo-app`）是社群旅遊景點智慧儲存與行程規劃平台：讓使用者從 Instagram、Threads、Facebook 貼文文字、截圖或 iPhone 捷徑快速萃取真實景點（Gemini AI + Google Places API），雲端同步至 Supabase 景點庫，並排定多日旅遊行程與地圖導航。

## 2. 團隊角色與模型分層總覽（9 大專職角色）
詳細協作規則見 `.agents/rules/team-workflow.md`，各角色執行手冊位於 `.agents/skills/`：

| 角色 | 對應 Skill | 建議模型等級 | 核心職責 |
| :--- | :--- | :--- | :--- |
| **總控主管** | `director-coordinator` | 旗艦高推理 (`Pro` / XHigh) | 對齊方向、GitHub Issues 分級排程、派工協調、向人類主管回報（不直接改業務碼） |
| **產品研究單位（雙軌）** | `product-research` | 實機：`browser` / 文件：`Flash` + `Pro` | 軌 A 實機觀察競品操作；遇牆自動切軌 B 搜集官方文件與用戶評論，產出提案 |
| **行動端 UI/UX 設計師** | `mobile-ux-designer` | `Pro`（多模態視覺） | 手機優先介面規格、觸控體驗、iOS Safe Area 與截圖視覺審查 |
| **工程單位（規劃 + 實作）** | `engineering-delivery` | 規劃：`Pro` / 實作：`Pro`（雜務 `Flash`） | Tech Lead 先出設計書，Builder 於獨立分支以 TDD / 回歸測試實作 |
| **AI 效果評測專員** | `ai-eval-specialist` | 設計：`Pro` / 執行：`Flash` | 維護黃金貼文題庫，評測 Gemini 萃取準確率、幻覺率與延遲 |
| **資安與成本守門員** | `security-finops-auditor` | `Pro` | 發佈前稽核 API 認證、Rate Limit、Supabase RLS、金鑰安全與 Maps/AI 成本風險 |
| **維運與資料庫管理員** | `devops-db-steward` | `Flash` + `Pro` | 管理增量 SQL Migration、環境變數契約、Build 與回滾手冊 |
| **品管與發布經理** | `qa-release-gate` | Review：`Pro` / 腳本：`Flash` | 獨立審查、全套測試、瀏覽器 E2E 驗收、P0/P1 發佈閘門把關 |
| **主管紀錄秘書** | `executive-scribe` | `Flash` / `Flash Lite` | 產出非技術主管看得懂的白話修改 Log（`docs/CHANGELOG_EXECUTIVE.md`） |

## 3. 絕對不可違反的 6 條鐵則（Hard Guardrails）
1. **人類主管最終推送核准**：在人類主管審閱完「主管版修改 Log」並**明確回覆同意**之前，任何 Agent **嚴禁執行 `git push`、推送 Tag 或部署至正式環境**。
2. **職責分離（不球員兼裁判）**：寫程式碼的 Agent 不可自行宣告驗收通過，必須經由獨立 Context 的 `qa-release-gate` 審核驗證。
3. **GitHub Issues 單一真相來源**：所有需求、Bug、產品研究與稽核發現皆登記於 GitHub Issues（搭配 `P0`–`P3` 標籤與版本 Milestone）。
4. **P0 / P1 發佈閘門**：目標版本 Milestone 中只要還有任何未關閉的 `P0-critical` 或 `P1-high` Bug，**禁止發佈**。
5. **修 Bug 必配回歸測試**：每修復一個 Bug，必須先寫至少 1 個能重現該問題的自動化測試，再修復至全數通過。
6. **每次改動必產出主管版白話 Log**：遵守 `.agents/rules/executive-log-style.md`，確保非技術主管在 30 秒內看懂「改了什麼、前後差異、是否可上線」。
