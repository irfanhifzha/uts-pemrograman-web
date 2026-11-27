# PLAN — Bank Sampah Digital & Manajemen Sampah RW

**Nama kerja:** Rekam Pilah
**Model saldo:** berbasis **berat (gram)** — rupiah hanya estimasi nilai, bukan saldo yang bisa ditarik
**Konteks:** KKN Tematik "Sampah Tuntas" / GRADASI Bandung Raya
**Stack:** Next.js (web) + Express (api) + PostgreSQL + Prisma + Zod, monorepo pnpm

> Dokumen ini adalah sumber kebenaran teknis. `TODO.md` memecah pekerjaan, `GUIDE.md` menjelaskan alur pengguna.

---

## 1. Ringkasan Produk

Aplikasi web dua sisi dalam satu sistem:

**Sisi A — Bank Sampah (nasabah).** Warga menyetorkan sampah yang sudah dipilah, petugas menimbang dan mencatat, berat masuk ke saldo warga dalam **kilogram** (disimpan sebagai gram). Warga bisa melihat saldo, riwayat setoran, dan **mengajukan penjemputan** sampah ke rumah. Nilai rupiah ditampilkan sebagai **estimasi** berdasarkan harga acuan, bukan saldo yang dapat ditarik.

**Sisi B — Manajemen Sampah (pengurus/RW).** Pendataan rumah tangga, pencatatan volume pemilahan per bulan (organik/anorganik/residu), dasbor penurunan residu per RT, log kegiatan berbukti untuk pelaporan KKN, dan laporan bulanan.

**Mengapa berbasis berat, bukan uang**

- Belum ada kas yang stabil; menjanjikan saldo rupiah menciptakan kewajiban finansial yang belum tentu bisa dipenuhi.
- Warga tetap mendapat "tabungan" yang konkret: 12,4 kg sampah bukan angka abstrak.
- Data berat langsung menjadi metrik program: kg residu turun, kg terkelola naik.
- Jalur menuju rupiah tetap terbuka: harga acuan sudah disimpan per transaksi, sehingga konversi ke saldo rupiah dapat ditambahkan tanpa migrasi data berat.

**Di luar ruang lingkup**

- Penarikan uang, pembayaran, payment gateway.
- Aplikasi native Android/iOS.
- Notifikasi WhatsApp/email otomatis (cukup tombol bagikan manual).
- Multi-tenant (satu RW per instalasi).
- Gamifikasi poin/leaderboard.
- Integrasi timbangan digital.
- Penjadwalan pengangkutan armada dinas.

---

## 2. Cakupan Sistem & Pemetaan Pertemuan 1–6

| Pertemuan | Topik | Wujud dalam sistem |
|---|---|---|
| 1 | Arsitektur full-stack, HTTP/REST | Monorepo `web/` + `api/`, REST `/api/v1`, Next.js proxy |
| 2 | Layered architecture Express | `routes → controller → service → repository (Prisma)` |
| 3 | PostgreSQL + Prisma | 12 tabel, migrasi, seed, relasi 1:N & M:N |
| 4 | CRUD + validasi | CRUD 6 resource, Zod body/query, pesan error Indonesia |
| 5 | Pagination + OpenAPI | `page`/`limit` + `meta`, `docs/openapi.yaml` |
| 6 | Auth + keamanan API | bcrypt, JWT access/refresh, cookie httpOnly, RBAC, rate limit |

Tambahan konteks: modul pemilahan & log kegiatan memenuhi kebutuhan pelaporan KKN tanpa mengorbankan inti bank sampah.

---

## 3. Aktor, Peran, dan Aturan Kepemilikan Data

| Peran | Deskripsi | Kemampuan utama |
|---|---|---|
| **NASABAH** | Warga anggota bank sampah | Lihat saldo & riwayat sendiri, ajukan/batalkan penjemputan, lihat estimasi nilai, ubah profil |
| **PETUGAS** | Petugas loket/penimbangan | Catat setoran, selesaikan penjemputan, input data rumah & pemilahan, catat kegiatan, void setoran sendiri ≤ 24 jam |
| **ADMIN** | Pengurus bank sampah/RW | Semua akses petugas + kelola pengguna, jenis sampah & harga acuan, void kapan pun, laporan, publikasi halaman publik |

### 3.1 Matriks akses

| Resource | NASABAH | PETUGAS | ADMIN |
|---|---|---|---|
| `auth` (`register`, `login`, `refresh`) | publik | publik | publik |
| `auth` (`logout`, `me`) | milik sendiri | milik sendiri | milik sendiri |
| `/me` (`balance`, `ledger`, `deposits`) | baca miliknya | baca miliknya | baca miliknya |
| `users` (`GET /users`) | — | baca | baca |
| `users` (`PATCH /users/:id/status`) | — | — | penuh |
| `waste-types`, `waste-prices` | baca | baca | penuh |
| `deposits` | baca miliknya | baca semua, buat, void sendiri ≤24 jam | penuh |
| `pickups` | buat, baca miliknya, batalkan (PENDING/APPROVED) | baca semua, setujui, selesaikan | penuh |
| `households` | — | baca, buat, ubah | penuh |
| `sorting-records` | — | baca, buat/ubah | penuh |
| `activities` | — | baca, buat miliknya, ubah miliknya | penuh |
| `reports` (`summary`, `waste-types`, `areas`) | — | — | penuh |
| `public/stats`, `health` | publik | publik | publik |

### 3.2 Aturan kepemilikan (ditegakkan di service layer)

1. Nasabah hanya membaca `deposit`, `ledger`, dan `pickup` dengan `nasabahId = req.user.id`.
2. Akses data milik orang lain → **404**, bukan 403, agar keberadaan data tidak bocor.
3. Petugas hanya boleh void setoran yang ia catat sendiri dan dalam 24 jam.
4. Petugas hanya boleh mengubah kegiatan yang ia buat.
5. Nasabah hanya boleh membatalkan penjemputan miliknya yang berstatus `PENDING`/`APPROVED`.
6. Endpoint `/me/*` selalu memakai `req.user.id`, tidak pernah menerima `nasabahId` dari query.

---

## 4. Domain & Aturan Bisnis

### 4.1 Entitas inti

| Entitas | Peran |
|---|---|
| `users` | akun semua peran + data nasabah (alamat, RT/RW, nomor anggota) |
| `member_accounts` | saldo berat berjalan per nasabah (1:1 dengan user) |
| `waste_types` | jenis sampah yang diterima (PET, kardus, kaleng, dll.) |
| `waste_prices` | riwayat harga acuan per kg (untuk estimasi) |
| `deposits` | satu transaksi setoran (loket atau hasil penjemputan) |
| `deposit_items` | rincian berat per jenis dalam satu setoran (M:N) |
| `balance_ledger` | catatan mutasi berat, termasuk `weight_after_gram` |
| `pickups` | pengajuan penjemputan sampah oleh nasabah |
| `households` | data rumah tangga (KK) untuk pendataan |
| `sorting_records` | volume pemilahan per rumah per bulan |
| `activities` | log kegiatan KKN berbukti |
| `refresh_tokens` | sesi refresh yang di-hash |

### 4.2 Satuan & konversi

- **Berat disimpan sebagai gram (integer, `BigInt`).** Input pengguna dalam kg (boleh desimal 2 angka), dikonversi `gram = round(kg × 1000)`.
- **Nilai estimasi** disimpan sebagai rupiah integer (`BigInt`): `estimasi = round(gram × hargaPerKg / 1000)`.
- Nilai estimasi **tidak** menambah saldo dan **tidak** dapat ditarik.

### 4.3 Aturan setoran

1. Setoran dibuat oleh **PETUGAS/ADMIN** (loket) atau otomatis saat penjemputan diselesaikan.
2. Satu setoran berisi 1–20 item; jenis sampah tidak boleh duplikat.
3. Berat per item: **100 gram – 500.000 gram** (0,1–500 kg).
4. Harga acuan diambil dari `waste_prices` terbaru dengan `effective_from <= tanggal setoran`; jika tidak ada → 422.
5. `unit_price_per_kg` dan `estimated_subtotal` **disalin (snapshot)** ke `deposit_items`.
6. Setoran `CONFIRMED` menambah `member_accounts.balance_gram` dan menulis satu baris ledger `CREDIT`.
7. Setoran `VOID` mengurangi saldo dan menulis satu baris ledger `DEBIT` bertipe `DEPOSIT_VOID`.
8. Void ditolak (422) bila saldo menjadi negatif.
9. Kode setoran: `DEP-YYYYMMDD-XXXX` unik per hari.

### 4.4 Aturan penjemputan (pengganti penarikan uang)

1. Nasabah mengajukan: tanggal yang diinginkan, jendela waktu (pagi/siang/sore), alamat, catatan, estimasi berat (opsional).
2. Status: `PENDING → APPROVED → COMPLETED`, atau `PENDING → REJECTED`, atau `PENDING/APPROVED → CANCELED`.
3. **Tidak ada penahanan saldo** karena tidak ada nilai uang yang dipindahkan.
4. `COMPLETED` hanya oleh petugas, dan **wajib** menghasilkan satu setoran (`deposit`) yang menambah saldo berat.
5. Satu penjemputan hanya dapat diselesaikan sekali (`pickups.deposit_id` unik) → mencegah kredit ganda.
6. Nasabah tidak boleh punya lebih dari 3 penjemputan aktif (`PENDING`/`APPROVED`) sekaligus.
7. Kode penjemputan: `PU-YYYYMMDD-XXXX`.

### 4.5 Aturan data rumah & pemilahan

1. `households` mencatat kepala keluarga, jumlah anggota, alamat, RT, RW, kelurahan.
2. Kombinasi `(head_name, rt, rw)` unik untuk mencegah duplikat.
3. `sorting_records` unik per `(household_id, period)`; `period` berformat `YYYY-MM`.
4. Kolom: `is_sorting`, `organic_gram`, `inorganic_gram`, `residue_gram`.
5. `residueRatio = residue / (organic + inorganic + residue)`; bila total 0 → `null`, bukan 0%.
6. Data agregat RT dihitung dari rumah yang punya catatan pada periode tersebut; rumah tanpa catatan **tidak dihitung** sebagai 0.

### 4.6 Aturan kegiatan

1. Kegiatan mencatat: tanggal, kategori (`SOSIALISASI`, `PENDAMPINGAN`, `PENDATAAN`, `KOORDINASI`, `PELATIHAN`, `LAINNYA`), judul, deskripsi, volume, satuan, tautan bukti.
2. `evidence_url` opsional tetapi sangat dianjurkan; divalidasi sebagai URL http(s).
3. Petugas hanya mengubah kegiatannya sendiri; admin bebas.

### 4.7 State machine

```mermaid
stateDiagram-v2
  [*] --> CONFIRMED: petugas menyimpan setoran
  CONFIRMED --> VOID: void (admin / petugas ≤24 jam)
  VOID --> [*]
```

```mermaid
stateDiagram-v2
  [*] --> PENDING: nasabah mengajukan
  PENDING --> APPROVED: petugas/admin menyetujui + jadwal
  PENDING --> REJECTED: ditolak + alasan
  PENDING --> CANCELED: dibatalkan nasabah
  APPROVED --> COMPLETED: petugas menimbang → setoran dibuat
  APPROVED --> CANCELED: dibatalkan nasabah
  COMPLETED --> [*]
  REJECTED --> [*]
  CANCELED --> [*]
```

### 4.8 Perhitungan contoh

| Jenis | Berat | Harga acuan | Estimasi |
|---|---|---|---|
| Botol PET | 2,5 kg (2.500 g) | Rp4.500/kg | Rp11.250 |
| Kardus | 1,2 kg (1.200 g) | Rp2.500/kg | Rp3.000 |
| **Total** | **3.700 g** | | **Rp14.250** |

Saldo bertambah **3.700 gram**, bukan Rp14.250.

---

## 5. Arsitektur Sistem

### 5.1 Komponen

```mermaid
flowchart LR
  U[Browser] -->|HTTPS| N[Next.js web :3000]
  N -->|rewrite /api/v1| A[Express api :4000]
  A --> P[(PostgreSQL)]
  A --> F[Penyimpanan berkas: /uploads atau S3]
  A --> L[Log pino]
```

### 5.2 Monorepo

```
.
├── api/
│   ├── prisma/{schema.prisma,migrations,seed.ts}
│   ├── src/
│   │   ├── config/{env.ts,prisma.ts}
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── schemas/        # re-export dari packages/shared
│   │   ├── middlewares/{auth,authorize,validate,errorHandler,rateLimit,checkOrigin}
│   │   ├── utils/{ApiError,money,weight,pagination,documentCode,jwt,password}
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/{unit,integration,helpers}
├── web/
│   └── src/
│       ├── app/{login,register,(app)/...,publik}
│       ├── components/{ui,forms,charts}
│       ├── lib/{api,auth,format}
│       └── middleware.ts
├── packages/shared/src/{constants.ts,schemas/,types.ts}
├── docs/openapi.yaml
└── docker-compose.yml
```

### 5.3 Layering

```
route → middleware(auth, authorize, validate) → controller → service → prisma
```

- **Controller:** hanya membaca `req`, memanggil service, mengembalikan `{ data }`. Tanpa logika bisnis.
- **Service:** aturan bisnis, transaksi, otorisasi kepemilikan.
- **Mapper:** mengubah `BigInt` → `number` pada DTO. Semua respons berat dikirim sebagai **number gram** + field bantu `weightKg` (string 2 desimal) untuk tampilan.

### 5.4 Pemetaan galat

| Sumber | Status | Kode |
|---|---|---|
| Zod | 400 | `VALIDATION_ERROR` + `details[]` |
| `ApiError` | sesuai | sesuai |
| Prisma `P2002` | 409 | `CONFLICT` |
| Prisma `P2025` | 404 | `NOT_FOUND` |
| Body > 100kb | 413 | `PAYLOAD_TOO_LARGE` |
| Rate limit | 429 | `TOO_MANY_REQUESTS` |
| Lainnya | 500 | `INTERNAL_ERROR` (tanpa stack trace) |

### 5.5 Rendering

| Halaman | Strategi | Alasan |
|---|---|---|
| `/login`, `/register` | CSR form + server action ringan | interaktif |
| Dashboard, daftar, detail | Server Component + fetch ber-cookie | data cepat berubah |
| Form input setoran/pemilahan | Client Component | banyak state |
| `/publik` | ISR 60 detik | murah, cukup segar |

Next.js me-rewrite `/api/v1/*` ke `API_INTERNAL_URL`, sehingga cookie same-origin.

### 5.6 Dependency

| api | web |
|---|---|
| express, @prisma/client, prisma, zod, jsonwebtoken, bcrypt, helmet, cors, express-rate-limit, pino, pino-http, dotenv, multer | next, react, react-hook-form, @hookform/resolvers, zod, @tanstack/react-query, recharts, tailwindcss, clsx, tailwind-merge |
| dev: typescript, tsx, vitest, supertest, @types/* | dev: typescript, eslint, prettier |

---

## 6. Rancangan Basis Data

### 6.1 ERD

```mermaid
erDiagram
  USERS ||--o| MEMBER_ACCOUNTS : memiliki
  USERS ||--o{ DEPOSITS : "nasabah"
  USERS ||--o{ DEPOSITS : "petugas"
  USERS ||--o{ PICKUPS : "nasabah"
  USERS ||--o{ PICKUPS : "petugas"
  USERS ||--o{ REFRESH_TOKENS : memiliki
  USERS ||--o{ ACTIVITIES : mencatat
  DEPOSITS ||--o{ DEPOSIT_ITEMS : berisi
  WASTE_TYPES ||--o{ DEPOSIT_ITEMS : "dirinci"
  WASTE_TYPES ||--o{ WASTE_PRICES : "punya harga"
  MEMBER_ACCOUNTS ||--o{ BALANCE_LEDGER : "mencatat"
  PICKUPS ||--o| DEPOSITS : "menghasilkan"
  HOUSEHOLDS ||--o{ SORTING_RECORDS : "dicatat"
```

### 6.2 Kamus data (ringkas)

**users** — `id`, `name`, `email` (unik), `password_hash`, `phone?`, `role`, `status`, `member_code?` (unik, `BS-2026-0001`), `address?`, `rt?`, `rw?`, `created_at`, `updated_at`.

**member_accounts** — `id`, `user_id` (unik), `balance_gram` (BigInt, default 0, CHECK ≥ 0), `updated_at`.

**waste_types** — `id`, `code` (unik), `name` (unik), `category`, `description?`, `is_active`, `created_at`.

**waste_prices** — `id`, `waste_type_id`, `price_per_kg` (BigInt), `effective_from` (date), `created_at`; unik `(waste_type_id, effective_from)`.

**deposits** — `id`, `code` (unik), `nasabah_id`, `officer_id`, `pickup_id?` (unik), `deposited_at`, `total_weight_gram` (BigInt), `estimated_value` (BigInt), `status`, `void_reason?`, `voided_by_id?`, `voided_at?`, `created_at`.

**deposit_items** — `id`, `deposit_id`, `waste_type_id`, `weight_gram` (BigInt), `unit_price_per_kg` (BigInt), `estimated_subtotal` (BigInt); unik `(deposit_id, waste_type_id)`.

**balance_ledger** — `id`, `account_id`, `direction` (`CREDIT`/`DEBIT`), `weight_delta_gram` (BigInt > 0), `weight_after_gram` (BigInt), `ref_type` (`DEPOSIT`/`DEPOSIT_VOID`), `ref_id`, `note?`, `created_at`; unik `(ref_type, ref_id)`.

**pickups** — `id`, `code` (unik), `nasabah_id`, `requested_date` (date), `time_window`, `address`, `note?`, `estimated_weight_gram?`, `status`, `officer_id?`, `scheduled_at?`, `rejection_reason?`, `deposit_id?` (unik), `created_at`, `updated_at`.

**households** — `id`, `head_name`, `member_count`, `address`, `rt`, `rw`, `kelurahan`, `note?`, `created_at`; unik `(head_name, rt, rw)`.

**sorting_records** — `id`, `household_id`, `period` (`YYYY-MM`), `is_sorting`, `organic_gram` (BigInt), `inorganic_gram` (BigInt), `residue_gram` (BigInt), `recorded_by_id`, `note?`, `created_at`, `updated_at`; unik `(household_id, period)`.

**activities** — `id`, `user_id`, `date` (date), `category`, `title`, `description`, `quantity?`, `unit?`, `evidence_url?`, `created_at`, `updated_at`.

**refresh_tokens** — `id`, `user_id`, `token_hash` (unik), `jti` (unik), `expires_at`, `revoked_at?`, `created_at`.

### 6.3 Indeks

| Tabel | Indeks |
|---|---|
| users | `(role, status)`, unik `email`, unik `member_code` |
| deposits | `(nasabah_id, deposited_at desc)`, `(officer_id)`, `(status)`, `(deposited_at)` |
| deposit_items | `(waste_type_id)` |
| balance_ledger | `(account_id, created_at desc)` |
| pickups | `(nasabah_id, status)`, `(status, requested_date)` |
| households | `(rt, rw)` |
| sorting_records | `(period)`, `(household_id)` |
| activities | `(user_id, date desc)`, `(category, date)` |

### 6.4 Operasi transaksional

| Operasi | Isi transaksi |
|---|---|
| Buat setoran | lock saldo → insert deposit + items → update saldo + berat → insert ledger |
| Void setoran | lock saldo → cek cukup → insert ledger DEBIT → update saldo → update status |
| Selesaikan penjemputan | lock pickup + saldo → buat deposit + items → kredit saldo → ledger → status pickup COMPLETED + `deposit_id` |
| Setujui/tolak penjemputan | update status + jadwal/alasan (tanpa saldo) |
| Upsert catatan pemilahan | `upsert` pada `(household_id, period)` |

### 6.5 `schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  ADMIN
  PETUGAS
  NASABAH
}

enum UserStatus {
  ACTIVE
  INACTIVE
}

enum DepositStatus {
  CONFIRMED
  VOID
}

enum PickupStatus {
  PENDING
  APPROVED
  COMPLETED
  REJECTED
  CANCELED
}

enum LedgerDirection {
  CREDIT
  DEBIT
}

enum LedgerRefType {
  DEPOSIT
  DEPOSIT_VOID
}

enum WasteCategory {
  PLASTIK
  KERTAS
  LOGAM
  KACA
  ORGANIK
  LAINNYA
}

enum ActivityCategory {
  SOSIALISASI
  PENDAMPINGAN
  PENDATAAN
  KOORDINASI
  PELATIHAN
  LAINNYA
}

model User {
  id           String   @id @default(cuid())
  name         String
  email        String   @unique
  passwordHash String
  phone        String?
  role         Role     @default(NASABAH)
  status       UserStatus @default(ACTIVE)
  memberCode   String?  @unique
  address      String?
  rt           String?
  rw           String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  account           MemberAccount?
  deposits          Deposit[]  @relation("DepositNasabah")
  depositsAsOfficer Deposit[]  @relation("DepositOfficer")
  voids             Deposit[]  @relation("DepositVoider")
  pickups           Pickup[]   @relation("PickupNasabah")
  pickupsAsOfficer  Pickup[]   @relation("PickupOfficer")
  refreshTokens     RefreshToken[]
  activities        Activity[]
  sortingRecords    SortingRecord[]

  @@index([role, status])
  @@map("users")
}

model MemberAccount {
  id          String   @id @default(cuid())
  userId      String   @unique
  balanceGram BigInt   @default(0)
  updatedAt   DateTime @updatedAt

  user   User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  ledger BalanceLedger[]

  @@map("member_accounts")
}

model WasteType {
  id          String        @id @default(cuid())
  code        String        @unique
  name        String        @unique
  category    WasteCategory
  description String?
  isActive    Boolean       @default(true)
  createdAt   DateTime      @default(now())

  prices       WastePrice[]
  depositItems DepositItem[]

  @@index([category, isActive])
  @@map("waste_types")
}

model WastePrice {
  id            String   @id @default(cuid())
  wasteTypeId   String
  pricePerKg    BigInt
  effectiveFrom DateTime @db.Date
  createdAt     DateTime @default(now())

  wasteType WasteType @relation(fields: [wasteTypeId], references: [id], onDelete: Cascade)

  @@unique([wasteTypeId, effectiveFrom])
  @@index([wasteTypeId, effectiveFrom])
  @@map("waste_prices")
}

model Deposit {
  id               String        @id @default(cuid())
  code             String        @unique
  nasabahId        String
  officerId        String
  pickupId         String?       @unique
  depositedAt      DateTime      @default(now())
  totalWeightGram  BigInt
  estimatedValue   BigInt
  status           DepositStatus @default(CONFIRMED)
  voidReason       String?
  voidedById       String?
  voidedAt         DateTime?
  createdAt        DateTime      @default(now())

  nasabah   User           @relation("DepositNasabah", fields: [nasabahId], references: [id])
  officer   User           @relation("DepositOfficer", fields: [officerId], references: [id])
  voidedBy  User?          @relation("DepositVoider", fields: [voidedById], references: [id])
  pickup    Pickup?        @relation(fields: [pickupId], references: [id])
  items     DepositItem[]

  @@index([nasabahId, depositedAt])
  @@index([officerId])
  @@index([status])
  @@index([depositedAt])
  @@map("deposits")
}

model DepositItem {
  id                String @id @default(cuid())
  depositId         String
  wasteTypeId       String
  weightGram        BigInt
  unitPricePerKg    BigInt
  estimatedSubtotal BigInt

  deposit   Deposit   @relation(fields: [depositId], references: [id], onDelete: Cascade)
  wasteType WasteType @relation(fields: [wasteTypeId], references: [id])

  @@unique([depositId, wasteTypeId])
  @@index([wasteTypeId])
  @@map("deposit_items")
}

model BalanceLedger {
  id              String          @id @default(cuid())
  accountId       String
  direction       LedgerDirection
  weightDeltaGram BigInt
  weightAfterGram BigInt
  refType         LedgerRefType
  refId           String
  note            String?
  createdAt       DateTime        @default(now())

  account MemberAccount @relation(fields: [accountId], references: [id], onDelete: Cascade)

  @@unique([refType, refId])
  @@index([accountId, createdAt])
  @@map("balance_ledger")
}

model Pickup {
  id                  String       @id @default(cuid())
  code                String       @unique
  nasabahId           String
  requestedDate       DateTime     @db.Date
  timeWindow          String
  address             String
  note                String?
  estimatedWeightGram BigInt?
  status              PickupStatus @default(PENDING)
  officerId           String?
  scheduledAt         DateTime?
  rejectionReason     String?
  depositId           String?      @unique
  createdAt           DateTime     @default(now())
  updatedAt           DateTime     @updatedAt

  nasabah User     @relation("PickupNasabah", fields: [nasabahId], references: [id])
  officer User?    @relation("PickupOfficer", fields: [officerId], references: [id])
  deposit Deposit?

  @@index([nasabahId, status])
  @@index([status, requestedDate])
  @@map("pickups")
}

model Household {
  id          String   @id @default(cuid())
  headName    String
  memberCount Int      @default(1)
  address     String
  rt          String
  rw          String
  kelurahan   String
  note        String?
  createdAt   DateTime @default(now())

  records SortingRecord[]

  @@unique([headName, rt, rw])
  @@index([rt, rw])
  @@map("households")
}

model SortingRecord {
  id            String   @id @default(cuid())
  householdId   String
  period        String
  isSorting     Boolean  @default(false)
  organicGram   BigInt   @default(0)
  inorganicGram BigInt   @default(0)
  residueGram   BigInt   @default(0)
  recordedById  String
  note          String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  household  Household @relation(fields: [householdId], references: [id], onDelete: Cascade)
  recordedBy User      @relation(fields: [recordedById], references: [id])

  @@unique([householdId, period])
  @@index([period])
  @@map("sorting_records")
}

model Activity {
  id          String           @id @default(cuid())
  userId      String
  date        DateTime         @db.Date
  category    ActivityCategory
  title       String
  description String
  quantity    Int?
  unit        String?
  evidenceUrl String?
  createdAt   DateTime         @default(now())
  updatedAt   DateTime         @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, date])
  @@index([category, date])
  @@map("activities")
}

model RefreshToken {
  id        String    @id @default(cuid())
  userId    String
  tokenHash String    @unique
  jti       String    @unique
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime  @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("refresh_tokens")
}
```

### 6.6 Catatan migrasi

- Prisma tidak membuat CHECK dari skema; tambahkan lewat migrasi SQL manual:
  `ALTER TABLE member_accounts ADD CONSTRAINT member_accounts_balance_nonnegative CHECK (balance_gram >= 0);`
  `ALTER TABLE deposit_items ADD CONSTRAINT deposit_items_weight_positive CHECK (weight_gram > 0);`
  `ALTER TABLE balance_ledger ADD CONSTRAINT balance_ledger_delta_positive CHECK (weight_delta_gram > 0);`
  `ALTER TABLE sorting_records ADD CONSTRAINT sorting_records_nonnegative CHECK (organic_gram >= 0 AND inorganic_gram >= 0 AND residue_gram >= 0);`
- `BigInt` diserialisasi ke `number` di mapper (aman: gram < 2^53).

### 6.7 Seed

- 1 admin, 2 petugas, 8 nasabah (1 `INACTIVE`, semua punya `memberCode`).
- 8 jenis sampah (PET, kardus, kaleng, kaca, plastik keras, kertas HVS, besi, minyak jelantah) + 2 periode harga.
- 6 rumah (sesuai data lapangan) + catatan pemilahan 3 bulan (Agustus, September, November 2026).
- 20 setoran (1 VOID) dengan total berat konsisten dengan saldo.
- 8 penjemputan dengan variasi status (PENDING, APPROVED, COMPLETED, REJECTED, CANCELED).
- 10 kegiatan lintas kategori.
- Seed idempoten (upsert berdasarkan email/code).

---

## 7. Rancangan REST API

Base: `/api/v1`. Semua respons sukses `{ data }`, daftar `{ data, meta }`, galat `{ error: { code, message, details? } }`.

### 7.1 Daftar endpoint

| # | Method | Path | Akses | Keterangan |
|---|---|---|---|---|
| 1 | POST | `/auth/register` | publik | daftar nasabah |
| 2 | POST | `/auth/login` | publik | login |
| 3 | POST | `/auth/refresh` | cookie | rotasi token |
| 4 | POST | `/auth/logout` | auth | cabut sesi |
| 5 | GET | `/auth/me` | auth | profil + ringkasan |
| 6 | GET | `/me/balance` | auth | saldo gram + estimasi |
| 7 | GET | `/me/ledger` | auth | mutasi berat |
| 8 | GET | `/me/deposits` | auth | setoran sendiri |
| 9 | GET | `/waste-types` | auth | daftar + filter |
| 10 | POST | `/waste-types` | admin | tambah jenis |
| 11 | GET | `/waste-types/:id` | auth | detail + harga aktif |
| 12 | PATCH | `/waste-types/:id` | admin | ubah / nonaktifkan |
| 13 | GET | `/waste-types/:id/prices` | auth | riwayat harga |
| 14 | POST | `/waste-types/:id/prices` | admin | harga baru |
| 15 | GET | `/deposits` | auth | daftar (scope peran) |
| 16 | POST | `/deposits` | petugas/admin | catat setoran |
| 17 | GET | `/deposits/:id` | auth | detail |
| 18 | POST | `/deposits/:id/void` | petugas/admin | batalkan setoran |
| 19 | POST | `/pickups` | nasabah | ajukan penjemputan |
| 20 | GET | `/pickups` | auth | daftar (scope peran) |
| 21 | GET | `/pickups/:id` | auth | detail |
| 22 | POST | `/pickups/:id/approve` | petugas/admin | jadwalkan |
| 23 | POST | `/pickups/:id/reject` | petugas/admin | tolak + alasan |
| 24 | POST | `/pickups/:id/cancel` | nasabah | batalkan |
| 25 | POST | `/pickups/:id/complete` | petugas/admin | timbang → setoran |
| 26 | GET | `/households` | petugas/admin | daftar rumah + filter RT |
| 27 | POST | `/households` | petugas/admin | tambah rumah |
| 28 | GET | `/households/:id` | petugas/admin | detail + riwayat pemilahan |
| 29 | PATCH | `/households/:id` | petugas/admin | ubah data rumah |
| 30 | GET | `/sorting-records` | petugas/admin | daftar per periode/RT |
| 31 | PUT | `/sorting-records` | petugas/admin | upsert per rumah+periode |
| 32 | GET | `/activities` | petugas/admin | daftar kegiatan |
| 33 | POST | `/activities` | petugas/admin | catat kegiatan |
| 34 | PATCH | `/activities/:id` | pemilik/admin | ubah kegiatan |
| 35 | DELETE | `/activities/:id` | admin | hapus kegiatan |
| 36 | GET | `/reports/summary` | admin | ringkasan periode |
| 37 | GET | `/reports/waste-types` | admin | rekap per jenis |
| 38 | GET | `/reports/areas` | admin | rekap residu per RT |
| 39 | GET | `/public/stats` | publik | angka agregat RW |
| 40 | GET | `/health` | publik | status + DB |

### 7.2 Contoh: catat setoran

**Request** `POST /api/v1/deposits`

```json
{
  "nasabahId": "clx1nasabah",
  "depositedAt": "2026-11-25T09:30:00.000Z",
  "items": [
    { "wasteTypeId": "clxpet", "weightKg": 2.5 },
    { "wasteTypeId": "clxkardus", "weightKg": 1.2 }
  ]
}
```

**Response 201**

```json
{
  "data": {
    "id": "clxdep1",
    "code": "DEP-20261125-0007",
    "nasabah": { "id": "clx1nasabah", "name": "Siti Aminah", "memberCode": "BS-2026-0003" },
    "officer": { "id": "clxpetugas1", "name": "Budi" },
    "depositedAt": "2026-11-25T09:30:00.000Z",
    "totalWeightGram": 3700,
    "totalWeightKg": "3.70",
    "estimatedValue": 14250,
    "status": "CONFIRMED",
    "items": [
      { "wasteTypeId": "clxpet", "name": "Botol PET", "weightGram": 2500, "weightKg": "2.50", "unitPricePerKg": 4500, "estimatedSubtotal": 11250 },
      { "wasteTypeId": "clxkardus", "name": "Kardus", "weightGram": 1200, "weightKg": "1.20", "unitPricePerKg": 2500, "estimatedSubtotal": 3000 }
    ],
    "balanceAfterGram": 3700,
    "balanceAfterKg": "3.70"
  }
}
```

### 7.3 Contoh: selesaikan penjemputan

**Request** `POST /api/v1/pickups/clxpick1/complete`

```json
{
  "items": [
    { "wasteTypeId": "clxpet", "weightKg": 4.2 },
    { "wasteTypeId": "clxkertas", "weightKg": 1.05 }
  ],
  "note": "Ditimbang di rumah, 5,25 kg"
}
```

**Response 200**

```json
{
  "data": {
    "pickup": { "id": "clxpick1", "code": "PU-20261125-0001", "status": "COMPLETED" },
    "deposit": { "id": "clxdep9", "code": "DEP-20261125-0012", "totalWeightGram": 5250, "estimatedValue": 23100 },
    "balanceAfterGram": 8950
  }
}
```

### 7.4 Validasi Zod

```ts
export const depositItemSchema = z.object({
  wasteTypeId: z.string().cuid(),
  weightKg: z.number().positive().min(0.1).max(500),
});

export const createDepositSchema = z.object({
  nasabahId: z.string().cuid(),
  depositedAt: z.string().datetime().optional(),
  items: z.array(depositItemSchema).min(1).max(20),
}).refine(
  (v) => new Set(v.items.map((i) => i.wasteTypeId)).size === v.items.length,
  { message: "Jenis sampah tidak boleh duplikat", path: ["items"] },
);

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
}).refine((v) => !v.from || !v.to || v.from <= v.to, {
  message: "Tanggal awal tidak boleh melewati tanggal akhir", path: ["from"],
});

export const upsertSortingSchema = z.object({
  householdId: z.string().cuid(),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  isSorting: z.boolean(),
  organicKg: z.number().min(0).max(500),
  inorganicKg: z.number().min(0).max(500),
  residueKg: z.number().min(0).max(500),
  note: z.string().max(300).optional(),
});
```

### 7.5 Meta pagination

```json
{ "data": [], "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
```

### 7.6 OpenAPI

`docs/openapi.yaml` (OpenAPI 3.1) memuat seluruh 40 endpoint, skema komponen bersama, `cookieAuth`, dan contoh di atas. Disajikan di `/api/v1/docs` hanya untuk non-production.

---

## 8. Rancangan Keamanan

### 8.1 Autentikasi

- `POST /auth/login` → access token JWT HS256 15 menit (`sub`, `role`) + refresh token 7 hari.
- Refresh disimpan sebagai SHA-256 + `jti`; cookie `httpOnly`, `SameSite=Lax`, `Secure` di produksi.
- Rotasi refresh: token lama dicabut; penggunaan ulang token ter-cabut → cabut semua sesi user.
- Password: bcrypt cost 12; pesan login gagal generik.

### 8.2 Otorisasi

- `auth` middleware memverifikasi token; `authorize(...roles)` memeriksa peran.
- Kepemilikan diperiksa di service; 404 untuk data orang lain.
- Admin tidak dapat menonaktifkan dirinya sendiri.

### 8.3 Perlindungan umum

| Ancaman | Mitigasi |
|---|---|
| XSS | React escaping, tanpa `dangerouslySetInnerHTML`, CSP dasar |
| CSRF | SameSite=Lax + cek `Origin` untuk non-GET |
| Brute force | rate limit login 5/15 menit per IP+email |
| Payload besar | `express.json({ limit: '100kb' })`, batas unggah 2 MB |
| Kebocoran data | DTO eksplisit, tanpa mengirim `passwordHash` |
| Akses publik berlebih | `/public/stats` hanya agregat, tanpa nama warga |
| Log sensitif | redaksi `authorization`, `cookie`, `password`, `token` |

### 8.4 Rate limit

| Endpoint | Batas |
|---|---|
| login | 5 / 15 menit / IP+email |
| register | 3 / jam / IP |
| global | 300 / menit / IP |
| unggah bukti | 20 / jam / user |

### 8.5 Privasi data lapangan

- `households.head_name` **tidak** ditampilkan di halaman publik.
- Halaman publik hanya menampilkan agregat RW/RT (jumlah rumah, kg, persentase).
- Ekspor laporan admin memuat nama; akses dibatasi peran.

---

## 9. Rancangan Frontend

### 9.1 Rute

| Rute | Akses | Isi |
|---|---|---|
| `/login`, `/register` | publik | form auth |
| `/dashboard` | auth | ringkasan sesuai peran |
| `/saldo` | nasabah | saldo gram besar + ledger |
| `/setoran` | auth | daftar (scope peran) |
| `/setoran/baru` | petugas/admin | form input cepat |
| `/setoran/[id]` | auth | detail + void |
| `/penjemputan` | auth | daftar + tab status |
| `/penjemputan/baru` | nasabah | form pengajuan |
| `/penjemputan/[id]` | auth | detail + aksi |
| `/rumah` | petugas/admin | daftar rumah + filter RT |
| `/rumah/[id]` | petugas/admin | detail + riwayat pemilahan |
| `/pemilahan` | petugas/admin | input & rekap bulanan |
| `/kegiatan` | petugas/admin | log kegiatan |
| `/jenis-sampah` | admin | master jenis & harga |
| `/pengguna` | admin | kelola pengguna |
| `/laporan` | admin | ringkasan + grafik |
| `/publik` | publik | angka agregat + kabar |

### 9.2 Komponen kunci

`WeightInput` (kg dengan tombol ±0,1), `BigBalanceCard`, `DepositItemEditor`, `PickupStatusBadge`, `SortingForm`, `AreaTable`, `TrendChart` (Recharts), `StatCard`, `Pagination`, `EmptyState`.

### 9.3 Aturan UI untuk lansia

- Angka saldo ≥40px; satuan "kg" selalu ditulis.
- Tombol ≥48px, selalu berteks.
- Maksimal 4 menu transaksi untuk nasabah: Beranda, Saldo, Setoran, Penjemputan; katalog jenis sampah tersedia baca-saja.
- Konfirmasi berupa kalimat lengkap sebelum menyimpan.
- Hasil dapat dibagikan sebagai teks WA.

---

## 10. Kebutuhan Non-Fungsional

| Aspek | Target |
|---|---|
| Waktu muat halaman utama | < 2,5 dtk pada 3G cepat |
| Respons API p95 | < 400 ms (katalog), < 800 ms (laporan bulanan) |
| Ukuran halaman | < 500 KB JS awal |
| Ketersediaan | 99% pada jam operasional (08.00–17.00) |
| Aksesibilitas | kontras ≥4.5:1, navigasi keyboard, font dapat diperbesar 200% |
| Kapasitas | 500 rumah, 50.000 setoran, 5 tahun data |
| Audit | semua mutasi berat tercatat permanen |
| Kompatibilitas | Chrome/Edge/Firefox 2 versi terakhir, Android 9+ |

---

## 11. Rencana Kerja (7 Hari)

| Hari | Fokus | Luaran |
|---|---|---|
| 1 | Monorepo, Prisma, migrasi, seed | DB siap, `prisma validate` lulus |
| 2 | Infrastruktur API, auth, RBAC | login/refresh/logout + health |
| 3 | Master jenis & harga, setoran + ledger | alur setor → saldo berjalan |
| 4 | Penjemputan (ajukan → setujui → selesaikan) | kredit saldo dari penjemputan |
| 5 | Rumah, pemilahan, kegiatan | modul manajemen sampah |
| 6 | Laporan, halaman publik, OpenAPI | laporan + `/publik` |
| 7 | Pengujian, perbaikan, Docker, dokumentasi | semua uji lulus, aplikasi jalan |

---

## 12. Rencana Pengujian

| ID | Kasus | Ekspektasi |
|---|---|---|
| TC-01 | Register + login | 201/200, cookie terpasang, `memberCode` dibuat |
| TC-02 | Password lemah / email duplikat | 400 / 409 |
| TC-03 | Login 6× gagal | 429 |
| TC-04 | Setoran 2 item | saldo +3.700 g, 1 baris ledger CREDIT, estimasi Rp14.250 |
| TC-05 | Setoran tanpa harga acuan | 422, tidak ada data tersimpan |
| TC-06 | Nasabah membaca setoran orang lain | 404 |
| TC-07 | Void oleh petugas > 24 jam | 403/409, saldo tidak berubah |
| TC-08 | Void membuat saldo negatif | 422, saldo tidak berubah |
| TC-09 | Penjemputan: ajukan → setujui → selesaikan | status COMPLETED, 1 setoran, saldo bertambah |
| TC-10 | Selesaikan penjemputan 2× | 409, saldo hanya bertambah sekali |
| TC-11 | Refresh token dipakai ulang | 401, semua sesi user dicabut |
| TC-12 | Upsert pemilahan periode sama | data diperbarui, bukan duplikat |
| TC-13 | Laporan mengecualikan setoran VOID | total sesuai |
| TC-14 | Nasabah membuka `/users` | 403 |
| TC-15 | `/public/stats` tanpa login | 200, tanpa nama warga |

Pengujian integrasi memakai database uji terpisah (`DATABASE_URL_TEST`), reset skema tiap suite.

---

## 13. Deployment & Konfigurasi

### 13.1 Environment

```env
NODE_ENV=production
PORT=4000
DATABASE_URL=postgresql://user:pass@db:5432/banksampah
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d
BCRYPT_COST=12
CORS_ORIGIN=https://rekampilah.example.id
UPLOAD_DIR=/app/uploads
MAX_UPLOAD_MB=2
NEXT_PUBLIC_APP_NAME=Rekam Pilah
API_INTERNAL_URL=http://api:4000/api/v1
SEED_PASSWORD=...
```

### 13.2 Compose

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
      POSTGRES_DB: banksampah
    volumes: [dbdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U user -d banksampah"]
      interval: 5s
      retries: 10
  api:
    build: ./api
    env_file: .env
    depends_on:
      db: { condition: service_healthy }
    ports: ["4000:4000"]
  web:
    build: ./web
    environment:
      API_INTERNAL_URL: http://api:4000/api/v1
    depends_on: [api]
    ports: ["3000:3000"]
volumes:
  dbdata:
```

### 13.3 Operasional

- Migrasi: `prisma migrate deploy` saat start.
- Backup: `pg_dump` harian, simpan 14 hari.
- Log: JSON via pino, rotasi di host.
- Berkas unggah: volume terpisah; jika pindah ke S3, simpan URL di DB.

---

## 14. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Petugas lupa mencatat setoran | saldo warga kurang | input cepat + rekap harian + tombol "ulangi setoran terakhir" |
| Salah input berat | saldo salah | void 24 jam + ledger terlihat nasabah |
| Data rumah tidak lengkap | laporan RT tidak akurat | status "belum didata" ditampilkan eksplisit |
| Warga tidak memakai aplikasi | adopsi rendah | warga cukup melihat; petugas operator utama |
| Penjemputan menumpuk | warga kecewa | batas 3 aktif + tampilkan estimasi jadwal |
| Sinyal buruk di lokasi | input gagal | simpan draf lokal, kirim ulang |
| Harga acuan kedaluwarsa | estimasi menyesatkan | tampilkan tanggal berlaku harga |
| Pengurus berganti | data tak terawat | dokumentasi + laporan bulanan |

---

## 15. Checklist Akhir (Definition of Done)

- [ ] 12 tabel termigrasi dengan constraint (CHECK, unik) terpasang.
- [ ] 40 endpoint berjalan dan terdokumentasi di `docs/openapi.yaml`.
- [ ] Semua mutasi berat berada dalam transaksi dan menulis tepat satu baris ledger.
- [ ] Tidak ada operasi yang dapat membuat `balance_gram` negatif.
- [ ] Penjemputan `COMPLETED` selalu menghasilkan tepat satu setoran.
- [ ] TC-01…TC-15 lulus.
- [ ] Halaman publik tidak menampilkan nama warga.
- [ ] `pnpm -r typecheck` dan `pnpm -r lint` bersih.
- [ ] `docker compose up` dari kondisi bersih berhasil.
- [ ] README memuat setup, akun seed, dan alur demo.
