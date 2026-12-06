'use strict';
/* Ikon unggahan sendiri untuk sumber dana dan aset. Gambar diperkecil di
   perangkat, lalu disimpan di spreadsheet pemilik supaya sama di semua perangkat. */
(function () {
  const A = window.Arus;
  const el = A.el;
  const SIDE = 96;
  const MAX = 24000;
  const I = A.icons = {};

  I.account = (id) => 'acc:' + id;
  /* Saham dan kripto berbagi ikon per kode (portofolio dan pantauan). */
  I.asset = (x) => (x.symbol ? 'sym:' + x.kind + ':' + x.symbol : 'ast:' + x.id);
  I.get = (key) => (A.store.data.icons || {})[key] || '';

  I.node = function (key, fallback) {
    const data = key ? I.get(key) : '';
    return data ? el('span', { class: 'tx-icon custom' }, el('img', { src: data, alt: '' })) : el('span', { class: 'tx-icon' }, A.icon(fallback));
  };

  /* Gambar dimuat utuh ke kotak kecil (tidak dipotong). */
  I.shrink = function (file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      const done = () => URL.revokeObjectURL(url);
      image.onerror = () => { done(); reject(new Error('image')); };
      image.onload = () => {
        done();
        if (!image.width || !image.height) return reject(new Error('image'));
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SIDE;
        const pen = canvas.getContext('2d');
        const scale = Math.min(SIDE / image.width, SIDE / image.height);
        const w = image.width * scale;
        const h = image.height * scale;
        const draw = () => pen.drawImage(image, (SIDE - w) / 2, (SIDE - h) / 2, w, h);
        draw();
        let data = canvas.toDataURL('image/png');
        /* Foto terlalu besar sebagai PNG: simpan sebagai JPEG berlatar putih. */
        for (let quality = 0.85; data.length > MAX && quality > 0.3; quality -= 0.2) {
          pen.fillStyle = '#fff';
          pen.fillRect(0, 0, SIDE, SIDE);
          draw();
          data = canvas.toDataURL('image/jpeg', quality);
        }
        if (data.length > MAX) return reject(new Error('image'));
        resolve(data);
      };
      image.src = url;
    });
  };

  /* Pratinjau, tombol pilih gambar, dan hapus. Langsung tersimpan. */
  I.editor = function (key, fallback) {
    const box = el('div', { class: 'icon-editor' });
    const store = (data) => {
      A.ui.saveFeedback(A.store.enqueue({ type: 'icon', id: key, data: data }), A.t(data ? 'ico.saved' : 'ico.removed'));
      A.refresh();
      draw();
    };
    const ready = () => {
      if (!A.serverTooOld(A.store.data.version, A.SERVER_ICONS)) return true;
      A.ui.toast(A.t('ico.oldServer'), 'error', 6000);
      return false;
    };
    function draw() {
      const has = !!I.get(key);
      const input = el('input', { type: 'file', accept: 'image/*', class: 'icon-file', hidden: true });
      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) return;
        I.shrink(file).then(store, () => A.ui.toast(A.t('ico.bad'), 'error', 6000));
      });
      box.replaceChildren(I.node(key, fallback),
        el('div', { class: 'icon-editor-text' },
          el('div', { class: 'icon-editor-actions' },
            el('button', { type: 'button', class: 'text-btn icon-pick', onclick: () => { if (ready()) input.click(); } }, A.t(has ? 'ico.change' : 'ico.pick')),
            has ? el('button', { type: 'button', class: 'text-btn icon-clear', onclick: () => { if (ready()) store(''); } }, A.t('ico.remove')) : null),
          el('p', { class: 'field-hint' }, A.t('ico.hint'))),
        input);
    }
    draw();
    return box;
  };
})();
