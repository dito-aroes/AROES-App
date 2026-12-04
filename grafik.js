/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : grafik.js
 * Fungsi : Grafik batang kategori, grafik kolom (tren dan
 *          perbandingan), dan tabel pendampingnya. Tanpa library luar.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const svg = A.svg;
  const G = (A.charts = {});

  /* Batang mendatar berperingkat: satu warna, nilai di tiap baris. */
  G.categoryBars = function (categories, settings, currency, onSelect) {
    const max = categories.reduce((m, c) => Math.max(m, c.amount), 0) || 1;
    return el('ul', { class: 'bars' }, categories.map((c) => {
      const info = A.categoryInfo(c.id, 'pengeluaran', settings);
      const fill = el('span', { class: 'bar-fill' });
      fill.style.width = Math.max(2, (c.amount / max) * 100) + '%';
      const content = [
        el('span', { class: 'bar-icon' }, A.icon(info.icon)),
        el('span', { class: 'bar-main' },
          el('span', { class: 'bar-line' }, el('span', { class: 'bar-name' }, info.name), el('span', { class: 'bar-value' }, A.money(c.amount, currency))),
          el('span', { class: 'bar-line' }, el('span', { class: 'bar-track' }, fill), el('span', { class: 'bar-share' }, Math.round(c.share * 100) + '%')))
      ];
      return el('li', null, onSelect
        ? el('button', { type: 'button', class: 'bar-row', onclick: () => onSelect(c.id) }, content)
        : el('div', { class: 'bar-row' }, content));
    }));
  };

  function niceMax(value) {
    if (value <= 0) return { max: 3, step: 1 };
    const raw = value / 3;
    const power = Math.pow(10, Math.floor(Math.log10(raw)));
    const unit = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw) * power;
    return { max: unit * Math.ceil(value / unit), step: unit };
  }

  function columnPath(x, y, w, h) {
    const r = Math.min(4, w / 2, h);
    return 'M' + x + ' ' + (y + h) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y +
      'H' + (x + w - r) + 'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) + 'V' + (y + h) + 'Z';
  }

  /*
   * options = { buckets: [{label, long, values: []}], series: [{name, cls}], label, currency }
   * Dipanggil setelah wadah terpasang di halaman agar lebarnya terbaca.
   */
  G.columns = function (host, options) {
    const width = Math.max(260, Math.floor(host.clientWidth || 340));
    const height = 190;
    const left = A.privacy.hidden ? 8 : 46;
    const top = 10;
    const bottom = 24;
    const plotW = width - left - 4;
    const plotH = height - top - bottom;
    const peak = Math.max(0, ...options.buckets.map((b) => Math.max(...b.values)));
    const scale = niceMax(peak);
    const y = (v) => top + plotH - (v / scale.max) * plotH;

    const root = svg('svg', { class: 'chart', width: width, height: height, viewBox: '0 0 ' + width + ' ' + height, role: 'group', 'aria-label': options.label });
    for (let v = 0; v <= scale.max + scale.step / 2; v += scale.step) {
      const yy = Math.round(y(v)) + 0.5;
      root.append(svg('line', { x1: left, x2: width - 4, y1: yy, y2: yy, class: v === 0 ? 'axis' : 'grid' }));
      if (!A.privacy.hidden) root.append(svg('text', { x: left - 7, y: yy + 3.5, class: 'tick', 'text-anchor': 'end' }, A.fmtShort(v)));
    }

    const n = options.buckets.length;
    const slot = plotW / n;
    const k = options.series.length;
    const gap = 2;
    const barW = Math.max(2, Math.min(24, (slot * 0.72 - gap * (k - 1)) / k));
    const every = Math.max(1, Math.ceil(n / Math.floor(plotW / 40)));
    const tip = el('div', { class: 'chart-tip', hidden: true });
    let active = null;

    const hide = () => {
      tip.hidden = true;
      if (active) active.classList.remove('active');
      active = null;
    };
    const showTip = (group, bucket, centre) => {
      if (active && active !== group) active.classList.remove('active');
      active = group;
      group.classList.add('active');
      tip.replaceChildren(
        el('div', { class: 'tip-title' }, bucket.long),
        ...options.series.map((s, i) => el('div', { class: 'tip-row' },
          el('span', { class: 'key ' + s.cls }), el('strong', null, A.money(bucket.values[i], options.currency)), el('span', null, s.name))));
      tip.hidden = false;
      const w = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(width - w, centre - w / 2)) + 'px';
    };

    options.buckets.forEach((bucket, index) => {
      const centre = left + slot * index + slot / 2;
      const total = barW * k + gap * (k - 1);
      const group = svg('g', { class: 'col', tabindex: '0', role: 'img',
        'aria-label': bucket.long + ': ' + options.series.map((s, i) => s.name + ' ' + A.money(bucket.values[i], options.currency)).join(', ') });
      bucket.values.forEach((v, i) => {
        if (v <= 0) return;
        const h = Math.max(2, (v / scale.max) * plotH);
        group.append(svg('path', { d: columnPath(centre - total / 2 + i * (barW + gap), top + plotH - h, barW, h), class: 'mark ' + options.series[i].cls }));
      });
      const hit = svg('rect', { x: left + slot * index, y: top, width: slot, height: plotH, class: 'hit' });
      group.append(hit);
      group.addEventListener('pointerenter', () => showTip(group, bucket, centre));
      group.addEventListener('pointerdown', () => showTip(group, bucket, centre));
      group.addEventListener('focus', () => showTip(group, bucket, centre));
      group.addEventListener('blur', hide);
      root.append(group);
      if ((n - 1 - index) % every === 0) {
        root.append(svg('text', { x: centre, y: height - 8, class: 'tick', 'text-anchor': 'middle' }, bucket.label));
      }
    });
    root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    host.replaceChildren(root, tip);
  };

  G.legend = (series) => el('ul', { class: 'legend' }, series.map((s) => el('li', null, el('span', { class: 'swatch ' + s.cls }), s.name)));

  G.table = function (headers, rows) {
    return el('div', { class: 'table-wrap' }, el('table', null,
      el('thead', null, el('tr', null, headers.map((h) => el('th', { scope: 'col' }, h)))),
      el('tbody', null, rows.map((r) => el('tr', null, r.map((cell, i) => el(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : null, cell)))))));
  };
})();
