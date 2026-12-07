/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : util.js
 * Fungsi : Alat bantu dasar: tanggal, mata uang, format dan sensor nominal,
 *          dan pembuat elemen tampilan.
 * ===================================================================== */
(function () {
  'use strict';
  const A = (window.Arus = window.Arus || {});
  A.VERSION = '1.41.5';
  /* Sudah dibuka sebagai aplikasi dari layar utama atau yang terpasang. */
  A.installed = () => window.navigator.standalone === true || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  /* Server Apps Script di bawah versi ini belum bisa menghapus semua data dan autodebit. */
  A.SERVER_NEEDS = '1.4.0';
  /* Naikkan setiap kali file .gs berubah: pengguna yang tertinggal diberi langkahnya. */
  A.SERVER_LATEST = '1.33.5';
  A.SERVER_ICONS = '1.30.0';
  A.SERVER_CATICON = '1.32.0';
  /* Urutan pilihan sendiri ikut tersimpan di server. */
  A.SERVER_ORDER = '1.21.0';
  /* Isian awal, target keuangan, dan ringkasan mingguan. */
  A.SERVER_WEEK = '1.20.0';
  /* Cadangan di file Excel dan "Impor data" butuh server versi ini. */
  A.SERVER_IMPORT = '1.6.0';
  /* Kategori terkait, batal per jadwal, dan penghubungan aset. */
  A.SERVER_LINK = '1.7.0';
  A.SERVER_DEPOSIT = '1.8.2';
  A.SERVER_ARCHIVE = '1.8.5';
  /* Daftar perangkat terhubung. */
  A.SERVER_DEVICES = '1.13.0';
  /* Anggaran per kategori dan pengaturan sisa aman. */
  A.SERVER_BUDGET = '1.16.1';
  /* Transaksi dengan mata uang asing. */
  A.SERVER_FX = '1.12.0';
  /* Riwayat penyesuaian dan pencocokan awal bulan. */
  A.SERVER_ADJUST = '1.10.0';
  /* Pengingat sumber dana yang diam. */
  A.SERVER_QUIET = '1.9.0';
  const versionNumber = (v) => String(v || '').split('.').reduce((n, part) => n * 1000 + (Number(part) || 0), 0);
  A.serverTooOld = (v, needs) => !!v && versionNumber(v) < versionNumber(needs || A.SERVER_NEEDS);
  A.lang = 'id';

  A.uid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  };

  /* ---------- Tanggal: selalu teks "YYYY-MM-DD" ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const toUTC = (iso) => new Date(iso + 'T00:00:00Z');
  const fromUTC = (d) => d.toISOString().slice(0, 10);

  A.today = function (now) {
    const d = now || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  /* Zona waktu HP, supaya server mengirim pengingat menurut jam di HP. */
  A.timeZone = function () {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; }
  };
  /* Nama singkat zona waktu: WIB, WITA, atau GMT+9. */
  A.zoneName = function () {
    try {
      const part = new Intl.DateTimeFormat(A.locale(), { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName');
      return part ? part.value : A.timeZone();
    } catch (e) {
      return '';
    }
  };
  A.timeNow = function () {
    const d = new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  A.isDate = function (s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    const d = toUTC(s);
    return !isNaN(d.getTime()) && fromUTC(d) === s;
  };
  A.addDays = function (iso, n) {
    const d = toUTC(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return fromUTC(d);
  };
  A.daysBetween = function (from, to) {
    return Math.round((toUTC(to) - toUTC(from)) / 86400000);
  };
  A.addMonths = function (iso, n) {
    const parts = iso.split('-').map(Number);
    const target = new Date(Date.UTC(parts[0], parts[1] - 1 + n, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(parts[2], lastDay));
    return fromUTC(target);
  };
  A.startOfWeek = function (iso) {
    return A.addDays(iso, -((toUTC(iso).getUTCDay() + 6) % 7));
  };
  A.startOfMonth = (iso) => iso.slice(0, 8) + '01';
  A.endOfMonth = (iso) => A.addDays(A.addMonths(A.startOfMonth(iso), 1), -1);
  A.locale = () => (A.lang === 'en' ? 'en-GB' : 'id-ID');
  A.fmtDate = function (iso, style) {
    if (!A.isDate(iso)) return '';
    const opts = Object.assign({ timeZone: 'UTC' }, style || { day: 'numeric', month: 'short', year: 'numeric' });
    return new Intl.DateTimeFormat(A.locale(), opts).format(toUTC(iso));
  };

  /* "14:30" ditulis 14.30 dalam bahasa Indonesia. */
  const clock = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  /* Kapan catatan ini masuk ke AROES, waktu setempat: 'YYYY-MM-DD HH:mm'. */
  A.recordedAt = (tx) => {
    const d = new Date(tx.createdAt || '');
    return isNaN(d) ? '' : A.today(d) + ' ' + clock(d);
  };
  /* Jam transaksi. Catatan lama tanpa jam memakai jam masuknya, hanya bila
     dicatat pada hari yang sama; selain itu jamnya memang tidak diketahui. */
  A.txTime = (tx) => {
    if (tx.time) return tx.time;
    const at = A.recordedAt(tx);
    return at.slice(0, 10) === tx.date ? at.slice(11) : '';
  };

  A.fmtTime = (time) => (A.lang === 'en' ? String(time) : String(time).replace(':', '.'));
  /* Jam pengingat dan lama acaranya ditulis 12 jam: 8.30 AM (Indonesia), 8:30 AM (Inggris). */
  A.fmtClock = (time) => {
    const hour = Number(String(time).slice(0, 2));
    return ((hour % 12) || 12) + (A.lang === 'en' ? ':' : '.') + String(time).slice(3, 5) + (hour < 12 ? ' AM' : ' PM');
  };

  /* ---------- Uang ----------
     Mata uang selalu ditulis dengan kode internasional 3 huruf: IDR 45.000,
     USD 12,50. Catatan lama yang tidak punya kode dibaca sebagai IDR. */
  A.BASE = 'IDR';
  /* [kode, kelompok, nama Indonesia, nama Inggris] */
  A.CURRENCIES = [
    ['IDR', 'sea', 'Rupiah Indonesia', 'Indonesian rupiah'],
    ['SGD', 'sea', 'Dolar Singapura', 'Singapore dollar'],
    ['MYR', 'sea', 'Ringgit Malaysia', 'Malaysian ringgit'],
    ['THB', 'sea', 'Baht Thailand', 'Thai baht'],
    ['PHP', 'sea', 'Peso Filipina', 'Philippine peso'],
    ['VND', 'sea', 'Dong Vietnam', 'Vietnamese dong'],
    ['BND', 'sea', 'Dolar Brunei', 'Brunei dollar'],
    ['KHR', 'sea', 'Riel Kamboja', 'Cambodian riel'],
    ['LAK', 'sea', 'Kip Laos', 'Lao kip'],
    ['MMK', 'sea', 'Kyat Myanmar', 'Myanmar kyat'],
    ['USD', 'top', 'Dolar Amerika Serikat', 'US dollar'],
    ['EUR', 'top', 'Euro', 'Euro'],
    ['GBP', 'top', 'Pound sterling Inggris', 'British pound'],
    ['CHF', 'top', 'Franc Swiss', 'Swiss franc'],
    ['AUD', 'top', 'Dolar Australia', 'Australian dollar'],
    ['NZD', 'top', 'Dolar Selandia Baru', 'New Zealand dollar'],
    ['CAD', 'top', 'Dolar Kanada', 'Canadian dollar'],
    ['JPY', 'asia', 'Yen Jepang', 'Japanese yen'],
    ['CNY', 'asia', 'Yuan Tiongkok', 'Chinese yuan'],
    ['HKD', 'asia', 'Dolar Hong Kong', 'Hong Kong dollar'],
    ['TWD', 'asia', 'Dolar Taiwan', 'New Taiwan dollar'],
    ['KRW', 'asia', 'Won Korea Selatan', 'South Korean won'],
    ['MOP', 'asia', 'Pataca Makau', 'Macanese pataca'],
    ['INR', 'asia', 'Rupee India', 'Indian rupee'],
    ['PKR', 'asia', 'Rupee Pakistan', 'Pakistani rupee'],
    ['BDT', 'asia', 'Taka Bangladesh', 'Bangladeshi taka'],
    ['LKR', 'asia', 'Rupee Sri Lanka', 'Sri Lankan rupee'],
    ['NPR', 'asia', 'Rupee Nepal', 'Nepalese rupee'],
    ['SAR', 'me', 'Riyal Arab Saudi', 'Saudi riyal'],
    ['AED', 'me', 'Dirham Uni Emirat Arab', 'UAE dirham'],
    ['QAR', 'me', 'Riyal Qatar', 'Qatari riyal'],
    ['KWD', 'me', 'Dinar Kuwait', 'Kuwaiti dinar'],
    ['TRY', 'me', 'Lira Turki', 'Turkish lira']
  ];
  A.CODES = A.CURRENCIES.map((c) => c[0]);
  A.isCurrency = (code) => A.CODES.includes(code);
  /* Mata uang yang sehari-hari tidak memakai sen. */
  A.wholeCurrency = (code) => ['IDR', 'JPY', 'KRW', 'VND', 'KHR', 'LAK', 'MMK'].includes(code);
  A.currencyOf = (record) => (record && record.currency) || A.BASE;

  /* Nominal boleh sampai 2 desimal (sen). Hasil hitungan dibulatkan ke sen
     supaya tidak muncul angka seperti 0,30000000004. */
  A.cents = (n) => Math.round((Number(n) || 0) * 100) / 100;
  A.hasCents = (n) => Math.round((Number(n) || 0) * 100) % 100 !== 0;
  const thousands = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  /* 7000000.87 menjadi "7.000.000,87". Angka bulat tampil tanpa ",00". */
  const group = (n) => {
    const total = Math.round(Math.abs(n) * 100);
    const sen = total % 100;
    return thousands(String((total - sen) / 100)) + (sen ? ',' + pad(sen) : '');
  };
  A.groupDigits = group;
  A.fmtMoney = (n, code) => (Math.round(n * 100) < 0 ? '−' : '') + (code || A.BASE) + ' ' + group(n);

  /* Isian nominal disimpan sebagai teks tanpa pemisah ribuan, koma = desimal. */
  A.typedValue = (text) => Number(String(text || '').replace(',', '.')) || 0;
  A.toTyped = (n) => (n ? group(n).replace(/\./g, '') : '');
  A.groupTyped = (text) => {
    const parts = String(text || '').split(',');
    return thousands(parts[0] || '0') + (parts.length > 1 ? ',' + parts[1] : '');
  };
  /* Satu ketukan keypad: maksimal 12 angka bulat dan 2 desimal. */
  A.typeKey = function (value, key) {
    if (key === 'back') return value.slice(0, -1);
    if (key === ',') return value.includes(',') ? value : (value || '0') + ',';
    const parts = (value + key).split(',');
    if (parts.length > 1) return parts[0] + ',' + parts[1].slice(0, 2);
    return parts[0].replace(/^0+/, '').slice(0, 12);
  };
  /* Teks tempelan: "7.000.000,87", "7,000,000.87", atau "IDR 45.000". */
  A.looseTyped = function (text) {
    const s = String(text || '').replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
    const m = /^(.*)[.,](\d{1,2})$/.exec(s);
    const whole = (m ? m[1] : s).replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12);
    if (!m) return whole;
    return (whole || '0') + ',' + m[2];
  };

  /* Nomor rekening disalin tanpa spasi, titik, atau strip, supaya bisa langsung ditempel. */
  A.copyValue = (number) => (/^\+?[\d .-]+$/.test(number) ? number.replace(/[ .-]/g, '') : number);
  A.validAccountNumber = (number) => number.length <= 40 && /^[A-Za-z0-9 .+_$@-]*$/.test(number);
  A.fmtShort = function (n) {
    const abs = Math.abs(n);
    const units = A.lang === 'en' ? ['B', 'M', 'K'] : [' M', ' jt', ' rb'];
    const fmt = (v) => new Intl.NumberFormat(A.locale(), { maximumFractionDigits: v < 100 ? 1 : 0 }).format(v);
    const sign = n < 0 ? '−' : '';
    if (abs >= 1e9) return sign + fmt(abs / 1e9) + units[0];
    if (abs >= 1e6) return sign + fmt(abs / 1e6) + units[1];
    if (abs >= 1e3) return sign + fmt(abs / 1e3) + units[2];
    return sign + fmt(abs);
  };

  /* ---------- Sensor nominal ---------- */
  A.privacy = { hidden: true };
  A.mask = (code) => (code || A.BASE) + ' ••••••';
  A.money = (n, code) => (A.privacy.hidden ? A.mask(code) : A.fmtMoney(n, code));
  A.moneyShort = (n) => (A.privacy.hidden ? '•••' : A.fmtShort(n));
  const CODE = '(?:' + A.CODES.join('|') + ')';
  /* Teks asli dari bank memakai "Rp"; yang tampil di layar tetap kode 3 huruf. */
  const IN_TEXT = new RegExp('(rp|\\b' + CODE + ')\\s*\\.?\\s*\\d[\\d.,]*', 'gi');
  A.maskText = (text) => (A.privacy.hidden
    ? String(text || '').replace(IN_TEXT, (found, code) => (code.length === 2 ? A.BASE : code.toUpperCase()) + ' ••••')
    : String(text || ''));

  /* ---------- Sen tampil lebih kecil ----------
     Dua angka di belakang koma dibungkus elemen sendiri supaya hurufnya bisa
     dikecilkan. Isi teksnya tetap sama. Nama elemen khusus (x-uang, x-sen)
     dipakai agar tidak terkena gaya milik <span>. */
  const CENTS = new RegExp('(?<=' + CODE + ' [\\d.]*\\d)(,\\d{2})(?!\\d)');
  function withSmallCents(text, pattern) {
    const parts = String(text).split(pattern);
    if (parts.length === 1) return document.createTextNode(parts[0]);
    const box = document.createElement('x-uang');
    parts.forEach((part, i) => {
      if (i % 2 === 0) return box.append(part);
      const sen = document.createElement('x-sen');
      sen.textContent = part;
      box.append(sen);
    });
    return box;
  }
  A.moneyNode = (text) => withSmallCents(text, CENTS);
  /* Angka tanpa kode (isian di keypad): koma dan sen yang sedang diketik. */
  A.setTyped = (node, text) => node.replaceChildren(withSmallCents(text, /(?<=\d)(,\d{0,2})$/));
  /* Pengganti textContent untuk teks yang bisa berisi nominal. */
  A.setText = (node, text) => node.replaceChildren(A.moneyNode(text));

  /* ---------- Pembuat elemen (aman: teks selalu textContent) ---------- */
  function appendAll(node, kids, plain) {
    for (const k of kids) {
      if (k === null || k === undefined || k === false) continue;
      if (Array.isArray(k)) appendAll(node, k, plain);
      else if (k instanceof Node) node.append(k);
      else node.append(plain ? document.createTextNode(String(k)) : A.moneyNode(k));
    }
  }
  A.el = function (tag, props, ...kids) {
    const node = document.createElement(tag);
    let value;
    for (const [key, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (key === 'class') node.className = v;
      else if (key.startsWith('on') && typeof v === 'function') node.addEventListener(key.slice(2), v);
      else if (key === 'value') value = v;
      else if (key === 'checked') node.checked = true;
      else if (key === 'dataset') Object.assign(node.dataset, v);
      else node.setAttribute(key, v === true ? '' : v);
    }
    appendAll(node, kids, tag === 'option' || tag === 'textarea');
    if (value !== undefined) node.value = value;
    return node;
  };
  A.svg = function (tag, attrs, ...kids) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v !== undefined && v !== null) node.setAttribute(k, v);
    }
    appendAll(node, kids, true);
    return node;
  };
  A.sum = (list, pick) => list.reduce((total, item) => total + (pick ? pick(item) : item), 0);

  /* Mode Demo (demo.js): semua simpanan dialihkan ke kunci berawalan 'demo.',
     supaya data asli tidak terbaca dan tidak tertimpa. Dibaca sekali saat dibuka. */
  A.DEMO_FLAG = 'aroes.demo';
  /* Satu-satunya yang dipakai bersama: kata sandi developer. */
  const SHARED = ['arus.devpin'];
  A.isDemo = false;
  try { A.isDemo = localStorage.getItem(A.DEMO_FLAG) === '1' && localStorage.getItem('demo.arus.config') !== null; } catch (e) { /* penyimpanan diblokir */ }
  A.storageKey = (key) => (A.isDemo && !SHARED.includes(key) ? 'demo.' + key : key);

  /* Simulasi tanggal (alatdev.js), hanya di Mode Demo: jam aplikasi digeser
     sejumlah hari penuh. A.realNow tetap jam asli. */
  A.SIM_KEY = 'arus.simdate';
  A.simDate = '';
  A.realNow = () => Date.now();
  if (A.isDemo) {
    try {
      const want = JSON.parse(localStorage.getItem(A.storageKey(A.SIM_KEY)) || '""');
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(want);
      if (m) {
        const Real = Date;
        const now = new Real();
        const shift = Real.UTC(+m[1], +m[2] - 1, +m[3]) - Real.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        window.Date = class extends Real {
          constructor(...args) { if (args.length) super(...args); else super(Real.now() + shift); }
          static now() { return Real.now() + shift; }
        };
        A.realNow = () => Real.now();
        A.simDate = want;
      }
    } catch (e) { /* tanggal asli */ }
  }

  /* Penyimpanan lokal yang tidak membuat aplikasi macet bila ditolak. */
  A.load = function (key, fallback) {
    try {
      const raw = localStorage.getItem(A.storageKey(key));
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  };
  A.save = function (key, value) {
    try {
      if (value === null || value === undefined) localStorage.removeItem(A.storageKey(key));
      else localStorage.setItem(A.storageKey(key), JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  };
})();
