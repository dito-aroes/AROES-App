/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : urutan.js
 * Fungsi : Urutan pilihan sendiri untuk sumber dana, kartu, aset, dan
 *          pantauan harga: lembar dengan pegangan seret dan tombol naik/turun.
 * Simpan : di pengaturan (ikut ke semua perangkat). Selama Apps Script belum
 *          diperbarui, disimpan di perangkat ini saja.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const O = (A.order = {});

  /* Yang ada di daftar urutan tampil dulu; sisanya (misalnya sumber baru)
     menyusul dengan urutan semula. */
  O.sort = function (list, ids, idOf) {
    if (!ids || !ids.length) return list;
    const at = new Map(ids.map((id, i) => [id, i]));
    const rank = (x) => { const i = at.get(idOf ? idOf(x) : x.id); return i === undefined ? ids.length : i; };
    return list.map((x, i) => [x, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((p) => p[0]);
  };

  O.get = function (key, settings) {
    const s = settings || (A.store && A.store.data.settings);
    const synced = s && s.order && s.order[key];
    if (synced && synced.length) return synced;
    return (A.prefs && A.prefs.order && A.prefs.order[key]) || [];
  };

  O.synced = () => !A.serverTooOld(A.store.data.version, A.SERVER_ORDER);

  /* changes: { funds: [...], assets: [...], kinds: [...] } */
  O.save = function (changes) {
    /* Urutan bagian Charts ikut di daftar 'kinds'; jangan terhapus saat urutan aset disimpan. */
    if (changes.kinds && !changes.kinds.some((id) => id.indexOf('chart-') === 0)) changes = Object.assign({}, changes, { kinds: changes.kinds.concat(O.get('kinds').filter((id) => id.indexOf('chart-') === 0)) });
    const synced = O.synced();
    A.prefs.order = Object.assign({}, A.prefs.order, synced ? {} : changes);
    if (synced) Object.keys(changes).forEach((k) => delete A.prefs.order[k]);
    A.savePrefs();
    return synced ? A.store.enqueue({ type: 'settings', patch: { order: changes } }) : Promise.resolve({ ok: true, local: true });
  };

  /* ---------- Lembar atur urutan ---------- */
  function sortable(items, body) {
    const list = el('ul', { class: 'sort-list' });
    function paint() {
      const rows = Array.from(list.children);
      rows.forEach((row, i) => {
        row.querySelector('.sort-up').disabled = i === 0;
        row.querySelector('.sort-down').disabled = i === rows.length - 1;
      });
    }
    function step(row, by) {
      if (by < 0 && row.previousElementSibling) list.insertBefore(row, row.previousElementSibling);
      else if (by > 0 && row.nextElementSibling) list.insertBefore(row.nextElementSibling, row);
      else return;
      paint();
      const button = row.querySelector(by < 0 ? '.sort-up' : '.sort-down');
      (button.disabled ? row.querySelector(by < 0 ? '.sort-down' : '.sort-up') : button).focus({ preventScroll: true });
      row.scrollIntoView({ block: 'nearest' });
    }
    /* Yang diseret tetap di tempatnya dalam daftar (supaya sentuhan tidak
       lepas); tetangganya yang dipindahkan melewatinya. */
    function drag(row, handle) {
      let from = null;
      const move = (e) => {
        if (!from) return;
        const edge = body().getBoundingClientRect();
        if (e.clientY < edge.top + 40) body().scrollTop -= 10;
        else if (e.clientY > edge.bottom - 40) body().scrollTop += 10;
        const travelled = () => e.clientY - from.y + body().scrollTop - from.scroll;
        const shift = () => travelled() - (row.offsetTop - from.top);
        const prev = row.previousElementSibling;
        const next = row.nextElementSibling;
        if (prev && shift() < -prev.offsetHeight / 2) list.insertBefore(prev, row.nextElementSibling);
        else if (next && shift() > next.offsetHeight / 2) list.insertBefore(next, row);
        row.style.transform = 'translateY(' + shift() + 'px)';
      };
      const end = () => {
        if (!from) return;
        from = null;
        row.classList.remove('lifted');
        row.style.transform = '';
        paint();
      };
      handle.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        e.preventDefault();
        from = { y: e.clientY, top: row.offsetTop, scroll: body().scrollTop };
        row.classList.add('lifted');
        try { handle.setPointerCapture(e.pointerId); } catch (err) { /* peramban lama */ }
      });
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    }
    items.forEach((item) => {
      const handle = el('span', { class: 'sort-grip', 'aria-hidden': 'true' }, A.icon('grip'));
      const row = el('li', { class: 'sort-row', dataset: { id: item.id } }, handle,
        A.icons.node(item.iconKey, item.icon),
        el('span', { class: 'sort-name' }, item.name),
        el('button', { type: 'button', class: 'icon-btn sort-up', 'aria-label': A.t('sort.up', { name: item.name }), onclick: () => step(row, -1) }, A.icon('up')),
        el('button', { type: 'button', class: 'icon-btn sort-down', 'aria-label': A.t('sort.down', { name: item.name }), onclick: () => step(row, 1) }, A.icon('down')));
      drag(row, handle);
      list.append(row);
    });
    paint();
    list.ids = () => Array.from(list.children).map((row) => row.dataset.id);
    return list;
  }

  /* groups: [{ key, title, items: [{ id, name, icon }] }]. onSave menerima
     { key: [id...] }; onReset (boleh kosong) mengembalikan urutan awal. */
  O.open = function (groups, onSave, onReset) {
    const t = A.t;
    let sheet = null;
    const body = () => sheet.body;
    const made = groups.filter((g) => g.items.length > 1).map((g) => ({ key: g.key, title: g.title, list: sortable(g.items, body) }));
    const submit = el('button', { type: 'button', class: 'btn btn-primary btn-block sort-save' }, t('common.save'));
    sheet = A.ui.sheet({
      title: t('sort.title'), className: 'sheet-form sheet-sort', footer: submit,
      body: [
        el('p', { class: 'field-hint' }, t(O.synced() ? 'sort.hint' : 'sort.hintLocal')),
        ...made.map((g) => el('section', { class: 'sort-group', dataset: { group: g.key } }, el('h3', null, g.title), g.list)),
        onReset ? el('button', { type: 'button', class: 'text-btn sort-reset', onclick: () => { sheet.close(); onReset(); A.ui.toast(t('sort.resetDone'), 'success'); A.refresh(); } }, t('sort.reset')) : null
      ]
    });
    submit.addEventListener('click', () => {
      const result = {};
      made.forEach((g) => { result[g.key] = g.list.ids(); });
      sheet.close();
      onSave(result);
      A.ui.toast(t('sort.saved'), 'success');
      A.refresh();
    });
  };

  O.button = (onClick) => el('div', { class: 'sort-bar' },
    el('button', { type: 'button', class: 'text-btn sort-open', onclick: onClick }, A.icon('sort'), A.t('sort.title')));
})();
