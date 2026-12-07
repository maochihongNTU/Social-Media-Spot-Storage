# Supabase 資料庫增量遷移（Migrations）管理規範

本目錄由 **維運與資料庫管理員（`devops-db-steward`）** 維護。

## 命名規則
```text
YYYYMMDDHHMMSS_<簡短英文描述>.sql
# 範例：20261208100000_add_place_category_and_recommended_items.sql
```

## 撰寫鐵則
1. **增量且冪等**：永遠使用 `IF NOT EXISTS` / `IF EXISTS`，不可刪表重建既有正式資料表。
2. **必附回滾腳本（Rollback）**：每個 Migration 檔案開頭註解必須寫清楚復原用的 SQL 指令。
3. **同步驗證 RLS**：新增資料表或欄位若影響權限，必須同步更新 Row Level Security Policy。
4. **上線前提醒主管**：凡包含新 Migration 的版本，必須由 `executive-scribe` 在主管版修改 Log 的「需要主管確認或協助事項」中明確提示需於 Supabase SQL Editor 執行。
