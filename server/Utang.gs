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
