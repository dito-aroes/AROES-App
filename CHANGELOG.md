# Changelog AROES

## 1.5.0 (5 Des 2026), hanya website
- Kartu e-money: pilih Tokopedia atau Shopee untuk top up, cek, dan update saldo. Ditanyakan sekali saat
  pertama dipakai, bisa diganti di Pengaturan, dan bisa dipindah sekali jalan di panelnya.
- iPhone: Cek saldo dan Update saldo muncul untuk Mandiri e-money bila memilih Shopee.
- Petunjuk mengikuti perangkat (iPhone/iPad, Android, komputer): pasang di layar utama, izin notifikasi,
  kalender, catat otomatis, dan salin teks dari foto. Petunjuk pasang disembunyikan bila sudah terpasang.
- Repository GitHub berisi tutorial pemasangan (README.md) dan file Apps Script (folder server).
- File berubah dibanding 1.4.0: web app.js, halaman-atur.js, i18n.js, kartu.js, kunci.js, sw.js, util.js.
- Server Apps Script tetap 1.4.0.

## 1.4.0 (5 Des 2026), website dan Apps Script
- Autodebit di pengingat berulang: pilih sumber dana, pada tanggal dan jamnya pengeluaran dicatat
  sendiri bila saldo atau sisa limit cukup, lalu pindah ke jadwal berikutnya (aplikasi boleh tertutup).
  Bila tidak cukup atau belum diisi, tidak ada yang dicatat dan kamu diminta mengecek. Tagihan yang
  sama dari notifikasi bank atau isian manual tidak dicatat dua kali.
- Pengaturan punya "Hapus data": menghapus semua catatan (pengaturan dan login tetap), dengan
  peringatan dan verifikasi Face ID, passcode, atau kode email.
- Ucapan ulang tahun pindah ke bawah nama, kecil, tidak lagi di Insight.
- Pindah menu beranimasi halus; mati sendiri bila "Kurangi Gerakan" aktif.
- Beranda tab Dana: ringkasan Aset dihapus dari kartu (sudah ada tab Aset).
- Spreadsheet mendapat 3 kolom baru di sheet Pengingat (dibuat sendiri; setup tidak perlu).
- File berubah dibanding 1.3.0: server Code.gs, Pengingat.gs, Push.gs; web app.js, excel.js,
  form-pengingat.js, form-transaksi.js, halaman-aset.js, halaman-atur.js, halaman-beranda.js,
  halaman-notif.js, halaman-pengingat.js, i18n.js, kunci.js, pengingat-core.js, profil.js,
  store.js, styles.css, sw.js, util.js.

## 1.3.0 (5 Des 2026), website dan Apps Script
- Form Tambah diringkas supaya muat satu layar iPhone: pilihan jenis dan tombol foto di judul,
  pengingat menjadi chip di baris tanggal. iPhone SE masih perlu menggulir sedikit.
- Charts punya tab Dana dan Aset: grafik nilai aset dan modal, naik-turun karena harga,
  rentang 1 minggu sampai semua, filter jenis dan mata uang, tren harga per aset.
- Server mencatat nilai aset sekali sehari (sheet baru "Riwayat Aset"), menumpang jadwal 5 menit
  yang sudah ada; setup tidak perlu dijalankan ulang.
- Ekspor Excel punya sheet baru "Riwayat Aset".
- File berubah dibanding 1.2.1: web form-transaksi.js, i18n.js, styles.css, util.js, sw.js,
  halaman-grafik.js, halaman-aset.js, excel.js; server Aset.gs, Code.gs, Pengingat.gs.

## 1.2.1 (5 Des 2026), hanya website
- Beranda tab Aset: urutan menjadi kartu ringkasan, aset kamu, pantauan, lalu pengingat.
- Pengaturan: judul dan tombol kembali menempel di atas saat digulir.
- File berubah dibanding 1.2.0: halaman-beranda.js, styles.css, util.js, sw.js.
- Server Apps Script tetap 1.2.0.

## 1.2.0
- Paket 20 permintaan dan lanjutannya: aset dan pantauan harga, daftar notifikasi,
  Pengaturan tanpa navbar dengan tombol kembali, label "opsional", lampiran opsional,
  ringkasan aset di Beranda, tombol cek saldo dan top up e-money khusus Android, dan lainnya.

## 1.1.0
- Mata uang dan kurs, jenis dan nomor sumber dana, mode terang, passcode 6 digit
  dengan pemulihan email, status pengingat, split bill per jumlah, perbaikan total biaya.

## 1.0.0
- Rilis pertama.
