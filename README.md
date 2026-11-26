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

- Node.js 20+
- pnpm 10+ (`npm i -g pnpm`)

Docker **tidak wajib**. Proyek memakai `embedded-postgres` untuk menjalankan PostgreSQL lokal tanpa instalasi sistem.

## Menjalankan

```bash
pnpm install
cp api/.env.example api/.env        # Windows: salin manual
node scripts/dev-db.mjs start       # biarkan terminal ini terbuka (Postgres :5433)
```

Terminal lain:

```bash
cd api
pnpm exec prisma migrate deploy
pnpm exec prisma db seed
pnpm dev
```

Terminal ketiga:

```bash
cd web
pnpm dev
```

Buka http://localhost:3000

Hentikan database dengan `Ctrl+C` pada terminal database, atau `node scripts/dev-db.mjs stop`.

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

```bash
pnpm -r typecheck          # cek tipe semua paket
pnpm --filter @rekampilah/api typecheck
pnpm --filter @rekampilah/web typecheck
pnpm --filter @rekampilah/api test
pnpm --filter @rekampilah/api exec prisma studio
```

## Struktur

```
api/
  prisma/{schema.prisma,migrations,seed.ts}
  src/{config,controllers,middlewares,routes,services,utils}
  tests/                    # (belum diisi)
web/
  src/app/{login,register,publik,(app)/...}
  src/components
  src/lib/{api,format}.ts
packages/shared/src/{constants,types,schemas}
scripts/dev-db.mjs          # PostgreSQL lokal
```

## Catatan implementasi

- **Saldo = gram** (`BigInt`), diserialisasi sebagai number + `weightKg` untuk tampilan.
- Semua mutasi saldo memakai transaksi + `SELECT ... FOR UPDATE` dan menulis satu baris `balance_ledger`.
- berlaku unik `(ref_type, ref_id)` sehingga satu setoran tidak bisa dikreditkan dua kali.
- Penjemputan `COMPLETED` selalu menghasilkan tepat satu setoran (`pickups.deposit_id` unik).
- `bcryptjs` dipakai alih-alih `bcrypt` agar tidak memerlukan build native di Windows; API-nya setara.
- PostgreSQL lokal dijalankan `embedded-postgres` (beta) hanya untuk pengembangan. Untuk produksi gunakan PostgreSQL biasa dan set `DATABASE_URL`.

## Belum dikerjakan

- Spesifikasi OpenAPI lengkap 40 endpoint (saat ini `docs/openapi.yaml` memuat 2 endpoint contoh) dan Swagger UI.
- Halaman admin untuk pengguna & master jenis sampah (API-nya sudah ada).
- Suite test otomatis Vitest + Supertest (15 kasus di `PLAN.md`).
- Dockerfile & `docker-compose.yml`, unggah bukti kegiatan.
