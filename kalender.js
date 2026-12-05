/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : kalender.js
 * Fungsi : Menyambungkan pengingat ke kalender: salinan otomatis ke Google
 *          Calendar (lewat server sendiri), tautan per pengingat, dan file
 *          .ics untuk Apple Calendar atau kalender lain.
 * Privasi: nominal, nomor telepon, dan catatan tidak ikut ke kalender.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const R = window.ArusReminder;
  const el = A.el;
  const C = (A.calendar = {});

  const compact = (date, time) => date.replace(/-/g, '') + 'T' + time.replace(':', '') + '00';

  function timing(r) {
    const time = R.timeOf(r, R.hourTime(A.store.data.settings.notify.hour));
    const day = (date) => date.replace(/-/g, '');
    if (R.isAllDay(r)) return { allDay: true, clock: R.clockMinutes(time), start: day(r.dueDate), end: day(A.addDays(r.dueDate, 1)) };
    const minutes = R.minutesOf(r);
    const endDate = R.clockMinutes(time) + minutes >= 1440 ? A.addDays(r.dueDate, 1) : r.dueDate;
    return { minutes: minutes, start: compact(r.dueDate, time), end: compact(endDate, R.addMinutes(time, minutes)) };
  }

  /* Aturan ulang standar kalender. "Tiap tanggal 31" jatuh di akhir bulan. */
  C.rule = function (r) {
    if (!(r.repeatEvery > 0) || r.status === 'tunda') return '';
    const freq = { hari: 'DAILY', minggu: 'WEEKLY', bulan: 'MONTHLY', tahun: 'YEARLY' }[r.repeatUnit];
    if (!freq) return '';
    const parts = ['FREQ=' + freq, 'INTERVAL=' + r.repeatEvery];
    const anchor = R.anchorOf(r);
    const day = Number(anchor.slice(8));
    if (r.repeatUnit === 'bulan' && day > 28) {
      parts.push('BYMONTHDAY=' + Array.from({ length: day - 27 }, (_, i) => 28 + i).join(','), 'BYSETPOS=-1');
    }
    if (r.repeatUnit === 'tahun' && anchor.slice(5) === '02-29') parts.push('BYMONTH=2', 'BYMONTHDAY=28,29', 'BYSETPOS=-1');
    return parts.join(';');
  };

  C.googleUrl = function (r) {
    const when = timing(r);
    const query = new URLSearchParams({ action: 'TEMPLATE', text: r.title, dates: when.start + '/' + when.end });
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone) query.set('ctz', zone);
    if (r.location) query.set('location', r.location);
    if (r.link) query.set('details', r.link);
    const rule = C.rule(r);
    if (rule) query.set('recur', 'RRULE:' + rule);
    return 'https://calendar.google.com/calendar/render?' + query.toString();
  };

  const escape = (text) => String(text).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([;,])/g, '\\$1');

  /* Baris file .ics paling panjang 75 byte; sisanya disambung dengan spasi. */
  function fold(line) {
    const encoder = new TextEncoder();
    const out = [];
    let part = '';
    let size = 0;
    for (const char of line) {
      const bytes = encoder.encode(char).length;
      if (size + bytes > 74) {
        out.push(part);
        part = '';
        size = 0;
      }
      part += char;
      size += bytes;
    }
    out.push(part);
    return out.join('\r\n ');
  }

  C.ics = function (reminders, now) {
    const made = (now || new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AROES//Reminders//ID', 'CALSCALE:GREGORIAN'];
    reminders.filter((r) => R.isOpen(r) && A.isDate(r.dueDate)).forEach((r) => {
      const when = timing(r);
      lines.push('BEGIN:VEVENT', 'UID:' + r.id + '@aroes', 'DTSTAMP:' + made);
      if (when.allDay) lines.push('DTSTART;VALUE=DATE:' + when.start, 'DTEND;VALUE=DATE:' + when.end);
      else lines.push('DTSTART:' + when.start, 'DURATION:PT' + when.minutes + 'M');
      lines.push('SUMMARY:' + escape(r.title));
      if (r.location) lines.push('LOCATION:' + escape(r.location));
      if (r.link) lines.push('URL:' + r.link.replace(/\s/g, ''));
      const rule = C.rule(r);
      if (rule) lines.push('RRULE:' + rule);
      (r.offsets || []).map(Number).concat(0).forEach((days) => {
        /* Sepanjang hari mulai tengah malam: peringatannya dihitung ke jam pengingat. */
        const shift = when.allDay ? when.clock - days * 1440 : 0;
        const trigger = when.allDay ? (shift < 0 ? '-' : '') + 'PT' + Math.abs(shift) + 'M' : days ? '-P' + days + 'D' : 'PT0S';
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escape(r.title), 'TRIGGER:' + trigger, 'END:VALARM');
      });
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  };

  C.download = function (reminders, name) {
    const url = URL.createObjectURL(new Blob([C.ics(reminders)], { type: 'text/calendar;charset=utf-8' }));
    const safe = String(name).replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim().slice(0, 50) || 'AROES';
    const link = el('a', { href: url, download: safe + '.ics' });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const syncing = () => !!A.store.data.settings.calendarSync;

  /* Dua tombol di panel satu pengingat. */
  C.links = function (r) {
    const t = A.t;
    return el('section', { class: 'cal-links' },
      el('h3', null, t('cal.addOne')),
      el('div', { class: 'two-cols' },
        el('a', { class: 'btn btn-secondary cal-google', href: C.googleUrl(r), target: '_blank', rel: 'noopener noreferrer' }, A.icon('calendar'), 'Google Calendar'),
        el('button', { type: 'button', class: 'btn btn-secondary cal-apple', onclick: () => C.download([r], r.title) }, A.icon('download'), 'Apple Calendar')),
      el('p', { class: 'field-hint' }, t(syncing() ? 'cal.alreadySynced' : 'cal.addHint')));
  };

  /* Isi pengaturan kalender; dipakai di Pengaturan dan di tab Kalender. */
  C.panel = function () {
    const t = A.t;
    const S = A.store;
    const problem = el('p', { class: 'notice warn cal-error', role: 'status' });
    const show = () => {
      const error = syncing() ? (S.data.calendar || {}).error : '';
      problem.hidden = !error;
      problem.textContent = error ? t(/permission|authoriz|izin/i.test(error) ? 'cal.needAccess' : 'cal.failed') : '';
    };
    const toggle = A.ui.toggle(t('cal.sync'), t('cal.syncHint'), syncing(), (on) => {
      A.ui.saveFeedback(S.enqueue({ type: 'settings', patch: { calendarSync: on } }), t(on ? 'cal.syncOn' : 'cal.syncOff'));
    });
    const count = () => S.data.reminders.filter(R.isOpen).length;
    const all = el('button', {
      type: 'button', class: 'btn btn-secondary btn-block cal-export',
      onclick: () => {
        if (!count()) return A.ui.toast(t('cal.nothing'), 'info');
        C.download(S.data.reminders, 'Pengingat AROES');
      }
    }, A.icon('download'), t('cal.export'));
    show();
    const node = el('div', { class: 'cal-panel' }, toggle, problem,
      el('div', { class: 'row-block stack' },
        el('p', { class: 'row-hint' }, t('cal.appleHint')),
        all,
        el('p', { class: 'row-hint' }, t('cal.exportHint'))));
    return { node: node, refresh: show };
  };

  C.openConnect = function () {
    const panel = C.panel();
    const stop = A.store.subscribe(panel.refresh);
    A.ui.sheet({ title: A.t('cal.connect'), className: 'sheet-form sheet-calendar', body: [panel.node], onClose: stop });
  };
})();
