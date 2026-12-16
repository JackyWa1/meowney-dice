# Meowney Dice《喵喵勇者骰》同步交接（兩個 Antigravity 帳戶共用）

更新：2026-12-16 凌晨（v13 試玩瑕疵全修＋揀門回復舊比例＋彈珠選路暖木化＋骰仔回復 v11 前原樣保留動畫，已打包 `meowney-dice-v13.zip` 待 Muse 下載試玩＆推 GitHub）。任何 Antigravity 帳戶開工前必讀本檔，完工後必更新本檔。

## 同步規則（最重要）
1. GitHub repo `JackyWa1/meowney-dice` main 係唯一真相。開工前先 pull 最新版，唔好用舊本機檔。
2. 做完即 push（或交 zip 俾 Muse 推），commit message 寫版本號＋改咗咩。唔好兩個帳戶同時改同一版。
3. 每次完工更新本檔「進度」同「待做」，寫明 cache 版本、改咗邊啲檔、未驗證事項。
4. 生成圖放 `assets/`，唔好只放 Drive。Drive zip 只係後備，唔係同步來源。
5. 換帳戶接手：先讀本檔＋睇 GitHub 最新 commit，再開工，唔好重問已決定事項（慳 token）。
6. 每次升版必同步更新：`sw.js` `CACHE_NAME`、`index.html` `#tavernVersionTag` 及 `game.js` `APP_VERSION`（酒館右上角版本顯示）。

## 分工
- Wong：大方向、玩法數值拍板。
- Muse（艾路伊路）：遊戲設計師/大腦——設計決定、試玩（五尺寸＋深測 bot）、俾具體意見、生圖（waninter）。
- Antigravity：寫 code——佈局/美術/顯示升級、切圖入位。
- 流程：Antigravity 做 → Muse 試玩俾意見 → Antigravity 改 → 循環到 Wong 叫停。全面升級，唔計生圖成本。

## 鐵律
- 玩法、數值、存檔永遠唔改。`data.js` 唔准改（119,488 bytes，SHA256 `5996d3be...`）。
- 只改佈局/美術/顯示。平衡問題（例如金幣太多）報告俾 Wong 拍板，唔好自己改數值。
- 兼容：iPhone Duo 摺合 466×678、展開 669×951、375/390/430 闊，唔可以橫向溢出/重疊/截字/撳唔到。
- 每次改版升 PWA cache（`sw.js` `CACHE_NAME`）＋酒館版本號（`APP_VERSION`），而家 **v13**。
- 唔好買嘢、唔好俾錢、唔好轉帳戶。

## 進度（2026-12-16 凌晨）
- V5 已上 GitHub Pages：https://jackywa1.github.io/meowney-dice/
- v7–v10：批次手繪美術、VFX、自 host 字體（0 外連）、5 大 Duo 友善粒子、磁石清字、酒館角落版本號。
- v11：戰鬥介面全面升級（對角企位＋逐隻頭向實測翻轉、雕刻木銅頂欄、英雄血條腳下、無貓大頭／無英雄名／無常駐怪名技能、狀態純圖標＋層數撳睇、入戰前全屏介紹、撳貓睇寶物、豐富底部藥水技能古書重擲操作台、搖骰盤入彈跳翻滾逐粒停定＆鎖定唔郁＆相關元素骰著燈；保留現版清新清晰羊皮紙手牌）。
- v12（已推 GitHub `4e2dc95`）：整合 7 張 Muse 新圖去土炮化全非戰鬥介面（雕刻木銅大框、金木按鈕、酒館英雄契約卡、天賦星盤、圖鑑古書 2 列直向網格、成就木銅牌）。
- **v13（本版，未推 GitHub，已打包 `meowney-dice-v13.zip` 待 Muse 下載試玩＆推 main）**：
  - **Cache / 版本號**：同步升至 `v13`（`sw.js` `meowney-dice-pwa-v13`、`index.html` `#tavernVersionTag`、`game.js` `APP_VERSION`）。
  - **1. 戰鬥左上 Toast 開頭被裁（466／669）**：覆寫舊 `.battle-banner` `display: flex; justify-content: center;`，改用 `display: block; text-align: left; white-space: normal; overflow: visible;` 配 `left: 10px` 與適當最大寬度，五尺寸完整顯示首字、0 裁字、0 遮敵人血條。
  - **2. 酒館職業卡「起手 4 白卡」起字被木框遮擋**：調整 `.class-parchment-panel` 上下內距令被動字落喺木橫樑之下，並將 `.class-deck-wrap` 置中排布＋配暖羊皮紙底丸，五尺寸清楚露出唔俾左下／右下貓爪銅角遮住。
  - **3. 未著燈手牌卡名（土牆術／火球術／輕風刺等）過淡**：提升未亮卡亮度對比，並將 `.card-name` 加白＋四向深色描邊，同時保留同可出金光卡嘅清楚層次對比。
  - **4. 怪物介紹「開始戰鬥」掣放大兼確保 Bot／玩家穩撳**：`.battle-intro-card` 設最大高度並將內容區獨立滾動，大型金色「開始戰鬥」掣（`min-height: 54px` / 細高 `48px`）永遠釘底喺視窗內；改為純 `box-shadow` 呼吸光（零 `transform` 抖動，Playwright 零 stability timeout），支援自動 focus、撳半透明底幕及 `Enter`/`Space` 開始。
  - **5. 揀門回復 v12 之前佈局比例＋底部彈珠選路改暖木羊皮紙風**：回復 `.sanctuary-stage-img`（大門、大貓、貼地圓石地台、畫面填滿），保留 `bg-sanctuary-doors.jpg` 暖木外框融合與精簡頂部標題／進度條；底部「毛線球釘板彈珠選路」面板、釘板底色、普通釘／分隔釘／底部門槽與圖例全部由冷藍改為暖橡木古銅羊皮紙風。
  - **6. 骰仔回復 v11 前原樣＋保留暖木骰盤與擲骰動畫**：移除 v11 深黑方格底盒、外框環與灰暗鎖骰濾鏡，還原 v9 原版立體元素骰外觀、原版 `assets/die-*.png` 圖示、原版大小比例（`clamp(38px, 6.2dvh, 50px)`，矮屏 `34–42px`）與原版黃金鎖鏈鎖定樣式；完整保留暖木骰盤融合及擲骰盤入彈跳翻滾、逐粒停定、鎖骰紋絲不動、對應可出牌嘅相關元素骰著燈效果。
  - **五尺寸 Playwright 實測全過（`375×667`、`390×844`、`430×932`、`466×678`、`669×951`）**：0 橫向溢出、0 缺圖、0 console 錯、0 外連請求，`bannerClipX = 0`，`btnBattleIntroStart` 即撳即入戰，鎖骰重擲驗證鎖定骰唔郁且保留元素、其餘 4 粒彈跳逐停＋相關元素骰著燈。
  - **改動檔案**：`index.html`、`style.css`、`game.js`、`sw.js`、`HANDOVER.md`。`data.js` 嚴格無改（119,488 bytes，SHA256 `5996d3be...`）。
- 像素貓試作 Wong 否決，唔好再做像素風。

## 待做/意見
- **待 Muse 下載測試 `meowney-dice-v13.zip`（含深測 bot 驗收），確認後推上 GitHub `JackyWa1/meowney-dice` `main`**。
- 金幣平衡：等 Wong 拍板，唔好自己改。
- 未驗證：真 Duo 手感、Safari 加主畫面、真機音效、全通關。

## 生圖流程（Muse 負責，Antigravity 只俾 prompt）
- waninter.com/generate，入去撳「體驗新版」。生成歷史先係生成圖，素材庫係參考圖；參考圖唔俾 Antigravity，只俾生成圖。
- 每張重新加參考圖、對設定（模型/比例/1K/1張）先生成。
- 圖表/圖標/UI 框用 Nano Banana 3；全屏場景/橫幅/Logo 用 GPT image-2.6-sunburst 質素高。
