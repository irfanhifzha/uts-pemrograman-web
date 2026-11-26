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
| F0 | Fondasi repo & tooling | `[ ]` |
| F1 | Skema database & seed | `[ ]` |
| F2 | Infrastruktur API | `[ ]` |
| F3 | Autentikasi & keamanan dasar | `[ ]` |
| F4 | Master jenis sampah & harga | `[ ]` |
| F5 | Setoran & ledger berat | `[ ]` |
| F6 | Penjemputan | `[ ]` |
| F7 | Rumah & pemilahan | `[ ]` |
| F8 | Log kegiatan | `[ ]` |
| F9 | Laporan & halaman publik | `[ ]` |
| F10 | OpenAPI | `[ ]` |
| F11 | Fondasi web & auth UI | `[ ]` |
| F12 | Web setoran | `[ ]` |
| F13 | Web penjemputan | `[ ]` |
| F14 | Web rumah, pemilahan, kegiatan | `[ ]` |
| F15 | Web admin, laporan, publik | `[ ]` |
| F16 | Pengujian API | `[ ]` |
| F17 | Pengerasan & Docker | `[ ]` |
| F18 | Verifikasi akhir & handoff | `[ ]` |

---

## F0 — Fondasi Repo & Tooling

### T-001 — Monorepo
- [ ] `package.json` root (`private`, `packageManager`, script `dev/build/typecheck/lint/test`).
- [ ] `pnpm-workspace.yaml`: `['api', 'web', 'packages/*']`.
- [ ] `tsconfig.base.json` strict, ES2022, paths `@rekampilah/shared`.
- [ ] `README.md` minimal.

**Verifikasi:** `pnpm install` sukses; `pnpm -r typecheck` tidak error konfigurasi.

### T-002 — Skeleton `api/`
- [ ] `api/package.json` + dependency sesuai `PLAN.md` Bab 5.6.
- [ ] `api/tsconfig.json`, folder `src/{config,routes,controllers,services,schemas,middlewares,utils}`, `tests/{unit,integration,helpers}`.
- [ ] `api/.env.example` sesuai Bab 13.1.

**Verifikasi:** `pnpm --filter api typecheck` lulus.

### T-003 — Skeleton `web/`
- [ ] Next.js 14 App Router + TS + Tailwind (manual, non-interaktif).
- [ ] `next.config.js` rewrite `/api/v1/:path*` → `${API_INTERNAL_URL}/:path*`.
- [ ] `src/app/{layout.tsx,page.tsx,globals.css}`.

**Verifikasi:** `pnpm --filter web build` sukses.

### T-004 — `packages/shared`
- [ ] `package.json` (name `@rekampilah/shared`).
- [ ] `constants.ts`: enum peran/status/kategori, kode error.
- [ ] `types.ts`: `ApiResponse`, `Paginated`, `ApiError`.
- [ ] `schemas/index.ts` placeholder.

**Verifikasi:** import dari api dan web berhasil, `pnpm -r typecheck` lulus.

### T-005 — Tooling & git hygiene
- [ ] `.gitignore`: `node_modules`, `dist`, `.next`, `.env*` (kecuali example), `coverage`, `uploads`.
- [ ] ESLint + Prettier + `.editorconfig`.
- [ ] `git status --short` bersih dari artefak.

**Verifikasi:** `pnpm lint` jalan; tidak ada `.env` ter-stage.

---

## F1 — Skema Database & Seed

### T-006 — `schema.prisma`
- [ ] Salin model `PLAN.md` Bab 6.5 (12 model + 8 enum).
- [ ] Semua `@@unique`, `@@index`, `@db.Date` sesuai.
- [ ] `api/.env` berisi `DATABASE_URL`.

**Verifikasi:** `prisma validate` sukses; `prisma format` tidak mengubah relasi.

### T-007 — Migrasi + CHECK
- [ ] `prisma migrate dev --name init`.
- [ ] Tambah migrasi SQL manual untuk CHECK: saldo ≥ 0, berat item > 0, delta ledger > 0, gram pemilahan ≥ 0.
- [ ] Uji constraint: `UPDATE member_accounts SET balance_gram = -1` harus gagal.

**Verifikasi:** `prisma migrate status` up to date; constraint menolak nilai negatif.

### T-008 — Seed
- [ ] `api/prisma/seed.ts`: 1 admin, 2 petugas, 8 nasabah (1 INACTIVE), 8 jenis sampah, 2 periode harga, 6 rumah, catatan pemilahan Agustus/September/November 2026, 20 setoran (1 VOID), 8 penjemputan variasi status, 10 kegiatan.
- [ ] Password dari `SEED_PASSWORD`, bcrypt cost 12.
- [ ] Idempoten (upsert).
- [ ] Daftarkan `prisma.seed` di `package.json`.

**Verifikasi:** seed 2× tanpa error; saldo tiap nasabah = Σ kredit − Σ debit ledger.

### T-009 — Config
- [ ] `src/config/prisma.ts` singleton.
- [ ] `src/config/env.ts` validasi Zod, gagal cepat bila env kurang.

**Verifikasi:** `prisma.$connect()` sukses; env kurang → proses exit dengan pesan jelas.

---

## F2 — Infrastruktur API

### T-010 — Bootstrap
- [ ] `app.ts`: helmet, cors whitelist, `express.json({limit:'100kb'})`, pino-http, mount router, 404, error handler.
- [ ] `server.ts`: listen, graceful shutdown.
- [ ] `GET /health`: cek `SELECT 1`, 503 bila DB mati.

**Verifikasi:** `curl /api/v1/health` → 200; DB mati → 503.

### T-011 — Utilitas
- [ ] `ApiError`, `errorHandler` (pemetaan Bab 5.4), `validate({body,query,params})`.
- [ ] `pagination.ts` (clamp limit 100, meta).
- [ ] `weight.ts`: `kgToGram`, `formatKg`, `gramToNumber` (BigInt → number).
- [ ] `estimate.ts`: `estimateRupiah(gram, pricePerKg)` = `Math.round(gram * price / 1000)`.
- [ ] `documentCode.ts`: `DEP-` dan `PU-` per hari, retry P2002 maks 3×.
- [ ] `routes/index.ts` placeholder.

**Verifikasi:** unit test: 2,5 kg → 2500 g; 2500 g × 4500 = 11250; 1200 g × 2500 = 3000; limit 500 → 100.

### T-012 — Auth middleware
- [ ] `auth.ts`: cookie/Bearer, verifikasi JWT, isi `req.user = {id, role}` → 401.
- [ ] `authorize.ts` → 403.
- [ ] Augmentasi tipe `Request.user`.

**Verifikasi:** route dummy tanpa token → 401; peran salah → 403; `typecheck` lulus.

---

## F3 — Autentikasi & Keamanan Dasar

### T-013 — Skema Zod auth
- [ ] `registerSchema`: nama 2–120, email, password min 8 + huruf + angka, telepon opsional, alamat/RT/RW opsional.
- [ ] `loginSchema`.
- [ ] Ekspor tipe input.

**Verifikasi:** unit test valid/invalid.

### T-014 — Register
- [ ] `POST /auth/register`: email lowercase unik, hash bcrypt, transaksi buat User (NASABAH, `memberCode` `BS-{tahun}-{urut4}`) + MemberAccount(0) + sesi.
- [ ] 201 dengan data user + `balanceGram: 0`; set cookie.
- [ ] 409 email duplikat; 429 rate limit.

**Verifikasi:** register → 201 + 2 Set-Cookie; email sama → 409; `member_accounts` bertambah.

### T-015 — Login/refresh/logout/me
- [ ] `jwt.ts`, `password.ts`.
- [ ] `POST /auth/login`: status ACTIVE, bcrypt compare, simpan SHA-256 refresh + jti, set cookie.
- [ ] `POST /auth/refresh`: rotasi, reuse detection → cabut semua sesi user.
- [ ] `POST /auth/logout`: revoke + clear cookie, 204.
- [ ] `GET /auth/me`: profil + saldo gram + estimasi nilai.
- [ ] Rate limit login 5/15m, register 3/jam.

**Verifikasi:** refresh token lama dipakai 2× → 401 semua sesi tercabut; me tanpa token → 401.

### T-016 — Origin check
- [ ] `checkOrigin.ts`: non-GET wajib `Origin` di whitelist; bypass hanya bila `BYPASS_ORIGIN_CHECK=true` di dev.

**Verifikasi:** POST dengan origin asing → 403.

---

## F4 — Master Jenis Sampah & Harga

### T-017 — Skema Zod master
- [ ] `wasteType` create/update: code uppercase 2–20, name 2–80, category enum, description opsional.
- [ ] Query: `q`, `category`, `isActive`, page/limit, sort whitelist.
- [ ] `wastePrice`: `pricePerKg` int > 0, `effectiveFrom` date.

**Verifikasi:** unit test parse; limit dijepit.

### T-018 — Route waste-types
- [ ] `GET /waste-types`, `POST`, `GET /:id` (+ harga aktif), `PATCH /:id`.
- [ ] Soft delete lewat `isActive=false`.
- [ ] 409 duplikat code/name.

**Verifikasi:** petugas POST → 403; kode duplikat → 409; nonaktif hilang dari filter aktif.

### T-019 — Route waste-prices
- [ ] `GET /waste-types/:id/prices` (desc, pagination).
- [ ] `POST /waste-types/:id/prices`: 409 bila tanggal sama, 404 bila jenis tidak ada.

**Verifikasi:** dua tanggal → 201; tanggal sama → 409; harga aktif berubah sesuai tanggal.

---

## F5 — Setoran & Ledger Berat

### T-020 — Skema Zod setoran
- [ ] `createDepositSchema` (`items` 1–20, `weightKg` 0.1–500, anti duplikat).
- [ ] `listDepositsQuery` (`nasabahId`, `wasteTypeId`, `status`, `from`, `to`, `q`, sort).
- [ ] `voidDepositSchema` (reason 5–300).

**Verifikasi:** unit test kasus invalid lulus.

### T-021 — Service createDeposit
- [ ] Validasi nasabah ada, role NASABAH, status ACTIVE.
- [ ] Ambil harga acuan per item (`effective_from <= depositedAt` desc) → 422 bila tidak ada.
- [ ] Konversi kg → gram, hitung estimasi per item dan total.
- [ ] Transaksi: insert deposit + items (snapshot harga) → lock saldo → `balance + total` → ledger CREDIT dengan `weightAfterGram` → kode `DEP-`.
- [ ] Respons memuat `balanceAfterGram` + `balanceAfterKg`.

**Verifikasi:** uji integrasi 2 item → saldo 3700 g, estimasi 14250, tepat 1 ledger.

### T-022 — List/detail/void
- [ ] `GET /deposits`: nasabah hanya miliknya; petugas/admin semua; filter `wasteTypeId` via relasi.
- [ ] `GET /deposits/:id`: 404 untuk bukan pemilik.
- [ ] `POST /deposits/:id/void`: hanya CONFIRMED; admin bebas; petugas hanya miliknya ≤24 jam; cek saldo cukup (422); transaksi debit + ledger `DEPOSIT_VOID`.

**Verifikasi:** void saat saldo kurang → 422 tanpa perubahan; void sukses → saldo turun, status VOID; void 2× → 409.

### T-023 — Endpoint `me`
- [ ] `GET /me/balance`: gram + kg + estimasi nilai (harga terkini).
- [ ] `GET /me/ledger`: pagination + filter tanggal.
- [ ] `GET /me/deposits`: daftar setoran sendiri.
- [ ] Tidak menerima `nasabahId` dari query.

**Verifikasi:** saldo = Σ ledger; ledger 1 baris per mutasi.

---

## F6 — Penjemputan

### T-024 — Skema Zod penjemputan
- [ ] `createPickupSchema`: `requestedDate` (≥ hari ini), `timeWindow` enum (`PAGI/SIANG/SORE`), `address` 10–200, `note` ≤300, `estimatedWeightKg` opsional.
- [ ] `approveSchema`: `officerId?`, `scheduledAt`, `note?`.
- [ ] `rejectSchema`: reason 5–300.
- [ ] `completeSchema`: `items` 1–20 (seperti setoran), `note?`.

**Verifikasi:** tanggal lampau ditolak; items kosong ditolak.

### T-025 — Create & list & detail
- [ ] `POST /pickups` (nasabah): maksimal 3 aktif → 409; kode `PU-`; alamat default dari profil.
- [ ] `GET /pickups`: nasabah miliknya, petugas/admin semua; filter status/tanggal.
- [ ] `GET /pickups/:id`: scope; 404 bila bukan miliknya.

**Verifikasi:** pengajuan ke-4 → 409; nasabah lain → 404.

### T-026 — Approve/reject/cancel
- [ ] `POST /:id/approve` (petugas/admin, PENDING): set `officerId`, `scheduledAt`, status APPROVED.
- [ ] `POST /:id/reject` (petugas/admin, PENDING): REJECTED + alasan.
- [ ] `POST /:id/cancel` (nasabah pemilik, PENDING/APPROVED): CANCELED.
- [ ] Transisi salah → 409.

**Verifikasi:** approve 2× → 409; nasabah reject → 403; cancel setelah COMPLETED → 409.

### T-027 — Complete → setoran
- [ ] `POST /:id/complete` (petugas/admin, APPROVED) dalam satu transaksi: buat deposit + items + kredit saldo + ledger → update pickup COMPLETED + `depositId`.
- [ ] `pickups.depositId` unik mencegah kredit ganda.
- [ ] 409 bila status bukan APPROVED atau sudah punya deposit.

**Verifikasi:** complete → status COMPLETED, 1 setoran, saldo bertambah; complete ulang → 409 dan saldo tidak berubah.

---

## F7 — Rumah & Pemilahan

### T-028 — Skema Zod rumah
- [ ] `createHouseholdSchema`: headName 2–120, memberCount 1–30, address, rt/rw 1–3 digit, kelurahan, note ≤300.
- [ ] `listHouseholdsQuery`: `q`, `rt`, `rw`, page/limit.

**Verifikasi:** memberCount 0 ditolak; rt kosong ditolak.

### T-029 — Route rumah
- [ ] `GET /households` (petugas/admin) dengan filter RT/RW dan pencarian nama.
- [ ] `POST /households`: 409 duplikat `(headName, rt, rw)`.
- [ ] `GET /households/:id`: detail + 6 catatan pemilahan terakhir.
- [ ] `PATCH /households/:id`.
- [ ] Nasabah → 403.

**Verifikasi:** duplikat → 409; nasabah → 403.

### T-030 — Pemilahan
- [ ] Zod `upsertSortingSchema` (period `YYYY-MM`, gram ≥ 0).
- [ ] `PUT /sorting-records`: upsert pada `(householdId, period)`; simpan `recordedById`.
- [ ] `GET /sorting-records`: filter `period`, `rt`, `rw`, pagination.
- [ ] Hitung `residueRatio` = residu/total, `null` bila total 0.

**Verifikasi:** upsert 2× → 1 baris, nilai terbaru; total 0 → `residueRatio: null`.

---

## F8 — Log Kegiatan

### T-031 — CRUD kegiatan
- [ ] Zod: date, category enum, title 5–150, description 10–1000, quantity ≥0 opsional, unit ≤20, evidenceUrl URL opsional.
- [ ] `GET /activities` (filter kategori, bulan, `userId`; pagination).
- [ ] `POST /activities` (petugas/admin).
- [ ] `PATCH /activities/:id` (pemilik/admin).
- [ ] `DELETE /activities/:id` (admin) — soft delete lewat kolom `deletedAt` bila ditambahkan, atau hard delete dengan konfirmasi.

**Verifikasi:** petugas mengubah kegiatan orang lain → 403; URL invalid → 400.

---

## F9 — Laporan & Publik

### T-032 — Ringkasan
- [ ] `GET /reports/summary?from&to` (admin): total setoran, total berat gram/kg, estimasi nilai, jumlah nasabah aktif, saldo agregat, jumlah rumah terdata, kg residu periode.
- [ ] Kecualikan setoran VOID.

**Verifikasi:** cocok dengan SQL manual pada seed.

### T-033 — Rekap jenis & wilayah
- [ ] `GET /reports/waste-types`: agregasi `deposit_items` (CONFIRMED), sort whitelist.
- [ ] `GET /reports/areas`: agregasi `sorting_records` per RT (`houses`, `organic`, `inorganic`, `residue`, `residueRatio`, `sortedHouseholds`).

**Verifikasi:** total laporan jenis = total berat `/reports/summary`.

### T-034 — Publik
- [ ] `GET /public/stats`: agregat tanpa login dan **tanpa nama warga**.
- [ ] Isi: jumlah rumah terdata, kg organik/anorganik/residu bulan berjalan, `residueRatio`, jumlah setoran, total berat setoran.
- [ ] Cache 60 detik.

**Verifikasi:** respons tidak memuat `headName`, `email`, `address`; 200 tanpa token.

---

## F10 — OpenAPI

### T-035 — `docs/openapi.yaml`
- [ ] OpenAPI 3.1 untuk 40 endpoint, komponen schema bersama, `cookieAuth`, parameter pagination.
- [ ] Contoh sesuai `PLAN.md` Bab 7.2–7.3.
- [ ] Sajikan `/api/v1/docs` hanya non-production.

**Verifikasi:** `npx @redocly/cli lint docs/openapi.yaml` tanpa error; jumlah path = 40.

---

## F11 — Fondasi Web & Auth UI

### T-036 — Klien API & sesi
- [ ] `lib/api.ts`: `credentials: 'include'`, base `/api/v1`, parsing error, kelas `ApiClientError`.
- [ ] `lib/auth.ts`: `getSession()` server-side, `requireRole()`.
- [ ] `middleware.ts`: redirect `/login` bila tidak ada cookie.

**Verifikasi:** `/dashboard` tanpa cookie → redirect.

### T-037 — Login & register
- [ ] Form RHF + zodResolver dari shared; tampilkan galat per field.
- [ ] Redirect sesuai peran setelah sukses.
- [ ] Layout publik.

**Verifikasi:** password salah → pesan generik; register → dashboard.

### T-038 — App shell
- [ ] Sidebar per peran: nasabah (Beranda, Saldo, Setoran, Penjemputan); petugas (+ Rumah, Pemilahan, Kegiatan); admin (+ Jenis Sampah, Pengguna, Laporan).
- [ ] Header: nama + logout.
- [ ] Komponen UI dasar: Button, Input, WeightInput, Card, Badge, Table, Pagination, EmptyState, Toast.

**Verifikasi:** 3 peran menampilkan menu berbeda; logout menghapus sesi.

### T-039 — Dashboard
- [ ] Nasabah: saldo kg besar, estimasi nilai, setoran bulan ini, penjemputan aktif.
- [ ] Petugas: setoran hari ini, penjemputan menunggu, rumah belum didata periode ini.
- [ ] Admin: total nasabah, berat bulan ini, residu RW, antrean penjemputan.

**Verifikasi:** angka cocok dengan API; SSR tanpa error hidrasi.

---

## F12 — Web Setoran

### T-040 — Daftar & detail
- [ ] `/setoran`: tabel (kode, tanggal, nasabah, berat kg, estimasi, status), filter tanggal/status, pagination.
- [ ] `/setoran/[id]`: rincian item + snapshot harga + tombol void sesuai izin.

**Verifikasi:** nasabah hanya melihat miliknya; detail orang lain → halaman 404.

### T-041 — Form catat setoran
- [ ] `/setoran/baru`: cari nasabah (autocomplete), editor item dinamis, `WeightInput` kg, harga aktif & estimasi live, total berat + total estimasi.
- [ ] Konversi kg → number desimal; kirim `weightKg`.
- [ ] Konfirmasi kalimat lengkap sebelum simpan; tampilkan `balanceAfterKg`.

**Verifikasi:** 2 item → total 3,70 kg dan Rp14.250; berat 0 ditolak; saldo dashboard berubah.

---

## F13 — Web Penjemputan

### T-042 — Pengajuan (nasabah)
- [ ] `/penjemputan/baru`: tanggal (min hari ini), jendela waktu, alamat (default profil), catatan, estimasi berat opsional.
- [ ] Tampilkan batas 3 pengajuan aktif; tangani 409.

**Verifikasi:** pengajuan ke-4 ditolak dengan pesan jelas.

### T-043 — Daftar & aksi
- [ ] `/penjemputan`: tab status; nasabah miliknya, petugas/admin semua.
- [ ] Aksi: Cancel (nasabah), Approve/Reject (petugas/admin), Complete (petugas/admin) dengan form timbang item.
- [ ] Setelah complete, tampilkan tautan ke setoran yang dihasilkan.

**Verifikasi:** alur ajukan → approve → complete menambah saldo; tombol sesuai status/peran.

---

## F14 — Web Rumah, Pemilahan, Kegiatan

### T-044 — Rumah
- [ ] `/rumah`: tabel + filter RT + pencarian; status "belum didata periode ini".
- [ ] `/rumah/[id]`: detail + 6 catatan pemilahan + tombol catat.
- [ ] Form tambah/ubah rumah.

**Verifikasi:** filter RT mengubah URL dan data; duplikat → 409 tampil.

### T-045 — Pemilahan
- [ ] `/pemilahan`: pilih periode + RT, daftar rumah dengan status terisi/belum.
- [ ] Form input cepat 4 angka (organik/anorganik/residu dalam kg) + toggle memilah; simpan & lanjut.
- [ ] Rekap RT: total kg, `residueRatio`, jumlah rumah memilah.

**Verifikasi:** input 2 rumah memperbarui rekap; simpan periode sama → memperbarui, bukan menduplikasi.

### T-046 — Kegiatan
- [ ] `/kegiatan`: daftar + filter kategori/bulan, form tambah, tautan bukti dapat diklik.
- [ ] Petugas hanya dapat mengubah miliknya.

**Verifikasi:** kegiatan baru muncul di daftar; tombol edit tidak tampil untuk kegiatan orang lain (petugas).

---

## F15 — Web Admin, Laporan, Publik

### T-047 — Pengguna & master jenis sampah
- [ ] `/pengguna`: filter peran/status, aktif/nonaktifkan, cegah menonaktifkan diri sendiri.
- [ ] `/jenis-sampah`: CRUD jenis, riwayat harga, tambah harga dengan tanggal berlaku.

**Verifikasi:** nasabah nonaktif tidak bisa login; harga baru tidak mengubah setoran lama.

### T-048 — Laporan
- [ ] `/laporan`: pilih periode, kartu ringkasan, grafik berat per jenis, tabel residu per RT.
- [ ] Format angka `id-ID`; satuan kg eksplisit.

**Verifikasi:** ubah periode → semua angka berubah; total grafik = kartu ringkasan.

### T-049 — Halaman publik
- [ ] `/publik`: angka besar (kg terkelola, residu, % rumah memilah), grafik sederhana, tanpa nama warga.
- [ ] Tombol bagikan ke WhatsApp (teks ringkas).
- [ ] ISR 60 detik.

**Verifikasi:** buka tanpa login; tidak ada nama/alamat warga di HTML.

---

## F16 — Pengujian API

### T-050 — Setup
- [x] `vitest.config.ts`, `tests/setup.ts`, `tests/globalSetup.ts` (migrasi + reset tabel), `tests/helpers.ts`.
- [x] `DATABASE_URL_TEST` di `api/.env.example`.

**Verifikasi:** suite integrasi berjalan (25 test lulus).

### T-051 — Unit test
- [ ] `weight` (kg↔gram), `estimate` (pembulatan), `pagination`, `documentCode`, validasi Zod setoran/pemilahan/penjemputan, transisi status.

**Verifikasi:** coverage `src/utils` ≥ 80%.

### T-052 — Integrasi TC-01…TC-15
- [x] Kasus setoran dan penjemputan (25 test di `api/tests/`).
- [x] Khusus TC-10 (complete ganda): pastikan saldo hanya bertambah sekali.
- [ ] Kasus lain di `PLAN.md` Bab 12 (TC-13 laporan, dsb.).

**Verifikasi:** `pnpm --filter @rekampilah/api test` — 25 test lulus.

---

## F17 — Pengerasan & Docker

### T-053 — Hardening
- [ ] Helmet, CORS whitelist, rate limit, origin check aktif.
- [ ] Redaksi log sensitif.
- [ ] Tanpa stack trace pada respons produksi.
- [ ] `pnpm audit --prod` tanpa high/critical.

**Verifikasi:** origin asing → 403; error DB dipaksa → 500 generik.

### T-054 — Docker
- [ ] `api/Dockerfile` dan `web/Dockerfile` multi-stage, non-root.
- [ ] `docker-compose.yml` sesuai `PLAN.md` Bab 13.2 + `migrate deploy` saat start.
- [ ] `.dockerignore`, volume unggah.

**Verifikasi:** `docker compose up -d --build` → health 200, web tampil, log api bersih.

---

## F18 — Verifikasi Akhir & Handoff

### T-055 — Uji alur manual
- [ ] Petugas catat setoran → saldo nasabah naik.
- [ ] Nasabah ajukan penjemputan → petugas approve → complete → saldo naik dan setoran baru muncul.
- [ ] Admin nonaktifkan nasabah → login gagal.
- [ ] Admin input pemilahan 2 rumah → rekap RT dan halaman publik berubah.
- [ ] Negatif: akses data orang lain (404), petugas ubah harga (403), void melebihi saldo (422).

**Verifikasi:** catat hasil aktual di Bab 16.

### T-056 — Dokumentasi
- [ ] `README.md`: setup, migrasi, seed, akun demo, alur demo 5 langkah, tautan OpenAPI.
- [ ] Pastikan istilah di README = istilah di `PLAN.md`/`GUIDE.md`.

**Verifikasi:** dari clone kosong sampai aplikasi jalan hanya dengan README.

### T-057 — Audit konsistensi
- [ ] 40 endpoint ada di kode dan `docs/openapi.yaml`.
- [ ] 12 tabel ada di ERD, skema, dan kamus data.
- [ ] Tidak ada kode yang menyimpan uang sebagai saldo.
- [ ] `pnpm -r typecheck`, `pnpm -r lint`, `pnpm --filter api test` lulus.

**Verifikasi:** checklist dicentang dengan bukti file/test.

---

## 16. Catatan & Keputusan

### 16.1 Temuan

| Tanggal | Task | Keputusan | Alasan |
|---|---|---|---|
| | | | |

### 16.2 Blocker

| Task | Blocker | Tindakan |
|---|---|---|
| | | |

---

## 17. Kriteria Selesai Proyek

- [ ] Semua task F0–F18 `[x]` dengan bukti verifikasi.
- [ ] 15 kasus uji API lulus.
- [ ] Alur inti berjalan di UI: setor → saldo kg → penjemputan → selesai.
- [ ] Data rumah & pemilahan tampil di laporan dan halaman publik.
- [ ] Tidak ada saldo rupiah tersimpan; rupiah hanya estimasi.
- [ ] `docker compose up` dari kondisi bersih berhasil.
- [ ] README, `.env.example`, dan OpenAPI sinkron.
