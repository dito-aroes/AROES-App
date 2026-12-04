/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-beranda.js
 * Fungsi : Dashboard: total dana per sumber, pemasukan dan pengeluaran
 *          per periode, pengingat terdekat, insight, transaksi terbaru.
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
    return sign + A.money(tx.amount);
  };

  /* Satu baris transaksi. */
  A.txRow = function (tx, showDate) {
    const t = A.t;
    const settings = A.store.data.settings;
    const info = A.categoryInfo(tx.category, tx.type, settings);
    const title = tx.merchant || tx.note || info.name;
    const parts = [A.accountRoute(tx, settings)];
    if (title !== info.name) parts.push(info.name);
    if (showDate) parts.push(A.fmtDate(tx.date, { day: 'numeric', month: 'short' }));
    const proofs = A.attachments.countFor(tx);
    return el('li', null, el('button', { type: 'button', class: 'tx', onclick: () => A.openTxForm({ tx: tx }) },
      el('span', { class: 'tx-icon ' + tx.type }, A.icon(info.icon)),
      el('span', { class: 'tx-main' },
        el('span', { class: 'tx-title' }, title),
        el('span', { class: 'tx-sub' }, tx.review ? el('span', { class: 'badge' }, t('tx.needsReview')) : null,
          proofs ? el('span', { class: 'tx-clip', role: 'img', 'aria-label': t('att.count', { n: proofs }) }, A.icon('clip')) : null,
          el('span', null, parts.join(', ')))),
      el('span', { class: 'tx-side' },
        el('span', { class: 'tx-amount ' + tx.type }, A.signedMoney(tx)),
        tx.fee ? el('span', { class: 'tx-fee' }, t('tx.fee') + ' ' + A.money(tx.fee)) : null)));
  };

  A.section = function (title, action, ...content) {
    return el('section', { class: 'section' },
      el('div', { class: 'section-head' }, el('h2', null, title), action || null), content);
  };
  A.linkButton = (label, onClick) => el('button', { type: 'button', class: 'text-btn', onclick: onClick }, label);

  /* Nominal besar yang bisa diketuk untuk membuka atau menutup sensor. */
  A.bigMoney = function (value, onToggle) {
    return el('button', {
      type: 'button', class: 'hero-amount' + (value < 0 && !A.privacy.hidden ? ' negative' : ''),
      'aria-label': A.privacy.hidden ? A.t('privacy.show') : A.fmtRp(value) + '. ' + A.t('privacy.hide'),
      onclick: () => { A.togglePrivacy(); if (onToggle) onToggle(); }
    }, A.money(value));
  };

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
    const balance = chosen ? A.insights.balanceOf(data.transactions, chosen) : A.insights.totalBalance(data.transactions, accounts);
    const summary = chosen ? A.insights.accountFlow(data.transactions, chosen.id, info.range) : info.current;
    const unset = chosen ? chosen.opening === null : accounts.every((a) => a.opening === null);
    const peak = Math.max(summary.income, summary.expense, 1);
    const flow = (kind, label, value) => {
      const fill = el('span', { class: 'flow-fill' });
      fill.style.width = (value ? Math.max(3, (value / peak) * 100) : 0) + '%';
      return el('div', { class: 'flow ' + kind },
        el('div', { class: 'flow-line' }, el('span', { class: 'flow-name' }, el('span', { class: 'key ' + kind }), label), el('strong', null, A.money(value))),
        el('div', { class: 'flow-track', 'aria-hidden': 'true' }, fill));
    };
    const plus = summary.net > 0 && !A.privacy.hidden ? '+' : '';
    return el('section', { class: 'hero' },
      sourceChips(accounts, chosen),
      el('div', { class: 'hero-balance' },
        el('p', { class: 'hero-label' }, el('span', null, chosen ? t('acc.balanceOf', { name: chosen.name }) : t('acc.total')),
          A.linkButton(t('acc.detail'), () => A.go('dana'))),
        A.bigMoney(balance),
        unset ? el('button', { type: 'button', class: 'hero-hint', onclick: () => (chosen ? A.openAccountSheet(chosen.id) : A.go('dana')) },
          el('span', null, chosen ? t('acc.openingOne') : t('acc.openingAll')), el('strong', null, t('acc.setBalance'))) : null),
      el('div', { class: 'hero-period' },
        el('div', { class: 'hero-net' },
          el('p', null, el('span', null, t('home.net')), el('small', null, A.rangeLabel(info.range))),
          el('strong', { class: summary.net < 0 && !A.privacy.hidden ? 'negative' : null }, plus + A.money(summary.net))),
        flow('income', t('home.income'), summary.income),
        flow('expense', t('home.expense'), summary.expense),
        chosen && (summary.transferIn || summary.transferOut)
          ? el('p', { class: 'fee-note' }, t('acc.moves', { in: A.money(summary.transferIn), out: A.money(summary.transferOut) })) : null,
        summary.fees ? el('p', { class: 'fee-note' }, t('home.feeNote', { amount: A.money(summary.fees) })) : null));
  }

  function reminderSection() {
    const t = A.t;
    const today = A.today();
    const active = R.active(A.store.data.reminders);
    if (!active.length) return null;
    let soon = active.filter((r) => R.daysUntil(today, r.dueDate) <= 14);
    if (!soon.length) soon = active.slice(0, 1);
    return A.section(t('home.reminders'), A.linkButton(t('common.seeAll'), () => A.go('pengingat')),
      el('ul', { class: 'list' }, soon.slice(0, 3).map((r) => {
        const days = R.daysUntil(today, r.dueDate);
        const info = A.categoryInfo(r.category, 'pengeluaran', A.store.data.settings);
        return el('li', null, el('button', { type: 'button', class: 'tx', onclick: () => A.openReminderForm({ reminder: r }) },
          el('span', { class: 'tx-icon reminder' }, A.icon(info.icon)),
          el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, r.title),
            el('span', { class: 'tx-sub' }, A.fmtDate(r.dueDate, { weekday: 'short', day: 'numeric', month: 'short' }))),
          el('span', { class: 'tx-side' }, el('span', { class: 'due due-' + R.group(r, today) }, R.dueText(days, A.lang)),
            r.estCost ? el('span', { class: 'tx-fee' }, A.money(r.estCost)) : null)));
      })));
  }

  function insightSection(info, period) {
    const t = A.t;
    const settings = A.store.data.settings;
    const current = info.current;
    const rows = [];
    const row = (label, value, extra, tone) => rows.push(el('div', { class: 'insight' }, el('dt', null, label),
      el('dd', { class: tone || null }, value, extra ? el('small', null, extra) : null)));
    const top = current.categories[0];
    if (top) row(t('insight.category'), A.categoryInfo(top.id, 'pengeluaran', settings).name, A.money(top.amount) + ' (' + Math.round(top.share * 100) + '%)');
    row(t('insight.avg'), A.money(info.averageDaily));
    const prevName = t('insight.prev.' + period);
    if (info.change === null) row(t('insight.change', { period: prevName }), t('insight.noPrev'));
    else {
      const pct = Math.round(Math.abs(info.change) * 100);
      const text = pct === 0 ? t('insight.same') : t(info.change > 0 ? 'insight.up' : 'insight.down', { pct: pct });
      const compared = [el('span', { class: 'nowrap' }, A.money(info.previous.expense)), ' → ', el('span', { class: 'nowrap' }, A.money(current.expense))];
      row(t('insight.change', { period: prevName }), text, compared, pct === 0 ? '' : info.change > 0 ? 'bad' : 'good');
    }
    if (current.largest) row(t('insight.largest'), A.money(current.largest.amount), (current.largest.merchant || current.largest.note || A.categoryInfo(current.largest.category, 'pengeluaran', settings).name) + ', ' + A.fmtDate(current.largest.date, { day: 'numeric', month: 'short' }));
    if (info.projection) row(t('insight.projection'), A.money(info.projection));
    return A.section(t('home.insights'), null,
      current.expense ? el('dl', { class: 'insights' }, rows) : el('p', { class: 'muted' }, t('insight.empty')));
  }

  A.pages.beranda = {
    render: function (root) {
      const t = A.t;
      const data = A.store.data;
      const today = A.today();
      const state = A.currentPeriod();
      const info = A.insights.insights(data.transactions, state.period, today, state.custom);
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
        parts.push(insightSection(info, state.period));
        const categories = info.current.categories.slice(0, 4);
        if (categories.length) {
          parts.push(A.section(t('home.topCategories'), A.linkButton(t('home.seeCharts'), () => A.go('grafik')),
            A.charts.categoryBars(categories, data.settings, (id) => A.showHistory({ category: id, from: info.range.start, to: info.range.end }))));
        }
        parts.push(A.section(t('home.recent'), A.linkButton(t('common.seeAll'), () => A.showHistory({})),
          el('ul', { class: 'list' }, A.insights.sortRecent(data.transactions).slice(0, 5).map((x) => A.txRow(x, true)))));
      }
      root.replaceChildren(...parts.filter(Boolean));
      restoreSourceScroll(root);
    }
  };
})();
