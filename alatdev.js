/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : alatdev.js
 * Fungsi : Alat di Mode Developer: simulasi tanggal, cek server, antrean
 *          belum terkirim, pemakaian penyimpanan, dan paksa perbarui.
 * Aturan : tidak ada alat di sini yang menghapus data.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const S = A.store;
  const el = A.el;
  const t = (key, vars) => A.t(key, vars);
  const T = (A.devTools = {});

  const table = (rows) => el('dl', { class: 'dev-info' }, rows.map((r) => [el('dt', null, r[0]), el('dd', null, r[1])]));
  const hint = (key) => el('p', { class: 'field-hint' }, t(key));
  const button = (cls, label, onClick, icon) => el('button', { type: 'button', class: 'btn btn-secondary btn-block ' + cls, onclick: onClick }, icon ? A.icon(icon) : null, label);
  const fold = (name, title, open, ...kids) => el('details', { class: 'dev-tool dev-fold dev-tool-' + name, open: open },
    el('summary', null, el('h3', null, title), A.icon('chevron')), el('div', { class: 'dev-fold-body' }, kids));
  const when = (time) => (time ? new Date(time).toLocaleString(A.locale(), { dateStyle: 'medium', timeStyle: 'short' }) : '-');
  const size = (bytes) => (bytes < 1024 ? bytes + ' B' : bytes < 1048576 ? (bytes / 1024).toFixed(1) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB');

  /* ---------- Simulasi tanggal (hanya Mode Demo) ---------- */
  T.shiftDate = function (iso) {
    if (!A.isDemo) return false;
    A.save(A.SIM_KEY, iso && A.isDate(iso) ? iso : null);
    location.reload();
    return true;
  };
  function dates() {
    if (!A.isDemo) return fold('date', t('dev.dateGroup'), false, hint('dev.dateNeedDemo'));
    const input = el('input', { type: 'date', class: 'dev-date', value: A.today() });
    const plus = (days) => { const d = new Date(); d.setDate(d.getDate() + days); T.shiftDate(A.today(d)); };
    return fold('date', t('dev.dateGroup'), !!A.simDate,
      A.simDate ? el('p', { class: 'dev-verdict warn dev-date-active' }, t('dev.dateActive', { date: A.fmtDate(A.simDate) })) : null,
      hint('dev.dateHint'),
      A.ui.field(t('dev.dateField'), input),
      button('dev-date-set', t('dev.dateSet'), () => T.shiftDate(input.value)),
      el('div', { class: 'two-cols' }, button('dev-date-week', t('dev.dateWeek'), () => plus(7)), button('dev-date-month', t('dev.dateMonth'), () => plus(30))),
      A.simDate ? button('dev-date-reset', t('dev.dateReset'), () => T.shiftDate('')) : null);
  }

  /* ---------- Cek kesehatan server ---------- */
  function health() {
    const out = el('div', { class: 'dev-health', role: 'status' });
    const run = button('dev-check', t('dev.check'), async () => {
      run.disabled = true;
      out.replaceChildren(el('p', { class: 'loading-line' }, el('span', { class: 'spinner' }), t('dev.checking')));
      const from = performance.now();
      let version = '';
      let failure = '';
      try { version = (await A.api('ping')).version || ''; } catch (e) { failure = A.errorText(e.code); }
      const ms = Math.round(performance.now() - from);
      const old = !!version && A.serverTooOld(version, A.SERVER_LATEST);
      const verdict = failure ? 'bad' : old || ms > 6000 ? 'warn' : 'good';
      out.replaceChildren(
        el('p', { class: 'dev-verdict ' + verdict }, failure || t(old ? 'dev.healthOld' : ms > 6000 ? 'dev.healthSlow' : 'dev.healthGood')),
        table([
          [t('dev.ms'), failure ? '-' : ms + ' ms' + (A.isDemo ? ' (demo)' : '')],
          [t('dev.serverVersion'), version ? version + ' / ' + t('dev.latest', { v: A.SERVER_LATEST }) : '-'],
          [t('dev.lastSync'), when(S.lastSync)],
          [t('dev.waiting'), String(S.outbox.length)],
          [t('dev.internet'), t(navigator.onLine === false ? 'dev.offline' : 'dev.online')]
        ]));
      run.disabled = false;
    });
    return fold('health', t('dev.healthGroup'), false, run, out);
  }

  /* ---------- Antrean belum terkirim ---------- */
  const KINDS = { tx: 'dev.kindTx', rem: 'dev.kindRem', asset: 'dev.kindAsset', settings: 'dev.kindSettings' };
  const ACTIONS = [[/Add$/, 'dev.actAdd'], [/(Update|Edit)$/, 'dev.actEdit'], [/(Delete|Remove)$/, 'dev.actDelete']];
  function describe(op) {
    const type = String(op.type);
    const kind = Object.keys(KINDS).find((k) => type.startsWith(k));
    const action = ACTIONS.find((a) => a[0].test(type));
    const item = op.tx || op.reminder || op.asset || {};
    return {
      title: [kind ? t(KINDS[kind]) : type, action ? t(action[1]) : ''].filter(Boolean).join(', '),
      detail: [item.merchant || item.title || item.name || item.note || '', item.date || item.dueDate || '', type].filter(Boolean).join(' | ')
    };
  }
  function queue() {
    const holder = el('div', { class: 'dev-queue-box' });
    let box = null;
    const paint = () => {
      if (box) box.querySelector('h3').textContent = t('dev.queueGroup', { n: S.outbox.length });
      const list = S.outbox.slice(0, 50).map(describe);
      holder.replaceChildren(...[
        list.length ? el('ul', { class: 'dev-log dev-queue' }, list.map((x) => el('li', null, el('b', null, x.title), el('span', null, x.detail))))
          : el('p', { class: 'muted dev-queue-empty' }, t('dev.queueEmpty')),
        S.outbox.length > 50 ? el('p', { class: 'field-hint' }, t('dev.queueMore', { n: S.outbox.length - 50 })) : null,
        S.outbox.length ? button('dev-send', t('dev.send'), async (e) => {
          e.currentTarget.disabled = true;
          try { await S.sync(); } catch (x) { /* statusnya terlihat sesudah dilukis ulang */ }
          paint();
          A.ui.toast(t(S.outbox.length ? 'dev.stillWaiting' : 'dev.sent'), S.outbox.length ? 'error' : 'success');
        }) : null
      ].filter(Boolean));
    };
    box = fold('queue', t('dev.queueGroup', { n: S.outbox.length }), false, holder);
    paint();
    return box;
  }

  /* ---------- Pemakaian penyimpanan ---------- */
  function used() {
    const sum = { data: 0, outbox: 0, log: 0, other: 0, demo: 0 };
    try {
      Object.keys(localStorage).forEach((key) => {
        const bytes = new Blob([key, localStorage.getItem(key) || '']).size;
        if (key.startsWith('demo.')) sum.demo += bytes;
        else if (key === 'arus.data') sum.data += bytes;
        else if (key === 'arus.outbox') sum.outbox += bytes;
        else if (key === 'arus.devlog') sum.log += bytes;
        else sum.other += bytes;
      });
    } catch (e) { /* penyimpanan diblokir */ }
    return sum;
  }
  function storage() {
    const out = el('div', { class: 'dev-storage' });
    const paint = async () => {
      const sum = used();
      const d = S.data;
      const rows = [
        [t('dev.records'), t('dev.recordsValue', { tx: d.transactions.length, rem: d.reminders.length, asset: d.assets.length })],
        [t('dev.stData'), size(sum.data)], [t('dev.stQueue'), size(sum.outbox)], [t('dev.stLog'), size(sum.log)], [t('dev.stOther'), size(sum.other)]
      ];
      if (sum.demo) rows.push([t('dev.stDemo'), size(sum.demo)]);
      try {
        const all = await navigator.storage.estimate();
        rows.push([t('dev.stTotal'), t('dev.stOf', { used: size(all.usage || 0), quota: size(all.quota || 0) })]);
      } catch (e) { /* browser tidak memberi perkiraan */ }
      out.replaceChildren(table(rows));
    };
    paint();
    return fold('storage', t('dev.storageGroup'), false, out);
  }

  /* ---------- Paksa perbarui aplikasi ---------- */
  /* Salinan file aplikasi di HP ditimpa satu per satu dengan yang baru. Tidak
     ada yang dihapus lebih dulu, jadi gagal di tengah jalan tetap bisa dibuka. */
  T.refresh = async function () {
    const probe = await fetch('sw.js?cek=' + Date.now(), { cache: 'no-store' });
    if (!probe.ok) throw new Error('offline');
    if (window.caches) {
      for (const name of (await caches.keys()).filter((k) => k.startsWith('arus-shell-'))) {
        const cache = await caches.open(name);
        await Promise.all((await cache.keys()).map(async (request) => {
          const fresh = await fetch(request.url, { cache: 'reload' });
          if (fresh.ok) await cache.put(request, fresh);
        }));
      }
    }
    if (navigator.serviceWorker) {
      const registration = await navigator.serviceWorker.getRegistration();
      /* Pendaftaran tidak dicabut supaya notifikasi HP tetap aktif. */
      if (registration) await registration.update();
    }
    location.reload();
  };
  function update() {
    const run = button('dev-refresh', t('dev.refresh'), async () => {
      run.disabled = true;
      A.ui.toast(t('dev.refreshing'), 'info');
      try { await T.refresh(); } catch (e) { run.disabled = false; A.ui.toast(t('dev.refreshFailed'), 'error', 6000); }
    }, 'download');
    return fold('update', t('dev.updateGroup'), false, hint('dev.refreshHint'), el('p', { class: 'field-hint' }, t('dev.appVersion', { v: A.VERSION })), run);
  }

  T.sections = () => [dates(), fold('sim', t('dev.simGroup'), !!A.geo.simulating(), ...A.geo.devPanel()), health(), queue(), storage(), update()];
})();
