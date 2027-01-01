# OpenDo

**[繁體中文](README.md) | [English](README.en.md)**

**先有知識，再有行動。**

Dawn Studio 項目，現已上線：https://opendo.dawnstudio.app

此 repo 為已初始化並上線之 landing page 原始碼；頁面本身載有項目的 END GOAL、ROADMAP 及現時 STATUS。

## 記錄與帳戶

未登入時，記錄存於瀏覽器（`opendo-log`）。登入後，記錄由 OpenDo 自有的 D1 擁有：每個用戶、日期及行動各佔一行（`schema.sql`），故同一裝置重複合併亦不會增加記錄。行動中輸入的名字不會離開裝置。

- API：`functions/api/[[path]].js`。登入：`@dawn-studio/auth`，以自動生成的副本存於 `functions/_vendor/`，因 Cloudflare Pages 在此不會安裝套件（更新方法見 `test/vendor.mjs`）。
- Pages 項目的 bindings：`ACCOUNTS_DB`（D1，先套用 auth 套件的 `schema.sql`，再套用此 repo 的）及 `RESEND_API_KEY`（secret）。Preview 與 production 各用獨立資料庫。未設定時，頁面會隱藏登入功能，只使用裝置上的記錄。
- 測試：`cd test && npm ci && npm test`。

由一人與 AI 公開建造 — Dawn Studio。
