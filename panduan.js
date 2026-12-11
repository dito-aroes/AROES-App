/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : panduan.js
 * Fungsi : Satu sumber teks penjelasan fitur, dipakai oleh Pengaturan >
 *          Panduan dan oleh pembuat PDF (alat/buat-panduan.js).
 * Aturan : setiap versi yang mengubah fitur harus mengubah file ini, lalu
 *          PDF dibuat ulang. Setiap teks berbentuk [Indonesia, English].
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;

  /* item: { name, text, iphone, android, desktop }. Tiga yang terakhir adalah
     tambahan yang hanya tampil di perangkat itu (di PDF semuanya tampil). */
  const item = (name, text, device) => Object.assign({ name: name, text: text }, device);

  /* Halaman "Tentang": bagian pertama di aplikasi dan halaman pertama PDF. */
  A.ABOUT = {
    title: ['Tentang AROES', 'About AROES'],
    name: 'AROES',
    tagline: 'Keep Life in Flow',
    text: [
      ['Nama AROES berasal dari kata “arus”. Hidup terus mengalir, begitu juga uang yang masuk dan keluar. Karena itu taglinenya Keep Life in Flow: menjaga arus hidup tetap lancar.',
        'The name AROES comes from “arus”, the Indonesian word for flow. Life keeps moving, and so does money coming in and going out. Hence the tagline, Keep Life in Flow.'],
      ['AROES adalah aplikasi keuangan pribadi yang dipasang di layar utama HP, supaya uang dan urusan sehari-hari tetap jelas dan terkendali.',
        'AROES is a personal finance app that lives on your phone’s home screen, keeping your money and everyday obligations clear and under control.'],
      ['Datanya tersimpan di akun Google milikmu sendiri, bukan di server bersama, dan AROES tidak pernah meminta password atau PIN mobile banking.',
        'Your data is stored in your own Google account rather than on a shared server, and AROES never asks for a mobile banking password or PIN.']
    ],
    usesTitle: ['Kegunaan', 'What it does'],
    uses: [
      [['Mencatat dengan cepat', 'Record quickly'], ['pengeluaran, pemasukan, dan pindah dana, secara manual, dari foto struk, atau otomatis dari notifikasi bank.', 'spending, income and transfers, by hand, from a receipt photo, or automatically from bank notifications.']],
      [['Melihat seluruh dana', 'See all your money'], ['rekening, e-wallet, deposito, tunai, kartu kredit, paylater, e-money, dan aset dalam satu tempat, termasuk multi mata uang.', 'bank accounts, e-wallets, deposits, cash, credit cards, PayLater, e-money and assets in one place, across currencies.']],
      [['Memahami kebiasaan', 'Understand your habits'], ['grafik, insight, dan riwayat yang bisa dicari.', 'charts, insights and a searchable history.']],
      [['Tidak melewatkan jadwal', 'Never miss a due date'], ['pengingat tagihan dan acara, berulang, autodebit, dan kalender.', 'reminders for bills and events, recurring schedules, autodebit and a calendar.']],
      [['Menjaga data tetap milikmu', 'Keep your data yours'], ['verifikasi perangkat lewat email, kunci aplikasi, sensor nominal, serta cadangan Excel.', 'email device verification, app lock, hidden amounts and Excel backups.']]
    ]
  };

  /* Tutorial pasang untuk pengguna baru: tombol di layar sambungan dan halaman PDF.
     Teks di antara ** ditebalkan. Nama tombol harus sama dengan yang ada di Google dan AROES. */
  A.TEMPLATE_URL = 'https://docs.google.com/spreadsheets/d/13l6wfl3R-3NGFWlLgclCK-ydpWa85r6PGof5ocDlijQ/copy';

  const step = (name, lines, result) => ({ name: name, lines: lines, result: result });

  A.SETUP = {
    open: ['Baru pertama kali? Cara pasang dan masuk', 'First time? How to set up and sign in'],
    title: ['Cara pasang dan masuk', 'Set up and sign in'],
    lead: ['Sekali saja, sekitar 10 menit. Datamu tersimpan di akun Google-mu sendiri.', 'Only once, about 10 minutes. Your data stays in your own Google account.'],
    disclaimerTitle: ['Akunmu sendiri, datamu sendiri', 'Your own account, your own data'],
    disclaimer: [
      ['Kamu masuk dengan **akun Google milikmu sendiri**, dan **database-nya milikmu sendiri** (Google Sheet di Drive-mu).', 'You sign in with **your own Google account**, and the **database is your own** (a Google Sheet in your Drive).'],
      ['**Pengembang AROES tidak menyimpan data apa pun darimu.** Catatan keuanganmu dikirim dari HP ke Google-mu, tidak ke server pengembang.', '**The AROES developer does not store any of your data.** Your records go from your phone to your Google account, not to a developer server.'],
      ['Pengecualian: pesan yang kamu kirim sendiri lewat **Hubungi kami** sampai ke email pengembang, beserta alamat email-mu, versi aplikasi, jenis perangkat, dan bahasa.', 'The exception: a message you send yourself through **Contact us** reaches the developer’s email, with your email address, app version, device type and language.']
    ],
    needTitle: ['Siapkan dulu', 'Have these ready'],
    need: [
      ['Akun Google (Gmail) milikmu.', 'Your own Google (Gmail) account.'],
      ['Laptop atau komputer untuk Bagian 1.', 'A laptop or computer for Part 1.'],
      ['HP yang akan dipakai, untuk Bagian 2.', 'The phone you will use, for Part 2.']
    ],
    openTemplate: ['Buka template (buat salinan)', 'Open the template (make a copy)'],
    copyTemplate: ['Salin tautan template', 'Copy the template link'],
    copied: ['Tautan tersalin. Kirim ke laptopmu.', 'Link copied. Send it to your laptop.'],
    copiedHere: ['Tautan tersalin. Tempel di kolom alamat browser.', 'Link copied. Paste it into your browser address bar.'],
    copyByHand: ['Tidak bisa menyalin otomatis. Tautannya sudah dipilih: ketuk Salin.', 'Could not copy automatically. The link is selected: tap Copy.'],
    part1: ['Bagian 1: di laptop', 'Part 1: on a laptop'],
    steps: [
      step(['Salin template', 'Copy the template'], [
        ['Buka tautan template di laptop, masuk ke akun Google-mu.', 'Open the template link on the laptop and sign in to your Google account.'],
        ['Klik **Make a copy** (Buat salinan).', 'Click **Make a copy**.']
      ], ['Spreadsheet baru milikmu sendiri terbuka.', 'A new spreadsheet that belongs to you opens.']),
      step(['Pasang AROES', 'Install AROES'], [
        ['Tunggu sampai menu **AROES** muncul di sebelah menu Help (Bantuan). Kalau belum, muat ulang halaman.', 'Wait for the **AROES** menu to appear next to Help. If it does not, reload the page.'],
        ['Klik **AROES**, lalu **1. Pasang AROES**.', 'Click **AROES**, then **1. Set up AROES**.'],
        ['Setujui izin: pilih akunmu, **Advanced** (Lanjutan), **Go to … (unsafe)**, centang semua bila ada kotaknya, lalu **Allow** atau **Continue**.', 'Approve access: pick your account, **Advanced**, **Go to … (unsafe)**, tick every box if shown, then **Allow** or **Continue**.'],
        ['Klik **AROES**, **1. Pasang AROES** sekali lagi.', 'Click **AROES**, **1. Set up AROES** once more.']
      ], ['Muncul kotak **Database siap**. Peringatan “unsafe” muncul karena skrip di salinanmu belum diverifikasi Google.', 'A **Database ready** box appears. The “unsafe” warning shows because the script in your copy is not verified by Google.']),
      step(['Terbitkan sebagai Web app', 'Publish as a web app'], [
        ['Menu **Extensions** (Ekstensi), **Apps Script**.', 'Menu **Extensions**, **Apps Script**.'],
        ['Klik **Deploy**, **New deployment**, ikon roda gigi, **Web app**.', 'Click **Deploy**, **New deployment**, the gear icon, **Web app**.'],
        ['**Execute as: Me**. **Who has access: Anyone** (bukan “Anyone with Google account”).', '**Execute as: Me**. **Who has access: Anyone** (not “Anyone with Google account”).'],
        ['Klik **Deploy**, lalu **Copy** pada **Web app URL**.', 'Click **Deploy**, then **Copy** under **Web app URL**.']
      ], ['Kamu memegang alamat yang berakhiran **/exec**. Jangan dibagikan.', 'You now have an address ending in **/exec**. Do not share it.']),
      step(['Buat kode sambung', 'Create a pairing code'], [
        ['Kembali ke tab spreadsheet. Klik **AROES**, **2. Sambungkan HP**.', 'Go back to the spreadsheet tab. Click **AROES**, **2. Connect a phone**.'],
        ['Tempel alamat /exec, lalu klik **Buat kode sambung**.', 'Paste the /exec address, then click **Create a pairing code**.']
      ], ['Muncul QR dan kode sambung. Berlaku 30 menit, sekali pakai.', 'A QR code and a pairing code appear. Valid for 30 minutes, single use.'])
    ],
    modes: { phone: ['HP saja', 'Phone only'], laptop: ['Pakai laptop', 'With a laptop'] },
    needPhone: [
      ['Akun Google (Gmail) milikmu.', 'Your own Google (Gmail) account.'],
      ['Cukup HP ini, tanpa laptop. Google dibuka di **browser**, bukan di aplikasi Google Sheets.', 'Just this phone, no laptop. Google is opened in the **browser**, not the Google Sheets app.'],
      ['Layarnya akan terlihat kecil: cubit untuk memperbesar. Kalau punya laptop, pilihan **Pakai laptop** lebih lancar.', 'Things will look small: pinch to zoom. If you have a laptop, **With a laptop** is smoother.']
    ],
    partPhone: ['Bagian 1: siapkan database di browser HP', 'Part 1: set up the database in your phone browser'],
    copyToBrowser: {
      iphone: step(['Salin template di Safari', 'Copy the template in Safari'], [
        ['Ketuk **Salin tautan template** di atas.', 'Tap **Copy the template link** above.'],
        ['Buka **Safari**, tab baru, **tempel di kolom alamat** (jangan lewat aplikasi Google Sheets).', 'Open **Safari**, a new tab, and **paste into the address bar** (not the Google Sheets app).'],
        ['Masuk ke akun Google-mu, ketuk **Make a copy** (Buat salinan).', 'Sign in to your Google account and tap **Make a copy**.'],
        ['Di kolom alamat buka menu halaman, pilih **Minta Situs Web Desktop**.', 'Open the page menu in the address bar and choose **Request Desktop Website**.']
      ], ['Tampilan spreadsheet seperti di komputer, milikmu sendiri.', 'Your own spreadsheet, shown as on a computer.']),
      android: step(['Salin template di Chrome', 'Copy the template in Chrome'], [
        ['Ketuk **Salin tautan template** di atas.', 'Tap **Copy the template link** above.'],
        ['Buka **Chrome**, tab baru, **tempel di kolom alamat** (jangan lewat aplikasi Google Sheets).', 'Open **Chrome**, a new tab, and **paste into the address bar** (not the Google Sheets app).'],
        ['Masuk ke akun Google-mu, ketuk **Make a copy** (Buat salinan).', 'Sign in to your Google account and tap **Make a copy**.'],
        ['Menu titik tiga, centang **Situs desktop**.', 'Three-dot menu, tick **Desktop site**.']
      ], ['Tampilan spreadsheet seperti di komputer, milikmu sendiri.', 'Your own spreadsheet, shown as on a computer.'])
    },
    phoneConnect: {
      iphone: step(['Pasang AROES lalu tempel kodenya', 'Add AROES, then paste the code'], [
        ['Di kotak yang berisi QR, ketuk **Salin kode sambung** (QR tidak perlu dipindai).', 'In the box with the QR, tap **Copy pairing code** (no need to scan).'],
        ['Buka AROES di Safari, **Bagikan**, **Tambah ke Layar Utama**. Lewati bila ikonnya sudah ada.', 'Open AROES in Safari, **Share**, **Add to Home Screen**. Skip if the icon is already there.'],
        ['Buka AROES dari ikonnya, tempel di **Kode sambung**, ketuk **Pakai kode sambung**.', 'Open AROES from its icon, paste into **Pairing code**, tap **Use pairing code**.']
      ]),
      android: step(['Tempel kode di AROES', 'Paste the code into AROES'], [
        ['Di kotak yang berisi QR, ketuk **Salin kode sambung** (QR tidak perlu dipindai).', 'In the box with the QR, tap **Copy pairing code** (no need to scan).'],
        ['Buka AROES, tempel di **Kode sambung**, ketuk **Pakai kode sambung**.', 'Open AROES, paste into **Pairing code**, tap **Use pairing code**.'],
        ['Menu titik tiga Chrome, **Instal aplikasi** atau **Tambahkan ke layar utama**.', 'Chrome three-dot menu, **Install app** or **Add to home screen**.']
      ])
    },
    fallbackTitle: ['Menu AROES tidak muncul di HP?', 'No AROES menu on your phone?'],
    fallback: [
      ['**Extensions**, **Apps Script**. Buka file **Code**, pilih fungsi **setup** di atas editor, ketuk **Run**, setujui izinnya.', '**Extensions**, **Apps Script**. Open the **Code** file, pick the **setup** function above the editor, tap **Run** and approve access.'],
      ['Di **Execution log**, salin **KODE RAHASIA**.', 'In the **Execution log**, copy the secret code (**KODE RAHASIA**).'],
      ['**Deploy** seperti langkah Terbitkan, salin alamat /exec.', '**Deploy** as in the publish step and copy the /exec address.'],
      ['Di layar awal AROES, bagian **Atau isi manual**: isi **Alamat server** dan **Kode rahasia**, ketuk **Sambungkan**.', 'On the AROES start screen under **Or enter it by hand**: fill in **Server URL** and **Secret code**, tap **Connect**.']
    ],
    part2: ['Bagian 2: di HP', 'Part 2: on your phone'],
    phone: {
      iphone: step(['Sambungkan iPhone', 'Connect an iPhone'], [
        ['Pindai QR dengan Kamera. Halaman AROES terbuka di Safari.', 'Scan the QR with the Camera. AROES opens in Safari.'],
        ['Ketuk **Salin kode sambung**.', 'Tap **Copy pairing code**.'],
        ['Di Safari ketuk **Bagikan**, lalu **Tambah ke Layar Utama**.', 'In Safari tap **Share**, then **Add to Home Screen**.'],
        ['Buka AROES dari ikonnya, tempel di **Kode sambung**, ketuk **Pakai kode sambung**.', 'Open AROES from its icon, paste into **Pairing code**, tap **Use pairing code**.']
      ]),
      android: step(['Sambungkan HP Android', 'Connect an Android phone'], [
        ['Pindai QR dengan kamera dan buka tautannya di Chrome.', 'Scan the QR with the camera and open the link in Chrome.'],
        ['Ketuk **Pakai kode sambung**.', 'Tap **Use pairing code**.'],
        ['Sesudah masuk, menu titik tiga Chrome, **Instal aplikasi** atau **Tambahkan ke layar utama**.', 'After signing in, open the Chrome three-dot menu, **Install app** or **Add to home screen**.']
      ]),
      desktop: step(['Sambungkan komputer ini', 'Connect this computer'], [
        ['Salin kode sambung dari spreadsheet.', 'Copy the pairing code from the spreadsheet.'],
        ['Tempel di **Kode sambung** pada layar awal AROES, klik **Pakai kode sambung**.', 'Paste it into **Pairing code** on the AROES start screen and click **Use pairing code**.']
      ])
    },
    login: step(['Masuk', 'Sign in'], [
      ['Cek email akun Google-mu (juga folder spam) untuk **kode 6 digit**.', 'Check the email of your Google account (spam too) for a **6-digit code**.'],
      ['Pastikan alamat email yang disebut di layar itu milikmu, isi kodenya, ketuk **Verifikasi**.', 'Make sure the email address shown on screen is yours, enter the code, tap **Verify**.'],
      ['Buat **passcode 6 digit**. Face ID atau sidik jari bisa diaktifkan sesudahnya.', 'Create a **6-digit passcode**. Face ID or fingerprint can be turned on afterwards.']
    ], ['Selesai. Di menu **Dana**, isi saldo awal tiap sumber yang kamu pakai.', 'Done. In **Funds**, enter the opening balance of each source you use.']),
    troubleTitle: ['Kalau macet', 'If you get stuck'],
    trouble: [
      [['Menu AROES tidak muncul', 'The AROES menu is missing'], ['Muat ulang spreadsheet dan tunggu beberapa detik. Di HP, pastikan dibuka di browser dengan tampilan desktop, bukan di aplikasi Google Sheets.', 'Reload the spreadsheet and wait a few seconds. On a phone, use the browser in desktop view, not the Google Sheets app.']],
      [['Alamat ditolak', 'The address is rejected'], ['Harus berakhiran /exec dan **Who has access: Anyone**.', 'It must end in /exec with **Who has access: Anyone**.']],
      [['Kode sambung ditolak', 'The pairing code is rejected'], ['Sudah dipakai atau lewat 30 menit. Buat yang baru dari menu AROES.', 'It was used or is older than 30 minutes. Create a new one from the AROES menu.']],
      [['Email kode tidak datang', 'The email does not arrive'], ['Cek spam dan akun Google yang dipakai menyalin template. Tunggu 1 menit sebelum kirim ulang.', 'Check spam and the Google account that copied the template. Wait 1 minute before resending.']]
    ],
    safety: ['Jangan bagikan kode sambung, QR, alamat /exec, atau kode dari email, termasuk lewat screenshot. Pakai hanya kode dari spreadsheet milikmu sendiri. AROES tidak pernah meminta password atau PIN mobile banking.', 'Never share the pairing code, QR, /exec address or emailed code, screenshots included. Only use a code from your own spreadsheet. AROES never asks for a mobile banking password or PIN.']
  };

  A.GUIDE = [
    {
      id: 'mulai',
      title: ['Memulai', 'Getting started'],
      items: [
        item(['Server milikmu sendiri', 'Your own server'], [
          'Data disimpan di Google Sheet dan Apps Script di akun Google-mu. Cara termudah: salin tautan template, pilih menu AROES lalu 1. Pasang AROES, deploy sebagai Web app, lalu 2. Sambungkan HP.',
          'Your data lives in a Google Sheet and Apps Script in your own Google account. Easiest way: open the template copy link, choose the AROES menu then install, deploy as a web app, then connect your phone from the same menu.']),
        item(['Pasang di layar utama', 'Add to the home screen'], [
          'Pasang AROES supaya terbuka seperti aplikasi.',
          'Install AROES so it opens like an app.'], {
          iphone: ['iPhone: buka di Safari, Bagikan, Tambahkan ke Layar Utama.', 'iPhone: open in Safari, Share, Add to Home Screen.'],
          android: ['Android: buka di Chrome, menu titik tiga, Instal aplikasi atau Tambahkan ke layar utama.', 'Android: open in Chrome, three-dot menu, Install app or Add to home screen.'],
          desktop: ['Komputer: di Chrome atau Edge klik ikon instal di kolom alamat.', 'Computer: in Chrome or Edge click the install icon in the address bar.']
        }),
        item(['Sambung dan verifikasi', 'Connect and verify'], [
          'Pakai kode sambung (berlaku 30 menit, sekali pakai) atau alamat server dan kode rahasia. Setiap perangkat baru juga harus memasukkan kode 6 digit dari email pemilik server. Satu database bisa dipakai di beberapa perangkat, paling banyak 10.',
          'Use a pairing code (valid 30 minutes, single use) or the server address and secret code. Every new device must also enter a 6-digit code emailed to the server owner. One database works on several devices, up to 10.']),
        item(['Isian awal', 'First-run setup'], [
          'Muncul sekali sesudah tersambung. Langkah 1 (nama panggilan, tanggal lahir) dan 2 (negara, mata uang utama) wajib. Langkah 3 (gaji tetap atau tidak tetap, tanggal gajian atau Tidak tentu, sumber dana yang sering dipakai) dan 4 (sampai 3 target keuangan, semua angka boleh kosong) bisa dilewati. Ubah kapan saja di Pengaturan, Profil. Bila tanggal gajian Tidak tentu, Sisa Aman dihitung sampai akhir bulan. Perlu server 1.20.0.',
          'Shown once after connecting. Step 1 (nickname, birth date) and step 2 (country, main currency) are required. Step 3 (fixed or irregular income, payday or No fixed date, sources you use often) and step 4 (up to 3 financial goals, all amounts optional) can be skipped. Change them any time in Settings, Profile. With no fixed payday, Safe to Spend runs to the end of the month. Needs server 1.20.0.']),
        item(['Isi saldo awal', 'Set opening balances'], [
          'Di Dana, isi saldo tiap sumber sekali saja dan matikan yang tidak dipakai. AROES tidak bisa membaca saldo bank.',
          'In Funds, enter each source balance once and switch off the ones you do not use. AROES cannot read bank balances.'])
      ]
    },
    {
      id: 'catat',
      title: ['Mencatat transaksi', 'Recording'],
      items: [
        item(['Tombol Tambah', 'The Add button'], [
          'Catat pengeluaran, pemasukan, atau pindah dana: nominal, kategori, sumber dana, tanggal, dan catatan. Biaya admin bisa diisi dengan tombol cepat.',
          'Record spending, income or a transfer: amount, category, source, date and note. Admin fees have quick buttons.']),
        item(['Catat dari foto', 'Record from a photo'], [
          'Pilih Kamera (langsung memotret), Foto (galeri), atau Dokumen PDF; lampiran dan impor mutasi memakai tiga pilihan yang sama, di komputer tanpa Kamera. Foto struk atau screenshot dibaca lewat Google Drive milikmu. Hasilnya kamu periksa dulu sebelum disimpan. Teks berisi OTP ditolak.',
          'Choose Camera (take a picture right away), Photo (gallery) or PDF Document; attachments and statement import offer the same three, without Camera on a computer. A receipt or screenshot is read through your own Google Drive. You check the result before it is saved. Text containing an OTP is refused.']),
        item(['Catat otomatis dari notifikasi bank', 'Auto-record from bank notifications'], [
          'Transaksi dari notifikasi tercatat sendiri dan bisa dikoreksi kemudian. OTP disaring di HP sebelum ada data yang dikirim. Cek Pengaturan, Log notifikasi, atau Uji baca notifikasi.',
          'Transactions from notifications are saved automatically and can be corrected later. OTPs are filtered on the phone before anything is sent. See Settings, Notification log, or Test notification reading.'], {
          iphone: ['iPhone: satu otomasi Pintasan per aplikasi bank (butuh iOS 27). Isi notifikasi diambil dari variabel Notification, dan Confirm Before Run dimatikan. Tokopedia Card: isi app dengan Tokopedia dan beri nama sumber kartu kreditmu Tokopedia Card (server 1.22.5). Pembayaran tagihannya tercatat tanpa nominal dan Perlu Dicek: buka, isi nominal dan sumber dana, lalu simpan (1.23.0). SPayLater memakai pintasan Shopee yang sama: buat sumber kartu bernama SPayLater (1.24.0). Di dompet digital, kata terima menambah saldo dan transfer atau transferan menguranginya (1.24.1), kecuali orang lain yang mentransfer. Dana masuk dan top up menambah; pembayaran, dana keluar, dan dipotong mengurangi (1.24.2). Pembayaran kartu kredit/paylater BCA menjadi pindah dana ke kartu bernama BCA, cicilan BCA diabaikan, dan catatan manual serta otomatis yang sama dalam 30 menit ditandai Perlu Dicek (1.25.0). Di Pengaturan, Log Notifikasi, tiap notifikasi bisa dikoreksi atau dijadikan transaksi (1.26.1) atau pengingat (1.27.0): tombol Tambah transaksi dan Tambah pengingat (1.27.1). Debit bank dan top up dompet digital yang berdekatan, selisih Rp1.000, dicatat sebagai satu Pindah Dana berbiaya Rp1.000 (server 1.28.0). Kartu kredit dan paylater: isi limit, lalu salah satu dari limit terpakai atau limit tersedia (1.29.0). Ikon sendiri: buka sumber dana atau aset, ketuk Unggah ikon di paling bawah (server 1.30.0); PNG transparan tampil tanpa bingkai (1.30.3). Dompet digital: transaksi masuk menambah saldo, transaksi keluar mengurangi, transaksi saja dicatat keluar dan Perlu Dicek (server 1.31.0). Dana: tiap jenis sumber punya bagian sendiri; di Atur urutan, urutan bagian di Dana dan Aset bisa diubah (1.32.0). Tampilan Berlapis, nomor rekening kecil, bagian Dana dan Aset bisa dilipat dengan panah, urutan bagian Charts bisa diatur, dan biaya cepat tambahan diisi di Pengaturan, Pencatatan; nominal di Riwayat berwarna hijau, merah, dan kuning (1.33.1); kategori buatan sendiri bisa memilih ikon dari 267 ikon (server 1.32.0), keypad berbingkai biru neon, dan semua lipatan bergerak mulus (1.34.0); keterangan top up menyebut dompet digital dan kartu elektronik (1.34.1); di Anggaran, judul dan ringkasan selalu tampil dan hanya daftar kategori yang dilipat lewat tombol Lihat Rincian, awalnya tertutup, dan Rincian di Pengeluaran per Kategori ikut bergerak mulus (1.34.3); Tambah Sumber Dana dan Tambah Kartu e-money punya tombol ikon, kartu e-money punya Cek Saldo sebelum ditambah, sumber berbeda mata uang menampilkan padanannya di bawah nominal, rata kanan (1.35.1), mata uang di samping kolom saldo saat menambah sumber dana (1.35.2), serta tulisan Kurs per tanggal satu kali tepat di bawah perkiraan gabungan mata uang di kartu total Beranda, Dana, dan Aset (1.35.5), serta Tambah Transaksi dengan garis tepi panel berupa bayangan lembut (1.36.2) dan tombol Bagi untuk membagi tagihan dengan teman: porsi yang belum dibayar masuk kartu Teman yang Berutang di Beranda, dan ditandai lunas dari transaksi masuk, input manual, atau Riwayat (1.37.0, server 1.33.0); biaya admin ikut dibagi dan teman yang sudah membayar langsung tidak dicatat sebagai pemasukan (1.37.1), serta pilihan Anggap Lunas untuk mentraktir teman (1.37.2); pilihan pelunasan berupa daftar bertumpuk, kartu Beranda diseragamkan, dan anggota dipisah garis (1.37.3); teman yang dicentang sudah membayar dicatat sebagai pemasukan Perlu Dicek untuk dipilihkan sumber dananya (1.37.4), Split Bill per item dari foto struk dengan avatar anggota, yang membayar Saya atau Anggota Lain, kartu Utangmu di Beranda dengan pengingat otomatis dan pertanyaan saat nominal pengeluaran sama dengan utang, serta pembaca struk yang lebih teliti untuk pajak, service, biaya lain, dan pembulatan (1.38.0, server 1.33.1), Tambah Transaksi satu baris dengan tombol pengingat berupa ikon dan pengingat yang bisa ditautkan juga di Pemasukan dan Pindah Dana (1.38.2, server 1.33.2), Split Bill dengan nama di bawah avatar, item awalnya belum dibagi, dan jumlah, harga satuan, serta total item bisa diedit (1.38.4), dan Pengaturan punya Bantuan dan FAQ dengan daftar nama untuk pencatatan otomatis (1.35.0); setiap versi website baru menampilkan pop-up Aplikasimu Sudah Diperbarui berisi yang baru per halaman (1.33.0). Jendela pembaruan server menampilkan yang baru di versi terbaru (1.30.1). Notifikasi Livin\' "Dana Rp... masuk / didebit" dikenali mulai server 1.22.4. Notifikasi Financial Diary myBCA (You spent, You earned) dikenali sejak server 1.22.3.', 'iPhone: one Shortcuts automation per bank app (needs iOS 27). Take the text from the Notification variable and switch Confirm Before Run off. myBCA Financial Diary notifications (You spent, You earned) are read from server 1.22.3.'],
          android: ['Android: lewat aplikasi otomasi seperti MacroDroid, dengan saringan OTP. Belum diuji di HP asli.', 'Android: through an automation app such as MacroDroid, with an OTP filter. Not yet tested on a real phone.']
        }),
        item(['Lampiran', 'Attachments'], [
          'Bukti foto atau PDF boleh dilampirkan. Disimpan di folder pribadi Google Drive-mu. Pengingat juga bisa dilampiri bukti saat ditandai selesai (1.42.0).',
          'You may attach a photo or PDF as proof. It is kept in a private folder in your Google Drive. A reminder can also get proof attached when you mark it done (1.42.0).']),
        item(['Riwayat', 'History'], [
          'Cari dan saring transaksi. Ketuk satu untuk mengubah atau menghapusnya; keduanya minta konfirmasi.',
          'Search and filter transactions. Tap one to edit or delete it; both ask you to confirm.'])
      ]
    },
    {
      id: 'dana',
      title: ['Dana, kartu, dan aset', 'Funds, cards and assets'],
      items: [
        item(['Sumber dana', 'Sources of funds'], [
          'Rekening, e-wallet, deposito, tunai, tabungan, kartu kredit, paylater, dan e-money. Detailnya menampilkan aktivitas bulan ini. Nomor rekening bisa disalin dengan satu ketukan. Pemasangan baru mulai dari daftar kosong: tambah sumber lewat tombol Tambah sumber di kanan atas Dana; isiannya mengikuti jenis dan saldo bisa diambil dari screenshot.',
          'Bank accounts, e-wallets, deposits, cash, savings, credit cards, PayLater and e-money. Each shows this month’s activity. Account numbers copy with one tap. A new install starts with an empty list: add one with the Add source button at the top right of Funds; the fields follow the type, and the balance can come from a screenshot.']),
        item(['Atur urutan', 'Reorder'], [
          'Di Dana dan Aset ketuk Atur Urutan (tulisan kecil di atas daftar). Seret pegangannya atau pakai tombol naik dan turun, lalu Simpan. Dana: sumber dana, kartu e-money, dan kartu kredit diurutkan per bagiannya, dan urutan sumber dana ikut dipakai saat memilih sumber. Aset: urutan kelompok, aset di dalam kelompok, dan pantauan harga; Beranda mengikuti. Kembalikan Urutan Awal ada di bawah lembar. Ikut ke semua perangkat dengan server 1.21.0; sebelumnya urutan sumber dana dan aset tersimpan di perangkat itu saja.',
          'In Funds and Assets tap Reorder (small text above the list). Drag the handle or use the up and down buttons, then Save. Funds: sources, e-money cards and credit cards are ordered within their own part, and the source order is also used when picking a source. Assets: group order, assets inside a group and the watchlist; Home follows. Restore the Default Order is at the bottom of the sheet. It follows you to every device with server 1.21.0; before that, the order of sources and assets stays on that device.']),
        item(['Scan foto atau PDF', 'Scan a photo or PDF'], [
          'Semua layar scan (nota, bukti transfer, daftar mutasi, saldo) menerima foto atau PDF. PDF berteks dibaca di perangkat; PDF hasil scan (maksimal 3 halaman) diubah jadi gambar lalu dibaca OCR di akun Google-mu. PDF berpassword tidak dibuka, dan AROES tidak meminta passwordnya.',
          'Every scan screen (receipt, transfer proof, statement list, balance) accepts a photo or a PDF. PDFs with text are read on the device; scanned PDFs (up to 3 pages) are turned into a picture and read by OCR in your Google account. Password-protected PDFs are not opened, and AROES never asks for the password.']),
        item(['Donat pengeluaran per kategori', 'Spending by category donut'], [
          'Di halaman Grafik, ketuk satu irisan untuk melihat persen, nama, dan nominalnya di tengah. Lihat Riwayat membuka daftar transaksi; Lihat Rincian menampilkan semua kategori. Tujuh kategori terbesar berwarna sendiri; sisanya digabung jadi Kategori Lain.',
          'On the Charts page, tap a slice to see its percentage, name and amount in the middle. View History opens the transactions; Show Details lists every category. The seven largest categories get their own colour; the rest are grouped as Other Categories.']),
        item(['Impor mutasi bank', 'Import a bank statement'], [
          'Di Dana ketuk Impor Mutasi (atau dari detail sumber dana), pilih e-statement myBCA atau Livin’ (PDF) atau foto/screenshotnya. Periksa daftar, kategori, dan yang bertanda Sudah Tercatat, lalu simpan. Saldo bisa disamakan dengan saldo akhir statement. PDF dibaca di HP; foto dibaca OCR di akun Google-mu. AROES tidak meminta password PDF.',
          'In Funds tap Import Statement (or from a source), choose a myBCA or Livin’ e-statement (PDF) or a photo of it. Check the list, categories and lines marked Already Recorded, then save. The balance can be set to the closing balance. PDFs are read on the phone; photos by OCR in your Google account. AROES never asks for a PDF password.']),
        item(['Impor dari screenshot riwayat', 'Import from history screenshots'], [
          'Impor Mutasi juga menerima screenshot daftar riwayat: myBCA (Cashflow - Spending dan Earning) dan riwayat transaksi Livin’. Boleh beberapa gambar sekaligus. Pastikan tanggalnya ikut terfoto; baris yang tanggalnya tidak terbaca bisa diisi di layar periksa. Screenshot riwayat tidak memuat saldo, jadi periksa tiap baris. Screenshot e-Statement Mandiri juga bisa; sertakan semua halaman supaya saldonya cocok. Pindah dana antar rekeningmu sendiri: ubah pilihan barisnya menjadi Pindah ke atau Pindah dari. Gambar yang saling tumpang tindih bisa membuat baris ganda.',
          'Import Statement also takes screenshots of history lists: myBCA (Cashflow - Spending and Earning) and the Livin’ transaction history. Several images at once are fine. Keep the dates in the picture; a line whose date could not be read can be filled in on the review screen. History screenshots carry no balance, so check each line. Screenshots of a Mandiri e-Statement work too; include every page so the balances match. For transfers between your own accounts, change the line to Move to or Move from. Overlapping screenshots can produce double lines.']),
        item(['Mata uang asing', 'Foreign currency'], [
          'Di form transaksi ketuk Mata Uang Asing, pilih mata uangnya. Isi salah satu: nominal asing atau nominal dari sumber dana; yang lain terisi menurut kurs, dan kursnya ditampilkan. Bila yang diisi nominal asing, transaksi diberi tag Konversi Otomatis: buka lagi, masukkan nominal yang benar-benar terdebit, lalu simpan. Berlaku juga saat Tandai Selesai dan autodebit pengingat. Perlu server 1.12.0.',
          'In the transaction form tap Foreign Currency and pick it. Fill either the foreign amount or the amount from your source; the other follows the rate, which is shown. If you typed the foreign amount the transaction is tagged Auto Conversion: open it, enter what was actually debited and save. Also applies to Mark as Done and reminder autodebit. Needs server 1.12.0.']),
        item(['Penyesuaian saldo', 'Balance adjustments'], [
          'Saat saldo diisi ulang dan berbeda dari catatan, pilih Simpan sebagai Penyesuaian (tidak dihitung pemasukan atau pengeluaran) atau Catat sebagai Transaksi. Riwayatnya ada di detail sumber dana. Perlu server 1.10.0.',
          'When you enter a balance that differs from the record, choose Save as Adjustment (not counted as income or expense) or Record as a Transaction. The history is on the source detail. Needs server 1.10.0.']),
        item(['Cocokkan saldo awal bulan', 'Monthly balance check'], [
          'Tanggal 1 ada satu notifikasi gabungan (diulang tanggal 4 bila belum selesai). Ketuk, lalu pilih Sudah Cocok atau Perbarui Saldo per sumber. Hanya sumber aktif yang nilainya bukan 0; bisa dimatikan per sumber atau seluruhnya di Pengaturan, Notifikasi.',
          'On the 1st you get one combined notification (repeated on the 4th if unfinished). Tap it, then choose It Matches or Update Balance for each source. Only active sources not at 0; turn it off per source or entirely in Settings, Notifications.']),
        item(['Pengingat sumber yang diam', 'Quiet source reminder'], [
          'Buka satu sumber dana, nyalakan Ingatkan Kalau Tidak Ada Transaksi, lalu isi jarak hari (bawaan 7). Notifikasi tanpa nominal dikirim bila sumber yang dipakai dan nilainya bukan 0 tidak punya uang masuk, keluar, pindah, atau isi saldo selama itu, dan diulang tiap siklus. Perlu server 1.9.0 dan notifikasi aktif.',
          'Open a source, turn on Remind Me When There Is No Activity and set the interval in days (7 by default). A notification without amounts is sent when a source that is in use and not at 0 has no money in, out, moved or balance update for that long, and repeats every cycle. Needs server 1.9.0 and notifications on.']),
        item(['Perangkat terhubung', 'Connected devices'], [
          'Pengaturan, Keamanan & Privasi, Lihat Perangkat. Keluarkan perangkat yang tidak dikenal: aksesnya putus seketika, salinan datanya dihapus saat ia tersambung internet, dan kamu menerima email konfirmasi. Bukan kamu? Keluarkan perangkat yang tidak dikenal, lalu ketuk Bukan Saya? Amankan Akun: kode rahasia diganti dan semua perangkat yang tersisa diminta kode 6 digit dari email lagi, masing-masing satu kode (sekali pakai; jarak kirim 60 detik, paling banyak 5 per jam). Data tetap. Sesudahnya perbarui kode rahasia di Pintasan HP. Daftar perlu server 1.13.0; Amankan Akun perlu 1.15.0.',
          'Settings, Security & Privacy, View Devices. Remove one you don’t recognise: access ends at once, its data copy is erased when it is next online, and you get a confirmation email. Not you? Remove the unknown device, then tap Not Me? Secure Account: the secret code is replaced and every remaining device is asked for a 6-digit email code again, one code each (single use; 60 seconds between sends, 5 per hour at most). Data stays. Then update the secret code in your phone shortcut. The list needs server 1.13.0; Secure Account needs 1.15.0.']),
        item(['Gerakan dan lembar', 'Motion and sheets'], [
          'Antar menu bawah, halaman cukup memudar cepat; Pengaturan, Riwayat, dan Notifikasi bergeser sedikit. Lembar yang muncul dari bawah bisa ditutup dengan menarik bagian atasnya ke bawah. Bila Kurangi Gerakan aktif di HP, semua animasi dimatikan.',
          'Bottom menu pages simply fade; Settings, History and Notifications shift slightly. Sheets that rise from the bottom close when you pull their top edge down. With Reduce Motion on, animations are off.']),
        item(['Ringkasan mingguan', 'Weekly summary'], [
          'Setiap Minggu mulai pukul 19.00 (jam HP) muncul di daftar notifikasi: skor 0-100, jumlah catatan, hari mencatat, perubahan pengeluaran, grafik 7 hari, paling banyak 3 saran dari 3 bidang berbeda (anggaran, pengeluaran, pengingat, kebiasaan mencatat, arus kas), dan satu kartu target. Skor: patuh anggaran 40, pengingat tepat waktu 30, rajin mencatat 20, transaksi otomatis sudah dicek 10; bagian yang tidak terpakai dibagi ke yang lain. Minggu dengan kurang dari 3 catatan hanya berisi ajakan mencatat. Dihitung aturan tetap di Apps Script milikmu, tanpa layanan AI luar; notifikasinya tanpa nominal. Matikan di Pengaturan, Notifikasi. Ini panduan umum dari catatanmu, bukan nasihat keuangan. Perlu server 1.20.0.',
          'Every Sunday from 19:00 (phone time) it appears in the notification list: a 0-100 score, record count, days logged, spending change, a 7-day chart, up to 3 tips from 3 different areas (budget, spending, reminders, logging habits, cash flow) and one goal card. Score: staying in budget 40, reminders on time 30, logging 20, automatic records checked 10; unused parts are spread over the rest. A week with fewer than 3 records only invites you to log. Worked out by fixed rules in your own Apps Script, with no outside AI service; the notification shows no amounts. Switch it off in Settings, Notifications. General guidance from your records, not financial advice. Needs server 1.20.0.']),
        item(['Sensor nominal', 'Hidden amounts'], [
          'Nominal disensor saat aplikasi dibuka; ketuk tombol mata untuk melihat. Kalau tidak mau disensor sama sekali, nyalakan Matikan Sensor Nominal Permanen di Pengaturan, Keamanan & Privasi (berlaku per perangkat).',
          'Amounts are hidden when the app opens; tap the eye to reveal. To never hide them, turn on Turn Off Amount Hiding Permanently in Settings, Security & Privacy (per device).']),
        item(['Kartu kredit dan paylater', 'Credit cards and PayLater'], [
          'Isi limit untuk melihat sisa limit dan tagihan. Kartu kredit hanya menyimpan 4 angka terakhir; jangan isi PIN atau CVV.',
          'Set a limit to see what is left and what you owe. Credit cards keep only the last 4 digits; never enter a PIN or CVV.']),
        item(['Limit sementara kartu kredit', 'Temporary credit limit'], [
          'Di panel kartu kredit atau paylater yang sudah punya limit, buka Naikkan Limit Sementara. Isi limit selama masa kenaikan, tanggal mulai, dan tanggal akhir. Selama tanggal itu, sisa limit, batang, Safe to Spend, dan pengecekan autodebit memakai limit sementara; sesudah tanggal akhir limit kembali ke limit biasa dengan sendirinya. Hapus kapan saja dengan tombol Hapus. Perlu server 1.35.0 (1.44.0).',
          'In the panel of a credit card or PayLater that has a limit, open Raise Limit Temporarily. Enter the limit for the period, a start date and an end date. During those dates the remaining limit, the bar, Safe to Spend and the autodebit check use the temporary limit; after the end date the limit returns to the usual one by itself. Remove it any time with Remove. Needs server 1.35.0 (1.44.0).']),
        item(['Split Bill: PDF dan mata uang', 'Split Bill: PDF and currency'], [
          'Saat Split Bill aktif, ada kolom Mata Uang Tagihan (awalnya mata uang utama) dan tombol Ekspor PDF. Bila mata uang tagihan berbeda dari sumber dana yang membayar, pengeluaranmu dicatat dalam mata uang sumber dana menurut kurs, lengkap dengan nominal asingnya (diberi tanda Konversi Otomatis); kursnya harus sudah ada. PDF memuat item dan siapa yang ikut, biaya lain, total, dan porsi tiap orang; dibagikan lewat lembar Bagikan, atau diunduh bila perangkat tidak punya (1.44.0).',
          'While Split Bill is on there is a Bill Currency field (your main currency at first) and an Export PDF button. If the bill currency differs from the paying source, your expense is recorded in the source currency at the exchange rate, with the foreign amount kept (tagged Auto Conversion); the rate must already exist. The PDF lists the items and who shares them, other charges, the total and each person\'s share; it is shared through the share sheet, or downloaded when the device has none (1.44.0).']),
        item(['Split Bill: tautan untuk teman', 'Split Bill: link for friends'], [
          'Saat Split Bill aktif dan kamu yang membayar, tekan Bagikan Tautan lalu kirim tautannya ke teman. Halaman publiknya terbuka di browser teman tanpa aplikasi dan hanya menampilkan tagihan itu; isinya ada di bagian # tautan sehingga tidak dikirim ke GitHub. Teman menekan namanya lalu Saya sudah bayar (dua kali ketuk). Kamu menerima notifikasi (tanpa nominal) dan di Utang Teman muncul tanda Menandai sudah bayar; status utang baru berubah setelah kamu sendiri menekan Sudah Dibayar, atau Belum terima untuk menolak. Satu teman hanya bisa menandai sekali, dan tiap tagihan punya kode acak sendiri. Tautan memuat alamat Apps Script milikmu; bagikan hanya kepada yang ikut. Butuh Apps Script 1.36.0 (1.45.0).',
          'While Split Bill is on and you paid, tap Share Link and send it to a friend. The public page opens in the friend\'s browser without the app and shows only that bill; its content sits in the # part of the link so it is not sent to GitHub. The friend taps their name, then I have paid (two taps). You get a notification (no amounts) and Friends Who Owe You shows a Marked as paid tag; the debt only changes once you press Paid yourself, or Not received to reject. A friend can mark only once, and each bill has its own random code. The link contains your Apps Script address; share it only with the people involved. Needs Apps Script 1.36.0 (1.45.0).']),
        item(['Pengingat: padanan dan tombol mata', 'Reminders: equivalents and eye button'], [
          'Kartu pengingat kini menampilkan padanan mata uang utama bila mata uangnya berbeda, ditambah mata uang setempat saat kamu di luar negeri. Tab Daftar punya tombol mata untuk menyembunyikan atau menampilkan nominal, seperti tab Berulang (1.45.0).',
          'Reminder cards now show the main-currency equivalent when the currency differs, plus the local currency while you are abroad. The List tab has an eye button to hide or show amounts, like the Recurring tab (1.45.0).']),
        item(['Kartu e-money', 'E-money cards'], [
          'Beranda menampilkan saldo; tombol Cek saldo, Update saldo, dan Top up ada di menu Dana. Membaca dan menulis kartu dilakukan aplikasi lain (Tokopedia, Shopee, bank), lalu saldonya dicatat di AROES.',
          'Home shows balances; Check balance, Update card and Top up are in Funds. Another app (Tokopedia, Shopee, your bank) reads and writes the card, then you record the balance in AROES.'], {
          iphone: ['iPhone: lewat Shopee hanya Mandiri e-money. Tautan web toko dibuka di Safari.', 'iPhone: through Shopee only Mandiri e-money works. Store web links open in Safari.']
        }),
        item(['Aset', 'Assets'], [
          'Saham, kripto, reksa dana, emas, obligasi, dan lainnya, beserta pantauan harga. Nilainya dicatat sekali sehari untuk grafik.',
          'Stocks, crypto, mutual funds, gold, bonds and others, plus a price watchlist. Values are recorded once a day for the charts.']),
        item(['Utang teman', 'Friends who owe you'], [
          'Bagian tagihan yang kamu talangi dicatat per teman di Teman yang Berutang di Beranda dan dipantau sampai dibayar. Talangan Teman versi lama tidak ada lagi di Dana: sisa lamanya menjadi satu utang bernama Talangan lama (1.39.0).',
          'The part of a bill you paid for others is recorded per friend in Friends Who Owe You on Home and tracked until it is repaid. The old Friends Owe Me section is gone from Funds: any old balance became one debt named Earlier owed (1.39.0).']),
        item(['Tampilan kartu di Dana', 'Card view in Funds'], [
          'Di Dana, ketuk ikon kartu di kanan atas daftar untuk melihat sumber dana bank, kartu e-money, dan kartu kredit/paylater sebagai kartu; ikon garis mengembalikan tampilan list. Tiap bagian tetap sendiri. Kartu tengah di depan dan kartu di kiri dan kanannya bertumpuk di belakang; geser kiri atau kanan untuk mengganti, berputar tanpa ujung. Isinya sama dengan list: saldo, batang, dan keterangan Bulan ini, nomor kartu atau rekening di bawah dengan tombol salin (empat angka saja ditulis rapat, mis. ••••8806), dan jenisnya di kanan atas (Tabungan, NFC, Kredit). Lambang contactless ada di tengah kanan tiap kartu. Ketuk kartu membuka detail seperti biasa. Ketuk pensil di kanan bawah kartu untuk mengganti warnanya; tulisan menyesuaikan terang atau gelap. Warna bergradasi dan tersimpan di spreadsheetmu lewat penyimpanan ikon (tanpa update Apps Script), jadi sama di semua perangkat (1.41.0, gradasi 1.42.0). Di bagian kartu e-money ada tiga tombol (Cek Saldo, Update Saldo, Top Up) yang selalu untuk kartu yang sedang di depan, dan di bagian kartu kredit/paylater ada catatan bahwa limitnya tidak dihitung dalam total saldo (1.42.0).',
          'In Funds, tap the card icon at the top right of the list to see bank, e-money and credit/PayLater sources as cards; the lines icon goes back to the list. Each section stays separate. The middle card is in front and the cards on its left and right are stacked behind it; swipe left or right to change, with no end (it loops). The content matches the list: balance, bar and This Month line, the card or account number at the bottom with a copy button (a 4-digit number is written tightly, e.g. ••••8806), and the type at the top right (Savings, NFC, Credit). The contactless symbol sits at the middle right of each card. Tapping a card opens its details as usual. Tap the pencil at the bottom right of a card to change its colour; the text adjusts to light or dark. The colour is saved in your spreadsheet through the icon store (no Apps Script update), so it is the same on every device (1.41.0, gradient 1.42.0). The e-money section has three buttons (Check Balance, Update Balance, Top Up) that always act on the card in front, and the credit/PayLater section notes that limits are not counted in your total balance (1.42.0).']),
        item(['Membaca foto struk', 'Reading receipt photos'], [
          'Saat foto atau dokumen dibaca, fotonya tampil dengan garis pindai dan teks tahap, lalu Selesai. Jumlah, harga satuan, dan total tiap item bisa diedit; Total di Nota ikut berubah, kecuali kamu mengetik totalnya sendiri (1.39.9). Bila total saat Simpan berbeda dari yang terbaca, muncul pengingat berisi selisihnya dengan pilihan Cek Ulang atau Tetap Proses, juga di Split Bill (1.40.0). Animasi baca yang sama dipakai di Impor Mutasi Bank. Sub-menu berharga 0 tampil bersarang di bawah induknya.',
          'While a photo or document is read it shows a scan line and stage text, then Done. Quantity, unit price and amount of each item can be edited; the Receipt Total follows, unless you typed the total yourself (1.39.9). If the total at Save differs from what was read, a reminder shows the difference with Check Again or Process Anyway, in Split Bill too (1.40.0). The same reading animation is used in Import Bank Statement. Zero-price sub-items are nested under their parent.'])
      ]
    },
    {
      id: 'pantau',
      title: ['Beranda dan grafik', 'Home and charts'],
      items: [
        item(['Sisa Aman Dibelanjakan', 'Safe to Spend'], [
          'Kartu di Beranda: saldo siap pakai (bank, e-wallet, tunai yang saldonya sudah diisi) dikurangi tagihan pengingat yang jatuh tempo sebelum gajian berikutnya, termasuk yang terlewat, lalu dibagi jumlah hari. Ketuk Rincian untuk melihat tagihannya, mengubah tanggal gajian (awal 25), atau memilih sumber yang dihitung. Pengingat tanpa perkiraan biaya, urusan aset, dan autodebit dari kartu kredit tidak dihitung. Ini perkiraan dari catatanmu, bukan saldo bank. Menyimpan pengaturannya perlu server 1.16.0.',
          'A card on Home: ready money (banks, e-wallets and cash with a balance entered) minus reminder bills due before your next payday, overdue ones included, divided by the days left. Tap Details to see the bills, change the payday (25 at first) or pick which sources count. Reminders without an estimated cost, asset ones and autodebits from a credit card are not counted. It is an estimate from your records, not a bank balance. Saving its settings needs server 1.16.0.']),
        item(['Anggaran per kategori', 'Category budgets'], [
          'Di Grafik, ketuk Atur Anggaran. Isi gaji bulanan (mis. 15 juta), lalu bagi per kategori (mis. makan 2 juta, mobil 4 juta); sisa yang belum dibagi dan persennya langsung terlihat. Jatah Lain-lain menampung semua kategori tanpa jatah sendiri, dan kategori baru bisa dibuat di layar itu. Kosongkan untuk menghapus. Hitungannya per bulan kalender, biaya admin masuk kategori Biaya, dan hanya mata uang anggaran itu. Barisnya berlabel Mendekati batas (kuning, 80%), Habis, atau Terlampaui (merah). Saat terpakai 80% dan 100% muncul pemberitahuan di Beranda, daftar notifikasi, dan notifikasi HP tanpa nominal, masing-masing sekali sebulan. Matikan di Pengaturan, Notifikasi. Perlu server 1.16.1.',
          'In Charts, tap Set Budgets. Enter your monthly income, then divide it by category; what is left and each share show at once. Everything else covers all categories without their own limit, and you can create a new category there. Leave a field empty to remove it. Budgets run per calendar month, admin fees count under Fees, and only that currency is counted. Rows are labelled Near the limit (amber, 80%), Used up or Over limit (red). At 80% and 100% you get a notice on Home, in the notification list and on your phone without amounts, once each per month. Switch it off in Settings, Notifications. Needs server 1.16.1.']),
        item(['Pilihan tambahan', 'Custom choices'], [
          'Pengaturan, Pencatatan, Pilihan Tambahan: tambah kategori pengeluaran (4), pemasukan (3), pindah dana (2), atau jenis aset (3). Jumlahnya dibatasi supaya tampilan tetap rapi. Jenis aset yang masih dipakai tidak bisa dihapus. Jenis aset sendiri perlu server 1.16.0.',
          'Settings, Recording, Custom Choices: add expense (4), income (3) or transfer (2) categories, or asset types (3). The number is limited to keep screens tidy. An asset type still in use cannot be removed. Own asset types need server 1.16.0.']),
        item(['Beranda', 'Home'], [
          'Total dana atau aset, pemasukan dan pengeluaran per periode, lalu Sisa Aman. Kotak Perlu Perhatian mengumpulkan pengingat terlewat, transaksi yang perlu dicek, dan peringatan anggaran. Di bawahnya tiga pengingat terdekat, perbandingan dengan periode lalu (Lihat Semua memanjangkan kartunya untuk sisanya), dan tiga transaksi terbaru.',
          'Total funds or assets, income and spending for a period, then Safe to Spend. Needs Attention gathers overdue reminders, transactions to check and budget warnings. Below it: three upcoming reminders, the comparison with the previous period (See All expands the card to show the rest) and three recent transactions.']),
        item(['Sensor nominal', 'Hidden amounts'], [
          'Ketuk ikon mata atau angka besar untuk menyembunyikan nominal. Bisa disetel tersensor setiap aplikasi dibuka.',
          'Tap the eye or the large number to hide amounts. You can have them hidden every time the app opens.']),
        item(['Grafik', 'Charts'], [
          'Tab Dana dan Aset: pengeluaran menurut kategori, anggaran, arus dari waktu ke waktu, dan di paling bawah rata-rata per bulan (Lihat Rincian untuk bulan tertinggi dan terendah). Tab Aset: nilai aset dan tren harga.',
          'Funds tab: spending by category, budgets, flow over time and, at the bottom, the monthly average (Show Details for the highest and lowest months). Assets tab: asset value and price trends.'])
      ]
    },
    {
      id: 'pengingat',
      title: ['Pengingat', 'Reminders'],
      items: [
        item(['Pengingat dan kalender', 'Reminders and calendar'], [
          'Untuk tagihan, pajak, servis, dan lainnya. Pilih berapa hari sebelumnya dan jamnya. Lihat sebagai daftar atau kalender, atau kirim ke Google Calendar, Apple Calendar, atau file .ics.',
          'For bills, tax, service visits and more. Choose how many days before and at what time. View as a list or calendar, or send to Google Calendar, Apple Calendar or an .ics file.']),
        item(['Menandai selesai', 'Marking as done'], [
          'Bila kamu memilih jadwal berikutnya, yang selesai masuk daftar Selesai dan salinannya muncul sebagai Belum selesai dengan tanggal baru. Lampiran ditanyakan dulu, riwayat tetap tersambung.',
          'If you pick a next date, the finished one moves to Completed and a copy appears as Outstanding with the new date. You are asked about attachments, and the history stays linked.']),
        item(['Berulang dan autodebit', 'Recurring and autodebit'], [
          'Pengingat berulang menyimpan riwayat tiap jadwal. Autodebit mencatat pengeluaran pada jadwalnya bila saldo cukup; tidak memindahkan uang.',
          'Recurring reminders keep a history of each occurrence. Autodebit records the expense when due if the balance is enough; it does not move money.']),
        item(['Transaksi mirip autodebit ditahan', 'Transactions that look like an autodebit are held'], [
          'Bila ada pengeluaran yang hari, sumber dana, dan nominalnya hampir sama dengan autodebit (selisih paling banyak 5%), dan salah satunya bukan autodebit, yang kedua ditahan dulu: tidak ikut saldo, anggaran, dan grafik. Di Beranda muncul kotak Transaksi Ditahan; ketuk Periksa, lalu pilih Bukan Duplikat, Hitung atau Duplikat, Buang. Catatan yang sudah menyebut nama tagihannya tetap otomatis ditautkan ke pengingat tanpa ditahan. Pengaturan Percayai Transaksi Otomatis hanya mengurangi tanda Perlu dicek, tidak mematikan penahanan ini. Perlu server 1.34.0 (1.43.0).',
          'When an expense has almost the same day, source and amount as an autodebit (within 5%) and one of the two is not an autodebit, the second one is held first: it is left out of balances, budgets and charts. Home shows a Held Transactions box; tap Review, then choose Not a Duplicate, Count It or Duplicate, Discard. A record that already names the bill is still linked to the reminder automatically without being held. The Trust Automatic Transactions setting only reduces Needs review marks; it does not switch this hold off. Needs server 1.34.0 (1.43.0).']),
        item(['Padanan mata uang', 'Currency equivalents'], [
          'Nominal dalam mata uang selain yang utama kini diberi tulisan kecil "≈" dalam mata uang utama di pengingat, kartu e-money (list dan tampilan kartu), tampilan kartu bank dan kredit, serta nilai aset di Grafik. Pengaturan Sembunyikan Padanan Mata Uang mematikan semua angka perkiraan itu, termasuk "setara dengan" mata uang setempat (1.43.0).',
          'Amounts in a currency other than your main one now carry a small "≈" figure in the main currency in reminders, e-money cards (list and card view), bank and credit card view, and the asset value in Charts. The Hide Currency Equivalents setting turns off all such estimates, including the local-currency "equal to" line (1.43.0).']),
        item(['Dikaitkan ke transaksi', 'Linked to transactions'], [
          'Kaitkan transaksi atau aset ke pengingat supaya pengingatnya ditandai selesai.',
          'Link a transaction or asset to a reminder and the reminder is marked complete.']),
        item(['Notifikasi', 'Notifications'], [
          'Aktifkan di Pengaturan. Notifikasi pengingat di layar kunci tidak memuat nominal. Ikon lonceng menampilkan daftar notifikasi.',
          'Turn them on in Settings. Reminder notifications on the lock screen do not include amounts. The bell icon lists your notifications.'], {
          iphone: ['iPhone: AROES harus dibuka dari ikon di Layar Utama.', 'iPhone: AROES must be opened from its Home Screen icon.']
        })
      ]
    },
    {
      id: 'uang',
      title: ['Mata uang dan lokasi', 'Currencies and location'],
      items: [
        item(['Multi mata uang', 'Multiple currencies'], [
          'Setiap sumber punya mata uang sendiri. Nominal tercatat tidak pernah diubah; perkiraan gabungan diberi tanda ≈. Kurs bisa otomatis atau diisi sendiri.',
          'Each source has its own currency. Recorded amounts are never converted; combined estimates are marked ≈. Rates can be automatic or your own.']),
        item(['Kurs sesuai lokasi', 'Rate for where you are'], [
          'Opsional. Di luar negeri tampil “setara dengan” mata uang setempat, termasuk di bawah total gabungan, dan card kecil berisi negara serta kurs di bawah namamu di Beranda, lengkap dengan waktu kurs terakhir diperbarui. Sinkron manual ikut meminta kurs terbaru (sumbernya terbit harian).',
          'Optional. Abroad you see “worth about” in the local currency, including under combined totals, plus a small card with the country and rate under your name on Home, with when it was last updated. A manual sync also asks for the latest rate (the source publishes daily).'])
      ]
    },
    {
      id: 'aman',
      title: ['Keamanan dan privasi', 'Security and privacy'],
      items: [
        item(['Kunci aplikasi', 'App lock'], [
          'Passcode 6 digit dengan pilihan jeda kunci. Lupa passcode dipulihkan lewat kode email. Pintasan e-money di layar kunci bisa dimatikan.',
          'A 6-digit passcode with a choice of lock delay. A forgotten passcode is recovered with an emailed code. The e-money shortcut on the lock screen can be switched off.'], {
          iphone: ['iPhone: Face ID bisa diaktifkan.', 'iPhone: you can enable Face ID.'],
          android: ['Android: sidik jari bisa diaktifkan.', 'Android: you can enable fingerprint unlock.']
        }),
        item(['Siapa yang bisa membuka datamu', 'Who can open your data'], [
          'Hanya perangkat yang sudah diverifikasi lewat emailmu. Jangan bagikan kode rahasia, alamat /exec, atau kode email, termasuk lewat screenshot. AROES tidak pernah meminta password atau PIN mobile banking.',
          'Only devices verified through your email. Never share the secret code, the /exec address or emailed codes, including in screenshots. AROES never asks for a mobile banking password or PIN.']),
        item(['Bila HP hilang atau kode bocor', 'If your phone is lost or a code leaks'], [
          'Kunci juga aplikasi email-mu, lalu buat kode rahasia baru (lihat Membuat Kode Rahasia Baru).',
          'Lock your email app too, then create a new secret code (see Creating a New Secret Code).']),
        item(['Membuat kode rahasia baru', 'Creating a new secret code'], [
          'Dari aplikasi: Pengaturan, Keamanan & Privasi, Lihat Perangkat, Bukan Saya? Amankan Akun, lalu masukkan kode 6 digit dari email di tiap perangkat. Dari Apps Script (lebih nyaman di laptop): buka spreadsheet AROES, Extensions, Apps Script, klik Code.gs, pilih fungsi gantiKodeRahasia di samping Debug, klik Run; kode baru ada di Execution log (tidak perlu deploy ulang), lalu sambungkan lewat menu AROES, 2. Sambungkan HP. Sesudah salah satu cara: untuk melihat kode baru jalankan lihatKodeRahasia, tempel ke Pintasan atau makro pencatat notifikasi, dan aktifkan lagi notifikasi. Data tidak berubah. Jangan membagikan kode atau screenshot log.',
          'From the app: Settings, Security & Privacy, View Devices, Not Me? Secure Account, then enter an emailed 6-digit code on each device. From Apps Script (easier on a computer): open your AROES spreadsheet, Extensions, Apps Script, click Code.gs, pick the function gantiKodeRahasia next to Debug and click Run; the new code is in the Execution log (no redeploy needed), then connect via the AROES menu, 2. Connect a phone. After either way: run lihatKodeRahasia to see the new code, paste it into your notification shortcut or macro, and turn notifications on again. Your data is unchanged. Never share the code or a screenshot of the log.'])
      ]
    },
    {
      id: 'data',
      title: ['Data dan pemeliharaan', 'Data and upkeep'],
      items: [
        item(['Offline dan sinkron', 'Offline and sync'], [
          'Catatan tetap bisa dibuat tanpa internet dan dikirim saat tersambung. Status sinkron ada di bagian atas. Tarik layar dari atas ke bawah untuk menyinkronkan; halamannya tidak dimuat ulang.',
          'You can record without internet; entries are sent when you are back online. Sync status is shown at the top. Pull the screen down from the top to sync; the page is not reloaded.']),
        item(['Ekspor dan impor Excel', 'Excel export and import'], [
          'Ekspor semua ke file .xlsx sebagai cadangan. Impor data hanya menambah yang belum ada. Simpan file itu di tempat pribadi.',
          'Export everything to an .xlsx file as a backup. Import only adds what is missing. Keep that file somewhere private.']),
        item(['Jam transaksi', 'Transaction time'], [
          'Riwayat menampilkan jam tiap transaksi. Di Excel ada kolom Jam (kapan transaksinya) dan Dicatat Pada (kapan masuk ke AROES). Catatan bertanggal mundur yang diisi tanpa jam dibiarkan kosong di kolom Jam.',
          'History shows the time of each transaction. The Excel file has a Time column (when it happened) and Recorded At (when it entered AROES). Back-dated entries saved without a time leave Time empty.']),
        item(['Alat developer', 'Developer tools'], [
          'Di tab Alat pada Mode Developer: simulasi tanggal (hanya di Mode Demo) untuk menguji pengingat, anggaran, dan sisa aman; simulasi lokasi; cek kesehatan server; antrean yang belum terkirim; pemakaian penyimpanan; dan Paksa Perbarui Aplikasi. Paksa perbarui mengambil ulang file aplikasi hanya di perangkat itu; data, login, kunci, dan antrean tidak dihapus.',
          'On the Tools tab in Developer Mode: date simulation (Demo Mode only) to test reminders, budgets and safe to spend; location simulation; server health check; the unsent queue; storage usage; and Force App Update. Force update downloads the app files again on that device only; data, login, lock and queue are not deleted.']),
        item(['Mode Demo', 'Demo Mode'], [
          'Ada di tab Alat pada Mode Developer. Aplikasi dimuat ulang dengan data contoh yang disimpan terpisah; kamu bisa menambah, mengubah, dan menghapus. Data asli tidak dibaca atau diubah dan tidak ada yang dikirim ke Google Sheet. Data demo dibuang saat dimatikan. Notifikasi bank asli tetap tercatat ke data asli, notifikasi HP asli tetap masuk, hasil scan dan harga pasar hanya tiruan, dan fitur yang butuh Google (email, uji notifikasi, impor, hapus data) tidak tersedia.',
          'Found on the Tools tab in Developer Mode. The app reloads with sample data kept in its own storage; you can add, edit and delete. Real data is not read or changed and nothing is sent to your Google Sheet. Demo data is discarded when turned off. Real bank notifications are still recorded to your real data, real phone notifications still arrive, scan results and market prices are mock-ups, and features that need Google (email, test notification, import, delete data) are unavailable.']),
        item(['Hapus data', 'Delete data'], [
          'Menghapus semua catatan sesudah verifikasi. Pengaturan dan login tetap. Ekspor dulu bila ingin bisa memulihkan.',
          'Deletes all records after verification. Settings and login stay. Export first if you may want them back.']),
        item(['Tampilan', 'Appearance'], [
          'Pengaturan dibagi per kategori; ketuk satu kategori untuk membukanya. Di HP aplikasi hanya tampil tegak (portrait). Bahasa Indonesia atau Inggris; tema siang, malam, atau ikut HP; pilihan tambahan.',
          'Settings are grouped by category; tap one to open it. On phones the app stays in portrait. Indonesian or English; day, night or match-phone theme; your own choices.']),
        item(['Memperbarui AROES', 'Updating AROES'], [
          'Bila Apps Script tertinggal, muncul panel berisi langkah dan tombol salin tautan file (paling sering sekali sehari; bisa dibuka lagi dari Pengaturan → Data & cadangan). Perbarui website dulu. Bila file Apps Script berubah, tempel, simpan, lalu Deploy, Manage deployments, Version: New version. Tutup penuh AROES dan buka lagi; versinya ada di bagian bawah Pengaturan.',
          'When Apps Script is behind, a panel shows the steps and copy-link buttons for the files (at most once a day; reopen it from Settings → Data & backup). Update the website first. If Apps Script files changed, paste, save, then Deploy, Manage deployments, Version: New version. Fully close and reopen AROES; the version is at the bottom of Settings.']),
        item(['Hubungi kami', 'Contact us'], [
          'Kirim pesan atau saran dari Pengaturan.',
          'Send a message or suggestion from Settings.'])
      ]
    },
    {
      id: 'masalah',
      title: ['Kalau ada masalah', 'Troubleshooting'],
      items: [
        item(['Tampilan belum berubah sesudah update', 'The app still looks old after an update'], [
          'Tutup penuh AROES, tunggu beberapa menit, buka lagi, lalu cek versi di Pengaturan. Jangan hapus ikonnya selagi ada catatan belum terkirim.',
          'Fully close AROES, wait a few minutes, reopen and check the version in Settings. Do not remove the icon while entries are unsent.']),
        item(['Diminta verifikasi', 'Asked to verify'], [
          'Ketuk Verifikasi sekarang dan masukkan kode dari email (cek spam). Data dan antrean tidak hilang.',
          'Tap Verify now and enter the emailed code (check spam). Your data and queue are kept.']),
        item(['Transaksi tidak tercatat otomatis', 'A transaction was not auto-recorded'], [
          'Bila Log notifikasi kosong, periksa otomasi di HP.',
          'If the notification log is empty, check the automation on your phone.'])
      ]
    }
  ];
})();
