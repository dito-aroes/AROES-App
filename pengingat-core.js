/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : pengingat-core.js
 * Fungsi : Logika pengingat (status, hari dan jam pengingat, jadwal
 *          berikutnya, teks notifikasi, tautan peta/WhatsApp). Dipakai oleh
 *          halaman aplikasi DAN oleh service worker (sw.js).
 * ===================================================================== */
(function (root) {
  'use strict';
  const R = (root.ArusReminder = {});
  const DAY = 86400000;
  const parse = (iso) => Date.parse(iso + 'T00:00:00Z');
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

  R.OFFSETS = [7, 3, 1];
  R.MAX_DAYS = 365;
  R.MAX_OFFSETS = 10;
  R.daysUntil = (today, due) => Math.round((parse(due) - parse(today)) / DAY);

  /* ---------- Status ---------- */
  /* aktif = Outstanding, proses = In Progress, tunda = On Hold,
     selesai = Completed, batal = Cancelled. */
  R.STATUSES = ['aktif', 'proses', 'tunda', 'selesai', 'batal'];
  R.statusOf = (r) => (R.STATUSES.indexOf(r.status) >= 0 ? r.status : 'aktif');
  R.isOpen = (r) => r.status !== 'selesai' && r.status !== 'batal';

  /* ---------- Terkait apa ---------- */
  /* scope: '' = lainnya, 'dana', atau 'aset'. Autodebit selalu urusan dana. */
  R.SCOPES = ['dana', 'aset', ''];
  R.scopeOf = (r) => (r.autoDebit ? 'dana' : r.scope === 'dana' || r.scope === 'aset' ? r.scope : '');

  /* ---------- Autodebit ---------- */
  /* Dicatat sendiri oleh server pada harinya. Bila tidak bisa, periodenya
     ditahan ("jatuh tempo|alasan|kekurangan") sampai diperiksa. */
  R.isAuto = (r) => !!(r.autoDebit && r.repeatEvery > 0 && R.isOpen(r));
  R.holdOf = function (r) {
    const p = String(r.debitHold || '').split('|');
    return R.isAuto(r) && p[0] === r.dueDate ? { reason: p[1], short: Number(p[2]) || 0 } : null;
  };
  /* Masih urusan server: tidak perlu keputusan apa pun darimu. */
  R.waiting = (r) => R.isAuto(r) && !R.holdOf(r);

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
  /* "n hari sebelumnya" hanya berguna bila jarak ulangnya lebih panjang dari n hari. */
  R.maxDays = function (every, unit) {
    if (!every) return R.MAX_DAYS;
    const days = every * (unit === 'hari' ? 1 : unit === 'minggu' ? 7 : unit === 'bulan' ? 28 : 365);
    return Math.min(R.MAX_DAYS, days - 1);
  };
  R.offsetsFor = (every, unit) => R.OFFSETS.filter((n) => n <= R.maxDays(every, unit));
  R.cleanOffsets = (list, max) => Array.from(new Set((list || []).map(Number)))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= max).sort((a, b) => b - a).slice(0, R.MAX_OFFSETS);
  R.offsetLabel = function (n, lang) {
    if (lang === 'en') return n ? n + (n === 1 ? ' day before' : ' days before') : 'On the day';
    return n ? 'H-' + n : 'Hari H';
  };

  /* ---------- Jam pengingat ---------- */
  R.isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''));
  R.hourTime = (hour) => String(hour).padStart(2, '0') + ':00';
  R.timeOf = (r, fallback) => (R.isTime(r.notifyTime) ? r.notifyTime : fallback);

  /* ---------- Lama acara ---------- */
  /* duration: kosong = 30 menit, "allday" = sepanjang hari, selain itu menit. */
  R.isAllDay = (r) => r.duration === 'allday';
  R.minutesOf = (r) => {
    const n = Number(r.duration);
    return Number.isInteger(n) && n >= 1 && n <= 1439 ? n : 30;
  };
  R.clockMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  /* Jam sesudah n menit; melewati tengah malam kembali dari 00.00. */
  R.addMinutes = (time, n) => {
    const total = (R.clockMinutes(time) + n) % 1440;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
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

  /* Jadwal sesudah yang sekarang dibereskan pada tanggal "done". */
  R.nextAfter = (r, done) => (r.repeatEvery > 0
    ? R.nextFrom(R.anchorOf(r), r.repeatEvery, r.repeatUnit, R.addInterval(r.dueDate > done ? r.dueDate : done, 1, 'hari')) : '');

  /* Yang sedang ditunda (On Hold) tidak dimajukan: tanggal barunya ditagih. */
  /* Tanggal kejadian satu pengingat di antara dua tanggal. Yang berulang
     diperkirakan ke depan; yang ditunda atau sudah ditutup hanya satu. */
  R.occurrences = function (r, from, to) {
    if (!isDate(r.dueDate)) return [];
    const out = r.dueDate >= from && r.dueDate <= to ? [{ date: r.dueDate, projected: false }] : [];
    if (!R.isOpen(r) || r.status === 'tunda' || !(r.repeatEvery > 0)) return out;
    const anchor = R.anchorOf(r);
    let after = R.addInterval(r.dueDate, 1, 'hari');
    if (after < from) after = from;
    for (let i = 0; i < 62 && after <= to; i++) {
      const next = R.nextFrom(anchor, r.repeatEvery, r.repeatUnit, after);
      if (next > to) break;
      out.push({ date: next, projected: true });
      after = R.addInterval(next, 1, 'hari');
    }
    return out;
  };

  /* ---------- Kelompok tagihan rutin ---------- */
  R.ROUTINES = ['d1', 'w1', 'w2', 'm1', 'm3', 'm6', 'y1', 'other'];
  const spanOf = (r) => (r.repeatUnit === 'hari' ? { days: r.repeatEvery } : r.repeatUnit === 'minggu' ? { days: r.repeatEvery * 7 }
    : { months: r.repeatEvery * (r.repeatUnit === 'tahun' ? 12 : 1) });
  R.routineOf = function (r) {
    if (!(r.repeatEvery > 0)) return '';
    const span = spanOf(r);
    if (span.days) return { 1: 'd1', 7: 'w1', 14: 'w2' }[span.days] || 'other';
    return { 1: 'm1', 3: 'm3', 6: 'm6', 12: 'y1' }[span.months] || 'other';
  };
  /* Perkiraan biaya disetarakan per bulan. */
  R.perMonth = function (r) {
    if (!(r.repeatEvery > 0) || !(r.estCost > 0)) return 0;
    const span = spanOf(r);
    return Math.round((span.days ? (r.estCost * (365.25 / 12)) / span.days : r.estCost / span.months) * 100) / 100;
  };

  R.isFixed = (r) => !!(r.autoNext && r.repeatEvery > 0 && R.isOpen(r) && r.status !== 'tunda' && isDate(r.dueDate));

  /* Jadwal tetap yang harinya sudah lewat pindah sendiri ke jadwal berikutnya. */
  R.rollForward = function (r, today) {
    if (!R.isFixed(r) || r.dueDate >= today) return r;
    const anchor = R.anchorOf(r);
    return Object.assign({}, r, { anchor: anchor, dueDate: R.nextFrom(anchor, r.repeatEvery, r.repeatUnit, today), status: 'aktif' });
  };
  R.rolled = (reminders, today) => (reminders || []).map((r) => R.rollForward(r, today));

  R.group = function (reminder, today) {
    if (reminder.status === 'selesai') return 'done';
    if (reminder.status === 'batal') return 'cancelled';
    const d = R.daysUntil(today, reminder.dueDate);
    if (d < 0) return 'overdue';
    if (d === 0) return 'today';
    return d <= 7 ? 'week' : 'later';
  };

  R.active = (reminders) => (reminders || [])
    .filter((r) => R.isOpen(r) && /^\d{4}-\d{2}-\d{2}$/.test(r.dueDate))
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.title.localeCompare(b.title)));

  /* Menunggu keputusanmu: lewat jatuh tempo (selesai, batal, atau tunda),
     atau autodebit yang ditahan. */
  R.overdue = (reminders, today) => R.active(R.rolled(reminders, today))
    .filter((r) => (R.holdOf(r) ? r.dueDate <= today : r.dueDate < today && !R.waiting(r)));

  /* Jadwal yang perlu diberitahukan hari ini: hari yang dipilih, hari H, dan
     setiap hari setelah lewat. Yang ditunda diam sampai tanggal barunya.
     "clock" = { now: menit sejak tengah malam, fallback: jam bawaan }: yang
     jamnya baru saja tiba didahulukan, supaya yang lain tidak ikut berbunyi. */
  R.notices = function (reminders, today, clock) {
    const list = R.active(R.rolled(reminders, today)).map((r) => ({ r: r, days: R.daysUntil(today, r.dueDate) }));
    let due = list.filter((x) => (x.days <= 0 ? !R.waiting(x.r) : x.r.status !== 'tunda' && (x.r.offsets || []).map(Number).indexOf(x.days) >= 0));
    if (clock && due.length) {
      const minutes = (x) => { const p = R.timeOf(x.r, clock.fallback).split(':'); return p[0] * 60 + Number(p[1]); };
      /* Jam HP dan server bisa berbeda sedikit. */
      const arrived = due.filter((x) => minutes(x) <= clock.now + 10);
      const fresh = arrived.filter((x) => minutes(x) >= clock.now - 30);
      due = fresh.length ? fresh : arrived.length ? arrived : due;
    }
    return due.sort((a, b) => a.days - b.days);
  };

  R.attentionCount = (reminders, today) => R.active(R.rolled(reminders, today))
    .filter((r) => R.daysUntil(today, r.dueDate) <= 0 && !R.waiting(r)).length;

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
    /* Tanggal dan jam mengikuti HP ini. */
    const at = new Date(now || Date.now());
    const items = R.notices(data.reminders, today, { now: at.getHours() * 60 + at.getMinutes(), fallback: data.time || '08:00' });
    if (!items.length) {
      return [{ title: en ? 'AROES reminder' : 'Pengingat AROES', body: en ? 'Open AROES to check your schedule.' : 'Buka AROES untuk mengecek jadwalmu.', tag: 'arus-umum', url: './#pengingat' }];
    }
    const late = items.some((x) => x.days < 0);
    if (items.length > 3) {
      const lines = items.slice(0, late ? 3 : 5).map((x) => R.dueText(x.days, data.lang) + ': ' + x.r.title);
      if (late) lines.push(en ? 'Open AROES and choose: Complete, Cancel, or On Hold.' : 'Buka AROES lalu pilih: Selesai, Batalkan, atau Tunda.');
      return [{
        title: items.length + (en ? ' reminders need attention' : ' pengingat perlu perhatian'),
        body: lines.join('\n'), tag: 'arus-ringkas', url: './#pengingat', sticky: late
      }];
    }
    return items.map((x) => {
      const overdue = x.days < 0;
      return {
        title: overdue ? (en ? 'Action needed: ' : 'Perlu tindakan: ') + x.r.title : R.dueText(x.days, data.lang) + ': ' + x.r.title,
        body: overdue
          ? R.dueText(x.days, data.lang) + (en ? '. Choose: Complete, Cancel, or On Hold with a new date and time.' : '. Pilih: Selesai, Batalkan, atau Tunda dengan tanggal dan jam baru.')
          : [longDate(x.r.dueDate, data.lang), x.r.location && !/^https?:/i.test(x.r.location) ? x.r.location : ''].filter(Boolean).join('\n'),
        tag: 'arus-' + x.r.id + '-' + x.r.dueDate + '-' + x.days,
        url: './#pengingat/' + x.r.id,
        sticky: overdue
      };
    });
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
