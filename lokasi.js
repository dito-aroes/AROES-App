/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : lokasi.js
 * Fungsi : Kurs sesuai negara tempatmu berada: "setara dengan" di sumber
 *          dana dan card kurs kecil di bawah nama di Beranda. Termasuk simulasi negara
 *          untuk catatan developer.
 * Privasi: hanya aktif bila kamu menyalakannya. Koordinat dibulatkan
 *          (sekitar 11 km) lalu dikirim ke servermu sendiri, yang menanya
 *          layanan peta Google. Yang disimpan hanya kode negaranya.
 * Baterai: lokasi dibaca paling sering sekali per 6 jam, saat aplikasi
 *          dibuka, tanpa GPS presisi.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const G = (A.geo = {});
  const EVERY = 6 * 3600000;
  const RETRY = 3600000;
  const RATE_AGE = 24 * 3600000;

  /* Hanya negara yang mata uangnya dikenal AROES. */
  const BY_CURRENCY = {
    IDR: 'ID', SGD: 'SG', MYR: 'MY', THB: 'TH', PHP: 'PH', VND: 'VN', BND: 'BN', KHR: 'KH', LAK: 'LA', MMK: 'MM',
    USD: 'US PR GU VI EC SV PA TL', EUR: 'AT BE BG HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES AD MC SM VA ME XK',
    GBP: 'GB GG JE IM', CHF: 'CH LI', AUD: 'AU CX CC NF KI NR TV', NZD: 'NZ CK NU', CAD: 'CA',
    JPY: 'JP', CNY: 'CN', HKD: 'HK', TWD: 'TW', KRW: 'KR', MOP: 'MO', INR: 'IN', PKR: 'PK', BDT: 'BD', LKR: 'LK', NPR: 'NP',
    SAR: 'SA', AED: 'AE', QAR: 'QA', KWD: 'KW', TRY: 'TR'
  };
  const CURRENCY_OF = {};
  Object.keys(BY_CURRENCY).forEach((code) => BY_CURRENCY[code].split(' ').forEach((c) => { CURRENCY_OF[c] = code; }));
  G.currencyOf = (country) => CURRENCY_OF[country] || '';
  G.countries = () => Object.keys(CURRENCY_OF);
  /* Pilihan simulasi: negara yang sering dikunjungi, plus satu yang belum didukung. */
  G.SIMULATE = ['SG', 'MY', 'TH', 'VN', 'PH', 'JP', 'KR', 'CN', 'HK', 'TW', 'AU', 'US', 'GB', 'FR', 'CH', 'SA', 'AE', 'TR', 'IN', 'BR', 'ID'];
  G.countryName = function (code) {
    try {
      return new Intl.DisplayNames([A.lang === 'en' ? 'en' : 'id'], { type: 'region' }).of(code) || code;
    } catch (e) { return code; }
  };

  const state = () => (A.prefs.geo = Object.assign({ on: false, country: '', at: 0, tried: 0, error: '', sim: '' }, A.prefs.geo));
  const save = (changes) => { Object.assign(state(), changes); A.savePrefs(); };
  G.state = state;
  G.isOn = () => !!state().on;
  G.simulating = () => state().sim;
  G.country = () => state().sim || (state().on ? state().country : '');
  /* Mata uang tempat berada, hanya bila berbeda dari mata uang utama. */
  G.local = function () {
    const code = G.currencyOf(G.country());
    return code && code !== A.mainCurrency() ? code : '';
  };

  /* "setara dengan JPY 12.345" untuk satu nominal; null bila tidak perlu. */
  G.equivalent = function (amount, currency) {
    const local = G.local();
    if (A.equivHidden() || !local || local === currency || !amount) return null;
    const value = A.convert(amount, currency, local);
    return value === null ? null : A.t('geo.equal', { amount: A.money(value, local) });
  };
  G.line = function (amount, currency) {
    const text = G.equivalent(amount, currency);
    return text ? el('p', { class: 'estimate-line geo-equal' }, text) : null;
  };

  /* Padanan setempat untuk perkiraan gabungan beberapa mata uang, dihitung
     langsung dari nominal aslinya. list = [{ currency, amount }] */
  G.combinedLine = function (list) {
    const local = G.local();
    if (A.equivHidden() || !local) return null;
    const result = A.estimate(list, local);
    if (result.missing.length || !result.value) return null;
    return el('p', { class: 'estimate-line geo-equal geo-combined' }, A.t('geo.equal', { amount: A.money(result.value, local) }));
  };

  /* Kartu kecil di Beranda: 1 mata uang setempat = sekian mata uang utama. */
  G.rateCard = function () {
    const local = G.local();
    const country = G.country();
    if (!country) return null;
    const main = A.mainCurrency();
    if (!local) {
      return G.currencyOf(country) ? null
        : el('p', { class: 'geo-card geo-unknown' }, A.t('geo.unsupported', { country: G.countryName(country) }));
    }
    const a = A.rateOf(local);
    const b = A.rateOf(main);
    const rate = a && b ? a / b : 0;
    /* Mata uang bernilai kecil (misalnya VND ke USD) butuh lebih banyak angka. */
    const shown = rate ? new Intl.NumberFormat('id-ID', rate < 1 ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: 2 }).format(rate) : '';
    return el('div', { class: 'geo-card', dataset: { currency: local } },
      A.icon('pin'),
      el('span', { class: 'geo-place' }, G.countryName(country)),
      state().sim ? el('span', { class: 'badge geo-sim' }, A.t('geo.simBadge')) : null,
      el('strong', { class: 'geo-rate' }, rate ? '1 ' + local + ' = ' + main + ' ' + shown : A.t('cur.noRateFor', { codes: local })),
      rate ? asOf(local, main) : null);
  };
  function asOf(local, main) {
    if (A.manualRate(local) || A.manualRate(main)) return el('small', { class: 'geo-asof' }, A.t('geo.asOfOwn'));
    const at = new Date((A.store.data.rates || {}).updatedAt || '');
    if (isNaN(at)) return null;
    const date = at.toLocaleString(A.lang === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    return el('small', { class: 'geo-asof' }, A.t('geo.asOf', { date: date }));
  }
  /* Sinkron manual (tombol atau tarik) ikut meminta kurs terbaru saat di luar negeri. */
  G.syncRates = async function () {
    if (!G.local() || !A.store.config) return;
    try {
      await A.api('rates', {});
      await A.store.sync();
    } catch (e) { /* kurs lama tetap dipakai */ }
  };

  /* Kurs harian diperbarui sendiri selama berada di luar negeri. */
  let ratesAsked = 0;
  async function freshRates() {
    const local = G.local();
    if (!local || !A.store.config || Date.now() - ratesAsked < RETRY) return;
    const info = A.store.data.rates || {};
    const age = Date.now() - (Date.parse(info.updatedAt) || 0);
    if (A.rateOf(local) && A.rateOf(A.mainCurrency()) && age < RATE_AGE * 2) return;
    ratesAsked = Date.now();
    try {
      await A.api('rates', {});
      await A.store.sync();
    } catch (e) { /* dicoba lagi nanti */ }
  }

  const position = () => new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new A.ApiError('geo_unsupported'));
    navigator.geolocation.getCurrentPosition(resolve,
      (e) => reject(new A.ApiError(e.code === 1 ? 'geo_denied' : 'geo_failed')),
      { enableHighAccuracy: false, maximumAge: EVERY, timeout: 20000 });
  });

  let busy = null;
  G.locate = function () {
    if (busy) return busy;
    busy = (async () => {
      save({ tried: Date.now() });
      try {
        const at = await position();
        const round = (n) => Math.round(n * 10) / 10;
        const res = await A.api('geo', { lat: round(at.coords.latitude), lng: round(at.coords.longitude) }, null, 60000);
        save({ country: String(res.country || ''), at: Date.now(), error: '' });
        await freshRates();
        A.store.emit();
        return state().country;
      } catch (e) {
        save({ error: e.code || 'geo_failed' });
        throw e;
      } finally {
        busy = null;
      }
    })();
    return busy;
  };

  /* Dipanggil saat aplikasi dibuka atau kembali ke depan. */
  G.check = function () {
    const s = state();
    if (!A.store.config) return;
    freshRates();
    if (!s.on || s.sim || s.error === 'geo_denied') return;
    const now = Date.now();
    if (now - s.at < EVERY || now - s.tried < RETRY) return;
    G.locate().catch(() => {});
  };

  G.enable = async function () {
    if (A.serverTooOld(A.store.data.version, A.SERVER_LINK)) throw new A.ApiError('geo_old_server');
    save({ on: true, error: '', at: 0 });
    try {
      return await G.locate();
    } catch (e) {
      if (e.code === 'geo_denied') save({ on: false });
      throw e;
    }
  };
  G.disable = () => { save({ on: false, country: '', at: 0, tried: 0, error: '' }); A.store.emit(); };
  G.simulate = function (country) {
    save({ sim: country || '' });
    ratesAsked = 0;
    A.store.emit();
    return freshRates();
  };

  /* Bagian di Pengaturan. */
  G.settings = function () {
    const t = A.t;
    const s = state();
    const status = el('p', { class: 'row-hint geo-status', role: 'status' });
    const describe = () => {
      const now = state();
      if (now.sim) return t('geo.simOn', { country: G.countryName(now.sim) });
      if (now.error) return A.errorText(now.error);
      if (!now.on) return '';
      if (!now.country) return t('geo.waiting');
      const code = G.currencyOf(now.country);
      return t(code ? 'geo.here' : 'geo.unsupported', { country: G.countryName(now.country), code: code });
    };
    const run = (promise) => {
      A.setText(status, t('geo.waiting'));
      promise.then(() => A.refresh(), (e) => { A.ui.toast(A.errorText(e.code), 'error'); A.refresh(); });
    };
    const toggle = A.ui.toggle(t('geo.toggle'), t('geo.toggleHint'), s.on, (on) => {
      if (on) run(G.enable());
      else { G.disable(); A.refresh(); }
    });
    A.setText(status, describe());
    return el('div', { class: 'row-block stack geo-settings' }, toggle, status,
      s.on ? el('button', { type: 'button', class: 'btn btn-secondary btn-block geo-again', onclick: () => run(G.locate()) }, A.icon('sync'), t('geo.again')) : null,
      el('p', { class: 'row-hint' }, t('geo.privacy')));
  };

  /* Panel simulasi di catatan developer. */
  G.devPanel = function () {
    const t = A.t;
    const select = el('select', { class: 'geo-select', value: state().sim },
      el('option', { value: '' }, t('geo.simOff')),
      G.SIMULATE.map((c) => el('option', { value: c }, G.countryName(c) + (G.currencyOf(c) ? ' (' + G.currencyOf(c) + ')' : ''))));
    const result = el('div', { class: 'geo-result' });
    const draw = () => result.replaceChildren(...[G.rateCard() || el('p', { class: 'muted' }, t(state().sim ? 'geo.simHome' : 'geo.simNone'))]);
    select.addEventListener('change', () => { const done = G.simulate(select.value); draw(); A.refresh(); done.then(draw); });
    draw();
    return [el('p', { class: 'field-hint' }, t('geo.simLead')), A.ui.field(t('geo.simPick'), select), result];
  };
})();
