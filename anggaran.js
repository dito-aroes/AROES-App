/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : anggaran.js
 * Fungsi : Sisa aman dibelanjakan (saldo siap pakai dikurangi tagihan
 *          sampai gajian) dan anggaran bulanan per kategori.
 * Aturan : Anggaran dihitung per bulan kalender dan per mata uang. Biaya
 *          admin masuk kategori Biaya, sama dengan donat dan server.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const I = A.insights;
  const READY = ['bank', 'ewallet', 'tunai'];

  const payDate = (monthStart, day) => {
    const last = Number(A.endOfMonth(monthStart).slice(8));
    return monthStart.slice(0, 8) + ('0' + Math.min(day, last)).slice(-2);
  };
  /* Gajian berikutnya: sesudah hari ini. Pada hari gajian, bulan depan. */
  I.nextPayday = function (today, day) {
    const start = A.startOfMonth(today);
    const here = payDate(start, day);
    return here > today ? here : payDate(A.addMonths(start, 1), day);
  };

  I.safeToSpend = function (data, today) {
    const R = window.ArusReminder;
    const settings = data.settings;
    const safe = settings.safe || {};
    const picks = safe.picks || {};
    const payday = safe.payday || 25;
    const main = A.mainCurrency();
    const next = I.nextPayday(today, payday);
    const until = A.addDays(next, -1);
    const candidates = A.accountList(settings).filter((a) => a.active && A.isMoneyAccount(a.id) && !I.isCredit(a))
      .map((a) => ({ account: a, on: picks[a.id] === undefined ? READY.includes(a.kind) : !!picks[a.id], balance: a.opening === null ? null : I.balanceOf(data.transactions, a) }));
    const counted = candidates.filter((c) => c.on && c.balance !== null);
    const unset = candidates.filter((c) => c.on && c.balance === null);
    const sum = A.estimate(counted.map((c) => ({ currency: c.account.currency, amount: c.balance })), main);
    const missing = new Set(sum.missing);
    const ids = new Set(candidates.filter((c) => c.on).map((c) => c.account.id));
    const bills = [];
    let noCost = 0;
    for (const r of R.rolled(data.reminders, today)) {
      if (!R.isOpen(r) || !A.isDate(r.dueDate) || R.scopeOf(r) === 'aset') continue;
      /* Autodebit dari kartu kredit atau sumber yang tidak dihitung tidak
         mengurangi uang yang sedang dihitung. */
      if (r.autoDebit && r.debitAccount && !ids.has(r.debitAccount)) continue;
      const dates = R.occurrences(r, today, until).map((x) => ({ date: x.date, late: false }));
      if (r.dueDate < today) dates.unshift({ date: r.dueDate, late: true });
      if (!dates.length) continue;
      if (!(r.estCost > 0)) { noCost++; continue; }
      const amount = A.convert(r.estCost, A.currencyOf(r), main);
      if (amount === null) { missing.add(A.currencyOf(r)); continue; }
      dates.forEach((d) => bills.push({ r: r, date: d.date, late: d.late, amount: amount }));
    }
    bills.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const billTotal = A.cents(A.sum(bills, (b) => b.amount));
    const days = A.daysBetween(today, next);
    const left = A.cents(sum.value - billTotal);
    return {
      currency: main, payday: payday, next: next, days: days, balance: sum.value, bills: bills, billTotal: billTotal,
      left: left, perDay: left > 0 ? Math.floor(left / days) : 0, candidates: candidates, counted: counted, unset: unset,
      noCost: noCost, missing: Array.from(missing), ready: counted.length > 0
    };
  };

  I.budgetStatus = function (data, today, code) {
    const budgets = data.settings.budgets || {};
    const range = { start: A.startOfMonth(today), end: A.endOfMonth(today) };
    const spent = new Map(I.summarize(I.inCurrency(data.transactions, code), range).categories.map((c) => [c.id, c.amount]));
    return Object.keys(budgets).filter((id) => budgets[id].currency === code && budgets[id].amount > 0).map((id) => {
      const amount = budgets[id].amount;
      const used = spent.get(id) || 0;
      const ratio = used / amount;
      return { id: id, amount: amount, spent: used, ratio: ratio, level: Math.round(used * 100) >= Math.round(amount * 100) ? 100 : ratio >= 0.8 ? 80 : 0 };
    }).sort((a, b) => b.ratio - a.ratio);
  };
  I.percent = (ratio) => Math.floor(ratio * 100 + 1e-9);

  function save(patch) {
    if (A.serverTooOld(A.store.data.version, A.SERVER_BUDGET)) {
      A.ui.toast(A.t('budget.oldServer'), 'error', 6000);
      return false;
    }
    A.store.enqueue({ type: 'settings', patch: patch });
    return true;
  }

  /* Lembar yang isinya ikut berubah saat sensor dibuka atau ditutup. */
  function liveSheet(options, body, draw) {
    const redraw = () => draw();
    document.addEventListener('arus-privacy', redraw);
    draw();
    return A.ui.sheet(Object.assign({ headExtra: A.eyeButton(), body: body, onClose: () => document.removeEventListener('arus-privacy', redraw) }, options));
  }

  /* ---------- Sisa aman dibelanjakan ---------- */
  const dayLabel = (date) => A.fmtDate(date, { day: 'numeric', month: 'short' });

  A.safeCard = function () {
    const t = A.t;
    const s = I.safeToSpend(A.store.data, A.today());
    if (!s.ready) return null;
    const short = s.left < 0;
    return el('button', { type: 'button', class: 'safe-card' + (short ? ' short' : ''), onclick: A.openSafeSheet },
      el('span', { class: 'safe-label' }, t(short ? 'safe.shortTitle' : 'safe.title'), el('span', { class: 'safe-more' }, t('safe.detail'))),
      el('strong', { class: 'safe-amount' }, A.money(short ? -s.left : s.perDay, s.currency), short ? null : el('small', null, t('safe.perDay'))),
      el('span', { class: 'safe-sub' }, short ? t('safe.shortSub', { date: dayLabel(s.next) })
        : t('safe.sub', { amount: A.money(s.left, s.currency), date: dayLabel(s.next), n: s.days })));
  };

  A.openSafeSheet = function () {
    const t = A.t;
    const body = el('div', { class: 'safe-body' });
    const row = (label, value, cls) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', { class: cls || null }, value));
    const draw = () => {
      const s = I.safeToSpend(A.store.data, A.today());
      const money = (n) => A.money(n, s.currency);
      const select = el('select', { class: 'safe-payday' }, Array.from({ length: 31 }, (x, i) => el('option', { value: String(i + 1) }, String(i + 1))));
      select.value = String(s.payday);
      select.addEventListener('change', () => { save({ safe: { payday: Number(select.value) } }); draw(); });
      body.replaceChildren(...[
        el('dl', { class: 'insights flat' },
          row(t('safe.balance'), money(s.balance)),
          row(t('safe.bills', { date: dayLabel(s.next) }), '−' + money(s.billTotal)),
          row(t('safe.left'), money(s.left), s.left < 0 ? 'bad' : 'good'),
          row(t('safe.perDayRow', { n: s.days }), money(s.perDay))),
        s.missing.length ? el('p', { class: 'notice warn' }, t('cur.noRateFor', { codes: s.missing.join(', ') })) : null,
        el('h3', null, t('safe.billList')),
        s.bills.length ? el('ul', { class: 'list safe-bills' }, s.bills.map((b) => el('li', null,
          el('span', null, el('strong', null, b.r.title), el('small', { class: b.late ? 'bad' : null }, (b.late ? t('safe.late') + ' ' : '') + dayLabel(b.date))),
          el('span', null, money(b.amount))))) : el('p', { class: 'field-hint' }, t('safe.noBills')),
        s.noCost ? el('p', { class: 'field-hint' }, t('safe.noCost', { n: s.noCost })) : null,
        A.ui.field(t('safe.payday'), select, t('safe.paydayHint')),
        el('h3', null, t('safe.sources')),
        el('div', { class: 'group-card safe-sources' }, s.candidates.map((c) => A.ui.toggle(c.account.name,
          c.balance === null ? t('safe.unset') : A.money(c.balance, c.account.currency), c.on,
          (on) => { save({ safe: { pick: { id: c.account.id, on: on } } }); draw(); })))
      ].filter(Boolean));
    };
    liveSheet({ title: t('safe.title'), className: 'sheet-form sheet-safe' }, [body], draw);
  };

  /* ---------- Anggaran per kategori ---------- */
  function budgetRow(b, code, onSelect) {
    const info = A.categoryInfo(b.id, 'pengeluaran', A.store.data.settings);
    const fill = el('span', { class: 'budget-fill' });
    fill.style.width = Math.min(100, b.ratio * 100) + '%';
    const rest = A.cents(b.amount - b.spent);
    return el('li', null, el('button', { type: 'button', class: 'budget-row level-' + b.level, dataset: { category: b.id }, onclick: () => onSelect(b.id) },
      el('span', { class: 'budget-line' }, el('span', { class: 'budget-name' }, A.icon(info.icon), info.name), el('strong', null, I.percent(b.ratio) + '%')),
      el('span', { class: 'budget-track' }, fill),
      el('span', { class: 'budget-line budget-sub' }, el('span', null, A.t('budget.of', { spent: A.money(b.spent, code), amount: A.money(b.amount, code) })),
        el('span', null, A.t(rest < 0 ? 'budget.over' : 'budget.rest', { amount: A.money(Math.abs(rest), code) })))));
  }

  A.budgetSection = function (code) {
    const t = A.t;
    const today = A.today();
    const list = I.budgetStatus(A.store.data, today, code);
    const range = { start: A.startOfMonth(today), end: A.endOfMonth(today) };
    const open = (id) => A.showHistory({ category: id, currency: A.isMultiCurrency() ? code : '', from: range.start, to: range.end });
    return A.section(t('budget.title', { month: A.fmtDate(range.start, { month: 'long' }) }),
      list.length ? A.linkButton(t('budget.edit'), A.openBudgetSheet) : null,
      list.length ? el('ul', { class: 'budgets' }, list.map((b) => budgetRow(b, code, open)))
        : [el('p', { class: 'muted' }, t('budget.empty')), el('button', { type: 'button', class: 'btn btn-secondary btn-block budget-set', onclick: A.openBudgetSheet }, t('budget.set'))]);
  };

  /* Beranda: hanya muncul bila ada anggaran yang hampir atau sudah habis. */
  A.budgetNotice = function () {
    const t = A.t;
    const hot = I.budgetStatus(A.store.data, A.today(), A.mainCurrency()).filter((b) => b.level);
    if (!hot.length) return null;
    const info = A.categoryInfo(hot[0].id, 'pengeluaran', A.store.data.settings);
    return el('button', { type: 'button', class: 'notice warn budget-notice', onclick: A.showBudgets },
      el('span', null, hot.length > 1 ? t('budget.noticeMany', { n: hot.length }) : t(hot[0].level === 100 ? 'budget.noticeFull' : 'budget.notice', { name: info.name, pct: I.percent(hot[0].ratio) })),
      el('strong', null, t('budget.see')));
  };

  A.budgetView = function () {
    Object.assign(A.prefs, { chartTab: 'dana', period: 'month' });
    A.savePrefs();
  };
  A.showBudgets = function () {
    A.budgetView();
    A.go('grafik');
  };

  A.openBudgetSheet = function () {
    const t = A.t;
    const data = A.store.data;
    const code = A.mainCurrency();
    const today = A.today();
    const range = { start: A.startOfMonth(today), end: A.endOfMonth(today) };
    const spent = new Map(I.summarize(I.inCurrency(data.transactions, code), range).categories.map((c) => [c.id, c.amount]));
    const current = (id) => {
      const b = (data.settings.budgets || {})[id];
      return b && b.currency === code ? b.amount : null;
    };
    const fields = A.categoryList('pengeluaran', data.settings).map((c) => {
      const input = A.ui.moneyInput(current(c.id), { class: 'budget-input', 'aria-label': t('budget.for', { name: c.name }), dataset: { category: c.id } });
      return { id: c.id, name: c.name, icon: c.icon, input: input };
    });
    const body = el('div', { class: 'budget-edit' });
    const draw = () => {
      body.replaceChildren(...fields.map((f) => el('label', { class: 'budget-field' },
        el('span', { class: 'budget-name' }, A.icon(f.icon), el('span', null, f.name, el('small', null, t('budget.spent', { amount: A.money(spent.get(f.id) || 0, code) })))),
        el('span', { class: 'money-input' }, el('span', { class: 'budget-code' }, code), f.input))));
    };
    let sheet = null;
    sheet = liveSheet({
      title: t('budget.set'), className: 'sheet-form sheet-budget',
      footer: [el('button', {
        type: 'button', class: 'btn btn-primary btn-block budget-save', onclick: () => {
          const changed = fields.map((f) => ({ id: f.id, amount: f.input.amount() || 0 })).filter((x) => x.amount !== (current(x.id) || 0));
          for (const x of changed) if (!save({ budget: { id: x.id, amount: x.amount, currency: code } })) return;
          sheet.close();
          if (changed.length) A.ui.toast(t('budget.saved'), 'success');
          A.refresh();
        }
      }, t('common.save'))]
    }, [el('p', { class: 'field-hint' }, t('budget.hint')), body], draw);
  };
})();
