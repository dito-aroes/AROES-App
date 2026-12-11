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
  /* Isian rentang yang belum sah disimpan sementara, belum diterapkan. */
  let rangeDraft = null;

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
      if (!A.rangeValid(p.from, p.to)) p.to = p.from;
      let timer = 0;
      const range = A.ui.rangeInputs(rangeDraft || p, (from, to) => {
        clearTimeout(timer);
        if (!A.isDate(from) || !A.isDate(to) || from < '2000-01-01') return;
        rangeDraft = null;
        p.from = from;
        p.to = to;
        A.savePrefs();
        /* Jeda singkat: saat tanggal diketik, nilai berubah beberapa kali. */
        timer = setTimeout(onChange, 700);
      }, (from, to) => { clearTimeout(timer); rangeDraft = { from: from, to: to }; });
      const labelled = (key) => el('label', null, el('span', null, t('period.' + key)), range[key]);
      custom.replaceChildren(labelled('from'), labelled('to'), range.error);
    };
    const bar = A.ui.segmented(items, p.period, (v) => { p.period = v; rangeDraft = null; A.savePrefs(); renderCustom(); onChange(); });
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
    /* Kanan: nilai dan jam. Keterangan biaya turun ke bawah rincian supaya
       nama sumber dan kategori tidak terdesak. */
    const amount = feeOnly
      ? el('span', { class: 'tx-amount pengeluaran' }, '−' + A.money(A.insights.feeOf(tx), code))
      : el('span', { class: 'tx-amount ' + tx.type }, tx.amount ? A.signedMoney(tx) : t('tx.noAmount'));
    const extras = (feeOnly
      /* Pengeluaran berkategori Biaya: seluruh nilainya sudah biaya. */
      ? [tx.type === 'pengeluaran' && tx.category === 'biaya' ? null : note(t('tx.valueShort', { amount: A.money(tx.amount, code) }))]
      : [
        tx.toAmount ? note(t('tx.receivedShort', { amount: A.money(tx.toAmount, A.insights.receivedCurrency(tx)) })) : null,
        tx.fee ? note(t('tx.fee') + ' ' + A.money(tx.fee, code)) : null,
        tx.fxCurrency ? note(A.money(tx.fxAmount, tx.fxCurrency)) : null
      ]).filter(Boolean);
    const time = A.txTime(tx);
    return el('li', null, el('button', { type: 'button', class: 'tx', onclick: () => A.openTxForm({ tx: tx }) },
      el('span', { class: 'tx-icon ' + tx.type }, A.icon(info.icon)),
      el('span', { class: 'tx-main' },
        el('span', { class: 'tx-title' }, title),
        el('span', { class: 'tx-sub' }, tx.fxAuto ? el('span', { class: 'badge warn fx-badge' }, t('fx.auto')) : tx.review ? el('span', { class: 'badge' }, t('tx.needsReview')) : null,
          proofs ? el('span', { class: 'tx-clip', role: 'img', 'aria-label': t('att.count', { n: proofs }) }, A.icon('clip')) : null,
          el('span', null, parts.join(', '))),
        extras.length ? el('span', { class: 'tx-extra' }, extras) : null),
      el('span', { class: 'tx-side' }, amount, time ? el('span', { class: 'tx-time' }, A.fmtTime(time)) : null)));
  };

  A.section = function (title, action, ...content) {
    return el('section', { class: 'section' },
      el('div', { class: 'section-head' }, el('h2', null, title), action || null), content);
  };
  /* Bagian yang bisa dilipat. Terbuka atau tertutupnya diingat per perangkat. */
  A.foldSection = function (key, title, count, action, ...content) {
    const folds = () => (A.prefs.folds = A.prefs.folds || {});
    /* Terbuka dari awal; pilihan pemilik selalu diingat. */
    const startClosed = !!folds()[key];
    const section = el('section', { class: 'section fold' + (startClosed ? ' closed' : '') });
    const head = el('button', { type: 'button', class: 'fold-head', 'aria-expanded': startClosed ? 'false' : 'true' },
      el('span', { class: 'fold-title' }, title), el('span', { class: 'fold-meta' }, count === null || count === undefined ? '' : String(count), A.icon('down')));
    head.addEventListener('click', () => {
      const closed = !section.classList.contains('closed');
      section.classList.toggle('closed', closed);
      head.setAttribute('aria-expanded', closed ? 'false' : 'true');
      folds()[key] = closed ? 1 : 0;
      A.savePrefs();
    });
    section.append(el('div', { class: 'section-head' }, el('h2', null, head)),
      el('div', { class: 'fold-body' }, el('div', { class: 'fold-in' }, action ? el('div', { class: 'fold-action' }, action) : null, content)));
    return section;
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
    const list = balances.map((b) => ({ currency: b.currency, amount: b.balance }));
    return el('div', { class: 'hero-others' },
      el('ul', { 'aria-label': A.t('cur.others') }, others.map((b) => el('li', { class: b.balance < 0 && !A.privacy.hidden ? 'negative' : null }, A.privacy.hidden ? b.currency + ' ••••' : A.fmtMoney(b.balance, b.currency)))),
      others.some((b) => b.balance) ? el('p', { class: 'estimate-line' }, A.estimateLine(list, main)) : null,
      others.some((b) => b.balance) ? A.rateNote(others.map((b) => b.currency)) : null,
      others.some((b) => b.balance) ? A.geo.combinedLine(list) : null);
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
      el('p', { class: 'estimate-line' }, A.estimateLine(combined('expense'), main, 'cur.combinedOut')),
      A.geo.combinedLine(combined('expense')));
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

  /* Kartu utama bisa menampilkan dana uang atau aset. */
  function cardTabs(card) {
    const t = A.t;
    const tabs = A.ui.segmented([{ value: 'dana', label: t('asset.tabFunds') }, { value: 'aset', label: t('asset.tabAssets') }], card,
      A.assets.showOnHome, t('asset.tabs'));
    tabs.classList.add('hero-tabs');
    return tabs;
  }

  function hero(data, info) {
    const t = A.t;
    const accounts = A.accountList(data.settings).filter((a) => a.active && A.isMoneyAccount(a.id));
    const chosen = accounts.find((a) => a.id === A.prefs.account) || null;
    const main = A.mainCurrency();
    const currency = chosen ? chosen.currency : main;
    /* Kartu kredit atau paylater: yang ditampilkan sisa limit dan tagihannya. */
    const credit = chosen && A.insights.isCredit(chosen) ? A.insights.credit(data.transactions, chosen) : null;
    const balance = credit ? (credit.limit === null ? credit.used : credit.remaining)
      : chosen ? A.insights.balanceOf(data.transactions, chosen) : A.insights.totalBalance(data.transactions, accounts, main);
    const summary = chosen ? A.insights.accountFlow(data.transactions, chosen.id, info.range) : info.current;
    const unset = credit ? credit.limit === null : chosen ? chosen.opening === null : accounts.filter(A.insights.holds).every((a) => a.opening === null);
    const estimate = chosen && currency !== main && balance ? A.estimateLine([{ currency: currency, amount: balance }], main, 'cur.approx') : null;
    const spent = A.cents(summary.expense + (summary.transferOut || 0));
    const paid = A.cents(summary.income + (summary.transferIn || 0));
    const peak = Math.max(...(credit ? [spent, paid] : [summary.income, summary.expense]), 1);
    const flow = (kind, label, value) => {
      const fill = el('span', { class: 'flow-fill' });
      fill.style.width = (value ? Math.max(3, (value / peak) * 100) : 0) + '%';
      return el('div', { class: 'flow ' + kind },
        el('div', { class: 'flow-line' }, el('span', { class: 'flow-name' }, el('span', { class: 'key ' + kind }), label), el('strong', null, A.money(value, currency))),
        el('div', { class: 'flow-track', 'aria-hidden': 'true' }, fill));
    };
    const plus = summary.net > 0 && !A.privacy.hidden ? '+' : '';
    return el('section', { class: 'hero' },
      cardTabs('dana'),
      sourceChips(accounts, chosen),
      el('div', { class: 'hero-balance' },
        el('div', { class: 'hero-label' }, A.eyeLabel(credit ? t(credit.limit === null ? 'credit.billOf' : 'credit.remainingOf', { name: chosen.name })
          : chosen ? t('acc.balanceOf', { name: chosen.name }) : t('acc.total')),
          A.linkButton(t('acc.detail'), () => (credit ? A.openAccountSheet(chosen.id) : A.showFunds()))),
        A.bigMoney(balance, currency),
        estimate ? el('p', { class: 'estimate-line' }, estimate) : null,
        estimate ? A.rateNote([currency]) : null,
        A.geo.line(balance, currency),
        chosen ? null : A.otherBalances(A.insights.balances(data.transactions, accounts), main),
        chosen ? null : A.creditSummary(data, accounts, () => A.showFunds()),
        credit ? A.creditMeter(credit, currency) : null,
        chosen && chosen.number ? A.ui.numberLine(chosen) : null,
        unset ? el('button', { type: 'button', class: 'hero-hint', onclick: () => (chosen ? A.openAccountSheet(chosen.id) : A.showFunds()) },
          el('span', null, t(credit ? 'credit.noLimit' : chosen ? 'acc.openingOne' : 'acc.openingAll')), el('strong', null, t(credit ? 'credit.setLimit' : 'acc.setBalance'))) : null),
      credit ? el('div', { class: 'hero-period' },
        el('div', { class: 'hero-net' }, el('p', null, el('span', null, t('credit.activity')), el('small', null, A.rangeLabel(info.range)))),
        flow('expense', t('credit.spend'), spent),
        flow('income', t('credit.pay'), paid),
        summary.fees ? el('p', { class: 'fee-note' }, t('home.feeNote', { amount: A.money(summary.fees, currency) })) : null)
      : el('div', { class: 'hero-period' },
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

  /* Satu daftar untuk semua pengingat, diurutkan menurut tanggal, berlabel
     Dana, Aset, atau Lainnya, dengan saringan kecil. */
  /* Semua yang menunggu tindakanmu dikumpulkan dalam satu kotak. */
  function attentionBox() {
    const t = A.t;
    const waiting = A.overdueReminders();
    const reviewCount = A.store.data.transactions.filter((x) => x.review).length;
    const heldCount = (A.store.data.held || []).length;
    const row = (cls, text, action, onClick) => el('button', { type: 'button', class: 'attn-row ' + cls, onclick: onClick }, el('span', null, text), el('strong', null, action));
    const rows = [
      waiting.length ? row('overdue-notice', t(waiting.some(R.holdOf) ? 'ad.notice' : 'rem.overdueNotice', { n: waiting.length }), t('rem.overdueAct'), A.openActionSheet) : null,
      heldCount ? row('review-notice held-notice', t('held.notice', { n: heldCount }), t('held.action'), A.openHeld) : null,
      reviewCount ? row('review-notice', t('home.review', { n: reviewCount }), t('home.reviewAction'), () => A.showHistory({ type: 'review' })) : null,
      A.budgetNotice()
    ].filter(Boolean);
    return rows.length ? el('section', { class: 'attention', 'aria-label': t('home.attention') }, el('h2', null, t('home.attention')), rows) : null;
  }

  /* Transaksi yang ditahan karena mirip autodebit: dihitung hanya bila kamu bilang bukan duplikat. */
  A.openHeld = function () {
    const t = A.t;
    const S = A.store;
    let sheet = null;
    const list = el('div', { class: 'held-list' });
    const line = (tx, label) => {
      const acc = tx.account ? A.accountInfo(tx.account, S.data.settings).name : t('held.noAccount');
      return el('div', { class: 'held-line' }, el('strong', null, label), el('span', null, A.money(tx.amount, A.currencyOf(tx))),
        el('span', { class: 'muted' }, [tx.note || tx.merchant || A.categoryInfo(tx.category, tx.type, S.data.settings).name, acc, A.fmtDate(tx.date, { day: 'numeric', month: 'short', year: 'numeric' }) + (tx.time ? ' ' + tx.time : '')].filter(Boolean).join(' · ')));
    };
    const decide = (type, tx) => () => {
      A.ui.saveFeedback(S.enqueue({ type: type, id: tx.id }), t(type === 'holdKeep' ? 'held.kept' : 'held.dropped'));
      draw();
    };
    function draw() {
      const held = S.data.held || [];
      if (!held.length) { if (sheet) sheet.close(); A.refresh(); return; }
      list.replaceChildren(...held.map((tx) => {
        const twin = S.data.transactions.find((x) => x.id === tx.dupOf);
        const auto = tx.source === 'autodebit';
        return el('div', { class: 'held-card', dataset: { held: tx.id } },
          el('p', { class: 'field-hint' }, t(auto ? 'held.leadAuto' : 'held.lead')),
          line(tx, t('held.this')),
          twin ? line(twin, t('held.twin')) : null,
          el('div', { class: 'two-cols' },
            el('button', { type: 'button', class: 'btn btn-secondary', dataset: { act: 'drop' }, onclick: decide('holdDrop', tx) }, t('held.drop')),
            el('button', { type: 'button', class: 'btn btn-primary', dataset: { act: 'keep' }, onclick: decide('holdKeep', tx) }, t('held.keep'))));
      }));
    }
    draw();
    if (!(S.data.held || []).length) return;
    sheet = A.ui.sheet({ title: t('held.title'), className: 'sheet-form sheet-held', body: [el('p', { class: 'field-hint' }, t('held.intro')), list], onClose: () => A.refresh() });
  };

  const HOME_REMINDERS = 3;
  function reminderSection() {
    const t = A.t;
    const today = A.today();
    const active = R.active(A.store.data.reminders);
    if (!active.length) return null;
    const keyOf = (r) => R.scopeOf(r) || 'lain';
    const counts = active.reduce((m, r) => { m[keyOf(r)] = (m[keyOf(r)] || 0) + 1; return m; }, {});
    const chosen = counts[A.prefs.homeScope] ? A.prefs.homeScope : '';
    const shown = chosen ? active.filter((r) => keyOf(r) === chosen) : active;
    const chip = (value, label, count) => el('button', {
      type: 'button', class: 'chip' + (chosen === value ? ' on' : ''), 'aria-pressed': chosen === value ? 'true' : 'false', dataset: { scope: value || 'semua' },
      onclick: () => { A.prefs.homeScope = value; A.savePrefs(); A.refresh(); }
    }, label + ' ' + count);
    /* Saringan hanya muncul bila memang ada lebih dari satu kelompok. */
    const filters = Object.keys(counts).length < 2 ? null : el('div', { class: 'chip-scroll scope-filter', role: 'group', 'aria-label': t('home.reminderFilter') },
      chip('', t('rem.all'), active.length),
      ['dana', 'aset', 'lain'].filter((k) => counts[k]).map((k) => chip(k, A.scopeName(k === 'lain' ? '' : k), counts[k])));
    return A.section(t('home.reminders'), A.linkButton(t('common.seeAll'), () => A.go('pengingat')),
      filters,
      el('ul', { class: 'list home-reminders' }, shown.slice(0, HOME_REMINDERS).map((r) => {
        const days = R.daysUntil(today, r.dueDate);
        const info = A.categoryInfo(r.category, 'pengeluaran', A.store.data.settings);
        return el('li', null, el('button', { type: 'button', class: 'tx', onclick: () => A.openReminderForm({ reminder: r }) },
          el('span', { class: 'tx-icon reminder' }, A.icon(info.icon)),
          el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, r.title),
            el('span', { class: 'tx-sub rem-sub' }, A.scopeTag(r), A.statusBadge(r), A.autoBadge(r), el('span', null, A.fmtDate(r.dueDate, { weekday: 'short', day: 'numeric', month: 'short' })))),
          el('span', { class: 'tx-side' }, el('span', { class: 'due due-' + R.group(r, today) }, R.dueText(days, A.lang)),
            r.estCost ? el('span', { class: 'tx-fee' }, A.money(r.estCost, A.currencyOf(r))) : null)));
      })),
      shown.length > HOME_REMINDERS ? el('p', { class: 'field-hint' }, t('home.reminderMore', { n: shown.length - HOME_REMINDERS })) : null);
  }

  let insightOpen = false;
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
    const changeAt = rows.length;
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
    /* Yang selalu tampil hanya perbandingan. Lihat Semua memanjangkan kartu yang sama ke bawah. */
    const [change] = rows.splice(changeAt, 1);
    const title = t('home.insights') + (A.isMultiCurrency() ? ' (' + main + ')' : '');
    if (!current.expense) return A.section(title, null, el('p', { class: 'muted' }, t('insight.empty')));
    let toggle = null;
    let fold = null;
    if (rows.length) {
      fold = el('div', { class: 'insight-fold' + (insightOpen ? ' open' : '') }, el('div', { class: 'insight-fold-in' }, rows));
      const show = () => {
        fold.classList.toggle('open', insightOpen);
        toggle.textContent = t(insightOpen ? 'common.hide' : 'common.seeAll');
        toggle.setAttribute('aria-expanded', insightOpen ? 'true' : 'false');
      };
      toggle = A.linkButton('', () => { insightOpen = !insightOpen; show(); });
      toggle.classList.add('insight-toggle');
      show();
    }
    return A.section(title, toggle, el('dl', { class: 'insights' }, change, fold));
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
      /* Di luar negeri: card kecil negara dan kurs, di bawah nama dan di atas tab. */
      const top = [A.profile.greeting(), A.geo.rateCard()].filter(Boolean);
      /* Tampilan aset: periode dan ringkasan uang tidak berlaku, jadi kartu di
         bawahnya diganti dengan daftar aset dan pantauan harga. */
      if (A.prefs.homeCard === 'aset') {
        const assetSide = A.assets.homeSections();
        /* Di HP urutannya kartu, daftar aset dan pantauan, baru pengingat. Di
           layar lebar pengingat tetap di bawah kartu, di kolom kiri. */
        const card = A.assets.homeHero(cardTabs('aset'));
        const reminders = [attentionBox(), reminderSection()];
        const wide = A.isWide();
        root.replaceChildren(...top.concat(A.columns((wide ? [card, reminders] : [card, assetSide, reminders]).flat(2).filter(Boolean), wide ? assetSide : [])));
        restoreSourceScroll(root);
        return;
      }
      const parts = [A.periodBar(() => A.refresh()), hero(data, info), A.friendsCard(), A.owedCard(), A.safeCard(), attentionBox()].filter(Boolean);
      const side = [];

      parts.push(A.cards.draftNotice(), A.cards.section(), reminderSection());

      if (!data.transactions.length) {
        side.push(A.ui.empty('wallet', t('home.emptyTitle'), t('home.emptyText')));
      } else {
        side.push(insightSection(info, state.period, main));
        side.push(A.section(t('home.recent'), A.linkButton(t('common.seeAll'), () => A.showHistory({})),
          el('ul', { class: 'list' }, A.insights.sortRecent(data.transactions).slice(0, 3).map((x) => A.txRow(x, true)))));
      }
      root.replaceChildren(...top.concat(A.columns(parts, side)));
      restoreSourceScroll(root);
    }
  };
})();
