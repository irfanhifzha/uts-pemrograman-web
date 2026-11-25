# GUIDE — Panduan Alur Kerja & Interaksi Pengguna
## Rekam Pilah — Bank Sampah Digital & Manajemen Sampah RW

**Untuk:** admin/pengurus, petugas loket, dan nasabah
**Sifat:** panduan operasional, bukan teknis
**Rujukan:** `PLAN.md` (aturan & arsitektur), `TODO.md` (rencana kerja)

---

## 1. Tentang Aplikasi

Rekam Pilah mencatat sampah yang disetor warga dalam **kilogram**, menyimpan saldo berat, dan sekaligus mencatat data rumah tangga serta volume pemilahan per bulan.

**Empat hal yang perlu dipahami sebelum mulai**

1. **Setoran ditimbang dan dicatat petugas.** Warga tidak menginput sendiri.
2. **Saldo dihitung dalam kilogram**, bukan rupiah. Nilai rupiah yang muncul adalah **estimasi**, bukan uang yang bisa ditarik.
3. **Penjemputan menggantikan penarikan uang.** Warga mengajukan sampahnya dijemput, petugas menimbang di rumah, lalu beratnya masuk saldo.
4. **Setiap perubahan saldo tercatat permanen** di buku besar (ledger) dan bisa dilihat warga.

---

## 2. Peran dan Hak Akses

| Peran | Siapa | Bisa melakukan |
|---|---|---|
| **Nasabah** | Warga anggota | Lihat saldo & riwayat, ajukan/batalkan penjemputan, ubah profil |
| **Petugas** | Petugas loket/penimbangan | Catat setoran, selesaikan penjemputan, data rumah & pemilahan, catat kegiatan, void setoran sendiri ≤24 jam |
| **Admin** | Pengurus bank sampah/RW | Semua akses petugas + kelola pengguna, jenis sampah & harga acuan, void kapan pun, laporan |

Akun petugas dan admin dibuat oleh admin melalui menu **Pengguna**.

---

## 3. Peta Alur Kerja

```mermaid
flowchart TD
  subgraph N[Nasabah]
    N1([Daftar]) --> N2[Login]
    N2 --> N3[Lihat saldo kg]
    N2 --> N4[Ajukan penjemputan]
    N4 --> N5[Pantau status]
  end
  subgraph P[Petugas]
    P1[Login] --> P2[Cari nasabah]
    P2 --> P3[Input jenis & berat]
    P3 --> P4[Simpan setoran]
    P4 --> P5[Saldo kg bertambah]
    P1 --> P6[Timbang penjemputan]
    P1 --> P7[Data rumah & pemilahan]
  end
  subgraph A[Admin]
    A1[Login] --> A2[Kelola pengguna]
    A1 --> A3[Jenis & harga acuan]
    A1 --> A4[Laporan & publikasi]
  end
  P5 -. terlihat .-> N3
  P6 -. menghasilkan setoran .-> P5
```

**Alur inti:**

```mermaid
sequenceDiagram
  participant N as Nasabah
  participant P as Petugas
  participant S as Sistem
  N->>P: Menyetor sampah di loket
  P->>S: Cari nasabah, input jenis + berat kg
  S->>S: Hitung berat total & estimasi rupiah
  P->>S: Simpan setoran
  S->>S: Tambah saldo gram + catat ledger
  S-->>N: Saldo & riwayat langsung terlihat
  N->>S: Ajukan penjemputan
  P->>S: Setujui, datang, timbang, selesaikan
  S->>S: Buat setoran otomatis + tambah saldo
```

---

## 4. Alur Nasabah

### 4.1 Registrasi

1. Buka **Daftar**.
2. Isi nama, email, telepon (opsional), alamat, RT/RW, kata sandi (minimal 8 karakter, ada huruf dan angka).
3. Klik **Daftar**.

**Hasil:** akun aktif, nomor anggota otomatis (`BS-2026-0003`), saldo awal **0 kg**, langsung masuk dashboard.

| Pesan | Arti | Tindakan |
|---|---|---|
| "Email sudah terdaftar" | email dipakai | login atau pakai email lain |
| "Kata sandi terlalu lemah" | aturan belum terpenuhi | tambahkan huruf & angka |
| "Terlalu banyak percobaan" | rate limit | tunggu lalu coba lagi |

### 4.2 Login & Logout

1. Masukkan email dan kata sandi → **Masuk**.
2. Setelah 5 percobaan gagal, login dikunci ±15 menit.
3. **Logout** ada di pojok kanan atas dan mencabut sesi perangkat ini.

### 4.3 Dashboard

Menampilkan:

- **Saldo berat** dalam kg (angka besar).
- **Estimasi nilai** dari harga acuan saat ini — dengan keterangan "estimasi, bukan saldo uang".
- Total setoran bulan ini (kg dan jumlah transaksi).
- Penjemputan yang sedang berjalan.

### 4.4 Saldo & Riwayat Mutasi

1. Buka menu **Saldo**.
2. Lihat saldo kg dan tabel mutasi: tanggal, keterangan, arah (masuk/keluar), berat, dan saldo setelah mutasi.

| Keterangan | Arah | Kapan muncul |
|---|---|---|
| Setoran sampah | Masuk | petugas menyimpan setoran |
| Penjemputan selesai | Masuk | petugas menimbang di rumah |
| Void setoran | Keluar | setoran dibatalkan pengurus |

### 4.5 Riwayat Setoran

1. Buka **Setoran**.
2. Klik satu baris untuk rincian: kode (`DEP-20261125-0007`), petugas, daftar jenis, berat per jenis, harga acuan saat itu, dan total.

> Warga hanya melihat setoran miliknya. Membuka milik orang lain menampilkan **"Data tidak ditemukan"**.

### 4.6 Mengajukan Penjemputan

**Prasyarat:** alamat terisi, tidak ada lebih dari 3 penjemputan aktif.

1. Buka **Penjemputan** → **Ajukan Penjemputan**.
2. Pilih **tanggal** (tidak boleh tanggal lampau) dan **waktu** (Pagi/Siang/Sore).
3. Periksa **alamat** (otomatis dari profil, bisa diubah untuk pengajuan ini).
4. Isi catatan bila perlu (mis. "sampah di teras, pagar hijau").
5. Estimasi berat bersifat opsional.
6. Klik **Ajukan** → status **PENDING**.

**Hasil:** petugas melihat pengajuan di antrean. Saldo **tidak berubah** sampai petugas menimbang.

| Pesan | Arti |
|---|---|
| "Tanggal tidak boleh sebelum hari ini" | tanggal lampau |
| "Maksimal 3 penjemputan aktif" | selesaikan/batalkan yang lain dulu |
| "Alamat wajib diisi" | profil belum lengkap |

### 4.7 Memantau & Membatalkan Penjemputan

Status yang mungkin: `PENDING` → `APPROVED` → `COMPLETED`, atau `REJECTED`/`CANCELED`.

- **PENDING**: menunggu review.
- **APPROVED**: sudah dijadwalkan; lihat tanggal & petugas.
- **COMPLETED**: sudah ditimbang; saldo bertambah dan setoran baru muncul.
- **REJECTED**: ada alasan penolakan.
- **CANCELED**: dibatalkan.

Membatalkan hanya bisa saat `PENDING` atau `APPROVED`.

### 4.8 Profil

Ubah nama, telepon, alamat, RT/RW. Email dan nomor anggota hanya dapat diubah admin. Ganti kata sandi perlu kata sandi lama.

---

## 5. Alur Petugas

### 5.1 Mencatat Setoran di Loket

1. **Setoran** → **Catat Setoran**.
2. Cari nasabah dengan nama atau nomor anggota (`BS-2026-0003`).
3. Untuk tiap jenis sampah:
   - Pilih jenis (hanya jenis aktif).
   - Isi berat kg (contoh `2,5`), gunakan tombol ±0,1 bila perlu.
   - Sistem menampilkan harga acuan dan estimasi subtotal.
4. Tambah baris bila ada jenis lain (maks 20, tidak boleh duplikat).
5. Periksa **total kg** dan **estimasi total**.
6. **Simpan**, lalu konfirmasi pada kalimat yang muncul.

**Hasil:** kode `DEP-YYYYMMDD-XXXX` dibuat, saldo nasabah bertambah sesuai **berat**, dan ledger mencatat satu mutasi.

**Contoh:**

| Jenis | Berat | Harga acuan | Estimasi |
|---|---|---|---|
| Botol PET | 2,5 kg | Rp4.500/kg | Rp11.250 |
| Kardus | 1,2 kg | Rp2.500/kg | Rp3.000 |
| **Total** | **3,70 kg** | | **Rp14.250** |

Yang masuk saldo: **3,70 kg**. Rupiah hanya informasi.

**Kesalahan umum:**

| Situasi | Yang terjadi | Solusi |
|---|---|---|
| Berat 0 / kosong | ditolak "Berat minimal 0,1 kg" | timbang ulang |
| Jenis sama dua kali | ditolak "Jenis sampah tidak boleh duplikat" | gabungkan beratnya |
| Jenis nonaktif | tidak muncul | pakai jenis aktif |
| Nasabah nonaktif | ditolak | aktifkan lewat admin |
| Koneksi putus | data tidak tersimpan | ulangi, cek riwayat dulu |

### 5.2 Membatalkan (Void) Setoran

1. Buka detail setoran → **Void**.
2. Isi alasan (5–300 karakter) → konfirmasi.

**Aturan:** petugas hanya setoran miliknya dan ≤24 jam; admin kapan saja; gagal bila saldo menjadi negatif; setoran `VOID` tidak bisa di-void lagi.

**Efek:** saldo berkurang sebesar berat setoran, muncul mutasi "Void setoran".

### 5.3 Menangani Penjemputan

1. Buka **Penjemputan**, tab **Menunggu**.
2. Periksa alamat, tanggal, dan catatan warga.
3. **Setujui** → tentukan petugas & jadwal → status `APPROVED`. Atau **Tolak** dengan alasan.
4. Saat tiba di rumah: timbang, lalu buka detail → **Selesaikan**.
5. Masukkan jenis dan berat hasil timbangan → simpan.

**Hasil:** penjemputan `COMPLETED`, satu setoran otomatis dibuat, saldo warga bertambah.

> Selesaikan hanya sekali. Sistem menolak penyelesaian kedua agar saldo tidak dobel.

### 5.4 Mendata Rumah

1. **Rumah** → **Tambah Rumah**.
2. Isi nama kepala keluarga, jumlah anggota, alamat, RT, RW, kelurahan.
3. Simpan. Nama + RT + RW tidak boleh sama persis dengan data yang sudah ada.

Gunakan menu ini untuk rumah yang belum menjadi nasabah — data tetap berguna untuk pemetaan wilayah.

### 5.5 Mencatat Pemilahan Bulanan

1. **Pemilahan** → pilih **periode** (bulan) dan **RT**.
2. Daftar rumah muncul; yang belum diisi ditandai.
3. Untuk tiap rumah: pilih **Ya/Tidak memilah**, isi **organik**, **anorganik**, **residu** (kg).
4. **Simpan & Lanjut**.

**Efek:** rekap RT langsung berubah. Menyimpan periode yang sama akan memperbarui data, bukan menduplikasi.

**Catatan:** rumah tanpa catatan tidak dihitung sebagai 0 — ia dianggap "belum didata", agar persentase tidak menyesatkan.

### 5.6 Mencatat Kegiatan

1. **Kegiatan** → **Tambah**.
2. Isi tanggal, kategori (Sosialisasi/Pendampingan/Pendataan/Koordinasi/Pelatihan/Lainnya), judul, deskripsi, volume & satuan, tautan bukti (opsional).
3. Simpan.

Kegiatan hanya dapat diubah oleh pembuatnya; admin dapat mengubah semua.

### 5.7 Menutup Loket

- [ ] Filter setoran hari ini, cocokkan dengan catatan timbangan.
- [ ] Cek penjemputan yang belum diselesaikan.
- [ ] Laporkan selisih ke admin; koreksi lewat void, bukan menghapus data.

---

## 6. Alur Admin

### 6.1 Pengguna

- Filter peran/status; tambah petugas/admin; aktif/nonaktifkan akun.
- Akun nonaktif tidak bisa login, tetapi riwayatnya tetap ada.
- Admin tidak dapat menonaktifkan dirinya sendiri.

### 6.2 Jenis Sampah & Harga Acuan

1. **Jenis Sampah** → **Tambah**: kode (PET), nama (Botol PET), kategori (Plastik/Kertas/Logam/Kaca/Organik/Lainnya).
2. Untuk mengubah nilai estimasi: buka jenis → **Tambah Harga** → isi harga per kg dan tanggal berlaku.
3. Harga lama tidak diedit; sistem menyimpan riwayat.

**Efek:** harga hanya memengaruhi estimasi setoran **baru**. Setoran lama tetap memakai harga saat transaksi.

### 6.3 Memantau Penjemputan

Lihat semua pengajuan, pastikan tidak ada yang menggantung. Admin juga bisa menyetujui dan menyelesaikan.

### 6.4 Laporan

1. **Laporan** → pilih periode.
2. Lihat: total setoran, total berat (kg), estimasi nilai, jumlah nasabah aktif, saldo agregat, rumah terdata, kg residu, dan rekap per RT.
3. Grafik berat per jenis sampah membantu melihat jenis paling produktif.

### 6.5 Halaman Publik

Menu **Publik** menampilkan pratinjau halaman yang bisa diakses warga tanpa login: kg terkelola, residu, persentase rumah memilah, dan kabar kegiatan.

**Aturan:** halaman publik **tidak boleh** memuat nama kepala keluarga, alamat, atau email.

---

## 7. Alur End-to-End (contoh)

**Skenario:** Bu Siti menyetor di loket, lalu meminta penjemputan.

| Langkah | Pelaku | Tindakan | Status | Saldo Bu Siti |
|---|---|---|---|---|
| 1 | Bu Siti | Daftar, dapat `BS-2026-0003` | aktif | 0 kg |
| 2 | Pak Budi | Catat setoran PET 2,5 kg + kardus 1,2 kg | `DEP-…-0007` CONFIRMED | 3,70 kg |
| 3 | Bu Siti | Buka dashboard | — | 3,70 kg (estimasi Rp14.250) |
| 4 | Bu Siti | Ajukan penjemputan tanggal besok, pagi | `PU-…-0001` PENDING | 3,70 kg (tidak berubah) |
| 5 | Admin | Setujui, jadwalkan Pak Budi | APPROVED | 3,70 kg |
| 6 | Pak Budi | Datang, timbang 5,25 kg (PET 4,2 + kertas 1,05) | COMPLETED + setoran baru | 8,95 kg |
| 7 | Bu Siti | Cek riwayat | — | melihat 2 setoran dan 2 mutasi masuk |

---

## 8. Arti Status

### 8.1 Setoran

| Status | Arti | Bisa diubah |
|---|---|---|
| `CONFIRMED` | sah, saldo sudah masuk | ya, lewat void |
| `VOID` | dibatalkan, saldo ditarik kembali | tidak |

### 8.2 Penjemputan

| Status | Arti | Saldo | Aksi berikut |
|---|---|---|---|
| `PENDING` | menunggu review | belum berubah | setujui / tolak / batalkan |
| `APPROVED` | dijadwalkan | belum berubah | selesaikan (timbang) / batalkan |
| `COMPLETED` | sudah ditimbang | bertambah | selesai |
| `REJECTED` | ditolak | tidak berubah | selesai |
| `CANCELED` | dibatalkan warga | tidak berubah | selesai |

### 8.3 Akun

`ACTIVE` dapat login; `INACTIVE` tidak, riwayat tetap tersimpan.

---

## 9. Aturan yang Perlu Diketahui

1. Saldo dalam **kilogram**, bukan rupiah.
2. Rupiah yang tampil adalah **estimasi** memakai harga acuan terakhir.
3. Berat per item 0,1–500 kg; satu setoran maksimal 20 jenis.
4. Harga dikunci saat setoran dibuat — perubahan harga tidak retroaktif.
5. Setoran hanya dicatat petugas/admin.
6. Void petugas: hanya setoran sendiri, maksimal 24 jam.
7. Void ditolak bila saldo menjadi negatif.
8. Maksimal 3 penjemputan aktif per nasabah.
9. Satu penjemputan hanya bisa diselesaikan sekali.
10. Data rumah hanya untuk petugas/admin; halaman publik hanya agregat.

---

## 10. Penanganan Masalah

| Gejala | Penyebab | Tindakan |
|---|---|---|
| Tidak bisa login | akun nonaktif / sandi salah / rate limit | hubungi admin; tunggu 15 menit |
| Saldo tidak bertambah | setoran VOID / penjemputan belum selesai | cek riwayat & status |
| Tidak bisa ajukan penjemputan | sudah 3 aktif / tanggal lampau / alamat kosong | selesaikan yang aktif, lengkapi profil |
| Tombol Selesaikan tidak muncul | status bukan APPROVED / bukan petugas | periksa status |
| Rekap RT kosong | belum ada catatan periode itu | input pemilahan |
| Persentase terlihat aneh | sedikit rumah terdata | lihat jumlah rumah, bukan hanya persen |
| Estimasi berbeda dari perkiraan | harga acuan berubah | cek tanggal berlaku harga |
| Data rumah duplikat | nama+RT+RW sama | ubah salah satu atau gunakan data yang ada |

**Prinsip:** jangan memperbaiki data langsung di database. Gunakan void, pembatalan, atau pembaruan resmi agar jejak audit tetap utuh.

---

## 11. SOP Harian

**Pembukaan (petugas)**
- [ ] Login, cek antrean penjemputan.
- [ ] Pastikan jenis sampah & harga acuan terbaru sudah benar.

**Melayani**
- [ ] Cari nasabah dengan nama/kode, bukan menebak.
- [ ] Bacakan berat dan estimasi sebelum menyimpan.
- [ ] Beri tahu saldo baru setelah tersimpan.

**Penutupan**
- [ ] Cocokkan setoran hari ini dengan catatan timbangan.
- [ ] Pastikan tidak ada penjemputan APPROVED yang terlewat.

**Bulanan (admin)**
- [ ] Periksa rumah yang belum didata.
- [ ] Tinjau void dan alasannya.
- [ ] Perbarui harga acuan bila perlu.
- [ ] Susun laporan periode dan periksa halaman publik.

---

## 12. FAQ

**Apakah saldo bisa ditukar uang?**
Tidak. Saldo adalah berat sampah yang sudah disetor. Nilai rupiah hanya estimasi.

**Kenapa ada angka rupiah kalau tidak bisa ditarik?**
Sebagai gambaran nilai ekonomi sampah, untuk laporan, dan sebagai persiapan bila kelak bank sampah punya kas.

**Apakah penjemputan langsung menambah saldo?**
Tidak. Saldo bertambah setelah petugas menimbang dan menyelesaikan penjemputan.

**Bisakah berat diubah setelah setoran disimpan?**
Tidak diubah, tetapi di-void lalu dicatat ulang.

**Apakah data rumah warga terlihat publik?**
Tidak. Halaman publik hanya menampilkan angka agregat.

**Apakah warga wajib memakai aplikasi?**
Tidak. Warga cukup melihat saldo; petugas yang mengoperasikan pencatatan.

**Berapa lama sesi login?**
Access token 15 menit (diperbarui otomatis), refresh token 7 hari.

---

## 13. Checklist Pelatihan

**Nasabah**
- [ ] Daftar dan login.
- [ ] Menemukan saldo kg dan riwayat.
- [ ] Mengajukan penjemputan dan membaca statusnya.
- [ ] Membatalkan pengajuan.

**Petugas**
- [ ] Mencatat setoran 2 jenis dengan total benar (3,70 kg).
- [ ] Menjelaskan beda saldo kg vs estimasi rupiah.
- [ ] Void setoran sendiri dan memahami batas 24 jam.
- [ ] Menyelesaikan penjemputan sampai saldo bertambah.

**Admin**
- [ ] Menambah petugas dan menonaktifkan nasabah.
- [ ] Menambah jenis sampah dan harga acuan baru.
- [ ] Membaca laporan periode dan rekap RT.
- [ ] Memastikan halaman publik tidak memuat nama warga.
