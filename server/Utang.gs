/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Utang.gs
 * Fungsi : Utang piutang dengan teman dari tagihan bersama (Shared Bill).
 *          Satu baris per teman per tagihan. Arah "they" = teman berutang
 *          ke kamu, "me" = kamu berutang ke teman.
 * Privasi: hanya nama (ketikan sendiri) dan nominal. Tidak ada kontak.
 * Pelunasan: daftar pembayaran berisi id transaksi pemasukan yang
 *          menandai lunas (payments), jumlah terbayar dihitung dari situ.
 * ===================================================================== */

const DEBT_MAX = 300;
const DEBT_PAYMENTS_MAX = 40;

function debtPayments_(value) {
  let list = value;
  if (typeof list === 'string') {
    try { list = JSON.parse(list || '[]'); } catch (err) { list = []; }
  }
  return (Array.isArray(list) ? list : []).slice(0, DEBT_PAYMENTS_MAX).map(function (p) {
    if (!p || typeof p !== 'object') return null;
    return { txId: p.txId ? id_(p.txId) : '', amount: money_(p.amount, 0, 'invalid_amount'), date: isDate_(p.date) ? p.date : '' };
  }).filter(function (p) { return p; });
}

function validateDebt_(d) {
  if (!d || typeof d !== 'object') fail_('invalid_debt');
  const friend = str_(d.friend, 40);
  if (!friend) fail_('invalid_debt');
  if (d.direction !== 'they' && d.direction !== 'me') fail_('invalid_debt');
  const amount = money_(d.amount, 0, 'invalid_amount');
  if (!(amount > 0)) fail_('invalid_amount');
  const payments = debtPayments_(d.payments);
  const paid = cents_(payments.reduce(function (sum, p) { return sum + p.amount; }, 0));
  return {
    id: id_(d.id), billId: id_(d.billId), txId: d.txId ? id_(d.txId) : '',
    title: str_(d.title, 80), date: isDate_(d.date) ? d.date : today_(),
    friend: friend, direction: d.direction, amount: amount, paid: paid,
    payments: JSON.stringify(payments), currency: currencyCode_(d.currency || 'IDR'),
    status: paid >= amount ? 'paid' : 'open',
    createdAt: str_(d.createdAt, 40) || nowIso_(), updatedAt: nowIso_()
  };
}

function publicDebt_(row) {
  const d = stripRow_(row);
  d.amount = Number(d.amount) || 0;
  d.paid = Number(d.paid) || 0;
  d.payments = debtPayments_(d.payments);
  return d;
}

function debtAdd_(d) {
  const debt = validateDebt_(d);
  if (findRowById_(SHEETS.debts, debt.id)) return;
  if (readAll_(SHEETS.debts).length >= DEBT_MAX) fail_('too_many_debts');
  appendObj_(SHEETS.debts, debt);
}

function debtUpdate_(d) {
  const debt = validateDebt_(d);
  const old = findRowById_(SHEETS.debts, debt.id);
  if (!old) fail_('not_found');
  debt.createdAt = old.createdAt || debt.createdAt;
  writeRow_(SHEETS.debts, old._row, debt);
}

function debtDelete_(id) {
  const old = findRowById_(SHEETS.debts, id_(id));
  if (!old) return;
  trash_('utang', old);
  sheet_(SHEETS.debts).deleteRow(old._row);
}

/* Transaksi dihapus: utang dari transaksi itu ikut hilang, dan pembayaran
   yang memakai transaksi itu dibatalkan (utang dibuka lagi). */
function debtsAfterTxDelete_(txId) {
  const rows = readAll_(SHEETS.debts);
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (row.txId === txId) {
      trash_('utang', row);
      sheet_(SHEETS.debts).deleteRow(row._row);
      continue;
    }
    const payments = debtPayments_(row.payments);
    const left = payments.filter(function (p) { return p.txId !== txId; });
    if (left.length !== payments.length) {
      const next = publicDebt_(row);
      next.payments = left;
      debtUpdate_(next);
    }
  }
}


/* ---------------------------------------------------------------
 * Split Bill yang dibagikan lewat tautan
 *
 * Halaman publik hanya boleh dua hal: melihat siapa yang sudah menandai bayar
 * (splitView) dan menandai bayar (splitPay). Keduanya butuh id tagihan dan
 * kode acak tagihan itu. Menandai bayar tidak mengubah utang apa pun: pemilik
 * yang memutuskan lewat Utang Teman.
 * --------------------------------------------------------------- */

const SHARE_MAX = 200;
const SHARE_MEMBERS_MAX = 20;
const SHARE_HOURLY_LIMIT = 60;

function jsonOf_(value, fallback) {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(String(value || '')) || fallback; } catch (err) { return fallback; }
}

function publicShare_(row) {
  return {
    id: row.id, token: row.token, title: row.title, currency: row.currency,
    members: jsonOf_(row.members, []), claims: jsonOf_(row.claims, {}), createdAt: row.createdAt
  };
}

/** Dari aplikasi (sudah masuk): mendaftarkan atau memperbarui tagihan yang dibagikan. */
function splitShare_(op) {
  const id = id_(op.billId);
  const token = String(op.token || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) fail_('invalid_share');
  const members = (Array.isArray(op.members) ? op.members : []).slice(0, SHARE_MEMBERS_MAX).map(function (m) {
    return { id: str_(m && m.id, 12), name: str_(m && m.name, 40) };
  }).filter(function (m) { return m.id && m.name; });
  if (!members.length) fail_('invalid_share');
  const old = findRowById_(SHEETS.shares, id);
  const row = {
    id: id, token: old ? old.token : token, title: str_(op.title, 60), currency: str_(op.currency, 5) || 'IDR',
    members: JSON.stringify(members), claims: old ? old.claims : '{}', createdAt: old ? old.createdAt : nowIso_()
  };
  if (old) writeRow_(SHEETS.shares, old._row, row);
  else {
    if (readAll_(SHEETS.shares).length >= SHARE_MAX) fail_('too_many_shares');
    appendObj_(SHEETS.shares, row);
  }
}

function splitClaimClear_(op) {
  const old = findRowById_(SHEETS.shares, id_(op.billId));
  if (!old) return;
  const claims = jsonOf_(old.claims, {});
  delete claims[str_(op.member, 12)];
  old.claims = JSON.stringify(claims);
  writeRow_(SHEETS.shares, old._row, old);
}

/** Batas permintaan per jam untuk dua aksi publik, supaya tautan yang bocor tidak bisa dipakai membanjiri. */
function shareRateOk_() {
  const cache = CacheService.getScriptCache();
  const key = 'split_rate_' + Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHH');
  const n = Number(cache.get(key) || 0);
  if (n >= SHARE_HOURLY_LIMIT) return false;
  cache.put(key, String(n + 1), 3700);
  return true;
}

/** Mengembalikan baris tagihan hanya bila id dan kodenya cocok; selain itu null, tanpa membedakan sebabnya. */
function shareFor_(body) {
  const id = String(body.bill || '');
  const token = String(body.code || '');
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id) || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const row = findRowById_(SHEETS.shares, id);
  if (!row || String(row.token) !== token) return null;
  return row;
}

function splitView_(body) {
  if (!shareRateOk_()) return { ok: false, error: 'busy' };
  const row = shareFor_(body);
  if (!row) return { ok: false, error: 'not_found' };
  return { ok: true, paid: Object.keys(jsonOf_(row.claims, {})) };
}

function splitPay_(body) {
  if (!shareRateOk_()) return { ok: false, error: 'busy' };
  return withLock_(function () {
    const row = shareFor_(body);
    if (!row) return { ok: false, error: 'not_found' };
    const member = String(body.member || '');
    const people = jsonOf_(row.members, []);
    const who = people.filter(function (m) { return m.id === member; })[0];
    if (!who) return { ok: false, error: 'not_found' };
    const claims = jsonOf_(row.claims, {});
    if (claims[member]) return { ok: true, already: true };
    claims[member] = nowIso_();
    row.claims = JSON.stringify(claims);
    writeRow_(SHEETS.shares, row._row, row);
    inboxAppend_({ id: ('n_split_' + row.id + '_' + member).slice(0, 80), at: nowIso_(), kind: 'split', ref: row.id, detail: member, due: '', read: false });
    inboxTrim_();
    notifyShareClaim_(who.name, row.title);
    return { ok: true };
  });
}

/* Tanpa nominal: aman di layar kunci. Nama dan judul berasal dari catatanmu sendiri, bukan dari kiriman halaman. */
function notifyShareClaim_(name, title) {
  try {
    if (!getSubscriptions_().length) return;
    const en = getSettings_().lang === 'en';
    sendMessages_([{
      t: 'tx', title: en ? 'Split Bill' : 'Split Bill',
      body: en ? name + ' marked ' + title + ' as paid. Tap to confirm.' : name + ' menandai ' + title + ' sudah dibayar. Ketuk untuk konfirmasi.',
      tag: 'arus-split-' + title, url: './#notif'
    }]);
  } catch (err) {
    console.error(err);
    devNote_('push', err.message || err);
  }
}
