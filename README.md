# ALBO Spots — 社群旅遊景點智慧儲存與行程規劃平台

**ALBO Spots** 協助使用者把在 Instagram、Threads、Facebook 看到的美食與旅遊推薦，透過貼文文字、螢幕截圖或 iPhone 捷徑快速萃取為真實地標，雲端同步至個人景點收藏庫，並排定多日旅遊行程與地圖導航。

---

## 核心功能
- **📥 貼文匯入**：貼上社群文字、拖曳/剪貼簿貼上截圖，或透過 iPhone 捷徑呼叫 `/api/quick-ingest`，由 Gemini AI 萃取店名、分類與推薦亮點，並經 Google Places API 驗證真實座標、地址、評分與營業時間。
- **📍 景點收藏庫**：Supabase（PostgreSQL + RLS）雲端個人收藏，支援關鍵字搜尋、展開營業時間與原始貼文來源、一鍵開啟 Google Maps 導航。
- **🗓️ 多日行程規劃**：建立多日旅程並切換每日時間軸，自由排入或移除收藏景點。
- **🗺️ 地圖探索與導航**：地圖檢視景點位置、摘要資訊與即時開啟導航。

---

## 快速開始

```bash
# 1. 安裝相依套件
npm install

# 2. 複製環境變數範本並填入個人 API 金鑰
cp .env.example .env.local

# 3. 啟動本機開發伺服器
npm run dev

# 4. 執行自動化測試
npx vitest run
```

---

## 專案管理與多 Agent 協作文件
- **主管版修改紀錄（白話易讀）**：[docs/CHANGELOG_EXECUTIVE.md](docs/CHANGELOG_EXECUTIVE.md)
- **團隊組織與開發規範**：[AGENTS.md](AGENTS.md) 與 `.agents/rules/`
- **GitHub Issues 治理與發佈閘門**：[docs/management/GITHUB_WORKFLOW.md](docs/management/GITHUB_WORKFLOW.md)
- **已知待修項目初始清單**：[docs/management/INITIAL_BACKLOG_ISSUES.md](docs/management/INITIAL_BACKLOG_ISSUES.md)
- **三階段產品計畫**：[docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)
