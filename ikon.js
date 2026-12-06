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

  /* Gambar dimuat utuh (tidak dipotong, tanpa bidang tambahan). PNG selalu tetap
     PNG supaya latar transparannya terjaga; kalau terlalu besar, ukurannya
     diturunkan. Hanya foto JPEG yang boleh disimpan sebagai JPEG. */
  I.shrink = function (file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      const done = () => URL.revokeObjectURL(url);
      image.onerror = () => { done(); reject(new Error('image')); };
      image.onload = () => {
        done();
        if (!image.width || !image.height) return reject(new Error('image'));
        const draw = (side) => {
          const scale = side / Math.max(image.width, image.height);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
          return canvas;
        };
        const photo = file.type === 'image/jpeg';
        const sizes = photo ? [SIDE] : [SIDE, 80, 64, 48];
        let data = '';
        for (const side of sizes) {
          data = draw(side).toDataURL('image/png');
          if (data.length <= MAX) return resolve(data);
        }
        for (let quality = 0.85; photo && quality > 0.3; quality -= 0.2) {
          data = draw(SIDE).toDataURL('image/jpeg', quality);
          if (data.length <= MAX) return resolve(data);
        }
        reject(new Error('image'));
      };
      image.src = url;
    });
  };

  /* Ikon dari kumpulan ikon garis diubah jadi gambar PNG, supaya disimpan dan
     tampil sama seperti gambar unggahan (tanpa perubahan di server). */
  I.fromPack = function (name) {
    return new Promise((resolve, reject) => {
      const path = (A.iconPack || {})[name];
      if (!path) return reject(new Error('icon'));
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="#5aa0ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
      const image = new Image();
      image.onerror = () => reject(new Error('icon'));
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 96; canvas.height = 96;
        canvas.getContext('2d').drawImage(image, 0, 0, 96, 96);
        resolve(canvas.toDataURL('image/png'));
      };
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  };

  /* Tombol ikon di form Tambah: pratinjau bulat; ketuk untuk memilih dari daftar ikon
     atau mengunggah gambar. Pilihannya disimpan di state.icon dan baru dikirim saat
     sumbernya disimpan (I.attach). */
  I.chooser = function (state, fallback) {
    const button = el('button', { type: 'button', class: 'icon-chooser', 'aria-label': A.t('ico.add'), title: A.t('ico.add') });
    const draw = () => button.replaceChildren(
      state.icon ? el('span', { class: 'tx-icon custom' }, el('img', { src: state.icon, alt: '' })) : el('span', { class: 'tx-icon' }, A.icon(fallback())),
      el('span', { class: 'icon-chooser-edit', 'aria-hidden': 'true' }, A.icon('pencil')));
    const set = (data) => { state.icon = data; draw(); };
    button.addEventListener('click', () => {
      if (A.serverTooOld(A.store.data.version, A.SERVER_ICONS)) return A.ui.toast(A.t('ico.oldServer'), 'error', 6000);
      const input = el('input', { type: 'file', accept: 'image/*', hidden: true });
      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) return;
        I.shrink(file).then((data) => { sheet.close(); set(data); }, () => A.ui.toast(A.t('ico.bad'), 'error', 6000));
      });
      const sheet = A.ui.sheet({
        title: A.t('ico.add'),
        className: 'sheet-form',
        body: [
          el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { input.click(); } }, A.icon('camera'), A.t('ico.pick')),
          el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => {
            sheet.close();
            A.pickIcon('', (name) => { I.fromPack(name).then(set, () => set('')); });
          } }, A.icon('dots'), A.t('ico.fromList')),
          state.icon ? el('button', { type: 'button', class: 'btn btn-link-danger btn-block', onclick: () => { sheet.close(); set(''); } }, A.icon('trash'), A.t('ico.remove')) : null,
          el('p', { class: 'field-hint' }, A.t('ico.hint')), input]
      });
    });
    draw();
    button.redraw = draw;
    return button;
  };
  /* Mengirim ikon pilihan setelah sumber dana dikirim. */
  I.attach = function (state, id) {
    if (state.icon) A.store.enqueue({ type: 'icon', id: I.account(id), data: state.icon });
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
