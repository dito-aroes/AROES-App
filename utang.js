/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : utang.js
 * Fungsi : Tagihan bersama (Shared Bill) dan Teman yang Berutang.
 *          Pengeluaran dicatat penuh. Porsi teman menjadi utang, dan
 *          pelunasannya dicatat sebagai pemasukan yang tertaut.
 * Data   : A.store.data.debts, satu baris per teman per tagihan.
 *          Nama teman hanya teks ketikan sendiri; avatar acak dari nama.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const t = (...args) => A.t(...args);
  const AVATARS = ['#3f86d6', '#6d6fc9', '#2f7f86', '#47689f', '#7283a6', '#6fa0c9', '#5a6fb0', '#3c8f9a', '#8a7fbf', '#4d7fa8'];

  /* ---------- Hitungan ---------- */
  const cents = (n) => Math.round(n * 100) / 100;
  A.debtWith = (debt, payments) => {
    const paid = cents(payments.reduce((sum, p) => sum + p.amount, 0));
    return Object.assign({}, debt, { payments: payments, paid: paid, status: paid >= debt.amount ? 'paid' : 'open' });
  };
  A.debtLeft = (debt) => Math.max(0, cents(debt.amount - (debt.paid || 0)));
  A.openDebts = (direction) => ((A.store.data.debts || []).filter((d) => d.direction === (direction || 'they') && d.status !== 'paid'));
  A.friendNames = () => {
    const seen = new Set();
    (A.store.data.debts || []).forEach((d) => seen.add(d.friend));
    return Array.from(seen).sort((a, b) => a.localeCompare(b));
  };

  /* Bagi rata dalam sen; sisa pembulatan masuk ke porsi pertama (kamu). */
  A.splitEvenly = (total, people) => {
    const each = Math.floor((total * 100) / people) / 100;
    const list = new Array(people).fill(each);
    list[0] = cents(total - each * (people - 1));
    return list;
  };

  /* Avatar acak yang sama untuk nama yang sama. */
  A.friendAvatar = (name, size) => {
    const text = String(name || '?').trim().toLowerCase();
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    const node = el('span', { class: 'friend-avatar' + (size === 'small' ? ' small' : ''), 'aria-hidden': 'true' }, (String(name || '?').trim()[0] || '?').toUpperCase());
    node.style.background = AVATARS[hash % AVATARS.length];
    return node;
  };

  const debtOps = (bill, extra) => {
    const now = new Date().toISOString();
    return bill.people.filter((p) => !p.me && p.amount > 0).map((p) => ({
      type: 'debtAdd',
      debt: {
        id: A.uid(), billId: bill.id, txId: bill.txId, title: bill.title, date: bill.date, friend: p.name.trim(), direction: 'they',
        amount: p.amount, paid: 0, payments: [], currency: bill.currency, status: 'open', createdAt: now, updatedAt: now
      }
    })).concat(extra || []);
  };

  /* ---------- Halaman Shared Bill ---------- */
  /* record: transaksi pengeluaran yang akan disimpan. onDone(ops): ops utang yang ikut disimpan. */
  A.openSharedBill = function (options) {
    const record = options.record;
    const total = record.amount;
    const code = record.currency || A.BASE;
    const state = { count: 2, even: true, error: '' };
    const people = [{ me: true, name: t('shared.you'), amount: 0, paid: true, input: null }, { me: false, name: '', amount: 0, paid: false, input: null }];
    let sheet = null;
    const list = el('div', { class: 'shared-list' });
    const hint = el('p', { class: 'field-hint shared-sum', role: 'status' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const count = el('output', { class: 'shared-count' });
    const names = A.friendNames();
    const datalist = el('datalist', { id: 'friend-names' }, names.map((n) => el('option', { value: n })));

    const setCount = (n) => {
      state.count = Math.max(2, Math.min(20, n));
      while (people.length < state.count) people.push({ me: false, name: '', amount: 0, paid: false, input: null });
      people.length = state.count;
      if (state.even) share();
      paint();
    };
    const share = () => { A.splitEvenly(total, people.length).forEach((v, i) => { people[i].amount = v; }); };
    const sumOf = () => cents(people.reduce((s, p) => s + (p.amount || 0), 0));
    const paintSum = () => {
      const diff = cents(total - sumOf());
      hint.textContent = diff === 0 ? t('shared.sumOk') : t(diff > 0 ? 'shared.sumLeft' : 'shared.sumOver', { amount: A.fmtMoney(Math.abs(diff), code) });
      hint.classList.toggle('warn', diff !== 0);
    };
    function paint() {
      count.textContent = String(people.length);
      list.replaceChildren(...people.map((p, i) => {
        let amountNode;
        if (state.even) amountNode = el('strong', { class: 'shared-amount' }, A.fmtMoney(p.amount, code));
        else {
          p.input = A.ui.moneyInput(p.amount || '', { class: 'shared-input', 'aria-label': t('shared.amount') });
          p.input.addEventListener('input', () => { p.amount = p.input.amount(); paintSum(); });
          amountNode = p.input;
        }
        const nameNode = p.me ? el('span', { class: 'shared-name me' }, p.name)
          : el('input', { type: 'text', class: 'shared-name-input', maxlength: '40', list: 'friend-names', placeholder: t('shared.name', { n: i }), value: p.name, 'aria-label': t('shared.name', { n: i }) });
        let face = A.friendAvatar(p.name || (p.me ? t('shared.you') : '?'));
        if (!p.me) {
          nameNode.addEventListener('input', () => {
            p.name = nameNode.value;
            const next = A.friendAvatar(p.name || '?');
            face.replaceWith(next);
            face = next;
          });
        }
        const paid = p.me ? el('span', { class: 'shared-check-gap' }) : el('button', {
          type: 'button', class: 'shared-check' + (p.paid ? ' on' : ''), role: 'checkbox', 'aria-checked': p.paid ? 'true' : 'false', 'aria-label': t('shared.paid'),
          onclick: () => { p.paid = !p.paid; paint(); }
        }, p.paid ? A.icon('check') : null);
        return el('div', { class: 'shared-row' }, face, nameNode, amountNode, paid);
      }));
      paintSum();
    }

    function save() {
      error.textContent = '';
      const fail = (m) => { error.textContent = m; };
      if (sumOf() !== cents(total)) return fail(t('shared.errSum'));
      const others = people.filter((p) => !p.me);
      if (others.some((p) => !p.name.trim())) return fail(t('shared.errName'));
      if (others.some((p) => !(p.amount > 0))) return fail(t('shared.errAmount'));
      const lower = others.map((p) => p.name.trim().toLowerCase());
      if (new Set(lower).size !== lower.length) return fail(t('shared.errSame'));
      const bill = { id: A.uid(), txId: record.id, title: record.note || A.categoryInfo(record.category, 'pengeluaran', A.store.data.settings).name, date: record.date, currency: code, people: people.map((p) => ({ me: p.me, name: p.name, amount: p.amount })) };
      /* Yang sudah membayar langsung dicatat sebagai pemasukan dan melunasi utangnya. */
      const ops = [];
      const now = new Date().toISOString();
      others.forEach((p) => {
        if (!p.paid) return;
        const incomeId = A.uid();
        const debtId = A.uid();
        ops.push({
          type: 'txAdd',
          tx: {
            id: incomeId, date: record.date, time: record.time || '', type: 'pemasukan', amount: p.amount, fee: 0, category: 'transfer_masuk', account: record.account, toAccount: '',
            currency: code, toAmount: 0, toCurrency: '', note: t('shared.paidNote', { name: p.name.trim(), title: bill.title }), source: 'manual', merchant: '', review: false, fxCurrency: '', fxAmount: 0, fxAuto: false,
            createdAt: now, updatedAt: now, raw: '', reminderId: ''
          }
        });
        ops.push({
          type: 'debtAdd',
          debt: {
            id: debtId, billId: bill.id, txId: bill.txId, title: bill.title, date: bill.date, friend: p.name.trim(), direction: 'they', amount: p.amount, paid: p.amount,
            payments: [{ txId: incomeId, amount: p.amount, date: record.date }], currency: code, status: 'paid', createdAt: now, updatedAt: now
          }
        });
      });
      const open = Object.assign({}, bill, { people: bill.people.map((p, i) => Object.assign({}, p, { amount: others.includes(people[i]) && people[i].paid ? 0 : p.amount })) });
      sheet.close();
      options.onDone(debtOps(open, ops));
    }

    share();
    paint();
    const body = el('div', { class: 'shared-body' },
      el('div', { class: 'tx-block' },
        el('div', { class: 'shared-head' }, el('span', null, record.note || A.categoryInfo(record.category, 'pengeluaran', A.store.data.settings).name), el('strong', null, A.fmtMoney(total, code))),
        el('div', { class: 'shared-line' }, el('span', null, t('shared.people')),
          el('div', { class: 'shared-stepper' },
            el('button', { type: 'button', class: 'chip', 'aria-label': '−', onclick: () => setCount(state.count - 1) }, '−'),
            count,
            el('button', { type: 'button', class: 'chip', 'aria-label': '+', onclick: () => setCount(state.count + 1) }, '+'))),
        A.ui.toggle(t('shared.even'), '', true, (on) => { state.even = on; if (on) share(); paint(); })),
      el('div', { class: 'tx-block' }, list, hint, el('p', { class: 'field-hint' }, t('shared.paidHint'))),
      datalist, error);
    sheet = A.ui.sheet({
      title: t('shared.title'), className: 'sheet-shared', body: body,
      footer: [el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: save }, t('common.save'))]
    });
    setCount(2);
  };

  /* ---------- Kartu di Beranda ---------- */
  A.friendsCard = function () {
    const open = A.openDebts('they');
    if (!open.length) return null;
    const code = open[0].currency;
    const sum = (list) => cents(list.reduce((s, d) => s + A.debtLeft(d), 0));
    const same = open.filter((d) => d.currency === code);
    const bills = new Set(open.map((d) => d.billId)).size;
    const friends = new Set(open.map((d) => d.friend.toLowerCase())).size;
    return el('button', { type: 'button', class: 'card friends-card', onclick: () => A.openFriends() },
      el('span', { class: 'friends-title' }, A.icon('users'), t('friends.title')),
      el('strong', { class: 'friends-total' }, A.money(sum(same), code)),
      el('span', { class: 'field-hint' }, t('friends.summary', { bills: bills, friends: friends })));
  };

  /* ---------- Daftar dan rincian ---------- */
  A.openFriends = function () {
    let sheet = null;
    const body = el('div', { class: 'friends-body' });
    const render = () => {
      const open = A.openDebts('they');
      const bills = [];
      open.forEach((d) => {
        let b = bills.find((x) => x.id === d.billId);
        if (!b) { b = { id: d.billId, title: d.title, date: d.date, currency: d.currency, list: [] }; bills.push(b); }
        b.list.push(d);
      });
      bills.sort((a, b) => (a.date < b.date ? 1 : -1));
      if (!bills.length) { body.replaceChildren(A.ui.empty('users', t('friends.emptyTitle'), t('friends.emptyText'))); return; }
      body.replaceChildren(...bills.map((b) => el('section', { class: 'friends-bill' },
        el('div', { class: 'friends-bill-head' }, el('strong', null, b.title), el('span', { class: 'field-hint' }, A.fmtDate(b.date, { day: 'numeric', month: 'short' }))),
        ...b.list.map((d) => debtRow(d)))));
    };
    const debtRow = (d) => {
      const partial = d.paid > 0;
      return el('div', { class: 'friend-row' },
        A.friendAvatar(d.friend),
        el('div', { class: 'friend-info' }, el('span', null, d.friend), el('span', { class: 'field-hint' }, partial ? t('friends.partial', { paid: A.fmtMoney(d.paid, d.currency) }) : t('friends.notPaid'))),
        el('strong', { class: 'friend-left' }, A.fmtMoney(A.debtLeft(d), d.currency)),
        el('button', { type: 'button', class: 'chip', onclick: () => markPaid(d) }, t('friends.markPaid')));
    };
    const markPaid = async (d) => {
      const choice = await A.ui.dialog({
        title: t('friends.markPaid'), text: d.friend + ' · ' + A.fmtMoney(A.debtLeft(d), d.currency),
        actions: [
          { label: t('friends.fromTx'), value: 'tx', style: 'btn-primary' },
          { label: t('friends.manual'), value: 'manual' },
          { label: t('common.cancel'), value: null }
        ]
      });
      if (choice === 'tx') pickTransaction(d);
      else if (choice === 'manual') {
        const left = A.debtLeft(d);
        A.openTxForm({ preset: { type: 'pemasukan', amount: left, currency: d.currency, category: 'transfer_masuk', note: t('shared.paidNote', { name: d.friend, title: d.title }), settle: d.id } });
      }
    };
    let stop = null;
    sheet = A.ui.sheet({ title: t('friends.title'), className: 'sheet-friends', body: body, onClose: () => { if (stop) stop(); } });
    stop = A.store.subscribe(render);
    render();
  };

  /* Pilih pemasukan yang sudah ada sebagai pelunasan. */
  function pickTransaction(d) {
    const used = new Set();
    (A.store.data.debts || []).forEach((x) => x.payments.forEach((p) => used.add(p.txId)));
    const cutoff = A.addDays(d.date, -3);
    const items = A.store.data.transactions
      .filter((x) => x.type === 'pemasukan' && A.currencyOf(x) === d.currency && !used.has(x.id) && x.date >= cutoff)
      .sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30);
    let sheet = null;
    const rows = items.length ? items.map((x) => el('button', {
      type: 'button', class: 'friend-pick', onclick: () => { sheet.close(); A.applyPayment(d, x); }
    }, el('span', null, (x.note || A.categoryInfo(x.category, x.type, A.store.data.settings).name)), el('span', { class: 'field-hint' }, A.fmtDate(x.date, { day: 'numeric', month: 'short' })), el('strong', null, A.fmtMoney(x.amount, d.currency))))
      : [A.ui.empty('inbox', t('friends.noIncomeTitle'), t('friends.noIncomeText'))];
    sheet = A.ui.sheet({ title: t('friends.fromTx'), body: el('div', { class: 'friend-picks' }, el('p', { class: 'field-hint' }, d.friend + ' · ' + A.fmtMoney(A.debtLeft(d), d.currency)), ...rows) });
  }

  /* Menautkan pemasukan ke utang; selisih kurang berarti sisa utang tetap. */
  A.applyPayment = function (debt, tx, amount) {
    const current = (A.store.data.debts || []).find((x) => x.id === debt.id) || debt;
    const payments = current.payments.filter((p) => p.txId !== tx.id).concat({ txId: tx.id, amount: cents(amount || tx.amount), date: tx.date });
    A.ui.saveFeedback(A.store.enqueue({ type: 'debtUpdate', debt: A.debtWith(current, payments) }), t('friends.paidSaved'));
  };
  A.unlinkPayment = function (txId) {
    const ops = (A.store.data.debts || []).filter((x) => x.payments.some((p) => p.txId === txId))
      .map((x) => ({ type: 'debtUpdate', debt: A.debtWith(x, x.payments.filter((p) => p.txId !== txId)) }));
    if (ops.length) A.store.enqueueMany(ops);
  };
})();
