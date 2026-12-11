# Changelog AROES

## 1.45.0 (11 Des 2026), website 1.45.0 dan Apps Script 1.36.0
- Split Bill: tombol Bagikan Tautan membuat halaman publik (split.html di GitHub Pages) untuk teman. Isi tagihan ada di bagian # tautan dan hanya dibaca di browser teman. Teman menekan Saya sudah bayar (dua ketuk); kamu mendapat notifikasi (inbox dan push, tanpa nominal) dan tanda Menandai sudah bayar di Utang Teman. Status utang tidak berubah sebelum kamu memutuskan (Sudah Dibayar atau Belum terima).
- Apps Script: sheet baru "Split Dibagikan", aksi publik splitPay dan splitView yang hanya membaca dengan kode acak per tagihan, satu klaim per teman, batas per jam; tidak bisa mengubah transaksi atau utang.
- Pengingat: padanan mata uang utama (dan mata uang setempat di luar negeri) di semua kartu; tab Daftar punya tombol mata.
- Perbaikan: jarak tombol Hapus dan Simpan Limit Sementara; panel (Tambah Transaksi, Catat dari Foto) naik setinggi keyboard di iPhone sehingga isinya tetap bisa digulir; Ekspor PDF yang gagal kini membuka panel PDF Siap (Bagikan/Buka); tombol Ekspor PDF dan Bagikan Tautan ada di bagian bawah panel Split Bill.
- File berubah dibanding 1.44.0: website split.html, split.js, split.css, bagikan.js (baru), foto.js, store.js, utang.js, halaman-notif.js, halaman-pengingat.js, app.js, i18n.js, panduan.js, index.html, styles.css, util.js, sw.js, PDF panduan; Apps Script Code.gs dan Utang.gs.

## 1.44.0 (11 Des 2026), website 1.44.0 dan Apps Script 1.35.0
- Kartu kredit dan paylater: Naikkan Limit Sementara dengan tanggal mulai dan akhir. Selama masa itu limit sementara dipakai di sisa limit, batang, Safe to Spend, autodebit, ringkasan mingguan, dan ekspor; sesudah tanggal akhir kembali ke limit biasa sendiri.
- Split Bill: kolom Mata Uang Tagihan (awal mata uang utama). Bila berbeda dari mata uang sumber dana, pengeluaran dicatat dalam mata uang sumber dana menurut kurs dengan nominal asing tersimpan; utang teman tetap dalam mata uang tagihan.
- Split Bill: tombol Ekspor PDF (item dan peserta, biaya lain, total, porsi per orang), dibagikan lewat lembar Bagikan atau diunduh. PDF ditulis sendiri di aplikasi, tanpa pustaka luar.
- File berubah dibanding 1.43.0: website pdf-tulis.js (baru), foto.js, halaman-dana.js, insights.js, form-pengingat.js, excel.js, app.js, i18n.js, panduan.js, index.html, styles.css, util.js, sw.js, PDF panduan; Apps Script Code.gs, Pengingat.gs, dan Mingguan.gs.

## 1.43.0 (11 Des 2026), website 1.43.0 dan Apps Script 1.34.0
- Anti-duplikat autodebit: pengeluaran yang hari, sumber dana, dan nominalnya (selisih paling banyak 5%) mirip dengan autodebit, dan salah satunya bukan autodebit, ditahan di sheet tersendiri "Transaksi Ditahan". Selama ditahan tidak ikut saldo, anggaran, grafik, atau pengingat. Beranda menampilkan kotak Transaksi Ditahan dengan pilihan Bukan Duplikat, Hitung atau Duplikat, Buang.
- Pengaturan baru Percayai Transaksi Otomatis: autodebit asing dan catatan otomatis yang lengkap tidak ditandai Perlu dicek. Penahanan duplikat tetap berlaku.
- Padanan mata uang ("≈ IDR ...") ditambahkan di pengingat, kartu e-money (list dan tampilan kartu), tampilan kartu bank dan kredit, dan nilai aset di Grafik (hanya di ringkasan, bukan di garis grafik).
- Pengaturan baru Sembunyikan Padanan Mata Uang: mematikan semua padanan di seluruh aplikasi.
- File berubah dibanding 1.42.1: website app.js, halaman-beranda.js, halaman-pengingat.js, halaman-dana.js, halaman-grafik.js, halaman-atur.js, kartu.js, kurs.js, lokasi.js, store.js, tumpukan.js, i18n.js, panduan.js, styles.css, util.js, sw.js, PDF panduan; Apps Script Code.gs dan Pengingat.gs.

## 1.42.1 (11 Des 2026), website saja (Apps Script tetap 1.33.6)
- Tampilan kartu: catatan "Tidak dihitung dalam total saldo." di bagian kredit/paylater kini di tengah.
- Halaman di belakang panel tidak bergeser selama panel terbuka. Sesudah menutup Top Up (atau panel kartu lain) dari tampilan kartu, halaman tetap di bagian e-money, tidak lagi lompat ke bawah. Berlaku untuk semua gambar ulang di halaman yang sama.
- Geser "kembali" dari tepi layar ditahan lebih kuat dengan satu entri riwayat penyangga, jadi tidak keluar dari aplikasi.
- File berubah dibanding 1.42.0: website app.js, ui.js, halaman-dana.js, styles.css, util.js, sw.js, PDF panduan.

## 1.42.0 (11 Des 2026), website 1.42.0 dan Apps Script 1.33.6
- Dana, tampilan kartu: warna kartu sekarang bergradasi jelas (terang di kiri atas, pekat di kanan bawah), termasuk warna pilihan sendiri.
- Mode terang: bayangan kartu dirapikan dan pita persegi di belakang kartu hilang.
- Nomor 4 digit ditulis rapat ("••••8806" rapat), tidak lagi "•••• 8806" yang renggang.
- Kartu kredit/paylater di tampilan kartu diberi catatan "Tidak dihitung dalam total saldo."
- Kartu e-money di tampilan kartu punya tiga tombol (Cek Saldo, Update Saldo, Top Up) yang selalu untuk kartu yang sedang di depan.
- Pengingat: hari/tanggal dan jam, pengulangan, dan sumber dana ditulis di baris terpisah.
- Pengingat, Tandai Selesai: bisa melampirkan bukti penyelesaian (cara dan batas sama dengan lampiran pengingat biasa).
- Umum: geser dari tepi layar iPhone/Android tidak lagi memicu "kembali" peramban.
- Apps Script 1.33.6: notifikasi seperti "Dana Rp ... didebit dari rek. ****9388" tidak lagi dibaca sebagai pindah dana ke rekening sendiri; dicatat sebagai pengeluaran.
- File berubah dibanding 1.41.5: website halaman-pengingat.js, form-pengingat.js, halaman-dana.js, tumpukan.js, app.js, i18n.js, styles.css, util.js, sw.js, PDF panduan; Apps Script Code.gs dan Parser.gs.

## 1.41.5 (7 Des 2026), website saja (Apps Script tetap 1.33.5)
- Dana, tampilan kartu: logo contactless di kartu bank tidak lagi bertumpuk dua. Ada satu lambang yang sama di semua jenis kartu (bank, e-money, kredit/paylater); sisa lambang kedua dibuang.
- File berubah dibanding 1.41.4: website tumpukan.js, kategori.js, styles.css, util.js, sw.js, PDF panduan.

## 1.41.4 (7 Des 2026), website saja (Apps Script tetap 1.33.5)
- Dana, tampilan kartu: kartu diperbesar lagi (lebar 82% menjadi 88% dari bagian), kartu di sisi tetap mengintip.
- File berubah dibanding 1.41.3: website styles.css, tumpukan.js, util.js, sw.js, PDF panduan.

## 1.41.3 (7 Des 2026), website saja (Apps Script tetap 1.33.5)
- Dana, tampilan kartu: tulisan saldo dikecilkan (25 menjadi 19 px) supaya kartu tidak terlalu penuh.
- Nama dan jenis kartu memakai huruf mesin berkesan timbul seperti nomor, mirip kartu kredit asli.
- Lambang contactless dipastikan tampil di semua jenis kartu: bank, e-money, dan kredit/paylater.
- File berubah dibanding 1.41.2: website styles.css, util.js, sw.js, PDF panduan.

## 1.41.2 (7 Des 2026), website saja (Apps Script tetap 1.33.5)
- Dana, tampilan kartu: lambang contactless di tengah kanan kartu bank, kartu kredit/paylater, dan e-money. Isi kartu diberi ruang di sisi kanan supaya tidak menabrak lambang.
- File berubah dibanding 1.41.1: website tumpukan.js, styles.css, util.js, sw.js, panduan.js, PDF panduan.

## 1.41.1 (7 Des 2026), website saja (Apps Script tetap 1.33.5)
- Dana, tampilan kartu: kartu diperbesar (rasio kartu asli, lebih lega), kartu di sisi mengintip lebih jelas, dan isinya diberi ruang.
- Geser tanpa ujung: dari kartu terakhir terus ke kartu pertama, dan sebaliknya. Dengan dua kartu pun tetap berputar.
- Tombol salin nomor kartu atau rekening kembali ada, di samping nomor.
- Nomor yang hanya empat angka (empat digit terakhir kartu) tampil dengan titik di depannya, misalnya •••• 6259.
- Huruf disesuaikan dengan kartu asli: nama dan jenis kartu huruf kapital berjarak, nomor huruf mesin berkesan timbul.
- File berubah dibanding 1.41.0: website tumpukan.js, halaman-dana.js, styles.css, util.js, sw.js, panduan.js, PDF panduan.

## 1.41.0 (7 Des 2026), website saja (Apps Script tetap 1.33.5)
- Dana: tampilan kartu. Pilihan list atau kartu (dua ikon di kanan atas daftar) untuk bagian Bank, Kartu e-money, dan Kartu Kredit & Paylater; bagian lain tetap list. Kartu bertumpuk kiri-kanan: kartu tengah di depan, kartu di sisinya mengintip di belakang, geser untuk mengganti dengan gerak pegas yang mulus.
- Isi kartu sama dengan baris list: saldo (atau sisa limit untuk kredit), batang, keterangan Bulan ini +, −, nomor kartu atau rekening di bawah, dan jenis di kanan atas (Tabungan, NFC, Kredit). Ketuk kartu membuka detail seperti biasa; ketuk kartu di sisi memajukannya.
- Ikon pensil di kanan bawah kartu membuka pilihan warna: Auto, 8 warna siap pakai, atau warna bebas. Warna tulisan, batang, dan nomor menyesuaikan terang atau gelap kartu. Warna disimpan di tempat ikon spreadsheet (tanpa update Apps Script) dan ikut ke semua perangkat. Perlu server 1.30.0 atau lebih baru, sama seperti ikon sendiri.
- Pilihan list atau kartu diingat di perangkat itu.
- File berubah dibanding 1.40.6: website tumpukan.js (baru), halaman-dana.js, kategori.js, i18n.js, styles.css, index.html, util.js, sw.js, panduan.js, README, PDF panduan.

## 1.40.6 (7 Des 2026), website saja (Apps Script tetap 1.33.5)
- iPhone (aplikasi di layar utama): header dinaikkan 4 px (jarak ke bawah area status 10 px menjadi 6 px), masih di luar zona blur di tepi atas.
- File berubah dibanding 1.40.5: website styles.css, util.js, sw.js, PDF panduan.

## 1.40.5 (6 Des 2026), website saja (Apps Script tetap 1.33.5)
- Layar kartu e-money: tombol Transaksi kembali berwarna sama dengan Pindah Dana (berisi). Impor Mutasi Bank tetap bergaris.
- File berubah dibanding 1.40.4: website halaman-dana.js, util.js, sw.js, PDF panduan.

## 1.40.4 (6 Des 2026), website saja (Apps Script tetap 1.33.5)
- Layar kartu e-money: tombol Transaksi dan Impor Mutasi Bank kini bergaris, dan Pindah Dana berisi, melanjutkan kombinasi warna Cek Saldo, Update Saldo, dan Top Up. Tata letak tidak berubah.
- Daftar Dana, bagian Kartu E-money: tombol Cek Saldo, Update Saldo, dan Top Up dikecilkan (tinggi 58 menjadi 42 px, huruf dan ikon lebih kecil).
- File berubah dibanding 1.40.3: website halaman-dana.js, styles.css, util.js, sw.js, PDF panduan.

## 1.40.3 (6 Des 2026), website saja (Apps Script tetap 1.33.5)
- Kartu e-money: tombol Cek Saldo, Update Saldo, dan Top Up kini memakai kombinasi warna yang sama dengan sumber dana bank: Cek Saldo biru penuh (utama), Update Saldo bergaris, Top Up berisi. Tata letak tidak berubah.
- File berubah dibanding 1.40.2: website kartu.js, styles.css, util.js, sw.js, PDF panduan.

## 1.40.2 (6 Des 2026), website saja (Apps Script tetap 1.33.5)
- Split Bill: Porsi per Orang kini kartu sendiri di bawah kartu Anggota, dan menempel di atas lembar saat daftar item digulir, jadi pembagian ke semua orang tetap terlihat sampai paling bawah. Judul kartu menampilkan total yang dibagi.
- Tulisan, avatar, dan jarak di kartu itu dikecilkan; tingginya dibatasi sekitar seperempat layar dan bisa digulir sendiri bila anggotanya banyak.
- File berubah dibanding 1.40.1: website foto.js, styles.css, util.js, sw.js, PDF panduan.

## 1.40.1 (6 Des 2026), website dan Apps Script 1.33.5
- Pembaca struk untuk hasil OCR yang menaruh nama, qty, dan jumlah di baris terpisah (contoh struk Bakmi GM): BUKA PUASA dan QR ORDERING (qty 1, jumlah 0) kini ikut terbaca sebagai item bernilai 0, nama "1/2 BAKSO K" tidak lagi kehilangan "1/2", dan qty yang hilang dilengkapi dari baris "ITEMS: 12" (jumlah seluruh qty). BAKMI GMB terbaca 2 dan ES TEH 2, bukan 1.
- Bila qty yang hilang bisa dibagi dua cara, dipilih yang harga satuannya paling wajar dibanding barang lain. Dipakai hanya bila jumlah item cocok dengan subtotal yang tertulis; selain itu pembaca lama tetap berlaku.
- File berubah dibanding 1.40.0: server Foto.gs dan Code.gs (tempel keduanya, lalu Deploy, New version); website util.js, sw.js, PDF panduan.

## 1.40.0 (6 Des 2026), website saja (Apps Script tetap 1.33.4)
- Catat dari Foto, dengan atau tanpa Split Bill: bila total saat Simpan berbeda dari total yang dibaca sistem (setelah item atau total diedit), muncul pengingat berisi total terbaca, total sekarang, dan selisihnya, dengan tombol Cek Ulang (kembali ke daftar) dan Tetap Proses (menyimpan).
- Animasi membaca kini juga dipakai di Impor Mutasi Bank (foto, screenshot, PDF); sebelumnya hanya teks "Membaca mutasi...". Satu komponen dipakai bersama semua fitur unggah dan analisis.
- Perbaikan: baris sorot pada animasi memakai atribut style yang diblokir kebijakan keamanan (CSP); diganti.
- Kartu total di Beranda dan Dana: saldo mata uang asing yang disembunyikan memakai titik lebih pendek, supaya jumlah barisnya tidak lebih banyak daripada saat ditampilkan.
- Perbaikan: di Charts, Atur Urutan menulis "January Budget" padahal bagiannya "December Budget"; kini memakai bulan berjalan yang sama.
- File berubah dibanding 1.39.9: website foto.js, mutasi.js, halaman-beranda.js, halaman-grafik.js, i18n.js, panduan.js, util.js, sw.js, PDF panduan.

## 1.39.9 (6 Des 2026), website saja (Apps Script tetap 1.33.4)
- Catat dari Foto: Total di Nota kini mengikuti item dan biaya yang kamu edit (hapus item, ubah jumlah atau harga). Bila kamu mengetik totalnya sendiri, total itu dipertahankan dan tidak berubah lagi.
- Panduan Claude Docs (Indonesia dan Inggris) diperbarui sampai versi ini.
- File berubah dibanding 1.39.8: website foto.js, panduan.js, util.js, sw.js, PDF panduan.

## 1.39.8 (6 Des 2026), website saja (Apps Script tetap 1.33.4)
- Animasi membaca foto/dokumen kini berada di tengah layar (sebelumnya agak ke atas).
- File berubah dibanding 1.39.7: website styles.css, util.js, sw.js, PDF panduan.

## 1.39.7 (6 Des 2026), website saja (Apps Script tetap 1.33.4)
- Animasi saat membaca foto/dokumen, di semua fitur yang memakainya (Split Bill dari struk, update saldo dari foto, impor dari statement): foto asli ditampilkan, garis pindai biru menyapu dari atas ke bawah dengan sudut bingkai, teks tahap berganti (membaca teks, mengenali isi, mencocokkan, memeriksa total), bar progres, lalu centang hijau dan tulisan "Selesai" sebelum hasil muncul. Untuk PDF atau teks tempel dipakai kartu pengganti tanpa foto.
- Bila perangkat memilih "kurangi gerakan", garis pindai tidak bergerak; teks tahap dan progres tetap tampil.
- File berubah dibanding 1.39.6: website foto.js, styles.css, i18n.js, util.js, sw.js, PDF panduan.

## 1.39.6 (6 Des 2026), website dan Apps Script 1.33.4
- Struk dengan sub-menu (mis. NORMAL, TARE di bawah item induknya) kini tampil bersarang di bawah induknya, seperti di GoPay. Sub-menu dikenali dari harga 0, tidak ada jumlah yang tercetak di kolom kanan, dan qty sama dengan induknya; bila ragu dianggap item biasa. SET CONDIMENT RAMEN tetap item sendiri.
- Di Split Bill, sub-menu ikut orang yang dipilih di item induknya. Menghapus item induk ikut menghapus sub-menunya, dan catatan transaksi menulis "Ramen x4 (NORMAL)".
- Daftar item: semua kotak (nama, jumlah, harga, total) berakhir sejajar di kiri tombol X; tidak ada lagi kotak yang memanjang di bawah X.
- File berubah dibanding 1.39.5: server Foto.gs dan Code.gs (tempel keduanya, lalu Deploy, New version); website foto.js, styles.css, util.js, sw.js, PDF panduan.

## 1.39.5 (6 Des 2026), website dan Apps Script 1.33.3
- Pembaca struk kasir (nama barang, lalu baris `4x @85.000`) ditulis ulang untuk teks OCR yang kacau: baris `2x` dan `@25.000` yang terpecah disatukan, dan jumlah tiap barang dihitung dari qty x harga, jadi angka kolom kanan yang bergeser tidak dipakai. NORMAL 4x @0 tidak lagi terbaca 340.000, BEEF ROLL dan SET CONDIMENT RAMEN ikut terbaca.
- Tambahan harga 0 (NORMAL, TARE, SET CONDIMENT) tampil sebagai item bernilai 0. Di Split Bill, item bernilai 0 tidak wajib dipilih orangnya.
- Dipakai hanya bila jumlah item cocok dengan subtotal yang tertulis; selain itu pembaca lama tetap berlaku.
- File berubah dibanding 1.39.4: server Foto.gs dan Code.gs (tempel keduanya, lalu Deploy, New version); website foto.js, app.js, util.js, sw.js, PDF panduan.

## 1.39.4 (6 Des 2026), website saja
- Catat dari Foto tanpa Split Bill: baris item kini jumlah × harga satuan = total, dan ketiganya bisa diedit (seperti di Split Bill). Mengubah jumlah atau harga satuan menghitung ulang total item; mengubah total menghitung ulang harga satuan.
- File berubah dibanding 1.39.3: foto.js, styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.2.

## 1.39.3 (6 Des 2026), website saja
- Perbaikan: di Catat dari Foto tanpa Split Bill, kolom nama item menjadi sangat sempit sejak 1.39.0 (kolom kotak centang sudah dihapus tetapi tata letaknya belum). Nama item kini selebar baris lagi.
- File berubah dibanding 1.39.2: styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.2.

## 1.39.2 (6 Des 2026), website saja
- Tambah dan Ubah Anggota di Split Bill: avatar di bagian atas sheet mengikuti nama yang diketik (inisial dan warna berubah langsung); lingkaran + selama nama masih kosong.
- File berubah dibanding 1.39.1: foto.js, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.2.

## 1.39.1 (6 Des 2026), website saja
- Split Bill: tidak ada lagi Anggota 2 otomatis. Menyalakan Split Bill langsung membuka Tambah Anggota dengan nama kosong. Nama wajib diisi dan tidak boleh sama; menutup tanpa nama membatalkan Split Bill.
- Split Bill wajib punya minimal 1 orang selain kamu: petunjuk tampil di kotak Anggota, dan Simpan Tagihan ditolak bila belum ada.
- File berubah dibanding 1.39.0: foto.js, i18n.js, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.2.

## 1.39.0 (6 Des 2026), website saja
- Utang teman disatukan di Teman yang Berutang (Beranda). Bagian Talangan Teman di Dana dan pilihan Talangan teman di Pindah Dana dihapus. Saldo Talangan lama dipindahkan satu kali menjadi satu utang bernama Talangan lama per mata uang; catatan lamanya tetap di Riwayat, jadi saldo dan total dana tidak berubah.
- Catat dari Foto tanpa Split Bill: seluruh nota adalah pengeluaranmu. Kotak centang milikku, pengatur jumlah dan patungan, serta Aku yang Bayar Seluruh Nota dihapus; untuk berbagi pakai Split Bill.
- Charts: pilihan mata uang berbagi satu baris dengan Atur Urutan, tanpa baris kosong.
- Perbaikan: Bantuan dan FAQ kosong di 1.38.4 dan 1.38.5 karena faq.js tertimpa isi i18n.js; datanya dipulihkan, dan teks FAQ Split Bill diperbarui.
- File berubah dibanding 1.38.5: foto.js, utang.js, halaman-dana.js, halaman-grafik.js, form-transaksi.js, demo.js, faq.js, i18n.js, styles.css, app.js, panduan.js, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.2.

## 1.38.5 (6 Des 2026), website saja
- Tombol X untuk menghapus item di Catat dari Foto kini berwarna merah (warna bahaya yang sama dengan bagian lain aplikasi).
- File berubah dibanding 1.38.4: styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.2.

## 1.38.4 (6 Des 2026), website saja
- Split Bill per item: nama kecil di bawah setiap avatar anggota (inisial yang sama tidak lagi tertukar).
- Awalnya tidak ada orang yang terpilih di tiap item (chip Belum Dibagi menyala). Simpan Tagihan menolak bila masih ada item tanpa orang, dengan pesan Pilih siapa yang ikut di setiap item.
- Jumlah, harga satuan, dan total tiap item bisa diedit untuk membetulkan salah scan, dengan baris `4 × 85.000 = 340.000`. Mengubah total menghitung ulang harga satuan; porsi per orang ikut berubah. Tombol X untuk menghapus item tetap ada.
- File berubah dibanding 1.38.3: foto.js, styles.css, i18n.js, faq.js, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.2.

## 1.38.3 (6 Des 2026), website saja
- Transaksi yang ditautkan ke pengingat langsung menyelesaikan pengingat itu (pengeluaran, pemasukan, dan pindah dana). Sakelar Tandai Pengingat Selesai dihapus; keterangan di bawah baris tanggal menjelaskan hasilnya (selesai, atau jadwal berikutnya).
- File berubah dibanding 1.38.2: form-transaksi.js, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.2.

## 1.38.2 (6 Des 2026), website dan Apps Script 1.33.2
- Tambah Transaksi: Hari Ini, tanggal, Bagi, dan tombol pengingat kini satu baris yang rapi. Pengingat berupa ikon saja (sama dengan ikon Pengingat di navigasi); namanya tampil sebagai keterangan saat disentuh.
- Tombol Kemarin dihapus (pakai ikon kalender untuk tanggal lain).
- Pengingat bisa ditautkan juga di Pemasukan dan Pindah Dana (sebelumnya hanya Pengeluaran). Menandai pengingat selesai ikut bekerja. Butuh Apps Script 1.33.2.
- File berubah dibanding 1.38.1: form-transaksi.js, styles.css, app.js, i18n.js, sw.js, util.js, PDF panduan; server: Code.gs, Pengingat.gs. Tempel Code.gs dan Pengingat.gs, lalu Deploy, New version.

## 1.38.1 (6 Des 2026), website saja
- Split Bill: yang membayar ditandai ikon uang kecil di sebelah namanya (bukan tulisan membayar), sehingga nominal tetap rata kanan dan rapi.
- File berubah dibanding 1.38.0: foto.js, i18n.js, styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.33.1.

## 1.38.0 (6 Des 2026), website dan Apps Script 1.33.1
- Split Bill per item di Catat dari Foto atau PDF (Nota): aktifkan Split Bill, ketuk + untuk menambah anggota dan ketuk avatar untuk mengubah namanya
  (avatar acak dan seragam). Tiap item: Tidak Dibagi, Semua, atau ketuk avatar anggota yang ikut (misalnya pizza berdua belas, tiap orang seperduabelas).
  Pajak, service, biaya lain, dan diskon dibagi sesuai porsi; sisa pembulatan masuk ke porsi pertama.
- Yang membayar: Saya atau Anggota Lain. Saya membayar: pengeluaran dicatat penuh dan porsi tiap anggota menjadi utang teman. Anggota lain membayar:
  porsiku menjadi utangku, pengingat dibuat otomatis (jatuh tempo 7 hari setelah tagihan, bisa diubah per tagihan), dan pengeluaranku dicatat saat melunasi.
- Kartu Utangmu di Beranda dan daftarnya: Bayar, lalu Catat Pembayaran Baru (form pengeluaran) atau Dari Transaksi. Lunas menyelesaikan pengingatnya. Utang bisa dihapus dari daftar.
- Form pengeluaran: tombol Untuk Membayar Utang? (disarankan bila nominal sama dengan utangmu, di luar biaya admin). Transfer keluar otomatis dengan nominal sama ditandai
  Perlu Dicek dan ditanya sekali apakah itu pembayaran utang.
- Pembaca struk (Apps Script 1.33.1): baris dasar pajak seperti "Sales excl. tax", "Before Rounding", dan "ITEMS" tidak dihitung lagi sebagai pajak; SC dan Biaya Layanan terbaca
  sebagai service; biaya kirim, shipping, tip, dan sejenisnya sebagai Biaya Lain; kolom jumlah di tengah (nama, jumlah, harga) terbaca; "Rounding -5" terbaca;
  bila angka bergeser satu baris pada foto miring, selisih ke total dicari otomatis dan dinamai pajak, service, atau pembulatan. Ramen, sushi, burger, dan sejenisnya masuk Makan.
- File berubah dibanding 1.37.4: foto.js, utang.js, form-transaksi.js, halaman-beranda.js, demo.js, faq.js, i18n.js, styles.css, app.js, sw.js, util.js, panduan.js, PDF panduan;
  server: Code.gs (versi), Foto.gs, Parser.gs. Tempel Code.gs, Foto.gs, Parser.gs, lalu Deploy, New version.

## 1.37.4 (6 Des 2026), website saja
- Tagihan bersama: teman yang dicentang sudah membayar kini dicatat sebagai pemasukan Perlu Dicek tanpa sumber dana. Buka pemasukannya untuk memilih sumber yang menerima uangnya. Utang teman itu lunas lewat pemasukan tersebut; menghapus pemasukannya membuka lagi utangnya.
- File berubah dibanding 1.37.3: utang.js, i18n.js, sw.js, util.js, panduan.js, PDF panduan. Apps Script tetap 1.33.0.

## 1.37.3 (6 Des 2026), website saja
- Tandai Lunas dan Pembayaran Utang Teman? kini berupa daftar pilihan bertumpuk di lembar bawah dengan keterangan singkat, bukan tombol berjajar yang terpotong.
- Kartu Teman yang Berutang di Beranda memakai tampilan yang sama dengan kartu Aman Dibelanjakan (tanpa garis pemisah yang mengganggu).
- Halaman Tagihan Bersama: tiap anggota dipisah garis tipis.
- File berubah dibanding 1.37.2: utang.js, form-transaksi.js, i18n.js, styles.css, sw.js, util.js, panduan.js, PDF panduan. Apps Script tetap 1.33.0.

## 1.37.2 (6 Des 2026), website saja
- Tandai Lunas punya pilihan ketiga, Anggap Lunas: sisa utang teman ditutup tanpa uang masuk dan tetap menjadi pengeluaranmu (seperti mentraktir). Ada konfirmasi sebelum diterapkan.
- File berubah dibanding 1.37.1: utang.js, i18n.js, sw.js, util.js, panduan.js, PDF panduan. Apps Script tetap 1.33.0.

## 1.37.1 (6 Des 2026), website saja
- Tagihan bersama: Biaya Admin/Lainnya kini punya kartu sendiri (jumlah orang dan Bagi Rata sendiri) dan ikut dibagi ke teman.
- Tampilan saat tidak Bagi Rata dirapikan (kolom nominal tidak lagi melebar keluar layar).
- Teman yang dicentang sudah membayar tidak lagi membuat transaksi pemasukan palsu: utangnya tercatat lunas tanpa mengubah saldo.
- Mengubah transaksi tidak lagi menampilkan tulisan "null" di baris tanggal.
- File berubah dibanding 1.37.0: utang.js, form-transaksi.js, i18n.js, styles.css, sw.js, util.js, panduan.js, PDF panduan. Apps Script tetap 1.33.0.

## 1.37.0 (6 Des 2026), website dan Apps Script 1.33.0
- Tagihan bersama: di Tambah Transaksi (pengeluaran) ada tombol kecil Bagi. Bila aktif, tombol Simpan menjadi Lanjut dan membuka halaman
  pembagian: jumlah orang, Bagi Rata atau nominal sendiri, nama teman (avatar acak dari nama), dan centang yang sudah membayar.
- Pengeluaran tetap dicatat penuh. Teman yang sudah membayar langsung dicatat sebagai pemasukan; yang belum menjadi utang.
- Kartu Teman yang Berutang di Beranda (hanya tampil bila ada utang) membuka daftar per transaksi dan per teman.
- Tandai Lunas bercabang: Dari Transaksi (memilih pemasukan yang sudah ada) atau Input Manual (form pemasukan dengan nominal terisi,
  tanpa tombol Bagi). Nominal kurang dari utang berarti sisa utang tetap; sama atau lebih berarti lunas.
- Di pemasukan (Tambah atau Ubah) ada pilihan Pembayaran Utang Teman? untuk menautkannya ke utang.
- Menghapus pengeluaran menghapus utangnya; menghapus pemasukan pelunasan membuka lagi utangnya.
- Apps Script 1.33.0: file baru Utang.gs, sheet "Utang", operasi debtAdd, debtUpdate, debtDelete, ikut cadangan dan hapus semua data.
  Perlu menempel Code.gs dan Utang.gs lalu Deploy, New version. Data demo diperluas dengan empat utang contoh.
- Utang saya ke teman (teman yang membayar) dan Split Bill per item menyusul di 1.38.
- File berubah dibanding 1.36.2: utang.js (baru), form-transaksi.js, halaman-beranda.js, store.js, demo.js, i18n.js, app.js, index.html, styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Server: Code.gs, Utang.gs (baru).

## 1.36.2 (6 Des 2026), website saja
- Tambah Transaksi: yang berbayangan hanya garis tepi panel (kotak yang membungkus nominal, sumber, kategori, dan tanggal). Tombol, kategori, dan tombol angka kembali berbingkai seperti sebelum 1.36.0.
- File berubah dibanding 1.36.1: styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.36.1 (6 Des 2026), website saja
- Tambah Transaksi kembali ke tampilan sebelumnya (desain 1.36.0 dibatalkan). Bedanya, garis tepi panel, tombol, kategori, dan tombol angka diganti bayangan lembut sehingga tidak terlihat tegas.
- File berubah dibanding 1.36.0: styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.36.0 (6 Des 2026), website saja
- Tambah Transaksi tampil lebih lembut dan rapi: panel membulat tanpa garis neon, kolom nominal besar berbingkai halus,
  tombol angka dan kategori datar dengan bayangan tipis, pilihan aktif diberi cahaya biru, tombol Simpan lebih besar.
  Susunan tetap muat satu layar.
- File berubah dibanding 1.35.5: styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.35.5 (6 Des 2026), website saja
- Beranda, Dana, dan Aset: tulisan "Kurs per ..." (atau "Memakai kurs yang kamu isi sendiri") kini menempel tepat di bawah
  perkiraan gabungan mata uang di kartu total, dengan jarak rapat. Tidak ada lagi tulisan terpisah yang memakan tempat,
  dan hanya satu kali per halaman.
- File berubah dibanding 1.35.4: halaman-beranda.js, halaman-dana.js, halaman-aset.js, styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.35.4 (6 Des 2026), website saja
- Dana dan Aset: tulisan "Kurs per ..." kini muncul satu kali di bagian atas halaman (di bawah kartu total), bukan di tiap
  bagian, dan hanya bila ada data mata uang asing.
- File berubah dibanding 1.35.3: halaman-dana.js, halaman-aset.js, styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.35.3 (6 Des 2026), website saja
- Dana dan Aset: bagian yang berisi mata uang asing menampilkan tulisan kecil "Kurs per ..." di bawah judulnya, supaya
  terlihat kapan kurs terakhir diperbarui. Kalau kursnya kamu isi sendiri, tertulis "Memakai kurs yang kamu isi sendiri".
- File berubah dibanding 1.35.2: kurs.js, halaman-dana.js, halaman-aset.js, i18n.js, styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.35.2 (6 Des 2026), website saja
- Tambah Sumber Dana: pilihan mata uang kini di samping kolom saldo (IDR [saldo]), bukan di samping tombol Tambah.
- Tambah Transaksi: kotak biaya diringkas menjadi satu baris label ("Adm./Other Fee (opt.)") supaya tidak memakan tempat.
- File berubah dibanding 1.35.1: halaman-dana.js, form-transaksi.js, i18n.js, styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.35.1 (6 Des 2026), website saja
- Dana dan Aset: padanan mata uang utama kini rata kanan, tepat di bawah nominal mata uang asing.
- File berubah dibanding 1.35.0: halaman-dana.js, halaman-aset.js, styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.35.0 (6 Des 2026), website saja
- Tambah Sumber Dana: tombol ikon di samping nama. Pilih dari daftar ikon atau unggah gambar; ikon ikut tersimpan.
- Tambah Kartu e-money: tombol Cek Saldo (membuka Tokopedia atau Shopee seperti di Dana) sebelum menambah, dan pilihan
  jenis kartu dirapikan menjadi dua kolom sama lebar. Ikon juga bisa dipilih.
- Dana dan Aset: sumber atau aset yang mata uangnya berbeda dari mata uang utama menampilkan tulisan kecil padanannya.
- Pengaturan: Bantuan dan FAQ baru (bisa dicari, ada bagian Kalau terjadi error). Daftar nama sumber untuk pencatatan
  otomatis ada di FAQ, dan Tambah Sumber Dana menautkannya.
- Mode Demo jauh lebih ramai: ±600 transaksi enam bulan, 16 sumber lebih, riwayat aset 180 hari, anggaran, pengingat.
- Popup pembaruan menyebut hal-hal baru ini.
- File berubah dibanding 1.34.3: faq.js (baru), ikon.js, kartu.js, halaman-dana.js, halaman-aset.js, halaman-atur.js,
  demo.js, app.js, i18n.js, index.html, styles.css, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.32.0.

## 1.34.3 (6 Des 2026), website saja
- Anggaran: judul dan tabel ringkasan kini selalu tampil, tanpa panah di judul. Yang dilipat hanya daftar
  kategori (Belanja, Top up, dan seterusnya), lewat tombol biru "Lihat Rincian" / "Sembunyikan Rincian" di
  tengah (sama seperti di bagian lain); awalnya tertutup, geraknya mulus, pilihannya diingat per perangkat.
- Grafik, Pengeluaran per Kategori: Lihat Rincian kini membuka dan menutup dengan gerak mulus.
- File berubah dibanding 1.34.2: grafik.js, anggaran.js, halaman-beranda.js, styles.css, sw.js, util.js, panduan.js,
  PDF panduan. README. Apps Script tetap 1.32.0.

## 1.34.2 (6 Des 2026), website saja
- Anggaran: seluruh isinya (ringkasan dan tiap kategori) bisa dilipat dengan panah di header; awalnya tertutup,
  jadi hanya judulnya yang tampil. Pilihan terbuka atau tertutup diingat per perangkat.
- File berubah dibanding 1.34.1: anggaran.js, halaman-beranda.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script tetap 1.32.0.

## 1.34.1 (6 Des 2026), website saja
- Dana: keterangan top up kembali di luar bagian Dompet Digital, dan kini menyebut kartu elektronik juga
  ("dompet digital atau kartu elektronik yang dipakai").
- File berubah dibanding 1.34.0: halaman-dana.js, i18n.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script tetap 1.32.0.

## 1.34.0 (6 Des 2026), website dan Apps Script 1.32.0
- Ikon kategori buatan sendiri: di Pengaturan, Kategori, pilih dari 267 ikon (Lucide, lisensi ISC), dengan pencarian.
  Ikon tersimpan di server (Apps Script 1.32.0, file Code saja).
- Keypad lebih berkedalaman dengan bingkai biru neon.
- Animasi lipat mulus: bagian Dana dan Aset, Filter, Tampilkan Tabel, kotak Mata Uang Asing, dan semua "tampilkan semua".
- Riwayat: nominal lebih bernuansa neon dan huruf lebih tebal sedikit (600).
- Nomor rekening selalu satu baris; labelnya yang dipendekkan.
- File berubah dibanding 1.33.1: server/Code.gs, ikonpak.js (baru), styles.css, kategori.js, halaman-atur.js,
  halaman-beranda.js, halaman-grafik.js, form-transaksi.js, ui.js, app.js, i18n.js, index.html, sw.js, util.js, panduan.js, PDF panduan.
  README.

## 1.33.1 (6 Des 2026), website saja
- Riwayat: nominal berwarna sesuai jenisnya (pemasukan hijau, pengeluaran merah lembut, pindah dana kuning) dan hurufnya
  lebih tipis.
- File berubah dibanding 1.33.0: styles.css, app.js, i18n.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script tetap 1.31.0.

## 1.33.0 (6 Des 2026), website saja
- Desain Berlapis: kolom isian cekung, tombol dan pilihan lebih menonjol, pilihan aktif tetap berbingkai biru.
- Form transaksi dan Tambah Aset: biaya, tanggal, dan saran simbol tersusun rata dan sama lebar.
  Tombol Transfer dan Import Statement di kartu Dana sama lebar.
- Nomor rekening dan 4 digit terakhir jadi satu baris kecil dengan ikon salin.
- Dana dan Aset: tiap bagian bisa dilipat dengan panah (jumlah sumber di sebelahnya, tanpa saldo). Terbuka atau tertutup
  diingat per perangkat.
- Biaya cepat tambahan: di Pengaturan, Pencatatan, isi nominal biaya admin lain (paling banyak 4, di perangkat ini);
  tampil bersama 1.000, 2.500, 6.500 di form transaksi. Sumber dan kategori tetap bisa digeser kiri-kanan agar form satu layar.
- Log Notifikasi: ada tombol mata untuk membuka atau menutup sensor langsung di lembarnya.
- Charts: urutan bagian bisa diatur lewat Atur urutan, ikut ke semua perangkat.
- Pop-up "Aplikasimu Sudah Diperbarui" setiap versi website baru: yang baru per halaman (Beranda, Dana, Aset, dan seterusnya),
  atau "Perbaikan bug dan peningkatan." untuk rilis perbaikan. Tampil sekali per versi di tiap perangkat.
- File berubah dibanding 1.32.1: styles.css, halaman-beranda.js, halaman-dana.js, halaman-aset.js, halaman-grafik.js,
  halaman-atur.js, form-transaksi.js, app.js, i18n.js, kartu.js, urutan.js, ui.js, sw.js, util.js, panduan.js, PDF panduan. README. Apps Script tetap 1.31.0.

## 1.32.1 (6 Des 2026), website saja
- Dana: tiap jenis sumber punya bagian sendiri. "Tunai, Tabungan & Lainnya" dipecah menjadi Tunai,
  Celengan / Tabungan, Deposito, Investasi, dan Lainnya; urutannya masing-masing bisa diatur.
- File berubah dibanding 1.32.0: halaman-dana.js, i18n.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script tetap 1.31.0.

## 1.32.0 (6 Des 2026), website saja
- Dana: bank dan dompet digital jadi bagian terpisah (juga "Tunai, Tabungan & Lainnya").
- Atur urutan: urutan bagian bisa diubah (Bank, Dompet Digital, Lainnya, Kartu e-money, Kartu Kredit & Paylater),
  selain urutan isi tiap bagian.
- Aset: di Atur urutan, Pantauan bisa dipindah di antara kelompok aset.
- File berubah dibanding 1.31.0: halaman-dana.js, halaman-aset.js, i18n.js, sw.js, util.js, panduan.js, PDF panduan.
  README. Apps Script tetap 1.31.0.

## 1.31.0 (6 Des 2026), website dan Apps Script
- Dompet digital: "transaksi masuk" dicatat sebagai pemasukan, "transaksi keluar" sebagai pengeluaran.
- Kata "transaksi" saja (dengan nominal) tetap dicatat sebagai pengeluaran dan Perlu Dicek.
- File berubah dibanding 1.30.3: server/Parser.gs, server/Code.gs; app.js, i18n.js, sw.js, util.js, panduan.js,
  PDF panduan. README.

## 1.30.3 (6 Des 2026), website saja
- Ubah: ikon unggahan tampil tanpa bingkai putih; PNG transparan tetap transparan.
- PNG yang terlalu besar sekarang diperkecil ukurannya, bukan diubah menjadi JPEG berlatar putih.
- File berubah dibanding 1.30.2: ikon.js, styles.css, i18n.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script tetap 1.30.0.

## 1.30.2 (6 Des 2026), website saja
- Ubah: bagian ikon (Unggah, Ganti, dan Hapus ikon) dipindah ke paling bawah di layar sumber dana dan aset.
- File berubah dibanding 1.30.1: halaman-dana.js, halaman-aset.js, sw.js, util.js, panduan.js, PDF panduan.
  README. Apps Script tetap 1.30.0.

## 1.30.1 (6 Des 2026), website saja
- Baru: jendela Update Apps Script menampilkan "Yang baru di versi ...": sampai 4 fitur utama yang belum ada
  di server pengguna. Kalau tidak ada fitur baru, tampil "Perbaikan bug dan peningkatan."
- File berubah dibanding 1.30.0: app.js, i18n.js, styles.css, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script tetap 1.30.0.

## 1.30.0 (6 Des 2026), website dan Apps Script
- Baru: ikon unggahan sendiri untuk tiap sumber dana dan aset (juga tampil di pantauan dan Atur urutan).
  Gambar diperkecil di perangkat, disimpan di lembar "Ikon" pada spreadsheet pemilik, dan ikut di semua
  perangkat serta cadangan. Maksimal 80 ikon. Tombol "Hapus ikon" mengembalikan ikon bawaan.
- File berubah dibanding 1.29.0: server/Code.gs; ikon.js (baru), app tampilan: halaman-dana.js, halaman-aset.js,
  kartu.js, urutan.js, store.js, i18n.js, styles.css, index.html, sw.js, util.js, panduan.js, PDF panduan. README.

## 1.29.0 (6 Des 2026), website saja
- Baru: kartu kredit dan paylater punya isian "Limit tersedia saat ini". Isi salah satu saja, terpakai atau
  tersedia; yang lain dihitung dari limit. Bisa saat menambah sumber maupun menyesuaikan.
- Kalau angkanya berbeda dari catatan, muncul layar penyesuaian (terpakai di catatan, terpakai sebenarnya,
  selisih) dengan pilihan simpan sebagai penyesuaian atau catat sebagai transaksi.
- File berubah dibanding 1.28.0: halaman-dana.js, i18n.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script tetap 1.28.0.

## 1.28.0 (6 Des 2026), website dan Apps Script
- Baru: kalau debit rekening bank dan top up dompet digital masuk berdekatan (3 menit) dan selisihnya
  Rp1.000, keduanya dicatat sebagai satu Pindah Dana dengan biaya admin Rp1.000. Contoh: myBCA terdebit
  Rp1.500 dan GoPay top up Rp500. Urutan notifikasinya bebas.
- Kalau nominalnya sama persis, keduanya juga digabung (biaya 0), tetapi diminta dicek.
- Transaksi yang sudah tercatat sebelum server diperbarui tidak diubah.
- File berubah dibanding 1.27.1: server/Code.gs; i18n.js, sw.js, util.js, panduan.js, PDF panduan. README.

## 1.27.1 (6 Des 2026), website saja
- Ubah: di Log Notifikasi, tombolnya jadi "Tambah transaksi" dan "Tambah pengingat", berdampingan dalam satu
  baris (kiri dan kanan). Notifikasi yang transaksinya sudah ada menampilkan "Koreksi transaksi" di kiri.
- File berubah dibanding 1.27.0: halaman-atur.js, i18n.js, styles.css, sw.js, util.js, panduan.js, PDF panduan.
  README. Apps Script tetap 1.25.0.

## 1.27.0 (6 Des 2026), website saja
- Baru: di Pengaturan, Log Notifikasi, tiap notifikasi punya tombol "Tambah sebagai pengingat"; judul,
  perkiraan biaya, dan catatannya terisi dari teks.
- File berubah dibanding 1.26.1: halaman-atur.js, form-pengingat.js, i18n.js, sw.js, util.js, panduan.js,
  PDF panduan. README. Apps Script tetap 1.25.0.

## 1.26.1 (6 Des 2026), website saja
- Koreksi notifikasi dipindah dari Developer Mode ke Pengaturan, Log Notifikasi: yang tercatat bisa
  langsung dikoreksi, yang diabaikan bisa ditambahkan sebagai transaksi.
- File berubah dibanding 1.26.0: halaman-atur.js, bantuan.js, i18n.js, styles.css, sw.js, util.js,
  panduan.js, PDF panduan. README. Apps Script tetap 1.25.0.

## 1.26.0 (6 Des 2026), website saja
- Baru: di Developer Mode tab Notifikasi, notifikasi yang diabaikan punya tombol "Tambah sebagai transaksi".
  Nominal, sumber, arah, dan waktunya terisi dari teks, lalu bisa diubah sebelum disimpan.
- File berubah dibanding 1.25.0: bantuan.js, i18n.js, styles.css, sw.js, util.js, panduan.js, PDF panduan.
  README. Apps Script tetap 1.25.0.

## 1.25.0 (6 Des 2026), website dan Apps Script 1.25.0
- Baru: catatan manual dan otomatis dengan sumber dan nominal sama dalam 30 menit: yang masuk belakangan
  ditandai Perlu Dicek, dengan keterangan kemungkinan dobel.
- Baru: pembayaran kartu kredit/paylater BCA dicatat sebagai pindah dana dari myBCA ke kartu BCA.
- Notifikasi cicilan BCA ("Installment spending") diabaikan.
- File berubah dibanding 1.24.2: web app.js, sw.js, util.js, i18n.js, form-transaksi.js, panduan.js, PDF panduan.
  README. Apps Script: Code.gs, Parser.gs.

## 1.24.2 (6 Des 2026), website dan Apps Script 1.24.2
- Dompet digital: "Budi transfer Rp..." dan "transferan dari ..." dicatat sebagai uang masuk,
  "transfer/transferan ke ..." sebagai uang keluar; "dana masuk" menambah; "dana keluar"
  dan "dipotong" mengurangi saldo. Top up dan pembayaran tetap menambah dan mengurangi seperti sebelumnya.
- File berubah dibanding 1.24.1: web app.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script: Code.gs, Parser.gs.

## 1.24.1 (6 Des 2026), website dan Apps Script 1.24.1
- Dompet digital: "terima", "dapat transferan/kiriman", dan "transfer ke kamu" dicatat sebagai uang masuk;
  "transfer/transferan" lainnya sebagai uang keluar.
- File berubah dibanding 1.24.0: web app.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script: Code.gs, Parser.gs.

## 1.24.0 (6 Des 2026), website dan Apps Script 1.24.0
- Baru: notifikasi SPayLater dari aplikasi Shopee. Pembelian dicatat sebagai pengeluaran di SPayLater,
  pembayaran tagihan sebagai pindah dana ke SPayLater. Tanpa nominal: Perlu Dicek, diisi sendiri.
- File berubah dibanding 1.23.0: web app.js, sw.js, util.js, i18n.js, panduan.js, PDF panduan. README.
  Apps Script: Code.gs, Parser.gs.

## 1.23.0 (6 Des 2026), website dan Apps Script 1.23.0
- Baru: pembayaran tagihan Tokopedia Card tercatat sebagai Pindah Dana ke kartu, Perlu Dicek, dengan
  nominal dan sumber dana yang kamu isi sendiri. Daftar dan notifikasinya menampilkan "Isi nominal".
- File berubah dibanding 1.22.5: web app.js, sw.js, util.js, i18n.js, halaman-beranda.js, halaman-notif.js,
  panduan.js, PDF panduan. README. Apps Script: Code.gs, Parser.gs, Push.gs.

## 1.22.5 (6 Des 2026), website dan Apps Script 1.22.5
- Baru: notifikasi transaksi kartu kredit Tokopedia Card masuk ke sumber kartu kreditnya (app `Tokopedia`).
  Notifikasi Tokopedia di luar kartu diabaikan supaya tidak tercatat dobel.
- Nama merchant GoPay tidak lagi ikut membawa "pake Gopay".
- Nomor kartu yang sudah disamarkan sebagian di notifikasi disimpan hanya 4 angka terakhir.
- File berubah dibanding 1.22.4: web app.js, sw.js, util.js, panduan.js, PDF panduan. README.
  Apps Script: Code.gs, Parser.gs.

## 1.22.4 (6 Des 2026), website dan Apps Script 1.22.4
- Diperbaiki: notifikasi Livin' "Dana Rp... masuk ke rek. / didebit dari rek. ... Login ke Livin' by Mandiri
  untuk cek Mutasi Transaksi" sebelumnya diabaikan karena kata "Login" dianggap peringatan keamanan.
- Kata "didebit" dikenali sebagai pengeluaran.
- File berubah dibanding 1.22.3: web app.js, sw.js, util.js, panduan.js, PDF panduan. Apps Script: Code.gs, Parser.gs.

## 1.22.3 (6 Des 2026), website dan Apps Script 1.22.3
- Diperbaiki: notifikasi myBCA "You spent ... at Admin Fee / Shopping" dan "You earned/received ..." sebelumnya
  diabaikan sebagai tidak dikenali. Biaya admin dicatat berkategori Biaya; kategori myBCA ikut dipakai.
- Koreksi pada satu "Account Transfer" tidak lagi diterapkan ke semua transfer berikutnya.
- README iPhone mengikuti nama menu iOS 27: variabel Notification dan Confirm Before Run.
- File berubah dibanding 1.22.2: web app.js, sw.js, util.js, panduan.js, PDF panduan. Apps Script: Code.gs, Parser.gs.

## 1.22.2 (6 Des 2026), website saja
- Diperbaiki: screenshot e-Statement Mandiri yang tulisan "ini adalah batas akhir transaksi" menempel
  di bawah tabel gagal dibaca, karena OCR menaruh kolom angkanya sesudah tulisan itu dan ikut terpotong.
- Ringkasan saldo yang terbaca sesudah tabel tetap dikenali; judul transfer menempel ke baris yang benar.
- File berubah dibanding 1.22.1: mutasi.js, sw.js, util.js, PDF panduan. Apps Script tetap 1.21.0.

## 1.22.1 (5 Des 2026), website saja
- Diperbaiki: screenshot e-Statement Mandiri sering gagal dikenali. Nominal dan arah baris kini
  dipastikan dari saldo berjalan, tahan terhadap berbagai susunan teks OCR, halaman 2, dan baris Rp0.
- Halaman yang bukan terakhir tidak lagi menyetel saldo per akhir periode.
- Gambar dikirim ke OCR dengan resolusi lebih tinggi.
- File berubah dibanding 1.22.0: mutasi.js, panduan.js, sw.js, util.js, PDF panduan. Apps Script tetap 1.21.0.

## 1.22.0 (5 Des 2026), website saja
- Baru: Impor Mutasi membaca screenshot daftar riwayat myBCA (Cashflow - Spending dan Earning) dan
  riwayat transaksi Livin' by Mandiri. Kategori myBCA ikut dipakai.
- Baris yang tanggalnya tidak terbaca bisa diisi di layar periksa.
- Bila gambar tidak terbaca, teks yang terbaca bisa dilihat (nomor panjang disamarkan).
- File berubah dibanding 1.21.4: mutasi.js, i18n.js, panduan.js, styles.css, sw.js, util.js, PDF
  panduan. Apps Script tetap 1.21.0.

## 1.21.4 (5 Des 2026), website saja
- Diubah: header kembali tembus pandang seperti sebelum 1.21.2 (warna padat tidak menghilangkan blur iOS).
- Di aplikasi layar utama iPhone, isi header turun sedikit (10 px) supaya tidak terlalu kena blur.
- File berubah dibanding 1.21.3: styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.21.0.

## 1.21.3 (5 Des 2026), website saja
- Diubah: posisi header dikembalikan seperti sebelum 1.21.2 (tidak diturunkan); warna padatnya tetap.
- File berubah dibanding 1.21.2: styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.21.0.

## 1.21.2 (5 Des 2026), website saja
- Diubah: header di semua halaman memakai warna padat (tidak tembus pandang) supaya iOS tidak
  mengaburkan bagian atasnya. Di aplikasi yang dipasang di layar utama iPhone, isi header juga turun 8 px.
- File berubah dibanding 1.21.1: styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.21.0.

## 1.21.1 (5 Des 2026), website saja
- Diperbaiki: judul dan tombol kembali di halaman Notifikasi ikut tergeser ke atas saat digulir.
  Kini menempel di atas seperti di Pengaturan.
- File berubah dibanding 1.21.0: styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.21.0.

## 1.21.0 (5 Des 2026), website dan Apps Script 1.21.0
- Baru: Atur Urutan di Dana (sumber dana, kartu e-money, kartu kredit) dan Aset (kelompok, aset,
  pantauan harga), dengan seret atau tombol naik dan turun, serta Kembalikan Urutan Awal.
- Urutan sumber dana ikut dipakai di semua daftar pilihan sumber; Beranda mengikuti urutan aset.
- Urutan tersimpan di server dan ikut cadangan Excel. Sebelum Code.gs diperbarui, urutan sumber dana
  dan aset tersimpan di perangkat itu saja.
- File berubah dibanding 1.20.0: web urutan.js (baru), app.js, halaman-aset.js, halaman-dana.js,
  i18n.js, index.html, kategori.js, panduan.js, store.js, styles.css, sw.js, util.js, PDF panduan.
  Apps Script: Code.gs.

## 1.20.0 (5 Des 2026), website dan Apps Script 1.20.0
- Baru: isian awal 4 langkah. Wajib: nama panggilan, tanggal lahir, negara, mata uang utama. Boleh
  dilewati: gaji tetap atau tidak tetap, tanggal gajian (atau Tidak tentu), sumber dana yang dipakai,
  dan sampai 3 target keuangan.
- Baru: ringkasan mingguan Minggu 19.00 dengan skor, grafik 7 hari, sampai 3 saran, dan kartu target.
  Dihitung aturan sendiri di Apps Script, tanpa layanan AI luar; notifikasi tanpa nominal; bisa dimatikan.
- Baru: Pengaturan, Profil: Ubah Data Awal dan Atur Target.
- Sisa Aman dihitung sampai akhir bulan bila tanggal gajian Tidak tentu.
- Diperbaiki: cadangan Excel kini ikut membawa anggaran, gaji, tanggal gajian, jenis aset sendiri, dan target.
- File berubah dibanding 1.19.0: web awal.js (baru), mingguan.js (baru), anggaran.js, app.js, demo.js,
  halaman-atur.js, halaman-notif.js, i18n.js, index.html, kategori.js, lokasi.js, panduan.js, store.js,
  styles.css, sw.js, ui.js, util.js, PDF panduan. Apps Script: Code.gs, Pengingat.gs, Mingguan.gs (baru).

## 1.19.0 (5 Des 2026), website saja
- Developer Mode, tab Alat: Simulasi Tanggal (hanya di Mode Demo), Kesehatan Server, Antrean Belum Terkirim,
  Pemakaian Penyimpanan, dan Paksa Perbarui Aplikasi (hanya perangkat itu, data tidak dihapus).
- Alat dibuat buka-tutup supaya ringkas.
- File berubah dibanding 1.18.1: web alatdev.js (baru), bantuan.js, i18n.js, index.html, panduan.js,
  splash.js, styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.16.1.

## 1.18.1 (5 Des 2026), website saja
- Desain ulang jam transaksi: kini kecil di kanan, di bawah nominal. Keterangan biaya turun ke baris sendiri,
  jadi nama sumber dan kategori tidak lagi terdesak.
- Diperbaiki: toggle Ingatkan Kalau Tidak Ada Transaksi menjorok ke dalam dibanding dua toggle di bawahnya.
- File berubah dibanding 1.18.0: web halaman-beranda.js, styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.16.1.

## 1.18.0 (5 Des 2026), website saja
- Baru: Mode Demo di Mode Developer, tab Alat. Data contoh disimpan terpisah dari data asli; tambah, ubah,
  dan hapus tetap bisa; tidak ada yang dikirim ke Google Sheet; dibuang saat dimatikan.
- Baru: jam tiap transaksi tampil kecil di riwayat. Excel: kolom Jam dan kolom baru Dicatat Pada.
- Diperbaiki: tombol ganti passcode developer tidak lagi menempel di semua tab; kini di tab Alat bersama
  Simulasi Lokasi.
- Diperbaiki: judul Mode Developer tertukar dengan Perangkat Terhubung.
- Insight di Beranda membuka dan menutup dengan animasi memanjang dan memendek.
- File berubah dibanding 1.17.1: web demo.js (baru), app.js, bantuan.js, excel.js, halaman-atur.js,
  halaman-beranda.js, i18n.js, index.html, kunci.js, lampiran.js, notifikasi.js, panduan.js, store.js,
  styles.css, sw.js, tema.js, util.js, PDF panduan. Apps Script tetap 1.16.1.

## 1.17.1 (5 Des 2026), website saja
- Diperbaiki: animasi masuk dan keluar Pengaturan serta Notifikasi patah di bagian atas dan bawah. Bilah
  atas dan menu bawah kini ikut berganti bersama halaman di sana.
- File berubah dibanding 1.17.0: web app.js, styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.16.1.

## 1.17.0 (5 Des 2026), website saja
- Pindah halaman lebih halus, mengikuti pola aplikasi besar: antar menu bawah cukup memudar cepat;
  Pengaturan, Riwayat, dan Notifikasi bergeser sedikit. Bilah atas dan menu bawah diam.
- Penanda menu bawah mekar lembut di tab yang dipilih.
- Lembar bawah bisa ditutup dengan menarik bagian atasnya ke bawah, dan turun dengan halus saat ditutup.
- Kurangi Gerakan di HP mematikan semua animasi.
- File berubah dibanding 1.16.4: web app.js, ui.js, styles.css, panduan.js, sw.js, util.js, PDF panduan.
  Apps Script tetap 1.16.1.

## 1.16.4 (5 Des 2026), website saja
- Insight di Beranda: tombol Lihat Semua pindah ke kanan judul, dan rinciannya memanjang di dalam kartu
  yang sama (sebelumnya tombol terpisah dan kartu kedua).
- File berubah dibanding 1.16.3: web halaman-beranda.js, i18n.js, panduan.js, styles.css, sw.js, util.js,
  PDF panduan. Apps Script tetap 1.16.1.

## 1.16.3 (5 Des 2026), website saja
- Pilihan file jadi tiga: Kamera (langsung memotret), Foto (galeri), dan Dokumen PDF. Berlaku di pindai
  struk, lampiran bukti, dan impor mutasi. Di komputer hanya Foto dan Dokumen.
- Diperbaiki: tulisan "null" di lembar Impor Mutasi Bank (juga di lembar panduan pemasangan), dan garis
  kosong di bawah lembar impor.
- File berubah dibanding 1.16.2: web app.js, foto.js, i18n.js, kategori.js, lampiran.js, mutasi.js, panduan.js,
  styles.css, sw.js, ui.js, util.js, PDF panduan. Apps Script tetap 1.16.1.

## 1.16.2 (5 Des 2026), website saja
- Beranda diringkas: Kategori Teratas dihapus (sudah ada di donat Grafik); Insight hanya menampilkan
  perbandingan dengan periode lalu, sisanya lewat Lihat Insight; pengingat dan transaksi terbaru 3 baris.
- Kotak Perlu Perhatian menggabungkan pengingat terlewat, transaksi perlu dicek, dan peringatan anggaran.
- Rata-rata Pengeluaran per Bulan pindah ke paling bawah Grafik dan diringkas; dasar hitungan serta bulan
  tertinggi dan terendah lewat Lihat Rincian.
- File berubah dibanding 1.16.1: web anggaran.js, halaman-beranda.js, halaman-grafik.js, i18n.js,
  panduan.js, styles.css, sw.js, util.js, PDF panduan. Apps Script tetap 1.16.1.

## 1.16.1 (5 Des 2026), website dan server
- Rencana anggaran dari gaji: isi gaji bulanan, bagi per kategori, tampil total dianggarkan, sisa yang belum
  dibagi, persen dari gaji, dan yang terpakai bulan ini.
- Jatah "Lain-lain" untuk semua kategori yang tidak punya anggaran sendiri.
- Indikator anggaran berlabel: Mendekati batas (kuning, 80%), Habis atau Terlampaui (merah).
- Kategori baru (mis. Mobil) bisa dibuat langsung dari layar Atur Anggaran (batas 4 kategori sendiri).
- File berubah dibanding 1.16.0: web anggaran.js, halaman-notif.js, i18n.js, panduan.js, store.js, styles.css,
  sw.js, util.js, PDF panduan; server Code.gs, Push.gs.

## 1.16.0 (5 Des 2026), website dan server
- Sisa Aman Dibelanjakan di Beranda: saldo siap pakai (bank, e-wallet, tunai) dikurangi tagihan pengingat
  sampai gajian berikutnya, dibagi per hari. Tanggal gajian (awal 25) dan sumber yang dihitung bisa diubah.
- Anggaran per kategori per bulan kalender: bar di halaman Grafik, persen di tengah donat, pemberitahuan di
  Beranda, dan notifikasi tanpa nominal saat 80% dan 100%.
- Pilihan Tambahan di Pengaturan, Pencatatan: kategori pengeluaran (4), pemasukan (3), pindah dana (2),
  dan jenis aset (3). Pilihan lama yang sudah melebihi batas tidak dihapus.
- File berubah dibanding 1.15.0: web anggaran.js (baru), app.js, excel.js, grafik.js, halaman-aset.js,
  halaman-atur.js, halaman-beranda.js, halaman-grafik.js, halaman-notif.js, i18n.js, index.html,
  kategori.js, panduan.js, store.js, styles.css, sw.js, util.js, PDF panduan; server Code.gs, Aset.gs,
  Pengingat.gs, Push.gs.

## 1.15.0 (5 Des 2026), website dan server
- Bukan Saya? Amankan Akun: kode rahasia diganti, lalu setiap perangkat yang tersisa diminta kode 6 digit
  dari email, masing-masing satu kode sekali pakai. Data di perangkat itu tetap. Perangkat ini langsung
  menampilkan layar verifikasi. Perangkat yang dikeluarkan tetap ter-logout.
- Daftar perangkat menandai yang masih Menunggu OTP dan bisa mengeluarkannya.
- Panduan: langkah membuat kode rahasia baru ditambahkan ke halaman Tentang, PDF, dan README.
- File berubah dibanding 1.14.2: web app.js, halaman-atur.js, i18n.js, panduan.js, store.js, sw.js, util.js,
  PDF panduan; server Code.gs, Pasang.gs.

## 1.14.2 (5 Des 2026), website saja
- Halaman Grafik lebih ringkas: daftar kategori di bawah donat disembunyikan, buka lewat Lihat Rincian.
  Tombol tabel kategori dihapus karena isinya sama.
- File berubah dibanding 1.14.1: web grafik.js, halaman-grafik.js, i18n.js, panduan.js, styles.css, sw.js,
  util.js, PDF panduan.

## 1.14.1 (5 Des 2026), website saja
- Warna donat kategori dibuat kalem, bernuansa biru, teal, dan ungu lembut; cincinnya sedikit lebih ramping.
- File berubah dibanding 1.14.0: web grafik.js, styles.css, sw.js, util.js, PDF panduan.

## 1.14.0 (5 Des 2026), website saja
- Pengeluaran per Kategori di halaman Grafik berbentuk donat: ketuk irisan untuk persen, nama, dan
  nominal di tengah; ikon kategori menempel di cincin; daftar di bawahnya sewarna.
- Semua fitur scan foto kini juga menerima PDF.
- File berubah dibanding 1.13.0: web foto.js, grafik.js, halaman-grafik.js, i18n.js, mutasi.js, panduan.js,
  styles.css, sw.js, util.js, PDF panduan. Apps Script tidak berubah.

## 1.13.0 (5 Des 2026), website dan server
- Daftar perangkat terhubung di Pengaturan, Keamanan & Privasi. Mengeluarkan perangkat memutus akses dan
  notifikasinya seketika, salinan data di sana dihapus saat tersambung, dan pemilik menerima email
  konfirmasi.
- Bukan Saya? Amankan Akun: semua perangkat keluar dan kode rahasia diganti; data tetap.
- File berubah dibanding 1.12.0: web app.js, halaman-atur.js, i18n.js, notifikasi.js, panduan.js, store.js,
  styles.css, sw.js, util.js, PDF panduan; server Code.gs, Pasang.gs, Push.gs.

## 1.12.0 (5 Des 2026), website dan server
- Transaksi dan pengingat boleh memakai mata uang yang berbeda dari sumber dana: isi salah satu
  nominal, yang lain mengikuti kurs, dan kursnya ditampilkan.
- Tag Konversi Otomatis bila yang diisi nominal asing; AROES minta nominal terdebit dikoreksi.
- Autodebit beda mata uang kini dikonversi dan ditandai untuk dicek (ditahan hanya bila kurs belum ada).
- File berubah dibanding 1.11.0: web form-pengingat.js, form-transaksi.js, halaman-beranda.js, i18n.js,
  kurs.js, panduan.js, styles.css, sw.js, util.js, PDF panduan; server Code.gs, Pengingat.gs.

## 1.11.0 (5 Des 2026), website dan server
- Impor mutasi bulanan myBCA (Rekening Tahapan, PDF) dan Livin' by Mandiri (e-Statement PDF atau
  screenshot): pratinjau, cek saldo awal + masuk - keluar = akhir, tandai yang sudah tercatat, pilih
  kategori atau pindah dana, saldo bisa disamakan dengan saldo akhir (selisih jadi penyesuaian).
- PDF dibaca di perangkat memakai pdf.js (Apache 2.0, file pdfjs.js dan pdfjs-worker.js).
- File berubah dibanding 1.10.0: web mutasi.js (baru), pdfjs.js (baru), pdfjs-worker.js (baru),
  index.html, halaman-dana.js, i18n.js, panduan.js, store.js, styles.css, sw.js, util.js, PDF panduan;
  server Code.gs.

## 1.10.0 (5 Des 2026), website dan server
- Penyesuaian saldo: selisih saat mengisi ulang saldo ditampilkan, lalu disimpan sebagai riwayat
  Penyesuaian (bukan pemasukan/pengeluaran) atau dicatat sebagai transaksi.
- Cocokkan saldo awal bulan: satu notifikasi gabungan tanggal 1, diulang tanggal 4; daftar dengan tombol
  Sudah Cocok / Perbarui Saldo; bisa dimatikan per sumber atau seluruhnya.
- Perbaikan: impor cadangan tidak lagi menolak baris notifikasi jenis baru.
- File berubah dibanding 1.9.0: web app.js, halaman-atur.js, halaman-dana.js, halaman-notif.js, i18n.js,
  panduan.js, store.js, styles.css, sw.js, util.js, PDF panduan; server Code.gs, Pengingat.gs, Push.gs.

## 1.9.0 (5 Des 2026), website dan server
- Pengingat sumber dana yang diam: diaktifkan per sumber, jarak hari bebas (bawaan 7), push tanpa nominal
  dan masuk daftar notifikasi, diulang tiap siklus. Hanya untuk sumber yang dipakai dan nilainya bukan 0.
- Pengaturan, Keamanan & Privasi: Matikan Sensor Nominal Permanen (per perangkat).
- Tombol Tambah pengingat kini sewarna dengan tombol tambah di halaman Dana dan Aset.
- Judul, menu, dan tombol di aplikasi memakai huruf kapital sesuai kaidah (misalnya Mata Uang & Lokasi).
- File berubah dibanding 1.8.8: web app.js, halaman-atur.js, halaman-dana.js, halaman-notif.js,
  halaman-pengingat.js, i18n.js, panduan.js, store.js, styles.css, sw.js, ui.js, util.js,
  panduan-aroes-id.pdf, aroes-guide-en.pdf; server Code.gs, Pengingat.gs, Push.gs.

## 1.8.8 (5 Des 2026), hanya website
- Pengaturan dibagi 8 kategori (Profil, Tampilan & bahasa, Mata uang & lokasi, Keamanan & privasi,
  Pencatatan, Notifikasi & kalender, Data & cadangan, Bantuan & tentang); tiap kategori punya halaman sendiri.
- Pop-up update Apps Script bisa dibuka lagi dari Pengaturan. Banner di atas kembali hanya untuk server
  di bawah 1.4.0.
- File berubah dibanding 1.8.7: web app.js, halaman-atur.js, i18n.js, panduan.js, styles.css, sw.js,
  util.js, panduan-aroes-id.pdf, aroes-guide-en.pdf. Server tetap 1.8.5.

## 1.8.7 (5 Des 2026), hanya website
- Bila Apps Script pengguna lebih lama dari 1.8.5, muncul panel berisi langkah memperbarui dan tombol
  salin/buka tautan tiap file (paling sering sekali sehari; banner di atas membukanya lagi).
- File berubah dibanding 1.8.6: web app.js, i18n.js, panduan.js, styles.css, sw.js, util.js,
  panduan-aroes-id.pdf, aroes-guide-en.pdf. Server tetap 1.8.5.

## 1.8.6 (5 Des 2026), hanya website
- Sumber dana bawaan (myBCA, e-wallet, Tunai, dan lainnya) tidak lagi tampil sebelum dipakai: pemasangan
  baru mulai kosong. Yang punya saldo, nomor, atau catatan tetap ada. Mengetik namanya di Tambah sumber
  atau menerima notifikasinya memunculkannya lagi.
- Keterangan waktu kurs dipersingkat menjadi "Per ..." (Inggris: "As of ...") dan rata kanan.
- File berubah dibanding 1.8.5: web kategori.js, halaman-dana.js, i18n.js, panduan.js, styles.css, sw.js,
  util.js, panduan-aroes-id.pdf, aroes-guide-en.pdf. Server tidak berubah.

## 1.8.5 (5 Des 2026), website dan Apps Script
- Pengingat: "Tandai selesai" dengan jadwal berikutnya sekarang memasukkan jadwal itu ke Selesai dan
  membuat salinan Belum selesai bertanggal baru. Lampiran ditanyakan dulu. Riwayat tetap tersambung.
- Di luar negeri: di bawah kurs ada keterangan kapan kurs diperbarui; sinkron manual ikut memintanya.
- HP hanya tegak: Android terpasang dikunci portrait; di iPhone/browser layar miring ditutup pesan.
- File berubah dibanding 1.8.4: server Code.gs, Pengingat.gs; web form-pengingat.js, halaman-pengingat.js,
  store.js, lokasi.js, app.js, tema.js, i18n.js, panduan.js, styles.css, manifest.webmanifest, sw.js,
  util.js, panduan-aroes-id.pdf, aroes-guide-en.pdf.

## 1.8.4 (5 Des 2026), hanya website
- Dana: bagian "Tambah sumber dana" pindah dari bawah halaman ke panel sendiri, dibuka lewat tombol
  "Tambah sumber" di kanan atas.
- Tarik dari atas ke bawah sekarang hanya menyinkronkan data. Muat ulang halaman bawaan Android
  dimatikan, jadi aplikasi tidak terkunci lagi karenanya.
- Tombol "Pindah dana" pindah dari kanan atas ke dalam kartu Total dana.
- Setelah jenis dipilih, isiannya langsung muncul: saldo saat ini (bisa dari screenshot) dan nomor
  rekening, HP, atau 4 angka kartu sesuai jenis; kartu kredit/paylater: limit, limit terpakai, 4 angka.
  Semuanya opsional.
- File berubah dibanding 1.8.3: web halaman-dana.js, foto.js, kategori.js, i18n.js, panduan.js,
  styles.css, app.js, sw.js, util.js, panduan-aroes-id.pdf, aroes-guide-en.pdf. Server tidak berubah.

## 1.8.3 (5 Des 2026), hanya website
- Mode developer meminta passcode 6 digit setiap kali dibuka (jeda 1 menit setelah 5 kali salah) dan
  passcodenya bisa diganti per perangkat.
- Beranda: baris lokasi dan kurs di luar negeri tampil sebagai tulisan saja, tanpa latar card.
- Layar awal (sebelum tersambung): tombol "Baru pertama kali? Cara pasang dan masuk" membuka tutorial
  bertahap: yang disiapkan, tombol buka/salin template, langkah di laptop, sambung di HP sesuai
  perangkat, kode email dan passcode, serta penanganan masalah. Indonesia dan Inggris.
- Tutorial diawali pernyataan: akun Google dan database milik pengguna sendiri; pengembang tidak
  menyimpan datanya (kecuali pesan yang dikirim sendiri lewat Hubungi kami).
- Tutorial punya jalan "HP saja" (tanpa laptop, lewat browser tampilan desktop; bawaan di HP) dan
  "Pakai laptop", plus cara cadangan bila menu AROES tidak muncul.
- Panduan PDF mendapat halaman "Cara pasang dan masuk".
- File berubah dibanding 1.8.2: web app.js, bantuan.js, i18n.js, panduan.js, styles.css, sw.js, util.js,
  panduan-aroes-id.pdf, aroes-guide-en.pdf. Server tidak berubah.

## 1.8.2 (5 Des 2026), website dan Apps Script
- iPhone/iPad (AROES di Layar Utama): tautan halaman web Tokopedia dan Shopee terbuka di Safari,
  tidak lagi sebagai lembar di dalam AROES.
- Di luar negeri: perkiraan gabungan multi mata uang (saldo di Beranda dan Dana, juga pengeluaran
  mata uang lain di Beranda) disertai "setara dengan" mata uang setempat.
- Beranda: card kurs lokasi diringkas (negara di kiri, kurs di kanan), di bawah nama dan di atas tab.
- Dana, Tambah sumber dana: kotak e-money (dobel dengan tombol di atasnya) diganti jenis Deposito.
- Pengaturan punya "Panduan": Tentang AROES, penjelasan fitur, dan panduan PDF (Indonesia dan
  Inggris).
- File berubah dibanding 1.8.1: server Code.gs; web halaman-atur.js, halaman-beranda.js,
  halaman-dana.js, i18n.js, index.html, kartu.js, kategori.js, lokasi.js, panduan.js (baru),
  panduan-aroes-id.pdf (baru), aroes-guide-en.pdf (baru), perangkat.js, styles.css, sw.js, util.js.
- Memperbarui: website dulu, lalu tempel Code.gs dan deploy **New version** (setup tidak perlu). Tanpa
  itu semua tetap jalan, hanya jenis Deposito yang belum bisa dipakai.

## 1.8.1 (5 Des 2026), website dan Apps Script
- Setiap perangkat baru harus memasukkan kode 6 digit dari email pemilik server, baik lewat kode
  sambung maupun isian manual. Pemilik mendapat email saat ada perangkat baru tersambung.
- Kode rahasia saja kini hanya cukup untuk mengirim notifikasi bank dan meminta kode masuk. Pintasan
  dan makro tidak perlu diubah.
- Perangkat yang sudah tersambung diminta verifikasi sekali; data dan antrean di HP tidak hilang.
- Fungsi editor baru: `keluarkanSemuaPerangkat`, `matikanVerifikasiPerangkat` (darurat),
  `hidupkanVerifikasiPerangkat`.
- E-money: semua kartu punya tombol Cek saldo, Update saldo, dan Top up. Beranda hanya menampilkan
  saldo; tombolnya pindah ke bagian Kartu e-money di menu Dana (juga di layar kunci).
- Animasi pembuka hanya muncul sesudah AROES ditinggal 2 menit atau lebih, baik saat kembali maupun
  saat dibuka lagi.
- File berubah dibanding 1.8.0: server Code.gs, Pasang.gs; web app.js, halaman-atur.js,
  halaman-dana.js, i18n.js, kartu.js, kunci.js, lampiran.js, splash.js, store.js, styles.css, sw.js,
  ui.js, util.js.
- Urutan memperbarui: **website dulu**, lalu tempel Code.gs dan Pasang.gs, jalankan `setup` sekali,
  deploy **New version**, buka AROES dan ketuk **Verifikasi sekarang**.

## 1.8.0 (5 Des 2026), website dan Apps Script
- Pasang lewat salin template: menu **AROES** di spreadsheet (1. Pasang, 2. Sambungkan HP), tanpa
  menempel file satu per satu.
- Sambung dengan kode sekali pakai (30 menit) lewat QR, tautan, atau tempel, tanpa mengetik alamat
  server dan kode rahasia. Tautan tidak pernah menyambungkan sendiri. Di Safari iPhone muncul langkah
  salin lalu pasang ke layar utama.
- Salinan spreadsheet yang sudah dipasang otomatis mendapat kode rahasia baru.
- File berubah dibanding 1.7.0: server Code.gs, Pasang.gs (baru); web app.js, i18n.js, store.js,
  styles.css, sw.js, util.js.
- Memperbarui pemasangan lama: tempel file yang berubah, jalankan `setup` sekali dari editor (supaya
  izin baru bisa disetujui; kode rahasia tidak berubah), lalu deploy **New version**.

## 1.7.0 (5 Des 2026), website dan Apps Script
- Pengingat punya kategori terkait: Dana, Aset, atau Lainnya. Beranda menampilkan satu daftar berlabel
  dengan saringan. Autodebit selalu Dana.
- Transaksi yang dikaitkan ke pengingat menandainya selesai (sakelar menyala dari awal), dengan selisih
  dari perkiraan. Aset juga bisa dikaitkan ke pengingat Aset atau Lainnya.
- Pengingat berulang: tiap jadwal yang selesai atau dibatalkan tercatat sebagai riwayat sendiri;
  membatalkan bisa "jadwal ini saja" atau "hentikan rutinitas". Detail menampilkan total belanja semua
  jadwal. Mengubah nominal transaksi ikut memperbarui riwayat.
- Kartu pengingat lebih ringkas: tombol kecil, tombol lampiran, ikon WhatsApp (Font Awesome Free,
  CC BY 4.0), selesai berupa ikon centang. Detail pengingat punya tombol sensor.
- Detail sumber dana menampilkan selisih bulan ini.
- Kurs sesuai lokasi (opsional): "setara dengan" mata uang setempat dan kartu kurs kecil di Beranda.
  Catatan developer punya tab Simulasi negara.
- Tombol Shopee menuju halaman Uang Elektronik; tautan cadangan membuka aplikasinya.
- Cek saldo, top up, dan update kartu yang dibatalkan kembali ke detail kartu.
- Zoom tak sengaja dicegah (ketuk dua kali dan cubit). Foto lampiran diperbesar dengan sekali ketuk.
- Animasi pembuka tampil lagi saat kembali ke AROES, lalu halaman terakhir.
- Spreadsheet mendapat kolom baru: 1 di Pengingat, 3 di Riwayat Pengingat (dibuat sendiri).
- File berubah dibanding 1.6.0: server Code.gs, Kurs.gs, Pengingat.gs; web app.js, bantuan.js,
  excel.js, form-pengingat.js, form-transaksi.js, halaman-aset.js, halaman-atur.js, halaman-beranda.js,
  halaman-dana.js, halaman-pengingat.js, i18n.js, ikon-whatsapp.svg (baru), index.html, kartu.js,
  kunci.js, lampiran.js, lokasi.js (baru), pengingat-core.js, splash.js, store.js, styles.css, sw.js,
  ui.js, util.js.
- Dari server 1.3.0 langsung ke 1.7.0: tempel Code.gs, Kalender.gs, Kurs.gs, Pengingat.gs, dan Push.gs,
  lalu deploy sekali.

## 1.6.0 (5 Des 2026), website dan Apps Script
- Impor data di Pengaturan: memulihkan catatan dari file Excel hasil Ekspor, misalnya sesudah Hapus
  data. Hanya menambah yang belum ada, dengan verifikasi Face ID, passcode, atau kode email. Autodebit
  yang jatuh temponya sudah lewat ditahan untuk diperiksa.
- File ekspor kini berisi cadangan untuk Impor data. File ekspor dari versi sebelumnya tidak bisa diimpor.
- Pengingat punya lama acara: 30 menit, 1 jam, sepanjang hari, atau jam selesai sendiri. Ikut ke Google
  Calendar, Apple Calendar, file .ics, dan Excel.
- Jam pengingat ditulis 12 jam dengan AM/PM, dengan pemilih jam sendiri (jam, menit, AM/PM) apa pun
  format jam di HP. Jam transaksi dan notifikasi tetap 24 jam.
- Spreadsheet mendapat 1 kolom baru di sheet Pengingat (dibuat sendiri; setup tidak perlu).
- File berubah dibanding 1.5.0: server Code.gs, Kalender.gs, Pengingat.gs; web excel.js,
  form-pengingat.js, halaman-atur.js, halaman-pengingat.js, i18n.js, kalender.js, kunci.js,
  pengingat-core.js, store.js, styles.css, sw.js, ui.js, util.js.
- Dari server 1.3.0 langsung ke 1.6.0: tempel Code.gs, Kalender.gs, Pengingat.gs, dan Push.gs, lalu
  deploy sekali.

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
