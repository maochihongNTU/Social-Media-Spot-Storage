## 對應 GitHub Issue
<!-- 使用 Fixes #<編號> 可在合併時自動關閉對應 Issue -->
- Fixes #

## 🎯 給主管看的 30 秒白話摘要
- **本次改了什麼**：
- **修改前**：
- **修改後**：

## 🔧 工程交付檢核（Builder）
- [ ] 已遵循 Next.js 16 規範與專案程式碼風格
- [ ] 若為修 Bug，已新增至少 1 支回歸測試證明問題不再復發
- [ ] 本機 `npm run lint`、`npx tsc --noEmit`、`npx vitest run` 全數通過

## ✅ 獨立品管與專職把關（QA & Release Gate）
- [ ] 獨立 Code Review 完成（與實作者不同 Context）
- [ ] `npm run build` 建置成功
- [ ] 瀏覽器核心流程與手機寬度（390px）實測無異常
- [ ] （若動到 AI）AI 效果評測通過，無準確率退步或幻覺
- [ ] （若動到 API/Auth/RLS）資安與成本審查通過
- [ ] （若動到 DB/設定）已備妥增量 SQL Migration 與 `.env.example` 更新
- [ ] 已更新主管版修改 Log（`docs/CHANGELOG_EXECUTIVE.md` 與 `docs/logs/executive/`）

## 🚦 人類主管最終確認
- [ ] **已獲人類主管審閱主管版修改 Log 並明確同意推送發佈**
