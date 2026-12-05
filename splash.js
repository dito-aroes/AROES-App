/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : splash.js
 * Fungsi : Animasi pembuka: gelombang mengalir masuk, menyatu menjadi
 *          gelombang pada logo, lalu huruf A dan tulisan AROES menyusul.
 *          Hanya muncul bila AROES sudah ditinggal 2 menit atau lebih (atau
 *          baru pertama dibuka), sekitar 2 detik, dan bisa dilewati dengan
 *          satu ketukan.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const svg = A.svg;

  /* Bentuk yang sama dengan logo-tanda.svg. */
  const LEG = 'M747 740 L882 961 C901 993 925 1015 962 1015 L1163 1016 C1169 1016 1171 1013 1168 1008 L999 740 Z';
  const CAP = 'M284 836 L552 384 C583 332 630 304 686 304 C744 304 792 333 824 385 L984 646 C906 596 820 553 730 553 C646 553 588 584 504 650 C420 716 385 756 284 836 Z';
  const WAVE = 'M119 914 C145 919 162 920 182 920 C283 920 364 862 450 790 C560 698 640 629 765 629 C912 629 1052 722 1180 816 C1085 791 980 748 880 748 C781 748 708 776 630 841 C527 928 450 1003 320 1003 C226 1003 166 966 119 914 Z';
  /* Tiga alur yang datang dari kiri dan berakhir di garis tengah gelombang. */
  const FLOWS = [
    'M-900 760 C-700 560 -520 1010 -260 880 C-80 790 20 925 190 940 C360 950 520 680 765 680 C920 680 1060 748 1180 816',
    'M-900 900 C-690 1080 -480 660 -250 800 C-60 915 40 905 190 935 C370 962 520 692 765 692 C920 692 1060 756 1180 816',
    'M-900 1020 C-720 820 -500 1100 -270 960 C-90 850 40 960 190 955 C380 945 530 704 765 704 C920 704 1060 764 1180 816'
  ];

  const stops = (list) => list.map((s) => svg('stop', { offset: s[0], 'stop-color': s[1] }));
  const gradient = (id, from, to, list) => svg('linearGradient', { id: id, gradientUnits: 'userSpaceOnUse', x1: from[0], y1: from[1], x2: to[0], y2: to[1] }, stops(list));

  function mark(light) {
    const defs = svg('defs', null,
      gradient('sp-wave', [119, 960], [1180, 700], [[0, '#1a78d3'], [0.34, '#3a96e4'], [0.6, '#62b4f1'], [1, '#3290e0']]),
      /* Alurnya memudar ke kiri supaya tampak mengalir masuk. */
      gradient('sp-flow', [-900, 0], [1180, 0], [[0, 'rgba(26,120,211,0)'], [0.45, '#1a78d3'], [0.8, '#62b4f1'], [1, '#3290e0']]),
      light
        ? gradient('sp-cap', [0, 0], [760, 1100], [[0, '#215b9e'], [0.28, '#143b73'], [0.62, '#061d44'], [1, '#020f2a']])
        : gradient('sp-cap', [760, 470], [990, 660], [[0.35, '#fef8f0'], [1, '#cfd3dc']]),
      light
        ? gradient('sp-leg', [880, 752], [975, 985], [[0, '#4a6396'], [0.35, '#143b73'], [1, '#05183a']])
        : gradient('sp-leg', [880, 752], [975, 985], [[0, '#34466a'], [0.3, '#8e98ac'], [0.66, '#dcdcdf'], [1, '#f8f3ee']]));
    return svg('svg', { viewBox: '113 298 1074 724', class: 'splash-mark', 'aria-hidden': 'true', focusable: 'false' },
      defs,
      FLOWS.map((d, i) => svg('path', { d: d, class: 'splash-flow f' + (i + 1), pathLength: '100', fill: 'none', stroke: 'url(#sp-flow)' })),
      svg('path', { d: LEG, class: 'splash-leg', fill: 'url(#sp-leg)' }),
      svg('path', { d: CAP, class: 'splash-cap', fill: 'url(#sp-cap)' }),
      svg('path', { d: WAVE, class: 'splash-wave', fill: 'url(#sp-wave)' }));
  }

  A.splash = function () {
    const light = document.documentElement.dataset.theme === 'light';
    const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const screen = el('div', { class: 'splash' + (calm ? ' calm' : ''), role: 'img', 'aria-label': 'AROES. Keep Life in Flow' },
      mark(light),
      el('div', { class: 'splash-word' }, el('img', { src: light ? 'logo-tulisan-terang.svg' : 'logo-tulisan.svg', alt: '' })),
      el('p', { class: 'splash-tagline', lang: 'en', 'aria-hidden': 'true' }, 'Keep Life in Flow'));
    let done = false;
    const leave = () => {
      if (done) return;
      done = true;
      screen.classList.add('out');
      setTimeout(() => screen.remove(), 260);
    };
    screen.addEventListener('click', leave);
    document.addEventListener('keydown', leave, { once: true, capture: true });
    document.body.append(screen);
    setTimeout(leave, calm ? 500 : 1700);
  };

  const switchedOff = () => {
    try { return localStorage.getItem('arus.splash') === 'off'; } catch (e) { return false; /* penyimpanan diblokir */ }
  };

  /* Animasi hanya untuk yang kembali sesudah lama: kalau baru saja ditinggal
     (pindah aplikasi sebentar, atau ditutup lalu dibuka lagi), langsung ke halaman.
     Waktu terakhir AROES terlihat dicatat di HP ini. */
  const IDLE_MS = 2 * 60000;
  const SEEN = 'arus.seen';
  const seen = () => {
    try { return Number(localStorage.getItem(SEEN)) || 0; } catch (e) { return 0; }
  };
  const mark_ = () => {
    /* Tanggal palsu dari simulasi tidak ditulis ke simpanan bersama. */
    if (window.Arus && window.Arus.simDate) return;
    try { localStorage.setItem(SEEN, String(Date.now())); } catch (e) { /* penyimpanan diblokir */ }
  };
  const idle = (since) => !since || Date.now() - since >= IDLE_MS;

  let awayAt = 0;
  let picking = false;
  document.addEventListener('click', (e) => {
    if (e.target && e.target.type === 'file') picking = true;
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { awayAt = Date.now(); mark_(); return; }
    const long = awayAt && idle(awayAt);
    awayAt = 0;
    /* Sesudah memilih file atau memotret tidak diputar. */
    const skip = picking;
    picking = false;
    if (long && !skip && !switchedOff() && !document.querySelector('.splash')) A.splash();
  });
  window.addEventListener('pagehide', mark_);

  /* Datang dari ketukan notifikasi: langsung ke tujuannya. */
  const direct = /^#(riwayat|pengingat)\/./.test(location.hash);
  if (!switchedOff() && !direct && document.visibilityState !== 'hidden' && idle(seen())) A.splash();
  /* Selama terlihat, catatannya diperbarui: HP bisa menutup AROES tanpa pamit. */
  setInterval(() => { if (document.visibilityState === 'visible') mark_(); }, 20000);
  if (document.visibilityState !== 'hidden') mark_();
})();
