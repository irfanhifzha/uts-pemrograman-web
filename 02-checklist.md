# Checklist Minimum per Bagian

## Sampul dan Format
- [ ] Sampul: nama, NIM, nomor studi kasus, tautan Figma/Penpot/repo (akses dosen terbuka) — kerangka sampul sudah ada di `UTS.md`; tinggal mengisi nama, NIM, dan tautan.
- [x] Daftar isi (`UTS.md`, mencakup A–H beserta subbagian)
- [x] Bagian A–H sesuai urutan soal (`UTS.md`: A → B → C → D → E → F → G → H)
- [x] Asumsi tertulis
- [ ] File bernama `UTS_PW_NIM_Nama.pdf`

## A. SRS (ISO/IEC/IEEE 29148 ringkas)
- [x] Pendahuluan: tujuan, ruang lingkup, definisi
- [x] Deskripsi produk: konteks sistem, aktor + karakteristik, asumsi, batasan
- [x] **≥ 8 FR** (FR-01, …): format user story + kriteria penerimaan teruji + prioritas MoSCoW
- [x] **≥ 4 NFR terukur**, mencakup: keamanan, performa (mis. p95 ≤ 500 ms untuk 100 pengguna), ketersediaan, kompatibilitas, pemeliharaan, pelindungan data pribadi (UU PDP)

## B. Use Case dan Matriks Akses
- [x] Diagram use case semua aktor
- [x] Matriks peran × resource × aksi (C/R/U/D + aksi khusus)
- [x] Aturan kepemilikan data

## C. Mockup dan User Flow
- [x] **≥ 5 layar**: login/registrasi, dashboard tiap peran, daftar (cari–filter–pagination), form tambah/ubah + pesan galat validasi, detail
- [x] 1 user flow end-to-end proses inti

## D. Arsitektur
- [x] Diagram komponen: browser, Next.js, Express API, PostgreSQL, penyimpanan berkas
- [x] Alur request–response satu fitur
- [x] Strategi rendering tiap halaman (CSR/SSR/SSG + alasan)
- [x] Struktur monorepo `api/` dan `web/`
- [x] Lapisan route–controller–service + error handling terpusat

## E. Basis Data
- [x] ERD **≥ 6 entitas**, ≥ 1 one-to-many, ≥ 1 many-to-many (tabel penghubung eksplisit)
- [x] Kamus data: kolom, tipe PostgreSQL, constraint (PK/FK/UNIQUE/NOT NULL/DEFAULT/CHECK), keterangan
- [x] Daftar index + alasan
- [x] Operasi wajib transaksi
- [x] Potongan `schema.prisma` ≥ 2 model berelasi

## F. REST API
- [x] **≥ 15 endpoint** `/api/v1`: method, path, deskripsi, peran, parameter/body, respons sukses + status, galat (400/401/403/404/409)
- [x] Konvensi daftar: pagination (offset/cursor + alasan), filter, sorting whitelist, format `data` + `meta`
- [x] Zod: 1 body + 1 query string
- [x] OpenAPI 3.1 YAML: 2 endpoint
- [ ] Jika ada upload: batas ukuran, whitelist tipe, penamaan, cara akses unduhan

## G. Keamanan
- [x] Sequence diagram: registrasi, login, refresh token
- [x] Password: bcrypt + cost factor
- [x] JWT: payload, masa berlaku access/refresh, rotasi
- [x] Cookie httpOnly: SameSite, Secure
- [x] Otorisasi berlapis (peran + kepemilikan)
- [x] Helmet, CORS whitelist, rate limiting
- [x] **≥ 5 risiko** dipetakan ke OWASP Top 10:2021 + mitigasi

## H. Ketertelusuran dan Uji
- [x] Tabel FR → layar mockup → endpoint → tabel DB (`04-lengkapan-dokumen.md` H.1, 45 FR)
- [x] **≥ 8 kasus uji API**, mencakup: sukses, validasi gagal, tanpa token, peran salah, data milik orang lain, data duplikat; semua dengan hasil diharapkan (`04-lengkapan-dokumen.md` H.2 dan `UTS.md` H.2, 19 kasus; 45 test lulus)

## Cek Konsistensi Akhir
- [x] Setiap FR muncul di tabel ketertelusuran
- [x] Setiap endpoint ada di matriks akses (`PLAN.md` 3.1 mencakup auth, `/me`, users, waste-types/prices, deposits, pickups, households, sorting-records, activities, reports, public/stats, health; 43 operasi = 43 deklarasi rute, laporan dikoreksi menjadi Admin sesuai kode dan `SRS.md`)
- [x] Setiap tabel di ERD = kamus data = Prisma
- [x] Istilah dan nama resource konsisten di seluruh dokumen (istilah Indonesia untuk domain: setoran, penjemputan, pemilahan, rumah tangga, jenis sampah, harga acuan, kegiatan, laporan; istilah Inggris hanya untuk nama model/field Prisma dan path API)
