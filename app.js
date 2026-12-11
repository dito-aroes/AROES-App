/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : app.js
 * Fungsi : Kerangka aplikasi: layar sambungan, bilah atas (notifikasi,
 *          riwayat, pengaturan), navigasi bawah dengan tombol Tambah
 *          Transaksi di tengah, dan pemasangan service worker.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const S = A.store;
  const R = window.ArusReminder;
  const el = A.el;
  /* Dua menu di kiri dan dua di kanan tombol Tambah. */
  const NAV = [
    ['beranda', 'navHome', 'nav.home'], ['dana', 'wallet', 'nav.funds'],
    ['grafik', 'navChart', 'nav.charts'], ['pengingat', 'navReminder', 'nav.reminders']
  ];
  /* Riwayat, Notifikasi, dan Pengaturan dibuka lewat tombol di bilah atas. */
  const ROUTES = NAV.map((n) => n[0]).concat('riwayat', 'notif', 'atur');
  /* Halaman yang tampil penuh: tanpa bilah atas dan navigasi, dengan tombol kembali. */
  const FOCUS = ['notif', 'atur'];
  const host = document.getElementById('app');
  const draft = { url: '', token: '', pair: '', here: false };
  let route = 'beranda';
  let lastMain = 'beranda';
  let shell = null;
  let connecting = false;
  let signature = '';
  let waitingFocus = false;
  let pending = null;
  let deviceTimer = 0;
  let refreshedAt = 0;

  A.lang = A.prefs.lang || 'id';
  /* Safari di iPhone mengabaikan user-scalable=no untuk cubitan; yang ini menahannya. */
  ['gesturestart', 'gesturechange'].forEach((name) => document.addEventListener(name, (e) => e.preventDefault(), { passive: false }));
  A.privacy.hidden = A.prefs.noCensor ? false : A.prefs.hideOnOpen ? true : !!A.prefs.hidden;
  document.documentElement.lang = A.lang;

  /* ---------- Sensor nominal ---------- */
  function setHidden(value) {
    A.privacy.hidden = value;
    A.prefs.hidden = value;
    A.savePrefs();
    if (shell) A.refresh();
    document.dispatchEvent(new Event('arus-privacy'));
  }
  A.togglePrivacy = () => setHidden(!A.privacy.hidden);
  /* Sensor dimatikan permanen di perangkat ini, atau dipakai lagi. */
  A.setCensor = (on) => {
    A.prefs.noCensor = !on;
    setHidden(!!on);
  };

  /* ---------- Tautan sambung (#sambung=KODE) ---------- */
  /* Kodenya langsung dibuang dari alamat supaya tidak tertinggal di riwayat browser.
     Tidak pernah menyambungkan sendiri: pemilik HP yang menekan tombolnya. */
  let invite = null;
  function takeInvite() {
    if (!/^#sambung=/.test(location.hash)) return false;
    invite = A.readPairCode(location.hash.slice('#sambung='.length));
    history.replaceState(null, '', location.pathname + location.search);
    /* Tautan baru menggantikan permintaan kode yang masih menunggu. */
    if (invite && !S.config) S.keepChallenge(null);
    if (S.config) {
      invite = null;
      A.ui.toast(A.t('pair.already'), 'info', 5000);
    } else if (!invite) {
      A.ui.toast(A.t('err.bad_pair'), 'error', 5000);
    } else {
      draft.pair = invite.code;
    }
    return true;
  }

  /* ---------- Rute ---------- */
  function parseHash() {
    const parts = location.hash.replace(/^#/, '').split('/');
    route = ROUTES.includes(parts[0]) ? parts[0] : 'beranda';
    A.settingsPage = route === 'atur' ? parts[1] || '' : '';
    /* Ketukan pada peringatan anggaran: tab dana, bulan ini. */
    if (route === 'grafik' && parts[1] === 'anggaran') {
      A.budgetView();
      history.replaceState(null, '', '#grafik');
    }
    if (!FOCUS.includes(route)) lastMain = route;
    /* Ketukan pada notifikasi ringkasan mingguan. */
    if (route === 'notif' && parts[1] === 'minggu') setPending('minggu', parts[2] || '');
    if ((route === 'pengingat' || route === 'riwayat' || route === 'dana') && parts[1]) setPending(route, parts[1]);
  }
  A.go = function (name) {
    if (location.hash === '#' + name) {
      route = name.split('/')[0];
      A.refresh();
      window.scrollTo(0, 0);
    } else {
      location.hash = name;
    }
  };

  A.back = () => A.go(lastMain);
  A.pageHead = (title, action) => el('div', { class: 'page-head with-back' },
    el('button', { type: 'button', class: 'back-btn', 'aria-label': A.t('common.back'), onclick: A.back }, A.icon('back')),
    el('h1', null, title), action || null);

  /* Membuka transaksi atau pengingat yang diketuk dari notifikasi. */
  function setPending(kind, id) {
    const want = { kind: kind, id: id };
    pending = want;
    S.sync().then(() => {
      openPending();
      if (pending === want && shell && S.status === 'ok') {
        pending = null;
        history.replaceState(null, '', '#' + (kind === 'minggu' ? 'notif' : kind));
        A.ui.toast(A.t(kind === 'riwayat' ? 'open.txGone' : kind === 'dana' ? 'open.accGone' : kind === 'minggu' ? 'wk.gone' : 'open.remGone'), 'info');
      }
    });
  }
  function openPending() {
    if (!pending || !shell) return;
    const want = pending;
    if (want.kind === 'minggu') {
      if (!A.weekly.find(want.id)) return;
      pending = null;
      history.replaceState(null, '', '#notif');
      if (A.onboard.isOpen()) return;
      A.ui.closeAll();
      return A.weekly.open(want.id);
    }
    if (want.kind === 'dana' && want.id === 'cocok') {
      pending = null;
      history.replaceState(null, '', '#dana');
      A.ui.closeAll();
      return A.openSyncList();
    }
    const found = (want.kind === 'riwayat' ? S.data.transactions : want.kind === 'dana' ? A.accountList(S.data.settings) : S.data.reminders).find((x) => x.id === want.id);
    if (!found) return;
    pending = null;
    history.replaceState(null, '', '#' + want.kind);
    /* Panel lain ditutup dulu supaya yang diketuk tampil paling depan. */
    A.ui.closeAll();
    if (want.kind === 'riwayat') A.openTxForm({ tx: found });
    else if (want.kind === 'dana') A.openAccountSheet(want.id);
    else A.openReminderForm({ reminder: found });
  }

  function openTarget(target) {
    if (!target) return;
    if (location.hash === '#' + target) {
      parseHash();
      openPending();
    } else {
      location.hash = target;
    }
  }
  /* Titipan dari service worker, dibaca sekali lagi sesaat kemudian karena
     penulisannya bisa selesai sesudah aplikasi tampil. */
  function checkTapped() {
    const take = () => A.push.takePending().then((target) => { if (target) openTarget(target); });
    take();
    setTimeout(take, 900);
  }

  /* Yang lewat jatuh tempo ditagih setiap kali aplikasi dibuka lagi. */
  const asked = new Set();
  function promptOverdue() {
    if (!shell || connecting || pending || A.ui.hasLayer() || A.lock.sealed()) return;
    /* Tunggu jawaban server dulu: mungkin sudah diselesaikan di tempat lain. */
    if (!S.lastSync && S.status !== 'offline') return;
    const items = A.overdueReminders();
    const key = (r) => r.id + '|' + r.dueDate;
    if (!items.some((r) => !asked.has(key(r)))) return;
    items.forEach((r) => asked.add(key(r)));
    A.openActionSheet();
  }

  /* Pertama kali dipakai: pilih Tokopedia atau Shopee untuk uang elektronik.
     Ditutup tanpa memilih tidak ditanyakan lagi sampai aplikasi dibuka ulang. */
  let storeAsked = false;
  /* Dikeluarkan lewat daftar perangkat: notifikasi dan salinannya ikut dibersihkan. */
  S.onRemoved = () => {
    A.push.disable().catch((e) => console.warn(e));
    A.push.clearSnapshot().catch((e) => console.warn(e));
    A.push.updateBadge(0);
    A.ui.closeAll();
    A.ui.toast(A.t('dev.removedHere'), 'error', 10000);
  };
  /* ---------- Apps Script tertinggal ---------- */
  const RAW = 'https://raw.githubusercontent.com/dito-aroes/AROES-App/main/server/';
  const ALL_FILES = ['Code', 'Parser', 'Foto', 'Lampiran', 'Pengingat', 'Push', 'Kurs', 'Aset', 'Utang', 'Kalender', 'Bantuan', 'Mingguan', 'Pasang'];
  const serverBehind = () => A.serverTooOld(S.data.version, A.SERVER_LATEST);
  /* Fitur utama yang baru aktif setelah server diperbarui, dari yang terbaru. Setiap
     rilis yang mengubah .gs dengan fitur baru menambah satu baris di sini. Rilis
     yang hanya perbaikan tidak perlu: teks bawaan yang tampil. */
  const WHATS_NEW = [
    ['1.36.0', 'new.share'], ['1.35.0', 'new.tempLimit'], ['1.34.0', 'new.held'], ['1.33.2', 'new.remAll'], ['1.33.0', 'new.debts'], ['1.32.0', 'new.catIcons'], ['1.31.0', 'new.walletTx'], ['1.30.0', 'new.icons'], ['1.28.0', 'new.topupFee'], ['1.25.0', 'new.double'], ['1.25.0', 'new.bcaCard'],
    ['1.24.0', 'new.spaylater'], ['1.23.0', 'new.cardBill'], ['1.21.0', 'new.order'], ['1.20.0', 'new.weekly']
  ];
  const WHATS_NEW_SHOWN = 4;
  function whatsNew(have) {
    const keys = WHATS_NEW.filter((x) => A.serverTooOld(have, x[0])).slice(0, WHATS_NEW_SHOWN).map((x) => x[1]);
    return el('div', { class: 'srv-whatsnew' },
      el('h3', null, A.t('new.title', { version: A.SERVER_LATEST })),
      el('ul', null, (keys.length ? keys : ['new.default']).map((key) => el('li', null, A.t(key)))));
  }
  function openServerUpdate() {
    const t = A.t;
    const files = A.serverTooOld(S.data.version, '1.8.2') ? ALL_FILES
      : A.serverTooOld(S.data.version, '1.16.1') ? ['Code', 'Parser', 'Aset', 'Pengingat', 'Push', 'Mingguan', 'Pasang']
        : A.serverTooOld(S.data.version, '1.20.0') ? ['Code', 'Parser', 'Pengingat', 'Push', 'Mingguan']
          : A.serverTooOld(S.data.version, '1.23.0') ? ['Code', 'Parser', 'Push']
          : A.serverTooOld(S.data.version, '1.31.0') ? ['Code', 'Parser']
            : A.serverTooOld(S.data.version, '1.33.0') ? ['Code', 'Parser', 'Foto', 'Utang', 'Pengingat']
              : A.serverTooOld(S.data.version, '1.33.1') ? ['Code', 'Parser', 'Foto', 'Pengingat']
                : A.serverTooOld(S.data.version, '1.33.2') ? ['Code', 'Parser', 'Foto', 'Pengingat']
                  : A.serverTooOld(S.data.version, '1.33.5') ? ['Code', 'Parser', 'Foto', 'Pengingat']
                    : A.serverTooOld(S.data.version, '1.33.6') ? ['Code', 'Parser', 'Pengingat', 'Mingguan']
                      : A.serverTooOld(S.data.version, '1.35.0') ? ['Code', 'Pengingat', 'Mingguan']
                        : ['Code', 'Utang'];
    let sheet = null;
    sheet = A.ui.sheet({
      title: t('srv.title'),
      className: 'sheet-form sheet-server',
      body: [
        el('p', { class: 'sheet-lead' }, t('srv.lead', { have: S.data.version, need: A.SERVER_LATEST })),
        whatsNew(S.data.version),
        el('p', { class: 'field-hint' }, t('srv.safe')),
        el('ol', { class: 'srv-steps' },
          el('li', null, t('srv.step1')),
          el('li', null, t('srv.step2'),
            el('ul', { class: 'srv-files' }, files.map((name) => el('li', null,
              el('strong', null, name),
              el('button', { type: 'button', class: 'btn btn-small btn-secondary srv-copy', dataset: { file: name }, onclick: () => A.ui.copy(RAW + name + '.gs', t('srv.copied', { name: name })) }, t('srv.copy')),
              el('a', { class: 'btn btn-small btn-secondary', href: RAW + name + '.gs', target: '_blank', rel: 'noopener noreferrer' }, t('srv.open')))))),
          files.includes('Mingguan') ? el('li', { class: 'srv-new' }, t('srv.newFile', { name: 'Mingguan' })) : null,
          el('li', null, t('srv.step3')),
          el('li', null, t('srv.step4')),
          el('li', null, t('srv.step5')))
      ],
      footer: el('button', { type: 'button', class: 'btn btn-primary btn-block srv-later', onclick: () => sheet.close() }, t('srv.later'))
    });
  }
  A.serverUpdate = { behind: serverBehind, open: openServerUpdate };
  /* Paling sering sekali sehari per HP, dan tidak menimpa panel lain. */
  function promptServer() {
    if (!shell || connecting || pending || S.status !== 'ok' || !S.lastSync || A.ui.hasLayer() || A.lock.sealed() || !serverBehind()) return;
    const stamp = A.today() + ' ' + A.SERVER_LATEST;
    if (A.prefs.serverNag === stamp) return;
    A.prefs.serverNag = stamp;
    A.savePrefs();
    openServerUpdate();
  }

  /* Pembaruan website: sekali per versi baru, berisi yang baru per halaman. Rilis
     yang hanya perbaikan tidak perlu baris di sini; teks bawaan yang tampil. */
  const WEB_NEW = [
    ['1.33.0', 'add', 'web.look'], ['1.33.0', 'funds', 'web.fundsFold'], ['1.33.0', 'assets', 'web.assetsFold'], ['1.33.0', 'charts', 'web.chartsOrder'], ['1.33.0', 'add', 'web.fee'], ['1.33.1', 'history', 'web.amounts'], ['1.34.0', 'add', 'web.keypad'], ['1.34.0', 'add', 'web.catIcons']
    , ['1.35.0', 'funds', 'web.sourceIcon'], ['1.35.0', 'funds', 'web.cardCheck'], ['1.35.0', 'funds', 'web.mainEqual'], ['1.35.0', 'settings', 'web.faq'], ['1.38.0', 'add', 'web.split'], ['1.38.0', 'home', 'web.iowe'], ['1.38.2', 'add', 'web.rowTidy'], ['1.39.0', 'funds', 'web.oneOwed'], ['1.39.0', 'charts', 'web.chartsRow'], ['1.45.0', 'add', 'web.shareLink'], ['1.45.0', 'reminders', 'web.remEquiv']
  ];
  function promptWeb() {
    if (!shell || connecting || pending || S.status !== 'ok' || !S.lastSync || A.ui.hasLayer() || A.lock.sealed()) return;
    const seen = A.prefs.webSeen || (S.data.transactions.length ? '1.32.1' : A.VERSION);
    if (!A.serverTooOld(seen, A.VERSION)) return;
    A.prefs.webSeen = A.VERSION;
    A.savePrefs();
    const t = A.t;
    const fresh = WEB_NEW.filter((x) => A.serverTooOld(seen, x[0]));
    const areas = [];
    fresh.forEach((x) => { if (!areas.includes(x[1])) areas.push(x[1]); });
    let sheet = null;
    sheet = A.ui.sheet({
      title: t('web.title'),
      className: 'sheet-form sheet-server',
      body: [
        el('p', { class: 'sheet-lead' }, t('web.lead', { version: A.VERSION })),
        el('div', { class: 'srv-whatsnew' },
          el('h3', null, t('new.title', { version: A.VERSION })),
          areas.length ? areas.map((area) => el('div', null, el('strong', null, t('web.area.' + area)),
            el('ul', null, fresh.filter((x) => x[1] === area).map((x) => el('li', null, t(x[2])))))) : el('ul', null, el('li', null, t('new.default'))))
      ],
      footer: el('button', { type: 'button', class: 'btn btn-primary btn-block web-ok', onclick: () => sheet.close() }, t('web.ok'))
    });
  }

  /* Isian awal: sekali, sesudah data server diterima. Pemilik lama juga
     melihatnya sekali, sudah terisi dengan datanya. */
  function promptOnboard() {
    if (!shell || connecting || pending || A.ui.hasLayer() || A.lock.sealed()) return;
    if (S.status !== 'ok' || !S.lastSync || !A.onboard.needed()) return;
    A.onboard.open();
  }

  function promptStore() {
    if (A.onboard.needed()) return;
    if (storeAsked || A.cards.chosen() || !shell || connecting || pending || A.ui.hasLayer() || A.lock.sealed()) return;
    if (!S.lastSync && S.status !== 'offline') return;
    storeAsked = true;
    A.cards.askStore();
  }

  /* Susunan berganti saat jendela laptop melebar atau menyempit; grafik juga
     digambar ulang karena lebarnya dihitung saat digambar. */
  function watchWidth() {
    let width = window.innerWidth;
    let timer = 0;
    A.onWideChange(() => { width = window.innerWidth; if (shell) A.refresh(); });
    window.addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (window.innerWidth === width) return;
        width = window.innerWidth;
        if (shell && route === 'grafik') scheduleView();
      }, 200);
    });
  }
  watchWidth();

  /* ---------- Layar sambungan ---------- */
  const iosBrowser = () => /iphone|ipad/.test(A.device.type) && !A.installed();

  /* Safari di iPhone menyimpan terpisah dari aplikasi di layar utama: kodenya
     disalin dulu, lalu ditempel di aplikasi yang sudah dipasang. */
  function handoffScreen() {
    const t = A.t;
    const code = el('textarea', { class: 'pair-code', readonly: true, rows: 4, 'aria-label': t('pair.label') });
    code.value = invite.code;
    const copy = el('button', { type: 'button', class: 'btn btn-primary btn-block pair-copy', onclick: async () => {
      try { await navigator.clipboard.writeText(invite.code); A.ui.toast(t('pair.copied'), 'success'); } catch (e) { code.focus(); code.select(); A.ui.toast(t('pair.copyByHand'), 'info', 5000); }
    } }, t('pair.copy'));
    host.replaceChildren(el('main', { class: 'connect pair-handoff' },
      A.brand(true),
      el('h1', null, t('pair.iosTitle')),
      el('ol', { class: 'pair-steps' }, ['pair.ios1', 'pair.ios2', 'pair.ios3'].map((k) => el('li', null, t(k)))),
      code, copy,
      el('button', { type: 'button', class: 'btn btn-secondary btn-block pair-here', onclick: () => { draft.here = true; connectScreen(); } }, t('pair.here'))));
  }

  /* ---------- Kode verifikasi dari email ---------- */
  /* Dipakai saat menyambung baru dan untuk perangkat lama yang belum diverifikasi.
     "confirm" menerima (permintaan, kode, tombol, pesan, formulir). */
  function codeForm(challenge, confirm, cancel) {
    const t = A.t;
    let current = challenge;
    const input = el('input', { class: 'verify-code', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, placeholder: '······', 'aria-label': t('verify.code') });
    const error = el('p', { class: 'form-error verify-error', role: 'alert' });
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 6); error.textContent = ''; });
    const sent = el('p', { class: 'verify-sent' }, t('verify.sent', { email: current.email }));
    const submit = el('button', { type: 'submit', class: 'btn btn-primary btn-block' }, t('verify.button'));
    const resend = el('button', { type: 'button', class: 'btn btn-secondary btn-block verify-resend' }, t('verify.resend'));
    resend.addEventListener('click', async () => {
      resend.disabled = true;
      error.textContent = '';
      try {
        current = await S.resendCode(current);
        S.keepChallenge(current);
        input.value = '';
        A.ui.toast(t('verify.resent'), 'success');
      } catch (e) { error.textContent = A.errorText(e.code); }
      resend.disabled = false;
    });
    const form = el('form', { class: 'connect-form verify-form', novalidate: true },
      sent, el('p', { class: 'field-hint verify-warn' }, t('verify.warn')),
      A.ui.field(t('verify.code'), input), error, submit, resend,
      el('button', { type: 'button', class: 'btn btn-quiet btn-block verify-cancel', onclick: () => { S.keepChallenge(null); cancel(); } }, t('common.cancel')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value.length !== 6) { error.textContent = t('verify.six'); A.ui.shake(form); return; }
      confirm(current, input.value, submit, error, form);
    });
    return form;
  }

  /* Satu jalur untuk kedua cara menyambung. */
  async function join(connect, button, label, error, shaken) {
    if (connecting) return;
    connecting = true;
    button.disabled = true;
    error.textContent = '';
    button.textContent = A.t('connect.connecting');
    try {
      const challenge = await connect();
      connecting = false;
      invite = null;
      if (challenge) {
        S.keepChallenge(challenge);
        Object.assign(draft, { pair: '', here: false });
        connectScreen();
        return;
      }
      Object.assign(draft, { url: '', token: '', pair: '', here: false });
      /* Passcode wajib dibuat sebelum masuk. */
      A.lock.onStart();
      start();
      A.ui.toast(A.t('connect.done'), 'success');
      if (S.status === 'ok' && S.data.settings.lang !== A.lang) S.enqueue({ type: 'settings', patch: { lang: A.lang } });
    } catch (err) {
      connecting = false;
      button.disabled = false;
      button.textContent = label;
      error.textContent = A.errorText(err.code);
      A.ui.shake(shaken);
    }
  }

  function pairForm() {
    const t = A.t;
    const code = el('textarea', { class: 'pair-code', rows: 3, autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: 'AROES1.…' });
    code.value = draft.pair;
    code.addEventListener('input', () => { draft.pair = code.value; error.textContent = ''; });
    const error = el('p', { class: 'form-error pair-error', role: 'alert' });
    const submit = el('button', { type: 'submit', class: 'btn btn-primary btn-block' }, t('pair.button'));
    const form = el('form', { class: 'connect-form pair-form', novalidate: true },
      A.ui.field(t('pair.label'), code, t('pair.hint')),
      el('p', { class: 'field-hint pair-warn' }, t('pair.warn')), error, submit);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      join(() => S.pair(code.value), submit, t('pair.button'), error, form);
    });
    return form;
  }

  /* ---------- Tutorial pasang untuk pengguna baru ---------- */
  /* Teks di antara ** ditebalkan, tanpa innerHTML. */
  const rich = (text) => text.split('**').map((part, i) => (i % 2 ? el('strong', null, part) : part));

  function openSetup() {
    const g = A.SETUP;
    const say = (pair) => pair[A.lang === 'en' ? 1 : 0];
    const line = (pair) => rich(say(pair));
    const device = A.device.type === 'ipad' ? 'iphone' : A.device.type;
    const mobile = !!g.copyToBrowser[device];
    const list = (lines) => el('ul', null, lines.map((x) => el('li', null, line(x))));
    const content = el('div', { class: 'setup-content' });

    /* Di HP ada dua jalan: HP saja (bawaan) atau lewat laptop. Komputer langsung jalan laptop. */
    function show(mode) {
      const phoneOnly = mode === 'phone';
      let number = 0;
      const card = (s) => el('li', { class: 'setup-step' },
        el('h4', null, el('span', { class: 'setup-num', 'aria-hidden': 'true' }, String(++number)), say(s.name)),
        list(s.lines),
        s.result ? el('p', { class: 'setup-result' }, line(s.result)) : null);
      const address = el('input', { class: 'setup-url', type: 'text', readonly: true, value: A.TEMPLATE_URL, 'aria-label': say(g.copyTemplate) });
      const copy = el('button', { type: 'button', class: (mobile ? 'btn btn-primary btn-block' : 'btn btn-secondary btn-block') + ' setup-copy', onclick: async () => {
        try { await navigator.clipboard.writeText(A.TEMPLATE_URL); A.ui.toast(say(phoneOnly ? g.copiedHere : g.copied), 'success'); } catch (e) { address.focus(); address.select(); A.ui.toast(say(g.copyByHand), 'info', 5000); }
      } }, say(g.copyTemplate));
      const openLink = el('a', Object.assign({ class: (mobile ? 'btn btn-secondary btn-block' : 'btn btn-primary btn-block') + ' setup-open' }, A.device.outside(A.TEMPLATE_URL)), say(g.openTemplate));
      const steps = phoneOnly
        /* Langkah pasang, terbitkan, dan kode sambung sama; hanya cara membuka dan menyambung yang beda. */
        ? [g.copyToBrowser[device]].concat(g.steps.slice(1))
        : g.steps;
      const connect = phoneOnly ? [g.phoneConnect[device], g.login] : (g.phone[device] ? [g.phone[device]] : []).concat(g.login);
      content.replaceChildren(...[
        el('section', { class: 'setup-need' }, el('h3', null, say(g.needTitle)), list(phoneOnly ? g.needPhone : g.need)),
        el('h3', null, say(phoneOnly ? g.partPhone : g.part1)),
        el('div', { class: 'setup-template' }, mobile ? [copy, openLink] : [openLink, copy], address),
        el('ol', { class: 'setup-steps' }, steps.map(card)),
        phoneOnly ? el('details', { class: 'guide-section setup-fallback' }, el('summary', null, say(g.fallbackTitle)), el('div', { class: 'setup-answer' }, list(g.fallback))) : null,
        el('h3', null, say(g.part2)),
        el('ol', { class: 'setup-steps' }, connect.map(card)),
        el('h3', null, say(g.troubleTitle)),
        el('div', null, g.trouble.map((x) => el('details', { class: 'guide-section' }, el('summary', null, say(x[0])), el('p', { class: 'setup-answer' }, line(x[1]))))),
        el('p', { class: 'setup-safety' }, say(g.safety))
      ].filter(Boolean));
    }

    show(mobile ? 'phone' : 'laptop');
    A.ui.sheet({
      title: say(g.title), className: 'sheet-form sheet-setup',
      body: [
        el('p', null, say(g.lead)),
        el('section', { class: 'setup-disclaimer' }, el('h3', null, say(g.disclaimerTitle)), g.disclaimer.map((x) => el('p', null, line(x)))),
        mobile ? A.ui.segmented([{ value: 'phone', label: say(g.modes.phone) }, { value: 'laptop', label: say(g.modes.laptop) }], 'phone', show, say(g.title)) : null,
        content
      ]
    });
  }

  function connectScreen() {
    shell = null;
    host.dataset.focus = '';
    host.dataset.shell = '';
    if (invite && iosBrowser() && !draft.here) { handoffScreen(); return; }
    const t = A.t;
    const challenge = S.challenge();
    if (challenge) {
      const confirm = (c, code, button, error, form) => join(() => S.confirmCode(c, code), button, t('verify.button'), error, form);
      host.replaceChildren(el('main', { class: 'connect verify' },
        A.brand(true),
        el('h1', null, t('verify.title')),
        codeForm(challenge, confirm, connectScreen)));
      return;
    }
    const url = el('input', { type: 'url', inputmode: 'url', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: 'https://script.google.com/macros/s/…/exec', value: draft.url });
    const token = el('input', { type: 'password', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false', value: draft.token });
    url.addEventListener('input', () => { draft.url = url.value; });
    token.addEventListener('input', () => { draft.token = token.value; });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const submit = el('button', { type: 'submit', class: 'btn btn-secondary btn-block' }, t('connect.button'));
    const form = el('form', { class: 'connect-form', novalidate: true },
      A.ui.field(t('connect.url'), url, t('connect.urlHint')), A.ui.field(t('connect.token'), token), error, submit);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      join(() => S.connect(url.value, token.value), submit, t('connect.button'), error, form);
    });
    host.replaceChildren(el('main', { class: 'connect' },
      A.brand(true),
      el('h1', null, t('connect.title')),
      el('p', { class: 'muted' }, t('connect.intro')),
      A.ui.segmented([{ value: 'id', label: 'Bahasa Indonesia' }, { value: 'en', label: 'English' }], A.lang, (v) => A.setLanguage(v), t('set.language')),
      el('button', { type: 'button', class: 'btn btn-secondary btn-block setup-button', onclick: openSetup }, A.icon('info'), A.SETUP.open[A.lang === 'en' ? 1 : 0]),
      pairForm(),
      el('h2', { class: 'connect-or' }, t('pair.or')),
      form,
      /* Hanya iPhone dan iPad yang memisahkan penyimpanan Safari dan aplikasinya. */
      /iphone|ipad/.test(A.device.type) && !A.installed() ? el('p', { class: 'field-hint ios-note' }, t('connect.iosNote')) : null));
  }

  /* ---------- Perangkat lama: verifikasi tanpa memutus sambungan ---------- */
  let verifySheet = null;
  let verifyAsked = false;
  function openVerify() {
    if (verifySheet || !S.config) return;
    const t = A.t;
    const box = el('div', { class: 'verify-box' });
    const sheet = A.ui.sheet({ title: t('verify.title'), className: 'sheet-form sheet-verify', body: box, onClose: () => { verifySheet = null; } });
    verifySheet = sheet;
    const confirm = async (c, code, button, error, form) => {
      button.disabled = true;
      error.textContent = '';
      button.textContent = t('connect.connecting');
      try {
        await S.confirmCode(c, code);
        if (verifySheet === sheet) sheet.close();
        A.ui.toast(t('verify.done'), 'success');
      } catch (e) {
        button.disabled = false;
        button.textContent = t('verify.button');
        error.textContent = A.errorText(e.code);
        A.ui.shake(form);
      }
    };
    const show = (challenge) => box.replaceChildren(codeForm(challenge, confirm, () => sheet.close()));
    const intro = () => {
      const error = el('p', { class: 'form-error', role: 'alert' });
      const send = el('button', { type: 'button', class: 'btn btn-primary btn-block verify-send', onclick: async () => {
        send.disabled = true;
        error.textContent = '';
        try {
          const challenge = await S.askCode();
          S.keepChallenge(challenge);
          show(challenge);
        } catch (e) {
          send.disabled = false;
          error.textContent = A.errorText(e.code);
        }
      } }, t('verify.send'));
      box.replaceChildren(el('div', { class: 'connect-form' }, el('p', null, t('verify.intro')), error, send));
    };
    const saved = S.challenge();
    if (saved && saved.url === S.config.url) show(saved);
    else intro();
  }
  A.openVerify = openVerify;
  function promptVerify() {
    if (verifyAsked || S.status !== 'verify' || !shell || connecting || A.ui.hasLayer() || A.lock.sealed()) return;
    verifyAsked = true;
    openVerify();
  }

  /* ---------- Kerangka utama ---------- */
  function buildShell() {
    const t = A.t;
    const sync = el('button', { type: 'button', class: 'sync', onclick: () => { if (S.status === 'auth') A.go('atur'); else if (S.status === 'verify') openVerify(); else S.sync().then(A.geo.syncRates); } });
    const history = el('button', { type: 'button', class: 'gear history', 'aria-label': t('nav.history'), onclick: () => A.go('riwayat') }, A.icon('history'));
    const gear = el('button', { type: 'button', class: 'gear settings', 'aria-label': t('nav.settings'), onclick: () => A.go('atur') }, A.icon('gear'));
    const count = el('span', { class: 'nav-badge', hidden: true });
    const bell = el('button', { type: 'button', class: 'gear bell', 'aria-label': t('inbox.title'), onclick: () => A.go('notif') }, A.icon('bell'), count);
    const banner = el('div', { class: 'banner', role: 'status', hidden: true });
    const view = el('main', { class: 'view' });
    const links = NAV.map(([name, icon, key]) => {
      const badge = name === 'pengingat' ? el('span', { class: 'nav-badge', hidden: true }) : null;
      const link = el('a', { href: '#' + name, class: 'nav-item', onclick: () => { if (route === name) window.scrollTo({ top: 0, behavior: 'smooth' }); } },
        el('span', { class: 'nav-icon' }, A.icon(icon), badge), el('span', null, t(key)));
      return { name: name, link: link, badge: badge };
    });
    const add = el('button', { type: 'button', class: 'nav-add', 'aria-label': t('fab.add'), onclick: () => A.openTxForm({}) },
      el('span', { class: 'nav-add-disc' }, A.icon('plus')), el('span', null, t('nav.add')));
    const items = links.map((l) => l.link);
    items.splice(2, 0, add);
    const pill = el('span', { class: 'nav-pill', 'aria-hidden': 'true' });
    items.unshift(pill);
    host.replaceChildren(
      el('header', { class: 'top' }, A.brand(),
        A.isDemo ? el('button', { type: 'button', class: 'demo-tag', title: t('demo.offTitle'), onclick: A.demo.askExit }, 'DEMO MODE') : null, sync, bell, history, gear),
      banner, view,
      el('nav', { class: 'nav' }, items));
    host.dataset.shell = '1';
    shell = { sync: sync, history: history, gear: gear, bell: bell, count: count, banner: banner, view: view, links: links, pill: pill };
    signature = '';
  }

  function updateChrome() {
    if (!shell) return;
    const t = A.t;
    const waiting = S.outbox.length;
    let state = S.status;
    let text = '';
    if (state === 'syncing') text = t('sync.syncing');
    else if (state === 'auth') text = t('sync.auth');
    else if (state === 'verify') text = t('sync.verify');
    else if (waiting) { text = t('sync.pending', { n: waiting }); state = 'pending'; }
    else if (state === 'ok') text = t('sync.ok');
    else if (state === 'offline') text = t('sync.offline');
    else if (state === 'error') text = t('sync.error');
    shell.sync.className = 'sync sync-' + state;
    shell.sync.replaceChildren(el('span', { class: 'sync-dot' }), el('span', null, text));
    shell.sync.hidden = !text;

    const current = (node, on) => (on ? node.setAttribute('aria-current', 'page') : node.removeAttribute('aria-current'));
    current(shell.gear, route === 'atur');
    current(shell.history, route === 'riwayat');
    const unread = A.inbox.unread().length;
    shell.count.hidden = !unread;
    shell.count.textContent = unread > 9 ? '9+' : String(unread);
    shell.bell.setAttribute('aria-label', unread ? t('inbox.titleCount', { n: unread }) : t('inbox.title'));

    const count = R.attentionCount(S.data.reminders, A.today());
    shell.links.forEach((l) => {
      current(l.link, l.name === route);
      if (l.badge) {
        l.badge.hidden = !count;
        l.badge.textContent = count > 9 ? '9+' : String(count);
      }
    });

    movePill();

    let message = '';
    if (S.status === 'verify') message = t('banner.verify');
    else if (S.status === 'auth') message = t('banner.auth');
    else if (S.status === 'error') message = A.errorText(S.errorCode);
    else if (A.serverTooOld(S.data.version)) message = t('banner.oldServer');
    shell.banner.replaceChildren(message);
    if (S.status === 'verify') shell.banner.append(el('button', { type: 'button', class: 'btn btn-primary btn-block banner-verify', onclick: openVerify }, t('verify.now')));
    if (message === t('banner.oldServer')) shell.banner.append(el('button', { type: 'button', class: 'btn btn-small btn-secondary banner-server', onclick: openServerUpdate }, t('srv.show')));
    shell.banner.hidden = !message;
  }

  /* Latar menu yang aktif. */
  function movePill() {
    if (!shell) return;
    const pill = shell.pill;
    const active = shell.links.find((l) => l.name === route);
    const icon = active && active.link.querySelector('.nav-icon');
    if (!icon || !icon.offsetParent) return pill.classList.remove('on');
    const shown = pill.classList.contains('on');
    pill.style.width = icon.offsetWidth + 'px';
    pill.style.height = icon.offsetHeight + 'px';
    pill.style.transform = 'translate(' + icon.offsetLeft + 'px, ' + icon.offsetTop + 'px)';
    pill.classList.add('on');
    /* Penanda mekar lembut di menu yang baru dipilih; tidak melintas. */
    if (shown && pill.dataset.route !== route) {
      pill.classList.remove('grow');
      void pill.offsetWidth;
      pill.classList.add('grow');
    }
    pill.dataset.route = route;
  }
  window.addEventListener('resize', movePill);

  const isLoading = () => S.status === 'syncing' && !S.lastSync && !S.data.transactions.length && !S.data.reminders.length;
  const sign = () => JSON.stringify([S.data, A.privacy.hidden, A.lang, A.today(), A.profile.slot(new Date().getHours()), A.push.isOn(), isLoading(), route]);

  function renderView() {
    if (!shell) return;
    S.roll();
    shell.view.classList.remove('settled');
    /* Gambar ulang di halaman yang sama tidak boleh melempar posisi gulir (mis. sesudah menutup panel Top Up). */
    const keepY = shell.view.dataset.route === route ? window.scrollY : 0;
    if (isLoading() && route !== 'atur') {
      shell.view.replaceChildren(el('div', { class: 'skeletons', 'aria-label': A.t('app.loading') },
        el('div', { class: 'skeleton tall' }), el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' }), el('div', { class: 'skeleton' })));
    } else {
      A.pages[route].render(shell.view);
    }
    shell.view.dataset.route = route;
    if (keepY > 0) {
      window.scrollTo(0, keepY);
      requestAnimationFrame(() => { if (Math.abs(window.scrollY - keepY) > 2) window.scrollTo(0, keepY); });
    }
    host.dataset.focus = FOCUS.includes(route) ? '1' : '';
    signature = sign();
  }

  /* Gambar ulang ditunda bila pengguna sedang mengetik di layar. */
  function scheduleView() {
    if (!shell) return;
    const active = document.activeElement;
    if (active && shell.view.contains(active) && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) && shell.view.dataset.route === route) {
      if (waitingFocus) return;
      waitingFocus = true;
      active.addEventListener('blur', () => setTimeout(() => {
        waitingFocus = false;
        if (shell && sign() !== signature) scheduleView();
      }, 400), { once: true });
      return;
    }
    renderView();
  }

  A.refresh = function () {
    renderView();
    updateChrome();
  };

  function updateDevice() {
    clearTimeout(deviceTimer);
    deviceTimer = setTimeout(() => {
      if (!S.config) return;
      A.push.updateBadge(R.attentionCount(S.data.reminders, A.today()));
      A.push.writeSnapshot();
    }, 500);
  }

  function onStore() {
    if (connecting) return;
    if (!S.config) {
      if (shell) {
        A.ui.closeAll();
        connectScreen();
      }
      return;
    }
    if (!shell) return;
    S.roll();
    updateChrome();
    if (sign() !== signature) {
      scheduleView();
      updateDevice();
    }
    if (S.status === 'ok' && S.lastSync !== refreshedAt) {
      refreshedAt = S.lastSync;
      A.push.refresh();
    }
    openPending();
    promptVerify();
    promptOnboard();
    promptOverdue();
    promptStore();
    promptWeb();
    promptServer();
  }

  function start() {
    buildShell();
    A.ui.smoothDetails();
    A.refresh();
    updateDevice();
    openPending();
    checkTapped();
    A.geo.check();
  }

  A.setLanguage = function (lang) {
    A.lang = lang;
    A.prefs.lang = lang;
    A.savePrefs();
    document.documentElement.lang = lang;
    A.lock.relabel();
    if (!shell) return connectScreen();
    buildShell();
    A.refresh();
    updateDevice();
    S.enqueue({ type: 'settings', patch: { lang: lang } });
  };

  /* ---------- Pindah menu ---------- */
  /* Seperti aplikasi besar: antar menu bawah cukup memudar tanpa geser. Halaman
     lain (Pengaturan, Riwayat, Notifikasi) masuk dengan geseran kecil, dan
     bergeser balik saat kembali. Bilah atas serta menu bawah tetap diam. */
  const isTab = (name) => NAV.some((n) => n[0] === name);
  const direction = (from, to) => (isTab(from) && isTab(to) ? 'tab' : isTab(to) ? 'prev' : 'next');
  let moving = 0;
  function turnPage(from, to, after) {
    const paint = () => { A.refresh(); window.scrollTo(0, 0); };
    if (!shell || from === to || A.ui.calm()) { paint(); return after(); }
    const way = direction(from, to);
    const view = shell.view;
    view.classList.remove('enter-tab', 'enter-next', 'enter-prev');
    if (!document.startViewTransition || document.visibilityState !== 'visible') {
      paint();
      /* Dibaca sekali supaya animasinya bisa diulang. */
      void view.offsetWidth;
      view.classList.add('enter-' + way);
      return after();
    }
    const root = document.documentElement;
    const turn = ++moving;
    root.dataset.turn = way;
    /* Bilah atas dan menu bawah hanya ditahan diam bila ada di kedua halaman.
       Di halaman penuh (Pengaturan, Notifikasi) keduanya hilang, jadi harus ikut
       berganti bersama halaman; kalau ditahan, bagian atas dan bawah jadi bolong. */
    if (!FOCUS.includes(from) && !FOCUS.includes(to)) root.dataset.bars = '1';
    else delete root.dataset.bars;
    const transition = document.startViewTransition(() => {
      paint();
      view.classList.add('settled');
    });
    const clear = () => { if (turn === moving) { delete root.dataset.turn; delete root.dataset.bars; } };
    transition.updateCallbackDone.then(after, after);
    transition.ready.catch(() => {});
    transition.finished.then(clear, clear);
  }

  /* ---------- Peristiwa ---------- */
  S.subscribe(onStore);
  S.onBackgroundError = (result) => A.ui.toast(A.t('save.failed', { reason: A.errorText(result.error) }), 'error');
  S.onDataReset = (n) => A.ui.toast(A.t('wipe.dropped', { n: n }), 'error', 9000);

  window.addEventListener('hashchange', () => {
    if (takeInvite()) { if (!S.config) connectScreen(); return; }
    const from = route;
    parseHash();
    if (!shell) return;
    turnPage(from, route, openPending);
  });
  window.addEventListener('online', () => S.sync());

  /* ---------- Tarik dari atas: hanya menyinkronkan ----------
     Muat ulang bawaan Android dimatikan lewat CSS (overscroll-behavior),
     karena memuat ulang seluruh halaman membuat aplikasi terkunci lagi. */
  const PULL = 90;
  let pull = null;
  let pullNote = null;
  let pullTimer = 0;
  function showPull(key, busy) {
    clearTimeout(pullTimer);
    if (!pullNote) {
      pullNote = el('div', { class: 'pull-sync', role: 'status' });
      document.body.append(pullNote);
    }
    pullNote.classList.toggle('busy', !!busy);
    pullNote.replaceChildren(A.icon('swap'), el('span', null, A.t(key)));
    pullNote.hidden = false;
  }
  const hidePull = () => { if (pullNote) pullNote.hidden = true; };
  /* Gerakan di dalam bagian yang masih bisa digulir ke atas bukan tarikan. */
  function scrolledInside(node) {
    for (; node && node !== document.body; node = node.parentElement) if (node.scrollTop > 0) return true;
    return false;
  }
  /* Geser dari tepi layar sering dianggap "kembali" oleh peramban dan menutup aplikasi.
     Gerakan mendatar yang dimulai di tepi ditahan; geser vertikal dan ketukan tetap normal. */
  (function guardEdgeSwipe() {
    /* Cadangan: geser "kembali" dari tepi dibatalkan dengan satu entri riwayat penyangga. */
    let armed = false;
    const arm = () => {
      if (armed) return;
      armed = true;
      try { history.pushState({ aroes: 1 }, '', location.href); } catch (e) { /* abaikan */ }
      window.addEventListener('popstate', () => { try { history.pushState({ aroes: 1 }, '', location.href); } catch (e) { /* abaikan */ } });
    };
    document.addEventListener('touchstart', arm, { passive: true, once: true });
    const EDGE = 24;
    let edge = null;
    document.addEventListener('touchstart', (e) => {
      const x = e.touches[0] && e.touches[0].clientX;
      edge = e.touches.length === 1 && (x <= EDGE || x >= window.innerWidth - EDGE) ? { x: x, y: e.touches[0].clientY } : null;
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!edge || !e.cancelable) return;
      const dx = Math.abs(e.touches[0].clientX - edge.x);
      const dy = Math.abs(e.touches[0].clientY - edge.y);
      if (dx > 6 && dx > dy) e.preventDefault();
    }, { passive: false });
    document.addEventListener('touchend', () => { edge = null; }, { passive: true });
    document.addEventListener('touchcancel', () => { edge = null; }, { passive: true });
  })();
  document.addEventListener('touchstart', (e) => {
    pull = null;
    if (!shell || !S.config || e.touches.length !== 1 || window.scrollY > 0) return;
    if (A.ui.hasLayer() || A.lock.sealed() || scrolledInside(e.target)) return;
    pull = { x: e.touches[0].clientX, y: e.touches[0].clientY, armed: false, shown: false };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!pull) return;
    const dx = Math.abs(e.touches[0].clientX - pull.x);
    const dy = e.touches[0].clientY - pull.y;
    if (e.touches.length !== 1 || window.scrollY > 0 || (!pull.shown && dx > Math.max(12, dy))) { pull = null; return hidePull(); }
    pull.armed = dy >= PULL;
    if (dy < 30) { pull.shown = false; return hidePull(); }
    pull.shown = true;
    showPull(pull.armed ? 'sync.release' : 'sync.pull');
  }, { passive: true });
  document.addEventListener('touchcancel', () => { pull = null; hidePull(); });
  document.addEventListener('touchend', () => {
    const armed = pull && pull.armed;
    pull = null;
    if (!armed) return hidePull();
    showPull('sync.syncing', true);
    S.sync().then(A.geo.syncRates).then(() => {
      showPull('sync.' + (['ok', 'offline', 'error', 'auth', 'verify'].includes(S.status) ? S.status : 'syncing'));
      pullTimer = setTimeout(hidePull, 1600);
    });
  });
  let hiddenAt = 0;
  A.lock.afterUnlock = () => { openPending(); promptVerify(); promptOnboard(); promptOverdue(); promptStore(); promptWeb(); promptServer(); };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      if (A.prefs.hideOnOpen && !A.prefs.noCensor && !A.privacy.hidden) setHidden(true);
    } else if (shell) {
      if (hiddenAt && Date.now() - hiddenAt > 30 * 60000) asked.clear();
      S.roll();
      if (sign() !== signature) { scheduleView(); updateDevice(); }
      S.sync();
      checkTapped();
      A.geo.check();
    }
  });
  setInterval(() => { if (shell && document.visibilityState === 'visible') S.sync(); }, 90000);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => A.push.init(registration))
      .catch((e) => console.warn(e));
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'arus-sync') { A.log('push', 'diterima saat aplikasi terbuka'); S.sync(); }
      if (!event.data || event.data.type !== 'arus-open') return;
      /* Pesannya sampai, jadi titipannya tidak perlu dipakai lagi. */
      A.push.takePending();
      A.log('ketuk', 'notifikasi membuka ' + (String(event.data.url).split('#')[1] || 'beranda'));
      openTarget(String(event.data.url).split('#')[1] || 'beranda');
    });
  }

  takeInvite();
  parseHash();
  if (S.config) {
    /* Layar ditutup dulu supaya isinya tidak sempat terlihat. */
    A.lock.onStart();
    start();
    S.sync();
  } else {
    connectScreen();
  }
})();
