/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : notifikasi.js
 * Fungsi : Mengaktifkan notifikasi push di iPhone, menyimpan salinan
 *          pengingat untuk service worker, dan angka di ikon aplikasi.
 * Catatan: Server diberi alamat push dan kunci publik perangkat ini
 *          agar isi notifikasi transaksi bisa dienkripsi untuknya.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const N = (A.push = { registration: null, subscription: null, testAt: 0 });
  const DATA_CACHE = 'arus-data';

  N.supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  N.isOn = () => !!N.subscription && window.Notification && Notification.permission === 'granted';

  function keyBytes(base64Url) {
    const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((base64Url.length + 3) % 4);
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  }
  function sameKey(subscription, base64Url) {
    const current = subscription.options && subscription.options.applicationServerKey;
    if (!current || !base64Url) return true;
    const a = new Uint8Array(current);
    const b = keyBytes(base64Url);
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }

  /* Naikkan bila isi pendaftaran berubah, supaya perangkat mendaftar ulang. */
  const FORMAT = 3;
  /* iOS 18.4 ke atas membuka halaman tujuan sendiri (Declarative Web Push);
     server perlu tahu alamat aplikasi ini untuk menyusun tujuannya. */
  const declarative = () => 'pushManager' in window || A.device.type === 'iphone' || A.device.type === 'ipad';
  const register = async (subscription) => {
    const epoch = A.store.data.push.epoch || 0;
    const res = await A.api('pushSubscribe', {
      endpoint: subscription.endpoint, keys: subscription.toJSON().keys,
      app: declarative() ? new URL('./', location.href).href : ''
    });
    A.prefs.pushFormat = FORMAT;
    A.prefs.pushEpoch = epoch;
    return res;
  };

  N.init = async function (registration) {
    N.registration = registration;
    if (!N.supported()) return;
    try {
      N.subscription = await registration.pushManager.getSubscription();
      await N.refresh();
    } catch (e) {
      console.warn(e);
      A.log('push', 'gagal menyiapkan: ' + (e.message || e));
    }
    A.store.emit();
  };

  /* Pastikan server mengenal perangkat ini (alamat push bisa berubah). */
  N.refresh = async function () {
    const S = A.store;
    if (!N.subscription || !S.config) return;
    const key = S.data.push.publicKey;
    if (key && !sameKey(N.subscription, key)) {
      await N.subscription.unsubscribe();
      N.subscription = null;
      A.prefs.pushEndpoint = '';
      A.savePrefs();
      return;
    }
    if (Notification.permission !== 'granted') return;
    if (A.prefs.pushEndpoint === N.subscription.endpoint && A.prefs.pushFormat === FORMAT && (A.prefs.pushEpoch || 0) === (S.data.push.epoch || 0) && S.data.push.devices > 0) return;
    /* Server lama belum mengenal format baru: coba lagi setelah diperbarui. */
    if (A.serverTooOld(S.data.version)) return;
    try {
      const res = await register(N.subscription);
      A.prefs.pushEndpoint = N.subscription.endpoint;
      A.savePrefs();
      S.data.push.devices = res.devices;
    } catch (e) {
      console.warn(e);
    }
  };

  /* Harus dipanggil langsung dari ketukan tombol (syarat iPhone). */
  N.enable = async function () {
    if (!N.supported() || !N.registration) throw new A.ApiError('push_unsupported');
    const key = A.store.data.push.publicKey;
    if (!key) throw new A.ApiError('push_need_sync');
    const permission = await Notification.requestPermission();
    A.log('push', 'izin notifikasi: ' + permission);
    if (permission !== 'granted') throw new A.ApiError('push_denied');
    const subscription = await N.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
    const res = await register(subscription);
    N.subscription = subscription;
    A.prefs.pushEndpoint = subscription.endpoint;
    A.savePrefs();
    A.store.data.push.devices = res.devices;
    await N.writeSnapshot();
    A.store.emit();
  };

  N.disable = async function () {
    if (!N.subscription) return;
    const endpoint = N.subscription.endpoint;
    await N.subscription.unsubscribe();
    N.subscription = null;
    A.prefs.pushEndpoint = '';
    A.savePrefs();
    try {
      const res = await A.api('pushUnsubscribe', { endpoint: endpoint });
      A.store.data.push.devices = res.devices;
    } catch (e) {
      console.warn(e);
    }
    A.store.emit();
  };

  /* Salinan lokal yang dibaca service worker saat push datang. */
  N.writeSnapshot = async function () {
    if (!('caches' in window)) return;
    try {
      const cache = await caches.open(DATA_CACHE);
      const snapshot = {
        lang: A.lang,
        testAt: N.testAt,
        time: window.ArusReminder.hourTime(A.store.data.settings.notify.hour),
        reminders: A.store.data.reminders.map((r) => ({
          id: r.id, title: r.title, dueDate: r.dueDate, offsets: r.offsets, notifyTime: r.notifyTime, location: r.location, status: r.status,
          repeatEvery: r.repeatEvery, repeatUnit: r.repeatUnit, autoNext: r.autoNext, anchor: r.anchor
        }))
      };
      await cache.put(new URL('snapshot.json', location.href).href, new Response(JSON.stringify(snapshot), { headers: { 'Content-Type': 'application/json' } }));
    } catch (e) {
      console.warn(e);
    }
  };

  /* Tujuan notifikasi yang diketuk, dititipkan service worker. Dipakai bila
     pesannya tidak sampai, misalnya aplikasi baru dibangunkan. */
  N.takePending = async function () {
    if (!('caches' in window)) return '';
    try {
      const cache = await caches.open(DATA_CACHE);
      const key = new URL('pending-open.json', location.href).href;
      const hit = await cache.match(key);
      if (!hit) return '';
      await cache.delete(key);
      const data = await hit.json();
      const fresh = data && Date.now() - data.at < 120000;
      return fresh ? String(data.url).split('#')[1] || '' : '';
    } catch (e) {
      console.warn(e);
      return '';
    }
  };

  N.clearSnapshot = async function () {
    if ('caches' in window) await caches.delete(DATA_CACHE);
  };

  N.updateBadge = function (count) {
    if (!navigator.setAppBadge) return;
    const done = count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge();
    if (done && done.catch) done.catch(() => {});
  };

  N.sendTest = async function () {
    N.testAt = Date.now();
    await N.writeSnapshot();
    return A.api('testNotif', {});
  };

  /* Mode Demo: langganan push, salinan untuk service worker, dan angka di ikon
     aplikasi adalah milik data asli, jadi tidak disentuh sama sekali. */
  if (A.isDemo) {
    const off = async () => { throw new A.ApiError('demo_off'); };
    N.init = async () => {};
    N.refresh = async () => {};
    N.enable = off;
    N.sendTest = off;
    N.disable = async () => {};
    N.writeSnapshot = async () => {};
    N.clearSnapshot = async () => {};
    N.updateBadge = () => {};
    N.takePending = async () => '';
  }
})();
