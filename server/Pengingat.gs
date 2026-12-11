/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Pengingat.gs
 * Fungsi : Menyimpan pengingat (jadwal apa saja), mencatat saat
 *          selesai, dan mengirim notifikasi pada hari-hari sebelum
 *          jatuh tempo yang kamu pilih serta pada hari H, di jam yang
 *          kamu atur, lewat push ke HP serta email cadangan. Tanggal
 *          dan jamnya mengikuti zona waktu HP.
 *
 * Status: aktif (Outstanding), proses (In Progress), tunda (On Hold),
 * selesai (Completed), batal (Cancelled). Yang sudah lewat jatuh tempo
 * ditagih setiap hari sampai kamu pilih selesai, batalkan, atau tunda
 * ke tanggal dan jam baru.
 *
 * Pengingat berulang dengan "jadwal tetap" pindah sendiri ke jadwal
 * berikutnya setelah harinya lewat (kecuali yang sedang ditunda).
 *
 * Pengingat berulang dengan "autodebit" mencatat sendiri pengeluarannya
 * pada tanggal dan jamnya, bila saldo atau sisa limit sumber dananya
 * cukup, lalu pindah ke jadwal berikutnya. Bila tidak cukup, tidak ada
 * yang dicatat: periode itu ditahan sampai kamu memeriksanya. AROES
 * hanya mencatat; uangnya tetap ditarik oleh bank atau penerbit kartu.
 *
 * Fungsi "jalankanPengingat" dipanggil otomatis tiap 5 menit oleh
 * jadwal yang dibuat setup(). Notifikasi yang gagal dikirim akan
 * dicoba lagi pada putaran berikutnya.
 * ===================================================================== */

const REM_UNITS = ['hari', 'minggu', 'bulan', 'tahun'];
const REM_STATUSES = ['aktif', 'proses', 'tunda', 'selesai', 'batal'];
const REM_STATUS_NAMES = {
  aktif: ['Belum selesai', 'Outstanding'], proses: ['Dikerjakan', 'In Progress'], tunda: ['Ditunda', 'On Hold'],
  selesai: ['Selesai', 'Completed'], batal: ['Dibatalkan', 'Cancelled']
};
function remOpen_(r) { return r.status !== 'selesai' && r.status !== 'batal'; }
const REM_MAX_DAYS = 365;
const REM_MAX_OFFSETS = 10;

/** "Ingatkan n hari sebelumnya": angka bulat 1 sampai 365, urut dari yang terjauh. */
function parseOffsets_(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(',');
  const out = [];
  list.map(Number).forEach(function (n) {
    if (n >= 1 && n <= REM_MAX_DAYS && Math.floor(n) === n && out.indexOf(n) < 0) out.push(n);
  });
  return out.sort(function (a, b) { return b - a; }).slice(0, REM_MAX_OFFSETS);
}

/** Jam pengingat "HH:mm", atau kosong untuk memakai jam bawaan. */
function remTime_(value) {
  const s = str_(value, 5);
  if (s && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) fail_('invalid_time');
  return s;
}

/**
 * Lama acara: kosong berarti 30 menit, "allday" sepanjang hari, selain itu
 * jumlah menit. Aplikasi versi lama tidak mengirimnya: yang lama dipertahankan.
 */
function duration_(value, old) {
  if (value === undefined) return String((old && old.duration) || '');
  const s = String(value === null ? '' : value);
  if (s === '' || s === 'allday') return s;
  if (!/^\d{1,4}$/.test(s) || Number(s) < 1 || Number(s) > 1439) fail_('invalid_duration');
  return Number(s) === 30 ? '' : String(Number(s));
}

function safeLink_(value) {
  let s = str_(value, 500);
  if (!s) return '';
  if (!/^[a-z][a-z0-9+-]*:/i.test(s)) s = 'https://' + s;
  if (!/^https?:\/\/[^\s<>"']+\.[^\s<>"']+$/i.test(s)) fail_('invalid_link');
  return s;
}

function phone_(value) {
  const s = str_(value, 30);
  if (!s) return '';
  const digits = s.replace(/\D/g, '');
  if (!/^\+?[0-9 ().-]+$/.test(s) || digits.length < 6 || digits.length > 16) fail_('invalid_phone');
  return s;
}

function validateReminder_(r, old) {
  if (!r || typeof r !== 'object') fail_('invalid_reminder');
  const title = str_(r.title, 120);
  if (!title) fail_('invalid_title');
  if (!isDate_(r.dueDate)) fail_('invalid_date');
  const repeatEvery = r.repeatEvery ? money_(r.repeatEvery, 0, 'invalid_repeat') : 0;
  if (repeatEvery > 999 || repeatEvery % 1 !== 0) fail_('invalid_repeat');
  if (repeatEvery && REM_UNITS.indexOf(r.repeatUnit) < 0) fail_('invalid_repeat');
  const rem = {
    id: id_(r.id),
    title: title,
    dueDate: r.dueDate,
    category: category_(r.category || 'lainnya'),
    estCost: money_(r.estCost || 0, 0, 'invalid_amount'),
    currency: r.currency ? currencyCode_(r.currency) : (old && old.currency) || 'IDR',
    repeatEvery: repeatEvery,
    repeatUnit: repeatEvery ? r.repeatUnit : '',
    offsets: parseOffsets_(r.offsets).join(','),
    location: str_(r.location, 300),
    link: safeLink_(r.link),
    phone: phone_(r.phone),
    note: str_(r.note, 500),
    status: REM_STATUSES.indexOf(r.status) >= 0 ? r.status : 'aktif',
    createdAt: str_(r.createdAt, 40) || nowIso_(),
    updatedAt: nowIso_(),
    sent: '',
    autoNext: !!(repeatEvery && r.autoNext),
    anchor: repeatEvery ? anchorFor_(r.anchor, r.dueDate) : '',
    notifyTime: remTime_(r.notifyTime),
    duration: duration_(r.duration, old)
  };
  fitAutoDebit_(r, old, rem);
  rem.scope = scope_(r.scope, old, rem.autoDebit);
  return rem;
}

/**
 * Pengingat ini terkait apa: 'dana', 'aset', atau kosong (lainnya).
 * Aplikasi versi lama tidak mengirimnya, jadi yang tersimpan dipertahankan.
 * Autodebit selalu urusan dana.
 */
function scope_(value, old, auto) {
  if (auto) return 'dana';
  const v = value === undefined ? (old && old.scope) || '' : String(value || '');
  return v === 'dana' || v === 'aset' ? v : '';
}

/**
 * Isian autodebit. Aplikasi versi lama tidak mengirimnya, jadi yang sudah
 * tersimpan dipertahankan selama pengingatnya masih berulang dan bernominal.
 */
function fitAutoDebit_(input, old, rem) {
  const sent = input.autoDebit !== undefined;
  let auto = sent ? !!input.autoDebit : !!(old && old.autoDebit);
  const account = input.debitAccount === undefined ? String((old && old.debitAccount) || '') : account_(input.debitAccount);
  if (auto && (!rem.repeatEvery || !(rem.estCost > 0) || !account || account === 'talangan')) {
    if (sent) fail_(!rem.repeatEvery ? 'autodebit_repeat' : !(rem.estCost > 0) ? 'autodebit_amount' : 'autodebit_account');
    auto = false;
  }
  rem.autoDebit = auto;
  rem.debitAccount = auto ? account : '';
  rem.debitHold = '';
  if (!auto) return;
  /* Autodebit memajukan jadwalnya sendiri, supaya tidak ada periode terlewat. */
  rem.autoNext = false;
  const moved = !old || !old.autoDebit || old.dueDate !== rem.dueDate;
  if (moved) {
    /* Tanggal yang sudah lewat tidak ditarik diam-diam: minta diperiksa dulu. */
    if (rem.dueDate < deviceToday_()) rem.debitHold = holdText_(rem.dueDate, 'past', 0);
    return;
  }
  const held = debitHoldOf_(old);
  if (!held || input.retryDebit) return;
  const changed = old.debitAccount !== account || old.estCost !== rem.estCost || old.currency !== rem.currency || old.notifyTime !== rem.notifyTime;
  if (held.reason === 'past' || !changed) rem.debitHold = old.debitHold;
}

/* ---------------------------------------------------------------
 * Pengulangan (aturannya sama dengan pengingat-core.js di aplikasi)
 * --------------------------------------------------------------- */

/** Tanggal acuan menjaga "tiap tanggal 31" tidak bergeser setelah Februari. */
function anchorFor_(anchor, dueDate) {
  return isDate_(anchor) && anchor <= dueDate ? anchor : dueDate;
}

function addInterval_(date, every, unit) {
  const start = Date.parse(date + 'T00:00:00Z');
  if (unit === 'hari' || unit === 'minggu') {
    return new Date(start + every * (unit === 'minggu' ? 7 : 1) * 86400000).toISOString().slice(0, 10);
  }
  const months = unit === 'tahun' ? every * 12 : every;
  const p = date.split('-').map(Number);
  const target = new Date(Date.UTC(p[0], p[1] - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(p[2], last));
  return target.toISOString().slice(0, 10);
}

/** Jadwal pertama pada atau setelah tanggal "min". */
function nextOccurrence_(anchor, every, unit, min) {
  if (min <= anchor) return anchor;
  if (unit === 'hari' || unit === 'minggu') {
    const step = every * (unit === 'minggu' ? 7 : 1);
    return addInterval_(anchor, Math.ceil(daysBetween_(anchor, min) / step) * every, unit);
  }
  const months = every * (unit === 'tahun' ? 12 : 1);
  const a = anchor.split('-').map(Number);
  const b = min.split('-').map(Number);
  let k = Math.max(0, Math.floor(((b[0] - a[0]) * 12 + b[1] - a[1]) / months));
  let date = addInterval_(anchor, k * months, 'bulan');
  while (date < min) date = addInterval_(anchor, ++k * months, 'bulan');
  return date;
}

/** Memajukan jadwal tetap yang harinya sudah lewat. */
function rollReminders_(today) {
  readAll_(SHEETS.reminders).forEach(function (r) {
    if (!remOpen_(r) || r.status === 'tunda' || !r.autoNext || !(r.repeatEvery > 0) || !isDate_(r.dueDate) || r.dueDate >= today) return;
    r.anchor = anchorFor_(r.anchor, r.dueDate);
    r.dueDate = nextOccurrence_(r.anchor, r.repeatEvery, r.repeatUnit, today);
    r.sent = '';
    r.status = 'aktif';
    writeRow_(SHEETS.reminders, r._row, r);
  });
}

function publicReminder_(r) {
  const copy = stripRow_(r);
  delete copy.sent;
  delete copy.calEventId;
  delete copy.calHash;
  copy.offsets = parseOffsets_(r.offsets);
  const list = attList_(r.attachments);
  if (list.length) copy.attachments = list;
  else delete copy.attachments;
  return copy;
}

function remAdd_(r) {
  const rem = validateReminder_(r);
  if (findRowById_(SHEETS.reminders, rem.id)) return;
  appendObj_(SHEETS.reminders, rem);
}

function remUpdate_(r) {
  const old = r && findRowById_(SHEETS.reminders, String(r.id));
  const rem = validateReminder_(r, old);
  if (!old) fail_('not_found');
  rem.createdAt = old.createdAt || rem.createdAt;
  /* Daftar lampiran hanya diubah lewat unggah/hapus lampiran. */
  rem.attachments = old.attachments;
  rem.calEventId = old.calEventId;
  rem.calHash = old.calHash;
  /* Tanggal atau jam diubah: pengingatnya boleh terkirim lagi. */
  rem.sent = old.dueDate === rem.dueDate && old.notifyTime === rem.notifyTime ? old.sent : '';
  writeRow_(SHEETS.reminders, old._row, rem);
}

function remDelete_(id) {
  const old = findRowById_(SHEETS.reminders, id_(id));
  if (!old) return;
  calForget_(old);
  trash_('pengingat', old);
  sheet_(SHEETS.reminders).deleteRow(old._row);
  inboxDrop_('rem', old.id);
  attList_(old.attachments).forEach(function (a) { attTrash_(a.id); });
}

/**
 * Menandai selesai atau membatalkan satu jadwal: simpan riwayat, catat atau
 * kaitkan pengeluaran, lalu atur jadwal berikutnya.
 */
function remComplete_(op) {
  const entry = op.entry || {};
  const entryId = id_(entry.id);
  if (findRowById_(SHEETS.reminderLog, entryId)) return;
  const rem = findRowById_(SHEETS.reminders, id_(op.id));
  if (!rem) fail_('not_found');
  if (!isDate_(entry.doneDate)) fail_('invalid_date');
  /* HP yang belum sinkron: periode ini sudah dicatat autodebit. */
  if (rem.autoDebit && readAll_(SHEETS.reminderLog).some(function (x) {
    return x.reminderId === rem.id && x.dueDate === entry.dueDate && String(x.id).indexOf('al-') === 0;
  })) fail_('already_autodebited');
  const cancelled = op.action === 'batal';
  const cost = cancelled ? 0 : money_(entry.cost || 0, 0, 'invalid_amount');
  const fee = cancelled ? 0 : money_(entry.fee || 0, 0, 'invalid_fee');
  const next = op.nextDue ? String(op.nextDue) : '';
  if (next && !isDate_(next)) fail_('invalid_date');
  const tx = op.tx && !cancelled ? validateTx_(op.tx) : null;
  if (tx) tx.reminderId = rem.id;
  const assetId = entry.assetId && !cancelled ? id_(entry.assetId) : '';

  const added = tx ? txAdd_(tx) : null;
  /* Transaksi yang sudah dicatat sendiri lalu dikaitkan ke pengingat ini. */
  let linked = null;
  if (!tx && !cancelled && entry.txId) {
    linked = findRowById_(SHEETS.tx, id_(entry.txId));
    if (linked && linked.reminderId !== rem.id) {
      linked.reminderId = rem.id;
      writeRow_(SHEETS.tx, linked._row, linked);
    }
  }
  const used = tx || linked;
  const own = rem.currency || 'IDR';
  const currency = used ? used.currency || 'IDR' : entry.currency ? currencyCode_(entry.currency) : own;
  appendObj_(SHEETS.reminderLog, {
    id: entryId, reminderId: rem.id, title: rem.title, doneDate: entry.doneDate,
    dueDate: isDate_(entry.dueDate) ? entry.dueDate : rem.dueDate,
    cost: cost, fee: fee, txId: used ? used.id : '', note: str_(entry.note, 500), createdAt: nowIso_(),
    currency: currency, action: cancelled ? 'batal' : '',
    /* Perkiraan hanya disimpan bila mata uangnya sama, supaya bisa dibandingkan. */
    estCost: currency === own ? rem.estCost || 0 : 0, assetId: assetId
  });
  if (next) {
    /* Aplikasi 1.8.5: jadwal yang selesai disimpan sendiri sebagai Selesai,
       dan jadwal berikutnya melanjutkan pengingat ini. */
    if (op.archive && !cancelled) archiveDone_(rem, op.archive);
    rem.dueDate = next;
    rem.anchor = rem.repeatEvery ? anchorFor_(op.nextAnchor, next) : '';
    rem.status = 'aktif';
    rem.sent = '';
  } else {
    rem.status = cancelled ? 'batal' : 'selesai';
  }
  rem.debitHold = '';
  rem.updatedAt = nowIso_();
  writeRow_(SHEETS.reminders, rem._row, rem);
  inboxMark_('rem', rem.id);
  return added;
}

/**
 * Salinan jadwal yang baru selesai. Lampiran asli tinggal di salinan ini;
 * pengingat lanjutannya mendapat duplikat file hanya bila kamu memintanya.
 */
function archiveDone_(rem, archive) {
  const id = id_(archive.id);
  if (findRowById_(SHEETS.reminders, id)) return;
  const done = Object.assign({}, rem, {
    id: id, status: 'selesai', autoNext: false, autoDebit: false, debitAccount: '', debitHold: '',
    sent: '', calEventId: '', calHash: '', updatedAt: nowIso_()
  });
  delete done._row;
  appendObj_(SHEETS.reminders, done);
  const copies = [];
  if (archive.copyFiles) {
    attList_(rem.attachments).forEach(function (a, i) {
      try {
        const file = DriveApp.getFileById(a.id).makeCopy(rem.dueDate + ' salinan ' + a.name, attFolder_());
        copies.push({ id: file.getId(), ref: 'copy-' + id.slice(-40) + '-' + i, name: a.name, mime: a.mime, size: a.size, at: nowIso_() });
      } catch (e) {
        console.error(e);
      }
    });
  }
  rem.attachments = copies.length ? JSON.stringify(copies) : '';
}

/* ---------------------------------------------------------------
 * Autodebit
 * --------------------------------------------------------------- */

const AUTO_MAX_PERIODS = 12;
/* Catatan yang sama (diisi sendiri atau dari notifikasi bank) dicari sejauh ini. */
const AUTO_MATCH_DAYS = 3;

function holdText_(due, reason, short) { return due + '|' + reason + '|' + (short || 0); }

/** Penahanan yang berlaku untuk jadwal saat ini, atau null. */
function debitHoldOf_(r) {
  const parts = String((r && r.debitHold) || '').split('|');
  return parts[0] && parts[0] === r.dueDate ? { reason: parts[1], short: Number(parts[2]) || 0 } : null;
}

/* Harus sama dengan tebakan jenis sumber dana di kategori.js. */
const GUESS_INVEST = /reksa|saham|\bbibit\b|ajaib|stockbit|bareksa|pluang|\bemas\b|\bgold\b|kripto|crypto|indodax|binance|\bpintu\b|obligasi|\bsbn\b|invest/;
const GUESS_CARD = /kredit|credit|pay ?later|\bcc\b|kredivo|akulaku|\bvisa\b|master ?card|\bamex\b|cicilan/;

/** Kartu kredit atau paylater: yang diperiksa sisa limitnya, bukan saldo. */
function isCreditAccount_(account) {
  if (ACCOUNT_BUILTIN.indexOf(account.id) >= 0) return false;
  if (ACCOUNT_KINDS.indexOf(account.kind) >= 0) return account.kind === 'kartu';
  const text = String(account.name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  return !GUESS_INVEST.test(text) && GUESS_CARD.test(text);
}

/** Saldo satu sumber dana. Rumusnya sama dengan insights.js di aplikasi. */
function accountBalance_(rows, account) {
  const filled = account.opening !== null && account.opening !== undefined && account.opening !== '';
  return cents_(rows.reduce(function (total, t) {
    if (filled && !(t.date > account.openingDate || (t.date === account.openingDate && String(t.createdAt || '') > account.openingAt))) return total;
    const fee = t.fee || 0;
    if (t.type === 'pemasukan') return t.account === account.id ? total + t.amount - fee : total;
    if (t.type === 'pengeluaran') return t.account === account.id ? total - t.amount - fee : total;
    if (t.account === account.id) total -= t.amount + fee;
    if (t.toAccount === account.id) total += t.toAmount > 0 ? t.toAmount : t.amount;
    return total;
  }, filled ? Number(account.opening) : 0));
}

/** Bisa ditarik atau tidak. Mengembalikan null bila cukup. */
function debitBlock_(r, settings, rows) {
  const account = settings.accounts.filter(function (a) { return a.id === r.debitAccount; })[0];
  if (!account || account.active === false) return { reason: 'account', short: 0 };
  /* Mata uang tagihan berbeda: diperkirakan dengan kurs; tanpa kurs ditahan. */
  const need = convert_(r.estCost, r.currency || 'IDR', account.currency || 'IDR', settings);
  if (need === null) return { reason: 'currency', short: 0 };
  let available;
  if (isCreditAccount_(account)) {
    const cap = effectiveLimit_(account, today_());
    if (cap === null || cap === undefined || cap === '') return { reason: 'nolimit', short: 0 };
    available = Number(cap) + accountBalance_(rows, account);
  } else {
    if (account.opening === null || account.opening === undefined || account.opening === '') return { reason: 'nobalance', short: 0 };
    available = accountBalance_(rows, account);
  }
  const short = cents_(need - Math.max(0, available));
  return short > 0 ? { reason: 'funds', short: short } : null;
}

/* Kata yang terlalu umum untuk mengenali tagihan yang sama. */
const BILL_WORDS = ['langganan', 'tagihan', 'bayar', 'pembayaran', 'bulanan', 'tahunan', 'mingguan', 'autodebit', 'debit', 'auto',
  'subscription', 'bill', 'payment', 'monthly', 'yearly', 'cicilan', 'angsuran', 'iuran', 'premi', 'kartu', 'kredit', 'credit',
  'card', 'paylater', 'premium', 'paket', 'family', 'dari', 'untuk', 'transaksi', 'com', 'the'];

/** Apakah nama pengingat muncul di merchant, catatan, atau teks notifikasi? */
function sameBill_(title, text) {
  const split = function (s) { return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w; }); };
  const words = split(title).filter(function (w) { return w.length >= 3 && BILL_WORDS.indexOf(w) < 0; });
  if (!words.length) return false;
  const tokens = split(text);
  const joined = tokens.join('');
  const long = words.filter(function (w) { return w.length >= 5; });
  if (long.length) return long.some(function (w) { return joined.indexOf(w) >= 0; });
  return words.every(function (w) { return tokens.indexOf(w) >= 0; });
}

function matchDays_(r) {
  return r.repeatUnit === 'hari' && r.repeatEvery <= AUTO_MATCH_DAYS ? 0 : AUTO_MATCH_DAYS;
}

/** Pengeluaran yang sudah tercatat untuk periode ini, supaya tidak dobel. */
function findPaidTx_(rows, r, today) {
  const from = addInterval_(r.dueDate, -matchDays_(r), 'hari');
  return rows.filter(function (t) {
    return t.type === 'pengeluaran' && t.source !== 'autodebit' && !t.reminderId && t.date >= from && t.date <= today &&
      Math.abs(t.amount - r.estCost) < 0.001 && (t.currency || 'IDR') === (r.currency || 'IDR') &&
      sameBill_(r.title, [t.merchant, t.note, t.raw].join(' '));
  })[0] || null;
}

/**
 * Menjalankan autodebit yang waktunya sudah tiba. Mengembalikan transaksi
 * yang baru dicatat dan periode yang baru ditahan, untuk diberitahukan.
 */
function runAutoDebits_(now) {
  const out = { created: [], held: [], dup: [] };
  const list = readAll_(SHEETS.reminders).filter(function (r) {
    return r.autoDebit && r.repeatEvery > 0 && remOpen_(r) && isDate_(r.dueDate);
  });
  if (!list.length) return out;
  const settings = getSettings_();
  const zone = deviceZone_();
  const today = Utilities.formatDate(now, zone, 'yyyy-MM-dd');
  const clock = Utilities.formatDate(now, zone, 'HH:mm');
  const usual = ('0' + settings.notify.hour).slice(-2) + ':00';
  let rows = null;
  let log = null;

  list.forEach(function (r) {
    for (let i = 0; i < AUTO_MAX_PERIODS; i++) {
      const time = r.notifyTime || usual;
      if (r.dueDate > today || (r.dueDate === today && clock < time)) return;
      rows = rows || readAll_(SHEETS.tx);
      log = log || readAll_(SHEETS.reminderLog);
      /* ID tetap per periode: kalau terputus di tengah, tidak tercatat dua kali. */
      const key = r.dueDate.replace(/-/g, '') + '-' + r.id.slice(-40);
      const done = log.some(function (x) { return x.reminderId === r.id && x.dueDate === r.dueDate; });
      if (!done) {
        let tx = rows.filter(function (t) { return t.id === 'ad-' + key; })[0] || null;
        if (!tx) {
          if (debitHoldOf_(r)) return;
          tx = findPaidTx_(rows, r, today);
          if (tx) {
            tx.reminderId = r.id;
            writeRow_(SHEETS.tx, tx._row, tx);
          } else {
            const block = debitBlock_(r, settings, rows);
            if (block) {
              holdDebit_(r, block, now);
              out.held.push({ r: r, reason: block.reason });
              return;
            }
            const paying = settings.accounts.filter(function (a) { return a.id === r.debitAccount; })[0];
            const own = r.currency || 'IDR';
            const code = (paying && paying.currency) || 'IDR';
            const foreign = own !== code;
            tx = txAdd_({
              id: 'ad-' + key, date: r.dueDate, time: time, type: 'pengeluaran', amount: foreign ? convert_(r.estCost, own, code, settings) : r.estCost, fee: 0,
              category: r.category, note: r.title, source: 'autodebit', createdAt: now.toISOString(),
              account: r.debitAccount, reminderId: r.id, currency: code,
              fxCurrency: foreign ? own : '', fxAmount: foreign ? r.estCost : 0, fxAuto: foreign, review: foreign && !settings.trustAuto
            });
            if (!tx) tx = findRowById_(SHEETS.held, 'ad-' + key);
            else if (tx.held) out.dup.push(tx);
            else { rows.push(tx); out.created.push(tx); }
          }
        }
        const entry = {
          id: 'al-' + key, reminderId: r.id, title: r.title, doneDate: tx.date, dueDate: r.dueDate,
          cost: tx.amount, fee: tx.fee || 0, txId: tx.id, note: '', createdAt: now.toISOString(), currency: tx.currency || 'IDR',
          action: '', estCost: (tx.currency || 'IDR') === (r.currency || 'IDR') ? r.estCost || 0 : 0, assetId: ''
        };
        appendObj_(SHEETS.reminderLog, entry);
        log.push(entry);
      }
      r.anchor = anchorFor_(r.anchor, r.dueDate);
      r.dueDate = nextOccurrence_(r.anchor, r.repeatEvery, r.repeatUnit, addInterval_(r.dueDate, 1, 'hari'));
      r.status = 'aktif';
      r.sent = '';
      r.debitHold = '';
      r.updatedAt = now.toISOString();
      writeRow_(SHEETS.reminders, r._row, r);
      inboxMark_('rem', r.id);
    }
  });
  return out;
}

function holdDebit_(r, block, now) {
  r.debitHold = holdText_(r.dueDate, block.reason, block.short);
  r.updatedAt = now.toISOString();
  writeRow_(SHEETS.reminders, r._row, r);
  inboxHold_(r, block.reason, now);
}

/* ---------------------------------------------------------------
 * Pengiriman otomatis
 * --------------------------------------------------------------- */

/** Dipanggil oleh jadwal otomatis. Jangan diganti namanya. */
function jalankanPengingat() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    /* Pemasangan lama masih berjadwal tiap jam: ganti sendiri. */
    if (prop_('JADWAL') !== JADWAL_VERSI) pasangJadwal_();
    const result = prosesPengingat_(new Date());
    console.log(JSON.stringify(result));
    syncCalendar_(CAL_BATCH.job);
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
  /* Di luar kunci: mengambil harga bisa lama. Gagal pun pengingat tetap jalan. */
  safeRecordAssets_();
}

function prosesPengingat_(now) {
  const settings = getSettings_();
  const zone = deviceZone_();
  const today = Utilities.formatDate(now, zone, 'yyyy-MM-dd');
  const debits = runAutoDebits_(now);
  inboxTransactions_(debits.created);
  notifyAutoDebits_(debits);
  pushBudgets_(checkBudgets_(now));
  rollReminders_(today);
  const clock = Utilities.formatDate(now, zone, 'HH:mm');
  const usual = ('0' + settings.notify.hour).slice(-2) + ':00';
  const hasPush = getSubscriptions_().length > 0;
  const emailTo = settings.notify.emailOn ? settings.notify.email : '';
  const pending = [];
  const due = [];

  readAll_(SHEETS.reminders).forEach(function (r) {
    if (!remOpen_(r) || !isDate_(r.dueDate)) return;
    const days = daysBetween_(today, r.dueDate);
    let offset = null;
    /* Hari H selalu dikirim. Setelah lewat, ditagih setiap hari. Yang
       ditunda tidak diingatkan sebelum tanggal barunya. */
    if (days === 0) offset = 0;
    else if (days < 0) offset = 'lewat';
    else if (r.status !== 'tunda' && parseOffsets_(r.offsets).indexOf(days) >= 0) offset = days;
    if (offset === null || clock < (r.notifyTime || usual)) return;
    due.push({ id: r.id, due: r.dueDate, offset: offset, today: today });
    const key = r.dueDate + '|' + offset;
    const sent = parseSent_(r.sent);
    const mark = sent[key] || {};
    /* Tagihan "sudah lewat": push sekali per hari, email sekali saja. */
    const needPush = hasPush && (offset === 'lewat' ? mark.day !== today : !mark.push);
    const needEmail = !!emailTo && !mark.email;
    if (needPush || needEmail) pending.push({ r: r, days: days, key: key, today: today, sent: sent, needPush: needPush, needEmail: needEmail });
  });

  inboxReminders_(due, now);
  if (clock >= usual) {
    remindMonthly_(settings, now, today);
    remindQuiet_(settings, now, today);
  }
  if (typeof remindWeekly_ === 'function') remindWeekly_(settings, now, zone, today, clock);
  const result = { checked: true, items: pending.length, push: null, email: null };
  if (!pending.length) return result;
  const stamp = now.toISOString();

  const forPush = pending.filter(function (p) { return p.needPush; });
  if (forPush.length) {
    result.push = sendReminderPush_(forPush, settings);
    if (result.push.ok > 0) forPush.forEach(function (p) { markSent_(p, 'push', stamp); });
  }

  const forEmail = pending.filter(function (p) { return p.needEmail; });
  if (forEmail.length) {
    try {
      sendReminderEmail_(emailTo, forEmail, settings);
      result.email = 'ok';
      forEmail.forEach(function (p) { markSent_(p, 'email', stamp); });
    } catch (err) {
      console.error(err);
      result.email = String(err.message || err);
    }
  }

  pending.forEach(function (p) {
    Object.keys(p.sent).forEach(function (k) { if (k.indexOf(p.r.dueDate + '|') !== 0) delete p.sent[k]; });
    p.r.sent = JSON.stringify(p.sent);
    writeRow_(SHEETS.reminders, p.r._row, p.r);
  });
  return result;
}

/* Sumber dana yang diam: tidak ada pemasukan, pengeluaran, pindah dana, atau
 * isi saldo selama jarak hari pilihan pemilik, untuk sumber yang dipakai dan
 * nilainya bukan 0. Diulang tiap siklus selama masih diam. */
function quietAccounts_(settings, today, rows) {
  const watched = settings.accounts.filter(function (a) { return a.remind && a.active && a.id !== 'talangan'; });
  if (!watched.length) return [];
  const last = {};
  const note = function (id, day) { if (id && isDate_(day) && day <= today && day > (last[id] || '')) last[id] = day; };
  rows.forEach(function (t) {
    [t.date, deviceDay_(t.createdAt)].forEach(function (day) {
      note(t.account, day);
      note(t.toAccount, day);
    });
  });
  return watched.map(function (a) {
    [a.openingDate, deviceDay_(a.checkedAt), a.remindSince].forEach(function (day) { note(a.id, day); });
    const since = last[a.id];
    /* Hanya sumber yang ada nilainya: saldo 0 tidak perlu diingatkan. */
    if (!since || !accountBalance_(rows, a)) return null;
    const every = a.remindDays || 7;
    const idle = daysBetween_(since, today);
    if (idle < every) return null;
    if (isDate_(a.remindSent) && a.remindSent >= since && daysBetween_(a.remindSent, today) < every) return null;
    return { id: a.id, days: idle };
  }).filter(function (x) { return x; });
}

function remindQuiet_(settings, now, today) {
  if (!settings.accounts.some(function (a) { return a.remind; })) return [];
  const list = quietAccounts_(settings, today, readAll_(SHEETS.tx));
  if (!list.length) return list;
  /* Ditandai dulu: gagal kirim tidak boleh membuatnya berulang tiap 5 menit. */
  const saved = getSettings_();
  saved.accounts.forEach(function (a) {
    if (list.some(function (x) { return x.id === a.id; })) a.remindSent = today;
  });
  delete saved.wallets;
  setProp_('SETTINGS', JSON.stringify(saved));
  inboxQuiet_(list, today, now);
  pushQuiet_(list, settings);
  return list;
}

/* Pencocokan saldo awal bulan: satu notifikasi gabungan tanggal 1 (atau 2-3
 * bila terlewat), diulang sekali mulai tanggal 4 bila masih ada yang belum. */
function monthlyPending_(settings, today, rows) {
  const month = today.slice(0, 7);
  return settings.accounts.filter(function (a) {
    if (!a.active || a.noSync || a.id === 'talangan') return false;
    if (String(a.openingDate || '').slice(0, 7) === month) return false;
    return !!accountBalance_(rows, a);
  });
}

function remindMonthly_(settings, now, today) {
  if (settings.notify.monthly === false) return 0;
  const day = Number(today.slice(8));
  if (day > 6) return 0;
  const key = today.slice(0, 7) + (day <= 3 ? 'a' : 'b');
  if (prop_('COCOK_SENT') === key) return 0;
  setProp_('COCOK_SENT', key);
  const count = monthlyPending_(settings, today, readAll_(SHEETS.tx)).length;
  if (count) {
    inboxMonthly_(count, key, today, now);
    pushMonthly_(count, settings);
  }
  return count;
}

function parseSent_(value) {
  try {
    const obj = JSON.parse(value || '{}');
    return obj && typeof obj === 'object' ? obj : {};
  } catch (e) {
    return {};
  }
}

function markSent_(item, channel, stamp) {
  item.sent[item.key] = item.sent[item.key] || {};
  item.sent[item.key][channel] = stamp;
  if (channel === 'push') item.sent[item.key].day = item.today;
}

function daysBetween_(from, to) {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
}

/* ---------------------------------------------------------------
 * Email
 * --------------------------------------------------------------- */

const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function formatDateLong_(iso, lang) {
  const parts = iso.split('-').map(Number);
  return parts[2] + ' ' + (lang === 'en' ? BULAN_EN : BULAN_ID)[parts[1] - 1] + ' ' + parts[0];
}

function dueText_(days, lang) {
  if (lang === 'en') {
    if (days === 0) return 'Today';
    return days > 0 ? 'In ' + days + ' day' + (days > 1 ? 's' : '') : 'Overdue by ' + (-days) + ' day' + (days < -1 ? 's' : '');
  }
  if (days === 0) return 'Hari ini';
  return days > 0 ? 'H-' + days + ', ' + days + ' hari lagi' : 'Terlewat ' + (-days) + ' hari';
}

function escHtml_(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function mapUrl_(location) {
  return /^https?:\/\//i.test(location) ? location : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location);
}

function waUrl_(phone) {
  let digits = String(phone).replace(/\D/g, '');
  if (digits.charAt(0) === '0') digits = '62' + digits.slice(1);
  else if (digits.charAt(0) === '8') digits = '62' + digits;
  return 'https://wa.me/' + digits;
}

function reminderBlock_(item, lang) {
  const r = item.r;
  const en = lang === 'en';
  const rows = [[en ? 'When' : 'Waktu', dueText_(item.days, lang) + ' (' + formatDateLong_(r.dueDate, lang) + ')']];
  rows.push(['Status', (REM_STATUS_NAMES[r.status] || REM_STATUS_NAMES.aktif)[en ? 1 : 0]]);
  if (r.autoDebit) {
    const held = debitHoldOf_(r);
    rows.push(['Autodebit', held ? holdReason_(held.reason, lang) : (en ? 'Recorded automatically on the day' : 'Dicatat otomatis pada harinya')]);
  }
  if (r.estCost) rows.push([en ? 'Estimated cost' : 'Perkiraan biaya', formatMoney_(r.estCost, r.currency)]);
  if (r.location) rows.push([en ? 'Location' : 'Lokasi', r.location, mapUrl_(r.location)]);
  if (r.link) rows.push([en ? 'Link' : 'Tautan', r.link, r.link]);
  if (r.phone) rows.push([en ? 'Phone / WhatsApp' : 'No HP / WhatsApp', r.phone, waUrl_(r.phone)]);
  if (r.note) rows.push([en ? 'Note' : 'Catatan', r.note]);
  const text = r.title + '\n' + rows.map(function (x) {
    return x[0] + ': ' + x[1] + (x[2] && x[2] !== x[1] ? ' (' + x[2] + ')' : '');
  }).join('\n');
  const html = '<h3 style="margin:18px 0 8px;font-size:16px">' + escHtml_(r.title) + '</h3><table style="border-collapse:collapse">' +
    rows.map(function (x) {
      const value = x[2] ? '<a href="' + escHtml_(x[2]) + '">' + escHtml_(x[1]) + '</a>' : escHtml_(x[1]);
      return '<tr><td style="padding:3px 14px 3px 0;color:#667085;vertical-align:top">' + escHtml_(x[0]) + '</td><td style="padding:3px 0">' + value + '</td></tr>';
    }).join('') + '</table>';
  return { text: text, html: html };
}

function sendReminderEmail_(to, items, settings) {
  const lang = settings.lang;
  const en = lang === 'en';
  const late = items.some(function (p) { return p.days < 0; });
  const prefix = late ? (en ? 'AROES, action needed: ' : 'AROES, perlu tindakan: ') : (en ? 'AROES reminder: ' : 'Pengingat AROES: ');
  const subject = items.length === 1
    ? prefix + items[0].r.title + ' (' + dueText_(items[0].days, lang) + ')'
    : items.length + (en ? ' reminders from AROES' : ' pengingat dari AROES') + (late ? (en ? ', action needed' : ', perlu tindakan') : '');
  const blocks = items.map(function (p) { return reminderBlock_(p, lang); });
  const footer = late
    ? (en ? 'Past due reminders need your decision. Open AROES and choose: Complete, Cancel, or On Hold with a new date and time.'
      : 'Yang sudah lewat jatuh tempo menunggu keputusanmu. Buka AROES lalu pilih: Selesai, Batalkan, atau Tunda dengan tanggal dan jam baru.')
    : (en ? 'Open AROES to mark it as done.' : 'Buka AROES untuk menandai selesai.');
  MailApp.sendEmail({
    to: to,
    subject: subject,
    name: 'AROES',
    body: blocks.map(function (b) { return b.text; }).join('\n\n') + '\n\n' + footer,
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1d2030">' +
      blocks.map(function (b) { return b.html; }).join('') + '<p style="color:#667085;margin-top:18px">' + footer + '</p></div>'
  });
}

/** Tombol "Kirim notifikasi tes" di aplikasi. */
function kirimTes_() {
  const settings = getSettings_();
  const en = settings.lang === 'en';
  const out = { ok: true, push: null, email: null };
  const none = { ok: 0, failed: 0, devices: 0, errors: ['no_device'] };
  out.push = getSubscriptions_().length ? sendPushToAll_() : none;
  /* Contoh notifikasi transaksi: sekaligus menguji pengiriman berisi (terenkripsi). */
  out.tx = null;
  if (settings.notify.txPush !== 'off' && getSubscriptions_().length) {
    try {
      out.tx = sendMessages_([txSampleMessage_(settings)]);
    } catch (err) {
      out.tx = { ok: 0, failed: 1, devices: getSubscriptions_().length, errors: [String(err.message || err).slice(0, 200)] };
    }
  }
  if (settings.notify.emailOn && settings.notify.email) {
    try {
      MailApp.sendEmail({
        to: settings.notify.email,
        subject: en ? 'AROES test reminder' : 'Tes pengingat AROES',
        name: 'AROES',
        body: en ? 'Email reminders from AROES are working.' : 'Email pengingat dari AROES sudah berfungsi.'
      });
      out.email = { ok: true, to: settings.notify.email };
    } catch (err) {
      out.email = { ok: false, error: String(err.message || err) };
    }
  } else {
    out.email = { ok: false, error: 'off' };
  }
  return out;
}
