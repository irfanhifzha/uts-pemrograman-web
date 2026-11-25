# Checklist Minimum per Bagian

## Sampul dan Format
- [ ] Sampul: nama, NIM, nomor studi kasus, tautan Figma/Penpot/repo (akses dosen terbuka)
- [ ] Daftar isi
- [ ] Bagian A–H sesuai urutan soal
- [ ] Asumsi tertulis
- [ ] File bernama `UTS_PW_NIM_Nama.pdf`

## A. SRS (ISO/IEC/IEEE 29148 ringkas)
- [ ] Pendahuluan: tujuan, ruang lingkup, definisi
- [ ] Deskripsi produk: konteks sistem, aktor + karakteristik, asumsi, batasan
- [ ] **≥ 8 FR** (FR-01, …): format user story + kriteria penerimaan teruji + prioritas MoSCoW
- [ ] **≥ 4 NFR terukur**, mencakup: keamanan, performa (mis. p95 ≤ 500 ms untuk 100 pengguna), ketersediaan, kompatibilitas, pemeliharaan, pelindungan data pribadi (UU PDP)

## B. Use Case dan Matriks Akses
- [ ] Diagram use case semua aktor
- [ ] Matriks peran × resource × aksi (C/R/U/D + aksi khusus)
- [ ] Aturan kepemilikan data

## C. Mockup dan User Flow
- [ ] **≥ 5 layar**: login/registrasi, dashboard tiap peran, daftar (cari–filter–pagination), form tambah/ubah + pesan galat validasi, detail
- [ ] 1 user flow end-to-end proses inti

## D. Arsitektur
- [ ] Diagram komponen: browser, Next.js, Express API, PostgreSQL, penyimpanan berkas
- [ ] Alur request–response satu fitur
- [ ] Strategi rendering tiap halaman (CSR/SSR/SSG + alasan)
- [ ] Struktur monorepo `api/` dan `web/`
- [ ] Lapisan route–controller–service + error handling terpusat

## E. Basis Data
- [ ] ERD **≥ 6 entitas**, ≥ 1 one-to-many, ≥ 1 many-to-many (tabel penghubung eksplisit)
- [ ] Kamus data: kolom, tipe PostgreSQL, constraint (PK/FK/UNIQUE/NOT NULL/DEFAULT/CHECK), keterangan
- [ ] Daftar index + alasan
- [ ] Operasi wajib transaksi
- [ ] Potongan `schema.prisma` ≥ 2 model berelasi

## F. REST API
- [ ] **≥ 15 endpoint** `/api/v1`: method, path, deskripsi, peran, parameter/body, respons sukses + status, galat (400/401/403/404/409)
- [ ] Konvensi daftar: pagination (offset/cursor + alasan), filter, sorting whitelist, format `data` + `meta`
- [ ] Zod: 1 body + 1 query string
- [ ] OpenAPI 3.1 YAML: 2 endpoint
- [ ] Jika ada upload: batas ukuran, whitelist tipe, penamaan, cara akses unduhan

## G. Keamanan
- [ ] Sequence diagram: registrasi, login, refresh token
- [ ] Password: bcrypt + cost factor
- [ ] JWT: payload, masa berlaku access/refresh, rotasi
- [ ] Cookie httpOnly: SameSite, Secure
- [ ] Otorisasi berlapis (peran + kepemilikan)
- [ ] Helmet, CORS whitelist, rate limiting
- [ ] **≥ 5 risiko** dipetakan ke OWASP Top 10:2021 + mitigasi

## H. Ketertelusuran dan Uji
- [ ] Tabel FR → layar mockup → endpoint → tabel DB
- [ ] **≥ 8 kasus uji API**, mencakup: sukses, validasi gagal, tanpa token, peran salah, data milik orang lain, data duplikat; semua dengan hasil diharapkan

## Cek Konsistensi Akhir
- [ ] Setiap FR muncul di tabel ketertelusuran
- [ ] Setiap endpoint ada di matriks akses
- [ ] Setiap tabel di ERD = kamus data = Prisma
- [ ] Istilah dan nama resource konsisten di seluruh dokumen
