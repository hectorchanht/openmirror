# OpenMirror

**[繁體中文](README.md) | [English](README.en.md)**

從自己的行為，看清自己。

網站：https://openmirror.dawnstudio.app/ — 頁上的 STATUS 一行就是公開紀錄。

創立 brief：[BRIEF.md](BRIEF.md)。

## 檔案
- `index.html` — 公開頁面（EN / 繁中，`?lang=zh`）。只談形式與方法，從不展示任何 reading。
- `mirror.js` — 鏡子本身。`node mirror.js --me <your email> [--ics <calendar.ics> ...] [--notes <folder> ...] [--chat <WhatsApp export.txt, Telegram result.json, sent-mail .mbox, or folder> ...] [--health <Apple Health export.xml, Fitbit Takeout, a Garmin, Oura, Samsung Health, Withings, Zepp, Huawei Health, Polar Flow, Mi Fitness or Whoop export folder, or Health Connect's health_connect_export.db> ...] [<repo> ...]` 會將一份私人 reading 寫入 `~/.openmirror/readings/`。在任何一行下面勾選 `[x] true` / `[x] not-me`，然後執行 `node mirror.js answer <reading file>`，答案便會存入 `~/.openmirror/answers/`（只留在本機）；下一份 reading 會從中學習，並說明如何學習。每份 reading 都有 `## over 30 days`（在同一份 reading 內，以你最近 30 天對比之前 30 天；`--window <days>` 可另選長度，7–365），並以 `## what moved` 作結：將數字與同一資料夾內你的上一份 reading（或 `--since <reading>`）比較，列出哪些有變、哪些不變。每次執行都會保留為 `<date>-<time>-work.md`。如果你有自己的關懷用語清單，會用它一併計算（`node mirror.js care` 會建立 `~/.openmirror/care-words.txt`；`--care <file>` 可指定另一個檔案）：清單會加入內置清單，但絕不會印在 reading 內。`--lang zh` 以繁中寫出 reading；claim id、數字、證據及答案格在兩種語言中完全相同，所以答案及 `## what moved` 可以跨語言沿用。如果 chat export 的日期全部都像 `03/04`，會按「日在前」讀取，除非你指定 `--date-order mdy`（或 `dmy`、`ymd`）；如果檔案自身的日期與指定次序矛盾，便會 fail。當你外遊時，每項紀錄都按你當時身處的時區讀取：commit 用它自己的 UTC offset，寄出的郵件用它的 Date header，而你的某個活動如果在一個時區開始、在另一個時區結束（即航班），之後的活動及 chat 訊息便會隨之轉移；reading 會說明哪些內容按哪個時區讀取，而 `--one-tz` 則全部按 `--tz` 讀取。`--health` 只讀取睡眠及步數（Apple 及 Android Health Connect：只限你用 `--me` 指明的裝置及 app；Fitbit、Garmin、Oura、Samsung Health、Withings、Zepp、Huawei Health 及 Polar Flow：整個帳戶都當作你的），以 stream 方式逐個檔案讀取，或以 read-only 方式讀取（Health Connect 匯出的資料庫，需 Node 22.13+）；export 內其他內容一概不會開啟。你兩部裝置的步數按小時合併（每小時取較高的數字；絕不相加）；跨越整點（或午夜）的紀錄會分攤到它覆蓋的各個小時，而 Fitbit 的每分鐘紀錄各自歸入所屬的本地小時，在 +05:30 亦然；reading 會註明這一點（數字行內的 `steps-method: hour-split`），所以較舊 reading 的步數（以及在 `hour-max` 之後的 `move-meet`）會標示為「method changed: not compared」。如果同時提供日曆，`move-meet` 會讀取你在哪些工作時段（由首個會議或 commit 到最後一個）步行 250+ 步，並以有 4+ 個會議的日子對比其他日子；各小時的資料只留在該次執行之內，只有兩個比例會寫入 reading。
- `mirror.js.sha256` — `mirror.js` 的 SHA-256（`shasum -a 256 -c mirror.js.sha256`）；頁面亦印出同一個 hash。任何一個與已測試的檔案不符，`test.js` 便會 fail。
- `test.js` — `node test.js`；CI 在每次 push 時執行。deploy 之前必須通過（push 到 `main` 即 deploy）。
