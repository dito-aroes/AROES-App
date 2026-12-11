'use strict';
/* Tampilan kartu di menu Dana: kartu bank, e-money, dan kredit/paylater bertumpuk
   kiri-kanan. Kartu tengah di depan; geser untuk mengganti. Warna kartu bisa diubah,
   disimpan di tempat ikon (kunci "acc:ID:color" berisi gambar PNG 1 piksel), jadi
   sama di semua perangkat dan tidak butuh perubahan di server. */
(function () {
  const A = window.Arus;
  const el = A.el;
  const D = A.deck = {};
  const position = {};

  /* ---------- Warna kartu ---------- */
  const DEFAULT = { bank: '#2b66b8', emoney: '#3a3a3c', credit: '#6a3fb5' };
  const SWATCHES = ['#2b66b8', '#6a3fb5', '#0e8f7a', '#c2410c', '#be185d', '#3a3a3c', '#e6e9ee', '#d9a21b'];
  const colorKey = (id) => A.icons.account(id) + ':color';

  const crcTable = (() => {
    const t = [];
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  const crc = (bytes) => { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  function chunk(type, data) {
    const body = Array.from(type, (c) => c.charCodeAt(0)).concat(data);
    return u32(data.length).concat(body, u32(crc(body)));
  }
  /* PNG 1x1 polos. Susunannya tetap, jadi warnanya terbaca lagi dari byte ke-49 sampai 51. */
  D.encode = function (hex) {
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    const raw = [0, r, g, b];
    let s1 = 1, s2 = 0;
    raw.forEach((v) => { s1 = (s1 + v) % 65521; s2 = (s2 + s1) % 65521; });
    const zlib = [0x78, 0x01, 0x01, 4, 0, 0xfb, 0xff].concat(raw, u32(((s2 << 16) | s1) >>> 0));
    const bytes = [137, 80, 78, 71, 13, 10, 26, 10].concat(
      chunk('IHDR', u32(1).concat(u32(1), [8, 2, 0, 0, 0])), chunk('IDAT', zlib), chunk('IEND', []));
    let text = '';
    bytes.forEach((v) => { text += String.fromCharCode(v); });
    return 'data:image/png;base64,' + btoa(text);
  };
  D.decode = function (data) {
    try {
      const text = atob(String(data).split(',')[1] || '');
      if (text.length !== 72 || text.charCodeAt(1) !== 80) return '';
      const hex = (i) => ('0' + text.charCodeAt(i).toString(16)).slice(-2);
      return '#' + hex(49) + hex(50) + hex(51);
    } catch (e) { return ''; }
  };
  D.colorOf = (id) => D.decode(A.icons.get(colorKey(id)));

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const toHex = (c) => '#' + c.map((v) => ('0' + Math.round(v).toString(16)).slice(-2)).join('');
  const mix = (hex, amount) => toHex(rgb(hex).map((v) => v * (1 - amount)));
  const lift = (hex, amount) => toHex(rgb(hex).map((v) => v + (255 - v) * amount));
  const light = (hex) => {
    const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32;
  };

  /* Jenis kartu: bank, emoney, atau credit. */
  D.typeOf = (account) => (A.insights.isCredit(account) ? 'credit' : A.cards.is(account) ? 'emoney' : 'bank');
  D.paint = function (node, account) {
    const hex = D.colorOf(account.id) || DEFAULT[D.typeOf(account)];
    const bright = light(hex);
    const set = (k, v) => node.style.setProperty(k, v);
    node.classList.toggle('light', bright);
    /* Gradasi jelas: sisi terang di kiri atas, sisi pekat di kanan bawah. */
    set('--c1', lift(hex, bright ? 0.4 : 0.22));
    set('--c2', mix(hex, bright ? 0.3 : 0.5));
    set('--ink', bright ? '#14202f' : '#ffffff');
    set('--inkbar', bright ? 'rgba(20, 32, 47, 0.18)' : 'rgba(255, 255, 255, 0.24)');
    set('--penbg', bright ? 'rgba(20, 32, 47, 0.12)' : 'rgba(255, 255, 255, 0.2)');
  };

  /* Empat angka saja berarti empat digit terakhir kartu: diberi titik di depannya. */
  const shownNumber = (number) => (/^\d{4}$/.test(String(number || '')) ? '\u2022\u2022\u2022\u2022' + number : number || '');

  const numberParts = (number) => (/^\d{4}$/.test(String(number || '')) ? [el('span', { class: 'deck-mask' }, '\u2022\u2022\u2022\u2022'), String(number)] : [shownNumber(number)]);

  /* ---------- Satu kartu ---------- */
  /* info: { amount, caption, sub, fill, warn } dari halaman-dana.js. */
  D.card = function (account, info, options) {
    const t = A.t;
    const preview = !!(options && options.preview);
    const pencil = preview ? null : el('button', {
      type: 'button', class: 'deck-pen', 'aria-label': t('deck.color', { name: account.name }), title: t('deck.color', { name: account.name }),
      onclick: (e) => { e.stopPropagation(); D.pickColor(account.id); }
    }, A.icon('pencil'));
    const copy = preview || !account.number ? null : el('button', {
      type: 'button', class: 'deck-copy', 'aria-label': t('acc.copyOf', { name: account.name }), title: t('acc.copyOf', { name: account.name }),
      onclick: (e) => { e.stopPropagation(); A.ui.copy(A.copyValue(account.number), t('acc.copied', { name: account.name })); }
    }, A.icon('copy'));
    /* Lambang contactless di tengah kanan, seperti kartu asli. */
    const nfc = A.svg('svg', { viewBox: '0 0 24 24', class: 'deck-nfc', 'aria-hidden': 'true', focusable: 'false' },
      ['M6 9.5a3.6 3.6 0 0 1 0 5', 'M9.6 7a7.4 7.4 0 0 1 0 10', 'M13.2 4.5a11 11 0 0 1 0 15', 'M16.8 2a14.6 14.6 0 0 1 0 20'].map((d) => A.svg('path', { d: d })));
    const fill = el('span', { class: 'deck-fill' });
    fill.style.width = info.fill + '%';
    const node = el('div', {
      class: 'deck-card type-' + D.typeOf(account) + (info.warn ? ' ' + info.warn : ''), dataset: { account: account.id },
      role: preview ? null : 'button', tabindex: preview ? null : '0', 'aria-label': preview ? null : account.name
    },
    el('div', { class: 'deck-top' }, el('span', { class: 'deck-name' }, account.name), el('span', { class: 'deck-kind' }, t('deck.' + D.typeOf(account)))),
    nfc,
    el('div', { class: 'deck-mid' },
      el('div', { class: 'deck-amount' + (info.negative ? ' negative' : '') }, info.amount, info.caption ? el('small', null, info.caption) : null),
      info.equiv ? el('div', { class: 'deck-equiv' }, info.equiv) : null,
      el('div', { class: 'deck-bar', 'aria-hidden': 'true' }, fill),
      el('div', { class: 'deck-sub' }, info.sub && info.sub.cloneNode ? info.sub.cloneNode(true) : info.sub)),
    el('div', { class: 'deck-bottom' }, el('span', { class: 'deck-numbox' }, el('span', { class: 'deck-no' + (shownNumber(account.number).length > 14 ? ' long' : '') }, ...numberParts(account.number)), copy), pencil));
    D.paint(node, account);
    return node;
  };

  /* ---------- Tumpukan: geser kiri-kanan tanpa ujung ---------- */
  /* cards: [{ node, make }]; make membuat kartu kedua bila hanya ada dua, supaya putarannya tetap utuh. */
  D.stack = function (key, cards, options) {
    const n = cards.length;
    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nodes = cards.map((c) => c.node);
    if (n === 2) cards.forEach((c) => nodes.push(c.make ? c.make() : c.node.cloneNode(true)));
    const N = nodes.length;
    const dots = el('div', { class: 'deck-dots', 'aria-hidden': 'true' }, cards.map(() => el('i')));
    const box = el('div', { class: 'deck', role: 'group', 'aria-roledescription': 'carousel' }, nodes);
    const wrap = (v) => ((v % N) + N) % N;
    /* Jarak bertanda kartu i dari posisi p, di antara -N/2 dan N/2. */
    const gap = (i, p) => wrap(i - p + N / 2) - N / 2;
    let pos = Math.min(n - 1, Math.max(0, position[key] || 0));
    let raf = 0;
    let shownAt = -1;

    function layout(p) {
      nodes.forEach((node, i) => {
        const d = gap(i, p);
        const a = Math.abs(d);
        node.style.setProperty('transform', 'translate3d(' + d * 10.5 + '%, 0, 0) scale(' + Math.max(0.78, 1 - 0.1 * a) + ')');
        node.style.setProperty('z-index', String(100 - Math.round(a * 10)));
        node.style.setProperty('--dim', String(Math.min(0.4, 0.2 * a)));
        node.style.setProperty('opacity', String(Math.max(0, Math.min(1, (1.5 - a) / 0.5))));
        node.style.setProperty('pointer-events', a > 1.2 ? 'none' : 'auto');
      });
      const at = wrap(Math.round(p)) % n;
      if (at !== shownAt) { shownAt = at; if (options && options.onFront) options.onFront(at); }
      Array.from(dots.children).forEach((d, i) => d.classList.toggle('on', i === at));
    }
    function settle() {
      pos = wrap(pos);
      position[key] = Math.round(pos) % n;
      layout(pos);
    }
    /* Gerak pegas: mulus dan melanjutkan kecepatan jari saat dilepas. */
    function go(target, quick, speed) {
      cancelAnimationFrame(raf);
      if (quick || calm) { pos = target; return settle(); }
      let v = speed || 0;
      let last = performance.now();
      const K = 260, C = 2 * Math.sqrt(K) * 0.92;
      const step = (now) => {
        const dt = Math.min(0.032, (now - last) / 1000);
        last = now;
        for (let i = 0; i < 2; i++) {
          const f = -K * (pos - target) - C * v;
          v += f * (dt / 2);
          pos += v * (dt / 2);
        }
        if (Math.abs(pos - target) < 0.0008 && Math.abs(v) < 0.004) { pos = target; return settle(); }
        layout(pos);
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }

    /* Geseran jari; ketukan pendek membuka kartu (atau memajukan kartu belakang). */
    let down = null;
    box.addEventListener('pointerdown', (e) => {
      if (n < 2 || e.target.closest('.deck-pen, .deck-copy')) return;
      cancelAnimationFrame(raf);
      pos = wrap(pos);
      down = { x: e.clientX, start: pos, moved: false, id: e.pointerId, last: e.clientX, lastT: performance.now(), v: 0, queued: false };
    });
    box.addEventListener('pointermove', (e) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x;
      if (!down.moved && Math.abs(dx) > 8) { down.moved = true; try { box.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ } }
      if (!down.moved) return;
      const unit = (box.clientWidth || 320) * 0.62;
      pos = down.start - dx / unit;
      const now = performance.now();
      const dt = Math.max(1, now - down.lastT);
      down.v = down.v * 0.6 + (-(e.clientX - down.last) / unit / dt * 1000) * 0.4;
      down.last = e.clientX; down.lastT = now;
      if (!down.queued) { down.queued = true; requestAnimationFrame(() => { if (down) { down.queued = false; layout(pos); } }); }
    });
    const finish = (e) => {
      if (!down || (e && e.pointerId !== down.id)) return;
      const was = down;
      down = null;
      if (!was.moved) return;
      box.dataset.dragged = '1';
      setTimeout(() => { delete box.dataset.dragged; }, 60);
      const flick = Math.abs(was.v) > 0.8 ? Math.sign(was.v) * Math.min(1, Math.abs(was.v) / 4) : 0;
      go(Math.round(pos + flick * 0.6), false, was.v * 0.35);
    };
    box.addEventListener('pointerup', finish);
    box.addEventListener('pointercancel', finish);

    nodes.forEach((node, i) => {
      const open = () => {
        if (box.dataset.dragged) return;
        const d = gap(i, pos);
        if (Math.abs(d) > 0.5) return go(pos + d);
        A.openAccountSheet(node.dataset.account);
      };
      node.addEventListener('click', open);
      node.addEventListener('keydown', (e) => {
        if (e.target !== node) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
        else if (n > 1 && e.key === 'ArrowRight') { e.preventDefault(); go(Math.round(pos) + 1); }
        else if (n > 1 && e.key === 'ArrowLeft') { e.preventDefault(); go(Math.round(pos) - 1); }
      });
      if (i >= n) { node.setAttribute('aria-hidden', 'true'); node.setAttribute('tabindex', '-1'); node.querySelectorAll('button').forEach((b) => b.setAttribute('tabindex', '-1')); }
    });
    layout(pos);
    return el('div', { class: 'deck-wrap' }, box, n > 1 ? dots : null);
  };

  /* ---------- Ubah warna ---------- */
  D.pickColor = function (id) {
    const t = A.t;
    if (A.serverTooOld(A.store.data.version, A.SERVER_ICONS)) return A.ui.toast(t('ico.oldServer'), 'error', 6000);
    const account = A.accountInfo(id, A.store.data.settings);
    const holder = el('div', { class: 'deck-preview' });
    const swatches = el('div', { class: 'deck-swatches', role: 'radiogroup', 'aria-label': t('deck.colorTitle') });
    const infoFor = A.deck.infoFor;
    let sheet = null;

    function draw() {
      const now = A.accountInfo(id, A.store.data.settings);
      const info = infoFor && infoFor(now);
      holder.replaceChildren(info ? D.card(now, info, { preview: true }) : el('span'));
      const current = D.colorOf(id);
      const choose = (hex) => {
        A.ui.saveFeedback(A.store.enqueue({ type: 'icon', id: colorKey(id), data: hex ? D.encode(hex) : '' }), t(hex ? 'deck.saved' : 'deck.reset'));
        A.refresh();
        draw();
      };
      const picker = el('input', { type: 'color', class: 'deck-custom-input', 'aria-label': t('deck.custom'), value: current || DEFAULT[D.typeOf(now)] });
      picker.addEventListener('change', () => choose(picker.value.toLowerCase()));
      swatches.replaceChildren(
        el('button', { type: 'button', role: 'radio', 'aria-checked': current ? 'false' : 'true', class: 'deck-swatch auto' + (current ? '' : ' on'), onclick: () => choose('') }, t('deck.auto')),
        ...SWATCHES.map((hex) => {
          const b = el('button', { type: 'button', role: 'radio', 'aria-checked': hex === current ? 'true' : 'false', class: 'deck-swatch' + (hex === current ? ' on' : ''), 'aria-label': hex, onclick: () => choose(hex) });
          b.style.setProperty('background', hex);
          return b;
        }),
        el('label', { class: 'deck-swatch custom', title: t('deck.custom') }, '+', picker));
    }
    draw();
    sheet = A.ui.sheet({
      title: account.name,
      className: 'sheet-form',
      body: [holder, el('p', { class: 'label' }, t('deck.colorTitle')), swatches, el('p', { class: 'field-hint' }, t('deck.hint'))]
    });
  };
})();
