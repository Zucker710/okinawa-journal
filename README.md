# OKINAWA TRAVEL JOURNAL

沖繩四日（2026/12/15–12/18）旅行手冊。純 HTML／CSS／JavaScript，無建置步驟，可離線使用。

## 結構
| 路徑 | 內容 |
|---|---|
| `docs/data/trip.json` | **唯一**的旅程資料來源，改行程只改這裡 |
| `docs/lib.js` / `views.js` / `app.js` | 純函式／畫面樣板／狀態與事件 |
| `docs/sw.js` | 離線快取（網路超過 3 秒改用快取） |
| `docs/art.js` | 首頁手繪風沖繩地圖（SVG） |
| `docs/fonts/` | 粉圓體字體子集與授權檔（離線可用） |
| `docs/theme.js` | 日／月主題切換與記憶 |
| `docs/icons.js` | 每日行程與美食插圖（SVG），用哪張由 `trip.json` 的 `icon` 決定 |
| `docs/icon*.png`、`apple-touch-icon.png` | 主畫面圖示（水族館），原始 SVG 為 `icon.svg` |
| `docs/sea.js` | 墨點海洋動畫（WebGL；裝飾用，載入失敗不影響內容） |
| `schema/`、`scripts/validate.py` | 資料格式與隱私檢查 |
| `tests/` | 單元測試與瀏覽器測試 |

## 本機執行與檢查
    python3 -m http.server 8000 --directory docs
    pip install jsonschema && python3 scripts/validate.py
    node --test tests/lib.test.mjs
    node tests/e2e.mjs      # 需要 Playwright 與上面的本機伺服器

預覽旅途中的 Today 卡片：網址加上 `?now=2026-12-17T10:00:00%2B09:00`。

## 部署
GitHub → Settings → Pages → Deploy from a branch → `main` / `/docs`。

## 更新資料
- 狀態只能用：`booked` `confirmed` `planned` `optional` `pending` `estimate`。
- 改完把 `meta.updated` 改成當天日期；改了程式檔就把 `sw.js` 的 `CACHE` 版號加一。

## 隱私
GitHub Pages 網站是公開的（`noindex` 只是請搜尋引擎不要收錄）。
不要放入訂位代碼、訂單編號、QR code、護照、私人電話。私人聯絡人請在網站的「緊急聯絡」新增，只存在該手機。

## 路線圖
- [x] P0 修正與隱私、status enum、JSON Schema CI、單一資料來源
- [x] P1 Today／Now-Next、SW 逾時與離線狀態、期限與 CTA、給司機看卡、緊急聯絡與天氣預報
- [x] P2 色彩與字級 token、對比檢查、路由與焦點、錯誤邊界、callouts、文案、結構化 place 欄位
- [ ] P3 動畫與省電、深色模式與列印、記帳分帳、ICS、自託管字型
- [ ] P4 多人同步（需先決定帳號與隱私方案）
