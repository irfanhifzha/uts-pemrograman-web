# PLAN — Bank Sampah Digital

**Studi kasus:** #9 — Bank Sampah Digital
**Stack acuan:** Next.js (`web/`) + Express (`api/`) + PostgreSQL + Prisma + Zod, monorepo
**Status dokumen:** rencana implementasi (belum ada kode)
**Dokumen terkait:** `00-README.md` (ketentuan UTS), `01-studi-kasus.md`, `02-checklist.md`, `03-template-dokumen.md`

---

## 1. Ringkasan Produk

Aplikasi web untuk mengelola operasional bank sampah tingkat RW: petugas mencatat setoran sampah warga, sistem menghitung rupiah berdasarkan harga per jenis sampah, saldo warga tersimpan di buku besar (ledger), dan warga dapat mengajukan penarikan saldo yang diproses admin/petugas.

**Masalah yang diselesaikan**

- Pencatatan setoran masih manual (buku tulis) → rawan salah hitung dan hilang.
- Warga tidak tahu saldo dan riwayat setorannya.
- Harga per jenis sampah berubah-ubah → butuh riwayat harga dan snapshot saat transaksi.
- Penarikan saldo tidak tercatat rapi → butuh alur pengajuan, persetujuan, dan bukti audit.

**Nilai utama**

1. Transparansi saldo: setiap perubahan saldo punya baris ledger yang bisa diaudit.
2. Akurasi: harga di-snapshot saat setoran dicatat, bukan dihitung ulang di kemudian hari.
3. Ketertelusuran: siapa mencatat, kapan, untuk siapa, berapa berat dan nilainya.

**Di luar cakupan (out of scope)**

- Pembayaran online / payment gateway (penarikan dilakukan tunai atau transfer manual, ditandai admin).
- Aplikasi mobile native (hanya web responsif).
- Notifikasi WhatsApp/email transaksional (cukup notifikasi in-app opsional).
- Multi-tenant antar bank sampah yang berbeda (satu instansi per deployment).
- Penjadwalan penjemputan sampah / rute kendaraan.

---

## 2. Cakupan Sistem & Pemetaan Pertemuan 1–6

| Pertemuan | Materi | Wujud dalam proyek ini | Bukti/artefak |
|---|---|---|---|
| 1 | Arsitektur full-stack & HTTP/REST | Pemisahan `web/` (Next.js) dan `api/` (Express), kontrak JSON `/api/v1`, status code, idempotensi & error format | Diagram komponen, tabel endpoint |
| 2 | Node.js & Express berlapis | `routes → controllers → services → Prisma`, middleware validasi/auth/error terpusat | Struktur folder `api/src`, `errorHandler` |
| 3 | PostgreSQL & Prisma | 8 tabel inti + tabel pendukung, migrasi, seed, relasi 1:N dan M:N eksplisit, transaksi | ERD, kamus data, `schema.prisma` |
| 4 | Endpoint CRUD & validasi | CRUD `waste-types` + harga, CRUD setoran (create/read/void), Zod body & query | Tabel endpoint, skema Zod |
| 5 | Pagination & OpenAPI | Konvensi `page/limit/sort/filter`, respons `data`+`meta`, OpenAPI 3.1 | Bab 7, `docs/openapi.yaml` |
| 6 | Autentikasi & pengamanan API | Register/login/refresh/logout, JWT + refresh rotation, RBAC + ownership, Helmet/CORS/rate limit | Bab 8, sequence diagram |

**Definition of done cakupan:** seluruh alur inti (setor → saldo bertambah → ajukan tarik → saldo berkurang) berjalan end-to-end di lokal, terlindungi autentikasi, dan lolos 10 kasus uji API pada Bab 12.

---

## 3. Aktor, Peran, dan Aturan Kepemilikan Data

| Peran | Deskripsi | Hak utama |
|---|---|---|
| **Admin** | Pengurus bank sampah | Kelola pengguna, jenis sampah & harga, lihat semua transaksi, void setoran, proses penarikan, laporan |
| **Petugas** | Petugas loket/penimbangan | Catat setoran untuk nasabah, lihat setoran, proses penarikan, void setoran miliknya ≤ 24 jam |
| **Nasabah** | Warga anggota bank sampah | Lihat saldo & ledger sendiri, lihat setoran sendiri, ajukan/batalkan penarikan sendiri |

### 3.1 Aturan kepemilikan (ownership)

- Nasabah hanya boleh membaca `deposits`, `withdrawals`, dan `balance_ledger` miliknya (`nasabah_id = user.id`). Akses ke data orang lain → **404** (bukan 403) agar tidak membocorkan keberadaan data.
- Petugas boleh membaca seluruh setoran (kebutuhan operasional) tetapi **hanya boleh void setoran yang ia catat** dan masih dalam 24 jam.
- Admin tidak dibatasi kepemilikan.
- Nasabah tidak boleh membuat setoran; setoran hanya dibuat petugas/admin (mencegah manipulasi berat).
- Nasabah hanya boleh membatalkan penarikan berstatus `PENDING` miliknya.

### 3.2 Matriks akses peran × resource

| Resource | Aksi | Admin | Petugas | Nasabah |
|---|---|---|---|---|
| `users` | list/read/update/status | ✅ | ❌ | ❌ (kecuali profil sendiri) |
| `waste-types` | list/read | ✅ | ✅ | ✅ |
| `waste-types` | create/update/soft-delete | ✅ | ❌ | ❌ |
| `waste-prices` | list | ✅ | ✅ | ✅ |
| `waste-prices` | create | ✅ | ❌ | ❌ |
| `deposits` | list/read (semua) | ✅ | ✅ | ❌ |
| `deposits` | list/read (milik sendiri) | ✅ | — | ✅ |
| `deposits` | create | ✅ | ✅ | ❌ |
| `deposits` | void | ✅ | ✅ (miliknya, ≤24 jam) | ❌ |
| `withdrawals` | create/cancel (milik sendiri) | ❌ | ❌ | ✅ |
| `withdrawals` | list/read | ✅ | ✅ | ✅ (milik sendiri) |
| `withdrawals` | approve/reject/pay | ✅ | ✅ | ❌ |
| `reports` | ringkasan & rekap | ✅ | ❌ | ❌ |
| `me/balance`, `me/ledger` | read | ✅ | ✅ | ✅ |

---

## 4. Domain & Aturan Bisnis

### 4.1 Entitas konseptual

- **User** — akun dengan peran; nasabah punya `member_code` (mis. `BS-2026-0001`).
- **MemberAccount** — saldo berjalan nasabah (1:1 dengan User), di-update hanya di dalam transaksi DB.
- **WasteType** — jenis sampah (plastik PET, kardus, kaleng, dll), punya kode & satuan kg.
- **WastePrice** — riwayat harga per kg per jenis, berlaku mulai tanggal tertentu (append-only).
- **Deposit** — satu kejadian setoran oleh nasabah yang dicatat petugas.
- **DepositItem** — rincian jenis + berat + snapshot harga (tabel penghubung M:N `deposits ↔ waste_types`).
- **BalanceLedger** — buku besar mutasi saldo (audit trail, append-only).
- **Withdrawal** — pengajuan penarikan saldo.
- **RefreshToken** — sesi refresh token (hash) untuk rotasi & pencabutan.

### 4.2 Aturan perhitungan

1. Berat disimpan sebagai **gram (integer)**; input UI memakai kg dengan 2 desimal, dikonversi `gram = round(kg × 1000)`.
2. Harga disimpan sebagai **rupiah per kg (integer)**, tanpa desimal.
3. `subtotal = round(weight_gram × price_per_kg / 1000)` — pembulatan setengah ke atas, dilakukan sekali di service.
4. `total_amount = Σ subtotal` item.
5. Saldo tidak pernah negatif. Semua mutasi memakai `BigInt` (BIGINT di PostgreSQL) dan diserialisasi sebagai **number** di JSON (aman karena < 2^53).
6. Harga yang dipakai adalah harga aktif pada `deposited_at`: `effective_from <= deposited_at`, urut terbaru. Nilai `unit_price_per_kg` disalin ke `deposit_items` (snapshot) agar void/laporan tidak terpengaruh perubahan harga.

### 4.3 Aturan status

**Deposit** (`CONFIRMED → VOID`): hanya bisa void jika saldo nasabah masih cukup untuk didebit balik (tidak minus). Void membuat ledger `DEBIT`.

**Withdrawal** (`PENDING → APPROVED → PAID`, atau `PENDING → REJECTED`, `PENDING → CANCELED`):
- Saat **pengajuan**, saldo langsung didebit (hold) + ledger `DEBIT` (`WITHDRAWAL_HOLD`). Ini mencegah double-spend.
- **Reject** / **cancel** → ledger `CREDIT` (`WITHDRAWAL_REFUND`), saldo kembali.
- **Approve** → status `APPROVED` (belum ada mutasi tambahan).
- **Pay** → status `PAID`, mencatat `paid_at`, `paid_by`, metode (CASH/TRANSFER).

### 4.4 Aturan validasi bisnis

- Penarikan minimal **Rp10.000**, kelipatan **Rp1.000**, maksimal = saldo saat pengajuan.
- Satu setoran: 1–20 item, berat per item 100–500.000 gram, tidak boleh ada jenis sampah duplikat dalam satu setoran.
- Setoran hanya untuk user `NASABAH` berstatus `ACTIVE`.
- Jenis sampah nonaktif tidak bisa dipakai untuk setoran baru, tetapi tetap tampil di histori.
- Jenis sampah tidak dihapus permanen (soft delete `is_active=false`) agar FK histori aman.
- Email unik (case-insensitive), `member_code` unik, dibuat saat registrasi nasabah.
- Kode dokumen: `DEP-YYYYMMDD-XXXX` dan `WD-YYYYMMDD-XXXX`, dibuat dalam transaksi dengan retry bila bentrok unique.

### 4.5 Alur inti (user flow)

```mermaid
flowchart TD
  A([Nasabah datang ke loket]) --> B[Petugas cari nasabah by nama/kode]
  B --> C[Petugas input jenis + berat tiap item]
  C --> D[Sistem ambil harga aktif & hitung subtotal]
  D --> E[Simpan deposit + items + kredit saldo + ledger]
  E --> F[Nasabah lihat saldo & riwayat]
  F --> G[Nasabah ajukan penarikan]
  G --> H[Saldo di-hold, status PENDING]
  H --> I{Admin/petugas review}
  I -- setuju --> J[Tandai PAID]
  I -- tolak --> K[Refund saldo]
```

### 4.6 Use case

```mermaid
flowchart LR
  N([Nasabah]) --> U1((Registrasi/Login))
  N --> U2((Lihat saldo & ledger))
  N --> U3((Lihat riwayat setoran))
  N --> U4((Ajukan/batalkan penarikan))
  P([Petugas]) --> U5((Catat setoran))
  P --> U6((Proses penarikan))
  P --> U7((Void setoran sendiri))
  A([Admin]) --> U8((Kelola pengguna))
  A --> U9((Kelola jenis sampah & harga))
  A --> U6
  A --> U7
  A --> U10((Lihat laporan))
  U5 --> U9
```

---

## 5. Arsitektur Sistem

### 5.1 Diagram komponen

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| W[Next.js web/]
  W -->|"fetch /api/v1 (cookie httpOnly)"| A[Express api/]
  A -->|Prisma| D[(PostgreSQL)]
  A --> L[(Log stdout / pino)]
  W --> S[Static assets / CDN]
```

- `web/` tidak menyimpan data bisnis; semua data lewat `api/`.
- Di dev & produksi, Next.js me-proxy `/api/v1/*` ke Express (rewrites / reverse proxy Nginx) sehingga cookie **same-origin** dan CORS tidak jadi masalah utama. CORS whitelist tetap dikonfigurasi untuk pemakaian API langsung (mis. Postman/tools).
- Tidak ada upload berkas pada versi ini → tidak perlu object storage.

### 5.2 Alur request–response (contoh: catat setoran)

```mermaid
sequenceDiagram
  participant U as Petugas (browser)
  participant N as Next.js
  participant E as Express
  participant P as Prisma
  participant D as PostgreSQL
  U->>N: submit form setoran
  N->>E: POST /api/v1/deposits (cookie access_token)
  E->>E: authMiddleware → authorize(ADMIN,PETUGAS)
  E->>E: validate(createDepositSchema)
  E->>P: $transaction
  P->>D: SELECT harga aktif, INSERT deposit & items
  P->>D: UPDATE member_accounts SET balance = balance + total RETURNING balance
  P->>D: INSERT balance_ledger (CREDIT)
  D-->>P: commit
  P-->>E: deposit + saldo baru
  E-->>N: 201 { data: {...} }
  N-->>U: redirect detail + toast sukses
```

### 5.3 Lapisan API (Express)

```
routes/          → definisi path + middleware (auth, authorize, validate)
controllers/     → parsing request, panggil service, bentuk respons
services/        → aturan bisnis, transaksi Prisma, otorisasi kepemilikan
schemas/         → Zod (body, params, query)
middlewares/     → auth, authorize, ownership, validate, errorHandler, rateLimit, notFound
utils/           → jwt, password, pagination, money, documentCode, ApiError
config/          → env (zod-validated), prisma client, logger
```

`errorHandler` terpusat memetakan:

| Kondisi | Status | Body |
|---|---|---|
| ZodError | 400 | `{ error: { code: "VALIDATION_ERROR", message, details: [{path,message}] } }` |
| Token tidak ada/invalid/expired | 401 | `{ error: { code: "UNAUTHORIZED", ... } }` |
| Peran tidak cocok | 403 | `{ error: { code: "FORBIDDEN", ... } }` |
| Resource tidak ada / bukan miliknya | 404 | `{ error: { code: "NOT_FOUND", ... } }` |
| Unique constraint (P2002) | 409 | `{ error: { code: "CONFLICT", ... } }` |
| Aturan bisnis (saldo kurang, sudah void) | 422/409 | `{ error: { code: "BUSINESS_RULE", ... } }` |
| Rate limit | 429 | `{ error: { code: "TOO_MANY_REQUESTS", ... } }` |
| Tak terduga | 500 | `{ error: { code: "INTERNAL_ERROR", message: "Terjadi kesalahan" } }` (detail hanya di log) |

### 5.4 Struktur monorepo

```
bank-sampah/
├─ package.json                 # workspaces + scripts root
├─ pnpm-workspace.yaml
├─ docker-compose.yml
├─ .env.example
├─ docs/
│  └─ openapi.yaml
├─ packages/
│  └─ shared/                   # skema Zod & tipe yang dipakai api + web
│     └─ src/{schemas,types,constants}.ts
├─ api/
│  ├─ src/
│  │  ├─ server.ts
│  │  ├─ app.ts
│  │  ├─ config/{env.ts,prisma.ts,logger.ts}
│  │  ├─ routes/{index,auth,users,wasteTypes,deposits,withdrawals,reports}.ts
│  │  ├─ controllers/
│  │  ├─ services/
│  │  ├─ schemas/
│  │  ├─ middlewares/
│  │  └─ utils/
│  ├─ prisma/{schema.prisma,migrations/,seed.ts}
│  └─ tests/{unit,integration}
├─ web/
│  ├─ src/
│  │  ├─ app/
│  │  │  ├─ (public)/{login,register}/page.tsx
│  │  │  ├─ (app)/layout.tsx           # shell + guard
│  │  │  ├─ (app)/dashboard/page.tsx
│  │  │  ├─ (app)/waste-types/...
│  │  │  ├─ (app)/deposits/...
│  │  │  ├─ (app)/withdrawals/...
│  │  │  ├─ (app)/users/page.tsx
│  │  │  └─ (app)/reports/page.tsx
│  │  ├─ components/{ui,forms,tables}
│  │  ├─ lib/{api.ts,auth.ts,format.ts}
│  │  └─ middleware.ts
│  └─ next.config.js
└─ README.md
```

### 5.5 Strategi rendering Next.js

| Halaman | Strategi | Alasan |
|---|---|---|
| Landing `/` | SSG/ISR | konten statis, cepat, SEO |
| `/login`, `/register` | Client Component (CSR) | form interaktif, tidak perlu SEO |
| `/dashboard` | SSR (dynamic) | data saldo/ringkasan per user, bergantung cookie |
| Daftar (`/waste-types`, `/deposits`, `/withdrawals`, `/users`) | SSR dengan `searchParams` | data selalu segar, filter/pagination lewat URL, mudah dibagikan |
| Detail (`/deposits/[id]`, `/waste-types/[id]`) | SSR | data per entitas + otorisasi server |
| Form tambah/ubah | CSR + React Hook Form + Zod resolver | validasi instan, dependensi dinamis (harga per jenis) |
| `/reports` | SSR + filter client | agregasi di server, filter memicu navigasi |

Server Component mengambil data dengan `fetch` ke API dan meneruskan cookie via `headers()`. `middleware.ts` melakukan redirect cepat bila cookie sesi tidak ada (proteksi UX; otorisasi sebenarnya tetap di API).

### 5.6 Stack & library

| Layer | Pilihan |
|---|---|
| API | Node.js 20, Express 4, TypeScript, Prisma 5, Zod, jsonwebtoken, bcrypt, helmet, cors, express-rate-limit, pino + pino-http |
| DB | PostgreSQL 16 |
| Web | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, React Hook Form, TanStack Query (untuk mutasi client), Recharts (laporan) |
| Shared | `packages/shared` untuk skema Zod & konstanta peran/status |
| Test | Vitest + Supertest (API), Playwright opsional (E2E) |
| Tooling | pnpm workspaces, ESLint, Prettier, Docker Compose |

---

## 6. Rancangan Basis Data

### 6.1 ERD

```mermaid
erDiagram
  USERS ||--o| MEMBER_ACCOUNTS : memiliki
  USERS ||--o{ DEPOSITS : "nasabah menyetor"
  USERS ||--o{ DEPOSITS : "petugas mencatat"
  USERS ||--o{ BALANCE_LEDGER : memiliki
  USERS ||--o{ WITHDRAWALS : mengajukan
  USERS ||--o{ WITHDRAWALS : memproses
  USERS ||--o{ REFRESH_TOKENS : memiliki
  WASTE_TYPES ||--o{ WASTE_PRICES : "riwayat harga"
  WASTE_TYPES ||--o{ DEPOSIT_ITEMS : dirinci
  DEPOSITS ||--|{ DEPOSIT_ITEMS : berisi
  WASTE_PRICES ||--o{ DEPOSIT_ITEMS : "snapshot harga"
  DEPOSITS ||--o| BALANCE_LEDGER : "kredit saldo"
  WITHDRAWALS ||--o{ BALANCE_LEDGER : "hold/refund"
```

≥ 6 entitas terpenuhi (8 entitas inti). Relasi **1:N**: `users → deposits`, `waste_types → waste_prices`, `deposits → deposit_items`. Relasi **M:N eksplisit**: `deposits ↔ waste_types` melalui `deposit_items`.

### 6.2 Kamus data

#### `users`

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK, DEFAULT gen_random_uuid() | |
| name | VARCHAR(120) | NOT NULL | nama lengkap |
| email | VARCHAR(160) | NOT NULL, UNIQUE | disimpan lowercase |
| phone | VARCHAR(20) | UNIQUE, NULL | |
| password_hash | TEXT | NOT NULL | bcrypt |
| role | ENUM(ADMIN,PETUGAS,NASABAH) | NOT NULL, DEFAULT NASABAH | |
| status | ENUM(ACTIVE,INACTIVE) | NOT NULL, DEFAULT ACTIVE | soft delete |
| member_code | VARCHAR(20) | UNIQUE, NULL | wajib untuk NASABAH |
| address | TEXT | NULL | |
| rt / rw | VARCHAR(5) | NULL | |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

#### `member_accounts`

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK | |
| user_id | UUID | FK → users.id, UNIQUE, NOT NULL | 1:1 |
| balance | BIGINT | NOT NULL, DEFAULT 0, CHECK (balance >= 0) | rupiah |
| updated_at | TIMESTAMPTZ | NOT NULL | |

#### `waste_types`

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK | |
| code | VARCHAR(20) | UNIQUE, NOT NULL | mis. `PET` |
| name | VARCHAR(80) | UNIQUE, NOT NULL | mis. `Botol PET` |
| category | VARCHAR(40) | NOT NULL | plastik, kertas, logam, organik |
| unit | VARCHAR(10) | NOT NULL, DEFAULT 'kg' | |
| is_active | BOOLEAN | NOT NULL, DEFAULT true | soft delete |
| created_at / updated_at | TIMESTAMPTZ | NOT NULL | |

#### `waste_prices`

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK | |
| waste_type_id | UUID | FK → waste_types.id, NOT NULL | |
| price_per_kg | INTEGER | NOT NULL, CHECK (> 0) | rupiah |
| effective_from | DATE | NOT NULL | mulai berlaku |
| created_by | UUID | FK → users.id | admin |
| created_at | TIMESTAMPTZ | NOT NULL | |
| | | UNIQUE (waste_type_id, effective_from) | satu harga per hari per jenis |

#### `deposits`

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK | |
| code | VARCHAR(24) | UNIQUE, NOT NULL | `DEP-YYYYMMDD-XXXX` |
| nasabah_id | UUID | FK → users.id, NOT NULL | |
| officer_id | UUID | FK → users.id, NOT NULL | petugas pencatat |
| total_weight_gram | INTEGER | NOT NULL, CHECK (> 0) | |
| total_amount | BIGINT | NOT NULL, CHECK (>= 0) | rupiah |
| status | ENUM(CONFIRMED,VOID) | NOT NULL, DEFAULT CONFIRMED | |
| note | VARCHAR(500) | NULL | |
| deposited_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |
| voided_at | TIMESTAMPTZ | NULL | |
| voided_by | UUID | FK → users.id, NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |

#### `deposit_items`

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK | |
| deposit_id | UUID | FK → deposits.id, NOT NULL, ON DELETE CASCADE | |
| waste_type_id | UUID | FK → waste_types.id, NOT NULL | |
| waste_price_id | UUID | FK → waste_prices.id, NOT NULL | snapshot rujukan |
| weight_gram | INTEGER | NOT NULL, CHECK (> 0) | |
| unit_price_per_kg | INTEGER | NOT NULL, CHECK (> 0) | snapshot |
| subtotal_amount | BIGINT | NOT NULL, CHECK (>= 0) | snapshot |
| | | UNIQUE (deposit_id, waste_type_id) | anti duplikat jenis |

#### `balance_ledger`

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK | |
| nasabah_id | UUID | FK → users.id, NOT NULL | |
| direction | ENUM(CREDIT,DEBIT) | NOT NULL | |
| amount | BIGINT | NOT NULL, CHECK (> 0) | |
| balance_after | BIGINT | NOT NULL, CHECK (>= 0) | saldo setelah mutasi |
| ref_type | ENUM(DEPOSIT,WITHDRAWAL_HOLD,WITHDRAWAL_REFUND,ADJUSTMENT) | NOT NULL | |
| ref_id | UUID | NOT NULL | id deposit/withdrawal |
| description | VARCHAR(200) | NOT NULL | |
| created_by | UUID | FK → users.id, NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| | | UNIQUE (ref_type, ref_id) | idempoten, cegah dobel kredit |

#### `withdrawals`

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK | |
| code | VARCHAR(24) | UNIQUE, NOT NULL | `WD-YYYYMMDD-XXXX` |
| nasabah_id | UUID | FK → users.id, NOT NULL | |
| amount | BIGINT | NOT NULL, CHECK (>= 10000) | rupiah |
| method | ENUM(CASH,TRANSFER) | NOT NULL, DEFAULT CASH | |
| bank_account | VARCHAR(80) | NULL | wajib jika TRANSFER |
| status | ENUM(PENDING,APPROVED,REJECTED,PAID,CANCELED) | NOT NULL, DEFAULT PENDING | |
| note | VARCHAR(300) | NULL | alasan nasabah |
| rejection_reason | VARCHAR(300) | NULL | |
| requested_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |
| reviewed_by | UUID | FK → users.id, NULL | |
| reviewed_at | TIMESTAMPTZ | NULL | |
| paid_by | UUID | FK → users.id, NULL | |
| paid_at | TIMESTAMPTZ | NULL | |

#### `refresh_tokens` (pendukung)

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK | sekaligus `jti` |
| user_id | UUID | FK → users.id, NOT NULL | |
| token_hash | TEXT | UNIQUE, NOT NULL | SHA-256 dari token |
| expires_at | TIMESTAMPTZ | NOT NULL | |
| revoked_at | TIMESTAMPTZ | NULL | |
| replaced_by_id | UUID | NULL | rotasi |
| created_at | TIMESTAMPTZ | NOT NULL | |

### 6.3 Index

| Index | Tabel(kolom) | Alasan |
|---|---|---|
| `users_email_key`, `users_member_code_key` | UNIQUE | cek duplikat saat register |
| `users_role_status_idx` | (role, status) | filter daftar pengguna |
| `waste_prices_type_effective_idx` | (waste_type_id, effective_from DESC) | ambil harga aktif tercepat |
| `deposits_nasabah_date_idx` | (nasabah_id, deposited_at DESC) | riwayat nasabah |
| `deposits_date_idx` | (deposited_at DESC) | daftar global + laporan periode |
| `deposits_officer_idx` | (officer_id) | validasi void oleh petugas |
| `deposit_items_deposit_idx` | (deposit_id) | join detail |
| `deposit_items_waste_idx` | (waste_type_id) | laporan per jenis |
| `ledger_nasabah_date_idx` | (nasabah_id, created_at DESC) | halaman saldo |
| `ledger_ref_unique` | UNIQUE (ref_type, ref_id) | idempotensi mutasi |
| `withdrawals_nasabah_date_idx` | (nasabah_id, requested_at DESC) | riwayat penarikan |
| `withdrawals_status_idx` | (status) | antrean review |
| `refresh_tokens_hash_key` | UNIQUE (token_hash) | lookup cepat |
| `refresh_tokens_user_idx` | (user_id) | revoke semua sesi |

Catatan: pencarian nama/email memakai `ILIKE '%q%'` → cukup untuk dataset kecil; bila perlu, tambahkan `pg_trgm` GIN index (di luar cakupan awal).

### 6.4 Operasi wajib transaksi

1. **Registrasi nasabah** — `INSERT users` + `INSERT member_accounts (balance=0)` dalam satu transaksi.
2. **Catat setoran** — ambil harga aktif, `INSERT deposits` + `INSERT deposit_items`, `UPDATE member_accounts SET balance = balance + total RETURNING balance`, `INSERT balance_ledger (CREDIT)`. Jika gagal di tengah → rollback total.
3. **Void setoran** — cek saldo cukup (`balance >= total`), `UPDATE member_accounts balance = balance - total`, `INSERT ledger (DEBIT, DEPOSIT_VOID)`, `UPDATE deposits status=VOID`. Gunakan `SELECT ... FOR UPDATE` pada `member_accounts` + `UPDATE ... WHERE balance >= total` sebagai pengaman balapan.
4. **Ajukan penarikan** — lock akun, cek saldo, `UPDATE balance = balance - amount`, `INSERT withdrawals (PENDING)`, `INSERT ledger (DEBIT, WITHDRAWAL_HOLD)`.
5. **Tolak/batalkan penarikan** — lock akun, `UPDATE balance = balance + amount`, `INSERT ledger (CREDIT, WITHDRAWAL_REFUND)`, update status.
6. **Tandai PAID** — hanya update status + `paid_at/paid_by` (tidak ada mutasi saldo), dengan syarat status `APPROVED`.
7. **Ganti harga** — `INSERT waste_prices` dengan `effective_from` baru; pastikan tidak ada harga lain di tanggal yang sama (unique).

Prisma: gunakan `prisma.$transaction(async (tx) => {...})` untuk semua di atas. Lock baris saldo lewat `tx.$queryRaw` (`SELECT balance FROM member_accounts WHERE user_id = $1 FOR UPDATE`) lalu update, atau `UPDATE ... WHERE balance >= $x` dan cek `count`.

### 6.5 Potongan `schema.prisma`

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

enum Role { ADMIN PETUGAS NASABAH }
enum UserStatus { ACTIVE INACTIVE }
enum DepositStatus { CONFIRMED VOID }
enum WithdrawalStatus { PENDING APPROVED REJECTED PAID CANCELED }
enum WithdrawalMethod { CASH TRANSFER }
enum LedgerDirection { CREDIT DEBIT }
enum LedgerRefType { DEPOSIT WITHDRAWAL_HOLD WITHDRAWAL_REFUND ADJUSTMENT }

model User {
  id           String     @id @default(uuid()) @db.Uuid
  name         String     @db.VarChar(120)
  email        String     @unique @db.VarChar(160)
  phone        String?    @unique @db.VarChar(20)
  passwordHash String     @map("password_hash")
  role         Role       @default(NASABAH)
  status       UserStatus @default(ACTIVE)
  memberCode   String?    @unique @map("member_code") @db.VarChar(20)
  address      String?
  rt           String?    @db.VarChar(5)
  rw           String?    @db.VarChar(5)
  createdAt    DateTime   @default(now()) @map("created_at") @db.Timestamptz
  updatedAt    DateTime   @updatedAt @map("updated_at") @db.Timestamptz

  account            MemberAccount?
  deposits           Deposit[]       @relation("DepositNasabah")
  recordedDeposits   Deposit[]       @relation("DepositOfficer")
  ledger             BalanceLedger[]
  withdrawals        Withdrawal[]    @relation("WithdrawalNasabah")
  reviewedWithdrawals Withdrawal[]   @relation("WithdrawalReviewer")
  refreshTokens      RefreshToken[]

  @@index([role, status])
  @@map("users")
}

model MemberAccount {
  id        String   @id @default(uuid()) @db.Uuid
  userId    String   @unique @map("user_id") @db.Uuid
  balance   BigInt   @default(0)
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz
  user      User     @relation(fields: [userId], references: [id], onDelete: Restrict)

  @@map("member_accounts")
}

model WasteType {
  id        String       @id @default(uuid()) @db.Uuid
  code      String       @unique @db.VarChar(20)
  name      String       @unique @db.VarChar(80)
  category  String       @db.VarChar(40)
  unit      String       @default("kg") @db.VarChar(10)
  isActive  Boolean      @default(true) @map("is_active")
  createdAt DateTime     @default(now()) @map("created_at") @db.Timestamptz
  updatedAt DateTime     @updatedAt @map("updated_at") @db.Timestamptz

  prices WastePrice[]
  items  DepositItem[]

  @@map("waste_types")
}

model WastePrice {
  id            String    @id @default(uuid()) @db.Uuid
  wasteTypeId   String    @map("waste_type_id") @db.Uuid
  pricePerKg    Int       @map("price_per_kg")
  effectiveFrom DateTime  @map("effective_from") @db.Date
  createdBy     String    @map("created_by") @db.Uuid
  createdAt     DateTime  @default(now()) @map("created_at") @db.Timestamptz

  wasteType WasteType     @relation(fields: [wasteTypeId], references: [id], onDelete: Restrict)
  items     DepositItem[]

  @@unique([wasteTypeId, effectiveFrom])
  @@index([wasteTypeId, effectiveFrom(sort: Desc)])
  @@map("waste_prices")
}

model Deposit {
  id              String        @id @default(uuid()) @db.Uuid
  code            String        @unique @db.VarChar(24)
  nasabahId       String        @map("nasabah_id") @db.Uuid
  officerId       String        @map("officer_id") @db.Uuid
  totalWeightGram Int           @map("total_weight_gram")
  totalAmount     BigInt        @map("total_amount")
  status          DepositStatus @default(CONFIRMED)
  note            String?       @db.VarChar(500)
  depositedAt     DateTime      @default(now()) @map("deposited_at") @db.Timestamptz
  voidedAt        DateTime?     @map("voided_at") @db.Timestamptz
  voidedBy        String?       @map("voided_by") @db.Uuid
  createdAt       DateTime      @default(now()) @map("created_at") @db.Timestamptz

  nasabah User          @relation("DepositNasabah", fields: [nasabahId], references: [id], onDelete: Restrict)
  officer User          @relation("DepositOfficer", fields: [officerId], references: [id], onDelete: Restrict)
  items   DepositItem[]

  @@index([nasabahId, depositedAt(sort: Desc)])
  @@index([depositedAt(sort: Desc)])
  @@index([officerId])
  @@map("deposits")
}

model DepositItem {
  id              String @id @default(uuid()) @db.Uuid
  depositId       String @map("deposit_id") @db.Uuid
  wasteTypeId     String @map("waste_type_id") @db.Uuid
  wastePriceId    String @map("waste_price_id") @db.Uuid
  weightGram      Int    @map("weight_gram")
  unitPricePerKg  Int    @map("unit_price_per_kg")
  subtotalAmount  BigInt @map("subtotal_amount")

  deposit    Deposit    @relation(fields: [depositId], references: [id], onDelete: Cascade)
  wasteType  WasteType  @relation(fields: [wasteTypeId], references: [id], onDelete: Restrict)
  wastePrice WastePrice @relation(fields: [wastePriceId], references: [id], onDelete: Restrict)

  @@unique([depositId, wasteTypeId])
  @@index([depositId])
  @@index([wasteTypeId])
  @@map("deposit_items")
}

model BalanceLedger {
  id           String          @id @default(uuid()) @db.Uuid
  nasabahId    String          @map("nasabah_id") @db.Uuid
  direction    LedgerDirection
  amount       BigInt
  balanceAfter BigInt          @map("balance_after")
  refType      LedgerRefType   @map("ref_type")
  refId        String          @map("ref_id") @db.Uuid
  description  String          @db.VarChar(200)
  createdBy    String          @map("created_by") @db.Uuid
  createdAt    DateTime        @default(now()) @map("created_at") @db.Timestamptz

  nasabah User @relation(fields: [nasabahId], references: [id], onDelete: Restrict)

  @@unique([refType, refId])
  @@index([nasabahId, createdAt(sort: Desc)])
  @@map("balance_ledger")
}

model Withdrawal {
  id              String           @id @default(uuid()) @db.Uuid
  code            String           @unique @db.VarChar(24)
  nasabahId       String           @map("nasabah_id") @db.Uuid
  amount          BigInt
  method          WithdrawalMethod @default(CASH)
  bankAccount     String?          @map("bank_account") @db.VarChar(80)
  status          WithdrawalStatus @default(PENDING)
  note            String?          @db.VarChar(300)
  rejectionReason String?          @map("rejection_reason") @db.VarChar(300)
  requestedAt     DateTime         @default(now()) @map("requested_at") @db.Timestamptz
  reviewedBy      String?          @map("reviewed_by") @db.Uuid
  reviewedAt      DateTime?        @map("reviewed_at") @db.Timestamptz
  paidBy          String?          @map("paid_by") @db.Uuid
  paidAt          DateTime?        @map("paid_at") @db.Timestamptz

  nasabah  User  @relation("WithdrawalNasabah", fields: [nasabahId], references: [id], onDelete: Restrict)
  reviewer User? @relation("WithdrawalReviewer", fields: [reviewedBy], references: [id], onDelete: SetNull)

  @@index([nasabahId, requestedAt(sort: Desc)])
  @@index([status])
  @@map("withdrawals")
}

model RefreshToken {
  id           String    @id @default(uuid()) @db.Uuid
  userId       String    @map("user_id") @db.Uuid
  tokenHash    String    @unique @map("token_hash")
  expiresAt    DateTime  @map("expires_at") @db.Timestamptz
  revokedAt    DateTime? @map("revoked_at") @db.Timestamptz
  replacedById String?   @map("replaced_by_id") @db.Uuid
  createdAt    DateTime  @default(now()) @map("created_at") @db.Timestamptz

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("refresh_tokens")
}
```

### 6.6 Seed data

- 1 admin (`admin@banksampah.id`), 2 petugas, 6 nasabah (satu `INACTIVE` untuk uji 403).
- 8 jenis sampah dengan kategori berbeda.
- 1–2 riwayat harga per jenis (harga lama & harga berlaku hari ini).
- 20 setoran tersebar 60 hari terakhir, termasuk 1 `VOID`.
- 8 penarikan dengan variasi status.
- Semua akun uji memakai password yang sama dari env `SEED_PASSWORD`.

---

## 7. Rancangan REST API

### 7.1 Konvensi umum

- Prefix: `/api/v1`.
- Autentikasi: cookie `access_token` (httpOnly). Alternatif `Authorization: Bearer <token>` untuk tooling.
- Sukses tunggal: `{ "data": { ... } }`; sukses daftar: `{ "data": [...], "meta": { page, limit, total, totalPages } }`.
- Galat: `{ "error": { "code", "message", "details?" } }`.
- Pagination **offset** (`page`, `limit`) karena dataset kecil–menengah, kebutuhan lompat halaman di UI, dan total mudah dihitung. Cursor disiapkan untuk `/me/ledger` bila volume tumbuh.
- `limit` default 10, maks 100. `sort` whitelist per endpoint, prefix `-` = desc.
- Tanggal: ISO 8601 UTC. Uang: integer rupiah. Berat: integer gram.
- Semua endpoint mutasi memakai `validate()` (Zod) dan `authorize()`.

### 7.2 Daftar endpoint

| No | Method | Path | Deskripsi | Peran | Param/Body | Sukses | Galat |
|---|---|---|---|---|---|---|---|
| 1 | GET | `/health` | Cek status API & DB | Publik | — | 200 | 503 |
| 2 | POST | `/auth/register` | Registrasi nasabah + akun saldo | Publik | name, email, phone?, password, address?, rt?, rw? | 201 | 400, 409, 429 |
| 3 | POST | `/auth/login` | Login, set cookie access+refresh | Publik | email, password | 200 | 400, 401, 429 |
| 4 | POST | `/auth/refresh` | Rotasi refresh token | Publik (cookie) | — | 200 | 401 |
| 5 | POST | `/auth/logout` | Cabut refresh token, hapus cookie | Semua | — | 204 | 401 |
| 6 | GET | `/auth/me` | Profil + peran + saldo ringkas | Semua | — | 200 | 401 |
| 7 | GET | `/users` | Daftar pengguna (filter role/status/q) | Admin | page, limit, sort, q, role, status | 200 | 401, 403 |
| 8 | GET | `/users/:id` | Detail pengguna | Admin | — | 200 | 401, 403, 404 |
| 9 | PATCH | `/users/:id` | Ubah nama/telepon/alamat/role/status | Admin | body parsial | 200 | 400, 403, 404, 409 |
| 10 | GET | `/waste-types` | Daftar jenis sampah (filter q, category, isActive) | Semua | page, limit, sort, q, category, isActive | 200 | 401 |
| 11 | POST | `/waste-types` | Tambah jenis sampah | Admin | code, name, category, unit? | 201 | 400, 403, 409 |
| 12 | GET | `/waste-types/:id` | Detail + harga aktif | Semua | — | 200 | 401, 404 |
| 13 | PATCH | `/waste-types/:id` | Ubah jenis / aktif-nonaktif | Admin | body parsial | 200 | 400, 403, 404, 409 |
| 14 | GET | `/waste-types/:id/prices` | Riwayat harga | Semua | page, limit, sort | 200 | 401, 404 |
| 15 | POST | `/waste-types/:id/prices` | Tambah harga berlaku | Admin | pricePerKg, effectiveFrom | 201 | 400, 403, 404, 409 |
| 16 | GET | `/deposits` | Daftar setoran (scope per peran) | Admin, Petugas, Nasabah | page, limit, sort, nasabahId, wasteTypeId, status, from, to, q | 200 | 401, 403 |
| 17 | POST | `/deposits` | Catat setoran multi-item | Admin, Petugas | nasabahId, depositedAt?, note?, items[] | 201 | 400, 403, 404, 409, 422 |
| 18 | GET | `/deposits/:id` | Detail setoran + item | Scoped | — | 200 | 401, 403, 404 |
| 19 | POST | `/deposits/:id/void` | Void setoran + debit balik | Admin; Petugas (miliknya ≤24 jam) | reason | 200 | 401, 403, 404, 409, 422 |
| 20 | GET | `/withdrawals` | Daftar penarikan (scope per peran) | Admin, Petugas, Nasabah | page, limit, sort, status, nasabahId, from, to | 200 | 401, 403 |
| 21 | POST | `/withdrawals` | Ajukan penarikan (hold saldo) | Nasabah | amount, method, bankAccount?, note? | 201 | 400, 401, 409, 422 |
| 22 | GET | `/withdrawals/:id` | Detail penarikan | Scoped | — | 200 | 401, 403, 404 |
| 23 | POST | `/withdrawals/:id/approve` | Setujui pengajuan | Admin, Petugas | — | 200 | 401, 403, 404, 409 |
| 24 | POST | `/withdrawals/:id/reject` | Tolak + refund saldo | Admin, Petugas | reason | 200 | 400, 403, 404, 409 |
| 25 | POST | `/withdrawals/:id/pay` | Tandai sudah dibayar | Admin, Petugas | method?, note? | 200 | 401, 403, 404, 409 |
| 26 | POST | `/withdrawals/:id/cancel` | Batalkan pengajuan sendiri | Nasabah (pemilik) | — | 200 | 401, 403, 404, 409 |
| 27 | GET | `/me/balance` | Saldo terkini | Semua | — | 200 | 401 |
| 28 | GET | `/me/ledger` | Mutasi saldo sendiri | Nasabah | page, limit, from, to | 200 | 401 |
| 29 | GET | `/reports/summary` | Total berat, nilai, jumlah setoran, penarikan | Admin | from, to | 200 | 400, 401, 403 |
| 30 | GET | `/reports/waste-types` | Rekap per jenis sampah | Admin | from, to, sort | 200 | 400, 401, 403 |

### 7.3 Contoh request/response

**POST `/api/v1/deposits`**

```json
{
  "nasabahId": "6f1c2f7e-3c2a-4a49-9f3e-2b1a7c9d0e11",
  "depositedAt": "2026-11-25T09:30:00Z",
  "note": "Setoran rutin RT 04",
  "items": [
    { "wasteTypeId": "a1b2c3d4-0000-4000-8000-000000000001", "weightGram": 2500 },
    { "wasteTypeId": "a1b2c3d4-0000-4000-8000-000000000002", "weightGram": 1200 }
  ]
}
```

```json
{
  "data": {
    "id": "b9e0...",
    "code": "DEP-20261125-0007",
    "nasabah": { "id": "6f1c...", "name": "Siti Aminah", "memberCode": "BS-2026-0003" },
    "officer": { "id": "aa11...", "name": "Budi" },
    "totalWeightGram": 3700,
    "totalAmount": 61500,
    "status": "CONFIRMED",
    "depositedAt": "2026-11-25T09:30:00.000Z",
    "items": [
      { "wasteType": "Botol PET", "weightGram": 2500, "unitPricePerKg": 4500, "subtotalAmount": 11250 },
      { "wasteType": "Kardus", "weightGram": 1200, "unitPricePerKg": 2500, "subtotalAmount": 3000 }
    ],
    "balanceAfter": 61500
  }
}
```

**GET `/api/v1/deposits?page=1&limit=10&sort=-depositedAt&status=CONFIRMED&from=2026-11-01`**

```json
{
  "data": [ { "id": "...", "code": "DEP-20261125-0007", "totalAmount": 61500 } ],
  "meta": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 }
}
```

### 7.4 Skema Zod

```ts
// packages/shared/src/schemas/deposit.ts
import { z } from 'zod';

export const createDepositSchema = z.object({
  nasabahId: z.string().uuid(),
  depositedAt: z.string().datetime().optional(),
  note: z.string().max(500).optional(),
  items: z
    .array(
      z.object({
        wasteTypeId: z.string().uuid(),
        weightGram: z.number().int().min(100).max(500_000),
      }),
    )
    .min(1)
    .max(20)
    .refine(
      (items) => new Set(items.map((i) => i.wasteTypeId)).size === items.length,
      { message: 'Jenis sampah tidak boleh duplikat dalam satu setoran' },
    ),
});
export type CreateDepositInput = z.infer<typeof createDepositSchema>;

export const listDepositsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    sort: z
      .enum(['depositedAt', '-depositedAt', 'totalAmount', '-totalAmount'])
      .default('-depositedAt'),
    q: z.string().trim().max(80).optional(),
    nasabahId: z.string().uuid().optional(),
    wasteTypeId: z.string().uuid().optional(),
    status: z.enum(['CONFIRMED', 'VOID']).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: 'Rentang tanggal tidak valid',
    path: ['from'],
  });
export type ListDepositsQuery = z.infer<typeof listDepositsQuerySchema>;
```

### 7.5 OpenAPI 3.1 (2 endpoint)

```yaml
openapi: 3.1.0
info:
  title: Bank Sampah Digital API
  version: 1.0.0
servers:
  - url: /api/v1
security:
  - cookieAuth: []
components:
  securitySchemes:
    cookieAuth:
      type: apiKey
      in: cookie
      name: access_token
  schemas:
    Error:
      type: object
      required: [error]
      properties:
        error:
          type: object
          required: [code, message]
          properties:
            code: { type: string, example: VALIDATION_ERROR }
            message: { type: string }
            details:
              type: array
              items:
                type: object
                properties:
                  path: { type: string }
                  message: { type: string }
  parameters:
    Page:
      name: page
      in: query
      schema: { type: integer, minimum: 1, default: 1 }
    Limit:
      name: limit
      in: query
      schema: { type: integer, minimum: 1, maximum: 100, default: 10 }
paths:
  /deposits:
    get:
      summary: Daftar setoran
      parameters:
        - $ref: '#/components/parameters/Page'
        - $ref: '#/components/parameters/Limit'
        - name: status
          in: query
          schema: { type: string, enum: [CONFIRMED, VOID] }
        - name: from
          in: query
          schema: { type: string, format: date }
      responses:
        '200':
          description: Berhasil
          content:
            application/json:
              schema:
                type: object
                required: [data, meta]
                properties:
                  data: { type: array, items: { type: object } }
                  meta:
                    type: object
                    properties:
                      page: { type: integer }
                      limit: { type: integer }
                      total: { type: integer }
                      totalPages: { type: integer }
        '401':
          description: Tidak terautentikasi
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Error' }
    post:
      summary: Catat setoran baru
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [nasabahId, items]
              properties:
                nasabahId: { type: string, format: uuid }
                depositedAt: { type: string, format: date-time }
                note: { type: string, maxLength: 500 }
                items:
                  type: array
                  minItems: 1
                  maxItems: 20
                  items:
                    type: object
                    required: [wasteTypeId, weightGram]
                    properties:
                      wasteTypeId: { type: string, format: uuid }
                      weightGram: { type: integer, minimum: 100, maximum: 500000 }
      responses:
        '201':
          description: Setoran tercatat
        '400':
          description: Validasi gagal
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Error' }
        '403':
          description: Peran tidak diizinkan
```

---

## 8. Rancangan Keamanan

### 8.1 Alur registrasi

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as Express
  participant D as PostgreSQL
  U->>A: POST /auth/register {name,email,password}
  A->>A: validasi Zod + cek email unik
  A->>A: bcrypt.hash(password, 12)
  A->>D: BEGIN; INSERT users (role NASABAH, member_code); INSERT member_accounts; INSERT refresh_tokens; COMMIT
  A-->>U: 201 + Set-Cookie access_token, refresh_token
```

### 8.2 Alur login

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as Express
  participant D as PostgreSQL
  U->>A: POST /auth/login {email,password}
  A->>D: SELECT user + status
  A->>A: bcrypt.compare; jika gagal → 401 (pesan generik)
  A->>A: buat access JWT (15m) + refresh JWT (7d, jti)
  A->>D: INSERT refresh_tokens (sha256(token), expires_at)
  A-->>U: 200 + Set-Cookie httpOnly access & refresh
```

### 8.3 Alur refresh & rotasi

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as Express
  participant D as PostgreSQL
  U->>A: POST /auth/refresh (cookie refresh_token)
  A->>A: verifikasi signature + exp
  A->>D: cari sha256(token), cek revoked_at IS NULL & expires_at
  alt token tidak dikenal / sudah dipakai
    A->>D: revoke seluruh token user (indikasi pencurian)
    A-->>U: 401
  else valid
    A->>D: revoke token lama, INSERT token baru (replaced_by_id)
    A-->>U: 200 + cookie access & refresh baru
  end
```

### 8.4 Parameter keamanan

| Komponen | Keputusan |
|---|---|
| Password hash | bcrypt, **cost factor 12**; panjang min 8, wajib huruf + angka |
| Access token | JWT HS256, TTL **15 menit**, payload: `sub`, `role`, `jti`, `iat`, `exp` (tanpa data sensitif) |
| Refresh token | JWT HS256, TTL **7 hari**, disimpan sebagai SHA-256 di `refresh_tokens` |
| Rotasi | Setiap refresh menerbitkan token baru & mencabut yang lama; reuse token lama → cabut semua sesi user |
| Cookie | `access_token`: httpOnly, Secure (prod), SameSite=Lax, Path=/, Max-Age 900. `refresh_token`: httpOnly, Secure, SameSite=Lax, Path=/api/v1/auth, Max-Age 7d |
| CSRF | SameSite=Lax + cek header `Origin` pada request mutasi; tanpa token CSRF terpisah karena API dipakai same-origin |
| Otorisasi | `authenticate` → `authorize(...roles)` → cek kepemilikan di service (bukan di controller) |
| Helmet | aktif, CSP dasar untuk API, `x-powered-by` dimatikan |
| CORS | whitelist `CORS_ORIGIN` (dipisah koma), `credentials: true`, metode terbatas |
| Rate limit | global 300 req/15 mnt/IP; `/auth/login` 5/15 mnt per IP+email; `/auth/register` 3/jam/IP; `deposits` & `withdrawals` 60/mnt/user |
| Logging | pino, redaksi `authorization`, `cookie`, `password`; request id |
| Input | semua body/query/params lewat Zod; batas `express.json({ limit: '100kb' })` |
| DB | kredensial via env, user DB non-superuser, backup harian |

### 8.5 OWASP Top 10:2021

| No | Risiko | Kategori | Mitigasi |
|---|---|---|---|
| 1 | Nasabah mengakses/mengubah setoran orang lain dengan menebak ID | A01 Broken Access Control | Cek `nasabahId === token.sub` di service; ID UUID; 404 untuk data bukan miliknya |
| 2 | Petugas mengubah harga atau memproses penarikan di luar wewenang | A01 | `authorize('ADMIN')` pada `waste-prices`, `authorize('ADMIN','PETUGAS')` pada review + audit `reviewed_by` |
| 3 | Injeksi SQL lewat filter `q`/`sort` | A03 Injection | Prisma parameterized; `sort` enum whitelist; tidak ada raw query dari input |
| 4 | Password bocor / credential stuffing | A02 & A07 | bcrypt cost 12, rate limit login, pesan galat generik, rotasi refresh + deteksi reuse |
| 5 | Manipulasi nominal setoran/penarikan (mass assignment) | A04 Insecure Design | Nominal dihitung server dari harga DB; `amount` penarikan divalidasi terhadap saldo terkunci; field sensitif tidak diterima dari body |
| 6 | XSS pada catatan/komentar | A03 | React auto-escape, tidak `dangerouslySetInnerHTML`, validasi panjang, CSP |
| 7 | CSRF pada mutasi berbasis cookie | A01 | SameSite=Lax, cek Origin, cookie httpOnly, tidak ada GET yang mengubah state |
| 8 | Kebocoran detail internal pada error | A05 Security Misconfiguration | `errorHandler` menyembunyikan stack di produksi, Helmet, CORS whitelist, secret dari env |
| 9 | Double-spend penarikan (dua request bersamaan) | A04 | Hold saldo saat pengajuan, `SELECT ... FOR UPDATE` + `CHECK balance >= 0`, unique `(ref_type, ref_id)` |
| 10 | Tracking/penyalahgunaan data pribadi warga | A08 & UU PDP | Minimasi data, akses berbasis peran, retensi & hak hapus via nonaktifkan akun, log akses admin |

---

## 9. Rancangan Frontend

### 9.1 Halaman

| No | Route | Peran | Isi | Rendering |
|---|---|---|---|---|
| 1 | `/login` | Publik | form email+password, galat generik | CSR |
| 2 | `/register` | Publik | form nasabah + validasi | CSR |
| 3 | `/dashboard` | Semua | kartu ringkasan sesuai peran (saldo, setoran bulan ini, antrean review) | SSR |
| 4 | `/waste-types` | Semua | tabel + cari + filter kategori/aktif + pagination | SSR |
| 5 | `/waste-types/new`, `/waste-types/[id]/edit` | Admin | form jenis sampah | CSR |
| 6 | `/waste-types/[id]` | Semua | detail + riwayat harga + form harga baru (admin) | SSR |
| 7 | `/deposits` | Admin/Petugas (semua), Nasabah (miliknya) | tabel + filter tanggal/jenis/status + pagination | SSR |
| 8 | `/deposits/new` | Admin/Petugas | cari nasabah, baris item dinamis, total live, konfirmasi | CSR |
| 9 | `/deposits/[id]` | Scoped | detail item, tombol void (sesuai izin) | SSR |
| 10 | `/withdrawals` | Semua (scoped) | tabel + tab status; aksi approve/reject/pay | SSR + aksi client |
| 11 | `/withdrawals/new` | Nasabah | form nominal + metode + rekening, cek saldo | CSR |
| 12 | `/users` | Admin | tabel pengguna + filter peran/status + aktif/nonaktif | SSR |
| 13 | `/reports` | Admin | filter periode, ringkasan, grafik per jenis | SSR + client filter |
| 14 | `/profile` | Semua | data akun, ubah telepon/alamat, ganti password | CSR |

### 9.2 Komponen & pola

- `AppShell`: sidebar per peran, indikator saldo untuk nasabah.
- `DataTable`: server-side pagination/sort/filter lewat query string; state di URL (`useSearchParams`).
- `MoneyInput` (kg → gram) dan `CurrencyText` (`Intl.NumberFormat('id-ID')`).
- `DepositItemEditor`: baris dinamis, pilih jenis dari `/waste-types?isActive=true`, tampilkan harga aktif & subtotal live.
- `StatusBadge` untuk status deposit/penarikan.
- Form: React Hook Form + `zodResolver` memakai skema dari `packages/shared`.
- Mutasi: `fetch` dengan `credentials: 'include'`; setelah sukses `router.refresh()` (SSR) atau invalidate query.
- Penanganan galat: 400 → pesan per field dari `details`, 401 → redirect login, 403 → halaman "tidak berhak", 409 → toast konflik.

### 9.3 Mockup minimum (untuk dokumen UTS)

1. Login/registrasi.
2. Dashboard nasabah (saldo + riwayat singkat) dan dashboard petugas (form cepat + antrean).
3. Daftar setoran dengan cari/filter/pagination.
4. Form catat setoran + pesan galat validasi.
5. Detail setoran + tombol void.
6. Form pengajuan penarikan + konfirmasi.
7. Halaman laporan admin.

---

## 10. Kebutuhan Non-Fungsional (target terukur)

| ID | Kategori | Target |
|---|---|---|
| NFR-01 | Performa | p95 respons API ≤ 500 ms pada 100 pengguna aktif bersamaan (dataset 50k setoran) |
| NFR-02 | Performa web | LCP ≤ 2,5 s pada 4G, halaman daftar ≤ 1,5 s TTFB |
| NFR-03 | Keamanan | Semua endpoint non-publik butuh token; password bcrypt cost 12; 0 temuan high pada `npm audit` |
| NFR-04 | Ketersediaan | 99,5% per bulan; healthcheck `/health` tiap 30 s |
| NFR-05 | Konsistensi data | 0 saldo negatif; setiap mutasi saldo punya tepat 1 baris ledger |
| NFR-06 | Kompatibilitas | Chrome/Edge/Firefox/Safari 2 versi terakhir; responsif ≥ 360 px |
| NFR-07 | Pemeliharaan | TypeScript strict, coverage service ≥ 70%, lint 0 error |
| NFR-08 | Privasi (UU PDP) | Data pribadi minimal (nama, kontak, alamat), akses berbasis peran, retensi 5 tahun lalu anonimisasi |
| NFR-09 | Audit | Semua mutasi menyimpan `created_by`/`paid_by`/`voided_by` + timestamp |

---

## 11. Rencana Kerja (7 Hari)

| Hari | Fokus | Keluaran |
|---|---|---|
| 1 | Fondasi (P1–P2) | Monorepo pnpm, `api/` Express berlapis, `web/` Next.js, env tervalidasi, `/health`, Docker Compose Postgres |
| 2 | Data (P3) | `schema.prisma` lengkap, migrasi awal, seed, Prisma client, utilitas error & pagination |
| 3 | Master data (P4) | CRUD `waste-types` + `waste-prices`, Zod, RBAC admin, halaman daftar/form |
| 4 | Autentikasi (P6) | Register/login/refresh/logout, cookie, middleware auth/authorize, halaman login/register, guard |
| 5 | Transaksi inti (P4) | `deposits` (create/list/detail/void) + ledger + saldo, `withdrawals` (ajukan/review/pay), halaman terkait |
| 6 | Pelaporan & kualitas (P5) | `/reports/*`, pagination/sort/filter konsisten, OpenAPI 2 endpoint, index tuning, uji integrasi |
| 7 | Pengerasan & rilis | Helmet/CORS/rate limit, uji 10 kasus, perbaikan bug, README, Docker build, dokumentasi env |

**Urutan dependensi:** env & DB → skema → auth → master data → transaksi → laporan → hardening.

---

## 12. Rencana Pengujian

### 12.1 Level

- **Unit (Vitest):** kalkulasi `subtotal`, pembulatan, validasi transisi status, generator kode dokumen.
- **Integrasi API (Vitest + Supertest):** DB uji terpisah (`DATABASE_URL_TEST`), reset via migrasi + seed minimal.
- **E2E (opsional, Playwright):** login nasabah → lihat saldo → ajukan penarikan → admin bayar.

### 12.2 Kasus uji API wajib

| ID | Skenario | Jenis | Input | Harapan |
|---|---|---|---|---|
| TC-01 | Petugas mencatat setoran valid 2 item | Sukses | token petugas, body valid | 201, saldo naik, 1 ledger CREDIT |
| TC-02 | Setoran dengan berat 0 / item kosong | Validasi gagal | `items: []`, `weightGram: 0` | 400 + `details` |
| TC-03 | Akses `/deposits` tanpa token | Tanpa token | — | 401 |
| TC-04 | Nasabah memanggil `POST /waste-types` | Peran salah | token nasabah | 403 |
| TC-05 | Nasabah membaca setoran milik nasabah lain | Milik orang lain | token nasabah A, id setoran B | 404 |
| TC-06 | Registrasi email yang sudah terdaftar | Duplikat | email sama | 409 |
| TC-07 | Penarikan melebihi saldo | Aturan bisnis | amount > saldo | 422, saldo tidak berubah |
| TC-08 | Dua penarikan bersamaan melebihi saldo | Race condition | 2 request paralel | satu 201, satu 422/409, saldo ≥ 0 |
| TC-09 | Void setoran yang sudah membuat saldo terpakai | Aturan bisnis | void setelah penarikan | 409, status tetap CONFIRMED |
| TC-10 | Refresh token dipakai dua kali | Keamanan | refresh token lama | 401 + semua sesi user dicabut |
| TC-11 | Petugas void setoran milik petugas lain | Kepemilikan | token petugas B | 403 |
| TC-12 | Filter daftar dengan `sort=password` | Whitelist | query tidak sah | 400 |

### 12.3 Definition of Done pengujian

Semua TC-01…TC-12 lulus di CI; `typecheck` dan `lint` bersih; coverage service ≥ 70%.

---

## 13. Deployment & Konfigurasi

### 13.1 Environment

```env
# api
NODE_ENV=development
PORT=4000
DATABASE_URL=postgresql://banksampah:secret@localhost:5432/banksampah?schema=public
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d
BCRYPT_COST=12
CORS_ORIGIN=http://localhost:3000
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=300

# web
NEXT_PUBLIC_API_BASE_URL=/api/v1
API_INTERNAL_URL=http://localhost:4000/api/v1
SEED_PASSWORD=Password123
```

### 13.2 Docker Compose (ringkas)

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: banksampah
      POSTGRES_PASSWORD: secret
      POSTGRES_DB: banksampah
    volumes: [dbdata:/var/lib/postgresql/data]
    ports: ['5432:5432']
  api:
    build: ./api
    env_file: .env
    depends_on: [db]
    ports: ['4000:4000']
  web:
    build: ./web
    env_file: .env
    depends_on: [api]
    ports: ['3000:3000']
volumes:
  dbdata:
```

Produksi: Nginx/Caddy sebagai reverse proxy — `/` → `web:3000`, `/api/v1` → `api:4000`; cookie same-origin, TLS dari proxy.

### 13.3 Skrip

```bash
pnpm install
pnpm --filter api prisma migrate dev
pnpm --filter api prisma db seed
pnpm --filter api dev        # http://localhost:4000
pnpm --filter web dev        # http://localhost:3000
pnpm test                    # unit + integrasi
pnpm typecheck && pnpm lint
```

### 13.4 CI (GitHub Actions)

`install → lint → typecheck → prisma migrate deploy (DB service) → test → build api & web`.

---

## 14. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Perhitungan saldo tidak konsisten karena update di luar transaksi | Data finansial salah | Semua mutasi lewat service + `$transaction`; unique ledger; uji race condition |
| Perubahan harga memengaruhi laporan lama | Laporan tidak akurat | Snapshot `unit_price_per_kg` & `subtotal` di `deposit_items` |
| Double-spend penarikan | Kerugian finansial | Hold saldo saat pengajuan + row lock + CHECK balance ≥ 0 |
| Scope creep (payment gateway, mobile app) | Tidak selesai tepat waktu | Out of scope ditulis eksplisit di Bab 1 |
| Dataset uji tidak realistis | Bug pagination/performance | Seed 20+ setoran & 8 jenis; uji pagination batas |
| Cookie cross-origin di dev | Login gagal | Proxy `/api/v1` via Next rewrites / Nginx same-origin |
| Kehilangan data | Operasional berhenti | Backup harian `pg_dump`, retensi 7 hari |

---

## 15. Checklist Akhir (Definition of Done Proyek)

- [ ] Monorepo berjalan dengan satu perintah; `.env.example` lengkap.
- [ ] Migrasi + seed reproducible dari DB kosong.
- [ ] Semua endpoint Bab 7 terimplementasi dan terdaftar di `docs/openapi.yaml`.
- [ ] RBAC + ownership teruji (TC-03, TC-04, TC-05, TC-11).
- [ ] Saldo selalu = Σ CREDIT − Σ DEBIT; tidak pernah negatif.
- [ ] Setiap setoran/penarikan punya jejak `created_by`/`reviewed_by`/`paid_by`.
- [ ] Halaman Bab 9 tersedia dan responsif; form menampilkan galat validasi.
- [ ] TC-01…TC-12 lulus; lint & typecheck bersih.
- [ ] README berisi cara jalan, akun seed, dan daftar peran.
- [ ] (Untuk UTS) Dokumen A–H diturunkan dari PLAN ini dan konsisten dengan ERD/endpoint.
