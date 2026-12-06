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
  /* Anggaran "lain-lain": semua kategori yang tidak punya anggaran sendiri. */
  const REST = '_sisa';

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
    /* 0: tanggal gajian tidak tentu, dihitung sampai akhir bulan. */
    const payday = safe.payday === 0 ? 0 : safe.payday || 25;
    const main = A.mainCurrency();
    const next = payday ? I.nextPayday(today, payday) : A.addMonths(A.startOfMonth(today), 1);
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
    const mine = Object.keys(budgets).filter((id) => budgets[id].currency === code && budgets[id].amount > 0);
    return mine.map((id) => {
      const amount = budgets[id].amount;
      const used = id === REST ? A.cents(A.sum(Array.from(spent).filter((x) => !mine.includes(x[0])), (x) => x[1])) : spent.get(id) || 0;
      const ratio = used / amount;
      return { id: id, amount: amount, spent: used, ratio: ratio, level: Math.round(used * 100) >= Math.round(amount * 100) ? 100 : ratio >= 0.8 ? 80 : 0 };
    }).sort((a, b) => b.ratio - a.ratio);
  };
  I.percent = (ratio) => Math.floor(ratio * 100 + 1e-9);

  /* Rencana bulanan: gaji, yang sudah dibagi, dan yang belum. */
  I.budgetPlan = function (data, today, code) {
    const saved = data.settings.income;
    const income = saved && saved.currency === code ? saved.amount : 0;
    const list = I.budgetStatus(data, today, code);
    const total = A.cents(A.sum(list, (b) => b.amount));
    return { income: income, total: total, free: A.cents(income - total), spent: A.cents(A.sum(list, (b) => b.spent)), list: list };
  };

  A.budgetInfo = (id) => (id === REST ? { icon: 'dots', name: A.t('budget.rest.name') } : A.categoryInfo(id, 'pengeluaran', A.store.data.settings));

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
      el('span', { class: 'safe-sub' }, short ? t(s.payday ? 'safe.shortSub' : 'safe.shortSubEnd', { date: dayLabel(s.next) })
        : t(s.payday ? 'safe.sub' : 'safe.subEnd', { amount: A.money(s.left, s.currency), date: dayLabel(s.next), n: s.days })));
  };

  A.openSafeSheet = function () {
    const t = A.t;
    const body = el('div', { class: 'safe-body' });
    const row = (label, value, cls) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', { class: cls || null }, value));
    const draw = () => {
      const s = I.safeToSpend(A.store.data, A.today());
      const money = (n) => A.money(n, s.currency);
      const select = el('select', { class: 'safe-payday' }, el('option', { value: '0' }, t('ob.paydayAny')), Array.from({ length: 31 }, (x, i) => el('option', { value: String(i + 1) }, String(i + 1))));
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
    const info = A.budgetInfo(b.id);
    const fill = el('span', { class: 'budget-fill' });
    fill.style.width = Math.min(100, b.ratio * 100) + '%';
    const rest = A.cents(b.amount - b.spent);
    return el('li', null, el('button', { type: 'button', class: 'budget-row level-' + b.level, dataset: { category: b.id }, onclick: () => onSelect(b.id) },
      el('span', { class: 'budget-line' }, el('span', { class: 'budget-name' }, A.icon(info.icon), info.name),
        el('span', { class: 'budget-state' }, b.level ? el('span', { class: 'budget-flag' }, A.t(rest < 0 ? 'budget.flagOver' : b.level === 100 ? 'budget.flagFull' : 'budget.flagNear')) : null, el('strong', null, I.percent(b.ratio) + '%'))),
      el('span', { class: 'budget-track' }, fill),
      el('span', { class: 'budget-line budget-sub' }, el('span', null, A.t('budget.of', { spent: A.money(b.spent, code), amount: A.money(b.amount, code) })),
        el('span', null, A.t(rest < 0 ? 'budget.over' : 'budget.rest', { amount: A.money(Math.abs(rest), code) })))));
  }

  function planBox(plan, code) {
    const row = (label, value, cls) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', { class: cls || null }, value));
    return el('dl', { class: 'insights flat budget-plan' },
      row(A.t('budget.income'), A.money(plan.income, code)),
      row(A.t('budget.total'), A.money(plan.total, code) + ' (' + I.percent(plan.total / plan.income) + '%)'),
      row(A.t(plan.free < 0 ? 'budget.tooMuch' : 'budget.free'), A.money(Math.abs(plan.free), code), plan.free < 0 ? 'bad' : 'good'),
      row(A.t('budget.used'), A.money(plan.spent, code)));
  }

  A.budgetSection = function (code) {
    const t = A.t;
    const today = A.today();
    const plan = I.budgetPlan(A.store.data, today, code);
    const list = plan.list;
    const range = { start: A.startOfMonth(today), end: A.endOfMonth(today) };
    const open = (id) => A.showHistory(Object.assign({ currency: A.isMultiCurrency() ? code : '', from: range.start, to: range.end }, id === REST ? { type: 'pengeluaran' } : { category: id }));
    const title = t('budget.title', { month: A.fmtDate(range.start, { month: 'long' }) });
    const head = el('div', { class: 'section-head' }, el('h2', null, title), list.length ? A.linkButton(t('budget.edit'), A.openBudgetSheet) : null);
    if (!list.length) return el('section', { class: 'section' }, head, el('p', { class: 'muted' }, t('budget.empty')),
      el('button', { type: 'button', class: 'btn btn-secondary btn-block budget-set', onclick: A.openBudgetSheet }, t('budget.set')));
    /* Judul dan tabel selalu tampak; hanya daftar kategori yang dilipat (awalnya tertutup). */
    const folds = () => (A.prefs.folds = A.prefs.folds || {});
    const body = el('div', { class: 'budget-fold' + (folds().budget === 0 ? ' open' : '') },
      el('div', { class: 'budget-fold-in' }, el('ul', { class: 'budgets' }, list.map((b) => budgetRow(b, code, open)))));
    const toggle = el('button', { type: 'button', class: 'text-btn budget-all', 'aria-expanded': body.classList.contains('open') ? 'true' : 'false' });
    const label = () => { const on = body.classList.contains('open'); toggle.textContent = t(on ? 'charts.hideDetail' : 'charts.showDetail'); toggle.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    toggle.addEventListener('click', () => { body.classList.toggle('open'); folds().budget = body.classList.contains('open') ? 0 : 1; A.savePrefs(); label(); });
    label();
    return el('section', { class: 'section' }, head, plan.income ? planBox(plan, code) : null, toggle, body);
  };

  /* Beranda: hanya muncul bila ada anggaran yang hampir atau sudah habis. */
  A.budgetNotice = function () {
    const t = A.t;
    const hot = I.budgetStatus(A.store.data, A.today(), A.mainCurrency()).filter((b) => b.level);
    if (!hot.length) return null;
    const info = A.budgetInfo(hot[0].id);
    return el('button', { type: 'button', class: 'attn-row budget-notice', onclick: A.showBudgets },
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
    const savedIncome = data.settings.income && data.settings.income.currency === code ? data.settings.income.amount : 0;
    const income = A.ui.moneyInput(savedIncome || null, { class: 'budget-income', 'aria-label': t('budget.income') });
    const fieldOf = (c) => {
      const input = A.ui.moneyInput(current(c.id), { class: 'budget-input', 'aria-label': t('budget.for', { name: c.name }), dataset: { category: c.id } });
      input.addEventListener('input', () => sum());
      return { id: c.id, name: c.name, icon: c.icon, input: input, share: el('small', { class: 'budget-share' }) };
    };
    const rest = Object.assign({ id: REST }, A.budgetInfo(REST));
    const fields = A.categoryList('pengeluaran', data.settings).concat(rest).map(fieldOf);
    const body = el('div', { class: 'budget-edit' });
    const summary = el('div', { class: 'budget-summary', 'aria-live': 'polite' });
    /* Dihitung dari isian, jadi berubah selagi diketik. */
    function sum() {
      const pay = income.amount() || 0;
      const total = A.cents(A.sum(fields, (f) => f.input.amount() || 0));
      const free = A.cents(pay - total);
      summary.className = 'budget-summary' + (pay && free < 0 ? ' short' : '');
      summary.replaceChildren(el('span', null, t('budget.total') + ' ' + A.money(total, code)),
        pay ? el('strong', null, t(free < 0 ? 'budget.tooMuch' : 'budget.free') + ' ' + A.money(Math.abs(free), code)) : el('small', null, t('budget.noIncome')));
      fields.forEach((f) => {
        const value = f.input.amount() || 0;
        f.share.textContent = pay && value ? t('budget.share', { pct: Math.round(value / pay * 100) }) : '';
      });
    }
    income.addEventListener('input', () => sum());

    /* Kategori baru (mis. "Mobil") bisa dibuat tanpa meninggalkan lembar ini. */
    const adder = el('div', { class: 'budget-add' });
    const drawAdder = () => {
      const own = A.store.data.settings.customCategories;
      if (own.filter((c) => c.type === 'pengeluaran').length >= A.CUSTOM_LIMIT.pengeluaran) return adder.replaceChildren();
      const name = el('input', { type: 'text', maxlength: '18', class: 'budget-new', placeholder: t('budget.newPh'), 'aria-label': t('budget.newPh') });
      const add = () => {
        const value = name.value.trim();
        if (!value || A.categoryList('pengeluaran', A.store.data.settings).some((c) => c.name.toLowerCase() === value.toLowerCase())) {
          A.ui.toast(t(value ? 'choice.dupe' : 'choice.err'), 'error');
          return A.ui.shake(name);
        }
        const id = 'c_' + A.uid().replace(/[^a-z0-9]/g, '').slice(0, 12);
        if (!save({ customCategories: A.store.data.settings.customCategories.concat({ id: id, name: value, type: 'pengeluaran' }) })) return;
        fields.splice(fields.length - 1, 0, fieldOf({ id: id, name: value, icon: 'tag' }));
        draw();
        fields[fields.length - 2].input.focus();
      };
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      adder.replaceChildren(name, el('button', { type: 'button', class: 'btn btn-secondary budget-new-add', onclick: add }, t('common.add')));
    };
    const draw = () => {
      body.replaceChildren(...fields.map((f) => el('label', { class: 'budget-field' },
        el('span', { class: 'budget-name' }, A.icon(f.icon), el('span', null, f.name,
          el('small', null, f.id === REST ? t('budget.rest.hint') : t('budget.spent', { amount: A.money(spent.get(f.id) || 0, code) })))),
        el('span', { class: 'money-input' }, el('span', { class: 'budget-code' }, code), f.input), f.share)));
      drawAdder();
      sum();
    };
    let sheet = null;
    sheet = liveSheet({
      title: t('budget.set'), className: 'sheet-form sheet-budget',
      footer: [summary, el('button', {
        type: 'button', class: 'btn btn-primary btn-block budget-save', onclick: () => {
          const changed = fields.map((f) => ({ id: f.id, amount: f.input.amount() || 0 })).filter((x) => x.amount !== (current(x.id) || 0));
          const pay = income.amount() || 0;
          if (pay !== savedIncome && !save({ income: { amount: pay, currency: code } })) return;
          for (const x of changed) if (!save({ budget: { id: x.id, amount: x.amount, currency: code } })) return;
          sheet.close();
          if (changed.length || pay !== savedIncome) A.ui.toast(t('budget.saved'), 'success');
          A.refresh();
        }
      }, t('common.save'))]
    }, [el('div', { class: 'budget-field' }, el('span', { class: 'budget-name' }, A.icon('wallet'), el('span', null, t('budget.income'), el('small', null, t('budget.incomeHint')))),
      el('span', { class: 'money-input' }, el('span', { class: 'budget-code' }, code), income)),
    el('p', { class: 'field-hint' }, t('budget.hint')), body, adder], draw);
  };
})();
