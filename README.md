# AROES: Keep Life in Flow

Aplikasi keuangan pribadi yang dipasang di layar utama HP: catat transaksi dalam hitungan detik, catat
otomatis dari notifikasi bank, baca foto struk, pengingat tagihan, aset, e-money, grafik, dan ekspor
Excel. Tampilannya tersedia dalam Bahasa Indonesia dan Inggris.

**Datamu milikmu sendiri.** Setiap orang memakai server dan database sendiri di akun Google miliknya
(Google Apps Script dan Google Sheet). Website-nya statis di GitHub Pages. Aplikasi ini tidak pernah
meminta password atau PIN mobile banking.

## Isi repository

| Bagian | Isi | Dipakai di |
| --- | --- | --- |
| Folder utama (`index.html`, `*.js`, ikon, dan lainnya) | Website aplikasi | GitHub Pages (langkah 2) |
| Folder [`server/`](server) | 10 file Google Apps Script | script.google.com (langkah 1) |
| [`CHANGELOG.md`](CHANGELOG.md) | Perubahan tiap versi, termasuk file yang berubah | Saat memperbarui |

Yang perlu disiapkan: akun Google, akun GitHub gratis, dan HP. Langkah 1 dan 2 lebih nyaman di
komputer.

## Langkah 1: server dan database pribadi di Google

Hasil langkah ini dua hal: **alamat server** yang berakhiran `/exec` dan **kode rahasia**.

1. Buka [script.google.com](https://script.google.com), pilih **New project**, beri nama `AROES`.
2. Buat 10 file skrip (tombol **+** di samping Files, pilih **Script**) dengan nama di bawah ini, lalu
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
   | Bantuan | [server/Bantuan.gs](server/Bantuan.gs) |
   | Kalender | [server/Kalender.gs](server/Kalender.gs) |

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
   kode rahasia, ketuk **Sambungkan**, lalu buat passcode 6 digit. Face ID atau sidik jari bisa
   diaktifkan sesudahnya.
3. Pilih aplikasi untuk kartu e-money: **Tokopedia** atau **Shopee**. Bisa diganti di Pengaturan.
4. Di menu **Dana**, isi saldo tiap sumber yang kamu pakai sekali saja, dan matikan yang tidak dipakai.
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

1. Buka **Pintasan**, tab **Otomasi**, **+**, pilih pemicu **Notifikasi**, pilih aplikasinya, lalu
   **Jalankan Segera** ([panduan Apple](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios)).
2. Tambah aksi **Teks**. Isi tiga baris dari variabel **Masukan Pintasan**: judul, subjudul, dan isi
   notifikasi.
3. Tambah aksi **Cocokkan Teks** (Match Text) pada Teks itu, dengan pola penyaring OTP di atas.
4. Tambah aksi **Jika**: bila hasil Cocokkan Teks **memiliki nilai apa pun**, jalankan **Hentikan
   Pintasan Ini**.
5. Sesudah blok Jika, tambah aksi **Dapatkan Isi URL**: URL diisi alamat `/exec`, Metode **POST**, Isi
   Permintaan **JSON**, dengan kolom berikut (semua jenis Teks).

   | Kunci | Nilai |
   | --- | --- |
   | `token` | kode rahasiamu |
   | `action` | `notif` |
   | `app` | `myBCA` (ganti sesuai aplikasi) |
   | `title` | judul dari Masukan Pintasan |
   | `subtitle` | subjudul dari Masukan Pintasan |
   | `body` | isi dari Masukan Pintasan |

6. Di detail pintasan bagian **Privasi**, izinkan berjalan saat terkunci, lalu simpan.

Nilai `app` yang dikenali: `myBCA`, `Livin'`, `BRImo`, `Jenius`, `GoPay`, `OVO`, `DANA`, `ShopeePay`.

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

## Memperbarui versi

1. Website: di fork, klik **Sync fork**. Kalau dulu mengunggah manual, unggah file yang berubah menurut
   [`CHANGELOG.md`](CHANGELOG.md). Kalau kamu mengubah file sendiri, naikkan angka `VERSI` di `sw.js`.
2. Server (hanya bila CHANGELOG menyebut file `server/`): tempel isi file yang berubah, **Save**, lalu
   **Deploy**, **Manage deployments**, ikon pensil, **Version: New version**, **Deploy**
   ([cara deployment](https://developers.google.com/apps-script/concepts/deployments)). Alamat `/exec`
   tetap sama.
3. Di HP, tutup penuh AROES lalu buka lagi.

## Keamanan

- Data hanya bisa dibaca dan diubah dengan kode rahasia. Jangan bagikan kode itu atau alamat `/exec`,
  termasuk lewat screenshot.
- Aplikasi ini tidak meminta password, PIN, atau CVV. Untuk kartu kredit cukup 4 angka terakhir.
- Passcode dan biometrik mengunci layar, bukan mengenkripsi data di HP.
- Kode "lupa passcode" dikirim ke email akun Google pemilik server. Kunci juga aplikasi email-mu.
- Kalau kode bocor atau HP hilang: jalankan `gantiKodeRahasia` di editor skrip, sambungkan ulang dengan
  kode baru, aktifkan lagi notifikasi, dan ganti token di setiap pintasan atau makro.

## Batasan

- Aplikasi web tidak bisa membaca chip kartu e-money. Saldo dibaca di Tokopedia, Shopee, atau aplikasi
  bank, lalu diketik atau diambil dari screenshot. Tombol Cek saldo dan Update saldo tersedia di Android,
  dan di iPhone hanya untuk Mandiri e-money lewat Shopee. Jenis kartu yang terbaca tergantung aplikasinya.
- Pembaca notifikasi dan foto dibuat dari contoh buatan, belum dari semua notifikasi dan struk asli.
- Pengingat dan autodebit diperiksa tiap 5 menit. Autodebit hanya mencatat; tidak memindahkan uang.
- Layanan gratis Google punya [kuota harian](https://developers.google.com/apps-script/guides/services/quotas).
- Jangan mengubah atau menghapus kolom di Google Sheet.
- Jam transaksi otomatis dari bank memakai WIB.

## Masukan

Menu **Hubungi kami** di Pengaturan mengirim pesanmu lewat email akun Google-mu ke pengembang
(`dito.aroes@gmail.com`).
