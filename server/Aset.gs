/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Aset.gs
 * Fungsi : Aset (saham, kripto, reksa dana, emas, obligasi) yang terpisah
 *          dari dana uang, daftar pantauan, dan harga pasar.
 * Harga  : saham dari fungsi GOOGLEFINANCE di Google Sheet (tertunda
 *          sampai sekitar 20 menit, tidak semua saham tersedia), kripto
 *          dari API publik Indodax (dalam rupiah). Reksa dana, emas, dan
 *          obligasi tidak punya sumber gratis yang resmi: harganya diisi
 *          sendiri di aplikasi.
 * Riwayat: nilai aset dicatat sekali sehari ke sheet "Riwayat Aset" untuk
 *          grafik naik-turun. Dimulai sejak versi 1.3.0 dipasang.
 * Privasi: yang dikirim keluar hanya kode saham ke Google. Daftar kripto
 *          tidak dikirim ke mana pun: seluruh harga diambil lalu disaring.
 * ===================================================================== */

const ASSET_KINDS = ['saham', 'kripto', 'reksadana', 'emas', 'obligasi', 'lainnya'];
const MARKET_KINDS = ['saham', 'kripto'];
const MARKET_SHEET = 'Harga Pasar';
const INDODAX_URL = 'https://indodax.com/api/summaries';
/* Susunan kolom sheet Aset ada di Code.gs. */

/* Saham: "BBCA" (Bursa Efek Indonesia) atau dengan bursa, "NASDAQ:AAPL".
   Kripto: "btc". Pola ketat karena kode saham masuk ke dalam rumus. */
function marketSymbol_(kind, value) {
  const text = str_(value, 24);
  if (kind === 'saham') {
    const up = text.toUpperCase().replace(/^IDX:/, '');
    return /^([A-Z]{2,12}:)?[A-Z0-9][A-Z0-9.\-]{0,11}$/.test(up) ? up : '';
  }
  if (kind === 'kripto') {
    const low = text.toLowerCase();
    return /^[a-z0-9]{2,12}$/.test(low) ? low : '';
  }
  return text.replace(/[^A-Za-z0-9 .:\-]/g, '').toUpperCase();
}

function cleanWatchlist_(list) {
  const seen = {};
  return (Array.isArray(list) ? list : []).map(function (w) {
    if (!w || MARKET_KINDS.indexOf(w.kind) < 0 || !/^w_[a-z0-9]{4,20}$/.test(w.id || '')) return null;
    const symbol = marketSymbol_(w.kind, w.symbol);
    if (!symbol || seen[w.kind + symbol]) return null;
    seen[w.kind + symbol] = true;
    return { id: w.id, kind: w.kind, symbol: symbol };
  }).filter(function (w) { return w; }).slice(0, 20);
}

/* Jumlah dan harga boleh banyak desimal (kripto), jadi disimpan sebagai teks. */
function quantity_(value, min, code) {
  const n = Number(value);
  if (typeof value === 'boolean' || value === '' || value === null || !isFinite(n) || n < min || n > 1e15) fail_(code);
  return n;
}

function validateAsset_(a) {
  if (!a || typeof a !== 'object') fail_('invalid_asset');
  /* "k_..." = jenis buatan sendiri (lihat Pengaturan). */
  if (ASSET_KINDS.indexOf(a.kind) < 0 && !/^k_[a-z0-9]{4,20}$/.test(a.kind)) fail_('invalid_asset');
  const symbol = a.symbol ? marketSymbol_(a.kind, a.symbol) : '';
  if (a.symbol && MARKET_KINDS.indexOf(a.kind) >= 0 && !symbol) fail_('invalid_symbol');
  const name = str_(a.name, 60);
  if (!name && !symbol) fail_('invalid_asset');
  const qty = quantity_(a.qty, 0, 'invalid_quantity');
  if (!(qty > 0)) fail_('invalid_quantity');
  const priceAt = str_(a.priceAt, 40);
  return {
    id: id_(a.id), kind: a.kind, symbol: symbol, name: name, qty: String(qty),
    avgPrice: String(quantity_(a.avgPrice || 0, 0, 'invalid_amount')),
    price: String(quantity_(a.price || 0, 0, 'invalid_amount')),
    priceAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(priceAt) ? priceAt : '',
    currency: currencyCode_(a.currency || 'IDR'),
    note: str_(a.note, 200),
    createdAt: str_(a.createdAt, 40) || nowIso_(),
    updatedAt: nowIso_()
  };
}

function publicAsset_(row) {
  const a = stripRow_(row);
  a.qty = Number(a.qty) || 0;
  a.avgPrice = Number(a.avgPrice) || 0;
  a.price = Number(a.price) || 0;
  return a;
}

function assetAdd_(a) {
  const asset = validateAsset_(a);
  if (findRowById_(SHEETS.assets, asset.id)) return;
  if (readAll_(SHEETS.assets).length >= 200) fail_('too_many_assets');
  appendObj_(SHEETS.assets, asset);
  markAssetsChanged_();
}

function assetUpdate_(a) {
  const asset = validateAsset_(a);
  const old = findRowById_(SHEETS.assets, asset.id);
  if (!old) fail_('not_found');
  asset.createdAt = old.createdAt || asset.createdAt;
  writeRow_(SHEETS.assets, old._row, asset);
  markAssetsChanged_();
}

function assetDelete_(id) {
  const old = findRowById_(SHEETS.assets, id_(id));
  if (!old) return;
  trash_('aset', old);
  sheet_(SHEETS.assets).deleteRow(old._row);
  markAssetsChanged_();
}

/* ---------------------------------------------------------------
 * Harga pasar
 * --------------------------------------------------------------- */

function handleMarket_(body) {
  const wanted = { saham: [], kripto: [] };
  (Array.isArray(body.items) ? body.items.slice(0, 60) : []).forEach(function (item) {
    if (!item || MARKET_KINDS.indexOf(item.kind) < 0) return;
    const symbol = marketSymbol_(item.kind, item.symbol);
    if (symbol && wanted[item.kind].indexOf(symbol) < 0 && wanted[item.kind].length < 30) wanted[item.kind].push(symbol);
  });
  const quotes = {};
  const errors = {};
  [['saham', stockQuotes_, 300], ['kripto', cryptoQuotes_, 60]].forEach(function (source) {
    const kind = source[0];
    if (!wanted[kind].length) return;
    try {
      const found = cachedQuotes_(kind, wanted[kind], source[1], source[2], !!body.force);
      Object.keys(found).forEach(function (symbol) { quotes[kind + ':' + symbol] = found[symbol]; });
    } catch (err) {
      console.error(err);
      devNote_('market', kind + ': ' + (err.message || err));
      errors[kind] = err.code || 'market_failed';
    }
  });
  return { ok: true, quotes: quotes, errors: errors, at: nowIso_() };
}

function cachedQuotes_(kind, symbols, fetcher, seconds, force) {
  const cache = CacheService.getScriptCache();
  const found = {};
  const missing = symbols.filter(function (symbol) {
    const hit = force ? null : cache.get('harga:' + kind + ':' + symbol);
    if (!hit) return true;
    found[symbol] = JSON.parse(hit);
    return false;
  });
  if (missing.length) {
    const fresh = fetcher(missing);
    Object.keys(fresh).forEach(function (symbol) {
      found[symbol] = fresh[symbol];
      cache.put('harga:' + kind + ':' + symbol, JSON.stringify(fresh[symbol]), seconds);
    });
  }
  return found;
}

function cryptoQuotes_(symbols) {
  const response = UrlFetchApp.fetch(INDODAX_URL, { muteHttpExceptions: true });
  if (response.getResponseCode() !== 200) fail_('market_failed');
  const data = JSON.parse(response.getContentText());
  const tickers = (data && data.tickers) || {};
  const before = (data && data.prices_24h) || {};
  const out = {};
  symbols.forEach(function (symbol) {
    const t = tickers[symbol + '_idr'];
    const price = t ? Number(t.last) : NaN;
    if (!(price > 0)) return;
    const was = Number(before[symbol + 'idr']);
    out[symbol] = {
      price: price, currency: 'IDR', name: str_(t.name, 40),
      changePct: was > 0 ? Math.round((price - was) / was * 10000) / 100 : null, at: nowIso_()
    };
  });
  return out;
}

/* Rumus ditulis di sheet tersembunyi, ditunggu sebentar, lalu dibaca. */
function stockQuotes_(symbols) {
  return withLock_(function () {
    const ss = getSS_();
    let sh = ss.getSheetByName(MARKET_SHEET);
    if (!sh) {
      sh = ss.insertSheet(MARKET_SHEET);
      sh.hideSheet();
    }
    const attributes = ['price', 'changepct', 'name', 'currency'];
    sh.clearContents();
    sh.getRange(1, 1, symbols.length, attributes.length).setFormulas(symbols.map(function (symbol) {
      const code = symbol.indexOf(':') >= 0 ? symbol : 'IDX:' + symbol;
      return attributes.map(function (a) { return '=IFERROR(GOOGLEFINANCE("' + code + '","' + a + '"),"")'; });
    }));
    let rows = [];
    for (let attempt = 0; attempt < 6; attempt++) {
      SpreadsheetApp.flush();
      rows = sh.getRange(1, 1, symbols.length, attributes.length).getValues();
      const loading = rows.some(function (r) { return r.some(function (v) { return /^(#N\/A|Loading)/i.test(String(v)); }) || r[0] === '' && attempt < 2; });
      if (!loading) break;
      Utilities.sleep(700);
    }
    const out = {};
    symbols.forEach(function (symbol, i) {
      const price = Number(rows[i][0]);
      if (!(price > 0)) return;
      const change = rows[i][1] === '' ? null : Number(rows[i][1]);
      const currency = String(rows[i][3] || 'IDR').toUpperCase();
      out[symbol] = {
        price: price, currency: /^[A-Z]{3}$/.test(currency) ? currency : 'IDR', name: str_(rows[i][2], 60),
        changePct: isFinite(change) ? change : null, at: nowIso_(), delayed: true
      };
    });
    return out;
  });
}

/* ---------------------------------------------------------------
 * Riwayat nilai aset
 * Satu baris per hari. Dicatat pada jalan pertama jadwal hari itu, saat
 * daftar aset berubah, dan sekali lagi setelah jam 21.00 sebagai nilai
 * penutup. Dijalankan oleh jadwal 5 menit yang sudah ada.
 * Isi kolom Data: [id, jenis, kode, nama, jumlah, harga, mata uang harga,
 * modal dalam mata uang harga (atau null), asal harga].
 * --------------------------------------------------------------- */

const HISTORY_DAYS = 1100;
const HISTORY_CLOSE = '21:00';
const HISTORY_RETRY_MS = 3600000;

function markAssetsChanged_() { setProp_('RIWAYAT_UBAH', '1'); }

function historyState_() {
  try { return JSON.parse(prop_('RIWAYAT') || '{}') || {}; } catch (e) { return {}; }
}

function safeRecordAssets_() {
  try {
    recordAssetHistory_(new Date());
  } catch (err) {
    console.error(err);
    devNote_('riwayat', String((err && err.message) || err));
  }
}

function recordAssetHistory_(now) {
  const zone = deviceZone_();
  const today = Utilities.formatDate(now, zone, 'yyyy-MM-dd');
  const closing = Utilities.formatDate(now, zone, 'HH:mm') >= HISTORY_CLOSE;
  const state = historyState_();
  const changed = prop_('RIWAYAT_UBAH') === '1';
  const due = state.date !== today || changed || (closing && !state.closed) ||
    (state.missing && now.getTime() - state.tried >= HISTORY_RETRY_MS);
  if (!due) return false;
  /* Dikosongkan sebelum membaca: perubahan sesudahnya akan menandai lagi. */
  if (changed) setProp_('RIWAYAT_UBAH', '');
  const assets = readAll_(SHEETS.assets).map(publicAsset_);
  const market = historyQuotes_(assets);
  let missing = 0;
  withLock_(function () {
    const rows = readAll_(SHEETS.assetHistory);
    const known = lastKnown_(rows);
    const items = [];
    assets.forEach(function (a) {
      const needsQuote = MARKET_KINDS.indexOf(a.kind) >= 0 && !!a.symbol;
      const quote = needsQuote ? market[a.kind + ':' + a.symbol] : null;
      if (needsQuote && !quote) missing++;
      const item = historyItem_(a, quote, needsQuote ? known[a.id] : null);
      if (item) items.push(item);
    });
    const row = rows.filter(function (r) { return r.date === today; })[0];
    if (items.length) {
      const record = { date: today, takenAt: nowIso_(), data: JSON.stringify(items) };
      if (row) writeRow_(SHEETS.assetHistory, row._row, record);
      else {
        appendObj_(SHEETS.assetHistory, record);
        const extra = rows.length + 1 - HISTORY_DAYS;
        if (extra > 0) sheet_(SHEETS.assetHistory).deleteRows(rows[0]._row, extra);
      }
    } else if (row) {
      sheet_(SHEETS.assetHistory).deleteRow(row._row);
    }
  });
  setProp_('RIWAYAT', JSON.stringify({ date: today, closed: closing, missing: missing, tried: now.getTime() }));
  return true;
}

function historyQuotes_(assets) {
  const out = {};
  [['saham', stockQuotes_, 300], ['kripto', cryptoQuotes_, 60]].forEach(function (source) {
    const kind = source[0];
    const symbols = [];
    assets.forEach(function (a) { if (a.kind === kind && a.symbol && symbols.indexOf(a.symbol) < 0) symbols.push(a.symbol); });
    for (let i = 0; i < symbols.length; i += 30) {
      try {
        const found = cachedQuotes_(kind, symbols.slice(i, i + 30), source[1], source[2], false);
        Object.keys(found).forEach(function (symbol) { out[kind + ':' + symbol] = found[symbol]; });
      } catch (err) {
        console.error(err);
        devNote_('riwayat', kind + ': ' + ((err && err.message) || err));
      }
    }
  });
  return out;
}

function parseItems_(text) {
  try {
    const list = JSON.parse(text);
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}

/* Harga pasar terakhir tiap aset, dipakai bila hari ini harganya gagal diambil. */
function lastKnown_(rows) {
  const known = {};
  rows.slice(-10).reverse().forEach(function (r) {
    parseItems_(r.data).forEach(function (x) {
      if (!known[x[0]] && (x[8] === 'live' || x[8] === 'carry')) known[x[0]] = x;
    });
  });
  return known;
}

function historyItem_(a, quote, last) {
  let price = 0;
  let currency = a.currency || 'IDR';
  let source = '';
  if (quote) { price = quote.price; currency = quote.currency; source = 'live'; }
  else if (last && last[2] === a.symbol && last[1] === a.kind) { price = last[5]; currency = last[6]; source = 'carry'; }
  else if (a.price > 0) { price = a.price; source = 'manual'; }
  else if (a.avgPrice > 0) { price = a.avgPrice; source = 'cost'; }
  else return null;
  const cost = a.avgPrice > 0 ? historyConvert_(a.qty * a.avgPrice, a.currency || 'IDR', currency) : null;
  return [a.id, a.kind, a.symbol || '', str_(a.name, 40), a.qty, price, currency, cost, source];
}

function historyConvert_(amount, from, to) {
  if (from === to) return Math.round(amount * 100) / 100;
  const idr = refreshRates_(false).idr || {};
  const of = function (code) { return code === 'IDR' ? 1 : idr[code]; };
  return of(from) && of(to) ? Math.round(amount * of(from) / of(to) * 100) / 100 : null;
}

/* "since": kirim hari itu dan sesudahnya saja, supaya hemat kuota. */
function handleAssetHistory_(body) {
  safeRecordAssets_();
  const since = isDate_(body.since) ? body.since : '';
  const days = readAll_(SHEETS.assetHistory)
    .filter(function (r) { return r.date >= since; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    .map(function (r) { return { date: r.date, items: parseItems_(r.data) }; });
  return { ok: true, since: since, days: days, at: nowIso_() };
}
