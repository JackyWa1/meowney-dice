# Meowney Dice《喵喵勇者骰》同步交接（兩個 Antigravity 帳戶共用）

更新：2026-12-15 深夜（v12 戰鬥＋全非戰鬥 7 張新圖去土炮化完成，待 Muse 試玩對比＆推 GitHub）。任何 Antigravity 帳戶開工前必讀本檔，完工後必更新本檔。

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
- 每次改版升 PWA cache（`sw.js` `CACHE_NAME`）＋酒館版本號（`APP_VERSION`），而家 **v12**。
- 唔好買嘢、唔好俾錢、唔好轉帳戶。

## 進度（2026-12-15 深夜）
- V5 已上 GitHub Pages：https://jackywa1.github.io/meowney-dice/
- v7–v10：批次手繪美術、VFX、自 host 字體（0 外連）、5 大 Duo 友善粒子、磁石清字、酒館角落版本號。
- v11：戰鬥介面全面升級（對角企位＋逐隻頭向實測翻轉、雕刻木銅頂欄、英雄血條腳下、無貓大頭／無英雄名／無常駐怪名技能、狀態純圖標＋層數撳睇、入戰前全屏介紹、撳貓睇寶物、豐富底部藥水技能古書重擲操作台、骰盤融合＋搖骰盤入彈跳翻滾逐粒停定＆鎖定唔郁＆元素著燈；保留現版清新清晰羊皮紙手牌）。
- **v12（本版，未推 GitHub，已打包 `meowney-dice-v12.zip` 待 Muse 試玩對比＆合併推送）**：
  - **Cache / 版本號**：同步升至 `v12`（`sw.js` `meowney-dice-pwa-v12`、`index.html` `#tavernVersionTag`、`game.js` `APP_VERSION`）。
  - **7 張 Muse 新圖零白邊精細去背＋全非戰鬥介面「去土炮網絡遊戲風」大整合**：
    1. **通用雕刻橡木古銅大框**（`assets/ui-panel-wood-frame.png`）：9-slice `border-image` 套入所有非戰鬥彈窗與面板，徹底清除冷藍網頁框與螢光青科技掣。
    2. **木雕古銅金邊主按鈕**（`assets/ui-btn-gold-wood.png`）：套入酒館出發、彈珠發射、離開商店、寶箱繼續、圖鑑返回等主要行動掣。
    3. **全屏沉浸揀門聖殿場景**（`assets/bg-sanctuary-doors.jpg`）：移除舊藍框與冗長白字提示盒，3 道發光門與貓勇者直接企喺暖燈石柱圓形地台內。
    4. **酒館英雄契約卷軸職業卡**（`assets/ui-class-scroll-card.png`）：隱藏酒館重複網頁頂欄與 3 粒舊按鈕（改由左上角木銅齒輪＋底部三本古書進入），貓咪立繪居中立於雕刻木拱門內，被動／雙技／起手 4 白卡完整嵌入下方復古羊皮紙。
    5. **貓咖啡星座天賦樹**（`assets/bg-talent-tree.jpg`）：紅／金／紫三分支星盤羊皮紙底圖配半透明深木古銅天賦節點卡。
    6. **奧術圖鑑古舊魔法書**（`assets/bg-codex-book.jpg`）：燭光木桌攤開皮革典籍底圖＋古銅書籤分頁，並將手機圖鑑卡牌修正為 **2 列標準直向網格**（寬屏 3 列），徹底解決舊版卡面拉扁問題。
    7. **貓貓成就橡木鑲銅勳章牌**（`assets/ui-ach-plaque.png`）：成就徽章正中坐入左側圓形銅槽，右側羊皮紙顯示名稱、進度條與領取按鈕。
  - **五尺寸 Playwright 實測全過（`375×667`、`390×844`、`430×932`、`466×678`、`669×951`）**：酒館、成就、天賦、圖鑑、揀門、戰鬥 6 大畫面 30/30 項 0 橫向溢出、0 缺圖、0 console 錯、0 外連請求。
  - **改動檔案**：新增 7 檔（`assets/ui-panel-wood-frame.png`、`assets/ui-btn-gold-wood.png`、`assets/bg-sanctuary-doors.jpg`、`assets/ui-class-scroll-card.png`、`assets/bg-talent-tree.jpg`、`assets/bg-codex-book.jpg`、`assets/ui-ach-plaque.png`）＋ 更新 `index.html`、`style.css`、`game.js`、`sw.js`、`HANDOVER.md`。`data.js` 嚴格無改（119,488 bytes，SHA256 `5996d3be...`）。
- 像素貓試作 Wong 否決，唔好再做像素風。

## 待做/意見
- **待 Muse 試玩 v12（含 v11 戰鬥＋v12 全非戰鬥去土炮化）五尺寸並對比原版寫驗收報告，確認後推上 GitHub `JackyWa1/meowney-dice` `main`**。
- 金幣平衡：等 Wong 拍板，唔好自己改。
- 未驗證：真 Duo 手感、Safari 加主畫面、真機音效、全通關。

## 生圖流程（Muse 負責，Antigravity 只俾 prompt）
- waninter.com/generate，入去撳「體驗新版」。生成歷史先係生成圖，素材庫係參考圖；參考圖唔俾 Antigravity，只俾生成圖。
- 每張重新加參考圖、對設定（模型/比例/1K/1張）先生成。
- 圖表/圖標/UI 框用 Nano Banana 3；全屏場景/橫幅/Logo 用 GPT image-2.6-sunburst 質素高。
