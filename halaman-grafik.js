/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-grafik.js
 * Fungsi : Rata-rata pengeluaran per bulan, grafik pengeluaran per
 *          kategori, tren harian/bulanan, dan perbandingan pemasukan
 *          vs pengeluaran.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const view = { mode: '', metric: 'expense', tables: {} };

  function tableToggle(key, build) {
    const t = A.t;
    const holder = el('div');
    const button = A.linkButton('', () => { view.tables[key] = !view.tables[key]; draw(); });
    const draw = () => {
      button.textContent = t(view.tables[key] ? 'charts.hideTable' : 'charts.table');
      holder.replaceChildren(button, view.tables[key] ? build() : '');
    };
    draw();
    return holder;
  }

  /* Tidak mengikuti filter periode: selalu dihitung dari bulan-bulan penuh. */
  function averageCard(data, today) {
    const t = A.t;
    const info = A.insights.monthlyAverage(data.transactions, today, 6);
    const month = (m) => A.fmtDate(m.start, { month: 'long', year: 'numeric' });
    const now = el('div', { class: 'insight' }, el('dt', null, t('charts.avgThis')), el('dd', null, A.money(info.current)));
    if (info.average === null) {
      return A.section(t('charts.avg'), null, el('div', { class: 'card avg' },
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
      el('dd', null, A.money(m.expense), el('small', null, month(m))));
    return A.section(t('charts.avg'), null, el('div', { class: 'card avg' },
      el('div', { class: 'avg-body' },
        el('p', { class: 'avg-value' }, A.money(info.average)),
        el('p', { class: 'field-hint' }, basis),
        el('div', { class: 'avg-now' },
          el('span', null, t('charts.avgThis')), el('strong', null, A.money(info.current))),
        el('div', { class: 'meter', role: 'img', 'aria-label': t('charts.avgShare', { pct: percent }) }, fill),
        el('p', { class: 'field-hint' }, t('charts.avgShare', { pct: percent }) + '. ' + t(info.ratio > 1 ? 'charts.avgOver' : 'charts.avgUnder', { amount: A.money(gap) }))),
      info.months.length > 1 ? el('dl', null, extreme(t('charts.avgHigh'), info.highest), extreme(t('charts.avgLow'), info.lowest)) : null));
  }

  A.pages.grafik = {
    render: function (root) {
      const t = A.t;
      const data = A.store.data;
      const today = A.today();
      const state = A.currentPeriod();
      const range = A.insights.range(state.period, today, state.custom);
      const summary = A.insights.summarize(data.transactions, range);
      const settings = data.settings;
      const name = (id) => A.categoryInfo(id, 'pengeluaran', settings).name;

      const categoryContent = summary.categories.length
        ? [
          el('p', { class: 'muted' }, t('charts.total', { amount: A.money(summary.expense) }) + ', ' + A.rangeLabel(range)),
          A.charts.categoryBars(summary.categories, settings, (id) => A.showHistory({ category: id, from: range.start, to: range.end })),
          tableToggle('category', () => A.charts.table([t('charts.category'), t('charts.amount'), t('charts.share')],
            summary.categories.map((c) => [name(c.id), A.money(c.amount), Math.round(c.share * 100) + '%'])))
        ]
        : [el('p', { class: 'muted' }, t('charts.empty'))];

      const span = A.daysBetween(range.start, range.end < today ? range.end : today);
      const mode = view.mode || (span > 62 ? 'monthly' : 'daily');
      let buckets;
      if (mode === 'daily') {
        buckets = A.insights.dailySeries(data.transactions, range, today);
      } else {
        const end = range.end < today ? range.end : today;
        const months = Math.round(A.daysBetween(range.start, end) / 30) + 1;
        buckets = A.insights.monthSeries(data.transactions, end, Math.max(6, Math.min(12, months)));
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

      const compare = A.insights.monthSeries(data.transactions, range.end < today ? range.end : today, 6);
      const compareSeries = [{ name: t('home.income'), cls: 'income' }, { name: t('home.expense'), cls: 'expense' }];
      const compareHost = el('div', { class: 'chart-host' });

      root.replaceChildren(
        averageCard(data, today),
        A.periodBar(() => { view.mode = ''; A.refresh(); }),
        A.section(t('charts.byCategory'), null, categoryContent),
        A.section(t('charts.trend'), null, trendControls, padded ? el('p', { class: 'muted' }, t('charts.padded')) : null, trendHost,
          tableToggle('trend', () => A.charts.table([t(mode === 'daily' ? 'charts.date' : 'charts.month'), metricName],
            buckets.map((b) => [labelOf(b).long, A.money(b[view.metric])])))),
        A.section(t('charts.compare'), null, A.charts.legend(compareSeries), compareHost,
          tableToggle('compare', () => A.charts.table([t('charts.month'), t('home.income'), t('home.expense')],
            compare.map((b) => [A.fmtDate(b.start, { month: 'short', year: 'numeric' }), A.money(b.income), A.money(b.expense)])))));

      A.charts.columns(trendHost, {
        label: t('charts.trend'), series: trendSeries,
        buckets: buckets.map((b) => Object.assign(labelOf(b), { values: [b[view.metric]] }))
      });
      A.charts.columns(compareHost, {
        label: t('charts.compare'), series: compareSeries,
        buckets: compare.map((b) => ({ label: A.fmtDate(b.start, { month: 'short' }), long: A.fmtDate(b.start, { month: 'long', year: 'numeric' }), values: [b.income, b.expense] }))
      });
    }
  };
})();
