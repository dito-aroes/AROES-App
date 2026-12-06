/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : faq.js
 * Fungsi : Pengaturan > Bantuan dan FAQ: pertanyaan umum, cara memakai
 *          fitur, dan cara menangani error. Bisa dicari.
 * Aturan : setiap versi yang mengubah fitur atau pesan error perlu
 *          menyesuaikan file ini. Setiap teks berbentuk [Indonesia, English].
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;

  /* Tiap pertanyaan: [pertanyaan, jawaban]; masing-masing [Indonesia, English]. */
  const q = (ask, answer, id) => ({ ask: ask, answer: answer, id: id || '' });

  A.FAQ = [
    {
      id: 'start', title: ['Memulai', 'Getting started'], items: [
        q(['Apa itu AROES dan di mana datanya disimpan?', 'What is AROES and where is my data kept?'],
          ['AROES adalah aplikasi keuangan pribadi di layar utama HP. Datanya tersimpan di Google Sheet milikmu sendiri lewat Apps Script akunmu, bukan di server bersama.',
            'AROES is a personal finance app on your phone’s home screen. Your data is kept in your own Google Sheet through your own Apps Script, not on a shared server.']),
        q(['Bagaimana memasang AROES di layar utama?', 'How do I add AROES to my home screen?'],
          ['iPhone: buka di Safari, ketuk tombol Bagikan, lalu Tambah ke Layar Utama. Android: buka di Chrome, ketuk menu titik tiga, lalu Instal aplikasi.',
            'iPhone: open it in Safari, tap Share, then Add to Home Screen. Android: open it in Chrome, tap the three-dot menu, then Install app.'])
      ]
    },
    {
      id: 'bills', title: ['Tagihan bersama', 'Shared bills'], items: [
        q(['Bagaimana membagi tagihan dengan teman?', 'How do I split a bill with friends?'],
          ['Saat mencatat pengeluaran, aktifkan tombol Bagi lalu ketuk Lanjut. Isi jumlah orang, pilih Bagi Rata atau isi nominal sendiri, dan tulis nama teman. Pengeluaran dicatat penuh. Porsi teman yang belum membayar masuk ke Teman yang Berutang di Beranda.',
            'When you add an expense, turn on Shared and tap Next. Set the number of people, choose Split Evenly or type each amount, and enter your friends’ names. The expense is recorded in full. Shares that are not paid yet go to Friends Who Owe You on Home.']),
        q(['Bagaimana menandai teman sudah membayar?', 'How do I mark a friend as paid?'],
          ['Buka kartu Teman yang Berutang, ketuk Tandai Lunas, lalu pilih Dari Transaksi untuk memakai pemasukan yang sudah ada, atau Input Manual untuk mencatat uang masuknya. Bisa juga dari Riwayat: buka pemasukan, lalu pilih Pembayaran Utang Teman?.',
            'Open the Friends Who Owe You card, tap Mark as Paid, then choose From a Transaction to use an existing income entry, or Enter Manually to record the money. You can also do it from History: open the income entry and choose Is This a Friend’s Payment?.']),
        q(['Bagaimana Split Bill per item?', 'How does Split Bill work per item?'],
          ['Foto atau unggah struk, lalu aktifkan Split Bill. Ketuk + untuk menambah anggota dan ketuk avatar untuk mengubah namanya. Pada tiap item ketuk avatar anggota yang ikut, atau pilih Semua. Item yang belum dibagi (Belum Dibagi) harus dipilih dulu sebelum disimpan. Pajak, service, dan biaya lain dibagi sesuai porsi masing-masing. Pilih yang membayar: Saya atau Anggota Lain.',
            'Take or upload a receipt, then turn on Split Bill. Tap + to add a member and tap an avatar to edit its name. On each item tap the members who share it, or choose Everyone. Items marked Not Assigned must be assigned before saving. Tax, service, and other fees are split by each share. Choose who paid: Me or Another Member.']),
        q(['Apa yang terjadi bila teman yang membayar?', 'What happens when a friend paid?'],
          ['Porsimu menjadi utang di kartu Utangmu di Beranda, dan pengingat dibuat otomatis (7 hari setelah tagihan, bisa diubah). Pengeluaranmu dicatat saat kamu melunasinya: ketuk Bayar, lalu Catat Pembayaran Baru atau Dari Transaksi. Bila nominal pengeluaran atau transfer otomatis sama dengan utangmu, Aroes menanyakan apakah itu untuk membayar utang.',
            'Your share becomes a debt on the Debts You Owe card on Home, and a reminder is created automatically (7 days after the bill, editable). Your expense is recorded when you settle it: tap Pay, then Record a New Payment or From a Transaction. When an expense or automatic transfer matches your debt amount, Aroes asks whether it pays that debt.'])
      ]
    },
    {
      id: 'funds', title: ['Dana dan sumber', 'Funds and sources'], items: [
        q(['Bagaimana menambah sumber dana?', 'How do I add a source?'],
          ['Buka Dana, ketuk Tambah, isi nama, pilih jenis (bank, e-wallet, tunai, kartu kredit, dan lainnya), lalu isi saldo sekarang. Nomor rekening dan ikon bersifat opsional. Kartu e-money punya tombol sendiri di bagian atas.',
            'Open Funds, tap Add, enter a name, choose the type (bank, e-wallet, cash, credit card and more), then enter today’s balance. Account number and icon are optional. E-money cards have their own button at the top.']),
        q(['Kenapa saldo kartu e-money berbeda dengan yang di kartu?', 'Why does an e-money card balance differ from the card itself?'],
          ['Aplikasi web tidak bisa membaca chip kartu. Cek saldo dulu lewat Tokopedia atau Shopee (kartu ditempel ke HP), lalu isi angkanya di Cek Saldo. Selisihnya dicocokkan di sana.',
            'A web app cannot read the card chip. Check the balance first through Tokopedia or Shopee (hold the card to your phone), then enter the figure in Check Balance. The difference is reconciled there.']),
        q(['Apa arti tanda ≈ di bawah nama sumber?', 'What does the ≈ sign under a source name mean?'],
          ['Itu padanan saldo dalam mata uang utama, dihitung dari kurs yang tersimpan. Hanya tampil untuk sumber yang mata uangnya berbeda dari mata uang utama.',
            'It is the balance converted into your main currency, using the stored exchange rate. It only shows for sources in a different currency from your main one.']),
        q(['Bagaimana kartu kredit atau paylater dicatat?', 'How are credit cards and PayLater recorded?'],
          ['Isi limit, lalu salah satu dari limit terpakai atau limit tersedia. Belanja menambah pemakaian. Pembayaran tagihan dicatat sebagai Pindah dana ke kartu itu.',
            'Enter the limit, then either the limit used or the limit available. Spending adds to usage. Bill payments are recorded as a Transfer into that card.']),
        q(['Bagaimana mengubah urutan bagian di Dana dan Aset?', 'How do I reorder sections in Funds and Assets?'],
          ['Buka Pengaturan, lalu Atur urutan. Bagian juga bisa dilipat dengan panah di judulnya.',
            'Open Settings, then Reorder. Sections can also be collapsed with the arrow in their title.'])
      ]
    },
    {
      id: 'tx', title: ['Transaksi', 'Transactions'], items: [
        q(['Bagaimana mencatat transaksi dengan cepat?', 'How do I record a transaction quickly?'],
          ['Ketuk Tambah di tengah, isi nominal, pilih kategori dan sumber. Bisa juga dari foto struk atau otomatis dari notifikasi bank. Untuk mata uang asing, nyalakan Foreign Currency.',
            'Tap Add in the middle, enter the amount, then choose a category and source. You can also use a receipt photo or let bank notifications record it automatically. For foreign currency, turn on Foreign Currency.']),
        q(['Apa arti Perlu Dicek?', 'What does Needs Review mean?'],
          ['Catatan otomatis yang belum lengkap atau mungkin ganda. Buka, lengkapi nominal dan sumber dana, lalu simpan.',
            'An automatic entry that is incomplete or may be a duplicate. Open it, complete the amount and source, then save.']),
        q(['Bagaimana menambah biaya admin?', 'How do I add an admin fee?'],
          ['Isi kolom biaya di form transaksi, atau pilih biaya cepat. Nominal biaya cepat tambahan bisa diatur di Pengaturan, Pencatatan.',
            'Fill in the fee field in the transaction form, or pick a quick fee. Extra quick-fee amounts can be set in Settings, Recording.'])
      ]
    },
    {
      id: 'auto', title: ['Notifikasi otomatis', 'Automatic notifications'], items: [
        q(['Nama source apa yang bisa dicatat otomatis?', 'Which source names can be recorded automatically?'],
          ['Notifikasi dikenali dari nama aplikasi yang dikirim Pintasan, lalu dicocokkan dengan nama sourcemu. Huruf besar kecil, spasi, dan tanda baca tidak berpengaruh.\n\nNama bawaan (cukup tulis namanya): myBCA, Livin\' by Mandiri, BRImo, Jenius, GoPay, OVO, DANA, ShopeePay, Tunai (atau Cash).\n\nSource buatan sendiri: namanya harus sama dengan nama aplikasi yang dikirim Pintasan.\n\nKhusus: kartu kredit atau paylater BCA, namanya memuat BCA. SPayLater, namanya memuat SPayLater atau Shopee PayLater. Tokopedia Card, namanya memuat Tokopedia, atau cukup jadi satu-satunya kartu kredit.\n\nIsi notifikasinya juga harus berformat yang dikenali, lihat Panduan.',
            'Notifications are recognised by the app name that Shortcuts sends, then matched to your source name. Capital letters, spaces and punctuation do not matter.\n\nBuilt-in names (just write the name): myBCA, Livin\' by Mandiri, BRImo, Jenius, GoPay, OVO, DANA, ShopeePay, Cash (or Tunai).\n\nYour own sources: the name must match the app name that Shortcuts sends.\n\nSpecial cases: a BCA credit card or PayLater, the name contains BCA. SPayLater, the name contains SPayLater or Shopee PayLater. Tokopedia Card, the name contains Tokopedia, or it can simply be your only credit card.\n\nThe notification text must also be in a recognised format, see the Guide.'], 'names'),
        q(['Bagaimana pencatatan otomatis bekerja?', 'How does automatic recording work?'],
          ['Satu otomasi Pintasan per aplikasi bank membaca notifikasi di HP dan mengirim isinya ke servermu. AROES tidak pernah meminta password atau PIN mobile banking, dan kode OTP disaring di HP.',
            'One Shortcuts automation per bank app reads the notification on your phone and sends its text to your server. AROES never asks for a mobile banking password or PIN, and OTP codes are filtered on your phone.']),
        q(['Notifikasi bank tidak tercatat. Apa yang dicek?', 'A bank notification was not recorded. What should I check?'],
          ['Buka Pengaturan, Pencatatan, Log Notifikasi: kalau notifikasinya ada di sana, ketuk lalu koreksi atau jadikan transaksi. Kalau tidak ada, cek otomasi di Pintasan: harus aktif, Confirm Before Run dimatikan, dan aplikasi yang dipilih sudah benar.',
            'Open Settings, Recording, Notification Log: if it is there, tap it and correct it or turn it into a transaction. If it is not, check the automation in Shortcuts: it must be on, Confirm Before Run must be off, and the right app must be selected.']),
        q(['Notifikasi dari AROES tidak masuk.', 'I do not receive notifications from AROES.'],
          ['Izinkan notifikasi untuk AROES di pengaturan HP. Di iPhone, AROES harus dibuka dari ikon di layar utama. Lalu cek Pengaturan, perangkat yang terdaftar.',
            'Allow notifications for AROES in your phone settings. On iPhone, AROES must be opened from its home-screen icon. Then check the registered devices in Settings.'])
      ]
    },
    {
      id: 'budget', title: ['Anggaran', 'Budget'], items: [
        q(['Bagaimana mengatur anggaran?', 'How do I set a budget?'],
          ['Buka Grafik, lalu Anggaran dan ketuk Atur. Isi penghasilan bulanan dan batas tiap kategori. Kamu diberi tahu saat pemakaian mencapai 80% dan 100%.',
            'Open Charts, then Budget and tap Edit. Enter your monthly income and a limit for each category. You are notified when usage reaches 80% and 100%.']),
        q(['Apa arti Belum dibagi?', 'What does Not yet divided mean?'],
          ['Selisih penghasilan bulanan dengan jumlah semua anggaran kategori. Isi atau tambah kategori kalau ingin seluruhnya terbagi.',
            'The gap between monthly income and the sum of all category budgets. Add or raise categories if you want everything divided.'])
      ]
    },
    {
      id: 'assets', title: ['Aset dan harga', 'Assets and prices'], items: [
        q(['Harga saham atau kripto tidak muncul.', 'Stock or crypto prices do not show.'],
          ['Harga diambil dari sumber publik lewat servermu, dan bisa gagal sementara. Tunggu beberapa menit lalu tarik untuk menyegarkan. Harga terakhir tetap ditampilkan, dan aset lain seperti emas atau reksa dana bisa diisi harganya sendiri.',
            'Prices come from public sources through your server and can fail for a while. Wait a few minutes, then pull to refresh. The last price stays visible, and other assets such as gold or mutual funds can have a price entered by hand.'])
      ]
    },
    {
      id: 'security', title: ['Keamanan', 'Security'], items: [
        q(['Apa yang tidak boleh dibagikan?', 'What should I never share?'],
          ['Kode rahasia dan alamat server (URL /exec) milikmu. Siapa pun yang punya keduanya bisa membaca datamu. Kalau tersebar, ganti kodenya.',
            'Your secret code and your server address (the /exec URL). Anyone with both can read your data. If they leak, change the code.']),
        q(['Lupa passcode aplikasi.', 'I forgot the app passcode.'],
          ['Pilih lupa passcode di layar kunci. Kode sekali pakai dikirim ke email akun Google pemilik server.',
            'Choose forgot passcode on the lock screen. A one-time code is sent to the email of the Google account that owns the server.'])
      ]
    },
    {
      id: 'errors', title: ['Kalau terjadi error', 'When something goes wrong'], items: [
        q(['“Batas waktu penguncian habis: proses lain menahan kunci terlalu lama”', '“Lock timed out: another process held the lock too long”'],
          ['Server sedang sibuk menulis, misalnya pemeriksaan pengingat berjalan bersamaan. Datamu aman: perubahan disimpan di antrean HP dan dikirim ulang. Tunggu satu atau dua menit lalu tarik untuk menyegarkan. Kalau berulang, buka Apps Script, menu Executions, dan lihat eksekusi yang lama.',
            'The server was busy writing, for example a reminder check running at the same moment. Your data is safe: changes wait in a queue on your phone and are resent. Wait a minute or two, then pull to refresh. If it keeps happening, open Apps Script, the Executions menu, and look for a long-running execution.']),
        q(['Status Syncing lama atau Offline', 'Status stays on Syncing or Offline'],
          ['Perubahan yang dibuat saat offline atau gagal terkirim tetap antri di HP dan terkirim sendiri saat tersambung. Pastikan internet aktif, lalu buka ulang aplikasinya.',
            'Changes made offline, or that failed to send, stay queued on your phone and send by themselves once you are connected. Make sure the internet is on, then reopen the app.']),
        q(['Muncul pesan server perlu diperbarui', 'A message says the server needs an update'],
          ['Apps Script milikmu lebih lama dari yang dibutuhkan aplikasi. Perbarui kodenya, lalu Deploy, Manage deployments, edit, dan pilih New version. Langkah lengkap ada di Pengaturan, Server.',
            'Your Apps Script is older than the app needs. Update its code, then Deploy, Manage deployments, edit, and choose New version. Full steps are in Settings, Server.']),
        q(['Saldo atau nominal tidak cocok', 'A balance or amount does not match'],
          ['Buka sumber dananya dan pakai Cocokkan Saldo: isi saldo yang kamu lihat di aplikasi banknya, dan AROES mencatat selisihnya sebagai penyesuaian.',
            'Open the source and use Check Balances: enter the balance you see in the bank app, and AROES records the difference as an adjustment.']),
        q(['Salah mencatat transaksi', 'I recorded a transaction wrongly'],
          ['Buka Riwayat, ketuk transaksinya, lalu ubah atau hapus.',
            'Open History, tap the transaction, then edit or delete it.'])
      ]
    }
  ];

  /* focus: id pertanyaan yang langsung dibuka (misalnya 'names'). */
  A.openFaq = function (focus) {
    const t = A.t;
    const i = A.lang === 'en' ? 1 : 0;
    const say = (pair) => pair[i];
    const search = el('input', { type: 'search', class: 'faq-search', placeholder: t('faq.search'), 'aria-label': t('faq.search'), autocapitalize: 'off', autocorrect: 'off' });
    const none = el('p', { class: 'field-hint faq-none', hidden: true }, t('faq.none'));
    const groups = A.FAQ.map((group) => {
      const rows = group.items.map((x) => {
        const text = (say(x.ask) + ' ' + say(x.answer)).toLowerCase();
        const node = el('details', { class: 'guide-section faq-item', dataset: { faq: x.id || '' } }, el('summary', null, say(x.ask)), el('p', { class: 'faq-answer' }, say(x.answer)));
        if (x.id && x.id === focus) node.setAttribute('open', '');
        return { node: node, text: text };
      });
      const title = el('h3', { class: 'faq-group' }, say(group.title));
      const box = el('section', { class: 'faq-section', dataset: { faq: group.id } }, title, rows.map((r) => r.node));
      return { box: box, rows: rows };
    });
    const filter = () => {
      const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      groups.forEach((g) => {
        let any = 0;
        g.rows.forEach((r) => {
          const hit = words.every((w) => r.text.indexOf(w) >= 0);
          r.node.hidden = !hit;
          if (hit) any++;
        });
        g.box.hidden = !any;
        shown += any;
      });
      none.hidden = shown > 0;
    };
    search.addEventListener('input', filter);
    const target = groups.reduce((found, g) => found || g.rows.find((r) => r.node.dataset.faq === focus && focus), null);
    A.ui.sheet({
      title: t('faq.title'),
      className: 'sheet-form sheet-guide sheet-faq',
      body: [el('p', { class: 'field-hint' }, t('faq.hint')), search, none, groups.map((g) => g.box)]
    });
    if (target) setTimeout(() => target.node.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350);
  };
})();
