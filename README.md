# 🤖 WhatsApp Logistic Bot — Bagaskara Cell

Bot WhatsApp otomatis untuk manajemen stok barang dan pelacakan resi pengiriman, diintegrasikan dengan Google Sheets sebagai database dan Binderbyte API untuk tracking kurir.

---

## ✨ Fitur Utama

| Fitur | Perintah |
|-------|---------|
| Cek resi (anti-typo kurir) | `!cekresi jnt 987654321` |
| Caching hasil tracking 30 menit | — otomatis — |
| Laporan stok semua user | `!list` / `!l` |
| Laporan stok per user | `!l Ardian` |
| Ringkasan cepat | `!summary` / `!s` |
| Tambah stok Ready | `!addready Ardian Poco F7` |
| Tambah stok Di Jalan | `!addnotready Ardian Poco F7` |
| Pindah Di Jalan → Ready | `!move Ardian 1 3 5` |
| Hapus stok | `!ds Ardian 1 2` |
| Auto-track resi ke stok | `!addtrack Ardian 1 jnt 987654321` |
| Lihat track aktif | `!listtrack` / `!lt` |
| Hapus track | `!removetrack Ardian 1` |
| Status & uptime bot | `!status` / `!ping` |
| Hapus pesan bot + command | `!c` / `!clear` |
| Panduan lengkap | `!help` / `!help tracking` / `!help stok` |
| Daily report 08:00 WIB | — otomatis (opsional) — |
| Welcome member baru | — otomatis — |
| AI Chat | kirim pesan tanpa `!` |

---

## 🛠️ Persyaratan

- **Node.js** v18 atau lebih baru → [nodejs.org](https://nodejs.org)
- **Google Chrome** / Chromium (digunakan oleh Puppeteer untuk WA Web)
- Akun **Binderbyte** → [binderbyte.com](https://binderbyte.com)
- **Google Service Account** dengan akses ke Google Sheets
- **Google Gemini API Key** → [aistudio.google.com](https://aistudio.google.com)

---

## 🚀 Cara Setup di PC Baru

### 1. Clone repository

```bash
git clone https://github.com/username/nama-repo.git
cd nama-repo
```

### 2. Install dependencies

```bash
npm install
```

### 3. Buat file `.env`

Salin template dan isi nilainya:

```bash
copy .env.example .env
```

Buka `.env` dengan teks editor dan isi semua nilai yang diperlukan.

### 4. Letakkan file `credentials.json`

Dapatkan file ini dari Google Cloud Console (Service Account):
1. Buka [console.cloud.google.com](https://console.cloud.google.com)
2. IAM & Admin → Service Accounts → buat/pilih service account
3. Keys → Add Key → JSON → download
4. Rename menjadi `credentials.json` dan letakkan di root project
5. **Share Google Sheets** ke email service account (editor access)

### 5. Jalankan bot

```bash
npm start
```

### 6. Scan QR Code

Saat pertama kali jalan, akan muncul QR Code di terminal. Scan menggunakan WhatsApp di HP:
- WhatsApp → Menu ⋮ → Perangkat Tertaut → Tautkan Perangkat

> ⚠️ Setelah scan berhasil, sesi tersimpan di folder `.wwebjs_auth/`. Tidak perlu scan ulang kecuali sesi expired.

---

## 📁 Struktur Project

```
WaResiBot/
├── index.js              # Entry point utama
├── tray.js               # System tray (Windows)
├── package.json
├── .env                  # Konfigurasi rahasia (TIDAK di GitHub)
├── .env.example          # Template konfigurasi
├── credentials.json      # Google Service Account (TIDAK di GitHub)
└── src/
    ├── adminGuard.js     # Middleware cek admin
    ├── binderbyte.js     # API tracking resi
    ├── cache.js          # Cache in-memory 30 menit
    ├── db.js             # Abstraksi database Google Sheets
    ├── googleSheets.js   # Koneksi Google Sheets API
    ├── kurirMapper.js    # Anti-typo nama kurir
    ├── scheduler.js      # Cron job auto-track & daily report
    └── commands/
        ├── addstock.js
        ├── addtrack.js
        ├── adduser.js
        ├── cekresi.js
        ├── clear.js
        ├── delete.js
        ├── deletestock.js
        ├── help.js
        ├── history.js
        ├── historyCheck.js
        ├── historyDelete.js
        ├── liststock.js
        ├── listtrack.js
        ├── movestock.js
        ├── removetrack.js
        ├── renamestock.js
        ├── restart.js
        ├── status.js
        └── summary.js
```

---

## ⚙️ Menjalankan di Background (Rekomendasi)

Gunakan **PM2** agar bot tetap jalan meski terminal ditutup:

```bash
# Install PM2 (sekali saja)
npm install -g pm2

# Jalankan bot
pm2 start index.js --name bagaskara-bot

# Auto-start saat PC nyala
pm2 startup
pm2 save

# Perintah berguna
pm2 logs bagaskara-bot    # lihat log
pm2 restart bagaskara-bot # restart
pm2 stop bagaskara-bot    # stop
```

---

## 🗂️ Google Sheets — Sheet yang Dibutuhkan

Bot akan otomatis membuat sheet berikut jika belum ada:

| Sheet | Fungsi |
|-------|--------|
| `Users` | Daftar user stok |
| `Stocks` | Data stok barang |
| `StockTracks` | Resi yang di-link ke stok Di Jalan |
| `History` | Riwayat cek resi |
| `ActiveTracks` | Resi yang dipantau scheduler |

---

## 📋 Perintah Lengkap

### Tracking Resi
```
!cekresi [kurir] [resi]           Cek resi single
!cekresi [kurir] [resi] [hp]      Khusus JNE (5 digit HP terakhir)
!h / !history                     Riwayat resi Anda
!ch [nomor]                       Cek ulang resi dari history
!h delete [nomor]                 Hapus history
```

### Stok
```
!l / !list                        Laporan stok semua user
!l [nama]                         Filter per user
!s / !summary                     Ringkasan angka saja
!addready [user] [barang]         Tambah ke Gudang
!addnotready [user] [barang]      Tambah ke Di Jalan
!move [user] [no] [no] ...        Pindah Di Jalan → Ready
!ds [user] [no] [no] ...          Hapus stok
!renameready [user] [no] [nama]   Ganti nama item Ready
!renamenotready [user] [no] [nama] Ganti nama item Di Jalan
```

### Auto-Track Stok
```
!addtrack [user] [no] [kurir] [resi]   Tambah track ke item Di Jalan
!lt / !listtrack [user]                Lihat track aktif
!rmtrack / !removetrack [user] [no]    Hapus track
```

### Utilitas
```
!status / !ping      Info uptime & statistik bot
!c / !clear          Hapus pesan bot + command di chat
!help                Panduan utama
!help tracking       Panduan tracking resi
!help stok           Panduan manajemen stok
!help admin          Panduan admin
!restartbot          Restart bot (admin)
```

---

## 🔒 Keamanan

- **Jangan** commit file `.env` dan `credentials.json` ke GitHub
- Kedua file sudah otomatis di-exclude oleh `.gitignore`
- Ganti API key jika tidak sengaja ter-expose

---

*Dibuat untuk Bagaskara Cell — Sistem Logistik WhatsApp Bot*
# WaResiBot
# WaResiBot
