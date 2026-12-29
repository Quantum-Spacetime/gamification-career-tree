# ASTRA · Quantum Physics

**[開啟 ASTRA 互動星圖](https://quantum-spacetime.github.io/gamification-career-tree/)** · GitHub Pages 公開版，免登入

從 Quantum Foundations 出發，沿著星座連線探索八項量子物理技能。點選星點即可查看先修條件，並從六個難度中選擇教材、練習或考試。

[![ASTRA 量子物理星圖，左側顯示八個技能與先修連線，右側是 Quantum Foundations 的六階學習選單](docs/astra-quantum-physics.jpg)](https://quantum-spacetime.github.io/gamification-career-tree/)

公開版使用瀏覽器內的 Guided Assessment 批改研究所考試，不會把作答傳給 AI。圖中進度為示例。學習紀錄依瀏覽器和網站分開保存，若要繼續原有進度，請用原瀏覽器登入 [ChatGPT 私人版](https://astra-quantum-atlas.quantumspacetime.chatgpt.site/)。

## 啟動

本機版使用 React、TypeScript 與 Three.js，需要 Node.js 22.12 以上。請在此目錄執行以下指令。

```sh
npm ci
npm run dev
```

開啟終端機顯示的網址（預設 http://127.0.0.1:4183）。以 `npm run build` 進行型別檢查及產生 `dist/`，再以 `npm run preview` 預覽建置結果。

### GitHub Pages

執行 `npm run build:pages` 產生靜態版。GitHub Pages 從 `gh-pages` 分支根目錄發布，更新時只將 `dist/pages/` 內的檔案（含 `.nojekyll`）提交至該分支。`main` 保留原始碼，更新 `main` 不會自動發布。

## 操作

- 每顆星下方有六格進度。滑鼠停留或用 Tab 聚焦可預覽浮窗，點選星點可固定浮窗。點選星圖空白處或按 Esc 收起。小螢幕空間不足時，浮窗會移至星圖上方。
- 每階占完成度的六分之一。金色代表已通過的考試，藍色代表已儲存的進階自評（含零分），灰色代表尚未完成。浮窗會提示第一個未完成的階段。解鎖狀態、外部成績與完成比例分開計算。
- 桌面：拖曳平移、Shift + 拖曳旋轉、滾輪縮放。游標停在星點可預覽高亮，點擊查看詳情，雙擊聚焦。
- 手機：單指拖曳平移、雙指縮放。點擊星點查看地圖下方的技能詳情。
- 所有裝置均可透過按鈕放大、縮小、重置鏡頭，或聚焦於選取的星點。
- 點擊任一星點、選擇六階難度，即可進入 Learn、Practice、Question bank 和 Examination / Challenge。每階有理論、LaTeX 公式、示範、練習和解析。
- Undergraduate Speed Run 可在任何星點使用，四題至少答對三題（門檻 70%）。Graduate 需要先修條件、總分至少 80/100，以及四類各至少 60%。概念 10 分、計算／推導／證明各 30 分。
- AI Examiner 接受三份完整 LaTeX 或文字解題過程。各書面題依數學正確性 15 分、邏輯完整性 9 分、物理解釋 6 分評分，回傳正確步驟、第一個關鍵錯誤及修正建議。總分及解鎖門檻由伺服器計算。成績會標註 AI Examiner 或 Guided。
- 若網站尚未設定模型憑證，可使用原有 Guided Assessment。模型呼叫失敗時保留當前作答，並允許重試。PhD、Professor、Feynman / Witten 仍提供開放式挑戰及自評量表。
- 外部成績單獨保存為自填紀錄。Quantum Foundations 為起始星，既有解鎖進度保留。進度及紀錄保存在同一瀏覽器與網址。
- 星點可透過鍵盤 Tab 和 Enter 選取。系統開啟減少動態效果時，取消持續視差、鏡頭緩動與解鎖動態。
- 3D 地圖需支援 WebGL，否則切換成可操作的技能列表。

## AI Examiner 設定（僅適用於有伺服器的版本）

私人網站的伺服器環境變數需要設定秘密值 `OPENAI_API_KEY`，選擇性設定 `ASTRA_EXAMINER_MODEL`（預設 gpt-6.2-sol）。請使用網站的秘密變數設定方式，勿提交憑證到程式碼或瀏覽器。設定後重新部署。模型請求只包含指定考卷和使用者提交的解答，採用 OpenAI Responses API 與結構化輸出，且設定 store=false。此服務由 ASTRA 的私人網站存取控制保護。

本機可透過安全的環境設定方式提供 `ASTRA_EXAMINER_API_KEY`，再執行 `npm run dev`。模型憑證未配置時可正常開啟教材、使用速覽及原有引導式測驗。

- `npm run build && npm run test:examiner` 執行 16 種考卷形式及評分門檻的測試。此測試使用固定的模擬模型回覆，並驗證缺少憑證及無效模型回覆的處理。
- `npm run test:examiner:live` 使用本機配置的憑證進行三份真正的模型批改（正確、部分正確、錯誤證明），會產生模型 API 使用量。

## 程式碼

- `src/skills.ts` 定義技能、先修關係與練習內容。
- `src/curriculum.txt` 包含 48 個 Level 教材，`src/graduate-bank.txt` 及 `src/graduate-variants.txt` 定義書面題庫，`src/assessment.ts` 實作計分規則。
- `src/examiner.ts` 定義書面考卷、評分維度、模型輸出驗證與總分，`worker/examiner.ts` 負責模型呼叫與安全的同源批改端點。
- `src/sky.ts` 管理 3D 星場、鏡頭、投影及解鎖效果。
- `src/main.tsx` 和 `src/style.css` 管理操作及響應式介面。
- `public/nebula.webp` 是原創的程序生成星雲。可選擇用 `python3 scripts/nebula.py` 重生（需 NumPy 和 Pillow）。
