/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Parser.gs
 * Fungsi : Membaca teks notifikasi bank dan dompet digital, lalu
 *          menebak jenis transaksi, nominal, biaya admin, kategori,
 *          dan nama merchant.
 * Catatan: File ini hanya berisi fungsi murni (tidak menyentuh
 *          spreadsheet), jadi aman diubah dan mudah diuji.
 * ===================================================================== */

const PARSER_WALLETS = ['gopay', 'ovo', 'dana', 'shopeepay'];

/** Nama sumber yang rapi dari nama aplikasi yang dikirim Pintasan iOS. */
function normalizeSource(app) {
  const key = String(app || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (key.indexOf('mybca') >= 0 || key === 'bca' || key.indexOf('bcamobile') >= 0) return 'myBCA';
  if (key.indexOf('livin') >= 0 || key.indexOf('mandiri') >= 0) return "Livin'";
  if (key.indexOf('brimo') >= 0 || key === 'bri') return 'BRImo';
  if (key.indexOf('jenius') >= 0) return 'Jenius';
  if (key.indexOf('gopay') >= 0 || key.indexOf('gojek') >= 0) return 'GoPay';
  if (key.indexOf('shopee') >= 0) return 'ShopeePay';
  if (key.indexOf('tokopedia') >= 0 || key.indexOf('tokped') >= 0) return 'Tokopedia Card';
  if (key === 'ovo') return 'OVO';
  if (key === 'dana') return 'DANA';
  return String(app || 'Notifikasi').trim().slice(0, 30) || 'Notifikasi';
}

/** Mengembalikan kode dompet digital bila sumbernya dompet digital. */
function walletOfSource(source) {
  const map = { GoPay: 'gopay', OVO: 'ovo', DANA: 'dana', ShopeePay: 'shopeepay' };
  return map[source] || null;
}

/* Sumber dana (rekening atau dompet) yang sesuai dengan aplikasi pengirim. */
const PARSER_SOURCE_ACCOUNT = { myBCA: 'mybca', "Livin'": 'livin', BRImo: 'brimo', Jenius: 'jenius', GoPay: 'gopay', OVO: 'ovo', DANA: 'dana', ShopeePay: 'shopeepay' };
const PARSER_BANKS = [['mybca', /\b(bca|mybca)\b/], ['livin', /\b(mandiri|livin)\b/], ['brimo', /\b(bri|brimo)\b/], ['jenius', /\bjenius\b/]];

function accountOfSource(source, settings) {
  if (PARSER_SOURCE_ACCOUNT[source]) return PARSER_SOURCE_ACCOUNT[source];
  const key = String(source || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const own = ((settings && settings.accounts) || []).filter(function (a) {
    return a.name && a.name.toLowerCase().replace(/[^a-z0-9]/g, '') === key;
  })[0];
  if (own) return own.id;
  if (source === 'SPayLater') return payLaterAccount_(settings);
  return source === 'Tokopedia Card' ? tokopediaCard_(settings) : '';
}

/* Kartu kredit atau paylater BCA: yang namanya menyebut BCA. */
function bcaCard_(settings) {
  return ((settings && settings.accounts) || []).filter(function (a) {
    return a.kind === 'kartu' && a.active !== false && /bca/i.test(a.name || '');
  }).map(function (a) { return a.id; });
}
/* "You spent IDR ... at Credit Card/Paylater BCA Payment": membayar tagihan, bukan belanja baru. */
const PARSER_BCA_CARD_PAYMENT_RE = /(credit\s?card(\s*\/\s*pay\s?later)?\s+bca\s+payment|pembayaran\s+(tagihan\s+)?kartu\s+kredit(\s*\/\s*pay\s?later)?\s+bca)/;

/* Sumber dana SPayLater: kartu kredit atau paylater yang namanya menyebut SPayLater. */
function payLaterAccount_(settings) {
  const found = ((settings && settings.accounts) || []).filter(function (a) {
    return a.kind === 'kartu' && a.active !== false && /(s|shopee)\s?pay\s?later/i.test(a.name || '');
  })[0];
  return found ? found.id : '';
}

/* SPayLater datang dari aplikasi Shopee yang sama dengan ShopeePay, jadi dibedakan
   dari isi teks. "bayar" = membayar tagihan (limit kembali), "beli" = memakai limit. */
const PARSER_PAYLATER_RE = /\b(s|shopee)\s?pay\s?later\b/;
function payLaterKind_(lower) {
  if (!PARSER_PAYLATER_RE.test(lower)) return '';
  if (/\b(gagal|ditolak|dibatalkan|batal|belum)\b|jatuh\s+tempo|segera\s+bayar|jangan\s+lupa/.test(lower)) return '';
  if (/(pembayaran|bayar)\s+(tagihan|cicilan)|(tagihan|cicilan)[^.!]{0,40}\b(dibayar|lunas)/.test(lower)) {
    return /\b(diterima|berhasil|sukses|lunas|dibayar)\b/.test(lower) ? 'bayar' : '';
  }
  if (PARSER_PROMO_RE.test(lower) && !PARSER_SUCCESS_RE.test(lower)) return '';
  const used = /(dengan|pakai|pake|menggunakan|via)\s+(s|shopee)\s?pay\s?later|(transaksi|pembayaran|pembelian)\s+(s|shopee)\s?pay\s?later/.test(lower);
  return used && /\b(berhasil|sukses|successful)\b/.test(lower) ? 'beli' : '';
}

/* Hasil untuk dua jenis notifikasi SPayLater. Tanpa nominal: diisi sendiri. */
function payLaterResult_(kind, amounts, text, settings) {
  const own = payLaterAccount_(settings);
  const main = amounts.filter(function (a) { return a.role === 'main' || a.role === 'total'; })[0];
  const amount = main ? main.value : 0;
  const paying = kind === 'bayar';
  const merchant = paying ? '' : extractMerchant(text, 'pengeluaran');
  return {
    status: 'ok', reason: '', source: 'SPayLater', type: paying ? 'pindah' : 'pengeluaran', amount: amount, fee: 0,
    category: paying ? 'antar_rekening' : guessCategory_('pengeluaran', merchant, 'belanja shopee'), merchant: merchant,
    note: paying ? 'Bayar tagihan SPayLater' : 'Pembelian SPayLater', account: paying ? '' : own, toAccount: paying ? own : '',
    review: !amount || !own
  };
}

/* Kartu kredit untuk notifikasi Tokopedia Card: yang namanya menyebut Tokopedia,
   atau satu-satunya kartu kredit yang dipakai. */
function tokopediaCard_(settings) {
  const cards = ((settings && settings.accounts) || []).filter(function (a) { return a.kind === 'kartu' && a.active !== false; });
  const named = cards.filter(function (a) { return /tokopedia|tokped/i.test(a.name || ''); })[0];
  if (named) return named.id;
  return cards.length === 1 ? cards[0].id : '';
}

/** Bank atau dompet lain yang disebut di teks (untuk sisi lain pindah dana). */
function otherAccountMentioned_(lower, own) {
  const bank = PARSER_BANKS.filter(function (b) { return b[0] !== own && b[1].test(lower); })[0];
  if (bank) return bank[0];
  const wallet = walletMentioned_(lower);
  return wallet && wallet !== own ? wallet : '';
}

/** Pesan berisi kode rahasia (OTP) tidak boleh diproses atau disimpan. */
function isOtpText(text) {
  return /\botp\b|one[- ]?time\s*(password|pin|code|passcode)|kode\s+(verifikasi|otorisasi|aktivasi|keamanan|rahasia)|verification\s+code/i.test(String(text || ''));
}

/** Membulatkan ke sen (2 desimal). */
function cents_(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/** "1.250.000", "50,000.00", "7.000.000,87", "1,5" + "juta" -> angka rupiah. */
function parseRupiahNumber(raw, suffix) {
  let s = String(raw || '').replace(/[.,]+$/, '');
  if (!/\d/.test(s)) return NaN;
  const unit = String(suffix || '').toLowerCase();
  if (unit) {
    const base = parseFloat(s.replace(/\./g, '').replace(',', '.'));
    return Math.round(base * (unit === 'jt' || unit === 'juta' ? 1000000 : 1000));
  }
  /* Pemisah yang diikuti 1 atau 2 angka di ujung adalah desimal. */
  const decimals = s.match(/^(.*\d)[.,](\d{1,2})$/);
  if (decimals) return cents_(parseInt(decimals[1].replace(/[.,]/g, ''), 10) + Number('0.' + decimals[2]));
  return parseInt(s.replace(/[.,]/g, ''), 10);
}

/** Peran sebuah angka rupiah berdasarkan kata di depannya. */
function amountRole_(prefix) {
  if (/(\bhingga|\bs\/d|\bs\.d\.|\bsampai(\s+dengan)?|\bup\s*to|\bmaks(imal|\.)?|\bmin(imal|\.)?)\s*:?\s*$/.test(prefix)) return 'promo';
  if (/(\bbiaya(\s+(admin(istrasi)?|transaksi|layanan|transfer|penanganan|bulanan|tarik\s+tunai|antar\s*bank|bi[- ]?fast|bifast))*|\badmin(istrasi)?(\s+fee)?|\bfee|ongkos\s+transfer)\s*(sebesar|senilai)?\s*[:=-]?\s*$/.test(prefix)) return 'fee';
  if (/(sisa|total)\s+(saldo|limit|kuota)[^.\n!?]{0,30}$/.test(prefix)) return 'balance';
  if (/saldo[^.\n!?]{0,20}\b(akhir|saat\s+ini|sekarang|tersisa|tersedia|menjadi)\b[^.\n!?]{0,15}$/.test(prefix)) return 'balance';
  const bal = prefix.match(/\b(saldo|balance|limit)\b[^.\n!?]{0,30}$/);
  if (bal) {
    const before = prefix.slice(0, bal.index);
    const after = prefix.slice(bal.index);
    const moving = /\b(bertambah|berkurang|masuk|keluar|terpotong|dipotong|ditambahkan|dikirim|terkirim)\b[^.\n]{0,20}$/.test(after) ||
      /(top\s?up|isi(\s+ulang)?|pengisian|tambah|dari|pakai|menggunakan|dengan|via|ke|kirim|terima|menerima)\s+$/.test(before);
    if (!moving) return 'balance';
  }
  if (/\btotal(\s+(pembayaran|transaksi|bayar|tagihan|dibayar))?\s*(sebesar)?\s*[:=]?\s*$/.test(prefix)) return 'total';
  return 'main';
}

/** Semua angka rupiah di dalam teks, lengkap dengan perannya. */
function findAmounts(text) {
  const source = String(text || '');
  const lower = source.toLowerCase();
  const re = /(^|[^a-z]|sebesar|senilai)(rp\.?|idr)\s*(\d[\d.,]*)(?:\s*(ribu|rb|juta|jt)(?![a-z]))?/g;
  const list = [];
  let m;
  while ((m = re.exec(lower)) !== null) {
    const at = m.index + m[1].length;
    const value = parseRupiahNumber(m[3], m[4]);
    if (!isFinite(value) || value <= 0) continue;
    const prefix = lower.slice(Math.max(0, at - 45), at);
    list.push({ value: value, role: amountRole_(prefix.replace(/[+\-−]\s*$/, '')) });
  }
  return list;
}

/** Memilih nominal utama dan biaya admin dari daftar angka. */
function pickAmounts_(list, lower) {
  const usable = list.filter(function (a) { return a.role !== 'promo'; });
  const fees = usable.filter(function (a) { return a.role === 'fee'; });
  const balances = usable.filter(function (a) { return a.role === 'balance'; });
  const mains = usable.filter(function (a) { return a.role === 'main' || a.role === 'total'; });
  const fee = fees.length ? fees[0].value : 0;
  if (!mains.length) {
    if (fees.length) return { amount: fee, fee: 0, onlyFee: true };
    if (balances.length && /(pembayaran|transfer|pembelian|top\s?up|tarik|setor|diterima|masuk|bayar|transaksi)/.test(lower)) {
      return { amount: balances[0].value, fee: 0, weak: true };
    }
    return null;
  }
  const first = mains.filter(function (a) { return a.role === 'main'; })[0] || mains[0];
  let amount = first.value;
  if (fee > 0) {
    let matched = false;
    mains.forEach(function (a) {
      mains.forEach(function (b) {
        if (!matched && a !== b && cents_(a.value - fee) === b.value) { amount = b.value; matched = true; }
      });
    });
    if (!matched && mains.length === 1 && (mains[0].role === 'total' || /(sudah\s+)?termasuk\s+(biaya|admin|fee)/.test(lower))) {
      amount = cents_(mains[0].value - fee);
    }
  }
  if (amount <= 0) return { amount: first.value, fee: 0, weak: true };
  return { amount: amount, fee: fee };
}

const PARSER_PROMO_RE = /\b(promo|diskon|voucher|dapatkan|nikmati|menangkan|undian|gratis|buruan|hanya\s+hari\s+ini|s&k|syarat\s+(dan|&)\s+ketentuan|klaim|penawaran|spesial\s+untuk|yuk)\b/;
const PARSER_SUCCESS_RE = /(transaksi|pembayaran|transfer|pembelian|top\s?up|tarik\s+tunai|setor\s+tunai|qris)[^.\n]{0,70}\b(berhasil|sukses|successful)|\b(berhasil|sukses|successful)\b[^.\n]{0,50}\b(transfer|membayar|dibayar|bayar|dilakukan|top\s?up|sebesar)|\b(kamu|anda)\s+(telah\s+|baru\s+saja\s+)?(menerima|membayar|transfer|mengirim)|dikreditkan|\bdidebe?t|\bdidebit|\b(dana|uang)\s+masuk\b|m-transfer\s*:\s*berhasil/;

/* Ajakan penutup bank, misalnya "Login ke Livin' by Mandiri untuk cek Mutasi Transaksi.",
   bukan peringatan keamanan. Kalimat ini dibuang sebelum teks dibaca. */
const PARSER_CTA_RE = /\b(?:silakan\s+|segera\s+)?log\s?in\s+(?:ke|di|pada)\s+[^.!?\n]{1,40}?\s+untuk\b(?:\s+(?:cek|mengecek|lihat|melihat|info)\b[^.!?\n]*|\s*(?=\u2026|\.|$))[.!?\u2026]*/gi;

/** Alasan sebuah notifikasi harus diabaikan, atau null bila lanjut. */
function ignoreReason_(lower) {
  const text = lower.replace(/tidak\s+dapat\s+dibatalkan/g, ' ');
  if (/\b(gagal|ditolak|dibatalkan|batal|failed|declined|expired|kedaluwarsa|kadaluarsa)\b|tidak\s+(berhasil|dapat\s+diproses)|belum\s+berhasil/.test(text)) return 'gagal';
  if (/(ringkasan|rekap(itulasi)?\b|laporan\s+(bulanan|mingguan)|monthly\s+summary|total\s+(pengeluaran|pemasukan)(mu|\s+kamu|\s+anda)?\s+(minggu|bulan))/.test(text)) return 'ringkasan';
  if (/\blog\s?in\b|berhasil\s+masuk\s+ke\s+(akun|aplikasi)|perangkat\s+baru|(ganti|ubah)\s+(pin|password|kata\s+sandi)/.test(text)) return 'info';
  const done = /\b(berhasil|sukses|successful|telah\s+dibayar|sudah\s+dibayar|lunas)\b/.test(text);
  if (!done && /(jangan\s+lupa|segera\s+(bayar|selesaikan|lakukan)|jatuh\s+tempo|menunggu\s+pembayaran|selesaikan\s+pembayaran|permintaan\s+(uang|pembayaran|dana)|meminta\s+(uang|dana|pembayaran)|minta\s+(uang|dana)\b|tagihan(mu|\s+kamu|\s+anda)\b|\breminder\b|\bpengingat\b)/.test(text)) return 'info';
  if (PARSER_PROMO_RE.test(text) && !PARSER_SUCCESS_RE.test(text)) return 'promo';
  return null;
}

/* Notifikasi "Financial Diary" myBCA: "You spent IDR 2,500.00 at Admin Fee."
   Arahnya pasti dan nama sesudah "at" adalah kategori buatan bank. */
const PARSER_DIARY_RE = /\b(?:you|anda|kamu)\s+(spent|membelanjakan|mengeluarkan|received|earned|got)\s+(?:idr|rp\.?)\s*\d+(?:[.,]\d+)?\s*(?:(?:at|from|on|for|di|dari|untuk)\s+)?([^.|]*)/;
const PARSER_DIARY_CATEGORIES = {
  pengeluaran: [[/shopping|belanja/, 'belanja'], [/food|dining|makan/, 'makan'], [/transportation|transportasi/, 'transportasi'], [/bills?\b|utilit|tagihan/, 'tagihan'],
    [/entertainment|hiburan/, 'hiburan'], [/health|kesehatan/, 'kesehatan'], [/education|pendidikan/, 'pendidikan']],
  pemasukan: [[/salary|payroll|gaji/, 'gaji'], [/transfer/, 'transfer_masuk']]
};
function diaryOf_(flat) {
  const m = PARSER_DIARY_RE.exec(flat);
  if (!m) return null;
  const type = /spent|membelanjakan|mengeluarkan/.test(m[1]) ? 'pengeluaran' : 'pemasukan';
  const place = m[2].trim();
  const hit = PARSER_DIARY_CATEGORIES[type].filter(function (c) { return c[0].test(place); })[0];
  return { type: type, place: place, category: hit ? hit[1] : '', adminFee: type === 'pengeluaran' && /admin\s*fee|biaya\s+adm/.test(place) };
}

/** Menentukan arah uang: pemasukan atau pengeluaran. */
function detectDirection_(text, lower) {
  const diary = diaryOf_(lower);
  if (diary) return { type: diary.type, strong: true };
  if (/(pengembalian\s+dana|dana\s+(telah\s+|sudah\s+)?dikembalikan|dikembalikan\s+ke|\brefund(ed)?\b|\breversal\b)/.test(lower)) {
    return { type: 'pemasukan', strong: true, refund: true };
  }
  const incoming = /\b(kamu|anda|km)\s+(telah\s+|sudah\s+|baru\s+saja\s+|barusan\s+)?(menerima|terima|dikirimi)\b|\bmenerima\s+(uang|transfer|dana|saldo|pembayaran|kiriman)|\bterima\s+(uang|dana|transfer)\b|diterima\s+dari|\b(uang|dana)\s+masuk\b|\btransfer(an)?\s+masuk\b|\b(dana|uang)\b[^.\n]{0,45}\bmasuk\s+ke\b|dikreditkan|\bcredited\b|\+\s*(rp|idr)|saldo[^.\n]{0,35}\b(bertambah|ditambahkan)\b|money\s+in\b|received\s+from|incoming\s+transfer|mengirimi\s+(kamu|anda)/;
  const topUpIn = /saldo[^.\n]{0,35}\b(bertambah|ditambahkan)\b/.test(lower) && /top\s?up|isi\s+(ulang\s+)?saldo|pengisian/.test(lower);
  if (incoming.test(lower) && !topUpIn) return { type: 'pemasukan', strong: true };
  const outgoing = /\b(transfer|kirim|pengiriman)(\s+(uang|dana|saldo))?\s+ke\b|\btransfer\s+(keluar|antar\s*bank)\b|\b(kamu|anda)\s+(telah\s+|sudah\s+|berhasil\s+|baru\s+saja\s+)?(membayar|bayar|transfer|mentransfer|mengirim|kirim|membeli|beli|tarik)|\bpembayaran\b|\bmembayar\b|\bbayar\b|\bpembelian\b|\bmembeli\b|\bdebe?t\b|\bdidebe?t\b|\bdidebit\b|tarik\s+tunai|penarikan|\bqris\b|top\s?up|isi\s+(ulang\s+)?saldo|saldo[^.\n]{0,35}\b(berkurang|terpotong)\b|(^|\s)[-−]\s*(rp|idr)|money\s+out|sent\s+to|\bpaid\b|\bpayment\b|\bpurchase\b|\bwithdraw/;
  if (outgoing.test(lower)) return { type: 'pengeluaran', strong: true };
  if (/\bCR\b/.test(text)) return { type: 'pemasukan', strong: true };
  if (/\bDB\b/.test(text)) return { type: 'pengeluaran', strong: true };
  if (/\bkredit\b(?!\s+(card|pintar))|\bcashback\b|\bditerima\b|\breceived\b|\bincoming\b/.test(lower) && !/kartu\s+kredit/.test(lower)) {
    return { type: 'pemasukan', strong: false };
  }
  if (/\btransfer\b|\btrf\b|\btrsf\b/.test(lower)) return { type: 'pengeluaran', strong: false };
  if (/transaksi|berhasil|sukses|successful|\btrx\b/.test(lower)) return { type: 'pengeluaran', strong: false };
  return null;
}

/* "Budi transfer Rp50.000": pengirimnya orang lain, jadi uang masuk. */
const PARSER_NOT_A_SENDER = /,|\b(kamu|km|anda|lo|lu|berhasil|sukses|selesai|pembayaran|bayar|biaya|transaksi|proses|pengiriman|permintaan|kirim|transfer|top|yeay|yay|hore|sip|oke|ok|mantap|asik|asyik|hai|halo|wah|yes|done|kini|mau|bisa|gagal|saldo|dana|uang|nominal|total|jumlah|info|notifikasi|status|bukti|riwayat|jadwal|auto|instan|instant|dengan|via|untuk|dari|ke)\b/;
function senderTransfer_(flat) {
  const re = /(?:^|[.!?|]\s*)([^.!?|]*?)\b(?:transfer|ngirim|kirim|mengirim)\s+(?:uang\s+)?(?:rp|idr)/g;
  let m;
  while ((m = re.exec(flat)) !== null) {
    const who = m[1].replace(/\b(udah|sudah|telah|baru|barusan|aja|saja)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (/[a-z]{2}/.test(who) && who.split(' ').length <= 4 && !PARSER_NOT_A_SENDER.test(who)) return true;
  }
  return false;
}

/* Dompet digital: "terima" menambah saldo, "transfer/transferan" menguranginya.
   null bila notifikasinya bukan soal kirim atau terima uang. */
function walletTransfer_(flat) {
  if (/top\s?up|isi(\s+ulang)?\s+saldo|pengisian/.test(flat)) return null;
  const incoming = { type: 'pemasukan', strong: true, category: 'transfer_masuk' };
  const outgoing = { type: 'pengeluaran', strong: true, category: 'transfer_keluar' };
  if (/\b(dana|uang)\s+masuk\b/.test(flat)) return incoming;
  if (/\b(dana|uang)\s+keluar\b/.test(flat)) return outgoing;
  /* "Transaksi masuk" dan "transaksi keluar" jelas arahnya. Kata "transaksi" saja
     tetap pengeluaran yang perlu dicek (lihat detectDirection_). */
  if (/\btransaksi\s+masuk\b/.test(flat)) return incoming;
  if (/\btransaksi\s+keluar\b/.test(flat)) return { type: 'pengeluaran', strong: true };
  /* "Transferan dari Budi", juga yang berlanjut "masuk ke GoPay": uang masuk. */
  if (/\btransferan\s+dari\s+(?!(saldo|gopay|dana|ovo|shopeepay)\b)|\btransfer\s+dari\s+(?!(saldo|gopay|dana|ovo|shopeepay)\b)[^.]{0,30}\bke\s+(saldo|gopay|dana|ovo|shopeepay)\b/.test(flat)) return incoming;
  /* "Transferanmu sudah diterima Budi": uangmu yang keluar. */
  if (/\btransfer(an)?\s?(mu\b|(kamu|anda)\b[^.]{0,60}\bditerima\b(?!\s+dari))/.test(flat)) return outgoing;
  if (/\b(transfer(an)?|kirim|ngirim|mengirim|dikirim)\b[^.]{0,30}\bke\s+(kamu|km)\b|\b(ngirimin|mengirimi|kirimin|dikirimi)\s+(kamu|km)\b/.test(flat)) return incoming;
  if (senderTransfer_(flat) && !/\bke\s+(?!kamu\b|km\b)/.test(flat)) return incoming;
  const mine = /\b(kamu|km|anda)\s+(\S+\s+){0,2}(terima|menerima|nerima|dapat|dapet)\b/.test(flat);
  if (!mine && /\b(transfer(an)?|kirim)\b[^.]{0,40}\bke\s+(?!kamu\b|km\b)/.test(flat)) {
    return /\btransfer(an)?\b/.test(flat) ? outgoing : null;
  }
  if (/\b(terima|menerima|nerima)\b(?!\s*kasih)|\bditerima\s+dari\b|\b(dapat|dapet)\s+(transfer(an)?|kiriman|uang)\b|\btransfer(an)?\s+masuk\b/.test(flat) ||
    (/\btransfer(an)?\b[^.]{0,40}\bdari\b/.test(flat) && !/\bke\b/.test(flat))) return incoming;
  if (/\btransfer(an)?\b/.test(flat)) return outgoing;
  /* "Saldo dipotong": keluar, tanpa memaksakan kategori transfer. */
  return /\bdipotong\b/.test(flat) ? { type: 'pengeluaran', strong: true } : null;
}

/** Merapikan calon nama merchant atau orang. */
function cleanMerchant_(raw) {
  let s = String(raw || '');
  s = s.split(/\s+(?=(?:sebesar|senilai|sejumlah|rp\.?\s*\d|idr\s*\d|berhasil|sukses|successful|pada|tanggal|tgl\.?|pukul|jam\b|dengan|via|menggunakan|pakai|pake|dari|ke\b|kepada|telah|sudah|ref\b|no\.))/i)[0];
  s = s.split(/(?:\s*(?:rp\.?|idr)\s*\d)/i)[0];
  s = s.split(/(?<!\b(?:PT|CV|RS|DR|HJ|ST|JL|pt|cv|rs|dr|Dr|Hj|St|Jl))\.(?:\s|$)/)[0];
  /* "rekening 1234567890 a/n BUDI" atau "1234567890 BUDI" cukup diambil namanya. */
  s = s.replace(/^\s*(?:(?:no\.?\s*)?rek(?:ening)?\.?\s*)?\d[\d -]{5,}\s+(?:a\/n\.?\s+)?/i, '');
  s = s.replace(/\d{8,}/g, function (d) { return '••••' + d.slice(-4); });
  s = s.replace(/\s+/g, ' ').replace(/^[\s"'*:-]+/, '').replace(/[\s.:;()"'*-]+$/, '').trim();
  if (s.length < 2) return '';
  if (/^(rekening|rek\b|no\.?\s*rek|va\b|virtual\s*account|akun|aplikasi|app\b|mybca|bca\s*mobile|livin|brimo|jenius|saldo|kamu|anda|tanggal|pukul|jam\b|\d|•)/i.test(s)) return '';
  return s.slice(0, 40).trim();
}

/** Mencari nama merchant atau lawan transaksi. */
function extractMerchant(text, type) {
  const source = String(text || '');
  const words = type === 'pemasukan' ? 'dari|from|oleh' : 'ke|kepada|di|pada|to|at|merchant';
  const re = new RegExp('(?:^|[\\s(])(?:' + words + ')\\s*:?\\s+(?=([^\\n,;!|]{2,60}))', 'gi');
  let m;
  while ((m = re.exec(source)) !== null) {
    const found = cleanMerchant_(m[1]);
    if (found) return found;
  }
  const owner = source.match(/\ba\/n\.?\s+([A-Za-z][A-Za-z .'-]{1,40})/i);
  return owner ? cleanMerchant_(owner[1]) : '';
}

/** Dompet digital yang disebut di teks (untuk mendeteksi top up). */
function walletMentioned_(lower) {
  if (/shopee\s?pay/.test(lower)) return 'shopeepay';
  if (/go-?pay\b|\bgojek\b/.test(lower)) return 'gopay';
  if (/\bovo\b/.test(lower)) return 'ovo';
  if (/(top\s?up|isi(\s+ulang)?\s+saldo)\s+(e-?wallet\s+)?dana\b|\bke\s+(saldo\s+|akun\s+|e-?wallet\s+)?dana\b(?!\s+(bantuan|darurat|pensiun|pendidikan|haji))|\bsaldo\s+dana\b|\bwallet\s+dana\b/.test(lower)) return 'dana';
  return null;
}

const PARSER_EXPENSE_CATEGORIES = [
  ['makan', /\b(ramen|udon|sushi|noodles?|burger|steak|dimsum|soto|geprek|boba|warung|resto|restoran|restaurant|cafe|kafe|kopi|coffee|starbucks|mcd|mcdonald'?s?|kfc|pizza|bakso|mie|ayam|sate|nasi|martabak|gofood|grabfood|shopeefood|food|bakery|roti|jco|dunkin|chatime|hokben|solaria|janji\s+jiwa|kenangan|mixue|warteg|kedai)\b/],
  ['transportasi', /\b(gojek|goride|gocar|grab(?!food)|grabbike|grabcar|maxim|transjakarta|mrt|lrt|krl|commuter|kai|kereta|tol|jasa\s?marga|parkir|pertamina|shell|bp\s+akr|spbu|bensin|bbm|blue\s?bird|taksi|taxi|damri|travel|garuda|lion\s+air|citilink|airasia|traveloka|tiket\.com|e-?toll|flazz|bengkel)\b/],
  ['tagihan', /\b(pln|listrik|token|pdam|telkom|indihome|biznet|first\s+media|myrepublic|pulsa|paket\s+data|telkomsel|xl|indosat|smartfren|tri|bpjs|asuransi|cicilan|angsuran|pajak|samsat|internet|iuran|tagihan)\b/],
  ['hiburan', /\b(netflix|spotify|youtube|disney|vidio|prime\s+video|steam|playstation|google\s+play|app\s+store|apple\.com|cinema|xxi|cgv|cinepolis|bioskop|game|diamond)\b/],
  ['kesehatan', /\b(apotek|apotik|kimia\s+farma|century|guardian|watsons?|klinik|rumah\s+sakit|rs|dokter|lab|laboratorium|prodia|halodoc|alodokter|optik)\b/],
  ['belanja', /\b(indomaret|alfamart|alfamidi|lawson|circle\s?k|hypermart|transmart|carrefour|superindo|lotte|tokopedia|shopee(?!pay|food)|lazada|blibli|bukalapak|tiktok\s+shop|zalora|uniqlo|h&m|miniso|ace\s+hardware|ikea|mr\.?\s?diy|gramedia|supermarket|minimarket|toko)\b/],
  ['pendidikan', /\b(sekolah|spp|universitas|kampus|kursus|les|ruangguru|zenius|udemy|coursera)\b/],
  ['rumah', /\b(kontrakan|sewa|kost|kos|ipl|furniture|bangunan|material)\b/]
];

function guessCategory_(type, merchant, lower) {
  const m = String(merchant || '').toLowerCase();
  if (type === 'pengeluaran') {
    for (let pass = 0; pass < 2; pass++) {
      const hay = pass === 0 ? m : lower;
      for (let i = 0; i < PARSER_EXPENSE_CATEGORIES.length; i++) {
        if (PARSER_EXPENSE_CATEGORIES[i][1].test(hay)) return PARSER_EXPENSE_CATEGORIES[i][0];
      }
    }
    return /\b(transfer|kirim|trf|trsf)\b/.test(lower) ? 'transfer_keluar' : 'lainnya';
  }
  if (/\b(gaji|salary|payroll|thr)\b/.test(lower)) return 'gaji';
  if (/\b(bonus|insentif|komisi|cashback)\b/.test(lower)) return 'bonus';
  if (/\b(dividen|bunga|reksa\s?dana|bibit|ajaib|stockbit|saham|obligasi|deposito|imbal\s+hasil)\b/.test(lower)) return 'investasi';
  if (/\b(transfer|masuk|menerima|terima|dikirimi|trf|trsf|cr)\b/.test(lower)) return 'transfer_masuk';
  return 'lainnya';
}

/**
 * Fungsi utama pembaca notifikasi.
 * input = { app, title, subtitle, body, settings }
 */
function parseNotification(input) {
  const data = input || {};
  const settings = data.settings || {};
  const source = normalizeSource(data.app);
  const full = [data.title, data.subtitle, data.body]
    .filter(function (v) { return v; }).join('. ').replace(/\s+/g, ' ').trim();
  const text = full.replace(PARSER_CTA_RE, ' ').replace(/\s+/g, ' ').trim();
  const lower = text.toLowerCase();
  const ignored = function (reason) { return { status: 'ignored', reason: reason, source: source }; };

  if (!text) return ignored('kosong');
  if (isOtpText(full)) return ignored('otp');
  /* Tanpa pemisah ribuan, supaya titik di dalam angka tidak dianggap akhir kalimat. */
  const flat = lower.replace(/(\d)[.,](?=\d)/g, '$1');
  const later = payLaterKind_(flat);
  if (later) return payLaterResult_(later, findAmounts(text), text, settings);
  const reason = ignoreReason_(flat);
  if (reason) return ignored(reason);
  /* Dari aplikasi Tokopedia hanya transaksi kartunya yang dicatat; belanja lain
     sudah dilaporkan aplikasi pembayarnya. */
  if (source === 'Tokopedia Card' && !/(tokopedia\s+card|kartu\s+kredit)/.test(lower)) return ignored('info');

  /* Cicilan kartu kredit BCA tidak memotong saldo dan tidak mengubah limit. */
  if (source === 'myBCA' && /\binstall?e?ment\s+(spending|pending)\b/.test(lower)) return ignored('info');
  const amounts = findAmounts(text);
  if (source === 'myBCA' && amounts.length && PARSER_BCA_CARD_PAYMENT_RE.test(lower)) {
    const cards = bcaCard_(settings);
    return {
      status: 'ok', reason: '', source: source, type: 'pindah', amount: amounts[0].value, fee: 0, category: 'antar_rekening',
      merchant: '', note: 'Bayar kartu kredit/paylater BCA', account: 'mybca', toAccount: cards[0] || '', review: cards.length !== 1
    };
  }
  /* Pembayaran tagihan Tokopedia Card sering tanpa nominal: dicatat sebagai pindah
     dana ke kartu, nominalnya diisi sendiri di aplikasi. */
  if (source === 'Tokopedia Card' && /pembayaran\s+tagihan\s+kartu\s+kredit/.test(lower) && /berhasil/.test(lower)) {
    return {
      status: 'ok', reason: '', source: source, type: 'pindah', amount: amounts.length ? amounts[0].value : 0, fee: 0,
      category: 'antar_rekening', merchant: '', note: 'Bayar tagihan kartu kredit', account: '',
      toAccount: accountOfSource(source, settings), review: true
    };
  }
  if (!amounts.length) return ignored('tanpa_nominal');
  const picked = pickAmounts_(amounts, lower);
  if (!picked) return ignored(amounts.some(function (a) { return a.role === 'promo'; }) ? 'promo' : 'info');

  let direction = detectDirection_(text, flat);
  const diary = diaryOf_(flat);
  if (diary && diary.adminFee) picked.onlyFee = true;
  const moved = walletOfSource(source) && !(direction && direction.refund) ? walletTransfer_(flat) : null;
  if (moved) direction = moved;
  if (picked.onlyFee) direction = { type: 'pengeluaran', strong: true };
  if (!direction) return ignored('tidak_dikenali');

  let type = direction.type;
  let fee = picked.fee || 0;
  const amount = picked.amount;
  const merchant = extractMerchant(text, type).replace(/\s+category$/i, '');
  let category = (diary && diary.category) || guessCategory_(type, merchant, lower);
  /* Kirim atau terima uang yang belum punya kategori lebih tepat diberi kategori transfer. */
  if (direction.category && (category === 'lainnya' || type === 'pemasukan' && category === 'transfer_masuk')) category = direction.category;
  let review = !direction.strong || !!picked.weak;

  const sourceWallet = walletOfSource(source);
  const mentioned = walletMentioned_(lower);
  const topUpWords = /top\s?up|isi(\s+ulang)?\s+saldo|pengisian\s+saldo/.test(lower) &&
    !/top\s?up\s+(game|diamond|voucher|pulsa|paket|token|listrik|e-?toll|e-?money|flazz|kartu)/.test(lower);
  let special = false;

  if (picked.onlyFee) {
    category = 'biaya';
    special = true;
  } else if (direction.refund) {
    category = 'refund';
    special = true;
  } else if (/tarik\s+tunai|penarikan\s+tunai|cash\s+withdrawal|(tarik|penarikan)[^.\n]{0,30}\batm\b/.test(lower)) {
    type = settings.cashAsExpense ? 'pengeluaran' : 'pindah';
    category = 'tarik_tunai';
    special = true;
  } else if (/setor(an)?\s+tunai|cash\s+deposit/.test(lower)) {
    type = 'pindah';
    category = 'tarik_tunai';
    special = true;
  } else if (sourceWallet && (topUpWords || (type === 'pemasukan' && /dari\s+(bank\s+)?(bca|mandiri|bri|bni|cimb|permata|jenius|btpn|danamon|bsi|bank)\b/.test(lower)))) {
    type = 'pindah';
    category = 'topup';
    review = review || !topUpWords;
    special = true;
  } else if (!sourceWallet && type === 'pengeluaran' && mentioned && (topUpWords || /\b(transfer|kirim|va|virtual\s*account|trf|trsf)\b/.test(lower))) {
    const watched = !!(settings.wallets && settings.wallets[mentioned]);
    type = watched ? 'pindah' : 'pengeluaran';
    category = 'topup';
    special = true;
  } else if (type === 'pengeluaran' && topUpWords) {
    category = 'topup';
    special = true;
  }

  const ownWords = (settings.ownKeywords || []).filter(function (k) { return k && String(k).trim().length >= 3; });
  /* "Didebit dari rek. ****1234": itu rekening sumbernya sendiri, bukan tujuan transfer ke rekening milik sendiri. */
  const ownText = lower.replace(/\b(?:dideb[ie]t|terdebit|dipotong|keluar)\s+dari\s+(?:rek(?:ening)?\.?)\s*[*x\u2022\d -]{2,30}/g, ' ');
  const isOwn = ownWords.some(function (k) {
    const esc = String(k).trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(\\bke\\b|\\bdari\\b|kepada|a/n|rekening|rek\\.?)[^.\\n]{0,40}' + esc).test(ownText);
  });
  if (isOwn && !picked.onlyFee) {
    type = 'pindah';
    category = 'antar_rekening';
    review = !!picked.weak;
    special = true;
  }

  if (!special && (category === 'lainnya' || category === 'transfer_keluar')) review = true;
  if (settings.askFee && !fee && type !== 'pindah' && !picked.onlyFee) review = true;
  if (type === 'pemasukan' && fee > amount) { fee = 0; review = true; }

  /* Sumber dana: dari aplikasi pengirim. Pindah dana punya dua sisi. */
  const own = accountOfSource(source, settings);
  let account = own;
  let toAccount = '';
  if (type === 'pindah') {
    if (category === 'tarik_tunai') {
      if (/setor/.test(lower)) { account = 'tunai'; toAccount = own; } else { toAccount = 'tunai'; }
    } else if (category === 'topup' && sourceWallet) {
      account = otherAccountMentioned_(lower, own);
      toAccount = own;
    } else if (category === 'topup') {
      toAccount = mentioned || '';
    } else if (direction.type === 'pemasukan') {
      account = otherAccountMentioned_(lower, own);
      toAccount = own;
    } else {
      toAccount = otherAccountMentioned_(lower, own);
    }
    if (account === toAccount) toAccount = '';
    review = !!picked.weak || !account || !toAccount;
  }
  if (!own) review = true;

  return {
    status: 'ok',
    reason: '',
    source: source,
    type: type,
    amount: amount,
    fee: fee,
    category: category,
    merchant: merchant,
    account: account,
    toAccount: toAccount,
    review: review
  };
}
