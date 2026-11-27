# Lengkapan Dokumen UTS — Bagian A, C, D, E, F, G

Dokumen ini melengkapi butir-butir `02-checklist.md` yang belum terpenuhi. Isinya
diturunkan dari implementasi nyata di `api/`, `web/`, `packages/shared/`, dan
`api/prisma/schema.prisma`, serta dari `SRS.md` dan `PLAN.md`.

- Bagian A — FR dalam format user story + kriteria penerimaan + MoSCoW
- Bagian C — mockup minimal 5 layar + user flow end-to-end
- Bagian D — alur request–response satu fitur
- Bagian E — kamus data PostgreSQL lengkap + daftar index dan alasannya
- Bagian F — tabel endpoint, konvensi daftar, Zod, OpenAPI, kebijakan unggah
- Bagian G — sequence diagram autentikasi + pemetaan OWASP Top 10:2021
- Bagian H — matriks ketertelusuran FR → layar → endpoint → tabel + kasus uji API

> Istilah, nama resource, dan status mengikuti `SRS.md` dan `PLAN.md`. Nomor FR
> memakai ID yang sudah ada di `SRS.md` agar ketertelusuran tidak berubah.

---

## A. Kebutuhan Fungsional (format user story)

Tabel berikut memuat 13 FR inti dari 45 FR di `SRS.md`, ditulis ulang dalam format
user story + kriteria penerimaan terukur + prioritas MoSCoW.

| ID | User story | Kriteria penerimaan (Given–When–Then) | MoSCoW |
|---|---|---|---|
| FR-01 | Sebagai pengunjung, saya ingin mendaftar sebagai nasabah dengan nama, email, kata sandi, serta data kontak/wilayah opsional, agar dapat mulai menabung sampah. | **Given** nama ≥ 2 karakter, email valid dan belum terdaftar, kata sandi ≥ 8 karakter berisi huruf dan angka **When** form daftar dikirim **Then** sistem membuat akun `NASABAH`, nomor anggota `BS-YYYY-NNNN`, saldo awal 0 gram, memasang cookie sesi, dan merespons **201**. **Given** email sudah terdaftar **When** daftar **Then** **409** `CONFLICT`, tidak ada akun baru. | Must |
| FR-04 | Sebagai pengguna, saya ingin masuk dengan email dan kata sandi agar dapat mengakses data sesuai peran saya. | **Given** akun `ACTIVE` dan kredensial benar **When** login **Then** **200** dan cookie `access_token` + `refresh_token` terpasang. **Given** kata sandi salah **When** login **Then** **401** dengan pesan generik "Email atau kata sandi salah". **Given** akun `INACTIVE` **When** login **Then** **403**. **Given** 5 percobaan gagal dalam 15 menit **When** login lagi **Then** **429**. | Must |
| FR-06 | Sebagai pengguna, saya ingin sesi diperbarui otomatis tanpa login ulang, agar tidak terputus saat mengisi data. | **Given** refresh token valid dan belum dicabut **When** `POST /auth/refresh` **Then** token lama dicabut, token baru diterbitkan bersama cookie baru, respons **200**. **Given** refresh token sudah dicabut atau kedaluwarsa **When** refresh **Then** seluruh sesi pengguna dicabut dan respons **401**. | Must |
| FR-16 | Sebagai petugas, saya ingin mencatat setoran untuk satu nasabah berisi beberapa jenis sampah, agar berat sampah masuk ke saldo warga. | **Given** nasabah `ACTIVE`, 1–20 jenis sampah unik, dan berat tiap item 0,1–500 kg **When** setoran disimpan **Then** **201**, total gram = Σ berat item, `balance_gram` bertambah, tepat satu baris ledger `CREDIT`, dan estimasi = `round(gram × harga/kg ÷ 1000)`. **Given** harga acuan untuk tanggal setoran tidak tersedia **When** simpan **Then** **422**, tidak ada data tersimpan. | Must |
| FR-21 | Sebagai petugas/admin, saya ingin membatalkan (void) setoran yang salah dengan alasan, agar saldo nasabah kembali akurat. | **Given** setoran `CONFIRMED`, admin atau petugas pembuatnya ≤ 24 jam, dan saldo mencukupi **When** void dengan alasan 5–300 karakter **Then** status menjadi `VOID`, saldo berkurang, satu baris ledger `DEBIT` tercatat, respons **200**. **Given** petugas lain atau lewat 24 jam **Then** **403**; **Given** saldo tidak cukup **Then** **422**; **Given** setoran sudah `VOID` **Then** **409**. | Must |
| FR-24 | Sebagai nasabah, saya ingin melihat saldo berat dan mutasinya sendiri, agar tahu perkembangan tabungan sampah saya. | **Given** nasabah login **When** membuka `/me/balance` dan `/me/ledger` **Then** hanya data akun sendiri yang dikembalikan, berisi gram + kg, estimasi nilai, dan mutasi terbaru. Endpoint tidak menerima `nasabahId` dari klien. **Given** pengguna lain membuka ID tersebut **Then** **404**. | Must |
| FR-25 | Sebagai nasabah, saya ingin mengajukan penjemputan sampah ke rumah, agar sampah saya ditimbang petugas. | **Given** nasabah memiliki < 3 penjemputan aktif **When** mengirim tanggal ≥ hari ini, jendela waktu `PAGI/SIANG/SORE`, alamat 10–200 karakter, catatan opsional, dan estimasi berat opsional **Then** **201** dengan status `PENDING` dan kode `PU-YYYYMMDD-NNNN`. **Given** sudah ada 3 penjemputan aktif **When** ajukan lagi **Then** **409** dengan pesan batas pengajuan. | Must |
| FR-27 | Sebagai petugas, saya ingin menyetujui atau menolak pengajuan penjemputan, agar jadwal pengambilan jelas bagi warga. | **Given** pengajuan berstatus `PENDING` **When** petugas menyetujui dengan `scheduledAt` **Then** status `APPROVED`, `officerId` dan jadwal tersimpan, respons **200**. **When** menolak dengan alasan 5–300 karakter **Then** status `REJECTED` + alasan. **Given** status bukan `PENDING` **Then** **409**. | Must |
| FR-29 | Sebagai petugas, saya ingin menyelesaikan penjemputan dengan hasil timbangan, agar sistem otomatis membuat setoran dan menambah saldo. | **Given** penjemputan `APPROVED` **When** petugas mengirim 1–20 item valid **Then** dalam satu transaksi sistem membuat `deposit` + `deposit_items`, menambah saldo, menulis satu ledger `CREDIT`, mengubah status `COMPLETED`, dan mengisi `depositId` unik; respons **200**. **Given** penjemputan sudah selesai **When** complete lagi **Then** **409** dan saldo tidak berubah. | Must |
| FR-32 | Sebagai petugas, saya ingin mencatat data rumah tangga, agar pendataan sampah per rumah dapat dilakukan. | **Given** petugas mengisi nama kepala keluarga, jumlah anggota 1–30, alamat, RT/RW 1–3 angka, dan kelurahan **When** simpan **Then** **201**. **Given** kombinasi nama + RT + RW sudah ada **Then** **409**. **Given** pengguna berperan nasabah **Then** **403**. | Must |
| FR-34 | Sebagai petugas, saya ingin mengisi catatan pemilahan bulanan per rumah, agar volume organik/anorganik/residu terpantau. | **Given** rumah dan periode `YYYY-MM` dipilih **When** menyimpan `isSorting` + berat organik/anorganik/residu (kg, ≥ 0) **Then** satu baris `sorting_records` dibuat atau diperbarui (upsert), bukan diduplikasi. **Given** total berat 0 **Then** `residueRatio` bernilai `null`, bukan 0%. | Should |
| FR-40 | Sebagai admin, saya ingin melihat ringkasan periode, agar program bank sampah dapat dievaluasi. | **Given** admin memilih rentang tanggal **When** membuka laporan **Then** tampil jumlah & berat setoran, estimasi nilai, jumlah nasabah aktif, jumlah rumah, saldo agregat, dan residu periode. **Given** ada setoran `VOID` **Then** setoran tersebut tidak dihitung pada semua angka laporan. | Must |
| FR-44 | Sebagai pengunjung, saya ingin melihat statistik agregat RW tanpa login, agar program dapat dipromosikan tanpa membuka data pribadi. | **Given** pengunjung tanpa akun **When** membuka `/publik` atau `GET /public/stats` **Then** **200** dan hanya angka agregat bulan berjalan (jumlah rumah, kg organik/anorganik/residu, rasio residu, jumlah & berat setoran). Respons **tidak** memuat nama, alamat, email, atau nomor anggota warga. | Should |

**Catatan MoSCoW.** `Must` dipakai untuk alur yang tanpanya sistem tidak dapat
diterima (auth, setoran, saldo, penjemputan inti, data rumah, laporan). `Should`
dipakai untuk pelengkap penting yang dapat menyusul satu iterasi (catatan
pemilahan rinci, halaman publik).

---

## C. Mockup dan User Flow

Mockup di bawah adalah wireframe tekstual dari layar yang benar-benar ada di
`web/src/app/`. Ukuran tombol minimal 48 px, font isi ≥ 18 px, dan setiap layar
memiliki satu aksi utama.

### C.1 Daftar layar

| No | Layar | Rute | Peran | Unsur wajib |
|---|---|---|---|---|
| 1 | Login / Registrasi | `/login`, `/register` | Publik | form, pesan galat, tautan silang |
| 2 | Dashboard nasabah | `/dashboard` | Nasabah | saldo kg besar, estimasi, setoran terakhir, penjemputan |
| 3 | Dashboard petugas/admin | `/dashboard` | Petugas, Admin | aksi cepat, antrean penjemputan, setoran terakhir |
| 4 | Daftar setoran + cari/filter/pagination | `/setoran` | Semua (scope peran) | tabel, filter tanggal/status, pagination |
| 5 | Form catat setoran + galat validasi | `/setoran/baru` | Petugas, Admin | pencarian nasabah, editor item, total, pesan galat |
| 6 | Detail setoran | `/setoran/[id]` | Pemilik, Petugas, Admin | rincian item, snapshot harga, tombol void |
| 7 | Detail rumah + riwayat pemilahan | `/rumah/[id]` | Petugas, Admin | data KK, 6 catatan terakhir, tombol catat |

> Layar 1–7 sudah diimplementasikan di `web/` (`/setoran/[id]` dan
> `/rumah/[id]`). Mockup di bawah tetap dipertahankan sebagai rancangan acuan,
> termasuk untuk layar master jenis sampah dan kegiatan yang tidak dicantumkan
> pada tabel minimum ini.

### C.2 Layar 1 — Login / Registrasi

```
+---------------------------------------------------------------+
|                        Rekam Pilah                            |
|                    Bank sampah digital RW 07                  |
|                                                               |
|  +-------------------------+   +---------------------------+  |
|  | Masuk                   |   | Daftar Anggota            |  |
|  |                         |   | Nomor anggota otomatis.   |  |
|  | [Gagal masuk: kredensial|   |                           |  |
|  |  tidak cocok]           |   | Nama lengkap  [________]  |  |
|  |                         |   | Email         [________]  |  |
|  | Email     [__________]  |   | Kata sandi    [________]  |  |
|  | Kata sandi[__________]  |   | Telepon       [________]  |  |
|  |                         |   | RT [___]  RW [___]        |  |
|  | [        Masuk        ] |   | Alamat        [________]  |  |
|  |                         |   |                           |  |
|  | Belum punya akun? Daftar|   | [         Daftar        ] |  |
|  +-------------------------+   | Sudah punya akun? Masuk   |  |
|                                +---------------------------+  |
|              Lihat ringkasan RW (tautan ke /publik)           |
+---------------------------------------------------------------+
```

**Galat validasi yang ditampilkan** (dari Zod):

- "Kata sandi minimal 8 karakter"
- "Kata sandi harus mengandung huruf" / "… mengandung angka"
- "Email tidak valid"
- "Nomor telepon tidak valid"
- dari server: "Email sudah terdaftar" (409), "Terlalu banyak percobaan" (429).

### C.3 Layar 2 — Dashboard nasabah

```
+---------------------------------------------------------------+
| Rekam Pilah                         Halo, Siti   [Keluar]     |
+----------------+----------------------------------------------+
| Beranda        |  +----------------------------------------+  |
| Saldo          |  | Saldo sampah Anda                      |  |
| Setoran        |  |            12,40 kg                    |  |
| Penjemputan    |  | Estimasi nilai Rp 56.000 · bukan uang  |  |
|                |  +----------------------------------------+  |
|                |  [ Ajukan Penjemputan ] [ Riwayat Saldo ]|  |
|                |                                              |
|                |  Setoran terakhir                            |
|                |  Kode               Tanggal   Berat  Status  |
|                |  DEP-20261125-0007  25/11     3,70kg Selesai |
|                |                                              |
|                |  Penjemputan                                 |
|                |  PU-20261125-0001 · 26/11        Menunggu    |
+----------------+----------------------------------------------+
```

### C.4 Layar 3 — Dashboard petugas/admin

```
+---------------------------------------------------------------+
| Rekam Pilah                    Halo, Budi (Petugas) [Keluar]  |
+----------------+----------------------------------------------+
| Beranda        | [ Catat Setoran ] [ Antrean Penjemputan ]    |
| Saldo          | [ Input Pemilahan ]                          |
| Setoran        |                                              |
| Penjemputan    | Penjemputan menunggu (2)                     |
| Rumah          |  PU-20261125-0001 · Siti · 26/11   [Proses]  |
| Pemilahan      |  PU-20261125-0002 · Ahmad · 27/11  [Proses]  |
| Kegiatan       |                                              |
| (Admin:        | Setoran terakhir                             |
|  Pengguna,     |  Kode               Nasabah  Berat   Status  |
|  Jenis Sampah, |  DEP-20261125-0007  Siti     3,70kg  Selesai |
|  Laporan)      |  DEP-20261125-0006  Ahmad    1,20kg  Selesai |
+----------------+----------------------------------------------+
```

Perbedaan peran hanya pada menu: nasabah 4 menu; petugas + Rumah, Pemilahan,
Kegiatan; admin + Pengguna, Jenis Sampah, Laporan.

### C.5 Layar 4 — Daftar setoran (cari–filter–pagination)

```
+---------------------------------------------------------------+
| Setoran                                                       |
| Cari [Siti________]  Dari [2026-11-01] Sampai [2026-11-30]    |
| Status [Semua v]     [ Terapkan ]                             |
+---------------------------------------------------------------+
| Kode              Tanggal   Nasabah  Berat   Estimasi  Status |
| DEP-20261125-0007 25/11/26  Siti     3,70kg  Rp14.250  Selesai|
| DEP-20261124-0004 24/11/26  Ahmad    1,20kg  Rp3.000   Selesai|
| DEP-20261123-0002 23/11/26  Siti     0,80kg  Rp2.000   Dibatalkan
+---------------------------------------------------------------+
| Menampilkan 1–20 dari 42      [< Sebelumnya] [1] [2] [3] [>] |
+---------------------------------------------------------------+
```

- Pencarian `q` mencocokkan kode setoran / nama nasabah.
- Filter status `CONFIRMED`/`VOID` dan rentang tanggal `from`–`to`.
- Pagination offset `page` + `limit` dengan meta `total` dan `totalPages`.
- Nasabah hanya melihat baris miliknya (scope dari token, bukan query).

### C.6 Layar 5 — Form catat setoran + galat validasi

```
+---------------------------------------------------------------+
| Catat Setoran                                                 |
| [!] Berat minimal 0.1 kg        (galat dari server/Zod)       |
+---------------------------------------------------------------+
| 1. Pilih nasabah                                              |
|    Cari nama atau nomor anggota [Siti__________]              |
|    +-----------------------------------------+                |
|    | Siti Aminah · BS-2026-0003 · RT 03      | [Pilih]        |
|    +-----------------------------------------+                |
+---------------------------------------------------------------+
| 2. Jenis dan berat                                            |
|    Jenis sampah [Botol PET v]  Berat (kg) [2,5]   [Hapus]     |
|    Harga acuan: Rp4.500/kg                                    |
|    Jenis sampah [Kardus v]     Berat (kg) [abc]   [Hapus]     |
|    Harga acuan: Rp2.500/kg                                    |
|    [+] Tambah jenis                                           |
+---------------------------------------------------------------+
| Total berat        3,70 kg                                    |
| Estimasi nilai     Rp14.250                                   |
|                    [ Simpan Setoran ]                         |
| Yang masuk saldo adalah berat (kg). Rupiah hanya estimasi.    |
+---------------------------------------------------------------+
```

**Pesan galat yang mungkin muncul:** "Pilih nasabah terlebih dahulu", "Isi
minimal satu jenis sampah dengan beratnya", "Berat minimal 0.1 kg", "Berat
maksimal 500 kg", "Jenis sampah tidak boleh duplikat", "Harga acuan belum
tersedia" (422), "Ada jenis sampah yang tidak tersedia atau sudah nonaktif"
(422). Setelah sukses, ditampilkan kalimat lengkap: "Setoran DEP-… tersimpan:
3,70 kg. Saldo Siti Aminah sekarang 12,40 kg."

### C.7 Layar 6 — Detail setoran (rancangan)

```
+---------------------------------------------------------------+
| Setoran DEP-20261125-0007                    [ Kembali ]      |
| Nasabah: Siti Aminah (BS-2026-0003) · Petugas: Budi           |
| Tanggal: 25/11/2026 09:30 · Status: Selesai                   |
+---------------------------------------------------------------+
| Jenis        Berat   Harga saat itu   Estimasi                |
| Botol PET    2,50kg  Rp4.500/kg       Rp11.250                |
| Kardus       1,20kg  Rp2.500/kg       Rp3.000                 |
+---------------------------------------------------------------+
| Total        3,70kg                   Rp14.250                |
| Saldo setelah setoran: 12,40 kg                               |
| [ Void setoran ]  (hanya admin / petugas pembuat ≤ 24 jam)    |
+---------------------------------------------------------------+
```

### C.8 User flow end-to-end (proses inti)

Diagram sumber ada di folder `docs/user-flow/`, satu file per alur:
`nasabah.puml`, `setoran.puml`, `penjemputan.puml`, dan
`manajemen-sampah.puml`. Ringkasan alur inti:

```mermaid
flowchart TD
  A([Petugas login]) --> B[Setoran → Catat Setoran]
  B --> C[Cari nasabah + isi jenis & berat kg]
  C --> D{Berat & harga valid?}
  D -- tidak --> C1[Tampilkan galat 400/422] --> C
  D -- ya --> E[Simpan setoran]
  E --> F[(Transaksi: deposit + item + saldo + ledger)]
  F --> G([Saldo nasabah bertambah])
  G --> H([Nasabah login → lihat saldo kg])
  H --> I[Ajukan penjemputan]
  I --> J[Petugas setujui]
  J --> K[Petugas timbang & selesaikan]
  K --> L[(Setoran otomatis + saldo bertambah)]
  L --> M([Nasabah melihat setoran & saldo baru])
```

---

## D. Arsitektur

### D.2 Alur request–response satu fitur: catat setoran

Fitur dipilih karena menyentuh seluruh lapisan: browser → Next.js rewrite →
middleware → controller → service → transaksi PostgreSQL.

```mermaid
sequenceDiagram
  autonumber
  actor P as Petugas
  participant W as Browser (web/)
  participant N as Next.js (rewrite /api/v1)
  participant MW as auth + authorize + validate
  participant C as deposit.controller
  participant S as deposit.service
  participant DB as PostgreSQL (Prisma)

  P->>W: isi nasabah + item, klik "Simpan Setoran"
  W->>N: POST /api/v1/deposits (cookie access_token)
  N->>MW: teruskan ke Express (API_INTERNAL_URL)
  MW->>MW: verifikasi JWT, cek peran PETUGAS/ADMIN
  MW->>MW: validasi Zod (createDepositSchema)
  alt token/peran/body tidak valid
    MW-->>W: 401 / 403 / 400 { error: { code, message } }
    W-->>P: tampilkan pesan galat
  else valid
    MW->>C: req.body + req.user
    C->>S: create(body, officerId)
    S->>DB: SELECT nasabah + harga acuan (effective_from <= tanggal)
    alt nasabah tidak aktif / harga tidak ada
      S-->>C: ApiError 404 / 422
      C-->>W: { error: { code, message } }
      W-->>P: "Akun nasabah tidak aktif" / "Harga acuan belum tersedia"
    else siap disimpan
      S->>DB: BEGIN
      S->>DB: SELECT balance_gram ... FOR UPDATE
      S->>DB: INSERT deposits + deposit_items (snapshot harga)
      S->>DB: UPDATE member_accounts.balance_gram
      S->>DB: INSERT balance_ledger (CREDIT, unik ref)
      S->>DB: COMMIT
      S-->>C: DTO (code, totalWeightKg, balanceAfterKg)
      C-->>W: 201 { data: { ... } }
      W-->>P: "Setoran DEP-... tersimpan: 3,70 kg. Saldo ... 12,40 kg."
    end
  end
```

Pemetaan ke kode:

| Tahap | Berkas |
|---|---|
| Form & panggilan fetch | `web/src/app/(app)/setoran/baru/page.tsx` |
| Rewrite `/api/v1/*` | `web/next.config.*` → `API_INTERNAL_URL` |
| Verifikasi token & peran | `api/src/middlewares/auth.ts`, `authorize.ts` |
| Validasi body | `api/src/middlewares/validate.ts` + `packages/shared/src/schemas/deposit.ts` |
| Controller | `api/src/controllers/deposit.controller.ts` |
| Aturan bisnis & transaksi | `api/src/services/deposit.service.ts` |
| Tabel & constraint | `api/prisma/schema.prisma`, migrasi `20261125110000_constraints` |

**Jalur galat terpusat.** `asyncHandler` meneruskan error ke `errorHandler`;
Zod → 400 `VALIDATION_ERROR`, `ApiError` → status sesuai, Prisma `P2002` → 409,
`P2025` → 404, lainnya → 500 `INTERNAL_ERROR` tanpa stack trace. Format respons
gagal selalu `{ error: { code, message, details? } }`.

---

## E. Basis Data

Skema nyata ada di `api/prisma/schema.prisma` dan migrasi
`api/prisma/migrations/`. Prisma memetakan nama model ke tabel `snake_case`
lewat `@@map`, sedangkan nama kolom tetap `camelCase` dan dikutip PostgreSQL.
`id` bertipe `TEXT` berisi cuid yang dibuat Prisma (bukan default database).

### E.2 Kamus data

#### Tabel `users`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas pengguna (cuid) |
| `name` | `TEXT` | NOT NULL | Nama lengkap |
| `email` | `TEXT` | NOT NULL, UNIQUE | Login, disimpan huruf kecil |
| `passwordHash` | `TEXT` | NOT NULL | Hash bcrypt cost 12; tidak pernah dikirim API |
| `phone` | `TEXT` | NULL | Telepon, format `08…`/`+62…` |
| `role` | `Role` (`ADMIN`,`PETUGAS`,`NASABAH`) | NOT NULL, DEFAULT `'NASABAH'` | Peran akses |
| `status` | `UserStatus` (`ACTIVE`,`INACTIVE`) | NOT NULL, DEFAULT `'ACTIVE'` | Akun nonaktif tidak dapat login |
| `memberCode` | `TEXT` | NULL, UNIQUE | Nomor anggota `BS-YYYY-NNNN` untuk nasabah |
| `address` | `TEXT` | NULL | Alamat warga |
| `rt` | `TEXT` | NULL | RT (1–3 angka, divalidasi Zod) |
| `rw` | `TEXT` | NULL | RW (1–3 angka, divalidasi Zod) |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu dibuat |
| `updatedAt` | `TIMESTAMP(3)` | NOT NULL | Waktu diubah (diisi Prisma) |

#### Tabel `member_accounts`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas akun saldo |
| `userId` | `TEXT` | NOT NULL, UNIQUE, FK → `users(id)` ON DELETE CASCADE | Relasi 1:1 dengan pengguna |
| `balanceGram` | `BIGINT` | NOT NULL, DEFAULT `0`, CHECK `>= 0` | Saldo berat dalam gram |
| `updatedAt` | `TIMESTAMP(3)` | NOT NULL | Waktu saldo terakhir berubah |

#### Tabel `waste_types`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas jenis sampah |
| `code` | `TEXT` | NOT NULL, UNIQUE | Kode unik, huruf besar (mis. `PET`) |
| `name` | `TEXT` | NOT NULL, UNIQUE | Nama tampilan (mis. `Botol PET`) |
| `category` | `WasteCategory` | NOT NULL | `PLASTIK`,`KERTAS`,`LOGAM`,`KACA`,`ORGANIK`,`LAINNYA` |
| `description` | `TEXT` | NULL | Keterangan opsional |
| `isActive` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Nonaktif = soft delete, riwayat tetap |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu dibuat |

#### Tabel `waste_prices`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas harga |
| `wasteTypeId` | `TEXT` | NOT NULL, FK → `waste_types(id)` ON DELETE CASCADE | Jenis sampah |
| `pricePerKg` | `BIGINT` | NOT NULL, CHECK `> 0` | Harga acuan rupiah per kg |
| `effectiveFrom` | `DATE` | NOT NULL | Tanggal mulai berlaku |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu dicatat |

**Unik:** `(wasteTypeId, effectiveFrom)` — satu harga per jenis per tanggal.

#### Tabel `deposits`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas setoran |
| `code` | `TEXT` | NOT NULL, UNIQUE | `DEP-YYYYMMDD-NNNN` |
| `nasabahId` | `TEXT` | NOT NULL, FK → `users(id)` ON DELETE RESTRICT | Pemilik saldo |
| `officerId` | `TEXT` | NOT NULL, FK → `users(id)` ON DELETE RESTRICT | Petugas pencatat |
| `pickupId` | `TEXT` | NULL, UNIQUE, FK → `pickups(id)` ON DELETE SET NULL | Sumber setoran bila dari penjemputan |
| `depositedAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu setoran |
| `totalWeightGram` | `BIGINT` | NOT NULL, CHECK `> 0` | Σ berat item (gram) |
| `estimatedValue` | `BIGINT` | NOT NULL | Estimasi rupiah, bukan saldo |
| `status` | `DepositStatus` (`CONFIRMED`,`VOID`) | NOT NULL, DEFAULT `'CONFIRMED'` | Status setoran |
| `voidReason` | `TEXT` | NULL | Alasan void (5–300 karakter) |
| `voidedById` | `TEXT` | NULL, FK → `users(id)` ON DELETE SET NULL | Admin/petugas yang void |
| `voidedAt` | `TIMESTAMP(3)` | NULL | Waktu void |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu dibuat |

#### Tabel `deposit_items`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas item |
| `depositId` | `TEXT` | NOT NULL, FK → `deposits(id)` ON DELETE CASCADE | Setoran induk |
| `wasteTypeId` | `TEXT` | NOT NULL, FK → `waste_types(id)` ON DELETE RESTRICT | Jenis sampah |
| `weightGram` | `BIGINT` | NOT NULL, CHECK `> 0` | Berat item (100–500.000 gram) |
| `unitPricePerKg` | `BIGINT` | NOT NULL | Snapshot harga saat setoran |
| `estimatedSubtotal` | `BIGINT` | NOT NULL | `round(weightGram × unitPricePerKg ÷ 1000)` |

**Unik:** `(depositId, wasteTypeId)` — mencegah jenis duplikat; tabel ini adalah
tabel penghubung M:N antara `deposits` dan `waste_types`.

#### Tabel `balance_ledger`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas mutasi |
| `accountId` | `TEXT` | NOT NULL, FK → `member_accounts(id)` ON DELETE CASCADE | Akun saldo |
| `direction` | `LedgerDirection` (`CREDIT`,`DEBIT`) | NOT NULL | Arah mutasi |
| `weightDeltaGram` | `BIGINT` | NOT NULL, CHECK `> 0` | Besar mutasi (selalu positif) |
| `weightAfterGram` | `BIGINT` | NOT NULL, CHECK `>= 0` | Saldo setelah mutasi |
| `refType` | `LedgerRefType` (`DEPOSIT`,`DEPOSIT_VOID`) | NOT NULL | Jenis referensi |
| `refId` | `TEXT` | NOT NULL | ID setoran yang dirujuk |
| `note` | `TEXT` | NULL | Catatan |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu mutasi |

**Unik:** `(refType, refId)` — satu mutasi per referensi (idempotensi kredit).
Baris ledger tidak pernah dihapus/diubah.

#### Tabel `pickups`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas penjemputan |
| `code` | `TEXT` | NOT NULL, UNIQUE | `PU-YYYYMMDD-NNNN` |
| `nasabahId` | `TEXT` | NOT NULL, FK → `users(id)` ON DELETE RESTRICT | Pengaju |
| `requestedDate` | `DATE` | NOT NULL | Tanggal yang diminta |
| `timeWindow` | `TEXT` | NOT NULL | `PAGI`/`SIANG`/`SORE` |
| `address` | `TEXT` | NOT NULL | Alamat penjemputan |
| `note` | `TEXT` | NULL | Catatan warga |
| `estimatedWeightGram` | `BIGINT` | NULL | Estimasi berat opsional |
| `status` | `PickupStatus` | NOT NULL, DEFAULT `'PENDING'` | `PENDING`,`APPROVED`,`COMPLETED`,`REJECTED`,`CANCELED` |
| `officerId` | `TEXT` | NULL, FK → `users(id)` ON DELETE SET NULL | Petugas penanggung jawab |
| `scheduledAt` | `TIMESTAMP(3)` | NULL | Jadwal hasil persetujuan |
| `rejectionReason` | `TEXT` | NULL | Alasan penolakan |
| `depositId` | `TEXT` | NULL, UNIQUE, FK → `deposits(id)` ON DELETE SET NULL | Setoran hasil penyelesaian |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu diajukan |
| `updatedAt` | `TIMESTAMP(3)` | NOT NULL | Waktu diubah |

#### Tabel `households`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas rumah |
| `headName` | `TEXT` | NOT NULL | Nama kepala keluarga |
| `memberCount` | `INTEGER` | NOT NULL, DEFAULT `1` | Jumlah anggota (1–30) |
| `address` | `TEXT` | NOT NULL | Alamat rumah |
| `rt` | `TEXT` | NOT NULL | RT |
| `rw` | `TEXT` | NOT NULL | RW |
| `kelurahan` | `TEXT` | NOT NULL | Kelurahan |
| `note` | `TEXT` | NULL | Catatan |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu didata |

**Unik:** `(headName, rt, rw)` — mencegah duplikat rumah.

#### Tabel `sorting_records`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas catatan |
| `householdId` | `TEXT` | NOT NULL, FK → `households(id)` ON DELETE CASCADE | Rumah yang dicatat |
| `period` | `TEXT` | NOT NULL | `YYYY-MM` |
| `isSorting` | `BOOLEAN` | NOT NULL, DEFAULT `false` | Status memilah |
| `organicGram` | `BIGINT` | NOT NULL, DEFAULT `0`, CHECK `>= 0` | Berat organik |
| `inorganicGram` | `BIGINT` | NOT NULL, DEFAULT `0`, CHECK `>= 0` | Berat anorganik |
| `residueGram` | `BIGINT` | NOT NULL, DEFAULT `0`, CHECK `>= 0` | Berat residu |
| `recordedById` | `TEXT` | NOT NULL, FK → `users(id)` ON DELETE RESTRICT | Petugas pencatat |
| `note` | `TEXT` | NULL | Catatan |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu dibuat |
| `updatedAt` | `TIMESTAMP(3)` | NOT NULL | Waktu diubah |

**Unik:** `(householdId, period)` — dasar operasi upsert.

#### Tabel `activities`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas kegiatan |
| `userId` | `TEXT` | NOT NULL, FK → `users(id)` ON DELETE CASCADE | Pencatat |
| `date` | `DATE` | NOT NULL | Tanggal kegiatan |
| `category` | `ActivityCategory` | NOT NULL | `SOSIALISASI`,`PENDAMPINGAN`,`PENDATAAN`,`KOORDINASI`,`PELATIHAN`,`LAINNYA` |
| `title` | `TEXT` | NOT NULL | Judul (5–150 karakter) |
| `description` | `TEXT` | NOT NULL | Deskripsi (10–1000 karakter) |
| `quantity` | `INTEGER` | NULL | Volume kegiatan |
| `unit` | `TEXT` | NULL | Satuan (mis. `orang`, `rumah`) |
| `evidenceUrl` | `TEXT` | NULL | Tautan bukti (URL), bukan unggahan berkas |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu dibuat |
| `updatedAt` | `TIMESTAMP(3)` | NOT NULL | Waktu diubah |

#### Tabel `refresh_tokens`

| Kolom | Tipe PostgreSQL | Constraint | Keterangan |
|---|---|---|---|
| `id` | `TEXT` | PK | Identitas sesi |
| `userId` | `TEXT` | NOT NULL, FK → `users(id)` ON DELETE CASCADE | Pemilik sesi |
| `tokenHash` | `TEXT` | NOT NULL, UNIQUE | SHA-256 token refresh (token asli tidak disimpan) |
| `jti` | `TEXT` | NOT NULL, UNIQUE | ID unik token untuk rotasi/deteksi reuse |
| `expiresAt` | `TIMESTAMP(3)` | NOT NULL | Kedaluwarsa (7 hari) |
| `revokedAt` | `TIMESTAMP(3)` | NULL | Waktu dicabut |
| `createdAt` | `TIMESTAMP(3)` | NOT NULL, DEFAULT `CURRENT_TIMESTAMP` | Waktu dibuat |

### E.3 Daftar index dan alasannya

| Index | Tabel (kolom) | Alasan |
|---|---|---|
| `users_email_key` | `users(email)` UNIQUE | Login mencari berdasarkan email; sekaligus mencegah duplikat. |
| `users_memberCode_key` | `users(memberCode)` UNIQUE | Nomor anggota unik dan dipakai untuk pencarian nasabah. |
| `users_role_status_idx` | `users(role, status)` | Filter daftar pengguna per peran/status dan pencarian nasabah aktif. |
| `member_accounts_userId_key` | `member_accounts(userId)` UNIQUE | Menjamin relasi saldo 1:1 dengan pengguna. |
| `waste_types_code_key` | `waste_types(code)` UNIQUE | Kode jenis sampah unik. |
| `waste_types_name_key` | `waste_types(name)` UNIQUE | Nama jenis sampah unik. |
| `waste_types_category_isActive_idx` | `waste_types(category, isActive)` | Filter katalog berdasarkan kategori dan status aktif. |
| `waste_prices_wasteTypeId_effectiveFrom_key` | `waste_prices(wasteTypeId, effectiveFrom)` UNIQUE | Satu harga per jenis per tanggal; mencegah input ganda. |
| `waste_prices_wasteTypeId_effectiveFrom_idx` | `waste_prices(wasteTypeId, effectiveFrom)` | Ambil harga terbaru `effective_from <= tanggal setoran` dengan cepat. |
| `deposits_code_key` | `deposits(code)` UNIQUE | Kode setoran unik. |
| `deposits_pickupId_key` | `deposits(pickupId)` UNIQUE | Satu penjemputan hanya menghasilkan satu setoran. |
| `deposits_nasabahId_depositedAt_idx` | `deposits(nasabahId, depositedAt)` | Riwayat setoran nasabah, urut tanggal terbaru. |
| `deposits_officerId_idx` | `deposits(officerId)` | Cek kepemilikan setoran untuk aturan void petugas. |
| `deposits_status_idx` | `deposits(status)` | Laporan dan daftar mengecualikan setoran `VOID`. |
| `deposits_depositedAt_idx` | `deposits(depositedAt)` | Filter rentang tanggal pada daftar dan laporan. |
| `deposit_items_depositId_wasteTypeId_key` | `deposit_items(depositId, wasteTypeId)` UNIQUE | Mencegah jenis duplikat dalam satu setoran. |
| `deposit_items_wasteTypeId_idx` | `deposit_items(wasteTypeId)` | Agregasi laporan per jenis sampah. |
| `balance_ledger_accountId_createdAt_idx` | `balance_ledger(accountId, createdAt)` | Mutasi saldo per akun, urut terbaru, dengan pagination. |
| `balance_ledger_refType_refId_key` | `balance_ledger(refType, refId)` UNIQUE | Satu mutasi per referensi; mencegah kredit ganda. |
| `pickups_code_key` | `pickups(code)` UNIQUE | Kode penjemputan unik. |
| `pickups_depositId_key` | `pickups(depositId)` UNIQUE | Mencegah kredit ganda saat penyelesaian berulang. |
| `pickups_nasabahId_status_idx` | `pickups(nasabahId, status)` | Daftar penjemputan nasabah dan hitung 3 pengajuan aktif. |
| `pickups_status_requestedDate_idx` | `pickups(status, requestedDate)` | Antrean petugas berdasarkan status dan tanggal. |
| `households_headName_rt_rw_key` | `households(headName, rt, rw)` UNIQUE | Mencegah duplikat rumah. |
| `households_rt_rw_idx` | `households(rt, rw)` | Filter dan rekap per RT/RW. |
| `sorting_records_householdId_period_key` | `sorting_records(householdId, period)` UNIQUE | Dasar upsert per rumah per periode. |
| `sorting_records_period_idx` | `sorting_records(period)` | Rekap bulanan dan statistik publik. |
| `activities_userId_date_idx` | `activities(userId, date)` | Daftar kegiatan milik petugas, urut tanggal. |
| `activities_category_date_idx` | `activities(category, date)` | Filter kegiatan per kategori dan bulan. |
| `refresh_tokens_tokenHash_key` | `refresh_tokens(tokenHash)` UNIQUE | Pencarian sesi saat refresh. |
| `refresh_tokens_jti_key` | `refresh_tokens(jti)` UNIQUE | Rotasi dan deteksi penggunaan ulang token. |
| `refresh_tokens_userId_idx` | `refresh_tokens(userId)` | Mencabut seluruh sesi pengguna sekaligus. |

**Prinsip index.** Index unik dipakai untuk integritas, bukan hanya kecepatan.
Index komposit mengikuti pola query nyata (`nasabahId + depositedAt`,
`accountId + createdAt`, `status + requestedDate`). Kolom yang hanya menjadi
filter opsional jarang tidak diberi index agar biaya tulis tetap rendah.

---
## F. Rancangan REST API

Base URL: `/api/v1`. Autentikasi memakai cookie `access_token` (httpOnly) atau
header `Authorization: Bearer <token>`. Semua respons sukses berbentuk
`{ data }` (objek) atau `{ data, meta }` (daftar); galat selalu
`{ error: { code, message, details? } }`.

### F.1 Tabel endpoint

| No | Method | Path | Deskripsi | Peran | Param/Body | Sukses | Galat |
|---|---|---|---|---|---|---|---|
| 1 | POST | `/auth/register` | Daftar akun nasabah | Publik | body `name,email,password,phone?,address?,rt?,rw?` | 201 | 400, 409, 429 |
| 2 | POST | `/auth/login` | Masuk dan pasang cookie sesi | Publik | body `email,password` | 200 | 400, 401, 403, 429 |
| 3 | POST | `/auth/refresh` | Rotasi refresh token | Publik (cookie) | cookie `refresh_token` | 200 | 401, 403 |
| 4 | POST | `/auth/logout` | Cabut sesi perangkat | Auth | cookie `refresh_token` | 204 | 401, 403 |
| 5 | GET | `/auth/me` | Profil + saldo ringkas | Auth | — | 200 | 401, 404 |
| 6 | GET | `/me/balance` | Saldo gram/kg + estimasi | Auth | — | 200 | 401, 404 |
| 7 | GET | `/me/ledger` | Mutasi saldo sendiri | Auth | query `page,limit` | 200 | 400, 401, 404 |
| 8 | GET | `/me/deposits` | Setoran sendiri | Auth | query `listDepositsQuery` | 200 | 400, 401 |
| 9 | GET | `/waste-types` | Daftar jenis sampah | Auth | query `q,category,isActive,page,limit` | 200 | 400, 401 |
| 10 | POST | `/waste-types` | Tambah jenis sampah | Admin | body `code,name,category,description?` | 201 | 400, 401, 403, 409 |
| 11 | GET | `/waste-types/:id` | Detail + harga aktif | Auth | path `id` | 200 | 401, 404 |
| 12 | PATCH | `/waste-types/:id` | Ubah / nonaktifkan jenis | Admin | body parsial + `isActive?` | 200 | 400, 401, 403, 404, 409 |
| 13 | GET | `/waste-types/:id/prices` | Riwayat harga | Auth | path `id` | 200 | 401, 404 |
| 14 | POST | `/waste-types/:id/prices` | Tambah harga acuan | Admin | body `pricePerKg,effectiveFrom` | 201 | 400, 401, 403, 404, 409 |
| 15 | GET | `/deposits` | Daftar setoran (scope peran) | Auth | query `nasabahId?,wasteTypeId?,status?,q?,from?,to?,page,limit` | 200 | 400, 401 |
| 16 | POST | `/deposits` | Catat setoran | Petugas, Admin | body `nasabahId,depositedAt?,items[{wasteTypeId,weightKg}]` | 201 | 400, 401, 403, 404, 422 |
| 17 | GET | `/deposits/:id` | Detail setoran | Auth | path `id` | 200 | 401, 404 |
| 18 | POST | `/deposits/:id/void` | Void setoran + alasan | Petugas, Admin | body `reason` | 200 | 400, 401, 403, 404, 409, 422 |
| 19 | GET | `/pickups` | Daftar penjemputan (scope peran) | Auth | query `status?,from?,to?,page,limit` | 200 | 400, 401 |
| 20 | POST | `/pickups` | Ajukan penjemputan | Nasabah | body `requestedDate,timeWindow,address,note?,estimatedWeightKg?` | 201 | 400, 401, 403, 409 |
| 21 | GET | `/pickups/:id` | Detail penjemputan | Auth | path `id` | 200 | 401, 404 |
| 22 | POST | `/pickups/:id/approve` | Setujui + jadwal | Petugas, Admin | body `officerId?,scheduledAt,note?` | 200 | 400, 401, 403, 404, 409 |
| 23 | POST | `/pickups/:id/reject` | Tolak + alasan | Petugas, Admin | body `reason` | 200 | 400, 401, 403, 404, 409 |
| 24 | POST | `/pickups/:id/cancel` | Batalkan pengajuan | Nasabah pemilik, Admin | path `id` | 200 | 401, 403, 404, 409 |
| 25 | POST | `/pickups/:id/complete` | Timbang → setoran otomatis | Petugas, Admin | body `items[{wasteTypeId,weightKg}],note?` | 200 | 400, 401, 403, 404, 409, 422 |
| 26 | GET | `/households` | Daftar rumah + filter RT | Petugas, Admin | query `q,rt,rw,page,limit` | 200 | 400, 401, 403 |
| 27 | POST | `/households` | Tambah data rumah | Petugas, Admin | body `headName,memberCount,address,rt,rw,kelurahan,note?` | 201 | 400, 401, 403, 409 |
| 28 | GET | `/households/:id` | Detail + 6 catatan terakhir | Petugas, Admin | path `id` | 200 | 401, 403, 404 |
| 29 | PATCH | `/households/:id` | Ubah data rumah | Petugas, Admin | body parsial | 200 | 400, 401, 403, 404 |
| 30 | GET | `/sorting-records/summary` | Rekap residu per RT | Petugas, Admin | query `period?` | 200 | 401, 403 |
| 31 | GET | `/sorting-records` | Daftar catatan pemilahan | Petugas, Admin | query `period?,rt?,page,limit` | 200 | 400, 401, 403 |
| 32 | PUT | `/sorting-records` | Upsert catatan per rumah+periode | Petugas, Admin | body `householdId,period,isSorting,organicKg,inorganicKg,residueKg,note?` | 200 | 400, 401, 403, 404 |
| 33 | GET | `/activities` | Daftar kegiatan | Petugas, Admin | query `category?,month?,userId?,page,limit` | 200 | 400, 401, 403 |
| 34 | POST | `/activities` | Catat kegiatan | Petugas, Admin | body `date,category,title,description,quantity?,unit?,evidenceUrl?` | 201 | 400, 401, 403 |
| 35 | PATCH | `/activities/:id` | Ubah kegiatan (pemilik/admin) | Petugas, Admin | body parsial | 200 | 400, 401, 403, 404 |
| 36 | DELETE | `/activities/:id` | Hapus kegiatan | Admin | path `id` | 204 | 401, 403, 404 |
| 37 | GET | `/reports/summary` | Ringkasan periode | Admin | query `from?,to?` | 200 | 401, 403 |
| 38 | GET | `/reports/waste-types` | Rekap berat & estimasi per jenis | Admin | query `from?,to?` | 200 | 401, 403 |
| 39 | GET | `/reports/areas` | Rekap residu per RT | Admin | query `period?` | 200 | 401, 403 |
| 40 | GET | `/public/stats` | Statistik agregat RW | Publik | — | 200 | 500 |
| 41 | GET | `/users` | Daftar pengguna | Petugas, Admin | query `q,role,status,page,limit` | 200 | 400, 401, 403 |
| 42 | PATCH | `/users/:id/status` | Aktif/nonaktifkan akun | Admin | body `status` | 200 | 400, 401, 403, 404, 422 |
| 43 | GET | `/health` | Status API + DB | Publik | — | 200 | 503 |

Keterangan kode galat: **400** `VALIDATION_ERROR`, **401** `UNAUTHORIZED`,
**403** `FORBIDDEN` (peran/kepemilikan/Origin), **404** `NOT_FOUND` (termasuk
data milik orang lain), **409** `CONFLICT`, **422** `BUSINESS_RULE`,
**429** `TOO_MANY_REQUESTS`, **500** `INTERNAL_ERROR`.

### F.2 Konvensi daftar data

**Pagination — offset (`page` + `limit`).** Semua endpoint daftar memakai
`page` (default 1) dan `limit` (default 20; khusus daftar pemilahan 50; maksimum
100) lalu mengembalikan `meta`:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 }
}
```

Alasan memilih offset: volume data terukur (target 500 rumah dan 50.000 setoran
dalam 5 tahun), UI membutuhkan lompat ke halaman tertentu dan total baris untuk
ditampilkan. Cursor akan lebih baik untuk ledger yang sangat besar, tetapi
menambah kompleksitas tanpa kebutuhan saat ini; bila volume melewati ~1 juta
baris, `GET /me/ledger` dapat dimigrasikan ke cursor tanpa mengubah resource lain.

**Filter yang tersedia**

| Endpoint | Filter |
|---|---|
| `/waste-types` | `q` (kode/nama), `category`, `isActive` |
| `/deposits`, `/me/deposits` | `nasabahId` (petugas/admin), `wasteTypeId`, `status`, `q`, `from`, `to` |
| `/pickups` | `status`, `from`, `to` |
| `/households` | `q` (nama KK), `rt`, `rw` |
| `/sorting-records` | `period`, `rt` |
| `/activities` | `category`, `month`, `userId` |
| `/users` | `q`, `role`, `status` |

**Sorting — whitelist tetap, tanpa parameter dari klien.** Klien tidak mengirim
`sort`/`order`; urutan ditentukan server per resource agar hanya kolom ber-index
yang dipakai dan tidak ada `orderBy` arbitrer:

| Resource | Urutan tetap |
|---|---|
| `waste-types` | `name ASC` |
| `deposits`, `/me/deposits` | `depositedAt DESC` |
| `/me/ledger` | `createdAt DESC` |
| `pickups` | `requestedDate ASC`, `createdAt DESC` |
| `households` | `rt ASC`, `headName ASC` |
| `activities` | `date DESC`, `createdAt DESC` |
| `users` | `name ASC` |

Bila sorting dari klien dibutuhkan nanti, whitelist yang diizinkan adalah
`depositedAt`, `requestedDate`, `date`, `name`, `rt` — masing-masing sudah
memiliki index atau dapat memakai index komposit yang ada.

**Format respons.** Objek: `{ "data": { ... } }`. Daftar:
`{ "data": [...], "meta": { ... } }`. Galat:
`{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }`.
Berat selalu dikirim sebagai number gram + string `weightKg` 2 desimal.

### F.3 Skema Zod (body + query string)

Sumber tunggal: `packages/shared/src/schemas/`; API memvalidasi lewat
`validate({ body, query })` dan web memakai skema yang sama untuk form.

```ts
// body — POST /auth/register (packages/shared/src/schemas/auth.ts)
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
  email: z.string().trim().toLowerCase().email('Email tidak valid'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter')
    .regex(/[A-Za-z]/, 'Kata sandi harus mengandung huruf')
    .regex(/[0-9]/, 'Kata sandi harus mengandung angka'),
  phone: z.string().trim().regex(/^(\+62|62|0)8[0-9]{7,12}$/, 'Nomor telepon tidak valid').optional().or(z.literal('')),
  address: z.string().trim().max(200).optional().or(z.literal('')),
  rt: z.string().trim().max(3).optional().or(z.literal('')),
  rw: z.string().trim().max(3).optional().or(z.literal('')),
});

// query string — GET /deposits (packages/shared/src/schemas/deposit.ts)
export const listDepositsQuery = z.object({
  nasabahId: z.string().cuid().optional(),
  wasteTypeId: z.string().cuid().optional(),
  status: z.enum(['CONFIRMED', 'VOID']).optional(),
  q: z.string().trim().max(100).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine((v) => !v.from || !v.to || v.from <= v.to, {
  message: 'Tanggal awal tidak boleh melewati tanggal akhir',
  path: ['from'],
});
```

### F.4 OpenAPI 3.1

Berkas: `docs/openapi.yaml` (OpenAPI 3.1.0), memuat dua endpoint contoh dengan
skema komponen bersama: `POST /auth/register` dan `POST /deposits`.
Swagger UI disajikan di `GET /api/v1/docs` pada `NODE_ENV` selain `production`
(`api/src/routes/docs.ts`), sehingga berkas ini dapat dibuka langsung di browser.
Berkas tersebut menjadi acuan kontrak untuk endpoint lain di tabel F.1.

Ringkasan dua endpoint:

| Method | Path | Request | Sukses | Galat |
|---|---|---|---|---|
| POST | `/auth/register` | `RegisterRequest` | 201 `{data:{user,balanceGram}}` + Set-Cookie | 400, 409, 429 |
| POST | `/deposits` | `CreateDepositRequest` (cookieAuth) | 201 `{data:{...deposit}}` | 400, 401, 403, 404, 422 |

### F.5 Unggah berkas

Sistem **tidak memiliki fitur unggah berkas**. Bukti kegiatan disimpan sebagai
`evidenceUrl` dan divalidasi `z.string().url().max(500)`; skema URL belum
dibatasi ke http(s), sehingga pembatasan itu perlu ditambahkan bila tautan
dirender langsung sebagai `href`. Tidak ada `multipart/form-data`, folder
unggah, maupun endpoint unduhan. Batas body JSON adalah 100 KB
(`express.json({ limit: '100kb' })`).

Kebijakan bila unggah ditambahkan kelak: ukuran maksimal 2 MB
(`MAX_UPLOAD_MB`), whitelist `image/jpeg`, `image/png`, `application/pdf`,
nama file diacak UUID + ekstensi asli, disimpan di luar web root, dan diakses
lewat endpoint terautentikasi yang memeriksa peran serta kepemilikan — bukan
URL publik permanen.

---
## G. Keamanan

### G.1 Sequence diagram autentikasi

#### Registrasi

```mermaid
sequenceDiagram
  autonumber
  actor U as Pengunjung
  participant W as Browser (web/)
  participant A as API Express
  participant DB as PostgreSQL

  U->>W: isi form daftar, klik "Daftar"
  W->>A: POST /api/v1/auth/register
  A->>A: registerLimiter (3/jam/IP) + validasi Zod
  A->>DB: SELECT users WHERE email = ?
  alt email sudah terdaftar
    A-->>W: 409 { error: { code: "CONFLICT" } }
    W-->>U: "Email sudah terdaftar"
  else email tersedia
    A->>A: bcrypt hash kata sandi (cost 12)
    A->>DB: BEGIN
    A->>DB: INSERT users (role NASABAH, memberCode BS-YYYY-NNNN)
    A->>DB: INSERT member_accounts (balanceGram = 0)
    A->>DB: COMMIT
    A->>A: buat access JWT (15 menit) + refresh JWT (7 hari, jti)
    A->>DB: INSERT refresh_tokens (SHA-256, jti, expiresAt)
    A-->>W: 201 + Set-Cookie access_token & refresh_token
    W-->>U: redirect /dashboard
  end
```

#### Login

```mermaid
sequenceDiagram
  autonumber
  actor U as Pengguna
  participant W as Browser
  participant A as API Express
  participant DB as PostgreSQL

  U->>W: email + kata sandi
  W->>A: POST /api/v1/auth/login
  A->>A: loginLimiter (5/15 menit per IP+email)
  A->>DB: SELECT users WHERE email = ?
  alt email tidak ada / bcrypt tidak cocok
    A-->>W: 401 "Email atau kata sandi salah" (pesan generik)
  else kredensial benar
    alt status INACTIVE
      A-->>W: 403 "Akun Anda tidak aktif"
    else status ACTIVE
      A->>A: buat access JWT (15 menit) + refresh JWT (7 hari, jti)
      A->>DB: INSERT refresh_tokens (SHA-256, jti, expiresAt)
      A-->>W: 200 + Set-Cookie access_token & refresh_token
      W-->>U: redirect /dashboard
    end
  end
```

#### Refresh token (rotasi + deteksi reuse)

```mermaid
sequenceDiagram
  autonumber
  participant W as Browser
  participant A as API Express
  participant DB as PostgreSQL

  W->>A: POST /api/v1/auth/refresh (cookie refresh_token)
  A->>A: verifikasi JWT refresh
  alt tanda tangan/expired tidak valid
    A-->>W: 401 "Sesi Anda sudah berakhir"
  else JWT valid
    A->>DB: SELECT refresh_tokens WHERE tokenHash = SHA-256(token)
    alt tidak ada / revokedAt terisi / expiresAt lewat
      A->>DB: UPDATE refresh_tokens SET revokedAt = now() WHERE userId = ? AND revokedAt IS NULL
      A-->>W: 401 "Sesi tidak valid" (semua sesi dicabut)
    else token aktif
      A->>DB: SELECT users (status)
      alt user tidak ada / INACTIVE
        A->>DB: cabut semua sesi user
        A-->>W: 401 "Akun tidak aktif"
      else aktif
        A->>DB: UPDATE refresh_tokens SET revokedAt = now() (token lama)
        A->>A: buat access + refresh baru (jti baru)
        A->>DB: INSERT refresh_tokens (hash baru)
        A-->>W: 200 + Set-Cookie baru
      end
    end
  end
```

### G.2 Kata sandi

- Algoritma: **bcrypt** (`bcryptjs`), cost factor **12** (`BCRYPT_COST`).
- Hash disimpan di `users.passwordHash`; tidak pernah dipilih oleh DTO publik
  (`publicUserSelect` tidak memuat `passwordHash`).
- Login memakai `comparePassword`; pesan gagal selalu generik agar tidak
  membocorkan apakah email terdaftar.
- Kata sandi minimal 8 karakter, wajib mengandung huruf dan angka (Zod).

### G.3 Desain JWT

| Hal | Access token | Refresh token |
|---|---|---|
| Algoritma | HS256 | HS256 |
| Payload | `sub` (user id), `role`, `iat`, `exp` | `sub`, `jti`, `iat`, `exp` |
| Masa berlaku | 15 menit (`ACCESS_TOKEN_TTL`) | 7 hari (`REFRESH_TOKEN_TTL`) |
| Penyimpanan | cookie httpOnly | cookie httpOnly; hash SHA-256 + `jti` di `refresh_tokens` |
| Rotasi | diterbitkan ulang saat refresh | token lama dicabut setiap refresh |
| Deteksi reuse | — | token yang sudah dicabut dipakai → seluruh sesi user dicabut |

Secret access dan refresh berbeda (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`)
dan wajib diisi lewat environment; aplikasi gagal start bila kosong.

### G.4 Cookie

| Cookie | Path | httpOnly | SameSite | Secure | Max-Age |
|---|---|---|---|---|---|
| `access_token` | `/` | ya | `Lax` | hanya produksi | 15 menit |
| `refresh_token` | `/api/v1/auth` | ya | `Lax` | hanya produksi | 7 hari |

Web memakai rewrite `/api/v1/*` ke API sehingga cookie tetap same-origin.
Logout mencabut refresh token di database lalu menghapus kedua cookie.

### G.5 Otorisasi berlapis

1. **Peran** — `auth` memverifikasi JWT, `authorize('PETUGAS','ADMIN')` membatasi
   endpoint; peran `NASABAH` tidak dapat membuka resource petugas.
2. **Kepemilikan** — diperiksa di service: nasabah hanya membaca `deposit`,
   `pickup`, dan `ledger` miliknya; data orang lain menghasilkan **404** agar
   keberadaan data tidak bocor. Petugas hanya boleh void setoran yang ia catat
   (≤ 24 jam) dan mengubah kegiatannya sendiri.
3. **Aksi khusus** — `/me/*` selalu memakai `req.user.id`, tidak menerima
   `nasabahId` dari query; admin tidak dapat menonaktifkan akunnya sendiri.

### G.6 Helmet, CORS, dan rate limiting

- `helmet()` memasang header keamanan dasar.
- `cors({ origin: CORS_ORIGIN.split(','), credentials: true })` — whitelist
  eksplisit, bukan `*`.
- `checkOrigin` mewajibkan header `Origin` yang diizinkan untuk semua non-GET
  (bypass hanya `BYPASS_ORIGIN_CHECK=true` di development).
- Rate limit: login **5 / 15 menit / IP+email**, register **3 / jam / IP**,
  global **300 / menit / IP**.
- Body JSON dibatasi **100 KB**; `pino-http` meredaksi `authorization`, `cookie`,
  `set-cookie`, dan `password`; stack trace tidak dikirim pada produksi.

### G.7 Pemetaan risiko ke OWASP Top 10:2021

| No | Risiko | Kategori OWASP | Mitigasi (bukti) |
|---|---|---|---|
| 1 | Nasabah membaca/mengubah setoran atau penjemputan milik warga lain | **A01 Broken Access Control** | Scope `req.user.id` di service; data orang lain → 404; `authorize` per peran (`deposit.service.ts`, `pickup.service.ts`, `authorize.ts`). |
| 2 | Kata sandi atau refresh token bocor dari database/log | **A02 Cryptographic Failures** | bcrypt cost 12; refresh disimpan sebagai SHA-256 + `jti`; token httpOnly + Secure di produksi; redaksi log (`password.ts`, `auth.service.ts`, `auth.controller.ts`). |
| 3 | Injeksi SQL lewat filter/pencarian | **A03 Injection** | Semua query lewat Prisma (parameterized); input divalidasi Zod (enum, cuid, tanggal); urutan `orderBy` ditetapkan server, bukan dari klien. |
| 4 | Kredit ganda atau saldo negatif akibat penyelesaian/void berulang | **A04 Insecure Design** | Transaksi + `SELECT … FOR UPDATE`; `pickups.depositId` unik; `balance_ledger(refType,refId)` unik; CHECK `balanceGram >= 0`; transisi status salah → 409. |
| 5 | Konfigurasi longgar (CORS `*`, body besar, stack trace bocor) | **A05 Security Misconfiguration** | CORS whitelist; `helmet`; body 100 KB; error handler tanpa stack trace di produksi; `checkOrigin` untuk non-GET. |
| 6 | Brute force login atau pencurian sesi | **A07 Identification and Authentication Failures** | Rate limit login/register; pesan login generik; refresh rotation + reuse detection mencabut semua sesi; akun INACTIVE ditolak; cookie httpOnly. |
| 7 | Riwayat mutasi dihapus/diubah atau harga berubah surut | **A08 Software and Data Integrity Failures** | Ledger append-only; unik `(refType, refId)`; CHECK delta > 0; snapshot `unitPricePerKg` di `deposit_items`; harga baru tidak mengubah setoran lama. |
| 8 | Insiden tidak terdeteksi karena log tidak memadai | **A09 Security Logging and Monitoring Failures** | `pino-http` mencatat request dengan redaksi data sensitif; `GET /health` memeriksa DB; rate limit 429 terlihat di log. **Batasan:** belum ada alerting/monitoring terpusat. |
| 9 | Server mengambil URL bukti kegiatan yang berbahaya (SSRF) | **A10 Server-Side Request Forgery** | `evidenceUrl` hanya disimpan dan dirender sebagai tautan; server tidak melakukan fetch ke URL tersebut, sehingga SSRF belum terbuka. **Batasan:** `z.string().url()` belum membatasi skema ke http(s); tambahkan pengecekan sebelum tautan dirender sebagai `href`. |

---

## H. Ketertelusuran dan Rencana Uji

### H.1 Matriks Ketertelusuran FR → Layar → Endpoint → Tabel

Semua FR pada `SRS.md` Bab 3 tercantum di bawah ini. Kolom *Layar* menunjuk
halaman/komponen di `web/src/`; kolom *Tabel* menunjuk tabel PostgreSQL yang
menjadi sumber data atau tujuan mutasi.

| FR | Layar / komponen web | Endpoint utama | Tabel |
|---|---|---|---|
| FR-01 | `/register` | `POST /auth/register` | `users`, `member_accounts` |
| FR-02 | `/register` | `POST /auth/register` | `users` (`member_code`), `member_accounts` |
| FR-03 | `/register`, `/login` | `POST /auth/register`, `POST /auth/login` | `users` (`password_hash`) |
| FR-04 | `/login` | `POST /auth/login` | `users`, `refresh_tokens` |
| FR-05 | `/login` | `POST /auth/login` | `users` (`status`) |
| FR-06 | sesi semua halaman (`lib/api.ts`, `middleware.ts`) | `POST /auth/refresh` | `refresh_tokens` |
| FR-07 | sesi semua halaman | `POST /auth/refresh` | `refresh_tokens` |
| FR-08 | `LogoutButton` (header) | `POST /auth/logout` | `refresh_tokens` |
| FR-09 | `/dashboard`, `/saldo` | `GET /auth/me`, `GET /me/balance` | `users`, `member_accounts`, `waste_prices` |
| FR-10 | `/pengguna` | `PATCH /users/:id/status` | `users` |
| FR-11 | `/jenis-sampah` | `GET /waste-types` | `waste_types`, `waste_prices` |
| FR-12 | `/jenis-sampah` (form admin) | `POST /waste-types` | `waste_types` |
| FR-13 | `/jenis-sampah` (ubah/nonaktifkan) | `PATCH /waste-types/:id` | `waste_types` |
| FR-14 | `/jenis-sampah` (panel harga) | `POST /waste-types/:id/prices` | `waste_prices` |
| FR-15 | `/jenis-sampah/[id]` | `GET /waste-types/:id`, `GET /waste-types/:id/prices` | `waste_types`, `waste_prices` |
| FR-16 | `/setoran/baru` | `POST /deposits` | `deposits`, `deposit_items`, `member_accounts`, `balance_ledger` |
| FR-17 | `/setoran/baru` (`WeightInput`, Zod) | `POST /deposits` | `deposit_items` |
| FR-18 | `/setoran/baru` | `POST /deposits` | `waste_prices`, `deposit_items` |
| FR-19 | `/setoran/baru`, `/setoran/[id]` | `POST /deposits`, `GET /deposits/:id` | `deposits`, `deposit_items` |
| FR-20 | `/setoran/[id]`, `/saldo` | `POST /deposits` | `member_accounts`, `balance_ledger` |
| FR-21 | `/setoran/[id]` (`DepositVoidButton`) | `POST /deposits/:id/void` | `deposits`, `balance_ledger`, `member_accounts` |
| FR-22 | `/setoran/[id]` | `POST /deposits/:id/void` | `deposits`, `balance_ledger`, `member_accounts` |
| FR-23 | `/setoran`, `/setoran/[id]` | `GET /deposits`, `GET /deposits/:id` | `deposits`, `deposit_items` |
| FR-24 | `/saldo` | `GET /me/balance`, `GET /me/ledger` | `member_accounts`, `balance_ledger` |
| FR-25 | `/penjemputan/baru` | `POST /pickups` | `pickups` |
| FR-26 | `/penjemputan/baru`, `/penjemputan` | `POST /pickups` | `pickups` |
| FR-27 | `/penjemputan/[id]` (`PickupActions`) | `POST /pickups/:id/approve`, `POST /pickups/:id/reject` | `pickups` |
| FR-28 | `/penjemputan/[id]` | `POST /pickups/:id/cancel` | `pickups` |
| FR-29 | `/penjemputan/[id]` | `POST /pickups/:id/complete` | `pickups`, `deposits`, `deposit_items`, `member_accounts`, `balance_ledger` |
| FR-30 | `/penjemputan/[id]` | `POST /pickups/:id/complete` | `pickups` (`deposit_id` unik) |
| FR-31 | `/penjemputan/[id]` | `POST /pickups/:id/approve` | `pickups`, `member_accounts` |
| FR-32 | `/rumah` (`HouseholdForm`), `/rumah/[id]` | `POST /households`, `PATCH /households/:id` | `households` |
| FR-33 | `/rumah` | `POST /households` | `households` |
| FR-34 | `/pemilahan` (`SortingForm`) | `PUT /sorting-records` | `sorting_records`, `households` |
| FR-35 | `/pemilahan` | `PUT /sorting-records` | `sorting_records` |
| FR-36 | `/pemilahan`, `/rumah/[id]` | `GET /sorting-records`, `GET /households/:id` | `sorting_records` |
| FR-37 | `/pemilahan` (rekap RT), `/laporan` | `GET /sorting-records`, `GET /reports/areas` | `sorting_records`, `households` |
| FR-38 | `/kegiatan` (`ActivityManager`) | `POST /activities`, `PATCH /activities/:id` | `activities` |
| FR-39 | `/kegiatan` | `PATCH /activities/:id`, `DELETE /activities/:id` | `activities`, `users` |
| FR-40 | `/laporan` | `GET /reports/summary` | `deposits`, `deposit_items`, `member_accounts`, `households`, `sorting_records` |
| FR-41 | `/laporan` | `GET /reports/waste-types` | `deposits`, `deposit_items`, `waste_types` |
| FR-42 | `/laporan` | `GET /reports/areas` | `sorting_records`, `households` |
| FR-43 | `/laporan` | `GET /reports/summary`, `/reports/waste-types`, `/reports/areas` | `deposits` (`status`) |
| FR-44 | `/publik` | `GET /public/stats` | `deposits`, `sorting_records`, `households` |
| FR-45 | `/publik` | `GET /public/stats` | *(mapper tanpa kolom identitas)* |

### H.2 Kasus Uji API

Seluruh kasus di bawah dijalankan dengan Vitest + Supertest pada database uji
terpisah (`DATABASE_URL_TEST`), skema dimigrasi ulang dan tabel dibersihkan per
suite. Hasil aktual dicatat pada 27 November 2026.

| No | Kasus | Endpoint | Hasil yang diharapkan | Bukti | Status |
|---|---|---|---|---|---|
| 1 | Registrasi normal | `POST /auth/register` | 201, `memberCode` `BS-YYYY-NNNN`, saldo 0, cookie terpasang | `auth-and-modules.test.ts` (TC-01) | Lulus |
| 2 | Registrasi password lemah / email duplikat | `POST /auth/register` | 400 `VALIDATION_ERROR`; 409 `CONFLICT` | `auth-and-modules.test.ts` (TC-02) | Lulus |
| 3 | Login gagal berulang | `POST /auth/login` | 429 `TOO_MANY_REQUESTS` setelah 5 percobaan | `auth-and-modules.test.ts` (TC-03) | Lulus |
| 4 | Reuse refresh token | `POST /auth/refresh` | 401 dan seluruh sesi pengguna dicabut | `auth-and-modules.test.ts` (TC-11) | Lulus |
| 5 | Tanpa token / peran salah | semua endpoint terproteksi | 401 `UNAUTHORIZED`; 403 `FORBIDDEN` | `deposits.test.ts`, `auth-and-modules.test.ts` (TC-14) | Lulus |
| 6 | Setoran 2 item | `POST /deposits` | 201, saldo +3.700 g, satu ledger `CREDIT`, estimasi Rp14.250 | `deposits.test.ts` | Lulus |
| 7 | Setoran tanpa harga acuan | `POST /deposits` | 422 `BUSINESS_RULE`, tidak ada data tersimpan | `deposits.test.ts` | Lulus |
| 8 | Setoran duplikat jenis | `POST /deposits` | 400 `VALIDATION_ERROR` | `deposits.test.ts` | Lulus |
| 9 | Void setoran oleh admin | `POST /deposits/:id/void` | 200, saldo turun, satu ledger `DEBIT` | `deposits.test.ts` | Lulus |
| 10 | Void kedua / void > 24 jam / void petugas lain | `POST /deposits/:id/void` | 409; 403; 403 tanpa perubahan saldo | `deposits.test.ts`, `auth-and-modules.test.ts` (TC-07) | Lulus |
| 11 | Void melebihi saldo | `POST /deposits/:id/void` | 422, saldo tidak berubah | `deposits.test.ts` | Lulus |
| 12 | Nasabah membaca data orang lain | `GET /deposits/:id`, `/pickups/:id` | 404 `NOT_FOUND` | `deposits.test.ts`, `pickups.test.ts` | Lulus |
| 13 | Pengajuan penjemputan keempat | `POST /pickups` | 409 karena batas 3 aktif | `pickups.test.ts` | Lulus |
| 14 | Alur ajukan → setujui → selesaikan | `POST /pickups/:id/approve`, `/complete` | status COMPLETED, satu setoran, saldo bertambah, satu ledger | `pickups.test.ts` | Lulus |
| 15 | Penyelesaian ganda | `POST /pickups/:id/complete` | 409, saldo hanya bertambah sekali | `pickups.test.ts` (TC-10) | Lulus |
| 16 | Upsert pemilahan periode sama | `PUT /sorting-records` | satu baris diperbarui; total 0 → `residueRatio` null | `auth-and-modules.test.ts` (TC-12) | Lulus |
| 17 | Laporan dan halaman publik | `GET /reports/summary`, `GET /public/stats` | setoran VOID tidak dihitung; respons publik tanpa identitas warga | `auth-and-modules.test.ts` (TC-13, TC-15) | Lulus |
| 18 | Kepemilikan kegiatan & self-deactivate | `PATCH /activities/:id`, `PATCH /users/:id/status` | petugas lain 403; admin tidak dapat menonaktifkan diri sendiri | `auth-and-modules.test.ts` (T-031) | Lulus |
| 19 | Validasi util | — | 2,5 kg = 2.500 g; 2.500 g × Rp4.500 = Rp11.250; limit 500 dijepit 100 | `unit/utils.test.ts` | Lulus |

Perintah verifikasi:

```bash
pnpm db:start
pnpm --filter @rekampilah/api test   # 5 suite, 45 test lulus
pnpm --filter @rekampilah/web typecheck
pnpm --filter @rekampilah/web build
```

**Uji alur UI (27 November 2026).** Alur inti dijalankan di Chrome headless
lewat DevTools Protocol pada server pengembangan: petugas mencatat setoran
3,70 kg (DEP-20261127-0006), nasabah melihat saldo 33,3 kg lalu mengajukan
PU-20261127-0004, petugas menyetujui dan menimbang 2,00 kg (DEP-20261127-0007),
dan saldo nasabah menjadi 35,3 kg. Hasil lengkap ada di `TODO.md` T-055.

**Batasan pengujian.** Cakupan otomatis hanya pada API dan util; interaksi UI
belum memiliki test end-to-end yang tersimpan di repositori, sehingga uji UI
di atas bersifat manual dan tidak otomatis pada CI.
