/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-grafik.js
 * Fungsi : Dua tab. Dana: rata-rata pengeluaran per bulan, grafik per
 *          kategori, tren harian/bulanan, dan perbandingan pemasukan vs
 *          pengeluaran. Aset: naik-turun nilai aset dari riwayat harian
 *          di server (lihat Aset.gs). Satu mata uang pada satu waktu.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const view = { mode: '', metric: 'expense', tables: {}, currency: '', assetCurrency: '', range: '3m', kind: '', open: '', avgOpen: false };

  function tableToggle(key, build) {
    const t = A.t;
    const content = el('div', { class: 'insight-fold-in' });
    const fold = el('div', { class: 'insight-fold' }, content);
    const holder = el('div', null, null, fold);
    const button = A.linkButton('', () => { view.tables[key] = !view.tables[key]; draw(); });
    holder.prepend(button);
    let built = false;
    const draw = () => {
      button.textContent = t(view.tables[key] ? 'charts.hideTable' : 'charts.table');
      if (view.tables[key] && !built) { content.replaceChildren(build()); built = true; }
      fold.classList.toggle('open', !!view.tables[key]);
    };
    draw();
    return holder;
  }

  function currencyChips(codes, chosen, key) {
    if (codes.length < 2) return null;
    return el('div', { class: 'chip-scroll currency-chips', role: 'radiogroup', 'aria-label': A.t('cur.label') }, codes.map((c) => el('button', {
      type: 'button', role: 'radio', class: 'chip' + (c === chosen ? ' on' : ''), 'aria-checked': c === chosen ? 'true' : 'false', dataset: { currency: c },
      onclick: () => { view[key || 'currency'] = c; A.refresh(); }
    }, c)));
  }

  /* Pilihan mata uang dan Atur Urutan berbagi satu baris. */
  function toolbar(chips, sort) {
    if (!chips && !sort) return null;
    return el('div', { class: 'chart-toolbar' }, chips, sort);
  }

  function pageTabs() {
    const t = A.t;
    const tabs = A.ui.segmented([{ value: 'dana', label: t('asset.tabFunds') }, { value: 'aset', label: t('asset.tabAssets') }],
      A.prefs.chartTab === 'aset' ? 'aset' : 'dana', (v) => { A.prefs.chartTab = v; A.savePrefs(); A.refresh(); }, t('asset.tabs'));
    tabs.classList.add('page-tabs', 'chart-tabs');
    return tabs;
  }

  /* Tidak mengikuti filter periode: selalu dihitung dari bulan-bulan penuh. */
  function averageCard(transactions, today, code) {
    const t = A.t;
    const money = (n) => A.money(n, code);
    const info = A.insights.monthlyAverage(transactions, today, 6);
    const month = (m) => A.fmtDate(m.start, { month: 'long', year: 'numeric' });
    const now = el('div', { class: 'insight' }, el('dt', null, t('charts.avgThis')), el('dd', null, money(info.current)));
    if (info.average === null) {
      return A.section(t('charts.avg'), A.eyeButton(), el('div', { class: 'card avg' },
        el('p', { class: 'avg-body muted' }, t('charts.avgNone')), el('dl', null, now)));
    }
    const fill = el('span', { class: 'meter-fill' + (info.ratio > 1 ? ' over' : '') });
    fill.style.width = Math.min(100, Math.round((info.ratio || 0) * 100)) + '%';
    const percent = Math.round((info.ratio || 0) * 100);
    const gap = Math.abs(info.average - info.current);
    const basis = info.months.length === 1
      ? t('charts.avgOne', { month: month(info.months[0]) })
      : t('charts.avgBasis', { n: info.months.length, from: month(info.months[0]), to: month(info.months[info.months.length - 1]) });
    const extreme = (label, m) => el('div', { class: 'insight' }, el('dt', null, label),
      el('dd', null, money(m.expense), el('small', null, month(m))));
    /* Dasar hitungan serta bulan tertinggi dan terendah dibuka bila perlu. */
    const more = el('div', { class: 'avg-more' }, el('p', { class: 'field-hint avg-basis' }, basis),
      info.months.length > 1 ? el('dl', null, extreme(t('charts.avgHigh'), info.highest), extreme(t('charts.avgLow'), info.lowest)) : null);
    const toggle = el('button', { type: 'button', class: 'text-btn avg-toggle', onclick: () => { view.avgOpen = !view.avgOpen; show(); } });
    function show() {
      more.hidden = !view.avgOpen;
      toggle.textContent = t(view.avgOpen ? 'charts.hideDetail' : 'charts.showDetail');
      toggle.setAttribute('aria-expanded', view.avgOpen ? 'true' : 'false');
    }
    show();
    return A.section(t('charts.avg'), A.eyeButton(), el('div', { class: 'card avg' },
      el('div', { class: 'avg-body' },
        el('p', { class: 'avg-value' }, money(info.average)),
        el('div', { class: 'avg-now' },
          el('span', null, t('charts.avgThis')), el('strong', null, money(info.current))),
        el('div', { class: 'meter', role: 'img', 'aria-label': t('charts.avgShare', { pct: percent }) }, fill),
        el('p', { class: 'field-hint' }, t('charts.avgShare', { pct: percent }) + '. ' + t(info.ratio > 1 ? 'charts.avgOver' : 'charts.avgUnder', { amount: money(gap) })),
        toggle),
      more));
  }

  /* =================================================================
   * Tab Aset
   * ================================================================= */
  const H = (A.assetHistory = {});
  const CACHE = 'arus.riwayat';
  const STALE = 5 * 60000;
  const BACKGROUND = 6 * 3600000;
  const KEEP = 1100;
  const RANGES = [['1w', 7], ['1m', 30], ['3m', 91], ['1y', 365], ['all', 0]];
  const isMarket = (kind) => kind === 'saham' || kind === 'kripto';

  let cache = A.load(CACHE, null) || { days: [], at: '' };
  const net = { loading: null, error: '', tried: 0, sig: '', turn: 0 };

  H.cached = () => cache.days;
  H.forget = function () {
    cache = { days: [], at: '' };
    Object.assign(net, { loading: null, error: '', tried: 0, sig: '', turn: net.turn + 1 });
    Object.assign(view, { assetCurrency: '', kind: '', open: '' });
    A.save(CACHE, null);
  };

  const owned = () => A.store.data.assets || [];
  const signature = () => owned().map((a) => [a.id, a.symbol, a.qty, a.avgPrice, a.price].join(':')).join();
  const showing = () => location.hash === '#grafik' && A.prefs.chartTab === 'aset';

  function redraw() {
    if (!showing() || A.lock.sealed()) return;
    const active = document.activeElement;
    if (active && /^(INPUT|SELECT)$/.test(active.tagName)) return;
    A.refresh();
    document.querySelectorAll('.view > *, .view .col > *').forEach((n) => n.classList.add('still'));
  }

  /* Hanya hari terakhir yang tersimpan dan sesudahnya yang diminta lagi. */
  H.load = function () {
    if (net.loading) return net.loading;
    if (!A.store.config) return Promise.resolve();
    const turn = net.turn;
    const since = cache.days.length ? cache.days[cache.days.length - 1].date : '';
    net.tried = Date.now();
    net.sig = signature();
    net.loading = A.api('assetHistory', { since: since }).then((res) => {
      if (turn !== net.turn) return;
      const fresh = Array.isArray(res.days) ? res.days.filter((d) => A.isDate(d.date) && Array.isArray(d.items)) : [];
      cache = { days: cache.days.filter((d) => d.date < since).concat(fresh).slice(-KEEP), at: res.at || '' };
      A.save(CACHE, cache);
      net.error = '';
    }).catch((e) => {
      if (turn === net.turn) net.error = e.code || 'network';
    }).then(() => {
      if (turn !== net.turn) return;
      net.loading = null;
      redraw();
    });
    return net.loading;
  };

  /* Disegarkan sesekali di belakang, supaya ekspor Excel ikut lengkap. */
  A.store.subscribe(() => {
    if (A.store.status !== 'ok' || !owned().length || Date.now() - net.tried < BACKGROUND) return;
    if (cache.at && Date.now() - Date.parse(cache.at) < BACKGROUND) return;
    H.load();
  });

  function loadIfStale() {
    if (net.loading || navigator.onLine === false) return;
    if (signature() !== net.sig || Date.now() - net.tried > STALE) setTimeout(() => H.load(), 0);
  }

  /* Satu isian riwayat: [id, jenis, kode, nama, jumlah, harga, mata uang,
     modal (atau null), asal harga]. Hari ini dihitung dari daftar aset
     sekarang, supaya sama dengan angka di menu Dana. */
  function todayItems(past) {
    const known = {};
    past.forEach((d) => d.items.forEach((x) => { if (x[8] === 'live' || x[8] === 'carry') known[x[0]] = x; }));
    return owned().map((a) => {
      const v = A.assets.value(a);
      const last = known[a.id];
      if (isMarket(a.kind) && a.symbol && v.source !== 'live' && last && last[2] === a.symbol) {
        const cost = a.avgPrice > 0 ? A.convert(a.qty * a.avgPrice, a.currency || 'IDR', last[6]) : null;
        return [a.id, a.kind, a.symbol, a.name || '', a.qty, last[5], last[6], cost, 'carry'];
      }
      if (v.source === 'none') return null;
      return [a.id, a.kind, a.symbol || '', a.name || '', a.qty, v.price, v.currency, v.source === 'cost' ? v.value : v.cost, v.source];
    }).filter(Boolean);
  }

  H.days = function () {
    const today = A.today();
    const past = cache.days.filter((d) => d.date < today);
    const now = todayItems(cache.days);
    return now.length ? past.concat({ date: today, items: now }) : past;
  };

  const worth = (x) => x[4] * x[5];
  const known = (x) => x[7] !== null && x[7] !== undefined;
  function totalsOf(items) {
    const priced = items.filter(known);
    const cost = A.sum(priced, (x) => x[7]);
    return {
      value: A.cents(A.sum(items, worth)), cost: A.cents(cost), complete: priced.length === items.length,
      gain: priced.length ? A.cents(A.sum(priced, worth) - cost) : null
    };
  }

  /* Naik-turun karena harga saja: membeli, menjual, atau menghapus aset
     tidak dihitung sebagai untung atau rugi. */
  H.priceMove = function (days) {
    let amount = 0;
    let factor = 1;
    for (let i = 1; i < days.length; i++) {
      const before = new Map(days[i - 1].items.map((x) => [x[0], x]));
      const base = A.sum(days[i - 1].items, worth);
      let step = 0;
      days[i].items.forEach((x) => {
        const p = before.get(x[0]);
        if (p && p[2] === x[2] && p[6] === x[6] && p[8] !== 'cost' && x[8] !== 'cost') step += (x[5] - p[5]) * p[4];
      });
      amount += step;
      if (base > 0) factor *= 1 + step / base;
    }
    return { amount: A.cents(amount), pct: (factor - 1) * 100 };
  };

  const number = (n, digits) => new Intl.NumberFormat(A.locale(), { maximumFractionDigits: digits }).format(n);
  const percent = (n) => (n > 0.004 ? '+' : n < -0.004 ? '−' : '') + number(Math.abs(n), 2) + '%';
  const tone = (n) => (n > 0.004 ? 'up' : n < -0.004 ? 'down' : 'flat');
  const arrow = (n) => (n > 0.004 ? '▲ ' : n < -0.004 ? '▼ ' : '');
  const signed = (n, code) => (n > 0 && !A.privacy.hidden ? '+' : '') + A.money(n, code);
  const day = (iso) => A.fmtDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });

  /* Angka sumbu: singkat, dengan desimal secukupnya supaya tidak kembar. */
  function axisText(v, step) {
    const units = A.lang === 'en' ? [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] : [[1e9, ' M'], [1e6, ' jt'], [1e3, ' rb']];
    const unit = units.find((u) => Math.abs(v) >= u[0]) || [1, ''];
    const part = step / unit[0];
    const digits = part >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(part)));
    return number(v / unit[0], digits) + unit[1];
  }

  /* Grafik garis. opt = { dates, series: [{cls, values, area}], label, tip(i) } */
  function lineChart(host, opt) {
    const svg = A.svg;
    const width = Math.max(240, Math.floor((host.clientWidth || 340) - 16));
    const height = opt.height || 180;
    const hidden = A.privacy.hidden;
    const left = hidden ? 6 : 52;
    const top = 8;
    const bottom = 22;
    const plotW = width - left - 8;
    const plotH = height - top - bottom;
    const all = [].concat(...opt.series.map((s) => s.values));
    let lo = Math.min(...all);
    let hi = Math.max(...all);
    const room = (hi - lo) * 0.12 || Math.abs(hi) * 0.05 || 1;
    lo = Math.max(0, lo - room);
    hi += room;
    const raw = (hi - lo) / 3;
    const power = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw) * power;
    lo = Math.floor(lo / step) * step;
    hi = Math.ceil(hi / step) * step;
    const n = opt.dates.length;
    const span = A.daysBetween(opt.dates[0], opt.dates[n - 1]) || 1;
    /* Jarak mendatar mengikuti tanggal, jadi hari yang bolong tetap terlihat. */
    const xs = opt.dates.map((d) => left + (A.daysBetween(opt.dates[0], d) / span) * plotW);
    const y = (v) => top + plotH - ((v - lo) / (hi - lo)) * plotH;
    const root = svg('svg', { class: 'chart line-chart', width: width, height: height, viewBox: '0 0 ' + width + ' ' + height, role: 'img', tabindex: '0', 'aria-label': opt.label });
    for (let i = 0; i <= Math.round((hi - lo) / step); i++) {
      const v = lo + i * step;
      const yy = Math.round(y(v)) + 0.5;
      root.append(svg('line', { x1: left, x2: width - 8, y1: yy, y2: yy, class: 'grid' }));
      if (!hidden) root.append(svg('text', { x: left - 7, y: yy + 3.5, class: 'tick', 'text-anchor': 'end' }, axisText(v, step)));
    }
    const ends = [[0, 'start']];
    const middle = xs.findIndex((x) => x >= left + plotW / 2);
    if (middle > 0 && middle < n - 1 && xs[middle] - left > 70 && width - xs[middle] > 80) ends.push([middle, 'middle']);
    if (n > 1) ends.push([n - 1, 'end']);
    ends.forEach((e) => root.append(svg('text', { x: xs[e[0]], y: height - 6, class: 'tick', 'text-anchor': e[1] }, A.fmtDate(opt.dates[e[0]], { day: 'numeric', month: 'short' }))));
    opt.series.slice().reverse().forEach((s) => {
      const d = s.values.map((v, i) => (i ? 'L' : 'M') + xs[i].toFixed(1) + ' ' + y(v).toFixed(1)).join('');
      if (s.area) root.append(svg('path', { d: d + 'L' + xs[n - 1] + ' ' + (top + plotH) + 'L' + xs[0] + ' ' + (top + plotH) + 'Z', class: 'area' }));
      root.append(svg('path', { d: d, class: 'ln ' + s.cls }));
    });
    const first = opt.series[0].values;
    root.append(svg('circle', { cx: xs[n - 1], cy: y(first[n - 1]), r: 4, class: 'dot' }));
    const tip = el('div', { class: 'chart-tip', hidden: true });
    const cross = svg('line', { y1: top, y2: top + plotH, class: 'cross', visibility: 'hidden' });
    const mark = svg('circle', { r: 5, class: 'dot', visibility: 'hidden' });
    root.append(cross, mark);
    let at = n - 1;
    const show = (i) => {
      at = Math.max(0, Math.min(n - 1, i));
      [cross, mark].forEach((node) => node.setAttribute('visibility', 'visible'));
      cross.setAttribute('x1', xs[at]);
      cross.setAttribute('x2', xs[at]);
      mark.setAttribute('cx', xs[at]);
      mark.setAttribute('cy', y(first[at]));
      tip.replaceChildren(el('div', { class: 'tip-title' }, day(opt.dates[at])), ...opt.tip(at));
      tip.hidden = false;
      const w = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(width - w, xs[at] - w - 14 > 0 ? xs[at] - w - 14 : xs[at] + 10)) + 'px';
    };
    const hide = () => { tip.hidden = true; [cross, mark].forEach((node) => node.setAttribute('visibility', 'hidden')); };
    const point = (e) => {
      const box = root.getBoundingClientRect();
      const x = (e.clientX - box.left) * (width / (box.width || width));
      show(xs.reduce((best, value, i) => (Math.abs(value - x) < Math.abs(xs[best] - x) ? i : best), 0));
    };
    root.addEventListener('pointerdown', point);
    root.addEventListener('pointermove', point);
    root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    root.addEventListener('focus', () => show(at));
    root.addEventListener('blur', hide);
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      show(at + (e.key === 'ArrowLeft' ? -1 : 1));
    });
    host.replaceChildren(root, tip);
  }
  const tipRow = (cls, value, name) => el('div', { class: 'tip-row' }, cls ? el('span', { class: 'key ' + cls }) : null, el('strong', null, value), el('span', null, name));
  const legend = (items) => el('ul', { class: 'legend line-legend' }, items.map((x) => el('li', null, el('span', { class: 'swatch ' + x[0] }), x[1])));

  function spark(values, cls) {
    const w = 56;
    const h = 30;
    const lo = Math.min(...values);
    const span = Math.max(...values) - lo;
    const d = values.map((v, i) => (i ? 'L' : 'M') + (2 + (i / Math.max(1, values.length - 1)) * (w - 4)).toFixed(1) + ' ' + (span ? h - 3 - ((v - lo) / span) * (h - 6) : h / 2).toFixed(1)).join('');
    return A.svg('svg', { class: 'spark ' + cls, width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true' }, values.length > 1 ? A.svg('path', { d: d }) : null);
  }

  /* Satu aset di daftar; dibuka untuk melihat grafik harganya. */
  function trendRow(asset, item, rangeDays, draws) {
    const t = A.t;
    const hidden = A.privacy.hidden;
    let points = rangeDays.map((d) => ({ date: d.date, x: d.items.find((i) => i[0] === asset.id) }))
      .filter((p) => p.x && p.x[2] === item[2] && p.x[6] === item[6]);
    /* Sebelum ada harga pasar yang tercatat hanya harga beli: tidak digambar. */
    if (points.some((p) => p.x[8] !== 'cost')) points = points.filter((p) => p.x[8] !== 'cost');
    const prices = points.map((p) => p.x[5]);
    const change = prices.length > 1 && prices[0] > 0 ? (prices[prices.length - 1] / prices[0] - 1) * 100 : null;
    const lots = A.assets.inLots(asset.kind, asset.symbol);
    const unit = asset.kind === 'saham' ? (lots ? 'lot' : 'saham') : asset.kind === 'emas' ? 'gram' : asset.kind === 'kripto' ? 'koin' : 'unit';
    const name = asset.symbol && isMarket(asset.kind) ? (asset.kind === 'kripto' ? asset.symbol.toUpperCase() : asset.symbol) : asset.name;
    const amount = (hidden ? '•••' : A.assets.fmtNumber(lots ? asset.qty / 100 : asset.qty)) + ' ' + t('asset.unit.' + unit);
    const open = view.open === asset.id;
    const row = el('button', {
      type: 'button', class: 'trend-row', 'aria-expanded': open ? 'true' : 'false', dataset: { asset: asset.id },
      onclick: () => { view.open = open ? '' : asset.id; A.refresh(); }
    },
    el('span', { class: 'bar-icon' }, A.icon(A.assets.iconOf(asset.kind))),
    el('span', { class: 'trend-name' }, el('strong', null, name), el('small', null, amount + (item[8] === 'manual' ? ', ' + t('graph.byYou') : item[8] === 'cost' ? ', ' + t('graph.noPrice') : ''))),
    spark(prices, tone(change || 0)),
    el('span', { class: 'trend-num' }, el('strong', null, A.money(A.cents(worth(item)), item[6])),
      change === null ? null : el('small', { class: tone(change) }, arrow(change) + percent(change))));
    if (!open) return el('li', null, row);

    const detail = el('div', { class: 'trend-detail' });
    const per = t('graph.per', { unit: t('asset.unit.' + (unit === 'lot' ? 'saham' : unit)) });
    if (points.length < 2) {
      detail.append(el('p', { class: 'field-hint' }, t('graph.assetShort')));
    } else {
      const host = el('div', { class: 'line-host' });
      const average = asset.avgPrice > 0 ? A.convert(asset.avgPrice, asset.currency || 'IDR', item[6]) : null;
      const price = (n) => A.assets.fmtPrice(n, item[6]);
      const stat = (label, value) => el('div', null, el('dt', null, label), el('dd', null, value));
      detail.append(el('p', { class: 'field-hint' }, per), host,
        legend([['val', t('graph.price')]].concat(average ? [['cost', t('graph.avgBuy')]] : [])),
        el('dl', { class: 'asset-stats rows' }, stat(t('graph.low'), price(Math.min(...prices))), stat(t('graph.high'), price(Math.max(...prices))),
          average ? stat(t('graph.avgBuy'), hidden ? '•••' : price(average)) : null));
      draws.push(() => lineChart(host, {
        height: 150, label: name + ', ' + per, dates: points.map((p) => p.date),
        series: [{ cls: 'val', values: prices }].concat(average ? [{ cls: 'cost', values: prices.map(() => average) }] : []),
        tip: (i) => [tipRow('val', price(prices[i]), t('graph.price'))]
      }));
    }
    detail.append(el('button', { type: 'button', class: 'btn btn-small btn-secondary', onclick: () => A.assets.open(asset) }, t('graph.edit')));
    return el('li', null, row, detail);
  }

  function statusNotes() {
    const t = A.t;
    if (net.error === 'unknown_action') return el('p', { class: 'notice warn history-note' }, t('graph.oldServer'));
    if (navigator.onLine === false || net.error === 'offline') return el('p', { class: 'notice info history-note' }, t('graph.offline'));
    if (net.error) return el('button', { type: 'button', class: 'notice warn history-note', onclick: () => { H.load(); A.refresh(); } },
      el('span', null, t('graph.error', { error: A.errorText(net.error) })), el('strong', null, t('graph.retry')));
    if (net.loading && !cache.days.length) return el('p', { class: 'field-hint history-note', 'aria-live': 'polite' }, t('graph.loading'));
    return null;
  }

  function renderAssets(root) {
    const t = A.t;
    const today = A.today();
    A.assets.refreshIfStale();
    loadIfStale();
    const days = H.days();
    if (!days.length) {
      const add = el('button', { type: 'button', class: 'btn btn-primary add-first-asset', onclick: () => A.assets.open() }, A.icon('plus'), t('asset.add'));
      return root.replaceChildren(...[pageTabs(), statusNotes(), A.ui.empty('growth', t('graph.emptyTitle'), t('graph.emptyText'), add)].filter(Boolean));
    }

    const main = A.mainCurrency();
    const present = A.CODES.filter((c) => days.some((d) => d.items.some((x) => x[6] === c)));
    const latest = days[days.length - 1];
    const codes = present.includes(main) ? [main].concat(present.filter((c) => c !== main)) : present;
    const code = codes.includes(view.assetCurrency) ? view.assetCurrency : codes[0];
    const inCode = days.map((d) => ({ date: d.date, items: d.items.filter((x) => x[6] === code) })).filter((d) => d.items.length);
    const kinds = A.assetKinds([].concat(...inCode.map((d) => d.items.map((x) => x[1])))).filter((k) => inCode.some((d) => d.items.some((x) => x[1] === k)));
    const kind = kinds.includes(view.kind) ? view.kind : '';
    const filtered = inCode.map((d) => ({ date: d.date, items: d.items.filter((x) => !kind || x[1] === kind) })).filter((d) => d.items.length);

    const span = RANGES.find((r) => r[0] === view.range) || RANGES[2];
    const start = span[1] ? A.addDays(today, -span[1]) : '';
    let range = filtered.filter((d) => d.date >= start);
    if (range.length < 2) range = filtered.slice(-2);
    const totals = range.map((d) => totalsOf(d.items));
    const now = totals[totals.length - 1];
    /* Aset yang sudah habis dijual: angka terakhirnya diberi tanggal. */
    const asOf = range[range.length - 1].date;
    const title = kind ? t('graph.kindValue', { kind: A.assetKindName(kind) }) : t('graph.value');
    const head = [
      el('div', { class: 'asset-top' }, el('span', { class: 'muted' }, asOf === today ? title : title + ', ' + day(asOf)), A.eyeButton()),
      el('p', { class: 'asset-value' }, A.money(now.value, code)),
      A.mainNote ? A.mainNote(now.value, code) : null
    ];
    const stats = el('dl', { class: 'asset-stats' },
      el('div', null, el('dt', null, t('graph.paid')), el('dd', null, now.gain === null ? '–' : A.money(now.cost, code))),
      el('div', null, el('dt', null, t('graph.gain')), now.gain === null ? el('dd', null, '–')
        : el('dd', { class: A.privacy.hidden ? null : tone(now.gain) }, signed(now.gain, code), now.cost ? el('small', null, percent((now.gain / now.cost) * 100)) : null)));
    const draws = [];
    let card;
    if (filtered.length < 2) {
      card = el('div', { class: 'card asset-now' }, head,
        el('div', { class: 'first-day' }, A.icon('growth'), el('strong', null, t(asOf === today ? 'graph.firstTitle' : 'graph.shortTitle')), el('p', null, t('graph.firstText'))),
        stats);
    } else {
      const move = H.priceMove(range);
      const since = range[0].date > A.addDays(start || today, 1) || !start;
      const rangeText = since ? t('graph.since', { date: day(range[0].date) }) : t('graph.range.' + span[0]);
      const complete = totals.every((x) => x.complete);
      const host = el('div', { class: 'line-host' });
      const dates = range.map((d) => d.date);
      const values = totals.map((x) => x.value);
      card = el('div', { class: 'card asset-now' }, head,
        el('p', { class: 'asset-move ' + (A.privacy.hidden ? '' : tone(move.pct)) }, (A.privacy.hidden ? '' : arrow(move.pct)) + signed(move.amount, code) + ' (' + percent(move.pct) + ')',
          el('span', null, ' ' + t('graph.fromPrice', { range: rangeText }))),
        el('div', { class: 'range-chips', role: 'radiogroup', 'aria-label': t('graph.rangeLabel') }, RANGES.map((r) => el('button', {
          type: 'button', role: 'radio', 'aria-checked': r[0] === span[0] ? 'true' : 'false', class: r[0] === span[0] ? 'on' : '', dataset: { range: r[0] },
          onclick: () => { view.range = r[0]; A.refresh(); }
        }, t('graph.chip.' + r[0])))),
        host,
        legend([['val', t('graph.legendValue')]].concat(complete ? [['cost', t('graph.legendPaid')]] : [])),
        complete ? null : el('p', { class: 'field-hint' }, t('graph.noPaid')),
        stats,
        tableToggle('assets', () => A.charts.table([t('charts.date'), t('graph.legendValue'), t('graph.legendPaid')],
          range.map((d, i) => [day(d.date), A.money(values[i], code), totals[i].complete ? A.money(totals[i].cost, code) : '–']))));
      draws.push(() => lineChart(host, {
        label: title, dates: dates,
        series: [{ cls: 'val', values: values, area: true }].concat(complete ? [{ cls: 'cost', values: totals.map((x) => x.cost) }] : []),
        tip: (i) => [tipRow('val', A.money(values[i], code), t('graph.legendValue')),
          complete ? tipRow('cost', A.money(totals[i].cost, code), t('graph.legendPaid')) : null,
          totals[i].gain === null ? null : tipRow('', signed(totals[i].gain, code), t('graph.tipGain'))].filter(Boolean)
      }));
    }

    const chips = kinds.length > 1 ? el('div', { class: 'chip-scroll kind-chips', role: 'radiogroup', 'aria-label': t('asset.kindLabel') }, [''].concat(kinds).map((k) => el('button', {
      type: 'button', role: 'radio', class: 'chip' + (k === kind ? ' on' : ''), 'aria-checked': k === kind ? 'true' : 'false', dataset: { kind: k },
      onclick: () => { view.kind = k; view.open = ''; A.refresh(); }
    }, k ? A.assetKindName(k) : t('acc.all')))) : null;

    /* Daftar hanya memuat aset yang masih dimiliki. */
    const current = latest.date === today ? latest.items.filter((x) => x[6] === code && (!kind || x[1] === kind)) : [];
    const rows = current.slice().sort((a, b) => worth(b) - worth(a))
      .map((x) => ({ item: x, asset: owned().find((a) => a.id === x[0]) })).filter((r) => r.asset)
      .map((r) => trendRow(r.asset, r.item, range, draws));
    const list = rows.length ? A.section(t('graph.perAsset'), null, el('ul', { class: 'list trend-list' }, rows),
      el('p', { class: 'field-hint' }, t('graph.hint'))) : null;

    root.replaceChildren(...[pageTabs(), statusNotes(), currencyChips(codes, code, 'assetCurrency'), chips,
      ...A.columns([card, A.assets.priceBar()], [list])].filter(Boolean));
    draws.forEach((draw) => draw());
  }

  A.pages.grafik = {
    render: function (root) {
      if (A.prefs.chartTab === 'aset') return renderAssets(root);
      const t = A.t;
      const data = A.store.data;
      const today = A.today();
      const state = A.currentPeriod();
      const range = A.insights.range(state.period, today, state.custom);
      const main = A.mainCurrency();
      const codes = [main].concat(A.CODES.filter((c) => c !== main && data.transactions.some((x) => A.currencyOf(x) === c)));
      const code = codes.includes(view.currency) ? view.currency : main;
      const transactions = A.insights.inCurrency(data.transactions, code);
      const money = (n) => A.money(n, code);
      const summary = A.insights.summarize(transactions, range);
      const settings = data.settings;

      /* Anggaran berlaku per bulan, jadi donat hanya membandingkannya bila yang dilihat bulan ini. */
      const budgets = state.period === 'month' ? A.insights.budgetStatus(data, today, code) : [];

      const categoryContent = summary.categories.length
        ? [
          el('p', { class: 'muted' }, t('charts.total', { amount: money(summary.expense) }) + ', ' + A.rangeLabel(range)),
          A.charts.categoryDonut(summary.categories, settings, code, (id) => A.showHistory({ category: id, currency: codes.length > 1 ? code : '', from: range.start, to: range.end }), budgets)
        ]
        : [el('p', { class: 'muted' }, t('charts.empty'))];

      const span = A.daysBetween(range.start, range.end < today ? range.end : today);
      const mode = view.mode || (span > 62 ? 'monthly' : 'daily');
      let buckets;
      if (mode === 'daily') {
        buckets = A.insights.dailySeries(transactions, range, today);
      } else {
        const end = range.end < today ? range.end : today;
        const months = Math.round(A.daysBetween(range.start, end) / 30) + 1;
        buckets = A.insights.monthSeries(transactions, end, Math.max(6, Math.min(12, months)));
      }
      const labelOf = (b) => (mode === 'daily'
        ? { label: A.fmtDate(b.start, buckets.length <= 8 && (b === buckets[0] || b.start.endsWith('-01')) ? { day: 'numeric', month: 'short' } : { day: 'numeric' }), long: A.fmtDate(b.start, { weekday: 'short', day: 'numeric', month: 'short' }) }
        : { label: A.fmtDate(b.start, { month: 'short' }), long: A.fmtDate(b.start, { month: 'long', year: 'numeric' }) });
      const metricName = t(view.metric === 'expense' ? 'home.expense' : 'home.income');
      const trendSeries = [{ name: metricName, cls: view.metric }];
      const trendHost = el('div', { class: 'chart-host' });
      const padded = mode === 'daily' && buckets[0].start < range.start;
      const trendControls = el('div', { class: 'chart-controls' },
        A.ui.segmented([{ value: 'daily', label: t('charts.daily') }, { value: 'monthly', label: t('charts.monthly') }], mode, (v) => { view.mode = v; A.refresh(); }),
        A.ui.segmented([{ value: 'expense', label: t('home.expense') }, { value: 'income', label: t('home.income') }], view.metric, (v) => { view.metric = v; A.refresh(); }));

      const compare = A.insights.monthSeries(transactions, range.end < today ? range.end : today, 6);
      const compareSeries = [{ name: t('home.income'), cls: 'income' }, { name: t('home.expense'), cls: 'expense' }];
      const compareHost = el('div', { class: 'chart-host' });

      const chartKeys = [
        { key: 'cat', name: t('charts.byCategory'), node: A.section(t('charts.byCategory'), null, categoryContent) },
        { key: 'budget', name: t('budget.title', { month: A.fmtDate(A.startOfMonth(A.today()), { month: 'long' }) }), node: A.budgetSection(code) },
        { key: 'trend', name: t('charts.trend'), node:
        A.section(t('charts.trend'), null, trendControls, padded ? el('p', { class: 'muted' }, t('charts.padded')) : null, trendHost,
          tableToggle('trend', () => A.charts.table([t(mode === 'daily' ? 'charts.date' : 'charts.month'), metricName],
            buckets.map((b) => [labelOf(b).long, money(b[view.metric])])))) },
        { key: 'compare', name: t('charts.compare'), node:
        A.section(t('charts.compare'), null, A.charts.legend(compareSeries), compareHost,
          tableToggle('compare', () => A.charts.table([t('charts.month'), t('home.income'), t('home.expense')],
            compare.map((b) => [A.fmtDate(b.start, { month: 'short', year: 'numeric' }), money(b.income), money(b.expense)])))) },
        { key: 'avg', name: t('charts.avg'), node: averageCard(transactions, today, code) }
      ].filter((x) => x.node);
      const ordered = A.order.sort(chartKeys, A.order.get('kinds'), (x) => 'chart-' + x.key);
      const keepKinds = () => A.order.get('kinds').filter((id) => id.indexOf('chart-') !== 0);
      const sortBar = ordered.length > 1 ? A.order.button(() => {
        A.order.open([{ key: 'charts', title: t('sort.sections'), items: ordered.map((x) => ({ id: x.key, name: x.name, icon: 'growth' })) }],
          (result) => A.order.save({ kinds: keepKinds().concat((result.charts || ordered.map((x) => x.key)).map((k) => 'chart-' + k)) }),
          A.order.get('kinds').some((id) => id.indexOf('chart-') === 0) ? () => A.order.save({ kinds: keepKinds() }) : null);
      }) : null;

      root.replaceChildren(...[
        pageTabs(),
        ...A.columns([
          A.periodBar(() => { view.mode = ''; A.refresh(); }),
          toolbar(currencyChips(codes, code), sortBar),
          ...ordered.slice(0, Math.ceil(ordered.length / 2)).map((x) => x.node)
        ], ordered.slice(Math.ceil(ordered.length / 2)).map((x) => x.node))
      ].filter(Boolean));

      A.charts.columns(trendHost, {
        label: t('charts.trend'), series: trendSeries, currency: code,
        buckets: buckets.map((b) => Object.assign(labelOf(b), { values: [b[view.metric]] }))
      });
      A.charts.columns(compareHost, {
        label: t('charts.compare'), series: compareSeries, currency: code,
        buckets: compare.map((b) => ({ label: A.fmtDate(b.start, { month: 'short' }), long: A.fmtDate(b.start, { month: 'long', year: 'numeric' }), values: [b.income, b.expense] }))
      });
    }
  };
})();
