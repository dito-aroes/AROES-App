/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Lampiran.gs
 * Fungsi : Lampiran transaksi dan pengingat (foto atau PDF). File disimpan
 *          di folder "AROES - Bukti Transaksi" di Google Drive-mu, dan
 *          daftarnya dicatat di kolom "Lampiran" pada sheet pemiliknya.
 * Privasi: folder dan file tidak dibagikan ke siapa pun. Aplikasi hanya
 *          bisa mengambilnya lewat kode rahasia.
 * ===================================================================== */

const ATT_FOLDER_NAME = 'AROES - Bukti Transaksi';
const ATT_MAX_FILES = 5;
/* Panjang teks base64, setara file sekitar 4,5 MB. */
const ATT_MAX_DATA = 6200000;
const ATT_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

function attList_(value) {
  try {
    const list = JSON.parse(value || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function attFolder_() {
  const id = prop_('ATT_FOLDER_ID');
  if (id) {
    try {
      const saved = DriveApp.getFolderById(id);
      if (!saved.isTrashed()) return saved;
    } catch (e) {
      console.error(e);
    }
  }
  const folder = DriveApp.createFolder(ATT_FOLDER_NAME);
  setProp_('ATT_FOLDER_ID', folder.getId());
  return folder;
}

/* Isi file harus cocok dengan jenisnya, bukan sekadar namanya. */
function attBytes_(data, mime) {
  if (!ATT_TYPES.hasOwnProperty(mime) || typeof data !== 'string' || data.length < 8) fail_('invalid_attachment');
  if (data.length > ATT_MAX_DATA) fail_('attachment_too_large');
  let bytes = null;
  try { bytes = Utilities.base64Decode(data); } catch (e) { fail_('invalid_attachment'); }
  const head = hex_(bytes.slice(0, 4));
  const matches = mime === 'image/jpeg' ? head.indexOf('ffd8ff') === 0 : mime === 'image/png' ? head === '89504e47' : head === '25504446';
  if (!matches) fail_('invalid_attachment');
  return bytes;
}

function attName_(name, mime) {
  const base = str_(name, 60).replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[\\\/:*?"<>|\r\n\t]+/g, ' ').trim() || 'bukti';
  return base + '.' + ATT_TYPES[mime];
}

/* Pemilik lampiran: transaksi (bawaan) atau pengingat. */
function attOwner_(body) {
  return { table: body.kind === 'rem' ? SHEETS.reminders : SHEETS.tx, id: id_(body.txId) };
}

function attSave_(table, row, list) {
  const sheet = sheet_(table);
  if (headerOf_(sheet).indexOf('Lampiran') < 0) ensureSheet_(getSS_(), table);
  row.attachments = list.length ? JSON.stringify(list) : '';
  writeRow_(table, row._row, row);
}

function attTrash_(fileId) {
  try {
    DriveApp.getFileById(fileId).setTrashed(true);
  } catch (e) {
    console.error(e);
  }
}

/* Dipanggil saat kunci dipegang. Unggahan ulang dengan ref sama tidak dobel. */
function attState_(owner, ref) {
  const row = findRowById_(owner.table, owner.id);
  if (!row) fail_('not_found');
  const list = attList_(row.attachments);
  const done = list.some(function (a) { return a.ref === ref; });
  if (!done && list.length >= ATT_MAX_FILES) fail_('too_many_attachments');
  return { row: row, list: list, done: done };
}

function handleAttAdd_(body) {
  const owner = attOwner_(body);
  const ref = id_(body.ref);
  const mime = String(body.mime || '');
  const bytes = attBytes_(body.data, mime);
  const before = withLock_(function () { return attState_(owner, ref); });
  if (before.done) return { ok: true, attachments: before.list };

  /* File diunggah di luar kunci supaya perangkat lain tidak menunggu. */
  const name = attName_(body.name, mime);
  const driveName = owner.table === SHEETS.reminders
    ? before.row.dueDate + ' pengingat ' + name
    : before.row.date + ' ' + (before.row.currency || 'IDR') + ' ' + before.row.amount + ' ' + name;
  const file = attFolder_().createFile(Utilities.newBlob(bytes, mime, driveName));
  let kept = false;
  try {
    return withLock_(function () {
      const state = attState_(owner, ref);
      if (state.done) return { ok: true, attachments: state.list };
      const list = state.list.concat({ id: file.getId(), ref: ref, name: name, mime: mime, size: bytes.length, at: nowIso_() });
      attSave_(owner.table, state.row, list);
      kept = true;
      return { ok: true, attachments: list };
    });
  } finally {
    if (!kept) attTrash_(file.getId());
  }
}

/* Hanya file yang tercatat pada pemiliknya yang boleh diambil. */
function attFind_(body) {
  const owner = attOwner_(body);
  const row = findRowById_(owner.table, owner.id);
  if (!row) fail_('not_found');
  const list = attList_(row.attachments);
  const entry = list.filter(function (a) { return a.id === body.fileId; })[0];
  if (!entry) fail_('not_found');
  return { table: owner.table, row: row, list: list, entry: entry };
}

function handleAttGet_(body) {
  const found = attFind_(body);
  let file = null;
  try { file = DriveApp.getFileById(found.entry.id); } catch (e) { fail_('file_missing'); }
  if (file.isTrashed()) fail_('file_missing');
  return { ok: true, name: found.entry.name, mime: found.entry.mime, data: Utilities.base64Encode(file.getBlob().getBytes()) };
}

function handleAttDelete_(body) {
  const found = attFind_(body);
  const list = found.list.filter(function (a) { return a.id !== found.entry.id; });
  attSave_(found.table, found.row, list);
  attTrash_(found.entry.id);
  return { ok: true, attachments: list };
}
