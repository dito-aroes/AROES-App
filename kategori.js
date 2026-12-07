/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : kategori.js
 * Fungsi : Daftar kategori, sumber dana beserta jenisnya, dan ikon (ikon
 *          garis buatan sendiri).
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
    up: 'M6 14.5l6-6 6 6',
    down: 'M6 9.5l6 6 6-6',
    grip: 'M5 8h14 M5 12h14 M5 16h14',
    sort: 'M7.5 4.5v15 M4 8l3.5-3.5L11 8 M16.5 19.5v-15 M13 16l3.5 3.5L20 16',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2.5v2.5 M12 19v2.5 M2.5 12H5 M19 12h2.5 M5.3 5.3l1.8 1.8 M16.9 16.9l1.8 1.8 M5.3 18.7l1.8-1.8 M16.9 7.1l1.8-1.8',
    moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18',
    plane: 'M3.5 13L20.5 5l-6 15-3-6-8-1z',
    shield: 'M12 3.5l7.5 2.8v5.5c0 4.7-3.8 7.6-7.5 8.7-3.7-1.1-7.5-4-7.5-8.7V6.3L12 3.5z M8.8 12l2.2 2.2 4.2-4.2',
    people: 'M9 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z M3 20a6 6 0 0 1 12 0 M16 11a2.5 2.5 0 1 0-.4-5 M17 14.2A5 5 0 0 1 21 19',
    wallet: 'M4 7.5h15a1 1 0 0 1 1 1V20H5.5A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5H17v2.5 M16 13.7h.5',
    cash: 'M3 7h18v10H3z M12 14.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z',
    bank: 'M3.5 9.5L12 4l8.5 5.5h-17z M6.5 12.5v5 M10.2 12.5v5 M13.8 12.5v5 M17.5 12.5v5 M4 20h16',
    ewallet: 'M7.5 3h9A1.5 1.5 0 0 1 18 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5v-15A1.5 1.5 0 0 1 7.5 3z M10.5 18h3 M12 13.8a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z M12 9.3v2.4',
    emoney: 'M3 6.5h11.5v11H3z M3 10h11.5 M17.2 9.2a4 4 0 0 1 0 5.6 M19.8 7a7.4 7.4 0 0 1 0 10',
    card: 'M4.5 5.5h15A1.5 1.5 0 0 1 21 7v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17V7a1.5 1.5 0 0 1 1.5-1.5z M3 10h18 M7 15h4',
    piggy: 'M6.2 17.2C4.8 16.1 4 14.6 4 13c0-3.3 3.4-6 7.5-6 1 0 2 .2 2.9.5L17 6v3.2c.8.7 1.4 1.5 1.7 2.3H21v4h-2.5c-.5.7-1.1 1.3-1.9 1.7V20h-2.8v-1.4a9 9 0 0 1-4.5 0V20H6.2v-2.8z M15.6 12.2h.4 M9 10h4 M4.1 12.4c-1 0-1.7-.8-1.6-1.9',
    coins: 'M12 9.5c4.1 0 7-1.2 7-2.75S16.1 4 12 4 5 5.2 5 6.75 7.9 9.5 12 9.5z M5 6.75v10.5C5 18.8 7.9 20 12 20s7-1.2 7-2.75V6.75 M5 12c0 1.55 2.9 2.75 7 2.75s7-1.2 7-2.75',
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
    copy: 'M10 8.5h8.5a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H10a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 10 8.5z M15.5 8.5V5.5A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3',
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
    navReminder: 'M4.5 6h15v14h-15z M4.5 10.5h15 M8.5 3.5V8 M15.5 3.5V8 M8.8 15.2l2.2 2.2 4.2-4.2',
    navSettings: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 4.8v4.4 M9 14.8v4.4',
    backspace: 'M9 5.5h11v13H9L3.5 12 9 5.5z M12 9.5l5 5 M17 9.5l-5 5',
    chevron: 'M9 5.5l6.5 6.5L9 18.5',
    back: 'M15 5.5L8.5 12l6.5 6.5',
    calendar: 'M4.5 6h15v14h-15z M4.5 10.5h15 M8.5 3.5V8 M15.5 3.5V8',
    download: 'M12 4v11 M7.5 11l4.5 4.5 4.5-4.5 M5 20h14',
    repeat: 'M6 8h11a2 2 0 0 1 2 2v1 M15 5l3 3-3 3 M18 16H7a2 2 0 0 1-2-2v-1 M9 19l-3-3 3-3',
    history: 'M3.8 12a8.2 8.2 0 1 0 2.5-5.9L4 8.4 M4 3.8v4.6h4.6 M12 7.8V12l3.2 2',
    pause: 'M9 5.5v13 M15 5.5v13',
    ban: 'M12 20.4a8.4 8.4 0 1 0 0-16.8 8.4 8.4 0 0 0 0 16.8z M6.2 6.2l11.6 11.6',
    lock: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3 M12 14.5v2',
    face: 'M4 8.5V6a2 2 0 0 1 2-2h2.5 M15.5 4H18a2 2 0 0 1 2 2v2.5 M20 15.5V18a2 2 0 0 1-2 2h-2.5 M8.5 20H6a2 2 0 0 1-2-2v-2.5 M9 9v1.5 M15 9v1.5 M12 9v4h-1 M9 15.5c1.8 1.4 4.2 1.4 6 0',
    finger: 'M6.6 6.3a8 8 0 0 1 10.8 0 M4.6 12.6V12a7.4 7.4 0 0 1 14.8 0c0 1.7-.1 3.2-.4 4.6 M4.8 16.4c.4-.8.6-1.7.7-2.7 M8.3 19.2c.9-1.7 1.4-3.6 1.4-5.7V12a2.3 2.3 0 0 1 4.6 0c0 3.2-.5 6.1-1.7 8.7 M12 12.2c0 3-.8 5.6-2.1 7.9 M16.4 15.2c-.2 1.5-.5 2.8-1 4.1',
    bio: 'M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8 M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8 M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16 M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16 M8.2 9v1.6 M12 7.2v5.6h-1.2 M7.8 15.4c1 1 2.5 1.5 4.2 1.4 M12 7.2a4.8 4.8 0 0 1 4.8 4.8c0 1.8-.3 3.5-.9 5 M12 9.8a2.3 2.3 0 0 1 2.3 2.2c0 1.9-.3 3.5-.9 5',
    info: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z M12 11v5.5 M12 7.8v.2',
    image: 'M4 5h16v14H4z M4 16l5-5 4 4 2.5-2.5L20 17 M15.5 9.3h.4',
    camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4V8z M12 16.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
    clip: 'M19.5 11.5l-7.4 7.4a4.8 4.8 0 0 1-6.8-6.8L13 4.4a3.2 3.2 0 0 1 4.5 4.5l-7.6 7.6a1.6 1.6 0 0 1-2.3-2.3l6.9-6.9',
    file: 'M6 3h8l4 4v14H6V3z M14 3v4h4 M9 13h6 M9 16.5h6',
    viewList: 'M4 6h16 M4 12h16 M4 18h16',
    contactless: 'M5 9a4 4 0 0 1 0 6 M9 7a7.5 7.5 0 0 1 0 10 M13 5a11 11 0 0 1 0 14 M17 3a14.5 14.5 0 0 1 0 18',
    hexagon: 'M12 3.5l7.5 4.25v8.5L12 20.5l-7.5-4.25v-8.5L12 3.5z M12 8.5l3.5 3.5-3.5 3.5-3.5-3.5L12 8.5z',
    ingot: 'M8 8h8l2 5H6l2-5z M3.5 13.5h7l1.5 5H2l1.5-5z M13.5 13.5h7l1.5 5H12l1.5-5z'
  };

  A.icon = function (name, className) {
    return A.svg('svg', { viewBox: '0 0 24 24', class: 'icon ' + (className || ''), 'aria-hidden': 'true', focusable: 'false' },
      A.svg('path', { d: ICONS[name] || (A.iconPack && A.iconPack[name]) || ICONS.tag }));
  };

  /* Pilih ikon dari kumpulan ikon (Lucide) untuk kategori buatan sendiri. */
  A.pickIcon = function (current, onPick) {
    const t = A.t;
    const el = A.el;
    const names = ['tag'].concat(Object.keys(A.iconPack || {}));
    const search = el('input', { type: 'text', placeholder: t('cat.icoSearch'), 'aria-label': t('cat.icoSearch'), autocapitalize: 'off', autocorrect: 'off' });
    const grid = el('div', { class: 'icon-grid' });
    let sheet = null;
    const paint = () => {
      const q = search.value.trim().toLowerCase();
      const shown = names.filter((n) => !q || n.indexOf(q) >= 0);
      grid.replaceChildren(...(shown.length ? shown.map((n) => el('button', { type: 'button', class: 'icon-cell' + (n === (current || 'tag') ? ' on' : ''), 'aria-label': n, title: n, onclick: () => { sheet.close(); onPick(n); } }, A.icon(n)))
        : [el('p', { class: 'field-hint' }, t('cat.icoNone'))]));
    };
    search.addEventListener('input', paint);
    paint();
    sheet = A.ui.sheet({ title: t('cat.icoPick'), className: 'sheet-form sheet-pickicon', body: [search, grid] });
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
    ['gopay', 'GoPay', 'GoPay', 'ewallet'],
    ['ovo', 'OVO', 'OVO', 'ewallet'],
    ['dana', 'DANA', 'DANA', 'ewallet'],
    ['shopeepay', 'ShopeePay', 'ShopeePay', 'ewallet'],
    ['tunai', 'Tunai', 'Tunai', 'cash'],
    ['talangan', 'Talangan teman', 'Talangan', 'people']
  ];
  const ENGLISH = { tunai: ['Cash', 'Cash'], talangan: ['Friends owe me', 'Owed'] };

  /* Jenis sumber dana buatan sendiri: [jenis, ikon]. Harus sama dengan di server. */
  const KINDS = [
    ['bank', 'bank'], ['ewallet', 'ewallet'], ['deposito', 'lock'], ['kartu', 'card'],
    ['tunai', 'cash'], ['tabungan', 'piggy'], ['investasi', 'growth'], ['emoney', 'emoney'], ['lainnya', 'coins']
  ];
  const BUILT_IN_KIND = { bank: 'bank', ewallet: 'ewallet', cash: 'tunai' };
  A.ACCOUNT_KINDS = KINDS.map((k) => k[0]);
  A.kindIcon = (kind) => (KINDS.find((k) => k[0] === kind) || KINDS[KINDS.length - 1])[1];

  /* Tebakan jenis dari nama; pilihanmu selalu menang. Urutannya penting. */
  const GUESSES = [
    ['investasi', /reksa|saham|\bbibit\b|ajaib|stockbit|bareksa|pluang|\bemas\b|\bgold\b|kripto|crypto|indodax|binance|\bpintu\b|obligasi|\bsbn\b|invest/],
    ['kartu', /kredit|credit|pay ?later|\bcc\b|kredivo|akulaku|\bvisa\b|master ?card|\bamex\b|cicilan/],
    ['emoney', /\be ?money\b|\be ?toll\b|flazz|tap ?cash|brizzi|jak ?card|\bkmt\b|multi ?trip|mega ?cash|ez ?link|\bsuica\b|\boctopus\b/],
    ['deposito', /deposito|time deposit|fixed deposit/],
    ['tabungan', /celengan|darurat|piggy|\bjar\b/],
    ['ewallet', /go ?pay|\bovo\b|shopee|link ?aja|\bdoku\b|paypal|\bwise\b|grab ?pay|\btng\b|touch n go|gcash|\bmaya\b|true ?money|\bmomo\b|alipay|we ?chat|sakuku|\bi ?saku\b|astra ?pay|e ?wallet|dompet digital|revolut/],
    ['bank', /bank|\bbca\b|\bbni\b|\bbri\b|brimo|mandiri|livin|\bcimb\b|niaga|permata|danamon|\bbtn\b|\bocbc\b|\buob\b|\bdbs\b|\bposb\b|\bbsi\b|\bmega\b|panin|\bjago\b|\bblu\b|\bneo\b|\ballo\b|\bhsbc\b|\bciti|jenius|aladin|muamalat|sinarmas|\brhb\b|\bbdo\b|\bbpi\b|kasikorn|\bbpd\b/],
    ['tabungan', /tabungan|saving/],
    ['tunai', /tunai|\bcash\b|uang fisik/]
  ];
  A.guessKind = function (name) {
    const text = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    const found = GUESSES.find((g) => g[1].test(text));
    return found ? found[0] : '';
  };

  A.blankAccount = (id) => ({ id: id, name: '', active: id !== 'talangan', opening: null, openingDate: '', openingAt: '', number: '', currency: '', kind: '', checkedAt: '', limit: null });
  A.kindOf = (id, settings) => (id ? A.accountInfo(id, settings || (A.store && A.store.data.settings)).kind : '');
  /* Tunai dan talangan tidak punya nomor rekening. */
  A.takesNumber = (id) => id !== 'talangan' && A.kindOf(id) !== 'tunai';
  A.isWallet = (id) => A.kindOf(id) === 'ewallet';
  const NUMBER_LABELS = { bank: 'acc.numberBank', ewallet: 'acc.numberWallet', emoney: 'acc.numberEmoney', kartu: 'acc.numberCard' };
  const NUMBER_HINTS = { emoney: 'acc.numberHintEmoney', kartu: 'acc.numberHintCard' };
  A.numberLabelFor = (kind) => A.t(NUMBER_LABELS[kind] || 'acc.numberAny');
  A.numberHintFor = (kind) => A.t(NUMBER_HINTS[kind] || 'acc.numberHint');
  A.numberLabel = (id) => A.numberLabelFor(A.kindOf(id));
  A.numberHint = (id) => A.numberHintFor(A.kindOf(id));
  /* Nomor kartu kredit lengkap tidak perlu disimpan di mana pun. */
  A.fullCardNumber = (kind, number) => kind === 'kartu' && !/^\+/.test(number) && String(number).replace(/\D/g, '').length >= 13;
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
    const currency = A.currencyOf(state);
    if (!base) {
      /* Sumber lama yang belum punya jenis: ditebak dari namanya. */
      const kind = A.ACCOUNT_KINDS.includes(state.kind) ? state.kind : A.guessKind(state.name) || 'lainnya';
      return Object.assign({}, state, { currency: currency, short: state.name, kind: kind, icon: A.kindIcon(kind), builtIn: false });
    }
    const english = A.lang === 'en' ? ENGLISH[state.id] : null;
    return Object.assign({}, state, { currency: currency, name: english ? english[0] : base[1], short: english ? english[1] : base[2], kind: BUILT_IN_KIND[base[3]] || '', icon: base[3], builtIn: true });
  }

  /* Sumber bawaan baru tampil sesudah dipakai (ada saldo, nomor, mata uang,
     atau catatan), supaya pemasangan baru mulai dari daftar kosong. */
  function referenced() {
    const data = (A.store && A.store.data) || {};
    const ids = new Set();
    (data.transactions || []).forEach((t) => { ids.add(t.account); ids.add(t.toAccount); });
    (data.reminders || []).forEach((r) => ids.add(r.debitAccount));
    return ids;
  }
  const touched = (a) => (a.opening !== null && a.opening !== undefined) || (a.limit !== null && a.limit !== undefined) || Boolean(a.number || a.checkedAt || a.currency || a.pinned);
  const allAccounts = (settings) => A.fullAccounts(settings && settings.accounts);
  /* Urutan pilihan sendiri berlaku di semua daftar sumber dana. */
  const arranged = (list, settings) => (A.order ? A.order.sort(list, A.order.get('funds', settings)) : list);
  A.accountList = (settings) => {
    if (A.showAllSources) return arranged(allAccounts(settings).map(describe), settings);
    const ids = referenced();
    return arranged(allAccounts(settings).filter((a) => !A.isBuiltInAccount(a.id) || a.id === 'talangan' || touched(a) || ids.has(a.id)).map(describe), settings);
  };
  /* Sumber bawaan yang masih tersembunyi dan namanya diketik di "Tambah sumber". */
  A.hiddenBuiltIn = (name, settings) => {
    const key = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const shown = new Set(A.accountList(settings).map((a) => a.id));
    const found = ACCOUNTS.find((a) => !shown.has(a[0]) && [a[1], a[2]].concat(ENGLISH[a[0]] || []).some((v) => key(v) === key(name)));
    return found ? found[0] : '';
  };
  A.accountInfo = function (id, settings) {
    const found = allAccounts(settings).map(describe).find((a) => a.id === id);
    if (found) return found;
    const name = A.t('acc.removed');
    return Object.assign(A.blankAccount(id), { currency: A.BASE, name: name, short: name, icon: 'coins', active: false, builtIn: false });
  };

  /* Kategori pindah dana ditentukan dari asal dan tujuannya. */
  A.transferCategory = (from, to) => {
    if (from === 'talangan' || to === 'talangan') return 'antar_rekening';
    const target = A.kindOf(to);
    if (A.kindOf(from) === 'tunai' || target === 'tunai') return 'tarik_tunai';
    return target === 'ewallet' || target === 'emoney' ? 'topup' : 'antar_rekening';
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
      .map((c) => ({ id: c.id, icon: c.icon || 'tag', name: c.name, custom: true }));
    if (!custom.length) return base;
    const other = base.findIndex((c) => c.id === 'lainnya');
    base.splice(other < 0 ? base.length : other, 0, ...custom);
    return base;
  };

  /* Batas pilihan buatan sendiri, sama dengan server. */
  A.CUSTOM_LIMIT = { pengeluaran: 4, pemasukan: 3, pindah: 2, aset: 3 };

  /* Jenis aset: bawaan, lalu buatan sendiri sebelum "Lainnya". "present" =
     jenis yang dipakai data, supaya yang sudah dihapus tetap tampil. */
  const ASSET_BASE = ['saham', 'kripto', 'reksadana', 'emas', 'obligasi'];
  const ownKinds = () => (A.store && A.store.data.settings.assetKinds) || [];
  A.assetKinds = function (present) {
    const own = ownKinds().map((k) => k.id);
    const extra = (present || []).filter((k) => k !== 'lainnya' && !ASSET_BASE.includes(k) && !own.includes(k));
    return ASSET_BASE.concat(own, Array.from(new Set(extra)), 'lainnya');
  };
  A.assetKindName = function (kind) {
    if (ASSET_BASE.includes(kind) || kind === 'lainnya') return A.t('asset.kind.' + kind);
    const found = ownKinds().find((k) => k.id === kind);
    return found ? found.name : A.t('asset.kind.lainnya');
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
