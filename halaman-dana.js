/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-dana.js
 * Fungsi : Menu Dana: total semua sumber dana, rincian per sumber, isi
 *          saldo saat ini (ketik atau dari screenshot), pindah dana,
 *          talangan teman dari split bill, dan tambah sumber dana.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  A.pages = A.pages || {};
  /* Nama yang sedang diketik tidak boleh hilang saat layar digambar ulang. */
  const draft = { name: '' };

  function save(patch, message) {
    return A.ui.saveFeedback(A.store.enqueue({ type: 'settings', patch: patch }), message || A.t('set.saved'));
  }

  const month = (today) => A.insights.range('month', today);
  const isUsed = (id) => A.store.data.transactions.some((t) => A.insights.involves(t, id));
  const nameTaken = (name, exceptId) => A.accountList(A.store.data.settings)
    .some((a) => a.id !== exceptId && (a.name.toLowerCase() === name.toLowerCase() || a.short.toLowerCase() === name.toLowerCase()));

  /* ---------- Talangan teman ---------- */
  const owedBalance = () => A.insights.balanceOf(A.store.data.transactions, A.accountInfo('talangan', A.store.data.settings));

  /* Uang dari teman: sebesar talangan menjadi pindah dana, kelebihannya
     tetap pemasukan. */
  A.owedRepayment = function (income, owed) {
    const received = income.amount - (income.fee || 0);
    const back = Math.min(received, owed);
    const base = Object.assign({}, income, { fee: 0, review: false, updatedAt: new Date().toISOString() });
    delete base.attachments;
    const ops = [{ type: 'txUpdate', tx: Object.assign({}, base, { type: 'pindah', category: 'antar_rekening', account: 'talangan', toAccount: income.account, amount: back }) }];
    if (received > back) ops.push({ type: 'txAdd', tx: Object.assign({}, base, { id: A.uid(), amount: received - back, raw: '' }) });
    return ops;
  };

  function openOwed() {
    const t = A.t;
    const S = A.store;
    let sheet = null;
    const numbers = el('div', { class: 'acc-summary' });
    const picker = el('div', { class: 'owed-pick', hidden: true });
    const paidBack = el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => { picker.hidden = false; paidBack.hidden = true; drawPicker(); } }, t('owed.received'));

    function showNumbers() {
      const owed = owedBalance();
      numbers.replaceChildren(el('div', null,
        el('p', { class: 'hero-label' }, el('span', null, t(owed > 0 ? 'owed.pending' : 'owed.settled'))),
        A.bigMoney(owed),
        el('p', { class: 'field-hint' }, t('owed.explain'))));
      paidBack.hidden = owed <= 0 || !picker.hidden;
    }

    async function mark(income) {
      const owed = owedBalance();
      if (!(owed > 0)) return;
      const info = A.categoryInfo(income.category, income.type, S.data.settings);
      const desc = [income.merchant || income.note || info.name, A.fmtRp(income.amount), A.fmtDate(income.date)].join(', ');
      const received = income.amount - (income.fee || 0);
      const yes = await A.ui.confirm({
        title: t('owed.confirmTitle'), confirmLabel: t('owed.confirm'), danger: false,
        text: received > owed ? t('owed.confirmSplit', { desc: desc, owed: A.fmtRp(owed), rest: A.fmtRp(received - owed) }) : t('owed.confirmText', { desc: desc })
      });
      if (!yes) return;
      sheet.close();
      A.ui.saveFeedback(S.enqueueMany(A.owedRepayment(income, owed)), t('owed.done'));
    }

    function drawPicker() {
      const since = A.addDays(A.today(), -45);
      const incomes = A.insights.sortRecent(S.data.transactions)
        .filter((x) => x.type === 'pemasukan' && x.account && A.isMoneyAccount(x.account) && x.date >= since && x.amount > (x.fee || 0))
        .slice(0, 15);
      picker.replaceChildren(
        el('h3', null, t('owed.pick')),
        incomes.length ? el('ul', { class: 'list' }, incomes.map((x) => {
          const info = A.categoryInfo(x.category, x.type, S.data.settings);
          return el('li', null, el('button', { type: 'button', class: 'tx', onclick: () => mark(x) },
            el('span', { class: 'tx-icon pemasukan' }, A.icon(info.icon)),
            el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, x.merchant || x.note || info.name),
              el('span', { class: 'tx-sub' }, el('span', null, A.accountRoute(x, S.data.settings) + ', ' + A.fmtDate(x.date, { day: 'numeric', month: 'short' })))),
            el('span', { class: 'tx-amount pemasukan' }, A.money(x.amount))));
        })) : el('p', { class: 'muted' }, t('owed.noIncome')),
        el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { sheet.close(); A.openTxForm({ preset: { type: 'pindah', account: 'talangan' } }); } }, t('owed.manual')));
    }

    const onPrivacy = () => { showNumbers(); if (!picker.hidden) drawPicker(); };
    document.addEventListener('arus-privacy', onPrivacy);
    showNumbers();
    sheet = A.ui.sheet({
      title: t('owed.title'),
      className: 'sheet-form',
      onClose: () => document.removeEventListener('arus-privacy', onPrivacy),
      body: [numbers, paidBack, picker,
        el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { sheet.close(); A.showHistory({ account: 'talangan' }); } }, A.icon('navList'), t('acc.seeTx'))]
    });
  }

  /* ---------- Panel satu sumber dana ---------- */
  A.openAccountSheet = function (id) {
    if (id === 'talangan') return openOwed();
    const t = A.t;
    const S = A.store;
    const account = A.accountInfo(id, S.data.settings);
    const today = A.today();
    let sheet = null;
    const numbers = el('div', { class: 'acc-summary' });

    function showNumbers() {
      const current = A.accountInfo(id, S.data.settings);
      const flow = A.insights.accountFlow(S.data.transactions, id, month(today));
      const row = (label, value) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, A.money(value)));
      numbers.replaceChildren(
        el('div', null,
          el('p', { class: 'hero-label' }, el('span', null, t('acc.balance'))),
          A.bigMoney(A.insights.balanceOf(S.data.transactions, current)),
          el('p', { class: 'field-hint' }, current.opening === null ? t('acc.noOpeningLong') : t('acc.setOn', { date: A.fmtDate(current.openingDate) }))),
        el('dl', { class: 'insights flat', 'aria-label': t('acc.thisMonth') },
          row(t('acc.monthIn'), flow.income), row(t('acc.monthOut'), flow.expense),
          row(t('acc.transferIn'), flow.transferIn), row(t('acc.transferOut'), flow.transferOut)));
    }

    const amount = A.ui.moneyInput(null);
    const amountError = el('p', { class: 'form-error', role: 'alert' });
    amount.addEventListener('input', () => { amountError.textContent = ''; });
    function saveBalance() {
      if (!amount.value) { amountError.textContent = t('acc.errBalance'); return A.ui.shake(amount); }
      const patch = { account: { id: id, opening: amount.amount(), openingDate: A.today(), openingAt: new Date().toISOString() } };
      sheet.close();
      save(patch, t('acc.balanceSaved', { name: account.name }));
    }

    const own = [];
    if (!account.builtIn) {
      const name = el('input', { type: 'text', maxlength: '24', value: account.name });
      own.push(
        el('div', { class: 'field-with-button' }, A.ui.field(t('acc.name'), name),
          el('button', {
            type: 'button', class: 'btn btn-secondary', onclick: () => {
              const value = name.value.trim();
              if (!value) return A.ui.shake(name);
              if (nameTaken(value, id)) { A.ui.toast(t('acc.errDup'), 'error'); return A.ui.shake(name); }
              sheet.close();
              save({ account: { id: id, name: value } });
            }
          }, t('acc.rename'))),
        isUsed(id)
          ? el('p', { class: 'field-hint' }, t('acc.inUse'))
          : el('button', {
            type: 'button', class: 'btn btn-link-danger', onclick: async () => {
              const yes = await A.ui.confirm({ title: t('acc.removeTitle', { name: account.name }), text: t('acc.removeText') });
              if (!yes) return;
              sheet.close();
              save({ removeAccount: id });
            }
          }, A.icon('trash'), t('acc.remove')));
    }

    const onPrivacy = () => showNumbers();
    document.addEventListener('arus-privacy', onPrivacy);
    showNumbers();
    sheet = A.ui.sheet({
      title: account.name,
      className: 'sheet-form',
      onClose: () => document.removeEventListener('arus-privacy', onPrivacy),
      body: [
        numbers,
        el('div', { class: 'acc-opening' },
          A.ui.field(t('acc.currentBalance') + ' (Rp)', amount, t('acc.currentHint')),
          amountError,
          el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: saveBalance }, t('acc.saveBalance')),
          el('button', { type: 'button', class: 'btn btn-quiet btn-block', onclick: () => { sheet.close(); A.openScan({ kind: 'balance', account: id }); } }, A.icon('camera'), t('scan.fromBalance'))),
        el('div', { class: 'two-cols' },
          el('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { sheet.close(); A.showHistory({ account: id }); } }, A.icon('navList'), t('acc.seeTx')),
          el('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { sheet.close(); A.openTxForm({ preset: { type: 'pindah', account: id } }); } }, A.icon('swap'), t('acc.transfer'))),
        A.ui.toggle(t('acc.use'), t('acc.useHint'), account.active, (v) => save({ account: { id: id, active: v } })),
        own
      ]
    });
  };

  /* ---------- Halaman ---------- */
  function totalCard(data, accounts, today) {
    const t = A.t;
    const all = A.insights.summarize(data.transactions, month(today));
    return el('section', { class: 'hero' },
      el('div', { class: 'hero-balance' },
        el('p', { class: 'hero-label' }, el('span', null, t('acc.total')), el('span', { class: 'hero-range' }, t('acc.count', { n: accounts.length }))),
        A.bigMoney(A.insights.totalBalance(data.transactions, accounts)),
        el('p', { class: 'fee-note' }, t('acc.monthFlow', { in: A.money(all.income), out: A.money(all.expense) })),
        owedBalance() > 0 ? el('p', { class: 'fee-note' }, t('owed.total', { amount: A.money(owedBalance()) })) : null));
  }

  function accountRow(data, account, balance, peak, today) {
    const t = A.t;
    const flow = A.insights.accountFlow(data.transactions, account.id, month(today));
    const fill = el('span', { class: 'fund-fill' });
    fill.style.width = (balance > 0 ? Math.max(2, (balance / peak) * 100) : 0) + '%';
    const sub = account.opening === null
      ? el('span', { class: 'tx-sub' }, el('span', { class: 'badge' }, t('acc.noOpening')))
      : el('span', { class: 'tx-sub' }, el('span', null, flow.income + flow.transferIn + flow.expense + flow.transferOut
        ? t('acc.rowFlow', { in: A.moneyShort(flow.income + flow.transferIn), out: A.moneyShort(flow.expense + flow.transferOut) })
        : t('acc.quiet')));
    return el('li', null, el('button', { type: 'button', class: 'fund', dataset: { account: account.id }, onclick: () => A.openAccountSheet(account.id) },
      el('span', { class: 'tx-icon' }, A.icon(account.icon)),
      el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, account.name), sub),
      el('span', { class: 'tx-amount' + (balance < 0 && !A.privacy.hidden ? ' negative' : '') }, A.money(balance)),
      el('span', { class: 'fund-bar', 'aria-hidden': 'true' }, fill)));
  }

  function owedSection(data) {
    const t = A.t;
    if (!A.insights.usesOwed(data.transactions)) return null;
    const owed = owedBalance();
    return A.section(t('owed.title'), null, el('ul', { class: 'list' }, el('li', null,
      el('button', { type: 'button', class: 'fund owed', dataset: { account: 'talangan' }, onclick: () => A.openAccountSheet('talangan') },
        el('span', { class: 'tx-icon' }, A.icon('people')),
        el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, t(owed > 0 ? 'owed.pending' : 'owed.settled'))),
        el('span', { class: 'tx-amount' }, A.money(owed))))));
  }

  function addForm() {
    const t = A.t;
    const input = el('input', { type: 'text', maxlength: '24', placeholder: t('acc.addPh'), 'aria-label': t('acc.add'), value: draft.name });
    input.addEventListener('input', () => { draft.name = input.value; });
    const form = el('form', { class: 'add-row', novalidate: true }, input, el('button', { type: 'submit', class: 'btn btn-secondary' }, t('common.add')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = input.value.trim();
      if (!value) { A.ui.toast(t('acc.errName'), 'error'); return A.ui.shake(input); }
      if (nameTaken(value)) { A.ui.toast(t('acc.errDup'), 'error'); return A.ui.shake(input); }
      const id = 'a_' + A.uid().replace(/[^a-z0-9]/g, '').slice(0, 12);
      draft.name = '';
      input.blur();
      save({ account: { id: id, name: value, active: true } }, t('acc.added'));
      A.refresh();
    });
    return form;
  }

  A.pages.dana = {
    render: function (root) {
      const t = A.t;
      const data = A.store.data;
      const today = A.today();
      const list = A.accountList(data.settings).filter((a) => A.isMoneyAccount(a.id));
      const accounts = list.filter((a) => a.active);
      const inactive = list.filter((a) => !a.active);
      const rows = accounts.map((a) => ({ account: a, balance: A.insights.balanceOf(data.transactions, a) }));
      const peak = Math.max(1, ...rows.map((r) => r.balance));
      const unassigned = data.transactions.filter(A.insights.unassigned).length;
      const missing = accounts.filter((a) => a.opening === null).length;

      const parts = [
        el('div', { class: 'page-head' }, el('h1', null, t('acc.title')),
          el('button', { type: 'button', class: 'btn btn-small btn-secondary', onclick: () => A.openTxForm({ preset: { type: 'pindah' } }) }, A.icon('swap'), t('acc.transfer'))),
        totalCard(data, accounts, today),
        unassigned ? el('button', { type: 'button', class: 'notice warn', onclick: () => A.showHistory({ account: 'none' }) },
          el('span', null, t('acc.unassigned', { n: unassigned })), el('strong', null, t('acc.unassignedAction'))) : null,
        missing ? el('p', { class: 'notice info' }, t('acc.openingAll')) : null,
        rows.length
          ? el('ul', { class: 'list' }, rows.map((r) => accountRow(data, r.account, r.balance, peak, today)))
          : A.ui.empty('wallet', t('acc.noneTitle'), t('acc.noneText')),
        owedSection(data),
        A.section(t('acc.add'), null, addForm()),
        inactive.length ? el('details', { class: 'filters' },
          el('summary', null, t('acc.inactive', { n: inactive.length })),
          el('ul', { class: 'list' }, inactive.map((a) => el('li', null,
            el('button', { type: 'button', class: 'fund off', dataset: { account: a.id }, onclick: () => A.openAccountSheet(a.id) },
              el('span', { class: 'tx-icon' }, A.icon(a.icon)),
              el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, a.name))))))) : null,
        el('p', { class: 'footnote' }, t('acc.walletNote'))
      ];
      root.replaceChildren(...parts.filter(Boolean));
    }
  };
})();
