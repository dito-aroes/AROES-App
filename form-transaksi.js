/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : form-transaksi.js
 * Fungsi : Panel tambah dan edit transaksi, dengan keypad besar, mata
 *          uang, sumber dana, biaya admin/lain, lampiran bukti, validasi,
 *          dan konfirmasi hapus.
 * ===================================================================== */
(function () {
  'use strict';
  /* Sama dengan findDouble_ di server: catatan manual dan notifikasi yang berdekatan. */
  const entryKind = (s) => (['manual', 'foto', 'pengingat'].includes(s) ? 'manual' : s === 'mutasi' || s === 'autodebit' ? '' : 'auto');
  window.Arus.doubleOf = (tx, list) => {
    const kind = entryKind(tx.source);
    const at = Date.parse(tx.createdAt);
    const same = (a, b) => !!a && a === b;
    if (!kind || !tx.amount || !at) return null;
    return list.find((x) => x.id !== tx.id && entryKind(x.source) && entryKind(x.source) !== kind && Math.abs(x.amount - tx.amount) < 0.001 &&
      (x.currency || 'IDR') === (tx.currency || 'IDR') && (x.type === 'pemasukan') === (tx.type === 'pemasukan') && Math.abs(Date.parse(x.createdAt) - at) <= 30 * 60000 &&
      (same(x.account, tx.account) || (x.type === 'pindah' || tx.type === 'pindah') && same(x.toAccount, tx.toAccount))) || null;
  };
  const A = window.Arus;
  const el = A.el;
  const FEE_PRESETS = [1000, 2500, 6500];
  /* Tombol biaya cepat adalah tarif bank dalam rupiah. */
  /* Biaya cepat tambahan dari Pengaturan (di perangkat ini), hanya untuk rupiah. */
  const presetsFor = (currency) => {
    if (currency !== 'IDR') return [];
    const extra = (A.prefs.feeExtra || []).filter((v) => FEE_PRESETS.indexOf(v) < 0);
    return FEE_PRESETS.concat(extra);
  };
  /* "Talangan teman" tidak punya mata uang sendiri: mengikuti catatannya. */
  const holdsMoney = (id) => !!id && id !== 'talangan';

  /* Kategori yang paling sering dipakai ditaruh paling depan. */
  function orderedCategories(type, settings) {
    const list = A.categoryList(type, settings);
    const count = new Map();
    A.insights.sortRecent(A.store.data.transactions).slice(0, 150)
      .filter((t) => t.type === type)
      .forEach((t) => count.set(t.category, (count.get(t.category) || 0) + 1));
    return list.map((c, i) => ({ c: c, i: i }))
      .sort((a, b) => (count.get(b.c.id) || 0) - (count.get(a.c.id) || 0) || a.i - b.i)
      .map((x) => x.c);
  }

  /* Sumber dana yang dipakai, yang paling sering muncul di depan.
     "Talangan teman" hanya ditawarkan untuk pindah dana, paling belakang. */
  function orderedAccounts(settings, keep, moving) {
    const count = new Map();
    A.insights.sortRecent(A.store.data.transactions).slice(0, 150)
      .forEach((t) => count.set(t.account, (count.get(t.account) || 0) + 1));
    const list = A.accountList(settings);
    const own = list
      .filter((a) => A.isMoneyAccount(a.id) && (a.active || keep.includes(a.id)))
      .map((a, i) => ({ a: a, i: i }))
      .sort((x, y) => (count.get(y.a.id) || 0) - (count.get(x.a.id) || 0) || x.i - y.i)
      .map((x) => x.a);
    return own.concat(list.filter((a) => !A.isMoneyAccount(a.id) && (moving || keep.includes(a.id))));
  }
  A.orderedAccounts = orderedAccounts;
  A.orderedCategories = orderedCategories;

  A.openTxForm = function (options) {
    const t = A.t;
    const S = A.store;
    const tx = options && options.tx ? Object.assign({}, options.tx) : null;
    const editing = !!tx;
    if (tx) A.inbox.readRef('tx', tx.id);
    const today = A.today();
    const preset = (!editing && options && options.preset) || {};
    const owned = A.accountList(S.data.settings).filter((a) => a.active && A.isMoneyAccount(a.id));
    const inCurrency = (code) => owned.filter((a) => a.currency === code);
    /* Bawaannya mata uang utama, atau mata uang sumber dana yang diminta. */
    let currency = tx ? A.currencyOf(tx) : preset.currency || (holdsMoney(preset.account) ? A.accountCurrency(preset.account) : A.mainCurrency());
    if (!tx && !preset.currency && !preset.account && owned.length && !inCurrency(currency).length) currency = owned[0].currency;
    const usable = inCurrency(currency);
    const fromPhoto = preset.source === 'foto';
    const state = {
      currency: currency,
      type: tx ? tx.type : preset.type || 'pengeluaran',
      account: tx ? tx.account || '' : preset.account || (usable.length === 1 ? usable[0].id : ''),
      toAccount: tx ? tx.toAccount || '' : preset.toAccount || '',
      amount: A.toTyped(tx ? tx.amount : preset.amount),
      fee: A.toTyped(tx ? tx.fee : preset.fee),
      toAmount: A.toTyped(tx ? tx.toAmount : preset.toAmount),
      category: tx ? tx.category : preset.category || '',
      date: tx ? tx.date : preset.date || today,
      note: tx ? tx.note || '' : preset.note || '',
      reminderId: tx ? tx.reminderId || '' : preset.reminderId || '',
      fx: { on: !!(tx && tx.fxCurrency), code: tx && tx.fxCurrency ? tx.fxCurrency : '', auto: false, typed: !!(tx && tx.fxCurrency), seen: A.toTyped(tx ? tx.amount : preset.amount) },
      target: 'amount',
      feeTouched: false,
      remember: false,
      shared: false,
      settle: !editing && preset.settle ? preset.settle : '',
      debtId: ''
    };
    let sheet = null;
    if (tx && (tx.type === 'pemasukan' || tx.type === 'pengeluaran')) { const hit = (S.data.debts || []).find((x) => x.payments.some((p) => p.txId === tx.id)); if (hit) state.debtId = hit.id; }
    let asking = false;
    let debtReady = false;

    const amountValue = el('output', { class: 'amount-value' });
    const feeSummary = el('span', { class: 'fee-summary' });
    const amountButton = el('button', { type: 'button', class: 'amount', onclick: () => setTarget('amount') },
      el('span', { class: 'sr-only' }, t('tx.amount')), amountValue, feeSummary);
    const currencyButton = A.currencyButton(state.currency, setCurrency);
    const toLabel = el('span', null);
    const toValue = el('strong', null);
    const toButton = el('button', { type: 'button', class: 'fee-value to-value', onclick: () => setTarget('toAmount') }, toLabel, toValue);
    const estimateChip = el('button', { type: 'button', class: 'chip estimate' });
    const toBox = el('div', { class: 'to-row' }, toButton, estimateChip);
    let estimate = null;
    estimateChip.addEventListener('click', () => { state.toAmount = A.toTyped(estimate); state.target = 'amount'; error.textContent = ''; showAmount(); });
    const feeValue = el('strong');
    const feeButton = el('button', { type: 'button', class: 'fee-value', onclick: () => setTarget('fee') }, el('span', null, t('tx.feeShort')), feeValue);
    const feeChips = el('div', { class: 'fee-chips' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const categoryGrid = el('div', { class: 'cat-grid', role: 'radiogroup', 'aria-label': t('tx.category') });
    let categoryBlock = null;
    const transferNote = el('p', { class: 'field-hint' }, t('tx.transferNote'));
    const accountRow = () => {
      const label = el('span', { class: 'acc-label' });
      const chips = el('div', { class: 'acc-chips', role: 'radiogroup' });
      return { label: label, chips: chips, node: el('div', { class: 'acc-row' }, label, chips) };
    };
    const fromRow = accountRow();
    const toRow = accountRow();
    const dateRow = el('div', { class: 'date-row' });
    /* Tiap kelompok isian punya kotaknya sendiri supaya tidak menumpuk. */
    /* Judul kotak hanya untuk pembaca layar: semuanya harus muat satu layar. */
    const block = (name, title, ...content) => el('div', { class: 'tx-block tx-block-' + name, role: 'group', 'aria-label': title }, content);
    const noteInput = el('input', { type: 'text', class: 'note-input', maxlength: '500', placeholder: t('tx.note'), 'aria-label': t('tx.note'), value: state.note, enterkeyhint: 'done' });
    noteInput.addEventListener('input', () => { state.note = noteInput.value; });
    noteInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') noteInput.blur(); });

    const destCurrency = () => (holdsMoney(state.toAccount) ? A.accountCurrency(state.toAccount) : state.currency);
    /* "Diterima" ditanyakan bila mata uang tujuan berbeda. */
    function needsReceived() {
      if (state.type !== 'pindah' || !holdsMoney(state.toAccount)) return false;
      if (destCurrency() !== state.currency) return true;
      return editing && tx.toAmount > 0 && tx.account === state.account && tx.toAccount === state.toAccount && A.currencyOf(tx) === state.currency;
    }

    function showReceived(amount) {
      const needed = needsReceived();
      toBox.hidden = !needed;
      if (!needed) {
        if (state.target === 'toAmount') state.target = 'amount';
        return;
      }
      const code = destCurrency();
      toLabel.textContent = t('tx.received', { name: A.accountInfo(state.toAccount, S.data.settings).short });
      A.setTyped(toValue, code + ' ' + A.groupTyped(state.toAmount));
      estimate = amount > 0 && code !== state.currency ? A.convert(amount, state.currency, code) : null;
      estimateChip.hidden = !estimate || estimate === A.typedValue(state.toAmount);
      if (estimate) A.setText(estimateChip, t('tx.useEstimate', { amount: A.fmtMoney(estimate, code) }));
    }

    function showAmount() {
      paintDiff();
      const code = state.currency;
      const fee = A.typedValue(state.fee);
      const amount = A.typedValue(state.amount);
      currencyButton.set(code);
      showReceived(amount);
      A.setTyped(amountValue, A.groupTyped(state.amount));
      amountValue.classList.toggle('zero', !state.amount);
      amountValue.classList.toggle('long', amountValue.textContent.length > 11);
      A.setTyped(feeValue, code + ' ' + A.groupTyped(state.fee));
      amountButton.classList.toggle('target', state.target === 'amount');
      feeButton.classList.toggle('target', state.target === 'fee');
      toButton.classList.toggle('target', state.target === 'toAmount');
      feeSummary.hidden = !fee;
      paintFx();
      if (debtReady) paintDebt();
      if (fee) {
        A.setText(feeSummary, state.type === 'pemasukan'
          ? t('tx.netIn', { amount: A.fmtMoney(Math.max(0, amount - fee), code) })
          : t('tx.totalOut', { amount: A.fmtMoney(state.type === 'pindah' ? fee : amount + fee, code) }));
      }
      feeChips.replaceChildren(
        ...presetsFor(code).map((v) => el('button', {
          type: 'button', class: 'chip' + (fee === v ? ' on' : ''), 'aria-pressed': fee === v ? 'true' : 'false',
          onclick: () => { state.fee = fee === v ? '' : String(v); state.feeTouched = true; state.target = 'amount'; error.textContent = ''; showAmount(); }
        }, A.groupDigits(v))),
        fee ? el('button', { type: 'button', class: 'chip', onclick: () => { state.fee = ''; state.feeTouched = true; state.target = 'amount'; showAmount(); } }, t('tx.feeClear')) : '');
    }

    function setTarget(target) {
      state.target = target;
      if (document.activeElement === noteInput) noteInput.blur();
      showAmount();
    }

    function setCurrency(code) {
      state.currency = code;
      state.toAmount = '';
      if (holdsMoney(state.account) && A.accountCurrency(state.account) !== code) state.account = '';
      const list = inCurrency(code).filter((a) => a.id !== state.toAccount);
      if (!state.account && list.length === 1) state.account = list[0].id;
      error.textContent = '';
      showAccounts();
      showAmount();
      revealAccounts();
    }

    function press(key) {
      state[state.target] = A.typeKey(state[state.target], key);
      if (state.target === 'fee') state.feeTouched = true;
      error.textContent = '';
      showAmount();
    }

    function fillAccounts(row, labelKey, list, selected, onPick) {
      row.label.textContent = t(labelKey);
      row.chips.setAttribute('aria-label', t(labelKey));
      const left = row.chips.scrollLeft;
      const foreign = (a) => holdsMoney(a.id) && a.currency !== state.currency;
      row.chips.replaceChildren(...list.map((a) => el('button', {
        type: 'button', role: 'radio', class: 'chip' + (selected === a.id ? ' on' : ''), 'aria-checked': selected === a.id ? 'true' : 'false',
        'aria-label': a.name + (foreign(a) ? ', ' + a.currency : ''), dataset: { account: a.id },
        onclick: () => { onPick(a.id); error.textContent = ''; showAccounts(); showAmount(); }
      }, a.short, foreign(a) ? el('small', null, a.currency) : null)));
      if (!list.some((a) => holdsMoney(a.id))) row.chips.append(el('span', { class: 'acc-none' }, t('cur.noAccount', { code: state.currency })));
      row.chips.scrollLeft = left;
    }

    function showAccounts() {
      const moving = state.type === 'pindah';
      const keep = tx ? [tx.account, tx.toAccount] : [state.account, state.toAccount];
      const list = orderedAccounts(S.data.settings, keep, moving).filter((a) => moving || A.isMoneyAccount(a.id));
      const labelKey = moving ? 'acc.from' : state.type === 'pemasukan' ? 'acc.into' : 'acc.source';
      /* Asal selalu sesuai mata uang yang dipilih; tujuan boleh berbeda. */
      const from = list.filter((a) => !holdsMoney(a.id) || a.currency === state.currency);
      fillAccounts(fromRow, labelKey, from, state.account, (id) => {
        state.account = id;
        if (state.toAccount === id) { state.toAccount = ''; state.toAmount = ''; }
      });
      toRow.node.hidden = !moving;
      if (moving) fillAccounts(toRow, 'acc.to', list.filter((a) => a.id !== state.account), state.toAccount, (id) => {
        const before = destCurrency();
        state.toAccount = id;
        if (destCurrency() !== before) state.toAmount = '';
      });
    }

    /* Geser baris sumber dana supaya pilihan yang aktif terlihat. */
    function revealAccounts() {
      [fromRow, toRow].forEach((row) => {
        const on = row.chips.querySelector('.on');
        if (!on) return;
        const end = on.offsetLeft - row.chips.offsetLeft + on.offsetWidth;
        if (end > row.chips.clientWidth) row.chips.scrollLeft = end - row.chips.clientWidth + 24;
      });
    }

    function pickedCategory() {
      if (state.type !== 'pindah') return state.category;
      const unchanged = editing && tx.type === 'pindah' && tx.account === state.account && tx.toAccount === state.toAccount;
      return unchanged ? tx.category : A.transferCategory(state.account, state.toAccount);
    }

    /* Pengeluaran bisa dikaitkan ke satu pengingat; bawaannya tidak terkait. */
    const reminderSelect = el('select', { class: 'tx-reminder' });
    const remName = el('strong', null);
    const remSub = el('small', null);
    const reminderRow = el('label', { class: 'chip rem-chip reminder-link' }, A.icon('bell'), el('span', { class: 'rem-text' }, remName, remSub), reminderSelect);
    const reminderHint = el('p', { class: 'field-hint rem-hint' });
    /* Mengaitkan pengingat yang masih berjalan sekaligus menyelesaikannya. */
    let completes = true;
    const doneToggle = A.ui.toggle(t('tx.reminderDone'), '', true, (v) => { completes = v; paintReminder(); });
    doneToggle.classList.add('rem-done-toggle');
    const reminderDiff = A.liveDiff();
    const reminderBox = el('div', { class: 'rem-link-box' }, doneToggle, reminderHint, reminderDiff);
    const newLink = () => !editing || tx.reminderId !== state.reminderId;
    const linkedNow = () => S.data.reminders.find((r) => r.id === state.reminderId);
    /* Dipanggil juga setiap nominal berubah. */
    function paintDiff() {
      const linked = state.type === 'pengeluaran' && state.reminderId ? linkedNow() : null;
      if (!linked) return reminderDiff.show(0, 0, '');
      const logged = newLink() ? null : S.data.reminderLog.find((x) => x.txId === tx.id);
      const estimate = logged ? (logged.currency === state.currency ? logged.estCost : 0)
        : A.currencyOf(linked) === state.currency ? linked.estCost : 0;
      reminderDiff.show(A.typedValue(state.amount), estimate, state.currency);
    }
    reminderSelect.setAttribute('aria-label', t('tx.reminder'));
    function paintReminder() {
      const linked = S.data.reminders.find((r) => r.id === state.reminderId);
      A.setText(remName, linked ? linked.title : state.reminderId ? t('tx.reminderGone') : t('tx.reminderShort'));
      A.setText(remSub, state.reminderId ? t('tx.reminderLinked') : t('common.optional'));
      reminderRow.classList.toggle('on', !!state.reminderId);
      reminderBox.hidden = reminderRow.hidden || !state.reminderId;
      const open = !!linked && window.ArusReminder.isOpen(linked) && newLink();
      doneToggle.hidden = !open;
      A.setText(reminderHint, !open ? t('tx.reminderKept') : completes ? A.linkOutcome(linked, state.date) : t('tx.reminderHint'));
      paintDiff();
    }
    function showReminders() {
      const active = A.linkableReminders('dana');
      if (state.reminderId && !active.some((r) => r.id === state.reminderId)) {
        const linked = S.data.reminders.find((r) => r.id === state.reminderId);
        active.unshift(linked || { id: state.reminderId, title: t('tx.reminderGone'), dueDate: '' });
      }
      reminderRow.hidden = state.type !== 'pengeluaran' || !active.length;
      reminderSelect.replaceChildren(el('option', { value: '' }, t('tx.reminderNone')),
        ...active.map((r) => el('option', { value: r.id }, r.title + (r.dueDate ? ', ' + A.fmtDate(r.dueDate, { day: 'numeric', month: 'short' }) : ''))));
      reminderSelect.value = state.reminderId;
      paintReminder();
    }
    reminderSelect.addEventListener('change', () => {
      state.reminderId = reminderSelect.value;
      paintReminder();
      const linked = S.data.reminders.find((r) => r.id === state.reminderId);
      /* Kategori yang masih kosong mengikuti pengingatnya. */
      if (linked && !state.category && orderedCategories('pengeluaran', S.data.settings).some((c) => c.id === linked.category)) {
        state.category = linked.category;
        error.textContent = '';
        showCategories();
      }
    });

    function showCategories() {
      showReminders();
      transferNote.hidden = state.type !== 'pindah';
      categoryBlock.hidden = state.type === 'pindah';
      if (state.type === 'pindah') return;
      const categories = orderedCategories(state.type, S.data.settings);
      if (state.category && !categories.some((c) => c.id === state.category)) {
        if (editing && state.type === tx.type) categories.push(A.categoryInfo(state.category, state.type, S.data.settings));
        else state.category = '';
      }
      categoryGrid.replaceChildren(...categories.map((c) => el('button', {
        type: 'button', role: 'radio', class: 'cat' + (state.category === c.id ? ' on' : ''), 'aria-checked': state.category === c.id ? 'true' : 'false',
        onclick: () => { state.category = c.id; error.textContent = ''; showCategories(); }
      }, el('span', { class: 'cat-icon' }, A.icon(c.icon)), el('span', { class: 'cat-name' }, c.name))));
    }

    function showDates() {
      paintReminder();
      const yesterday = A.addDays(today, -1);
      const other = state.date !== today && state.date !== yesterday;
      const picker = el('input', { type: 'date', value: state.date, max: '2100-12-31', 'aria-label': t('tx.date') });
      picker.addEventListener('change', () => { if (A.isDate(picker.value)) { state.date = picker.value; showDates(); } });
      dateRow.replaceChildren(
        el('button', { type: 'button', class: 'chip' + (state.date === today ? ' on' : ''), onclick: () => { state.date = today; showDates(); } }, t('common.today')),
        el('button', { type: 'button', class: 'chip' + (state.date === yesterday ? ' on' : ''), onclick: () => { state.date = yesterday; showDates(); } }, t('common.yesterday')),
        el('label', { class: 'chip date-chip' + (other ? ' on' : ' icon-only') }, A.icon('calendar'), other ? el('span', null, A.fmtDate(state.date, { day: 'numeric', month: 'short' })) : null, picker),
        !canShare() ? '' : el('button', {
          type: 'button', class: 'chip shared-chip' + (state.shared ? ' on' : ''), 'aria-pressed': state.shared ? 'true' : 'false',
          onclick: () => { state.shared = !state.shared; showDates(); paintSave(); }
        }, A.icon('users'), t('shared.chip')),
        reminderRow);
    }

    /* Tagihan bersama hanya untuk pengeluaran baru, bukan untuk pelunasan utang. */
    function canShare() { return state.type === 'pengeluaran' && !editing && !state.settle && !A.serverTooOld(S.data.version, '1.33.0'); }
    function paintSave() {
      if (saveBtn) saveBtn.textContent = state.shared && canShare() ? t('common.next') : saveLabel;
    }

    /* Uang masuk dari teman: tautkan ke utang yang dibayar. */
    const debtLabel = el('span', null);
    const debtBox = el('button', { type: 'button', class: 'chip debt-link', onclick: chooseDebt }, A.icon('users'), debtLabel);
    function linkedDebt() { return (S.data.debts || []).find((x) => x.id === state.debtId) || null; }
    /* Pemasukan melunasi utang teman ('they'); pengeluaran melunasi utangku ('me'). */
    const debtSide = () => (state.type === 'pemasukan' ? 'they' : state.type === 'pengeluaran' ? 'me' : '');
    function suggestedDebt() {
      if (state.type !== 'pengeluaran' || state.debtId || state.settle) return null;
      const value = A.typedValue(state.amount);
      return value > 0 ? A.matchOwed(null, value) : null;
    }
    function paintDebt() {
      const side = debtSide();
      const linked = linkedDebt();
      const hint = suggestedDebt();
      const mine = side && !state.settle && (state.debtId || A.openDebts(side).length);
      debtBox.hidden = !mine;
      debtLabel.textContent = linked ? t(linked.direction === 'me' ? 'iowe.linked' : 'friends.linked', { name: linked.friend, title: linked.title })
        : hint ? t('iowe.suggest', { name: hint.friend }) : t(side === 'me' ? 'iowe.isPayment' : 'friends.isPayment');
      debtBox.classList.toggle('on', !!linked);
      debtBox.classList.toggle('suggest', !linked && !!hint);
    }
    async function chooseDebt() {
      const side = debtSide();
      const open = A.openDebts(side).filter((d) => d.currency === state.currency || d.id === state.debtId);
      const items = open.map((d) => ({ label: d.friend, sub: d.title, right: A.fmtMoney(A.debtLeft(d), d.currency), value: d.id }));
      if (state.debtId) items.push({ label: t('friends.unlink'), value: '' });
      const choice = await A.chooseSheet({ title: t(side === 'me' ? 'iowe.isPayment' : 'friends.isPayment'), text: t(side === 'me' ? 'iowe.pickDebt' : 'friends.pickDebt'), items: items });
      if (choice === null) return;
      state.debtId = choice;
      paintDebt();
    }

    /* ---------- Dibayar dalam mata uang lain ---------- */
    const fxInput = A.ui.moneyInput(tx && tx.fxCurrency ? tx.fxAmount : null, { class: 'fx-amount', 'aria-label': t('fx.amount') });
    if (!state.fx.code) state.fx.code = A.mainCurrency() !== state.currency ? A.mainCurrency() : state.currency === 'USD' ? 'IDR' : 'USD';
    const fxButton = A.currencyButton(state.fx.code, (code) => { state.fx.code = code; fxFromForeign(); showAmount(); }, t('fx.currency'));
    const fxRate = el('p', { class: 'field-hint fx-rate', role: 'status' });
    const fxTag = el('p', { class: 'notice warn fx-tag' }, el('em', { class: 'badge warn' }, t('fx.auto')), el('span', null, t('fx.fix')));
    const fxFields = el('div', { class: 'fx-fields' }, el('div', { class: 'fx-row' }, fxButton, fxInput), fxRate, fxTag);
    const fxToggle = el('button', {
      type: 'button', class: 'chip fx-toggle', onclick: () => {
        if (!state.fx.on && A.serverTooOld(S.data.version, A.SERVER_FX)) return A.ui.toast(t('fx.oldServer'), 'error', 6000);
        state.fx.on = !state.fx.on;
        state.fx.seen = state.amount;
        showAmount();
      }
    }, t('fx.toggle'));
    const fxWrap = el('div', { class: 'insight-fold fx-fold' }, el('div', { class: 'insight-fold-in' }, fxFields));
    const fxBox = el('div', { class: 'fx-box' }, fxToggle, fxWrap);
    /* Nominal asing diisi: nominal sumber dana mengikuti kurs, ditandai otomatis. */
    function fxFromForeign() {
      const foreign = fxInput.amount();
      state.fx.typed = foreign > 0;
      if (!(foreign > 0)) return;
      const paid = A.convert(foreign, state.fx.code, state.currency);
      if (paid === null) return;
      state.amount = state.fx.seen = A.toTyped(paid);
      state.fx.auto = true;
    }
    fxInput.addEventListener('input', () => { fxFromForeign(); error.textContent = ''; showAmount(); });
    fxInput.addEventListener('focus', () => sheet.panel.classList.add('typing'));
    fxInput.addEventListener('blur', () => setTimeout(() => sheet.panel.classList.remove('typing'), 150));
    function paintFx() {
      fxBox.hidden = state.type === 'pindah';
      fxWrap.classList.toggle('open', !!state.fx.on);
      fxToggle.classList.toggle('on', state.fx.on);
      fxToggle.setAttribute('aria-pressed', state.fx.on ? 'true' : 'false');
      if (!state.fx.on) return;
      if (state.fx.code === state.currency) { state.fx.code = state.currency === 'USD' ? 'IDR' : 'USD'; fxButton.set(state.fx.code); }
      const paid = A.typedValue(state.amount);
      /* Nominal sumber dana diketik sendiri: itulah yang benar. */
      if (state.amount !== state.fx.seen) {
        state.fx.seen = state.amount;
        state.fx.auto = false;
        if (!state.fx.typed) {
          const foreign = A.convert(paid, state.currency, state.fx.code);
          fxInput.setAmount(paid > 0 && foreign !== null ? foreign : 0);
        }
      }
      const pending = state.fx.auto || !!(editing && tx.fxAuto);
      fxRate.textContent = A.rateText(state.fx.code, state.currency, state.fx.auto ? 0 : paid, state.fx.auto ? 0 : fxInput.amount());
      fxTag.hidden = !pending;
    }

    async function save() {
      if (asking) return;
      const amount = A.typedValue(state.amount);
      const fee = A.typedValue(state.fee);
      const fail = (message, node) => { error.textContent = message; A.ui.shake(node); };
      if (!(amount > 0)) { setTarget('amount'); return fail(t('tx.errAmount'), amountButton); }
      if (!state.account) return fail(t(state.type === 'pemasukan' ? 'acc.errInto' : 'acc.errFrom'), fromRow.node);
      if (state.type === 'pindah' && !state.toAccount) return fail(t('acc.errTo'), toRow.node);
      const received = needsReceived() ? A.typedValue(state.toAmount) : 0;
      if (needsReceived() && !(received > 0)) { setTarget('toAmount'); return fail(t('tx.errReceived', { code: destCurrency() }), toBox); }
      if (state.type !== 'pindah' && !state.category) return fail(t('tx.errCategory'), categoryGrid);
      if (state.type === 'pemasukan' && fee > amount) { setTarget('fee'); return fail(t('tx.errFee'), feeButton); }
      if (!A.isDate(state.date)) return fail(t('tx.errDate'), dateRow);

      if (S.data.settings.askFee && !editing && !state.feeTouched && !fee) {
        asking = true;
        const choice = await A.ui.dialog({
          title: t('tx.askFeeTitle'), grid: true,
          actions: [{ label: t('tx.feeNone'), value: 0, style: 'btn-primary' }]
            .concat(presetsFor(state.currency).map((v) => ({ label: A.fmtMoney(v, state.currency), value: v })))
            .concat([{ label: t('tx.askFeeOther'), value: 'other' }])
        });
        asking = false;
        if (choice === null) return;
        state.feeTouched = true;
        if (choice === 'other') return setTarget('fee');
        state.fee = choice ? String(choice) : '';
        showAmount();
        return save();
      }

      const now = new Date().toISOString();
      const record = {
        id: editing ? tx.id : A.uid(),
        date: state.date,
        time: editing ? tx.time || '' : preset.time || (state.date === today ? A.timeNow() : ''),
        type: state.type,
        amount: amount,
        fee: fee,
        category: pickedCategory(),
        account: state.account,
        toAccount: state.type === 'pindah' ? state.toAccount : '',
        currency: state.currency,
        toAmount: received,
        toCurrency: received ? destCurrency() : '',
        note: state.note.trim(),
        source: editing ? tx.source : preset.source || 'manual',
        merchant: editing ? tx.merchant || '' : preset.merchant || '',
        review: state.type !== 'pindah' && state.fx.on && state.fx.auto && fxInput.amount() > 0,
        fxCurrency: state.type !== 'pindah' && state.fx.on && fxInput.amount() > 0 ? state.fx.code : '',
        fxAmount: state.type !== 'pindah' && state.fx.on ? fxInput.amount() : 0,
        fxAuto: state.type !== 'pindah' && state.fx.on && state.fx.auto && fxInput.amount() > 0,
        createdAt: editing ? tx.createdAt : now,
        updatedAt: now,
        raw: editing ? tx.raw || '' : '',
        reminderId: state.type === 'pengeluaran' ? state.reminderId : ''
      };
      const linked = record.reminderId ? linkedNow() : null;
      const finishing = !!(linked && completes && newLink() && window.ArusReminder.isOpen(linked));
      const ops = [editing ? { type: 'txUpdate', tx: record, remember: state.remember } : { type: 'txAdd', tx: record }];
      /* Pelunasan utang teman: dari tombol Input Manual atau dari pilihan di pemasukan. */
      const settleId = record.type === 'pemasukan' || record.type === 'pengeluaran' ? state.settle || state.debtId : '';
      if (editing) {
        const before = (S.data.debts || []).filter((x) => x.payments.some((p) => p.txId === record.id));
        before.filter((x) => x.id !== settleId).forEach((x) => ops.push({ type: 'debtUpdate', debt: A.debtWith(x, x.payments.filter((p) => p.txId !== record.id)) }));
      }
      const found = settleId ? (S.data.debts || []).find((x) => x.id === settleId) : null;
      const target = found && found.direction === (record.type === 'pemasukan' ? 'they' : 'me') ? found : null;
      if (target) A.paymentOps(target, record, record.amount).forEach((op) => { if (!(op.type === 'remComplete' && ops.some((x) => x.type === 'remComplete' && x.id === op.id))) ops.push(op); });
      if (state.shared && canShare()) {
        return A.openSharedBill({ record: record, onDone: (debtOps) => {
          sheet.close();
          A.ui.saveFeedback(S.enqueueMany(ops.concat(debtOps)), t('shared.saved'));
          staged.forEach((file) => A.attachments.queue(record.id, file));
        } });
      }
      let message = t(editing ? 'tx.updated' : 'tx.saved');
      if (finishing) {
        const done = A.linkCompletion(linked, { date: record.date, cost: record.amount, fee: record.fee, currency: record.currency, txId: record.id });
        ops.push(done);
        message += ' ' + (done.nextDue ? t('rem.completedNext', { date: A.fmtDate(done.nextDue) }) : t('rem.completed'));
      }
      sheet.close();
      A.ui.saveFeedback(S.enqueueMany(ops), message);
      if (!editing) staged.forEach((file) => A.attachments.queue(record.id, file));
    }

    async function remove() {
      const info = A.categoryInfo(tx.category, tx.type, S.data.settings);
      const yes = await A.ui.confirm({ title: t('tx.deleteTitle'), text: t('tx.deleteText', { desc: info.name + ', ' + A.fmtMoney(tx.amount, A.currencyOf(tx)) + ', ' + A.fmtDate(tx.date) }) });
      if (!yes) return;
      sheet.close();
      A.ui.saveFeedback(S.enqueue({ type: 'txDelete', id: tx.id }), t('tx.deleted'));
    }

    /* Baris terbawah berisi empat tombol supaya tinggi keypad tetap sama. */
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', ',', 'back'];
    const keypad = el('div', { class: 'keypad' }, keys.map((k, i) => el('button', {
      type: 'button', class: 'key' + (i >= 9 ? ' quarter' : ''), 'aria-label': k === 'back' ? '⌫' : k === ',' ? t('tx.decimal') : k,
      onclick: () => press(k)
    }, k === 'back' ? A.icon('backspace') : k)));

    /* Bukti: pada transaksi baru ditahan sampai Simpan, pada edit langsung disimpan. */
    const staged = fromPhoto && preset.files ? preset.files.slice() : [];
    const proof = A.attachments.control({ txId: editing ? tx.id : '', staged: staged, caption: t('common.optional') });

    let source = null;
    if (fromPhoto) source = el('p', { class: 'notice info' }, t('tx.fromPhoto'));
    else if (editing && tx.source === 'autodebit') {
      source = el('div', { class: 'source-note' },
        el('p', null, el('strong', null, t('tx.fromAuto')), tx.review ? el('span', { class: 'badge' }, t('tx.needsReview')) : null),
        tx.raw ? el('p', { class: 'raw' }, A.maskText(tx.raw)) : null);
    } else if (editing && tx.source && !['manual', 'pengingat', 'foto'].includes(tx.source)) {
      source = el('div', { class: 'source-note' },
        el('p', null, el('strong', null, t('tx.fromNotif', { source: tx.source })), tx.review ? el('span', { class: 'badge' }, t('tx.needsReview')) : null),
        tx.raw ? el('p', { class: 'raw' }, A.maskText(tx.raw)) : null);
    }
    const twin = editing && tx.review ? A.doubleOf(tx, S.data.transactions) : null;
    const twinNote = twin ? el('p', { class: 'notice info' }, t('tx.maybeDouble', { source: twin.source === 'manual' || twin.source === 'foto' || twin.source === 'pengingat' ? t('tx.manualEntry') : twin.source, time: A.fmtTime(A.txTime(twin) || twin.time || '') })) : null;
    let remember = null;
    if (editing && tx.merchant) {
      const box = el('input', { type: 'checkbox', id: 'remember' });
      box.addEventListener('change', () => { state.remember = box.checked; });
      remember = el('label', { class: 'check', for: 'remember' }, box, el('span', null, t('tx.remember', { merchant: tx.merchant })));
    }

    /* Uang masuk yang ternyata pindahan: sumbernya menjadi tujuan, dan bila
       teman masih berutang, asalnya diisi "Talangan teman". */
    function switchType(next) {
      const before = state.type;
      state.type = next;
      state.toAmount = '';
      if (before === 'pemasukan' && next === 'pindah' && state.account && !state.toAccount) {
        const owed = A.insights.owed(S.data.transactions, A.accountInfo('talangan', S.data.settings))
          .find((x) => x.currency === state.currency);
        state.toAccount = state.account;
        state.account = owed && owed.balance > 0 ? 'talangan' : '';
      } else if (before === 'pindah' && next === 'pemasukan' && state.toAccount) {
        state.account = state.toAccount;
        if (holdsMoney(state.account)) state.currency = A.accountCurrency(state.account);
      }
      if (next !== 'pindah') {
        state.toAccount = '';
        if (state.account && !A.isMoneyAccount(state.account)) state.account = '';
      }
      error.textContent = '';
      showAccounts();
      showCategories();
      showAmount();
      revealAccounts();
      showDates();
      paintSave();
      paintDebt();
    }
    const typeSwitch = A.ui.segmented(
      ['pengeluaran', 'pemasukan', 'pindah'].map((v) => ({ value: v, label: t('type.' + v) })),
      state.type, switchType, t('xl.type'));

    categoryBlock = block('category', t('tx.category'), categoryGrid, remember);
    const body = [
      twinNote,
      source,
      block('amount', t('tx.amount'), el('div', { class: 'amount-row' }, currencyButton, amountButton), el('div', { class: 'fee-row' }, feeButton, feeChips), fxBox),
      block('source', t('tx.blockSource'), fromRow.node, toRow.node, toBox, transferNote),
      categoryBlock,
      block('detail', t('tx.blockDetail'), dateRow, el('div', { class: 'note-row' }, noteInput, proof.button), proof.list, debtBox, reminderBox),
      editing ? el('button', { type: 'button', class: 'btn btn-link-danger', onclick: remove }, A.icon('trash'), t('tx.delete')) : null
    ];
    const saveBtn = el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: save });
    const saveLabel = editing ? (tx.review ? t('tx.checked') : t('common.saveChanges')) : t('common.save');
    const footer = [error, el('p', { class: 'key-hint' }, t('tx.keyboard')), keypad, saveBtn];

    const onKey = (e) => {
      if (!A.ui.isTop(sheet.wrap) || e.metaKey || e.ctrlKey) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === ',' || e.key === '.') press(',');
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter' && tag !== 'button') save();
      else return;
      e.preventDefault();
    };

    const photoButton = !editing && !fromPhoto ? el('button', {
      type: 'button', class: 'head-photo', 'aria-label': t('scan.fromPhoto'), onclick: () => { sheet.close(); A.openScan({}); }
    }, A.icon('camera'), el('small', { 'aria-hidden': 'true' }, t('tx.photoShort'))) : null;

    sheet = A.ui.sheet({
      title: t(editing ? 'tx.edit' : 'tx.add'),
      className: 'sheet-tx',
      headExtra: el('div', { class: 'tx-head' }, typeSwitch, photoButton),
      body: body,
      footer: footer,
      onClose: () => { document.removeEventListener('keydown', onKey); proof.dispose(); }
    });
    document.addEventListener('keydown', onKey);
    noteInput.addEventListener('focus', () => sheet.panel.classList.add('typing'));
    noteInput.addEventListener('blur', () => setTimeout(() => sheet.panel.classList.remove('typing'), 150));
    showAccounts();
    showCategories();
    showDates();
    paintSave();
    paintDebt();
    debtReady = true;
    showAmount();
    revealAccounts();
    /* Transfer otomatis yang nominalnya sama dengan utangku: tanyakan sekali. */
    if (editing && tx.review && !state.debtId && tx.type === 'pengeluaran') {
      const match = A.matchOwed(tx);
      if (match) {
        A.ui.dialog({
          title: t('iowe.isPayment'), text: t('iowe.ask', { amount: A.fmtMoney(tx.amount, A.currencyOf(tx)), name: match.friend, title: match.title }),
          actions: [{ label: t('iowe.askNo'), value: false }, { label: t('iowe.askYes'), value: true, style: 'btn-primary' }]
        }).then((yes) => { if (yes === true) { state.debtId = match.id; paintDebt(); } });
      }
    }
  };
})();
