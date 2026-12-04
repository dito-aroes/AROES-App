/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : form-pengingat.js
 * Fungsi : Panel tambah/edit pengingat dan panel "Tandai selesai"
 *          (biaya sebenarnya, catat pengeluaran, jadwal berikutnya).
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
    const today = A.today();
    const base = existing || {
      title: '', dueDate: A.addDays(today, 7), category: 'tagihan', estCost: 0, repeatEvery: 0, repeatUnit: '', autoNext: true,
      offsets: S.data.settings.notify.defaultOffsets.slice(), location: '', link: '', phone: '', note: '', status: 'aktif'
    };
    const offsets = new Set((base.offsets || []).map(Number));
    let sheet = null;

    const title = el('input', { type: 'text', maxlength: '120', placeholder: t('rem.titlePh'), value: base.title, enterkeyhint: 'next' });
    const due = el('input', { type: 'date', value: base.dueDate });
    const cost = A.ui.moneyInput(base.estCost);
    const category = categorySelect(base.category);

    const repeat = el('select', { value: R.presetOf(base.repeatEvery, base.repeatUnit) },
      R.PRESETS.map((p) => el('option', { value: p[0] }, t('rem.repeat.' + p[0]))),
      el('option', { value: 'custom' }, t('rem.repeat.custom')));
    const every = el('input', { type: 'number', min: '1', max: '999', inputmode: 'numeric', value: String(base.repeatEvery || 2), 'aria-label': t('rem.every') });
    const unit = el('select', { value: base.repeatUnit || 'bulan', 'aria-label': t('rem.every') },
      ['hari', 'minggu', 'bulan', 'tahun'].map((u) => el('option', { value: u }, t('rem.unit.' + u))));
    const custom = el('div', { class: 'inline-fields' }, el('span', null, t('rem.every')), every, unit);
    /* Untuk pengingat lama yang diedit, ikuti pilihannya; pengingat baru: aktif. */
    let fixed = !editing || !existing.repeatEvery ? true : !!existing.autoNext;
    const fixedToggle = A.ui.toggle(t('rem.fixed'), t('rem.fixedHint'), fixed, (v) => { fixed = v; });

    function chosenRepeat() {
      if (repeat.value === 'custom') return [Number(every.value) || 0, unit.value];
      const p = R.PRESETS.find((x) => x[0] === repeat.value);
      return [p[1], p[2]];
    }

    const offsetRow = el('div', { class: 'chip-row' });
    const renderOffsets = () => offsetRow.replaceChildren(
      ...R.offsetsFor(...chosenRepeat()).map((n) => el('button', {
        type: 'button', class: 'chip' + (offsets.has(n) ? ' on' : ''), 'aria-pressed': offsets.has(n) ? 'true' : 'false',
        onclick: () => { if (offsets.has(n)) offsets.delete(n); else offsets.add(n); renderOffsets(); }
      }, offsets.has(n) ? A.icon('check') : null, 'H-' + n)),
      el('button', { type: 'button', class: 'chip on locked', 'aria-pressed': 'true', 'aria-disabled': 'true' }, A.icon('check'), t('rem.dayH')));
    function syncRepeat() {
      custom.hidden = repeat.value !== 'custom';
      fixedToggle.hidden = repeat.value === 'none';
      renderOffsets();
    }
    repeat.addEventListener('change', syncRepeat);
    every.addEventListener('input', renderOffsets);
    unit.addEventListener('change', renderOffsets);
    syncRepeat();

    const location = el('input', { type: 'text', maxlength: '300', placeholder: t('rem.locationPh'), value: base.location || '' });
    const link = el('input', { type: 'url', inputmode: 'url', autocapitalize: 'off', autocorrect: 'off', maxlength: '500', placeholder: 'https://', value: base.link || '' });
    const phone = el('input', { type: 'tel', inputmode: 'tel', maxlength: '30', placeholder: '0812 3456 7890', value: base.phone || '' });
    const note = el('textarea', { rows: '3', maxlength: '500', value: base.note || '' });
    const error = el('p', { class: 'form-error', role: 'alert' });

    const optional = (key) => t(key) + ' (' + t('common.optional') + ')';

    function save() {
      const fail = (message, node) => { error.textContent = message; A.ui.shake(node); node.focus(); };
      if (!title.value.trim()) return fail(t('rem.errTitle'), title);
      if (!A.isDate(due.value)) return fail(t('rem.errDate'), due);
      const [repeatEvery, repeatUnit] = repeat.value === 'custom' ? [Number(every.value), unit.value] : chosenRepeat();
      if (repeat.value === 'custom' && !(repeatEvery >= 1 && repeatEvery <= 999 && Math.floor(repeatEvery) === repeatEvery)) return fail(t('rem.errRepeat'), every);
      const url = R.normalizeLink(link.value);
      if (url === null) return fail(t('err.invalid_link'), link);
      if (!R.validPhone(phone.value)) return fail(t('err.invalid_phone'), phone);
      const now = new Date().toISOString();
      const dueChanged = editing && due.value !== existing.dueDate;
      const sameSchedule = editing && !dueChanged && repeatEvery === existing.repeatEvery && repeatUnit === existing.repeatUnit;
      const allowed = R.offsetsFor(repeatEvery, repeatUnit);
      const record = {
        id: editing ? existing.id : A.uid(),
        title: title.value.trim(),
        dueDate: due.value,
        category: category.value,
        estCost: cost.amount(),
        repeatEvery: repeatEvery,
        repeatUnit: repeatUnit,
        offsets: allowed.filter((n) => offsets.has(n)),
        autoNext: repeatEvery > 0 && fixed,
        anchor: !repeatEvery ? '' : sameSchedule ? R.anchorOf(existing) : due.value,
        location: location.value.trim(),
        link: url,
        phone: phone.value.trim(),
        note: note.value.trim(),
        status: editing && !dueChanged ? existing.status : 'aktif',
        createdAt: editing ? existing.createdAt : now,
        updatedAt: now
      };
      const shown = R.rollForward(record, today);
      sheet.close();
      A.ui.saveFeedback(S.enqueue({ type: editing ? 'remUpdate' : 'remAdd', reminder: record }),
        shown.dueDate !== record.dueDate ? t('rem.savedNext', { date: A.fmtDate(shown.dueDate) }) : t('rem.saved'));
    }

    async function remove() {
      const yes = await A.ui.confirm({ title: t('rem.deleteTitle'), text: t('rem.deleteText', { title: existing.title }) });
      if (!yes) return;
      sheet.close();
      A.ui.saveFeedback(S.enqueue({ type: 'remDelete', id: existing.id }), t('rem.deleted'));
    }

    let summary = null;
    let history = null;
    if (editing) {
      const days = R.daysUntil(today, existing.dueDate);
      summary = el('div', { class: 'rem-summary' },
        el('p', null,
          el('span', { class: 'due due-' + R.group(existing, today) }, existing.status === 'selesai' ? t('rem.group.done') : R.dueText(days, A.lang)),
          el('span', null, A.fmtDate(existing.dueDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))),
        A.reminderActions(existing),
        existing.status !== 'selesai' ? el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => { sheet.close(); A.openCompleteForm(existing); } }, A.icon('check'), t('rem.markDone')) : null);
      const entries = S.data.reminderLog.filter((x) => x.reminderId === existing.id).sort((a, b) => b.doneDate.localeCompare(a.doneDate));
      if (entries.length) {
        history = el('section', { class: 'rem-history' },
          el('h3', null, t('rem.history')),
          el('p', { class: 'field-hint' }, t('rem.historyTotal', { amount: A.money(A.sum(entries, (x) => (x.cost || 0) + (x.fee || 0))) })),
          el('ul', { class: 'plain-list' }, entries.slice(0, 12).map((x) => el('li', null,
            el('span', null, A.fmtDate(x.doneDate), x.note ? el('small', null, x.note) : null),
            el('strong', null, A.money((x.cost || 0) + (x.fee || 0)))))));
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
        el('div', { class: 'field' }, el('span', { class: 'label' }, t('rem.fieldNotify')), offsetRow, el('p', { class: 'field-hint' }, t('rem.dayHNote'))),
        A.ui.field(t('rem.fieldRepeat'), repeat), custom, fixedToggle,
        el('div', { class: 'two-cols' }, A.ui.field(t('rem.fieldCost') + ' (Rp)', cost), A.ui.field(t('rem.fieldCategory'), category)),
        A.ui.field(optional('rem.fieldLocation'), location),
        A.ui.field(optional('rem.fieldLink'), link),
        A.ui.field(optional('rem.fieldPhone'), phone),
        A.ui.field(optional('rem.fieldNote'), note),
        history,
        editing ? el('button', { type: 'button', class: 'btn btn-link-danger', onclick: remove }, A.icon('trash'), t('common.delete')) : null
      ],
      footer: [error, el('button', { type: 'button', class: 'btn btn-block ' + (editing ? 'btn-secondary' : 'btn-primary'), onclick: save }, t(editing ? 'common.saveChanges' : 'common.save'))]
    });
    sheet.body.addEventListener('input', clearError);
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
    const account = el('select', { value: paid || (accounts.length === 1 ? accounts[0].id : '') },
      el('option', { value: '' }, t('acc.choose')),
      accounts.map((a) => el('option', { value: a.id }, a.name)));
    const accountField = A.ui.field(t('rem.account'), account);
    const categoryField = A.ui.field(t('rem.fieldCategory'), category);
    const recordToggle = A.ui.toggle(t('rem.record'), '', true, (v) => { record = v; accountField.hidden = categoryField.hidden = !v; });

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
        if (!reminder.autoNext && fromDone !== fromDue) out.push({ id: 'done', date: fromDone, label: t('rem.nextFromDone', { date: A.fmtDate(fromDone) }) });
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
      const entry = { id: A.uid(), doneDate: doneDate.value, dueDate: reminder.dueDate, cost: costValue, fee: feeValue, note: note.value.trim(), createdAt: now };
      let tx = null;
      if (record && costValue + feeValue > 0) {
        tx = {
          id: A.uid(), date: doneDate.value, time: doneDate.value === today ? A.timeNow() : '', type: 'pengeluaran',
          amount: costValue || feeValue, fee: costValue ? feeValue : 0, category: costValue ? category.value : 'biaya',
          account: account.value, toAccount: '',
          note: [reminder.title, entry.note].filter(Boolean).join(' - ').slice(0, 500),
          source: 'pengingat', merchant: '', review: false, createdAt: now, updatedAt: now, raw: ''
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
        el('div', { class: 'two-cols' }, A.ui.field(t('rem.actualCost') + ' (Rp)', cost), A.ui.field(t('tx.fee') + ' (Rp)', fee)),
        recordToggle, accountField, categoryField,
        el('div', { class: 'field' }, el('span', { class: 'label' }, t('rem.next')), nextRow, picked),
        A.ui.field(t('rem.fieldNote'), note)
      ],
      footer: [error, el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: save }, t('common.save'))]
    });
    sheet.body.addEventListener('input', () => { error.textContent = ''; });
  };
})();
