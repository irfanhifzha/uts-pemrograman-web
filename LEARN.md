# LEARN.md — Cara Proyek Ini Dibangun dan Bekerja

Dokumen ini untuk **belajar arsitektur**, bukan untuk menilai kualitas kode atau menggantikan dokumen resmi.
Kalau kamu sudah nyaman dengan React + Vite, dokumen ini menjelaskan bagian yang biasanya tidak terlihat di SPA:
server API, database, autentikasi cookie, dan bagaimana Next.js menyambungkan semuanya.

Dokumen pendamping:

| Dokumen | Isi |
|---|---|
| `SRS.md` | kebutuhan & aturan bisnis (apa yang harus dilakukan aplikasi) |
| `PLAN.md` | rencana teknis, matriks akses, keputusan desain |
| `README.md` | cara menjalankan proyek |
| `GUIDE.md` | panduan pemakaian untuk pengguna |
| `LEARN.md` (ini) | bagaimana kode bekerja, dari klik sampai database |

---

## 0. Cara membaca dokumen ini

Kalau kamu hanya punya 60 menit, baca dengan urutan ini sambil membuka file aslinya:

1. `package.json` + `pnpm-workspace.yaml` → memahami monorepo.
2. `docker-compose.yml` → melihat tiga bagian sistem.
3. `api/src/app.ts` → urutan middleware API.
4. `api/src/routes/deposit.routes.ts` → satu endpoint lengkap.
5. `api/src/services/deposit.service.ts` → aturan bisnis + transaksi database.
6. `api/prisma/schema.prisma` → bentuk data.
7. `web/next.config.js` + `web/src/lib/api.ts` + `web/src/lib/auth.ts` → cara web memanggil API.
8. `web/src/app/(app)/layout.tsx` + `web/src/app/(app)/setoran/page.tsx` → server component & proteksi halaman.

Sisanya di dokumen ini adalah penjelasan "kenapa"-nya.

---

## 1. Peta besar sistem

Proyek ini **bukan** satu aplikasi Next.js yang berisi API. Ada dua aplikasi terpisah yang dijalankan bersamaan:

```
┌─────────────────────────────────────────────────────────────────────┐
│  BROWSER                                                            │
│  http://localhost:3000                                              │
└───────────────┬───────────────────────────────┬─────────────────────┘
                │ navigasi halaman              │ fetch('/api/v1/...')
                ▼                               ▼
┌───────────────────────────────┐   rewrite   ┌─────────────────────────┐
│  WEB — Next.js 15             │────────────►│  API — Express 4        │
│  web/                         │  /api/v1/*  │  http://localhost:4000  │
│                               │             │                         │
│  • Server Components          │             │  route → middleware     │
│    (fetch ke API + cookie)    │             │  → controller → service │
│  • Client Components          │             │                         │
│  • middleware.ts (cek cookie) │             │  Zod, JWT, bcrypt       │
└───────────────┬───────────────┘             └───────────┬─────────────┘
                │                                         │ Prisma Client
                │ server-side fetch                       ▼
                │                              ┌─────────────────────────┐
                └─────────────────────────────►│  PostgreSQL             │
                                               │  localhost:5433         │
                                               │  (embedded-postgres)    │
                                               └─────────────────────────┘
```

Poin penting:

- **Satu origin di mata browser.** Browser hanya bicara ke `localhost:3000`. Permintaan `/api/v1/...` diteruskan (rewrite) oleh Next.js ke Express. Karena satu origin, cookie `httpOnly` bisa dipakai tanpa masalah CORS.
- **Dua cara web memanggil API:**
  - Dari **Client Component** → `web/src/lib/api.ts`, memakai path relatif `/api/v1` (lewat rewrite).
  - Dari **Server Component** → `web/src/lib/auth.ts`, memanggil langsung `http://localhost:4000/api/v1` (atau `API_INTERNAL_URL` di Docker) sambil meneruskan cookie dari request masuk.
- **Database hanya diakses API.** Web tidak pernah menyentuh Prisma/PostgreSQL. Ini yang membuat API bisa dipakai ulang oleh aplikasi lain (mobile, dsb.).

### 1.1 Dev vs produksi (Docker)

| | Dev lokal | `docker compose up` |
|---|---|---|
| Database | `embedded-postgres` (binary lokal, data di `.pgdata/`) | container `postgres:16-alpine`, volume `pgdata` |
| API | `tsx watch src/server.ts` (port 4000) | image dari `api/Dockerfile`, port 4000 |
| Web | `next dev -p 3000` | image dari `web/Dockerfile`, port 3000 |
| Alamat API dari web | `http://localhost:4000/api/v1` | `http://api:4000/api/v1` (nama service Docker) |
| Migrasi | `pnpm db:migrate` manual | otomatis di `CMD` image API: `prisma migrate deploy` lalu start |

Di Docker, `API_INTERNAL_URL` diberikan sebagai build arg ke web (`docker-compose.yml`), karena rewrite Next.js membutuhkannya saat build/start.

> Catatan kecil yang bisa jadi latihan: `package.json` mengunci `pnpm@12.23.0`, sedangkan kedua Dockerfile mengaktifkan `pnpm@11.1.0`. Ini belum tentu rusak, tapi ketidakcocokan versi package manager adalah sumber bug build yang klasik.

---

## 2. Monorepo: tiga paket, satu kontrak

```
rekam-pilah/
├─ api/                 → @rekampilah/api      (Express + Prisma)
├─ web/                 → @rekampilah/web      (Next.js)
├─ packages/shared/     → @rekampilah/shared   (kontrak bersama)
├─ scripts/             → setup, start-all, database lokal
├─ docs/                → openapi.yaml, diagram
├─ docker-compose.yml
└─ pnpm-workspace.yaml
```

`pnpm-workspace.yaml` mendaftarkan `api`, `web`, dan `packages/*` sebagai workspace. Dependency antar paket memakai `workspace:*`:

```json
// api/package.json & web/package.json
"@rekampilah/shared": "workspace:*"
```

### 2.1 Apa isi `packages/shared`?

Ini **bukan** library yang di-build jadi `dist`. Isinya source TypeScript yang diimpor langsung, dan `tsconfig` tiap paket memetakan path-nya:

```json
// tsconfig.base.json
"paths": {
  "@rekampilah/shared": ["packages/shared/src/index.ts"],
  "@rekampilah/shared/*": ["packages/shared/src/*"]
}
```

Isinya:

| File | Isi | Dipakai oleh |
|---|---|---|
| `constants.ts` | `ROLE`, `PICKUP_STATUS`, `ERROR_CODE`, `MAX_ACTIVE_PICKUPS`, `WEIGHT_LIMITS`, `API_BASE` | API + web |
| `types.ts` | bentuk respons `{ data }`, `{ data, meta }`, `{ error }` | API + web |
| `schemas/*.ts` | skema Zod untuk body/query + tipe hasil `z.infer` | validasi API + form web |

**Inilah kunci yang membuat dua aplikasi tidak "bercerai".** Contoh: aturan "berat minimal 0,1 kg" hanya ditulis sekali di `WEIGHT_LIMITS`, lalu dipakai oleh skema Zod di API *dan* form di web.

```ts
// packages/shared/src/schemas/deposit.ts
export const depositItemSchema = z.object({
  wasteTypeId: z.string().cuid('Jenis sampah tidak valid'),
  weightKg: z.coerce.number()
    .min(WEIGHT_LIMITS.MIN_ITEM_KG, `Berat minimal ${WEIGHT_LIMITS.MIN_ITEM_KG} kg`)
    .max(WEIGHT_LIMITS.MAX_ITEM_KG, `Berat maksimal ${WEIGHT_LIMITS.MAX_ITEM_KG} kg`),
});
export type CreateDepositInput = z.infer<typeof createDepositSchema>;
```

Skema yang sama dipakai:

- API: `validate({ body: createDepositSchema })` di route.
- Web: belum tentu semua form memakai resolver Zod (contoh `setoran/baru` memvalidasi manual), tetapi tipe `CreateDepositInput` bisa dipakai bersama. Login memakai `zodResolver(loginSchema)`.

**Pelajaran:** tipe TypeScript hilang saat runtime. Zod adalah "tipe yang hidup" — ia memvalidasi data yang benar-benar datang dari luar (HTTP body). Jangan pernah percaya `req.body` tanpa validasi.

---

## 3. Perjalanan satu request (contoh: login)

Mari ikuti `POST /api/v1/auth/login` dari klik tombol sampai cookie terpasang.

### Langkah 1 — Browser

`web/src/app/login/page.tsx` (Client Component) mengirim:

```ts
await api.post('/auth/login', values);
```

`api.post` → `apiFetch` di `web/src/lib/api.ts`:

```ts
fetch(`${API_BASE}${normalized}`, {
  ...init,
  credentials: 'include',   // izinkan cookie
  headers,                  // Content-Type: application/json
});
```

`API_BASE` = `'/api/v1'` (dari shared constants), jadi request menuju `http://localhost:3000/api/v1/auth/login`.

### Langkah 2 — Next.js rewrite

```js
// web/next.config.js
async rewrites() {
  const target = process.env.API_INTERNAL_URL ?? 'http://localhost:4000/api/v1';
  return [{ source: '/api/v1/:path*', destination: `${target}/:path*` }];
}
```

Next meneruskan request ke Express. Di dev, target default `http://localhost:4000/api/v1`.

### Langkah 3 — Express menerima request

Urutan middleware di `api/src/app.ts` **penting** dan dijalankan dari atas ke bawah:

```ts
app.use(pinoHttp(...));            // 1. log request (password diredact)
if (NODE_ENV !== 'production')
  app.use('/api/v1/docs', docsRouter); // 2. Swagger, sengaja sebelum helmet
app.use(helmet());                 // 3. header keamanan
app.use(cors({ origin: ..., credentials: true })); // 4. CORS
app.use(checkOrigin);              // 5. tolak request non-GET tanpa Origin valid (CSRF)
app.use(cookieParser());           // 6. parse cookie → req.cookies
app.use(express.json({ limit: '100kb' })); // 7. parse body JSON
app.use(globalLimiter);            // 8. rate limit global
app.use('/api/v1', apiRouter);     // 9. routing
app.use(notFound);                 // 10. 404 JSON
app.use(errorHandler);             // 11. semua error → JSON seragam
```

### Langkah 4 — Route

```ts
// api/src/routes/auth.routes.ts
authRouter.post(
  '/login',
  loginLimiter,                         // maksimal 5 percobaan / 15 menit / IP+email
  validate({ body: loginSchema }),      // validasi & ganti req.body dengan hasil parse
  asyncHandler(controller.login),       // controller async, error otomatis ke next()
);
```

`asyncHandler` ada karena Express 4 **tidak** menangkap error dari `async` function secara otomatis. Tanpa ini, `throw` di controller akan jadi unhandled rejection, bukan respons 500 yang rapi.

### Langkah 5 — Controller

```ts
// api/src/controllers/auth.controller.ts
export async function login(req, res) {
  const result = await authService.login(req.body.email, req.body.password);
  setSessionCookies(res, result.session);
  res.json({ data: { user: result.user } });
}
```

Controller sengaja tipis: **tidak ada aturan bisnis di sini**, hanya menerjemahkan HTTP ↔ service.

### Langkah 6 — Service

`api/src/services/auth.service.ts`:

1. `prisma.user.findUnique({ where: { email } })`
2. `comparePassword` (bcrypt)
3. tolak `INACTIVE`
4. buat sesi:
   - access token JWT (`signAccess`) berisi `{ sub, role }`, umur 15 menit.
   - refresh token JWT (`signRefresh`) berisi `{ sub, jti }`, umur 7 hari.
   - **hash SHA-256 refresh token disimpan di tabel `refresh_tokens`**; token aslinya hanya ada di cookie.
5. kembalikan `{ user, session }`.

### Langkah 7 — Cookie

```ts
res.cookie('access_token', session.accessToken, {
  httpOnly: true, secure: NODE_ENV === 'production', sameSite: 'lax', path: '/',
});
res.cookie('refresh_token', session.refreshToken, {
  httpOnly: true, secure: NODE_ENV === 'production', sameSite: 'lax',
  path: '/api/v1/auth',   // hanya dikirim ke endpoint auth
});
```

Karena browser melihat respons dari origin yang sama (`localhost:3000`), ia menyimpan kedua cookie. Halaman login lalu melakukan **full reload**:

```ts
window.location.href = params.get('next') ?? '/dashboard';
```

Reload penting: `middleware.ts` dan Server Component membaca cookie dari request HTTP berikutnya, bukan dari state React.

**Pelajaran:** ini pola "cookie-based session", bukan `localStorage`. `httpOnly` membuat JavaScript tidak bisa membaca token (mitigasi XSS), dan `sameSite=lax` + `checkOrigin` membantu mitigasi CSRF. Trade-off-nya: butuh disiplin CORS/origin dan path cookie.

---

## 4. Anatomi API

### 4.1 Struktur folder

```
api/src/
├─ app.ts              // konfigurasi Express (tanpa listen)
├─ server.ts           // connect Prisma + listen + graceful shutdown
├─ config/
│  ├─ env.ts           // validasi environment saat boot, exit kalau salah
│  └─ prisma.ts        // satu instance PrismaClient
├─ routes/             // definisi URL + middleware + controller mana
├─ controllers/        // terjemahan HTTP ↔ service
├─ services/           // aturan bisnis + query Prisma + transaksi
├─ middlewares/        // auth, authorize, validate, rate limit, origin, error
├─ utils/              // ApiError, asyncHandler, jwt, berat, kode dokumen, paginasi
├─ types/express.d.ts  // menambah req.user & req.log ke tipe Express
└─ prisma/             // schema, migrasi, seed (di api/prisma)
```

### 4.2 Tanggung jawab tiap lapisan

| Lapisan | Boleh melakukan | Tidak boleh |
|---|---|---|
| `routes` | menyusun rantai middleware, memilih skema validasi | query database |
| `controllers` | baca `req`, panggil service, set status & body | aturan bisnis, query Prisma |
| `services` | aturan bisnis, transaksi, query Prisma, mapping DTO | akses `req`/`res` |
| `utils` | fungsi murni & helper lintas service | menyimpan state request |
| `middlewares` | memeriksa request, memanggil `next()` | logika domain yang kompleks |

Aturan praktis: **kalau butuh `req` atau `res` di luar controller, kemungkinan logikanya salah tempat.** Ini membuat service bisa dipanggil dari tempat lain — dan memang terjadi: `pickup.service.complete()` memanggil `deposit.service.create()` tanpa lewat HTTP.

### 4.3 Error yang seragam

Semua error melewati `errorHandler` dan keluar dalam bentuk:

```json
{ "error": { "code": "BUSINESS_RULE", "message": "...", "details": [...] } }
```

`ApiError` (`api/src/utils/ApiError.ts`) memetakan makna ke status:

| Helper | Status | Kapan |
|---|---|---|
| `badRequest` | 400 | input tidak masuk akal |
| `unauthorized` | 401 | belum login / token kedaluwarsa |
| `forbidden` | 403 | login tapi tidak berhak |
| `notFound` | 404 | data tidak ada **atau** bukan miliknya (sengaja disamarkan) |
| `conflict` | 409 | duplikat / state bentrok |
| `business` | 422 | melanggar aturan bisnis (mis. saldo tidak cukup) |

`errorHandler` juga menerjemahkan:

- `ZodError` → 400 + daftar `{ field, message }`,
- `Prisma P2002` (unique constraint) → 409,
- `Prisma P2025` (record tidak ditemukan) → 404,
- payload terlalu besar → 413.

Di web, `ApiClientError` (`web/src/lib/api.ts`) membawa `status`, `code`, dan `details`, sehingga UI bisa menampilkan pesan server apa adanya.

**Pelajaran:** jangan membuat format error berbeda di tiap endpoint. Satu format = satu tempat penanganan di frontend.

### 4.4 Validasi query juga penting

`validate` bukan hanya untuk body:

```ts
depositRouter.get('/', validate({ query: listDepositsQuery }), asyncHandler(controller.list));
```

`listDepositsQuery` memaksa `page`/`limit` jadi angka, membatasi `limit` maksimal 100, dan memvalidasi rentang tanggal. Tanpa ini, `?limit=999999` bisa membebani database.

`validate` mengganti `req.query`/`req.params` dengan hasil parse (sehingga tipe & default konsisten). Di Express 4 ini bisa; di Express 5 `req.query` getter-only sehingga butuh pendekatan lain — detail versi framework seperti ini layak diperhatikan saat upgrade.

---

## 5. Database & Prisma

### 5.1 Kenapa Prisma?

Prisma memberi tiga hal:

1. **Schema sebagai sumber kebenaran** (`api/prisma/schema.prisma`) → menghasilkan tipe TypeScript.
2. **Migration** yang tercatat sebagai file SQL.
3. **Query builder type-safe** (`prisma.deposit.findMany({ where, include })`).

Alurnya:

```
schema.prisma ──prisma generate──► node_modules/.prisma/client (tipe + query engine)
      │
      └──prisma migrate dev──► api/prisma/migrations/<timestamp>_nama/migration.sql
                                        │
                              prisma migrate deploy (dev/test/prod)
                                        ▼
                                   PostgreSQL
```

Perintah yang tersedia dari root:

```bash
pnpm db:migrate   # prisma migrate deploy (menerapkan migrasi yang ada)
pnpm db:seed      # data demo
pnpm db:reset     # drop + migrate + seed ulang (hati-hati: data hilang)
pnpm db:studio    # GUI database
```

### 5.2 Bentuk data

Model utama (lihat `api/prisma/schema.prisma`):

```
User ──1:1── MemberAccount ──1:N── BalanceLedger
 │
 ├─1:N─ Deposit ──1:N── DepositItem ──N:1── WasteType ──1:N── WastePrice
 ├─1:N─ Pickup ──0:1── Deposit
 ├─1:N─ Activity
 └─1:N─ SortingRecord ──N:1── Household
```

Hal-hal yang sengaja dipilih:

- **`@@map("users")`** dkk: nama tabel di database snake_case, nama model di kode PascalCase.
- **ID `cuid()`**: unik, tidak berurutan, aman dipakai di URL (tidak membocorkan jumlah data).
- **Enum di database** (`Role`, `PickupStatus`, ...) supaya status tidak salah ketik.
- **`BigInt` untuk berat (gram)**. Bukan `Float`, karena pembulatan desimal bisa membuat saldo tidak balance. Semua berat disimpan sebagai bilangan bulat gram; konversi ke kg hanya di lapisan tampilan (`gramToKg`).
- **`BigInt` untuk rupiah estimasi**. Rupiah estimasi juga bilangan bulat, tidak ada sen.
- **`Decimal` tidak dipakai** karena tidak ada pecahan uang yang perlu disimpan.

### 5.3 Kenapa berat, bukan saldo uang?

Aturan bisnis proyek: **saldo adalah berat (kg)**, rupiah hanya estimasi. Karena itu `MemberAccount.balanceGram`, bukan `balanceRupiah`. Ini contoh bagus bagaimana keputusan domain mengubah schema.

### 5.4 Ledger: saldo yang bisa diaudit

Saldo tidak hanya disimpan sebagai satu angka; setiap perubahan dicatat di `BalanceLedger`:

| Field | Arti |
|---|---|
| `direction` | `CREDIT` (setoran) / `DEBIT` (void) |
| `weightDeltaGram` | perubahan berat |
| `weightAfterGram` | saldo setelah perubahan (snapshot) |
| `refType`, `refId` | sumber perubahan (`DEPOSIT` / `DEPOSIT_VOID`) |
| `@@unique([refType, refId])` | **satu referensi hanya boleh menghasilkan satu entri** |

`@@unique` itu adalah pengaman idempotensi: kalau ada percobaan ganda (request diulang, race condition), database menolak entri kedua, bukan diam-diam menambah saldo dua kali.

**Pelajaran:** saldo yang dihitung dari ledger selalu bisa direkonstruksi. Menyimpan saldo + ledger sekaligus mempercepat pembacaan, tetapi keduanya harus diubah dalam **satu transaksi**.

### 5.5 Transaksi dan row lock

Contoh paling padat ada di `deposit.service.create()`:

```ts
const result = await prisma.$transaction(async (tx) => {
  // 1. kode dokumen harian
  const count = await tx.deposit.count({ where: { createdAt: { gte: start, lt: end } } });
  const code = documentCode('DEP', count + 1, depositedAt);

  // 2. buat deposit + item
  const deposit = await tx.deposit.create({ data: { ..., items: { create: prepared } }, include: depositInclude });

  // 3. kalau dari penjemputan, tandai pickup selesai
  if (options?.pickupId) { await tx.pickup.update({ ... }); }

  // 4. kunci baris saldo supaya dua request tidak saling menimpa
  const rows = await tx.$queryRaw`
    SELECT id, "balanceGram" FROM "member_accounts"
    WHERE "userId" = ${input.nasabahId} FOR UPDATE
  `;
  const account = rows[0];
  if (!account) throw ApiError.business('Akun saldo nasabah tidak ditemukan');

  const balanceAfter = account.balanceGram + BigInt(totalWeightGram);

  // 5. update saldo + catat ledger
  await tx.memberAccount.update({ where: { id: account.id }, data: { balanceGram: balanceAfter } });
  await tx.balanceLedger.create({ data: { ..., weightAfterGram: balanceAfter, refType: 'DEPOSIT', refId: deposit.id } });

  return { deposit, balanceAfter };
});
```

Kenapa `SELECT ... FOR UPDATE`?

Tanpa lock, dua petugas yang menyetor bersamaan bisa membaca saldo yang sama (mis. 10.000 gram), lalu keduanya menulis 15.000 gram — satu setoran hilang. `FOR UPDATE` mengunci baris sampai transaksi selesai, sehingga update kedua menunggu dan membaca angka terbaru.

Kenapa ada loop `for (let attempt = 0; attempt < 5; attempt++)`?

Kode dokumen dihitung dari `count + 1`. Dua transaksi bersamaan bisa menghasilkan kode yang sama; `code` unik di database, jadi yang kalah mendapat error `P2002`. Loop mencoba ulang dengan nomor berikutnya. Ini pola "optimistic retry" untuk nomor urut.

Kenapa `pickup.update` ikut di transaksi?

Kalau pembuatan deposit berhasil tetapi pickup gagal ditandai selesai (atau sebaliknya), data jadi inkonsisten. Satu transaksi = semua berhasil atau semua dibatalkan.

**Pelajaran:** transaksi bukan hanya "bungkus beberapa query". Ia harus mencakup **semua** perubahan yang saling bergantung, termasuk status di tabel lain.

### 5.6 Tanggal & zona waktu

- Database menyimpan `DateTime` (UTC).
- `requestedDate` memakai `@db.Date` (tanggal saja).
- API memformat tanggal dengan `toISOString().slice(0, 10)` untuk dikirim ke UI.
- Rentang harian dihitung dengan `Date.UTC(...)` di `utils/documentCode.ts`.

Ini menghindari bug "tanggal bergeser satu hari" yang sering muncul kalau server dan browser beda zona waktu. Untuk aplikasi Indonesia, kamu bisa mempertimbangkan zona `Asia/Jakarta` secara eksplisit — tetapi apa pun pilihannya, **satu konvensi di seluruh aplikasi**.

---

## 6. Autentikasi & otorisasi secara lengkap

Ada tiga lapisan yang harus dipahami terpisah:

### 6.1 Lapisan API — siapa kamu?

`api/src/middlewares/auth.ts`:

```ts
const cookieToken = req.cookies?.access_token;
const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
const token = cookieToken ?? bearer;

const payload = verifyAccess(token);         // tanda tangan + expiry JWT
const user = await prisma.user.findUnique({  // cek ulang ke database
  where: { id: payload.sub },
  select: { id: true, role: true, status: true },
});
if (!user) throw ApiError.unauthorized();
if (user.status === 'INACTIVE') throw ApiError.forbidden('Akun Anda tidak aktif');

req.user = { id: user.id, role: user.role };
```

Dua hal penting:

1. **JWT diverifikasi, lalu user dicek ulang ke DB.** Jadi menonaktifkan akun langsung berlaku, tidak menunggu token kedaluwarsa 15 menit.
2. Mendukung cookie **dan** header `Authorization: Bearer`, berguna untuk tes/API client.

### 6.2 Lapisan API — boleh melakukan apa?

`authorize('PETUGAS', 'ADMIN')` hanya membaca `req.user.role`. Contoh route:

```ts
depositRouter.post('/', authorize('PETUGAS', 'ADMIN'), validate(...), controller.create);
pickupRouter.post('/:id/approve', authorize('PETUGAS', 'ADMIN'), ...);
pickupRouter.post('/:id/complete', authorize('PETUGAS', 'ADMIN'), ...);
pickupRouter.post('/:id/cancel', authorize('NASABAH', 'ADMIN'), ...);
```

Tapi **role saja tidak cukup**. Ada juga kepemilikan data, yang ditegakkan di service:

```ts
// deposit.service.detail
if (actor.role === 'NASABAH' && deposit.nasabahId !== actor.id) {
  throw ApiError.notFound('Setoran tidak ditemukan');  // 404, bukan 403
}
```

Mengapa 404? Supaya nasabah tidak bisa menebak keberadaan data orang lain.

**Pelajaran:** `authorize` = "peran apa"; service = "data siapa". Keduanya wajib.

### 6.3 Access token vs refresh token

| | Access token | Refresh token |
|---|---|---|
| Umur | 15 menit (`ACCESS_TOKEN_TTL`) | 7 hari (`REFRESH_TOKEN_TTL`) |
| Isi | `{ sub, role }` | `{ sub, jti }` |
| Disimpan di | cookie `access_token`, path `/` | cookie `refresh_token`, path `/api/v1/auth` |
| Di database | tidak | hash SHA-256 di `refresh_tokens` |
| Tujuan | otorisasi tiap request | memperbarui sesi tanpa login ulang |

`POST /auth/refresh` melakukan **rotasi**:

1. verifikasi JWT refresh,
2. cari hash di DB; kalau tidak ada/revoked/expired → **revoke semua sesi user** (indikasi token dicuri/dipakai ulang),
3. revoke token lama,
4. buat pasangan token baru.

`POST /auth/logout` me-revoke refresh token dan menghapus cookie.

**Temuan penting untuk dipelajari:** web saat ini **belum** memanggil `/auth/refresh`. `apiFetch` tidak mencoba refresh saat menerima 401. Artinya setelah access token 15 menit kedaluwarsa, halaman akan redirect ke login meskipun refresh token masih valid. Endpoint refresh sudah ada dan teruji di API — ini kesempatan latihan yang bagus (lihat bagian 13).

### 6.4 Lapisan web — proteksi navigasi

Ada dua pemeriksaan, dengan kekuatan berbeda:

```ts
// web/src/middleware.ts — berjalan di edge/proxy, sebelum render
const token = request.cookies.get('access_token');
if (!token) redirect('/login?next=...');
```

Middleware hanya memeriksa **keberadaan** cookie, bukan validitasnya. Cookie kedaluwarsa tetap lolos di sini.

```ts
// web/src/app/(app)/layout.tsx — Server Component
const me = await getSession();     // fetch /auth/me dengan cookie diteruskan
if (!me) redirect('/login');
```

`getSession()` di `web/src/lib/auth.ts` memanggil API dan mengembalikan `null` kalau 401. Inilah pemeriksaan yang sebenarnya. Layout juga memfilter menu berdasarkan `me.role`, sehingga nasabah tidak melihat menu admin.

`requireRole(['ADMIN'])` tersedia untuk halaman yang butuh peran tertentu (dipakai di halaman tertentu, mis. laporan/pengguna). Server Component bisa melakukan redirect sebelum halaman dirender.

**Pelajaran:** middleware adalah optimasi UX (redirect cepat), bukan pengaman. Pengaman sebenarnya tetap di API.

### 6.5 Kenapa cookie, bukan JWT di localStorage?

- `httpOnly` → tidak bisa dibaca JavaScript, mengurangi dampak XSS.
- `sameSite=lax` + `checkOrigin` → mengurangi CSRF.
- `secure` otomatis di produksi (HTTPS).
- Refresh token dibatasi `path=/api/v1/auth`, jadi tidak ikut terkirim ke setiap request.

Konsekuensinya: aplikasi harus satu origin (atau CORS + `credentials` yang benar). Di proyek ini, rewrite Next.js menyatukan origin.

---

## 7. Web: App Router untuk orang Vite

### 7.1 Perbedaan mental model

| Vite + React SPA | Next.js App Router (proyek ini) |
|---|---|
| Semua komponen jalan di browser | Komponen **default** jalan di server |
| `fetch` selalu dari browser | Server Component `fetch` dari Node, cookie harus diteruskan manual |
| Routing di `react-router` | Routing dari struktur folder `app/` |
| Tidak ada "server" kecuali backend terpisah | Next punya server sendiri (SSR, rewrite, middleware) |
| Env `VITE_*` terekspos ke browser | Env server tidak terekspos; hanya `NEXT_PUBLIC_*` yang masuk bundle |
| Build menghasilkan HTML + JS statis | Build menghasilkan server + client bundle; ada rendering per request |

### 7.2 Struktur `web/src/app`

```
app/
├─ layout.tsx                 // <html><body> global
├─ page.tsx                   // "/" → redirect ke /dashboard atau /login
├─ globals.css                // Tailwind + class komponen (.card, .btn, .input)
├─ login/page.tsx             // Client Component (form)
├─ register/page.tsx
├─ publik/page.tsx            // Server Component, revalidate 60 detik
└─ (app)/                     // route group: TIDAK muncul di URL
   ├─ layout.tsx              // header + sidebar + cek sesi
   ├─ dashboard/page.tsx      // /dashboard
   ├─ setoran/page.tsx        // /setoran
   ├─ setoran/baru/page.tsx   // /setoran/baru (Client Component)
   ├─ setoran/[id]/page.tsx   // /setoran/:id
   ├─ penjemputan/...
   └─ ...
```

`(app)` adalah **route group**: tanda kurung membuat folder itu tidak menjadi segmen URL, tetapi tetap bisa punya `layout.tsx` sendiri. Jadi `/setoran` memakai `app/(app)/layout.tsx`, bukan layout root saja.

### 7.3 Server Component: mengambil data dengan cookie

Contoh `web/src/app/(app)/setoran/page.tsx`:

```tsx
export default async function SetoranPage({ searchParams }) {
  const me = await getSession();              // server-side, cookie diteruskan
  if (!me) return null;

  const params = await searchParams;           // Next 15: searchParams adalah Promise
  const query = new URLSearchParams({ page: String(page), limit: '20' });

  const endpoint = me.role === 'NASABAH'
    ? `/me/deposits?${query}`                  // nasabah hanya melihat miliknya
    : `/deposits?${query}`;                    // staf melihat semua

  const deposits = await apiGetList<Deposit>(endpoint);
  ...
}
```

`apiGetList` (`web/src/lib/auth.ts`):

```ts
const cookieHeader = (await cookies()).toString();
return fetch(`${API_BASE}${path}`, {
  headers: { cookie: cookieHeader, 'Content-Type': 'application/json' },
  cache: 'no-store',
});
```

Ini yang sering membingungkan developer Vite: **tidak ada browser yang otomatis mengirim cookie**. Server Component harus mengambil cookie dari request masuk (`next/headers`) dan meneruskannya ke API. `cache: 'no-store'` memastikan data selalu segar.

Keuntungan pola ini:

- Halaman langsung berisi data (tidak ada loading spinner awal).
- Logika akses data tidak perlu dikirim ke client.
- `me.role` bisa dipakai untuk menyusun UI di server.

### 7.4 Client Component: form & interaksi

File dengan `'use client'` di baris pertama berjalan di browser. Contoh `web/src/app/(app)/setoran/baru/page.tsx` dan `web/src/components/PickupActions.tsx`.

Pola umum:

```tsx
'use client';
const [items, setItems] = useState(...);
const router = useRouter();

async function save() {
  const body = await api.post('/deposits', payload);   // lewat rewrite
  router.refresh();                                    // minta server render ulang
}
```

`router.refresh()` memicu Server Component di halaman yang sama untuk mengambil data lagi, tanpa kehilangan state client. Ini pengganti "refetch setelah mutation" ala React Query.

**Aturan praktis:**

- Taruh `'use client'` di daun (form, tombol, modal), bukan di layout/halaman besar.
- Halaman daftar/detail tetap Server Component.
- Jangan memanggil `cookies()`/`headers()` di Client Component.

### 7.5 Dua jalur fetch yang harus kamu bedakan

| | Client (`web/src/lib/api.ts`) | Server (`web/src/lib/auth.ts`) |
|---|---|---|
| Dipakai di | `'use client'` | Server Component / layout |
| URL | `/api/v1/...` (relatif) | `http://localhost:4000/api/v1` atau `API_INTERNAL_URL` |
| Cookie | browser otomatis (`credentials: 'include'`) | diteruskan manual dari `cookies()` |
| Redirect 401 | ditangani komponen | `getSession` → `null` → `redirect('/login')` |
| Caching | default browser | `cache: 'no-store'` |

Kalau salah pakai, gejalanya khas: **fetch dari server mengembalikan 401** padahal di browser berhasil. Penyebabnya hampir selalu cookie tidak diteruskan.

### 7.6 Halaman publik dan caching

`web/src/app/publik/page.tsx` tidak butuh login:

```tsx
export const revalidate = 60;

const res = await fetch(`${API_BASE}/public/stats`, { next: { revalidate: 60 } });
```

Halaman ini di-cache 60 detik di server Next. API juga punya cache in-memory singkat untuk statistik publik (`api/src/services/public.service.ts`), dengan fungsi `clearPublicStatsCache()` yang dipanggil di test agar tidak bocor antar-test. Ini contoh **dua lapis cache** yang harus kamu sadari saat mengubah data.

---

## 8. Studi kasus end-to-end

### 8.1 Petugas mencatat setoran

1. **UI** `/setoran/baru` (Client Component) memuat jenis sampah:
   `GET /waste-types?isActive=true&limit=100`.
2. Petugas mencari nasabah: `GET /users?role=NASABAH&status=ACTIVE&q=...` (debounce 300 ms).
3. Petugas mengisi item; UI menghitung estimasi dengan harga `activePrice`.
4. Submit → `POST /deposits` dengan `{ nasabahId, items: [{ wasteTypeId, weightKg }] }`.
5. **API route** memeriksa cookie (`auth`), peran (`authorize`), body (`validate`).
6. **Service**:
   - pastikan nasabah valid & aktif,
   - pastikan semua jenis sampah aktif,
   - ambil harga terbaru dengan `effectiveFrom <= depositedAt`,
   - hitung gram & estimasi rupiah,
   - transaksi: buat `deposits` + `deposit_items`, kunci akun, update `balanceGram`, tulis `balance_ledger`.
7. **Respons** memuat `balanceAfterKg`; UI menampilkan "Setoran DEP-... tersimpan: X kg. Saldo ... sekarang Y kg."
8. Halaman detail `/setoran/[id]` membaca `GET /deposits/:id` (server-side).

Yang bisa kamu pelajari: satu aksi UI menyentuh **dua jenis fetch** (client untuk form, server untuk halaman), dan satu endpoint menjalankan **banyak aturan bisnis** yang tidak boleh ada di UI.

### 8.2 Alur penjemputan

Status: `PENDING → APPROVED → COMPLETED` (atau `REJECTED` / `CANCELED`).

1. Nasabah membuat pengajuan (`POST /pickups`, hanya `NASABAH`).
   Service menolak tanggal lampau dan membatasi maksimal 3 pengajuan aktif (`MAX_ACTIVE_PICKUPS`).
2. Petugas menyetujui (`POST /pickups/:id/approve`) atau menolak dengan alasan.
3. Petugas menyelesaikan dengan menimbang (`POST /pickups/:id/complete`).
   Route ini **tidak** menghitung saldo sendiri; ia memanggil `depositService.create(..., { pickupId })`.
   Di dalam transaksi deposit, pickup diubah menjadi `COMPLETED` dan dihubungkan ke `depositId`.
4. UI `PickupActions` menampilkan hasil setoran dan tautan ke detail setoran.

Perhatikan: `Pickup.depositId` unik, dan `complete` menolak pickup yang sudah punya deposit. Jadi satu penjemputan hanya bisa menghasilkan satu setoran — dijaga di kode **dan** di schema.

### 8.3 Void setoran

`POST /deposits/:id/void`:

- Petugas hanya boleh membatalkan setoran yang ia catat, maksimal 24 jam.
- Saldo dikurangi **hanya jika cukup**; kalau tidak, 422 dengan pesan agar mencatat setoran koreksi.
- Ledger mendapat entri `DEBIT` dengan `refType: 'DEPOSIT_VOID'` dan `refId` = id deposit.
- `@@unique([refType, refId])` mencegah void ganda di level database.

Ini contoh bagus "aturan bisnis + constraint database saling melengkapi".

---

## 9. Testing: bagaimana API diuji tanpa browser

```
api/tests/
├─ globalSetup.ts      // migrate ke DATABASE_URL_TEST + TRUNCATE semua tabel
├─ setup.ts            // set env test sebelum src/app diimpor
├─ helpers.ts          // createUser, login, fixtures, resetDatabase
├─ auth-and-modules.test.ts
├─ deposits.test.ts
├─ pickups.test.ts
├─ flows.test.ts       // alur lintas modul (setoran → saldo, pickup → setoran)
└─ unit/
```

Alur satu test:

1. `globalSetup` menyiapkan database uji dan mengosongkan tabel.
2. `helpers.createUser` membuat user + `memberAccount` langsung lewat Prisma.
3. `helpers.login` memanggil API dengan `supertest`, lalu mengambil cookie dari header `set-cookie`.
4. Test memanggil endpoint dengan cookie itu, lalu memeriksa status/body **dan** state database.

```ts
const { cookie } = await login(nasabah.email);
await request(app).post(`${API}/deposits`).set('Cookie', cookie).send(payload).expect(403);
```

Kenapa `supertest(app)` dan bukan server sungguhan? Karena `app.ts` mengekspor Express app tanpa `listen()`. Tes jadi cepat dan tidak bentrok port.

Kenapa `singleFork: true`? Supaya test tidak saling menghapus data saat berjalan paralel terhadap satu database uji.

Perintah:

```bash
pnpm --filter @rekampilah/api test
```

Butuh PostgreSQL uji hidup (`pnpm db:start`) dan `DATABASE_URL_TEST` di `api/.env`.

**Pelajaran:** test API yang baik menguji **perilaku**, bukan implementasi: status code, bentuk respons, dan efek samping di database (saldo, ledger, status pickup).

---

## 10. Menjalankan & men-debug

### 10.1 Perintah penting

```bash
pnpm run setup          # sekali: install, env, DB, migrate, seed
pnpm start:all          # DB + API + web sekaligus (Ctrl+C mematikan semuanya)
pnpm dev                # API + web paralel (DB harus sudah hidup)
pnpm db:start / stop    # PostgreSQL lokal (embedded)
pnpm db:reset           # reset database + seed
pnpm db:studio          # GUI database
pnpm -r typecheck       # cek tipe semua paket
pnpm lint               # ESLint seluruh repo
pnpm test               # test semua paket
```

Port: web **3000**, API **4000**, PostgreSQL **5433**.

Akun seed (password `Password123`): `admin@rekampilah.id`, `petugas1@rekampilah.id`, `petugas2@rekampilah.id`, `nasabah1..8@rekampilah.id` (nasabah8 nonaktif).

### 10.2 Alat debug

- **`GET http://localhost:4000/api/v1/health`** → `{ status: 'ok', db: 'up' }`; 503 kalau DB mati.
- **Swagger** `http://localhost:4000/api/v1/docs` (hanya non-produksi) — spesifikasi di `docs/openapi.yaml`.
- **Log API** memakai `pino`; password, cookie, dan header authorization diredact.
- **Prisma Studio** untuk melihat isi tabel dan memverifikasi ledger setelah setoran/void.
- **DevTools → Network** untuk melihat cookie, status, dan payload; **Application → Cookies** untuk memastikan `access_token` ada.

### 10.3 Gejala umum & penyebab

| Gejala | Penyebab umum |
|---|---|
| `Environment tidak valid` saat start API | `api/.env` belum ada / secret < 32 karakter |
| API 500 `Can't reach database server` | DB belum hidup (`pnpm db:start`) atau port 5433 salah |
| Server Component dapat 401, browser tidak | cookie tidak diteruskan di fetch server |
| Setelah 15 menit tiba-tiba logout | access token kedaluwarsa; refresh belum diimplementasikan di web |
| `P2002` saat mencatat setoran | kode dokumen bentrok (retry) atau data unik ganda |
| Form submit 403 "Origin tidak diizinkan" | `CORS_ORIGIN`/`ORIGIN` tidak cocok, atau request non-GET tanpa Origin |
| Perubahan schema tidak terlihat di tipe | `prisma generate` belum dijalankan |
| Port 3000/4000 sudah dipakai | proses lama masih hidup; hentikan dulu |

---

## 11. Resep menambah fitur (contoh: ringkasan setoran)

Urutan yang mengikuti arsitektur:

1. **Aturan bisnis** — tulis dulu di `PLAN.md`/`SRS.md` bila mengubah perilaku atau nama endpoint/tabel.
2. **Schema** (`api/prisma/schema.prisma`) bila perlu field/tabel baru.
   ```bash
   pnpm --filter @rekampilah/api exec prisma migrate dev --name tambah_ringkasan
   ```
3. **Kontrak** (`packages/shared/src/schemas/...`): skema query/body + tipe `z.infer`.
4. **Service** (`api/src/services/...`): query Prisma, aturan bisnis, mapping DTO (konversi BigInt!).
5. **Controller** (`api/src/controllers/...`): baca `req`, panggil service, `res.json`.
6. **Route** (`api/src/routes/...`): pasang `auth`, `authorize`, `validate`, `asyncHandler`.
7. **UI web**:
   - Server Component untuk halaman/daftar (pakai `getSession` + `apiGetList`),
   - Client Component untuk form/aksi (pakai `api` + `router.refresh()`).
8. **Test** (`api/tests/...`): sukses, validasi gagal, peran salah, kepemilikan data.
9. **Dokumentasi**: `docs/openapi.yaml`, `SRS.md`, `TODO.md` bila relevan.

Checklist cepat sebelum selesai:

- [ ] Endpoint punya `auth` (kecuali publik) dan `authorize` yang tepat.
- [ ] Body/query divalidasi Zod, bukan `as` cast.
- [ ] Nasabah tidak bisa membaca data nasabah lain (404, bukan 403).
- [ ] Tidak ada `passwordHash`/objek Prisma mentah yang ikut terkirim.
- [ ] BigInt dikonversi sebelum `res.json`.
- [ ] Perubahan saldo berada dalam satu transaksi + ledger.
- [ ] `pnpm -r typecheck`, `pnpm lint`, dan test terkait lulus.

---

## 12. Membaca kode dengan urutan yang benar

Cobalah latihan "telusuri tanpa menjalankan" ini:

1. Buka `web/src/app/(app)/setoran/page.tsx`. Tulis daftar fetch yang terjadi saat halaman dibuka, dan endpoint API yang dipanggil untuk peran NASABAH vs PETUGAS.
2. Lanjut ke `api/src/routes/deposit.routes.ts` → `controllers/deposit.controller.ts` → `services/deposit.service.ts`. Tandai di mana `actor.role` mengubah query.
3. Buka `api/prisma/schema.prisma`. Temukan tiga constraint yang mencegah data ganda, dan jelaskan masing-masing.
4. Buka `web/src/app/(app)/penjemputan/baru/page.tsx`. Temukan mengapa hitungan batas hanya dimuat untuk `NASABAH`.
5. Buka `api/src/services/pickup.service.ts` fungsi `complete`. Jelaskan mengapa ia memanggil `depositService.create` alih-alih membuat deposit sendiri.

Kalau kamu bisa menjawab kelimanya tanpa menjalankan aplikasi, kamu sudah memahami arsitekturnya.

---

## 13. Latihan bertingkat

### Level 1 — membaca & menjelaskan

1. Jelaskan perbedaan `auth` dan `authorize` dengan contoh route masing-masing.
2. Mengapa `asyncHandler` diperlukan di Express 4? Apa yang terjadi tanpanya?
3. Mengapa `balanceGram` memakai `BigInt`, bukan `Float`?
4. Apa yang terjadi kalau dua petugas menyetor untuk nasabah yang sama pada detik yang sama?

### Level 2 — perubahan kecil

5. Tambahkan filter `status` pada halaman `/setoran` untuk peran nasabah (cek dulu endpoint `/me/deposits`).
6. Tambahkan field `note` opsional pada form setoran (schema → service → UI → test).
7. Buat halaman `/setoran/[id]` menampilkan `voidReason` dan siapa yang membatalkan (cek bentuk respons service).

### Level 3 — fitur lintas lapisan

8. **Auto-refresh sesi di web.** Saat `apiFetch` menerima 401, panggil `POST /auth/refresh` sekali, lalu ulangi request. Pertimbangkan: request berapa yang boleh menunggu refresh bersamaan? Bagaimana mencegah loop?
9. **Endpoint ringkasan.** `GET /deposits/summary?from=&to=` mengembalikan total berat, total estimasi, jumlah setoran, dikelompokkan per jenis sampah. Buat skema Zod, service dengan `groupBy`, route, test, dan tampilkan di dashboard.
10. **Perbaiki hitungan batas penjemputan.** Saat ini web menghitung sendiri dengan mengambil 50 pickup. Buat endpoint yang mengembalikan jumlah pengajuan aktif milik nasabah, lalu pakai di UI. Bandingkan: apa kelebihan menghitung di server vs di client?

### Level 4 — arsitektur & kualitas

11. **Idempotency key untuk setoran.** Tambahkan header `Idempotency-Key`; simpan di tabel; kalau request diulang dengan key sama, kembalikan hasil sebelumnya. Diskusikan mengapa ini lebih baik daripada mengandalkan retry UI.
12. **Audit akses.** Tambahkan test yang memastikan setiap route non-publik memiliki `auth` (bisa dengan membaca router secara terprogram atau daftar manual).
13. **Docker tanpa race.** `web` hanya `depends_on: api` tanpa healthcheck. Tambahkan healthcheck pada API dan `condition: service_healthy`, lalu jelaskan perbedaannya saat startup.

---

## 14. Glosarium

| Istilah | Arti di proyek ini |
|---|---|
| **Monorepo** | satu repo berisi beberapa paket (`api`, `web`, `shared`) |
| **Workspace** | paket yang saling mengenal lewat `pnpm-workspace.yaml` |
| **Server Component** | komponen Next yang dirender di server; boleh `async`, tidak boleh `useState` |
| **Client Component** | komponen dengan `'use client'`; berjalan di browser |
| **Route group** | folder `(app)` yang tidak mengubah URL |
| **Rewrite** | aturan Next memetakan `/api/v1/*` ke server Express |
| **Middleware** | fungsi yang berjalan sebelum handler; di Express maupun Next |
| **JWT** | token bertanda tangan berisi klaim (`sub`, `role`) |
| **Access token** | token pendek untuk otorisasi tiap request |
| **Refresh token** | token panjang untuk memperbarui access token; dirotasi & disimpan hash-nya |
| **Ledger** | catatan append-only setiap perubahan saldo |
| **Idempotensi** | operasi yang sama boleh diulang tanpa efek ganda |
| **Transaksi** | sekumpulan query yang sukses/gagal bersama |
| **Row lock (`FOR UPDATE`)** | mengunci baris agar tidak ditulis bersamaan |
| **P2002 / P2025** | kode error Prisma: unique violation / record not found |
| **DTO** | bentuk data yang dikirim ke client (bukan objek Prisma mentah) |
| **422 Business Rule** | input valid secara format tetapi melanggar aturan bisnis |
| **Seed** | data awal/demo yang idempotent |
| **Truncate** | mengosongkan tabel (dipakai di test) |

---

## 15. Ringkasan satu halaman

- **Dua aplikasi, satu kontrak.** Next.js (UI + proxy) dan Express (API) berbagi tipe & skema Zod lewat `packages/shared`.
- **Browser hanya bicara ke Next.** `/api/v1/*` di-rewrite ke Express, sehingga cookie `httpOnly` bekerja same-origin.
- **API berlapis:** route → middleware (`auth`, `authorize`, `validate`) → controller tipis → service berisi aturan bisnis → Prisma → PostgreSQL.
- **Validasi di batas sistem.** Zod memeriksa body/query/params; error keluar seragam `{ error: { code, message, details } }`.
- **Database adalah penjaga terakhir.** Unique constraint, foreign key, dan transaksi menutup celah yang tidak bisa dijamin kode aplikasi saja.
- **Saldo = berat (gram, BigInt) + ledger.** Rupiah hanya estimasi; setiap perubahan saldo punya jejak audit.
- **Auth berlapis:** cookie httpOnly, JWT access pendek, refresh token dirotasi & di-hash, user dicek ulang ke DB, kepemilikan data dicek di service.
- **Web memakai dua jalur fetch:** client lewat proxy, server dengan cookie diteruskan manual. Salah jalur = 401 misterius.
- **Test API menguji perilaku + efek database**, bukan implementasi internal.

Kalau kamu memahami jalur `POST /deposits` dari form sampai ledger, kamu sudah memahami 80% arsitektur proyek ini.
