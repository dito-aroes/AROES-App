/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : insights.js
 * Fungsi : Perhitungan ringkasan, insight, dan data grafik.
 * Aturan : Biaya admin/lain selalu dihitung sebagai pengeluaran,
 *          termasuk biaya pada pemasukan dan pindah dana.
 *          Saldo sumber dana = saldo yang kamu isi, ditambah transaksi
 *          yang dicatat sesudahnya.
 *          Mata uang tidak pernah dijumlahkan campur: ringkasan dihitung
 *          per mata uang, gabungannya hanya perkiraan (lihat kurs.js).
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const I = (A.insights = {});

  I.expenseOf = (t) => A.cents((t.type === 'pengeluaran' ? t.amount : 0) + (t.fee || 0));
  I.incomeOf = (t) => (t.type === 'pemasukan' ? t.amount : 0);
  /* Bagian yang benar-benar biaya admin/lain: kolom biayanya, ditambah
     seluruh nilai bila pengeluarannya sendiri berkategori Biaya. */
  I.feeOf = (t) => A.cents((t.fee || 0) + (t.type === 'pengeluaran' && t.category === 'biaya' ? t.amount : 0));
  I.inRange = (t, r) => t.date >= r.start && t.date <= r.end;
  I.inCurrency = (transactions, code) => transactions.filter((t) => A.currencyOf(t) === code);
  /* Pindah dana beda mata uang: yang diterima tujuan dicatat tersendiri. */
  I.received = (t) => (t.toAmount > 0 ? t.toAmount : t.amount);
  I.receivedCurrency = (t) => (t.toAmount > 0 && t.toCurrency ? t.toCurrency : A.currencyOf(t));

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
      fees += I.feeOf(t);
      if (t.type === 'pengeluaran') {
        add(t.category, t.amount);
        if (!largest || t.amount > largest.amount) largest = t;
      }
      if (t.fee > 0) add('biaya', t.fee);
    }
    income = A.cents(income);
    expense = A.cents(expense);
    const categories = Array.from(byCategory, ([id, amount]) => ({ id: id, amount: A.cents(amount), share: expense ? amount / expense : 0 }))
      .sort((a, b) => b.amount - a.amount);
    return { count: list.length, income: income, expense: expense, fees: A.cents(fees), net: A.cents(income - expense), categories: categories, largest: largest };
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
        b.income = A.cents(b.income + I.incomeOf(t));
        b.expense = A.cents(b.expense + I.expenseOf(t));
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
    if (t.type === 'pemasukan') return t.account === id ? A.cents(t.amount - fee) : 0;
    if (t.type === 'pengeluaran') return t.account === id ? -A.cents(t.amount + fee) : 0;
    return A.cents((t.account === id ? -(t.amount + fee) : 0) + (t.toAccount === id ? I.received(t) : 0));
  };

  /* Transaksi sebelum saldo diisi sudah termasuk di angka yang diisi. */
  I.afterOpening = (t, account) => account.opening === null || t.date > account.openingDate ||
    (t.date === account.openingDate && (t.createdAt || '') > account.openingAt);

  I.balanceOf = (transactions, account) => A.cents(transactions.reduce(
    (total, t) => (I.afterOpening(t, account) ? total + I.accountEffect(t, account.id) : total), account.opening || 0));

  /* Kartu kredit dan paylater: yang tercatat di sana utang, bukan uangmu,
     jadi tidak ikut total saldo. */
  I.isCredit = (a) => !!a && a.kind === 'kartu';
  I.holds = (a) => A.isMoneyAccount(a.id) && !I.isCredit(a);

  I.totalBalance = (transactions, accounts, code) => A.cents(A.sum(
    accounts.filter((a) => I.holds(a) && A.currencyOf(a) === (code || A.BASE)), (a) => I.balanceOf(transactions, a)));
  /* Total per mata uang: [{ currency, balance }], urut seperti daftar mata uang. */
  I.balances = (transactions, accounts) => {
    const codes = new Set(accounts.filter(I.holds).map(A.currencyOf));
    return A.CODES.filter((c) => codes.has(c)).map((c) => ({ currency: c, balance: I.totalBalance(transactions, accounts, c) }));
  };

  /* Limit sementara berlaku dari tanggal mulai sampai tanggal akhir; sesudahnya kembali ke limit biasa. */
  A.tempLimitActive = (account, day) => {
    const today = day || A.today();
    return typeof account.tempLimit === 'number' && account.tempLimit > 0 && !!account.tempFrom && !!account.tempTo
      && account.tempFrom <= today && today <= account.tempTo;
  };
  A.effectiveLimit = (account, day) => {
    if (A.tempLimitActive(account, day)) return account.tempLimit;
    return typeof account.limit === 'number' ? account.limit : null;
  };

  /* Limit satu kartu: saldo minusnya adalah limit yang terpakai. */
  I.credit = function (transactions, account) {
    const balance = I.balanceOf(transactions, account);
    const used = A.cents(Math.max(0, -balance));
    const limit = A.effectiveLimit(account);
    const temp = A.tempLimitActive(account);
    return {
      limit: limit, temp: temp, tempTo: temp ? account.tempTo : '', baseLimit: typeof account.limit === 'number' ? account.limit : null, used: used, extra: A.cents(Math.max(0, balance)),
      remaining: limit === null ? null : A.cents(Math.max(0, limit - used)),
      over: limit === null ? 0 : A.cents(Math.max(0, used - limit)),
      ratio: limit === null ? 0 : limit > 0 ? Math.min(1, used / limit) : used ? 1 : 0
    };
  };
  /* Tagihan semua kartu per mata uang; "remaining" hanya dari kartu berlimit. */
  I.credits = function (transactions, accounts) {
    const cards = accounts.filter(I.isCredit);
    return A.CODES.filter((c) => cards.some((a) => A.currencyOf(a) === c)).map((c) => {
      const own = cards.filter((a) => A.currencyOf(a) === c).map((a) => I.credit(transactions, a));
      const limited = own.filter((x) => x.limit !== null);
      return {
        currency: c, count: own.length, used: A.cents(A.sum(own, (x) => x.used)),
        remaining: limited.length ? A.cents(A.sum(limited, (x) => x.remaining)) : null
      };
    });
  };

  /* Talangan teman mengikuti mata uang tiap catatan. Saldo yang pernah diisi
     langsung dianggap IDR. */
  I.owed = (transactions, talangan) => {
    const list = transactions.filter((t) => I.involves(t, 'talangan'));
    const codes = new Set(list.map(A.currencyOf));
    if (talangan.opening) codes.add(A.BASE);
    return A.CODES.filter((c) => codes.has(c)).map((c) => ({
      currency: c,
      balance: I.balanceOf(I.inCurrency(list, c), c === A.BASE ? talangan : Object.assign({}, talangan, { opening: null }))
    }));
  };
  I.usesOwed = (transactions) => transactions.some((t) => I.involves(t, 'talangan'));

  /* Pemasukan, pengeluaran, dan pindah dana satu sumber pada satu rentang. */
  I.accountFlow = function (transactions, id, range) {
    const list = transactions.filter((t) => I.inRange(t, range));
    const own = list.filter((t) => t.account === id);
    const moves = list.filter((t) => t.type === 'pindah');
    return Object.assign(I.summarize(own, range), {
      transferIn: A.cents(A.sum(moves.filter((t) => t.toAccount === id), I.received)),
      transferOut: A.cents(A.sum(moves.filter((t) => t.account === id), (t) => t.amount))
    });
  };

  /* Mengganti mata uang satu sumber dana: angkanya tetap, hanya kodenya yang
     berganti (server melakukan hal yang sama). Sisi lain pindah dana tidak
     ikut berubah; talangan dan sisi yang kosong mengikuti. */
  I.relabel = (transactions, id, code) => transactions.map((t) => {
    if (!I.involves(t, id)) return t;
    if (t.type !== 'pindah') return Object.assign({}, t, { currency: code });
    const own = (side) => !!side && side !== 'talangan';
    const got = I.received(t);
    let from = A.currencyOf(t);
    let to = I.receivedCurrency(t);
    if (t.account === id) {
      from = code;
      if (!own(t.toAccount) && !t.toAmount) to = code;
    } else {
      to = code;
      if (!own(t.account) && !t.toAmount) from = code;
    }
    if (t.toAccount === 'talangan') to = from;
    const separate = to !== from || got !== t.amount;
    return Object.assign({}, t, { currency: from, toAmount: separate ? got : 0, toCurrency: separate ? to : '' });
  });

  I.sortRecent = (transactions) => transactions.slice().sort((a, b) =>
    (b.date + (b.time || '') + (b.createdAt || '')).localeCompare(a.date + (a.time || '') + (a.createdAt || '')));
})();
