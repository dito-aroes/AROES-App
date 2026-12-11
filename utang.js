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

  /* ---------- Halaman Shared Bill ---------- */
  /* record: transaksi pengeluaran yang akan disimpan. onDone(ops): ops utang yang ikut disimpan.
     Dua kartu: nominal transaksi dan biaya admin, masing-masing punya jumlah orang dan Bagi Rata sendiri. */
  A.openSharedBill = function (options) {
    const record = options.record;
    const food = record.amount;
    const fee = record.fee || 0;
    const code = record.currency || A.BASE;
    const title = record.note || A.categoryInfo(record.category, 'pengeluaran', A.store.data.settings).name;
    const state = { count: 2, feeCount: 2, even: true, feeEven: true };
    const people = [{ me: true, name: t('shared.you'), food: 0, fee: 0, paid: false }, { me: false, name: '', food: 0, fee: 0, paid: false }];
    let sheet = null;
    const list = el('div', { class: 'shared-list' });
    const hint = el('p', { class: 'field-hint shared-sum', role: 'status' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const count = el('output', { class: 'shared-count' });
    const feeCount = el('output', { class: 'shared-count' });
    const datalist = el('datalist', { id: 'friend-names' }, A.friendNames().map((n) => el('option', { value: n })));

    const cents2 = (n) => cents(n || 0);
    const sumOf = (key) => cents(people.reduce((s, p) => s + (p[key] || 0), 0));
    function share() {
      if (state.even) A.splitEvenly(food, people.length).forEach((v, i) => { people[i].food = v; });
      if (fee > 0 && state.feeEven) {
        const n = Math.min(state.feeCount, people.length);
        const parts = A.splitEvenly(fee, n);
        people.forEach((p, i) => { p.fee = i < n ? parts[i] : 0; });
      }
    }
    function setCount(n) {
      state.count = Math.max(2, Math.min(20, n));
      while (people.length < state.count) people.push({ me: false, name: '', food: 0, fee: 0, paid: false });
      people.length = state.count;
      state.feeCount = Math.min(state.feeCount, state.count);
      share();
      paint();
    }
    function setFeeCount(n) {
      state.feeCount = Math.max(2, Math.min(state.count, n));
      share();
      paint();
    }
    function paintSum() {
      const line = (label, total, key) => {
        const diff = cents(total - sumOf(key));
        return diff === 0 ? '' : label + ': ' + t(diff > 0 ? 'shared.sumLeft' : 'shared.sumOver', { amount: A.fmtMoney(Math.abs(diff), code) });
      };
      const text = [line(title, food, 'food'), fee > 0 ? line(t('shared.feeTitle'), fee, 'fee') : ''].filter(Boolean).join(' ');
      hint.textContent = text || t('shared.sumOk');
      hint.classList.toggle('warn', !!text);
    }
    function amountCell(p) {
      const parts = [{ key: 'food', label: title, even: state.even }];
      if (fee > 0) parts.push({ key: 'fee', label: t('shared.feeTitle'), even: state.feeEven });
      if (parts.every((x) => x.even)) return el('strong', { class: 'shared-amount' }, A.fmtMoney(cents2(p.food) + cents2(p.fee), code));
      return el('div', { class: 'shared-amounts' }, parts.map((x) => {
        if (!x.even) {
          const input = A.ui.moneyInput(p[x.key] || '', { class: 'shared-input', 'aria-label': x.label });
          input.addEventListener('input', () => { p[x.key] = input.amount(); paintSum(); });
          return el('label', { class: 'shared-part' }, parts.length > 1 ? el('small', null, x.label) : null, input);
        }
        return el('div', { class: 'shared-part' }, el('small', null, x.label), el('span', { class: 'shared-fixed' }, A.fmtMoney(p[x.key] || 0, code)));
      }));
    }
    function paint() {
      count.textContent = String(people.length);
      feeCount.textContent = String(state.feeCount);
      list.replaceChildren(...people.map((p, i) => {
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
        return el('div', { class: 'shared-row' }, face, nameNode, amountCell(p), paid);
      }));
      feeStepper.hidden = !state.feeEven;
      paintSum();
    }

    function save() {
      error.textContent = '';
      const fail = (m) => { error.textContent = m; };
      if (sumOf('food') !== cents(food) || (fee > 0 && sumOf('fee') !== cents(fee))) return fail(t('shared.errSum'));
      const others = people.filter((p) => !p.me);
      if (others.some((p) => !p.name.trim())) return fail(t('shared.errName'));
      const shareOf = (p) => cents(cents2(p.food) + cents2(p.fee));
      if (others.some((p) => !(shareOf(p) > 0))) return fail(t('shared.errAmount'));
      const lower = others.map((p) => p.name.trim().toLowerCase());
      if (new Set(lower).size !== lower.length) return fail(t('shared.errSame'));
      /* Yang dicentang sudah membayar: dicatat sebagai pemasukan Perlu Dicek tanpa sumber dana,
         supaya kamu memilih sumber yang menerimanya. Utangnya lunas lewat pemasukan itu. */
      const now = new Date().toISOString();
      const billId = A.uid();
      const ops = [];
      others.forEach((p) => {
        const amount = shareOf(p);
        const incomeId = p.paid ? A.uid() : '';
        if (p.paid) {
          ops.push({
            type: 'txAdd',
            tx: {
              id: incomeId, date: record.date, time: record.time || '', type: 'pemasukan', amount: amount, fee: 0, category: 'transfer_masuk', account: '', toAccount: '',
              currency: code, toAmount: 0, toCurrency: '', note: t('shared.paidNote', { name: p.name.trim(), title: title }), source: 'manual', merchant: '', review: true,
              fxCurrency: '', fxAmount: 0, fxAuto: false, createdAt: now, updatedAt: now, raw: '', reminderId: ''
            }
          });
        }
        ops.push({
          type: 'debtAdd',
          debt: {
            id: A.uid(), billId: billId, txId: record.id, title: title, date: record.date, friend: p.name.trim(), direction: 'they', amount: amount,
            paid: p.paid ? amount : 0, payments: p.paid ? [{ txId: incomeId, amount: amount, date: record.date }] : [], currency: code, status: p.paid ? 'paid' : 'open', createdAt: now, updatedAt: now
          }
        });
      });
      sheet.close();
      options.onDone(ops);
    }

    const stepper = (output, onMinus, onPlus) => el('div', { class: 'shared-stepper' },
      el('button', { type: 'button', class: 'chip', 'aria-label': '−', onclick: onMinus }, '−'), output,
      el('button', { type: 'button', class: 'chip', 'aria-label': '+', onclick: onPlus }, '+'));
    const feeStepper = stepper(feeCount, () => setFeeCount(state.feeCount - 1), () => setFeeCount(state.feeCount + 1));
    const card = (name, total, counter, evenOn, onEven) => el('div', { class: 'tx-block shared-card' },
      el('div', { class: 'shared-head' }, el('span', null, name), el('strong', null, A.fmtMoney(total, code))),
      el('div', { class: 'shared-line' }, el('span', null, t('shared.people')), counter),
      A.ui.toggle(t('shared.even'), '', evenOn, onEven));
    share();
    const body = el('div', { class: 'shared-body' },
      card(title, food, stepper(count, () => setCount(state.count - 1), () => setCount(state.count + 1)), true, (on) => { state.even = on; share(); paint(); }),
      fee > 0 ? card(t('shared.feeTitle'), fee, feeStepper, true, (on) => { state.feeEven = on; share(); paint(); }) : null,
      el('div', { class: 'tx-block' }, list, hint, el('p', { class: 'field-hint' }, t('shared.paidHint')), fee > 0 ? el('p', { class: 'field-hint' }, t('shared.feeHint')) : null),
      datalist, error);
    sheet = A.ui.sheet({
      title: t('shared.title'), className: 'sheet-shared', body: body,
      footer: [el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: save }, t('common.save'))]
    });
    setCount(2);
  };

  /* Pilihan bertumpuk dalam lembar bawah; hasilnya nilai yang dipilih, atau null bila ditutup. */
  A.chooseSheet = function (options) {
    return new Promise((resolve) => {
      let sheet = null;
      let picked = false;
      const done = (value) => { picked = true; sheet.close(); resolve(value); };
      const rows = options.items.map((x) => el('button', { type: 'button', class: 'choice-row' + (x.primary ? ' primary' : ''), onclick: () => done(x.value) },
        el('span', { class: 'choice-text' }, el('span', { class: 'choice-label' }, x.label), x.sub ? el('span', { class: 'field-hint' }, x.sub) : null),
        x.right ? el('strong', null, x.right) : null));
      sheet = A.ui.sheet({
        title: options.title, className: 'sheet-choice',
        body: el('div', { class: 'choice-body' }, options.text ? el('p', { class: 'field-hint' }, options.text) : null, ...rows),
        onClose: () => { if (!picked) resolve(null); }
      });
    });
  };

  /* ---------- Kartu di Beranda ---------- */
  A.friendsCard = function () {
    watchOwed();
    const open = A.openDebts('they');
    if (!open.length) return null;
    const code = open[0].currency;
    const sum = (list) => cents(list.reduce((s, d) => s + A.debtLeft(d), 0));
    const same = open.filter((d) => d.currency === code);
    const bills = new Set(open.map((d) => d.billId)).size;
    const friends = new Set(open.map((d) => d.friend.toLowerCase())).size;
    return el('button', { type: 'button', class: 'safe-card friends-card', onclick: () => A.openFriends() },
      el('span', { class: 'safe-label' }, el('span', { class: 'friends-title' }, A.icon('users'), t('friends.title')), el('span', { class: 'safe-more' }, t('safe.detail'))),
      el('strong', { class: 'safe-amount' }, A.money(sum(same), code)),
      el('span', { class: 'safe-sub' }, t('friends.summary', { bills: bills, friends: friends })));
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
    /* Teman menandai sudah bayar lewat tautan Split Bill: tampil sebagai tanda; pelunasannya tetap kamu yang memutuskan. */
    const claimOf = (d) => {
      const share = (A.store.data.shares || []).find((x) => x.id === d.billId);
      const member = share && (share.members || []).find((m) => String(m.name).trim() === String(d.friend).trim());
      return member && share.claims && share.claims[member.id] ? { billId: share.id, member: member.id } : null;
    };
    const debtRow = (d) => {
      const partial = d.paid > 0;
      const claim = claimOf(d);
      return el('div', { class: 'friend-row' + (claim ? ' claimed' : '') },
        A.friendAvatar(d.friend),
        el('div', { class: 'friend-info' }, el('span', null, d.friend), el('span', { class: 'field-hint' }, partial ? t('friends.partial', { paid: A.fmtMoney(d.paid, d.currency) }) : t('friends.notPaid'))),
        el('strong', { class: 'friend-left' }, A.fmtMoney(A.debtLeft(d), d.currency)),
        claim ? el('span', { class: 'badge warn friend-claim' }, t('friends.claimed')) : null,
        claim ? el('button', { type: 'button', class: 'chip', dataset: { act: 'unclaim' }, onclick: () => A.ui.saveFeedback(A.store.enqueue({ type: 'splitClaimClear', billId: claim.billId, member: claim.member }), t('friends.claimCleared')) }, t('friends.notYet')) : null,
        el('button', { type: 'button', class: 'chip', onclick: () => markPaid(d) }, t('friends.markPaid')));
    };
    const markPaid = async (d) => {
      const choice = await A.chooseSheet({
        title: t('friends.markPaid'), text: d.friend + ' · ' + A.fmtMoney(A.debtLeft(d), d.currency),
        items: [
          { label: t('friends.fromTx'), sub: t('friends.fromTxHint'), value: 'tx' },
          { label: t('friends.manual'), sub: t('friends.manualHint'), value: 'manual' },
          { label: t('friends.treat'), sub: t('friends.treatHint'), value: 'treat' }
        ]
      });
      if (choice === 'tx') pickTransaction(d);
      else if (choice === 'treat') {
        const yes = await A.ui.confirm({ title: t('friends.treat'), text: t('friends.treatText', { name: d.friend, amount: A.fmtMoney(A.debtLeft(d), d.currency) }), confirmLabel: t('friends.treatYes'), danger: false });
        if (!yes) return;
        const payments = d.payments.concat({ txId: '', amount: A.debtLeft(d), date: A.today() });
        A.ui.saveFeedback(A.store.enqueue({ type: 'debtUpdate', debt: A.debtWith(d, payments) }), t('friends.treatDone'));
      }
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
    const owed = d.direction === 'me';
    const cutoff = A.addDays(d.date, -3);
    const items = A.store.data.transactions
      .filter((x) => x.type === (owed ? 'pengeluaran' : 'pemasukan') && A.currencyOf(x) === d.currency && !used.has(x.id) && x.date >= cutoff)
      .sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30);
    let sheet = null;
    const rows = items.length ? items.map((x) => el('button', {
      type: 'button', class: 'friend-pick', onclick: () => { sheet.close(); A.applyPayment(d, x); }
    }, el('span', null, (x.note || A.categoryInfo(x.category, x.type, A.store.data.settings).name)), el('span', { class: 'field-hint' }, A.fmtDate(x.date, { day: 'numeric', month: 'short' })), el('strong', null, A.fmtMoney(x.amount, d.currency))))
      : [owed ? A.ui.empty('inbox', t('iowe.noExpenseTitle'), t('iowe.noExpenseText')) : A.ui.empty('inbox', t('friends.noIncomeTitle'), t('friends.noIncomeText'))];
    sheet = A.ui.sheet({ title: t(owed ? 'iowe.fromTx' : 'friends.fromTx'), body: el('div', { class: 'friend-picks' }, el('p', { class: 'field-hint' }, d.friend + ' · ' + A.fmtMoney(A.debtLeft(d), d.currency)), ...rows) });
  }

  /* Menautkan pemasukan ke utang; selisih kurang berarti sisa utang tetap. */
  A.applyPayment = function (debt, tx, amount) {
    const current = (A.store.data.debts || []).find((x) => x.id === debt.id) || debt;
    A.ui.saveFeedback(A.store.enqueueMany(A.paymentOps(current, tx, amount)), t(current.direction === 'me' ? 'iowe.paidSaved' : 'friends.paidSaved'));
  };
  /* Perubahan untuk satu pembayaran. Utang yang kulunasi menyelesaikan pengingat otomatisnya. */
  A.paymentOps = function (debt, tx, amount) {
    const payments = debt.payments.filter((p) => p.txId !== tx.id).concat({ txId: tx.id, amount: cents(amount || tx.amount), date: tx.date });
    const next = A.debtWith(debt, payments);
    const ops = [{ type: 'debtUpdate', debt: next }];
    const rem = debt.direction === 'me' ? (A.store.data.reminders || []).find((r) => r.id === 'rm_' + debt.billId) : null;
    if (rem && next.status === 'paid' && window.ArusReminder && window.ArusReminder.isOpen(rem)) {
      ops.push(A.linkCompletion(rem, { date: tx.date, cost: tx.amount, fee: tx.fee || 0, currency: A.currencyOf(tx), txId: tx.id }));
    }
    return ops;
  };

  /* ---------- Utangmu: kartu, daftar, pelunasan ---------- */
  A.owedCard = function () {
    watchOwed();
    const open = A.openDebts('me');
    if (!open.length) return null;
    const code = open[0].currency;
    const same = open.filter((d) => d.currency === code);
    const total = cents(same.reduce((sum, d) => sum + A.debtLeft(d), 0));
    const bills = new Set(open.map((d) => d.billId)).size;
    const people = new Set(open.map((d) => d.friend.toLowerCase())).size;
    return el('button', { type: 'button', class: 'safe-card friends-card owed-card', onclick: () => A.openOwed() },
      el('span', { class: 'safe-label' }, el('span', { class: 'friends-title' }, A.icon('users'), t('iowe.title')), el('span', { class: 'safe-more' }, t('safe.detail'))),
      el('strong', { class: 'safe-amount' }, A.money(total, code)),
      el('span', { class: 'safe-sub' }, t('iowe.summary', { bills: bills, friends: people })));
  };

  A.openOwed = function () {
    let sheet = null;
    const body = el('div', { class: 'friends-body' });
    const dueOf = (d) => { const r = (A.store.data.reminders || []).find((x) => x.id === 'rm_' + d.billId); return r && window.ArusReminder.isOpen(r) ? r.dueDate : ''; };
    const render = () => {
      const open = A.openDebts('me').sort((a, b) => (a.date < b.date ? 1 : -1));
      if (!open.length) { body.replaceChildren(A.ui.empty('users', t('iowe.emptyTitle'), t('iowe.emptyText'))); return; }
      body.replaceChildren(...open.map((d) => {
        const due = dueOf(d);
        return el('section', { class: 'friends-bill' },
          el('div', { class: 'friends-bill-head' }, el('strong', null, d.title), el('span', { class: 'field-hint' }, A.fmtDate(d.date, { day: 'numeric', month: 'short' }))),
          el('div', { class: 'friend-row' },
            A.friendAvatar(d.friend),
            el('div', { class: 'friend-info' }, el('span', null, d.friend),
              el('span', { class: 'field-hint' }, d.paid > 0 ? t('friends.partial', { paid: A.fmtMoney(d.paid, d.currency) }) : due ? t('iowe.due', { date: A.fmtDate(due, { day: 'numeric', month: 'short' }) }) : t('friends.notPaid'))),
            el('strong', { class: 'friend-left' }, A.fmtMoney(A.debtLeft(d), d.currency)),
            el('button', { type: 'button', class: 'chip', onclick: () => pay(d) }, t('iowe.pay'))),
          el('button', { type: 'button', class: 'text-btn', onclick: () => remove(d) }, t('iowe.remove')));
      }));
    };
    const pay = async (d) => {
      const choice = await A.chooseSheet({
        title: t('iowe.payTitle'), text: d.friend + ' · ' + A.fmtMoney(A.debtLeft(d), d.currency),
        items: [
          { label: t('iowe.new'), sub: t('iowe.newHint'), value: 'new' },
          { label: t('iowe.fromTx'), sub: t('iowe.fromTxHint'), value: 'tx' }
        ]
      });
      if (choice === 'tx') pickTransaction(d);
      else if (choice === 'new') A.openTxForm({ preset: { type: 'pengeluaran', amount: A.debtLeft(d), currency: d.currency, note: t('iowe.linked', { name: d.friend, title: d.title }), settle: d.id } });
    };
    const remove = async (d) => {
      const yes = await A.ui.confirm({ title: t('iowe.remove'), text: t('iowe.removeText', { name: d.friend, title: d.title }), confirmLabel: t('iowe.remove'), danger: true });
      if (yes) A.ui.saveFeedback(A.store.enqueue({ type: 'debtDelete', id: d.id }), t('iowe.removed'));
    };
    let stop = null;
    sheet = A.ui.sheet({ title: t('iowe.title'), className: 'sheet-friends', body: body, onClose: () => { if (stop) stop(); } });
    stop = A.store.subscribe(render);
    render();
  };

  /* Pengeluaran yang nominalnya sama dengan sisa utangku (di luar biaya admin). */
  const paidIds = () => { const used = new Set(); (A.store.data.debts || []).forEach((x) => x.payments.forEach((p) => used.add(p.txId))); return used; };
  A.matchOwed = function (tx, amount) {
    if (!tx && !amount) return null;
    const value = cents(amount != null ? amount : tx.amount);
    const code = tx ? A.currencyOf(tx) : null;
    const date = tx ? tx.date : '';
    if (tx && (tx.type !== 'pengeluaran' || paidIds().has(tx.id))) return null;
    return A.openDebts('me').find((d) => (!code || d.currency === code) && cents(A.debtLeft(d)) === value && (!date || date >= d.date)) || null;
  };

  /* Transfer keluar otomatis yang cocok ditandai Perlu Dicek, sekali per transaksi. */
  const ASKED = 'aroes.owedAsked';
  const readAsked = () => { try { return new Set(JSON.parse(localStorage.getItem(ASKED) || '[]')); } catch (e) { return new Set(); } };
  const saveAsked = (set) => { try { localStorage.setItem(ASKED, JSON.stringify(Array.from(set).slice(-300))); } catch (e) { /* tanpa penyimpanan */ } };
  A.askedOwed = (id) => readAsked().has(id);
  A.flagOwedMatches = function () {
    const debts = A.openDebts('me');
    if (!debts.length) return;
    const asked = readAsked();
    const used = paidIds();
    const taken = new Set();
    const ops = [];
    const now = new Date().toISOString();
    A.store.data.transactions.forEach((x) => {
      if (x.type !== 'pengeluaran' || x.review || !x.source || x.source === 'manual' || x.source === 'foto' || asked.has(x.id) || used.has(x.id)) return;
      const hit = debts.find((d) => !taken.has(d.id) && d.currency === A.currencyOf(x) && cents(A.debtLeft(d)) === cents(x.amount) && x.date >= d.date);
      if (!hit) return;
      taken.add(hit.id);
      asked.add(x.id);
      ops.push({ type: 'txUpdate', tx: Object.assign({}, x, { review: true, updatedAt: now }) });
    });
    if (!ops.length) return;
    saveAsked(asked);
    A.store.enqueueMany(ops);
  };
  /* Talangan teman versi lama dipindahkan satu kali menjadi satu utang "Talangan lama" per mata uang
     di Teman yang Berutang. Catatan lamanya tetap di Riwayat, jadi saldo dan total dana tidak berubah. */
  const migrated = new Set();
  A.migrateOwed = function () {
    const S = A.store;
    if (!S.data || A.isDemo || A.serverTooOld(S.data.version, '1.33.0')) return;
    const found = A.insights.owed(S.data.transactions || [], A.accountInfo('talangan', S.data.settings)).filter((x) => x.balance > 0);
    const now = new Date().toISOString();
    const ops = [];
    found.forEach((x) => {
      const billId = 'legacy_' + x.currency;
      if (migrated.has(billId) || (S.data.debts || []).some((d) => d.billId === billId)) return;
      migrated.add(billId);
      ops.push({ type: 'debtAdd', debt: { id: A.uid(), billId: billId, txId: '', title: t('owed.legacy'), date: A.today(), friend: t('owed.legacy'), direction: 'they', amount: x.balance, paid: 0, payments: [], currency: x.currency, status: 'open', createdAt: now, updatedAt: now } });
    });
    if (ops.length) S.enqueueMany(ops);
  };
  let watching = false;
  const watchOwed = () => {
    if (watching) return;
    watching = true;
    A.store.subscribe(() => { setTimeout(() => { try { A.flagOwedMatches(); A.migrateOwed(); } catch (e) { /* tidak mengganggu aplikasi */ } }, 0); });
    setTimeout(() => { try { A.migrateOwed(); } catch (e) { /* tidak mengganggu aplikasi */ } }, 0);
  };
  A.unlinkPayment = function (txId) {
    const ops = (A.store.data.debts || []).filter((x) => x.payments.some((p) => p.txId === txId))
      .map((x) => ({ type: 'debtUpdate', debt: A.debtWith(x, x.payments.filter((p) => p.txId !== txId)) }));
    if (ops.length) A.store.enqueueMany(ops);
  };
})();
