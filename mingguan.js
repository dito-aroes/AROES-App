/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : mingguan.js
 * Fungsi : Layar ringkasan mingguan. Server (Mingguan.gs) hanya mengirim
 *          kode aturan dan angka; kalimatnya disusun di sini, jadi nominal
 *          ikut sensor.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const W = (A.weekly = {});

  const ICON = { urgent: 'bell', watch: 'bell', tidy: 'navList', praise: 'check', goal: 'shield' };
  const AREA = { bud: 'budget', spend: 'spend', rem: 'rem', hab: 'habit', flow: 'flow', invite: 'habit' };

  W.list = () => A.store.data.weekly || [];
  W.find = (key) => W.list().find((w) => w.key === key);

  const day = (date) => A.fmtDate(date, { day: 'numeric', month: 'short' });
  W.range = (week) => day(week.from) + ' - ' + day(week.to);

  /* Angka dalam kartu diubah menjadi teks siap tampil. */
  function words(card, week) {
    const p = Object.assign({}, card.p);
    const code = p.code || week.currency;
    ['amount', 'over', 'perDay', 'left', 'behind', 'perWeek', 'perMonth', 'remain'].forEach((k) => {
      if (typeof p[k] === 'number' && !(k === 'left' && card.r.indexOf('bud') === 0)) p[k] = A.money(Math.abs(p[k]), code);
    });
    if (card.r.indexOf('bud') === 0 && p.id) p.name = A.budgetInfo(p.id).name;
    if (card.r === 'spend_up' || card.r === 'spend_big') p.name = A.categoryInfo(p.id, 'pengeluaran', A.store.data.settings).name;
    if (card.r.indexOf('goal') === 0) p.name = A.onboard.goalName(p);
    if (p.due) p.due = A.fmtDate(p.due + '-01', { month: 'long', year: 'numeric' });
    return p;
  }

  W.describe = function (card, week) {
    const t = A.t;
    const p = words(card, week);
    const goal = card.r.indexOf('goal') === 0;
    const area = AREA[card.r.split('_')[0]] || 'habit';
    let key = 'wk.' + card.r;
    if (card.r === 'flow_safe') key += card.p.left < 0 ? '_short' : '';
    let go = null;
    if (goal) go = ['wk.go.goal', () => A.onboard.goals()];
    else if (area === 'budget') go = ['wk.go.budget', () => A.showBudgets()];
    else if (area === 'rem') go = ['wk.go.rem', () => A.go('pengingat')];
    else if (card.r === 'hab_stale') go = ['wk.go.sync', () => A.openSyncList()];
    else if (area === 'habit') go = ['wk.go.history', () => A.go('riwayat')];
    else if (area === 'spend') go = ['wk.go.chart', () => A.go('grafik')];
    else if (card.r === 'flow_safe') go = ['wk.go.safe', () => A.openSafeSheet()];
    else go = ['wk.go.funds', () => A.go('dana')];
    const title = goal ? p.name : card.r === 'bud_over' || card.r === 'bud_near' ? p.name : card.r === 'flow_card' ? p.name : t('wk.area.' + area);
    return {
      title: title, tone: card.tone,
      tag: goal && card.p.pct !== undefined ? card.p.pct + '%' : t('wk.tone.' + card.tone),
      text: t(key + '.' + (card.v || 0), p),
      icon: goal ? A.onboard.goalIcon(card.p.kind) : ICON[card.tone], link: t(go[0]), go: go[1]
    };
  };

  W.headline = (week) => A.t(week.quiet ? 'wk.head.quiet' : week.score >= 85 ? 'wk.head.great' : week.score >= 70 ? 'wk.head.good' : week.score >= 50 ? 'wk.head.fair' : 'wk.head.hard');

  function delta(week) {
    if (week.quiet) return A.t('wk.quietSub');
    if (week.prevScore === null || week.prevScore === undefined) return A.t('wk.first');
    const diff = week.score - week.prevScore;
    return diff ? A.t(diff > 0 ? 'wk.up' : 'wk.down', { n: Math.abs(diff) }) : A.t('wk.same');
  }

  function content(week, close) {
    const t = A.t;
    const ring = week.score === null ? null : el('span', { class: 'wk-ring', role: 'img', 'aria-label': t('wk.score', { n: week.score }) }, el('span', null, String(week.score)));
    if (ring) ring.style.setProperty('--score', week.score + '%');
    const change = week.prevSpend > 0 ? Math.round((week.spend - week.prevSpend) / week.prevSpend * 100) : null;
    const stat = (value, label, cls) => el('div', null, el('b', { class: cls || null }, value), el('small', null, label));
    const top = Math.max(...week.daily, 0);
    const bars = el('div', { class: 'wk-bars' }, week.daily.map((amount, i) => {
      const date = A.addDays(week.from, i);
      const bar = el('i', { class: top && amount === top ? 'peak' : null });
      bar.style.height = (top ? Math.max(4, Math.round(amount / top * 44)) : 4) + 'px';
      return el('div', { role: 'img', 'aria-label': day(date) + ': ' + A.money(amount, week.currency) }, bar, el('small', null, A.fmtDate(date, { weekday: 'narrow' })));
    }));
    const card = (c) => {
      const d = W.describe(c, week);
      return el('article', { class: 'wk-card ' + d.tone, dataset: { rule: c.r } },
        el('span', { class: 'wk-ci' }, A.icon(d.icon)),
        el('div', null,
          el('div', { class: 'wk-line' }, el('h3', null, d.title), el('span', { class: 'wk-tag' }, d.tag)),
          el('p', null, d.text),
          el('button', { type: 'button', class: 'text-btn wk-go', onclick: () => { close(); d.go(); } }, d.link + ' ›')));
    };
    return [
      el('div', { class: 'ob-hero wk-hero' },
        A.svg('svg', { viewBox: '0 0 353 120', preserveAspectRatio: 'none', class: 'ob-waves', 'aria-hidden': 'true' },
          A.svg('path', { d: 'M0 84C60 52 100 112 176 82S300 44 353 70V120H0Z', class: 'w1' }),
          A.svg('path', { d: 'M0 98C70 74 120 122 196 98S310 70 353 92V120H0Z', class: 'w2' })),
        ring || el('span', { class: 'ob-badge' }, A.icon('navList')),
        el('div', null, el('h3', null, W.headline(week)), el('p', null, delta(week)))),
      el('div', { class: 'wk-stats' },
        stat(String(week.count), t('wk.count')),
        stat(week.days + '/7', t('wk.days')),
        stat(change === null ? '-' : (change > 0 ? '+' : change < 0 ? '−' : '') + Math.abs(change) + '%', t('wk.spend'), change === null ? '' : change > 0 ? 'bad' : 'good')),
      bars,
      ...week.cards.map(card),
      week.goal ? card(week.goal) : null,
      el('p', { class: 'footnote wk-foot' }, t('wk.foot'))
    ].filter(Boolean);
  }

  W.open = function (key) {
    const week = W.find(key) || W.list()[0];
    if (!week) return A.ui.toast(A.t('wk.gone'), 'info');
    A.inbox.readRef('week', week.key);
    let sheet = null;
    const body = el('div', { class: 'wk-body' });
    const draw = () => body.replaceChildren(...content(week, () => sheet.close()));
    document.addEventListener('arus-privacy', draw);
    draw();
    sheet = A.ui.sheet({
      title: W.range(week), className: 'sheet-form sheet-week', headExtra: A.eyeButton(), body: [body],
      onClose: () => document.removeEventListener('arus-privacy', draw)
    });
  };
})();
