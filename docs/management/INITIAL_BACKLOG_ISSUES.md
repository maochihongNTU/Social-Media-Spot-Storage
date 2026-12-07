# ALBO Spots — 初始盤點待修清單（首批建議建立的 GitHub Issues）

以下是盤點現有程式碼後整理出的首批具體項目，已依嚴重程度規劃至 `v0.1.1`（核心修復與資安防線）與 `v0.2.0`（資料完整度與地圖/行程體驗升級）。

執行 `bash scripts/setup-github-governance.sh --seed-issues` 即可一鍵匯入至 GitHub Issues。

---

## Milestone：`v0.1.1`（穩定化、核心修復與資安成本防護）

### 1. `[Audit][P0]` `/api/quick-ingest` 缺乏身分驗證與防濫用限制，存在 AI/Maps API 被盜刷風險
- **標籤**：`security-finops`, `bug`, `P0-critical`, `release-blocker`
- **影響檔案**：`src/app/api/quick-ingest/route.ts`
- **白話影響**：目前任何人只要知道網址就能直接送請求消耗 Gemini 與 Google Maps 付費額度；且 Demo 登入帳密（`src/app/auth/demo/route.ts`、`src/app/actions.ts`）與開發者本機區網 IP（`next.config.ts`）皆直接寫死在程式碼中。
- **驗收條件**：為 `/api/quick-ingest` 補上個人 API Token 或認證機制與頻率限制；將 Demo 登入改為僅限開發環境開關；移除硬編碼本機 IP；補齊對應測試。

### 2. `[Bug][P1]` AI 景點萃取預設模型名稱不一致，未設環境變數時可能解析失敗
- **標籤**：`bug`, `ai-eval`, `P1-high`, `release-blocker`
- **影響檔案**：`src/lib/gemini.ts`、`src/components/IngestionForm.tsx`
- **白話影響**：系統預設模型寫成 `gemini-3.5-flash`（與計畫中的 `gemini-2.5-flash` 不符），若環境變數未額外指定，使用者貼上貼文後可能一直看到「找不到對應地點」。
- **驗收條件**：統一為官方穩定模型並實作備援 fallback；修正畫面顯示文字；執行 `ai-eval-specialist` 黃金測試集確認精準率 ≥ 90% 且零幻覺。

### 3. `[Bug][P1]` iPhone 捷徑分享貼文後未真正自動存檔，但手機通知卻顯示已儲存
- **標籤**：`bug`, `P1-high`, `release-blocker`
- **影響檔案**：`src/app/api/download-shortcut/route.ts`、`src/components/IosShortcutModal.tsx`、`src/app/api/quick-ingest/route.ts`
- **白話影響**：從 IG/Threads 透過 iPhone 捷徑分享時，請求沒有帶使用者認證與 `autoSave: true`，導致景點根本沒進資料庫，但手機卻跳出「已成功分析並儲存」的誤導通知。
- **驗收條件**：設計個人捷徑專屬 Token 機制並帶入 `autoSave: true`；成功時回傳實際存檔筆數給捷徑通知，失敗時誠實提示原因；補齊自動化回歸測試。

### 4. `[Bug][P1]` 測試套件存在快取路徑 TypeError 警告與 2 處既有 TypeScript 型別缺漏
- **標籤**：`bug`, `P1-high`, `release-blocker`
- **影響檔案**：`src/app/actions.ts`、`src/app/actions.test.ts`、`src/components/Dashboard.test.tsx`、`src/components/ItineraryPlanner.test.tsx`
- **白話影響**：系統原本設計「查過的景點先從自家資料庫讀，省 Google Maps 費用」，但目前測試環境下該快取查詢報錯被靜默跳過，無法保證省錢快取有效運作；此外 `tsc --noEmit` 檢查出兩支測試檔的假資料缺少 `created_at` 欄位。
- **驗收條件**：補齊 Supabase 快取命中與未命中的單元測試，消除 `Cache lookup skipped: TypeError`；補齊測試假資料 `created_at` 欄位使 `npx tsc --noEmit` 零錯誤。

---

## Milestone：`v0.2.0`（景點資料完整化與地圖/行程體驗升級）

### 5. `[Feature][P1]` 資料庫與收藏庫保留 AI 萃取出來的「分類」與「推薦必點菜色」
- **標籤**：`feature`, `devops`, `ux`, `P1-high`
- **影響檔案**：`supabase/migrations/`、`src/app/actions.ts`、`src/components/SavedPlacesList.tsx`
- **白話影響**：現在匯入預覽頁會貼心顯示「美食」與「必點：特選牛肉湯」，但按下儲存後資料庫沒存這兩個欄位，收藏庫裡就看不到了。
- **驗收條件**：由 `devops-db-steward` 建立增量 SQL Migration 新增 `category` 與 `recommended_items` 欄位；收藏庫支援依分類篩選並顯示必點標籤。

### 6. `[Feature][P2]` 優化「從收藏庫/地圖一鍵加入行程」流程與多點地圖視覺化
- **標籤**：`feature`, `ux`, `product-research`, `P2-medium`
- **影響檔案**：`src/components/Dashboard.tsx`、`src/components/ItineraryPlanner.tsx`、`src/components/ItineraryMap.tsx`
- **白話影響**：目前在收藏庫或地圖點「加入行程」只會切換分頁，使用者還要重新在下拉選單找一次剛才那個地點；且地圖一次只能看到一個圖釘，看不出所有收藏景點的相對位置。
- **驗收條件**：先由 `product-research` 觀察 Wanderlog / 去趣 的地圖與排程聯動操作，再實作「點擊加入行程自動預選該景點」與「多點地圖檢視」方案。
