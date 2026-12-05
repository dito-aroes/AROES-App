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
    if (credit ? typeof account.limit !== 'number' : account.opening === null) return null;
    const balance = A.insights.balanceOf(A.store.data.transactions, account);
    return A.cents(credit ? account.limit + balance : balance);
  }
  A.overdueReminders = () => R.overdue(A.store.data.reminders, A.today());

  /* Menyimpan status baru tanpa mengubah isian lain. */
  A.setReminderStatus = function (reminder, status, changes, message) {
    const record = Object.assign({}, reminder, changes, { status: status, updatedAt: new Date().toISOString() });
    return A.ui.saveFeedback(A.store.enqueue({ type: 'remUpdate', reminder: record }),
      message || A.t('rem.statusSaved', { status: A.statusName(status) }));
  };

  A.cancelReminder = async function (reminder) {
    const t = A.t;
    const yes = await A.ui.dialog({
      title: t('rem.cancelTitle'),
      text: t(reminder.repeatEvery ? 'rem.cancelRepeatText' : 'rem.cancelText', { title: reminder.title }),
      actions: [{ label: t('rem.keep'), value: false }, { label: t('rem.cancelDo'), value: true, style: 'btn-danger' }]
    });
    if (!yes) return false;
    A.setReminderStatus(reminder, 'batal', {}, t('rem.cancelled'));
    return true;
  };

  /* Menunda selalu disertai tanggal dan jam baru, menurut jam HP. */
  A.openHoldForm = function (reminder) {
    const t = A.t;
    const today = A.today();
    const defaultTime = R.hourTime(A.store.data.settings.notify.hour);
    const date = el('input', { type: 'date', min: today, value: A.addDays(today, 1) });
    const time = el('input', { type: 'time', value: R.timeOf(reminder, defaultTime) });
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
        t('rem.held', { date: A.fmtDate(date.value), time: A.fmtTime(clock) }));
    }
    sheet = A.ui.sheet({
      title: t('rem.holdTitle'),
      className: 'sheet-form sheet-hold',
      body: [
        el('p', { class: 'sheet-lead' }, reminder.title),
        el('p', { class: 'field-hint' }, t('rem.holdLead', { zone: A.zoneName() })),
        quick,
        el('div', { class: 'two-cols' }, A.ui.field(t('rem.holdDate'), date), A.ui.field(t('rem.holdTime'), time))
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

  /* Tombol cepat: peta, tautan, WhatsApp, telepon. */
  A.reminderActions = function (r, compact) {
    const t = A.t;
    const make = (href, icon, label) => el('a', {
      class: 'action', href: href, target: href.startsWith('tel:') ? null : '_blank', rel: 'noopener noreferrer',
      'aria-label': label + ' ' + r.title, onclick: (e) => e.stopPropagation()
    }, A.icon(icon), compact ? null : el('span', null, label));
    const out = [];
    if (r.location) out.push(make(R.mapUrl(r.location), 'pin', t('rem.map')));
    const link = r.link ? R.normalizeLink(r.link) : null;
    if (link) out.push(make(link, 'link', t('rem.openLink')));
    if (r.phone && R.validPhone(r.phone)) {
      out.push(make('https://wa.me/' + R.waNumber(r.phone), 'chat', t('rem.whatsapp')));
      out.push(make('tel:' + r.phone.replace(/[^\d+]/g, ''), 'phone', t('rem.call')));
    }
    return out.length ? el('div', { class: 'actions' + (compact ? ' compact' : '') }, out) : null;
  };

  A.openReminderForm = function (options) {
    const t = A.t;
    const S = A.store;
    const existing = options && options.reminder ? options.reminder : null;
    const editing = !!existing;
    if (existing) A.inbox.readRef('rem', existing.id);
    const today = A.today();
    /* Dari kalender tanggalnya sudah terisi; dari tab Rutin langsung berulang. */
    const wanted = (options && R.PRESETS.find((p) => p[0] === options.repeat)) || R.PRESETS[0];
    const base = existing || {
      title: '', dueDate: (options && options.date) || A.addDays(today, 7), category: 'tagihan', estCost: 0, repeatEvery: wanted[1], repeatUnit: wanted[2], autoNext: true,
      offsets: S.data.settings.notify.defaultOffsets.slice(), location: '', link: '', phone: '', note: '', status: 'aktif'
    };
    const offsets = new Set((base.offsets || []).map(Number));
    const defaultTime = R.hourTime(S.data.settings.notify.hour);
    const time = el('input', { type: 'time', value: R.timeOf(base, defaultTime) });
    let sheet = null;

    const title = el('input', { type: 'text', maxlength: '120', placeholder: t('rem.titlePh'), value: base.title, enterkeyhint: 'next' });
    const due = el('input', { type: 'date', value: base.dueDate });
    const cost = A.ui.moneyInput(base.estCost);
    let currency = editing ? A.currencyOf(existing) : A.mainCurrency();
    const currencyButton = A.currencyButton(currency, (code) => { currency = code; }, t('rem.fieldCost'));
    const category = categorySelect(base.category);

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
      fixedToggle.hidden = !repeats || on;
      if (costField) {
        costField.querySelector('label').replaceChildren(...[t(on ? 'ad.amount' : 'rem.fieldCost'), on ? null : A.ui.optTag()].filter(Boolean));
      }
      /* Mata uangnya mengikuti sumber yang ditarik. */
      const account = accounts.find((a) => a.id === debit.value);
      const follows = !!(on && account && account.active);
      currencyButton.disabled = follows;
      if (follows && account.currency !== currency) {
        currency = account.currency;
        currencyButton.set(currency);
      }
      if (!on) return;
      const left = account ? available(account) : null;
      const credit = !!account && A.insights.isCredit(account);
      const short = left !== null && cost.amount() > Math.max(0, left);
      autoNow.hidden = !account;
      autoNow.classList.toggle('warn', !!account && (left === null || short));
      if (account) {
        A.setText(autoNow, left === null ? t(credit ? 'ad.noLimit' : 'ad.noBalance')
          : t(credit ? 'ad.limitNow' : 'ad.balanceNow', { amount: A.money(Math.max(0, left), account.currency) }) + (short ? ' ' + t('ad.notEnough') : ''));
      }
      const clock = time.value.slice(0, 5) || defaultTime;
      const date = due.value;
      const soon = date === today && clock <= A.timeNow();
      A.setText(autoWhen, !A.isDate(date) ? '' : soon ? t('ad.now') : t('ad.when', { date: A.fmtDate(date), time: A.fmtTime(clock) }));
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
        estCost: cost.amount(),
        currency: currency,
        repeatEvery: repeatEvery,
        repeatUnit: repeatUnit,
        offsets: R.cleanOffsets(Array.from(offsets), R.maxDays(repeatEvery, repeatUnit)),
        notifyTime: R.isTime(time.value.slice(0, 5)) && time.value.slice(0, 5) !== defaultTime ? time.value.slice(0, 5) : '',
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
    if (editing) {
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
      const entries = S.data.reminderLog.filter((x) => x.reminderId === existing.id).sort((a, b) => b.doneDate.localeCompare(a.doneDate));
      if (entries.length) {
        const paidOf = (x) => (x.cost || 0) + (x.fee || 0);
        const totals = A.CODES.map((c) => [c, A.sum(entries.filter((x) => A.currencyOf(x) === c), paidOf)]).filter((x) => x[1]);
        history = el('section', { class: 'rem-history' },
          el('h3', null, t('rem.history')),
          el('p', { class: 'field-hint' }, t('rem.historyTotal', { amount: totals.length ? totals.map((x) => A.money(x[1], x[0])).join(', ') : A.money(0, A.currencyOf(existing)) })),
          el('ul', { class: 'plain-list' }, entries.slice(0, 12).map((x) => el('li', null,
            el('span', null, A.fmtDate(x.doneDate), x.note ? el('small', null, x.note) : null),
            el('strong', null, A.money(paidOf(x), A.currencyOf(x)))))));
      }
    }

    const clearError = () => { error.textContent = ''; };
    sheet = A.ui.sheet({
      title: t(editing ? 'rem.edit' : 'rem.add'),
      className: 'sheet-form',
      body: [
        summary,
        A.ui.field(t('rem.fieldTitle'), title),
        A.ui.field(t('rem.fieldDate'), due),
        el('div', { class: 'field' }, el('span', { class: 'label' }, t('rem.fieldNotify'), A.ui.optTag()), picker.node, el('p', { class: 'field-hint' }, t('rem.dayHNote'))),
        A.ui.field(t('rem.fieldTime'), time, t('rem.timeHint', { zone: A.zoneName(), time: A.fmtTime(defaultTime) })),
        A.ui.field(t('rem.fieldRepeat'), repeat), custom, fixedToggle,
        (costField = A.moneyField(t('rem.fieldCost'), cost, currencyButton, null, true)), autoBox,
        A.ui.field(t('rem.fieldCategory'), category),
        A.ui.field(t('rem.fieldLocation'), location, null, true),
        A.ui.field(t('rem.fieldLink'), link, null, true),
        A.ui.field(t('rem.fieldPhone'), phone, null, true),
        A.ui.field(t('rem.fieldNote'), note, null, true),
        attachField,
        calendar, history, spending,
        editing ? el('button', { type: 'button', class: 'btn btn-link-danger', onclick: remove }, A.icon('trash'), t('common.delete')) : null
      ],
      footer: [error, el('button', { type: 'button', class: 'btn btn-block ' + (editing ? 'btn-secondary' : 'btn-primary'), onclick: save }, t(editing ? 'common.saveChanges' : 'common.save'))],
      onClose: () => attached.dispose()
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
    function syncCurrency() {
      const code = costCurrency();
      costField.querySelector('label').replaceChildren(t('rem.actualCost') + ' (' + code + ')', A.ui.optTag());
      feeField.querySelector('label').replaceChildren(t('tx.fee') + ' (' + code + ')', A.ui.optTag());
      if (!costTouched) cost.setAmount(code === own ? reminder.estCost : 0);
      costHint.hidden = code === own || !reminder.estCost;
      if (costHint.hidden) return;
      const guess = A.convert(reminder.estCost, own, code);
      A.setText(costHint, t('rem.estimateOther', { amount: A.fmtMoney(reminder.estCost, own) }) + (guess === null ? '' : ' (≈ ' + A.fmtMoney(guess, code) + ')'));
    }
    cost.addEventListener('input', () => { costTouched = true; });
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
        onclick: () => { choice = o.id; renderNext(); if (o.id === 'pick') picked.focus(); }
      }, el('span', { class: 'radio' }), el('span', null, o.label))));
      picked.hidden = choice !== 'pick';
    }
    doneDate.addEventListener('change', renderNext);
    renderNext();

    const error = el('p', { class: 'form-error', role: 'alert' });
    function save() {
      if (!A.isDate(doneDate.value)) { error.textContent = t('tx.errDate'); return A.ui.shake(doneDate); }
      const selected = options().find((o) => o.id === choice);
      const next = selected ? selected.date : '';
      if (choice !== 'none' && (!A.isDate(next) || next <= doneDate.value)) { error.textContent = t('rem.errNext'); return A.ui.shake(nextRow); }
      const costValue = cost.amount();
      const feeValue = fee.amount();
      if (record && costValue + feeValue > 0 && !account.value) { error.textContent = t('rem.errAccount'); return A.ui.shake(accountField); }
      const now = new Date().toISOString();
      const code = costCurrency();
      const entry = { id: A.uid(), doneDate: doneDate.value, dueDate: reminder.dueDate, cost: costValue, fee: feeValue, currency: code, note: note.value.trim(), createdAt: now };
      let tx = null;
      if (record && costValue + feeValue > 0) {
        tx = {
          id: A.uid(), date: doneDate.value, time: doneDate.value === today ? A.timeNow() : '', type: 'pengeluaran',
          amount: costValue || feeValue, fee: costValue ? feeValue : 0, category: costValue ? category.value : 'biaya',
          account: account.value, toAccount: '', currency: code,
          note: [reminder.title, entry.note].filter(Boolean).join(' - ').slice(0, 500),
          source: 'pengingat', merchant: '', review: false, createdAt: now, updatedAt: now, raw: '', reminderId: reminder.id
        };
      }
      sheet.close();
      const nextAnchor = !next || !repeats ? '' : choice === 'due' ? R.anchorOf(reminder) : next;
      A.ui.saveFeedback(S.enqueue({ type: 'remComplete', id: reminder.id, entry: entry, tx: tx, nextDue: next, nextAnchor: nextAnchor }),
        next ? t('rem.completedNext', { date: A.fmtDate(next) }) : t('rem.completed'));
    }

    sheet = A.ui.sheet({
      title: t('rem.markDone'),
      className: 'sheet-form',
      body: [
        el('p', { class: 'sheet-lead' }, reminder.title),
        A.ui.field(t('rem.doneDate'), doneDate),
        recordToggle, accountField,
        el('div', { class: 'two-cols' }, costField, feeField), costHint,
        categoryField,
        el('div', { class: 'field' }, el('span', { class: 'label' }, t('rem.next')), nextRow, picked),
        A.ui.field(t('rem.fieldNote'), note, null, true)
      ],
      footer: [error, el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: save }, t('common.save'))]
    });
    sheet.body.addEventListener('input', () => { error.textContent = ''; });
  };
})();
