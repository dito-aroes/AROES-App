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
          'Pakai kode sambung (berlaku 30 menit, sekali pakai) atau alamat server dan kode rahasia. Setiap perangkat baru juga harus memasukkan kode 6 digit dari email pemilik server.',
          'Use a pairing code (valid 30 minutes, single use) or the server address and secret code. Every new device must also enter a 6-digit code emailed to the server owner.']),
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
          'Foto struk atau screenshot dibaca lewat Google Drive milikmu. Hasilnya kamu periksa dulu sebelum disimpan. Teks berisi OTP ditolak.',
          'A receipt or screenshot is read through your own Google Drive. You check the result before it is saved. Text containing an OTP is refused.']),
        item(['Catat otomatis dari notifikasi bank', 'Auto-record from bank notifications'], [
          'Transaksi dari notifikasi tercatat sendiri dan bisa dikoreksi kemudian. OTP disaring di HP sebelum ada data yang dikirim. Cek Pengaturan, Log notifikasi, atau Uji baca notifikasi.',
          'Transactions from notifications are saved automatically and can be corrected later. OTPs are filtered on the phone before anything is sent. See Settings, Notification log, or Test notification reading.'], {
          iphone: ['iPhone: satu otomasi Pintasan per aplikasi bank (butuh iOS 27).', 'iPhone: one Shortcuts automation per bank app (needs iOS 27).'],
          android: ['Android: lewat aplikasi otomasi seperti MacroDroid, dengan saringan OTP. Belum diuji di HP asli.', 'Android: through an automation app such as MacroDroid, with an OTP filter. Not yet tested on a real phone.']
        }),
        item(['Lampiran', 'Attachments'], [
          'Bukti foto atau PDF boleh dilampirkan. Disimpan di folder pribadi Google Drive-mu.',
          'You may attach a photo or PDF as proof. It is kept in a private folder in your Google Drive.']),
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
          'Rekening, e-wallet, deposito, tunai, tabungan, kartu kredit, paylater, dan e-money. Detailnya menampilkan aktivitas bulan ini. Nomor rekening bisa disalin dengan satu ketukan.',
          'Bank accounts, e-wallets, deposits, cash, savings, credit cards, PayLater and e-money. Each shows this month’s activity. Account numbers copy with one tap.']),
        item(['Kartu kredit dan paylater', 'Credit cards and PayLater'], [
          'Isi limit untuk melihat sisa limit dan tagihan. Kartu kredit hanya menyimpan 4 angka terakhir; jangan isi PIN atau CVV.',
          'Set a limit to see what is left and what you owe. Credit cards keep only the last 4 digits; never enter a PIN or CVV.']),
        item(['Kartu e-money', 'E-money cards'], [
          'Beranda menampilkan saldo; tombol Cek saldo, Update saldo, dan Top up ada di menu Dana. Membaca dan menulis kartu dilakukan aplikasi lain (Tokopedia, Shopee, bank), lalu saldonya dicatat di AROES.',
          'Home shows balances; Check balance, Update card and Top up are in Funds. Another app (Tokopedia, Shopee, your bank) reads and writes the card, then you record the balance in AROES.'], {
          iphone: ['iPhone: lewat Shopee hanya Mandiri e-money. Tautan web toko dibuka di Safari.', 'iPhone: through Shopee only Mandiri e-money works. Store web links open in Safari.']
        }),
        item(['Aset', 'Assets'], [
          'Saham, kripto, reksa dana, emas, obligasi, dan lainnya, beserta pantauan harga. Nilainya dicatat sekali sehari untuk grafik.',
          'Stocks, crypto, mutual funds, gold, bonds and others, plus a price watchlist. Values are recorded once a day for the charts.']),
        item(['Talangan teman', 'Friends owe me'], [
          'Bagian tagihan yang kamu talangi bisa dipisahkan dan dipantau sampai dibayar.',
          'Split off the part of a bill you paid for others and track it until it is repaid.'])
      ]
    },
    {
      id: 'pantau',
      title: ['Beranda dan grafik', 'Home and charts'],
      items: [
        item(['Beranda', 'Home'], [
          'Total dana atau aset, pemasukan dan pengeluaran per periode, pengingat terdekat, dan insight.',
          'Total funds or assets, income and spending for a period, upcoming reminders and insights.']),
        item(['Sensor nominal', 'Hidden amounts'], [
          'Ketuk ikon mata atau angka besar untuk menyembunyikan nominal. Bisa disetel tersensor setiap aplikasi dibuka.',
          'Tap the eye or the large number to hide amounts. You can have them hidden every time the app opens.']),
        item(['Grafik', 'Charts'], [
          'Tab Dana dan Aset: pengeluaran menurut kategori, arus dari waktu ke waktu, nilai aset dan tren harga.',
          'Funds and Assets tabs: spending by category, flow over time, asset value and price trends.'])
      ]
    },
    {
      id: 'pengingat',
      title: ['Pengingat', 'Reminders'],
      items: [
        item(['Pengingat dan kalender', 'Reminders and calendar'], [
          'Untuk tagihan, pajak, servis, dan lainnya. Pilih berapa hari sebelumnya dan jamnya. Lihat sebagai daftar atau kalender, atau kirim ke Google Calendar, Apple Calendar, atau file .ics.',
          'For bills, tax, service visits and more. Choose how many days before and at what time. View as a list or calendar, or send to Google Calendar, Apple Calendar or an .ics file.']),
        item(['Berulang dan autodebit', 'Recurring and autodebit'], [
          'Pengingat berulang menyimpan riwayat tiap jadwal. Autodebit mencatat pengeluaran pada jadwalnya bila saldo cukup; tidak memindahkan uang.',
          'Recurring reminders keep a history of each occurrence. Autodebit records the expense when due if the balance is enough; it does not move money.']),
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
          'Opsional. Di luar negeri tampil “setara dengan” mata uang setempat, termasuk di bawah total gabungan, dan card kecil berisi negara serta kurs di bawah namamu di Beranda.',
          'Optional. Abroad you see “worth about” in the local currency, including under combined totals, plus a small card with the country and rate under your name on Home.'])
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
          'Di editor Apps Script jalankan gantiKodeRahasia, sambungkan ulang, lalu ganti token di setiap otomasi. Kunci juga aplikasi email-mu.',
          'Run gantiKodeRahasia in the Apps Script editor, reconnect, then update the token in every automation. Lock your email app too.'])
      ]
    },
    {
      id: 'data',
      title: ['Data dan pemeliharaan', 'Data and upkeep'],
      items: [
        item(['Offline dan sinkron', 'Offline and sync'], [
          'Catatan tetap bisa dibuat tanpa internet dan dikirim saat tersambung. Status sinkron ada di bagian atas.',
          'You can record without internet; entries are sent when you are back online. Sync status is shown at the top.']),
        item(['Ekspor dan impor Excel', 'Excel export and import'], [
          'Ekspor semua ke file .xlsx sebagai cadangan. Impor data hanya menambah yang belum ada. Simpan file itu di tempat pribadi.',
          'Export everything to an .xlsx file as a backup. Import only adds what is missing. Keep that file somewhere private.']),
        item(['Hapus data', 'Delete data'], [
          'Menghapus semua catatan sesudah verifikasi. Pengaturan dan login tetap. Ekspor dulu bila ingin bisa memulihkan.',
          'Deletes all records after verification. Settings and login stay. Export first if you may want them back.']),
        item(['Tampilan', 'Appearance'], [
          'Bahasa Indonesia atau Inggris; tema siang, malam, atau ikut HP; kategori tambahan.',
          'Indonesian or English; day, night or match-phone theme; your own categories.']),
        item(['Memperbarui AROES', 'Updating AROES'], [
          'Perbarui website dulu. Bila file Apps Script berubah, tempel, simpan, lalu Deploy, Manage deployments, Version: New version. Tutup penuh AROES dan buka lagi; versinya ada di bagian bawah Pengaturan.',
          'Update the website first. If Apps Script files changed, paste, save, then Deploy, Manage deployments, Version: New version. Fully close and reopen AROES; the version is at the bottom of Settings.']),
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
