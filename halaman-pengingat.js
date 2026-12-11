/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-pengingat.js
 * Fungsi : Halaman pengingat dengan tiga tampilan: Daftar (menurut kedekatan
 *          jatuh tempo dan status), Kalender (satu bulan, ketuk tanggal
 *          untuk melihat atau menambah), dan Rutin (tagihan berulang menurut
 *          seberapa sering).
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const R = window.ArusReminder;
  const el = A.el;
  const TABS = ['list', 'calendar', 'routine'];
  let filter = '';
  const folded = { selesai: false, batal: false };
  /* Kalender: bulan yang dilihat dan tanggal terpilih ('' = seluruh bulan). */
  const view = { month: '', day: '' };
  let routine = '';
  let screen = null;
  /* Berganti tanggal atau saringan tidak perlu memutar ulang animasi masuk. */
  function redraw() {
    A.refresh();
    if (screen) screen.querySelectorAll(':scope > *, .col > *').forEach((node) => node.classList.add('still'));
  }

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
    /* Tanggal dan jam, jadwal berulang, dan sumber dana: masing-masing satu baris. */
    const when = A.fmtDate(r.dueDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const meta = [];
    if (window.ArusReminder.isAllDay(r)) meta.push(when + ' - ' + t('rem.end.allday').toLowerCase());
    else if (r.notifyTime || r.duration) {
      const Rm = window.ArusReminder;
      const from = Rm.timeOf(r, Rm.hourTime(A.store.data.settings.notify.hour));
      meta.push(when + ' - ' + (r.duration ? A.fmtClock(from) + ' – ' + A.fmtClock(Rm.addMinutes(from, Rm.minutesOf(r))) : A.fmtClock(from)));
    } else meta.push(when);
    if (r.repeatEvery) meta.push(A.repeatLabel(r));
    if (R.isAuto(r)) meta.push(A.accountInfo(r.debitAccount, A.store.data.settings).short);
    const actions = A.reminderActions(r, true);
    const files = A.attachments.countFor(r, 'rem');
    return el('li', { class: 'rem rem-' + group },
      el('button', { type: 'button', class: 'rem-main', onclick: () => A.openReminderForm({ reminder: r }) },
        el('span', { class: 'tx-icon reminder' }, A.icon(info.icon)),
        el('span', { class: 'tx-main' },
          el('span', { class: 'tx-title' }, r.title),
          el('span', { class: 'tx-sub rem-sub' }, A.statusBadge(r), A.autoBadge(r), A.scopeTag(r),
            files ? el('span', { class: 'tx-clip', role: 'img', 'aria-label': t('att.count', { n: files }) }, A.icon('clip')) : null,
            el('span', { class: 'rem-lines' }, meta.map((line) => el('span', null, line)))),
          r.location && !/^https?:/i.test(r.location) ? el('span', { class: 'tx-sub' }, el('span', null, r.location)) : null),
        el('span', { class: 'tx-side' },
          open ? el('span', { class: 'due due-' + group }, R.dueText(R.daysUntil(today, r.dueDate), A.lang)) : null,
          r.estCost ? el('span', { class: 'tx-fee' }, A.money(r.estCost, A.currencyOf(r))) : null,
          ...(r.estCost ? equivNotes(r.estCost, A.currencyOf(r)) : []))),
      !open ? null : R.holdOf(r) || (group === 'overdue' && !R.waiting(r))
        ? el('div', { class: 'rem-foot rem-foot-late' }, A.holdNote(r), actions, A.decideButtons(r))
        : group === 'overdue' ? el('div', { class: 'rem-foot' }, el('p', { class: 'ad-note quiet' }, t('ad.waiting')), actions)
        : el('div', { class: 'rem-foot' },
          actions || el('span'),
          el('button', { type: 'button', class: 'rem-done-btn', 'aria-label': t('rem.done'), title: t('rem.done'), onclick: () => A.openCompleteForm(r) }, A.icon('check'))));
  }

  /* ---------- Riwayat jadwal ---------- */
  /* Putaran pengingat berulang yang sudah dibereskan, sebagai kartu tersendiri.
     Yang sudah diwakili kartu pengingatnya (rutinitas ditutup) tidak diulang. */
  function pastEvents(data) {
    const byId = new Map(data.reminders.map((r) => [r.id, r]));
    return data.reminderLog.filter((x) => {
      const r = byId.get(x.reminderId);
      /* Jadwal yang sudah punya salinan Selesai tidak ditampilkan dua kali. */
      return r && r.repeatEvery > 0 && !byId.has('ar-' + x.id) && !(!R.isOpen(r) && x.dueDate === r.dueDate);
    }).map((x) => ({ log: x, r: byId.get(x.reminderId), date: x.dueDate }));
  }
  const logStatus = (x) => (x.action === 'batal' ? 'batal' : 'selesai');

  function logCard(item) {
    const t = A.t;
    const x = item.log;
    const cancelled = x.action === 'batal';
    const code = A.currencyOf(x);
    return el('li', { class: 'rem rem-event rem-' + (cancelled ? 'cancelled' : 'done') },
      el('button', { type: 'button', class: 'rem-main', onclick: () => A.openLogDetail(x) },
        el('span', { class: 'tx-icon reminder' }, A.icon(cancelled ? 'ban' : 'check')),
        el('span', { class: 'tx-main' },
          el('span', { class: 'tx-title' }, item.r.title),
          el('span', { class: 'tx-sub rem-sub' }, A.statusBadge({ status: logStatus(x) }), A.scopeTag(item.r),
            el('span', null, t(cancelled ? 'cal.cancelledOn' : 'cal.doneOn', { date: A.fmtDate(x.doneDate, { day: 'numeric', month: 'short' }) })))),
        el('span', { class: 'tx-side' },
          cancelled || !A.logPaid(x) ? null : el('span', { class: 'tx-fee' }, A.money(A.logPaid(x), code)),
          ...(cancelled || !A.logPaid(x) ? [] : equivNotes(A.logPaid(x), code)),
          cancelled ? null : A.diffNote(x.cost || 0, x.estCost, code))));
  }
  const entryCard = (item) => (item.log ? logCard(item) : card(item.r));

  /* ---------- Daftar ---------- */
  /* Padanan dalam mata uang utama, dan mata uang setempat bila sedang di luar negeri. */
  function equivNotes(amount, code) {
    const main = A.mainNote ? A.mainNote(amount, code) : null;
    const local = A.geo && A.geo.equivalent ? A.geo.equivalent(amount, code) : null;
    return [main, local ? el('small', { class: 'main-equal geo-equal' }, local) : null];
  }

  function listView(data, today) {
    const t = A.t;
    const parts = [];
    const active = R.active(data.reminders);
    const past = pastEvents(data);
    const withStatus = (status) => data.reminders.filter((r) => R.statusOf(r) === status).map((r) => ({ r: r, date: r.dueDate }))
      .concat(past.filter((x) => logStatus(x.log) === status))
      .sort((a, b) => (status !== 'selesai' && status !== 'batal' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
    const chip = (value, label, count) => el('button', {
      type: 'button', class: 'chip' + (filter === value ? ' on' : ''), 'aria-pressed': filter === value ? 'true' : 'false', dataset: { status: value },
      onclick: () => { filter = value; A.refresh(); }
    }, label + ' (' + count + ')');
    parts.push(el('div', { class: 'rem-filter-row' },
      el('div', { class: 'chip-scroll status-filter', role: 'group', 'aria-label': t('rem.filter') },
        chip('', t('rem.all'), data.reminders.length + past.length),
        R.STATUSES.map((status) => chip(status, A.statusName(status), withStatus(status).length))),
      A.eyeButton()));
    if (filter) {
      const items = withStatus(filter);
      parts.push(items.length
        ? el('ul', { class: 'rem-list' }, items.slice(0, 100).map(entryCard))
        : el('p', { class: 'muted' }, t('rem.noneStatus', { status: A.statusName(filter) })));
      return parts;
    }
    const sections = (names) => names.map((group) => {
      const items = active.filter((r) => R.group(r, today) === group);
      return items.length ? A.section(t('rem.group.' + group), null, el('ul', { class: 'rem-list' }, items.map(card))) : null;
    });
    const urgent = sections(['overdue', 'today']);
    const coming = sections(['week', 'later']);
    [['selesai', 'rem.group.done'], ['batal', 'rem.group.cancelled']].forEach((closed) => {
      const items = withStatus(closed[0]);
      if (!items.length) return;
      const box = el('details', { class: 'filters', open: folded[closed[0]] },
        el('summary', null, t(closed[1]) + ' (' + items.length + ')'),
        el('ul', { class: 'rem-list' }, items.slice(0, 30).map(entryCard)));
      box.addEventListener('toggle', () => { folded[closed[0]] = box.open; });
      coming.push(box);
    });
    return parts.concat(urgent, coming).filter(Boolean);
  }

  /* Di laptop, ruang di samping daftar diisi kalender bulan ini dan ringkasan
     tagihan rutin. */
  function listWithSide(data, today) {
    const t = A.t;
    const list = data.reminders.length ? listView(data, today)
      : [A.ui.empty('navReminder', t('rem.emptyTitle'), t('rem.emptyText'),
        el('button', { type: 'button', class: 'btn btn-primary', onclick: () => A.openReminderForm({}) }, t('rem.add')))];
    if (!A.isWide()) return list;
    const calendar = calendarParts(data, today);
    return A.columns(list, [calendar.card, view.day ? calendar.list : null, calendar.connect, routineSummary(data, today)], 'cols-main-side');
  }

  /* ---------- Kalender ---------- */
  const monthStart = (month) => month + '-01';
  const monthEnd = (month) => A.addDays(A.addMonths(monthStart(month), 1), -1);

  /* Semua kejadian di satu bulan, per tanggal. */
  function eventsIn(data, from, to, today) {
    const map = new Map();
    const add = (date, item) => { if (!map.has(date)) map.set(date, []); map.get(date).push(item); };
    data.reminders.forEach((r) => R.occurrences(r, from, to).forEach((o) => {
      const state = !R.isOpen(r) ? (r.status === 'batal' ? 'cancel' : 'done') : o.projected ? 'next' : o.date < today ? 'late' : 'open';
      add(o.date, { r: r, state: state });
    }));
    /* Putaran pengingat berulang yang sudah dibereskan. */
    data.reminderLog.forEach((x) => {
      const r = data.reminders.find((i) => i.id === x.reminderId);
      if (r && x.dueDate >= from && x.dueDate <= to && x.dueDate !== r.dueDate) add(x.dueDate, { r: r, state: x.action === 'batal' ? 'cancel' : 'done', log: x });
    });
    return map;
  }

  function eventRow(item) {
    if (item.state === 'open' || item.state === 'late' || (!item.log && item.state !== 'next')) return card(item.r);
    const t = A.t;
    const info = A.categoryInfo(item.r.category, 'pengeluaran', A.store.data.settings);
    return el('li', { class: 'rem cal-echo cal-echo-' + item.state },
      el('button', { type: 'button', class: 'rem-main', onclick: () => (item.log ? A.openLogDetail(item.log) : A.openReminderForm({ reminder: item.r })) },
        el('span', { class: 'tx-icon reminder' }, A.icon(item.log ? (item.state === 'cancel' ? 'ban' : 'check') : info.icon)),
        el('span', { class: 'tx-main' },
          el('span', { class: 'tx-title' }, item.r.title),
          el('span', { class: 'tx-sub' }, el('span', null, item.log ? t(item.state === 'cancel' ? 'cal.cancelledOn' : 'cal.doneOn', { date: A.fmtDate(item.log.doneDate, { day: 'numeric', month: 'short' }) }) : t('cal.projected')))),
        el('span', { class: 'tx-side' }, item.r.estCost && !item.log ? el('span', { class: 'tx-fee' }, A.money(item.r.estCost, A.currencyOf(item.r))) : null,
          ...(item.r.estCost && !item.log ? equivNotes(item.r.estCost, A.currencyOf(item.r)) : []))));
  }

  function calendarParts(data, today) {
    const t = A.t;
    if (!view.month) Object.assign(view, { month: today.slice(0, 7), day: today });
    const from = monthStart(view.month);
    const to = monthEnd(view.month);
    const events = eventsIn(data, from, to, today);
    const go = (month, day) => { Object.assign(view, { month: month, day: day }); redraw(); };
    const shift = (n) => {
      const month = A.addMonths(from, n).slice(0, 7);
      go(month, month === today.slice(0, 7) ? today : '');
    };
    const title = A.fmtDate(from, { month: 'long', year: 'numeric' });
    const head = el('div', { class: 'cal-head' },
      el('button', { type: 'button', class: 'cal-nav cal-prev', 'aria-label': t('cal.prev'), onclick: () => shift(-1) }, A.icon('back')),
      el('h2', { 'aria-live': 'polite' }, title),
      el('button', { type: 'button', class: 'cal-nav cal-next', 'aria-label': t('cal.next'), onclick: () => shift(1) }, A.icon('chevron')),
      el('button', { type: 'button', class: 'btn btn-small btn-secondary cal-today', onclick: () => go(today.slice(0, 7), today) }, t('common.today')));

    /* Minggu dimulai hari Senin; 7 Desember 2026 adalah hari Senin. */
    const names = Array.from({ length: 7 }, (_, i) => el('span', { class: 'cal-weekday', 'aria-hidden': 'true' }, A.fmtDate(A.addDays('2026-12-07', i), { weekday: 'short' })));
    const lead = (new Date(from + 'T00:00:00Z').getUTCDay() + 6) % 7;
    const cells = Array.from({ length: lead }, () => el('span', { class: 'cal-blank' }));
    for (let date = from; date <= to; date = A.addDays(date, 1)) {
      const items = events.get(date) || [];
      const states = ['late', 'open', 'next', 'done', 'cancel'].filter((s) => items.some((x) => x.state === s));
      const day = date;
      cells.push(el('button', {
        type: 'button', dataset: { date: day },
        class: 'cal-day' + (day === today ? ' today' : '') + (day === view.day ? ' on' : '') + (items.length ? ' has' : ''),
        'aria-pressed': day === view.day ? 'true' : 'false',
        'aria-label': A.fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' }) + (items.length ? ', ' + t('cal.count', { n: items.length }) : ''),
        onclick: () => { view.day = view.day === day ? '' : day; redraw(); }
      },
      el('span', { class: 'cal-num' }, String(Number(day.slice(8)))),
      el('span', { class: 'cal-dots' }, states.slice(0, 3).map((s) => el('i', { class: 'cal-dot cal-dot-' + s })), items.length > 1 ? el('small', null, String(items.length)) : null)));
    }
    const legend = el('p', { class: 'cal-legend' }, [['open', 'cal.legendOpen'], ['late', 'cal.legendLate'], ['next', 'cal.legendNext'], ['done', 'cal.legendDone']]
      .map((x) => el('span', null, el('i', { class: 'cal-dot cal-dot-' + x[0] }), t(x[1]))));

    const list = [];
    if (view.day) {
      const items = events.get(view.day) || [];
      list.push(el('div', { class: 'section-head cal-selected' }, el('h3', null, A.fmtDate(view.day, { weekday: 'long', day: 'numeric', month: 'long' }))));
      list.push(items.length ? el('ul', { class: 'rem-list' }, items.map(eventRow)) : el('p', { class: 'muted' }, t('cal.noneDay')));
      if (view.day >= today) {
        list.push(el('button', { type: 'button', class: 'btn btn-primary btn-block cal-add', onclick: () => A.openReminderForm({ date: view.day }) },
          A.icon('plus'), t('cal.addOn', { date: A.fmtDate(view.day, { day: 'numeric', month: 'short' }) })));
      }
    } else {
      const days = Array.from(events.keys()).sort();
      list.push(el('div', { class: 'section-head cal-selected' }, el('h3', null, t('cal.agenda', { month: title }))));
      if (!days.length) list.push(el('p', { class: 'muted' }, t('cal.noneMonth')));
      /* Pengingat harian bisa mengisi sebulan penuh: tampilkan seperlunya. */
      days.slice(0, 20).forEach((date) => list.push(el('h4', { class: 'cal-date' }, A.fmtDate(date, { weekday: 'long', day: 'numeric', month: 'short' })),
        el('ul', { class: 'rem-list' }, events.get(date).map(eventRow))));
      if (days.length > 20) list.push(el('p', { class: 'field-hint' }, t('cal.more')));
    }

    return {
      card: el('div', { class: 'cal-card' }, head, el('div', { class: 'cal-grid' }, names, cells), legend),
      connect: el('button', { type: 'button', class: 'btn btn-quiet btn-block cal-connect', onclick: A.calendar.openConnect }, A.icon('calendar'), t('cal.connect')),
      list: el('div', { class: 'cal-list' }, list)
    };
  }

  function calendarView(data, today) {
    const parts = calendarParts(data, today);
    return A.columns([parts.card, parts.connect], [parts.list]);
  }

  /* ---------- Rutin ---------- */
  function totals(list, amountOf) {
    const out = A.CODES.map((code) => [code, A.cents(A.sum(list.filter((x) => A.currencyOf(x) === code), amountOf))]).filter((x) => x[1] > 0);
    return out.map((x) => A.money(x[1], x[0])).join(', ');
  }

  function paidThisMonth(data, month) {
    const ids = new Set(data.reminders.filter((r) => r.repeatEvery > 0).map((r) => r.id));
    const logged = new Set(data.reminderLog.filter((x) => ids.has(x.reminderId) && x.txId).map((x) => x.txId));
    return data.transactions.filter((x) => x.date.slice(0, 7) === month && (ids.has(x.reminderId) || logged.has(x.id)));
  }

  const routines = (data) => data.reminders.filter((r) => R.isOpen(r) && r.repeatEvery > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  function routineSummary(data, today) {
    const t = A.t;
    const all = routines(data);
    if (!all.length) return null;
    const monthly = totals(all, R.perMonth);
    const paid = totals(paidThisMonth(data, today.slice(0, 7)), A.insights.expenseOf);
    const figure = (label, value, name) => el('div', { class: 'recur-figure ' + name }, el('span', null, label), el('strong', null, value || A.money(0, A.mainCurrency())));
    return el('div', { class: 'recur-summary' },
      el('div', { class: 'recur-head' }, el('h2', null, t('recur.summary', { n: all.length })), A.eyeButton()),
      figure(t('recur.monthly'), monthly, 'recur-monthly'),
      figure(t('recur.paid'), paid, 'recur-paid'),
      el('p', { class: 'field-hint' }, t('recur.note')));
  }

  function routineView(data, today) {
    const t = A.t;
    const all = routines(data);
    if (!all.length) {
      return [A.ui.empty('repeat', t('recur.emptyTitle'), t('recur.emptyText'),
        el('button', { type: 'button', class: 'btn btn-primary', onclick: () => A.openReminderForm({ repeat: 'm1' }) }, t('recur.add')))];
    }
    const summary = routineSummary(data, today);

    const grouped = R.ROUTINES.map((key) => ({ key: key, items: all.filter((r) => R.routineOf(r) === key) }));
    /* Enam kelompok utama selalu ada; dua lainnya hanya bila terpakai. */
    const shownChips = grouped.filter((g) => g.items.length || ['m6', 'other'].indexOf(g.key) < 0);
    if (routine && !shownChips.some((g) => g.key === routine)) routine = '';
    const chip = (value, label, count) => el('button', {
      type: 'button', class: 'chip' + (routine === value ? ' on' : ''), 'aria-pressed': routine === value ? 'true' : 'false', dataset: { routine: value },
      onclick: () => { routine = value; redraw(); }
    }, label + ' (' + count + ')');
    const chips = el('div', { class: 'chip-scroll recur-filter', role: 'group', 'aria-label': t('recur.filter') },
      chip('', t('rem.all'), all.length), shownChips.map((g) => chip(g.key, t('recur.group.' + g.key), g.items.length)));

    const section = (g) => {
      const sum = totals(g.items, R.perMonth);
      return el('section', { class: 'recur-group', dataset: { group: g.key } },
        el('div', { class: 'section-head' }, el('h3', null, t('recur.group.' + g.key)), sum ? el('span', { class: 'recur-sum' }, t('recur.perMonth', { amount: sum })) : null),
        g.items.length ? el('ul', { class: 'rem-list' }, g.items.map(card)) : el('p', { class: 'muted' }, t('recur.none')));
    };
    return A.columns([summary, chips], grouped.filter((g) => (routine ? g.key === routine : g.items.length)).map(section), 'cols-side');
  }

  A.pages.pengingat = {
    render: function (root) {
      screen = root;
      const t = A.t;
      const data = A.store.data;
      const today = A.today();
      const tab = TABS.indexOf(A.prefs.remTab) >= 0 ? A.prefs.remTab : 'list';
      const preset = () => (tab === 'calendar' && view.day >= today ? { date: view.day } : tab === 'routine' ? { repeat: 'm1' } : {});
      const parts = [el('div', { class: 'page-head' },
        el('h1', null, t('nav.reminders')),
        el('button', { type: 'button', class: 'btn btn-small btn-secondary add-reminder', onclick: () => A.openReminderForm(preset()) }, A.icon('plus'), t('rem.add'))),
        el('div', { class: 'page-tabs' }, A.ui.segmented(TABS.map((v) => ({ value: v, label: t('recur.tab.' + v) })), tab,
          (v) => { A.prefs.remTab = v; A.savePrefs(); A.refresh(); }, t('recur.tabs')))];

      if (A.push && !A.push.isOn()) {
        parts.push(el('button', { type: 'button', class: 'notice', onclick: A.enablePush },
          el('span', null, t('rem.notifOff')), el('strong', null, t('rem.notifOffAction'))));
      }
      if (tab === 'calendar') parts.push(...calendarView(data, today));
      else if (tab === 'routine') parts.push(...routineView(data, today));
      else parts.push(...listWithSide(data, today));
      root.replaceChildren(...parts);
    }
  };
})();
