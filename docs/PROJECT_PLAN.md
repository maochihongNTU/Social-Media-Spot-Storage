# ALBO Spots - 專案全方位優化與功能擴充計畫 (Three-Phase Project Plan)

本文件紀錄 ALBO Spots（社群旅遊景點智慧儲存與行程規劃平台）之優化改善計畫，共分為三個階段依序執行。

---

## 階段一：基礎問題修復與 Auth / 環境健全化 (Critical Bug Fixes & Auth Resilience)

### 目標
解決目前的阻斷性設定錯誤、修正 AI 模型名稱、排除測試干擾目錄，並建立健全的 Supabase Session 刷新機制與登出功能。

### 工作項目
1. **環境清理與配置修復**
   - 移除衝突的 `postcss.config.mjs`，保留相容 Tailwind v3 的 `postcss.config.js`。
   - 更新 `vitest.config.ts`，設定 `include: ['src/**/*.{test,spec}.{ts,tsx}']`，限制測試範圍僅掃描 `src/`。
   - 更新 `.gitignore` 與 `eslint.config.mjs`，排除 `*Conflict*` 檔案。
2. **Gemini AI 模組修復**
   - 於 `src/lib/gemini.ts` 修正模型為 `gemini-2.5-flash`（並支援備用 fallback）。
   - 增強 JSON 防禦解析，加入正規表達式過濾 markdown 代碼塊（```json ... ```）。
3. **Supabase Auth Middleware & Session Refresh**
   - 建立 `src/utils/supabase/middleware.ts` 與 `src/middleware.ts`，確保每次請求自動刷新過期的 JWT token。
   - 在 `src/app/actions.ts` 實作 `signOutAction`。
   - 建立 `src/components/UserNav.tsx`，顯示使用者登入資訊與「登出」按鈕。
4. **單元測試規範化**
   - 重構 `src/lib/gemini.test.ts` 與 `src/lib/google-places.test.ts`，使用標準 `vi.mock` 隔離測試，移除生產代碼中的硬編碼假資料分支。

---

## 階段二：景點庫管理與資料流程完整化 (Saved Places Management & Data Integrity)

### 目標
讓使用者能夠在介面上完整檢視、搜尋、管理已收藏的地點，並從資料庫層級防止重複寫入。

### 工作項目
1. **資料庫結構防重強化**
   - 更新 `supabase_schema.sql`，為 `saved_places` 增加 `UNIQUE (user_id, google_place_id)` 唯一約束。
2. **景點 CRUD Server Actions**
   - 於 `src/app/actions.ts` 新增：
     - `getSavedPlaces()`: 取得當前使用者的所有收藏景點。
     - `deleteSavedPlace(id: string)`: 刪除指定景點。
     - 升級 `savePlaces()`: 改為 `upsert` 避免重複插入相同地點。
3. **景點庫管理介面 (`SavedPlacesList.tsx`)**
   - 建立 `src/components/SavedPlacesList.tsx` 元件：
     - 景點卡片展示（名稱、地址、評分、營業時間折疊區塊、Google Maps 導航連結）。
     - 即時關鍵字搜尋與篩選。
     - 刪除操作與確認機制。
     - 空狀態（Empty State）設計與提示引導。

---

## 階段三：地圖視覺化、行程規劃與 UI/UX 質感飛躍 (Interactive Maps, Itinerary Planner & Premium UI)

### 目標
整合地圖標記、實作多日行程規劃功能，並全面升級為現代化、具極致質感（Wow factor）的使用者介面。

### 工作項目
1. **現代化導覽與多頁籤佈局**
   - 更新 `src/app/layout.tsx`：完善 SEO 中繼資料（標題、描述、OpenGraph）、字體與 Toast 提示容器。
   - 建立頂部 Header、頁面 Tab 切換（📥 貼文匯入 / 📍 景點收藏庫 / 🗺️ 地圖與行程規劃）。
2. **行程規劃管理系統 (Itinerary CRUD)**
   - 於 `src/app/actions.ts` 新增：
     - `getItineraries()`: 取得使用者行程列表。
     - `createItinerary(title, startDate, endDate)`: 建立新旅遊行程。
     - `addPlaceToItinerary(itineraryId, savedPlaceId, dayNumber)`: 將收藏景點加入第 N 天。
     - `removePlaceFromItinerary(itineraryItemId)`: 從行程移除景點。
     - `deleteItinerary(id)`: 刪除行程。
   - 建立 `src/components/ItineraryPlanner.tsx`：
     - 支援多日行程切換（Day 1, Day 2...）。
     - 顯示各日景點時間軸，可將景點庫的地點一鍵加入指定天數。
3. **互動式地圖視覺化 (`ItineraryMap.tsx`)**
   - 升級 `src/components/ItineraryMap.tsx`：
     - 在地圖上視覺化標記所有收藏地點與當前行程景點。
     - 點擊 Marker 彈出地點摘要卡片，支援「加入行程」與「開啟導航」。
4. **極致設計與微動效 (UI Polish)**
   - 導入毛玻璃效果（Glassmorphism）、微漸層、滑順 Hover 動畫。
   - 貼文輸入框提供「快速填入範例貼文」功能，提升初次體驗流暢度。
