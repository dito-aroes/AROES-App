/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : foto.js
 * Fungsi : Mencatat dari foto: nota belanja (centang item milikmu dan atur
 *          berapa qty yang kamu ambil), bukti transaksi, daftar mutasi, dan
 *          layar saldo.
 * Aturan : hasil baca hanya usulan. Tidak ada yang disimpan sebelum
 *          kamu memeriksanya dan menekan tombol simpan. Mata uangnya
 *          mengikuti sumber dana yang dipilih.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const S = A.store;
  const el = A.el;
  const KINDS = ['receipt', 'transaction', 'list', 'balance'];
  const SCAN_SIDE = 2400;
  const SCAN_CHARS = 2600000;

  /* Animasi membaca, dipakai semua fitur unggah dan analisis (nota, saldo, mutasi):
     foto asli dengan garis pindai, tahap yang berganti, bilah progres, lalu Selesai.
     Kembalian: node (dipasang di layar), finish() (Promise sesudah tahap Selesai), stop(). */
  A.scanAnim = function (file, stages) {
    const t = A.t;
    const isImage = file && /^image\//.test(file.type || '');
    const url = isImage ? URL.createObjectURL(file) : '';
    const paper = el('div', { class: 'scan-paper', 'aria-hidden': 'true' }, ['m', 'l', 's', 'l', 'm', 'l', 's', 'm', 'l', 'm'].map((w) => el('i', { class: w })));
    const preview = url ? el('img', { class: 'scan-photo', src: url, alt: '' }) : paper;
    const check = el('div', { class: 'scan-check', 'aria-hidden': 'true' }, A.icon('check'));
    const card = el('div', { class: 'scan-card' }, preview, el('div', { class: 'scan-dim' }),
      ...[0, 1, 2, 3, 4].map((n) => { const hl = el('i', { class: 'scan-hl' }); hl.style.setProperty('--n', n); return hl; }),
      el('i', { class: 'scan-corner tl' }), el('i', { class: 'scan-corner tr' }), el('i', { class: 'scan-corner bl' }), el('i', { class: 'scan-corner br' }),
      el('div', { class: 'scan-line' }), check);
    const stage = el('p', { class: 'scan-stage' }, t(stages[0]));
    const fill = el('b');
    const bar = el('div', { class: 'scan-bar', 'aria-hidden': 'true' }, fill);
    const dots = stages.map(() => el('span'));
    const wrap = el('div', { class: 'scan-wait scan-anim', role: 'status', 'aria-live': 'polite' }, card, stage, el('p', { class: 'field-hint scan-hint' }, t('scan.readingHint')), bar, el('div', { class: 'scan-dots', 'aria-hidden': 'true' }, dots));
    const state = { wrap: wrap, progress: 6, tick: 0, timer: 0 };
    const draw = () => {
      const at = Math.min(stages.length - 1, Math.floor(state.tick / 7));
      A.setText(stage, t(stages[at]));
      dots.forEach((d, i) => d.classList.toggle('on', i <= at));
      fill.style.width = state.progress + '%';
    };
    state.timer = setInterval(() => { state.tick += 1; state.progress += (90 - state.progress) * 0.06; draw(); }, 220);
    draw();
    const stop = () => { clearInterval(state.timer); if (url) URL.revokeObjectURL(url); };
    return {
      node: wrap,
      stop: stop,
      finish: () => {
        clearInterval(state.timer);
        wrap.classList.add('done');
        A.setText(stage, t('scan.done'));
        fill.style.width = '100%';
        dots.forEach((d) => d.classList.add('on'));
        return new Promise((resolve) => setTimeout(resolve, 650));
      }
    };
  };

  /* ---------- Hitungan nota (fungsi murni, mudah diuji) ---------- */
  const itemSum = (s) => A.cents(A.sum(s.items, (i) => i.amount));
  const extraSum = (s) => A.cents(s.tax + s.service + s.other - s.discount + s.rounding);
  A.receiptTotal = (s) => A.cents(s.total || Math.max(0, itemSum(s) + extraSum(s)));
  /* Nota yang memakai sen, atau mata uang yang mengenal sen, dibagi sampai
     sen; selain itu dibulatkan ke satuan. */
  const rounded = (s, value) => (!A.wholeCurrency(s.currency || A.BASE) ||
    [s.total, s.tax, s.service, s.other, s.discount, s.rounding].concat(s.items.map((i) => i.amount)).some(A.hasCents)
    ? A.cents(value) : Math.round(value));

  /* Satu baris bisa berisi beberapa barang. "units" = berapa yang punyamu;
     "portion" = satu bagian itu masih dipatungan berapa orang. */
  const qtyOf = (i) => (i.qty > 1 ? i.qty : 1);
  const unitsOf = (i) => (i.units >= 1 && i.units <= qtyOf(i) ? i.units : qtyOf(i));
  const whole = (i) => unitsOf(i) === qtyOf(i) && !(i.portion > 1);
  A.itemShare = (i) => i.amount * unitsOf(i) / qtyOf(i) / (i.portion || 1);

  /* Bagianmu: item yang dicentang, ditambah pajak, service, dan diskon
     sesuai porsinya. Bila semua item milikmu penuh, sama dengan total. */
  A.receiptShare = function (s) {
    if (!s.items.length) return A.receiptTotal(s);
    const picked = s.items.filter((i) => i.mine);
    if (!picked.length) return 0;
    if (picked.length === s.items.length && picked.every(whole)) return A.receiptTotal(s);
    const all = itemSum(s);
    if (!all) return 0;
    const own = A.sum(picked, A.itemShare);
    return Math.max(0, rounded(s, own + extraSum(s) * own / all));
  };

  /* Dari nota yang sudah diperiksa menjadi daftar perubahan. */
  A.receiptOps = function (s, existing, time) {
    const mine = A.receiptShare(s);
    const others = 0;
    const now = new Date().toISOString();
    const currency = s.currency || A.BASE;
    /* Sub-menu ikut nama induknya: "Ramen x4 (NORMAL)". */
    const noted = [];
    s.items.forEach((i) => {
      if (!i.name.trim()) return;
      if (i.sub && noted.length) { noted[noted.length - 1].subs.push(i.name.trim()); return; }
      if (i.mine) noted.push({ text: i.name.trim() + (qtyOf(i) > 1 ? ' x' + unitsOf(i) : '') + (i.portion > 1 ? ' (1/' + i.portion + ')' : ''), subs: [] });
    });
    const note = noted.map((x) => x.text + (x.subs.length ? ' (' + x.subs.join(', ') + ')' : '')).join(', ').slice(0, 500);
    const merchant = s.merchant.trim().slice(0, 60);
    const expense = existing
      ? Object.assign({}, existing, { amount: mine, category: s.category, note: note || existing.note, account: s.account, currency: currency, merchant: existing.merchant || merchant, review: false, updatedAt: now })
      : {
        id: A.uid(), date: s.date, time: time || (s.date === A.today() ? A.timeNow() : ''), type: 'pengeluaran', amount: mine, fee: 0,
        category: s.category, account: s.account, toAccount: '', currency: currency, note: note, source: 'foto', merchant: merchant, review: false,
        createdAt: now, updatedAt: now, raw: ''
      };
    delete expense.attachments;
    const ops = [{ type: existing ? 'txUpdate' : 'txAdd', tx: expense }];
    return { ops: ops, expense: expense, others: others };
  };

  /* ---------- Split Bill: porsi tiap anggota per item ---------- */
  /* Item tanpa pilihan = milikku sendiri. Pajak, service, dan biaya lain ikut porsi masing-masing;
     sisa pembulatan masuk ke porsi pertama yang punya bagian (aku lebih dulu). */
  const whoOf = (s, i) => {
    const valid = new Set(['me'].concat(s.split.members.map((m) => m.id)));
    return (i.who || []).filter((id) => valid.has(id));
  };
  A.splitShares = function (s) {
    const ids = ['me'].concat(s.split.members.map((m) => m.id));
    const sums = {};
    ids.forEach((id) => { sums[id] = 0; });
    let all = 0;
    s.items.forEach((i) => { const who = whoOf(s, i); if (who.length) all += i.amount; who.forEach((id) => { sums[id] += i.amount / who.length; }); });
    all = A.cents(all);
    const total = A.receiptTotal(s);
    const out = {};
    ids.forEach((id) => { out[id] = all ? rounded(s, total * sums[id] / all) : 0; });
    const diff = A.cents(total - A.sum(ids, (id) => out[id]));
    const first = ids.find((id) => out[id] > 0);
    if (first && diff) out[first] = A.cents(out[first] + diff);
    return out;
  };
  A.splitWho = whoOf;

  /* Dari tagihan yang sudah diperiksa menjadi daftar perubahan. Aku yang bayar: pengeluaran penuh dan utang
     teman. Anggota lain yang bayar: utangku kepadanya dan pengingat; pengeluaran dicatat saat aku melunasi. */
  /* Rincian Split Bill untuk dibagikan sebagai PDF: item dan siapa yang ikut, biaya lain, lalu porsi tiap orang. */
  A.splitPdf = function (s) {
    const t = A.t;
    const cur = s.currency || A.BASE;
    const fmt = (n) => A.fmtMoney(n, cur);
    const shares = A.splitShares(s);
    const nameOf = (id) => (id === 'me' ? t('shared.you') : (s.split.members.find((m) => m.id === id) || { name: '?' }).name);
    const rows = [];
    s.items.forEach((i) => {
      if (!i.name.trim()) return;
      if (i.sub && rows.length) { rows[rows.length - 1].subs.push(i.name.trim()); return; }
      rows.push({ item: i, subs: [] });
    });
    const itemRows = rows.map((r) => {
      const who = whoOf(s, r.item);
      const note = (r.subs.length ? '(' + r.subs.join(', ') + ') ' : '') + (who.length ? who.map(nameOf).join(', ') : t('split.pdfMine'));
      return { left: r.item.name.trim() + (qtyOf(r.item) > 1 ? ' x' + unitsOf(r.item) : ''), right: fmt(r.item.amount), note: note };
    });
    const extras = [['scan.tax', s.tax], ['scan.service', s.service], ['scan.other', s.other], ['scan.discount', s.discount ? -Math.abs(s.discount) : 0], ['split.pdfRounding', s.rounding]]
      .filter((x) => x[1]).map((x) => ({ left: t(x[0]), right: fmt(x[1]) }));
    const people = ['me'].concat(s.split.members.map((m) => m.id)).filter((id) => shares[id] > 0 || id === 'me');
    const title = (s.merchant.trim() || t('scan.receipt')).slice(0, 60);
    return {
      title: title,
      subtitle: [A.fmtDate(s.date, { day: 'numeric', month: 'long', year: 'numeric' }), t('split.pdfCurrency', { code: cur }), t('split.pdfPaidBy', { name: nameOf(s.split.payer) })].join('   |   '),
      footer: t('split.pdfFooter'),
      blocks: [
        { head: t('split.pdfItems'), rows: itemRows.concat(extras, [{ left: t('scan.total'), right: fmt(A.receiptTotal(s)), bold: true }]) },
        { head: t('split.perPerson'), rows: people.map((id) => ({ left: nameOf(id) + (id === s.split.payer ? '  (' + t('split.pdfPayer') + ')' : ''), right: fmt(shares[id] || 0), bold: true })) }
      ]
    };
  };

  A.splitOps = function (s, time) {
    const shares = A.splitShares(s);
    const now = new Date().toISOString();
    const currency = s.currency || A.BASE;
    const billId = s.split.billId || A.uid();
    const title = (s.merchant.trim() || A.t('scan.receipt')).slice(0, 60);
    const me = s.split.payer === 'me';
    const ops = [];
    let expense = null;
    const debt = (friend, direction, amount, txId) => ({
      type: 'debtAdd',
      debt: { id: A.uid(), billId: billId, txId: txId, title: title, date: s.date, friend: friend.trim().slice(0, 40), direction: direction, amount: amount, paid: 0, payments: [], currency: currency, status: 'open', createdAt: now, updatedAt: now }
    });
    if (me) {
      const full = Object.assign({}, s, { payAll: false, items: s.items.map((i) => Object.assign({}, i, { mine: true, units: qtyOf(i), portion: 1 })) });
      const built = A.receiptOps(full, null, time);
      expense = built.expense;
      /* Tagihan dalam mata uang lain dari sumber dananya: pengeluaranku dicatat dalam mata uang sumber dana, lengkap dengan nominal asingnya. */
      const own = s.account ? A.accountCurrency(s.account) : '';
      if (own && own !== currency) {
        const converted = A.convert(expense.amount, currency, own);
        if (converted !== null) {
          Object.assign(expense, { fxCurrency: currency, fxAmount: expense.amount, fxAuto: true, amount: converted, currency: own });
        }
      }
      built.ops.forEach((op) => ops.push(op));
      s.split.members.forEach((m) => { if (shares[m.id] > 0) ops.push(debt(m.name, 'they', shares[m.id], expense.id)); });
    } else {
      const payer = s.split.members.find((m) => m.id === s.split.payer);
      ops.push(debt(payer.name, 'me', shares.me, ''));
      ops.push({
        type: 'remAdd',
        reminder: {
          id: 'rm_' + billId, title: A.t('split.reminderTitle', { name: payer.name.trim(), title: title }).slice(0, 80), dueDate: s.split.due, category: 'tagihan', scope: '',
          estCost: shares.me, currency: currency, repeatEvery: 0, repeatUnit: '', offsets: (S.data.settings.notify.defaultOffsets || [3, 1]).slice(), notifyTime: '', duration: '',
          autoNext: false, autoDebit: false, debitAccount: '', debitHold: '', anchor: '', location: '', link: '', phone: '', note: '', status: 'aktif', createdAt: now, updatedAt: now
        }
      });
    }
    return { ops: ops, expense: expense, shares: shares, billId: billId, owed: !me };
  };

  /* Transaksi yang tampaknya sudah tercatat (nominal sama, tanggal berdekatan). */
  A.findRecorded = function (amount, date, types, account, used, currency) {
    return A.insights.sortRecent(S.data.transactions).find((x) => (!used || !used.has(x.id)) && (!currency || A.currencyOf(x) === currency) &&
      x.amount === amount && types.includes(x.type) && Math.abs(A.daysBetween(x.date, date)) <= 1 &&
      (!account || !x.account || A.insights.involves(x, account))) || null;
  };

  /* ---------- Bagian tampilan bersama ---------- */
  const moneyAccounts = () => A.accountList(S.data.settings).filter((a) => A.isMoneyAccount(a.id));
  /* Mata uang sumber dana yang dipilih; sebelum dipilih: mata uang utama. */
  const currencyFor = (account) => (account ? A.accountCurrency(account) : A.mainCurrency());
  const accountOptions = (keep) => moneyAccounts().filter(keep || (() => true)).map((a) => el('option', { value: a.id }, a.name + (A.isMultiCurrency() ? ' (' + a.currency + ')' : '')));
  function defaultAccount(found) {
    const list = moneyAccounts();
    if (found && list.some((a) => a.id === found)) return found;
    const active = list.filter((a) => a.active);
    return active.length === 1 ? active[0].id : '';
  }

  function describe(x) {
    const settings = S.data.settings;
    return [x.merchant || x.note || A.categoryInfo(x.category, x.type, settings).name, A.money(x.amount, A.currencyOf(x)),
      A.accountRoute(x, settings), A.fmtDate(x.date, { day: 'numeric', month: 'short' })].join(', ');
  }

  function accountPicker(labelKey, selected, onPick) {
    const chips = el('div', { class: 'acc-chips', role: 'radiogroup', 'aria-label': A.t(labelKey) });
    let current = selected;
    const main = A.mainCurrency();
    const render = () => chips.replaceChildren(...A.orderedAccounts(S.data.settings, [current], false).map((a) => el('button', {
      type: 'button', role: 'radio', class: 'chip' + (current === a.id ? ' on' : ''), 'aria-checked': current === a.id ? 'true' : 'false',
      'aria-label': a.name, dataset: { account: a.id },
      onclick: () => { current = a.id; render(); onPick(a.id); }
    }, a.short, a.currency !== main ? el('small', null, a.currency) : null)));
    render();
    return el('div', { class: 'acc-row' }, el('span', { class: 'acc-label' }, A.t(labelKey)), chips);
  }

  function footer(onSave) {
    const error = el('p', { class: 'form-error', role: 'alert' });
    const submit = el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => onSave() });
    return {
      error: error, submit: submit, nodes: [error, submit],
      fail: (message, node) => { error.textContent = message; if (node) A.ui.shake(node); }
    };
  }

  const checkbox = (checked, label, onChange) => {
    const box = el('input', { type: 'checkbox', checked: checked, 'aria-label': label });
    box.addEventListener('change', () => onChange(box.checked));
    return el('label', { class: 'item-check' }, box);
  };

  /* ---------- Nota belanja ---------- */
  function receiptView(ctx, close) {
    const t = A.t;
    const read = ctx.result.receipt;
    const s = ctx.state.receipt || (ctx.state.receipt = {
      merchant: read.merchant || '', date: ctx.result.date,
      items: read.items.map((i) => ({ name: i.name, qty: i.qty > 1 ? i.qty : 1, amount: i.amount, sub: !!i.sub, mine: true, units: i.qty > 1 ? i.qty : 1, portion: 1 })),
      tax: read.tax, service: read.service, other: read.other, discount: read.discount, rounding: read.rounding,
      total: read.totalFound ? read.total : 0, readTotal: read.totalFound ? read.total : 0, category: read.category || 'lainnya',
      account: defaultAccount(ctx.account || ctx.result.account), payAll: false, keep: !!ctx.image, duplicate: 'update',
      split: { on: false, members: [], payer: 'me', due: '', dueTouched: false, serial: 1 }
    });
    /* Split Bill: mata uang tagihan boleh dipilih sendiri; awalnya mata uang utama. Selain itu ikut sumber dananya. */
    const billCurrency = () => (s.split.on && s.split.currency ? s.split.currency : currencyFor(s.account));
    s.currency = billCurrency();
    const fmt = (n) => A.fmtMoney(n, s.currency);
    const foot = footer(save);
    const list = el('ul', { class: 'items' });
    const empty = el('p', { class: 'notice info' }, t('scan.noItems'));
    const mismatch = el('p', { class: 'notice warn', role: 'status' });
    const shareValue = el('strong', { class: 'share-value' });
    const subtotal = el('strong', null);
    const subtotalRow = el('p', { class: 'sum-row read' }, el('span', null, t('scan.subtotal')), subtotal);
    const shareBox = el('div', { class: 'share-box' }, el('span', null, t('scan.yourShare')), shareValue);
    const payHint = el('p', { class: 'field-hint' });
    const payBox = el('div', { class: 'pay-box' }, A.ui.toggle(t('scan.payAll'), '', s.payAll, (v) => { s.payAll = v; update(); }), payHint);
    const dupBox = el('div', { class: 'dup' });
    const paid = () => (s.payAll ? Math.max(A.receiptTotal(s), A.receiptShare(s)) : A.receiptShare(s));
    const recorded = () => (A.receiptShare(s) > 0 ? A.findRecorded(paid(), s.date, ['pengeluaran'], '', null, s.currency) : null);

    const totalInput = A.ui.moneyInput(s.total, { 'aria-label': t('scan.total') });
    let totalTouched = false, lastCounted = null;
    totalInput.addEventListener('input', () => { totalTouched = true; s.total = totalInput.amount(); update(); });
    const numberRow = (labelKey, key) => {
      const input = A.ui.moneyInput(s[key], { 'aria-label': t(labelKey) });
      input.addEventListener('input', () => { s[key] = input.amount(); update(); });
      return el('label', { class: 'sum-row' }, el('span', null, t(labelKey), A.ui.optTag()), input);
    };

    function itemRow(item) {
      const row = el(item.sub ? 'div' : 'li', { class: 'item' + (s.split.on ? ' split' : '') + (item.sub ? ' sub' : '') });
      const label = () => item.name || t('scan.item');
      const name = el('input', { type: 'text', class: 'item-name', maxlength: '60', value: item.name, placeholder: t('scan.itemName') + ' (' + t('common.optional') + ')', 'aria-label': t('scan.itemName') });
      const qty = el('input', { type: 'text', class: 'item-qty', inputmode: 'numeric', maxlength: '3', autocomplete: 'off', value: String(item.qty), 'aria-label': t('scan.qtyOf', { name: label() }) });
      const unit = A.ui.moneyInput(item.amount / item.qty, { class: 'item-unit-input', 'aria-label': t('split.unitPrice', { name: label() }) });
      const who = s.split.on && !item.sub ? whoBox(item) : null;
      const amount = A.ui.moneyInput(item.amount, { class: 'item-amount', 'aria-label': t('scan.lineTotal', { name: label() }) });
      const units = el('output', { class: 'step-value' });
      const ofQty = el('span', null);
      const step = (by) => {
        item.units = Math.min(item.qty, Math.max(1, item.units + by));
        sync();
        update();
      };
      const fewer = el('button', { type: 'button', class: 'step', 'aria-label': t('scan.fewer', { name: label() }), onclick: () => step(-1) }, '−');
      const more = el('button', { type: 'button', class: 'step', 'aria-label': t('scan.more', { name: label() }), onclick: () => step(1) }, '+');
      const counter = el('div', { class: 'item-units' }, el('span', null, t('scan.units')), el('div', { class: 'stepper' }, fewer, units, more), ofQty);
      const portion = el('select', { value: String(item.portion), 'aria-label': t('scan.portionOf', { name: label() }) },
        Array.from({ length: 10 }, (_, i) => el('option', { value: String(i + 1) }, i ? t('scan.splitBy', { n: i + 1 }) : t('scan.full'))));
      const own = el('strong', { class: 'item-own' });
      const extra = el('div', { class: 'item-extra' }, counter, el('div', { class: 'item-share' }, portion, own));
      const sync = () => {
                counter.hidden = item.qty < 2;
        units.textContent = String(item.units);
        ofQty.textContent = t('scan.ofQty', { n: item.qty });
        fewer.disabled = item.units <= 1;
        more.disabled = item.units >= item.qty;
        if (document.activeElement !== unit) unit.setAmount(rounded(s, item.amount / item.qty));
        A.setText(own, fmt(rounded(s, A.itemShare(item))));
      };
      name.addEventListener('input', () => { item.name = name.value; });
      qty.addEventListener('input', () => {
        qty.value = qty.value.replace(/\D/g, '');
        const all = item.units === item.qty && item.qty > 1;
        const each = item.amount / item.qty;
        item.qty = Math.max(1, Number(qty.value) || 1);
        item.units = all ? item.qty : Math.min(item.units, item.qty);
        item.amount = rounded(s, each * item.qty);
        amount.setAmount(item.amount);
        sync();
        update();
        if (who) who.refresh();
      });
      qty.addEventListener('blur', () => { qty.value = String(item.qty); });
      amount.addEventListener('input', () => { item.amount = amount.amount(); sync(); update(); if (who) who.refresh(); });
      unit.addEventListener('input', () => { item.amount = rounded(s, unit.amount() * item.qty); amount.setAmount(item.amount); update(); if (who) who.refresh(); });
      portion.addEventListener('change', () => { item.portion = Number(portion.value); sync(); update(); });
      row.append(...[
        name,
        el('button', { type: 'button', class: 'icon-btn item-del', 'aria-label': t('scan.removeItem', { name: label() }), onclick: () => { const at = s.items.indexOf(item); let n = 1; if (!item.sub) while (s.items[at + n] && s.items[at + n].sub) n++; s.items.splice(at, n); draw(); } }, A.icon('close')),
        el('div', { class: 'item-line' }, qty, el('span', { class: 'item-sep', 'aria-hidden': 'true' }, '×'), unit, el('span', { class: 'item-sep', 'aria-hidden': 'true' }, '='), amount),
        who].filter(Boolean));
      sync();
      return row;
    }

    /* ---------- Split Bill ---------- */
    const sp = s.split;
    const everyone = () => ['me'].concat(sp.members.map((m) => m.id));
    const nameOf = (id) => (id === 'me' ? t('shared.you') : (sp.members.find((m) => m.id === id) || { name: '?' }).name);
    const face = (id, small) => A.friendAvatar(nameOf(id), small ? 'small' : '');
    const toggleChip = el('button', { type: 'button', class: 'chip split-toggle', 'aria-pressed': 'false', onclick: () => toggleSplit() }, A.icon('users'), t('split.toggle'));
    const membersRow = el('div', { class: 'split-members' });
    const payerBox = el('div', { class: 'split-payer' });
    const dueInput = el('input', { type: 'date', value: sp.due });
    dueInput.addEventListener('change', () => { if (A.isDate(dueInput.value)) { sp.due = dueInput.value; sp.dueTouched = true; } });
    const dueField = A.ui.field(t('split.due'), dueInput, t('split.dueHint'));
    const splitHint = el('p', { class: 'field-hint' });
    const splitTotals = el('div', { class: 'tx-block split-totals', 'aria-live': 'polite' });
    const currencySelect = el('select', { class: 'split-currency', 'aria-label': t('split.currency') }, A.CODES.map((c) => el('option', { value: c }, c)));
    currencySelect.addEventListener('change', () => { sp.currency = currencySelect.value; s.currency = billCurrency(); paintSplit(); draw(); });
    const currencyField = A.ui.field(t('split.currency'), currencySelect, t('split.currencyHint'));
    const splitActions = el('div', { class: 'two-cols split-actions' });
    const pdfButton = el('button', { type: 'button', class: 'btn btn-secondary split-pdf', onclick: () => exportPdf() }, A.icon('download'), t('split.pdf'));
    const linkButton = el('button', { type: 'button', class: 'btn btn-secondary split-link', onclick: () => shareLink() }, A.icon('users'), t('split.link'));
    async function shareLink() {
      if (!sp.members.length) return foot.fail(t('split.errMembers'), membersRow);
      if (s.items.some((i) => i.amount > 0 && !whoOf(s, i).length)) return foot.fail(t('split.errUnassigned'), list);
      const link = await A.bagikan.link(s);
      const field = el('textarea', { class: 'share-link-text', readOnly: true, rows: '4', 'aria-label': t('split.link') }, link);
      let linkSheet = null;
      linkSheet = A.ui.sheet({
        title: t('split.linkTitle'), className: 'sheet-form',
        body: [
          el('p', { class: 'field-hint' }, t(sp.payer === 'me' ? 'split.linkHint' : 'split.linkHintOther')),
          el('p', { class: 'notice info' }, t('split.linkPrivacy')),
          field
        ],
        footer: [el('div', { class: 'two-cols' },
          el('button', { type: 'button', class: 'btn btn-secondary', onclick: async () => { try { await navigator.clipboard.writeText(link); A.ui.toast(t('split.linkCopied'), 'info'); } catch (e) { field.focus(); field.select(); } } }, t('split.linkCopy')),
          el('button', { type: 'button', class: 'btn btn-primary', onclick: async () => {
            try { await navigator.share({ title: (s.merchant.trim() || t('scan.receipt')), url: link }); linkSheet.close(); } catch (e) { if (!e || e.name !== 'AbortError') { try { await navigator.clipboard.writeText(link); A.ui.toast(t('split.linkCopied'), 'info'); } catch (err) { field.focus(); field.select(); } } }
          } }, t('split.linkSend')))]
      });
    }
    splitActions.append(pdfButton, linkButton);
    const splitBox = el('div', { class: 'tx-block split-box' }, el('div', { class: 'section-head' }, el('h3', null, t('split.members'))), el('p', { class: 'field-hint' }, t('split.membersHint')),
      membersRow, payerBox, dueField, currencyField, splitHint);
    async function exportPdf() {
      if (!sp.members.length) return foot.fail(t('split.errMembers'), membersRow);
      const doc = A.splitPdf(s);
      const name = ((s.merchant.trim() || t('scan.receipt')).replace(/[^A-Za-z0-9 ._-]/g, '').trim() || 'Split Bill') + ' ' + s.date + '.pdf';
      await A.pdf.deliver(A.pdf.make(doc), name);
    }
    const pickTitle = el('h3', null, t('scan.itemsHead'));
    const normalOnly = [];
    const defaultDue = () => (A.isDate(s.date) ? A.addDays(s.date, 7) : '');

    function toggleSplit() {
      sp.on = !sp.on;
      if (sp.on && !sp.dueTouched) sp.due = defaultDue();
      if (sp.on && !sp.currency) sp.currency = A.mainCurrency();
      s.currency = billCurrency();
      dueInput.value = sp.due;
      paintSplit();
      draw();
      if (sp.on && !sp.members.length) addMember();
    }
    /* Anggota baru memakai nama yang diisi sendiri; belum masuk daftar sebelum disimpan. */
    function addMember() {
      sp.serial += 1;
      editMember({ id: 'm' + sp.serial, name: '' }, true);
    }
    function editMember(m, isNew) {
      let sheet = null;
      const input = el('input', { type: 'text', maxlength: '40', value: m.name, placeholder: t('split.memberName'), 'aria-label': t('split.memberName'), list: 'friend-names' });
      const datalist = el('datalist', { id: 'friend-names' }, A.friendNames().map((n) => el('option', { value: n })));
      const error = el('p', { class: 'form-error', role: 'alert' });
      /* Avatar mengikuti nama yang diketik; lingkaran + selama masih kosong. */
      const face = el('div', { class: 'split-edit-face' });
      const paintFace = () => { const n = input.value.trim(); face.replaceChildren(n ? A.friendAvatar(n) : el('span', { class: 'friend-avatar add-face' }, '+')); };
      input.addEventListener('input', paintFace);
      paintFace();
      const done = () => {
        const next = input.value.trim();
        const taken = sp.members.some((x) => x !== m && x.name.trim().toLowerCase() === next.toLowerCase()) || next.toLowerCase() === t('shared.you').toLowerCase();
        if (!next) { error.textContent = t('shared.errName'); return; }
        if (taken) { error.textContent = t('shared.errSame'); return; }
        m.name = next.slice(0, 40);
        if (isNew) sp.members.push(m);
        sheet.close();
        paintSplit();
        draw();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(); } });
      sheet = A.ui.sheet({
        title: t(isNew ? 'split.addMember' : 'split.editMember'), className: 'sheet-choice',
        onClose: () => { if (isNew && sp.on && !sp.members.length) { sp.on = false; paintSplit(); draw(); } },
        body: el('div', { class: 'choice-body' }, face, A.ui.field(t('split.memberName'), input), datalist, error),
        footer: [
          el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: done }, t('common.save')),
          isNew ? null : el('button', { type: 'button', class: 'btn btn-block', onclick: () => {
            sp.members = sp.members.filter((x) => x !== m);
            s.items.forEach((i) => { if (i.who) i.who = i.who.filter((id) => id !== m.id); });
            if (sp.payer === m.id) sp.payer = 'me';
            sheet.close();
            paintSplit();
            draw();
          } }, t('split.remove'))
        ].filter(Boolean)
      });
    }
    /* Avatar bisa dipilih, dengan nama kecil di bawahnya supaya inisial yang sama tidak tertukar. */
    function pick(id, on, onclick) {
      return el('button', { type: 'button', class: 'split-pick' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'aria-label': nameOf(id), onclick: onclick },
        el('span', { class: 'split-pick-face' }, face(id, true), on ? el('span', { class: 'split-tick' }, A.icon('check')) : null),
        el('small', null, nameOf(id)));
    }
    function whoBox(item) {
      const box = el('div', { class: 'split-who' });
      const paint = () => {
        const who = A.splitWho(s, item);
        const all = everyone();
        const alone = !who.length;
        const full = who.length === all.length;
        const set = (list) => { item.who = list; paint(); update(); };
        const picks = all.map((id) => pick(id, who.indexOf(id) >= 0, () => { const next = who.indexOf(id) >= 0 ? who.filter((x) => x !== id) : who.concat(id); set(next); }));
        const each = who.length > 1 ? t('split.sharedBy', { n: who.length }) + ' · ' + fmt(rounded(s, item.amount / who.length)) : '';
        box.replaceChildren(
          el('div', { class: 'chip-row' },
            el('button', { type: 'button', class: 'chip' + (alone ? ' on' : ''), 'aria-pressed': alone ? 'true' : 'false', onclick: () => set([]) }, t('split.notShared')),
            el('button', { type: 'button', class: 'chip' + (full ? ' on' : ''), 'aria-pressed': full ? 'true' : 'false', onclick: () => set(all) }, t('split.everyone', { n: all.length }))),
          ...[el('div', { class: 'split-picks' }, picks), each ? el('span', { class: 'field-hint' }, each) : null].filter(Boolean));
      };
      box.refresh = paint;
      paint();
      return box;
    }
    function paintSplit() {
      toggleChip.classList.toggle('on', sp.on);
      toggleChip.setAttribute('aria-pressed', sp.on ? 'true' : 'false');
      splitBox.hidden = !sp.on;
      currencySelect.value = sp.currency || A.mainCurrency();
      splitTotals.hidden = !sp.on;
      splitActions.hidden = !sp.on;
      normalOnly.forEach((node) => { node.hidden = sp.on; });
      accountRow.hidden = sp.on && sp.payer !== 'me';
      dueField.hidden = !(sp.on && sp.payer !== 'me');
      pickTitle.textContent = sp.on ? t('split.assign') : t('scan.itemsHead');
      membersRow.replaceChildren(...[
        el('div', { class: 'split-member me' }, face('me'), el('small', null, t('shared.you'))),
        ...sp.members.map((m) => el('button', { type: 'button', class: 'split-member', 'aria-label': t('split.editMember') + ': ' + m.name, onclick: () => editMember(m) }, A.friendAvatar(m.name), el('small', null, m.name))),
        sp.members.length < 19 ? el('button', { type: 'button', class: 'split-member add', 'aria-label': t('split.add'), onclick: () => addMember() }, el('span', { class: 'friend-avatar add-face' }, '+'), el('small', null, t('split.addShort'))) : null].filter(Boolean));
      const other = sp.payer !== 'me';
      payerBox.replaceChildren(...[
        el('span', { class: 'acc-label' }, t('split.payer')),
        A.ui.segmented([{ value: 'me', label: t('split.payerMe') }, { value: 'other', label: t('split.payerOther') }], other ? 'other' : 'me', (v) => {
          sp.payer = v === 'me' ? 'me' : (sp.members[0] || { id: 'me' }).id;
          paintSplit();
          update();
        }, t('split.payer')),
        other ? el('div', { class: 'split-payer-pick' }, el('span', { class: 'field-hint' }, t('split.pickPayer')),
          el('div', { class: 'split-picks' }, sp.members.map((m) => pick(m.id, sp.payer === m.id, () => { sp.payer = m.id; paintSplit(); update(); })))) : null].filter(Boolean));
    }
    function paintSplitTotals() {
      const shares = A.splitShares(s);
      const payerId = sp.payer;
      splitTotals.replaceChildren(el('div', { class: 'split-totals-head' }, el('span', { class: 'acc-label' }, t('split.perPerson')), el('strong', null, fmt(A.receiptTotal(s)))), ...everyone().map((id) => el('div', { class: 'split-total-row' },
        ...[face(id, true), el('span', { class: 'split-total-name' }, nameOf(id), id === payerId ? el('span', { class: 'split-payer-mark', title: t('split.paidTag'), role: 'img', 'aria-label': t('split.paidTag') }, A.icon('coins')) : null), el('strong', null, fmt(shares[id] || 0))].filter(Boolean))));
      const open = s.items.filter((i) => i.amount > 0 && !whoOf(s, i).length).length;
      A.setText(splitHint, !sp.members.length ? t('split.needOne') : open ? t('split.unassigned', { n: open }) : sp.payer === 'me' ? t('split.hintMe') : t('split.hintOther', { name: nameOf(sp.payer) }));
      splitHint.classList.toggle('warn', !sp.members.length || !!open);
    }

    function draw() {
      /* Sub-menu (mis. NORMAL) tampil di bawah item induknya, sebelum pilihan orang. */
      const rows = [];
      let parent = null;
      s.items.forEach((item) => {
        if (item.sub && !parent) item.sub = false;
        const row = itemRow(item);
        if (item.sub) { const who = parent.querySelector('.split-who'); if (who) parent.insertBefore(row, who); else parent.append(row); }
        else { rows.push(row); parent = row; }
      });
      list.replaceChildren(...rows);
      list.hidden = !s.items.length;
      empty.hidden = !!s.items.length;
      update();
    }

    function update() {
      const counted = Math.max(0, A.cents(itemSum(s) + extraSum(s)));
      /* Total mengikuti item dan biaya yang diedit, kecuali pemilik mengetik totalnya sendiri. */
      if (!totalTouched && lastCounted !== null && counted !== lastCounted && s.items.length) {
        s.total = counted;
        totalInput.setAmount(counted);
      }
      lastCounted = counted;
      const mine = sp.on ? A.splitShares(s).me : A.receiptShare(s);
      if (sp.on) paintSplitTotals();
      const all = A.receiptTotal(s);
      A.setText(shareValue, fmt(mine));
      A.setText(subtotal, fmt(itemSum(s)));
      subtotalRow.hidden = !s.items.length;
      totalInput.placeholder = A.groupDigits(counted);
      mismatch.hidden = !(s.items.length && s.total && Math.abs(counted - s.total) > 1);
      A.setText(mismatch, t('scan.mismatch', { sum: fmt(counted), total: fmt(s.total) }));
      payBox.hidden = true;
      A.setText(payHint, s.payAll ? t('scan.payAllOn', { amount: fmt(Math.max(0, all - mine)) }) : t('scan.payAllOff'));
      A.setText(foot.submit, sp.on ? t('split.save') : mine > 0 ? t('scan.saveShare', { amount: fmt(mine) }) : t('common.save'));
      foot.error.textContent = '';
      const x = sp.on ? null : recorded();
      dupBox.hidden = !x;
      if (x) {
        dupBox.replaceChildren(el('p', null, t('scan.dupExpense', { desc: describe(x) })),
          A.ui.segmented([{ value: 'update', label: t('scan.dupUpdate') }, { value: 'new', label: t('scan.dupNew') }], s.duplicate, (v) => { s.duplicate = v; }, t('scan.dup')));
      }
    }

    const merchant = el('input', { type: 'text', maxlength: '60', value: s.merchant });
    merchant.addEventListener('input', () => { s.merchant = merchant.value; });
    const date = el('input', { type: 'date', value: s.date });
    date.addEventListener('change', () => { if (A.isDate(date.value)) { s.date = date.value; if (!sp.dueTouched) { sp.due = defaultDue(); dueInput.value = sp.due; } update(); } });
    const categories = A.orderedCategories('pengeluaran', S.data.settings);
    if (!categories.some((c) => c.id === s.category)) s.category = 'lainnya';
    const category = el('select', { value: s.category }, categories.map((c) => el('option', { value: c.id }, c.name)));
    category.addEventListener('change', () => { s.category = category.value; });
    const accountRow = accountPicker('scan.paidFrom', s.account, (id) => { s.account = id; s.currency = billCurrency(); draw(); });

    /* Total sesudah diedit berbeda dari yang terbaca: tampilkan selisihnya, pilih lanjut atau cek ulang. */
    async function totalOk() {
      const was = s.readTotal || 0, now = A.receiptTotal(s);
      if (!(was > 0) || Math.abs(now - was) <= 1) return true;
      const pick = await A.ui.dialog({
        title: t('scan.diffTitle'),
        text: t('scan.diffText', { was: fmt(was), now: fmt(now), diff: (now > was ? '+' : '-') + fmt(Math.abs(now - was)) }),
        actions: [{ label: t('scan.recheck'), value: false }, { label: t('scan.proceed'), value: true, style: 'btn-primary' }]
      });
      return pick === true;
    }

    async function saveSplit() {
      if (!s.items.length) return foot.fail(t('scan.noItems'), list);
      if (!sp.members.length) return foot.fail(t('split.errMembers'), membersRow);
      if (s.items.some((i) => i.amount > 0 && !whoOf(s, i).length)) return foot.fail(t('split.errUnassigned'), list);
      const other = sp.payer !== 'me';
      if (other && !sp.members.some((m) => m.id === sp.payer)) return foot.fail(t('split.errPayer'), payerBox);
      if (!(A.receiptTotal(s) > 0)) return foot.fail(t('tx.errAmount'), shareBox);
      if (!A.isDate(s.date)) return foot.fail(t('tx.errDate'), date);
      if (other && !(A.splitShares(s).me > 0)) return foot.fail(t('split.errNoShare'), list);
      if (!other && !s.account) return foot.fail(t('acc.errFrom'), accountRow);
      if (!other && s.account && A.accountCurrency(s.account) !== s.currency && A.convert(1, s.currency, A.accountCurrency(s.account)) === null) return foot.fail(t('split.errRate', { from: s.currency, to: A.accountCurrency(s.account) }), currencyField);
      if (other && !A.isDate(sp.due)) return foot.fail(t('tx.errDate'), dueInput);
      if (!(await totalOk())) return;
      const built = A.splitOps(s, ctx.result.time);
      const photo = s.keep && built.expense ? ctx.image : null;
      close();
      A.ui.saveFeedback(S.enqueueMany(built.ops), t(built.owed ? 'split.savedOwed' : 'split.saved'));
      if (photo) A.attachments.queue(built.expense.id, photo);
    }

    async function save() {
      if (sp.on) return saveSplit();
      const mine = A.receiptShare(s);
      if (s.items.length && !s.items.some((i) => i.mine)) return foot.fail(t('scan.errMine'), list);
      if (!(mine > 0)) return foot.fail(t('tx.errAmount'), shareBox);
      if (!s.account) return foot.fail(t('acc.errFrom'), accountRow);
      if (!A.isDate(s.date)) return foot.fail(t('tx.errDate'), date);
      if (!(await totalOk())) return;
      const existing = s.duplicate === 'update' ? recorded() : null;
      const built = A.receiptOps(s, existing, ctx.result.time);
      const photo = s.keep ? ctx.image : null;
      close();
      A.ui.saveFeedback(S.enqueueMany(built.ops), t(existing ? 'tx.updated' : 'scan.saved'));
      if (photo) A.attachments.queue(built.expense.id, photo);
    }

    function tagged(node) { normalOnly.push(node); return node; }
    paintSplit();
    draw();
    return {
      body: [
        el('p', { class: 'field-hint' }, t('scan.check')),
        el('div', { class: 'two-cols' }, A.ui.field(t('scan.merchant'), merchant, null, true), A.ui.field(t('tx.date'), date)),
        A.serverTooOld(S.data.version, '1.33.0') ? null : el('div', { class: 'chip-row split-switch' }, toggleChip),
        splitBox,
        splitTotals,
        el('div', { class: 'section-head' }, pickTitle),
        empty, list,
        el('button', { type: 'button', class: 'text-btn', onclick: () => { s.items.push({ name: '', qty: 1, amount: 0, mine: true, units: 1, portion: 1 }); draw(); } }, t('scan.addItem')),
        el('div', { class: 'sum-rows' },
          subtotalRow,
          numberRow('scan.tax', 'tax'), numberRow('scan.service', 'service'), numberRow('scan.other', 'other'), numberRow('scan.discount', 'discount'),
          s.rounding ? el('p', { class: 'field-hint' }, t('scan.rounding', { amount: fmt(s.rounding) })) : null,
          el('label', { class: 'sum-row total' }, el('span', null, t('scan.total')), totalInput),
          read.taxIncluded ? el('p', { class: 'field-hint' }, t('scan.taxIncluded', { amount: fmt(read.taxIncluded) })) : null),
        mismatch, tagged(shareBox), tagged(el('p', { class: 'field-hint' }, t('scan.shareHint'))), payBox,
        accountRow, A.ui.field(t('tx.category'), category), dupBox,
        ctx.image ? A.ui.toggle(t('scan.keep'), t('scan.keepHint'), s.keep, (v) => { s.keep = v; }) : null
      ],
      footer: [splitActions].concat(foot.nodes)
    };
  }

  /* ---------- Satu bukti transaksi ---------- */
  function transactionView(ctx, close) {
    const t = A.t;
    const p = ctx.result.transaction;
    const settings = S.data.settings;
    const row = (label, value) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, value));
    const name = (id) => (id ? A.accountInfo(id, settings).name : t('scan.notRead'));
    const account = p.account || ctx.account;
    const currency = currencyFor(account || p.toAccount);
    const x = p.amount ? A.findRecorded(p.amount, ctx.result.date, [p.type, 'pindah'], account, null, account ? currency : '') : null;
    const foot = footer(() => {
      close();
      A.openTxForm({
        preset: {
          type: p.type, account: account, toAccount: p.toAccount, amount: p.amount, fee: p.fee, category: p.type === 'pindah' ? '' : p.category,
          currency: currency,
          date: ctx.result.date, time: ctx.result.time, merchant: p.merchant, source: 'foto', files: ctx.image ? [ctx.image] : []
        }
      });
    });
    foot.submit.textContent = t('scan.continue');

    return {
      body: [
        el('p', { class: 'field-hint' }, t('scan.check')),
        el('dl', { class: 'insights' },
          row(t('xl.type'), t('type.' + p.type)),
          row(t('tx.amount'), p.amount ? A.fmtMoney(p.amount, currency) : t('scan.notRead')),
          p.fee ? row(t('tx.fee'), A.fmtMoney(p.fee, currency)) : null,
          row(t(p.type === 'pindah' ? 'xl.account' : p.type === 'pemasukan' ? 'acc.into' : 'acc.source'), name(account)),
          p.type === 'pindah' ? row(t('xl.toAccount'), name(p.toAccount)) : null,
          row(t('tx.date'), A.fmtDate(ctx.result.date) + (ctx.result.time ? ', ' + ctx.result.time : '')),
          p.merchant ? row(t('xl.merchant'), p.merchant) : null,
          p.type !== 'pindah' ? row(t('tx.category'), A.categoryInfo(p.category, p.type, settings).name) : null),
        x ? el('div', { class: 'dup' },
          el('p', null, t('scan.dupSimilar', { desc: describe(x) })),
          el('button', {
            type: 'button', class: 'btn btn-secondary', onclick: () => {
              close();
              if (ctx.image) A.attachments.queue(x.id, ctx.image);
              A.openTxForm({ tx: x });
            }
          }, t(ctx.image ? 'scan.openAndAttach' : 'scan.open'))) : null
      ],
      footer: foot.nodes
    };
  }

  /* ---------- Daftar mutasi ---------- */
  function listView(ctx, close) {
    const t = A.t;
    const settings = S.data.settings;
    const s = ctx.state.list || (ctx.state.list = {
      account: defaultAccount(ctx.account || ctx.result.account),
      rows: ctx.result.list.map((r) => ({ date: r.date, type: r.type, amount: r.amount, merchant: r.merchant || '', category: r.category, on: true, touched: false }))
    });
    if (!s.rows.length) return { body: [el('p', { class: 'notice info' }, t('scan.noList'))], footer: [] };
    const foot = footer(save);
    const list = el('ul', { class: 'items' });
    const hint = el('p', { class: 'notice info' });
    const categoryOf = (row) => (A.categoryList(row.type, settings).some((c) => c.id === row.category) ? row.category : 'lainnya');
    const accountRow = accountPicker('scan.from', s.account, (id) => { s.account = id; draw(); });

    function draw() {
      const used = new Set();
      const currency = currencyFor(s.account);
      s.rows.forEach((row) => {
        const x = A.findRecorded(row.amount, row.date, [row.type, 'pindah'], s.account, used, s.account ? currency : '');
        row.recorded = !!x;
        if (x) used.add(x.id);
        if (!row.touched) row.on = !x;
      });
      list.replaceChildren(...s.rows.map((row) => {
        const title = row.merchant || A.categoryInfo(categoryOf(row), row.type, settings).name;
        return el('li', { class: 'mut' },
          checkbox(row.on, title, (v) => { row.on = v; row.touched = true; update(); }),
          el('span', { class: 'tx-main' },
            el('span', { class: 'tx-title' }, title),
            el('span', { class: 'tx-sub' }, row.recorded ? el('span', { class: 'badge' }, t('scan.already')) : null,
              el('span', null, A.fmtDate(row.date, { day: 'numeric', month: 'short' })))),
          el('span', { class: 'tx-side' },
            el('span', { class: 'tx-amount ' + row.type }, (row.type === 'pemasukan' ? '+' : '−') + A.fmtMoney(row.amount, currency)),
            el('button', {
              type: 'button', class: 'chip dir', 'aria-label': t('scan.flip'), onclick: () => {
                row.type = row.type === 'pemasukan' ? 'pengeluaran' : 'pemasukan';
                draw();
              }
            }, t(row.type === 'pemasukan' ? 'scan.in' : 'scan.out'))));
      }));
      update();
    }

    function update() {
      foot.submit.textContent = t('scan.saveMany', { n: s.rows.filter((r) => r.on).length });
      foot.error.textContent = '';
      const account = s.account ? A.accountInfo(s.account, settings) : null;
      const old = !!account && account.opening !== null && s.rows.some((r) => r.on && r.date <= account.openingDate);
      hint.hidden = !old;
      hint.textContent = old ? t('scan.beforeOpening', { name: account.name, date: A.fmtDate(account.openingDate) }) : '';
    }

    function save() {
      const rows = s.rows.filter((r) => r.on);
      if (!rows.length) return foot.fail(t('scan.errRows'), list);
      if (!s.account) return foot.fail(t('acc.errFrom'), accountRow);
      const now = Date.now();
      const ops = rows.map((row, i) => {
        const stamp = new Date(now - i).toISOString();
        return {
          type: 'txAdd',
          tx: {
            id: A.uid(), date: row.date, time: '', type: row.type, amount: row.amount, fee: 0, category: categoryOf(row), account: s.account,
            toAccount: '', currency: currencyFor(s.account), note: '', source: 'foto', merchant: row.merchant.slice(0, 60), review: false, createdAt: stamp, updatedAt: stamp, raw: ''
          }
        };
      });
      close();
      A.ui.saveFeedback(S.enqueueMany(ops), t('scan.savedMany', { n: ops.length }));
    }

    draw();
    return { body: [el('p', { class: 'field-hint' }, t('scan.check')), accountRow, list, hint], footer: foot.nodes };
  }

  /* ---------- Layar saldo ---------- */
  function balanceRows(ctx) {
    const found = ctx.result.balances.length ? ctx.result.balances : [{ amount: 0, account: '' }];
    /* Angka di screenshot kartu kredit bisa berarti sisa limit atau tagihan, jadi tidak diisi dari sini. */
    const usable = (id) => (id && !A.insights.isCredit(A.accountInfo(id, S.data.settings)) ? id : '');
    const rows = found.map((b) => ({ account: usable(b.account), amount: b.amount, filled: b.amount > 0, on: !!usable(b.account) || found.length === 1 }));
    if (ctx.account) {
      if (rows.length === 1) rows[0].account = ctx.account;
      rows.forEach((r) => { r.on = r.account === ctx.account; });
      if (!rows.some((r) => r.on)) Object.assign(rows[0], { account: ctx.account, on: true });
    }
    return rows;
  }

  function balanceView(ctx, close) {
    const t = A.t;
    const s = ctx.state.balance || (ctx.state.balance = { rows: balanceRows(ctx) });
    const foot = footer(save);
    const list = el('ul', { class: 'items' });
    foot.submit.textContent = t('scan.saveBalance');

    function draw() {
      list.replaceChildren(...s.rows.map((row, index) => {
        const label = t('scan.row') + ' ' + (index + 1);
        const select = el('select', { value: row.account, 'aria-label': t('acc.title') },
          el('option', { value: '' }, t('acc.choose')), accountOptions((a) => !A.insights.isCredit(a)));
        const amount = A.ui.moneyInput(row.amount, { class: 'item-amount', 'aria-label': t('acc.balance') });
        if (row.filled && !row.amount) amount.value = '0';
        const now = el('p', { class: 'field-hint' });
        const showNow = () => {
          const account = row.account ? A.accountInfo(row.account, S.data.settings) : null;
          now.hidden = !account;
          A.setText(now, account ? t('scan.nowInApp', { amount: A.money(A.insights.balanceOf(S.data.transactions, account), account.currency) }) : '');
        };
        select.addEventListener('change', () => { row.account = select.value; foot.error.textContent = ''; showNow(); });
        amount.addEventListener('input', () => { row.amount = amount.amount(); row.filled = amount.value !== ''; foot.error.textContent = ''; });
        showNow();
        return el('li', { class: 'bal' }, checkbox(row.on, label, (v) => { row.on = v; foot.error.textContent = ''; }), select, amount, now);
      }));
    }

    function save() {
      const rows = s.rows.filter((r) => r.on);
      if (!rows.length) return foot.fail(t('scan.errRows'), list);
      if (rows.some((r) => !r.account)) return foot.fail(t('scan.errAccount'), list);
      if (rows.some((r) => !r.filled)) return foot.fail(t('scan.errValue'), list);
      if (new Set(rows.map((r) => r.account)).size !== rows.length) return foot.fail(t('scan.errSame'), list);
      const now = new Date().toISOString();
      const ops = rows.map((r) => {
        const account = { id: r.account, opening: r.amount, openingDate: A.today(), openingAt: now, active: true };
        /* Saldo kartu e-money yang dibaca dari foto juga terhitung sebagai cek saldo. */
        if (A.cards.is(A.accountInfo(r.account, S.data.settings))) account.checkedAt = now;
        return { type: 'settings', patch: { account: account } };
      });
      close();
      A.ui.saveFeedback(S.enqueueMany(ops), t('scan.balanceSaved'));
    }

    draw();
    return {
      body: [
        el('p', { class: 'field-hint' }, t('scan.check')),
        ctx.result.dateFound && ctx.result.date < A.today() ? el('p', { class: 'notice warn' }, t('scan.balanceDate', { date: A.fmtDate(ctx.result.date) })) : null,
        list,
        el('button', { type: 'button', class: 'text-btn', onclick: () => { s.rows.push({ account: '', amount: 0, filled: false, on: true }); draw(); } }, t('scan.addRow'))
      ],
      footer: foot.nodes
    };
  }

  /* Hanya mengambil satu angka saldo untuk isian di layar lain: tidak ada
     yang disimpan di sini. */
  function amountView(ctx, close, pick) {
    const t = A.t;
    const code = ctx.currency || currencyFor(ctx.account);
    const found = ctx.result.balances.map((b) => b.amount);
    if (!found.length && ctx.result.transaction.amount) found.push(ctx.result.transaction.amount);
    const amounts = Array.from(new Set(found)).slice(0, 6);
    return {
      body: [
        el('p', { class: amounts.length ? 'field-hint' : 'notice warn' }, t(amounts.length ? 'card.pickTitle' : 'card.pickNone')),
        el('div', { class: 'pick-list' }, amounts.map((amount) => el('button', {
          type: 'button', class: 'btn btn-secondary btn-block', dataset: { amount: String(amount) },
          onclick: () => { close(); pick(amount); }
        }, t('card.use', { amount: A.fmtMoney(amount, code) }))))
      ],
      footer: []
    };
  }

  const VIEWS = { receipt: receiptView, transaction: transactionView, list: listView, balance: balanceView };

  /* ---------- Panel "Catat dari foto" ---------- */
  A.openScan = function (options) {
    const t = A.t;
    const opts = options || {};
    const ctx = { result: null, image: null, kind: '', account: opts.account || '', currency: opts.currency || '', state: {} };
    const foot = el('div', { class: 'scan-foot' });
    let sheet = null;
    let ticket = 0;

    const sources = A.ui.sources((files) => readFile(files[0]));

    function paint(body, actions) {
      if (!body.loading) stopLoading();
      sheet.body.replaceChildren(...sources.inputs, ...body.filter(Boolean));
      foot.replaceChildren(...(actions || []));
      foot.parentElement.hidden = !foot.childNodes.length;
    }

    function pickView(message) {
      const pasted = el('textarea', { rows: '5', maxlength: '8000', placeholder: t('scan.pastePh'), 'aria-label': t('scan.paste') });
      paint([
        message ? el('p', { class: 'notice warn', role: 'alert' }, message) : null,
        el('p', { class: 'scan-lead' }, t(opts.kind === 'balance' ? 'scan.introBalance' : 'scan.intro')),
        sources.row(),
        el('p', { class: 'field-hint' }, t('scan.privacy')),
        el('details', { class: 'filters' }, el('summary', null, t('scan.paste')),
          el('div', { class: 'paste-box' }, pasted,
            el('button', {
              type: 'button', class: 'btn btn-secondary', onclick: () => {
                const value = pasted.value.trim();
                if (!value) return A.ui.shake(pasted);
                read({ text: value }, null);
              }
            }, t('scan.readText'))))
      ]);
    }

    /* Animasi membaca (A.scanAnim) menggantikan tampilan tunggu. */
    let loading = null;
    function stopLoading() {
      if (!loading) return;
      loading.stop();
      loading = null;
    }
    function loadingView(file) {
      if (loading && !file) return;
      stopLoading();
      loading = A.scanAnim(file, opts.kind === 'balance' ? ['scan.stage.read', 'scan.stage.balance'] : ['scan.stage.read', 'scan.stage.kind', 'scan.stage.match']);
      const body = [loading.node];
      body.loading = true;
      paint(body);
    }
    /* Tahap Selesai sebentar sebelum hasil ditampilkan. */
    function finishLoading() {
      return loading ? loading.finish() : Promise.resolve();
    }

    const alive = (mine) => mine === ticket && sheet.wrap.isConnected;

    async function readFile(file) {
      const mine = ++ticket;
      loadingView(file);
      let data;
      let keep = null;
      try {
        if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
          /* PDF aslinya disimpan sebagai bukti bila ukurannya memungkinkan. */
          keep = await A.attachments.prepare(file).catch(() => null);
          const found = await A.statement.forScan(file);
          if (!alive(mine)) return;
          if (found.text) return read({ text: found.text }, keep);
          file = found.image;
        }
        data = await A.attachments.shrink(file, SCAN_SIDE, SCAN_CHARS);
      } catch (err) {
        if (alive(mine)) pickView(A.errorText(err.code || 'invalid_image'));
        return;
      }
      if (alive(mine)) read({ image: data, mime: 'image/jpeg' }, keep || A.attachments.item(data, 'foto ' + A.today(), 'image/jpeg'));
    }

    async function read(payload, image) {
      const mine = ++ticket;
      loadingView();
      try {
        const result = await A.api('scan', payload, null, 90000);
        if (!alive(mine)) return;
        await finishLoading();
        if (!alive(mine)) return;
        ctx.result = result;
        ctx.image = image;
        ctx.state = {};
        ctx.kind = opts.kind || (KINDS.includes(result.kind) ? result.kind : '');
        review();
      } catch (err) {
        if (alive(mine)) pickView(A.errorText(err.code));
      }
    }

    function review() {
      const view = opts.pick ? amountView(ctx, sheet.close, opts.pick)
        : ctx.kind ? VIEWS[ctx.kind](ctx, sheet.close) : { body: [el('p', { class: 'notice warn' }, t('scan.unknown'))], footer: [] };
      paint([
        opts.pick ? null : A.ui.segmented(KINDS.map((k) => ({ value: k, label: t('scan.kind.' + k) })), ctx.kind, (k) => { ctx.kind = k; review(); }, t('scan.kind')),
        ...view.body,
        ctx.result.text ? el('details', { class: 'filters' }, el('summary', null, t('scan.seeText')), el('pre', { class: 'scan-text' }, ctx.result.text)) : null,
        el('button', { type: 'button', class: 'text-btn', onclick: () => pickView() }, t('scan.again'))
      ], view.footer);
      sheet.body.scrollTop = 0;
    }

    sheet = A.ui.sheet({ title: t('scan.title'), className: 'sheet-scan', body: [], footer: foot, onClose: () => { ticket++; stopLoading(); } });
    pickView();
  };
})();
