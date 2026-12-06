/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Foto.gs
 * Fungsi : Membaca foto atau screenshot (nota belanja, bukti transaksi,
 *          daftar mutasi, layar saldo) dan menebak isinya. Hasilnya
 *          hanya usulan: tidak ada yang disimpan sebelum kamu setuju
 *          di aplikasi.
 * Privasi: teks dibaca oleh pengenal teks (OCR) Google Drive di akunmu
 *          sendiri. File sementaranya langsung dihapus permanen dan
 *          fotonya tidak disimpan.
 * Syarat : tambahkan layanan "Drive API" di editor (Services, tombol +)
 *          sebelum menjalankan setup.
 * ===================================================================== */

/* Panjang teks base64, setara gambar sekitar 2 MB (batas OCR Drive). */
const SCAN_MAX_IMAGE = 2700000;

function handleScan_(body) {
  const settings = getSettings_();
  const pasted = typeof body.text === 'string' ? body.text.trim() : '';
  const text = pasted ? pasted.slice(0, 8000) : ocrImage_(body.image, body.mime);
  /* Foto berisi kode rahasia tidak diproses dan teksnya tidak dikirim balik. */
  if (isOtpText(text)) fail_('scan_otp');
  const result = parsePhoto(text, settings, today_());
  applyPhotoRules_(result);
  result.ok = true;
  result.text = maskText_(text).slice(0, 4000);
  return result;
}

function ocrImage_(image, mime) {
  if (mime !== 'image/jpeg' && mime !== 'image/png') fail_('invalid_image');
  if (typeof image !== 'string' || image.length < 100) fail_('invalid_image');
  if (image.length > SCAN_MAX_IMAGE) fail_('image_too_large');
  if (typeof Drive === 'undefined') fail_('ocr_not_enabled');
  const blob = Utilities.newBlob(Utilities.base64Decode(image), mime, 'arus-foto');
  const file = Drive.Files.create(
    { name: 'AROES foto sementara', mimeType: 'application/vnd.google-apps.document' },
    blob, { ocrLanguage: 'id', fields: 'id' });
  try {
    return String(DocumentApp.openById(file.id).getBody().getText() || '');
  } finally {
    try { Drive.Files.remove(file.id); } catch (err) { console.error(err); }
  }
}

/* Kategori yang pernah kamu koreksi untuk nama yang sama dipakai lagi. */
function applyPhotoRules_(result) {
  const learned = function (target, type) {
    const rule = findRule_(target.merchant, type);
    if (rule && rule.type === type) target.category = rule.category;
  };
  learned(result.receipt, 'pengeluaran');
  if (result.transaction.type !== 'pindah') learned(result.transaction, result.transaction.type);
  result.list.forEach(function (row) { learned(row, row.type); });
}

/* ---------------------------------------------------------------
 * Pembaca teks foto (fungsi murni, mudah diuji)
 * --------------------------------------------------------------- */

const PHOTO_MONTHS = ['jan', 'feb', 'mar', 'apr', 'me', 'jun', 'jul', 'ag', 'sep', 'o', 'no', 'de'];
const PHOTO_MONTH_RE = /(?:^|[^\d.,])(\d{1,2})[\s-]*(jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun[ie]?|jul[iy]?|agu(?:stus)?|agt|ags|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|no[vp](?:ember)?|des(?:ember)?|dec(?:ember)?)\b\.?,?[\s-]*(20\d{2}|\d{2}(?![\d:.]))?/i;

function monthNumber_(word) {
  const w = word.toLowerCase();
  if (w === 'may') return 5;
  for (let i = PHOTO_MONTHS.length - 1; i >= 0; i--) if (w.indexOf(PHOTO_MONTHS[i]) === 0) return i + 1;
  return 0;
}

function buildDate_(day, month, year, today) {
  const pad = function (n) { return ('0' + n).slice(-2); };
  let y = year ? Number(year) : Number(today.slice(0, 4));
  if (y < 100) y += 2000;
  let date = y + '-' + pad(month) + '-' + pad(day);
  if (!year && isDate_(date) && date > today) date = (y - 1) + '-' + pad(month) + '-' + pad(day);
  const oldest = (Number(today.slice(0, 4)) - 3) + today.slice(4);
  const tomorrow = new Date(Date.parse(today + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
  return isDate_(date) && date >= oldest && date <= tomorrow ? date : '';
}

function dateInLine_(line, today) {
  let m = /\b(20\d{2})[-\/](\d{1,2})[-\/](\d{1,2})\b/.exec(line);
  if (m) return buildDate_(m[3], m[2], m[1], today);
  m = /\b(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d{2}|\d{2})(?![\d.,])/.exec(line);
  if (m) return buildDate_(m[1], m[2], m[3], today);
  m = PHOTO_MONTH_RE.exec(line);
  if (m) return buildDate_(m[1], monthNumber_(m[2]), m[3], today);
  m = /^(\d{2})\/(\d{2})(?![\d\/])/.exec(line);
  return m ? buildDate_(m[1], m[2], '', today) : '';
}

function timeInLine_(line) {
  const m = /(?:^|[^\d:.,])([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(?![\d])/.exec(line) ||
    /\b([01]\d|2[0-3])\.([0-5]\d)\s*(?:wib|wita|wit)\b/i.exec(line);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}

/** Semua angka yang masuk akal sebagai uang di satu baris. */
function moneyTokens_(line) {
  const re = /([-−+(]\s*)?((?:\brp|\bidr)\s*\.?\s*)?([-−+]\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d))/gi;
  const out = [];
  let m;
  while ((m = re.exec(line)) !== null) {
    const raw = m[4];
    const numberAt = re.lastIndex - raw.length;
    const hasRp = !!m[2];
    const grouped = /^\d{1,3}(?:[.,]\d{3})+/.test(raw);
    const before = line.charAt(numberAt - 1);
    const after = line.slice(re.lastIndex);
    /* Bukan uang: persen, jam, tanggal, nomor telepon, atau satuan seperti 600ml. */
    if (/^\s*%/.test(after) || /^[:\/]\d/.test(after) || /^-\d/.test(after) || /\d-$/.test(line.slice(0, numberAt))) continue;
    if (!hasRp && (/[\d:\/A-Za-z]/.test(before) || (!grouped && /^[A-Za-z]/.test(after)))) continue;
    const whole = raw.split(/[.,]/)[0];
    if (!hasRp && !grouped && (whole.length < 3 || raw.length > 8 || raw.charAt(0) === '0' || /^20\d\d$/.test(raw))) continue;
    const value = parseRupiahNumber(raw);
    if (!isFinite(value) || value <= 0 || value > 999999999999) continue;
    /* Tanda hanya dihitung bila menempel pada angka atau pada "Rp". */
    const signed = function (sign, nextIsRp) { return !!sign && (!/\s/.test(sign) || nextIsRp); };
    const first = signed(m[1], hasRp) ? m[1] : '';
    const second = signed(m[3], false) ? m[3] : '';
    const sign = first + second;
    out.push({
      value: value, hasRp: hasRp, start: m.index, end: re.lastIndex,
      negative: /[-−]/.test(sign) || (/\(/.test(sign) && /^\s*\)/.test(after)),
      positive: /\+/.test(sign)
    });
  }
  return out;
}

function stripMoney_(line, tokens) {
  let out = '';
  let at = 0;
  tokens.forEach(function (t) { out += line.slice(at, t.start) + ' '; at = t.end; });
  return out + line.slice(at);
}

function cleanName_(text) {
  return String(text || '')
    .replace(/^\s*\d{1,2}\/\d{1,2}(\/\d{2,4})?\s+/, '')
    .replace(/(^|\s)\d{1,2}\s*[x×]\s*(?=@|\s|$)/gi, ' ')
    .replace(/(^|\s)[x×]\s*\d{1,2}(?=\s|$)/gi, ' ')
    .replace(/\b(rp|idr)\b\.?/gi, ' ')
    .replace(/[@:=|()]+/g, ' ')
    .replace(/^\s*\d{1,2}\s*[x×.)]?\s+(?=\D)/i, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,;*#\-−+]+|[\s.,;*#\-−+]+$/g, '')
    .slice(0, 60);
}

function hasWords_(name) {
  return /[a-z]{2,}/i.test(String(name).replace(/\b(pcs|pc|qty|ea|btl|bks|porsi|rp|idr)\b/gi, ' '));
}

/** Jumlah barang pada satu baris, atau 0 bila tidak tertulis. */
function qtyOf_(line) {
  const m = /(?:^|\s)(\d{1,2})\s*[x×](?=\s|@|\d|$)/i.exec(line) ||
    /(?:^|\s)[x×]\s*(\d{1,2})(?=\s|$)/i.exec(line) ||
    /\bqty\s*:?\s*(\d{1,2})\b/i.exec(line) ||
    /^(\d{1,2})\s+(?=[A-Za-z])/.exec(line);
  return m ? Number(m[1]) : 0;
}

const PHOTO_LINE_KINDS = [
  ['total', /\btotal\b.*\b(incl|include[ds]?|termasuk)\b/],
  ['subtotal', /\bsub\s*[-.]?\s*total\b/],
  /* Baris dasar pajak, mis. "(Sales excl. tax 10%  288.000)" atau "Harga belum termasuk pajak": bukan pajak. */
  ['base', /\b(sales|dpp|base|basis|harga|amount)\b.*\b(excl|excluding|exclusive|before|sebelum|belum|tanpa)\b|\b(excl|excluding|exclusive|before|sebelum|belum)\b.*\b(tax|pajak|ppn|pb\s*-?\s*1)\b/],
  /* Alamat, nomor telepon, akun media sosial, dan jumlah item bukan barang. */
  ['noise', /(\+62|\b0\d{2,3}[\s-]\d{3,4}[\s-]\d{3,4}\b|\|\s*@|^\s*@\w|\b\d+\s*items?\b|\bitems?\s*:|\bdine\s*-?in\b|\btake\s*-?away\b)/],
  ['base', /\b(before\s*rounding|sebelum\s*pembulatan)\b/],
  ['discount', /\b(disc|discount|diskon|potongan|promo|voucher|hemat)\b/],
  ['tax', /\b(pb\s*-?\s*1|pbjt|ppn|pajak|tax|vat)\b/],
  ['service', /\b(service(\s*(charge|fee))?|sc|s\/c|serv\.?\s*chg|svc(\s*chg)?|biaya\s*(layanan|servis|service|jasa)|jasa\s*layanan|ser\s*chg)\b/],
  ['rounding', /\b(pembulatan|rounding)\b/],
  ['extra', /\b(ongkir|ongkos\s*kirim|delivery(\s*fee)?|shipping(\s*fee)?|biaya\s*kirim|biaya\s*lain(nya)?|other\s*(fee|charges?)|admin\s*fee|booking\s*fee|small\s*order(\s*fee)?|tip|packaging|biaya\s*(kemasan|bungkus|layanan|penanganan|pengiriman|platform|aplikasi|admin)|handling\s*fee|platform\s*fee)\b/],
  ['noise', /\b(total|jumlah)\s*(item|qty|barang|menu|produk|pcs)\b/],
  ['total', /\b(grand\s*total|total|jumlah(\s*(bayar|total|tagihan))?|amount\s*due)\b/],
  ['payment', /\b(tunai|cash|kembali(an)?|change|qris|debit|debet|kredit|credit|visa|master(card)?|dibayar|bayar|payment|kartu|non\s*tunai|e-?money|e-?wallet|gopay|ovo|shopee\s*pay|dana)\b/],
  ['noise', /\b(npwp|dpp|telp|tlp|phone|jl|jln|jalan|ruko|kasir|cashier|meja|table|struk|receipt|order|invoice|nota|bill|no|nomor|tanggal|tgl|date|jam|time|pax|guest|pelanggan|customer|member|poin|point|terima\s*kasih|thank|wifi|password|ref|referensi|rekening|penerima|pengirim|sumber|tujuan|berita|saldo|balance|nominal|berhasil|sukses|transaksi|transfer|instagram|www)\b/]
];

function lineKind_(lower) {
  for (let i = 0; i < PHOTO_LINE_KINDS.length; i++) if (PHOTO_LINE_KINDS[i][1].test(lower)) return PHOTO_LINE_KINDS[i][0];
  return 'item';
}

/* ---------- Tabel pesanan: Qty, Nama, Harga, Subtotal ---------- */

/* "2x Nasi Goreng". Angka 1 sering terbaca sebagai huruf l atau I. */
const QTY_LEAD = /^\s*(\d{1,3}|[lI|])\s*[x×*](?=\s|$)/;
const TABLE_WORDS = /^(qty|jml|jumlah|kuantitas|quantity|pcs|item|items|name|nama|barang|menu|produk|product|description|deskripsi|price|harga|satuan|unit|subtotal|sub|total|amount|order|summary|ringkasan|pesanan|detail|rincian)$/;

/** Kata-kata pada baris judul, atau kosong bila baris itu bukan judul. */
function headerWords_(line) {
  if (/\d/.test(line)) return [];
  const words = String(line).toLowerCase().split(/[^a-z]+/).filter(Boolean);
  return words.length && words.every(function (w) { return TABLE_WORDS.test(w); }) ? words : [];
}

function isColumnTitle_(line) {
  return headerWords_(line).some(function (w) { return /^(qty|quantity|item|items|price|harga|name|nama)$/.test(w); });
}

/** Berapa kali harga satuan masuk ke subtotal, atau 0 bila tidak bulat. */
function timesOf_(price, total) {
  const k = total / price;
  return price > 0 && k >= 1 && k <= 99 && Math.abs(k - Math.round(k)) < 0.001 ? Math.round(k) : 0;
}

/**
 * Menyusun ulang tabel pesanan. Pengenal teks sering membacanya per kolom
 * (semua qty dan nama dulu, lalu semua harga, lalu semua subtotal), jadi
 * baris tidak bisa dipercaya. Yang dipakai: urutan, dan hitungan
 * qty x harga satuan = subtotal sebagai pemeriksa.
 */
function parseTable_(lines) {
  const names = [];
  const qtys = [];
  const money = [];
  const waiting = [];
  let titled = false;
  lines.forEach(function (line) {
    if (headerWords_(line).length) {
      if (isColumnTitle_(line)) titled = true;
      return;
    }
    const lead = QTY_LEAD.exec(line);
    const rest = lead ? line.slice(lead[0].length) : line;
    if (!lead && lineKind_(rest.toLowerCase()) !== 'item') return;
    if (!lead && (PHOTO_MONTH_RE.test(rest) || timeInLine_(rest))) return;
    const tokens = moneyTokens_(rest);
    const name = cleanName_(stripMoney_(rest, tokens));
    const qty = lead ? Number(lead[1]) || 1 : 0;
    if (qty) qtys.push(qty);
    if (hasWords_(name)) names.push({ name: name, qty: qty || waiting.shift() || 0 });
    else if (qty) waiting.push(qty);
    tokens.forEach(function (t) { if (!t.negative) money.push(t.value); });
  });

  /* Dua kemungkinan susunan angka: berselang-seling, atau per kolom. */
  const layouts = function (n) {
    return money.length < 2 * n ? [] : [
      { price: function (i) { return money[2 * i]; }, total: function (i) { return money[2 * i + 1]; } },
      { price: function (i) { return money[i]; }, total: function (i) { return money[n + i]; } }
    ];
  };
  const matches = function (layout, n, wanted) {
    let hits = 0;
    for (let i = 0; i < n; i++) {
      const k = timesOf_(layout.price(i), layout.total(i));
      if (k && (!wanted || k === wanted[i])) hits++;
    }
    return hits;
  };

  let found = null;
  const marked = qtys.length;
  /* Sisa angka di luar pasangan paling banyak tiga (subtotal, pajak, total).
     Lebih dari itu berarti ada baris yang tidak tertangkap. */
  if ((marked >= 2 || (marked === 1 && titled)) && money.length <= 2 * marked + 3) {
    let best = null;
    layouts(marked).forEach(function (layout) {
      const hits = matches(layout, marked, qtys);
      if (!best || hits > best.hits) best = { layout: layout, hits: hits };
    });
    /* Satu angka salah baca masih dimaklumi pada nota yang panjang. */
    if (best && best.hits >= marked - Math.floor(marked / 4)) {
      found = { n: marked, used: 2 * marked, qty: function (i) { return qtys[i]; }, total: best.layout.total };
    }
  }
  const most = Math.floor(money.length / 2);
  for (let n = most; !found && titled && n >= Math.max(2, most - 1); n--) {
    layouts(n).forEach(function (layout) {
      if (!found && matches(layout, n) === n) {
        found = { n: n, used: 2 * n, qty: function (i) { return timesOf_(layout.price(i), layout.total(i)); }, total: layout.total };
      }
    });
  }
  /* Tabel tanpa kolom harga satuan: hanya qty, nama, dan jumlah. */
  if (!found && titled && marked >= 2 && money.length === marked) {
    found = { n: marked, used: marked, qty: function (i) { return qtys[i]; }, total: function (i) { return money[i]; } };
  }
  if (!found) return null;

  let picked = names.filter(function (x) { return x.qty; });
  if (picked.length !== found.n) picked = names.slice(-found.n);
  if (picked.length !== found.n) return null;
  const items = picked.slice(0, 60).map(function (x, i) { return { name: x.name, qty: found.qty(i), amount: found.total(i) }; });
  const sum = cents_(items.reduce(function (total, item) { return total + item.amount; }, 0));
  /* Angka sisa di bawah tabel: subtotal, lalu mungkin total akhir. */
  const rest = money.slice(found.used);
  const confirmed = rest.some(function (v) { return Math.abs(v - sum) < 1; });
  const grand = confirmed ? Math.max.apply(null, rest.filter(function (v) { return v <= sum * 1.35; })) : 0;
  return { items: items, sum: sum, grand: grand };
}

/* ---------- Struk kolom terpisah: nama, qty, dan jumlah di baris sendiri-sendiri ---------- */

/**
 * Hasil OCR struk restoran sering menaruh nama, qty, dan jumlah di baris berbeda ("BAKMI GMB", "2", "92,728"),
 * dan kadang satu angka hilang. Tiap nama memegang qty dan jumlah yang menyusul sebelum nama berikutnya.
 * Baris tanpa jumlah tetapi punya qty (BUKA PUASA, QR ORDERING) menjadi item bernilai 0. Qty yang hilang
 * dilengkapi dari baris "ITEMS: 12" (jumlah seluruh qty); bila ada dua kemungkinan dipilih yang harga
 * satuannya paling wajar dibanding barang lain. Dipakai hanya bila jumlah item cocok dengan subtotal.
 */
function parseColumns_(lines) {
  let at = -1;
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = /\bitems?\b\s*[:=]?\s*(\d{1,3})\b/i.exec(lines[i]);
    if (m) { at = i; count = Number(m[1]); break; }
  }
  if (at < 2 || !count) return null;
  let subtotal = 0;
  for (let j = at; j <= at + 2 && j < lines.length && !subtotal; j++) {
    const rest = j === at ? lines[j].replace(/\bitems?\b\s*[:=]?\s*\d{1,3}\b/i, '') : lines[j];
    const tk = moneyTokens_(rest);
    if (tk.length) subtotal = tk[0].value;
  }
  if (!subtotal) return null;
  const recs = [];
  let cur = null;
  for (let i = 0; i < at; i++) {
    const line = String(lines[i]).trim();
    if (/^\d{1,3}$/.test(line)) {
      const n = Number(line);
      if (cur && n === 0 && cur.amount === null) cur.amount = 0;
      else if (cur && n > 0 && cur.qty === null && cur.amount === null) cur.qty = n;
      continue;
    }
    const tokens = moneyTokens_(line);
    if (!/[A-Za-z]/.test(line)) {
      if (cur && tokens.length && cur.amount === null) cur.amount = tokens[0].value;
      continue;
    }
    if (/:/.test(line) || lineKind_(line.toLowerCase()) !== 'item' || PHOTO_MONTH_RE.test(line) || timeInLine_(line)) { cur = null; continue; }
    if (/\s\d[\d.,]*\s*$/.test(line)) return null;
    cur = { name: line.replace(/^[\s*#\-]+|[\s*#\-]+$/g, ''), qty: null, amount: null };
    recs.push(cur);
  }
  const kept = recs.filter(function (x) { return x.qty !== null || x.amount !== null; });
  if (kept.length < 2) return null;
  kept.forEach(function (x) { if (x.amount === null) x.amount = 0; });
  const known = kept.filter(function (x) { return x.qty !== null; });
  const unknown = kept.filter(function (x) { return x.qty === null; });
  const missing = count - known.reduce(function (total, x) { return total + x.qty; }, 0) - unknown.length;
  if (missing < 0 || (!unknown.length && missing !== 0) || missing > 6 || unknown.length > 6) return null;
  if (unknown.length) {
    const prices = known.filter(function (x) { return x.amount > 0; }).map(function (x) { return x.amount / x.qty; }).sort(function (a, b) { return a - b; });
    const mid = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
    const cost = function (x, q) { return mid && x.amount > 0 ? Math.abs(Math.log((x.amount / q) / mid)) : 0; };
    let best = null;
    const walk = function (i, left, extra, total) {
      if (i === unknown.length) { if (!left && (!best || total < best.total)) best = { extra: extra.slice(), total: total }; return; }
      for (let e = 0; e <= left; e++) { extra[i] = e; walk(i + 1, left - e, extra, total + cost(unknown[i], 1 + e)); }
    };
    walk(0, missing, [], 0);
    if (!best) return null;
    unknown.forEach(function (x, i) { x.qty = 1 + best.extra[i]; });
  }
  const items = kept.map(function (x) { return { name: x.name, qty: x.qty, amount: cents_(x.amount) }; });
  const sum = cents_(items.reduce(function (total, item) { return total + item.amount; }, 0));
  return Math.abs(sum - subtotal) <= 1 ? items.slice(0, 60) : null;
}

/* ---------- Struk kasir: nama, lalu "2x @25.000" ---------- */

const POS_QTY = /^\s*(\d{1,3}|[lI|])\s*[x×*]\s*@\s*(?:rp\.?\s*)?(\d[\d.,]*)/i;

/**
 * Struk restoran yang menulis nama barang di satu baris dan "qty x @harga" di baris berikutnya,
 * dengan jumlahnya di kolom kanan (hasil OCR sering menaruhnya di baris lain atau sesudah
 * baris tambahan). Tiap baris "qty x @harga" milik nama terdekat di atasnya, dan jumlahnya
 * dihitung sendiri (qty x harga), jadi angka yang bergeser tidak dipakai. Baris tambahan
 * seperti "NORMAL 4x @0" ikut sebagai item bernilai 0.
 */
function parsePos_(rawLines) {
  /* OCR kadang memecah "2x @25.000" menjadi "2x" dan "@25.000". */
  const lines = [];
  for (let k = 0; k < rawLines.length; k++) {
    if (/^\s*(\d{1,3}|[lI|])\s*[x×*]\s*$/.test(rawLines[k]) && k + 1 < rawLines.length && /^\s*@/.test(rawLines[k + 1])) { lines.push(rawLines[k].trim() + ' ' + rawLines[k + 1].trim()); k++; }
    else lines.push(rawLines[k]);
  }
  const items = [];
  let name = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = POS_QTY.exec(line);
    if (m) {
      if (name) {
        const qty = /\d/.test(m[1]) ? Number(m[1]) : 1;
        const price = /^\d{1,3}([.,]\d{3})+$/.test(m[2]) || /^\d+$/.test(m[2]) ? Number(m[2].replace(/[.,]/g, '')) : parseRupiahNumber(m[2]);
        if (isFinite(price)) {
          const item = { name: name, qty: qty, amount: cents_(qty * price) };
          /* Sub-menu (mis. NORMAL, TARE): harga 0, tidak mencetak jumlah di kolom kanan, dan qty sama dengan
             item induknya. Bila ragu, dianggap item biasa supaya tidak ada barang yang hilang. */
          const parent = items.filter(function (x) { return !x.sub; }).pop();
          const rest = line.slice(m[0].length);
          const next = i + 1 < lines.length ? lines[i + 1] : '';
          const printed = /\S/.test(rest) || /^\s*[\d.,]+\s*$/.test(next);
          if (price === 0 && parent && !printed && parent.qty === qty) item.sub = true;
          items.push(item);
        }
      }
      name = '';
      continue;
    }
    const kind = lineKind_(line.toLowerCase());
    if (items.length && /^(subtotal|total|tax|service|extra|discount|rounding|base)$/.test(kind)) break;
    if (kind !== 'item' || headerWords_(line).length || PHOTO_MONTH_RE.test(line) || timeInLine_(line)) continue;
    const tokens = moneyTokens_(line);
    const clean = cleanName_(stripMoney_(line, tokens));
    if (hasWords_(clean)) name = clean;
  }
  return items.length >= 2 ? items.slice(0, 60) : null;
}

/**
 * Nota belanja. Menangani dua bentuk: nama dan harga sebaris, atau
 * (sering terjadi pada hasil OCR) semua nama dulu baru semua harga.
 */
function parseReceipt_(lines) {
  const r = { merchant: '', category: 'lainnya', items: [], subtotal: 0, tax: 0, service: 0, other: 0, discount: 0, rounding: 0, total: 0, taxIncluded: 0, totalFound: false };
  const totals = [];
  let closed = false;
  let pending = [];
  let amounts = [];

  const record = function (entry, token, qty) {
    const value = token.value;
    if (entry.kind === 'subtotal') { r.subtotal = value; closed = true; }
    else if (entry.kind === 'discount') r.discount += value;
    else if (entry.kind === 'tax') r.tax += value;
    else if (entry.kind === 'service') r.service += value;
    else if (entry.kind === 'extra') r.other += value;
    else if (entry.kind === 'rounding') r.rounding += token.negative ? -value : value;
    else if (entry.kind === 'total') { totals.push(value); closed = true; }
    else if (entry.kind === 'item') {
      if (token.negative) r.discount += value;
      else if (!closed && r.items.length < 60) r.items.push({ name: entry.name, qty: qty || 1, amount: value });
    }
  };
  const flush = function () {
    if (!amounts.length) return;
    const named = pending.slice(Math.max(0, pending.length - amounts.length));
    named.forEach(function (entry, i) { if (amounts[i]) record(entry, amounts[i], entry.qty); });
    pending = [];
    amounts = [];
  };

  /* Nota dengan kolom jumlah di tengah: "NAMA  2  92,728". Dipakai bila minimal tiga baris berpola itu. */
  const TAIL = /\s(\d{1,2})(\s+(?:(?:rp|idr)\.?\s*)?\d[\d.,]*\s*)$/i;
  const columnQty = lines.filter(function (l) { return TAIL.test(l) && /[A-Za-z)*]\s+\d{1,2}\s+\S+\s*$/.test(l) && !/\d\s*[x×]/i.test(l) && lineKind_(l.toLowerCase()) === 'item'; }).length >= 3;

  lines.forEach(function (rawLine, index) {
    let line = rawLine;
    let tailQty = 0;
    if (columnQty && lineKind_(rawLine.toLowerCase()) === 'item') {
      if (/\s\d{1,2}\s+0\s*$/.test(rawLine)) { flush(); return; }
      const m = TAIL.exec(rawLine);
      if (m) { tailQty = Number(m[1]); line = rawLine.slice(0, m.index) + m[2]; }
    }
    let tokens = moneyTokens_(line);
    const kind = lineKind_(line.toLowerCase());
    /* Pembulatan kecil seperti "Rounding -5" tidak dikenali sebagai uang biasa. */
    if (kind === 'rounding' && !tokens.length) {
      const small = /([-−+]?)\s*(\d{1,3})\s*$/.exec(line);
      if (small) tokens = [{ value: Number(small[2]), negative: /[-−]/.test(small[1]), positive: small[1] === '+', start: small.index, end: line.length }];
    }
    const name = cleanName_(stripMoney_(line, tokens));
    const worded = hasWords_(name);
    let qty = qtyOf_(line) || tailQty;

    if (!tokens.length) {
      flush();
      if (!r.merchant && index < 5 && worded && kind === 'item' && !PHOTO_MONTH_RE.test(line) && !QTY_LEAD.test(line) && !headerWords_(line).length) r.merchant = name.slice(0, 40);
      if (isColumnTitle_(line)) { pending = []; return; }
      if (kind === 'noise') pending = [];
      else if (worded) pending.push({ kind: kind, name: name, qty: qty });
      return;
    }
    let token = tokens[tokens.length - 1];
    /* "2 x 15.000" tanpa jumlah akhir: kalikan sendiri. */
    if (tokens.length === 1 && /(^|\s)\d{1,2}\s*[x×]\s*@?\s*(rp\.?\s*)?\d/i.test(line) && qty > 1) {
      token = { value: cents_(token.value * qty), negative: token.negative };
    }
    if (!worded && kind === 'item') {
      const previous = pending[pending.length - 1];
      if (qty && !amounts.length && previous && previous.kind === 'item') {
        pending.pop();
        record(previous, token, qty);
      } else {
        amounts.push(token);
      }
      return;
    }
    flush();
    record({ kind: kind, name: name }, token, qty);
    pending = [];
  });
  flush();

  const table = parseTable_(lines);
  /* Tanpa tabel yang utuh, nama toko atau judul sering ikut dianggap barang. */
  if (table && table.items.length >= r.items.length - 2) {
    r.items = table.items;
    r.table = true;
    if (table.items.some(function (item) { return item.name === r.merchant; })) r.merchant = '';
    /* Ringkasan hanya diambil dari baris yang labelnya sebaris dengan angkanya. */
    ['subtotal', 'tax', 'service', 'other', 'discount', 'rounding'].forEach(function (key) { r[key] = 0; });
    totals.length = 0;
    lines.forEach(function (line) {
      const tokens = moneyTokens_(line);
      const kind = lineKind_(line.toLowerCase());
      if (tokens.length && kind !== 'item' && !QTY_LEAD.test(line) && hasWords_(cleanName_(stripMoney_(line, tokens)))) record({ kind: kind }, tokens[tokens.length - 1], 0);
    });
    if (table.grand && !totals.length) {
      totals.push(table.grand);
      const counted = table.sum + r.tax + r.service + r.other + r.rounding - r.discount;
      if (table.grand - counted > 1) r.other = cents_(r.other + table.grand - counted);
    }
  }

  /* Struk kasir "nama / qty x @harga": dipakai bila jumlahnya cocok dengan subtotal yang tertulis. */
  if (!r.table) {
    const posItems = parsePos_(lines);
    if (posItems) {
      const posSum = cents_(posItems.reduce(function (total, item) { return total + item.amount; }, 0));
      if (r.subtotal ? Math.abs(posSum - r.subtotal) <= 1 : posItems.length > r.items.length) {
        r.items = posItems;
        r.pos = true;
        if (posItems.some(function (item) { return item.name === r.merchant; })) r.merchant = '';
      }
    }
  }

  if (!r.table && !r.pos) {
    const cols = parseColumns_(lines);
    if (cols) {
      r.items = cols;
      r.cols = true;
      if (cols.some(function (item) { return item.name === r.merchant; })) r.merchant = '';
    }
  }

  const sum = cents_(r.items.reduce(function (total, item) { return total + item.amount; }, 0));
  ['subtotal', 'tax', 'service', 'other', 'discount', 'rounding'].forEach(function (key) { r[key] = cents_(r[key]); });
  r.totalFound = totals.length > 0;
  r.total = totals.length ? Math.max.apply(null, totals) : 0;
  if (r.total) {
    /* Pajak atau diskon yang sudah termasuk di harga tidak dihitung dua kali. */
    const base = sum + r.service + r.other + r.rounding;
    if (r.tax && Math.abs(base - r.discount - r.total) <= 1) { r.taxIncluded = r.tax; r.tax = 0; }
    else if (r.discount && Math.abs(base + r.tax - r.total) <= 1) r.discount = 0;
  } else {
    r.total = Math.max(0, cents_(sum + r.tax + r.service + r.other + r.rounding - r.discount));
  }
  reconcileReceipt_(r, lines, sum);
  r.category = guessCategory_('pengeluaran', r.merchant,
    (r.merchant + ' ' + r.items.map(function (i) { return i.name; }).join(' ')).toLowerCase());
  return r;
}

/**
 * Bila hasil baca tidak cocok dengan totalnya (label dan angka sering bergeser satu baris pada foto
 * yang miring), cari kombinasi angka di nota yang menjelaskan selisihnya: pajak, service, biaya lain,
 * dan sisa kecil sebagai pembulatan. Diskon yang sudah terbaca dipertahankan.
 */
function reconcileReceipt_(r, lines, sum) {
  if (!r.items.length || !r.totalFound || r.taxIncluded) return;
  const counted = cents_(sum + r.tax + r.service + r.other + r.rounding - r.discount);
  if (Math.abs(counted - r.total) <= 1) return;
  const target = cents_(r.total - sum + r.discount);
  if (!(target > 0)) return;
  const skip = {};
  r.items.forEach(function (item) { skip[item.amount] = true; });
  skip[sum] = true;
  skip[r.total] = true;
  skip[r.subtotal] = true;
  const pool = [];
  const seen = {};
  lines.forEach(function (line) {
    if (lineKind_(line.toLowerCase()) === 'item' && QTY_LEAD.test(line)) return;
    moneyTokens_(line).forEach(function (token) {
      const v = token.value;
      if (token.negative || skip[v] || seen[v] || v > target + 500 || v < 1) return;
      seen[v] = true;
      pool.push({ value: v, line: line });
    });
  });
  let best = null;
  const consider = function (picked) {
    const residual = cents_(target - picked.reduce(function (total, p) { return total + p.value; }, 0));
    if (Math.abs(residual) > 500) return;
    const key = Math.abs(residual) * 10 + picked.length;
    if (!best || key < best.key) best = { key: key, picked: picked, residual: residual };
  };
  for (let a = 0; a < pool.length; a++) {
    consider([pool[a]]);
    for (let b = a + 1; b < pool.length; b++) {
      consider([pool[a], pool[b]]);
      for (let c = b + 1; c < pool.length; c++) consider([pool[a], pool[b], pool[c]]);
    }
  }
  if (!best || best.picked.length === 0) return;
  /* Persen yang tertulis di label: dipakai untuk menamai angkanya. */
  const percents = [];
  lines.forEach(function (line) {
    const kind = lineKind_(line.toLowerCase());
    const m = /(\d+(?:[.,]\d+)?)\s*%/.exec(line);
    if (m && (kind === 'tax' || kind === 'service')) percents.push({ kind: kind, rate: Number(m[1].replace(',', '.')) / 100 });
  });
  const base = sum - r.discount;
  const out = { tax: 0, service: 0, other: 0 };
  best.picked.forEach(function (p) {
    let kind = '';
    percents.forEach(function (x) {
      [base, sum, base + out.service].forEach(function (b) { if (!kind && Math.abs(b * x.rate - p.value) <= 1.5) kind = x.kind; });
    });
    if (!kind) { const own = lineKind_(p.line.toLowerCase()); kind = own === 'service' || own === 'extra' ? (own === 'extra' ? 'other' : 'service') : 'tax'; }
    out[kind] = cents_(out[kind] + p.value);
  });
  r.tax = out.tax;
  r.service = out.service;
  r.other = out.other;
  r.rounding = cents_(best.residual);
}

const PHOTO_APPS = [
  ['mybca', /\b(mybca|m-?bca|bca\s*mobile|klikbca|m-transfer)\b/i],
  ['livin', /\blivin\b/i],
  ['brimo', /\bbrimo\b/i],
  ['jenius', /\bjenius\b/i],
  ['shopeepay', /\bshopee\s*pay\b/i],
  ['gopay', /\bgo-?pay\b/i],
  ['ovo', /\bovo\b/i]
];

/** Sumber dana yang tampaknya menjadi asal foto. */
function photoAccount_(text, settings) {
  for (let i = 0; i < PHOTO_APPS.length; i++) if (PHOTO_APPS[i][1].test(text)) return PHOTO_APPS[i][0];
  /* "Sumber dana" adalah istilah umum, bukan dompet DANA. */
  if (/(^|[^A-Za-z])DANA([^A-Za-z]|$)/.test(String(text).replace(/sumber\s+dana/gi, ''))) return 'dana';
  const lower = String(text).toLowerCase();
  const own = ((settings && settings.accounts) || []).filter(function (a) { return a.name && lower.indexOf(a.name.toLowerCase()) >= 0; })[0];
  if (own) return own.id;
  const bank = PARSER_BANKS.filter(function (b) { return b[1].test(lower); })[0];
  return bank ? bank[0] : '';
}

/** Nominal pada baris berlabel, atau pada baris angka tepat di bawahnya. */
function labeledAmount_(lines, re) {
  for (let i = 0; i < lines.length; i++) {
    if (!re.test(lines[i].toLowerCase())) continue;
    let tokens = moneyTokens_(lines[i]);
    if (!tokens.length && lines[i + 1]) {
      const next = moneyTokens_(lines[i + 1]);
      if (!hasWords_(cleanName_(stripMoney_(lines[i + 1], next)))) tokens = next;
    }
    if (tokens.length) return tokens[tokens.length - 1].value;
  }
  return 0;
}

function labeledName_(lines) {
  const re = /^(nama\s+penerima|nama\s+merchant|penerima|merchant|tujuan|kepada|dibayar\s+ke|bayar\s+ke|pembayaran\s+ke|transfer\s+ke|ke)\b\s*:?\s*(.*)$/i;
  for (let i = 0; i < lines.length; i++) {
    const m = re.exec(lines[i]);
    if (!m) continue;
    const value = cleanMerchant_(m[2] || lines[i + 1] || '');
    if (value && hasWords_(value) && !moneyTokens_(value).length) return value;
  }
  return '';
}

/** Satu bukti transaksi: transfer, QRIS, pembayaran, atau uang masuk. */
function parseProof_(lines, settings, account) {
  const joined = lines.join('\n');
  const lower = joined.toLowerCase();
  let fee = labeledAmount_(lines, /\b(biaya(\s*(admin(istrasi)?|transfer|transaksi|layanan))?|admin\s*fee|fee)\b/);
  const nominal = labeledAmount_(lines, /\b(nominal|jumlah(\s*(transfer|transaksi|uang))?|amount|nilai\s*transaksi)\b/);
  const total = labeledAmount_(lines, /\btotal(\s*(bayar|pembayaran|transaksi|debit|dibayar))?\b/);
  let amount = nominal || (total ? Math.max(0, cents_(total - fee)) : 0);
  if (nominal && total > nominal && !fee && total - nominal <= 50000) fee = cents_(total - nominal);
  if (!amount) {
    lines.some(function (line) {
      if (/\b(saldo|balance|biaya|admin|fee|limit)\b/i.test(line)) return false;
      const token = moneyTokens_(line).filter(function (t) { return t.hasRp; })[0];
      if (token) amount = token.value;
      return !!token;
    });
  }
  const direction = detectDirection_(joined, lower.replace(/\n/g, ' '));
  let type = direction ? direction.type : 'pengeluaran';
  const merchant = labeledName_(lines) || extractMerchant(joined, type);
  let category = guessCategory_(type, merchant, lower.replace(/\n/g, ' '));
  let toAccount = '';
  const wallet = walletMentioned_(lower.replace(/\n/g, ' '));
  if (/top\s?up|isi(\s+ulang)?\s+saldo/.test(lower) && wallet && wallet !== account) {
    type = 'pindah';
    category = 'topup';
    toAccount = wallet;
  }
  if (type === 'pemasukan' && fee > amount) fee = 0;
  return { type: type, amount: amount, fee: fee, merchant: merchant, category: category, account: account, toAccount: toAccount };
}

/** Layar saldo: satu atau beberapa angka saldo. */
function parseBalances_(lines, settings, account) {
  const out = [];
  const add = function (label, amount, id) {
    if (!out.some(function (b) { return b.account === id && b.amount === amount; })) out.push({ label: label.slice(0, 60), amount: amount, account: id });
  };
  lines.forEach(function (line, i) {
    if (!/\b(saldo|balance)\b/i.test(line) || /(cukup|minimum|minimal|maksimum|maksimal|maximum|ditahan|pending|tertunda)/i.test(line)) return;
    let tokens = moneyTokens_(line);
    for (let j = 1; !tokens.length && j <= 2 && lines[i + j]; j++) tokens = moneyTokens_(lines[i + j]);
    if (tokens.length) add(cleanName_(stripMoney_(line, moneyTokens_(line))), tokens[tokens.length - 1].value, photoAccount_(line, settings) || account);
  });
  /* Beranda dompet digital: nama dompet lalu angkanya, tanpa kata "saldo". */
  lines.forEach(function (line, i) {
    if (!/^(mybca|bca|livin'?|mandiri|brimo|bri|jenius|gopay|ovo|dana|shopeepay|tunai)$/i.test(line)) return;
    const id = photoAccount_(line, settings) || accountOfSource(normalizeSource(line), settings);
    const token = lines[i + 1] ? moneyTokens_(lines[i + 1]).filter(function (t) { return t.hasRp; })[0] : null;
    if (id && token && !out.some(function (b) { return b.account === id; })) add(line, token.value, id);
  });
  return out.slice(0, 10);
}

/** Daftar mutasi: baris bertanda plus, minus, DB, atau CR. */
function parseMutations_(lines, today) {
  const out = [];
  let date = '';
  let words = [];
  lines.forEach(function (line) {
    const found = dateInLine_(line, today);
    const tokens = moneyTokens_(line);
    if (found) {
      date = found;
      if (!tokens.length && line.length < 32) { words = []; return; }
    }
    const marker = /\b(DB|DR|CR|KR)\b/.exec(line);
    const token = tokens.filter(function (t) { return t.negative || t.positive; })[0] || (marker ? tokens[0] : null);
    if (!token) {
      if (!tokens.length && hasWords_(line)) words = words.concat(line).slice(-2);
      else words = [];
      return;
    }
    if (/\b(saldo|balance)\b/i.test(line)) return;
    const own = cleanName_(stripMoney_(line, tokens).replace(/\b(DB|DR|CR|KR)\b/g, ' '));
    const description = (hasWords_(own) ? own : cleanName_(words.join(' '))).slice(0, 60);
    const incoming = token.positive || (!token.negative && !!marker && (marker[1] === 'CR' || marker[1] === 'KR'));
    const type = incoming ? 'pemasukan' : 'pengeluaran';
    const lower = (words.join(' ') + ' ' + line).toLowerCase();
    if (out.length < 60) out.push({ date: date || today, type: type, amount: token.value, merchant: description, category: guessCategory_(type, description, lower) });
    words = [];
  });
  return out;
}

/** Membaca seluruh teks foto dan menebak jenisnya. */
function parsePhoto(text, settings, today) {
  const lines = String(text || '').replace(/\r/g, '\n').split('\n')
    /* Pengenal teks kadang membaca angka nol sebagai huruf O. */
    .map(function (l) { return l.replace(/(\d[.,])[Oo0]{3}(?![A-Za-z0-9])/g, '$1000').replace(/\s+/g, ' ').trim(); })
    .filter(function (l) { return l && !/^[-=_*.|\s]+$/.test(l); }).slice(0, 300);
  const joined = lines.join('\n');
  const account = photoAccount_(joined, settings);
  let date = '';
  let time = '';
  lines.forEach(function (line) {
    if (!date) date = dateInLine_(line, today);
    if (!time) time = timeInLine_(line);
  });
  const receipt = parseReceipt_(lines);
  const transaction = parseProof_(lines, settings, account);
  const balances = parseBalances_(lines, settings, account);
  const list = parseMutations_(lines, today);

  const lower = joined.toLowerCase();
  const success = /(berhasil|sukses|successful)/.test(lower) && /(transfer|pembayaran|transaksi|qris|top\s?up|bayar)/.test(lower);
  const sum = receipt.items.reduce(function (total, item) { return total + item.amount; }, 0);
  const adds = receipt.tax + receipt.service + receipt.other + receipt.rounding - receipt.discount;
  const hasTotals = receipt.totalFound || receipt.subtotal > 0;
  const counted = lines.filter(function (line) { return QTY_LEAD.test(line); }).length;
  const strong = !!receipt.table || (receipt.items.length >= 2 && (receipt.subtotal || receipt.tax || receipt.service || receipt.other || (!success && counted >= 2) ||
    (!success && receipt.totalFound && Math.abs(sum + adds - receipt.total) <= 1)));

  let kind = 'unknown';
  if (list.length >= 2 && !hasTotals && !receipt.table) kind = 'list';
  else if (strong) kind = 'receipt';
  else if (list.length >= 3) kind = 'list';
  else if (success && transaction.amount) kind = 'transaction';
  else if (balances.length) kind = 'balance';
  else if (receipt.items.length && receipt.totalFound) kind = 'receipt';
  else if (transaction.amount) kind = 'transaction';
  else if (receipt.items.length) kind = 'receipt';

  return {
    kind: kind, account: account, date: date || today, dateFound: !!date, time: time,
    receipt: receipt, transaction: transaction, balances: balances, list: list
  };
}
