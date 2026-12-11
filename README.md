# AROES: Keep Life in Flow

Aplikasi keuangan pribadi yang dipasang di layar utama HP: catat transaksi dalam hitungan detik, catat
otomatis dari notifikasi bank, baca foto struk, pengingat tagihan, aset, e-money, grafik, dan ekspor
Excel. Tampilannya tersedia dalam Bahasa Indonesia dan Inggris.

**Datamu milikmu sendiri.** Setiap orang memakai server dan database sendiri di akun Google miliknya
(Google Apps Script dan Google Sheet). Website-nya statis di GitHub Pages. Aplikasi ini tidak pernah
meminta password atau PIN mobile banking.

## Panduan

Penjelasan fitur ada di aplikasi (**Pengaturan**, **Panduan**) dan sebagai PDF:
[Bahasa Indonesia](panduan-aroes-id.pdf), [English](aroes-guide-en.pdf). Nama AROES berasal dari kata
"arus".

## Isi repository

| Bagian | Isi | Dipakai di |
| --- | --- | --- |
| Folder utama (`index.html`, `*.js`, ikon, dan lainnya) | Website aplikasi | GitHub Pages (langkah 2) |
| Folder [`server/`](server) | 11 file Google Apps Script | script.google.com (langkah 1) |
| [`CHANGELOG.md`](CHANGELOG.md) | Perubahan tiap versi, termasuk file yang berubah | Saat memperbarui |

Yang perlu disiapkan: akun Google, akun GitHub gratis, dan HP. Langkah 1 dan 2 lebih nyaman di
komputer.

## Cara termudah: salin template

Dengan **[template AROES](https://docs.google.com/spreadsheets/d/13l6wfl3R-3NGFWlLgclCK-ydpWa85r6PGof5ocDlijQ/copy)**, tidak perlu menempel file dan tidak perlu GitHub.
Bisa dari HP saja (buka di browser dengan tampilan desktop); lebih nyaman di komputer. Tutorial
lengkapnya ada di layar awal aplikasi.

Kamu memakai akun Google dan database milikmu sendiri. Pengembang tidak menyimpan datamu; hanya pesan
yang kamu kirim sendiri lewat **Hubungi kami** yang sampai ke email pengembang.

1. Buka tautan template di atas, klik **Make a copy** (Buat salinan). Salinannya menjadi milikmu sendiri.
2. Muat ulang halaman bila menu **AROES** belum muncul. Pilih **AROES**, **1. Pasang AROES**. Setujui
   izinnya (**Advanced**, **Go to … (unsafe)**, **Allow**; centang semua bila ada kotaknya), lalu pilih
   menu itu sekali lagi.
3. **Extensions**, **Apps Script**, **Deploy**, **New deployment**, roda gigi, **Web app**. **Execute
   as: Me**, **Who has access: Anyone**, **Deploy**. Salin **Web app URL** yang berakhiran `/exec`.
4. Kembali ke spreadsheet, **AROES**, **2. Sambungkan HP**, tempel alamatnya, **Buat kode sambung**.
5. Di HP, pindai QR atau buka tautannya:
   - **iPhone:** di Safari salin kodenya, **Bagikan**, **Tambah ke Layar Utama**, buka AROES dari
     ikonnya, tempel, **Pakai kode sambung**.
   - **Android atau komputer:** ketuk **Pakai kode sambung**, lalu pasang dari menu browser.

6. AROES mengirim **kode 6 digit** ke email akun Google pemilik spreadsheet. Pastikan alamat yang
   disebut di layar itu emailmu, lalu masukkan kodenya.

Kode sambung berlaku 30 menit dan hanya sekali. Pakai hanya kode dari spreadsheet milikmu sendiri.
Website yang dibuka adalah `https://dito-aroes.github.io/AROES-App/`: datamu tetap di Google-mu, tetapi
kamu memercayai kode website yang disajikan pemiliknya. Ingin website sendiri? Ikuti langkah 2, lalu
isi Script Properties bernama `SITUS` dengan alamatmu.

### Membuat template (untuk yang membagikan)

1. Buat Google Sheet **baru yang kosong**. Jangan menyalin spreadsheet berisi datamu.
2. **Extensions**, **Apps Script**: buat 13 file seperti di langkah 1, tambahkan **Drive API v3**,
   **Save**. Jangan menjalankan fungsi apa pun dan jangan deploy.
3. **Share**, **General access: Anyone with the link**, peran **Viewer**.
4. Salin alamat spreadsheet, ganti bagian `/edit…` di ujungnya dengan `/copy`. Itu tautan salinnya.

## Langkah 1: server dan database pribadi di Google

Hasil langkah ini dua hal: **alamat server** yang berakhiran `/exec` dan **kode rahasia**.

1. Buka [script.google.com](https://script.google.com), pilih **New project**, beri nama `AROES`.
2. Buat 13 file skrip (tombol **+** di samping Files, pilih **Script**) dengan nama di bawah ini, lalu
   tempel isi file yang sesuai. File `Code.gs` bawaan cukup diganti isinya. Di GitHub, buka file lalu
   ketuk ikon **Copy raw file** untuk menyalin seluruh isinya.

   | Nama file di editor | Sumber |
   | --- | --- |
   | Code | [server/Code.gs](server/Code.gs) |
   | Parser | [server/Parser.gs](server/Parser.gs) |
   | Foto | [server/Foto.gs](server/Foto.gs) |
   | Lampiran | [server/Lampiran.gs](server/Lampiran.gs) |
   | Pengingat | [server/Pengingat.gs](server/Pengingat.gs) |
   | Push | [server/Push.gs](server/Push.gs) |
   | Kurs | [server/Kurs.gs](server/Kurs.gs) |
   | Aset | [server/Aset.gs](server/Aset.gs) |
   | Utang | [server/Utang.gs](server/Utang.gs) |
   | Bantuan | [server/Bantuan.gs](server/Bantuan.gs) |
   | Mingguan | [server/Mingguan.gs](server/Mingguan.gs) |
   | Kalender | [server/Kalender.gs](server/Kalender.gs) |
   | Pasang | [server/Pasang.gs](server/Pasang.gs) |

3. Di samping **Services**, klik **+**, pilih **Drive API** versi **v3**, lalu **Add**
   ([panduan layanan Drive](https://developers.google.com/apps-script/advanced/drive)). Tanpa ini baca
   foto tidak jalan.
4. Klik **Save**, lalu klik `Code.gs` di daftar Files. Di atas editor, pilih fungsi **setup** di daftar
   di samping Debug, lalu klik **Run**.
5. Klik **Review permissions**, pilih akunmu, **Advanced**, **Go to AROES (unsafe)**, lalu **Allow**.
   Kalau muncul daftar izin berkotak centang, centang semuanya. Peringatan itu muncul karena skrip
   buatanmu sendiri belum diverifikasi Google.
6. Di **Execution log**, salin **KODE RAHASIA** dan simpan di tempat aman. Alamat database Google Sheet
   juga tertulis di sana. Kalau lupa, jalankan fungsi `lihatKodeRahasia`.
7. Klik **Deploy**, **New deployment**, ikon roda gigi, **Web app**. Isi **Execute as** dengan **Me** dan
   **Who has access** dengan **Anyone**, lalu **Deploy**
   ([panduan web app](https://developers.google.com/apps-script/guides/web)).
8. Salin **Web app URL** yang berakhiran `/exec`. Kalau dibuka di browser, halamannya harus menulis
   `Server AROES aktif`.

Pilihan **Anyone** diperlukan supaya HP dan otomasi notifikasi bisa mengirim data tanpa halaman login
Google. Server menolak permintaan data tanpa kode rahasia, dan Google Sheet-nya tetap tidak dibagikan.

## Langkah 2: website di GitHub Pages

Cara termudah (**Fork**):

1. Masuk ke [github.com](https://github.com), buka repository ini, lalu klik **Fork**.
2. Di fork milikmu, buka **Settings**, **Pages**. Pada Source pilih **Deploy from a branch**, branch
   `main`, folder `/ (root)`, lalu **Save**
   ([panduan GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)).
3. Tunggu beberapa menit sampai alamat situsmu muncul di halaman Pages, bentuknya
   `https://namamu.github.io/AROES-App/`.

Tanpa fork: klik **Code**, **Download ZIP**, buat repository publik baru, **Add file**, **Upload files**,
seret semua file di folder utama, **Commit changes**, lalu nyalakan Pages seperti di atas.

Pakai website milikmu sendiri. Pemilik sebuah website bisa mengubah kodenya, jadi jangan memasukkan kode
rahasiamu ke website orang lain kecuali kamu memang percaya padanya. Pakai alamat yang sama seterusnya:
data di HP, notifikasi, dan kunci biometrik terikat pada alamat itu.

## Langkah 3: pasang di HP dan sambungkan

1. Pasang aplikasinya:
   - **iPhone:** buka alamat situsmu di Safari, **Bagikan**, **Tambahkan ke Layar Utama**, pastikan
     **Buka sebagai App Web** aktif ([panduan Apple](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)).
   - **Android:** buka di Chrome, menu titik tiga, **Tambahkan ke layar utama** atau **Instal aplikasi**
     (nama menunya bisa berbeda; [bantuan Google](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&oco=1)).
   - **Komputer:** di Chrome atau Edge, klik ikon instal di kolom alamat.
2. Buka AROES dari ikonnya (di iPhone penyimpanannya terpisah dari Safari). Tempel alamat server dan
   kode rahasia, ketuk **Sambungkan**, masukkan **kode 6 digit** yang dikirim ke email akun Google
   pemilik server, lalu buat passcode 6 digit. Face ID atau sidik jari bisa diaktifkan sesudahnya.
3. Pilih aplikasi untuk kartu e-money: **Tokopedia** atau **Shopee**. Bisa diganti di Pengaturan.
4. Di menu **Dana**, isi saldo tiap sumber yang kamu pakai sekali saja, dan matikan yang tidak dipakai.
   Bank, kartu e-money, dan kartu kredit bisa dilihat sebagai kartu bertumpuk (ikon kartu di kanan atas daftar); ketuk pensil di kartu untuk mengganti warnanya.
5. Di ikon gerigi: **Aktifkan notifikasi**, **Kirim notifikasi tes**, isi **Email cadangan** dan **Jam
   bawaan pengingat**, lalu pilih notifikasi transaksi dan apakah nominalnya ditampilkan.

## Langkah 4: catat otomatis dari notifikasi bank

Teks OTP **disaring di HP** sebelum ada data yang dikirim. Server juga membuangnya sebagai lapisan kedua.
Jangan lewati langkah penyaringan, dan jangan membagikan pintasan atau makro karena berisi kode rahasiamu.

Pola penyaring OTP untuk iPhone:

```
(?i)\botp\b|one[- ]?time|verification code|kode\s+(verifikasi|otorisasi|aktivasi|keamanan|rahasia)
```

### iPhone (Pintasan, butuh iOS 27)

Uji dulu sebelum mengandalkannya: ada
[laporan di forum Apple](https://developer.apple.com/forums/thread/852334) bahwa otomasi notifikasi di
iOS 27.0.1 melewatkan sebagian notifikasi. Nyalakan notifikasi transaksi di aplikasi bank, lalu buat
satu otomasi per aplikasi. Nama menu di iPhone-mu bisa sedikit berbeda.

1. Buka **Pintasan**, **Library**, **Automation**, **+**, pilih pemicu **Notification**, pilih aplikasinya.
   Ketuk panah **›** di blok pemicu dan **matikan Confirm Before Run**.
2. Tambah aksi **Text**. Isi tiga baris lewat **Select Variable**, ketuk **Notification** di blok pemicu,
   lalu pilih **Title**, **Subtitle**, dan **Body**. Jangan pakai Shortcut Input (isinya kosong).
3. Tambah aksi **Match Text** pada Text itu, dengan pola penyaring OTP di atas.
4. Tambah aksi **If**: bila **Matches** **has any value**, taruh **Stop This Shortcut** di dalamnya
   (di antara If dan Otherwise atau End If).
5. Sesudah End If, tambah aksi **Get Contents of URL**: URL diisi alamat `/exec`, Metode **POST**, Isi
   Permintaan **JSON**, dengan kolom berikut (semua jenis Teks).

   | Kunci | Nilai |
   | --- | --- |
   | `token` | kode rahasiamu |
   | `action` | `notif` |
   | `app` | `myBCA` (ganti sesuai aplikasi) |
   | `title` | Notification, **Title** |
   | `subtitle` | Notification, **Subtitle** |
   | `body` | Notification, **Body** |

6. Di detail pintasan bagian **Privasi**, izinkan berjalan saat terkunci, lalu simpan.

Nilai `app` yang dikenali: `myBCA`, `Livin'`, `BRImo`, `Jenius`, `GoPay`, `OVO`, `DANA`, `ShopeePay`, `Tokopedia` (khusus kartu kredit Tokopedia Card; buat sumber dana berjenis kartu kredit
bernama Tokopedia Card. Notifikasi Tokopedia lain diabaikan). Pembayaran tagihannya tidak memuat nominal, jadi dicatat sebagai
Pindah Dana ke kartu berstatus Perlu Dicek: buka catatannya, isi nominal dan sumber dana, lalu simpan.

SPayLater memakai pintasan yang sama dengan ShopeePay (app `Shopee`). Buat sumber dana berjenis kartu
kredit/paylater bernama SPayLater. Pembelian mengurangi limitnya, pembayaran tagihan mengembalikannya.
Notifikasi tanpa nominal dicatat Perlu Dicek untuk kamu isi.

Di GoPay, DANA, OVO, dan ShopeePay: "terima" (atau dapat transferan/kiriman) menambah saldo, sedangkan
"transfer" atau "transferan" ke orang lain mengurangi saldo. "Budi transfer Rp..." (orang lain pengirimnya),
"transferan dari ...", "dana masuk", dan top up menambah saldo; "pembayaran", "dana keluar", dan "dipotong" mengurangi.
"Transaksi masuk" menambah dan "transaksi keluar" mengurangi; "transaksi" saja dicatat sebagai pengeluaran
dan Perlu Dicek (server 1.31.0).

myBCA: "Credit Card/Paylater BCA Payment" dicatat sebagai pindah dana ke sumber kartu yang namanya memuat BCA;
"Installment spending" (cicilan) diabaikan. Catatan manual dan otomatis dengan sumber dan nominal sama dalam
30 menit ditandai Perlu Dicek.

Debit rekening bank dan top up dompet digital yang masuk dalam 3 menit dengan selisih Rp1.000 dicatat sebagai
satu Pindah Dana berbiaya Rp1.000 (server 1.28.0). Kalau nominalnya sama persis, digabung dan ditandai Perlu Dicek.

**Pembaruan server:** jendela Update Apps Script menampilkan fitur utama di versi terbaru (website 1.30.1).

**Bantuan dan FAQ** (website 1.35.0): Pengaturan, Bantuan dan FAQ berisi pertanyaan umum, daftar nama sumber untuk pencatatan otomatis, dan cara menangani error. Tambah Sumber Dana bisa memilih ikon, dan kartu e-money punya Cek Saldo sebelum ditambah.
**Split Bill dan Utangmu** (website 1.38.0, Apps Script 1.33.1): di Catat dari Foto atau PDF, aktifkan Split Bill untuk membagi struk per item dengan avatar anggota. Yang membayar Saya atau Anggota Lain; bila anggota lain, porsimu menjadi utang di kartu Utangmu di Beranda, lengkap dengan pengingat otomatis (7 hari setelah tagihan, bisa diubah). Bayar lewat Catat Pembayaran Baru atau Dari Transaksi. Pembaca struk ikut diperbaiki untuk pajak, service, biaya lain, dan pembulatan.

**Bagikan tagihan lewat tautan** (website 1.45.0, Apps Script 1.36.0): Split Bill punya tombol Bagikan Tautan. Teman membuka halaman publik split.html tanpa aplikasi; isi tagihan ada di bagian # tautan sehingga tidak dikirim ke GitHub. Tombol Saya sudah bayar mengirim klaim terbatas ke Apps Script milikmu (kode acak per tagihan, satu klaim per teman, batas per jam), kamu mendapat notifikasi, dan status utang baru berubah setelah kamu memutuskan. Tautan memuat alamat Apps Script milikmu, jadi bagikan hanya kepada yang ikut. Kartu Pengingat juga menampilkan padanan mata uang, dan tab Daftar punya tombol mata.

**Versi 1.42 sampai 1.44**: tampilan kartu bank dan e-money, penahanan transaksi yang mirip autodebit, pengaturan Percayai Transaksi Otomatis, padanan mata uang, limit kredit sementara, serta mata uang dan PDF di Split Bill. Rinciannya ada di CHANGELOG.md.

**Tagihan bersama dan Teman yang Berutang** (website 1.37.0, server 1.33.0): saat mencatat pengeluaran, tombol Bagi membuka halaman pembagian per teman. Porsi teman yang belum membayar masuk kartu Teman yang Berutang di Beranda, dan bisa ditandai lunas dari transaksi masuk, input manual, atau dari Riwayat. File server baru: `Utang.gs` (tempel, lalu Deploy, New version).

**Tambah Transaksi** (website 1.36.2): garis tepi panel diganti bayangan lembut, tetap muat satu layar.

**Anggaran** (website 1.34.3): di Grafik, judul dan tabel ringkasan selalu tampil; ketuk Lihat Rincian di tengah untuk melihat daftar kategori, awalnya tertutup.

**Ikon kategori** (website 1.34.0, Apps Script 1.32.0): Pengaturan, Kategori, ketuk ikon di samping nama untuk memilih dari
267 ikon. Ikon berasal dari Lucide (https://lucide.dev), lisensi ISC, hak cipta Lucide Icons and Contributors.

**Warna nominal di Riwayat** (website 1.33.1): pemasukan hijau, pengeluaran merah lembut, pindah dana kuning.

**Biaya cepat tambahan** (website 1.33.0): Pengaturan, Pencatatan, isi biaya admin lain (paling banyak 4, di perangkat ini).

**Pop-up pembaruan website** (1.33.0): setiap ada versi website baru, aplikasi menampilkan "Aplikasimu Sudah Diperbarui" dengan yang baru per halaman, sekali per versi di tiap perangkat.

**Lipat bagian dan urutan Charts** (website 1.33.0): di Dana dan Aset, ketuk panah di sebelah nama bagian untuk
menutup atau membukanya; keadaannya diingat per perangkat. Di Charts, Atur urutan mengubah urutan bagian grafik.

**Bagian di Dana dan Aset** (website 1.32.0): tiap jenis sumber (bank, dompet digital, tunai, dan lainnya)
punya bagian sendiri. Di **Atur urutan**, ubah
urutan bagiannya (termasuk Pantauan di Aset) dan urutan isinya.

**Ikon sendiri** (server 1.30.0): buka satu sumber dana (menu Dana) atau satu aset, lalu **Unggah ikon** di paling bawah. PNG transparan tetap transparan, tanpa bingkai.
Gambar pilihanmu diperkecil dan disimpan di spreadsheet-mu.

**Kartu kredit dan paylater** (website 1.29.0): selain limit, isi salah satu dari **limit terpakai** atau
**limit tersedia**, sesuai yang ditampilkan aplikasimu. Angka yang berbeda dari catatan disimpan sebagai
penyesuaian atau dicatat sebagai transaksi.

**Pengaturan → Log Notifikasi** (website 1.26.1): tiap notifikasi yang dibaca aplikasi bisa dikoreksi.
Yang tercatat punya **Koreksi transaksi**; yang diabaikan punya **Tambah transaksi**, dengan form
terisi dari teksnya untuk kamu sesuaikan. Ada juga **Tambah pengingat** (1.27.0), misalnya untuk
cicilan atau tagihan: judul dan perkiraan biaya terisi, tanggalnya kamu pilih.

### Android (misalnya MacroDroid, belum diuji di HP asli)

1. Buat makro dengan pemicu
   [Notification Received](https://macrodroidforum.com/wiki/index.php/Trigger:_Notification) untuk satu
   aplikasi bank.
2. Pada saringan teksnya pilih **Matches**, centang regular expression, dan pakai pola ini. Hanya pesan
   tanpa kata-kata OTP yang lolos.

   ```
   (?is)^(?!.*(\botp\b|one[- ]?time|verification code|kode\s+(verifikasi|otorisasi|aktivasi|keamanan|rahasia))).*$
   ```

3. Tambah aksi [HTTP Request](https://macrodroidforum.com/wiki/index.php/Action:_HTTP_Request): POST ke
   alamat `/exec`, content type `application/json`, dengan isi berikut. Ganti `TITLE` dan `TEXT` dengan
   variabel notifikasi.

   ```json
   {"token":"KODE_RAHASIA","action":"notif","app":"myBCA","title":"TITLE","body":"TEXT"}
   ```

4. Pastikan pesan uji yang berisi kata OTP tidak ikut terkirim.

Sesudah transaksi kecil pertama, cek ikon gerigi, **Log notifikasi**. Pembaca notifikasi dibuat dari
contoh buatan, jadi periksa catatan pertamamu.

## Pengingat, cadangan, dan impor data

- **Terkait dengan:** pilih Dana, Aset, atau Lainnya. Pengingat Dana dan Lainnya bisa dikaitkan saat
  mencatat transaksi; Aset dan Lainnya saat menambah atau mengubah aset. Menyimpan dengan kaitan itu
  menandai pengingatnya selesai.
- **Berulang:** setiap jadwal yang selesai atau dibatalkan tersimpan sebagai riwayat, lengkap dengan
  total belanjanya di detail pengingat.
- **Scan foto atau PDF** (website 1.14.0): semua layar scan menerima keduanya.
- **Donat kategori** (website 1.14.0): halaman Grafik, ketuk irisan untuk rinciannya.
- **Amankan Akun** (server 1.15.0): semua perangkat yang tersisa diminta kode email lagi.
- **Perangkat terhubung** (server 1.13.0): ikon gerigi, Keamanan & Privasi, **Lihat Perangkat**. Keluarkan
  perangkat atau amankan akun (keluarkan semua dan ganti kode rahasia, data tetap).
- **Mata uang asing** (server 1.12.0): isi nominal asing atau nominal dari sumber dana, yang lain
  mengikuti kurs. Tag **Konversi Otomatis** meminta koreksi nominal yang benar-benar terdebit.
- **Impor mutasi bank** (website 1.11.0): menu Dana, **Impor Mutasi**. E-statement myBCA atau Livin'
  (PDF tanpa password) atau screenshot. PDF dibaca di HP memakai pdf.js (Mozilla, Apache 2.0).
- **Penyesuaian saldo dan cocokkan awal bulan** (server 1.10.0): selisih saat mengisi ulang saldo
  disimpan sebagai riwayat; tanggal 1 ada satu notifikasi gabungan untuk mencocokkan saldo.
- **Sumber dana yang diam** (server 1.9.0): buka satu sumber, nyalakan **Ingatkan Kalau Tidak Ada
  Transaksi**, isi jarak hari (bawaan 7). Berlaku untuk sumber yang dipakai dan nilainya bukan 0.
- **Kurs sesuai lokasi:** ikon gerigi, **Lokasi dan kurs setempat**. Lokasi dibaca paling sering sekali
  per 6 jam, koordinatnya dibulatkan dan dikirim ke server Google-mu sendiri; yang disimpan hanya kode
  negara.
- **Lama acara:** di form pengingat pilih jam mulai, lalu 30 menit, 1 jam, **Sepanjang hari**, atau
  **Tentukan jam**. Jam pengingat memakai AM/PM. Pada sepanjang hari, jam yang diisi menjadi jam
  notifikasi.
- **Cadangan:** ikon gerigi, **Ekspor semua ke Excel**. Simpan file `.xlsx`-nya di tempat yang hanya
  kamu bisa buka, karena isinya seluruh catatan keuanganmu.
- **Impor data:** ikon gerigi, **Impor data**, **Impor dari file Excel**, pilih file hasil ekspor,
  periksa jumlah isinya, lalu verifikasi. Butuh internet dan server minimal 1.6.0.
  - Hanya menambah yang belum ada. Data sekarang tidak ditimpa atau dihapus.
  - Catatan yang dihapus sesudah file dibuat akan muncul lagi. Yang diisi ulang manual bisa dobel.
  - Lampiran kembali bila foldernya masih ada di Google Drive (sampah Drive sekitar 30 hari).
  - Pakai file asli dari tombol Ekspor. File yang disimpan ulang aplikasi lain bisa kehilangan
    cadangannya.
- **Hapus data:** ekspor dulu bila ingin bisa memulihkannya.

## Sisa aman, anggaran, dan pilihan tambahan (1.16.0)

- **Sisa Aman Dibelanjakan** (Beranda): saldo siap pakai dikurangi tagihan pengingat sampai gajian
  berikutnya, dibagi per hari. Tanggal gajian dan sumber yang dihitung diubah lewat **Rincian**.
- **Isian awal** (sekali, bisa diubah di Pengaturan, Profil): data diri dan mata uang wajib; gaji tetap
  atau tidak tetap, sumber dana, dan sampai 3 target keuangan boleh dilewati.
- **Ringkasan mingguan** (Minggu 19.00): skor, grafik 7 hari, paling banyak 3 saran, dan kartu target.
  Dihitung di Apps Script milikmu tanpa layanan AI luar; notifikasinya tanpa nominal.
- **Anggaran per kategori** (Grafik, **Atur Anggaran**): isi gaji, bagi per kategori (ada jatah
  **Lain-lain** untuk sisanya). Per bulan kalender, diingatkan di 80% dan 100%.
  Notifikasinya tidak memuat nominal.
- **Pilihan Tambahan** (Pengaturan, Pencatatan): kategori pengeluaran 4, pemasukan 3, pindah dana 2,
  jenis aset 3.

Perlu website dan server 1.16.1. File server yang berubah: `Code.gs`, `Aset.gs`, `Pengingat.gs`, `Push.gs`.

## Tampilan ringkas dan pilihan file (1.16.2 dan 1.16.3)

- Beranda: peringatan ada di kotak **Perlu Perhatian**; insight lain lewat **Lihat Semua** (sejak 1.16.4 kartunya memanjang ke bawah). Rata-rata per
  bulan ada di paling bawah Grafik.
- Pindai struk, lampiran bukti, dan impor mutasi: pilih **Kamera**, **Foto**, atau **Dokumen PDF**. Di komputer
  hanya Foto dan Dokumen.
- Hanya website yang berubah; Apps Script tetap 1.16.1.

## Gerakan (1.17.0)

Transisi memudar singkat antar menu, geseran kecil untuk Pengaturan dan Riwayat, dan lembar bawah yang bisa ditarik turun dari
bagian atasnya. Mengikuti pengaturan Kurangi Gerakan di HP.
1.17.1 memperbaiki animasi yang patah saat masuk dan keluar Pengaturan serta Notifikasi.

## Mode Demo dan jam transaksi (1.18.0)

Mode Developer punya tab Alat berisi Mode Demo: data contoh di ruang simpan terpisah, tanpa permintaan ke Google Sheet,
dan dibuang saat dimatikan. Riwayat menampilkan jam tiap transaksi di bawah nominal (1.18.1); ekspor Excel memuat kolom Jam dan Dicatat Pada.

## Alat developer (1.19.0)

Tab Alat di Mode Developer: simulasi tanggal (Mode Demo), simulasi lokasi, kesehatan server, antrean belum terkirim,
pemakaian penyimpanan, dan paksa perbarui aplikasi.

## Atur urutan (1.21.0)

- Di **Dana** dan **Aset** ketuk **Atur Urutan**, seret pegangannya atau pakai tombol naik dan turun,
  lalu **Simpan**. Berlaku untuk sumber dana, kartu e-money, kartu kredit, kelompok aset, aset, dan
  pantauan harga.
- Supaya urutan ikut ke semua perangkat, perbarui `Code.gs` ke 1.21.0.

## Impor dari screenshot riwayat (1.22.0)

- Di **Dana** ketuk **Impor Mutasi**, pilih screenshot daftar riwayat myBCA (**Cashflow**) atau
  riwayat transaksi **Livin'**. Periksa tiap baris sebelum disimpan.
- Screenshot **e-Statement Mandiri** juga bisa (diperbaiki di 1.22.2); sertakan semua halaman.

## Kalau ada masalah

| Gejala | Yang dicek |
| --- | --- |
| Tidak bisa menyambung | Alamat berakhiran `/exec`, akses **Anyone**, kode rahasia tersalin utuh |
| `setup` tidak ada di daftar fungsi | Klik `Code.gs` di Files, lalu Save |
| Baca foto gagal | Drive API sudah ditambahkan; coba foto yang terang dan tegak, atau tempel teksnya |
| Notifikasi tidak datang | Izin notifikasi AROES di HP, mode Fokus atau Jangan Ganggu; matikan lalu aktifkan lagi di AROES |
| Transaksi tidak tercatat otomatis | Log notifikasi kosong berarti masalahnya di Pintasan atau makro |
| Tampilan belum berubah sesudah update | Tutup penuh AROES lalu buka, dua kali |
| Pesan "server masih versi lama" | Tempel file server yang berubah, lalu deploy **New version** |
| Menu **AROES** tidak muncul di spreadsheet | Muat ulang halaman; skripnya harus menempel di spreadsheet (dibuka dari **Extensions**) |
| Kode sambung ditolak | Buat yang baru: berlaku 30 menit dan sekali pakai; server minimal 1.8.0 |
| Email kode tidak datang | Cek folder spam di akun Google pemilik server; jalankan `setup` sekali untuk izin email; kuota email Google per hari terbatas |
| "Perlu verifikasi" sesudah update | Ketuk **Verifikasi sekarang**; data dan antrean di HP tidak hilang |
| Lokasi tidak terbaca | Izin lokasi untuk AROES atau browser; server sudah 1.7.0; coba **Cek lokasi sekarang** |
| File tidak bisa diimpor | Hanya file ekspor AROES 1.6.0 atau lebih baru, tanpa disimpan ulang aplikasi lain |

## Memperbarui versi

1. Website: di fork, klik **Sync fork**. Kalau dulu mengunggah manual, unggah file yang berubah menurut
   [`CHANGELOG.md`](CHANGELOG.md). Kalau kamu mengubah file sendiri, naikkan angka `VERSI` di `sw.js`.
2. Server (hanya bila CHANGELOG menyebut file `server/`): tempel isi file yang berubah, **Save**, lalu
   **Deploy**, **Manage deployments**, ikon pensil, **Version: New version**, **Deploy**
   ([cara deployment](https://developers.google.com/apps-script/concepts/deployments)). Alamat `/exec`
   tetap sama.
3. Di HP, tutup penuh AROES lalu buka lagi.

## Keamanan

- Setiap perangkat baru harus memasukkan kode 6 digit dari email pemilik server (berlaku 10 menit),
  dan pemilik mendapat email saat ada perangkat baru tersambung. Paling banyak 10 perangkat.
- Kode rahasia saja hanya cukup untuk mengirim notifikasi bank (pintasan atau makro) dan meminta kode
  masuk. Membaca dan mengubah data perlu perangkat yang sudah diverifikasi. Tetap jangan bagikan kode
  itu atau alamat `/exec`, termasuk lewat screenshot.
- Batasnya: verifikasi ini dijalankan oleh server pemilik spreadsheet. Ia mencegah orang lain masuk ke
  datamu, tetapi tidak bisa melindungimu bila kamu menyambung ke server orang lain yang kodenya sengaja
  diubah. Sambungkan hanya ke spreadsheet milikmu sendiri.
- Di editor skrip: `keluarkanSemuaPerangkat` memaksa semua perangkat verifikasi ulang (kode rahasia
  tetap). Bila email tidak bisa dikirim, `matikanVerifikasiPerangkat` mematikan verifikasi sementara;
  hidupkan lagi dengan `hidupkanVerifikasiPerangkat`.
- Aplikasi ini tidak meminta password, PIN, atau CVV. Untuk kartu kredit cukup 4 angka terakhir.
- Passcode dan biometrik mengunci layar, bukan mengenkripsi data di HP.
- Kode "lupa passcode" dikirim ke email akun Google pemilik server. Kunci juga aplikasi email-mu.
- Kalau kode bocor atau HP hilang: buat kode rahasia baru (langkahnya di bawah).

### Membuat kode rahasia baru

Data tidak berubah. Kode lama langsung mati dan semua perangkat keluar.

- **Dari aplikasi:** Pengaturan, Keamanan & Privasi, **Lihat Perangkat**, **Bukan Saya? Amankan Akun**,
  lalu masukkan kode 6 digit dari email. Perangkat lain yang tersisa juga diminta kodenya sendiri
  (satu kode, satu perangkat). Keluarkan dulu perangkat yang tidak dikenal.
- **Dari Apps Script** (lebih nyaman di laptop): buka spreadsheet AROES, **Extensions**, **Apps Script**,
  klik `Code.gs`, pilih fungsi **gantiKodeRahasia** di samping Debug, klik **Run**. Kode baru ada di
  **Execution log**; tidak perlu deploy ulang. Sambungkan lagi lewat menu **AROES**, **2. Sambungkan HP**.

Sesudah salah satu cara: jalankan `lihatKodeRahasia` untuk melihat kode baru, tempel ke setiap pintasan
atau makro pencatat notifikasi, dan aktifkan lagi notifikasi. Jangan bagikan kode atau screenshot log.

## Batasan

- Kurs sesuai lokasi hanya perkiraan. Negara dicari lewat layanan peta Google di server-mu; iPhone bisa
  menanyakan izin lokasi lagi dari waktu ke waktu.
- Aplikasi web tidak bisa membaca chip kartu e-money. Saldo dibaca di Tokopedia, Shopee, atau aplikasi
  bank, lalu diketik atau diambil dari screenshot. Semua kartu punya tombol Cek saldo, Update saldo, dan
  Top up di menu Dana; membaca dan menulis kartu tetap dilakukan aplikasi lain. Di iPhone, Shopee hanya
  melayani Mandiri e-money. Jenis kartu yang terbaca tergantung aplikasinya.
- Pembaca notifikasi dan foto dibuat dari contoh buatan, belum dari semua notifikasi dan struk asli.
- Pengingat dan autodebit diperiksa tiap 5 menit. Autodebit hanya mencatat; tidak memindahkan uang.
- Layanan gratis Google punya [kuota harian](https://developers.google.com/apps-script/guides/services/quotas).
- Jangan mengubah atau menghapus kolom di Google Sheet.
- Jam transaksi otomatis dari bank memakai WIB.

## Ikon pihak ketiga

`web/ikon-whatsapp.svg` adalah ikon WhatsApp dari [Font Awesome Free 7.3.1](https://fontawesome.com),
dipakai tanpa diubah, lisensi [CC BY 4.0](https://fontawesome.com/license/free). WhatsApp adalah merek
milik pemiliknya; ikon ini hanya menandai tombol yang membuka WhatsApp.

## Masukan

Menu **Hubungi kami** di Pengaturan mengirim pesanmu lewat email akun Google-mu ke pengembang
(`dito.aroes@gmail.com`).
