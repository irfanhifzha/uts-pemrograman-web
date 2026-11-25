# Studi Kasus (berdasarkan digit terakhir NIM)

> Kolom "Saran entitas" hanyalah titik awal. Wajib ≥ 6 entitas, ≥ 1 one-to-many, ≥ 1 many-to-many dengan tabel penghubung eksplisit.

| Digit | Aplikasi | Aktor minimal | Proses inti |
|---|---|---|---|
| 0 | Reservasi lapangan futsal | Admin, pengelola, pelanggan | Jadwal lapangan, booking slot, pembayaran DP, pembatalan |
| 1 | Marketplace kerajinan UMKM | Admin, penjual, pembeli | Katalog produk, keranjang, pesanan, ulasan |
| 2 | Layanan surat RT/RW | Admin kelurahan, ketua RT, warga | Pengajuan surat, verifikasi berjenjang, unduh surat |
| 3 | Peminjaman alat laboratorium | Laboran, dosen, mahasiswa | Katalog alat, peminjaman, persetujuan, pengembalian, denda |
| 4 | Antrean klinik | Admin, dokter, pasien | Pendaftaran antrean, pemanggilan, rekam kunjungan singkat |
| 5 | Event dan tiket seminar | Admin, panitia, peserta | Pembuatan acara, kuota tiket, pendaftaran, presensi QR, sertifikat |
| 6 | Pemesanan katering | Admin, dapur, pelanggan | Menu harian, pemesanan, kuota per hari, status pengiriman |
| 7 | Helpdesk TI kampus | Admin, teknisi, pelapor | Tiket keluhan, lampiran, penugasan, status, penilaian layanan |
| 8 | Sewa kamar kos | Admin, pemilik, penyewa | Daftar kamar, pengajuan sewa, tagihan bulanan, bukti bayar |
| 9 | Bank sampah digital | Admin, petugas, nasabah | Setoran sampah, harga per jenis, saldo nasabah, penarikan |

## Saran Entitas dan Relasi M:N per Kasus

| Digit | Saran entitas | Kandidat M:N (tabel penghubung) |
|---|---|---|
| 0 | users, venues, fields, time_slots, bookings, payments, cancellations | bookings ↔ add_ons (`booking_add_ons`) |
| 1 | users, shops, products, categories, carts, cart_items, orders, order_items, reviews | products ↔ categories (`product_categories`) |
| 2 | users, rt_units, letter_types, letter_requests, verifications, issued_letters | letter_types ↔ required_documents |
| 3 | users, labs, equipment, categories, loans, approvals, fines | loans ↔ equipment (`loan_items`) |
| 4 | users, patients, doctors, polyclinics, doctor_schedules, queues, visit_records | doctors ↔ polyclinics (`doctor_polyclinics`) |
| 5 | users, events, ticket_types, registrations, attendances, certificates | events ↔ committee members (`event_committees`) |
| 6 | users, menus, daily_menus (kuota), orders, deliveries, payments | orders ↔ daily_menus (`order_items`) |
| 7 | users, tickets, categories, attachments, assignments, status_histories, ratings | tickets ↔ technicians (`ticket_assignments`) |
| 8 | users, properties, rooms, facilities, rental_requests, invoices, payment_proofs | rooms ↔ facilities (`room_facilities`) |
| 9 | users, waste_types, waste_prices, deposits, balance_ledger, withdrawals | deposits ↔ waste_types (`deposit_items`) |

## Aturan Kepemilikan Data (contoh per kasus)

- 0: pelanggan hanya melihat booking sendiri; pengelola hanya lapangan miliknya
- 1: penjual hanya mengelola produk/pesanan tokonya; pembeli hanya pesanannya
- 2: warga hanya surat sendiri; ketua RT hanya warga RT-nya
- 3: mahasiswa hanya peminjamannya; dosen hanya menyetujui peminjaman terkait
- 4: pasien hanya antrean dan rekam kunjungannya; dokter hanya pasiennya
- 5: peserta hanya tiketnya; panitia hanya acaranya
- 6: pelanggan hanya pesanannya; dapur semua pesanan untuk menunya
- 7: pelapor hanya tiketnya; teknisi hanya tiket yang ditugaskan
- 8: penyewa hanya tagihannya; pemilik hanya kamar/properti miliknya
- 9: nasabah hanya saldo dan setorannya; petugas hanya setoran yang dicatatnya
