/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : lampiran.js
 * Fungsi : Lampiran transaksi dan pengingat (foto atau PDF, opsional):
 *          memperkecil foto, antrean unggah yang aman saat offline, lihat, bagikan,
 *          dan hapus.
 * Privasi: file disimpan di folder pribadi Google Drive-mu. Di HP, file
 *          hanya menunggu sampai terkirim, lalu dibuang.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const S = A.store;
  const el = A.el;
  const L = (A.attachments = { MAX: 5 });
  const PDF_LIMIT = 4 * 1024 * 1024;
  const IMAGE_CHARS = 2600000;
  /* Kesalahan yang tidak akan sembuh walau dicoba lagi. */
  const PERMANENT = ['invalid_attachment', 'attachment_too_large', 'too_many_attachments', 'not_found'];

  const changed = () => { if (window.Event && document.dispatchEvent) document.dispatchEvent(new Event('arus-att')); };

  /* ---------- Antrean di HP (IndexedDB) ---------- */
  let queue = [];
  let database = null;

  function store(mode, work) {
    return new Promise((resolve) => {
      if (!database) return resolve();
      try {
        const run = database.transaction('files', mode);
        const request = work(run.objectStore('files'));
        run.oncomplete = () => resolve(request && request.result);
        run.onerror = run.onabort = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  const ready = new Promise((resolve) => {
    if (!window.indexedDB) return resolve();
    try {
      const open = window.indexedDB.open(A.isDemo ? 'arus-lampiran-demo' : 'arus-lampiran', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('files', { keyPath: 'ref' });
      open.onsuccess = () => { database = open.result; resolve(); };
      open.onerror = () => resolve();
    } catch (e) {
      resolve();
    }
  }).then(() => store('readonly', (s) => s.getAll())).then((saved) => {
    (saved || []).forEach((item) => { if (!queue.some((q) => q.ref === item.ref)) queue.push(item); });
    if (queue.length) {
      changed();
      if (S.status === 'ok') setTimeout(() => L.flush(), 0);
    }
  });

  /* Pemilik lampiran: transaksi ('tx', bawaan) atau pengingat ('rem'). */
  const rows = (kind) => (kind === 'rem' ? S.data.reminders : S.data.transactions);
  const find = (id, kind) => rows(kind).find((x) => x.id === id);
  const unsent = (id, kind) => S.outbox.some((op) => {
    const item = kind === 'rem' ? op.reminder : op.tx;
    return !!item && item.id === id;
  });
  const target = (id, kind) => (kind === 'rem' ? { txId: id, kind: 'rem' } : { txId: id });

  L.saved = (id, kind) => {
    const row = find(id, kind);
    return (row && row.attachments) || [];
  };
  L.pending = (id, kind) => queue.filter((q) => q.txId === id && (q.kind || 'tx') === (kind || 'tx'));
  L.countFor = (row, kind) => ((row.attachments && row.attachments.length) || 0) + L.pending(row.id, kind).length;

  function setSaved(id, kind, list) {
    const row = find(id, kind);
    if (!row) return;
    row.attachments = list || [];
    S.persist();
    S.emit();
  }

  async function drop(ref) {
    queue = queue.filter((q) => q.ref !== ref);
    await store('readwrite', (s) => s.delete(ref));
    changed();
  }

  L.clear = async function () {
    queue = [];
    await ready;
    await store('readwrite', (s) => s.clear());
    changed();
  };

  L.queue = async function (ownerId, item, kind) {
    const entry = { ref: item.ref, txId: ownerId, kind: kind || 'tx', name: item.name, mime: item.mime, data: item.data, error: '' };
    queue.push(entry);
    changed();
    await ready;
    await store('readwrite', (s) => s.put(entry));
    L.flush();
  };

  let busy = false;
  let again = false;

  /* Mengirim lampiran satu per satu, sesudah pemiliknya ada di server. */
  L.flush = async function () {
    /* Mode Demo: file contoh cukup tinggal di HP, di antrean demo. */
    if (A.isDemo) return;
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    try {
      await ready;
      do {
        again = false;
        for (const item of queue.slice()) {
          const config = S.config;
          if (!config) return;
          if (unsent(item.txId, item.kind)) continue;
          if (!find(item.txId, item.kind)) {
            if (S.status === 'ok') await drop(item.ref);
            continue;
          }
          try {
            const res = await A.api('attAdd', Object.assign(target(item.txId, item.kind), { ref: item.ref, name: item.name, mime: item.mime, data: item.data }), config, 120000);
            if (S.config !== config) return;
            queue = queue.filter((q) => q.ref !== item.ref);
            setSaved(item.txId, item.kind, res.attachments);
            await drop(item.ref);
          } catch (err) {
            if (['offline', 'network', 'unauthorized', 'verify_device'].includes(err.code)) return;
            if (PERMANENT.includes(err.code)) {
              await drop(item.ref);
              A.ui.toast(A.t('att.failed', { name: item.name, reason: A.errorText(err.code) }), 'error');
            } else {
              item.error = err.code || 'server_error';
              changed();
            }
          }
        }
      } while (again);
    } finally {
      busy = false;
    }
  };

  let seen = 0;
  S.subscribe(() => {
    if (!S.config) {
      if (queue.length) L.clear();
      return;
    }
    if (S.status === 'ok' && S.lastSync !== seen) {
      seen = S.lastSync;
      if (queue.length) L.flush();
    }
  });

  /* ---------- Menyiapkan file ---------- */
  function readBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = () => reject(new A.ApiError('invalid_attachment'));
      reader.readAsDataURL(file);
    });
  }

  async function decode(file) {
    if (window.createImageBitmap) {
      try {
        return { image: await window.createImageBitmap(file, { imageOrientation: 'from-image' }), done: () => {} };
      } catch (e) { /* coba cara lama di bawah */ }
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch (e) {
      URL.revokeObjectURL(url);
      throw new A.ApiError('invalid_image');
    }
    return { image: image, done: () => URL.revokeObjectURL(url) };
  }

  /* Foto diperkecil menjadi JPEG supaya cepat dikirim dan hemat ruang. */
  L.shrink = async function (file, maxSide, maxChars) {
    const source = await decode(file);
    try {
      const image = source.image;
      let scale = Math.min(1, maxSide / Math.max(image.width, image.height));
      let quality = 0.85;
      for (let attempt = 0; attempt < 8; attempt++) {
        const canvas = el('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const paint = canvas.getContext('2d');
        paint.fillStyle = '#fff';
        paint.fillRect(0, 0, canvas.width, canvas.height);
        paint.drawImage(image, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/jpeg', quality).split(',')[1] || '';
        if (data.length > 100 && data.length <= maxChars) return data;
        if (quality > 0.66) quality -= 0.1;
        else scale *= 0.8;
      }
      throw new A.ApiError('image_too_large');
    } finally {
      source.done();
    }
  };

  const baseName = (name) => String(name || '').replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ').trim().slice(0, 50) || 'bukti';
  L.item = (data, name, mime) => ({
    ref: A.uid(), mime: mime, data: data,
    name: baseName(name) + (mime === 'application/pdf' ? '.pdf' : mime === 'image/png' ? '.png' : '.jpg')
  });

  L.prepare = async function (file) {
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
      if (file.size > PDF_LIMIT) throw new A.ApiError('attachment_too_large');
      return L.item(await readBase64(file), file.name, 'application/pdf');
    }
    if (!/^image\//.test(file.type) && !/\.(jpe?g|png|heic|heif|webp)$/i.test(file.name)) throw new A.ApiError('invalid_attachment');
    return L.item(await L.shrink(file, 1600, IMAGE_CHARS), file.name, 'image/jpeg');
  };

  /* ---------- Tombol klip dan daftar lampiran di formulir ---------- */
  L.control = function (options) {
    const txId = options.txId;
    const kind = options.kind || 'tx';
    const staged = options.staged;
    const sources = A.ui.sources((files) => add(files), true);
    const choose = () => {
      let sheet = null;
      sheet = A.ui.sheet({ title: A.t('att.add'), className: 'sheet-pick', body: [sources.row(() => sheet.close())] });
    };
    const text = options.text;
    const caption = options.caption;
    const label = A.t('att.add') + (caption ? ' (' + caption + ')' : '');
    const button = el('button', { type: 'button', class: 'att-add' + (text ? ' wide' : caption ? ' captioned' : ''), 'aria-label': text ? null : label, title: A.t('att.add'), onclick: choose },
      A.icon('clip'), text ? el('span', null, text) : null, caption ? el('small', { 'aria-hidden': 'true' }, caption) : null);
    const list = el('div', { class: 'att-list' });
    const entries = () => (txId ? L.saved(txId, kind).concat(L.pending(txId, kind)) : staged);

    function render() {
      const items = entries();
      list.hidden = !items.length;
      list.replaceChildren(...items.map((entry) => el('button', {
        type: 'button', class: 'att-chip',
        onclick: () => L.view(entry, txId, () => {
          if (!txId) staged.splice(staged.indexOf(entry), 1);
          render();
        }, kind)
      },
      A.icon(entry.mime === 'application/pdf' ? 'file' : 'camera'),
      el('span', { class: 'att-name' }, entry.name),
      txId && !entry.id ? el('span', { class: 'badge' }, A.t(entry.error ? 'att.retry' : 'att.waiting')) : null)));
    }

    async function add(files) {
      for (const file of files) {
        if (entries().length >= L.MAX) {
          A.ui.toast(A.errorText('too_many_attachments'), 'error');
          break;
        }
        try {
          const item = await L.prepare(file);
          if (txId) {
            await L.queue(txId, item, kind);
            A.ui.toast(A.t('att.added'), 'success');
          } else {
            staged.push(item);
          }
        } catch (err) {
          A.ui.toast(A.errorText(err.code || 'invalid_attachment'), 'error');
        }
        render();
      }
    }

    document.addEventListener('arus-att', render);
    render();
    return {
      button: el('span', { class: 'att-button' }, button, sources.inputs),
      list: list,
      dispose: () => document.removeEventListener('arus-att', render)
    };
  };

  /* ---------- Melihat satu lampiran ---------- */
  function bytesOf(base64) {
    const binary = atob(base64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }

  async function shareFile(base64, mime, name) {
    const file = new File([bytesOf(base64)], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { /* dibatalkan */ }
      return;
    }
    const url = URL.createObjectURL(file);
    const link = el('a', { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  L.view = function (entry, txId, onRemoved, kind) {
    const t = A.t;
    const box = el('div', { class: 'att-box' }, el('span', { class: 'spinner', 'aria-hidden': 'true' }), el('p', { class: 'muted' }, t('att.loading')));
    const share = el('button', { type: 'button', class: 'btn btn-secondary btn-block', hidden: true }, A.icon('download'), t('att.share'));
    let sheet = null;

    function show(data, mime) {
      if (mime === 'application/pdf') box.replaceChildren(el('div', { class: 'empty-mark' }, A.icon('file')), el('p', { class: 'muted' }, t('att.pdf')));
      else box.replaceChildren(el('img', { class: 'att-view', src: 'data:' + mime + ';base64,' + data, alt: entry.name, onclick: () => box.classList.toggle('zoomed') }));
      share.hidden = false;
      share.onclick = () => shareFile(data, mime, entry.name);
    }

    async function remove() {
      const yes = await A.ui.confirm({ title: t('att.removeTitle'), text: t(entry.id ? 'att.removeText' : 'att.removeLocal') });
      if (!yes) return;
      try {
        if (entry.id) {
          const res = await A.api('attDelete', Object.assign(target(txId, kind), { fileId: entry.id }));
          setSaved(txId, kind, res.attachments);
        } else if (txId) {
          await drop(entry.ref);
        }
        sheet.close();
        if (onRemoved) onRemoved();
        A.ui.toast(t('att.removed'), 'success');
      } catch (err) {
        A.ui.toast(A.errorText(err.code), 'error');
      }
    }

    sheet = A.ui.sheet({
      title: entry.name,
      className: 'sheet-form sheet-proof',
      body: [box, share, el('button', { type: 'button', class: 'btn btn-link-danger', onclick: remove }, A.icon('trash'), t('att.remove'))]
    });
    if (entry.data) show(entry.data, entry.mime);
    else {
      A.api('attGet', Object.assign(target(txId, kind), { fileId: entry.id }), null, 90000)
        .then((res) => show(res.data, res.mime))
        .catch((err) => box.replaceChildren(el('p', { class: 'form-error' }, A.errorText(err.code))));
    }
  };
})();
