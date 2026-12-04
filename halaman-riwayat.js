/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-riwayat.js
 * Fungsi : Daftar transaksi dengan pencarian, filter jenis, mata uang,
 *          sumber dana, kategori, tanggal, dan ekspor Excel.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const blank = () => ({ q: '', type: 'all', currency: '', account: '', category: '', from: '', to: '', limit: 60, open: false });
  let filter = blank();

  /* Membuka Riwayat dengan filter tertentu (dipakai dari halaman lain). */
  A.showHistory = function (preset) {
    filter = Object.assign(blank(), preset);
    filter.open = !!(filter.currency || filter.account || filter.category || filter.from || filter.to);
    A.go('riwayat');
  };

  /* Saat yang dilihat adalah biaya (kategori Biaya atau pilihan "Ada biaya"),
     nilai transaksinya dipisahkan: hanya biayanya yang tampil dan dijumlah. */
  const feeView = () => filter.category === 'biaya' || filter.type === 'fee';

  function matches(tx, settings) {
    const fees = feeView();
    if (fees && !(A.insights.feeOf(tx) > 0)) return false;
    if (filter.type === 'review' && !tx.review) return false;
    if (['pengeluaran', 'pemasukan', 'pindah'].includes(filter.type) && tx.type !== filter.type) return false;
    /* Biaya selalu dibayar sumber asal, dalam mata uang sumber itu. */
    const arrives = !fees && tx.toAmount && A.insights.receivedCurrency(tx) === filter.currency;
    if (filter.currency && A.currencyOf(tx) !== filter.currency && !arrives) return false;
    if (filter.account === 'none') {
      if (fees ? tx.account : !A.insights.unassigned(tx)) return false;
    } else if (filter.account && (fees ? tx.account !== filter.account : !A.insights.involves(tx, filter.account))) return false;
    if (filter.category && filter.category !== 'biaya' && tx.category !== filter.category) return false;
    if (filter.from && tx.date < filter.from) return false;
    if (filter.to && tx.date > filter.to) return false;
    const q = filter.q.trim().toLowerCase();
    if (!q) return true;
    const info = A.categoryInfo(tx.category, tx.type, settings);
    const accounts = [tx.account, tx.toAccount].filter(Boolean).map((id) => A.accountInfo(id, settings).name);
    const text = [tx.note, tx.merchant, info.name, tx.source, ...accounts, A.t('type.' + tx.type), A.currencyOf(tx), String(tx.amount), A.groupDigits(tx.amount), A.fmtDate(tx.date)]
      .join(' ').toLowerCase();
    return q.split(/\s+/).every((word) => text.includes(word));
  }

  function dayTitle(date) {
    const today = A.today();
    if (date === today) return A.t('common.today');
    if (date === A.addDays(today, -1)) return A.t('common.yesterday');
    return A.fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
  }

  A.pages.riwayat = {
    render: function (root) {
      const t = A.t;
      const data = A.store.data;
      const settings = data.settings;
      const list = el('div', { class: 'history-list' });
      const count = el('span', { class: 'muted' });

      function update() {
        const found = A.insights.sortRecent(data.transactions).filter((x) => matches(x, settings));
        count.textContent = t('history.count', { n: found.length });
        if (!found.length) {
          list.replaceChildren(A.ui.empty('search', data.transactions.length ? t('history.emptyFiltered') : t('nav.history'),
            data.transactions.length ? '' : t('history.empty'),
            data.transactions.length ? el('button', { type: 'button', class: 'btn btn-secondary', onclick: clear }, t('history.clear')) : null));
          return;
        }
        const fees = feeView();
        /* Dijumlah per mata uang: pengeluaran, atau hanya biayanya. */
        const totals = (rows) => A.CODES.map((c) => [c, A.sum(A.insights.inCurrency(rows, c), fees ? A.insights.feeOf : A.insights.expenseOf)])
          .filter((x) => x[1]).map((x) => A.money(x[1], x[0]));
        const groups = [];
        for (const tx of found.slice(0, filter.limit)) {
          if (!groups.length || groups[groups.length - 1].date !== tx.date) groups.push({ date: tx.date, items: [] });
          groups[groups.length - 1].items.push(tx);
        }
        const nodes = groups.map((g) => {
          const spent = totals(found.filter((x) => x.date === g.date)).map((x) => '−' + x);
          return el('section', { class: 'day' },
            el('div', { class: 'day-head' }, el('h3', null, dayTitle(g.date)), spent.length ? el('span', null, spent.join(', ')) : null),
            el('ul', { class: 'list' }, g.items.map((x) => A.txRow(x, false, fees))));
        });
        if (fees) nodes.unshift(el('p', { class: 'fee-total' }, t('history.feeTotal', { amount: totals(found).join(', ') })));
        if (found.length > filter.limit) {
          nodes.push(el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { filter.limit += 60; update(); } }, t('history.more')));
        }
        list.replaceChildren(...nodes);
      }

      function clear() {
        filter = blank();
        A.refresh(true);
      }

      const search = el('input', { type: 'search', placeholder: t('history.search'), 'aria-label': t('history.search'), value: filter.q, enterkeyhint: 'search' });
      search.addEventListener('input', () => { filter.q = search.value; filter.limit = 60; update(); });
      search.addEventListener('keydown', (e) => { if (e.key === 'Enter') search.blur(); });

      const chips = el('div', { class: 'chip-scroll', role: 'radiogroup', 'aria-label': t('history.filters') });
      const types = [['all', 'history.all'], ['pengeluaran', 'type.pengeluaran'], ['pemasukan', 'type.pemasukan'], ['pindah', 'type.pindah'], ['review', 'history.review'], ['fee', 'history.fee']];
      const renderChips = () => chips.replaceChildren(...types.map(([value, key]) => el('button', {
        type: 'button', role: 'radio', class: 'chip' + (filter.type === value ? ' on' : ''), 'aria-checked': filter.type === value ? 'true' : 'false',
        onclick: () => { filter.type = value; filter.limit = 60; renderChips(); update(); }
      }, t(key))));
      renderChips();

      const categories = new Map();
      ['pengeluaran', 'pemasukan', 'pindah'].forEach((type) => A.categoryList(type, settings).forEach((c) => { if (!categories.has(c.id)) categories.set(c.id, c.name); }));
      const select = el('select', { value: filter.category }, el('option', { value: '' }, t('history.allCategories')),
        Array.from(categories, ([id, name]) => el('option', { value: id }, name)));
      select.addEventListener('change', () => { filter.category = select.value; filter.limit = 60; update(); });
      const sources = el('select', { value: filter.account }, el('option', { value: '' }, t('history.allAccounts')),
        A.accountList(settings).filter((a) => a.active || data.transactions.some((x) => A.insights.involves(x, a.id)))
          .map((a) => el('option', { value: a.id }, a.name)),
        el('option', { value: 'none' }, t('history.noAccount')));
      sources.addEventListener('change', () => { filter.account = sources.value; filter.limit = 60; update(); });
      const codes = A.CODES.filter((c) => c === filter.currency || data.transactions.some((x) => A.currencyOf(x) === c));
      let currency = null;
      if (codes.length > 1) {
        currency = el('select', { value: filter.currency }, el('option', { value: '' }, t('cur.all')),
          codes.map((c) => el('option', { value: c }, c + ' (' + A.currencyName(c) + ')')));
        currency.addEventListener('change', () => { filter.currency = currency.value; filter.limit = 60; update(); });
      }
      const range = A.ui.rangeInputs(filter.draft || filter,
        (from, to) => { Object.assign(filter, { from: from, to: to, draft: null, limit: 60 }); update(); },
        (from, to) => { filter.draft = { from: from, to: to }; });
      const more = el('details', { class: 'filters', open: filter.open },
        el('summary', null, t('history.filters')),
        el('div', { class: 'filter-grid' },
          currency ? A.ui.field(t('cur.label'), currency) : null,
          A.ui.field(t('acc.title'), sources),
          A.ui.field(t('charts.category'), select),
          el('div', { class: 'two-cols' }, A.ui.field(t('period.from'), range.from), A.ui.field(t('period.to'), range.to)),
          range.error,
          A.linkButton(t('history.clear'), clear)));
      more.addEventListener('toggle', () => { filter.open = more.open; });

      if (A.isWide()) more.open = true;
      root.replaceChildren(...A.columns(
        [el('div', { class: 'search' }, A.icon('search'), search), chips, more],
        [el('div', { class: 'list-head' }, count, el('span', { class: 'list-tools' }, A.eyeButton(),
          el('button', { type: 'button', class: 'btn btn-small btn-secondary', onclick: () => A.excel.export() }, A.icon('download'), t('history.export')))),
        list], 'cols-side'));
      update();
    }
  };
})();
