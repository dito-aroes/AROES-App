/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : profil.js
 * Fungsi : Nama pengguna dan tanggal lahir: sapaan pagi, siang, sore, atau
 *          malam di Beranda, topi pesta kecil di samping nama saat ulang tahun, dan
 *          ucapannya di bagian insight.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const svg = A.svg;
  const P = (A.profile = {});

  /* Pagi 04.00, siang 11.00, sore 15.00, malam 18.00 (jam di HP). */
  P.slot = (hour) => (hour >= 4 && hour < 11 ? 'morning' : hour >= 11 && hour < 15 ? 'noon' : hour >= 15 && hour < 18 ? 'afternoon' : 'evening');

  /* Yang lahir 29 Februari dirayakan 28 Februari di tahun biasa. */
  P.isBirthday = function (birthdate, today) {
    if (!A.isDate(birthdate)) return false;
    const year = Number(today.slice(0, 4));
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    let day = birthdate.slice(5);
    if (day === '02-29' && !leap) day = '02-28';
    return today.slice(5) === day && today.slice(0, 4) > birthdate.slice(0, 4);
  };

  P.get = () => Object.assign({ name: '', birthdate: '' }, A.store.data.settings.profile);
  P.todayIsBirthday = () => P.isBirthday(P.get().birthdate, A.today());

  P.hat = function (className) {
    return svg('svg', { viewBox: '0 0 48 48', class: 'party-hat ' + (className || ''), role: 'img', 'aria-label': A.t('hi.hat'), focusable: 'false' },
      svg('g', { transform: 'rotate(-14 24 30)' },
        svg('path', { d: 'M24 9 L37.5 40 Q24 46 10.5 40 Z', fill: '#2f86dd' }),
        svg('path', { d: 'M19.4 19.6 Q25 22.4 29.4 21.4 L31.6 26.4 Q24.5 28.6 17.2 24.7 Z', fill: '#ffd15c' }),
        svg('path', { d: 'M14.7 30.4 Q24 35.6 33.9 31.8 L36 36.6 Q24 41.6 12.5 35.4 Z', fill: '#ff7a8a' }),
        svg('circle', { cx: '24', cy: '8', r: '5', fill: '#ffd15c' })),
      svg('circle', { cx: '6', cy: '16', r: '2', fill: '#ff7a8a' }),
      svg('circle', { cx: '42', cy: '12', r: '2.4', fill: '#5fd3a2' }),
      svg('path', { d: 'M40 25l4 1.5 M7 27l-4 2 M35 5l2.5-3', stroke: '#ffd15c', 'stroke-width': '2', 'stroke-linecap': 'round' }));
  };

  /* Sapaan di bagian atas Beranda. */
  P.greeting = function (now) {
    const t = A.t;
    const me = P.get();
    const birthday = P.todayIsBirthday();
    const hello = t('hi.' + P.slot((now || new Date()).getHours()));
    return el('div', { class: 'greet' + (birthday ? ' birthday' : '') },
      el('p', { class: 'greet-time' }, me.name ? hello + ',' : hello),
      el('button', { type: 'button', class: 'greet-name', onclick: P.open, 'aria-label': me.name ? t('hi.edit', { name: me.name }) : null },
        me.name ? el('span', { class: 'greet-who' }, me.name) : el('span', { class: 'greet-ask' }, t('hi.ask')),
        birthday ? P.hat('on-name') : null));
  };

  P.wish = function () {
    if (!P.todayIsBirthday()) return null;
    const me = P.get();
    return el('div', { class: 'wish', role: 'note' }, P.hat(),
      el('div', null,
        el('strong', null, me.name ? A.t('hi.birthday', { name: me.name }) : A.t('hi.birthdayPlain')),
        el('p', null, A.t('hi.birthdayWish'))));
  };

  /* Isian nama dan tanggal lahir. */
  P.open = function () {
    const t = A.t;
    const me = P.get();
    const name = el('input', { type: 'text', maxlength: '30', autocomplete: 'nickname', value: me.name, class: 'profile-name' });
    const birth = el('input', { type: 'date', min: '1900-01-01', max: A.today(), value: me.birthdate, class: 'profile-birth' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const submit = el('button', { type: 'button', class: 'btn btn-primary btn-block' }, t('common.save'));
    const sheet = A.ui.sheet({
      title: t('hi.profile'),
      className: 'sheet-form sheet-profile',
      footer: [error, submit],
      body: [
        A.ui.field(t('hi.name'), name, t('hi.nameHint'), true),
        A.ui.field(t('hi.birth'), birth, t('hi.birthHint'), true)
      ]
    });
    submit.addEventListener('click', () => {
      const date = birth.value;
      if (date && (!A.isDate(date) || date < '1900-01-01' || date > A.today())) {
        error.textContent = t('hi.badBirth');
        return A.ui.shake(birth);
      }
      sheet.close();
      A.ui.saveFeedback(A.store.enqueue({ type: 'settings', patch: { profile: { name: name.value.trim().replace(/\s+/g, ' '), birthdate: date } } }), t('hi.saved'));
      A.refresh();
    });
  };
})();
