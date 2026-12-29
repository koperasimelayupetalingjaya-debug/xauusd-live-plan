# EA90 V2 — Spec Penuh & Formula Dikunci (GOLD & BTC)

> Dokumen ini mengunci **semua formula matematik, sumber API, peraturan risiko, dan logik UX** supaya **EA90 V2** boleh dibina (atau ditampal ke Bolt) tanpa sebarang tekaan atau bug.

---

## 1. Sumber Data API & Keselamatan

| Data | Pair | Endpoint Utama | Fallback | Kekerapan |
| :--- | :--- | :--- | :--- | :--- |
| **Harga Live** | `BTCUSDT` | Binance `GET /api/v3/ticker/price?symbol=BTCUSDT` (+ WebSocket `miniTicker`) | Polling REST | Setiap **3 saat** |
| **Harga Live** | `XAUUSD` | `https://api.gold-api.com/price/XAU` | Auto-backoff 6s jika HTTP 429 | Setiap **3 saat** |
| **Candle M5/M15/H1** | `BTCUSDT` | Binance `GET /api/v3/klines?symbol=BTCUSDT&interval={5m\|15m\|1h}&limit=150` | — | Bila candle TF close |
| **Candle M5/M15/H1** | `XAUUSD` | Proksi `PAXGUSDT` Binance `/api/v3/klines` (dinormalkan ke spot XAU) | Coinbase `PAXG-USD` `/candles` | Bila candle TF close |

### Peraturan Keselamatan Data
- **Stale Live Price (`> 15 saat`):** Papar banner merah besar `JANGAN TRADE - HARGA TAK LIVE` dan **disable butang `AMBIL`** untuk pair tersebut.
- **Candle Gagal / `< 40 candle`:** Papar status `DATA CANDLE TAK CUKUP`. **Jangan reka signal.**
- **Normalisasi Proksi GOLD:** `offset = liveXauSpot - paxgLastClose`, semua nilai `O/H/L/C` ditambah `offset`. Paparkan label jelas: *Candle proksi PAXG (dinormalkan ke XAU)*.

---

## 2. Hierarki Timeframe (Dikunci)

Hanya guna **H1, M15, M5**. Jangan guna H4 dan M1 untuk signal scalp.

### A. `H1` = BOSS (Arah Sahaja)
Dikira pada **candle H1 terakhir yang sudah close**:
- `body = |close - open|`
- `atr14 = ATR(14)` pada H1
- Jika `body < 0.20 × atr14` → **KELABU (`NO TRADE`)**
- Jika `close > open` → **HIJAU (`BUY SAHAJA`)**
- Jika `close < open` → **MERAH (`SELL SAHAJA`)**

### B. `M15` = ZON (Upper / Middle / Lower)
Dikira pada candle **M15 closed**:
- `XMA25` = **EMA(25)** *(boleh tukar ke SMA25 dalam Tetapan)*
- `Middle` = `XMA25`
- `Upper` = `XMA25 + (k × ATR14)` *(default `k = 1.5`, boleh laras `1.2 / 1.5 / 2.0`)*
- `Lower` = `XMA25 - (k × ATR14)`
- **Label SNR / SND:**
  - `Upper` = Resistance / **Supply Zone**
  - `Lower` = Support / **Demand Zone**
  - `Middle` = Tengah

### C. `M5` = ENTRY (Trigger Sahaja)
Hanya **candle M5 closed** boleh mengesahkan `ENTRY SAH`.

---

## 3. Teknik EA90 (Formula Tepat)

### 1. NO TRADE TENGAH
```text
pos% = ((livePrice - Lower) / (Upper - Lower)) × 100
```
Jika `40% <= pos% <= 60%` → status **`NO TRADE - HARGA TENGAH`**, tiada entry.

### 2. SBR / RBS (Lookback 48 candle M15 closed)
- Kesan swing high/low 3-bar pivot (`tol = 0.25 × ATR14(M15)`).
- **SBR (Support Become Resistance):** Support lama ditembus ke bawah oleh **body close** (`close < level - 0.10 × ATR14`), kemudian harga naik menguji semula dalam julat `±0.35 × ATR14` dari level.
- **RBS (Resistance Become Support):** Resistance lama ditembus ke atas oleh **body close** (`close > level + 0.10 × ATR14`), kemudian harga turun menguji semula dalam julat `±0.35 × ATR14` dari level.

### 3. Shadow Panjang M15 (2 candle M15 closed terakhir)
- `range = high - low`
- `body = max(|close - open|, range × 0.05)`
- `upperWick = high - max(open, close)`
- `lowerWick = min(open, close) - low`
- **Shadow Atas Panjang (SELL):** `upperWick >= 1.5 × body` **DAN** `upperWick / range >= 0.45`, dan `high` menyentuh zon `Upper / Supply / SBR` (`high >= Upper - 0.35 × ATR14`).
- **Shadow Bawah Panjang (BUY):** `lowerWick >= 1.5 × body` **DAN** `lowerWick / range >= 0.45`, dan `low` menyentuh zon `Lower / Demand / RBS` (`low <= Lower + 0.35 × ATR14`).
- Jika tiada → status **`TUNGGU SHADOW`**.

### 4. BMB M5 — Break Masuk Balik (Lookback 6 candle M5 closed)
Wick sahaja **tidak dikira**.
- **SELL BMB (terhadap garis Upper / SBR):**
  1. Salah satu candle M5 sebelum candle terakhir (indeks `-6` hingga `-2`) mempunyai **body close DI ATAS** zon (`close > zoneLine`).
  2. Candle M5 closed terakhir mempunyai **body close MASUK SEMULA DI BAWAH** zon (`close <= zoneLine`).
- **BUY BMB (terhadap garis Lower / RBS):**
  1. Salah satu candle M5 sebelum candle terakhir mempunyai **body close DI BAWAH** zon (`close < zoneLine`).
  2. Candle M5 closed terakhir mempunyai **body close MASUK SEMULA DI ATAS** zon (`close >= zoneLine`).
- Jika tiada → status **`TUNGGU BMB M5`**.

### 5. Trendline H1 (Pengesah Sahaja, Bukan Signal)
- Kesan swing body top (`max(open, close)`) dan body bottom (`min(open, close)`) pada 60 candle H1 terakhir.
- Pilih garis dengan **minimum 3 sentuhan body** dalam toleransi `0.20 × ATR14(H1)`.
- Label: `Trendline H1 Sokong BUY/SELL`, `Lawan - Hati-hati`, atau `Neutral (tiada >=3 sentuhan)`.

---

## 4. Entry, SL, TP1, TP2 & Risk:Reward

- **BUY:**
  - `Entry` = harga close candle M5 BMB (dekat Lower/Demand/RBS)
  - `SL` = `min(shadowLowM15, bmbLowM5) - buffer` *(buffer = `0.25 × ATR14(M15)`, min `\$2` GOLD / `\$50` BTC)*
  - `TP1` = `Middle`
  - `TP2` = `Upper`
- **SELL:**
  - `Entry` = harga close candle M5 BMB (dekat Upper/Supply/SBR)
  - `SL` = `max(shadowHighM15, bmbHighM5) + buffer`
  - `TP1` = `Middle`
  - `TP2` = `Lower`
- **Minimum R:R `1:2` dikira ke TP2** (bukan TP1):
  `rrTP2 = |TP2 - Entry| / |Entry - SL|`
  Jika `rrTP2 < 2.0`, butang `AMBIL` dinyahaktifkan dengan label `R:R TAK CUKUP (<1:2)`.

### Peraturan Expired
- **Lari > 30% ke TP1:** Jika `(livePrice - Entry) / (TP1 - Entry) > 0.30` (BUY) atau sebaliknya (SELL) → `ENTRY EXPIRED - JANGAN KEJAR`, disable `AMBIL`. ID setup disimpan dalam `localStorage` supaya kekal expired sehingga BMB baru muncul.
- **Lebih 2 jam:** Jika `now - signalTime > 7,200,000 ms` → auto expired.

---

## 5. Session & News Filter (Masa Malaysia, MYT)
- **Asia (`08:00 – 14:59 MYT`):** `Hati-hati Sideway`
- **London (`15:00 – 19:59 MYT`):** `Fokus (Paling Cantik)`
- **New York (`20:00 – 03:59 MYT`):** `Laju (Waspada News US)`
- **News US Merah:** Jadual boleh diedit & disimpan dalam `localStorage` (disokong *quick-add* masa 20:30 / 21:30 / 02:00 MYT). Jika dalam `±30 minit`, papar banner merah terang — **tidak kunci app**.

---

## 6. AMBIL, BIAR, CUT, Jurnal & Pemantauan
- **Tiada had max trade & tidak kunci app selepas SL.** (Banner peringatan lembut kuning dipapar jika `SL hari ini >= 2`.)
- **Saiz Posisi (Tetapan):** Default `0.01 lot` GOLD (`1 oz`, `\$1 gerak = \$1.00`) dan `0.01 BTC` (`\$100 gerak = \$1.00`) untuk pengiraan P/L USD yang tepat.
- **`AMBIL`:** Hanya aktif bila `ENTRY SAH`, `R:R >= 1:2`, tidak expired, harga live, dan tiada trade aktif lain untuk pair sama.
- **`BIAR`:** Sorok ID setup tersebut dalam `localStorage` sehingga setup M5 baru terbentuk. Tidak masuk jurnal.
- **`CUT`:** Tutup Trade Aktif pada harga live semasa, simpan dalam Jurnal sebagai `CUT` bersama P/L (USD & mata).
- **Pemantauan setiap 3 saat + `visibilitychange` reconciliation:**
  - Bila tab/skrin telefon kembali aktif, semak `High/Low` candle M5 **selepas `masa ambil`** supaya TP1/TP2/SL yang berlaku semasa skrin dikunci tetap dikira.
  - Kena `TP1`: Notifikasi **`TP1 KENA`**, trade kekal aktif ke `TP2` (pilihan togol `Auto-BE selepas TP1` dalam Tetapan).
  - Kena `TP2`: Auto tutup & simpan sebagai `TP2`.
  - Kena `SL`: Auto tutup & simpan sebagai `SL` (atau `BE` jika Auto-BE aktif selepas TP1).
- **Jurnal (`localStorage`):** Rekod tarikh/masa, pair, arah, entry, exit, SL, TP1, TP2, result (`TP2`/`SL`/`BE`/`CUT`), flag `TP1 kena`, P/L USD & mata harga, sebab penuh signal. Sokong ringkasan hari ini, eksport CSV/JSON, dan padam dengan pengesahan.
