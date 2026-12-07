#!/usr/bin/env bash
set -euo pipefail

# ALBO Spots — GitHub Issues 標籤、Milestone 與初始待修單初始化腳本
# 用法：
#   bash scripts/setup-github-governance.sh              # 建立標準標籤與前兩個版本 Milestone
#   bash scripts/setup-github-governance.sh --seed-issues # 同上，並匯入體檢發現的 6 張初始 Issues

REPO="maochihongNTU/Social-Media-Spot-Storage"
SEED_ISSUES=false

if [[ "${1:-}" == "--seed-issues" ]]; then
  SEED_ISSUES=true
fi

if ! command -v gh >/dev/null 2>&1; then
  echo "❌ 尚未安裝 GitHub CLI (gh)。請先執行："
  echo "   brew install gh && gh auth login"
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "❌ GitHub CLI 尚未登入。請先執行："
  echo "   gh auth login"
  exit 1
fi

echo "🏷️  建立 / 更新 ALBO Spots 標準標籤..."
create_label() {
  local name="$1"
  local color="$2"
  local desc="$3"
  gh label create "$name" --repo "$REPO" --color "$color" --description "$desc" --force
}

# 優先級標籤
create_label "P0-critical"     "B60205" "致命阻斷：系統崩潰、資料遺失或資安/成本外洩（絕對阻擋發佈）"
create_label "P1-high"         "D93F0B" "高優先：核心流程異常，下版發佈前必修（阻擋發佈）"
create_label "P2-medium"       "FBCA04" "中優先：功能可用但體驗待優化"
create_label "P3-low"          "C2E0C6" "低優先：文案微調或長期優化"

# 類別與專職單位標籤
create_label "bug"              "D73A4A" "系統缺陷與異常"
create_label "feature"          "0E8A16" "新功能或體驗升級"
create_label "product-research" "5319E7" "產品研究單位：競品實機觀察與文件情報搜集"
create_label "ux"               "F9D0C4" "行動端 UI/UX 設計與介面檢核"
create_label "ai-eval"          "1D76DB" "AI 效果評測：Gemini 準確率、幻覺與 Prompt 評測"
create_label "security-finops"  "E99695" "資安與 API 成本防護（Auth / RLS / Rate Limit / FinOps）"
create_label "devops"           "006B75" "資料庫 Migration、環境變數、Build 與部署維運"

# 流程與閘門標籤
create_label "needs-triage"     "EDEDED" "待總控主管分級與指派 Milestone"
create_label "ready-for-dev"    "0075CA" "規格確認完畢，待工程單位開發"
create_label "in-progress"      "BFDADC" "工程開發或修復進行中"
create_label "qa-verified"      "0E8A16" "品管已獨立驗收通過"
create_label "release-blocker"  "B60205" "本版發佈阻斷項（未結案禁止發佈）"

echo "🎯 建立初始版本 Milestones..."
ensure_milestone() {
  local title="$1"
  local desc="$2"
  local exists
  exists=$(gh api "repos/$REPO/milestones?state=all" --jq ".[] | select(.title == \"$title\") | .number" || true)
  if [[ -z "$exists" ]]; then
    gh api --method POST "repos/$REPO/milestones" -f title="$title" -f description="$desc" >/dev/null
    echo "   ✓ 已建立 Milestone: $title"
  else
    echo "   • Milestone 已存在: $title (#$exists)"
  fi
}

ensure_milestone "v0.1.1" "穩定化修正：修復 AI 預設模型、iPhone 捷徑存檔與 API 資安成本防線"
ensure_milestone "v0.2.0" "資料與體驗升級：保存分類與必點菜色、優化地圖與行程聯動體驗"

if [[ "$SEED_ISSUES" == "true" ]]; then
  echo "📝 匯入初始盤點發現的 6 張 GitHub Issues..."

  gh issue create --repo "$REPO" \
    --title "[Audit][P0] /api/quick-ingest 缺乏身分驗證與防濫用限制，且存在硬編碼 Demo 帳密與本機 IP" \
    --label "security-finops,bug,P0-critical,release-blocker" \
    --milestone "v0.1.1" \
    --body "### 白話問題描述
目前快速匯入接口（/api/quick-ingest）未驗證登入即呼叫 Gemini 與 Google Maps 付費 API，上線後容易遭盜刷導致帳單暴增；此外 Demo 帳密與本機區網 IP 寫死於程式碼中。

### 影響範圍
- \`src/app/api/quick-ingest/route.ts\`
- \`src/app/auth/demo/route.ts\`、\`src/app/actions.ts\`
- \`next.config.ts\`

### 驗收標準
- [ ] 為 \`/api/quick-ingest\` 加上認證與使用頻率限制
- [ ] 限制 Demo 登入僅於開發模式啟用並移除硬編碼帳密
- [ ] 移除 \`next.config.ts\` 硬編碼個人區網 IP
- [ ] 補齊單元測試並通過資安守門員與 QA 驗證"

  gh issue create --repo "$REPO" \
    --title "[Bug][P1] Gemini 預設模型名稱不一致（gemini-3.5-flash），未設環境變數可能導致辨識失敗" \
    --label "bug,ai-eval,P1-high,release-blocker" \
    --milestone "v0.1.1" \
    --body "### 白話問題描述
系統預設 AI 模型名稱與專案計畫不一致，若環境變數未手動設定 \`GEMINI_MODEL\`，使用者貼上貼文後可能靜默回傳空結果，誤以為抓不到景點。

### 影響範圍
- \`src/lib/gemini.ts\`
- \`src/components/IngestionForm.tsx\`

### 驗收標準
- [ ] 修正預設模型為官方穩定版本並補上備援 fallback
- [ ] 同步更新介面提示文案
- [ ] 補上回歸測試並通過 \`ai-eval-specialist\` 黃金測試集基準"

  gh issue create --repo "$REPO" \
    --title "[Bug][P1] iPhone 捷徑分享貼文未真正自動存檔，但通知提示已儲存" \
    --label "bug,P1-high,release-blocker" \
    --milestone "v0.1.1" \
    --body "### 白話問題描述
從 IG/Threads 使用 iPhone 捷徑分享給 ALBO 時，請求未帶登入憑證與 \`autoSave: true\`，實際未存入資料庫，但手機卻顯示「已成功分析並儲存」。

### 影響範圍
- \`src/app/api/download-shortcut/route.ts\`
- \`src/components/IosShortcutModal.tsx\`
- \`src/app/api/quick-ingest/route.ts\`

### 驗收標準
- [ ] 支援使用者專屬捷徑驗證憑證與自動存檔
- [ ] 捷徑通知反映真實存檔筆數或失敗原因
- [ ] 補上 API 與捷徑產生器的回歸測試"

  gh issue create --repo "$REPO" \
    --title "[Bug][P1] 測試套件存在快取路徑 TypeError 警告與 2 處 TypeScript 型別缺漏" \
    --label "bug,P1-high,release-blocker" \
    --milestone "v0.1.1" \
    --body "### 白話問題描述
1. 測試執行時出現 \`Cache lookup skipped: TypeError\`，代表節省 Google Maps API 費用的本地資料庫快取邏輯在測試中未被完整驗證。
2. 執行 \`npx tsc --noEmit\` 時，\`Dashboard.test.tsx\` 與 \`ItineraryPlanner.test.tsx\` 的測試假資料缺少必填欄位 \`created_at\`。

### 影響範圍
- \`src/app/actions.ts\`、\`src/app/actions.test.ts\`
- \`src/components/Dashboard.test.tsx\`、\`src/components/ItineraryPlanner.test.tsx\`

### 驗收標準
- [ ] 補齊本地快取「命中」與「未命中」的雙路徑單元測試，消除 TypeError 警告
- [ ] 補齊測試假資料的 \`created_at\` 欄位，確保 \`npx tsc --noEmit\` 全數零錯誤"

  gh issue create --repo "$REPO" \
    --title "[Feature][P1] 資料庫與收藏庫保留 AI 萃取的「景點分類」與「推薦必點菜色」" \
    --label "feature,devops,ux,P1-high" \
    --milestone "v0.2.0" \
    --body "### 解決的痛點
AI 在匯入預覽階段已萃取出分類與必點菜色，但資料庫表 \`saved_places\` 尚無對應欄位，導致儲存後資訊遺失。

### 驗收標準
- [ ] 由 \`devops-db-steward\` 建立增量 SQL Migration（含 Rollback SQL）
- [ ] \`savePlaces\` 確實寫入 \`category\` 與 \`recommended_items\`
- [ ] 收藏庫卡片顯示分類與必點標籤，並支援依分類篩選"

  gh issue create --repo "$REPO" \
    --title "[Feature][P2] 優化「加入行程」自動預選體驗與多點地圖視覺化" \
    --label "feature,ux,product-research,P2-medium" \
    --milestone "v0.2.0" \
    --body "### 解決的痛點
1. 在收藏庫或地圖點擊「加入行程」目前僅切換頁籤，沒有預選剛才點的地點。
2. 地圖探索目前僅以 OpenStreetMap 單點嵌入呈現，無法一次檢視多景點相對位置。

### 驗收標準
- [ ] 先由 \`product-research\` 觀察標竿競品（Wanderlog / 去趣）的地圖與行程聯動互動
- [ ] 點擊「加入行程」直接帶入該地點供選擇行程與天數
- [ ] 評估並實作多點標記地圖介面"

  echo "✅ 6 張初始 Issues 已建立完成！"
fi

echo "🎉 GitHub 治理環境初始化完成！"
