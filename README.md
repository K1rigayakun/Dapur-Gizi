<div align="center">

<!-- Animated Hero Banner (Fresh Nusantara Theme) -->
<a href="https://github.com/K1rigayakun/Dapur-Gizi">
  <img src="docs/assets/hero-banner.svg" alt="DapurGizi — Sistem Manajemen Operasional SPPG" width="100%" />
</a>

<br />
<br />

<!-- Official App Logo & Tagline -->
<img src="web/assets/images/logo-dapurgizi.svg" alt="Logo DapurGizi" width="68" height="68" />

<h3>Sistem Manajemen Operasional Satuan Pelayanan Pemenuhan Gizi (SPPG) — Program Makan Bergizi Gratis (MBG)</h3>

<p>
  <a href="https://github.com/K1rigayakun/Dapur-Gizi/releases">
    <img src="https://img.shields.io/badge/Download-DapurGizi.exe%20(Releases)-12805C?style=for-the-badge&logo=windows&logoColor=white" alt="Download Releases" />
  </a>
  <img src="https://img.shields.io/badge/Python-3.13-0B4F3A?style=for-the-badge&logo=python&logoColor=FFC83D" alt="Python 3.13" />
  <img src="https://img.shields.io/badge/Eel-0.18.2-12805C?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Eel 0.18.2" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Anime.js-v4.5.0-FF8A3D?style=for-the-badge" alt="Anime.js v4" />
  <img src="https://img.shields.io/badge/Pytest-194%20Passed-22C55E?style=for-the-badge&logo=pytest&logoColor=white" alt="Pytest 194 Passed" />
</p>

<p>
  <a href="#-deskripsi-aplikasi">Deskripsi</a> •
  <a href="#-pratinjau-antarmuka">Pratinjau UI</a> •
  <a href="#-fitur-utama">Fitur Lengkap</a> •
  <a href="#-teknologi--arsitektur">Teknologi</a> •
  <a href="#-panduan-instalasi--menjalankan-aplikasi">Instalasi &amp; Rilis EXE</a> •
  <a href="#-panduan-penggunaan--akun-login">Panduan Penggunaan</a> •
  <a href="#-tim-pengembang">Tim</a>
</p>

</div>

---

## 📖 Deskripsi Aplikasi

**DapurGizi** adalah aplikasi desktop Windows berbasis **Python Eel**, **HTML/CSS/Vanilla JavaScript ES Modules**, **Anime.js v4**, dan **Supabase PostgreSQL** yang dirancang untuk mendigitalisasi dan mengendalikan operasional harian **Satuan Pelayanan Pemenuhan Gizi (SPPG)** dalam pelaksanaan **Program Makan Bergizi Gratis (MBG)**.

Aplikasi ini menyatukan seluruh alur kerja dapur SPPG dalam satu antarmuka desktop bergaya **Fresh Nusantara** (dengan dukungan mode Terang/Gelap dan animasi mikro responsif): mulai dari pendataan penerima manfaat (6 kategori MBG), penyusunan siklus menu mingguan dengan kalkulator nilai gizi berbasis **TKPI Kemenkes RI 2019**, pencatatan batch produksi & kontrol kualitas (QC), pengawasan higienitas & sertifikat SLHS, pelacakan distribusi rute hingga berita acara serah terima, sampai pengendalian pagu anggaran dan ekspor laporan.

### Mengapa DapurGizi?
- **Keamanan Berlapis (*Defense in Depth*)**: Autentikasi via **Supabase Auth**, kebijakan **Row Level Security (RLS)** di PostgreSQL, proteksi *rate-limit* login, validasi Host/Origin CSWSH pada server lokal Eel, dan larangan keras terhadap *service role key* di aplikasi desktop.
- **Aset Antarmuka 100% Lokal & Offline-Ready**: Seluruh font (`Plus Jakarta Sans`), ikon (`Lucide SVG`), ilustrasi, dan pustaka animasi (`Anime.js v4.5.0`) dibundel secara lokal tanpa ketergantungan CDN eksternal.
- **Siap Distribusi Desktop (`.exe`)**: Dikemas menggunakan **PyInstaller** (`DapurGizi.spec`) menjadi berkas eksekusi tunggal `DapurGizi.exe` untuk Windows.

---

## 🖥️ Pratinjau Antarmuka

<div align="center">
  <img src="docs/assets/feature-flow.svg" alt="Alur Operasional Harian SPPG DapurGizi" width="100%" />
</div>

<br />

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/dashboard.png" alt="Beranda Operasional SPPG" width="100%" />
      <br /><sub><b>Beranda Operasional &amp; KPI Real-Time</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/menus-nutrition.png" alt="Kalkulator Gizi TKPI 2019" width="100%" />
      <br /><sub><b>Kalkulator Gizi TKPI Kemenkes 2019</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/budget.png" alt="Anggaran & Kalkulator Biaya SPPG" width="100%" />
      <br /><sub><b>Anggaran, Insentif &amp; Simulasi Biaya</b></sub>
    </td>
  </tr>
</table>

---

## ✨ Fitur Utama

DapurGizi menyediakan **12 modul terintegrasi** dengan pembagian hak akses berbasis peran (**4 Peran RBAC**):

### 1. Modul Fungsional (A – L)

| Kode | Modul | Kemampuan Utama Berdasarkan Implementasi |
| :---: | :--- | :--- |
| **A** | **Autentikasi & Sesi** | Splash screen beranimasi Anime.js v4, login Supabase Auth, *Remember Me* (TTL sesi 8 jam / 168 jam), reset kata sandi, proteksi *rate-limit* percobaan gagal, serta indikator sesi berakhir. |
| **B** | **Beranda (Dashboard)** | 4 kartu KPI real-time (Total Porsi, Penerima Manfaat Aktif, Insentif Layanan, Biaya Aktual/Porsi), grafik tren produksi SVG beranimasi, komposisi serapan anggaran, status distribusi, dan 5 state UI (*Normal, Peringatan, Skeleton, Kosong, Galat*). |
| **C** | **Penerima Manfaat** | CRUD lengkap lintas **6 kategori MBG resmi** (*Siswa SD, SMP, SMA, Ibu Hamil, Ibu Menyusui, Balita*), validasi NIK/NISN (10–16 digit) anti-duplikat, impor batch CSV dengan laporan baris invalid, dan ekspor CSV UTF-8 BOM. |
| **D** | **Menu & Standar Gizi** | Perencana siklus menu mingguan dengan *drag-and-drop* pengurutan kartu harian, kalkulator gizi otomatis mengacu pada **TKPI Kemenkes RI 2019** dan persentase **BDD (Bagian Dapat Dimakan)**, serta alur review/persetujuan menu (*Draft → Menunggu Persetujuan → Disetujui / Perlu Revisi / Ditolak*). |
| **E** | **Produksi Harian** | Pengelolaan batch produksi ompreng harian, penandaan *Hari Layanan Efektif*, linimasa interaktif 5 tahapan dapur SPPG, rekonsiliasi QC (*lolos QC vs ditolak*), serta peringatan otomatis selisih porsi rencana vs aktual. |
| **F** | **Anggaran & Insentif** | Pemantauan belanja bahan pangan, biaya operasional dapur, akumulasi insentif fasilitas, kalkulator simulasi biaya per porsi multi-hari berbasis `Decimal`, serta riwayat perubahan parameter anggaran yang diaudit (`budget_parameter_history`). |
| **G** | **Distribusi & Rute** | Penjadwalan rute armada sekolah/posyandu, transisi status pengiriman (`Siap Kirim → Dalam Perjalanan → Diterima`), serta konfirmasi berita acara serah terima beserta pencatatan selisih porsi. |
| **H** | **Keamanan Pangan & SLHS** | Daftar periksa higienitas harian (termasuk pemantauan suhu inti masakan), pemantauan masa berlaku sertifikat **SLHS**, pelaporan insiden keamanan pangan, dan pencatatan *food waste*. |
| **I** | **Laporan & Ekspor** | Pembuatan laporan operasional terstruktur lintas modul dengan filter rentang tanggal, ekspor CSV kompatibel Microsoft Excel, serta cetak PDF melalui CSS `@media print`. |
| **J** | **Manajemen Pengguna** | CRUD akun staf SPPG, penugasan 4 peran RBAC, aktivasi/penonaktifan status pengguna, ubah kata sandi, dan peninjauan matriks hak akses. |
| **K** | **Pusat Notifikasi** | Sinkronisasi lencana notifikasi belum dibaca antara Topbar dan Sidebar, penandaan dibaca satuan/massal, dan navigasi cepat ke modul terkait. |
| **L** | **Pengaturan Sistem** | Konfigurasi profil unit SPPG (`unit_code`, `unit_name`, `city`, `default_shift_start`), pengatur preferensi notifikasi/refresh, serta pengalih tema Terang/Gelap (*Fresh Nusantara Light/Dark*). |

### 2. Matriks Hak Akses Peran (RBAC)

Hak akses ditegakkan baik di sisi frontend (`web/js/utils/permissions.js`) maupun backend (`backend/auth/rbac.py`) dan kebijakan PostgreSQL RLS (`migrations/002_rls_policies.sql` & `004_security_hardening_and_tkpi.sql`):

| Peran | Modul yang Dapat Diakses | Kewenangan Aksi Utama |
| :--- | :--- | :--- |
| **Kepala SPPG** | Seluruh 12 Modul | Otoritas penuh: manajemen pengguna, pengaturan sistem, persetujuan menu, penerima manfaat, produksi, konfigurasi anggaran, distribusi, sanitasi & ekspor laporan |
| **Pengawas Gizi** | Beranda, Penerima Manfaat, Menu & Gizi, Produksi, Distribusi, Keamanan Pangan, Laporan, Notifikasi, Pengaturan | Kelola & setujui menu (*approve_menu*), kelola penerima manfaat, catat produksi harian, ekspor laporan |
| **Pengawas Keuangan** | Beranda, Penerima Manfaat, Produksi, Anggaran, Distribusi, Laporan, Notifikasi, Pengaturan | Konfigurasi parameter anggaran & insentif (`configure_budget`), ekspor laporan keuangan |
| **Pengawas Sanitasi** | Beranda, Menu, Produksi, Distribusi, Keamanan Pangan, Laporan, Notifikasi, Pengaturan | Isi checklist higienitas & SLHS (`edit_hygiene`), kelola & konfirmasi distribusi, catat produksi, ekspor laporan *(Akses PII NIK/NISN dibatasi pada RLS)* |

---

## 🛠️ Teknologi & Arsitektur

### Stack Teknologi

| Lapisan | Teknologi & Versi Terverifikasi | Peran dalam Sistem |
| :--- | :--- | :--- |
| **Backend & Runtime** | Python `3.13`, `Eel 0.18.2`, `python-dotenv 1.2.2` | Jembatan RPC Python–JavaScript (`@eel.expose`), validasi bisnis, manajemen sesi, dan server Bottle lokal yang diperketat (CSP & Origin check) |
| **Database & Auth** | `supabase 2.30.0` (PostgreSQL, Supabase Auth, RLS, RPC) | Penyimpanan persisten 17 tabel relasional, autentikasi JWT, Row Level Security per peran, audit log, dan referensi TKPI 2019 |
| **Frontend Desktop** | HTML5, CSS3, Vanilla JS (ES Modules), `Anime.js v4.5.0`, `Lucide Icons`, `Plus Jakarta Sans` | Antarmuka *glassmorphism* Fresh Nusantara 100% lokal tanpa CDN eksternal |
| **Packaging & Testing** | `PyInstaller 6.22.2`, `pytest 9.0.3` | Kompilasi `DapurGizi.exe` standalone dan 194 pengujian otomatis unit/kontrak/keamanan |

### Arsitektur Aliran Data

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  Frontend Desktop Shell (web/index.html + ES Modules + Anime.js v4)     │
│  └── web/js/services/api.js  ──►  eel.<handler_name>(payload)           │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ WebSocket Lokal (127.0.0.1)
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Backend Python (main.py + backend/)                                    │
│  ├── handlers/   : 13 modul @eel.expose, validasi sesi & izin RBAC      │
│  ├── auth/       : SupabaseAuthProvider, SessionStore, rate limiter     │
│  ├── services/   : Logika domain (Budget, Dashboard, Beneficiaries,     │
│  │                 Menus, Nutrition TKPI, Production, Distribution,     │
│  │                 Food Safety, Reports, Identity)                      │
│  └── database/   : SupabaseRepository & domain_adapters.py              │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTPS (Publishable Anon Key + JWT User)
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Supabase PostgreSQL (migrations/001 – 004)                             │
│  └── 17 Tabel + Trigger Audit + RLS Policies + RPC Agregasi Dashboard   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Panduan Instalasi & Menjalankan Aplikasi

> [!IMPORTANT]
> **Di Mana File `.exe` & Mengapa Tidak Ada `.env`?**
> - **Lokasi File `.exe`**:
>   - **Dari GitHub**: Berkas `.exe` tidak berada di daftar folder kode sumber (`dist/` dikecualikan oleh `.gitignore`), melainkan dapat diunduh langsung pada halaman **[GitHub Releases](https://github.com/K1rigayakun/Dapur-Gizi/releases)** (`DapurGizi.exe` atau `DapurGizi-v1.0.0-Release-win64.zip`).
>   - **Dari Paket Arsip Lengkap (`.zip`) / Build Lokal**: Berkas executable berada di dalam folder **`dist/DapurGizi.exe`**.
> - **Catatan `.env` (Silakan Coba Langsung dari `.exe`)**:
>   - Berkas `.env` **sengaja tidak disertakan** di repositori maupun paket distribusi.
>   - Untuk langsung mencoba dan menguji aplikasi (terhubung ke database Supabase proyek yang sudah aktif), **silakan jalankan langsung `DapurGizi.exe`** tanpa perlu membuat file `.env` atau menginstal Python. Konfigurasi publik non-rahasia (`SUPABASE_URL` & publishable `SUPABASE_ANON_KEY`) sudah dibundel aman di dalam `.exe`.
>   - Menjalankan dari source code (`python main.py`) memerlukan pengisian `.env` sendiri dari `.env.example` menggunakan proyek Supabase milik Anda.

Tersedia **dua cara** untuk menjalankan DapurGizi sesuai kebutuhan Anda: menggunakan berkas **`DapurGizi.exe`** siap pakai dari **GitHub Releases** (atau `dist/DapurGizi.exe`), atau menjalankan/membangun dari **source code**.

### Opsi A — Cara Langsung & Paling Mudah: Jalankan `DapurGizi.exe` *(Direkomendasikan)*

Cara ini **tidak memerlukan file `.env`**, instalasi Python, library, ataupun konfigurasi kode:

1. **Dapatkan `DapurGizi.exe`**
   - **Via GitHub**: Buka tab **[Releases](https://github.com/K1rigayakun/Dapur-Gizi/releases)** pada sisi kanan repositori, klik **Assets** pada rilis terbaru (*Latest Release*), lalu unduh **`DapurGizi.exe`** (atau ekstrak dari `DapurGizi-v1.0.0-Release-win64.zip`).
   - **Via Paket Proyek Lengkap (`.zip`)**: Buka folder `dist/` lalu temukan **`dist/DapurGizi.exe`**.
3. **Prasyarat Sistem Windows**
   - Sistem operasi **Windows 10 / Windows 11 (64-bit)**.
   - Terpasang **Google Chrome** atau **Microsoft Edge** (digunakan otomatis oleh shell desktop Eel sebagai *window renderer*).
   - Koneksi internet aktif untuk terhubung ke layanan autentikasi dan database **Supabase**.
4. **Jalankan Aplikasi**
   - Klik dua kali **`DapurGizi.exe`**.
   - Jika muncul jendela peringatan *Microsoft Defender SmartScreen* (*"Windows protected your PC"*), klik **More info** lalu pilih **Run anyway** (wajar untuk executable yang belum memakai sertifikat *code-signing* komersial).
   - Jendela desktop DapurGizi akan otomatis terbuka pada layar *Splash* dan *Login*.
5. **Konfigurasi Kustom *(Opsional)***  
   Secara bawaan, build rilis `DapurGizi.exe` telah menyertakan konfigurasi publik proyek Supabase (`SUPABASE_URL` dan publishable `SUPABASE_ANON_KEY`, tanpa rahasia administratif apa pun). Jika Anda ingin mengarahkan aplikasi ke proyek Supabase milik unit SPPG Anda sendiri, cukup buat file `.env` di **folder yang sama** dengan `DapurGizi.exe` berisi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` Anda. *(Peringatan keamanan: jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY` di `.env` — aplikasi akan menolaknya secara otomatis).*

---

### Opsi B — Pengembang: Menjalankan dari Source Code & Build `.exe`

#### 1. Prasyarat
- **Python 3.13+**
- **Git**
- **Google Chrome** atau **Microsoft Edge**
- Proyek **Supabase** aktif (jika ingin menggunakan database sendiri)

#### 2. Instalasi Lingkungan Lokal (Windows PowerShell)

```powershell
# 1. Clone repositori
git clone https://github.com/K1rigayakun/Dapur-Gizi.git
cd Dapur-Gizi

# 2. Buat dan aktifkan virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 3. Instal seluruh dependensi Python
pip install -r requirements.txt

# 4. Siapkan file environment
Copy-Item .env.example .env
```

Buka `.env` dan isi `SUPABASE_URL` serta `SUPABASE_ANON_KEY` dari dashboard Supabase (*Project Settings → API*).

#### 3. Setup Database Supabase *(Jika Menggunakan Project Supabase Baru)*

Jalankan berkas SQL di folder `migrations/` secara berurutan melalui **Supabase SQL Editor** atau `psql`:
1. [`migrations/001_initial_schema.sql`](migrations/001_initial_schema.sql) — Skema 17 tabel, indeks, dan trigger `updated_at`.
2. [`migrations/002_rls_policies.sql`](migrations/002_rls_policies.sql) — Kebijakan Row Level Security (RLS) dan trigger audit log.
3. [`migrations/004_security_hardening_and_tkpi.sql`](migrations/004_security_hardening_and_tkpi.sql) — Hardening hak akses, RPC dashboard, dan data referensi gizi TKPI 2019.
4. *(Opsional untuk pengembangan)* [`migrations/003_seed_demo.sql`](migrations/003_seed_demo.sql) — Data simulasi DEMO (memerlukan `set dapurgizi.allow_demo_seed = 'on';`).

#### 4. Menjalankan Aplikasi & Pengujian

```powershell
# Menjalankan aplikasi desktop DapurGizi
python main.py

# Menjalankan seluruh test suite otomatis (194 unit, integration & security tests)
pytest -q
```

#### 5. Membangun File Standalone `DapurGizi.exe`

```powershell
pyinstaller DapurGizi.spec --clean
```

Hasil executable siap pakai akan terbentuk di `dist/DapurGizi.exe`.

---

## 📘 Panduan Penggunaan & Akun Login

### Akun Aktif untuk Pengujian / Demo (Supabase Auth)

Untuk mencoba langsung aplikasi (baik dari `DapurGizi.exe` di Releases maupun dari source code yang terhubung ke instance Supabase proyek), gunakan salah satu dari **4 akun peran SPPG** berikut pada layar Login:

| Peran (RBAC) | Email | Kata Sandi | Cakupan Pengujian |
| :--- | :--- | :--- | :--- |
| **Kepala SPPG** | `kepala@dapurgizi.id` | `SppgKepala!2026#` | Akses penuh seluruh 12 modul, manajemen pengguna, approval menu & pengaturan |
| **Pengawas Gizi** | `gizi@dapurgizi.id` | `SppgGizi!2026#` | Penerima manfaat, perencanaan menu & kalkulator TKPI 2019, review menu & produksi |
| **Pengawas Keuangan** | `keuangan@dapurgizi.id` | `SppgKeuangan!2026#` | Manajemen anggaran, kalkulator biaya/porsi, insentif layanan & laporan keuangan |
| **Pengawas Sanitasi** | `sanitasi@dapurgizi.id` | `SppgSanitasi!2026#` | Checklist higienitas harian, sertifikat SLHS, insiden keamanan pangan, food waste & distribusi |

> **Catatan Keamanan**: Akun di atas disediakan khusus untuk evaluasi, demonstrasi, dan pengujian peran (*RBAC*) pada repositori publik ini. Untuk penggunaan operasional nyata di lapangan, ganti seluruh kata sandi dan gunakan instance Supabase produksi tersendiri.

### Alur Penggunaan Singkat

1. **Masuk ke Sistem**: Jalankan aplikasi, tunggu animasi *splash* selesai, lalu login menggunakan email & kata sandi sesuai peran Anda.
2. **Pantau Beranda Operasional**: Lihat ringkasan porsi harian, jumlah penerima manfaat aktif, insentif layanan efektif, dan serapan anggaran. Gunakan bilah pencarian cepat di Topbar atau tombol ubah tema (Terang/Gelap).
3. **Kelola Penerima Manfaat**: Tambahkan data penerima per kategori MBG atau gunakan fitur **Impor CSV** (otomatis memvalidasi NIK/NISN 10–16 digit dan mencegah duplikasi).
4. **Rancang Menu & Hitung Gizi TKPI**: Buka modul **Menu & Standar Gizi**, susun komposisi bahan makanan untuk menghitung energi (kkal), protein, karbohidrat, lemak, serta faktor **BDD %**, lalu ajukan untuk ditinjau Pengawas Gizi / Kepala SPPG.
5. **Catat Produksi & Keamanan Pangan**: Buat batch produksi harian, perbarui progres 5 tahapan memasak dan QC porsi pada modul **Produksi Harian**, lalu isi checklist higienitas harian & pantau masa berlaku SLHS pada modul **Keamanan Pangan & SLHS**.
6. **Pantau Distribusi, Anggaran & Ekspor Laporan**: Catat pengiriman rute hingga status *Diterima*, simulasikan proyeksi biaya di **Kalkulator Anggaran**, lalu unduh rekapitulasi melalui **Laporan & Ekspor** (format CSV Excel atau Cetak PDF).

---

## 📁 Struktur Direktori

```text
Dapur-Gizi/
├── backend/                     # Paket inti Python backend & jembatan Eel
│   ├── auth/                    # Autentikasi Supabase, sesi server-side, rate limiter, RBAC
│   ├── core/                    # Konfigurasi .env/EXE, DI container, error & response envelope, logging
│   ├── database/                # Repository Protocol, SupabaseRepository & domain adapters
│   ├── handlers/                # 13 modul handler @eel.expose (auth, dashboard, domain, system)
│   └── services/                # Logika bisnis 12 modul (termasuk TKPI 2019, budget Decimal, QC)
├── web/                         # Antarmuka frontend desktop (100% aset lokal tanpa CDN)
│   ├── assets/                  # Font Plus Jakarta Sans (WOFF2), 59+ ikon Lucide SVG, logo & ilustrasi
│   ├── css/                     # Design system Fresh Nusantara, komponen, modul, animasi & responsif
│   ├── js/                      # App bootstrap, router RBAC, state store, pages/ (12 modul) & motion.js
│   ├── vendor/anime/            # Pustaka lokal Anime.js v4.5.0
│   ├── eel.js                   # Fallback bridge Eel
│   └── index.html               # Shell HTML5 aplikasi desktop
├── migrations/                  # Skrip SQL Supabase PostgreSQL (001–004) & panduan migrasi
├── tests/                       # 194 pengujian otomatis pytest (auth, core, database, domain, handlers, services)
├── docs/                        # Dokumentasi arsitektur, desain DB, kontrak integrasi & aset README
│   ├── assets/                  # Banner SVG beranimasi, diagram alur & tangkapan layar UI
│   ├── architecture.md
│   ├── BACKEND-ARCHITECTURE.md
│   ├── BENEFICIARIES-DATA-DICTIONARY.md
│   ├── database-design.md
│   ├── integration-contract.md
│   └── NUTRITION-DATA-SOURCES.md
├── LICENSES/                    # Lisensi dependensi pihak ketiga (Anime.js MIT, Fonts OFL, Lucide ISC)
├── .env.example                 # Template environment aman (tanpa kredensial)
├── .gitignore                   # Aturan pengecualian build, .env, testing lokal & file sementara
├── CONTRIBUTING.md              # Ringkasan panduan kolaborasi tim
├── DapurGizi.spec               # Konfigurasi PyInstaller untuk build DapurGizi.exe
├── DEPENDENCIES.md              # Inventaris dependensi lokal & kebijakan bebas CDN
├── INTEGRATION.md               # Kontrak resmi fungsi @eel.expose frontend–backend
├── MOTION-SPECIFICATION.md      # Spesifikasi animasi Anime.js v4
├── main.py                      # Entrypoint desktop Eel & Bottle security headers
├── requirements.txt             # Daftar paket Python terverifikasi
└── README.md                    # Dokumentasi utama proyek
```

---

## 👥 Tim Pengembang

Proyek ini dikembangkan secara kolaboratif oleh Tim **DapurGizi**:

| Anggota | GitHub | Peran & Kontribusi Utama |
| :--- | :--- | :--- |
| **Michael** | [@K1rigayakun](https://github.com/K1rigayakun) | UI/UX Designer, Frontend Desktop (*Fresh Nusantara*), Dashboard & Budget UI, Animasi Anime.js v4, Fullstack Integration & Security Hardening |
| **Gabriel** | [@GabzyP](https://github.com/GabzyP) | Backend Architecture, Integrasi Eel Handlers, Supabase Auth & RLS Policies, Database Migrations & PyInstaller `.exe` Packaging |
| **Wiliam** | [@WillyChen234](https://github.com/WillyChen234) | Domain Services: Modul Penerima Manfaat (CRUD/CSV/NIK-NISN), Siklus Menu & Persetujuan, Kalkulator Nutrisi TKPI 2019 & Produksi Harian |
| **Visel** | [@viselabenedicta031](https://github.com/viselabenedicta031) | Domain Services: Modul Distribusi & Rute Armada, Keamanan Pangan (Checklist Higienitas, SLHS, Insiden, Food Waste), Laporan & Dokumentasi |

---

## 📄 Lisensi & Atribusi

Aset pihak ketiga yang dibundel secara lokal mengikuti ketentuan lisensi masing-masing di folder [`LICENSES/`](LICENSES/):
- **Anime.js v4.5.0** — MIT License ([`LICENSES/ANIMEJS-MIT.txt`](LICENSES/ANIMEJS-MIT.txt))
- **Plus Jakarta Sans** — SIL Open Font License 1.1 ([`LICENSES/FONTS-OFL.txt`](LICENSES/FONTS-OFL.txt))
- **Lucide Icons** — ISC License ([`LICENSES/LUCIDE-ISC.txt`](LICENSES/LUCIDE-ISC.txt))

---

<div align="center">
  <img src="docs/assets/footer-wave.svg" alt="DapurGizi Footer" width="100%" />
</div>
