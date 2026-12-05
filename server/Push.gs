/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Push.gs
 * Fungsi : Mengirim notifikasi push ke aplikasi AROES di iPhone
 *          (standar Web Push, didukung iOS 16.4 ke atas).
 *
 * Push pengingat dikirim tanpa isi: teksnya disusun di HP.
 * Push transaksi membawa teks (jenis, nominal, sumber dana) yang
 * dienkripsi khusus untuk HP-mu (standar RFC 8291), sehingga server
 * push Apple hanya meneruskan data acak yang tidak bisa dibacanya.
 *
 * Kunci VAPID dibuat otomatis oleh setup() dan disimpan di Script
 * Properties. Jangan diubah manual.
 * ===================================================================== */

const MAX_DEVICES = 5;
/* Lebih dari ini dalam sekali kirim akan diringkas menjadi satu notifikasi. */
const MAX_TX_PUSH = 3;

/* ---------- Perangkat yang berlangganan ---------- */

function getSubscriptions_() {
  try {
    const list = JSON.parse(prop_('PUSH_SUBS') || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function saveSubscriptions_(list) {
  setProp_('PUSH_SUBS', JSON.stringify(list.slice(-MAX_DEVICES)));
}

function addSubscription_(endpoint, keys, app, token) {
  const url = str_(endpoint, 1000);
  if (!/^https:\/\/[^\s]{10,}$/.test(url)) fail_('invalid_endpoint');
  const item = { endpoint: url, at: nowIso_() };
  /* Milik perangkat mana, supaya ikut berhenti bila perangkatnya dikeluarkan. */
  if (/^dev_/.test(String(token || ''))) item.d = idPerangkat_(sidik_(token));
  /* Kunci enkripsi dari HP. Tanpa kunci, perangkat hanya menerima push pengingat. */
  const p256dh = str_(keys && keys.p256dh, 100).replace(/=+$/, '');
  const auth = str_(keys && keys.auth, 40).replace(/=+$/, '');
  if (/^[A-Za-z0-9_-]{87}$/.test(p256dh) && /^[A-Za-z0-9_-]{22}$/.test(auth)) {
    item.p256dh = p256dh;
    item.auth = auth;
  }
  /* Alamat aplikasi dari iPhone yang mendukung Declarative Web Push: ketukan
     notifikasi langsung membuka halaman yang dituju. */
  const home = str_(app, 300);
  if (item.p256dh && /^https:\/\/[A-Za-z0-9.-]+(:\d+)?\/([^\s"'<>#?]*\/)?$/.test(home)) item.app = home;
  const list = getSubscriptions_().filter(function (s) { return s.endpoint !== url; });
  list.push(item);
  saveSubscriptions_(list);
}

function removeSubscription_(endpoint) {
  saveSubscriptions_(getSubscriptions_().filter(function (s) { return s.endpoint !== endpoint; }));
}

/* Setelah satu perangkat dikeluarkan: hanya langganan milik perangkat yang tersisa
   yang dipertahankan. Yang belum bertanda ikut dibuang; perangkat sah mendaftar
   ulang sendiri karena nomor putarannya naik. */
function saringLangganan_(tersisa) {
  saveSubscriptions_(getSubscriptions_().filter(function (s) { return s.d && tersisa.indexOf(s.d) >= 0; }));
  setProp_('PUSH_EPOCH', String(Number(prop_('PUSH_EPOCH') || 0) + 1));
}

/* ---------- Pengiriman ---------- */

/** "text" kosong: push tanpa isi. Bila ada, isinya dienkripsi untuk perangkat itu. */
function sendPush_(sub, text) {
  const options = {
    method: 'post',
    headers: { Authorization: vapidAuth_(sub.endpoint), TTL: '86400', Urgency: 'high' },
    muteHttpExceptions: true
  };
  if (text) {
    options.headers['Content-Encoding'] = 'aes128gcm';
    options.contentType = 'application/octet-stream';
    options.payload = toSigned_(encryptPush_(utf8_(text), sub.p256dh, sub.auth));
  }
  const response = UrlFetchApp.fetch(sub.endpoint, options);
  return { code: response.getResponseCode(), body: String(response.getContentText() || '').slice(0, 200) };
}

/** Mengirim ke beberapa perangkat. build(sub) memberi daftar teks untuk
 *  perangkat itu; undefined berarti push tanpa isi. */
function sendEach_(list, build) {
  const out = { ok: 0, failed: 0, devices: list.length, errors: [] };
  list.forEach(function (sub) {
    try {
      let failure = null;
      build(sub).some(function (text) {
        const r = sendPush_(sub, text);
        if (r.code >= 200 && r.code < 300) return false;
        failure = r;
        return true;
      });
      if (!failure) {
        out.ok++;
      } else {
        out.failed++;
        out.errors.push(failure.code + ' ' + failure.body);
        if (failure.code === 404 || failure.code === 410) removeSubscription_(sub.endpoint);
      }
    } catch (err) {
      out.failed++;
      out.errors.push(String(err.message || err).slice(0, 200));
    }
  });
  if (list.length) setProp_('PUSH_LAST_ERROR', out.errors.length ? nowIso_() + ' ' + out.errors[0] : '');
  if (out.errors.length) devNote_('push', out.errors[0]);
  return out;
}

function sendPushToAll_(text) {
  const list = getSubscriptions_().filter(function (s) { return !text || (s.p256dh && s.auth); });
  return sendEach_(list, function () { return [text]; });
}

/** Isi push untuk satu perangkat. Yang punya alamat aplikasi mendapat format
 *  Declarative Web Push (iOS 18.4 ke atas); isian lama tetap disertakan. */
function payloadFor_(sub, message) {
  if (!sub.app) return JSON.stringify(message);
  return JSON.stringify(Object.assign({
    web_push: 8030,
    notification: { title: message.title, body: message.body, tag: message.tag, navigate: sub.app + message.url.replace(/^\.\//, '') }
  }, message));
}

function sendMessages_(messages) {
  const list = getSubscriptions_().filter(function (s) { return s.p256dh && s.auth; });
  return sendEach_(list, function (sub) { return messages.map(function (m) { return payloadFor_(sub, m); }); });
}

/** Push pengingat. Perangkat dengan Declarative Web Push menerima judulnya
 *  (terenkripsi, tanpa nominal) supaya ketukannya membuka pengingat itu;
 *  perangkat lain menerima push kosong dan menyusun teksnya sendiri. */
function sendReminderPush_(items, settings) {
  const messages = reminderMessages_(items, settings);
  return sendEach_(getSubscriptions_(), function (sub) {
    return sub.app ? messages.map(function (m) { return payloadFor_(sub, m); }) : [undefined];
  });
}

function reminderMessages_(items, settings) {
  const lang = settings.lang;
  const en = lang === 'en';
  if (items.length > MAX_TX_PUSH) {
    return [{
      t: 'rem', title: items.length + (en ? ' reminders need a look' : ' pengingat perlu dicek'),
      body: items.map(function (p) { return p.r.title; }).join(', ').slice(0, 200), tag: 'arus-rem-ringkas', url: './#pengingat'
    }];
  }
  return items.map(function (p) {
    return {
      t: 'rem', title: String(p.r.title).slice(0, 120),
      body: [dueText_(p.days, lang) + ' (' + formatDateLong_(p.r.dueDate, lang) + ')', p.r.location].filter(function (v) { return v; }).join('\n').slice(0, 300),
      tag: 'arus-rem-' + p.r.id, url: './#pengingat/' + p.r.id
    };
  });
}

/* ---------- Daftar notifikasi di aplikasi ---------- */

const INBOX_MAX = 200;

function inboxAppend_(entry) {
  appendObj_(SHEETS.inbox, entry);
}

function inboxTrim_() {
  const sh = sheet_(SHEETS.inbox);
  if (sh.getLastRow() > INBOX_MAX + 1) sh.deleteRows(2, sh.getLastRow() - INBOX_MAX + 29);
}

/** Transaksi yang dicatat otomatis dari notifikasi bank. */
function inboxTransactions_(list) {
  if (!list || !list.length) return;
  try {
    list.forEach(function (tx) {
      inboxAppend_({ id: 'n_' + tx.id, at: nowIso_(), kind: 'tx', ref: tx.id, detail: tx.type, due: '', read: false });
    });
    inboxTrim_();
  } catch (err) {
    console.error(err);
  }
}

/** Satu baris per pengingat per jadwal H-n. Yang sudah lewat jatuh tempo
 *  hanya satu baris, yang menjadi belum dibaca lagi setiap hari baru. */
function inboxReminders_(items, now) {
  if (!items.length) return;
  const rows = readAll_(SHEETS.inbox);
  const byId = {};
  rows.forEach(function (r) { byId[r.id] = r; });
  let added = false;
  items.forEach(function (item) {
    const id = ('n_' + item.id + '_' + item.due + '_' + item.offset).slice(0, 80);
    const old = byId[id];
    const entry = { id: id, at: now.toISOString(), kind: 'rem', ref: item.id, detail: String(item.offset), due: item.due, read: false };
    if (!old) {
      inboxAppend_(entry);
      added = true;
    } else if (item.offset === 'lewat' && deviceDay_(old.at) < item.today) {
      writeRow_(SHEETS.inbox, old._row, entry);
    }
  });
  if (added) inboxTrim_();
}

/** Sumber dana yang lama tidak ada transaksi. */
function inboxQuiet_(list, today, now) {
  list.forEach(function (x) {
    inboxAppend_({ id: ('n_' + x.id + '_diam_' + today).slice(0, 80), at: now.toISOString(), kind: 'acc', ref: x.id, detail: String(x.days), due: today, read: false });
  });
  inboxTrim_();
}

/* Tanpa nominal: aman di layar kunci. */
function pushQuiet_(list, settings) {
  try {
    if (!getSubscriptions_().length) return;
    const en = settings.lang === 'en';
    sendMessages_(list.map(function (x) {
      return {
        t: 'tx', title: accountName_(x.id, settings),
        body: en ? 'No transactions for ' + x.days + ' days. Time to update the balance?' : 'Belum ada transaksi ' + x.days + ' hari. Perbarui saldonya?',
        tag: 'arus-acc-' + x.id, url: './#dana/' + x.id
      };
    }));
  } catch (err) {
    console.error(err);
    devNote_('push', err.message || err);
  }
}

function inboxMonthly_(count, key, today, now) {
  inboxAppend_({ id: 'n_cocok_' + key, at: now.toISOString(), kind: 'sync', ref: 'cocok', detail: String(count), due: today, read: false });
  inboxTrim_();
}

function pushMonthly_(count, settings) {
  try {
    if (!getSubscriptions_().length) return;
    const en = settings.lang === 'en';
    sendMessages_([{
      t: 'tx', title: en ? 'Monthly balance check' : 'Cocokkan saldo awal bulan',
      body: en ? count + ' sources of funds need a balance check.' : count + ' sumber dana perlu dicocokkan saldonya.',
      tag: 'arus-cocok', url: './#dana/cocok'
    }]);
  } catch (err) {
    console.error(err);
    devNote_('push', err.message || err);
  }
}

/* ---------- Anggaran per kategori ---------- */

/* Pengeluaran satu bulan per kategori dan mata uang. Biaya dihitung ke "biaya",
   sama dengan donat di aplikasi. */
function monthSpend_(month) {
  const out = {};
  const add = function (id, code, amount) { const key = id + '|' + code; out[key] = (out[key] || 0) + amount; };
  readAll_(SHEETS.tx).forEach(function (t) {
    if (String(t.date).slice(0, 7) !== month) return;
    const code = t.currency || 'IDR';
    if (t.type === 'pengeluaran') add(t.category, code, Number(t.amount) || 0);
    if (Number(t.fee) > 0) add('biaya', code, Number(t.fee));
  });
  return out;
}

/* "Lain-lain": semua pengeluaran di kategori yang tidak punya anggaran sendiri. */
const BUDGET_REST = '_sisa';

function budgetSpent_(spend, budgets, id) {
  const code = budgets[id].currency;
  if (id !== BUDGET_REST) return spend[id + '|' + code] || 0;
  return Object.keys(spend).reduce(function (sum, key) {
    const part = key.split('|');
    const own = budgets[part[0]];
    return part[1] === code && !(own && own.currency === code) ? sum + spend[key] : sum;
  }, 0);
}

function budgetLevel_(spent, amount) {
  const cents = Math.round(spent * 100);
  const limit = Math.round(amount * 100);
  return cents >= limit ? 100 : cents * 5 >= limit * 4 ? 80 : 0;
}

/* Batas yang sudah diberitahukan, direset tiap bulan. */
function budgetSent_(month) {
  let saved = {};
  try { saved = JSON.parse(prop_('BUDGET_SENT') || '{}'); } catch (e) { saved = {}; }
  return saved.month === month && saved.sent ? saved : { month: month, sent: {} };
}

function settleBudget_(s, id) {
  const month = deviceToday_().slice(0, 7);
  const state = budgetSent_(month);
  const spend = monthSpend_(month);
  /* Isi "lain-lain" ikut berubah saat anggaran kategori ditambah atau dihapus. */
  [id, BUDGET_REST].forEach(function (key) {
    const b = s.budgets[key];
    if (b) state.sent[key] = budgetLevel_(budgetSpent_(spend, s.budgets, key), b.amount);
    else delete state.sent[key];
  });
  setProp_('BUDGET_SENT', JSON.stringify(state));
}

/** Anggaran yang baru melewati 80% atau 100%: dicatat di daftar notifikasi. */
function checkBudgets_(now) {
  try {
    const settings = getSettings_();
    const ids = Object.keys(settings.budgets || {});
    if (!ids.length || settings.notify.budget === false) return [];
    const today = deviceToday_();
    const month = today.slice(0, 7);
    const spend = monthSpend_(month);
    const state = budgetSent_(month);
    const alerts = [];
    ids.forEach(function (id) {
      const b = settings.budgets[id];
      const level = budgetLevel_(budgetSpent_(spend, settings.budgets, id), b.amount);
      if (level <= (state.sent[id] || 0)) return;
      state.sent[id] = level;
      alerts.push({ id: id, level: level });
    });
    if (!alerts.length) return [];
    setProp_('BUDGET_SENT', JSON.stringify(state));
    alerts.forEach(function (a) {
      inboxAppend_({ id: ('n_budget_' + month.replace('-', '') + '_' + a.level + '_' + a.id).slice(0, 80), at: now.toISOString(), kind: 'budget', ref: a.id, detail: String(a.level), due: today, read: false });
    });
    inboxTrim_();
    return alerts;
  } catch (err) {
    console.error(err);
    devNote_('anggaran', err.message || err);
    return [];
  }
}

/* Tanpa nominal: aman di layar kunci. */
function pushBudgets_(alerts) {
  try {
    if (!alerts || !alerts.length || !getSubscriptions_().length) return;
    const settings = getSettings_();
    const en = settings.lang === 'en';
    sendMessages_(alerts.slice(0, MAX_TX_PUSH).map(function (a) {
      const name = a.id === BUDGET_REST ? (en ? 'Everything else' : 'Lain-lain')
        : categoryName_({ type: 'pengeluaran', category: a.id }, settings) || (en ? 'Category' : 'Kategori');
      return {
        t: 'tx', title: ((en ? 'Budget: ' : 'Anggaran: ') + name).slice(0, 120),
        body: a.level >= 100 ? (en ? 'This month\'s budget is used up.' : 'Anggaran bulan ini sudah habis.')
          : (en ? 'Over 80% of this month\'s budget has been used.' : 'Anggaran bulan ini sudah terpakai lebih dari 80%.'),
        tag: 'arus-budget-' + a.id, url: './#grafik/anggaran'
      };
    }));
  } catch (err) {
    console.error(err);
    devNote_('push', err.message || err);
  }
}

function deviceDay_(iso) {
  const at = new Date(iso);
  return isNaN(at.getTime()) ? '' : Utilities.formatDate(at, deviceZone_(), 'yyyy-MM-dd');
}

function inboxSet_(match) {
  const rows = readAll_(SHEETS.inbox).filter(function (r) { return !r.read && match(r); });
  rows.forEach(function (r) { r.read = true; });
  writeColumns_(SHEETS.inbox, rows, ['read']);
}

function inboxRead_(op) {
  const ids = Array.isArray(op.ids) ? op.ids.slice(0, INBOX_MAX).map(String) : [];
  inboxSet_(function (r) { return op.all === true || ids.indexOf(r.id) >= 0; });
}

/** Autodebit yang ditahan: muncul di daftar notifikasi. */
function inboxHold_(r, reason, now) {
  const id = ('n_ad_' + r.id.slice(-40) + '_' + r.dueDate + '_' + reason).slice(0, 80);
  const entry = { id: id, at: now.toISOString(), kind: 'rem', ref: r.id, detail: 'ad:' + reason, due: r.dueDate, read: false };
  const old = findRowById_(SHEETS.inbox, id);
  if (old) writeRow_(SHEETS.inbox, old._row, entry);
  else {
    inboxAppend_(entry);
    inboxTrim_();
  }
}

const HOLD_REASONS = {
  funds: ['Saldo atau sisa limit tidak cukup', 'Not enough balance or remaining limit'],
  nobalance: ['Saldo sumber dana belum diisi', 'The source balance has not been entered'],
  nolimit: ['Limit kartu belum diisi', 'The card limit has not been entered'],
  account: ['Sumber dana tidak dipakai lagi', 'The source is no longer in use'],
  currency: ['Mata uang sumber dana berbeda', 'The source uses another currency'],
  past: ['Tanggalnya sudah lewat saat disimpan', 'The date had already passed when saved']
};

function holdReason_(reason, lang) {
  return (HOLD_REASONS[reason] || HOLD_REASONS.funds)[lang === 'en' ? 1 : 0];
}

/** Teks notifikasi autodebit yang ditahan. Sengaja tanpa nominal. */
function holdMessage_(item, settings) {
  const en = settings.lang === 'en';
  const from = accountName_(item.r.debitAccount, settings);
  return {
    t: 'rem', title: ((en ? 'Autodebit needs a check: ' : 'Autodebit perlu dicek: ') + item.r.title).slice(0, 120),
    body: (holdReason_(item.reason, settings.lang) + (from ? ' (' + from + ')' : '') + '. ' + (en ? 'Nothing was recorded.' : 'Belum ada yang dicatat.')).slice(0, 300),
    tag: 'arus-rem-' + item.r.id, url: './#pengingat/' + item.r.id
  };
}

/** Push hasil autodebit. Kegagalannya tidak boleh menggagalkan penyimpanan. */
function notifyAutoDebits_(debits) {
  pushTransactions_(debits.created, true);
  if (!debits.held.length) return;
  try {
    if (!getSubscriptions_().length) return;
    const settings = getSettings_();
    sendMessages_(debits.held.slice(0, MAX_TX_PUSH).map(function (item) { return holdMessage_(item, settings); }));
  } catch (err) {
    console.error(err);
    devNote_('push', err.message || err);
  }
}

function inboxMark_(kind, ref) {
  inboxSet_(function (r) { return r.kind === kind && r.ref === ref; });
}

function inboxDrop_(kind, ref) {
  const sh = sheet_(SHEETS.inbox);
  readAll_(SHEETS.inbox).filter(function (r) { return r.kind === kind && r.ref === ref; })
    .reverse().forEach(function (r) { sh.deleteRow(r._row); });
}

function publicInbox_() {
  return readAll_(SHEETS.inbox).map(stripRow_)
    .sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; }).slice(0, 100);
}

/* ---------- Notifikasi transaksi ---------- */

const ACCOUNT_NAMES = {
  mybca: 'myBCA', livin: "Livin'", brimo: 'BRImo', jenius: 'Jenius', gopay: 'GoPay',
  ovo: 'OVO', dana: 'DANA', shopeepay: 'ShopeePay', tunai: 'Tunai'
};

const CATEGORY_NAMES = {
  pengeluaran: {
    makan: ['Makan & minum', 'Food & drink'], transportasi: ['Transportasi', 'Transport'], belanja: ['Belanja', 'Shopping'],
    tagihan: ['Tagihan', 'Bills'], hiburan: ['Hiburan', 'Entertainment'], kesehatan: ['Kesehatan', 'Health'],
    pendidikan: ['Pendidikan', 'Education'], rumah: ['Rumah', 'Home'], keluarga: ['Keluarga', 'Family'],
    topup: ['Top up', 'Top-up'], tarik_tunai: ['Tarik tunai', 'Cash withdrawal'], transfer_keluar: ['Transfer', 'Transfer'],
    biaya: ['Biaya admin & lain', 'Fees'], lainnya: ['Lainnya', 'Other']
  },
  pemasukan: {
    gaji: ['Gaji', 'Salary'], bonus: ['Bonus', 'Bonus'], usaha: ['Usaha', 'Business'],
    transfer_masuk: ['Transfer masuk', 'Incoming transfer'], investasi: ['Investasi', 'Investment'],
    hadiah: ['Hadiah', 'Gift'], refund: ['Pengembalian', 'Refund'], lainnya: ['Lainnya', 'Other']
  },
  pindah: {
    antar_rekening: ['Antar rekening', 'Between accounts'], topup: ['Top up', 'Top-up'],
    tarik_tunai: ['Tarik/setor tunai', 'Cash in/out']
  }
};

function accountName_(id, settings) {
  if (!id) return '';
  if (id === 'tunai' && settings.lang === 'en') return 'Cash';
  if (id === 'talangan') return settings.lang === 'en' ? 'Friends owe me' : 'Talangan';
  if (ACCOUNT_NAMES[id]) return ACCOUNT_NAMES[id];
  const own = settings.accounts.filter(function (a) { return a.id === id; })[0];
  return own && own.name ? own.name : '';
}

function categoryName_(tx, settings) {
  const custom = settings.customCategories.filter(function (c) { return c.id === tx.category; })[0];
  if (custom) return custom.name;
  const found = (CATEGORY_NAMES[tx.type] || {})[tx.category];
  return found ? found[settings.lang === 'en' ? 1 : 0] : '';
}

/** Teks notifikasi satu transaksi, mis. "Pengeluaran IDR 45.000 dari myBCA". */
function txMessage_(tx, settings) {
  const en = settings.lang === 'en';
  const show = settings.notify.txAmount !== false;
  const amount = show && tx.amount ? ' ' + formatMoney_(tx.amount, tx.currency) : '';
  const from = accountName_(tx.account, settings);
  const to = accountName_(tx.toAccount, settings);
  const unknown = en ? ', source unknown' : ', sumber belum diketahui';
  let title;
  if (tx.type === 'pemasukan') {
    title = (en ? 'Income' : 'Pemasukan') + amount + (from ? (en ? ' into ' : ' ke ') + from : unknown);
  } else if (tx.type === 'pindah') {
    title = (en ? 'Transfer' : 'Pindah dana') + amount +
      (from ? (en ? ' from ' : ' dari ') + from : '') + (to ? (en ? ' to ' : ' ke ') + to : '');
    if (!from && !to) title += unknown;
  } else {
    title = (en ? 'Expense' : 'Pengeluaran') + amount + (from ? (en ? ' from ' : ' dari ') + from : unknown);
  }
  const details = [categoryName_(tx, settings), tx.merchant || tx.note].filter(function (v) { return v; }).join(', ');
  const lines = [];
  if (tx.source === 'autodebit') lines.push(en ? 'Autodebit from your reminder' : 'Autodebit dari pengingat');
  if (details) lines.push(details);
  if (show && tx.toAmount) lines.push((en ? 'Received ' : 'Diterima ') + formatMoney_(tx.toAmount, tx.toCurrency));
  if (tx.fee) lines.push(show ? (en ? 'Fee ' : 'Biaya ') + formatMoney_(tx.fee, tx.currency) : (en ? 'Includes a fee' : 'Ada biaya'));
  if (tx.type === 'pindah' && (!from || !to) && (from || to)) {
    lines.push(!from ? (en ? 'Origin unknown' : 'Asal belum diketahui') : (en ? 'Destination unknown' : 'Tujuan belum diketahui'));
  }
  if (!tx.amount) lines.push(en ? 'Amount not filled in yet' : 'Nominal belum diisi');
  lines.push(tx.review
    ? (en ? 'Needs a check. Tap to fix it.' : 'Perlu dicek. Ketuk untuk memperbaiki.')
    : (en ? 'Tap to review.' : 'Ketuk untuk meninjau.'));
  return { t: 'tx', title: title.slice(0, 120), body: lines.join('\n').slice(0, 300), tag: 'arus-tx-' + tx.id, url: './#riwayat/' + tx.id };
}

function txSummaryMessage_(list, settings) {
  const en = settings.lang === 'en';
  const lines = [];
  if (settings.notify.txAmount !== false) {
    [['pengeluaran', en ? 'Expense ' : 'Pengeluaran '], ['pemasukan', en ? 'Income ' : 'Pemasukan '], ['pindah', en ? 'Transfers ' : 'Pindah dana ']]
      .forEach(function (pair) {
        /* Tiap mata uang dijumlah sendiri. */
        const totals = {};
        list.forEach(function (t) {
          if (t.type !== pair[0]) return;
          const code = t.currency || 'IDR';
          totals[code] = (totals[code] || 0) + t.amount;
        });
        const parts = Object.keys(totals).map(function (code) { return formatMoney_(totals[code], code); });
        if (parts.length) lines.push(pair[1] + parts.join(', '));
      });
  }
  lines.push(en ? 'Tap to review.' : 'Ketuk untuk meninjau.');
  return {
    t: 'tx', title: list.length + (en ? ' new transactions recorded' : ' transaksi baru dicatat'),
    body: lines.join('\n'), tag: 'arus-tx-ringkas', url: './#riwayat'
  };
}

/**
 * Mengirim push untuk transaksi yang baru dicatat. "auto" = dari notifikasi
 * bank. Kegagalan push tidak boleh menggagalkan penyimpanan.
 */
function pushTransactions_(list, auto) {
  try {
    if (!list || !list.length) return null;
    const settings = getSettings_();
    const mode = settings.notify.txPush;
    if (mode === 'off' || (mode === 'auto' && !auto)) return null;
    if (!getSubscriptions_().length) return null;
    const messages = list.length > MAX_TX_PUSH
      ? [txSummaryMessage_(list, settings)]
      : list.map(function (tx) { return txMessage_(tx, settings); });
    const out = sendMessages_(messages);
    return { ok: out.ok, failed: out.failed };
  } catch (err) {
    console.error(err);
    devNote_('push', err.message || err);
    return null;
  }
}

/** Contoh untuk tombol "Kirim notifikasi tes". */
function txSampleMessage_(settings) {
  const en = settings.lang === 'en';
  const show = settings.notify.txAmount !== false;
  return {
    t: 'tx',
    title: (en ? 'Example: Expense' : 'Contoh: Pengeluaran') + (show ? ' IDR 25.000' : '') + (en ? ' from myBCA' : ' dari myBCA'),
    body: en ? 'Transaction notifications from AROES are working.' : 'Notifikasi transaksi dari AROES sudah berfungsi.',
    tag: 'arus-tx-test', url: './#riwayat'
  };
}

/* ---------------------------------------------------------------
 * Enkripsi isi push: RFC 8291 (ECDH P-256, HKDF, AES-128-GCM)
 * --------------------------------------------------------------- */

/** "fixed" hanya dipakai untuk pengujian dengan contoh resmi dari RFC. */
function encryptPush_(plain, p256dh, auth, fixed) {
  const curve = p256_();
  const uaPublic = fromBase64Url_(p256dh);
  const point = decodePoint_(uaPublic, curve);
  const asPrivate = fixed ? fixed.privateKey : randomScalar_(curve);
  const asPublic = encodePoint_(scalarMultiply_(asPrivate, curve.g, curve));
  const shared = bigToBytes_(scalarMultiply_(asPrivate, point, curve).x, 32);
  const salt = fixed ? fixed.salt : randomBytes_(16);
  const ikm = hmac_(hmac_(fromBase64Url_(auth), shared), utf8_('WebPush: info\u0000').concat(uaPublic, asPublic, [1]));
  const prk = hmac_(salt, ikm);
  const key = hmac_(prk, utf8_('Content-Encoding: aes128gcm\u0000').concat([1])).slice(0, 16);
  const nonce = hmac_(prk, utf8_('Content-Encoding: nonce\u0000').concat([1])).slice(0, 12);
  const sealed = aesGcmEncrypt_(key, nonce, plain.concat([2]));
  return salt.concat([0, 0, 16, 0], [asPublic.length], asPublic, sealed);
}

function encodePoint_(point) {
  return [4].concat(bigToBytes_(point.x, 32), bigToBytes_(point.y, 32));
}

function decodePoint_(bytes, curve) {
  if (bytes.length !== 65 || bytes[0] !== 4) fail_('invalid_push_key');
  const x = bytesToBig_(bytes.slice(1, 33));
  const y = bytesToBig_(bytes.slice(33));
  const b = BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b');
  if (x >= curve.p || y >= curve.p || mod_(y * y - (x * x * x - BigInt(3) * x + b), curve.p) !== BigInt(0)) fail_('invalid_push_key');
  return { x: x, y: y };
}

function randomBytes_(length) {
  let out = [];
  while (out.length < length) out = out.concat(sha256_(utf8_(Utilities.getUuid() + Utilities.getUuid() + Date.now() + ':' + out.length)));
  return out.slice(0, length);
}

function randomScalar_(curve) {
  return (bytesToBig_(randomBytes_(32)) % (curve.n - BigInt(1))) + BigInt(1);
}

let aesSbox_cache_ = null;

function aesSbox_() {
  if (aesSbox_cache_) return aesSbox_cache_;
  const box = new Array(256);
  const rotate = function (v, n) { return ((v << n) | (v >>> (8 - n))) & 255; };
  let p = 1;
  let q = 1;
  do {
    p = (p ^ (p << 1) ^ (p & 128 ? 27 : 0)) & 255;
    q ^= q << 1;
    q ^= q << 2;
    q ^= q << 4;
    q &= 255;
    if (q & 128) q ^= 9;
    box[p] = q ^ rotate(q, 1) ^ rotate(q, 2) ^ rotate(q, 3) ^ rotate(q, 4) ^ 99;
  } while (p !== 1);
  box[0] = 99;
  aesSbox_cache_ = box;
  return box;
}

function xtime_(v) { return ((v << 1) ^ (v & 128 ? 27 : 0)) & 255; }

function aesExpandKey_(key) {
  const box = aesSbox_();
  const w = key.slice();
  let rcon = 1;
  for (let i = 16; i < 176; i += 4) {
    let t = w.slice(i - 4, i);
    if (i % 16 === 0) {
      t = [box[t[1]] ^ rcon, box[t[2]], box[t[3]], box[t[0]]];
      rcon = xtime_(rcon);
    }
    for (let j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]);
  }
  return w;
}

function aesBlock_(w, input) {
  const box = aesSbox_();
  let state = input.map(function (b, i) { return b ^ w[i]; });
  for (let round = 1; round <= 10; round++) {
    const t = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) t[c * 4 + r] = box[state[((c + r) % 4) * 4 + r]];
    if (round < 10) {
      for (let c = 0; c < 4; c++) {
        const a = t.slice(c * 4, c * 4 + 4);
        const all = a[0] ^ a[1] ^ a[2] ^ a[3];
        for (let r = 0; r < 4; r++) t[c * 4 + r] = a[r] ^ all ^ xtime_(a[r] ^ a[(r + 1) % 4]);
      }
    }
    state = t.map(function (b, i) { return b ^ w[round * 16 + i]; });
  }
  return state;
}

/* Perkalian di GF(2^128) untuk GHASH (NIST SP 800-38D). */
function gfMultiply_(x, y) {
  const reduction = BigInt('0xe1000000000000000000000000000000');
  let z = BigInt(0);
  let v = y;
  for (let i = 127; i >= 0; i--) {
    if ((x >> BigInt(i)) & BigInt(1)) z ^= v;
    v = (v & BigInt(1)) ? (v >> BigInt(1)) ^ reduction : v >> BigInt(1);
  }
  return z;
}

/** AES-128-GCM tanpa data tambahan. Hasil: teks sandi diikuti tag 16 byte. */
function aesGcmEncrypt_(key, nonce, plain) {
  const w = aesExpandKey_(key);
  const h = bytesToBig_(aesBlock_(w, filled_(16, 0)));
  const keystream = function (n) { return aesBlock_(w, nonce.concat([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])); };
  const cipher = [];
  for (let i = 0; i < plain.length; i += 16) {
    const stream = keystream(i / 16 + 2);
    for (let j = 0; j < 16 && i + j < plain.length; j++) cipher.push(plain[i + j] ^ stream[j]);
  }
  let hash = BigInt(0);
  for (let i = 0; i < cipher.length; i += 16) {
    const block = cipher.slice(i, i + 16);
    while (block.length < 16) block.push(0);
    hash = gfMultiply_(hash ^ bytesToBig_(block), h);
  }
  hash = gfMultiply_(hash ^ BigInt(cipher.length * 8), h);
  const mask = keystream(1);
  return cipher.concat(bigToBytes_(hash, 16).map(function (b, i) { return b ^ mask[i]; }));
}

/** Header "Authorization" sesuai standar VAPID (RFC 8292). */
function vapidAuth_(endpoint) {
  const match = /^(https:\/\/[^\/?#]+)/.exec(endpoint);
  if (!match) fail_('invalid_endpoint');
  const origin = match[1];
  const cache = CacheService.getScriptCache();
  const cacheKey = 'vapid_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, origin));
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  ensureVapidKeys_();
  const header = base64Url_(utf8_(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = base64Url_(utf8_(JSON.stringify({
    aud: origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: 'mailto:' + (ownerEmail_() || 'owner@example.com')
  })));
  const signature = ecdsaSign_(utf8_(header + '.' + claims), hexToBig_(prop_('VAPID_PRIVATE')));
  const value = 'vapid t=' + header + '.' + claims + '.' + base64Url_(signature) + ', k=' + prop_('VAPID_PUBLIC');
  /* Apple meminta token tidak diperbarui lebih dari sekali per jam. */
  cache.put(cacheKey, value, 21600);
  return value;
}

function ensureVapidKeys_() {
  if (prop_('VAPID_PRIVATE') && prop_('VAPID_PUBLIC')) return;
  const curve = p256_();
  const seed = utf8_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Date.now());
  const d = (bytesToBig_(sha256_(seed)) % (curve.n - BigInt(1))) + BigInt(1);
  const point = scalarMultiply_(d, curve.g, curve);
  const publicKey = [4].concat(bigToBytes_(point.x, 32), bigToBytes_(point.y, 32));
  setProp_('VAPID_PRIVATE', d.toString(16));
  setProp_('VAPID_PUBLIC', base64Url_(publicKey));
}

/* ---------------------------------------------------------------
 * Tanda tangan ECDSA P-256 (ES256), nonce deterministik RFC 6979
 * --------------------------------------------------------------- */

function p256_() {
  return {
    p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
    n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
    g: {
      x: BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
      y: BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')
    }
  };
}

function mod_(a, m) {
  const r = a % m;
  return r < BigInt(0) ? r + m : r;
}

function modInverse_(a, m) {
  let r0 = m, r1 = mod_(a, m);
  let t0 = BigInt(0), t1 = BigInt(1);
  while (r1 !== BigInt(0)) {
    const q = r0 / r1;
    const r2 = r0 - q * r1; r0 = r1; r1 = r2;
    const t2 = t0 - q * t1; t0 = t1; t1 = t2;
  }
  return mod_(t0, m);
}

/* Penjumlahan titik pada kurva y^2 = x^3 - 3x + b; null = titik tak hingga. */
function pointAdd_(a, b, curve) {
  if (a === null) return b;
  if (b === null) return a;
  const p = curve.p;
  let slope;
  if (a.x === b.x) {
    if (mod_(a.y + b.y, p) === BigInt(0)) return null;
    slope = mod_((BigInt(3) * a.x * a.x - BigInt(3)) * modInverse_(BigInt(2) * a.y, p), p);
  } else {
    slope = mod_((b.y - a.y) * modInverse_(b.x - a.x, p), p);
  }
  const x = mod_(slope * slope - a.x - b.x, p);
  return { x: x, y: mod_(slope * (a.x - x) - a.y, p) };
}

function scalarMultiply_(k, point, curve) {
  let result = null;
  let addend = point;
  let n = k;
  while (n > BigInt(0)) {
    if ((n & BigInt(1)) === BigInt(1)) result = pointAdd_(result, addend, curve);
    addend = pointAdd_(addend, addend, curve);
    n >>= BigInt(1);
  }
  return result;
}

function ecdsaSign_(message, privateKey) {
  const curve = p256_();
  const digest = sha256_(message);
  const z = bytesToBig_(digest);
  const x = bigToBytes_(privateKey, 32);
  const h = bigToBytes_(z % curve.n, 32);
  let v = filled_(32, 1);
  let k = filled_(32, 0);
  k = hmac_(k, v.concat([0], x, h));
  v = hmac_(k, v);
  k = hmac_(k, v.concat([1], x, h));
  v = hmac_(k, v);
  for (let attempt = 0; attempt < 50; attempt++) {
    v = hmac_(k, v);
    const nonce = bytesToBig_(v);
    if (nonce > BigInt(0) && nonce < curve.n) {
      const r = mod_(scalarMultiply_(nonce, curve.g, curve).x, curve.n);
      if (r !== BigInt(0)) {
        const s = mod_(modInverse_(nonce, curve.n) * (z + r * privateKey), curve.n);
        if (s !== BigInt(0)) return bigToBytes_(r, 32).concat(bigToBytes_(s, 32));
      }
    }
    k = hmac_(k, v.concat([0]));
    v = hmac_(k, v);
  }
  fail_('sign_failed');
}

/* ---------- Konversi byte ---------- */

function toSigned_(bytes) { return bytes.map(function (b) { return b > 127 ? b - 256 : b; }); }
function toUnsigned_(bytes) { return bytes.map(function (b) { return b & 255; }); }
function utf8_(text) { return toUnsigned_(Utilities.newBlob(text).getBytes()); }
function sha256_(bytes) { return toUnsigned_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, toSigned_(bytes))); }
function hmac_(key, data) { return toUnsigned_(Utilities.computeHmacSha256Signature(toSigned_(data), toSigned_(key))); }
function base64Url_(bytes) { return Utilities.base64EncodeWebSafe(toSigned_(bytes)).replace(/=+$/, ''); }
function fromBase64Url_(text) { return toUnsigned_(Utilities.base64DecodeWebSafe(text + '==='.slice((text.length + 3) % 4))); }
function filled_(length, value) { const out = []; for (let i = 0; i < length; i++) out.push(value); return out; }
function hexToBig_(hex) { return BigInt('0x' + hex); }
function bytesToBig_(bytes) { return BigInt('0x' + (hex_(bytes) || '0')); }
function bigToBytes_(value, length) {
  let hex = value.toString(16);
  while (hex.length < length * 2) hex = '0' + hex;
  const out = [];
  for (let i = 0; i < length * 2; i += 2) out.push(parseInt(hex.substr(i, 2), 16));
  return out;
}
