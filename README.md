# Rekam Pilah

Bank sampah digital **berbasis berat (kg)** sekaligus aplikasi manajemen sampah RW.
Warga menyetor sampah, petugas menimbang, berat masuk saldo. Rupiah hanya **estimasi** nilai, bukan uang yang bisa ditarik.

- Rencana teknis: `PLAN.md`
- Rencana kerja: `TODO.md`
- Panduan pengguna: `GUIDE.md`

## Stack

| Bagian | Teknologi |
|---|---|
| Web | Next.js 15 (App Router), React 19, Tailwind CSS |
| API | Express 4, Zod, JWT, bcryptjs |
| Database | PostgreSQL + Prisma 6 |
| Monorepo | pnpm workspace (`api/`, `web/`, `packages/shared/`) |

## Prasyarat

- Node.js 20+ (disarankan 22 atau 24)
- pnpm 11.1.0 — versi dikunci lewat `packageManager` di `package.json`
  ```bash
  npm i -g pnpm@11.1.0
  # atau, jika memakai Corepack:
  corepack enable
  ```
- Port **3000**, **4000**, dan **5433** tidak sedang dipakai proses lain

Docker **tidak wajib**. Proyek memakai `embedded-postgres` untuk menjalankan PostgreSQL lokal tanpa instalasi sistem.

## Menjalankan

### Cara cepat — satu perintah

Pertama kali (sekali saja), dari **root repo**:

```bash
pnpm run setup
```

`setup` adalah perintah bawaan pnpm, jadi harus dipanggil lewat `pnpm run setup`.
Perintah ini menjalankan `pnpm install`, menyiapkan `.env`, menyalakan database,
`prisma generate` (bila perlu), `migrate deploy`, dan seed. Bila database belum
berjalan, script mematikannya lagi setelah selesai.

Selanjutnya satu perintah untuk membuka seluruh stack:

```bash
pnpm start:all
```

Perintah ini menjalankan seluruh rantai pengembangan:

1. menyalin `.env` yang belum ada (sama seperti `pnpm env:init`);
2. menyalakan PostgreSQL lokal di port 5433;
3. `prisma generate` — hanya bila `schema.prisma` lebih baru dari client;
4. `prisma migrate deploy` lalu seed (idempotent);
5. menjalankan API dan web paralel dengan log berawalan `[api]` dan `[web]`.

Setelah API sehat, alamat web, API, dan database dicetak. `Ctrl+C` menghentikan
API, web, dan database yang dinyalakan perintah ini. Bila database sudah
dinyalakan terminal lain, database itu dibiarkan berjalan.

Langkah manual di bawah berguna bila ingin menjalankan tiap bagian di terminal
terpisah.

### 1. Instal dependensi dan siapkan env (sekali saja)

Dari **root repo**:

```bash
pnpm install
pnpm env:init
```

`pnpm env:init` menyalin `api/.env.example` → `api/.env` dan `web/.env.example` → `web/.env`. File yang sudah ada **tidak ditimpa**, jadi aman dijalankan berulang.

`api/.env` sudah berisi `DATABASE_URL` ke PostgreSQL lokal di port 5433, jadi biasanya tidak perlu diubah untuk pengembangan. Env web juga opsional: `web/next.config.js` sudah memakai `http://localhost:4000/api/v1` sebagai default.

### 2. Terminal 1 — database

```bash
pnpm db:start
```

Tunggu sampai muncul `[db] siap di postgresql://postgres:postgres@localhost:5433/rekampilah`, lalu **biarkan terminal ini terbuka**.

### 3. Terminal 2 — migrasi + API

```bash
cd api
pnpm exec prisma generate          # sekali saja / setelah schema berubah
pnpm exec prisma migrate deploy
pnpm exec prisma db seed           # aman diulang, data yang ada dilewati
pnpm dev
```

API berjalan di http://localhost:4000/api/v1 (cek http://localhost:4000/api/v1/health). untuk Swagger bisa dilihat di http://localhost:4000/api/v1/docs/.

### 4. Terminal 3 — web

```bash
cd web
pnpm dev
```

Buka **http://localhost:3000**.

### Alternatif: API + web sekaligus

Setelah database hidup dan migrasi/seed selesai, dari root repo:

```bash
pnpm dev
```

Perintah ini menjalankan `dev` di semua workspace secara paralel (API + web). Log kedua proses tampil di satu terminal.

### Menghentikan

1. `Ctrl+C` pada terminal web dan API.
2. Dari root repo: `pnpm db:stop`. Perintah ini juga menghentikan database yang
   dinyalakan terminal lain.

### Reset database pengembangan

Perintah ini **menghapus seluruh data** lalu menjalankan ulang migrasi + seed:

```bash
pnpm db:start       # pastikan database hidup
pnpm db:reset
```

## Troubleshooting

- **`EADDRINUSE: address already in use` (3000/4000/5433)** — sudah ada proses lain di port tersebut, sering kali `tsx watch`/`next dev` dari sesi sebelumnya yang otomatis menyalakan ulang anak prosesnya. Hentikan seluruh pohon prosesnya (lihat perintah di bawah), lalu jalankan `pnpm start:all` lagi:
  - Windows: `Get-NetTCPConnection -LocalPort 3000,4000,5433 | Select-Object LocalPort,OwningProcess` lalu `taskkill /PID <PID> /T /F` (`/T` ikut menghentikan anak proses)
  - macOS/Linux: `lsof -i :3000` lalu `kill <PID>`
- **`P1001: Can't reach database server at localhost:5433`** — terminal database belum jalan atau belum selesai start. Jalankan `pnpm db:start`, tunggu pesan siap, lalu ulangi perintah Prisma.
- **`P3005` / schema database tidak cocok** — jalankan `pnpm db:reset` (menghapus data) atau `cd api && pnpm exec prisma migrate deploy`.
- **Prisma Client belum tergenerate** (`@prisma/client did not initialize`) — `cd api && pnpm exec prisma generate`.
- **Database gagal start setelah proses sebelumnya mati paksa** — jalankan `pnpm db:stop`, pastikan tidak ada proses `postgres` yang tersisa, lalu `pnpm db:start` lagi.
- **`pnpm db:start` dijalankan dua kali** — aman. Bila database sudah hidup, perintah hanya melaporkan alamatnya dan keluar dengan kode 0.
- **Seed dilewati semua** — itu normal; seed bersifat idempotent. Gunakan `pnpm db:reset` bila ingin data demo bersih.
- **Test gagal dengan `P1001`/database tidak terjangkau** — jalankan `pnpm db:start` lebih dulu; test memakai database `rekampilah_test` di port 5433.

## Akun demo

Kata sandi semua akun: `Password123`

| Peran | Email |
|---|---|
| Admin | `admin@rekampilah.id` |
| Petugas | `petugas1@rekampilah.id` |
| Petugas | `petugas2@rekampilah.id` |
| Nasabah | `nasabah1@rekampilah.id` … `nasabah8@rekampilah.id` |

Nasabah `nasabah8` sengaja nonaktif untuk menguji penolakan login.

## Alur demo (5 menit)

1. Masuk sebagai **petugas**, buka **Setoran → Catat Setoran**, cari `Siti`, isi PET 2,5 kg + Kardus 1,2 kg → simpan (3,70 kg).
2. Masuk sebagai **nasabah1**, lihat saldo kg dan estimasi rupiah.
3. Ajukan **penjemputan** untuk besok.
4. Masuk kembali sebagai **petugas**, buka **Penjemputan**, setujui lalu selesaikan dengan hasil timbangan → saldo bertambah dan setoran baru muncul.
5. Masuk sebagai **admin**, buka **Laporan** dan **halaman publik** (`/publik`) — angka berubah, nama warga tidak tampil.

## Perintah

Dijalankan dari root repo:

```bash
pnpm run setup              # install + env + database + migrate + seed (sekali saja)
pnpm start:all              # env + database + migrate + seed + API + web
pnpm db:start               # nyalakan PostgreSQL lokal (:5433)
pnpm db:stop                # matikan PostgreSQL lokal
pnpm db:reset               # hapus data + migrate + seed (destruktif)
pnpm dev                    # API + web paralel (database harus sudah jalan)

pnpm -r typecheck           # cek tipe semua paket
pnpm --filter @rekampilah/api typecheck
pnpm --filter @rekampilah/web typecheck
pnpm --filter @rekampilah/api exec prisma studio
pnpm --filter @rekampilah/api exec prisma generate
pnpm --filter @rekampilah/api exec prisma migrate deploy
pnpm --filter @rekampilah/api exec prisma db seed
pnpm --filter @rekampilah/api test      # 25 test integrasi (database harus hidup)
```

### Menjalankan test

Database harus hidup (`pnpm db:start` atau `pnpm start:all`), lalu dari root repo:

```bash
pnpm --filter @rekampilah/api test
```

Suite Vitest + Supertest berisi 25 test integrasi untuk alur setoran (buat, void,
saldo, ledger, akses nasabah) dan penjemputan (ajukan, setujui, selesaikan,
batalkan). Test memakai database `rekampilah_test`, menjalankan migrasi otomatis,
dan mengosongkan tabel sebelum setiap kasus.

## Struktur

```
api/
  prisma.config.ts          # konfigurasi Prisma CLI (schema + seed)
  prisma/{schema.prisma,migrations,seed.ts}
  src/{config,controllers,middlewares,routes,services,utils}
  tests/{setup.ts,globalSetup.ts,helpers.ts,deposits.test.ts,pickups.test.ts}
  src/routes/docs.ts         # Swagger UI (non-produksi)
web/
  src/app/{login,register,publik,(app)/...}
  src/components
  src/lib/{api,format}.ts
packages/shared/src/{constants,types,schemas}
scripts/start-all.mjs       # satu perintah: env + database + migrate + seed + API + web
scripts/local-db.mjs        # PostgreSQL lokal (dipakai start-all dan dev-db)
scripts/dev-db.mjs          # CLI `pnpm db:start` / `pnpm db:stop`
```

## Catatan implementasi

- **Saldo = gram** (`BigInt`), diserialisasi sebagai number + `weightKg` untuk tampilan.
- Semua mutasi saldo memakai transaksi + `SELECT ... FOR UPDATE` dan menulis satu baris `balance_ledger`.
- berlaku unik `(ref_type, ref_id)` sehingga satu setoran tidak bisa dikreditkan dua kali.
- Penjemputan `COMPLETED` selalu menghasilkan tepat satu setoran (`pickups.deposit_id` unik).
- `bcryptjs` dipakai alih-alih `bcrypt` agar tidak memerlukan build native di Windows; API-nya setara.
- PostgreSQL lokal dijalankan `embedded-postgres` (beta) hanya untuk pengembangan. Untuk produksi gunakan PostgreSQL biasa dan set `DATABASE_URL`.

## Belum dikerjakan

- Spesifikasi OpenAPI lengkap 40 endpoint (saat ini `docs/openapi.yaml` memuat 2 endpoint contoh); Swagger UI sudah tersedia di `/api/v1/docs` pada mode non-produksi.
- Halaman admin untuk pengguna & master jenis sampah (API-nya sudah ada).
- Unit test util dan modul di luar setoran/penjemputan (suite integrasi saat ini 25 kasus).
- Dockerfile & `docker-compose.yml`, unggah bukti kegiatan.
