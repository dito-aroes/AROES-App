/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-atur.js
 * Fungsi : Pengaturan: bahasa, tampilan, mata uang dan kurs, kunci
 *          aplikasi, privasi, pencatatan otomatis, kategori, notifikasi,
 *          data, sambungan, dan hapus semua data.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const R = window.ArusReminder;
  const el = A.el;
  const APPS = ['myBCA', "Livin' by Mandiri", 'BRImo', 'Jenius', 'GoPay', 'OVO', 'DANA', 'ShopeePay'];
  /* Isian yang belum disimpan tidak boleh hilang saat layar digambar ulang. */
  const draft = { own: '', catName: '', catType: 'pengeluaran', parser: { app: 'myBCA', title: '', body: '' } };

  function save(patch) {
    return A.ui.saveFeedback(A.store.enqueue({ type: 'settings', patch: patch }), A.t('set.saved'));
  }

  /* Biaya cepat tambahan untuk form transaksi, disimpan di perangkat ini. */
  function feeExtraField() {
    const show = () => (A.prefs.feeExtra || []).map((v) => A.groupDigits(v)).join(', ');
    const input = el('input', { type: 'text', inputmode: 'numeric', value: show(), placeholder: '3.000, 7.500', 'aria-label': A.t('set.feeExtra') });
    input.addEventListener('change', () => {
      const list = [];
      input.value.split(/[\s,;]+/).forEach((part) => {
        const n = parseInt(part.replace(/\./g, ''), 10);
        if (n >= 100 && n <= 100000000 && list.indexOf(n) < 0) list.push(n);
      });
      A.prefs.feeExtra = list.slice(0, 4);
      A.savePrefs();
      input.value = show();
      A.ui.toast(A.t('set.feeExtraSaved'), 'success');
    });
    return input;
  }
  const group = (title, ...rows) => el('section', { class: 'section' }, el('div', { class: 'section-head' }, el('h2', null, title)), el('div', { class: 'card' }, rows));
  const block = (title, hint, ...content) => el('div', { class: 'row-block' },
    title ? el('span', { class: 'row-title' }, title) : null, hint ? el('span', { class: 'row-hint' }, hint) : null, content);
  const button = (label, onClick, style, icon) => el('button', { type: 'button', class: 'btn ' + (style || 'btn-secondary'), onclick: onClick }, icon ? A.icon(icon) : null, label);
  const removable = (label, sub, onRemove, lead) => el('li', { class: 'removable' },
    lead || null,
    el('span', { class: 'removable-text' }, label, sub ? el('small', null, sub) : null),
    el('button', { type: 'button', class: 'icon-btn', 'aria-label': A.t('common.remove') + ' ' + label, onclick: onRemove }, A.icon('close')));

  function addRow(controls, onAdd) {
    const form = el('form', { class: 'add-row', novalidate: true }, controls, el('button', { type: 'submit', class: 'btn btn-secondary' }, A.t('common.add')));
    form.addEventListener('submit', (e) => { e.preventDefault(); onAdd(); });
    return form;
  }

  function ownKeywords(settings) {
    const t = A.t;
    const input = el('input', { type: 'text', maxlength: '40', placeholder: t('set.ownPh'), 'aria-label': t('set.ownPh'), value: draft.own, autocapitalize: 'off', autocorrect: 'off' });
    input.addEventListener('input', () => { draft.own = input.value; });
    return block(t('set.own'), t('set.ownHint'),
      settings.ownKeywords.length ? el('ul', { class: 'plain-list' }, settings.ownKeywords.map((word, i) => removable(word, '', () => {
        save({ ownKeywords: settings.ownKeywords.filter((_, j) => j !== i) });
        A.refresh();
      }))) : null,
      addRow([input], () => {
        const value = input.value.trim();
        if (value.length < 3) { A.ui.toast(t('set.ownErr'), 'error'); return A.ui.shake(input); }
        draft.own = '';
        input.blur();
        save({ ownKeywords: settings.ownKeywords.filter((w) => w.toLowerCase() !== value.toLowerCase()).concat(value) });
        A.refresh();
      }));
  }

  /* Pilihan buatan sendiri: kategori dan jenis aset, jumlahnya dibatasi. */
  function customChoices(settings) {
    const t = A.t;
    const kind = A.CUSTOM_LIMIT[draft.catType] ? draft.catType : 'pengeluaran';
    const asset = kind === 'aset';
    const all = asset ? settings.assetKinds || [] : settings.customCategories;
    const list = asset ? all : all.filter((c) => c.type === kind);
    const limit = A.CUSTOM_LIMIT[kind];
    const store = (next) => {
      if (asset && A.serverTooOld(A.store.data.version, A.SERVER_BUDGET)) return A.ui.toast(t('budget.oldServer'), 'error', 6000);
      save(asset ? { assetKinds: next } : { customCategories: next });
      A.refresh();
    };
    const latest = () => (asset ? A.store.data.settings.assetKinds || [] : A.store.data.settings.customCategories);
    const tabs = A.ui.segmented(Object.keys(A.CUSTOM_LIMIT).map((v) => ({ value: v, label: t('choice.' + v) })), kind,
      (v) => { draft.catType = v; draft.catName = ''; A.refresh(); }, t('set.categories'));
    tabs.classList.add('choice-tabs');
    const name = el('input', { type: 'text', maxlength: '18', class: 'choice-name', placeholder: t('choice.name'), 'aria-label': t('choice.name'), value: draft.catName });
    name.addEventListener('input', () => { draft.catName = name.value; });
    /* Ikon kategori buatan sendiri; disimpan di server mulai Apps Script 1.32.0. */
    const iconButton = (name, onPick) => el('button', {
      type: 'button', class: 'icon-btn icon-pick-btn', 'aria-label': t('cat.icoPick'),
      onclick: () => {
        if (A.serverTooOld(A.store.data.version, A.SERVER_CATICON)) return A.ui.toast(t('cat.icoOld'), 'error', 6000);
        A.pickIcon(name, onPick);
      }
    }, A.icon(name || 'tag'));
    return [
      el('p', { class: 'row-hint' }, t('choice.hint')),
      tabs,
      el('p', { class: 'choice-count' }, t('choice.count', { n: list.length, max: limit })),
      list.length ? el('ul', { class: 'plain-list' }, list.map((c) => removable(c.name, t('choice.' + kind), async () => {
        const used = asset ? (A.store.data.assets || []).filter((x) => x.kind === c.id).length : 0;
        if (used) return A.ui.toast(t('choice.assetUsed', { n: used }), 'error', 6000);
        const yes = await A.ui.confirm({ title: t('set.catDeleteTitle', { name: c.name }), text: t(asset ? 'choice.assetDeleteText' : 'set.catDeleteText') });
        if (yes) store(latest().filter((x) => x.id !== c.id));
      }, asset ? null : iconButton(c.icon, (n) => store(latest().map((x) => (x.id === c.id ? Object.assign({}, x, { icon: n }) : x))))))) : null,
      list.length >= limit ? el('p', { class: 'field-hint choice-full' }, t('choice.full')) : addRow(asset ? [name] : [iconButton(draft.catIcon, (n) => { draft.catIcon = n; A.refresh(); }), name], () => {
        const value = name.value.trim();
        if (!value) { A.ui.toast(t('choice.err'), 'error'); return A.ui.shake(name); }
        const taken = (asset ? A.assetKinds().map(A.assetKindName) : A.categoryList(kind, A.store.data.settings).map((c) => c.name));
        if (taken.some((x) => x.toLowerCase() === value.toLowerCase())) { A.ui.toast(t('choice.dupe'), 'error'); return A.ui.shake(name); }
        const id = (asset ? 'k_' : 'c_') + A.uid().replace(/[^a-z0-9]/g, '').slice(0, 12);
        draft.catName = '';
        name.blur();
        const icon = asset || !draft.catIcon || draft.catIcon === 'tag' ? '' : draft.catIcon;
        draft.catIcon = '';
        store(latest().concat(icon ? { id: id, name: value, type: kind, icon: icon } : { id: id, name: value, type: kind }));
      })
    ];
  }

  async function runTest() {
    const t = A.t;
    const toast = A.ui.toast(t('set.testing'), 'loading');
    try {
      const res = await A.push.sendTest();
      const push = res.push || {};
      const tx = res.tx;
      const mail = res.email || {};
      const parts = [];
      const pushFailed = !!push.devices && (!push.ok || !!(tx && tx.failed));
      if (!push.devices) parts.push(t('set.testPushNone'));
      else if (!pushFailed) parts.push(t('set.testPushOk'));
      else parts.push(t('set.testPushFail', { error: (push.errors || []).concat((tx && tx.errors) || []).join(', ') || '?' }));
      if (tx && !tx.devices && push.devices) parts.push(t('set.testTxNoKey'));
      if (mail.ok) parts.push(t('set.testEmailOk', { email: mail.to }));
      else parts.push(t(mail.error === 'off' ? 'set.testEmailOff' : 'set.testEmailFail'));
      const good = (push.ok > 0 || mail.ok) && !pushFailed && !(mail.error && mail.error !== 'off');
      toast.update(t('set.testResult', { detail: parts.join(', ') }), good ? 'success' : 'error', 9000);
    } catch (e) {
      toast.update(A.errorText(e.code), 'error');
    }
  }

  function notifications(settings) {
    const t = A.t;
    const info = A.store.data.push;
    const notify = settings.notify;
    const on = A.push.isOn();

    const email = el('input', { type: 'email', inputmode: 'email', autocapitalize: 'off', autocorrect: 'off', maxlength: '100', value: notify.email || '' });
    email.addEventListener('change', () => {
      const value = email.value.trim();
      if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { A.ui.toast(A.errorText('invalid_email'), 'error'); return A.ui.shake(email); }
      if (value !== notify.email) save({ notify: { email: value } });
    });
    const hour = el('select', { value: String(notify.hour) },
      Array.from({ length: 17 }, (_, i) => i + 5).map((h) => el('option', { value: String(h) }, A.fmtClock(R.hourTime(h)))));
    hour.addEventListener('change', () => save({ notify: { hour: Number(hour.value) } }));

    const offsets = new Set((notify.defaultOffsets || []).map(Number));
    const picker = A.offsetPicker(offsets, () => R.MAX_DAYS, () => {
      save({ notify: { defaultOffsets: R.cleanOffsets(Array.from(offsets), R.MAX_DAYS) } });
      A.refresh();
    });

    const emailField = A.ui.field(t('set.emailAddress'), email);
    emailField.hidden = !notify.emailOn;

    const txPush = el('select', { value: notify.txPush || 'all' },
      ['all', 'auto', 'off'].map((v) => el('option', { value: v }, t('set.txPush.' + v))));
    txPush.addEventListener('change', () => { save({ notify: { txPush: txPush.value } }); A.refresh(); });

    return [
      group(t('set.notifications'),
        el('div', { class: 'row' },
          el('div', { class: 'row-text' },
            el('span', { class: 'row-title' }, t('set.push')),
            el('span', { class: 'row-hint' }, t(on ? 'set.pushOn' : 'set.pushOff') + '. ' + t('set.devices', { n: info.devices || 0 }))),
          on
            ? button(t('set.pushDisable'), () => A.push.disable().then(() => A.ui.toast(t('set.pushDisabled'), 'success'), () => A.ui.toast(A.errorText('network'), 'error')), 'btn-small btn-secondary')
            : button(t('set.pushEnable'), A.enablePush, 'btn-small btn-primary')),
        info.lastError ? el('p', { class: 'form-error row-block' }, t('set.lastPushError', { error: info.lastError })) : null,
        el('div', { class: 'row-block' }, button(t('set.test'), runTest, 'btn-secondary btn-block', 'bell'))),
      group(t('set.txNotify'),
        el('div', { class: 'row-block' }, A.ui.field(t('set.txPushLabel'), txPush, t('set.txPushHint'))),
        notify.txPush === 'off' ? null : A.ui.toggle(t('set.txAmount'), t('set.txAmountHint'), notify.txAmount !== false, (v) => save({ notify: { txAmount: v } })),
        notify.txPush === 'off' ? null : el('p', { class: 'row-block row-hint' }, t('set.previewHint'))),
      group(t('set.notify'),
        A.ui.toggle(t('set.email'), t('set.emailHint'), !!notify.emailOn, (v) => { emailField.hidden = !v; save({ notify: { emailOn: v } }); }),
        el('div', { class: 'row-block' }, emailField),
        el('div', { class: 'row-block' }, A.ui.field(t('set.hour'), hour, t('set.hourHint'))),
        block(t('set.defaultOffsets'), t('rem.dayHNote'), picker.node),
        A.ui.toggle(t('adj.monthly'), t('adj.monthlyHint'), notify.monthly !== false, (v) => save({ notify: { monthly: v } })),
        A.ui.toggle(t('budget.alerts'), t('budget.alertsHint'), notify.budget !== false, (v) => save({ notify: { budget: v } })),
        A.ui.toggle(t('wk.toggle'), t('wk.toggleHint'), notify.weekly !== false, (v) => save({ notify: { weekly: v } })),
        A.weekly.list().length ? el('div', { class: 'row-block' }, button(t('wk.latest'), () => A.weekly.open(), 'btn-secondary btn-block wk-latest', 'navChart')) : null)
    ];
  }

  /* ---------- Mata uang dan kurs ---------- */
  const rateText = (code, rate) => '1 ' + code + ' = ' + A.BASE + ' ' + A.fmtRate(rate);

  function openRate(code) {
    const t = A.t;
    const manual = A.manualRate(code);
    const auto = A.autoRate(code);
    let sheet = null;
    const input = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: '20', value: manual ? A.fmtRate(manual) : '' });
    const preview = el('p', { class: 'rate-preview', 'aria-live': 'polite' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const show = () => {
      const value = A.parseRate(input.value) || auto;
      preview.textContent = value ? rateText(code, value) : t('cur.noRate');
    };
    input.addEventListener('input', () => { error.textContent = ''; show(); });
    const apply = (value) => {
      sheet.close();
      save({ rate: { code: code, value: value } });
      A.refresh();
    };
    const submit = () => {
      const value = A.parseRate(input.value);
      if (!value) { error.textContent = t('cur.errRate'); return A.ui.shake(input); }
      apply(value);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    show();
    sheet = A.ui.sheet({
      title: t('cur.rateTitle', { code: code }), className: 'sheet-form',
      body: [
        A.ui.field(t('cur.rateLabel', { code: code }), input, auto ? t('cur.autoNow', { rate: rateText(code, auto) }) : t('cur.noRate'), !!auto),
        preview, error,
        manual ? el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => apply(0) }, A.icon('sync'), t('cur.useAuto')) : null
      ],
      footer: el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: submit }, t('common.save'))
    });
  }

  async function refreshRates() {
    const t = A.t;
    const toast = A.ui.toast(t('cur.refreshing'), 'loading');
    try {
      const res = await A.api('rates', {});
      await A.store.sync();
      const failed = res.rates && res.rates.error;
      toast.update(t(failed ? 'cur.rateError' : 'cur.refreshed'), failed ? 'error' : 'success');
    } catch (e) {
      toast.update(A.errorText(e.code), 'error');
    }
  }

  function currencySettings() {
    const t = A.t;
    const main = A.mainCurrency();
    const info = A.store.data.rates || {};
    const foreign = A.usedCurrencies().filter((c) => c !== A.BASE);
    const mainButton = A.currencyButton(main, (code) => { save({ currency: code }); A.refresh(); }, t('cur.main'));
    const rateRow = (code) => {
      const manual = A.manualRate(code);
      const rate = A.rateOf(code);
      return el('li', null, el('button', { type: 'button', class: 'rate-row', dataset: { currency: code }, onclick: () => openRate(code) },
        el('span', { class: 'rate-value' }, rate ? rateText(code, rate) : '1 ' + code + ': ' + t('cur.noRate')),
        el('small', null, t(manual ? 'cur.manual' : rate ? 'cur.auto' : 'cur.tapToSet')),
        A.icon('chevron')));
    };
    const date = String(info.updatedAt || '').slice(0, 10);
    return group(t('cur.title'),
      el('div', { class: 'row' },
        el('div', { class: 'row-text' }, el('span', { class: 'row-title' }, t('cur.main')), el('span', { class: 'row-hint' }, A.currencyName(main) + '. ' + t('cur.mainHint'))),
        mainButton),
      foreign.length
        ? el('div', { class: 'row-block stack' },
          el('div', null, el('span', { class: 'row-title' }, t('cur.rates')), el('p', { class: 'row-hint' }, t('cur.ratesHint'))),
          el('ul', { class: 'rate-list' }, foreign.map(rateRow)),
          info.error ? el('p', { class: 'form-error' }, t('cur.rateError')) : null,
          button(t('cur.refresh'), refreshRates, 'btn-secondary btn-block', 'sync'),
          el('p', { class: 'row-hint rate-credit' }, A.isDate(date) ? t('cur.updated', { date: A.fmtDate(date) }) + ' ' : '',
            el('a', { href: 'https://www.exchangerate-api.com', target: '_blank', rel: 'noopener noreferrer' }, 'Rates By Exchange Rate API')))
        : el('p', { class: 'row-block row-hint' }, t('cur.addHint')));
  }

  /* Catatan notifikasi bisa dikoreksi: buka transaksinya, atau buat baru dari teksnya. */
  async function addFromLog(row) {
    const t = A.t;
    const preset = A.help.fromLog(row, A.store.data.settings);
    const same = preset.amount && A.store.data.transactions.some((x) => x.date === preset.date && x.time === preset.time && x.amount === preset.amount);
    if (same && !await A.ui.confirm({ title: t('log.addAgain'), text: t('log.addAgainText'), confirmLabel: t('log.addTx'), danger: false })) return;
    A.openTxForm({ preset: preset });
  }
  /* Dari Log Notifikasi. Judul pengingat tampil di layar kunci, jadi nominalnya dibuang dari judul. */
  function titleFromLog(text) {
    return String(text || '').replace(/(?:\s+(?:of|sebesar|senilai))?\s*\b(?:rp\.?|idr)\s*\d[\d.,]*\d(?:,-)?/gi, '')
      .replace(/\s{2,}/g, ' ').trim().slice(0, 80);
  }
  function addReminderFromLog(row) {
    const found = A.help.fromLog(row, A.store.data.settings);
    A.openReminderForm({ preset: { title: titleFromLog(found.note), estCost: found.amount, currency: A.BASE, note: found.note } });
  }
  function logActions(row) {
    if (row.reason === 'otp' || row.reason === 'kosong') return null;
    const find = () => (row.txId ? A.store.data.transactions.find((x) => x.id === row.txId) : null);
    const action = (name, icon, label, run) => el('button', { type: 'button', class: 'text-btn ' + name, onclick: run }, A.icon(icon), A.t(label));
    const saved = find();
    return el('div', { class: 'log-actions' },
      saved ? action('log-fix', 'check', 'log.fix', () => { const tx = find(); if (tx) A.openTxForm({ tx: tx }); else A.ui.toast(A.t('inbox.gone'), 'info'); }) : null,
      saved ? null : action('log-add', 'plus', 'log.addTx', () => addFromLog(row)),
      action('log-remind', 'bell', 'log.addRem', () => addReminderFromLog(row)));
  }

  async function openLog() {
    const t = A.t;
    const holder = el('div', null, el('p', { class: 'loading-line' }, el('span', { class: 'spinner' }), t('set.logLoading')));
    A.ui.sheet({ title: t('set.log'), className: 'sheet-form sheet-log', body: holder });
    try {
      const res = await A.api('log', {});
      if (!res.rows.length) return holder.replaceChildren(A.ui.empty('inbox', t('set.log'), t('set.logEmpty')));
      /* Tombol mata di sini: tampilan lembar ini digambar ulang setiap kali sensor dibuka atau ditutup. */
      const paint = () => {
        const eye = A.eyeButton();
        eye.addEventListener('click', () => setTimeout(paint, 0));
        holder.replaceChildren(el('div', { class: 'log-top' }, el('p', { class: 'field-hint' }, t('log.hint')), eye), el('ul', { class: 'log-list' }, res.rows.map((row) => {
        const recorded = row.status === 'tercatat';
        const when = A.isDate(row.at.slice(0, 10)) ? A.fmtDate(row.at.slice(0, 10), { day: 'numeric', month: 'short' }) + ' ' + row.at.slice(11, 16) : row.at;
        /* Notifikasi bank selalu bernominal rupiah. */
        const note = [row.reason ? t('reason.' + row.reason) : '', row.amount ? A.money(row.amount, A.BASE) : ''].filter(Boolean).join(', ');
        return el('li', null,
          el('div', { class: 'log-head' }, el('strong', null, row.app), el('span', { class: 'badge ' + (recorded ? 'ok' : 'plain') }, t(recorded ? 'log.recorded' : 'log.ignored')), el('time', null, when)),
          note ? el('p', { class: 'log-reason' }, note) : null,
          el('p', { class: 'raw' }, A.maskText(row.text)),
          logActions(row));
        })));
      };
      paint();
    } catch (e) {
      holder.replaceChildren(el('p', { class: 'form-error' }, A.errorText(e.code)));
    }
  }

  function openParserTest() {
    const t = A.t;
    const d = draft.parser;
    const app = el('select', { value: d.app }, APPS.map((name) => el('option', { value: name }, name)));
    const title = el('input', { type: 'text', maxlength: '300', value: d.title });
    const body = el('textarea', { rows: '4', maxlength: '1000', value: d.body });
    app.addEventListener('change', () => { d.app = app.value; });
    title.addEventListener('input', () => { d.title = title.value; });
    body.addEventListener('input', () => { d.body = body.value; });
    const result = el('div', { 'aria-live': 'polite' });
    const run = button(t('set.parserRun'), async () => {
      if (!(title.value.trim() || body.value.trim())) { A.ui.shake(body); return result.replaceChildren(el('p', { class: 'form-error' }, t('set.parserEmpty'))); }
      run.disabled = true;
      result.replaceChildren(el('p', { class: 'loading-line' }, el('span', { class: 'spinner' }), t('set.logLoading')));
      try {
        const r = (await A.api('parseTest', { app: app.value, title: title.value, body: body.value })).result;
        if (r.status !== 'ok') {
          result.replaceChildren(el('p', { class: 'parse-ignored' }, t('set.parserIgnored', { reason: t('reason.' + r.reason) })));
        } else {
          const rows = [
            [t('xl.type'), t('type.' + r.type)],
            [t('tx.amount'), A.fmtMoney(r.amount, A.BASE)],
            [t('tx.fee'), A.fmtMoney(r.fee || 0, A.BASE)],
            [t('acc.title'), A.accountRoute(r, A.store.data.settings)],
            [t('tx.category'), A.categoryInfo(r.category, r.type, A.store.data.settings).name],
            [t('xl.merchant'), r.merchant || '-'],
            [t('tx.needsReview'), r.review ? t('xl.yes') : '-']
          ];
          result.replaceChildren(el('dl', { class: 'insights' }, rows.map((x) => el('div', { class: 'insight' }, el('dt', null, x[0]), el('dd', null, x[1])))));
        }
      } catch (e) {
        result.replaceChildren(el('p', { class: 'form-error' }, A.errorText(e.code)));
      }
      run.disabled = false;
    }, 'btn-primary btn-block');
    A.ui.sheet({
      title: t('set.parser'), className: 'sheet-form',
      body: [el('p', { class: 'field-hint' }, t('set.parserHint')), A.ui.field(t('set.parserApp'), app), A.ui.field(t('set.parserTitle'), title, null, true), A.ui.field(t('set.parserBody'), body), result],
      footer: run
    });
  }

  async function syncNow() {
    const toast = A.ui.toast(A.t('sync.syncing'), 'loading');
    await A.store.sync();
    if (A.store.status === 'ok') toast.update(A.t('sync.ok'), 'success');
    else toast.update(A.errorText(A.store.errorCode), 'error');
  }

  /* ---------- Perangkat terhubung ---------- */
  async function openDevices() {
    const t = A.t;
    const S = A.store;
    if (A.serverTooOld(S.data.version, A.SERVER_DEVICES)) return A.ui.toast(t('dev.oldServer'), 'error', 6000);
    const list = el('div', { class: 'dev-list' }, el('p', { class: 'field-hint' }, t('dev.loading')));
    const secure = el('button', { type: 'button', class: 'btn btn-link-danger btn-block dev-secure' }, t('dev.secure'));
    const sheet = A.ui.sheet({ title: t('devs.title'), className: 'sheet-form sheet-devices',
      body: [list, el('p', { class: 'field-hint' }, t('dev.secureHint')), secure] });
    const kind = (name) => ({ iphone: 'iPhone', ipad: 'iPad', android: 'Android', desktop: t('dev.computer') })[name] || name;
    const when = (iso) => (iso ? A.fmtDate(A.today(new Date(iso))) : '-');
    function paint(res) {
      list.replaceChildren(...res.devices.slice().reverse().sort((a, b) => b.current - a.current).map((d) => el('div', { class: 'dev-row' },
        el('div', { class: 'dev-main' },
          el('strong', null, kind(d.name), d.current ? el('em', { class: 'badge' }, t('dev.this')) : null, d.pending ? el('em', { class: 'badge warn' }, t('dev.pending')) : null),
          el('span', { class: 'field-hint' }, t('dev.since', { date: when(d.at) })),
          el('span', { class: 'field-hint' }, t('dev.seen', { date: when(d.seen) }))),
        d.current ? null : el('button', { type: 'button', class: 'btn btn-small btn-secondary dev-remove', onclick: () => remove(d) }, t('dev.remove')))));
      if (res.devices.length < 2) list.append(el('p', { class: 'field-hint' }, t('dev.only')));
    }
    async function remove(d) {
      const yes = await A.ui.confirm({ title: t('dev.removeTitle', { name: kind(d.name) }), text: t('dev.removeText'), confirmLabel: t('dev.remove') });
      if (!yes) return;
      try {
        const res = await A.api('deviceRemove', { id: d.id, lang: A.lang });
        paint(res);
        A.ui.toast(t(res.mailed === false ? 'dev.removedNoMail' : 'dev.removed'), 'success', 7000);
        S.sync();
      } catch (e) { A.ui.toast(A.errorText(e.code), 'error'); }
    }
    secure.addEventListener('click', async () => {
      if (A.serverTooOld(S.data.version, '1.15.0')) return A.ui.toast(t('dev.secureOld'), 'error', 8000);
      const yes = await A.ui.confirm({ title: t('dev.secureTitle'), text: t('dev.secureText'), confirmLabel: t('dev.secureConfirm') });
      if (!yes) return;
      let next = null;
      try {
        const res = await A.api('secure', { lang: A.lang, device: A.device.type });
        if (res.challenge) next = S.asChallenge(res.challenge);
      } catch (e) { return A.ui.toast(A.errorText(e.code), 'error'); }
      sheet.close();
      /* Data dan antrean di sini tetap; hanya perlu kode email lagi. */
      if (next) S.keepChallenge(next);
      setTimeout(() => {
        A.openVerify();
        S.sync();
        A.ui.toast(t(next ? 'dev.securedCode' : 'dev.secured'), 'success', 12000);
      }, 350);
    });
    try { paint(await A.api('devices')); } catch (e) { list.replaceChildren(el('p', { class: 'form-error' }, A.errorText(e.code))); }
  }

  async function disconnect() {
    const t = A.t;
    const yes = await A.ui.confirm({ title: t('set.disconnectTitle'), text: t('set.disconnectText'), confirmLabel: t('set.disconnect') });
    if (yes) await A.forgetDevice();
  }

  /* Menghapus semua yang tersimpan di HP ini. Data di Google Sheet tetap ada. */
  A.forgetDevice = async function (options) {
    /* Gagal membersihkan notifikasi (misalnya offline) tidak boleh membatalkan penghapusan. */
    const patient = (work) => Promise.race([work, new Promise((resolve) => setTimeout(resolve, 4000))]);
    try { await patient(A.push.disable()); } catch (e) { console.warn(e); }
    try { await patient(A.push.clearSnapshot()); } catch (e) { console.warn(e); }
    /* Kunci perangkat dibuang di server; sambungan lama (kode rahasia) tidak punya kunci. */
    const config = A.store.config;
    if (config && /^dev_/.test(config.token) && !(options && options.skipLogout)) {
      try { await patient(A.api('logout')); } catch (e) { console.warn(e); }
    }
    A.push.updateBadge(0);
    A.store.disconnect();
  };

  /* ---------- Hapus semua data ---------- */
  const GONE = ['tx', 'funds', 'assets', 'reminders', 'learned', 'files'];
  const KEPT = ['settings', 'login'];

  async function runWipe() {
    const t = A.t;
    try {
      const done = await A.lock.guard(() => A.store.wipe());
      if (!done) return;
      const left = done.value && done.value.filesLeft;
      A.go('beranda');
      A.ui.toast(t(left ? 'wipe.doneFiles' : 'wipe.done'), left ? 'error' : 'success', 9000);
    } catch (e) {
      A.ui.toast(t('wipe.failed', { reason: A.errorText(e.code) }), 'error', 9000);
    }
  }

  function openWipe() {
    const t = A.t;
    const list = (title, keys, kind) => el('div', { class: 'wipe-group ' + kind },
      el('h3', null, title), el('ul', null, keys.map((k) => el('li', null, A.lock.t('wipe.item.' + k)))));
    const outdated = A.serverTooOld(A.store.data.version);
    let sheet = null;
    sheet = A.ui.sheet({
      title: t('wipe.title'), className: 'sheet-form sheet-wipe',
      body: [
        el('p', { class: 'wipe-warn', role: 'alert' }, t('wipe.warn')),
        list(t('wipe.gone'), GONE, 'gone'),
        list(t('wipe.kept'), KEPT, 'kept'),
        el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => A.excel.export() }, A.icon('download'), t('wipe.export')),
        el('p', { class: 'field-hint' }, t('wipe.exportHint')),
        outdated ? el('p', { class: 'form-error' }, t('wipe.oldServer')) : null
      ],
      footer: el('button', {
        type: 'button', class: 'btn btn-danger btn-block wipe-next', disabled: outdated,
        onclick: () => { sheet.close(); runWipe(); }
      }, t('wipe.next'))
    });
  }

  /* ---------- Impor data ---------- */
  const IMPORT_RULES = ['add', 'removed', 'files', 'autodebit'];
  const rowsOf = (backup, name) => (Array.isArray(backup.tables[name]) ? backup.tables[name] : []);
  const filesIn = (row) => {
    try { return JSON.parse((row && row.attachments) || '[]').length || 0; } catch (e) { return 0; }
  };

  /* Isi file cadangan, untuk dilihat sebelum diimpor. */
  function importCounts(backup) {
    const filled = (a) => a && (!A.isBuiltInAccount(a.id) || (a.opening !== null && a.opening !== undefined && a.opening !== '') || !!a.number);
    const accounts = ((backup.settings && backup.settings.accounts) || []).filter(filled);
    return [
      ['tx', rowsOf(backup, 'tx').length], ['funds', accounts.length], ['reminders', rowsOf(backup, 'reminders').length],
      ['reminderLog', rowsOf(backup, 'reminderLog').length], ['assets', rowsOf(backup, 'assets').length],
      ['files', rowsOf(backup, 'tx').concat(rowsOf(backup, 'reminders')).reduce((n, row) => n + filesIn(row), 0)]
    ];
  }

  function importResult(report) {
    const t = A.t;
    const added = report.added || {};
    const lines = [['tx', added.tx], ['funds', report.accounts], ['reminders', added.reminders], ['reminderLog', added.reminderLog], ['assets', added.assets]]
      .map((x) => t('imp.count.' + x[0], { n: x[1] || 0 }));
    const extra = ['skipped', 'invalid', 'filesLost'].filter((k) => report[k] > 0).map((k) => t('imp.' + k, { n: report[k] }));
    let sheet = null;
    sheet = A.ui.sheet({
      title: t('imp.done'), className: 'sheet-form sheet-imported',
      body: [
        el('div', { class: 'wipe-group' }, el('h3', null, t('imp.added')), el('ul', null, lines.map((line) => el('li', null, line)))),
        extra.map((line) => el('p', { class: 'notice info' }, line))
      ].flat(),
      footer: el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => sheet.close() }, t('imp.ok'))
    });
  }

  async function runImport(backup) {
    try {
      const done = await A.lock.guard(() => A.store.restore(backup), 'restore');
      if (!done || !done.value || !done.value.report) return;
      A.go('beranda');
      importResult(done.value.report);
    } catch (e) {
      A.ui.toast(A.t('imp.failed', { reason: A.errorText(e.code) }), 'error', 12000);
    }
  }

  function openImport() {
    const t = A.t;
    const outdated = A.serverTooOld(A.store.data.version, A.SERVER_IMPORT);
    let backup = null;
    let sheet = null;
    const input = el('input', { type: 'file', class: 'imp-file', accept: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', hidden: true });
    const label = el('span', null, t('imp.choose'));
    const choose = el('button', { type: 'button', class: 'btn btn-secondary btn-block imp-choose', disabled: outdated, onclick: () => input.click() }, A.icon('file'), label);
    const preview = el('div', { class: 'imp-preview', 'aria-live': 'polite' });
    const next = el('button', {
      type: 'button', class: 'btn btn-primary btn-block imp-next', disabled: true,
      onclick: () => { sheet.close(); runImport(backup); }
    }, t('wipe.next'));
    let latest = 0;
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      const mine = ++latest;
      backup = null;
      next.disabled = true;
      preview.replaceChildren(el('p', { class: 'loading-line', role: 'status' }, el('span', { class: 'spinner' }), t('imp.reading')));
      try {
        const found = await A.excel.readBackup(file);
        if (mine !== latest) return;
        backup = found;
        const made = new Date(found.at);
        preview.replaceChildren(el('div', { class: 'wipe-group' },
          el('h3', null, t('imp.fileFrom', { date: isNaN(made) ? '?' : A.fmtDate(A.today(made)) })),
          el('ul', null, importCounts(found).map((x) => el('li', null, t('imp.count.' + x[0], { n: x[1] }))))));
        label.textContent = t('imp.chooseOther');
        next.disabled = outdated;
        next.scrollIntoView({ block: 'nearest' });
      } catch (e) {
        if (mine !== latest) return;
        console.error(e);
        preview.replaceChildren(el('p', { class: 'form-error', role: 'alert' }, A.errorText(e.code)));
      }
    });
    sheet = A.ui.sheet({
      title: t('imp.title'), className: 'sheet-form sheet-import',
      body: [
        el('p', { class: 'row-hint' }, t('imp.intro')),
        el('div', { class: 'wipe-group' }, el('h3', null, t('imp.rules')), el('ul', null, IMPORT_RULES.map((k) => el('li', null, t('imp.rule.' + k))))),
        outdated ? el('p', { class: 'form-error' }, t('imp.oldServer')) : null,
        input, choose, preview
      ],
      footer: next
    });
  }

  function lockSettings() {
    const t = A.t;
    const L = A.lock;
    if (!L.hasPin()) {
      return group(t('lock.group'), el('div', { class: 'row-block stack' },
        el('p', { class: 'row-hint' }, t('lock.offText')),
        button(t('lock.make'), L.create, 'btn-primary btn-block', 'lock')));
    }
    /* Permintaan biometrik harus dipanggil langsung dari ketukan (aturan Safari). */
    const flip = (next) => {
      if (!next) {
        L.disableFace();
        A.ui.toast(L.t('lock.disabled'), 'success');
        return A.refresh();
      }
      L.enable().then(() => A.ui.toast(L.t('lock.enabled'), 'success'), (e) => A.ui.toast(L.reason(e), 'error'))
        .finally(() => A.refresh());
    };
    return group(t('lock.group'),
      el('div', { class: 'row-block stack' },
        el('p', { class: 'row-hint' }, t('lock.onText')),
        button(t('lock.change'), L.change, 'btn-secondary btn-block', 'lock')),
      A.device.isDesktop() ? el('p', { class: 'row-block row-hint' }, L.t('lock.desktop'))
        : L.supported() || L.hasFace() ? A.ui.toggle(L.t('lock.toggle'), L.t('lock.toggleHint'), L.hasFace(), flip)
          : el('p', { class: 'row-block row-hint' }, L.t('lock.unsupported')),
      A.ui.toggle(L.t('lock.cards'), L.t('lock.cardsHint'), A.prefs.lockCards !== false, (v) => { A.prefs.lockCards = v; A.savePrefs(); }),
      block(t('lock.grace'), t('lock.graceHint'),
        A.ui.segmented(L.GRACE.map((s) => ({ value: String(s), label: t('lock.grace.' + s) })), String(L.grace()), (v) => L.setGrace(Number(v)), t('lock.grace'))),
      el('div', { class: 'row-block stack' },
        el('p', { class: 'row-hint' }, L.t(A.device.isDesktop() ? 'lock.noteDesktop' : 'lock.note')),
        button(t('lock.turnOff'), L.turnOff, 'btn-link-danger')));
  }

  /* ---------- Panduan ---------- */
  const PDF = { id: 'panduan-aroes-id.pdf', en: 'aroes-guide-en.pdf' };

  function openGuide() {
    const t = A.t;
    const i = A.lang === 'en' ? 1 : 0;
    const say = (pair) => pair[i];
    const device = A.device.type === 'ipad' ? 'iphone' : A.device.type;
    const about = A.ABOUT;
    A.ui.sheet({
      title: t('guide.features'), className: 'sheet-form sheet-guide',
      body: [
        el('section', { class: 'guide-about' },
          el('h3', null, say(about.title)),
          el('p', { class: 'guide-tag' }, about.tagline),
          about.text.map((p) => el('p', null, say(p))),
          el('h4', null, say(about.usesTitle)),
          el('ul', null, about.uses.map((u) => el('li', null, el('strong', null, say(u[0]) + ': '), say(u[1]))))),
        A.GUIDE.map((section) => el('details', { class: 'guide-section', dataset: { guide: section.id } },
          el('summary', null, say(section.title)),
          section.items.map((x) => el('div', { class: 'guide-item' },
            el('h4', null, say(x.name)),
            el('p', null, say(x.text)),
            x[device] ? el('p', { class: 'guide-device' }, say(x[device])) : null))))
      ]
    });
  }

  function guideGroup() {
    const t = A.t;
    const link = (lang, className, label) => el('a', Object.assign({ class: className, dataset: { lang: lang } },
      A.device.outside(new URL(PDF[lang], window.location.href).href)), label);
    const other = A.lang === 'en' ? 'id' : 'en';
    return group(t('guide.group'), el('div', { class: 'row-block stack' },
      el('p', { class: 'row-hint' }, t('guide.hint')),
      button(t('faq.title'), () => A.openFaq(), 'btn-secondary btn-block faq-open', 'info'),
      button(t('guide.features'), openGuide, 'btn-secondary btn-block guide-open', 'search'),
      link(A.lang === 'en' ? 'en' : 'id', 'btn btn-secondary btn-block guide-pdf', [A.icon('file'), t('guide.pdf')]),
      link(other, 'text-btn guide-pdf-other', t('guide.pdfOther'))));
  }

  A.pages.atur = {
    render: function (root) {
      const t = A.t;
      const S = A.store;
      const settings = S.data.settings;
      const sheetUrl = /^https:\/\/docs\.google\.com\//.test(S.data.sheetUrl || '') ? S.data.sheetUrl : '';

      const server = () => (A.serverUpdate.behind() ? group(t('srv.title'), block(null, t('banner.oldServer'),
        button(t('srv.show'), A.serverUpdate.open, 'btn-secondary btn-block srv-show', 'swap'))) : null);
      const version = () => el('div', { class: 'about' }, A.brand(true), el('p', { class: 'footnote version-tap', onclick: A.help.versionTap }, t('set.version', { v: A.VERSION })));

      /* Tiap kategori punya halamannya sendiri: #atur/<id>. */
      const categories = [
        ['profil', 'people', () => [
          group(t('hi.profile'), el('div', { class: 'row-block stack' },
            A.profile.get().name || A.profile.get().birthdate
              ? el('p', { class: 'row-title profile-line' }, [A.profile.get().name, A.profile.get().birthdate ? A.fmtDate(A.profile.get().birthdate) : ''].filter(Boolean).join(', '))
              : null,
            el('p', { class: 'row-hint' }, t('hi.groupHint')),
            button(t('hi.open'), A.profile.open, 'btn-secondary btn-block', 'people'))),
          group(t('ob.group'), block(null, t('ob.groupHint'),
            button(t('ob.edit'), () => A.onboard.open({ edit: true }), 'btn-secondary btn-block ob-edit', 'globe'))),
          group(t('goal.title'), el('div', { class: 'row-block stack' },
            (settings.goals || []).length
              ? settings.goals.map((g) => el('p', { class: 'row-title goal-line' }, A.onboard.goalName(g) + (g.target > 0 ? ', ' + Math.min(100, Math.floor(g.saved / g.target * 100)) + '%' : '')))
              : el('p', { class: 'row-hint' }, t('goal.none')),
            button(t('goal.edit'), A.onboard.goals, 'btn-secondary btn-block goal-edit', 'shield')))]],
        ['tampilan', 'eye', () => [
          group(t('set.language'), el('div', { class: 'row-block' },
            A.ui.segmented([{ value: 'id', label: 'Bahasa Indonesia' }, { value: 'en', label: 'English' }], A.lang, (v) => A.setLanguage(v), t('set.language')))),
          group(t('set.theme'), block(null, t('set.themeHint'),
            A.ui.segmented(['light', 'dark', 'auto'].map((v) => ({ value: v, label: t('set.theme.' + v) })), A.theme.get(), (v) => {
              A.prefs.theme = v;
              A.savePrefs();
              A.theme.set(v);
            }, t('set.theme'))))]],
        ['uang', 'coins', () => [currencySettings(), group(t('geo.group'), A.geo.settings())]],
        ['aman', 'lock', () => [
          lockSettings(),
          group(t('devs.title'), block(null, t('devs.hint'), button(t('devs.open'), openDevices, 'btn-secondary btn-block dev-open', 'lock'))),
          group(t('set.privacy'),
            A.ui.toggle(t('set.noCensor'), t('set.noCensorHint'), A.prefs.noCensor, (v) => { A.setCensor(!v); A.refresh(); }),
            A.prefs.noCensor ? null : A.ui.toggle(t('set.hideOnOpen'), t('set.hideOnOpenHint'), A.prefs.hideOnOpen, (v) => { A.prefs.hideOnOpen = v; A.savePrefs(); }),
            el('p', { class: 'row-block row-hint' }, t('set.privacyNote')))]],
        ['catat', 'navList', () => [
          group(t('set.recording'),
            A.ui.toggle(t('set.askFee'), t('set.askFeeHint'), settings.askFee, (v) => save({ askFee: v })),
            A.ui.toggle(t('set.hideEquiv'), t('set.hideEquivHint'), settings.hideEquiv, (v) => save({ hideEquiv: v })),
            A.ui.toggle(t('set.trustAuto'), t('set.trustAutoHint'), settings.trustAuto, (v) => save({ trustAuto: v })),
            A.ui.toggle(t('set.cash'), t('set.cashHint'), settings.cashAsExpense, (v) => save({ cashAsExpense: v })),
            block(null, t('set.feeExtraHint'), feeExtraField())),
          group(t('card.storeGroup'), block(null, t('card.storeHint'),
            A.ui.segmented(A.cards.STORES.map((s) => ({ value: s, label: A.cards.storeName(s) })), A.cards.chosen() ? A.cards.store() : '', (v) => {
              A.cards.setStore(v);
              A.refresh();
            }, t('card.storeGroup'))),
            A.device.type === 'iphone' ? el('p', { class: 'row-block row-hint' }, t('card.storeIphone')) : null),
          group(t('set.auto'),
            block(t('set.funds'), t('set.fundsHint'), button(t('set.fundsAction'), () => A.go('dana'), 'btn-secondary btn-block', 'wallet')),
            ownKeywords(settings),
            el('div', { class: 'row-block stack' }, button(t('set.log'), openLog, 'btn-secondary btn-block', 'navList'), button(t('set.parser'), openParserTest, 'btn-secondary btn-block', 'search'))),
          group(t('set.categories'), el('div', { class: 'row-block stack choices' }, customChoices(settings)))]],
        ['notifikasi', 'bell', () => [...notifications(settings), group(t('cal.title'), A.calendar.panel().node)]],
        ['data', 'file', () => [
          server(),
          group(t('set.data'), el('div', { class: 'row-block stack' },
            button(t('set.export'), () => A.excel.export(), 'btn-primary btn-block', 'download'),
            button(t('set.syncNow'), syncNow, 'btn-secondary btn-block', 'sync'),
            sheetUrl ? el('a', { class: 'btn btn-secondary btn-block', href: sheetUrl, target: '_blank', rel: 'noopener noreferrer' }, A.icon('link'), t('set.openSheet')) : null,
            button(t('set.disconnect'), disconnect, 'btn-link-danger'))),
          group(t('imp.group'), el('div', { class: 'row-block stack' },
            el('p', { class: 'row-hint' }, t('imp.groupHint')),
            button(t('imp.open'), openImport, 'btn-secondary btn-block imp-open', 'file'))),
          group(t('wipe.group'), el('div', { class: 'row-block stack' },
            el('p', { class: 'row-hint' }, t('wipe.groupHint')),
            button(t('wipe.open'), openWipe, 'btn-danger btn-block wipe-open', 'trash')))]],
        ['bantuan', 'chat', () => [
          guideGroup(),
          group(t('contact.title'), el('div', { class: 'row-block stack' },
            el('p', { class: 'row-hint' }, t('contact.groupHint')),
            button(t('contact.open'), A.help.openContact, 'btn-secondary btn-block contact-open', 'chat'))),
          A.installed() ? null : el('p', { class: 'footnote install-hint' }, t('set.install'))]]
      ];

      const page = categories.find((c) => c[0] === A.settingsPage);
      if (page) {
        const head = A.pageHead(t('cat.' + page[0]));
        head.querySelector('.back-btn').onclick = null;
        const back = head.querySelector('.back-btn').cloneNode(true);
        back.addEventListener('click', () => A.go('atur'));
        head.querySelector('.back-btn').replaceWith(back);
        return root.replaceChildren(head, el('div', { class: 'set-page', dataset: { cat: page[0] } }, page[2]().filter(Boolean)));
      }
      /* "semua" menampilkan seluruh isi sekaligus (dipakai uji otomatis). */
      if (A.settingsPage === 'semua') {
        return root.replaceChildren(A.pageHead(t('set.title')), el('div', { class: 'set-page' }, categories.reduce((all, c) => all.concat(c[2]()), []).filter(Boolean)), version());
      }
      root.replaceChildren(...[
        A.pageHead(t('set.title')),
        server(),
        el('ul', { class: 'list set-menu' }, categories.map((c) => el('li', null,
          el('button', { type: 'button', class: 'set-cat', dataset: { cat: c[0] }, onclick: () => A.go('atur/' + c[0]) },
            el('span', { class: 'tx-icon' }, A.icon(c[1])),
            el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, t('cat.' + c[0])), el('span', { class: 'tx-sub set-sub' }, t('cat.' + c[0] + '.hint'))),
            A.icon('back', 'set-arrow'))))),
        version()
      ].filter(Boolean));
    }
  };
})();
