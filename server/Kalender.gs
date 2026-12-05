/* =====================================================================
 * AROES - SERVER (Google Apps Script)
 * File   : Kalender.gs
 * Fungsi : Menyalin pengingat ke kalender "AROES" di Google Calendar milik
 *          pemilik server (opsional, bawaannya mati). Satu pengingat = satu
 *          acara; pengingat berulang menjadi acara berulang. Lamanya
 *          mengikuti pilihan di pengingat, atau sepanjang hari.
 * Privasi: nominal, nomor telepon, dan catatan tidak ikut disalin.
 * ===================================================================== */

const CAL_NAME = 'AROES';
/* Batas perubahan sekali jalan; sisanya dilanjutkan jadwal otomatis. */
const CAL_BATCH = { sync: 10, job: 30 };
/* Google Calendar menerima paling lama 4 minggu sebelumnya, paling banyak 5. */
const CAL_ALERT = { first: 10, longest: 40320, most: 5 };

function calendar_() {
  const id = prop_('CAL_ID');
  if (id) {
    const saved = CalendarApp.getCalendarById(id);
    if (saved) return saved;
  }
  const made = CalendarApp.createCalendar(CAL_NAME, { timeZone: deviceZone_() });
  setProp_('CAL_ID', made.getId());
  return made;
}

/* Acara yang seharusnya ada untuk satu pengingat; null bila tidak perlu. */
function calSpec_(r, settings, zone) {
  if (!remOpen_(r) || !isDate_(r.dueDate)) return null;
  const usual = ('0' + settings.notify.hour).slice(-2) + ':00';
  let repeat = null;
  if (r.repeatEvery > 0 && r.status !== 'tunda') {
    /* "Tiap tanggal 29-31" tidak bisa ditiru kalender: cukup jadwal berikutnya. */
    const monthly = r.repeatUnit === 'bulan' || r.repeatUnit === 'tahun';
    if (!monthly || Number(anchorFor_(r.anchor, r.dueDate).slice(8)) <= 28) repeat = [r.repeatEvery, r.repeatUnit];
  }
  const time = r.notifyTime || usual;
  const allDay = r.duration === 'allday';
  /* Acara sepanjang hari mulai tengah malam: peringatannya dihitung ke jam pengingat. */
  const clock = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const ahead = parseOffsets_(r.offsets).map(function (n) { return n * 1440 - (allDay ? clock : 0); });
  const alerts = (allDay ? [] : [CAL_ALERT.first]).concat(ahead)
    .filter(function (m) { return m >= 5 && m <= CAL_ALERT.longest; }).slice(0, CAL_ALERT.most);
  const spec = {
    title: r.title, date: r.dueDate, time: time, zone: zone, repeat: repeat,
    location: r.location || '', link: r.link || '', alerts: alerts
  };
  /* Hanya ditambahkan bila bukan bawaan, supaya acara lama tidak dibuat ulang. */
  if (allDay) spec.allDay = true;
  else if (Number(r.duration) > 0) spec.minutes = Number(r.duration);
  return spec;
}

function calCreate_(calendar, spec) {
  const start = Utilities.parseDate(spec.date + ' ' + spec.time, spec.zone, 'yyyy-MM-dd HH:mm');
  const end = new Date(start.getTime() + (spec.minutes || 30) * 60000);
  /* Acara sepanjang hari hanya memakai tanggalnya (menurut zona waktu skrip). */
  const parts = spec.date.split('-').map(Number);
  const day = new Date(parts[0], parts[1] - 1, parts[2], 12);
  const options = { location: spec.location, description: (spec.link ? spec.link + '\n\n' : '') + 'AROES' };
  let event = null;
  if (spec.repeat) {
    const recurrence = CalendarApp.newRecurrence().setTimeZone(spec.zone);
    const unit = spec.repeat[1];
    const rule = unit === 'hari' ? recurrence.addDailyRule() : unit === 'minggu' ? recurrence.addWeeklyRule()
      : unit === 'bulan' ? recurrence.addMonthlyRule() : recurrence.addYearlyRule();
    rule.interval(spec.repeat[0]);
    event = spec.allDay ? calendar.createAllDayEventSeries(spec.title, day, recurrence, options) : calendar.createEventSeries(spec.title, start, end, recurrence, options);
  } else {
    event = spec.allDay ? calendar.createAllDayEvent(spec.title, day, options) : calendar.createEvent(spec.title, start, end, options);
  }
  event.removeAllReminders();
  spec.alerts.forEach(function (minutes) { event.addPopupReminder(minutes); });
  return (spec.repeat ? 'S:' : 'E:') + event.getId();
}

/* Acara yang sudah dihapus sendiri di kalender tidak dianggap kesalahan. */
function calRemove_(calendar, stored) {
  const series = stored.indexOf('S:') === 0;
  const id = stored.slice(2);
  const found = series ? calendar.getEventSeriesById(id) : calendar.getEventById(id);
  if (!found) return;
  try {
    if (series) found.deleteEventSeries();
    else found.deleteEvent();
  } catch (err) {
    console.error(err);
  }
}

/**
 * Menyamakan kalender dengan daftar pengingat. Dipanggil saat kunci dipegang.
 * Kegagalan hanya dicatat: menyimpan pengingat tidak boleh ikut gagal.
 */
function syncCalendar_(limit) {
  const settings = getSettings_();
  const on = !!settings.calendarSync;
  if (!on && !prop_('CAL_LINKED')) return;
  try {
    const zone = deviceZone_();
    let calendar = null;
    let changed = 0;
    let left = 0;
    let linked = 0;
    readAll_(SHEETS.reminders).forEach(function (r) {
      const spec = on ? calSpec_(r, settings, zone) : null;
      const hash = spec ? JSON.stringify(spec) : '';
      if (hash === r.calHash && !!r.calEventId === !!spec) {
        if (r.calEventId) linked++;
        return;
      }
      if (changed >= limit) {
        left++;
        if (r.calEventId) linked++;
        return;
      }
      changed++;
      calendar = calendar || calendar_();
      if (r.calEventId) calRemove_(calendar, r.calEventId);
      r.calEventId = '';
      r.calHash = '';
      writeRow_(SHEETS.reminders, r._row, r);
      if (!spec) return;
      r.calEventId = calCreate_(calendar, spec);
      r.calHash = hash;
      linked++;
      writeRow_(SHEETS.reminders, r._row, r);
    });
    if (on || linked || left) setProp_('CAL_LINKED', '1');
    if (!on && !linked && !left) setProp_('CAL_LINKED', '');
    setProp_('CAL_ERROR', '');
  } catch (err) {
    console.error(err);
    const text = String(err.message || err);
    if (prop_('CAL_ERROR') !== devScrub_(text)) devNote_('calendar', text);
    setProp_('CAL_ERROR', devScrub_(text));
    setProp_('CAL_LINKED', '1');
  }
}

/* Pengingat dihapus: acaranya ikut dihapus. */
function calForget_(r) {
  if (!r.calEventId) return;
  try {
    calRemove_(calendar_(), r.calEventId);
  } catch (err) {
    console.error(err);
    devNote_('calendar', err.message || err);
  }
}

function publicCalendar_() {
  return { error: prop_('CAL_ERROR') || '' };
}
