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
      const demo = localStorage.getItem('aroes.demo') === '1';
      const prefs = JSON.parse(localStorage.getItem((demo ? 'demo.' : '') + 'arus.prefs')) || {};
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

  /* HP harus tegak. Android terpasang dikunci lewat manifest; iPhone tidak
     mengizinkan situs mengunci layar, jadi layar miring ditutup. Yang dibaca
     posisi layar, bukan ukuran jendela, supaya keyboard tidak ikut memicu. */
  function upright() {
    const phone = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
    const type = screen.orientation && screen.orientation.type;
    const sideways = type ? type.startsWith('landscape') : Math.abs(window.orientation || 0) === 90;
    document.documentElement.classList.toggle('sideways', Boolean(phone && sideways));
  }
  upright();
  window.addEventListener('orientationchange', upright);
  window.addEventListener('resize', upright);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', upright);

  apply();
  if (media && media.addEventListener) media.addEventListener('change', apply);
})();
