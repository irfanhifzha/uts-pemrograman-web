# [Nama Aplikasi] — Spesifikasi Kebutuhan dan Rancangan Aplikasi Web

**Mata kuliah:** Pemrograman Web — UTS
**Nama / NIM:** ____ / ____
**Studi kasus nomor:** ____ ( ____ )
**Tautan Figma/Penpot:** ____
**Tautan repositori (opsional):** ____

## Daftar Isi
(otomatis / manual)

---

## A. Software Requirements Specification

### A.1 Pendahuluan
- **Tujuan:**
- **Ruang lingkup:**
- **Definisi dan singkatan:**

### A.2 Deskripsi Produk
- **Konteks sistem:**
- **Aktor dan karakteristik:**

| Aktor | Deskripsi | Hak utama |
|---|---|---|
| | | |

- **Asumsi:**
- **Batasan:**

### A.3 Kebutuhan Fungsional

| ID | User story | Kriteria penerimaan | MoSCoW |
|---|---|---|---|
| FR-01 | Sebagai ___, saya ingin ___ agar ___ | Given ___ When ___ Then ___ | Must |
| FR-02 | | | |
| … s.d. FR-08+ | | | |

### A.4 Kebutuhan Non-Fungsional

| ID | Kategori | Kebutuhan terukur |
|---|---|---|
| NFR-01 | Keamanan | |
| NFR-02 | Performa | API p95 ≤ 500 ms untuk 100 pengguna |
| NFR-03 | Ketersediaan | |
| NFR-04 | Kompatibilitas | |
| NFR-05 | Pemeliharaan | |
| NFR-06 | Pelindungan data pribadi (UU PDP) | |

---

## B. Use Case dan Matriks Akses

### B.1 Diagram Use Case
```mermaid
flowchart LR
  A1([Aktor 1]) --> UC1((Use case 1))
  A2([Aktor 2]) --> UC2((Use case 2))
```

### B.2 Matriks Akses

| Peran | Resource | Create | Read | Update | Delete | Aksi khusus | Aturan kepemilikan |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

---

## C. Mockup dan User Flow

| No | Layar | Peran | Tautan Figma/gambar |
|---|---|---|---|
| 1 | Login / registrasi | Semua | |
| 2 | Dashboard (per peran) | | |
| 3 | Daftar + cari/filter/pagination | | |
| 4 | Form tambah/ubah + galat validasi | | |
| 5 | Detail | | |

### User Flow End-to-End
```mermaid
flowchart TD
  S([Mulai]) --> L[Login] --> P[Langkah proses inti] --> E([Selesai])
```

---

## D. Rancangan Arsitektur

### D.1 Diagram Komponen
```mermaid
flowchart LR
  B[Browser] --> N[Next.js web/] --> X[Express API api/] --> D[(PostgreSQL)]
  X --> F[(Penyimpanan berkas)]
```

### D.2 Alur Request–Response (fitur: ____)
```mermaid
sequenceDiagram
  Browser->>Next.js: aksi pengguna
  Next.js->>API: HTTP /api/v1/...
  API->>DB: query via Prisma
  DB-->>API: hasil
  API-->>Next.js: JSON data + meta
  Next.js-->>Browser: render
```

### D.3 Strategi Rendering

| Halaman | CSR/SSR/SSG | Alasan |
|---|---|---|
| | | |

### D.4 Struktur Monorepo
```
repo/
├─ api/
│  ├─ src/{routes,controllers,services,middlewares,schemas,utils}
│  └─ prisma/schema.prisma
└─ web/
   └─ src/{app,components,lib}
```

### D.5 Lapisan dan Error Handling Terpusat
- Route → Controller → Service → Prisma
- Error middleware: format galat, pemetaan status code

---

## E. Rancangan Basis Data

### E.1 ERD
```mermaid
erDiagram
  USERS ||--o{ ORDERS : membuat
```

### E.2 Kamus Data (per tabel)

**Tabel `nama_tabel`**

| Kolom | Tipe | Constraint | Keterangan |
|---|---|---|---|
| id | UUID | PK, DEFAULT gen_random_uuid() | |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | |

### E.3 Index

| Index | Tabel(kolom) | Alasan |
|---|---|---|
| | | |

### E.4 Operasi Wajib Transaksi
-

### E.5 Potongan schema.prisma
```prisma
model User {
  id String @id @default(uuid()) @db.Uuid
}
```

---

## F. Rancangan REST API

### F.1 Tabel Endpoint (≥ 15, prefix `/api/v1`)

| No | Method | Path | Deskripsi | Peran | Param/Body | Sukses | Galat |
|---|---|---|---|---|---|---|---|
| 1 | POST | /auth/register | | Publik | | 201 | 400, 409 |
| 2 | POST | /auth/login | | Publik | | 200 | 400, 401 |
| … | | | | | | | |

### F.2 Konvensi Daftar Data
- **Pagination:** (offset/cursor) — alasan:
- **Filter:**
- **Sorting (whitelist):**
- **Format respons:**
```json
{ "data": [], "meta": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 } }
```

### F.3 Skema Zod
```ts
// body
// query string
```

### F.4 OpenAPI 3.1 (2 endpoint)
```yaml
openapi: 3.1.0
info: { title: ____, version: 1.0.0 }
paths: {}
```

### F.5 Unggah Berkas (jika ada)
- Batas ukuran / whitelist tipe / penamaan / akses unduhan:

---

## G. Rancangan Keamanan

### G.1 Sequence Diagram
(registrasi, login, refresh token)

### G.2 Kata Sandi
- bcrypt, cost factor:

### G.3 Desain JWT
- Payload / masa berlaku access / masa berlaku refresh / rotasi:

### G.4 Cookie
- httpOnly, SameSite, Secure:

### G.5 Otorisasi Berlapis
- Peran (RBAC) + kepemilikan:

### G.6 Helmet, CORS, Rate Limiting
-

### G.7 Pemetaan OWASP Top 10:2021

| No | Risiko | Kategori OWASP | Mitigasi |
|---|---|---|---|
| 1 | | A01 Broken Access Control | |
| 2 | | | |
| … s.d. 5+ | | | |

---

## H. Ketertelusuran dan Rencana Uji

### H.1 Matriks Ketertelusuran

| FR | Layar mockup | Endpoint | Tabel DB |
|---|---|---|---|
| FR-01 | | | |

### H.2 Kasus Uji API (≥ 8)

| ID | Skenario | Jenis | Langkah/Input | Hasil diharapkan |
|---|---|---|---|---|
| TC-01 | | Sukses | | 200/201 |
| TC-02 | | Validasi gagal | | 400 |
| TC-03 | | Tanpa token | | 401 |
| TC-04 | | Peran salah | | 403 |
| TC-05 | | Data milik orang lain | | 403/404 |
| TC-06 | | Data duplikat | | 409 |
| TC-07 | | | | |
| TC-08 | | | | |
