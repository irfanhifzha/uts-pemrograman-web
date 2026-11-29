# SRS — Rekam Pilah
## Spesifikasi Kebutuhan Perangkat Lunak (ringkas)

| | |
|---|---|
| Nama produk | Rekam Pilah |
| Versi dokumen | 1.1 |
| Tanggal | 27 November 2026 |
| Lingkup | Bank sampah digital berbasis berat + manajemen sampah RW |
| Sumber acuan | `PLAN.md`, `GUIDE.md`, kode di `api/` dan `web/` |

> Dokumen ini sengaja ringkas ("seadanya") tetapi tetap dapat dilacak: setiap kebutuhan punya ID, aktor, dan status implementasi.

---

## 1. Pendahuluan

### 1.1 Tujuan

Menjelaskan kebutuhan fungsional dan non-fungsional aplikasi web Rekam Pilah, sebagai dasar pengujian, penerimaan, dan pengembangan lanjutan.

### 1.2 Ruang lingkup

Aplikasi mencatat setoran sampah warga dalam **kilogram**, mengelola saldo berat, memproses **penjemputan** sampah, serta mendata rumah tangga dan volume pemilahan bulanan (organik/anorganik/residu) untuk pelaporan program KKN "Sampah Tuntas".

**Tidak termasuk:** transaksi uang, penarikan saldo rupiah, pembayaran, aplikasi native, notifikasi otomatis, multi-tenant, integrasi timbangan digital.

### 1.3 Definisi

| Istilah | Arti |
|---|---|
| Setoran | Transaksi penimbangan sampah warga yang menambah saldo berat |
| Saldo | Akumulasi berat sampah warga dalam gram (ditampilkan kg) |
| Estimasi nilai | Perkiraan rupiah dari harga acuan; **bukan** saldo uang |
| Penjemputan | Permintaan warga agar sampahnya diambil dan ditimbang petugas |
| Pemilahan | Catatan bulanan volume organik/anorganik/residu per rumah |
| Ledger | Buku besar mutasi saldo yang tidak dapat dihapus |
| Harga acuan | Harga per kg yang dipakai untuk estimasi, disimpan per tanggal berlaku |

### 1.4 Referensi

1. `PLAN.md` — arsitektur, skema data, aturan bisnis.
2. `GUIDE.md` — alur kerja pengguna.
3. `TODO.md` — rencana kerja dan status.
4. `docs/openapi.yaml` — kontrak OpenAPI 3.1 seluruh endpoint.

---

## 2. Deskripsi Umum

### 2.1 Perspektif produk

Aplikasi web dua sisi dalam satu sistem:

```
┌──────────────────────────────┐
│ Web (Next.js)                │
│  - sisi nasabah              │
│  - sisi petugas/admin        │
│  - halaman publik            │
└──────────┬───────────────────┘
           │ /api/v1 (same-origin rewrite)
┌──────────▼───────────────────┐
│ API (Express) + PostgreSQL   │
└──────────────────────────────┘
```

### 2.2 Aktor

| Aktor | Deskripsi | Hak utama |
|---|---|---|
| Nasabah | Warga anggota bank sampah | Lihat saldo/riwayat sendiri, ajukan & batalkan penjemputan, ubah profil |
| Petugas | Petugas loket/penimbangan | Catat setoran, selesaikan penjemputan, data rumah & pemilahan, catat kegiatan, void setoran sendiri ≤24 jam |
| Admin | Pengurus RW/bank sampah | Semua akses petugas + kelola pengguna, jenis sampah & harga, void kapan pun, laporan, publikasi |
| Publik | Pengunjung tanpa akun | Melihat statistik agregat RW tanpa data pribadi |

### 2.3 Lingkungan operasi

- Browser modern (Chrome/Edge/Firefox 2 versi terakhir), Android 9+.
- Server: Node.js 20+, PostgreSQL 14+.
- Pengembangan lokal memakai `embedded-postgres` (tanpa Docker).

### 2.4 Batasan desain

1. Pengguna akhir banyak lansia: font besar, tombol ≥48px, satu aksi utama per layar.
2. Sinyal lapangan tidak selalu stabil: form harus tahan gagal kirim dan bisa diulang.
3. Saldo tidak boleh negatif dalam kondisi apa pun.
4. Data pribadi warga tidak boleh tampil di halaman publik.

### 2.5 Asumsi

- Petugas tersedia saat jam operasional bank sampah.
- Harga acuan per jenis sampah ditetapkan pengurus.
- Satu instalasi melayani satu RW.

---

## 3. Kebutuhan Fungsional

Format: **ID — nama** · Aktor · Prioritas (W wajib, S sebaiknya) · Status.

### 3.1 Autentikasi & akun

| ID | Kebutuhan | Aktor | Pri | Status |
|---|---|---|---|---|
| FR-01 | Pengguna dapat mendaftar sebagai nasabah dengan nama, email, kata sandi, telepon/alamat/RT/RW opsional | Publik | W | Selesai |
| FR-02 | Sistem membuat nomor anggota otomatis `BS-YYYY-NNNN` dan saldo awal 0 gram | Sistem | W | Selesai |
| FR-03 | Kata sandi minimal 8 karakter, mengandung huruf dan angka, disimpan sebagai hash bcrypt | Sistem | W | Selesai |
| FR-04 | Pengguna dapat masuk dengan email & kata sandi; pesan gagal bersifat generik | Semua | W | Selesai |
| FR-05 | Akun nonaktif tidak dapat masuk | Sistem | W | Selesai |
| FR-06 | Sesi memakai access token 15 menit (cookie httpOnly) dan refresh token 7 hari dengan rotasi | Sistem | W | Selesai |
| FR-07 | Penggunaan ulang refresh token yang sudah dicabut mencabut seluruh sesi pengguna | Sistem | W | Selesai |
| FR-08 | Pengguna dapat keluar dan sesi perangkat tersebut dicabut | Semua | W | Selesai |
| FR-09 | Pengguna dapat melihat profil dan saldo sendiri | Semua | W | Selesai |
| FR-10 | Admin dapat menonaktifkan/mengaktifkan akun; tidak dapat menonaktifkan diri sendiri | Admin | W | Selesai |

### 3.2 Master jenis sampah & harga acuan

| ID | Kebutuhan | Aktor | Pri | Status |
|---|---|---|---|---|
| FR-11 | Pengguna dapat melihat daftar jenis sampah dengan filter pencarian, kategori, status aktif, dan pagination; perubahan data hanya untuk Admin | Semua | W | Selesai |
| FR-12 | Admin dapat menambah jenis sampah (kode unik, nama unik, kategori) | Admin | W | Selesai |
| FR-13 | Admin dapat mengubah jenis sampah dan menonaktifkannya (tanpa menghapus riwayat) | Admin | W | Selesai |
| FR-14 | Admin dapat menambah harga acuan per kg dengan tanggal berlaku; satu tanggal hanya satu harga per jenis | Admin | W | Selesai |
| FR-15 | Detail jenis sampah menampilkan harga aktif (tanggal berlaku terbaru ≤ hari ini) dan riwayat harga | Semua | W | Selesai |

### 3.3 Setoran & saldo

| ID | Kebutuhan | Aktor | Pri | Status |
|---|---|---|---|---|
| FR-16 | Petugas/admin mencatat setoran untuk satu nasabah berisi 1–20 jenis sampah | Petugas, Admin | W | Selesai |
| FR-17 | Berat per item 0,1–500 kg, dikonversi ke gram; jenis tidak boleh duplikat dalam satu setoran | Sistem | W | Selesai |
| FR-18 | Sistem memakai harga acuan dengan tanggal berlaku ≤ tanggal setoran dan menyimpan snapshot harga per item | Sistem | W | Selesai |
| FR-19 | Sistem menghitung estimasi rupiah `round(gram × harga/kg ÷ 1000)` tanpa menambah saldo | Sistem | W | Selesai |
| FR-20 | Setoran CONFIRMED menambah `balance_gram` dan menulis tepat satu baris ledger CREDIT | Sistem | W | Selesai |
| FR-21 | Setoran yang salah dapat di-void dengan alasan; saldo berkurang dan ledger DEBIT tercatat | Petugas (miliknya, ≤24 jam), Admin | W | Selesai |
| FR-22 | Void ditolak bila saldo nasabah tidak mencukupi atau setoran sudah VOID | Sistem | W | Selesai |
| FR-23 | Nasabah hanya dapat melihat setoran miliknya; data milik orang lain menghasilkan 404 | Sistem | W | Selesai |
| FR-24 | Nasabah dapat melihat saldo (gram & kg), total estimasi nilai, dan mutasi ledger | Nasabah | W | Selesai |

### 3.4 Penjemputan

| ID | Kebutuhan | Aktor | Pri | Status |
|---|---|---|---|---|
| FR-25 | Nasabah mengajukan penjemputan: tanggal (≥ hari ini), waktu, alamat, catatan, estimasi berat opsional | Nasabah | W | Selesai |
| FR-26 | Maksimal 3 penjemputan aktif (PENDING/APPROVED) per nasabah | Sistem | W | Selesai |
| FR-27 | Petugas/admin menyetujui (dengan jadwal) atau menolak (dengan alasan) pengajuan | Petugas, Admin | W | Selesai |
| FR-28 | Nasabah dapat membatalkan pengajuan berstatus PENDING/APPROVED | Nasabah | W | Selesai |
| FR-29 | Saat diselesaikan, petugas memasukkan hasil timbangan dan sistem membuat setoran otomatis | Petugas, Admin | W | Selesai |
| FR-30 | Satu penjemputan hanya dapat diselesaikan sekali; percobaan kedua ditolak 409 | Sistem | W | Selesai |
| FR-31 | Saldo tidak berubah saat pengajuan/persetujuan, hanya saat penyelesaian | Sistem | W | Selesai |

### 3.5 Manajemen sampah

| ID | Kebutuhan | Aktor | Pri | Status |
|---|---|---|---|---|
| FR-32 | Petugas/admin mencatat data rumah: kepala keluarga, jumlah anggota, alamat, RT/RW, kelurahan | Petugas, Admin | W | Selesai |
| FR-33 | Kombinasi nama+RT+RW unik; duplikat ditolak 409 | Sistem | W | Selesai |
| FR-34 | Petugas/admin mengisi catatan pemilahan per rumah per bulan (YYYY-MM): status memilah, organik, anorganik, residu | Petugas, Admin | W | Selesai |
| FR-35 | Menyimpan periode yang sama memperbarui catatan (upsert), bukan menduplikasi | Sistem | W | Selesai |
| FR-36 | Sistem menghitung `residueRatio`; bernilai null bila total 0 | Sistem | W | Selesai |
| FR-37 | Sistem menampilkan rekap per RT: jumlah rumah, rumah memilah, total kg, rasio residu | Petugas, Admin | S | Selesai |
| FR-38 | Petugas/admin mencatat kegiatan: tanggal, kategori, judul, deskripsi, volume, satuan, tautan bukti | Petugas, Admin | W | Selesai |
| FR-39 | Petugas hanya dapat mengubah kegiatannya sendiri; admin dapat mengubah semua | Sistem | W | Selesai |

### 3.6 Laporan & publik

| ID | Kebutuhan | Aktor | Pri | Status |
|---|---|---|---|---|
| FR-40 | Admin melihat ringkasan periode: jumlah & berat setoran, estimasi nilai, nasabah aktif, rumah, saldo agregat, residu | Admin | W | Selesai |
| FR-41 | Admin melihat rekap berat & estimasi nilai per jenis sampah untuk periode | Admin | W | Selesai |
| FR-42 | Admin melihat rekap residu per RT untuk periode tertentu | Admin | W | Selesai |
| FR-43 | Setoran VOID tidak dihitung dalam laporan | Sistem | W | Selesai |
| FR-44 | Publik melihat statistik agregat bulan berjalan tanpa login | Publik | W | Selesai |
| FR-45 | Halaman publik tidak memuat nama, alamat, email, atau nomor anggota warga | Sistem | W | Selesai |

---

## 4. Kebutuhan Non-Fungsional

| ID | Kategori | Kebutuhan | Target | Status |
|---|---|---|---|---|
| NFR-01 | Kinerja | Respons API katalog p95 | < 400 ms | Belum diukur |
| NFR-02 | Kinerja | Laporan bulanan p95 | < 800 ms | Belum diukur |
| NFR-03 | Kinerja | Waktu muat halaman utama | < 2,5 dtk (3G cepat) | Belum diukur |
| NFR-04 | Keamanan | Kata sandi di-hash bcrypt cost 12, tidak pernah dikembalikan API | Wajib | Terpenuhi |
| NFR-05 | Keamanan | Token di cookie httpOnly, SameSite=Lax, Secure di produksi | Wajib | Terpenuhi |
| NFR-06 | Keamanan | Rate limit login 5/15 menit per IP+email; register 3/jam; global 300/menit | Wajib | Terpenuhi |
| NFR-07 | Keamanan | Request non-GET wajib Origin di whitelist (kecuali dev) | Wajib | Terpenuhi |
| NFR-08 | Keamanan | Header keamanan Helmet; body ≤100 KB; tanpa stack trace di produksi | Wajib | Terpenuhi |
| NFR-09 | Integritas | Saldo tidak boleh negatif (CHECK constraint + transaksi) | Wajib | Terpenuhi & diuji |
| NFR-10 | Integritas | Satu setoran hanya satu kredit (unicity `(ref_type, ref_id)`) | Wajib | Terpenuhi |
| NFR-11 | Audit | Semua mutasi berat tercatat permanen, tidak dapat dihapus | Wajib | Terpenuhi |
| NFR-12 | Aksesibilitas | Font isi ≥18px, kontras ≥4.5:1, tombol ≥48px, navigasi keyboard | Wajib | Sebagian |
| NFR-13 | Kompatibilitas | Chrome/Edge/Firefox 2 versi terakhir; Android 9+ | Wajib | Belum diuji formal |
| NFR-14 | Kapasitas | 500 rumah, 50.000 setoran, data 5 tahun | Target | Belum diuji |
| NFR-15 | Pemeliharaan | `tsc --noEmit` lulus di ketiga paket; struktur berlapis route→controller→service | Wajib | Terpenuhi |
| NFR-16 | Portabilitas | Berjalan dengan PostgreSQL standar via `DATABASE_URL` | Wajib | Terpenuhi |
| NFR-17 | Privasi | Statistik publik hanya agregat | Wajib | Terpenuhi |

---

## 5. Antarmuka Eksternal

### 5.1 Antarmuka pengguna

| Rute | Aktor | Isi |
|---|---|---|
| `/login`, `/register` | Publik | Form masuk/daftar |
| `/dashboard` | Semua | Ringkasan sesuai peran |
| `/saldo` | Semua | Saldo kg, estimasi nilai, mutasi |
| `/setoran`, `/setoran/[id]` | Semua | Daftar dan detail setoran + void |
| `/setoran/baru` | Petugas & Admin | Form catat setoran |
| `/penjemputan`, `/penjemputan/[id]` | Semua | Daftar, detail, dan aksi sesuai peran |
| `/penjemputan/baru` | Nasabah | Form pengajuan |
| `/rumah`, `/rumah/[id]` | Petugas & Admin | Data rumah, detail + riwayat pemilahan |
| `/pemilahan` | Petugas & Admin | Rekap RT + form catatan bulanan |
| `/kegiatan` | Petugas & Admin | Daftar, filter, form catat/ubah kegiatan, tautan bukti |
| `/jenis-sampah`, `/jenis-sampah/[id]` | Semua (kelola: Admin) | Daftar + filter, detail harga aktif & riwayat harga |
| `/pengguna` | Admin | Kelola status akun |
| `/laporan` | Admin | Ringkasan, residu, berat per jenis |
| `/publik` | Publik | Statistik agregat |

### 5.2 Antarmuka API

- Base URL: `/api/v1`, JSON, autentikasi cookie/Bearer.
- Sukses: `{ data }` atau `{ data, meta }`; gagal: `{ error: { code, message, details? } }`.
- Kode galat: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `BUSINESS_RULE`, `TOO_MANY_REQUESTS`, `INTERNAL_ERROR`.
- Endpoint utama: `/auth/*`, `/me/*`, `/waste-types`, `/deposits`, `/pickups`, `/households`, `/sorting-records`, `/activities`, `/reports/*`, `/public/stats`, `/users`, `/health`.

### 5.3 Antarmuka basis data

PostgreSQL melalui Prisma. 12 tabel: `users`, `member_accounts`, `waste_types`, `waste_prices`, `deposits`, `deposit_items`, `balance_ledger`, `pickups`, `households`, `sorting_records`, `activities`, `refresh_tokens`.

---

## 6. Aturan Bisnis

| ID | Aturan |
|---|---|
| BR-01 | Saldo dinyatakan dalam gram (integer). Rupiah hanya estimasi. |
| BR-02 | Berat per item 0,1–500 kg; maksimal 20 item per setoran; tanpa duplikat jenis. |
| BR-03 | Harga dikunci saat setoran dibuat; perubahan harga tidak berlaku surut. |
| BR-04 | Setoran hanya dibuat petugas/admin, termasuk yang berasal dari penjemputan. |
| BR-05 | Void petugas dibatasi 24 jam dan hanya setoran miliknya. |
| BR-06 | Void ditolak bila saldo menjadi negatif. |
| BR-07 | Maksimal 3 penjemputan aktif per nasabah. |
| BR-08 | Satu penjemputan menghasilkan paling banyak satu setoran. |
| BR-09 | Data rumah unik berdasarkan nama + RT + RW. |
| BR-10 | Catatan pemilahan unik per rumah + periode; penyimpanan ulang memperbarui. |
| BR-11 | Rumah tanpa catatan tidak dihitung 0, melainkan "belum didata". |
| BR-12 | Data milik pengguna lain diakses → 404 (bukan 403). |
| BR-13 | Admin tidak dapat menonaktifkan akunnya sendiri. |
| BR-14 | Halaman publik tidak pernah menampilkan identitas warga. |

---

## 7. Data & Integritas

| Objek | Aturan integritas |
|---|---|
| `member_accounts.balance_gram` | CHECK ≥ 0 |
| `deposit_items.weight_gram` | CHECK > 0 |
| `balance_ledger` | CHECK delta > 0 dan `weight_after` ≥ 0; unik `(ref_type, ref_id)` |
| `deposits` | CHECK total berat > 0; unik `code`; unik `pickup_id` |
| `waste_prices` | unik `(waste_type_id, effective_from)`; CHECK harga > 0 |
| `sorting_records` | unik `(household_id, period)`; CHECK gram ≥ 0 |
| `users` | unik `email`, unik `member_code` |

Semua mutasi saldo dijalankan dalam transaksi dengan `SELECT ... FOR UPDATE` pada baris saldo.

---

## 8. Matriks Keterlacakan Ringkas

| Modul | Kebutuhan | Endpoint | Halaman |
|---|---|---|---|
| Auth | FR-01…FR-10 | `/auth/*`, `/users` | `/login`, `/register`, `/dashboard`, `/pengguna` |
| Master | FR-11…FR-15 | `/waste-types`, `/waste-types/:id/prices` | `/jenis-sampah`, `/jenis-sampah/[id]` |
| Setoran | FR-16…FR-24 | `/deposits`, `/me/*` | `/setoran`, `/setoran/[id]`, `/setoran/baru`, `/saldo` |
| Penjemputan | FR-25…FR-31 | `/pickups/*` | `/penjemputan`, `/penjemputan/[id]`, `/penjemputan/baru` |
| Manajemen sampah | FR-32…FR-39 | `/households`, `/sorting-records`, `/activities` | `/rumah`, `/rumah/[id]`, `/pemilahan`, `/kegiatan` |
| Laporan | FR-40…FR-45 | `/reports/*`, `/public/stats` | `/laporan`, `/publik` |

---

## 9. Kebutuhan yang Belum Terpenuhi

| Kebutuhan | Kondisi |
|---|---|
| Docker/compose | Dockerfile api/web dan `docker-compose.yml` tersedia; `docker compose up` belum dijalankan di host ini (Docker CLI tidak tersedia) |
| NFR-01…NFR-03 | Kinerja (p95 katalog, p95 laporan, muat halaman) belum diukur |
| NFR-12 | Aksesibilitas baru terpenuhi sebagian; audit menyeluruh (kontras, target sentuh, navigasi keyboard) belum dilakukan |
| NFR-13…NFR-14 | Kompatibilitas browser/Android dan kapasitas 500 rumah/50.000 setoran belum diuji formal |
| Cakupan pengujian UI | 45 test API (5 suite) lulus; belum ada pengujian otomatis untuk antarmuka web |

Di luar lingkup saat ini: unggah berkas bukti kegiatan (FR-38 memakai tautan URL `evidenceUrl`) dan penghapusan permanen jenis sampah (FR-13 memakai nonaktifkan/soft delete).

---

## 10. Kriteria Penerimaan

Sistem dinyatakan diterima bila:

1. Alur setoran → saldo bertambah → penjemputan → setoran baru berjalan tanpa kesalahan saldo.
2. Saldo tidak pernah negatif, termasuk saat void dan penyelesaian ganda.
3. Nasabah tidak dapat mengakses data nasabah lain (404).
4. Petugas tidak dapat mengubah harga acuan maupun void setoran orang lain.
5. Laporan tidak menghitung setoran VOID.
6. Halaman publik dapat dibuka tanpa login dan tidak memuat identitas warga.
7. Seed dapat dijalankan ulang tanpa menggandakan data.
8. `pnpm -r typecheck` lulus.
