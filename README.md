# 紅筆作文批改站 (RedPen Essay Grader)

> 專為教師與英語學習者打造的 **Windows / macOS** 輕量跨平台作文批改桌面軟體。
> **免 API Key、免額外付費**：直接透過你原本已登入的 **Gemini / ChatGPT / Claude** 網頁版批改作文照片，自動回傳配分與 `0–1000` 精確座標，在原圖上直接視覺化標記並匯出批改報告。

[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-1E1D1A?style=flat-square)](#下載與安裝)
[![Tech](https://img.shields.io/badge/Built%20with-Tauri%20v2%20%2B%20React%20%2B%20Rust-B83227?style=flat-square)](#本機開發與打包)
[![Extension](https://img.shields.io/badge/Browser-Chrome%20%7C%20Edge%20%7C%20Brave-1B5E9E?style=flat-square)](#首次設定安裝瀏覽器橋接擴充功能)

![實際批改視覺化成果：手寫英語作文座標標記與右側評分總表](docs/screenshots/04-graded-result.jpg)

---

## 核心特色

| 功能 | 說明 |
| :--- | :--- |
| **自訂評分標準與配分** | 自由輸入評分向度、滿分配分、扣分原則與額外指示，自動加總總分並支援儲存／另存多組本機範本（學測、段考、IELTS 等）。 |
| **多途徑讀取作文圖片** | 支援拖曳照片、選擇檔案，或在視窗內直接按 `Cmd+V` / `Ctrl+V` 貼上截圖，一次管理多張學生作文。 |
| **免 API 費網頁 AI 橋接** | 直接開啟你原本已登入的 Chrome / Edge / Brave 分頁（絕不多開第二個瀏覽器、不吃大量 RAM），自動貼圖與評分 Prompt 並抓回批改結果。 |
| **長圖座標刻度防偏移** | 送圖給 AI 時自動在暫存副本加上 `100–900` 淡紅座標刻度與參考線，大幅降低長手寫作文中下半段位移；軟體內原圖與匯出圖仍維持完全乾淨。 |
| **跨行多框與互動微調** | 支援跨行片語拆分成多個標記框（`boxes_2d`），四色分類（拼字紅／文法橘／語意用字藍／佳句亮點綠），支援點擊雙向聯動、拖曳移動／縮放、手動框選新增標記與「全圖座標校正」滑桿。 |
| **高解析 PNG / PDF 匯出** | 一鍵將原圖、標記框、編號與右側評分總表合成為高解析 PNG 圖檔，或直接列印／另存為 PDF 批改報告。 |

---

## 運作流程一覽

```mermaid
flowchart LR
  S1["1. 輸入評分標準與配分\n(支援本機範本切換)"] --> S2["2. 載入作文圖片\n(拖曳 / 選檔 / 貼上截圖)"]
  S2 --> S3["3. 開啟原本瀏覽器 AI 分頁\nGemini / ChatGPT / Claude\n(自動貼圖與 Prompt)"]
  S3 -->|"本機橋接 127.0.0.1:47832\n自動回傳 JSON 與座標"| S4["4. 原圖座標視覺化\n拖曳微調 + 匯出 PNG / PDF"]
```

> 所有資料僅在你的電腦本機 (`127.0.0.1:47832`) 傳遞，不經過任何第三方中繼伺服器。

---

## 下載與安裝

1. 前往本倉庫右側的 **[Releases](https://github.com/mitsa-ng/redpen-essay-grader/releases)**（或透過下方「本機開發與打包」自行建置），下載對應系統的安裝檔：
   - **macOS**：`紅筆作文批改站-macOS安裝檔.dmg`（Universal，同時支援 Apple Silicon 與 Intel）
   - **Windows**：`紅筆作文批改站-Windows安裝檔.exe`
   - **瀏覽器擴充功能（選用）**：`紅筆作文批改站-瀏覽器擴充功能.zip`（桌面軟體內亦已內附並會自動同步）
2. 安裝並啟動「**紅筆作文批改站**」。

---

## 首次設定：安裝瀏覽器橋接擴充功能（只需做一次，約 30 秒）

為了避免把整個瀏覽器塞進軟體（動輒吃掉 500 MB～1 GB 記憶體）以及避開 Google OAuth 登入風控，本軟體採用「10 MB 輕量桌面端 + 瀏覽器擴充功能」架構，直接使用你原本已登入的瀏覽器。

1. 打開桌面軟體，點擊右上角「**擴充功能設定**」。系統會自動把擴充功能複製到你的 **`文件 (Documents)/紅筆作文批改站-擴充功能`** 資料夾。
2. 在你平常使用的 Chrome 開啟 `chrome://extensions`（Edge 請開啟 `edge://extensions`）。
3. 打開右上角的「**開發人員模式**」。
4. 點擊左上角「**載入未封裝項目**」，選擇 **`文件 / 紅筆作文批改站-擴充功能`** 資料夾。
5. 幾秒內軟體右上角燈號會轉為綠色「**瀏覽器橋接已連線**」，之後即可全程自動化批改。

![擴充功能設定視窗與自動同步路徑](docs/screenshots/02-extension-setup.png)

> 軟體頂部工具列亦內建完整的圖解「**使用教學**」，隨時可點擊查閱操作圖示與排解步驟。

![軟體內建圖解使用教學視窗](docs/screenshots/03-user-guide.png)

---

## 四步批改操作指南

![紅筆作文批改站主工作區：左側步驟 1 至 3、中央畫布與右側評分及手動貼入 JSON 區](docs/screenshots/01-workspace-overview.png)

1. **步驟 1：設定評分標準與配分**
   在左側輸入標準名稱、作文語言、各向度名稱／配分／說明與補充指示，按「儲存」或「另存」保留為常用範本。
2. **步驟 2：載入作文圖片**
   拖曳照片、點「選擇圖片檔案」，或直接按 `Cmd+V` / `Ctrl+V` 貼上截圖。
3. **步驟 3：送出給網頁 AI 批改**
   - 保持勾選「送圖附加 0–1000 參考刻度」（長手寫稿強烈建議開啟）。
   - 點擊 **Gemini**（座標定位最準）、**ChatGPT** 或 **Claude**，擴充功能會自動貼上圖片與 Prompt，待 AI 回覆完自動傳回軟體。
   - 若網站改版導致自動抓取暫時失效，可點 AI 網頁右下角浮動列的「**立即擷取回覆回傳**」，或直接複製 AI 回覆貼到軟體右側的「**手動貼入 AI 回覆 JSON**」輸入框。
4. **步驟 4：座標微調與匯出**
   - 點擊任一標記框可與右側評語雙向聚焦；按住框體可拖曳移動，拉右下角色塊可調整大小。
   - 若整張長圖有些微系統性偏移，點畫布上方「**全圖座標校正**」拉動 ΔY / ΔX / Y 軸縮放即可一次對齊所有標記框。
   - 確認分數與評語後，點右側「**匯出標註 PNG**」或「**PDF**」保存批改報告。

---

## 專案結構

```text
.
├── src/                        # React 18 + TypeScript + Tailwind 前端工作站
│   ├── components/             # RubricEditor, ImageLoader, AiBridgeBar, AnnotationCanvas, GradingSidebar, UserGuideModal
│   ├── services/               # Tauri IPC 與本機 HTTP Bridge 客戶端
│   ├── types/                  # Rubric、Annotation (boxes_2d)、BridgeStatus 型別定義
│   └── utils/                  # Prompt 生成、座標刻度繪製、多層容錯 JSON 解析、PNG 報告合成與單元測試
├── src-tauri/                  # Tauri v2 + Rust (Axum 本機 HTTP 橋接伺服器 127.0.0.1:47832)
├── browser-extension/          # Chrome / Edge / Brave Manifest V3 橋接擴充功能
└── .github/workflows/build.yml # macOS (.dmg) 與 Windows (.exe) 自動建置與 Release 打包工作流
```

---

## 本機開發與打包

### 環境需求
- Node.js 20+
- Rust Toolchain (`rustc` / `cargo`)

### 常用指令

```bash
# 1. 安裝前端依賴
npm install

# 2. 執行型別檢查與前端單元測試
npm run typecheck
npm test

# 3. 執行 Rust 本機橋接伺服器單元測試
cargo test --manifest-path src-tauri/Cargo.toml

# 4. 啟動桌面開發模式
npm run tauri dev

# 5. 建置本機平台安裝檔（macOS .app/.dmg 或 Windows .exe）
npm run tauri build
```

---

## 常見問題

- **為什麼右上角顯示「尚未偵測到連線」？**
  請確認已在 `chrome://extensions`（或 `edge://extensions`）載入 `紅筆作文批改站-擴充功能` 並啟用，點一下擴充功能圖示的「重新檢查連線」或開啟任一 AI 網頁即可恢復連線。
- **ChatGPT / Claude / Gemini 沒有自動貼上圖片怎麼辦？**
  點一下 AI 網頁右下角橋接狀態列的「**重貼圖片**」，系統會重新嘗試三種貼圖策略並同步把圖片寫入系統剪貼簿，必要時點輸入框按 `Cmd+V` / `Ctrl+V` 即可補貼，AI 回覆完成後仍會自動回傳結果。
- **可以離線或不用擴充功能嗎？**
  可以。點擊左側「複製批改 Prompt」自行貼給任何支援看圖的 AI，再把回覆內容貼回右側「手動貼入 AI 回覆 JSON」即可完整使用座標視覺化、微調與匯出功能。
