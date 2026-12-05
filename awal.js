/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : awal.js
 * Fungsi : Isian awal 4 langkah (data diri, negara dan mata uang, pemasukan
 *          dan sumber dana, target keuangan) dan lembar target keuangan.
 * Aturan : Langkah 1 dan 2 wajib; 3 dan 4 boleh dilewati. Muncul sekali;
 *          sesudahnya bisa diubah di Pengaturan.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const I = A.insights;
  const O = (A.onboard = {});

  const SOURCES = ['mybca', 'livin', 'brimo', 'jenius', 'gopay', 'ovo', 'dana', 'shopeepay', 'tunai'];
  const CARD_ID = 'a_kartukredit';
  const MAIN_CODES = ['IDR', 'USD', 'SGD', 'JPY', 'EUR'];
  const GOALS = [['darurat', 'shield'], ['rumah', 'home'], ['kendaraan', 'car'], ['liburan', 'plane'], ['pendidikan', 'book'], ['pensiun', 'sun'], ['utang', 'link'], ['lainnya', 'plus']];
  const GOAL_MAX = 3;

  O.goalName = (goal) => (goal.kind === 'lainnya' && goal.name ? goal.name : A.t('goal.' + goal.kind));
  O.goalIcon = (kind) => (GOALS.find((g) => g[0] === kind) || GOALS[7])[1];

  function save(patch) {
    return A.store.enqueue({ type: 'settings', patch: patch });
  }
  O.ready = () => !!A.store.data.version && !A.serverTooOld(A.store.data.version, A.SERVER_WEEK);
  function usable() {
    if (!A.serverTooOld(A.store.data.version, A.SERVER_WEEK)) return true;
    A.ui.toast(A.t('ob.oldServer'), 'error', 6000);
    return false;
  }

  /* ---------- Bagian tampilan ---------- */
  function hero(icon, title, text, tone) {
    return el('div', { class: 'ob-hero ' + (tone || '') },
      A.svg('svg', { viewBox: '0 0 353 120', preserveAspectRatio: 'none', class: 'ob-waves', 'aria-hidden': 'true' },
        A.svg('path', { d: 'M0 84C60 52 100 112 176 82S300 44 353 70V120H0Z', class: 'w1' }),
        A.svg('path', { d: 'M0 98C70 74 120 122 196 98S310 70 353 92V120H0Z', class: 'w2' })),
      el('span', { class: 'ob-badge' }, A.icon(icon)),
      el('div', null, el('h3', null, title), el('p', null, text)));
  }
  const why = (text) => el('p', { class: 'field-hint' }, text);
  const preview = (title, body) => el('div', { class: 'ob-preview' }, el('small', null, title), body);

  function tile(cls, icon, label, on, onTap) {
    const node = el('button', { type: 'button', class: cls + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => onTap(node) },
      el('span', { class: 'ob-ti' }, A.icon(icon)), el('span', { class: 'ob-tl' }, label),
      cls === 'ob-tile' ? el('span', { class: 'ob-tick', 'aria-hidden': 'true' }, A.icon('check')) : null);
    node.set = (value) => {
      node.classList.toggle('on', value);
      node.setAttribute('aria-pressed', value ? 'true' : 'false');
    };
    return node;
  }

  /* ---------- Isian target ---------- */
  function goalEditor() {
    const main = A.mainCurrency();
    const list = (A.store.data.settings.goals || []).map((g) => Object.assign({}, g));
    const boxes = el('div', { class: 'ob-goals' });
    const tiles = el('div', { class: 'ob-grid4' }, GOALS.map((g) => {
      const node = tile('ob-gtile', g[1], A.t('goal.' + g[0]), list.some((x) => x.kind === g[0]), () => {
        const at = list.findIndex((x) => x.kind === g[0]);
        if (at >= 0) list.splice(at, 1);
        else if (list.length >= GOAL_MAX) return A.ui.toast(A.t('goal.max', { n: GOAL_MAX }), 'info');
        else list.push({ kind: g[0], name: '', target: 0, saved: 0, due: '', currency: main });
        node.set(at < 0);
        draw(at < 0 ? g[0] : '');
      });
      node.dataset.kind = g[0];
      return node;
    }));
    function box(goal) {
      const code = goal.currency || main;
      const pct = el('span', { class: 'ob-pct' });
      const bar = el('i');
      const calc = el('span');
      const calcRow = el('div', { class: 'ob-calc' }, A.icon('coins'), calc);
      const title = el('strong', null, O.goalName(goal));
      const target = A.ui.moneyInput(goal.target || null, { class: 'goal-target' });
      const saved = A.ui.moneyInput(goal.saved || null, { class: 'goal-saved' });
      const due = el('input', { type: 'month', class: 'goal-due', min: A.today().slice(0, 7), max: '2099-12', placeholder: A.today().slice(0, 7), value: goal.due || '' });
      const name = goal.kind === 'lainnya' ? el('input', { type: 'text', maxlength: '24', class: 'goal-own', value: goal.name || '' }) : null;
      const paint = () => {
        const ratio = goal.target > 0 ? Math.min(1, goal.saved / goal.target) : 0;
        pct.textContent = goal.target > 0 ? Math.floor(ratio * 100) + '%' : '';
        pct.hidden = !(goal.target > 0);
        bar.style.width = Math.round(ratio * 100) + '%';
        const remain = goal.target - goal.saved;
        const month = A.today().slice(0, 7);
        const months = goal.due ? (Number(goal.due.slice(0, 4)) - Number(month.slice(0, 4))) * 12 + Number(goal.due.slice(5, 7)) - Number(month.slice(5, 7)) : 0;
        calcRow.hidden = !(goal.target > 0 && goal.due && remain > 0);
        calc.textContent = calcRow.hidden ? '' : A.t('goal.perMonth', { amount: A.fmtMoney(Math.ceil(remain / Math.max(1, months)), code) });
      };
      target.addEventListener('input', () => { goal.target = target.amount() || 0; paint(); });
      saved.addEventListener('input', () => { goal.saved = saved.amount() || 0; paint(); });
      due.addEventListener('input', () => { goal.due = /^20\d{2}-(0[1-9]|1[0-2])$/.test(due.value) ? due.value : ''; paint(); });
      if (name) name.addEventListener('input', () => { goal.name = name.value.trim(); title.textContent = O.goalName(goal); });
      paint();
      return el('div', { class: 'ob-goalbox', dataset: { kind: goal.kind } },
        el('div', { class: 'ob-split' }, title, pct),
        el('div', { class: 'ob-prog' }, bar),
        name ? A.ui.field(A.t('goal.name'), name) : null,
        el('div', { class: 'ob-two' }, A.ui.field(A.t('goal.target') + ' (' + code + ')', target), A.ui.field(A.t('goal.saved') + ' (' + code + ')', saved)),
        A.ui.field(A.t('goal.due'), due),
        calcRow);
    }
    const made = new Map();
    function draw(focus) {
      boxes.replaceChildren(...(list.length ? list.map((g) => {
        if (!made.has(g)) made.set(g, box(g));
        return made.get(g);
      }).concat(why(A.t('goal.allOptional'))) : [why(A.t('goal.pick', { n: GOAL_MAX }))]));
      const node = focus && boxes.querySelector('[data-kind="' + focus + '"]');
      if (node && node.scrollIntoView) node.scrollIntoView({ block: 'nearest', behavior: A.ui.calm() ? 'auto' : 'smooth' });
    }
    draw('');
    return { node: el('div', { class: 'ob-stack' }, tiles, boxes), value: () => list.map((g) => Object.assign({}, g)) };
  }

  O.goals = function () {
    if (!usable()) return;
    const t = A.t;
    const editor = goalEditor();
    const submit = el('button', { type: 'button', class: 'btn btn-primary btn-block goal-save' }, t('common.save'));
    const sheet = A.ui.sheet({
      title: t('goal.title'), className: 'sheet-form sheet-onboard sheet-goals', footer: submit,
      body: [why(t('goal.lead')), editor.node]
    });
    submit.addEventListener('click', () => {
      sheet.close();
      A.ui.saveFeedback(save({ goals: editor.value() }), t('goal.savedToast'));
      A.refresh();
    });
  };

  /* ---------- Isian awal ---------- */
  let current = null;
  O.isOpen = () => !!current;

  O.open = function (options) {
    const edit = !!(options && options.edit);
    if (current || !usable()) return;
    const t = A.t;
    const settings = A.store.data.settings;
    const me = A.profile.get();
    const body = el('div', { class: 'ob-body' });
    const foot = el('div', { class: 'ob-foot' });
    let step = 1;
    const sheet = A.ui.sheet({
      title: t('ob.editTitle'), className: 'sheet-form sheet-onboard' + (edit ? '' : ' first'), locked: !edit,
      body: [body], footer: foot, onClose: () => { current = null; }
    });
    current = sheet;

    /* Langkah 1 */
    const name = el('input', { type: 'text', maxlength: '30', autocomplete: 'nickname', class: 'ob-name', value: me.name });
    const birth = el('input', { type: 'date', min: '1900-01-01', max: A.today(), class: 'ob-birth', value: me.birthdate });
    function stepMe() {
      const slot = A.profile.slot(new Date().getHours());
      const ava = el('span', { class: 'ob-ava' });
      const who = el('b');
      const paint = () => {
        const n = name.value.trim() || t('ob.you');
        ava.textContent = n.charAt(0).toUpperCase();
        who.textContent = n;
      };
      name.oninput = paint;
      paint();
      return [hero('people', t('ob.1.title'), t('ob.1.text')),
        A.ui.field(t('hi.name'), name, t('ob.nameWhy')),
        A.ui.field(t('hi.birth'), birth, t('ob.birthWhy')),
        preview(t('ob.preview'), el('div', { class: 'ob-pv' }, ava, el('div', null, el('span', { class: 'ob-mut' }, t('hi.' + slot) + ','), who),
          el('span', { class: 'ob-sky ' + slot }, A.icon(slot === 'evening' ? 'moon' : 'sun')))),
        el('div', { class: 'field' }, el('span', { class: 'ob-label' }, t('ob.after')),
          el('div', { class: 'ob-grid3' }, [['navList', 'ob.after.log'], ['coins', 'ob.after.budget'], ['bell', 'ob.after.remind']].map((x) => el('div', { class: 'ob-gtile still' }, A.icon(x[0]), el('span', null, t(x[1])))))),
        el('div', { class: 'ob-note' }, A.icon('shield'), el('span', null, t('ob.private')))];
    }
    function saveMe() {
      const n = name.value.trim().replace(/\s+/g, ' ');
      const date = birth.value;
      if (!n) return fail(name, t('ob.needName'));
      if (!A.isDate(date) || date < '1900-01-01' || date > A.today()) return fail(birth, t(date ? 'hi.badBirth' : 'ob.needBirth'));
      save({ profile: { name: n, birthdate: date } });
      return true;
    }

    /* Langkah 2 */
    let currency = A.mainCurrency();
    let picked = false;
    const country = el('select', { class: 'ob-country' });
    function stepPlace() {
      const codes = A.geo.countries().map((c) => [c, A.geo.countryName(c)]).sort((a, b) => a[1].localeCompare(b[1]));
      const chosen = country.value || settings.country || A.geo.country() || (currency === 'IDR' ? 'ID' : A.geo.countries().find((c) => A.geo.currencyOf(c) === currency)) || 'ID';
      country.replaceChildren(...codes.map((c) => el('option', { value: c[0] }, c[1])));
      country.value = chosen;
      const grid = el('div', { class: 'ob-grid3' });
      const sample = el('b', { class: 'ob-big' });
      const paint = () => {
        const own = !MAIN_CODES.includes(currency);
        const cell = (code, label, on, tap) => el('button', { type: 'button', class: 'ob-cur' + (on ? ' on' : ''), dataset: { code: code }, 'aria-pressed': on ? 'true' : 'false', onclick: tap }, el('b', null, code), el('small', null, label));
        const other = A.currencyButton(currency, (code) => { currency = code; picked = true; paint(); }, t('cur.main'));
        other.className = 'ob-cur other' + (own ? ' on' : '');
        other.replaceChildren(el('b', null, own ? currency : '…'), el('small', null, t('ob.otherCur')));
        grid.replaceChildren(...MAIN_CODES.map((code) => cell(code, t('ob.cur.' + code), currency === code, () => { currency = code; picked = true; paint(); })), other);
        sample.textContent = A.fmtMoney(A.wholeCurrency(currency) ? (currency === 'IDR' || currency === 'VND' ? 12500000 : 125000) : 1250, currency);
      };
      country.onchange = () => {
        const local = A.geo.currencyOf(country.value);
        if (!picked && local && A.isCurrency(local)) { currency = local; paint(); }
      };
      paint();
      return [hero('globe', t('ob.2.title'), t('ob.2.text')),
        A.ui.field(t('ob.country'), country, t('ob.countryWhy')),
        el('div', { class: 'field' }, el('span', { class: 'ob-label' }, t('cur.main')), grid, why(t('ob.curWhy'))),
        preview(t('ob.sample'), el('div', { class: 'ob-split' }, el('div', null, el('span', { class: 'ob-mut' }, t('ob.total')), sample), el('span', { class: 'ob-pct' }, t('ob.mainTag'))))];
    }
    function savePlace() {
      if (!country.value) return fail(country, t('ob.needCountry'));
      save({ country: country.value, currency: currency });
      return true;
    }

    /* Langkah 3 */
    const saved = settings.income || {};
    let variable = !!saved.variable;
    let income = null;
    let payday = null;
    const shown = new Set(A.accountList(settings).filter((a) => a.active).map((a) => a.id));
    const hasCard = () => A.accountList(A.store.data.settings).find((a) => a.active && a.kind === 'kartu');
    const chosen = new Set(SOURCES.filter((id) => shown.has(id)));
    if (hasCard()) chosen.add('kartu');
    const before = new Set(chosen);
    /* Sudah ada saldo, nomor, atau catatan: tidak bisa disembunyikan dari sini. */
    function inUse(id) {
      const a = id === 'kartu' ? hasCard() : A.accountInfo(id, A.store.data.settings);
      if (!a) return false;
      const data = A.store.data;
      return a.opening !== null || !!a.number || !!a.checkedAt || data.transactions.some((x) => I.involves(x, a.id)) || data.reminders.some((r) => r.debitAccount === a.id);
    }
    /* Rata-rata pemasukan 3 bulan penuh terakhir, sebagai saran. */
    function averageIncome(code) {
      const start = A.startOfMonth(A.today());
      const range = { start: A.addMonths(start, -3), end: A.addDays(start, -1) };
      const list = I.inCurrency(A.store.data.transactions, code).filter((x) => x.type === 'pemasukan' && x.date >= range.start && x.date <= range.end);
      const months = new Set(list.map((x) => x.date.slice(0, 7))).size;
      return months ? Math.round(A.sum(list, I.incomeOf) / months) : 0;
    }
    function stepMoney() {
      const code = currency;
      if (!income) {
        income = A.ui.moneyInput(saved.currency === code && saved.amount ? saved.amount : null, { class: 'ob-income' });
        const day = settings.safe && settings.safe.payday !== undefined ? settings.safe.payday : 25;
        payday = el('select', { class: 'ob-payday' }, el('option', { value: '0' }, t('ob.paydayAny')), Array.from({ length: 31 }, (x, i) => el('option', { value: String(i + 1) }, t('ob.day', { n: i + 1 }))));
        payday.value = String(day);
      }
      const money = el('div', { class: 'ob-stack' });
      const paintMoney = () => {
        payday.options[0].hidden = payday.options[0].disabled = !variable;
        if (!variable && payday.value === '0') payday.value = '25';
        const average = variable ? averageIncome(code) : 0;
        money.replaceChildren(...[
          el('div', { class: 'ob-two' },
            A.ui.field(t(variable ? 'ob.incomeLow' : 'ob.income') + ' (' + code + ')', income),
            A.ui.field(t(variable ? 'ob.paydayUsual' : 'safe.payday'), payday)),
          average ? el('button', { type: 'button', class: 'text-btn ob-average', onclick: () => income.setAmount(average) }, t('ob.average', { amount: A.money(average, code) })) : null,
          why(t(variable ? 'ob.variableWhy' : 'ob.incomeWhy'))
        ].filter(Boolean));
      };
      const kind = A.ui.segmented([{ value: 'fixed', label: t('ob.fixed') }, { value: 'variable', label: t('ob.variable') }], variable ? 'variable' : 'fixed', (v) => {
        variable = v === 'variable';
        if (variable && !saved.variable) payday.value = '0';
        paintMoney();
      }, t('ob.incomeKind'));
      kind.classList.add('ob-kind');
      paintMoney();
      const count = el('span', { class: 'ob-mut' });
      const paintCount = () => { count.textContent = t('ob.chosen', { n: chosen.size }); };
      const sources = SOURCES.concat('kartu').map((id) => {
        const info = id === 'kartu' ? { name: t('ob.card'), icon: 'card' } : A.accountInfo(id, settings);
        const node = tile('ob-tile', info.icon, info.name, chosen.has(id), () => {
          if (chosen.has(id) && before.has(id) && inUse(id)) return A.ui.toast(t('ob.inUse', { name: info.name }), 'info', 4500);
          if (chosen.has(id)) chosen.delete(id);
          else chosen.add(id);
          node.set(chosen.has(id));
          paintCount();
        });
        node.dataset.source = id;
        return node;
      });
      paintCount();
      return [hero('wallet', t('ob.3.title'), t('ob.3.text')),
        el('div', { class: 'field' }, el('span', { class: 'ob-label' }, t('ob.incomeKind')), kind),
        money,
        el('div', { class: 'field' }, el('div', { class: 'ob-split' }, el('span', { class: 'ob-label' }, t('ob.sources')), count),
          el('div', { class: 'ob-grid2' }, sources), why(t('ob.sourcesWhy')))];
    }
    function saveMoney() {
      save({ income: { amount: income.amount() || 0, currency: currency, variable: variable }, safe: { payday: Number(payday.value) } });
      SOURCES.forEach((id) => {
        if (chosen.has(id) === before.has(id)) return;
        save({ account: chosen.has(id) ? { id: id, active: true, pinned: true } : { id: id, pinned: false } });
      });
      if (chosen.has('kartu') && !before.has('kartu')) save({ account: { id: CARD_ID, name: t('ob.card'), kind: 'kartu', active: true } });
      if (!chosen.has('kartu') && before.has('kartu') && hasCard() && hasCard().id === CARD_ID) save({ removeAccount: CARD_ID });
      before.clear();
      chosen.forEach((id) => before.add(id));
      return true;
    }

    /* Langkah 4 */
    let goals = null;
    function stepGoals() {
      goals = goals || goalEditor();
      return [hero('shield', t('goal.title'), t('ob.4.text'), 'green'), goals.node];
    }
    function finish(withGoals) {
      const done = save(withGoals ? { goals: goals.value(), onboarded: true } : { onboarded: true });
      sheet.close();
      A.ui.saveFeedback(done, t(edit ? 'ob.saved' : 'ob.welcome'));
      A.refresh();
    }

    const STEPS = [null, [stepMe, saveMe], [stepPlace, savePlace], [stepMoney, saveMoney], [stepGoals, null]];
    const error = el('p', { class: 'form-error', role: 'alert' });
    function fail(node, message) {
      error.textContent = message;
      A.ui.shake(node);
      return false;
    }
    function go(next) {
      step = next;
      draw();
      sheet.body.scrollTop = 0;
    }
    function draw() {
      error.textContent = '';
      body.replaceChildren(
        el('div', { class: 'ob-bar', role: 'img', 'aria-label': t('ob.step', { n: step }) }, [1, 2, 3, 4].map((i) => el('i', { class: i <= step ? 'on' : null }))),
        el('div', { class: 'ob-top' },
          step > 1 ? el('button', { type: 'button', class: 'text-btn ob-back', onclick: () => go(step - 1) }, t('common.back')) : el('span'),
          el('span', { class: 'ob-mut' }, t('ob.step', { n: step })),
          step > 2 ? el('button', { type: 'button', class: 'text-btn ob-skip', onclick: () => (step === 3 ? go(4) : finish(false)) }, t('ob.skip')) : el('span')),
        ...STEPS[step][0]());
      foot.replaceChildren(...[
        error,
        el('button', { type: 'button', class: 'btn btn-primary btn-block ob-next', onclick: () => {
          if (step === 4) return finish(true);
          if (STEPS[step][1]()) go(step + 1);
        } }, t(step === 4 ? 'ob.done' : 'ob.next')),
        step === 4 ? el('button', { type: 'button', class: 'btn btn-quiet btn-block ob-later', onclick: () => finish(false) }, t('ob.later')) : null
      ].filter(Boolean));
    }
    draw();
  };

  /* Muncul sendiri sekali, sesudah data dari server diterima. */
  O.needed = () => !A.isDemo && O.ready() && !A.store.data.settings.onboarded;
})();
