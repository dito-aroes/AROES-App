/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : util.js
 * Fungsi : Alat bantu dasar: tanggal, format Rupiah, sensor nominal,
 *          dan pembuat elemen tampilan.
 * ===================================================================== */
(function () {
  'use strict';
  const A = (window.Arus = window.Arus || {});
  A.VERSION = '1.0.0';
  A.lang = 'id';

  A.uid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  };

  /* ---------- Tanggal: selalu teks "YYYY-MM-DD" ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const toUTC = (iso) => new Date(iso + 'T00:00:00Z');
  const fromUTC = (d) => d.toISOString().slice(0, 10);

  A.today = function (now) {
    const d = now || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  A.timeNow = function () {
    const d = new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  A.isDate = function (s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    const d = toUTC(s);
    return !isNaN(d.getTime()) && fromUTC(d) === s;
  };
  A.addDays = function (iso, n) {
    const d = toUTC(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return fromUTC(d);
  };
  A.daysBetween = function (from, to) {
    return Math.round((toUTC(to) - toUTC(from)) / 86400000);
  };
  A.addMonths = function (iso, n) {
    const parts = iso.split('-').map(Number);
    const target = new Date(Date.UTC(parts[0], parts[1] - 1 + n, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(parts[2], lastDay));
    return fromUTC(target);
  };
  A.startOfWeek = function (iso) {
    return A.addDays(iso, -((toUTC(iso).getUTCDay() + 6) % 7));
  };
  A.startOfMonth = (iso) => iso.slice(0, 8) + '01';
  A.endOfMonth = (iso) => A.addDays(A.addMonths(A.startOfMonth(iso), 1), -1);
  A.locale = () => (A.lang === 'en' ? 'en-GB' : 'id-ID');
  A.fmtDate = function (iso, style) {
    if (!A.isDate(iso)) return '';
    const opts = Object.assign({ timeZone: 'UTC' }, style || { day: 'numeric', month: 'short', year: 'numeric' });
    return new Intl.DateTimeFormat(A.locale(), opts).format(toUTC(iso));
  };

  /* ---------- Rupiah ---------- */
  const group = (n) => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  A.groupDigits = group;
  A.fmtRp = (n) => (n < 0 ? '−' : '') + 'Rp ' + group(n);
  A.fmtShort = function (n) {
    const abs = Math.abs(n);
    const units = A.lang === 'en' ? ['B', 'M', 'K'] : [' M', ' jt', ' rb'];
    const fmt = (v) => new Intl.NumberFormat(A.locale(), { maximumFractionDigits: v < 100 ? 1 : 0 }).format(v);
    const sign = n < 0 ? '−' : '';
    if (abs >= 1e9) return sign + fmt(abs / 1e9) + units[0];
    if (abs >= 1e6) return sign + fmt(abs / 1e6) + units[1];
    if (abs >= 1e3) return sign + fmt(abs / 1e3) + units[2];
    return sign + fmt(abs);
  };

  /* ---------- Sensor nominal ---------- */
  A.privacy = { hidden: true };
  A.MASK = 'Rp ••••••';
  A.money = (n) => (A.privacy.hidden ? A.MASK : A.fmtRp(n));
  A.moneyShort = (n) => (A.privacy.hidden ? '•••' : A.fmtShort(n));
  A.maskText = (text) => (A.privacy.hidden
    ? String(text || '').replace(/(rp|idr)\s*\.?\s*[\d][\d.,]*/gi, 'Rp ••••')
    : String(text || ''));

  /* ---------- Pembuat elemen (aman: teks selalu textContent) ---------- */
  function appendAll(node, kids) {
    for (const k of kids) {
      if (k === null || k === undefined || k === false) continue;
      if (Array.isArray(k)) appendAll(node, k);
      else node.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
  }
  A.el = function (tag, props, ...kids) {
    const node = document.createElement(tag);
    let value;
    for (const [key, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (key === 'class') node.className = v;
      else if (key.startsWith('on') && typeof v === 'function') node.addEventListener(key.slice(2), v);
      else if (key === 'value') value = v;
      else if (key === 'checked') node.checked = true;
      else if (key === 'dataset') Object.assign(node.dataset, v);
      else node.setAttribute(key, v === true ? '' : v);
    }
    appendAll(node, kids);
    if (value !== undefined) node.value = value;
    return node;
  };
  A.svg = function (tag, attrs, ...kids) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v !== undefined && v !== null) node.setAttribute(k, v);
    }
    appendAll(node, kids);
    return node;
  };
  A.sum = (list, pick) => list.reduce((total, item) => total + (pick ? pick(item) : item), 0);

  /* Penyimpanan lokal yang tidak membuat aplikasi macet bila ditolak. */
  A.load = function (key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  };
  A.save = function (key, value) {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  };
})();
