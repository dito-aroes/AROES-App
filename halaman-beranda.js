/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-beranda.js
 * Fungsi : Dashboard: total dana per sumber, pemasukan dan pengeluaran
 *          per periode dan mata uang, pengingat terdekat, insight, dan
 *          transaksi terbaru.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const R = window.ArusReminder;
  const el = A.el;
  A.pages = A.pages || {};

  /* Pilihan periode, dipakai Beranda dan Grafik. */
  A.periodBar = function (onChange) {
    const t = A.t;
    const p = A.prefs;
    const items = ['today', 'week', 'month', 'custom'].map((v) => ({ value: v, label: t('period.' + v) }));
    const custom = el('div', { class: 'custom-range' });
    const renderCustom = () => {
      custom.hidden = p.period !== 'custom';
      if (custom.hidden) return;
      if (!A.isDate(p.from)) p.from = A.startOfMonth(A.today());
      if (!A.isDate(p.to)) p.to = A.today();
      const make = (key) => {
        const input = el('input', { type: 'date', value: p[key] });
        let timer = 0;
        /* Jeda singkat: saat tanggal diketik, nilai berubah beberapa kali. */
        input.addEventListener('change', () => {
          if (!A.isDate(input.value) || input.value < '2000-01-01') return;
          p[key] = input.value;
          A.savePrefs();
          clearTimeout(timer);
          timer = setTimeout(onChange, 700);
        });
        return el('label', null, el('span', null, t('period.' + key)), input);
      };
      custom.replaceChildren(make('from'), make('to'));
    };
    const bar = A.ui.segmented(items, p.period, (v) => { p.period = v; A.savePrefs(); renderCustom(); onChange(); });
    bar.classList.add('period');
    renderCustom();
    return el('div', { class: 'period-block' }, bar, custom);
  };

  A.currentPeriod = () => ({ period: A.prefs.period, custom: { from: A.prefs.from, to: A.prefs.to } });

  A.rangeLabel = function (range) {
    if (range.start === range.end) return A.fmtDate(range.start, { weekday: 'long', day: 'numeric', month: 'long' });
    const sameYear = range.start.slice(0, 4) === range.end.slice(0, 4);
    return A.fmtDate(range.start, sameYear ? { day: 'numeric', month: 'short' } : null) + ' - ' + A.fmtDate(range.end);
  };

  A.signedMoney = function (tx) {
    const sign = tx.type === 'pemasukan' ? '+' : tx.type === 'pengeluaran' ? '−' : '';
    return sign + A.money(tx.amount, A.currencyOf(tx));
  };

  /* Satu baris transaksi. feeOnly: yang tampil hanya biayanya, dengan nilai
     transaksinya sebagai keterangan. */
  A.txRow = function (tx, showDate, feeOnly) {
    const t = A.t;
    const settings = A.store.data.settings;
    const info = A.categoryInfo(tx.category, tx.type, settings);
    const title = tx.merchant || tx.note || info.name;
    const parts = [A.accountRoute(tx, settings)];
    if (title !== info.name) parts.push(info.name);
    if (showDate) parts.push(A.fmtDate(tx.date, { day: 'numeric', month: 'short' }));
    const proofs = A.attachments.countFor(tx);
    const code = A.currencyOf(tx);
    const note = (text) => el('span', { class: 'tx-fee' }, text);
    const side = feeOnly ? [
      el('span', { class: 'tx-amount pengeluaran' }, '−' + A.money(A.insights.feeOf(tx), code)),
      /* Pengeluaran berkategori Biaya: seluruh nilainya sudah biaya. */
      tx.type === 'pengeluaran' && tx.category === 'biaya' ? null : note(t('tx.valueShort', { amount: A.money(tx.amount, code) }))
    ] : [
      el('span', { class: 'tx-amount ' + tx.type }, A.signedMoney(tx)),
      tx.toAmount ? note(t('tx.receivedShort', { amount: A.money(tx.toAmount, A.insights.receivedCurrency(tx)) })) : null,
      tx.fee ? note(t('tx.fee') + ' ' + A.money(tx.fee, code)) : null
    ];
    return el('li', null, el('button', { type: 'button', class: 'tx', onclick: () => A.openTxForm({ tx: tx }) },
      el('span', { class: 'tx-icon ' + tx.type }, A.icon(info.icon)),
      el('span', { class: 'tx-main' },
        el('span', { class: 'tx-title' }, title),
        el('span', { class: 'tx-sub' }, tx.review ? el('span', { class: 'badge' }, t('tx.needsReview')) : null,
          proofs ? el('span', { class: 'tx-clip', role: 'img', 'aria-label': t('att.count', { n: proofs }) }, A.icon('clip')) : null,
          el('span', null, parts.join(', ')))),
      el('span', { class: 'tx-side' }, side)));
  };

  A.section = function (title, action, ...content) {
    return el('section', { class: 'section' },
      el('div', { class: 'section-head' }, el('h2', null, title), action || null), content);
  };
  A.linkButton = (label, onClick) => el('button', { type: 'button', class: 'text-btn', onclick: onClick }, label);

  /* Nominal besar yang bisa diketuk untuk membuka atau menutup sensor. */
  A.bigMoney = function (value, currency) {
    const text = A.money(value, currency);
    return el('button', {
      type: 'button', class: 'hero-amount' + (value < 0 && !A.privacy.hidden ? ' negative' : '') + (text.length > 20 ? ' xlong' : text.length > 16 ? ' long' : ''),
      'aria-label': A.privacy.hidden ? A.t('privacy.show') : A.fmtMoney(value, currency) + '. ' + A.t('privacy.hide'),
      onclick: () => A.togglePrivacy()
    }, text);
  };

  /* Saldo mata uang lain di bawah angka utama, plus perkiraan gabungannya. */
  A.otherBalances = function (balances, main) {
    const others = balances.filter((b) => b.currency !== main);
    if (!others.length) return null;
    return el('div', { class: 'hero-others' },
      el('ul', { 'aria-label': A.t('cur.others') }, others.map((b) => el('li', { class: b.balance < 0 && !A.privacy.hidden ? 'negative' : null }, A.money(b.balance, b.currency)))),
      others.some((b) => b.balance) ? el('p', { class: 'estimate-line' },
        A.estimateLine(balances.map((b) => ({ currency: b.currency, amount: b.balance })), main)) : null);
  };

  /* Pemasukan dan pengeluaran mata uang selain mata uang utama. */
  function otherFlows(data, info, main) {
    const t = A.t;
    const codes = A.CODES.filter((c) => c !== main && data.transactions.some((x) => A.currencyOf(x) === c && A.insights.inRange(x, info.range)));
    const rows = codes.map((code) => Object.assign({ code: code }, A.insights.summarize(A.insights.inCurrency(data.transactions, code), info.range)))
      .filter((x) => x.income || x.expense);
    if (!rows.length) return null;
    const total = info.current;
    const combined = (key) => [{ currency: main, amount: total[key] }].concat(rows.map((x) => ({ currency: x.code, amount: x[key] })));
    return el('div', { class: 'other-flows' },
      el('h3', null, t('cur.otherFlows')),
      el('ul', null, rows.map((x) => el('li', { dataset: { currency: x.code } },
        el('span', { class: 'flow-in' }, el('span', { class: 'key income' }), el('span', { class: 'sr-only' }, t('home.income')), A.money(x.income, x.code)),
        el('span', { class: 'flow-out' }, el('span', { class: 'key expense' }), el('span', { class: 'sr-only' }, t('home.expense')), A.money(x.expense, x.code))))),
      el('p', { class: 'estimate-line' }, A.estimateLine(combined('expense'), main, 'cur.combinedOut')));
  }

  let sourceScroll = 0;

  /* Pilihan sumber dana di dalam kartu: semua, atau satu per satu. */
  function sourceChips(accounts, chosen) {
    const t = A.t;
    const current = chosen ? chosen.id : '';
    const row = el('div', { class: 'hero-sources', role: 'radiogroup', 'aria-label': t('acc.title') },
      [{ id: '', name: t('acc.all') }].concat(accounts).map((a) => el('button', {
        type: 'button', role: 'radio', class: 'chip' + (a.id === current ? ' on' : ''), 'aria-checked': a.id === current ? 'true' : 'false',
        dataset: { account: a.id },
        onclick: () => { A.prefs.account = a.id; A.savePrefs(); A.refresh(); }
      }, a.name)));
    row.addEventListener('scroll', () => { sourceScroll = row.scrollLeft; }, { passive: true });
    return row;
  }

  function restoreSourceScroll(root) {
    const row = root.querySelector('.hero-sources');
    if (!row) return;
    row.scrollLeft = sourceScroll;
    const on = row.querySelector('.on');
    if (!on) return;
    const left = on.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + on.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = Math.max(0, left - 40);
  }

  function hero(data, info) {
    const t = A.t;
    const accounts = A.accountList(data.settings).filter((a) => a.active && A.isMoneyAccount(a.id));
    const chosen = accounts.find((a) => a.id === A.prefs.account) || null;
    const main = A.mainCurrency();
    const currency = chosen ? chosen.currency : main;
    const balance = chosen ? A.insights.balanceOf(data.transactions, chosen) : A.insights.totalBalance(data.transactions, accounts, main);
    const summary = chosen ? A.insights.accountFlow(data.transactions, chosen.id, info.range) : info.current;
    const unset = chosen ? chosen.opening === null : accounts.every((a) => a.opening === null);
    const estimate = chosen && currency !== main && balance ? A.estimateLine([{ currency: currency, amount: balance }], main, 'cur.approx') : null;
    const peak = Math.max(summary.income, summary.expense, 1);
    const flow = (kind, label, value) => {
      const fill = el('span', { class: 'flow-fill' });
      fill.style.width = (value ? Math.max(3, (value / peak) * 100) : 0) + '%';
      return el('div', { class: 'flow ' + kind },
        el('div', { class: 'flow-line' }, el('span', { class: 'flow-name' }, el('span', { class: 'key ' + kind }), label), el('strong', null, A.money(value, currency))),
        el('div', { class: 'flow-track', 'aria-hidden': 'true' }, fill));
    };
    const plus = summary.net > 0 && !A.privacy.hidden ? '+' : '';
    return el('section', { class: 'hero' },
      sourceChips(accounts, chosen),
      el('div', { class: 'hero-balance' },
        el('div', { class: 'hero-label' }, A.eyeLabel(chosen ? t('acc.balanceOf', { name: chosen.name }) : t('acc.total')),
          A.linkButton(t('acc.detail'), () => A.go('dana'))),
        A.bigMoney(balance, currency),
        estimate ? el('p', { class: 'estimate-line' }, estimate) : null,
        chosen ? null : A.otherBalances(A.insights.balances(data.transactions, accounts), main),
        chosen && chosen.number ? A.ui.numberLine(chosen) : null,
        unset ? el('button', { type: 'button', class: 'hero-hint', onclick: () => (chosen ? A.openAccountSheet(chosen.id) : A.go('dana')) },
          el('span', null, chosen ? t('acc.openingOne') : t('acc.openingAll')), el('strong', null, t('acc.setBalance'))) : null),
      el('div', { class: 'hero-period' },
        el('div', { class: 'hero-net' },
          el('p', null, el('span', null, t('home.net')), el('small', null, A.rangeLabel(info.range))),
          el('strong', { class: summary.net < 0 && !A.privacy.hidden ? 'negative' : null }, plus + A.money(summary.net, currency))),
        flow('income', t('home.income'), summary.income),
        flow('expense', t('home.expense'), summary.expense),
        chosen && (summary.transferIn || summary.transferOut)
          ? el('p', { class: 'fee-note' }, t('acc.moves', { in: A.money(summary.transferIn, currency), out: A.money(summary.transferOut, currency) })) : null,
        summary.fees ? el('p', { class: 'fee-note' }, t('home.feeNote', { amount: A.money(summary.fees, currency) })) : null,
        chosen ? null : otherFlows(data, info, main)));
  }

  function reminderSection() {
    const t = A.t;
    const today = A.today();
    const active = R.active(A.store.data.reminders);
    if (!active.length) return null;
    let soon = active.filter((r) => R.daysUntil(today, r.dueDate) <= 14);
    if (!soon.length) soon = active.slice(0, 1);
    const late = A.overdueReminders().length;
    return A.section(t('home.reminders'), A.linkButton(t('common.seeAll'), () => A.go('pengingat')),
      late ? el('button', { type: 'button', class: 'notice warn', onclick: A.openActionSheet },
        el('span', null, t('rem.overdueNotice', { n: late })), el('strong', null, t('rem.overdueAct'))) : null,
      el('ul', { class: 'list' }, soon.slice(0, 3).map((r) => {
        const days = R.daysUntil(today, r.dueDate);
        const info = A.categoryInfo(r.category, 'pengeluaran', A.store.data.settings);
        return el('li', null, el('button', { type: 'button', class: 'tx', onclick: () => A.openReminderForm({ reminder: r }) },
          el('span', { class: 'tx-icon reminder' }, A.icon(info.icon)),
          el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, r.title),
            el('span', { class: 'tx-sub rem-sub' }, A.statusBadge(r), el('span', null, A.fmtDate(r.dueDate, { weekday: 'short', day: 'numeric', month: 'short' })))),
          el('span', { class: 'tx-side' }, el('span', { class: 'due due-' + R.group(r, today) }, R.dueText(days, A.lang)),
            r.estCost ? el('span', { class: 'tx-fee' }, A.money(r.estCost, A.currencyOf(r))) : null)));
      })));
  }

  function insightSection(info, period, main) {
    const t = A.t;
    const settings = A.store.data.settings;
    const current = info.current;
    const money = (n) => A.money(n, main);
    const rows = [];
    const row = (label, value, extra, tone) => rows.push(el('div', { class: 'insight' }, el('dt', null, label),
      el('dd', { class: tone || null }, value, extra ? el('small', null, extra) : null)));
    const top = current.categories[0];
    if (top) row(t('insight.category'), A.categoryInfo(top.id, 'pengeluaran', settings).name, money(top.amount) + ' (' + Math.round(top.share * 100) + '%)');
    row(t('insight.avg'), money(info.averageDaily));
    const prevName = t('insight.prev.' + period);
    if (info.change === null) row(t('insight.change', { period: prevName }), t('insight.noPrev'));
    else {
      const pct = Math.round(Math.abs(info.change) * 100);
      const text = pct === 0 ? t('insight.same') : t(info.change > 0 ? 'insight.up' : 'insight.down', { pct: pct });
      const compared = [el('span', { class: 'nowrap' }, money(info.previous.expense)), ' → ', el('span', { class: 'nowrap' }, money(current.expense))];
      row(t('insight.change', { period: prevName }), text, compared, pct === 0 ? '' : info.change > 0 ? 'bad' : 'good');
    }
    if (current.largest) row(t('insight.largest'), money(current.largest.amount), (current.largest.merchant || current.largest.note || A.categoryInfo(current.largest.category, 'pengeluaran', settings).name) + ', ' + A.fmtDate(current.largest.date, { day: 'numeric', month: 'short' }));
    if (info.projection) row(t('insight.projection'), money(info.projection));
    return A.section(t('home.insights') + (A.isMultiCurrency() ? ' (' + main + ')' : ''), null,
      current.expense ? el('dl', { class: 'insights' }, rows) : el('p', { class: 'muted' }, t('insight.empty')));
  }

  A.pages.beranda = {
    render: function (root) {
      const t = A.t;
      const data = A.store.data;
      const today = A.today();
      const state = A.currentPeriod();
      const main = A.mainCurrency();
      const own = A.insights.inCurrency(data.transactions, main);
      const info = A.insights.insights(own, state.period, today, state.custom);
      const reviewCount = data.transactions.filter((x) => x.review).length;
      const parts = [A.periodBar(() => A.refresh()), hero(data, info)];

      if (reviewCount) {
        parts.push(el('button', { type: 'button', class: 'notice warn', onclick: () => A.showHistory({ type: 'review' }) },
          el('span', null, t('home.review', { n: reviewCount })), el('strong', null, t('home.reviewAction'))));
      }
      parts.push(reminderSection());

      if (!data.transactions.length) {
        parts.push(A.ui.empty('wallet', t('home.emptyTitle'), t('home.emptyText')));
      } else {
        parts.push(insightSection(info, state.period, main));
        const categories = info.current.categories.slice(0, 4);
        if (categories.length) {
          parts.push(A.section(t('home.topCategories'), A.linkButton(t('home.seeCharts'), () => A.go('grafik')),
            A.charts.categoryBars(categories, data.settings, main, (id) => A.showHistory({ category: id, currency: A.isMultiCurrency() ? main : '', from: info.range.start, to: info.range.end }))));
        }
        parts.push(A.section(t('home.recent'), A.linkButton(t('common.seeAll'), () => A.showHistory({})),
          el('ul', { class: 'list' }, A.insights.sortRecent(data.transactions).slice(0, 5).map((x) => A.txRow(x, true)))));
      }
      root.replaceChildren(...parts.filter(Boolean));
      restoreSourceScroll(root);
    }
  };
})();
