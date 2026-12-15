# 《喵喵勇者骰》Meowney Dice — 完整交接紀錄與對話摘要（V3 PWA 版）

> **目的**：本文件專為「轉入本機 Antigravity（Local Antigravity IDE / App）」及 Google Drive 永久備份而整理，包含完整對話決策、檔案結構、美術切圖來源、已完成實裝與驗證結果，以及開新本機對話時可直接複製的啟動 Prompt。

---

## 1. 專案總覽與線上網址
- **遊戲名稱**：《喵喵勇者骰》Meowney Dice（《骰子元素師》貓咪主題重製企劃）
- **GitHub 公開倉庫**：`https://github.com/JackyWa1/meowney-dice`（分支：`main`）
- **線上遊玩／手機 PWA 網址**：`https://jackywa1.github.io/meowney-dice/`
- **視覺定位**：
  - **戰鬥上區**：*《點點英雄：骰子傳說》* Lineless 2.5D 中軸對視戰鬥場景（怪物中上、主角貓背影中下）＋ Canvas 刀光與粒子 VFX
  - **戰鬥下區與整體材質**：*《骰子元素師》* 暖木雕、羊皮紙卡牌、金角深藍牌桌框、元素弧形絲帶與木雕 5 骰槽
  - **選門房間**：*Meowney Dice* 自家 2.5D 石木八角貓爪聖殿（左／頂／右三道純色無字神秘門，無文字／怪獸劇透，點擊後貓貓勇者行過去開門）

---

## 2. 本機檔案與資料夾結構（`meowney-dice/`）
- `index.html`：9:16 單屏戰鬥與大廳 HTML 結構、PWA Meta（`viewport-fit=cover`、`apple-mobile-web-app-capable`、`manifest.webmanifest`、`apple-touch-icon.png`）。
- `style.css`：全部 V2/V3 主題樣式、金角深藍牌桌（`border-image`）、弧形絲帶、八角聖殿透視門位與行步彈跳動畫、商店櫃檯、5 尺寸響應式規則（`375×667`、`390×844`、`430×932`、`466×678`、`669×951`）。
- `data.js`：**核心數值與資料庫（未更動玩法數值）**——7 職業、14 主動技、106 卡牌（含領域／雙面／詛咒）、42 怪物與被動、27 貓咪寶物、8 附魔、4 藥水、天賦樹與成就。
- `game.js`：完整戰鬥／商店／營地／奇遇／毛線球 Plinko／`localStorage` 存檔邏輯＋顯示層與 VFX：
  - `battleVfx`（Canvas 光弧、星芒與元素爆發粒子）
  - `renderDoors()` + `walkHeroToDoorAndEnter()`（無字純色門＋行過去開門動畫）
  - `plinko`（物理重力提速至 `1750`，落球約 `~2.95s`）
  - `preloadMeowneyAssets()`（開機預載全部圖片資產）
  - Service Worker（`./sw.js`）自動註冊
- `manifest.webmanifest` & `sw.js`：PWA 設定與離線快取（目前版本 `CACHE_NAME = 'meowney-dice-pwa-v3'`；**每次更新程式或圖檔記得升版如 `v4`**）。
- `assets/`（共 **175 個已壓縮最佳化檔案**，總大小約 **6.2 MB**，整體部署 zip 約 **5.9 MB**）：
  - 場景：`bg-act1/2/3.jpg`、`bg-tavern.jpg`、`bg-shop-counter.jpg`
  - 聖殿與門：`ui-sanctuary-stage.png`、`door-monster/elite/boss/event/shop/chest/camp.png`
  - 戰鬥 UI 組件：`ribbon-fire/ice/wind/earth/light/dark/curse.png`、`ui-table-frame.png`、`ui-dice-trough.png`、`ui-potion-pouch.png`、`ui-enemy-nameplate.png`、`ui-passive-pill.png`、`ui-reroll-btn.png`、`ui-deck-scroll.png`、`ui-gear.png`、`ui-turn-fist.png`
  - 角色與怪物：7 正面貓 `cat-*.png`、7 背面貓 `cat-back-*.png`、42 隻怪物 `mon-*.png`（含自製補齊的 Act 1 14 隻怪物）
  - 卡牌／骰子／寶物／藥水／圖示：16 張 `card-art-*.jpg`、9 個 `die-*.png`（7 元素＋鎖／冰凍）、7 寶石 `gem-*.png`、4 藥水 `potion-*.png`、27 寶物 `relic-*.png`、14 技能 `skill-*.png`、3 本書 `book-*.png`
  - PWA 圖示：`icon-192.png`、`icon-512.png`、`apple-touch-icon.png`

---

## 3. 本對話已完成之實裝與驗證摘要
1. **第一批／第二批 Banana 3 素材切圖＋補全 Act 1 怪物表**：
   - 使用連通域分離＋邊緣去背裁切全部精靈圖與 UI 組件。
2. **Phase 2 → V3 完整重構**：
   - 戰鬥畫面依 `IMG_1239.jpeg` 對齊為中軸縱深構圖、弧形元素絲帶、金角深藍牌桌、暖羊皮紙未亮牌與木雕骰槽。
   - 選門畫面依 `IMG_1245.png` 與「無文字／不劇透／自家奇幻風」要求，實作八角形貓爪聖殿＋7 色輪廓神秘門＋貓咪行過去動畫。
   - 商店加入 `bg-shop-counter.jpg` 店長櫃檯、修正卡名切頂與單行 `買入` 按鈕。
   - 全部圖片經 Retina 縮放與 `pngquant` 壓縮，由 `34.5 MB` 降至 `~5.9 MB`。
3. **瀏覽器實機驗證（通過）**：
   - `data.js`、`game.js`、`sw.js` 語法通過。
   - 五個視窗（`375×667`、`390×844`、`430×932`、`466×678`、`669×951`）實機檢驗：`ConsoleErrors: 0`、`PageErrors: 0`、破圖 `0`、無橫向溢出、375×667 角色間距保留 `11.56 px`。
   - Plinko 落球時間由 `8.3s` 加速至 `2.95s`。
4. **待後續本機／實機繼續測試與可擴充項目**：
   - 營地（Camp）、精英／Boss 完整通關流程、事件交互（賭場／融卡／血祭壇／附魔祭壇）全線深度實測。
   - iOS Safari 實機「加到主畫面」全螢幕體驗與雙螢幕實機觸控手感微調。
   - `ui-enemy-nameplate.png` 目前預留於 `assets/`，可視需要套用到 `.arena-enemy-hud` 加強金屬名牌質感。

---

## 4. 嚴格開發紅線（交給本機 Antigravity 務必遵守）
- **不可隨意修改 `data.js` 數值或刪除 `game.js` 核心戰鬥／遺物／附魔／抽卡／存檔邏輯**，僅能調整表現層（`index.html`、`style.css`、render/VFX）或經明確確認的 Bug。
- 修改任何檔案並準備推上 GitHub Pages 時，務必同步更新 `sw.js` 的 `CACHE_NAME`（例如 `meowney-dice-pwa-v4`）。

---

## 5. 本機開啟 Antigravity 時可直接貼上的交接 Prompt

```text
我已把 Google Drive 備份裡的《喵喵勇者骰》Meowney Dice 專案資料夾解壓到本機並用 Antigravity 打開。
請先完整閱讀工作區根目錄的 HANDOVER-MEOWNEY-DICE-V3.md，了解目前 V3 PWA 架構、已完成的 UI/VFX 改版、資產清單與開發紅線（不可亂改 data.js 數值或戰鬥運算邏輯）。

讀完後先用簡短繁體中文跟我確認已掌握專案現況，並等我下一步指示（例如修改特定頁面、跑本機測試 http.server，或直接 git push 更新 GitHub Pages）。
```
