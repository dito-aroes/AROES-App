/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : form-transaksi.js
 * Fungsi : Panel tambah dan edit transaksi, dengan keypad besar,
 *          sumber dana, biaya admin/lain, lampiran bukti, validasi,
 *          dan konfirmasi hapus.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const FEE_PRESETS = [1000, 2500, 6500];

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
    const today = A.today();
    const preset = (!editing && options && options.preset) || {};
    const usable = A.accountList(S.data.settings).filter((a) => a.active && A.isMoneyAccount(a.id));
    const fromPhoto = preset.source === 'foto';
    const state = {
      type: tx ? tx.type : preset.type || 'pengeluaran',
      account: tx ? tx.account || '' : preset.account || (usable.length === 1 ? usable[0].id : ''),
      toAccount: tx ? tx.toAccount || '' : preset.toAccount || '',
      amount: tx ? String(tx.amount) : preset.amount ? String(preset.amount) : '',
      fee: tx ? (tx.fee ? String(tx.fee) : '') : (preset.fee ? String(preset.fee) : ''),
      category: tx ? tx.category : preset.category || '',
      date: tx ? tx.date : preset.date || today,
      note: tx ? tx.note || '' : preset.note || '',
      target: 'amount',
      feeTouched: false,
      remember: false
    };
    let sheet = null;
    let asking = false;

    const amountValue = el('output', { class: 'amount-value' });
    const feeSummary = el('span', { class: 'fee-summary' });
    const amountButton = el('button', { type: 'button', class: 'amount', onclick: () => setTarget('amount') },
      el('span', { class: 'sr-only' }, t('tx.amount')), amountValue, feeSummary);
    const feeValue = el('strong');
    const feeButton = el('button', { type: 'button', class: 'fee-value', onclick: () => setTarget('fee') }, el('span', null, t('tx.fee')), feeValue);
    const feeChips = el('div', { class: 'fee-chips' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const categoryGrid = el('div', { class: 'cat-grid', role: 'radiogroup', 'aria-label': t('tx.category') });
    const transferNote = el('p', { class: 'field-hint' }, t('tx.transferNote'));
    const accountRow = () => {
      const label = el('span', { class: 'acc-label' });
      const chips = el('div', { class: 'acc-chips', role: 'radiogroup' });
      return { label: label, chips: chips, node: el('div', { class: 'acc-row' }, label, chips) };
    };
    const fromRow = accountRow();
    const toRow = accountRow();
    const dateRow = el('div', { class: 'date-row' });
    const noteInput = el('input', { type: 'text', class: 'note-input', maxlength: '500', placeholder: t('tx.note'), 'aria-label': t('tx.note'), value: state.note, enterkeyhint: 'done' });
    noteInput.addEventListener('input', () => { state.note = noteInput.value; });
    noteInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') noteInput.blur(); });

    function showAmount() {
      amountValue.textContent = A.fmtRp(Number(state.amount || 0));
      amountValue.classList.toggle('zero', !state.amount);
      feeValue.textContent = A.fmtRp(Number(state.fee || 0));
      amountButton.classList.toggle('target', state.target === 'amount');
      feeButton.classList.toggle('target', state.target === 'fee');
      const fee = Number(state.fee || 0);
      const amount = Number(state.amount || 0);
      feeSummary.hidden = !fee;
      if (fee) {
        feeSummary.textContent = state.type === 'pemasukan'
          ? t('tx.netIn', { amount: A.fmtRp(Math.max(0, amount - fee)) })
          : t('tx.totalOut', { amount: A.fmtRp(state.type === 'pindah' ? fee : amount + fee) });
      }
      feeChips.replaceChildren(
        ...FEE_PRESETS.map((v) => el('button', {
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

    function press(key) {
      let value = state[state.target];
      if (key === 'back') value = value.slice(0, -1);
      else value = (value + key).replace(/^0+/, '').slice(0, 12);
      state[state.target] = value;
      if (state.target === 'fee') state.feeTouched = true;
      error.textContent = '';
      showAmount();
    }

    function fillAccounts(row, labelKey, list, selected, onPick) {
      row.label.textContent = t(labelKey);
      row.chips.setAttribute('aria-label', t(labelKey));
      const left = row.chips.scrollLeft;
      row.chips.replaceChildren(...list.map((a) => el('button', {
        type: 'button', role: 'radio', class: 'chip' + (selected === a.id ? ' on' : ''), 'aria-checked': selected === a.id ? 'true' : 'false',
        'aria-label': a.name, dataset: { account: a.id },
        onclick: () => { onPick(a.id); error.textContent = ''; showAccounts(); }
      }, a.short)));
      row.chips.scrollLeft = left;
    }

    function showAccounts() {
      const moving = state.type === 'pindah';
      const keep = tx ? [tx.account, tx.toAccount] : [state.account, state.toAccount];
      const list = orderedAccounts(S.data.settings, keep, moving).filter((a) => moving || A.isMoneyAccount(a.id));
      const labelKey = moving ? 'acc.from' : state.type === 'pemasukan' ? 'acc.into' : 'acc.source';
      fillAccounts(fromRow, labelKey, list, state.account, (id) => {
        state.account = id;
        if (state.toAccount === id) state.toAccount = '';
      });
      toRow.node.hidden = !moving;
      if (moving) fillAccounts(toRow, 'acc.to', list.filter((a) => a.id !== state.account), state.toAccount, (id) => { state.toAccount = id; });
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

    function showCategories() {
      transferNote.hidden = state.type !== 'pindah';
      categoryGrid.hidden = state.type === 'pindah';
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
      const yesterday = A.addDays(today, -1);
      const other = state.date !== today && state.date !== yesterday;
      const picker = el('input', { type: 'date', value: state.date, max: '2100-12-31', 'aria-label': t('tx.date') });
      picker.addEventListener('change', () => { if (A.isDate(picker.value)) { state.date = picker.value; showDates(); } });
      dateRow.replaceChildren(
        el('button', { type: 'button', class: 'chip' + (state.date === today ? ' on' : ''), onclick: () => { state.date = today; showDates(); } }, t('common.today')),
        el('button', { type: 'button', class: 'chip' + (state.date === yesterday ? ' on' : ''), onclick: () => { state.date = yesterday; showDates(); } }, t('common.yesterday')),
        el('label', { class: 'chip date-chip' + (other ? ' on' : '') }, A.icon('calendar'), el('span', null, other ? A.fmtDate(state.date, { day: 'numeric', month: 'short' }) : t('tx.date')), picker));
    }

    async function save() {
      if (asking) return;
      const amount = Number(state.amount || 0);
      const fee = Number(state.fee || 0);
      const fail = (message, node) => { error.textContent = message; A.ui.shake(node); };
      if (!(amount > 0)) { setTarget('amount'); return fail(t('tx.errAmount'), amountButton); }
      if (!state.account) return fail(t(state.type === 'pemasukan' ? 'acc.errInto' : 'acc.errFrom'), fromRow.node);
      if (state.type === 'pindah' && !state.toAccount) return fail(t('acc.errTo'), toRow.node);
      if (state.type !== 'pindah' && !state.category) return fail(t('tx.errCategory'), categoryGrid);
      if (state.type === 'pemasukan' && fee > amount) { setTarget('fee'); return fail(t('tx.errFee'), feeButton); }
      if (!A.isDate(state.date)) return fail(t('tx.errDate'), dateRow);

      if (S.data.settings.askFee && !editing && !state.feeTouched && !fee) {
        asking = true;
        const choice = await A.ui.dialog({
          title: t('tx.askFeeTitle'), grid: true,
          actions: [{ label: t('tx.feeNone'), value: 0, style: 'btn-primary' }]
            .concat(FEE_PRESETS.map((v) => ({ label: A.fmtRp(v), value: v })))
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
        note: state.note.trim(),
        source: editing ? tx.source : preset.source || 'manual',
        merchant: editing ? tx.merchant || '' : preset.merchant || '',
        review: false,
        createdAt: editing ? tx.createdAt : now,
        updatedAt: now,
        raw: editing ? tx.raw || '' : ''
      };
      sheet.close();
      A.ui.saveFeedback(
        S.enqueue(editing ? { type: 'txUpdate', tx: record, remember: state.remember } : { type: 'txAdd', tx: record }),
        t(editing ? 'tx.updated' : 'tx.saved'));
      if (!editing) staged.forEach((file) => A.attachments.queue(record.id, file));
    }

    async function remove() {
      const info = A.categoryInfo(tx.category, tx.type, S.data.settings);
      const yes = await A.ui.confirm({ title: t('tx.deleteTitle'), text: t('tx.deleteText', { desc: info.name + ', ' + A.fmtRp(tx.amount) + ', ' + A.fmtDate(tx.date) }) });
      if (!yes) return;
      sheet.close();
      A.ui.saveFeedback(S.enqueue({ type: 'txDelete', id: tx.id }), t('tx.deleted'));
    }

    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'];
    const keypad = el('div', { class: 'keypad' }, keys.map((k) => el('button', {
      type: 'button', class: 'key', 'aria-label': k === 'back' ? '⌫' : k,
      onclick: () => press(k)
    }, k === 'back' ? A.icon('backspace') : k)));

    /* Bukti: pada transaksi baru ditahan sampai Simpan, pada edit langsung disimpan. */
    const staged = fromPhoto && preset.files ? preset.files.slice() : [];
    const proof = A.attachments.control({ txId: editing ? tx.id : '', staged: staged });

    let source = null;
    if (fromPhoto) source = el('p', { class: 'notice info' }, t('tx.fromPhoto'));
    else if (editing && tx.source && !['manual', 'pengingat', 'foto'].includes(tx.source)) {
      source = el('div', { class: 'source-note' },
        el('p', null, el('strong', null, t('tx.fromNotif', { source: tx.source })), tx.review ? el('span', { class: 'badge' }, t('tx.needsReview')) : null),
        tx.raw ? el('p', { class: 'raw' }, A.maskText(tx.raw)) : null);
    }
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
      if (before === 'pemasukan' && next === 'pindah' && state.account && !state.toAccount) {
        const owed = A.insights.balanceOf(S.data.transactions, A.accountInfo('talangan', S.data.settings));
        state.toAccount = state.account;
        state.account = owed > 0 ? 'talangan' : '';
      } else if (before === 'pindah' && next === 'pemasukan' && state.toAccount) {
        state.account = state.toAccount;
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
    }
    const typeSwitch = A.ui.segmented(
      ['pengeluaran', 'pemasukan', 'pindah'].map((v) => ({ value: v, label: t('type.' + v) })),
      state.type, switchType, t('xl.type'));

    const body = [
      source, typeSwitch, amountButton,
      el('div', { class: 'fee-row' }, feeButton, feeChips),
      fromRow.node, toRow.node, transferNote, categoryGrid, remember, dateRow,
      el('div', { class: 'note-row' }, noteInput, proof.button), proof.list,
      editing ? el('button', { type: 'button', class: 'btn btn-link-danger', onclick: remove }, A.icon('trash'), t('tx.delete')) : null
    ];
    const saveLabel = editing ? (tx.review ? t('tx.checked') : t('common.saveChanges')) : t('common.save');
    const footer = [error, keypad, el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: save }, saveLabel)];

    const onKey = (e) => {
      if (!A.ui.isTop(sheet.wrap) || e.metaKey || e.ctrlKey) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter' && tag !== 'button') save();
      else return;
      e.preventDefault();
    };

    const photoButton = !editing && !fromPhoto ? el('button', {
      type: 'button', class: 'btn btn-small btn-secondary head-extra', onclick: () => { sheet.close(); A.openScan({}); }
    }, A.icon('camera'), t('scan.fromPhoto')) : null;

    sheet = A.ui.sheet({
      title: t(editing ? 'tx.edit' : 'tx.add'),
      className: 'sheet-tx',
      headExtra: photoButton,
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
    showAmount();
    revealAccounts();
  };
})();
