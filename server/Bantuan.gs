/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Bantuan.gs
 * Fungsi : "Hubungi kami" (pesan, saran, feedback lewat email) dan catatan
 *          developer yang ringan: hanya beberapa puluh kejadian terakhir.
 * ===================================================================== */

/* Tujuan pesan dari menu "Hubungi kami". Tidak bisa diubah dari aplikasi. */
const CONTACT_TO = 'dito.aroes@gmail.com';
const CONTACT_LIMIT = { gapSeconds: 60, perDay: 5, max: 2000 };
const CONTACT_TYPES = { pesan: ['Pesan', 'Message'], saran: ['Saran', 'Suggestion'], feedback: ['Feedback', 'Feedback'] };
const DEVLOG_MAX = 40;

function handleContact_(body) {
  const type = CONTACT_TYPES[body.type] ? body.type : fail_('invalid_contact');
  const message = String(body.message || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  if (message.length < 3) fail_('contact_short');
  if (message.length > CONTACT_LIMIT.max) fail_('contact_long');
  const now = Date.now();
  let sent = [];
  try { sent = JSON.parse(prop_('CONTACT_SENT') || '[]'); } catch (e) { sent = []; }
  sent = sent.filter(function (at) { return now - at < 86400000; });
  if (sent.length && now - sent[sent.length - 1] < CONTACT_LIMIT.gapSeconds * 1000) fail_('contact_wait');
  if (sent.length >= CONTACT_LIMIT.perDay) fail_('contact_limit');

  const about = body.about && typeof body.about === 'object' ? body.about : null;
  const lines = [message];
  if (about) {
    lines.push('', '---',
      'AROES ' + str_(about.version, 12) + ' / server ' + ARUS_VERSION,
      'Perangkat: ' + str_(about.device, 200),
      'Bahasa: ' + (about.lang === 'en' ? 'English' : 'Indonesia'));
  }
  const name = getSettings_().profile.name;
  let quota = 0;
  try { quota = MailApp.getRemainingDailyQuota(); } catch (err) { console.error(err); fail_('mail_failed'); }
  if (quota < 1) fail_('mail_quota');
  try {
    MailApp.sendEmail({
      to: CONTACT_TO,
      subject: 'AROES ' + CONTACT_TYPES[type][0] + (name ? ' dari ' + name : ''),
      name: 'AROES',
      body: lines.join('\n')
    });
  } catch (err) {
    console.error(err);
    devNote_('contact', err.message || err);
    fail_('mail_failed');
  }
  setProp_('CONTACT_SENT', JSON.stringify(sent.concat(now)));
  return { ok: true };
}

/* ---------------------------------------------------------------
 * Catatan developer
 * Disimpan di Script Properties. Nomor panjang disamarkan; kode rahasia
 * tidak pernah ditulis. Gagal mencatat tidak boleh mengganggu apa pun.
 * --------------------------------------------------------------- */

function devEntries_() {
  try {
    const list = JSON.parse(prop_('DEVLOG') || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function devScrub_(value) {
  let text = String(value === null || value === undefined ? '' : value);
  const token = prop_('TOKEN');
  if (token) text = text.split(token).join('[kode]');
  return text.replace(/https:\/\/[^\s"']+/g, function (url) { return url.split('/').slice(0, 3).join('/') + '/…'; })
    .replace(/\d{6,}/g, '••••').slice(0, 140);
}

function devNote_(kind, message) {
  try {
    const list = devEntries_();
    list.push({ at: nowIso_(), k: String(kind).slice(0, 16), m: devScrub_(message) });
    let kept = list.slice(-DEVLOG_MAX);
    while (JSON.stringify(kept).length > 8500) kept = kept.slice(1);
    setProp_('DEVLOG', JSON.stringify(kept));
  } catch (err) {
    console.error(err);
  }
}

function handleDevLog_(body) {
  if (body.clear) setProp_('DEVLOG', '[]');
  let quota = null;
  try { quota = MailApp.getRemainingDailyQuota(); } catch (e) { quota = null; }
  const triggers = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === HANDLER_PENGINGAT; }).length;
  const rows = {};
  ['tx', 'reminders', 'assets', 'inbox', 'notifLog'].forEach(function (key) { rows[key] = Math.max(0, sheet_(SHEETS[key]).getLastRow() - 1); });
  const subs = getSubscriptions_();
  return {
    ok: true,
    entries: devEntries_().reverse(),
    info: {
      version: ARUS_VERSION, zone: deviceZone_(), triggers: triggers, mailQuota: quota,
      devices: subs.length, declarative: subs.filter(function (s) { return s.app; }).length,
      pushError: devScrub_(prop_('PUSH_LAST_ERROR') || ''), rows: rows
    }
  };
}
