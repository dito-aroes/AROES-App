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
  /* Bilah atas memakai tanda dan tulisan; layar sambungan dan layar kunci juga tagline.
     Tema terang memakai varian logo berwarna navy; CSS memilih yang tampil. */
  A.brand = function (large) {
    return el('div', { class: large ? 'brand brand-large' : 'brand' },
      el('img', { class: 'brand-mark on-dark', src: 'logo-tanda.svg', alt: '' }),
      el('img', { class: 'brand-mark on-light', src: 'logo-tanda-terang.svg', alt: '' }),
      el('img', { class: 'brand-word on-dark', src: 'logo-tulisan.svg', alt: 'AROES' }),
      el('img', { class: 'brand-word on-light', src: 'logo-tulisan-terang.svg', alt: 'AROES' }),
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
        : A.icon(type === 'success' ? 'check' : type === 'error' ? 'close' : 'info');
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
    else if (result.queued) toast.update(A.t(result.error === 'unauthorized' ? 'save.queuedAuth' : result.error === 'verify_device' ? 'save.queuedVerify' : 'save.offline'), 'info', 4500);
    else toast.update(A.t('save.failed', { reason: A.errorText(result.error) }), 'error');
    return result;
  };

  /* Keyboard layar: panel dinaikkan setinggi keyboard supaya isinya tetap bisa digulir
     dan kolom yang sedang diisi tidak tertutup (iPhone tidak mengecilkan jendela). */
  (function trackKeyboard() {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let last = -1;
    const update = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      const value = kb > 80 ? kb : 0;
      if (value === last) return;
      last = value;
      root.style.setProperty('--kb', value + 'px');
      if (value) {
        const focused = document.activeElement;
        if (focused && focused.closest && focused.closest('.sheet') && /^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName)) setTimeout(() => focused.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
      }
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    document.addEventListener('focusin', () => setTimeout(update, 250));
  })();

  /* ---------- Lapisan (panel dan dialog) ---------- */
  let holdScroll = null;
  function openLayer(node, onEscape) {
    const entry = { node: node, escape: onEscape, focus: document.activeElement };
    document.getElementById('layer').append(node);
    if (!stack.length) {
      /* Selama panel terbuka halaman di belakangnya tidak boleh bergeser (fokus ke isi panel sempat melemparnya ke bawah). */
      const keep = window.scrollY;
      holdScroll = () => { if (Math.abs(window.scrollY - keep) > 1) window.scrollTo(0, keep); };
      window.addEventListener('scroll', holdScroll);
    }
    stack.push(entry);
    document.documentElement.classList.add('locked');
    return function close() {
      const i = stack.indexOf(entry);
      if (i < 0) return;
      stack.splice(i, 1);
      node.remove();
      if (!stack.length) { document.documentElement.classList.remove('locked'); if (holdScroll) { holdScroll(); window.removeEventListener('scroll', holdScroll); holdScroll = null; } }
      if (entry.focus && entry.focus.isConnected && entry.focus.focus) entry.focus.focus({ preventScroll: true });
    };
  }
  UI.hasLayer = () => stack.length > 0;
  /* Menutup semua lapisan: panel yang ditutup begini tidak membuka lagi panel asalnya. */
  UI.closingAll = false;
  UI.closeAll = () => {
    UI.closingAll = true;
    try { for (let i = stack.length; i > 0 && stack.length; i--) stack[stack.length - 1].escape(); } finally { UI.closingAll = false; }
  };
  UI.isTop = (node) => stack.length > 0 && stack[stack.length - 1].node === node;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length && !(A.lock && A.lock.sealed())) stack[stack.length - 1].escape();
  });

  UI.calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Tarik bagian atas lembar ke bawah untuk menutup; lembar mengikuti jari.
     Hanya bagian atas, supaya menggulir isi tidak menutup lembar tanpa sengaja. */
  function draggable(head, panel, leave) {
    let drag = null;
    head.addEventListener('touchstart', (e) => {
      drag = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: e.timeStamp, last: e.touches[0].clientY, speed: 0, dy: 0, on: false } : null;
    }, { passive: true });
    head.addEventListener('touchmove', (e) => {
      if (!drag) return;
      const y = e.touches[0].clientY;
      drag.dy = y - drag.y;
      if (!drag.on) {
        const dx = Math.abs(e.touches[0].clientX - drag.x);
        if (dx > 10 && dx > drag.dy) { drag = null; return; }
        if (drag.dy < 8) return;
        drag.on = true;
        panel.classList.add('dragging');
      }
      if (e.cancelable) e.preventDefault();
      drag.speed = (y - drag.last) / Math.max(1, e.timeStamp - drag.at);
      drag.last = y;
      drag.at = e.timeStamp;
      panel.style.transform = 'translateY(' + Math.max(0, drag.dy - 8) + 'px)';
    }, { passive: false });
    const end = (e) => {
      const d = drag;
      drag = null;
      if (!d || !d.on) return;
      const far = d.dy > Math.min(140, panel.offsetHeight * 0.3);
      const flick = d.speed > 0.6 && d.dy > 40 && e.timeStamp - d.at < 90;
      if (e.type === 'touchend' && (far || flick)) return leave();
      panel.classList.remove('dragging');
      panel.style.transform = '';
    };
    head.addEventListener('touchend', end);
    head.addEventListener('touchcancel', end);
  }

  UI.sheet = function (options) {
    let close = null;
    let closed = false;
    let leaving = false;
    const done = () => {
      if (closed) return;
      closed = true;
      close();
      if (options.onClose) options.onClose();
    };
    /* Ditutup oleh pengguna (silang, latar, tarik turun): lembar turun dulu.
       Penutupan dari program tetap seketika. */
    const leave = () => {
      if (closed || leaving) return;
      if (UI.calm()) return done();
      leaving = true;
      wrap.classList.add('leaving');
      panel.classList.remove('dragging');
      panel.style.transform = 'translateY(100%)';
      setTimeout(done, 200);
    };
    const body = el('div', { class: 'sheet-body' }, options.body);
    const head = el('header', { class: 'sheet-head' },
      el('h2', null, options.title),
      options.headExtra || null,
      options.locked ? null : el('button', { type: 'button', class: 'icon-btn', 'aria-label': A.t('common.close'), onclick: () => leave() }, A.icon('close')));
    const panel = el('div', { class: 'sheet ' + (options.className || ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': options.title, tabindex: '-1' },
      head,
      body,
      options.footer ? el('footer', { class: 'sheet-foot' }, options.footer) : null);
    const wrap = el('div', { class: 'backdrop', onclick: (e) => { if (e.target === wrap && !options.locked) leave(); } }, panel);
    /* Lembar terkunci (isian awal) hanya tertutup oleh aplikasi sendiri. */
    close = openLayer(wrap, options.locked ? () => { if (UI.closingAll) done(); } : done);
    if (!options.locked) draggable(head, panel, leave);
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

  /* ---------- Pilih file: kamera, foto, atau dokumen ---------- */
  /* Kembalian: inputs (wajib ikut terpasang di halaman) dan row(sesudah),
     deretan tombolnya. Kamera tidak ditawarkan di komputer. */
  UI.sources = function (onFiles, multiple) {
    const kinds = [
      ['camera', 'camera', { accept: 'image/*', capture: 'environment' }],
      ['photo', 'image', { accept: 'image/*', multiple: !!multiple }],
      ['doc', 'file', { accept: 'application/pdf,.pdf', multiple: !!multiple }]
    ].filter((k) => k[0] !== 'camera' || A.device.type !== 'desktop');
    const items = kinds.map((k) => {
      const input = el('input', Object.assign({ type: 'file', class: 'sr-only pick-' + k[0], tabindex: '-1', 'aria-hidden': 'true' }, k[2]));
      input.addEventListener('change', () => {
        const files = Array.from(input.files || []);
        input.value = '';
        if (files.length) onFiles(files);
      });
      return { name: k[0], icon: k[1], input: input };
    });
    return {
      inputs: items.map((i) => i.input),
      row: (after) => el('div', { class: 'sources' }, items.map((i) => el('button', {
        type: 'button', class: 'source source-' + i.name,
        /* Harus dipanggil langsung dari ketukan (aturan Safari). */
        onclick: () => { i.input.click(); if (after) after(); }
      }, A.icon(i.icon), el('span', null, A.t('pick.' + i.name)))))
    };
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
  UI.copyText = async function (text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      return copyFallback(text);
    }
  };
  UI.copy = async function (text, message) {
    const ok = await UI.copyText(text);
    UI.toast(ok ? message : A.t('acc.copyFailed'), ok ? 'success' : 'error');
    return ok;
  };

  /* Semua <details> membuka dan menutup dengan mulus: isinya dibungkus lalu dianimasikan. */
  function smooth(d) {
    if (d.classList.contains('smooth')) return;
    const summary = Array.from(d.children).find((c) => c.tagName === 'SUMMARY');
    if (!summary) return;
    d.classList.add('smooth');
    const kids = Array.from(d.childNodes).filter((n) => n !== summary);
    const inner = el('div', { class: 'dt-in' });
    inner.append(...kids);
    d.append(el('div', { class: 'dt-body' }, inner));
    if (d.open) d.classList.add('dt-open');
    summary.addEventListener('click', (e) => {
      e.preventDefault();
      if (d.classList.contains('dt-open')) {
        d.classList.remove('dt-open');
        setTimeout(() => { if (!d.classList.contains('dt-open')) d.removeAttribute('open'); }, 330);
      } else {
        d.setAttribute('open', '');
        requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('dt-open')));
      }
    });
  }
  UI.smoothDetails = function () {
    const scan = (root) => { if (root.querySelectorAll) { if (root.matches && root.matches('details')) smooth(root); root.querySelectorAll('details').forEach(smooth); } };
    scan(document);
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) scan(n); }))).observe(document.body, { childList: true, subtree: true });
  };

  UI.numberLine = function (account) {
    return el('div', { class: 'acct-line' },
      el('span', { class: 'acct-text' }, el('small', null, A.numberLabel(account.id)), el('span', { class: 'acct-no' }, account.number)),
      el('button', {
        type: 'button', class: 'btn btn-small btn-secondary copy', 'aria-label': A.t('acc.copyOf', { name: account.name }),
        onclick: () => UI.copy(A.copyValue(account.number), A.t('acc.copied', { name: account.name }))
      }, A.icon('copy')));
  };

  /* ---------- Tombol mata: membuka dan menutup sensor semua nominal ---------- */
  A.eyeLabel = (text) => el('span', { class: 'label-eye' }, el('span', null, text), A.eyeButton());
  A.eyeButton = function () {
    if (A.prefs.noCensor) return el('span', { class: 'eye-off', hidden: true });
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

  /* Rentang "Dari" sampai "Sampai": "Sampai" tidak boleh sebelum "Dari".
     onValid hanya dipanggil untuk pasangan yang sah. */
  A.rangeValid = (from, to) => !from || !to || to >= from;
  UI.rangeInputs = function (value, onValid, onInvalid) {
    const make = (key) => el('input', { type: 'date', class: 'range-' + key, value: value[key] || '', max: '2100-12-31' });
    const from = make('from');
    const to = make('to');
    const error = el('p', { class: 'form-error range-error', role: 'alert' });
    function check() {
      /* Pemilih tanggal ikut meredupkan hari yang tidak boleh; tidak semua HP
         mematuhinya, jadi isinya tetap diperiksa di sini. */
      if (from.value) to.setAttribute('min', from.value);
      else to.removeAttribute('min');
      const ok = A.rangeValid(from.value, to.value);
      error.textContent = ok ? '' : A.t('period.order');
      error.hidden = ok;
      to.classList.toggle('invalid', !ok);
      to.setAttribute('aria-invalid', ok ? 'false' : 'true');
      return ok;
    }
    [from, to].forEach((input) => input.addEventListener('change', () => {
      if (check()) onValid(from.value, to.value);
      else if (onInvalid) onInvalid(from.value, to.value);
    }));
    check();
    return { from: from, to: to, error: error };
  };

  /* Satu tanda yang sama untuk semua isian yang boleh dikosongkan. */
  /* ---------- Layar lebar (laptop) ---------- */
  const WIDE = window.matchMedia ? window.matchMedia('(min-width: 900px) and (min-height: 520px)') : null;
  A.isWide = () => !!(WIDE && WIDE.matches);
  A.onWideChange = (fn) => { if (WIDE && WIDE.addEventListener) WIDE.addEventListener('change', fn); };
  /* Dua kolom di layar lebar. Di HP isinya tetap satu kolom seperti biasa. */
  A.columns = (left, right, className) => {
    const a = left.flat().filter(Boolean);
    const b = right.flat().filter(Boolean);
    if (!A.isWide() || !a.length || !b.length) return a.concat(b);
    return [el('div', { class: 'cols' + (className ? ' ' + className : '') }, el('div', { class: 'col' }, a), el('div', { class: 'col' }, b))];
  };

  UI.optTag = () => el('small', { class: 'opt' }, ' (' + A.t('common.optional') + ')');

  /* Pemilih jam 12 jam dengan AM/PM, apa pun format jam di HP (input jam bawaan
     mengikuti setelan HP). "value" tetap "HH:mm" 24 jam seperti input jam. */
  UI.timeField = function (value, name) {
    const two = (n) => String(n).padStart(2, '0');
    const select = (part, list) => el('select', { class: 't12-' + part, 'aria-label': name + ', ' + A.t('time.' + part) },
      list.map((x) => el('option', { value: x[0] }, x[1])));
    const hour = select('hour', Array.from({ length: 12 }, (_, i) => [String(i || 12), String(i || 12)]));
    const minute = select('minute', Array.from({ length: 60 }, (_, i) => [two(i), two(i)]));
    const period = select('period', [['AM', 'AM'], ['PM', 'PM']]);
    const node = el('div', { class: 'time12', role: 'group', 'aria-label': name }, hour, minute, period);
    Object.defineProperty(node, 'value', {
      get: () => two((Number(hour.value) % 12) + (period.value === 'PM' ? 12 : 0)) + ':' + minute.value,
      set: (v) => {
        if (!window.ArusReminder.isTime(v)) return;
        const h = Number(v.slice(0, 2));
        hour.value = String(h % 12 || 12);
        minute.value = v.slice(3, 5);
        period.value = h < 12 ? 'AM' : 'PM';
      }
    });
    node.focus = () => hour.focus();
    node.labelTarget = hour;
    node.value = value;
    return node;
  };

  UI.field = function (label, control, hint, optional) {
    const target = control.labelTarget || control;
    const id = target.id || 'f' + Math.random().toString(36).slice(2, 8);
    target.id = id;
    return el('div', { class: 'field' }, el('label', { for: id }, label, optional ? UI.optTag() : null), control, hint ? el('p', { class: 'field-hint' }, hint) : null);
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
