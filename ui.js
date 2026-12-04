/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : ui.js
 * Fungsi : Komponen tampilan yang dipakai berulang: notifikasi singkat
 *          (toast), dialog konfirmasi, panel bawah, pilihan, sakelar.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const UI = (A.ui = {});
  const stack = [];

  /* ---------- Logo ---------- */
  /* Bilah atas memakai tanda dan tulisan; layar sambungan dan layar kunci juga tagline. */
  A.brand = function (large) {
    return el('div', { class: large ? 'brand brand-large' : 'brand' },
      el('img', { class: 'brand-mark', src: 'logo-tanda.svg', alt: '' }),
      el('img', { class: 'brand-word', src: 'logo-tulisan.svg', alt: 'AROES' }),
      large ? el('p', { class: 'tagline', lang: 'en' }, 'Keep Life in Flow') : null);
  };

  /* ---------- Toast ---------- */
  UI.toast = function (message, kind, duration) {
    const host = document.getElementById('toasts');
    const node = el('div', { class: 'toast' });
    let timer = null;
    const dismiss = () => node.remove();
    function show(text, type, ms) {
      node.className = 'toast toast-' + type;
      node.setAttribute('role', type === 'error' ? 'alert' : 'status');
      const mark = type === 'loading' ? el('span', { class: 'spinner', 'aria-hidden': 'true' })
        : A.icon(type === 'success' ? 'check' : type === 'error' ? 'close' : 'bell');
      node.replaceChildren(mark, el('span', null, text));
      clearTimeout(timer);
      if (type !== 'loading') timer = setTimeout(dismiss, ms || (type === 'error' ? 6000 : 2800));
      if (!node.isConnected) host.replaceChildren(node);
    }
    node.addEventListener('click', dismiss);
    show(message, kind || 'info', duration);
    return { update: show, dismiss: dismiss };
  };

  /* Umpan balik saat menyimpan: berhasil, tersimpan offline, atau gagal. */
  UI.saveFeedback = async function (promise, successText) {
    const toast = UI.toast(A.t('tx.saving'), 'loading');
    const result = await promise;
    if (result.ok) toast.update(successText, 'success');
    else if (result.queued) toast.update(A.t(result.error === 'unauthorized' ? 'save.queuedAuth' : 'save.offline'), 'info', 4500);
    else toast.update(A.t('save.failed', { reason: A.errorText(result.error) }), 'error');
    return result;
  };

  /* ---------- Lapisan (panel dan dialog) ---------- */
  function openLayer(node, onEscape) {
    const entry = { node: node, escape: onEscape, focus: document.activeElement };
    document.getElementById('layer').append(node);
    stack.push(entry);
    document.documentElement.classList.add('locked');
    return function close() {
      const i = stack.indexOf(entry);
      if (i < 0) return;
      stack.splice(i, 1);
      node.remove();
      if (!stack.length) document.documentElement.classList.remove('locked');
      if (entry.focus && entry.focus.isConnected && entry.focus.focus) entry.focus.focus({ preventScroll: true });
    };
  }
  UI.hasLayer = () => stack.length > 0;
  UI.closeAll = () => { for (let i = stack.length; i > 0 && stack.length; i--) stack[stack.length - 1].escape(); };
  UI.isTop = (node) => stack.length > 0 && stack[stack.length - 1].node === node;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length && !(A.lock && A.lock.sealed())) stack[stack.length - 1].escape();
  });

  UI.sheet = function (options) {
    let close = null;
    const done = () => {
      close();
      if (options.onClose) options.onClose();
    };
    const body = el('div', { class: 'sheet-body' }, options.body);
    const panel = el('div', { class: 'sheet ' + (options.className || ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': options.title, tabindex: '-1' },
      el('header', { class: 'sheet-head' },
        el('h2', null, options.title),
        options.headExtra || null,
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': A.t('common.close'), onclick: done }, A.icon('close'))),
      body,
      options.footer ? el('footer', { class: 'sheet-foot' }, options.footer) : null);
    const wrap = el('div', { class: 'backdrop', onclick: (e) => { if (e.target === wrap) done(); } }, panel);
    close = openLayer(wrap, done);
    panel.focus({ preventScroll: true });
    return { close: done, panel: panel, body: body, wrap: wrap };
  };

  UI.dialog = function (options) {
    return new Promise((resolve) => {
      let close = null;
      const finish = (value) => { close(); resolve(value); };
      const buttons = options.actions.map((a) => el('button', { type: 'button', class: 'btn ' + (a.style || 'btn-quiet'), onclick: () => finish(a.value) }, a.label));
      const box = el('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': options.title },
        el('h2', null, options.title),
        options.text ? el('p', null, options.text) : null,
        el('div', { class: 'dialog-actions ' + (options.grid ? 'grid' : '') }, buttons));
      const wrap = el('div', { class: 'backdrop center', onclick: (e) => { if (e.target === wrap) finish(null); } }, box);
      close = openLayer(wrap, () => finish(null));
      const safe = buttons[0];
      if (safe) safe.focus({ preventScroll: true });
    });
  };

  UI.confirm = async function (options) {
    const value = await UI.dialog({
      title: options.title,
      text: options.text,
      actions: [
        { label: A.t('common.cancel'), value: false },
        { label: options.confirmLabel || A.t('common.delete'), value: true, style: options.danger === false ? 'btn-primary' : 'btn-danger' }
      ]
    });
    return value === true;
  };

  /* ---------- Kontrol ---------- */
  UI.segmented = function (items, value, onChange, label) {
    const box = el('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label || '' });
    const render = (current) => {
      box.replaceChildren(...items.map((item) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': item.value === current ? 'true' : 'false',
        class: item.value === current ? 'on' : '', dataset: { value: item.value },
        onclick: () => { if (item.value !== current) { current = item.value; render(current); onChange(current); } }
      }, item.label)));
    };
    render(value);
    return box;
  };

  UI.toggle = function (label, hint, checked, onChange) {
    const button = el('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': checked ? 'true' : 'false', 'aria-label': label });
    button.addEventListener('click', () => {
      const next = button.getAttribute('aria-checked') !== 'true';
      button.setAttribute('aria-checked', next ? 'true' : 'false');
      onChange(next);
    });
    return el('div', { class: 'row toggle-row' },
      el('div', { class: 'row-text' }, el('span', { class: 'row-title' }, label), hint ? el('span', { class: 'row-hint' }, hint) : null),
      button);
  };

  /* Isian nominal dengan pemisah ribuan dan maksimal 2 desimal. Tombol desimal
     di keyboard bisa koma atau titik (tergantung wilayah HP), keduanya diterima. */
  UI.moneyInput = function (value, attrs) {
    const input = el('input', Object.assign({ type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0' }, attrs));
    let shown = '';
    const show = (typed) => {
      input.value = typed === '' ? '' : A.groupTyped(typed);
      shown = input.value;
    };
    const format = (event) => {
      let text = input.value;
      const pasted = (event && /^insertFrom/.test(event.inputType || '')) || text.length > shown.length + 1;
      if (pasted) return show(A.looseTyped(text));
      /* Pemisah yang baru saja diketik berarti desimal; titik lainnya pemisah ribuan. */
      if (text.length === shown.length + 1) {
        let at = 0;
        while (at < shown.length && shown[at] === text[at]) at++;
        if (text[at] === '.' || text[at] === ',') text = text.slice(0, at) + (shown.includes(',') ? '' : ',') + text.slice(at + 1);
      }
      const cut = text.indexOf(',');
      const digits = (s) => s.replace(/\D/g, '');
      const whole = digits(cut < 0 ? text : text.slice(0, cut)).replace(/^0+(?=\d)/, '').slice(0, 12);
      show(cut < 0 ? whole : (whole || '0') + ',' + digits(text.slice(cut + 1)).slice(0, 2));
    };
    show(A.toTyped(value));
    input.addEventListener('focus', () => { shown = input.value; });
    input.addEventListener('input', format);
    input.addEventListener('blur', () => { if (input.value.endsWith(',')) show(input.value.slice(0, -1).replace(/\./g, '')); });
    input.amount = () => A.typedValue(input.value.replace(/\./g, ''));
    input.setAmount = (n) => show(A.toTyped(n));
    return input;
  };

  /* ---------- Nomor rekening dan salin ---------- */
  function copyFallback(text) {
    const box = el('textarea', { readonly: true, class: 'sr-only', value: text });
    document.body.append(box);
    box.select();
    box.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    box.remove();
    return ok;
  }
  UI.copy = async function (text, message) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (e) {
      ok = copyFallback(text);
    }
    UI.toast(ok ? message : A.t('acc.copyFailed'), ok ? 'success' : 'error');
    return ok;
  };

  UI.numberLine = function (account) {
    return el('div', { class: 'acct-line' },
      el('span', { class: 'acct-text' }, el('small', null, A.numberLabel(account.id)), el('span', { class: 'acct-no' }, account.number)),
      el('button', {
        type: 'button', class: 'btn btn-small btn-secondary copy', 'aria-label': A.t('acc.copyOf', { name: account.name }),
        onclick: () => UI.copy(A.copyValue(account.number), A.t('acc.copied', { name: account.name }))
      }, A.icon('copy'), A.t('acc.copy')));
  };

  /* ---------- Tombol mata: membuka dan menutup sensor semua nominal ---------- */
  A.eyeLabel = (text) => el('span', { class: 'label-eye' }, el('span', null, text), A.eyeButton());
  A.eyeButton = function () {
    const hidden = A.privacy.hidden;
    return el('button', {
      type: 'button', class: 'eye' + (hidden ? '' : ' open'), 'aria-pressed': hidden ? 'false' : 'true',
      'aria-label': A.t(hidden ? 'privacy.show' : 'privacy.hide'),
      onclick: () => {
        /* Layar tidak digambar ulang selama sebuah isian masih aktif. */
        const active = document.activeElement;
        if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) active.blur();
        A.togglePrivacy();
      }
    }, A.icon(hidden ? 'eyeOff' : 'eye'));
  };

  UI.field = function (label, control, hint) {
    const id = control.id || 'f' + Math.random().toString(36).slice(2, 8);
    control.id = id;
    return el('div', { class: 'field' }, el('label', { for: id }, label), control, hint ? el('p', { class: 'field-hint' }, hint) : null);
  };

  UI.empty = function (iconName, title, text, action) {
    return el('div', { class: 'empty' }, el('div', { class: 'empty-mark' }, A.icon(iconName)),
      el('h3', null, title), el('p', null, text), action || null);
  };

  UI.shake = function (node) {
    node.classList.remove('shake');
    void node.offsetWidth;
    node.classList.add('shake');
  };
})();
