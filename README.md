# 零一檔案：數位方舟修復計畫（14 磁區 ARG 實境解謎架構）

本專案為可**直接部署到 Vercel** 的純靜態實境解謎網站（免 `npm install`、免打包編譯），已完成 **第 1 關（Sector 01：數位科技基本概念）** 並預留 **第 2～14 份投影片** 的無痛擴充插槽。

## 檔案結構

```text
digital-ark-arg/
├── vercel.json              # Vercel cleanUrls 與 /ch01 ～ /ch14 短網址設定
├── index.html               # 14 磁區總控台大廳（進度儀表板 + 特勤員登錄 + 匯出總報告）
├── css/
│   └── ark-theme.css        # 共用深海青藍終端機樣式（手機／平板／桌機 RWD）
├── js/
│   ├── levels-config.js     # 14 關設定總表（新增關卡只要改這裡！）
│   └── ark-core.js          # 共用核心引擎（音效、語音、跨關存檔、提示、驗證碼、示波器試聽）
└── levels/
    ├── ch01.html            # 第 1 關完整互動實境解謎（涵蓋 1-1 ～ 1-4）
    └── _template.html       # 未來第 2～14 關可直接複製套用的標準骨架
```

## 部署至 Vercel（3 分鐘上線）

1. 將解壓縮後的 `digital-ark-arg` 資料夾內容上傳至新的 **GitHub Repository**。
2. 前往 [vercel.com](https://vercel.com) → 點擊 **Add New → Project** → 匯入該 Repository。
3. **Framework Preset** 選 `Other`（Root Directory 留空，Build Command 與 Output Directory 皆留空），直接按下 **Deploy**。
4. 部署完成後：
   - 總控台網址：`https://你的專案.vercel.app/`
   - 第 1 關直達網址：`https://你的專案.vercel.app/ch01`

## 後續新增第 2～14 關的方法

1. 將 `levels/_template.html` 複製為 `levels/ch02.html`（以此類推至 `ch14.html`）。
2. 把下一份投影片交給我，並說「沿用《數位方舟》架構幫我產生 `levels/ch02.html`」。
3. 開啟 `js/levels-config.js`，把 `CH02` 的 `unlocked` 改為 `true`，並更新 `title`、`subtitle`、`topics`。
4. Push 到 GitHub，Vercel 會在數秒內自動重新部署，且學生的前幾關紀錄不會遺失！

> 註：若日後想把通關成績寫入 **Firebase Firestore** 做全班排行榜，只需在 `js/ark-core.js` 的 `saveLevelState()` 中加入 Firestore 寫入程式碼，14 關會同時自動生效。

## Sector 01 教師解答速查表

| 節點 | 任務 | 正確答案 |
| :--- | :--- | :--- |
| **1-1** | 1A DIKW 流程鏈 | 資料取得 → 資料（成績） → 資料處理 → 資訊（總分／排名） → 資料分析 → 知識（選派選手） → 採取行動 → 智慧（教戰守則） |
| **1-1** | 1B GIGO 資料清理 | 缺值：`補值`；`-99.9秒`：`刪值`；`男/女 → 1/0`：`轉換` |
| **1-1** | 1C 資料處理方式 | ① 振興券機臺：`交談式 + 即時`；② 薪資/閱卷：`批次`；③ ATM：`即時 + 連線 + 交談式`；④ 搶票百台伺服器：`分散式` |
| **1-1** | 1D 儲存單位 | 假標籤：`(D) 250 × 2⁴⁰ bits`（應為 2³³）；32GB 存 5MB：`約 6,500 張`；TB/KB 指數：`30` |
| **1-2** | 2A～2D 數字系統 | 偽造門卡：`(2410)₄`；總和：`306`；2010₁₀→16 進位：`07DA`（亦接受 `7DA`）；10010111.11₂→8 進位：`227.6` |
| **1-3** | 3A 文字編碼 | `41 5A 38` → `AZ8`；α族 12 符號最少：`4 bits`；臺灣繁中編碼：`Big5` |
| **1-3** | 3B 影像 | 放大出現鋸齒：`點陣圖`；256 灰階：`8 bits`；全彩 24 bits：`16,777,216` 色 |
| **1-3** | 3C 聲音 | 44100Hz：`每秒取樣 44,100 次`；650MB CD 最多完整錄製：`12` 首 |
| **1-4** | 4A～4C 演進史 | 一真空管、二電晶體、三 IC、四 VLSI、五 AI；MSI：`100～1,000`；趨勢：體積變小、存取時間變短、其餘變大/強/快/高/複雜；時間軸：1940s → 1960s → 1970s → 1990s → 2000s |
| **FINAL** | 最終啟動碼 | 金鑰碎片：`DA7A` ＋ 「台」字 Unicode：`53F0` |
