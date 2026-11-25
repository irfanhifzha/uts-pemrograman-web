# TODO — Panduan Eksekusi Agent: Bank Sampah Digital

**Sumber kebenaran:** `PLAN.md` (arsitektur, skema, endpoint, aturan bisnis).
**Dokumen ini:** daftar task yang dapat dieksekusi agent, berurutan, dengan kriteria terima dan perintah verifikasi.

> **Aturan utama untuk agent:** baca `PLAN.md` sebelum mulai. Jangan mengubah keputusan arsitektur, nama endpoint, nama tabel, atau format respons tanpa memperbarui `PLAN.md` lebih dulu. Jangan menandai task selesai tanpa menjalankan perintah verifikasinya dan melihat hasilnya.

---

## 0. Cara Kerja

### 0.1 Status task

| Simbol | Arti |
|---|---|
| `[ ]` | belum dikerjakan |
| `[~]` | sedang dikerjakan (ubah manual saat mulai) |
| `[x]` | selesai + verifikasi lulus |
| `[!]` | terblokir — tulis alasannya di bawah task |

### 0.2 Aturan kerja agent

1. **Kerjakan berurutan per fase.** Fase berikutnya bergantung pada fase sebelumnya (lihat 0.3).
2. **Satu task = satu unit perubahan yang bisa diverifikasi.** Jangan gabungkan dua task besar dalam satu langkah tanpa verifikasi.
3. **Selalu jalankan `typecheck` + `lint`** untuk paket yang disentuh sebelum menandai task selesai.
4. **Jangan commit** `.env`, `node_modules`, atau artefak build. `.gitignore` dibuat di T-004.
5. **Jangan menambah dependency** di luar daftar PLAN Bab 5.6 tanpa alasan tertulis.
6. **Uang = integer rupiah (BigInt di DB), berat = integer gram.** Jangan pernah memakai `float`/`number` desimal untuk uang.
7. **Semua mutasi saldo wajib di dalam `prisma.$transaction`** dan menulis tepat satu baris `balance_ledger`.
8. **Otorisasi kepemilikan di service**, bukan di controller/route. Data bukan miliknya → `404`.
9. **Format galat & sukses mengikuti PLAN Bab 7.1.** Jangan membuat format alternatif.
10. **Bahasa kode:** identifier & komentar kode dalam bahasa Inggris; pesan error yang tampil ke pengguna dalam bahasa Indonesia.
11. Setelah menyelesaikan satu fase, perbarui tabel progres di Bab 2 dokumen ini.
12. Jika menemukan kontradiksi di `PLAN.md`, catat di bagian "Catatan & Keputusan" (Bab 16) dan pilih tafsiran paling konservatif (mengikuti aturan bisnis).

### 0.3 Urutan fase & dependensi

```
F0 Fondasi ─► F1 Skema DB ─► F2 Infrastruktur API ─► F3 Auth
                                                   ├─► F4 Master data
                                                   ├─► F5 Setoran
                                                   ├─► F6 Penarikan
                                                   └─► F7 Laporan/ME
F4–F7 ─► F8 OpenAPI
F3 ─► F9 Fondasi Web ─► F10 Web master ─► F11 Web setoran ─► F12 Web penarikan ─► F13 Web admin
F1–F13 ─► F14 Pengujian ─► F15 Pengerasan ─► F16 Rilis
```

### 0.4 Kontrak lintas-fase (jangan dilanggar)

| Hal | Kontrak |
|---|---|
| Base URL API | `/api/v1` |
| Sukses objek | `{ data: {...} }` |
| Sukses daftar | `{ data: [...], meta: { page, limit, total, totalPages } }` |
| Galat | `{ error: { code, message, details? } }` |
| Kode galat | `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `BUSINESS_RULE`, `TOO_MANY_REQUESTS`, `INTERNAL_ERROR` |
| Cookie | `access_token` (15m, Path=/), `refresh_token` (7d, Path=/api/v1/auth) |
| Enum | persis seperti `schema.prisma`: `ADMIN/PETUGAS/NASABAH`, `CONFIRMED/VOID`, `PENDING/APPROVED/REJECTED/PAID/CANCELED` |
| Nama field JSON | camelCase (`totalAmount`, `weightGram`, `memberCode`) |
| Tanggal | ISO 8601 UTC |
| Skema Zod | sumber tunggal di `packages/shared/src/schemas/` |

### 0.5 Perintah dasar

```bash
pnpm install
pnpm -r typecheck
pnpm -r lint
pnpm --filter api test
pnpm --filter api prisma migrate dev
pnpm --filter api prisma db seed
pnpm --filter api dev     # :4000
pnpm --filter web dev     # :3000
```

---

## 1. Papan Progres

| Fase | Nama | Status | Catatan |
|---|---|---|---|
| F0 | Fondasi repo & tooling | `[ ]` | |
| F1 | Skema database & seed | `[ ]` | |
| F2 | Infrastruktur API | `[ ]` | |
| F3 | Autentikasi & keamanan dasar | `[ ]` | |
| F4 | Master data jenis sampah & harga | `[ ]` | |
| F5 | Setoran & ledger | `[ ]` | |
| F6 | Penarikan saldo | `[ ]` | |
| F7 | Laporan & endpoint `me` | `[ ]` | |
| F8 | OpenAPI | `[ ]` | |
| F9 | Fondasi web & auth UI | `[ ]` | |
| F10 | Web master data | `[ ]` | |
| F11 | Web setoran | `[ ]` | |
| F12 | Web penarikan | `[ ]` | |
| F13 | Web admin (users, laporan) | `[ ]` | |
| F14 | Pengujian API | `[ ]` | |
| F15 | Pengerasan & Docker | `[ ]` | |
| F16 | Verifikasi akhir & handoff | `[ ]` | |

---

## F0 — Fondasi Repo & Tooling

### T-001 — Inisialisasi monorepo pnpm
- [ ] Buat `package.json` root berisi `"private": true`, `packageManager`, dan script agregat:
  - `dev`, `build`, `typecheck` (`pnpm -r typecheck`), `lint`, `test`.
- [ ] Buat `pnpm-workspace.yaml` dengan `packages: ['api', 'web', 'packages/*']`.
- [ ] Buat `tsconfig.base.json` (strict, target ES2022, moduleResolution bundler, `paths` untuk `@banksampah/shared`).
- [ ] Buat `README.md` minimal: prasyarat, cara install, cara jalan, akun seed.

**Verifikasi:** `pnpm install` sukses dan menghasilkan `pnpm-lock.yaml`; `pnpm -r typecheck` tidak error "no projects found" (boleh belum ada paket).

### T-002 — Skeleton `api/`
- [ ] `api/package.json` dengan dependency PLAN Bab 5.6 (express, prisma, zod, jsonwebtoken, bcrypt, helmet, cors, express-rate-limit, pino, pino-http, dotenv) dan devDependency (typescript, tsx, vitest, supertest, @types/*).
- [ ] `api/tsconfig.json` extends base, `outDir dist`.
- [ ] Struktur folder kosong: `src/{config,routes,controllers,services,schemas,middlewares,utils}`, `tests/{unit,integration}`.
- [ ] `api/.env.example` sesuai PLAN Bab 13.1.

**Verifikasi:** `pnpm --filter api typecheck` lulus (boleh tanpa file sumber selain `src/server.ts` placeholder).

### T-003 — Skeleton `web/`
- [ ] Buat Next.js 14 App Router + TypeScript + Tailwind secara manual (tanpa wizard interaktif): `web/package.json`, `next.config.js` (rewrite `/api/v1/:path*` → `${API_INTERNAL_URL}/:path*`), `tsconfig.json`, `tailwind.config.ts`, `postcss.config.js`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`.
- [ ] Tambah dependency: react-hook-form, @hookform/resolvers, zod, @tanstack/react-query, recharts, clsx, tailwind-merge.

**Verifikasi:** `pnpm --filter web build` sukses dan route `/` tampil.

### T-004 — Paket bersama `packages/shared`
- [ ] `packages/shared/package.json` (name `@banksampah/shared`, main `src/index.ts`, exports per folder).
- [ ] `src/constants.ts`: enum peran/status, kode error, default pagination.
- [ ] `src/schemas/index.ts` (placeholder, diisi per fase).
- [ ] `src/types.ts`: tipe respons `ApiResponse<T>`, `Paginated<T>`, `ApiError`.

**Verifikasi:** `pnpm -r typecheck` lulus; import `@banksampah/shared` dari `api` dan `web` berhasil.

### T-005 — Tooling kualitas & git hygiene
- [ ] `.gitignore` root: `node_modules`, `dist`, `.next`, `.env*` (kecuali `.env.example`), `coverage`, `*.log`.
- [ ] ESLint + Prettier config root (flat config) dan script `lint`/`format`.
- [ ] `.editorconfig`.
- [ ] Verifikasi tidak ada file `.env` yang ter-stage.

**Verifikasi:** `git status --short` tidak memuat `node_modules` atau `.env`; `pnpm lint` jalan tanpa crash.

---

## F1 — Skema Database & Seed

### T-006 — `schema.prisma` lengkap
- [ ] Salin model dari PLAN Bab 6.5 ke `api/prisma/schema.prisma` (User, MemberAccount, WasteType, WastePrice, Deposit, DepositItem, BalanceLedger, Withdrawal, RefreshToken + semua enum).
- [ ] Pastikan semua `@@index`, `@@unique`, `@map`, dan `@db.*` sesuai PLAN Bab 6.2–6.3.
- [ ] `api/.env` lokal berisi `DATABASE_URL` (jangan commit).

**Verifikasi:** `pnpm --filter api prisma validate` sukses; `pnpm --filter api prisma format` tidak mengubah struktur relasi.

### T-007 — Migrasi awal
- [ ] Jalankan `prisma migrate dev --name init`.
- [ ] Periksa SQL migrasi: ada CHECK `balance >= 0`, unique `(ref_type, ref_id)`, unique `(deposit_id, waste_type_id)`, unique `(waste_type_id, effective_from)`.
- [ ] Jika CHECK belum ada (Prisma tidak selalu membuat CHECK dari `@db`), tambahkan lewat migrasi SQL manual: `ALTER TABLE member_accounts ADD CONSTRAINT member_accounts_balance_nonnegative CHECK (balance >= 0);` dan setara untuk kolom nominal lain.

**Verifikasi:** `prisma migrate status` = up to date; DB kosong + `migrate deploy` berhasil.

### T-008 — Seed
- [ ] `api/prisma/seed.ts`: 1 admin, 2 petugas, 6 nasabah (1 `INACTIVE`), 8 jenis sampah, riwayat harga 2 periode, 20 setoran (1 `VOID`), 8 penarikan variasi status, ledger konsisten untuk setiap setoran.
- [ ] Password dari `SEED_PASSWORD`, di-hash bcrypt cost 12.
- [ ] Seed **idempoten** (hapus/upsert berdasarkan email & kode) agar bisa dijalankan ulang.
- [ ] Daftarkan `"prisma": { "seed": "tsx prisma/seed.ts" }` di `api/package.json`.

**Verifikasi:** `prisma db seed` dua kali berturut-turut tidak error; query hitung: saldo tiap nasabah = Σ CREDIT − Σ DEBIT.

### T-009 — Prisma client singleton
- [ ] `api/src/config/prisma.ts` mengekspor satu instance `PrismaClient` (hindari hot-reload leak).
- [ ] `api/src/config/env.ts`: validasi env dengan Zod (PORT, DATABASE_URL, JWT secrets, TTL, BCRYPT_COST, CORS_ORIGIN) dan gagal cepat bila kurang.

**Verifikasi:** unit test kecil atau `tsx -e` yang mengimpor `env` dan `prisma` tanpa error; `prisma.$connect()` sukses.

---

## F2 — Infrastruktur API

### T-010 — Bootstrap Express
- [ ] `src/app.ts`: `helmet()`, `cors({ origin, credentials: true })`, `express.json({ limit: '100kb' })`, `pino-http`, mount `routes/index.ts` di `/api/v1`, `notFound`, `errorHandler`.
- [ ] `src/server.ts`: listen PORT, graceful shutdown (`SIGTERM`/`SIGINT` → `prisma.$disconnect`).
- [ ] `GET /api/v1/health` → `{ data: { status: 'ok', db: 'up' } }` (cek `SELECT 1`), 503 jika DB down.

**Verifikasi:** `curl localhost:4000/api/v1/health` → 200; matikan DB → 503 tanpa stack trace.

### T-011 — Utilitas inti
- [ ] `utils/ApiError.ts`: kelas dengan `status`, `code`, `message`, `details`.
- [ ] `middlewares/errorHandler.ts`: pemetaan sesuai PLAN Bab 5.3 (ZodError, Prisma P2002/P2025, ApiError, fallback 500 + log).
- [ ] `middlewares/validate.ts`: `validate({ body?, query?, params? })` mengganti `req.body/query/params` dengan hasil parse Zod.
- [ ] `utils/pagination.ts`: parse `page/limit`, hitung `skip/take`, bangun `meta`.
- [ ] `utils/money.ts`: `roundRupiah`, `weightToGram(kg)`, `rupiah(amount)` (to number aman), `formatRupiah`.
- [ ] `utils/documentCode.ts`: `DEP-YYYYMMDD-XXXX` / `WD-YYYYMMDD-XXXX` dari sequence harian (query count + retry P2002 maks 3×).
- [ ] `src/routes/index.ts` merangkai router per resource (placeholder dulu).

**Verifikasi:** unit test `money` (contoh: 2,5 kg × Rp4.500 = Rp11.250; 1,2 kg × Rp2.500 = Rp3.000) dan `pagination` (limit > 100 dijepit 100) lulus.

### T-012 — Autentikasi request (kerangka)
- [ ] `middlewares/auth.ts`: baca cookie `access_token` atau `Authorization: Bearer`, verifikasi JWT, isi `req.user = { id, role }`, lempar 401 bila gagal.
- [ ] `middlewares/authorize.ts`: `authorize(...roles)` → 403.
- [ ] `types/express.d.ts`: augmentasi `Request.user`.

**Verifikasi:** `pnpm --filter api typecheck` lulus; request tanpa token ke route dummy menghasilkan 401.

---

## F3 — Autentikasi & Keamanan Dasar

### T-013 — Skema Zod auth (shared)
- [ ] `packages/shared/src/schemas/auth.ts`: `registerSchema` (name 2–120, email, password min 8 + huruf + angka, phone opsional format ID, address/rt/rw opsional), `loginSchema`.
- [ ] Ekspor tipe `RegisterInput`, `LoginInput`.

**Verifikasi:** unit test: password `"abc"` gagal, `"password1"` gagal (tanpa huruf besar? ikuti aturan: min 8 + huruf + angka), email invalid gagal.

### T-014 — Register
- [ ] `POST /auth/register`: cek email unik (lowercase), hash bcrypt cost dari env, transaksi: buat User (role NASABAH, `memberCode`), MemberAccount (0), lalu terbitkan sesi (access+refresh) seperti login.
- [ ] `memberCode`: `BS-{tahun}-{urut 4 digit}`, unik, retry bila bentrok.
- [ ] Response 201 `{ data: { user: {id,name,email,role,memberCode}, balance: 0 } }`; set cookie.
- [ ] Galat: 400 validasi, 409 email terdaftar, 429 rate limit.

**Verifikasi:** curl register → 201 + 2 Set-Cookie; register email sama → 409; `SELECT * FROM member_accounts` bertambah 1.

### T-015 — Login, refresh, logout, me
- [ ] `utils/jwt.ts`: `signAccess(user)` (15m, payload `sub,role`), `signRefresh(user, jti)` (7d), `verify*`.
- [ ] `utils/password.ts`: `hash`, `compare`.
- [ ] `POST /auth/login`: cek user ACTIVE + `bcrypt.compare`; pesan gagal generik; simpan SHA-256 refresh + jti di `refresh_tokens`; set cookie (`httpOnly, secure=prod, sameSite=lax`; refresh path `/api/v1/auth`).
- [ ] `POST /auth/refresh`: verifikasi signature & expiry, cari hash, tolak bila revoked/expired; **reuse detection** → revoke semua token user; rotasi: revoke lama, insert baru.
- [ ] `POST /auth/logout`: revoke token aktif, clear cookie, 204.
- [ ] `GET /auth/me`: user + saldo, 200.
- [ ] Middleware dipasang di router: `auth` untuk me/logout, rate limit login 5/15m, register 3/jam.

**Verifikasi:** login → 200 + cookie; refresh 2× dengan token lama → 401 dan semua sesi tercabut; logout → cookie hilang; `/auth/me` tanpa token → 401.

### T-016 — Rate limit & origin check
- [ ] `middlewares/rateLimit.ts`: global, login, register sesuai PLAN Bab 8.4 (key login = IP+email).
- [ ] `middlewares/checkOrigin.ts`: untuk metode non-GET, wajib `Origin` ada di whitelist (kecuali request tanpa Origin dari server/tooling dengan `BYPASS_ORIGIN_CHECK=true` di dev).

**Verifikasi:** 6 login gagal beruntun → 429; POST dengan `Origin: http://evil.test` → 403.

---

## F4 — Master Data Jenis Sampah & Harga

### T-017 — Skema Zod master data
- [ ] `wasteType`: body create/update parsial (code uppercase 2–20, name 2–80, category, unit default kg), query list (`q`, `category`, `isActive`, page/limit/sort whitelist: `name`, `-name`, `createdAt`, `-createdAt`).
- [ ] `wastePrice`: body (`pricePerKg` int > 0, `effectiveFrom` date), query list.
- [ ] Semua di `packages/shared/src/schemas/`.

**Verifikasi:** unit test parse body valid & invalid; query `limit=500` dijepit.

### T-018 — Service & route waste-types
- [ ] `GET /waste-types` (semua peran): filter aktif/nonaktif, `q` ILIKE name/code, pagination.
- [ ] `POST /waste-types` (admin): 409 duplikat code/name.
- [ ] `GET /waste-types/:id`: detail + `activePrice` (harga terbaru `effective_from <= today`).
- [ ] `PATCH /waste-types/:id` (admin): parsial; soft delete via `isActive=false`.
- [ ] (Opsional sesuai PLAN) tidak ada DELETE keras.

**Verifikasi:** curl sebagai admin 201/200; sebagai petugas 403; code duplikat 409; nonaktifkan → hilang dari `?isActive=true`.

### T-019 — Service & route waste-prices
- [ ] `GET /waste-types/:id/prices`: riwayat desc, pagination.
- [ ] `POST /waste-types/:id/prices` (admin): 409 bila `(wasteTypeId, effectiveFrom)` sudah ada; 404 bila jenis tidak ada.
- [ ] `GET /waste-types/:id` memakai harga aktif untuk hari ini.

**Verifikasi:** tambah harga 2 tanggal berbeda → 201; tanggal sama → 409; harga aktif berubah sesuai tanggal.

---

## F5 — Setoran & Ledger

### T-020 — Skema Zod setoran
- [ ] `createDepositSchema` persis PLAN Bab 7.4 (1–20 item, berat 100–500.000 gram, anti duplikat jenis).
- [ ] `listDepositsQuerySchema` (page/limit/sort whitelist, `nasabahId`, `wasteTypeId`, `status`, `from`, `to`, `q`, validasi `from <= to`).
- [ ] `voidDepositSchema` (`reason` 5–300).

**Verifikasi:** unit test: `items: []` gagal; dua item jenis sama gagal; `from > to` gagal.

### T-021 — Service `createDeposit`
- [ ] Validasi nasabah ada, role NASABAH, status ACTIVE (404/422).
- [ ] Ambil harga aktif **per item** (`effective_from <= depositedAt` urut desc) — 422 bila tidak ada harga.
- [ ] Hitung `weightGram`, `subtotal = round(weightGram * pricePerKg / 1000)`, total.
- [ ] Transaksi: insert Deposit + items (snapshot `unitPricePerKg`, `subtotalAmount`, `wastePriceId`), lock/UPDATE `member_accounts balance = balance + total`, insert `balance_ledger` CREDIT (`refType DEPOSIT`).
- [ ] Kode `DEP-...` dengan retry.
- [ ] Response memuat `balanceAfter`.

**Verifikasi:** uji integrasi: saldo awal 0 → setoran total 14.250 → saldo 14.250; tepat 1 baris ledger; `deposit_items` 2 baris dengan snapshot harga.

### T-022 — List/detail/void setoran
- [ ] `GET /deposits`: admin/petugas semua; nasabah hanya `nasabahId = req.user.id`; filter `wasteTypeId` via relasi items.
- [ ] `GET /deposits/:id`: scope kepemilikan (bukan miliknya → 404), sertakan items + nasabah + officer.
- [ ] `POST /deposits/:id/void`: hanya `CONFIRMED`; admin bebas, petugas hanya `officerId = req.user.id` dan `now - depositedAt <= 24h` (selain itu 403/409); cek saldo cukup (422); transaksi debit + ledger DEBIT (`refType DEPOSIT` — gunakan `ADJUSTMENT` bila unique `(ref_type, ref_id)` bentrok dengan kredit awal; lihat Catatan 16.1) + update status.
- [ ] Mount route + `authorize`.

**Verifikasi:** nasabah lain akses detail → 404; petugas void setoran petugas lain → 403; void saat saldo tidak cukup → 422 dan tidak ada perubahan; void sukses → saldo turun, status VOID.

### T-023 — Endpoint `me`
- [ ] `GET /me/balance`: saldo dari `member_accounts`.
- [ ] `GET /me/ledger`: pagination + filter tanggal, urut `createdAt desc`.
- [ ] Pastikan nasabah tidak bisa memakai `nasabahId` query untuk membaca ledger orang lain (endpoint ini selalu memakai `req.user.id`).

**Verifikasi:** saldo `/me/balance` = Σ ledger; ledger berisi 1 baris per mutasi.

---

## F6 — Penarikan Saldo

### T-024 — Skema Zod penarikan
- [ ] `createWithdrawalSchema`: `amount` int ≥ 10.000, kelipatan 1.000, `method` enum, `bankAccount` wajib bila TRANSFER (refine), `note` max 300.
- [ ] `rejectWithdrawalSchema`: `rejectionReason` 5–300.
- [ ] `listWithdrawalsQuerySchema`: status, nasabahId, from/to, pagination.

**Verifikasi:** unit test: 9.500 gagal, 10.500 gagal (bukan kelipatan), TRANSFER tanpa rekening gagal.

### T-025 — Pengajuan (hold saldo)
- [ ] `POST /withdrawals` (nasabah): transaksi → lock `member_accounts` (`SELECT ... FOR UPDATE`), cek saldo ≥ amount (422), `UPDATE balance = balance - amount`, insert Withdrawal PENDING, insert ledger DEBIT `WITHDRAWAL_HOLD` dengan `balanceAfter`.
- [ ] Tolak bila ada penarikan PENDING lain yang membuat saldo tidak cukup (sudah otomatis tertangani karena saldo di-hold).

**Verifikasi:** uji integrasi + race: dua request paralel melebihi saldo → satu 201, satu 422; saldo akhir ≥ 0; jumlah ledger = jumlah request sukses.

### T-026 — Cancel / reject / approve / pay
- [ ] `POST /withdrawals/:id/cancel` (pemilik, status PENDING): refund saldo (lock + tambah + ledger CREDIT `WITHDRAWAL_REFUND`), status CANCELED.
- [ ] `POST /withdrawals/:id/reject` (admin/petugas, PENDING): refund + status REJECTED + `rejectionReason`.
- [ ] `POST /withdrawals/:id/approve` (admin/petugas, PENDING): status APPROVED + `reviewedBy/reviewedAt` (tanpa mutasi saldo).
- [ ] `POST /withdrawals/:id/pay` (admin/petugas, **APPROVED**): status PAID + `paidBy/paidAt`; 409 bila status salah.
- [ ] `GET /withdrawals` dan `GET /withdrawals/:id` dengan scope peran.

**Verifikasi:** cancel → saldo kembali, ledger refund; approve 2× → 409; pay sebelum approve → 409; nasabah approve → 403.

---

## F7 — Laporan

### T-027 — `/reports/summary`
- [ ] Admin only; query `from`, `to` (default bulan berjalan), validasi.
- [ ] Response: total setoran (count), total berat gram, total nilai, total penarikan PAID, jumlah nasabah aktif, saldo agregat.
- [ ] Kecualikan deposit `VOID`.

**Verifikasi:** bandingkan dengan SQL manual pada seed; nilai sama.

### T-028 — `/reports/waste-types`
- [ ] Admin only; agregasi `deposit_items` join `waste_types` untuk periode, hanya deposit CONFIRMED.
- [ ] Response: `[{ wasteTypeId, name, totalWeightGram, totalAmount, depositCount }]`, sort whitelist (`totalAmount`, `-totalAmount`, `totalWeightGram`, `-totalWeightGram`).

**Verifikasi:** total nilai laporan = total nilai `/reports/summary` untuk periode sama.

---

## F8 — OpenAPI

### T-029 — `docs/openapi.yaml`
- [ ] OpenAPI 3.1 lengkap untuk **semua endpoint F3–F7** (bukan hanya 2), memakai komponen schema bersama, `cookieAuth`, parameter page/limit, respons 200/201/400/401/403/404/409/422/429.
- [ ] Contoh body/response dari PLAN Bab 7.3.
- [ ] Sajikan via `GET /api/v1/docs` (Swagger UI statis atau `swagger-ui-express`) **hanya di non-production** atau di balik auth admin.

**Verifikasi:** validasi YAML (mis. `npx @redocly/cli lint docs/openapi.yaml`) tanpa error; jumlah path = jumlah endpoint di PLAN Bab 7.2.

---

## F9 — Fondasi Web & Auth UI

### T-030 — Klien API & sesi
- [ ] `web/src/lib/api.ts`: `apiFetch(path, init)` dengan `credentials: 'include'`, base `/api/v1`, parsing `data/meta/error`, lempar `ApiClientError` berisi `status/code/details`.
- [ ] `web/src/lib/auth.ts`: `getSession()` (server, forward cookie via `headers()`), `requireRole()`.
- [ ] `web/src/middleware.ts`: redirect ke `/login` bila tidak ada cookie `access_token` pada route `(app)`.

**Verifikasi:** `pnpm --filter web typecheck`; akses `/dashboard` tanpa cookie → redirect `/login`.

### T-031 — Halaman login & register
- [ ] `/login` dan `/register`: form React Hook Form + zodResolver dari `@banksampah/shared`; tampilkan `details` per field; tombol disabled saat submit; redirect sesuai peran.
- [ ] Layout publik sederhana (logo/nama aplikasi, tanpa sidebar).

**Verifikasi:** register → otomatis login → `/dashboard`; login password salah → pesan generik; validasi field tampil.

### T-032 — App shell & dashboard
- [ ] `(app)/layout.tsx`: sidebar menu per peran (Nasabah: Dashboard, Riwayat Setoran, Saldo, Penarikan; Petugas: + Catat Setoran, Antrean Penarikan; Admin: + Jenis Sampah, Pengguna, Laporan), header dengan nama + logout.
- [ ] `/dashboard`: SSR; kartu sesuai peran (nasabah: saldo, setoran bulan ini, penarikan pending; petugas: setoran hari ini, antrean review; admin: total nasabah, nilai setoran bulan ini).
- [ ] Komponen UI dasar: `Button`, `Input`, `Select`, `Card`, `Badge`, `Table`, `Pagination`, `EmptyState`, `Toast`.

**Verifikasi:** login 3 peran menampilkan menu berbeda; logout menghapus sesi dan kembali ke `/login`.

---

## F10 — Web Master Data

### T-033 — Daftar & detail jenis sampah
- [ ] `/waste-types`: SSR, tabel + pencarian (debounce → URL), filter kategori & status, pagination lewat query string.
- [ ] `/waste-types/[id]`: detail + harga aktif + riwayat harga; form tambah harga untuk admin.

**Verifikasi:** ubah halaman/filter mengubah URL dan data; reload mempertahankan filter.

### T-034 — Form jenis sampah
- [ ] `/waste-types/new` dan `/waste-types/[id]/edit` (admin): RHF + Zod shared, pesan galat 400 per field, 409 ditampilkan sebagai toast.
- [ ] Setelah sukses `router.push` + `router.refresh()`.

**Verifikasi:** submit kosong → galat inline; code duplikat → 409 terlihat; sukses → data muncul di daftar.

---

## F11 — Web Setoran

### T-035 — Daftar & detail setoran
- [ ] `/deposits`: SSR; scope otomatis dari API; kolom kode, tanggal, nasabah (untuk petugas/admin), total berat, total rupiah, status; filter tanggal/jenis/status; pagination.
- [ ] `/deposits/[id]`: detail item + snapshot harga + tombol void (tampil hanya jika izin).

**Verifikasi:** sebagai nasabah hanya melihat miliknya; sebagai petugas melihat semua; detail orang lain → 404 page.

### T-036 — Form catat setoran
- [ ] `/deposits/new` (admin/petugas): pencarian nasabah (autocomplete dari `/users?q=&role=NASABAH` atau endpoint khusus), editor item dinamis (tambah/hapus baris), pilih jenis dari `/waste-types?isActive=true`, tampilkan harga aktif dan subtotal live, total keseluruhan.
- [ ] Konversi kg → gram di klien, kirim integer gram.
- [ ] Konfirmasi sebelum submit; tampilkan `balanceAfter` di toast sukses.

**Verifikasi:** 2 item menghasilkan total sesuai hitungan manual; berat 0 ditolak; setelah sukses saldo nasabah di dashboard berubah.

---

## F12 — Web Penarikan

### T-037 — Pengajuan penarikan (nasabah)
- [ ] `/withdrawals/new`: tampilkan saldo, input nominal (helper text min 10.000 & kelipatan 1.000), pilih metode, rekening jika transfer, catatan; konfirmasi; tangani 422/409.
- [ ] Setelah sukses redirect ke `/withdrawals` dengan status PENDING.

**Verifikasi:** nominal > saldo → pesan galat dari server; sukses → saldo dashboard langsung berkurang (hold).

### T-038 — Daftar & aksi penarikan
- [ ] `/withdrawals`: SSR + tab status (Semua/PENDING/APPROVED/PAID/REJECTED/CANCELED); nasabah melihat miliknya, petugas/admin melihat semua.
- [ ] Aksi per baris sesuai peran & status: Cancel (nasabah, PENDING), Approve/Reject (petugas/admin, PENDING), Pay (petugas/admin, APPROVED).
- [ ] Dialog konfirmasi + alasan untuk reject; refresh data setelah mutasi.

**Verifikasi:** alur lengkap ajukan → approve → pay mengubah status dan tombol yang tersedia; reject mengembalikan saldo.

---

## F13 — Web Admin: Pengguna & Laporan

### T-039 — Manajemen pengguna
- [ ] `/users` (admin): tabel + filter peran/status + pencarian; aksi aktif/nonaktifkan dengan konfirmasi; tampilkan `memberCode` untuk nasabah.
- [ ] Cegah admin menonaktifkan dirinya sendiri (validasi klien + server).

**Verifikasi:** nonaktifkan nasabah → nasabah tidak bisa login (401/403); aktifkan kembali → bisa login.

### T-040 — Halaman laporan
- [ ] `/reports` (admin): filter periode (default bulan ini), kartu ringkasan dari `/reports/summary`, grafik batang per jenis dari `/reports/waste-types` (Recharts), tabel rekap.
- [ ] Format rupiah & berat (`Intl.NumberFormat('id-ID')`).

**Verifikasi:** ubah periode → angka berubah; total grafik = total kartu ringkasan.

---

## F14 — Pengujian API

### T-041 — Setup test
- [ ] `vitest.config.ts` untuk api; `tests/helpers/db.ts` (reset schema + seed minimal per suite), `tests/helpers/auth.ts` (buat token/cookie per peran via helper login).
- [ ] Script `test` dan `test:watch`; DB uji dari `DATABASE_URL_TEST`.

**Verifikasi:** `pnpm --filter api test` menjalankan 1 smoke test lulus.

### T-042 — Unit test
- [ ] `money` (pembulatan, konversi gram), `pagination` (clamp, meta), `documentCode` (format & retry), transisi status penarikan, validasi Zod (auth, deposit, withdrawal).

**Verifikasi:** coverage `src/utils` ≥ 80%; semua lulus.

### T-043 — Integrasi 12 kasus wajib
- [ ] Implementasikan TC-01…TC-12 dari PLAN Bab 12.2 dengan Supertest.
- [ ] Khusus TC-08 (race): `Promise.all` dua request penarikan; pastikan tidak ada saldo negatif dan hanya satu sukses.
- [ ] TC-10 reuse refresh: pakai token lama dua kali → 401 dan semua refresh token user `revokedAt != null`.

**Verifikasi:** `pnpm --filter api test` semua lulus; laporkan jumlah test & hasil di Catatan 16.

---

## F15 — Pengerasan & Docker

### T-044 — Hardening
- [ ] Pastikan Helmet, CORS whitelist, rate limit, `express.json` limit, dan origin check aktif di `app.ts`.
- [ ] Redaksi log: `authorization`, `cookie`, `password`, `token`.
- [ ] Pastikan tidak ada stack trace/ Prisma error mentah pada respons produksi.
- [ ] `npm audit`/`pnpm audit`: catat temuan; perbaiki yang high/critical.

**Verifikasi:** request dengan `Origin` tak dikenal → 403; error DB dipaksa → 500 dengan pesan generik; `pnpm audit --prod` tanpa high.

### T-045 — Docker & compose
- [ ] `api/Dockerfile` (multi-stage: deps → build → runtime non-root), `web/Dockerfile` (Next standalone).
- [ ] `docker-compose.yml` sesuai PLAN Bab 13.2 + healthcheck db & api.
- [ ] `.dockerignore` untuk kedua paket.

**Verifikasi:** `docker compose up -d --build` → `curl localhost:4000/api/v1/health` 200 dan `localhost:3000` tampil; `docker compose logs api` tanpa error.

---

## F16 — Verifikasi Akhir & Handoff

### T-046 — Uji end-to-end manual
- [ ] Dengan data seed, jalankan alur: login petugas → catat setoran nasabah → login nasabah → lihat saldo naik → ajukan penarikan → login admin → approve → pay → saldo tetap terpotong → ledger konsisten.
- [ ] Uji negatif: akses data nasabah lain (404), petugas ubah harga (403), penarikan melebihi saldo (422).

**Verifikasi:** catat langkah + hasil aktual di Catatan 16; screenshot opsional.

### T-047 — Dokumentasi
- [ ] `README.md`: prasyarat, setup env, migrasi, seed, akun demo per peran, perintah dev/test, struktur folder, tautan `docs/openapi.yaml`.
- [ ] Samakan nama resource & istilah dengan `PLAN.md`.

**Verifikasi:** orang lain bisa mengikuti README dari clone kosong sampai aplikasi jalan tanpa bertanya.

### T-048 — Audit konsistensi
- [ ] Setiap endpoint di PLAN Bab 7.2 ada di kode dan di `docs/openapi.yaml`.
- [ ] Setiap tabel di ERD ada di `schema.prisma` dan di kamus data.
- [ ] Setiap aturan kepemilikan di PLAN Bab 3.1 punya test.
- [ ] `pnpm -r typecheck`, `pnpm -r lint`, `pnpm --filter api test` lulus.

**Verifikasi:** checklist di atas dicentang dengan bukti (nama file/test), bukan asumsi.

---

## 16. Catatan & Keputusan

Isi bagian ini setiap kali agent mengambil keputusan yang tidak eksplisit di `PLAN.md`.

### 16.1 Temuan/keputusan

| Tanggal | Task | Keputusan | Alasan |
|---|---|---|---|
| | T-022 | Void setoran memakai `refType = ADJUSTMENT` untuk baris debit, karena unique `(ref_type, ref_id)` sudah dipakai kredit `DEPOSIT` | menghindari migrasi constraint; alternatifnya menambah enum `DEPOSIT_VOID` |
| | | | |

### 16.2 Blocker

| Task | Blocker | Tindakan |
|---|---|---|
| | | |

---

## 17. Ringkasan Kriteria Selesai Proyek

- [ ] Semua task F0–F16 `[x]` dengan verifikasi tercatat.
- [ ] Tidak ada TODO/FIXME menggantung di kode tanpa tiket.
- [ ] `docker compose up` dari kondisi bersih berhasil.
- [ ] 12 kasus uji API lulus.
- [ ] Alur inti (setor → saldo → tarik → bayar) berjalan di UI.
- [ ] README, `.env.example`, dan OpenAPI sinkron dengan kode.
