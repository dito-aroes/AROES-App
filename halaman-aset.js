/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-aset.js
 * Fungsi : Tab Aset di menu Dana: saham, kripto, reksa dana, emas, dan
 *          obligasi, terpisah dari dana uang, plus daftar pantauan harga.
 * Harga  : saham dan kripto diambil lewat server (lihat Aset.gs). Reksa
 *          dana, emas, dan obligasi harganya diisi sendiri.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const M = (A.assets = {});

  const KINDS = [['saham', 'growth'], ['kripto', 'hexagon'], ['reksadana', 'briefcase'], ['emas', 'ingot'], ['obligasi', 'file'], ['lainnya', 'coins']];
  const MARKET = ['saham', 'kripto'];
  const LOT = 100;
  const SUGGEST = { saham: ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'GOTO'], kripto: ['btc', 'eth', 'sol', 'bnb', 'xrp', 'usdt'] };
  const CACHE = 'arus.quotes';
  const FRESH = 60000;

  let cache = A.load(CACHE, null) || { quotes: {}, at: '' };
  const state = { loading: false, error: '', tried: 0, wanted: '' };

  const isMarket = (kind) => MARKET.includes(kind);
  /* Jenis buatan sendiri memakai petunjuk isian "Lainnya". */
  const textKind = (kind) => (/^k_/.test(kind) ? 'lainnya' : kind);
  const icon = (kind) => (KINDS.find((k) => k[0] === kind) || [kind, /^k_/.test(kind) ? 'tag' : 'coins'])[1];
  /* Kode tanpa bursa berarti Bursa Efek Indonesia, yang diperdagangkan per lot. */
  M.inLots = (kind, symbol) => kind === 'saham' && !String(symbol).includes(':');
  const label = (kind, symbol) => (kind === 'kripto' ? String(symbol).toUpperCase() : symbol);

  /* Sama dengan pola di server. Mengembalikan '' bila kodenya tidak sah. */
  M.symbol = function (kind, value) {
    const text = String(value || '').trim();
    if (kind === 'saham') {
      const up = text.toUpperCase().replace(/^IDX:/, '');
      return /^([A-Z]{2,12}:)?[A-Z0-9][A-Z0-9.\-]{0,11}$/.test(up) ? up : '';
    }
    const low = text.toLowerCase();
    return /^[a-z0-9]{2,12}$/.test(low) ? low : '';
  };

  /* Angka banyak desimal (kripto). Titik pemisah ribuan, koma desimal; satu
     titik yang tidak mungkin pemisah ribuan ("0.005", "1.5") dianggap desimal. */
  M.parseDecimal = function (text) {
    let s = String(text || '').replace(/\s/g, '');
    if (!s) return null;
    if (!/^\d[\d.,]*$|^,\d+$/.test(s)) return NaN;
    if (s.includes(',')) {
      if (s.indexOf(',') !== s.lastIndexOf(',')) return NaN;
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    else if (s.indexOf('.') !== s.lastIndexOf('.')) return NaN;
    const n = Number(s);
    return isFinite(n) ? n : NaN;
  };
  M.fmtNumber = (n) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 8 }).format(n);
  M.fmtPrice = (n, code) => code + ' ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: Math.abs(n) >= 100 ? 2 : 8 }).format(n);
  const typed = (n) => (n ? M.fmtNumber(n) : '');
  const pct = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Math.abs(v)) + '%';
  const tone = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');

  M.quote = (kind, symbol) => (isMarket(kind) && symbol ? cache.quotes[kind + ':' + symbol] || null : null);

  /* Nilai satu aset: harga live, lalu harga isian, lalu harga beli. */
  M.value = function (asset) {
    const quote = M.quote(asset.kind, asset.symbol);
    const own = asset.currency || 'IDR';
    let price = 0;
    let currency = own;
    let source = 'none';
    if (quote) { price = quote.price; currency = quote.currency; source = 'live'; }
    else if (asset.price > 0) { price = asset.price; source = 'manual'; }
    else if (asset.avgPrice > 0) { price = asset.avgPrice; source = 'cost'; }
    const value = A.cents(asset.qty * price);
    const cost = asset.avgPrice > 0 && (source === 'live' || source === 'manual') ? A.convert(asset.qty * asset.avgPrice, own, currency) : null;
    return {
      price: price, currency: currency, source: source, value: value, quote: quote,
      gain: cost === null ? null : A.cents(value - cost), cost: cost, pct: cost ? ((value - cost) / cost) * 100 : null
    };
  };

  /* Total nilai, modal, dan untung/rugi per mata uang. */
  M.totals = function (assets) {
    const rows = assets.map(M.value);
    return A.CODES.filter((c) => rows.some((r) => r.currency === c)).map((c) => {
      const own = rows.filter((r) => r.currency === c);
      const known = own.filter((r) => r.cost !== null);
      return {
        currency: c, balance: A.cents(A.sum(own, (r) => r.value)),
        gain: known.length ? A.cents(A.sum(known, (r) => r.gain)) : null, cost: A.cents(A.sum(known, (r) => r.cost))
      };
    });
  };

  /* ---------- Harga ---------- */
  M.watchlist = () => A.store.data.settings.watchlist || [];
  M.items = function () {
    const seen = new Map();
    (A.store.data.assets || []).concat(M.watchlist()).forEach((x) => {
      if (isMarket(x.kind) && x.symbol) seen.set(x.kind + ':' + x.symbol, { kind: x.kind, symbol: x.symbol });
    });
    return Array.from(seen.values());
  };
  const onHome = () => location.hash === '' || location.hash === '#' || location.hash.indexOf('#beranda') === 0;
  const showing = () => (location.hash === '#dana' && A.prefs.fundTab === 'aset') || (location.hash === '#grafik' && A.prefs.chartTab === 'aset') || (onHome() && !!M.items().length);

  function redraw() {
    if (!showing()) return;
    /* Beranda punya isian tanggal: jangan digambar ulang saat sedang diisi. */
    const active = document.activeElement;
    if (active && /^(INPUT|SELECT)$/.test(active.tagName)) return;
    A.refresh();
    /* Pembaruan harga tidak perlu memunculkan ulang seluruh layar. */
    document.querySelectorAll('.view > *, .view .col > *').forEach((n) => n.classList.add('still'));
  }

  M.fetch = async function (force) {
    const items = M.items();
    if (!items.length || state.loading || !A.store.config) return;
    state.loading = true;
    state.tried = Date.now();
    state.wanted = items.map((i) => i.kind + i.symbol).join();
    redraw();
    try {
      const res = await A.api('market', { items: items, force: !!force });
      cache = { quotes: Object.assign({}, cache.quotes, res.quotes), at: res.at };
      A.save(CACHE, cache);
      const failed = Object.keys(res.errors || {});
      const missing = items.filter((i) => !res.quotes[i.kind + ':' + i.symbol] && !failed.includes(i.kind));
      state.error = [
        failed.length ? A.t('asset.errKind', { kinds: failed.map((k) => A.assetKindName(k)).join(', ') }) : '',
        missing.length ? A.t('asset.errMissing', { codes: missing.map((i) => label(i.kind, i.symbol)).join(', ') }) : ''
      ].filter(Boolean).join(' ');
    } catch (e) {
      state.error = A.errorText(e.code);
    } finally {
      state.loading = false;
      redraw();
    }
  };

  /* Di Beranda tampilan dana, harga cukup diperbarui lebih jarang. */
  const patience = () => (onHome() && A.prefs.homeCard !== 'aset' ? FRESH * 5 : FRESH);
  function refreshIfStale() {
    const wanted = M.items().map((i) => i.kind + i.symbol).join();
    if (!wanted || navigator.onLine === false) return;
    if (wanted !== state.wanted || Date.now() - state.tried > patience()) setTimeout(() => M.fetch(false), 0);
  }
  /* Selama tab Aset terlihat, harga diperbarui kira-kira tiap menit. */
  setInterval(() => {
    if (A.store && showing() && document.visibilityState === 'visible' && !A.lock.sealed()) refreshIfStale();
  }, 15000);

  M.forget = function () {
    cache = { quotes: {}, at: '' };
    Object.assign(state, { loading: false, error: '', tried: 0, wanted: '' });
    A.save(CACHE, null);
    if (A.assetHistory) A.assetHistory.forget();
  };

  /* ---------- Isian ---------- */
  function decimalInput(value, className) {
    const input = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', class: className, value: typed(value) });
    const echo = el('p', { class: 'field-echo', 'aria-live': 'polite' });
    const show = () => {
      const n = M.parseDecimal(input.value);
      echo.textContent = n === null ? '' : isNaN(n) ? A.t('asset.errNumber') : '= ' + M.fmtNumber(n);
      echo.hidden = !echo.textContent || echo.textContent === '= ' + input.value.trim();
    };
    input.addEventListener('input', show);
    show();
    return { input: input, echo: echo, read: () => M.parseDecimal(input.value) };
  }
  const decimalField = (labelText, box, hint, optional) => {
    const node = A.ui.field(labelText, box.input, hint, optional);
    node.insertBefore(box.echo, node.children[2] || null);
    return node;
  };

  function symbolField(kind, input, onPick) {
    const t = A.t;
    return el('div', { class: 'symbol-field' },
      A.ui.field(t('asset.symbol'), input, t('asset.symbolHint.' + kind)),
      el('div', { class: 'chip-row suggest', role: 'group', 'aria-label': t('asset.suggest') }, SUGGEST[kind].map((s) =>
        el('button', { type: 'button', class: 'chip', onclick: () => { input.value = label(kind, s); onPick(); } }, label(kind, s)))));
  }
  const symbolInput = (value) => el('input', { type: 'text', maxlength: '24', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', class: 'symbol-input', value: value || '' });

  M.open = function (asset) {
    const t = A.t;
    const S = A.store;
    const editing = !!asset;
    const form = {
      kind: editing ? asset.kind : 'saham', symbol: editing ? label(asset.kind, asset.symbol) : '', name: editing ? asset.name : '',
      qty: editing ? asset.qty : 0, avgPrice: editing ? asset.avgPrice : 0, price: editing ? asset.price : 0,
      currency: editing ? asset.currency : A.BASE, note: editing ? asset.note : ''
    };
    const error = el('p', { class: 'form-error', role: 'alert' });
    const fields = el('div', { class: 'asset-fields' });
    let read = null;
    let sheet = null;

    /* ---------- Terkait pengingat ---------- */
    const options = A.linkableReminders('aset');
    let worth = () => ({ amount: 0, code: A.BASE });
    const remSelect = el('select', { class: 'asset-reminder' }, el('option', { value: '' }, t('tx.reminderNone')),
      options.map((r) => el('option', { value: r.id }, r.title + ', ' + A.fmtDate(r.dueDate, { day: 'numeric', month: 'short' }))));
    const paid = A.ui.moneyInput(0, { class: 'asset-paid' });
    let paidTouched = false;
    const paidField = A.ui.field(t('rem.actualCost'), paid, t('asset.reminderHint'), true);
    const outcome = el('p', { class: 'field-hint' });
    const diff = A.liveDiff();
    const paidBox = el('div', { class: 'asset-paid-box' }, paidField, diff, outcome);
    const picked = () => options.find((r) => r.id === remSelect.value);
    function syncLink() {
      const linked = picked();
      paidBox.hidden = !linked;
      if (!linked) return;
      const now = worth();
      if (!paidTouched) paid.setAmount(now.amount);
      paidField.querySelector('label').replaceChildren(t('rem.actualCost') + ' (' + now.code + ')', A.ui.optTag());
      diff.show(paid.amount(), A.currencyOf(linked) === now.code ? linked.estCost : 0, now.code);
      A.setText(outcome, A.linkOutcome(linked, A.today()));
    }
    paid.addEventListener('input', () => { paidTouched = true; syncLink(); });
    remSelect.addEventListener('change', () => { paidTouched = false; syncLink(); });
    const linkBox = options.length ? el('div', { class: 'asset-link' }, A.ui.field(t('tx.reminder'), remSelect, null, true), paidBox) : null;

    function draw() {
      const kind = form.kind;
      const symbol = symbolInput(form.symbol);
      const name = el('input', { type: 'text', maxlength: '60', class: 'asset-name', value: form.name, placeholder: t('asset.namePh.' + textKind(kind)) });
      const lots = () => M.inLots(kind, M.symbol('saham', symbol.value));
      const startLots = M.inLots(kind, M.symbol('saham', form.symbol));
      const qty = decimalInput(startLots ? form.qty / LOT : form.qty, 'asset-qty');
      const avg = decimalInput(form.avgPrice, 'asset-avg');
      const price = decimalInput(form.price, 'asset-price');
      const note = el('input', { type: 'text', maxlength: '200', value: form.note });
      const fixed = kind === 'kripto';
      const currency = A.currencyButton(fixed ? A.BASE : form.currency, (c) => { form.currency = c; syncLink(); }, t('acc.currency'));
      const unit = () => t('asset.unit.' + (kind === 'saham' ? 'saham' : kind === 'emas' ? 'gram' : kind === 'kripto' ? 'koin' : 'unit'));
      const qtyField = decimalField('', qty);
      const qtyLabel = qtyField.querySelector('label');
      const nameQty = () => { qtyLabel.textContent = t(kind === 'saham' ? (lots() ? 'asset.qtyLot' : 'asset.qtyShare') : 'asset.qty.' + textKind(kind)); };
      const keep = () => {
        const n = qty.read();
        Object.assign(form, { symbol: symbol.value, name: name.value, note: note.value });
        if (n !== null && !isNaN(n)) form.qty = lots() ? n * LOT : n;
        if (avg.read() > 0) form.avgPrice = avg.read();
        if (price.read() > 0) form.price = price.read();
      };
      symbol.addEventListener('input', () => { nameQty(); error.textContent = ''; });
      nameQty();
      fields.replaceChildren(...[
        isMarket(kind) ? symbolField(kind, symbol, nameQty) : null,
        A.ui.field(t('asset.name'), name, null, isMarket(kind)),
        qtyField,
        fixed ? null : el('div', { class: 'cur-field' },
          el('div', { class: 'row-text' }, el('span', { class: 'row-title' }, t('asset.currency')), el('span', { class: 'row-hint' }, t('asset.currencyHint'))), currency),
        decimalField(t('asset.avg', { unit: unit() }), avg, t('asset.avgHint'), true),
        decimalField(t(isMarket(kind) ? 'asset.priceManual' : 'asset.price', { unit: unit() }), price, t(isMarket(kind) ? 'asset.priceManualHint' : 'asset.priceHint'), true),
        A.ui.field(t('form.note'), note, null, true)
      ].filter(Boolean));
      /* Nilai yang baru dibeli: seluruh aset baru, atau tambahan jumlahnya. */
      worth = () => {
        const n = qty.read();
        const units = n > 0 ? (lots() ? n * LOT : n) : 0;
        const added = editing ? Math.max(0, units - asset.qty) : units;
        const each = avg.read() > 0 ? avg.read() : price.read() > 0 ? price.read() : 0;
        return { amount: A.cents(added * each), code: fixed ? A.BASE : currency.chosen() };
      };
      [symbol, qty.input, avg.input, price.input].forEach((input) => input.addEventListener('input', syncLink));
      syncLink();
      read = () => {
        keep();
        const code = isMarket(kind) ? M.symbol(kind, symbol.value) : '';
        const fail = (key, input) => { error.textContent = t(key); A.ui.shake(input); input.focus(); return null; };
        if (isMarket(kind) && !code) return fail('err.invalid_symbol', symbol);
        if (!isMarket(kind) && !name.value.trim()) return fail('asset.errName', name);
        const n = qty.read();
        if (!(n > 0)) return fail('err.invalid_quantity', qty.input);
        for (const box of [avg, price]) if (box.read() !== null && !(box.read() >= 0)) return fail('asset.errNumber', box.input);
        const priceValue = price.read() || 0;
        const record = {
          id: editing ? asset.id : A.uid(), kind: kind, symbol: code, name: name.value.trim(), qty: M.inLots(kind, code) ? Math.round(n * LOT * 1e8) / 1e8 : n,
          avgPrice: avg.read() || 0, price: priceValue,
          priceAt: !priceValue ? '' : editing && asset.price === priceValue ? asset.priceAt || '' : new Date().toISOString(),
          currency: fixed ? A.BASE : currency.chosen(), note: note.value.trim(),
          createdAt: editing ? asset.createdAt : new Date().toISOString(), updatedAt: new Date().toISOString()
        };
        return record;
      };
      draw.keep = keep;
    }

    const kinds = editing ? null : el('div', { class: 'kind-grid three', role: 'radiogroup', 'aria-label': t('asset.kindLabel') }, A.assetKinds(editing ? [asset.kind] : []).map((id) => [id, icon(id)]).map((k) => el('button', {
      type: 'button', role: 'radio', class: 'cat' + (k[0] === form.kind ? ' on' : ''), 'aria-checked': k[0] === form.kind ? 'true' : 'false', dataset: { kind: k[0] },
      onclick: (e) => {
        if (form.kind === k[0]) return;
        draw.keep();
        /* Kode saham dan koin tidak bisa dipakai bergantian. */
        Object.assign(form, { kind: k[0], symbol: '' });
        Array.from(e.currentTarget.parentNode.children).forEach((b) => {
          const on = b.dataset.kind === k[0];
          b.classList.toggle('on', on);
          b.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        error.textContent = '';
        draw();
      }
    }, el('span', { class: 'cat-icon' }, A.icon(k[1])), el('span', { class: 'cat-name' }, A.assetKindName(k[0])))));

    function submit() {
      const record = read();
      if (!record) return;
      sheet.close();
      const ops = [{ type: editing ? 'assetUpdate' : 'assetAdd', asset: record }];
      let message = t('asset.saved');
      const linked = picked();
      if (linked) {
        const done = A.linkCompletion(linked, { date: A.today(), cost: paid.amount(), currency: record.currency, assetId: record.id });
        ops.push(done);
        message += ' ' + (done.nextDue ? t('rem.completedNext', { date: A.fmtDate(done.nextDue) }) : t('rem.completed'));
      }
      A.ui.saveFeedback(S.enqueueMany(ops), message);
      A.refresh();
      if (isMarket(record.kind)) M.fetch(false);
    }

    draw();
    sheet = A.ui.sheet({
      title: t(editing ? 'asset.edit' : 'asset.add'),
      className: 'sheet-form sheet-asset',
      footer: [error, el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: submit }, t('common.save'))],
      body: [kinds, fields, linkBox, editing ? el('button', {
        type: 'button', class: 'btn btn-link-danger', onclick: async () => {
          const yes = await A.ui.confirm({ title: t('asset.deleteTitle', { name: asset.symbol ? label(asset.kind, asset.symbol) : asset.name }), text: t('asset.deleteText') });
          if (!yes) return;
          sheet.close();
          A.ui.saveFeedback(S.enqueue({ type: 'assetDelete', id: asset.id }), t('asset.deleted'));
          A.refresh();
        }
      }, A.icon('trash'), t('asset.delete')) : null, editing ? A.icons.editor(A.icons.asset(asset), icon(asset.kind)) : null]
    });
  };

  /* ---------- Pantauan ---------- */
  function saveWatch(list, message) {
    A.ui.saveFeedback(A.store.enqueue({ type: 'settings', patch: { watchlist: list } }), message);
    A.refresh();
  }

  M.openWatch = function () {
    const t = A.t;
    let kind = 'saham';
    let sheet = null;
    const box = el('div', null);
    const error = el('p', { class: 'form-error', role: 'alert' });
    let input = null;
    function draw() {
      input = symbolInput('');
      input.addEventListener('input', () => { error.textContent = ''; });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      box.replaceChildren(symbolField(kind, input, () => submit()));
    }
    function submit() {
      const symbol = M.symbol(kind, input.value);
      const fail = (key) => { error.textContent = t(key); A.ui.shake(input); };
      if (!symbol) return fail('err.invalid_symbol');
      const list = M.watchlist();
      if (list.some((w) => w.kind === kind && w.symbol === symbol)) return fail('watch.errDup');
      if (list.length >= 20) return fail('watch.errMany');
      const id = 'w_' + A.uid().replace(/[^a-z0-9]/g, '').slice(-12);
      sheet.close();
      saveWatch(list.concat({ id: id, kind: kind, symbol: symbol }), t('watch.added', { code: label(kind, symbol) }));
      M.fetch(false);
    }
    const tabs = A.ui.segmented(MARKET.map((k) => ({ value: k, label: A.assetKindName(k) })), kind, (v) => { kind = v; error.textContent = ''; draw(); }, t('asset.kindLabel'));
    draw();
    sheet = A.ui.sheet({
      title: t('watch.add'),
      className: 'sheet-form sheet-watch',
      footer: [error, el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: submit }, t('watch.addDo'))],
      body: [tabs, box, el('p', { class: 'field-hint' }, t('watch.sources'))]
    });
  };

  function watchRow(item) {
    const t = A.t;
    const quote = M.quote(item.kind, item.symbol);
    const code = label(item.kind, item.symbol);
    const change = quote && quote.changePct !== null && quote.changePct !== undefined ? quote.changePct : null;
    return el('li', { class: 'watch-row', dataset: { symbol: item.kind + ':' + item.symbol } },
      A.icons.node(A.icons.asset(item), icon(item.kind)),
      el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, code),
        el('span', { class: 'tx-sub' }, el('span', null, (quote && quote.name) || A.assetKindName(item.kind)))),
      el('span', { class: 'watch-price' },
        quote ? el('strong', null, M.fmtPrice(quote.price, quote.currency)) : el('strong', { class: 'muted' }, state.loading ? t('asset.loading') : t('asset.noPrice')),
        change === null ? null : el('small', { class: tone(change) }, pct(change))),
      el('button', {
        type: 'button', class: 'icon-btn watch-remove', 'aria-label': t('watch.remove', { code: code }),
        onclick: () => saveWatch(M.watchlist().filter((w) => w.id !== item.id), t('watch.removed', { code: code }))
      }, A.icon('close')));
  }

  /* ---------- Tab ---------- */
  function assetRow(asset) {
    const t = A.t;
    const v = M.value(asset);
    const hidden = A.privacy.hidden;
    const lots = M.inLots(asset.kind, asset.symbol);
    const amount = lots ? asset.qty / LOT : asset.qty;
    const unit = t('asset.unit.' + (asset.kind === 'saham' ? (lots ? 'lot' : 'saham') : asset.kind === 'emas' ? 'gram' : asset.kind === 'kripto' ? 'koin' : 'unit'));
    const title = asset.symbol && isMarket(asset.kind) ? label(asset.kind, asset.symbol) : asset.name;
    const priceText = v.source === 'none' ? t('asset.noPrice') : M.fmtPrice(v.price, v.currency) + (v.source === 'live' ? '' : ' (' + t('asset.source.' + v.source) + ')');
    return el('li', null, el('button', { type: 'button', class: 'fund asset-row', dataset: { asset: asset.id, source: v.source }, onclick: () => M.open(asset) },
      A.icons.node(A.icons.asset(asset), icon(asset.kind)),
      el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, title),
        el('span', { class: 'tx-sub asset-sub' }, el('span', null, (hidden ? '•••' : M.fmtNumber(amount)) + ' ' + unit), el('span', null, priceText))),
      el('span', { class: 'tx-amount stacked' }, v.source === 'none' ? '–' : A.money(v.value, v.currency),
        v.source === 'none' ? null : A.mainNote(v.value, v.currency),
        v.pct === null ? null : el('small', { class: tone(v.gain) }, pct(v.pct)))));
  }

  function totalCard(assets) {
    const t = A.t;
    const main = A.mainCurrency();
    const totals = M.totals(assets);
    const own = totals.find((x) => x.currency === main);
    const gains = totals.filter((x) => x.gain !== null);
    return el('section', { class: 'hero' },
      el('div', { class: 'hero-balance' },
        el('div', { class: 'hero-label' }, A.eyeLabel(t('asset.total')), el('span', { class: 'hero-range' }, t('asset.count', { n: assets.length }))),
        A.bigMoney(own ? own.balance : 0, main),
        A.otherBalances(totals, main),
        gains.length ? el('ul', { class: 'gains' }, gains.map((x) => el('li', { class: tone(x.gain) },
          el('span', null, t(x.gain < 0 ? 'asset.loss' : 'asset.gain')),
          el('strong', null, (x.gain > 0 && !A.privacy.hidden ? '+' : '') + A.money(x.gain, x.currency) + (x.cost ? ' (' + pct((x.gain / x.cost) * 100) + ')' : ''))))) : null,
        el('p', { class: 'fee-note' }, t('asset.separate'))));
  }

  const orderOf = (assets) => A.order.sort(A.assetKinds(assets.map((a) => a.kind)), A.order.get('kinds'), (k) => k);
  /* Per jenis; di dalam jenisnya menurut urutan pilihan sendiri, lalu abjad. */
  const ordered = () => {
    const list = (A.store.data.assets || []).slice();
    const order = orderOf(list);
    const own = A.order.sort(list.sort((a, b) => (a.symbol || a.name).localeCompare(b.symbol || b.name)), A.order.get('assets'));
    return own.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  };
  const titleOf = (a) => (a.symbol && isMarket(a.kind) ? label(a.kind, a.symbol) : a.name);

  function sortButton() {
    const t = A.t;
    const groups = () => {
      const assets = ordered();
      const kinds = kindsOf(assets);
      return [{ key: 'kinds', title: t('sort.sections'), items: sectionOrder(kinds).map((k) => (k === 'watch' ? { id: k, name: t('watch.title'), icon: 'growth' } : { id: k, name: A.assetKindName(k), icon: icon(k) })) }]
        .concat(kinds.map((k) => ({ key: 'kind:' + k, title: A.assetKindName(k), items: assets.filter((a) => a.kind === k).map((a) => ({ id: a.id, name: titleOf(a), icon: icon(k), iconKey: A.icons.asset(a) })) })),
          { key: 'watch', title: t('watch.title'), items: M.watchlist().map((w) => ({ id: w.id, name: label(w.kind, w.symbol), icon: icon(w.kind), iconKey: A.icons.asset(w) })) });
    };
    if (!groups().some((g) => g.items.length > 1)) return null;
    const custom = A.order.get('assets').length || A.order.get('kinds').some((id) => id.indexOf('chart-') !== 0);
    return A.order.button(() => {
      const current = groups();
      A.order.open(current, (result) => {
        const changes = { assets: [].concat(...current.filter((g) => g.key.indexOf('kind:') === 0).map((g) => result[g.key] || g.items.map((i) => i.id))) };
        if (result.kinds) changes.kinds = result.kinds;
        /* Urutan pantauan adalah urutan daftarnya sendiri. */
        const watch = A.order.sort(M.watchlist(), result.watch);
        if (watch.some((w, i) => w.id !== M.watchlist()[i].id)) A.store.enqueue({ type: 'settings', patch: { watchlist: watch } });
        A.order.save(changes);
      }, custom ? () => A.order.save({ assets: [], kinds: [] }) : null);
    });
  }
  const kindsOf = (assets) => orderOf(assets).filter((k) => assets.some((a) => a.kind === k));
  /* Bagian halaman: tiap kelompok aset dan Pantauan (bawaannya paling akhir). */
  const sectionOrder = (kinds) => A.order.sort(kinds.concat('watch'), A.order.get('kinds'), (k) => k);
  const signed = (x) => (x.gain > 0 && !A.privacy.hidden ? '+' : '') + A.money(x.gain, x.currency) + (x.cost ? ' (' + pct((x.gain / x.cost) * 100) + ')' : '');
  const showAssets = () => { A.prefs.fundTab = 'aset'; A.savePrefs(); A.go('dana'); };

  /* ---------- Kartu utama di Beranda ---------- */
  M.showOnHome = (card) => { A.prefs.homeCard = card; A.savePrefs(); A.refresh(); };

  /* Isi kartu utama saat Beranda menampilkan aset: pilihan jenis, nilai,
     untung atau rugi, sebaran, dan waktu harga diambil. */
  M.homeHero = function (tabs) {
    const t = A.t;
    const assets = ordered();
    const kinds = kindsOf(assets);
    const chosen = kinds.includes(A.prefs.homeKind) ? A.prefs.homeKind : '';
    const shown = chosen ? assets.filter((a) => a.kind === chosen) : assets;
    const main = A.mainCurrency();
    const totals = M.totals(shown);
    const own = totals.find((x) => x.currency === main);
    const known = totals.filter((x) => x.gain !== null);
    const first = known.find((x) => x.currency === main) || known[0];
    refreshIfStale();

    const chips = kinds.length > 1 ? el('div', { class: 'hero-sources hero-kinds', role: 'radiogroup', 'aria-label': t('asset.kindLabel') },
      [''].concat(kinds).map((k) => el('button', {
        type: 'button', role: 'radio', class: 'chip' + (k === chosen ? ' on' : ''), 'aria-checked': k === chosen ? 'true' : 'false', dataset: { kind: k },
        onclick: () => { A.prefs.homeKind = k; A.savePrefs(); A.refresh(); }
      }, k ? A.assetKindName(k) : t('acc.all')))) : null;

    /* Sebaran: per jenis, atau per aset bila satu jenis dipilih. Porsinya
       dihitung dalam mata uang utama; tanpa kurs, porsinya tidak ditebak. */
    const part = (label, list, onClick) => {
      const sums = M.totals(list);
      const converted = sums.map((x) => A.convert(x.balance, x.currency, main));
      return {
        label: label, onClick: onClick, text: sums.map((x) => A.money(x.balance, x.currency)).join(', '),
        weight: converted.some((v) => v === null) ? null : A.sum(converted, (v) => v)
      };
    };
    const rows = chosen
      ? shown.map((a) => part(a.symbol && isMarket(a.kind) ? label(a.kind, a.symbol) : a.name, [a], () => M.open(a)))
      : kinds.map((k) => part(A.assetKindName(k), assets.filter((a) => a.kind === k), () => { A.prefs.homeKind = k; A.savePrefs(); A.refresh(); }));
    const whole = rows.some((r) => r.weight === null) ? 0 : A.sum(rows, (r) => r.weight);
    rows.sort((a, b) => (b.weight || 0) - (a.weight || 0));
    const mix = rows.slice(0, 5).map((r) => {
      const share = whole > 0 ? r.weight / whole : null;
      const fill = el('span', { class: 'flow-fill' });
      fill.style.width = (share ? Math.max(3, share * 100) : 0) + '%';
      return el('button', { type: 'button', class: 'flow asset', onclick: r.onClick },
        el('span', { class: 'flow-line' },
          el('span', { class: 'flow-name' }, r.label + (share === null || A.privacy.hidden ? '' : ' ' + Math.round(share * 100) + '%')),
          el('strong', null, r.text)),
        el('span', { class: 'flow-track', 'aria-hidden': 'true' }, fill));
    });

    return el('section', { class: 'hero hero-assets' },
      tabs, chips,
      el('div', { class: 'hero-balance' },
        el('div', { class: 'hero-label' }, A.eyeLabel(chosen ? t('home.assetKind', { kind: A.assetKindName(chosen) }) : t('asset.total')),
          A.linkButton(t('acc.detail'), showAssets)),
        A.bigMoney(own ? own.balance : 0, main),
        A.otherBalances(totals, main),
        assets.length ? null : el('button', { type: 'button', class: 'hero-hint', onclick: () => M.open() },
          el('span', null, t('asset.noneText')), el('strong', null, t('asset.add')))),
      assets.length ? el('div', { class: 'hero-period' },
        el('div', { class: 'hero-net' },
          el('p', null, el('span', null, t('home.assetGain')), el('small', null, t(first ? 'home.assetVsCost' : 'home.assetNoCost'))),
          first ? el('strong', { class: A.privacy.hidden ? null : tone(first.gain) }, signed(first)) : null),
        first ? el('p', { class: 'fee-note' }, t('home.assetCost', { amount: A.money(first.cost, first.currency) })) : null,
        known.length > 1 ? el('ul', { class: 'gains' }, known.filter((x) => x !== first).map((x) => el('li', { class: tone(x.gain) },
          el('span', null, t(x.gain < 0 ? 'asset.loss' : 'asset.gain')), el('strong', null, signed(x))))) : null,
        mix,
        rows.length > 5 ? el('p', { class: 'fee-note' }, t('home.assetMore', { n: rows.length - 5 })) : null,
        priceBar(),
        el('p', { class: 'fee-note' }, t('asset.separate'))) : null);
  };

  /* Kartu-kartu di bawah kartu utama saat menampilkan aset. */
  M.homeSections = function () {
    const t = A.t;
    const assets = ordered();
    const chosen = kindsOf(assets).includes(A.prefs.homeKind) ? A.prefs.homeKind : '';
    /* Beranda: urutan pilihan sendiri bila ada, selain itu dari yang terbesar. */
    const picked = chosen ? assets.filter((a) => a.kind === chosen) : assets;
    const shown = A.order.get('assets').length || A.order.get('kinds').length ? picked
      : picked.map((a) => ({ asset: a, value: A.convert(M.value(a).value, M.value(a).currency, A.mainCurrency()) || 0 }))
        .sort((a, b) => b.value - a.value).map((x) => x.asset);
    return [
      shown.length ? A.section(t('home.assetYours'), A.linkButton(t('common.seeAll'), showAssets),
        el('ul', { class: 'list' }, shown.slice(0, 5).map(assetRow))) : null,
      watchSection()
    ];
  };

  function watchSection() {
    const t = A.t;
    const watch = M.watchlist();
    return A.foldSection('ast-watch', t('watch.title'), watch.length, A.linkButton(t('watch.add'), M.openWatch),
      watch.length ? el('ul', { class: 'list watchlist' }, watch.map(watchRow))
        : el('p', { class: 'field-hint' }, t('watch.none')));
  }

  function priceBar() {
    const t = A.t;
    if (!M.items().length) return null;
    return el('div', { class: 'price-bar' },
      el('p', { class: 'field-hint', 'aria-live': 'polite' }, state.loading ? t('asset.updating') : cache.at ? t('asset.pricedAt', { time: A.inbox.when(cache.at) }) : t('asset.notYet')),
      el('button', { type: 'button', class: 'btn btn-small btn-secondary price-refresh', disabled: state.loading, onclick: () => M.fetch(true) }, A.icon('sync'), t('asset.refresh')),
      state.error ? el('p', { class: 'notice warn price-error' }, state.error) : null);
  }

  /* Dipakai juga oleh grafik aset. */
  M.refreshIfStale = refreshIfStale;
  M.iconOf = icon;
  M.priceBar = priceBar;

  M.parts = function () {
    const t = A.t;
    const assets = ordered();
    const groups = kindsOf(assets);
    refreshIfStale();
    /* Pantauan di urutan terakhir: di laptop berdampingan dengan aset. Kalau
       dipindah ke atas, tampil di antara kelompok aset. */
    const sections = sectionOrder(groups);
    const watchLast = !assets.length || sections[sections.length - 1] === 'watch';
    const kindSection = (kind) => { const own = assets.filter((a) => a.kind === kind); return A.foldSection('ast-' + kind, A.assetKindName(kind), own.length, null, el('ul', { class: 'list' }, own.map(assetRow))); };
    return {
      main: [
        assets.length ? totalCard(assets) : null,
        assets.length ? A.rateNote(assets.map((a) => a.currency)) : null,
        priceBar(),
        sortButton(),
        assets.length
          ? sections.map((k) => (k !== 'watch' ? kindSection(k) : watchLast ? null : watchSection()))
          : A.ui.empty('growth', t('asset.noneTitle'), t('asset.noneText'),
            el('button', { type: 'button', class: 'btn btn-primary', onclick: () => M.open() }, t('asset.add')))
      ],
      side: [
        watchLast ? watchSection() : null,
        el('p', { class: 'footnote' }, t('asset.footnote'))
      ]
    };
  };

  M.head = () => el('div', { class: 'page-head' }, el('h1', null, A.t('asset.title')),
    el('span', { class: 'list-tools' }, A.eyeButton(),
      el('button', { type: 'button', class: 'btn btn-small btn-secondary add-asset', onclick: () => M.open() }, A.icon('plus'), A.t('asset.add'))));
})();
