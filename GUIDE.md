# GUIDE — Panduan Alur Kerja & Interaksi Pengguna
## Bank Sampah Digital

**Untuk:** admin, petugas loket, dan nasabah
**Sifat dokumen:** panduan operasional (bukan panduan teknis)
**Rujukan sistem:** `PLAN.md` (aturan bisnis & arsitektur), `TODO.md` (rencana pembangunan)

---

## 1. Tentang Aplikasi

Bank Sampah Digital adalah aplikasi web untuk mencatat setoran sampah warga, menghitung nilainya dalam rupiah, menyimpan saldo warga, dan memproses penarikan saldo.

**Tiga hal yang perlu dipahami sebelum mulai**

1. **Setoran hanya dicatat oleh petugas atau admin.** Nasabah tidak menginput sendiri berat sampahnya; ini mencegah kesalahan dan manipulasi.
2. **Saldo berasal dari buku besar (ledger).** Setiap penambahan/pengurangan saldo punya satu catatan yang tidak bisa dihapus, sehingga riwayat selalu bisa diaudit.
3. **Harga dikunci saat transaksi.** Jika harga jenis sampah berubah besok, nilai setoran hari ini tidak ikut berubah.

---

## 2. Peran dan Hak Akses

| Peran | Siapa | Bisa melakukan |
|---|---|---|
| **Nasabah** | Warga anggota bank sampah | Daftar, login, lihat saldo & riwayat, ajukan/batalkan penarikan, ubah profil |
| **Petugas** | Petugas loket/penimbangan | Semua yang nasabah lihat untuk data operasional, catat setoran, void setoran sendiri ≤ 24 jam, proses penarikan |
| **Admin** | Pengurus bank sampah | Semua akses petugas + kelola pengguna, kelola jenis sampah & harga, void setoran kapan pun, lihat laporan |

**Akun petugas dan admin tidak dibuat lewat halaman registrasi.** Admin membuatkannya melalui menu **Pengguna**.

---

## 3. Peta Alur Kerja Utama

```mermaid
flowchart TD
  subgraph N[Nasabah]
    N1([Daftar akun]) --> N2[Login]
    N2 --> N3[Lihat dashboard & saldo]
    N3 --> N4[Lihat riwayat setoran]
    N3 --> N5[Ajukan penarikan]
    N5 --> N6[Pantau status penarikan]
  end

  subgraph P[Petugas]
    P1[Login] --> P2[Cari nasabah]
    P2 --> P3[Input jenis & berat sampah]
    P3 --> P4[Konfirmasi setoran]
    P4 --> P5[Saldo nasabah bertambah otomatis]
    P1 --> P6[Proses antrean penarikan]
  end

  subgraph A[Admin]
    A1[Login] --> A2[Kelola pengguna]
    A1 --> A3[Kelola jenis sampah & harga]
    A1 --> A4[Awasi setoran & penarikan]
    A1 --> A5[Lihat laporan periode]
  end

  P4 -. saldo masuk .-> N3
  P6 -. status berubah .-> N6
  A4 -. review .-> P6
```

**Alur inti dari awal sampai akhir:**

```mermaid
sequenceDiagram
  participant N as Nasabah
  participant P as Petugas
  participant S as Sistem
  participant A as Admin
  N->>P: Datang ke loket membawa sampah
  P->>S: Cari nasabah (nama/kode anggota)
  P->>S: Input jenis + berat (kg)
  S->>S: Ambil harga aktif, hitung subtotal & total
  P->>S: Konfirmasi setoran
  S->>S: Simpan setoran + tambah saldo + catat ledger
  S-->>N: Saldo & riwayat langsung terlihat
  N->>S: Ajukan penarikan (saldo langsung ditahan)
  A->>S: Setujui & tandai dibayar
  S-->>N: Status PAID, dana diterima
```

---

## 4. Alur Nasabah

### 4.1 Registrasi

**Prasyarat:** memiliki email aktif dan nomor telepon (opsional).

1. Buka halaman **Daftar**.
2. Isi nama lengkap, email, nomor telepon (opsional), alamat, RT/RW, dan kata sandi.
3. Kata sandi minimal 8 karakter dan harus mengandung huruf serta angka.
4. Klik **Daftar**.

**Hasil yang diharapkan:** akun aktif dibuat, nomor anggota otomatis diberikan (format `BS-2026-0001`), saldo awal **Rp0**, dan Anda langsung masuk ke dashboard.

**Jika gagal:**

| Pesan | Arti | Tindakan |
|---|---|---|
| "Email sudah terdaftar" | email dipakai akun lain | gunakan email lain atau login |
| "Kata sandi terlalu lemah" | tidak memenuhi aturan | tambahkan huruf dan angka, minimal 8 karakter |
| "Terlalu banyak percobaan" | rate limit | tunggu beberapa saat lalu coba lagi |

### 4.2 Login dan Logout

1. Buka halaman **Masuk**, masukkan email dan kata sandi.
2. Klik **Masuk** → diarahkan ke dashboard sesuai peran.

- Pesan **"Email atau kata sandi salah"** sengaja dibuat umum (tidak memberi tahu mana yang salah) demi keamanan.
- Setelah **5 percobaan gagal**, login dikunci sementara selama ±15 menit.
- **Logout** tersedia di pojok kanan atas. Logout mencabut sesi di perangkat tersebut.

### 4.3 Dashboard Nasabah

Dashboard menampilkan:

- **Saldo saat ini** (rupiah).
- **Total setoran bulan ini** (berat dan nilai).
- **Penarikan yang sedang diproses** (status PENDING/APPROVED).
- Pintasan ke riwayat setoran dan pengajuan penarikan.

### 4.4 Melihat Riwayat Setoran

1. Buka menu **Riwayat Setoran**.
2. Gunakan pencarian, filter tanggal, atau filter jenis sampah bila perlu.
3. Klik salah satu baris untuk melihat rincian.

**Rincian setoran berisi:** kode setoran (`DEP-20261125-0007`), tanggal & jam, petugas pencatat, daftar jenis sampah, berat per jenis, harga per kg yang dipakai saat itu, subtotal, dan total.

> Nasabah hanya dapat melihat setoran miliknya. Membuka data milik orang lain akan menampilkan **"Data tidak ditemukan"** — ini disengaja agar keberadaan data orang lain tidak bocor.

### 4.5 Melihat Saldo dan Mutasi (Ledger)

1. Buka menu **Saldo**.
2. Halaman menampilkan saldo terkini dan tabel mutasi: tanggal, keterangan, arah (masuk/keluar), nominal, dan saldo setelah mutasi.

**Jenis mutasi yang akan terlihat:**

| Keterangan | Arah | Kapan muncul |
|---|---|---|
| Setoran sampah | Masuk | setiap setoran dicatat petugas |
| Penarikan ditahan | Keluar | saat Anda mengajukan penarikan |
| Pengembalian penarikan | Masuk | saat pengajuan ditolak atau dibatalkan |
| Koreksi/void setoran | Keluar | saat admin membatalkan setoran yang salah |

### 4.6 Mengajukan Penarikan Saldo

**Prasyarat:** saldo mencukupi, akun aktif.

1. Buka menu **Penarikan** → **Ajukan Penarikan**.
2. Isi **nominal** (minimal Rp10.000 dan kelipatan Rp1.000).
3. Pilih metode: **Tunai** atau **Transfer**.
   - Jika Transfer, isi nama bank dan nomor rekening.
4. Tambahkan catatan bila perlu, lalu klik **Ajukan**.
5. Periksa ringkasan konfirmasi, lalu **Konfirmasi**.

**Hasil yang diharapkan:**

- Status pengajuan **PENDING**.
- Saldo **langsung berkurang** sebesar nominal (dana ditahan). Ini mencegah pengajuan ganda melebihi saldo.
- Nomor pengajuan dibuat otomatis (`WD-20261125-0003`).

**Contoh:** saldo Rp150.000, ajukan Rp50.000 → saldo tampil Rp100.000, satu baris mutasi "Penarikan ditahan –Rp50.000".

**Jika gagal:**

| Pesan | Arti | Tindakan |
|---|---|---|
| "Nominal minimal Rp10.000" | di bawah batas | ubah nominal |
| "Nominal harus kelipatan Rp1.000" | ada angka desimal/ratusan | bulatkan ke ribuan |
| "Saldo tidak mencukupi" | nominal > saldo tersedia | kurangi nominal |
| "Rekening wajib diisi untuk transfer" | metode transfer tanpa rekening | lengkapi data rekening |

### 4.7 Membatalkan Pengajuan

1. Buka **Penarikan**, cari pengajuan berstatus **PENDING**.
2. Klik **Batalkan** dan konfirmasi.

**Hasil:** status **CANCELED**, saldo dikembalikan penuh, dan muncul mutasi "Pengembalian penarikan".

> Pengajuan yang sudah **APPROVED** atau **PAID** tidak dapat dibatalkan sendiri; hubungi petugas/admin.

### 4.8 Mengubah Profil

Menu **Profil** → ubah nama, telepon, alamat, RT/RW. Email dan nomor anggota tidak dapat diubah sendiri (harus lewat admin). Perubahan kata sandi memerlukan kata sandi lama.

---

## 5. Alur Petugas

### 5.1 Persiapan Buka Loket

1. Login dengan akun petugas.
2. Pastikan dashboard menampilkan **antrean penarikan PENDING**.
3. Siapkan timbangan; aplikasi menganggap berat dalam **kilogram** dan menyimpannya sebagai gram.

### 5.2 Mencatat Setoran (alur utama)

1. Buka menu **Setoran** → **Catat Setoran**.
2. **Cari nasabah** dengan mengetik nama atau nomor anggota (mis. `BS-2026-0003`).
3. Pilih nasabah dari daftar. Sistem menolak jika akun nasabah **nonaktif**.
4. Untuk setiap jenis sampah:
   - Pilih **jenis sampah** (hanya jenis aktif yang muncul).
   - Isi **berat** dalam kg (contoh: `2,5`).
   - Sistem menampilkan **harga aktif per kg** dan **subtotal** secara langsung.
5. Tambahkan baris bila ada jenis lain (maksimal 20 baris, tidak boleh jenis yang sama dua kali).
6. Periksa **total berat** dan **total rupiah**.
7. Klik **Simpan Setoran**, lalu **Konfirmasi**.

**Hasil yang diharapkan:**

- Setoran tersimpan dengan kode `DEP-YYYYMMDD-XXXX`.
- Saldo nasabah bertambah sebesar total, dan tercatat di ledger.
- Notifikasi menampilkan saldo terbaru nasabah.

**Contoh perhitungan:**

| Jenis | Berat | Harga aktif | Subtotal |
|---|---|---|---|
| Botol PET | 2,5 kg | Rp4.500/kg | Rp11.250 |
| Kardus | 1,2 kg | Rp2.500/kg | Rp3.000 |
| **Total** | **3,7 kg** | | **Rp14.250** |

**Kesalahan yang harus dihindari:**

| Situasi | Yang terjadi | Solusi |
|---|---|---|
| Berat 0 atau kosong | ditolak "Berat minimal 100 gram" | timbang ulang |
| Jenis sama dipilih dua kali | ditolak "Jenis sampah tidak boleh duplikat" | gabungkan beratnya di satu baris |
| Jenis sampah nonaktif | tidak muncul di pilihan | gunakan jenis aktif; hubungi admin |
| Nasabah tidak ditemukan | pencarian kosong | pastikan nasabah sudah terdaftar |
| Koneksi terputus saat menyimpan | tidak ada data tersimpan | ulangi; jangan mencatat dua kali tanpa memeriksa riwayat |

### 5.3 Membatalkan (Void) Setoran

**Kapan dipakai:** salah input berat, salah pilih nasabah, salah jenis.

1. Buka **Setoran**, cari setoran yang dimaksud.
2. Buka detail → klik **Void**.
3. Isi alasan (5–300 karakter) → konfirmasi.

**Aturan:**

- Petugas hanya dapat void setoran **yang ia catat sendiri** dan **masih dalam 24 jam**.
- Admin dapat void setoran kapan saja.
- Void **gagal** jika saldo nasabah sudah terpakai sehingga saldo akan menjadi minus. Dalam kasus itu, catat setoran koreksi (selisih) atau minta admin menyesuaikan.
- Setoran yang sudah **VOID** tidak dapat di-void lagi.

**Hasil:** status menjadi **VOID**, saldo berkurang sebesar nilai setoran, dan muncul mutasi "Koreksi setoran".

### 5.4 Memproses Penarikan

1. Buka menu **Penarikan** → tab **PENDING**.
2. Periksa nominal, metode, dan rekening nasabah.
3. Pilih tindakan:
   - **Setujui** → status menjadi **APPROVED** (dana belum diserahkan).
   - **Tolak** → isi alasan → status **REJECTED**, saldo otomatis dikembalikan.
4. Setelah dana benar-benar diserahkan/ditransfer, klik **Tandai Dibayar** pada pengajuan **APPROVED**.

**Urutan status yang benar:** `PENDING → APPROVED → PAID`, atau `PENDING → REJECTED`.

> **Penting:** tombol **Tandai Dibayar** tidak boleh diklik sebelum uang benar-benar diserahkan. Aplikasi tidak memproses transfer otomatis.

### 5.5 Menutup Loket (akhir hari)

1. Buka menu **Setoran**, filter tanggal **hari ini**, cocokkan jumlah transaksi dengan catatan fisik.
2. Buka **Penarikan**, pastikan tidak ada antrean PENDING yang terlewat.
3. Laporkan selisih ke admin; jangan melakukan koreksi dengan menghapus data — gunakan void.

---

## 6. Alur Admin

### 6.1 Mengelola Pengguna

1. Buka menu **Pengguna**.
2. Gunakan filter peran (Admin/Petugas/Nasabah) dan status (Aktif/Nonaktif).
3. Untuk menambah petugas/admin: **Tambah Pengguna** → isi data → pilih peran.
4. Untuk menonaktifkan: buka detail → **Nonaktifkan**.
5. Untuk mengaktifkan kembali: **Aktifkan**.

**Aturan penting:**

- Menonaktifkan akun **tidak menghapus** riwayat setoran/penarikan. Akun nonaktif tidak bisa login.
- Admin tidak dapat menonaktifkan akunnya sendiri.
- Email dan nomor anggota nasabah hanya dapat diubah oleh admin.

### 6.2 Mengelola Jenis Sampah

1. Buka **Jenis Sampah** → **Tambah**.
2. Isi kode (mis. `PET`), nama (mis. `Botol PET`), kategori (plastik/kertas/logam/organik), dan satuan.
3. Simpan. Kode dan nama harus unik.
4. Untuk menonaktifkan jenis: buka detail → **Nonaktifkan**.

**Efek:** jenis nonaktif tidak muncul saat petugas mencatat setoran baru, tetapi tetap tampil di riwayat dan laporan lama.

### 6.3 Mengubah Harga

1. Buka **Jenis Sampah** → pilih jenis → **Tambah Harga**.
2. Isi **harga per kg** dan **tanggal berlaku**.
3. Simpan.

**Aturan:**

- Harga lama tidak diedit; sistem menyimpan riwayat.
- Satu jenis hanya boleh punya satu harga untuk tanggal yang sama.
- Setoran yang sudah tercatat **tidak berubah** meskipun harga baru ditambahkan.
- Harga yang dipakai adalah harga terbaru dengan tanggal berlaku ≤ tanggal setoran.

### 6.4 Mengawasi Setoran

- Admin melihat seluruh setoran semua petugas.
- Filter dapat memakai tanggal, jenis sampah, status, atau nama nasabah.
- Void oleh admin digunakan untuk koreksi di luar batas 24 jam petugas.

### 6.5 Melihat Laporan

1. Buka **Laporan**.
2. Pilih periode (default bulan berjalan).
3. Lihat:
   - Total setoran (jumlah transaksi, berat, nilai).
   - Total penarikan yang sudah dibayar.
   - Jumlah nasabah aktif.
   - Saldo agregat seluruh nasabah.
   - Grafik dan tabel rekap per jenis sampah.

**Kegunaan:** dasar penyusunan laporan bulanan RW, pengecekan saldo agregat, dan evaluasi jenis sampah paling produktif.

---

## 7. Alur End-to-End Lengkap (contoh nyata)

**Skenario:** Bu Siti (nasabah) menyetor sampah, lalu menarik saldo.

| Langkah | Pelaku | Tindakan | Status sistem | Saldo Bu Siti |
|---|---|---|---|---|
| 1 | Bu Siti | Daftar akun, dapat nomor `BS-2026-0003` | akun aktif | Rp0 |
| 2 | Pak Budi (petugas) | Cari `BS-2026-0003`, input PET 2,5 kg dan kardus 1,2 kg | setoran `DEP-20261125-0007` CONFIRMED | Rp14.250 |
| 3 | Bu Siti | Buka dashboard | — | Rp14.250 |
| 4 | Bu Siti | Ajukan penarikan Rp10.000 (tunai) | penarikan `WD-20261125-0001` PENDING | Rp4.250 (ditahan) |
| 5 | Admin | Setujui pengajuan | APPROVED | Rp4.250 |
| 6 | Admin | Serahkan uang, tandai dibayar | PAID | Rp4.250 |
| 7 | Bu Siti | Cek ledger | — | melihat 3 mutasi: +14.250, −10.000, dan saldo akhir |

Jika pada langkah 5 pengajuan ditolak, saldo kembali menjadi Rp14.250 dengan keterangan "Pengembalian penarikan".

---

## 8. Arti Status

### 8.1 Status setoran

| Status | Arti | Bisa diubah? |
|---|---|---|
| `CONFIRMED` | Setoran sah, saldo sudah masuk | ya, lewat void |
| `VOID` | Setoran dibatalkan, saldo sudah ditarik kembali | tidak |

### 8.2 Status penarikan

| Status | Arti | Saldo | Aksi berikutnya |
|---|---|---|---|
| `PENDING` | Menunggu review, dana ditahan | sudah berkurang | setujui / tolak / batalkan |
| `APPROVED` | Disetujui, belum dibayar | sudah berkurang | tandai dibayar |
| `PAID` | Dana sudah diserahkan | sudah berkurang | selesai |
| `REJECTED` | Ditolak admin | dikembalikan | selesai |
| `CANCELED` | Dibatalkan nasabah | dikembalikan | selesai |

### 8.3 Status akun

| Status | Arti |
|---|---|
| `ACTIVE` | dapat login dan bertransaksi |
| `INACTIVE` | tidak dapat login; riwayat tetap tersimpan |

---

## 9. Aturan Bisnis yang Perlu Diketahui Semua Pengguna

1. **Minimal penarikan Rp10.000**, harus kelipatan Rp1.000, maksimal sebesar saldo tersedia.
2. **Saldo ditahan saat pengajuan**, bukan saat disetujui.
3. **Satu setoran boleh berisi beberapa jenis sampah**, maksimal 20 baris, tanpa jenis duplikat.
4. **Berat minimal per item 100 gram**, maksimal 500 kg.
5. **Harga disalin saat setoran dibuat** — perubahan harga tidak retroaktif.
6. **Setoran hanya oleh petugas/admin**; nasabah tidak dapat mengubah berat atau jenis.
7. **Void petugas dibatasi 24 jam dan hanya untuk setoran miliknya**.
8. **Void ditolak bila saldo nasabah tidak cukup** untuk ditarik kembali.
9. **Semua mutasi saldo tercatat permanen** dan tidak dapat dihapus.
10. **Data nasabah hanya dapat diakses nasabah tersebut, petugas, dan admin.**

---

## 10. Penanganan Masalah Umum

| Gejala | Kemungkinan penyebab | Tindakan |
|---|---|---|
| Tidak bisa login | akun nonaktif / salah sandi / kena rate limit | hubungi admin; tunggu 15 menit bila rate limit |
| Dashboard kosong | sesi kedaluwarsa | login ulang |
| "Tidak berhak mengakses" | membuka menu di luar peran | gunakan akun sesuai peran |
| "Data tidak ditemukan" pada detail | data milik pengguna lain atau sudah dihapus | pastikan ID/kode benar |
| Saldo tidak bertambah setelah setoran | setoran berstatus VOID atau belum dikonfirmasi | cek riwayat & status |
| Tidak bisa ajukan penarikan | saldo tersedia kurang (sebagian ditahan pengajuan lain) | cek penarikan PENDING |
| Penarikan PENDING terlalu lama | belum direview | hubungi petugas/admin |
| Harga tidak berubah di form | harga baru berlaku di tanggal mendatang | cek tanggal berlaku |
| Tombol void tidak muncul | bukan pencatat, lewat 24 jam, atau status VOID | minta admin melakukan void |

**Prinsip penanganan:** jangan pernah memperbaiki data dengan menghapus atau mengubah langsung di database. Gunakan void, penolakan, atau pembatalan agar jejak audit tetap utuh.

---

## 11. SOP Harian Singkat

### Pembukaan (petugas)

- [ ] Login dan pastikan nama petugas benar.
- [ ] Cek antrean penarikan PENDING.
- [ ] Pastikan timbangan dan daftar jenis sampah sesuai.

### Saat melayani (petugas)

- [ ] Cari nasabah dengan nama/kode, bukan menebak.
- [ ] Bacakan berat dan total sebelum menyimpan.
- [ ] Konfirmasi ke nasabah setelah saldo bertambah.
- [ ] Untuk penarikan: uang diserahkan **sebelum** menandai PAID.

### Penutupan (petugas)

- [ ] Cocokkan jumlah setoran hari ini dengan catatan fisik.
- [ ] Pastikan tidak ada penarikan PENDING yang terlewat.
- [ ] Laporkan selisih ke admin.

### Mingguan/bulanan (admin)

- [ ] Periksa saldo agregat vs total kewajiban.
- [ ] Perbarui harga jenis sampah bila perlu (berlaku tanggal baru).
- [ ] Tinjau setoran yang di-void dan alasannya.
- [ ] Unduh/susun laporan periode.
- [ ] Tinjau akun nonaktif dan pengguna baru.

---

## 12. FAQ

**Apakah nasabah bisa menyetor tanpa datang ke loket?**
Belum. Setoran harus ditimbang dan dicatat petugas.

**Apakah saldo bisa menjadi minus?**
Tidak. Sistem menolak transaksi yang membuat saldo negatif, termasuk saat void.

**Kenapa saldo langsung berkurang saat saya baru mengajukan penarikan?**
Dana ditahan agar Anda tidak mengajukan melebihi saldo. Jika ditolak/dibatalkan, dana kembali otomatis.

**Bisakah harga lama dipakai untuk setoran hari ini?**
Tidak. Yang dipakai adalah harga dengan tanggal berlaku terbaru yang tidak melewati tanggal setoran.

**Bisakah setoran yang salah dihapus?**
Tidak dihapus, tetapi di-void. Void mencatat mutasi balik dan tetap terlihat di riwayat.

**Apakah data hilang jika akun dinonaktifkan?**
Tidak. Riwayat tetap ada; hanya akses login yang dicabut.

**Berapa lama sesi login?**
Access token 15 menit dan diperbarui otomatis selama Anda aktif; refresh token berlaku 7 hari.

**Apakah laporan bisa diakses petugas?**
Tidak. Laporan hanya untuk admin.

---

## 13. Checklist Pelatihan Pengguna

**Nasabah**

- [ ] Berhasil daftar dan login.
- [ ] Menemukan saldo dan riwayat setoran.
- [ ] Mengajukan penarikan dan memahami status PENDING.
- [ ] Membatalkan pengajuan sendiri.

**Petugas**

- [ ] Mencatat setoran 2 jenis sampah dengan total benar.
- [ ] Menjelaskan snapshot harga ke nasabah.
- [ ] Melakukan void setoran sendiri dan memahami batas 24 jam.
- [ ] Memproses penarikan dari PENDING sampai PAID.

**Admin**

- [ ] Menambah petugas baru dan menonaktifkan nasabah.
- [ ] Menambah jenis sampah dan harga baru.
- [ ] Menemukan setoran berdasarkan filter.
- [ ] Membaca laporan periode dan mencocokkan total.
