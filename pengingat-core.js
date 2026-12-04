/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : pengingat-core.js
 * Fungsi : Logika pengingat (hitung H-7/H-3/H-1, jadwal berikutnya,
 *          teks notifikasi, tautan peta/WhatsApp). Dipakai oleh
 *          halaman aplikasi DAN oleh service worker (sw.js).
 * ===================================================================== */
(function (root) {
  'use strict';
  const R = (root.ArusReminder = {});
  const DAY = 86400000;
  const parse = (iso) => Date.parse(iso + 'T00:00:00Z');
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

  R.OFFSETS = [7, 3, 1];
  R.daysUntil = (today, due) => Math.round((parse(due) - parse(today)) / DAY);

  R.addInterval = function (date, every, unit) {
    if (unit === 'hari') return iso(parse(date) + every * DAY);
    if (unit === 'minggu') return iso(parse(date) + every * 7 * DAY);
    const months = unit === 'tahun' ? every * 12 : every;
    const p = date.split('-').map(Number);
    const target = new Date(Date.UTC(p[0], p[1] - 1 + months, 1));
    const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(p[2], last));
    return target.toISOString().slice(0, 10);
  };

  /* ---------- Pengulangan ---------- */
  R.PRESETS = [
    ['none', 0, ''], ['d1', 1, 'hari'], ['w1', 1, 'minggu'], ['w2', 2, 'minggu'],
    ['m1', 1, 'bulan'], ['m3', 3, 'bulan'], ['m6', 6, 'bulan'], ['y1', 1, 'tahun']
  ];
  R.presetOf = function (every, unit) {
    const found = R.PRESETS.find((p) => p[1] === (every || 0) && p[2] === (every ? unit : ''));
    return found ? found[0] : 'custom';
  };
  /* H-n hanya berguna bila jarak ulangnya lebih panjang dari n hari. */
  R.offsetsFor = function (every, unit) {
    if (!every) return R.OFFSETS.slice();
    const days = every * (unit === 'hari' ? 1 : unit === 'minggu' ? 7 : unit === 'bulan' ? 28 : 365);
    return R.OFFSETS.filter((n) => n < days);
  };

  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  /* Tanggal acuan menjaga "tiap tanggal 31" tidak bergeser setelah Februari. */
  R.anchorOf = (r) => (isDate(r.anchor) && r.anchor <= r.dueDate ? r.anchor : r.dueDate);

  /* Jadwal pertama pada atau setelah tanggal "min". */
  R.nextFrom = function (anchor, every, unit, min) {
    if (min <= anchor) return anchor;
    if (unit === 'hari' || unit === 'minggu') {
      const step = every * (unit === 'minggu' ? 7 : 1);
      return R.addInterval(anchor, Math.ceil(R.daysUntil(anchor, min) / step) * every, unit);
    }
    const months = every * (unit === 'tahun' ? 12 : 1);
    const a = anchor.split('-').map(Number);
    const b = min.split('-').map(Number);
    let k = Math.max(0, Math.floor(((b[0] - a[0]) * 12 + b[1] - a[1]) / months));
    let date = R.addInterval(anchor, k * months, 'bulan');
    while (date < min) date = R.addInterval(anchor, ++k * months, 'bulan');
    return date;
  };

  R.isFixed = (r) => !!(r.autoNext && r.repeatEvery > 0 && r.status !== 'selesai' && isDate(r.dueDate));

  /* Jadwal tetap yang harinya sudah lewat pindah sendiri ke jadwal berikutnya. */
  R.rollForward = function (r, today) {
    if (!R.isFixed(r) || r.dueDate >= today) return r;
    const anchor = R.anchorOf(r);
    return Object.assign({}, r, { anchor: anchor, dueDate: R.nextFrom(anchor, r.repeatEvery, r.repeatUnit, today) });
  };
  R.rolled = (reminders, today) => (reminders || []).map((r) => R.rollForward(r, today));

  R.group = function (reminder, today) {
    if (reminder.status === 'selesai') return 'done';
    const d = R.daysUntil(today, reminder.dueDate);
    if (d < 0) return 'overdue';
    if (d === 0) return 'today';
    return d <= 7 ? 'week' : 'later';
  };

  R.active = (reminders) => (reminders || [])
    .filter((r) => r.status !== 'selesai' && /^\d{4}-\d{2}-\d{2}$/.test(r.dueDate))
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.title.localeCompare(b.title)));

  /* Jadwal yang perlu diberitahukan hari ini. Hari H selalu masuk. */
  R.notices = function (reminders, today) {
    const list = R.active(R.rolled(reminders, today)).map((r) => ({ r: r, days: R.daysUntil(today, r.dueDate) }));
    const due = list.filter((x) => x.days === 0 || (x.days > 0 && (x.r.offsets || []).map(Number).indexOf(x.days) >= 0));
    return due.length ? due.sort((a, b) => a.days - b.days) : list.filter((x) => x.days < 0);
  };

  R.attentionCount = (reminders, today) => R.active(R.rolled(reminders, today)).filter((r) => R.daysUntil(today, r.dueDate) <= 0).length;

  R.dueText = function (days, lang) {
    if (lang === 'en') {
      if (days === 0) return 'Today';
      if (days === 1) return 'Tomorrow';
      if (days > 1) return 'In ' + days + ' days';
      return 'Overdue by ' + (-days) + (days === -1 ? ' day' : ' days');
    }
    if (days === 0) return 'Hari ini';
    if (days === 1) return 'Besok';
    if (days > 1) return days + ' hari lagi';
    return 'Terlewat ' + (-days) + ' hari';
  };

  const longDate = (date, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'id-ID',
    { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(parse(date)));

  /* Isi notifikasi yang muncul di layar kunci. Sengaja tanpa nominal. */
  R.pushMessages = function (snapshot, today, now) {
    const data = snapshot || {};
    const en = data.lang === 'en';
    if (data.testAt && (now || Date.now()) - data.testAt < 3 * 60000) {
      return [{ title: en ? 'Test notification' : 'Notifikasi tes', body: en ? 'AROES reminders are working on this phone.' : 'Pengingat AROES sudah berfungsi di HP ini.', tag: 'arus-test', url: './#pengingat' }];
    }
    const items = R.notices(data.reminders, today);
    if (!items.length) {
      return [{ title: en ? 'AROES reminder' : 'Pengingat AROES', body: en ? 'Open AROES to check your schedule.' : 'Buka AROES untuk mengecek jadwalmu.', tag: 'arus-umum', url: './#pengingat' }];
    }
    if (items.length > 3) {
      return [{
        title: items.length + (en ? ' reminders need attention' : ' pengingat perlu perhatian'),
        body: items.slice(0, 5).map((x) => R.dueText(x.days, data.lang) + ': ' + x.r.title).join('\n'),
        tag: 'arus-ringkas', url: './#pengingat'
      }];
    }
    return items.map((x) => ({
      title: R.dueText(x.days, data.lang) + ': ' + x.r.title,
      body: [longDate(x.r.dueDate, data.lang), x.r.location && !/^https?:/i.test(x.r.location) ? x.r.location : ''].filter(Boolean).join('\n'),
      tag: 'arus-' + x.r.id + '-' + x.r.dueDate + '-' + x.days,
      url: './#pengingat/' + x.r.id
    }));
  };

  R.waNumber = function (phone) {
    let d = String(phone || '').replace(/\D/g, '');
    if (d.charAt(0) === '0') d = '62' + d.slice(1);
    else if (d.charAt(0) === '8') d = '62' + d;
    return d;
  };
  R.validPhone = function (phone) {
    const s = String(phone || '').trim();
    if (!s) return true;
    const d = s.replace(/\D/g, '');
    return /^\+?[0-9 ().-]+$/.test(s) && d.length >= 6 && d.length <= 16;
  };
  /* Hanya tautan http/https. Mengembalikan null bila tidak valid. */
  R.normalizeLink = function (value) {
    let s = String(value || '').trim();
    if (!s) return '';
    if (!/^[a-z][a-z0-9+-]*:/i.test(s)) s = 'https://' + s;
    return /^https?:\/\/[^\s<>"']+\.[^\s<>"']+$/i.test(s) ? s : null;
  };
  R.mapUrl = (location) => (/^https?:\/\//i.test(location)
    ? location
    : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location));
})(typeof self !== 'undefined' ? self : globalThis);
