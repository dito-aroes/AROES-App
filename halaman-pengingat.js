/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-pengingat.js
 * Fungsi : Daftar pengingat (jadwal apa saja) dikelompokkan menurut
 *          kedekatan jatuh tempo, bisa disaring menurut status.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const R = window.ArusReminder;
  const el = A.el;
  let filter = '';
  const folded = { selesai: false, batal: false };

  /* Mengaktifkan notifikasi langsung dari ketukan tombol. */
  A.enablePush = function () {
    const t = A.t;
    A.push.enable().then(
      () => A.ui.toast(t('set.pushEnabled'), 'success'),
      (e) => {
        const known = { push_unsupported: 'set.pushUnsupported', push_need_sync: 'set.pushNeedSync', push_denied: 'set.pushDenied' };
        A.ui.toast(known[e.code] ? t(known[e.code]) : t('set.pushFailed', { reason: e.code ? A.errorText(e.code) : e.message }), 'error');
      });
  };

  function card(r) {
    const t = A.t;
    const today = A.today();
    const group = R.group(r, today);
    const open = R.isOpen(r);
    const info = A.categoryInfo(r.category, 'pengeluaran', A.store.data.settings);
    const meta = [A.fmtDate(r.dueDate, { weekday: 'short', day: 'numeric', month: 'short', year: r.dueDate.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' })];
    if (r.notifyTime) meta.push(A.fmtTime(r.notifyTime));
    if (r.repeatEvery) meta.push(A.repeatLabel(r).toLowerCase());
    const actions = A.reminderActions(r, true);
    return el('li', { class: 'rem rem-' + group },
      el('button', { type: 'button', class: 'rem-main', onclick: () => A.openReminderForm({ reminder: r }) },
        el('span', { class: 'tx-icon reminder' }, A.icon(info.icon)),
        el('span', { class: 'tx-main' },
          el('span', { class: 'tx-title' }, r.title),
          el('span', { class: 'tx-sub rem-sub' }, A.statusBadge(r), el('span', null, meta.join(', '))),
          r.location && !/^https?:/i.test(r.location) ? el('span', { class: 'tx-sub' }, el('span', null, r.location)) : null),
        el('span', { class: 'tx-side' },
          open ? el('span', { class: 'due due-' + group }, R.dueText(R.daysUntil(today, r.dueDate), A.lang)) : null,
          r.estCost ? el('span', { class: 'tx-fee' }, A.money(r.estCost, A.currencyOf(r))) : null)),
      !open ? null : group === 'overdue'
        ? el('div', { class: 'rem-foot rem-foot-late' }, actions, A.decideButtons(r))
        : el('div', { class: 'rem-foot' },
          actions || el('span'),
          el('button', { type: 'button', class: 'btn btn-small btn-secondary', onclick: () => A.openCompleteForm(r) }, A.icon('check'), t('rem.done'))));
  }

  A.pages.pengingat = {
    render: function (root) {
      const t = A.t;
      const data = A.store.data;
      const today = A.today();
      const parts = [el('div', { class: 'page-head' },
        el('h1', null, t('nav.reminders')),
        el('button', { type: 'button', class: 'btn btn-small btn-primary', onclick: () => A.openReminderForm({}) }, A.icon('plus'), t('rem.add')))];

      if (A.push && !A.push.isOn()) {
        parts.push(el('button', { type: 'button', class: 'notice', onclick: A.enablePush },
          el('span', null, t('rem.notifOff')), el('strong', null, t('rem.notifOffAction'))));
      }
      if (!data.reminders.length) {
        parts.push(A.ui.empty('bell', t('rem.emptyTitle'), t('rem.emptyText'),
          el('button', { type: 'button', class: 'btn btn-primary', onclick: () => A.openReminderForm({}) }, t('rem.add'))));
      } else {
        const active = R.active(data.reminders);
        const withStatus = (status) => data.reminders.filter((r) => R.statusOf(r) === status)
          .sort((a, b) => (R.isOpen(a) ? a.dueDate.localeCompare(b.dueDate) : b.dueDate.localeCompare(a.dueDate)));
        const chip = (value, label, count) => el('button', {
          type: 'button', class: 'chip' + (filter === value ? ' on' : ''), 'aria-pressed': filter === value ? 'true' : 'false', dataset: { status: value },
          onclick: () => { filter = value; A.refresh(); }
        }, label + ' (' + count + ')');
        parts.push(el('div', { class: 'chip-scroll status-filter', role: 'group', 'aria-label': t('rem.filter') },
          chip('', t('rem.all'), data.reminders.length),
          R.STATUSES.map((status) => chip(status, A.statusName(status), withStatus(status).length))));
        if (filter) {
          const items = withStatus(filter);
          parts.push(items.length
            ? el('ul', { class: 'rem-list' }, items.slice(0, 100).map(card))
            : el('p', { class: 'muted' }, t('rem.noneStatus', { status: A.statusName(filter) })));
        } else {
          ['overdue', 'today', 'week', 'later'].forEach((group) => {
            const items = active.filter((r) => R.group(r, today) === group);
            if (items.length) parts.push(A.section(t('rem.group.' + group), null, el('ul', { class: 'rem-list' }, items.map(card))));
          });
          [['selesai', 'rem.group.done'], ['batal', 'rem.group.cancelled']].forEach((closed) => {
            const items = withStatus(closed[0]);
            if (!items.length) return;
            const box = el('details', { class: 'filters', open: folded[closed[0]] },
              el('summary', null, t(closed[1]) + ' (' + items.length + ')'),
              el('ul', { class: 'rem-list' }, items.slice(0, 30).map(card)));
            box.addEventListener('toggle', () => { folded[closed[0]] = box.open; });
            parts.push(box);
          });
        }
      }
      root.replaceChildren(...parts);
    }
  };
})();
