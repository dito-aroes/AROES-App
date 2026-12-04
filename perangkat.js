/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : perangkat.js
 * Fungsi : Mengenali jenis perangkat, supaya layar kunci menyebut cara buka
 *          yang sesuai: Face ID (iPhone), sidik jari (Android), passcode saja
 *          (laptop/komputer), atau "biometrik" bila tidak bisa dipastikan.
 * Catatan: Hanya menentukan tampilan. Pemeriksaan wajah atau jari tetap
 *          dilakukan oleh sistem HP.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const D = (A.device = {});

  /* info: bentuk seperti navigator. Urutan pemeriksaan penting: Android juga
     menyebut "Linux", dan iPad modern mengaku sebagai Macintosh. */
  D.detect = function (info) {
    const agent = String((info && info.userAgent) || '');
    const touch = (info && info.maxTouchPoints) || 0;
    if (/iPhone|iPod/.test(agent)) return 'iphone';
    if (/iPad/.test(agent) || (/Macintosh/.test(agent) && touch > 1)) return 'ipad';
    if (/Android/i.test(agent)) return 'android';
    if (/Windows NT|Macintosh|CrOS|X11|Linux x86_64/.test(agent)) return 'desktop';
    return 'other';
  };

  D.type = D.detect(window.navigator);
  D.isDesktop = () => D.type === 'desktop';

  /* iPad bisa memakai Face ID atau Touch ID, jadi disebut "biometrik" saja. */
  D.bioKind = () => (D.type === 'iphone' ? 'face' : D.type === 'android' ? 'finger' : 'any');
  D.bioIcon = () => ({ face: 'face', finger: 'finger', any: 'bio' })[D.bioKind()];
  D.bioName = () => (D.bioKind() === 'face' ? 'Face ID' : A.t(D.bioKind() === 'finger' ? 'lock.bioFinger' : 'lock.bioAny'));
})();
