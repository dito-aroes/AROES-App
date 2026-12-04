/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-dana.js
 * Fungsi : Menu Dana: total semua sumber dana, rincian per sumber, mata
 *          uang tiap sumber, isi saldo saat ini (ketik atau dari
 *          screenshot), pindah dana, talangan teman dari split bill, dan
 *          tambah sumber dana.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  A.pages = A.pages || {};
  /* Nama yang sedang diketik tidak boleh hilang saat layar digambar ulang. */
  const draft = { name: '', currency: '' };

  function save(patch, message) {
    return A.ui.saveFeedback(A.store.enqueue({ type: 'settings', patch: patch }), message || A.t('set.saved'));
  }

  const month = (today) => A.insights.range('month', today);
  const isUsed = (id) => A.store.data.transactions.some((t) => A.insights.involves(t, id));
  const nameTaken = (name, exceptId) => A.accountList(A.store.data.settings)
    .some((a) => a.id !== exceptId && (a.name.toLowerCase() === name.toLowerCase() || a.short.toLowerCase() === name.toLowerCase()));

  /* ---------- Talangan teman ---------- */
  /* Per mata uang; "pending" hanya yang masih harus dibayar teman. */
  const owedList = () => A.insights.owed(A.store.data.transactions, A.accountInfo('talangan', A.store.data.settings));
  const owedPending = () => owedList().filter((x) => x.balance > 0);
  const owedIn = (code) => (owedList().find((x) => x.currency === code) || { balance: 0 }).balance;
  const owedText = (list) => list.map((x) => A.money(x.balance, x.currency)).join(', ');

  /* Uang dari teman: sebesar talangan menjadi pindah dana, kelebihannya
     tetap pemasukan. */
  A.owedRepayment = function (income, owed) {
    const received = A.cents(income.amount - (income.fee || 0));
    const back = Math.min(received, owed);
    const base = Object.assign({}, income, { fee: 0, review: false, toAmount: 0, toCurrency: '', updatedAt: new Date().toISOString() });
    delete base.attachments;
    const ops = [{ type: 'txUpdate', tx: Object.assign({}, base, { type: 'pindah', category: 'antar_rekening', account: 'talangan', toAccount: income.account, amount: back }) }];
    if (received > back) ops.push({ type: 'txAdd', tx: Object.assign({}, base, { id: A.uid(), amount: A.cents(received - back), raw: '' }) });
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
      const pending = owedPending();
      numbers.replaceChildren(el('div', null,
        el('div', { class: 'hero-label' }, A.eyeLabel(t(pending.length ? 'owed.pending' : 'owed.settled'))),
        pending.length ? pending.map((x) => A.bigMoney(x.balance, x.currency)) : A.bigMoney(0, A.mainCurrency()),
        el('p', { class: 'field-hint' }, t('owed.explain'))));
      paidBack.hidden = !pending.length || !picker.hidden;
    }

    async function mark(income) {
      const code = A.currencyOf(income);
      const owed = owedIn(code);
      if (!(owed > 0)) return;
      const info = A.categoryInfo(income.category, income.type, S.data.settings);
      const desc = [income.merchant || income.note || info.name, A.fmtMoney(income.amount, code), A.fmtDate(income.date)].join(', ');
      const received = income.amount - (income.fee || 0);
      const yes = await A.ui.confirm({
        title: t('owed.confirmTitle'), confirmLabel: t('owed.confirm'), danger: false,
        text: received > owed ? t('owed.confirmSplit', { desc: desc, owed: A.fmtMoney(owed, code), rest: A.fmtMoney(received - owed, code) }) : t('owed.confirmText', { desc: desc })
      });
      if (!yes) return;
      sheet.close();
      A.ui.saveFeedback(S.enqueueMany(A.owedRepayment(income, owed)), t('owed.done'));
    }

    function drawPicker() {
      const since = A.addDays(A.today(), -45);
      const incomes = A.insights.sortRecent(S.data.transactions)
        .filter((x) => x.type === 'pemasukan' && x.account && A.isMoneyAccount(x.account) && x.date >= since && x.amount > (x.fee || 0) && owedIn(A.currencyOf(x)) > 0)
        .slice(0, 15);
      picker.replaceChildren(
        el('h3', null, t('owed.pick')),
        incomes.length ? el('ul', { class: 'list' }, incomes.map((x) => {
          const info = A.categoryInfo(x.category, x.type, S.data.settings);
          return el('li', null, el('button', { type: 'button', class: 'tx', onclick: () => mark(x) },
            el('span', { class: 'tx-icon pemasukan' }, A.icon(info.icon)),
            el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, x.merchant || x.note || info.name),
              el('span', { class: 'tx-sub' }, el('span', null, A.accountRoute(x, S.data.settings) + ', ' + A.fmtDate(x.date, { day: 'numeric', month: 'short' })))),
            el('span', { class: 'tx-amount pemasukan' }, A.money(x.amount, A.currencyOf(x)))));
        })) : el('p', { class: 'muted' }, t('owed.noIncome')),
        el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { sheet.close(); A.openTxForm({ preset: { type: 'pindah', account: 'talangan', currency: owedPending().length ? owedPending()[0].currency : '' } }); } }, t('owed.manual')));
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
      const code = current.currency;
      const main = A.mainCurrency();
      const flow = A.insights.accountFlow(S.data.transactions, id, month(today));
      const balance = A.insights.balanceOf(S.data.transactions, current);
      const row = (label, value) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, A.money(value, code)));
      numbers.replaceChildren(...[
        el('div', null,
          el('div', { class: 'hero-label' }, A.eyeLabel(t('acc.balance'))),
          A.bigMoney(balance, code),
          code !== main && balance ? el('p', { class: 'estimate-line' }, A.estimateLine([{ currency: code, amount: balance }], main, 'cur.approx')) : null,
          el('p', { class: 'field-hint' }, current.opening === null ? t('acc.noOpeningLong') : t('acc.setOn', { date: A.fmtDate(current.openingDate) }))),
        current.number ? A.ui.numberLine(current) : null,
        el('dl', { class: 'insights flat', 'aria-label': t('acc.thisMonth') },
          row(t('acc.monthIn'), flow.income), row(t('acc.monthOut'), flow.expense),
          row(t('acc.transferIn'), flow.transferIn), row(t('acc.transferOut'), flow.transferOut))
      ].filter(Boolean));
    }

    /* Mengganti mata uang tidak mengonversi apa pun, jadi selalu diperingatkan. */
    async function changeCurrency(code) {
      const warning = t('cur.changeText', { before: A.fmtMoney(100000, account.currency), after: A.fmtMoney(100000, code) });
      /* Notifikasi bank dan dompet digital bawaan selalu bernominal rupiah. */
      const notif = account.builtIn && id !== 'tunai' && code !== A.BASE ? ' ' + t('cur.changeNotif', { name: account.name }) : '';
      const yes = await A.ui.confirm({
        title: t('cur.changeTitle', { name: account.name, code: code }), text: warning + notif,
        confirmLabel: t('cur.changeDo', { code: code }), danger: false
      });
      if (!yes) return currencyButton.set(account.currency);
      sheet.close();
      save({ account: { id: id, currency: code } }, t('cur.changed', { name: account.name, code: code }));
      A.openAccountSheet(id);
    }
    const currencyButton = A.currencyButton(account.currency, changeCurrency, t('acc.currency'));
    const currencyRow = el('div', { class: 'cur-field' },
      el('div', { class: 'row-text' }, el('span', { class: 'row-title' }, t('acc.currency')), el('span', { class: 'row-hint' }, A.currencyName(account.currency))),
      currencyButton);

    const amount = A.ui.moneyInput(null);
    const amountError = el('p', { class: 'form-error', role: 'alert' });
    amount.addEventListener('input', () => { amountError.textContent = ''; });
    function saveBalance() {
      if (!amount.value) { amountError.textContent = t('acc.errBalance'); return A.ui.shake(amount); }
      const patch = { account: { id: id, opening: amount.amount(), openingDate: A.today(), openingAt: new Date().toISOString() } };
      sheet.close();
      save(patch, t('acc.balanceSaved', { name: account.name }));
    }

    /* Jenis sumber bawaan sudah tetap; buatan sendiri bisa diganti. */
    const kindBox = account.builtIn ? null : el('div', { class: 'field' },
      el('span', { class: 'label' }, t('acc.kind')),
      kindPicker(account.kind, (kind) => {
        sheet.close();
        save({ account: { id: id, kind: kind } }, t('acc.kindSaved', { name: account.name }));
        A.openAccountSheet(id);
      }));

    let numberBox = null;
    if (A.takesNumber(id)) {
      const input = el('input', {
        type: 'text', maxlength: '40', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', class: 'acct-input',
        inputmode: A.isWallet(id) ? 'tel' : account.builtIn ? 'numeric' : 'text', value: account.number || ''
      });
      const numberError = el('p', { class: 'form-error', role: 'alert' });
      input.addEventListener('input', () => { numberError.textContent = ''; });
      const saveNumber = () => {
        const value = input.value.trim();
        if (!A.validAccountNumber(value)) { numberError.textContent = A.errorText('invalid_account_number'); return A.ui.shake(input); }
        if (A.fullCardNumber(account.kind, value)) { numberError.textContent = A.errorText('invalid_card_number'); return A.ui.shake(input); }
        input.blur();
        save({ account: { id: id, number: value } }, t(value ? 'acc.numberSaved' : 'acc.numberRemoved', { name: account.name }));
        showNumbers();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveNumber(); });
      numberBox = el('div', { class: 'acc-number' },
        el('div', { class: 'field-with-button' }, A.ui.field(A.numberLabel(id), input),
          el('button', { type: 'button', class: 'btn btn-secondary', 'aria-label': t('acc.numberSave'), onclick: saveNumber }, t('common.save'))),
        numberError,
        el('p', { class: 'field-hint' }, A.numberHint(id)));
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
        currencyRow,
        kindBox,
        el('div', { class: 'acc-opening' },
          A.ui.field(t('acc.currentBalance') + ' (' + account.currency + ')', amount, t('acc.currentHint')),
          amountError,
          el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: saveBalance }, t('acc.saveBalance')),
          el('button', { type: 'button', class: 'btn btn-quiet btn-block', onclick: () => { sheet.close(); A.openScan({ kind: 'balance', account: id }); } }, A.icon('camera'), t('scan.fromBalance'))),
        el('div', { class: 'two-cols' },
          el('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { sheet.close(); A.showHistory({ account: id }); } }, A.icon('navList'), t('acc.seeTx')),
          el('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { sheet.close(); A.openTxForm({ preset: { type: 'pindah', account: id } }); } }, A.icon('swap'), t('acc.transfer'))),
        numberBox,
        A.ui.toggle(t('acc.use'), t('acc.useHint'), account.active, (v) => save({ account: { id: id, active: v } })),
        own
      ]
    });
  };

  /* ---------- Halaman ---------- */
  function totalCard(data, accounts, today) {
    const t = A.t;
    const main = A.mainCurrency();
    const all = A.insights.summarize(A.insights.inCurrency(data.transactions, main), month(today));
    const pending = owedPending();
    return el('section', { class: 'hero' },
      el('div', { class: 'hero-balance' },
        el('div', { class: 'hero-label' }, A.eyeLabel(t('acc.total')), el('span', { class: 'hero-range' }, t('acc.count', { n: accounts.length }))),
        A.bigMoney(A.insights.totalBalance(data.transactions, accounts, main), main),
        A.otherBalances(A.insights.balances(data.transactions, accounts), main),
        el('p', { class: 'fee-note' }, t('acc.monthFlow', { in: A.money(all.income, main), out: A.money(all.expense, main) })),
        pending.length ? el('p', { class: 'fee-note' }, t('owed.total', { amount: owedText(pending) })) : null));
  }

  /* Panjang batang dibandingkan lewat kurs; tanpa kurs, per mata uang. */
  function shares(rows) {
    const main = A.mainCurrency();
    const converted = rows.map((r) => A.convert(r.balance, r.account.currency, main));
    const comparable = converted.every((v) => v !== null);
    return rows.map((r, i) => {
      const value = comparable ? converted[i] : r.balance;
      const peak = Math.max(1, ...rows.map((x, j) => (comparable ? converted[j] : x.account.currency === r.account.currency ? x.balance : 0)));
      return value > 0 ? Math.max(2, (value / peak) * 100) : 0;
    });
  }

  function accountRow(data, account, balance, share, today) {
    const t = A.t;
    const flow = A.insights.accountFlow(data.transactions, account.id, month(today));
    const fill = el('span', { class: 'fund-fill' });
    fill.style.width = share + '%';
    const sub = account.opening === null
      ? el('span', { class: 'tx-sub' }, el('span', { class: 'badge' }, t('acc.noOpening')))
      : el('span', { class: 'tx-sub' }, el('span', null, flow.income + flow.transferIn + flow.expense + flow.transferOut
        ? t('acc.rowFlow', { in: A.moneyShort(flow.income + flow.transferIn), out: A.moneyShort(flow.expense + flow.transferOut) })
        : t('acc.quiet')));
    return el('li', null, el('button', { type: 'button', class: 'fund', dataset: { account: account.id }, onclick: () => A.openAccountSheet(account.id) },
      el('span', { class: 'tx-icon' }, A.icon(account.icon)),
      el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, account.name), sub),
      el('span', { class: 'tx-amount' + (balance < 0 && !A.privacy.hidden ? ' negative' : '') }, A.money(balance, account.currency)),
      el('span', { class: 'fund-bar', 'aria-hidden': 'true' }, fill)),
      account.number ? A.ui.numberLine(account) : null);
  }

  function owedSection(data) {
    const t = A.t;
    if (!A.insights.usesOwed(data.transactions)) return null;
    const pending = owedPending();
    const rows = pending.length ? pending : [{ currency: A.mainCurrency(), balance: 0 }];
    return A.section(t('owed.title'), null, el('ul', { class: 'list' }, rows.map((x) => el('li', null,
      el('button', { type: 'button', class: 'fund owed', dataset: { account: 'talangan' }, onclick: () => A.openAccountSheet('talangan') },
        el('span', { class: 'tx-icon' }, A.icon('people')),
        el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, t(pending.length ? 'owed.pending' : 'owed.settled'))),
        el('span', { class: 'tx-amount' }, A.money(x.balance, x.currency)))))));
  }

  /* Pilihan jenis dengan ikonnya. picker.set(jenis) menandai tanpa memanggil onPick. */
  function kindPicker(value, onPick) {
    const t = A.t;
    let current = value;
    const hint = el('p', { class: 'field-hint', 'aria-live': 'polite' });
    const buttons = A.ACCOUNT_KINDS.map((kind) => el('button', {
      type: 'button', role: 'radio', class: 'cat', dataset: { kind: kind },
      onclick: () => { if (kind === current) return onPick(kind, true); set(kind); onPick(kind); }
    }, el('span', { class: 'cat-icon' }, A.icon(A.kindIcon(kind))), el('span', { class: 'cat-name' }, t('kind.' + kind))));
    function set(kind) {
      current = kind;
      buttons.forEach((b) => {
        const on = b.dataset.kind === kind;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      hint.textContent = kind ? t('kind.' + kind + '.hint') : t('acc.kindHint');
    }
    const grid = el('div', { class: 'kind-grid', role: 'radiogroup', 'aria-label': t('acc.kind') }, buttons);
    const node = el('div', { class: 'kind-pick' }, grid, hint);
    node.set = set;
    node.chosen = () => current;
    set(value);
    return node;
  }

  function addForm() {
    const t = A.t;
    const input = el('input', { type: 'text', maxlength: '24', placeholder: t('acc.addPh'), 'aria-label': t('acc.add'), value: draft.name });
    const kinds = kindPicker(draft.kind, (kind) => { draft.kind = kind; draft.picked = true; });
    input.addEventListener('input', () => {
      draft.name = input.value;
      /* Selama belum dipilih sendiri, jenisnya mengikuti nama. */
      if (!draft.picked) { draft.kind = A.guessKind(input.value); kinds.set(draft.kind); }
    });
    const currency = A.currencyButton(draft.currency || A.mainCurrency(), (code) => { draft.currency = code; }, t('acc.currency'));
    const form = el('form', { class: 'add-source', novalidate: true }, input, kinds,
      el('div', { class: 'add-row' }, currency, el('button', { type: 'submit', class: 'btn btn-secondary' }, t('common.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = input.value.trim();
      if (!value) { A.ui.toast(t('acc.errName'), 'error'); return A.ui.shake(input); }
      if (nameTaken(value)) { A.ui.toast(t('acc.errDup'), 'error'); return A.ui.shake(input); }
      const kind = kinds.chosen();
      if (!kind) { A.ui.toast(t('acc.errKind'), 'error'); return A.ui.shake(kinds); }
      const id = 'a_' + A.uid().replace(/[^a-z0-9]/g, '').slice(0, 12);
      Object.assign(draft, { name: '', currency: '', kind: '', picked: false });
      input.blur();
      save({ account: { id: id, name: value, active: true, kind: kind, currency: currency.chosen() } }, t('acc.added'));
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
      const widths = shares(rows);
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
          ? el('ul', { class: 'list' }, rows.map((r, i) => accountRow(data, r.account, r.balance, widths[i], today)))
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
