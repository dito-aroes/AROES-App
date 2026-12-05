/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : kunci.js
 * Fungsi : Kunci layar: passcode 6 digit (wajib dibuat di awal), biometrik
 *          (Face ID, sidik jari) sebagai cara utama di HP, "Lupa passcode"
 *          lewat kode email, pintasan kartu e-money, dan verifikasi ulang
 *          sebelum menghapus semua data.
 *          Passcode tidak disimpan apa adanya, hanya sidik (hash) bergaram.
 * Batasan: Ini mengunci tampilan, bukan mengenkripsi data di HP. Akses ke
 *          server tetap dijaga oleh kode rahasia.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const KEY = 'arus.lock';
  const USER_KEY = 'arus.lockUser';
  const SENT_KEY = 'arus.lockSent';
  const LENGTH = 6;
  const ITERATIONS = 200000;
  const TRIES = 5;
  /* Jeda setiap 5 kali salah: 30 detik, 1 menit, 5 menit, lalu 15 menit. */
  const PAUSES = [30, 60, 300, 900];
  const L = (A.lock = { GRACE: [0, 60, 300] });

  /* Versi sebelumnya (hanya Face ID) menyimpan {id, grace}. */
  function migrate(data) {
    if (!data || typeof data !== 'object') return null;
    if (typeof data.id === 'string') return { face: data.id, grace: data.grace };
    return data;
  }

  let saved = migrate(A.load(KEY, null));
  let screen = null;
  let view = null;
  let leftAt = 0;
  let awayAt = 0;
  let asking = false;
  let timer = 0;
  /* Yang diminta dari pintasan e-money, dijalankan sesudah kunci terbuka. */
  let wanted = null;
  /* Verifikasi sebelum menghapus data: pekerjaan yang menunggu, dan apakah
     aplikasi sempat ditinggal lebih lama dari batas kunci. */
  let guarded = null;
  let strayed = false;

  const toText = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const random = (size) => crypto.getRandomValues(new Uint8Array(size));
  const persist = () => A.save(KEY, saved);

  function failure(name) {
    const error = new Error(name);
    error.name = name;
    return error;
  }

  L.hasPin = () => !!(saved && saved.pin && saved.pin.hash);
  L.hasFace = () => !!(saved && typeof saved.face === 'string' && saved.face);
  L.isOn = () => L.hasPin() || L.hasFace();
  /* Di laptop hanya passcode yang diminta. */
  L.canFace = () => L.hasFace() && !A.device.isDesktop();
  /* Passcode wajib dibuat, kecuali kunci sengaja dimatikan di Atur. */
  L.needsPin = () => !L.hasPin() && !(saved && saved.off);
  L.grace = () => (saved && L.GRACE.includes(saved.grace) ? saved.grace : 60);
  L.setGrace = (seconds) => {
    if (!L.isOn() || !L.GRACE.includes(seconds)) return;
    saved.grace = seconds;
    persist();
  };
  /* Mode Demo tidak membuat kunci biometrik baru di HP. */
  L.supported = () => !A.isDemo && !A.device.isDesktop() && !!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials);
  L.sealed = () => !!screen;
  L.bio = () => A.device.bioName();
  const t = (key, params) => {
    const bio = L.bio();
    return A.t(key, Object.assign({ bio: bio, Bio: bio.charAt(0).toUpperCase() + bio.slice(1) }, params));
  };
  const bioIcon = () => A.icon(A.device.bioIcon());
  L.t = t;
  L.reason = (error) => {
    const name = (error && error.name) || 'Error';
    return name === 'NotAllowedError' || name === 'AbortError' ? t('lock.cancelled') : t('lock.failed', { detail: name });
  };

  /* ---------- Passcode ---------- */
  /* Angka kembar atau berurutan terlalu mudah ditebak. */
  L.weak = (code) => /^(\d)\1+$/.test(code) || '01234567890'.includes(code) || '09876543210'.includes(code);

  async function digest(code, salt, iterations) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    return toText(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iterations }, key, 256));
  }

  L.setPin = async function (code) {
    const salt = random(16);
    const pin = { salt: toText(salt), hash: await digest(code, salt, ITERATIONS), iterations: ITERATIONS };
    const previous = saved;
    saved = { pin: pin, face: L.hasFace() ? saved.face : '', grace: L.grace(), fails: 0, until: 0 };
    if (!persist()) {
      saved = previous;
      throw failure('QuotaExceededError');
    }
  };
  L.waitSeconds = () => (saved && saved.until ? Math.max(0, Math.ceil((saved.until - Date.now()) / 1000)) : 0);
  const triesLeft = () => TRIES - (((saved && saved.fails) || 0) % TRIES);
  const forgive = () => {
    if (!saved) return;
    saved.fails = 0;
    saved.until = 0;
    persist();
  };
  /* Percobaan dihitung sebelum diperiksa: menutup aplikasi tidak menghapus hitungan. */
  L.checkPin = async function (code) {
    if (!L.hasPin() || L.waitSeconds()) return false;
    saved.fails = (saved.fails || 0) + 1;
    if (saved.fails % TRIES === 0) saved.until = Date.now() + PAUSES[Math.min(saved.fails / TRIES, PAUSES.length) - 1] * 1000;
    persist();
    const ok = (await digest(code, toBytes(saved.pin.salt), saved.pin.iterations)) === saved.pin.hash;
    if (ok) forgive();
    return ok;
  };

  /* ---------- Biometrik (passkey di HP) ---------- */
  /* Jawaban harus untuk permintaan ini, dari alamat ini. */
  function checkReply(credential, type, challenge) {
    const client = JSON.parse(new TextDecoder().decode(credential.response.clientDataJSON));
    if (client.type !== type || client.challenge !== toText(challenge) || client.origin !== location.origin) throw failure('DataError');
  }
  /* Bit "pengguna diverifikasi": wajah, sidik jari, atau kode sandi HP sudah diperiksa. */
  const userVerified = (data) => !!data && (new Uint8Array(data)[32] & 0x04) === 0x04;

  /* Harus dipanggil langsung dari ketukan: tidak boleh ada "await" sebelum create(). */
  L.enable = async function () {
    if (asking) throw failure('NotAllowedError');
    asking = true;
    try {
      let user = A.load(USER_KEY, '');
      if (!user) {
        user = toText(random(16));
        A.save(USER_KEY, user);
      }
      const challenge = random(32);
      const credential = await navigator.credentials.create({
        publicKey: {
          challenge: challenge,
          rp: { name: 'AROES' },
          user: { id: toBytes(user), name: 'AROES', displayName: 'AROES' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
          attestation: 'none',
          timeout: 60000
        }
      });
      checkReply(credential, 'webauthn.create', challenge);
      const response = credential.response;
      if (response.getAuthenticatorData && !userVerified(response.getAuthenticatorData())) throw failure('SecurityError');
      const previous = saved;
      saved = Object.assign({}, saved, { face: toText(credential.rawId), off: false, grace: L.grace() });
      if (!persist()) {
        saved = previous;
        throw failure('QuotaExceededError');
      }
    } finally {
      asking = false;
    }
  };

  L.verify = async function () {
    if (asking || !L.hasFace()) throw failure('NotAllowedError');
    asking = true;
    try {
      const id = saved.face;
      const challenge = random(32);
      const credential = await navigator.credentials.get({
        publicKey: {
          challenge: challenge,
          allowCredentials: [{ type: 'public-key', id: toBytes(id), transports: ['internal'] }],
          userVerification: 'required',
          timeout: 60000
        }
      });
      checkReply(credential, 'webauthn.get', challenge);
      if (toText(credential.rawId) !== id || !userVerified(credential.response.authenticatorData)) throw failure('SecurityError');
    } finally {
      asking = false;
    }
  };

  L.disableFace = function () {
    if (!saved) return;
    saved.face = '';
    persist();
  };
  /* Sambungan diputus: kunci ikut dihapus. */
  L.forget = function () {
    saved = null;
    A.save(KEY, null);
    A.save(SENT_KEY, null);
    const job = guarded;
    guarded = null;
    unseal();
    if (job) job.resolve(null);
  };

  /* ---------- Layar kunci ---------- */
  const behind = () => ['app', 'layer', 'toasts'].map((id) => document.getElementById(id));
  /* Alur yang dibuka dari menu Atur boleh dibatalkan; yang wajib tidak. */
  const optional = (flow) => flow === 'change' || flow === 'off' || flow === 'enable';

  function go(mode, extra) {
    view = Object.assign({ mode: mode, flow: view ? view.flow : 'unlock' }, extra);
    paint();
  }

  function finish(message) {
    unseal();
    A.ui.toast(message, 'success');
    if (A.refresh) A.refresh();
  }

  const title = (text) => el('h1', { class: 'lock-title' }, text);
  const note = (text) => el('p', { class: 'lock-text' }, text);
  const link = (text, onClick) => el('button', { type: 'button', class: 'text-btn', onclick: onClick }, text);
  const cancelLink = () => (optional(view.flow) ? link(t('common.cancel'), unseal) : null);
  const forgotLink = () => link(t('lock.forgot'), () => go('forgot', { flow: 'unlock', message: '' }));
  const errorLine = (text) => el('p', { class: 'form-error', role: 'alert' }, text || '');
  const clock = (seconds) => (seconds < 60 ? seconds + ' ' + t('lock.seconds') : Math.ceil(seconds / 60) + ' ' + t('lock.minutes'));

  /* Keypad angka dengan 6 titik. onCode mengembalikan pesan kesalahan, atau null. */
  function pinPad(options) {
    let typed = '';
    let busy = false;
    const dots = el('div', { class: 'pin-dots', role: 'img' }, Array.from({ length: LENGTH }, () => el('span')));
    const error = errorLine(view.message);
    const draw = () => {
      dots.setAttribute('aria-label', t('lock.typed', { n: typed.length }));
      Array.from(dots.children).forEach((dot, i) => dot.classList.toggle('on', i < typed.length));
    };
    async function press(key) {
      if (busy || options.paused) return;
      if (key === 'back') typed = typed.slice(0, -1);
      else if (typed.length < LENGTH) typed += key;
      error.textContent = '';
      draw();
      if (typed.length < LENGTH) return;
      busy = true;
      const mine = view;
      let problem = null;
      try {
        problem = await options.onCode(typed);
      } catch (e) {
        problem = t('lock.error', { detail: (e && e.name) || 'Error' });
      }
      busy = false;
      if (view !== mine || !screen) return;
      typed = '';
      draw();
      if (problem) {
        error.textContent = problem;
        A.ui.shake(dots);
      }
    }
    const key = (value, label, content, extra) => el('button', {
      type: 'button', class: 'pin-key' + (extra || ''), 'aria-label': label, disabled: options.paused, onclick: () => press(value)
    }, content);
    const face = options.face
      ? el('button', { type: 'button', class: 'pin-key plain', 'aria-label': t('lock.open'), onclick: () => openWithFace(error, face) }, bioIcon())
      : el('span');
    const keys = el('div', { class: 'pin-keys' },
      ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => key(n, n, n)),
      face, key('0', '0', '0'), key('back', t('lock.erase1'), A.icon('backspace'), ' plain'));
    view.press = press;
    draw();
    return [title(options.title), options.hint ? note(options.hint) : null, dots, error, keys];
  }

  /* Harus dipanggil langsung dari ketukan (aturan Safari). */
  function openWithFace(error, control, then) {
    if (asking) return;
    error.textContent = '';
    const mine = view;
    const work = L.verify();
    control.disabled = true;
    work.then(() => {
      if (view !== mine) return;
      forgive();
      if (then) return then();
      /* Pengguna lama yang belum punya passcode membuatnya sekarang. */
      if (L.needsPin()) go('create', { flow: 'setup' });
      else unseal();
    }, (e) => {
      control.disabled = false;
      error.textContent = L.reason(e);
    });
  }

  /* Memeriksa passcode yang sedang berlaku, termasuk jeda setelah terlalu banyak salah. */
  function currentPad(heading, hint, face, onRight) {
    const wait = L.waitSeconds();
    if (wait) {
      view.message = t('lock.pause', { time: clock(wait) });
      timer = setTimeout(() => { view.message = ''; paint(); }, Math.min(wait, wait > 60 ? wait % 60 || 60 : 1) * 1000);
    }
    return pinPad({
      title: heading, hint: hint, face: face, paused: !!wait,
      onCode: async (code) => {
        if (await L.checkPin(code)) {
          onRight();
          return null;
        }
        if (L.waitSeconds()) {
          paint();
          return null;
        }
        return t('lock.wrong', { n: triesLeft() });
      }
    });
  }

  /* Kode email berlaku hanya untuk keperluan saat diminta. */
  const verifying = () => !!view && view.flow === 'verify';
  /* Pekerjaan yang sedang diverifikasi: hapus data atau impor data. */
  const task = () => (guarded && guarded.kind === 'restore' ? 'restore' : 'wipe');
  const purpose = () => (verifying() ? task() : 'passcode');
  const taskText = (key) => t((task() === 'restore' ? 'imp.' : 'wipe.') + key);
  const taskButton = () => (task() === 'restore' ? 'btn-primary' : 'btn-danger');

  async function sendCode(button, error) {
    button.disabled = true;
    button.textContent = t('lock.sending');
    error.textContent = '';
    const wanted = purpose();
    try {
      const res = await A.api('lockCodeSend', { lang: A.lang, purpose: wanted });
      A.save(SENT_KEY, { at: Date.now(), email: res.email, minutes: res.minutes, purpose: wanted });
      if (!screen || purpose() !== wanted) return;
      go('code', { message: '' });
    } catch (e) {
      button.disabled = false;
      button.textContent = t('lock.send');
      error.textContent = e.code === 'unknown_action' ? t('lock.oldServer') : A.errorText(e.code);
    }
  }
  const recentCode = () => {
    const sent = A.load(SENT_KEY, null);
    return sent && (sent.purpose || 'passcode') === purpose() && Date.now() - sent.at < (sent.minutes || 10) * 60000 ? sent : null;
  };

  const VIEWS = {
    enter: function () {
      const openButton = (error) => {
        const open = el('button', { type: 'button', class: 'btn btn-primary btn-block lock-open' }, bioIcon(), t('lock.open'));
        open.addEventListener('click', () => openWithFace(error, open));
        return open;
      };
      /* Pengguna versi lama: hanya biometrik, belum punya passcode. */
      if (!L.hasPin()) {
        const error = errorLine();
        return [error, openButton(error), link(t('lock.help'), () => go('forgot'))];
      }
      /* Biometrik jadi cara utama; passcode satu ketukan di bawahnya. */
      if (L.canFace() && !view.usePin) {
        const error = errorLine(view.message);
        return [error, openButton(error),
          el('div', { class: 'lock-choices' }, link(t('lock.usePin'), () => go('enter', { usePin: true, message: '' })), forgotLink())];
      }
      return currentPad(t('lock.enter'), L.canFace() ? t('lock.enterFace') : '', L.canFace(), unseal).concat(forgotLink());
    },
    cards: function () {
      return cardPanel();
    },
    current: function () {
      return currentPad(t('lock.current'), '', false, () => {
        if (view.flow !== 'off') return go('create', { message: '' });
        saved = { off: true, grace: L.grace() };
        persist();
        finish(t('lock.turnedOff'));
      }).concat(el('div', { class: 'lock-links' }, forgotLink(), cancelLink()));
    },
    create: function () {
      const renew = view.flow === 'change' || view.flow === 'recover';
      return pinPad({
        title: t(renew ? 'lock.createNew' : 'lock.create'), hint: t('lock.createHint'),
        onCode: async (code) => {
          if (L.weak(code)) return t('lock.weak');
          go('confirm', { first: code, message: '' });
          return null;
        }
      }).concat(cancelLink());
    },
    confirm: function () {
      return pinPad({
        title: t('lock.confirm'),
        onCode: async (code) => {
          if (code !== view.first) {
            go('create', { message: t('lock.mismatch') });
            return null;
          }
          await L.setPin(code);
          if ((view.flow === 'setup' || view.flow === 'enable') && L.supported() && !L.hasFace()) go('face', { message: '' });
          else finish(t('lock.saved'));
          return null;
        }
      }).concat(cancelLink());
    },
    face: function () {
      const error = errorLine();
      const on = el('button', { type: 'button', class: 'btn btn-primary btn-block lock-open' }, bioIcon(), t('lock.faceOn'));
      on.addEventListener('click', () => {
        if (asking) return;
        error.textContent = '';
        const work = L.enable();
        on.disabled = true;
        work.then(() => finish(t('lock.enabled')), (e) => {
          on.disabled = false;
          error.textContent = L.reason(e);
        });
      });
      return [title(t('lock.faceOffer')), note(t('lock.faceOfferText')), error, on,
        el('button', { type: 'button', class: 'btn btn-quiet btn-block', onclick: () => finish(t('lock.saved')) }, t('lock.later'))];
    },
    forgot: function () {
      const wipe = verifying();
      const error = errorLine();
      const send = el('button', { type: 'button', class: 'btn btn-primary btn-block' }, t('lock.send'));
      send.addEventListener('click', () => sendCode(send, error));
      return [title(wipe ? taskText('mailTitle') : t('lock.forgot')), note(wipe ? taskText('mailText') : t('lock.forgotText')), error, send,
        recentCode() ? el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => go('code') }, t('lock.haveCode')) : null,
        wipe && (L.hasPin() || L.canFace()) ? link(t('common.back'), () => go('verify', { usePin: false, message: '' })) : null,
        el('button', { type: 'button', class: 'btn btn-quiet btn-block', onclick: wipe ? abandon : () => go('enter') }, t('common.cancel')),
        wipe ? null : link(t('lock.noEmail'), () => go('erase'))];
    },
    code: function () {
      const sent = recentCode() || { email: '', minutes: 10 };
      const input = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '12', class: 'lock-code', 'aria-label': t('lock.codeLabel'), placeholder: '••••••' });
      const error = errorLine(view.message);
      const label = verifying() ? taskText('codeCheck') : t('lock.codeCheck');
      const check = el('button', { type: 'submit', class: 'btn btn-block ' + (verifying() ? taskButton() : 'btn-primary') }, label);
      input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, LENGTH); error.textContent = ''; });
      const form = el('form', { class: 'lock-form', novalidate: true }, input, error, check);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (check.disabled) return;
        if (input.value.length !== LENGTH) { error.textContent = t('lock.codeShort'); return A.ui.shake(input); }
        check.disabled = true;
        check.textContent = t('lock.checking');
        const mine = view;
        try {
          await A.api('lockCodeCheck', { code: input.value, purpose: purpose() });
          if (view !== mine) return;
          /* Passcode lama tetap berlaku sampai yang baru tersimpan. */
          forgive();
          A.save(SENT_KEY, null);
          if (verifying()) passed();
          else go('create', { flow: 'recover', message: '' });
        } catch (err) {
          check.disabled = false;
          check.textContent = label;
          error.textContent = err.code === 'unknown_action' ? t('lock.oldServer') : A.errorText(err.code);
          input.value = '';
          A.ui.shake(input);
        }
      });
      const resend = el('button', { type: 'button', class: 'text-btn' }, t('lock.resend'));
      resend.addEventListener('click', async () => {
        await sendCode(resend, error);
        if (resend.isConnected) resend.textContent = t('lock.resend');
      });
      return [title(t('lock.codeTitle')), note(t('lock.codeText', { email: sent.email, n: sent.minutes })),
        verifying() ? note(taskText('codeWarn')) : null, form, resend,
        link(t('common.cancel'), verifying() ? abandon : () => go('enter', { message: '' }))];
    },
    /* Verifikasi ulang sebelum menghapus atau mengimpor: biometrik, passcode, atau kode email. */
    verify: function () {
      const mail = link(t('wipe.useMail'), () => go('forgot', { message: '' }));
      const cancel = el('button', { type: 'button', class: 'btn btn-quiet btn-block', onclick: abandon }, t('common.cancel'));
      if (L.canFace() && !view.usePin) {
        const error = errorLine(view.message);
        const open = el('button', { type: 'button', class: 'btn btn-block lock-open ' + taskButton() }, bioIcon(), taskText('withBio'));
        open.addEventListener('click', () => openWithFace(error, open, passed));
        return [title(taskText('verifyTitle')), note(taskText('verifyText')), error, open,
          el('div', { class: 'lock-choices' }, L.hasPin() ? link(t('wipe.usePin'), () => go('verify', { usePin: true, message: '' })) : null, mail), cancel];
      }
      if (L.hasPin()) {
        return currentPad(t('wipe.enterPin'), taskText('verifyText'), false, passed).concat(
          el('div', { class: 'lock-links' }, L.canFace() ? link(t('wipe.useBio'), () => go('verify', { usePin: false, message: '' })) : null, mail,
            link(t('common.cancel'), abandon)));
      }
      return [title(taskText('verifyTitle')), note(taskText('verifyText')),
        el('button', { type: 'button', class: 'btn btn-block ' + taskButton(), onclick: () => go('forgot', { message: '' }) }, t('wipe.useMail')), cancel];
    },
    working: function () {
      return [el('p', { class: 'loading-line', role: 'status' }, el('span', { class: 'spinner' }), taskText('running')), note(taskText('keepOpen'))];
    },
    erase: function () {
      const erase = el('button', { type: 'button', class: 'btn btn-danger btn-block' }, t('lock.reset'));
      erase.addEventListener('click', async () => {
        erase.disabled = true;
        erase.textContent = t('lock.resetting');
        await A.forgetDevice();
      });
      return [title(t('lock.reset')), note(t('lock.resetText')), erase,
        el('button', { type: 'button', class: 'btn btn-quiet btn-block', onclick: () => go('forgot') }, t('common.cancel'))];
    }
  };

  /* ---------- Pintasan e-money ---------- */
  /* Dibuka tanpa passcode: hanya melihat saldo (tersembunyi sampai diminta)
     dan membuka top up. Mencatat apa pun menunggu kunci terbuka. */
  function afterUnlocking(action) {
    wanted = action;
    go('enter', { message: '', usePin: false, hint: t('lockcard.unlockFirst') });
  }

  function cardBox(card) {
    const data = A.store.data;
    const balance = A.insights.balanceOf(data.transactions, card);
    const shown = !!view.shown;
    const done = el('p', { class: 'lock-copied', role: 'status' });
    const tap = A.cards.canTap(card);
    const web = A.cards.typeOf(card.name).web;
    const shopee = A.cards.store() === 'shopee';
    /* Membuka aplikasi untuk update tidak mencatat apa pun, jadi boleh tanpa passcode.
       Bila tidak ada aplikasi yang bisa dibuka, petunjuknya tampil sesudah buka kunci. */
    const update = tap
      ? el('a', Object.assign({ class: 'btn btn-secondary store-app', dataset: { card: 'update' } }, A.cards.appAttrs(web)), A.icon('emoney'), t('card.update'))
      : el('button', { type: 'button', class: 'btn btn-secondary', dataset: { card: 'update' }, onclick: () => afterUnlocking(() => A.cards.update(card.id)) }, A.icon('emoney'), t('card.update'));
    const topUp = A.cards.usesStore(card)
      ? el('a', Object.assign({
        class: 'btn btn-primary store-app btn-block', dataset: { card: 'topup' },
        onclick: () => {
          if (card.number) A.ui.copyText(A.copyValue(card.number)).then((ok) => { if (ok) done.textContent = t('lockcard.copied'); });
        }
      }, A.cards.appAttrs(web)), A.icon('plus'), t('card.topup'))
      : el('button', { type: 'button', class: 'btn btn-primary btn-block', dataset: { card: 'topup' }, onclick: () => afterUnlocking(() => A.cards.topUp(card.id)) }, A.icon('plus'), t('card.topup'));
    return el('li', { class: 'lock-card', dataset: { account: card.id } },
      el('div', { class: 'lock-card-head' }, el('span', { class: 'tx-icon' }, A.icon(card.icon)),
        el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, card.name),
          card.number ? el('span', { class: 'tx-sub' }, el('span', null, '•••• ' + card.number.replace(/\D/g, '').slice(-4))) : null),
        el('strong', { class: 'lock-card-balance' }, shown ? A.fmtMoney(balance, card.currency) : A.mask(card.currency))),
      el('p', { class: 'lock-card-when' }, A.cards.updatedText(card, data.transactions)),
      el('div', { class: 'two-cols' },
        el('button', { type: 'button', class: 'btn btn-secondary', dataset: { card: 'check' }, onclick: () => afterUnlocking(() => A.cards.check(card.id)) },
          A.icon('sync'), t('card.check')),
        update),
      topUp,
      shopee && A.cards.usesStore(card) ? el('p', { class: 'lock-card-when store-path' }, t('card.shopeePath')) : null,
      done);
  }

  function altStoreLink() {
    const alt = A.cards.altLink('emoney/');
    return el('a', { class: 'text-btn store-web', href: alt.href, target: alt.target || null, rel: alt.rel || null }, t(alt.text, { store: A.cards.storeName() }));
  }

  function cardPanel() {
    const cards = A.cards.list(A.store.data.settings);
    const eye = el('button', {
      type: 'button', class: 'eye' + (view.shown ? ' open' : ''), 'aria-pressed': view.shown ? 'true' : 'false', 'aria-label': t(view.shown ? 'lockcard.hide' : 'lockcard.show'),
      onclick: () => { view.shown = !view.shown; paint(); }
    }, A.icon(view.shown ? 'eye' : 'eyeOff'));
    return [
      el('div', { class: 'lock-cards-head' }, title(t('card.title')), cards.length ? eye : null),
      note(t(cards.length ? 'lockcard.note' : 'lockcard.none')),
      cards.length ? el('ul', { class: 'lock-cards' }, cards.map(cardBox)) : null,
      cards.length ? null : el('a', Object.assign({ class: 'btn btn-primary btn-block store-app' }, A.cards.appAttrs('emoney/')), A.icon('plus'), t('card.openStore', { store: A.cards.storeName() })),
      cards.length ? null : el('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => afterUnlocking(() => A.cards.add()) }, t('lockcard.add')),
      cards.length && !cards.some(A.cards.usesStore) ? null
        : altStoreLink(),
      el('button', { type: 'button', class: 'btn btn-quiet btn-block lock-back', onclick: () => go('enter', { message: '' }) }, t('common.back'))
    ];
  }

  const shortcut = () => el('button', {
    type: 'button', class: 'lock-shortcut', 'aria-label': t('card.title'),
    onclick: () => { wanted = null; go('cards', { flow: 'unlock', shown: false }); }
  }, A.icon('emoney'), el('span', null, t('lockcard.button')));

  function paint() {
    if (!screen) return;
    clearTimeout(timer);
    view.press = null;
    const content = VIEWS[view.mode]();
    if (view.mode === 'enter' && view.hint) content.unshift(el('p', { class: 'notice info lock-hint' }, view.hint));
    screen.setAttribute('aria-label', t('lock.title'));
    screen.dataset.mode = view.mode;
    screen.replaceChildren(...[
      view.mode === 'enter' && view.flow === 'unlock' && A.prefs.lockCards !== false ? shortcut() : null,
      A.brand(true), el('div', { class: 'lock-actions' }, content)
    ].filter(Boolean));
  }

  function seal(mode, flow) {
    wanted = null;
    view = { mode: mode, flow: flow };
    if (!screen) {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      behind().forEach((node) => { node.inert = true; });
      document.documentElement.classList.add('sealed');
      screen = el('div', { class: 'lock', role: 'dialog', 'aria-modal': 'true' });
      document.body.append(screen);
    }
    paint();
  }
  /* ---------- Verifikasi sebelum pekerjaan berbahaya ---------- */
  /* Menjalankan "work" hanya sesudah pemilik terverifikasi. Hasilnya
     { value } bila selesai, null bila dibatalkan; kegagalan diteruskan. */
  L.guard = function (work, kind) {
    if (screen) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      guarded = { work: work, kind: kind || 'wipe', resolve: resolve, reject: reject };
      strayed = false;
      seal('verify', 'verify');
    });
  };
  /* Menutup layar verifikasi. Bila sempat ditinggal lama, kunci diminta lagi. */
  function leave() {
    const relock = strayed && L.isOn();
    strayed = false;
    if (relock) seal('enter', 'unlock');
    else unseal();
  }
  function abandon() {
    const job = guarded;
    guarded = null;
    leave();
    if (job) job.resolve(null);
  }
  function passed() {
    const job = guarded;
    if (!job) return;
    strayed = false;
    go('working', { message: '' });
    job.work().then((value) => {
      if (guarded !== job) return;
      guarded = null;
      leave();
      job.resolve({ value: value });
    }, (error) => {
      if (guarded !== job) return;
      guarded = null;
      leave();
      job.reject(error);
    });
  }

  /* Isi layar di belakang tidak diubah, jadi isian yang belum disimpan tetap ada. */
  function unseal() {
    leftAt = 0;
    clearTimeout(timer);
    if (!screen) return;
    screen.remove();
    screen = null;
    view = null;
    document.documentElement.classList.remove('sealed');
    behind().forEach((node) => { node.inert = false; });
    const action = wanted;
    wanted = null;
    if (action && A.store.config) setTimeout(action, 0);
    else if (L.afterUnlock) setTimeout(L.afterUnlock, 0);
  }

  L.onStart = () => {
    if (L.isOn()) seal('enter', 'unlock');
    else if (L.needsPin()) seal('create', 'setup');
  };
  /* Dipanggil dari menu Atur. */
  L.change = () => seal('current', 'change');
  L.turnOff = () => seal('current', 'off');
  L.create = () => seal('create', 'enable');
  L.relabel = () => { if (screen) paint(); };

  document.addEventListener('keydown', (e) => {
    if (!screen || !view || !view.press || e.metaKey || e.ctrlKey) return;
    if (/^\d$/.test(e.key)) view.press(e.key);
    else if (e.key === 'Backspace') view.press('back');
    else return;
    e.preventDefault();
  });

  /* Layar yang sudah melewati pemeriksaan, tetapi belum selesai. */
  const unfinished = () => !!screen && (view.flow === 'recover' || view.mode === 'face');

  document.addEventListener('visibilitychange', () => {
    if (!L.isOn() || !A.store.config || asking) return;
    /* Layar verifikasi sendiri sudah menutup isi aplikasi, dan membuka email
       untuk mengambil kode tidak boleh membatalkannya. */
    if (view && view.flow === 'verify') {
      if (document.visibilityState === 'hidden') awayAt = Date.now();
      else {
        if (awayAt && Date.now() - awayAt >= L.grace() * 1000) strayed = true;
        awayAt = 0;
      }
      return;
    }
    if (unfinished()) {
      if (document.visibilityState === 'hidden') awayAt = Date.now();
      else if (awayAt && Date.now() - awayAt >= L.grace() * 1000) seal('enter', 'unlock');
      if (document.visibilityState !== 'hidden') awayAt = 0;
      return;
    }
    if (document.visibilityState === 'hidden') {
      /* Ditutup saat pindah aplikasi, supaya isinya tidak terlihat di daftar aplikasi. */
      if (!screen || optional(view.flow)) {
        seal('enter', 'unlock');
        leftAt = Date.now();
      }
    } else if (screen && leftAt) {
      if (Date.now() - leftAt < L.grace() * 1000) unseal();
      else leftAt = 0;
    }
  });

  A.store.subscribe(() => { if (!A.store.config && (saved || screen)) L.forget(); });
})();
