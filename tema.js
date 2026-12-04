/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : tema.js
 * Fungsi : Tema gelap, terang, atau ikut pengaturan HP. Dimuat paling awal
 *          supaya warna sudah benar sebelum layar digambar.
 * ===================================================================== */
(function () {
  'use strict';
  const A = (window.Arus = window.Arus || {});
  const CHOICES = ['dark', 'light', 'auto'];
  const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

  function saved() {
    try {
      const prefs = JSON.parse(localStorage.getItem('arus.prefs')) || {};
      return CHOICES.includes(prefs.theme) ? prefs.theme : 'dark';
    } catch (e) {
      return 'dark';
    }
  }

  let choice = saved();

  function apply() {
    const mode = choice === 'light' || (choice === 'auto' && media && media.matches) ? 'light' : 'dark';
    document.documentElement.dataset.theme = mode;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', mode);
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute('content', mode === 'light' ? '#eef2f9' : '#0a1121');
  }

  A.theme = {
    get: () => choice,
    set: (next) => {
      choice = CHOICES.includes(next) ? next : 'dark';
      apply();
    }
  };

  apply();
  if (media && media.addEventListener) media.addEventListener('change', apply);
})();
