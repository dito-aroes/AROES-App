/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Code.gs
 * Fungsi : Pintu masuk web app, database Google Sheet, transaksi,
 *          pengaturan, dan pencatatan otomatis dari notifikasi.
 *
 * LANGKAH PERTAMA: pilih fungsi "setup" di bagian atas editor,
 * klik Run, lalu salin KODE RAHASIA dari jendela log.
 *
 * Keamanan: semua permintaan wajib membawa kode rahasia. Kode itu
 * disimpan di Script Properties, bukan di spreadsheet.
 * ===================================================================== */

const ARUS_VERSION = '1.36.0';
const TZ = 'Asia/Jakarta';
const HANDLER_PENGINGAT = 'jalankanPengingat';
const TX_TYPES = ['pengeluaran', 'pemasukan', 'pindah'];

/* Susunan kolom tiap sheet: [kunci, judul kolom, jenis] */
const SHEETS = {
  tx: {
    name: 'Transaksi',
    cols: [
      ['id', 'ID'], ['date', 'Tanggal', 'date'], ['time', 'Waktu', 'time'], ['type', 'Jenis'],
      ['amount', 'Nominal', 'num'], ['fee', 'Biaya', 'num'], ['category', 'Kategori'], ['note', 'Catatan'],
      ['source', 'Sumber'], ['merchant', 'Merchant'], ['review', 'Perlu Dicek', 'bool'],
      ['createdAt', 'Dibuat'], ['updatedAt', 'Diubah'], ['raw', 'Teks Notifikasi'],
      ['account', 'Sumber Dana'], ['toAccount', 'Tujuan Dana'], ['attachments', 'Lampiran'],
      ['currency', 'Mata Uang'], ['toAmount', 'Nominal Diterima', 'num'], ['toCurrency', 'Mata Uang Tujuan'],
      ['reminderId', 'ID Pengingat'], ['fxAmount', 'Nominal Asing', 'num'], ['fxCurrency', 'Mata Uang Asing'],
      ['fxAuto', 'Konversi Otomatis', 'bool']
    ]
  },
  reminders: {
    name: 'Pengingat',
    cols: [
      ['id', 'ID'], ['title', 'Judul'], ['dueDate', 'Jatuh Tempo', 'date'], ['category', 'Kategori'],
      ['estCost', 'Perkiraan Biaya', 'num'], ['repeatEvery', 'Ulang Setiap', 'num'], ['repeatUnit', 'Satuan Ulang'],
      ['offsets', 'Ingatkan H-'], ['location', 'Lokasi'], ['link', 'Tautan'], ['phone', 'No HP/WhatsApp'],
      ['note', 'Catatan'], ['status', 'Status'], ['createdAt', 'Dibuat'], ['updatedAt', 'Diubah'], ['sent', 'Log Kirim'],
      ['autoNext', 'Jadwal Tetap', 'bool'], ['anchor', 'Tanggal Acuan', 'date'], ['notifyTime', 'Jam Ingatkan', 'time'],
      ['currency', 'Mata Uang'], ['attachments', 'Lampiran'],
      ['calEventId', 'ID Acara Kalender'], ['calHash', 'Sidik Kalender'],
      ['autoDebit', 'Autodebit', 'bool'], ['debitAccount', 'Sumber Autodebit'], ['debitHold', 'Autodebit Tertahan'],
      ['duration', 'Durasi Acara'], ['scope', 'Terkait']
    ]
  },
  reminderLog: {
    name: 'Riwayat Pengingat',
    cols: [
      ['id', 'ID'], ['reminderId', 'ID Pengingat'], ['title', 'Judul'], ['doneDate', 'Tanggal Selesai', 'date'],
      ['dueDate', 'Jatuh Tempo', 'date'], ['cost', 'Biaya', 'num'], ['fee', 'Biaya Admin', 'num'],
      ['txId', 'ID Transaksi'], ['note', 'Catatan'], ['createdAt', 'Dibuat'], ['currency', 'Mata Uang'],
      ['action', 'Tindakan'], ['estCost', 'Perkiraan Biaya', 'num'], ['assetId', 'ID Aset']
    ]
  },
  notifLog: {
    name: 'Log Notifikasi',
    cols: [
      ['at', 'Waktu'], ['app', 'Aplikasi'], ['status', 'Status'], ['reason', 'Alasan'],
      ['amount', 'Nominal', 'num'], ['text', 'Teks'], ['txId', 'ID Transaksi']
    ]
  },
  inbox: {
    name: 'Kotak Notifikasi',
    cols: [
      ['id', 'ID'], ['at', 'Waktu'], ['kind', 'Jenis'], ['ref', 'ID Terkait'], ['detail', 'Keterangan'],
      ['due', 'Jatuh Tempo', 'date'], ['read', 'Sudah Dibaca', 'bool']
    ]
  },
  adjust: {
    name: 'Penyesuaian',
    cols: [
      ['id', 'ID'], ['at', 'Waktu'], ['date', 'Tanggal', 'date'], ['account', 'Sumber Dana'], ['currency', 'Mata Uang'],
      ['before', 'Saldo Tercatat', 'num'], ['after', 'Saldo Sebenarnya', 'num'], ['note', 'Catatan']
    ]
  },
  assets: {
    name: 'Aset',
    cols: [
      ['id', 'ID'], ['kind', 'Jenis'], ['symbol', 'Kode'], ['name', 'Nama'], ['qty', 'Jumlah'],
      ['avgPrice', 'Harga Beli Rata-rata'], ['price', 'Harga Sekarang'], ['priceAt', 'Harga Diperbarui'],
      ['currency', 'Mata Uang'], ['note', 'Catatan'], ['createdAt', 'Dibuat'], ['updatedAt', 'Diubah']
    ]
  },
  debts: {
    name: 'Utang',
    cols: [
      ['id', 'ID'], ['billId', 'ID Tagihan'], ['txId', 'ID Transaksi'], ['title', 'Judul'], ['date', 'Tanggal', 'date'],
      ['friend', 'Teman'], ['direction', 'Arah'], ['amount', 'Nominal', 'num'], ['paid', 'Terbayar', 'num'],
      ['payments', 'Pembayaran'], ['currency', 'Mata Uang'], ['status', 'Status'], ['createdAt', 'Dibuat'], ['updatedAt', 'Diubah']
    ]
  },
  assetHistory: {
    name: 'Riwayat Aset',
    /* Satu baris per hari; isinya daftar aset hari itu (lihat Aset.gs). */
    cols: [['date', 'Tanggal', 'date'], ['takenAt', 'Dicatat'], ['data', 'Data']]
  },
  /* Ikon unggahan sendiri: gambar kecil sebagai data URL. */
  icons: { name: 'Ikon', cols: [['id', 'Kunci'], ['data', 'Gambar'], ['updatedAt', 'Diubah']] },
  trash: { name: 'Terhapus', cols: [['deletedAt', 'Dihapus'], ['kind', 'Jenis'], ['json', 'Data']] },
  rules: {
    name: 'Aturan',
    cols: [['key', 'Kunci Merchant'], ['type', 'Jenis'], ['category', 'Kategori'], ['updatedAt', 'Diubah'], ['toAccount', 'Tujuan Dana']]
  }
};

/* Transaksi yang ditahan karena mirip autodebit: belum dihitung di mana pun sampai kamu memutuskan. */
/* Tagihan Split Bill yang dibagikan lewat tautan: kode acak per tagihan dan siapa yang menandai sudah bayar. */
SHEETS.shares = {
  name: 'Split Dibagikan',
  cols: [['id', 'ID Tagihan'], ['token', 'Kode'], ['title', 'Judul'], ['currency', 'Mata Uang'], ['members', 'Anggota'], ['claims', 'Menandai Bayar'], ['createdAt', 'Dibuat']]
};

SHEETS.held = {
  name: 'Transaksi Ditahan',
  cols: SHEETS.tx.cols.concat([['dupOf', 'ID Transaksi Mirip'], ['heldAt', 'Ditahan Pada']])
};

/* Sumber dana bawaan. Tambahan buatan sendiri memakai id berawalan "a_". */
/* "talangan" menampung bagian teman saat kamu membayari split bill. */
const ACCOUNT_BUILTIN = ['mybca', 'livin', 'brimo', 'jenius', 'gopay', 'ovo', 'dana', 'shopeepay', 'tunai', 'talangan'];
/* Jenis sumber dana buatan sendiri. Harus sama dengan daftar di kategori.js. */
const ACCOUNT_KINDS = ['bank', 'ewallet', 'deposito', 'kartu', 'tunai', 'tabungan', 'investasi', 'emoney', 'lainnya'];

const DEFAULT_SETTINGS = {
  lang: 'id',
  /* Mata uang utama, dan kurs isian sendiri (IDR untuk 1 unit). */
  currency: 'IDR',
  rates: {},
  accounts: [],
  cashAsExpense: false,
  askFee: false,
  trustAuto: false,
  hideEquiv: false,
  ownKeywords: [],
  customCategories: [],
  /* Nama panggilan dan tanggal lahir, untuk sapaan di Beranda. */
  profile: { name: '', birthdate: '' },
  /* Saham dan kripto yang dipantau harganya. */
  watchlist: [],
  /* Pengingat disalin ke Google Calendar milik pemilik server. */
  calendarSync: false,
  /* Jenis aset buatan sendiri: { id: "k_...", name }. */
  assetKinds: [],
  /* Gaji atau pemasukan bulanan untuk rencana anggaran. variable: jumlahnya
     tidak tetap, nominalnya hanya perkiraan. */
  income: { amount: 0, currency: 'IDR', variable: false },
  /* Negara tempat tinggal (kode 2 huruf), target keuangan, dan tanda isian
     awal sudah selesai. */
  country: '',
  goals: [],
  /* Urutan pilihan sendiri: sumber dana, aset, dan kelompok aset. Disimpan
     di properti terpisah supaya pengaturan tidak melewati batas ukurannya. */
  order: {},
  onboarded: false,
  /* Anggaran bulanan per kategori: { idKategori: { amount, currency } }. */
  budgets: {},
  /* Sisa aman dibelanjakan: tanggal gajian (0 = tidak tentu), dan pilihan sumber dana {id: dihitung}. */
  safe: { payday: 25, picks: {} },
  /* txPush: push transaksi "all" (semua), "auto" (hanya otomatis), atau "off". */
  notify: { hour: 8, emailOn: true, email: '', defaultOffsets: [7, 3, 1], txPush: 'all', txAmount: true, monthly: true, budget: true, weekly: true }
};

/* ---------------------------------------------------------------
 * Fungsi yang dijalankan manual dari editor
 * --------------------------------------------------------------- */

/** Jalankan satu kali setelah menempelkan semua file. Aman diulang. */
function setup() {
  const props = PropertiesService.getScriptProperties();
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  const savedId = props.getProperty('SHEET_ID');
  /* Salinan spreadsheet tidak boleh mewarisi kode rahasia spreadsheet asalnya. */
  if (ss && savedId && savedId !== ss.getId()) {
    ['TOKEN', 'SAMBUNG', 'DEVICES', 'DEVICE_SEEN', 'DICABUT', 'ULANG', 'MASUK', 'VERIFIKASI'].forEach(function (k) { props.deleteProperty(k); });
    saveSubscriptions_([]);
  }
  if (!ss && savedId) ss = SpreadsheetApp.openById(savedId);
  if (!ss) ss = SpreadsheetApp.create('AROES - Database Keuangan');
  props.setProperty('SHEET_ID', ss.getId());
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(SHEETS).forEach(function (k) { ensureSheet_(ss, SHEETS[k]); });
  if (!props.getProperty('TOKEN')) props.setProperty('TOKEN', buatKode_());
  ensureVapidKeys_();
  pasangJadwal_();
  MailApp.getRemainingDailyQuota();
  Logger.log('SETUP SELESAI.');
  Logger.log('Database : ' + ss.getUrl());
  Logger.log('KODE RAHASIA (masukkan di HP, jangan dibagikan):');
  Logger.log(props.getProperty('TOKEN'));
}

/** Menampilkan lagi kode rahasia di log. */
function lihatKodeRahasia() {
  Logger.log(PropertiesService.getScriptProperties().getProperty('TOKEN') || 'Belum ada. Jalankan setup.');
}

/** Membuat kode rahasia baru. Kode lama langsung tidak berlaku, semua perangkat
 *  dikeluarkan, dan harus disambungkan serta diverifikasi ulang. */
function gantiKodeRahasia() {
  PropertiesService.getScriptProperties().setProperty('TOKEN', buatKode_());
  lupakanPerangkat_();
  saveSubscriptions_([]);
  lihatKodeRahasia();
}

function buatKode_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

/** Jadwal otomatis yang memeriksa pengingat setiap 5 menit. */
const JADWAL_VERSI = '5menit';

function pasangJadwal_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === HANDLER_PENGINGAT) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger(HANDLER_PENGINGAT).timeBased().everyMinutes(5).create();
  setProp_('JADWAL', JADWAL_VERSI);
}

/* ---------------------------------------------------------------
 * Web app
 * --------------------------------------------------------------- */

function doGet() {
  return json_({ ok: true, app: 'AROES', version: ARUS_VERSION, message: 'Server AROES aktif. Data hanya bisa dibuka di perangkat yang sudah diverifikasi pemiliknya.' });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '');
  } catch (err) {
    return json_({ ok: false, error: 'bad_request' });
  }
  if (!body || typeof body !== 'object') return json_({ ok: false, error: 'unauthorized' });
  try {
    /* Tiga langkah menyambung, dengan pemeriksaannya sendiri. */
    if (body.action === 'pair') return json_(tukarSambungan_(body));
    if (body.action === 'loginStart') return json_(mulaiMasuk_(body));
    if (body.action === 'loginConfirm') return json_(selesaikanMasuk_(body));
    /* Dua aksi publik untuk halaman Split Bill yang dibagikan: hanya dengan kode acak tagihan, tanpa akses ke data lain. */
    if (body.action === 'splitPay') return json_(splitPay_(body));
    if (body.action === 'splitView') return json_(splitView_(body));

    const rahasia = isTokenValid_(body.token);
    if (!rahasia && !kunciPerangkatSah_(body.token)) return json_({ ok: false, error: kunciDicabut_(body.token) ? 'device_removed' : kunciUlang_(body.token) ? 'verify_device' : 'unauthorized' });
    if (rahasia && wajibVerifikasi_()) {
      if (AKSI_KODE_RAHASIA.indexOf(body.action) < 0) return json_({ ok: false, error: 'verify_device' });
      if (body.action === 'ping') return json_({ ok: true, version: ARUS_VERSION, verify: true });
    }
    if (!rahasia && body.action === 'logout') return json_(withLock_(function () { return keluarPerangkat_(body); }));
    return json_(route_(body));
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    /* Isian yang ditolak (kode kesalahan sendiri) bukan gangguan server. */
    if (!err.code) devNote_('server', body.action + ': ' + (err.message || err));
    return json_({ ok: false, error: err.code || 'server_error', message: String(err.message || err) });
  }
}

function route_(body) {
  switch (body.action) {
    case 'ping': return { ok: true, version: ARUS_VERSION };
    case 'sync': return recordThenPush_(handleSync_, body, false);
    case 'notif': return recordThenPush_(handleNotif_, body, true);
    case 'parseTest': return parseTest_(body);
    case 'scan': return handleScan_(body);
    case 'attAdd': return handleAttAdd_(body);
    case 'attGet': return handleAttGet_(body);
    case 'attDelete': return withLock_(function () { return handleAttDelete_(body); });
    case 'devices': return perangkatTerhubung_(body);
    case 'deviceRemove': return withLock_(function () { return hapusPerangkat_(body); });
    case 'secure': return withLock_(function () { return amankanAkun_(body); });
    case 'log': return { ok: true, rows: readNotifLog_() };
    case 'pushSubscribe': return withLock_(function () { addSubscription_(body.endpoint, body.keys, body.app, body.token); return { ok: true, devices: getSubscriptions_().length }; });
    case 'pushUnsubscribe': return withLock_(function () { removeSubscription_(body.endpoint); return { ok: true, devices: getSubscriptions_().length }; });
    case 'testNotif': return withLock_(function () { return kirimTes_(); });
    case 'rates': return withLock_(function () { refreshRates_(true); return { ok: true, rates: publicRates_() }; });
    case 'geo': return handleGeo_(body);
    case 'lockCodeSend': return withLock_(function () { return lockCodeSend_(body); });
    case 'lockCodeCheck': return withLock_(function () { return lockCodeCheck_(body); });
    case 'market': return handleMarket_(body);
    case 'assetHistory': return handleAssetHistory_(body);
    case 'wipe': return withLock_(function () { return handleWipe_(body); });
    case 'backup': return withLock_(function () { return handleBackup_(); });
    case 'restore': return withLock_(function () { return handleRestore_(body); });
    case 'contact': return withLock_(function () { return handleContact_(body); });
    case 'devlog': return withLock_(function () { return handleDevLog_(body); });
    default: return { ok: false, error: 'unknown_action' };
  }
}

/* Push transaksi baru dikirim setelah data tersimpan dan kunci dilepas. */
function recordThenPush_(handler, body, auto) {
  const created = [];
  const debits = { created: [], held: [] };
  let alerts = [];
  const reply = withLock_(function () {
    const answer = handler(body, created, debits);
    /* Catatan otomatis dari notifikasi bank masuk ke daftar notifikasi. */
    if (auto) inboxTransactions_(created);
    alerts = checkBudgets_(new Date());
    /* Jawaban sinkron ikut memuat baris peringatan yang baru dibuat. */
    if (alerts.length && answer && answer.data) answer.data.inbox = publicInbox_();
    return answer;
  });
  pushTransactions_(created, auto);
  notifyAutoDebits_(debits);
  pushBudgets_(alerts);
  return reply;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function isTokenValid_(token) {
  const expected = prop_('TOKEN');
  if (!expected || typeof token !== 'string') return false;
  const given = token.trim();
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    return fn();
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

/* ---------------------------------------------------------------
 * Kode sekali pakai lewat email: lupa passcode, atau konfirmasi hapus dan
 * impor data
 * Kode hanya dikirim ke akun Google pemilik server ini. Alamatnya tidak
 * bisa dipilih atau diubah dari aplikasi. Yang disimpan hanya sidiknya.
 * --------------------------------------------------------------- */

const LOCK_CODE = { minutes: 10, tries: 5, gapSeconds: 60, perHour: 3 };

function lockState_() {
  try { return JSON.parse(prop_('LOCK_CODE') || '{}') || {}; } catch (e) { return {}; }
}

function lockPurpose_(body) { return body.purpose === 'wipe' || body.purpose === 'restore' ? body.purpose : 'passcode'; }

/* Judul dan kalimat pertama email untuk tiap keperluan: [Indonesia, Inggris]. */
const LOCK_MAIL = {
  passcode: {
    subject: ['AROES: lupa passcode', 'AROES: forgotten passcode'],
    first: ['Ada permintaan membuat passcode baru untuk aplikasi AROES-mu.', 'A new passcode was requested for your AROES app.']
  },
  wipe: {
    subject: ['AROES: hapus semua data', 'AROES: delete all data'],
    first: ['Ada permintaan MENGHAPUS SEMUA DATA di aplikasi AROES-mu.', 'Someone asked to DELETE ALL DATA in your AROES app.']
  },
  restore: {
    subject: ['AROES: impor data', 'AROES: import data'],
    first: ['Ada permintaan MENGIMPOR DATA dari file cadangan ke aplikasi AROES-mu.', 'Someone asked to IMPORT DATA from a backup file into your AROES app.']
  }
};

function lockHash_(salt, code) {
  return hex_(sha256_(utf8_(salt + '|' + code)));
}

function maskEmail_(email) {
  const parts = String(email).split('@');
  return parts[0].slice(0, 2) + '•••@' + (parts[1] || '');
}

function lockCodeSend_(body) {
  const owner = ownerEmail_();
  if (!owner) fail_('mail_failed');
  const now = Date.now();
  const sent = (lockState_().sent || []).filter(function (at) { return now - at < 3600000; });
  if (sent.length && now - sent[sent.length - 1] < LOCK_CODE.gapSeconds * 1000) fail_('lock_code_wait');
  if (sent.length >= LOCK_CODE.perHour) fail_('lock_code_limit');

  const number = randomBytes_(4).reduce(function (n, b) { return n * 256 + b; }, 0) % 1000000;
  const code = ('000000' + number).slice(-6);
  const en = body.lang === 'en';
  const purpose = lockPurpose_(body);
  const mail = LOCK_MAIL[purpose];
  const text = en ? [
    mail.first[1],
    '',
    'Code: ' + code,
    'Valid for ' + LOCK_CODE.minutes + ' minutes, one use only.',
    '',
    'If this was not you, do not give this code to anyone. Open Apps Script, run the function gantiKodeRahasia, then connect your own phone again.'
  ] : [
    mail.first[0],
    '',
    'Kode: ' + code,
    'Berlaku ' + LOCK_CODE.minutes + ' menit, sekali pakai.',
    '',
    'Kalau bukan kamu yang meminta, jangan berikan kode ini kepada siapa pun. Buka Apps Script, jalankan fungsi gantiKodeRahasia, lalu sambungkan ulang HP-mu.'
  ];
  let quota = 0;
  try { quota = MailApp.getRemainingDailyQuota(); } catch (err) { console.error(err); fail_('mail_failed'); }
  if (quota < 1) fail_('mail_quota');
  try {
    MailApp.sendEmail({ to: owner, subject: mail.subject[en ? 1 : 0], name: 'AROES', body: text.join('\n') });
  } catch (err) {
    console.error(err);
    fail_('mail_failed');
  }
  const salt = Utilities.getUuid();
  setProp_('LOCK_CODE', JSON.stringify({ purpose: purpose, salt: salt, hash: lockHash_(salt, code), expires: now + LOCK_CODE.minutes * 60000, tries: 0, sent: sent.concat(now) }));
  return { ok: true, email: maskEmail_(owner), minutes: LOCK_CODE.minutes };
}

function lockCodeCheck_(body) {
  const state = lockState_();
  /* Kode untuk satu keperluan tidak berlaku untuk keperluan lain. */
  if (!state.hash || Date.now() > state.expires || (state.purpose || 'passcode') !== lockPurpose_(body)) fail_('lock_code_expired');
  state.tries = (state.tries || 0) + 1;
  const right = lockHash_(state.salt, String(body.code || '').trim()) === state.hash;
  /* Kode dibuang setelah dipakai, atau setelah terlalu sering salah. */
  const spent = right || state.tries >= LOCK_CODE.tries;
  if (spent) delete state.hash;
  setProp_('LOCK_CODE', JSON.stringify(state));
  if (!right) fail_(spent ? 'lock_code_expired' : 'lock_code_wrong');
  return { ok: true };
}

/* ---------------------------------------------------------------
 * Sinkronisasi dengan aplikasi
 * --------------------------------------------------------------- */

function handleSync_(body, created, debits) {
  noteTimeZone_(body.tz);
  const ops = Array.isArray(body.ops) ? body.ops.slice(0, 200) : [];
  /* Perangkat yang belum tahu datanya sudah dihapus: antrean lamanya tidak diterapkan. */
  const reset = prop_('DATA_RESET') || '';
  const stale = !!reset && typeof body.reset === 'string' && body.reset !== reset;
  const results = ops.map(function (op) {
    if (stale) return { opId: op && op.opId, ok: false, error: 'data_reset' };
    try {
      const added = applyOp_(op || {});
      if (added) created.push(added);
      return { opId: op && op.opId, ok: true };
    } catch (err) {
      console.error(err);
      return { opId: op && op.opId, ok: false, error: err.code || 'server_error', message: String(err.message || err) };
    }
  });
  const due = runAutoDebits_(new Date());
  inboxTransactions_(due.created);
  if (debits) {
    debits.created = due.created;
    debits.held = due.held;
  }
  rollReminders_(deviceToday_());
  syncCalendar_(CAL_BATCH.sync);
  if (usesOtherCurrency_()) refreshRates_(false);
  return { ok: true, results: results, data: snapshot_() };
}

/** Mengembalikan transaksi bila perubahan ini mencatat transaksi baru. */
function applyOp_(op) {
  switch (op.type) {
    case 'txAdd': return txAdd_(op.tx);
    case 'txUpdate': txUpdate_(op.tx, !!op.remember); break;
    case 'txDelete': txDelete_(op.id); break;
    case 'splitShare': splitShare_(op); break;
    case 'splitClaimClear': splitClaimClear_(op); break;
    case 'holdKeep': holdKeep_(op.id); break;
    case 'holdDrop': holdDrop_(op.id); break;
    case 'settings': updateSettings_(op.patch); break;
    case 'remAdd': remAdd_(op.reminder); break;
    case 'remUpdate': remUpdate_(op.reminder); break;
    case 'remDelete': remDelete_(op.id); break;
    case 'remComplete': return remComplete_(op);
    case 'assetAdd': assetAdd_(op.asset); break;
    case 'assetUpdate': assetUpdate_(op.asset); break;
    case 'assetDelete': assetDelete_(op.id); iconSet_({ id: 'ast:' + op.id }); break;
    case 'debtAdd': debtAdd_(op.debt); break;
    case 'debtUpdate': debtUpdate_(op.debt); break;
    case 'debtDelete': debtDelete_(op.id); break;
    case 'inboxRead': inboxRead_(op); break;
    case 'icon': iconSet_(op); break;
    default: fail_('unknown_op');
  }
  return null;
}

function snapshot_() {
  return {
    version: ARUS_VERSION,
    resetAt: prop_('DATA_RESET') || '',
    today: today_(),
    sheetUrl: getSS_().getUrl(),
    transactions: readAll_(SHEETS.tx).map(publicTx_),
    held: readAll_(SHEETS.held).map(publicTx_),
    shares: readAll_(SHEETS.shares).map(publicShare_),
    reminders: readAll_(SHEETS.reminders).map(publicReminder_),
    reminderLog: readAll_(SHEETS.reminderLog).map(stripRow_),
    assets: readAll_(SHEETS.assets).map(publicAsset_),
    debts: readAll_(SHEETS.debts).map(publicDebt_),
    inbox: publicInbox_(),
    icons: publicIcons_(),
    weekly: typeof publicWeekly_ === 'function' ? publicWeekly_() : [],
    adjustments: readAll_(SHEETS.adjust).slice(-300).map(stripRow_),
    calendar: publicCalendar_(),
    settings: getSettings_(),
    rates: publicRates_(),
    push: { publicKey: prop_('VAPID_PUBLIC') || '', epoch: Number(prop_('PUSH_EPOCH') || 0), devices: getSubscriptions_().length, lastError: prop_('PUSH_LAST_ERROR') || '' }
  };
}

/* ---------------------------------------------------------------
 * Hapus semua data (dari menu Pengaturan di aplikasi)
 * Dihapus: transaksi, pengingat dan riwayatnya, aset dan riwayatnya,
 * pantauan harga, sumber dana beserta saldo dan nomornya, notifikasi,
 * log, data terhapus, aturan merchant, acara kalender, dan lampiran.
 * Tetap  : pengaturan, profil, kategori, kode rahasia, dan perangkat.
 * Face ID, passcode, atau kode email diperiksa di aplikasi.
 * --------------------------------------------------------------- */

const WIPE_WORD = 'HAPUS-SEMUA-DATA';
const WIPE_SHEETS = ['tx', 'reminders', 'reminderLog', 'notifLog', 'inbox', 'assets', 'assetHistory', 'debts', 'trash', 'rules', 'adjust', 'icons'];

function handleWipe_(body) {
  if (body.confirm !== WIPE_WORD) fail_('invalid_confirm');
  noteTimeZone_(body.tz);
  /* Ditandai paling dulu, supaya antrean lama di perangkat lain ditolak. */
  setProp_('DATA_RESET', nowIso_() + ' ' + Utilities.getUuid().slice(0, 8));
  readAll_(SHEETS.reminders).forEach(calForget_);
  WIPE_SHEETS.forEach(function (k) { emptySheet_(SHEETS[k]); });

  let saved = {};
  try { saved = JSON.parse(prop_('SETTINGS') || '{}') || {}; } catch (e) { saved = {}; }
  /* Sumber dana bawaan muncul lagi dalam keadaan kosong. */
  delete saved.accounts;
  delete saved.watchlist;
  delete saved.goals;
  setProp_('SETTINGS', JSON.stringify(saved));
  setProp_('CAL_LINKED', '');
  setProp_('RIWAYAT', '');
  setProp_('URUTAN', '');
  setProp_('MINGGUAN', '');
  setProp_('MINGGUAN_SENT', '');
  markAssetsChanged_();

  const filesLeft = !trashAttachments_();
  return { ok: true, filesLeft: filesLeft, data: snapshot_() };
}

/* Baris judul tetap ada. */
function emptySheet_(def) {
  const sh = sheet_(def);
  const rows = sh.getLastRow() - 1;
  if (rows > 0) sh.getRange(2, 1, rows, sh.getLastColumn()).clearContent();
}

/* Seluruh folder bukti dipindah ke Sampah Drive sekaligus; folder baru
   dibuat sendiri saat ada lampiran berikutnya. */
function trashAttachments_() {
  const id = prop_('ATT_FOLDER_ID');
  if (!id) return true;
  try {
    DriveApp.getFolderById(id).setTrashed(true);
    setProp_('ATT_FOLDER_ID', '');
    return true;
  } catch (err) {
    console.error(err);
    devNote_('hapus', String((err && err.message) || err));
    return false;
  }
}

/* ---------------------------------------------------------------
 * Cadangan dan impor data
 * Cadangan berisi data yang bisa dihapus lewat "Hapus data" (kecuali log
 * notifikasi dan daftar data terhapus), ditambah sumber dana, pantauan,
 * kategori buatan sendiri, dan kata kunci nama sendiri. Kode rahasia,
 * perangkat, dan alamat email tidak ikut.
 * Impor hanya MENAMBAH yang belum ada: tidak ada yang ditimpa atau dihapus.
 * Face ID, passcode, atau kode email diperiksa di aplikasi.
 * --------------------------------------------------------------- */

const BACKUP_FORMAT = 1;
const RESTORE_WORD = 'PULIHKAN-DATA';
const BACKUP_SHEETS = ['tx', 'reminders', 'reminderLog', 'inbox', 'assets', 'assetHistory', 'debts', 'rules', 'adjust', 'icons'];
const RESTORE_MAX_ROWS = 50000;
/* Panjang teks terpanjang yang diterima per kolom; selain ini 500. */
const RESTORE_TEXT = { data: 45000, raw: 1000, attachments: 5000, sent: 5000 };
const ASSET_MAX = 200;

function handleBackup_() {
  const tables = {};
  BACKUP_SHEETS.forEach(function (k) {
    tables[k] = readAll_(SHEETS[k]).map(function (row) {
      const copy = stripRow_(row);
      delete copy.calEventId;
      delete copy.calHash;
      return copy;
    });
  });
  const s = getSettings_();
  return {
    ok: true,
    backup: {
      app: 'AROES', format: BACKUP_FORMAT, version: ARUS_VERSION, at: nowIso_(),
      tables: tables,
      settings: {
        accounts: s.accounts, watchlist: s.watchlist, customCategories: s.customCategories, ownKeywords: s.ownKeywords,
        assetKinds: s.assetKinds, budgets: s.budgets, income: s.income, safe: s.safe, goals: s.goals, order: s.order
      },
      attFolder: prop_('ATT_FOLDER_ID') || ''
    }
  };
}

function handleRestore_(body) {
  if (body.confirm !== RESTORE_WORD) fail_('invalid_confirm');
  const backup = body.backup;
  if (!backup || backup.app !== 'AROES' || !(backup.format >= 1) || !backup.tables || typeof backup.tables !== 'object') fail_('invalid_backup');
  if (backup.format > BACKUP_FORMAT) fail_('backup_newer');
  const total = BACKUP_SHEETS.reduce(function (n, k) { return n + (Array.isArray(backup.tables[k]) ? backup.tables[k].length : 0); }, 0);
  if (total > RESTORE_MAX_ROWS) fail_('invalid_backup');
  noteTimeZone_(body.tz);

  const report = { added: {}, skipped: 0, invalid: 0, accounts: 0, filesLost: 0 };
  restoreFolder_(String(backup.attFolder || ''));
  /* Sumber dana lebih dulu: mata uangnya dipakai untuk memeriksa transaksi. */
  restoreSettings_(backup.settings || {}, report);

  const currencies = accountCurrencies_();
  restoreRows_(backup, 'tx', 'id', report, function (row) { return restoreTx_(row, currencies, report); });
  restoreRows_(backup, 'reminders', 'id', report, function (row) { return restoreReminder_(row, report); });
  restoreRows_(backup, 'reminderLog', 'id', report, restoreLog_);
  restoreRows_(backup, 'rules', 'key', report, restoreRule_);
  restoreRows_(backup, 'adjust', 'id', report, restoreAdjust_);
  restoreRows_(backup, 'icons', 'id', report, restoreIcon_);
  const room = ASSET_MAX - readAll_(SHEETS.assets).length;
  let assets = 0;
  restoreRows_(backup, 'assets', 'id', report, function (row) {
    if (assets >= room) return null;
    const asset = validateAsset_(row);
    asset.updatedAt = str_(row.updatedAt, 40) || asset.updatedAt;
    assets++;
    return asset;
  });
  restoreRows_(backup, 'assetHistory', 'date', report, restoreHistory_);
  restoreRows_(backup, 'debts', 'id', report, validateDebt_);
  restoreRows_(backup, 'inbox', 'id', report, restoreInbox_);

  /* Dua daftar ini dipangkas dari atas, jadi urutannya harus dari yang lama. */
  if (report.added.assetHistory) {
    sortSheet_(SHEETS.assetHistory, 'date');
    const extra = sheet_(SHEETS.assetHistory).getLastRow() - 1 - HISTORY_DAYS;
    if (extra > 0) sheet_(SHEETS.assetHistory).deleteRows(2, extra);
  }
  if (report.added.inbox) {
    sortSheet_(SHEETS.inbox, 'at');
    inboxTrim_();
  }
  markAssetsChanged_();
  return { ok: true, report: report, data: snapshot_() };
}

/* Baris yang kuncinya sudah ada dilewati; yang rusak dihitung, bukan dipaksakan. */
function restoreRows_(backup, name, key, report, build) {
  const def = SHEETS[name];
  const list = Array.isArray(backup.tables[name]) ? backup.tables[name] : [];
  const have = {};
  readAll_(def).forEach(function (r) { have['k' + r[key]] = true; });
  const fresh = [];
  list.forEach(function (source) {
    /* Yang sudah ada tidak diperiksa lebih jauh: file buktinya tidak disentuh. */
    if (source && have['k' + source[key]]) { report.skipped++; return; }
    let row = null;
    try {
      row = build(restoreShape_(def, source));
    } catch (err) {
      if (!err.code) throw err;
    }
    if (!row) { report.invalid++; return; }
    have['k' + row[key]] = true;
    fresh.push(row);
  });
  appendMany_(def, fresh);
  report.added[name] = fresh.length;
}

/* Hanya kolom yang dikenal, dengan jenis nilai yang benar. */
function restoreShape_(def, source) {
  if (!source || typeof source !== 'object') fail_('invalid_row');
  const row = {};
  def.cols.forEach(function (c) {
    const key = c[0];
    const value = source[key];
    if (c[2] === 'num') {
      const n = Number(value || 0);
      if (!isFinite(n) || Math.abs(n) > 1e15) fail_('invalid_row');
      row[key] = n;
    } else if (c[2] === 'bool') {
      row[key] = value === true;
    } else {
      const text = str_(value, RESTORE_TEXT[key] || 500);
      if (text && c[2] === 'date' && !isDate_(text)) fail_('invalid_date');
      if (text && c[2] === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) fail_('invalid_time');
      row[key] = text;
    }
  });
  return row;
}

function restoreTx_(row, currencies, report) {
  id_(row.id);
  if (TX_TYPES.indexOf(row.type) < 0 || !row.date) fail_('invalid_tx');
  money_(row.amount, row.type !== 'pemasukan' && row.review ? 0 : 0.01, 'invalid_amount');
  money_(row.fee, 0, 'invalid_fee');
  category_(row.category);
  account_(row.account);
  account_(row.toAccount);
  if (row.reminderId) id_(row.reminderId);
  if (row.currency) currencyCode_(row.currency);
  if (row.toCurrency) currencyCode_(row.toCurrency);
  if (row.fxCurrency) { currencyCode_(row.fxCurrency); money_(row.fxAmount, 0.01, 'invalid_amount'); }
  /* Mata uang sumber dana sudah diganti sejak cadangan dibuat: minta dicek. */
  const own = row.account && row.account !== 'talangan' ? currencies[row.account] || 'IDR' : '';
  if (own && own !== (row.currency || 'IDR')) {
    row.account = '';
    row.review = true;
  }
  row.attachments = restoreFiles_(row.attachments, report);
  return row;
}

function restoreReminder_(row, report) {
  id_(row.id);
  if (!row.title || !row.dueDate) fail_('invalid_reminder');
  category_(row.category);
  money_(row.estCost, 0, 'invalid_amount');
  if (row.repeatEvery && (REM_UNITS.indexOf(row.repeatUnit) < 0 || row.repeatEvery > 999)) fail_('invalid_repeat');
  if (REM_STATUSES.indexOf(row.status) < 0) row.status = 'aktif';
  if (row.currency) currencyCode_(row.currency);
  account_(row.debitAccount);
  row.offsets = parseOffsets_(row.offsets).join(',');
  row.duration = duration_(row.duration);
  row.scope = scope_(row.scope, null, row.autoDebit);
  row.link = safeLink_(row.link);
  row.phone = phone_(row.phone);
  row.calEventId = '';
  row.calHash = '';
  /* Autodebit yang jatuh temponya sudah lewat tidak ditarik diam-diam. */
  if (row.autoDebit && remOpen_(row) && row.dueDate <= deviceToday_()) row.debitHold = holdText_(row.dueDate, 'past', 0);
  row.attachments = restoreFiles_(row.attachments, report);
  return row;
}

function restoreLog_(row) {
  id_(row.id);
  if (!row.reminderId || !row.doneDate) fail_('invalid_reminder');
  money_(row.cost, 0, 'invalid_amount');
  money_(row.fee, 0, 'invalid_fee');
  if (row.currency) currencyCode_(row.currency);
  row.action = row.action === 'batal' ? 'batal' : '';
  row.estCost = money_(row.estCost || 0, 0, 'invalid_amount');
  row.assetId = row.assetId ? id_(row.assetId) : '';
  return row;
}

function restoreRule_(row) {
  if (!/^[A-Z0-9]{1,40}$/.test(row.key) || TX_TYPES.indexOf(row.type) < 0) fail_('invalid_row');
  category_(row.category);
  account_(row.toAccount);
  return row;
}

function restoreHistory_(row) {
  if (!row.date || !parseItems_(row.data).length) fail_('invalid_row');
  return row;
}

function restoreInbox_(row) {
  if (!/^n_[A-Za-z0-9_:-]{1,78}$/.test(row.id) || ['tx', 'rem', 'acc', 'sync', 'budget', 'week'].indexOf(row.kind) < 0) fail_('invalid_row');
  return row;
}

/* Folder bukti yang ikut terhapus dikembalikan dari Sampah Drive (tersedia
   sekitar 30 hari). Hanya folder bernama folder bukti AROES yang disentuh. */
function restoreFolder_(id) {
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(id)) return;
  try {
    const folder = DriveApp.getFolderById(id);
    if (folder.getName() !== ATT_FOLDER_NAME) return;
    if (folder.isTrashed()) folder.setTrashed(false);
    if (!prop_('ATT_FOLDER_ID')) setProp_('ATT_FOLDER_ID', id);
  } catch (err) {
    console.error(err);
    devNote_('impor', String((err && err.message) || err));
  }
}

/* Hanya lampiran yang filenya masih ada di folder bukti yang dicatat lagi. */
function restoreFiles_(value, report) {
  const list = attList_(value).filter(function (a) {
    const ok = a && /^[A-Za-z0-9_-]{10,100}$/.test(a.id || '') && ATT_TYPES.hasOwnProperty(a.mime) && attInFolder_(a.id);
    if (!ok) report.filesLost++;
    return ok;
  }).slice(0, ATT_MAX_FILES).map(function (a) {
    return { id: a.id, ref: str_(a.ref, 64), name: str_(a.name, 70), mime: a.mime, size: Number(a.size) || 0, at: str_(a.at, 40) };
  });
  return list.length ? JSON.stringify(list) : '';
}

function attInFolder_(fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    if (file.isTrashed()) return false;
    const parents = file.getParents();
    while (parents.hasNext()) if (parents.next().getName() === ATT_FOLDER_NAME) return true;
  } catch (err) {
    console.error(err);
  }
  return false;
}

/* Sumber dana bawaan yang masih kosong diisi lagi; sumber buatan sendiri yang
   belum ada ditambahkan. Yang sudah kamu isi sekarang tidak diubah. */
function restoreSettings_(saved, report) {
  const s = getSettings_();
  /* Mata uang catatan yang sekarang sudah ada, per sumber dana. */
  const used = {};
  const note = function (id, code) { if (id) (used[id] = used[id] || {})[code || 'IDR'] = true; };
  readAll_(SHEETS.tx).forEach(function (t) {
    note(t.account, t.currency);
    note(t.toAccount, t.toCurrency || t.currency);
  });
  (Array.isArray(saved.accounts) ? saved.accounts : []).forEach(function (a) {
    let item = null;
    try {
      item = restoreAccount_(a);
    } catch (err) {
      if (!err.code) throw err;
    }
    if (!item) { report.invalid++; return; }
    const now = s.accounts.filter(function (x) { return x.id === item.id; })[0];
    if (now && accountBlank_(item)) return;
    const clash = Object.keys(used[item.id] || {}).some(function (code) { return code !== (item.currency || 'IDR'); });
    if (now) {
      if (ACCOUNT_BUILTIN.indexOf(item.id) < 0 || !accountBlank_(now) || clash) return;
      Object.assign(now, item);
    } else {
      if (s.accounts.length >= ACCOUNT_BUILTIN.length + 15) return;
      s.accounts.push(item);
    }
    report.accounts++;
  });

  Object.keys(saved.budgets || {}).forEach(function (id) {
    if (s.budgets[id]) return;
    const b = saved.budgets[id] || {};
    try {
      updateBudget_(s, { id: id, amount: b.amount, currency: b.currency });
    } catch (err) {
      if (!err.code) throw err;
      report.invalid++;
    }
  });
  if (saved.income && saved.income.amount && !(s.income && s.income.amount)) {
    try {
      updateIncome_(s, saved.income);
    } catch (err) {
      if (!err.code) throw err;
      report.invalid++;
    }
  }
  if (saved.safe && s.safe.payday === 25 && !Object.keys(s.safe.picks || {}).length) {
    try {
      updateSafe_(s, { payday: saved.safe.payday });
      Object.keys(saved.safe.picks || {}).forEach(function (id) { updateSafe_(s, { pick: { id: id, on: saved.safe.picks[id] } }); });
    } catch (err) {
      if (!err.code) throw err;
      report.invalid++;
    }
  }
  const list = function (value) { return Array.isArray(value) ? value : []; };
  const kinds = list(s.assetKinds).slice();
  list(saved.assetKinds).forEach(function (k) {
    if (k && kinds.length < CUSTOM_LIMIT.aset && !kinds.some(function (x) { return x.id === k.id; })) kinds.push(k);
  });
  if (kinds.length > list(s.assetKinds).length) updateKinds_(s, kinds);
  const categories = list(s.customCategories).slice();
  list(saved.customCategories).forEach(function (c) {
    if (c && !categories.some(function (x) { return x.id === c.id; })) categories.push(c);
  });
  const words = list(s.ownKeywords).slice();
  list(saved.ownKeywords).forEach(function (w) { if (words.indexOf(w) < 0) words.push(w); });
  if (!list(s.goals).length && list(saved.goals).length) {
    try {
      updateGoals_(s, saved.goals);
    } catch (err) {
      if (!err.code) throw err;
      report.invalid++;
    }
  }
  if (!Object.keys(readOrder_()).length && saved.order) {
    try {
      updateOrder_(saved.order);
    } catch (err) {
      if (!err.code) throw err;
      report.invalid++;
    }
  }
  delete s.wallets;
  delete s.order;
  setProp_('SETTINGS', JSON.stringify(s));
  const patch = { customCategories: categories, ownKeywords: words };
  if (!list(s.watchlist).length && list(saved.watchlist).length) patch.watchlist = saved.watchlist;
  updateSettings_(patch);
}

function restoreAdjust_(row) {
  if (!/^j_[a-z0-9]{8,30}$/.test(row.id || '') || !isDate_(row.date) || !str_(row.account, 30)) return null;
  return {
    id: row.id, at: str_(row.at, 40), date: row.date, account: str_(row.account, 30), currency: currencyCode_(row.currency || 'IDR'),
    before: Number(row.before) || 0, after: Number(row.after) || 0, note: str_(row.note, 200)
  };
}

/* Diperiksa dengan aturan yang sama seperti saat diisi di aplikasi. */
function restoreAccount_(a) {
  if (!a || typeof a !== 'object') fail_('invalid_account');
  const builtIn = ACCOUNT_BUILTIN.indexOf(a.id) >= 0;
  const temp = { accounts: builtIn ? [blankAccount_(a.id)] : [] };
  const patch = { id: a.id, active: a.active === true, number: a.number || '', limit: a.limit === undefined ? null : a.limit, checkedAt: a.checkedAt || '' };
  if (!builtIn) {
    patch.name = a.name;
    if (a.kind) patch.kind = a.kind;
  }
  if (a.opening !== null && a.opening !== undefined && a.opening !== '') {
    patch.opening = a.opening;
    patch.openingDate = a.openingDate;
  }
  if (a.noSync) patch.noSync = true;
  if (a.pinned) patch.pinned = true;
  if (a.remind) Object.assign(patch, { remind: true, remindDays: a.remindDays || 7 });
  upsertAccount_(temp, patch);
  const item = temp.accounts[0];
  /* Waktu isi saldo harus sama persis: transaksi sesudahnya ikut dihitung. */
  if (patch.opening !== undefined) item.openingAt = str_(a.openingAt, 40);
  item.currency = a.currency && a.id !== 'talangan' ? currencyCode_(a.currency) : '';
  return item;
}

/* Sama seperti saat baru dipasang: belum diisi apa pun. */
function accountBlank_(item) {
  const blank = blankAccount_(item.id);
  return item.active === blank.active && !item.remind && !item.noSync && !item.pinned && (item.opening === null || item.opening === undefined) &&
    ['number', 'currency', 'limit', 'checkedAt'].every(function (k) { return (item[k] || blank[k]) === blank[k]; });
}

/* ---------------------------------------------------------------
 * Transaksi
 * --------------------------------------------------------------- */

function publicTx_(row) {
  const tx = stripRow_(row);
  if (!tx.fxCurrency) { delete tx.fxCurrency; delete tx.fxAmount; delete tx.fxAuto; }
  const list = attList_(tx.attachments);
  if (list.length) tx.attachments = list;
  else delete tx.attachments;
  return tx;
}

function validateTx_(t, old) {
  if (!t || typeof t !== 'object') fail_('invalid_tx');
  const type = String(t.type);
  if (TX_TYPES.indexOf(type) < 0) fail_('invalid_type');
  if (!isDate_(t.date)) fail_('invalid_date');
  /* Selain pemasukan, catatan yang masih perlu dicek boleh belum bernominal (kartu, paylater). */
  const blank = type !== 'pemasukan' && !!t.review && t.amount === 0;
  const amount = blank ? 0 : money_(t.amount, 0.01, 'invalid_amount');
  const account = account_(t.account);
  const toAccount = type === 'pindah' ? account_(t.toAccount) : '';
  if (account && account === toAccount) fail_('same_account');
  const fee = money_(t.fee === undefined || t.fee === '' || t.fee === null ? 0 : t.fee, 0, 'invalid_fee');
  if (type === 'pemasukan' && fee > amount) fail_('fee_gt_amount');
  const tx = {
    id: id_(t.id),
    date: t.date,
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time || '') ? t.time : '',
    type: type,
    amount: amount,
    fee: fee,
    category: category_(t.category),
    note: str_(t.note, 500),
    source: str_(t.source || 'manual', 30),
    merchant: str_(t.merchant, 60),
    review: !!t.review,
    createdAt: str_(t.createdAt, 40) || nowIso_(),
    updatedAt: nowIso_(),
    raw: str_(t.raw, 1000),
    account: account,
    toAccount: toAccount,
    reminderId: ''
  };
  /* Transaksi apa pun (pengeluaran, pemasukan, pindah dana) boleh mengacu pada satu pengingat.
     Aplikasi versi lama tidak mengirim isiannya, jadi kaitan yang sudah ada dipertahankan. */
  if (t.reminderId === undefined) tx.reminderId = old ? String(old.reminderId || '') : '';
  else if (t.reminderId) tx.reminderId = id_(t.reminderId);
  fitCurrency_(t, old, tx);
  fitFx_(t, old, tx);
  return tx;
}

/* Dibayar dalam mata uang lain: "amount" tetap mata uang sumber dana (yang
 * terdebit); nominal asingnya keterangan. fxAuto: "amount" masih hasil kurs. */
function fitFx_(input, old, tx) {
  const from = input.fxCurrency === undefined && old ? old : input;
  tx.fxAmount = 0;
  tx.fxCurrency = '';
  tx.fxAuto = false;
  if (tx.type === 'pindah' || !from.fxCurrency || !(Number(from.fxAmount) > 0)) return;
  const code = currencyCode_(from.fxCurrency);
  if (code === tx.currency) return;
  tx.fxCurrency = code;
  tx.fxAmount = money_(from.fxAmount, 0.01, 'invalid_amount');
  tx.fxAuto = !!from.fxAuto;
}

/* Perkiraan dengan kurs isian sendiri atau kurs otomatis. null bila belum ada. */
function convert_(amount, from, to, settings) {
  if (from === to) return amount;
  const idr = readRates_().idr || {};
  const rate = function (code) { return code === 'IDR' ? 1 : Number((settings.rates || {})[code] || idr[code] || 0); };
  const a = rate(from);
  const b = rate(to);
  if (!a || !b) return null;
  const value = amount * a / b;
  return to === 'IDR' || to === 'JPY' || to === 'KRW' || to === 'VND' ? Math.round(value) : cents_(value);
}

/* Catatan manual dan catatan notifikasi yang berdekatan, sumber dan nominalnya sama:
   mungkin transaksi yang sama, jadi yang masuk belakangan minta ditinjau. */
const DOUBLE_MINUTES = 30;
const MANUAL_SOURCES = ['manual', 'foto', 'pengingat'];
function entryKind_(source) {
  if (MANUAL_SOURCES.indexOf(source) >= 0) return 'manual';
  return source === 'mutasi' || source === 'autodebit' ? '' : 'auto';
}
function findDouble_(tx) {
  const kind = entryKind_(tx.source);
  const at = Date.parse(tx.createdAt);
  if (!kind || !tx.amount || !at) return null;
  const same = function (a, b) { return !!a && a === b; };
  return readAll_(SHEETS.tx).slice(-80).filter(function (t) {
    const other = entryKind_(t.source);
    return !!other && other !== kind && Math.abs(t.amount - tx.amount) < 0.001 && (t.currency || 'IDR') === (tx.currency || 'IDR') &&
      (t.type === 'pemasukan') === (tx.type === 'pemasukan') && Math.abs(Date.parse(t.createdAt) - at) <= DOUBLE_MINUTES * 60000 &&
      (same(t.account, tx.account) || (t.type === 'pindah' || tx.type === 'pindah') && same(t.toAccount, tx.toAccount));
  })[0] || null;
}

/**
 * Pengeluaran yang hari, nominal (selisih paling banyak 5%), mata uang, dan sumber dananya sama dengan
 * autodebit. Salah satunya autodebit, satunya bukan: itu kemungkinan transaksi yang sama dicatat dua kali.
 */
const HOLD_TOLERANCE = 0.05;
function findHoldTwin_(tx, rows) {
  if (tx.type !== 'pengeluaran' || tx.source === 'mutasi' || !(tx.amount > 0)) return null;
  const mine = tx.source === 'autodebit';
  return (rows || readAll_(SHEETS.tx).slice(-150)).filter(function (t) {
    if (t.id === tx.id || t.type !== 'pengeluaran' || t.date !== tx.date || t.source === 'mutasi') return false;
    if ((t.source === 'autodebit') === mine) return false;
    /* Yang sudah ditautkan ke pengingatnya sendiri adalah pasangan sah dari autodebit itu. */
    if (mine && t.reminderId) return false;
    if ((t.currency || 'IDR') !== (tx.currency || 'IDR')) return false;
    if (t.account && tx.account && t.account !== tx.account) return false;
    return Math.abs(t.amount - tx.amount) <= Math.max(0.01, HOLD_TOLERANCE * Math.max(t.amount, tx.amount));
  })[0] || null;
}

/** Menahan transaksi di sheet tersendiri; tidak ikut hitungan apa pun sampai dikonfirmasi. */
function holdTx_(tx, twin) {
  tx.review = true;
  tx.dupOf = twin.id;
  tx.heldAt = nowIso_();
  appendObj_(SHEETS.held, tx);
  tx.held = true;
  return tx;
}

function txAdd_(t) {
  const tx = validateTx_(t);
  if (findRowById_(SHEETS.tx, tx.id) || findRowById_(SHEETS.held, tx.id)) return null;
  const twin = findHoldTwin_(tx);
  if (twin) return holdTx_(tx, twin);
  if (findDouble_(tx)) tx.review = true;
  appendObj_(SHEETS.tx, tx);
  return tx;
}

/** Ternyata bukan duplikat: transaksi dihitung seperti biasa. */
function holdKeep_(id) {
  const old = findRowById_(SHEETS.held, id_(id));
  if (!old) return;
  const tx = stripRow_(old);
  delete tx.dupOf;
  delete tx.heldAt;
  tx.review = false;
  tx.updatedAt = nowIso_();
  sheet_(SHEETS.held).deleteRow(old._row);
  if (!findRowById_(SHEETS.tx, tx.id)) appendObj_(SHEETS.tx, tx);
}

/** Duplikat: dibuang (masuk sampah sheet, bukti ikut ke sampah Drive). */
function holdDrop_(id) {
  const old = findRowById_(SHEETS.held, id_(id));
  if (!old) return;
  trash_('transaksi', old);
  sheet_(SHEETS.held).deleteRow(old._row);
  inboxDrop_('tx', old.id);
  attList_(old.attachments).forEach(function (a) { attTrash_(a.id); });
}

function txUpdate_(t, remember) {
  const old = t && findRowById_(SHEETS.tx, String(t.id));
  const tx = validateTx_(t, old);
  if (!old) fail_('not_found');
  tx.createdAt = old.createdAt || tx.createdAt;
  tx.source = old.source || tx.source;
  tx.raw = old.raw;
  /* Daftar lampiran hanya diubah lewat Lampiran.gs. */
  tx.attachments = old.attachments;
  writeRow_(SHEETS.tx, old._row, tx);
  followTx_(old, tx);
  if (remember && tx.merchant) learnRule_(tx);
}

/** Nominal yang diubah di transaksi ikut diperbarui di riwayat pengingatnya. */
function followTx_(old, tx) {
  if (old.amount === tx.amount && (old.fee || 0) === tx.fee && (old.currency || 'IDR') === (tx.currency || 'IDR')) return;
  readAll_(SHEETS.reminderLog).forEach(function (x) {
    if (x.txId !== tx.id) return;
    if ((x.currency || 'IDR') !== (tx.currency || 'IDR')) x.estCost = 0;
    x.cost = tx.amount;
    x.fee = tx.fee || 0;
    x.currency = tx.currency || 'IDR';
    writeRow_(SHEETS.reminderLog, x._row, x);
  });
}

function txDelete_(id) {
  const old = findRowById_(SHEETS.tx, id_(id));
  if (!old) return;
  trash_('transaksi', old);
  sheet_(SHEETS.tx).deleteRow(old._row);
  inboxDrop_('tx', old.id);
  debtsAfterTxDelete_(old.id);
  /* File bukti ikut ke sampah Drive (masih bisa dipulihkan 30 hari). */
  attList_(old.attachments).forEach(function (a) { attTrash_(a.id); });
}

/* ---------------------------------------------------------------
 * Aturan merchant (aplikasi belajar dari koreksimu)
 * --------------------------------------------------------------- */

function merchantKey_(name) {
  return String(name || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40);
}

function learnRule_(tx) {
  const key = merchantKey_(tx.merchant);
  if (!key) return;
  const rule = { key: key, type: tx.type, category: tx.category, updatedAt: nowIso_(), toAccount: tx.toAccount || '' };
  const old = readAll_(SHEETS.rules).filter(function (r) { return r.key === key; })[0];
  if (old) writeRow_(SHEETS.rules, old._row, rule);
  else appendObj_(SHEETS.rules, rule);
}

function findRule_(merchant, type) {
  const key = merchantKey_(merchant);
  if (!key) return null;
  const rule = readAll_(SHEETS.rules).filter(function (r) { return r.key === key; })[0];
  return rule && (rule.type === type || rule.type === 'pindah') ? rule : null;
}

/* ---------------------------------------------------------------
 * Pencatatan otomatis dari notifikasi (dikirim oleh Pintasan iOS)
 * --------------------------------------------------------------- */

function handleNotif_(body, created) {
  const input = {
    app: str_(body.app, 40),
    title: str_(body.title, 300),
    subtitle: str_(body.subtitle, 300),
    body: str_(body.body || body.text, 1000)
  };
  const settings = getSettings_();
  const text = [input.title, input.subtitle, input.body].filter(function (v) { return v; }).join(' | ');
  if (!text) return { ok: true, status: 'ignored', reason: 'kosong' };

  input.settings = settings;
  const parsed = parseNotification(input);
  if (parsed.reason === 'otp') {
    logNotif_(parsed.source, 'diabaikan', 'otp', 0, '(pesan OTP tidak disimpan)', '');
    return { ok: true, status: 'ignored', reason: 'otp' };
  }

  const masked = maskText_(text).slice(0, 1000);
  const cache = CacheService.getScriptCache();
  const hash = 'n_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, parsed.source + '|' + text.toLowerCase().replace(/\s+/g, ' ')));
  if (cache.get(hash)) {
    logNotif_(parsed.source, 'diabaikan', 'duplikat', parsed.amount || 0, masked, '');
    return { ok: true, status: 'ignored', reason: 'duplikat' };
  }
  cache.put(hash, '1', 60);

  if (parsed.status !== 'ok') {
    logNotif_(parsed.source, 'diabaikan', parsed.reason, 0, masked, '');
    return { ok: true, status: 'ignored', reason: parsed.reason };
  }

  applyRule_(parsed, settings);
  const mismatch = onlyRupiah_(parsed, settings);

  /* Tagihan yang sudah dicatat autodebit tidak dicatat lagi. */
  const debit = parsed.type === 'pengeluaran' ? findDebitTx_(parsed, masked) : null;
  if (debit && debit.sure) {
    claimDebitTx_(debit.tx, masked);
    logNotif_(parsed.source, 'diabaikan', 'duplikat', parsed.amount, masked, debit.tx.id);
    return { ok: true, status: 'ignored', reason: 'duplikat' };
  }
  /* Nominal dan sumbernya sama tetapi namanya tidak terbaca: catat, minta dicek. */
  if (debit) parsed.review = true;

  if (parsed.type === 'pindah') {
    const pair = findPairedTransfer_(parsed);
    if (pair) {
      completePair_(pair, parsed);
      logNotif_(parsed.source, 'diabaikan', 'duplikat', parsed.amount, masked, pair.id);
      return { ok: true, status: 'ignored', reason: 'duplikat' };
    }
  }

  /* Debit bank dan top up dompet digital dari uang yang sama: satu Pindah Dana. */
  const merged = mergeTopUp_(parsed, settings, masked);
  if (merged) {
    logNotif_(parsed.source, 'diabaikan', 'digabung', parsed.amount, masked, merged.id);
    return { ok: true, status: 'ignored', reason: 'digabung' };
  }

  const now = new Date();
  const tx = {
    id: Utilities.getUuid(),
    date: Utilities.formatDate(now, TZ, 'yyyy-MM-dd'),
    time: Utilities.formatDate(now, TZ, 'HH:mm'),
    type: parsed.type,
    amount: parsed.amount,
    fee: parsed.fee,
    category: parsed.category,
    note: parsed.note || '',
    source: parsed.source,
    merchant: parsed.merchant,
    review: parsed.review,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    raw: masked,
    account: parsed.account,
    toAccount: parsed.toAccount,
    currency: 'IDR'
  };
  const added = txAdd_(tx);
  if (added) { created.push(added); parsed.review = added.review; }

  /* Notifikasi dari sumber yang tidak dipakai: aktifkan lagi supaya terhitung. */
  const own = accountOfSource(parsed.source, settings);
  if (own && settings.accounts.some(function (a) { return a.id === own && !a.active; })) {
    updateSettings_({ account: { id: own, active: true } });
  }

  logNotif_(parsed.source, 'tercatat', mismatch ? 'mata_uang' : parsed.review ? 'perlu_dicek' : '', parsed.amount, masked, tx.id);
  return { ok: true, status: 'ok', id: tx.id, type: tx.type, category: tx.category, review: added ? added.review : tx.review };
}

function applyRule_(parsed, settings) {
  /* "Account Transfer" dari myBCA bukan nama penerima: satu koreksi tidak berlaku untuk semua transfer. */
  if (/^account transfer$/i.test(parsed.merchant || '')) return;
  const rule = findRule_(parsed.merchant, parsed.type);
  if (!rule) return;
  if (rule.type === 'pindah') {
    /* Uang masuk: aplikasi pengirim notifikasi adalah tujuannya, bukan asalnya. */
    if (parsed.type === 'pemasukan') {
      parsed.toAccount = parsed.account;
      parsed.account = '';
    } else if (!parsed.toAccount && rule.toAccount && rule.toAccount !== parsed.account) {
      parsed.toAccount = rule.toAccount;
    }
  } else {
    parsed.toAccount = '';
  }
  parsed.type = rule.type;
  parsed.category = rule.category;
  parsed.review = !parsed.account || (rule.type === 'pindah' ? !parsed.toAccount : !!(settings.askFee && !parsed.fee));
}

/**
 * Notifikasi selalu bernominal rupiah. Sumber dana yang mata uangnya sudah
 * diganti tidak dipakai; catatannya menunggu dicek.
 */
function onlyRupiah_(parsed, settings) {
  const map = accountCurrencies_(settings);
  let changed = false;
  ['account', 'toAccount'].forEach(function (side) {
    const id = parsed[side];
    if (!id || id === 'talangan' || (map[id] || 'IDR') === 'IDR') return;
    parsed[side] = '';
    parsed.review = true;
    changed = true;
  });
  return changed;
}

/** Satu pindah dana sering dilaporkan dua aplikasi: cukup dicatat sekali. */
function findPairedTransfer_(parsed) {
  const limit = Date.now() - 15 * 60 * 1000;
  const fits = function (a, b) { return !a || !b || a === b; };
  return readAll_(SHEETS.tx).slice(-40).filter(function (t) {
    return t.type === 'pindah' && t.category === parsed.category && t.amount === parsed.amount && (t.currency || 'IDR') === 'IDR' && !t.toAmount &&
      t.source !== parsed.source && Date.parse(t.createdAt) >= limit &&
      fits(t.account, parsed.account) && fits(t.toAccount, parsed.toAccount);
  })[0] || null;
}

/** Notifikasi kedua melengkapi sisi sumber atau tujuan yang belum diketahui. */
function completePair_(pair, parsed) {
  const account = pair.account || parsed.account;
  const toAccount = pair.toAccount || parsed.toAccount;
  if (account === pair.account && toAccount === pair.toAccount) return;
  if (account === toAccount) return;
  pair.account = account;
  pair.toAccount = toAccount;
  if (account && toAccount) pair.review = false;
  pair.updatedAt = nowIso_();
  writeRow_(SHEETS.tx, pair._row, pair);
}

/*
 * Top up dari rekening bank sering memunculkan dua notifikasi: bank melaporkan
 * debit (top up + biaya admin) dan dompetnya melaporkan nominal top up. Dalam
 * beberapa menit, selisih 1.000 dianggap biaya admin. Selisih nol juga
 * digabung, tetapi diminta dicek.
 */
const TOPUP_MERGE_MINUTES = 3;
const TOPUP_FEES = [1000, 0];
const BANK_ACCOUNTS = ['mybca', 'livin', 'brimo', 'jenius'];

function mergeTopUp_(parsed, settings, text) {
  const isTopUp = function (t) { return t.type === 'pindah' && t.category === 'topup' && !!t.toAccount && BANK_ACCOUNTS.indexOf(t.toAccount) < 0 && !t.fee; };
  const isDebit = function (t) { return t.type === 'pengeluaran' && BANK_ACCOUNTS.indexOf(t.account) >= 0 && !t.fee; };
  const topUpNow = isTopUp(parsed);
  if (!parsed.amount || (!topUpNow && !isDebit(parsed))) return null;
  const limit = Date.now() - TOPUP_MERGE_MINUTES * 60000;
  const recent = readAll_(SHEETS.tx).slice(-40).filter(function (t) {
    return entryKind_(t.source) === 'auto' && t.source !== parsed.source && (t.currency || 'IDR') === 'IDR' && !t.toAmount && !t.reminderId &&
      Date.parse(t.createdAt) >= limit && (topUpNow ? isDebit(t) : isTopUp(t));
  });
  let found = null;
  let fee = 0;
  TOPUP_FEES.some(function (value) {
    const fits = recent.filter(function (t) {
      const debit = topUpNow ? t : parsed;
      const topUp = topUpNow ? parsed : t;
      return Math.abs(debit.amount - topUp.amount - value) < 0.001 && (!topUp.account || topUp.account === debit.account);
    });
    if (!fits.length) return false;
    found = fits[fits.length - 1];
    fee = value;
    return true;
  });
  if (!found) return null;
  const debit = topUpNow ? found : parsed;
  const topUp = topUpNow ? parsed : found;
  const amount = topUp.amount;
  const account = debit.account;
  const toAccount = topUp.toAccount;
  found.type = 'pindah';
  found.category = 'topup';
  found.amount = amount;
  found.fee = fee;
  found.account = account;
  found.toAccount = toAccount;
  found.review = !fee;
  found.reminderId = '';
  found.raw = str_([found.raw, text].filter(function (v) { return v; }).join(' || '), 1000);
  found.updatedAt = nowIso_();
  writeRow_(SHEETS.tx, found._row, found);
  return found;
}

/**
 * Catatan autodebit yang mungkin sama dengan notifikasi ini. "sure" bila
 * nama pengingatnya muncul di notifikasi. Satu catatan hanya menyerap satu
 * notifikasi: setelah itu teksnya tersimpan di baris tersebut.
 */
function findDebitTx_(parsed, text) {
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const from = addInterval_(today, -AUTO_MATCH_DAYS, 'hari');
  const to = addInterval_(today, AUTO_MATCH_DAYS, 'hari');
  const near = readAll_(SHEETS.tx).filter(function (t) {
    return t.source === 'autodebit' && !t.raw && t.date >= from && t.date <= to &&
      Math.abs(t.amount - parsed.amount) < 0.001 && (t.currency || 'IDR') === 'IDR';
  }).reverse();
  const named = near.filter(function (t) { return sameBill_(t.note, parsed.merchant + ' ' + text); })[0];
  if (named) return { tx: named, sure: true };
  const same = near.filter(function (t) { return parsed.account && t.account === parsed.account; })[0];
  return same ? { tx: same, sure: false } : null;
}

function claimDebitTx_(tx, text) {
  tx.raw = text;
  tx.updatedAt = nowIso_();
  writeRow_(SHEETS.tx, tx._row, tx);
}

/** Menyamarkan nomor rekening atau kartu sebelum disimpan. */
function maskText_(text) {
  return String(text || '')
    .replace(/\b\d{4}[ -]?\d{2}[*•xX]{2}[ -]?[*•xX]{4}[ -]?(\d{4})\b/g, '••••$1')
    .replace(/\b\d{4}(?:[ -]\d{4}){2,}\b/g, function (m) { return '••••' + m.replace(/\D/g, '').slice(-4); })
    .replace(/\d{8,}/g, function (m) { return '••••' + m.slice(-4); });
}

function logNotif_(app, status, reason, amount, text, txId) {
  appendObj_(SHEETS.notifLog, {
    at: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'),
    app: app, status: status, reason: reason, amount: amount || 0, text: text, txId: txId
  });
  const sh = sheet_(SHEETS.notifLog);
  if (sh.getLastRow() > 601) sh.deleteRows(2, 100);
}

function readNotifLog_() {
  return readAll_(SHEETS.notifLog).slice(-50).reverse().map(stripRow_);
}

function parseTest_(body) {
  const settings = getSettings_();
  const parsed = parseNotification({ app: str_(body.app, 40), title: str_(body.title, 300), subtitle: str_(body.subtitle, 300), body: str_(body.body, 1000), settings: settings });
  if (parsed.status === 'ok') applyRule_(parsed, settings);
  return { ok: true, result: parsed };
}

/* ---------------------------------------------------------------
 * Pengaturan
 * --------------------------------------------------------------- */

function getSettings_() {
  let saved = {};
  try { saved = JSON.parse(prop_('SETTINGS') || '{}'); } catch (e) { saved = {}; }
  const base = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  const merged = Object.assign(base, saved);
  merged.accounts = mergeAccounts_(saved.accounts);
  /* Dompet digital yang dipakai: top up dari bank dicatat sebagai pindah dana. */
  merged.wallets = {};
  PARSER_WALLETS.forEach(function (w) {
    merged.wallets[w] = merged.accounts.some(function (a) { return a.id === w && a.active; });
  });
  merged.rates = Object.assign({}, saved.rates || {});
  merged.budgets = Object.assign({}, saved.budgets || {});
  merged.safe = Object.assign({ payday: 25, picks: {} }, saved.safe || {});
  merged.profile = Object.assign({}, DEFAULT_SETTINGS.profile, saved.profile || {});
  merged.income = Object.assign({}, DEFAULT_SETTINGS.income, saved.income || {});
  merged.order = readOrder_();
  merged.notify = Object.assign({}, DEFAULT_SETTINGS.notify, saved.notify || {});
  if (!merged.notify.email) merged.notify.email = ownerEmail_();
  return merged;
}

function updateSettings_(patch) {
  if (!patch || typeof patch !== 'object') fail_('invalid_settings');
  const s = getSettings_();
  if (patch.lang !== undefined) s.lang = patch.lang === 'en' ? 'en' : 'id';
  if (patch.currency !== undefined) s.currency = currencyCode_(patch.currency);
  if (patch.rate) {
    const code = currencyCode_(patch.rate.code);
    const value = Number(patch.rate.value);
    if (!value) delete s.rates[code];
    else if (code !== 'IDR' && value > 0 && value <= 1e9) s.rates[code] = value;
    else fail_('invalid_rate');
  }
  if (patch.account) {
    const track = adjustBefore_(s, patch.account);
    upsertAccount_(s, patch.account);
    if (track) recordAdjust_(patch.account, track);
  }
  if (patch.removeAccount) {
    s.accounts = s.accounts.filter(function (a) { return a.id !== patch.removeAccount || ACCOUNT_BUILTIN.indexOf(a.id) >= 0; });
    if (ACCOUNT_BUILTIN.indexOf(patch.removeAccount) < 0) iconSet_({ id: 'acc:' + id_(patch.removeAccount) });
  }
  if (patch.cashAsExpense !== undefined) s.cashAsExpense = !!patch.cashAsExpense;
  if (patch.askFee !== undefined) s.askFee = !!patch.askFee;
  if (patch.trustAuto !== undefined) s.trustAuto = !!patch.trustAuto;
  if (patch.hideEquiv !== undefined) s.hideEquiv = !!patch.hideEquiv;
  if (patch.ownKeywords !== undefined) {
    s.ownKeywords = (Array.isArray(patch.ownKeywords) ? patch.ownKeywords : [])
      .map(function (k) { return str_(k, 40); })
      .filter(function (k) { return k.length >= 3; }).slice(0, 20);
  }
  if (patch.customCategories !== undefined) {
    s.customCategories = limitCustom_(s.customCategories, (Array.isArray(patch.customCategories) ? patch.customCategories : [])
      .filter(function (c) { return c && /^c_[a-z0-9]{4,20}$/.test(c.id) && TX_TYPES.indexOf(c.type) >= 0 && str_(c.name, 24); })
      .map(function (c) { return { id: c.id, name: str_(c.name, 24), type: c.type, icon: /^[a-z0-9-]{1,32}$/.test(String(c.icon || '')) ? String(c.icon) : '' }; }), function (c) { return CUSTOM_LIMIT[c.type]; });
  }
  if (patch.assetKinds !== undefined) {
    s.assetKinds = limitCustom_(s.assetKinds, (Array.isArray(patch.assetKinds) ? patch.assetKinds : [])
      .filter(function (k) { return k && /^k_[a-z0-9]{4,20}$/.test(k.id) && str_(k.name, 18); })
      .map(function (k) { return { id: k.id, name: str_(k.name, 18), type: 'aset' }; }), function () { return CUSTOM_LIMIT.aset; });
  }
  if (patch.budget) updateBudget_(s, patch.budget);
  if (patch.safe) updateSafe_(s, patch.safe);
  if (patch.income) updateIncome_(s, patch.income);
  if (patch.country !== undefined) s.country = country_(patch.country);
  if (patch.goals !== undefined) updateGoals_(s, patch.goals);
  if (patch.order !== undefined) s.order = updateOrder_(patch.order);
  if (patch.onboarded !== undefined) s.onboarded = !!patch.onboarded;
  if (patch.profile) updateProfile_(s, patch.profile);
  if (patch.watchlist !== undefined) s.watchlist = cleanWatchlist_(patch.watchlist);
  if (patch.calendarSync !== undefined) s.calendarSync = !!patch.calendarSync;
  if (patch.notify) {
    const n = patch.notify;
    if (n.hour !== undefined) {
      const hour = Number(n.hour);
      if (!(hour >= 5 && hour <= 21 && Math.floor(hour) === hour)) fail_('invalid_hour');
      s.notify.hour = hour;
    }
    if (n.emailOn !== undefined) s.notify.emailOn = !!n.emailOn;
    if (n.email !== undefined) {
      const email = str_(n.email, 100);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail_('invalid_email');
      s.notify.email = email;
    }
    if (n.defaultOffsets !== undefined) s.notify.defaultOffsets = parseOffsets_(n.defaultOffsets);
    if (n.txPush !== undefined) s.notify.txPush = ['all', 'auto', 'off'].indexOf(n.txPush) >= 0 ? n.txPush : 'all';
    if (n.txAmount !== undefined) s.notify.txAmount = !!n.txAmount;
    if (n.monthly !== undefined) s.notify.monthly = !!n.monthly;
    if (n.budget !== undefined) s.notify.budget = !!n.budget;
    if (n.weekly !== undefined) s.notify.weekly = !!n.weekly;
  }
  delete s.wallets;
  delete s.order;
  setProp_('SETTINGS', JSON.stringify(s));
}

const ORDER_MAX = { funds: 40, assets: 120, kinds: 12 };

function readOrder_() {
  try { return JSON.parse(prop_('URUTAN') || '{}') || {}; } catch (e) { return {}; }
}

/* Hanya daftar yang dikirim yang diganti. Daftar kosong = urutan awal. */
function updateOrder_(patch) {
  if (!patch || typeof patch !== 'object') fail_('invalid_order');
  const order = readOrder_();
  Object.keys(ORDER_MAX).forEach(function (key) {
    if (patch[key] === undefined) return;
    if (!Array.isArray(patch[key])) fail_('invalid_order');
    const seen = {};
    const ids = patch[key].filter(function (id) {
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id) || seen[id]) return false;
      seen[id] = true;
      return true;
    }).slice(0, ORDER_MAX[key]);
    if (ids.length) order[key] = ids;
    else delete order[key];
  });
  const text = JSON.stringify(order);
  if (text.length > 8500) fail_('invalid_order');
  setProp_('URUTAN', text);
  return order;
}

/* Saldo yang diisi ulang: selisihnya dengan catatan disimpan sebagai riwayat
 * penyesuaian. Isian pertama (belum ada yang dibandingkan) tidak dicatat. */
function adjustBefore_(s, patch) {
  if (patch.opening === undefined || patch.opening === null || patch.id === 'talangan') return null;
  const old = s.accounts.filter(function (a) { return a.id === patch.id; })[0];
  if (!old) return null;
  /* Yang dibandingkan saldo per tanggal isian (penting saat mengimpor mutasi lama). */
  const rows = readAll_(SHEETS.tx).filter(function (t) { return !patch.openingDate || t.date <= patch.openingDate; });
  const filled = old.opening !== null && old.opening !== undefined && old.opening !== '';
  if (!filled && !rows.some(function (t) { return t.account === patch.id || t.toAccount === patch.id; })) return null;
  return { before: accountBalance_(rows, old), currency: old.currency || 'IDR' };
}

function recordAdjust_(patch, track) {
  appendObj_(SHEETS.adjust, {
    id: 'j_' + Utilities.getUuid().replace(/-/g, '').slice(0, 16), at: nowIso_(), date: patch.openingDate,
    account: patch.id, currency: track.currency, before: track.before, after: Number(patch.opening), note: str_(patch.adjustNote, 200)
  });
}

/* Pilihan buatan sendiri dibatasi supaya tampilannya tetap rapi. Yang sudah
   ada sebelum batas ini tidak dibuang. */
const CUSTOM_LIMIT = { pengeluaran: 4, pemasukan: 3, pindah: 2, aset: 3 };

function limitCustom_(before, list, limitOf) {
  const old = {};
  (before || []).forEach(function (c) { old[c.id] = true; });
  const count = {};
  list.forEach(function (c) { if (old[c.id]) count[c.type] = (count[c.type] || 0) + 1; });
  return list.filter(function (c) {
    if (old[c.id]) return true;
    if ((count[c.type] || 0) >= limitOf(c)) return false;
    count[c.type] = (count[c.type] || 0) + 1;
    return true;
  }).slice(0, 30);
}

/* Nilai 0 menghapus anggaran kategori itu. */
function updateBudget_(s, patch) {
  const id = String(patch.id || '');
  if (!/^(c_[a-z0-9]{4,20}|[a-z_]{2,30})$/.test(id)) fail_('invalid_budget');
  const amount = Number(patch.amount) || 0;
  if (amount < 0 || amount > 1e12) fail_('invalid_budget');
  if (!amount) delete s.budgets[id];
  else {
    if (!s.budgets[id] && Object.keys(s.budgets).length >= 60) fail_('invalid_budget');
    s.budgets[id] = { amount: Math.round(amount * 100) / 100, currency: currencyCode_(patch.currency || s.currency) };
  }
  /* Anggaran yang baru diubah dinilai diam-diam: batas yang sudah terlewat
     saat disimpan tidak perlu diberitahukan lagi. */
  settleBudget_(s, id);
}

function updateKinds_(s, list) {
  s.assetKinds = list.filter(function (k) { return /^k_[a-z0-9]{4,20}$/.test(k.id || '') && str_(k.name, 18); })
    .map(function (k) { return { id: k.id, name: str_(k.name, 18), type: 'aset' }; }).slice(0, CUSTOM_LIMIT.aset);
}

function updateIncome_(s, patch) {
  const amount = Number(patch.amount) || 0;
  if (amount < 0 || amount > 1e12) fail_('invalid_budget');
  const variable = patch.variable !== undefined ? !!patch.variable : !!(s.income && s.income.variable);
  s.income = { amount: Math.round(amount * 100) / 100, currency: currencyCode_(patch.currency || s.currency), variable: variable };
}

function country_(value) {
  const code = str_(value, 2).toUpperCase();
  if (code && !/^[A-Z]{2}$/.test(code)) fail_('invalid_settings');
  return code;
}

/* Satu target per jenis, paling banyak 3. Semua angka boleh kosong. Titik
   awal (since, start) diatur ulang hanya bila nominal atau bulannya diganti,
   supaya "tertinggal dari rencana" dihitung dari saat rencananya dibuat. */
const GOAL_KINDS = ['darurat', 'rumah', 'kendaraan', 'liburan', 'pendidikan', 'pensiun', 'utang', 'lainnya'];
const GOAL_MAX = 3;

function updateGoals_(s, list) {
  if (!Array.isArray(list)) fail_('invalid_goal');
  const old = {};
  (s.goals || []).forEach(function (g) { old[g.kind] = g; });
  const seen = {};
  s.goals = list.slice(0, GOAL_MAX).map(function (g) {
    if (!g || GOAL_KINDS.indexOf(g.kind) < 0 || seen[g.kind]) fail_('invalid_goal');
    seen[g.kind] = true;
    const target = Math.round((Number(g.target) || 0) * 100) / 100;
    const saved = Math.round((Number(g.saved) || 0) * 100) / 100;
    if (!(target >= 0 && target <= 1e13 && saved >= 0 && saved <= 1e13)) fail_('invalid_goal');
    const due = str_(g.due, 7);
    if (due && !/^(20\d{2})-(0[1-9]|1[0-2])$/.test(due)) fail_('invalid_goal');
    const currency = currencyCode_(g.currency || s.currency);
    const before = old[g.kind];
    const same = before && before.target === target && before.due === due && before.currency === currency;
    return {
      kind: g.kind, name: g.kind === 'lainnya' ? str_(g.name, 24) : '', target: target, saved: saved, due: due, currency: currency,
      since: same && before.since ? before.since : deviceToday_(), start: same && before.since ? before.start : saved
    };
  });
}

function updateSafe_(s, patch) {
  if (patch.payday !== undefined) {
    const day = Number(patch.payday);
    if (!(day >= 0 && day <= 31 && Math.floor(day) === day)) fail_('invalid_settings');
    s.safe.payday = day;
  }
  if (patch.pick) {
    const id = str_(patch.pick.id, 40);
    if (id) {
      const picks = Object.assign({}, s.safe.picks);
      picks[id] = !!patch.pick.on;
      s.safe.picks = picks;
    }
  }
}

function updateProfile_(s, patch) {
  if (patch.name !== undefined) s.profile.name = str_(patch.name, 30).replace(/\s+/g, ' ');
  if (patch.birthdate !== undefined) {
    const date = str_(patch.birthdate, 10);
    /* Satu hari kelonggaran: HP bisa berada di zona waktu yang sudah berganti hari. */
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    if (date && (!isDate_(date) || date < '1900-01-01' || date > tomorrow)) fail_('invalid_birthdate');
    s.profile.birthdate = date;
  }
}

/** Limit yang berlaku pada tanggal itu: limit sementara selama masa berlakunya, selain itu limit biasa. */
function effectiveLimit_(a, day) {
  if (a && Number(a.tempLimit) > 0 && a.tempFrom <= day && day <= a.tempTo) return Number(a.tempLimit);
  return a ? a.limit : null;
}

function blankAccount_(id) {
  return { id: id, name: '', active: id !== 'talangan', opening: null, openingDate: '', openingAt: '', number: '', currency: '', kind: '', checkedAt: '', limit: null };
}

function mergeAccounts_(saved) {
  const list = Array.isArray(saved) ? saved : [];
  const byId = {};
  list.forEach(function (a) { byId[a.id] = a; });
  return ACCOUNT_BUILTIN.map(function (id) { return Object.assign(blankAccount_(id), byId[id]); })
    .concat(list.filter(function (a) { return ACCOUNT_BUILTIN.indexOf(a.id) < 0; }));
}

/** Mengubah satu sumber dana: dipakai/tidak, saldo yang diisi, nama, jenis, nomor rekening, mata uang, atau waktu cek saldo kartu. */
function upsertAccount_(s, patch) {
  const builtIn = ACCOUNT_BUILTIN.indexOf(patch.id) >= 0;
  if (!builtIn && !/^a_[a-z0-9]{4,20}$/.test(patch.id || '')) fail_('invalid_account');
  let item = s.accounts.filter(function (a) { return a.id === patch.id; })[0];
  const existed = !!item;
  if (!item) {
    if (!str_(patch.name, 24)) fail_('invalid_account');
    if (s.accounts.length >= ACCOUNT_BUILTIN.length + 15) fail_('too_many_accounts');
    item = blankAccount_(patch.id);
    s.accounts.push(item);
  }
  if (!builtIn && patch.name !== undefined) item.name = str_(patch.name, 24) || item.name;
  /* Jenis sumber bawaan sudah tetap. */
  if (patch.kind !== undefined) {
    if (builtIn || ACCOUNT_KINDS.indexOf(patch.kind) < 0) fail_('invalid_kind');
    item.kind = patch.kind;
  }
  if (patch.active !== undefined) item.active = !!patch.active;
  let relabel = '';
  if (patch.currency !== undefined) {
    if (patch.id === 'talangan') fail_('invalid_currency');
    const code = currencyCode_(patch.currency);
    if (existed && (item.currency || 'IDR') !== code) relabel = code;
    item.currency = code;
  }
  if (patch.number !== undefined) {
    const number = str_(patch.number, 60);
    const cash = patch.id === 'tunai' || patch.id === 'talangan';
    if (!/^[A-Za-z0-9 .+_$@-]{0,40}$/.test(number) || (number && cash)) fail_('invalid_account_number');
    /* Nomor kartu kredit lengkap tidak disimpan. */
    if (item.kind === 'kartu' && number.charAt(0) !== '+' && number.replace(/\D/g, '').length >= 13) fail_('invalid_card_number');
    item.number = number;
  }
  if (patch.opening !== undefined) {
    if (patch.opening === null) {
      item.opening = null;
      item.openingDate = '';
      item.openingAt = '';
    } else {
      if (!isDate_(patch.openingDate)) fail_('invalid_date');
      item.opening = money_(patch.opening, -999999999999, 'invalid_amount');
      item.openingDate = patch.openingDate;
      item.openingAt = str_(patch.openingAt, 40) || nowIso_();
    }
  }
  /* Limit kartu kredit atau paylater. */
  if (patch.limit !== undefined) {
    item.limit = patch.limit === null || patch.limit === '' ? null : money_(patch.limit, 0, 'invalid_limit');
  }
  /* Kenaikan limit sementara: berlaku dari tanggal mulai sampai tanggal akhir, sesudahnya limit kembali ke asal. */
  if (patch.tempLimit !== undefined) {
    if (patch.tempLimit === null || patch.tempLimit === '') {
      delete item.tempLimit;
      delete item.tempFrom;
      delete item.tempTo;
    } else {
      if (!isDate_(patch.tempFrom) || !isDate_(patch.tempTo) || patch.tempFrom > patch.tempTo) fail_('invalid_date');
      item.tempLimit = money_(patch.tempLimit, 0.01, 'invalid_limit');
      item.tempFrom = patch.tempFrom;
      item.tempTo = patch.tempTo;
    }
  }
  if (patch.checkedAt !== undefined) {
    const at = str_(patch.checkedAt, 40);
    if (at && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(at)) fail_('invalid_date');
    item.checkedAt = at;
  }
  /* Dipilih di isian awal: sumber bawaan tampil walau belum ada isinya. */
  if (patch.pinned !== undefined) item.pinned = !!patch.pinned;
  /* Tidak ikut pencocokan saldo awal bulan. */
  if (patch.noSync !== undefined) item.noSync = !!patch.noSync;
  /* Pengingat sumber dana yang diam. remindSent hanya diisi server. */
  if (patch.remindDays !== undefined) {
    const days = Number(patch.remindDays);
    if (!(days >= 1 && days <= 365 && Math.floor(days) === days)) fail_('invalid_remind_days');
    item.remindDays = days;
  }
  if (patch.remind !== undefined) {
    if (patch.id === 'talangan') fail_('invalid_account');
    if (!!patch.remind && !item.remind) {
      item.remindSince = deviceToday_();
      item.remindSent = '';
    }
    item.remind = !!patch.remind;
  }
  /* Paling akhir: baris transaksi baru diubah setelah seluruh isian lolos. */
  if (relabel) relabelAccount_(patch.id, relabel);
}

function ownerEmail_() {
  try { return Session.getEffectiveUser().getEmail() || ''; } catch (e) { return ''; }
}

/* ---------------------------------------------------------------
 * Akses spreadsheet
 * --------------------------------------------------------------- */

let ssCache_ = null;

function getSS_() {
  if (ssCache_) return ssCache_;
  const id = prop_('SHEET_ID');
  if (!id) fail_('not_setup', 'Jalankan fungsi setup di editor Apps Script.');
  ssCache_ = SpreadsheetApp.openById(id);
  return ssCache_;
}

function ensureSheet_(ss, def) {
  let sh = ss.getSheetByName(def.name);
  if (!sh) sh = ss.insertSheet(def.name);
  const headers = def.cols.map(function (c) { return c[1]; });
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else {
    const existing = headerOf_(sh);
    headers.filter(function (h) { return existing.indexOf(h) < 0; }).forEach(function (h) {
      sh.getRange(1, sh.getLastColumn() + 1).setValue(h).setFontWeight('bold');
    });
  }
  return sh;
}

/* Kolom yang ditambahkan versi baru dibuat sendiri, sekali per proses. */
const sheetsChecked_ = {};

function sheet_(def) {
  const ss = getSS_();
  const sh = ss.getSheetByName(def.name);
  if (sh && sheetsChecked_[def.name]) return sh;
  sheetsChecked_[def.name] = true;
  return ensureSheet_(ss, def);
}

function headerOf_(sh) {
  return sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
}

function colDef_(def, header) {
  for (let i = 0; i < def.cols.length; i++) if (def.cols[i][1] === header) return def.cols[i];
  return null;
}

function fromCell_(value, kind) {
  if (value instanceof Date) {
    if (kind === 'date') return Utilities.formatDate(value, TZ, 'yyyy-MM-dd');
    if (kind === 'time') return Utilities.formatDate(value, TZ, 'HH:mm');
    return value.toISOString();
  }
  if (kind === 'num') { const n = Number(value); return isFinite(n) ? cents_(n) : 0; }
  if (kind === 'bool') return value === true || /^(ya|true)$/i.test(String(value));
  return value === null || value === undefined ? '' : String(value);
}

function toCell_(value, kind) {
  if (kind === 'num') return Number(value) || 0;
  if (kind === 'bool') return value ? 'ya' : '';
  const s = value === null || value === undefined ? '' : String(value);
  /* Tanda petik di depan mencegah teks dibaca sebagai rumus. */
  return /^[=+\-@'\t\r]/.test(s) ? "'" + s : s;
}

function readAll_(def) {
  const sh = sheet_(def);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const values = sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
  const header = values[0];
  const index = def.cols.map(function (c) { return header.indexOf(c[1]); });
  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const obj = { _row: r + 1 };
    def.cols.forEach(function (c, i) { obj[c[0]] = fromCell_(index[i] >= 0 ? values[r][index[i]] : '', c[2]); });
    if (obj[def.cols[0][0]] !== '') rows.push(obj);
  }
  return rows;
}

function findRowById_(def, id) {
  return readAll_(def).filter(function (r) { return r.id === id; })[0] || null;
}

function writeRow_(def, rowNumber, obj) {
  const sh = sheet_(def);
  const header = headerOf_(sh);
  const range = sh.getRange(rowNumber, 1, 1, header.length);
  const current = range.getValues()[0];
  const formats = range.getNumberFormats()[0];
  const values = header.map(function (h, i) {
    const c = colDef_(def, h);
    if (!c) return current[i];
    formats[i] = numberFormat_(c, obj[c[0]]);
    return toCell_(obj[c[0]], c[2]);
  });
  range.setNumberFormats([formats]);
  range.setValues([values]);
}

function numberFormat_(col, value) {
  return col[2] !== 'num' ? '@' : cents_(value) % 1 ? '0.00' : '0';
}

/* Mengubah beberapa kolom di banyak baris: sekali baca dan tulis per kolom. */
function writeColumns_(def, rows, keys) {
  if (!rows.length) return;
  const sh = sheet_(def);
  const header = headerOf_(sh);
  const count = sh.getLastRow() - 1;
  keys.forEach(function (key) {
    const col = def.cols.filter(function (c) { return c[0] === key; })[0];
    const range = sh.getRange(2, header.indexOf(col[1]) + 1, count, 1);
    const values = range.getValues();
    const formats = range.getNumberFormats();
    rows.forEach(function (r) {
      formats[r._row - 2][0] = numberFormat_(col, r[key]);
      values[r._row - 2][0] = toCell_(r[key], col[2]);
    });
    range.setNumberFormats(formats);
    range.setValues(values);
  });
}

function appendObj_(def, obj) {
  const sh = sheet_(def);
  const row = sh.getLastRow() + 1;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  writeRow_(def, row, obj);
}

/* Menambah banyak baris sekaligus: satu kali tulis. */
function appendMany_(def, list) {
  if (!list.length) return;
  const sh = sheet_(def);
  const header = headerOf_(sh);
  const first = sh.getLastRow() + 1;
  const last = first + list.length - 1;
  if (last > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), last - sh.getMaxRows() + 50);
  const formats = [];
  const values = [];
  list.forEach(function (obj) {
    const cols = header.map(function (h) { return colDef_(def, h); });
    formats.push(cols.map(function (c) { return c ? numberFormat_(c, obj[c[0]]) : '@'; }));
    values.push(cols.map(function (c) { return c ? toCell_(obj[c[0]], c[2]) : ''; }));
  });
  const range = sh.getRange(first, 1, list.length, header.length);
  range.setNumberFormats(formats);
  range.setValues(values);
}

function sortSheet_(def, key) {
  const sh = sheet_(def);
  const rows = sh.getLastRow() - 1;
  if (rows < 2) return;
  const col = def.cols.filter(function (c) { return c[0] === key; })[0];
  sh.getRange(2, 1, rows, sh.getLastColumn()).sort({ column: headerOf_(sh).indexOf(col[1]) + 1, ascending: true });
}

function trash_(kind, obj) {
  appendObj_(SHEETS.trash, { deletedAt: nowIso_(), kind: kind, json: JSON.stringify(stripRow_(obj)).slice(0, 45000) });
}

/* ---------- Ikon unggahan sendiri ---------- */
const ICON_MAX = 80;
const ICON_LENGTH = 24000;
function iconKey_(value) {
  const key = String(value || '');
  if (!/^(acc|ast|sym):[A-Za-z0-9_:.\-]{1,70}$/.test(key)) fail_('invalid_icon');
  return key;
}
function iconData_(value) {
  const data = String(value || '');
  if (data.length > ICON_LENGTH || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/]+=*$/.test(data)) fail_('invalid_icon');
  return data;
}
function iconSet_(op) {
  const key = iconKey_(op.id);
  const old = findRowById_(SHEETS.icons, key);
  if (!op.data) {
    if (old) sheet_(SHEETS.icons).deleteRow(old._row);
    return;
  }
  const row = { id: key, data: iconData_(op.data), updatedAt: nowIso_() };
  if (old) return writeRow_(SHEETS.icons, old._row, row);
  if (readAll_(SHEETS.icons).length >= ICON_MAX) fail_('too_many_icons');
  appendObj_(SHEETS.icons, row);
}
function publicIcons_() {
  const out = {};
  readAll_(SHEETS.icons).forEach(function (r) { out[r.id] = r.data; });
  return out;
}
function restoreIcon_(row) {
  iconKey_(row.id);
  iconData_(row.data);
  return row;
}

function stripRow_(obj) {
  const copy = Object.assign({}, obj);
  delete copy._row;
  return copy;
}

/* ---------------------------------------------------------------
 * Alat bantu
 * --------------------------------------------------------------- */

function prop_(key) { return PropertiesService.getScriptProperties().getProperty(key); }
function setProp_(key, value) { PropertiesService.getScriptProperties().setProperty(key, value); }

function fail_(code, message) {
  const err = new Error(message || code);
  err.code = code;
  throw err;
}

function str_(value, max) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

function isDate_(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/* Nominal boleh sampai 2 desimal (sen), tidak lebih. */
function money_(value, min, code) {
  if (typeof value === 'boolean' || value === '' || value === null) fail_(code);
  const n = Number(value);
  if (!isFinite(n) || n < min || n > 999999999999.99 || Math.abs(n - cents_(n)) > 0.0001) fail_(code);
  return cents_(n);
}

function id_(value) {
  const s = str_(value, 64);
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(s)) fail_('invalid_id');
  return s;
}

function account_(value) {
  const s = str_(value, 24);
  if (s && !/^[a-z0-9_]{2,24}$/.test(s)) fail_('invalid_account');
  return s;
}

function category_(value) {
  const s = str_(value, 40);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(s)) fail_('invalid_category');
  return s;
}

function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

/* Pengingat mengikuti tanggal dan jam di HP: aplikasi mengirim zona waktunya
   setiap sinkron. Sebelum HP pernah melapor, dipakai Asia/Jakarta. */
function noteTimeZone_(value) {
  const zone = String(value || '');
  if (zone.length > 64 || !/^[A-Za-z]{2,20}(\/[A-Za-z0-9_+\-]{1,30}){0,2}$/.test(zone)) return;
  if (prop_('ZONA_HP') !== zone) setProp_('ZONA_HP', zone);
}
function deviceZone_() { return prop_('ZONA_HP') || TZ; }
function deviceToday_() { return Utilities.formatDate(new Date(), deviceZone_(), 'yyyy-MM-dd'); }
function nowIso_() { return new Date().toISOString(); }

function hex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
