/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : store.js
 * Fungsi : Data di HP, antrean saat offline, dan sinkronisasi dengan
 *          server Google Apps Script.
 * Keamanan: alamat server dan kode rahasia hanya disimpan di
 *          penyimpanan lokal perangkat ini.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const KEY = { config: 'arus.config', data: 'arus.data', outbox: 'arus.outbox', prefs: 'arus.prefs', challenge: 'arus.challenge' };

  const defaultSettings = () => ({
    lang: 'id',
    currency: 'IDR',
    /* Kurs isian sendiri: IDR untuk 1 unit. */
    rates: {},
    accounts: A.fullAccounts([]),
    cashAsExpense: false,
    askFee: false,
    trustAuto: false,
    hideEquiv: false,
    ownKeywords: [],
    customCategories: [],
    assetKinds: [],
    profile: { name: '', birthdate: '' },
    watchlist: [],
    calendarSync: false,
    income: { amount: 0, currency: 'IDR', variable: false },
    country: '',
    goals: [],
    order: {},
    onboarded: false,
    budgets: {},
    safe: { payday: 25, picks: {} },
    notify: { hour: 8, emailOn: true, email: '', defaultOffsets: [7, 3, 1], txPush: 'all', txAmount: true, monthly: true, budget: true, weekly: true }
  });
  const emptyData = () => ({
    transactions: [], held: [], shares: [], reminders: [], reminderLog: [], assets: [], debts: [], inbox: [], adjustments: [], weekly: [], calendar: {}, icons: {}, settings: defaultSettings(),
    rates: { idr: {}, updatedAt: '', error: '' }, resetAt: '',
    push: { publicKey: '', devices: 0, lastError: '' }, sheetUrl: ''
  });

  /* Perubahan satu sumber dana (sama dengan yang dilakukan server). */
  function mergeAccounts(list, patch) {
    const out = A.fullAccounts(list);
    const change = patch.account;
    if (change) {
      const i = out.findIndex((a) => a.id === change.id);
      const next = Object.assign(i < 0 ? A.blankAccount(change.id) : Object.assign({}, out[i]), change);
      if (change.opening === null) Object.assign(next, { openingDate: '', openingAt: '' });
      if (i < 0) out.push(next);
      else out[i] = next;
    }
    return patch.removeAccount ? out.filter((a) => a.id !== patch.removeAccount || A.isBuiltInAccount(a.id)) : out;
  }

  function mergeSettings(base, patch) {
    const p = patch || {};
    const out = Object.assign({}, base, p);
    out.accounts = mergeAccounts(p.accounts || base.accounts, p);
    out.notify = Object.assign({}, base.notify, p.notify || {});
    out.profile = Object.assign({}, base.profile, p.profile || {});
    out.income = Object.assign({}, base.income, p.income || {});
    out.order = Object.assign({}, base.order, p.order || {});
    out.budgets = Object.assign({}, base.budgets, p.budgets || {});
    if (p.budget) {
      if (p.budget.amount > 0) out.budgets[p.budget.id] = { amount: p.budget.amount, currency: p.budget.currency };
      else delete out.budgets[p.budget.id];
    }
    out.safe = Object.assign({}, base.safe, p.safe || {});
    out.safe.picks = Object.assign({}, base.safe && base.safe.picks, p.safe && p.safe.picks);
    if (p.safe && p.safe.pick) out.safe.picks[p.safe.pick.id] = p.safe.pick.on;
    delete out.safe.pick;
    delete out.budget;
    out.rates = Object.assign({}, base.rates, p.rates || {});
    if (p.rate) {
      if (p.rate.value > 0) out.rates[p.rate.code] = p.rate.value;
      else delete out.rates[p.rate.code];
    }
    delete out.rate;
    delete out.account;
    delete out.removeAccount;
    return out;
  }

  /* Mata uang satu sumber dana diganti: catatannya ikut berganti kode. */
  function applySettings(d, patch) {
    const change = patch.account;
    if (change && change.currency) {
      const old = A.fullAccounts(d.settings.accounts).find((a) => a.id === change.id);
      if (old && A.currencyOf(old) !== change.currency) {
        d.transactions = A.insights.relabel(d.transactions, change.id, change.currency);
        const moved = new Map(d.transactions.filter((t) => A.insights.involves(t, change.id)).map((t) => [t.id, t.currency]));
        d.reminderLog = d.reminderLog.map((x) => (moved.has(x.txId) ? Object.assign({}, x, { currency: moved.get(x.txId) }) : x));
      }
    }
    d.settings = mergeSettings(d.settings, patch);
  }

  /* Riwayat penyesuaian tampil sebelum server menjawab (server yang menyimpan). */
  function previewAdjust(d, op) {
    const c = op.patch && op.patch.account;
    if (!c || c.opening === undefined || c.opening === null || c.id === 'talangan' || !d.adjustments) return;
    const old = A.fullAccounts(d.settings.accounts).find((a) => a.id === c.id);
    if (!old || (old.opening === null && !d.transactions.some((t) => A.insights.involves(t, c.id)))) return;
    if (d.adjustments.some((x) => x.id === 'tmp-' + op.opId)) return;
    d.adjustments = d.adjustments.concat({ id: 'tmp-' + op.opId, at: c.openingAt, date: c.openingDate, account: c.id, currency: A.currencyOf(old), before: A.insights.balanceOf(d.transactions.filter((t) => t.date <= c.openingDate), old), after: c.opening, note: c.adjustNote || '' });
  }

  function normalize(data) {
    const d = Object.assign(emptyData(), data || {});
    d.settings = mergeSettings(defaultSettings(), d.settings);
    for (const key of ['transactions', 'held', 'shares', 'reminders', 'reminderLog', 'assets', 'debts', 'inbox', 'adjustments', 'weekly']) if (!Array.isArray(d[key])) d[key] = [];
    return d;
  }

  function upsert(list, item) {
    const i = list.findIndex((x) => x.id === item.id);
    if (i < 0) list.push(Object.assign({}, item));
    else list[i] = Object.assign({}, list[i], item);
  }

  /* Menerapkan perubahan ke data lokal sebelum server menjawab. */
  function applyOp(d, op) {
    switch (op.type) {
      case 'icon':
        d.icons = Object.assign({}, d.icons);
        if (op.data) d.icons[op.id] = op.data;
        else delete d.icons[op.id];
        break;
      case 'txAdd':
        if (!d.transactions.some((t) => t.id === op.tx.id)) d.transactions.push(Object.assign({}, op.tx));
        break;
      case 'txUpdate': {
        const old = d.transactions.find((t) => t.id === op.tx.id);
        /* Nominal yang diubah ikut diperbarui di riwayat pengingatnya. */
        if (old && (old.amount !== op.tx.amount || (old.fee || 0) !== (op.tx.fee || 0) || old.currency !== op.tx.currency)) {
          d.reminderLog = d.reminderLog.map((x) => (x.txId !== op.tx.id ? x : Object.assign({}, x,
            { cost: op.tx.amount, fee: op.tx.fee || 0, currency: op.tx.currency, estCost: x.currency === op.tx.currency ? x.estCost : 0 })));
        }
        upsert(d.transactions, op.tx);
        break;
      }
      case 'txDelete':
        d.transactions = d.transactions.filter((t) => t.id !== op.id);
        d.debts = d.debts.filter((x) => x.txId !== op.id).map((x) => (x.payments.some((p) => p.txId === op.id)
          ? A.debtWith(x, x.payments.filter((p) => p.txId !== op.id)) : x));
        d.inbox = d.inbox.filter((n) => !(n.kind === 'tx' && n.ref === op.id));
        break;
      case 'splitShare': {
        d.shares = d.shares || [];
        const old = d.shares.find((x) => x.id === op.billId);
        const row = { id: op.billId, token: old ? old.token : op.token, title: op.title, currency: op.currency, members: op.members, claims: old ? old.claims : {}, createdAt: old ? old.createdAt : new Date().toISOString() };
        if (old) Object.assign(old, row); else d.shares.push(row);
        break;
      }
      case 'splitClaimClear': {
        const share = (d.shares || []).find((x) => x.id === op.billId);
        if (share && share.claims) { share.claims = Object.assign({}, share.claims); delete share.claims[op.member]; }
        break;
      }
      case 'holdKeep': {
        const kept = (d.held || []).find((x) => x.id === op.id);
        if (kept) {
          d.held = d.held.filter((x) => x.id !== op.id);
          if (!d.transactions.some((x) => x.id === kept.id)) d.transactions.push(Object.assign({}, kept, { review: false, dupOf: undefined, heldAt: undefined }));
        }
        break;
      }
      case 'holdDrop': d.held = (d.held || []).filter((x) => x.id !== op.id); break;
      case 'settings': previewAdjust(d, op); applySettings(d, op.patch); break;
      case 'remAdd':
      case 'remUpdate': upsert(d.reminders, op.reminder); break;
      case 'remDelete':
        d.reminders = d.reminders.filter((r) => r.id !== op.id);
        d.inbox = d.inbox.filter((n) => !(n.kind === 'rem' && n.ref === op.id));
        break;
      case 'assetAdd':
      case 'assetUpdate': upsert(d.assets, op.asset); break;
      case 'assetDelete': d.assets = d.assets.filter((a) => a.id !== op.id); break;
      case 'debtAdd':
      case 'debtUpdate': upsert(d.debts, op.debt); break;
      case 'debtDelete': d.debts = d.debts.filter((x) => x.id !== op.id); break;
      case 'inboxRead':
        d.inbox = d.inbox.map((n) => (!n.read && (op.all || (op.ids || []).includes(n.id)) ? Object.assign({}, n, { read: true }) : n));
        break;
      case 'remComplete': {
        d.inbox = d.inbox.map((n) => (n.kind === 'rem' && n.ref === op.id && !n.read ? Object.assign({}, n, { read: true }) : n));
        const rem = d.reminders.find((r) => r.id === op.id);
        if (op.tx && !d.transactions.some((t) => t.id === op.tx.id)) d.transactions.push(Object.assign({}, op.tx));
        if (!d.reminderLog.some((x) => x.id === op.entry.id)) {
          const txId = op.tx ? op.tx.id : op.entry.txId || '';
          /* Transaksi yang sudah dicatat sendiri lalu dikaitkan. */
          if (!op.tx && txId) d.transactions = d.transactions.map((t) => (t.id === txId ? Object.assign({}, t, { reminderId: op.id }) : t));
          d.reminderLog.push(Object.assign({
            reminderId: op.id, title: rem ? rem.title : '', dueDate: rem ? rem.dueDate : ''
          }, op.entry, { txId: txId, action: op.action === 'batal' ? 'batal' : '' }));
          if (rem) {
            if (op.nextDue && op.archive && op.action !== 'batal' && !d.reminders.some((r) => r.id === op.archive.id)) {
              d.reminders.push(Object.assign({}, rem, { id: op.archive.id, status: 'selesai', autoNext: false, autoDebit: false, debitAccount: '', debitHold: '' }));
              /* Duplikat lampiran dibuat server; muncul setelah sinkron. */
              delete rem.attachments;
            }
            if (op.nextDue) { rem.dueDate = op.nextDue; rem.anchor = op.nextAnchor || ''; rem.status = 'aktif'; }
            else rem.status = op.action === 'batal' ? 'batal' : 'selesai';
            rem.debitHold = '';
          }
        }
        break;
      }
    }
  }

  const S = (A.store = {
    config: A.load(KEY.config, null),
    data: normalize(A.load(KEY.data, null)),
    outbox: A.load(KEY.outbox, []) || [],
    status: 'idle',
    errorCode: '',
    lastSync: 0,
    onBackgroundError: null,
    onDataReset: null
  });
  S.applyOp = applyOp;
  S.fresh = () => emptyData();
  /* Salinan Selesai ('ar-' + id riwayat) berbagi riwayat dengan pengingat asalnya. */
  A.seriesOf = (id) => {
    const x = String(id).startsWith('ar-') && S.data.reminderLog.find((i) => 'ar-' + i.id === id);
    return x ? x.reminderId : id;
  };
  /* Jadwal tetap yang sudah lewat dimajukan (server melakukan hal yang sama). */
  S.roll = () => { S.data.reminders = window.ArusReminder.rolled(S.data.reminders, A.today()); };
  S.roll();

  A.prefs = Object.assign({ lang: '', hideOnOpen: true, hidden: true, period: 'month', from: '', to: '', account: '', pushEndpoint: '', lockCards: true, noCensor: false }, A.load(KEY.prefs, {}));
  A.savePrefs = () => A.save(KEY.prefs, A.prefs);

  const listeners = [];
  S.subscribe = (fn) => {
    listeners.push(fn);
    return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  };
  S.emit = () => listeners.slice().forEach((fn) => fn());
  S.persist = () => {
    S.roll();
    A.save(KEY.data, S.data);
    A.save(KEY.outbox, S.outbox);
  };

  /* ---------- Panggilan server ---------- */
  class ApiError extends Error {
    constructor(code, message) {
      super(message || code);
      this.code = code;
    }
  }
  A.ApiError = ApiError;

  A.api = async function (action, payload, config, timeout) {
    try {
      return await request(action, payload, config, timeout);
    } catch (e) {
      if (A.log) A.log('api', action + ': ' + (e.code || e.name) + (e.message && e.message !== e.code ? ', ' + e.message : ''));
      throw e;
    }
  };

  async function request(action, payload, config, timeout) {
    /* Mode Demo tidak pernah menyentuh jaringan. */
    if (A.isDemo) return A.demo.server(action, payload || {});
    const cfg = config || S.config;
    if (!cfg) throw new ApiError('not_connected');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout || 45000);
    let text;
    try {
      const response = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({}, payload, { token: cfg.token, action: action, tz: A.timeZone() })),
        signal: controller.signal,
        redirect: 'follow',
        cache: 'no-store'
      });
      text = await response.text();
    } catch (e) {
      throw new ApiError(navigator.onLine === false ? 'offline' : 'network');
    } finally {
      clearTimeout(timer);
    }
    let json;
    try { json = JSON.parse(text); } catch (e) { throw new ApiError('bad_response'); }
    if (!json || !json.ok) throw new ApiError((json && json.error) || 'server_error', json && json.message);
    return json;
  }

  /* ---------- Sinkronisasi ---------- */
  const waiting = new Map();
  let running = null;
  let again = false;
  /* Sedang menghapus atau mengimpor data: sinkron lain menunggu. */
  let busy = false;

  /* Data di server sudah dihapus: salinan turunannya di HP ini ikut dibuang. */
  function forgetCopies() {
    A.save('arus.topup', null);
    if (A.assets) A.assets.forget();
    if (A.attachments) A.attachments.clear();
    A.prefs.account = '';
    A.savePrefs();
  }

  function settle(op, result) {
    const resolve = waiting.get(op.opId);
    if (resolve) {
      waiting.delete(op.opId);
      resolve(result);
    } else if (!result.ok && !result.queued && result.error !== 'data_reset' && S.onBackgroundError) {
      S.onBackgroundError(result);
    }
  }

  async function loop() {
    do {
      again = false;
      const config = S.config;
      const batch = S.outbox.slice(0, 100);
      /* Penanda penghapusan data terakhir yang sudah diketahui HP ini. */
      const known = S.data.version ? S.data.resetAt || '' : undefined;
      S.status = 'syncing';
      S.emit();
      try {
        const res = await A.api('sync', { ops: batch, reset: known });
        if (S.config !== config) return;
        const done = new Map((res.results || []).map((r) => [r.opId, r]));
        batch.forEach((op) => {
          const r = done.get(op.opId);
          if (r && !r.ok && A.log) A.log('simpan', op.type + ' ditolak: ' + r.error);
        });
        S.outbox = S.outbox.filter((op) => !done.has(op.opId));
        /* Dihapus dari perangkat lain: semua antrean dibuat sebelum HP ini tahu. */
        const wiped = known !== undefined && (res.data.resetAt || '') !== known;
        const dropped = wiped ? S.outbox : [];
        if (wiped) {
          S.outbox = [];
          forgetCopies();
        }
        const next = normalize(res.data);
        S.outbox.forEach((op) => applyOp(next, op));
        S.data = next;
        S.status = 'ok';
        S.errorCode = '';
        S.lastSync = Date.now();
        S.persist();
        S.emit();
        let lost = dropped.length;
        batch.forEach((op) => {
          const r = done.get(op.opId);
          if (!r) return;
          if (r.error === 'data_reset') lost++;
          settle(op, r.ok ? { ok: true } : { ok: false, error: r.error });
        });
        dropped.forEach((op) => settle(op, { ok: false, error: 'data_reset' }));
        if (lost && S.onDataReset) S.onDataReset(lost);
        if (S.outbox.length && done.size) again = true;
      } catch (err) {
        if (S.config !== config) return;
        const code = err.code || 'server_error';
        /* Dikeluarkan dari perangkat lain: salinan data di sini dihapus. */
        if (code === 'device_removed') {
          S.outbox.forEach((op) => settle(op, { ok: false, error: code }));
          again = false;
          S.disconnect();
          if (S.onRemoved) S.onRemoved();
          return;
        }
        S.status = code === 'offline' || code === 'network' ? 'offline' : code === 'unauthorized' ? 'auth' : code === 'verify_device' ? 'verify' : 'error';
        S.errorCode = code;
        S.persist();
        S.emit();
        S.outbox.forEach((op) => settle(op, { ok: false, queued: true, error: code }));
        again = false;
      }
    } while (again && S.config);
  }

  S.sync = function () {
    if (!S.config || busy) return Promise.resolve();
    if (running) {
      again = true;
      return running;
    }
    running = loop().finally(() => { running = null; });
    return running;
  };

  /* Menyimpan perubahan: langsung tampil, lalu dikirim ke server. */
  S.enqueueMany = function (ops) {
    const results = ops.map((op) => {
      op.opId = A.uid();
      applyOp(S.data, op);
      S.outbox.push(op);
      return new Promise((resolve) => waiting.set(op.opId, resolve));
    });
    S.persist();
    S.emit();
    S.sync();
    /* Satu hasil untuk semuanya: kegagalan paling serius yang dilaporkan. */
    return Promise.all(results).then((list) => list.find((r) => !r.ok && !r.queued) || list.find((r) => !r.ok) || { ok: true });
  };
  S.enqueue = (op) => S.enqueueMany([op]);

  /* Menghapus semua data di server (pengaturan dan login tetap), lalu di HP. */
  S.wipe = async function () {
    const config = S.config;
    if (!config) throw new ApiError('not_connected');
    while (running) await running;
    busy = true;
    let res;
    try {
      res = await A.api('wipe', { confirm: 'HAPUS-SEMUA-DATA' }, config, 180000);
      if (S.config !== config) return res;
      const dropped = S.outbox;
      S.outbox = [];
      forgetCopies();
      S.data = normalize(res.data);
      S.status = 'ok';
      S.errorCode = '';
      S.lastSync = Date.now();
      S.persist();
      S.emit();
      dropped.forEach((op) => settle(op, { ok: true }));
    } finally {
      busy = false;
    }
    return res;
  };

  /* Impor data: server menambahkan isi cadangan yang belum ada. Aman diulang. */
  S.restore = async function (backup) {
    const config = S.config;
    if (!config) throw new ApiError('not_connected');
    /* Perubahan yang masih antre dikirim dulu, supaya ikut diperhitungkan. */
    await S.sync();
    while (running) await running;
    busy = true;
    let res;
    try {
      res = await A.api('restore', { confirm: 'PULIHKAN-DATA', backup: backup }, config, 300000);
      if (S.config !== config) return res;
      if (A.assets) A.assets.forget();
      const next = normalize(res.data);
      S.outbox.forEach((op) => applyOp(next, op));
      S.data = next;
      S.status = 'ok';
      S.errorCode = '';
      S.lastSync = Date.now();
      S.persist();
      S.emit();
    } finally {
      busy = false;
    }
    S.sync();
    return res;
  };

  A.isServerUrl = (url) => /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/.test(url);

  /* ---------- Menyambungkan dan memverifikasi perangkat ---------- */
  const who = () => ({ lang: A.lang, device: A.device.type });
  /* Permintaan kode yang sedang menunggu. Disimpan supaya tidak hilang saat pindah ke
     aplikasi email; tiketnya tidak berguna tanpa kode dari email. */
  const asChallenge = (url, r) => ({ url: url, ticket: r.ticket, email: String(r.email || ''), until: Date.now() + (r.minutes || 10) * 60000 });
  S.challenge = function () {
    const c = A.load(KEY.challenge, null);
    return c && c.ticket && A.isServerUrl(c.url) && c.until > Date.now() ? c : null;
  };
  S.keepChallenge = (c) => A.save(KEY.challenge, c || null);

  async function adopt(config) {
    S.config = config;
    A.save(KEY.config, config);
    S.data = emptyData();
    S.outbox = [];
    S.persist();
    await S.sync();
  }

  /* Hasilnya permintaan kode bila server meminta verifikasi; kosong bila sudah tersambung. */
  S.connect = async function (url, token) {
    const config = { url: String(url || '').trim(), token: String(token || '').trim() };
    if (!A.isServerUrl(config.url)) throw new ApiError('bad_url');
    const hello = await A.api('ping', {}, config);
    if (hello.verify) return asChallenge(config.url, await A.api('loginStart', who(), config));
    await adopt(config);
    return null;
  };

  /* Perangkat yang sudah tersambung dengan kode rahasia saja (sebelum 1.8.1). */
  S.askCode = async () => asChallenge(S.config.url, await A.api('loginStart', who(), S.config));

  const asked = (e) => (e.code === 'lock_code_expired' ? new ApiError('login_expired') : e);

  S.resendCode = async function (c) {
    try {
      return asChallenge(c.url, await A.api('loginStart', Object.assign({ ticket: c.ticket }, who()), { url: c.url, token: '' }));
    } catch (e) { throw asked(e); }
  };

  S.confirmCode = async function (c, code) {
    let res;
    try {
      res = await A.api('loginConfirm', Object.assign({ ticket: c.ticket, code: String(code || '').trim() }, who()), { url: c.url, token: '' });
    } catch (e) { throw asked(e); }
    S.keepChallenge(null);
    const config = { url: c.url, token: res.key };
    if (S.config && S.config.url === c.url) {
      /* Hanya kuncinya yang diganti: data dan antrean di HP tetap. */
      while (running) await running;
      S.config = config;
      A.save(KEY.config, config);
      S.errorCode = '';
      await S.sync();
    } else {
      await adopt(config);
    }
  };

  /* Kode sambung dari menu AROES di spreadsheet: "AROES1.[domain:]idDeployment.rahasia".
     Alamatnya selalu disusun di script.google.com. Menerima juga tautan utuhnya. */
  A.readPairCode = function (text) {
    const m = /AROES1\.(?:([A-Za-z0-9.-]+):)?([A-Za-z0-9_-]{8,})\.([a-f0-9]{32})(?![A-Za-z0-9])/.exec(String(text || '').replace(/\s+/g, ''));
    if (!m) return null;
    return { url: 'https://script.google.com/' + (m[1] ? 'a/macros/' + m[1] + '/' : 'macros/') + 's/' + m[2] + '/exec', secret: m[3], code: m[0] };
  };

  S.pair = async function (text) {
    const pair = A.readPairCode(text);
    if (!pair) throw new ApiError('bad_pair');
    let got;
    try {
      got = await A.api('pair', Object.assign({ code: pair.secret }, who()), { url: pair.url, token: '' });
    } catch (e) {
      /* Server lama tidak mengenal kode sambung dan menolaknya sebagai tanpa izin. */
      if (e.code === 'unauthorized') throw new ApiError('pair_old_server');
      throw e;
    }
    if (got.verify) return asChallenge(pair.url, got);
    return S.connect(pair.url, got.token);
  };

  S.asChallenge = (r) => asChallenge(S.config.url, r);

  S.disconnect = function () {
    S.config = null;
    S.data = emptyData();
    S.outbox = [];
    S.status = 'idle';
    A.save(KEY.config, null);
    A.save(KEY.data, null);
    A.save(KEY.outbox, null);
    A.save('arus.topup', null);
    S.keepChallenge(null);
    if (A.assets) A.assets.forget();
    S.emit();
  };
})();
