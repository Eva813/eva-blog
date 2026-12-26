---
title: Next.js 16.3 給 AI Agent 的開發工具：AGENTS.md、Skills 與驗證流程
date: 2026-12-26
tags:
  - Next.js
  - AI
  - Agent
  - MCP
  - 開發工具
categories:
  - AI
---

## 這次改進在解決什麼

Next.js 16.3 的 AI 改進，目的是讓 AI 寫程式工具（例如 Claude Code、Cursor、Codex）把 Next.js 寫得更正確。
- 這些工具幫助的是開發流程，不是替網站直接加入 AI 功能。

本文以 2026 年 6 月的預覽版文章 [Next.js 16.3: AI Improvements](https://nextjs.org/blog/next-16-3-ai-improvements) 為閱讀依據，並對照 8 月發布的 [Next.js 16.3 正式版](https://nextjs.org/blog/next-16-3) 與現行文件。以下先整理工具，再談如何依專案需求採用。

**快速理解**：

1. 讓 AI 讀取與專案版本相符的 Next.js 文件。
2. 用 Skills 固定多步驟開發流程，並用瀏覽器確認實際結果。
3. 遇到錯誤提示時先由人判斷取捨，再讓 AI 依官方文件修正與驗證。

| AI 常見的問題 | 16.3 的對應做法 |
| --- | --- |
| 使用過時或錯誤的 API | 文件跟著專案版本走，由 `AGENTS.md` 指向正確版本 |
| 多步驟工作容易漏做 | 使用官方 Skills，提供可重複的作業流程 |
| 修改後看不到執行結果 | 使用 `agent-browser` 操作真正的瀏覽器 |
| 不知道錯誤該怎麼修 | 錯誤訊息附帶解決方式與專屬文件 |
| 只想確認能否編譯，卻要跑完整 `next build` | 透過 MCP 工具檢查單一路由或整個專案 |

## 升級與基本設定

升級後，在 AI coding agent 能被 Next.js 偵測到的環境中執行 `next dev`，Next.js 會在 `AGENTS.md` 建立或更新管理區塊：

```bash
npm install next@latest
npm run dev
```

若使用 Next.js 16.1 或更早版本，可手動執行 codemod 建立說明：

```bash
npx @next/codemod@canary agents-md
```

使用 16.3 但沒有看到區塊時，先確認 Next.js 有偵測到 AI coding agent，且沒有在設定中停用 `agentRules`。

- 將自動產生的區塊原樣提交。若只從 diff 刪掉它，`next dev` 可能再次產生未提交變更。
- 將專案規則寫在管理區塊之外；Next.js 更新區塊時會保留其他內容。
- 不想自動管理此區塊時，可在 `next.config.ts` 設定：

```ts
const nextConfig = {
  agentRules: false,
}

export default nextConfig
```

## 逐項工具介紹

### 1. `AGENTS.md` 與內建文件

**用途**：讓 AI 讀到與專案相同版本的 Next.js 文件。

文件會指向專案的 `node_modules/next/dist/docs/`，避免 agent 只依賴訓練資料中的舊 API。在 monorepo 中，文件依 `AGENTS.md` 所在位置解析，因此要確認該位置能找到對應的 `next` 套件。

**建議在區塊外補充專案規則**：

- 資料夾與命名慣例
- 不可任意修改的舊程式
- 修改後必須執行的檢查
- 專案使用的測試與部署指令

### 2. 官方 Skills

**用途**：處理只靠文件無法完整走完的多步驟工作。

| Skill | 做什麼 | 可以這樣對 AI 說 |
| --- | --- | --- |
| `next-dev-loop` | 修改後檢查瀏覽器畫面、主控台、網路與元件 | 「每次修改後，確認頁面在 runtime 正常執行」 |
| `next-cache-components-adoption` | 分批或一次導入 Cache Components | 「在這個專案導入 Cache Components」 |
| `next-cache-components-optimizer` | 優化指定路由的直接載入與連結切換 | 「讓 `/settings` 到 `/dashboard` 可以立即切換」 |
| `next-partial-prefetching-adoption` | 啟用 Partial Prefetching，逐步讓連結重用共用載入外框 | 「導入 Partial Prefetching」 |

前三個 Skills 出現在 16.3 預覽版文章中；`next-partial-prefetching-adoption` 是正式版新增的第四個 Skill。

安裝時可將最後的 Skill 名稱替換成需要的功能：

```bash
npx skills add vercel/next.js --skill next-dev-loop
```

若已透過 skills.sh 安裝舊的知識型 Skills，執行以下指令可更新安裝清單並移除已淘汰的項目：

```bash
npx skills update
```

官方淘汰舊知識型 Skills，是因為它們原本教 AI App Router 慣例與快取 API；現在這些知識改由 `AGENTS.md` 指向內建文件。Skills 因此更適合用於需要多步驟操作的工作。

#### `next-dev-loop` 如何運作

| 來源 | 可以取得的資訊 |
| --- | --- |
| `/_next/mcp`（框架端） | 路由、伺服器紀錄、編譯問題 |
| `agent-browser`（瀏覽器端） | 畫面結構、主控台、網路請求、React 元件樹 |

它把「修改、編譯、重新載入、檢查畫面與瀏覽器訊息」串成可重複的回饋循環。安裝後，可以在請求中加入：

```text
After every edit, verify the page still works at runtime using the next-dev-loop skill.
```

#### Cache Components 的導入模式

`next-cache-components-adoption` 支援兩種模式：

- **分批導入（Incremental）**：先用一個 PR 讓所有路由暫時不進行限制檢查，再逐一處理。
- **直接導入（Direct）**：在同一個分支完整修改所有路由。

adoption Skill 會逐一處理功能，在工作範圍邊界與使用者確認；每輪依錯誤提示讀取對應文件、套用修正，再透過 `next-dev-loop` 驗證。

`next-cache-components-optimizer` 會把「點擊時希望立即出現的 UI」轉成 `instant()` 測試，再反覆修正到測試通過。它會檢查直接開啟網址，以及透過連結切換頁面兩種路徑；通過的回歸測試會和程式修改一起提交。

### 3. `agent-browser`

**用途**：讓 AI 操作真正的瀏覽器，也能查看 React 元件樹、重新渲染與等待中的資料。

`next-dev-loop` 需要 `agent-browser` 0.27 以上版本：

```bash
npm install -g agent-browser@^0.27
```

使用 React 相關指令時，需要啟用 React DevTools：

```bash
agent-browser --enable react-devtools
```

`next-dev-loop` 會在啟動瀏覽器時帶上 React DevTools 設定；自行操作 `agent-browser` 時，才需要留意這個旗標。原本的實驗工具 `next-browser` 已併入 `agent-browser`，因此 Next.js 以外的專案也能使用一般瀏覽器檢查功能。

| 指令 | 用途 |
| --- | --- |
| `react tree` | 列出元件樹 |
| `react inspect <fiberId>` | 查看單一元件 |
| `react renders start` / `react renders stop` | 記錄哪些元件重新渲染 |
| `react suspense --only-dynamic --json` | 找出哪些資料讓畫面卡在等待狀態 |

### 4. 錯誤訊息直接附上解決方式

Instant Insight 是開發時的錯誤提示。啟用 Cache Components 後，若未快取的資料存取（例如 `fetch()` 或 `connection()`）發生在 `<Suspense>` 邊界之外，可能阻止路由預先渲染或即時切換；此時提示會列出可選的處理方式。

啟用 Cache Components 的基本設定如下；依官方文件也要明確設定 `partialPrefetching`：

```ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
}

export default nextConfig
```

這三個選項不是單純的錯誤修補，而是對載入體驗與資料重用方式的取捨：

| 解決方式（對應寫法） | 白話說明 |
| --- | --- |
| `Stream`（用 `<Suspense>`） | 先顯示非空的外框或佔位畫面，資料載入完成後再補上動態內容；適合不該阻塞整頁的資料 |
| `Cache`（用 `"use cache"`） | 對可重用的資料或元件啟用快取；需考慮資料更新與快取失效，且不適用於 `connection()` |
| `Block`（設定 `export const instant = false`） | 明確接受此路由阻塞並關閉即時渲染檢查；適合產品上確實接受等待的頁面，不是讓頁面更快的修補 |

例如，像是登入後才看得到、而且需要顯示最新狀態的內容，可以放在 `<Suspense>` 裡，讓頁面其他部分先顯示，資料準備好後再載入這段內容；如果資料可以重複使用，而且已規劃好更新快取的方式，就可以考慮快取。只有在「整個頁面等資料載入後再顯示」符合預期時，才選擇 Block。最後仍要依資料是否需要即時更新、頁面體驗和快取更新方式來決定。

**建議流程**：

1. 確認 AI 能操作瀏覽器；若尚未設定，可先安裝 `next-dev-loop` Skill。
2. 在瀏覽器的錯誤提示視窗中，先自己決定要用哪一種解決方式（例如選 `Stream`）。
3. 點視窗上的「Copy prompt」按鈕，會複製一段已包含你所選方式的提示詞。
4. 把這段提示詞貼到你使用的 AI 工具（如 Claude Code、Cursor）。

終端機與 CI 紀錄也會列出相同的三種選項，但「Copy prompt」按鈕只在瀏覽器的錯誤提示視窗中。

複製出來的提示詞會要求 AI：

1. 確認能操作瀏覽器。
2. 找出出錯的程式碼，只修改相關範圍；若需要擴大修改，先詢問使用者。
3. 閱讀該錯誤的文件頁，依照標準寫法修正。
4. 套用選定的解決方式，不加入多餘註解。
5. 重新載入頁面確認畫面。
6. 確認靜態外框實際有內容；若 `<Suspense>` 包住整個頁面，或使用 `fallback={null}`，可能讓外框雖然存在卻是空的。
7. 若修改了共用元件，一併檢查其他頁面。

錯誤專屬文件可在 `nextjs.org/docs/messages` 找到。目前已有十多個錯誤頁面，每頁包含標準寫法、各解決方式的取捨與常見陷阱。例如未快取的 `fetch()` 對應 `blocking-prerender-dynamic`。

### 5. MCP 伺服器的編譯工具

**用途**：向正在執行的 `next dev` 查詢編譯問題，不必每次只為了確認編譯狀態就執行完整 `next build`。它不能取代正式 build 或測試。

- `compile_route`：檢查單一頁面。
- `get_compilation_issues`：檢查整個專案。

`next-dev-loop` 會直接使用 `/_next/mcp`，不需要另外設定 MCP 用戶端。若要讓其他 AI 工具直接使用這些能力，可在專案根目錄的 `.mcp.json` 加入 `next-devtools-mcp`：

```json
{
  "mcpServers": {
    "next-devtools": {
      "command": "npx",
      "args": ["-y", "next-devtools-mcp@latest"]
    }
  }
}
```

啟動 `next dev` 後，`next-devtools-mcp` 會自動尋找正在執行的 Next.js。MCP 伺服器原有的知識庫、升級與 Cache Components 輔助工具已移除，因為內建文件已能取代。

### 6. 文件的 Markdown 版本

**用途**：在 Next.js 官方文件網址後面加上 `.md`，取得適合提供給 AI 的 Markdown 版本；也可透過 HTTP 標頭 `Accept: text/markdown` 要求 Markdown 回應。

- 適用所有文件頁，包含錯誤說明頁。
- 這是讀取文件的方式，不是網站前端要串接的 API；一般瀏覽或開發自己的網站都不需要處理這個標頭。
- [`llms.txt`](https://nextjs.org/docs/llms.txt) 是文件索引；[`llms-full.txt`](https://nextjs.org/docs/llms-full.txt) 提供合併後的文件。

**實際使用範例**：在終端機下載 `fetch` 的官方文件 Markdown，然後請能讀取本機檔案的 AI 程式工具參考它回答或修改程式：

```bash
curl -L "https://nextjs.org/docs/app/api-reference/functions/fetch.md" \
  -o /tmp/next-fetch-doc.md
```

接著在 AI 工具中輸入：「請先閱讀 `/tmp/next-fetch-doc.md`，再依照文件說明檢查這個專案的 `fetch` 用法。」這只是把文件提供給 AI 參考，不是替網站前端呼叫 API；用完可刪除暫存檔。

## 實際開發怎麼搭配

可以把工具串成以下循環：在開頭講清楚需求與驗收條件，讓 agent 執行修改和測試，最後由人確認結果。

1. 在 `AGENTS.md` 補上專案規則與不可修改範圍。
2. 執行 `next dev`，確認 AI 能取得目前安裝版本的文件。
3. 對 AI 說明要修改的功能與驗收條件。
4. 使用 `next-dev-loop` 操作瀏覽器並檢查執行結果。
5. 遇到錯誤時，使用「Copy prompt」搭配專案限制。
6. 人工審查程式差異、測試與權限邏輯。

> 流程中的第 3、4、5 步可以由 AI 執行；第 6 步一定要由人把關。

## 哪些 AI 開發做法也適用於其他框架？

以下是我的延伸整理，並非 Next.js 官方內容。可以帶走的是通用做法：給 AI 正確的資料、固定的流程，以及看得到執行結果的工具。Next.js 專屬的套件則不能直接搬到其他框架。

| 做法或工具 | 換到其他框架能否沿用 | 實際上怎麼做 |
| --- | --- | --- |
| `AGENTS.md` 專案指引 | 可沿用，但需使用支援讀取此檔的 AI 工具 | 寫下專案使用的框架與版本、程式慣例、檢查指令及修改限制；換框架時更新相關內容 |
| 提供 AI 對應版本的文件 | 做法可沿用 | 告訴 AI 專案使用的框架與版本，並提供該版本的官方文件，避免它照著不相符的 API 撰寫 |
| `agent-browser` 瀏覽器操作 | 瀏覽器操作可沿用；React 專用檢查只適用 React | 用它檢查畫面、瀏覽器主控台和網路請求；需要檢查元件時，改用該框架支援的工具 |
| 自訂 Skills | 可沿用概念，需確認 AI 工具支援 Skills | 把常重複的工作（例如修改後檢查頁面）整理成明確步驟，供 AI 工具重複使用 |
| 錯誤提示中的「Copy prompt」 | 可參考做法，提示內容不能照搬 | 提供錯誤訊息、相關程式碼和框架版本，請 AI 依官方文件修正並驗證結果 |
| Next.js 專用 MCP 工具與 `next-dev-loop` Skill | 不能直接用在其他框架 | 改用該框架提供的開發工具；若沒有，就用專案既有的 build、型別檢查及測試指令 |
| `llms.txt` 與 Markdown 格式文件 | 視該框架官方文件是否提供 | 先查官方文件有沒有文件索引或 Markdown 版本；若沒有，直接提供相關文件網址或內容給 AI |

### 依技術找工具

| 你使用的技術 | 可以先嘗試 |
| --- | --- |
| Vue | `vuejs.org/llms.txt` |
| Nuxt | 官方 MCP 伺服器、`llms.txt` |
| Quasar | 可參考 [`@quasar/mcp`](https://www.npmjs.com/package/@quasar/mcp) 套件文件確認安裝與設定方式 |
| 任何網頁或純 JavaScript | `agent-browser` 或 [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) |

### 純 JavaScript 專案的起步方式

1. 寫一份簡短的 `AGENTS.md`，包含啟動方式、測試指令與不可修改的檔案。
2. 安裝一個瀏覽器工具，讓 AI 修改後能自行開啟頁面檢查。
3. 補上 lint、測試與型別檢查指令，給 AI 明確的驗收標準；想做型別檢查，可使用 JSDoc 搭配 TypeScript 的 `checkJs`。
4. 同一套流程重複後，再將它寫成 Skill。

## 導入順序與注意事項

建議先完成前兩項，再依需求增加其他工具。

- [ ] 升級並確認 `AGENTS.md` 已寫入，補上專案規則。
- [ ] 安裝 `agent-browser` 與 `next-dev-loop`，用一個小功能試跑。
- [ ] 視需要將 `next-devtools-mcp` 加到 `.mcp.json`。
- [ ] 想改善效能時，挑一頁試用 Cache Components。

> **注意事項**
>
> - Cache Components 以 App Router 為前提，舊寫法專案要先評估升級成本。
> - AI 檢查通過不代表商業邏輯正確；重要計算與權限仍要有測試及人工確認。
> - 公司專案要先確認哪些程式與資料可以交給 AI；瀏覽器測試應使用假資料。

## 參考資料

- [Next.js 16.3](https://nextjs.org/blog/next-16-3)
- [Next.js 16.3: AI Improvements](https://nextjs.org/blog/next-16-3-ai-improvements)
- [AI Coding Agents 指南](https://nextjs.org/docs/app/guides/ai-agents)
- [Cache Components 設定](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents)
- [blocking-prerender-dynamic 錯誤說明](https://nextjs.org/docs/messages/blocking-prerender-dynamic)
