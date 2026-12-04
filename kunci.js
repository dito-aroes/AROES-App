/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : kunci.js
 * Fungsi : Kunci layar dengan Face ID. iPhone menyimpan sebuah passkey
 *          untuk alamat aplikasi ini, dan AROES meminta iPhone memeriksa
 *          wajahmu (atau kode sandi iPhone) sebelum layar dibuka.
 * Batasan: Ini mengunci tampilan, bukan mengenkripsi data di HP. Akses ke
 *          server tetap dijaga oleh kode rahasia.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const KEY = 'arus.lock';
  const USER_KEY = 'arus.lockUser';
  const L = (A.lock = { GRACE: [0, 60, 300] });

  let saved = A.load(KEY, null);
  let screen = null;
  let leftAt = 0;
  let asking = false;

  const toText = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const random = (size) => crypto.getRandomValues(new Uint8Array(size));

  function failure(name) {
    const error = new Error(name);
    error.name = name;
    return error;
  }
  /* Jawaban harus untuk permintaan ini, dari alamat ini. */
  function checkReply(credential, type, challenge) {
    const client = JSON.parse(new TextDecoder().decode(credential.response.clientDataJSON));
    if (client.type !== type || client.challenge !== toText(challenge) || client.origin !== location.origin) throw failure('DataError');
  }
  /* Bit "pengguna diverifikasi": Face ID, Touch ID, atau kode sandi sudah diperiksa. */
  const userVerified = (data) => !!data && (new Uint8Array(data)[32] & 0x04) === 0x04;

  L.isOn = () => !!(saved && typeof saved.id === 'string' && saved.id);
  L.grace = () => (saved && L.GRACE.includes(saved.grace) ? saved.grace : 60);
  L.setGrace = (seconds) => {
    if (!L.isOn() || !L.GRACE.includes(seconds)) return;
    saved.grace = seconds;
    A.save(KEY, saved);
  };
  L.supported = () => !!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials);
  L.sealed = () => !!screen;
  L.reason = (error) => {
    const name = (error && error.name) || 'Error';
    return name === 'NotAllowedError' || name === 'AbortError' ? A.t('lock.cancelled') : A.t('lock.failed', { detail: name });
  };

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
      saved = { id: toText(credential.rawId), grace: L.grace() };
      if (!A.save(KEY, saved)) {
        saved = null;
        throw failure('QuotaExceededError');
      }
    } finally {
      asking = false;
    }
  };

  L.verify = async function () {
    if (asking) throw failure('NotAllowedError');
    asking = true;
    try {
      const challenge = random(32);
      const credential = await navigator.credentials.get({
        publicKey: {
          challenge: challenge,
          allowCredentials: [{ type: 'public-key', id: toBytes(saved.id), transports: ['internal'] }],
          userVerification: 'required',
          timeout: 60000
        }
      });
      checkReply(credential, 'webauthn.get', challenge);
      if (toText(credential.rawId) !== saved.id || !userVerified(credential.response.authenticatorData)) throw failure('SecurityError');
    } finally {
      asking = false;
    }
  };

  /* Mematikan kunci juga harus lolos Face ID. */
  L.disable = async function () {
    await L.verify();
    L.forget();
  };
  L.forget = function () {
    saved = null;
    A.save(KEY, null);
    unseal();
  };

  /* ---------- Layar terkunci ---------- */
  const behind = () => ['app', 'layer', 'toasts'].map((id) => document.getElementById(id));

  function paint() {
    const t = A.t;
    const error = el('p', { class: 'form-error', role: 'alert' });
    const label = el('span', null, t('lock.open'));
    const open = el('button', { type: 'button', class: 'btn btn-primary btn-block lock-open' }, A.icon('face'), label);
    open.addEventListener('click', () => {
      if (asking) return;
      error.textContent = '';
      const work = L.verify();
      open.disabled = true;
      label.textContent = t('lock.checking');
      work.then(unseal, (e) => {
        open.disabled = false;
        label.textContent = t('lock.open');
        error.textContent = L.reason(e);
      });
    });

    const erase = el('button', { type: 'button', class: 'btn btn-danger btn-block' }, t('lock.reset'));
    erase.addEventListener('click', async () => {
      erase.disabled = true;
      erase.textContent = t('lock.resetting');
      await A.forgetDevice();
    });
    const help = el('button', { type: 'button', class: 'text-btn', 'aria-expanded': 'false' }, t('lock.help'));
    const panel = el('div', { class: 'lock-help', hidden: true }, el('p', null, t('lock.resetText')), erase,
      el('button', { type: 'button', class: 'btn btn-quiet btn-block', onclick: () => showHelp(false) }, t('common.cancel')));
    function showHelp(value) {
      panel.hidden = !value;
      help.hidden = value;
      open.hidden = value;
      error.textContent = '';
      help.setAttribute('aria-expanded', value ? 'true' : 'false');
    }
    help.addEventListener('click', () => showHelp(true));

    screen.setAttribute('aria-label', t('lock.title'));
    screen.replaceChildren(A.brand(true), el('div', { class: 'lock-actions' }, error, open, help, panel));
  }

  L.seal = function () {
    if (screen) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    behind().forEach((node) => { node.inert = true; });
    document.documentElement.classList.add('sealed');
    screen = el('div', { class: 'lock', role: 'dialog', 'aria-modal': 'true' });
    paint();
    document.body.append(screen);
  };
  /* Isi layar di belakang tidak diubah, jadi isian yang belum disimpan tetap ada. */
  function unseal() {
    leftAt = 0;
    if (!screen) return;
    screen.remove();
    screen = null;
    document.documentElement.classList.remove('sealed');
    behind().forEach((node) => { node.inert = false; });
  }

  L.onStart = () => { if (L.isOn()) L.seal(); };
  L.relabel = () => { if (screen) paint(); };

  document.addEventListener('visibilitychange', () => {
    if (!L.isOn() || !A.store.config) return;
    if (document.visibilityState === 'hidden') {
      /* Ditutup saat pindah aplikasi, supaya isinya tidak terlihat di daftar aplikasi. */
      if (!screen) {
        L.seal();
        leftAt = Date.now();
      }
    } else if (screen && leftAt) {
      if (Date.now() - leftAt < L.grace() * 1000) unseal();
      else leftAt = 0;
    }
  });

  /* Sambungan diputus: kunci ikut dihapus. */
  A.store.subscribe(() => { if (!A.store.config && (saved || screen)) L.forget(); });
})();
