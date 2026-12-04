/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : insights.js
 * Fungsi : Perhitungan ringkasan, insight, dan data grafik.
 * Aturan : Biaya admin/lain selalu dihitung sebagai pengeluaran,
 *          termasuk biaya pada pemasukan dan pindah dana.
 *          Saldo sumber dana = saldo yang kamu isi, ditambah transaksi
 *          yang dicatat sesudahnya.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const I = (A.insights = {});

  I.expenseOf = (t) => (t.type === 'pengeluaran' ? t.amount : 0) + (t.fee || 0);
  I.incomeOf = (t) => (t.type === 'pemasukan' ? t.amount : 0);
  I.inRange = (t, r) => t.date >= r.start && t.date <= r.end;

  I.range = function (period, today, custom) {
    if (period === 'today') return { start: today, end: today };
    if (period === 'week') {
      const start = A.startOfWeek(today);
      return { start: start, end: A.addDays(start, 6) };
    }
    if (period === 'custom' && custom && A.isDate(custom.from) && A.isDate(custom.to)) {
      return custom.from <= custom.to ? { start: custom.from, end: custom.to } : { start: custom.to, end: custom.from };
    }
    return { start: A.startOfMonth(today), end: A.endOfMonth(today) };
  };

  /* Periode pembanding dengan lama yang sama, supaya adil. */
  I.previousRange = function (period, today, custom) {
    const r = I.range(period, today, custom);
    if (period === 'today') return { start: A.addDays(today, -1), end: A.addDays(today, -1) };
    if (period === 'week') return { start: A.addDays(r.start, -7), end: A.addDays(today, -7) };
    if (period === 'custom') {
      const length = A.daysBetween(r.start, r.end) + 1;
      return { start: A.addDays(r.start, -length), end: A.addDays(r.start, -1) };
    }
    const start = A.addMonths(r.start, -1);
    const sameDay = A.addDays(start, A.daysBetween(r.start, today));
    const end = A.endOfMonth(start);
    return { start: start, end: sameDay < end ? sameDay : end };
  };

  I.summarize = function (transactions, range) {
    const list = transactions.filter((t) => I.inRange(t, range));
    const byCategory = new Map();
    const add = (id, amount) => byCategory.set(id, (byCategory.get(id) || 0) + amount);
    let income = 0, expense = 0, fees = 0, largest = null;
    for (const t of list) {
      income += I.incomeOf(t);
      expense += I.expenseOf(t);
      fees += t.fee || 0;
      if (t.type === 'pengeluaran') {
        add(t.category, t.amount);
        if (!largest || t.amount > largest.amount) largest = t;
      }
      if (t.fee > 0) add('biaya', t.fee);
    }
    const categories = Array.from(byCategory, ([id, amount]) => ({ id: id, amount: amount, share: expense ? amount / expense : 0 }))
      .sort((a, b) => b.amount - a.amount);
    return { count: list.length, income: income, expense: expense, fees: fees, net: income - expense, categories: categories, largest: largest };
  };

  I.insights = function (transactions, period, today, custom) {
    const range = I.range(period, today, custom);
    const current = I.summarize(transactions, range);
    const previous = I.summarize(transactions, I.previousRange(period, today, custom));
    const last = range.end < today ? range.end : today;
    const days = range.start > today ? 0 : A.daysBetween(range.start, last) + 1;
    let projection = null;
    if (period === 'month' && current.expense > 0 && days >= 3) {
      const length = A.daysBetween(range.start, range.end) + 1;
      if (days < length) projection = Math.round(current.expense / days * length);
    }
    return {
      range: range,
      current: current,
      previous: previous,
      days: days,
      averageDaily: days ? Math.round(current.expense / days) : 0,
      change: previous.expense > 0 ? (current.expense - previous.expense) / previous.expense : null,
      projection: projection
    };
  };

  /* Rata-rata pengeluaran dari bulan penuh sebelum bulan berjalan. Bulan
     pertama hanya dihitung bila pencatatan dimulai di awal bulan, dan
     bulan tanpa catatan sama sekali dilewati. */
  I.monthlyAverage = function (transactions, today, count) {
    const thisMonth = A.startOfMonth(today);
    const first = transactions.reduce((min, t) => (!min || t.date < min ? t.date : min), '');
    const series = I.monthSeries(transactions, today, (count || 6) + 1);
    const recorded = new Set(transactions.map((t) => t.date.slice(0, 7)));
    const current = series[series.length - 1].expense;
    const months = series.filter((m) => m.start < thisMonth && recorded.has(m.key) && (m.start >= first || (m.key === first.slice(0, 7) && Number(first.slice(8)) <= 5)));
    const average = months.length ? Math.round(A.sum(months, (m) => m.expense) / months.length) : null;
    const ranked = months.slice().sort((a, b) => b.expense - a.expense);
    return {
      average: average,
      months: months,
      current: current,
      ratio: average ? current / average : null,
      highest: ranked[0] || null,
      lowest: ranked[ranked.length - 1] || null
    };
  };

  I.dailySeries = function (transactions, range, today) {
    let end = range.end < today ? range.end : today;
    if (end < range.start) end = range.start;
    let start = range.start;
    if (A.daysBetween(start, end) < 6) start = A.addDays(end, -6);
    if (A.daysBetween(start, end) > 61) start = A.addDays(end, -61);
    const out = [];
    for (let d = start; d <= end; d = A.addDays(d, 1)) out.push({ key: d, start: d, end: d, income: 0, expense: 0 });
    return fill(transactions, out, (t) => t.date);
  };

  I.monthSeries = function (transactions, endDate, count) {
    const out = [];
    const last = A.startOfMonth(endDate);
    for (let i = count - 1; i >= 0; i--) {
      const start = A.addMonths(last, -i);
      out.push({ key: start.slice(0, 7), start: start, end: A.endOfMonth(start), income: 0, expense: 0 });
    }
    return fill(transactions, out, (t) => t.date.slice(0, 7));
  };

  function fill(transactions, buckets, keyOf) {
    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const t of transactions) {
      const b = map.get(keyOf(t));
      if (b) {
        b.income += I.incomeOf(t);
        b.expense += I.expenseOf(t);
      }
    }
    return buckets;
  }

  /* ---------- Sumber dana ---------- */
  I.involves = (t, id) => t.account === id || (t.type === 'pindah' && t.toAccount === id);
  I.unassigned = (t) => !t.account || (t.type === 'pindah' && !t.toAccount);

  /* Dampak satu transaksi ke saldo satu sumber dana. */
  I.accountEffect = function (t, id) {
    const fee = t.fee || 0;
    if (t.type === 'pemasukan') return t.account === id ? t.amount - fee : 0;
    if (t.type === 'pengeluaran') return t.account === id ? -(t.amount + fee) : 0;
    return (t.account === id ? -(t.amount + fee) : 0) + (t.toAccount === id ? t.amount : 0);
  };

  /* Transaksi sebelum saldo diisi sudah termasuk di angka yang diisi. */
  I.afterOpening = (t, account) => account.opening === null || t.date > account.openingDate ||
    (t.date === account.openingDate && (t.createdAt || '') > account.openingAt);

  I.balanceOf = (transactions, account) => transactions.reduce(
    (total, t) => (I.afterOpening(t, account) ? total + I.accountEffect(t, account.id) : total), account.opening || 0);

  I.totalBalance = (transactions, accounts) => A.sum(accounts.filter((a) => A.isMoneyAccount(a.id)), (a) => I.balanceOf(transactions, a));
  I.usesOwed = (transactions) => transactions.some((t) => I.involves(t, 'talangan'));

  /* Pemasukan, pengeluaran, dan pindah dana satu sumber pada satu rentang. */
  I.accountFlow = function (transactions, id, range) {
    const list = transactions.filter((t) => I.inRange(t, range));
    const own = list.filter((t) => t.account === id);
    const moves = list.filter((t) => t.type === 'pindah');
    return Object.assign(I.summarize(own, range), {
      transferIn: A.sum(moves.filter((t) => t.toAccount === id), (t) => t.amount),
      transferOut: A.sum(moves.filter((t) => t.account === id), (t) => t.amount)
    });
  };

  I.sortRecent = (transactions) => transactions.slice().sort((a, b) =>
    (b.date + (b.time || '') + (b.createdAt || '')).localeCompare(a.date + (a.time || '') + (a.createdAt || '')));
})();
