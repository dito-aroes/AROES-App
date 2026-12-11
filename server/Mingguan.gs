/* =====================================================================
 * AROES - SERVER
 * File   : Mingguan.gs
 * Fungsi : Ringkasan mingguan setiap Minggu mulai pukul 19.00 (jam di HP):
 *          skor 0-100, angka minggu itu, paling banyak 3 saran dari 3 bidang
 *          berbeda, dan satu kartu target.
 * Aturan : Dihitung di akun Google-mu sendiri, tanpa layanan AI luar. Yang
 *          disimpan hanya kode aturan dan angka; kalimatnya disusun di HP,
 *          jadi nominal ikut sensor aplikasi. Notifikasi tanpa nominal.
 * ===================================================================== */

const WEEK_HOUR = '19:00';
const WEEK_KEEP = 4;
/* Kurang dari ini dalam seminggu: hanya diajak mencatat. */
const WEEK_MIN_TX = 3;
const WEEK_PRIORITY = { urgent: 4, watch: 3, tidy: 2, praise: 1 };

function weeklyState_() {
  let saved = {};
  try { saved = JSON.parse(prop_('MINGGUAN') || '{}') || {}; } catch (e) { saved = {}; }
  return { list: Array.isArray(saved.list) ? saved.list : [], said: saved.said || {} };
}

/* Untuk aplikasi: ringkasan terbaru di urutan pertama. */
function publicWeekly_() { return weeklyState_().list; }

/** Dipanggil dari prosesPengingat_. Sekali per hari Minggu. */
function remindWeekly_(settings, now, zone, today, clock) {
  try {
    if (settings.notify.weekly === false || clock < WEEK_HOUR) return null;
    if (new Date(today + 'T00:00:00Z').getUTCDay() !== 0) return null;
    if (prop_('MINGGUAN_SENT') === today) return null;
    setProp_('MINGGUAN_SENT', today);
    const rows = readAll_(SHEETS.tx);
    const reminders = readAll_(SHEETS.reminders);
    /* Pemasangan yang belum pernah dipakai tidak perlu diberi tahu apa pun. */
    if (!rows.length && !reminders.length) return null;
    const state = weeklyState_();
    const week = buildWeek_(settings, today, rows, reminders, readAll_(SHEETS.reminderLog), state);
    week.at = now.toISOString();
    saveWeek_(state, week);
    inboxAppend_({ id: 'n_minggu_' + today.replace(/-/g, ''), at: week.at, kind: 'week', ref: today, detail: String(week.cards.length), due: today, read: false });
    inboxTrim_();
    pushWeekly_(week, settings);
    return week;
  } catch (err) {
    console.error(err);
    devNote_('mingguan', err.message || err);
    return null;
  }
}

function saveWeek_(state, week) {
  const list = [week].concat(state.list.filter(function (w) { return w.key !== week.key; })).slice(0, WEEK_KEEP);
  week.cards.concat(week.goal ? [week.goal] : []).forEach(function (c) { state.said[c.r] = c.v; });
  setProp_('MINGGUAN', JSON.stringify({ list: list, said: state.said }));
}

/* Tanpa nominal: aman di layar kunci. */
function pushWeekly_(week, settings) {
  try {
    if (!getSubscriptions_().length) return;
    const en = settings.lang === 'en';
    const n = week.cards.length + (week.goal ? 1 : 0);
    sendMessages_([{
      t: 'tx', title: 'AROES',
      body: week.quiet
        ? (en ? 'Your weekly summary: not much was recorded this week.' : 'Ringkasan mingguan: minggu ini catatanmu masih sedikit.')
        : (en ? 'Your weekly summary is ready. ' + n + (n === 1 ? ' short tip.' : ' short tips.') : 'Ringkasan mingguanmu sudah siap. Ada ' + n + ' saran singkat.'),
      tag: 'arus-minggu', url: './#notif/minggu/' + week.key
    }]);
  } catch (err) {
    console.error(err);
    devNote_('push', err.message || err);
  }
}

/* Pengeluaran (termasuk biaya) dalam mata uang utama; kurs yang tidak ada dilewati. */
function weekCost_(t, settings) {
  const raw = (t.type === 'pengeluaran' ? Number(t.amount) || 0 : 0) + (Number(t.fee) || 0);
  if (!raw) return 0;
  const value = convert_(raw, t.currency || 'IDR', settings.currency || 'IDR', settings);
  return value === null ? 0 : value;
}

function sumOf_(list, pick) { return cents_(list.reduce(function (s, x) { return s + pick(x); }, 0)); }

function between_(rows, from, to) { return rows.filter(function (t) { return t.date >= from && t.date <= to; }); }

function buildWeek_(settings, today, rows, reminders, log, state) {
  const main = settings.currency || 'IDR';
  const from = addInterval_(today, -6, 'hari');
  const week = between_(rows, from, today);
  const before = between_(rows, addInterval_(from, -7, 'hari'), addInterval_(from, -1, 'hari'));
  const cost = function (t) { return weekCost_(t, settings); };
  const spend = sumOf_(week, cost);
  const prevSpend = sumOf_(before, cost);
  const daily = [];
  const days = {};
  for (let i = 0; i < 7; i++) {
    const day = addInterval_(from, i, 'hari');
    daily.push(sumOf_(week.filter(function (t) { return t.date === day; }), cost));
  }
  week.forEach(function (t) { days[t.date] = true; });
  const ctx = {
    settings: settings, today: today, from: from, main: main, rows: rows, week: week, spend: spend, prevSpend: prevSpend,
    reminders: reminders, log: log, recorded: Object.keys(days).length, cost: cost,
    budgets: weekBudgets_(settings, today, rows), bills: weekReminders_(reminders, log, from, today)
  };
  const quiet = week.length < WEEK_MIN_TX;
  const previous = state.list.filter(function (w) { return w.key < today; })[0];
  const score = quiet ? null : weekScore_(ctx);
  const cards = quiet ? [{ r: 'invite', area: 'habit', tone: 'tidy', p: { n: week.length } }] : pickCards_(weekRules_(ctx));
  const goal = quiet ? null : goalCard_(ctx);
  cards.concat(goal ? [goal] : []).forEach(function (c) {
    const last = state.said[c.r];
    /* Kalimat yang sama tidak dipakai dua minggu berturut-turut. */
    c.v = last === undefined ? Math.floor(Date.parse(today + 'T00:00:00Z') / 604800000) % 3 : (Number(last) + 1) % 3;
    delete c.area;
  });
  return {
    key: today, from: from, to: today, currency: main, quiet: quiet, score: score,
    prevScore: previous && previous.score !== null && previous.score !== undefined ? previous.score : null,
    count: week.length, days: ctx.recorded, spend: spend, prevSpend: prevSpend, daily: daily, cards: cards, goal: goal
  };
}

/* Anggaran bulan berjalan: terpakai dibanding batasnya. */
function weekBudgets_(settings, today, rows) {
  const budgets = settings.budgets || {};
  const ids = Object.keys(budgets);
  if (!ids.length) return [];
  const spend = {};
  rows.forEach(function (t) {
    if (String(t.date).slice(0, 7) !== today.slice(0, 7) || t.date > today) return;
    const code = t.currency || 'IDR';
    const add = function (id, amount) { spend[id + '|' + code] = (spend[id + '|' + code] || 0) + amount; };
    if (t.type === 'pengeluaran') add(t.category, Number(t.amount) || 0);
    if (Number(t.fee) > 0) add('biaya', Number(t.fee));
  });
  return ids.map(function (id) {
    const amount = budgets[id].amount;
    const used = cents_(budgetSpent_(spend, budgets, id));
    return { id: id, amount: amount, spent: used, ratio: amount > 0 ? used / amount : 0, currency: budgets[id].currency };
  }).sort(function (a, b) { return b.ratio - a.ratio; });
}

/* Pengingat minggu itu: selesai tepat waktu, terlambat, dan masih terlewat. */
function weekReminders_(reminders, log, from, today) {
  const done = log.filter(function (x) { return x.action !== 'batal' && x.doneDate >= from && x.doneDate <= today; });
  const onTime = done.filter(function (x) { return !x.dueDate || x.doneDate <= x.dueDate; }).length;
  const overdue = reminders.filter(function (r) { return remOpen_(r) && r.status !== 'tunda' && isDate_(r.dueDate) && r.dueDate < today; })
    .sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : 1; });
  return { done: done.length, onTime: onTime, overdue: overdue, total: done.length + overdue.length };
}

function isAuto_(t) { return !!t.source && t.source !== 'manual'; }

/* Bagian yang tidak terpakai dikeluarkan, bobotnya dibagi ke yang lain. */
function weekScore_(ctx) {
  const parts = [];
  if (ctx.budgets.length) {
    const day = Number(ctx.today.slice(8));
    const pace = day / Number(addInterval_(addInterval_(ctx.today.slice(0, 8) + '01', 1, 'bulan'), -1, 'hari').slice(8));
    const total = ctx.budgets.reduce(function (s, b) {
      if (b.ratio >= 1) return s + Math.max(0, 0.4 - (b.ratio - 1));
      return s + (b.ratio <= Math.max(pace + 0.1, 0.8) ? 1 : 0.7);
    }, 0);
    parts.push([40, total / ctx.budgets.length]);
  }
  if (ctx.bills.total) parts.push([30, ctx.bills.onTime / ctx.bills.total]);
  parts.push([20, Math.min(1, ctx.recorded / 6)]);
  const auto = ctx.week.filter(isAuto_);
  if (auto.length) parts.push([10, auto.filter(function (t) { return !t.review; }).length / auto.length]);
  const weight = parts.reduce(function (s, p) { return s + p[0]; }, 0);
  return Math.round(parts.reduce(function (s, p) { return s + p[0] * p[1]; }, 0) / weight * 100);
}

/* Semua saran yang berlaku minggu ini. */
function weekRules_(ctx) {
  const out = [];
  const add = function (r, area, tone, p) { out.push({ r: r, area: area, tone: tone, p: p || {} }); };
  const s = ctx.settings;
  const today = ctx.today;
  const monthEnd = addInterval_(addInterval_(today.slice(0, 8) + '01', 1, 'bulan'), -1, 'hari');
  const daysLeft = daysBetween_(today, monthEnd);

  /* Anggaran */
  if (!ctx.budgets.length) add('bud_none', 'budget', 'tidy');
  else {
    const top = ctx.budgets[0];
    const info = { id: top.id, pct: Math.floor(top.ratio * 100), left: daysLeft, code: top.currency };
    if (top.ratio >= 1) {
      info.over = cents_(top.spent - top.amount);
      add('bud_over', 'budget', 'urgent', info);
    } else if (top.ratio >= 0.8) {
      info.perDay = Math.floor((top.amount - top.spent) / Math.max(1, daysLeft + 1));
      add('bud_near', 'budget', 'watch', info);
    } else add('bud_ok', 'budget', 'praise', { n: ctx.budgets.length, pct: info.pct, left: daysLeft });
  }

  /* Pengeluaran */
  const byCategory = {};
  ctx.week.forEach(function (t) { if (t.type === 'pengeluaran') byCategory[t.category] = (byCategory[t.category] || 0) + ctx.cost(t); });
  const biggest = Object.keys(byCategory).sort(function (a, b) { return byCategory[b] - byCategory[a]; })[0];
  if (ctx.prevSpend > 0 && ctx.spend > 0) {
    const pct = Math.round((ctx.spend - ctx.prevSpend) / ctx.prevSpend * 100);
    if (pct > 20 && biggest) add('spend_up', 'spend', 'watch', { pct: pct, id: biggest, amount: cents_(byCategory[biggest]) });
    else if (pct < -10) add('spend_down', 'spend', 'praise', { pct: -pct, amount: cents_(ctx.prevSpend - ctx.spend) });
  }
  const single = ctx.week.filter(function (t) { return t.type === 'pengeluaran'; }).map(function (t) { return { t: t, value: ctx.cost(t) }; })
    .sort(function (a, b) { return b.value - a.value; });
  if (single.length >= 4 && single[0].value >= ctx.spend * 0.4 && single[0].value >= single[Math.floor(single.length / 2)].value * 4) {
    add('spend_big', 'spend', 'watch', { id: single[0].t.category, amount: cents_(single[0].value), pct: Math.round(single[0].value / ctx.spend * 100) });
  }
  const monthFees = ctx.rows.filter(function (t) { return String(t.date).slice(0, 7) === today.slice(0, 7) && t.date <= today && Number(t.fee) > 0; });
  if (monthFees.length >= 4) {
    add('spend_fee', 'spend', 'tidy', { n: monthFees.length, amount: sumOf_(monthFees, function (t) { const v = convert_(Number(t.fee), t.currency || 'IDR', ctx.main, s); return v === null ? 0 : v; }) });
  }

  /* Pengingat */
  const late = ctx.bills.overdue;
  if (late.length) add('rem_late', 'rem', 'urgent', { name: String(late[0].title).slice(0, 60), days: daysBetween_(late[0].dueDate, today), n: late.length, id: late[0].id });
  else if (ctx.bills.done >= 1 && ctx.bills.onTime === ctx.bills.done) add('rem_ontime', 'rem', 'praise', { n: ctx.bills.done });
  const soon = addInterval_(today, 7, 'hari');
  const open = ctx.reminders.filter(function (r) { return remOpen_(r) && isDate_(r.dueDate); });
  const big = open.filter(function (r) { return r.dueDate > today && r.dueDate <= soon && r.estCost > 0; })
    .map(function (r) { return { r: r, value: convert_(r.estCost, r.currency || 'IDR', ctx.main, s) || 0 }; })
    .sort(function (a, b) { return b.value - a.value; })[0];
  /* "Besar": setidaknya sebesar rata-rata pengeluaran dua hari. */
  if (big && big.value > 0 && big.value >= averageDay_(ctx) * 2) {
    add('rem_big', 'rem', 'watch', { name: String(big.r.title).slice(0, 60), amount: big.value, days: daysBetween_(today, big.r.dueDate), id: big.r.id });
  }
  if (!ctx.reminders.some(function (r) { return remOpen_(r) && r.repeatUnit && r.repeatEvery > 0; })) add('rem_none', 'rem', 'tidy');

  /* Kebiasaan mencatat */
  const unchecked = ctx.rows.filter(function (t) { return t.review; }).length;
  if (unchecked) add('hab_review', 'habit', 'tidy', { n: unchecked });
  if (ctx.recorded <= 2) add('hab_rare', 'habit', 'watch', { n: ctx.recorded });
  else if (ctx.recorded >= 5) add('hab_diligent', 'habit', 'praise', { n: ctx.recorded });
  const stale = s.accounts.filter(function (a) {
    if (!a.active || a.noSync || a.id === 'talangan') return false;
    const last = [a.openingDate, deviceDay_(a.checkedAt)].filter(isDate_).sort().pop();
    return last && daysBetween_(last, today) > 35 && !!accountBalance_(ctx.rows, a);
  });
  if (stale.length) add('hab_stale', 'habit', 'tidy', { n: stale.length, name: accountName_(stale[0].id, s) });

  /* Arus kas */
  const safe = safeLeft_(ctx);
  if (safe && (safe.left < 0 || safe.perDay < averageDay_(ctx) * 0.5)) {
    add('flow_safe', 'flow', safe.left < 0 ? 'urgent' : 'watch', { left: safe.left, perDay: safe.perDay, days: safe.days, monthEnd: safe.monthEnd });
  }
  const month = ctx.rows.filter(function (t) { return String(t.date).slice(0, 7) === today.slice(0, 7) && t.date <= today; });
  const value = function (t) { const v = convert_(Number(t.amount) || 0, t.currency || 'IDR', ctx.main, s); return v === null ? 0 : v; };
  const received = sumOf_(month.filter(function (t) { return t.type === 'pemasukan'; }), value);
  const income = Math.max(received, s.income && s.income.amount && s.income.currency === ctx.main ? s.income.amount : 0);
  const spent = sumOf_(month, ctx.cost);
  if (income > 0 && spent > income) add('flow_over', 'flow', 'urgent', { amount: cents_(spent - income) });
  const cards = s.accounts.filter(function (a) { return a.active && isCreditAccount_(a) && effectiveLimit_(a, today_()) > 0; })
    .map(function (a) { return { a: a, ratio: -accountBalance_(ctx.rows, a) / Number(effectiveLimit_(a, today_())) }; })
    .filter(function (c) { return c.ratio >= 0.8; }).sort(function (a, b) { return b.ratio - a.ratio; });
  if (cards.length) add('flow_card', 'flow', cards[0].ratio >= 0.95 ? 'urgent' : 'watch', { name: accountName_(cards[0].a.id, s), pct: Math.floor(cards[0].ratio * 100), id: cards[0].a.id });
  return out;
}

/* Rata-rata pengeluaran per hari dalam 28 hari terakhir. */
function averageDay_(ctx) {
  if (ctx.average === undefined) ctx.average = sumOf_(between_(ctx.rows, addInterval_(ctx.today, -27, 'hari'), ctx.today), ctx.cost) / 28;
  return ctx.average;
}

/* Sisa aman sampai gajian (atau akhir bulan bila tanggalnya tidak tentu). */
function safeLeft_(ctx) {
  const s = ctx.settings;
  const picks = (s.safe && s.safe.picks) || {};
  const payday = s.safe.payday === 0 ? 0 : s.safe.payday || 25;
  const start = ctx.today.slice(0, 8) + '01';
  const on = function (monthStart) {
    const last = Number(addInterval_(addInterval_(monthStart, 1, 'bulan'), -1, 'hari').slice(8));
    return monthStart.slice(0, 8) + ('0' + Math.min(payday, last)).slice(-2);
  };
  let next = addInterval_(start, 1, 'bulan');
  if (payday) next = on(start) > ctx.today ? on(start) : on(next);
  let balance = 0;
  let counted = 0;
  const ids = {};
  s.accounts.forEach(function (a) {
    if (!a.active || a.id === 'talangan' || isCreditAccount_(a)) return;
    const ready = ACCOUNT_BUILTIN.indexOf(a.id) >= 0 || ['bank', 'ewallet', 'tunai'].indexOf(a.kind) >= 0;
    if (!(picks[a.id] === undefined ? ready : picks[a.id])) return;
    ids[a.id] = true;
    if (a.opening === null || a.opening === undefined || a.opening === '') return;
    const value = convert_(accountBalance_(ctx.rows, a), a.currency || 'IDR', ctx.main, s);
    if (value === null) return;
    balance += value;
    counted++;
  });
  if (!counted) return null;
  let bills = 0;
  ctx.reminders.forEach(function (r) {
    if (!remOpen_(r) || !isDate_(r.dueDate) || r.dueDate >= next || !(r.estCost > 0)) return;
    if (r.autoDebit && r.debitAccount && !ids[r.debitAccount]) return;
    const value = convert_(r.estCost, r.currency || 'IDR', ctx.main, s);
    if (value !== null) bills += value;
  });
  const days = Math.max(1, daysBetween_(ctx.today, next));
  const left = cents_(balance - bills);
  return { left: left, perDay: left > 0 ? Math.floor(left / days) : 0, days: days, monthEnd: !payday };
}

/* Paling banyak 3 saran dari 3 bidang berbeda; yang mendesak didahulukan, dan
 * satu pujian diikutkan bila ada yang layak. */
function pickCards_(all) {
  const sorted = all.slice().sort(function (a, b) { return WEEK_PRIORITY[b.tone] - WEEK_PRIORITY[a.tone]; });
  const chosen = [];
  const used = {};
  sorted.forEach(function (c) {
    if (chosen.length >= 3 || used[c.area]) return;
    used[c.area] = true;
    chosen.push(c);
  });
  if (chosen.length === 3 && !chosen.some(function (c) { return c.tone === 'praise'; }) && chosen[2].tone !== 'urgent') {
    delete used[chosen[2].area];
    const praise = sorted.filter(function (c) { return c.tone === 'praise' && !used[c.area]; })[0];
    if (praise) chosen[2] = praise;
  }
  return chosen;
}

function monthsBetween_(from, to) {
  return (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
}

/* Satu kartu untuk target yang paling perlu dilihat. */
function goalCard_(ctx) {
  const rank = { goal_behind: 4, goal_near: 3, goal_on: 2, goal_blank: 1 };
  return (ctx.settings.goals || []).map(function (g) {
    const p = { kind: g.kind, name: g.name || '', code: g.currency };
    if (!(g.target > 0)) return { r: 'goal_blank', tone: 'goal', p: p };
    const saved = Number(g.saved) || 0;
    p.pct = Math.min(100, Math.floor(saved / g.target * 100));
    p.remain = Math.max(0, cents_(g.target - saved));
    if (saved >= g.target * 0.85) return { r: 'goal_near', tone: 'goal', p: p };
    if (g.due) {
      const month = ctx.today.slice(0, 7);
      p.due = g.due;
      p.perMonth = Math.ceil(p.remain / Math.max(1, monthsBetween_(month, g.due)));
      const since = g.since || ctx.today;
      const total = daysBetween_(since, g.due + '-28');
      const passed = Math.max(0, daysBetween_(since, ctx.today));
      const expected = total > 0 ? Number(g.start || 0) + (g.target - Number(g.start || 0)) * Math.min(1, passed / total) : g.target;
      if (passed >= 14 && saved < expected * 0.95) {
        p.behind = cents_(expected - saved);
        p.perWeek = Math.ceil(p.behind / 4);
        return { r: 'goal_behind', tone: 'goal', p: p };
      }
    }
    return { r: 'goal_on', tone: 'goal', p: p };
  }).sort(function (a, b) { return rank[b.r] - rank[a.r]; })[0] || null;
}
