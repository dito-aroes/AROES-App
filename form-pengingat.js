/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : form-pengingat.js
 * Fungsi : Panel tambah/edit pengingat, status, panel "Tandai selesai"
 *          (biaya sebenarnya, catat pengeluaran, jadwal berikutnya),
 *          tunda ke waktu baru, batalkan, dan daftar yang lewat jatuh
 *          tempo dan menunggu keputusan.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const R = window.ArusReminder;
  const el = A.el;

  function categorySelect(value) {
    const settings = A.store.data.settings;
    const list = A.categoryList('pengeluaran', settings);
    if (value && !list.some((c) => c.id === value)) list.push(A.categoryInfo(value, 'pengeluaran', settings));
    return el('select', { value: value }, list.map((c) => el('option', { value: c.id }, c.name)));
  }

  /* Pilihan "ingatkan berapa hari sebelumnya": tiga pilihan siap pakai,
     ditambah angka sendiri. "selected" adalah Set yang ikut diubah. */
  A.offsetPicker = function (selected, maxDays, onChange) {
    const t = A.t;
    const known = new Set(R.OFFSETS.concat(Array.from(selected)));
    const changed = () => { if (onChange) onChange(); };
    let adding = false;
    const chips = el('div', { class: 'chip-row' });
    const input = el('input', { type: 'text', inputmode: 'numeric', maxlength: '3', autocomplete: 'off', placeholder: '14', 'aria-label': t('rem.addDayLabel') });
    const hint = el('p', { class: 'field-hint', role: 'status' });
    const row = el('div', { class: 'offset-add' }, input, el('span', null, t('rem.daysBefore')),
      el('button', { type: 'button', class: 'btn btn-small btn-primary', onclick: () => commit() }, t('rem.addDayOk')));
    const refuse = (message) => { hint.textContent = message; A.ui.shake(input); };

    function commit() {
      const n = Number(input.value);
      const max = maxDays();
      if (!(Number.isInteger(n) && n >= 1 && n <= max)) return refuse(t('rem.addDayRange', { n: max }));
      if (!selected.has(n) && selected.size >= R.MAX_OFFSETS) return refuse(t('rem.addDayMax', { n: R.MAX_OFFSETS }));
      known.add(n);
      selected.add(n);
      input.value = '';
      adding = false;
      input.blur();
      render();
      changed();
    }
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, ''); hint.textContent = ''; });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });

    const chip = (n) => el('button', {
      type: 'button', class: 'chip' + (selected.has(n) ? ' on' : ''), 'aria-pressed': selected.has(n) ? 'true' : 'false',
      onclick: () => { if (selected.has(n)) selected.delete(n); else selected.add(n); render(); changed(); }
    }, selected.has(n) ? A.icon('check') : null, R.offsetLabel(n, A.lang));

    function render() {
      const max = maxDays();
      chips.replaceChildren(...Array.from(known).filter((n) => n <= max).sort((a, b) => b - a).map(chip),
        el('button', { type: 'button', class: 'chip on locked', 'aria-pressed': 'true', 'aria-disabled': 'true' }, A.icon('check'), t('rem.dayH')),
        ...(max < 1 ? [] : [el('button', {
          type: 'button', class: 'chip add-day', 'aria-expanded': adding ? 'true' : 'false',
          onclick: () => { adding = !adding; render(); if (adding) input.focus(); }
        }, A.icon('plus'), t('rem.addDay'))]));
      row.hidden = !adding || max < 1;
      hint.textContent = '';
    }
    render();
    return { node: el('div', { class: 'offsets' }, chips, row, hint), render: render };
  };

  /* ---------- Status ---------- */
  A.statusName = (status) => A.t('rem.status.' + status);
  A.statusBadge = (r) => {
    const status = R.statusOf(r);
    return el('span', { class: 'status status-' + status }, A.statusName(status));
  };
  A.autoBadge = (r) => (!R.isAuto(r) ? null : R.holdOf(r)
    ? el('span', { class: 'status status-held' }, A.t('ad.held'))
    : el('span', { class: 'status status-auto' }, A.t('ad.short')));

  /* ---------- Autodebit ---------- */
  /* Alasan satu periode ditahan, dengan nama sumber dananya. */
  A.holdReason = function (r) {
    const held = R.holdOf(r);
    if (!held) return '';
    const name = A.accountInfo(r.debitAccount, A.store.data.settings).name;
    const key = 'ad.reason.' + (['funds', 'nobalance', 'nolimit', 'account', 'currency', 'past'].includes(held.reason) ? held.reason : 'funds');
    const text = A.t(key, { name: name });
    return held.reason === 'funds' && held.short ? text + ' ' + A.t('ad.shortBy', { amount: A.money(held.short, A.currencyOf(r)) }) : text;
  };
  A.holdNote = (r) => (R.holdOf(r) ? el('p', { class: 'ad-note' }, A.holdReason(r), ' ', A.t('ad.nothing')) : null);

  A.retryDebit = (r) => A.setReminderStatus(r, R.statusOf(r), { retryDebit: true, debitHold: '' }, A.t('ad.retrying'));

  /* Yang bisa dipakai sekarang: sisa limit untuk kartu, saldo untuk yang lain.
     null bila belum diisi. Rumusnya sama dengan di server. */
  function available(account) {
    const credit = A.insights.isCredit(account);
    const cap = credit ? A.effectiveLimit(account) : null;
    if (credit ? cap === null : account.opening === null) return null;
    const balance = A.insights.balanceOf(A.store.data.transactions, account);
    return A.cents(credit ? cap + balance : balance);
  }
  A.overdueReminders = () => R.overdue(A.store.data.reminders, A.today());

  /* ---------- Terkait apa ---------- */
  A.scopeName = (scope) => A.t('rem.scope.' + (scope || 'lain'));
  A.scopeTag = (r) => el('span', { class: 'scope scope-' + (R.scopeOf(r) || 'lain') }, A.scopeName(R.scopeOf(r)));
  /* Pengingat yang masih berjalan dan boleh dikaitkan dari dana atau aset. */
  A.linkableReminders = (scope) => R.active(A.store.data.reminders).filter((r) => R.scopeOf(r) === scope || !R.scopeOf(r));

  /* ---------- Selisih dari perkiraan ---------- */
  /* "plain" dipakai di formulir, tempat nominalnya sedang diketik sendiri. */
  A.diffText = function (actual, estimate, code, plain) {
    if (!(estimate > 0) || !(actual > 0)) return '';
    const diff = A.cents(actual - estimate);
    if (!diff) return A.t('rem.diffSame');
    return A.t(diff > 0 ? 'rem.diffHigh' : 'rem.diffLow', { amount: (plain ? A.fmtMoney : A.money)(Math.abs(diff), code) });
  };
  const diffClass = (actual, estimate) => (actual > estimate ? 'high' : actual < estimate ? 'low' : 'same');
  A.diffNote = function (actual, estimate, code) {
    const text = A.diffText(actual, estimate, code);
    return text ? el('small', { class: 'diff diff-' + diffClass(actual, estimate) }, text) : null;
  };
  /* Baris selisih yang diperbarui selagi mengetik. */
  A.liveDiff = function () {
    const node = el('p', { class: 'diff diff-live', role: 'status' });
    node.hidden = true;
    node.show = function (actual, estimate, code) {
      const text = A.diffText(actual, estimate, code, true);
      node.hidden = !text;
      node.className = 'diff diff-live diff-' + diffClass(actual, estimate);
      A.setText(node, text);
    };
    return node;
  };

  /* Menyelesaikan satu jadwal karena transaksi atau aset yang dikaitkan. */
  A.linkCompletion = function (reminder, paid) {
    const now = new Date().toISOString();
    const next = R.nextAfter(reminder, paid.date);
    const own = A.currencyOf(reminder);
    return {
      type: 'remComplete', id: reminder.id, tx: null, nextDue: next, nextAnchor: next ? R.anchorOf(reminder) : '',
      entry: {
        id: A.uid(), doneDate: paid.date, dueDate: reminder.dueDate, cost: paid.cost || 0, fee: paid.fee || 0, currency: paid.currency,
        estCost: paid.currency === own ? reminder.estCost || 0 : 0, txId: paid.txId || '', assetId: paid.assetId || '', note: '', createdAt: now
      }
    };
  };
  A.linkOutcome = (reminder, date) => {
    const next = R.nextAfter(reminder, date);
    return next ? A.t('rem.linkNext', { date: A.fmtDate(next) }) : A.t('rem.linkDone');
  };

  /* Menyimpan status baru tanpa mengubah isian lain. */
  A.setReminderStatus = function (reminder, status, changes, message) {
    const record = Object.assign({}, reminder, changes, { status: status, updatedAt: new Date().toISOString() });
    return A.ui.saveFeedback(A.store.enqueue({ type: 'remUpdate', reminder: record }),
      message || A.t('rem.statusSaved', { status: A.statusName(status) }));
  };

  /* Membatalkan satu jadwal selalu meninggalkan catatan di riwayat. */
  function logCancel(reminder, next, message) {
    const today = A.today();
    return A.ui.saveFeedback(A.store.enqueue({
      type: 'remComplete', action: 'batal', id: reminder.id, tx: null, nextDue: next, nextAnchor: next ? R.anchorOf(reminder) : '',
      entry: {
        id: A.uid(), doneDate: today, dueDate: reminder.dueDate, cost: 0, fee: 0, currency: A.currencyOf(reminder),
        estCost: reminder.estCost || 0, action: 'batal', note: '', createdAt: new Date().toISOString()
      }
    }), message);
  }

  A.cancelReminder = async function (reminder) {
    const t = A.t;
    const repeats = reminder.repeatEvery > 0 && R.isOpen(reminder);
    /* Server lama akan menganggap pembatalan satu jadwal sebagai selesai. */
    if (repeats && !A.serverTooOld(A.store.data.version, A.SERVER_LINK)) {
      const next = R.nextAfter(reminder, A.today());
      const choice = await A.ui.dialog({
        title: t('rem.cancelWhich'),
        text: t('rem.cancelWhichText', { title: reminder.title, date: A.fmtDate(next) }),
        actions: [{ label: t('rem.keep'), value: '' }, { label: t('rem.cancelOne'), value: 'one', style: 'btn-primary' }, { label: t('rem.cancelAll'), value: 'all', style: 'btn-danger' }]
      });
      if (!choice) return false;
      if (choice === 'one') logCancel(reminder, next, t('rem.skipped', { date: A.fmtDate(next) }));
      else logCancel(reminder, '', t('rem.cancelled'));
      return true;
    }
    const yes = await A.ui.dialog({
      title: t('rem.cancelTitle'),
      text: t(reminder.repeatEvery ? 'rem.cancelRepeatText' : 'rem.cancelText', { title: reminder.title }),
      actions: [{ label: t('rem.keep'), value: false }, { label: t('rem.cancelDo'), value: true, style: 'btn-danger' }]
    });
    if (!yes) return false;
    A.setReminderStatus(reminder, 'batal', {}, t('rem.cancelled'));
    return true;
  };

  /* ---------- Satu catatan riwayat ---------- */
  A.logPaid = (x) => (x.cost || 0) + (x.fee || 0);
  const assetName = (id) => {
    const found = A.store.data.assets.find((a) => a.id === id);
    return found ? found.symbol || found.name : A.t('rem.assetGone');
  };

  A.openLogDetail = function (entry) {
    const t = A.t;
    const S = A.store;
    let sheet = null;
    const box = el('div', { class: 'log-detail' });
    const eyeBox = el('span', { class: 'rem-eye' });
    const cancelled = entry.action === 'batal';
    function draw() {
      const x = S.data.reminderLog.find((i) => i.id === entry.id) || entry;
      const rem = S.data.reminders.find((r) => r.id === x.reminderId);
      const tx = x.txId ? S.data.transactions.find((i) => i.id === x.txId) : null;
      const code = A.currencyOf(x);
      const full = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
      const line = (label, value, extra) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, value, extra || null));
      eyeBox.replaceChildren(A.eyeButton());
      box.replaceChildren(...[
        el('p', { class: 'sheet-lead' }, rem ? rem.title : x.title),
        el('p', null, A.statusBadge({ status: cancelled ? 'batal' : 'selesai' })),
        el('dl', { class: 'insights' },
          line(t('rem.logDue'), A.fmtDate(x.dueDate, full)),
          line(t(cancelled ? 'rem.logCancelled' : 'rem.doneDate'), A.fmtDate(x.doneDate, full)),
          cancelled ? null : line(t('rem.actualCost'), A.money(x.cost || 0, code), A.diffNote(x.cost || 0, x.estCost, code)),
          cancelled || !x.fee ? null : line(t('tx.fee'), A.money(x.fee, code)),
          x.estCost ? line(t('rem.fieldCost'), A.money(x.estCost, code)) : null,
          x.assetId ? line(t('rem.logAsset'), assetName(x.assetId)) : null,
          x.note ? line(t('rem.fieldNote'), x.note) : null),
        tx ? el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { sheet.close(); A.openTxForm({ tx: tx }); } }, t('rem.logTx')) : null,
        rem ? el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { sheet.close(); A.openReminderForm({ reminder: rem }); } }, A.icon('repeat'), t('rem.logOpen')) : null
      ].filter(Boolean));
    }
    document.addEventListener('arus-privacy', draw);
    draw();
    sheet = A.ui.sheet({
      title: t('rem.logTitle'),
      className: 'sheet-form sheet-log',
      headExtra: eyeBox,
      body: [box],
      onClose: () => document.removeEventListener('arus-privacy', draw)
    });
  };

  /* Menunda selalu disertai tanggal dan jam baru, menurut jam HP. */
  A.openHoldForm = function (reminder) {
    const t = A.t;
    const today = A.today();
    const defaultTime = R.hourTime(A.store.data.settings.notify.hour);
    const date = el('input', { type: 'date', min: today, value: A.addDays(today, 1) });
    const time = A.ui.timeField(R.timeOf(reminder, defaultTime), t('rem.holdTime'));
    const error = el('p', { class: 'form-error', role: 'alert' });
    const choices = [['rem.holdTomorrow', A.addDays(today, 1)], ['rem.hold3', A.addDays(today, 3)], ['rem.hold7', A.addDays(today, 7)], ['rem.holdMonth', A.addMonths(today, 1)]];
    const quick = el('div', { class: 'chip-row' });
    const renderQuick = () => quick.replaceChildren(...choices.map((c) => el('button', {
      type: 'button', class: 'chip' + (date.value === c[1] ? ' on' : ''), 'aria-pressed': date.value === c[1] ? 'true' : 'false',
      onclick: () => { date.value = c[1]; error.textContent = ''; renderQuick(); }
    }, t(c[0]))));
    date.addEventListener('input', renderQuick);
    renderQuick();
    let sheet = null;
    function save() {
      const clock = time.value.slice(0, 5);
      const refuse = (node) => { error.textContent = t('rem.errHold'); A.ui.shake(node); };
      if (!A.isDate(date.value)) return refuse(date);
      if (!R.isTime(clock) || date.value + ' ' + clock <= A.today() + ' ' + A.timeNow()) return refuse(time);
      sheet.close();
      A.setReminderStatus(reminder, 'tunda',
        { dueDate: date.value, notifyTime: clock === defaultTime ? '' : clock, anchor: reminder.repeatEvery ? R.anchorOf(reminder) : '' },
        t('rem.held', { date: A.fmtDate(date.value), time: A.fmtClock(clock) }));
    }
    sheet = A.ui.sheet({
      title: t('rem.holdTitle'),
      className: 'sheet-form sheet-hold',
      body: [
        el('p', { class: 'sheet-lead' }, reminder.title),
        el('p', { class: 'field-hint' }, t('rem.holdLead', { zone: A.zoneName() })),
        quick,
        A.ui.field(t('rem.holdDate'), date), A.ui.field(t('rem.holdTime'), time)
      ],
      footer: [error, el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: save }, t('rem.holdDo'))]
    });
    sheet.body.addEventListener('input', () => { error.textContent = ''; });
  };

  /* Tiga keputusan untuk yang sudah lewat jatuh tempo. */
  A.decideButtons = function (reminder, before) {
    const t = A.t;
    const held = R.holdOf(reminder);
    const run = (action) => () => { if (before) before(); action(reminder); };
    const buttons = el('div', { class: 'decide' },
      el('button', { type: 'button', class: 'btn btn-small ' + (held ? 'btn-secondary' : 'btn-primary'), onclick: run(A.openCompleteForm) }, A.icon('check'), t('rem.complete')),
      el('button', { type: 'button', class: 'btn btn-small btn-secondary', onclick: run(A.openHoldForm) }, A.icon('pause'), t('rem.hold')),
      el('button', { type: 'button', class: 'btn btn-small btn-secondary btn-stop', onclick: run(A.cancelReminder) }, A.icon('ban'), t('rem.cancelShort')));
    if (!held) return buttons;
    return el('div', { class: 'decide-auto' },
      el('button', { type: 'button', class: 'btn btn-small btn-primary btn-block ad-retry', onclick: run(A.retryDebit) }, A.icon('repeat'), t('ad.retry')),
      buttons);
  };

  A.openActionSheet = function () {
    const t = A.t;
    const list = el('ul', { class: 'decide-list' });
    const lead = el('p', { class: 'field-hint' });
    let sheet = null;
    let stop = null;
    function render() {
      const items = A.overdueReminders();
      if (!items.length) { if (sheet) sheet.close(); return; }
      list.replaceChildren(...items.map((r) => el('li', null,
        el('div', { class: 'decide-head' },
          el('strong', null, r.title),
          el('span', { class: 'due due-overdue' }, R.dueText(R.daysUntil(A.today(), r.dueDate), A.lang))),
        el('p', { class: 'decide-meta' }, A.statusBadge(r), A.autoBadge(r), el('span', null, A.fmtDate(r.dueDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))),
        A.holdNote(r),
        A.decideButtons(r))));
      lead.textContent = t(items.some(R.holdOf) ? 'ad.actionLead' : 'rem.actionLead');
    }
    if (!A.overdueReminders().length) return;
    sheet = A.ui.sheet({
      title: t('rem.actionTitle'),
      className: 'sheet-form sheet-decide',
      body: [lead, list],
      footer: [el('button', { type: 'button', class: 'btn btn-block btn-secondary', onclick: () => sheet.close() }, t('rem.later'))],
      onClose: () => { if (stop) stop(); stop = null; sheet = null; }
    });
    stop = A.store.subscribe(render);
    render();
  };

  /* Lampiran satu pengingat: satu file langsung dibuka, lebih dari satu dipilih dulu. */
  A.openReminderFiles = function (r) {
    const L = A.attachments;
    const files = () => L.saved(r.id, 'rem').concat(L.pending(r.id, 'rem'));
    const first = files();
    if (!first.length) return;
    if (first.length === 1) return L.view(first[0], r.id, null, 'rem');
    let sheet = null;
    const list = el('div', { class: 'att-list' });
    const draw = () => list.replaceChildren(...files().map((entry) => el('button', {
      type: 'button', class: 'att-chip', onclick: () => L.view(entry, r.id, draw, 'rem')
    }, A.icon(entry.mime === 'application/pdf' ? 'file' : 'camera'), el('span', { class: 'att-name' }, entry.name))));
    draw();
    document.addEventListener('arus-att', draw);
    sheet = A.ui.sheet({
      title: A.t('rem.fieldAttach'), className: 'sheet-form sheet-files',
      body: [el('p', { class: 'sheet-lead' }, r.title), list],
      onClose: () => document.removeEventListener('arus-att', draw)
    });
    return sheet;
  };

  /* Tombol cepat: peta, tautan, WhatsApp, telepon, lampiran. */
  A.reminderActions = function (r, compact) {
    const t = A.t;
    /* Ikon WhatsApp: file asli Font Awesome Free (ikon-whatsapp.svg, CC BY 4.0), dipakai apa adanya. */
    const mark = (icon) => (icon === 'wa' ? el('span', { class: 'wa-icon', 'aria-hidden': 'true' }) : A.icon(icon));
    const make = (href, icon, label) => el('a', {
      class: 'action', href: href, target: href.startsWith('tel:') ? null : '_blank', rel: 'noopener noreferrer',
      'aria-label': label + ' ' + r.title, onclick: (e) => e.stopPropagation()
    }, mark(icon), compact ? null : el('span', null, label));
    const out = [];
    if (r.location) out.push(make(R.mapUrl(r.location), 'pin', t('rem.map')));
    const link = r.link ? R.normalizeLink(r.link) : null;
    if (link) out.push(make(link, 'link', t('rem.openLink')));
    if (r.phone && R.validPhone(r.phone)) {
      out.push(make('https://wa.me/' + R.waNumber(r.phone), 'wa', t('rem.whatsapp')));
      out.push(make('tel:' + r.phone.replace(/[^\d+]/g, ''), 'phone', t('rem.call')));
    }
    /* Di kartu daftar, lampiran bisa dibuka tanpa masuk ke detail. */
    const files = compact ? A.attachments.countFor(r, 'rem') : 0;
    if (files) {
      out.push(el('button', {
        type: 'button', class: 'action action-files', 'aria-label': t('rem.openFiles', { n: files }) + ' ' + r.title,
        onclick: (e) => { e.stopPropagation(); A.openReminderFiles(r); }
      }, A.icon('clip'), files > 1 ? el('small', { 'aria-hidden': 'true' }, String(files)) : null));
    }
    return out.length ? el('div', { class: 'actions' + (compact ? ' compact' : '') }, out) : null;
  };

  /* ---------- Jam mulai dan lama acara ---------- */
  /* Selesai: 30 menit, 1 jam, sepanjang hari, atau jam yang ditentukan.
     value() mengembalikan isian "duration", atau null bila jam selesai salah. */
  function lengthPicker(reminder, time, defaultTime) {
    const t = A.t;
    const start = () => (R.isTime(time.value.slice(0, 5)) ? time.value.slice(0, 5) : defaultTime);
    const minutes = R.minutesOf(reminder);
    let mode = R.isAllDay(reminder) ? 'allday' : minutes === 30 || minutes === 60 ? String(minutes) : 'custom';
    let span = mode === 'custom' ? minutes : 120;
    const end = A.ui.timeField(R.addMinutes(start(), span), t('rem.endAt'));
    end.classList.add('len-end');
    const chips = el('div', { class: 'chip-row len-chips', role: 'radiogroup', 'aria-label': t('rem.fieldEnd') });
    const custom = A.ui.field(t('rem.endAt'), end);
    const hint = el('p', { class: 'field-hint len-hint', role: 'status' });
    const startField = A.ui.field(t('rem.fieldTime'), time, t('rem.timeHint', { zone: A.zoneName(), time: A.fmtClock(defaultTime) }));
    /* Selisih jam selesai dari jam mulai pada hari yang sama. */
    const gap = () => (R.isTime(end.value.slice(0, 5)) ? R.clockMinutes(end.value.slice(0, 5)) - R.clockMinutes(start()) : 0);
    const until = (n) => A.fmtClock(R.addMinutes(start(), n));
    const label = (id) => (id === '30' || id === '60' ? t('rem.end.' + id, { time: until(Number(id)) }) : t('rem.end.' + id));
    function render() {
      chips.replaceChildren(...['30', '60', 'allday', 'custom'].map((id) => el('button', {
        type: 'button', class: 'chip' + (mode === id ? ' on' : ''), role: 'radio', 'aria-checked': mode === id ? 'true' : 'false', dataset: { length: id },
        onclick: () => {
          if (id === 'custom' && mode !== 'custom') {
            if (mode !== 'allday') span = Number(mode);
            end.value = R.addMinutes(start(), span);
          }
          mode = id;
          render();
          chips.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, mode === id ? A.icon('check') : null, label(id))));
      custom.hidden = mode !== 'custom';
      startField.querySelector('label').textContent = t(mode === 'allday' ? 'rem.fieldAlertTime' : 'rem.fieldTime');
      hint.hidden = mode !== 'allday';
      A.setText(hint, mode === 'allday' ? t('rem.allDayHint') : '');
    }
    end.addEventListener('input', () => { if (gap() > 0) span = gap(); });
    /* Jam mulai digeser: jam selesai ikut, lamanya tetap. */
    time.addEventListener('input', () => {
      if (mode === 'custom') end.value = R.addMinutes(start(), span);
      render();
    });
    render();
    return {
      startField: startField,
      end: end,
      node: el('div', { class: 'field len-box' }, el('span', { class: 'label' }, t('rem.fieldEnd')), chips, hint, custom),
      value: () => {
        if (mode === 'allday') return 'allday';
        const n = mode === 'custom' ? gap() : Number(mode);
        if (!(n > 0)) return null;
        return n === 30 ? '' : String(n);
      }
    };
  }

  A.openReminderForm = function (options) {
    const t = A.t;
    const S = A.store;
    const existing = options && options.reminder ? options.reminder : null;
    const editing = !!existing;
    if (existing) A.inbox.readRef('rem', existing.id);
    const today = A.today();
    /* Dari kalender tanggalnya sudah terisi; dari tab Rutin langsung berulang. */
    const wanted = (options && R.PRESETS.find((p) => p[0] === options.repeat)) || R.PRESETS[0];
    /* Isian awal, misalnya dari Log Notifikasi. */
    const preset = (!existing && options && options.preset) || null;
    const base = existing || Object.assign({
      title: '', dueDate: (options && options.date) || A.addDays(today, 7), category: 'tagihan', estCost: 0, repeatEvery: wanted[1], repeatUnit: wanted[2], autoNext: true,
      offsets: S.data.settings.notify.defaultOffsets.slice(), location: '', link: '', phone: '', note: '', status: 'aktif'
    }, preset);
    const offsets = new Set((base.offsets || []).map(Number));
    const defaultTime = R.hourTime(S.data.settings.notify.hour);
    const time = A.ui.timeField(R.timeOf(base, defaultTime), t('rem.fieldTime'));
    let sheet = null;
    const length = lengthPicker(base, time, defaultTime);

    const title = el('input', { type: 'text', maxlength: '120', placeholder: t('rem.titlePh'), value: base.title, enterkeyhint: 'next' });
    const due = el('input', { type: 'date', value: base.dueDate });
    const cost = A.ui.moneyInput(base.estCost);
    let currency = editing ? A.currencyOf(existing) : (preset && preset.currency) || A.mainCurrency();
    const currencyButton = A.currencyButton(currency, (code) => { currency = code; syncAuto(); }, t('rem.fieldCost'));
    const category = categorySelect(base.category);
    /* Terkait apa: menentukan di mana pengingat ini bisa dikaitkan. */
    let scope = editing ? R.scopeOf(existing) : (options && options.scope) || '';
    const scopeChips = el('div', { class: 'chip-row scope-chips', role: 'radiogroup', 'aria-label': t('rem.fieldScope') });
    const scopeHint = el('p', { class: 'field-hint scope-hint' });
    function paintScope(locked) {
      const shown = locked ? 'dana' : scope;
      scopeChips.replaceChildren(...R.SCOPES.map((v) => el('button', {
        type: 'button', class: 'chip' + (shown === v ? ' on' : ''), role: 'radio', 'aria-checked': shown === v ? 'true' : 'false', dataset: { scope: v || 'lain' },
        disabled: locked && v !== 'dana',
        onclick: () => { scope = v; paintScope(false); }
      }, shown === v ? A.icon('check') : null, A.scopeName(v))));
      A.setText(scopeHint, t(locked ? 'rem.scopeAuto' : 'rem.scopeHint.' + (shown || 'lain')));
    }
    const scopeField = el('div', { class: 'field' }, el('span', { class: 'label' }, t('rem.fieldScope')), scopeChips, scopeHint);

    const repeat = el('select', { value: R.presetOf(base.repeatEvery, base.repeatUnit) },
      R.PRESETS.map((p) => el('option', { value: p[0] }, t('rem.repeat.' + p[0]))),
      el('option', { value: 'custom' }, t('rem.repeat.custom')));
    const every = el('input', { type: 'number', min: '1', max: '999', inputmode: 'numeric', value: String(base.repeatEvery || 2), 'aria-label': t('rem.every') });
    const unit = el('select', { value: base.repeatUnit || 'bulan', 'aria-label': t('rem.every') },
      ['hari', 'minggu', 'bulan', 'tahun'].map((u) => el('option', { value: u }, t('rem.unit.' + u))));
    const custom = el('div', { class: 'inline-fields' }, el('span', null, t('rem.every')), every, unit);
    /* Bawaannya mati: pengingat ditagih sampai diputuskan. */
    let fixed = !!(editing && existing.repeatEvery && existing.autoNext);
    const fixedToggle = A.ui.toggle(t('rem.fixed'), t('rem.fixedHint'), fixed, (v) => { fixed = v; });

    function chosenRepeat() {
      if (repeat.value === 'custom') return [Number(every.value) || 0, unit.value];
      const p = R.PRESETS.find((x) => x[0] === repeat.value);
      return [p[1], p[2]];
    }

    const picker = A.offsetPicker(offsets, () => R.maxDays(...chosenRepeat()));
    /* Autodebit: hanya untuk yang berulang. Server lama belum mengenalnya. */
    const supported = !A.serverTooOld(S.data.version);
    let auto = !!(editing && existing.autoDebit && existing.repeatEvery);
    const accounts = A.accountList(S.data.settings).filter((a) => a.active && A.isMoneyAccount(a.id));
    if (auto && existing.debitAccount && !accounts.some((a) => a.id === existing.debitAccount)) {
      accounts.push(A.accountInfo(existing.debitAccount, S.data.settings));
    }
    const debit = el('select', { value: (editing && existing.debitAccount) || '', class: 'ad-account' },
      el('option', { value: '' }, t('acc.choose')),
      accounts.map((a) => el('option', { value: a.id }, a.name + (A.isMultiCurrency() ? ' (' + a.currency + ')' : ''))));
    const autoNow = el('p', { class: 'field-hint ad-now', role: 'status' });
    const autoWhen = el('p', { class: 'field-hint ad-when' });
    const autoFields = el('div', { class: 'ad-fields' }, A.ui.field(t('ad.account'), debit), autoNow, autoWhen,
      el('p', { class: 'field-hint' }, t('ad.only')));
    const autoToggle = A.ui.toggle(t('ad.title'), t('ad.hint'), auto, (v) => { auto = v; syncAuto(); });
    autoToggle.classList.add('ad-toggle');
    const autoBox = el('div', { class: 'ad-box' }, supported ? [autoToggle, autoFields] : el('p', { class: 'field-hint' }, t('ad.oldServer')));
    let costField = null;

    function syncAuto() {
      const repeats = repeat.value !== 'none';
      const on = auto && repeats;
      autoBox.hidden = !repeats;
      autoFields.hidden = !on;
      paintScope(on);
      fixedToggle.hidden = !repeats || on;
      if (costField) {
        costField.querySelector('label').replaceChildren(...[t(on ? 'ad.amount' : 'rem.fieldCost'), on ? null : A.ui.optTag()].filter(Boolean));
      }
      /* Mata uangnya mengikuti sumber yang ditarik. */
      const account = accounts.find((a) => a.id === debit.value);
      const follows = !!(on && account && account.active);
      /* Server lama: mata uangnya harus mengikuti sumber yang ditarik. */
      const old = A.serverTooOld(S.data.version, A.SERVER_FX);
      currencyButton.disabled = follows && old;
      if (follows && old && account.currency !== currency) {
        currency = account.currency;
        currencyButton.set(currency);
      }
      if (!on) return;
      const left = account ? available(account) : null;
      const credit = !!account && A.insights.isCredit(account);
      const foreign = !!account && account.currency !== currency;
      const need = foreign ? A.convert(cost.amount(), currency, account.currency) : cost.amount();
      const short = left !== null && need !== null && need > Math.max(0, left);
      autoNow.hidden = !account;
      autoNow.classList.toggle('warn', !!account && (left === null || short));
      if (account) {
        A.setText(autoNow, left === null ? t(credit ? 'ad.noLimit' : 'ad.noBalance')
          : t(credit ? 'ad.limitNow' : 'ad.balanceNow', { amount: A.money(Math.max(0, left), account.currency) }) + (short ? ' ' + t('ad.notEnough') : '') +
          (foreign && cost.amount() > 0 ? ' ' + (need === null ? t('fx.noRate') : t('fx.adHint', { amount: A.fmtMoney(need, account.currency), rate: A.rateText(currency, account.currency) })) : ''));
      }
      const clock = time.value.slice(0, 5) || defaultTime;
      const date = due.value;
      const soon = date === today && clock <= A.timeNow();
      A.setText(autoWhen, !A.isDate(date) ? '' : soon ? t('ad.now') : t('ad.when', { date: A.fmtDate(date), time: A.fmtClock(clock) }));
    }

    function syncRepeat() {
      custom.hidden = repeat.value !== 'custom';
      picker.render();
      syncAuto();
    }
    repeat.addEventListener('change', syncRepeat);
    every.addEventListener('input', picker.render);
    unit.addEventListener('change', picker.render);
    debit.addEventListener('change', syncAuto);
    cost.addEventListener('input', syncAuto);
    due.addEventListener('change', syncAuto);
    time.addEventListener('change', syncAuto);

    const location = el('input', { type: 'text', maxlength: '300', placeholder: t('rem.locationPh'), value: base.location || '' });
    const link = el('input', { type: 'url', inputmode: 'url', autocapitalize: 'off', autocorrect: 'off', maxlength: '500', placeholder: 'https://', value: base.link || '' });
    const phone = el('input', { type: 'tel', inputmode: 'tel', maxlength: '30', placeholder: '0812 3456 7890', value: base.phone || '' });
    const note = el('textarea', { rows: '3', maxlength: '500', value: base.note || '' });
    const error = el('p', { class: 'form-error', role: 'alert' });

    /* Lampiran: pada pengingat baru ditahan sampai Simpan, pada edit langsung disimpan. */
    const staged = [];
    const attached = A.attachments.control({ txId: editing ? existing.id : '', kind: 'rem', staged: staged, text: t('rem.attach') });
    const attachField = el('div', { class: 'field att-field' },
      el('span', { class: 'label' }, t('rem.fieldAttach'), A.ui.optTag()),
      attached.button, attached.list,
      el('p', { class: 'field-hint' }, t('rem.attachHint', { n: A.attachments.MAX })));

    function save() {
      const fail = (message, node) => { error.textContent = message; A.ui.shake(node); node.focus(); };
      if (!title.value.trim()) return fail(t('rem.errTitle'), title);
      if (!A.isDate(due.value)) return fail(t('rem.errDate'), due);
      const [repeatEvery, repeatUnit] = repeat.value === 'custom' ? [Number(every.value), unit.value] : chosenRepeat();
      if (repeat.value === 'custom' && !(repeatEvery >= 1 && repeatEvery <= 999 && Math.floor(repeatEvery) === repeatEvery)) return fail(t('rem.errRepeat'), every);
      const url = R.normalizeLink(link.value);
      if (url === null) return fail(t('err.invalid_link'), link);
      if (!R.validPhone(phone.value)) return fail(t('err.invalid_phone'), phone);
      if (length.value() === null) return fail(t('rem.errEnd'), length.end);
      const debiting = auto && repeatEvery > 0;
      const dueChanged = editing && due.value !== existing.dueDate;
      const newlyAuto = debiting && !(editing && existing.autoDebit);
      if (debiting) {
        if (!(cost.amount() > 0)) return fail(t('ad.errAmount'), cost);
        if (!debit.value) return fail(t('ad.errAccount'), debit);
        if ((newlyAuto || dueChanged) && due.value < today) return fail(t('ad.errPast'), due);
      }
      const now = new Date().toISOString();
      const sameSchedule = editing && !dueChanged && repeatEvery === existing.repeatEvery && repeatUnit === existing.repeatUnit;
      const record = {
        id: editing ? existing.id : A.uid(),
        title: title.value.trim(),
        dueDate: due.value,
        category: category.value,
        scope: debiting ? 'dana' : scope,
        estCost: cost.amount(),
        currency: currency,
        repeatEvery: repeatEvery,
        repeatUnit: repeatUnit,
        offsets: R.cleanOffsets(Array.from(offsets), R.maxDays(repeatEvery, repeatUnit)),
        notifyTime: R.isTime(time.value.slice(0, 5)) && time.value.slice(0, 5) !== defaultTime ? time.value.slice(0, 5) : '',
        duration: length.value(),
        autoNext: repeatEvery > 0 && fixed && !debiting,
        autoDebit: debiting,
        debitAccount: debiting ? debit.value : '',
        /* Penahanan hanya lepas bila yang menyebabkannya diubah (server memutuskan). */
        debitHold: debiting && editing && existing.autoDebit && !dueChanged && existing.debitAccount === debit.value &&
          existing.estCost === cost.amount() && A.currencyOf(existing) === currency ? existing.debitHold || '' : '',
        anchor: !repeatEvery ? '' : sameSchedule ? R.anchorOf(existing) : due.value,
        location: location.value.trim(),
        link: url,
        phone: phone.value.trim(),
        note: note.value.trim(),
        /* Mengganti tanggal membuka lagi yang sudah selesai atau dibatalkan. */
        status: !editing || (dueChanged && !R.isOpen(existing)) ? 'aktif' : R.statusOf(existing),
        createdAt: editing ? existing.createdAt : now,
        updatedAt: now
      };
      const shown = R.rollForward(record, today);
      sheet.close();
      A.ui.saveFeedback(S.enqueue({ type: editing ? 'remUpdate' : 'remAdd', reminder: record }),
        shown.dueDate !== record.dueDate ? t('rem.savedNext', { date: A.fmtDate(shown.dueDate) }) : t('rem.saved'));
      if (!editing) staged.forEach((file) => A.attachments.queue(record.id, file, 'rem'));
    }

    async function remove() {
      const yes = await A.ui.confirm({ title: t('rem.deleteTitle'), text: t('rem.deleteText', { title: existing.title }) });
      if (!yes) return;
      sheet.close();
      A.ui.saveFeedback(S.enqueue({ type: 'remDelete', id: existing.id }), t('rem.deleted'));
    }

    let summary = null;
    const calendar = editing && R.isOpen(existing) ? A.calendar.links(existing) : null;
    let history = null;
    let spending = null;
    /* Riwayat dan pengeluaran terkait digambar ulang saat sensor dibuka atau ditutup. */
    const moneyBox = el('div', { class: 'rem-money' });
    const eyeBox = el('span', { class: 'rem-eye' });
    function drawMoney() {
      history = null;
      spending = null;
      /* Pengeluaran yang dikaitkan ke pengingat ini, termasuk pembayaran yang dicatat saat selesai. */
      const linked = A.insights.sortRecent(S.data.transactions.filter((x) => x.reminderId === existing.id));
      if (linked.length) {
        const sums = A.CODES.map((c) => [c, A.sum(A.insights.inCurrency(linked, c), A.insights.expenseOf)]).filter((x) => x[1]);
        const rows = linked.slice(0, 12).map((x) => {
          const row = A.txRow(x, true);
          row.addEventListener('click', () => sheet.close(), true);
          return row;
        });
        spending = el('section', { class: 'linked-spend' },
          el('h3', null, t('rem.linked')),
          el('p', { class: 'field-hint' }, t('rem.linkedTotal', { n: linked.length, amount: sums.map((x) => A.money(x[1], x[0])).join(', ') })),
          el('ul', { class: 'list' }, rows));
      }
      const entries = S.data.reminderLog.filter((x) => x.reminderId === A.seriesOf(existing.id))
        .sort((a, b) => b.doneDate.localeCompare(a.doneDate) || b.dueDate.localeCompare(a.dueDate));
      if (entries.length) {
        const done = entries.filter((x) => x.action !== 'batal');
        const totals = A.CODES.map((c) => [c, A.cents(A.sum(done.filter((x) => A.currencyOf(x) === c), A.logPaid))]).filter((x) => x[1]);
        const total = totals.length ? totals.map((x) => A.money(x[1], x[0])).join(', ') : A.money(0, A.currencyOf(existing));
        const series = existing.repeatEvery > 0;
        const dates = entries.map((x) => x.doneDate).sort();
        history = el('section', { class: 'rem-history' },
          el('h3', null, t('rem.history')),
          series ? null : el('p', { class: 'field-hint' }, t('rem.historyTotal', { amount: total })),
          el('ul', { class: 'plain-list' }, entries.slice(0, 12).map((x) => {
            const cancelled = x.action === 'batal';
            return el('li', { class: cancelled ? 'log-cancel' : null }, el('button', { type: 'button', class: 'log-row', onclick: () => { sheet.close(); A.openLogDetail(x); } },
              el('span', null, A.fmtDate(x.doneDate), el('small', null, [A.statusName(cancelled ? 'batal' : 'selesai'), x.note].filter(Boolean).join(', '))),
              el('span', { class: 'log-side' }, cancelled ? el('strong', null, '–') : el('strong', null, A.money(A.logPaid(x), A.currencyOf(x))),
                cancelled ? null : A.diffNote(x.cost || 0, x.estCost, A.currencyOf(x)))));
          })),
          series ? el('div', { class: 'series-total' },
            el('span', null, t('rem.seriesTotal')),
            el('strong', null, total),
            el('small', null, t('rem.seriesRange', { from: A.fmtDate(dates[0]), to: A.fmtDate(dates[dates.length - 1]) })),
            el('small', null, t('rem.seriesCount', { done: done.length, cancelled: entries.length - done.length }))) : null);
      }
      moneyBox.replaceChildren(...[history, spending].filter(Boolean));
      eyeBox.replaceChildren(A.eyeButton());
    }
    const onPrivacy = () => drawMoney();
    if (editing) {
      drawMoney();
      document.addEventListener('arus-privacy', onPrivacy);
      const days = R.daysUntil(today, existing.dueDate);
      const state = R.statusOf(existing);
      const open = R.isOpen(existing);
      const leave = () => sheet.close();
      const pick = (status) => {
        if (status === state && status !== 'tunda') return;
        leave();
        if (status === 'selesai') A.openCompleteForm(existing);
        else if (status === 'tunda') A.openHoldForm(existing);
        else A.setReminderStatus(existing, status);
      };
      const held = R.holdOf(existing);
      let control;
      if (open && (held || (days < 0 && !R.waiting(existing)))) {
        control = el('div', { class: 'decide-box' }, el('p', { class: 'decide-ask' }, t(held ? 'ad.ask' : 'rem.actionOne')), A.holdNote(existing), A.decideButtons(existing, leave));
      } else if (open && days < 0) {
        control = el('p', { class: 'ad-note quiet' }, t('ad.waiting'));
      } else if (open) {
        control = el('div', { class: 'status-pick' },
          el('span', { class: 'label' }, t('rem.status')),
          el('div', { class: 'chip-row', role: 'group', 'aria-label': t('rem.status') }, ['aktif', 'proses', 'tunda', 'selesai'].map((s) => el('button', {
            type: 'button', class: 'chip' + (state === s ? ' on' : ''), 'aria-pressed': state === s ? 'true' : 'false', onclick: () => pick(s)
          }, state === s ? A.icon('check') : null, A.statusName(s)))),
          el('button', { type: 'button', class: 'btn btn-link-danger', onclick: async () => { if (await A.cancelReminder(existing)) leave(); } }, A.icon('ban'), t('rem.cancelDo')));
      } else {
        control = el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { leave(); A.setReminderStatus(existing, 'aktif'); } }, A.icon('repeat'), t('rem.reopen'));
      }
      summary = el('div', { class: 'rem-summary' },
        el('p', null,
          open ? el('span', { class: 'due due-' + R.group(existing, today) }, R.dueText(days, A.lang)) : A.statusBadge(existing),
          el('span', null, A.fmtDate(existing.dueDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))),
        A.reminderActions(existing),
        control);
    }

    const clearError = () => { error.textContent = ''; };
    sheet = A.ui.sheet({
      title: t(editing ? 'rem.edit' : 'rem.add'),
      className: 'sheet-form',
      headExtra: editing ? eyeBox : null,
      body: [
        summary,
        A.ui.field(t('rem.fieldTitle'), title),
        scopeField,
        A.ui.field(t('rem.fieldDate'), due),
        el('div', { class: 'field' }, el('span', { class: 'label' }, t('rem.fieldNotify'), A.ui.optTag()), picker.node, el('p', { class: 'field-hint' }, t('rem.dayHNote'))),
        length.startField, length.node,
        A.ui.field(t('rem.fieldRepeat'), repeat), custom, fixedToggle,
        (costField = A.moneyField(t('rem.fieldCost'), cost, currencyButton, null, true)), autoBox,
        A.ui.field(t('rem.fieldCategory'), category),
        A.ui.field(t('rem.fieldLocation'), location, null, true),
        A.ui.field(t('rem.fieldLink'), link, null, true),
        A.ui.field(t('rem.fieldPhone'), phone, null, true),
        A.ui.field(t('rem.fieldNote'), note, null, true),
        attachField,
        calendar, editing ? moneyBox : null,
        editing ? el('button', { type: 'button', class: 'btn btn-link-danger', onclick: remove }, A.icon('trash'), t('common.delete')) : null
      ],
      footer: [error, el('button', { type: 'button', class: 'btn btn-block ' + (editing ? 'btn-secondary' : 'btn-primary'), onclick: save }, t(editing ? 'common.saveChanges' : 'common.save'))],
      onClose: () => { document.removeEventListener('arus-privacy', onPrivacy); attached.dispose(); }
    });
    sheet.body.addEventListener('input', clearError);
    sheet.body.addEventListener('change', clearError);
    syncRepeat();
  };

  A.openCompleteForm = function (reminder) {
    const t = A.t;
    const S = A.store;
    const today = A.today();
    let sheet = null;
    const doneDate = el('input', { type: 'date', value: today, max: today });
    const cost = A.ui.moneyInput(reminder.estCost);
    const fee = A.ui.moneyInput(0);
    const category = categorySelect(reminder.category);
    const note = el('input', { type: 'text', maxlength: '500' });
    let record = true;
    /* Sumber dana: bawaan sama dengan pembayaran terakhir pengingat ini. */
    const accounts = A.accountList(S.data.settings).filter((a) => a.active && A.isMoneyAccount(a.id));
    const paid = S.data.reminderLog.filter((x) => x.reminderId === reminder.id && x.txId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map((x) => (S.data.transactions.find((y) => y.id === x.txId) || {}).account)
      .find((id) => accounts.some((a) => a.id === id));
    const multi = A.isMultiCurrency();
    const usual = reminder.autoDebit && accounts.some((a) => a.id === reminder.debitAccount) ? reminder.debitAccount : paid;
    const account = el('select', { value: usual || (accounts.length === 1 ? accounts[0].id : '') },
      el('option', { value: '' }, t('acc.choose')),
      accounts.map((a) => el('option', { value: a.id }, a.name + (multi ? ' (' + a.currency + ')' : ''))));
    const accountField = A.ui.field(t('rem.account'), account);
    const categoryField = A.ui.field(t('rem.fieldCategory'), category);
    const costField = A.ui.field(t('rem.actualCost'), cost, null, true);
    const feeField = A.ui.field(t('tx.fee'), fee, null, true);
    const costHint = el('p', { class: 'field-hint' });
    /* Mata uang biaya mengikuti sumber dana yang membayar. */
    const own = A.currencyOf(reminder);
    const costCurrency = () => (record && account.value ? A.accountCurrency(account.value) : own);
    let costTouched = false;
    /* Tagihan dalam mata uang lain: isi salah satu, yang lain mengikuti kurs. */
    const foreignInput = A.ui.moneyInput(reminder.estCost || null, { class: 'fx-amount' });
    const foreignField = A.ui.field(t('fx.amount') + ' (' + own + ')', foreignInput, null, true);
    const fxRate = el('p', { class: 'field-hint fx-rate', role: 'status' });
    const fxTag = el('p', { class: 'notice warn fx-tag' }, el('em', { class: 'badge warn' }, t('fx.auto')), el('span', null, t('fx.fix')));
    let fxAuto = false;
    let foreignTyped = false;
    const differs = () => costCurrency() !== own;
    function paintFx() {
      foreignField.hidden = fxRate.hidden = !differs();
      fxTag.hidden = !differs() || !fxAuto;
      if (differs()) fxRate.textContent = A.rateText(own, costCurrency(), fxAuto ? 0 : cost.amount(), fxAuto ? 0 : foreignInput.amount());
    }
    function fromForeign() {
      const paid = A.convert(foreignInput.amount(), own, costCurrency());
      if (paid === null) return;
      cost.setAmount(paid);
      fxAuto = paid > 0;
    }
    foreignInput.addEventListener('input', () => { foreignTyped = true; fromForeign(); syncDiff(); paintFx(); });
    function syncCurrency() {
      const code = costCurrency();
      costField.querySelector('label').replaceChildren(t('rem.actualCost') + ' (' + code + ')', A.ui.optTag());
      feeField.querySelector('label').replaceChildren(t('tx.fee') + ' (' + code + ')', A.ui.optTag());
      if (!costTouched) {
        fxAuto = false;
        if (code === own) cost.setAmount(reminder.estCost);
        else if (A.serverTooOld(S.data.version, A.SERVER_FX)) cost.setAmount(0);
        else { cost.setAmount(0); fromForeign(); }
      }
      paintFx();
      costHint.hidden = code === own || !reminder.estCost;
      syncDiff();
      if (costHint.hidden) return;
      const guess = A.convert(reminder.estCost, own, code);
      A.setText(costHint, t('rem.estimateOther', { amount: A.fmtMoney(reminder.estCost, own) }) + (guess === null ? '' : ' (≈ ' + A.fmtMoney(guess, code) + ')'));
    }
    const diff = A.liveDiff();
    const syncDiff = () => diff.show(cost.amount(), costCurrency() === own ? reminder.estCost : 0, own);
    cost.addEventListener('input', () => {
      costTouched = true;
      fxAuto = false;
      if (differs() && !foreignTyped && !reminder.estCost) foreignInput.setAmount(A.convert(cost.amount(), costCurrency(), own) || 0);
      syncDiff();
      paintFx();
    });
    account.addEventListener('change', syncCurrency);
    const recordToggle = A.ui.toggle(t('rem.record'), '', true, (v) => { record = v; accountField.hidden = categoryField.hidden = !v; syncCurrency(); });
    syncCurrency();

    const repeats = reminder.repeatEvery > 0;
    let choice = repeats ? 'due' : 'none';
    const picked = el('input', { type: 'date', 'aria-label': t('rem.nextPick') });
    picked.addEventListener('change', () => { choice = 'pick'; renderNext(); });
    const nextRow = el('div', { class: 'choice-list', role: 'radiogroup', 'aria-label': t('rem.next') });

    function options() {
      const done = A.isDate(doneDate.value) ? doneDate.value : today;
      const out = [];
      if (repeats) {
        const after = A.addDays(reminder.dueDate > done ? reminder.dueDate : done, 1);
        const fromDue = R.nextFrom(R.anchorOf(reminder), reminder.repeatEvery, reminder.repeatUnit, after);
        const fromDone = R.addInterval(done, reminder.repeatEvery, reminder.repeatUnit);
        out.push({ id: 'due', date: fromDue, label: t('rem.nextFromDue', { date: A.fmtDate(fromDue) }) });
        if (!reminder.autoNext && !reminder.autoDebit && fromDone !== fromDue) out.push({ id: 'done', date: fromDone, label: t('rem.nextFromDone', { date: A.fmtDate(fromDone) }) });
      } else {
        [1, 3, 6].forEach((n) => out.push({ id: 'm' + n, date: A.addMonths(done, n), label: t('rem.plusMonth', { n: n }) + ' (' + A.fmtDate(A.addMonths(done, n)) + ')' }));
        out.push({ id: 'y1', date: A.addMonths(done, 12), label: t('rem.plusYear') + ' (' + A.fmtDate(A.addMonths(done, 12)) + ')' });
      }
      out.push({ id: 'pick', date: picked.value, label: t('rem.nextPick') });
      out.push({ id: 'none', date: '', label: t('rem.nextNone') });
      return out;
    }

    function renderNext() {
      const list = options();
      if (!list.some((o) => o.id === choice)) choice = list[0].id;
      nextRow.replaceChildren(...list.map((o) => el('button', {
        type: 'button', role: 'radio', class: 'choice' + (choice === o.id ? ' on' : ''), 'aria-checked': choice === o.id ? 'true' : 'false',
        onclick: () => { choice = o.id; renderNext(); syncArchive(); if (o.id === 'pick') picked.focus(); }
      }, el('span', { class: 'radio' }), el('span', null, o.label))));
      picked.hidden = choice !== 'pick';
    }
    doneDate.addEventListener('change', renderNext);
    renderNext();

    /* Jadwal yang selesai disimpan sebagai Selesai; lampirannya ditanyakan. */
    const canArchive = !A.serverTooOld(S.data.version, A.SERVER_ARCHIVE);
    const files = (reminder.attachments || []).length;
    let copyFiles = null;
    const copyRow = el('div', { class: 'choice-list', role: 'radiogroup', 'aria-label': t('rem.copyFiles') });
    function renderCopy() {
      copyRow.replaceChildren(...[[true, 'rem.copyYes'], [false, 'rem.copyNo']].map((o) => el('button', {
        type: 'button', role: 'radio', class: 'choice' + (copyFiles === o[0] ? ' on' : ''), 'aria-checked': copyFiles === o[0] ? 'true' : 'false',
        dataset: { copy: o[0] ? 'yes' : 'no' }, onclick: () => { copyFiles = o[0]; error.textContent = ''; renderCopy(); }
      }, el('span', { class: 'radio' }), el('span', null, t(o[1])))));
    }
    const copyField = el('div', { class: 'field copy-files' }, el('span', { class: 'label' }, t('rem.copyFiles', { n: files })), copyRow);
    const archiveNote = el('p', { class: 'field-hint archive-note' }, t(canArchive ? 'rem.archiveHint' : 'rem.archiveOld'));
    function syncArchive() {
      archiveNote.hidden = choice === 'none';
      copyField.hidden = choice === 'none' || !canArchive || !files;
    }

    const error = el('p', { class: 'form-error', role: 'alert' });
    /* Bukti penyelesaian: ditahan sampai Simpan, lalu dilampirkan ke jadwal yang selesai. */
    const proofStaged = [];
    const proof = A.attachments.control({ txId: '', kind: 'rem', staged: proofStaged, text: t('rem.attach') });
    const proofField = el('div', { class: 'field att-field' },
      el('span', { class: 'label' }, t('rem.doneProof'), A.ui.optTag()), proof.button, proof.list,
      el('p', { class: 'field-hint' }, t('rem.doneProofHint', { n: A.attachments.MAX })));
    renderCopy();
    syncArchive();
    function save() {
      if (!A.isDate(doneDate.value)) { error.textContent = t('tx.errDate'); return A.ui.shake(doneDate); }
      const selected = options().find((o) => o.id === choice);
      const next = selected ? selected.date : '';
      if (choice !== 'none' && (!A.isDate(next) || next <= doneDate.value)) { error.textContent = t('rem.errNext'); return A.ui.shake(nextRow); }
      if (!copyField.hidden && copyFiles === null) { error.textContent = t('rem.errCopy'); return A.ui.shake(copyField); }
      const costValue = cost.amount();
      const feeValue = fee.amount();
      if (record && costValue + feeValue > 0 && !account.value) { error.textContent = t('rem.errAccount'); return A.ui.shake(accountField); }
      const now = new Date().toISOString();
      const code = costCurrency();
      const entry = {
        id: A.uid(), doneDate: doneDate.value, dueDate: reminder.dueDate, cost: costValue, fee: feeValue, currency: code,
        estCost: code === own ? reminder.estCost || 0 : 0, note: note.value.trim(), createdAt: now
      };
      let tx = null;
      if (record && costValue + feeValue > 0) {
        tx = {
          id: A.uid(), date: doneDate.value, time: doneDate.value === today ? A.timeNow() : '', type: 'pengeluaran',
          amount: costValue || feeValue, fee: costValue ? feeValue : 0, category: costValue ? category.value : 'biaya',
          account: account.value, toAccount: '', currency: code,
          note: [reminder.title, entry.note].filter(Boolean).join(' - ').slice(0, 500),
          source: 'pengingat', merchant: '', review: false, createdAt: now, updatedAt: now, raw: '', reminderId: reminder.id
        };
        if (code !== own && costValue && foreignInput.amount() > 0 && !A.serverTooOld(S.data.version, A.SERVER_FX)) {
          Object.assign(tx, { fxCurrency: own, fxAmount: foreignInput.amount(), fxAuto: fxAuto, review: fxAuto });
        }
      }
      sheet.close();
      const nextAnchor = !next || !repeats ? '' : choice === 'due' ? R.anchorOf(reminder) : next;
      const op = { type: 'remComplete', id: reminder.id, entry: entry, tx: tx, nextDue: next, nextAnchor: nextAnchor };
      if (next && canArchive) op.archive = { id: 'ar-' + entry.id, copyFiles: copyFiles === true };
      A.ui.saveFeedback(S.enqueue(op),
        next ? t('rem.completedNext', { date: A.fmtDate(next) }) : t('rem.completed'));
      /* Dengan arsip, bukti menempel di salinan Selesai; tanpa arsip, di jadwalnya sendiri. */
      const proofTarget = op.archive ? op.archive.id : reminder.id;
      proofStaged.forEach((file) => A.attachments.queue(proofTarget, file, 'rem'));
      proof.dispose();
    }

    sheet = A.ui.sheet({
      title: t('rem.markDone'),
      className: 'sheet-form',
      body: [
        el('p', { class: 'sheet-lead' }, reminder.title),
        A.ui.field(t('rem.doneDate'), doneDate),
        recordToggle, accountField, foreignField,
        el('div', { class: 'two-cols' }, costField, feeField), fxRate, fxTag, costHint, diff,
        categoryField,
        el('div', { class: 'field' }, el('span', { class: 'label' }, t('rem.next')), nextRow, picked),
        archiveNote, copyField,
        A.ui.field(t('rem.fieldNote'), note, null, true),
        proofField
      ],
      footer: [error, el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: save }, t('common.save'))]
    });
    sheet.body.addEventListener('input', () => { error.textContent = ''; });
  };
})();
