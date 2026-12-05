/* =====================================================================
 * AROES - SERVER
 * File   : Pasang.gs
 * Fungsi : Pemasangan lewat salinan template Google Sheet: menu AROES di
 *          spreadsheet, sambungan ke HP memakai kode sekali pakai (tautan
 *          atau QR), dan verifikasi perangkat baru lewat kode di email.
 * ===================================================================== */

/* Website yang dibuka tautan sambung. Bisa diganti lewat Script Properties
   bernama SITUS bila kamu menaruh website di alamat sendiri. */
const SITUS_BAWAAN = 'https://dito-aroes.github.io/AROES-App/';
const SAMBUNG_MENIT = 30;
const SAMBUNG_SALAH_MAKS = 5;

/** Menu di spreadsheet. Hanya muncul bila skrip menempel di spreadsheet. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('AROES')
    .addItem(teks_('1. Pasang AROES', '1. Set up AROES'), 'menuPasang')
    .addItem(teks_('2. Sambungkan HP', '2. Connect a phone'), 'menuSambung')
    .addToUi();
}

function teks_(id, en) {
  let locale = '';
  try { locale = Session.getActiveUserLocale() || ''; } catch (e) { /* bawaan: Indonesia */ }
  return !locale || /^(id|in)/i.test(locale) ? id : en;
}

function menuPasang() {
  setup();
  const html = '<h2>' + teks_('Database siap', 'Database ready') + '</h2>' +
    '<p>' + teks_('Tinggal satu langkah supaya HP bisa menghubungi database ini:', 'One more step so your phone can reach this database:') + '</p><ol>' +
    teks_(
      '<li>Menu <b>Extensions</b> (Ekstensi), <b>Apps Script</b>.</li><li>Klik <b>Deploy</b>, <b>New deployment</b>, ikon roda gigi, <b>Web app</b>.</li><li><b>Execute as: Me</b>. <b>Who has access: Anyone</b>. Klik <b>Deploy</b>.</li><li>Salin <b>Web app URL</b> (akhirnya /exec).</li><li>Kembali ke spreadsheet ini, menu <b>AROES</b>, <b>2. Sambungkan HP</b>.</li>',
      '<li>Menu <b>Extensions</b>, <b>Apps Script</b>.</li><li>Click <b>Deploy</b>, <b>New deployment</b>, the gear icon, <b>Web app</b>.</li><li><b>Execute as: Me</b>. <b>Who has access: Anyone</b>. Click <b>Deploy</b>.</li><li>Copy the <b>Web app URL</b> (it ends in /exec).</li><li>Come back to this spreadsheet, menu <b>AROES</b>, <b>2. Connect a phone</b>.</li>') +
    '</ol><p class="m">' + teks_('Anyone diperlukan supaya HP bisa mengirim data. Data hanya terbuka di perangkat yang kamu verifikasi dengan kode dari emailmu, dan spreadsheet ini tidak dibagikan.', 'Anyone is needed so the phone can send data. The data opens only on devices you verify with a code from your email, and this spreadsheet is not shared.') + '</p>';
  tampilkan_(html);
}

function menuSambung() {
  if (!prop_('TOKEN')) {
    tampilkan_('<p>' + teks_('Jalankan dulu menu AROES, 1. Pasang AROES.', 'Run the AROES menu, 1. Set up AROES, first.') + '</p>');
    return;
  }
  const t = {
    wait: teks_('Memeriksa alamat…', 'Checking the address…'),
    copied: teks_('Tersalin.', 'Copied.'),
    until: teks_('Berlaku ' + SAMBUNG_MENIT + ' menit dan sekali pakai.', 'Valid for ' + SAMBUNG_MENIT + ' minutes, one use.')
  };
  const html = '<h2>' + teks_('Sambungkan HP', 'Connect a phone') + '</h2>' +
    '<label for="u">' + teks_('Tempel Web app URL (akhirnya /exec)', 'Paste the Web app URL (ends in /exec)') + '</label>' +
    '<input id="u" type="url" placeholder="https://script.google.com/macros/s/…/exec">' +
    '<button id="b">' + teks_('Buat kode sambung', 'Create a pairing code') + '</button><p id="s" role="status"></p>' +
    '<div id="out" hidden><div id="qr"></div>' +
    '<p>' + teks_('<b>Di HP:</b> pindai QR dengan kamera, atau kirim tautannya ke dirimu sendiri.', '<b>On the phone:</b> scan the QR with the camera, or send yourself the link.') + '</p>' +
    '<textarea id="l" readonly rows="3"></textarea><button data-copy="l">' + teks_('Salin tautan', 'Copy link') + '</button>' +
    '<textarea id="k" readonly rows="3"></textarea><button data-copy="k">' + teks_('Salin kode sambung', 'Copy pairing code') + '</button>' +
    '<p class="m">' + t.until + ' ' + teks_('Jangan dikirim ke orang lain. HP juga akan meminta kode 6 digit yang dikirim ke emailmu.', 'Do not send it to anyone else. The phone also asks for a 6-digit code sent to your email.') + '</p></div>' +
    '<script>var T=' + JSON.stringify(t) + ';var $=function(i){return document.getElementById(i)};' +
    '$("b").onclick=function(){$("b").disabled=true;$("out").hidden=true;$("s").textContent=T.wait;' +
    'google.script.run.withSuccessHandler(function(r){$("b").disabled=false;if(!r.ok){$("s").textContent=r.message;return}' +
    '$("s").textContent="";$("out").hidden=false;$("l").value=r.link;$("k").value=r.code;gambar(r.qr)})' +
    '.withFailureHandler(function(e){$("b").disabled=false;$("s").textContent=e.message}).buatSambungan($("u").value)};' +
    'function gambar(m){if(!m){$("qr").innerHTML="";return}var n=m.length,d="";for(var y=0;y<n;y++)for(var x=0;x<n;x++)if(m[y].charAt(x)==="1")d+="M"+(x+4)+" "+(y+4)+"h1v1h-1z";' +
    '$("qr").innerHTML=\'<svg viewBox="0 0 \'+(n+8)+" "+(n+8)+\'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="\'+d+\'"/></svg>\'}' +
    'document.querySelectorAll("[data-copy]").forEach(function(c){c.onclick=function(){var a=$(c.getAttribute("data-copy"));a.select();document.execCommand("copy");$("s").textContent=T.copied}})' +
    '</script>';
  tampilkan_(html);
}

function tampilkan_(isi) {
  const gaya = '<style>body{font:14px/1.5 Arial,sans-serif;margin:0;padding:4px 8px 16px;color:#0d1a30}h2{font-size:18px;margin:6px 0}' +
    'input,textarea{width:100%;box-sizing:border-box;padding:8px;margin:6px 0;border:1px solid #c5cfe0;border-radius:8px;font:12px monospace;word-break:break-all}' +
    'button{padding:10px 14px;border:0;border-radius:8px;background:#1768c9;color:#fff;font-weight:bold;cursor:pointer}button:disabled{opacity:.5}' +
    '#qr svg{display:block;width:260px;height:260px;margin:8px auto}.m{color:#52617a;font-size:12px}li{margin-bottom:6px}</style>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(gaya + isi).setWidth(460).setHeight(620), 'AROES');
}

/** Dipanggil dari dialog "Sambungkan HP". */
function buatSambungan(url) {
  const alamat = String(url || '').trim();
  const cocok = /^https:\/\/script\.google\.com\/(?:a\/macros\/([A-Za-z0-9.-]+)\/|macros\/)s\/([A-Za-z0-9_-]+)\/exec$/.exec(alamat);
  const salah = function (id, en) { return { ok: false, message: teks_(id, en) }; };
  if (!cocok) return salah('Alamatnya harus Web app URL yang berakhiran /exec.', 'Paste the Web app URL that ends in /exec.');
  if (!prop_('TOKEN')) return salah('Jalankan dulu 1. Pasang AROES.', 'Run 1. Set up AROES first.');
  /* Pastikan alamatnya memang web app AROES yang bisa dibuka tanpa login. */
  let aktif = false;
  try {
    const balasan = UrlFetchApp.fetch(alamat, { muteHttpExceptions: true, followRedirects: true });
    aktif = balasan.getResponseCode() === 200 && JSON.parse(balasan.getContentText()).app === 'AROES';
  } catch (e) { aktif = false; }
  if (!aktif) return salah('Alamat ini belum menjawab sebagai AROES. Periksa deployment: Who has access harus Anyone.', 'This address does not answer as AROES. Check the deployment: Who has access must be Anyone.');

  const rahasia = Utilities.getUuid().replace(/-/g, '');
  withLock_(function () {
    setProp_('SAMBUNG', JSON.stringify({ h: sidik_(rahasia), exp: Date.now() + SAMBUNG_MENIT * 60000, salah: 0 }));
  });
  const kode = 'AROES1.' + (cocok[1] ? cocok[1] + ':' : '') + cocok[2] + '.' + rahasia;
  const situs = prop_('SITUS') || SITUS_BAWAAN;
  const tautan = situs + '#sambung=' + kode;
  let qr = null;
  try { qr = qrBaris_(tautan); } catch (e) { qr = null; /* terlalu panjang: pakai tautan */ }
  return { ok: true, code: kode, link: tautan, qr: qr };
}

function sidik_(teks) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, teks));
}

/** Menukar kode sambung. Perangkat belum mendapat akses apa pun: ia masih harus
 *  memasukkan kode dari email. Kode rahasia hanya diberikan bila verifikasi
 *  perangkat sengaja dimatikan. */
function tukarSambungan_(body) {
  return withLock_(function () {
    let data = null;
    try { data = JSON.parse(prop_('SAMBUNG') || 'null'); } catch (e) { data = null; }
    const hapus = function () { PropertiesService.getScriptProperties().deleteProperty('SAMBUNG'); };
    if (!data || Date.now() > data.exp) {
      if (data) hapus();
      return { ok: false, error: 'pair_expired' };
    }
    if (typeof body.code !== 'string' || sidik_(body.code) !== data.h) {
      data.salah += 1;
      if (data.salah >= SAMBUNG_SALAH_MAKS) hapus(); else setProp_('SAMBUNG', JSON.stringify(data));
      return { ok: false, error: 'pair_invalid' };
    }
    if (!wajibVerifikasi_()) {
      hapus();
      return { ok: true, token: prop_('TOKEN') };
    }
    /* Email dikirim dulu: bila gagal, kode sambung masih bisa dicoba lagi. */
    const tantangan = kirimKodeMasuk_(body, '');
    hapus();
    return tantangan;
  });
}

/* ---------------------------------------------------------------
 * Verifikasi perangkat baru
 * Kode rahasia saja hanya cukup untuk mengirim notifikasi bank dan meminta
 * kode masuk. Membaca dan mengubah data memakai kunci perangkat, yang baru
 * diberikan setelah kode 6 digit dari email pemilik server ini dimasukkan.
 * Yang disimpan hanya sidik kunci dan sidik kode.
 * --------------------------------------------------------------- */

const MASUK = { menit: 10, salah: 5, jeda: 60, perJam: 5, antre: 3, perangkat: 10 };
const AKSI_KODE_RAHASIA = ['ping', 'notif'];

function wajibVerifikasi_() { return prop_('VERIFIKASI') !== 'mati'; }

/** Jalan darurat, hanya bisa dijalankan dari editor skrip, misalnya bila email
 *  tidak bisa dikirim. Selama mati, kode rahasia saja membuka semua data. */
function matikanVerifikasiPerangkat() {
  setProp_('VERIFIKASI', 'mati');
  Logger.log('Verifikasi perangkat MATI. Kode rahasia saja sekarang membuka semua data. Hidupkan lagi dengan hidupkanVerifikasiPerangkat.');
}

function hidupkanVerifikasiPerangkat() {
  PropertiesService.getScriptProperties().deleteProperty('VERIFIKASI');
  Logger.log('Verifikasi perangkat HIDUP.');
}

/** Semua perangkat harus diverifikasi ulang. Kode rahasia dan pintasan tetap. */
function keluarkanSemuaPerangkat() {
  lupakanPerangkat_();
  saveSubscriptions_([]);
  Logger.log('Semua perangkat sudah dikeluarkan.');
}

function lupakanPerangkat_() {
  const props = PropertiesService.getScriptProperties();
  props.deleteProperty('DEVICES');
  props.deleteProperty('ULANG');
  props.deleteProperty('MASUK');
}

function daftarPerangkat_() {
  try { return JSON.parse(prop_('DEVICES') || '[]') || []; } catch (e) { return []; }
}

function kunciPerangkatSah_(token) {
  if (typeof token !== 'string' || !/^dev_[a-f0-9]{64}$/.test(token)) return false;
  const sidik = sidik_(token);
  const ada = daftarPerangkat_().some(function (d) { return d.h === sidik; });
  if (ada) catatAktif_(idPerangkat_(sidik));
  return ada;
}

/* ---------- Daftar perangkat terhubung ---------- */

/* Perangkat yang diminta memasukkan kode email lagi sesudah akun diamankan.
   Kunci lamanya tidak membuka apa pun; hanya boleh meminta kode. */
function daftarUlang_() {
  try { return JSON.parse(prop_('ULANG') || '[]') || []; } catch (e) { return []; }
}

function kunciUlang_(token) {
  if (typeof token !== 'string' || !/^dev_[a-f0-9]{64}$/.test(token)) return false;
  const sidik = sidik_(token);
  return daftarUlang_().some(function (d) { return d.h === sidik; });
}

/* Pengenal pendek untuk aplikasi: sidik lengkapnya tidak pernah dikirim. */
function idPerangkat_(sidik) { return String(sidik).replace(/[^A-Za-z0-9]/g, '').slice(0, 16); }

function bacaAktif_() {
  try { return JSON.parse(prop_('DEVICE_SEEN') || '{}') || {}; } catch (e) { return {}; }
}

/* Terakhir aktif, ditulis paling sering sekali sejam. */
function catatAktif_(id) {
  const aktif = bacaAktif_();
  if (aktif[id] && Date.now() - Date.parse(aktif[id]) < 3600000) return;
  const baru = {};
  daftarPerangkat_().forEach(function (d) { const k = idPerangkat_(d.h); if (aktif[k]) baru[k] = aktif[k]; });
  baru[id] = nowIso_();
  setProp_('DEVICE_SEEN', JSON.stringify(baru));
}

function daftarDicabut_() {
  try { return JSON.parse(prop_('DICABUT') || '[]') || []; } catch (e) { return []; }
}

/* Perangkat yang dikeluarkan pemiliknya diberi tahu, supaya menghapus salinan datanya. */
function kunciDicabut_(token) {
  return typeof token === 'string' && /^dev_[a-f0-9]{64}$/.test(token) && daftarDicabut_().indexOf(sidik_(token)) >= 0;
}

function cabut_(sidik) {
  setProp_('DICABUT', JSON.stringify(daftarDicabut_().concat(sidik).slice(-30)));
}

function perangkatTerhubung_(body) {
  const kini = idPerangkat_(sidik_(String(body.token)));
  const aktif = bacaAktif_();
  return {
    ok: true, max: MASUK.perangkat,
    devices: daftarPerangkat_().concat(daftarUlang_().map(function (d) { return { h: d.h, n: d.n, at: d.at, tunggu: true }; })).map(function (d) {
      const id = idPerangkat_(d.h);
      return { id: id, name: d.n, at: d.at, seen: aktif[id] || '', current: id === kini, pending: !!d.tunggu };
    })
  };
}

function beriTahuPemilik_(subjek, baris) {
  try { kirimEmailPemilik_(subjek, baris); return true; } catch (e) { console.error(e); return false; }
}

/** Mengeluarkan satu perangkat lain: aksesnya putus saat itu juga, lalu pemilik ditanyai lewat email. */
function hapusPerangkat_(body) {
  const sidik = sidik_(String(body.token));
  if (body.id === idPerangkat_(sidik)) fail_('device_current');
  const daftar = daftarPerangkat_();
  const ulang = daftarUlang_();
  const korban = daftar.concat(ulang).filter(function (d) { return idPerangkat_(d.h) === body.id; })[0];
  if (!korban) return perangkatTerhubung_(body);
  const sisa = daftar.filter(function (d) { return d !== korban; });
  setProp_('DEVICES', JSON.stringify(sisa));
  setProp_('ULANG', JSON.stringify(ulang.filter(function (d) { return d.h !== korban.h; })));
  cabut_(korban.h);
  saringLangganan_(sisa.map(function (d) { return idPerangkat_(d.h); }));
  const oleh = (daftar.filter(function (d) { return d.h === sidik; })[0] || {}).n || '-';
  const en = body.lang === 'en';
  const kirim = beriTahuPemilik_(en ? 'AROES: a device was removed. Was it you?' : 'AROES: perangkat dikeluarkan. Benar kamu?', en ? [
    'The device "' + korban.n + '" was removed from your AROES by the device "' + oleh + '". It can no longer open your data.',
    '',
    'WAS IT YOU? Then there is nothing to do.',
    '',
    'NOT YOU? Secure your account now (your data stays):',
    '- In AROES: Settings > Security & Privacy > Connected Devices > Not Me? Secure Account.',
    '- If you cannot open AROES: open Apps Script and run the function gantiKodeRahasia.',
    'Both sign out every device and create a new secret code. Update the code in your phone shortcut afterwards.',
    'If you also want your data gone, use Delete All Data in AROES after reconnecting; this cannot be undone.',
    '',
    'You may ignore this email, but if it was not you, you do so at your own risk.'
  ] : [
    'Perangkat "' + korban.n + '" dikeluarkan dari AROES-mu oleh perangkat "' + oleh + '". Ia tidak bisa lagi membuka datamu.',
    '',
    'BENAR KAMU? Tidak perlu melakukan apa pun.',
    '',
    'BUKAN KAMU? Segera amankan akunmu (data tetap ada):',
    '- Di AROES: Pengaturan > Keamanan & Privasi > Perangkat Terhubung > Bukan Saya? Amankan Akun.',
    '- Kalau AROES tidak bisa dibuka: buka Apps Script dan jalankan fungsi gantiKodeRahasia.',
    'Keduanya mengeluarkan semua perangkat dan membuat kode rahasia baru. Sesudahnya perbarui kode di Pintasan HP-mu.',
    'Kalau datamu juga ingin dihapus, pakai Hapus Semua Data di AROES setelah menyambung lagi; ini tidak bisa dibatalkan.',
    '',
    'Email ini boleh diabaikan, tetapi bila bukan kamu, risikonya kamu tanggung sendiri (do it at your own risk).'
  ]);
  return Object.assign(perangkatTerhubung_(body), { mailed: kirim });
}

/** "Bukan saya": kode rahasia diganti dan semua perangkat harus memasukkan kode
 *  email lagi, masing-masing dengan kodenya sendiri. Data tetap. Kode rahasia
 *  baru tidak dikirim ke aplikasi maupun email. */
function amankanAkun_(body) {
  const sidik = sidik_(String(body.token));
  const semua = daftarUlang_().concat(daftarPerangkat_().map(function (d) { return { h: d.h, n: d.n, at: d.at }; })).slice(-MASUK.perangkat);
  const ini = semua.filter(function (d) { return d.h === sidik; })[0];
  setProp_('TOKEN', buatKode_());
  lupakanPerangkat_();
  setProp_('ULANG', JSON.stringify(semua));
  saringLangganan_([]);
  const en = body.lang === 'en';
  const kirim = beriTahuPemilik_(en ? 'AROES: your account was secured' : 'AROES: akunmu sudah diamankan', en ? [
    'The secret code was replaced and every device must enter a new email code before it can open your data again. Your data is unchanged.',
    '',
    'Each device asks for its own 6-digit code; one code works once, on one device only.',
    'A device you do not recognise: remove it in AROES under Connected Devices.',
    'Your phone shortcut needs the new secret code: in Apps Script run lihatKodeRahasia, then paste it into the shortcut.'
  ] : [
    'Kode rahasia sudah diganti, dan setiap perangkat harus memasukkan kode email baru sebelum bisa membuka datamu lagi. Datamu tidak berubah.',
    '',
    'Tiap perangkat meminta kode 6 digitnya sendiri; satu kode hanya bisa dipakai sekali, di satu perangkat.',
    'Ada perangkat yang tidak kamu kenal: keluarkan lewat Perangkat Terhubung di AROES.',
    'Pintasan di HP butuh kode rahasia baru: di Apps Script jalankan lihatKodeRahasia, lalu tempel ke Pintasan.'
  ]);
  const hasil = { ok: true, mailed: kirim };
  try {
    const t = kirimKodeMasuk_({ lang: body.lang, device: (ini && ini.n) || body.device, token: body.token }, '');
    hasil.challenge = { ticket: t.ticket, email: t.email, minutes: t.minutes };
  } catch (e) { console.error(e); /* perangkat bisa meminta kode sendiri */ }
  return hasil;
}

function namaPerangkat_(nama) {
  return String(nama || '').replace(/[^A-Za-z0-9 ()_-]/g, '').trim().slice(0, 40) || '-';
}

function keadaanMasuk_() {
  let data = null;
  try { data = JSON.parse(prop_('MASUK') || 'null'); } catch (e) { data = null; }
  const kini = Date.now();
  return {
    kirim: ((data && data.kirim) || []).filter(function (at) { return kini - at < 3600000; }),
    antre: ((data && data.antre) || []).filter(function (a) { return a.exp > kini; })
  };
}

function kirimEmailPemilik_(subjek, baris) {
  const pemilik = ownerEmail_();
  if (!pemilik) fail_('mail_failed');
  let kuota = 0;
  try { kuota = MailApp.getRemainingDailyQuota(); } catch (e) { console.error(e); fail_('mail_failed'); }
  if (kuota < 1) fail_('mail_quota');
  try {
    MailApp.sendEmail({ to: pemilik, subject: subjek, name: 'AROES', body: baris.join('\n') });
  } catch (e) {
    console.error(e);
    fail_('mail_failed');
  }
  return pemilik;
}

/** Mengirim kode masuk. "tiket" kosong membuat permintaan baru; tiket yang masih
 *  berlaku mengirim ulang kode untuk permintaan yang sama. */
function kirimKodeMasuk_(body, tiket) {
  const kini = Date.now();
  const keadaan = keadaanMasuk_();
  const lama = tiket ? keadaan.antre.filter(function (a) { return a.t === sidik_(tiket); })[0] : null;
  if (tiket && !lama) fail_('lock_code_expired');
  const terakhir = keadaan.kirim[keadaan.kirim.length - 1];
  if (terakhir && kini - terakhir < MASUK.jeda * 1000) fail_('lock_code_wait');
  if (keadaan.kirim.length >= MASUK.perJam) fail_('lock_code_limit');

  const angka = randomBytes_(4).reduce(function (n, b) { return n * 256 + b; }, 0) % 1000000;
  const kode = ('000000' + angka).slice(-6);
  const en = body.lang === 'en';
  const nama = lama ? lama.n : namaPerangkat_(body.device);
  const pemilik = kirimEmailPemilik_(en ? 'AROES: sign-in code for a new device' : 'AROES: kode masuk perangkat baru', en ? [
    'A device (' + nama + ') is asking to open your AROES data.',
    '',
    'Code: ' + kode,
    'Valid for ' + MASUK.menit + ' minutes, one use only.',
    '',
    'If this was not you, do not give this code to anyone. Open Apps Script, run the function gantiKodeRahasia, then connect your own phone again.'
  ] : [
    'Sebuah perangkat (' + nama + ') meminta membuka data AROES-mu.',
    '',
    'Kode: ' + kode,
    'Berlaku ' + MASUK.menit + ' menit, sekali pakai.',
    '',
    'Kalau bukan kamu yang meminta, jangan berikan kode ini kepada siapa pun. Buka Apps Script, jalankan fungsi gantiKodeRahasia, lalu sambungkan ulang HP-mu.'
  ]);

  const baru = tiket || buatKode_();
  const garam = Utilities.getUuid();
  const lamaUlang = lama ? lama.o : (kunciUlang_(body.token) ? sidik_(body.token) : '');
  const catatan = { t: sidik_(baru), s: garam, h: lockHash_(garam, kode), exp: kini + MASUK.menit * 60000, salah: 0, n: nama };
  if (lamaUlang) catatan.o = lamaUlang;
  const antre = keadaan.antre.filter(function (a) { return a.t !== catatan.t; }).concat(catatan).slice(-MASUK.antre);
  setProp_('MASUK', JSON.stringify({ kirim: keadaan.kirim.concat(kini), antre: antre }));
  return { ok: true, verify: true, ticket: baru, email: maskEmail_(pemilik), minutes: MASUK.menit };
}

/** Meminta kode: memakai kode rahasia, atau tiket yang masih berlaku (kirim ulang). */
function mulaiMasuk_(body) {
  const tiket = typeof body.ticket === 'string' ? body.ticket : '';
  if (!tiket && !isTokenValid_(body.token) && !kunciUlang_(body.token)) return { ok: false, error: 'unauthorized' };
  return withLock_(function () { return kirimKodeMasuk_(body, tiket); });
}

/** Menukar tiket dan kode email dengan kunci perangkat. */
function selesaikanMasuk_(body) {
  return withLock_(function () {
    const keadaan = keadaanMasuk_();
    const tiket = typeof body.ticket === 'string' && body.ticket ? sidik_(body.ticket) : '';
    const catatan = keadaan.antre.filter(function (a) { return a.t === tiket; })[0];
    if (!catatan) fail_('lock_code_expired');
    catatan.salah += 1;
    const benar = lockHash_(catatan.s, String(body.code || '').trim()) === catatan.h;
    const habis = benar || catatan.salah >= MASUK.salah;
    if (habis) keadaan.antre = keadaan.antre.filter(function (a) { return a !== catatan; });
    setProp_('MASUK', JSON.stringify(keadaan));
    if (!benar) fail_(habis ? 'lock_code_expired' : 'lock_code_wrong');
    if (catatan.o) {
      /* Dikeluarkan sementara menunggu: kodenya tidak berlaku lagi. */
      const ulang = daftarUlang_();
      if (!ulang.some(function (d) { return d.h === catatan.o; })) fail_('lock_code_expired');
      setProp_('ULANG', JSON.stringify(ulang.filter(function (d) { return d.h !== catatan.o; })));
    }

    const kunci = 'dev_' + buatKode_();
    const daftar = daftarPerangkat_().concat({ h: sidik_(kunci), n: catatan.n, at: nowIso_() }).slice(-MASUK.perangkat);
    setProp_('DEVICES', JSON.stringify(daftar));
    const en = body.lang === 'en';
    try {
      kirimEmailPemilik_(en ? 'AROES: a new device was connected' : 'AROES: perangkat baru tersambung', en ? [
        'A device (' + catatan.n + ') can now open your AROES data.',
        '',
        'If this was not you, open Apps Script and run the function gantiKodeRahasia right away.'
      ] : [
        'Sebuah perangkat (' + catatan.n + ') sekarang bisa membuka data AROES-mu.',
        '',
        'Kalau bukan kamu, buka Apps Script dan segera jalankan fungsi gantiKodeRahasia.'
      ]);
    } catch (e) { console.error(e); /* pemberitahuan gagal tidak membatalkan masuk */ }
    return { ok: true, key: kunci };
  });
}

/** Perangkat memutuskan sambungan: kuncinya dibuang. */
function keluarPerangkat_(body) {
  const sidik = sidik_(String(body.token));
  setProp_('DEVICES', JSON.stringify(daftarPerangkat_().filter(function (d) { return d.h !== sidik; })));
  return { ok: true };
}

/* ---------- Pembuat QR (mode byte, koreksi M, versi 1 sampai 12) ---------- */

/* Per versi: [koreksi per blok, jumlah blok A, data per blok A, jumlah blok B] (blok B = A + 1). */
const QR_BLOK = [[10, 1, 16, 0], [16, 1, 28, 0], [26, 1, 44, 0], [18, 2, 32, 0], [24, 2, 43, 0], [16, 4, 27, 0],
  [18, 4, 31, 0], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1], [30, 1, 50, 4], [22, 6, 36, 2]];
const QR_RATA = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58]];

/** Mengembalikan baris-baris "0"/"1". Teks harus ASCII. */
function qrBaris_(teks) {
  const byte = [];
  for (let i = 0; i < teks.length; i++) byte.push(teks.charCodeAt(i) & 255);
  let versi = 0;
  for (let v = 1; v <= QR_BLOK.length; v++) {
    const b = QR_BLOK[v - 1];
    const muat = b[1] * b[2] + b[3] * (b[2] + 1);
    if (4 + (v < 10 ? 8 : 16) + byte.length * 8 <= muat * 8) { versi = v; break; }
  }
  if (!versi) throw new Error('qr_too_long');
  const blok = QR_BLOK[versi - 1];
  const kapasitas = blok[1] * blok[2] + blok[3] * (blok[2] + 1);

  const bit = [];
  const tulis = function (nilai, n) { for (let i = n - 1; i >= 0; i--) bit.push((nilai >>> i) & 1); };
  tulis(4, 4);
  tulis(byte.length, versi < 10 ? 8 : 16);
  byte.forEach(function (x) { tulis(x, 8); });
  for (let i = 0; i < 4 && bit.length < kapasitas * 8; i++) bit.push(0);
  while (bit.length % 8) bit.push(0);
  const data = [];
  for (let i = 0; i < bit.length; i += 8) data.push(parseInt(bit.slice(i, i + 8).join(''), 2));
  for (let isi = 236; data.length < kapasitas; isi ^= 236 ^ 17) data.push(isi);

  /* Reed-Solomon di GF(256). */
  const exp = [];
  const log = [];
  for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 285; }
  const kali = function (a, b) { return a && b ? exp[(log[a] + log[b]) % 255] : 0; };
  let pembagi = [1];
  for (let i = 0; i < blok[0]; i++) {
    const baru = pembagi.concat([0]);
    for (let j = 0; j < pembagi.length; j++) baru[j + 1] ^= kali(pembagi[j], exp[i]);
    pembagi = baru;
  }
  const potongan = [];
  const koreksi = [];
  for (let n = 0, awal = 0; n < blok[1] + blok[3]; n++) {
    const panjang = blok[2] + (n < blok[1] ? 0 : 1);
    const bagian = data.slice(awal, awal + panjang);
    awal += panjang;
    const sisa = bagian.concat(new Array(blok[0]).fill(0));
    for (let i = 0; i < panjang; i++) {
      const f = sisa[i];
      if (f) for (let j = 0; j < pembagi.length; j++) sisa[i + j] ^= kali(pembagi[j], f);
    }
    potongan.push(bagian);
    koreksi.push(sisa.slice(panjang));
  }
  const semua = [];
  for (let i = 0; i <= blok[2]; i++) potongan.forEach(function (p) { if (i < p.length) semua.push(p[i]); });
  for (let i = 0; i < blok[0]; i++) koreksi.forEach(function (p) { semua.push(p[i]); });

  /* Kerangka. */
  const n = 17 + 4 * versi;
  const kotak = [];
  const tetap = [];
  for (let y = 0; y < n; y++) { kotak.push(new Array(n).fill(0)); tetap.push(new Array(n).fill(false)); }
  const isi = function (x, y, v) { kotak[y][x] = v ? 1 : 0; tetap[y][x] = true; };
  [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (p) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = p[0] + dx;
        const y = p[1] + dy;
        const r = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < n && y >= 0 && y < n) isi(x, y, r !== 2 && r !== 4);
      }
    }
  });
  const rata = QR_RATA[versi - 1];
  rata.forEach(function (cy) {
    rata.forEach(function (cx) {
      if (tetap[cy][cx]) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) isi(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    });
  });
  for (let i = 8; i < n - 8; i++) { isi(i, 6, i % 2 === 0); isi(6, i, i % 2 === 0); }
  const bch = function (nilai, poli, derajat) {
    let s = nilai;
    for (let i = 0; i < derajat; i++) s = (s << 1) ^ (((s >>> (derajat - 1)) & 1) * poli);
    return (nilai << derajat) | (s & ((1 << derajat) - 1));
  };
  const format = function (masker) {
    const f = bch(masker, 0x537, 10) ^ 0x5412;
    const b = function (i) { return (f >>> i) & 1; };
    for (let i = 0; i <= 5; i++) isi(8, i, b(i));
    isi(8, 7, b(6)); isi(8, 8, b(7)); isi(7, 8, b(8));
    for (let i = 9; i < 15; i++) isi(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) isi(n - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) isi(8, n - 15 + i, b(i));
    isi(8, n - 8, 1);
  };
  format(0);
  if (versi >= 7) {
    const v = bch(versi, 0x1F25, 12);
    for (let i = 0; i < 18; i++) {
      const a = n - 11 + (i % 3);
      const c = Math.floor(i / 3);
      isi(a, c, (v >>> i) & 1);
      isi(c, a, (v >>> i) & 1);
    }
  }

  /* Data diisi zigzag dari kanan bawah. */
  let k = 0;
  for (let kanan = n - 1; kanan >= 1; kanan -= 2) {
    if (kanan === 6) kanan = 5;
    for (let langkah = 0; langkah < n; langkah++) {
      for (let j = 0; j < 2; j++) {
        const x = kanan - j;
        const y = ((kanan + 1) & 2) === 0 ? n - 1 - langkah : langkah;
        if (tetap[y][x] || k >= semua.length * 8) continue;
        kotak[y][x] = (semua[k >>> 3] >>> (7 - (k & 7))) & 1;
        k++;
      }
    }
  }

  /* Pilih masker dengan nilai penalti terkecil. */
  const MASKER = [
    function (x, y) { return (x + y) % 2 === 0; }, function (x, y) { return y % 2 === 0; },
    function (x) { return x % 3 === 0; }, function (x, y) { return (x + y) % 3 === 0; },
    function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
    function (x, y) { return (x * y) % 2 + (x * y) % 3 === 0; },
    function (x, y) { return ((x * y) % 2 + (x * y) % 3) % 2 === 0; },
    function (x, y) { return ((x + y) % 2 + (x * y) % 3) % 2 === 0; }
  ];
  const balik = function (m) {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!tetap[y][x] && MASKER[m](x, y)) kotak[y][x] ^= 1;
  };
  const penalti = function () {
    const baris = kotak.map(function (r) { return r.join(''); });
    const kolom = baris.map(function (_, x) { return baris.map(function (r) { return r.charAt(x); }).join(''); });
    let p = 0;
    let gelap = 0;
    baris.concat(kolom).forEach(function (r) {
      (r.match(/0{5,}|1{5,}/g) || []).forEach(function (s) { p += s.length - 2; });
      p += 40 * (r.match(/(?=10111010000|00001011101)/g) || []).length;
    });
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        gelap += kotak[y][x];
        if (x < n - 1 && y < n - 1 && kotak[y][x] === kotak[y][x + 1] && kotak[y][x] === kotak[y + 1][x] && kotak[y][x] === kotak[y + 1][x + 1]) p += 3;
      }
    }
    return p + 10 * Math.floor(Math.abs(gelap * 20 - n * n * 10) / (n * n));
  };
  let terbaik = 0;
  let nilai = Infinity;
  for (let m = 0; m < 8; m++) {
    balik(m); format(m);
    const p = penalti();
    if (p < nilai) { nilai = p; terbaik = m; }
    balik(m);
  }
  balik(terbaik); format(terbaik);
  return kotak.map(function (r) { return r.join(''); });
}
