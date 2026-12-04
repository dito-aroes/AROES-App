/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : kategori.js
 * Fungsi : Daftar kategori, sumber dana, dan ikon (ikon garis buatan sendiri).
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;

  const ICONS = {
    food: 'M4 11h16a8 8 0 0 1-16 0z M9 7.5c0-1.2 1-1.4 1-3 M14 7.5c0-1.2 1-1.4 1-3',
    car: 'M4 16.5h16v-4l-2.2-5.5H6.2L4 12.5v4z M4 12.5h16 M6.5 16.5V19 M17.5 16.5V19 M7.5 14.5h.5 M16 14.5h.5',
    bag: 'M5.5 8h13l1 12h-15l1-12z M9 10V7a3 3 0 0 1 6 0v3',
    receipt: 'M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4V3z M9 8h6 M9 12h6',
    play: 'M3.5 6h17v12h-17z M10 9.2l5 2.8-5 2.8z',
    health: 'M12 20s-7.5-4.4-7.5-10.2A4 4 0 0 1 12 7.4a4 4 0 0 1 7.5 2.4C19.5 15.6 12 20 12 20z',
    book: 'M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5v-15z M5 20.5h14',
    home: 'M3.5 11.5L12 4l8.5 7.5 M6 10v10h12V10 M10 20v-5h4v5',
    people: 'M9 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z M3 20a6 6 0 0 1 12 0 M16 11a2.5 2.5 0 1 0-.4-5 M17 14.2A5 5 0 0 1 21 19',
    wallet: 'M4 7.5h15a1 1 0 0 1 1 1V20H5.5A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5H17v2.5 M16 13.7h.5',
    cash: 'M3 7h18v10H3z M12 14.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z',
    bank: 'M3.5 9.5L12 4l8.5 5.5h-17z M6.5 12.5v5 M10.2 12.5v5 M13.8 12.5v5 M17.5 12.5v5 M4 20h16',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M10.3 3.5h3.4l.4 2.3 1.5.9 2.2-.8 1.7 3-1.8 1.5v1.7l1.8 1.5-1.7 3-2.2-.8-1.5.9-.4 2.3h-3.4l-.4-2.3-1.5-.9-2.2.8-1.7-3 1.8-1.5v-1.7L4.5 8.9l1.7-3 2.2.8 1.5-.9.4-2.3z',
    send: 'M4 11.5L20 4l-6 16-3.2-6.3L4 11.5z M10.8 13.7L20 4',
    percent: 'M6 18L18 6 M7.8 9.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z M16.2 18a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z',
    dots: 'M6 12h.5 M12 12h.5 M18 12h.5',
    briefcase: 'M4 8h16v11H4z M9 8V5h6v3 M4 13h16',
    star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.7-5 2.7 1.1-5.5L4 9.7 9.6 9 12 4z',
    store: 'M4 10l1.6-5h12.8L20 10 M5 10v10h14V10 M4 10h16 M9.5 20v-5h5v5',
    inbox: 'M12 4v10 M7.5 10l4.5 4.5 4.5-4.5 M5 20h14',
    growth: 'M4 19.5h16 M5 15l4.5-5 3.5 3L19 6 M14.5 6H19v4.5',
    gift: 'M4.5 11h15v9h-15z M3.5 7.5h17V11h-17z M12 7.5V20 M12 7.5C9 7.5 7 3.8 9.6 3.6c1.8-.1 2.4 2.4 2.4 3.9 0-1.5.6-4 2.4-3.9C17 3.8 15 7.5 12 7.5z',
    undo: 'M9 7.5L4.5 12 9 16.5 M4.5 12H14a5.5 5.5 0 0 1 5.5 5.5V19',
    swap: 'M6 8h13l-3.5-3.5 M18 16H5l3.5 3.5',
    tag: 'M4 4.5h7.5L20 13l-7 7-8.5-8.5V4.5z M8.3 8.8h.5',
    bell: 'M6.5 16v-5a5.5 5.5 0 0 1 11 0v5l1.8 2H4.7l1.8-2z M10 20.5a2 2 0 0 0 4 0',
    plus: 'M12 5v14 M5 12h14',
    search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.5 15.5L20 20',
    check: 'M4.5 12.5l5 5L19.5 7',
    close: 'M6 6l12 12 M18 6L6 18',
    trash: 'M5 7h14 M9.5 7V4.5h5V7 M7 7l1 13h8l1-13 M10.5 11v5 M13.5 11v5',
    pin: 'M12 21s6.5-6 6.5-11.5a6.5 6.5 0 0 0-13 0C5.5 15 12 21 12 21z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    link: 'M10 14a4 4 0 0 0 5.8.2l3-3a4 4 0 0 0-5.7-5.7L11.6 7 M14 10a4 4 0 0 0-5.8-.2l-3 3a4 4 0 0 0 5.7 5.7L12.4 17',
    phone: 'M5.5 4H9l2 5-2.4 1.5a11 11 0 0 0 4.9 4.9L15 13l5 2v3.5a1.8 1.8 0 0 1-2 1.8A14.8 14.8 0 0 1 3.7 6a1.8 1.8 0 0 1 1.8-2z',
    chat: 'M4.5 19.5L6 15.8A7.6 7.6 0 1 1 8.8 18.4l-4.3 1.1z M9 10h6 M9 13h4',
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    eyeOff: 'M4 4l16 16 M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.4 3.2 M6.6 7.4A16.5 16.5 0 0 0 2.5 12S6 18.5 12 18.5a9.4 9.4 0 0 0 4.5-1.1 M9.9 9.9a3 3 0 0 0 4.2 4.2',
    sync: 'M19.5 11A7.5 7.5 0 0 0 6 7.5L4.5 9 M4.5 4.5V9H9 M4.5 13A7.5 7.5 0 0 0 18 16.5l1.5-1.5 M19.5 19.5V15H15',
    navHome: 'M4 11l8-7 8 7v9h-5.5v-5.5h-5V20H4v-9z',
    navChart: 'M5 20v-7 M12 20V5 M19 20v-10 M3.5 20h17',
    navList: 'M9 6.5h11 M9 12h11 M9 17.5h11 M4 6.5h.5 M4 12h.5 M4 17.5h.5',
    navBell: 'M6.5 16v-5a5.5 5.5 0 0 1 11 0v5l1.8 2H4.7l1.8-2z M10 20.5a2 2 0 0 0 4 0',
    navSettings: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 4.8v4.4 M9 14.8v4.4',
    backspace: 'M9 5.5h11v13H9L3.5 12 9 5.5z M12 9.5l5 5 M17 9.5l-5 5',
    chevron: 'M9 5.5l6.5 6.5L9 18.5',
    calendar: 'M4.5 6h15v14h-15z M4.5 10.5h15 M8.5 3.5V8 M15.5 3.5V8',
    download: 'M12 4v11 M7.5 11l4.5 4.5 4.5-4.5 M5 20h14',
    repeat: 'M6 8h11a2 2 0 0 1 2 2v1 M15 5l3 3-3 3 M18 16H7a2 2 0 0 1-2-2v-1 M9 19l-3-3 3-3',
    face: 'M4 8.5V6a2 2 0 0 1 2-2h2.5 M15.5 4H18a2 2 0 0 1 2 2v2.5 M20 15.5V18a2 2 0 0 1-2 2h-2.5 M8.5 20H6a2 2 0 0 1-2-2v-2.5 M9 9v1.5 M15 9v1.5 M12 9v4h-1 M9 15.5c1.8 1.4 4.2 1.4 6 0',
    camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4V8z M12 16.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
    clip: 'M19.5 11.5l-7.4 7.4a4.8 4.8 0 0 1-6.8-6.8L13 4.4a3.2 3.2 0 0 1 4.5 4.5l-7.6 7.6a1.6 1.6 0 0 1-2.3-2.3l6.9-6.9',
    file: 'M6 3h8l4 4v14H6V3z M14 3v4h4 M9 13h6 M9 16.5h6'
  };

  A.icon = function (name, className) {
    return A.svg('svg', { viewBox: '0 0 24 24', class: 'icon ' + (className || ''), 'aria-hidden': 'true', focusable: 'false' },
      A.svg('path', { d: ICONS[name] || ICONS.tag }));
  };

  const BUILT_IN = {
    pengeluaran: [
      ['makan', 'food', 'Makan & minum', 'Food & drink'],
      ['transportasi', 'car', 'Transportasi', 'Transport'],
      ['belanja', 'bag', 'Belanja', 'Shopping'],
      ['tagihan', 'receipt', 'Tagihan', 'Bills'],
      ['hiburan', 'play', 'Hiburan', 'Entertainment'],
      ['kesehatan', 'health', 'Kesehatan', 'Health'],
      ['pendidikan', 'book', 'Pendidikan', 'Education'],
      ['rumah', 'home', 'Rumah', 'Home'],
      ['keluarga', 'people', 'Keluarga', 'Family'],
      ['topup', 'wallet', 'Top up', 'Top-up'],
      ['tarik_tunai', 'cash', 'Tarik tunai', 'Cash withdrawal'],
      ['transfer_keluar', 'send', 'Transfer', 'Transfer'],
      ['biaya', 'percent', 'Biaya admin & lain', 'Fees'],
      ['lainnya', 'dots', 'Lainnya', 'Other']
    ],
    pemasukan: [
      ['gaji', 'briefcase', 'Gaji', 'Salary'],
      ['bonus', 'star', 'Bonus', 'Bonus'],
      ['usaha', 'store', 'Usaha', 'Business'],
      ['transfer_masuk', 'inbox', 'Transfer masuk', 'Incoming transfer'],
      ['investasi', 'growth', 'Investasi', 'Investment'],
      ['hadiah', 'gift', 'Hadiah', 'Gift'],
      ['refund', 'undo', 'Pengembalian', 'Refund'],
      ['lainnya', 'dots', 'Lainnya', 'Other']
    ],
    pindah: [
      ['antar_rekening', 'swap', 'Antar rekening', 'Between accounts'],
      ['topup', 'wallet', 'Top up', 'Top-up'],
      ['tarik_tunai', 'cash', 'Tarik/setor tunai', 'Cash in/out']
    ]
  };

  /* Sumber dana bawaan: [id, nama lengkap, nama pendek, ikon] */
  const ACCOUNTS = [
    ['mybca', 'myBCA', 'myBCA', 'bank'],
    ['livin', "Livin' by Mandiri", "Livin'", 'bank'],
    ['brimo', 'BRImo', 'BRImo', 'bank'],
    ['jenius', 'Jenius', 'Jenius', 'bank'],
    ['gopay', 'GoPay', 'GoPay', 'wallet'],
    ['ovo', 'OVO', 'OVO', 'wallet'],
    ['dana', 'DANA', 'DANA', 'wallet'],
    ['shopeepay', 'ShopeePay', 'ShopeePay', 'wallet'],
    ['tunai', 'Tunai', 'Tunai', 'cash'],
    ['talangan', 'Talangan teman', 'Talangan', 'people']
  ];
  const ENGLISH = { tunai: ['Cash', 'Cash'], talangan: ['Friends owe me', 'Owed'] };
  const E_WALLETS = ['gopay', 'ovo', 'dana', 'shopeepay'];

  A.blankAccount = (id) => ({ id: id, name: '', active: id !== 'talangan', opening: null, openingDate: '', openingAt: '' });
  /* "Talangan" adalah uang yang masih di tangan teman, bukan sumber dana milikmu. */
  A.isMoneyAccount = (id) => id !== 'talangan';
  A.isBuiltInAccount = (id) => ACCOUNTS.some((a) => a[0] === id);

  /* Daftar lengkap: sumber bawaan (selalu ada), lalu buatan sendiri. */
  A.fullAccounts = function (saved) {
    const list = Array.isArray(saved) ? saved : [];
    const byId = new Map(list.map((a) => [a.id, a]));
    return ACCOUNTS.map((a) => Object.assign(A.blankAccount(a[0]), byId.get(a[0])))
      .concat(list.filter((a) => !A.isBuiltInAccount(a.id)).map((a) => Object.assign(A.blankAccount(a.id), a)));
  };

  function describe(state) {
    const base = ACCOUNTS.find((a) => a[0] === state.id);
    if (!base) return Object.assign({}, state, { short: state.name, icon: 'wallet', builtIn: false });
    const english = A.lang === 'en' ? ENGLISH[state.id] : null;
    return Object.assign({}, state, { name: english ? english[0] : base[1], short: english ? english[1] : base[2], icon: base[3], builtIn: true });
  }

  A.accountList = (settings) => A.fullAccounts(settings && settings.accounts).map(describe);
  A.accountInfo = function (id, settings) {
    const found = A.accountList(settings).find((a) => a.id === id);
    if (found) return found;
    const name = A.t('acc.removed');
    return Object.assign(A.blankAccount(id), { name: name, short: name, icon: 'wallet', active: false, builtIn: false });
  };

  /* Kategori pindah dana ditentukan dari asal dan tujuannya. */
  A.transferCategory = (from, to) => {
    if (from === 'talangan' || to === 'talangan') return 'antar_rekening';
    return from === 'tunai' || to === 'tunai' ? 'tarik_tunai' : E_WALLETS.includes(to) ? 'topup' : 'antar_rekening';
  };

  /* Teks singkat "myBCA" atau "myBCA ke GoPay" untuk satu transaksi. */
  A.accountRoute = function (tx, settings) {
    const name = (id) => (id ? A.accountInfo(id, settings).short : '');
    if (tx.type !== 'pindah') return name(tx.account) || A.t('acc.none');
    return A.t('acc.route', { from: name(tx.account) || A.t('acc.unknown'), to: name(tx.toAccount) || A.t('acc.unknown') });
  };

  A.repeatLabel = function (r) {
    if (!r.repeatEvery) return '';
    const preset = window.ArusReminder.presetOf(r.repeatEvery, r.repeatUnit);
    if (preset !== 'custom') return A.t('rem.repeat.' + preset);
    return A.t('rem.every') + ' ' + r.repeatEvery + ' ' + A.t('rem.unit.' + r.repeatUnit);
  };

  A.categoryList = function (type, settings) {
    const base = (BUILT_IN[type] || []).map((c) => ({ id: c[0], icon: c[1], name: A.lang === 'en' ? c[3] : c[2] }));
    const custom = ((settings && settings.customCategories) || [])
      .filter((c) => c.type === type)
      .map((c) => ({ id: c.id, icon: 'tag', name: c.name, custom: true }));
    if (!custom.length) return base;
    const other = base.findIndex((c) => c.id === 'lainnya');
    base.splice(other < 0 ? base.length : other, 0, ...custom);
    return base;
  };

  A.categoryInfo = function (id, type, settings) {
    const types = [type, 'pengeluaran', 'pemasukan', 'pindah'].filter(Boolean);
    for (const t of types) {
      const found = A.categoryList(t, settings).find((c) => c.id === id);
      if (found) return found;
    }
    return { id: id, icon: 'tag', name: A.lang === 'en' ? 'Other' : 'Lainnya' };
  };
})();
