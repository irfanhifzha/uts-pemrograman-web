# UTS Pemrograman Web — Ringkasan Tugas

**Tugas:** Menyusun *Dokumen Spesifikasi Kebutuhan dan Rancangan Aplikasi Web* full-stack (tanpa menulis kode) yang cukup rinci agar developer lain bisa langsung membangun back-end, basis data, dan front-end.

**Cakupan materi:** Pertemuan 1–6
1. Arsitektur full-stack dan HTTP/REST
2. Node.js dan Express berlapis
3. PostgreSQL dan Prisma
4. Endpoint CRUD dan validasi
5. Pagination dan OpenAPI
6. Autentikasi dan pengamanan API

**Stack acuan:** Next.js (web/) + Express (api/) + PostgreSQL + Prisma + Zod, monorepo.

## Ketentuan Pengerjaan

| Hal | Ketentuan |
|---|---|
| Mode | Individu |
| Studi kasus | Ditentukan digit terakhir NIM (lihat `01-studi-kasus.md`) |
| Asumsi | Boleh menambah asumsi yang masuk akal, **wajib ditulis** di dokumen |
| Waktu | 7 × 24 jam sejak soal dibagikan |
| Deadline | `____` pukul 23.59 WIB via Google Classroom (isi tanggal) |
| Denda telat | −10 poin per hari |
| Luaran | **1 file PDF**: `UTS_PW_NIM_Nama.pdf` |
| Isi PDF | Sampul (identitas + nomor studi kasus + tautan Figma/Penpot/repo), daftar isi, bagian A–H berurutan |
| Tautan | Figma/Penpot/repo harus bisa dilihat dosen |
| Acuan | Contoh LMS Kuliah boleh jadi pola, tapi entitas, endpoint, dan aturan bisnis harus sesuai studi kasus |
| Diagram | draw.io, Figma, Penpot, Mermaid, atau tulisan tangan yang dipindai jelas |

## Daftar File

- `00-README.md` — ringkasan ini
- `01-studi-kasus.md` — 10 studi kasus + saran entitas
- `02-checklist.md` — checklist minimum per bagian (A–H)
- `03-template-dokumen.md` — kerangka dokumen siap diisi

## Alur Kerja yang Disarankan

1. Tentukan studi kasus dari digit terakhir NIM.
2. Tulis asumsi, aktor, dan entitas dulu (A, E).
3. Turunkan matriks akses (B) → endpoint (F) → keamanan (G).
4. Buat mockup (C) dan arsitektur (D).
5. Tutup dengan ketertelusuran dan uji (H) sebagai pengecekan konsistensi.
6. Gabungkan ke PDF, cek checklist, kumpulkan sebelum deadline.
