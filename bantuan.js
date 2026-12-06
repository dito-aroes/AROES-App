/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : bantuan.js
 * Fungsi : "Hubungi kami" (pesan, saran, feedback) dan catatan developer
 *          yang tersembunyi: ketuk tulisan versi di Pengaturan tiga kali.
 * Ringan : hanya 150 kejadian terakhir, disimpan di HP ini.
 * Privasi: kode rahasia, alamat server, dan angka panjang disamarkan; isi
 *          notifikasi bank tidak disalin ke catatan ini.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const KEY = 'arus.devlog';
  const MAX = 150;
  const CONTACT_TO = 'dito.aroes@gmail.com';
  const MESSAGE_MAX = 2000;
  const H = (A.help = { CONTACT_TO: CONTACT_TO });

  /* ---------- Catatan ---------- */
  let entries = null;
  let timer = 0;
  const load = () => {
    if (!entries) {
      const saved = A.load(KEY, []);
      entries = Array.isArray(saved) ? saved : [];
    }
    return entries;
  };

  H.scrub = function (value) {
    let text = String(value === null || value === undefined ? '' : value);
    const token = A.store && A.store.config && A.store.config.token;
    if (token) text = text.split(token).join('[kode]');
    return text.replace(/https?:\/\/[^\s"')]+/g, (url) => url.split('/').slice(0, 3).join('/') + '/…')
      .replace(/\d{6,}/g, '••••').replace(/\s+/g, ' ').slice(0, 180);
  };

  A.log = function (kind, message) {
    try {
      const list = load();
      const m = H.scrub(message);
      const last = list[list.length - 1];
      /* Kejadian yang sama berturut-turut cukup dihitung. */
      if (last && last.k === kind && last.m === m) {
        last.n = (last.n || 1) + 1;
        last.at = Date.now();
      } else list.push({ at: Date.now(), k: kind, m: m });
      if (list.length > MAX) list.splice(0, list.length - MAX);
      if (!timer) timer = setTimeout(() => { timer = 0; A.save(KEY, list); }, 400);
    } catch (e) { /* mencatat tidak boleh mengganggu aplikasi */ }
  };
  H.entries = () => load().slice().reverse();
  H.clear = function () {
    entries = [];
    A.save(KEY, entries);
  };

  window.addEventListener('error', (e) => {
    if (!e.message) return;
    A.log('error', e.message + ' @ ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0));
  });
  window.addEventListener('unhandledrejection', (e) => A.log('error', (e.reason && (e.reason.stack || e.reason.message || e.reason)) || 'rejection'));

  /* Kejadian yang dicatat service worker selagi aplikasi tertutup. */
  async function fromWorker(wipe) {
    try {
      if (!window.caches) return [];
      const cache = await window.caches.open('arus-data');
      const url = new URL('devlog.json', location.href.split('#')[0]).href;
      if (wipe) { if (!A.isDemo) await cache.delete(url); return []; }
      const hit = await cache.match(url);
      const list = hit ? await hit.json() : [];
      return Array.isArray(list) ? list.map((x) => ({ at: x.at, k: x.k, m: H.scrub(x.m) })) : [];
    } catch (e) {
      return [];
    }
  }

  /* ---------- Hubungi kami ---------- */
  const draft = { type: 'saran', message: '', about: true };

  const about = () => ({
    version: A.VERSION, lang: A.lang,
    device: [A.device.type, window.innerWidth + 'x' + window.innerHeight, navigator.userAgent].join(' | ').slice(0, 200)
  });

  H.openContact = function () {
    const t = A.t;
    const el = A.el;
    const kinds = A.ui.segmented(['pesan', 'saran', 'feedback'].map((v) => ({ value: v, label: t('contact.type.' + v) })), draft.type, (v) => { draft.type = v; mail(); }, t('contact.type'));
    const message = el('textarea', { rows: '6', maxlength: String(MESSAGE_MAX), placeholder: t('contact.ph'), value: draft.message, class: 'contact-message' });
    const count = el('span', { class: 'contact-count', 'aria-hidden': 'true' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const fallback = el('a', { class: 'contact-mail' }, t('contact.byMail'));
    function mail() {
      fallback.href = 'mailto:' + CONTACT_TO + '?subject=' + encodeURIComponent('AROES ' + t('contact.type.' + draft.type)) + '&body=' + encodeURIComponent(draft.message);
    }
    const typed = () => {
      draft.message = message.value;
      count.textContent = message.value.length + ' / ' + MESSAGE_MAX;
      error.textContent = '';
      mail();
    };
    message.addEventListener('input', typed);
    const send = el('button', { type: 'button', class: 'btn btn-primary btn-block' }, A.icon('send'), t('contact.send'));
    const sheet = A.ui.sheet({
      title: t('contact.title'),
      className: 'sheet-form sheet-contact',
      footer: [error, send],
      body: [
        el('p', { class: 'field-hint' }, t('contact.lead')),
        kinds,
        el('div', { class: 'field' }, A.ui.field(t('contact.message'), message), count),
        A.ui.toggle(t('contact.about') + ' (' + t('common.optional') + ')', t('contact.aboutHint'), draft.about, (v) => { draft.about = v; }),
        el('p', { class: 'field-hint' }, t('contact.privacy', { email: CONTACT_TO })),
        fallback
      ]
    });
    typed();
    send.addEventListener('click', async () => {
      const text = message.value.trim();
      if (text.length < 3) { error.textContent = t('err.contact_short'); A.ui.shake(message); return message.focus(); }
      send.disabled = true;
      const toast = A.ui.toast(t('contact.sending'), 'loading');
      try {
        await A.api('contact', { type: draft.type, message: text, about: draft.about ? about() : null });
        draft.message = '';
        sheet.close();
        toast.update(t('contact.sent'), 'success');
      } catch (e) {
        send.disabled = false;
        toast.update(A.errorText(e.code), 'error');
        error.textContent = A.errorText(e.code);
      }
    });
  };

  /* ---------- Passcode developer ---------- */
  /* Diminta setiap kali membuka mode developer. Ini hanya penahan orang iseng:
     kode website bisa dibaca siapa saja. Sidik bawaan di bawah; pengganti
     buatan sendiri hanya tersimpan di perangkat ini. */
  const DEV_DEFAULT = '89391acefc1730de78791fdeb4ae0dac0e1d72b2226239fee0bb1dc57431386b';
  const DEV_KEY = 'arus.devpin';
  const DEV_TRIES = 5;
  const DEV_PAUSE = 60000;
  let wrong = 0;
  let until = 0;

  async function devHash(code) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('aroes-dev:' + code));
    return Array.from(new Uint8Array(bytes), (b) => ('0' + b.toString(16)).slice(-2)).join('');
  }

  function codeInput(label) {
    const input = A.el('input', { class: 'dev-code', type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '6', 'aria-label': label });
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 6); });
    return input;
  }

  H.askDeveloper = function () {
    const t = A.t;
    const el = A.el;
    const input = codeInput(t('dev.code'));
    const error = el('p', { class: 'form-error dev-code-error', role: 'alert' });
    const submit = el('button', { type: 'submit', class: 'btn btn-primary btn-block dev-open' }, t('dev.open'));
    const form = el('form', { class: 'connect-form dev-gate', novalidate: true }, A.ui.field(t('dev.code'), input), error, submit);
    const sheet = A.ui.sheet({ title: t('dev.title'), className: 'sheet-form sheet-devgate', body: [form] });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (A.realNow() < until) { error.textContent = t('dev.wait', { n: Math.ceil((until - A.realNow()) / 1000) }); return; }
      if (input.value.length !== 6) { error.textContent = t('dev.six'); return A.ui.shake(form); }
      submit.disabled = true;
      const ok = (await devHash(input.value)) === A.load(DEV_KEY, DEV_DEFAULT);
      submit.disabled = false;
      if (ok) { wrong = 0; sheet.close(); return H.openDeveloper(); }
      input.value = '';
      wrong += 1;
      if (wrong >= DEV_TRIES) { wrong = 0; until = A.realNow() + DEV_PAUSE; error.textContent = t('dev.wait', { n: DEV_PAUSE / 1000 }); } else error.textContent = t('dev.wrong');
      A.ui.shake(form);
    });
    setTimeout(() => input.focus(), 50);
  };

  function changeDeveloperCode() {
    const t = A.t;
    const el = A.el;
    const first = codeInput(t('dev.newCode'));
    const again = codeInput(t('dev.again'));
    const error = el('p', { class: 'form-error dev-code-error', role: 'alert' });
    const submit = el('button', { type: 'submit', class: 'btn btn-primary btn-block dev-save' }, t('common.save'));
    const form = el('form', { class: 'connect-form dev-gate', novalidate: true },
      el('p', { class: 'field-hint' }, t('dev.changeHint')), A.ui.field(t('dev.newCode'), first), A.ui.field(t('dev.again'), again), error, submit);
    const sheet = A.ui.sheet({ title: t('dev.change'), className: 'sheet-form sheet-devchange', body: [form] });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (first.value.length !== 6) { error.textContent = t('dev.six'); return A.ui.shake(form); }
      if (first.value !== again.value) { error.textContent = t('dev.mismatch'); return A.ui.shake(form); }
      A.save(DEV_KEY, await devHash(first.value));
      sheet.close();
      A.ui.toast(t('dev.changed'), 'success');
    });
  }

  /* ---------- Catatan developer ---------- */
  let taps = [];
  /* Tiga ketukan beruntun pada tulisan versi. */
  H.versionTap = function () {
    const now = Date.now();
    taps = taps.filter((at) => now - at < 1500).concat(now);
    if (taps.length >= 3) {
      taps = [];
      H.askDeveloper();
    }
  };

  const stamp = (at) => {
    const d = new Date(at);
    if (isNaN(d.getTime())) return '';
    const two = (n) => ('0' + n).slice(-2);
    return two(d.getDate()) + '/' + two(d.getMonth() + 1) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds());
  };

  function appInfo() {
    const S = A.store;
    const standalone = window.navigator.standalone === true || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    return [
      ['versi', A.VERSION + ' / server ' + (S.data.version || '?')],
      ['perangkat', A.device.type + (standalone ? ', terpasang' : ', di browser')],
      ['layar', window.innerWidth + ' x ' + window.innerHeight],
      ['zona', A.timeZone()],
      ['koneksi', (navigator.onLine === false ? 'offline' : 'online') + ', status ' + S.status],
      ['sinkron terakhir', S.lastSync ? stamp(S.lastSync) : '-'],
      ['antrean kirim', String(S.outbox.length)],
      ['notifikasi', A.push && A.push.isOn() ? 'aktif' : 'mati'],
      ['data', S.data.transactions.length + ' transaksi, ' + S.data.reminders.length + ' pengingat']
    ];
  }

  /* Isian awal transaksi manual dari notifikasi yang diabaikan: nominal, sumber,
     arah, dan waktunya ditebak; semuanya bisa diubah sebelum disimpan. */
  const LOG_ACCOUNTS = { myBCA: 'mybca', "Livin'": 'livin', BRImo: 'brimo', Jenius: 'jenius', GoPay: 'gopay', OVO: 'ovo', DANA: 'dana', ShopeePay: 'shopeepay' };
  H.amountIn = function (text) {
    const found = /(?:rp\.?|idr)\s*(\d[\d.,]*)/i.exec(String(text || ''));
    if (!found) return 0;
    const raw = found[1].replace(/[.,]+$/, '');
    const cents = /^(.*\d)[.,](\d{1,2})$/.exec(raw);
    return cents ? Number(cents[1].replace(/[.,]/g, '') + '.' + cents[2]) : Number(raw.replace(/[.,]/g, ''));
  };
  H.fromLog = function (row, settings) {
    const A = window.Arus;
    const text = String(row.text || '');
    const plain = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    let account = LOG_ACCOUNTS[row.app] || '';
    if (!account) {
      const own = A.accountList(settings).find((a) => a.active && (plain(a.name) === plain(row.app) || (row.app === 'Tokopedia Card' && /tokopedia|tokped/i.test(a.name))));
      account = own ? own.id : '';
    }
    const when = new Date(row.at);
    const known = !isNaN(when.getTime());
    const pad = (n) => String(n).padStart(2, '0');
    return {
      type: /\b(received|earned)\b|\b(terima|menerima)\b(?!\s*kasih)|diterima dari|(dana|uang) masuk|masuk ke/i.test(text) ? 'pemasukan' : 'pengeluaran',
      amount: H.amountIn(text), account: account, date: known ? A.today(when) : A.today(), time: known ? pad(when.getHours()) + ':' + pad(when.getMinutes()) : '',
      note: text.split(' | ').pop().slice(0, 120)
    };
  };

  H.openDeveloper = function () {
    const t = A.t;
    const el = A.el;
    let tab = 'app';
    let shown = '';
    let run = 0;
    const holder = el('div', { class: 'dev-body' });
    const table = (rows) => el('dl', { class: 'dev-info' }, rows.map((r) => [el('dt', null, r[0]), el('dd', null, r[1])]));
    const lines = (list) => (list.length
      ? el('ul', { class: 'dev-log' }, list.map((x) => el('li', { class: 'dev-' + x.k }, el('time', null, stamp(x.at)), el('b', null, x.k + (x.n ? ' ×' + x.n : '')), el('span', null, x.m),
        x.row ? el('button', { type: 'button', class: 'text-btn dev-add', onclick: () => addFromLog(x.row) }, A.icon('plus'), t('dev.addTx')) : null)))
      : el('p', { class: 'muted' }, t('dev.empty')));
    const asText = (info, list) => info.map((r) => r[0] + ': ' + r[1]).concat('', list.map((x) => stamp(x.at) + ' [' + x.k + '] ' + x.m + (x.n ? ' x' + x.n : ''))).join('\n');

    async function addFromLog(row) {
      const preset = H.fromLog(row, A.store.data.settings);
      const same = preset.amount && A.store.data.transactions.some((x) => x.date === preset.date && x.time === preset.time && x.amount === preset.amount);
      if (same && !await A.ui.confirm({ title: t('dev.addAgain'), text: t('dev.addAgainText'), confirmLabel: t('dev.addTx'), danger: false })) return;
      A.openTxForm({ preset: preset });
    }

    async function show() {
      const mine = ++run;
      const current = tab;
      holder.replaceChildren(el('p', { class: 'loading-line' }, el('span', { class: 'spinner' }), t('set.logLoading')));
      try {
        let nodes;
        if (current === 'tools') {
          shown = '';
          nodes = tools();
        } else if (current === 'app') {
          const list = H.entries().concat(await fromWorker()).sort((a, b) => b.at - a.at);
          const info = appInfo();
          shown = asText(info, list);
          nodes = [table(info), lines(list)];
        } else if (current === 'server') {
          const res = await A.api('devlog', {});
          const info = Object.keys(res.info).map((k) => [k, typeof res.info[k] === 'object' ? JSON.stringify(res.info[k]) : String(res.info[k] === '' ? '-' : res.info[k])]);
          const list = res.entries.map((x) => ({ at: Date.parse(x.at), k: x.k, m: x.m }));
          shown = asText(info, list);
          nodes = [table(info), lines(list)];
        } else {
          const res = await A.api('log', {});
          const list = res.rows.slice(0, 60).map((row) => ({
            at: Date.parse(row.at), k: row.status === 'tercatat' ? 'tercatat' : 'diabaikan',
            m: [row.app, row.reason, A.privacy.hidden ? A.maskText(row.text) : row.text].filter(Boolean).join(' | ').slice(0, 220),
            row: row.status !== 'tercatat' && row.reason !== 'otp' && row.reason !== 'kosong' ? row : null
          }));
          shown = list.map((x) => stamp(x.at) + ' [' + x.k + '] ' + H.scrub(x.m)).join('\n');
          nodes = [lines(list)];
        }
        if (mine === run) holder.replaceChildren(...nodes);
      } catch (e) {
        if (mine === run) holder.replaceChildren(el('p', { class: 'form-error' }, A.errorText(e.code)));
      }
    }

    /* Tab Alat: Mode Demo, simulasi lokasi, dan passcode developer. */
    function tools() {
      const box = (name, title, ...kids) => el('section', { class: 'dev-tool dev-tool-' + name }, el('h3', null, title), ...kids);
      return [
        box('demo', t('demo.title'), el('p', { class: 'field-hint' }, t('demo.hint')),
          el('button', { type: 'button', class: 'btn btn-block dev-demo ' + (A.isDemo ? 'btn-secondary' : 'btn-primary'), onclick: () => (A.isDemo ? A.demo.askExit() : A.demo.askEnter()) }, t(A.isDemo ? 'demo.off' : 'demo.on'))),
        ...A.devTools.sections(),
        box('pass', t('dev.passGroup'), el('p', { class: 'field-hint' }, t('dev.changeHint')),
          el('button', { type: 'button', class: 'btn btn-secondary btn-block dev-change', onclick: changeDeveloperCode }, A.icon('lock'), t('dev.change')))
      ];
    }

    let foot = null;
    const tabs = A.ui.segmented([{ value: 'app', label: t('dev.app') }, { value: 'server', label: 'Server' }, { value: 'notif', label: t('dev.notif') }, { value: 'tools', label: t('dev.tools') }], tab, (v) => { tab = v; foot.parentElement.hidden = v === 'tools'; show(); }, t('dev.title'));
    foot = el('div', { class: 'two-cols' });
    foot.append(
        el('button', { type: 'button', class: 'btn btn-secondary dev-copy', onclick: () => A.ui.copy(shown, t('dev.copied')) }, A.icon('copy'), t('dev.copy')),
        el('button', {
          type: 'button', class: 'btn btn-secondary dev-clear', onclick: async () => {
            if (tab === 'notif') return A.ui.toast(t('dev.keepNotif'), 'info');
            if (tab === 'server') {
              try { await A.api('devlog', { clear: true }); } catch (e) { return A.ui.toast(A.errorText(e.code), 'error'); }
            } else {
              H.clear();
              await fromWorker(true);
            }
            show();
          }
        }, A.icon('trash'), t('dev.clear')));
    A.ui.sheet({ title: t('dev.title'), className: 'sheet-form sheet-dev', body: [tabs, holder], footer: foot });
    show();
  };
})();
