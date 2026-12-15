# Meowney Dice《喵喵勇者骰》同步交接（兩個 Antigravity 帳戶共用）

更新：2026-12-15。任何 Antigravity 帳戶開工前必讀本檔，完工後必更新本檔。

## 同步規則（最重要）
1. GitHub repo `JackyWa1/meowney-dice` main 係唯一真相。開工前先 pull 最新版，唔好用舊本機檔。
2. 做完即 push（或交 zip 俾 Muse 推），commit message 寫版本號＋改咗咩。唔好兩個帳戶同時改同一版。
3. 每次完工更新本檔「進度」同「待做」，寫明 cache 版本、改咗邊啲檔、未驗證事項。
4. 生成圖放 `assets/`，唔好只放 Drive。Drive zip 只係後備，唔係同步來源。
5. 換帳戶接手：先讀本檔＋睇 GitHub 最新 commit，再開工，唔好重問已決定事項（慳 token）。

## 分工
- Wong：大方向、玩法數值拍板。
- Muse（艾路伊路）：遊戲設計師/大腦——設計決定、試玩（五尺寸＋深測 bot）、俾具體意見、生圖（waninter）。
- Antigravity：寫 code——佈局/美術/顯示升級、切圖入位。
- 流程：Antigravity 做 → Muse 試玩俾意見 → Antigravity 改 → 循環到 Wong 叫停。全面升級，唔計生圖成本。

## 鐵律
- 玩法、數值、存檔永遠唔改。`data.js` 唔准改（119,488 bytes）。
- 只改佈局/美術/顯示。平衡問題（例如金幣太多）報告俾 Wong 拍板，唔好自己改數值。
- 兼容：iPhone Duo 摺合 466×678、展開 669×951、375/390/430 闊，唔可以橫向溢出/重疊/截字/撳唔到。
- 每次改版升 PWA cache（sw.js CACHE_NAME），而家 v9。
- 唔好買嘢、唔好俾錢。

## 進度（2026-12-15 晚）
- V5 已上 GitHub Pages：https://jackywa1.github.io/meowney-dice/
- v7 第二階段：第一批圖入位（勝敗橫幅、狀態/UI 圖標、彈珠、卡背、Act1 高清怪、場景橫幅、服務圖標），名牌貼頭、貓怪距離、Duo 展開填滿。Muse 試玩 pass。
- v8 第三階段：戰鬥 VFX 刀光/粒子、可出卡金光、清部分 emoji。
- v9：第二批圖入位（Logo、商人頭像、8 卡面、10 天賦、18 成就），253 檔 0 缺圖。Muse 試玩中，pass 後推 GitHub。
- waninter 積分剩 145。像素貓試作 Wong 否決，唔好再做像素風。

## 待做/意見
- Emoji 未清晒（tavern/doors/codex/event 仲有），繼續換手繪圖標。
- 可出卡金光偏弱，加強。
- 貓怪距離仍近，貓頭掂怪腳，再拉開。
- 磁石彈珠 N/S 細字殘痕，清乾淨。
- 金幣平衡：中段 401 金 vs 商店價 24–45，等 Wong 拍板，唔好自己改。
- 自 host 字體（Google Fonts 外連）。
- 未驗證：真 Duo 手感、Safari 加主畫面、存檔重開、真機音效、全通關。

## 生圖流程（Muse 負責，Antigravity 只俾 prompt）
- waninter.com/generate，入去撳「體驗新版」。生成歷史先係生成圖，素材庫係參考圖；參考圖唔俾 Antigravity，只俾生成圖。
- 每張重新加參考圖、對設定（模型/比例/1K/1張）先生成。
- 圖表/圖標用 Nano Banana 3；橫幅/Logo 用 GPT image-2.6-sunburst 質素高。
