/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Kurs.gs
 * Fungsi : Daftar mata uang, aturan mata uang tiap transaksi, penggantian
 *          mata uang sumber dana, dan kurs harian untuk perkiraan.
 *
 * Kurs diambil dari ExchangeRate-API (https://www.exchangerate-api.com).
 * Yang dikirim hanya permintaan daftar kurs; tidak ada datamu yang ikut.
 * Nominal yang tercatat tidak pernah dikonversi.
 * ===================================================================== */

/* Harus sama dengan daftar di util.js. */
const CURRENCY_CODES = ['IDR', 'SGD', 'MYR', 'THB', 'PHP', 'VND', 'BND', 'KHR', 'LAK', 'MMK',
  'USD', 'EUR', 'GBP', 'CHF', 'AUD', 'NZD', 'CAD',
  'JPY', 'CNY', 'HKD', 'TWD', 'KRW', 'MOP', 'INR', 'PKR', 'BDT', 'LKR', 'NPR',
  'SAR', 'AED', 'QAR', 'KWD', 'TRY'];

const RATE_URL = 'https://open.er-api.com/v6/latest/USD';
const RATE_HOURS = 20;

function currencyCode_(value) {
  const code = String(value || '').toUpperCase();
  if (CURRENCY_CODES.indexOf(code) < 0) fail_('invalid_currency');
  return code;
}

/** 45000.5, "IDR" menjadi "IDR 45.000,50". */
function formatMoney_(n, currency) {
  const total = Math.round(Math.abs(Number(n) || 0) * 100);
  const sen = total % 100;
  return (n < 0 && total ? '-' : '') + (currency || 'IDR') + ' ' +
    String((total - sen) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (sen ? ',' + ('0' + sen).slice(-2) : '');
}

/** id sumber dana -> mata uangnya. Talangan teman tidak punya sendiri. */
function accountCurrencies_(settings) {
  const map = {};
  (settings || getSettings_()).accounts.forEach(function (a) { map[a.id] = a.currency || 'IDR'; });
  return map;
}

/**
 * Menentukan mata uang satu transaksi. Sumber dana yang menentukan. Catatan
 * yang tidak cocok (misalnya dari HP yang belum sinkron) tetap disimpan apa
 * adanya, tetapi dilepas dari sumbernya dan ditandai Perlu dicek, supaya
 * angkanya tidak terbaca sebagai mata uang lain.
 */
function fitCurrency_(input, old, tx) {
  const map = accountCurrencies_();
  const own = function (id) { return id && id !== 'talangan' ? map[id] || 'IDR' : ''; };
  let currency = input.currency ? currencyCode_(input.currency) : old ? old.currency || 'IDR' : '';
  if (!currency) currency = own(tx.account) || own(tx.toAccount) || 'IDR';
  if (own(tx.account) && own(tx.account) !== currency) {
    tx.account = '';
    tx.review = true;
  }
  tx.currency = currency;
  tx.toAmount = 0;
  tx.toCurrency = '';
  if (tx.type !== 'pindah') return;

  /* Pindah dana beda mata uang membawa nominal yang diterima tujuan. */
  const raw = input.toAmount === undefined && old ? old.toAmount : input.toAmount;
  const received = raw ? money_(raw, 0.01, 'invalid_amount') : 0;
  const stated = input.toCurrency ? currencyCode_(input.toCurrency) : old && old.toCurrency ? old.toCurrency : '';
  const target = own(tx.toAccount) || (tx.toAccount === 'talangan' ? currency : received && stated ? stated : currency);
  if (target !== currency && (!received || (input.toCurrency && stated !== target))) {
    tx.toAccount = '';
    tx.review = true;
    return;
  }
  if (received && (target !== currency || received !== tx.amount)) {
    tx.toAmount = received;
    tx.toCurrency = target;
  }
}

/** Satu transaksi setelah mata uang sumber "id" diganti. Sama dengan di aplikasi. */
function relabeled_(tx, id, code) {
  if (tx.type !== 'pindah') return { currency: code, toAmount: 0, toCurrency: '' };
  const own = function (side) { return !!side && side !== 'talangan'; };
  const got = tx.toAmount > 0 ? tx.toAmount : tx.amount;
  let from = tx.currency || 'IDR';
  let to = tx.toAmount > 0 && tx.toCurrency ? tx.toCurrency : from;
  if (tx.account === id) {
    from = code;
    if (!own(tx.toAccount) && !tx.toAmount) to = code;
  } else {
    to = code;
    if (!own(tx.account) && !tx.toAmount) from = code;
  }
  if (tx.toAccount === 'talangan') to = from;
  const separate = to !== from || got !== tx.amount;
  return { currency: from, toAmount: separate ? got : 0, toCurrency: separate ? to : '' };
}

/**
 * Mata uang sumber dana diganti: angka tidak berubah, kode semua catatannya
 * ikut berganti.
 */
function relabelAccount_(id, code) {
  const moved = {};
  const rows = readAll_(SHEETS.tx).filter(function (t) {
    return t.account === id || (t.type === 'pindah' && t.toAccount === id);
  });
  rows.forEach(function (t) {
    Object.assign(t, relabeled_(t, id, code));
    moved[t.id] = t.currency;
  });
  writeColumns_(SHEETS.tx, rows, ['currency', 'toAmount', 'toCurrency']);
  const log = readAll_(SHEETS.reminderLog).filter(function (x) { return moved[x.txId]; });
  log.forEach(function (x) { x.currency = moved[x.txId]; });
  writeColumns_(SHEETS.reminderLog, log, ['currency']);
}

/* ---------------------------------------------------------------
 * Kurs: disimpan sebagai "1 unit = sekian IDR"
 * --------------------------------------------------------------- */

function readRates_() {
  try { return JSON.parse(prop_('KURS') || '{}') || {}; } catch (e) { return {}; }
}

function publicRates_() {
  const state = readRates_();
  return { idr: state.idr || {}, updatedAt: state.updatedAt || '', error: state.error || '' };
}

function usesOtherCurrency_() {
  const other = function (code) { return !!code && code !== 'IDR'; };
  const settings = getSettings_();
  if (other(settings.currency) || settings.accounts.some(function (a) { return other(a.currency); })) return true;
  return readAll_(SHEETS.reminders).some(function (r) { return r.estCost && other(r.currency); });
}

/**
 * Mengambil kurs paling sering sekali per RATE_HOURS jam (setelah gagal:
 * sejam). "force" dari tombol di aplikasi, paling cepat semenit sekali.
 * Kegagalan tidak boleh mengganggu penyimpanan.
 */
function refreshRates_(force) {
  const state = readRates_();
  const now = Date.now();
  const wait = force ? 60000 : (state.error || !state.idr ? 1 : RATE_HOURS) * 3600000;
  if (state.tried && now - state.tried < wait) return state;
  state.tried = now;
  try {
    const response = UrlFetchApp.fetch(RATE_URL, { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) throw new Error('HTTP ' + response.getResponseCode());
    const data = JSON.parse(response.getContentText());
    if (!data || data.result !== 'success' || !data.rates || !(data.rates.IDR > 0)) throw new Error('bad_data');
    const idr = {};
    CURRENCY_CODES.forEach(function (code) {
      if (code !== 'IDR' && data.rates[code] > 0) idr[code] = Number((data.rates.IDR / data.rates[code]).toPrecision(8));
    });
    state.idr = idr;
    state.updatedAt = new Date((data.time_last_update_unix || now / 1000) * 1000).toISOString();
    state.error = '';
  } catch (err) {
    console.error(err);
    state.error = String((err && err.message) || err).slice(0, 120);
  }
  setProp_('KURS', JSON.stringify(state));
  return state;
}

/* ---------------------------------------------------------------
 * Negara tempat berada (hanya bila dinyalakan di aplikasi)
 * --------------------------------------------------------------- */

/**
 * Koordinat sudah dibulatkan oleh aplikasi dan dibulatkan lagi di sini.
 * Dipakai sekali untuk menanya layanan peta Google, tidak disimpan.
 */
function handleGeo_(body) {
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (body.lat === undefined || body.lng === undefined || !isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) fail_('invalid_location');
  const found = Maps.newGeocoder().reverseGeocode(Math.round(lat * 10) / 10, Math.round(lng * 10) / 10);
  if (!found || found.status === 'OVER_QUERY_LIMIT' || found.status === 'REQUEST_DENIED') fail_('geo_unavailable');
  let country = '';
  (found.results || []).some(function (r) {
    return (r.address_components || []).some(function (c) {
      if ((c.types || []).indexOf('country') < 0 || !/^[A-Z]{2}$/.test(c.short_name)) return false;
      country = c.short_name;
      return true;
    });
  });
  if (!country) fail_('geo_unavailable');
  return { ok: true, country: country };
}
