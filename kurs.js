/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : kurs.js
 * Fungsi : Mata uang utama, kurs, perkiraan gabungan, dan pemilih mata
 *          uang.
 * Aturan : nominal yang tercatat tidak pernah dikonversi. Kurs hanya
 *          dipakai untuk perkiraan yang diberi tanda "≈".
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const GROUPS = ['sea', 'top', 'asia', 'me'];

  A.mainCurrency = () => {
    const code = A.store.data.settings.currency;
    return A.isCurrency(code) ? code : A.BASE;
  };
  A.accountCurrency = (id) => A.accountInfo(id, A.store.data.settings).currency;
  A.currencyName = (code) => {
    const found = A.CURRENCIES.find((c) => c[0] === code);
    return found ? found[A.lang === 'en' ? 3 : 2] : code;
  };

  /* Semua mata uang yang sedang dipakai; mata uang utama paling depan. */
  A.usedCurrencies = function () {
    const data = A.store.data;
    const used = new Set(A.accountList(data.settings).filter((a) => a.active && A.isMoneyAccount(a.id)).map((a) => a.currency));
    data.transactions.forEach((t) => {
      used.add(A.currencyOf(t));
      if (t.toAmount) used.add(A.insights.receivedCurrency(t));
    });
    data.reminders.forEach((r) => { if (r.estCost) used.add(A.currencyOf(r)); });
    const main = A.mainCurrency();
    return [main].concat(A.CODES.filter((c) => used.has(c) && c !== main));
  };
  A.isMultiCurrency = () => A.usedCurrencies().length > 1;
  /* Setelan Sembunyikan Padanan: tidak ada angka "≈" atau "setara dengan" di mana pun. */
  A.equivHidden = () => !!(A.store.data.settings && A.store.data.settings.hideEquiv);
  /* "≈ IDR 1.500.000" untuk nominal berbeda mata uang dari yang utama; '' bila tidak perlu. */
  A.mainEquivText = function (amount, code) {
    const main = A.mainCurrency();
    if (A.equivHidden() || !code || code === main || !amount) return '';
    const value = A.convert(amount, code, main);
    return value === null ? '' : '≈ ' + A.money(value, main);
  };

  /* ---------- Kurs ----------
     Disimpan sebagai "1 unit = sekian IDR". Isian sendiri menang atas kurs
     otomatis dari server. */
  A.manualRate = (code) => Number((A.store.data.settings.rates || {})[code]) || 0;
  A.autoRate = (code) => Number(((A.store.data.rates || {}).idr || {})[code]) || 0;
  A.rateOf = (code) => (code === A.BASE ? 1 : A.manualRate(code) || A.autoRate(code));
  /* null bila salah satu kursnya belum ada. */
  A.convert = function (amount, from, to) {
    if (from === to) return amount;
    const a = A.rateOf(from);
    const b = A.rateOf(to);
    if (!a || !b) return null;
    const value = amount * a / b;
    return A.wholeCurrency(to) ? Math.round(value) : A.cents(value);
  };
  /* Gabungan beberapa mata uang. list = [{ currency, amount }] */
  A.estimate = function (list, to) {
    let total = 0;
    const missing = [];
    for (const item of list) {
      if (!item.amount) continue;
      const value = A.convert(item.amount, item.currency, to);
      if (value === null) missing.push(item.currency);
      else total += value;
    }
    return { value: A.wholeCurrency(to) ? Math.round(total) : A.cents(total), missing: missing };
  };
  /* Tulisan kecil di bawah judul bagian yang punya mata uang asing: kapan kurs terakhir diperbarui. */
  A.rateNote = function (codes) {
    const main = A.mainCurrency();
    const foreign = Array.from(new Set((codes || []).filter((c) => c && c !== main)));
    if (!foreign.length) return null;
    let text = '';
    if (foreign.every((c) => A.manualRate(c))) text = A.t('rate.own');
    else {
      const at = new Date((A.store.data.rates || {}).updatedAt || '');
      if (isNaN(at)) return null;
      text = A.t('rate.asOf', { date: at.toLocaleString(A.lang === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) });
    }
    return A.el('p', { class: 'field-hint rate-note' }, text);
  };
  /* Satu kalimat perkiraan gabungan, atau penjelasan kurs yang belum ada. */
  A.estimateLine = function (list, to, key) {
    const result = A.estimate(list, to);
    if (result.missing.length) return A.t('cur.noRateFor', { codes: result.missing.join(', ') });
    return A.t(key || 'cur.combined', { amount: A.money(result.value, to) });
  };

  A.fmtRate = (rate) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: rate < 10 ? 4 : 2 }).format(rate);
  /* Kurs yang diketik: "12.350", "12350,5", "0,65", atau "0.65". */
  A.parseRate = function (text) {
    let s = String(text || '').replace(/\s/g, '');
    if (!/^\d[\d.,]*$/.test(s)) return 0;
    const marks = s.match(/[.,]/g) || [];
    if (marks.length) {
      const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
      const mixed = marks.includes('.') && marks.includes(',');
      const grouping = !mixed && (marks.length > 1 || (s.length - last - 1 === 3 && !/^0[.,]/.test(s)));
      s = grouping ? s.replace(/[.,]/g, '') : s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1);
    }
    const n = Number(s);
    return n > 0 && n <= 1e9 ? n : 0;
  };

  /* ---------- Pemilih mata uang ---------- */
  function openPicker(current, onPick) {
    const t = A.t;
    let sheet = null;
    const used = A.usedCurrencies();
    const list = el('div', { class: 'cur-list' });
    const search = el('input', { type: 'search', placeholder: t('cur.search'), 'aria-label': t('cur.search'), autocapitalize: 'off', autocorrect: 'off' });
    const row = (code) => el('li', null, el('button', {
      type: 'button', class: 'cur-row' + (code === current ? ' on' : ''), 'aria-pressed': code === current ? 'true' : 'false', dataset: { currency: code },
      onclick: () => { sheet.close(); if (code !== current) onPick(code); }
    }, el('strong', null, code), el('span', null, A.currencyName(code)), code === current ? A.icon('check') : null));
    const block = (title, codes) => (codes.length ? [el('h3', null, title), el('ul', { class: 'list' }, codes.map(row))] : []);
    function draw() {
      const q = search.value.trim().toLowerCase();
      const fits = (code) => !q || (code + ' ' + A.currencyName(code)).toLowerCase().includes(q);
      const parts = [].concat(block(t('cur.group.used'), used.filter(fits)),
        ...GROUPS.map((g) => block(t('cur.group.' + g), A.CURRENCIES.filter((c) => c[1] === g && !used.includes(c[0])).map((c) => c[0]).filter(fits))));
      list.replaceChildren(...(parts.length ? parts : [el('p', { class: 'muted' }, t('cur.none'))]));
    }
    search.addEventListener('input', draw);
    draw();
    sheet = A.ui.sheet({ title: t('cur.pick'), className: 'sheet-form sheet-cur', body: [el('div', { class: 'search' }, A.icon('search'), search), list] });
  }

  /* Tombol "IDR" yang membuka daftar. button.set(code) mengganti isinya,
     button.chosen() membacanya (nama "value" sudah dipakai elemen tombol). */
  /* "1 USD = IDR 16.250". paid/foreign diisi: kurs nyata dari transaksi itu. */
  A.rateText = function (from, to, paid, foreign) {
    const one = paid > 0 && foreign > 0 ? paid / foreign : A.rateOf(from) && A.rateOf(to) ? A.rateOf(from) / A.rateOf(to) : 0;
    if (!one) return A.t('fx.noRate');
    const flip = one < 1;
    return A.t('fx.rate', { from: flip ? to : from, value: A.fmtMoney(A.cents(flip ? 1 / one : one), flip ? from : to) });
  };

  A.currencyButton = function (value, onPick, label) {
    let current = value;
    const code = el('strong', null);
    const button = el('button', { type: 'button', class: 'cur-btn' }, code, el('span', { class: 'caret', 'aria-hidden': 'true' }));
    button.set = (next) => {
      current = next;
      code.textContent = next;
      button.dataset.currency = next;
      button.setAttribute('aria-label', (label || A.t('cur.label')) + ': ' + next + ', ' + A.currencyName(next));
    };
    button.chosen = () => current;
    button.addEventListener('click', () => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      openPicker(current, (next) => { button.set(next); onPick(next); });
    });
    button.set(value);
    return button;
  };

  /* Isian nominal dengan tombol mata uang di depannya. */
  A.moneyField = function (labelText, input, currency, hint, optional) {
    input.id = input.id || 'f' + Math.random().toString(36).slice(2, 8);
    return el('div', { class: 'field' }, el('label', { for: input.id }, labelText, optional ? A.ui.optTag() : null),
      el('div', { class: 'money-input' }, currency, input), hint ? hint : null);
  };
})();
