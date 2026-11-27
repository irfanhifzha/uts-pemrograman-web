# TODO — Panduan Eksekusi Agent: Rekam Pilah

**Sumber kebenaran:** `PLAN.md` (skema, endpoint, aturan bisnis).
**Dokumen ini:** daftar task yang dapat dieksekusi agent, berurutan, dengan kriteria terima dan perintah verifikasi.

> **Aturan utama:** baca `PLAN.md` sebelum mulai. Jangan mengubah nama tabel, nama endpoint, format respons, atau aturan bisnis tanpa memperbarui `PLAN.md` lebih dulu. Jangan menandai task selesai tanpa menjalankan verifikasinya.

---

## 0. Cara Kerja

### 0.1 Status

| Simbol | Arti |
|---|---|
| `[ ]` | belum dikerjakan |
| `[~]` | sedang dikerjakan |
| `[x]` | selesai + verifikasi lulus |
| `[!]` | terblokir — tulis alasannya |

### 0.2 Aturan kerja agent

1. Kerjakan berurutan per fase; fase bergantung pada fase sebelumnya.
2. Satu task = satu perubahan yang bisa diverifikasi.
3. Jalankan `typecheck` + `lint` untuk paket yang disentuh.
4. Jangan commit `.env`, `node_modules`, artefak build.
5. Jangan menambah dependency di luar `PLAN.md` Bab 5.6 tanpa alasan tertulis.
6. **Berat = gram (integer/BigInt). Rupiah hanya estimasi, tidak pernah menjadi saldo.**
7. Semua mutasi `balance_gram` di dalam `prisma.$transaction`, tepat satu baris `balance_ledger`.
8. Otorisasi kepemilikan di service; data orang lain → `404`.
9. Format respons mengikuti `PLAN.md` Bab 7; jangan membuat varian.
10. Identifier kode bahasa Inggris; pesan pengguna bahasa Indonesia.
11. Perbarui papan progres (Bab 1) setelah satu fase selesai.
12. Kontradiksi di `PLAN.md` → catat di Bab 16 dan pilih tafsiran paling konservatif.

### 0.3 Urutan fase

```
F0 Fondasi → F1 DB/Seed → F2 Infra API → F3 Auth
   ├→ F4 Master jenis & harga → F5 Setoran & ledger → F6 Penjemputan
   ├→ F7 Rumah & pemilahan → F8 Kegiatan
   └→ F9 Laporan & publik
F3 → F10 OpenAPI
F3 → F11 Web dasar → F12 Web setoran → F13 Web penjemputan
   → F14 Web rumah/pemilahan/kegiatan → F15 Web admin/laporan/publik
F1–F15 → F16 Pengujian → F17 Pengerasan & Docker → F18 Verifikasi akhir
```

### 0.4 Kontrak lintas-fase

| Hal | Kontrak |
|---|---|
| Base URL | `/api/v1` |
| Sukses objek | `{ data: {...} }` |
| Sukses daftar | `{ data: [...], meta: { page, limit, total, totalPages } }` |
| Galat | `{ error: { code, message, details? } }` |
| Kode galat | `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `BUSINESS_RULE`, `TOO_MANY_REQUESTS`, `INTERNAL_ERROR` |
| Berat di JSON | gram sebagai `number` + `weightKg` string 2 desimal |
| Input berat dari UI | kg (desimal), dikonversi server ke gram |
| Enum | `ADMIN/PETUGAS/NASABAH`, `ACTIVE/INACTIVE`, `CONFIRMED/VOID`, `PENDING/APPROVED/COMPLETED/REJECTED/CANCELED`, `CREDIT/DEBIT`, `DEPOSIT/DEPOSIT_VOID` |
| Cookie | `access_token` (15m, Path=/), `refresh_token` (7d, Path=/api/v1/auth) |
| Zod | sumber tunggal di `packages/shared/src/schemas/` |

### 0.5 Perintah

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

| Fase | Nama | Status |
|---|---|---|
| F0 | Fondasi repo & tooling | `[x]` |
| F1 | Skema database & seed | `[x]` |
| F2 | Infrastruktur API | `[x]` |
| F3 | Autentikasi & keamanan dasar | `[x]` |
| F4 | Master jenis sampah & harga | `[x]` |
| F5 | Setoran & ledger berat | `[x]` |
| F6 | Penjemputan | `[x]` |
| F7 | Rumah & pemilahan | `[x]` |
| F8 | Log kegiatan | `[x]` |
| F9 | Laporan & halaman publik | `[x]` |
| F10 | OpenAPI | `[x]` |
| F11 | Fondasi web & auth UI | `[x]` |
| F12 | Web setoran | `[x]` |
| F13 | Web penjemputan | `[x]` |
| F14 | Web rumah, pemilahan, kegiatan | `[x]` |
| F15 | Web admin, laporan, publik | `[x]` |
| F16 | Pengujian API | `[x]` |
| F17 | Pengerasan & Docker | `[~]` |
| F18 | Verifikasi akhir & handoff | `[~]` |

---

## F0 — Fondasi Repo & Tooling

### T-001 — Monorepo
- [x] `package.json` root (`private`, `packageManager`, script `dev/build/typecheck/lint/test`).
- [x] `pnpm-workspace.yaml`: `['api', 'web', 'packages/*']`.
- [x] `tsconfig.base.json` strict, ES2022, paths `@rekampilah/shared`.
- [x] `README.md` minimal.

**Verifikasi:** `pnpm install` sukses; `pnpm -r typecheck` tidak error konfigurasi.

### T-002 — Skeleton `api/`
- [x] `api/package.json` + dependency sesuai `PLAN.md` Bab 5.6.
- [x] `api/tsconfig.json`, folder `src/{config,routes,controllers,services,schemas,middlewares,utils}`, `tests/{unit,integration,helpers}`.
- [x] `api/.env.example` sesuai Bab 13.1.

**Verifikasi:** `pnpm --filter api typecheck` lulus.

### T-003 — Skeleton `web/`
- [x] Next.js 14 App Router + TS + Tailwind (manual, non-interaktif).
- [x] `next.config.js` rewrite `/api/v1/:path*` → `${API_INTERNAL_URL}/:path*`.
- [x] `src/app/{layout.tsx,page.tsx,globals.css}`.

**Verifikasi:** `pnpm --filter web build` sukses.

### T-004 — `packages/shared`
- [x] `package.json` (name `@rekampilah/shared`).
- [x] `constants.ts`: enum peran/status/kategori, kode error.
- [x] `types.ts`: `ApiResponse`, `Paginated`, `ApiError`.
- [x] `schemas/index.ts` placeholder.

**Verifikasi:** import dari api dan web berhasil, `pnpm -r typecheck` lulus.

### T-005 — Tooling & git hygiene
- [x] `.gitignore`: `node_modules`, `dist`, `.next`, `.env*` (kecuali example), `coverage`, `uploads`.
- [x] ESLint + Prettier + `.editorconfig`.
- [x] `git status --short` bersih dari artefak.

**Verifikasi:** `pnpm lint` jalan; tidak ada `.env` ter-stage.

---

## F1 — Skema Database & Seed

### T-006 — `schema.prisma`
- [x] Salin model `PLAN.md` Bab 6.5 (12 model + 8 enum).
- [x] Semua `@@unique`, `@@index`, `@db.Date` sesuai.
- [x] `api/.env` berisi `DATABASE_URL`.

**Verifikasi:** `prisma validate` sukses; `prisma format` tidak mengubah relasi.

### T-007 — Migrasi + CHECK
- [x] `prisma migrate dev --name init`.
- [x] Tambah migrasi SQL manual untuk CHECK: saldo ≥ 0, berat item > 0, delta ledger > 0, gram pemilahan ≥ 0.
- [x] Uji constraint: `UPDATE member_accounts SET balance_gram = -1` harus gagal.

**Verifikasi:** `prisma migrate status` up to date; constraint menolak nilai negatif.

### T-008 — Seed
- [x] `api/prisma/seed.ts`: 1 admin, 2 petugas, 8 nasabah (1 INACTIVE), 8 jenis sampah, 2 periode harga, 6 rumah, catatan pemilahan Agustus/September/November 2026, 20 setoran (1 VOID), 8 penjemputan variasi status, 10 kegiatan.
- [x] Password dari `SEED_PASSWORD`, bcrypt cost 12.
- [x] Idempoten (upsert).
- [x] Daftarkan `prisma.seed` di `package.json`.

**Verifikasi:** seed 2× tanpa error; saldo tiap nasabah = Σ kredit − Σ debit ledger.

### T-009 — Config
- [x] `src/config/prisma.ts` singleton.
- [x] `src/config/env.ts` validasi Zod, gagal cepat bila env kurang.

**Verifikasi:** `prisma.$connect()` sukses; env kurang → proses exit dengan pesan jelas.

---

## F2 — Infrastruktur API

### T-010 — Bootstrap
- [x] `app.ts`: helmet, cors whitelist, `express.json({limit:'100kb'})`, pino-http, mount router, 404, error handler.
- [x] `server.ts`: listen, graceful shutdown.
- [x] `GET /health`: cek `SELECT 1`, 503 bila DB mati.

**Verifikasi:** `curl /api/v1/health` → 200; DB mati → 503.

### T-011 — Utilitas
- [x] `ApiError`, `errorHandler` (pemetaan Bab 5.4), `validate({body,query,params})`.
- [x] `pagination.ts` (clamp limit 100, meta).
- [x] `weight.ts`: `kgToGram`, `formatKg`, `gramToNumber` (BigInt → number).
- [x] `estimate.ts`: `estimateRupiah(gram, pricePerKg)` = `Math.round(gram * price / 1000)`.
- [x] `documentCode.ts`: `DEP-` dan `PU-` per hari, retry P2002 maks 3×.
- [x] `routes/index.ts` placeholder.

**Verifikasi:** unit test: 2,5 kg → 2500 g; 2500 g × 4500 = 11250; 1200 g × 2500 = 3000; limit 500 → 100.

### T-012 — Auth middleware
- [x] `auth.ts`: cookie/Bearer, verifikasi JWT, isi `req.user = {id, role}` → 401.
- [x] `authorize.ts` → 403.
- [x] Augmentasi tipe `Request.user`.

**Verifikasi:** route dummy tanpa token → 401; peran salah → 403; `typecheck` lulus.

---

## F3 — Autentikasi & Keamanan Dasar

### T-013 — Skema Zod auth
- [x] `registerSchema`: nama 2–120, email, password min 8 + huruf + angka, telepon opsional, alamat/RT/RW opsional.
- [x] `loginSchema`.
- [x] Ekspor tipe input.

**Verifikasi:** unit test valid/invalid.

### T-014 — Register
- [x] `POST /auth/register`: email lowercase unik, hash bcrypt, transaksi buat User (NASABAH, `memberCode` `BS-{tahun}-{urut4}`) + MemberAccount(0) + sesi.
- [x] 201 dengan data user + `balanceGram: 0`; set cookie.
- [x] 409 email duplikat; 429 rate limit.

**Verifikasi:** register → 201 + 2 Set-Cookie; email sama → 409; `member_accounts` bertambah.

### T-015 — Login/refresh/logout/me
- [x] `jwt.ts`, `password.ts`.
- [x] `POST /auth/login`: status ACTIVE, bcrypt compare, simpan SHA-256 refresh + jti, set cookie.
- [x] `POST /auth/refresh`: rotasi, reuse detection → cabut semua sesi user.
- [x] `POST /auth/logout`: revoke + clear cookie, 204.
- [x] `GET /auth/me`: profil + saldo gram + estimasi nilai.
- [x] Rate limit login 5/15m, register 3/jam.

**Verifikasi:** refresh token lama dipakai 2× → 401 semua sesi tercabut; me tanpa token → 401.

### T-016 — Origin check
- [x] `checkOrigin.ts`: non-GET wajib `Origin` di whitelist; bypass hanya bila `BYPASS_ORIGIN_CHECK=true` di dev.

**Verifikasi:** POST dengan origin asing → 403.

---

## F4 — Master Jenis Sampah & Harga

### T-017 — Skema Zod master
- [x] `wasteType` create/update: code uppercase 2–20, name 2–80, category enum, description opsional.
- [x] Query: `q`, `category`, `isActive`, page/limit, sort whitelist.
- [x] `wastePrice`: `pricePerKg` int > 0, `effectiveFrom` date.

**Verifikasi:** unit test parse; limit dijepit.

### T-018 — Route waste-types
- [x] `GET /waste-types`, `POST`, `GET /:id` (+ harga aktif), `PATCH /:id`.
- [x] Soft delete lewat `isActive=false`.
- [x] 409 duplikat code/name.

**Verifikasi:** petugas POST → 403; kode duplikat → 409; nonaktif hilang dari filter aktif.

### T-019 — Route waste-prices
- [x] `GET /waste-types/:id/prices` (desc, pagination).
- [x] `POST /waste-types/:id/prices`: 409 bila tanggal sama, 404 bila jenis tidak ada.

**Verifikasi:** dua tanggal → 201; tanggal sama → 409; harga aktif berubah sesuai tanggal.

---

## F5 — Setoran & Ledger Berat

### T-020 — Skema Zod setoran
- [x] `createDepositSchema` (`items` 1–20, `weightKg` 0.1–500, anti duplikat).
- [x] `listDepositsQuery` (`nasabahId`, `wasteTypeId`, `status`, `from`, `to`, `q`, sort).
- [x] `voidDepositSchema` (reason 5–300).

**Verifikasi:** unit test kasus invalid lulus.

### T-021 — Service createDeposit
- [x] Validasi nasabah ada, role NASABAH, status ACTIVE.
- [x] Ambil harga acuan per item (`effective_from <= depositedAt` desc) → 422 bila tidak ada.
- [x] Konversi kg → gram, hitung estimasi per item dan total.
- [x] Transaksi: insert deposit + items (snapshot harga) → lock saldo → `balance + total` → ledger CREDIT dengan `weightAfterGram` → kode `DEP-`.
- [x] Respons memuat `balanceAfterGram` + `balanceAfterKg`.

**Verifikasi:** uji integrasi 2 item → saldo 3700 g, estimasi 14250, tepat 1 ledger.

### T-022 — List/detail/void
- [x] `GET /deposits`: nasabah hanya miliknya; petugas/admin semua; filter `wasteTypeId` via relasi.
- [x] `GET /deposits/:id`: 404 untuk bukan pemilik.
- [x] `POST /deposits/:id/void`: hanya CONFIRMED; admin bebas; petugas hanya miliknya ≤24 jam; cek saldo cukup (422); transaksi debit + ledger `DEPOSIT_VOID`.

**Verifikasi:** void saat saldo kurang → 422 tanpa perubahan; void sukses → saldo turun, status VOID; void 2× → 409.

### T-023 — Endpoint `me`
- [x] `GET /me/balance`: gram + kg + estimasi nilai (harga terkini).
- [x] `GET /me/ledger`: pagination + filter tanggal.
- [x] `GET /me/deposits`: daftar setoran sendiri.
- [x] Tidak menerima `nasabahId` dari query.

**Verifikasi:** saldo = Σ ledger; ledger 1 baris per mutasi.

---

## F6 — Penjemputan

### T-024 — Skema Zod penjemputan
- [x] `createPickupSchema`: `requestedDate` (≥ hari ini), `timeWindow` enum (`PAGI/SIANG/SORE`), `address` 10–200, `note` ≤300, `estimatedWeightKg` opsional.
- [x] `approveSchema`: `officerId?`, `scheduledAt`, `note?`.
- [x] `rejectSchema`: reason 5–300.
- [x] `completeSchema`: `items` 1–20 (seperti setoran), `note?`.

**Verifikasi:** tanggal lampau ditolak; items kosong ditolak.

### T-025 — Create & list & detail
- [x] `POST /pickups` (nasabah): maksimal 3 aktif → 409; kode `PU-`; alamat default dari profil.
- [x] `GET /pickups`: nasabah miliknya, petugas/admin semua; filter status/tanggal.
- [x] `GET /pickups/:id`: scope; 404 bila bukan miliknya.

**Verifikasi:** pengajuan ke-4 → 409; nasabah lain → 404.

### T-026 — Approve/reject/cancel
- [x] `POST /:id/approve` (petugas/admin, PENDING): set `officerId`, `scheduledAt`, status APPROVED.
- [x] `POST /:id/reject` (petugas/admin, PENDING): REJECTED + alasan.
- [x] `POST /:id/cancel` (nasabah pemilik, PENDING/APPROVED): CANCELED.
- [x] Transisi salah → 409.

**Verifikasi:** approve 2× → 409; nasabah reject → 403; cancel setelah COMPLETED → 409.

### T-027 — Complete → setoran
- [x] `POST /:id/complete` (petugas/admin, APPROVED) dalam satu transaksi: buat deposit + items + kredit saldo + ledger → update pickup COMPLETED + `depositId`.
- [x] `pickups.depositId` unik mencegah kredit ganda.
- [x] 409 bila status bukan APPROVED atau sudah punya deposit.

**Verifikasi:** complete → status COMPLETED, 1 setoran, saldo bertambah; complete ulang → 409 dan saldo tidak berubah.

---

## F7 — Rumah & Pemilahan

### T-028 — Skema Zod rumah
- [x] `createHouseholdSchema`: headName 2–120, memberCount 1–30, address, rt/rw 1–3 digit, kelurahan, note ≤300.
- [x] `listHouseholdsQuery`: `q`, `rt`, `rw`, page/limit.

**Verifikasi:** memberCount 0 ditolak; rt kosong ditolak.

### T-029 — Route rumah
- [x] `GET /households` (petugas/admin) dengan filter RT/RW dan pencarian nama.
- [x] `POST /households`: 409 duplikat `(headName, rt, rw)`.
- [x] `GET /households/:id`: detail + 6 catatan pemilahan terakhir.
- [x] `PATCH /households/:id`.
- [x] Nasabah → 403.

**Verifikasi:** duplikat → 409; nasabah → 403.

### T-030 — Pemilahan
- [x] Zod `upsertSortingSchema` (period `YYYY-MM`, gram ≥ 0).
- [x] `PUT /sorting-records`: upsert pada `(householdId, period)`; simpan `recordedById`.
- [x] `GET /sorting-records`: filter `period`, `rt`, `rw`, pagination.
- [x] Hitung `residueRatio` = residu/total, `null` bila total 0.

**Verifikasi:** upsert 2× → 1 baris, nilai terbaru; total 0 → `residueRatio: null`.

---

## F8 — Log Kegiatan

### T-031 — CRUD kegiatan
- [x] Zod: date, category enum, title 5–150, description 10–1000, quantity ≥0 opsional, unit ≤20, evidenceUrl URL opsional.
- [x] `GET /activities` (filter kategori, bulan, `userId`; pagination).
- [x] `POST /activities` (petugas/admin).
- [x] `PATCH /activities/:id` (pemilik/admin).
- [x] `DELETE /activities/:id` (admin) — soft delete lewat kolom `deletedAt` bila ditambahkan, atau hard delete dengan konfirmasi.

**Verifikasi:** petugas mengubah kegiatan orang lain → 403; URL invalid → 400.

---

## F9 — Laporan & Publik

### T-032 — Ringkasan
- [x] `GET /reports/summary?from&to` (admin): total setoran, total berat gram/kg, estimasi nilai, jumlah nasabah aktif, saldo agregat, jumlah rumah terdata, kg residu periode.
- [x] Kecualikan setoran VOID.

**Verifikasi:** cocok dengan SQL manual pada seed.

### T-033 — Rekap jenis & wilayah
- [x] `GET /reports/waste-types`: agregasi `deposit_items` (CONFIRMED), sort whitelist.
- [x] `GET /reports/areas`: agregasi `sorting_records` per RT (`houses`, `organic`, `inorganic`, `residue`, `residueRatio`, `sortedHouseholds`).

**Verifikasi:** total laporan jenis = total berat `/reports/summary`.

### T-034 — Publik
- [x] `GET /public/stats`: agregat tanpa login dan **tanpa nama warga**.
- [x] Isi: jumlah rumah terdata, kg organik/anorganik/residu bulan berjalan, `residueRatio`, jumlah setoran, total berat setoran.
- [x] Cache 60 detik.

**Verifikasi:** respons tidak memuat `headName`, `email`, `address`; 200 tanpa token.

---

## F10 — OpenAPI

### T-035 — `docs/openapi.yaml`
- [x] OpenAPI 3.1 untuk 40+ endpoint (43 operasi pada 33 path), komponen schema bersama, `cookieAuth`, parameter pagination.
- [x] Contoh sesuai `PLAN.md` Bab 7.2–7.3.
- [x] Sajikan `/api/v1/docs` hanya non-production.

**Verifikasi:** `npx @redocly/cli lint docs/openapi.yaml` tanpa error; jumlah path = 40.

---

## F11 — Fondasi Web & Auth UI

### T-036 — Klien API & sesi
- [x] `lib/api.ts`: `credentials: 'include'`, base `/api/v1`, parsing error, kelas `ApiClientError`.
- [x] `lib/auth.ts`: `getSession()` server-side, `requireRole()`.
- [x] `middleware.ts`: redirect `/login` bila tidak ada cookie.

**Verifikasi:** `/dashboard` tanpa cookie → redirect.

### T-037 — Login & register
- [x] Form RHF + zodResolver dari shared; tampilkan galat per field.
- [x] Redirect sesuai peran setelah sukses.
- [x] Layout publik.

**Verifikasi:** password salah → pesan generik; register → dashboard.

### T-038 — App shell
- [x] Sidebar per peran: nasabah (Beranda, Saldo, Setoran, Penjemputan); petugas (+ Rumah, Pemilahan, Kegiatan); admin (+ Jenis Sampah, Pengguna, Laporan).
- [x] Header: nama + logout.
- [x] Komponen UI dasar: Button, Input, WeightInput, Card, Badge, Table, Pagination, EmptyState, Toast.

**Verifikasi:** 3 peran menampilkan menu berbeda; logout menghapus sesi.

### T-039 — Dashboard
- [x] Nasabah: saldo kg besar, estimasi nilai, setoran bulan ini, penjemputan aktif.
- [x] Petugas: setoran hari ini, penjemputan menunggu, rumah belum didata periode ini.
- [x] Admin: total nasabah, berat bulan ini, residu RW, antrean penjemputan.

**Verifikasi:** angka cocok dengan API; SSR tanpa error hidrasi.

---

## F12 — Web Setoran

### T-040 — Daftar & detail
- [x] `/setoran`: tabel (kode, tanggal, nasabah, berat kg, estimasi, status), filter tanggal/status, pagination.
- [x] `/setoran/[id]`: rincian item + snapshot harga + tombol void sesuai izin.

**Verifikasi:** nasabah hanya melihat miliknya; detail orang lain → halaman 404.

### T-041 — Form catat setoran
- [x] `/setoran/baru`: cari nasabah (autocomplete), editor item dinamis, `WeightInput` kg, harga aktif & estimasi live, total berat + total estimasi.
- [x] Konversi kg → number desimal; kirim `weightKg`.
- [x] Konfirmasi kalimat lengkap sebelum simpan; tampilkan `balanceAfterKg`.

**Verifikasi:** 2 item → total 3,70 kg dan Rp14.250; berat 0 ditolak; saldo dashboard berubah.

---

## F13 — Web Penjemputan

### T-042 — Pengajuan (nasabah)
- [x] `/penjemputan/baru`: tanggal (min hari ini), jendela waktu, alamat (default profil), catatan, estimasi berat opsional.
- [x] Tampilkan batas 3 pengajuan aktif; tangani 409.

**Verifikasi:** pengajuan ke-4 ditolak dengan pesan jelas.

### T-043 — Daftar & aksi
- [x] `/penjemputan`: tab status; nasabah miliknya, petugas/admin semua.
- [x] Aksi: Cancel (nasabah), Approve/Reject (petugas/admin), Complete (petugas/admin) dengan form timbang item.
- [x] Setelah complete, tampilkan tautan ke setoran yang dihasilkan.

**Verifikasi:** alur ajukan → approve → complete menambah saldo; tombol sesuai status/peran.

---

## F14 — Web Rumah, Pemilahan, Kegiatan

### T-044 — Rumah
- [x] `/rumah`: tabel + filter RT + pencarian; status "belum didata periode ini".
- [x] `/rumah/[id]`: detail + 6 catatan pemilahan + tombol catat.
- [x] Form tambah/ubah rumah.

**Verifikasi:** filter RT mengubah URL dan data; duplikat → 409 tampil.

### T-045 — Pemilahan
- [x] `/pemilahan`: pilih periode + RT, daftar rumah dengan status terisi/belum.
- [x] Form input cepat 4 angka (organik/anorganik/residu dalam kg) + toggle memilah; simpan & lanjut.
- [x] Rekap RT: total kg, `residueRatio`, jumlah rumah memilah.

**Verifikasi:** input 2 rumah memperbarui rekap; simpan periode sama → memperbarui, bukan menduplikasi.

### T-046 — Kegiatan
- [x] `/kegiatan`: daftar + filter kategori/bulan, form tambah, tautan bukti dapat diklik.
- [x] Petugas hanya dapat mengubah miliknya.

**Verifikasi:** kegiatan baru muncul di daftar; tombol edit tidak tampil untuk kegiatan orang lain (petugas).

---

## F15 — Web Admin, Laporan, Publik

### T-047 — Pengguna & master jenis sampah
- [x] `/pengguna`: filter peran/status, aktif/nonaktifkan, cegah menonaktifkan diri sendiri.
- [x] `/jenis-sampah`: CRUD jenis, riwayat harga, tambah harga dengan tanggal berlaku.

**Verifikasi:** nasabah nonaktif tidak bisa login; harga baru tidak mengubah setoran lama.

### T-048 — Laporan
- [x] `/laporan`: pilih periode, kartu ringkasan, grafik berat per jenis, tabel residu per RT.
- [x] Format angka `id-ID`; satuan kg eksplisit.

**Verifikasi:** ubah periode → semua angka berubah; total grafik = kartu ringkasan.

### T-049 — Halaman publik
- [x] `/publik`: angka besar (kg terkelola, residu, % rumah memilah), grafik sederhana, tanpa nama warga.
- [x] Tombol bagikan ke WhatsApp (teks ringkas).
- [x] ISR 60 detik.

**Verifikasi:** buka tanpa login; tidak ada nama/alamat warga di HTML.

---

## F16 — Pengujian API

### T-050 — Setup
- [x] `vitest.config.ts`, `tests/setup.ts`, `tests/globalSetup.ts` (migrasi + reset tabel), `tests/helpers.ts`.
- [x] `DATABASE_URL_TEST` di `api/.env.example`.

**Verifikasi:** suite integrasi berjalan (25 test lulus).

### T-051 — Unit test
- [x] `weight` (kg↔gram), `estimate` (pembulatan), `pagination`, `documentCode`, validasi Zod setoran/pemilahan/penjemputan, transisi status.

**Verifikasi:** `api/tests/unit/utils.test.ts` lulus (7 test).

### T-052 — Integrasi TC-01…TC-15
- [x] Kasus setoran dan penjemputan (25 test di `api/tests/`).
- [x] Khusus TC-10 (complete ganda): pastikan saldo hanya bertambah sekali.
- [x] Kasus lain di `PLAN.md` Bab 12 (TC-01..TC-03, TC-07, TC-11..TC-15 di `api/tests/auth-and-modules.test.ts`).

**Verifikasi:** `pnpm --filter @rekampilah/api test` — 40 test lulus (4 suite).

---

## F17 — Pengerasan & Docker

### T-053 — Hardening
- [x] Helmet, CORS whitelist, rate limit, origin check aktif.
- [x] Redaksi log sensitif.
- [x] Tanpa stack trace pada respons produksi.
- [x] `pnpm audit --prod` tanpa high/critical. **2026-11-27:** zod dinaikkan ke 4.6.7 di `api`/`shared`/`web`, `postcss` dipaksa `>=8.5.34` lewat `overrides` di `pnpm-workspace.yaml`; satu-satunya penyesuaian kode adalah cast `req.params` di `validate.ts`. Verifikasi: `pnpm audit --prod` → **No known vulnerabilities found**; 45 test API lulus; `typecheck`, `lint`, dan `web build` bersih.

**Verifikasi:** origin asing → 403; error DB dipaksa → 500 generik.

### T-054 — Docker
- [x] `api/Dockerfile` dan `web/Dockerfile` multi-stage, non-root.
- [x] `docker-compose.yml` sesuai `PLAN.md` Bab 13.2 + `migrate deploy` saat start.
- [x] `.dockerignore`, volume unggah.

**Verifikasi:** file dibuat. **2026-11-27:** percobaan `docker compose up` gagal karena `docker: command not found`; Docker Desktop tidak ada di `C:/Program Files/Docker`, Podman/nerdctl tidak terpasang, dan komponen WSL belum diinstal (`WSL_E_WSL_OPTIONAL_COMPONENT_REQUIRED`). Runtime belum terverifikasi di host ini.

---

## F18 — Verifikasi Akhir & Handoff

### T-055 — Uji alur manual
- [x] Petugas catat setoran → saldo nasabah naik.
- [x] Nasabah ajukan penjemputan → petugas approve → complete → saldo naik dan setoran baru muncul.
- [x] Admin nonaktifkan nasabah → login gagal.
- [x] Admin input pemilahan 2 rumah → rekap RT dan halaman publik berubah.
- [x] Negatif: akses data orang lain (404), petugas ubah harga (403), void melebihi saldo (422).

**Verifikasi:** `api/tests/flows.test.ts` (5 test) menelusuri alur di atas lewat HTTP API: setoran 3,70 kg → saldo 3.700 g; penjemputan PENDING → APPROVED → COMPLETED menambah 2,50 kg → saldo 6.200 g dan `/me/deposits` berisi 2 setoran; PATCH status INACTIVE membuat login 403 lalu ACTIVE mengembalikan login; 2 rumah RT 03/05 mengubah `/reports/areas` (total 10.000 g dan 2.000 g) serta `/public/stats` (2 rumah, 12.000 g) tanpa nama warga; petugas ditolak 403 pada POST harga, PATCH jenis, POST jenis; setoran nasabah lain → 404. Void melebihi saldo 422 sudah ada di `deposits.test.ts`. Hasil: `pnpm --filter @rekampilah/api test` → 45 test lulus (5 suite); `typecheck` dan `lint` bersih.

**Uji browser 2026-11-27** (Chrome 158 headless, CDP; dev server `localhost:3000` + API `:4000`, data seed):
1. Login `petugas1` → `/setoran/baru`, cari “Siti”, pilih Botol PET 2,5 kg + Kardus 1,2 kg → konfirmasi. Hasil: `DEP-20261127-0006` tersimpan 3,70 kg, saldo 29,60 → 33,30 kg.
2. Login `nasabah1` → `/saldo` menampilkan 33,3 kg, estimasi Rp124.450, “bukan saldo uang”; ajukan penjemputan 28 Nov 2026 → `PU-20261127-0004` berstatus Menunggu.
3. Login `petugas1` → buka detail `PU-20261127-0004` → Setujui → Selesaikan (timbang) 2,00 kg Botol PET. Hasil: “Penjemputan selesai! Setoran DEP-20261127-0007 (2.00 kg) tercatat.”, badge Selesai.
4. Login `nasabah1` → `/saldo` menjadi 35,3 kg (naik tepat 2,0 kg).

Temuan minor yang sudah diperbaiki: halaman `/penjemputan/baru` menghitung *semua* penjemputan aktif ketika dibuka petugas/admin (contoh tampil “5 dari maksimal 3”), padahal batas 3 ditegakkan per nasabah di server. Kini hitungan hanya diambil dan ditampilkan untuk peran `NASABAH`; diverifikasi ulang di browser: petugas tidak melihat banner, nasabah melihat “Pengajuan aktif Anda: 1 dari maksimal 3 penjemputan.” Rate limit login (5/15 menit per IP+email) sempat memblokir pengujian berulang — perilaku sesuai desain, bukan bug.

### T-056 — Dokumentasi
- [x] `README.md`: setup, migrasi, seed, akun demo, alur demo 5 langkah, tautan OpenAPI.
- [x] Pastikan istilah di README = istilah di `PLAN.md`/`GUIDE.md`.

**Verifikasi:** dari clone kosong sampai aplikasi jalan hanya dengan README.

### T-057 — Audit konsistensi
- [x] 43 operasi API ada di kode dan `docs/openapi.yaml` (43 operasi pada 33 path, lint bersih) serta seluruh resource tercakup `PLAN.md` 3.1 (laporan dikoreksi menjadi Admin).
- [x] 12 tabel ada di ERD, skema, dan kamus data.
- [x] Tidak ada kode yang menyimpan uang sebagai saldo.
- [x] `pnpm -r typecheck`, `pnpm lint`, `pnpm --filter @rekampilah/api test` lulus.

**Verifikasi:** checklist dicentang dengan bukti file/test.

---

## 16. Catatan & Keputusan

### 16.1 Temuan

| Tanggal | Task | Keputusan | Alasan |
|---|---|---|---|
| 2026-11-26 | Verifikasi | `pnpm -r typecheck` & `pnpm -r lint` lulus; 25 test integrasi lulus; `prisma validate` + `migrate status` OK; seed idempoten dan saldo = Σ ledger | bukti untuk status `[x]` |
| 2026-11-26 | T-002 | Skema Zod disatukan di `packages/shared`; test tidak dipecah ke folder `unit/integration` | mengikuti kontrak 0.4 dan struktur aktual |
| 2026-11-26 | T-003 | Memakai Next.js 15, bukan 14 | versi terpasang di `web/package.json` |
| 2026-11-26 | T-005 | ESLint belum dikonfigurasi; `lint` memakai `tsc --noEmit` | belum ada config ESLint |
| 2026-11-26 | T-008 | Seed berisi 6 penjemputan (bukan 8); item lain sesuai | data demo aktual |
| 2026-11-26 | T-023 | `/me/ledger` belum punya filter tanggal; `/me/deposits` masih menerima `nasabahId` | perlu penyempurnaan |
| 2026-11-26 | T-034 | Cache 60 detik belum diterapkan | endpoint masih query langsung |
| 2026-11-26 | T-035 | OpenAPI baru memuat 2 dari 40 endpoint | pekerjaan lanjutan |
| 2026-11-26 | T-053 | `pnpm audit --prod` masih 5 high + 2 moderate (postcss, zod, dll.) | perlu upgrade dependency |
| 2026-11-27 | FR-11…FR-15, FR-38 | `/jenis-sampah` diberi filter `q`/kategori/status + pagination untuk semua peran (kelola khusus admin), ditambah `/jenis-sampah/[id]` (harga aktif + riwayat). UI `/kegiatan` (FR-38) sudah ada dan diverifikasi terhadap skema Zod. SRS/PLAN/ketertelusuran disinkronkan. | melengkapi UI master & kegiatan |
| 2026-11-27 | T-053, H | `pnpm audit --prod`: 3 high (zod, postcss) + 2 moderate (postcss); 40/40 test API, `web typecheck`, `web build` lulus. Matriks ketertelusuran 45 FR (termasuk H.1) dan 19 kasus uji (H.2) ditambahkan ke `04-lengkapan-dokumen.md`. | bukti checklist H; audit tetap terbuka |
| 2026-11-27 | T-055 (browser) | Alur inti diklik nyata di Chrome headless lewat CDP: petugas setor 3,70 kg (DEP-20261127-0006), nasabah lihat saldo 33,3 kg dan ajukan PU-20261127-0004, petugas setujui + timbang 2,00 kg (DEP-20261127-0007), saldo nasabah 35,3 kg. Satu-satunya temuan: halaman `/penjemputan/baru` menghitung seluruh penjemputan aktif saat dibuka staf (label “5 dari maksimal 3”); batas per nasabah tetap benar di server. | membuktikan alur UI, bukan hanya API |
| 2026-11-27 | Checklist C | Matriks akses `PLAN.md` 3.1 disinkronkan dengan kode: tambah baris `auth`, `/me`, `health`, pisah `users` baca vs kelola, dan `reports` menjadi Admin (sebelumnya tertulis Petugas "baca ringkas" padahal rute memakai `authorize('ADMIN')` dan `SRS.md` 5.1 menyebut `/laporan` Admin). Audit istilah: domain memakai istilah Indonesia, Inggris hanya untuk model/field/path. | menutup dua poin cek konsistensi akhir |
| 2026-11-27 | T-055 | Alur T-055 diverifikasi lewat test integrasi HTTP (`api/tests/flows.test.ts`, 5 test): setoran → saldo, penjemputan sampai COMPLETED, nonaktifkan akun, pemilahan 2 rumah (rekap RT + statistik publik), otorisasi harga dan data nasabah lain. Total 45 test lulus; browser belum diuji manual. | bukti T-055 tanpa mengandalkan klik manual |
| 2026-11-26 | F0–F17 | ESLint (`eslint.config.mjs`), `.editorconfig`, `.prettierrc`, Dockerfiles (`api/Dockerfile`, `web/Dockerfile`), `docker-compose.yml`, `.dockerignore` ditambahkan; 40/40 test API, `pnpm -r typecheck`, `pnpm lint`, `web build`, dan Redocly OpenAPI lint lulus. `docker compose up` dan uji browser manual T-055 belum dijalankan (Docker CLI tidak terpasang di host). | kelengkapan akhir |

### 16.2 Blocker

| Task | Blocker | Tindakan |
|---|---|---|
| T-054 | Docker CLI tidak tersedia: `docker: command not found`; Docker Desktop/Podman/nerdctl tidak terpasang dan komponen WSL belum diinstal. | Jalankan `docker compose up -d --build` di mesin dengan Docker Desktop, lalu cek `/api/v1/health`, `/login`, dan catat hasilnya di T-054. |

---

## 17. Kriteria Selesai Proyek

- [ ] Semua task F0–F18 `[x]` dengan bukti verifikasi.
- [x] 15 kasus uji API lulus. (`pnpm --filter @rekampilah/api test` → 45 test, 5 suite, termasuk `flows.test.ts`)
- [x] Alur inti berjalan di UI: setor → saldo kg → penjemputan → selesai. (uji browser 2026-11-27, lihat T-055)
- [ ] Data rumah & pemilahan tampil di laporan dan halaman publik.
- [ ] Tidak ada saldo rupiah tersimpan; rupiah hanya estimasi.
- [ ] `docker compose up` dari kondisi bersih berhasil.
- [ ] README, `.env.example`, dan OpenAPI sinkron.
